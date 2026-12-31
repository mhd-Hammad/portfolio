// Scene 7 · Show every step (tracing and evaluation)
// 0.00-0.30  every earlier step left a glowing thread; Hammad gathers them in his hand
// 0.30-0.62  the threads lay down as spans on a trace timeline (ms, tokens, cost, check)
// 0.62-0.74  one span fails its check and is flagged in red; the rest dims
// 0.74-1.00  the flagged span opens into a detail card that says exactly why, and what happened next
import * as THREE from 'three';
import {
  PALETTE, createStage, paperMat, inkMat, glowMat, lineMat, textPlane, chip, roundedBox, paperCard,
  glowSprite, cameraPath, idleSway, disposeObject, setOpacity, font, rrect,
  clamp, lerp, range, seg, bump, easeOut, backOut, color,
  frameCamera,
} from './lib/kit-b.js';
import { createRobot, beats } from '../js/robot.js';

export const meta = {
  group: 'Trust layer · 3 of 3',
  title: 'Show every step',
  sentence: 'If you can’t see what an AI did, you can’t trust it. Every step is recorded and measured.',
  hood: 'Langfuse traces every LangGraph node in Immigration RAG and Bank multi-agent; Mazdor is traced with Opik. Citation checking flags claims without a supporting passage. Retrieval is measured, not guessed: section-aware chunking with hybrid search reached a 93.3% hit rate in rag-from-scratch. Span timings shown are an illustrative run.',
};

// illustrative run of the Immigration RAG LangGraph (ms)
const SPANS = [
  { name: 'guard_input', start: 0, dur: 46, tok: null, cost: null, ok: true, from: 'ch.05 guard' },
  { name: 'mask_pii', start: 46, dur: 12, tok: null, cost: null, ok: true, from: 'ch.06 mask' },
  { name: 'retrieve_hybrid', start: 58, dur: 184, tok: null, cost: null, ok: true, from: 'ch.03 retrieve' },
  { name: 'rerank', start: 242, dur: 96, tok: null, cost: null, ok: true, from: 'ch.03 rank' },
  { name: 'generate', start: 338, dur: 1120, tok: 2184, cost: 0.0041, ok: true, from: 'ch.04 answer' },
  { name: 'check_citations', start: 1458, dur: 64, tok: 328, cost: 0.0008, ok: false, from: 'ch.03 cite' },
  { name: 'unmask', start: 1522, dur: 4, tok: null, cost: null, ok: true, from: 'ch.06 unmask' },
];
const FLAG = 5;
const PANEL = { x: 0.7, y: 1.95, z: -0.9, w: 6.2, h: 3.4, ppu: 200 };
const COL = { name: 44, t0: 300, t1: 850, ms: 905, tok: 985, cost: 1075, chk: 1160 };
const ROW0 = 236, ROWH = 52, TMAX = 1600;
// robot pulls the threads together (reach), lays them down while thinking, points at the flagged span,
// then explains the detail
const BEATS = beats([0, 'reach'], [0.32, 'think'], [0.62, 'point'], [0.86, 'talk_gesture']);
const EVENTS = [0.66]; // the failing span is flagged
const FRAME = { fov: 34, zoom: 1.0, pan: 0.25, mZoom: 0.85, mPan: 0.18 };

export function createScene({ renderer, canvas, character }) {
  void renderer; void canvas;
  const { scene } = createStage({ shadowSize: 11, target: [-0.5, 0, 0] });
  const camera = new THREE.PerspectiveCamera(34, 16 / 9, 0.1, 100);
  let time = 0;
  const cBlue = color('accent2'), cOrange = color('accent'), cThreat = color('threat'), cMuted = color('muted'), cTmp = new THREE.Color();

  // panel-local px -> world
  const panel = new THREE.Group();
  panel.position.set(PANEL.x, PANEL.y, PANEL.z);
  scene.add(panel);
  const px2local = (x, y) => new THREE.Vector3((x - (PANEL.w * PANEL.ppu) / 2) / PANEL.ppu, ((PANEL.h * PANEL.ppu) / 2 - y) / PANEL.ppu, 0);
  const tx = (ms) => COL.t0 + (ms / TMAX) * (COL.t1 - COL.t0);
  const rowY = (i) => ROW0 + i * ROWH;

  // ---------------- trace panel ----------------
  const panelFace = textPlane(PANEL.w, PANEL.h, (ctx, w, h) => {
    ctx.fillStyle = PALETTE.muted; ctx.font = font('mono', 11, 700);
    ctx.fillText('TRACE  ·  IMMIGRATION-RAG  ·  LANGGRAPH RUN  ·  EXAMPLE', COL.name, 40);
    ctx.textAlign = 'right'; ctx.fillStyle = PALETTE.accent2; ctx.fillText('LANGFUSE', w - 44, 40); ctx.textAlign = 'left';
    ctx.fillStyle = PALETTE.ink; ctx.font = font('display', 40);
    ctx.fillText('One question, seven recorded steps', COL.name, 92);
    ctx.fillStyle = PALETTE.line; ctx.fillRect(COL.name, 150, w - 88, 1);
    // column heads
    ctx.fillStyle = PALETTE.muted; ctx.font = font('mono', 10, 700);
    ctx.fillText('SPAN', COL.name, 186);
    ctx.fillText('MS', COL.ms, 186); ctx.fillText('TOKENS', COL.tok, 186); ctx.fillText('COST', COL.cost, 186); ctx.fillText('CHECK', COL.chk - 6, 186);
    // time axis
    for (let ms = 0; ms <= TMAX; ms += 400) {
      const x = tx(ms);
      ctx.fillStyle = PALETTE.muted; ctx.textAlign = 'center'; ctx.fillText((ms / 1000).toFixed(1) + ' s', x, 186); ctx.textAlign = 'left';
      ctx.fillStyle = '#e6dfd2'; ctx.fillRect(x, 200, 1, ROWH * SPANS.length + 8);
    }
    // row rules
    for (let i = 0; i <= SPANS.length; i++) { ctx.fillStyle = i === 0 ? PALETTE.line : '#eee7db'; ctx.fillRect(COL.name, rowY(i) - ROWH / 2, w - 88, 1); }
  }, { ppu: PANEL.ppu, lit: true });
  const panelCard = paperCard(PANEL.w, PANEL.h, { face: panelFace, depth: 0.05, radius: 0.05 });
  panel.add(panelCard);
  for (const sx of [-1, 1]) {
    const leg = new THREE.Mesh(new THREE.CylinderGeometry(0.02, 0.02, PANEL.y - PANEL.h / 2 + 0.02, 10), inkMat());
    leg.position.set(sx * (PANEL.w / 2 - 0.5), -(PANEL.h / 2) - (PANEL.y - PANEL.h / 2) / 2, -0.03);
    leg.castShadow = true;
    panel.add(leg);
    const foot = new THREE.Mesh(roundedBox(0.5, 0.04, 0.5, 0.02), paperMat(PALETTE.shade));
    foot.position.set(sx * (PANEL.w / 2 - 0.5), -PANEL.y + 0.02, -0.03);
    foot.castShadow = foot.receiveShadow = true;
    panel.add(foot);
  }
  // summary line (appears once the trace is complete)
  const summary = textPlane(4.2, 0.2, (ctx, w, h) => {
    ctx.font = font('mono', 12, 500); ctx.fillStyle = PALETTE.ink; ctx.textBaseline = 'middle';
    const parts = [['1.53 s', PALETTE.ink], ['  ·  2,512 tokens', PALETTE.ink], ['  ·  $0.0049', PALETTE.ink], ['  ·  6 of 7 checks passed', PALETTE.threat]];
    let x = 0; for (const [t, c] of parts) { ctx.fillStyle = c; ctx.fillText(t, x, h / 2); x += ctx.measureText(t).width; }
  }, { ppu: 200 });
  summary.position.copy(px2local(COL.name, 126)).add(new THREE.Vector3(2.1, 0, 0.03));
  panel.add(summary);

  // ---------------- rows: bars + labels ----------------
  const rows = SPANS.map((s, i) => {
    const y = rowY(i);
    const label = textPlane(PANEL.w, ROWH / PANEL.ppu, (ctx, w, h) => {
      ctx.textBaseline = 'middle';
      const m = h / 2;
      ctx.fillStyle = PALETTE.ink; ctx.font = font('mono', 13.5, 500);
      ctx.fillText(s.name, COL.name, m);
      ctx.font = font('mono', 12.5, 500); ctx.fillStyle = PALETTE.ink;
      ctx.fillText(s.dur.toLocaleString('en-US'), COL.ms, m);
      ctx.fillStyle = s.tok ? PALETTE.ink : PALETTE.line;
      ctx.fillText(s.tok ? s.tok.toLocaleString('en-US') : '—', COL.tok, m);
      ctx.fillStyle = s.cost ? PALETTE.ink : PALETTE.line;
      ctx.fillText(s.cost ? '$' + s.cost.toFixed(4) : '—', COL.cost, m);
      // check badge
      const cx = COL.chk + 10;
      ctx.fillStyle = s.ok ? PALETTE.accent2 : PALETTE.threat;
      ctx.beginPath(); ctx.arc(cx, m, 10, 0, 7); ctx.fill();
      ctx.strokeStyle = PALETTE.surface; ctx.lineWidth = 2.2; ctx.lineCap = 'round'; ctx.beginPath();
      if (s.ok) { ctx.moveTo(cx - 4.5, m); ctx.lineTo(cx - 1, m + 3.5); ctx.lineTo(cx + 5, m - 4); }
      else { ctx.moveTo(cx - 4, m - 4); ctx.lineTo(cx + 4, m + 4); ctx.moveTo(cx + 4, m - 4); ctx.lineTo(cx - 4, m + 4); }
      ctx.stroke();
      ctx.fillStyle = s.ok ? PALETTE.accent2 : PALETTE.threat; ctx.font = font('mono', 10, 700);
      ctx.fillText(s.ok ? 'PASS' : 'FAIL', cx + 18, m + 1);
    }, { ppu: PANEL.ppu });
    label.position.copy(px2local(PANEL.w * PANEL.ppu / 2, y)).add(new THREE.Vector3(0, 0, 0.032));
    panel.add(label);
    const x0 = tx(s.start), x1 = Math.max(tx(s.start + s.dur), x0 + 7);
    const bw = (x1 - x0) / PANEL.ppu;
    const mat = new THREE.MeshStandardMaterial({ color: cBlue.clone(), roughness: 0.45, emissive: cBlue.clone(), emissiveIntensity: 0.1 });
    const bar = new THREE.Mesh(roundedBox(bw, 0.13, 0.05, 0.02), mat);
    bar.castShadow = true;
    const pivot = new THREE.Group();
    pivot.position.copy(px2local(x0, y)).add(new THREE.Vector3(0, 0, 0.06));
    bar.position.x = bw / 2;
    pivot.add(bar);
    panel.add(pivot);
    // row highlight (for the flagged row)
    const hl = new THREE.Mesh(new THREE.PlaneGeometry(PANEL.w - 0.36, ROWH / PANEL.ppu - 0.02), new THREE.MeshBasicMaterial({ color: '#FFE1D4', transparent: true, opacity: 0, depthWrite: false }));
    hl.position.copy(px2local(PANEL.w * PANEL.ppu / 2, y)).add(new THREE.Vector3(0, 0, 0.028));
    panel.add(hl);
    return { s, i, label, pivot, bar, mat, hl, startL: px2local(x0, y), endL: px2local(x1, y), bw };
  });

  // flag pin on the failed span
  const flag = new THREE.Group();
  const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.008, 0.008, 0.42, 8), inkMat());
  pole.position.y = 0.21;
  const cloth = new THREE.Mesh(new THREE.PlaneGeometry(0.2, 0.12, 8, 1), glowMat(PALETTE.threat, 0.4, { side: THREE.DoubleSide }));
  cloth.position.set(0.1, 0.36, 0);
  flag.add(pole, cloth);
  panel.add(flag);
  const flagBase = rows[FLAG].endL.clone().add(new THREE.Vector3(0.02, 0.05, 0.08));
  flag.position.copy(flagBase);

  // ---------------- earlier-step markers + threads ----------------
  const rig = createRobot(character, { name: 'scene7', beats: BEATS, events: EVENTS });
  rig.root.position.set(-4.3, 0, 0.9);
  rig.root.rotation.y = 0.9;
  scene.add(rig.root);
  const HAND = new THREE.Vector3(-3.75, 1.2, 1.25);

  const markerPos = [
    [-5.6, 2.2, 2.4], [-6.2, 1.2, 2.0], [-5.2, 0.45, 3.0], [-3.9, 0.35, 3.2], [-2.6, 0.5, 2.8], [-2.0, 2.5, 2.3], [-3.2, 2.85, 1.7],
  ].map((a) => new THREE.Vector3(...a));
  const markers = SPANS.map((s, i) => {
    const g = new THREE.Group();
    g.position.copy(markerPos[i]);
    let m;
    switch (i) {
      case 0: m = new THREE.Mesh(new THREE.CylinderGeometry(0.13, 0.13, 0.03, 6), new THREE.MeshPhysicalMaterial({ color: PALETTE.accent2, roughness: 0.3, clearcoat: 1 })); m.rotation.x = Math.PI / 2; break;
      case 1: m = chip('[NAME]', { fg: PALETTE.surface, bg: PALETTE.accent2, border: null, size: 12, height: 0.12, weight: 700 }); break;
      case 2: m = new THREE.Group(); for (let k = 0; k < 3; k++) { const c = new THREE.Mesh(roundedBox(0.2, 0.26, 0.01, 0.01), paperMat()); c.position.set(k * 0.04, k * 0.02, -k * 0.03); c.castShadow = true; m.add(c); } break;
      case 3: m = new THREE.Group(); for (let k = 0; k < 3; k++) { const b = new THREE.Mesh(roundedBox(0.24 - k * 0.06, 0.04, 0.04, 0.01), inkMat(k ? PALETTE.muted : PALETTE.accent2)); b.position.y = -k * 0.06; m.add(b); } break;
      case 4: m = new THREE.Mesh(new THREE.IcosahedronGeometry(0.13, 4), new THREE.MeshPhysicalMaterial({ color: PALETTE.accent2, roughness: 0.35, clearcoat: 1 })); break;
      case 5: m = chip('[2]', { fg: PALETTE.surface, bg: PALETTE.accent, border: null, size: 13, height: 0.14, weight: 700 }); break;
      default: { m = new THREE.Group(); const r = new THREE.Mesh(new THREE.TorusGeometry(0.05, 0.015, 8, 20), glowMat(PALETTE.accent, 0.3)); const sh = new THREE.Mesh(roundedBox(0.14, 0.03, 0.02, 0.006), glowMat(PALETTE.accent, 0.3)); sh.position.x = 0.11; m.add(r, sh); }
    }
    m.traverse?.((o) => { if (o.isMesh) o.castShadow = true; });
    g.add(m);
    const tag = chip(s.from, { size: 9.5, height: 0.105, bg: PALETTE.surface });
    tag.position.set(0, -0.24, 0);
    g.add(tag);
    scene.add(g);
    return { g, m, tag };
  });

  const TUBE_SEG = 120, RAD_SEG = 6;
  const threads = SPANS.map((s, i) => {
    const M = markerPos[i];
    const side = new THREE.Vector3(0, 1, 0).cross(HAND.clone().sub(M)).normalize();
    const ctrl = [];
    for (let k = 0; k <= 6; k++) {
      const t = k / 6;
      const p = M.clone().lerp(HAND, t);
      p.addScaledVector(side, Math.sin(t * Math.PI * 2 + i) * 0.18 * (1 - t));
      p.y += Math.sin(t * Math.PI) * 0.25;
      ctrl.push(p);
    }
    const curveA = new THREE.CatmullRomCurve3(ctrl);
    // B: hand -> panel row start -> row end (in world space)
    panel.updateMatrixWorld(true);
    const S = rows[i].startL.clone().add(new THREE.Vector3(0, 0, 0.12)).applyMatrix4(panel.matrixWorld);
    const E = rows[i].endL.clone().add(new THREE.Vector3(0, 0, 0.12)).applyMatrix4(panel.matrixWorld);
    const lead = S.clone().add(new THREE.Vector3(-0.6, 0, 0.9));
    const curveB = new THREE.CatmullRomCurve3([HAND.clone(), HAND.clone().lerp(lead, 0.5).add(new THREE.Vector3(0, 0.15, 0.3)), lead, S, S.clone().lerp(E, 0.5), E]);
    const geoA = new THREE.TubeGeometry(curveA, TUBE_SEG, 0.011, RAD_SEG, false);
    const geoB = new THREE.TubeGeometry(curveB, TUBE_SEG, 0.011, RAD_SEG, false);
    geoA.morphAttributes.position = [geoB.attributes.position];
    geoA.morphAttributes.normal = [geoB.attributes.normal];
    geoB.dispose();
    const mat = new THREE.MeshStandardMaterial({ color: cOrange.clone(), emissive: cOrange.clone(), emissiveIntensity: 0.55, roughness: 0.4, transparent: true });
    const mesh = new THREE.Mesh(geoA, mat);
    mesh.morphTargetInfluences = [0];
    mesh.frustumCulled = false;
    scene.add(mesh);
    const head = glowSprite(PALETTE.accent, 0.35, 0);
    scene.add(head);
    return { mesh, mat, curveA, curveB, head, total: geoA.index.count };
  });
  const handGlow = glowSprite(PALETTE.accent, 0.9, 0);
  handGlow.position.copy(HAND);
  scene.add(handGlow);

  // ---------------- detail card ----------------
  const detail = new THREE.Group();
  scene.add(detail);
  const DW = 2.75, DH = 1.86;
  const detailFace = textPlane(DW, DH, (ctx, w, h) => {
    const L = 28;
    ctx.fillStyle = PALETTE.threat; ctx.beginPath(); ctx.arc(L + 6, 34, 6, 0, 7); ctx.fill();
    ctx.fillStyle = PALETTE.ink; ctx.font = font('mono', 16, 700); ctx.fillText('check_citations', L + 20, 40);
    rrect(ctx, L + 200, 22, 72, 24, 12); ctx.fillStyle = PALETTE.threat; ctx.fill();
    ctx.fillStyle = PALETTE.surface; ctx.font = font('mono', 11, 700); ctx.fillText('FAILED', L + 213, 38);
    ctx.fillStyle = PALETTE.muted; ctx.font = font('mono', 10.5, 500); ctx.textAlign = 'right';
    ctx.fillText('SPAN 6 OF 7', w - L, 38); ctx.textAlign = 'left';
    ctx.fillText('64 ms  ·  328 tokens  ·  $0.0008  ·  LLM judge', L, 68);
    ctx.fillStyle = PALETTE.line; ctx.fillRect(L, 84, w - L * 2, 1);
    ctx.fillStyle = PALETTE.muted; ctx.font = font('mono', 10, 700); ctx.fillText('WHY', L, 110);
    ctx.fillStyle = PALETTE.ink; ctx.font = font('display', 27); ctx.fillText('Claim 3 has no supporting passage.', L, 142);
    rrect(ctx, L, 158, w - L * 2, 48, 8); ctx.fillStyle = '#FFF0E9'; ctx.fill();
    ctx.fillStyle = PALETTE.threat; ctx.fillRect(L, 158, 3, 48);
    ctx.fillStyle = '#4a4438'; ctx.font = font('text', 13, 400, 'italic');
    ctx.fillText('“Approval usually takes about six weeks.”', L + 16, 178);
    ctx.fillStyle = PALETTE.muted; ctx.font = font('mono', 10.5, 500);
    ctx.fillText('cited [2] · passage does not state a time frame', L + 16, 196);
    // support score vs threshold
    const bx = L, by = 232, bwid = w - L * 2 - 150;
    ctx.fillStyle = PALETTE.muted; ctx.font = font('mono', 10, 700); ctx.fillText('SUPPORT SCORE', bx, by);
    rrect(ctx, bx, by + 10, bwid, 10, 5); ctx.fillStyle = '#ece5d8'; ctx.fill();
    rrect(ctx, bx, by + 10, bwid * 0.41, 10, 5); ctx.fillStyle = PALETTE.threat; ctx.fill();
    ctx.fillStyle = PALETTE.ink; ctx.fillRect(bx + bwid * 0.7, by + 4, 2, 22);
    ctx.font = font('mono', 11, 700); ctx.fillStyle = PALETTE.threat; ctx.fillText('0.41', bx + bwid + 12, by + 20);
    ctx.fillStyle = PALETTE.muted; ctx.font = font('mono', 10, 500); ctx.fillText('threshold 0.70', bx + bwid + 52, by + 20);
    ctx.fillStyle = PALETTE.line; ctx.fillRect(L, 280, w - L * 2, 1);
    ctx.fillStyle = PALETTE.muted; ctx.font = font('mono', 10, 700); ctx.fillText('THEN', L, 304);
    ctx.fillStyle = PALETTE.ink; ctx.font = font('text', 13.5, 500);
    ctx.fillText('Routed back to generate without the claim.', L, 326);
    ctx.fillStyle = PALETTE.accent2; ctx.font = font('text', 13.5, 600);
    ctx.fillText('Passed on retry (+412 ms). Only checked answers reach the user.', L, 348);
    ctx.fillStyle = PALETTE.muted; ctx.font = font('mono', 9.5, 500);
    ctx.fillText('LANGFUSE · IMMIGRATION RAG     ALSO TRACED: BANK MULTI-AGENT (LANGFUSE) · MAZDOR (OPIK)', L, h - 22);
  }, { ppu: 220, lit: true });
  const detailCard = paperCard(DW, DH, { face: detailFace, depth: 0.04, radius: 0.05 });
  detail.add(detailCard);
  const detailEdge = new THREE.Mesh(roundedBox(0.03, DH - 0.1, 0.045, 0.01), glowMat(PALETTE.threat, 0.4));
  detailEdge.position.set(-DW / 2 + 0.015, 0, 0.005);
  detail.add(detailEdge);
  // leader lines from flagged row to the card corners
  const leaderGeo = new THREE.BufferGeometry();
  leaderGeo.setAttribute('position', new THREE.Float32BufferAttribute(new Float32Array(12), 3));
  const leader = new THREE.LineSegments(leaderGeo, lineMat(PALETTE.threat, 0.0));
  scene.add(leader);

  // ---------------- measured experiment card ----------------
  const evalFace = textPlane(1.5, 0.82, (ctx, w, h) => {
    ctx.fillStyle = PALETTE.muted; ctx.font = font('mono', 9.5, 700); ctx.fillText('MEASURED · RAG-FROM-SCRATCH', 20, 28);
    ctx.fillStyle = PALETTE.accent2; ctx.font = font('display', 58); ctx.fillText('93.3%', 18, 92);
    ctx.fillStyle = PALETTE.ink; ctx.font = font('text', 12, 500);
    ctx.fillText('retrieval hit rate', 20, 116);
    ctx.fillStyle = PALETTE.muted; ctx.font = font('text', 11, 400);
    ctx.fillText('section-aware chunking + hybrid search', 20, 136);
    ctx.fillText('compared against semantic-only and BM25', 20, 152);
    void h;
  }, { ppu: 220, lit: true });
  const evalCard = paperCard(1.5, 0.82, { face: evalFace, depth: 0.03 });
  scene.add(evalCard);

  // ---------------- camera ----------------
  const camPath = cameraPath([
    { p: 0.0, pos: [-3.2, 2.2, 7.4], look: [-4.2, 1.35, 1.4] },
    { p: 0.28, pos: [-2.9, 2.4, 8.4], look: [-3.3, 1.4, 0.8] },
    { p: 0.5, pos: [-1.0, 2.5, 9.6], look: [-0.9, 1.6, -0.4] },
    { p: 0.62, pos: [-0.4, 2.4, 9.6], look: [-0.9, 1.7, -0.6] },
    { p: 0.74, pos: [0.1, 2.2, 8.9], look: [-0.6, 1.6, -0.5] },
    { p: 0.9, pos: [0.7, 2.1, 9.0], look: [0.35, 1.55, -0.1] },
    { p: 1.0, pos: [0.8, 2.05, 8.7], look: [0.45, 1.5, 0.0] },
  ]);

  // ======================================================================
  const tmp = new THREE.Vector3();
  let lastFlag = null;
  function update(p, dt) {
    time += dt;

    // markers bob and fade once their thread has landed
    markers.forEach((mk, i) => {
      mk.g.position.copy(markerPos[i]); mk.g.position.y += Math.sin(time * 1.1 + i * 1.7) * 0.03;
      mk.m.rotation.y = Math.sin(time * 0.6 + i) * 0.4;
      setOpacity(mk.g, seg(p, 0.0, 0.05) * (1 - seg(p, 0.36 + i * 0.015, 0.46 + i * 0.015)));
    });

    // threads
    let gathered = 0;
    threads.forEach((th, i) => {
      const draw = seg(p, 0.03 + i * 0.025, 0.2 + i * 0.025, easeOut);
      const morph = seg(p, 0.3 + i * 0.02, 0.46 + i * 0.02);
      const fade = seg(p, 0.5 + i * 0.012, 0.6 + i * 0.012);
      const segCount = Math.floor(draw * TUBE_SEG);
      th.mesh.geometry.setDrawRange(0, segCount * RAD_SEG * 6);
      th.mesh.morphTargetInfluences[0] = morph;
      th.mat.opacity = 1 - fade;
      th.mesh.visible = segCount > 0 && fade < 1;
      th.mat.emissiveIntensity = 0.45 + 0.2 * Math.sin(time * 4 + i);
      th.mat.color.copy(cOrange).lerp(cBlue, morph * 0.0 + fade * 0.6);
      // glowing head travels along while drawing, then along the lay-down path
      const u = clamp(draw);
      if (morph <= 0) th.head.position.copy(th.curveA.getPointAt(u));
      else th.head.position.copy(th.curveA.getPointAt(1).lerp(th.curveB.getPointAt(1), 0)).lerpVectors(th.curveA.getPointAt(1), th.curveB.getPointAt(1), morph);
      th.head.material.opacity = (draw > 0 && draw < 1 ? 0.8 : morph > 0 && morph < 1 ? 0.8 : 0) * (1 - fade);
      if (draw >= 1) gathered++;
    });
    handGlow.material.opacity = 0.55 * (gathered / threads.length) * (1 - seg(p, 0.32, 0.45)) + bump(p, 0.03, 0.3) * 0.2;
    handGlow.scale.setScalar(0.6 + 0.4 * gathered / threads.length + Math.sin(time * 5) * 0.04);

    // bars grow in where the threads landed
    const flagT = seg(p, 0.64, 0.7);
    rows.forEach((r, i) => {
      const grow = seg(p, 0.44 + i * 0.02, 0.54 + i * 0.02, easeOut);
      r.pivot.scale.set(Math.max(0.001, grow), grow > 0 ? 1 : 0.001, 1);
      r.pivot.visible = grow > 0.001;
      setOpacity(r.label, seg(p, 0.5 + i * 0.015, 0.58 + i * 0.015) * (i === FLAG ? 1 : lerp(1, 0.45, flagT * (1 - seg(p, 0.95, 1)))));
      if (i === FLAG) {
        r.mat.color.copy(cMuted).lerp(cThreat, flagT);
        r.mat.emissive.copy(r.mat.color);
        r.mat.emissiveIntensity = 0.1 + flagT * (0.35 + 0.15 * Math.sin(time * 5));
        r.hl.material.opacity = flagT * 0.9;
      } else {
        r.mat.color.copy(cBlue).lerp(cTmp.set('#aab3cf'), flagT * 0.6);
        r.mat.emissive.copy(r.mat.color);
      }
    });
    setOpacity(summary, seg(p, 0.6, 0.66));

    // flag pops
    const pop = backOut(range(p, 0.66, 0.72));
    flag.scale.setScalar(Math.max(0.001, pop));
    flag.visible = pop > 0.01;
    cloth.rotation.y = Math.sin(time * 3) * 0.25;

    // detail card expands out of the flagged row
    const open = seg(p, 0.72, 0.88);
    panel.position.x = PANEL.x - 1.1 * open; // slide the timeline aside so the flagged span stays visible
    panel.updateMatrixWorld();
    const from = rows[FLAG].endL.clone().applyMatrix4(panel.matrixWorld);
    const to = new THREE.Vector3(2.35, 1.4, 0.9);
    detail.position.lerpVectors(from, to, open);
    detail.position.y += Math.sin(time * 0.9) * 0.008 * open;
    detail.scale.setScalar(Math.max(0.001, lerp(0.08, 0.92, open)));
    detail.rotation.set(lerp(0.3, -0.04, open), lerp(0.4, -0.16, open), 0);
    setOpacity(detail, seg(p, 0.72, 0.78));
    // leaders
    detail.updateMatrixWorld();
    const pa = leaderGeo.attributes.position;
    const rs = rows[FLAG].startL.clone().add(new THREE.Vector3(0, 0, 0.1)).applyMatrix4(panel.matrixWorld);
    const re = rows[FLAG].endL.clone().add(new THREE.Vector3(0.05, 0, 0.1)).applyMatrix4(panel.matrixWorld);
    const c1 = tmp.set(-DW / 2, DH / 2, 0.03).applyMatrix4(detail.matrixWorld).clone();
    const c2 = new THREE.Vector3(-DW / 2, -DH / 2, 0.03).applyMatrix4(detail.matrixWorld);
    pa.setXYZ(0, rs.x, rs.y, rs.z); pa.setXYZ(1, c1.x, c1.y, c1.z);
    pa.setXYZ(2, re.x, re.y, re.z); pa.setXYZ(3, c2.x, c2.y, c2.z);
    pa.needsUpdate = true;
    leader.material.opacity = 0.7 * seg(p, 0.76, 0.84);
    leader.visible = p > 0.74;

    // measured experiment card
    const ev = seg(p, 0.86, 0.96);
    evalCard.position.set(lerp(4.6, 3.55, ev), 0.85 + Math.sin(time * 0.8 + 2) * 0.01, 0.75);
    evalCard.rotation.set(-0.05, -0.35, 0);
    setOpacity(evalCard, ev);

    // robot: the gathering threads in its hand, the timeline, the flagged span, the detail card
    if (p < 0.32) rig.target.copy(markers[Math.min(markers.length - 1, Math.floor(range(p, 0.02, 0.3) * markers.length))].g.position);
    else if (p < 0.62) rig.target.copy(rows[Math.min(rows.length - 1, Math.floor(range(p, 0.42, 0.6) * rows.length))].endL).applyMatrix4(panel.matrixWorld);
    else if (p < 0.74) rig.target.copy(flag.position).applyMatrix4(panel.matrixWorld);
    else rig.target.copy(detail.position);
    rig.root.rotation.y = lerp(0.9, 0.35, seg(p, 0.3, 0.55));
    void lastFlag;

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
