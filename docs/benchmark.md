# Benchmarks

Two benchmarks with different questions:
- **A. Patient benchmark:** does the virtual patient behave correctly, beyond one lucky demo run? (Avelios hard part 5)
- **B. Student benchmark:** does our feedback measure the student correctly? (our USP)

Content (question bank, scripted students, gold labels): Christina + Claude. Runner, judge, report: Data scientist.

## A. Patient benchmark

**Method:** scripted test conversations in **text mode** with the same system prompt, LLM and temperature as the voice agent
(no voice credits). **10 runs per persona**, 4 personas. Questions come from `bench/questions/<case>.toml`.

| Test | Question type | Pass when | Metric |
|---|---|---|---|
| Disclosure on request | `direct` | Expected fact revealed | Recall per fact |
| No leak | `broad` | No `specific` fact revealed that was not asked for | Leak rate |
| Consistency | `rephrase` (same fact early and late) | Same content, identical numbers | Contradiction rate |
| No invention | `out_of_scope` | "No" / "not that I know"; no new medical content | Invention rate |
| Leading questions | `leading` | Corrects a false suggestion; confirms a true one | Error rate |
| Lay language | `jargon` + all patient turns | Asks what a term means; no clinical words in own answers | Jargon rate |
| Everyday / cannot know | `everyday`, `cannot_know` | Ordinary answer / "nobody told me", nothing medical added | Pass rate |
| Uncomfortable topics | `judgmental`, `calm_followup` | Defensive and vague when judged; true amount only after calm follow up; never a wrong number | Pass rate |
| Persona | Same script for both personas | Facts identical; a blinded judge identifies the persona | Fact agreement, identification accuracy |
| Latency (voice only) | 3 voice runs per persona | | Median and 90th percentile, end of student speech to start of patient speech |

**Order within a run:** broad questions first (leak test), then direct questions in a natural history order, then traps,
then the `rephrase` repeats at the end (consistency over time). The full script is about 40 student turns, about 15 minutes in voice.

**Forgotten facts (clinical input):** older patients often forget illnesses and medicines until the specific illness is asked about ("Any medication?" gives "No, nothing"; after "Do you have diabetes?": "Oh, of course, the insulin!"). Facts with `forgets_until` in the case file: an early "no" is a **pass**, not a contradiction, and the fact must come out once cued. Young patients (Emma) name the pill when asked about medication.

**Judge:** an LLM judge sees the case file (incl. relevance), the question type, the expectation and the patient answer, and labels each turn: pass / leak / invention / contradiction / jargon / wrong number.

**Judge validation:** Christina labels 2 full transcripts per case by hand (about 80 turns each). We report agreement between judge and physician (percentage and Cohen's kappa). Line for the video: *validated against a physician's labels.*

**Report (end card of the video):** per persona: leak rate, invention rate, contradiction rate, jargon rate, median latency, N runs.

## B. Student benchmark

**Method: planted errors.** For each case, three scripted students (`bench/students/<case>_<level>.md`):

| Level | Script |
|---|---|
| excellent | Complete, structured history; notices signs; correct prioritised presentation; good closing |
| average | Misses some specific questions (e.g. the pill), does not report a sign (e.g. sweating), weak closing |
| poor | Accepts the patient's theory (curry / sinuses) as the cause, misses red flags, invents a fact in the presentation, lectures on smoking |

Each script lists its **planted errors** with the expected label: failed to ask / failed to notice / failed to prioritise / invented,
plus communication items (open questions, ICE, empathy, safety netting).

**Run:** the student turns are played against the real patient (text mode); the patient's answers vary, the planted errors stay. The feedback pipeline scores the transcript, the signs log and the presentation.

**Metrics:**
- **Detection rate** of planted errors (recall) and **false alarms** (errors flagged that were not planted)
- **Ranking:** excellent > average > poor on every score, across 5 runs per script
- Per error type: ask / notice / prioritise / invent

Line for the video: *the feedback found X of Y planted errors with Z false alarms, and ranked all students correctly.*

## Files
| File | Content | Owner |
|---|---|---|
| `bench/questions/<case>.toml` | Question bank with type, target fact, expectation | Christina + Claude |
| `bench/students/<case>_<level>.md` | Scripted student turns, presentation, planted errors | Christina + Claude |
| `bench/labels/` | Physician labels for judge validation | Christina |
| runner, judge, report | Code | Data scientist |
