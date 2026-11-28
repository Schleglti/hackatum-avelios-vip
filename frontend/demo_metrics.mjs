// demo_metrics.mjs — conversation timer and reply latency for the live demo.
//
// Latency as defined in docs/benchmark.md: end of the student's speech -> start of Emma's speech, per turn,
// reported as median, 90th percentile and maximum. Targets: stage line 1.2 s (web/hud/data/session.json,
// pitch "Fast enough?"); benchmark for Emma: median <= 0.9 s, p90 <= 2.0 s, no turn > 3 s.
//
// End of speech comes from the microphone level (VoiceActivity), because the browser's speech recogniser
// reports text late; if the level is not available, the time of the last recognised word is used.
// Each turn also records the part that is acted on purpose (hesitation before "...The pill"), so system
// delay and designed pauses can be told apart.

export const TARGET_S = 1.2;            // stage target line
export const BENCH = { median: 0.9, p90: 2.0, max: 3.0 };

const q = (xs, p) => {
  if (!xs.length) return null;
  const s = [...xs].sort((a, b) => a - b), i = (s.length - 1) * p, lo = Math.floor(i), hi = Math.ceil(i);
  return s[lo] + (s[hi] - s[lo]) * (i - lo);
};
const r2 = x => (x == null ? null : Math.round(x * 100) / 100);

/** Microphone level detector: remembers when the student last made a voiced sound. */
export class VoiceActivity {
  constructor({ isMuted = () => false } = {}) { this.isMuted = isMuted; this.lastVoiceAt = 0; this.on = false; }

  async start() {
    if (this.on) return;
    this.stream = await navigator.mediaDevices.getUserMedia({ audio: { echoCancellation: true, noiseSuppression: true } });
    this.ctx = new AudioContext();
    const src = this.ctx.createMediaStreamSource(this.stream);
    this.an = this.ctx.createAnalyser(); this.an.fftSize = 1024;
    src.connect(this.an);
    const buf = new Float32Array(this.an.fftSize);
    let floor = 0.01, voiced = 0;
    this.on = true;
    this.timer = setInterval(() => {
      this.an.getFloatTimeDomainData(buf);
      let e = 0; for (const v of buf) e += v * v;
      const rms = Math.sqrt(e / buf.length);
      if (this.isMuted()) { voiced = 0; return; }                 // Emma talking: ignore the speakers
      if (rms < floor * 2) floor = floor * 0.98 + rms * 0.02;    // slowly adapt to the room noise
      voiced = rms > Math.max(0.012, floor * 3) ? voiced + 1 : 0;
      if (voiced >= 2) this.lastVoiceAt = performance.now();       // >= 40 ms of voice
    }, 20);
  }

  stop() {
    this.on = false; clearInterval(this.timer);
    this.stream?.getTracks().forEach(t => t.stop()); this.ctx?.close();
  }
}

/** One conversation: running time and per turn latency. */
export class SessionMetrics {
  constructor() { this.reset(); }

  reset() {
    this.startedAt = null; this.endedAt = null; this.turns = []; this.pending = null;
  }

  start(label = 'opening') {
    this.reset();
    this.startedAt = performance.now();
    this.turns.push({ label, kind: 'patient_only', latency_s: null });
  }

  /** The student finished a turn that Emma will answer. endAt = end of speech (performance.now ms). */
  studentDone({ endAt, source, label, kind = 'question', icon }) {
    if (this.startedAt == null) return;
    this.pending = { endAt, source, label, kind, icon };
  }

  /** Emma's audio starts now; gapMs = pause before it that is acted on purpose. */
  patientStarts({ gapMs = 0, line } = {}) {
    const p = this.pending; this.pending = null;
    if (!p) return null;
    const total = (performance.now() - p.endAt) / 1000;
    const turn = { label: p.label, kind: p.kind, latency_s: r2(total), system_s: r2(Math.max(0, total - gapMs / 1000)),
                   acted_s: r2(gapMs / 1000), end_of_speech: p.source, line };
    if (p.icon) turn.icon = p.icon;
    this.turns.push(turn);
    return turn;
  }

  /** A student turn without a spoken reply (summary / submit). */
  silentTurn({ label, kind = 'question' }) { if (this.startedAt != null) this.turns.push({ label, kind, latency_s: null }); }

  finish() { if (this.startedAt != null && this.endedAt == null) this.endedAt = performance.now(); }

  elapsedS() {
    if (this.startedAt == null) return 0;
    return ((this.endedAt ?? performance.now()) - this.startedAt) / 1000;
  }

  summary() {
    const lat = this.turns.map(t => t.latency_s).filter(x => x != null);
    const sys = this.turns.map(t => t.system_s).filter(x => x != null);
    return {
      duration_s: r2(this.elapsedS()), running: this.startedAt != null && this.endedAt == null,
      replies: lat.length, last_latency_s: lat.length ? lat.at(-1) : null,
      median_s: r2(q(lat, 0.5)), p90_s: r2(q(lat, 0.9)), max_s: lat.length ? Math.max(...lat) : null,
      system_median_s: r2(q(sys, 0.5)),
      under_target: lat.filter(x => x <= TARGET_S).length
    };
  }

  /** web/hud/data/session.json format (web/hud/HANDOFF.md) plus summary fields. */
  toSessionJson() {
    const s = this.summary();
    return { sample_data: false, target_latency_s: TARGET_S, duration_s: s.duration_s, last_latency_s: s.last_latency_s,
             median_latency_s: s.median_s, p90_latency_s: s.p90_s, max_latency_s: s.max_s,
             system_median_latency_s: s.system_median_s, turns: this.turns };
  }
}

export const fmtTime = s => `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, '0')}`;
