// The website as a guided flow: case → interview → evaluating → your evaluation. Rendering ported from web/hud/stage.html,
// same data contract (web/hud/HANDOFF.md). Submit on the iPad (POST /api/anamnesis) moves the flow on by itself.
const q = new URLSearchParams(location.search);
const $ = (id) => document.getElementById(id);
const DATA = "../hud/data/";
const get = async (n) => { const r = await fetch(DATA + n + "?t=" + Date.now()); if (!r.ok) throw r.status; return r.json(); };
const COL = { ok: "#12925a", warn: "#b26a00", crit: "#a62cc0", neutral: "#9aa3b5", text: "#0c1633", muted: "#5b6478" };
const pct = (v, max) => Math.max(0, Math.min(100, v / max * 100));
const tone = (v, max = 100) => v / max < .5 ? COL.crit : v / max < .75 ? COL.warn : COL.ok;
const esc = (s) => String(s ?? "").replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]));
const hhmmss = (iso) => (iso || "").slice(11, 19);
const STEPS = ["case", "interview", "evaluating", "result"];

// --- prepared cases (cases/*.toml). shortcut: listed here by hand; "Random" will later draw from the generated case dataset ---
const CASES = [
  { id: "migraine", name: "Clarke, Emma", initials: "EC", meta: "F · 28 · GP practice, same day", complaint: "Headache with visual disturbance",
    persona: "irritable lawyer", ddx: ["Migraine with aura", "Medication-overuse headache", "Tension-type headache", "TIA"], ready: true },
  { id: "miller", name: "Miller, Robert", initials: "RM", meta: "M · 65 · Emergency department", complaint: "Chest pain at rest",
    persona: "downplayer", ddx: ["Acute coronary syndrome", "Aortic dissection", "Pulmonary embolism", "Pericarditis"], ready: false },
];
let CASE = CASES[0];
function cases() {
  $("cases").innerHTML = CASES.map((c) => `<button class="casecard ${c.id === CASE.id ? "picked" : ""}" data-case="${c.id}" ${c.ready ? "" : "disabled"}>
      <div class="avatar" aria-hidden="true">${c.initials}</div>
      <div class="who"><b>${esc(c.name)}</b><span>${esc(c.meta)}</span><span class="tagline">${esc(c.complaint)} · persona: ${esc(c.persona)}</span>
        <span class="ddx">${c.ddx.map((d) => `<i>${esc(d)}</i>`).join("")}</span></div>
      <span class="state">${c.ready ? (c.id === CASE.id ? "Selected" : "Select") : "Avatar coming"}</span></button>`).join("");
  document.querySelectorAll("[data-case]").forEach((b) => (b.onclick = () => { CASE = CASES.find((c) => c.id === b.dataset.case); cases(); }));
}
$("random").onclick = () => {  // shortcut: picks a prepared case; later a random one from the dataset (LLM cases backed by real diagnoses)
  const ready = CASES.filter((c) => c.ready); CASE = ready[Math.floor(Math.random() * ready.length)]; cases(); go("interview");
};

// --- steps ---
function go(step) {
  if (!STEPS.includes(step)) step = "case";
  const i = STEPS.indexOf(step);
  document.querySelectorAll(".step").forEach((s) => s.classList.toggle("on", s.id === "step-" + step));
  document.querySelectorAll(".steps li").forEach((li, j) => {
    li.classList.toggle("on", j === i); li.classList.toggle("done", j < i);
    li.tabIndex = j < i ? 0 : -1; if (j === i) li.setAttribute("aria-current", "step"); else li.removeAttribute("aria-current");
  });
  if (location.hash !== "#" + step) history.replaceState(null, "", location.search + "#" + step);
  if (step === "interview" && !$("patientpane").firstChild) patientPane();
  if (step === "result") { load(); window.scrollTo(0, 0); }
}
document.querySelectorAll("[data-go]").forEach((b) => (b.onclick = () => go(b.dataset.go)));
document.querySelectorAll(".steps li").forEach((li) => (li.onclick = li.onkeydown = (e) => {
  if (e.type === "keydown" && e.key !== "Enter") return;
  if (li.classList.contains("done")) go(li.dataset.step);
}));

// --- sidebar in the result: overview, history, the patient model ---
function pane(name, jump) {
  document.querySelectorAll(".side a").forEach((x) => x.classList.toggle("on", x.dataset.pane === name && (x.dataset.jump || "") === (jump || "")));
  document.querySelectorAll(".pane").forEach((p) => (p.hidden = p.id !== "pane-" + name));
  if (jump) $(jump + "-h").scrollIntoView({ behavior: "smooth" });
  if (name === "model") grow($("pane-model"));
}
document.querySelectorAll(".side a").forEach((a) => (a.onclick = (e) => { e.preventDefault(); pane(a.dataset.pane, a.dataset.jump); }));
document.querySelectorAll("[data-nav]").forEach((a) => (a.onclick = (e) => { e.preventDefault(); const [s, p] = a.dataset.nav.split(":"); go(s); if (p) pane(p); }));

// --- the live patient: the avatar app (frontend/patient_sit.html); its test controls stay behind the magic wand ---
function patientPane() {
  let saved = null; try { if (q.get("app")) localStorage.setItem("vipApp", q.get("app")); saved = localStorage.getItem("vipApp"); } catch (e) {}
  const src = q.get("app") || saved || "../../frontend/patient_sit.html";
  $("patientpane").innerHTML = `<iframe src="${esc(src)}" allow="microphone; autoplay" title="Emma Clarke, the virtual patient"></iframe>`;
  $("patientpane").querySelector("iframe").onload = () => controls(false);
  if (new URL(src, location.href).origin !== location.origin) return;  // another server: no CORS for a check, trust the URL
  // shortcut: a 404 inside an iframe looks like a page; check with HEAD until the avatar branch is merged
  fetch(src, { method: "HEAD" }).then((r) => { if (!r.ok) throw 0; }).catch(() => {
    $("patientpane").innerHTML = `<div class="ph">Emma is not on this branch yet<br><small>pass ?app=&lt;avatar app url&gt;</small></div>`;
  });
}
let SHOW_CONTROLS = false;
function controls(show) {
  // hide or show the avatar page's test panels; only possible when it is served from the same address (stage_server /frontend/)
  SHOW_CONTROLS = show; $("wand").setAttribute("aria-pressed", show);
  try {
    const d = $("patientpane").querySelector("iframe").contentDocument;
    let st = d.getElementById("vip-hide"); if (!st) { st = d.createElement("style"); st.id = "vip-hide"; d.head.append(st); }
    st.textContent = show ? "" : "#panel, #log, #status { display: none !important; }";
  } catch (e) { $("wand").title = "Test controls: only when the avatar page is served by the stage server"; }
}
$("wand").onclick = () => controls(!SHOW_CONTROLS);

// --- bars and curve ---
function bar(now, max, c, past = [], target = null, ref = null) {
  return `<div class="track">${now == null ? `<div class="fill pending" style="width:100%"></div>` : `<div class="fill" data-now="${pct(now, max)}" data-tone="${c}"></div>`}
    ${past.filter((x) => x != null).map((x) => `<div class="ghost" style="left:calc(${pct(x, max)}% - 1px)"></div>`).join("")}
    ${target != null ? `<div class="target" style="left:${pct(target, max)}%"></div>` : ""}
    ${ref ? `<div class="ref" style="left:${pct(ref.value, max)}%"></div><div class="reflabel" style="left:${pct(ref.value, max)}%">${esc(ref.name)} ${ref.value}</div>` : ""}</div>`;
}
function grow(scope, from = 0) {  // replay every bar from the last session to today
  scope.querySelectorAll(".fill[data-now]").forEach((f) => {
    f.style.transition = "none"; f.style.width = from + "%"; f.style.background = COL.neutral; void f.offsetWidth;
    f.style.transition = ""; f.style.width = f.dataset.now + "%"; f.style.background = f.dataset.tone;
  });
}
function curve(hist, now) {
  const pts = [...hist, now], n = pts.length, X = (i) => 24 + i * (552 / Math.max(1, n - 1)), Y = (v) => 118 - v * 0.98, base = 118;
  const line = pts.map((v, i) => `${X(i)},${Y(v)}`).join(" ");
  let g = `<defs><linearGradient id="cfill" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="${COL.ok}" stop-opacity=".18"/><stop offset="1" stop-color="${COL.ok}" stop-opacity="0"/></linearGradient></defs>
    <line x1="0" x2="600" y1="${base}" y2="${base}" stroke="#e6e9f0"/><polygon points="${X(0)},${base} ${line} ${X(n - 1)},${base}" fill="url(#cfill)"/>`;
  for (let i = 1; i < n; i++) g += `<line class="${i === n - 1 ? "seg" : ""}" x1="${X(i - 1)}" y1="${Y(pts[i - 1])}" x2="${X(i)}" y2="${Y(pts[i])}" stroke="${i === n - 1 ? COL.ok : COL.neutral}" stroke-width="3" stroke-linecap="round"/>`;
  pts.forEach((v, i) => { const last = i === n - 1, a = i === 0 ? "start" : last ? "end" : "middle", dx = i === 0 ? -8 : last ? 8 : 0;
    g += (last ? `<circle cx="${X(i)}" cy="${Y(v)}" r="13" fill="${COL.ok}" opacity=".15"/>` : "") +
      `<circle cx="${X(i)}" cy="${Y(v)}" r="${last ? 7 : 5}" fill="${last ? COL.ok : "#fff"}" stroke="${last ? COL.ok : COL.neutral}" stroke-width="2.5"/>
      <text x="${X(i)}" y="${Y(v) - 15}" text-anchor="${a}" dx="${dx}" font-size="${last ? 16 : 13}" font-weight="600" fill="${last ? COL.text : COL.muted}">${Math.round(v)}</text>
      <text x="${X(i)}" y="142" text-anchor="${a}" dx="${dx}" font-size="12" fill="${COL.muted}">${last ? "Today" : i + 1}</text>`; });
  $("curve").innerHTML = g;
  const d = Math.round(now - (hist.length ? hist[hist.length - 1] : now));
  $("delta").textContent = hist.length ? `${d >= 0 ? "▲ +" : "▼ "}${d} vs last session` : "";
}

// --- the student ---
function missingFor(b, an) {
  const m = b.missing_items ? b.missing_items.map((x) => ({ short: x.label, critical: x.critical }))
    : !an || !b.missing_status ? [] : an.fields.filter((f) => b.missing_status.includes(f.status)).sort((x, y) => (y.critical | 0) - (x.critical | 0));
  if (!m.length) return "";
  return `<div class="miss">missing: ${m.slice(0, 3).map((f) => `<b class="${f.critical ? "c" : ""}">${esc(f.short || f.label)}</b>`).join(", ")}${m.length > 3 ? ` <span>+${m.length - 3}</span>` : ""}</div>`;
}
function student(w, an) {
  if (an) { const F = an.fields.filter((f) => f.field !== "assessment"), el = F.filter((f) => ["documented", "not_documented", "documented_wrong"].includes(f.status));
    w.student.forEach((b) => { if (b.compute === "asked") b.now = Math.round(100 * el.length / F.length);
      if (b.compute === "written" && el.length) b.now = Math.round(100 * el.filter((f) => f.status === "documented").length / el.length); });
    const nc = an.fields.filter((f) => f.critical && f.status !== "documented").length;
    $("critn").textContent = nc ? `${nc} critical missing` : ""; }
  $("rows-student").innerHTML = w.student.map((b) => `<div class="crow"><div>${esc(b.label)}</div>${bar(b.now, 100, tone(b.now), (b.past || []).slice(-1))}<div class="v" style="color:${tone(b.now)}">${b.now}%</div>${missingFor(b, an)}</div>`).join("");
  const mean = (a) => a.reduce((x, y) => x + y, 0) / a.length, now = mean(w.student.map((b) => b.now)), k = Math.min(...w.student.map((b) => (b.past || []).length));
  $("total").textContent = Math.round(now);
  curve([...Array(k).keys()].map((j) => mean(w.student.map((b) => b.past[j]))), now);
  $("curvenote").textContent = w.past_label || "";
}
function parts(an) {
  // every part of the template: from what the iPad sent when there is a submission, else the sample evaluation
  if (!an) return;
  const sent = SUB && SUB.notes && Object.keys(SUB.notes).length ? SUB.notes : null;
  $("parts").innerHTML = an.fields.map((f) => {
    const text = sent ? (sent[f.field] || "").trim() : (f.status === "documented" ? f.text || "" : "");
    const st = sent ? (text ? "documented" : f.status === "not_asked" ? "not_asked" : "not_documented") : f.status;
    const [cls, icon, word] = st === "documented" ? ["ok", "✓", ""] : st === "not_asked" ? ["bad", "✗", "never asked"] : ["warn", "✎", "asked, not written down"];
    return `<div class="part ${cls}"><i>${icon}</i><b>${esc(f.label)}</b><span class="t">${text ? esc(text) : word}</span>${f.critical && st !== "documented" ? '<span class="tag">CRITICAL</span>' : "<span></span>"}</div>`;
  }).join("");
  $("notesimg").innerHTML = SUB && SUB.image ? `<img src="../hud/${esc(SUB.image)}?t=${Date.now()}" alt="Your notes as sent from the iPad">` : `<div class="ph">Your page appears here after Submit on the iPad.</div>`;
}
function history(w, h) {
  if (!w || !h) return;
  const mean = (a) => a.reduce((x, y) => x + y, 0) / a.length;
  const rows = h.sessions.map((s, j) => ({ ...s, score: Math.round(mean(w.student.map((b) => b.past[j]))) }));
  rows.push({ date: "Today", case: "Emma Clarke, 28 · headache", persona: "irritable lawyer", score: Math.round(mean(w.student.map((b) => b.now))), comment: "This session", today: true });
  $("history").innerHTML = rows.reverse().map((r) => `<div class="hrow ${r.today ? "today" : ""}"><div class="d">${esc(r.date)}</div>
    <div class="c"><b>${esc(r.case)}</b><span>persona: ${esc(r.persona)} · ${esc(r.comment)}</span></div>
    <div class="s" style="color:${tone(r.score)}">${r.score}</div><div class="k">${r.critical ? `<span class="chip bad">${r.critical} critical missing</span>` : ""}</div></div>`).join("");
  $("histnote").textContent = h.sample_data ? "Sample data" : "";
}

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

async function load() {
  const [se, an, wk, hi] = (await Promise.allSettled(["session.json", "anamnesis_result.json", "walkthrough.json", "history.json"].map(get))).map((p) => p.status === "fulfilled" ? p.value : null);
  if (wk) { student(wk, an); patient(wk, se); history(wk, hi); }
  parts(an);
  const sample = [se, an, wk].some((x) => x && x.sample_data) ? "Sample data" : "";
  $("evalnote").textContent = sample; $("evalnotep").textContent = sample;
  grow($("pane-overview"));
  const s = document.querySelector("#curve .seg"); if (s) { s.style.transition = "none"; s.style.strokeDashoffset = 600; void s.getBoundingClientRect(); s.style.transition = ""; s.style.strokeDashoffset = 0; }
}

// --- the iPad link: scripts/stage_server.py writes anamnesis_submitted.json when the app submits ---
let SUB;  // undefined = not polled yet, null = nothing submitted
function status() {
  $("status").textContent = SUB ? `Notes received ${hhmmss(SUB.received_at)}` : "Waiting for the iPad";
  $("status").classList.toggle("got", !!SUB);
}
function evaluate() {
  // the same sequence the iPad shows: submitting, then the page is read part by part, then on to the result
  go("evaluating");
  $("notepane").innerHTML = SUB.image ? `<img src="../hud/${esc(SUB.image)}?t=${Date.now()}" alt="Your notes from the iPad"><div class="scan"></div>` : `<div class="ph">Notes received</div><div class="scan"></div>`;
  const ring = $("ring"), items = [...$("checklist").children];
  ring.classList.remove("done"); items.forEach((li) => li.classList.remove("done"));
  $("waitTitle").textContent = "Submitting …"; $("waitText").textContent = "Your notes from the iPad";
  const at = (ms, f) => setTimeout(f, ms);
  at(700, () => { items[0].classList.add("done"); $("waitTitle").textContent = "Evaluating …"; $("waitText").textContent = `Received ${hhmmss(SUB.received_at)}`; $("notepane").classList.add("scanning"); });
  at(1600, () => items[1].classList.add("done"));
  at(2500, () => items[2].classList.add("done"));
  at(3200, () => { items[3].classList.add("done"); $("notepane").classList.remove("scanning"); ring.classList.add("done"); $("waitTitle").textContent = "Evaluated"; $("waitText").textContent = "Opening your evaluation"; });
  at(4400, () => go("result"));
}
async function poll() {
  let s = null;
  try { s = await get("anamnesis_submitted.json"); } catch (e) {}
  const first = SUB === undefined, changed = s && (!SUB || s.received_at !== SUB.received_at);
  SUB = s; status();
  if (changed && !first) evaluate();  // a new Submit while the page is open
}

cases();
go(location.hash.slice(1) || "case");
poll(); setInterval(poll, 700);
