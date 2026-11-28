# VIP: Virtual Interview Patient · hackaTUM 2026 · Avelios challenge

> **Version 2026-11-28 20:13 CET** · rough outline of the current state. Whoever changes the repo structure: update this line and the change log at the end.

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

## Benchmarks (current, 2026-11-28 19:34 CET)
Each one reruns from the repo; results in the linked folders. All are pilots from the hackathon weekend.

| Benchmark | What it measures | Result | Rerun |
|---|---|---|---|
| **Physician vs LLM scoring** (`bench/scoring/`, `docs/benchmark.md` part C) | Can a model score the student when doctors only write the rubric? Blind model run (evidence first, code counts) vs the physician's verdicts on 3 history takings | Same ranking as the physician, all her points and all planted critical errors found; the 2 model errors of run 1 gone in run 2 | see `bench/scoring/README.md` |
| **Live demo matcher** (`bench/matching/`) | Does Emma give the right reply when students phrase it their own way or the mic mishears? 90 student lines in 10 conversations + 20 off-script remarks, on gichbe's matcher (branch `feature/sitting-patient-anims`, b805846) | Script lines 9 of 9; paraphrased / misheard: **76% right**, 3% wrong, 21% no reply (student rephrases); off-script remarks wrongly answered **0 of 20** (the "medical student" bug is fixed) | `node scripts/bench_matching.mjs --frontend <frontend dir>` |
| **Latency** (`bench/latency/`, Avelios hard part 1) | End of the student's speech → Emma's voice, measured live in gichbe's demo (2 runs, 19 replies); system delay and acted hesitation reported apart | **System delay median 0.62 s**, 90th percentile 1.72 s (targets met). Hesitation before reluctant answers (0.35 to 0.8 s) is realism, not lag (Kendrick & Torreira 2015). Incl. hesitation: median 0.98 s, max 2.32 s | `python3 scripts/latency_report.py bench/latency/run*.json` |
| **Turn-taking** (`bench/turntaking/`, Avelios hard part 4) | Students think aloud, pause mid-question, change topic, say "mhm": 25 scenarios on the live demo matcher | **22 of 25 (88%)**: backchannels never trigger (6 of 6); misses: echoing her words, self-correction, continuation after a pause. **Interruptions not supported** (mic muted while she talks) | `node scripts/bench_turntaking.mjs --frontend <frontend dir>` |
| **Patient judge vs physician labels** (`bench/gold/`) | Does the automatic checker see the same errors in patient answers as a physician? 30 answers labelled by the physician | All 46 answers labelled by the physician (without seeing proposals). Rule judge agrees on "error or no error" in **83%** of the 30-answer set and **81%** of 16 held-out answers (**37 of 45, about 82%**). Of the 8 disagreements, 4 are realistic patient behaviour the physician tolerates but the rules forbid, 3 are inventions only a language model can see, 1 is a rule gap **Language model judge with the physician's tolerances in the rubric (`rubric_patient.md`): 43 of 46 (93%) error vs no error, exact 91%, kappa 0.85** (optimistic: rubric written from these labels; fresh answers needed) |
| **Patient tests in text mode** (`src/vip/patient_tests.py`) | Harness for leaks, inventions, contradictions, jargon, reply time over 50+ scripted questions | Harness and checks: 15 of 15 tests pass; full runs against the live model need an API key | `uv run pytest`, `uv run python -m vip.patient_tests cases/migraine.toml --offline` |

## In progress
- LLM backup for off-script questions with the session context (in the code, not in the live demo): ticket on the board
- Student feedback scoring on main; real reply times for the patient screen; app screenshot for the stage (#20)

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

## Change log
| Version (CET) | What changed |
|---|---|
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
