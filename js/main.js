// Boot: scroll + UI first (works without WebGL), then the 3D stage.

import { createScroll } from './scroll.js';
import { initUI } from './ui.js';

const root = document.documentElement;
const reducedMotion = matchMedia('(prefers-reduced-motion: reduce)').matches;
const lowPower =
  matchMedia('(max-width: 760px)').matches ||
  matchMedia('(pointer: coarse)').matches ||
  (navigator.hardwareConcurrency || 8) <= 4 ||
  (navigator.deviceMemory || 8) <= 4;
const quality = lowPower ? 'low' : 'high';

const scroll = createScroll({ reducedMotion });
const ui = initUI({ scroll, reducedMotion });
if (scroll.lenis) window.__lenis = scroll.lenis;

let stage = null;
const stageEl = document.querySelector('.stage');
const canvas = document.getElementById('stage');

function hasWebGL() {
  try {
    const c = document.createElement('canvas');
    return !!(window.WebGL2RenderingContext && c.getContext('webgl2'));
  } catch { return false; }
}

function fallback(reason) {
  root.classList.add('no-webgl');
  if (reason) console.warn('[stage] static fallback:', reason);
  window.ScrollTrigger?.refresh();
}

async function startStage() {
  if (!hasWebGL()) return fallback('WebGL2 unavailable');
  try {
    const { Stage } = await import('./stage.js');
    stage = new Stage({ canvas, quality, reducedMotion });
    stage.onContextLost = () => fallback('WebGL context lost');
    window.__stage = stage; // handy for debugging: __stage.info()
    root.classList.add('webgl');
    scroll.onChange((i) => {
      stage.setTarget(i);
      stageEl.classList.toggle('is-off', i < 0);
    });
    // fade the canvas in once the first scene has drawn
    const waitFirst = () => {
      if (stage.current >= 0 || stage.fade) stageEl.classList.add('is-ready');
      else requestAnimationFrame(waitFirst);
    };
    waitFirst();
  } catch (err) {
    fallback(err && err.message);
  }
}

// ---- one loop for everything
let last = performance.now();
let raf = 0;
function loop(now) {
  raf = requestAnimationFrame(loop);
  const dt = Math.min(0.1, Math.max(0, (now - last) / 1000));
  last = now;
  scroll.tick(now);
  ui.tick();
  if (stage && scroll.active >= 0) stage.frame(dt, scroll.progress);
}
raf = requestAnimationFrame(loop);

// Pause everything when the tab is hidden.
document.addEventListener('visibilitychange', () => {
  if (document.hidden) {
    cancelAnimationFrame(raf);
    stage?.pause();
    scroll.stop();
  } else {
    last = performance.now();
    stage?.resume();
    scroll.start();
    raf = requestAnimationFrame(loop);
  }
});

let resizeQueued = false;
window.addEventListener('resize', () => {
  if (resizeQueued) return;
  resizeQueued = true;
  requestAnimationFrame(() => { resizeQueued = false; stage?.resize(); });
});

// Fonts change text metrics; let ScrollTrigger re-measure once they're in.
document.fonts?.ready.then(() => window.ScrollTrigger?.refresh());

startStage();
