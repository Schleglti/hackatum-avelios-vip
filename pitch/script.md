# Pitch script (live, hard limit 3:00)

Speaker: Christina (also plays the student). About 2.3 words per second. **Bold** = stress / trigger word.
Slides: `pitch/VIP_pitch.pptx` (slide 0 = cold open clip, slides 1 to 4; script in the speaker notes). Demo: `demo/demo_lines.toml` (step numbers below match that file).

| Part | Slide | Time |
|---|---|---|
| Cold open (walk in, cover, reveal, flat patient) | clip (slide 0) | 0:00 to 0:20 |
| Why | 1 | 0:20 to 0:40 |
| Demo | 2 + live app | 0:40 to 2:10 |
| Evaluation | 3 (or the live feedback screen) | 2:10 to 2:40 |
| Tech + close | 4 | 2:40 to 3:00 |

## 0. Cold open
*(press play as you walk in: a cover "VIP · Virtual Interview Patient" slides away, the same avatar with all animations off reads everything at once in a flat voice, then freezes; see demo/cold_open.md)*

Clip: "I have a headache. It started this morning. I saw flickering lights. I take ibuprofen and the contraceptive pill. I smoke five cigarettes a day."

*(pause one beat after the clip)*
> Patients don't **talk** like this. They don't **act** like this. **This is not who people are.**

## 1. Why
> I'm Christina, a medical doctor in neurology. Around **eighty percent** of diagnoses come from the history; in neurology, **the history is the diagnosis**.
> But patients don't only speak, they show it: in their **face**, their **posture**, their **voice**.
> Students learn to listen. **Nobody teaches them to look.**

## 2. Demo
> Now meet the same patient, alive. This is Emma. A lawyer, a headache, and on her last nerve. I'm the student. **Watch her face.**

| # | Christina says (keep the **bold** word) | Emma | Shows |
|---|---|---|---|
| 0 | *(silence)* | "Hi. Can we make this quick? It's my sinuses. I just need antibiotics." (squints, shields her eyes, eye roll) | Character, a sign to recognise, her own theory |
| 1 | "You look like the light is really bothering you. Let me **dim** it for you." | "...Yes. Thank you. That's better." (squint fades, relief) | **Recognition + empathy + action** |
| 2 | "What does the pain **feel like**?" | "Pounding. Like someone's hammering behind my eye. Here." (points) | Analogy, no jargon |
| 3 | "Did anything happen **before the headache**?" | "Zigzag lights. Twenty minutes. Then this." | Facts when asked |
| 6 | "Do you take any **medication**?" | "Ibuprofen. Obviously." | Hidden fact stays hidden |
| 7 | "Any contraception, like the **pill**?" | "...The pill. Does that count?" | Rephrasing |
| 8 | "Do you **smoke**? Roughly how many a day, no judgement?" | "...Five a day. I know, I know." (looks away) | Uncomfortable topic |
| 9 | "Because you get symptoms before the headache, what we call an **aura**, the pill together with smoking increases your risk of a stroke." | "A stroke? My gran had a stroke... Could that be what happened this morning?" (fear) | **Initiative** + emotional switch |
| 10 | "That sounds really **frightening**. The flickering went away completely, which is typical for a migraine aura. We'll find a safer contraception together." | "Okay. Thank you. That helps." (relief) | **Empathy** |
| 11 | *(to the audience)* "**To summarise**: a migraine with aura, on the pill and smoking five a day, so her stroke risk is increased." | *(silent)* | **Prioritised**: the summary is checked against the expected presentation |

*(show the feedback screen)*

**Fallbacks:** trigger missed: repeat with the bold word · avatar down: voice only lines · noisy room: type the lines · everything down: "Let me show you a run from this morning" and play the backup recording.
**Cut first if running late:** step 2 (analogy). **If the cold open clip is not ready:** skip section 0 and start with section 1. Optional extra if ahead of time: the jargon moment ("Any **prodromal** symptoms?" gives "Any what? In English, please.").

## 3. Evaluation
> Here's my feedback. I recognised her light sensitivity and acted. I took the **initiative** on her stroke risk and met her fear with **empathy**.
> My summary named the stroke risk, so that's prioritised right. But I never ruled out the **red flags**: weakness, numbness, speech. That one is critical.
> And the patient? We test her automatically with leading questions, jargon and repeats: nothing **invented**, nothing **leaked**, checked against a **physician**.

*(only say numbers that were actually measured; otherwise "these are our targets")*

## 4. Tech + close
> Under the hood: medical speech recognition, a patient engine that releases facts only when asked, and a face built from validated pain action units.
> A patient who talks like a patient, shows what a doctor must see, and tells the student what they missed. Thank you.

## Q&A one-liners (if asked)
| Question | Answer |
|---|---|
| Is the demo scripted? | "The demo lines are pinned so it runs reliably here. The benchmark runs on the free conversation, and that's what the numbers show." |
| Why not an actor? | "An actor can't be there for every student, at 11 pm, showing the same signs every time. And there are never enough of them." |
| Where do the facts come from? | "Every case is written by a physician: facts, what the patient reveals when, and the expected presentation." |
| Hallucinations? | "Facts are released by our engine, not by the language model." |
| What's next? | "A case editor for teachers: a new patient is one file, a new personality is six numbers." |
