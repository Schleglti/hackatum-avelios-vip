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

### Data sources for the patient benchmark
| Source | Data | Used for |
|---|---|---|
| ElevenLabs conversation API `GET /v1/convai/conversations/{id}` | Transcript per turn, metadata, message counts, per turn metrics (if present), audio, `analysis` (evaluation criteria results with rationale, data collection, summary) | Content tests; first automatic judge via evaluation criteria |
| ElevenLabs live events (WebSocket / SDK) | `user_transcript`, `agent_response`, `interruption`, `agent_response_correction`, `client_tool_call` (`point_to`), audio chunks, `vad_score` | **Own latency measurement** (end of student speech to first patient audio), interruptions, speech recognition accuracy |
| ElevenLabs simulation / agent testing (text) | Test conversations against the real agent (dashboard, CLI, API) | Content tests without voice credits. Streaming simulate endpoint was scheduled for removal on 31 Oct 2026; check `agent-testing` / `run-tests` |
| Avatar log (ours) | Sign ID, start, end, trigger, student turn; clinical clock (turn count, interventions); `point_to` location; audio / lip sync start; words vs body events | Signs on time, deterioration and stopping, pointing, perceived latency incl. avatar, contradiction events |
| Case file + question bank (ground truth) | Fact IDs, disclosure, `forgets_until`, relevance, numbers; signs (`at_turn`, `unless`, personas); timing; expectations per question | Everything the judge compares against |

**Logging contract (Builder A + B):** one JSON lines file per session, `logs/<session>.jsonl`, every event with `t` (ms since session start), `type` (`student`, `patient`, `interruption`, `correction`, `tool`, `sign_start`, `sign_end`, `intervention`, `audio_start`), `turn` and payload. The ElevenLabs conversation ID is stored in the first line so the transcript and analysis can be fetched afterwards.

**Voice only measurements** (cost credits, 3 runs per persona with the fixed script): latency (median, 90th percentile), interruption handling, speech recognition word error rate on the case keyterms.

### State of the art and our acceptance thresholds
Published reference points (details and verification status in docs/references.md, section 7):
- Invention (hallucination) rate per turn: AgentClinic baseline 3.71%, a specialised simulator 0.31% [S1, attribution to be verified]; a 2026 systematic review proposes hallucination rate <= 5% and accuracy >= 0.80, not yet established [S2].
- Answer accuracy: 68.9% to 94.2% after adding a knowledge graph with retrieval [S2].
- Realism: AgentClinic patients 6.7/10 by clinicians [S3]; Patients With Personality judged realistic 75% vs real encounters 46.7%, PatientSim 30%, AgentClinic 11.1% [S4].
- Prompt engineering alone shows a relatively high hallucination rate and weaker consistency; separating medical knowledge from dialogue generation helps [S5].

| Metric | Threshold | Rationale |
|---|---|---|
| Invention rate per patient turn | <= 1% (stretch <= 0.5%) | Better than AgentClinic (3.71%), well below the proposed 5% |
| Leaks of critical facts (`specific` and `key`) | 0 | Selective disclosure is the core of the task |
| Recall on direct questions | >= 95% | At the level of the best reported systems |
| Number contradictions on repeats | 0 | Numbers are binding |
| Jargon in patient turns | <= 1% | Lay language |
| Persona identification (blinded judge) | >= 90% | Judging criterion personality |
| Latency median / 90th percentile | Miller <= 1.2 s / <= 2.0 s; Emma <= 0.9 s / <= 2.0 s; no turn > 3 s | Persona target gaps plus tolerance |
| Realism (Christina + 2 to 3 clinicians, blinded) | >= 7/10 | Above AgentClinic's 6.7 |

### Improvement path (if the prompt only baseline misses a threshold)
1. **Fact gating** (knowledge separated from dialogue, cf. [S2, S5]): before each reply a short step classifies which fact IDs the student asked about; only those facts reach the LLM for this turn. Via an ElevenLabs custom LLM endpoint. Cost: about 200 to 400 ms, 3 to 4 h (Builder A).
2. **Conversation state memory** (cf. [S6]): what was already said and how ("smoking: 'now and then', amount not yet given"), injected each turn.
3. **Post generation check** (cf. [S7]): the live consistency monitor; offline filtering for test runs.
4. Lower temperature, stronger LLM.
Report baseline vs improved side by side; that comparison is itself a result.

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

## C. Physician vs LLM scoring (analysis, 2026-11-28 18:50 CET)

**Question:** can the feedback be scored by a language model when doctors only write the rubric?

**Method.** Three Emma history takings (`bench/scoring/transcripts_migraine.md`, built from the scripted students, levels hidden).
The physician (Christina) approved the rubric (`rubric_migraine.md`: five criteria 0 to 4, critical misses) and gave her verdicts
**before** the model ran (`physician_migraine.md`). The model (Claude Sonnet) scored blind: rubric + transcripts only.

**Run 1** (model gives the scores): same ranking as the physician, all planted critical errors found, but two model errors:
T3 attentiveness 2 while its own reasoning said "arguably 0 to 1"; T1 "contraception not elicited" although Emma volunteered the pill.

**Run 2** (evidence first: the model quotes per sign and per history area, `scripts/score_compute.py` counts): both errors gone.

| | Physician | Model run 2 (att, que, doc, fore, emp) | Total /20 | Overlap |
|---|---|---|---|---|
| T2 | high, no big blunders | 4, 4, 3, 3, 4; no critical misses | 18 | yes |
| T1 | mid; empathy weak (does not respond to cues and distress) | 2, 2, 2, 1, 0; fear dismissed, red flags, stroke risk | 7 | yes (empathy: model stricter) |
| T3 | worst possible; light missed, thin history, misdiagnosis, attentiveness and emotion at the bottom | 0, 0, 0, 0, 0; 8 critical incl. invented fever, sinusitis | 0 | yes |

**Overlap:** ranking identical (T2 > T1 > T3); 3 of 3 overall levels; 5 of 5 specific physician points found (T1 empathy, T2 no
critical misses, T3 light missed, T3 misdiagnosis, T3 attentiveness and emotion at the bottom); all planted critical errors found.

**What the LLM can do, what stays with the physician:**
- LLM-doable: finding evidence (which sign, which question, which line in the notes), spotting invented findings and dismissed
  emotions, applying the rubric. Counting is done by code, so a score cannot contradict its own evidence.
- Physician: the rubric itself and its judgement calls. Two came up and were decided by the physician: a sign counts as noticed
  when addressed aloud **or** documented; whether to explain the stroke risk depends on the patient (explain when it changes
  behaviour or is necessary, e.g. replacing the combined pill; a plan in the notes also counts).

**Limits:** pilot, 3 transcripts, 1 physician, physician verdicts qualitative (no per criterion numbers), 1 model.
**Next:** physician scores per criterion on all 6 scripted students (Emma + Mr. Miller) and a second physician, then agreement per
criterion; the same rubric run by the feedback pipeline (#6).

## D. Against Avelios' five hard parts (review, 2026-11-28 19:38 CET)

Avelios' challenge slide: "The hard part is keeping the patient real while the student steers." Our evidence per point, and the gaps.

| Avelios hard part | What we have | Measured so far | Gap (review task) |
|---|---|---|---|
| **1 Latency**: every stage adds delay, a long pause breaks the illusion | Pre-rendered voice lines, reply about 0.3 s after the student stops, timing per persona (older patients answer slower on purpose), Speed line on the patient screen | **Measured live (2026-11-28 20:09): system delay median 0.62 s, 90th percentile 1.72 s (targets met); acted hesitation before reluctant answers reported apart as realism (Kendrick & Torreira 2015); incl. hesitation median 0.98 s** (2 runs, 19 replies, `bench/latency/report.md`); the patient screen now shows the measured run | More runs and speakers; shorten end-of-turn detection for scripted lines (slow outliers 1.3 to 1.7 s) |
| **2 Selective disclosure**: knows the whole case, reveals only when asked, in lay language | Disclosure rule per fact (volunteered, general, specific, forgotten until cued), lay wording per persona, jargon check, fact gating for free conversation | Patient judge vs physician labels: all 46 answers labelled by the physician: **83%** on the 30-answer set, **81%** on 16 held-out answers (**37 of 45, about 82%**); 4 of 8 disagreements are physician tolerance, 3 need a language model, 1 rule gap. **Language model judge with the tolerances written into `bench/gold/rubric_patient.md` (2026-11-28 19:52): 43 of 46 (93%), exact 91%, kappa 0.85**; its 3 misses are tolerances applied too strictly (natural volunteering G02, H10; duration on a repeat H14). Optimistic, because the rubric was written from these labels; harness with 50+ questions incl. leak traps | Physician tolerance: natural volunteering (smoking as coping) and misjudged durations are realistic, the rules forbid them; encode tolerance in the rubric and let a language model apply it; full harness runs against the live model (API key) |
| **3 Consistency**: no invented symptoms, no contradictions, even 15 minutes in | Facts only from the case file; repeat questions in the harness (phase 4); contradiction check on numbers | Rule judge catches contradictions and new numbers; invented symptoms need the language model judge | Long conversation test (40+ turns, the key questions repeated at the end); language model judge run on the gold set and the held-out set |
| **4 Turn-taking**: students interrupt, pause, think aloud, change topic mid-sentence | End of turn after a pause, mic muted while Emma talks (no self-trigger), signal words so one misheard word does not lose a line | Matcher: script lines 9 of 9; paraphrased / misheard 76% right, 3% wrong; off-script 0 of 20. **Turn-taking (2026-11-28 20:13): 22 of 25** (thinking aloud 7/8, topic change 5/6, pause mid-question 4/5, backchannels 6/6; `bench/turntaking/report.md`) | Interruptions (barge-in) not supported; fix echo, self-repair and continuation after a pause (#8); meaning-based fallback |
| **5 Evaluation**: show the patient behaves correctly beyond one lucky demo run | Four rerunnable benchmarks in the repo, physician-labelled test sets, honest "pending" for anything not measured | Scoring pilot (same ranking as the physician), judge 90%, matcher 76% / 0 of 20, tests 15 of 15 | Repeated runs (N ≥ 10) of the full patient harness; second physician; numbers on the stage from real runs |

## Files
| File | Content | Owner |
|---|---|---|
| `bench/questions/<case>.toml` | Question bank with type, target fact, expectation (Emma 57, Miller 51) | Christina + Claude |
| `bench/students/<case>_<level>.toml` | Scripted student turns, presentation, planted errors (6 scripts, 25 planted errors; excellent = 0, so every flag there is a false alarm) | Christina + Claude |
| `bench/labels/` | Physician labels for judge validation | Christina |
| `src/vip/patient_tests.py` | Patient benchmark runner, checks, judge, report: `uv run python -m vip.patient_tests cases/<case>.toml --persona all --runs 10 [--variant prompt\|gated] [--offline]`; results in gitignored `results/`; tests `uv run --with pytest pytest` | Data scientist |
| runner (student benchmark), judge validation | Code | Data scientist |
