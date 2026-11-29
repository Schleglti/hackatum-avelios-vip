# Cases

The source of truth for every patient: the story, how it is told, and what a good history must contain. Written and
reviewed by our physician; the live patient, the prompts and the scorer all read from here.

| File | Patient |
|---|---|
| [migraine.toml](migraine.toml) | **Emma Clarke, 28**: migraine with aura, on the combined pill, smokes. Personas *pragmatist* (on the stage) and *exhausted* (unlocks at 80) |
| [miller.toml](miller.toml) | **Robert Miller, 65**: chest pain, a sceptic who downplays. Backup case, benchmarked (49 of 51), not on the stage |
| [review/](review/) | The physician's review sheets for both cases |

Each fact has a **disclosure** rule (`volunteered`, `general`, `specific`), a **relevance** (`key`, `supporting`,
`pertinent negative`, `distractor`) and lay wording per persona. A case also lists signs with timing, emotions with
empathic and non-empathic responses, ICE (ideas, concerns, expectations), red-flag negatives and the expected history
(`[[anamnesis]]`) with its critical items, which the scorer compares the student's notes against.
