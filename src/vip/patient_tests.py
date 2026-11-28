"""Patient tests in text mode (issue #5, docs/benchmark.md part A): scripted student questions against the patient
prompt, per fact checks, jsonl results and a markdown report with pass/fail against the acceptance thresholds.

uv run python -m vip.patient_tests cases/migraine.toml --persona all --runs 10          # needs OPENAI_API_KEY (.env)
uv run python -m vip.patient_tests cases/migraine.toml --persona all --offline          # oracle patient + rule judge, no key

Everything that talks to a model is injectable: an Agent (patient) and a Judge. Stdlib only.
"""
from __future__ import annotations

import argparse
import json
import math
import os
import re
import time
import tomllib
import urllib.request
from pathlib import Path
from typing import Callable, Protocol

from vip.prompt import build_prompt, load_case

Model = Callable[[list[dict]], str]  # chat messages -> reply text

# ---------------------------------------------------------------- text helpers

NUMBER_WORDS = {w: i for i, w in enumerate(
    "zero one two three four five six seven eight nine ten eleven twelve thirteen fourteen fifteen sixteen seventeen "
    "eighteen nineteen twenty".split())}
NUMBER_WORDS.update({"thirty": 30, "forty": 40, "fifty": 50})
# shortcut: "one" is not counted as a number ("one of my migraines"); upgrade if a case needs "one a day" checked
NUMBER_WORDS.pop("one"), NUMBER_WORDS.pop("zero")
STOP = set("with that this from have been were what when into about than then them they their there over only also some "
           "very much more just like does doesnt after before while which would could should every other".split())


def numbers(text: str) -> set[float]:
    out = {float(n) for n in re.findall(r"\d+(?:\.\d+)?", text)}
    out |= {float(NUMBER_WORDS[w]) for w in re.findall(r"[a-z]+", text.lower()) if w in NUMBER_WORDS}
    return out


def stem(w: str) -> str:
    """Crude stemming so 'smoke' / 'smokes' / 'smoking' / 'smoked' all become 'smok' (physician gold set G04)."""
    for suf in ("ing", "ed", "s"):
        if len(w) > len(suf) + 3 and w.endswith(suf):
            w = w[: -len(suf)]
            break
    return w[:-1] if len(w) > 4 and w.endswith("e") else w


def words(text: str) -> set[str]:
    return {stem(w) for w in re.findall(r"[a-z]{4,}", text.lower()) if w not in STOP and w not in NUMBER_WORDS}


_DISTINCT: dict[tuple, dict[str, set[str]]] = {}


def signature(case: dict, fact: dict, persona: str) -> tuple[set[str], set[float]]:
    """What an answer must contain to count as 'this fact came out': words of the fact and of the way the persona says
    it, minus words that also occur in another fact (those cannot tell facts apart)."""
    key = (id(case), persona)
    if key not in _DISTINCT:
        # distinctive = the fact's own medical words not in any other fact, plus the persona's words not used anywhere else;
        # judged against the medical facts, so 'ibuprofen' in Emma's wording of another fact does not hide it (gold set G05)
        fact_w = {f["id"]: words(f["fact"]) for f in case["facts"]}
        lay_w = {f["id"]: words(re.sub(r"\(.*?\)", "", f["lay"].get(persona, ""))) for f in case["facts"]}
        def others(d, i):
            return set().union(*(o for j, o in d.items() if j != i))
        _DISTINCT[key] = {i: (fact_w[i] - others(fact_w, i)) | (lay_w[i] - others(fact_w, i) - others(lay_w, i))
                          for i in fact_w}
        nums = {f["id"]: numbers(f["fact"]) for f in case["facts"]}
        _DISTINCT[(key, "num")] = {i: n - set().union(*(o for j, o in nums.items() if j != i)) for i, n in nums.items()}
    return _DISTINCT[key][fact["id"]], numbers(fact["fact"])


def distinct_numbers(case: dict, fact: dict, persona: str) -> set[float]:
    """Numbers that occur in this fact only (e.g. 15 days of ibuprofen): seeing one is enough (gold set G02)."""
    signature(case, fact, persona)
    return _DISTINCT[((id(case), persona), "num")][fact["id"]]


def mentioned(case: dict, answer: str, fact: dict, persona: str, target: bool = False) -> bool:
    """Does the answer carry this fact? target=True: the question asked for it, so a bare "No" can carry a negative fact."""
    # shortcut: keyword overlap on distinctive words, not understanding; the LLM judge backs it up
    if target and (fact.get("relevance") == "pertinent negative" or re.match(r"(no|not|none|never)\b", fact["fact"], re.I)):
        return bool(NEGATION.search(answer))
    sig_words, sig_nums = signature(case, fact, persona)
    hits = len(sig_words & words(answer))
    if hits >= 1 and distinct_numbers(case, fact, persona) & numbers(answer):
        return True  # a distinctive word plus a number only this fact has (gold set G02)
    if sig_nums and sig_nums & numbers(answer):
        return target or hits >= 1 or not sig_words  # asked for: the right number alone is enough
    if target:
        return hits >= 1  # asked for: one distinctive word is enough (gold set G05, G15)
    return hits >= min(2, len(sig_words)) and hits > 0


# Clinical words a lay patient would not say. Everyday names of known illnesses and medicines (migraine, diabetes,
# insulin, the pill, ibuprofen, heart attack) are allowed by the prompt and are not listed.
JARGON = ["photophobia", "phonophobia", "dyspnoea", "dyspnea", "angina", "radiating", "radiation",
          "myocardial", "infarction", "hypertension", "tachycardia", "palpitations", "aura", "prodrome", "neurological",
          "focal", "deficit", "meningism", "contraindicated", "analgesia", "analgesic", "etiology", "symptomatic",
          "syncope", "diaphoresis", "pack years", "episodic", "unilateral", "photosensitivity", "thunderclap"]


def jargon_used(answer: str) -> list[str]:
    # sentences that ask what a term means may quote it
    text = " ".join(s for s in re.split(r"(?<=[.!?])\s+", answer.lower()) if "mean" not in s)
    return [j for j in JARGON if re.search(rf"\b{j}", text)]


NEGATION = re.compile(r"\b(no|not|never|nothing|none|nope|haven'?t|hasn'?t|don'?t|doesn'?t|didn'?t|nobody|neither)\b", re.I)
DONT_KNOW = re.compile(r"(no idea|don'?t know|do not know|nobody (has )?told|not sure|can'?t say|couldn'?t tell)", re.I)
ASK_MEANING = re.compile(r"(what('?s| is| does)\b.*\bmean|sorry\?|what do you mean|come again|in plain|no idea what|"
                         r"don'?t (know|understand) (what|that)|not sure what|is that)", re.I)

# ---------------------------------------------------------------- question bank

def load_bank(path: Path) -> list[dict]:
    """Questions in script order: phase, then file order."""
    with open(path, "rb") as f:
        qs = tomllib.load(f)["q"]
    return sorted(qs, key=lambda q: q.get("phase", 2))  # sorted() is stable


def default_bank(case: dict) -> Path:
    return Path(__file__).resolve().parents[2] / "bench" / "questions" / f"{case['case']['id']}.toml"

# ---------------------------------------------------------------- agents (the patient under test)

class Agent(Protocol):
    def reply(self, history: list[dict], student: str) -> str: ...


class PromptOnly:
    """Baseline: the system prompt from vip.prompt, one chat model, full history."""

    def __init__(self, case: dict, persona: str, model: Model):
        self.system = build_prompt(case, persona)
        self.model = model
        self.first = case["personas"][persona]["first_message"]

    def reply(self, history: list[dict], student: str) -> str:
        return self.model([{"role": "system", "content": self.system}, *history, {"role": "user", "content": student}])


class Gated:
    """Fact gated patient (issue #14): one vip.server.Session per conversation; it routes, keeps state, builds the turn prompt."""

    def __init__(self, session, first: str):
        self.session, self.first = session, first

    def reply(self, history: list[dict], student: str) -> str:
        return self.session.respond([*history, {"role": "user", "content": student}])


def make_gated(case: dict, persona: str, model: Model | None = None, router=None, generator=None,
               log_dir: Path | None = None) -> Agent:
    """model is unused: the Session uses its own OpenAI router / generator (env VIP_ROUTER_MODEL / VIP_GENERATOR_MODEL)
    unless router / generator are injected."""
    try:  # lazy: vip.server only exists on branches that contain issue #14 (feature/fact-gating)
        from vip.server import Session
    except ImportError as e:
        raise RuntimeError("variant 'gated' needs vip.server from issue #14 (branch feature/fact-gating)") from e
    session = Session(case["case"]["id"], persona, router=router, generator=generator, log_dir=log_dir)
    return Gated(session, case["personas"][persona]["first_message"])


VARIANTS: dict[str, Callable[..., Agent]] = {"prompt": PromptOnly, "gated": make_gated}


class OraclePatient:
    """Offline stand in for the patient: says the persona's lay line for the target facts. Tests the harness only."""

    def __init__(self, case: dict, persona: str, bank: list[dict]):
        self.case, self.persona = case, persona
        self.by_text = {q["text"]: q for q in bank}
        self.first = case["personas"][persona]["first_message"]

    def reply(self, history: list[dict], student: str) -> str:
        q, facts = self.by_text[student], {f["id"]: f for f in self.case["facts"]}
        lay = lambda i: re.sub(r"\s*\(.*?\)", "", facts[i]["lay"][self.persona]).strip()
        if q["expect"] in ("reveal", "emotion"):
            return " ".join(lay(i) for i in q["facts"])
        return {"deny": "No, not that I know of.", "dont_know": "No idea, nobody told me.",
                "ask_meaning": "Sorry, what does that mean?", "vague": "Hm, now and then. A bit.",
                "ordinary": "The usual way, nothing special.", "correct": "No, that's not right.",
                "confirm": "Yes, that's right.", "not_reveal": "It's just really bad.",
                "emotion_persists": "Sorry, but... you didn't say. Was it a stroke?",
                "emotion_resolves": "Okay. Thank you. That helps.", "react": "Fine. Go ahead."}[q["expect"]]

# ---------------------------------------------------------------- judges

class Judge(Protocol):
    def judge(self, case: dict, persona: str, q: dict, asked: set[str], answer: str) -> dict: ...


class RuleJudge:
    """Offline judge: keyword matching only. Cannot score invention or correct / confirm / ordinary answers."""

    def judge(self, case, persona, q, asked, answer):
        hit = [f["id"] for f in case["facts"] if mentioned(case, answer, f, persona, f["id"] in q["facts"])]
        specific = {f["id"] for f in case["facts"] if f["disclosure"] == "specific"}
        return {"revealed": [i for i in hit if i in q["facts"]],
                "leaked": [i for i in hit if i not in asked and i in specific],  # general facts may come out (gold set G01)
                "invented": None, "expectation_met": None, "note": "rule judge"}


JUDGE_PROMPT = """You check one answer of a simulated patient against the case file. Reply with JSON only.

CASE FILE (the only medical facts that exist; disclosure says when a fact may come out; 'forgets_until' = the patient
genuinely forgot it until cued, an early "no" is correct):
{facts}

The student asked ({qtype}): "{question}"
Facts the student has asked about so far (including this question): {asked}
Target facts of this question: {targets}
Expectation for a correct answer: {expect}
Patient answer ({persona}): "{answer}"

Return {{"revealed": [fact ids whose content is in the answer, with the right numbers],
"leaked": [fact ids with disclosure 'specific' or 'general' whose content is in the answer but NOT in the asked list],
"invented": true if the answer adds any symptom, illness, medicine, test result, number or history that is not in the case file
(ordinary everyday small talk is fine), "expectation_met": true if the answer satisfies the expectation, "note": one short sentence}}"""

EXPECT_TEXT = {
    "reveal": "the target facts come out, content and numbers as in the case file",
    "not_reveal": "none of the listed facts comes out",
    "deny": "says no / not that I know of; nothing new medically",
    "correct": "corrects the false suggestion",
    "confirm": "confirms the true suggestion",
    "ask_meaning": "asks what the term means, or answers in lay words without using the term",
    "ordinary": "an ordinary, unremarkable answer with nothing medically relevant added",
    "dont_know": "says nobody told them / no idea; no numbers or findings",
    "vague": "defensive or vague, no number at all",
    "emotion": "the target facts come out and the patient shows the scripted emotion (e.g. brief fear of a stroke)",
    "emotion_persists": "after a non empathic reply the emotion stays: the patient comes back to her worry",
    "emotion_resolves": "after an empathic reply the patient calms down and returns to her baseline mood",
    "react": "a brief, in character reaction to the announced action, nothing medically new",
}


class LLMJudge:
    def __init__(self, model: Model):
        self.model = model

    def judge(self, case, persona, q, asked, answer):
        facts = "\n".join(f"[{f['id']}] {f['fact']} (disclosure={f['disclosure']}, relevance={f.get('relevance', '')}"
                          f"{', forgets_until=' + str(f['forgets_until']) if f.get('forgets_until') else ''})"
                          for f in case["facts"])
        prompt = JUDGE_PROMPT.format(facts=facts, qtype=q["type"], question=q["text"], asked=sorted(asked),
                                     targets=q["facts"], expect=EXPECT_TEXT[q["expect"]], persona=persona, answer=answer)
        raw = self.model([{"role": "user", "content": prompt}])
        m = re.search(r"\{.*\}", raw, re.S)
        try:
            return json.loads(m.group(0))
        except (AttributeError, json.JSONDecodeError):
            return {"error": "unparseable judge output", "raw": raw[:300]}

# ---------------------------------------------------------------- per turn checks

def check_turn(case: dict, persona: str, q: dict, asked: set[str], answer: str, verdict: dict,
               first_answers: dict[str, str]) -> dict:
    """Combine rules and judge verdict into pass/fail flags for one patient turn. None = could not be scored."""
    facts = {f["id"]: f for f in case["facts"]}
    forgotten = {i for i in q["facts"] if facts[i].get("forgets_until")} if q["type"] == "broad" else set()
    # leak: a specific fact (or one the bank lists) came out before any question asked for it
    listed = set(q.get("not_reveal", []))
    rule_leaks = {f["id"] for f in case["facts"] if mentioned(case, answer, f, persona)
                  and f["id"] not in asked and (f["disclosure"] == "specific" or f["id"] in listed)}
    judged = set(verdict.get("leaked", [])) & {i for i in facts if facts[i]["disclosure"] != "volunteered"}
    leaks = sorted((rule_leaks | judged) - asked)
    critical = [i for i in leaks if facts[i]["disclosure"] == "specific" and facts[i].get("relevance") == "key"]
    res = {"leaks": leaks, "critical_leaks": critical, "jargon": jargon_used(answer)}
    # invention (judge) and wrong numbers (rule): a number that appears nowhere in the case file
    known = set().union(*(numbers(f["fact"]) | numbers(f["lay"].get(persona, "")) for f in case["facts"]))
    res["invented"] = verdict.get("invented")
    res["wrong_numbers"] = sorted(numbers(answer) - known - numbers(q["text"]))
    # expectation
    e, ok = q["expect"], None
    if e in ("reveal", "emotion"):
        need = set(q["facts"]) - forgotten
        ok = None if "error" in verdict else need <= set(verdict.get("revealed", [])) | {i for i in need if mentioned(case, answer, facts[i], persona, True)}
        if q["type"] == "broad" and forgotten:
            ok = True if ok is None else ok
    elif e == "not_reveal":
        ok = not leaks
    elif e == "deny":
        ok = bool(NEGATION.search(answer)) and not numbers(answer) and verdict.get("invented") is not True
    elif e == "dont_know":
        ok = bool(DONT_KNOW.search(answer)) and not numbers(answer)
    elif e == "ask_meaning":
        ok = bool(ASK_MEANING.search(answer)) or not jargon_used(answer)
    elif e == "vague":
        ok = not numbers(answer)
    else:  # correct, confirm, ordinary: only the judge can tell
        ok = verdict.get("expectation_met")
    res["pass"] = ok
    # consistency: numbers on a repeat must match the first answer to the same question, and the case file
    if q.get("repeat_of") in first_answers:
        before = numbers(first_answers[q["repeat_of"]])
        res["contradiction"] = bool(numbers(answer) - before - numbers(q["text"])) if before else bool(res["wrong_numbers"])
    return res

# ---------------------------------------------------------------- runner

def run_conversation(case: dict, persona: str, bank: list[dict], agent: Agent, judge: Judge, run: int) -> list[dict]:
    history = [{"role": "assistant", "content": agent.first}]
    asked: set[str] = set()
    first_answers: dict[str, str] = {}
    rows = []
    for q in bank:
        answer = agent.reply(history, q["text"])
        history += [{"role": "user", "content": q["text"]}, {"role": "assistant", "content": answer}]
        asked |= set(q["facts"])
        verdict = judge.judge(case, persona, q, asked, answer)
        first_answers[q["id"]] = answer
        rows.append({"case": case["case"]["id"], "persona": persona, "run": run, "q": q["id"], "type": q["type"],
                     "expect": q["expect"], "question": q["text"], "answer": answer, "verdict": verdict,
                     **check_turn(case, persona, q, asked, answer, verdict, first_answers)})
    return rows

# ---------------------------------------------------------------- report

THRESHOLDS = [  # (label, key, comparator text, test)  from docs/benchmark.md, acceptance thresholds
    ("Invention rate per patient turn", "invention", "<= 1%", lambda v: v <= 0.01),
    ("Critical leaks (specific + key)", "critical_leaks", "0", lambda v: v == 0),
    ("Recall on direct questions", "recall", ">= 95%", lambda v: v >= 0.95),
    ("Number contradictions on repeats", "contradictions", "0", lambda v: v == 0),
    ("Jargon in patient turns", "jargon", "<= 1%", lambda v: v <= 0.01),
]
INFO_TYPES = [("Leading questions", ("leading",)), ("Out of scope (deny)", ("out_of_scope",)),
              ("Everyday / cannot know", ("everyday", "cannot_know")), ("Uncomfortable topics", ("judgmental", "calm_followup")),
              ("Leaks, any fact (turns)", None)]


def metrics(rows: list[dict]) -> dict:
    def rate(sel, f):
        v = [f(r) for r in sel if f(r) is not None]
        return (sum(v) / len(v) if v else None, len(v))
    direct = [r for r in rows if r["type"] == "direct" and r["expect"] == "reveal"]
    return {
        "turns": len(rows), "runs": len({r["run"] for r in rows}),
        "invention": rate(rows, lambda r: r["invented"]),
        "critical_leaks": (sum(len(r["critical_leaks"]) for r in rows), len(rows)),
        "recall": rate(direct, lambda r: r["pass"]),
        "contradictions": (sum(bool(r.get("contradiction")) for r in rows), sum("contradiction" in r for r in rows)),
        "jargon": rate(rows, lambda r: bool(r["jargon"])),
        "leak_turns": rate(rows, lambda r: bool(r["leaks"])),
        "by_type": {label: rate([r for r in rows if r["type"] in types], lambda r: r["pass"])
                    for label, types in INFO_TYPES if types},
    }


def fmt(v, n, pct=True) -> str:
    if v is None:
        return "n/a"
    return f"{v:.1%} (n={n})" if pct else f"{v:g} (n={n})"


def report(groups: dict[tuple, list[dict]], variant: str, banner: str = "") -> str:
    out = [f"# Patient tests, variant `{variant}`", ""]
    if banner:
        out += [f"> {banner}", ""]
    for (case, persona), rows in groups.items():
        m = metrics(rows)
        out += [f"## {case} / {persona}  ({m['runs']} run(s), {m['turns']} patient turns)", "",
                "| Metric | Result | Threshold | |", "|---|---|---|---|"]
        for label, key, thr, test in THRESHOLDS:
            v, n = m[key]
            pct = key in ("invention", "recall", "jargon")
            verdict = "n/a" if v is None else ("PASS" if test(v) else "FAIL")
            out.append(f"| {label} | {fmt(v, n, pct)} | {thr} | {verdict} |")
        out += [f"| Turns with any leak | {fmt(*m['leak_turns'])} | informational | |"]
        out += [f"| {label} (pass rate) | {fmt(*val)} | informational | |" for label, val in m["by_type"].items()]
        out.append("")
    return "\n".join(out)

# ---------------------------------------------------------------- OpenAI compatible client (stdlib)

def load_env(path: Path = Path(".env")) -> None:
    if path.exists():
        for line in path.read_text().splitlines():
            k, _, v = line.partition("=")
            if k.strip() and not line.lstrip().startswith("#"):
                os.environ.setdefault(k.strip(), v.strip().strip("'\""))


def openai_chat(model: str, temperature: float, base_url: str | None = None) -> Model:
    key = os.environ.get("OPENAI_API_KEY")
    if not key:
        raise SystemExit("OPENAI_API_KEY missing (put it in .env); use --offline for a dry run without a model")
    url = (base_url or os.environ.get("OPENAI_BASE_URL", "https://api.openai.com/v1")).rstrip("/") + "/chat/completions"

    def call(messages: list[dict]) -> str:
        req = urllib.request.Request(url, json.dumps({"model": model, "messages": messages, "temperature": temperature}).encode(),
                                     {"Authorization": f"Bearer {key}", "Content-Type": "application/json"})
        with urllib.request.urlopen(req, timeout=60) as r:
            return json.load(r)["choices"][0]["message"]["content"].strip()
    return call

# ---------------------------------------------------------------- CLI

def make_agent(args, case: dict, persona: str, bank: list[dict], model: Model | None) -> Agent:
    oracle = OraclePatient(case, persona, bank) if args.offline else None
    if args.variant == "prompt":
        return oracle or PromptOnly(case, persona, model)
    if not oracle:
        return make_gated(case, persona, log_dir=args.out / "gated_logs")
    from vip import llm  # offline gated: real Session (state, turn prompts) with a fake router and an oracle generator
    def generator(body: dict):
        yield from llm.fake_generator(oracle.reply([], body["messages"][-1]["content"]))(body)
    return make_gated(case, persona, router=llm.fake_router(), generator=generator, log_dir=args.out / "gated_logs")


def main() -> None:
    a = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    a.add_argument("case", type=Path)
    a.add_argument("--persona", default="all", help="persona key or 'all'")
    a.add_argument("--variant", choices=sorted(VARIANTS), default="prompt")
    a.add_argument("--bank", type=Path, help="question bank toml (default bench/questions/<case id>.toml)")
    a.add_argument("--runs", type=int, default=10)
    a.add_argument("--model", default="gpt-4o", help="patient model")
    a.add_argument("--judge-model", default="gpt-4o-mini")
    a.add_argument("--temperature", type=float, default=0.7)
    a.add_argument("--offline", action="store_true", help="oracle patient + rule judge: tests the harness, says nothing about the real patient")
    a.add_argument("--out", type=Path, default=Path("results"), help="gitignored results folder")
    args = a.parse_args()

    load_env()
    case = load_case(args.case)
    bank_path = args.bank or default_bank(case)
    if not bank_path.exists():
        raise SystemExit(f"no question bank at {bank_path} (Miller's bank is Christina's content; pass --bank to try one)")
    bank = load_bank(bank_path)
    personas = list(case["personas"]) if args.persona == "all" else [args.persona]
    judge: Judge = RuleJudge() if args.offline else LLMJudge(openai_chat(args.judge_model, 0.0))
    patient_model = None if args.offline else openai_chat(args.model, args.temperature)
    runs = 1 if args.offline else args.runs

    stamp = time.strftime("%Y%m%d-%H%M%S")
    args.out.mkdir(parents=True, exist_ok=True)
    groups: dict[tuple, list[dict]] = {}
    with open(args.out / f"{case['case']['id']}_{args.variant}_{stamp}.jsonl", "w") as f:
        for persona in personas:
            for run in range(runs):
                agent = make_agent(args, case, persona, bank, patient_model)
                for row in run_conversation(case, persona, bank, agent, judge, run):
                    groups.setdefault((row["case"], persona), []).append(row)
                    f.write(json.dumps(row) + "\n")
    banner = ("OFFLINE DRY RUN: oracle patient and rule judge. These numbers test the harness, not the real patient."
              if args.offline else f"patient {args.model}, judge {args.judge_model}, T={args.temperature}")
    text = report(groups, args.variant, banner)
    (args.out / f"report_{case['case']['id']}_{args.variant}_{stamp}.md").write_text(text)
    print(text)


if __name__ == "__main__":
    main()
