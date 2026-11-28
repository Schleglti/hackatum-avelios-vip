# Anamnesis data format (iPad app -> evaluation)

The iPad app writes one JSON file per session when the student taps **Submit**, next to the demo engine's log:
`logs/<session>_anamnesis.json`. Field names match `field` in `[[anamnesis]]` of the case file.

```json
{
  "session": "2026-11-28T16-05-12",
  "case": "migraine",
  "submitted_at": "2026-11-28T16:07:40",
  "fields": {
    "chief_complaint": "Left sided throbbing headache since this morning",
    "pain_side": "Left",
    "aura": "",
    "pain_score": "",
    "accompanying_symptoms": "Light sensitivity, nausea, vomited once",
    "migraine_history": "",
    "medication": "Ibuprofen",
    "contraception": "Combined pill",
    "allergies": "",
    "smoking": "5/day",
    "alcohol_work_living": "",
    "family_history": "Grandmother stroke",
    "red_flags": "",
    "ice": "Afraid it was a stroke",
    "assessment": "Migraine with aura, stroke risk with pill and smoking"
  }
}
```

Rules:
- Empty string = not documented. Free text is fine; matching is by keywords (`match` in the case file) for the demo.
- One form per session; the app may save drafts, only the submitted version counts.
- The form shows the sections in the order of `[[anamnesis]]` (chief complaint, present illness, past history, medication, allergies, social, family, red flags, ICE, assessment).
- Optional: per field the time it was last edited (for "documented during vs after the conversation").
