// patient_anims.mjs — seated patient animations for TalkingHead, no mocap needed.
//   Section 1:  5 face/head animations: keyframe templates over TalkingHead's virtual morph targets
//               (headRotateX/Y/Z, eyesRotateX/Y, ARKit blendshapes); they blend with lip sync,
//               blinking and breathing.
//   Section 1b: 12 hand/body animations: a per-frame arm driver (two-bone IK, contacts on the
//               real body surface, collision-aware elbow, smooth paths) plus a face template.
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
// 1b) Hand + body animations (per-frame arm driver)
// ---------------------------------------------------------------------------
// TalkingHead re-applies the pose to the bones every frame and then calls opt.update(dt).
// We hook in there and drive the arms ourselves every frame:
//   - the contact point is found once by raycasting the real (skinned) body and is stored in
//     the anchor bone's local space, so the hand follows leaning, breathing and head motion;
//   - the hand travels from the pose (lap) to the contact on a smooth arc in front of the body
//     (smootherstep speed profile: no stop-and-go), and back the same way on release;
//   - the arm is solved with an analytic two-bone IK; the elbow side (pole) is chosen once per
//     target with a body-collision check and kept, so the elbow never flips;
//   - rubbing is a continuous sine offset; fingers open on contact (fists stay closed).
//
// Target = { b, o, f, p, thick?, open?, ray?, rub? }
//   b: anchor bone, o: [x, y, z] guessed contact (metres, avatar frame: +x = avatar's LEFT,
//      +y = up, +z = forward), f: finger direction, p: palm direction (avatar frame).
//   thick: hand thickness behind the contact (default 0.022), open: finger opening 0..1
//   (default 0.8), ray: false = no surface snapping, rub: { x, y, hz, phase } sine amplitude (m).
// Step = [timeMs, { L, R, ms }]: L/R = target (reach / move there), null (release), undefined (keep).

const IN = [0, 0, -1]; // palm towards the body
const tg = (b, o, f, p = IN, extra = {}) => ({ b, o, f, p, ...extra });
const L = 1, R = -1;   // side multipliers for x

// s = +1 for the left hand, -1 for the right hand.
const CHEST    = (s, x = 0, y = 0) => tg('Spine2', [x, 0.04 + y, 0.15], [s * -1, 0.35, 0]);
const BELLY    = (s, x = 0, y = 0) => tg('Spine1', [x, -0.02 + y, 0.16], [s * -1, -0.15, 0]);
const MOUTH    = (s)               => tg('Head', [s * 0.012, 0.003, 0.115], [-s * 0.84, 0.53, -0.12], IN, { migraine: 'mouth' });
const FIST     = (s)               => tg('Head', [0, -0.02, 0.16], [s * -0.6, 0.8, 0], IN, { thick: 0.032, open: 0 });
const BROW     = (s, x = 0, y = 0) => tg('Head', [x, 0.12 + y, 0.11], [s * -1, 0.15, 0]);
const EYES     = (s)               => tg('Head', [s * 0.055, 0.095, 0.13], [-s * 0.17, 0.96, -0.14], IN, { migraine: 'eyes' });
const TEMPLE   = (s)               => tg('Head', [s * 0.079, s > 0 ? 0.110 : 0.117, s > 0 ? 0.057 : 0.062], [-s * 0.18, 0.78, -0.58], [-s * 0.91, -0.06, -0.40], { migraine: 'temple' });
const NECK     = (s)               => tg('Neck', [s * 0.03, 0.0, 0.06], [s * 0.45, 0.85, -0.25], [s * -0.4, 0, -0.92]);
const CRADLE   = (s)               => tg('Spine', [s * -0.07, 0.04, 0.18], [s * -1, 0.1, 0.15]);     // forearm across the belly
const GRIP     = (s)               => tg(s > 0 ? 'LeftForeArm' : 'RightForeArm', [0, 0.03, 0.02], [s * 0.6, -0.2, -0.75], [0.05, -1, -0.25],
                                         { b2: s > 0 ? 'LeftHand' : 'RightHand', t: 0.45, thick: 0.02 }); // other hand grips this forearm
const PALMS    = (s)               => tg('Spine2', [s * 0.012, -0.05, 0.3], [s * -0.1, 0.55, 0.8], [s * -1, 0, 0], { ray: false });

const tremor = (n, ms, vs) => {
  const dt = Array(n).fill(ms), o = {};
  for (const [k, a] of Object.entries(vs)) o[k] = Array.from({ length: n }, (_, i) => i === n - 1 ? 0 : (i % 2 ? -a : a));
  return { dt, vs: o };
};

export const HAND_ANIMS = {

  // Levine sign: clenched fist pressed on the sternum, leans forward, grimaces (classic ACS).
  chestClutch: {
    face: { dt: [500, 2800, 1000], vs: {
      handFistRight: [1, 1, 0], bodyRotateX: [0.12, 0.14, 0],
      browDownLeft: [0.8, 0.8, 0], browDownRight: [0.8, 0.8, 0], browInnerUp: [0.5, 0.5, 0],
      eyeSquintLeft: [0.8, 0.8, 0], eyeSquintRight: [0.8, 0.8, 0],
      mouthPressLeft: [0.6, 0.6, 0], mouthPressRight: [0.6, 0.6, 0], mouthFrownLeft: [0.4, 0.4, 0], mouthFrownRight: [0.4, 0.4, 0],
      headRotateX: [0.06, 0.06, 0]
    }},
    steps: [[0, { R: { ...CHEST(R, 0.01, -0.01), thick: 0.032, open: 0 }, ms: 700 }], [3300, { R: null, ms: 1000 }]]
  },

  // Rubbing the chest with an open hand (discomfort, pressure).
  chestRub: {
    face: { dt: [500, 3000, 900], vs: {
      browInnerUp: [0.5, 0.5, 0], browDownLeft: [0.3, 0.3, 0], browDownRight: [0.3, 0.3, 0],
      mouthFrownLeft: [0.3, 0.3, 0], mouthFrownRight: [0.3, 0.3, 0], eyesRotateX: [0.2, 0.2, 0]
    }},
    steps: [[0, { R: { ...CHEST(R), rub: { x: 0.025, y: 0.015, hz: 1.1 } }, ms: 750 }], [3700, { R: null, ms: 1000 }]]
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
    steps: [[0, { R: CHEST(R, -0.01, 0.03), ms: 700 }], [3200, { R: null, ms: 1000 }]]
  },

  // Cough into a fist: three jerks forward.
  cough: {
    face: { dt: [450, 150, 250, 150, 250, 150, 300, 700], vs: {
      handFistRight: [1, 1, 1, 1, 1, 1, 1, 0],
      bodyRotateX: [0.03, 0.14, 0.04, 0.14, 0.04, 0.12, 0.03, 0],
      jawOpen: [0, 0.35, 0.05, 0.35, 0.05, 0.3, 0, 0],
      eyeSquintLeft: [0.3, 1, 0.5, 1, 0.5, 1, 0.3, 0], eyeSquintRight: [0.3, 1, 0.5, 1, 0.5, 1, 0.3, 0],
      eyeBlinkLeft: [0, 0.8, 0.3, 0.8, 0.3, 0.8, 0, 0], eyeBlinkRight: [0, 0.8, 0.3, 0.8, 0.3, 0.8, 0, 0],
      browDownLeft: [0.3, 0.8, 0.5, 0.8, 0.5, 0.8, 0.3, 0], browDownRight: [0.3, 0.8, 0.5, 0.8, 0.5, 0.8, 0.3, 0]
    }},
    steps: [[0, { R: FIST(R), ms: 550 }], [2000, { R: null, ms: 900 }]]
  },

  // Radiating pain: holds the aching left arm against the belly and rubs the forearm.
  leftArmPain: {
    face: { dt: [500, 2600, 1000], vs: {
      bodyRotateX: [0.06, 0.08, 0], bodyRotateY: [0.08, 0.08, 0], headRotateY: [0.1, 0.1, 0], eyesRotateY: [0.3, 0.3, 0], eyesRotateX: [0.2, 0.2, 0],
      browDownLeft: [0.6, 0.6, 0], browDownRight: [0.6, 0.6, 0], browInnerUp: [0.4, 0.4, 0],
      eyeSquintLeft: [0.6, 0.6, 0], eyeSquintRight: [0.6, 0.6, 0], mouthStretchLeft: [0.3, 0.3, 0], mouthStretchRight: [0.3, 0.3, 0]
    }},
    steps: [[0, { L: CRADLE(L), ms: 800 }], [650, { R: { ...GRIP(L), rub: { x: 0.03, y: 0, hz: 1.1 } }, ms: 750 }],
      [3100, { L: null, R: null, ms: 1000 }]]
  },

  // Epigastric pain / nausea: both hands on the upper belly, leaning forward.
  stomachHold: {
    face: { dt: [600, 2800, 1000], vs: {
      bodyRotateX: [0.18, 0.2, 0], headRotateX: [0.05, 0.05, 0],
      browInnerUp: [0.6, 0.6, 0], browDownLeft: [0.3, 0.3, 0], browDownRight: [0.3, 0.3, 0],
      mouthFrownLeft: [0.5, 0.5, 0], mouthFrownRight: [0.5, 0.5, 0], mouthRollLower: [0.3, 0.3, 0], eyesRotateX: [0.3, 0.3, 0]
    }},
    steps: [[0, { L: BELLY(L, 0.07), R: BELLY(R, -0.07, 0.03), ms: 800 }], [3400, { L: null, R: null, ms: 1000 }]]
  },

  // Nausea: hand over the mouth, swallowing.
  handOverMouth: {
    face: { dt: [500, 700, 300, 700, 300, 900, 800], vs: {
      eyeWideLeft: [0.3, 0.3, 0.2, 0.3, 0.2, 0.2, 0], eyeWideRight: [0.3, 0.3, 0.2, 0.3, 0.2, 0.2, 0],
      browInnerUp: [0.7, 0.7, 0.7, 0.7, 0.7, 0.6, 0], cheekPuff: [0.3, 0.4, 0.1, 0.4, 0.1, 0.2, 0],
      bodyRotateX: [0.05, 0.08, 0.04, 0.08, 0.04, 0.05, 0], eyesRotateX: [0.2, 0.3, 0.3, 0.3, 0.3, 0.3, 0]
    }},
    steps: [[0, { R: MOUTH(R), ms: 880 }], [3100, { R: null, ms: 1000 }]]
  },

  // Sweating (diaphoresis): wipes the forehead from one side to the other.
  wipeSweat: {
    face: { dt: [600, 1500, 900], vs: {
      eyeSquintLeft: [0.5, 0.5, 0], eyeSquintRight: [0.5, 0.5, 0], eyeBlinkLeft: [0.3, 0.5, 0], eyeBlinkRight: [0.3, 0.5, 0],
      headRotateX: [-0.04, 0.03, 0], mouthPressLeft: [0.3, 0.3, 0], mouthPressRight: [0.3, 0.3, 0]
    }},
    steps: [[0, { R: BROW(R, -0.06), ms: 750 }], [850, { R: BROW(R, 0.05, 0.01), ms: 750 }], [1750, { R: null, ms: 1000 }]]
  },

  // Face in hands: palms over the eyes, head down (migraine, despair).
  headInHands: {
    face: { dt: [800, 2800, 1100], vs: {
      bodyRotateX: [0.15, 0.18, 0], headRotateX: [0.12, 0.14, 0],
      eyeBlinkLeft: [1, 1, 0], eyeBlinkRight: [1, 1, 0], browInnerUp: [0.8, 0.8, 0],
      mouthFrownLeft: [0.5, 0.5, 0], mouthFrownRight: [0.5, 0.5, 0]
    }},
    steps: [[0, { R: EYES(R), ms: 940 }], [140, { L: EYES(L), ms: 1030 }], [3290, { L: null, ms: 1000 }], [3530, { R: null, ms: 1110 }]]
  },

  // Rubbing the right temple with fingertips, eyes closed (headache).
  templeRub: {
    face: { dt: [700, 3000, 900], vs: {
      eyeBlinkLeft: [1, 1, 0], eyeBlinkRight: [1, 1, 0], browDownLeft: [0.6, 0.6, 0], browDownRight: [0.6, 0.6, 0],
      browInnerUp: [0.4, 0.4, 0], headRotateX: [0.05, 0.05, 0], mouthPressLeft: [0.3, 0.3, 0], mouthPressRight: [0.3, 0.3, 0]
    }},
    steps: [[0, { R: { ...TEMPLE(R), rub: { y: 0.006, z: 0.004, hz: 0.84 } }, ms: 1050 }],
      [3730, { R: null, ms: 1020 }]]
  },

  // Sore / stiff neck or throat: rubs the front-side of the neck, stretches the head away.
  neckRub: {
    face: { dt: [700, 1400, 1400, 900], vs: {
      headRotateZ: [-0.04, -0.06, -0.03, 0], headRotateX: [-0.03, -0.04, 0.01, 0],
      eyeSquintLeft: [0.4, 0.5, 0.4, 0], eyeSquintRight: [0.4, 0.5, 0.4, 0], browDownLeft: [0.3, 0.4, 0.3, 0], browDownRight: [0.3, 0.4, 0.3, 0]
    }},
    steps: [[0, { R: { ...NECK(R), rub: { x: 0, y: 0.018, hz: 1.2 } }, ms: 800 }], [3400, { R: null, ms: 1000 }]]
  },

  // Chills / fever: rubs the hands together in front of the chest, trembling, teeth chattering.
  shiver: {
    face: tremor(28, 110, { bodyRotateZ: 0.012, bodyRotateY: 0.01, jawOpen: 0.04, browInnerUp: 0.5 }),
    steps: [[0, { L: { ...PALMS(L), rub: { x: 0, y: 0.025, hz: 2.5 } }, R: { ...PALMS(R), rub: { x: 0, y: 0.025, hz: 2.5, phase: Math.PI } }, ms: 800 }],
      [3000, { L: null, R: null, ms: 1000 }]]
  }
};

// --- Small math helpers -------------------------------------------------------
const V3 = () => new THREE.Vector3();
const Qt = () => new THREE.Quaternion();
const smoother = x => (x <= 0 ? 0 : x >= 1 ? 1 : x * x * x * (x * (x * 6 - 15) + 10));
const SIDE = { L: 'Left', R: 'Right' };
const IDENTITY = new THREE.Quaternion();
const FINGERS = Object.fromEntries(['L', 'R'].map(s => [s, ['Thumb', 'Index', 'Middle', 'Ring', 'Pinky']
  .flatMap(f => [1, 2, 3].map(i => SIDE[s] + 'Hand' + f + i))]));
const TORSO_BONE = /^(Spine|Neck|Head|Hips)/;
const RUB_STEPS = 12;
const SURFACE_ALIGN = 0.7; // how much the palm follows the body surface normal (0..1)

// --- Body geometry (cached per avatar) ----------------------------------------
const bodyCache = new WeakMap();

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
  const ray = [], torso = [], headMeshes = [];
  head.scene.traverse(o => {
    if (!o.isMesh || /eye|teeth|tongue/i.test(o.name)) return;
    let a = o; while (a && a !== avatar && a !== head.scene) a = a.parent;
    if (!o.isSkinnedMesh && a !== avatar) return; // chair etc.
    const dom = o.isSkinnedMesh ? dominantBones(o) : null;
    ray.push({ mesh: o, dom });
    if (dom) {
      const headIndex = o.skeleton.bones.findIndex(b => b.name === 'Head');
      if (headIndex >= 0 && dom.includes(headIndex)) {
        // Raycast the same posed vertices for every finger instead of
        // re-skinning every triangle for every one of the fifteen probes.
        const geometry = new THREE.BufferGeometry();
        const xyz = new Float32Array(o.geometry.attributes.position.count * 3);
        geometry.setAttribute('position', new THREE.BufferAttribute(xyz, 3));
        geometry.setIndex(o.geometry.index);
        geometry.groups = o.geometry.groups;
        const surface = new THREE.Mesh(geometry, o.material);
        surface.userData.source = o;
        headMeshes.push(surface);
      }
    }
    if (dom && !/hair|glass/i.test(o.name)) {
      const idx = [];
      for (let i = 0; i < dom.length; i += 2) if (TORSO_BONE.test(o.skeleton.bones[dom[i]].name)) idx.push(i);
      torso.push({ mesh: o, idx });
    }
  });
  // Rest orientation of the anchor bones (seated, upright) to map avatar-frame directions.
  const rest = {};
  for (const n of ['Hips', 'Spine', 'Spine1', 'Spine2', 'Neck', 'Head']) {
    const b = avatar.getObjectByName(n);
    if (b) rest[n] = b.getWorldQuaternion(Qt()).invert();
  }
  c = { ray, torso, headMeshes, rest, meshes: ray.map(r => r.mesh), raycaster: new THREE.Raycaster() };
  bodyCache.set(avatar, c);
  return c;
}

/** First body surface point along the ray, ignoring the moving arm itself. */
function bodySurface(head, origin, dir, side, far = 0.6, headOnly = false) {
  const info = bodyInfo(head);
  const own = new RegExp('^' + SIDE[side] + '(Arm|ForeArm|Hand)');
  info.raycaster.set(origin, dir); info.raycaster.far = far;
  const meshes = headOnly ? info.headMeshes : info.meshes;
  for (const hit of info.raycaster.intersectObjects(meshes, false)) {
    const mesh = headOnly ? hit.object.userData.source : hit.object;
    const r = info.ray.find(r => r.mesh === mesh);
    if (r?.dom && hit.face && own.test(mesh.skeleton.bones[r.dom[hit.face.a]].name)) continue;
    if (headOnly && r?.dom && hit.face &&
        !/^Head$/.test(mesh.skeleton.bones[r.dom[hit.face.a]].name)) continue;
    const n = hit.face ? hit.face.normal.clone().transformDirection(hit.object.matrixWorld) : dir.clone().negate();
    if (n.dot(dir) > 0) n.negate(); // outward, towards the hand
    return { point: hit.point, normal: n };
  }
  return null;
}

function torsoPoints(head) {
  const out = [], v = V3();
  for (const { mesh, idx } of bodyInfo(head).torso) {
    mesh.updateMatrixWorld();
    for (const i of idx) { mesh.getVertexPosition(i, v); out.push(v.clone().applyMatrix4(mesh.matrixWorld)); }
  }
  return out;
}

const _seg = V3(), _cp = V3();
function segDist(p, a, b) {
  _seg.subVectors(b, a);
  const t = Math.max(0, Math.min(1, _cp.subVectors(p, a).dot(_seg) / _seg.lengthSq()));
  return _cp.copy(a).addScaledVector(_seg, t).distanceTo(p);
}

// --- Two-bone IK -------------------------------------------------------------
/**
 * Elbow position for shoulder S, wrist W, segment lengths a, b and pole direction.
 * When the pole is nearly parallel to the arm axis the bend direction is ill-defined, so it is
 * blended with the previous one (memo.pp) to keep the elbow from jumping.
 */
function elbowFor(S, W, a, b, pole, memo = null) {
  const d = V3().subVectors(W, S);
  const L = Math.min(Math.max(d.length(), Math.abs(a - b) + 1e-4), a + b - 1e-4);
  d.normalize();
  const x = (a * a - b * b + L * L) / (2 * L), h = Math.sqrt(Math.max(0, a * a - x * x));
  const pp = pole.clone().normalize().addScaledVector(d, -pole.clone().normalize().dot(d));
  const k = Math.min(1, pp.length() / 0.35);
  if (memo?.pp) {
    const prev = memo.pp.clone().addScaledVector(d, -memo.pp.dot(d));
    if (prev.lengthSq() > 1e-6) pp.normalize().multiplyScalar(k).addScaledVector(prev.normalize(), 1 - k);
  }
  if (pp.lengthSq() < 1e-8) pp.set(0, -1, 0).addScaledVector(d, -d.y);
  pp.normalize();
  if (memo) memo.pp = pp.clone();
  return S.clone().addScaledVector(d, x).addScaledVector(pp, h);
}

/** Rotate a bone (in world space) so that its child moves from `from` to `to` direction. */
function aimBone(bone, from, to) {
  const rot = Qt().setFromUnitVectors(from.normalize(), to.normalize());
  const world = bone.getWorldQuaternion(Qt()).premultiply(rot);
  const parent = bone.parent.getWorldQuaternion(Qt());
  bone.quaternion.copy(parent.invert().multiply(world));
  bone.updateMatrixWorld(true);
}

// --- Per-arm state -------------------------------------------------------------
function newArm(side) {
  const s = SIDE[side];
  return { side, names: { U: s + 'Arm', F: s + 'ForeArm', H: s + 'Hand', M: s + 'HandMiddle1' },
    e: 0, dir: 0, dur: 1, cur: null, from: null, move: 1, moveDur: 1, t: 0 };
}

/**
 * Resolve a target spec into anchor-local contact data: raycast the real body surface once,
 * then store everything relative to the anchor bone so it follows the body for free.
 */
// Build the seated patient's anatomical frame independently of the imported rig's root axes.
function seatedFrame(A) {
  const pos = name => A.getObjectByName(name).getWorldPosition(V3());
  const left = pos('LeftArm').sub(pos('RightArm')).normalize();
  const up = pos('Spine2').sub(pos('Hips')).normalize();
  const front = V3().crossVectors(left, up).normalize();
  up.crossVectors(front, left);
  return Qt().setFromRotationMatrix(new THREE.Matrix4().makeBasis(left, up, front));
}

function resolveTarget(head, arm, spec) {
  const A = head.armature, info = bodyInfo(head);
  A.updateMatrixWorld(true);
  if (spec.migraine) {
    // A skinned mesh may still have its standing bind-pose bounds.
    const v = V3();
    for (const surface of info.headMeshes) {
      const mesh = surface.userData.source;
      const xyz = surface.geometry.attributes.position;
      for (let i = 0; i < xyz.count; i++) {
        mesh.getVertexPosition(i, v);
        xyz.setXYZ(i, v.x, v.y, v.z);
      }
      surface.matrixWorld.copy(mesh.matrixWorld);
      surface.geometry.computeBoundingSphere();
      surface.geometry.computeBoundingBox();
    }
  }
  const anchor = A.getObjectByName(spec.b);
  const qa = anchor.getWorldQuaternion(Qt());
  // Align the lateral axis with the eyes when the patient is looking away.
  // Bone origins stay fixed while the eyeballs rotate.
  const aq = spec.migraine ? seatedFrame(A) : A.quaternion.clone();
  const eyeL = spec.migraine && A.getObjectByName('LeftEye');
  const eyeR = spec.migraine && A.getObjectByName('RightEye');
  if (eyeL && eyeR) {
    const x = eyeL.getWorldPosition(V3()).sub(eyeR.getWorldPosition(V3())).normalize();
    const z = V3().crossVectors(x, V3().set(0, 1, 0).applyQuaternion(qa)).normalize();
    aq.setFromRotationMatrix(new THREE.Matrix4().makeBasis(x, V3().crossVectors(z, x), z));
  }
  if (!spec.migraine && info.rest[spec.b]) aq.premultiply(qa.clone().multiply(info.rest[spec.b]));
  const dirW = v => new THREE.Vector3(...v).applyQuaternion(aq).normalize();
  const f = dirW(spec.f), p = dirW(spec.p);
  p.addScaledVector(f, -p.dot(f)).normalize();

  const c = anchor.getWorldPosition(V3());
  if (spec.b2) c.lerp(A.getObjectByName(spec.b2).getWorldPosition(V3()), spec.t ?? 0.5);
  c.add(new THREE.Vector3(...spec.o).applyQuaternion(aq));
  const qaInv = qa.clone().invert();
  const toLocalDir = v => v.clone().applyQuaternion(qaInv);
  // Snap a guessed point onto the surface; the palm leans towards the surface normal so a flat
  // hand does not dig its edge or thumb into curved areas.
  const snap = g => {
    if (spec.ray === false) return { c: g, p: p.clone() };
    const hit = bodySurface(head, g.clone().addScaledVector(p, -0.25), p, arm.side, spec.migraine ? 0.31 : 0.6, spec.migraine);
    if (!hit) return { c: g, p: p.clone() };
    // Trust the surface normal only when it roughly agrees with the intended palm direction
    // (thin parts like glasses frames have sideways normals).
    const agree = Math.max(0, Math.min(1, (-hit.normal.dot(p) - 0.5) / 0.3));
    const pn = p.clone().lerp(hit.normal.clone().negate(), SURFACE_ALIGN * agree);
    pn.addScaledVector(f, -pn.dot(f)).normalize();
    return { c: hit.point.clone().addScaledVector(p, spec.migraine ? -0.002 : -0.006), p: pn };
  };
  const base = snap(c);
  // Rubbing: precompute the rub loop on the real surface (12 points), so the hand slides over
  // the body instead of cutting into curved areas (upper chest, neck, temples).
  let rub = null;
  if (spec.rub && spec.migraine !== 'temple') {
    const r = spec.rub, ring = [], pring = [];
    for (let k = 0; k < RUB_STEPS; k++) {
      const ang = 2 * Math.PI * k / RUB_STEPS;
      const g = c.clone()
        .addScaledVector(dirW([1, 0, 0]), (r.x || 0) * Math.cos(ang))
        .addScaledVector(dirW([0, 1, 0]), (r.y || 0) * Math.sin(ang))
        .addScaledVector(dirW([0, 0, 1]), (r.z || 0) * Math.cos(ang));
      const sn = snap(g);
      ring.push(anchor.worldToLocal(sn.c)); pring.push(toLocalDir(sn.p));
    }
    rub = { ring, pring, w: 2 * Math.PI * (r.hz || 1), ph: r.phase || 0 };
  }
  return { spec, anchor, local: anchor.worldToLocal(base.c.clone()), f: toLocalDir(f), p: toLocalDir(base.p),
    templeStroke: spec.migraine === 'temple' ? spec.rub : null, thick: spec.thick ?? 0.022, open: spec.open ?? 0.8, rub };
}

/** World-space contact, finger and palm directions of a resolved target (incl. rubbing). */
function targetWorld(t, time, rubGain) {
  const qa = t.anchor.getWorldQuaternion(Qt());
  const local = t.local.clone(), pl = t.p.clone();
  if (t.templeStroke && rubGain > 0) {
    // A weighted oval traced in the tangent plane. The pressure stroke takes
    // longer than the recovery, and the wrist rocks slightly around the finger pads.
    const phase = time * t.templeStroke.hz * 2 * Math.PI;
    const stroke = phase + 0.28 * Math.sin(phase);
    const across = V3().crossVectors(t.f, t.p).normalize();
    const toLocalLength = 1 / t.anchor.getWorldScale(V3()).y;
    local.addScaledVector(t.f, rubGain * toLocalLength * t.templeStroke.y * Math.sin(stroke));
    local.addScaledVector(across, rubGain * toLocalLength * t.templeStroke.z * Math.cos(stroke));
    pl.applyAxisAngle(across, rubGain * 0.045 * Math.sin(stroke));
  }
  if (t.rub && rubGain > 0) {
    const u = ((((t.rub.w * time + t.rub.ph) / (2 * Math.PI)) % 1) + 1) % 1 * RUB_STEPS;
    const i = Math.floor(u), k = u - i, ring = t.rub.ring;
    // Smooth (Catmull-Rom) interpolation around the loop.
    const P = j => ring[(i + j + RUB_STEPS) % RUB_STEPS];
    const k2 = k * k, k3 = k2 * k;
    const pt = V3()
      .addScaledVector(P(-1), -0.5 * k3 + k2 - 0.5 * k)
      .addScaledVector(P(0), 1.5 * k3 - 2.5 * k2 + 1)
      .addScaledVector(P(1), -1.5 * k3 + 2 * k2 + 0.5 * k)
      .addScaledVector(P(2), 0.5 * k3 - 0.5 * k2);
    local.lerp(pt, rubGain);
    pl.lerp(t.rub.pring[i].clone().lerp(t.rub.pring[(i + 1) % RUB_STEPS], k), rubGain).normalize();
  }
  const f = t.f.clone().applyQuaternion(qa).normalize(), p = pl.applyQuaternion(qa);
  if (t.templeStroke) {
    p.normalize();
    f.addScaledVector(p, -p.dot(f)).normalize();
  } else {
    p.addScaledVector(f, -p.dot(f)).normalize();
  }
  return { c: t.anchor.localToWorld(local), f, p };
}

/** Pick the elbow pole for a wrist target: least arm/body penetration, elbow low, close to `prefer`. */
function choosePole(head, arm, W, contact, prefer, migraine, points) {
  const A = head.armature;
  const frame = migraine ? seatedFrame(A) : A.quaternion;
  const outward = new THREE.Vector3(arm.side === 'L' ? 1 : -1, 0, 0).applyQuaternion(frame);
  const S = A.getObjectByName(arm.names.U).getWorldPosition(V3());
  const E0 = A.getObjectByName(arm.names.F).getWorldPosition(V3());
  const H0 = A.getObjectByName(arm.names.H).getWorldPosition(V3());
  const a = S.distanceTo(E0), b = E0.distanceTo(H0);
  const pts = points.filter(q => {
    const d = q.distanceToSquared(S);
    return d > 0.12 ** 2 && d < (a + b + 0.055) ** 2;
  });
  const spine = A.getObjectByName('Spine2').getWorldPosition(V3());
  const back = new THREE.Vector3(0, 0, -1).applyQuaternion(frame);
  const axis = V3().subVectors(W, S).normalize();
  const base = prefer.clone().addScaledVector(axis, -prefer.dot(axis));
  if (base.lengthSq() < 1e-6) base.set(0, -1, 0);
  base.normalize();
  let best = null;
  for (let deg = -180; deg < 180; deg += 15) {
    const pole = base.clone().applyAxisAngle(axis, deg * Math.PI / 180);
    const E = elbowFor(S, W, a, b, pole), Wf = E.clone().lerp(W, 0.8);
    let pen = 0;
    for (const q of pts) {
      pen += Math.max(0, 0.055 - segDist(q, S, E));                         // upper arm (sleeve)
      if (q.distanceTo(contact) > 0.08) pen += Math.max(0, 0.045 - segDist(q, E, Wf)); // forearm
    }
    const rise = E.y - S.y, side = V3().subVectors(E, S).dot(outward);
    // Let the shading elbow open to the side so the forearm and palm
    // form a shallow diagonal instead of a right angle at the wrist.
    const shadePenalty = migraine === 'shade' ? 4 * Math.max(0, 0.19 - side) : 0;
    const score = pen + shadePenalty
      + 0.0004 * Math.abs(deg)                                    // stay close to the preferred side
      + 1.5 * Math.max(0, rise + 0.04)                            // elbow not above the shoulder
      + 2.0 * Math.max(0, rise + 0.15) * Math.max(0, side - 0.06) // a raised elbow must not stick out sideways
      + 0.6 * Math.max(0, V3().subVectors(E, spine).dot(back) - 0.05); // not behind the back
    const behind = migraine ? Math.max(0, V3().subVectors(E, S).dot(back)) : 0;
    if (!best || behind < best.behind || (behind === best.behind && score < best.score)) best = { score, pole, behind };
  }
  // Store relative to the chest so the elbow follows the torso.
  const qc = A.getObjectByName('Spine2').getWorldQuaternion(Qt()).invert();
  return best.pole.applyQuaternion(qc);
}

function poleWorld(head, local) {
  return local.clone().applyQuaternion(head.armature.getObjectByName('Spine2').getWorldQuaternion(Qt()));
}

/** Hand basis: local +y = fingers, local +z = palm normal (verified on brunette + mpfb rigs). */
function handQuat(f, p) {
  const x = V3().crossVectors(f, p);
  return Qt().setFromRotationMatrix(new THREE.Matrix4().makeBasis(x, f, p));
}

/** Cubic Bezier point. */
const bezier = (p0, p1, p2, p3, u) => {
  const v = 1 - u;
  return p0.clone().multiplyScalar(v * v * v).addScaledVector(p1, 3 * v * v * u)
    .addScaledVector(p2, 3 * v * u * u).addScaledVector(p3, u * u * u);
};

/**
 * Lap <-> target path: leaves the lap bowing forward/outward, and arrives at (or leaves) the
 * body along the palm normal, so the hand lifts off the surface instead of sliding through it.
 */
function handPath(W0, Wt, out, bow, palm) {
  const p1 = W0.clone().lerp(Wt, 0.33).addScaledVector(out, bow);
  const p2 = Wt.clone().addScaledVector(palm, -Math.max(0.08, 0.6 * bow)).addScaledVector(out, 0.4 * bow);
  return u => bezier(W0, p1, p2, Wt, u);
}

/**
 * Direction the hand path bows towards: forward and out to the arm's own side (follows the
 * chest when leaning), so hands go up and down along the sides, not across the chest.
 */
function bowDir(head, side, migraine) {
  if (migraine) return new THREE.Vector3(side === 'L' ? 0.55 : -0.55, 0, 1)
    .applyQuaternion(seatedFrame(head.armature)).normalize();
  const A = head.armature, sp = A.getObjectByName('Spine2'), rest = bodyInfo(head).rest.Spine2;
  const q = A.quaternion.clone();
  if (rest) q.premultiply(sp.getWorldQuaternion(Qt()).multiply(rest));
  return new THREE.Vector3(side === 'L' ? 0.55 : -0.55, 0, 1).applyQuaternion(q).normalize();
}

/**
 * Smallest forward bow (m) for the lap <-> target path so the hand stays >= 7 cm from the torso
 * and head along the way (the end near the target is allowed to touch).
 */
function pathClearance(head, side, W0, Wt, contact, palm, migraine, pts = torsoPoints(head)) {
  const fw = bowDir(head, side, migraine);
  for (let bow = 0.06; bow <= 0.4; bow += 0.03) {
    const path = handPath(W0, Wt, fw, bow, palm);
    let ok = true;
    for (let u = 0.1; u < 0.91 && ok; u += 0.08) {
      const P = path(u);
      for (const q of pts) {
        if (q.distanceTo(contact) < 0.1 && u > 0.6) continue;
        if (q.distanceTo(P) < 0.07) { ok = false; break; }
      }
    }
    if (ok) return bow;
  }
  return 0.4;
}

// Local flexion is about +X on the TalkingHead finger chains. Keep the two
// contact fingers soft and the unused fingers successively more folded.
const fingerFlex = {
  point: [[0.06, 0.10, 0.08], [0.67, 0.88, 0.52], [0.75, 0.98, 0.58], [0.81, 1.02, 0.62]],
  shade: [[0.06, 0.10, 0.06], [0.08, 0.12, 0.07], [0.11, 0.16, 0.09], [0.15, 0.21, 0.12]],
  temple: [[0.20, 0.27, 0.16], [0.16, 0.30, 0.18], [0.34, 0.54, 0.30], [0.48, 0.69, 0.38]],
  eyes:   [[0.08, 0.14, 0.10], [0.10, 0.18, 0.12], [0.15, 0.22, 0.16], [0.22, 0.32, 0.20]],
  mouth:  [[0.20, 0.34, 0.18], [0.22, 0.36, 0.20], [0.28, 0.42, 0.24], [0.34, 0.49, 0.30]]
};

const handRigs = new WeakMap();

function handRig(hand) {
  let rig = handRigs.get(hand);
  if (rig) return rig;
  const joints = [], probes = [];
  const mirror = hand.name.startsWith('Left') ? 1 : -1;
  ['Index', 'Middle', 'Ring', 'Pinky'].forEach((name, i) => {
    for (let j = 0; j < 3; j++) {
      const bone = hand.getObjectByName(hand.name + name + (j + 1));
      if (!bone) continue;
      const spread = j === 0 ? (1.1 - i) * 0.045 * mirror : 0;
      const poses = {};
      for (const [kind, angles] of Object.entries(fingerFlex)) {
        poses[kind] = Qt().setFromEuler(new THREE.Euler(angles[i][j], 0, spread));
      }
      joints.push({ bone, poses });
    }
  });
  for (const finger of ['Thumb', 'Index', 'Middle', 'Ring', 'Pinky']) {
    for (const joint of [2, 3, 4]) {
      const bone = hand.getObjectByName(hand.name + finger + joint);
      if (bone) probes.push({ bone, radius: joint === 4 ? 0.003 : 0.007 });
    }
  }
  rig = { joints, probes, index: hand.getObjectByName(hand.name + 'Index4'), middle: hand.getObjectByName(hand.name + 'Middle4') };
  handRigs.set(hand, rig);
  return rig;
}

function shapeFingers(hand, kind, amount, previous, mix) {
  for (const { bone, poses } of handRig(hand).joints) {
    const target = previous && mix < 1 ? poses[previous].clone().slerp(poses[kind], mix) : poses[kind];
    bone.quaternion.slerp(target, amount);
  }
  hand.updateMatrixWorld(true);
}

// Measure the pad position in the posed hand before IK. Targeting the tips
// lets the wrist move as the fingers curl without pushing the palm into the skull.
function contactOffset(A, arm, kind) {
  const H = A.getObjectByName(arm.names.H);
  const { index, middle } = handRig(H);
  if (!index || !middle) return null;
  const origin = H.getWorldPosition(V3()), inverse = H.getWorldQuaternion(Qt()).invert();
  const a = index.getWorldPosition(V3()).sub(origin).applyQuaternion(inverse);
  const b = middle.getWorldPosition(V3()).sub(origin).applyQuaternion(inverse);
  if (kind === 'point') return a;
  const depth = Math.max(a.z, b.z);
  const offset = a.lerp(b, 0.5);
  offset.z = depth;
  // For covering gestures the pads extend past the contact point; the
  // middle phalanges support the brow or rest in front of the lips.
  if (kind !== 'temple') offset.y *= kind === 'eyes' ? 0.77 : 0.74;
  return offset;
}

/** Wrist position for a contact point. */
function wristFor(head, arm, w, thick, kind, fromKind, mix = 1) {
  const A = head.armature;
  if (kind) {
    const offset = contactOffset(A, arm, kind);
    if (offset) {
      if (fromKind && mix < 1) offset.lerp(contactOffset(A, arm, fromKind), 1 - mix);
      const clearance = kind === 'eyes' ? 0.014 : 0.003;
      return w.c.clone().sub(offset.applyQuaternion(handQuat(w.f, w.p))).addScaledVector(w.p, -clearance);
    }
  }
  const len = A.getObjectByName(arm.names.M).getWorldPosition(V3())
    .distanceTo(A.getObjectByName(arm.names.H).getWorldPosition(V3())) || 0.09;
  return w.c.clone().addScaledVector(w.f, -0.55 * len).addScaledVector(w.p, -thick);
}

// Fit the whole hand to the current face, including the frames of the glasses.
// Probe once when starting the gesture; follow the resulting head-local contact
// during playback without raycasting the skinned character on every frame.
function fingerClearance(head, arm, target, world) {
  const H = head.armature.getObjectByName(arm.names.H), rig = handRig(H);
  const saved = rig.joints.map(j => j.bone.quaternion.clone());
  const kind = target.spec.migraine;
  let lift = 0;
  try {
    shapeFingers(H, kind, 1, null, 1);
    const wrist = wristFor(head, arm, world, target.thick, kind);
    const rotation = handQuat(world.f, world.p).multiply(H.getWorldQuaternion(Qt()).invert());
    const origin = H.getWorldPosition(V3());
    for (const { bone, radius } of rig.probes) {
      const point = bone.getWorldPosition(V3()).sub(origin).applyQuaternion(rotation).add(wrist);
      const rayStart = point.clone().addScaledVector(world.p, -0.10);
      const hit = bodySurface(head, rayStart, world.p, arm.side, 0.15, true);
      if (hit) lift = Math.max(lift, radius - hit.point.sub(point).dot(world.p));
    }
  } finally {
    rig.joints.forEach(({ bone }, i) => bone.quaternion.copy(saved[i]));
    H.updateMatrixWorld(true);
  }
  return lift;
}

/** Two-bone IK: place the wrist (Hand bone) at W with the elbow bent towards `pole`. */
function solveArm(U, F, H, S, W, a, b, pole, memo = null) {
  const E = elbowFor(S, W, a, b, pole, memo);
  aimBone(U, F.getWorldPosition(V3()).sub(S), V3().subVectors(E, S));
  const E1 = F.getWorldPosition(V3());
  aimBone(F, H.getWorldPosition(V3()).sub(E1), V3().subVectors(W, E1));
}

// --- Per-frame update -------------------------------------------------------------
function driveArm(head, arm, dt) {
  if (arm.e <= 0 && arm.dir <= 0) { arm.e = 0; arm.dir = 0; return; }
  if (arm.cur.spec.migraine) {
    // Gesture steps are scheduled in wall time. TalkingHead caps dt when
    // rendering slows; using that capped value leaves the hands mid-reach.
    const now = performance.now();
    dt = now - arm.lastUpdate;
    arm.lastUpdate = now;
  }
  arm.t += dt / 1000;
  arm.e = Math.min(1, Math.max(0, arm.e + arm.dir * dt / arm.dur));
  if (arm.move < 1) arm.move = Math.min(1, arm.move + dt / arm.moveDur);
  const s = smoother(arm.e), m = smoother(arm.move);

  const A = head.armature;
  const U = A.getObjectByName(arm.names.U), F = A.getObjectByName(arm.names.F), H = A.getObjectByName(arm.names.H);
  U.updateMatrixWorld(true);

  // Pose (lap) state this frame, as TalkingHead left it.
  const S = U.getWorldPosition(V3()), E0 = F.getWorldPosition(V3()), W0 = H.getWorldPosition(V3());
  const qH0 = H.getWorldQuaternion(Qt());
  const a = S.distanceTo(E0), b = E0.distanceTo(W0);

  // Target: current contact (blending from the previous one while moving along the body).
  const rubBase = arm.cur.spec.migraine === 'temple'
    ? smoother((arm.e - 0.94) / 0.06) * smoother((arm.t - arm.arrivalTime) / 0.30)
    : arm.dir >= 0 ? smoother((arm.e - 0.85) / 0.15) : s * s;
  let w = targetWorld(arm.cur, arm.t, rubBase * m);
  let poleT = poleWorld(head, arm.cur.pole);
  if (arm.from && m < 1) {
    const w0 = targetWorld(arm.from, arm.t, rubBase * (1 - m));
    const c = w0.c.clone().lerp(w.c, m);
    // Keep the moving contact on (or just outside) the surface: bulge out along the palm normal.
    const n = w0.p.clone().lerp(w.p, m).normalize();
    c.addScaledVector(n, -arm.moveBulge * Math.sin(Math.PI * m));
    w = { c, f: w0.f.clone().lerp(w.f, m).normalize(), p: n };
    poleT = poleWorld(head, arm.from.pole).lerp(poleT, m).normalize();
  }
  const thick = arm.from && m < 1 ? arm.from.thick + (arm.cur.thick - arm.from.thick) * m : arm.cur.thick;
  const kind = arm.cur.spec.migraine;
  if (kind) shapeFingers(H, kind, smoother(Math.min(1, arm.e * 1.28)), arm.from?.spec.migraine, m);
  const Wt = wristFor(head, arm, w, thick, kind, arm.from?.spec.migraine, m);

  // Path from the lap to the target: a curve that bows out in front of the body far enough to
  // keep the hand clear of it (bow size chosen per movement, see pathClearance).
  const Wp = handPath(W0, Wt, bowDir(head, arm.side, arm.cur.spec.migraine), arm.bow ?? 0.12, w.p)(s);

  // Elbow direction: take it from a joint-space blend between the lap pose and the arm solved
  // on the target. That blend is continuous by construction, so the elbow never flips.
  const q0U = U.quaternion.clone(), q0F = F.quaternion.clone();
  solveArm(U, F, H, S, Wt, a, b, poleT);
  const qtU = U.quaternion.clone(), qtF = F.quaternion.clone();
  U.quaternion.copy(q0U).slerp(qtU, s); F.quaternion.copy(q0F).slerp(qtF, s);
  U.updateMatrixWorld(true);
  // Bend direction of the blended arm relative to its own shoulder-wrist line (well defined
  // because that arm is always bent).
  const Ejs = F.getWorldPosition(V3()).sub(S), axJs = H.getWorldPosition(V3()).sub(S).normalize();
  const pole = Ejs.addScaledVector(axJs, -Ejs.dot(axJs));
  U.quaternion.copy(q0U); F.quaternion.copy(q0F); U.updateMatrixWorld(true);

  // Solve and apply (minimal rotations keep the pose's twist).
  solveArm(U, F, H, S, Wp, a, b, pole, arm);
  const qH = qH0.clone().slerp(handQuat(w.f, w.p), smoother(Math.min(1, s * 1.25)));
  H.quaternion.copy(F.getWorldQuaternion(Qt()).invert().multiply(qH));
  H.updateMatrixWorld(true);

  // Open the fingers on contact (fist deltas from handFist* are kept when open = 0).
  const open = (arm.from && m < 1 ? arm.from.open + (arm.cur.open - arm.from.open) * m : arm.cur.open) * s;
  if (!kind && open > 0) for (const n of FINGERS[arm.side]) {
    const bone = A.getObjectByName(n);
    if (bone) bone.quaternion.slerp(IDENTITY, open);
  }

  if (arm.move >= 1) arm.from = null;
  if (arm.dir < 0 && arm.e <= 0) { arm.dir = 0; arm.cur = arm.from = null; arm.pp = null; arm.move = 1; }
}

// --- Driver / API -------------------------------------------------------------------
const drivers = new WeakMap();

// The upper body inclines into the leading hand after contact and settles
// back as it leaves. TalkingHead restores the seated base pose each frame.
function leanIntoHands(head, driver, dt) {
  let support = 0;
  for (const arm of Object.values(driver.arms)) {
    if (!arm.cur) continue;
    const m = smoother(arm.move);
    const weight = (arm.cur.templeStroke ? m : 0) + (arm.from?.templeStroke ? 1 - m : 0);
    support = Math.max(support, weight * smoother((arm.e - 0.45) / 0.55));
  }
  driver.lean = THREE.MathUtils.damp(driver.lean, support, 5, dt / 1000);
  if (driver.lean < 0.0001) return;
  const spine = head.armature.getObjectByName('Spine1');
  if (!head.poseTarget?.props['Spine1.quaternion'] || !spine) return;
  spine.quaternion.multiply(Qt().setFromEuler(new THREE.Euler(0.105 * driver.lean, 0, 0.032 * driver.lean)));
  spine.updateMatrixWorld(true);
}

function getDriver(head) {
  let d = drivers.get(head);
  if (d) return d;
  d = { arms: { L: newArm('L'), R: newArm('R') }, timers: [], lean: 0 };
  const prev = head.opt.update;
  head.opt.update = dt => {
    prev?.(dt);
    if (!head.armature) return;
    const right = d.arms.R;
    const shade = right.cur?.spec.migraine === 'shade' ? smoother(right.e) : 0;
    const shoulder = head.armature.getObjectByName('RightShoulder');
    if (shade && shoulder && head.poseTarget?.props['RightShoulder.quaternion']) {
      // Elevate the clavicle toward the raised wrist. The seated base pose
      // is restored each frame, so it settles as the hand descends.
      const axis = V3().set(0, 0, -1).applyQuaternion(seatedFrame(head.armature))
        .applyQuaternion(shoulder.getWorldQuaternion(Qt()).invert());
      shoulder.rotateOnAxis(axis, 0.085 * shade);
    }
    leanIntoHands(head, d, dt);
    for (const arm of Object.values(d.arms)) if (arm.cur) driveArm(head, arm, dt);
  };
  drivers.set(head, d);
  return d;
}

/** The current in-between target of a slide, frozen in the new anchor's space (no rubbing). */
function frozenBlend(head, arm) {
  const m = smoother(arm.move), a = arm.from, b = arm.cur;
  const wa = targetWorld(a, arm.t, 0), wb = targetWorld(b, arm.t, 0);
  const c = wa.c.lerp(wb.c, m), f = wa.f.lerp(wb.f, m).normalize(), p = wa.p.lerp(wb.p, m).normalize();
  const qi = b.anchor.getWorldQuaternion(Qt()).invert();
  const pa = poleWorld(head, a.pole), pb = poleWorld(head, b.pole);
  const qc = head.armature.getObjectByName('Spine2').getWorldQuaternion(Qt()).invert();
  return { spec: b.spec, anchor: b.anchor, local: b.anchor.worldToLocal(c), f: f.applyQuaternion(qi), p: p.applyQuaternion(qi),
    thick: a.thick + (b.thick - a.thick) * m, open: a.open + (b.open - a.open) * m, rub: null,
    pole: pa.lerp(pb, m).normalize().applyQuaternion(qc) };
}

/** Send one arm to a target spec (or release it with null). */
function command(head, arm, spec, ms) {
  if (spec === null) {
    if (!arm.cur || arm.dir < 0) return;
    // Re-plan the way back only when the hand is on the body (the path shape at s = 1 does not
    // depend on the bow); mid-way it would make the hand jump. A slide in progress continues.
    if (!arm.cur.spec.migraine && arm.e >= 1 && arm.move >= 1) {
      const A = head.armature, w = targetWorld(arm.cur, arm.t, 1);
      arm.bow = pathClearance(head, arm.side, A.getObjectByName(arm.names.H).getWorldPosition(V3()), wristFor(head, arm, w, arm.cur.thick), w.c, w.p);
    }
    arm.lastUpdate = performance.now();
    arm.dir = -1; arm.dur = arm.cur.spec.migraine ? ms : ms * (arm.e || 1);
    return;
  }
  arm.lastUpdate = performance.now();
  if (spec.migraine === 'temple') arm.arrivalTime = arm.e > 0 ? arm.t : ms / 1000;
  const t = resolveTarget(head, arm, spec);
  const points = torsoPoints(head);
  const w = targetWorld(t, 0, 0);
  if (spec.migraine) {
    const lift = fingerClearance(head, arm, t, w);
    w.c.addScaledVector(w.p, -lift);
    t.local.copy(t.anchor.worldToLocal(w.c.clone()));
  }
  const Wt = wristFor(head, arm, w, t.thick, spec.migraine);
  if (arm.cur && arm.e > 0) {
    // Already out of the lap (holding, reaching or leaving): slide smoothly to the new contact.
    const prefer = arm.cur.pole ? poleWorld(head, arm.cur.pole) : V3().set(0, -1, 0);
    t.pole = choosePole(head, arm, Wt, w.c, prefer, spec.migraine, points);
    const from = arm.from && arm.move < 1 ? frozenBlend(head, arm) : arm.cur;
    const w0 = targetWorld(from, arm.t, 1);
    arm.moveBulge = Math.min(spec.migraine ? 0.065 : 0.03, 0.25 * w0.c.distanceTo(w.c));
    arm.from = from; arm.cur = t; arm.move = 0; arm.moveDur = ms;
    if (arm.dir <= 0) { arm.dir = 1; arm.dur = ms; }
  } else {
    // From the lap (or while leaving): reach out.
    const A = head.armature;
    const S = A.getObjectByName(arm.names.U).getWorldPosition(V3());
    const E0 = A.getObjectByName(arm.names.F).getWorldPosition(V3());
    t.pole = choosePole(head, arm, Wt, w.c, E0.sub(S), spec.migraine, points);
    if (!arm.e) arm.bow = pathClearance(head, arm.side, A.getObjectByName(arm.names.H).getWorldPosition(V3()), Wt, w.c, w.p, spec.migraine, points);
    arm.cur = t; arm.from = null; arm.move = 1; arm.dir = 1; arm.dur = ms; if (!arm.e) arm.t = 0;
  }
}

/** Stop the running hand animation (hands go back to the pose). */
export function stopHandAnim(head, ms = 900) {
  const d = drivers.get(head);
  if (!d) return;
  d.timers.forEach(clearTimeout); d.timers = [];
  d.hold = null;
  for (const arm of Object.values(d.arms)) command(head, arm, null, ms);
}

export function releaseHeldSign(head, name, ms) {
  const d = drivers.get(head);
  if (d?.hold?.name !== name) return;
  command(head, d.arms[d.hold.side], null, ms);
  d.hold = null;
}

function playHandAnim(head, name, { intensity = 1, speed = 1 } = {}) {
  const a = HAND_ANIMS[name];
  const d = getDriver(head);
  d.timers.forEach(clearTimeout); d.timers = [];
  // Hands that are not used by the new animation go back to the lap.
  const used = new Set(a.steps.flatMap(([, s]) => ['L', 'R'].filter(k => s[k])));
  if (d.hold && (!a.keepOtherHand || used.has(d.hold.side))) d.hold = null;
  for (const k of ['L', 'R']) if (!used.has(k) && d.hold?.side !== k) command(head, d.arms[k], null, 800 / speed);
  if (a.holdSide) d.hold = { name, side: a.holdSide };
  if (a.face) pushFaceAnim(head, name, a.face, intensity, speed);
  for (const [t, s] of a.steps) {
    const run = () => {
      for (const k of ['L', 'R']) if (s[k] !== undefined) command(head, d.arms[k], s[k], (s.ms ?? 700) / speed);
    };
    if (a.holdSide && t === 0) run();
    else d.timers.push(setTimeout(run, t / speed));
  }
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
    let last = pos(), still = 0, clock = head.animClock;
    const t0 = head.animClock;   // her animation time, not the wall clock: a hidden frame barely draws
    const id = setInterval(() => {
      if (head.animClock === clock) return;   // no new frame drawn (hidden frame at ~2 fps): not "still", just not drawn yet
      clock = head.animClock;
      const p = pos();
      still = p.distanceTo(last) < 0.001 ? still + 1 : 0;
      last = p;
      if ((y0 - p.y > minDrop && still >= 3) || head.animClock - t0 > maxMs) { clearInterval(id); resolve(); }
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
