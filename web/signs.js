// Clinical signs on the avatar face: presets, capture playback, clinical state timeline, logging.
//
// Pain face anchored to pain related facial action units (as in pain scoring), mapped to ARKit blendshapes:
//   AU4 brow lowerer      -> browDownLeft/Right
//   AU6 cheek raiser      -> cheekSquintLeft/Right
//   AU7 lid tightener     -> eyeSquintLeft/Right
//   AU9 nose wrinkler     -> noseSneerLeft/Right
//   AU10 upper lip raiser -> mouthUpperUpLeft/Right   (mouth: only when not speaking)
//   AU43 eyes closed      -> eyeBlinkLeft/Right
// Only the upper face is driven while the patient speaks; the mouth belongs to lip sync.

export const UPPER_FACE = [
  "browDownLeft", "browDownRight", "browInnerUp", "browOuterUpLeft", "browOuterUpRight",
  "cheekSquintLeft", "cheekSquintRight", "eyeSquintLeft", "eyeSquintRight",
  "eyeBlinkLeft", "eyeBlinkRight", "eyeWideLeft", "eyeWideRight", "noseSneerLeft", "noseSneerRight",
];

const both = (base, v) => ({ [base + "Left"]: v, [base + "Right"]: v });

export const PRESETS = {
  pain_face: {
    label: "Pain face (AU4, 6, 7, 9, 43)", meaning: "Ongoing pain",
    shapes: { ...both("browDown", 0.7), ...both("cheekSquint", 0.55), ...both("eyeSquint", 0.6),
              ...both("noseSneer", 0.45), ...both("eyeBlink", 0.3), ...both("mouthUpperUp", 0.25) },
  },
  photophobia: {
    label: "Photophobia: squint, turn away from light", meaning: "Migraine, light sensitivity",
    shapes: { ...both("eyeSquint", 0.85), ...both("eyeBlink", 0.55), ...both("browDown", 0.45) },
    look: [0.92, 0.25],  // gaze aversion: look to the upper right edge of the screen
  },
  nausea: {
    label: "Nausea: lips pressed, eyes down, brow raised", meaning: "Migraine associated nausea",
    shapes: { ...both("mouthPress", 0.5), browInnerUp: 0.35, eyesLookDown: 0.45, ...both("eyeSquint", 0.3) },
  },
  wince: {
    label: "Wince at loud voice", meaning: "Phonophobia",
    shapes: { ...both("eyeBlink", 0.9), ...both("browDown", 0.6), ...both("noseSneer", 0.3) },
    durationMs: 900,
  },
  tearful: {
    label: "Anxious, eyes welling up", meaning: "Health anxiety, unaddressed concern",
    shapes: { browInnerUp: 0.75, ...both("eyeWide", 0.2), ...both("mouthFrown", 0.35), ...both("eyeSquint", 0.2) },
  },
  gaze_aversion: {
    label: "Gaze aversion", meaning: "Shame or downplaying (e.g. smoking question)",
    shapes: { eyesLookDown: 0.5 }, look: [0.15, 0.85], durationMs: 2500,
  },
};

export class SignEngine {
  constructor(head, logEl) {
    this.head = head;
    this.logEl = logEl;
    this.active = new Map();     // id -> {shapes, start, fadeMs, until}
    this.capture = null;         // {names, frames, fps, start, loop}
    this.speaking = false;       // when true, mouth shapes are left to lip sync
    this.t0 = performance.now();
    this.events = [];
    this.applied = new Set();
    requestAnimationFrame(() => this.tick());
  }

  log(id, source, extra = "") {
    const t = ((performance.now() - this.t0) / 1000).toFixed(1);
    const label = PRESETS[id]?.label ?? id;
    this.events.push({ t: Number(t), sign: id, source, extra });
    if (this.logEl) this.logEl.insertAdjacentHTML("afterbegin", `<div><b>${t}s</b> ${label} <i>${source}</i> ${extra}</div>`);
  }

  show(id, source = "manual") {
    const p = PRESETS[id];
    if (!p) return;
    const now = performance.now();
    this.active.set(id, { shapes: p.shapes, start: now, fadeMs: 600, until: p.durationMs ? now + p.durationMs : Infinity });
    if (p.look) this.head.lookAt(window.innerWidth * p.look[0], window.innerHeight * p.look[1], p.durationMs ?? 3000);
    this.log(id, source);
  }

  hide(id) { const a = this.active.get(id); if (a) a.until = performance.now(); }
  clear() { for (const id of this.active.keys()) this.hide(id); this.capture = null; }

  playCapture(data, name, loop = false) {
    this.capture = { ...data, start: performance.now(), loop, name };
    this.log("capture:" + name, "recording", `${data.frames.length} frames`);
  }

  tick() {
    const now = performance.now();
    const target = {};
    for (const [id, a] of this.active) {
      const fadeIn = Math.min(1, (now - a.start) / a.fadeMs);
      const fadeOut = a.until === Infinity ? 1 : Math.max(0, 1 - (now - a.until) / a.fadeMs);
      const w = Math.min(fadeIn, fadeOut);
      if (w <= 0 && now > a.until) { this.active.delete(id); continue; }
      for (const [k, v] of Object.entries(a.shapes)) target[k] = Math.max(target[k] ?? 0, v * w);
    }
    if (this.capture) {
      const c = this.capture;
      let i = Math.floor(((now - c.start) / 1000) * c.fps);
      if (i >= c.frames.length) { if (c.loop) { c.start = now; i = 0; } else { this.capture = null; } }
      if (this.capture) c.names.forEach((n, j) => { target[n] = Math.max(target[n] ?? 0, c.frames[i][j]); });
    }
    for (const k of Object.keys(target)) {
      if (this.speaking && k.startsWith("mouth")) continue;
      this.head.setFixedValue(k, target[k]);
      this.applied.add(k);
    }
    for (const k of this.applied) if (!(k in target)) { this.head.setFixedValue(k, null); this.applied.delete(k); }
    requestAnimationFrame(() => this.tick());
  }
}

// Clinical state over time (demo speed: 1 clinical minute = `secPerMin` real seconds).
export class StateTimeline {
  constructor(engine, schedule, secPerMin = 10) {
    this.engine = engine; this.schedule = schedule; this.secPerMin = secPerMin;
    this.done = new Set(); this.flags = new Set(); this.start = null;
  }
  begin() { this.start = performance.now(); this.timer = setInterval(() => this.step(), 250); }
  flag(f) { this.flags.add(f); this.engine.log("intervention:" + f, "student"); }
  minutes() { return this.start ? (performance.now() - this.start) / 1000 / this.secPerMin : 0; }
  step() {
    const m = this.minutes();
    for (const [i, e] of this.schedule.entries()) {
      if (this.done.has(i) || m < e.atMin) continue;
      if (e.unless && this.flags.has(e.unless)) { this.done.add(i); continue; }
      this.done.add(i);
      e.hide ? this.engine.hide(e.sign) : this.engine.show(e.sign, `state, minute ${e.atMin}`);
    }
  }
}

// Case 2 (migraine): photophobia from the start, nausea peaks at minute 5 to 8 unless an antiemetic is offered.
export const MIGRAINE_SCHEDULE = [
  { atMin: 0, sign: "photophobia" },
  { atMin: 0.2, sign: "pain_face" },
  { atMin: 5, sign: "nausea", unless: "antiemetic" },
  { atMin: 8, sign: "nausea", hide: true },
];
