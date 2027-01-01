// One renderer, one canvas, many scenes.
//
// Scene modules live in scenes/sceneN.js and export:
//   createScene({ renderer, canvas, character, quality, reducedMotion })
//     -> { scene, camera, update(progress, dt), resize(w, h), dispose() }   (may be returned as a Promise)
//
// The stage lazy-creates the active scene and its neighbours, renders only what is
// on screen, crossfades between two scenes through render targets, and disposes
// scenes that are far from the visitor.

import * as THREE from 'three';
import { loadCharacter } from './character.js';
import { loadFonts } from '../scenes/lib/base.js';
import { CHAPTERS, FADE_SECONDS, KEEP_RADIUS, STILL_PROGRESS, CLEAR_COLOR, QUALITY_DROP } from './config.js';

const BLEND_VERT = /* glsl */ `
  varying vec2 vUv;
  void main() { vUv = uv; gl_Position = vec4(position.xy, 0.0, 1.0); }
`;
// Render targets hold linear colour; the includes convert to the output colour
// space (and apply tone mapping) exactly like a normal render to the screen would.
const BLEND_FRAG = /* glsl */ `
  uniform sampler2D tFrom;
  uniform sampler2D tTo;
  uniform float uMix;
  uniform float uHasFrom;
  uniform vec3 uClear;
  varying vec2 vUv;
  void main() {
    vec4 a = uHasFrom > 0.5 ? texture2D(tFrom, vUv) : vec4(uClear, 1.0);
    vec4 b = texture2D(tTo, vUv);
    // ease the edge a little so the blend reads as paper turning, not a flat dissolve
    float m = smoothstep(0.0, 1.0, uMix);
    gl_FragColor = mix(a, b, m);
    #include <tonemapping_fragment>
    #include <colorspace_fragment>
  }
`;

export class Stage {
  /**
   * @param {object} o
   * @param {HTMLCanvasElement} o.canvas
   * @param {'high'|'low'} o.quality
   * @param {boolean} o.reducedMotion
   */
  constructor({ canvas, quality, reducedMotion }) {
    this.canvas = canvas;
    this.quality = quality;
    this.reducedMotion = reducedMotion;
    this.maxDpr = quality === 'high' ? 2 : 1.5;

    this.renderer = new THREE.WebGLRenderer({
      canvas,
      antialias: quality === 'high',
      alpha: false,
      powerPreference: quality === 'high' ? 'high-performance' : 'low-power',
      stencil: false,
    });
    this.renderer.setClearColor(CLEAR_COLOR, 1);
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    // Site-wide renderer state, set once here. Scenes never change renderer state (two of them
    // render in the same frame during a crossfade), so every scene is tuned for exactly this.
    this.renderer.toneMapping = THREE.NeutralToneMapping;
    this.renderer.toneMappingExposure = 1.0;
    this.renderer.shadowMap.enabled = true;
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, this.maxDpr));

    this.slots = new Map();      // index -> { status, api, promise, disposed, stillDone }
    this.current = -1;           // scene fully on screen (-1 = none)
    this.target = -1;            // scene the scroll wants
    this.fade = null;            // { from, to, t }
    this.running = true;
    this.needsRender = true;
    this.settleTimer = 0;
    this.character = loadCharacter();

    this.blend = this._makeBlend();
    this.rtFrom = null;
    this.rtTo = null;

    this.size = { w: 0, h: 0 };
    this.resize();

    // Frame-rate watchdog (high tier only): if the average stays low, lower the pixel ratio.
    // It only ever steps down, at most QUALITY_DROP.steps.length times, so it can't oscillate.
    this.perf = { t: 0, frames: 0, last: 0, drops: 0 };

    canvas.addEventListener('webglcontextlost', (e) => { e.preventDefault(); this.running = false; this.onContextLost?.(); });
  }

  /* ------------------------------------------------------------ public */

  /** Scroll says chapter i is the one in view (-1 = outside the story). */
  setTarget(i) {
    if (i === this.target) return;
    const prev = this.target;
    this.target = i;
    this.needsRender = true;
    if (i < 0) return;
    clearTimeout(this.settleTimer);
    // Normal scrolling: neighbours are already preloaded, load now.
    // Fast jumps (rail click, nav link): wait until the scroll settles so we don't
    // build every scene we fly past.
    const near = prev >= 0 && Math.abs(i - prev) <= 1;
    if (near || this.slots.get(i)) this._settle();
    else this.settleTimer = setTimeout(() => this._settle(), 160);
  }

  /** Called once per animation frame. */
  frame(dt, progress) {
    if (!this.running) return;
    this._watchFps();
    this._advance(dt);

    const { fade } = this;
    if (fade) {
      const to = this._ready(fade.to);
      const from = fade.from >= 0 ? this._ready(fade.from) : null;
      if (!to) { this.fade = null; return; }
      if (from) this._update(fade.from, from, progress[fade.from], dt);
      this._update(fade.to, to, progress[fade.to], dt);
      this._ensureTargets();
      const r = this.renderer;
      if (from) { r.setRenderTarget(this.rtFrom); r.render(from.scene, from.camera); }
      r.setRenderTarget(this.rtTo); r.render(to.scene, to.camera);
      r.setRenderTarget(null);
      const u = this.blend.material.uniforms;
      u.tFrom.value = this.rtFrom.texture;
      u.tTo.value = this.rtTo.texture;
      u.uHasFrom.value = from ? 1 : 0;
      u.uMix.value = fade.t;
      r.render(this.blend.scene, this.blend.camera);
      return;
    }

    if (this.current < 0) return;
    const api = this._ready(this.current);
    if (!api) return;
    if (this.reducedMotion) {
      const slot = this.slots.get(this.current);
      if (slot.stillDone && !this.needsRender) return;
      api.update(STILL_PROGRESS, 0);
      slot.stillDone = true;
    } else {
      api.update(clamp01(progress[this.current]), dt);
    }
    this.renderer.setRenderTarget(null);
    this.renderer.render(api.scene, api.camera);
    this.needsRender = false;
  }

  resize(force = false) {
    const w = window.innerWidth;
    const h = window.innerHeight;
    if (!force && w === this.size.w && h === this.size.h) return;
    this.size = { w, h };
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, this.maxDpr));
    this.renderer.setSize(w, h, false);
    const pw = Math.floor(w * this.renderer.getPixelRatio());
    const ph = Math.floor(h * this.renderer.getPixelRatio());
    this.rtFrom?.setSize(pw, ph);
    this.rtTo?.setSize(pw, ph);
    for (const slot of this.slots.values()) if (slot.api) safe(() => slot.api.resize(w, h));
    this.needsRender = true;
  }

  pause() { this.running = false; }
  resume() { this.running = true; this.needsRender = true; this.perf.last = 0; }

  /** For debugging and tests. */
  info() {
    return {
      current: this.current,
      target: this.target,
      fading: !!this.fade,
      alive: [...this.slots.entries()].map(([i, s]) => `${i}:${s.status}`),
      dpr: this.renderer.getPixelRatio(),
      quality: this.quality,
      drops: this.perf.drops,
    };
  }

  /* ----------------------------------------------------------- private */

  _watchFps() {
    const perf = this.perf;
    const steps = QUALITY_DROP.steps;
    if (this.quality !== 'high' || this.reducedMotion || perf.drops >= steps.length) return;
    const now = performance.now();
    const busy = this.current >= 0 || this.fade;
    // skip idle frames and long gaps (tab switches, scene builds) so they don't count as slow
    if (!busy || !perf.last || now - perf.last > 1000) { perf.last = now; perf.t = 0; perf.frames = 0; return; }
    perf.t += (now - perf.last) / 1000;
    perf.last = now;
    perf.frames++;
    if (perf.t < QUALITY_DROP.window) return;
    const fps = perf.frames / perf.t;
    perf.t = 0; perf.frames = 0;
    if (fps >= QUALITY_DROP.minFps) return;
    const current = this.renderer.getPixelRatio();
    // next step that actually lowers the ratio; if none is lower, stop watching
    while (perf.drops < steps.length && steps[perf.drops] >= current) perf.drops++;
    if (perf.drops >= steps.length) return;
    this.maxDpr = steps[perf.drops++];
    this.resize(true);
  }

  _settle() {
    const i = this.target;
    if (i < 0) return;
    this._ensure(i).then(() => {
      if (this.target !== i) return;
      // preload ahead first (scrolling down is the common case), then behind
      this._ensure(i + 1).then(() => this._ensure(i - 1));
    });
    this._prune();
  }

  _advance(dt) {
    const want = this.target;
    const dur = this.reducedMotion ? 0 : FADE_SECONDS;

    if (this.fade) {
      // Target moved again mid-fade: retarget from whatever is mostly visible.
      if (want >= 0 && want !== this.fade.to && this._ready(want)) {
        const f = this.fade;
        if (f.t >= 0.5) { f.from = f.to; f.t = 1 - f.t; }
        f.to = want;
      }
      this.fade.t += dur > 0 ? dt / dur : 1;
      if (this.fade.t >= 1) { this.current = this.fade.to; this.fade = null; this.needsRender = true; this._prune(); }
      return;
    }

    if (want < 0 || want === this.current || !this._ready(want)) return;
    if (dur === 0) { this.current = want; this.needsRender = true; this._prune(); return; }
    this.fade = { from: this._ready(this.current) ? this.current : -1, to: want, t: 0 };
  }

  _ensure(i) {
    if (i < 0 || i >= CHAPTERS) return Promise.resolve();
    const existing = this.slots.get(i);
    if (existing) return existing.promise;
    const slot = { status: 'loading', api: null, disposed: false, stillDone: false };
    slot.promise = (async () => {
      const [character, mod] = await Promise.all([this.character, import(`../scenes/scene${i}.js`), loadFonts()]);
      if (slot.disposed) return;
      const api = await mod.createScene({
        renderer: this.renderer,
        canvas: this.canvas,
        character,
        quality: this.quality,
        reducedMotion: this.reducedMotion,
      });
      if (slot.disposed) { safe(() => api.dispose()); return; }
      api.resize(this.size.w, this.size.h);
      api.update(this.reducedMotion ? STILL_PROGRESS : 0, 0);
      // compile shaders now so the first visible frame doesn't stutter
      // (compileAsync needs KHR_parallel_shader_compile; without it three warns, so compile synchronously)
      if (this.renderer.extensions.has('KHR_parallel_shader_compile')) await this.renderer.compileAsync(api.scene, api.camera);
      else this.renderer.compile(api.scene, api.camera);
      if (slot.disposed) { safe(() => api.dispose()); return; }
      slot.api = api;
      slot.status = 'ready';
      this.needsRender = true;
    })().catch((err) => {
      slot.status = 'error';
      console.warn(`[stage] scene${i} failed to load:`, err && err.message);
    });
    this.slots.set(i, slot);
    return slot.promise;
  }

  _prune() {
    const keep = new Set([this.current, this.target, this.fade?.from, this.fade?.to]);
    const centre = this.target >= 0 ? this.target : this.current;
    for (const [i, slot] of this.slots) {
      if (keep.has(i) || Math.abs(i - centre) <= KEEP_RADIUS) continue;
      slot.disposed = true;
      if (slot.api) safe(() => slot.api.dispose());
      this.slots.delete(i);
    }
  }

  _ready(i) {
    const s = this.slots.get(i);
    return s && s.status === 'ready' ? s.api : null;
  }

  _update(i, api, p, dt) {
    if (this.reducedMotion) api.update(STILL_PROGRESS, 0);
    else api.update(clamp01(p), dt);
  }

  _ensureTargets() {
    if (this.rtFrom) return;
    const pr = this.renderer.getPixelRatio();
    const opts = {
      type: THREE.HalfFloatType,
      samples: this.quality === 'high' ? 4 : 0,
      depthBuffer: true,
    };
    this.rtFrom = new THREE.WebGLRenderTarget(Math.floor(this.size.w * pr), Math.floor(this.size.h * pr), opts);
    this.rtTo = this.rtFrom.clone();
  }

  _makeBlend() {
    const scene = new THREE.Scene();
    const camera = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);
    const material = new THREE.ShaderMaterial({
      vertexShader: BLEND_VERT,
      fragmentShader: BLEND_FRAG,
      uniforms: {
        tFrom: { value: null },
        tTo: { value: null },
        uMix: { value: 0 },
        uHasFrom: { value: 0 },
        uClear: { value: new THREE.Color(CLEAR_COLOR) }, // THREE.Color stores linear values
      },
      depthTest: false,
      depthWrite: false,
      toneMapped: true,
    });
    const mesh = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), material);
    mesh.frustumCulled = false;
    scene.add(mesh);
    return { scene, camera, material };
  }
}

function clamp01(v) { return v < 0 ? 0 : v > 1 ? 1 : v || 0; }
function safe(fn) { try { fn(); } catch (e) { console.warn('[stage]', e && e.message); } }
