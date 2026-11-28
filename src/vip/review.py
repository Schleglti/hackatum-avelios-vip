"""Render a case file as a readable Markdown review sheet (for medical review; the TOML stays the source of truth).

uv run python -m vip.review cases/miller.toml cases/migraine.toml --out cases/review/
"""
from __future__ import annotations

import argparse
from pathlib import Path

from vip.prompt import load_case

DISC = {"volunteered": "V: volunteered", "general": "G: on a general question", "specific": "S: only on a specific question"}


def cell(s: str) -> str:
    return " ".join(str(s).split()).replace("|", "/")


def render(case: dict) -> str:
    c, p, per = case["case"], case["patient"], case["personas"]
    keys = list(per)
    out = [f"# Review: {c['title']}", "",
           "Generated from the case file. **Edit the TOML, not this sheet**, then regenerate.", "",
           f"**Patient:** {p['name']}, {p['age']}, {p['sex']}  ",
           f"**Setting:** {p['setting']}  ",
           f"**Working diagnosis:** {c['working_diagnosis']}  ",
           f"**Linked conditions:** {', '.join(c['linked_conditions'])}", "",
           "## Clinical summary (never shown to the student)", "", cell(c["summary"]), "",
           "## Findings (measured, never spoken)", "", "| Finding | Value |", "|---|---|"]
    out += [f"| {k.replace('_', ' ')} | {v} |" for k, v in case.get("findings", {}).items()]
    out += ["", "## Personas", "", "| | " + " | ".join(per[k]["label"] for k in keys) + " |",
            "|---|" + "---|" * len(keys)]
    for field in ("who", "style", "voice_description", "first_message"):
        out.append(f"| {field.replace('_', ' ')} | " + " | ".join(cell(per[k][field]) for k in keys) + " |")
    for t in per[keys[0]].get("traits", {}):
        out.append(f"| trait: {t.replace('_', ' ')} | " + " | ".join(str(per[k]["traits"][t]) for k in keys) + " |")
    out += ["", "## Facts", "", "Disclosure: " + " · ".join(DISC.values()), "",
            "Relevance: **key** · supporting · pertinent negative · *distractor* (drives the prioritisation feedback)", "",
            "| ID | Relevance | Topic | Fact | Disclosure | " + " | ".join(f"Lay: {k}" for k in keys) + " | Linked to |",
            "|---|---|---|---|---|" + "---|" * len(keys) + "---|"]
    for f in case["facts"]:
        rel = f.get("relevance", "?")
        rel = f"**{rel}**" if rel == "key" else f"*{rel}*" if rel == "distractor" else rel
        out.append(f"| {f['id']} | {rel} | {cell(f['topic'])} | {cell(f['fact'])} | {f['disclosure'][0].upper()}{' (forgotten until: ' + '; '.join(f['forgets_until']) + ')' if f.get('forgets_until') else ''} | "
                   + " | ".join(cell(f["lay"][k]) for k in keys) + f" | {', '.join(f['conditions']) or '-'} |")
    if case.get("signs"):
        out += ["", "## Nonverbal signs over time", "",
                "Start = after this many student questions (clinical clock runs per question, not per minute) · Stopped by = student action that prevents or ends it", "",
                "| ID | Sign | When | Start | Stopped by | Personas | Clinical meaning | Counts as noticed if the student | Critical | Feedback if noticed | Feedback if missed |", "|---|---|---|---|---|---|---|---|---|---|---|"]
        out += [f"| {s.get('id', '-')} | {cell(s['sign'])} | {cell(s['when'])} | {s.get('at_turn', '-')} | "
                f"{s.get('unless', '-')} | {', '.join(s.get('personas', ['all']))} | {cell(s['meaning'])} | {cell(s.get('noticed_if', '-'))} | "
                f"{'**yes**' if s.get('critical') else 'no'} | {cell(s.get('feedback_ok', '-'))} | {cell(s.get('feedback_missed', '-'))} |" for s in case["signs"]]
    else:
        out += ["", "## Nonverbal signs over time", "", "_Not defined yet (ticket #9)._"]
    if case.get("emotions"):
        out += ["", "## Emotional moments (empathic opportunities)", "", "| ID | Personas | Trigger | Expression | Resolves if | If not |", "|---|---|---|---|---|---|"]
        out += [f"| {e['id']} | {', '.join(e.get('personas', ['all']))} | {cell(e['trigger'])} | {cell(e['expression'])} | {cell(e['resolves_if'])} | {cell(e['unresolved'])} |" for e in case["emotions"]]
    for e in case.get("emotions", []):
        nurse = [(k[6:].capitalize(), e[k]) for k in ("nurse_name", "nurse_understand", "nurse_respect", "nurse_support", "nurse_explore") if k in e]
        if nurse:
            out += ["", f"### Empathy examples for {e['id']} (NURSE, Back et al. 2005)", "", "| Element | Example student phrases |", "|---|---|"]
            out += [f"| {k} | {' / '.join(v)} |" for k, v in nurse]
            if e.get("explanation_examples"): out.append(f"| Explanation | {' / '.join(e['explanation_examples'])} |")
            if e.get("terminator_examples"): out.append(f"| **Terminator (not empathic)** | {' / '.join(e['terminator_examples'])} |")
    if case.get("presentation"):
        out += ["", "## Expected case presentation (USP check)", "",
                "What a good Arztvorstellung contains, in priority order. Critical items missing = error.", "",
                "| # | Priority | Item | Refs | Feedback if present | Feedback if missing |", "|---|---|---|---|---|---|"]
        out += [f"| {x['id']} | {'**critical**' if x['priority'] == 'critical' else x['priority']} | {cell(x['item'])} | {', '.join(x['refs'])} | "
                f"{cell(x.get('feedback_ok', '-'))} | {cell(x.get('feedback_missing', '-'))} |" for x in case["presentation"]]
    if case.get("anamnesis"):
        out += ["", "## Written anamnesis template (iPad form)", "", "| ID | Section | Field | Expected | Facts | Observed | Critical |", "|---|---|---|---|---|---|---|"]
        out += [f"| {a['id']} | {a['section']} | {a['field']} | {cell(a['expected'])} | {', '.join(a['refs'])} | {', '.join(a.get('observed', [])) or '-'} | {'**yes**' if a['critical'] else 'no'} |" for a in case["anamnesis"]]
    out += ["", "## Review notes", "", "- [ ] Facts medically correct and complete",
            "- [ ] Missing red flag / negative facts", "- [ ] Distractors plausible, relevance labels right", "- [ ] Lay wording sounds like a real patient (vague, pointing, no jargon)",
            "- [ ] Disclosure levels realistic", "- [ ] Signs clinically right, timing and triggers realistic", "- [ ] Expected presentation: items, order and priorities right", "- [ ] Personas and traits feel right", ""]
    return "\n".join(out)


def main() -> None:
    a = argparse.ArgumentParser()
    a.add_argument("cases", type=Path, nargs="+")
    a.add_argument("--out", type=Path, required=True)
    args = a.parse_args()
    args.out.mkdir(parents=True, exist_ok=True)
    for path in args.cases:
        case = load_case(path)
        dest = args.out / f"{case['case']['id']}.md"
        dest.write_text(render(case))
        print(f"written {dest}")


if __name__ == "__main__":
    main()
