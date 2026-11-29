# Pitch script (live, hard limit 3:00)

> **Version 2026-11-29 08:30 CET** · matches `demo/demo_lines.toml` (signal words), `web/hud/stage.html` and the case files on `main`.
> Anyone who changes this script: update the version line and add a row to the change log at the end, so the team sees what changed.

Speaker: Christina (also plays the student). About 2.3 words per second. **Bold** = stress / signal word: short lines have one, long lines several (any one heard is enough, so a misheard word does not lose the line; wording may vary). In the demo table the bold words are the live matcher's signal words (any one heard is enough). Emma answers at once when the heard signal word is at the end of the line; after one earlier in the line (4+ words still to come) she waits 1.2 s, so a short pause mid sentence does not make her answer too soon (`demo/demo_lines.toml` triggers, `frontend/demo_dialog.mjs`): change them only together.
**One screen, no slide switching:** `web/hud/stage.html?app=<avatar app url>` shows the patient all the time; overlays slide over it (keys below). The PowerPoint deck is only a backup. Demo: `demo/demo_lines.toml` (step numbers below match that file).

### Timeline

| Part | Stage key | What the jury sees | Time |
|---|---|---|---|
| Walk in | (start) | Cover "VIP · Virtual Interview Patient" over the patient | |
| Cold open | **1** | Cover slides away, flat patient, freezes | 0:00 to 0:20 |
| Why | **2** | Banner over the frozen patient: 80% · neurology · face, posture, voice · "Nobody teaches them to look." | 0:20 to 0:40 |
| Demo | **3** | The same patient, alive; live ticker for the patient (reply time, consistency) | 0:40 to 2:10 |
| Evaluation | **4**, then → per question | Screen 1: the anamnesis app + your score and learning curve. Screen 2: the patient. The Oberarzt asks, the screen answers | 2:10 to 2:40 |
| Tech + close | **5** | Four cards in the challenge's own words: medical background story · distinct personality · conversation that flows · feedback, + "Until now, nobody taught them to look. Now Emma does." | 2:40 to 3:00 |

## 0. Cold open
*(walk in with the cover on screen; press 1: the cover "VIP · Virtual Interview Patient" slides away, the same avatar with all animations off reads everything at once in a flat voice, then freezes; see demo/cold_open.md)*

Clip: "I have a headache. It started this morning. I saw flickering lights. I take ibuprofen and the contraceptive pill. I smoke five cigarettes a day."

*(pause one beat after the clip, then press 2 as you start section 1)*
> Patients don't **talk** like this. They don't **act** like this. **This is not who people are.**

## 1. Why
> **Eighty percent** of diagnoses come from the patient **history**. As a doctor in neurology, I know: the history **is** the diagnosis.
> But patients don't only speak, they show it: in their **face**, their **posture**, their **voice**.
> Students learn to listen. **Nobody teaches them to look.**

## 2. Demo
*(press 3)*
> Now meet the same patient, alive. This is Emma. A lawyer, frustrated by her headache. Let's look into the anamnesis. **Watch out for her face and her gestures.**

| # | Christina says (keep at least one **bold** word) | Emma | Shows |
|---|---|---|---|
| 0 | *(silence)* | "Hi. Can we make this quick? It's my sinuses. I just need antibiotics." (squints, shields her eyes, eye roll) | Character, a sign to recognise, her own theory |
| 1 | "I hear you, but before we jump to conclusions, I would need to ask you some questions to understand what's troubling you. You look like the **light** is really **bothering** you. Let me **dim** it for you." | "...Yes. Thank you. That's better." (squint fades, relief) | **Recognition + empathy + action** |
| 2 | "I am sorry to hear about your headaches, can you describe what the pain **feels like**?" | "Pounding. Like someone's hammering behind my eye. Here." (points) | Analogy, no jargon |
| 3 | "Did anything **happen before the headache**?" | "Zigzag lights. Twenty minutes. Then this." (on "Then this" rubs **only her left temple**) | Facts when asked; **one sided pain** (a migraine feature); you name it aloud in step 10 and write "left" |
| 6 | "Regarding your general health background, do you take any **medication**?" | "Ibuprofen. Obviously." | Hidden fact stays hidden |
| | *(pause, about 2 s: just watch her)* | *(silent: swallows hard, hand to her mouth, eyes closed for a moment)* | A sign to recognise: **nausea** |
| 6.5 | "You look a bit **sick**. Are you **nauseous**?" | "...Yes. I threw up once this morning." (hand comes down) | Recognised, asked, vomiting disclosed; goes in the notes |
| 7 | "Let me quickly follow up on the medication. Are you taking any **contraception**, like the **pill**?" | "...The pill. Does that count?" | Rephrasing |
| 8 | "It definitely does, and it's quite important to mention. Regarding your habits, do you **smoke**? And if yes, how many **cigarettes** a day?" | "...Five a day. I know, I know." (looks away) | Uncomfortable topic |
| 9 | "Because you get these zigzag lights before the headache, what we call an **aura**, it seems you are having a migraine. The pill could raise your **stroke risk**, and **smoking** adds to it." | "My gran had one. She was 82... Wait. Could it have been a stroke? This morning?" (fear) | **Initiative** + emotional switch |
| 10 | "I know that sounds really frightening, but it's still a really rare occurrence. The **flickering** that went away is **typical** for a migraine. We'll find a **safer** contraception together." | "Okay. Thank you. That helps." (relief) | **Empathy**; names the one sided pain aloud (the temple counts as noticed, even if the jury missed the movement) |
| 11 | *(press 4: screen 1 says "Waiting for your notes"; tap **Send** on the iPad and press → on the clicker at the same moment)* | *(silent)* | "Received", the scan reads the handwritten notes, the score appears (the iPad is a prop; the stage shows the prepared page) |

*(press 4)*

**Live in the pitch:** speech recognition, avatar, audio. **Simulated:** the iPad link (clicker →). **Fallbacks:** trigger missed: repeat with a bold word · avatar down: voice only lines · noisy room: type the lines · stage page broken: the PowerPoint backup (pitch/VIP_pitch.pptx) · everything down: "Let me show you a run from this morning" and play the backup recording.
**Cut first if running late:** step 2 (analogy). **If the cold open clip is not ready:** skip section 0 and start with section 1. Optional extra if ahead of time: the jargon moment ("Any **prodromal** symptoms?" gives "Any what? In English, please.").

### Your notes on the iPad (write them before the pitch; the screenshot becomes `web/hud/data/app_screenshot.png`)
Field by field, so the screen matches what you say and write (the sample evaluation is built on it):

| App field | Write |
|---|---|
| Complaint | L-sided throbbing headache since this morning |
| Side | left |
| Aura | *empty* (asked, not written: critical miss, on purpose) |
| Pain score, History, Allergies, Social, Red flags | *empty* (never asked; red flags critical, on purpose) |
| Symptoms | light-sensitive, nausea, vomited 1x |
| Medication | ibuprofen |
| Contraception | combined pill |
| Smoking | 5/day |
| Family | gran: stroke |
| Concerns | afraid of a stroke |
| Assessment | migraine; stroke risk ↑ with combined pill + smoking |

**Never write "aura"**, not even in the assessment: you say it aloud in step 9, the point is that it never made it into the notes. Result on screen: Documentation 89% (8 of 9), Questioning 64% (9 of 14), 2 critical missing.

## 3. Evaluation (the Oberarzt)
*(press 4, then tap **Send** on the iPad together with the first → on the clicker: "Waiting for your notes" turns into "Received", the scan reads the page, the score appears. The iPad is not connected in the pitch (no wifi risk); the stage shows the prepared page `web/hud/data/app_screenshot.png`. **Screen 1, you:** left the anamnesis app as it is (your handwritten notes), a scan line reads it. Right: your score with the learning curve on top, five criteria below. A teammate steps in as the **Oberarzt** (senior physician). Each question = one press of → (or the clicker): that line lights up and its bar grows from the earlier sessions to today; under Asked and Wrote it down the missing items are named. After "Overall?" the next → slides in **screen 2, the patient**: split screen, image of the avatar on the left, the model's checks and four lines on the right. The Oberarzt only asks; the screen answers. About 2 s per beat.)*

| → | Oberarzt (very brief) | Screen |
|---|---|---|
| 1 | "Did you **look**?" | 1 · Attentiveness 100% + card "What she showed you": 0:12 light ✓ · 0:41 left temple ✓ · 1:05 nausea ✓ · 1:58 fear ✓ |
| 2 | "Did you **ask**?" | 1 · Questioning 64% · missing: Red flags (critical), Pain score, History +2 |
| 3 | "Did you **write** it down?" | 1 · Documentation 89% · missing: Aura (critical) |
| 4 | "And her **fear**?" | 1 · Empathy 100% |
| 5 | "**Overall**?" | 1 · 91/100, +17 vs last session, learning curve over 7 sessions, 2 critical missing; milestones (✓ all 4 signs, ✓ met her fear, ✓ thought ahead, ○ red flags) and "Unlocked: Emma, exhausted" (the same story, harder) (no words needed) |
| 6 | "And **next time**?" | 1 · card "Next time": 1. Ask for the red flags: weakness, numbness, trouble speaking. 2. Write the aura into your notes. |
| 7 | *(turns to the screen)* "And the **model**? How did it do?" | 2 · the patient screen, whole (Speed, Character, Consistency, Realism). **You answer, one sentence:** "Under a **second** per answer, and nothing made up: in blind tests, **37 of 38** answers beyond the script stayed true to her case file." *(about 8 s)* |

Not asked, but visible on screen: Foresight (screen 1). Beat 7 shows all of screen 2 at once. 37 of 38 = Emma's answers beyond the demo script, judged blind with the physician-validated rubric (`bench/offscript/`). Mr. Miller is a backup patient and is not shown on stage.

*(then press 5)*
**Cut if running late:** shorten beat 7's answer to "Under a second, nothing made up." **Only real numbers:** sessions 1 to 6 on the curve are simulated practice runs (scripted test students through the same scorer); anything not measured stays "pending". Key **6** opens the patient screen directly. **App on screen:** start the stage with `?notes=<app url>` or put a screenshot at `web/hud/data/app_screenshot.png`.

## 4. Tech + close
*(press 5)*
> Built on what you asked for: **story**, **personality**, **flow**. Plus **feedback**. *(one word per card, point at it; about 4 s)*
> Emma squinted at the light. She rubbed her temple. She swallowed hard. She was afraid.
> None of it was in the **words**.
> A few seconds of face, tone of voice and movement are enough to read a person, well above **chance**. *(Ambady & Rosenthal, Psychol Bull 1992; small print on screen)*
> A student who sees that, sees the **diagnosis**.
> Until now, nobody taught them to **look**. Now **Emma** does.
> Thank you.

## Q&A one-liners (if asked)
| Question | Answer |
|---|---|
| Is the demo scripted? | "The demo lines are pinned so it runs reliably here. The benchmark runs on the free conversation, and that's what the numbers show." |
| Why not an actor? | "An actor can't be there for every student, at 11 pm, showing the same signs every time. And there are never enough of them." |
44| Where do the facts come from? | "Every case is written by a physician: facts, what the patient reveals when, and the expected presentation." |
| Hallucinations? | "Every medical fact comes from the case file a physician wrote. In the demo the lines are scripted; for questions beyond the script, a language model backup answers from the case knowledge, and if the file has no answer, she says she's not sure, like a real patient, instead of inventing something." |
| Isn't she slow sometimes? | "The system answers in about half a second. When you ask about the pill, she hesitates on purpose, because real patients do: in conversation research, long pauses go with reluctant answers." |
| Is the iPad connected? | "Yes, the app sends the notes to the evaluation. On stage we show the prepared page so wifi can't break the demo." |
| How do you know the scoring is right? | "Doctors write the rubric, a model scores. In a blind pilot I scored three history takings myself; the model, using my rubric, ranked them exactly like me and found every critical error. It has to quote its evidence first, so a score can't contradict its reasons." |
| Does it adapt to the student? | "Yes. VIP remembers what you keep missing: whatever you skipped comes back as your focus next time, until you've written it down three times in a row. And it suggests the next patient only once your skills are there." |
| What's next? | "A case editor for teachers: a new patient is one file, a new personality a handful of traits." |

## Change log
| Version (CET) | Who | What changed |
|---|---|---|
| 2026-11-29 08:30 | gichbe (+ Claude) | Merged: Christina's steps 8 and 9 (23:16: 'cigarettes', 'stroke risk') with the step 10 wording from her docx and Emma's recorded step 9 line; the "no pause" notes are no longer needed (a pause after "smoke?" or "migraine." is handled: tested) |
| 2026-11-28 23:16 | Christina | Step 8 signal word 'cigarettes', step 9 back to Christina's order with 'stroke risk'; both already matcher triggers ('cigarette', 'stroke risk'), checked live: all steps right; no pause inside steps 8 and 9 |
| 2026-11-28 22:09 | Christina | Student lines reworded (steps 1, 2, 6, 7, 8, 9); checked with the live matcher, whole and split at pauses: all steps right; step 9 starts with the migraine sentence so a pause cannot trigger Emma early |
| 2026-11-28 21:45 | Christina | Mr. Miller off the stage (backup only): unlock chip shows 'Emma, exhausted'; beat 7 sentence uses Emma's 37 of 38 |
| 2026-11-28 21:43 | Christina | Oberarzt beats 7 + 8 merged: 'And the model? How did it do?', whole patient screen, one spoken sentence (under a second, 88 of 89 true to the case file); about +4 s |
| 2026-11-28 21:29 | Christina | Q&A: learning layer (focus comes back until it sticks; next patient when ready) |
| 2026-11-28 21:00 | Christina | Score card shows milestones and the next unlocked patient (visual only, no extra words) |
| 2026-11-28 20:52 | Christina | Oberarzt: 'Did you look?' shows what she showed and when; new beat 'And next time?' with two coaching tips (about +3 s) |
| 2026-11-28 20:09 | Christina | Q&A: hesitation is realism (system delay about half a second) |
| 2026-11-28 19:31 | Christina | Q&A: hallucinations (case file + backup says 'not sure'), scoring (physician rubric pilot instead of the 79% judge number), personality wording |
| 2026-11-28 19:15 | Christina | Heading "Timeline" above the overview table |
| 2026-11-28 17:54 | Christina | Why: "from the patient history"; demo intro: "A lawyer, frustrated by her headache. Let's look into the anamnesis. Watch out for her face and her gestures."; step 1 opens with "I hear you, but before we jump to conclusions" (answers her sinus theory) |
| 2026-11-28 17:51 | Christina | New ending: Emma's moments (squint, temple, swallow, fear), "none of it was in the words", thin slices evidence (Ambady & Rosenthal 1992), callback "Until now, nobody taught them to look. Now Emma does." Replaces the surgeon's tone of voice study and the old closing line |
| 2026-11-28 17:45 | Christina | Why opens with the number: "Eighty percent of diagnoses come from the history. As a doctor in neurology, I know: the history is the diagnosis." (no name intro) |
| 2026-11-28 23:00 | gichbe (+ Claude), from Christina's docx | Steps 8, 9, 10 reworded (step 9: aura, then "it seems you are having a migraine", then the stroke risk; step 10: "rare occurrence", flickering typical for a migraine); Christina's bold signal words; Emma's lines stay as recorded (step 9 "My gran had one") |
| 2026-11-28 22:30 | gichbe (+ Claude) | Merged Christina's reworded lines (22:09) with the signal words at the end; Emma's lines kept as recorded (step 8 "...Five a day", step 9 "My gran had one"); the opening sentences without a signal word ("I am sorry to hear about your headaches.") now make Emma wait for the rest instead of answering them; tested whole and with 1 s pauses between the sentences: all steps right |
| 2026-11-28 21:40 | gichbe (+ Claude) | Signal words moved to the end of the lines (steps 1, 6.5, 7, 8, 9, 10): a pause mid sentence ("That sounds really frightening... ") no longer makes Emma answer too soon |
| 2026-11-28 16:58 | Christina (+ Claude), merged from gichbe | Live matcher's signal words in bold (gichbe, `feature/sitting-patient-anims`), applied to the current text; step 9 aura wording, step 10 one sided headache named aloud, nausea step 6.5, iPad Send at step 11 (prop + clicker), Oberarzt with 7 questions, close with the tone of voice study, intro 80% kept |

