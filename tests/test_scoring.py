import json, re
from pathlib import Path

from vip.scoring import ROOT, run

NOTES = json.loads(re.search(r"```json\n(.*?)```", (ROOT / "docs/anamnesis_format.md").read_text(), re.S).group(1))
SESSION = json.loads((ROOT / "web/hud/data/session.json").read_text())


def test_pitch_notes_match_the_physicians_hand_evaluation():
    r = run(NOTES, SESSION, save=False)
    hand = {f["field"]: f["status"] for f in json.loads((ROOT / "web/hud/data/anamnesis_result.json").read_text())["fields"]}
    assert {f["field"]: f["status"] for f in r["fields"]} == hand
    assert {s["key"]: s["now"] for s in r["student"]} == {"look": 100, "ask": 64, "write": 89, "ahead": 100, "fear": 100}
    assert r["total"] == 91 and r["unlocked_now"] == "Mr. Miller, sceptic"
    assert [m["id"] for m in r["milestones"] if not m["won"]] == ["redflags"]
    assert len(r["tips"]) == 2 and "red flags" in r["tips"][0]


def test_weak_student_invented_field_no_unlock():
    notes = {"case": "migraine", "fields": {"chief_complaint": "headache", "allergies": "penicillin"}}
    r = run(notes, events=["sign_start:S01", "sign_once:S02", "fact:M01"], save=False)
    st = {f["field"]: f["status"] for f in r["fields"]}
    assert st["allergies"] == "invented" and st["chief_complaint"] == "documented" and st["aura"] == "not_asked"
    assert r["student"][0]["now"] == 0 and r["unlocked_now"] is None and r["next_unlock"]["at"] == 80


def test_history_and_unlock_persist(tmp_path, monkeypatch):
    import vip.scoring as sc
    monkeypatch.setattr(sc, "ROOT", ROOT)
    student = "pytest_tmp"
    p = ROOT / f"logs/progress_{student}.json"
    try:
        a = run({"case": "migraine", "fields": {}}, events=[], student=student)
        b = run(NOTES, SESSION, student=student)
        c = run(NOTES, SESSION, student=student)
        assert b["past_totals"] == [a["total"]] and b["delta"] == b["total"] - a["total"]
        assert b["unlocked_now"] == "Mr. Miller, sceptic" and c["unlocked_now"] == "Emma, exhausted"
    finally:
        p.unlink(missing_ok=True)


def test_learner_focus_mastery_and_next_patient():
    student = "pytest_learner"
    p = ROOT / f"logs/progress_{student}.json"
    weak = {"case": "migraine", "fields": {"chief_complaint": "headache"}}
    try:
        a = run(weak, events=["fact:M01", "fact:M03"], student=student)["learning"]
        assert a["sessions"] == 1 and a["focus"][0]["field"] in ("Aura", "Contraception", "Smoking", "Red flags")
        assert a["focus"][0]["critical"] and a["next_session"]["patient"] == "same patient again"
        for _ in range(3):
            b = run(NOTES, SESSION, student=student)["learning"]
        assert "Chief complaint" in b["mastered"]                         # documented 4 times in a row
        assert any(f["field"] == "Red flags" for f in b["focus"])          # never asked: stays a focus
        assert b["readiness"] < 91 and b["mastery"]["Questioning"] < 64   # the weak first session still weighs in
        c = run(NOTES, SESSION, student=student)["learning"]
        assert c["readiness"] >= 80 and c["next_session"]["patient"] == "Mr. Miller, sceptic"
    finally:
        p.unlink(missing_ok=True)
