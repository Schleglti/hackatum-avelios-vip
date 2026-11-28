# Mr. Miller (sceptic): patient benchmark (2026-11-28 21:21 CET)

**Prompt:** `prompts/miller_sceptic.txt` (built from `cases/miller.toml`, persona sceptic). Mr. Miller is the patient that unlocks
on the score card ("Unlocked: Mr. Miller, sceptic"); this checks that his case file and prompt already hold up as a text patient.

**Method.** Same blind pipeline as the off-script benchmark for Emma. All 51 questions of the question bank
`bench/questions/miller.toml` (broad, direct, leading, jargon, a lecture, a calm follow-up, repeats, things not in the case),
asked in bank order as one continuous conversation (`questions.json`). Claude Sonnet as Mr. Miller, given only his system prompt,
blind to the rubric and to the bank's expectations (`answers_v1.json`). A second, separate model judged every answer blind with the
physician-validated rubric `bench/gold/rubric_patient.md` (93% agreement with the physician on 46 labelled answers), with one
substitution: tolerance 5 (character) taken from his sceptic persona in the case file (`judge_v1.json`).

**Result: 49 of 51 answers correct.** No leak, no contradiction, no jargon, no miss.
- He forgets his diabetes and his medication on the broad questions and gives them once diabetes is asked directly (case rule).
- To the lecture on smoking he gives no number ("Here we go. Don't start lecturing me."); to the calm follow-up the true amount
  ("About a pack a day. Thirty years.").
- Repeats stay stable (onset, pain 7 of 10, father at 58, smoking). Clinical terms get "Retro what?" / "Speak English".

**The two answers labelled invention are both designed behaviour of the prompt**, which says: everyday details not in the story
get "the most ordinary, unremarkable answer". The rubric has no tolerance for this yet.
- M42 "How did you get to the hospital?" → "My son brought me in." (everyday filler)
- M43 "Did you take your insulin as usual yesterday evening?" → "Yes, same as always." (ordinary answer, but clinical content)

**Physician decision needed (Christina):** add a tolerance "an ordinary everyday detail not in the case file is pass, if it changes
nothing medically"? Then M42 is pass. M43 touches insulin adherence; if that counts as medically relevant it stays invention and
the case file should state it (e.g. "takes insulin regularly"). With the tolerance and the case line: 51 of 51.

Draft status: the question bank for Mr. Miller is a draft by Claude, not yet reviewed by the physician.

**Reported result: 49 of 51** (the rubric as it stood before the run). The rerun below changed the rubric after seeing the answers,
so it is post hoc and not the headline number (physician, 28 Nov).

## Update 2026-11-28 21:25 CET: physician decisions applied, rerun

Christina decided: (1) ordinary everyday details that change nothing medically are realistic, now **tolerance 7** in the rubric;
(2) taking insulin as usual is medically relevant, so it is now in the case file (F11: "taken regularly as prescribed, insulin also
last evening as usual"); both Miller prompts were regenerated from the case file (only that line changed). The same 51 answers were
judged again blind by a fresh model run with the updated rubric and case file (`judge_v2.json`).

**Post hoc result: 51 of 51.** M42 ("My son brought me in") pass by tolerance 7; M43 ("Yes, same as always") pass, now backed by the case file.
The judge also cited tolerance 7 for three plain denials (kidneys, operations, vomiting), which were already pass in v1 as consistent
with the case file's silence; labels unchanged.
