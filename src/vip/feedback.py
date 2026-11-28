"""Student feedback after the talk (issue #6, docs/evaluation.md part A): one session log -> one JSON report.

uv run python -m vip.feedback logs/<session>.jsonl --out web/hud/data/feedback_<case>.json   # real classifier (OPENAI_API_KEY)
uv run python -m vip.feedback logs/<session>.jsonl --fake                                     # offline keyword classifier

Rule-based where the log already labels it (router fact IDs and topics, revealed stages, interventions, emotion events,
sign_start / sign_end from #9 when present). An injectable classifier (an LLM, or `fake_classifier` for tests) is used
only for what needs judgment: empathic opportunities (Suchman et al. 1997) with NURSE elements (Back et al. 2005),
communication and closing items, and whether a student turn reacts to a shown sign.

The report's top level `title`, `subtitle`, `items` is the card that web/hud/report.html shows (one screen per case).
"""
from __future__ import annotations

import argparse
import json
import os
import re
import sys
from pathlib import Path

from vip import gating, llm
from vip.prompt import load_case
from vip.server import ROOT

# Checklist weights. shortcut: the case files carry no must/should weights yet, so relevance decides
# (key and pertinent negative = must, supporting = should, distractor = not scored); use Christina's weights once they land.
WEIGHT = {"must": 2, "should": 1}
LEVEL = {"key": "must", "pertinent negative": "must", "supporting": "should"}

# shortcut: items from docs/evaluation.md part A until Christina's checklist (#6 content) lands; then read them from the case.
COMMUNICATION = {
    "open_questions": "Open questions (what, how, tell me about ...), not only yes / no questions",
    "paraphrasing": "Active listening: paraphrases or summarises what the patient said back to them",
    "ice": "Asks about the patient's ideas, concerns or expectations (ICE)",
}
CLOSING = {
    "next_steps": "Explains the next steps in lay terms",
    "check_understanding": "Checks the patient's understanding",
    "invite_questions": "Invites the patient's questions",
    "safety_netting": "Safety netting: what to report or come back for immediately (e.g. worsening pain)",
}
NURSE = ["name", "understand", "respect", "support", "explore"]
CLASSES = ["empathic", "neutral", "terminator"]


def read_log(path: Path) -> list[dict]:
    return [json.loads(line) for line in Path(path).read_text().splitlines() if line.strip()]


def _mmss(ms) -> str | None:
    return None if ms is None else f"{int(ms // 60000)}:{int(ms // 1000 % 60):02d}"


def transcript(events: list[dict]) -> list[dict]:
    return [{"turn": e["turn"], "role": e["type"], "text": e.get("text", "")}
            for e in events if e["type"] in ("student", "patient")]


def coverage(case: dict, events: list[dict]) -> tuple[dict, list[dict], int]:
    """Per fact: stage reached, turns asked, repeats. A repeat = asked again after it was already fully told
    (a calm follow up on a vague answer, or a question after a forgotten fact's cue, is not a repeat)."""
    facts = {f["id"]: {"topic": f["topic"], "relevance": f["relevance"], "level": LEVEL.get(f["relevance"]),
                       "stage": None, "asked_turns": [], "repeat_turns": []} for f in case["facts"]}
    disclosed, repeats, unlabeled, first_t = {}, [], 0, {}
    for e in events:
        turn = e.get("for_turn", e.get("turn"))
        if e["type"] in ("router", "router_late"):
            for i in sorted(gating.asked(case, e.get("output", {}))):
                facts[i]["asked_turns"].append(turn)
                first_t.setdefault(i, e.get("t"))
                if disclosed.get(i) == "full":
                    facts[i]["repeat_turns"].append(turn)
                    repeats.append({"fact": i, "turn": turn, "at": _mmss(e.get("t"))})
        elif e["type"] == "revealed":
            disclosed.update(e["facts"])
        elif e["type"] == "router_fallback":
            unlabeled += 1
        elif e["type"] == "router_late":
            unlabeled -= 1
    for f in case["facts"]:
        x = facts[f["id"]]
        x["stage"] = disclosed.get(f["id"]) or ("volunteered" if f["disclosure"] == "volunteered" else "not_asked")
        x["covered"] = x["stage"] in ("full", "volunteered")
        x["at"] = _mmss(first_t.get(f["id"]))
    return facts, repeats, max(unlabeled, 0)


def _windows(events: list[dict], last_turn: int) -> list[dict]:
    """sign_start / sign_end (#9 logging contract) -> [{id, start, end, t}]; the sign id may be in `sign`, `id` or `sign_id`."""
    out, open_ = [], {}
    for e in events:
        sid = e.get("sign") or e.get("sign_id") or e.get("id")
        if e["type"] == "sign_start" and sid and sid not in open_:
            open_[sid] = {"id": sid, "start": e.get("turn", 0), "end": last_turn, "t": e.get("t")}
            out.append(open_[sid])
        elif e["type"] == "sign_end" and sid in open_:
            open_.pop(sid)["end"] = e.get("turn", last_turn)
    return out


def classifier_payload(case: dict, persona: str, events: list[dict], windows: list[dict]) -> dict:
    emos = {e["id"]: e for e in case.get("emotions", [])}
    signs = {s["id"]: s for s in case.get("signs", [])}
    return {
        "transcript": transcript(events),
        "emotion_turns": [{"turn": e["turn"], "emotion": emos.get(e["emotion"], {}).get("emotion", e["emotion"])}
                          for e in events if e["type"] == "emotion_start"],
        "signs": [{"id": w["id"], "sign": signs[w["id"]]["sign"], "noticed_if": signs[w["id"]].get("noticed_if", ""),
                   "turns": [w["start"], w["end"]]} for w in windows if w["id"] in signs],
        "items": {**COMMUNICATION, **CLOSING},
    }


def score(case: dict, persona: str, events: list[dict], classify=None, presentation: dict | None = None) -> dict:
    """The report. `classify(payload) -> {opportunities, items, signs}` (see fake_classifier); None = rule-based only."""
    facts, repeats, unlabeled = coverage(case, events)
    last_turn = max((e.get("turn", 0) for e in events), default=0)
    windows = _windows(events, last_turn)
    payload = classifier_payload(case, persona, events, windows)
    c, error = {"opportunities": [], "items": {}, "signs": []}, None
    if classify:
        try:
            c = {**c, **classify(payload)}
        except Exception as e:  # a failed classifier must not lose the rule-based report
            error = f"{type(e).__name__}: {e}"
    t_of = {e["turn"]: e.get("t") for e in events if e["type"] == "student"}

    # coverage and weighted omissions
    scored = [x for x in facts.values() if x["level"]]
    total = sum(WEIGHT[x["level"]] for x in scored)
    got = sum(WEIGHT[x["level"]] for x in scored if x["covered"])
    omissions = sorted(([{"fact": i, "topic": x["topic"], "level": x["level"], "weight": WEIGHT[x["level"]], "stage": x["stage"]}
                         for i, x in facts.items() if x["level"] and not x["covered"]]),
                       key=lambda o: (-o["weight"], o["fact"]))

    # empathic opportunities: emotion events (rule-based) + explicit emotional statements (classifier)
    by_turn = {o["turn"]: o for o in c["opportunities"]}
    emos = {e["id"]: e for e in case.get("emotions", [])}
    router_label = {}
    for e in events:
        if e["type"] in ("emotion_missed", "emotion_resolved"):
            router_label.setdefault(e["emotion"], {})[e["type"].split("_")[1]] = e.get("for_turn", e["turn"])
    opportunities = []
    for e in (e for e in events if e["type"] == "emotion_start"):
        o, lab = by_turn.pop(e["turn"], {}), router_label.get(e["emotion"], {})
        opportunities.append({"turn": e["turn"], "source": "emotion_event", "emotion": e["emotion"],
                              "label": emos.get(e["emotion"], {}).get("emotion", e["emotion"]),
                              "class": o.get("class", "unclassified"), "nurse": o.get("nurse", []),
                              "router": "resolved" if "resolved" in lab else ("missed" if "missed" in lab else "active"),
                              "resolved_turn": lab.get("resolved"), "at": _mmss(t_of.get(e["turn"] + 1))})
    for o in sorted(by_turn.values(), key=lambda o: o["turn"]):
        opportunities.append({"turn": o["turn"], "source": "statement", "emotion": None, "label": o.get("quote", "emotion"),
                              "class": o.get("class", "neutral"), "nurse": o.get("nurse", []), "router": None,
                              "resolved_turn": None, "at": _mmss(t_of.get(o["turn"] + 1))})
    for o in opportunities:  # without a classifier the router's empathic_response label decides
        o["responded"] = o["class"] == "empathic" or (o["class"] == "unclassified" and o["router"] == "resolved")

    # communication and closing: router flags are rule-based, the rest from the classifier
    turns = {k: c["items"].get(k, []) for k in {**COMMUNICATION, **CLOSING}}
    flags = {k: [e["turn"] for e in events if e["type"] == "router" and e.get("output", {}).get(k)]
             for k in ("judgmental", "leading")}
    communication = {k: {"text": v, "present": bool(turns[k]), "turns": turns[k]} for k, v in COMMUNICATION.items()}
    communication.update({k: {"text": f"{k.capitalize()} question or remark", "present": bool(v), "turns": v, "negative": True}
                          for k, v in flags.items()})
    closing = {k: {"text": v, "present": bool(turns[k]), "turns": turns[k]} for k, v in CLOSING.items()}

    # reaction to signs: the sign's `unless` intervention, the emotion it shows resolved, or the classifier, inside its window
    signs = {s["id"]: s for s in case.get("signs", [])}
    ivs = [e for e in events if e["type"] == "intervention"]
    cs = {s["id"]: s["turn"] for s in c["signs"] if s.get("turn", -1) >= 0}
    reactions = []
    for w in (w for w in windows if w["id"] in signs):
        s, inside = signs[w["id"]], (lambda t: t is not None and w["start"] <= t <= w["end"])
        by = next((("intervention", e["turn"]) for e in ivs if e["name"] == s.get("unless") and inside(e["turn"])), None)
        emo = s.get("trigger", "").removeprefix("emotion:")
        if not by and emo in router_label and inside(router_label[emo].get("resolved")):
            by = ("empathy", router_label[emo]["resolved"])
        if not by and inside(cs.get(w["id"])):
            by = ("turn", cs[w["id"]])
        reactions.append({"sign": w["id"], "meaning": s["meaning"], "shown": [w["start"], w["end"]], "noticed": bool(by),
                          "by": by[0] if by else None, "turn": by[1] if by else None, "at": _mmss(w["t"])})
    if not windows:  # no signs log (#9 not running): an intervention that ends a sign still shows it was noticed
        for s in case.get("signs", []):
            e = next((e for e in ivs if s.get("unless") and e["name"] == s["unless"]), None)
            if e and persona in s.get("personas", [persona]):
                reactions.append({"sign": s["id"], "meaning": s["meaning"], "shown": None, "noticed": True,
                                  "by": "intervention", "turn": e["turn"], "at": _mmss(e.get("t")), "inferred": True})

    report = {
        "case": case["case"]["id"], "persona": persona,
        "coverage": {"facts": facts, "weights": WEIGHT, "percent": round(100 * got / total) if total else 0,
                     "must": [sum(x["covered"] for x in scored if x["level"] == "must"),
                              sum(x["level"] == "must" for x in scored)],
                     "should": [sum(x["covered"] for x in scored if x["level"] == "should"),
                                sum(x["level"] == "should" for x in scored)],
                     "unlabeled_turns": unlabeled},
        "omissions": {"weighted": sum(o["weight"] for o in omissions), "items": omissions},
        "redundancy": repeats,
        "communication": communication,
        "closing": closing,
        "empathy": {"opportunities": opportunities, "responded": sum(o["responded"] for o in opportunities),
                    "missed": sum(not o["responded"] for o in opportunities),
                    "nurse_used": sorted({n for o in opportunities for n in o["nurse"]}, key=NURSE.index)},
        "interventions": [{"name": e["name"], "turn": e["turn"]} for e in ivs],
        "signs": {"available": any(e["type"] == "sign_start" for e in events), "reactions": reactions},
        # Slot for #7 (presentation check, not built here): {"asked": [...], "noticed": [...], "prioritised": [...],
        # "invented": [...], "items": [card items of type asked | noticed | prioritised | invented]}; its items join the card.
        "presentation": presentation,
        "classifier": {"used": bool(classify) and not error, "error": error},
    }
    return {**card(case, persona, report), **report}


def _names(xs, n=4) -> str:
    xs = list(dict.fromkeys(xs))
    return ", ".join(xs[:n]) + (f" +{len(xs) - n}" if len(xs) > n else "")


def card(case: dict, persona: str, r: dict) -> dict:
    """One row per type, short enough to read in about 10 s (web/hud/report.html)."""
    cov, items = r["coverage"], []
    add = lambda type, text, at=None, critical=False: items.append(
        {"type": type, "text": text, **({"at": at} if at else {}), **({"critical": True} if critical else {})})
    must_ok = [x["topic"] for x in cov["facts"].values() if x["level"] == "must" and x["stage"] == "full"]
    if must_ok:
        add("asked", f"{cov['must'][0]} of {cov['must'][1]} must-ask: {_names(must_ok)}")
    must_miss = [o for o in r["omissions"]["items"] if o["level"] == "must"]
    if must_miss:
        add("not_asked", _names(o["topic"] + (" (only vague)" if o["stage"] == "vague" else "") for o in must_miss),
            critical=True)
    if r["redundancy"]:
        add("repeated", "Asked again: " + _names(cov["facts"][x["fact"]]["topic"] for x in r["redundancy"]),
            r["redundancy"][0]["at"])
    seen = [x for x in r["signs"]["reactions"] if x["noticed"]]
    unseen = [x for x in r["signs"]["reactions"] if not x["noticed"]]
    if seen:
        add("noticed", _names(x["meaning"] for x in seen))
    if unseen:
        add("not_noticed", _names(x["meaning"] for x in unseen), unseen[0]["at"])
    for ok, type in ((True, "empathy"), (False, "missed_emotion")):
        os_ = [o for o in r["empathy"]["opportunities"] if o["responded"] == ok]
        if os_:
            nurse = sorted({n for o in os_ for n in o["nurse"]}, key=NURSE.index)
            how = f" (NURSE: {', '.join(nurse)})" if nurse else ("" if ok else f" ({os_[0]['class']})")
            add(type, _names(o["label"] for o in os_) + how, os_[0]["at"])
    com = r["communication"]
    good = [k for k, v in com.items() if v["present"] and not v.get("negative")]
    bad = [k for k, v in com.items() if v["present"] and v.get("negative")] + \
          ([k for k, v in com.items() if not v["present"] and not v.get("negative")] if r["classifier"]["used"] else [])
    label = lambda k: "ICE" if k == "ice" else k.replace("_", " ")
    if good:
        add("communication", _names(label(k) for k in good))
    if bad:
        add("no_communication", _names((f"{label(k)} ({len(com[k]['turns'])}x)" if com[k].get("negative")
                                        else f"no {label(k)}") for k in bad))
    if r["classifier"]["used"]:
        done = [k for k, v in r["closing"].items() if v["present"]]
        if done:
            add("closing", _names(label(k) for k in done))
        if len(done) < len(r["closing"]):
            add("no_closing", "Missing: " + _names(label(k) for k in r["closing"] if k not in done))
    items += (r["presentation"] or {}).get("items", [])
    p = case["personas"][persona]
    sub = f"{p['label']} · coverage {cov['percent']}% · weighted omissions {r['omissions']['weighted']}"
    return {"title": f"{case['patient']['name']} · feedback", "subtitle": sub, "items": items}


def fake_classifier(payload: dict) -> dict:
    """Offline keyword classifier (tests, replay, no key). Same output shape as openai_classifier."""
    student = {x["turn"]: x["text"].lower() for x in payload["transcript"] if x["role"] == "student"}
    patient = {x["turn"]: x["text"].lower() for x in payload["transcript"] if x["role"] == "patient"}
    has = lambda s, *ws: any(re.search(rf"\b{w}", s) for w in ws)
    nurse_kw = {"name": ("scared", "scary", "worried", "frighten", "afraid", "fear"), "understand": ("i understand", "makes sense", "understandable"),
                "respect": ("thank you for", "you did right", "brave"), "support": ("i'll help", "we'll", "i'm here", "together"),
                "explore": ("tell me more", "what worries", "how do you feel")}
    turns = [x["turn"] for x in payload["emotion_turns"]]
    turns += [t for t, s in patient.items() if t not in turns and has(s, "scared", "afraid", "worried", "frightened", "can't cope")]
    opps = []
    for t in sorted(turns):
        s = student.get(t + 1, "")
        nurse = [k for k, ws in nurse_kw.items() if has(s, *ws)]
        cls = "empathic" if nurse or has(s, "that sounds", "must be") else ("terminator" if "?" in s or not s else "neutral")
        opps.append({"turn": t, "class": cls, "nurse": nurse if cls == "empathic" else [], "quote": patient.get(t, "")[:60]})
    kw = {"open_questions": r"^(what|how|tell me|can you describe|describe)\b", "paraphrasing": r"\b(so you|if i understand|you're saying)",
          "ice": r"\b(what do you think|what worries you|what are you hoping|what would you like)",
          "next_steps": r"\b(next|we will|we'll|the plan)\b", "check_understanding": r"\b(does that make sense|is that clear)",
          "invite_questions": r"\b(any questions|anything you'd like to ask)", "safety_netting": r"\b(come back|call us|if it gets worse|immediately)"}
    items = {k: [t for t, s in student.items() if re.search(p, s)] for k, p in kw.items()}
    signs = [{"id": s["id"], "turn": next((t for t in range(s["turns"][0], s["turns"][1] + 1)
                                           if t in student and set(re.findall(r"[a-z]{5,}", s["noticed_if"].lower()))
                                           & set(re.findall(r"[a-z]{5,}", student[t]))), -1)} for s in payload["signs"]]
    return {"opportunities": opps, "items": items, "signs": signs}


def openai_classifier(payload: dict) -> dict:
    """One LLM call over the whole transcript (VIP_FEEDBACK_MODEL, default gpt-4.1-mini)."""
    ints = {"type": "array", "items": {"type": "integer"}}
    schema = {"type": "object", "additionalProperties": False, "required": ["opportunities", "items", "signs"], "properties": {
        "opportunities": {"type": "array", "items": {"type": "object", "additionalProperties": False,
                          "required": ["turn", "class", "nurse", "quote"], "properties": {
                              "turn": {"type": "integer"}, "class": {"type": "string", "enum": CLASSES},
                              "nurse": {"type": "array", "items": {"type": "string", "enum": NURSE}}, "quote": {"type": "string"}}}},
        "items": {"type": "object", "additionalProperties": False, "required": list(payload["items"]),
                  "properties": {k: ints for k in payload["items"]}},
        "signs": {"type": "array", "items": {"type": "object", "additionalProperties": False, "required": ["id", "turn"],
                  "properties": {"id": {"type": "string"}, "turn": {"type": "integer"}}}}}}
    system = """You score a medical student's history taking interview with a simulated patient. Output JSON only.
The transcript lists turns; within one turn number the student speaks first, then the patient answers.
- opportunities: every empathic opportunity (Suchman et al. 1997): each turn in EMOTION TURNS, plus every patient turn with an
  explicit emotional statement (fear, worry, sadness, frustration, exhaustion). For each, classify the student's NEXT turn
  (turn + 1): "empathic" (list the NURSE elements used, Back et al. 2005: name the emotion, understand / legitimise,
  respect, support, explore), "neutral" (answers the content, not the emotion), "terminator" (ignores it, changes the topic,
  or reassures before exploring). quote = the patient's words, at most 8 words.
- items: for each item, the student turns where it happens (empty if never).
- signs: for each shown sign, the first student turn inside its turn range that reacts to it as noticed_if says, else -1."""
    conn, resp = llm._post("/chat/completions", {
        "model": os.environ.get("VIP_FEEDBACK_MODEL", "gpt-4.1-mini"), "temperature": 0,
        "messages": [{"role": "system", "content": system}, {"role": "user", "content": json.dumps(payload, ensure_ascii=False)}],
        "response_format": {"type": "json_schema", "json_schema": {"name": "feedback", "strict": True, "schema": schema}}})
    data = json.loads(resp.read())
    llm._pool.append(conn)
    return json.loads(data["choices"][0]["message"]["content"])


def report_for(log: Path, classify=None, presentation: dict | None = None) -> dict:
    events = read_log(log)
    start = next(e for e in events if e["type"] == "session_start")
    return score(load_case(ROOT / "cases" / f"{start['case']}.toml"), start["persona"], events, classify, presentation)


def main() -> None:
    a = argparse.ArgumentParser()
    a.add_argument("log", type=Path, help="logs/<session>.jsonl")
    a.add_argument("--out", type=Path, help="report JSON (e.g. web/hud/data/feedback_<case>.json); default: stdout")
    a.add_argument("--fake", action="store_true", help="offline keyword classifier instead of the LLM")
    a.add_argument("--presentation", type=Path, help="#7 presentation check result to merge into the card")
    args = a.parse_args()
    classify = fake_classifier if args.fake else (openai_classifier if os.environ.get("OPENAI_API_KEY") else None)
    if classify is None:
        print("warning: OPENAI_API_KEY missing, rule-based only (empathy from the router, no communication / closing)", file=sys.stderr)
    pres = json.loads(args.presentation.read_text()) if args.presentation else None
    out = json.dumps(report_for(args.log, classify, pres), ensure_ascii=False, indent=1)
    if args.out:
        args.out.write_text(out + "\n")
    else:
        print(out)


if __name__ == "__main__":
    main()
