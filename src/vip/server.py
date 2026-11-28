"""Gated patient as an OpenAI compatible custom LLM for the ElevenLabs agent (issue #14).

uv run --env-file .env python -m vip.server --port 8000
ElevenLabs custom LLM server URL: https://<tunnel>/<case>/<persona>/v1   (e.g. /miller/downplayer/v1)

Per student turn: router (<= VIP_ROUTER_TIMEOUT_MS, else full prompt fallback) -> state -> turn prompt -> generator
streamed back as SSE. Every step is logged to logs/<session>.jsonl (docs/benchmark.md, logging contract).

For the benchmark (#5):  s = Session("miller", "downplayer"); reply = s.respond(history)
history = OpenAI style messages ending with the student's turn; the patient's replies must be appended by the caller.
"""
from __future__ import annotations

import argparse
import json
import os
import re
import threading
import time
import uuid
from concurrent.futures import ThreadPoolExecutor, TimeoutError as FutureTimeout
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path

from vip import gating, llm
from vip.prompt import build_prompt, load_case

ROOT = Path(__file__).resolve().parents[2]
VARIANTS = {"plain": (False, False), "tags": (True, False), "avatar": (True, True)}  # = prompts/, prompts/tags/, prompts/avatar/
_pool = ThreadPoolExecutor(max_workers=8)


def _text(m: dict) -> str:
    c = m.get("content") or ""
    return c if isinstance(c, str) else " ".join(p.get("text", "") for p in c if isinstance(p, dict))


class Session:
    def __init__(self, case_id: str, persona: str, router=None, generator=None, log_dir: Path | None = None,
                 session_id: str | None = None, conversation_id: str | None = None,
                 router_timeout_ms: float | None = None, variant: str | None = None):
        self.case_id, self.persona = case_id, persona
        self.case = load_case(ROOT / "cases" / f"{case_id}.toml")
        if persona not in self.case["personas"]:
            raise KeyError(f"unknown persona {persona!r} for case {case_id!r}")
        self.router = router or llm.openai_router
        self.generator = generator or llm.openai_generator
        self.timeout = (router_timeout_ms if router_timeout_ms is not None
                        else float(os.environ.get("VIP_ROUTER_TIMEOUT_MS", 600))) / 1000
        self.tags, self.gestures = VARIANTS[variant or os.environ.get("VIP_PROMPT", "plain")]
        self.full_prompt = build_prompt(self.case, persona, self.tags, self.gestures)  # fallback = prompts/<case>_<persona>.txt
        self.prompt = self.full_prompt
        self.state = gating.State()
        self.lock = threading.RLock()  # re-entrant: a router finishing right at the timeout runs _late in this thread
        self.id = session_id or f"{time.strftime('%Y%m%d-%H%M%S')}_{case_id}_{persona}_{uuid.uuid4().hex[:6]}"
        self.log_path = (log_dir or ROOT / "logs") / f"{self.id}.jsonl"
        self.log_path.parent.mkdir(parents=True, exist_ok=True)
        self.t0 = time.monotonic()
        self.log("session_start", case=case_id, persona=persona, conversation_id=conversation_id,
                 variant=variant or os.environ.get("VIP_PROMPT", "plain"))

    def ms(self) -> float:
        return round((time.monotonic() - self.t0) * 1000, 1)

    def log(self, type: str, **payload):
        line = json.dumps({"t": self.ms(), "type": type, "turn": self.state.turn, **payload}, ensure_ascii=False)
        with open(self.log_path, "a") as f:
            f.write(line + "\n")

    def _route(self, last_patient: str, student: str) -> dict:
        """Router + state update + turn prompt. Falls back to the full prompt when the router is slow or fails."""
        self.state.turn += 1
        self.log("student", text=student)
        t = time.monotonic()
        fut = _pool.submit(self.router, self.case, last_patient, student)
        try:
            r = fut.result(timeout=self.timeout)
        except Exception as e:  # slow or failed router: answer with the full prompt, never stall the voice
            reason = "timeout" if isinstance(e, FutureTimeout) else f"{type(e).__name__}: {e}"
            ms = round((time.monotonic() - t) * 1000, 1)
            self.log("router_fallback", reason=reason, router_ms=ms)
            if isinstance(e, FutureTimeout):
                turn = self.state.turn
                fut.add_done_callback(lambda f: self._late(f, turn, t))
            self.prompt = self.full_prompt
            return {"router_ms": ms, "fallback": reason}
        ms = round((time.monotonic() - t) * 1000, 1)
        events = gating.observe(self.case, self.persona, self.state, r)
        self.log("router", router_ms=ms, output=r)  # fact_ids per student turn = labels for #6 / #7
        for ev in events:
            self.log(**ev)
        self.prompt = gating.turn_prompt(self.case, self.persona, self.state, r, events, self.tags, self.gestures)
        self.log("state", eligible=gating.eligible(self.case, self.persona, self.state), state=self.state.snapshot())
        return {"router_ms": ms, "fallback": None}

    def _late(self, fut, turn: int, t: float):
        """A router answer after the fallback still updates the memory (the full prompt may have disclosed facts)."""
        if fut.exception():
            return
        with self.lock:
            r = fut.result()
            events = gating.observe(self.case, self.persona, self.state, r)
            self.log("router_late", for_turn=turn, router_ms=round((time.monotonic() - t) * 1000, 1), output=r)
            for ev in events:
                self.log(for_turn=turn, **ev)

    def stream(self, body: dict):
        """Yields OpenAI chat.completion.chunk dicts for one request from ElevenLabs (or the benchmark)."""
        t = time.monotonic()
        msgs = [m for m in body.get("messages", []) if m.get("role") != "system"]
        timing = {"router_ms": None, "fallback": None}
        with self.lock:
            if msgs and msgs[-1].get("role") == "user":
                last_patient = next((_text(m) for m in reversed(msgs[:-1]) if m.get("role") == "assistant"), "")
                timing = self._route(last_patient, _text(msgs[-1]))
            prompt, turn = self.prompt, self.state.turn
        out = {**body, "messages": [{"role": "system", "content": prompt}] + msgs}
        reply, first, done = [], None, False
        try:
            for chunk in self.generator(out):
                for ch in chunk.get("choices", []):
                    piece = (ch.get("delta") or {}).get("content")
                    if piece:
                        if first is None:
                            first = round((time.monotonic() - t) * 1000, 1)
                            self.log("llm_first_token", for_turn=turn, ms=first)
                        reply.append(piece)
                yield chunk
            done = True
        finally:  # also runs when ElevenLabs drops the stream (barge in)
            if not done:
                self.log("interruption", for_turn=turn, text="".join(reply))
            self.log("patient", text="".join(reply), interrupted=not done, timings={
                **timing, "llm_first_token_ms": first, "total_ms": round((time.monotonic() - t) * 1000, 1)})

    def respond(self, messages: list[dict], **body) -> str:
        """Gated reply as one string (benchmark A, #5)."""
        out = []
        for chunk in self.stream({"messages": messages, **body}):
            for ch in chunk.get("choices", []):
                out.append((ch.get("delta") or {}).get("content") or "")
        return "".join(out)


class Server(ThreadingHTTPServer):
    daemon_threads = True

    def __init__(self, addr, router=None, generator=None, log_dir=None, key=None):
        super().__init__(addr, Handler)
        self.router, self.generator, self.log_dir = router, generator, log_dir
        self.key = key if key is not None else os.environ.get("VIP_SERVER_KEY", "")
        self.sessions: dict = {}
        self.lock = threading.Lock()

    def session(self, case_id: str, persona: str, body: dict) -> Session:
        extra = body.get("elevenlabs_extra_body") or {}
        conv = extra.get("conversation_id") or body.get("user") or body.get("user_id")
        key = (case_id, persona, conv)
        n_user = sum(m.get("role") == "user" for m in body.get("messages", []))
        with self.lock:
            s = self.sessions.get(key)
            # shortcut: without a conversation id, one session per persona, restarted on the first student turn;
            # fine for one conversation at a time, pass conversation_id in the extra body for parallel ones.
            if s is None or (conv is None and n_user <= 1 and s.state.turn > 0):
                s = self.sessions[key] = Session(case_id, persona, self.router, self.generator, self.log_dir,
                                                 conversation_id=conv)
            return s


class Handler(BaseHTTPRequestHandler):
    server: Server

    def _json(self, code: int, obj: dict):
        data = json.dumps(obj).encode()
        self.send_response(code)
        self.send_header("Content-Type", "application/json")
        self.send_header("Content-Length", str(len(data)))
        self.end_headers()
        self.wfile.write(data)

    def do_GET(self):
        self._json(200, {"ok": True}) if self.path == "/health" else self._json(404, {"error": "not found"})

    def do_POST(self):
        m = re.fullmatch(r"/([a-z0-9_-]+)/([a-z0-9_-]+)(?:/v1)?/chat/completions", self.path.split("?")[0])
        if not m:
            return self._json(404, {"error": "use /<case>/<persona>/v1/chat/completions"})
        if self.server.key and self.headers.get("Authorization") != f"Bearer {self.server.key}":
            return self._json(401, {"error": "unauthorized"})
        try:
            body = json.loads(self.rfile.read(int(self.headers.get("Content-Length", 0))))
            s = self.server.session(m[1], m[2], body)
        except (ValueError, KeyError, FileNotFoundError) as e:
            return self._json(400, {"error": f"{type(e).__name__}: {e}"})
        self.send_response(200)
        self.send_header("Content-Type", "text/event-stream")
        self.send_header("Cache-Control", "no-cache")
        self.end_headers()
        chunks = s.stream(body)
        try:
            for chunk in chunks:
                self.wfile.write(f"data: {json.dumps(chunk)}\n\n".encode())
                self.wfile.flush()
            self.wfile.write(b"data: [DONE]\n\n")
        except (BrokenPipeError, ConnectionResetError):
            pass  # barge in: the student talked over the patient
        except Exception as e:  # generator failed after the headers: tell the client in-stream
            s.log("error", error=f"{type(e).__name__}: {e}")
            self.wfile.write(f"data: {json.dumps({'error': {'message': str(e)}})}\n\n".encode())
        finally:
            chunks.close()

    def log_message(self, *a):
        pass


def main() -> None:
    a = argparse.ArgumentParser()
    a.add_argument("--host", default="127.0.0.1")
    a.add_argument("--port", type=int, default=8000)
    a.add_argument("--fake", action="store_true", help="offline: fake router and generator, no keys needed")
    args = a.parse_args()
    if not args.fake and not os.environ.get("OPENAI_API_KEY"):
        raise SystemExit("OPENAI_API_KEY missing: uv run --env-file .env python -m vip.server (or --fake)")
    if not os.environ.get("VIP_SERVER_KEY"):
        print("warning: VIP_SERVER_KEY not set, the endpoint is open to anyone who finds the URL")
    fakes = (llm.fake_router(), llm.fake_generator()) if args.fake else (None, None)
    srv = Server((args.host, args.port), *fakes)
    print(f"listening on http://{args.host}:{srv.server_port}/<case>/<persona>/v1/chat/completions")
    srv.serve_forever()


if __name__ == "__main__":
    main()
