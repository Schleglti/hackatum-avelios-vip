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

## Three differentiators: beyond existing AI patients

### 1. Nonverbal behaviour that carries clinical meaning
Not generic emotions, but **findings a doctor must recognise**:
- **Pain face** from validated facial action units (pain related AUs: brow lowering, cheek raise / lid tightening, nose wrinkle / upper lip raise, eye closure), mapped to the avatar's facial blendshapes
- **Laboured breathing**, a **fist pressed to the chest** (Levine sign), **sweating**, **gaze aversion**
- Driven by a **clinical state that changes over time**: an ACS patient visibly deteriorates if the student loses time
- **Every sign is logged** → we measure whether students notice and respond to what they *see*, not only what they *hear*

### 2. Evaluate the full path: conversation → case presentation (Arztvorstellung)
- Compare what the student **elicited** in the interview with what they **report** in the case presentation
- Separates two errors current tools merge into one score: **failing to ask** vs **failing to prioritise**
- Plus a check for **wrong or invented facts** → specific, actionable feedback on clinical reasoning

### 3. Patients with more than one condition
Real patients rarely present with a single disease. Our cases **link facts and signs to several conditions**, e.g. a smoker with diabetes and chest pain whose shortness of breath could have more than one cause. Students must untangle overlapping findings and attribute them correctly in their presentation.

## How this maps to the judging
| Avelios criterion | Covered by |
|---|---|
| Naturalness | ElevenLabs agent (latency, interruptions), lay language, per sentence emotion |
| Medical consistency | Fixed case file, disclosure rules, invented fact check in evaluation |
| Personality | **Two personas with the same case**, different voice and behaviour |
| A demo that works | Live at the table with headset mic + backup recording + text fallback |
| (Their hard part 5: evaluation) | Differentiator 2 + automated patient tests |

## Scope order (cut from the bottom)
1. **Must:** Mr. Miller as ElevenLabs voice agent, selective disclosure, emotion, latency measured
2. **Must:** second persona, same case, clearly different personality
3. **Must:** evaluation of the student from the transcript (coverage, omissions, closing)
4. Differentiator 2: case presentation check
5. Avatar with lip sync (TalkingHead sample avatar)
6. Differentiator 1: clinical signs + state over time + logging
7. Differentiator 3 shown in the case design (already in Mr. Miller) and in the feedback
8. Not built: login, case creator UI (case file template instead), every speciality

## Risks
| Risk | Mitigation |
|---|---|
| ElevenLabs credits run out | Text mode for development; voice only for real tests and demo; watch usage |
| Lip sync from agent audio into TalkingHead | **Check** early (first 2 h): if hard, avatar shows clinical signs and idle animation without exact lip sync |
| Patient leaks facts or invents details | Disclosure rules in the prompt + automated leak / invention tests |
| Loud room | Headset mic, backup video, text fallback |
