# Physician vs LLM scoring (pilot, 28 Nov)

Claim tested: doctors only write the rubric (`rubric_migraine.md`, approved by Christina), a language model does the scoring.
Material: 3 Emma history takings (`transcripts_migraine.md`, levels hidden; built from `bench/students/`).
Physician verdicts were recorded **before** the model ran (`physician_migraine.md`). The model (Claude Sonnet, blind: only the
rubric and the transcripts, no planted errors, no physician scores) wrote `model_migraine.json`.

| | Physician | Model (att, que, doc, fore, emp; total /20) | Agreement |
|---|---|---|---|
| T2 | high, no big blunders | 4, 4, 4, 2, 4 = 18; no critical misses | yes (foresight 2: rubric question) |
| T1 | mid; empathy weak | 3, 2, 2, 0, 0 = 7 | yes (model harsher on empathy) |
| T3 | worst on everything, misdiagnosis | 2, 0, 0, 0, 0 = 2; 8 critical misses incl. invented fever, sinusitis | yes, except attentiveness 2 (should be 0) |

- Ranking identical (T2 > T1 > T3); all planted critical errors found (hidden key: T1 average, T2 excellent, T3 poor).
- Model errors: T3 attentiveness 2 although its own reason says "arguably 0 to 1"; T1 "contraception not elicited" although Emma
  volunteered the pill. Fix: the model lists evidence (which sign, quote), code computes the score.
- Rubric question for the physician: must the stroke risk be explained to the patient for full Foresight?
- Pilot only: 3 transcripts, one physician, one model run. Not a validation study.

## Run 2 (2026-11-28 18:50 CET): evidence first, the code counts
Rubric updated by the physician (Foresight depends on the patient; plan in the notes counts). The model quotes evidence per sign
and history area (`model_migraine_v2_evidence.json`), `scripts/score_compute.py` computes the scores (`model_migraine_v2.json`).

| | Model run 2 (att, que, doc, fore, emp) | Total | vs physician |
|---|---|---|---|
| T2 | 4, 4, 3, 3, 4 | 18 | high, no critical misses: agrees |
| T1 | 2, 2, 2, 1, 0 | 7 | mid, empathy weak: agrees (stricter on empathy) |
| T3 | 0, 0, 0, 0, 0 | 0 | worst possible: agrees |

Both run 1 errors are gone. Analysis and limits: `docs/benchmark.md` part C.
