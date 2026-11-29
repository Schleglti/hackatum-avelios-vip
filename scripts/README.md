# Scripts

| Script | What it does |
|---|---|
| `stage_server.py` | The server behind everything: serves `web/`, pairs the iPad, receives notes (`/api/anamnesis`), scores them, drives the pitch remote. Standard library only. `--live` (default) or `--demo` |
| `judge_agreement.py` | Rule-based patient judge vs physician labels (`bench/gold/`) |
| `llm_judge_agreement.py` | Language-model patient judge vs physician labels |
| `latency_report.py` | Latency report from live runs (`bench/latency/run*.json`) |
| `score_compute.py` | Turns the scoring model's quoted evidence into scores: the model quotes, the code counts |
| `bench_matching.mjs` | Matcher on paraphrased and misheard student lines (`--frontend frontend`) |
| `bench_turntaking.mjs` | Turn-taking scenarios for the matcher (`--frontend frontend`) |
