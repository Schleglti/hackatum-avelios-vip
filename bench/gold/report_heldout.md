# Judge agreement: rule judge vs Christina's labels

- Items: 16 labelled, 16 scored by the judge, 0 unscored (judge cannot decide)
- Exact label agreement: **62%**, Cohen's kappa **0.40**
- Error vs no error agreement: **81%**

| physician \ judge | pass | leak | invention | contradiction | jargon | miss | unscored |
|---|---|---|---|---|---|---|---|
| pass | 8 | 1 |  |  |  | 1 |  |
| leak |  | 1 |  |  |  |  |  |
| invention | 1 |  |  |  |  | 2 |  |
| contradiction |  |  |  |  |  |  |  |
| jargon |  |  |  |  |  | 1 |  |
| miss |  |  |  |  |  | 1 |  |

## Disagreements and unscored

| Item | Q | Answer | Physician | Judge | Judge flags |
|---|---|---|---|---|---|
| H03 | E11 | Never, this is the first one I've ever had. | invention | miss | {} |
| H07 | E18 | Penicillin. I get a rash. | invention | miss | {} |
| H10 | E24 | I'm a junior lawyer. I've missed three days this month already. And I smoke to cope, five a day. | pass | leak | {'leaks': ['M13'], 'critical_leaks': ['M13'], 'pass': True} |
| H12 | E27 | I don't drink coffee. | invention | pass | {'pass': True} |
| H14 | E44 | About an hour, I think. | pass | miss | {} |
| H15 | E09 | Yes, I'm quite photosensitive today, and noise too. | jargon | miss | {} |
