// look.mjs — a more realistic look for the avatar: portrait lighting, materials, soft shadows.
// Only light and materials; no bones or animations (patient_anims.mjs untouched).
// Off with ?look=flat (the look before this, git tag `look-before-realism`).
//
// Lighting like a portrait photo: a warm key light from the front left above, a cool soft fill from the right,
// a rim light from behind that separates hair and shoulders from the background, little flat ambient light
// (that was what made her look like plastic). Materials: skin with a faint sheen, wet eyes, hair with a soft
// highlight along the strands, glasses with a little gloss. Soft shadows from the key light.

export function applyRealisticLook(head, THREE, { room = false, shadows = true } = {}) {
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
  r.shadowMap.enabled = shadows; r.shadowMap.type = THREE.PCFSoftShadowMap;
  key.castShadow = shadows;
  Object.assign(key.shadow, { bias: -0.0004, normalBias: 0.03, radius: 4 });
  key.shadow.mapSize.set(1024, 1024);
  Object.assign(key.shadow.camera, { left: -1, right: 1, top: 1, bottom: -1.4, near: 0.1, far: 8 });

  // --- materials ---
  head.armature.parent.traverse(o => {
    if (!o.isMesh) return;
    const n = o.name, m = o.material;
    o.castShadow = !/eye|teeth|hair/i.test(n);          // hair cards and eyes cast noisy shadows: skip
    o.receiveShadow = !/eye|teeth/i.test(n);
    if (!m) return;
    if (/Head|Body/.test(n) && !/Outfit/.test(n)) {      // skin: a faint sheen on nose and forehead, not clay
      // Physical material: a warm reddish sheen at grazing angles fakes light scattering under the skin
      // (ears, nose, the edge of the face glow a little, like real skin against the light).
      o.material = physical(m, { roughness: 0.58, metalness: 0, envMapIntensity: 0.55,
        sheen: 0.35, sheenRoughness: 0.55, sheenColor: new THREE.Color(0xff9a80) });
    } else if (/^Eye/.test(n)) {                         // wet eyes: a glossy cornea over the iris
      o.material = physical(m, { roughness: 0.25, metalness: 0, envMapIntensity: 1.3, clearcoat: 1, clearcoatRoughness: 0.03 });
    } else if (/Teeth/.test(n)) {
      Object.assign(m, { roughness: 0.35, envMapIntensity: 0.4 });
    } else if (/Hair/.test(n)) {                         // soft highlight along the strands
      Object.assign(m, { roughness: 0.66, metalness: 0, envMapIntensity: 0.5 });
    } else if (/Glasses/.test(n)) {
      Object.assign(m, { roughness: 0.22, metalness: 0.15, envMapIntensity: 1.2 });
    } else if (/Outfit/.test(n)) {                       // cotton
      Object.assign(m, { roughness: 0.92, envMapIntensity: 0.3 });
    }
    o.material.needsUpdate = true;
  });
  return group;

  // Same material as MeshPhysicalMaterial (keeps textures, morph targets and skinning) with extra properties.
  function physical(m, extra) {
    if (m.isMeshPhysicalMaterial) return Object.assign(m, extra);
    const p = new THREE.MeshPhysicalMaterial();
    THREE.MeshStandardMaterial.prototype.copy.call(p, m);
    p.name = m.name; p.userData = m.userData;
    return Object.assign(p, extra);
  }
}

/**
 * Ambient occlusion (GTAO): soft contact shadows in creases (under the hair and glasses, around the eyes, between
 * arms and body). TalkingHead draws each frame with head.render(); this instance gets a composer instead.
 * Returns false if the post processing modules cannot load (the page then keeps the plain render).
 */
export async function addAmbientOcclusion(head, THREE, { force = false, q = {} } = {}) {
  let EffectComposer, RenderPass, GTAOPass, OutputPass;
  try {
    [{ EffectComposer }, { RenderPass }, { GTAOPass }, { OutputPass }] = await Promise.all([
      import('three/addons/postprocessing/EffectComposer.js'), import('three/addons/postprocessing/RenderPass.js'),
      import('three/addons/postprocessing/GTAOPass.js'), import('three/addons/postprocessing/OutputPass.js')]);
  } catch (e) { console.warn('ambient occlusion off:', e); return false; }
  const r = head.renderer, size = r.getSize(new THREE.Vector2());
  const target = new THREE.WebGLRenderTarget(size.x, size.y, { type: THREE.HalfFloatType, samples: q.msaa ?? 4 });   // keeps MSAA
  const composer = new EffectComposer(r, target);
  composer.setPixelRatio(r.getPixelRatio()); composer.setSize(size.x, size.y);
  composer.addPass(new RenderPass(head.scene, head.camera));
  const ao = new GTAOPass(head.scene, head.camera, size.x, size.y);
  ao.updateGtaoMaterial({ radius: 0.12, distanceExponent: 1.4, thickness: 1.2, scale: 1, samples: q.samples ?? 16 });
  ao.updatePdMaterial({ lumaPhi: 10, depthPhi: 2, normalPhi: 3, radius: 6, rings: 2, samples: q.pd ?? 16 });
  ao.blendIntensity = 0.85;
  composer.addPass(ao);
  composer.addPass(new OutputPass());                       // tone mapping (ACES) and sRGB, as before
  let w = size.x, h = size.y;
  // Safety for a slow demo laptop: the browser's own frame rate (requestAnimationFrame; TalkingHead itself draws
  // only ~30 times a second on purpose) under 40 per second in two 2 s windows in a row, after an 8 s warm up for
  // shader compiling, while the tab is visible -> back to the plain render for good.
  const plain = Object.getPrototypeOf(head).render;
  let since = performance.now() + 8000, frames = 0, slow = 0;
  const watch = now => {
    if (!head.__ao) return;                                  // already off
    if (force || document.visibilityState !== 'visible' || now < since) { if (now >= since) since = now; frames = 0; return requestAnimationFrame(watch); }
    frames++;
    if (now - since > 2000) {
      const fps = frames * 1000 / (now - since);
      slow = fps < 40 ? slow + 1 : 0;
      if (slow >= 2) { console.warn(`ambient occlusion off: ${fps.toFixed(0)} fps`); head.render = plain; head.__ao = null; return; }
      since = now; frames = 0;
    }
    requestAnimationFrame(watch);
  };
  requestAnimationFrame(watch);
  head.render = function () {
    if (!this.isRunning || this.isAvatarOnly) return;
    r.getSize(size);
    if (size.x !== w || size.y !== h) { w = size.x; h = size.y; composer.setPixelRatio(r.getPixelRatio()); composer.setSize(w, h); }
    composer.render();
  };
  head.__composer = composer; head.__ao = ao;
  return true;
}

/** Camera feel: a soft vignette and a very faint film grain over the avatar (CSS, costs nothing). */
export function addCameraFeel(el) {
  const v = document.createElement('div');
  v.style.cssText = 'position:absolute;inset:0;pointer-events:none;z-index:1;' +
    'background:radial-gradient(ellipse 75% 85% at 50% 42%, rgba(0,0,0,0) 55%, rgba(0,0,0,.28) 100%)';
  const g = document.createElement('div');
  const noise = "url(\"data:image/svg+xml;utf8,<svg xmlns='http://www.w3.org/2000/svg' width='160' height='160'>" +
    "<filter id='n'><feTurbulence type='fractalNoise' baseFrequency='.9' numOctaves='2' stitchTiles='stitch'/>" +
    "<feColorMatrix values='0 0 0 0 .5 0 0 0 0 .5 0 0 0 0 .5 0 0 0 .9 0'/></filter><rect width='100%' height='100%' filter='url(%23n)'/></svg>\")";
  g.style.cssText = `position:absolute;inset:-50px;pointer-events:none;z-index:1;opacity:.05;mix-blend-mode:overlay;background:${noise};`;
  g.animate([{ transform: 'translate(0,0)' }, { transform: 'translate(-30px,20px)' }, { transform: 'translate(20px,-25px)' }],
            { duration: 400, iterations: Infinity, easing: 'steps(3)' });
  if (getComputedStyle(el).position === 'static') el.style.position = 'relative';
  el.style.overflow = 'hidden';
  el.append(v, g);                                          // inside the avatar box: panels stay untouched
  return [v, g];
}

/** Chair, room and other props: receive the soft shadow too. */
export function shadowsOnProps(root) {
  root?.traverse(o => { if (o.isMesh) { o.receiveShadow = true; o.castShadow = true; } });
}

/**
 * Hair tips that fall forward over the shoulders sink a little into the top when she sits and sways. Fix at draw
 * time (no bones touched): hair vertices in FRONT of the neck and BELOW the chin are drawn a few cm closer to the
 * camera, so they stay on top of the shirt. With the long lens (10 degrees, ~5 m away) that shift is invisible;
 * hair behind the head and next to the face is not moved.
 */
export function fixHairClipping(head, THREE, { push = 0.04 } = {}) {
  const neck = head.armature.getObjectByName('Neck'), H = head.armature.getObjectByName('Head');
  if (!neck || !H) return;
  const u = { uChinY: { value: 0 }, uNeckZ: { value: 0 }, uPush: { value: push } }, v = new THREE.Vector3();
  head.armature.parent.traverse(o => {
    if (!o.isMesh || !/hair/i.test(o.name)) return;
    const m = o.material;
    m.onBeforeCompile = sh => {
      Object.assign(sh.uniforms, u);
      sh.vertexShader = 'uniform float uChinY;\nuniform float uNeckZ;\nuniform float uPush;\n' + sh.vertexShader.replace(
        '#include <project_vertex>',
        `#include <project_vertex>
        {
          vec4 hw = modelMatrix * vec4(transformed, 1.0);
          float f = smoothstep(uChinY, uChinY - 0.05, hw.y) * smoothstep(uNeckZ - 0.01, uNeckZ + 0.03, hw.z);
          mvPosition.z += uPush * f;
          gl_Position = projectionMatrix * mvPosition;
        }`);
    };
    m.customProgramCacheKey = () => 'hair-front-push';
    m.needsUpdate = true;
    o.onBeforeRender = () => {                              // follow her head and posture every frame
      u.uChinY.value = H.getWorldPosition(v).y - 0.02;
      u.uNeckZ.value = neck.getWorldPosition(v).z;
    };
  });
}
