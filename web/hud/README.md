# Video overlays (HUD)

Static pages for the submission video, sized for 1920x1080. Serve `web/` (`python3 -m http.server` in `web/`) and open
`http://localhost:8000/hud/<page>`, or add them as a browser source in OBS.

| Page | Shows | Reads (written by) |
|---|---|---|
| `stage.html?app=<avatar app url>` | **The pitch screen**: patient as the base, overlays by key (1 reveal + cold open, 2 why banner, 3 live + ticker, 4 evaluation split screen, → / PageDown next criterion, 5 tech + close, Esc hide, 0 reset). `?notes=<iPad app url>` shows the real app on the left; `?show=4&beat=2&still=1` previews | `data/session.json` (timeline, #14), `data/anamnesis_result.json` (note + status per field, #6 / #20), `data/walkthrough.json` (one beat per Oberarzt question, #6 student, #5 patient), `data/state.json` |
| `banner.html?shot=E1` | Band at the top naming the function shown in this shot (texts per shot in `data/banners.json`, edit freely) | `data/banners.json` |
| `ticker.html` | Live corner badge (bottom right): question number, consistency ✓, invented / contradicted counts, persona (transparent background) | `data/state.json` (fact gating server #14 / live monitor #5), polled every 0.5 s |
| `scorecard.html` | Four big benchmark tiles + judge agreement with the physician | `data/results.json` (benchmark runner #5) |
| `report.html?case=miller` / `?case=migraine` | Report card: asked, noticed, not noticed, mis-prioritised, invented; replay time or thumbnail | `data/feedback_<case>.json` (presentation check #7) |

The files in `data/` are **sample data** (marked `SAMPLE DATA` / `sample_data`); replace them with real outputs before recording.
Colours: teal = ok, magenta = missed / flagged, gold = prioritisation.
