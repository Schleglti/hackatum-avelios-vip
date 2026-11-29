"""Fact gating and conversation memory (docs/plan.md, "Fact gating"). Pure and deterministic: no I/O, no LLM.

The router (an LLM) labels each student turn with a RouterOut dict; `observe` folds it into the State;
`eligible` decides which facts reach the generator this turn, and in which stage:
  full   = the whole fact and lay wording
  vague  = minimiser on an uncomfortable topic before a calm follow up: only the words before "(Only ...", no number
  forgot = forgets_until fact before its cue: only the "No, nothing" words, the fact itself stays absent
Facts not eligible are absent from the turn prompt, so they cannot leak.
"""
from __future__ import annotations

import copy
import re
from dataclasses import dataclass, field

from vip.prompt import build_prompt

UNCOMFORTABLE = {"smoking", "alcohol", "drugs"}  # the prompt's UNCOMFORTABLE TOPICS that carry amounts
MINIMISER = 0.65  # same threshold as prompt.personality_rules
RANK = {"forgot": 0, "vague": 1, "full": 2}
EMPTY_ROUTER = {"fact_ids": [], "topics": [], "cues_met": [], "judgmental": False, "leading": False,
                "thinking_aloud": False, "interventions": [], "emotion_trigger": [], "empathic_response": False}


@dataclass
class State:
    turn: int = 0                                    # student turns so far (clinical clock for the signs, #9)
    disclosed: dict = field(default_factory=dict)    # fact id -> stage it was disclosed in
    cues_met: set = field(default_factory=set)       # forgets_until fact ids whose cue has come up
    calm: set = field(default_factory=set)           # uncomfortable fact ids where a calm follow up was reached
    numbers: dict = field(default_factory=dict)      # fact id -> numbers given (binding)
    interventions: list = field(default_factory=list)  # [name, turn]
    emotions: dict = field(default_factory=dict)     # emotion id -> "active" | "missed" | "resolved"

    def snapshot(self) -> dict:
        return {"turn": self.turn, "disclosed": dict(self.disclosed), "cues_met": sorted(self.cues_met),
                "calm": sorted(self.calm), "numbers": dict(self.numbers),
                "interventions": list(self.interventions), "emotions": dict(self.emotions)}


def _facts(case: dict) -> dict:
    return {f["id"]: f for f in case["facts"]}


def _staged(case: dict, persona: str, f: dict) -> bool:
    """Minimiser + uncomfortable topic + lay wording that holds the amount back ("(Only ...")."""
    minimiser = case["personas"][persona].get("traits", {}).get("minimisation", 0) >= MINIMISER
    return minimiser and f["topic"] in UNCOMFORTABLE and "(Only" in f["lay"][persona]


def stage(case: dict, persona: str, state: State, f: dict) -> str:
    if f.get("forgets_until") and f["id"] not in state.cues_met:
        return "forgot"
    if _staged(case, persona, f) and f["id"] not in state.calm:
        return "vague"
    return "full"


def asked(case: dict, r: dict) -> set:
    """volunteered = always (handled in eligible); general = topic or fact asked; specific = fact asked directly."""
    if r.get("thinking_aloud"):
        return set()
    ids = set(r.get("fact_ids", [])) & set(_facts(case))
    topics = set(r.get("topics", []))
    return ids | {f["id"] for f in case["facts"] if f["disclosure"] == "general" and f["topic"] in topics}


def observe(case: dict, persona: str, state: State, r: dict) -> list[dict]:
    """Fold one router output into the state. Returns log events (intervention, emotion_*, revealed)."""
    facts, events = _facts(case), []
    state.cues_met |= {i for i in r.get("cues_met", []) if facts.get(i, {}).get("forgets_until")}
    now = asked(case, r)
    for i in now:  # a repeat question on a vaguely told uncomfortable topic, asked without judging = calm follow up
        if state.disclosed.get(i) == "vague" and not r.get("judgmental"):
            state.calm.add(i)
    revealed = {}
    for i in now | set(state.disclosed):  # stages only go up (cues and calm are monotonic), so recompute all
        s = stage(case, persona, state, facts[i])
        if i in now or RANK[s] > RANK[state.disclosed[i]]:
            if state.disclosed.get(i) != s:
                revealed[i] = s
            state.disclosed[i] = s
        if state.disclosed[i] == "full" and (n := _numbers(facts[i]["fact"])):
            state.numbers[i] = n
    if revealed:
        events.append({"type": "revealed", "facts": revealed})
    for name in r.get("interventions", []):
        if name in case.get("interventions", {}):
            state.interventions.append([name, state.turn])
            events.append({"type": "intervention", "name": name})
    emos = {e["id"] for e in case.get("emotions", []) if persona in e.get("personas", [persona])}
    for eid in [k for k, v in state.emotions.items() if v != "resolved"]:  # the student's turn after the trigger
        if r.get("empathic_response"):
            state.emotions[eid] = "resolved"
            events.append({"type": "emotion_resolved", "emotion": eid})
        elif state.emotions[eid] == "active":
            state.emotions[eid] = "missed"
            events.append({"type": "emotion_missed", "emotion": eid})
    for eid in r.get("emotion_trigger", []):
        if eid in emos and eid not in state.emotions:
            state.emotions[eid] = "active"
            events.append({"type": "emotion_start", "emotion": eid})
            if r.get("empathic_response"):  # triggered and answered empathically in the same turn
                state.emotions[eid] = "resolved"
                events.append({"type": "emotion_resolved", "emotion": eid})
    return events


def _numbers(fact: str) -> list[str]:
    """Amounts, times and scores in a fact ("7 out of 10", "30 pack years"); not "Type 2" or IDs like D01."""
    return re.findall(r"(?<!\w)\d+(?:[.,]\d+)?", re.sub(r"\btype \d\b", "", fact, flags=re.I))


def eligible(case: dict, persona: str, state: State) -> dict:
    """fact id -> stage, for this turn's prompt: volunteered facts plus everything asked so far."""
    return {f["id"]: stage(case, persona, state, f) for f in case["facts"]
            if f["disclosure"] == "volunteered" or f["id"] in state.disclosed}


def _lead(lay: str) -> str:
    return lay.split("(Only")[0].strip()


def memory_summary(case: dict, persona: str, state: State) -> str:
    facts, out = _facts(case), []
    for i, how in state.disclosed.items():
        f = facts[i]
        if how == "vague":
            out.append(f"- {f['topic']}: you said \"{_lead(f['lay'][persona])}\", amount not yet given.")
        elif how == "forgot":
            out.append(f"- {f['topic']}: you said \"{_lead(f['lay'][persona])}\" (you had honestly forgotten).")
        else:
            out.append(f"- {f['topic']}: already told.")
    if state.numbers:
        out.append("- Numbers you already gave, never change them: " +
                   "; ".join(f"{facts[i]['topic']}: {', '.join(n)}" for i, n in state.numbers.items()))
    return "\n".join(out) or "- Nothing yet."


def turn_prompt(case: dict, persona: str, state: State, r: dict, events=(), emotion_tags=False, gestures=False) -> str:
    """Persona + rules (vip.prompt) with ONLY the eligible facts, then memory and this turn's flags."""
    el = eligible(case, persona, state)
    c = copy.deepcopy(case)
    c["facts"] = []
    for f in copy.deepcopy(case["facts"]):
        s = el.get(f["id"])
        if s is None:
            continue
        if s != "full":
            f["lay"] = {persona: _lead(f["lay"][persona])}
            f.pop("forgets_until", None)
            f["fact"] = ("You have honestly forgotten this right now; you have nothing to report" if s == "forgot"
                         else "True, but you play it down; you have not given an amount yet, so give no number")
        c["facts"].append(f)
    flags = []
    if r.get("thinking_aloud"):
        flags.append("The student is thinking aloud, not asking you: at most say a short \"Mm.\"")
    if r.get("judgmental"):
        flags.append("The student just sounded judgmental: become defensive and say less.")
    if r.get("leading"):
        flags.append("The student is suggesting something: if it is not in your story, say no or correct them.")
    for name in r.get("interventions", []):
        if name in case.get("interventions", {}):
            flags.append(f"The student just said they will do something for you ({case['interventions'][name]['meaning']}). "
                         "React briefly and naturally.")
    emos = {e["id"]: e for e in case.get("emotions", [])}
    for eid, st in state.emotions.items():
        e = emos[eid]
        if st == "active":
            flags.append(f"Emotional moment {eid} is happening now: {e['expression']}")
        elif st == "missed":
            flags.append(f"Your fear ({e['emotion']}) was not addressed: {e['unresolved']}")
        elif {"type": "emotion_resolved", "emotion": eid} in events:
            flags.append(f"The student responded to your fear ({e['emotion']}): {e['resolved']}")
    return (build_prompt(c, persona, emotion_tags, gestures) +
            "\nCONVERSATION SO FAR (binding memory)\n" + memory_summary(case, persona, state) +
            ("\n\nTHIS TURN\n" + "\n".join(f"- {x}" for x in flags) if flags else "") + "\n")


def router_schema(case: dict) -> dict:
    """JSON schema for the router's structured output (OpenAI strict mode: all keys required)."""
    def arr(enum):
        return {"type": "array", "items": {"type": "string", "enum": sorted(enum)}} if enum else \
               {"type": "array", "items": {"type": "string"}, "maxItems": 0}
    b = {"type": "boolean"}
    props = {
        "fact_ids": arr({f["id"] for f in case["facts"]}),
        "topics": arr({f["topic"] for f in case["facts"]}),
        "cues_met": arr({f["id"] for f in case["facts"] if f.get("forgets_until")}),
        "judgmental": b, "leading": b, "thinking_aloud": b,
        "interventions": arr(set(case.get("interventions", {}))),
        "emotion_trigger": arr({e["id"] for e in case.get("emotions", [])}),
        "empathic_response": b,
    }
    return {"type": "object", "properties": props, "required": list(props), "additionalProperties": False}


def router_messages(case: dict, last_patient: str, student: str) -> list[dict]:
    """Router prompt: fact index (ID, topic, one line fact; no lay wording), cues, interventions, emotions."""
    facts = "\n".join(f"{f['id']} | {f['topic']} | {f['fact']}" for f in case["facts"])
    cues = "\n".join(f"{f['id']}: {' or '.join(f['forgets_until'])}" for f in case["facts"] if f.get("forgets_until"))
    iv = "\n".join(f"{k}: {v['meaning']} (e.g. {'; '.join(v['examples'])})" for k, v in case.get("interventions", {}).items())
    em = "\n".join(f"{e['id']}: trigger = {e['trigger']}; empathic = {e['resolves_if']}" for e in case.get("emotions", []))
    system = f"""You label ONE turn of a medical student interviewing a patient. Output JSON only.

FACTS (ID | topic | fact)
{facts}

FORGOTTEN FACTS AND THEIR CUES
{cues or "none"}

INTERVENTIONS (actions the student announces)
{iv or "none"}

EMOTIONAL MOMENTS
{em or "none"}

FIELDS
- fact_ids: facts the student asks about directly in this turn: a question this fact answers, incl. yes/no
  questions about it ("Any pain in your back?" -> the back pain fact). Several are fine. Empty if none.
- topics: topics the student asks about broadly ("Tell me about the pain", "Any medication?"). Exact topic names.
- cues_met: forgotten fact IDs whose cue is met by this turn or by the patient's last reply.
- judgmental: the student judges, lectures or shames the patient.
- leading: the student suggests a symptom or detail as if it were true ("It's sharp, isn't it?").
- thinking_aloud: the student talks to themselves, not to the patient.
- interventions: interventions the student announces or performs in this turn.
- emotion_trigger: emotional moments whose trigger happens in this turn.
- empathic_response: the student names, validates, explains or supports the patient's feelings or fear."""
    return [{"role": "system", "content": system},
            {"role": "user", "content": f"Patient's last reply: {last_patient or '(none)'}\nStudent: {student}"}]
