// unreal_avatar.mjs: Emma as the Unreal MetaHuman.
// Picture + sound: Epic's Pixel Streaming library (bare video, no player UI) under the page's controls.
// Commands: Unreal's Remote Control API (localhost:30010) runs functions of Content/Python/say.py in the playing editor.

// Lines that have lip-sync montages in Unreal (/Game/Lines/Montages/AM_<id>, dot -> underscore).
export const UE_LINES = new Set([
  'opening', 'step1', 'step2', 'step3', 'step3_2', 'step4', 'step5', 'step6', 'step6.5', 'step7',
  'step8', 'step8_2', 'step9', 'step9_2', 'step10', 'step10_2',
  'filler_hm', 'filler_mm', 'filler_well', 'filler_uh', 'offscript_what', 'offscript_back', 'offscript_this',
]);
// Hand gestures that exist as montages in Unreal (/Game/Gestures/Montages/AM_G_<name>).
export const UE_GESTURES = new Set(['touchLeftTemple', 'templeRubLeft', 'shieldLight', 'nauseaHeld']);

const PY_LIB = '/Script/PythonScriptPlugin.Default__PythonScriptLibrary';
const PS_LIB = './vendor/pixelstreaming.mjs';
export class UnrealAvatar {
  /**
   * stream: address of your Pixel Streaming player (http://host:port/); the signalling connection is derived from it.
   * rc: Remote Control server. latency: ms the stream's sound arrives after a command (subtitles, mic muting and
   * word events wait that long; Emma's reply itself is not delayed). after: element the video is inserted after.
   */
  constructor({ stream = 'http://127.0.0.1/', rc = 'http://127.0.0.1:30020', latency = 100, after = null,                log = (...a) => console.log('[unreal]', ...a) } = {}) {
    this.rc = rc.replace(/\/$/, '');
    this.latency = latency;
    this.log = log;
    this.speakingUntil = 0;
    this.queue = Promise.resolve();
    const u = new URL(stream);
    this.ss = (u.protocol === 'https:' ? 'wss://' : 'ws://') + u.host;
    this.el = document.createElement('div');
    this.el.className = 'ue-stream';
    this.el.style.cssText = 'position:absolute;inset:0;opacity:0;transition:opacity .6s ease;pointer-events:none;background:#000';
    const css = document.createElement('style');
    css.textContent = '.ue-stream video{position:absolute;inset:0;width:100%!important;height:100%!important;object-fit:cover}';
    document.head.append(css);
    if (after) after.after(this.el); else document.body.prepend(this.el);
    // Sound on with the first click / key press on the page (browsers only allow muted autoplay before that).
    const unmute = () => this.unmute();
    addEventListener('pointerdown', unmute, true);
    addEventListener('keydown', unmute, true);
  }

  async connect() {
    if (this.ps) return;
    this.ps = 'loading';
    try {
        const mod = await import(PS_LIB);
        const { Config, PixelStreaming } = mod;
        try { mod.Logger?.InitLogging?.(1, false); mod.Logger?.SetLoggerVerbosity?.(1); } catch (_) {}  // warnings only
      const config = new Config({ useUrlParams: false, initialSettings: {
        ss: this.ss, AutoConnect: true, AutoPlayVideo: true, StartVideoMuted: true, MatchViewportRes: false,
        HoveringMouse: true, SuppressBrowserKeys: false,
        KeyboardInput: false, MouseInput: false, TouchInput: false, GamepadInput: false, XRControllerInput: false } });
      this.ps = new PixelStreaming(config, { videoElementParent: this.el });
      this.ps.addEventListener('webRtcConnected', () => this.log('stream connected'));
      this.ps.addEventListener('webRtcDisconnected', () => this.log('stream disconnected'));
      this.ps.addEventListener('playStreamRejected', () => this.log('autoplay blocked: click once on the page'));
      this.log('stream', this.ss);
    } catch (e) {
      this.ps = null;
      this.log('stream FAILED', e.message);
    }
  }
    unmute() {
        // the library may put the sound in its own <audio> element outside our container: unmute every one on the page
        document.querySelectorAll('video, audio').forEach(m => { m.muted = false; m.volume = 1; m.play().catch(() => {}); });
    }
  show() { this.connect(); this.el.style.opacity = 1; }
  hide() { this.el.style.opacity = 0; }
  get isSpeaking() { return performance.now() < this.speakingUntil; }
  hasLine(id) { return UE_LINES.has(id); }

  /** Runs one line of Python in Unreal. Commands are sent one after another, in order. */
    /** Sends one command to say.py in Unreal. Commands go out one after another, in order. */
    call(fn, ...args) {
        const send = async () => {
            try {
                // text/plain keeps it a "simple" request: no CORS preflight, one round trip
                const t = performance.now();
                const r = await fetch(this.rc + '/', { method: 'POST', headers: { 'Content-Type': 'text/plain' },
                    body: JSON.stringify({ fn, args }), signal: AbortSignal.timeout(8000) });
                if (!r.ok) throw new Error('HTTP ' + r.status + ' ' + (await r.text()).slice(0, 200));
                const ms = Math.round(performance.now() - t);
                if (ms > 150) this.log(`slow: ${fn} took ${ms} ms`);
                return true;
            } catch (e) {
                this.log('command FAILED', fn, args, e.message);
                return false;
            }
        };
        return (this.queue = this.queue.then(send));
    }

    ping() { return this.call('ping'); }
  setup() { return this.call('setup'); }
  line(id, durMs = 0) { this.speakingUntil = performance.now() + durMs; return this.call('play_line', id); }
  gesture(name) { return this.call('gesture', name); }
  release(name) { return this.call('release', name); }
  reaction(name, delayMs = 0) { return this.call('reaction', name, delayMs); }
  stopReaction(name = '') { return this.call('stop_reaction', name); }
  anim(name) { return UE_GESTURES.has(name) ? this.gesture(name) : this.reaction(name); }
  reset() { this.speakingUntil = 0; return this.call('reset'); }
}
