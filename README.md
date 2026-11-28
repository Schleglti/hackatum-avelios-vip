# VIP: Virtual Interview Patient · hackaTUM 2026 · Avelios challenge

A virtual patient medical students can talk to: voice, personality, a consistent medical story revealed only when asked, visible clinical signs, and feedback on the conversation and the case presentation.

| File | What |
|---|---|
| [docs/brief.md](docs/brief.md) | The Avelios challenge: must haves, judging, constraints |
| [docs/plan.md](docs/plan.md) | **Our plan**: stack, three differentiators, scope, risks |
| [docs/evaluation.md](docs/evaluation.md) | How we score the student and test the patient |
| [docs/landscape.md](docs/landscape.md) | Existing software, gaps, our USP |
| [docs/timeline.md](docs/timeline.md) | **Timeline**: milestones, recordings, who does what when |
| [docs/storyboard.md](docs/storyboard.md) | **Submission video storyboard** (3:00, the only submission) |
| [docs/benchmark.md](docs/benchmark.md) | **Benchmarks**: patient behaves (A) and feedback measures the student (B) |
| [docs/references.md](docs/references.md) | **References**, each checked, with verification status |
| [cases/review/miller.md](cases/review/miller.md) | **Review sheet** case 1: Mr. Miller, ACS + diabetes + smoking |
| [cases/review/migraine.md](cases/review/migraine.md) | **Review sheet** case 2: Emma Clarke, migraine with aura + combined pill + smoking |
| `cases/*.toml` | Case files, source of truth (edit these, then `uv run python -m vip.review cases/*.toml --out cases/review/`) |

## Research basis (full list with verification status: [docs/references.md](docs/references.md))

**Why history taking:** in outpatient studies the history alone led to the final diagnosis in about 76 to 83% of patients
(Hampton et al., *BMJ* 1975 [H1]: 66 of 80; Peterson et al., *West J Med* 1992 [H2]: 61 of 80).

**Why timing and age matter (latency):**
- In casual conversation, the gap between turns is very short, **of the order of 200 ms** (Levinson & Torreira, *Front Psychol* 2015 [T2]),
  and this holds across languages: in 10 languages, mean gaps varied only within about 250 ms of the cross-language mean
  (Stivers et al., *PNAS* 2009 [T1]).
- Older people speak more slowly and pause more, with more filled and unfilled pauses. A Toronto study of 125 healthy adults
  (Wei et al., *Aging Neuropsychol Cogn* 2024 [T3]) confirms this, though without usable norm values for a patient simulation.
- Add pain and breathlessness, and a 65 year old with acute coronary syndrome plausibly answers more slowly than in casual conversation.
  We therefore set a speaking speed and a target response gap per persona (`[personas.*.timing]` in the case files) instead of
  aiming for minimal latency everywhere.

**Why a pain face from action units:** the Prkachin and Solomon Pain Intensity (PSPI) combines brow lowering (AU4), orbital
tightening (AU6/7), levator contraction (AU9/10) and eye closure (AU43) (Prkachin & Solomon, *Pain* 2008 [P1]). Our pain face
uses exactly these units.

**Gap we address:** a 2026 paper notes there is no straightforward approach yet to identify students' clinical reasoning in
GenAI history taking ([V6]); existing tools grade what was asked, not what was noticed and prioritised.

Team board: https://github.com/users/Schleglti/projects/1

Secrets (ElevenLabs, OpenAI keys) go in `.env`, never in git.

## Fact gating server (custom LLM for the ElevenLabs agent, #14)
Per student turn: router (small model, structured output) labels asked fact IDs, topics and flags → deterministic state
(`vip.gating`) → turn prompt with only the eligible facts plus memory → generator streams back. Router slower than
600 ms or failing → the full prompt (`vip.prompt`, same as `prompts/`). Log per session: `logs/<session>.jsonl`.

```
cp .env.example .env                                        # fill in the keys
uv run --env-file .env python -m vip.server --port 8000     # or: uv run python -m vip.server --fake (offline)
cloudflared tunnel --url http://localhost:8000              # public HTTPS (or: ngrok http 8000)
uv run pytest                                               # offline tests
uv run python -m vip.replay                                 # scripted run, 4 personas, median router time (--live: real LLM)
```
ElevenLabs agent → LLM → Custom LLM: server URL `https://<tunnel>/<case>/<persona>/v1` (e.g. `/miller/downplayer/v1`,
`/migraine/exhausted/v1`), API key = `VIP_SERVER_KEY`. Pass `conversation_id` in the custom LLM extra body to keep
parallel conversations apart. Benchmark: `vip.server.Session("miller", "downplayer").respond(history)` returns the gated reply.
