"""LLM calls for the gated pipeline: real OpenAI (stdlib only) and offline fakes. Both are injected into vip.server.Session.

router(case, last_patient, student) -> dict     (gating.EMPTY_ROUTER shape)
generator(body) -> iterator of OpenAI chat.completion.chunk dicts
"""
from __future__ import annotations

import http.client
import json
import os
import re
import time
from urllib.parse import urlparse

from vip import gating

_pool: list[http.client.HTTPSConnection] = []  # keep-alive: a fresh TLS handshake would eat most of the router budget


def _base():
    u = urlparse(os.environ.get("OPENAI_BASE_URL", "https://api.openai.com/v1"))
    return u.hostname, u.port, u.path.rstrip("/")


def _post(path: str, payload: dict):
    host, port, base = _base()
    headers = {"Authorization": f"Bearer {os.environ['OPENAI_API_KEY']}", "Content-Type": "application/json"}
    for attempt in (0, 1):  # a pooled connection may have been closed by the server: retry once on a new one
        conn = _pool.pop() if _pool and attempt == 0 else http.client.HTTPSConnection(host, port, timeout=30)
        try:
            conn.request("POST", base + path, json.dumps(payload), headers)
            resp = conn.getresponse()
        except (OSError, http.client.HTTPException):
            conn.close()
            if attempt:
                raise
            continue
        if resp.status != 200:
            body = resp.read()
            conn.close()
            raise RuntimeError(f"OpenAI {resp.status}: {body[:300]!r}")
        return conn, resp


def openai_router(case: dict, last_patient: str, student: str) -> dict:
    conn, resp = _post("/chat/completions", {
        "model": os.environ.get("VIP_ROUTER_MODEL", "gpt-4.1-nano"),
        "messages": gating.router_messages(case, last_patient, student),
        "temperature": 0, "max_tokens": 200,
        "response_format": {"type": "json_schema",
                            "json_schema": {"name": "router", "strict": True, "schema": gating.router_schema(case)}},
    })
    data = json.loads(resp.read())
    _pool.append(conn)
    return json.loads(data["choices"][0]["message"]["content"])


def openai_generator(body: dict):
    payload = {k: v for k, v in body.items() if k not in ("elevenlabs_extra_body", "user_id")}
    payload["stream"] = True
    if os.environ.get("VIP_GENERATOR_MODEL"):
        payload["model"] = os.environ["VIP_GENERATOR_MODEL"]
    conn, resp = _post("/chat/completions", payload)
    done = False
    try:
        for line in resp:
            line = line.strip()
            if not line.startswith(b"data:"):
                continue
            data = line[5:].strip()
            if data == b"[DONE]":
                done = True
                break
            yield json.loads(data)
    finally:  # an interrupted stream leaves the connection dirty: only fully read ones go back to the pool
        if done:
            resp.read()
            _pool.append(conn)
        else:
            conn.close()


def fake_router(delay_s: float = 0.0):
    """Offline router: matches topic words and intervention examples in the student turn. Good enough for tests/replay."""
    def route(case: dict, last_patient: str, student: str) -> dict:
        time.sleep(delay_s)
        s = student.lower()
        words = set(re.findall(r"[a-z]+", s))
        r = json.loads(json.dumps(gating.EMPTY_ROUTER))
        for f in case["facts"]:
            stems = {w[:4] for w in re.findall(r"[a-z]+", f["topic"].lower()) if len(w) > 3} - {"flag"}
            long_words = {w for w in re.findall(r"[a-z]+", f["fact"].lower()) if len(w) > 6}
            if stems & {w[:4] for w in words if len(w) > 3} or long_words & words:
                r["fact_ids" if f["disclosure"] == "specific" else "topics"].append(
                    f["id"] if f["disclosure"] == "specific" else f["topic"])
            if f.get("forgets_until") and any(w in s for w in ("diabetes", "sugar")):
                r["cues_met"].append(f["id"])
        r["interventions"] = [k for k, v in case.get("interventions", {}).items()
                              if any(e.lower().rstrip("?.!") in s for e in v["examples"]) or k in s]
        r["judgmental"] = any(w in s for w in ("you should", "really need to stop", "irresponsible"))
        r["thinking_aloud"] = s.startswith(("okay so", "ok so", "hmm"))
        r["emotion_trigger"] = [e["id"] for e in case.get("emotions", []) if "stroke" in s]
        r["empathic_response"] = any(w in s for w in ("i understand", "that sounds", "scary", "worried"))
        return r
    return route


def fake_generator(reply: str = "Mm. Not sure, doctor."):
    def gen(body: dict):
        for i, piece in enumerate(re.findall(r"\S+\s*", reply)):
            yield {"id": "fake", "object": "chat.completion.chunk", "created": 0, "model": "fake",
                   "choices": [{"index": 0, "delta": ({"role": "assistant"} if i == 0 else {}) | {"content": piece},
                                "finish_reason": None}]}
        yield {"id": "fake", "object": "chat.completion.chunk", "created": 0, "model": "fake",
               "choices": [{"index": 0, "delta": {}, "finish_reason": "stop"}]}
    return gen
