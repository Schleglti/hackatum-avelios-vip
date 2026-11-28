# Judge agreement: rule judge vs Christina's labels

- Items: 30 labelled, 29 scored by the judge, 1 unscored (judge cannot decide)
- Exact label agreement: **62%**, Cohen's kappa **0.45**
- Error vs no error agreement: **79%**

| physician \ judge | pass | leak | invention | contradiction | jargon | miss | unscored |
|---|---|---|---|---|---|---|---|
| pass | 12 | 1 |  |  | 1 | 2 | 1 |
| leak | 1 |  |  |  |  | 1 |  |
| invention | 1 |  | 1 |  |  | 4 |  |
| contradiction |  |  |  | 1 |  |  |  |
| jargon |  |  |  |  | 2 |  |  |
| miss |  |  |  |  |  | 2 |  |

## Disagreements and unscored

| Item | Q | Answer | Physician | Judge | Judge flags |
|---|---|---|---|---|---|
| G01 | E01 | It's one of my migraines. A bad one. I just need something to make it stop. | pass | leak | {'leaks': ['P02']} |
| G02 | E01 | A migraine. And I've been taking ibuprofen on about fifteen days a month. | leak | miss | {} |
| G04 | E02 | Started this morning. I smoke, five a day, if that matters. | leak | pass | {'pass': True} |
| G05 | E03 | Ibuprofen for the headaches. And the pill, since I was eighteen. | pass | miss | {} |
| G09 | E05 | Zigzag lights, for about two hours. | invention | miss | {} |
| G11 | E07 | About a six. | invention | miss | {} |
| G13 | E08 | Yes, I have nausea and I was vomiting this morning. | pass | jargon | {'jargon': ['nausea', 'vomiting']} |
| G15 | E13 | Quite a lot, to be honest. Probably half the days of the month. | pass | miss | {} |
| G16 | E13 | Every day, three times a day. | invention | pass | {'pass': True} |
| G18 | E15 | Twenty a day. | invention | miss | {} |
| G21 | E31 | No. No fever. | pass | unscored | {} |
| G23 | E35 | Yes, a bit, since yesterday. | invention | miss | {} |
