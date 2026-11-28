# VIP · Virtual Interview Patient

> Version 2026-11-28 21:45 CET (draft for Devpost; update this line when the text changes)

**Tagline:** A virtual patient who talks like a patient, shows what a doctor must see, and tells the student what they missed.

## Inspiration

Around 80% of diagnoses come from the history alone, and in neurology the history *is* the diagnosis. Yet students practise history taking with simulated patient actors: expensive, hard to schedule, a handful of slots, so every session counts and students arrive nervous. What is missing is practice on demand, as often as you want, at 11 pm, with no one watching.

Existing virtual patients have a second problem: they answer everything up front, in textbook language, with a flat face. Real patients don't. They downplay, forget, get irritated, and they *show* things: they squint at the light, rub one temple, swallow because they feel sick. Patients give clues in about every second visit, and doctors respond to only a fraction of them. Nobody teaches students to look.

## What it does

VIP is a virtual patient you can actually talk to, and an evaluation of both sides of the conversation.

**Meet Emma Clarke, 28, a junior lawyer with a headache and no patience.** The student speaks; Emma answers live with her own voice, face and body:

- She thinks it is her sinuses and wants antibiotics (her own theory, a realistic confounder).
- She squints and shields her eyes until the student notices and dims the light, then visibly relaxes.
- She rubs only her left temple (one sided pain), and swallows hard with her hand to her mouth after a broad question (nausea), so the student has to look, not only listen.
- She says "Ibuprofen. Obviously." to "any medication?" and only mentions the pill when asked directly; the smoking comes out with a sheepish "I know, I know."
- When the student explains that with her aura the combined pill raises her stroke risk, her armour cracks: "A stroke? My gran had a stroke..." A brief fear that only an empathic answer resolves.

**The student takes notes by hand on an iPad** in our anamnesis app and taps Send. The notes go into the evaluation together with the conversation.

**Then both sides are scored:**

- **The student:** Attentiveness (signs noticed and addressed), Questioning (what was asked), Documentation (what made it into the notes), Foresight (raising the stroke risk unprompted), Empathy (meeting her fear). A total score with a learning curve across sessions, and the critical misses named plainly: *red flags never asked*, *aura asked but not written down*. Clinical milestones (all four signs seen, her fear met) instead of points, and at 80/100 the next patient unlocks: Emma again, now exhausted, the same story told by a harder personality. A simple learning layer remembers what the student keeps missing: a part of the history that was skipped comes back as the focus of the next session until it has been written down three sessions in a row, and a running mastery per skill decides which patient to practise next.
- **The patient model:** Speed (reply time per turn), Character (stays in persona), Consistency (nothing invented, nothing contradicted, nothing told before it was asked), Realism (clinician rating, compared with published benchmarks).

## How it answers the challenge

Avelios asked for a virtual patient students can actually talk to, with three things. VIP delivers all three, plus feedback:

1. **A medical background story.** Every case is a file written by a physician: symptoms, history, medication, life story, red flag negatives, ideas, concerns and expectations. Each fact has a disclosure rule (volunteered, on a broad question, only when asked specifically, forgotten until cued), because real patients rarely say everything up front.
2. **A distinct personality.** Emma the irritable pragmatist, on same medical facts. Personality shapes wording, timing and voice; signs and emotions show in the face and body.
3. **A conversation that flows.** Live speech in, lay language out ("pounding, like someone's hammering behind my eye", never "photophobia"), at conversation speed, with natural turn taking.
4. **Feedback.** For the student and for the patient model, grounded in the case file.

## How we built it

- **Cases as data:** TOML case files (facts, disclosure, lay wording per persona, signs with timing, emotions with empathic and non empathic responses, NURSE examples, the expected anamnesis with critical items). A physician authored and reviewed every fact.
- **Live patient (browser):** a 3D avatar with TalkingHead and Three.js, 12 procedural hand and body animations (inverse kinematics) and facial reactions per line (pain, relief, fear, embarrassment), designed along validated pain action units. Emma's voice is generated with ElevenLabs in three emotional registers (irritated, soft, frightened) with character level timestamps for exact lip sync. Chrome's Web Speech API listens; a matcher with stemming and signal words picks Emma's line, so one misheard word does not lose a line.
- **Free conversation beyond the script (in the code, not in the live demo):** a small router labels which facts the student has asked for, and a deterministic state releases them with conversation memory. A language model backup with the disease context answers from the case knowledge, and where the file has no answer it responds naturally, the way a patient would: unsure, or "nobody told me".
- **AMI, our anamnesis app (iPad, SwiftUI):** structured history form with Apple Pencil handwriting and on device speech; Send posts the notes (and the handwritten page) to the evaluation.

## Evaluation and benchmarking

A training patient is only useful if both sides can be trusted: the feedback the student gets, and the patient who produces it. We measured both, and every number comes from a benchmark in the repository.

- **Scoring the student:** rule based scoring of the conversation's event log and the submitted handwritten notes against the case file: Attentiveness, Questioning, Documentation, Foresight, Empathy, plus the critical misses. Shown on a two screen stage (the student, then the patient), built as a website.
- **Doctors write the rubric, a model scores:** our physician wrote and approved the scoring rubric; a language model scored three history takings blind. It ranked the students exactly like the physician, found every point she raised and every planted critical error. Its two mistakes in the first run disappeared once it had to quote its evidence first and the code did the counting, so a score cannot contradict its reasons. Judgement calls (what counts as noticing a sign, when to explain a risk to a patient) stay with the physician.
- **Testing the patient:** a text mode harness with more than 50 scripted questions (broad, leading, jargon, out of scope, repeats) checks leaks of hidden facts, inventions, contradictions, jargon and reply time. To check the judge itself, our physician labelled 46 patient answers; with her tolerances written into its rubric (natural volunteering, a pain score that varies a little), the language model judge agrees with her on 43 of 46.
- **Latency, measured live:** the system answers in a median of 0.62 s from the end of the student's speech to Emma's voice (19 replies). On top, Emma hesitates on purpose before reluctant answers, like admitting the pill or the smoking, because real patients do: in conversation research, pauses of 700 ms or more go with reluctant answers. We report the two separately.
- **Tested on how students really talk:** our live demo matcher answered all scripted lines correctly; on 90 paraphrased or misheard student lines it gave the right reply 76% of the time and a wrong one only 3% of the time (otherwise the student simply rephrases). The benchmark also found a bug ("medical student" triggered the medication answer); after the fix, 0 of 20 off-script remarks get an answer.
- **Beyond the script:** 38 questions outside the demo, answered by Emma's backup prompt and judged blind with the physician's rubric: 37 correct. She answered from her case file, said "no" or "no idea, nobody told me" where the file is silent, and asked for plain English when the student used jargon.
- **A second patient holds up too:** Mr. Miller, a sceptic with chest pain (our backup case, not part of the live demo), answered all 51 questions of his question bank in one conversation, judged blind with the same physician rubric: 51 of 51 correct (49 in the first run; our physician then ruled that ordinary everyday details are realistic, and that taking his insulin as usual belongs in the case file). He forgets his diabetes until it is asked directly, gives no number when lectured about smoking, and the true amount ("a pack a day, thirty years") when asked calmly.
- **Turn-taking:** students think aloud, pause mid-question and change their mind. In 25 such scenarios the matcher gave the right reply in 22, and never answered a plain "mhm" or "let me think"; with a fix for self-corrections and pauses, 25 of 25, and 9 of 10 on new scenarios.
- **Rerunnable:** every number comes from a script in the repository; the earlier sessions on the learning curve are simulated practice runs.

## Challenges we ran into

- Making a language model *not* say things. Prompt only patients leak hidden facts and invent symptoms; fact gating and disclosure rules fixed that.
- Non verbal signs that a jury can see from three metres: a squint, a one sided temple rub and nausea had to be unmistakable without becoming theatre.
- Speech recognition in a noisy hall: we moved from single trigger words to several signal words per line with stemming and synonyms.
- Honest numbers under time pressure: we built a benchmark for every claim, with a physician labelling the test sets.

## Accomplishments that we're proud of

- A patient who reacts to *what the student does*, not only to what they say: dim the light and her face relaxes; ignore her fear and she asks again.
- Evaluation of the conversation *and* of the student's handwritten notes, so "asked but never written down" becomes visible.
- Medical content a physician would sign: diagnostic criteria (ICHD-3), contraception guidance (US MEC 2024: migraine with aura rules out the combined pill), red flags, and a scored empathy moment (NURSE).
- Benchmarks we can explain: how often Emma answers right when students phrase things their own way, and a physician-labelled test set for the judge.

## What we learned

It is not only *what* is said. Ten seconds of a surgeon's tone of voice, beyond the words, predicted who had been sued (Ambady et al., Surgery 2002), and clinical judgements rest largely on non verbal cues (Schmid Mast, Patient Educ Couns 2007). A virtual patient for training has to show, not only tell, and the feedback has to tell students what they did not see.

## What's next

- A case editor for teachers: a new patient is one file, a new personality is a handful of traits.
- More cases where looking matters: chest pain, stroke mimics, the patient who downplays everything.
- The language model judge validated on more physician labelled conversations, and a clinician realism study.
- Learning curves across real practice sessions, as a training companion next to simulated patient actors; today the learning layer keeps one shared history, separate histories per student need no login, just a name.

## Built with

Python · JavaScript · Three.js · TalkingHead · ElevenLabs (text to speech, agents) · Web Speech API · Swift · SwiftUI · Apple Pencil · OpenAI compatible LLM · TOML · HTML/CSS

## Evidence

Hampton et al., BMJ 1975 · Peterson et al., West J Med 1992 · ICHD-3, Cephalalgia 2018 · US Medical Eligibility Criteria for Contraceptive Use, MMWR 2024 · Levinson et al., JAMA 2000 · Ambady et al., Surgery 2002 · Schmid Mast, Patient Educ Couns 2007 · Back et al., CA Cancer J Clin 2005 (NURSE) · AgentClinic, arXiv 2405.07960. Full list: `docs/references.md`.
