# VIP: Virtual Interview Patient · hackaTUM 2026 · Avelios challenge

> **Version 2026-11-28 21:48 CET** · rough outline of the current state. Whoever changes the repo structure: update this line and the change log at the end.

A virtual patient medical students can actually talk to: a medical story revealed only when asked, a distinct personality,
visible clinical signs, a conversation that flows, and feedback for the student (conversation + handwritten notes) and for
the patient model. Submission text: [pitch/devpost.md](pitch/devpost.md).

## The challenge and our answer
| Avelios asked for | VIP |
|---|---|
| A medical background story | Case files written by a physician (`cases/*.toml`): facts with disclosure rules, red flag negatives, ICE, signs, emotions |
| A distinct personality | Personas per case (Emma: irritable pragmatist, exhausted; Mr. Miller: downplayer, sceptic): wording, timing, voice, face |
| A conversation that flows | Live speech in, lay language out, scripted live demo + fact gated free conversation |
| (our addition) Feedback | Student: Attentiveness, Questioning, Documentation, Foresight, Empathy. Patient: Speed, Character, Consistency, Realism |

## Repository map
| Path | What | Status |
|---|---|---|
| `cases/` | Case files (source of truth) and review sheets | main |
| `demo/demo_lines.toml` | Scripted live demo: Emma's lines, signal words, events | main |
| `pitch/script.md` | **The 3:00 pitch** (versioned, change log) | main |
| `pitch/devpost.md` | Devpost submission text | main |
| `frontend/` | **Live demo**: avatar (TalkingHead), voice (ElevenLabs), lip sync, speech matching, reactions; see `docs/live_demo.md` | branch `feature/sitting-patient-anims`, merging |
| `web/hud/stage.html` | Pitch stage: cover, why banner, evaluation screens, tech + close; spec `web/hud/HANDOFF.md` | main |
| `web/site/` | Website: live patient + both evaluation screens | main |
| `ipad/` | **AMI**, our anamnesis app (SwiftUI, Apple Pencil), sends notes to the evaluation | main |
| `src/vip/` | Prompt builder, fact gating server, patient tests | main (student feedback scoring: branch `feature/fact-gating`) |
| `bench/` | Question bank, scripted students, physician-labelled gold set, matcher benchmark | main |
| `scripts/` | `stage_server.py`, `judge_agreement.py`, `bench_matching.mjs` (`gen_emma_voice.py` on the frontend branch) | main |
| `docs/` | Plan, evaluation, references, animations, anamnesis format, benchmark design | main (storyboard and timeline are from the earlier video plan) |

## Quick start
```
python3 scripts/stage_server.py                  # stage + evaluation: http://localhost:8000/web/hud/stage.html (keys: h)
cd frontend && python3 -m http.server 18380      # live demo in Google Chrome: http://127.0.0.1:18380/patient_sit.html
uv run python -m vip.server --fake               # fact gating server offline (real: keys in .env)
uv run pytest                                    # tests
node scripts/bench_matching.mjs                  # live demo matcher benchmark -> bench/matching/report.md
python3 scripts/judge_agreement.py               # patient judge vs physician labels -> bench/gold/report.md
```
iPad app: `ipad/README.md`. Secrets (ElevenLabs, OpenAI keys) go in `.env`, never in git.

## Evaluation and benchmarks (2026-11-28 20:17 CET)
Every number reruns from the repository; results and data in the linked folders.

| Evaluation | What it measures | Result | Rerun |
|---|---|---|---|
| **Latency** (`bench/latency/`) | End of the student's speech → Emma's voice, measured live (19 replies); system delay and Emma's acted hesitation reported apart | **System delay median 0.62 s**, 90th percentile 1.72 s. Emma hesitates 0.35 to 0.8 s on purpose before reluctant answers, as real patients do (Kendrick & Torreira 2015) | `python3 scripts/latency_report.py bench/latency/run*.json` |
| **Selective disclosure and consistency** (`bench/gold/`) | Does the judge see leaks, inventions, contradictions and jargon in Emma's answers like a physician? 46 answers labelled by our physician | **Language model judge with the physician's rubric: 43 of 46 (93%)**, exact label 91%, kappa 0.85. Fast rule checker: 37 of 45 (82%) | `python3 scripts/llm_judge_agreement.py`, `python3 scripts/judge_agreement.py` |
| **Beyond the script** (`bench/offscript/`) | 38 questions outside the demo script, answered by Emma's backup prompt, judged blind with the physician-validated rubric | **37 of 38 correct** (no invention, leak, jargon or contradiction); the one miss (a number given to a lecture) fixed in the prompt | see `bench/offscript/report.md` |
| **Second patient** (`bench/miller/`) | Mr. Miller (sceptic), our backup case (not on the stage): all 51 bank questions, answered from his case-built prompt, judged blind with the physician-validated rubric | **49 of 51 correct** (blind, rubric as fixed before the run): forgets his diabetes until asked directly, no number to a lecture, the true amount to a calm follow-up, repeats stable; the 2 flagged answers are ordinary everyday details (who drove him, insulin as usual) | see `bench/miller/report.md` |
| **Student scoring** (`bench/scoring/`) | Doctors write the rubric, a model scores: blind model run vs the physician's verdicts on 3 history takings | Same ranking as the physician; all her points and all planted critical errors found | see `bench/scoring/README.md` |
| **Turn-taking** (`bench/turntaking/`) | Students think aloud, pause mid-question, change topic, say "mhm": 25 scenarios + 10 new ones | **22 of 25**; with the matcher patch (`patches/matcher_turntaking.patch`) **25 of 25**, and **9 of 10** on new scenarios; plain backchannels never trigger a reply | `node scripts/bench_turntaking.mjs --frontend frontend` |
| **How students really talk** (`bench/matching/`) | Paraphrased and misheard student lines (90) and off-script remarks (20) | Script lines 9 of 9; paraphrased or misheard **76% right**, 3% wrong; off-script remarks answered 0 of 20 | `node scripts/bench_matching.mjs --frontend frontend` |
| **Patient tests and scorer** (`src/vip/patient_tests.py`, `src/vip/scoring.py`) | 50+ scripted questions: broad, leading, jargon, out of scope, repeats. Rule based scorer (scores, milestones, unlock, tips) and learner model per student, no login (mastery, focus, next patient) | 19 of 19 tests pass; the scorer reproduces the physician's hand evaluation field by field (15 of 15) | `uv run pytest` |

## Research basis (full list with verification status: [docs/references.md](docs/references.md))
- **History:** the history alone led to the diagnosis in about 76 to 83% of outpatients (Hampton, *BMJ* 1975; Peterson, *West J Med* 1992).
- **Migraine:** ICHD-3 criteria (*Cephalalgia* 2018); migraine with aura rules out the combined pill (US MEC 2024, *MMWR*).
- **Non-verbal communication:** surgeons' tone of voice beyond the words predicted malpractice claims (Ambady, *Surgery* 2002);
  clinical judgements rest largely on non-verbal cues (Schmid Mast, *Patient Educ Couns* 2007); patients give clues in about half of visits,
  doctors respond to few (Levinson, *JAMA* 2000).
- **Timing:** gaps between turns are about 200 ms (Levinson & Torreira 2015; Stivers et al., *PNAS* 2009); older people speak more slowly
  (Wei et al. 2024), so timing is set per persona.
- **Pain face:** Prkachin and Solomon Pain Intensity action units (*Pain* 2008).
- **Empathy:** empathic opportunities (Suchman, *JAMA* 1997), NURSE responses (Back et al. 2005).
- **Benchmarks:** AgentClinic patient realism 6.7/10 as a reference point (arXiv 2405.07960).

Team board: https://github.com/users/Schleglti/projects/1

Secrets (ElevenLabs, OpenAI keys) go in `.env`, never in git.

## Fact gating server (custom LLM for the ElevenLabs agent, #14)
Per student turn: router (small model, structured output) labels asked fact IDs, topics and flags → deterministic state
(`vip.gating`) → turn prompt with only the eligible facts plus memory → generator streams back. Router slower than
600 ms or failing → the full prompt (`vip.prompt`, same as `prompts/`). Log per session: `logs/<session>.jsonl`.

```
cp .env.example .env                                        # fill in the keys
uv run --env-file .env python -m vip.server --port 8000     # or: uv run python -m vip.server --fake (offline)
cloudflared tunnel --url http://localhost:8000              # public HTTPS (or: ngrok http 8000)
uv run pytest                                               # offline tests
uv run python -m vip.replay                                 # scripted run, 4 personas, median router time (--live: real LLM)
```
ElevenLabs agent → LLM → Custom LLM: server URL `https://<tunnel>/<case>/<persona>/v1` (e.g. `/miller/downplayer/v1`,
`/migraine/exhausted/v1`), API key = `VIP_SERVER_KEY`. Pass `conversation_id` in the custom LLM extra body to keep
parallel conversations apart. Benchmark: `vip.server.Session("miller", "downplayer").respond(history)` returns the gated reply.

## Change log
| Version (CET) | What changed |
|---|---|
| 2026-11-28 21:48 | Mr. Miller reported as 49 of 51 (the 51 of 51 rerun came after a rubric change and is kept in the report as post hoc) |
| 2026-11-28 21:26 | Learner model per student (no login) `src/vip/learner.py`: skill mastery, fields to practise until mastered, recommended next patient |
| 2026-11-28 21:25 | Mr. Miller 51 of 51 after the physician's decisions (rubric tolerance 7, insulin adherence in the case file) |
| 2026-11-28 21:23 | Mr. Miller benchmark (49 of 51); live scorer `src/vip/scoring.py` (scores, milestones, unlock, tips) runs in the background on every Send |
| 2026-11-28 20:47 | Off-script backup benchmark (37 of 38); matcher patch for turn-taking (25 of 25, 9 of 10 held-out) |
| 2026-11-28 20:17 | Evaluation section shows the measured evaluations only |
| 2026-11-28 20:13 | Turn-taking benchmark: 22 of 25 |
| 2026-11-28 20:09 | Latency: system delay (0.62 s) and acted hesitation reported apart |
| 2026-11-28 20:07 | Latency measured live (2 runs): median 0.98 s |
| 2026-11-28 19:52 | Language model patient judge with physician tolerances: 43 of 46 (93%) |
| 2026-11-28 19:49 | Gold set fully physician-labelled; patient judge 37 of 45 (about 82%) |
| 2026-11-28 19:44 | Held-out 81% restored (physician read all 16); tuning set labels marked as in review |
| 2026-11-28 19:43 | Patient judge held-out result (81%) |
| 2026-11-28 19:38 | Patient judge fixed (stemming, distinctive words, leaks, jargon list): 79% -> 90%; held-out set added |
| 2026-11-28 19:34 | Benchmarks section updated to the current runs (matcher 76%, 0 of 20 off-script, scoring pilot run 2, tests 15 of 15) |
| 2026-11-28 18:50 | Benchmarks: physician vs LLM scoring pilot added |
| 2026-11-28 17:27 | README rewritten as an outline of the current state: challenge mapping, repository map with status, quick start, benchmarks, research basis |
