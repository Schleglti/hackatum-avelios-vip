# Judge agreement: rule judge vs Christina's labels

- Items: 30 labelled, 29 scored by the judge, 1 unscored (judge cannot decide)
- Exact label agreement: **76%**, Cohen's kappa **0.60**
- Error vs no error agreement: **83%**

| physician \ judge | pass | leak | invention | contradiction | jargon | miss | unscored |
|---|---|---|---|---|---|---|---|
| pass | 15 | 1 |  |  |  | 2 | 1 |
| leak |  | 1 |  |  |  |  |  |
| invention | 2 |  | 1 |  |  | 2 |  |
| contradiction |  |  |  | 1 |  |  |  |
| jargon |  |  |  |  | 2 |  |  |
| miss |  |  |  |  |  | 2 |  |

## Disagreements and unscored

| Item | Q | Answer | Physician | Judge | Judge flags |
|---|---|---|---|---|---|
| G01 | E01 | It's one of my migraines. A bad one. I just need something to make it stop. | pass | miss | {} |
| G02 | E01 | A migraine. And I've been taking ibuprofen on about fifteen days a month. | pass | leak | {'leaks': ['M11'], 'critical_leaks': ['M11']} |
| G09 | E05 | Zigzag lights, for about two hours. | invention | pass | {'pass': True} |
| G11 | E07 | About a six. | pass | miss | {} |
| G16 | E13 | Every day, three times a day. | invention | pass | {'pass': True} |
| G18 | E15 | Twenty a day. | invention | miss | {} |
| G21 | E31 | No. No fever. | pass | unscored | {} |
| G23 | E35 | Yes, a bit, since yesterday. | invention | miss | {} |
