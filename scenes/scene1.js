// Scene 1 · Read: tokens and attention
// Teaches: text is split into tokens; attention decides which tokens matter
// for each other ("he" looks back at "Muhammad Hammad").
// progress: 0-0.12 sentence, 0.12-0.28 it splits into token tiles,
// 0.28-0.46 tiles float into an arch around him, 0.46-0.72 attention from "he",
// 0.74-1 attention from "build".
import {
  THREE, palette, f, createStage, floorGrid, contactShadow, paperCard, canvasPlane, textLabel,
  roundRect, measure, ease, range, lerp, bump, easeOut, smooth, makeCamera, fitAspect, disposeObject, growTube, setOpacity,
  frameCamera,
} from './lib/kit-a.js';
import { createRobot, beats } from '../js/robot.js';

export const meta = { id: 1, title: 'Read', sentence: 'AI reads text in pieces and decides which pieces matter.' };

const FOV = 34;
// [display text, has leading space]
const TOKENS = [
  ['Who', 0], ['is', 1], ['Muh', 1], ['ammad', 0], ['Ham', 1], ['mad', 0], [',', 0], ['and', 1],
  ['can', 1], ['he', 1], ['build', 1], ['my', 1], ['AI', 1], ['system', 1], ['?', 0],
];
// Illustrative attention weights (row = query token index).
const ATTN = {
  9: { 2: 0.22, 3: 0.17, 4: 0.21, 5: 0.16, 0: 0.06, 8: 0.05, 10: 0.04, 1: 0.03, 13: 0.02 },
  10: { 13: 0.27, 12: 0.22, 11: 0.12, 8: 0.14, 9: 0.09, 14: 0.04, 0: 0.03, 7: 0.03 },
};
const PHASES = [
  { q: 9, a: 0.46, b: 0.72, note: '“he” looks back at “Muhammad Hammad”' },
  { q: 10, a: 0.74, b: 1.0, note: '“build” looks at “my AI system”' },
];

const TILE_H = 0.2;
const FONT_PX = 0.105; // world units

export function createScene({ renderer, character }) {
  const { scene } = createStage(renderer, { shadowExtent: 4, keyPos: [2.5, 7.5, 5.5] });
  const camera = makeCamera(FOV);
  scene.add(floorGrid({ size: 14, step: 0.5, opacity: 0.08 }));

  // robot reads the question: listens, explains, then points at the token that is attending
  const robot = createRobot(character, {
    name: 'scene1',
    beats: beats([0, 'idle'], [0.3, 'talk_gesture'], [0.7, 'point']),
  });
  scene.add(robot.root);
  const cs = contactShadow(0.7, 0.4);
  scene.add(cs);

  // ---- token tiles ----
  const monoFont = (s) => f('mono', FONT_PX * s, 500);
  const tiles = TOKENS.map(([txt, sp], i) => {
    const tw = measure(txt, f('mono', FONT_PX * 1000, 500)) / 1000;
    const w = Math.max(0.2, tw + (sp ? 0.1 : 0) + 0.1);
    const state = { active: 0, weight: 0, border: 0 };
    const g = new THREE.Group();
    const card = paperCard({ w, h: TILE_H, depth: 0.03, radius: 0.045, castShadow: false });
    g.add(card);
    const face = canvasPlane(w, TILE_H, (ctx, W, H, s) => {
      const on = state.active;
      if (on) { // active (query) tile is filled orange
        roundRect(ctx, 0, 0, W, H, 0.045 * s);
        ctx.fillStyle = palette.accent;
        ctx.fill();
      } else if (state.border > 0) {
        roundRect(ctx, 1.5, 1.5, W - 3, H - 3, 0.045 * s);
        ctx.strokeStyle = state.weight > 0.1 ? palette.accent : `rgba(23,21,15,${0.25 * state.border})`;
        ctx.lineWidth = state.weight > 0.1 ? 4 : 2;
        ctx.stroke();
      }
      ctx.font = monoFont(s);
      ctx.textBaseline = 'middle';
      let x = 0.05 * s;
      if (sp) { // leading-space marker, as tokenizers keep it
        ctx.fillStyle = on ? 'rgba(250,246,238,0.7)' : `rgba(123,115,102,${state.border})`;
        ctx.fillText('·', x, H * 0.52);
        x += 0.1 * s - 0.02 * s;
      }
      ctx.fillStyle = on ? palette.surface : palette.ink;
      ctx.fillText(txt, x + (sp ? 0 : 0), H * 0.53);
    }, { pxPerUnit: 700 });
    face.position.z = 0.017;
    g.add(face);
    const idx = textLabel(`t${i}`, { kind: 'mono', height: 0.055, fill: palette.muted });
    idx.position.set(0, -TILE_H / 2 - 0.05, 0.01);
    g.add(idx);
    scene.add(g);
    return { g, card, face, idx, w, state, sp, key: '' };
  });

  // Layout A: one line of text (no gaps) / B: split with gaps / C: arch around him
  const lineY = 2.32, lineZ = 0.75;
  function rowPositions(gap) {
    const total = tiles.reduce((a, t) => a + t.w, 0) + gap * (tiles.length - 1);
    let x = -total / 2;
    return tiles.map((t) => { const c = x + t.w / 2; x += t.w + gap; return new THREE.Vector3(c, lineY, lineZ); });
  }
  const rowA = rowPositions(-0.1); // overlap the padding so it reads as one sentence
  const rowB = rowPositions(0.07);
  // Arch: half-ellipse over his head, tiles spaced by true arc length.
  const RX = 2.55, RY = 1.85, cy = 0.95, ARCH_C = new THREE.Vector3(0, cy, 0.35);
  const arch = (() => {
    const a0 = Math.PI * 0.95, a1 = Math.PI * 0.05, S = 600;
    const pts = [], cum = [0];
    for (let i = 0; i <= S; i++) {
      const a = lerp(a0, a1, i / S);
      pts.push([a, Math.cos(a) * RX, cy + Math.sin(a) * RY]);
      if (i) cum.push(cum[i - 1] + Math.hypot(pts[i][1] - pts[i - 1][1], pts[i][2] - pts[i - 1][2]));
    }
    const L = cum[S];
    const sumW = tiles.reduce((a, t) => a + t.w, 0);
    const gap = Math.min(0.12, (L - sumW) / (tiles.length - 1));
    let s0 = (L - (sumW + gap * (tiles.length - 1))) / 2;
    return tiles.map((t) => {
      const target = s0 + t.w / 2; s0 += t.w + gap;
      let j = cum.findIndex((c) => c >= target); if (j < 1) j = 1;
      const [a, x, y] = pts[j];
      const tang = Math.atan2(Math.cos(a) * RY, -Math.sin(a) * RX); // slope of the curve
      return { pos: new THREE.Vector3(x, y, 0.35 + Math.sin(a) * 0.2), rot: (tang - (tang > Math.PI / 2 ? Math.PI : tang < -Math.PI / 2 ? -Math.PI : 0)) * 0.55 };
    });
  })();

  // ---- attention arcs (one set per phase) ----
  const arcGroups = PHASES.map((ph) => {
    const grp = new THREE.Group();
    scene.add(grp);
    const qa = arch[ph.q].pos;
    const arcs = Object.entries(ATTN[ph.q]).map(([k, w]) => {
      const b = arch[k].pos;
      // start/end at the outer edge of each tile so arcs never cover the text
      const edge = (v) => v.clone().add(v.clone().sub(ARCH_C).setZ(0).normalize().multiplyScalar(TILE_H * 0.55)).add(new THREE.Vector3(0, 0, 0.02));
      const from = edge(qa);
      const to = edge(b);
      const d = from.distanceTo(to);
      const mid = from.clone().add(to).multiplyScalar(0.5);
      // arcs bow outward, above the arch, and toward the camera
      const out = mid.clone().sub(ARCH_C).setZ(0).normalize();
      mid.addScaledVector(out, 0.25 + d * 0.32);
      mid.z += 0.35 + d * 0.1;
      const curve = new THREE.QuadraticBezierCurve3(from, mid, to);
      const tube = growTube(curve, { radius: 0.004 + w * 0.045, color: palette.accent, opacity: Math.min(1, 0.35 + w * 3.2), segments: 72 });
      grp.add(tube);
      let label = null;
      if (w >= 0.14) {
        label = textLabel(w.toFixed(2), { kind: 'mono', weight: 500, height: 0.065, fill: palette.accent });
        label.position.copy(curve.getPoint(0.5)).add(new THREE.Vector3(0, 0.06, 0.02));
        grp.add(label);
      }
      return { tube, label, w: Number(w), k: Number(k), d };
    });
    const note = textLabel(ph.note, { kind: 'display', height: 0.19, fill: palette.ink, style: 'italic', align: 'left' });
    note.position.set(-3.05, 0.55, 0.9);
    scene.add(note);
    return { grp, arcs, note };
  });
  const legend = textLabel('ATTENTION WEIGHTS · ILLUSTRATIVE', { kind: 'mono', weight: 500, height: 0.055, fill: palette.muted, letterSpacing: 0.04, align: 'left' });
  legend.position.set(-3.02, 0.75, 0.9);
  scene.add(legend);
  const legendRead = textLabel('15 tokens · read in one pass', { kind: 'mono', weight: 500, height: 0.07, fill: palette.muted });
  legendRead.position.set(0, 2.02, lineZ);
  scene.add(legendRead);

  const tmp = new THREE.Vector3();
  let t = 0;
  function update(p, dt) {
    t += dt;

    const split = ease(p, 0.12, 0.28);
    const fly = range(p, 0.28, 0.46);
    // which phase of attention
    const phase = p < 0.73 ? 0 : 1;
    const ph = PHASES[phase];
    const on = phase === 0 ? ease(p, 0.44, 0.48) * (1 - ease(p, 0.7, 0.73)) : ease(p, 0.75, 0.79);
    const grow = phase === 0 ? ease(p, 0.46, 0.58) : ease(p, 0.77, 0.88);
    const weights = ATTN[ph.q];

    tiles.forEach((tile, i) => {
      // position: row A -> row B -> arch (staggered, eased)
      const stagger = i / tiles.length;
      const k = smooth(clamp((fly - stagger * 0.45) / 0.55));
      tmp.copy(rowA[i]).lerp(rowB[i], split);
      const a = arch[i];
      const lifted = tmp.clone().lerp(a.pos, k);
      lifted.z += Math.sin(k * Math.PI) * 0.5; // swing toward camera on the way
      const idle = dt === 0 ? 0 : 1;
      lifted.y += Math.sin(t * 1.1 + i * 0.7) * 0.012 * k * idle;
      tile.g.position.copy(lifted);
      tile.g.rotation.z = a.rot * k;
      tile.g.rotation.y = Math.sin(t * 0.6 + i) * 0.05 * k * idle;
      // look
      const isQ = i === ph.q && on > 0.5 ? 1 : 0;
      const w = (weights[i] || 0) * on;
      const border = split;
      const key = `${isQ}|${w > 0.1 ? 1 : 0}|${Math.round(border * 8)}`;
      if (key !== tile.key) {
        tile.key = key;
        tile.state.active = isQ; tile.state.weight = w; tile.state.border = border;
        tile.face.userData.redraw();
      }
      setOpacity(tile.card, lerp(0.0, 1, split));
      tile.card.visible = split > 0.02;
      const dim = on > 0 && !isQ && !(weights[i] > 0.1) ? lerp(1, 0.45, on) : 1;
      tile.face.material.opacity = dim;
      tile.g.scale.setScalar(1 + (isQ ? 0.12 : (weights[i] || 0) * 0.9) * on);
      setOpacity(tile.idx, split * (1 - on * 0.6));
    });

    arcGroups.forEach((ag, gi) => {
      const active = gi === phase;
      ag.grp.visible = active && grow > 0.001;
      ag.arcs.forEach((a, j) => {
        a.tube.userData.setT(active ? clamp((grow - j * 0.04) / 0.7) : 0);
        if (a.label) setOpacity(a.label, active ? range(grow, 0.7, 1) : 0);
      });
      setOpacity(ag.note, active ? on : 0);
    });
    setOpacity(legend, Math.max(PHASES.length ? on : 0, 0) * 0.9);
    setOpacity(legendRead, bump(p, 0.12, 0.34));

    // robot looks at the sentence, then at the token doing the attending
    if (p < 0.44) robot.target.set(0, lineY, lineZ);
    else tiles[ph.q].g.getWorldPosition(robot.target);
    robot.update(p, dt);

    // camera: start close on the sentence, pull back to reveal the arch
    const back = ease(p, 0.2, 0.5);
    camera.position.set(Math.sin(t * 0.2) * 0.06, lerp(2.05, 1.85, back), lerp(7.0, 7.6, back));
    camera.lookAt(0, lerp(1.85, 1.55, back), 0.3);
  }
  const clamp = (x) => Math.min(1, Math.max(0, x));

  function resize(w, h) { frameCamera(camera, w, h, { fov: FOV, zoom: 1.25 }); }
  function dispose() { robot.dispose(); disposeObject(scene); }
  update(0, 0);
  return { scene, camera, update, resize, dispose, robot };
}
