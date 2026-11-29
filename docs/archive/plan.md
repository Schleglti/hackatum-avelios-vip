# Plan

Team plan, 28 Nov 2026. Structured from Christina's notes; notes marked **Check** are open technical questions.

## Stack
| Layer | Choice | Notes |
|---|---|---|
| Conversation | **ElevenLabs Conversational AI agent**: system prompt + voice + LLM | Handles speech recognition, turn taking, interruptions and voice in one package. Feels like a phone call, low latency |
| Voice | ElevenLabs **voice designed from a description** (e.g. "65 year old long time smoker") | One voice per persona |
| Emotion | **Per sentence**, individual to the patient | **Check:** expressive tags support in the agent's TTS model; base voice settings cost latency |
| Avatar | **TalkingHead** (JS, 3D, lip sync) | Start with the sample GLB avatars in the repo; realistic patient later via MPFB in Blender (age, weight, body type) + TalkingHead add on. PlayerZero as quick online alternative. VRoid is anime style, not suitable |
| Case | Case file per patient (facts, disclosure rules, lay wording, linked conditions) | Generates the system prompt |
| Evaluation | Transcript + case file → coverage, omissions, redundancy, communication, presentation check | See `evaluation.md` |

**Budget:** ElevenLabs free API plan has 10,000 credits per month. **Check** how many agent minutes that buys; protect them for the demo and test logic in text mode (same prompt against an LLM, e.g. the Avelios OpenAI key).

## Our USP: from what the patient says and shows to what the student reports
Existing AI patients grade what the student **asked**. We evaluate the **whole clinical reasoning chain**: what the student **elicited** in the conversation, what they **observed** in the patient's clinically meaningful nonverbal signs, and what they **prioritised** in the case presentation (Arztvorstellung).

| Error type | Meaning | Detected from |
|---|---|---|
| **Failed to ask** | Fact never elicited | Transcript vs case file |
| **Failed to notice** | Sign shown, never addressed or reported | Signs log vs transcript and presentation |
| **Failed to prioritise** | Elicited or observed, but missing or ranked low in the presentation | Presentation vs expected priorities |
| **Invented** | Reported, but never elicited or shown | Presentation vs transcript and signs log |

Built from differentiators 1 and 2 below. The cases include realistic risk factors and comorbidities (diabetes, smoking, the pill), which make prioritisation realistic; multimorbidity is alluded to, not a feature of its own (decision 28 Nov).

## Personality (judging criterion: two patients with the same disease feel different)
Each persona has **numeric traits** (0 to 1) in the case file: anxiety, talkativeness, minimisation, humour, trust in doctors, emotional expression. The same facts, different patient. Traits drive:
- **Speech:** generated behaviour rules in the system prompt (`vip.prompt`), wording and humour
- **Disclosure:** a minimiser needs more specific questions; a talker volunteers in a jumble
- **Voice and face:** voice design per persona; emotional expression scales the nonverbal signs
- **The USP:** a minimiser's words and body **contradict** each other ("probably nothing" with a pain face). Noticing that contradiction is part of *failed to notice*

Teachers can create a new personality by changing six numbers, no prompt writing.

## Differentiators: beyond existing AI patients

### 1. Nonverbal behaviour that carries clinical meaning
Not generic emotions, but **findings a doctor must recognise**:
- **Pain face** from validated facial action units (pain related AUs: brow lowering, cheek raise / lid tightening, nose wrinkle / upper lip raise, eye closure), mapped to the avatar's facial blendshapes
- **Laboured breathing**, a **fist pressed to the chest** (Levine sign), **sweating**, **gaze aversion**
- Driven by a **clinical state that changes over time**: an ACS patient visibly deteriorates if the student loses time (clinical clock advances per student question, so it works in short snapshots)
- **Every sign is logged** → we measure whether students notice and respond to what they *see*, not only what they *hear*

### 2. Evaluate the full path: conversation → case presentation (Arztvorstellung)
- Compare what the student **elicited** in the interview with what they **report** in the case presentation
- Separates two errors current tools merge into one score: **failing to ask** vs **failing to prioritise**
- Plus a check for **wrong or invented facts** → specific, actionable feedback on clinical reasoning

### 3. Realistic comorbidities (alluded only)
The cases carry realistic risk factors and comorbidities, but we do not build or pitch a separate multimorbidity feature or attribution check (out of scope, decision 28 Nov).

## How this maps to the judging
| Avelios criterion | Covered by |
|---|---|
| Naturalness | ElevenLabs agent (latency, interruptions), lay language, per sentence emotion |
| Medical consistency | Fixed case file, disclosure rules, invented fact check in evaluation |
| Personality | **Two personas with the same case**, different voice and behaviour |
| A demo that works | **3:00 submission video** (the only submission, no live pitch): uncut snapshots, voice-over, subtitles (docs/archive/storyboard.md) |
| (Their hard part 5: evaluation) | Differentiator 2 + automated patient tests |

## Scope order (cut from the bottom)
1. **Must:** voice agent (ElevenLabs), selective disclosure, emotion, latency measured
2. **Must:** second persona, same case, clearly different personality
3. **USP:** case presentation check with all four error types (ask, notice, prioritise, invent)
4. **USP:** clinical signs on the avatar from the state timeline, logged (works even without perfect lip sync)
5. Student feedback page: coverage, closing, communication, reaction to signs
6. Lip sync on the avatar
8. Not built: login, case creator UI (case file template instead), every speciality

**Fallback for the USP if the avatar is late:** signs as timed, logged events shown in a simple patient view (e.g. image or short clip per sign). The evaluation logic stays identical.

## Timing and age (Avelios hard part 1: latency)
- Human turn gaps are of the order of 200 ms in casual conversation (Levinson & Torreira 2015 [T2]), consistent across languages (Stivers et al. 2009 [T1]); older people speak more slowly and pause more (Wei et al. 2024 [T3]); pain slows, anxiety speeds up. See docs/references.md.
- Production voice agents take about 0.8 to 2 s per turn; ElevenLabs says above about 700 ms feels unnatural. For a 65 year old in pain, about 1 s is realistic; the real risk is outliers above 2 s.
- Per persona in the case file: `speech_speed` (ElevenLabs agent speed, 0.7 to 1.2) and `target_gap_ms`. The client pads only when the system answers faster than the target, never on top of real latency.
- The avatar shows thinking behaviour (brief gaze away, breath, frown) during the gap, so system latency reads as human hesitation.
- Trait `precision`: low = approximate times, word searching, losing the thread (older, unwell).
- Forgetting: older patients forget illnesses and medicines until the illness is asked about directly (`forgets_until`).

## Live demo: hard scripted (decision 28 Nov)
The demo runs live, with the patient's responses far more fixed:
1. **Scripted prompt mode** (`vip.prompt --scripted`, `prompts/scripted/`): facts are revealed with the case file's lay line word for word (at most one short filler).
2. **Demo mode in the fact gating server (#14):** `demo/demo_lines.toml` holds exact student line -> patient line pairs for the demo moments, with the events to fire (signs, interventions, emotions, facts). A fuzzy match on the student's utterance returns the scripted reply without the LLM (deterministic, faster); anything else falls back to the scripted prompt.
The benchmarks still run on the normal (unscripted) patient, so the evidence is not weakened by the scripting.

## Fact gating and conversation memory (team decision 28 Nov)
Medical knowledge is separated from dialogue generation (literature: MedDialogRubrics, knowledge graph virtual patients; memory: MentalHospital, see docs/references.md section 7).

```
student speech -> ElevenLabs (ASR, turn taking) -> OUR SERVER (custom LLM endpoint, OpenAI compatible, streaming)
   1. Router (small fast model, structured output): which fact IDs / topics did the student just ask about?
      Also: judgmental tone, leading claims, thinking aloud, interventions (ECG, dim light, antiemetic)
   2. State update (deterministic, from the case file): disclosed facts and how, numbers given, forgets_until cues met,
      calm follow up reached for uncomfortable topics, student turn count (= clinical clock for the signs)
   3. Turn prompt: persona + rules + ONLY the facts eligible this turn + already disclosed facts + memory summary
      ("smoking: said 'now and then', amount not yet given"). Hidden facts are simply absent, so they cannot leak.
   4. Generator (main LLM) streams the reply back to ElevenLabs (TTS, avatar)
   5. Log every step to logs/<session>.jsonl
-> patient voice
```

**Why it pays twice:** the router's fact IDs per student turn are exactly the labels the **student benchmark** needs (coverage, failed to ask), and the turn count drives the signs (`at_turn`).
**Cost:** about 200 to 400 ms extra per turn (router); fallback to the full prompt if the router takes longer than 600 ms.
**Hosting:** ElevenLabs must reach the endpoint over public HTTPS (tunnel from a laptop or a small cloud VM); the institute server behind VPN is not reachable.
**Evaluation:** benchmark baseline (prompt only) vs gated side by side.

## Consistency (Avelios hard part 3: no invented symptoms, no contradictions, even 15 minutes in)
| Layer | What | Owner |
|---|---|---|
| 1. Closed world | Full case incl. pertinent negatives and fixed lay wording in the system prompt every turn; anything else = no / don't know | done (vip.prompt) |
| 2. Slip rules | No agreeing to leading questions; amounts once given never change; earlier answers binding | done (vip.prompt) |
| 3. Model settings | Low temperature (about 0.3); choose the LLM by invention rate and latency | Builder A (#1) |
| 4. Live monitor | Cheap second LLM checks every patient turn against the case file, logs inventions / contradictions live | Data scientist (#5) |
| 5. Long run tests | Scripted 15 minute conversations, rephrased and repeated questions, leading questions, jargon; N runs per persona; invention and contradiction rates as numbers | Data scientist (#5), question bank Christina |

## Risks
| Risk | Mitigation |
|---|---|
| ElevenLabs credits run out | Text mode for development; voice only for real tests and demo; watch usage |
| Lip sync from agent audio into TalkingHead | **Check** early (first 2 h): if hard, avatar shows clinical signs and idle animation without exact lip sync |
| Patient leaks facts or invents details | Disclosure rules in the prompt + automated leak / invention tests |
| Loud room | Demo is submitted as a **recording** (quiet room, headset mic); text fallback for the table |
| Recording looks cherry picked (Avelios: beyond one lucky demo run) | 3:00 video of **uncut snapshots** (docs/archive/storyboard.md); patient test statistics from N runs (#5) and the live consistency monitor in the video; one full unedited session linked as evidence |
