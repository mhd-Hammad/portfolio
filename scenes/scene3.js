// Scene 3 · Retrieve: RAG
// Teaches: good answers come from real sources. The question searches an
// archive (keyword + vector), candidates slide out, get ranked, and only the
// top three are pinned to the answer as citations [1][2][3].
// progress: 0-0.12 question at the archive, 0.12-0.3 hybrid search lights
// matching documents, 0.28-0.48 candidates slide out to a ranking column,
// 0.48-0.62 they re-order by score, 0.62-0.74 the rest go back,
// 0.66-0.82 top 3 pin to the answer card, 0.72-0.94 the answer writes itself.
import {
  THREE, palette, f, createStage, floorGrid, contactShadow, paperCard, paperMaterial, textLabel,
  roundRect, wrap, ease, range, lerp, smooth, easeOut, rng, makeCamera, fitAspect, disposeObject, setOpacity, inkLine,
  frameCamera,
} from './lib/kit-a.js';
import { createRobot, beats } from '../js/robot.js';

export const meta = { id: 3, title: 'Retrieve', sentence: 'Good AI answers from real sources, and shows them.' };

const FOV = 34;
const V = (x, y, z) => new THREE.Vector3(x, y, z);
const QUESTION = 'Who is Muhammad Hammad, and can he build my AI system?';
// Real sources; scores are illustrative hybrid (keyword + vector) scores.
const DOCS = [
  { title: 'Immigration RAG · README', snip: '~4,900 law clauses · ~5,500 decisions · cites sources', score: 0.92 },
  { title: 'rag-from-scratch · eval', snip: 'section-aware chunks + hybrid search: 93.3% hit rate', score: 0.88 },
  { title: 'sqlite-kb-mcp · PyPI', snip: 'MCP knowledge base server, published package', score: 0.81 },
  { title: 'Bank multi-agent · README', snip: 'LangGraph coordinator · confirm-before-execute', score: 0.66 },
  { title: 'Mazdor · README', snip: 'coding agent: plans, edits, runs code in a sandbox', score: 0.58 },
  { title: 'VoxShield · notes', snip: 'AI-cloned voice detection · ResNet18 · Grad-CAM', score: 0.41 },
  { title: 'Engade · README', snip: 'classroom engagement · MediaPipe · stores no video', score: 0.33 },
  { title: 'Deep learning coursework', snip: 'model internals, training, fine-tuning', score: 0.27 },
];
const ARRIVAL = [3, 0, 5, 1, 7, 2, 4, 6]; // order they come off the shelves
const ANSWER = 'He builds retrieval systems that answer from real sources: a legal RAG over ~10,400 passages [1], a pipeline that reached a 93.3% hit rate [2], and an MCP knowledge base published on PyPI [3].';

export function createScene({ renderer, character }) {
  const { scene } = createStage(renderer, { shadowExtent: 6, keyPos: [2.5, 8, 6] });
  const camera = makeCamera(FOV);
  scene.add(floorGrid({ size: 18, step: 0.5, opacity: 0.07 }));
  const R = rng(11);

  // ---------------- archive: shelving units (instanced) ----------------
  const UNITS = [-2.75, -0.92, 0.92, 2.75].map((x) => ({ x, z: -2.3 + Math.abs(x) * 0.12, ry: -x * 0.07 }));
  const UW = 1.7, UH = 2.85, UD = 0.42, SHELVES = 6, BOARD = 0.03;
  const boardsData = [];
  const spinesData = [];
  const unitObj = UNITS.map((u) => {
    const o = new THREE.Object3D();
    o.position.set(u.x, 0, u.z);
    o.rotation.y = u.ry;
    o.updateMatrixWorld(true);
    return o;
  });
  const shelfGap = (UH - BOARD) / SHELVES;
  unitObj.forEach((o) => {
    const push = (x, y, z, sx, sy, sz) => boardsData.push({ o, p: V(x, y, z), s: V(sx, sy, sz) });
    push(-UW / 2, UH / 2, 0, BOARD, UH, UD);
    push(UW / 2, UH / 2, 0, BOARD, UH, UD);
    push(0, UH / 2, -UD / 2, UW, UH, 0.01); // back panel
    for (let i = 0; i <= SHELVES; i++) push(0, i * shelfGap + BOARD / 2, 0, UW, BOARD, UD);
    for (let i = 0; i < SHELVES; i++) {
      let x = -UW / 2 + BOARD + 0.01;
      const y0 = i * shelfGap + BOARD;
      while (x < UW / 2 - BOARD - 0.06) {
        const w = 0.03 + R() * 0.035;
        const h = shelfGap * (0.62 + R() * 0.26);
        const lean = R() < 0.04 ? (R() - 0.5) * 0.25 : 0;
        spinesData.push({ o, p: V(x + w / 2, y0 + h / 2, 0.02 + R() * 0.03), s: V(w * 0.94, h, UD * (0.7 + R() * 0.2)), lean, tone: R() });
        x += w + (R() < 0.12 ? 0.04 + R() * 0.06 : 0.003);
      }
    }
  });
  const boxGeo = new THREE.BoxGeometry(1, 1, 1);
  const boards = new THREE.InstancedMesh(boxGeo, paperMaterial(palette.paperShade, { roughness: 0.8 }), boardsData.length);
  boards.castShadow = boards.receiveShadow = true;
  const spines = new THREE.InstancedMesh(boxGeo, paperMaterial('#ffffff', { roughness: 0.9 }), spinesData.length);
  spines.castShadow = spines.receiveShadow = true;
  const m4 = new THREE.Matrix4(), mLocal = new THREE.Matrix4(), qId = new THREE.Quaternion(), qTmp = new THREE.Quaternion(), e = new THREE.Euler();
  boardsData.forEach((b, i) => {
    mLocal.compose(b.p, qId, b.s);
    boards.setMatrixAt(i, m4.multiplyMatrices(b.o.matrixWorld, mLocal));
  });
  const tones = [palette.surface, palette.paperShade, palette.paperDeep, palette.surface, palette.paperShade];
  const spineBase = spinesData.map((sp) => {
    const c = new THREE.Color(sp.tone < 0.08 ? palette.muted : tones[Math.floor(sp.tone * 10) % tones.length]);
    return c;
  });
  const spineMatrix = (i, scale = 1) => {
    const sp = spinesData[i];
    e.set(0, 0, sp.lean);
    qTmp.setFromEuler(e);
    mLocal.compose(sp.p, qTmp, sp.s.clone().multiplyScalar(scale));
    return m4.multiplyMatrices(sp.o.matrixWorld, mLocal);
  };
  spinesData.forEach((sp, i) => { spines.setMatrixAt(i, spineMatrix(i)); spines.setColorAt(i, spineBase[i]); });
  scene.add(boards, spines);
  const archLab = textLabel('ARCHIVE · HIS REPOS, PAPERS, PACKAGES AND NOTES', { kind: 'mono', weight: 500, height: 0.085, fill: palette.muted, letterSpacing: 0.04 });
  archLab.position.set(0, UH + 0.5, -2.3);
  scene.add(archLab);

  // pick 8 candidate spines, spread across units and shelves
  const candidateSpine = [];
  const want = [[1, 4], [2, 2], [0, 3], [3, 5], [1, 1], [2, 4], [0, 1], [3, 2]];
  want.forEach(([u, sh]) => {
    const list = spinesData.map((sp, i) => ({ sp, i })).filter(({ sp }) => sp.o === unitObj[u] && Math.abs(sp.p.y - (sh * shelfGap + BOARD + sp.s.y / 2)) < 1e-6);
    candidateSpine.push(list[Math.floor(list.length * (0.3 + R() * 0.4))].i);
  });
  const spineWorld = candidateSpine.map((i) => {
    const sp = spinesData[i];
    return sp.p.clone().applyMatrix4(sp.o.matrixWorld).add(V(0, 0, UD * 0.35));
  });

  // ---------------- character + question ----------------
  // robot thinks about the query, points at the shelves while the search runs, then presents the answer
  const robot = createRobot(character, {
    name: 'scene3',
    beats: beats([0, 'think'], [0.12, 'point'], [0.48, 'think'], [0.66, 'present']),
  });
  // well in front of the left shelf unit so his feet read on open floor, not on the shelf base
  const ROBOT_AT = V(-2.2, 0, 2.0);
  robot.root.position.copy(ROBOT_AT);
  robot.root.rotation.y = 0.45;
  scene.add(robot.root);
  const cs = contactShadow(0.7, 0.4);
  cs.position.set(ROBOT_AT.x, 0.003, ROBOT_AT.z);
  scene.add(cs);
  const qCard = paperCard({
    w: 1.7, h: 0.44, depth: 0.02, radius: 0.05, castShadow: false, pxPerUnit: 560,
    draw: (ctx, W, H, s) => {
      ctx.textBaseline = 'alphabetic';
      ctx.fillStyle = palette.muted;
      ctx.font = f('mono', 0.048 * s, 500);
      ctx.fillText('QUERY', 0.08 * s, 0.1 * s);
      ctx.fillStyle = palette.ink;
      ctx.font = f('text', 0.075 * s, 500);
      wrap(ctx, QUESTION, W - 0.16 * s).forEach((l, i) => ctx.fillText(l, 0.08 * s, 0.22 * s + i * 0.1 * s));
    },
  });
  qCard.position.set(-2.35, 2.35, 1.0);
  qCard.rotation.y = 0.18;
  scene.add(qCard);
  const hybrid = textLabel('HYBRID SEARCH · KEYWORD + VECTOR', { kind: 'mono', weight: 500, height: 0.06, fill: palette.accent2, letterSpacing: 0.04 });
  hybrid.position.set(-2.35, 2.67, 1.0);
  hybrid.rotation.y = 0.18;
  scene.add(hybrid);
  const qOrigin = V(-1.5, 2.35, 1.0);
  const searchLines = spineWorld.map((w) => {
    const l = inkLine([qOrigin, w], { color: palette.accent2, dashed: true, dash: 0.05, gap: 0.04, opacity: 0.6 });
    scene.add(l);
    return l;
  });

  // ---------------- candidate cards ----------------
  const CW = 1.55, CH = 0.27;
  const cards = DOCS.map((d, i) => {
    const state = { rank: 0, top: false };
    const card = paperCard({
      w: CW, h: CH, depth: 0.02, radius: 0.035, castShadow: false, pxPerUnit: 600,
      draw: (ctx, W, H, s) => {
        if (state.top) {
          roundRect(ctx, 2, 2, W - 4, H - 4, 0.035 * s);
          ctx.strokeStyle = palette.accent; ctx.lineWidth = 5; ctx.stroke();
        }
        ctx.textBaseline = 'alphabetic';
        const x0 = 0.2 * s;
        ctx.font = f('mono', 0.055 * s, 500);
        ctx.fillStyle = state.top ? palette.accent : palette.muted;
        ctx.fillText(state.rank ? `#${state.rank}` : '··', 0.06 * s, 0.155 * s);
        ctx.fillStyle = palette.ink;
        ctx.font = f('text', 0.062 * s, 600);
        ctx.fillText(d.title, x0, 0.11 * s);
        ctx.fillStyle = palette.muted;
        ctx.font = f('mono', 0.037 * s, 400);
        ctx.fillText(d.snip, x0, 0.185 * s);
        // score bar
        const bx = x0, by = 0.215 * s, bw = W - x0 - 0.3 * s, bh = 0.016 * s;
        ctx.fillStyle = 'rgba(23,21,15,0.08)';
        roundRect(ctx, bx, by, bw, bh, bh / 2); ctx.fill();
        ctx.fillStyle = state.top ? palette.accent : palette.accent2;
        roundRect(ctx, bx, by, bw * d.score, bh, bh / 2); ctx.fill();
        ctx.font = f('mono', 0.05 * s, 500);
        ctx.fillStyle = state.top ? palette.accent : palette.ink;
        ctx.fillText(d.score.toFixed(2), W - 0.25 * s, 0.235 * s);
      },
    });
    scene.add(card);
    return { card, state, d, i, key: '' };
  });
  const colX = 0.05, colZ = 1.45, colTop = 2.6, step = 0.3;
  const slotPos = (k) => V(colX, colTop - k * step, colZ);
  const columnLab = textLabel('RANKED BY RELEVANCE · ILLUSTRATIVE SCORES', { kind: 'mono', weight: 500, height: 0.055, fill: palette.muted, letterSpacing: 0.04 });
  columnLab.position.set(colX, colTop + 0.24, colZ);
  scene.add(columnLab);

  // ---------------- answer card ----------------
  const AW = 2.0, AH = 2.3;
  const answer = new THREE.Group();
  answer.position.set(2.45, 1.45, 0.75);
  answer.rotation.y = -0.22;
  scene.add(answer);
  let typed = 0;
  const aCard = paperCard({
    w: AW, h: AH, depth: 0.03, radius: 0.06, castShadow: false, pxPerUnit: 560,
    draw: (ctx, W, H, s) => {
      ctx.textBaseline = 'alphabetic';
      ctx.fillStyle = palette.muted;
      ctx.font = f('mono', 0.05 * s, 500);
      ctx.fillText('ANSWER  ·  WITH SOURCES', 0.12 * s, 0.16 * s);
      ctx.fillStyle = 'rgba(23,21,15,0.12)';
      ctx.fillRect(0.12 * s, 0.2 * s, W - 0.24 * s, 2);
      ctx.font = f('display', 0.105 * s);
      const lines = wrap(ctx, ANSWER, W - 0.24 * s);
      let left = typed;
      lines.forEach((line, li) => {
        if (left <= 0) return;
        const seg = line.slice(0, left);
        left -= line.length + 1;
        let x = 0.12 * s;
        const y = 0.36 * s + li * 0.125 * s;
        // colour citation markers orange
        seg.split(/(\[\d\]?)/).forEach((part) => {
          if (!part) return;
          ctx.fillStyle = /^\[/.test(part) ? palette.accent : palette.ink;
          ctx.fillText(part, x, y);
          x += ctx.measureText(part).width;
        });
      });
      if (typed === 0) {
        ctx.fillStyle = 'rgba(23,21,15,0.07)';
        for (let i = 0; i < 4; i++) roundRect(ctx, 0.12 * s, 0.3 * s + i * 0.125 * s, (W - 0.24 * s) * (i === 3 ? 0.5 : 1), 0.06 * s, 0.03 * s), ctx.fill();
      }
      ctx.fillStyle = palette.muted;
      ctx.font = f('mono', 0.045 * s, 500);
      ctx.fillText('SOURCES', 0.12 * s, 1.2 * s);
    },
  });
  answer.add(aCard);
  const aShadow = contactShadow(1.3, 0.22);
  aShadow.scale.set(1, 0.45, 1);
  aShadow.position.set(2.45, 0.003, 0.8);
  scene.add(aShadow);
  // pinned source slots (local positions inside answer card)
  const pinLocal = [0, 1, 2].map((k) => V(0, -0.24 - k * 0.3, 0.03));
  const pinMarks = [0, 1, 2].map((k) => {
    const m = textLabel(`[${k + 1}]`, { kind: 'mono', weight: 500, height: 0.07, fill: palette.accent });
    m.position.set(-AW / 2 + 0.12, pinLocal[k].y, 0.035);
    answer.add(m);
    return m;
  });

  // ---------------- update ----------------
  const qAns = new THREE.Quaternion();
  const tmpV = new THREE.Vector3(), tmpV2 = new THREE.Vector3();
  const faceQ = new THREE.Quaternion().setFromEuler(new THREE.Euler(0, 0, 0));
  const edgeQ = new THREE.Quaternion().setFromEuler(new THREE.Euler(0, Math.PI / 2, 0));
  const cBlue = new THREE.Color(palette.accent2), cOr = new THREE.Color(palette.accent), cTmp = new THREE.Color();
  let t = 0;
  let lastTyped = -1;

  function update(p, dt) {
    t += dt;
    const idle = dt === 0 ? 0 : 1;

    // search: matching spines light ink blue, dashed query lines reach them
    const search = ease(p, 0.12, 0.28);
    const searchFade = 1 - ease(p, 0.36, 0.46);
    searchLines.forEach((l, j) => {
      setOpacity(l, ease(p, 0.12 + j * 0.012, 0.22 + j * 0.012) * searchFade * 0.6);
    });
    setOpacity(hybrid, ease(p, 0.1, 0.18) * (1 - ease(p, 0.5, 0.58)));
    candidateSpine.forEach((si, j) => {
      const lit = ease(p, 0.14 + j * 0.012, 0.24 + j * 0.012);
      cTmp.copy(spineBase[si]).lerp(cBlue, lit);
      spines.setColorAt(si, cTmp);
      // the spine is "pulled out" as its card leaves, and returns for losers
      const out = ease(p, 0.28 + ARRIVAL.indexOf(j) * 0.02, 0.33 + ARRIVAL.indexOf(j) * 0.02);
      const back = j >= 3 ? ease(p, 0.66, 0.74) : 0;
      spines.setMatrixAt(si, spineMatrix(si, out > 0.5 && back < 0.95 ? 0.0001 : 1));
    });
    spines.instanceColor.needsUpdate = true;
    spines.instanceMatrix.needsUpdate = true;

    // ranking order: arrival -> sorted
    const sortK = ease(p, 0.5, 0.62);
    cards.forEach((c, j) => {
      const arr = ARRIVAL.indexOf(j);
      const leave = ease(p, 0.28 + arr * 0.02, 0.42 + arr * 0.02, easeOut);
      const posA = slotPos(arr), posS = slotPos(j);
      const col = tmpV.copy(posA).lerp(posS, sortK);
      // re-sort without collisions: cards moving up pass on the right and in front,
      // cards moving down pass on the left and behind, cards that keep their slot stay put
      const swing = Math.sin(sortK * Math.PI);
      if (arr > j) { col.x += swing * 0.95; col.z += swing * 0.35; }
      else if (arr < j) { col.x -= swing * 0.85; col.z -= swing * 0.3; }
      // from shelf (edge-on, small) to column (facing, full)
      const start = spineWorld[j];
      const pos = tmpV2.copy(start).lerp(col, leave);
      pos.z += Math.sin(leave * Math.PI) * 0.6;
      let scale = lerp(0.22, 1, leave);
      const q = qTmp.copy(edgeQ).slerp(faceQ, smooth(range(leave, 0.1, 0.8)));
      let vis = leave > 0.001;
      // losers return to the shelves
      if (j >= 3) {
        const back = ease(p, 0.62, 0.74);
        pos.lerp(start, back);
        scale = lerp(scale, 0.22, back);
        q.slerp(edgeQ, back);
        if (back > 0.97) vis = false;
        setOpacity(c.card, 1 - ease(p, 0.68, 0.74));
      } else {
        // winners pin into the answer card
        const pin = ease(p, 0.66 + j * 0.035, 0.8 + j * 0.035);
        if (pin > 0) {
          answer.updateMatrixWorld(true);
          const target = pinLocal[j].clone().add(V(0.12, 0, 0.01));
          answer.localToWorld(target);
          answer.getWorldQuaternion(qAns);
          const mid = pos.clone().lerp(target, 0.5).add(V(0, 0.25, 0.4));
          const bez = new THREE.QuadraticBezierCurve3(pos.clone(), mid, target);
          pos.copy(bez.getPoint(pin));
          q.slerp(qAns, pin);
          scale = lerp(1, (AW - 0.34) / CW, pin);
        }
        setOpacity(c.card, 1);
      }
      c.card.visible = vis;
      c.card.position.copy(pos);
      if (idle && leave > 0.99 && p < 0.66) c.card.position.y += Math.sin(t * 1.2 + j) * 0.006;
      c.card.quaternion.copy(q);
      c.card.scale.setScalar(scale);
      // labels: rank after sorting, orange edge for top 3
      const rank = sortK > 0.5 ? j + 1 : 0;
      const top = j < 3 && sortK > 0.8;
      const key = `${rank}|${top}`;
      if (key !== c.key) { c.key = key; c.state.rank = rank; c.state.top = top; c.card.userData.redraw(); }
    });
    setOpacity(columnLab, ease(p, 0.36, 0.44) * (1 - ease(p, 0.66, 0.72)));

    // answer writes itself once sources are pinned
    typed = Math.round(ease(p, 0.72, 0.94, (x) => x) * ANSWER.length);
    if (typed !== lastTyped) { lastTyped = typed; aCard.userData.redraw(); }
    pinMarks.forEach((m, k) => setOpacity(m, ease(p, 0.76 + k * 0.035, 0.82 + k * 0.035)));
    answer.position.y = 1.45 + Math.sin(t * 0.8) * 0.01 * idle;

    // robot: query card -> the shelves being searched -> the ranking column -> the answer
    if (p < 0.12) robot.target.copy(qCard.position);
    else if (p < 0.34) robot.target.copy(spineWorld[ARRIVAL[Math.min(7, Math.floor(range(p, 0.12, 0.34) * 8))]]);
    else if (p < 0.66) robot.target.copy(slotPos(1));
    else robot.target.copy(answer.position);
    // turn side-on to the archive while pointing at it, then back toward the visitor and the answer
    robot.root.rotation.y = lerp(0.45, 1.85, ease(p, 0.1, 0.17) * (1 - ease(p, 0.46, 0.56)));
    robot.update(p, dt);

    // camera: drift from the archive toward the answer
    const k = ease(p, 0, 1);
    const tgt = V(lerp(0.0, 0.35, k), lerp(1.5, 1.4, k), 0);
    camera.position.set(tgt.x + lerp(-0.5, 0.45, k) + Math.sin(t * 0.17) * 0.04 * idle, lerp(2.25, 2.0, k), lerp(9.6, 9.1, k));
    camera.lookAt(tgt);
  }

  function resize(w, h) { frameCamera(camera, w, h, { fov: FOV, zoom: 1.2, pan: 0.12, mZoom: 0.85, mPan: 0.1 }); }
  function dispose() { robot.dispose(); disposeObject(scene); boxGeo.dispose(); }
  update(0, 0);
  return { scene, camera, update, resize, dispose, robot };
}
