import json
import threading
import time
import urllib.request

import pytest

from vip import gating, llm
from vip.prompt import load_case
from vip.server import ROOT, Server, Session

MILLER = load_case(ROOT / "cases" / "miller.toml")
EMMA = load_case(ROOT / "cases" / "migraine.toml")


def r(**kw):
    return {**gating.EMPTY_ROUTER, **kw}


def run(case, persona, *turns):
    s = gating.State()
    events = []
    for t in turns:
        s.turn += 1
        events += gating.observe(case, persona, s, t)
    return s, events


# eligibility rules
def test_volunteered_always_specific_only_when_asked():
    s, _ = run(MILLER, "downplayer", r())
    el = gating.eligible(MILLER, "downplayer", s)
    assert set(el) == {"F01", "D01"}
    s, _ = run(MILLER, "downplayer", r(fact_ids=["F04"]))
    assert gating.eligible(MILLER, "downplayer", s)["F04"] == "full"


def test_general_by_topic_specific_not_by_topic():
    s, _ = run(MILLER, "downplayer", r(topics=["onset", "severity"]))
    el = gating.eligible(MILLER, "downplayer", s)
    assert "F02" in el and "F04" not in el  # F04 severity is specific


def test_thinking_aloud_reveals_nothing():
    s, _ = run(MILLER, "downplayer", r(fact_ids=["F04"], thinking_aloud=True))
    assert "F04" not in gating.eligible(MILLER, "downplayer", s)


def test_hidden_facts_absent_from_turn_prompt():
    s, _ = run(MILLER, "downplayer", r(fact_ids=["F04"]))
    p = gating.turn_prompt(MILLER, "downplayer", s, r())
    assert "[F04]" in p and "[F14]" not in p and "58" not in p


# forgets_until
def test_forgets_until_cue():
    s, _ = run(MILLER, "downplayer", r(fact_ids=["F11"]))
    assert s.disclosed["F11"] == "forgot"
    p = gating.turn_prompt(MILLER, "downplayer", s, r())
    assert "metformin" not in p.lower() and "nothing really" in p
    s2, ev = run(MILLER, "downplayer", r(fact_ids=["F11"]), r(fact_ids=["F10"], cues_met=["F10", "F11"]))
    assert s2.disclosed == {"F11": "full", "F10": "full"}  # forgotten medication comes back once diabetes came up
    assert {"type": "revealed", "facts": {"F10": "full", "F11": "full"}} in ev


def test_cue_ignored_for_facts_without_forgets_until():
    s, _ = run(MILLER, "downplayer", r(cues_met=["F04"]))
    assert not s.cues_met


# calm follow up (minimiser, uncomfortable topic)
def test_smoking_amount_only_after_calm_followup():
    s, _ = run(MILLER, "downplayer", r(fact_ids=["F13"]))
    assert s.disclosed["F13"] == "vague"
    p = gating.turn_prompt(MILLER, "downplayer", s, r())
    assert "pack a day" not in p and "30" not in p
    assert "amount not yet given" in gating.memory_summary(MILLER, "downplayer", s)
    s, _ = run(MILLER, "downplayer", r(fact_ids=["F13"]), r(fact_ids=["F13"], judgmental=True))
    assert s.disclosed["F13"] == "vague"  # judged: stays vague
    s, _ = run(MILLER, "downplayer", r(fact_ids=["F13"]), r(fact_ids=["F13"]))
    assert s.disclosed["F13"] == "full" and s.numbers["F13"] == ["30"]
    assert "pack a day" in gating.turn_prompt(MILLER, "downplayer", s, r())


def test_non_minimiser_gives_amount_at_once():
    s, _ = run(EMMA, "pragmatist", r(fact_ids=["M13"]))
    assert s.disclosed["M13"] == "full"


def test_numbers_are_kept():
    s, _ = run(MILLER, "downplayer", r(fact_ids=["F04"]))
    assert s.numbers["F04"] == ["7", "10"]
    assert "never change them" in gating.memory_summary(MILLER, "downplayer", s)


# flags
def test_interventions_logged_and_in_prompt():
    s, ev = run(MILLER, "downplayer", r(interventions=["ecg", "bogus"]))
    assert s.interventions == [["ecg", 1]] and {"type": "intervention", "name": "ecg"} in ev
    p = gating.turn_prompt(MILLER, "downplayer", s, r(interventions=["ecg"]))
    assert "ECG" in p.split("THIS TURN")[1]


def test_emotion_start_missed_resolved():
    s, ev = run(EMMA, "exhausted", r(emotion_trigger=["EM1"]), r(), r(empathic_response=True))
    assert [e["type"] for e in ev] == ["emotion_start", "emotion_missed", "emotion_resolved"]
    assert s.emotions == {"EM1": "resolved"}


def test_router_schema_enums():
    sch = gating.router_schema(MILLER)
    assert set(sch["required"]) == set(gating.EMPTY_ROUTER)
    assert sch["properties"]["interventions"]["items"]["enum"] == ["ecg", "escalate"]
    assert sch["properties"]["cues_met"]["items"]["enum"] == ["F10", "F11"]


# pipeline: fallback, log
def test_fallback_on_slow_router(tmp_path):
    s = Session("miller", "downplayer", llm.fake_router(0.3), llm.fake_generator(), tmp_path, router_timeout_ms=50)
    s.respond([{"role": "user", "content": "How bad is the pain, severity?"}])
    assert s.prompt == s.full_prompt
    time.sleep(0.4)  # the late router answer still updates the memory
    types = [json.loads(l)["type"] for l in s.log_path.read_text().splitlines()]
    assert "router_fallback" in types and "router_late" in types
    assert "F04" in s.state.disclosed


def test_fallback_on_failed_router(tmp_path):
    def boom(*a):
        raise RuntimeError("down")
    s = Session("miller", "downplayer", boom, llm.fake_generator(), tmp_path)
    assert s.respond([{"role": "user", "content": "Hi"}]) == "Mm. Not sure, doctor."
    assert s.prompt == s.full_prompt


def test_log_fields(tmp_path):
    s = Session("migraine", "pragmatist", llm.fake_router(), llm.fake_generator(), tmp_path, conversation_id="conv1")
    s.respond([{"role": "user", "content": "Do you smoke?"}])
    lines = [json.loads(l) for l in s.log_path.read_text().splitlines()]
    assert lines[0]["type"] == "session_start" and lines[0]["conversation_id"] == "conv1"
    assert all({"t", "type", "turn"} <= set(l) for l in lines)
    by = {l["type"]: l for l in lines}
    assert by["router"]["output"]["fact_ids"] == ["M13"] and by["router"]["turn"] == 1
    assert "M13" in by["state"]["eligible"]
    assert by["patient"]["text"] and by["patient"]["timings"]["router_ms"] is not None
    assert "llm_first_token" in by


# HTTP / SSE
@pytest.fixture
def server(tmp_path):
    srv = Server(("127.0.0.1", 0), llm.fake_router(), llm.fake_generator("Hello there."), tmp_path, key="k")
    threading.Thread(target=srv.serve_forever, daemon=True).start()
    yield srv
    srv.shutdown()


def post(srv, path, body, key="k"):
    req = urllib.request.Request(f"http://127.0.0.1:{srv.server_port}{path}", json.dumps(body).encode(),
                                 {"Content-Type": "application/json", "Authorization": f"Bearer {key}"})
    return urllib.request.urlopen(req)


def test_sse_shape(server):
    resp = post(server, "/miller/sceptic/v1/chat/completions",
                {"model": "x", "stream": True, "messages": [{"role": "system", "content": "ignored"},
                                                            {"role": "user", "content": "Hi"}]})
    assert resp.headers["Content-Type"] == "text/event-stream"
    events = [l for l in resp.read().decode().split("\n\n") if l]
    assert all(e.startswith("data: ") for e in events) and events[-1] == "data: [DONE]"
    chunks = [json.loads(e[6:]) for e in events[:-1]]
    assert all(c["object"] == "chat.completion.chunk" for c in chunks)
    assert "".join(c["choices"][0]["delta"].get("content", "") for c in chunks) == "Hello there."
    assert chunks[-1]["choices"][0]["finish_reason"] == "stop"


def test_auth_and_unknown_persona(server):
    with pytest.raises(urllib.error.HTTPError) as e:
        post(server, "/miller/sceptic/v1/chat/completions", {"messages": []}, key="wrong")
    assert e.value.code == 401
    with pytest.raises(urllib.error.HTTPError) as e:
        post(server, "/miller/nobody/v1/chat/completions", {"messages": []})
    assert e.value.code == 400
