// Page UI that does not need WebGL: typing question, top bar state, chapter rail,
// in-page links, and text reveals.

export function initUI({ scroll, reducedMotion }) {
  const root = document.documentElement;
  const topbar = document.querySelector('.topbar');
  const rail = document.querySelector('.rail');
  const railLinks = [...document.querySelectorAll('[data-rail]')];
  const railFill = document.querySelector('[data-rail-fill]');
  const nowNum = document.querySelector('[data-now-num]');
  const nowLabel = document.querySelector('[data-now-label]');
  const year = document.querySelector('[data-year]');
  if (year) year.textContent = String(new Date().getFullYear());

  typeQuestion(reducedMotion);

  // ---- chapter state -> rail + top bar
  scroll.onChange((i) => {
    railLinks.forEach((a, k) => {
      if (k === i) a.setAttribute('aria-current', 'step');
      else a.removeAttribute('aria-current');
      a.classList.toggle('is-done', i >= 0 && k < i);
    });
    rail?.classList.toggle('is-hidden', i < 0);
    topbar?.classList.toggle('is-story', i >= 1);
    if (i >= 0) {
      const sec = scroll.sections[i];
      if (nowNum) nowNum.textContent = String(i).padStart(2, '0');
      if (nowLabel) nowLabel.textContent = sec.dataset.label || '';
    }
  });

  // ---- nav highlighting for the sections after the story
  const navMap = new Map(
    [...document.querySelectorAll('.topnav a[href^="#"]')].map((a) => [a.getAttribute('href').slice(1), a]),
  );
  if ('IntersectionObserver' in window) {
    const io = new IntersectionObserver((entries) => {
      for (const e of entries) {
        const a = navMap.get(e.target.id);
        if (a) e.isIntersecting ? a.setAttribute('aria-current', 'true') : a.removeAttribute('aria-current');
      }
    }, { rootMargin: '-45% 0px -50% 0px' });
    ['projects', 'research', 'contact'].forEach((id) => { const el = document.getElementById(id); if (el) io.observe(el); });
  }

  // ---- in-page links go through the scroll controller (smooth with Lenis, focus moves for a11y)
  document.addEventListener('click', (e) => {
    const a = e.target.closest('a[href^="#"]');
    if (!a || e.defaultPrevented || e.metaKey || e.ctrlKey || e.shiftKey || e.button !== 0) return;
    const id = a.getAttribute('href');
    if (id.length < 2) return;
    const el = document.querySelector(id);
    if (!el) return;
    e.preventDefault();
    scroll.scrollTo(el);
    history.replaceState(null, '', id);
  });

  // ---- per-frame bits that track the scroll
  let lastY = -1;
  function tick() {
    const y = window.scrollY;
    if (y !== lastY) {
      lastY = y;
      topbar?.classList.toggle('is-scrolled', y > 8);
      if (railFill) railFill.style.setProperty('--p', scroll.story.toFixed(4));
    }
  }

  revealText(reducedMotion);
  root.classList.add('ui-ready');
  return { tick };
}

function typeQuestion(reducedMotion) {
  const box = document.querySelector('.ask');
  const el = document.querySelector('.ask__typed');
  if (!box || !el) return;
  const text = el.dataset.type || el.textContent;
  if (reducedMotion) { el.textContent = text; box.classList.add('is-sent'); return; }
  el.textContent = '';
  let i = 0;
  const step = () => {
    i += 1;
    el.textContent = text.slice(0, i);
    if (i < text.length) {
      const ch = text[i - 1];
      setTimeout(step, ch === ',' ? 220 : ch === ' ' ? 55 : 28 + Math.random() * 40);
    } else {
      setTimeout(() => box.classList.add('is-sent'), 350);
    }
  };
  setTimeout(step, 700);
}

function revealText(reducedMotion) {
  const gsap = window.gsap;
  if (reducedMotion || !gsap || !window.ScrollTrigger) return;

  const hero = document.querySelector('.hero');
  if (hero) {
    gsap.from(hero.querySelectorAll('.label, .hero__name, .hero__role, .ask, .hero__lede, .hero__actions'), {
      y: 28, autoAlpha: 0, duration: 1.1, ease: 'power3.out', stagger: 0.08, delay: 0.1, clearProps: 'transform,opacity,visibility',
    });
  }

  document.querySelectorAll('.chapter:not(.chapter--hero)').forEach((sec) => {
    const card = sec.querySelector('.card, .answer');
    if (!card) return;
    const parts = card.querySelectorAll(':scope > *');
    gsap.from(parts, {
      y: 26, autoAlpha: 0, duration: 0.9, ease: 'power3.out', stagger: 0.07,
      clearProps: 'transform,opacity,visibility',
      scrollTrigger: { trigger: sec, start: 'top 75%', once: true },
    });
  });

  window.ScrollTrigger.batch('.proj, .study, .also li, .rows > div, .certs li', {
    start: 'top 92%',
    once: true,
    onEnter: (els) => gsap.from(els, { y: 22, autoAlpha: 0, duration: 0.8, ease: 'power3.out', stagger: 0.06, clearProps: 'transform,opacity,visibility' }),
  });
}
