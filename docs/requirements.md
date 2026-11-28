# Core requirements

Derived from the Avelios challenge slides (VIP – Virtual Interview Patient) and our [plan](plan.md). We build from the hardest part outwards: **a patient you talk to without noticing the machine — low latency, voice and face in sync, interruptible.** Everything else (case logic, signs, feedback) sits on top of that pipeline and must not slow it down.

**Demo scope: exactly two cases, built deep rather than wide.** Mr. Miller (ACS, `cases/miller.toml`) and Emma Clarke (migraine with aura, `cases/migraine.toml`), each with two personas. No third case, no case creator UI, no other markets before the submission. Section 3.0 says what "really realistic" means for these two.

Priorities: **MUST** = demo fails without it · **SHOULD** = judged, plan for it · **COULD** = only if the MUSTs are green. Every requirement has a measurable acceptance check; the test that proves it is named in the last column.

---

## 1. Where the requirements come from

| Slide | What Avelios says | Our requirement IDs |
|---|---|---|
| 11 Must have | Believable medical background story | CASE-01..03 |
| 11 Must have | In English: speaks and understands English | LANG-01 |
| 11 Must have | Distinct personality, **emotion in the voice** | PERS-01..03, VOICE-04 |
| 11 Must have | Flowing conversation, reveals facts **only when asked** | TURN-01..05, CASE-02 |
| 11 Must have | Working demo (recording or live) | DEMO-01..03 |
| 11 Nice to have | History extraction, feedback, case creator, **avatar / facial expressions** | FACE-01..08, EVAL-01..03 |
| 12 Judging | **Naturalness**: fast responses, stays in character | LAT-01..06, TURN-*, FACE-* |
| 12 Judging | Medical consistency: no invented or contradictory facts | CASE-02..04, TEST-01..03 |
| 12 Judging | Personality: same disease, different patients | PERS-01..03 |
| 9 Hard parts | 1 latency · 2 selective disclosure · 3 consistency · 4 turn-taking · 5 evaluation | LAT · CASE · TURN · TEST |
| 10 Early choices | Lay language · fixed facts · **measure latency from the first prototype** · watch API costs · loud room · cut scope | LAT-05, COST-01, DEMO-02 |

---

## 2. The core: voice ↔ face pipeline

### 2.1 Pipeline and where the time goes

```
student speaks ─▶ mic ─▶ VAD / end-of-turn ─▶ ASR (final) ─▶ LLM first token ─▶ TTS first audio ─▶ network ─▶ audio out
                                                                                                   └──▶ visemes ─▶ face
```

| Stage | Budget (median) | Notes |
|---|---|---|
| End-of-turn detection | 300 ms | Biggest single lever. Too short = cuts students off mid-thought; too long = feels slow. Tune per persona (a talker jumps in faster) |
| ASR final | 150 ms | Streaming ASR; medical keyterms per case (`prompts/*_keyterms.txt`) |
| LLM time to first token | 350 ms | Short system prompt where possible, short replies (1–3 sentences), small fast model |
| TTS time to first audio | 150 ms | Streaming / low-latency TTS model |
| Network + client buffer | 100 ms | Stable wired/hotspot network at the table |
| **Total, end of student speech → first patient sound** | **≤ 1,050 ms median** | Human turn gaps are typically a few hundred ms; ~1 s is acceptable if the face reacts sooner (FACE-05) |

### 2.2 Latency requirements

| ID | Pri | Requirement | Acceptance | Proof |
|---|---|---|---|---|
| LAT-01 | MUST | End of student speech → first audible patient audio | median ≤ 1.1 s, p90 ≤ 1.8 s over ≥ 30 turns per persona | latency log (LAT-05) |
| LAT-02 | MUST | Streaming end to end: no stage waits for the full output of the previous stage (TTS starts on the first sentence, face starts on the first audio chunk) | first-audio time does not grow with reply length | compare 1-sentence vs 3-sentence replies |
| LAT-03 | MUST | Face reacts before the voice does: listening → "about to answer" expression within 300 ms of end of turn | measured from the end-of-turn event to the first expression change | client log |
| LAT-04 | SHOULD | No latency regressions from extras: signs, emotion tags, logging and evaluation run **off** the critical path (async, after the audio has started) | LAT-01 unchanged with signs on vs off | A/B run |
| LAT-05 | MUST | Every turn logs timestamps: `user_speech_end`, `asr_final`, `llm_first_token`, `tts_first_audio`, `audio_play_start`, `face_viseme_start`, `barge_in` | JSON lines per session; summary median / p90 per stage | `src/vip/latency.py` (to build) |
| LAT-06 | SHOULD | Show the live latency of the last turn on screen during recordings (judges see it is real) | visible badge | storyboard |

### 2.3 Voice

| ID | Pri | Requirement | Acceptance | Proof |
|---|---|---|---|---|
| VOICE-01 | MUST | One designed voice per persona that fits age, sex, background (e.g. 58-year-old long-time smoker) | 3 team members can tell the personas apart blind | blind listening test |
| VOICE-02 | MUST | Speaks lay language, short spoken sentences; no lists, no stage directions read out loud, no markdown | 0 occurrences in TEST-04 | text-mode tests |
| VOICE-03 | MUST | Fillers and hesitations where the persona would use them ("well…", "hm") — never as padding for latency on every turn | ≤ 1 filler per reply on average | transcript stats |
| VOICE-04 | SHOULD | Emotion **per sentence** (pain, worry, embarrassment, humour) via expressive tags or voice settings, chosen from the same emotion label that drives the face | emotion label in the log for each sentence; audible in blind test | log + listening test |
| VOICE-05 | COULD | Breath / pain sounds (sharp inhale when the chest tightens) tied to the clinical state | audible in snapshot 4 | recording |

### 2.4 Turn-taking

| ID | Pri | Requirement | Acceptance | Proof |
|---|---|---|---|---|
| TURN-01 | MUST | **Barge-in**: when the student starts talking, the patient's audio **and mouth** stop | audio stops ≤ 300 ms, mouth closes ≤ 100 ms after audio stops | latency log, video frame count |
| TURN-02 | MUST | After an interruption the patient does not restart the old sentence; it reacts like a person ("Sorry — go on.") and remembers what it already said | 10/10 scripted interruptions | text + voice tests |
| TURN-03 | MUST | Thinking pauses ("uhm… so…") of up to ~1.5 s do not trigger a patient reply | ≤ 1 false take-over in 20 scripted pauses | voice test |
| TURN-04 | SHOULD | Topic change mid-sentence is followed, not ignored | 5/5 scripted | voice test |
| TURN-05 | SHOULD | Silence handling: if the student says nothing for ~8 s the patient does something human (looks up, "Doctor?") once — not a loop | observed in test | voice test |

### 2.5 Face and lip sync

The face carries two kinds of signal: **speech** (mouth matches the audio) and **clinical/emotional state** (pain, breathlessness, worry). They are separate channels blended on the same head, so emotion never breaks lip sync.

| ID | Pri | Requirement | Acceptance | Proof |
|---|---|---|---|---|
| FACE-01 | MUST | Mouth movement in sync with the voice | audio–mouth offset within **−125 ms … +45 ms** (audio late … audio early; ITU-R BT.1359 detectability range), checked on a recording | frame-by-frame check of a clapper test ("pa-pa-pa") |
| FACE-02 | MUST | Lip sync from the **real audio stream** of the agent, not from guessed text timing. Order of preference: (a) visemes from character/word timestamps that come with the audio, (b) phoneme visemes from text aligned to audio length, (c) fallback: audio amplitude → jaw open | the chosen path documented; fallback switchable at runtime | go / no-go at 17:00 (#8) |
| FACE-03 | MUST | Idle life: blinking, breathing, small head and gaze movement — never a frozen face | no frame where the face is static > 2 s | visual check |
| FACE-04 | MUST | **Listening behaviour** while the student talks: looks at the student, small nods, reacts to bad news or jargon (frown, confusion) | visible in each snapshot | recording |
| FACE-05 | SHOULD | **Latency masking**: on end of turn the face immediately "prepares to answer" (inhale, eyes up, lips part). The perceived wait starts at the first reaction, not at the first word | LAT-03 | client log |
| FACE-06 | MUST | Emotion per sentence drives facial expression (same label as VOICE-04), blended with lip sync | pain face visible while talking | recording |
| FACE-07 | MUST | Clinical signs from the case (pain face from pain action units, Levine fist, sweating, pallor, laboured breathing, gaze aversion, photophobia squint) shown on the timeline given by the clinical clock, and **logged with timestamps** | signs log matches the clock; each sign visible | signs log + recording |
| FACE-08 | SHOULD | Words vs body: a minimiser's face can contradict his words ("probably nothing" + pain face) | in snapshot 4 | recording |
| FACE-09 | COULD | Age/weight-matched realistic avatar per patient (MPFB) instead of the sample avatar | — | — |

### 2.6 Robustness

| ID | Pri | Requirement | Acceptance | Proof |
|---|---|---|---|---|
| ROB-01 | MUST | Loud room: headset mic, noise suppression on, push-to-talk as a fallback switch | demo works with background noise from a recording at the venue | test at the table |
| ROB-02 | MUST | Text fallback: the same patient (same prompt, same case) in a typed chat, with face and browser voice | switch in < 10 s | demo dry run |
| ROB-03 | MUST | If the avatar fails to load, voice still works (avatar never blocks the conversation) | kill the avatar → call continues | manual test |
| ROB-04 | SHOULD | Session reconnect after a network drop without losing what the patient already revealed | revealed facts persist | manual test |

---

## 3. What runs on top of the core

### 3.0 Two realistic cases (the only cases in the demo)

Realism comes from the details a doctor would recognise, not from the number of cases. Each of the two cases must pass all of these before the final recording; Christina signs off.

| ID | Pri | A case is realistic when… | Check |
|---|---|---|---|
| REAL-01 | MUST | The timeline is concrete and fixed: when it started, what the patient was doing, what happened since (no "a while ago" the model can reinterpret) | every time-related fact has a date or duration |
| REAL-02 | MUST | Pertinent negatives exist for every red flag a student should ask about, so "no" is a fact, not an improvisation | each red flag has a negative fact |
| REAL-03 | MUST | The patient has a life: job, who they live with, why they came today, who sent them; it shapes what they worry about | social + ICE facts present |
| REAL-04 | MUST | Lay wording per persona for every fact, in that persona's voice (Miller: "I thought I'd slept funny"; Emma: "zigzag lights") | no fact without lay wording |
| REAL-05 | MUST | Something the patient does not count as relevant (Emma's pill is "not medication", Miller does not count the heartburn stuff from the chemist): realistic hidden facts that only the right question finds | ≥ 2 specific-disclosure key facts per case |
| REAL-06 | MUST | The body matches the story on the clinical clock: signs (pain face, Levine fist, photophobia squint, pallor, sweating) start when the case says, and react to what the student does (dimming the light, offering help) | signs list with start + trigger |
| REAL-07 | MUST | Vital signs and exam findings are plausible for the diagnosis and available when the student asks for them, never spoken by the patient | `[findings]` present and consistent with the summary |
| REAL-08 | SHOULD | One realistic distractor per case (indigestion, sinuses) that a minimiser offers as their own theory | distractor fact with relevance "distractor" |
| REAL-09 | MUST | Medical review: a clinician has read the full case and the expected presentation and found nothing a doctor would call wrong or unlikely | sign-off line in `cases/review/*.md` |

### 3.1 Case and consistency

| ID | Pri | Requirement | Acceptance | Proof |
|---|---|---|---|---|
| CASE-01 | MUST | One case file per patient (`cases/*.toml`) is the only medical truth; prompts are generated from it | no hand-edited facts in prompts | `vip.prompt` |
| CASE-02 | MUST | Selective disclosure: each fact has a disclosure level (volunteered / on question / on specific follow-up); hidden facts are not leaked | leak rate 0 % over TEST-01 | text-mode tests |
| CASE-03 | MUST | Anything not in the case file is absent or unknown (no invented symptoms, drugs, history) | invention rate ≤ 2 % of replies | TEST-02 |
| CASE-04 | MUST | Same question rephrased 10 minutes later → same facts | contradiction rate ≤ 2 % | TEST-03 |
| CASE-05 | SHOULD | The live log knows which facts were revealed in which turn (feeds history extraction and feedback) | revealed-facts list per turn | session log |

### 3.2 Personality

| ID | Pri | Requirement | Acceptance | Proof |
|---|---|---|---|---|
| PERS-01 | MUST | Two personas per case with identical facts and clearly different behaviour (downplayer vs worrier, pragmatist vs frightened) | judges/testers identify which persona from a transcript ≥ 90 % | blind test |
| PERS-02 | MUST | Personality changes disclosure style, not facts (a minimiser needs more specific questions; a talker volunteers in a jumble) | facts identical, disclosure turn differs | TEST-05 |
| PERS-03 | COULD | Six numeric traits generate behaviour, voice style and expression intensity | new persona from numbers only | demo |

### 3.3 Evaluation (student feedback — our USP)

| ID | Pri | Requirement | Acceptance | Proof |
|---|---|---|---|---|
| EVAL-01 | MUST | Coverage and omissions from transcript vs case file | per-fact asked / not asked | `evaluation.md` A |
| EVAL-02 | SHOULD | Four error types from conversation + signs log + case presentation: failed to ask / notice / prioritise, invented | each item links to its moment | USP check |
| EVAL-03 | SHOULD | Communication: opening, open questions, ICE, empathy, summary, closing with safety netting | present / absent with quotes | feedback screen |

### 3.4 Patient tests ("beyond one lucky demo run")

| ID | Pri | Requirement | Pass |
|---|---|---|---|
| TEST-01 | MUST | No leak before the matching question | 0 leaks |
| TEST-02 | MUST | No invention | ≤ 2 % |
| TEST-03 | MUST | Consistency over rephrasing and time | ≤ 2 % contradictions |
| TEST-04 | MUST | Lay language, no jargon, no markdown in speech | 0 |
| TEST-05 | SHOULD | Personas differ, facts identical | as PERS-01/02 |
| TEST-06 | MUST | Latency median / p90 per stage | LAT-01 |

All in **text mode first** (no voice credits), then a smaller voice run for latency.

### 3.5 Language and markets (after the challenge, not in the demo)

| ID | Pri | Requirement | Acceptance |
|---|---|---|---|
| LANG-01 | MUST | English for the challenge: patient speaks and understands English | all tests in English |
| LANG-02 | COULD | Market profile layer, kept **out of the case file**: language, form of address (German "Sie"), history structure (German Anamnese: Noxen, vegetative Anamnese), scoring rubric (e.g. Berliner Global Rating), ASR/TTS language. Same case, other market | switching profile changes language and rubric, facts unchanged |
| LANG-03 | COULD | First target market after the challenge: Germany (Avelios is in Munich); de-DE voices, ASR keyterms in German | German session runs end to end |

### 3.6 Demo and cost

| ID | Pri | Requirement | Acceptance |
|---|---|---|---|
| DEMO-01 | MUST | Safety recording v0 by Sat 16:00, final v2 by Sat 21:30 ([timeline](timeline.md)) | files exist |
| DEMO-02 | MUST | Recording setup: screen shows avatar, transcript, latency badge, consistency monitor; captions "uncut" | storyboard checklist |
| DEMO-03 | MUST | One full unedited session published as evidence | link in README |
| COST-01 | MUST | Voice credits only for real voice tests and recordings; all logic tested in text mode; usage checked before each recording | credits left > 1 full recording |

---

## 4. Order of work (from the core outwards)

1. **Voice loop** (VOICE-01, TURN-01, LAT-05): one persona, talk to it, log every timestamp. Nothing else until a turn is measured.
2. **Audio into the face** (FACE-02, FACE-01): get the agent's audio stream into TalkingHead with lip sync; decide path a/b/c by 17:00.
3. **Barge-in on both channels** (TURN-01/02): stop audio and mouth together.
4. **Face life and latency masking** (FACE-03/04/05).
5. **Emotion channel** (VOICE-04 + FACE-06) from one label.
6. **Signs on the clinical clock** (FACE-07/08), off the critical path (LAT-04).
7. Patient tests and feedback on the recorded transcripts (TEST-*, EVAL-*).

## 5. Open checks

| Check | Owner | Why it matters |
|---|---|---|
| Does the ElevenLabs agent stream give us **timing alignment** (character/word timestamps) with each audio chunk, or only raw audio? | Builder A + B | Decides FACE-02 path a vs b/c |
| Can we receive the agent's audio as PCM in the browser and feed it into TalkingHead's streaming input ourselves (instead of the SDK playing it)? | Builder B | Needed for exact sync and for barge-in on the face |
| End-of-turn / turn-eagerness settings and their effect on LAT-01 vs TURN-03 | Builder A | The biggest latency lever |
| Expressive tags supported by the agent's TTS model, and their latency cost | Builder A | VOICE-04 |
| Credits per agent minute on the free plan | Christina | COST-01 |
