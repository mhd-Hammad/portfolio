// Kit A: paper-studio helpers used by scenes 0-4 (stage, paper cards, canvas text, ink lines).
// Built on lib/base.js; the character comes from js/robot.js.
import * as THREE from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { palette, fonts, f } from './palette.js';
export * from './base.js';
import { clamp01, color } from './base.js';

export { palette, fonts, f };

// ---------- stage ----------
const envCache = new WeakMap();
function getEnvironment(renderer) {
  if (!envCache.has(renderer)) {
    const pmrem = new THREE.PMREMGenerator(renderer);
    const room = new RoomEnvironment();
    const tex = pmrem.fromScene(room, 0.04).texture;
    room.traverse((o) => o.geometry && o.geometry.dispose());
    pmrem.dispose();
    envCache.set(renderer, tex);
  }
  return envCache.get(renderer);
}

/**
 * Infinite paper studio: background colour, seamless shadow-catcher floor,
 * warm key light with soft shadows, cool fill, faint env reflections.
 */
export function createStage(renderer, { shadowExtent = 5, keyPos = [3.5, 7, 5], fogNear = 12, fogFar = 32 } = {}) {
  const scene = new THREE.Scene();
  scene.background = color(palette.bg);
  scene.environment = getEnvironment(renderer);
  scene.environmentIntensity = 0.32;
  scene.fog = new THREE.Fog(palette.bg, fogNear, fogFar);

  const hemi = new THREE.HemisphereLight(palette.keyLight, palette.paperDeep, 1.1);
  scene.add(hemi);

  const key = new THREE.DirectionalLight(palette.keyLight, 2.4);
  key.position.set(...keyPos);
  key.castShadow = true;
  key.shadow.mapSize.set(2048, 2048);
  const c = key.shadow.camera;
  c.left = -shadowExtent; c.right = shadowExtent; c.top = shadowExtent; c.bottom = -shadowExtent;
  c.near = 0.5; c.far = 30;
  key.shadow.bias = -0.0004;
  key.shadow.normalBias = 0.02;
  scene.add(key);
  scene.add(key.target);

  const fill = new THREE.DirectionalLight(palette.fillLight, 0.55);
  fill.position.set(-6, 3, 2);
  scene.add(fill);

  const floor = new THREE.Mesh(
    new THREE.PlaneGeometry(80, 80),
    new THREE.ShadowMaterial({ color: palette.shadow, opacity: 0.2 })
  );
  floor.rotation.x = -Math.PI / 2;
  floor.receiveShadow = true;
  scene.add(floor);

  return { scene, key, fill, hemi, floor };
}

/** Faint ink grid on the floor that fades out radially. */
export function floorGrid({ size = 14, step = 0.5, opacity = 0.12, center = [0, 0] } = {}) {
  const pos = [];
  const col = [];
  const ink = color(palette.ink);
  const half = size / 2;
  const n = Math.round(size / step);
  const fade = (x, z) => Math.max(0, 1 - Math.hypot(x, z) / half) ** 1.6 * opacity;
  const seg = 24;
  for (let i = 0; i <= n; i++) {
    const t = -half + i * step;
    for (let k = 0; k < seg; k++) {
      const a = -half + (k / seg) * size, b = -half + ((k + 1) / seg) * size;
      // lines along x
      pos.push(a, 0, t, b, 0, t);
      col.push(ink.r, ink.g, ink.b, fade(a, t), ink.r, ink.g, ink.b, fade(b, t));
      // lines along z
      pos.push(t, 0, a, t, 0, b);
      col.push(ink.r, ink.g, ink.b, fade(t, a), ink.r, ink.g, ink.b, fade(t, b));
    }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('color', new THREE.Float32BufferAttribute(col, 4));
  const m = new THREE.LineBasicMaterial({ vertexColors: true, transparent: true, depthWrite: false, toneMapped: false });
  const lines = new THREE.LineSegments(g, m);
  lines.position.set(center[0], 0.002, center[1]);
  lines.renderOrder = -1;
  return lines;
}

/** Soft radial contact shadow (cheap, grounds objects without a shadow map). */
let contactTex = null;
export function contactShadow(radius = 0.6, opacity = 0.35) {
  if (!contactTex) {
    const cv = document.createElement('canvas');
    cv.width = cv.height = 128;
    const ctx = cv.getContext('2d');
    const g = ctx.createRadialGradient(64, 64, 0, 64, 64, 64);
    g.addColorStop(0, 'rgba(40,30,18,1)');
    g.addColorStop(0.45, 'rgba(40,30,18,0.45)');
    g.addColorStop(1, 'rgba(40,30,18,0)');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, 128, 128);
    contactTex = new THREE.CanvasTexture(cv);
    contactTex.colorSpace = THREE.SRGBColorSpace;
    contactTex.userData.shared = true;
  }
  const m = new THREE.Mesh(
    new THREE.PlaneGeometry(radius * 2, radius * 2),
    new THREE.MeshBasicMaterial({ map: contactTex, transparent: true, opacity, depthWrite: false, toneMapped: false })
  );
  m.rotation.x = -Math.PI / 2;
  m.position.y = 0.003;
  return m;
}

// ---------- canvas text ----------
export function roundRect(ctx, x, y, w, h, r) {
  r = Math.min(r, w / 2, h / 2);
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

/** Word-wrap; returns array of lines. */
export function wrap(ctx, text, maxW) {
  const words = text.split(' ');
  const lines = [];
  let line = '';
  for (const w of words) {
    const t = line ? line + ' ' + w : w;
    if (ctx.measureText(t).width > maxW && line) {
      lines.push(line);
      line = w;
    } else line = t;
  }
  if (line) lines.push(line);
  return lines;
}

const measureCtx = document.createElement('canvas').getContext('2d');
export function measure(text, font) {
  measureCtx.font = font;
  return measureCtx.measureText(text).width;
}

/**
 * A plane with a transparent canvas texture. draw(ctx, W, H) paints it.
 * Returns mesh with mesh.userData.redraw().
 */
export function canvasPlane(w, h, draw, { pxPerUnit = 600, maxPx = 2048, basic = true, opacity = 1 } = {}) {
  const s = Math.min(pxPerUnit, maxPx / Math.max(w, h));
  const cv = document.createElement('canvas');
  cv.width = Math.max(2, Math.round(w * s));
  cv.height = Math.max(2, Math.round(h * s));
  const ctx = cv.getContext('2d');
  const tex = new THREE.CanvasTexture(cv);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 8;
  const mat = basic
    ? new THREE.MeshBasicMaterial({ map: tex, transparent: true, opacity, toneMapped: false, depthWrite: false })
    : new THREE.MeshStandardMaterial({ map: tex, transparent: true, opacity, roughness: 0.9 });
  const mesh = new THREE.Mesh(new THREE.PlaneGeometry(w, h), mat);
  const redraw = (...args) => {
    ctx.clearRect(0, 0, cv.width, cv.height);
    ctx.save();
    draw(ctx, cv.width, cv.height, s, ...args);
    ctx.restore();
    tex.needsUpdate = true;
  };
  redraw();
  mesh.userData.redraw = redraw;
  mesh.userData.ctx = ctx;
  return mesh;
}

/** Single-line text label sized to its content; height in world units. */
export function textLabel(text, { kind = 'text', weight = 400, height = 0.12, fill = palette.ink, align = 'center', style = '', letterSpacing = 0 } = {}) {
  const px = 96;
  const font = f(kind, px, weight, style);
  const tw = measure(text, font) + letterSpacing * text.length * px;
  const pad = px * 0.25;
  const wPx = tw + pad * 2;
  const hPx = px * 1.35;
  const w = (wPx / hPx) * height;
  const state = { fill };
  const mesh = canvasPlane(w, height, (ctx, W, H) => {
    ctx.scale(W / wPx, H / hPx);
    ctx.font = font;
    ctx.fillStyle = state.fill;
    if (letterSpacing) ctx.letterSpacing = `${letterSpacing * px}px`;
    ctx.textBaseline = 'middle';
    ctx.fillText(text, pad, hPx * 0.54);
  }, { pxPerUnit: hPx / height, maxPx: 4096 });
  mesh.userData.setFill = (c) => { if (c !== state.fill) { state.fill = c; mesh.userData.redraw(); } };
  if (align === 'left') mesh.geometry.translate(w / 2, 0, 0);
  if (align === 'right') mesh.geometry.translate(-w / 2, 0, 0);
  mesh.userData.width = w;
  return mesh;
}

// ---------- paper card ----------
const shapeCache = new Map();
function roundedRectShape(w, h, r) {
  const s = new THREE.Shape();
  const x = -w / 2, y = -h / 2;
  r = Math.min(r, w / 2, h / 2);
  s.moveTo(x + r, y);
  s.lineTo(x + w - r, y);
  s.quadraticCurveTo(x + w, y, x + w, y + r);
  s.lineTo(x + w, y + h - r);
  s.quadraticCurveTo(x + w, y + h, x + w - r, y + h);
  s.lineTo(x + r, y + h);
  s.quadraticCurveTo(x, y + h, x, y + h - r);
  s.lineTo(x, y + r);
  s.quadraticCurveTo(x, y, x + r, y);
  return s;
}
export function roundedSlab(w, h, depth, r) {
  const key = [w, h, depth, r].map((v) => v.toFixed(3)).join('|');
  if (shapeCache.has(key)) return shapeCache.get(key).clone();
  const g = new THREE.ExtrudeGeometry(roundedRectShape(w, h, r), { depth, bevelEnabled: false, curveSegments: 6 });
  g.translate(0, 0, -depth / 2);
  shapeCache.set(key, g);
  return g.clone();
}

export function paperMaterial(hex = palette.surface, opts = {}) {
  return new THREE.MeshStandardMaterial({ color: hex, roughness: 0.86, metalness: 0, ...opts });
}

/**
 * Paper card: lit extruded slab + unlit canvas face (crisp text).
 * draw(ctx, W, H, s) paints the face (transparent background allowed).
 */
export function paperCard({ w, h, depth = 0.025, radius = 0.04, fill = palette.surface, draw = null, pxPerUnit = 600, castShadow = true }) {
  const group = new THREE.Group();
  const body = new THREE.Mesh(roundedSlab(w, h, depth, radius), paperMaterial(fill));
  body.castShadow = castShadow;
  body.receiveShadow = true;
  group.add(body);
  group.userData.body = body;
  if (draw) {
    const face = canvasPlane(w, h, draw, { pxPerUnit });
    face.position.z = depth / 2 + 0.0015;
    group.add(face);
    group.userData.face = face;
    group.userData.redraw = face.userData.redraw;
  }
  return group;
}

// ---------- ink lines / arcs ----------
/** Growing tube along a curve. setT(0..1) reveals it. */
export function growTube(curve, { radius = 0.008, color: c = palette.ink, segments = 64, radial = 6, opacity = 1 } = {}) {
  const g = new THREE.TubeGeometry(curve, segments, radius, radial, false);
  const m = new THREE.MeshBasicMaterial({ color: c, transparent: opacity < 1, opacity, toneMapped: false });
  const mesh = new THREE.Mesh(g, m);
  const per = radial * 6;
  mesh.userData.setT = (t) => {
    const n = Math.round(clamp01(t) * segments) * per;
    g.setDrawRange(0, n);
    mesh.visible = n > 0;
  };
  mesh.userData.setT(1);
  return mesh;
}

/** Thin polyline from points. */
export function inkLine(points, { color: c = palette.ink, opacity = 1, dashed = false, dash = 0.06, gap = 0.05 } = {}) {
  const g = new THREE.BufferGeometry().setFromPoints(points);
  const m = dashed
    ? new THREE.LineDashedMaterial({ color: c, transparent: true, opacity, dashSize: dash, gapSize: gap, toneMapped: false })
    : new THREE.LineBasicMaterial({ color: c, transparent: true, opacity, toneMapped: false });
  const l = new THREE.Line(g, m);
  if (dashed) l.computeLineDistances();
  return l;
}

/** Sample a point along a curve with a moving object. */
export function bezier(a, b, lift = 0.5, toward = new THREE.Vector3(0, 0, 0)) {
  const mid = a.clone().add(b).multiplyScalar(0.5);
  mid.y += lift;
  mid.add(toward);
  return new THREE.QuadraticBezierCurve3(a.clone(), mid, b.clone());
}

// ---------- camera ----------
export function makeCamera(fov = 35) {
  const cam = new THREE.PerspectiveCamera(fov, 16 / 10, 0.1, 100);
  return cam;
}
/** Wider screens keep framing; narrow (portrait) screens pull back so content fits. */
export function fitAspect(camera, w, h, baseFov) {
  camera.aspect = w / h;
  const minAspect = 1.5;
  if (camera.aspect < minAspect) {
    // keep horizontal FOV equal to what it would be at minAspect
    const hf = 2 * Math.atan(Math.tan(THREE.MathUtils.degToRad(baseFov) / 2) * minAspect);
    camera.fov = THREE.MathUtils.radToDeg(2 * Math.atan(Math.tan(hf / 2) / camera.aspect));
  } else camera.fov = baseFov;
  camera.updateProjectionMatrix();
}

