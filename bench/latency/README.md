# Latency benchmark (Avelios hard part 1: "every stage adds delay, a long pause breaks the illusion")

**Definition** (gichbe, `frontend/demo_metrics.mjs`): end of the student's speech (microphone level) → start of Emma's voice,
per reply; system part = latency minus pauses Emma acts on purpose. **Targets** (`docs/benchmark.md`): median ≤ 0.9 s,
90th percentile ≤ 2.0 s, no reply > 3 s; stage line 1.2 s.

## Protocol (about 10 minutes, on the demo laptop, after the 23:00 merge)
1. `cd frontend && python3 -m http.server 18380`, open `http://127.0.0.1:18380/patient_sit.html` in **Google Chrome**.
2. Room and setup as on stage (same microphone or headset, same speakers).
3. **▶ Start demo**, **🎤 Mic: ON**, speak the demo script (`pitch/script.md` section 2) at normal pace.
4. At the end click **⬇ session.json (reply times)** and save it here as `run1.json`.
5. Repeat twice (`run2.json`, `run3.json`): 3 runs, about 30 replies.
6. `python3 scripts/latency_report.py --stage bench/latency/run3.json bench/latency/run1.json bench/latency/run2.json bench/latency/run3.json`
   writes `report.md` and copies one run to `web/hud/data/session.json`: the patient screen then shows the **measured** median
   instead of the sample value.
7. Commit the runs and the report; put the median into the README and Devpost only if it is from these runs.
