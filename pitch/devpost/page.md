# Devpost page: VIP · Virtual Interview Patient

Paste each section into the Devpost editor (it takes Markdown). Gallery: upload the five images in this folder in
order (01 to 05), 1920x1080. Numbers come from the benchmarks in the repository (`bench/`, `docs/benchmark.md`).

---

**Project name:** VIP · Virtual Interview Patient

**Elevator pitch (tagline, max 200 characters):**
A virtual patient who talks like a patient, shows what a doctor must see, and tells the student what they missed.

---

## Inspiration

About **80% of diagnoses** come from the patient history alone. In neurology, the history *is* the diagnosis. Yet students practise it with actors: expensive, hard to schedule, a handful of slots a semester.

And real patients don't just answer questions. They downplay, get irritated, forget things, and they **show** things: they squint at the light, rub one temple, swallow because they feel sick. Existing virtual patients read out every fact at once, in textbook words, with a flat face.

We asked ourselves: what if students could practise on a patient who behaves like a real one, as often as they want, at 11 pm, with nobody watching, and then get told exactly what they missed?

## What it does

**VIP** is a virtual patient you can actually talk to, plus an evaluation of both sides of the conversation.

**Meet Emma Clarke, 28:** a junior lawyer with a headache and no patience. You speak; she answers live with her own voice, face and body. She thinks it's her sinuses and wants antibiotics. She only mentions the pill when you ask about contraception directly, admits the smoking with a sheepish *"I know, I know"*, and when you explain her stroke risk, her armour cracks: *"My gran had one... Wait. Could it have been a stroke?"* Only an empathic answer calms her down.

**She shows it, you have to see it:** she shields her eyes until you dim the light, rubs only her *left* temple, swallows hard with her hand to her mouth. None of that is in her words. She keeps eye contact with you, like a real patient would.

**A conversation that flows:** say it your own way. Emma copes with pauses, *"alright, so..."*, self-corrections and paraphrases. Ask something outside the script and she still answers in character, from her physician-written case file, and says *"no idea"* where the file is silent instead of inventing anything.

**Then both sides are scored:**
- **The student:** attentiveness (signs noticed), questioning, documentation (from the handwritten notes on the iPad), foresight and empathy, with the critical misses named plainly: *red flags never asked*, *aura asked but never written down*. A learning curve across sessions; at 80/100 the next, harder patient unlocks.
- **The patient model:** reply time, staying in character, nothing invented, nothing contradicted, nothing told before it was asked.

## How we built it

- **Cases as data:** TOML case files written and reviewed by our physician: facts, a disclosure rule per fact (volunteered, on a broad question, only when asked specifically), lay wording, signs with timing, emotions with empathic and non-empathic outcomes.
- **3D patient in the browser:** TalkingHead + Three.js, procedural hand and body animations with inverse kinematics, facial reactions per line (pain, relief, embarrassment, fear), portrait lighting and soft shadows.
- **Voice:** ElevenLabs (eleven_v3 with emotion tags) for Emma's lines, with character timestamps for exact lip sync.
- **Listening:** Chrome's speech recognition running **on the laptop** (offline, no Wi-Fi needed), a matcher with stemming and signal words, and turn-taking logic for pauses and fillers.
- **Off script:** a small language model (OpenAI) with the physician-checked case prompt answers anything the script doesn't cover, voiced live by ElevenLabs. Budget-capped and logged.
- **AMI, our anamnesis app:** SwiftUI on the iPad with Apple Pencil handwriting; Send posts the notes to the evaluation.
- **Evaluation:** rule-based scoring against the case file, plus a language model judge on a physician-written rubric, shown on a two-screen stage.

## Evaluation and benchmarking

Every number is reproducible with a script in the repository.
- **Fast enough to feel like a conversation:** median **0.62 s** from the end of the student's speech to Emma's voice, measured live.
- **Students don't follow scripts:** on 90 paraphrased or misheard lines the matcher picks the right reply **76%** of the time and a wrong one only **3%**; **0 of 20** off-script remarks trigger a scripted line; **25 of 25** turn-taking scenarios (thinking aloud, pauses, topic changes) handled right.
- **Beyond the script:** **37 of 38** off-script questions answered correctly, judged blind with the physician's rubric.
- **Can we trust the judge?** Our physician labelled 46 patient answers; the language model judge agrees on **43 of 46**.
- **A second patient holds up:** Mr. Miller (sceptic, chest pain) answered **49 of 51** questions correctly.

## Challenges we ran into

- Making a language model *not* say things: hidden facts leak and symptoms get invented unless every fact is gated.
- Body language a jury sees from three metres: a squint and a one-sided temple rub must be unmistakable without becoming theatre.
- Speech recognition on hackathon Wi-Fi: Chrome's cloud recogniser stalled for seconds mid-sentence, so we moved it onto the laptop.
- Pauses: a student who breathes mid-sentence must not get an answer to half a question.
- Merging animation, voice and a pitch script at 4 am.

## Accomplishments that we're proud of

- A patient who reacts to *what the student does*: dim the light and her face relaxes; ignore her fear and she asks again.
- The same avatar as a flat, robotic patient and as Emma: the difference is obvious in seconds.
- Scoring the handwritten notes, not only the conversation, so "asked but never written down" becomes visible.
- Medical content a physician would sign: ICHD-3 criteria, US MEC 2024 (migraine with aura rules out the combined pill), red flags, and a scored empathy moment (NURSE).
- Honest numbers: a benchmark for every claim, with physician-labelled test sets.

## What we learned

- It's not only *what* is said: ten seconds of a surgeon's tone of voice predicted who had been sued (Ambady et al., 2002). A training patient has to *show*, not only tell.
- Speech recognition on the device beats the cloud when the Wi-Fi is bad.
- A physician on the team turns "looks plausible" into "is correct".

## What's next for VIP

- A case editor for teachers: a new patient is one file, a new personality a handful of traits.
- More cases where looking matters: chest pain, stroke mimics, the patient who downplays everything.
- A clinician realism study and learning curves across real practice sessions.

---

**Built with (tags):** `three.js` · `talkinghead` · `javascript` · `python` · `elevenlabs` · `openai` · `web-speech-api` · `swift` · `swiftui` · `apple-pencil` · `toml` · `html5` · `css3`

**Try it out:** GitHub repo: https://github.com/Schleglti/hackatum-avelios-vip (must be public or shared with the judges)
