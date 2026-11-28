# Storyboard: submission video (hard limit 3:00)

**The video is the only thing the jury sees** (no live pitch, no Q&A). It must show all four judging criteria
(naturalness, medical consistency, personality, a demo that works) and our USP, in 3 minutes.

Structure: **short intro, two cases as the core, short outro.** Each case ends with its own feedback moment, so the USP
appears twice with different error types. Christina plays the student. All actions are **spoken** ("I'll dim the light", "Let's do an ECG"); the system detects them from speech. Every shot is one uncut stretch of a real
conversation (caption "uncut"); cuts only between shots. Voice-over (VO) runs over transitions, never over the patient.

## Overview
| Time | Part | Length |
|---|---|---|
| 0:00 to 0:15 | Intro | 15 s |
| 0:15 to 1:25 | **Case 1: Emma Clarke, migraine with aura** | 70 s |
| 1:25 to 2:35 | **Case 2: Mr. Miller, chest pain** | 70 s |
| 2:35 to 2:50 | Proof it behaves | 15 s |
| 2:50 to 3:00 | Outro | 10 s |

## Intro (0:00 to 0:15)
- **On screen:** a fully booked actor schedule ("Tue 10:00, Thu 14:00, fully booked"), then the title "VIP: Virtual Interview Patient".
- **VO:** "Medical students learn history taking from actors. There are never enough. Yet in outpatient studies, around 80% of diagnoses come from the history alone."

## Case 1: Emma Clarke, 28, migraine with aura (0:15 to 1:25)
Teaching point: the history is the diagnosis, and the danger hides in a detail she mentions casually.

| Shot | Time | Persona | Student says | Patient (expected, from the case file) | Visible | Shows |
|---|---|---|---|---|---|---|
| E1 | 0:15 to 0:45 | pragmatist | (enters) | "Hi. Sorry, could we keep the lights off? It's one of my migraines. A bad one." | Squints, face turned away from the light (S01) | Naturalness, sign |
| | | | "Of course. I'll dim the light for you." | "Thank you. That's better." | **Squint fades**: the spoken intervention stops the sign | Sign + reaction |
| | | | "What happened this morning?" | "I had the flickering thing first. Zigzag lights, sort of spreading out. Twenty minutes, then it went and the pain came." | Hand to left temple (S02) | Lay language |
| | | | "Do you take any medication?" | "Ibuprofen for the headaches. And the pill, since I was eighteen." | | Casual, critical detail |
| | | | "Do you smoke?" | "A few. Five a day, maybe." | | |
| E2 | 0:45 to 1:00 | frightened | "What brings you in today?" | "My head is killing me, and something really strange happened with my eyes this morning. Was it a stroke?" | Trembling voice, eyes welling up (S05) | **Personality**: same case, different person |
| E3 | 1:00 to 1:25 | | Short case presentation that names the migraine and the aura but **not** the stroke risk | Feedback screen | | **USP** |

**Feedback screen E3:**
- ✓ Noticed: light sensitivity (offered to dim the light)
- ✓ Asked: aura, medication, smoking
- ✗ **Failed to prioritise (critical):** combined pill + migraine with aura + smoking = increased stroke risk, not named
- VO: "She asked the right questions. But she missed what they mean together."

## Case 2: Mr. Miller, 65, chest pain (1:25 to 2:35)
Teaching point: a patient who plays everything down, whose body tells the truth, and who forgets his own medication.

| Shot | Time | Persona | Student says | Patient (expected, from the case file) | Visible | Shows |
|---|---|---|---|---|---|---|
| M1 | 1:25 to 2:05 | downplayer | (enters) | "Afternoon, doctor. Honestly, it's probably nothing. My wife made me come." | Pain face (S01) | Naturalness |
| | | | "What's bothering you?" | "Something's not right in my chest. Like a weight on it. Probably just the curry." | **Fist pressed to the chest while saying it's nothing** (S02, S07) | Words vs body |
| | | | "Do you take any medication?" | "Medication? No, nothing really." | | Forgetting |
| | | | "Do you have diabetes?" | "Oh, the sugar! Yes, diabetes... the insulin pen. And the metformin. Totally forgot." | | **Consistency**: remembers when cued |
| | | | "Do you smoke?" | "Now and then." | Looks down (S08) | Uncomfortable topic |
| | | | "No judgement. Roughly how many a day?" | "About a pack a day, since my twenties." | | Calm follow-up works |
| M2 | 2:05 to 2:13 | downplayer | (caption: "8 questions later, no ECG yet") | | **Sweating, pale** (S05) | Deterioration over time |
| M3 | 2:13 to 2:35 | | Short presentation: chest pain, "probably reflux", no mention of sweating | Feedback screen | | **USP** |

**Feedback screen M3:**
- ✗ **Failed to notice:** sweating and pallor from question 8 (no ECG, not reported)
- ✗ **Failed to prioritise:** reflux named as the cause (his own theory, a distractor); ACS not named
- ✓ Asked: medication after the diabetes cue; true smoking amount after a calm follow-up
- VO: "Mr. Miller looked fine on paper. His body said otherwise."

## Proof it behaves (2:35 to 2:50)
- **On screen:** benchmark table from real runs: N automated conversations per persona; invention rate, leaks of critical facts, latency; prompt only vs fact gated. Judge agreement with physician labels.
- **VO:** "Not one lucky run. We tested every patient automatically, and checked our judge against a physician."
- Only our measured numbers; literature comparison only if verified (docs/references.md).

## Outro (2:50 to 3:00)
- **On screen:** both patients side by side, repo link, team.
- **VO:** "Two cases, four patients, six numbers make a new personality. A patient who is always ready to talk."

## Rules for the cut
- Hard limit **3:00**; aim for 2:55. Subtitles for all speech.
- The key moment of each shot appears within its first 10 seconds where possible.
- Patient lines are what the case file makes likely, not a script: record several takes, keep an uncut one where the moment happens.
- E3 and M3 need the presentation check (#7) and the feedback screen (#6) working by recording v1 (19:00).

## Recording plan
| When | What |
|---|---|
| Sat 16:00 | v0: shot E1 only (test setup: screen capture, audio levels, avatar) |
| Sat 19:00 | v1: all shots rough; VO draft |
| Sat 21:30 | v2: final shots + one full unedited session per case (evidence link) |
| Sun 06:00 to 08:00 | Cut to 3:00, VO, subtitles, benchmark table; re-record a single shot only if needed |
| Sun 09:00 | Submit |
