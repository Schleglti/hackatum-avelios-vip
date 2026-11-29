# Run

| Script | What it opens |
|---|---|
| `test.sh` | The scripted demo in the browser (arrow keys, prepared evaluation) |
| `product.sh` | The live product in the browser: talk to Emma, notes from the iPad |

Each frees port 8000, starts `scripts/stage_server.py` and opens the window once the server answers (`_serve.sh`).

The pitch deck (mock-up presentation around the product, `pitch.sh`, `record.sh`, `web/present/`, `tools/pitch-app/`) stays on branch `feature/app-presentation`.
