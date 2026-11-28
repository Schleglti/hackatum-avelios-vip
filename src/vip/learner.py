"""Learner model per student (no login; the student is a name sent with the notes): what the student has mastered, what keeps slipping, what to practise next.

Simple and transparent on purpose (no machine learning model to train, works from session 1):
  skill mastery   running average of each criterion (exponential, recent sessions weigh more: alpha 0.4)
  field memory    per anamnesis field: times missed and the current streak of sessions it was documented;
                  a field is mastered after MASTERED_AFTER documented sessions in a row (spaced repetition light:
                  a missed field comes back as a focus until it sticks)
  next session    focus = up to 3 not mastered fields (critical first, then most often missed) + the weakest skill;
                  patient = repeat the current case until mean mastery reaches the unlock score, then the unlocked
                  patient played least
State lives in the student's history file (logs/progress_<student>.json, key "learner"); src/vip/scoring.py calls update().
"""
from __future__ import annotations

ALPHA = 0.4
MASTERED_AFTER = 3
LABELS = {"look": "Attentiveness", "ask": "Questioning", "write": "Documentation", "ahead": "Foresight", "fear": "Empathy"}
GOALS = {
    "look": "Watch the face and body: name what you see, or act on it.",
    "ask": "Go through the history systematically: present illness, medication, social, family, red flags.",
    "write": "Write down what you hear while you hear it.",
    "ahead": "Connect the findings and tell the patient what they mean for them.",
    "fear": "When the patient is afraid, name the fear before you move on.",
}


def update(state: dict | None, result: dict, progression: dict) -> tuple[dict, dict]:
    s = state or {"sessions": 0, "mastery": {}, "fields": {}, "played": {}}
    s["sessions"] += 1
    for c in result["student"]:
        v, m = c["now"], s["mastery"].get(c["key"])
        if v is not None:
            s["mastery"][c["key"]] = round(v if m is None else m + ALPHA * (v - m), 1)
    for f in result["fields"]:
        if f["field"] == "assessment":
            continue
        e = s["fields"].setdefault(f["field"], {"label": f["label"], "critical": f["critical"], "missed": 0, "streak": 0})
        if f["status"] == "documented":
            e["streak"] += 1
        else:
            e["missed"] += 1
            e["streak"] = 0
        e["last"] = f["status"]
    key = f"{result['case']}/{result['persona']}"
    s["played"][key] = s["played"].get(key, 0) + 1

    mastered = [e["label"] for e in s["fields"].values() if e["streak"] >= MASTERED_AFTER]
    practise = sorted((e for e in s["fields"].values() if e["streak"] < MASTERED_AFTER and e["missed"]),
                      key=lambda e: (not e["critical"], -e["missed"], e["streak"]))
    m = s["mastery"]
    readiness = round(sum(m.values()) / len(m)) if m else None
    weak = min(m, key=m.get) if m else None

    by_name = {n["name"]: n for n in progression.get("next", [])}
    unlocked = [by_name[n] for n in result.get("unlocked", []) if n in by_name]
    at = progression.get("unlock_at", 80)
    if unlocked and readiness is not None and readiness >= at:
        n = min(unlocked, key=lambda n: s["played"].get(f"{n['case']}/{n['persona']}", 0))
        nxt = {"patient": n["name"], "case": n["case"], "persona": n["persona"],
               "why": f"Your mastery is {readiness}, at or above {at}: time for a new patient."}
    else:
        nxt = {"patient": "same patient again", "case": result["case"], "persona": result["persona"],
               "why": f"Your mastery is {readiness}; the next patient opens at {at}." if readiness is not None else "First session."}

    plan = {
        "sessions": s["sessions"],
        "mastery": {LABELS.get(k, k): round(v) for k, v in m.items()},
        "readiness": readiness,
        "weakest": None if weak is None else {"skill": LABELS.get(weak, weak), "mastery": round(m[weak]),
                                               "goal": GOALS.get(weak) if m[weak] < at else None},
        "focus": [{"field": e["label"], "critical": e["critical"], "missed": e["missed"]} for e in practise[:3]],
        "mastered": mastered,
        "next_session": nxt,
    }
    return s, plan
