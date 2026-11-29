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
  VIP_OFFSCRIPT_MODEL       default gpt-5.4-nano (reasoning effort none: follows the rules best, ~1.1 s)
  VIP_OFFSCRIPT_FALLBACK    default gpt-4.1-mini, used when the main model errors (both are marked deprecated)
  VIP_OFFSCRIPT_BUDGET_USD  default 0.50   total estimated OpenAI spend across all logged calls; above it: canned reply
  VIP_OFFSCRIPT_MAX_PER_MIN default 20     calls per minute (early + final requests of one line share a call)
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
import threading
import time
import urllib.error
import urllib.request
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
WEB = ROOT / "frontend"
LOG = ROOT / "logs" / "offscript_usage.jsonl"
VOICES = WEB / "audio" / "emma"

# List prices in USD per 1M text tokens (input, cached input, output), standard tier, from
# https://developers.openai.com/api/docs/pricing (checked 28 Nov 2026). For the log and the budget only; models not
# listed are logged with tokens and est_usd = null (so they do not count towards the budget: add them here).
PRICES = {"gpt-5.4-nano": (0.20, 0.02, 1.25), "gpt-4.1-mini": (0.40, 0.10, 1.60)}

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
mean). Keep it short, like you always talk: usually ONE short sentence, at most 15 words. Plain spoken English, no
stage directions, no tags.
- If the student is not asking YOU anything but thinking aloud, talking to themselves or listing keywords
  ("okay, so... onset, character, radiation"), reply only "Mm." and reveal nothing (facts []).
- Answer exactly the question that was asked, nothing more: no extra details, no second fact, no explanations.
- "Have you ever had X?" for something not in your story: just "No." (in character). Do not mention other symptoms.
- Never give a number, amount or frequency that is not in your story (cups of coffee, drinks, hours, years, doses).
  Habits not in your story (coffee, alcohol, food, exercise, sleep times): an ordinary answer with no number
  ("Just the usual.", "Normal amount.", "Not really."). If your story says nothing about it, give a plain ordinary answer to
  THAT question ("No.", "No pets.", "Not really.") and never offer a different fact from your story instead.
- Reveal a story fact only if this question really asks for it.
- If your fear of a stroke is active, it is what is on your mind: anything about worries, how you feel or what happens
  next comes back to it ("The stroke thing. Was it?"), in the frightened voice (tone "fear").
Return only JSON, keys in this order:
{"tone": "irritated" | "soft" | "fear", "reply": "<exactly what you say>",
 "facts": ["<id of every story fact your reply reveals, e.g. M04>"]}"""


def build_system():
    """Emma's full patient prompt from the case file (src/vip/prompt.py, same as the voice agent) + this turn's rules."""
    case_id = os.environ.get("VIP_CASE", "migraine")
    persona = os.environ.get("VIP_PERSONA", "pragmatist")
    try:
        sys.path.insert(0, str(ROOT / "src"))
        from vip.prompt import build_prompt, load_case
        # The physician-checked off-script prompt (prompts/backup/, bench/offscript: 37 of 38) when there is one,
        # else the full patient prompt built from the case file. Our turn rules (short reply, JSON) go on top.
        backup = ROOT / "prompts" / "backup" / f"{case_id}_{persona}_offscript.txt"
        if backup.exists():
            prompt = "\n".join(l for l in backup.read_text().splitlines() if not l.startswith("#")).strip()
            return prompt + OFFSCRIPT_RULES, f"{backup.relative_to(ROOT)}"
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


def clean_reply(text):
    return " ".join(re.sub(r"\[[^\]]*\]", "", str(text)).split()[:22]).strip()


def tts_with_timestamps(text, tone):
    """Emma's voice for a reply (ElevenLabs fast model) with character timings for lip sync."""
    # Always Emma's own voice (the same woman in every mood); the tone only sets the pace.
    voice = json.loads((VOICES / "voice.json").read_text())["voice_id"]
    speed = {"soft": 0.95, "fear": 1.08}.get(tone, 1.05)
    el_key = os.environ.get("ELEVENLABS_API_KEY")
    if not el_key:
        raise ValueError("no ELEVENLABS_API_KEY in .env")
    return http_json(f"https://api.elevenlabs.io/v1/text-to-speech/{voice}/with-timestamps?output_format=mp3_44100_128",
                     {"text": text, "model_id": "eleven_flash_v2_5",
                      "voice_settings": {"stability": 0.5, "similarity_boost": 0.8, "speed": speed}},
                     {"xi-api-key": el_key}, timeout=6)


_REPLY = re.compile(r'"reply"\s*:\s*"((?:[^"\\]|\\.)*)"')
_TONE = re.compile(r'"tone"\s*:\s*"(\w+)"')


def stream_chat(req, key, on_reply):
    """Stream a chat completion. Calls on_reply(text, tone) as soon as the "reply" string is complete.
    Returns {content, usage, reply_ms}."""
    t = time.monotonic()
    r = urllib.request.Request("https://api.openai.com/v1/chat/completions", data=json.dumps(req).encode(), method="POST",
                               headers={"Content-Type": "application/json", "Authorization": f"Bearer {key}"})
    content, usage, reply_ms = "", None, None
    with urllib.request.urlopen(r, timeout=8) as resp:
        for raw in resp:
            line = raw.decode("utf-8", "replace").strip()
            if not line.startswith("data:") or line == "data: [DONE]":
                continue
            d = json.loads(line[5:])
            if d.get("usage"):
                usage = d["usage"]
            for ch in d.get("choices") or []:
                content += (ch.get("delta") or {}).get("content") or ""
            if reply_ms is None:
                m = _REPLY.search(content)
                if m:
                    reply_ms = round((time.monotonic() - t) * 1000)
                    tone = (_TONE.search(content) or [None, "irritated"])[1]
                    on_reply(json.loads('"' + m.group(1) + '"'), tone if tone in ("irritated", "soft", "fear") else "irritated")
    return {"content": content, "usage": usage, "reply_ms": reply_ms}


_inflight = {}        # cache_key -> threading.Event: the same line asked twice (early + final) shares one call
_inflight_lock = threading.Lock()


def offscript_shared(body):
    """offscript(), but a second request for the same line while the first is running waits for it (no double cost)."""
    key = (str(body.get("utterance", "")).lower().strip(), bool(body.get("fear")), json.dumps(body.get("history", [])[-2:]))
    with _inflight_lock:
        ev = _inflight.get(key)
        mine = ev is None
        if mine:
            ev = _inflight[key] = threading.Event()
    if not mine:
        ev.wait(timeout=10)
        if key in _cache:
            return {**_cache[key], "shared": True}
    try:
        return offscript(body)
    finally:
        if mine:
            ev.set()
            with _inflight_lock:
                _inflight.pop(key, None)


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
    if len(_recent) >= int(os.environ.get("VIP_OFFSCRIPT_MAX_PER_MIN", "20")):
        return fail("rate limit")
    cache_key = (utterance.lower().strip(), fear, json.dumps(body.get("history", [])[-2:]))
    if cache_key in _cache:
        entry.update(_cache[cache_key], cached=True, ms_total=round((time.monotonic() - t0) * 1000))
        log_call({k: v for k, v in entry.items() if k not in ("audio_base64", "words", "wtimes", "wdurations")})
        return _cache[cache_key]
    _recent.append(now)

    # 1) The reply text (OpenAI, streamed). JSON order is tone, reply, facts: as soon as the reply text is complete,
    #    Emma's voice is generated in parallel while the model is still writing the fact IDs.
    models = [os.environ.get("VIP_OFFSCRIPT_MODEL", "gpt-5.4-nano"), os.environ.get("VIP_OFFSCRIPT_FALLBACK", "gpt-4.1-mini")]
    convo = "\n".join((f"Student: {h['student']}\n" if h.get("student") else "") + f"You (Emma): {h.get('patient', '')}"
                      for h in history) or "(nothing yet)"
    user = (f"The conversation so far (your earlier answers are binding):\n{convo}\n\n"
            f"Your fear of a stroke is {'ACTIVE right now' if fear else 'not active'}.\nThe student now says: \"{utterance}\"")
    tts_box = {}

    def start_tts(text, tone):
        def run():
            t2 = time.monotonic()
            try:
                tts_box["tts"] = tts_with_timestamps(text, tone)
            except (urllib.error.URLError, TimeoutError, OSError, ValueError, KeyError) as e:
                tts_box["error"] = e.read().decode(errors="replace")[:200] if isinstance(e, urllib.error.HTTPError) else str(e)
            tts_box["ms"] = round((time.monotonic() - t2) * 1000)
        th = threading.Thread(target=run, daemon=True)
        th.start()
        tts_box.update(thread=th, text=text, tone=tone)

    t1 = time.monotonic()
    got, errors, model = None, [], None
    for model in dict.fromkeys(m for m in models if m):          # main model, then the fallback model
        req = {"model": model, "response_format": {"type": "json_object"}, "stream": True,
               "stream_options": {"include_usage": True},
               "messages": [{"role": "system", "content": SYSTEM}, {"role": "user", "content": user}]}
        if model.startswith(("gpt-5", "gpt-6", "o1", "o3", "o4")):   # reasoning models: no temperature
            req.update(max_completion_tokens=400, reasoning_effort=os.environ.get("VIP_OFFSCRIPT_REASONING", "none"))
        else:
            req.update(max_completion_tokens=90, temperature=0.5)
        try:
            got = stream_chat(req, key, on_reply=lambda text, tone: start_tts(clean_reply(text), tone))
            break
        except (urllib.error.URLError, TimeoutError, OSError, ValueError) as e:
            detail = e.read().decode(errors="replace")[:160] if isinstance(e, urllib.error.HTTPError) else str(e)
            errors.append(f"{model}: {detail}")
            if "thread" in tts_box:          # a partial reply from a failed stream: do not use it
                tts_box.clear()
    if got is None:
        return fail("openai error: " + " | ".join(errors))
    if errors:
        entry["model_errors"] = errors
    llm_ms = round((time.monotonic() - t1) * 1000)
    u = got["usage"] or {}
    cached = (u.get("prompt_tokens_details") or {}).get("cached_tokens", 0) or 0
    price = PRICES.get(model)
    est = ((u.get("prompt_tokens", 0) - cached) * price[0] + cached * price[1] + u.get("completion_tokens", 0) * price[2]) / 1e6 \
        if price and u else None
    entry.update(model=model, prompt_tokens=u.get("prompt_tokens"), cached_tokens=cached, completion_tokens=u.get("completion_tokens"),
                 est_usd=round(est, 6) if est is not None else None, llm_ms=llm_ms, reply_ms=got["reply_ms"])
    try:
        out = json.loads(got["content"])
        reply = clean_reply(out.get("reply", ""))
        tone = out.get("tone") if out.get("tone") in ("irritated", "soft", "fear") else "irritated"
        facts = [f for f in out.get("facts", []) if isinstance(f, str) and re.fullmatch(r"[A-Z]+\d+", f)][:6]
    except (ValueError, KeyError, IndexError, TypeError, AttributeError):
        reply, tone, facts = tts_box.get("text", ""), tts_box.get("tone", "irritated"), []
    if not reply:
        return fail("empty reply")
    entry.update(reply=reply, tone=tone, facts=facts)

    # 2) Emma's voice (started during the stream; started now if the stream gave no early reply).
    if "thread" not in tts_box or tts_box.get("text") != reply:
        start_tts(reply, tone)
    tts_box["thread"].join(timeout=8)
    if "tts" not in tts_box:
        return fail("elevenlabs error: " + str(tts_box.get("error", "timeout")))
    tts = tts_box["tts"]
    entry.update(tts_ms=tts_box.get("ms"), tts_chars=len(reply), voice=tone)
    al = tts.get("normalized_alignment") or tts.get("alignment") or {"characters": [], "character_start_times_seconds": [],
                                                                      "character_end_times_seconds": []}
    result = {"text": reply, "tone": tone, "facts": facts, "audio_base64": tts["audio_base64"], **words_from_alignment(al),
              "ms": {"llm": llm_ms, "reply": got["reply_ms"], "tts": entry["tts_ms"],
                     "total": round((time.monotonic() - t0) * 1000)}}
    entry["ms_total"] = result["ms"]["total"]
    log_call(entry)
    _cache[cache_key] = result
    return result


class Handler(SimpleHTTPRequestHandler):
    def __init__(self, *a, **kw):
        super().__init__(*a, directory=str(WEB), **kw)

    def end_headers(self):
        self.send_header("Cache-Control", "no-store")
        # The page may be opened from another local server (e.g. a plain http.server on another port, the stage):
        # let local pages call the API here. Only localhost origins; keys never leave this server anyway.
        origin = self.headers.get("Origin", "")
        if re.match(r"^https?://(127\.0\.0\.1|localhost)(:\d+)?$", origin):
            self.send_header("Access-Control-Allow-Origin", origin)
            self.send_header("Vary", "Origin")
        super().end_headers()

    def do_OPTIONS(self):  # CORS preflight for the JSON POST
        self.send_response(204)
        self.send_header("Access-Control-Allow-Methods", "GET, POST")
        self.send_header("Access-Control-Allow-Headers", "Content-Type")
        self.end_headers()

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
        return self.send_json(offscript_shared(body))


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--port", type=int, default=8770)
    args = ap.parse_args()
    load_env()
    global SYSTEM, SYSTEM_SOURCE
    SYSTEM, SYSTEM_SOURCE = build_system()
    t = usage_totals()
    print(f"Demo: http://127.0.0.1:{args.port}/patient_sit.html", flush=True)
    print(f"Off-script replies: model {os.environ.get('VIP_OFFSCRIPT_MODEL', 'gpt-5.4-nano')} "
          f"(fallback {os.environ.get('VIP_OFFSCRIPT_FALLBACK', 'gpt-4.1-mini')}), "
          f"OpenAI key {'found' if os.environ.get('OPENAI_API_KEY') else 'MISSING (canned replies only)'}; "
          f"Emma's description: {SYSTEM_SOURCE} ({len(SYSTEM)} chars); "
          f"spent so far ~${t['est_usd']:.4f} of ${t['budget_usd']:.2f} in {t['calls']} calls ({LOG.relative_to(ROOT)})", flush=True)
    ThreadingHTTPServer(("127.0.0.1", args.port), Handler).serve_forever()


if __name__ == "__main__":
    main()
