// demo_dialog.mjs — scripted live demo: the student speaks, Emma answers from demo/demo_lines.toml.
//
// Matching follows the rules in the header of demo/demo_lines.toml (exported to audio/emma/demo.json by
// scripts/gen_emma_voice.py demo):
//   1. lower-case the student's utterance;
//   2. check lines in file order; skip used lines (once = true) and lines whose `requires` are not active;
//   3. the first line where ANY trigger phrase is a substring wins: Emma says `patient`, its events fire;
//   4. no trigger: nothing happens (no LLM fallback in this pre-scripted demo), the miss is logged.
// requires: "emotion:<id>" (started by emotion_start:<id>, cleared by emotion_resolved:<id>) | "flag:<name>"
// (set by the event "flag:<name>").
//
// Speech recognition uses the browser's Web Speech API (Chrome / Edge / Safari): no API key, but Chrome sends
// the audio to Google's recogniser, so it needs internet. A typed line goes through the same matcher.

/** True when an utterance is mostly Emma's own last line (picked up from the speakers). */
export function isEcho(utterance, patientText) {
  const w = s => (s || '').toLowerCase().replace(/[^a-z0-9' ]+/g, ' ').split(/\s+/).filter(x => x.length > 2);
  const said = w(utterance), hers = new Set(w(patientText));
  if (!said.length || !hers.size) return false;
  return said.filter(x => hers.has(x)).length / said.length >= 0.6;
}

/** Rough progress (0..1+) of an utterance through the scripted student line, by word count. */
export function lineProgress(utterance, line) {
  const n = s => (s || '').trim().split(/\s+/).filter(Boolean).length;
  return n(utterance) / Math.max(1, n(line.example));
}

/** Dialog state machine over demo.json. */
export class DemoDialog {
  constructor(demo, { onReply, onEvent, onMiss } = {}) {
    this.demo = demo;
    this.onReply = onReply || (() => {});
    this.onEvent = onEvent || (() => {});
    this.onMiss = onMiss || (() => {});
    this.reset();
  }

  reset() {
    this.used = new Set();
    this.flags = new Set();
    this.emotions = new Set();
  }

  /** Start the demo: Emma's opening line and its events (step 0). */
  start() {
    this.reset();
    this.onReply({ step: 0, audio: this.demo.opening.audio, audio_voice_only: this.demo.opening.audio_voice_only,
                   events: this.demo.opening.events, patient: null }, '');
    this.fire(this.demo.opening.events);
  }

  active(req) {
    const [kind, id] = req.split(':');
    if (kind === 'emotion') return this.emotions.has(id);
    if (kind === 'flag') return this.flags.has(id);
    return false;
  }

  /** Find the line for a student utterance (no side effects). */
  match(utterance) {
    const text = ' ' + utterance.toLowerCase().replace(/\s+/g, ' ').trim() + ' ';
    for (let i = 0; i < this.demo.lines.length; i++) {
      const line = this.demo.lines[i];
      if (line.once && this.used.has(i)) continue;
      if (!line.requires.every(r => this.active(r))) continue;
      const trigger = line.triggers.find(t => text.includes(t));
      if (trigger) return { index: i, line, trigger };
    }
    return null;
  }

  /** Handle one finished student utterance. Returns the match (or null). */
  handle(utterance) {
    const m = this.match(utterance);
    if (!m) { this.onMiss(utterance); return null; }
    this.used.add(m.index);
    this.onReply(m.line, utterance, m.trigger);
    this.fire(m.line.events);
    return m;
  }

  fire(events) {
    for (const ev of events) {
      const [kind, id] = ev.split(':');
      if (kind === 'flag') this.flags.add(id);
      if (kind === 'emotion_start') this.emotions.add(id);
      if (kind === 'emotion_resolved') this.emotions.delete(id);
      this.onEvent(ev);
    }
  }
}

/**
 * Continuous speech recognition with end-of-turn detection: an utterance is complete after `silenceMs`
 * without new speech. While `isMuted()` (Emma is talking) everything heard is dropped, so she never
 * triggers herself through the speakers.
 */
export class StudentListener {
  static supported() { return !!(window.SpeechRecognition || window.webkitSpeechRecognition); }

  static FATAL = {
    'network': 'the browser cannot reach its speech service (Brave and some Chromium browsers never can: use Google Chrome, Edge or Safari)',
    'not-allowed': 'microphone permission denied (allow it in the address bar)',
    'service-not-allowed': 'speech recognition is disabled in this browser (use Google Chrome, Edge or Safari)',
    'audio-capture': 'no microphone found',
    'language-not-supported': 'language not supported (try ?lang=en-US)',
  };

  /**
   * silenceMs: end of turn after this much silence.
   * isComplete(text): when the recogniser marks a phrase final and this returns true (it matches a scripted
   * line), the turn ends after quickMs instead of waiting for the full silence: the reply comes sooner.
   */
  constructor({ lang = 'en-GB', silenceMs = 900, quickMs = 300, isComplete = () => false, isMuted = () => false,
                onInterim = () => {}, onUtterance = () => {}, onState = () => {} } = {}) {
    Object.assign(this, { lang, silenceMs, quickMs, isComplete, isMuted, onInterim, onUtterance, onState });
    this.on = false;
    this.paused = false;
    this.text = '';
    this.timer = null;
  }

  /**
   * Stop hearing anything while Emma talks: abort the recogniser (drops audio it has buffered, so her own
   * words can never come back as a late result) and forget the half heard text.
   */
  pause() {
    if (!this.on || this.paused) return;
    this.paused = true;
    clearTimeout(this.timer);
    this.text = '';
    this.onInterim('');
    try { this.rec.abort(); } catch (_) {}
  }

  /** Listen again (call when Emma has finished). */
  resume() {
    if (!this.on || !this.paused) return;
    this.paused = false;
    this.text = '';
    try { this.rec.start(); } catch (_) {}
  }

  start() {
    if (this.on) return;
    const SR = window.SpeechRecognition || window.webkitSpeechRecognition;
    this.rec = new SR();
    this.rec.lang = this.lang;
    this.rec.continuous = true;
    this.rec.interimResults = true;
    this.rec.onresult = e => { if (!this.paused) this.result(e); };
    this.rec.onerror = e => {
      // Fatal errors stop listening (no restart loop); 'no-speech' / 'aborted' are normal and ignored.
      if (StudentListener.FATAL[e.error]) { this.on = false; this.onState('error: ' + e.error + ' - ' + StudentListener.FATAL[e.error]); }
    };
    // Chrome ends a session after some silence or ~1 min: restart (after a short pause) while we are on.
    this.rec.onend = () => {
      if (this.on && !this.paused) setTimeout(() => { if (this.on && !this.paused) { try { this.rec.start(); } catch (_) {} } }, 250);
      else if (!this.on) this.onState('off');
    };
    this.on = true;
    this.rec.start();
    this.onState('listening');
  }

  stop() {
    this.on = false;
    clearTimeout(this.timer);
    this.text = '';
    try { this.rec?.stop(); } catch (_) {}
  }

  result(e) {
    if (this.isMuted()) { this.text = ''; clearTimeout(this.timer); this.onInterim(''); return; }
    let interim = '', gotFinal = false;
    for (let i = e.resultIndex; i < e.results.length; i++) {
      const r = e.results[i];
      if (r.isFinal) { this.text += ' ' + r[0].transcript; gotFinal = true; }
      else interim += r[0].transcript;
    }
    this.onInterim((this.text + ' ' + interim).trim());
    clearTimeout(this.timer);
    const quick = gotFinal && !interim.trim() && this.isComplete(this.text.trim());
    this.timer = setTimeout(() => this.flush(interim), quick ? this.quickMs : this.silenceMs);
  }

  flush(interim = '') {
    // Use the final text; if the recogniser never finalised, take the last interim guess.
    const said = (this.text.trim() || interim.trim());
    this.text = '';
    if (said && !this.isMuted() && !this.paused) this.onUtterance(said);
  }
}
