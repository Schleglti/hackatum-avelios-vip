# VIP: Virtual Interview Patient · hackaTUM 2026 · Avelios challenge

> **Version 2026-11-28 18:50 CET** · rough outline of the current state. Whoever changes the repo structure: update this line and the change log at the end.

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

## Benchmarks (current)
- **Live demo matcher** (`bench/matching/`): the exact script lines 9 of 9; 90 paraphrased or misheard student lines: 74% right reply,
  3% wrong reply, 22% no reply (student rephrases); 1 of 20 off-script remarks wrongly answered ("medical" matched "medic", fix open).
- **Patient judge vs physician labels** (`bench/gold/`): 30 patient answers labelled by our physician; the rule judge finds the same
  "error or no error" in 79% of answers; invented symptoms need the language model judge (open, #5).
- **Physician vs LLM scoring** (`bench/scoring/`, pilot): doctors write the rubric, a model scores blind with evidence first; on 3 history takings it ranked like the physician, found all of her points and all critical errors (details: `docs/benchmark.md` part C).
- **Patient tests in text mode** (`src/vip/patient_tests.py`): 50+ scripted questions; leaks, inventions, contradictions, jargon, reply time.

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
| 2026-11-28 18:50 | Benchmarks: physician vs LLM scoring pilot added |
| 2026-11-28 17:27 | README rewritten as an outline of the current state: challenge mapping, repository map with status, quick start, benchmarks, research basis |
