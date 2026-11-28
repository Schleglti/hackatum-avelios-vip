// demo_reactions.mjs — Emma's reaction per scripted demo line (live demo only).
//
// Small face / head / gaze animations that show how Emma takes what the student says: they start while the
// student is still talking (early reaction) and run on while she answers. Upper face, eyes and head only,
// never the mouth: the mouth belongs to lip sync (docs/animations.md).
// Separate from patient_anims.mjs on purpose (that file holds the main animations and is not changed here).
//
// Template format = TalkingHead animation templates: dt[i] = ms to keyframe i, vs.<target>[i] = value at it,
// added on top of the mood baseline (negative values relax the migraine baseline squint / frown).

const R = {
  // Squint fades, face softens, a slow exhale and a small nod (A13 / A19).
  relief: { dt: [350, 700, 500, 500, 1200], vs: {
    eyeSquintLeft: [-0.25, -0.3, -0.3, -0.3, 0], eyeSquintRight: [-0.25, -0.3, -0.3, -0.3, 0],
    browDownLeft: [-0.2, -0.25, -0.25, -0.2, 0], browDownRight: [-0.2, -0.25, -0.25, -0.2, 0],
    browInnerUp: [0.15, 0.1, 0.05, 0.05, 0], chestInhale: [0.7, 0, 0, 0, 0],
    headRotateX: [-0.02, 0.06, -0.01, 0.04, 0], eyeBlinkLeft: [0, 0.35, 0, 0, 0], eyeBlinkRight: [0, 0.35, 0, 0, 0]
  }},
  // Pain comes back when she describes it: frown, squint, eyes half closed.
  pain: { dt: [300, 1800, 900], vs: {
    browDownLeft: [0.5, 0.5, 0], browDownRight: [0.5, 0.5, 0], browInnerUp: [0.35, 0.35, 0],
    eyeSquintLeft: [0.55, 0.55, 0], eyeSquintRight: [0.55, 0.55, 0], eyeBlinkLeft: [0.25, 0.25, 0], eyeBlinkRight: [0.25, 0.25, 0],
    headRotateX: [0.04, 0.04, 0]
  }},
  // Remembering: glance up and to the side, then back (A03 thinking).
  recall: { dt: [300, 900, 400], vs: {
    eyesRotateX: [-0.25, -0.25, 0], eyesRotateY: [0.3, 0.3, 0], browInnerUp: [0.2, 0.2, 0], headRotateY: [0.04, 0.04, 0]
  }},
  // Quick "no" head shake.
  headShake: { dt: [180, 200, 200, 200, 250], vs: { headRotateY: [0.07, -0.07, 0.06, -0.03, 0] } },
  // Impatience / irritation: eye roll, then a sigh and a flat frown (A12).
  irritation: { dt: [250, 500, 300, 700, 800], vs: {
    eyesRotateX: [-0.45, -0.45, 0, 0, 0], eyesRotateY: [0.15, -0.1, 0, 0, 0],
    eyeBlinkLeft: [0, 0, 0.5, 0, 0], eyeBlinkRight: [0, 0, 0.5, 0, 0],
    browDownLeft: [0, 0, 0.3, 0.3, 0], browDownRight: [0, 0, 0.3, 0.3, 0],
    chestInhale: [0, 0.6, 0, 0, 0], headRotateX: [-0.04, -0.03, 0.03, 0.02, 0]
  }},
  // Hesitant: looks down, inner brows up.
  hesitant: { dt: [400, 1300, 700], vs: {
    eyesRotateX: [0.35, 0.35, 0], headRotateX: [0.05, 0.05, 0], browInnerUp: [0.3, 0.3, 0]
  }},
  // Embarrassed / defensive about smoking: looks away to the side and down, a little sheepish (A16).
  embarrassed: { dt: [450, 2400, 800], gazeAway: true, vs: {
    headRotateY: [0.24, 0.22, 0], headRotateX: [0.06, 0.07, 0], headRotateZ: [0.03, 0.03, 0],
    eyesRotateY: [0.55, 0.5, 0], eyesRotateX: [0.25, 0.3, 0],
    browInnerUp: [0.45, 0.4, 0], eyeSquintLeft: [0.15, 0.15, 0], eyeSquintRight: [0.15, 0.15, 0],
    eyeBlinkLeft: [0.2, 0.15, 0], eyeBlinkRight: [0.2, 0.15, 0]
  }},
  // Fear flash: eyes wide, inner brows up, she freezes (A18). Long hold, fades slowly.
  fear: { dt: [250, 5500, 1500], vs: {
    eyeWideLeft: [0.6, 0.45, 0], eyeWideRight: [0.6, 0.45, 0], browInnerUp: [0.85, 0.7, 0],
    eyeSquintLeft: [-0.3, -0.3, 0], eyeSquintRight: [-0.3, -0.3, 0], browDownLeft: [-0.25, -0.2, 0], browDownRight: [-0.25, -0.2, 0],
    headRotateX: [-0.04, -0.02, 0], chestInhale: [0.5, 0.3, 0]
  }},
  // Fear stays: tense, looking at the student, waiting (A20).
  anxious: { dt: [300, 3000, 1000], vs: {
    browInnerUp: [0.6, 0.55, 0], eyeWideLeft: [0.3, 0.25, 0], eyeWideRight: [0.3, 0.25, 0],
    eyeSquintLeft: [-0.2, -0.2, 0], eyeSquintRight: [-0.2, -0.2, 0]
  }}
};

/** Reaction for each scripted line (audio id in audio/emma/manifest.json). Step 3 jargon uses 'confused'. */
export const LINE_REACTIONS = {
  opening: ['irritation', 1600],   // after the light sensitivity has started
  step1: 'relief', step2: 'pain', step3_2: 'recall', step4: 'headShake', step5: 'irritation',
  step6: 'irritation', step7: 'hesitant', step8: 'embarrassed', step8_2: 'embarrassed',
  step9: 'fear', step9_2: 'fear', step10: 'relief', step10_2: 'anxious'
};

/** Play a reaction (by name) on the TalkingHead instance. */
export function playReaction(head, name, { delay = 0 } = {}) {
  const t = R[name];
  if (!t) return false;
  const go = () => {
    const id = 'react_' + name;
    const i = head.animQueue.findIndex(a => a.template.name === id);
    if (i !== -1) head.animQueue.splice(i, 1);
    head.animQueue.push(head.animFactory({ name: id, dt: t.dt, vs: t.vs }, false, 1, 1));
    if (t.gazeAway) {
      // Stop making eye contact for the duration, so she really looks away.
      const keep = [head.opt.avatarIdleEyeContact, head.opt.avatarSpeakingEyeContact];
      head.opt.avatarIdleEyeContact = 0; head.opt.avatarSpeakingEyeContact = 0;
      clearTimeout(playReaction.gaze);
      playReaction.gaze = setTimeout(() => {
        [head.opt.avatarIdleEyeContact, head.opt.avatarSpeakingEyeContact] = keep;
      }, t.dt.reduce((a, b) => a + b, 0));
    }
  };
  delay ? setTimeout(go, delay) : go();
  return true;
}

/** Play the reaction that belongs to a scripted line. */
export function reactToLine(head, audioId) {
  const r = LINE_REACTIONS[(audioId || '').replace(/_voice_only$/, '')];
  if (!r) return null;
  const [name, delay] = Array.isArray(r) ? r : [r, 0];
  playReaction(head, name, { delay });
  return name;
}
