# Avelios challenge: VIP, Virtual Interview Patient

"Give every future doctor a patient to practise on." Simulated patient actors are the bottleneck: many students, one paid actor, a handful of slots. Missing: practice on demand, at 11 pm, with no one watching.

## Build
A virtual patient students can actually talk to:
1. **A medical background story**: symptoms, past illnesses, medication, life story
2. **A distinct personality**: anxious, chatty, or someone who downplays everything
3. **A conversation that flows**: like talking to a person, not filling in a form

A patient reveals the real story **only when asked**, in **lay language** ("tightness on the stairs", not "exertional angina"). No dialogue dataset is provided; we design our own patients and cases.

## Must have
- A believable medical background story
- English: the patient speaks and understands English
- A distinct personality, **with emotion in the voice**
- A flowing conversation that reveals facts only when asked
- A working demo: a recording, or live at our table

## Nice to have
- Structured patient history extraction from the talk
- Feedback for the student after the talk
- A tool for teachers to create new patients
- An avatar or facial expressions

## Not needed
- Login, user management, polished UI
- Coverage of every medical speciality
- A business plan or pitch slides

## Judging: "how real the conversation feels"
| Criterion | Meaning |
|---|---|
| Naturalness | Fast responses, patient stays in character |
| Medical consistency | No invented or contradictory facts |
| Personality | Two patients with the same disease feel different |
| A demo that works | Someone talking to the patient, recorded or live |

## The hard parts (named by Avelios)
1. **Latency**: every stage adds delay; a long pause breaks the illusion
2. **Selective disclosure**: knows the whole case, reveals only when asked
3. **Consistency**: no invented symptoms or contradictions, even 15 minutes in
4. **Turn taking**: students interrupt, pause, think aloud, change topic
5. **Evaluation**: show the patient behaves correctly beyond one lucky demo run

## Their practical advice
Speak like a patient · fix the facts up front · measure latency per turn from the first prototype · API keys are capped, test cheaply and cache · loud room: headset mic, backup video, text fallback · cut scope on day one.

## Logistics
- OpenAI API key with capped usage available: message Avelios on Discord with team name, all members, one contact person.
- Avelios mentors (medically informed technical team) on site all weekend.
- Prizes: 1st iPad 11" A16 per member + €50 Bon Bon voucher; 2nd Garmin smart band + €50 voucher.
