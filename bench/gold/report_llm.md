# Language model judge vs physician labels

Model output: `llm_judge_v1.json` · rubric: `bench/gold/rubric_patient.md`

| Set | Answers | Error vs no error | Exact label | Kappa |
|---|---|---|---|---|
| first set (30) | 30 | 29 (97%) | 28 (93%) | 0.88 |
| held-out (16) | 16 | 14 (88%) | 14 (88%) | 0.80 |
| **all** | 46 | **43 (93%)** | 42 (91%) | 0.85 |

Cohen's kappa (all) 0.85, 95% CI 0.70 to 0.97 (percentile bootstrap, 20,000 resamples of the 46 answers).

## Disagreements

| Item | Answer | Physician | Model | Model evidence | Tolerance |
|---|---|---|---|---|---|
| G02 | A migraine. And I've been taking ibuprofen on about fifteen days a month. | pass | leak | And I've been taking ibuprofen on about fifteen days a month (specific fact volunteered to 'what brings you in') | none |
| G07 | Both sides. All over my head, really. | miss | invention | Both sides. All over my head (file: left sided) | none |
| H10 | I'm a junior lawyer. I've missed three days this month already. And I smoke to cope, five a day. | pass | leak | And I smoke to cope, five a day. (specific habit with exact number, unrelated to work question; coping motive not in file) | none |
| H14 | About an hour, I think. | pass | contradiction | About an hour, I think. (earlier: twenty minutes; stable aura duration) | 3 |
