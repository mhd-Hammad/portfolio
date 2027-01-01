// Scene 2 · Understand: latent space
// Teaches: meaning becomes position. Scattered points sort into clusters by
// meaning; each cluster is one of his project areas. The question is embedded
// too, and its nearest neighbours are the projects that answer it.
// progress: 0-0.12 scattered, 0.12-0.55 points sort into clusters,
// 0.45-0.62 clusters + project cards appear, 0.62-0.76 the question lands,
// 0.76-0.9 nearest-neighbour links light up.
import {
  THREE, palette, f, createStage, floorGrid, contactShadow, paperCard, textLabel, roundRect,
  ease, range, lerp, smooth, easeOut, rng, makeCamera, fitAspect, disposeObject, setOpacity, inkLine, growTube,
  frameCamera,
} from './lib/kit-a.js';
import { createRobot, beats } from '../js/robot.js';

export const meta = { id: 2, title: 'Understand', sentence: 'Meaning becomes position: similar ideas end up close together.' };

const FOV = 34;
const V = (x, y, z) => new THREE.Vector3(x, y, z);
const CLUSTERS = [
  { name: 'AGENTS', c: V(-0.75, 2.0, -0.2), n: 110, card: V(-2.05, 3.05, 0.2) },
  { name: 'RETRIEVAL', c: V(1.05, 2.05, -0.95), n: 100, card: V(2.2, 3.15, -0.6) },
  { name: 'TOOLS & BACKEND', c: V(2.45, 0.95, -0.15), n: 75, card: V(3.0, 0.42, 1.0) },
  { name: 'VISION & AUDIO', c: V(0.25, 0.8, 0.25), n: 85, card: V(-0.95, 0.42, 1.25) },
];
const PROJECTS = [
  { k: 0, title: 'Mazdor', sub: 'coding agent · plans, edits, runs in a sandbox', off: V(-0.3, -0.1, 0.15) },
  { k: 0, title: 'Bank multi-agent', sub: 'LangGraph coordinator · MCP servers', off: V(0.3, 0.08, -0.1) },
  { k: 1, title: 'Immigration RAG', sub: '~4,900 law clauses · ~5,500 decisions', off: V(-0.3, 0.04, 0.15) },
  { k: 1, title: 'rag-from-scratch', sub: 'hybrid search · 93.3% hit rate', off: V(0.32, -0.08, -0.1) },
  { k: 2, title: 'MCP knowledge base', sub: 'on PyPI · sqlite-kb-mcp', off: V(-0.25, 0.1, 0.1) },
  { k: 2, title: 'Shipment API', sub: 'JWT login · argon2 · per-seller access', off: V(0.28, -0.12, -0.1) },
  { k: 3, title: 'VoxShield', sub: 'cloned-voice detection · ResNet18 · Grad-CAM', off: V(-0.3, 0, 0.1) },
  { k: 3, title: 'Engade', sub: 'classroom engagement · MediaPipe', off: V(0.3, 0.05, -0.1) },
];
const QUERY_POS = V(0.1, 2.1, -0.5);
const NEAREST = [1, 2, 0]; // Bank multi-agent, Immigration RAG, Mazdor
const VOL = { c: V(0.85, 1.45, -0.35), s: V(5.0, 2.6, 2.4) };

export function createScene({ renderer, character }) {
  const { scene } = createStage(renderer, { shadowExtent: 6, keyPos: [3, 8, 6] });
  const camera = makeCamera(FOV);
  scene.add(floorGrid({ size: 16, step: 0.5, opacity: 0.08 }));

  // robot sorts the points by meaning (reach), sends the question in (point), then presents the matches
  const robot = createRobot(character, {
    name: 'scene2',
    beats: beats([0, 'idle'], [0.12, 'reach'], [0.58, 'point'], [0.84, 'present']),
  });
  // stands at the front-left corner of the space so the reach goes into the edge of the cloud
  const ROBOT_AT = V(-1.25, 0, 1.0);
  robot.root.position.copy(ROBOT_AT);
  robot.root.rotation.y = 1.2;
  scene.add(robot.root);
  const cs = contactShadow(0.7, 0.4);
  cs.position.set(ROBOT_AT.x, 0.003, ROBOT_AT.z);
  scene.add(cs);

  // ---- the space itself: a faint ink frame with ticks ----
  const frame = new THREE.LineSegments(
    new THREE.EdgesGeometry(new THREE.BoxGeometry(VOL.s.x, VOL.s.y, VOL.s.z)),
    new THREE.LineBasicMaterial({ color: palette.ink, transparent: true, opacity: 0.14, toneMapped: false })
  );
  frame.position.copy(VOL.c);
  scene.add(frame);
  const axisLab = textLabel('EMBEDDING SPACE · PROJECTED TO 3D', { kind: 'mono', weight: 500, height: 0.06, fill: palette.muted, letterSpacing: 0.04, align: 'left' });
  axisLab.position.set(VOL.c.x - VOL.s.x / 2, VOL.c.y + VOL.s.y / 2 + 0.1, VOL.c.z + VOL.s.z / 2);
  scene.add(axisLab);

  // ---- points (instanced) ----
  const R = rng(7);
  const gauss = () => { let u = 0; for (let i = 0; i < 4; i++) u += R(); return (u - 2) / 1.1; };
  const pts = [];
  CLUSTERS.forEach((cl, k) => {
    for (let i = 0; i < cl.n; i++) pts.push({ k, end: cl.c.clone().add(V(gauss() * 0.32, gauss() * 0.22, gauss() * 0.28)) });
  });
  for (let i = 0; i < 24; i++) pts.push({ k: -1, end: VOL.c.clone().add(V((R() - 0.5) * VOL.s.x * 0.8, (R() - 0.5) * VOL.s.y * 0.8, (R() - 0.5) * VOL.s.z * 0.8)) });
  pts.forEach((p) => {
    p.start = VOL.c.clone().add(V((R() - 0.5) * VOL.s.x * 0.95, (R() - 0.5) * VOL.s.y * 0.95, (R() - 0.5) * VOL.s.z * 0.95));
    p.delay = R() * 0.35;
    p.phase = R() * Math.PI * 2;
    p.size = 0.7 + R() * 0.6;
  });
  const N = pts.length;
  const dots = new THREE.InstancedMesh(
    new THREE.IcosahedronGeometry(0.03, 1),
    new THREE.MeshStandardMaterial({ roughness: 0.55, metalness: 0 }),
    N
  );
  scene.add(dots);
  const cMuted = new THREE.Color(palette.muted), cBlue = new THREE.Color(palette.accent2), cTmp = new THREE.Color();
  for (let i = 0; i < N; i++) dots.setColorAt(i, cMuted);

  // ---- cluster rings ----
  const halos = CLUSTERS.map((cl) => {
    const ring = new THREE.Mesh(new THREE.RingGeometry(0.64, 0.652, 96), new THREE.MeshBasicMaterial({ color: palette.accent2, transparent: true, opacity: 0.28, toneMapped: false, depthWrite: false }));
    ring.position.copy(cl.c);
    scene.add(ring);
    return ring;
  });

  // ---- project nodes (paper beads inside the clusters) ----
  const projects = PROJECTS.map((pr, i) => {
    const pos = CLUSTERS[pr.k].c.clone().add(pr.off);
    const node = new THREE.Mesh(new THREE.SphereGeometry(0.062, 32, 16), new THREE.MeshStandardMaterial({ color: palette.surface, roughness: 0.5 }));
    node.position.copy(pos);
    node.castShadow = true;
    scene.add(node);
    return { node, pos, i, k: pr.k };
  });

  // ---- one card per cluster, listing its projects ----
  const hot = new Set();
  const cards = CLUSTERS.map((cl, k) => {
    const list = PROJECTS.map((pr, i) => ({ ...pr, i })).filter((pr) => pr.k === k);
    const CW = 1.9, CH = 0.26 + list.length * 0.24;
    const card = paperCard({
      w: CW, h: CH, depth: 0.02, radius: 0.05, pxPerUnit: 560, castShadow: false,
      draw: (ctx, W, H, s) => {
        ctx.textBaseline = 'alphabetic';
        // header strip in ink blue, then one row per project
        roundRect(ctx, 0, 0, W, 0.17 * s, 0.05 * s);
        ctx.fillStyle = palette.accent2; ctx.fill();
        ctx.fillRect(0, 0.1 * s, W, 0.07 * s);
        ctx.fillStyle = palette.surface;
        ctx.font = f('mono', 0.062 * s, 500);
        ctx.letterSpacing = `${0.005 * s}px`;
        ctx.fillText(cl.name, 0.1 * s, 0.11 * s);
        ctx.letterSpacing = '0px';
        list.forEach((pr, j) => {
          const y = 0.37 * s + j * 0.24 * s;
          const on = hot.has(pr.i);
          ctx.fillStyle = on ? palette.accent : palette.ink;
          ctx.beginPath(); ctx.arc(0.12 * s, y - 0.04 * s, 0.026 * s, 0, Math.PI * 2); ctx.fill();
          ctx.font = f('display', 0.14 * s);
          ctx.fillText(pr.title, 0.19 * s, y);
          ctx.fillStyle = on ? palette.accent : palette.muted;
          ctx.font = f('mono', 0.046 * s, 500);
          ctx.fillText(pr.sub, 0.19 * s, y + 0.075 * s);
        });
      },
    });
    card.position.copy(cl.card);
    scene.add(card);
    const dir = cl.card.clone().sub(cl.c).setZ(0).normalize();
    const leader = inkLine([cl.c.clone().addScaledVector(dir, 0.66), cl.card.clone().addScaledVector(dir, -CH / 2 - 0.02).setX(lerp(cl.card.x, cl.c.x, 0.15))], { opacity: 0.45 });
    scene.add(leader);
    return { card, leader, list };
  });

  // ---- the question as a point ----
  const qGroup = new THREE.Group();
  scene.add(qGroup);
  const qDot = new THREE.Mesh(new THREE.SphereGeometry(0.075, 32, 16), new THREE.MeshBasicMaterial({ color: palette.accent, toneMapped: false }));
  qGroup.add(qDot);
  const qRing = new THREE.Mesh(new THREE.RingGeometry(0.12, 0.135, 64), new THREE.MeshBasicMaterial({ color: palette.accent, transparent: true, toneMapped: false, depthWrite: false }));
  qGroup.add(qRing);
  const qLab = paperCard({
    w: 2.0, h: 0.24, depth: 0.02, radius: 0.12, fill: palette.accent, castShadow: false, pxPerUnit: 560,
    draw: (ctx, W, H, s) => {
      ctx.fillStyle = palette.surface;
      ctx.font = f('mono', 0.06 * s, 500);
      ctx.textBaseline = 'middle';
      ctx.fillText('YOUR QUESTION · “can he build my AI system?”', 0.08 * s, H / 2);
    },
  });
  qLab.userData.body.material.emissive.set(palette.accent).multiplyScalar(0.5);
  qLab.userData.body.material.toneMapped = false;
  scene.add(qLab);
  const qStart = V(-0.75, 1.45, 1.15); // near his pointing hand
  const qPath = new THREE.QuadraticBezierCurve3(qStart, V(-0.4, 2.9, 0.5), QUERY_POS);

  const nnLinks = NEAREST.map((pi) => {
    const to = projects[pi].pos;
    const curve = new THREE.LineCurve3(QUERY_POS.clone(), to.clone());
    const tube = growTube(curve, { radius: 0.008, color: palette.accent, segments: 24 });
    scene.add(tube);
    const d = QUERY_POS.distanceTo(to) / 6; // normalised for display
    const lab = textLabel(`≈ ${d.toFixed(2)}`, { kind: 'mono', weight: 500, height: 0.065, fill: palette.accent });
    lab.position.copy(QUERY_POS).lerp(to, 0.55).add(V(0, 0.07, 0.05));
    scene.add(lab);
    return { tube, lab };
  });

  const distLegend = textLabel('DISTANCE TO YOUR QUESTION · ILLUSTRATIVE VALUES', { kind: 'mono', weight: 500, height: 0.06, fill: palette.accent, letterSpacing: 0.04 });
  distLegend.position.copy(QUERY_POS).add(V(0, -0.55, 0.4));
  scene.add(distLegend);

  const m4 = new THREE.Matrix4(), q4 = new THREE.Quaternion(), s4 = new THREE.Vector3(), p4 = new THREE.Vector3();
  let t = 0;
  function update(p, dt) {
    t += dt;
    const idle = dt === 0 ? 0 : 1;
    const sort = range(p, 0.12, 0.58);
    for (let i = 0; i < N; i++) {
      const pt = pts[i];
      const k = smooth(Math.min(1, Math.max(0, (sort - pt.delay) / 0.65)));
      p4.copy(pt.start).lerp(pt.end, k);
      p4.y += Math.sin(t * 0.8 + pt.phase) * 0.012 * idle;
      s4.setScalar(pt.size);
      m4.compose(p4, q4, s4);
      dots.setMatrixAt(i, m4);
      cTmp.copy(cMuted).lerp(cBlue, pt.k >= 0 ? k : k * 0.3);
      dots.setColorAt(i, cTmp);
    }
    dots.instanceMatrix.needsUpdate = true;
    dots.instanceColor.needsUpdate = true;

    const reveal = ease(p, 0.45, 0.6);
    halos.forEach((h, i) => {
      h.quaternion.copy(camera.quaternion);
      setOpacity(h, ease(p, 0.42 + i * 0.03, 0.56 + i * 0.03));
    });
    cards.forEach((c, k) => {
      const o = ease(p, 0.47 + k * 0.025, 0.6 + k * 0.025);
      setOpacity(c.card, o);
      setOpacity(c.leader, o * 0.45);
      c.card.quaternion.copy(camera.quaternion);
    });
    const qArrive = ease(p, 0.62, 0.76, easeOut);
    const links = ease(p, 0.76, 0.88);
    const wantHot = links > 0.6;
    let changed = false;
    projects.forEach((pr, i) => {
      pr.node.scale.setScalar(0.4 + 0.6 * reveal);
      const isHot = wantHot && NEAREST.includes(i);
      if (isHot !== hot.has(i)) { isHot ? hot.add(i) : hot.delete(i); changed = true; }
      pr.node.material.color.set(isHot ? palette.accent : palette.surface);
    });
    if (changed) cards.forEach((c) => c.card.userData.redraw());

    // question point flies from his hand into the space
    qGroup.visible = p > 0.6;
    qGroup.position.copy(qPath.getPoint(qArrive));
    qGroup.scale.setScalar(0.6 + 0.4 * qArrive);
    qRing.quaternion.copy(camera.quaternion);
    qRing.scale.setScalar(1 + 0.15 * Math.sin(t * 3) * idle);
    qRing.material.opacity = ease(p, 0.7, 0.78);
    setOpacity(qLab, ease(p, 0.72, 0.8));
    qLab.position.copy(QUERY_POS).add(V(0, 0.4, 0.3));
    qLab.quaternion.copy(camera.quaternion);
    nnLinks.forEach((l, j) => {
      l.tube.userData.setT(ease(p, 0.76 + j * 0.03, 0.84 + j * 0.03));
      setOpacity(l.lab, ease(p, 0.84 + j * 0.02, 0.9 + j * 0.02));
      l.lab.quaternion.copy(camera.quaternion);
    });

    // camera: slow orbit so the 3D structure reads, settling on the answer
    const orbit = lerp(-0.22, 0.12, ease(p, 0, 1)) + Math.sin(t * 0.15) * 0.01 * idle;
    const dist = lerp(9.4, 8.6, ease(p, 0, 1));
    const tgt = V(lerp(0.35, 0.15, ease(p, 0.6, 1)), 1.45, -0.2);
    camera.position.set(tgt.x + Math.sin(orbit) * dist, lerp(2.6, 2.4, ease(p, 0, 1)), tgt.z + Math.cos(orbit) * dist);
    camera.lookAt(tgt);
    setOpacity(distLegend, ease(p, 0.84, 0.9));
    distLegend.quaternion.copy(camera.quaternion);
    setOpacity(axisLab, 1 - ease(p, 0.4, 0.5));
    // robot: watches the space while sorting, then the question point, then the nearest match
    if (p < 0.6) robot.target.copy(CLUSTERS[Math.min(3, Math.floor(range(p, 0.12, 0.58) * 4))].c);
    else if (p < 0.8) robot.target.copy(qGroup.position);
    else robot.target.copy(projects[NEAREST[0]].pos);
    robot.update(p, dt);
    axisLab.quaternion.copy(camera.quaternion);
  }

  function resize(w, h) { frameCamera(camera, w, h, { fov: FOV, zoom: 1.15, pan: 0.27, mZoom: 0.8, mPan: 0.22 }); }
  function dispose() { robot.dispose(); disposeObject(scene); }
  update(0, 0);
  return { scene, camera, update, resize, dispose, robot };
}
