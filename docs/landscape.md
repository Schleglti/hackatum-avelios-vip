# Landscape: existing virtual patient software and where our USP is

Research 28 Nov 2026. Feature claims come mostly from vendor pages and vendor comparison blogs; tech stacks are rarely public and marked as such.

## 1. What exists

| Type | Examples | What they do | Tech (where known) |
|---|---|---|---|
| **AI OSCE practice apps** (fast growing, cheap) | TalkOSCE, rehearseMD, Praxora, Klinico, OslerAI, Diagnosica, Geeky Medics, Quesmed | Voice or text conversation with an AI patient, checklist / examiner grading within seconds, large case libraries (79 to 136 cases), free tiers, about $3 to $30 per month | LLM + speech in/out, rubric grading by LLM; Diagnosica uses a video patient. Stacks not public |
| **Scenario simulators** | Body Interact, Oxford Medical Simulation (VR), CASUS (Munich, linear cases) | Full clinical scenarios with treatment decisions; Body Interact has a physiological engine where decisions change the patient, recently added AI driven conversation; OMS free speech only in some scenario sets | Screen or VR (game engine), scripted physiology |
| **Conversation / soft skill platforms** | Virti | AI virtual humans by voice or text, sessions scored on empathy, clarity, confidence | Virtual humans + LLM, not public |
| **Research prototypes (2025 to 2026)** | MedSimAI, ECOSBot (nephrology OSCE), ophthalmology LLM digital patient (npj Digit Med), Unreal MetaHuman voice avatar (PBL study), social robot VP with AI feedback (JMIR Med Educ), French controllable VP with LLM as judge | LLM patient + automated feedback; some with avatars; evidence: comparable OSCE gains to human SPs, higher checklist completion, better OSCE scores with AI feedback | GPT-4o class models, Unreal Engine 5 / MetaHuman, robots |
| **Pain expression research** | Robotic and virtual pain faces (Sci Rep 2022, care robots 2024) | Pain faces synthesized for training perception of pain | Facial synthesis from action units, **not combined with conversation** |

## 2. What is commodity (the bar, not the USP)
- Talking to an AI patient by voice
- Checklist coverage ("you asked 14 of 20 items") and rubric grading
- Case libraries, cheap subscriptions

Avelios' jury has likely seen this. A voice patient + checklist alone will not stand out.

## 3. Gaps we found
- **Clinical reasoning beyond coverage:** a 2026 JMIR Med Educ paper states there is no straightforward approach yet to identify students' clinical reasoning in GenAI history taking. Tools grade what was *asked*, not how the student *prioritised* it.
- **Nonverbal signs with clinical meaning in a conversational patient:** pain face research and conversational AI patients exist separately; avatars in AI patients show generic emotion, and the 2022 Sci Rep work notes most simulators cannot display facial expressions at all.
- **Patients with more than one condition:** case libraries are organised by single diagnosis.

## 4. Our USP, ranked by strength and feasibility in 24 h

**Team decision (28 Nov): USP = 1 + 2 combined.** We evaluate the whole chain from what the patient *says* and *shows* to what the student *reports*: failed to ask, failed to notice, failed to prioritise, invented.

| Rank | USP | Strength | Feasibility | Why |
|---|---|---|---|---|
| 1 | **Conversation → case presentation (Arztvorstellung): failed to ask vs failed to prioritise vs invented** | Strong, no product found doing this | High: text pipeline on transcript + case file | Clinical reasoning gap named in the literature; robust in a live demo |
| 2 | **Clinically meaningful nonverbal signs from a changing clinical state, logged, and scored whether the student reacts** (adds "failed to notice") | Strong, visually impressive | Medium: depends on avatar; fallback without lip sync | Pain face research exists, never combined with conversation and measurement |
| 3 | **Multimorbid cases with attribution check** | Medium alone, strong combined with USP 1 | High: content (Christina) | Competitors could add cases, but not the attribution check |
| + | **Proof the patient behaves** (leak, consistency, invention tests) | Medium | High | Avelios named evaluation as a hard part; most apps show one demo run |

## 5. Angle for Avelios specifically
Avelios builds a hospital operating system and explicitly welcomes "patient history extraction". Our case presentation check produces a **structured history** of what the student elicited, the same structure a hospital system ingests. Line for the demo: *the student practises exactly the handover your system receives.*

## Sources
- AI OSCE apps: https://talkosce.co.uk/ · https://www.rehearsemd.com/pricing · https://www.praxora.org/ · https://www.klinico.co/ · https://www.oslerai.ca/ · https://diagnosica.com/blog/best-ai-tools-for-osce
- Simulators: https://bodyinteract.com/ · https://www.trainio.ai/blog/best-virtual-patient-simulation-software · https://www.scenarioiq.ai/blog/best-virtual-patient-simulation-software-2026/ · https://gitnux.org/best/virtual-patient-simulation-software/
- Research: https://arxiv.org/pdf/2503.05793 (MedSimAI) · https://academic.oup.com/ckj/article-pdf/18/10/sfaf308/64518889/sfaf308.pdf (ECOSBot) · https://www.nature.com/articles/s41746-025-01841-6 · https://link.springer.com/article/10.1007/s10758-025-09929-4 · https://mededu.jmir.org/2026/1/e90368 · https://arxiv.org/pdf/2606.28526 · https://arxiv.org/html/2511.14783 · https://mededu.jmir.org/2026/1/e84347/XML · https://link.springer.com/article/10.1186/s12909-026-09511-1
- Pain faces: https://www.nature.com/articles/s41598-022-08115-1 · https://pubmed.ncbi.nlm.nih.gov/39391748
