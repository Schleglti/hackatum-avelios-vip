// demo_dialog.mjs — scripted live demo: the student speaks, Emma answers from demo/demo_lines.toml.
//
// Matching follows the rules in the header of demo/demo_lines.toml (exported to audio/emma/demo.json by
// scripts/gen_emma_voice.py demo):
//   1. normalise the utterance: lower case, no punctuation, every word reduced to its stem;
//   2. candidates: unused lines (once = true) whose `requires` are active;
//   3. a trigger matches when its words appear in order (a word also matches as a prefix, or one letter off
//      for long words of 7+ letters), so "feels like" / "feeling" / a slightly misheard word still count;
//   4. the candidate with the most matched triggers wins (priority = true first), ties by file order;
//   5. no trigger: a candidate whose student_example shares >= 60 % of its content words wins;
//      otherwise nothing happens (no LLM in this pre-scripted demo) and the miss is logged.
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

// --- Word normalisation ---------------------------------------------------------------------------------
const STOP = new Set('a an and are as at be but by did do does for from had has have how i if in is it its me my no not of on or our so that the then this to was we what when which with you your will just any like really let'.split(' '));

/** Lower case word stem: feels / feeling -> feel, smoking / smoke -> smok, dimmed -> dim, lights -> light. */
export function stem(w) {
  w = w.toLowerCase().replace(/[’']s$/, '').replace(/[^a-z0-9]/g, '');
  if (w.length > 4) w = w.replace(/(ing|ed)$/, '').replace(/(es|s)$/, m => (w.endsWith('ss') ? m : ''));
  if (w.length > 3 && /([b-df-hj-np-tv-z])\1$/.test(w)) w = w.slice(0, -1);      // dimm -> dim
  if (w.length > 4 && w.endsWith('e')) w = w.slice(0, -1);                         // smoke -> smok
  return w;
}
export const tokens = text => (text || '').toLowerCase().replace(/[’']/g, "'").split(/[^a-z0-9']+/).filter(Boolean).map(stem).filter(Boolean);
export const contentWords = text => tokens(text).filter(w => !STOP.has(w) && w.length > 2);

function lev1(a, b) {               // true when a and b differ by at most one edit
  if (Math.abs(a.length - b.length) > 1) return false;
  let i = 0, j = 0, edits = 0;
  while (i < a.length && j < b.length) {
    if (a[i] === b[j]) { i++; j++; continue; }
    if (++edits > 1) return false;
    if (a.length > b.length) i++; else if (b.length > a.length) j++; else { i++; j++; }
  }
  return edits + (a.length - i) + (b.length - j) <= 1;
}
/**
 * Trigger word t matches heard word u: same stem, t is a prefix of u (4+ letters), or one letter off for long
 * words (7+ letters, same first letter: 'frightning'). Short words need an exact stem: 'light' must not hit
 * 'right' / 'night'.
 */
function wordMatch(t, u) {
  return u === t || (t.length >= 4 && u.startsWith(t)) ||
    (t.length >= 7 && t[0] === u[0] && (lev1(t, u) || lev1(t, u.slice(0, t.length))));
}
/** All words of the phrase appear in order (consecutively) in the utterance. */
function phraseIn(phrase, words) {
  if (!phrase.length) return false;
  for (let i = 0; i + phrase.length <= words.length; i++)
    if (phrase.every((t, k) => wordMatch(t, words[i + k]))) return true;
  return false;
}

const REPAIR = /\b(sorry|actually|no wait|wait|never mind|scratch that|or rather|i mean)\b/gi;
/** Text after the last self-repair marker, if anything is left to match; else the whole utterance. */
function afterRepair(text) {
  let last = -1, m;
  REPAIR.lastIndex = 0;
  while ((m = REPAIR.exec(text))) last = m.index + m[0].length;
  const rest = last >= 0 ? text.slice(last) : '';
  return contentWords(rest).length ? rest : text;
}

/**
 * The rest of a question Emma already answered ("Any contraception..." answered, then "...like the pill" arrives):
 * every content word of it is in that line's example or triggers. Not a new question.
 */
export function isContinuation(utterance, line) {
  if (!line) return false;
  const w = contentWords(utterance);
  if (!w.length) return false;
  const known = new Set([...contentWords(line.example), ...line.triggers.flatMap(t => tokens(t))]);
  return w.every(x => known.has(x));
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
    this.lastIndex = null;       // the line answered last (turn-taking: a continuation of it is not a new question)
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

  /**
   * How many words of the scripted student line still follow the last heard signal word. Signal words at the end
   * ("...let me dim it", "how many cigarettes a day") leave 0 to 3: the student is done; one earlier in the line
   * ("That sounds really frightening...", "...the light is really bothering you") leaves more: more is coming.
   * null if none of them is in the example.
   */
  wordsAfterSignal(m) {
    const ex = tokens(m.line.example);
    if (!ex.length || !m.trigger || m.trigger.startsWith('~')) return null;
    let pos = null;
    for (const h of m.trigger.split(', ')) {
      const t = tokens(h);
      for (let i = 0; i + t.length <= ex.length; i++) {
        if (t.every((w, j) => wordMatch(ex[i + j], w))) pos = Math.max(pos ?? 0, i + t.length);
      }
    }
    return pos == null ? null : ex.length - pos;
  }

  /**
   * The start of a scripted student line, said before its signal word ("I am sorry to hear about your headaches."
   * before "...what the pain feels like?"): at least 3 content words, 70 % of them in an available line's example
   * (3, so a short real question like "How is your general health?" is still answered).
   * Returns that line or null. The page waits for the rest instead of answering it off script.
   */
  beginningOf(utterance) {
    const said = contentWords(utterance);
    if (said.length < 3) return null;
    let best = null;
    this.demo.lines.forEach((line, index) => {
      if ((line.once && this.used.has(index)) || !line.requires.every(r => this.active(r))) return;
      const ex = contentWords(line.example);
      const share = said.filter(u => ex.some(w => wordMatch(w, u))).length / said.length;
      if (share >= 0.7 && (!best || share > best.share)) best = { index, line, share };
    });
    return best;
  }

  /**
   * Find the line for a student utterance (no side effects).
   * Turn-taking (bench/turntaking): after a self-repair ('sorry', 'actually', 'no wait', 'never mind') only what follows
   * counts; then the last sentence (the question actually asked) is tried before the whole utterance, so echoing her
   * words earlier in the turn does not pick an old topic.
   */
  match(utterance) {
    const repaired = afterRepair(utterance);
    const sentences = repaired.split(/(?<=[.!?])\s+/).filter(x => tokens(x).length);
    for (const t of [...new Set([sentences.at(-1), repaired, utterance].filter(Boolean))]) {
      const m = this.matchOne(t);
      if (m) return m;
    }
    return null;
  }

  matchOne(utterance) {
    const words = tokens(utterance);
    if (!words.length) return null;
    let best = null;
    this.demo.lines.forEach((line, index) => {
      if (line.once && this.used.has(index)) return;
      if (!line.requires.every(r => this.active(r))) return;
      let hits = line.triggers.filter(t => phraseIn(tokens(t), words));
      if (!hits.length) return;
      // A trigger inside another matched trigger of the same line ('pill' in 'the pill') is the same heard word:
      // count it once, so synonyms listed in several forms do not inflate a line's score.
      hits = hits.filter(h => !hits.some(o => o !== h && o.length > h.length && phraseIn(tokens(h), tokens(o))));
      // Continuation guard: if every matched word was already a signal word of the line just answered ('Any contraception,
      // [pause] like the pill?'), it continues that question and must not fire the next line (step 9 also listens for 'pill').
      const prev = this.lastIndex != null ? this.demo.lines[this.lastIndex].triggers : [];
      if (prev.length && hits.every(h => prev.some(p => phraseIn(tokens(h), tokens(p)) || phraseIn(tokens(p), tokens(h))))) return;
      const score = (line.priority ? 1000 : 0) + hits.length;
      if (!best || score > best.score) best = { index, line, trigger: hits.join(', '), score };
    });
    if (best) return best;
    // Fallback: most of the scripted student line was said, but no signal word came through.
    this.demo.lines.forEach((line, index) => {
      if ((line.once && this.used.has(index)) || !line.requires.every(r => this.active(r))) return;
      const ex = contentWords(line.example);
      if (ex.length < 2) return;
      const said = new Set(contentWords(utterance));
      const share = ex.filter(w => [...said].some(u => wordMatch(w, u))).length / ex.length;
      if (share >= 0.6 && (!best || share > best.score)) best = { index, line, trigger: `~${Math.round(share * 100)}% of the example`, score: share };
    });
    return best;
  }

  /** Handle one finished student utterance. Returns the match (or null). */
  handle(utterance) {
    const m = this.match(utterance);
    if (!m) { this.onMiss(utterance); return null; }
    this.used.add(m.index);
    this.lastIndex = m.index;
    this.onReply(m.line, utterance, m.trigger);
    this.fire(m.line.events);
    return m;
  }

  /**
   * Story facts revealed outside the script (by the AI reply): scripted lines that would reveal them count as
   * used, and their state events (flags, e.g. pill_revealed) apply, so later steps still unlock and Emma does not
   * repeat herself. Returns the scripted steps that were consumed.
   */
  markFacts(ids) {
    const steps = [];
    this.demo.lines.forEach((line, i) => {
      if (this.used.has(i) || !line.events.some(e => ids.includes(e.replace(/^fact:/, '')) && e.startsWith('fact:'))) return;
      // Never consume the dramatic beats (her fear, the student's initiative): they must still be able to happen.
      if (line.events.some(e => /^(emotion_|initiative:)/.test(e))) return;
      this.used.add(i);
      steps.push(line.step);
      this.fire(line.events.filter(e => e.startsWith('flag:')));
    });
    return steps;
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

  /** On-device recognition for this language: 'available' | 'downloadable' | 'downloading' | 'unavailable'. */
  static async localStatus(lang) {
    const SR = window.SpeechRecognition || window.webkitSpeechRecognition;
    if (!SR?.available || !('processLocally' in SR.prototype)) return 'unavailable';
    try { return await SR.available({ langs: [lang], processLocally: true }); } catch (_) { return 'unavailable'; }
  }

  /** Download the on-device language pack (needs internet once and a click). Resolves true when it is ready. */
  static async installLocal(lang) {
    const SR = window.SpeechRecognition || window.webkitSpeechRecognition;
    try { return await SR.install({ langs: [lang], processLocally: true }); } catch (_) { return false; }
  }

  /** Switch between on-device and cloud while listening (takes effect on a fresh session). */
  setLocal(on) {
    this.local = on;
    if (this.on) { const was = this.paused; this.stop(); this.start(); if (was) this.pause(); }
  }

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
                isVoiceActive = () => false, maxHoldMs = 2500, onStall = null, onHold = null,
                onInterim = () => {}, onUtterance = () => {}, onState = () => {}, onPause = null,
                local = false, phrases = [] } = {}) {
    this.local = local;          // on-device recognition (Chrome 139+: no internet, no Google round trip)
    this.phrases = phrases;      // [[phrase, boost]]: words to recognise more readily (on-device only)
    Object.assign(this, { lang, silenceMs, quickMs, isComplete, isMuted, isVoiceActive, maxHoldMs, onInterim, onUtterance, onState, onPause, onStall, onHold });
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
    if (this.local && 'processLocally' in this.rec) {
      this.rec.processLocally = true;
      if (this.phrases.length && 'phrases' in this.rec && window.SpeechRecognitionPhrase) {
        try { this.rec.phrases = this.phrases.map(([t, b]) => new SpeechRecognitionPhrase(t, b)); } catch (_) {}
      }
    }
    this.rec.continuous = true;
    this.rec.interimResults = true;
    this.rec.onresult = e => { if (!this.paused) this.result(e); };
    this.rec.onerror = e => {
      if (e.error === 'phrases-not-supported') { this.phrases = []; return; }   // works without them
      // Fatal errors stop listening (no restart loop); 'no-speech' / 'aborted' are normal and ignored.
      if (StudentListener.FATAL[e.error]) { this.on = false; this.onState('error: ' + e.error + ' - ' + StudentListener.FATAL[e.error]); }
    };
    // Chrome ends a session after some silence or ~1 min: restart (after a short pause) while we are on.
    const rec = this.rec;
    this.rec.onend = () => {
      if (rec !== this.rec) return;          // an old session (after a switch between on-device and cloud)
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
    this.restartedForStall = false;        // words are coming again
    this.lastHeardAt = performance.now();  // time of the latest recognised words (end of speech fallback)
    for (let i = e.resultIndex; i < e.results.length; i++) {
      const r = e.results[i];
      if (r.isFinal) { this.text += ' ' + r[0].transcript; gotFinal = true; }
      else interim += r[0].transcript;
    }
    this.onInterim((this.text + ' ' + interim).trim());
    clearTimeout(this.timer);
    // isComplete(text) -> true (end the turn after quickMs) or a number of ms (e.g. a bit longer for off-script
    // lines, so a student who only paused is not cut off) or false (wait for the full silence).
    const quick = gotFinal && !interim.trim() ? this.isComplete(this.text.trim()) : false;
    this.holdUntil = performance.now() + (quick === true ? this.quickMs : typeof quick === 'number' ? quick : this.silenceMs) + this.maxHoldMs;
    // Hold on the mic level only for an unfinished line: a recognised, complete scripted line is answered at once,
    // even in a noisy room where the mic always hears something.
    this.holdAllowed = quick !== true;
    this.holdStart = null;
    this.timer = setTimeout(() => this.flushWhenQuiet(interim), quick === true ? this.quickMs : typeof quick === 'number' ? quick : this.silenceMs);
    if (gotFinal || interim.trim()) this.onPause?.((this.text + ' ' + interim).trim(), gotFinal);
  }

  /**
   * The recogniser sometimes stalls for seconds (it runs on Google's servers) while the student keeps talking: no new
   * words, so it looked like silence and a half heard line ("let's pick") went off script. The microphone level knows
   * better: while it still hears a voice, wait (up to maxHoldMs longer) for the words to catch up.
   */
  flushWhenQuiet(interim = '') {
    if (this.holdAllowed && this.isVoiceActive()) {
      this.holdStart ??= performance.now();
      if (performance.now() < this.holdUntil) {
        this.timer = setTimeout(() => this.flushWhenQuiet(interim), 150);
        return;
      }
      if (!this.restartedForStall) {
        // Still a voice and still no words: the recogniser is stuck. Restart it (what was heard so far stays in
        // this.text and the new words are added to it) and give it one more hold.
        this.restartedForStall = true;
        this.onStall?.();
        if (interim.trim()) { this.text += ' ' + interim; interim = ''; }   // keep the words not finalised yet
        try { this.rec.abort(); } catch (_) {}          // onend starts it again
        this.holdUntil = performance.now() + Math.max(this.maxHoldMs, 4000);
        this.timer = setTimeout(() => this.flushWhenQuiet(interim), 150);
        return;
      }
    }
    this.restartedForStall = false;
    if (this.holdStart != null) this.onHold?.(performance.now() - this.holdStart);
    this.holdStart = null;
    this.flush(interim);
  }

  flush(interim = '') {
    // Use the final text; if the recogniser never finalised, take the last interim guess.
    const said = (this.text.trim() || interim.trim());
    this.text = '';
    if (said && !this.isMuted() && !this.paused) this.onUtterance(said, { lastHeardAt: this.lastHeardAt });
  }
}
