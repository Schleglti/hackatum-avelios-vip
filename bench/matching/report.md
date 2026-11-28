# Live demo matcher: benchmark

90 student lines in 10 simulated conversations (the script + paraphrases + misheard speech), 20 off-script remarks.

| Result | Count | Share |
|---|---|---|
| Emma gives the **right** reply | 67 | **74%** |
| Emma gives a **wrong** reply | 3 | 3% |
| No reply (student has to rephrase) | 20 | 22% |
| Off-script remark wrongly answered | 1 of 20 | 5% |
| The exact script lines | 9 of 9 | 100% |

## Per step

| Step | What | Right | Wrong | None |
|---|---|---|---|---|
| 1 | dim the light | 9 | 0 | 1 |
| 2 | describe the pain | 7 | 0 | 3 |
| 3 | anything before the headache | 6 | 0 | 4 |
| 6 | medication | 7 | 0 | 3 |
| 6.5 | nausea | 8 | 0 | 2 |
| 7 | contraception | 8 | 0 | 2 |
| 8 | smoking | 9 | 0 | 1 |
| 9 | stroke risk (initiative) | 7 | 2 | 1 |
| 10 | empathy | 6 | 1 | 3 |

## Not right

| Conv. | Step | Student said | Emma answered step | Matched on |
|---|---|---|---|---|
| 4 | 3 | anything unusual before it began | none |  |
| 4 | 6 | any meds | none |  |
| 5 | 1 | Would it help if I made the room darker? | none |  |
| 5 | 2 | what does the pain fill like | none |  |
| 5 | 6 | do you take any medic asian | none |  |
| 5 | 7 | any contra sep shun | none |  |
| 5 | 9 | because of the or a the pill raises your risk of a stroke | 7 | the pill, pill |
| 5 | 10 | that sounds really fright ning | none |  |
| 6 | 2 | Is it throbbing or pressing? | none |  |
| 6 | 3 | Any visual changes beforehand? | none |  |
| 6 | 6.5 | Is your stomach okay? | none |  |
| 6 | 7 | Do you take anything to avoid getting pregnant? | none |  |
| 6 | 8 | do you smoak | none |  |
| 6 | 9 | Smoking and the pill together are risky with migraine. | 7 | the pill, pill |
| 6 | 10 | It's okay to be scared. | none |  |
| 7 | 2 | tell me about the pain | none |  |
| 7 | 3 | how did it start | none |  |
| 7 | 10 | I hear you, that's a lot to take in. | none |  |
| 8 | 3 | was there anything first | none |  |
| 8 | 6.5 | are you nautious | none |  |
| 8 | 9 | That combination is dangerous for you. | none |  |
| 8 | 10 | Let's look at this together, it was a typical aura. | 9 | aura |
| 9 | 6 | anything you take every day | none |  |

## Off-script remarks answered

| Said | Emma answered step | Matched on |
|---|---|---|
| Good morning, I'm a medical student. | 6 | medic |
