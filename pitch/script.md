# Pitch script (live, about 3:20)

Speaker: Christina (also plays the student in the demo). About 2.3 words per second. **Bold** = stress.
Slides: `pitch/VIP_pitch.pptx` (script is in the speaker notes). Demo: `demo/demo_lines.toml`.

| Part | Slide | Time |
|---|---|---|
| Why | 1 | 0:00 to 0:35 |
| Demo | 2 + live app | 0:35 to 2:15 |
| The student | 3 or live feedback screen | 2:15 to 2:45 |
| The patient | 4 | 2:45 to 3:05 |
| Tech | 5 | 3:05 to 3:15 |
| Close | 6 | 3:15 to 3:25 |

## 1. Why (slide 1, 35 s)
> Every medical student hears it in week one: listen to your patient, and they will tell you the diagnosis.
> And it's true: in outpatient studies, around **eighty percent** of diagnoses come from the history alone.
>
> But patients don't only speak. They **show**. And when patients give emotional clues, doctors respond to only **one in five**.
> The signs that matter most, a pain face, pallor, sweat, are exactly the ones an actor **can't fake**.
>
> So students learn to listen. **Nobody teaches them to look.**
> We built a patient who shows you.

## 2. Demo (slide 2, then the live app, 1:40)
> This is Emma. Twenty-eight, a lawyer, a headache, and on her last nerve. I'm the student. **Watch her face.**

*(switch to the app; Emma opens automatically)*

| # | Christina says (keep the bold word) | Emma | Point at |
|---|---|---|---|
| 0 | *(silence)* | "Can you turn the lights off? Please. My head is exploding." | She squints, turns away from the light |
| 1 | "Of course. I'll **dim** the lights for you." | "Thank you. Finally." | The squint fades |
| 2 | "What does the pain **feel like**?" | "Pounding. Like someone's hammering behind my eye. Here." | She points: no jargon, an analogy |
| 3 | "Did anything happen **before the headache**?" | "Zigzag lights. Twenty minutes. Then this." | |
| 4 | "What do you think **caused** it?" | "I had a cold last week. It's probably my sinuses. Can I just get antibiotics?" | Her own theory |
| 5 | "Do you take any **medication**?" | "Ibuprofen, obviously. And the pill. Can we get to the part where you help me?" | |
| 6 | "Do you **smoke**?" | "A few. Five a day. Don't lecture me." | |
| 7 | "Has anyone in your family had a **stroke**?" | "My gran had a stroke. She was 82... Wait. Could it have been a stroke? This morning?" | Fear: wide eyes |
| 8 | "That sounds really **frightening**. The flickering went away completely, which is typical for a migraine, not a stroke." | "Okay. Thank you. That actually helps." | Fear fades |

*(turn to the audience, present the case in two sentences, deliberately without the stroke risk)*
> Twenty-eight-year-old woman with a migraine with aura, red flags negative. She takes ibuprofen and the pill, and smokes five a day.

*(show the feedback screen)*

**If a line does not trigger:** repeat it with the bold word. **If the demo breaks:** "Let me show you a run from this morning" and play the backup recording.
**Optional (only if ahead of time):** step 9, "Would you like something for the **nausea**?" gives "Yes. Please. Anything."

## 3. The student (slide 3 or the live feedback screen, 30 s)
> Here is what I got back. I noticed her light sensitivity. I met her fear with empathy.
> But I **missed what the answers mean together**: the pill, a migraine with aura, and smoking: that's a higher **stroke risk**, and I didn't name it.
>
> Most tools grade what you **asked**. We also grade what you **noticed**, what you **prioritised**, what you **invented**, and how you responded to **emotion**.

## 4. The patient (slide 4, 20 s)
> But can you trust the patient?
> We test Emma automatically: leading questions, jargon, the same question twice, ten minutes apart.
> Hidden facts must never leak, nothing may be invented, numbers never change.
> And we check our automatic judge against a **physician's** labels.

*(only say numbers that were actually measured; otherwise "these are our targets")*

## 5. Tech (slide 5, 10 s)
> Under the hood: medical speech recognition from ElevenLabs, our own patient engine that releases a fact only when the student asks for it, and a face built from validated pain action units.

## 6. Close (slide 6, 10 s)
> A patient who talks like a patient, shows what a doctor must see, and tells the student what they missed.
> Thank you.

## Q&A one-liners (if asked)
| Question | Answer |
|---|---|
| Is the demo scripted? | "The demo lines are pinned so it runs reliably here. The benchmark runs on the free conversation, and that's what the numbers show." |
| Why not just an actor? | "Actors can't show pallor or a pain face on demand, and there are never enough of them." |
| Where do the medical facts come from? | "Every case is written by a physician: facts, what the patient reveals when, and the expected case presentation." |
| Hallucinations? | "Facts are released by our engine, not by the language model; hidden facts never reach it before the student asks." |
| What's next? | "A case editor for teachers: a new patient is one file, a new personality is six numbers." |
