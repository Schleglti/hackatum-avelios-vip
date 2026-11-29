// unreal_avatar.mjs: Emma as the Unreal MetaHuman.
// Picture + sound: the Pixel Streaming player in an iframe over the TalkingHead canvas (signalling server on localhost).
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

export class UnrealAvatar {
  /**
   * stream: URL of the Pixel Streaming player page; rc: Remote Control server;
   * latency: ms the stream lags behind a command (subtitles, mic muting and word events wait that long);
   * after: element the player iframe is inserted after (the TalkingHead #avatar div).
   */
  constructor({ stream = 'http://127.0.0.1/', rc = 'http://127.0.0.1:30010', latency = 200, after = null,
                log = (...a) => console.log('[unreal]', ...a) } = {}) {
    this.rc = rc.replace(/\/$/, '');
    this.latency = latency;
    this.log = log;
    this.speakingUntil = 0;
    this.queue = Promise.resolve();
    const flags = 'AutoConnect=true&AutoPlayVideo=true&StartVideoMuted=false&HoveringMouse=true&MatchViewportRes=true';
    this.src = stream + (stream.includes('?') ? '&' : '?') + flags;
    this.frame = document.createElement('iframe');
    this.frame.title = 'Emma (Unreal)';
    this.frame.allow = 'autoplay; fullscreen';
    // pointer-events none: clicks and keys stay with the page (presenter keys, shortcuts)
    this.frame.style.cssText = 'position:absolute;inset:0;width:100%;height:100%;border:0;opacity:0;' +
                               'transition:opacity .6s ease;pointer-events:none;background:transparent';
    if (after) after.after(this.frame); else document.body.prepend(this.frame);
    // Connect on the first click / key press, so the browser allows the stream's sound; it is ready (hidden)
    // long before she comes alive.
    const go = () => {
      removeEventListener('pointerdown', go, true); removeEventListener('keydown', go, true);
      this.connect();
    };
    addEventListener('pointerdown', go, true); addEventListener('keydown', go, true);
  }

  connect() { if (!this.frame.src) { this.frame.src = this.src; this.log('stream', this.src); } }
  show() { this.connect(); this.frame.style.opacity = 1; }
  hide() { this.frame.style.opacity = 0; }
  get isSpeaking() { return performance.now() < this.speakingUntil; }
  hasLine(id) { return UE_LINES.has(id); }

  /** Runs one line of Python in Unreal. Commands are sent one after another, in order. */
  py(code) {
    const send = async () => {
      try {
        const r = await fetch(this.rc + '/remote/object/call', {
          method: 'PUT', headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ objectPath: PY_LIB, functionName: 'ExecutePythonCommand',
                                 parameters: { PythonCommand: code } }) });
        if (!r.ok) throw new Error('HTTP ' + r.status + ' ' + (await r.text()).slice(0, 200));
        return true;
      } catch (e) {
        this.log('command FAILED', code, e.message);
        return false;
      }
    };
    return (this.queue = this.queue.then(send));
  }
  call(fn, ...args) {
    return this.py(`__import__('say').${fn}(${args.map(a => JSON.stringify(a)).join(', ')})`);
  }

  ping() { return this.py('import unreal; unreal.log("[web] ping")'); }
  setup() { return this.call('setup'); }
  line(id, durMs = 0) { this.speakingUntil = performance.now() + durMs; return this.call('play_line', id); }
  gesture(name) { return this.call('gesture', name); }
  release(name) { return this.call('release', name); }
  reaction(name, delayMs = 0) { return this.call('reaction', name, delayMs); }
  stopReaction(name = '') { return this.call('stop_reaction', name); }
  anim(name) { return UE_GESTURES.has(name) ? this.gesture(name) : this.reaction(name); }
  reset() { this.speakingUntil = 0; return this.call('reset'); }
}
