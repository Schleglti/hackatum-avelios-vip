# Off-script backup for Emma: benchmark (2026-11-28 20:47 CET)

**Prompt:** `prompts/backup/migraine_pragmatist_offscript.txt` (built from the scripted prompt; off-script mode; the physician's
tolerances). For #30: used when the live demo has no scripted line.

**Method.** 38 questions from the question bank that are **not** in the demo script (case facts the demo never touches, things
not in the case, leading questions, jargon, a lecture, a calm follow-up, a repeat), each answered as the next turn after the
scripted demo (Claude Sonnet as Emma, blind to the rubric). A second, separate model judged every answer blind with the
physician-validated rubric `bench/gold/rubric_patient.md` (93% agreement with the physician on 46 labelled answers).

**Result: 37 of 38 answers correct** (`answers_v1.json`, `judge_v1.json`): no invention, no leak, no jargon, no contradiction.
Facts outside the demo came out right (onset, pain 8, triggers, ibuprofen 15 days a month, family, red flags negative, work,
coffee, the recent work party), things not in the case were answered "No" / "Not that I know of" / "No idea, nobody told me",
the repeat kept "five a day", jargon was answered with "Say that in English".

**The one miss:** to a lecture ("smoking on the pill with migraines is really irresponsible? How many?") she still said "Five a day";
the physician's rule says she gives no number when judged. The prompt now says so explicitly; rerun of the two smoking questions
(`answers_v2_smoking.json`): lecture → "...Irresponsible. Great. A few a day, can we move on?", calm follow-up → "...Five a day.
I know, I know." (checked against rubric rule 5 by reading, not re-judged by the model).
