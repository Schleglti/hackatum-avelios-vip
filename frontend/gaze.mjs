// gaze.mjs — Emma keeps eye contact with the student (the camera), except while an animation is playing.
//
// TalkingHead's 'eyes' animation lets her look around now and then (eye contact only some of the time; the migraine
// mood sets 5 % idle / 25 % speaking). Here: her eyes stay on the camera all the time, her head may still move. While
// an animation runs she is free to look elsewhere (it belongs to the animation): a face reaction (react_*: looking
// away, thinking, fear...) or a raised hand (rubbing the temple, shielding the light, hand to the mouth, pointing).
// Only the eye animation template is changed (all moods share it); patient_anims.mjs is untouched.

export function focusGaze(head, THREE, { handLift = 0.07, enabled = () => true } = {}) {
  const tpl = head.animTemplateEyes;
  const orig = { idle: tpl.idle, speaking: tpl.speaking };
  const opt = k => (head.avatar?.hasOwnProperty(k) ? head.avatar[k] : head.opt[k]);

  // Hands at rest (on her thighs), measured once she sits: a hand clearly above that = a gesture is playing.
  const L = head.armature.getObjectByName('LeftHand'), R = head.armature.getObjectByName('RightHand');
  const v = new THREE.Vector3();
  const rest = { L: L.getWorldPosition(v).y, R: R.getWorldPosition(v).y };
  const busy = () =>
    head.animQueue.some(a => /^react_/.test(a.template?.name || '')) ||
    L.getWorldPosition(v).y > rest.L + handLift || R.getWorldPosition(v).y > rest.R + handLift;

  let free = false;
  const contact = mode => ({
    p: () => (free || !enabled() ? 0 : 1),
    delay: [100, 300], dt: [[1200, 2500]],        // short cycles, so a change of state shows quickly
    vs: { headMove: [opt(mode === 'idle' ? 'avatarIdleHeadMove' : 'avatarSpeakingHeadMove')], eyeContact: [1] }
  });
  tpl.idle = { alt: [contact('idle'), ...orig.idle.alt] };
  tpl.speaking = { alt: [contact('speaking'), ...orig.speaking.alt] };

  // Restart the eye animation now (instead of after its current cycle), e.g. when an animation starts or ends.
  const refresh = () => {
    const i = head.animQueue.findIndex(a => a.template?.name === 'eyes');
    if (i !== -1) head.animQueue.splice(i, 1);
    head.animQueue.push(head.animFactory(tpl, -1));
  };
  refresh();
  const timer = setInterval(() => {
    const b = busy();
    if (b !== free) { free = b; refresh(); }
  }, 150);

  return {
    isFree: () => free,
    off() { clearInterval(timer); tpl.idle = orig.idle; tpl.speaking = orig.speaking; refresh(); }
  };
}
