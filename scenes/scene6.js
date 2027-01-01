// Scene 6 · Keep private (confidentiality)
// 0.00-0.40  a customer message with a name, account and passport number slides through the mask_pii
//            gate; each detail flips into a tag the moment it crosses; real values go into a mapping
//            ledger that never leaves our side
// 0.40-0.74  the model only ever sees the masked text, answers with tags, and on the way back the
//            tags flip back into the real details
// 0.74-1.00  Engade: camera frames are analysed on the laptop and dissolve right after; 0 frames stored
import * as THREE from 'three';
import {
  PALETTE, createStage, paperMat, inkMat, glowMat, lineMat, textPlane, chip, roundedBox, paperCard,
  glowSprite, modelCore, cameraPath, idleSway, disposeObject, setOpacity, font, rrect,
  clamp, lerp, range, seg, bump, easeOut, color, canvasTexture, fillArrows,
  frameCamera,
} from './lib/kit-b.js';
import { createRobot, beats } from '../js/robot.js';

export const meta = {
  group: 'Trust layer · 2 of 3',
  title: 'Keep private',
  sentence: 'Personal data stays private. The model sees only what it needs.',
  hood: 'Immigration RAG masks PII before any text reaches the model and restores it in the reply; Bank multi-agent redacts PII and runs on mock data. Engade computes an engagement score from face landmarks on the local machine and stores no video.',
};

const GATE_X = -0.85;
const MSG_Y = 1.78, REPLY_Y = 1.0, ROW_Z = 0.35;
const PPU = 180; // canvas px per world unit for the chat bubbles (lower = bigger text)
// Labels are drawn bigger than the kit default so the smallest reads at ~11px or more on a 1440px screen.
const LABEL_K = 1.6;
const label = (text, o = {}) => chip(text, { ...o, size: (o.size || 13) * LABEL_K, height: (o.height || 0.16) * 1.3 });
// robot runs the mask_pii filter from a small console in front of the gate: types while the message is
// masked, thinks while the model reads, types again while the reply is restored, presents Engade
const BEATS = beats([0, 'idle'], [0.06, 'type'], [0.4, 'think'], [0.54, 'type'], [0.74, 'present']);
const EVENTS = [];
const FRAME = { fov: 34, zoom: 1.2 };
const ROBOT_POS = [0.3, 0, 1.6];

const MESSAGE = [
  { t: "Hi, I'm " }, { pii: 'NAME', v: 'Sara Malik' }, { t: '. My account ' }, { pii: 'ACCOUNT', v: '0142 7781 3390' },
  { t: ' was frozen after I uploaded my passport ' }, { pii: 'PASSPORT', v: 'AB1234567' }, { t: '. Why?' },
];
const REPLY = [
  { pii: 'NAME', v: 'Sara Malik', start: 'tag' }, { t: ', your account ' }, { pii: 'ACCOUNT', v: '0142 7781 3390', start: 'tag' },
  { t: ' is on a routine review hold after the ID check. It lifts within 2 working days.' },
];

export function createScene({ renderer, canvas, character }) {
  void renderer; void canvas;
  const { scene } = createStage({ shadowSize: 12, target: [2.5, 0, 0] });
  const camera = new THREE.PerspectiveCamera(34, 16 / 9, 0.1, 100);
  let time = 0;
  const cBlue = color('accent2'), cOrange = color('accent'), cTmp = new THREE.Color();

  // ---------------- message bubbles with flip tiles ----------------
  function buildBubble(tokens, { w = 2.6, header, who, tint = PALETTE.surface }) {
    const g = new THREE.Group();
    scene.add(g);
    const meas = document.createElement('canvas').getContext('2d');
    const bodyFont = font('text', 15, 400);
    const tagFont = font('mono', 12.5, 700);
    meas.font = bodyFont;
    const pxW = w * PPU, padX = 26, top = 66, lh = 30;
    // layout: words wrap, PII spans are atomic boxes wide enough for both value and tag
    const items = [];
    let x = padX, y = top;
    const place = (wpx) => { if (x + wpx > pxW - padX && x > padX) { x = padX; y += lh; } const at = { x, y }; x += wpx; return at; };
    for (const tok of tokens) {
      if (tok.pii) {
        meas.font = font('text', 15, 600); const vw = meas.measureText(tok.v).width;
        meas.font = tagFont; const tw = meas.measureText('[' + tok.pii + ']').width;
        const bw = Math.max(vw, tw) + 14;
        const at = place(bw + 4);
        items.push({ pii: tok.pii, v: tok.v, start: tok.start || 'value', x: at.x, y: at.y, w: bw });
      } else {
        meas.font = bodyFont;
        const parts = tok.t.split(/(\s+)/).filter((s) => s.length);
        for (const part of parts) {
          const ww = meas.measureText(part).width;
          if (/^\s+$/.test(part)) { if (x > padX) x += ww; continue; }
          const at = place(ww);
          items.push({ t: part, x: at.x, y: at.y });
        }
      }
    }
    const pxH = y + 34;
    const h = pxH / PPU;
    const face = textPlane(w, h, (ctx, W, H) => {
      ctx.fillStyle = PALETTE.muted; ctx.font = font('mono', 12, 600);
      ctx.fillText(header, padX, 30);
      ctx.fillStyle = PALETTE.line; ctx.fillRect(padX, 42, W - padX * 2, 1);
      ctx.fillStyle = PALETTE.ink; ctx.font = bodyFont; ctx.textBaseline = 'middle';
      for (const it of items) if (it.t) ctx.fillText(it.t, it.x, it.y);
      void H;
    }, { ppu: PPU, lit: true });
    const card = paperCard(w, h, { face, depth: 0.04, radius: 0.06, colorHex: tint });
    g.add(card);
    const avatar = textPlane(0.3, 0.3, (ctx, W, H) => {
      ctx.fillStyle = who === 'S' ? PALETTE.accent : PALETTE.accent2;
      ctx.beginPath(); ctx.arc(W / 2, H / 2, W / 2 - 2, 0, 7); ctx.fill();
      ctx.fillStyle = PALETTE.surface; ctx.font = font(who === 'S' ? 'display' : 'mono', who === 'S' ? 44 : 22, who === 'S' ? 400 : 700);
      ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillText(who === 'S' ? 'S' : 'AI', W / 2, H / 2 + 2);
    }, { ppu: 260 });
    avatar.position.set(-w / 2 - 0.12, h / 2 - 0.08, 0.03);
    g.add(avatar);
    // flip tiles
    const tiles = items.filter((i) => i.pii).map((it) => {
      const tw = it.w / PPU, th = 27 / PPU;
      const t = new THREE.Group();
      const front = textPlane(tw, th, (ctx, W, H) => {
        rrect(ctx, 0, 0, W, H, 6); ctx.fillStyle = '#FFE1D4'; ctx.fill();
        ctx.fillStyle = PALETTE.accent; ctx.fillRect(4, H - 4, W - 8, 2);
        ctx.fillStyle = PALETTE.ink; ctx.font = font('text', 15, 600); ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
        ctx.fillText(it.v, W / 2, H / 2 + 1);
      }, { ppu: PPU });
      const back = textPlane(tw, th, (ctx, W, H) => {
        rrect(ctx, 0, 0, W, H, 6); ctx.fillStyle = PALETTE.accent2; ctx.fill();
        ctx.fillStyle = PALETTE.surface; ctx.font = tagFont; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
        ctx.fillText('[' + it.pii + ']', W / 2, H / 2 + 1);
      }, { ppu: PPU });
      front.material.side = THREE.FrontSide; back.material.side = THREE.FrontSide;
      front.position.z = 0.012; back.position.z = -0.012; back.rotation.x = Math.PI;
      const core = new THREE.Mesh(roundedBox(tw, th, 0.02, 0.01), paperMat(PALETTE.shade));
      t.add(core, front, back);
      t.position.set(-w / 2 + (it.x + it.w / 2) / PPU, h / 2 - it.y / PPU, 0.035);
      g.add(t);
      return { ...it, g: t, front, back };
    });
    return { g, card, tiles, w, h, face };
  }

  const msg = buildBubble(MESSAGE, { header: 'CUSTOMER · CHAT MESSAGE · MOCK DATA', who: 'S', w: 2.9 });
  const reply = buildBubble(REPLY, { header: 'ASSISTANT · REPLY', who: 'A', w: 2.9 });

  // ---------------- the gate ----------------
  const gate = new THREE.Group();
  gate.position.set(GATE_X, 0, ROW_Z);
  gate.rotation.y = Math.PI / 2;
  scene.add(gate);
  const GW = 2.2, GH = 2.45;
  const postMat = inkMat(PALETTE.ink);
  for (const s of [-1, 1]) {
    const post = new THREE.Mesh(roundedBox(0.07, GH, 0.12, 0.02), postMat);
    post.position.set(s * GW / 2, GH / 2, 0); post.castShadow = true;
    gate.add(post);
    const foot = new THREE.Mesh(roundedBox(0.24, 0.05, 0.4, 0.02), paperMat(PALETTE.shade));
    foot.position.set(s * GW / 2, 0.025, 0); foot.castShadow = foot.receiveShadow = true;
    gate.add(foot);
  }
  const lintel = new THREE.Mesh(roundedBox(GW + 0.07, 0.08, 0.14, 0.02), postMat);
  lintel.position.set(0, GH, 0); lintel.castShadow = true;
  gate.add(lintel);
  const curtainTex = canvasTexture(256, 256, (ctx, w, h) => {
    const gr = ctx.createLinearGradient(0, 0, w, 0);
    gr.addColorStop(0, 'rgba(255,74,28,0.05)'); gr.addColorStop(0.5, 'rgba(255,74,28,0.16)'); gr.addColorStop(1, 'rgba(255,74,28,0.05)');
    ctx.fillStyle = gr; ctx.fillRect(0, 0, w, h);
    ctx.fillStyle = 'rgba(255,74,28,0.55)';
    for (let y = 0; y < h; y += 8) ctx.fillRect(0, y, w, 1);
  }, { scale: 1 });
  curtainTex.tex.wrapT = THREE.RepeatWrapping; curtainTex.tex.repeat.set(1, 3);
  const curtain = new THREE.Mesh(new THREE.PlaneGeometry(GW - 0.07, GH - 0.06), new THREE.MeshBasicMaterial({ map: curtainTex.tex, transparent: true, side: THREE.DoubleSide, depthWrite: false, toneMapped: false }));
  curtain.position.y = GH / 2;
  gate.add(curtain);
  const gateTag = label('mask_pii', { size: 13, height: 0.16, dot: PALETTE.accent, weight: 700 });
  gateTag.position.set(0, GH + 0.26, 0); gateTag.rotation.y = -Math.PI / 2 + 0.55;
  gate.add(gateTag);
  const gateSub = label('names · account numbers · passports → tags', { size: 11, height: 0.13, kind: 'text', bg: null, border: null, fg: PALETTE.ink });
  gateSub.position.set(0, GH + 0.52, 0.0); gateSub.rotation.y = -Math.PI / 2 + 0.55;
  gate.add(gateSub);

  // ---------------- the model's side ----------------
  const zone = new THREE.Group();
  scene.add(zone);
  const zx0 = GATE_X + 0.05, zx1 = 4.3, zz0 = -1.5, zz1 = 1.7;
  const zoneFill = new THREE.Mesh(new THREE.PlaneGeometry(zx1 - zx0, zz1 - zz0), new THREE.MeshBasicMaterial({ color: PALETTE.accent2, transparent: true, opacity: 0.045, depthWrite: false }));
  zoneFill.rotation.x = -Math.PI / 2; zoneFill.position.set((zx0 + zx1) / 2, 0.004, (zz0 + zz1) / 2);
  const zoneLine = new THREE.LineLoop(new THREE.BufferGeometry().setFromPoints([
    new THREE.Vector3(zx0, 0.006, zz0), new THREE.Vector3(zx1, 0.006, zz0), new THREE.Vector3(zx1, 0.006, zz1), new THREE.Vector3(zx0, 0.006, zz1),
  ]), lineMat(PALETTE.accent2, 0.6));
  zone.add(zoneFill, zoneLine);
  const model = modelCore({ label: 'MODEL · LLM', labelScale: 2 });
  model.position.set(3.0, 0, -0.55);
  scene.add(model);
  const seesTag = label('model sees only: [NAME] [ACCOUNT] [PASSPORT]', { size: 13, height: 0.16, fg: PALETTE.surface, bg: PALETTE.accent2, border: null, weight: 500 });
  seesTag.position.set(3.0, 2.4, -0.55);
  scene.add(seesTag);
  const modelGlow = glowSprite(PALETTE.accent2, 1.6, 0);
  modelGlow.position.set(3.0, 1.2, -0.45);
  scene.add(modelGlow);

  // ---------------- mapping ledger (stays on our side) ----------------
  const ledgerRows = [
    { tag: '[NAME]', v: 'Sara Malik' }, { tag: '[ACCOUNT]', v: '0142 7781 3390' }, { tag: '[PASSPORT]', v: 'AB1234567' },
  ];
  const ledger = new THREE.Group();
  ledger.position.set(-1.85, 0.62, 1.55);
  ledger.rotation.set(-0.12, 0.3, 0);
  ledger.scale.setScalar(1.02);
  const ledgerStand = new THREE.Mesh(roundedBox(0.9, 0.05, 0.4, 0.02), paperMat(PALETTE.shade));
  ledgerStand.position.set(-1.95, 0.025, 1.5); ledgerStand.castShadow = ledgerStand.receiveShadow = true;
  const ledgerPost = new THREE.Mesh(new THREE.CylinderGeometry(0.012, 0.012, 0.12, 8), inkMat());
  ledgerPost.position.set(-1.95, 0.08, 1.5);
  scene.add(ledgerStand, ledgerPost);
  scene.add(ledger);
  const ledgerState = { rows: -1, hot: -1 };
  const ledgerFace = textPlane(1.6, 0.86, () => {}, { ppu: 260, lit: true });
  const drawLedger = (rows, hot) => ledgerFace.userData.ct.redraw((ctx, w, h) => {
    ctx.fillStyle = PALETTE.muted; ctx.font = font('mono', 11, 700);
    ctx.fillText('PII MAP · KEPT SERVER-SIDE · NEVER SENT', 18, 26);
    // lock glyph
    ctx.strokeStyle = PALETTE.accent2; ctx.lineWidth = 2.2;
    ctx.beginPath(); ctx.arc(w - 30, 20, 6, Math.PI, 0); ctx.stroke();
    ctx.fillStyle = PALETTE.accent2; ctx.fillRect(w - 39, 20, 18, 13);
    ctx.fillStyle = PALETTE.line; ctx.fillRect(18, 38, w - 36, 1);
    for (let i = 0; i < 3; i++) {
      const y = 70 + i * 50;
      const r = ledgerRows[i];
      const on = i < rows;
      ctx.globalAlpha = on ? 1 : 0.25;
      if (hot === i) { rrect(ctx, 10, y - 20, w - 20, 40, 8); ctx.fillStyle = '#FFE1D4'; ctx.fill(); }
      rrect(ctx, 18, y - 13, 120, 26, 6); ctx.fillStyle = PALETTE.accent2; ctx.fill();
      ctx.fillStyle = PALETTE.surface; ctx.font = font('mono', 12, 700); ctx.textBaseline = 'middle'; ctx.textAlign = 'center';
      ctx.fillText(r.tag, 78, y + 1);
      ctx.textAlign = 'left'; ctx.fillStyle = PALETTE.muted; ctx.font = font('mono', 13, 500);
      fillArrows(ctx, '→', 150, y + 1, 13);
      ctx.fillStyle = PALETTE.ink; ctx.font = font('text', 15, 600);
      ctx.fillText(on ? r.v : '·····', 182, y + 1);
      ctx.textBaseline = 'alphabetic';
    }
    ctx.globalAlpha = 1;
  });
  drawLedger(0, -1);
  ledger.add(paperCard(1.6, 0.86, { face: ledgerFace, depth: 0.03 }));

  // ---------------- character ----------------
  const rig = createRobot(character, { name: 'scene6', beats: BEATS, events: EVENTS });
  rig.root.position.set(...ROBOT_POS);
  rig.root.rotation.y = -1.15;
  scene.add(rig.root);
  // the filter console the robot types on (wired to the gate)
  const consoleG = new THREE.Group();
  consoleG.position.set(ROBOT_POS[0] - 0.52, 0, ROBOT_POS[2] + 0.22);
  consoleG.rotation.y = -1.15;
  scene.add(consoleG);
  const cStand = new THREE.Mesh(roundedBox(0.08, 0.86, 0.08, 0.02), inkMat(PALETTE.ink));
  cStand.position.y = 0.43; cStand.castShadow = true;
  const cTop = new THREE.Mesh(roundedBox(0.56, 0.035, 0.34, 0.012), paperMat(PALETTE.shade));
  cTop.position.set(0, 0.88, 0); cTop.rotation.x = 0.35; cTop.castShadow = cTop.receiveShadow = true;
  const cScreen = textPlane(0.5, 0.28, (ctx, w, h) => {
    rrect(ctx, 0, 0, w, h, 8); ctx.fillStyle = PALETTE.ink; ctx.fill();
    ctx.fillStyle = '#9fb4ff'; ctx.font = font('mono', 11, 700); ctx.fillText('mask_pii()', 10, 20);
    ctx.fillStyle = '#b9b2a4'; ctx.font = font('mono', 9, 500);
    ['NAME → [NAME]', 'ACCOUNT → [ACCOUNT]', 'PASSPORT → [PASSPORT]'].forEach((l, i) => fillArrows(ctx, l, 10, 38 + i * 13, 9));
  }, { ppu: 220 });
  cScreen.position.set(0, 0.91, 0.01); cScreen.rotation.x = -Math.PI / 2 + 0.35;
  consoleG.add(cStand, cTop, cScreen);
  const wire = new THREE.Line(new THREE.BufferGeometry().setFromPoints(new THREE.CatmullRomCurve3([
    new THREE.Vector3(ROBOT_POS[0] - 0.52, 0.01, ROBOT_POS[2] + 0.22), new THREE.Vector3(GATE_X + 0.2, 0.01, 1.2), new THREE.Vector3(GATE_X, 0.01, ROW_Z + 0.1),
  ]).getPoints(30)), lineMat(PALETTE.accent2, 0.5));
  scene.add(wire);

  // ---------------- Engade: local camera analysis ----------------
  const eng = buildEngade();

  const camPath = cameraPath([
    { p: 0.0, pos: [-4.4, 2.7, 7.6], look: [-1.9, 1.15, 0.0] },
    { p: 0.2, pos: [-3.4, 2.8, 8.2], look: [-1.0, 1.15, 0.0] },
    { p: 0.42, pos: [-0.4, 2.9, 7.9], look: [0.9, 1.2, 0.0] },
    { p: 0.6, pos: [-0.8, 2.9, 7.9], look: [0.5, 1.2, 0.0] },
    { p: 0.72, pos: [-2.2, 2.8, 7.9], look: [-0.9, 1.15, 0.0] },
    { p: 0.84, pos: [7.5, 2.4, 6.7], look: [7.8, 1.1, 0.0] },
    { p: 1.0, pos: [7.9, 2.3, 6.4], look: [8.0, 1.05, 0.0] },
  ]);

  // ======================================================================
  function buildEngade() {
    const g = new THREE.Group();
    g.position.set(0, 0, 0);
    scene.add(g);
    const X0 = 5.4, RING_X = 7.4, X1 = 9.5;
    // webcam on a small stand
    const cam = new THREE.Group();
    const camBody = new THREE.Mesh(roundedBox(0.36, 0.26, 0.26, 0.06), inkMat(PALETTE.ink));
    const lens = new THREE.Mesh(new THREE.CylinderGeometry(0.075, 0.085, 0.08, 32), inkMat('#2a2720'));
    lens.rotation.z = Math.PI / 2; lens.position.x = 0.2;
    const glassL = new THREE.Mesh(new THREE.CircleGeometry(0.06, 32), new THREE.MeshPhysicalMaterial({ color: PALETTE.accent2, roughness: 0.1, clearcoat: 1 }));
    glassL.rotation.y = Math.PI / 2; glassL.position.x = 0.241;
    const led = new THREE.Mesh(new THREE.SphereGeometry(0.014, 12, 8), glowMat(PALETTE.accent, 1.2));
    led.position.set(0.181, 0.09, 0.08);
    const stand = new THREE.Mesh(new THREE.CylinderGeometry(0.018, 0.018, 1.0, 12), inkMat());
    stand.position.y = -0.62;
    const base = new THREE.Mesh(new THREE.CylinderGeometry(0.2, 0.24, 0.04, 32), paperMat(PALETTE.shade));
    base.position.y = -1.12;
    for (const m of [camBody, lens, stand, base]) m.castShadow = true;
    cam.add(camBody, lens, glassL, led, stand, base);
    cam.position.set(X0 - 0.35, 1.14, 0);
    g.add(cam);
    const camTag = label('CLASSROOM CAMERA', { size: 10.5, height: 0.13 });
    camTag.position.set(X0 - 0.35, 1.55, 0);
    g.add(camTag);

    // analyser ring on a laptop
    const laptop = new THREE.Group();
    const lb = new THREE.Mesh(roundedBox(1.1, 0.04, 0.75, 0.02), paperMat(PALETTE.shade));
    lb.position.y = 0.02;
    const screen = new THREE.Mesh(roundedBox(1.1, 0.7, 0.03, 0.02), inkMat(PALETTE.ink));
    screen.position.set(0, 0.37, -0.36); screen.rotation.x = -0.18;
    const scrFace = textPlane(1.0, 0.6, (ctx, w, h) => {
      ctx.fillStyle = '#211e18'; ctx.fillRect(0, 0, w, h);
      ctx.fillStyle = '#8f887a'; ctx.font = font('mono', 10, 500); ctx.fillText('engade · live view · localhost', 14, 22);
      ctx.strokeStyle = '#3b372e'; ctx.lineWidth = 1;
      for (let i = 0; i < 5; i++) { ctx.beginPath(); ctx.moveTo(14, 50 + i * 22); ctx.lineTo(w - 14, 50 + i * 22); ctx.stroke(); }
      ctx.strokeStyle = '#9fb4ff'; ctx.lineWidth = 2; ctx.beginPath();
      for (let i = 0; i <= 30; i++) { const x = 14 + (w - 28) * i / 30; const y = 100 - 30 * (0.6 + 0.3 * Math.sin(i * 0.7) * Math.cos(i * 0.23)); i ? ctx.lineTo(x, y) : ctx.moveTo(x, y); }
      ctx.stroke();
    }, { ppu: 200 });
    scrFace.position.set(0, 0.37, -0.343); scrFace.rotation.x = -0.18;
    lb.castShadow = screen.castShadow = true; lb.receiveShadow = true;
    laptop.add(lb, screen, scrFace);
    const table = new THREE.Mesh(roundedBox(1.6, 0.62, 1.1, 0.03), paperMat(PALETTE.shade));
    table.position.y = 0.31; table.castShadow = table.receiveShadow = true;
    laptop.position.set(RING_X, 0.62, 0.15);
    g.add(table); table.position.x = RING_X; table.position.z = 0.15;
    g.add(laptop);
    const ring = new THREE.Mesh(new THREE.TorusGeometry(0.5, 0.025, 16, 96), new THREE.MeshPhysicalMaterial({ color: PALETTE.accent2, roughness: 0.3, clearcoat: 1 }));
    ring.rotation.y = Math.PI / 2; ring.position.set(RING_X, 1.25, 0); ring.castShadow = true;
    g.add(ring);
    const ringInner = new THREE.Mesh(new THREE.CircleGeometry(0.48, 64), new THREE.MeshBasicMaterial({ color: PALETTE.accent2, transparent: true, opacity: 0.06, side: THREE.DoubleSide, depthWrite: false }));
    ringInner.rotation.y = Math.PI / 2; ringInner.position.copy(ring.position);
    g.add(ringInner);
    const engTag = label('ENGADE · RUNS ON THIS LAPTOP', { size: 11.5, height: 0.15, dot: PALETTE.accent2, weight: 700 });
    engTag.position.set(RING_X, 2.16, 0);
    const engSub = label('face landmarks → engagement score', { size: 11, height: 0.13, kind: 'text', bg: null, border: null, fg: PALETTE.ink });
    engSub.position.set(RING_X, 1.93, 0);
    g.add(engTag, engSub);

    // frames
    const faces = [0, 1, 2].map((k) => makeFrameTextures(k));
    const geo = new THREE.PlaneGeometry(0.66, 0.46);
    const frames = [];
    const N = 5;
    for (let i = 0; i < N; i++) {
      const f = faces[i % 3];
      const mat = new THREE.ShaderMaterial({
        uniforms: {
          map: { value: f.base }, overlay: { value: f.over }, uOver: { value: 0 }, uDis: { value: 0 }, uOpacity: { value: 1 },
          uEdge: { value: new THREE.Color(PALETTE.accent) },
        },
        vertexShader: 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.0); }',
        fragmentShader: `
          uniform sampler2D map; uniform sampler2D overlay; uniform float uOver; uniform float uDis; uniform float uOpacity; uniform vec3 uEdge;
          varying vec2 vUv;
          float hash(vec2 p){ return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
          void main(){
            vec4 c = texture2D(map, vUv);
            vec4 o = texture2D(overlay, vUv);
            c.rgb = mix(c.rgb, o.rgb, o.a * uOver);
            // dissolve into pixel blocks, sweeping left to right
            vec2 cell = floor(vUv * vec2(33.0, 23.0));
            float n = hash(cell) * 0.55 + (1.0 - vUv.x) * 0.45;
            float t = uDis * 1.15;
            if (n < t - 0.0001 && uDis > 0.0) discard;
            float edge = smoothstep(t + 0.07, t, n) * step(0.0001, uDis);
            c.rgb = mix(c.rgb, uEdge, edge);
            gl_FragColor = vec4(c.rgb, c.a * uOpacity);
            #include <colorspace_fragment>
          }`,
        transparent: true, side: THREE.DoubleSide, toneMapped: false,
      });
      const m = new THREE.Mesh(geo, mat);
      m.rotation.y = -0.25;
      g.add(m);
      frames.push(m);
    }
    const scoreTag = label('engagement 0.82 · illustrative', { size: 11, height: 0.13, fg: PALETTE.surface, bg: PALETTE.accent2, border: null, weight: 700 });
    g.add(scoreTag);

    // storage: stays empty
    const store = new THREE.Group();
    const bin = new THREE.Mesh(roundedBox(1.0, 0.5, 0.7, 0.05), paperMat(PALETTE.surface, { transparent: true, opacity: 0.9 }));
    bin.position.y = 0.25; bin.castShadow = bin.receiveShadow = true;
    const hole = new THREE.Mesh(roundedBox(0.84, 0.02, 0.54, 0.02), inkMat('#d9d0c0'));
    hole.position.y = 0.505;
    store.add(bin, hole);
    store.position.set(X1 + 0.65, 0, 0.55);
    g.add(store);
    const counter = textPlane(1.0, 0.42, () => {}, { ppu: 190 });
    counter.position.set(0, 0.25, 0.356);
    store.add(counter);
    let lastCount = -1;
    const drawCounter = (n) => counter.userData.ct.redraw((ctx, w, h) => {
      ctx.fillStyle = PALETTE.muted; ctx.font = font('mono', 11, 700); ctx.textAlign = 'center';
      ctx.fillText('VIDEO STORED', w / 2, 20);
      ctx.fillStyle = PALETTE.accent2; ctx.font = font('display', 36); ctx.fillText('0', w / 2 - 30, 56);
      ctx.fillStyle = PALETTE.ink; ctx.font = font('text', 13, 500); ctx.textAlign = 'left'; ctx.fillText('frames', w / 2 - 12, 52);
      ctx.fillStyle = PALETTE.muted; ctx.font = font('mono', 11, 500); ctx.textAlign = 'center';
      ctx.fillText(n.toLocaleString('en-US') + ' analysed', w / 2, h - 6);
    });
    drawCounter(0);
    const keptTag = label('kept: one score per second', { size: 10.5, height: 0.13, kind: 'text', bg: null, border: null, fg: PALETTE.ink });
    keptTag.position.set(X1 + 0.65, 0.74, 0.55);
    g.add(keptTag);

    return { g, frames, faces, ring, ringInner, scoreTag, store, drawCounter, get last() { return lastCount; }, set last(v) { lastCount = v; }, X0, RING_X, X1, engTag, engSub, camTag, led };
  }

  function makeFrameTextures(k) {
    const W = 264, H = 184;
    const base = canvasTexture(W, H, (ctx, w, h) => {
      const gr = ctx.createLinearGradient(0, 0, 0, h);
      gr.addColorStop(0, '#d9d1c3'); gr.addColorStop(1, '#c4baa9');
      ctx.fillStyle = gr; ctx.fillRect(0, 0, w, h);
      // window light + a desk
      ctx.fillStyle = 'rgba(255,255,255,0.35)'; ctx.fillRect(w * 0.68, 14, w * 0.24, h * 0.42);
      ctx.fillStyle = '#a99d89'; ctx.fillRect(0, h * 0.8, w, h * 0.2);
      // student silhouette
      const cx = w * (0.4 + k * 0.08), cy = h * 0.44;
      ctx.fillStyle = '#6f6556';
      ctx.beginPath(); ctx.ellipse(cx, h * 0.95, 64, 50, 0, Math.PI, 0); ctx.fill();
      ctx.fillStyle = '#8a7d6a';
      ctx.beginPath(); ctx.ellipse(cx, cy, 30, 38, (k - 1) * 0.12, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = '#4a4238';
      ctx.beginPath(); ctx.ellipse(cx, cy - 22, 32, 20, (k - 1) * 0.12, Math.PI, 0); ctx.fill();
      ctx.fillStyle = 'rgba(23,21,15,0.55)'; ctx.font = font('mono', 9, 500); ctx.fillText('CAM 01 · FRAME', 10, 16);
      ctx.fillStyle = PALETTE.accent; ctx.beginPath(); ctx.arc(w - 14, 13, 4, 0, 7); ctx.fill();
    }, { scale: 1.5 });
    const over = canvasTexture(W, H, (ctx, w, h) => {
      const cx = w * (0.4 + k * 0.08), cy = h * 0.44;
      ctx.fillStyle = '#9fb4ff';
      ctx.strokeStyle = 'rgba(159,180,255,0.9)'; ctx.lineWidth = 1;
      const pts = [];
      for (let i = 0; i < 28; i++) { const a = (i / 28) * Math.PI * 2; pts.push([cx + Math.cos(a) * 27, cy + Math.sin(a) * 34]); }
      ctx.beginPath(); pts.forEach(([x, y], i) => (i ? ctx.lineTo(x, y) : ctx.moveTo(x, y))); ctx.closePath(); ctx.stroke();
      for (const [x, y] of [[cx - 11, cy - 6], [cx + 11, cy - 6], [cx, cy + 5], [cx - 8, cy + 17], [cx + 8, cy + 17], [cx, cy + 19]]) { ctx.beginPath(); ctx.arc(x, y, 2.2, 0, 7); ctx.fill(); }
      pts.forEach(([x, y], i) => { if (i % 2 === 0) { ctx.beginPath(); ctx.arc(x, y, 1.6, 0, 7); ctx.fill(); } });
      ctx.strokeStyle = '#9fb4ff'; ctx.lineWidth = 1.5; ctx.strokeRect(cx - 40, cy - 48, 80, 96);
      ctx.fillStyle = '#2B3A67'; ctx.fillRect(cx - 40, cy - 62, 74, 14);
      ctx.fillStyle = '#FAF6EE'; ctx.font = font('mono', 9, 700); ctx.fillText('head pose · blink', cx - 37, cy - 52);
    }, { scale: 1.5 });
    return { base: base.tex, over: over.tex };
  }

  // ======================================================================
  function update(p, dt) {
    time += dt;

    // ---- outgoing message
    const out = seg(p, 0.06, 0.4);
    const mx = lerp(-3.45, 1.55, out);
    msg.g.position.set(mx, MSG_Y + Math.sin(time * 0.9) * 0.01, ROW_Z);
    msg.g.rotation.y = lerp(0.18, -0.12, out);
    const dimMsg = seg(p, 0.5, 0.6);
    msg.g.position.y += dimMsg * 0.25;
    msg.g.scale.setScalar(lerp(1, 0.82, dimMsg));
    let flipped = 0;
    msg.g.updateMatrixWorld();
    const wp = new THREE.Vector3();
    msg.tiles.forEach((t) => {
      t.g.getWorldPosition(wp);
      const f = clamp((wp.x - GATE_X + 0.05) / 0.28);
      t.g.rotation.x = Math.PI * easeOut(f);
      t.g.position.z = 0.035 + Math.sin(Math.PI * f) * 0.12;
      if (f > 0.5) flipped++;
    });
    const msgFade = 1 - 0.7 * dimMsg;
    setOpacity(msg.g, msgFade);

    // ---- model reads, answers
    const reads = bump(p, 0.38, 0.52);
    const mc = model.userData;
    mc.core.material.emissiveIntensity = 0.1 + reads * 0.7 + Math.sin(time * 2) * 0.04;
    mc.core.scale.setScalar(1 + reads * 0.06);
    mc.ring.rotation.z = time * 0.4 * (1 + reads * 3); mc.ring2.rotation.z = -time * 0.3 * (1 + reads * 3);
    modelGlow.material.opacity = reads * 0.35;
    setOpacity(seesTag, seg(p, 0.36, 0.42) * (1 - seg(p, 0.7, 0.76)));

    // ---- reply
    const born = seg(p, 0.48, 0.55, easeOut);
    const back = seg(p, 0.55, 0.74);
    const rx = lerp(1.55, -3.45, back);
    reply.g.position.set(rx, REPLY_Y + Math.sin(time * 0.9 + 1) * 0.01, ROW_Z + 0.05);
    reply.g.rotation.y = lerp(-0.12, 0.18, back);
    reply.g.scale.setScalar(Math.max(0.001, born));
    setOpacity(reply.g, born);
    let restored = -1;
    reply.g.updateMatrixWorld();
    reply.tiles.forEach((t, i) => {
      t.g.getWorldPosition(wp);
      const f = clamp((GATE_X + 0.05 - wp.x) / 0.28); // crossing leftwards restores
      t.g.rotation.x = Math.PI * (1 - easeOut(f));
      t.g.position.z = 0.035 + Math.sin(Math.PI * f) * 0.12;
      if (f > 0 && f < 1) restored = i;
    });

    // ---- ledger
    const rowsShown = clamp(flipped, 0, 3);
    const hot = restored >= 0 ? (restored === 0 ? 0 : 1) : (flipped > 0 && flipped < 3 && out < 1 ? flipped - 1 : -1);
    if (rowsShown !== ledgerState.rows || hot !== ledgerState.hot) { ledgerState.rows = rowsShown; ledgerState.hot = hot; drawLedger(rowsShown, hot); }
    curtain.material.map.offset.y = -time * 0.08;
    const crossing = msg.tiles.some((t) => { t.g.getWorldPosition(wp); return Math.abs(wp.x - GATE_X) < 0.3; }) || restored >= 0;
    curtain.material.opacity = 0.75 + (crossing ? 0.25 : 0) * (0.6 + 0.4 * Math.sin(time * 12));

    // ---- robot: the gate while masking/restoring, the model while it reads, then Engade
    if (p < 0.4 || (p >= 0.54 && p < 0.74)) rig.target.set(GATE_X, p < 0.4 ? MSG_Y : REPLY_Y, ROW_Z);
    else if (p < 0.54) rig.target.set(3.0, 1.3, -0.55);
    else rig.target.set(7.4, 1.25, 0);

    // ---- Engade
    const e = eng;
    e.g.visible = p > 0.7;
    const ep = range(p, 0.72, 1.0);
    const flow = ep * 2.2 + time * 0.06;
    let analysed = 0;
    e.frames.forEach((m, i) => {
      const s = (flow + i / e.frames.length) % 1;
      const x = lerp(e.X0, e.X1, s);
      m.position.set(x, 1.25 + Math.sin(s * Math.PI * 2 + i) * 0.015, 0);
      const pastRing = clamp((x - e.RING_X + 0.1) / 0.25);
      m.material.uniforms.uOver.value = pastRing;
      const dis = clamp((x - (e.RING_X + 0.75)) / (e.X1 - e.RING_X - 0.95));
      m.material.uniforms.uDis.value = dis;
      const inFade = clamp((x - e.X0) / 0.35);
      m.material.uniforms.uOpacity.value = inFade * seg(p, 0.7, 0.78);
      m.scale.setScalar(lerp(0.75, 1, inFade));
      if (pastRing > 0.5 && dis < 0.15) analysed = Math.max(analysed, 1);
    });
    const firstPast = e.frames.map((m) => m.position.x).filter((x) => x > e.RING_X + 0.1 && x < e.RING_X + 0.9).sort((a, b) => a - b)[0];
    // z 0.65 keeps the tag in front of the analyser ring, which spans z ±0.5
    if (firstPast !== undefined) { e.scoreTag.position.set(firstPast, 1.66, 0.65); }
    setOpacity(e.scoreTag, firstPast !== undefined ? seg(p, 0.76, 0.8) : 0);
    const count = Math.floor(flow * 7) + 1240;
    if (count !== e.last) { e.last = count; e.drawCounter(count); }
    e.ringInner.material.opacity = 0.06 + analysed * 0.05 * (0.5 + 0.5 * Math.sin(time * 6));
    e.led.material.emissiveIntensity = 0.8 + 0.6 * Math.sin(time * 4);
    void cBlue; void cOrange; void cTmp;

    rig.update(p, dt);
    camPath(camera, p);
    idleSway(camera, time, 0.03);
  }

  function resize(w, h) { frameCamera(camera, w, h, FRAME); }

  function dispose() {
    rig.dispose();
    disposeObject(scene);
  }

  update(0, 0);
  return { scene, camera, update, resize, dispose, robot: rig };
}
