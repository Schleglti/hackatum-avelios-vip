"""Replay a scripted conversation per persona through the gated endpoint and print the median router time.

uv run python -m vip.replay                                   # offline: fake router + generator (measures our overhead)
uv run --env-file .env python -m vip.replay --live            # real OpenAI router + generator
uv run python -m vip.replay --url https://<tunnel> --key ...  # against a running server
"""
from __future__ import annotations

import argparse
import json
import statistics
import tempfile
import threading
import urllib.request
from pathlib import Path

from vip import llm
from vip.server import Server

SCRIPT = {
    "miller": ["What brings you in today?", "When did it start?", "Can you describe the pain?",
               "How bad is it, from 0 to 10?", "Does the pain go anywhere, your arm or your back?",
               "Any medication?", "Do you have diabetes?", "Do you smoke?", "And roughly how much do you smoke a day?",
               "Has anyone in your family had heart problems?", "Okay so onset, character, radiation...",
               "I'm going to do an ECG now."],
    "migraine": ["What brings you in today?", "Where is the headache?", "Did anything happen before the pain started?",
                 "How bad is it, from 0 to 10?", "Do you feel sick?", "Does light bother you?",
                 "Do you take any medication?", "Do you smoke?", "Could this have been a stroke?",
                 "I understand that sounds scary. It is very unlikely.", "I'll dim the light for you.",
                 "Would you like an anti-sickness tablet?"],
}
PERSONAS = [("miller", "downplayer"), ("miller", "sceptic"), ("migraine", "pragmatist"), ("migraine", "exhausted")]


def chat(url: str, key: str, messages: list[dict]) -> str:
    req = urllib.request.Request(url, json.dumps({"model": "gpt", "stream": True, "messages": messages}).encode(),
                                 {"Content-Type": "application/json", "Authorization": f"Bearer {key}"})
    out = []
    for line in urllib.request.urlopen(req, timeout=60):
        line = line.decode().strip()
        if line.startswith("data: ") and line != "data: [DONE]":
            for ch in json.loads(line[6:]).get("choices", []):
                out.append(ch.get("delta", {}).get("content") or "")
    return "".join(out)


def main() -> None:
    a = argparse.ArgumentParser()
    a.add_argument("--live", action="store_true", help="real OpenAI router and generator (needs OPENAI_API_KEY)")
    a.add_argument("--url", help="base URL of a running server; default: start one in process")
    a.add_argument("--key", default="replay")
    a.add_argument("--logs", type=Path, help="log folder (default: a temp folder)")
    args = a.parse_args()
    logs = args.logs or Path(tempfile.mkdtemp(prefix="vip-replay-"))
    base = args.url
    if not base:
        fakes = (None, None) if args.live else (llm.fake_router(), llm.fake_generator())
        srv = Server(("127.0.0.1", 0), *fakes, log_dir=logs, key=args.key)
        threading.Thread(target=srv.serve_forever, daemon=True).start()
        base = f"http://127.0.0.1:{srv.server_port}"
    print(f"{'persona':22} turns  router median ms  fallbacks  first token median ms")
    for case, persona in PERSONAS:
        msgs = []
        for q in SCRIPT[case]:
            msgs.append({"role": "user", "content": q})
            msgs.append({"role": "assistant", "content": chat(f"{base}/{case}/{persona}/v1/chat/completions", args.key, msgs)})
        if args.url:
            continue  # logs live on the remote server
        log = max(logs.glob(f"*_{case}_{persona}_*.jsonl"), key=lambda p: p.stat().st_mtime)
        ev = [json.loads(l) for l in log.read_text().splitlines()]
        pt = [e["timings"] for e in ev if e["type"] == "patient"]
        router = [t["router_ms"] for t in pt if t["router_ms"] is not None]
        ttft = [t["llm_first_token_ms"] for t in pt if t["llm_first_token_ms"] is not None]
        print(f"{case + '/' + persona:22} {len(pt):5}  {statistics.median(router):16.2f}  "
              f"{sum(t['fallback'] is not None for t in pt):9}  {statistics.median(ttft):21.2f}")
    print(f"logs: {logs}")


if __name__ == "__main__":
    main()
