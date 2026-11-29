// The website: case → interview → evaluating → your evaluation, inside one app card. Rendering ported from web/hud/stage.html,
// same data contract (web/hud/HANDOFF.md). The iPad app checks in (POST /api/ipad); Submit (POST /api/anamnesis) moves the flow on.
const q = new URLSearchParams(location.search);
const $ = (id) => document.getElementById(id);
const DATA = "../hud/data/";
const get = async (n) => { const r = await fetch(DATA + n + "?t=" + Date.now()); if (!r.ok) throw r.status; return r.json(); };
const COL = { ok: "#12925a", warn: "#b26a00", crit: "#a62cc0", neutral: "#a0a7b6", text: "#0b1430", muted: "#6b7385" };
const pct = (v, max) => Math.max(0, Math.min(100, v / max * 100));
const tone = (v, max = 100) => v / max < .5 ? COL.crit : v / max < .75 ? COL.warn : COL.ok;
const esc = (s) => String(s ?? "").replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]));
const hhmmss = (iso) => (iso || "").slice(11, 19);
const STEPS = ["case", "interview", "evaluating", "result"];

// --- prepared cases (cases/*.toml). shortcut: listed by hand; "Random" will later draw from the generated case dataset ---
// shortcut: a hand-written demo library; later the generated case dataset (LLM cases backed by real diagnoses)
const P = (id, name, sex, age, area, complaint, setting, persona, ddx, ready = false) => ({ id, name, sex, age, area, complaint, persona, ddx, ready,
  initials: name.split(", ").reverse().map((x) => x[0]).join(""), meta: `${sex} · ${age} · ${setting}`, detail: complaint });
const CASES = [
  P("migraine", "Clarke, Emma", "F", 28, "Neurology", "Headache with visual disturbance", "GP practice, same day", "Irritable lawyer", ["Migraine with aura", "Medication-overuse headache", "Tension-type headache", "TIA"], true),
  P("miller", "Miller, Robert", "M", 65, "Cardiology", "Chest pain at rest", "Emergency department", "Downplayer", ["Acute coronary syndrome", "Aortic dissection", "Pulmonary embolism", "Pericarditis"]),
  P("weber", "Weber, Anna", "F", 72, "Pulmonology", "Shortness of breath for a week", "Medical ward", "Chatty", ["Heart failure", "COPD exacerbation", "Pneumonia", "Pulmonary embolism"]),
  P("yilmaz", "Yilmaz, Deniz", "M", 34, "Gastroenterology", "Pain in the right lower abdomen", "Emergency department", "Anxious", ["Appendicitis", "Gastroenteritis", "Renal colic", "Crohn's disease"]),
  P("novak", "Novak, Petra", "F", 45, "Endocrinology", "Tired, thirsty, losing weight", "GP practice", "Downplayer", ["Diabetes mellitus type 2", "Hyperthyroidism", "Depression", "Malignancy"]),
  P("schulz", "Schulz, Jonas", "M", 19, "Psychiatry", "Can't sleep, no energy", "Student health service", "Withdrawn", ["Depression", "Substance use", "Hypothyroidism", "Adjustment disorder"]),
  P("fischer", "Fischer, Helga", "F", 81, "Geriatrics", "Fell at home this morning", "Emergency department", "Confused", ["Syncope", "Hip fracture", "Delirium", "Medication side effect"]),
  P("kaya", "Kaya, Selin", "F", 24, "Urology", "Burning when passing urine", "GP practice", "Embarrassed", ["Cystitis", "Pyelonephritis", "Chlamydia", "Pregnancy"]),
  P("braun", "Braun, Thomas", "M", 52, "Orthopaedics", "Low back pain since lifting", "GP practice", "Sceptic", ["Lumbar strain", "Disc herniation", "Cauda equina", "Spinal metastasis"]),
];
let CASE = CASES[0];
// first the diagnosis (typed, with suggestions), then the patient who presents it. Any diagnosis fits any patient
// (later from the case generator); for the demo the diagnosis is locked to migraine with aura and only Emma is scripted.
const DIAGNOSES = [...new Set(CASES.flatMap((c) => c.ddx))].sort();
const DX_LOCKED = "Migraine with aura";
let DX = DX_LOCKED;
const playable = () => CASE.ready && DX === "Migraine with aura";
function cases() {
  // compact pills: only the chosen one until the search is used, then all of them; the demo one is the only one that can be picked
  const qy = $("cSearch").value.trim().toLowerCase(), open = DXOPEN || !!qy;
  const list = open ? [DX, ...DIAGNOSES.filter((d) => d !== DX)].filter((d) => !qy || d.toLowerCase().includes(qy)) : [DX];
  $("dxlist").innerHTML = list.map((d) => `<button class="dxpill ${d === DX ? "on" : ""}" data-dx="${esc(d)}" ${DX_LOCKED && d !== DX_LOCKED ? "disabled" : ""}>${esc(d)}</button>`).join("");
  document.querySelectorAll("[data-dx]").forEach((b) => (b.onclick = () => { DX = b.dataset.dx; DXOPEN = false; $("cSearch").value = ""; cases(); }));
  $("cCount").textContent = "";
  // shown: Emma, and one patient below as "Avatar coming" (the rest of the library stays for the evaluations log)
  const SHOWN = CASES.filter((c) => c.ready).concat(CASES.filter((c) => !c.ready).slice(0, 1));
  $("cases").innerHTML = SHOWN.map((c) => `<button class="casecard ${c.id === CASE.id ? "picked" : ""}" data-case="${c.id}" ${c.ready ? "" : "disabled"}>
      <div class="avatar" aria-hidden="true">${c.initials}</div>
      <div class="who"><b>${esc(c.name)}</b><span>${esc(c.meta)}</span><span class="tagline">${esc(c.complaint)} · persona: ${esc(c.persona.toLowerCase())}</span>
        <span class="ddx">${c.ddx.map((d) => `<i>${esc(d)}</i>`).join("")}</span></div>
      <span class="state">${c.id === CASE.id ? "Selected" : c.ready ? "Select" : "Avatar coming"}</span></button>`).join("");
  document.querySelectorAll("[data-case]").forEach((b) => (b.onclick = () => { CASE = CASES.find((c) => c.id === b.dataset.case); cases(); }));
  $("pName").textContent = CASE.name; $("pSex").textContent = CASE.sex; $("pAge").textContent = CASE.age;
  $("pComplaint").textContent = DX; $("pPersona").textContent = CASE.persona;
  $("pairNote").textContent = playable() ? "" : `${CASE.name.split(", ").reverse().join(" ")}'s avatar is coming. For the demo: Emma Clarke.`;
  document.querySelectorAll('.actions [data-go="interview"]').forEach((b) => b.toggleAttribute("data-noavatar", !playable()));
}
$("cSearch").addEventListener("input", cases);
let DXOPEN = false;
$("cSearch").addEventListener("focus", () => { DXOPEN = true; cases(); });
document.addEventListener("pointerdown", (e) => { if (DXOPEN && !e.target.closest("#dxfield, #dxlist")) { DXOPEN = false; $("cSearch").value = ""; cases(); } });
$("random").onclick = () => { const r = CASES.filter((c) => c.ready); CASE = r[Math.floor(Math.random() * r.length)]; cases(); };   // a random patient for this diagnosis

// --- the hero text follows the step ---
const HERO = {
  case: ["Take the history. <em>Get it scored.</em>", "<b>Talk, note, submit:</b> a patient who only tells you what you ask, your notes on the iPad, and feedback on every part.", "Start interview", "interview"],
  interview: ["Talk to <em>Emma Clarke.</em>", "<b>Ask out loud.</b> Take your notes on the iPad as you would on the ward, then tap Submit.", "Choose another case", "case"],
  evaluating: ["Reading <em>your notes.</em>", "<b>Every part of the history</b> is checked against what Emma told you.", "Back to the interview", "interview"],
  result: ["Your history taking, <em>scored.</em>", "<b>What you noticed, asked and wrote down,</b> part by part, with what to ask next time.", "New interview", "case"],
  evaluations: ["Every session, <em>on record.</em>", "<b>All your evaluations over time.</b> Open one to see how each criterion went.", "Start interview", "interview"],
  dashboard: ["Your progress, <em>at a glance.</em>", "<b>Every session and the patient model,</b> in one place: your learning curve, your evaluations, and how the virtual patient performs.", "Start interview", "interview"],
};

// --- language: EN / DE for the website text (data-t marks the English source) ---
let LANG = "en"; try { LANG = localStorage.getItem("amiLang") || "en"; } catch (e) {}
const DE = {
  "Practice": "Üben", "Evaluations": "Auswertungen", "Dashboard": "Dashboard", "Start interview": "Gespräch starten",
  "Practice · session": "Üben · Sitzung", "active": "aktiv", "Case": "Fall", "Interview": "Gespräch", "Evaluating": "Auswertung läuft",
  "Your evaluation": "Deine Auswertung", "Part by part": "Teil für Teil", "Your notes page": "Deine Notizseite",
  "All sessions": "Alle Sitzungen", "Open a session to see its criteria.": "Sitzung öffnen, um die Kriterien zu sehen.",
  "Your progress": "Dein Fortschritt", "The patient model": "Das Patientenmodell", "The patient model · self-check": "Das Patientenmodell · Selbstcheck",
  "Cases": "Fälle", "Sessions": "Sitzungen", "Last score": "Letzte Bewertung", "Average": "Durchschnitt",
  "Patient / possible diagnoses": "Patient / mögliche Diagnosen", "Criterion": "Kriterium", "Checks passed": "Bestandene Checks",
  "Notes received": "Notizen empfangen", "Reading your handwriting": "Handschrift wird gelesen", "Checking every part": "Jeder Teil wird geprüft",
  "Scoring": "Bewertung", "Random patient": "Zufälliger Patient", "Learning curve · sessions": "Lernkurve · Sitzungen", "Start conversation": "Gespräch beginnen", "Score today": "Bewertung heute", "Progress": "Fortschritt", "Feedback and details": "Feedback und Details", "Patients": "Patienten", "What do you want to practice?": "Was möchtest du üben?", "Patient": "Patient", "Diagnosis": "Diagnose", "Randomize both": "Beides zufällig", "Full screen": "Vollbild", "Exit full screen": "Vollbild beenden", "Emma starts, then listens. Talk to her as you would on the ward.": "Emma beginnt, dann hört sie zu. Sprich mit ihr wie auf Station.",
};
const HERO_DE = {
  case: ["Anamnese erheben. <em>Bewertet werden.</em>", "<b>Sprechen, notieren, absenden:</b> eine Patientin, die nur sagt, was du fragst, deine Notizen auf dem iPad und Feedback zu jedem Teil.", "Gespräch starten", "interview"],
  interview: ["Sprich mit <em>Emma Clarke.</em>", "<b>Frag laut.</b> Notiere auf dem iPad wie auf Station und tippe dann auf Absenden.", "Anderen Fall wählen", "case"],
  evaluating: ["Deine Notizen <em>werden gelesen.</em>", "<b>Jeder Teil der Anamnese</b> wird mit dem abgeglichen, was Emma gesagt hat.", "Zurück zum Gespräch", "interview"],
  result: ["Deine Anamnese, <em>bewertet.</em>", "<b>Was du bemerkt, gefragt und notiert hast,</b> Teil für Teil, mit Fragen für das nächste Mal.", "Neues Gespräch", "case"],
  evaluations: ["Jede Sitzung, <em>festgehalten.</em>", "<b>Alle Auswertungen über die Zeit.</b> Öffne eine, um die Kriterien zu sehen.", "Gespräch starten", "interview"],
  dashboard: ["Dein Fortschritt <em>auf einen Blick.</em>", "<b>Alle Sitzungen und das Patientenmodell</b> an einem Ort.", "Gespräch starten", "interview"],
};
function applyLang() {
  document.documentElement.lang = LANG; $("langNow").textContent = LANG.toUpperCase();
  document.querySelectorAll("[data-t]").forEach((el) => { el.textContent = LANG === "de" ? DE[el.dataset.t] || el.dataset.t : el.dataset.t; });
}
$("lang").onclick = () => { LANG = LANG === "en" ? "de" : "en"; try { localStorage.setItem("amiLang", LANG); } catch (e) {} applyLang(); go(location.hash.slice(1) || "case"); };

// --- steps ---
function go(step) {
  const PAGES = ["evaluations", "dashboard"];
  if (!STEPS.includes(step) && !PAGES.includes(step)) step = "case";
  if (step === "interview" && !IPAD.ok && !IPAD.skip) step = "case";   // the iPad first
  if (step === "interview" && !playable()) step = "case";              // only the scripted demo pair can start for now
  if (step === "interview" && SUB && !EVALUATING && !window.HOLD_EVAL) {   // (not during the pitch: it keeps the notes)   // the demo repeats: a new interview removes the last submission and its evaluation
    SUB = null; REACHED = 1; fetch("/api/reset", { method: "POST" }).catch(() => {});
    $("startover").hidden = false; $("micBtn").hidden = true; $("patientpane").innerHTML = "";
  }
  if (step === "result" && !SUB) step = STEPS[Math.min(REACHED, 1)];  // no skipping: the evaluation exists only after Submit
  if (step === "evaluating" && !EVALUATING) step = SUB ? "result" : STEPS[Math.min(REACHED, 1)];
  if (STEPS.includes(step)) REACHED = Math.max(REACHED, STEPS.indexOf(step));
  const i = STEPS.indexOf(step);
  document.querySelectorAll(".step").forEach((s) => s.classList.toggle("on", s.id === "step-" + step));
  document.querySelectorAll(".side a[data-go]").forEach((a) => { const j = STEPS.indexOf(a.dataset.go);
    a.classList.toggle("on", a.dataset.go === step); a.classList.toggle("done", j >= 0 && j < i);
    if (j >= 0) a.toggleAttribute("aria-disabled", j > REACHED && !(j === 3 && SUB)); });
  document.querySelectorAll(".side a[data-pane]").forEach((a) => a.classList.remove("on"));
  const tab = PAGES.includes(step) ? step : "practice";
  document.querySelectorAll(".side[data-for]").forEach((n) => (n.hidden = n.dataset.for !== tab));
  document.querySelector(".appbody").classList.toggle("noside", tab !== "practice");   // overview pages: full width
  document.querySelector(".sessionbar").hidden = tab !== "practice"; document.querySelector(".scopebar").hidden = tab === "practice";
  document.querySelectorAll(".menu a[data-tab]").forEach((a) => a.classList.toggle("on", a.dataset.tab === tab));
  document.querySelectorAll(".resultonly").forEach((a) => (a.hidden = step !== "result"));
  if (step !== "interview") focusMode(false);
  const [t, lead, cta, next] = (LANG === "de" && HERO_DE[step]) || HERO[step];
  $("heroTitle").innerHTML = t; $("heroLead").innerHTML = lead; $("heroCta").innerHTML = `${cta} <span aria-hidden="true">›</span>`;
  $("heroCta").onclick = () => next === "case" && step === "result" ? newSession() : go(next);
  if (location.hash !== "#" + step) history.replaceState(null, "", location.search + "#" + step);
  if (step === "interview" && !$("patientpane").firstChild) patientPane();
  if (step === "evaluating" && !EVALUATING) waitingPage();
  if (step === "result") { pane("overview"); load(); }
  if (step === "case" || step === "dashboard") load().then(() => grow($("step-" + step)));
  if (step === "evaluations") load();
}
function pane(name, jump) {
  if (!$("step-result").classList.contains("on")) go("result");
  document.querySelectorAll(".pane").forEach((p) => (p.hidden = p.id !== "pane-" + name));
  document.querySelectorAll(".side a[data-pane]").forEach((a) => a.classList.toggle("on", a.dataset.pane === name && (a.dataset.jump || "") === (jump || "") && name !== "overview"));
  if (jump) { $("moreDetails").open = true; $(jump + "-h").scrollIntoView({ behavior: "smooth", block: "start" }); }
}
document.querySelectorAll("[data-go]").forEach((b) => (b.onclick = (e) => { e.preventDefault(); go(b.dataset.go); }));
// the step list can be closed to a rail of numbers (remembered)
function collapse(on) { document.querySelector(".appbody").classList.toggle("collapsed", on); $("collapse").setAttribute("aria-expanded", !on);
  $("collapse").setAttribute("aria-label", on ? "Open the steps" : "Collapse the steps"); try { localStorage.setItem("amiSide", on ? "closed" : "open"); } catch (e) {} }
$("collapse").onclick = () => collapse(!document.querySelector(".appbody").classList.contains("collapsed"));
try { if (localStorage.getItem("amiSide") === "closed") collapse(true); } catch (e) {}
document.querySelectorAll("[data-scroll]").forEach((a) => (a.onclick = (e) => { e.preventDefault();
  document.querySelectorAll("[data-scroll]").forEach((x) => x.classList.toggle("on", x === a)); $(a.dataset.scroll).scrollIntoView({ behavior: "smooth", block: "start" }); }));
document.querySelectorAll("[data-pane]").forEach((a) => (a.onclick = (e) => { e.preventDefault(); pane(a.dataset.pane, a.dataset.jump); }));

// --- pairing: each practice session has a 4-digit code; the iPad joins it (QR from the Camera app, or typed in AMI) ---
const IPAD = { ok: false, skip: false, name: "", seen: false };
let SESSION = null;
async function session(fresh) {
  if (!fresh) { try { SESSION = await get("session_code.json"); return; } catch (e) {} }
  SESSION = await (await fetch("/api/session", { method: "POST" })).json(); SUB = null;
}
async function ipad() {
  let s = null, cfg = null;
  try { s = await get("ipad.json"); } catch (e) {}
  try { cfg = await get("server.json"); } catch (e) {}
  IPAD.seen = !!s && Date.now() / 1000 - s.last_seen < 10;       // AMI is open somewhere
  IPAD.ok = IPAD.seen && SESSION && s.code === SESSION.code;       // ... and has joined this session
  IPAD.name = (s && s.device) || "iPad Air (5th generation)";
  if (window.HOLD_EVAL) IPAD.ok = true;   // the pitch: always paired, whether or not the iPad is reachable right now
  const code = SESSION ? SESSION.code : "····", link = cfg ? `ami://join?server=${encodeURIComponent(cfg.ipad_address)}&code=${code}` : "";
  $("ipad").className = "ipad " + (IPAD.ok ? "ok" : IPAD.seen ? "half" : "");
  $("ipad").innerHTML = IPAD.ok
    ? `<i></i><div><b>${esc(IPAD.name)} joined session ${code}</b><span>AMI is open and paired. Your notes arrive here when you tap Submit.</span></div><span class="code">${code}</span>`
    : `<div class="qr" id="qr" aria-label="QR code to join with the iPad camera"></div>
       <div><b>${IPAD.seen ? `${esc(IPAD.name)} is open, but not in this session` : "Pair your iPad"}</b>
         <span>Scan the code with the iPad camera, or in AMI tap <b>Join session</b> and enter</span>
         <span class="code big">${code}</span>
         <span class="small">${cfg ? `Server ${esc(cfg.ipad_address)}` : ""}</span>
         <button class="btn line small" id="skipIpad" title="For testing without the iPad">Continue without iPad</button></div>`;
  if (!IPAD.ok && link && window.qrcode) { const qr = qrcode(0, "M"); qr.addData(link); qr.make(); $("qr").innerHTML = qr.createSvgTag({ cellSize: 4, margin: 0, scalable: true }); }
  const skip = $("skipIpad"); if (skip) skip.onclick = () => { IPAD.skip = true; go("interview"); };
  document.querySelectorAll('.actions [data-go="interview"], .top [data-go="interview"]').forEach((b) => b.toggleAttribute("aria-disabled", !IPAD.ok && !IPAD.skip));
}

async function newSession() { await session(true); REACHED = 0; $("startover").hidden = false; $("micBtn").hidden = true; $("patientpane").innerHTML = ""; await ipad(); status(); go("case"); }

// --- the live patient: the avatar app (frontend/patient_sit.html); its test controls stay behind the magic wand ---
function patientPane() {
  let saved = null; try { if (q.get("app")) localStorage.setItem("vipApp", q.get("app")); saved = localStorage.getItem("vipApp"); } catch (e) {}
  const src = q.get("app") || saved || "../../frontend/patient_sit.html?room=hospital&hair=dark" + (LIVE ? "&mode=live" : "");
  $("patientpane").innerHTML = `<iframe src="${esc(src)}" allow="microphone; autoplay" title="Emma Clarke, the virtual patient"></iframe>`;
  $("patientpane").querySelector("iframe").onload = () => controls(SHOW_CONTROLS);   // keep what the settings button shows
  if (new URL(src, location.href).origin !== location.origin) return;  // another server: no CORS for a check, trust the URL
  // shortcut: a 404 inside an iframe looks like a page; check with HEAD until the avatar branch is merged
  fetch(src, { method: "HEAD" }).then((r) => { if (!r.ok) throw 0; }).catch(() => {
    $("patientpane").innerHTML = `<div class="ph">Emma is not on this branch yet<br><small>pass ?app=&lt;avatar app url&gt;</small></div>`;
  });
}
let SHOW_CONTROLS = false;
function controls(show) {
  // hide or show the avatar page's test panels; only possible when it is served from the same address (stage_server /frontend/)
  SHOW_CONTROLS = show;
  try {
    const d = $("patientpane").querySelector("iframe").contentDocument;
    let st = d.getElementById("vip-hide"); if (!st) { st = d.createElement("style"); st.id = "vip-hide"; d.head.append(st); }
    st.textContent = show ? "" : "#panel, #log, #status { display: none !important; }";
  } catch (e) { $("wand").title = "Test controls: only when the avatar page is served by the stage server"; }
}
// settings (the sliders button): demo = Emma's lines on the arrow keys, prepared evaluation; live = microphone, real notes
// settings (the sliders button): Emma's test controls as before, plus Demo (off by default: you talk to Emma; tick it for
// her lines on the arrow keys and the prepared evaluation)
$("wand").onclick = (e) => {
  // open/closed from what is on screen, not the attribute: a click elsewhere closes the popup without telling the button
  e.stopPropagation(); const open = !$("wand").parentElement.querySelector(".pop");
  controls(open);
  $("wand").setAttribute("aria-expanded", "false");
  if (!open) { document.querySelectorAll(".pop").forEach((p) => p.remove()); return; }
  pop($("wand"), `<label class="chk"><input type="checkbox" id="demoChk" ${LIVE ? "" : "checked"}> Demo · arrow keys</label>
    <p class="hint">Off: talk to Emma, real notes from the iPad</p>`, (p) => { p.querySelector("#demoChk").onchange = (ev) => setMode(!ev.target.checked); });
};
async function setMode(live) {
  if (live === LIVE) return;
  await fetch("/api/mode", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ mode: live ? "live" : "demo" }) }).catch(() => {});
  LIVE = live;
  $("startover").hidden = false; $("micBtn").hidden = true; patientPane();   // Emma again from the start, in the new mode
  load();
}

// --- the conversation: start Emma and the microphone from here (the avatar page's own Start demo / Mic buttons) ---
const avatar = () => { try { return $("patientpane").querySelector("iframe").contentDocument; } catch (e) { return null; } };
$("startConvo").onclick = () => {
  const d = avatar(); if (!d || !d.getElementById("startDemo")) { $("heardText").textContent = "Emma is still loading, try again in a moment."; return; }
  const w = $("patientpane").querySelector("iframe").contentWindow;
  if (w.nextLine && !LIVE) w.nextLine(); else d.getElementById("startDemo").click();   // her opening line (demo: presenter cue 0)
  if (!d.getElementById("mic").classList.contains("on")) d.getElementById("mic").click();   // she listens
  $("startover").hidden = true; $("micBtn").hidden = false;
};
// --- mock Submit (demo): the notes the iPad would send, through the same endpoint and session code ---
const MOCK_FIELDS = {
  chief_complaint: "one-sided headache", pain_side: "", aura: "", pain_score: "", accompanying_symptoms: "light sensitive; nausea",
  migraine_history: "", medication: "Ibuprofen", contraception: "contraception!", allergies: "", smoking: "5 cigarettes/day",
  alcohol_work_living: "", family_history: "", red_flags: "", ice: "", assessment: "→ Migraine",
};
async function mockSubmit() {
  if (EVALUATING) return;
  const blob = await (await fetch(DATA + "mock_screen.png")).blob();
  const image = await new Promise((r) => { const f = new FileReader(); f.onload = () => r(f.result); f.readAsDataURL(blob); });
  await fetch("/api/anamnesis", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({
    session: "demo-" + Date.now(), case: "migraine", submitted_at: new Date().toISOString().slice(0, 19), code: SESSION ? SESSION.code : "",
    asked: ["chief_complaint", "aura", "accompanying_symptoms", "medication", "smoking", "contraception"], fields: MOCK_FIELDS, image }) });
  poll();   // picks the submission up at once: evaluating, then the evaluation
}

// presenter keys on the interview step: Space / → / PageDown = Emma's next line, ← / PageUp = again
document.addEventListener("keydown", (e) => {
  if (LIVE || !$("step-interview").classList.contains("on") || /INPUT|SELECT|TEXTAREA/.test(e.target.tagName) || e.metaKey || e.ctrlKey || e.altKey) return;
  const w = (() => { try { return $("patientpane").querySelector("iframe").contentWindow; } catch (_) { return null; } })();
  if (!w || !w.nextLine) return;
  if ([" ", "ArrowRight", "PageDown"].includes(e.key)) { e.preventDefault(); if (!$("startover").hidden) $("startConvo").click(); else if (w.nextLine() === "end") mockSubmit(); }
  if (["ArrowLeft", "PageUp"].includes(e.key)) { e.preventDefault(); w.replayLine(); }
});
$("micBtn").onclick = () => { const d = avatar(); if (d) d.getElementById("mic").click(); };
setInterval(() => {   // mirror the mic state and what was heard
  const d = avatar(); if (!d || $("micBtn").hidden) return;
  const on = d.getElementById("mic").classList.contains("on"), heard = (d.getElementById("heard") || {}).textContent || "";
  $("micBtn").setAttribute("aria-pressed", on); $("micText").textContent = on ? "Listening" : "Mic off";
  $("heardText").textContent = heard ? `Heard: ${heard.replace(/^…\s*/, "")}` : on ? "Listening … ask your first question" : "Mic is off: tap it to talk";
}, 300);
// the interview without distraction: only Emma on the screen (Esc leaves)
function focusMode(on) {
  $("step-interview").classList.toggle("focus", on);
  if (!on && document.fullscreenElement) document.exitFullscreen().catch(() => {});
}
$("full").onclick = () => {
  focusMode(true);   // Emma fills the window; real full screen on top when the browser allows it
  const el = $("step-interview"); if (el.requestFullscreen) el.requestFullscreen().catch(() => {});
};
$("exitFull").onclick = () => focusMode(false);
document.addEventListener("keydown", (e) => { if (e.key === "Escape") focusMode(false); });
document.addEventListener("fullscreenchange", () => { if (!document.fullscreenElement) focusMode(false); });

// --- bars and curve ---
function bar(now, max, c, past = [], target = null, ref = null) {
  return `<div class="track">${now == null ? `<div class="fill pending" style="width:100%"></div>` : `<div class="fill" data-now="${pct(now, max)}" data-tone="${c}"></div>`}
    ${past.filter((x) => x != null).map((x) => `<div class="tick" style="left:calc(${pct(x, max)}% - 1px)"></div>`).join("")}
    ${target != null ? `<div class="target" style="left:${pct(target, max)}%"></div>` : ""}
    ${ref ? `<div class="ref" style="left:${pct(ref.value, max)}%"></div><div class="reflabel" style="left:${pct(ref.value, max)}%">${esc(ref.name)} ${ref.value}</div>` : ""}</div>`;
}
function grow(scope, from = 0) {
  scope.querySelectorAll(".fill[data-now]").forEach((f) => {
    f.style.transition = "none"; f.style.width = from + "%"; f.style.background = COL.neutral; void f.offsetWidth;
    f.style.transition = ""; f.style.width = f.dataset.now + "%"; f.style.background = f.dataset.tone;
  });
}
function curve(hist, now) {
  const pts = [...hist, now], n = pts.length, X = (i) => 24 + i * (552 / Math.max(1, n - 1)), Y = (v) => 118 - v * 0.98, base = 118;
  const line = pts.map((v, i) => `${X(i)},${Y(v)}`).join(" ");
  let g = `<defs><linearGradient id="cfill" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="${COL.ok}" stop-opacity=".16"/><stop offset="1" stop-color="${COL.ok}" stop-opacity="0"/></linearGradient></defs>
    <line x1="0" x2="600" y1="${base}" y2="${base}" stroke="#e7e9ee"/><polygon points="${X(0)},${base} ${line} ${X(n - 1)},${base}" fill="url(#cfill)"/>`;
  for (let i = 1; i < n; i++) g += `<line class="${i === n - 1 ? "seg" : ""}" x1="${X(i - 1)}" y1="${Y(pts[i - 1])}" x2="${X(i)}" y2="${Y(pts[i])}" stroke="${i === n - 1 ? COL.ok : COL.neutral}" stroke-width="2.5" stroke-linecap="round"/>`;
  pts.forEach((v, i) => { const last = i === n - 1, a = i === 0 ? "start" : last ? "end" : "middle", dx = i === 0 ? -8 : last ? 8 : 0;
    g += `<circle cx="${X(i)}" cy="${Y(v)}" r="${last ? 6 : 4.5}" fill="${last ? COL.ok : "#fff"}" stroke="${last ? COL.ok : COL.neutral}" stroke-width="2"/>
      <text x="${X(i)}" y="${Y(v) - 14}" text-anchor="${a}" dx="${dx}" font-size="${last ? 15 : 12}" font-weight="500" fill="${last ? COL.text : COL.muted}">${Math.round(v)}</text>
      <text x="${X(i)}" y="142" text-anchor="${a}" dx="${dx}" font-size="12" fill="${COL.muted}">${last ? "Today" : i + 1}</text>`; });
  $("curve").innerHTML = g; $("curve2").innerHTML = g;
  const d = Math.round(now - (hist.length ? hist[hist.length - 1] : now));
  $("delta").textContent = hist.length ? `${d >= 0 ? "▲ +" : "▼ "}${d} vs last session` : "";
}

// --- the real evaluation of what was submitted (rule based until the LLM evaluation writes anamnesis_result.json) ---
function evaluateSubmission(an) {
  // status per part: written if the field has text; asked but not written if a prewritten question for it exists; else never asked
  if (!an || !SUB || !SUB.notes || !Object.keys(SUB.notes).length) return an;
  const asked = new Set(SUB.asked || []);
  return { ...an, sample_data: false, fields: an.fields.map((f) => {
    const text = (SUB.notes[f.field] || "").trim();
    return { ...f, text, status: text ? "documented" : asked.has(f.field) ? "not_documented" : "not_asked" };
  }) };
}
function liveCriteria(w, an) {
  // the three criteria the rules can judge from the note itself; Questioning and Documentation follow below from the statuses
  if (!an || an.sample_data !== false) return;
  const has = (k) => an.fields.some((f) => f.field === k && f.status === "documented"), share = (ks) => Math.round(100 * ks.filter(has).length / ks.length);
  const set = (key, v) => { const b = w.student.find((x) => x.key === key); if (b) b.now = v; };
  set("look", share(["chief_complaint", "pain_side", "accompanying_symptoms"]));
  set("ahead", share(["assessment", "contraception", "smoking", "red_flags"]));
  set("fear", has("ice") ? 100 : 0);
}

// --- the student ---
function missingFor(b, an) {
  const m = b.missing_items ? b.missing_items.map((x) => ({ short: x.label, critical: x.critical }))
    : !an || !b.missing_status ? [] : an.fields.filter((f) => b.missing_status.includes(f.status)).sort((x, y) => (y.critical | 0) - (x.critical | 0));
  if (!m.length) return "";
  return `<div class="miss">missing: ${m.slice(0, 3).map((f) => `<b class="${f.critical ? "c" : ""}">${esc(f.short || f.label)}</b>`).join(", ")}${m.length > 3 ? ` <span>+${m.length - 3}</span>` : ""}</div>`;
}
let COACH = null;
// what counted, what was missing, what to ask next time: one criterion, from the prepared demo evaluation
function critDetail(key) {
  const c = COACH && COACH.criteria && COACH.criteria.find((x) => x.key === key); if (!c) return "";
  return `<div class="cdetail"><p class="csum">${esc(c.summary)}</p>
    ${c.did.length ? `<ul class="ev ok">${c.did.map((d) => `<li>${esc(d)}</li>`).join("")}</ul>` : ""}
    ${c.missed.length ? `<ul class="ev bad">${c.missed.map((m) => `<li class="${m.critical ? "crit" : ""}">${esc(m.text)}${m.critical ? ' <span class="tag">CRITICAL</span>' : ""}</li>`).join("")}</ul>` : ""}
    ${c.ask.map((a) => `<div class="cask"><b>“${esc(a.ask)}”</b><span>${esc(a.why)} · <small>${esc(a.source)}</small></span></div>`).join("")}</div>`;
}
function student(w, an) {
  liveCriteria(w, an);
  if (an) { const F = an.fields.filter((f) => f.field !== "assessment"), el = F.filter((f) => ["documented", "not_documented", "documented_wrong"].includes(f.status));
    w.student.forEach((b) => { if (b.compute === "asked") b.now = Math.round(100 * el.length / F.length);
      if (b.compute === "written" && el.length) b.now = Math.round(100 * el.filter((f) => f.status === "documented").length / el.length); });
    const nc = an.fields.filter((f) => f.critical && f.status !== "documented").length;
    $("critn").textContent = nc ? `${nc} critical missing` : ""; }
  if (COACH && COACH.criteria) {   // the demo: scores and critical count from the prepared evaluation of this session
    w.student.forEach((b) => { const c = COACH.criteria.find((x) => x.key === b.key); if (c) b.now = c.score; });
    const nc = COACH.criteria.flatMap((c) => c.missed).filter((m) => m.critical).length; $("critn").textContent = nc ? `${nc} critical missing` : "";
  }
  $("rows-student").innerHTML = w.student.map((b) => `<details class="crit-d"><summary class="crow"><div>${esc(b.label)}</div>${bar(b.now, 100, tone(b.now), (b.past || []).slice(-1))}<div class="v" style="color:${tone(b.now)}">${b.now}%</div></summary>${critDetail(b.key)}</details>`).join("");
  const mean = (a) => a.reduce((x, y) => x + y, 0) / a.length, now = mean(w.student.map((b) => b.now)), k = Math.min(...w.student.map((b) => (b.past || []).length));
  $("total").textContent = Math.round(now); 
  curve([...Array(k).keys()].map((j) => mean(w.student.map((b) => b.past[j]))), now);
  $("curvenote").textContent = w.past_label || "";
}
function parts(an) {
  if (!an) return;
  $("parts").innerHTML = an.fields.map((f) => {
    const st = f.status, text = st === "documented" ? f.text || "" : "";
    const [cls, icon, word] = st === "documented" ? ["ok", "✓", ""] : st === "not_asked" ? ["bad", "✗", "never asked"] : ["warn", "✎", "asked, not written down"];
    return `<div class="part ${cls}"><i>${icon}</i><b>${esc(f.label)}</b><span class="t">${text ? esc(text) : word}</span>${f.critical && st !== "documented" ? '<span class="tag">CRITICAL</span>' : "<span></span>"}</div>`;
  }).join("");
  $("notesimg").innerHTML = pageSrc() ? `<img src="../hud/${esc(pageSrc())}" alt="Your notes as sent from the iPad">` : `<div class="ph">Your page appears here after Submit on the iPad.</div>`;
}
function renderHistory(w, h) {
  // like the iPad's Evaluations: grouped by day, newest first; each row the patient, time and verdict, the score on the right
  if (!w || !h) return;
  const mean = (a) => a.reduce((x, y) => x + y, 0) / a.length;
  const rows = h.sessions.map((s, j) => ({ ...s, j, score: Math.round(mean(w.student.map((b) => b.past[j]))) }));
  const today = new Date().toISOString().slice(0, 10);
  if (SUB) rows.push({ date: today, time: hhmmss(SUB.received_at).slice(0, 5), case: CASE.name.split(", ").reverse().join(" ") + ", " + CASE.age + " · " + CASE.complaint.toLowerCase(),
                       persona: CASE.persona.toLowerCase(), score: Math.round(mean(w.student.map((b) => b.now))), comment: "this session", today: true });
  const verdict = (v) => v >= 75 ? "Sign-off" : v >= 55 ? "With corrections" : "Redo";
  const day = (d) => d === today ? "Today" : new Date(d + "T12:00").toLocaleDateString("en-GB", { weekday: "long", day: "numeric", month: "long", year: "numeric" });
  rows.reverse();
  HIST = { w, h, rows, today, verdict, day, mean };
  const scores = rows.map((r) => r.score);
  $("dSessions").textContent = rows.length; $("dAvg").textContent = Math.round(mean(scores)); $("dLast").textContent = rows.length ? rows[0].score : "–";
  drawHistory();
}

// filters like the app's Evaluations: search, date, score range, sort
let HIST = null;
function drawHistory() {
  if (!HIST) return;
  const { w, h, today, verdict, day, mean } = HIST;
  const qy = $("fSearch").value.trim().toLowerCase(), { dt, from, to, lo, hi, so } = F;
  chipText();
  const now = new Date(), iso = (d) => d.toISOString().slice(0, 10);
  const start = dt === "today" ? today : dt === "week" ? iso(new Date(now - 6 * 864e5)) : dt === "month" ? today.slice(0, 8) + "01" : dt === "range" ? from : "";
  const end = dt === "range" ? to : "";
  const AGES = { "": [0, 200], young: [0, 29], mid: [30, 59], old: [60, 200] };
  let rows = HIST.rows.filter((r) => { const p = who(r); return (!F.who || p.last === F.who) && (!F.sex || p.sex === F.sex) && p.age >= AGES[F.age][0] && p.age <= AGES[F.age][1]; })
    .filter((r) => (!start || r.date >= start) && (!end || r.date <= end) && r.score >= lo && r.score <= hi
    && (!qy || [r.case, r.persona, r.comment, verdict(r.score)].join(" ").toLowerCase().includes(qy)));
  const byDate = (a, b) => (a.date + (a.time || "")).localeCompare(b.date + (b.time || ""));
  rows = so === "oldest" ? rows.sort(byDate) : so === "best" ? rows.sort((a, b) => b.score - a.score) : so === "worst" ? rows.sort((a, b) => a.score - b.score) : rows.sort((a, b) => byDate(b, a));
  const grouped = so === "newest" || so === "oldest";
  const groups = [];
  rows.forEach((r) => { const k = grouped ? r.date : "all"; const g = groups.find((x) => x.d === k); g ? g.rows.push(r) : groups.push({ d: k, rows: [r] }); });
  const crit = (r) => r.today ? (SUB ? w.student.length && $("critn").textContent : "") : r.critical ? `${r.critical} critical missing` : "";
  const label = { best: "Best first", worst: "Weakest first" }[so];
  $("history").innerHTML = (rows.length ? "" : `<p class="note left">No evaluation matches the search and filters.</p>`) + groups.map((g) => `<p class="dayhead">${g.d === "all" ? label : day(g.d)}</p><div class="table">${g.rows.map((r) => `
    <details class="hrow-d"><summary class="hrow ${r.today ? "today" : ""}"><span class="badge" aria-hidden="true"><svg viewBox="0 0 24 24"><path d="M4 5h16v14H4z M7 9h5 M7 12h5 M7 15h3 M15 9h2v2h-2z" fill="none" stroke="currentColor" stroke-width="1.6"/></svg></span>
      <div class="c"><b>${esc(r.case)}</b><span>${esc(r.time || "")}${r.time ? " · " : ""}${r.today && COACH ? COACH.verdict : verdict(r.score)} · persona: ${esc(r.persona)}${r.comment ? " · " + esc(r.comment) : ""}</span></div>
      <div class="k">${crit(r) ? `<span class="chip bad">${esc(crit(r))}</span>` : ""}</div>
      <div class="s" style="color:${tone(r.score)}">${r.score} %</div></summary>
      <div class="hdetail">${COACH && (r.today || r.j === h.sessions.length - 1) ? `<p class="csum lead2">${esc(COACH.summary)}</p>` : ""}${w.student.map((b) => { const v = r.today ? b.now : b.past[r.j], full = COACH && (r.today || r.j === h.sessions.length - 1);
        return `<details class="crit-d" ${full ? "" : "data-flat"}><summary class="crow"><div>${esc(b.label)}</div>${bar(v, 100, tone(v))}<div class="v" style="color:${tone(v)}">${v}%</div></summary>${full ? critDetail(b.key) : ""}</details>`; }).join("")}
        ${COACH && (r.today || r.j === h.sessions.length - 1) ? `<div class="logcoach">${coachHTML(COACH)}</div>` : ""}
        ${r.today ? `<button class="btn line small" data-open-result>Open the full evaluation ›</button>` : ""}</div></details>`).join("")}</div>`).join("");
  document.querySelectorAll("[data-open-result]").forEach((b) => (b.onclick = () => go("result")));
  document.querySelectorAll(".hrow-d").forEach((d) => d.addEventListener("toggle", () => d.open && grow(d)));
  const scores = rows.map((r) => r.score);
  $("histnote").textContent = `${rows.length} of ${HIST.rows.length} evaluations` + (rows.length ? ` · avg ${Math.round(mean(scores))} %` : "") + (h.sample_data ? " · earlier ones are sample data" : "");
}
$("fSearch").addEventListener("input", drawHistory);

// filter popovers (date, score, sort): small panels of our own instead of the system menu
const F = { dt: "", from: "", to: "", lo: 0, hi: 100, so: "newest", who: "", sex: "", age: "" };
const who = (r) => { const n = r.case.split(",")[0].replace(/^(Mr|Ms|Mrs) /, ""), last = n.split(" ").pop(), c = CASES.find((x) => x.name.startsWith(last + ","));
  return { name: n, last, age: +(r.case.match(/, (\d+)/) || [])[1], sex: c ? c.sex : /^Mr /.test(r.case) ? "M" : "F" }; };
const SORTS = { newest: "Newest first", oldest: "Oldest first", best: "Best score", worst: "Weakest score" };
const DATES = { "": "Any date", today: "Today", week: "Last 7 days", month: "This month", range: "Custom range" };
function chipText() {
  const fmt = (d) => d ? new Date(d + "T12:00").toLocaleDateString("en-GB", { day: "numeric", month: "short" }) : "…";
  $("pDate").querySelector("span").textContent = F.dt === "range" ? `${fmt(F.from)} – ${fmt(F.to)}` : DATES[F.dt];
  $("pScore").querySelector("span").textContent = F.lo === 0 && F.hi === 100 ? "Any score" : F.lo === F.hi ? `${F.lo} %` : `${F.lo} – ${F.hi} %`;
  $("pSort").querySelector("span").textContent = SORTS[F.so];
  const pl = [F.who && HIST.rows.map(who).find((p) => p.last === F.who)?.name, F.sex && (F.sex === "F" ? "Female" : "Male"), F.age && { young: "Under 30", mid: "30–59", old: "60 +" }[F.age]].filter(Boolean);
  $("pPatient").querySelector("span").textContent = pl.length ? pl.join(" · ") : "All patients"; $("pPatient").classList.toggle("on", pl.length > 0);
  $("pDate").classList.toggle("on", !!F.dt); $("pScore").classList.toggle("on", F.lo > 0 || F.hi < 100); $("pSort").classList.toggle("on", F.so !== "newest");
}
function pop(btn, html, bind) {
  document.querySelectorAll(".pop").forEach((p) => p.remove());
  if (btn.getAttribute("aria-expanded") === "true") { btn.setAttribute("aria-expanded", "false"); return; }
  document.querySelectorAll(".pchip").forEach((b) => b.setAttribute("aria-expanded", "false"));
  btn.setAttribute("aria-expanded", "true");
  const p = document.createElement("div"); p.className = "pop"; p.innerHTML = html; btn.parentElement.append(p);
  p.style.left = btn.offsetLeft + "px"; bind(p);
}
document.addEventListener("click", (e) => { if (!e.target.closest(".pop, .pchip")) { document.querySelectorAll(".pop").forEach((p) => p.remove()); document.querySelectorAll(".pchip, #wand").forEach((b) => b.setAttribute("aria-expanded", "false")); } });
$("pDate").onclick = (e) => pop(e.currentTarget, `<p class="pt">When</p><div class="seg">${Object.entries(DATES).map(([k, v]) => `<button data-v="${k}" class="${F.dt === k ? "on" : ""}">${v}</button>`).join("")}</div>
  <div class="range" ${F.dt === "range" ? "" : "hidden"}><label>From<input type="date" id="pFrom" value="${F.from}"></label><label>To<input type="date" id="pTo" value="${F.to}"></label></div>`, (p) => {
  p.querySelectorAll(".seg button").forEach((b) => (b.onclick = () => { F.dt = b.dataset.v; p.querySelectorAll(".seg button").forEach((x) => x.classList.toggle("on", x === b));
    p.querySelector(".range").hidden = F.dt !== "range"; drawHistory(); }));
  p.querySelector("#pFrom").oninput = (e) => { F.from = e.target.value; drawHistory(); };
  p.querySelector("#pTo").oninput = (e) => { F.to = e.target.value; drawHistory(); };
});
$("pScore").onclick = (e) => pop(e.currentTarget, `<p class="pt">Score</p><div class="readout"><b id="rLo">${F.lo}</b><i>–</i><b id="rHi">${F.hi}</b><small>%</small></div>
  <div class="dual"><div class="rail"><div class="fillr" id="rFill"></div></div><input type="range" min="0" max="100" value="${F.lo}" id="sLo" aria-label="From %"><input type="range" min="0" max="100" value="${F.hi}" id="sHi" aria-label="To %"></div>
  <div class="presets">${[["Redo", 0, 54], ["Corrections", 55, 74], ["Sign-off", 75, 100], ["Top", 90, 100], ["All", 0, 100]].map(([n, a, b]) => `<button data-a="${a}" data-b="${b}">${n}<small>${a}–${b}</small></button>`).join("")}</div>`, (p) => {
  const lo = p.querySelector("#sLo"), hi = p.querySelector("#sHi");
  const sync = () => { if (+lo.value > +hi.value) [lo.value, hi.value] = [hi.value, lo.value]; F.lo = +lo.value; F.hi = +hi.value;
    p.querySelector("#rLo").textContent = F.lo; p.querySelector("#rHi").textContent = F.hi;
    const f = p.querySelector("#rFill"); f.style.left = F.lo + "%"; f.style.right = 100 - F.hi + "%"; drawHistory(); };
  lo.oninput = hi.oninput = sync; sync();
  p.querySelectorAll(".presets button").forEach((b) => (b.onclick = () => { lo.value = b.dataset.a; hi.value = b.dataset.b; sync(); }));
});
$("pPatient").onclick = (e) => { if (!HIST) return; const people = [...new Map(HIST.rows.map(who).map((p) => [p.last, p])).values()];
  pop(e.currentTarget, `<p class="pt">Patient</p><div class="seg"><button data-w="" class="${F.who ? "" : "on"}">All patients</button>${people.map((p) => `<button data-w="${esc(p.last)}" class="${F.who === p.last ? "on" : ""}">${esc(p.name)}, ${p.age}</button>`).join("")}</div>
  <p class="pt sp">Sex</p><div class="seg">${[["", "Any"], ["F", "Female"], ["M", "Male"]].map(([k, v]) => `<button data-s="${k}" class="${F.sex === k ? "on" : ""}">${v}</button>`).join("")}</div>
  <p class="pt sp">Age</p><div class="seg">${[["", "Any"], ["young", "Under 30"], ["mid", "30–59"], ["old", "60 +"]].map(([k, v]) => `<button data-a="${k}" class="${F.age === k ? "on" : ""}">${v}</button>`).join("")}</div>`, (p) => {
    const bind = (attr, key) => p.querySelectorAll(`[data-${attr}]`).forEach((b) => (b.onclick = () => { F[key] = b.dataset[attr]; p.querySelectorAll(`[data-${attr}]`).forEach((x) => x.classList.toggle("on", x === b)); drawHistory(); }));
    bind("w", "who"); bind("s", "sex"); bind("a", "age"); });
};
$("pSort").onclick = (e) => pop(e.currentTarget, `<p class="pt">Order</p>${Object.entries(SORTS).map(([k, v]) => `<button class="opt ${F.so === k ? "on" : ""}" data-v="${k}"><i></i>${v}</button>`).join("")}`, (p) => {
  p.querySelectorAll(".opt").forEach((b) => (b.onclick = () => { F.so = b.dataset.v; p.querySelectorAll(".opt").forEach((x) => x.classList.toggle("on", x === b)); drawHistory(); }));
});

// --- the patient model (an extra, behind "How did the patient do?") ---
function patient(w, se) {
  const P = w.patient, pass = (b) => b.kind === "check" ? b.now : b.kind === "counts" ? !b.counts.some((c) => c.value) : b.now == null ? null : b.kind === "seconds" ? b.now <= b.target : b.now >= b.target;
  const ok = P.filter((b) => pass(b) === true).length, pend = P.filter((b) => pass(b) === null).length;
  $("ptotal").textContent = ok; $("pof").textContent = `/${P.length}`; $("ppend").textContent = pend ? `${pend} pending` : "";
  $("pchecks").innerHTML = P.map((b) => { const r = pass(b); return `<div><i class="${r === true ? "ok" : r === null ? "pend" : "bad"}">${r === true ? "✓" : r === null ? "…" : "✗"}</i>${esc(b.label)}</div>`; }).join("");
  $("pnote").textContent = w.patient_note || "";
  $("rows-patient").innerHTML = P.map((b) => {
    let v = "", mid = "";
    if (b.kind === "seconds") { const c = b.now <= b.target ? COL.ok : COL.warn; v = `<div class="v" style="color:${c}">${b.now} s</div>`;
      const t = se ? se.turns.filter((x) => x.latency_s != null) : [];
      if (t.length) { const bw = 600 / t.length, mx = b.max, ty = 52 - b.target / mx * 48;
        mid = `<svg id="lat" viewBox="0 0 600 54" role="img" aria-label="Reply time per turn">${t.map((x, i) => { const h = x.latency_s / mx * 48; return `<rect x="${i * bw + bw * .38}" y="${52 - h}" width="${bw * .24}" height="${h}" rx="2" fill="${x.latency_s <= b.target ? COL.ok : COL.warn}"/>`; }).join("")}
          <line x1="0" x2="600" y1="${ty}" y2="${ty}" stroke="${COL.warn}" stroke-dasharray="5 5"/><text x="600" y="${ty - 4}" text-anchor="end" font-size="12" fill="${COL.warn}">target ${b.target} s</text></svg>`; }
      else mid = bar(b.now, b.max, c, [], b.target); }
    else if (b.kind === "check") { v = `<div class="v" style="color:${b.now ? COL.ok : COL.crit}">${b.now ? "✓" : "✗"}</div>`;
      mid = b.path ? `<div class="path">${b.path.map((x) => `<span>${esc(x)}</span>`).join("<b>→</b>")}</div>` : `<div>${esc(b.detail)}</div>`; }
    else if (b.kind === "counts") { const n = b.counts.reduce((a, c) => a + c.value, 0); v = `<div class="v" style="color:${n ? COL.crit : COL.ok}">${n ? "✗" : "✓"}</div>`;
      mid = `<div class="zeros">${b.counts.map((c) => `<div><b class="${c.value ? "bad" : ""}">${c.value}</b>${esc(c.label)}</div>`).join("")}</div>`; }
    else if (b.kind === "rating") { v = b.now == null ? `<div class="v pending">pending</div>` : `<div class="v">${b.now}</div>`; mid = bar(b.now, b.max, b.now != null && b.now >= b.target ? COL.ok : COL.warn, [], b.target, b.ref); }
    return `<div class="crow"><div>${esc(b.label)}</div>${mid}${v || "<div></div>"}</div>`; }).join("");
}

function coach(c) { $("coach").innerHTML = c ? coachHTML(c) : ""; $("coach-h").hidden = !c; }
function coachHTML(c) {
  const li = (arr, cls) => arr.map((x) => `<li class="${cls} ${x.critical ? "crit" : ""}"><span>${esc(x.text || x)}</span>${x.critical ? '<span class="tag">CRITICAL</span>' : ""}</li>`).join("");
  return `
    <div class="verdict"><span class="vchip">${esc(c.verdict)}</span><p>${esc(c.summary)}</p></div>
    <div class="coachgrid">
      <div class="box2"><h4><i class="dot ok"></i>Went well</h4><ul>${li(c.went_well, "ok")}</ul></div>
      <div class="box2"><h4><i class="dot warn"></i>Do better</h4><ul>${li(c.do_better, "warn")}</ul></div>
      <div class="box2"><h4><i class="dot bad"></i>You missed</h4><ul>${li(c.missed, "bad")}</ul></div>
    </div>
    <p class="cap head">Ask next time</p>
    <div class="asks">${c.ask_next_time.map((a, i) => `<div class="ask"><span class="n">${i + 1}</span><div><b>“${esc(a.ask)}”</b><p>${esc(a.why)}</p><small>${esc(a.source)}</small></div></div>`).join("")}</div>
    <div class="teach"><svg class="ic" viewBox="0 0 24 24" aria-hidden="true"><path d="M9 18h6M10 21h4M12 3a6 6 0 0 0-3.5 10.9c.6.5 1 1.2 1 2V17h5v-1.1c0-.8.4-1.5 1-2A6 6 0 0 0 12 3z"/></svg><div><b>Teaching point</b><p>${esc(c.teaching_point)}</p><small>${esc(c.source_note || "")}</small></div></div>`;
}

async function load() {
  const [se, an0, wk, hi, co] = (await Promise.allSettled(["session.json", "anamnesis_result.json", "walkthrough.json", "history.json", "coach_migraine.json"].map(get))).map((p) => p.status === "fulfilled" ? p.value : null);
  COACH = LIVE && !window.HOLD_EVAL ? null : co; coach(COACH);   // the pitch (HOLD_EVAL) always shows the prepared evaluation   // live: no prepared evaluation, the bars come from what was written
  const an = window.HOLD_EVAL ? an0 : evaluateSubmission(an0);
  if (wk) { student(wk, an); patient(wk, se); renderHistory(wk, hi); }
  parts(an);
  $("evalnote").textContent = window.HOLD_EVAL ? "" : an && an.sample_data === false ? "from your submission · rule based, AI review to come" : "sample data";
  $("evalnotep").textContent = [se, wk].some((x) => x && x.sample_data) ? "sample data" : "";
  grow($("pane-overview"));
  const s = document.querySelector("#curve .seg"); if (s) { s.style.transition = "none"; s.style.strokeDashoffset = 600; void s.getBoundingClientRect(); s.style.transition = ""; s.style.strokeDashoffset = 0; }
}

// The pitch (web/present sets HOLD_EVAL) shows one prepared page and one prepared evaluation, the same every run:
// the iPad's Submit (or Space) only starts the scan. Outside the pitch: the real page and the evaluation from it.
function pageSrc() { return window.HOLD_EVAL ? "data/mock_screen.png" : SUB && SUB.image ? `${SUB.image}?t=${Date.now()}` : ""; }

// --- Submit on the iPad: scripts/stage_server.py writes anamnesis_submitted.json ---
let SUB, EVALUATING = false, REACHED = 0;  // SUB: undefined = not polled yet, null = nothing submitted
function status() {
  $("status").textContent = SUB ? `Notes received ${hhmmss(SUB.received_at)}` : IPAD.ok ? `${IPAD.name} connected` : "iPad not connected";
  $("status").classList.toggle("got", !!SUB || IPAD.ok);
}
function waitingPage() {
  $("notepane").innerHTML = `<div class="ph">Your page appears here when you tap Submit on the iPad.</div>`;
  $("ring").className = "ring idle"; [...$("checklist").children].forEach((li) => li.classList.remove("done"));
  $("waitTitle").textContent = "Waiting for your notes"; $("waitText").textContent = "Tap Submit on the iPad";
}
function evaluate() {
  // the same sequence the iPad shows: submitting, then the page is read part by part, then on to the result
  EVALUATING = true; go("evaluating");
  $("notepane").innerHTML = pageSrc() ? `<img src="../hud/${esc(pageSrc())}" alt="Your notes from the iPad"><div class="scan"></div>` : `<div class="ph">Notes received</div><div class="scan"></div>`;
  const ring = $("ring"), items = [...$("checklist").children];
  ring.className = "ring"; items.forEach((li) => li.classList.remove("done"));
  $("waitTitle").textContent = "Submitting …"; $("waitText").textContent = "Your notes from the iPad";
  const at = (ms, f) => setTimeout(f, ms);
  at(700, () => { items[0].classList.add("done"); $("waitTitle").textContent = "Evaluating …"; $("waitText").textContent = `Received ${hhmmss(SUB.received_at)}`; $("notepane").classList.add("scanning"); });
  at(1600, () => items[1].classList.add("done"));
  at(2500, () => items[2].classList.add("done"));
  at(3200, () => { items[3].classList.add("done"); $("notepane").classList.remove("scanning"); ring.classList.add("done"); $("waitTitle").textContent = "Evaluated"; $("waitText").textContent = "Opening your evaluation"; });
  at(4400, () => { EVALUATING = false; if (!window.HOLD_EVAL) go("result"); });   // the pitch (web/present) holds here until its next click
}
// live: Start notes on the iPad starts the conversation here (scripts/stage_server.py /api/start)
let STARTED;   // undefined until the first poll: an earlier start is not replayed
function startFromIpad() {
  IPAD.skip = true;   // the iPad just reached us: it is connected
  if (!$("step-interview").classList.contains("on")) go("interview");
  let n = 0; const t = setInterval(() => {   // Emma may still be loading: try until she has started (30 s at most)
    if ($("startover").hidden || ++n > 60) return clearInterval(t);
    if (avatar() && avatar().getElementById("startDemo")) $("startConvo").click();
  }, 500);
}
async function poll() {
  let st = null; try { st = await get("conversation_start.json"); } catch (e) {}
  if (st && STARTED !== undefined && st.at !== STARTED && LIVE && (!SESSION || !st.code || st.code === SESSION.code)) startFromIpad();
  STARTED = st ? st.at : null;
  let s = null;
  try { s = await get("anamnesis_submitted.json"); } catch (e) {}
  if (s && SESSION && s.code && s.code !== SESSION.code && !window.HOLD_EVAL) s = null;  // another session's notes
  const first = SUB === undefined, changed = s && (!SUB || s.received_at !== SUB.received_at);
  SUB = s; status();
  if (changed && !first && !window.HOLD_EVAL) evaluate();  // a new Submit while the page is open (the pitch plays it on its own click)
}

// demo (default) or live: chosen when the server starts (scripts/stage_server.py --live), no switch on the page
let LIVE = false;
cases(); applyLang();
fetch("/api/mode").then((r) => r.json()).then((m) => { LIVE = m.mode === "live"; }).catch(() => {})
  .then(session).then(ipad).then(() => go(location.hash.slice(1) || "case"));
poll(); setInterval(poll, 300); setInterval(() => ipad().then(status), 3000);
