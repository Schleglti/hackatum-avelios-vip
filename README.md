# VIP: Virtual Interview Patient · hackaTUM 2026 · Avelios challenge

A virtual patient medical students can talk to: voice, personality, a consistent medical story revealed only when asked, visible clinical signs, and feedback on the conversation and the case presentation.

| File | What |
|---|---|
| [docs/brief.md](docs/brief.md) | The Avelios challenge: must haves, judging, constraints |
| [docs/plan.md](docs/plan.md) | **Our plan**: stack, three differentiators, scope, risks |
| [docs/evaluation.md](docs/evaluation.md) | How we score the student and test the patient |
| [docs/landscape.md](docs/landscape.md) | Existing software, gaps, our USP |
| [docs/timeline.md](docs/timeline.md) | **Timeline**: milestones, recordings, who does what when |
| [docs/storyboard.md](docs/storyboard.md) | **Demo video storyboard** (3 to 5 min, snapshots) |
| [docs/benchmark.md](docs/benchmark.md) | **Benchmarks**: patient behaves (A) and feedback measures the student (B) |
| [cases/review/miller.md](cases/review/miller.md) | **Review sheet** case 1: Mr. Miller, ACS + diabetes + smoking |
| [cases/review/migraine.md](cases/review/migraine.md) | **Review sheet** case 2: Emma Clarke, migraine with aura + combined pill + smoking |
| `cases/*.toml` | Case files, source of truth (edit these, then `uv run python -m vip.review cases/*.toml --out cases/review/`) |

Team board: https://github.com/users/Schleglti/projects/1

Secrets (ElevenLabs, OpenAI keys) go in `.env`, never in git.
