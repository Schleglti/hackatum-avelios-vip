#!/usr/bin/env python3
"""Live demo server: serves frontend/ and answers off-script student lines in character.

  python3 scripts/demo_server.py            # http://127.0.0.1:8770/patient_sit.html
  python3 scripts/demo_server.py --port 9000

Scripted lines never reach this server (they are matched and played in the browser). Only when the student says
something that matches no line, the page posts it with the conversation so far to /api/offscript. An OpenAI model
answers as Emma with her full description from the case file (src/vip/prompt.py: story, disclosure rules,
personality, same prompt as the voice agent): from her story when it is in there, otherwise something brief and
ordinary that adds nothing medical. ElevenLabs speaks it (Emma's voice, word timings for lip sync). Story facts the
reply reveals come back as IDs, so the page can log them like scripted ones. Keys stay here (.env).

Budget guards (they spend the challenge's capped OpenAI key):
  VIP_OFFSCRIPT_MODEL       default gpt-4.1-nano
  VIP_OFFSCRIPT_BUDGET_USD  default 0.50   total estimated OpenAI spend across all logged calls; above it: canned reply
  VIP_OFFSCRIPT_MAX_PER_MIN default 6      calls per minute
Every call is logged to logs/offscript_usage.jsonl (tokens, estimated USD, ElevenLabs characters, timings) and printed.
GET /api/usage returns the totals. Standard library only.
"""
from __future__ import annotations

import argparse
import base64
import json
import os
import re
import sys
import time
import urllib.error
import urllib.request
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
WEB = ROOT / "frontend"
LOG = ROOT / "logs" / "offscript_usage.jsonl"
VOICES = WEB / "audio" / "emma"

# Approximate list prices in USD per 1M tokens (input, output). Estimates for the log only: check the provider's
# pricing page; unknown models are logged with tokens and est_usd = null.
PRICES = {"gpt-4.1-nano": (0.10, 0.40), "gpt-4.1-mini": (0.40, 1.60), "gpt-4o-mini": (0.15, 0.60)}

FALLBACK_SYSTEM = """You are Emma Clarke, 28, a junior lawyer with a bad headache, seeing a medical student in a GP practice.
Personality: irritable, sarcastic, impatient, answers in as few words as possible; underneath, scared of anything serious.
The student just said something you did not expect: unclear, off topic, small talk or not a real question.
Reply in character, spoken British English, plain words, AT MOST 10 words.
- Never add medical information (symptoms, times, history, medication, family, habits) that you have not already said
  in the conversation below. If they ask for something new, say you don't know or ask what they mean.
- Unclear or jargon: ask what they mean ("Sorry, what?", "In English, please.").
- Small talk or off topic: curt, steer back to the headache.
- If they are kind or apologise, soften a little. If you are frightened (fear active), stay worried.
Return only JSON: {"reply": "...", "tone": "irritated" | "soft" | "fear", "facts": []}"""

OFFSCRIPT_RULES = """

THIS TURN (live demo)
The student just said something that is not one of the prepared lines of the demo. Answer it the way you would in
this conversation, naturally and in character, following everything above: if it is in your story, answer as the
rules allow; if it is not, give a brief, ordinary, in-character answer that adds nothing medical (or ask what they
mean). Keep it short: one or two short sentences, at most 25 words. Plain spoken English, no stage directions, no tags.
Return only JSON:
{"reply": "<exactly what you say>", "tone": "irritated" | "soft" | "fear",
 "facts": ["<id of every story fact your reply reveals, e.g. M04>"]}"""


def build_system():
    """Emma's full patient prompt from the case file (src/vip/prompt.py, same as the voice agent) + this turn's rules."""
    case_id = os.environ.get("VIP_CASE", "migraine")
    persona = os.environ.get("VIP_PERSONA", "pragmatist")
    try:
        sys.path.insert(0, str(ROOT / "src"))
        from vip.prompt import build_prompt, load_case
        prompt = build_prompt(load_case(ROOT / "cases" / f"{case_id}.toml"), persona, scripted=True)
        return prompt + OFFSCRIPT_RULES, f"cases/{case_id}.toml, persona {persona}"
    except Exception as e:  # noqa: BLE001 - any problem with the case file: short built-in prompt
        return FALLBACK_SYSTEM, f"built-in short prompt ({e.__class__.__name__}: {e})"


SYSTEM, SYSTEM_SOURCE = None, None


def load_env():
    env = ROOT / ".env"
    if env.exists():
        for line in env.read_text().splitlines():
            m = re.match(r"\s*([A-Z0-9_]+)\s*=\s*(.*?)\s*$", line)
            if m and not line.lstrip().startswith("#") and m.group(2):
                os.environ.setdefault(m.group(1), m.group(2).strip("'\""))


def http_json(url, body, headers, timeout):
    req = urllib.request.Request(url, data=json.dumps(body).encode(), method="POST",
                                 headers={"Content-Type": "application/json", **headers})
    with urllib.request.urlopen(req, timeout=timeout) as r:
        return json.loads(r.read())


def usage_totals():
    tot = {"calls": 0, "llm_calls": 0, "est_usd": 0.0, "prompt_tokens": 0, "completion_tokens": 0, "tts_chars": 0, "fallbacks": 0}
    if LOG.exists():
        for line in LOG.read_text().splitlines():
            try:
                e = json.loads(line)
            except ValueError:
                continue
            tot["calls"] += 1
            tot["llm_calls"] += 1 if e.get("prompt_tokens") else 0
            tot["est_usd"] += e.get("est_usd") or 0
            tot["prompt_tokens"] += e.get("prompt_tokens") or 0
            tot["completion_tokens"] += e.get("completion_tokens") or 0
            tot["tts_chars"] += e.get("tts_chars") or 0
            tot["fallbacks"] += 1 if e.get("fallback") else 0
    tot["est_usd"] = round(tot["est_usd"], 5)
    tot["budget_usd"] = float(os.environ.get("VIP_OFFSCRIPT_BUDGET_USD", "0.50"))
    return tot


def log_call(entry):
    LOG.parent.mkdir(exist_ok=True)
    with LOG.open("a") as f:
        f.write(json.dumps(entry, ensure_ascii=False) + "\n")
    t = usage_totals()
    print(f"[offscript] {entry.get('ms_total', 0):>5} ms  {'FALLBACK ' + entry['fallback'] if entry.get('fallback') else 'llm'}"
          f"  \"{entry.get('utterance', '')[:50]}\" -> \"{entry.get('reply', '')}\""
          f"  tokens {entry.get('prompt_tokens') or 0}+{entry.get('completion_tokens') or 0}"
          f"  ~${entry.get('est_usd') or 0:.5f}  | total ~${t['est_usd']:.4f} of ${t['budget_usd']:.2f}, {t['calls']} calls, "
          f"{t['tts_chars']} TTS chars", flush=True)


_recent = []          # timestamps of recent calls (rate limit)
_cache = {}           # (utterance, state) -> reply json


def words_from_alignment(al):
    words, wtimes, wdurations, cur, start, end = [], [], [], "", None, None
    for ch, s, e in zip(al["characters"], al["character_start_times_seconds"], al["character_end_times_seconds"]):
        if ch.isspace():
            if cur:
                words.append(cur); wtimes.append(round(start * 1000)); wdurations.append(round((end - start) * 1000))
            cur, start = "", None
            continue
        start = s if start is None else start
        cur += ch
        end = e
    if cur:
        words.append(cur); wtimes.append(round(start * 1000)); wdurations.append(round((end - start) * 1000))
    return {"words": words, "wtimes": wtimes, "wdurations": wdurations}


def offscript(body):
    t0 = time.monotonic()
    utterance = str(body.get("utterance", ""))[:300]
    history = body.get("history", [])[-20:]
    fear = bool(body.get("fear"))
    entry = {"ts": time.strftime("%Y-%m-%d %H:%M:%S"), "utterance": utterance, "fear": fear}

    def fail(reason):
        entry.update(fallback=reason, ms_total=round((time.monotonic() - t0) * 1000))
        log_call(entry)
        return {"fallback": reason}

    key = os.environ.get("OPENAI_API_KEY")
    if not key:
        return fail("no OPENAI_API_KEY in .env")
    tot = usage_totals()
    if tot["est_usd"] >= tot["budget_usd"]:
        return fail(f"budget reached (~${tot['est_usd']:.4f})")
    now = time.time()
    _recent[:] = [t for t in _recent if now - t < 60]
    if len(_recent) >= int(os.environ.get("VIP_OFFSCRIPT_MAX_PER_MIN", "6")):
        return fail("rate limit")
    cache_key = (utterance.lower().strip(), fear, json.dumps(history[-2:]))
    if cache_key in _cache:
        entry.update(_cache[cache_key], cached=True, ms_total=round((time.monotonic() - t0) * 1000))
        log_call({k: v for k, v in entry.items() if k not in ("audio_base64", "words", "wtimes", "wdurations")})
        return _cache[cache_key]
    _recent.append(now)

    # 1) The reply text (OpenAI, small model, few tokens).
    model = os.environ.get("VIP_OFFSCRIPT_MODEL", "gpt-4.1-nano")
    convo = "\n".join((f"Student: {h['student']}\n" if h.get("student") else "") + f"You (Emma): {h.get('patient', '')}"
                      for h in history) or "(nothing yet)"
    user = (f"The conversation so far (your earlier answers are binding):\n{convo}\n\n"
            f"Your fear of a stroke is {'ACTIVE right now' if fear else 'not active'}.\nThe student now says: \"{utterance}\"")
    t1 = time.monotonic()
    try:
        r = http_json("https://api.openai.com/v1/chat/completions",
                      {"model": model, "temperature": 0.5, "max_tokens": 90,
                       "response_format": {"type": "json_object"},
                       "messages": [{"role": "system", "content": SYSTEM}, {"role": "user", "content": user}]},
                      {"Authorization": f"Bearer {key}"}, timeout=8)
    except (urllib.error.URLError, TimeoutError, OSError) as e:
        detail = e.read().decode(errors="replace")[:200] if isinstance(e, urllib.error.HTTPError) else str(e)
        return fail(f"openai error: {detail}")
    llm_ms = round((time.monotonic() - t1) * 1000)
    u = r.get("usage", {})
    cached = (u.get("prompt_tokens_details") or {}).get("cached_tokens", 0) or 0
    price = PRICES.get(model)
    est = (((u.get("prompt_tokens", 0) - cached) + cached * 0.25) * price[0] + u.get("completion_tokens", 0) * price[1]) / 1e6 \
        if price else None
    entry.update(model=model, prompt_tokens=u.get("prompt_tokens"), cached_tokens=cached,
                 completion_tokens=u.get("completion_tokens"), est_usd=round(est, 6) if est is not None else None, llm_ms=llm_ms)
    try:
        out = json.loads(r["choices"][0]["message"]["content"])
        reply = " ".join(re.sub(r"\[[^\]]*\]", "", str(out.get("reply", ""))).split()[:30]).strip()
        tone = out.get("tone") if out.get("tone") in ("irritated", "soft", "fear") else "irritated"
        facts = [f for f in out.get("facts", []) if isinstance(f, str) and re.fullmatch(r"[A-Z]+\d+", f)][:6]
    except (ValueError, KeyError, IndexError, TypeError, AttributeError):
        reply, tone, facts = "", "irritated", []
    if not reply:
        return fail("empty reply")
    entry.update(reply=reply, tone=tone, facts=facts)

    # 2) Emma's voice for it (ElevenLabs fast model, with word timings for lip sync).
    el_key = os.environ.get("ELEVENLABS_API_KEY")
    vfile = {"soft": "voice_soft.json", "fear": "voice_fear.json"}.get(tone, "voice.json")
    try:
        voice = json.loads((VOICES / vfile).read_text())["voice_id"]
    except (OSError, ValueError, KeyError):
        voice = json.loads((VOICES / "voice.json").read_text())["voice_id"]
    if not el_key:
        return fail("no ELEVENLABS_API_KEY in .env")
    t2 = time.monotonic()
    try:
        tts = http_json(f"https://api.elevenlabs.io/v1/text-to-speech/{voice}/with-timestamps?output_format=mp3_44100_128",
                        {"text": reply, "model_id": "eleven_flash_v2_5",
                         "voice_settings": {"stability": 0.5, "similarity_boost": 0.8, "speed": 1.05}},
                        {"xi-api-key": el_key}, timeout=6)
    except (urllib.error.URLError, TimeoutError, OSError) as e:
        detail = e.read().decode(errors="replace")[:200] if isinstance(e, urllib.error.HTTPError) else str(e)
        return fail(f"elevenlabs error: {detail}")
    entry.update(tts_ms=round((time.monotonic() - t2) * 1000), tts_chars=len(reply), voice=tone)
    al = tts.get("normalized_alignment") or tts.get("alignment") or {"characters": [], "character_start_times_seconds": [],
                                                                      "character_end_times_seconds": []}
    result = {"text": reply, "tone": tone, "facts": facts, "audio_base64": tts["audio_base64"], **words_from_alignment(al),
              "ms": {"llm": llm_ms, "tts": entry["tts_ms"]}}
    entry["ms_total"] = round((time.monotonic() - t0) * 1000)
    log_call(entry)
    _cache[cache_key] = result
    return result


class Handler(SimpleHTTPRequestHandler):
    def __init__(self, *a, **kw):
        super().__init__(*a, directory=str(WEB), **kw)

    def end_headers(self):
        self.send_header("Cache-Control", "no-store")
        super().end_headers()

    def log_message(self, fmt, *args):  # keep the console for the usage lines
        if not str(args[0]).startswith(("GET /audio", "GET /avatars")):
            sys.stderr.write("  " + (fmt % args) + "\n")

    def send_json(self, obj, code=200):
        data = json.dumps(obj).encode()
        self.send_response(code)
        self.send_header("Content-Type", "application/json")
        self.send_header("Content-Length", str(len(data)))
        self.end_headers()
        self.wfile.write(data)

    def do_GET(self):
        if self.path.startswith("/api/usage"):
            return self.send_json(usage_totals())
        return super().do_GET()

    def do_POST(self):
        if self.path != "/api/offscript":
            return self.send_json({"error": "not found"}, 404)
        try:
            body = json.loads(self.rfile.read(int(self.headers.get("Content-Length", 0))) or b"{}")
        except ValueError:
            return self.send_json({"error": "bad json"}, 400)
        return self.send_json(offscript(body))


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--port", type=int, default=8770)
    args = ap.parse_args()
    load_env()
    global SYSTEM, SYSTEM_SOURCE
    SYSTEM, SYSTEM_SOURCE = build_system()
    t = usage_totals()
    print(f"Demo: http://127.0.0.1:{args.port}/patient_sit.html", flush=True)
    print(f"Off-script replies: model {os.environ.get('VIP_OFFSCRIPT_MODEL', 'gpt-4.1-nano')}, "
          f"OpenAI key {'found' if os.environ.get('OPENAI_API_KEY') else 'MISSING (canned replies only)'}; "
          f"Emma's description: {SYSTEM_SOURCE} ({len(SYSTEM)} chars); "
          f"spent so far ~${t['est_usd']:.4f} of ${t['budget_usd']:.2f} in {t['calls']} calls ({LOG.relative_to(ROOT)})", flush=True)
    ThreadingHTTPServer(("127.0.0.1", args.port), Handler).serve_forever()


if __name__ == "__main__":
    main()
