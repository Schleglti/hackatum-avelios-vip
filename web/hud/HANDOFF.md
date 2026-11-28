# Handoff: evaluation screens for the website

Reference implementation: `web/hud/stage.html` (one file, plain HTML/CSS/JS, no build). Port the behaviour and look; the
data files below are the contract between the evaluation and the UI.

Preview locally:
```
python3 scripts/stage_server.py
# http://localhost:8000/web/hud/stage.html?show=4&still=1   screen 1 (you), final state
# http://localhost:8000/web/hud/stage.html?show=6&still=1   screen 2 (the patient)
# &beat=K spotlights step K (0 based) of the Oberarzt walkthrough
```

## Screens

| Screen | Left | Right |
|---|---|---|
| 1 · You (key 4) | The anamnesis app page the iPad sent (image), label "Anamnesis app (iPad) · your handwritten notes", status waiting / received hh:mm:ss / read | Score card (score today /100, delta vs last session, critical missing, learning curve) + 5 criteria: Attentiveness, Questioning, Documentation, Foresight, Empathy. Under Questioning and Documentation: "missing: ..." (critical first, max 3, +N) |
| 2 · The patient (key 6, or → after "Overall?") | Image of the avatar (`data/avatar.png`), label "The patient · Emma Clarke, 28 · persona: irritable lawyer" | Checks passed x/4 (+ pending) + 4 rows: Speed (reply time per turn vs target), Character (emotion path), Consistency (invented / contradicted / told before asked), Realism (rating vs AgentClinic 6.7 reference, pending until rated) |

## Flow
**Pitch mode (decided 28 Nov):** speech, avatar and audio are live; the iPad is a prop. On screen 1 the first → / clicker press
while waiting simulates "Received" with the prepared page `data/app_screenshot.png`. No server or wifi needed for the pitch.
The live link below stays in the build (and for Q&A: "the app sends the notes to the evaluation").

1. Key 4: "Waiting for your notes · tap Send on the iPad", score hidden.
2. iPad app: `POST /api/anamnesis` (JSON per `docs/anamnesis_format.md`, optional `"image": "data:image/png;base64,..."`).
3. Stage polls `data/anamnesis_submitted.json` (700 ms): "✓ Received hh:mm:ss" (about 1 s), then a mint scan line sweeps over the page (2.4 s), then the score fades in and the bars grow from the last session to today.
4. → / PageDown (clicker): spotlight the next criterion (others dim to 30%), bar replays last session to today. Order: the student lines, "Overall?" (score card), then screen 2 with the patient lines; lines with `"beat": false` (Foresight, Character, Realism) are shown but skipped. ← back. In pitch mode the first → while waiting = received (also key r). Key 0 = reset (`POST /api/reset`).

## Data contract (`web/hud/data/`)
| File | Written by | Used for |
|---|---|---|
| `anamnesis_submitted.json` | stage server on POST | received time, sent image path |
| `anamnesis_result.json` | evaluation (#6) | per field: `field`, `label`, `short`, `status` (documented / not_documented / documented_wrong / not_asked / invented), `critical`. Questioning = elicited / elicitable, Documentation = documented / elicited (assessment excluded); missing lists; critical count |
| `walkthrough.json` | evaluation (#6 student, #5 patient) | `student[]` (key, ask, label, now, past[6], compute, missing_status), `patient[]` (kind: seconds / check / counts / rating), `past_label`, `patient_note` |
| `session.json` | demo engine (#14) | reply time per turn (`turns[].latency_s`, `target_latency_s`) |

Total score = mean of the 5 student lines; each earlier session = mean of the same lines' `past[j]`. Any file with
`"sample_data": true` shows the label "Sample data" on screen. Rule: no invented numbers; unmeasured = null = "pending".

## Look (aligned with the challenge deck)
- Background `linear-gradient(180deg, #0d1031, #12163f 55%, #1e2257)`; cards `linear-gradient(160deg, #1b2061, #1f256a 60%, #2a2f76)`, radius 6 px, no borders
- Font Plus Jakarta Sans (400 to 800); headline with one accent word in mint `#74e0a6` ("Your history taking, **scored**.")
- Small grey labels `#a9adcf`; text `#f4f5fb`; number circles `#2a20e0`
- Status colours (validated for contrast and colour blindness on `#1d2263`): ok `#36b176`, warn `#c99322`, critical `#c95ae8`, neutral `#8a8fb8`; always with a word or symbol, never colour alone
- Thin bars (0.55vh), grey tick = last session, dashed line = target, dashed outline = pending

## Added 28 Nov evening: what she showed, and coaching tips
- **"Did you look?"** (first Oberarzt beat): a card over the lower part of the app image, "What she showed you": time (mm:ss),
  sign, ✓ how the student noticed it / ✗ not noticed. Data: `walkthrough.json` → `student[key=look].replay` (from the demo's
  event log: sign_start time + noticed event; sample until a live run).
- **"And next time?"** (new beat after "Overall?"): card "Next time" with at most 2 tips, from `data/coaching.json` (templates,
  physician approval pending) filled with the evaluated misses: critical first, never asked before not written.
- **Progression on the score card** (visible at "Overall?", no extra beat): milestone badges computed from the scored criteria
  (all signs noticed, empathy 100, foresight 100, red flags asked) and the next patient unlocking at 80 (`data/progression.json`;
  dashed "unlock 80" line on the learning curve, chip "Unlocked: Emma, exhausted"; Mr. Miller is a backup patient, not on the stage).

## Live scoring (rules, no model): `src/vip/scoring.py`

Every iPad **Send** to `scripts/stage_server.py` is also scored in the background into `web/hud/data/score_live.json`
(git ignored, cleared by `/api/reset`). The stage itself does not read it yet (pitch stays on the prepared data); the website can.

- Inputs: the submitted notes, the live demo's `session.json` (the scripted lines that played → their events from
  `demo/demo_lines.toml`), the case file, `progression.json`, `coaching.json`, and the student's history in `logs/progress_<student>.json`.
- Output: `student[]` (same keys as `walkthrough.json`: look, ask, write, ahead, fear, with `now` and `past`), `total`, `past_totals`,
  `delta`, `replay` (signs shown and noticed), `fields` (status per anamnesis field, same format as `anamnesis_result.json`),
  `milestones[]` (`won`), `unlocked_now`, `unlocked`, `next_unlock`, `tips` (max 2).
- Check: on the pitch notes + live run 1 it reproduces the physician's hand evaluation field by field and the stage's 91
  (`tests/test_scoring.py`). Limits: keyword matching; a question asked off-script fires no fact event, so a correct note on it counts
  as documented, a wrong one as invented. Optional `"student"` in the POST body keeps separate histories.
- By hand: `uv run python -m vip.scoring --notes notes.json --session web/hud/data/session.json --no-save`

### Learner model per student (no login): `src/vip/learner.py` (in `score_live.json` under `learning`)

Rules, no training needed, works from the first session. No login or user management (out of scope in the Avelios brief): for now **one shared history** (`logs/progress_default.json`); separate students later just send a name (`"student"` in the POST body); state in `logs/progress_<name>.json` (key `learner`).
- `mastery`: running average per skill (recent sessions weigh more, alpha 0.4); `readiness` = mean of them; `weakest` + a goal.
- `focus`: up to 3 notes fields not yet mastered (critical first, most often missed); a field is `mastered` after 3 documented
  sessions in a row, so a missed field keeps coming back until it sticks.
- `next_session`: same patient again until readiness reaches the unlock score (80), then the unlocked patient played least.
- Website idea (progress panel, no login): mastery bars, "Focus next time" chips, mastered fields as ticks, the recommended next patient.
