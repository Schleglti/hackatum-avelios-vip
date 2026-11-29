// A hospital examination room around the seated patient (patient_sit.html?room=hospital).
// Plain three.js primitives, no extra assets: light walls and floor, a padded hospital chair, a bed with a curtain,
// a bright window, a wall cabinet and an IV stand.
// The patient sits at the origin facing +z (towards the camera). The camera circles her at up to 2.6 m
// (orbitAroundPatient): everything in the room stands at least 2.8 m from her, so nothing comes between camera and her.

export function addHospitalRoom(head, THREE, chair) {
  const scene = head.scene;
  const room = new THREE.Group(); room.name = "hospitalRoom";
  const mat = (color, o = {}) => new THREE.MeshStandardMaterial({ color, roughness: 0.85, ...o });
  const box = (w, h, d, x, y, z, m, parent = room) => {
    const b = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), m); b.position.set(x, y, z); parent.add(b); return b;
  };
  const cyl = (r, h, x, y, z, m, parent = room) => {
    const c = new THREE.Mesh(new THREE.CylinderGeometry(r, r, h, 20), m); c.position.set(x, y, z); parent.add(c); return c;
  };

  // --- shell: floor, back and side walls, ceiling glow ---
  scene.background = new THREE.Color(0xf3f6f8);
  const wall = mat(0xf7f8f6), trim = mat(0x8fb0c8), floor = mat(0xd6dad4, { roughness: 0.5 });
  // walls are one-sided planes facing into the room: when the camera swings behind one, it looks straight through
  const plane = (w, h, x, y, z, ry, m) => { const p = new THREE.Mesh(new THREE.PlaneGeometry(w, h), m); p.position.set(x, y, z); p.rotation.y = ry; room.add(p); return p; };
  box(14, 0.02, 14, 0, -0.01, 0, floor);                        // vinyl floor
  plane(14, 3.2, 0, 1.6, -3.6, 0, wall);                        // back wall
  plane(14, 3.2, -5.5, 1.6, 0, Math.PI / 2, wall);              // left wall
  plane(14, 3.2, 5.5, 1.6, 0, -Math.PI / 2, wall);              // right wall
  plane(14, 3.2, 0, 1.6, 3.6, Math.PI, wall);                   // front wall: seen when the camera is behind her
  box(1.0, 2.1, 0.04, 2.4, 1.05, 3.58, mat(0xc9d6df));          // door
  box(0.05, 0.05, 0.18, 2.05, 1.0, 3.5, mat(0x9aa3ab, { metalness: 0.6, roughness: 0.3 }));  // door handle
  box(9, 0.12, 0.02, 0, 1.0, 3.54, trim);                       // handrail stripe on the front wall too

  // --- doctor's desk on the right: desk, monitor, keyboard ---
  box(1.4, 0.05, 0.7, 4.3, 0.75, -1.2, mat(0xe9ecef, { roughness: 0.5 }));
  for (const [x, z] of [[3.65, -1.5], [4.95, -1.5], [3.65, -0.9], [4.95, -0.9]]) cyl(0.02, 0.75, x, 0.37, z, mat(0x9aa3ab, { metalness: 0.6 }));
  box(0.05, 0.4, 0.6, 4.75, 1.05, -1.2, mat(0x2b3540, { roughness: 0.4 }));   // monitor
  box(0.2, 0.02, 0.45, 4.3, 0.785, -1.2, mat(0xdde1e5));                       // keyboard
  box(9, 0.12, 0.02, 0, 1.0, -3.54, trim);                      // handrail stripe, typical of wards
  box(9, 0.1, 0.02, 0, 0.05, -3.54, mat(0x7d8a96));             // skirting

  // --- window with open blinds on the back wall ---
  const blind = new THREE.Group(); blind.position.set(1.6, 1.75, -3.52);
  // a bright window, blinds open: daylight behind the slats (the room is bright; ask her about the light)
  const pane = box(1.4, 1.2, 0.02, 0, 0, 0, new THREE.MeshBasicMaterial({ color: 0xfdfdf7 }), blind);
  for (let i = 0; i < 12; i++) box(1.42, 0.008, 0.02, 0, -0.55 + i * 0.1, 0.012, mat(0xe9e6dc), blind);
  box(1.5, 0.06, 0.06, 0, 0.63, 0.02, mat(0xb9bec4), blind);
  room.add(blind);

  // --- wall cabinet, sink and dispenser on the left ---
  box(1.2, 0.6, 0.35, -1.9, 1.95, -3.38, mat(0xffffff, { roughness: 0.4 }));
  box(1.2, 0.85, 0.5, -1.9, 0.43, -3.3, mat(0xe9ecef, { roughness: 0.5 }));
  box(0.5, 0.06, 0.38, -1.9, 0.88, -3.28, mat(0xc7ccd1, { metalness: 0.6, roughness: 0.3 }));
  box(0.12, 0.25, 0.08, -1.1, 1.35, -3.5, mat(0xffffff));       // disinfectant dispenser

  // --- hospital bed with mattress, pillow and a curtain rail ---
  const bed = new THREE.Group(); bed.position.set(-4.2, 0, -1.9); bed.rotation.y = Math.PI / 2;
  const steel = mat(0xb8bec5, { metalness: 0.7, roughness: 0.35 });
  box(2.0, 0.08, 0.9, 0, 0.55, 0, steel, bed);
  box(1.95, 0.16, 0.88, 0, 0.67, 0, mat(0xdfe8ef), bed);        // mattress
  box(0.4, 0.1, 0.6, -0.75, 0.8, 0, mat(0xffffff), bed);        // pillow
  box(0.06, 0.55, 0.9, -1.0, 0.85, 0, mat(0x6f8aa3), bed);      // head board
  box(0.06, 0.35, 0.9, 1.0, 0.75, 0, mat(0x6f8aa3), bed);       // foot board
  for (const [x, z] of [[-0.9, -0.38], [0.9, -0.38], [-0.9, 0.38], [0.9, 0.38]]) cyl(0.025, 0.55, x, 0.27, z, steel, bed);
  room.add(bed);
  const curtain = mat(0xa9c8d6, { side: THREE.DoubleSide, transparent: true, opacity: 0.92 });
  const folds = new THREE.Group(); folds.position.set(-3.1, 0, -2.4);
  for (let i = 0; i < 14; i++) {
    const p = new THREE.Mesh(new THREE.PlaneGeometry(0.14, 2.2), curtain);
    p.position.set(0, 1.25, i * 0.12); p.rotation.y = Math.PI / 2 + (i % 2 ? 0.35 : -0.35); folds.add(p);
  }
  room.add(folds);
  box(0.03, 0.03, 2.2, -3.1, 2.4, -1.75, steel);                // curtain rail

  // --- IV stand next to the bed ---
  cyl(0.015, 1.9, -3.4, 0.95, 0.2, steel);
  cyl(0.22, 0.03, -3.4, 0.03, 0.2, steel);
  box(0.12, 0.2, 0.04, -3.4, 1.75, 0.2, mat(0xeaf4ff, { transparent: true, opacity: 0.7 }));

  // --- the chair: hospital visitor chair instead of the wooden box (vinyl seat and back, steel frame) ---
  if (chair) chair.traverse((o) => {
    if (!o.isMesh) return;
    const leg = o.geometry.parameters && o.geometry.parameters.width < 0.1;
    o.material = leg ? steel : mat(0x3f6e8c, { roughness: 0.55 });
  });

  // --- light: soft ceiling light and a cool fill from the window side ---
  const lamp = new THREE.PointLight(0xffffff, 5, 10, 1.5); lamp.position.set(0, 3.0, -1.2); room.add(lamp);
  const fill = new THREE.HemisphereLight(0xffffff, 0xe8e4da, 0.7); room.add(fill);

  // soft focus on the background: a light fog so the room reads as depth, Emma stays sharp
  scene.fog = new THREE.Fog(0xf3f6f8, 7, 18);
  room.userData.light = { lamp, fill, pane, exposure: head.renderer.toneMappingExposure, level: 1 };
  scene.add(room);
  return room;
}

/** The room light for the story: "glare" while she shields her eyes (too bright), "dim" once the student dims it
 *  ("...Yes. Thank you. That's better."), "normal" otherwise. Eases over ms. */
export function setRoomLight(head, mode, ms = 1200) {
  const room = head.scene.getObjectByName("hospitalRoom"); if (!room) return;
  const L = room.userData.light, to = { glare: 1.9, normal: 1, dim: 0.55 }[mode] ?? 1, from = L.level, t0 = performance.now();
  const apply = (k) => {
    L.level = k;
    head.renderer.toneMappingExposure = L.exposure * k;
    L.lamp.intensity = 5 * k; L.fill.intensity = 0.7 * k;
    L.pane.material.color.setScalar(Math.min(1, 0.55 + 0.45 * k));   // the window: glowing, or blinds half closed
  };
  const step = () => { const u = Math.min(1, (performance.now() - t0) / ms), e = u * (2 - u); apply(from + (to - from) * e); if (u < 1) requestAnimationFrame(step); };
  step();
}

/** Drag to look around her, all the way round: orbit around Emma herself (she sits behind the default orbit point).
 *  TalkingHead frames her from 4.5 m with a 10° lens; the same framing from 1.85 m with a 24° lens keeps the camera
 *  inside the room and clear of the furniture on every side. */
export function orbitAroundPatient(head, done) {
  const c = head.controls; if (!c) return;
  // TalkingHead's camera glide (setView) moves the orbit point while it runs: wait until it has finished
  if (head.cameraClock !== null && head.cameraClock < 1000) return setTimeout(() => orbitAroundPatient(head, done), 100);
  // the middle of her upper body: between hips and head (seated she leans back, the head is behind the hips)
  const hp = head.armature.getObjectByName("Hips").getWorldPosition(c.target.clone());
  const hd = head.armature.getObjectByName("Head").getWorldPosition(c.target.clone());
  const p = hp.clone().add(hd).multiplyScalar(0.5);
  const dx = p.x - c.target.x, dz = p.z - c.target.z;
  c.target.x += dx; c.target.z += dz;
  head.camera.position.x += dx; head.camera.position.z += dz;
  const cam = head.camera, d0 = cam.position.distanceTo(c.target), fov = 24;
  const d = d0 * Math.tan(cam.fov * Math.PI / 360) / Math.tan(fov * Math.PI / 360);
  cam.position.sub(c.target).setLength(d).add(c.target);
  cam.fov = fov; cam.updateProjectionMatrix();
  c.update();
  // stay framed while dragging: all the way round her, a little up and down, zoom only within the clear circle
  c.minPolarAngle = Math.PI / 2 - 0.35; c.maxPolarAngle = Math.PI / 2 + 0.15;
  c.minAzimuthAngle = -Infinity; c.maxAzimuthAngle = Infinity;
  c.minDistance = 1.0; c.maxDistance = 2.6;
  c.saveState();   // controls.reset() brings back exactly this front view (the pitch resets it on every step)
  if (done) done();
}
