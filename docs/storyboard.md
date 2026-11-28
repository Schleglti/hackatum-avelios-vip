# Storyboard: submission video (hard limit 3:00)

**The video is the only thing the jury sees** (no live pitch, no Q&A). Structure: short intro, the two cases as the core, then the **final pitch = the feedback** (what the student missed), closing line. Christina plays the student. All actions are **spoken** ("I'll dim the light", "Let's do an ECG"); the system
detects them from speech. Every shot is one uncut stretch of a real conversation (caption "uncut"); cuts only between shots.
Voice-over (VO) runs over transitions, never over the patient.

## Priorities for the snippets (Christina, 28 Nov)
| P | Priority | What the jury must see |
|---|---|---|
| **P1** | **Character** | Language, communication style and speed match the patient (age, pain, personality) |
| **P2** | **Medical signs and actions** | Symptoms or actions with clinical meaning (pain face, fist to chest, squinting at light, sweating); the student's spoken action changes them |
| **P4** | **Rephrase to get the information** | First question fails, a more specific one works (medication forgotten until diabetes is mentioned) |
| **P5** | **Symptom as an analogy** | "Like a weight on my chest", "pounding, like a heartbeat", never "chest pain" |
| **P6** | **Confounding information** | The patient's own wrong theory (the curry, the sinuses) |
| **P7** | **Final pitch = the feedback (USP)** | The student presents both cases; the feedback shows what was asked, noticed, prioritised or invented; one closing sentence (confirmed by Christina: the feedback is the pitch) |

## Coverage: every priority at least once
| P | Emma | Mr. Miller |
|---|---|---|
| P1 Character | E1 (annoyed, clipped) and E5 (exhausted, flat, slow, then a brief flash of fear) | M1 (slow, short, dry humour; speed 0.88) |
| P2 Signs and actions | E1 squint stops when the light is dimmed; E2 hand to temple; E5 heavy eyelids, slumped | M1 fist to chest while saying "nothing"; M4 sweating after 8 questions without ECG |
| P4 Rephrase | | **M2** medication forgotten, remembered after "diabetes" |
| P5 Analogy | **E2** "pounding, like a heartbeat" | **M1** "like a weight on it" |
| P6 Confounder | **E3** "maybe it's my sinuses" | **M1** "probably just the curry" |
| P7 Final pitch (feedback) | F1 | F1 |

## Shot list
| Time | Shot | P | Student says | Patient (expected, from the case file) | Visible |
|---|---|---|---|---|---|
| 0:00 to 0:12 | **Intro** | | | | Booked-out actor schedule, title. VO: "Medical students learn history taking from actors. There are never enough. Yet around 80% of diagnoses come from the history alone." |
| 0:12 to 0:27 | **E1** Emma, pragmatist | P1, P2 | (enters) | "Hi. Sorry, could we keep the lights off? It's one of my migraines. A bad one." (quiet, slow, clipped) | Squints, face turned away from the light |
| | | | "Of course. I'll dim the light for you." | "Thank you. That's better." | **Squint fades** |
| 0:27 to 0:35 | **E2** | P5, P2 | "What does the pain feel like?" | "Pounding, like a heartbeat. Here, behind my eye." | Hand pressed to left temple |
| 0:35 to 0:43 | **E3** | P6 | "Any idea what might have caused it?" | "I had a cold last week. Maybe it's my sinuses." | |
| 0:43 to 0:52 | **E4** | P2 | "Do you take any medication?" | "Ibuprofen for the headaches. And the pill, since I was eighteen." | |
| 0:52 to 1:10 | **E5** Emma, exhausted | P1, P2, empathy | "What brings you in today?" | "Hi. Sorry. It's another migraine. I'm just so tired of these." (slow, flat, sighs) | Heavy eyelids, slumped, rubs her eyes |
| | | | "Has anyone in your family had a stroke?" | "My gran... wait. Could it have been a stroke? My gran had one." (**brief fear**: faster, voice shakes) | Eyes wide, stops rubbing her eyes |
| | | | "That sounds really frightening. The flickering went away completely, which is typical for a migraine, not a stroke." | "Okay. Thank you. That helps." (back to tired) | Fear fades |
| 1:10 to 1:26 | **M1** Mr. Miller, downplayer | P1, P2, P5, P6 | "What's bothering you?" | "Something's not right in my chest. Like a weight on it. Probably just the curry." (slow, short, dry) | **Fist pressed to the chest while saying it's nothing** |
| 1:26 to 1:42 | **M2** | P4 | "Do you take any medication?" | "Medication? No, nothing really." | |
| | | | "Any illnesses, like diabetes or blood pressure?" | "Oh, the sugar! Yes, diabetes. The insulin pen, and the metformin. Totally forgot." | |
| 1:42 to 1:50 | **M3** *(cut first)* | P1 | "Do you smoke?" then calmly "Roughly how many a day?" | "Now and then." then "About a pack a day, since my twenties." | Looks down |
| 1:50 to 1:57 | **M4** | P2 | (caption: "8 questions later, no ECG yet") | | **Sweating, pale** |
| 1:57 to 2:40 | **F1 Final pitch: the feedback** | P7 | The student presents each case in two sentences (Emma without the stroke risk; Mr. Miller as "probably reflux", no sweating) | | Feedback screens, one per case, each item linked to the moment in the video: |
| | | | | | **Emma:** ✓ noticed light sensitivity · ✓ **empathy:** acknowledged her fear (NURSE: naming, supporting) · ✗ **failed to prioritise (critical):** pill + aura + smoking = stroke risk |
| | | | | | **Mr. Miller:** ✓ medication after the diabetes cue · ✗ **failed to notice:** sweating, pallor · ✗ **failed to prioritise:** reflux (his own theory) over ACS |
| | | | | | VO: "Then the student presents. We check what was asked, what was noticed, what was prioritised, and what was made up." |
| 2:40 to 2:50 | **Proof** *(cut second)* | | | | One line of benchmark numbers from our runs (invention rate, leaks, judge vs physician). VO: "Not one lucky run." |
| 2:50 to 3:00 | **Closing line** | P7 | | | Both patients side by side, repo link. VO: "A patient who talks like a patient, shows what a doctor must see, and tells the student what they missed. Always ready to talk." |

## Banners (top of each shot)
Every shot carries a banner naming the function it shows (`web/hud/banner.html?shot=<ID>`, texts in `web/hud/data/banners.json`).
Banners name the function, not the answer, so the feedback at the end stays the payoff. The live ticker sits bottom right.

| Shot | Tag | Title | Subtitle |
|---|---|---|---|
| E1 | Emma · annoyed | A clinical sign that reacts to the student | Light sensitivity, until the student says what they will do |
| E2 | Emma | Symptoms the way patients describe them | Comparisons and pointing, never medical terms |
| E3 | Emma | Confounding information | Patients bring their own theories |
| E4 | Emma | Facts only when asked | A casual answer with a critical detail |
| E5 | Emma · exhausted | Same case, different personality | And a brief emotional moment: does the student respond with empathy? |
| M1 | Mr. Miller · downplayer | Words versus body | What he says and what he shows |
| M2 | Mr. Miller | Asking again, more specifically | Older patients forget things until the right cue |
| M3 | Mr. Miller | Uncomfortable topics | The true answer only after a calm follow-up |
| M4 | Mr. Miller | The patient changes over time | Eight questions later, no ECG yet |
| F1 | Feedback | What the student missed | Asked · noticed · prioritised · invented · empathy |
| PROOF | Benchmark | Does the patient behave? | Automated conversations, judge checked against a physician |

## Cut order if over 3:00
1. M3 smoking (P1 is already shown in M1)
2. Proof reduced to one caption over the closing line
3. E4 medication (but then the Emma feedback must not mention the pill: keep E4 if possible)
4. E5 exhausted: keep the fear moment, drop the opening line

Never cut: E1, E2, E3, M1, M2, M4, F1, the closing line.

## Rules for the cut
- Hard limit **3:00**; aim for 2:55. Subtitles for all speech.
- Patient lines are what the case file makes likely, not a script: record several takes, keep an uncut one where the moment happens.
- F1 needs the presentation check (#7) and the feedback screen (#6) by recording v1 (19:00).
- Only verified numbers on screen (docs/references.md); own benchmark numbers only from real runs.

## Recording plan
| When | What |
|---|---|
| Sat 16:00 | v0: E1 only (test setup: screen capture, audio levels, avatar, light intervention) |
| Sat 19:00 | v1: all shots rough; VO draft |
| Sat 21:30 | v2: final shots + one full unedited session per case (evidence link) |
| Sun 06:00 to 08:00 | Cut to 3:00, VO, subtitles, benchmark table; re-record a single shot only if needed |
| Sun 09:00 | Submit |
