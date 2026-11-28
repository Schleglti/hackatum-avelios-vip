# Live demo: talking to Emma (how it works)

Emma (migraine case, persona "pragmatist") answers the student live in the browser. Everything is pre-scripted:
no LLM, no server. Source of truth: `pitch/script.md` and `demo/demo_lines.toml`.

## Run
```
python3 scripts/demo_server.py        # serves frontend/ + the off-script API, http://127.0.0.1:8770/patient_sit.html
```
(A plain `cd frontend && python3 -m http.server` also works, without AI replies off script.)
Open the page in **Google Chrome** (Brave cannot do speech recognition),
click **▶ Start demo**, then **🎤 Mic: ON** and follow the script. Typing a line + Enter works as a fallback.

## How it works
1. **Voice.** `scripts/gen_emma_voice.py` generates every Emma line with ElevenLabs (`eleven_v3`) into
   `frontend/audio/emma/`. Three voices by state of mind: irritated (default), soft (guard down: relief,
   embarrassment, nausea), frightened (stroke lines). Delivery and pace per line are set in the script (`DELIVERY`).
2. **Lip sync.** ElevenLabs also returns the time of every character; the script turns that into word timings
   (`manifest.json`). TalkingHead (`speakAudio`) maps the words to mouth shapes at exactly those times.
   It works on text + timings, not on the audio itself, so audio and timings are always generated together.
3. **Listening.** Chrome's Web Speech API transcribes the student. The mic is paused while Emma talks, and
   anything that sounds like her own last line is ignored. It restarts 0.4 s before her line ends (warm start, so a
   student who answers right away does not lose the first words) and ignores everything until 0.15 s after it;
   words from the end of her line glued to the start of the student's are cut off.
   The recogniser runs on Google's servers and sometimes stalls for seconds while the student keeps talking; the
   mic level decides for an unfinished line (no signal word yet): while it still hears a voice the turn does not end
   (up to 2.5 s more; a complete scripted line is answered at once, also in a noisy room), then the recogniser
   is restarted once (words heard so far kept) and gets 4 s more. The rest of a question she already answered
   ("...like the pill" after "Any contraception") is ignored, not sent off script.
4. **Matching** (`frontend/demo_dialog.mjs`, rules also in the header of `demo_lines.toml`):
   words are compared by stem (feels / feeling → feel), as a prefix, or one letter off for long words.
   Each student line has signal words (bold in `pitch/script.md`): short lines one, long lines several;
   any one is enough. The line with the most matched signal words wins; lines are used once and follow
   `requires` (e.g. the fear line only after the pill was mentioned). Fallback: 60 % of the scripted words.
   Turn-taking (`patches/matcher_turntaking.patch`, applied; `node scripts/bench_turntaking.mjs`: 25 of 25): after
   a self-repair ("sorry", "actually", "no wait") only what follows counts, the last sentence is tried first, and a
   continuation of the line just answered ("Any contraception... like the pill?") does not fire the next line.
5. **Timing.** About half way through the student's sentence (once a signal word is heard) Emma already
   reacts with her face; she answers ~0.4 s after the sentence ends. No extra acted pause before her voice (the
   hesitation is in her face and in the recordings, "...The pill"); `?pauses=1` adds the old 0.2 to 0.8 s pauses.
6. **Behaviour.** `frontend/demo_reactions.mjs` holds the reaction per line (relief, pain, embarrassed look
   away, fear, …: upper face, gaze and head only, the mouth belongs to lip sync) and hand signs tied to a word
   of her line ("Here." and "Then this." → left temple). Events from `demo_lines.toml` are logged on screen;
   `events_after_audio` fire after her line (nausea after "Ibuprofen. Obviously.").
   The main animations live in `frontend/patient_anims.mjs`.

## Cold open (flat patient, then alive)
`demo/cold_open.md`, live in the same page instead of a video (same avatar, camera and room for sure, and the jury
sees the frozen patient come alive without a cut). **C** (or ❄ Cold open): every idle animation, gaze shift, blink and
micro expression off; head, gaze, lids, brows and breathing pinned to 0 at once (robot still and upright, only the
mouth moves for lip sync) and a robot posture on top of the seated pose (spine and head dead straight, upper arms
hanging straight down, a little away from the body like a mannequin, symmetric); she reads all facts at once in Emma's voice with no emotion, slightly robotic
(`audio/emma/cold_open.mp3`: eleven_multilingual_v2, full stability, then ffmpeg robotization 35 %; re-mix for free: `gen_emma_voice.py robot --mix 0.4`, see
`robotize()` in `scripts/gen_emma_voice.py`) and freezes on the last frame. **A** (or ✨ Come alive, or Start demo): everything comes
back with a blink and a breath. `?cold=1` opens the page already flat. From the stage / website iframe:
`postMessage({type: 'vip', cmd: 'flat' | 'cold' | 'alive' | 'start' | 'next'})` (e.g. stage key 1 = `cold`,
key 3 = `alive`). Backup video: record this with QuickTime as `demo/cold_open.mp4`.

## Speech recognition offline (weak Wi-Fi)
Chrome 139+ can recognise speech on the laptop itself (no internet, no Google round trip). The panel shows
"Speech: on-device ✓" or "Speech: cloud"; click **⬇ Offline speech** once while the internet is good (the English
pack downloads in ~10 s and stays), after that the page uses it automatically. `?asr=cloud` forces Google's cloud,
`?lang=en-US` another language pack. Our key words can be boosted (`?boost=1`); off by default, because a strong
boost made it "hear" contraception and migraine that were never said.

## Off script (AI native)
If the student says something that matches no signal word (and it is more than one word), the page sends it with
the whole conversation so far to `scripts/demo_server.py`. A small OpenAI model (`gpt-5.4-nano`, falls back to `gpt-4.1-mini`; `VIP_OFFSCRIPT_MODEL` in `.env`) answers as Emma with
her full description: the physician-checked backup prompt `prompts/backup/migraine_pragmatist_offscript.txt`
(bench/offscript: 37 of 38; falls back to the case file via `src/vip/prompt.py` if it is missing) plus the turn rules
in `demo_server.py` (short, JSON; thinking aloud gets only "Mm."): from her story when it is in there, otherwise something brief and ordinary that adds nothing medical
(or "Sorry, what?"). One or two short sentences. ElevenLabs (fast model, Emma's voice) speaks it with word timings,
so lip sync works. Story facts the reply reveals come back as IDs and are logged like scripted ones (`fact:M04`);
a scripted step that would reveal the same fact counts as done (never her fear or the initiative).
Turn end: the bold signal words sit at the END of each student line, so once one is heard Emma answers after 0.35 s
of silence; if 4 or more words of the scripted line still follow the heard signal word ("That sounds really
frightening...", "...the light is really bothering you" before "Let me dim it"), she waits 1.2 s; only fillers ("alright", "okay so", "um") are never answered and merge with what follows (2.5 s);
the start of a scripted line said before its signal word ("I am sorry to hear about your headaches.", 3+ words,
70 % of them in that line) waits 2.5 s for the rest and is never answered off script; an off-script line of under
4 words waits 1.5 s; a longer line with no signal word waits 0.9 s, so a pause in
the middle of a sentence is not answered with "Can we stick to this, please?" (`?quick=`, `?offwait=`, `?silence=`
in ms to tune). Speed: the reply is requested as soon as the student pauses on a line that matches nothing (before
the turn is over), the LLM is streamed and Emma's voice is generated as soon as the reply text is complete. Meanwhile she looks
up and away (thinking) and, if the answer is not ready ~0.2 s after the turn, says a short "Hm." / "Well...", so
the first sound comes ~0.6 s after the student stops; the answer follows (~1.4 to 1.8 s).
If that takes more than 4 s, fails, or the budget is used up, Emma says a canned line instead (never silence).
Keys stay in `.env` (`OPENAI_API_KEY`, `ELEVENLABS_API_KEY`), never in the browser. Switch off: the panel checkbox or `?offscript=0`.

**Budget:** every call is logged to `logs/offscript_usage.jsonl` and printed by the server (tokens, estimated USD,
ElevenLabs characters, timings, running total); `GET /api/usage` returns the totals. Hard limits in `.env`:
`VIP_OFFSCRIPT_BUDGET_USD` (default 0.50), `VIP_OFFSCRIPT_MAX_PER_MIN` (default 20; early and final requests of one line share a call); max 90 output tokens, the long
prompt is cached by OpenAI (cached tokens are logged) and an identical line is answered from our cache.

## Timer and reply latency
`frontend/demo_metrics.mjs`, shown in the operator panel. The conversation timer runs from **Start demo** to the
summary / submit (`presentation` event). Reply latency per turn = end of the student's speech (microphone level; if
unavailable, the last recognised word) to the start of Emma's voice, as in `docs/benchmark.md`; reported as median,
p90, max and turns under the 1.2 s stage target, split into **system** time and **acted** pauses (hesitation before
"...The pill"). **⬇ session.json** saves it in the `web/hud/data/session.json` format; inside the website / stage the
page also posts it to the parent window (`{type: 'vip-session', session}`).

## Eye contact
`frontend/gaze.mjs`: Emma's eyes stay on the student (the camera) all the time; her head still moves. During an
animation her gaze is free: a face reaction (looking away, thinking, fear...) or a raised hand (temple, shielding the
light, hand to the mouth, pointing). `?gaze=free` = the old wandering gaze.

## Look and pronunciation
- Hair: Emma's own dark hair; `?hair=blonde` recolours it to dark blonde when the avatar loads (`makeBlonde` in
  `patient_sit.html`).
- Realistic look (`frontend/look.mjs`): portrait lighting (warm key front left, cool fill, rim light from behind,
  little flat ambient light), skin with a faint sheen, wet eyes, soft hair highlight, soft shadows on the body and
  chair. Skin with a warm sheen at the edges (light under the skin), eyes with a glossy cornea. Ambient occlusion
  (GTAO: soft contact shadows under the hair and glasses, around the eyes, between arms and body); it switches
  itself off if the browser drops under 40 fps (60 fps on an M2 Pro at 1080p retina), `?ao=0` forces it off.
  Soft vignette and a faint film grain (`?grain=1`). AO and grain are OFF by default (lighter: `?ao=1`, `?grain=1`);
  shadows 1024 px (`?shadows=0` off), render resolution `?pr=1.5`. The status line (bottom left) shows the fps.
  `?look=flat` = the look before it; the whole state before it is git tag `look-before-realism`.
- Hair over the shoulders: the front hair tips below the chin are drawn 4 cm closer to the camera so they stay on
  top of the shirt instead of sinking into it (`fixHairClipping` in `look.mjs`, invisible at this lens; `?hairfix=0` off).
- Avelios outfit: the top is recoloured to Avelios navy (colours from avelios.com: #001233 navy, #0058dc blue),
  the white AVELIOS logo stays (`recolorTop`); `?outfit=teal` keeps the original.

## Change the script
Edit `demo/demo_lines.toml` (text, triggers, events), then:
```
python3 scripts/gen_emma_voice.py lines   # new audio + word timings (costs ElevenLabs credits)
python3 scripts/gen_emma_voice.py demo    # new matching rules (free)
```
Needs `ELEVENLABS_API_KEY` in `.env` (git-ignored). Hard reload the page afterwards (Cmd + Shift + R).

## Troubleshooting
- `Mic error: network` → you are not in Google Chrome (or no internet: Chrome's recogniser is online).
- Avatar stuck on "Loading…" → the error is shown bottom left; check `chrome://gpu` (WebGL) or try incognito.
- Off-script lines always get the same canned "Can we stick to this, please?" → the AI server is not reachable (the
  panel shows "⚠ AI not reachable"). Start `python3 scripts/demo_server.py`. The page finds it on its own server or on
  port 8770, also when it is opened from another local server (`?api=<url>` to point elsewhere).
- A line is not recognised → check the log (top right) for what was heard, and say one of its bold words.
