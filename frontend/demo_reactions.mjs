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
  // Queasy: swallows, eyes close for a moment, looks down (nausea admitted).
  queasy: { dt: [300, 500, 900, 900], vs: {
    eyeBlinkLeft: [0.6, 0.9, 0.2, 0], eyeBlinkRight: [0.6, 0.9, 0.2, 0], browInnerUp: [0.4, 0.45, 0.35, 0],
    eyesRotateX: [0.2, 0.3, 0.25, 0], headRotateX: [0.04, 0.06, 0.04, 0]
  }},
  // Thinking (A03): eyes go up and to the side, brows lift a little, head tilts; held until she speaks
  // (stopReaction), people look away like this while they work out what to say.
  thinking: { dt: [220, 3500, 350], vs: {
    eyesRotateX: [-0.32, -0.3, 0], eyesRotateY: [-0.28, -0.25, 0], browInnerUp: [0.2, 0.18, 0],
    browOuterUpLeft: [0.15, 0.12, 0], browOuterUpRight: [0.15, 0.12, 0], headRotateZ: [0.03, 0.03, 0], headRotateY: [-0.04, -0.04, 0],
    eyeSquintLeft: [-0.1, -0.1, 0], eyeSquintRight: [-0.1, -0.1, 0]
  }},
  // Fear stays: tense, looking at the student, waiting (A20).
  anxious: { dt: [300, 3000, 1000], vs: {
    browInnerUp: [0.6, 0.55, 0], eyeWideLeft: [0.3, 0.25, 0], eyeWideRight: [0.3, 0.25, 0],
    eyeSquintLeft: [-0.2, -0.2, 0], eyeSquintRight: [-0.2, -0.2, 0]
  }}
};

/**
 * Behaviour per scripted line (audio id in audio/emma/manifest.json), from pitch/script.md,
 * docs/animations.md and the signs in cases/migraine.toml:
 *   react: face reaction (starts while the student is still talking, see "early reaction")
 *   delay: ms after the start of her line before the reaction (the opening waits for the light sensitivity)
 *   gap:   ms of silence before she answers (hesitation, swallowing); impatient lines answer at once.
 *          Off by default in the page (the system delay is pause enough); ?pauses=1 uses them.
 * Hand signs are tied to words of her line (WORD_EVENTS) or come after it (events_after_audio).
 */
export const LINE_BEHAVIOR = {
  opening:   { react: 'irritation', delay: 1600 },       // S07 eye roll after "Can we make this quick?"
  step1:     { react: 'relief', gap: 350 },               // S10: squint fades, exhale, small nod
  step2:     { react: 'pain' },                           // + touches her left temple on "Here." (A14)
  step3:     { },                                         // S08 confusion comes from its event
  step3_2:   { react: 'recall' },                         // + rubs ONLY her left temple on "Then this." (A11)
  step4:     { react: 'headShake' },
  step5:     { react: 'irritation' },
  step6:     { react: 'irritation' },                     // + after the line: nausea, hand to mouth (A21)
  'step6.5': { react: 'queasy', gap: 600 },               // swallows, then admits it; hand comes down
  step7:     { react: 'hesitant', gap: 650 },
  step8:     { react: 'embarrassed', gap: 800 },          // S09: looks away, a little ashamed
  step8_2:   { react: 'embarrassed', gap: 300 },
  step9:     { react: 'fear' },                           // S06 / EM1: the armour cracks, no hesitation
  step9_2:   { react: 'fear', gap: 200 },
  step10:    { react: 'relief', gap: 400 },               // S10 after empathy
  step10_2:  { react: 'anxious' }
};
export const LINE_REACTIONS = LINE_BEHAVIOR;              // (old name)

/** Events that happen on a word of her line instead of at its start. */
export const WORD_EVENTS = {
  'tool:point_to:behind left eye': 'here',               // "...behind my eye. Here."
  'sign_once:S02': 'then'                                 // "...Then this."
};

export function behaviorFor(audioId) {
  return LINE_BEHAVIOR[(audioId || '').replace(/_voice_only$/, '')] || {};
}

/**
 * Left temple hand signs for the demo, added at runtime as extra entries of patient_anims.mjs HAND_ANIMS
 * (that file is not changed; its arm driver plays them). Same contact model as its 'templeRub', mirrored to
 * the LEFT temple: only the left side hurts (one sided pain, A11).
 */
export function registerDemoHandAnims(HAND_ANIMS) {
  HAND_ANIMS.shieldLight = {
    holdSide: 'R',
    steps: [[0, { R: { b: 'Head', o: [0.030, 0.126, 0.153], f: [0.96, 0.22, -0.04],
      p: [0.18, -0.88, -0.43], ray: false, migraine: 'shade' }, ms: 920 }]]
  };
  // Use the existing nausea reach and facial timeline; the dialogue supplies the release.
  HAND_ANIMS.nauseaHeld = { ...HAND_ANIMS.handOverMouth, holdSide: 'R', steps: HAND_ANIMS.handOverMouth.steps.slice(0, 1) };
  const leftTemple = { b: 'Head', o: [0.079, 0.110, 0.057], f: [-0.18, 0.78, -0.58], p: [-0.91, -0.06, -0.40], migraine: 'temple' };
  HAND_ANIMS.templeRubLeft = {   // A11: 2 to 3 small circles, about 2 s, left side of the face tenser
    face: { dt: [400, 1800, 700], vs: {
      browDownLeft: [0.45, 0.45, 0], browDownRight: [0.2, 0.2, 0], eyeSquintLeft: [0.35, 0.35, 0], eyeSquintRight: [0.12, 0.12, 0],
      eyeBlinkLeft: [0.3, 0.3, 0], headRotateZ: [-0.03, -0.03, 0]
    }},
    keepOtherHand: true,
    steps: [[0, { L: { ...leftTemple, rub: { y: 0.006, z: 0.004, hz: 1.2 } }, ms: 750 }], [2400, { L: null, ms: 950 }]]
  };
  HAND_ANIMS.touchLeftTemple = { // A14 "Here.": fingers on the left temple, behind the eye, held 1.5 s
    face: { dt: [350, 1500, 600], vs: { browDownLeft: [0.35, 0.35, 0], eyeSquintLeft: [0.3, 0.3, 0] } },
    keepOtherHand: true,
    steps: [[0, { L: { ...leftTemple, migraine: 'point' }, ms: 650 }], [2100, { L: null, ms: 900 }]]
  };
}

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

/** End a running reaction early (e.g. 'thinking' when she starts to speak); the face eases back naturally. */
export function stopReaction(head, name) {
  const i = head.animQueue.findIndex(a => a.template.name === 'react_' + name);
  if (i !== -1) head.animQueue.splice(i, 1);
  if (name && R[name]) {
    // Ease out: a short template from the current pose back to neutral.
    const vs = {};
    for (const k of Object.keys(R[name].vs)) vs[k] = [R[name].vs[k][1] * 0.5, 0];
    head.animQueue.push(head.animFactory({ name: 'react_' + name + '_out', dt: [120, 250], vs }, false, 1, 1));
  }
}

/** Play the reaction that belongs to a scripted line. */
export function reactToLine(head, audioId) {
  const b = behaviorFor(audioId);
  if (!b.react) return null;
  playReaction(head, b.react, { delay: b.delay || 0 });
  return b.react;
}
