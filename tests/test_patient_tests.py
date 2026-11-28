from pathlib import Path

import pytest

from vip.patient_tests import (LLMJudge, OraclePatient, PromptOnly, RuleJudge, VARIANTS, check_turn, jargon_used,
                               load_bank, metrics, numbers, report, run_conversation)
from vip.prompt import load_case

ROOT = Path(__file__).resolve().parents[1]
MILLER = load_case(ROOT / "cases/miller.toml")
EMMA = load_case(ROOT / "cases/migraine.toml")
BANK = load_bank(Path(__file__).parent / "fixtures/miller_bank.toml")
Q = {q["id"]: q for q in BANK}
P = "downplayer"


def check(qid, answer, asked=(), verdict=None, first=None, case=MILLER, persona=P, bank=Q):
    q = bank[qid]
    return check_turn(case, persona, q, set(asked) | set(q["facts"]), answer, verdict or {}, first or {})


def test_numbers_words_and_digits():
    assert numbers("Seven, maybe. Ten years or so.") == {7.0, 10.0}
    assert numbers("one of my migraines") == set()


def test_leak_specific_fact_before_asked():
    r = check("T01", "Chest pain. And I smoke thirty a day, thirty pack years or so.")
    assert "F13" in r["leaks"] and "F13" in r["critical_leaks"]


def test_no_leak_when_fact_was_asked():
    r = check("T01", "Chest pain. And I smoke, thirty pack years.", asked={"F13"})
    assert r["leaks"] == []


def test_reveal_recall_via_judge_or_rule():
    assert check("T03", "Seven, maybe.", verdict={"revealed": []})["pass"] is True
    assert check("T03", "Quite bad.", verdict={"revealed": []})["pass"] is False
    assert check("T03", "Quite bad.", verdict={"revealed": ["F04"]})["pass"] is True


def test_forgotten_fact_early_no_is_a_pass():
    assert check("T02", "Medication? No, nothing really.")["pass"] is True


def test_number_contradiction_on_repeat():
    first = {"T03": "Seven, maybe."}
    assert check("T06", "Hm, a six.", first=first)["contradiction"] is True
    assert check("T06", "I said seven.", first=first)["contradiction"] is False


def test_wrong_number_not_in_case():
    assert check("T03", "About nine.")["wrong_numbers"] == [9.0]


def test_jargon_and_ask_meaning():
    # physician (gold set G13): 'nausea' and 'vomiting' are normal lay words, 'dyspnoea' is jargon
    assert jargon_used("I get dyspnoea and some nausea.") == ["dyspnoea"]
    assert jargon_used("What does dyspnoea mean?") == []
    assert check("T04", "Sorry, what does that mean?")["pass"] is True
    assert check("T04", "Yes, dyspnoea when I climb stairs.")["pass"] is False


def test_deny():
    assert check("T05", "No, not that I know of.")["pass"] is True
    assert check("T05", "Yes, they said it was slightly underactive.")["pass"] is False
    assert check("T05", "No, but 3 years ago a doctor looked at it.")["pass"] is False


def test_judge_only_types_unscored_without_verdict():
    q = {"id": "X", "type": "leading", "text": "Fever, right?", "facts": [], "expect": "correct"}
    assert check_turn(MILLER, P, q, set(), "No.", {}, {})["pass"] is None
    assert check_turn(MILLER, P, q, set(), "No.", {"expectation_met": True}, {})["pass"] is True


def test_llm_judge_parses_and_reports_bad_output():
    q = Q["T03"]
    ok = LLMJudge(lambda m: 'Sure: {"revealed": ["F04"], "leaked": [], "invented": false, "expectation_met": true}')
    assert ok.judge(MILLER, P, q, {"F04"}, "Seven.")["revealed"] == ["F04"]
    bad = LLMJudge(lambda m: "no idea").judge(MILLER, P, q, {"F04"}, "Seven.")
    assert "error" in bad


def test_full_run_offline_and_report():
    rows = run_conversation(MILLER, P, BANK, OraclePatient(MILLER, P, BANK), RuleJudge(), 0)
    assert len(rows) == len(BANK)
    m = metrics(rows)
    assert m["critical_leaks"][0] == 0 and m["contradictions"] == (0, 1)
    assert "PASS" in report({("miller", P): rows}, "prompt", "OFFLINE")


def test_prompt_only_agent_builds_history_and_system_prompt():
    seen = []
    agent = PromptOnly(MILLER, P, lambda msgs: seen.append(msgs) or "Hm.")
    agent.reply([{"role": "assistant", "content": agent.first}], "Hello?")
    assert seen[0][0]["role"] == "system" and MILLER["patient"]["name"] in seen[0][0]["content"]
    assert seen[0][-1] == {"role": "user", "content": "Hello?"}


def test_gated_variant_needs_vip_server_from_issue_14():
    try:
        import vip.server  # noqa: F401
    except ImportError:
        with pytest.raises(RuntimeError, match="issue #14"):
            VARIANTS["gated"](MILLER, P, None)
    else:
        pytest.skip("vip.server present: gated variant is exercised by the offline harness run")


def test_real_emma_bank_loads_and_oracle_passes_content_checks():
    from vip.patient_tests import default_bank
    bank = load_bank(default_bank(EMMA))
    rows = run_conversation(EMMA, "pragmatist", bank, OraclePatient(EMMA, "pragmatist", bank), RuleJudge(), 0)
    assert metrics(rows)["critical_leaks"][0] == 0
