// Scroll controller: Lenis smooth scrolling (skipped for reduced motion) and
// per-chapter progress through ScrollTrigger, with a plain fallback when the
// CDN scripts are unavailable.
//
// progress[i]: 0 when chapter i's top reaches the top of the viewport,
//              1 when its bottom reaches the bottom of the viewport.
// active:      the chapter crossing the middle of the viewport, or -1 outside the story.

export function createScroll({ reducedMotion }) {
  const sections = [...document.querySelectorAll('[data-chapter]')];
  const progress = new Float32Array(sections.length);
  const listeners = new Set();
  let active = -1;
  let story = 0; // 0..1 over the whole story
  const gsap = window.gsap;
  const ST = window.ScrollTrigger;

  let lenis = null;
  if (!reducedMotion && typeof window.Lenis === 'function') {
    lenis = new window.Lenis({ lerp: 0.11, wheelMultiplier: 0.9, smoothWheel: true, syncTouch: false });
    document.documentElement.classList.add('lenis');
  } else {
    document.documentElement.classList.add('no-lenis');
  }

  const setActive = (i) => {
    if (i === active) return;
    active = i;
    for (const fn of listeners) fn(active);
  };

  let manual = true;
  if (gsap && ST) {
    gsap.registerPlugin(ST);
    manual = false;
    if (lenis) lenis.on('scroll', ST.update);
    sections.forEach((sec, i) => {
      ST.create({
        trigger: sec, start: 'top top', end: 'bottom bottom',
        onUpdate: (self) => { progress[i] = self.progress; },
        onRefresh: (self) => { progress[i] = self.progress; },
      });
      ST.create({
        trigger: sec, start: 'top center', end: 'bottom center',
        onToggle: (self) => {
          if (self.isActive) setActive(i);
          else if (i === sections.length - 1 && self.direction > 0) setActive(-1); // past the answer
          else if (i === 0 && self.direction < 0) setActive(0);
        },
      });
    });
    const storyEl = document.getElementById('story');
    ST.create({ trigger: storyEl, start: 'top top', end: 'bottom bottom', onUpdate: (s) => { story = s.progress; } });
  }

  // Fallback (and safety net): measure directly. Cheap: 9 rects per frame.
  function measure() {
    const vh = window.innerHeight;
    const mid = vh / 2;
    let found = -1;
    for (let i = 0; i < sections.length; i++) {
      const r = sections[i].getBoundingClientRect();
      const span = Math.max(1, r.height - vh);
      progress[i] = Math.min(1, Math.max(0, -r.top / span));
      if (r.top <= mid && r.bottom > mid) found = i;
    }
    const first = sections[0].getBoundingClientRect();
    if (found < 0 && first.top > 0) found = 0;
    const storyEl = sections[0].parentElement.getBoundingClientRect();
    story = Math.min(1, Math.max(0, -storyEl.top / Math.max(1, storyEl.height - vh)));
    setActive(found);
  }

  function tick(timeMs) {
    if (lenis) lenis.raf(timeMs);
    if (manual) measure();
  }

  function scrollTo(target, { immediate = false } = {}) {
    const el = typeof target === 'string' ? document.querySelector(target) : target;
    if (!el) return;
    const focus = () => {
      const f = el.matches('section, main, [tabindex]') ? el : el.querySelector('h1, h2');
      if (f) { if (!f.hasAttribute('tabindex')) f.setAttribute('tabindex', '-1'); f.focus({ preventScroll: true }); }
    };
    if (lenis && !immediate) {
      const dist = Math.abs(el.getBoundingClientRect().top);
      const duration = Math.min(2.4, 0.9 + dist / 4000);
      lenis.scrollTo(el, { duration, onComplete: focus });
    } else {
      el.scrollIntoView({ behavior: 'auto', block: 'start' });
      focus();
    }
  }

  // Initial state
  measure();
  if (!manual) requestAnimationFrame(() => ST.refresh());

  return {
    sections,
    progress,
    get active() { return active; },
    get story() { return story; },
    get lenis() { return lenis; },
    onChange(fn) { listeners.add(fn); fn(active); return () => listeners.delete(fn); },
    tick,
    scrollTo,
    stop() { lenis?.stop(); },
    start() { lenis?.start(); },
  };
}
