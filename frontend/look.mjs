// look.mjs — a more realistic look for the avatar: portrait lighting, materials, soft shadows.
// Only light and materials; no bones or animations (patient_anims.mjs untouched).
// Off with ?look=flat (the look before this, git tag `look-before-realism`).
//
// Lighting like a portrait photo: a warm key light from the front left above, a cool soft fill from the right,
// a rim light from behind that separates hair and shoulders from the background, little flat ambient light
// (that was what made her look like plastic). Materials: skin with a faint sheen, wet eyes, hair with a soft
// highlight along the strands, glasses with a little gloss. Soft shadows from the key light.

export function applyRealisticLook(head, THREE, { room = false } = {}) {
  const r = head.renderer, scene = head.scene;
  const H = head.armature.getObjectByName('Head');
  const at = H.getWorldPosition(new THREE.Vector3());

  // --- lights ---
  head.setLighting({ lightAmbientIntensity: room ? 0.35 : 0.5, lightDirectIntensity: 0, lightSpotIntensity: 0 });
  r.toneMappingExposure = room ? 0.95 : 1.05;
  scene.environmentIntensity = room ? 0.45 : 0.6;   // the reflections of the "room" around her

  const group = new THREE.Group(); group.name = 'realistic-look'; scene.add(group);
  const dir = (color, intensity, x, y, z) => {
    const l = new THREE.DirectionalLight(color, intensity);
    l.position.set(at.x + x, at.y + y, at.z + z); l.target.position.copy(at);
    group.add(l, l.target); return l;
  };
  const key = dir(0xfff1e2, room ? 2.4 : 2.8, -1.6, 1.4, 2.6);   // warm key, front left above
  dir(0xdfe9ff, room ? 0.7 : 0.9, 2.2, 0.3, 2.0);                // cool fill, front right
  dir(0xffffff, room ? 1.8 : 2.4, 1.2, 1.6, -2.4);               // rim from behind right
  dir(0xffe6d0, 0.35, 0, -1.2, 1.5);                             // bounce from below (lap / desk)

  // soft shadows from the key light (chin on the neck, arms on the body, body on the chair)
  r.shadowMap.enabled = true; r.shadowMap.type = THREE.PCFSoftShadowMap;
  key.castShadow = true;
  Object.assign(key.shadow, { bias: -0.0004, normalBias: 0.03, radius: 4 });
  key.shadow.mapSize.set(2048, 2048);
  Object.assign(key.shadow.camera, { left: -1, right: 1, top: 1, bottom: -1.4, near: 0.1, far: 8 });

  // --- materials ---
  head.armature.parent.traverse(o => {
    if (!o.isMesh) return;
    const n = o.name, m = o.material;
    o.castShadow = !/eye|teeth|hair/i.test(n);          // hair cards and eyes cast noisy shadows: skip
    o.receiveShadow = !/eye|teeth/i.test(n);
    if (!m) return;
    if (/Head|Body/.test(n) && !/Outfit/.test(n)) {      // skin: a faint sheen on nose and forehead, not clay
      Object.assign(m, { roughness: 0.58, metalness: 0, envMapIntensity: 0.55 });
    } else if (/^Eye/.test(n)) {                         // wet eyes: a small sharp highlight
      Object.assign(m, { roughness: 0.04, metalness: 0, envMapIntensity: 1.3 });
    } else if (/Teeth/.test(n)) {
      Object.assign(m, { roughness: 0.35, envMapIntensity: 0.4 });
    } else if (/Hair/.test(n)) {                         // soft highlight along the strands
      Object.assign(m, { roughness: 0.66, metalness: 0, envMapIntensity: 0.5 });
    } else if (/Glasses/.test(n)) {
      Object.assign(m, { roughness: 0.22, metalness: 0.15, envMapIntensity: 1.2 });
    } else if (/Outfit/.test(n)) {                       // cotton
      Object.assign(m, { roughness: 0.92, envMapIntensity: 0.3 });
    }
    m.needsUpdate = true;
  });
  return group;
}

/** Chair, room and other props: receive the soft shadow too. */
export function shadowsOnProps(root) {
  root?.traverse(o => { if (o.isMesh) { o.receiveShadow = true; o.castShadow = true; } });
}
