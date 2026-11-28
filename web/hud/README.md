# Video overlays (HUD)

Static pages for the submission video, sized for 1920x1080. Serve `web/` (`python3 -m http.server` in `web/`) and open
`http://localhost:8000/hud/<page>`, or add them as a browser source in OBS.

| Page | Shows | Reads (written by) |
|---|---|---|
| `banner.html?shot=E1` | Band at the top naming the function shown in this shot (texts per shot in `data/banners.json`, edit freely) | `data/banners.json` |
| `ticker.html` | Live corner badge (bottom right): question number, consistency ✓, invented / contradicted counts, persona (transparent background) | `data/state.json` (fact gating server #14 / live monitor #5), polled every 0.5 s |
| `scorecard.html` | Four big benchmark tiles + judge agreement with the physician | `data/results.json` (benchmark runner #5) |
| `report.html?case=miller` / `?case=migraine` | Report card: asked, noticed, not noticed, mis-prioritised, invented; replay time or thumbnail | `data/feedback_<case>.json` (presentation check #7) |

The files in `data/` are **sample data** (marked `SAMPLE DATA` / `sample_data`); replace them with real outputs before recording.
Colours: teal = ok, magenta = missed / flagged, gold = prioritisation.
