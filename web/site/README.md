# Website

The product: one page with the practice flow (Case → Interview → Evaluating → Your evaluation), served by
`scripts/stage_server.py` at http://localhost:8000/web/site/index.html.

- **Case:** pick a patient; a 4-digit session code pairs the iPad (AMI) with this page.
- **Interview:** Emma in her own frame (`frontend/patient_sit.html`), full screen on request.
- **Evaluating:** the submitted page from the iPad is scanned part by part.
- **Your evaluation:** score, progress across sessions, the five parts, feedback per part, the notes page.

`site.js` polls `web/hud/data/` for the iPad's check-in and the submission. The server's mode decides how Emma runs:
`--live` (talk to her, `./run/product.sh`) or `--demo` (presenter keys and a prepared evaluation, `./run/test.sh`).
