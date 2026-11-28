# Pitch script (live, about 3:30)

Speaker: Christina (also plays the student in the demo). About 2.3 words per second. **Bold** = stress.
Slides: `pitch/VIP_pitch.pptx` (script is in the speaker notes). Demo: `demo/demo_lines.toml`.

| Part | Slide | Time |
|---|---|---|
| Why | 1 | 0:00 to 0:35 |
| Demo | 2 + live app | 0:35 to 2:25 |
| The student | 3 or live feedback screen | 2:25 to 2:55 |
| The patient | 4 | 2:55 to 3:15 |
| Tech | 5 | 3:15 to 3:25 |
| Close | 6 | 3:25 to 3:35 |

## 1. Why (slide 1, 35 s)
> Every medical student hears it in week one: listen to your patient, and they will tell you the diagnosis.
> And it's true: in outpatient studies, around **eighty percent** of diagnoses come from the history alone.
>
> But patients don't only speak. They **show**. And when patients give emotional clues, doctors respond to only **one in five**.
> The signs that matter most, a pain face, pallor, sweat, are exactly the ones an actor **can't fake**.
>
> So students learn to listen. **Nobody teaches them to look.**
> We built a patient who shows you.

## 2. Demo (slide 2, then the live app, about 1:50)
> This is Emma. Twenty-eight, a lawyer, a headache, and on her last nerve. I'm the student. **Watch her face, and listen.**

*(switch to the app; Emma opens automatically, squinting and shielding her eyes)*

| # | Christina says (keep the **bold** word) | Emma | Shows | Needs (tech) | Fallback if it fails |
|---|---|---|---|---|---|
| 0 | *(silence)* | "Hi. Can we make this quick?" (squints, shields her eyes) | Character; a sign to recognise | Avatar sign | Voice only: "...Sorry. Everything's so bright today." |
| 1 | "**You look** like the light is really bothering you. Let me **dim** it for you." | "...Yes. Thank you. That's better." | **Symptom recognition + empathy + action** | Squint fades | The reaction is audible; point at it in words: "she relaxes" |
| 2 | "What does the pain **feel like**?" | "Pounding. Like someone's hammering behind my eye. Here." | **Analogy**, no jargon, pointing | Pointing gesture | Voice only: "...behind my left eye." |
| 3a | "Any **prodromal** symptoms?" (deliberate jargon) | "Any what? In English, please." | Patient does not understand jargon; **student plain language** is scored | - | - |
| 3 | "Sorry. Did anything happen **before the headache**?" | "Zigzag lights. Twenty minutes. Then this." | Facts only when asked; rephrasing in plain words | - | - |
| 4 | "And you had a **fever** with it?" | "No. No fever." | **No invention**: corrects a leading question | - | - |
| 5 | "What do you think **caused** it?" | "A cold last week. It's my sinuses. Can I just get antibiotics?" | **Confounder**: her own theory | - | - |
| 6 | "Do you take any **medication**?" | "Ibuprofen. Obviously." | A hidden fact stays hidden | - | - |
| 7 | "Any **contraception**, like the **pill**?" | "...The pill. Does that count?" | **Rephrasing** recovers the critical fact | - | - |
| 8a | "Do you **smoke**?" | "A few." | **Uncomfortable topic** | - | - |
| 8b | "**Roughly how many** a day? No judgement." | "Five a day. Don't lecture me." | True amount after a calm follow-up | - | - |
| 9 | "Because you get symptoms before the headache, what we call an **aura**, the pill together with smoking increases your risk of a stroke." | "A stroke? My gran had a stroke... Could that be what happened this morning?" | **Initiative**: connects the facts and explains the risk in plain words; triggers the **emotional switch** | Emotion in the voice; fear on the face | The words carry it; pause after her line |
| 10 | "That sounds really **frightening**. The flickering went away completely, which is typical for a migraine aura. We'll find a safer contraception together." | "Okay. Thank you. That helps." | **Empathy** (NURSE: naming, support) | - | - |

*(turn to the audience, present the case in two sentences)*
> Twenty-eight-year-old woman with a migraine with aura. She takes the combined pill and smokes five a day, so her stroke risk is increased.

*(show the feedback screen)*

### Criteria coverage (what the jury sees in under two minutes)
| Criterion | Step |
|---|---|
| Personality, natural lay language | 0, 2, 5, 6, 8 |
| Clinical sign + student recognises and acts (symptom recognition, empathy) | 0, 1 |
| Symptom as an analogy | 2 |
| Selective disclosure: facts only when asked; hidden fact stays hidden | 3, 6 |
| Plain language: the patient does not understand jargon; the student is scored on it | 3a |
| Consistency: no invention under a leading question | 4 |
| Confounding information | 5 |
| Rephrasing to get the information | 7 |
| Uncomfortable topic, calm follow-up | 8a, 8b |
| **Initiative**: the student connects aura + pill + smoking and explains the stroke risk | 9 |
| Emotional switch + empathy | 9, 10 |
| Feedback: asked, noticed, prioritised, invented, empathy | after the demo |

### Fallbacks (decide before going on stage)
| If this fails | Then |
|---|---|
| Avatar | Voice only mode: Emma's `patient_voice_only` lines carry the signs in words; Christina narrates in one phrase ("she's squinting") |
| Emotion in the voice | The words carry the switch; pause after her line |
| A keyword does not trigger | Repeat the line with the **bold** word; the scripted prompt answers anything off script |
| Speech recognition in the noisy room | Text fallback: type the student lines |
| Feedback screen | Slide 3 shows the same report card |
| Everything | "Let me show you a run from this morning": play the backup recording |

Optional alternative to step 10, to show a missed emotion: "Okay. Any **allergies**?" gives "Sorry, but... you didn't answer. Was it a stroke?", which the feedback scores as a missed emotion.

## 3. The student (slide 3 or the live feedback screen, 30 s)
> Here is what I got back. I recognised her light sensitivity and acted on it. I took the initiative on her stroke risk, and I met her fear with empathy.
> But I used one term she didn't understand, and I **never ruled out the red flags**: weakness, numbness, trouble speaking. That one is critical.
>
> Most tools grade what you **asked**. We also grade what you **noticed**, what you **prioritised**, what you **invented**, whether you took the **initiative**, spoke **plain language**, and responded to **emotion**.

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
