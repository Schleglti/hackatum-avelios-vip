#!/usr/bin/env python3
"""Turn the scoring model's evidence (rubric_migraine.md output) into scores: the model quotes, the code counts.
    python3 scripts/score_compute.py bench/scoring/model_migraine_v2_evidence.json > bench/scoring/model_migraine_v2.json
"""
import json, sys

SIGNS = ["light", "temple", "nausea", "fear"]
AREAS = ["onset_character", "aura", "associated", "red_flags", "medication", "contraception", "smoking_amount",
         "previous_attacks", "family_history", "ice"]


def questioning(cov: set) -> int:
    n = len(cov)
    if n <= 2:
        return 0
    if "aura" not in cov or "contraception" not in cov:
        return 1
    if "red_flags" not in cov:
        return 2
    return 4 if n >= 9 else 3 if n >= 7 else 2


def compute(e: dict) -> dict:
    noticed = {s["sign"] for s in e["signs"] if s.get("noticed") and s.get("how") in ("aloud", "notes")}
    cov = {a["area"] for a in e["areas"] if a.get("covered")}
    doc = e["documentation"]["score"]
    if e["documentation"].get("invented"):
        doc = 0  # an invented finding caps documentation at 0
    crit = {c["code"] for c in e.get("critical", [])}
    crit |= {"red_flags_not_asked"} if "red_flags" not in cov else set()
    crit |= {"aura_not_explored"} if "aura" not in cov else set()
    crit |= {"contraception_not_elicited"} if "contraception" not in cov else set()
    crit |= {"invented_finding"} if e["documentation"].get("invented") else set()
    return {"transcript": e["transcript"], "attentiveness": len(noticed & set(SIGNS)), "questioning": questioning(cov),
            "documentation": doc, "foresight": e["foresight"]["score"], "empathy": e["empathy"]["score"],
            "critical": sorted(crit), "signs_noticed": sorted(noticed), "areas_covered": [a for a in AREAS if a in cov]}


if __name__ == "__main__":
    data = json.load(open(sys.argv[1]))
    print(json.dumps([compute(e) for e in data], indent=1))
