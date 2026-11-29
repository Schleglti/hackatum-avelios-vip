# Run

| Script | What it opens |
|---|---|
| `test.sh` | The scripted demo in the browser (arrow keys, prepared evaluation) |
| `product.sh` | The live product in the browser: talk to Emma, notes from the iPad |
| `pitch.sh` | The pitch deck in the AMI Pitch app (builds it on first run) |
| `record.sh` | The pitch playing by itself for a screen recording (AMI Pitch app at `?rec=1`) |

Each frees port 8000, starts `scripts/stage_server.py` and opens the window once the server answers (`_serve.sh`).

