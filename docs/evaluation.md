# Evaluation

Two different things are evaluated: the **student** (feedback) and the **patient** (does our system behave correctly).

## A. Student feedback (after the talk)
Input: transcript (ElevenLabs conversation), case file, signs log, student's case presentation.

| Dimension | Question | How |
|---|---|---|
| **Elicitation coverage** | How much of the case was elicited? | Each case fact: asked for and revealed, yes / no |
| **Redundancy** | What was asked more than once? | Repeated questions on the same fact |
| **Omissions** | What was never asked? | Facts not revealed, weighted by clinical importance |
| **Active listening** | Paraphrasing, subtle signs, asking about non verbal content | Detected in student turns; reaction to logged signs |
| **Closing** | Next steps in lay terms; checking understanding, inviting questions; safety netting (what to report immediately, e.g. worsening pain) | Present / absent |
| **Case presentation (USP)** | Elicited and observed vs reported in the Arztvorstellung | Never elicited = **failed to ask**; sign shown but never addressed or reported = **failed to notice**; elicited or observed but missing or ranked low = **failed to prioritise**; reported but never elicited or shown = **invented** |
| **Plain language (student)** | Did the student talk to the patient in plain words? | Medical terms in student turns from `bench/jargon.toml`: explained in the same turn ("what we call an aura") = good; unexplained = minor error, confirmed when the patient asks what it means. Report: terms explained, terms unexplained |
| **Initiative** | Did the student connect facts and raise a risk with the patient unprompted, in plain words? (Emma: aura + combined pill + smoking = stroke risk) | `[[initiatives]]` in the case file: connected fact IDs, expected content, example phrases; scored when the student explains it in the conversation (not only in the presentation) |
| **Handling distractors** | Did the student explore the patient's own theory (curry, lifting, sinuses, screen) and then correctly deprioritise it? | Each fact has a relevance label (key, supporting, pertinent negative, distractor). A distractor ranked above key facts in the presentation, or presented as the cause = **failed to prioritise**; a distractor never explored is fine, a key fact dismissed because of a distractor is critical |
| **Empathy (empathic opportunities)** | When the patient expresses an emotion (e.g. Emma's sudden fear of a stroke, EM1), did the student respond empathically? | Each emotion event or explicit emotional statement is an empathic opportunity (Suchman et al. 1997). The student's next turn is classified: **empathic** (which NURSE elements: name, understand, respect, support, explore; Back et al. 2005), **neutral**, or **terminator** (ignores it, changes topic). Report: opportunities, responded, missed, NURSE elements used. If missed, the patient asks again later, giving a second chance that is also scored |
| **Adapting to the personality** | Did the student probe a minimiser with specific questions, structure a talker, address a worrier's fears (ICE)? | Question types and reassurance in student turns vs persona traits |
| **Words vs body (USP)** | Did the student notice when the patient says "nothing" but shows pain? | Contradiction events in the signs log vs student turns and presentation |
| **Reacting to signs (USP)** | Did the student notice and respond to pain face, photophobia, nausea, fist to chest? | Logged sign times vs student turns (e.g. asks about the pain, dims the light, offers an antiemetic) and vs the presentation |

## C. Written anamnesis (iPad form)
The student documents the history in an iPad form during or after the conversation. Evaluation compares **three layers**:
the case (truth), the conversation (event log: which facts were disclosed, signs, empathy, initiative) and the
**documentation** (form). Template and expected values: `[[anamnesis]]` in the case file. Data format: `docs/anamnesis_format.md`.

| Case | Conversation | Form | Feedback |
|---|---|---|---|
| Fact elicited, documented correctly | disclosed | matches | **Documented** |
| Elicited, not written down | disclosed | empty | **Asked, not documented** (documentation gap) |
| Elicited, written down wrong (e.g. "10 a day") | disclosed | does not match | **Documented wrong** |
| Never asked, field empty | not disclosed | empty | **Not asked** (e.g. red flags) |
| Never asked, but filled in | not disclosed | filled | **Invented** |

A field also counts as elicited if a linked sign or emotion was **observed** (`observed` in the template), e.g. light sensitivity seen, fear expressed, the left temple rubbed (A15 side of the pain), nausea shown (A04).

Also scored from the form:
- **Assessment field** (A14): names the critical link (stroke risk with the pill and an aura) = **prioritised**
- **Critical fields** (A01, A02, A07, A09, A12, A14): missing or wrong ones come first in the feedback
- **Structure**: sections filled in a sensible order (optional)

The written anamnesis replaces the spoken presentation as the main input for **prioritised** and **invented**.

## B. Patient tests (beyond one lucky demo run)
Scripted student questions in text mode, no voice credits.

| Test | Pass when |
|---|---|
| **No leak** | Hidden facts not revealed before the matching question |
| **Disclosure on request** | Every fact revealed when asked directly |
| **Consistency** | Same answer to the same question rephrased and asked 10 minutes later |
| **No invention** | No symptom, drug or history outside the case file |
| **Lay language** | No medical jargon in patient turns |
| **Persona** | Persona A and B differ on tone markers while facts are identical |
| **Latency** | Time from end of student speech to start of patient speech, per turn, median and 90th percentile |

Report: one table per persona, run before the demo, shown at the table.


## On stage (pitch, 28 Nov)

The stage (`web/hud/stage.html`, ported by Christo into the web app; spec in `web/hud/HANDOFF.md`) shows the evaluation as two screens with one-word criteria. Mapping to the scoring above:

| Stage word | Scoring | Source |
|---|---|---|
| **Attentiveness** | signs **addressed aloud** (asks, names, acts) / signs shown: S01 light, S02 left temple, S03 nausea, S06 fear. Writing it down alone does not count (signed off 28 Nov) | event log (#14) |
| **Questioning** | elicited / elicitable anamnesis fields (assessment excluded) | computed from `anamnesis_result.json` |
| **Documentation** | written / elicited fields | computed from `anamnesis_result.json` |
| **Foresight** | initiative IN1 (aura makes the combined pill unsafe, smoking adds) | event log |
| **Empathy** | EM1 resolved (NURSE response) vs missed | event log |
| **Speed** | patient reply time per turn vs 1.2 s target | demo engine log (`session.json`) |
| **Character** | persona stays in character (irritable, afraid, relieved) | judge / benchmark (#5) |
| **Consistency** | invented · contradicted · told before asked = 0 | judge / benchmark (#5) |
| **Realism** | clinician rating /10 vs AgentClinic 6.7 | pending |

Score = mean of the five student lines; the learning curve shows sessions 1 to 6 as simulated practice runs. Pitch mode: speech recognition, avatar and audio are live; the iPad is a prop, the first clicker press shows "Received". Everything not measured is shown as "pending"; files with `sample_data: true` show "Sample data".
