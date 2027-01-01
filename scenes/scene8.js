// Scene 8 · Answer (ending)
// 0.00-0.38  pieces of every earlier step (tokens, meaning points, documents, agents, shield, masks,
//            trace spans) orbit the visitor's question, then collapse into it
// 0.34-0.62  the question becomes one answer card and the answer types itself out
// 0.58-0.80  citations resolve to real repos; trust badges stamp onto the card, each linked to its chapter
// 0.80-1.00  Hammad turns to the camera (the only time he does); contact actions appear
import * as THREE from 'three';
import {
  PALETTE, createStage, paperMat, inkMat, glowMat, textPlane, chip, roundedBox, paperCard,
  glowSprite, cameraPath, idleSway, disposeObject, setOpacity, font, rrect, wrapText,
  clamp, lerp, range, seg, bump, easeIn, easeOut, backOut, color, fillArrows,
  frameCamera,
} from './lib/kit-b.js';
import { createRobot, beats } from '../js/robot.js';

export const meta = {
  group: 'The answer',
  title: 'Answer',
  sentence: 'Muhammad Hammad is an AI engineer in Lahore who builds agents and RAG systems you can trust.',
  hood: 'Citations: [1] immigration-rag (live demo), [2] bank-multiagent, [3] mazdor on github.com/mhd-Hammad. Each trust badge links back to the chapter that shows it. Contact: email, LinkedIn, GitHub, CV.',
};

const ANSWER = 'Muhammad Hammad is an AI engineer in Lahore who builds agents and RAG systems with citations, security guardrails, private data handling, full tracing and human approval.';
const SOURCES = [
  ['[1]', 'github.com/mhd-Hammad/immigration-rag', 'cited answers · live demo'],
  ['[2]', 'github.com/mhd-Hammad/bank-multiagent', 'guardrails · confirm-before-execute'],
  ['[3]', 'github.com/mhd-Hammad/mazdor', 'coding agent · sandbox'],
];
const BADGES = [
  { label: 'sources cited', ch: 'CH.03', icon: 'quote' },
  { label: 'attacks blocked', ch: 'CH.05', icon: 'shield' },
  { label: 'personal data masked', ch: 'CH.06', icon: 'mask' },
  { label: 'every step traced', ch: 'CH.07', icon: 'trace' },
];
const CARD = { x: -0.75, y: 2.12, z: 0, w: 4.5, h: 2.95, ppu: 200 };
// robot watches the pieces collapse, presents the answer, points at the badges as they stamp,
// then turns to the visitor (the only time) and waves
const BEATS = beats([0, 'idle', { think: true }], [0.34, 'present'], [0.62, 'point'], [0.8, 'turn_to_camera'], [0.9, 'wave']);
const EVENTS = [0.8];
const FRAME = { fov: 34, layout: 'answer', zoom: 1.2, pan: -0.12, mZoom: 1.3, mPan: -0.2, mPanY: 0.3 };
// where the robot stands; on phones it steps toward the camera so it reads at a small size
const ROBOT_POS = [2.0, 0, 1.1];
const ROBOT_POS_PHONE = [0.9, 0, 4.0];

export function createScene({ renderer, canvas, character }) {
  void renderer; void canvas;
  const { scene } = createStage({ shadowSize: 9, target: [0, 0, 0] });
  const camera = new THREE.PerspectiveCamera(34, 16 / 9, 0.1, 100);
  let time = 0;
  const center = new THREE.Vector3(CARD.x, CARD.y, CARD.z);

  // ---------------- the visitor's question (centre at the start) ----------------
  const question = chip('Who is Muhammad Hammad, and can he build my AI system?', { size: 15, height: 0.22, kind: 'text', weight: 500, bg: PALETTE.surface, border: PALETTE.line, dot: PALETTE.accent, ppu: 220 });
  scene.add(question);
  const qGlow = glowSprite(PALETTE.accent, 2.6, 0);
  scene.add(qGlow);

  // ---------------- answer card ----------------
  const cardG = new THREE.Group();
  cardG.position.copy(center);
  scene.add(cardG);
  const st = { chars: -1, src: -1, cites: -1 };
  const face = textPlane(CARD.w, CARD.h, () => {}, { ppu: CARD.ppu, lit: true });
  const L = 46;
  let bodyLines = null;
  function drawCard(chars, srcN, cites) {
    face.userData.ct.redraw((ctx, w) => {
      ctx.fillStyle = PALETTE.accent; ctx.beginPath(); ctx.arc(L + 5, 37, 5, 0, 7); ctx.fill();
      ctx.fillStyle = PALETTE.muted; ctx.font = font('mono', 11, 700);
      ctx.fillText('ANSWER  ·  3 SOURCES  ·  CITATIONS CHECKED', L + 18, 41);
      ctx.textAlign = 'right'; ctx.fillStyle = PALETTE.accent2; ctx.fillText('1.53 s · TRACED', w - L, 41); ctx.textAlign = 'left';
      ctx.fillStyle = PALETTE.muted; ctx.font = font('text', 13.5, 400);
      ctx.fillText('Q   Who is Muhammad Hammad, and can he build my AI system?', L, 78);
      ctx.fillStyle = PALETTE.line; ctx.fillRect(L, 96, w - L * 2, 1);
      ctx.font = font('display', 35);
      if (!bodyLines) bodyLines = wrapText(ctx, ANSWER, w - L * 2 - 20);
      let left = chars, y = 146, lastX = L, lastY = y;
      ctx.fillStyle = PALETTE.ink;
      for (const line of bodyLines) {
        if (left <= 0) break;
        const s = line.slice(0, left);
        ctx.fillText(s, L, y);
        lastX = L + ctx.measureText(s).width; lastY = y;
        left -= line.length + 1;
        y += 43;
      }
      if (chars < ANSWER.length && chars > 0 && Math.floor(time * 3) % 2 === 0) { ctx.fillStyle = PALETTE.accent; ctx.fillRect(lastX + 3, lastY - 28, 2.5, 32); }
      // citation marks after the last word
      ctx.font = font('mono', 15, 700);
      let cx = lastX + 8;
      for (let i = 0; i < cites; i++) {
        const t = SOURCES[i][0];
        const tw = ctx.measureText(t).width + 10;
        rrect(ctx, cx, lastY - 22, tw, 24, 5); ctx.fillStyle = '#FFE1D4'; ctx.fill();
        ctx.fillStyle = PALETTE.accent; ctx.fillText(t, cx + 5, lastY - 4);
        cx += tw + 5;
      }
      // sources
      const sy = 340;
      if (srcN > 0) { ctx.fillStyle = PALETTE.line; ctx.fillRect(L, sy - 26, w - L * 2, 1); }
      for (let i = 0; i < srcN; i++) {
        const y2 = sy + i * 26;
        ctx.font = font('mono', 12.5, 700); ctx.fillStyle = PALETTE.accent; ctx.fillText(SOURCES[i][0], L, y2);
        ctx.font = font('mono', 12.5, 500); ctx.fillStyle = PALETTE.ink; ctx.fillText(SOURCES[i][1], L + 36, y2);
        const ux = L + 36 + ctx.measureText(SOURCES[i][1]).width;
        ctx.fillStyle = PALETTE.accent2; ctx.fillRect(L + 36, y2 + 4, ux - L - 36, 1);
        ctx.font = font('text', 12, 400); ctx.fillStyle = PALETTE.muted; ctx.fillText(SOURCES[i][2], ux + 14, y2);
        // verified tick
        const tx = w - L - 10;
        ctx.strokeStyle = PALETTE.accent2; ctx.lineWidth = 2; ctx.lineCap = 'round';
        ctx.beginPath(); ctx.moveTo(tx - 6, y2 - 5); ctx.lineTo(tx - 2, y2 - 1); ctx.lineTo(tx + 5, y2 - 9); ctx.stroke();
      }
      ctx.fillStyle = '#eee7db'; ctx.fillRect(L, 432, w - L * 2, 1);
    });
  }
  drawCard(0, 0, 0);
  const card = paperCard(CARD.w, CARD.h, { face, depth: 0.06, radius: 0.07 });
  cardG.add(card);
  const cardGlow = glowSprite(PALETTE.accent, 5.5, 0);
  cardGlow.position.z = -0.2;
  cardG.add(cardGlow);

  // badges stamped onto the card
  const local = (x, y) => new THREE.Vector3((x - (CARD.w * CARD.ppu) / 2) / CARD.ppu, ((CARD.h * CARD.ppu) / 2 - y) / CARD.ppu, 0);
  const BW = 0.98, BH = 0.42;
  const badges = BADGES.map((b, i) => {
    const g = new THREE.Group();
    const body = new THREE.Mesh(roundedBox(BW, BH, 0.05, 0.08), paperMat(PALETTE.surface));
    body.castShadow = true;
    const f = textPlane(BW, BH, (ctx, w, h) => {
      ctx.strokeStyle = PALETTE.accent2; ctx.lineWidth = 1.5; rrect(ctx, 2, 2, w - 4, h - 4, 16); ctx.stroke();
      drawIcon(ctx, b.icon, 34, h / 2);
      ctx.fillStyle = PALETTE.ink; ctx.font = font('text', 14, 600); ctx.textBaseline = 'middle';
      const lines = wrapText(ctx, b.label, w - 74);
      lines.forEach((ln, k) => ctx.fillText(ln, 62, h / 2 + (k - (lines.length - 1) / 2) * 17 - 4));
      ctx.fillStyle = PALETTE.muted; ctx.font = font('mono', 9.5, 700);
      fillArrows(ctx, b.ch + ' →', 62, h / 2 + (lines.length) * 9 + 6, 9.5);
    }, { ppu: 200 });
    f.position.z = 0.027;
    g.add(body, f);
    const slot = local(L + 6 + i * ((CARD.w * CARD.ppu - L * 2 + 8) / 4) + (BW * CARD.ppu) / 2, 488);
    g.userData.slot = slot;
    cardG.add(g);
    return g;
  });

  // ---------------- CTA ----------------
  const cta = new THREE.Group();
  scene.add(cta);
  const btn = new THREE.Group();
  const btnBody = new THREE.Mesh(roundedBox(1.55, 0.36, 0.08, 0.16), glowMat(PALETTE.accent, 0.3));
  btnBody.castShadow = true;
  const btnFace = textPlane(1.5, 0.32, (ctx, w, h) => {
    ctx.fillStyle = PALETTE.surface; ctx.font = font('text', 19, 600); ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    fillArrows(ctx, 'Work with me →', w / 2, h / 2 + 1, 19);
  }, { ppu: 220 });
  btnFace.position.z = 0.042;
  btn.add(btnBody, btnFace);
  cta.add(btn);
  const links = ['hamaadhaneef533@gmail.com', 'LinkedIn', 'GitHub', 'CV · PDF'].map((t) => {
    const c = chip(t, { size: 13, height: 0.2, kind: t.includes('@') ? 'mono' : 'text', weight: 500, ppu: 220 });
    cta.add(c);
    return c;
  });
  let cx = -0.775 + 1.55 + 0.14;
  links.forEach((c) => { c.position.x = cx + c.userData.worldW / 2; cx += c.userData.worldW + 0.08; });
  const ctaW = cx - 0.08 + 0.775;
  cta.position.set(CARD.x - ctaW / 2 + 0.775, 0.36, 0.35);

  // ---------------- fragments of earlier chapters ----------------
  const rnd = mulberry(11);
  const fragments = [];
  const addFrag = (obj, ch) => { scene.add(obj); fragments.push({ obj, ch, r: 2.4 + rnd() * 1.6, a: rnd() * Math.PI * 2, h: (rnd() - 0.4) * 2.0, spin: (rnd() - 0.5) * 2, s: 1 }); };
  for (const w of ['who', 'build', 'AI', 'system']) addFrag(chip(w, { fg: PALETTE.surface, bg: PALETTE.ink, border: null, size: 13, height: 0.15, weight: 700 }), 1);
  for (let k = 0; k < 2; k++) { const d = paperCard(0.36, 0.48, { depth: 0.012 }); addFrag(d, 3); }
  for (let k = 0; k < 2; k++) {
    const a = new THREE.Mesh(new THREE.CapsuleGeometry(0.08, 0.14, 6, 16), new THREE.MeshPhysicalMaterial({ color: PALETTE.accent2, roughness: 0.3, clearcoat: 1 }));
    a.castShadow = true; addFrag(a, 4);
  }
  { const h = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.18, 0.03, 6), new THREE.MeshPhysicalMaterial({ color: PALETTE.accent2, roughness: 0.3, clearcoat: 1, transparent: true, opacity: 0.85 })); h.rotation.x = Math.PI / 2; addFrag(h, 5); }
  addFrag(chip('[NAME]', { fg: PALETTE.surface, bg: PALETTE.accent2, border: null, size: 12, height: 0.14, weight: 700 }), 6);
  addFrag(chip('[PASSPORT]', { fg: PALETTE.surface, bg: PALETTE.accent2, border: null, size: 12, height: 0.14, weight: 700 }), 6);
  for (let k = 0; k < 3; k++) { const b = new THREE.Mesh(roundedBox(0.5 - k * 0.12, 0.08, 0.04, 0.02), new THREE.MeshStandardMaterial({ color: k === 1 ? PALETTE.accent : PALETTE.accent2, roughness: 0.5 })); b.castShadow = true; addFrag(b, 7); }
  addFrag(chip('Confirm', { fg: PALETTE.surface, bg: PALETTE.accent, border: null, size: 13, height: 0.16, kind: 'text', weight: 600 }), 4);
  addFrag(chip('93.3%', { fg: PALETTE.accent2, size: 14, height: 0.17, kind: 'mono', weight: 700 }), 3);
  // meaning points (chapter 2), instanced
  const DOTS = 170;
  const dotMesh = new THREE.InstancedMesh(new THREE.IcosahedronGeometry(0.018, 1), new THREE.MeshStandardMaterial({ roughness: 0.5 }), DOTS);
  const dots = [];
  const dotCols = [PALETTE.accent2, PALETTE.muted, PALETTE.accent2, '#9a917f', PALETTE.accent].map((c) => new THREE.Color(c));
  for (let i = 0; i < DOTS; i++) {
    dots.push({ r: 1.2 + Math.pow(rnd(), 0.7) * 3.4, a: rnd() * Math.PI * 2, h: (rnd() - 0.5) * 2.8, d: rnd() * 0.25, s: 0.5 + rnd() });
    dotMesh.setColorAt(i, dotCols[i % dotCols.length]);
  }
  dotMesh.instanceColor.needsUpdate = true;
  dotMesh.frustumCulled = false;
  scene.add(dotMesh);
  const m4 = new THREE.Matrix4(), q = new THREE.Quaternion(), sc = new THREE.Vector3(), ps = new THREE.Vector3();

  // ---------------- character ----------------
  const rig = createRobot(character, { name: 'scene8', beats: BEATS, events: EVENTS });
  rig.root.position.set(...ROBOT_POS);
  scene.add(rig.root);
  const hasTurnClip = rig.clips.some((c) => /turn.?to.?camera/i.test(c));
  const tmpT = new THREE.Vector3();

  const camPath = cameraPath([
    { p: 0.0, pos: [-0.4, 2.3, 10.8], look: [-1.0, 1.75, 0] },
    { p: 0.35, pos: [-0.5, 2.15, 10.2], look: [-1.1, 1.7, 0] },
    { p: 0.62, pos: [-0.6, 2.0, 9.9], look: [-1.15, 1.6, 0] },
    { p: 0.82, pos: [-0.5, 1.9, 10.2], look: [-1.0, 1.5, 0] },
    { p: 1.0, pos: [-0.3, 1.8, 9.9], look: [-0.85, 1.45, 0] },
  ]);

  // ======================================================================
  function update(p, dt) {
    time += dt;

    // question in the middle, everything orbiting it, then collapsing into it
    const collapse = (i, n) => seg(p, 0.04 + (i / n) * 0.12, 0.26 + (i / n) * 0.12, easeIn);
    fragments.forEach((f, i) => {
      const c = collapse(i, fragments.length);
      const a = f.a + time * 0.06 + c * 2.2;
      const r = f.r * (1 - c);
      f.obj.position.set(center.x + Math.cos(a) * r, center.y + f.h * (1 - c) + Math.sin(time * 0.7 + i) * 0.04 * (1 - c), center.z + Math.sin(a) * r * 0.55 - 0.3 * (1 - c));
      f.obj.rotation.set(Math.sin(time * 0.3 + i) * 0.3 * (1 - c), f.spin * time * 0.3 + c * 3, 0);
      f.obj.scale.setScalar(Math.max(0.001, 1 - c));
      f.obj.visible = c < 0.999;
    });
    dots.forEach((d, i) => {
      const c = seg(p, 0.02 + d.d, 0.3 + d.d * 0.5, easeIn);
      const a = d.a + time * 0.05 * d.s + c * 3;
      const r = d.r * (1 - c);
      ps.set(center.x + Math.cos(a) * r, center.y + d.h * (1 - c) * 0.8, center.z + Math.sin(a) * r * 0.5 - 0.4 * (1 - c));
      sc.setScalar(Math.max(0.001, (1 - c) * (0.7 + d.s * 0.4)));
      m4.compose(ps, q, sc);
      dotMesh.setMatrixAt(i, m4);
    });
    dotMesh.instanceMatrix.needsUpdate = true;
    const qOut = seg(p, 0.32, 0.4);
    question.position.copy(center).add(new THREE.Vector3(0, 0.0, 0.25));
    question.scale.setScalar(lerp(1.0, 1.0, 0) * (1 + bump(p, 0.18, 0.38) * 0.08));
    setOpacity(question, 1 - qOut);
    qGlow.position.copy(question.position);
    qGlow.material.opacity = (0.18 + range(p, 0.05, 0.36) * 0.4) * (1 - qOut);
    qGlow.scale.set(2.8 + range(p, 0.05, 0.36) * 1.2, 1.2, 1);

    // card assembles
    const build = seg(p, 0.33, 0.45, easeOut);
    cardG.scale.setScalar(Math.max(0.001, lerp(0.12, 1, build)));
    cardG.rotation.set(lerp(0.5, 0, build), lerp(-0.6, 0.06, build), 0);
    cardG.position.y = CARD.y + Math.sin(time * 0.8) * 0.01;
    setOpacity(card, seg(p, 0.33, 0.38));
    cardGlow.material.opacity = bump(p, 0.36, 0.52) * 0.25;
    const chars = Math.round(ANSWER.length * range(p, 0.42, 0.6));
    const srcN = Math.floor(lerp(0, 3.999, range(p, 0.6, 0.7)));
    const cites = Math.floor(lerp(0, 3.999, range(p, 0.58, 0.64)));
    const blink = chars < ANSWER.length ? Math.floor(time * 3) % 2 : 0;
    const key = chars * 1000 + srcN * 100 + cites * 10 + blink;
    if (key !== st.chars) { st.chars = key; drawCard(chars, srcN, cites); }

    // badges stamp down one by one
    badges.forEach((b, i) => {
      const t = range(p, 0.68 + i * 0.03, 0.74 + i * 0.03);
      const s = backOut(t);
      b.position.copy(b.userData.slot).add(new THREE.Vector3(0, 0, 0.04 + (1 - easeOut(t)) * 0.6));
      b.scale.setScalar(Math.max(0.001, lerp(1.4, 1, s) * (t > 0 ? 1 : 0)));
      b.rotation.z = (1 - easeOut(t)) * 0.2 * (i % 2 ? 1 : -1);
      setOpacity(b, clamp(t * 3));
    });

    // CTA
    const ctaIn = seg(p, 0.84, 0.94, easeOut);
    cta.visible = false; // the page's answer card has the real buttons and links
    cta.position.y = 0.36 + (1 - ctaIn) * -0.15;
    btnBody.material.emissiveIntensity = 0.25 + 0.12 * Math.sin(time * 3) * ctaIn;
    btn.scale.setScalar(1 + bump(p, 0.9, 1.0) * 0.04);

    // robot: looks at the card while it is written, then turns to the visitor and waves.
    // The root turns procedurally; a turn_to_camera clip (if the file has one) adds the body language.
    const turn = seg(p, 0.8, 0.92);
    rig.root.rotation.y = lerp(-Math.PI / 2 + 0.25, -0.12, turn); void hasTurnClip;
    if (p < 0.8) rig.target.copy(center).add(tmpT.set(0, p < 0.62 ? 0.4 : -0.6, 0.2));
    else rig.target.copy(camera.position);
    rig.update(p, dt);
    camPath(camera, p);
    idleSway(camera, time, 0.025);
  }

  function resize(w, h) {
    rig.root.position.set(...(w <= 760 ? ROBOT_POS_PHONE : ROBOT_POS));
    frameCamera(camera, w, h, FRAME);
  }
  function dispose() {
    rig.dispose();
    disposeObject(scene);
  }
  update(0, 0);
  return { scene, camera, update, resize, dispose, robot: rig };
}

function drawIcon(ctx, kind, cx, cy) {
  ctx.save();
  ctx.fillStyle = PALETTE.accent2; ctx.beginPath(); ctx.arc(cx, cy, 19, 0, 7); ctx.fill();
  ctx.strokeStyle = PALETTE.surface; ctx.fillStyle = PALETTE.surface; ctx.lineWidth = 2; ctx.lineCap = 'round'; ctx.lineJoin = 'round';
  if (kind === 'quote') {
    ctx.font = font('display', 34); ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillText('“', cx, cy + 8);
  } else if (kind === 'shield') {
    ctx.beginPath(); ctx.moveTo(cx, cy - 10); ctx.lineTo(cx + 8, cy - 6); ctx.lineTo(cx + 7, cy + 3); ctx.quadraticCurveTo(cx + 4, cy + 9, cx, cy + 11);
    ctx.quadraticCurveTo(cx - 4, cy + 9, cx - 7, cy + 3); ctx.lineTo(cx - 8, cy - 6); ctx.closePath(); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(cx - 3.5, cy); ctx.lineTo(cx - 0.5, cy + 3); ctx.lineTo(cx + 4, cy - 3); ctx.stroke();
  } else if (kind === 'mask') {
    rrect(ctx, cx - 10, cy - 7, 20, 6, 3); ctx.fill();
    rrect(ctx, cx - 10, cy + 2, 13, 6, 3); ctx.fill();
  } else {
    for (let k = 0; k < 3; k++) { rrect(ctx, cx - 10 + k * 5, cy - 8 + k * 6, 14 - k * 2, 4, 2); ctx.fill(); }
  }
  ctx.restore();
}

function mulberry(a) {
  return function () {
    a |= 0; a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
