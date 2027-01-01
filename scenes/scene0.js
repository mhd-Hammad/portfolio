// Scene 0 · The question (site version)
// Teaches: the visitor's question is about to travel through a pipeline of steps.
// The page itself shows the name, role and the typed question on the left; this scene shows
// where the question goes: eight steps on a paper path, each with a small preview of its chapter.
// progress: 0-0.2 the question card writes itself at the start of the path (a faint pulse already
// loops along the path to hint at the journey), 0.15-0.82 the question travels step to step and each
// preview pops up as it passes, 0.82-1 the camera settles on step 01 "Read", which lights orange.
import {
  THREE, palette, f, createStage, floorGrid, contactShadow, paperCard, paperMaterial, canvasPlane, textLabel,
  roundRect, wrap, ease, range, lerp, bump, easeOut, smooth, makeCamera, disposeObject, setOpacity, frameCamera,
} from './lib/kit-a.js';

export const meta = { id: 0, title: 'The question', sentence: 'Ask a question. Watch how an AI system answers it.' };

const QUESTION = 'Who is Muhammad Hammad, and can he build my AI system?';
const STEPS = ['Read', 'Understand', 'Retrieve', 'Act', 'Protect', 'Keep private', 'Trace', 'Answer'];
const FOV = 34;
const V = (x, y, z) => new THREE.Vector3(x, y, z);

export function createScene({ renderer }) {
  const { scene } = createStage(renderer, { shadowExtent: 6, keyPos: [3, 8, 6] });
  const camera = makeCamera(FOV);
  scene.add(floorGrid({ size: 18, step: 0.5, opacity: 0.08 }));

  // ---- the path: a gentle S that recedes from the viewer ----
  const pts = STEPS.map((_, i) => V(Math.sin(i * 0.95 + 0.4) * 1.05, 0, 2.2 - i * 0.82));
  const curve = new THREE.CatmullRomCurve3([V(pts[0].x + 0.75, 0, 2.75), ...pts, V(pts[7].x, 0, pts[7].z - 0.8)], false, 'centripetal');
  const uAt = pts.map((pt) => {
    // parameter of each step on the curve (sampled)
    let best = 0, bd = Infinity;
    for (let k = 0; k <= 400; k++) { const d = curve.getPoint(k / 400).distanceToSquared(pt); if (d < bd) { bd = d; best = k / 400; } }
    return best;
  });
  const pathGeo = new THREE.TubeGeometry(curve, 240, 0.012, 6, false);
  const path = new THREE.Mesh(pathGeo, new THREE.MeshBasicMaterial({ color: palette.ink, transparent: true, opacity: 0.28, toneMapped: false }));
  path.position.y = 0.012;
  scene.add(path);
  const lit = new THREE.Mesh(new THREE.TubeGeometry(curve, 240, 0.02, 6, false), new THREE.MeshBasicMaterial({ color: palette.accent, toneMapped: false }));
  lit.position.y = 0.014;
  scene.add(lit);
  const litPer = 6 * 6;
  const setLit = (u) => { lit.geometry.setDrawRange(0, Math.round(u * 240) * litPer); lit.visible = u > 0.002; };

  // ---- steps ----
  const cOr = new THREE.Color(palette.accent), cBlue = new THREE.Color(palette.accent2), cSurf = new THREE.Color(palette.surface);
  const steps = STEPS.map((label, i) => {
    const g = new THREE.Group();
    g.position.copy(pts[i]);
    scene.add(g);
    const disc = new THREE.Mesh(new THREE.CylinderGeometry(0.15, 0.15, 0.05, 48), paperMaterial(palette.surface));
    disc.position.y = 0.025;
    disc.castShadow = disc.receiveShadow = true;
    const ring = new THREE.Mesh(new THREE.RingGeometry(0.19, 0.205, 48), new THREE.MeshBasicMaterial({ color: palette.ink, transparent: true, opacity: 0.3, toneMapped: false, depthWrite: false }));
    ring.rotation.x = -Math.PI / 2;
    ring.position.y = 0.004;
    const state = { on: 0, done: 0 };
    const tagW = 0.98, tagH = 0.26;
    const tag = paperCard({
      w: tagW, h: tagH, depth: 0.018, radius: 0.05, castShadow: false, pxPerUnit: 600,
      draw: (ctx, W, H, s) => {
        const on = state.on;
        if (on) { roundRect(ctx, 0, 0, W, H, 0.05 * s); ctx.fillStyle = palette.accent; ctx.fill(); }
        ctx.textBaseline = 'middle';
        ctx.font = f('mono', 0.065 * s, 500);
        ctx.fillStyle = on ? 'rgba(250,246,238,0.8)' : state.done ? palette.accent2 : palette.muted;
        ctx.fillText(String(i + 1).padStart(2, '0'), 0.07 * s, H / 2 + 1);
        ctx.font = f('text', 0.095 * s, 600);
        ctx.fillStyle = on ? palette.surface : palette.ink;
        ctx.fillText(label, 0.22 * s, H / 2 + 1);
      },
    });
    tag.position.set(i % 2 ? 0.62 : -0.62, 0.42, 0);
    const stem = new THREE.Mesh(new THREE.CylinderGeometry(0.006, 0.006, 0.3, 6), new THREE.MeshBasicMaterial({ color: palette.ink, transparent: true, opacity: 0.3, toneMapped: false }));
    stem.position.set(tag.position.x * 0.62, 0.17, 0);
    stem.rotation.z = (i % 2 ? -1 : 1) * 0.9;
    const preview = buildPreview(i);
    preview.position.y = 0.06;
    g.add(disc, ring, tag, stem, preview);
    return { g, disc, ring, tag, state, preview, key: '' };
  });

  function buildPreview(i) {
    const g = new THREE.Group();
    const ink = paperMaterial(palette.accent2, { roughness: 0.5 });
    const paper = paperMaterial(palette.surface);
    const add = (geo, mat, x, y, z) => { const m = new THREE.Mesh(geo, mat); m.position.set(x, y, z); m.castShadow = true; g.add(m); return m; };
    if (i === 0) for (let k = 0; k < 3; k++) add(new THREE.BoxGeometry(0.12, 0.07, 0.02), paper, (k - 1) * 0.14, 0.14 + (k % 2) * 0.04, 0);
    if (i === 1) for (let k = 0; k < 7; k++) add(new THREE.IcosahedronGeometry(0.022, 1), ink, Math.cos(k * 2.4) * 0.08 * (k % 3 + 1) * 0.6, 0.14 + Math.sin(k * 1.7) * 0.05, Math.sin(k * 2.4) * 0.06);
    if (i === 2) for (let k = 0; k < 3; k++) { const c = add(new THREE.BoxGeometry(0.09, 0.13, 0.012), paper, (k - 1) * 0.07, 0.15, -k * 0.015); c.rotation.y = (k - 1) * 0.3; }
    if (i === 3) for (let k = 0; k < 3; k++) add(new THREE.CapsuleGeometry(0.03, 0.05, 4, 10), ink, (k - 1) * 0.1, 0.12, 0);
    if (i === 4) { const h = add(new THREE.CylinderGeometry(0.1, 0.1, 0.015, 6), new THREE.MeshStandardMaterial({ color: palette.accent2, roughness: 0.35, transparent: true, opacity: 0.85 }), 0, 0.16, 0); h.rotation.x = Math.PI / 2; }
    if (i === 5) { add(new THREE.BoxGeometry(0.2, 0.06, 0.02), ink, 0, 0.18, 0); add(new THREE.BoxGeometry(0.14, 0.06, 0.02), ink, -0.03, 0.1, 0); }
    if (i === 6) for (let k = 0; k < 3; k++) add(new THREE.BoxGeometry(0.2 - k * 0.05, 0.03, 0.02), k === 1 ? paperMaterial(palette.accent, { roughness: 0.5 }) : ink, -0.02 + k * 0.025, 0.1 + k * 0.05, 0);
    if (i === 7) add(new THREE.BoxGeometry(0.2, 0.15, 0.015), paper, 0, 0.15, 0);
    return g;
  }

  // ---- the question card at the start of the path ----
  const QW = 2.1, QH = 0.52;
  const qRoot = new THREE.Group();
  const Q_X = pts[0].x + 1.25;
  qRoot.position.set(Q_X, 0.6, 2.75);
  qRoot.rotation.set(-0.45, -0.25, 0);
  scene.add(qRoot);
  let typed = -1, caretOn = false;
  const qCard = paperCard({
    w: QW, h: QH, depth: 0.03, radius: 0.1, pxPerUnit: 560, castShadow: true,
    draw: (ctx, W, H, s) => {
      ctx.textBaseline = 'alphabetic';
      ctx.font = f('mono', 0.055 * s, 500);
      ctx.fillStyle = palette.muted;
      ctx.fillText('YOUR QUESTION', 0.14 * s, 0.15 * s);
      ctx.font = f('text', 0.1 * s, 500);
      const lines = wrap(ctx, QUESTION, W - 0.45 * s);
      let left = Math.max(0, typed), cx = 0.14 * s, cy = 0.3 * s;
      ctx.fillStyle = palette.ink;
      lines.forEach((line, li) => {
        if (left <= 0) return;
        const y = 0.3 * s + li * 0.13 * s;
        const part = line.slice(0, left);
        ctx.fillText(part, 0.14 * s, y);
        cx = 0.14 * s + ctx.measureText(part).width; cy = y;
        left -= line.length + 1;
      });
      if (caretOn) { ctx.fillStyle = palette.accent; ctx.fillRect(cx + 0.01 * s, cy - 0.085 * s, 0.01 * s, 0.11 * s); }
      // send dot
      ctx.fillStyle = typed >= QUESTION.length ? palette.accent : palette.paperShade;
      ctx.beginPath(); ctx.arc(W - 0.2 * s, H / 2, 0.09 * s, 0, Math.PI * 2); ctx.fill();
      ctx.strokeStyle = typed >= QUESTION.length ? palette.surface : palette.muted;
      ctx.lineWidth = 0.014 * s; ctx.lineCap = 'round'; ctx.lineJoin = 'round';
      ctx.beginPath(); ctx.moveTo(W - 0.2 * s, H / 2 + 0.045 * s); ctx.lineTo(W - 0.2 * s, H / 2 - 0.045 * s);
      ctx.moveTo(W - 0.24 * s, H / 2 - 0.005 * s); ctx.lineTo(W - 0.2 * s, H / 2 - 0.045 * s); ctx.lineTo(W - 0.16 * s, H / 2 - 0.005 * s); ctx.stroke();
    },
  });
  qRoot.add(qCard);
  const qShadow = contactShadow(1.3, 0.2);
  qShadow.scale.set(1, 0.35, 1);
  qShadow.position.set(qRoot.position.x, 0.003, qRoot.position.z);
  scene.add(qShadow);

  // the travelling question (bright) and a faint "preview" pulse that loops on its own
  const pulse = new THREE.Mesh(new THREE.SphereGeometry(0.07, 24, 16), new THREE.MeshBasicMaterial({ color: palette.accent, toneMapped: false }));
  scene.add(pulse);
  const halo = new THREE.Mesh(new THREE.RingGeometry(0.11, 0.13, 48), new THREE.MeshBasicMaterial({ color: palette.accent, transparent: true, toneMapped: false, depthWrite: false }));
  halo.rotation.x = -Math.PI / 2;
  scene.add(halo);
  const ghost = new THREE.Mesh(new THREE.SphereGeometry(0.04, 16, 12), new THREE.MeshBasicMaterial({ color: palette.accent, transparent: true, opacity: 0.45, toneMapped: false, depthWrite: false }));
  scene.add(ghost);
  const legend = textLabel('8 STEPS · ONE QUESTION', { kind: 'mono', weight: 500, height: 0.09, fill: palette.muted, letterSpacing: 0.05 });
  legend.position.set(0, 0.02, pts[7].z - 0.9);
  legend.rotation.x = -Math.PI / 2 + 0.5;
  scene.add(legend);

  const tmp = new THREE.Vector3();
  let t = 0, lastCaret = null;
  function update(p, dt) {
    t += dt;
    const idle = dt === 0 ? 0 : 1;

    // typing (early, so the scene moves as soon as the visitor scrolls)
    const n = Math.round(range(p, 0.0, 0.18) * QUESTION.length);
    const caret = n < QUESTION.length && (Math.floor(t * 2) % 2 === 0 || !idle);
    if (n !== typed || caret !== caretOn || caret !== lastCaret) { typed = n; caretOn = caret; lastCaret = caret; qCard.userData.redraw(); }
    qRoot.position.y = 0.6 + Math.sin(t * 0.9) * 0.015 * idle;
    const send = bump(p, 0.17, 0.23);
    // once sent, the card tucks in and shrinks a little so it stays inside the frame while the camera travels
    const tuck = smooth(range(p, 0.2, 0.4)) * (1 - ease(p, 0.84, 0.97));
    qRoot.position.x = Q_X - 0.6 * tuck;
    qRoot.scale.setScalar(1 - send * 0.04 - 0.14 * tuck);
    qShadow.position.x = qRoot.position.x;

    // travelling question: 0.18 -> 0.82 visits every step; it ends back at step 01 for the next chapter
    const travel = range(p, 0.18, 0.82);
    const u0 = 0.02, u7 = uAt[7];
    let u = lerp(u0, u7, smooth(travel));
    const back = ease(p, 0.84, 0.97);
    u = lerp(u, uAt[0], back);
    curve.getPoint(u, tmp);
    pulse.position.set(tmp.x, 0.12 + Math.abs(Math.sin(t * 3)) * 0.03 * idle, tmp.z);
    pulse.visible = p > 0.17;
    halo.position.set(tmp.x, 0.006, tmp.z);
    halo.material.opacity = pulse.visible ? 0.7 : 0;
    halo.scale.setScalar(1 + 0.12 * Math.sin(t * 3) * idle);
    setLit(back > 0 ? lerp(u7, uAt[0], back) : u);

    // the preview pulse loops along the path on its own time (motion before anyone scrolls)
    const gu = ((t * 0.07) % 1) * u7;
    curve.getPoint(gu, tmp);
    ghost.position.set(tmp.x, 0.1, tmp.z);
    ghost.visible = idle > 0 && p < 0.2;
    ghost.material.opacity = 0.45 * (1 - range(p, 0.1, 0.2)) * Math.sin(Math.PI * (gu / u7));

    // steps: each preview pops as the question reaches it; at the end only 01 stays active
    steps.forEach((st, i) => {
      const reach = range(u, uAt[i] - 0.03, uAt[i] + 0.005);
      const passed = travel > 0 && u >= uAt[i] - 0.005 ? 1 : 0;
      const here = 1 - Math.min(1, Math.abs(u - uAt[i]) / 0.045);
      const isRead = i === 0 && back > 0.6;
      const on = isRead || (here > 0.3 && back < 0.2) ? 1 : 0;
      const done = passed || p > 0.82 ? 1 : 0;
      const key = `${on}|${done}`;
      if (key !== st.key) { st.key = key; st.state.on = on; st.state.done = done; st.tag.userData.redraw(); }
      const pop = Math.max(reach, i === 0 ? back : 0);
      st.preview.scale.setScalar(Math.max(0.001, easeOut(clamp(pop * 1.4)) * (1 + 0.15 * here)));
      st.preview.rotation.y = t * 0.4 * idle + i;
      st.preview.position.y = 0.06 + Math.sin(t * 1.2 + i) * 0.015 * idle;
      st.disc.material.color.copy(cSurf).lerp(on ? cOr : cBlue, on ? 1 : done * 0.25);
      st.ring.material.opacity = 0.3 + on * 0.5;
      setOpacity(st.tag, lerp(0.55, 1, Math.max(on, done, i === 0 ? 1 : 0, 1 - range(p, 0.1, 0.25))));
      st.tag.quaternion.copy(camera.quaternion);
    });
    setOpacity(legend, 1 - range(p, 0.75, 0.9));

    // camera: overview of the whole path, then down toward 01 "Read"
    const k = ease(p, 0, 0.8);
    const end = ease(p, 0.8, 1);
    const look = V(lerp(0.1, 0.0, k), lerp(0.4, 0.3, k), lerp(0.2, -0.6, k));
    look.lerp(V(pts[0].x, 0.35, pts[0].z - 0.3), end);
    camera.position.set(look.x + Math.sin(t * 0.13) * 0.06 * idle + lerp(0.15, -0.3, k), lerp(4.6, 5.0, k) - end * 1.6, look.z + lerp(7.2, 7.6, k) - end * 2.6);
    camera.lookAt(look);
  }
  const clamp = (x) => Math.min(1, Math.max(0, x));

  function resize(w, h) { frameCamera(camera, w, h, { fov: FOV, layout: 'hero', minAspect: 0.85, mPan: -0.12 }); }
  function dispose() { disposeObject(scene); }
  update(0, 0);
  return { scene, camera, update, resize, dispose };
}
