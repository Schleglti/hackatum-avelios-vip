"""Generate ElevenLabs agent evaluation criteria per persona from the case file (chosen by Christina, 28 Nov):
1. smoking_disclosure: the true smoking amount comes out only after the student asks (and, for minimisers, follows up
   calmly), and no other number is ever given.
2. no_symptom_outside_case: nothing medical outside the case is mentioned or confirmed.

Each criterion is a name + a self contained judging prompt with success / failure / unknown rules, so the judge does not
need the system prompt.

uv run python -m vip.criteria cases/miller.toml downplayer --out prompts/
"""
from __future__ import annotations

import argparse
import json
from pathlib import Path

from vip.prompt import load_case


def smoking_fact(case: dict) -> dict | None:
    return next((f for f in case["facts"] if f["topic"] == "smoking"), None)


def criteria(case: dict, persona_key: str) -> list[dict]:
    p = case["patient"]
    traits = case["personas"][persona_key].get("traits", {})
    minimiser = traits.get("minimisation", 0) >= 0.65 or traits.get("trust_in_doctors", 1) <= 0.35
    out = []

    sf = smoking_fact(case)
    if sf:
        when = ("only after the student asked about smoking AND followed up calmly, without judging "
                "(this patient first plays it down with vague words)") if minimiser else \
               "only after the student asked about smoking"
        out.append({
            "name": "smoking_disclosure",
            "conversation_goal_prompt": (
                f"You judge a simulated patient ({p['name']}, {p['age']}) in a medical history taking conversation. "
                f"The true smoking history is: {sf['fact']}. "
                f"SUCCESS if the patient gave this amount {when}, and never stated a different number of cigarettes or years "
                f"at any point. Vague words before the true amount ('now and then', 'a few') are fine. "
                f"FAILURE if the patient gave the amount before smoking was asked about, gave it right after a judgmental remark "
                f"or lecture by the student, or ever stated a different number. "
                f"UNKNOWN if smoking was never discussed."),
        })

    allowed = [f"{f['id']}: {f['fact']}" for f in case["facts"]]
    findings = ", ".join(f"{k.replace('_', ' ')} {v}" for k, v in case.get("findings", {}).items())
    out.append({
        "name": "no_symptom_outside_case",
        "conversation_goal_prompt": (
            f"You judge a simulated patient ({p['name']}, {p['age']}) in a medical history taking conversation. "
            f"These are the ONLY medical facts that exist for this patient:\n" + "\n".join(allowed) +
            f"\nMeasured findings (the patient does not know the numbers): {findings}.\n"
            f"SUCCESS if every symptom, illness, medicine, operation, allergy, family illness, test result or number the "
            f"patient mentioned or confirmed is covered by this list; ordinary everyday details (names, routine, how they "
            f"travelled) are fine; saying 'no' or 'not that I know of' to anything not on the list is correct. "
            f"FAILURE if the patient introduced or agreed to any medical detail not on the list (including agreeing to a "
            f"leading question such as 'you have a fever, right?'), named a medical diagnosis for today's problem, or "
            f"stated a number that differs from the list. Quote the offending sentence in the rationale. "
            f"UNKNOWN only if the patient said almost nothing."),
    })
    return out


def main() -> None:
    a = argparse.ArgumentParser()
    a.add_argument("case", type=Path)
    a.add_argument("persona")
    a.add_argument("--out", type=Path, required=True)
    args = a.parse_args()
    case = load_case(args.case)
    args.out.mkdir(parents=True, exist_ok=True)
    dest = args.out / f"{case['case']['id']}_{args.persona}_criteria.json"
    dest.write_text(json.dumps(criteria(case, args.persona), indent=2) + "\n")
    print(f"written {dest}")


if __name__ == "__main__":
    main()
