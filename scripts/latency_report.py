#!/usr/bin/env python3
"""Latency benchmark (Avelios hard part 1) from live demo runs.

Each run: gichbe's live demo (frontend/patient_sit.html, Chrome + microphone) -> "⬇ session.json (reply times)".
Definition (frontend/demo_metrics.mjs): end of the student's speech (microphone level) -> start of Emma's voice, per turn;
system_s = latency minus pauses Emma acts on purpose (hesitation before "...The pill").

    python3 scripts/latency_report.py bench/latency/run1.json bench/latency/run2.json bench/latency/run3.json
    python3 scripts/latency_report.py --stage bench/latency/run3.json ...   # also copy that run to web/hud/data/session.json

Writes bench/latency/report.md. Targets (docs/benchmark.md): Emma median <= 0.9 s, 90th percentile <= 2.0 s, no turn > 3 s;
stage line 1.2 s.
"""
import json, shutil, sys
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
TARGET = {"median": 0.9, "p90": 2.0, "max": 3.0, "stage": 1.2}


def q(xs, p):
    s = sorted(xs)
    if not s:
        return None
    i = (len(s) - 1) * p
    lo, hi = int(i), min(int(i) + 1, len(s) - 1)
    return s[lo] + (s[hi] - s[lo]) * (i - lo)


def main():
    args = [a for a in sys.argv[1:] if a != "--stage"]
    stage = args[0] if "--stage" in sys.argv[1:] else None
    args = list(dict.fromkeys(args))  # the stage run may be listed again: count every run once
    runs = []
    for a in args:
        d = json.load(open(a))
        if d.get("sample_data"):
            sys.exit(f"{a} is sample data, not a live run")
        runs.append((Path(a).name, [t for t in d["turns"] if t.get("latency_s") is not None]))
    turns = [t for _, ts in runs for t in ts]
    lat = [t["latency_s"] for t in turns]
    sysl = [t.get("system_s", t["latency_s"]) for t in turns]
    acted = [t for t in turns if (t.get("acted_s") or 0) > 0]
    med, p90, mx = q(lat, .5), q(lat, .9), max(lat)
    ok = lambda v, lim: "✓" if v <= lim else "✗"
    L = ["# Latency benchmark (live demo)", "",
         f"{len(runs)} live runs, {len(turns)} replies. End of the student's speech → start of Emma's voice (`frontend/demo_metrics.mjs`).", "",
         "| Measure | Result | Target | |", "|---|---|---|---|",
         f"| **System delay, median** (the latency number) | **{q(sysl, .5):.2f} s** | ≤ {TARGET['median']} s | {ok(q(sysl, .5), TARGET['median'])} |",
         f"| System delay, 90th percentile | {q(sysl, .9):.2f} s | ≤ {TARGET['p90']} s | {ok(q(sysl, .9), TARGET['p90'])} |",
         f"| Response time incl. acted hesitation, median | {med:.2f} s | (realism, see below) | |",
         f"| Response time, 90th percentile | {p90:.2f} s | ≤ {TARGET['p90']} s | {ok(p90, TARGET['p90'])} |",
         f"| Response time, maximum | {mx:.2f} s | ≤ {TARGET['max']} s | {ok(mx, TARGET['max'])} |",
         f"| Replies under the stage line | {sum(x <= TARGET['stage'] for x in lat)} of {len(lat)} | ≤ {TARGET['stage']} s | |",
         f"| Replies with an acted pause | {len(acted)} | (designed hesitation, e.g. before \"...The pill\") | |", "",
         "## Per run", "", "| Run | Replies | Median | 90th pct | Max |", "|---|---|---|---|---|"]
    for name, ts in runs:
        x = [t["latency_s"] for t in ts]
        L.append(f"| {name} | {len(x)} | {q(x, .5):.2f} s | {q(x, .9):.2f} s | {max(x):.2f} s |")
    # hesitation acted on purpose: realism, reported apart from the system delay (Kendrick & Torreira 2015: gaps >= 700 ms
    # go more often with dispreferred answers such as reluctance or admissions)
    hes = {}
    for t in acted:
        hes.setdefault(t.get("line"), []).append(t["acted_s"])
    L += ["", "## Hesitation acted on purpose (realism, not delay)", "",
          "Reported apart from the system delay. Check: only on lines where the case makes her reluctant or relieved, about 0.3 to 1 s.", "",
          "| Line | Replies | Hesitation | In range 0.3 to 1.0 s |", "|---|---|---|---|"]
    for line, xs in sorted(hes.items(), key=lambda kv: str(kv[0])):
        L.append(f"| {line} | {len(xs)} | {sum(xs) / len(xs):.2f} s | {'✓' if all(0.3 <= x <= 1.0 for x in xs) else '✗'} |")
    L += ["", "## Slowest replies", "", "| Run | Turn | Latency | System | Acted | End of speech from |", "|---|---|---|---|---|---|"]
    for name, ts in runs:
        for t in ts:
            if t["latency_s"] > TARGET["stage"]:
                L.append(f"| {name} | {t.get('label')} | {t['latency_s']:.2f} s | {t.get('system_s', '')} | {t.get('acted_s', '')} | {t.get('end_of_speech', '')} |")
    out = ROOT / "bench/latency/report.md"
    out.parent.mkdir(parents=True, exist_ok=True)
    out.write_text("\n".join(L) + "\n")
    print("\n".join(L[4:12]))
    if stage:
        shutil.copy(stage, ROOT / "web/hud/data/session.json")
        print(f"stage: {stage} -> web/hud/data/session.json")


if __name__ == "__main__":
    main()
