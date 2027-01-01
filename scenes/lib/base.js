// Shared base for every scene: math/easing, fonts, opacity, disposal and the
// camera framing that keeps each scene clear of the page's text card.
// kit-a.js (scenes 0-4) and kit-b.js (scenes 5-8) build on this file.
import * as THREE from 'three';
import { palette, fonts } from './palette.js';

export { THREE };

// ---------- math / easing ----------
export const clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x));
export const clamp01 = (x) => Math.min(1, Math.max(0, x));
export const lerp = (a, b, t) => a + (b - a) * t;
export const range = (p, a, b) => clamp01((p - a) / (b - a));
export const smooth = (t) => t * t * (3 - 2 * t);
export const easeInOut = (t) => (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2);
export const easeOut = (t) => 1 - Math.pow(1 - t, 3);
export const easeIn = (t) => t * t * t;
export const backOut = (t) => { const c1 = 1.5, c3 = c1 + 1; return 1 + c3 * Math.pow(t - 1, 3) + c1 * Math.pow(t - 1, 2); };
/** eased 0..1 of p within [a,b] */
export const ease = (p, a, b, fn = easeInOut) => fn(range(p, a, b));
export const seg = ease;
/** 0 -> 1 -> 0 bump over [a,b] */
export const bump = (p, a, b) => Math.sin(Math.PI * range(p, a, b));
/** palette key or any colour string */
export const color = (k) => new THREE.Color(palette[k] ?? k);

/** Deterministic RNG so every reload looks the same. */
export function rng(seed = 1) {
  let s = seed >>> 0;
  return () => {
    s = (s + 0x6d2b79f5) >>> 0;
    let t = s;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

// ---------- fonts ----------
let fontsPromise = null;
/** Resolves once the webfonts used on canvas textures are in (or after 2.5 s). */
export function loadFonts() {
  if (!document.fonts) return Promise.resolve();
  if (!fontsPromise) {
    const want = [
      `400 64px ${fonts.display}`, `italic 400 64px ${fonts.display}`,
      `400 32px ${fonts.text}`, `500 32px ${fonts.text}`, `600 32px ${fonts.text}`, `700 32px ${fonts.text}`,
      `400 32px ${fonts.mono}`, `500 32px ${fonts.mono}`, `700 32px ${fonts.mono}`,
    ];
    const all = Promise.all(want.map((w) => document.fonts.load(w))).catch(() => {});
    fontsPromise = Promise.race([all, new Promise((r) => setTimeout(r, 2500))]);
  }
  return fontsPromise;
}

// ---------- opacity ----------
/** Sets opacity on every material under root; restores the original transparency at full opacity. */
export function setOpacity(root, o) {
  root.traverse((n) => {
    const mats = Array.isArray(n.material) ? n.material : n.material ? [n.material] : [];
    for (const m of mats) {
      if (m.userData.baseOpacity === undefined) { m.userData.baseOpacity = m.opacity; m.userData.baseTransparent = m.transparent; }
      const t = m.userData.baseTransparent || o < 0.999;
      if (t !== m.transparent) { m.transparent = t; m.needsUpdate = true; }
      m.opacity = m.userData.baseOpacity * o;
    }
  });
  root.visible = o > 0.002;
}

// ---------- disposal ----------
const TEX_KEYS = ['map', 'alphaMap', 'emissiveMap', 'normalMap', 'roughnessMap', 'metalnessMap', 'aoMap', 'bumpMap'];
/**
 * Frees geometries, materials, textures and light shadow maps under root.
 * Skips subtrees marked userData.skipDispose (the shared character) and
 * textures marked userData.shared (module-level caches).
 */
export function disposeObject(root) {
  const seen = new Set();
  const visit = (o) => {
    if (o.userData && o.userData.skipDispose) return;
    for (const c of o.children) visit(c);
    if (o.isLight && o.dispose) o.dispose();
    if (o.geometry && !seen.has(o.geometry)) { seen.add(o.geometry); o.geometry.dispose(); }
    const mats = Array.isArray(o.material) ? o.material : o.material ? [o.material] : [];
    for (const m of mats) {
      if (seen.has(m)) continue;
      seen.add(m);
      for (const k of TEX_KEYS) {
        const t = m[k];
        if (t && !seen.has(t) && !t.userData.shared) { seen.add(t); t.dispose(); }
      }
      if (m.uniforms) for (const u of Object.values(m.uniforms)) {
        const t = u.value;
        if (t && t.isTexture && !seen.has(t) && !t.userData.shared) { seen.add(t); t.dispose(); }
      }
      m.dispose();
    }
  };
  visit(root);
}

// ---------- framing ----------
// The page puts a text card over part of the canvas:
//   desktop: a card on the left (css: .card width min(500px, 40vw), 52vw under 1024px) and the chapter rail on the right;
//   hero (chapter 0): the name and question on the left (max-width 760px);
//   phones (<=760px): a card along the bottom.
// frameCamera() keeps the camera's composition but renders it into the free part of the viewport by
// scaling and shifting the projection (an off-centre frustum), so no scene has to know about the page.
export function freeRect(w, h, layout = 'card') {
  const padX = clamp(0.05 * w, 20, 88);
  if (w <= 760) {
    // phone: the card sits at the bottom; leave the top bar out
    if (layout === 'hero') return { x0: 0, x1: w, y0: h * 0.6, y1: h };
    if (layout === 'answer') return { x0: 0, x1: w, y0: 58, y1: h * 0.46 };
    return { x0: 0, x1: w, y0: 58, y1: h * 0.64 };
  }
  const railW = 110;
  let left;
  if (layout === 'hero') left = padX + Math.min(680, 0.5 * w);
  else if (layout === 'answer') left = padX + Math.min(640, 0.46 * w) - 10;
  else left = padX + (w <= 1023 ? Math.min(500, 0.52 * w) : Math.min(500, 0.4 * w)) - 10;
  return { x0: left, x1: w - railW, y0: 64, y1: h };
}

/**
 * Sets camera.aspect/fov for the free rectangle and offsets the projection into it.
 * fov: vertical fov the scene was designed with (at aspect >= minAspect).
 * minAspect: below this aspect the fov widens so the horizontal extent is kept.
 * zoom: >1 tightens the shot (use when the free area is small).
 * pan: shifts the shot right (+) or left (-), as a fraction of the free area's half-width.
 * mZoom / mPan: zoom and pan on phones (<=760px wide); mPan shifts the shot right (+) or left (-), as a
 *   fraction of the free area's half-width.
 * mPanY: phones only, moves the picture up (+) or down (-), as a fraction of the free area's half-height.
 */
export function frameCamera(camera, w, h, { fov = 34, minAspect = 1.5, zoom = 1, layout = 'card', pan = 0, mZoom = 0.92, mPan = 0, mPanY = 0 } = {}) {
  const r = freeRect(w, h, layout);
  const phone = w <= 760;
  if (phone) zoom = mZoom;
  const rw = Math.max(1, r.x1 - r.x0), rh = Math.max(1, r.y1 - r.y0);
  const aspect = rw / rh;
  camera.aspect = aspect;
  let vf = fov;
  if (aspect < minAspect) {
    const hf = 2 * Math.atan(Math.tan(THREE.MathUtils.degToRad(fov) / 2) * minAspect);
    vf = THREE.MathUtils.radToDeg(2 * Math.atan(Math.tan(hf / 2) / aspect));
  }
  camera.fov = THREE.MathUtils.radToDeg(2 * Math.atan(Math.tan(THREE.MathUtils.degToRad(vf) / 2) / zoom));
  camera.updateProjectionMatrix();
  const e = camera.projectionMatrix.elements;
  const sx = rw / w, sy = rh / h;
  const cx = (r.x0 + r.x1) / w - 1;
  const cy = 1 - (r.y0 + r.y1) / h;
  e[0] *= sx; e[8] = e[8] * sx - cx - (phone ? mPan : pan) * sx;
  e[5] *= sy; e[9] = e[9] * sy - cy - (phone ? mPanY : 0) * sy;
  camera.projectionMatrixInverse.copy(camera.projectionMatrix).invert();
  camera.userData.free = { ...r, w, h };
  return r;
}
