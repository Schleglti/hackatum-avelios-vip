// patient_anims.mjs — seated patient + 5 procedural head/eye/face animations for TalkingHead.
// No hands, no mocap: all are keyframe templates over TalkingHead's virtual morph targets
// (headRotateX/Y/Z, eyesRotateX/Y, ARKit blendshapes). They blend with lip sync, blinking and breathing.
//
// Conventions (verified in talkinghead.mjs):
//   headRotateX > 0  -> head down         headRotateY -> turn left/right       headRotateZ -> tilt
//   eyesRotateX > 0  -> gaze down         eyesRotateY -> gaze left/right
//   Rotation values are quaternion components (0.1 ≈ 11°).
//   dt[i] = duration until the i-th keyframe (ms); vs.x[i] = value at that keyframe (added to the baseline).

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
 * Play one animation. intensity scales amplitude, speed scales tempo
 * (personality: e.g. stoic patient intensity 0.6, anxious 1.3).
 */
export function playPatientAnim(head, name, { intensity = 1, speed = 1 } = {}) {
  const t = PATIENT_ANIMS[name];
  if (!t) { console.warn('Unknown patient anim:', name); return false; }
  const id = 'pt_' + name;
  const i = head.animQueue.findIndex(a => a.template.name === id);
  if (i !== -1) head.animQueue.splice(i, 1); // don't stack the same animation twice
  head.animQueue.push(head.animFactory({ name: id, ...t }, false, 1 / speed, intensity));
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
