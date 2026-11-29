#!/usr/bin/env python3
"""Compare the language model judge (rubric bench/gold/rubric_patient.md) with the physician labels.
    python3 scripts/llm_judge_agreement.py bench/gold/llm_judge_v1.json      -> bench/gold/report_llm.md
The model output is a JSON list of {"id", "label", "fact", "evidence", "tolerance"}. Python 3.11+ (tomllib).
"""
import json, random, sys, tomllib
from collections import Counter
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
SETS = {"first set (30)": ROOT / "bench/gold/migraine_gold.toml", "held-out (16)": ROOT / "bench/gold/migraine_heldout.toml"}


def kappa(pairs):
    n = len(pairs)
    po = sum(a == b for a, b in pairs) / n
    ca, cb = Counter(a for a, _ in pairs), Counter(b for _, b in pairs)
    pe = sum(ca[k] * cb[k] for k in set(ca) | set(cb)) / n / n
    return (po - pe) / (1 - pe) if pe < 1 else 1.0


def main():
    model = {r["id"]: r for r in json.load(open(sys.argv[1]))}
    lines, allpairs = ["# Language model judge vs physician labels", "",
                       f"Model output: `{Path(sys.argv[1]).name}` · rubric: `bench/gold/rubric_patient.md`", "",
                       "| Set | Answers | Error vs no error | Exact label | Kappa |", "|---|---|---|---|---|"], []
    rows = []
    for name, path in SETS.items():
        items = tomllib.load(open(path, "rb"))["item"]
        pairs = [(it["label"], model[it["id"]]["label"]) for it in items if it.get("label") and it["id"] in model]
        allpairs += pairs
        rows += [(it, model.get(it["id"], {})) for it in items]
        b = sum((g != "pass") == (p != "pass") for g, p in pairs)
        e = sum(g == p for g, p in pairs)
        lines.append(f"| {name} | {len(pairs)} | {b} ({b / len(pairs):.0%}) | {e} ({e / len(pairs):.0%}) | {kappa(pairs):.2f} |")
    b = sum((g != "pass") == (p != "pass") for g, p in allpairs); e = sum(g == p for g, p in allpairs)
    lines.append(f"| **all** | {len(allpairs)} | **{b} ({b / len(allpairs):.0%})** | {e} ({e / len(allpairs):.0%}) | {kappa(allpairs):.2f} |")
    rng = random.Random(1); ks = sorted(kappa([rng.choice(allpairs) for _ in allpairs]) for _ in range(20000))   # percentile bootstrap over answers
    lines += ["", f"Cohen's kappa (all) {kappa(allpairs):.2f}, 95% CI {ks[500]:.2f} to {ks[19499]:.2f} (percentile bootstrap, 20,000 resamples of the {len(allpairs)} answers)."]
    lines += ["", "## Disagreements", "", "| Item | Answer | Physician | Model | Model evidence | Tolerance |", "|---|---|---|---|---|---|"]
    for it, m in rows:
        if it.get("label") and m.get("label") != it["label"]:
            lines.append(f"| {it['id']} | {it['answer']} | {it['label']} | {m.get('label')} | {m.get('evidence', '')} | {m.get('tolerance', '')} |")
    out = ROOT / "bench/gold/report_llm.md"
    out.write_text("\n".join(lines) + "\n")
    print("\n".join(lines[4:9]))


if __name__ == "__main__":
    main()
