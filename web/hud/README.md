# Video overlays (HUD)

Static pages for the submission video, sized for 1920x1080. Serve `web/` (`python3 -m http.server` in `web/`) and open
`http://localhost:8000/hud/<page>`, or add them as a browser source in OBS.

| Page | Shows | Reads (written by) |
|---|---|---|
| `stage.html?app=<avatar app url>` | **The pitch screen**: patient as the base, overlays by key (1 reveal + cold open, 2 why banner, 3 live + ticker, 4 evaluation (screen 1 you: app + score + curve; → / PageDown next criterion; after "Overall?" screen 2 the patient), 5 tech + close, Esc hide, 0 reset). `?notes=<app url>` or `data/app_screenshot.png` shows the anamnesis app on the left; `?show=4&beat=2&still=1` previews | `data/session.json` (timeline, #14), `data/anamnesis_result.json` (status per field; the stage shows 3 written, 3 missing, the rest as counts; #6 / #20), `data/walkthrough.json` (student and patient lines in speaking order, #6 / #5), `data/state.json` |
| `../site/` | **The website**: tabs Patient (live avatar, `?app=<avatar app url>`, default `frontend/patient_sit.html`), Your history (screen 1), The patient model (screen 2). Same data and look as `stage.html`, as a normal page; switches to Your history when the iPad sends | same files as `stage.html`, `data/anamnesis_submitted.json` |
| `banner.html?shot=E1` | Band at the top naming the function shown in this shot (texts per shot in `data/banners.json`, edit freely) | `data/banners.json` |
| `ticker.html` | Live corner badge (bottom right): question number, consistency ✓, invented / contradicted counts, persona (transparent background) | `data/state.json` (fact gating server #14 / live monitor #5), polled every 0.5 s |
| `scorecard.html` | Four big benchmark tiles + judge agreement with the physician | `data/results.json` (benchmark runner #5) |
| `report.html?case=miller` / `?case=migraine` | Report card after the talk, ✓ rows first then misses: asked, not asked, repeated, noticed, not noticed, empathy, missed emotion, communication, closing, mis-prioritised, invented; replay time or thumbnail | `data/feedback_<case>.json`: `uv run python -m vip.feedback logs/<session>.jsonl --out web/hud/data/feedback_<case>.json` (#6; `--fake` offline), presentation check #7 merged in via `--presentation` |

The files in `data/` are **sample data** (marked `SAMPLE DATA` / `sample_data`); replace them with real outputs before recording.
Colours: teal = ok, magenta = missed / flagged, gold = prioritisation.
