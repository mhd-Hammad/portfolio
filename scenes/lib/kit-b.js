// Kit B: editorial-studio helpers used by scenes 5-8 (stage, paper/ink materials, chips, text planes,
// camera paths). Built on lib/base.js; the character comes from js/robot.js.
import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { PALETTE, FONTS } from './palette.js';
export * from './base.js';
import { clamp, easeInOut, color } from './base.js';

export { PALETTE, FONTS };

// ---------- stage ----------
/**
 * Light editorial studio: flat paper backdrop, ShadowMaterial floor so the floor
 * reads as the page itself, warm key light with soft shadows, cool weak fill.
 */
export function createStage({ fogNear = 16, fogFar = 42, shadowSize = 9, keyPos = [-6, 11, 8], target = [0, 0, 0], grid = true } = {}) {
  const scene = new THREE.Scene();
  scene.background = color('bg');
  scene.fog = new THREE.Fog(PALETTE.bg, fogNear, fogFar);

  const hemi = new THREE.HemisphereLight(0xfff6ea, 0xd9cfbf, 1.55);
  scene.add(hemi);

  const key = new THREE.DirectionalLight(0xffe9cf, 2.4);
  key.position.set(...keyPos).add(new THREE.Vector3(...target));
  key.target.position.set(...target);
  key.castShadow = true;
  key.shadow.mapSize.set(2048, 2048);
  const c = key.shadow.camera;
  c.left = -shadowSize; c.right = shadowSize; c.top = shadowSize; c.bottom = -shadowSize;
  c.near = 1; c.far = 40;
  key.shadow.bias = -0.0004;
  key.shadow.normalBias = 0.02;
  key.shadow.radius = 4;
  scene.add(key, key.target);

  const fill = new THREE.DirectionalLight(0xdfe6ff, 0.55);
  fill.position.set(7, 4, 6);
  scene.add(fill);

  const rim = new THREE.DirectionalLight(0xfff0e0, 0.7);
  rim.position.set(2, 6, -9);
  scene.add(rim);

  const floor = new THREE.Mesh(
    new THREE.PlaneGeometry(120, 120),
    new THREE.ShadowMaterial({ color: new THREE.Color('#5a4a35'), opacity: 0.16 })
  );
  floor.rotation.x = -Math.PI / 2;
  floor.receiveShadow = true;
  scene.add(floor);

  if (grid) {
    // faint ink grid, like a cutting mat under the paper models
    const g = new THREE.GridHelper(60, 60, PALETTE.line, PALETTE.line);
    g.material.transparent = true;
    g.material.opacity = 0.35;
    g.material.depthWrite = false;
    g.position.y = 0.001;
    scene.add(g);
  }
  return { scene, key, hemi, fill, rim, floor };
}

// ---------- materials ----------
export function paperMat(c = PALETTE.surface, opts = {}) {
  // a touch of self-light keeps paper reading as paper (not cardboard) under tone mapping
  return new THREE.MeshStandardMaterial({ color: new THREE.Color(c), emissive: new THREE.Color(c), emissiveIntensity: 0.3, roughness: 0.92, metalness: 0, ...opts });
}
export function inkMat(c = PALETTE.ink, opts = {}) {
  return new THREE.MeshStandardMaterial({ color: new THREE.Color(c), roughness: 0.55, metalness: 0.05, ...opts });
}
export function glowMat(c = PALETTE.accent, intensity = 0.6, opts = {}) {
  return new THREE.MeshStandardMaterial({ color: new THREE.Color(c), emissive: new THREE.Color(c), emissiveIntensity: intensity, roughness: 0.5, ...opts });
}
export function lineMat(c = PALETTE.ink, opacity = 0.6) {
  return new THREE.LineBasicMaterial({ color: new THREE.Color(c), transparent: opacity < 1, opacity });
}

// ---------- canvas text ----------
/** Creates a canvas texture of logical size w x h (px) rendered at `scale`. */
export function canvasTexture(w, h, draw, { scale = 2 } = {}) {
  const canvas = document.createElement('canvas');
  canvas.width = Math.round(w * scale);
  canvas.height = Math.round(h * scale);
  const ctx = canvas.getContext('2d');
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 8;
  const api = {
    canvas, ctx, tex, w, h,
    redraw(fn = draw) {
      ctx.setTransform(1, 0, 0, 1, 0, 0);
      ctx.clearRect(0, 0, canvas.width, canvas.height);
      ctx.setTransform(scale, 0, 0, scale, 0, 0);
      fn(ctx, w, h);
      tex.needsUpdate = true;
    },
  };
  api.redraw(draw);
  return api;
}

export function font(kind, size, weight = 400, style = '') {
  return `${style} ${weight} ${size}px ${FONTS[kind]}`.trim();
}

/** Wraps text to lines that fit maxW using the current ctx font. */
export function wrapText(ctx, text, maxW) {
  const words = text.split(' ');
  const lines = [];
  let line = '';
  for (const w of words) {
    const t = line ? line + ' ' + w : w;
    if (ctx.measureText(t).width > maxW && line) { lines.push(line); line = w; } else line = t;
  }
  if (line) lines.push(line);
  return lines;
}

/** Text with "→" drawn as a vector arrow (fonts on many systems lack the glyph). Uses current font/fill. */
export function measureArrows(ctx, text, size) {
  const parts = text.split('→');
  return parts.reduce((a, p) => a + ctx.measureText(p).width, 0) + (parts.length - 1) * size * 1.25;
}
export function fillArrows(ctx, text, x, y, size) {
  const parts = text.split('→');
  const align = ctx.textAlign;
  if (align === 'center') x -= measureArrows(ctx, text, size) / 2;
  else if (align === 'right') x -= measureArrows(ctx, text, size);
  ctx.textAlign = 'left';
  parts.forEach((p, i) => {
    ctx.fillText(p, x, y);
    x += ctx.measureText(p).width;
    if (i < parts.length - 1) {
      const aw = size * 1.25, mid = ctx.textBaseline === 'middle' ? y : y - size * 0.32;
      ctx.save(); ctx.strokeStyle = ctx.fillStyle; ctx.lineWidth = Math.max(1.3, size * 0.1); ctx.lineCap = 'round'; ctx.lineJoin = 'round';
      ctx.beginPath(); ctx.moveTo(x + aw * 0.18, mid); ctx.lineTo(x + aw * 0.82, mid);
      ctx.moveTo(x + aw * 0.6, mid - size * 0.24); ctx.lineTo(x + aw * 0.82, mid); ctx.lineTo(x + aw * 0.6, mid + size * 0.24); ctx.stroke(); ctx.restore();
      x += aw;
    }
  });
  ctx.textAlign = align;
}

export function rrect(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.roundRect(x, y, w, h, r);
}

/** Flat text plane (unlit, exact palette colors). worldW in metres, ppu = logical px per metre. */
export function textPlane(worldW, worldH, draw, { ppu = 220, scale = 2, lit = false, opacity = 1, depthWrite = false } = {}) {
  const ct = canvasTexture(worldW * ppu, worldH * ppu, draw, { scale });
  const mat = lit
    ? new THREE.MeshStandardMaterial({ map: ct.tex, transparent: true, roughness: 0.9, opacity, depthWrite, emissive: 0xffffff, emissiveMap: ct.tex, emissiveIntensity: 0.32 })
    : new THREE.MeshBasicMaterial({ map: ct.tex, transparent: true, toneMapped: false, opacity, depthWrite });
  const mesh = new THREE.Mesh(new THREE.PlaneGeometry(worldW, worldH), mat);
  mesh.userData.ct = ct;
  return mesh;
}

/** Mono label chip, e.g. "LAKERA GUARD · blocked". Returns a plane mesh sized to the text. */
export function chip(text, { fg = PALETTE.ink, bg = PALETTE.surface, border = PALETTE.line, size = 13, height = 0.16, kind = 'mono', weight = 500, dot = null, ppu = 240 } = {}) {
  const tmp = document.createElement('canvas').getContext('2d');
  tmp.font = font(kind, size, weight);
  const padX = size * 0.9;
  const dotW = dot ? size * 1.1 : 0;
  const pxH = height * ppu;
  const pxW = measureArrows(tmp, text, size) + padX * 2 + dotW;
  const worldW = pxW / ppu;
  const mesh = textPlane(worldW, height, (ctx, w, h) => {
    rrect(ctx, 1, 1, w - 2, h - 2, h / 2 - 1);
    if (bg) { ctx.fillStyle = bg; ctx.fill(); }
    if (border) { ctx.strokeStyle = border; ctx.lineWidth = 1.5; ctx.stroke(); }
    if (dot) { ctx.fillStyle = dot; ctx.beginPath(); ctx.arc(padX + size * 0.3, h / 2, size * 0.28, 0, Math.PI * 2); ctx.fill(); }
    ctx.fillStyle = fg;
    ctx.font = font(kind, size, weight);
    ctx.textBaseline = 'middle';
    fillArrows(ctx, text, padX + dotW, h / 2 + 1, size);
  }, { ppu });
  mesh.userData.worldW = worldW;
  mesh.userData.text = text;
  void pxH;
  return mesh;
}

// ---------- geometry ----------
const rbCache = new Map();
export function roundedBox(w, h, d, r = 0.03, seg = 3) {
  const k = [w, h, d, r, seg].join('|');
  if (!rbCache.has(k)) rbCache.set(k, new RoundedBoxGeometry(w, h, d, seg, Math.min(r, w / 2, h / 2, d / 2)));
  return rbCache.get(k).clone();
}

/** Paper card: rounded slab with an optional face texture (lit, so it takes shadows like paper). */
export function paperCard(w, h, { depth = 0.03, radius = 0.035, colorHex = PALETTE.surface, face = null, edge = true } = {}) {
  const g = new THREE.Group();
  const body = new THREE.Mesh(roundedBox(w, h, depth, radius), paperMat(colorHex));
  body.castShadow = true; body.receiveShadow = true;
  g.add(body);
  if (face) {
    face.position.z = depth / 2 + 0.002;
    g.add(face);
  }
  if (edge) {
    const e = new THREE.LineSegments(new THREE.EdgesGeometry(new THREE.PlaneGeometry(w, h)), lineMat(PALETTE.ink, 0.12));
    e.position.z = depth / 2 + 0.001;
    g.add(e);
  }
  g.userData.body = body;
  return g;
}

/** Soft radial glow sprite texture (shared). */
let glowTex = null;
export function glowTexture() {
  if (glowTex) return glowTex;
  const s = 128;
  const c = document.createElement('canvas'); c.width = c.height = s;
  const ctx = c.getContext('2d');
  const gr = ctx.createRadialGradient(s / 2, s / 2, 0, s / 2, s / 2, s / 2);
  gr.addColorStop(0, 'rgba(255,255,255,1)');
  gr.addColorStop(0.35, 'rgba(255,255,255,0.45)');
  gr.addColorStop(1, 'rgba(255,255,255,0)');
  ctx.fillStyle = gr; ctx.fillRect(0, 0, s, s);
  glowTex = new THREE.CanvasTexture(c);
  glowTex.colorSpace = THREE.SRGBColorSpace;
  glowTex.userData.shared = true;
  return glowTex;
}
export function glowSprite(c = PALETTE.accent, size = 1, opacity = 0.5) {
  const m = new THREE.SpriteMaterial({ map: glowTexture(), color: new THREE.Color(c), transparent: true, opacity, depthWrite: false, toneMapped: false });
  const s = new THREE.Sprite(m);
  s.scale.setScalar(size);
  return s;
}

/** The "model" object reused across chapters: ink-blue glossy core on a paper pedestal with an orbit ring. */
export function modelCore({ label = 'MODEL', radius = 0.32, labelScale = 1 } = {}) {
  const g = new THREE.Group();
  const ped = new THREE.Mesh(new THREE.CylinderGeometry(0.4, 0.46, 0.7, 48), paperMat(PALETTE.shade));
  ped.position.y = 0.35; ped.castShadow = ped.receiveShadow = true;
  const cap = new THREE.Mesh(new THREE.CylinderGeometry(0.42, 0.42, 0.04, 48), paperMat(PALETTE.surface));
  cap.position.y = 0.72; cap.castShadow = true;
  const core = new THREE.Mesh(
    new THREE.IcosahedronGeometry(radius, 6),
    new THREE.MeshPhysicalMaterial({ color: new THREE.Color(PALETTE.accent2), roughness: 0.38, metalness: 0.0, clearcoat: 0.6, clearcoatRoughness: 0.3, emissive: new THREE.Color(PALETTE.accent2), emissiveIntensity: 0.0 })
  );
  core.position.y = 0.74 + radius + 0.12;
  core.castShadow = true;
  const ring = new THREE.Mesh(new THREE.TorusGeometry(radius * 1.45, 0.006, 8, 128), inkMat(PALETTE.ink, { transparent: true, opacity: 0.55 }));
  ring.position.copy(core.position); ring.rotation.x = Math.PI / 2 - 0.25;
  const ring2 = ring.clone(); ring2.rotation.set(Math.PI / 2 + 0.5, 0.4, 0); ring2.scale.setScalar(1.12);
  const tag = chip(label, { size: 12 * labelScale, height: 0.15 * Math.sqrt(labelScale), bg: PALETTE.surface });
  tag.position.set(0, 0.36, 0.47); // on the pedestal front
  g.add(ped, cap, core, ring, ring2, tag);
  g.userData = { core, ring, ring2, tag };
  return g;
}

// ---------- camera path ----------
/** keys: [{p, pos:[x,y,z], look:[x,y,z]}...] sorted by p. Smooth piecewise interpolation. */
export function cameraPath(keys) {
  const a = new THREE.Vector3(), b = new THREE.Vector3(), la = new THREE.Vector3(), lb = new THREE.Vector3();
  return function apply(camera, p, target = new THREE.Vector3()) {
    let i = 0;
    while (i < keys.length - 2 && p > keys[i + 1].p) i++;
    const k0 = keys[i], k1 = keys[Math.min(i + 1, keys.length - 1)];
    const t = k1.p === k0.p ? 0 : easeInOut(clamp((p - k0.p) / (k1.p - k0.p)));
    a.fromArray(k0.pos); b.fromArray(k1.pos); la.fromArray(k0.look); lb.fromArray(k1.look);
    camera.position.lerpVectors(a, b, t);
    target.lerpVectors(la, lb, t);
    camera.lookAt(target);
    return target;
  };
}

/** Small idle sway for the camera so stills breathe without fighting scroll. */
export function idleSway(camera, time, amt = 0.04) {
  camera.position.x += Math.sin(time * 0.31) * amt;
  camera.position.y += Math.sin(time * 0.23 + 1.3) * amt * 0.5;
}

