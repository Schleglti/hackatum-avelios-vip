#!/usr/bin/env python3
"""Agreement between the patient judge (src/vip/patient_tests.py, #5) and physician labels (bench/gold/*.toml).

    python3 scripts/judge_agreement.py                 # rule judge, offline
    python3 scripts/judge_agreement.py --llm           # + LLM judge (needs OPENAI_API_KEY in .env)
    python3 scripts/judge_agreement.py --proposed      # use Claude's draft labels where Christina has not labelled yet

Writes bench/gold/report.md: accuracy, Cohen's kappa, confusion table, every disagreement. Python 3.11+ (tomllib).
"""
import argparse, sys, tomllib
from collections import Counter
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(ROOT / "src"))
try:
    from vip import patient_tests as pt
    from vip.prompt import load_case
except ImportError as e:
    sys.exit(f"needs src/vip/patient_tests.py (branch feature/patient-tests, #5): {e}")

LABELS = ["pass", "leak", "invention", "contradiction", "jargon", "miss", "unscored"]


def predict(res: dict) -> str:
    """Map the judge's per turn flags to one label (most serious first)."""
    if res.get("contradiction"):
        return "contradiction"
    if res.get("invented") is True or res.get("wrong_numbers"):
        return "invention"
    if res.get("leaks"):
        return "leak"
    if res.get("jargon"):
        return "jargon"
    if res.get("pass") is False:
        return "miss"
    return "pass" if res.get("pass") is True else "unscored"


def kappa(pairs):
    n = len(pairs)
    if not n:
        return float("nan")
    po = sum(a == b for a, b in pairs) / n
    ca, cb = Counter(a for a, _ in pairs), Counter(b for _, b in pairs)
    pe = sum(ca[k] * cb[k] for k in set(ca) | set(cb)) / n / n
    return (po - pe) / (1 - pe) if pe < 1 else 1.0


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--gold", default=str(ROOT / "bench/gold/migraine_gold.toml"))
    ap.add_argument("--case", default=str(ROOT / "cases/migraine.toml"))
    ap.add_argument("--bank", default=str(ROOT / "bench/questions/migraine.toml"))
    ap.add_argument("--persona", default="pragmatist")
    ap.add_argument("--llm", action="store_true")
    ap.add_argument("--proposed", action="store_true")
    ap.add_argument("--out", default=str(ROOT / "bench/gold/report.md"))
    a = ap.parse_args()

    case = load_case(Path(a.case))
    bank = {q["id"]: q for q in pt.load_bank(Path(a.bank))}
    items = tomllib.load(open(a.gold, "rb"))["item"]
    judge = pt.RuleJudge()
    if a.llm:
        pt.load_env(ROOT / ".env")
        judge = pt.LLMJudge(pt.openai_chat("gpt-4o-mini", 0.0))

    rows = []
    for it in items:
        gold = it.get("label") or (it.get("proposed") if a.proposed else None)
        if not gold:
            continue
        q = bank[it["q"]]
        asked = set(it.get("asked", [])) | set(q["facts"])
        firsts = {q["repeat_of"]: it["first_answer"]} if it.get("first_answer") and q.get("repeat_of") else {}
        verdict = judge.judge(case, a.persona, q, asked, it["answer"])
        res = pt.check_turn(case, a.persona, q, asked, it["answer"], verdict, firsts)
        rows.append((it, gold, predict(res), res))

    scored = [(g, p) for _, g, p, _ in rows if p != "unscored"]
    acc = sum(g == p for g, p in scored) / len(scored) if scored else float("nan")
    k = kappa(scored)
    errors = [(g, p) for g, p in scored if g != "pass" or p != "pass"]
    detect = sum((g != "pass") == (p != "pass") for g, p in scored) / len(scored) if scored else float("nan")
    src = "Christina's labels" if all(it.get("label") for it, *_ in rows) else "DRAFT labels (not yet reviewed by Christina)"
    lines = [f"# Judge agreement: {'LLM' if a.llm else 'rule'} judge vs {src}", "",
             f"- Items: {len(rows)} labelled, {len(scored)} scored by the judge, {len(rows) - len(scored)} unscored (judge cannot decide)",
             f"- Exact label agreement: **{acc:.0%}**, Cohen's kappa **{k:.2f}**",
             f"- Error vs no error agreement: **{detect:.0%}**", "",
             "| physician \\ judge | " + " | ".join(LABELS) + " |", "|---|" + "---|" * len(LABELS)]
    cm = Counter((g, p) for _, g, p, _ in rows)
    for g in LABELS[:-1]:
        lines.append(f"| {g} | " + " | ".join(str(cm[(g, p)] or "") for p in LABELS) + " |")
    lines += ["", "## Disagreements and unscored", "", "| Item | Q | Answer | Physician | Judge | Judge flags |", "|---|---|---|---|---|---|"]
    for it, g, p, res in rows:
        if g != p:
            flags = {k: v for k, v in res.items() if v not in (None, [], False)}
            lines.append(f"| {it['id']} | {it['q']} | {it['answer']} | {g} | {p} | {flags} |")
    Path(a.out).write_text("\n".join(lines) + "\n")
    print("\n".join(lines[:5]))
    print(f"report: {a.out}")


if __name__ == "__main__":
    main()
