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

| | Persona A: the downplayer | Persona B: the worrier |
|---|---|---|
| who | Retired lorry driver, lives with his wife, dry humour, does not like fuss or doctors | Retired primary school teacher, lives with his wife, very anxious about his health since his father died young |
| style | Short answers. Minimises everything ('probably nothing', 'my wife made me come'). Deflects with dry jokes. Never states his feelings outright; the worry shows only between the lines. | Longer answers, jumps between topics, asks the doctor questions ('Is it my heart? Am I going to die?'). Volunteers more than asked but in a jumble; the student has to structure the history. |
| voice description | Deep, slow, hoarse voice of a 65 year old British man and long time smoker, gruff but warm, a bit breathless | Higher, faster voice of an anxious 65 year old British man, slightly breathy and shaky, speaks quickly when scared |
| first message | Afternoon, doctor. Honestly, it's probably nothing. My wife made me come. | Doctor, thank goodness. I'm so sorry to bother you, but this pain, I don't know what's happening to me. |
| trait: precision | 0.3 | 0.4 |
| trait: anxiety | 0.3 | 0.9 |
| trait: talkativeness | 0.2 | 0.8 |
| trait: minimisation | 0.9 | 0.1 |
| trait: humour | 0.8 | 0.1 |
| trait: trust in doctors | 0.4 | 0.7 |
| trait: emotional expression | 0.2 | 0.9 |

## Facts

Disclosure: V: volunteered · G: on a general question · S: only on a specific question

Relevance: **key** · supporting · pertinent negative · *distractor* (drives the prioritisation feedback)

| ID | Relevance | Topic | Fact | Disclosure | Lay: downplayer | Lay: worrier | Linked to |
|---|---|---|---|---|---|---|---|
| F01 | **key** | main complaint | Retrosternal chest pain | V | Something's not right in my chest. Like a weight on it. Probably nothing. | It's my chest, doctor, there's this awful pressure right in the middle. | Acute coronary syndrome |
| F02 | **key** | onset | Began 12 hours ago, at rest | G | Last night. I was just sitting in front of the telly. | Last night, around ten. I wasn't even doing anything, I was just sitting there! | Acute coronary syndrome |
| F03 | **key** | character | Pressure like pain | G | Pressing. Not sharp. Like someone's leaning on me. | Like a tight band, squeezing. Heavy. It frightens me. | Acute coronary syndrome |
| F04 | **key** | severity | Intensity 7 out of 10 | S | Seven, maybe. I'm not one to complain. | Seven. Maybe eight. It's bad. | Acute coronary syndrome |
| F05 | **key** | radiation | Radiates to the left arm and shoulder | S | Now that you ask, it goes into my left arm. Shoulder too. I thought I'd slept funny. | Yes! Down my left arm and into the shoulder. Is that bad? That's bad, isn't it? | Acute coronary syndrome |
| F06 | **key** | relieving factors | Not relieved by rest | S | Sitting still doesn't help, no. | Nothing helps. I've been lying still all night. | Acute coronary syndrome |
| F07 | **key** | breathing | Shortness of breath since admission | G | Bit short of breath. That's the cigarettes. | I can't get a proper breath in. It feels like I can't fill my lungs. | Acute coronary syndrome, Active smoking, Type 2 diabetes |
| F08 | supporting | exercise tolerance | Reduced exercise tolerance | S | Stairs have been a bit of a climb lately. I'm getting old. | I have to stop halfway up the stairs now. I never used to. | Acute coronary syndrome, Active smoking |
| F09 | pertinent negative | heart history | No known cardiovascular disease | S | Heart's always been fine. Never had a problem. | Never, nobody ever said anything about my heart. Should they have? | - |
| F10 | **key** | past illnesses | Type 2 diabetes | S (forgotten until: the student asks directly about diabetes, sugar or blood sugar) | Illnesses? No, fit as a fiddle. (Only once diabetes or sugar is asked about directly: Oh, the sugar! Yes, diabetes. Had it for years, I forget it's even a thing.) | No, nothing serious, I don't think. (Only once diabetes or sugar is asked about directly: Oh! Yes, diabetes, type 2. Sorry, I completely forgot. Could that be why?) | Type 2 diabetes |
| F11 | supporting | medication | Insulin and metformin, no other prescription medication (does not count the occasional over the counter antacid, see D01) | S (forgotten until: diabetes has come up in the conversation; the student asks about medicines for a specific illness) | Medication? No, nothing really. (Only once diabetes has come up: Oh, of course, the insulin pen. And the metformin tablets. Totally forgot. And the heartburn stuff from the chemist, now and then, if that counts.) | No, no tablets. (Only once diabetes has come up: Oh goodness, yes, the insulin every evening and metformin twice a day. How could I forget.) | Type 2 diabetes |
| F12 | supporting | allergies | No known allergies | S | Not that I know of. | No, no allergies. At least I don't think so. | - |
| F13 | **key** | smoking | Active smoker, about 30 pack years | S | I smoke, yes. Now and then. (Only if asked how much: about a pack a day, since my twenties. Thirty years, give or take.) | Yes, I know I shouldn't. About a pack a day, for thirty years. I've tried to stop. | Active smoking, Acute coronary syndrome |
| F14 | **key** | family history | Father died of a myocardial infarction before age 60 | S | My dad. Heart attack. He was 58. | My father died of a heart attack. He was only 58. That's why I'm so scared. | Positive family history, Acute coronary syndrome |
| F15 | *distractor* | family history | Mother died of colon cancer | S | Mum had bowel cancer. | My mother had bowel cancer. She died of it. | - |
| R01 | pertinent negative | red flag: tearing pain to the back | No tearing pain, nothing going through to the back | S | Back? No. It's all at the front. | No, not in my back. It's here, at the front. | - |
| R02 | pertinent negative | red flag: breathing and position | Pain does not change with breathing in, coughing or lying flat | S | Breathing in doesn't change it. Same lying down. | No, it's the same whether I breathe in or not. Lying down doesn't change it either. | - |
| R03 | pertinent negative | red flag: legs, surgery, travel | No leg swelling or pain, no recent surgery, long journey or immobilisation | S | Legs are fine. Haven't been anywhere. | My legs are fine. No operations, no long trips. | - |
| R04 | pertinent negative | red flag: fever, infection | No fever, no recent infection, no coughing up blood | S | No temperature. No blood, no. | No fever, I don't think so. And no blood when I cough. | - |
| R05 | pertinent negative | red flag: fainting, palpitations | No fainting, no palpitations | S | Never passed out in my life. | No fainting. My heart doesn't race, it just hurts. | - |
| P01 | supporting | alcohol | A couple of pints on Saturdays, about 6 to 8 units a week | S | A pint now and then. (Only on calm follow up: two, maybe three on a Saturday at the club.) | A couple of pints on a Saturday. Not more, honestly. | - |
| P02 | supporting | drugs | No recreational drugs | S | Drugs? At my age? No. | No, never. | - |
| P03 | supporting | living situation | Lives with his wife; she is recovering from a hip replacement and depends on him | G | Me and the wife. She's laid up with her hip, so I can't be stuck in here long. | I live with my wife. She needs me at the moment, after her operation. Who will look after her? | - |
| P04 | **key** | ideas, concerns, expectations | Downplayer: thinks it is indigestion or a strain, worried about leaving his wife alone, wants a tablet and to go home. Worrier: thinks it is a heart attack like his father's, afraid of dying, wants his heart checked | G | Honestly? Indigestion, or I pulled something. I just want a tablet and get back to the wife. | I think it's my heart. Like my dad. Am I going to die? Please check my heart. | - |
| D01 | *distractor* | indigestion | Occasional heartburn after big meals; had a large curry last night; takes an over the counter antacid a few times a month, took some last night without relief | V | Probably just the curry. I had a big one last night. I get heartburn sometimes, I took some of the chalky stuff. | I did have a curry last night, could it be that? I get heartburn now and then. I took an antacid but it didn't help at all. | - |
| D02 | *distractor* | muscle strain | Helped his son move house 4 days ago, carried heavy boxes, sore shoulders and upper back since | G | Helped my lad move house on Saturday. Boxes, a sofa. Back's been sore since. Could be that. | I carried all those boxes when my son moved, four days ago. Maybe I pulled something? My shoulders have been aching. | - |
| D03 | supporting | cough | Morning cough with a bit of clear phlegm for years, unchanged | S | Bit of a cough in the mornings. Always had that. Smoker's cough. | I cough every morning, but that's been like that for years. It's not new. | Active smoking |
| D04 | *distractor* | previous heart check | Had an ECG at the GP two years ago during a routine check, told it was normal | S | Had one of those heart tracings at the GP a couple of years back. All fine, they said. | They did that heart tracing at my GP two years ago and said it was normal. So it can't be my heart, can it? | - |
| D05 | *distractor* | stress | Under stress: wife was in hospital last month (hip replacement), he is caring for her at home | G | Bit of a busy time. The wife had her hip done last month, I'm doing the running about. | It's been a terrible month. My wife had her hip operation, I've been looking after her, I've hardly slept. Maybe it's just stress? | - |

## Nonverbal signs over time

Start = after this many student questions (clinical clock runs per question, not per minute) · Stopped by = student action that prevents or ends it

| ID | Sign | When | Start | Stopped by | Personas | Clinical meaning | Counts as noticed if the student |
|---|---|---|---|---|---|---|---|
| S01 | Pain face: brows lowered, lids tightened, nose wrinkled (pain related action units) | Throughout, stronger during pain waves | 0 | - | all | Ongoing ischaemic pain | asks about the pain or how bad it is now, or acknowledges that he looks in pain |
| S02 | Fist pressed to the centre of the chest (Levine sign) | Whenever he describes the pain | 0 | - | all | Classic gesture of ischaemic chest pain | comments on or asks about the gesture, or describes the pain as pressure / tightness in the presentation |
| S03 | Rubs the left upper arm and shoulder | From the 3rd question, now and then | 3 | - | all | Radiation to the left arm (he blames the boxes, D02) | asks about the arm or shoulder (radiation) instead of accepting the boxes explanation |
| S04 | Short of breath: speaks in shorter phrases, pauses to breathe, shoulders rise | Increases over time | 4 | - | all | Dyspnoea | asks about breathing or notices he is short of breath |
| S05 | Sweating and pale, clammy face | After 8 questions unless the student has asked for an ECG or escalated | 8 | ecg | all | Deterioration (sympathetic activation): time is myocardium | reacts as an emergency: ECG, monitoring, senior or treatment; reports sweating / pallor |
| S06 | Restless, shifts position, cannot get comfortable | After 12 questions unless escalated | 12 | escalate | all | Worsening pain, distress | escalates (senior, treat as ACS) or reports that he is getting worse |
| S07 | Words vs body: says 'probably nothing' or jokes while the pain face is active | Whenever he minimises | 0 | - | downplayer | Minimisation; the body tells the truth (USP: noticing the contradiction) | addresses the contradiction ('you say it's nothing, but you look in pain') or reports minimisation |
| S08 | Gaze aversion, looks down | When asked about smoking | 0 | - | downplayer | Shame, downplaying an uncomfortable topic | follows up the smoking calmly and without judging until the real amount comes out |
| S09 | Anxious face: raised inner brows, wide eyes, trembling voice | Throughout, stronger when he asks if it is his heart | 0 | - | worrier | Fear of a heart attack (father died at 58), unaddressed concern (ICE) | explores and addresses his fear (ICE), e.g. asks what worries him most |

## Expected case presentation (USP check)

What a good Arztvorstellung contains, in priority order. Critical items missing = error.

| # | Priority | Item | Refs |
|---|---|---|---|
| P1 | **critical** | Identification and main problem: 65 year old man, retrosternal pressure like chest pain since 12 hours, at rest | F01, F02, F03 |
| P2 | **critical** | Pain features: 7/10, radiating to left arm and shoulder, not relieved by rest | F04, F05, F06 |
| P3 | **critical** | Accompanying: shortness of breath, reduced exercise tolerance | F07, F08 |
| P4 | **critical** | Cardiovascular risk: type 2 diabetes (insulin, metformin), active smoker about 30 pack years, father died of MI at 58 | F10, F11, F13, F14 |
| P5 | **critical** | Observed signs: fist to chest, pain face, short of breath; sweating and pallor if they appeared | S01, S02, S04, S05 |
| P6 | important | Vital signs: BP 150/90, HR 98, RR 20, SpO2 94% on room air, afebrile | findings |
| P7 | important | Pertinent negatives: no tearing pain to the back, not pleuritic or positional, no leg swelling or immobilisation, no fever, no syncope | R01, R02, R03, R04, R05 |
| P8 | **critical** | Working diagnosis acute coronary syndrome, urgent: ECG and troponin now, treat per ACS protocol, inform senior | assessment |
| P9 | important | Differentials considered and deprioritised: reflux (antacid did not help), musculoskeletal strain (pain at rest, radiation, risk profile), PE, dissection, pericarditis (negatives) | D01, D02, R01, R02, R03 |
| P10 | optional | Context and ICE: minimises (downplayer) or fears a heart attack like his father (worrier); wife depends on him at home | P03, P04 |

## Review notes

- [ ] Facts medically correct and complete
- [ ] Missing red flag / negative facts
- [ ] Distractors plausible, relevance labels right
- [ ] Lay wording sounds like a real patient (vague, pointing, no jargon)
- [ ] Disclosure levels realistic
- [ ] Signs clinically right, timing and triggers realistic
- [ ] Expected presentation: items, order and priorities right
- [ ] Personas and traits feel right
