# Pitch script (live, hard limit 3:00)

Speaker: Christina (also plays the student). About 2.3 words per second. **Bold** = stress / signal word: short lines have one, long lines several (any one heard is enough, so a misheard word does not lose the line; wording may vary).
**One screen, no slide switching:** `web/hud/stage.html?app=<avatar app url>` shows the patient all the time; overlays slide over it (keys below). The PowerPoint deck is only a backup. Demo: `demo/demo_lines.toml` (step numbers below match that file).

| Part | Stage key | What the jury sees | Time |
|---|---|---|---|
| Walk in | (start) | Cover "VIP · Virtual Interview Patient" over the patient | |
| Cold open | **1** | Cover slides away, flat patient, freezes | 0:00 to 0:20 |
| Why | **2** | Banner over the frozen patient: 80% · neurology · face, posture, voice · "Nobody teaches them to look." | 0:20 to 0:40 |
| Demo | **3** | The same patient, alive; live ticker for the patient (reply time, consistency) | 0:40 to 2:10 |
| Evaluation | **4**, then → per question | Split screen: iPad note 📝 + conversation 🎙 → score; the Oberarzt asks, the screen answers in pictograms | 2:10 to 2:40 |
| Tech + close | **5** | Panel: how it works + closing line | 2:40 to 3:00 |

## 0. Cold open
*(walk in with the cover on screen; press 1: the cover "VIP · Virtual Interview Patient" slides away, the same avatar with all animations off reads everything at once in a flat voice, then freezes; see demo/cold_open.md)*

Clip: "I have a headache. It started this morning. I saw flickering lights. I take ibuprofen and the contraceptive pill. I smoke five cigarettes a day."

*(pause one beat after the clip, then press 2 as you start section 1)*
> Patients don't **talk** like this. They don't **act** like this. **This is not who people are.**

## 1. Why
> I'm Christina, a medical doctor in neurology. Around **eighty percent** of diagnoses come from the history; in neurology, **the history is the diagnosis**.
> But patients don't only speak, they show it: in their **face**, their **posture**, their **voice**.
> Students learn to listen. **Nobody teaches them to look.**

## 2. Demo
*(press 3)*
> Now meet the same patient, alive. This is Emma. A lawyer, a headache, and on her last nerve. I'm the student. **Watch her face.**

| # | Christina says (keep at least one **bold** word) | Emma | Shows |
|---|---|---|---|
| 0 | *(silence)* | "Hi. Can we make this quick? It's my sinuses. I just need antibiotics." (squints, shields her eyes, eye roll) | Character, a sign to recognise, her own theory |
| 1 | "You look like the **light** is really **bothering** you. Let me **dim** it for you." | "...Yes. Thank you. That's better." (squint fades, relief) | **Recognition + empathy + action** |
| 2 | "What does the pain **feel like**?" | "Pounding. Like someone's hammering behind my eye. Here." (points) | Analogy, no jargon |
| 3 | "Did anything **happen before the headache**?" | "Zigzag lights. Twenty minutes. Then this." (on "Then this" rubs **only her left temple**) | Facts when asked; **one sided pain** (a migraine feature) goes in the notes |
| 6 | "Do you take any **medication**?" | "Ibuprofen. Obviously." | Hidden fact stays hidden |
| | *(pause, about 2 s: just watch her)* | *(silent: swallows hard, hand to her mouth, eyes closed for a moment)* | A sign to recognise: **nausea** |
| 6.5 | "You look a bit **sick**. Are you **nauseous**?" | "...Yes. I threw up once this morning." (hand comes down) | Recognised, asked, vomiting disclosed; goes in the notes |
| 7 | "Any **contraception**, like the **pill**?" | "...The pill. Does that count?" | Rephrasing |
| 8 | "Do you **smoke**? Roughly **how many** a day, no judgement?" | "...Five a day. I know, I know." (looks away) | Uncomfortable topic |
| 9 | "Because you get symptoms before the headache, what we call an **aura**, the **pill** together with **smoking** increases your **risk** of a **stroke**." | "A stroke? My gran had a stroke... Could that be what happened this morning?" (fear) | **Initiative** + emotional switch |
| 10 | "That sounds really **frightening**. The **flickering** went away completely, which is **typical** for a migraine aura. We'll find a **safer** contraception together." | "Okay. Thank you. That helps." (relief) | **Empathy** |
| 11 | *(taps Submit on the iPad anamnesis)* | *(silent)* | **Documentation**: the written anamnesis goes into the evaluation |

*(press 4)*

**Fallbacks:** trigger missed: repeat with a bold word · avatar down: voice only lines · noisy room: type the lines · stage page broken: the PowerPoint backup (pitch/VIP_pitch.pptx) · everything down: "Let me show you a run from this morning" and play the backup recording.
**Cut first if running late:** step 2 (analogy). **If the cold open clip is not ready:** skip section 0 and start with section 1. Optional extra if ahead of time: the jargon moment ("Any **prodromal** symptoms?" gives "Any what? In English, please.").

## 3. Evaluation (the Oberarzt)
*(press 4: split screen. Left: the note Christina just submitted on the iPad (📝). Right: the conversation as pictograms (🎙), one tile per criterion, and the total score with the learning curve. Note + conversation → score. A teammate steps in as the **Oberarzt** (senior physician, white coat). Each question = one press of → (or the clicker): that tile lights up, its bar grows from the earlier sessions to now, and the matching line in the note or lane in the timeline lights up. **The Oberarzt only asks; the screen answers in pictures. Nobody reads text.** About 2 s per beat.)*

| → | Oberarzt (very brief) | Tile (word = what he says) | The jury sees |
|---|---|---|---|
| 1 | "Did you **look**?" | Look | 🔆 🤕 🤢 all ✓ (signs light up in the timeline) |
| 2 | "Did you **ask**?" | Ask | 🚩 ✗ red flags never asked |
| 3 | "Did you **write** it down?" | Write | ⚡ ✗ aura empty in the note (note line lights up) |
| 4 | "Thinking **ahead**?" | Ahead | 💊 + 🚬 → 🧠 ✓ stroke risk |
| 5 | "And her **fear**?" | Fear | 😨 → 😌 ✓ |
| 6 | *(turns to the screen)* "And the patient. **Fast** enough?" | Fast | ⏱ bars under the 1.2 s line |
| 7 | "In **character**?" | Character | 😤 → 😨 → 😌 ✓ |
| 8 | "Made anything **up**?" | Made up | 🤥 0 |
| 9 | "**Real** enough?" | Real | pending until rated (AgentClinic 6.7 as reference) |
| 10 | "**Overall**?" | score | 87/100, learning curve from earlier sessions, 🚩 2 critical |

*(one more → shows everything again; then press 5)*
**Cut if running late:** beats 4, 7 and 9 (the tiles still show them). **Only real numbers:** the earlier points of the learning curve are simulated practice runs (scripted test students through the same scorer); anything not measured stays "…".

## 4. Tech + close
*(press 5)*
> Under the hood: medical speech recognition, a patient engine that releases facts only when asked, and a face built from validated pain action units.
> A patient who talks like a patient, shows what a doctor must see, and tells the student what they missed. Thank you.

## Q&A one-liners (if asked)
| Question | Answer |
|---|---|
| Is the demo scripted? | "The demo lines are pinned so it runs reliably here. The benchmark runs on the free conversation, and that's what the numbers show." |
| Why not an actor? | "An actor can't be there for every student, at 11 pm, showing the same signs every time. And there are never enough of them." |
44| Where do the facts come from? | "Every case is written by a physician: facts, what the patient reveals when, and the expected presentation." |
| Hallucinations? | "Facts are released by our engine, not by the language model." |
| What's next? | "A case editor for teachers: a new patient is one file, a new personality is six numbers." |
