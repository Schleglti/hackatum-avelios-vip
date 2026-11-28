#!/usr/bin/env python3
"""Emma's voice for the live demo: design a voice, save it, pre-generate all scripted lines.

Needs ELEVENLABS_API_KEY in the environment (put it in .env; .env is git-ignored).
Stdlib only.

  python3 scripts/gen_emma_voice.py design [--voice fear]  # 3 voice previews -> frontend/audio/emma/previews[_fear]/*.mp3
  python3 scripts/gen_emma_voice.py create --pick 1 [--voice fear]
                                                           # save a preview as a voice -> voice.json / voice_fear.json
  python3 scripts/gen_emma_voice.py lines --demo demo/demo_lines.toml
                                                           # every patient line -> <id>.mp3 + manifest.json
  python3 scripts/gen_emma_voice.py demo --demo demo/demo_lines.toml
                                                           # dialog rules (triggers, requires, events) -> demo.json

The manifest holds, per line: text, trigger events and word timings (words, wtimes, wdurations in ms)
in the format TalkingHead's speakAudio() expects, so the avatar lip-syncs exactly.
"""
from __future__ import annotations

import argparse
import base64
import json
import os
import re
import sys
import tomllib
import urllib.error
import urllib.request
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
OUT = ROOT / "frontend" / "audio" / "emma"
API = "https://api.elevenlabs.io"

SPEECH_SPEED = 1.05
# eleven_v3: most natural acting, understands audio tags like [sighs]; supports character timestamps.
TTS_MODEL = "eleven_v3"

# Delivery per line (pitch/script.md + persona "pragmatist" in cases/migraine.toml). The spoken words stay exactly
# as in demo_lines.toml; only [audio tags] are added. Tags are removed again from the lip sync word timings.
DELIVERY = {  # id: (text with [audio tags], speed)
    "opening":            ("[sighs] Hi. [impatient, clipped] Can we make this quick? It's my sinuses. I just need antibiotics.", 1.1),
    "opening_voice_only": ("[sighs] Hi. [impatient, clipped] Can we make this quick? ...Sorry, everything's so bright today. "
                           "It's my sinuses. I just need antibiotics.", 1.08),
    "step1":              ("[long exhale, relieved] ...Yes. [softer, warmer] Thank you. That's better.", 0.95),
    "step2":              ("[wincing] Pounding. Like someone's hammering behind my eye. [quietly] Here.", 1.0),
    "step2_voice_only":   ("[wincing] Pounding. Like someone's hammering behind my left eye.", 1.0),
    "step3":              ("[irritated, confused] Any what? [snappy] In English, please.", 1.1),
    "step3_2":            ("[matter-of-fact] Zigzag lights. Twenty minutes. Then this.", 1.05),
    "step4":              ("[curt] No. No fever.", 1.1),
    "step5":              ("[impatient] A cold last week. It's my sinuses. [exasperated] Can I just get antibiotics?", 1.1),
    "step6":              ("[sighs] Ibuprofen. [deadpan, sarcastic] Obviously.", 1.05),
    "step6.5":            ("[swallows hard] ...Yes. [quietly, queasy, embarrassed] I threw up once this morning.", 0.92),
    "step6.5_voice_only": ("[quietly, queasy] Sorry. I feel sick. ...I threw up once this morning.", 0.92),
    "step7":              ("[hesitant, quieter] ...The pill. [unsure] Does that count?", 0.95),
    "step8":              ("[embarrassed, quietly] ...Five a day. [awkward little laugh] I know, I know.", 0.92),
    "step8_2":            ("[embarrassed, quietly] ...Five a day. [awkward little laugh] I know, I know.", 0.92),  # same as step8
    "step9":              ("[quietly] My gran had one. She was 82... [suddenly scared] Wait. Could it have been a stroke? This morning?", 1.05),  # same as step9_2
    "step9_2":            ("[quietly] My gran had one. She was 82... [suddenly scared] Wait. Could it have been a stroke? This morning?", 1.05),
    "step10":             ("[relieved exhale] Okay. [softly, warmly] Thank you. That helps.", 0.93),
    "step10_2":           ("[anxious, voice shaking] Sorry, but... you didn't answer. Was it a stroke?", 1.03),
    # Canned replies when the student goes off script and the live (LLM) reply is not available in time.
    "offscript_what":     ("[irritated, confused] Sorry... what was that?", 1.05),
    "offscript_back":     ("[sighs, impatient] Can we stick to my headache?", 1.08),
    "offscript_this":     ("[impatient] Can we stick to this, please?", 1.08),
    # Thinking sounds: played at once when the student goes off script, while the live reply is being made.
    "filler_hm":          ("[thinking, short] Hm.", 1.0),
    "filler_mm":          ("[sighs, thinking] Mm...", 1.0),
    "filler_well":        ("[thinking, hesitant] Well...", 1.0),
    "filler_uh":          ("[nervous, hesitant] Uh...", 1.0),
}
# Lines that are not in demo_lines.toml: off-script fallbacks (step "-").
EXTRA_LINES = [
    {"id": "offscript_what", "step": "-", "text": "Sorry... what was that?", "events": []},
    {"id": "offscript_back", "step": "-", "text": "Can we stick to my headache?", "events": []},
    {"id": "offscript_this", "step": "-", "text": "Can we stick to this, please?", "events": []},
    {"id": "filler_hm", "step": "-", "text": "Hm.", "events": []},
    {"id": "filler_mm", "step": "-", "text": "Mm...", "events": []},
    {"id": "filler_well", "step": "-", "text": "Well...", "events": []},
    {"id": "filler_uh", "step": "-", "text": "Uh...", "events": [], "voice": "fear"},
    # Cold open (demo/cold_open.md): the SAME voice, flat on purpose: no emotion tags, older model, full stability.
    {"id": "cold_open", "step": "0-", "events": [],
     "text": "I have a headache. It started this morning. I saw flickering lights. I take ibuprofen and the "
             "contraceptive pill. I smoke five cigarettes a day.",
     "model": "eleven_multilingual_v2", "robot": True,
     "settings": {"stability": 1.0, "similarity_boost": 0.8, "style": 0.0, "use_speaker_boost": False, "speed": 0.95}},
]

# Emma always speaks with ONE voice (the default voice). Soft / fear below only set the pace and the mood label;
# the emotion comes from the [audio tags] in DELIVERY (eleven_v3), so it is the same woman under different emotions.
# (voice_soft.json / voice_fear.json are kept but no longer used for the audio.)
# Moods for Emma (persona "pragmatist", cases/migraine.toml):
#   default: the irritable lawyer.
#   fear:    the emotional switch EM1 ("the armour cracks: drops the sarcastic tone, voice shakes, speaks faster",
#            pitch/script.md step 9). Used for every line that starts or keeps EM1.
VOICES = {
    "default": {
        "file": "voice.json", "previews": "previews",
        "description": ("Sharp, clipped, irritated voice of a 28 year old British woman in pain, quiet because noise hurts, "
                        "fast and sarcastic, sighing"),
        "sample": ("Hi. Can we make this quick? It's my sinuses. I just need antibiotics. Pounding. Like someone's hammering "
                   "behind my eye. Ibuprofen. Obviously. A stroke? My gran had a stroke... Could that be what happened this morning?"),
        # Calm delivery: higher stability, little style (more style made her sound close to sobbing).
        "settings": {"stability": 0.5, "similarity_boost": 0.8, "speed": SPEECH_SPEED},
    },
    "soft": {
        "file": "voice_soft.json", "previews": "previews_soft",
        "description": ("Young British woman, 28, when her guard drops: quiet, tired, softer and warmer, a little "
                        "embarrassed or relieved, natural and understated, not dramatic, not crying"),
        "sample": ("...Yes. Thank you. That's better. ...The pill. Does that count? ...Five a day. I know, I know. "
                   "...Yes. I threw up once this morning. Okay. Thank you. That helps."),
        "settings": {"stability": 0.5, "similarity_boost": 0.8, "speed": 0.95},
    },
    "fear": {
        "file": "voice_fear.json", "previews": "previews_fear",
        "description": ("Young British woman, 28, suddenly frightened: the sarcasm is gone, her voice is quiet, slightly "
                        "shaky and breathy, she speaks a little faster, worried but composed, not crying"),
        "sample": ("A stroke? My gran had a stroke... Could that be what happened this morning? My gran had one. She was "
                   "eighty two... Wait. Could it have been a stroke? Sorry, but... you didn't answer. Was it a stroke?"),
        "settings": {"stability": 0.5, "similarity_boost": 0.8, "speed": 1.08},
    },
}
FEAR_EVENTS = ("emotion_start:EM1", "emotion_missed:EM1")
# Lines where her guard is down (relief, embarrassment, nausea) use the soft voice; the irritated
# default voice keeps the sarcastic / impatient lines (pitch/script.md, persona "pragmatist").
SOFT_LINES = {"step1", "step6.5", "step7", "step8", "step8_2", "step10"}


def load_env():
    env = ROOT / ".env"
    if env.exists():
        for line in env.read_text().splitlines():
            m = re.match(r"\s*([A-Z0-9_]+)\s*=\s*(.*?)\s*$", line)
            if m and not line.lstrip().startswith("#") and m.group(2):
                os.environ.setdefault(m.group(1), m.group(2).strip("'\""))
    key = os.environ.get("ELEVENLABS_API_KEY")
    if not key:
        sys.exit("ELEVENLABS_API_KEY is not set (add it to .env in the repo root).")
    return key


def post(key: str, path: str, body: dict, query: str = "") -> dict:
    req = urllib.request.Request(f"{API}{path}{query}", data=json.dumps(body).encode(), method="POST",
                                 headers={"xi-api-key": key, "Content-Type": "application/json"})
    try:
        with urllib.request.urlopen(req, timeout=120) as r:
            return json.loads(r.read())
    except urllib.error.HTTPError as e:
        sys.exit(f"ElevenLabs {path}: HTTP {e.code}: {e.read().decode(errors='replace')[:600]}")


def design(key: str, args):
    v = VOICES[args.voice]
    out = OUT / v["previews"]
    out.mkdir(parents=True, exist_ok=True)
    r = post(key, "/v1/text-to-voice/design",
             {"voice_description": v["description"], "model_id": "eleven_multilingual_ttv_v2", "text": v["sample"],
              "loudness": 0.3, "guidance_scale": 5},
             "?output_format=mp3_44100_128")
    previews = []
    for i, p in enumerate(r["previews"], 1):
        f = out / f"preview_{i}.mp3"
        f.write_bytes(base64.b64decode(p["audio_base_64"]))
        previews.append({"n": i, "file": str(f.relative_to(ROOT)), "generated_voice_id": p["generated_voice_id"],
                         "duration_secs": p.get("duration_secs")})
        print(f"preview {i}: {f.relative_to(ROOT)}  ({p.get('duration_secs')} s)")
    (out / "previews.json").write_text(json.dumps(previews, indent=1))
    print(f"Listen, then: python3 scripts/gen_emma_voice.py create --voice {args.voice} --pick <n>")


def create(key: str, args):
    v = VOICES[args.voice]
    previews = json.loads((OUT / v["previews"] / "previews.json").read_text())
    p = next((x for x in previews if x["n"] == args.pick), None)
    if not p:
        sys.exit(f"no preview {args.pick}")
    name = "VIP Emma (migraine, pragmatist)" + ("" if args.voice == "default" else f" - {args.voice}")
    r = post(key, "/v1/text-to-voice", {"voice_name": name, "voice_description": v["description"],
                                        "generated_voice_id": p["generated_voice_id"]})
    (OUT / v["file"]).write_text(json.dumps({"voice_id": r["voice_id"], "from_preview": args.pick,
                                             "description": v["description"]}, indent=1))
    print(f"voice_id {r['voice_id']} saved to {(OUT / v['file']).relative_to(ROOT)}")


# Words the TTS mispronounces: sent in this spelling. The word timings keep it (better mouth shapes for lip sync);
# the page shows the real word in the subtitles (SAY_AS in frontend/patient_sit.html).
SAY_AS = {}   # e.g. {"word": "spoken spelling"}; "ibuprofen" -> "eye-byoo-PROH-fen" sounded worse than the plain word


def say_as(text: str) -> str:
    for word, spoken in SAY_AS.items():
        text = re.sub(rf"\b{word}\b", lambda m: spoken[0].upper() + spoken[1:] if m.group()[0].isupper() else spoken,
                      text, flags=re.I)
    return text


ROBOT_MIX = 0.45                             # 0 = clean voice, 1 = full robot (0.8 was hard to understand)
CLEAN = ROOT / "logs" / "clean_audio"        # unprocessed copies (git-ignored), so the mix can change for free


def robotize(path: Path, mix: float = ROBOT_MIX, fresh: bool = True):
    """Slightly robotic, flat voice for the cold open: ffmpeg's FFT 'robotization' (phase set to zero), mixed with
    the original so it stays clear. Same length, so the word timings for lip sync still fit. Needs ffmpeg."""
    import shutil, subprocess
    if not shutil.which("ffmpeg"):
        print(f"  ffmpeg not found: {path.name} stays unprocessed")
        return
    CLEAN.mkdir(parents=True, exist_ok=True)
    clean = CLEAN / path.name
    if fresh:
        clean.write_bytes(path.read_bytes())   # just came from ElevenLabs: keep the clean take
    elif not clean.exists():
        sys.exit(f"no clean take {clean}: run `lines --only {path.stem}` once")
    tmp = path.with_suffix(".robot.mp3")
    filt = ("[0:a]asplit=2[a][b];"
            "[b]afftfilt=real='hypot(re,im)*sin(0)':imag='hypot(re,im)*cos(0)':win_size=512:overlap=0.75[r];"
            f"[a][r]amix=inputs=2:weights='{1 - mix} {mix}':normalize=0,highpass=f=160,lowpass=f=6500[m]")
    subprocess.run(["ffmpeg", "-y", "-loglevel", "error", "-i", str(clean), "-filter_complex", filt, "-map", "[m]",
                    "-ar", "44100", "-b:a", "128k", str(tmp)], check=True)
    tmp.replace(path)
    print(f"  {path.name}: robotized ({int(mix * 100)} % robot)")


def words_from_alignment(al: dict) -> dict:
    """Character timestamps -> TalkingHead word timings (ms)."""
    words, wtimes, wdurations = [], [], []
    cur, start, end = "", None, None
    in_tag = False
    for ch, s, e in zip(al["characters"], al["character_start_times_seconds"], al["character_end_times_seconds"]):
        # [audio tags] are not spoken: treat them like whitespace.
        if ch == "[":
            in_tag = True
        if in_tag:
            if ch == "]":
                in_tag = False
            ch = " "
        if ch.isspace():
            if cur:
                words.append(cur); wtimes.append(round(start * 1000)); wdurations.append(round((end - start) * 1000))
            cur, start = "", None
            continue
        if start is None:
            start = s
        cur += ch
        end = e
    if cur:
        words.append(cur); wtimes.append(round(start * 1000)); wdurations.append(round((end - start) * 1000))
    return {"words": words, "wtimes": wtimes, "wdurations": wdurations}


def line_ids(demo: dict) -> list[tuple[dict, str | None]]:
    """Every [[line]] in file order with its audio id (None when the patient stays silent)."""
    out, seen = [], {}
    for ln in demo.get("line", []):
        if not ln.get("patient"):
            out.append((ln, None))
            continue
        n = seen[ln["step"]] = seen.get(ln["step"], 0) + 1
        out.append((ln, f"step{ln['step']}" + (f"_{n}" if n > 1 else "")))
    return out


def demo_json(args):
    """demo_lines.toml -> frontend/audio/emma/demo.json for the in-browser dialog engine (no API calls)."""
    demo = tomllib.loads(Path(args.demo).read_text())
    out = {"source": "demo/demo_lines.toml", "case": demo.get("case"), "persona": demo.get("persona"),
           "opening": {"audio": "opening", "audio_voice_only": "opening_voice_only" if demo.get("opening_voice_only") else None,
                       "events": demo.get("opening_events", [])},
           "lines": []}
    for ln, lid in line_ids(demo):
        out["lines"].append({"step": ln["step"], "audio": lid,
                             "audio_voice_only": (lid + "_voice_only") if lid and ln.get("patient_voice_only") else None,
                             "triggers": [t.lower() for t in ln.get("triggers", [])], "requires": ln.get("requires", []),
                             "events": ln.get("events", []), "events_after_audio": ln.get("events_after_audio", []),
                             "once": ln.get("once", False), "priority": ln.get("priority", False),
                             "patient": ln.get("patient", ""), "example": ln.get("student_example", "")})
    OUT.mkdir(parents=True, exist_ok=True)
    (OUT / "demo.json").write_text(json.dumps(out, indent=1, ensure_ascii=False))
    print(f"{len(out['lines'])} lines -> {(OUT / 'demo.json').relative_to(ROOT)}")


def lines(key: str, args):
    voice_ids = {k: json.loads((OUT / v["file"]).read_text())["voice_id"] for k, v in VOICES.items() if (OUT / v["file"]).exists()}
    if args.voice:
        voice_ids["default"] = args.voice
    demo = tomllib.loads(Path(args.demo).read_text())
    todo = [{"id": "opening", "step": 0, "text": demo["opening"], "events": demo.get("opening_events", [])}]
    if demo.get("opening_voice_only"):
        todo.append({"id": "opening_voice_only", "step": 0, "text": demo["opening_voice_only"], "events": []})
    for ln, lid in line_ids(demo):
        if lid is None:
            continue
        todo.append({"id": lid, "step": ln["step"], "text": ln["patient"], "events": ln.get("events", []),
                     "triggers": ln.get("triggers", []), "requires": ln.get("requires", [])})
        if ln.get("patient_voice_only"):
            todo.append({"id": lid + "_voice_only", "step": ln["step"], "text": ln["patient_voice_only"], "events": []})

    todo += [dict(x) for x in EXTRA_LINES]
    OUT.mkdir(parents=True, exist_ok=True)
    manifest = {"voices": voice_ids, "model_id": TTS_MODEL, "lines": []}
    keep = {}
    if args.only:
        # Regenerate only these ids; keep every other line from the existing manifest.
        only = set(args.only.split(","))
        old = json.loads((OUT / "manifest.json").read_text())
        keep = {l["id"]: l for l in old["lines"] if l["id"] not in only}
    for item in todo:
        if item["id"] in keep:
            manifest["lines"].append(keep[item["id"]])
            continue
        # Fear lines: the EM1 line itself and its voice only variant (same id prefix).
        fear = any(e in FEAR_EVENTS for e in item["events"]) or any(
            x["id"] == item["id"].removesuffix("_voice_only") and any(e in FEAR_EVENTS for e in x["events"]) for x in todo)
        base = item["id"].removesuffix("_voice_only")
        vkey = (item["voice"] if item.get("voice") in voice_ids else
                "fear" if fear and "fear" in voice_ids else
                "soft" if base in SOFT_LINES and "soft" in voice_ids else "default")
        item["voice"] = vkey   # the mood (pace and logging); the voice itself is always Emma's default voice
        text, speed = DELIVERY.get(item["id"], (item["text"], VOICES[vkey]["settings"]["speed"]))
        text = say_as(text)   # spoken spelling (the manifest text stays the real word)
        settings = item.get("settings") or {**VOICES[vkey]["settings"], "speed": speed}
        model = item.get("model", TTS_MODEL)
        # eleven_v3 sometimes adds or repeats audio after the text. The mp3 is CBR 128 kbit/s, so its length
        # is bytes * 8 / 128000; if it runs well past the last aligned character, generate again.
        for attempt in range(4):
            r = post(key, f"/v1/text-to-speech/{voice_ids['default']}/with-timestamps",
                     {"text": text, "model_id": model, "voice_settings": settings},
                     "?output_format=mp3_44100_128")
            audio = base64.b64decode(r["audio_base64"])
            al = r.get("normalized_alignment") or r["alignment"]
            spoken_end = max(al["character_end_times_seconds"] or [0])
            audio_len = len(audio) * 8 / 128000
            if audio_len - spoken_end < 0.9:
                break
            print(f"  {item['id']}: audio {audio_len:.1f} s but text ends at {spoken_end:.1f} s -> retry")
        f = OUT / f"{item['id']}.mp3"
        f.write_bytes(audio)
        if item.get("robot"):
            robotize(f)
        timing = words_from_alignment(al)
        manifest["lines"].append({**{k: v for k, v in item.items() if k not in ("model", "settings", "robot")},
                                  "audio": f"audio/emma/{f.name}", **timing})
        print(f"{item['id']:<22} {vkey:<7} {len(timing['words']):>2} words  {item['text']}")
    (OUT / "manifest.json").write_text(json.dumps(manifest, indent=1, ensure_ascii=False))
    print(f"-> {(OUT / 'manifest.json').relative_to(ROOT)}")


def main():
    ap = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    sub = ap.add_subparsers(dest="cmd", required=True)
    d = sub.add_parser("design"); d.add_argument("--voice", choices=VOICES, default="default")
    c = sub.add_parser("create"); c.add_argument("--pick", type=int, required=True)
    c.add_argument("--voice", choices=VOICES, default="default")
    l = sub.add_parser("lines"); l.add_argument("--demo", default=str(ROOT / "demo" / "demo_lines.toml")); l.add_argument("--voice")
    l.add_argument("--only", help="comma separated line ids to (re)generate; the rest of manifest.json is kept")
    r = sub.add_parser("robot", help="re-mix the robot voice of the cold open from the clean take (no credits)")
    r.add_argument("--mix", type=float, default=ROBOT_MIX)
    j = sub.add_parser("demo"); j.add_argument("--demo", default=str(ROOT / "demo" / "demo_lines.toml"))
    args = ap.parse_args()
    if args.cmd == "robot":
        for item in EXTRA_LINES:
            if item.get("robot"):
                robotize(OUT / f"{item['id']}.mp3", args.mix, fresh=False)
        return
    if args.cmd == "demo":
        return demo_json(args)
    key = load_env()
    {"design": design, "create": create, "lines": lines}[args.cmd](key, args)


if __name__ == "__main__":
    main()
