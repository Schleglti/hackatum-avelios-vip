# Benchmarks

Every number in the project README comes from a folder here; each has its data, the rubric fixed before the run, and a
report. Rerun commands are in the [project README](../README.md#run-it).

| Folder | What it measures | Result |
|---|---|---|
| [gold/](gold/) | Patient judge vs physician labels on Emma's answers (leaks, inventions, contradictions, jargon) | 43 of 46 (language-model judge), 37 of 45 (rule checker) |
| [latency/](latency/) | End of the student's speech to Emma's voice, live runs | median 0.62 s |
| [turntaking/](turntaking/) | Pauses, "mhm", self-corrections, topic changes | 25 of 25 with the patch, 9 of 10 held out |
| [matching/](matching/) | Paraphrased and misheard student lines | 76% right, 3% wrong |
| [offscript/](offscript/) | Questions outside the demo script, judged blind | 37 of 38 |
| [miller/](miller/) | The second patient, all 51 bank questions, judged blind | 49 of 51 |
| [scoring/](scoring/) | A model scoring 3 history takings vs the physician | same ranking, all critical errors found |
| [questions/](questions/) | The question banks per case | |
| [students/](students/) | Scripted students (poor, average, excellent) per case | |
| `jargon.toml` | Medical words a patient would not use | |
