// The website: tabs instead of the pitch keys. Rendering ported from web/hud/stage.html (same data contract, see web/hud/HANDOFF.md).
const q = new URLSearchParams(location.search);
const $ = (id) => document.getElementById(id);
const DATA = "../hud/data/";
const get = async (n) => { const r = await fetch(DATA + n + "?t=" + Date.now()); if (!r.ok) throw r.status; return r.json(); };
const COL = { ok: "#36b176", warn: "#c99322", crit: "#c95ae8", neutral: "#8a8fb8", text: "#f4f5fb", muted: "#a9adcf" };
const pct = (v, max) => Math.max(0, Math.min(100, v / max * 100));
const tone = (v, max = 100) => v / max < .5 ? COL.crit : v / max < .75 ? COL.warn : COL.ok;
const esc = (s) => String(s ?? "").replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]));

// --- tabs (the URL hash keeps the tab on reload) ---
function show(tab) {
  if (!$("tab-" + tab)) tab = "patient";
  document.querySelectorAll(".tab").forEach((t) => t.classList.toggle("on", t.id === "tab-" + tab));
  document.querySelectorAll("nav button").forEach((b) => b.setAttribute("aria-selected", b.dataset.tab === tab));
  if (location.hash !== "#" + tab) history.replaceState(null, "", "#" + tab + location.search);
  if (tab === "patient" && !$("patientpane").firstChild) patientPane();
}
document.querySelectorAll("nav button").forEach((b) => (b.onclick = () => show(b.dataset.tab)));

// --- the live patient: the avatar app (frontend/patient_sit.html on feature/sitting-patient-anims) ---
function patientPane() {
  const src = q.get("app") || "../../frontend/patient_sit.html";
  $("patientpane").innerHTML = `<iframe src="${esc(src)}" allow="microphone; autoplay" title="Live patient"></iframe>`;
  // shortcut: no way to tell a 404 inside the iframe apart from a page; check with a HEAD first, until the avatar branch is merged
  fetch(src, { method: "HEAD" }).then((r) => { if (!r.ok) throw 0; }).catch(() => {
    $("patientpane").innerHTML = `<div class="ph">Live patient<br><small>frontend/patient_sit.html is not on this branch yet, or pass ?app=&lt;avatar app url&gt;</small></div>`;
  });
}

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
  let g = `<defs><linearGradient id="cfill" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="${COL.ok}" stop-opacity=".35"/><stop offset="1" stop-color="${COL.ok}" stop-opacity="0"/></linearGradient></defs>
    <line x1="0" x2="600" y1="${base}" y2="${base}" stroke="rgba(255,255,255,.12)"/><polygon points="${X(0)},${base} ${line} ${X(n - 1)},${base}" fill="url(#cfill)"/>`;
  for (let i = 1; i < n; i++) g += `<line class="${i === n - 1 ? "seg" : ""}" x1="${X(i - 1)}" y1="${Y(pts[i - 1])}" x2="${X(i)}" y2="${Y(pts[i])}" stroke="${i === n - 1 ? COL.ok : COL.neutral}" stroke-width="3" stroke-linecap="round"/>`;
  pts.forEach((v, i) => { const last = i === n - 1, a = i === 0 ? "start" : last ? "end" : "middle", dx = i === 0 ? -8 : last ? 8 : 0;
    g += (last ? `<circle cx="${X(i)}" cy="${Y(v)}" r="14" fill="${COL.ok}" opacity=".22"/>` : "") +
      `<circle cx="${X(i)}" cy="${Y(v)}" r="${last ? 7 : 5}" fill="${last ? COL.ok : "#1d2263"}" stroke="${last ? COL.ok : COL.neutral}" stroke-width="2.5"/>
      <text x="${X(i)}" y="${Y(v) - 16}" text-anchor="${a}" dx="${dx}" font-size="${last ? 17 : 13}" font-weight="700" fill="${last ? COL.text : COL.muted}">${Math.round(v)}</text>
      <text x="${X(i)}" y="142" text-anchor="${a}" dx="${dx}" font-size="13" fill="${COL.muted}">${last ? "Today" : i + 1}</text>`; });
  $("curve").innerHTML = g;
  const d = Math.round(now - (hist.length ? hist[hist.length - 1] : now));
  $("delta").textContent = hist.length ? `${d >= 0 ? "▲ +" : "▼ "}${d} vs last session` : "";
}

// --- screen 1: the student ---
function missingFor(b, an) {
  const m = b.missing_items ? b.missing_items.map((x) => ({ short: x.label, critical: x.critical }))
    : !an || !b.missing_status ? [] : an.fields.filter((f) => b.missing_status.includes(f.status)).sort((x, y) => (y.critical | 0) - (x.critical | 0));
  if (!m.length) return "";
  return `<div class="miss">missing: ${m.slice(0, 3).map((f) => `<b class="${f.critical ? "c" : ""}">${esc(f.short || f.label)}</b>`).join(", ")}${m.length > 3 ? ` <span>+${m.length - 3}</span>` : ""}</div>`;
}
function student(w, an) {
  // Questioning and Documentation come from the evaluated note, so the numbers always match the missing lists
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

// --- screen 2: the patient model ---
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
      mid = b.path ? `<div class="path">${b.path.map((x) => `<span>${esc(x)}</span>`).join("<b>→</b>")}</div>` : `<div style="color:var(--muted)">${esc(b.detail)}</div>`; }
    else if (b.kind === "counts") { const n = b.counts.reduce((a, c) => a + c.value, 0); v = `<div class="v" style="color:${n ? COL.crit : COL.ok}">${n ? "✗" : "✓"}</div>`;
      mid = `<div class="zeros">${b.counts.map((c) => `<div><b class="${c.value ? "bad" : ""}">${c.value}</b>${esc(c.label)}</div>`).join("")}</div>`; }
    else if (b.kind === "rating") { v = b.now == null ? `<div class="v pending">pending</div>` : `<div class="v">${b.now}</div>`; mid = bar(b.now, b.max, b.now != null && b.now >= b.target ? COL.ok : COL.warn, [], b.target, b.ref); }
    return `<div class="crow"><div>${esc(b.label)}</div>${mid}${v || "<div></div>"}</div>`; }).join("");
}

async function load() {
  // session.json (reply times) · anamnesis_result.json (evaluated note) · walkthrough.json (criteria); "Sample data" if any is a sample
  const [se, an, wk] = (await Promise.allSettled(["session.json", "anamnesis_result.json", "walkthrough.json"].map(get))).map((p) => p.status === "fulfilled" ? p.value : null);
  if (wk) { student(wk, an); patient(wk, se); }
  const sample = [se, an, wk].some((x) => x && x.sample_data) ? "Sample data" : "";
  $("evalnote").textContent = sample; $("evalnotep").textContent = sample;
  grow($("tab-model"));
}

// --- the iPad link: scripts/stage_server.py writes anamnesis_submitted.json when the app sends ---
let SUB;
function notePane(src) {
  $("notepane").innerHTML = `<img src="${src ? "../hud/" + esc(src) + "?t=" + Date.now() : DATA + "app_screenshot.png"}" alt="Your notes from the iPad"><div class="scan"></div>`;
  $("notepane").querySelector("img").onerror = (e) => { e.target.outerHTML = `<div class="ph">Anamnesis app<br><small>your page appears here when you tap Send on the iPad</small></div>`; };
}
function waiting() {
  $("tab-you").classList.add("waiting"); notePane();
  $("notepane").insertAdjacentHTML("beforeend", `<div class="wait"><div><b>Waiting for your notes</b>tap <i>Send</i> on the iPad</div></div>`);
  $("scanstate").textContent = "waiting"; $("scanstate").classList.add("busy");
  $("status").textContent = "Waiting for the iPad"; $("status").classList.remove("got");
}
function receive(s) {
  const t = (s.received_at || "").slice(11, 19);
  show("you"); notePane(s.image); load();
  $("status").textContent = `Notes received ${t}`; $("status").classList.add("got");
  $("notepane").insertAdjacentHTML("beforeend", `<div class="gotit">✓ Received ${t}</div>`);
  const g = $("notepane").querySelector(".gotit"); requestAnimationFrame(() => g.classList.add("on"));
  setTimeout(() => {
    g.classList.remove("on"); $("notepane").classList.add("scanning");
    $("scanstate").textContent = "reading your notes"; $("scanstate").classList.add("busy");
    setTimeout(() => { $("notepane").classList.remove("scanning"); $("scanstate").textContent = `received ${t} · read`; $("scanstate").classList.remove("busy");
      $("tab-you").classList.remove("waiting"); grow($("tab-you")); }, 2400);
  }, 1100);
}
async function poll() {
  try { const s = await get("anamnesis_submitted.json"); if (!SUB || s.received_at !== SUB.received_at) { const first = SUB === undefined; SUB = s; first ? reveal(s) : receive(s); } }
  catch (e) { if (SUB !== null) { SUB = null; waiting(); } }
}
function reveal(s) {  // already received before the page opened: show the result without the animation
  notePane(s.image); $("tab-you").classList.remove("waiting");
  $("scanstate").textContent = `received ${(s.received_at || "").slice(11, 19)} · read`;
  $("status").textContent = `Notes received ${(s.received_at || "").slice(11, 19)}`; $("status").classList.add("got");
}

show(location.hash.slice(1) || "patient");
load().then(() => grow($("tab-you")));
poll(); setInterval(poll, 700);
