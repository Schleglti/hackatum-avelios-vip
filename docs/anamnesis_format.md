# Anamnesis data format (iPad app -> evaluation)

When the student taps **Send**, the iPad app POSTs the notes to the stage server on the demo laptop:

```
python3 scripts/stage_server.py          # prints the address for the iPad, e.g. POST http://192.168.1.23:8000/api/anamnesis
```

`POST /api/anamnesis` with `Content-Type: application/json`, body as below, plus optional `"image": "data:image/png;base64,..."`
(the handwritten page as the student sees it; the stage shows exactly this image). The server answers `{"ok": true, "received_at": ...}`,
stores the body as `logs/<session>_anamnesis.json` and the image as `web/hud/data/app_submitted.png`, and the stage (key 4)
switches from "Waiting for your notes" to "Received", scans the page and reveals the score. `POST /api/reset` clears it (stage key 0).
CORS is open, so a web app on the iPad can call it directly. Field names match `field` in `[[anamnesis]]` of the case file.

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
