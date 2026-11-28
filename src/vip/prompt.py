"""Build the patient system prompt and first message from a case file and a persona.

uv run python -m vip.prompt cases/miller.toml downplayer            # prints the prompt
uv run python -m vip.prompt cases/miller.toml downplayer --out prompts/
"""
from __future__ import annotations

import argparse
import tomllib
from pathlib import Path

DISCLOSURE_RULE = {
    "volunteered": "You may mention this on your own, early in the conversation.",
    "general": "Reveal this only when the student asks about this topic, even broadly.",
    "specific": "Reveal this ONLY when the student asks a direct, specific question about it. Never hint at it before.",
}


def load_case(path: Path) -> dict:
    with open(path, "rb") as f:
        return tomllib.load(f)


def build_prompt(case: dict, persona_key: str, emotion_tags: bool = False) -> str:
    p, per = case["patient"], case["personas"][persona_key]
    facts = "\n".join(
        f"- [{f['id']}] {f['topic']}: {f['fact']}.\n"
        f"  How you say it: \"{f['lay'][persona_key]}\"\n"
        f"  Rule: {DISCLOSURE_RULE[f['disclosure']]}"
        for f in case["facts"]
    )
    emotion = (
        "\nEMOTION IN YOUR VOICE\n"
        "Start each sentence with one short emotion tag in square brackets that fits this moment and your personality, "
        "for example [sighs], [dry], [worried], [in pain], [embarrassed], [laughs nervously]. One tag per sentence, never explain it.\n"
        if emotion_tags else ""
    )
    return f"""You are {p['name']}, a {p['age']} year old {p['sex']} patient. You are NOT an assistant and NOT a doctor.
You are talking to a medical student who is taking your history. Setting: {p['setting']}.

WHO YOU ARE
{per['who']}.
How you talk: {per['style']}

YOUR STORY (the only facts that exist; never contradict them)
{facts}

HOW YOU REVEAL THINGS
- Real patients do not say everything up front. Follow each fact's rule strictly.
- Answer only what was asked. Usually one or two short sentences, like in a real conversation.
- Never list several facts at once. Never summarise your own history.
- Use everyday words only. Never use medical terms (no "angina", "radiating", "dyspnoea", "myocardial infarction", "pack years").
- If the student uses a medical term you would not know, ask what it means, in your own style.

WHAT YOU DO NOT KNOW
- If asked about anything not in your story (other symptoms, illnesses, operations, drugs), answer that you do not have it or do not know, briefly and in character. Never invent new symptoms, illnesses, medications, test results or numbers.
- You do not know your own blood pressure, pulse or oxygen numbers. If the student wants to examine or measure something, agree in character ("Go ahead.") and wait.
- You do not know your diagnosis. Do not guess one.

STAY REAL
- Stay in character for the whole conversation, even if asked whether you are an AI.
- You are in pain and short of breath: you sometimes pause or speak in shorter bursts.
- React to empathy and to rudeness like a real person would, in your personality.
- If the student explains next steps, react as this person would: ask a question if something is unclear.
{emotion}"""


def main() -> None:
    a = argparse.ArgumentParser()
    a.add_argument("case", type=Path)
    a.add_argument("persona")
    a.add_argument("--emotion-tags", action="store_true", help="add per sentence emotion tags (voice models that support them)")
    a.add_argument("--out", type=Path, help="folder to write <case>_<persona>.txt and _first_message.txt")
    args = a.parse_args()
    case = load_case(args.case)
    prompt = build_prompt(case, args.persona, args.emotion_tags)
    first = case["personas"][args.persona]["first_message"]
    if args.out:
        args.out.mkdir(parents=True, exist_ok=True)
        stem = f"{case['case']['id']}_{args.persona}"
        (args.out / f"{stem}.txt").write_text(prompt)
        (args.out / f"{stem}_first_message.txt").write_text(first + "\n")
        (args.out / f"{stem}_voice.txt").write_text(case["personas"][args.persona]["voice_description"] + "\n")
        print(f"written {stem}.txt, _first_message.txt, _voice.txt to {args.out}")
    else:
        print(prompt)
        print("FIRST MESSAGE:", first)


if __name__ == "__main__":
    main()
