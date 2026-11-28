// patient_anims.mjs — seated patient + 5 procedural head/eye/face animations for TalkingHead.
// No hands, no mocap: all are keyframe templates over TalkingHead's virtual morph targets
// (headRotateX/Y/Z, eyesRotateX/Y, ARKit blendshapes). They blend with lip sync, blinking and breathing.
// Hand/body animations (section 1b) use IK on the arms and need 'three' from the page's import map.
//
// Conventions (verified in talkinghead.mjs):
//   headRotateX > 0  -> head down         headRotateY -> turn left/right       headRotateZ -> tilt
//   eyesRotateX > 0  -> gaze down         eyesRotateY -> gaze left/right
//   Rotation values are quaternion components (0.1 ≈ 11°).
//   dt[i] = duration until the i-th keyframe (ms); vs.x[i] = value at that keyframe (added to the baseline).

import * as THREE from 'three';

// ---------------------------------------------------------------------------
// 1) Five animations
// ---------------------------------------------------------------------------
export const PATIENT_ANIMS = {

  // Confusion: tilts head, raises brows asymmetrically, looks up and to the side, presses lips.
  confused: { dt: [400, 1700, 600], vs: {
    headRotateZ: [0.12, 0.12, 0], headRotateY: [0.06, 0.06, 0], headRotateX: [-0.03, -0.03, 0],
    browInnerUp: [0.6, 0.6, 0], browDownLeft: [0.4, 0.4, 0], browOuterUpRight: [0.5, 0.5, 0],
    eyesRotateX: [-0.3, -0.3, 0], eyesRotateY: [0.3, 0.3, 0],
    mouthPressLeft: [0.3, 0.3, 0], mouthRollLower: [0.3, 0.3, 0]
  }},

  // Disorientation: eyes lead, head follows; left -> right -> back.
  lookAround: { dt: [250, 500, 700, 300, 600, 700, 600], vs: {
    eyesRotateY: [0.6, 0.6, 0.6, -0.6, -0.6, -0.6, 0],
    headRotateY: [0, 0.18, 0.18, 0.18, -0.18, -0.18, 0],
    browInnerUp: [0.3, 0.3, 0.3, 0.3, 0.3, 0.3, 0]
  }},

  // Photophobia (migraine): squints, frowns, turns head away from the light and looks down.
  photophobia: { dt: [300, 500, 1600, 800], vs: {
    eyeSquintLeft: [0.8, 1, 1, 0], eyeSquintRight: [0.8, 1, 1, 0],
    eyeBlinkLeft: [0.4, 0.7, 0.6, 0], eyeBlinkRight: [0.4, 0.7, 0.6, 0],
    browDownLeft: [0.6, 0.8, 0.8, 0], browDownRight: [0.6, 0.8, 0.8, 0],
    noseSneerLeft: [0.2, 0.3, 0.3, 0], noseSneerRight: [0.2, 0.3, 0.3, 0],
    headRotateY: [0, -0.15, -0.15, 0], headRotateX: [0, 0.08, 0.08, 0],
    eyesRotateX: [0.3, 0.4, 0.4, 0]
  }},

  // Wave of throbbing pain: abruptly squeezes eyes shut, grimaces, holds briefly, then relaxes.
  painWince: { dt: [120, 900, 500], vs: {
    eyeBlinkLeft: [1, 1, 0], eyeBlinkRight: [1, 1, 0],
    eyeSquintLeft: [1, 1, 0], eyeSquintRight: [1, 1, 0],
    browDownLeft: [1, 1, 0], browDownRight: [1, 1, 0], browInnerUp: [0.5, 0.5, 0],
    noseSneerLeft: [0.6, 0.6, 0], noseSneerRight: [0.6, 0.6, 0],
    mouthPressLeft: [0.6, 0.6, 0], mouthPressRight: [0.6, 0.6, 0],
    mouthFrownLeft: [0.3, 0.3, 0], mouthFrownRight: [0.3, 0.3, 0],
    headRotateX: [0.06, 0.06, 0]
  }},

  // Exhaustion: slow, heavy blink, head droops, then slowly "pulls itself together".
  fatigue: { dt: [600, 1200, 800, 600], vs: {
    eyeBlinkLeft: [1, 1, 0.3, 0], eyeBlinkRight: [1, 1, 0.3, 0],
    headRotateX: [0.08, 0.1, 0.05, 0],
    browInnerUp: [0.3, 0.3, 0.2, 0]
  }}
};

/**
 * Play one animation (face-only from PATIENT_ANIMS or hands+body from HAND_ANIMS).
 * intensity scales the face/body amplitude, speed scales tempo
 * (personality: e.g. stoic patient intensity 0.6, anxious 1.3).
 */
export function playPatientAnim(head, name, { intensity = 1, speed = 1 } = {}) {
  if (HAND_ANIMS[name]) return playHandAnim(head, name, { intensity, speed });
  const t = PATIENT_ANIMS[name];
  if (!t) { console.warn('Unknown patient anim:', name); return false; }
  pushFaceAnim(head, name, t, intensity, speed);
  return true;
}

function pushFaceAnim(head, name, t, intensity, speed) {
  const id = 'pt_' + name;
  const i = head.animQueue.findIndex(a => a.template.name === id);
  if (i !== -1) head.animQueue.splice(i, 1); // don't stack the same animation twice
  head.animQueue.push(head.animFactory({ name: id, ...t }, false, 1 / speed, intensity));
}

// ---------------------------------------------------------------------------
// 1b) Hand + body animations (IK)
// ---------------------------------------------------------------------------
// The wrist is placed with TalkingHead's CCD IK solver (head.ikSolve) and the hand is then
// rotated explicitly, so the palm really lies on the body. Targets are attached to body
// bones, so they work on any avatar with the standard Mixamo/RPM rig.
//
// Target = { b, o, f, p }
//   b: bone, o: [x, y, z] offset -> point where the palm touches (metres, avatar frame:
//      +x = avatar's LEFT, +y = up, +z = forward). Optional b2 + t: lerp b -> b2 first.
//   f: direction the fingers point, p: direction the palm faces (both in the avatar frame).
// While a hand is held on a target, the target is re-solved every 200 ms, so the hand
// follows leaning, breathing and head motion.
// Step = [timeMs, { L, R, ms }]: L/R = target (move/hold), null (release to pose), undefined (keep).

const IN = [0, 0, -1]; // palm towards the body
const tg = (b, o, f, p = IN, extra = {}) => ({ b, o, f, p, ...extra });

// Right-hand (R) and left-hand (L) targets; s = +1 for the left hand, -1 for the right.
const CHEST  = (s, x = 0, y = 0)  => tg('Spine2', [x, 0.04 + y, 0.15], [s * -1, 0.35, 0]);
const BELLY  = (s, x = 0, y = 0)  => tg('Spine1', [x, -0.02 + y, 0.16], [s * -1, -0.15, 0]);
const MOUTH  = (s, x = 0, y = 0)  => tg('Head', [x, -0.015 + y, 0.13], [s * -0.85, 0.5, 0]);
const FIST   = (s, x = 0, y = 0)  => tg('Head', [x, -0.02 + y, 0.16], [s * -0.6, 0.8, 0], IN, { thick: 0.032, open: 0 });
const BROW   = (s, x = 0, y = 0)  => tg('Head', [x, 0.12 + y, 0.11], [s * -1, 0.15, 0]);
const EYES   = (s, x = 0, y = 0)  => tg('Head', [s * 0.045 + x, 0.07 + y, 0.13], [s * -0.25, 1, 0]);
const TEMPLE = (s, y = 0, z = 0)  => tg('Head', [s * 0.085, 0.08 + y, 0.05 + z], [0, 1, 0.25], [s * -1, 0, 0]);
const NECK   = (s, y = 0)         => tg('Neck', [s * 0.035, 0.0 + y, 0.05], [s * 0.6, 0.45, -0.6], [s * -0.7, 0, -0.7]); // fingers follow the neck towards the back
const SHOULDER = (s, y = 0)       => tg('Spine2', [s * 0.07, 0.06 + y, 0.085], [s * 0.85, 0.55, -0.25]); // upper chest below the shoulder, other hand
const PALMS  = (s, y = 0)         => tg('Spine2', [s * 0.012, -0.05 + y, 0.3], [s * -0.1, 0.55, 0.8], [s * -1, 0, 0], { ray: false });
const L = 1, R = -1;

/** Small circular (or vertical) rub around a base target. */
function rub(side, make, t0, n, period, amp = 0.025, vertical = false) {
  const steps = [];
  for (let i = 0; i < n; i++) {
    const a = (i / n) * Math.PI * 4;
    const dx = vertical ? 0 : Math.cos(a) * amp, dy = vertical ? Math.cos(a) * amp : Math.sin(a) * amp * 0.6;
    steps.push([t0 + i * period, { [side]: make(dx, dy), ms: period }]);
  }
  return steps;
}
const tremor = (n, ms, vs) => {
  const dt = Array(n).fill(ms), o = {};
  for (const [k, a] of Object.entries(vs)) o[k] = Array.from({ length: n }, (_, i) => i === n - 1 ? 0 : (i % 2 ? -a : a));
  return { dt, vs: o };
};

export const HAND_ANIMS = {

  // Levine sign: clenched fist pressed on the sternum, leans forward, grimaces (classic ACS).
  chestClutch: {
    face: { dt: [400, 2800, 900], vs: {
      handFistRight: [1, 1, 0], bodyRotateX: [0.12, 0.14, 0],
      browDownLeft: [0.8, 0.8, 0], browDownRight: [0.8, 0.8, 0], browInnerUp: [0.5, 0.5, 0],
      eyeSquintLeft: [0.8, 0.8, 0], eyeSquintRight: [0.8, 0.8, 0],
      mouthPressLeft: [0.6, 0.6, 0], mouthPressRight: [0.6, 0.6, 0], mouthFrownLeft: [0.4, 0.4, 0], mouthFrownRight: [0.4, 0.4, 0],
      headRotateX: [0.06, 0.06, 0]
    }},
    steps: [[0, { R: { ...CHEST(R, 0.01, -0.01), thick: 0.032, open: 0 }, ms: 500 }], [3300, { R: null, ms: 900 }]]
  },

  // Rubbing the chest with an open hand (discomfort, pressure).
  chestRub: {
    face: { dt: [500, 3000, 800], vs: {
      browInnerUp: [0.5, 0.5, 0], browDownLeft: [0.3, 0.3, 0], browDownRight: [0.3, 0.3, 0],
      mouthFrownLeft: [0.3, 0.3, 0], mouthFrownRight: [0.3, 0.3, 0], eyesRotateX: [0.2, 0.2, 0]
    }},
    steps: [[0, { R: CHEST(R), ms: 600 }], ...rub('R', (x, y) => CHEST(R, x, y), 600, 10, 300), [3800, { R: null, ms: 900 }]]
  },

  // Shortness of breath: hand flat on the chest, mouth open, fast shallow breaths.
  breathless: {
    face: { dt: [300, 350, 350, 350, 350, 350, 350, 350, 350, 600], vs: {
      chestInhale: [0.6, 0.2, 0.7, 0.2, 0.7, 0.2, 0.7, 0.2, 0.6, 0],
      jawOpen: [0.2, 0.12, 0.22, 0.12, 0.22, 0.12, 0.22, 0.12, 0.2, 0],
      browInnerUp: [0.6, 0.6, 0.6, 0.6, 0.6, 0.6, 0.6, 0.6, 0.6, 0],
      eyeWideLeft: [0.3, 0.3, 0.3, 0.3, 0.3, 0.3, 0.3, 0.3, 0.3, 0], eyeWideRight: [0.3, 0.3, 0.3, 0.3, 0.3, 0.3, 0.3, 0.3, 0.3, 0],
      bodyRotateX: [0.05, 0.02, 0.06, 0.02, 0.06, 0.02, 0.06, 0.02, 0.05, 0]
    }},
    steps: [[0, { R: CHEST(R, -0.01, 0.03), ms: 500 }], [3200, { R: null, ms: 900 }]]
  },

  // Cough into a fist: three jerks forward.
  cough: {
    face: { dt: [350, 150, 250, 150, 250, 150, 300, 600], vs: {
      handFistRight: [1, 1, 1, 1, 1, 1, 1, 0],
      bodyRotateX: [0.03, 0.14, 0.04, 0.14, 0.04, 0.12, 0.03, 0],
      jawOpen: [0, 0.35, 0.05, 0.35, 0.05, 0.3, 0, 0],
      eyeSquintLeft: [0.3, 1, 0.5, 1, 0.5, 1, 0.3, 0], eyeSquintRight: [0.3, 1, 0.5, 1, 0.5, 1, 0.3, 0],
      eyeBlinkLeft: [0, 0.8, 0.3, 0.8, 0.3, 0.8, 0, 0], eyeBlinkRight: [0, 0.8, 0.3, 0.8, 0.3, 0.8, 0, 0],
      browDownLeft: [0.3, 0.8, 0.5, 0.8, 0.5, 0.8, 0.3, 0], browDownRight: [0.3, 0.8, 0.5, 0.8, 0.5, 0.8, 0.3, 0]
    }},
    steps: [[0, { R: FIST(R), ms: 350 }], [1900, { R: null, ms: 700 }]]
  },

  // Radiating pain: right hand rubs the left chest towards the left shoulder.
  leftArmPain: {
    face: { dt: [400, 2600, 900], vs: {
      bodyRotateX: [0.06, 0.08, 0], bodyRotateY: [0.08, 0.08, 0], headRotateY: [0.1, 0.1, 0], eyesRotateY: [0.3, 0.3, 0], eyesRotateX: [0.2, 0.2, 0],
      browDownLeft: [0.6, 0.6, 0], browDownRight: [0.6, 0.6, 0], browInnerUp: [0.4, 0.4, 0],
      eyeSquintLeft: [0.6, 0.6, 0], eyeSquintRight: [0.6, 0.6, 0], mouthStretchLeft: [0.3, 0.3, 0], mouthStretchRight: [0.3, 0.3, 0]
    }},
    steps: [[0, { R: SHOULDER(L), ms: 600 }], ...rub('R', (x, y) => SHOULDER(L, y), 900, 7, 300, 0.025, true), [3100, { R: null, ms: 900 }]]
  },

  // Epigastric pain / nausea: both hands on the upper belly, leaning forward.
  stomachHold: {
    face: { dt: [600, 2800, 900], vs: {
      bodyRotateX: [0.18, 0.2, 0], headRotateX: [0.05, 0.05, 0],
      browInnerUp: [0.6, 0.6, 0], browDownLeft: [0.3, 0.3, 0], browDownRight: [0.3, 0.3, 0],
      mouthFrownLeft: [0.5, 0.5, 0], mouthFrownRight: [0.5, 0.5, 0], mouthRollLower: [0.3, 0.3, 0], eyesRotateX: [0.3, 0.3, 0]
    }},
    steps: [[0, { L: BELLY(L, 0.07), R: BELLY(R, -0.07, 0.03), ms: 700 }], [3400, { L: null, R: null, ms: 1000 }]]
  },

  // Nausea: hand over the mouth, swallowing.
  handOverMouth: {
    face: { dt: [400, 700, 300, 700, 300, 900, 700], vs: {
      eyeWideLeft: [0.3, 0.3, 0.2, 0.3, 0.2, 0.2, 0], eyeWideRight: [0.3, 0.3, 0.2, 0.3, 0.2, 0.2, 0],
      browInnerUp: [0.7, 0.7, 0.7, 0.7, 0.7, 0.6, 0], cheekPuff: [0.3, 0.4, 0.1, 0.4, 0.1, 0.2, 0],
      bodyRotateX: [0.05, 0.08, 0.04, 0.08, 0.04, 0.05, 0], eyesRotateX: [0.2, 0.3, 0.3, 0.3, 0.3, 0.3, 0]
    }},
    steps: [[0, { R: MOUTH(R), ms: 400 }], [3100, { R: null, ms: 800 }]]
  },

  // Sweating (diaphoresis): wipes the forehead.
  wipeSweat: {
    face: { dt: [500, 1300, 800], vs: {
      eyeSquintLeft: [0.5, 0.5, 0], eyeSquintRight: [0.5, 0.5, 0], eyeBlinkLeft: [0.3, 0.5, 0], eyeBlinkRight: [0.3, 0.5, 0],
      headRotateX: [-0.04, 0.03, 0], mouthPressLeft: [0.3, 0.3, 0], mouthPressRight: [0.3, 0.3, 0]
    }},
    steps: [[0, { R: BROW(R, -0.07), ms: 600 }], [700, { R: BROW(R, 0.05, 0.01), ms: 700 }], [1450, { R: BROW(R, -0.05), ms: 500 }], [2000, { R: null, ms: 800 }]]
  },

  // Face in hands: palms over the eyes, head down (migraine, despair).
  headInHands: {
    face: { dt: [700, 2800, 1000], vs: {
      bodyRotateX: [0.15, 0.18, 0], headRotateX: [0.12, 0.14, 0],
      eyeBlinkLeft: [1, 1, 0], eyeBlinkRight: [1, 1, 0], browInnerUp: [0.8, 0.8, 0],
      mouthFrownLeft: [0.5, 0.5, 0], mouthFrownRight: [0.5, 0.5, 0]
    }},
    steps: [[0, { L: EYES(L), R: EYES(R), ms: 800 }], [3500, { L: null, R: null, ms: 1000 }]]
  },

  // Rubbing both temples with fingertips, eyes closed (headache).
  templeRub: {
    face: { dt: [600, 3000, 800], vs: {
      eyeBlinkLeft: [1, 1, 0], eyeBlinkRight: [1, 1, 0], browDownLeft: [0.6, 0.6, 0], browDownRight: [0.6, 0.6, 0],
      browInnerUp: [0.4, 0.4, 0], headRotateX: [0.05, 0.05, 0], mouthPressLeft: [0.3, 0.3, 0], mouthPressRight: [0.3, 0.3, 0]
    }},
    steps: [[0, { L: TEMPLE(L), R: TEMPLE(R), ms: 700 }],
      ...rub('L', (x, y) => TEMPLE(L, y, x), 700, 10, 280, 0.012), ...rub('R', (x, y) => TEMPLE(R, y, x), 700, 10, 280, 0.012),
      [3600, { L: null, R: null, ms: 900 }]]
  },

  // Sore / stiff neck or throat: rubs the front-side of the neck, stretches the head.
  neckRub: {
    face: { dt: [600, 1400, 1400, 800], vs: {
      headRotateZ: [-0.08, -0.12, -0.06, 0], headRotateX: [-0.04, -0.06, 0.02, 0],
      eyeSquintLeft: [0.4, 0.5, 0.4, 0], eyeSquintRight: [0.4, 0.5, 0.4, 0], browDownLeft: [0.3, 0.4, 0.3, 0], browDownRight: [0.3, 0.4, 0.3, 0]
    }},
    steps: [[0, { R: NECK(R), ms: 700 }], ...rub('R', (x, y) => NECK(R, y), 700, 8, 320, 0.02, true), [3400, { R: null, ms: 900 }]]
  },

  // Chills / fever: rubs the hands together in front of the chest, trembling, teeth chattering.
  shiver: {
    face: tremor(28, 110, { bodyRotateZ: 0.012, bodyRotateY: 0.01, jawOpen: 0.04, browInnerUp: 0.5 }),
    steps: [[0, { L: PALMS(L), R: PALMS(R), ms: 700 }],
      ...rub('L', (x, y) => PALMS(L, y), 700, 10, 220, 0.03, true), ...rub('R', (x, y) => PALMS(R, -y), 700, 10, 220, 0.03, true),
      [3000, { L: null, R: null, ms: 900 }]]
  }
};

// IK chains: the wrist (Hand bone) is the effector; the hand rotation is set separately.
const IK = {
  L: () => ({ iterations: 25, root: 'LeftShoulder', effector: 'LeftHand', links: [
    { link: 'LeftForeArm', minx: -0.5, maxx: 1.5, miny: -1.5, maxy: 1.5, minz: -0.5, maxz: 3, maxAngle: 0.25 },
    { link: 'LeftArm', minx: -1.5, maxx: 1.5, miny: -1.5, maxy: 1.5, minz: -1, maxz: 3 }
  ]}),
  R: () => ({ iterations: 25, root: 'RightShoulder', effector: 'RightHand', links: [
    { link: 'RightForeArm', minx: -0.5, maxx: 1.5, miny: -1.5, maxy: 1.5, minz: -3, maxz: 0.5, maxAngle: 0.25 },
    { link: 'RightArm', minx: -1.5, maxx: 1.5, miny: -1.5, maxy: 1.5, minz: -3, maxz: 1 }
  ]})
};
const BONES = { L: ['LeftArm', 'LeftForeArm', 'LeftHand'], R: ['RightArm', 'RightForeArm', 'RightHand'] };
const FINGERS = Object.fromEntries(['L', 'R'].map(s => [s, ['Thumb', 'Index', 'Middle', 'Ring', 'Pinky']
  .flatMap(f => [1, 2, 3].map(i => (s === 'L' ? 'Left' : 'Right') + 'Hand' + f + i))]));
const IDENTITY = new THREE.Quaternion();
const TORSO_BONE = /^(Spine|Neck|Head|Hips)/;
const DEG = Math.PI / 180;
const SWIVEL = [0, ...Array.from({ length: 12 }, (_, i) => [(i + 1) * 10, -(i + 1) * 10]).flat(), 150, -150, 180]; // elbow swivel candidates (deg)
const lastElbow = { L: null, R: null }; // previous elbow position: keeps the swivel choice stable

// --- Body geometry helpers (cached per avatar) ------------------------------
const bodyCache = new WeakMap();

/** Dominant bone index of every vertex. */
function dominantBones(mesh) {
  const si = mesh.geometry.attributes.skinIndex, sw = mesh.geometry.attributes.skinWeight;
  const dom = new Int16Array(si.count);
  for (let i = 0; i < si.count; i++) {
    let best = 0, bw = -1;
    for (let k = 0; k < 4; k++) { const w = sw.getComponent(i, k); if (w > bw) { bw = w; best = si.getComponent(i, k); } }
    dom[i] = best;
  }
  return dom;
}

function bodyInfo(head) {
  const avatar = head.armature;
  let c = bodyCache.get(avatar);
  if (c) return c;
  const ray = [], torso = [];
  head.scene.traverse(o => {
    if (!o.isMesh || /eye|teeth|tongue/i.test(o.name)) return;
    let a = o; while (a && a !== avatar && a !== head.scene) a = a.parent;
    if (!o.isSkinnedMesh && a !== avatar) return; // chair etc.
    const dom = o.isSkinnedMesh ? dominantBones(o) : null;
    ray.push({ mesh: o, dom });
    // Sample torso/neck/head vertices (not hair/glasses) for elbow-swivel collision checks.
    if (dom && !/hair|glass/i.test(o.name)) {
      const idx = [];
      for (let i = 0; i < dom.length; i += 2) if (TORSO_BONE.test(o.skeleton.bones[dom[i]].name)) idx.push(i);
      torso.push({ mesh: o, idx });
    }
  });
  // Rest orientation of the anchor bones (seated, upright): targets follow these bones when
  // the patient leans or turns the head.
  const rest = {};
  for (const n of ['Hips', 'Spine', 'Spine1', 'Spine2', 'Neck', 'Head']) {
    const b = avatar.getObjectByName(n);
    if (b) rest[n] = b.getWorldQuaternion(new THREE.Quaternion()).invert();
  }
  c = { ray, torso, rest, meshes: ray.map(r => r.mesh), raycaster: new THREE.Raycaster() };
  bodyCache.set(avatar, c);
  return c;
}

/** First body surface point along the ray (ignores the moving arm/hand itself). */
function bodySurface(head, origin, dir, side, far = 0.6) {
  const own = new RegExp('^' + (side === 'L' ? 'Left' : 'Right') + '(Arm|ForeArm|Hand)');
  const info = bodyInfo(head);
  info.raycaster.set(origin, dir); info.raycaster.far = far;
  for (const hit of info.raycaster.intersectObjects(info.meshes, false)) {
    const r = info.ray.find(r => r.mesh === hit.object);
    if (r?.dom && hit.face && own.test(hit.object.skeleton.bones[r.dom[hit.face.a]].name)) continue;
    return hit.point;
  }
  return null;
}

/** World positions of the sampled torso/head vertices in the current pose. */
function torsoPoints(head) {
  const out = [], v = new THREE.Vector3();
  for (const { mesh, idx } of bodyInfo(head).torso) {
    mesh.updateMatrixWorld();
    for (const i of idx) { mesh.getVertexPosition(i, v); out.push(v.clone().applyMatrix4(mesh.matrixWorld)); }
  }
  return out;
}

const _seg = new THREE.Vector3(), _cp = new THREE.Vector3();
function segDist(p, a, b) {
  _seg.subVectors(b, a);
  const t = Math.max(0, Math.min(1, _cp.subVectors(p, a).dot(_seg) / _seg.lengthSq()));
  return _cp.copy(a).addScaledVector(_seg, t).distanceTo(p);
}

// --- Reaching -----------------------------------------------------------------
/**
 * Move one hand to a target: snap the palm onto the real body surface (raycast),
 * solve the arm with IK, swivel the elbow around the shoulder–wrist axis to keep the
 * arm out of the body, then orient the hand. out > 0 stops that far in front of the target.
 */
function reach(head, side, t, ms, out = 0) {
  const arm = head.armature;
  arm.updateMatrixWorld(true);
  const anchor = arm.getObjectByName(t.b), info = bodyInfo(head);
  // Avatar frame, rotated with the anchor bone since rest (leaning, head turns).
  const aq = arm.quaternion.clone();
  if (info.rest[t.b]) aq.premultiply(anchor.getWorldQuaternion(new THREE.Quaternion()).multiply(info.rest[t.b]));
  const dir = v => new THREE.Vector3(...v).applyQuaternion(aq).normalize();
  const [hand, fore, upper] = BONES[side].slice().reverse();

  // Hand basis: local +y = fingers, local +z = palm normal (verified on brunette + mpfb rigs).
  const f = dir(t.f), p = dir(t.p);
  p.sub(f.clone().multiplyScalar(p.dot(f))).normalize();
  const qWorld = new THREE.Quaternion().setFromRotationMatrix(
    new THREE.Matrix4().makeBasis(new THREE.Vector3().crossVectors(f, p), f, p));

  // Guessed contact point from the bone + offset ...
  const c = anchor.getWorldPosition(new THREE.Vector3());
  if (t.b2) c.lerp(arm.getObjectByName(t.b2).getWorldPosition(new THREE.Vector3()), t.t ?? 0.5);
  c.add(new THREE.Vector3(...t.o).applyQuaternion(aq));
  // ... snapped onto the real surface along the palm direction.
  if (t.ray !== false) {
    const s = bodySurface(head, c.clone().addScaledVector(p, -0.25), p, side);
    if (s) c.copy(s).addScaledVector(p, -0.006);
  }
  if (out) c.addScaledVector(p, -out);

  // Wrist = contact - half a hand along the fingers - hand thickness.
  const len = arm.getObjectByName(hand + 'Middle1').getWorldPosition(new THREE.Vector3())
    .distanceTo(arm.getObjectByName(hand).getWorldPosition(new THREE.Vector3())) || 0.09;
  const wrist = c.clone().addScaledVector(f, -0.55 * len).addScaledVector(p, -(t.thick ?? 0.022));

  // IK into the helper skeleton only (d = null), then pick the best elbow swivel.
  head.ikSolve(IK[side](), wrist, false, null);
  const ik = head.ikMesh, bU = ik.getObjectByName(upper), bF = ik.getObjectByName(fore), bH = ik.getObjectByName(hand);
  ik.updateMatrixWorld(true);
  const S = bU.getWorldPosition(new THREE.Vector3()), W = bH.getWorldPosition(new THREE.Vector3());
  const axis = W.clone().sub(S).normalize();
  const q0 = bU.quaternion.clone(), qParent = bU.parent.getWorldQuaternion(new THREE.Quaternion());
  const qParentInv = qParent.clone().invert();
  const pts = torsoPoints(head).filter(q => q.distanceTo(S) > 0.12);
  const spine = arm.getObjectByName('Spine2').getWorldPosition(new THREE.Vector3());
  const back = new THREE.Vector3(0, 0, -1).applyQuaternion(arm.quaternion);
  let best = null;
  for (const deg of SWIVEL) {
    const R = new THREE.Quaternion().setFromAxisAngle(axis, deg * DEG);
    bU.quaternion.copy(qParentInv).multiply(R).multiply(qParent).multiply(q0);
    bU.updateMatrixWorld(true);
    const E = bF.getWorldPosition(new THREE.Vector3()), Wn = bH.getWorldPosition(new THREE.Vector3());
    const Wf = E.clone().lerp(Wn, 0.8);
    let pen = 0;
    for (const q of pts) {
      pen += Math.max(0, 0.05 - segDist(q, S, E));
      if (q.distanceTo(c) > 0.07) pen += Math.max(0, 0.032 - segDist(q, E, Wf)); // forearm may rest on the body
    }
    const score = pen
      + 0.0006 * Math.abs(deg)                                   // prefer the IK solution
      + (lastElbow[side] ? 0.4 * E.distanceTo(lastElbow[side]) : 0) // no elbow jumps between solves
      + 1.5 * Math.max(0, E.y - S.y + 0.08)                      // a raised elbow looks odd: keep it well below the shoulder
      + 0.6 * Math.max(0, E.clone().sub(spine).dot(back) - 0.05); // elbow behind the back
    if (!best || score < best.score) best = { score, q: bU.quaternion.clone(), E };
  }
  bU.quaternion.copy(best.q);
  bU.updateMatrixWorld(true);
  lastElbow[side] = best.E;

  // Apply arm + forearm from the helper skeleton, hand relative to the solved forearm.
  const set = (name, q) => {
    const prop = head.poseTarget.props[name + '.quaternion'];
    prop.copy(q); prop.t = head.animClock; prop.d = ms;
  };
  set(upper, bU.quaternion);
  set(fore, bF.quaternion);
  set(hand, bF.getWorldQuaternion(new THREE.Quaternion()).invert().multiply(qWorld));

  // Open (straighten) the fingers so curled fingertips don't sink into the body.
  // Fists still work: handFistLeft/Right is applied as a delta on top of this.
  const open = t.open ?? 0.8;
  for (const b of FINGERS[side]) {
    if (!head.poseTarget.props[b + '.quaternion']) continue;
    set(b, head.getPoseTemplateProp(b + '.quaternion').clone().slerp(IDENTITY, open));
  }
}

function release(head, side, ms) {
  lastElbow[side] = null;
  for (const b of [...BONES[side], ...FINGERS[side]]) {
    const k = b + '.quaternion', p = head.poseTarget.props[k];
    if (!p) continue;
    p.copy(head.getPoseTemplateProp(k));
    p.t = head.animClock;
    p.d = ms;
  }
}

let handRun = null;

/** Stop the running hand animation (hands go back to the pose). */
export function stopHandAnim(head, ms = 800) {
  if (!handRun) return;
  handRun.timers.forEach(clearTimeout);
  clearInterval(handRun.tick);
  for (const s of ['L', 'R']) if (handRun.hold[s]) release(head, s, ms);
  handRun = null;
}

const VIA = 0.12; // approach / leave via a point this far in front of the target (m)

function playHandAnim(head, name, { intensity = 1, speed = 1 } = {}) {
  const a = HAND_ANIMS[name];
  stopHandAnim(head, 500);
  if (a.face) pushFaceAnim(head, name, a.face, intensity, speed);
  const k = 1 / speed;
  const run = handRun = { hold: { L: null, R: null }, busy: { L: 0, R: 0 }, timers: [], tick: null };
  const later = (ms, fn) => run.timers.push(setTimeout(fn, ms));
  const apply = s => {
    const ms = (s.ms ?? 600) * k;
    for (const side of ['L', 'R']) {
      const next = s[side], prev = run.hold[side];
      if (next === undefined) continue;
      if (next === null) {
        // Leave: back off from the body first, then return to the pose.
        run.hold[side] = null;
        if (prev) { reach(head, side, prev, 0.4 * ms, VIA); later(0.4 * ms, () => release(head, side, 0.6 * ms)); }
        else release(head, side, ms);
      } else if (!prev) {
        // Arrive: first to a point in front of the target, then onto it.
        run.hold[side] = next;
        reach(head, side, next, 0.55 * ms, VIA);
        later(0.55 * ms, () => { if (run.hold[side] === next) reach(head, side, next, 0.45 * ms); });
      } else {
        // Move along the body: long moves are split so each step is snapped onto the surface
        // (a straight line between two points on a convex head would cut through it).
        run.hold[side] = next;
        const d = prev.b === next.b ? Math.hypot(...next.o.map((v, i) => v - prev.o[i])) : 0;
        const n = Math.min(6, Math.ceil(d / 0.025));
        if (n > 1) {
          for (let i = 1; i <= n; i++) {
            const u = i / n, mix = (a, b) => a.map((v, j) => v + (b[j] - v) * u);
            const step = i === n ? next : { ...next, o: mix(prev.o, next.o), f: mix(prev.f, next.f), p: mix(prev.p, next.p) };
            later((i - 1) * ms / n, () => { if (run.hold[side] === next) reach(head, side, step, ms / n); });
          }
        } else reach(head, side, next, ms);
      }
      run.busy[side] = performance.now() + ms;
    }
  };
  for (const [t, s] of a.steps) later(t * k, () => apply(s));
  // Keep held hands on their (moving) targets.
  run.tick = setInterval(() => {
    const now = performance.now();
    for (const side of ['L', 'R'])
      if (run.hold[side] && now >= run.busy[side]) reach(head, side, run.hold[side], 220);
  }, 200);
  const end = Math.max(...a.steps.map(([t, s]) => t + (s.ms ?? 600))) * k;
  later(end + 50, () => { if (handRun === run) { clearInterval(run.tick); handRun = null; } });
  return true;
}

// ---------------------------------------------------------------------------
// 2) Sitting
// ---------------------------------------------------------------------------
// TalkingHead moods switch STANDING poses (side/hip/straight...) every 5–30 s.
// So every mood gets a "pose" animation that never fires, and the sitting pose stays.
const NO_POSE = { name: 'pose', delay: 1e9, dt: [], vs: {} };

export function disableStandingPoses(head) {
  for (const mood of Object.values(head.animMoods)) {
    const i = mood.anims.findIndex(a => a.name === 'pose');
    if (i !== -1) mood.anims[i] = NO_POSE;
    else mood.anims.push(NO_POSE);
  }
  const q = head.animQueue.find(a => a.template.name === 'pose');
  if (q) q.ts[0] = Infinity;
  // speakWithHands is already disabled when the pose is not "standing" (talkinghead.mjs), so the hands stay still.
}

/**
 * Seat the avatar. fbxUrl = Mixamo "Sitting Idle" (or similar) FBX, "Without Skin".
 * Only the clip's first frame is used as a static pose; head/eyes/face stay alive.
 */
export async function sitDown(head, fbxUrl) {
  disableStandingPoses(head);
  await head.playPose(fbxUrl, null, 1e7);
}

/**
 * Built-in "chair" pose (no Mixamo FBX): upper body from 'straight',
 * hips and knees bent ~90°, hands on thighs.
 */
export function addChairPose(head, legs = {}, armT = 0.3, foreT = 0.6) {
  const P = JSON.parse(JSON.stringify(head.poseTemplates['straight'].props));
  // Arms: upper arm slightly forward (lerp towards 'sitting'), elbow bent -> hands on thighs.
  const S = head.poseTemplates['sitting'].props;
  const lerp = (a, b, t) => ({ x: a.x + (b.x - a.x) * t, y: a.y + (b.y - a.y) * t, z: a.z + (b.z - a.z) * t });
  for (const side of ['Left', 'Right']) {
    P[side + 'Arm.rotation'] = lerp(P[side + 'Arm.rotation'], S[side + 'Arm.rotation'], armT);
    P[side + 'ForeArm.rotation'] = lerp(P[side + 'ForeArm.rotation'], S[side + 'ForeArm.rotation'], foreT);
  }
  Object.assign(P, {
    'Hips.position': { x: 0, y: 0.56, z: 0 },
    'LeftUpLeg.rotation':  { x: -1.52, y: -0.12, z: 3.126 },
    'RightUpLeg.rotation': { x: -1.52, y: 0.12, z: 3.124 },
    'LeftLeg.rotation':  { x: -1.55, y: 0, z: 0 },
    'RightLeg.rotation': { x: -1.55, y: 0, z: 0 },
    'LeftFoot.rotation':  { x: 1.1, y: -0.06, z: 0.2 },
    'RightFoot.rotation': { x: 1.1, y: 0.06, z: -0.2 },
    ...legs
  });
  head.poseTemplates['chair'] = { sitting: true, props: P };
}

/** Seat the avatar in the built-in 'chair' pose. */
export function sitDownBuiltin(head) {
  if (!head.poseTemplates['chair']) addChairPose(head);
  disableStandingPoses(head);
  head.playPose('chair', null, 1e7);
}

/**
 * Resolves once the avatar has sat down: the Hips bone has dropped (minDrop m below where it
 * was when called) and then stopped moving. Gives up after maxMs.
 */
export function waitForPose(head, { minDrop = 0.15, maxMs = 8000 } = {}) {
  const hips = head.armature.getObjectByName('Hips');
  const pos = () => hips.getWorldPosition(hips.position.clone());
  const y0 = pos().y;
  return new Promise(resolve => {
    let last = pos(), still = 0;
    const t0 = performance.now();
    const id = setInterval(() => {
      const p = pos();
      still = p.distanceTo(last) < 0.001 ? still + 1 : 0;
      last = p;
      if ((y0 - p.y > minDrop && still >= 3) || performance.now() - t0 > maxMs) { clearInterval(id); resolve(); }
    }, 150);
  });
}

/** World height of the Head bone (m). */
export function headBoneY(head) {
  const b = head.armature.getObjectByName('Head');
  b.updateWorldMatrix(true, false);
  return b.matrixWorld.elements[13];
}

/** Shift the framing ('upper' or 'head') by the head height difference (standing -> seated). */
export function fitView(head, standingHeadY, view = 'upper') {
  const zBase = { head: 2, upper: 4.5, mid: 8 }[view] ?? 4.5;
  const dy = standingHeadY - headBoneY(head);
  const k = Math.tan(head.camera.fov * Math.PI / 360) * (zBase + (head.opt.cameraDistance || 0));
  const cameraY = (head.opt.cameraY || 0) + dy / k;
  head.setView(view, { cameraY });
  return cameraY;
}
export const fitUpperView = (head, y) => fitView(head, y, 'upper');

/**
 * Simple box chair placed under the hips (call once the pose has settled).
 * Barely visible in the 'upper' view; useful for the 'full' view and recordings.
 */
export function addChair(head, THREE) {
  const hips = head.armature.getObjectByName('Hips');
  hips.updateWorldMatrix(true, false);
  const e = hips.matrixWorld.elements;
  const seatHeight = Math.max(0.3, e[13] - 0.1), x = e[12], z = e[14] + 0.12;
  return buildChair(head, THREE, { seatHeight, x, z });
}

function buildChair(head, THREE, { seatHeight, x, z }) {
  const mat = new THREE.MeshStandardMaterial({ color: 0x5a4a3a, roughness: 0.8 });
  const g = new THREE.Group();
  const box = (w, h, d, x, y, zz) => {
    const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat);
    m.position.set(x, y, zz); g.add(m);
  };
  box(0.48, 0.04, 0.46, 0, seatHeight, 0);                         // seat
  box(0.48, 0.5, 0.04, 0, seatHeight + 0.27, -0.24);               // backrest
  for (const [x, zz] of [[-0.21, -0.2], [0.21, -0.2], [-0.21, 0.2], [0.21, 0.2]])
    box(0.04, seatHeight, 0.04, x, seatHeight / 2, zz);            // legs
  g.position.set(x, 0, z);
  head.scene.add(g);
  return g;
}

// ---------------------------------------------------------------------------
// 3) "migraine" mood (baseline state between animations)
// ---------------------------------------------------------------------------
export function addMigraineMood(head) {
  // Shallow copy (TalkingHead's deepCopy goes through JSON and loses the eye-contact functions).
  const n = head.animMoods['neutral'];
  const m = { speech: { ...n.speech }, anims: n.anims };
  m.baseline = {
    eyesLookDown: 0.25,
    eyeSquintLeft: 0.3, eyeSquintRight: 0.3,
    browDownLeft: 0.25, browDownRight: 0.25,
    mouthPressLeft: 0.1, mouthPressRight: 0.1
  };
  // Less head sway (movement hurts), slower breathing.
  m.anims = m.anims.map(a => {
    if (a.name === 'pose') return NO_POSE;
    if (a.name === 'head') return { name: 'head',
      idle: { delay: [500, 2000], dt: [[2000, 6000]], vs: { bodyRotateX: [[0.02, 0.08]], bodyRotateY: [[-0.08, 0.08]], bodyRotateZ: [[-0.03, 0.03]] } },
      speaking: { dt: [[0, 1000, 0]], vs: { bodyRotateX: [[0, 0.08]], bodyRotateY: [[-0.05, 0.05]], bodyRotateZ: [[-0.04, 0.04]] } }
    };
    if (a.name === 'breathing') return { name: 'breathing', delay: 1500, dt: [1500, 600, 1300], vs: { chestInhale: [0.5, 0.5, 0] } };
    return a;
  });
  head.animMoods['migraine'] = m;
}

/** How much the patient looks the student in the eye (0–1). Lower = avoids eye contact. */
export function setEyeContact(head, idle = 0.2, speaking = 0.5) {
  head.opt.avatarIdleEyeContact = idle;
  head.opt.avatarSpeakingEyeContact = speaking;
}
