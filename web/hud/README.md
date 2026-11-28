# Video overlays (HUD)

Static pages for the submission video, sized for 1920x1080. Serve `web/` (`python3 -m http.server` in `web/`) and open
`http://localhost:8000/hud/<page>`, or add them as a browser source in OBS.

| Page | Shows | Reads (written by) |
|---|---|---|
| `ticker.html` | Live corner badge: question number, consistency ✓, invented / contradicted counts, persona (transparent background) | `data/state.json` (fact gating server #14 / live monitor #5), polled every 0.5 s |
| `scorecard.html` | Four big benchmark tiles + judge agreement with the physician | `data/results.json` (benchmark runner #5) |
| `report.html?case=miller` / `?case=migraine` | Report card after the talk, ✓ rows first then misses: asked, not asked, repeated, noticed, not noticed, empathy, missed emotion, communication, closing, mis-prioritised, invented; replay time or thumbnail | `data/feedback_<case>.json`: `uv run python -m vip.feedback logs/<session>.jsonl --out web/hud/data/feedback_<case>.json` (#6; `--fake` offline), presentation check #7 merged in via `--presentation` |

The files in `data/` are **sample data** (marked `SAMPLE DATA` / `sample_data`); replace them with real outputs before recording.
Colours: teal = ok, magenta = missed / flagged, gold = prioritisation.
