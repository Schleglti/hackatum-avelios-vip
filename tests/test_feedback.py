from pathlib import Path

from vip import feedback

FIX = Path(__file__).parent / "fixtures"


def emma(classify=feedback.fake_classifier):
    return feedback.report_for(FIX / "migraine_exhausted.jsonl", classify)


def miller(classify=feedback.fake_classifier):
    return feedback.report_for(FIX / "miller_downplayer.jsonl", classify)


def test_coverage_and_weighted_omissions():
    r = emma()
    f = r["coverage"]["facts"]
    assert f["M01"]["stage"] == "volunteered" and f["M03"]["stage"] == "full" and f["M02"]["stage"] == "not_asked"
    assert f["M11"]["asked_turns"] == [2, 3]
    assert f["D06"]["level"] is None  # distractor: explored, not scored
    assert r["coverage"]["must"] == [5, 16] and r["coverage"]["should"] == [0, 10]  # key + pertinent negative = must
    assert r["coverage"]["percent"] == round(100 * 10 / 42)
    assert r["omissions"]["weighted"] == 32
    assert r["omissions"]["items"][0]["weight"] == 2  # must-ask omissions first


def test_redundancy_only_after_full_disclosure():
    assert [(x["fact"], x["turn"]) for x in emma()["redundancy"]] == [("M11", 3)]
    r = miller()  # vague smoking answer then a calm follow up is not a repeat; the third ask is
    assert [(x["fact"], x["turn"], x["at"]) for x in r["redundancy"]] == [("F13", 3, "1:05")]
    assert r["coverage"]["facts"]["F13"]["stage"] == "full"


def test_empathy_with_fake_classifier():
    e = emma()["empathy"]
    em1, second = e["opportunities"]
    assert (em1["emotion"], em1["class"], em1["responded"], em1["router"], em1["resolved_turn"]) == \
           ("EM1", "terminator", False, "resolved", 6)
    assert (second["source"], second["turn"], second["class"], second["responded"]) == ("statement", 5, "empathic", True)
    assert "understand" in second["nurse"] and "name" in second["nurse"]
    assert (e["responded"], e["missed"]) == (1, 1)


def test_empathy_without_classifier_uses_router_label():
    r = emma(classify=None)
    (o,) = r["empathy"]["opportunities"]
    assert o["class"] == "unclassified" and o["responded"]
    assert not r["classifier"]["used"]
    assert not any(i["type"] in ("closing", "no_closing") for i in r["items"])  # unknown, so not shown


def test_failed_classifier_keeps_rule_based_report():
    def boom(payload):
        raise RuntimeError("no key")
    r = emma(classify=boom)
    assert r["classifier"]["error"] == "RuntimeError: no key"
    assert r["coverage"]["must"] == [5, 16] and r["empathy"]["opportunities"][0]["responded"]


def test_signs_reactions():
    s = {x["sign"]: x for x in emma()["signs"]["reactions"]}
    assert emma()["signs"]["available"]
    assert (s["S01"]["noticed"], s["S01"]["by"], s["S01"]["turn"]) == (True, "intervention", 7)
    assert (s["S06"]["noticed"], s["S06"]["by"]) == (True, "empathy")
    assert not s["S03"]["noticed"] and s["S03"]["shown"] == [6, 7]


def test_missing_signs_log_degrades():
    r = miller()
    assert not r["signs"]["available"]
    # only an intervention that ends a sign is credited (S05 unless ecg); nothing is reported as not noticed
    assert [(x["sign"], x["inferred"]) for x in r["signs"]["reactions"]] == [("S05", True)]
    assert not any(i["type"] == "not_noticed" for i in r["items"])
    assert r["coverage"]["unlabeled_turns"] == 1


def test_communication_flags_and_card():
    r = miller()
    assert r["communication"]["judgmental"]["turns"] == [4]
    types = {i["type"]: i for i in r["items"]}
    assert types["not_asked"]["critical"] and "repeated" in types
    assert "judgmental (1x)" in types["no_communication"]["text"]
    assert r["title"].startswith("Robert Miller") and "coverage" in r["subtitle"]
    assert r["presentation"] is None


def test_presentation_items_join_card():
    item = {"type": "invented", "text": "Reported fever"}
    r = feedback.report_for(FIX / "miller_downplayer.jsonl", None, {"items": [item]})
    assert r["items"][-1] == item
