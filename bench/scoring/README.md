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
