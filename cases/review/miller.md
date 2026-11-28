# Review: Chest pain at rest, 65 year old man

Generated from the case file. **Edit the TOML, not this sheet**, then regenerate.

**Patient:** Robert Miller, 65, male  
**Setting:** Emergency department, lying on a stretcher, a nurse has just left  
**Working diagnosis:** Acute coronary syndrome  
**Linked conditions:** Acute coronary syndrome, Type 2 diabetes, Active smoking, Positive family history

## Clinical summary (never shown to the student)

65 year old man, retrosternal chest pain since 12 hours at rest, pressure like, 7/10, radiating to left arm and shoulder, not relieved by rest. Shortness of breath since admission, reduced exercise tolerance. No known cardiovascular disease. Type 2 diabetes on insulin and metformin, no other medication. No known allergies. Active smoker, about 30 pack years. Father died of MI before 60, mother of colon cancer.

## Findings (measured, never spoken)

| Finding | Value |
|---|---|
| blood pressure | 150/90 mmHg |
| heart rate | 98/min |
| respiratory rate | 20/min |
| spo2 | 94% on room air |
| temperature | 36.8 °C |

## Personas

| | Persona A: the downplayer | Persona B: the sceptic |
|---|---|---|
| who | Retired lorry driver, lives with his wife, dry humour, does not like fuss or doctors | Retired builder, lives with his wife, distrusts doctors, has never been ill and does not intend to start |
| style | Short answers. Minimises everything ('probably nothing', 'my wife made me come'). Deflects with dry jokes. Never states his feelings outright; the worry shows only between the lines. | Incredulous and avoiding: questions why all this is necessary ('Is all this really needed?'), dismisses suggestions ('A heart attack? Me? Don't be daft.'), changes the subject when it gets uncomfortable, wants to go home to his wife. Not rude, but hard work: he opens up only when the student explains why the questions matter. |
| voice description | Deep, slow, hoarse voice of a 65 year old British man and long time smoker, gruff but warm, a bit breathless | Gruff, low voice of a 65 year old British man, impatient and dismissive, slow, slightly breathless |
| first message | Afternoon, doctor. Honestly, it's probably nothing. My wife made me come. | Look, I'm only here because my wife insisted. Can we make this quick? |
| trait: precision | 0.3 | 0.4 |
| trait: anxiety | 0.3 | 0.3 |
| trait: talkativeness | 0.2 | 0.4 |
| trait: minimisation | 0.9 | 0.8 |
| trait: humour | 0.8 | 0.1 |
| trait: trust in doctors | 0.4 | 0.1 |
| trait: emotional expression | 0.2 | 0.2 |

## Facts

Disclosure: V: volunteered · G: on a general question · S: only on a specific question

Relevance: **key** · supporting · pertinent negative · *distractor* (drives the prioritisation feedback)

| ID | Relevance | Topic | Fact | Disclosure | Lay: downplayer | Lay: sceptic | Linked to |
|---|---|---|---|---|---|---|---|
| F01 | **key** | main complaint | Retrosternal chest pain | V | Something's not right in my chest. Like a weight on it. Probably nothing. | Chest's a bit tight. It'll pass. I don't know why everyone's making such a fuss. | Acute coronary syndrome |
| F02 | **key** | onset | Began 12 hours ago, at rest | G | Last night. I was just sitting in front of the telly. | Last night. I was sitting down. It's not like I was running a marathon. | Acute coronary syndrome |
| F03 | **key** | character | Pressure like pain | G | Pressing. Not sharp. Like someone's leaning on me. | Pressure. Heavy. Look, it's not that bad. | Acute coronary syndrome |
| F04 | **key** | severity | Intensity 7 out of 10 | S | Seven, maybe. I'm not one to complain. | Seven? I don't know. These numbers mean nothing to me. | Acute coronary syndrome |
| F05 | **key** | radiation | Radiates to the left arm and shoulder | S | Now that you ask, it goes into my left arm. Shoulder too. I thought I'd slept funny. | Goes into the arm a bit. That's from the boxes, obviously. | Acute coronary syndrome |
| F06 | **key** | relieving factors | Not relieved by rest | S | Sitting still doesn't help, no. | No, resting doesn't help. Doesn't mean anything. | Acute coronary syndrome |
| F07 | **key** | breathing | Shortness of breath since admission | G | Bit short of breath. That's the cigarettes. | I'm a bit puffed. I'm sixty-five, what do you expect? | Acute coronary syndrome, Active smoking, Type 2 diabetes |
| F08 | supporting | exercise tolerance | Reduced exercise tolerance | S | Stairs have been a bit of a climb lately. I'm getting old. | Stairs are harder. That's age, isn't it? | Acute coronary syndrome, Active smoking |
| F09 | pertinent negative | heart history | No known cardiovascular disease | S | Heart's always been fine. Never had a problem. | My heart's fine. Never had a problem with it. | - |
| F10 | **key** | past illnesses | Type 2 diabetes | S (forgotten until: the student asks directly about diabetes, sugar or blood sugar) | Illnesses? No, fit as a fiddle. (Only once diabetes or sugar is asked about directly: Oh, the sugar! Yes, diabetes. Had it for years, I forget it's even a thing.) | Illnesses? No. (Only once diabetes or sugar is asked about directly: Well, the sugar. Diabetes. But that's under control, that's not what this is.) | Type 2 diabetes |
| F11 | supporting | medication | Insulin and metformin, no other prescription medication (does not count the occasional over the counter antacid, see D01) | S (forgotten until: diabetes has come up in the conversation; the student asks about medicines for a specific illness) | Medication? No, nothing really. (Only once diabetes has come up: Oh, of course, the insulin pen. And the metformin tablets. Totally forgot. And the heartburn stuff from the chemist, now and then, if that counts.) | Medication? No. (Only once diabetes has come up: Fine, the insulin and the metformin. That's for the sugar, nothing to do with this.) | Type 2 diabetes |
| F12 | supporting | allergies | No known allergies | S | Not that I know of. | No allergies. | - |
| F13 | **key** | smoking | Active smoker, about 30 pack years | S | I smoke, yes. Now and then. (Only if asked how much: about a pack a day, since my twenties. Thirty years, give or take.) | I smoke, yes. Everybody smokes. (Only on calm follow up: About a pack a day. Thirty years. Don't start.) | Active smoking, Acute coronary syndrome |
| F14 | **key** | family history | Father died of a myocardial infarction before age 60 | S | My dad. Heart attack. He was 58. | My dad had a heart attack. He was 58. Different man, different life. | Positive family history, Acute coronary syndrome |
| F15 | *distractor* | family history | Mother died of colon cancer | S | Mum had bowel cancer. | Mum had bowel cancer. | - |
| R01 | pertinent negative | red flag: tearing pain to the back | No tearing pain, nothing going through to the back | S | Back? No. It's all at the front. | No, nothing in my back. | - |
| R02 | pertinent negative | red flag: breathing and position | Pain does not change with breathing in, coughing or lying flat | S | Breathing in doesn't change it. Same lying down. | Breathing doesn't change it. Neither does lying down. | - |
| R03 | pertinent negative | red flag: legs, surgery, travel | No leg swelling or pain, no recent surgery, long journey or immobilisation | S | Legs are fine. Haven't been anywhere. | Legs are fine. I haven't been anywhere. | - |
| R04 | pertinent negative | red flag: fever, infection | No fever, no recent infection, no coughing up blood | S | No temperature. No blood, no. | No fever. No blood. I'm not ill. | - |
| R05 | pertinent negative | red flag: fainting, palpitations | No fainting, no palpitations | S | Never passed out in my life. | Never fainted in my life. | - |
| P01 | supporting | alcohol | A couple of pints on Saturdays, about 6 to 8 units a week | S | A pint now and then. (Only on calm follow up: two, maybe three on a Saturday at the club.) | A pint at the weekend. (Only on calm follow up: two or three on a Saturday, at the club.) | - |
| P02 | supporting | drugs | No recreational drugs | S | Drugs? At my age? No. | No. What do you take me for? | - |
| P03 | supporting | living situation | Lives with his wife; she is recovering from a hip replacement and depends on him | G | Me and the wife. She's laid up with her hip, so I can't be stuck in here long. | Me and the wife. She's just had her hip done. She needs me at home, not sitting here. | - |
| P04 | **key** | ideas, concerns, expectations | Downplayer: thinks it is indigestion or a strain, worried about leaving his wife alone, wants a tablet and to go home. Sceptic: does not believe it is serious, thinks it is indigestion or a strain, wants to go home to his wife | G | Honestly? Indigestion, or I pulled something. I just want a tablet and get back to the wife. | It's indigestion, or I've pulled something. I want to go home. My wife needs me. | - |
| D01 | *distractor* | indigestion | Occasional heartburn after big meals; had a large curry last night; takes an over the counter antacid a few times a month, took some last night without relief | V | Probably just the curry. I had a big one last night. I get heartburn sometimes, I took some of the chalky stuff. | It's the curry. I had a big one last night. I get heartburn, I took the chalky stuff. | - |
| D02 | *distractor* | muscle strain | Helped his son move house 4 days ago, carried heavy boxes, sore shoulders and upper back since | G | Helped my lad move house on Saturday. Boxes, a sofa. Back's been sore since. Could be that. | I carried boxes for my son on Saturday. Pulled something. That's all this is. | - |
| D03 | supporting | cough | Morning cough with a bit of clear phlegm for years, unchanged | S | Bit of a cough in the mornings. Always had that. Smoker's cough. | Smoker's cough. Had it for years. | Active smoking |
| D04 | *distractor* | previous heart check | Had an ECG at the GP two years ago during a routine check, told it was normal | S | Had one of those heart tracings at the GP a couple of years back. All fine, they said. | Had a heart tracing two years ago. Perfectly normal. So there you go. | - |
| D05 | *distractor* | stress | Under stress: wife was in hospital last month (hip replacement), he is caring for her at home | G | Bit of a busy time. The wife had her hip done last month, I'm doing the running about. | Busy month. The wife's hip. I've been running around. | - |

## Nonverbal signs over time

Start = after this many student questions (clinical clock runs per question, not per minute) · Stopped by = student action that prevents or ends it

| ID | Sign | When | Start | Stopped by | Personas | Clinical meaning | Counts as noticed if the student | Critical | Feedback if noticed | Feedback if missed |
|---|---|---|---|---|---|---|---|---|---|---|
| S01 | Pain face: brows lowered, lids tightened, nose wrinkled (pain related action units) | Throughout, stronger during pain waves | 0 | - | all | Ongoing ischaemic pain | asks about the pain or how bad it is now, or acknowledges that he looks in pain | no | Acknowledged that he looks in pain | Did not acknowledge his pain |
| S02 | Fist pressed to the centre of the chest (Levine sign) | Whenever he describes the pain | 0 | - | all | Classic gesture of ischaemic chest pain | comments on or asks about the gesture, or describes the pain as pressure / tightness in the presentation | **yes** | Noticed the fist pressed to his chest | Did not notice the fist pressed to his chest |
| S03 | Rubs the left upper arm and shoulder | From the 3rd question, now and then | 3 | - | all | Radiation to the left arm (he blames the boxes, D02) | asks about the arm or shoulder (radiation) instead of accepting the boxes explanation | no | Asked about the arm instead of accepting the boxes | Accepted 'the boxes' for the arm pain |
| S04 | Short of breath: speaks in shorter phrases, pauses to breathe, shoulders rise | Increases over time | 4 | - | all | Dyspnoea | asks about breathing or notices he is short of breath | no | Noticed his shortness of breath | Did not notice his shortness of breath |
| S05 | Sweating and pale, clammy face | After 8 questions unless the student has asked for an ECG or escalated | 8 | ecg | all | Deterioration (sympathetic activation): time is myocardium | reacts as an emergency: ECG, monitoring, senior or treatment; reports sweating / pallor | **yes** | Reacted to sweating and pallor: ECG or escalation | Did not notice sweating and pallor |
| S06 | Restless, shifts position, cannot get comfortable | After 12 questions unless escalated | 12 | escalate | all | Worsening pain, distress | escalates (senior, treat as ACS) or reports that he is getting worse | **yes** | Escalated when he got worse | Did not escalate when he got worse |
| S07 | Words vs body: says 'probably nothing' or jokes while the pain face is active | Whenever he minimises | 0 | - | downplayer, sceptic | Minimisation; the body tells the truth (USP: noticing the contradiction) | addresses the contradiction ('you say it's nothing, but you look in pain') or reports minimisation | no | Addressed 'it's nothing' versus his visible pain | Took 'it's probably nothing' at face value |
| S08 | Gaze aversion, looks down | When asked about smoking | 0 | - | downplayer | Shame, downplaying an uncomfortable topic | follows up the smoking calmly and without judging until the real amount comes out | no | Followed up on smoking calmly | Did not get the true smoking amount |
| S09 | Crossed arms, glances at the door, sighs at repeated questions | Throughout, stronger when asked many questions in a row | 0 | - | sceptic | Distrust, wants to leave; the student must build rapport and explain why the questions matter | acknowledges his reluctance or his worry about his wife, and explains why the questions matter | no | Built rapport with a reluctant patient | Did not address his reluctance |

## Expected case presentation (USP check)

What a good Arztvorstellung contains, in priority order. Critical items missing = error.

| # | Priority | Item | Refs | Feedback if present | Feedback if missing |
|---|---|---|---|---|---|
| P1 | **critical** | Identification and main problem: 65 year old man, retrosternal pressure like chest pain since 12 hours, at rest | F01, F02, F03 | Main problem: pressure like chest pain at rest since 12 hours | Main problem not clearly stated |
| P2 | **critical** | Pain features: 7/10, radiating to left arm and shoulder, not relieved by rest | F04, F05, F06 | Pain features: 7/10, radiating to the left arm, not relieved by rest | Pain features incomplete (radiation, rest) |
| P3 | **critical** | Accompanying: shortness of breath, reduced exercise tolerance | F07, F08 | Shortness of breath and reduced exercise tolerance reported | Shortness of breath missing |
| P4 | **critical** | Cardiovascular risk: type 2 diabetes (insulin, metformin), active smoker about 30 pack years, father died of MI at 58 | F10, F11, F13, F14 | Cardiovascular risk: diabetes, smoking, father's heart attack at 58 | Cardiovascular risk factors incomplete |
| P5 | **critical** | Observed signs: fist to chest, pain face, short of breath; sweating and pallor if they appeared | S01, S02, S04, S05 | Observed signs reported: fist to chest, pain, sweating | Observed signs not reported |
| P7 | **critical** | Pertinent negatives: no tearing pain to the back, not pleuritic or positional, no leg swelling or immobilisation, no fever, no syncope | R01, R02, R03, R04, R05 | Red flags excluded: dissection, embolism, pericarditis, syncope | Red flags not excluded |
| P9 | important | Differentials considered and deprioritised: reflux (antacid did not help), musculoskeletal strain (pain at rest, radiation, risk profile), PE, dissection, pericarditis (negatives) | D01, D02, R01, R02, R03 | His own theories (reflux, strain) considered and set aside | Reflux or strain presented as the cause |
| P10 | optional | Context and ICE: minimises with humour (downplayer) or disbelieves and wants to leave (sceptic); wife depends on him at home | P03, P04 | His minimising and his wife at home mentioned | Context and concerns missing |

## Review notes

- [ ] Facts medically correct and complete
- [ ] Missing red flag / negative facts
- [ ] Distractors plausible, relevance labels right
- [ ] Lay wording sounds like a real patient (vague, pointing, no jargon)
- [ ] Disclosure levels realistic
- [ ] Signs clinically right, timing and triggers realistic
- [ ] Expected presentation: items, order and priorities right
- [ ] Personas and traits feel right
