"""Student scoring, milestones (badges) and unlocking: a simple rule based first version (no language model).

Inputs
  case       cases/<case>.toml ([[anamnesis]] fields with refs / match / wrong / observed, [[signs]], [[emotions]], [[initiatives]])
  notes      the iPad submission (docs/anamnesis_format.md): {"case", "fields": {field: text}}
  session    the live demo's session.json (turns with `line` = the scripted line that played); the events of those lines are
             read from demo/demo_lines.toml. Or pass events directly: ["fact:M02", "noticed:S02", ...]
  history    logs/progress_<student>.json (earlier sessions; created on first run)

Rules (simple on purpose; web/hud/HANDOFF.md says how the website uses the output):
  field status   empty: not_documented if the fact came out in the conversation, else not_asked
                 text:  documented if a `match` keyword is in it, documented_wrong if only a `wrong` keyword is,
                        documented_wrong if it came out but no keyword fits, invented if it never came out and nothing fits
  Attentiveness  signs shown (sign_start / sign_once of a sign with noticed_if) that were noticed: noticed:<id>, sign_end:<id>
                 (the student's action ended it), the emotion behind it resolved, or a documented field that observes it
  Questioning    fields that came out / all fields (assessment excluded), as on the stage
  Documentation  documented / fields that came out
  Foresight      initiative event (e.g. initiative:IN1) or the assessment field documented: 100, else 0
  Empathy        emotions that started: resolved 100, else 0 (mean); none started: not scored
  Total          mean of the scored criteria. Milestones and unlock as in web/hud/data/progression.json.
  Learning       per student (a name, no login): mastery, fields that keep slipping, focus and patient for the next session (src/vip/learner.py)

    uv run python -m vip.scoring --notes notes.json --session web/hud/data/session.json [--student me] [--out score.json]
"""
from __future__ import annotations

import argparse, json, re, tomllib
from datetime import datetime
from pathlib import Path

from vip import learner

ROOT = Path(__file__).resolve().parents[2]
DATA = ROOT / "web/hud/data"
LABELS = {"look": "Attentiveness", "ask": "Questioning", "write": "Documentation", "ahead": "Foresight", "fear": "Empathy"}
ELICITED = ("documented", "not_documented", "documented_wrong")
NAMES = {"ice": "Concerns", "alcohol_work_living": "Alcohol, work, living", "accompanying_symptoms": "Symptoms"}  # short field names


def load_toml(p: Path) -> dict:
    with open(p, "rb") as f:
        return tomllib.load(f)


def line_events(demo: dict) -> dict:
    """audio id of each scripted line (step1, step3_2, ...) -> its events, as in the demo's export."""
    out, seen = {}, {}
    for ln in demo.get("line", []):
        s = ln["step"]
        name = f"step{int(s) if float(s).is_integer() else s}"
        seen[name] = seen.get(name, 0) + 1
        out[name if seen[name] == 1 else f"{name}_{seen[name]}"] = ln.get("events", []) + ln.get("events_after_audio", [])
    return out


def events_from_session(session: dict, demo: dict) -> list[str]:
    ev, by = list(demo.get("opening_events", [])), line_events(demo)
    for t in session.get("turns", []):
        ev += by.get(t.get("line") or "", [])
    return ev


def hit(text: str, words) -> bool:
    t = text.lower()
    return any(re.search(r"(?<![a-z0-9])" + re.escape(w.lower()), t) for w in words or [])


def field_status(case: dict, notes: dict, ev: list[str]) -> list[dict]:
    revealed = {e[5:] for e in ev if e.startswith("fact:")}
    shown = {e.split(":", 1)[1] for e in ev if e.startswith(("sign_start:", "sign_once:", "emotion_start:"))}
    out = []
    for a in case.get("anamnesis", []):
        text = (notes.get("fields", {}).get(a["field"]) or "").strip()
        came_out = bool(set(a.get("refs", [])) & revealed) or bool(set(a.get("observed", [])) & shown)
        if a["field"] == "assessment":
            st = "documented" if text and hit(text, a.get("match")) else "not_documented"
        elif not text:
            st = "not_documented" if came_out else "not_asked"
        elif hit(text, a.get("match")):
            st = "documented"
        elif hit(text, a.get("wrong")) or came_out:
            st = "documented_wrong"
        else:
            st = "invented"
        label = a.get("label") or NAMES.get(a["field"]) or a["field"].replace("_", " ").capitalize()
        out.append({"field": a["field"], "label": label, "status": st,
                    "critical": a.get("critical", False), "text": text, "observed": a.get("observed", [])})
    return out


def criteria(case: dict, persona: str, fields: list[dict], ev: list[str]) -> tuple[dict, list[dict]]:
    E = set(ev)
    started = {e.split(":", 1)[1] for e in ev if e.startswith("emotion_start:")}
    resolved = {e.split(":", 1)[1] for e in ev if e.startswith("emotion_resolved:")}
    sign_of = {em["sign"]: em["id"] for em in case.get("emotions", []) if em.get("sign")}
    documented_obs = {o for f in fields if f["status"] == "documented" for o in f["observed"]}
    scored = [s for s in case.get("signs", []) if s.get("noticed_if") and s.get("trigger") != "event"  # reaction signs are character, not scored
              and persona in s.get("personas", [persona])]
    replay = []
    for s in scored:
        sid = s["id"]
        if not ({f"sign_start:{sid}", f"sign_once:{sid}"} & E or sign_of.get(sid) in started):
            continue
        noticed = (f"noticed:{sid}" in E or f"sign_end:{sid}" in E or sign_of.get(sid) in resolved or sid in documented_obs)
        replay.append({"t": None, "sign": s["sign"].split(":")[0], "id": sid, "noticed": noticed})
    pct = lambda n, d: round(100 * n / d) if d else None
    F = [f for f in fields if f["field"] != "assessment"]
    el = [f for f in F if f["status"] in ELICITED]
    c = {"look": pct(sum(r["noticed"] for r in replay), len(replay)), "ask": pct(len(el), len(F)),
         "write": pct(sum(f["status"] == "documented" for f in el), len(el))}
    if not case.get("anamnesis"):  # case without a notes form (e.g. Mr. Miller): key facts that came out
        key = [f["id"] for f in case.get("facts", []) if f.get("relevance") == "key"]
        c["ask"] = pct(len({e[5:] for e in ev if e.startswith("fact:")} & set(key)), len(key))
    ini = case.get("initiatives", [])
    assessed = any(f["field"] == "assessment" and f["status"] == "documented" for f in fields)
    c["ahead"] = (100 if any(f"initiative:{i['id']}" in E for i in ini) or assessed else 0) if ini else None
    c["fear"] = pct(100 * len(started & resolved), 100 * len(started)) if started else None
    return c, replay


def tips(fields: list[dict], c: dict, replay: list[dict], co: dict) -> list[str]:
    rank = {"not_asked": 0, "invented": 1, "documented_wrong": 2, "not_documented": 3}
    miss = [f for f in fields if f["status"] != "documented"]
    miss = sorted(miss, key=lambda f: (not f["critical"], rank.get(f["status"], 9)))
    out = []
    for f in miss:
        t = co.get("by_field", {}).get(f["field"], {}).get(f["status"]) or \
            co.get("generic", {}).get(f["status"], "").replace("{label}", f["label"].lower())
        if t and t not in out:
            out.append(t)
    out += [co["sign_missed"].replace("{label}", r["sign"].lower()) for r in replay if not r["noticed"] and co.get("sign_missed")]
    if c.get("fear") is not None and c["fear"] < 50 and co.get("empathy"):
        out.append(co["empathy"])
    if c.get("ahead") is not None and c["ahead"] < 50 and co.get("foresight"):
        out.append(co["foresight"])
    return out[:2]


def score(case_name: str, persona: str, notes: dict, ev: list[str], history: dict, pg: dict, co: dict) -> dict:
    case = load_toml(ROOT / f"cases/{case_name}.toml")
    fields = field_status(case, notes, ev)
    c, replay = criteria(case, persona, fields, ev)
    vals = [v for v in c.values() if v is not None]
    total = round(sum(vals) / len(vals)) if vals else None
    past = [s for s in history.get("sessions", []) if s.get("case") == case_name][-6:]
    won = {"signs": bool(replay) and all(r["noticed"] for r in replay), "fear": c.get("fear") == 100,
           "ahead": c.get("ahead") == 100,
           "redflags": any(f["field"] == "red_flags" and f["status"] != "not_asked" for f in fields)}
    unlocked = list(history.get("unlocked", []))
    nxt = [n for n in pg.get("next", []) if n["name"] not in unlocked]
    new = nxt[0]["name"] if nxt and total is not None and total >= pg.get("unlock_at", 80) else None
    if new:
        unlocked.append(new)
    return {
        "sample_data": False, "case": case_name, "persona": persona, "scored_at": datetime.now().isoformat(timespec="seconds"),
        "student": [{"key": k, "label": LABELS[k], "now": v, "past": [s["scores"].get(k) for s in past]} for k, v in c.items()],
        "total": total, "past_totals": [s["total"] for s in past],
        "delta": None if not past or total is None or past[-1]["total"] is None else total - past[-1]["total"],
        "replay": replay, "fields": [{k: v for k, v in f.items() if k != "observed"} for f in fields],
        "milestones": [{"id": m["id"], "label": m["label"], "won": won.get(m["id"], False)} for m in pg.get("milestones", [])],
        "unlocked_now": new, "unlocked": unlocked,
        "next_unlock": None if new or not nxt else {"name": nxt[0]["name"], "at": pg.get("unlock_at", 80)},
        "tips": tips(fields, c, replay, co),
    }


def run(notes: dict, session: dict | None = None, events: list[str] | None = None, student: str = "default",
        persona: str | None = None, save: bool = True) -> dict:
    case_name = notes.get("case", "migraine")
    demo = load_toml(ROOT / "demo/demo_lines.toml")
    persona = persona or (demo.get("persona") if demo.get("case") == case_name else None) or "pragmatist"
    ev = list(events or []) + (events_from_session(session, demo) if session and demo.get("case") == case_name else [])
    hp = ROOT / f"logs/progress_{re.sub(r'[^A-Za-z0-9_-]', '_', student)}.json"
    history = json.loads(hp.read_text()) if hp.exists() else {"sessions": [], "unlocked": []}
    rd = lambda n: json.loads((DATA / n).read_text()) if (DATA / n).exists() else {}
    pg = rd("progression.json")
    r = score(case_name, persona, notes, ev, history, pg, rd("coaching.json"))
    state, r["learning"] = learner.update(history.get("learner"), r, pg)  # learner model of this student (src/vip/learner.py)
    if save:
        history["learner"] = state
        history["sessions"].append({"at": r["scored_at"], "case": case_name, "total": r["total"],
                                    "scores": {s["key"]: s["now"] for s in r["student"]}})
        history["unlocked"] = r["unlocked"]
        hp.parent.mkdir(exist_ok=True)
        hp.write_text(json.dumps(history, indent=1))
    return r


def main() -> None:
    ap = argparse.ArgumentParser(description=__doc__.split("\n")[0])
    ap.add_argument("--notes", required=True, help="iPad submission JSON (docs/anamnesis_format.md)")
    ap.add_argument("--session", help="live demo session.json (turns with line ids)")
    ap.add_argument("--events", nargs="*", default=[], help="extra events, e.g. noticed:S02 initiative:IN1")
    ap.add_argument("--student", default="default")
    ap.add_argument("--no-save", action="store_true", help="do not append to the student's history")
    ap.add_argument("--out", help="write the result here (default: print)")
    a = ap.parse_args()
    notes = json.loads(Path(a.notes).read_text())
    session = json.loads(Path(a.session).read_text()) if a.session else None
    r = run(notes, session, a.events, a.student, save=not a.no_save)
    s = json.dumps(r, indent=1, ensure_ascii=False)
    Path(a.out).write_text(s) if a.out else print(s)


if __name__ == "__main__":
    main()
