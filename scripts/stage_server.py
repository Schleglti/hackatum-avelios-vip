#!/usr/bin/env python3
"""Stage server for the pitch laptop: serves the stage page and receives the anamnesis from the iPad app.

    python3 scripts/stage_server.py            # live (default): talk to Emma, real notes from the iPad, evaluation from them
    python3 scripts/stage_server.py --demo     # demo: presenter keys, prepared evaluation (also: the Demo box in the settings)
    open http://localhost:8000/web/hud/stage.html

The iPad app (coded separately) sends the student's notes when the student taps Send:

    POST http://<laptop ip>:8000/api/anamnesis
    Content-Type: application/json
    {"session": "...", "case": "migraine", "submitted_at": "...", "fields": {...},   # docs/anamnesis_format.md
     "image": "data:image/png;base64,..."}                                          # optional: the handwritten page

The server stores the submission (logs/<session>_anamnesis.json, image as web/hud/data/app_submitted.png) and writes
web/hud/data/anamnesis_submitted.json. The stage polls that file and shows "Received", runs the scan and reveals the
score. POST /api/reset clears it (stage key 0). Standard library only, no install. Each submission is also scored in the
background by src/vip/scoring.py (needs uv) into web/hud/data/score_live.json (scores, milestones, unlock, tips).

Only the stage folders are served (web/, demo/); .git, .env, logs and everything else return 404.
"""
import base64, json, os, re, socket, subprocess, sys, time
from datetime import datetime
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from functools import partial

ROOT = os.path.abspath(os.path.join(os.path.dirname(__file__), ".."))
DATA = os.path.join(ROOT, "web", "hud", "data")
LOGS = os.path.join(ROOT, "logs")
SUB = os.path.join(DATA, "anamnesis_submitted.json")
IMG = os.path.join(DATA, "app_submitted.png")
IPAD = os.path.join(DATA, "ipad.json")      # the iPad app checks in every few seconds while it is open
SERVER = os.path.join(DATA, "server.json")
START = os.path.join(DATA, "conversation_start.json")  # live: the iPad started its notes, the website starts Emma
SESSION = os.path.join(DATA, "session_code.json")  # the practice session the website shows; the iPad joins it with this code  # the address the iPad app needs (shown on the website for the first setup)
SERVED = ("/web/", "/demo/", "/frontend/")  # frontend/: the avatar page the website embeds
MAX_BYTES = 15 * 1024 * 1024
MODE = "demo" if "--demo" in sys.argv else "live"   # the website and the iPad ask for it (GET /api/mode, check-in reply)
_offscript = None
PRESENT = {"seq": 0, "cmd": None, "talk": False}   # talk: the deck is at the conversation; the iPad's Next then submits   # presentation remote; seq counts presses so a page that polls never misses one


def offscript_module():
    """The avatar's server code (scripts/demo_server.py next to frontend/), loaded once with its keys (.env)."""
    """Live: what the student said off script goes to the avatar's own server code (scripts/demo_server.py next to
    frontend/): OpenAI answers as Emma, ElevenLabs speaks it; without keys in that repo's .env, canned replies."""
    global _offscript
    if _offscript is None:
        import importlib.util
        path = os.path.join(os.path.dirname(os.path.realpath(os.path.join(ROOT, "frontend"))), "scripts", "demo_server.py")
        spec = importlib.util.spec_from_file_location("demo_server", path)
        m = importlib.util.module_from_spec(spec); spec.loader.exec_module(m)
        m.load_env(); m.SYSTEM, m.SYSTEM_SOURCE = m.build_system()
        _offscript = m
    return _offscript


def offscript(body):
    return offscript_module().offscript_shared(body)


class Handler(SimpleHTTPRequestHandler):
    def log_message(self, fmt, *args):
        sys.stderr.write("%s %s\n" % (datetime.now().strftime("%H:%M:%S"), fmt % args))

    def cors(self):
        self.send_header("Access-Control-Allow-Origin", "*")
        self.send_header("Access-Control-Allow-Methods", "GET, POST, OPTIONS")
        self.send_header("Access-Control-Allow-Headers", "Content-Type")

    def end_headers(self):
        self.cors()
        self.send_header("Cache-Control", "no-store")
        super().end_headers()

    def reply(self, code, obj):
        body = json.dumps(obj).encode()
        self.send_response(code)
        self.send_header("Content-Type", "application/json")
        self.send_header("Content-Length", str(len(body)))
        self.end_headers()
        self.wfile.write(body)

    def do_OPTIONS(self):
        self.send_response(204)
        self.end_headers()

    def do_GET(self):
        path = self.path.split("?")[0]
        if path == "/api/present":  # the presentation polls this: how many next/back presses so far (laptop or iPad)
            self.reply(200, PRESENT)
            return
        if path == "/api/mode":
            self.reply(200, {"mode": MODE})
            return
        if path == "/api/usage":  # Emma's page checks this to find her AI server (off-script replies): it is this one
            try:
                self.reply(200, offscript_module().usage_totals())
            except Exception:
                self.reply(200, {})
            return
        if path in ("/", ""):
            self.send_response(302)
            self.send_header("Location", "/web/site/")   # the AMI website (the pitch deck: /web/present/)
            self.end_headers()
            return
        if not path.startswith(SERVED) or ".." in path:
            self.send_error(404)
            return
        super().do_GET()

    def do_HEAD(self):
        self.do_GET()

    def do_POST(self):
        global MODE
        path = self.path.split("?")[0]
        if path == "/api/present":  # presentation remote: {"cmd": "next" | "back" | "home"} from the iPad or the slides page
            n = int(self.headers.get("Content-Length") or 0)
            try:
                body = json.loads(self.rfile.read(n) or b"{}") if 0 <= n <= 1024 else {}
            except Exception:
                body = {}
            cmd = body.get("cmd")
            if "talk" in body:   # the deck says where it is
                PRESENT["talk"] = bool(body["talk"])
            if cmd in ("next", "back", "home"):
                PRESENT.update(seq=PRESENT["seq"] + 1, cmd=cmd)
            self.reply(200, PRESENT)
            return
        if path == "/api/reset":
            for f in (SUB, IMG, os.path.join(DATA, "score_live.json")):
                if os.path.exists(f):
                    os.remove(f)
            self.reply(200, {"ok": True})
            return
        if path == "/api/session":  # the website starts a practice session: a fresh 4-digit code the iPad joins
            import random
            code = f"{random.randint(0, 9999):04d}"
            write_json(SESSION, {"code": code, "started": time.time()})
            for f in (SUB, IMG):
                if os.path.exists(f):
                    os.remove(f)
            self.reply(200, {"code": code})
            return
        if path == "/api/ipad":  # check-in from the iPad app while it is open; the website waits for it
            n = int(self.headers.get("Content-Length") or 0)
            try:
                body = json.loads(self.rfile.read(n) or b"{}") if 0 <= n <= 4096 else {}
            except Exception:
                body = {}
            write_json(IPAD, {"last_seen": time.time(), "device": str(body.get("device") or "iPad")[:60], "code": str(body.get("code") or "")[:8]})
            self.reply(200, {"ok": True, "mode": MODE})   # the iPad: live = an empty headache note, no prepared answers
            return
        if path == "/api/mode":  # the settings button on the website: demo (arrow keys) or live; the iPad follows at its next check-in
            n = int(self.headers.get("Content-Length") or 0)
            try:
                m = json.loads(self.rfile.read(n) or b"{}").get("mode") if 0 <= n <= 1024 else None
            except Exception:
                m = None
            if m in ("demo", "live"):
                MODE = m
            self.reply(200, {"mode": MODE})
            return
        if path == "/api/start":  # live: Start notes on the iPad starts the conversation with Emma on the website
            n = int(self.headers.get("Content-Length") or 0)
            try:
                body = json.loads(self.rfile.read(n) or b"{}") if 0 <= n <= 1024 else {}
            except Exception:
                body = {}
            write_json(START, {"at": time.time(), "code": str(body.get("code") or "")[:8]})
            self.reply(200, {"ok": True})
            return
        if path == "/api/offscript":
            n = int(self.headers.get("Content-Length") or 0)
            try:
                body = json.loads(self.rfile.read(n) or b"{}") if 0 <= n <= 65536 else {}
                self.reply(200, offscript(body))
            except Exception as e:  # noqa: BLE001 - the page falls back to a canned reply
                self.reply(500, {"error": str(e)[:200]})
            return
        if path != "/api/anamnesis":
            self.reply(404, {"error": "unknown endpoint"})
            return
        n = int(self.headers.get("Content-Length") or 0)
        if n <= 0 or n > MAX_BYTES:
            self.reply(400, {"error": "empty or too large"})
            return
        try:
            sub = json.loads(self.rfile.read(n))
            assert isinstance(sub, dict)
        except Exception:
            self.reply(400, {"error": "body must be a JSON object"})
            return
        now = datetime.now()
        session = re.sub(r"[^A-Za-z0-9_.-]", "_", str(sub.get("session") or now.strftime("%Y-%m-%dT%H-%M-%S")))[:80]
        image = sub.pop("image", None)
        has_image = False
        if isinstance(image, str) and image.startswith("data:image/"):
            try:
                with open(IMG, "wb") as fh:
                    fh.write(base64.b64decode(image.split(",", 1)[1]))
                has_image = True
            except Exception:
                has_image = False
        os.makedirs(LOGS, exist_ok=True)
        with open(os.path.join(LOGS, f"{session}_anamnesis.json"), "w") as fh:
            json.dump(sub, fh, indent=1, ensure_ascii=False)
        status = {"received_at": now.isoformat(timespec="seconds"), "session": session, "case": sub.get("case"),
                  "submitted_at": sub.get("submitted_at"), "fields": len(sub.get("fields") or {}),
              "notes": sub.get("fields") or {},  # the website reviews what was actually written, part by part
              "asked": sub.get("asked") or [],
              "code": str(sub.get("code") or ""),  # the session the iPad had joined  # parts a question was written for: asked but not written vs never asked
                  "image": "data/app_submitted.png" if has_image else None}
        tmp = SUB + ".tmp"
        with open(tmp, "w") as fh:
            json.dump(status, fh, indent=1)
        os.replace(tmp, SUB)
        score_in_background(os.path.join(LOGS, f"{session}_anamnesis.json"), sub.get("student") or "default")
        self.reply(200, {"ok": True, **status})


def write_json(path, obj):
    tmp = path + ".tmp"
    with open(tmp, "w") as fh:
        json.dump(obj, fh)
    os.replace(tmp, path)


def score_in_background(notes, student):
    """Score the notes with src/vip/scoring.py (rules, no model) into web/hud/data/score_live.json. Fire and forget:
    the stage itself does not read this file yet, so a failure here can never affect the pitch."""
    cmd = ["uv", "run", "python", "-m", "vip.scoring", "--notes", notes, "--student", re.sub(r"[^A-Za-z0-9_-]", "_", str(student)),
           "--out", os.path.join(DATA, "score_live.json")]
    if os.path.exists(os.path.join(DATA, "session.json")):
        cmd += ["--session", os.path.join(DATA, "session.json")]
    try:
        subprocess.Popen(cmd, cwd=ROOT, stdout=subprocess.DEVNULL, stderr=open(os.path.join(LOGS, "scoring.log"), "a"))
    except Exception as e:
        sys.stderr.write(f"scoring not started: {e}\n")


def lan_ip():
    try:
        s = socket.socket(socket.AF_INET, socket.SOCK_DGRAM)
        s.connect(("10.255.255.255", 1))
        ip = s.getsockname()[0]
        s.close()
        return ip
    except Exception:
        return "127.0.0.1"


if __name__ == "__main__":
    args = [a for a in sys.argv[1:] if not a.startswith("--")]
    port = int(args[0]) if args else 8000
    srv = ThreadingHTTPServer(("0.0.0.0", port), partial(Handler, directory=ROOT))
    write_json(SERVER, {"ipad_address": f"http://{lan_ip()}:{port}"})
    print(f"Mode:   {MODE}")
    print(f"Site:   http://localhost:{port}/web/site/")
    print(f"iPad:   POST http://{lan_ip()}:{port}/api/anamnesis")
    try:
        srv.serve_forever()
    except KeyboardInterrupt:
        pass
