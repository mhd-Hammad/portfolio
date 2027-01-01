// Shared robot controller used by every scene.
//
//   const robot = createRobot(character, { beats, events, name });
//   scene.add(robot.root);               // position / rotate robot.root (feet at origin, faces +Z)
//   robot.target.copy(worldPoint);       // what the head looks at (the active object)
//   robot.update(progress, dt);          // once per frame, after you move robot.root
//   robot.dispose();
//
// beats:  [{ from, to, clip, think?, look? }]  progress ranges -> clip. Clips crossfade over 0.5 s.
//         clip names: idle, talk_gesture, point, reach, present, type, think, wave, turn_to_camera, walk.
//         think: true pulses the visor (processing). look: false turns the head look-at off for that beat.
// events: [progress, ...]  moments where the scene's active event happens (attack blocked,
//         confirm pressed). The visor flashes orange when progress crosses one.
//
// Works with:
//   - the real robot (assets/robot.glb): bones root, hips, spine, chest, neck, head, shoulder/upper_arm/
//     forearm/hand .L/.R ... (names matched loosely: '.', '_' or nothing between name and side),
//     emissive materials "visor" and "accent", the clips above;
//   - the Xbot stand-in (mixamorig bones, clips idle/walk/...): it is recoloured to white shell + dark
//     joints, gets a small visor on its head, and missing clips become procedural arm poses;
//   - no character at all: a small primitive robot.
// dt === 0 (reduced motion, or the first call) snaps to the beat at `progress` with no crossfade.

import * as THREE from 'three';

const PAL = { accent: '#FF4A1C', accent2: '#2B3A67', ink: '#17150F', surface: '#FAF6EE' };
const FADE = 0.5;
const ONE_SHOT = new Set(['point', 'reach', 'present', 'turn_to_camera']);
const TARGET_HEIGHT = 1.73;

// canonical bone -> normalised names to try, in order (normalised = lowercase, no 'mixamorig', alnum only)
const BONES = {
  hips: ['hips', 'pelvis'],
  spine: ['spine', 'spine1', 'spine01'],
  chest: ['chest', 'spine2', 'upperchest', 'spine02'],
  neck: ['neck', 'neck1'],
  head: ['head'],
  upperArmR: ['upperarmr', 'rightarm', 'upperarmright', 'armr'],
  forearmR: ['forearmr', 'rightforearm', 'lowerarmr', 'forearmright'],
  handR: ['handr', 'righthand', 'handright'],
  upperArmL: ['upperarml', 'leftarm', 'upperarmleft', 'arml'],
  forearmL: ['forearml', 'leftforearm', 'lowerarml', 'forearmleft'],
  handL: ['handl', 'lefthand', 'handleft'],
};
const norm = (s) => String(s || '').toLowerCase().replace(/mixamorig\d*:?/g, '').replace(/[^a-z0-9]/g, '');

const V = (x, y, z) => new THREE.Vector3(x, y, z);
const tmpA = new THREE.Vector3(), tmpB = new THREE.Vector3(), tmpC = new THREE.Vector3();
const qA = new THREE.Quaternion(), qB = new THREE.Quaternion(), qC = new THREE.Quaternion(), qD = new THREE.Quaternion();
const qI = new THREE.Quaternion();
const eul = new THREE.Euler(0, 0, 0, 'YXZ');

/** Registry for tests and debugging: window.__robots */
const registry = new Set();
if (typeof window !== 'undefined') window.__robots = registry;

export function createRobot(character, { beats = [{ from: 0, to: 1, clip: 'idle' }], events = [], name = 'robot', scale = 1 } = {}) {
  const root = new THREE.Group();
  root.name = name;
  const target = V(0, 1.5, 3);
  const ownMaterials = [];
  const ownGeometries = [];
  let model = null, mixer = null, clips = [], skinned = [];
  const bones = {};
  const visorMats = [], accentMats = [];
  let standin = false;
  let primitiveHead = null;

  if (character && (character.instance || character.scene)) {
    model = character.instance ? character.instance() : character.scene.clone(true);
    model.userData.skipDispose = true; // geometry is shared with the loaded GLTF
    // own materials per instance (visor glow and recolouring must not leak between scenes)
    model.traverse((o) => {
      if (!o.isMesh) return;
      o.castShadow = true;
      o.receiveShadow = true;
      if (o.isSkinnedMesh) { o.frustumCulled = false; skinned.push(o); }
      const mats = Array.isArray(o.material) ? o.material : [o.material];
      const next = mats.map((m) => {
        const mn = m.name || '';
        let c;
        if (mn === 'Beta_Joints_MAT') { standin = true; c = new THREE.MeshStandardMaterial({ name: 'joints', color: '#2A2823', roughness: 0.45, metalness: 0.3 }); }
        else if (mn.includes('Beta_HighLimbsGeoSG')) { standin = true; c = new THREE.MeshStandardMaterial({ name: 'shell', color: '#EEEAE2', roughness: 0.32, metalness: 0.12 }); }
        else c = m.clone();
        ownMaterials.push(c);
        // glow only materials that are emissive (e.g. "visor", not a black "visor_glass" cover)
        const glows = c.emissive && (c.emissive.r + c.emissive.g + c.emissive.b) > 0.01;
        if (/visor/i.test(mn) && glows) visorMats.push(c);
        else if (/accent/i.test(mn) && glows) accentMats.push(c);
        return c;
      });
      o.material = Array.isArray(o.material) ? next : next[0];
    });
    // metres, feet on the floor
    model.updateMatrixWorld(true);
    const box = new THREE.Box3().setFromObject(model);
    const h = box.max.y - box.min.y;
    if (h > 0.01 && (h < 1.4 || h > 2.2)) model.scale.multiplyScalar(TARGET_HEIGHT / h);
    model.updateMatrixWorld(true);
    box.setFromObject(model);
    model.position.y -= box.min.y;
    model.updateMatrixWorld(true);
    root.add(model);

    // bones
    const all = [];
    model.traverse((o) => { if (o.isBone || o.type === 'Bone' || o.isObject3D) all.push(o); });
    const byNorm = new Map();
    for (const o of all) { const n = norm(o.name); if (n && !byNorm.has(n)) byNorm.set(n, o); }
    for (const [k, list] of Object.entries(BONES)) {
      for (const n of list) { const b = byNorm.get(n); if (b && (b.isBone || b.children.length)) { bones[k] = b; break; } }
    }

    clips = character.animations || [];
    mixer = new THREE.AnimationMixer(model);

    if (!visorMats.length && bones.head) addVisor(bones.head);
  } else {
    buildPrimitive();
  }
  if (scale !== 1) root.scale.setScalar(scale);

  // ---------------- clips ----------------
  const clipFor = new Map();
  function findClip(n) {
    if (clipFor.has(n)) return clipFor.get(n);
    const want = norm(n);
    let c = clips.find((x) => norm(x.name) === want) || clips.find((x) => norm(x.name).includes(want)) || null;
    // turn_to_camera plays in place: the scene turns robot.root, so the clip's own root rotation is dropped
    // (robot.glb's clip starts facing +X and rotates the root bone to +Z)
    if (c && n === 'turn_to_camera') {
      c = c.clone();
      c.tracks = c.tracks.filter((t) => !(norm(t.name.split('.')[0]) === 'root' && /quaternion$/.test(t.name)));
    }
    clipFor.set(n, c);
    return c;
  }
  const actions = new Map();
  function actionFor(clip, canon) {
    if (!actions.has(clip)) {
      const a = mixer.clipAction(clip);
      if (ONE_SHOT.has(canon)) { a.setLoop(THREE.LoopOnce, 1); a.clampWhenFinished = true; }
      actions.set(clip, a);
    }
    return actions.get(clip);
  }
  let currentAction = null;
  let currentBeat = null;
  const poseW = new Map(); // procedural pose weights (for clips the file does not have)
  let lastP = -1;
  let time = 0;
  let flashT = 0;
  let yaw = 0, pitch = 0;
  // procedural layers add to the pose, so bones the clips do not animate are reset to rest every frame
  const rest = Object.values(bones).map((b) => [b, b.quaternion.clone()]);
  const hasArms = !!(bones.upperArmR && bones.forearmR && (bones.handR || bones.forearmR.children[0]));

  function beatAt(p) {
    for (const b of beats) if (p >= b.from && p < b.to) return b;
    return beats[beats.length - 1];
  }

  function setBeat(b, snap) {
    currentBeat = b;
    if (!mixer) return;
    const want = findClip(b.clip);
    const base = want || findClip('idle') || clips[0];
    if (!base) return;
    const a = actionFor(base, want ? b.clip : 'idle');
    if (a !== currentAction) {
      a.enabled = true;
      a.reset();
      a.setEffectiveTimeScale(1);
      a.setEffectiveWeight(1);
      a.play();
      if (snap || !currentAction) {
        for (const other of actions.values()) if (other !== a) other.stop();
        a.time = ONE_SHOT.has(b.clip) && want ? base.duration * 0.999 : base.duration * 0.5;
      } else {
        currentAction.crossFadeTo(a, FADE, false);
      }
      currentAction = a;
    }
  }

  // ---------------- update ----------------
  function update(p, dt = 0) {
    const snap = dt === 0;
    time += dt;
    const b = beatAt(p);
    if (b !== currentBeat || snap) setBeat(b, snap || !currentBeat);

    // events: crossing one while scrolling starts a timed flash
    if (!snap && lastP >= 0) for (const e of events) if (lastP < e && p >= e) flashT = 1.2;
    lastP = p;
    flashT = Math.max(0, flashT - dt);

    for (const [bone, q] of rest) bone.quaternion.copy(q);
    if (mixer) mixer.update(dt);
    root.updateWorldMatrix(true, true);

    // procedural poses for clips the file does not have
    const proc = b && !findClip(b.clip) && POSES[b.clip] ? b.clip : null;
    const k = snap ? 1 : 1 - Math.exp(-dt / (FADE / 3));
    for (const n of Object.keys(POSES)) {
      const w0 = poseW.get(n) || 0;
      const w1 = n === proc ? 1 : 0;
      poseW.set(n, snap ? w1 : w0 + (w1 - w0) * k);
    }
    if (hasArms) for (const [n, w] of poseW) if (w > 0.002) applyPose(n, w);

    // breathing and a little sway when idle or thinking
    const calm = b && (b.clip === 'idle' || b.clip === 'think') ? 1 : 0.35;
    if (bones.chest && !snap) rotateInRootSpace(bones.chest, eul.set(Math.sin(time * 1.7) * 0.022 * calm, 0, Math.sin(time * 0.55) * 0.012 * calm, 'YXZ'), 1);

    // head look-at, layered on top of the animation, damped and limited
    const lookOn = !b || b.look !== false;
    const head = bones.head || primitiveHead;
    if (head) {
      head.getWorldPosition(tmpA);
      root.worldToLocal(tmpA);
      tmpB.copy(target);
      root.worldToLocal(tmpB);
      tmpB.sub(tmpA);
      let wantYaw = Math.atan2(tmpB.x, tmpB.z);
      let wantPitch = -Math.atan2(tmpB.y, Math.hypot(tmpB.x, tmpB.z));
      if (!lookOn || tmpB.lengthSq() < 1e-4) { wantYaw = 0; wantPitch = 0; }
      wantYaw = THREE.MathUtils.clamp(wantYaw, -1.05, 1.05);
      wantPitch = THREE.MathUtils.clamp(wantPitch, -0.4, 0.5);
      const d = snap ? 1 : 1 - Math.exp(-dt * 5);
      yaw += (wantYaw - yaw) * d;
      pitch += (wantPitch - pitch) * d;
      eul.set(pitch, yaw, 0, 'YXZ');
      if (bones.head) {
        if (bones.chest) rotateInRootSpace(bones.chest, eul, 0.15);
        if (bones.neck) rotateInRootSpace(bones.neck, eul, 0.3);
        rotateInRootSpace(bones.head, eul, bones.neck ? 0.55 : 0.85);
      } else {
        primitiveHead.quaternion.setFromEuler(eul);
      }
    }

    // visor: gentle pulse while thinking, orange on events
    const thinking = b && (b.think || b.clip === 'think');
    const pulse = thinking ? 0.5 + 0.5 * Math.sin(time * 3.4) : 0;
    let flash = flashT > 0 ? Math.min(1, flashT / 0.35) : 0;
    if (snap) for (const e of events) if (p >= e && p < e + 0.06) flash = 1;
    for (const m of visorMats) {
      const u = m.userData;
      if (!u.base) u.base = { c: m.emissive.clone(), i: m.emissiveIntensity || 1 };
      m.emissive.copy(u.base.c).lerp(cOrange, flash);
      m.emissiveIntensity = u.base.i * (0.85 + 0.9 * pulse) + flash * 1.4;
    }
    for (const m of accentMats) {
      const u = m.userData;
      if (!u.base) u.base = { i: m.emissiveIntensity || 1 };
      m.emissiveIntensity = u.base.i * (1 + 0.6 * flash + 0.3 * pulse);
    }
  }

  // ---------------- procedural helpers ----------------
  function rotateInRootSpace(bone, e, f) {
    // world rotation = rootQ * qLocal * rootQ^-1, a fraction f of it, applied on top of the bone's pose
    root.getWorldQuaternion(qA);
    qB.setFromEuler(e);
    qC.copy(qA).multiply(qB).multiply(qD.copy(qA).invert());
    if (f !== 1) qC.slerpQuaternions(qI, qC, f);
    bone.getWorldQuaternion(qB);
    qB.premultiply(qC);
    bone.parent.getWorldQuaternion(qD);
    bone.quaternion.copy(qD.invert().multiply(qB));
    bone.updateWorldMatrix(false, true);
  }

  function aim(bone, child, dirLocal, w) {
    if (!bone || !child) return;
    bone.getWorldPosition(tmpA);
    child.getWorldPosition(tmpB);
    const cur = tmpB.sub(tmpA).normalize();
    root.getWorldQuaternion(qA);
    const want = tmpC.copy(dirLocal).normalize().applyQuaternion(qA);
    qB.setFromUnitVectors(cur, want);
    bone.getWorldQuaternion(qC);
    qC.premultiply(qB);
    bone.parent.getWorldQuaternion(qD);
    qC.premultiply(qD.invert());
    bone.quaternion.slerp(qC, w);
    bone.updateWorldMatrix(false, true);
  }

  const dirToTarget = (side) => {
    const sh = side < 0 ? bones.upperArmR : bones.upperArmL;
    sh.getWorldPosition(tmpA);
    root.worldToLocal(tmpA);
    tmpB.copy(target);
    root.worldToLocal(tmpB);
    const d = tmpB.sub(tmpA);
    if (d.lengthSq() < 1e-4) d.set(side * 0.3, 0.1, 1);
    d.normalize();
    if (d.z < 0.2) { d.z = 0.2; d.normalize(); }
    return d.clone();
  };

  function applyPose(n, w) {
    const t = time;
    const R = -1, L = 1; // character's right is -X when facing +Z
    const arm = (side, up, fore) => {
      const ua = side < 0 ? bones.upperArmR : bones.upperArmL;
      const fa = side < 0 ? bones.forearmR : bones.forearmL;
      const hd = side < 0 ? (bones.handR || fa?.children[0]) : (bones.handL || fa?.children[0]);
      if (!ua || !fa) return;
      aim(ua, fa, up, w);
      aim(fa, hd, fore, w);
    };
    const s = Math.sin;
    switch (n) {
      case 'talk_gesture':
        arm(R, V(-0.22, -0.95, 0.25), V(-0.3, 0.12 + 0.14 * s(t * 1.7), 0.95));
        arm(L, V(0.22, -0.95, 0.2), V(0.35, 0.05 + 0.12 * s(t * 1.3 + 1), 0.9));
        break;
      case 'point': { const d = dirToTarget(R); arm(R, d, d); break; }
      case 'reach': {
        const d = dirToTarget(R);
        const pull = 0.5 + 0.5 * s(t * 1.3);
        const up = d.clone().lerp(V(-0.25, -0.75, 0.5), 0.15 + 0.25 * pull);
        arm(R, up, d);
        break;
      }
      case 'present':
        arm(R, V(-0.32, -0.85, 0.42), V(-0.45, 0.08, 0.9));
        arm(L, V(0.32, -0.85, 0.42), V(0.45, 0.08, 0.9));
        break;
      case 'type':
        arm(R, V(-0.16, -0.9, 0.4), V(-0.1, -0.32 + 0.06 * s(t * 9), 0.95));
        arm(L, V(0.16, -0.9, 0.4), V(0.1, -0.32 + 0.06 * s(t * 9 + 1.7), 0.95));
        break;
      case 'think':
        arm(R, V(-0.12, -0.85, 0.5), V(0.4, 0.85, 0.32));
        arm(L, V(0.1, -0.95, 0.3), V(-0.65, -0.05, 0.75));
        break;
      case 'wave':
        arm(R, V(-0.85, 0.42, 0.25), V(-0.2 + 0.38 * s(t * 6), 1, 0.2));
        break;
      default:
    }
  }

  // ---------------- stand-in visor / primitive robot ----------------
  function addVisor(head) {
    model.updateMatrixWorld(true);
    const hp = head.getWorldPosition(new THREE.Vector3());
    const hs = new THREE.Vector3();
    head.matrixWorld.decompose(new THREE.Vector3(), new THREE.Quaternion(), hs);
    const geo = new THREE.BoxGeometry(0.15, 0.04, 0.04);
    ownGeometries.push(geo);
    const mat = new THREE.MeshStandardMaterial({ name: 'visor', color: '#10131c', emissive: '#7FA2FF', emissiveIntensity: 1.6, roughness: 0.25, metalness: 0.2 });
    ownMaterials.push(mat);
    visorMats.push(mat);
    const v = new THREE.Mesh(geo, mat);
    const at = hp.clone().add(V(0, 0.1, 0.105));
    v.position.copy(head.worldToLocal(at));
    v.quaternion.copy(head.getWorldQuaternion(new THREE.Quaternion()).invert());
    v.scale.set(1 / hs.x, 1 / hs.y, 1 / hs.z);
    v.castShadow = false;
    head.add(v);
  }

  function buildPrimitive() {
    const shell = new THREE.MeshStandardMaterial({ color: '#EEEAE2', roughness: 0.32, metalness: 0.12 });
    const joint = new THREE.MeshStandardMaterial({ color: '#2A2823', roughness: 0.45, metalness: 0.3 });
    const visor = new THREE.MeshStandardMaterial({ name: 'visor', color: '#10131c', emissive: '#7FA2FF', emissiveIntensity: 1.6, roughness: 0.25 });
    ownMaterials.push(shell, joint, visor);
    visorMats.push(visor);
    const add = (geo, mat, x, y, z) => { ownGeometries.push(geo); const m = new THREE.Mesh(geo, mat); m.position.set(x, y, z); m.castShadow = true; root.add(m); return m; };
    add(new THREE.CapsuleGeometry(0.2, 0.42, 6, 18), shell, 0, 1.18, 0);
    add(new THREE.CapsuleGeometry(0.08, 0.7, 6, 12), joint, 0.11, 0.45, 0);
    add(new THREE.CapsuleGeometry(0.08, 0.7, 6, 12), joint, -0.11, 0.45, 0);
    add(new THREE.CapsuleGeometry(0.06, 0.55, 6, 12), shell, 0.29, 1.12, 0);
    add(new THREE.CapsuleGeometry(0.06, 0.55, 6, 12), shell, -0.29, 1.12, 0);
    primitiveHead = new THREE.Group();
    primitiveHead.position.set(0, 1.58, 0);
    root.add(primitiveHead);
    const hg = new THREE.SphereGeometry(0.12, 24, 16); ownGeometries.push(hg);
    const hm = new THREE.Mesh(hg, shell); hm.castShadow = true; primitiveHead.add(hm);
    const vg = new THREE.BoxGeometry(0.17, 0.05, 0.05); ownGeometries.push(vg);
    const vm = new THREE.Mesh(vg, visor); vm.position.set(0, 0.01, 0.1); primitiveHead.add(vm);
  }

  // ---------------- screen box (tests) ----------------
  const corners = [];
  for (const x of [-0.45, 0.45]) for (const y of [0, 1.85]) for (const z of [-0.3, 0.3]) corners.push(V(x, y, z));
  function screenBox(camera) {
    const fr = camera.userData.free || { w: 1, h: 1 };
    root.updateWorldMatrix(true, false);
    let x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity;
    for (const c of corners) {
      tmpA.copy(c).applyMatrix4(root.matrixWorld).project(camera);
      const px = (tmpA.x + 1) / 2 * fr.w, py = (1 - tmpA.y) / 2 * fr.h;
      x0 = Math.min(x0, px); x1 = Math.max(x1, px); y0 = Math.min(y0, py); y1 = Math.max(y1, py);
    }
    const inView = x0 >= 0 && y0 >= 0 && x1 <= fr.w && y1 <= fr.h;
    const inFree = fr.x0 !== undefined && x0 >= fr.x0 - 2 && x1 <= fr.x1 + 2 && y0 >= fr.y0 - 2 && y1 <= fr.y1 + 2;
    return { x0: Math.round(x0), y0: Math.round(y0), x1: Math.round(x1), y1: Math.round(y1), inView, inFree, visible: root.visible };
  }

  const api = {
    root, target, name,
    get bones() { return Object.keys(bones); },
    get clips() { return clips.map((c) => c.name); },
    get beat() { return currentBeat && currentBeat.clip; },
    get standin() { return standin; },
    /** what the current beat actually uses: 'clip' or 'procedural' */
    get mode() { return currentBeat ? (findClip(currentBeat.clip) ? 'clip' : POSES[currentBeat.clip] && hasArms ? 'procedural' : 'idle') : null; },
    update,
    flash() { flashT = 1.2; },
    screenBox,
    dispose() {
      registry.delete(api);
      if (mixer) { mixer.stopAllAction(); mixer.uncacheRoot(model); }
      for (const m of skinned) if (m.skeleton) m.skeleton.dispose();
      for (const m of ownMaterials) m.dispose();
      for (const g of ownGeometries) g.dispose();
      root.removeFromParent();
    },
  };
  registry.add(api);
  update(beats[0] ? beats[0].from : 0, 0);
  return api;
}

const cOrange = new THREE.Color(PAL.accent);
// clips that have a procedural fallback when the file does not contain them
const POSES = { talk_gesture: 1, point: 1, reach: 1, present: 1, type: 1, think: 1, wave: 1 };

/** Helper for beat lists: beats([0, 'idle'], [0.3, 'talk_gesture', { think: true }], [0.7, 'point']) */
export function beats(...list) {
  return list.map(([from, clip, extra], i) => ({ from, to: i + 1 < list.length ? list[i + 1][0] : 1.0001, clip, ...(extra || {}) }));
}
