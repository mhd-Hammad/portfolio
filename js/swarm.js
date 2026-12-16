// Background "agent swarm": small agents drift, link up when close, and pass
// messages (bright dots) along the links. The cursor acts as one more agent.
(function () {
  const cv = document.getElementById('swarm');
  if (!cv) return;
  const ctx = cv.getContext('2d');
  const reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  let W = 0, H = 0, DPR = 1, agents = [], msgs = [], colors = {}, raf = 0;
  const mouse = { x: -9999, y: -9999 };
  const LINK = 140;

  function readColors() {
    const s = getComputedStyle(document.documentElement);
    colors = {
      node: s.getPropertyValue('--accent').trim() || '#2dd4bf',
      hot: s.getPropertyValue('--accent-2').trim() || '#f5a524',
      line: s.getPropertyValue('--swarm-line').trim() || 'rgba(45,212,191,.12)',
    };
  }

  function resize() {
    DPR = Math.min(window.devicePixelRatio || 1, 2);
    W = window.innerWidth;
    H = window.innerHeight;
    cv.width = W * DPR; cv.height = H * DPR;
    ctx.setTransform(DPR, 0, 0, DPR, 0, 0);
    const n = Math.round(Math.min(70, Math.max(26, (W * H) / 26000)));
    agents = Array.from({ length: n }, () => ({
      x: Math.random() * W, y: Math.random() * H,
      vx: (Math.random() - 0.5) * 0.28, vy: (Math.random() - 0.5) * 0.28,
      r: 1.3 + Math.random() * 1.6, hot: Math.random() < 0.12,
    }));
    msgs = [];
  }

  function step() {
    ctx.clearRect(0, 0, W, H);
    for (const a of agents) {
      a.x += a.vx; a.y += a.vy;
      if (a.x < -20) a.x = W + 20; if (a.x > W + 20) a.x = -20;
      if (a.y < -20) a.y = H + 20; if (a.y > H + 20) a.y = -20;
      const dx = mouse.x - a.x, dy = mouse.y - a.y, d = Math.hypot(dx, dy);
      if (d < 180 && d > 1) { a.x += (dx / d) * 0.25; a.y += (dy / d) * 0.25; }
    }
    // links
    ctx.lineWidth = 1;
    for (let i = 0; i < agents.length; i++) {
      const a = agents[i];
      for (let j = i + 1; j < agents.length; j++) {
        const b = agents[j];
        const d = Math.hypot(a.x - b.x, a.y - b.y);
        if (d < LINK) {
          ctx.globalAlpha = 1 - d / LINK;
          ctx.strokeStyle = colors.line;
          ctx.beginPath(); ctx.moveTo(a.x, a.y); ctx.lineTo(b.x, b.y); ctx.stroke();
          if (!reduce && Math.random() < 0.0009) msgs.push({ a, b, t: 0 });
        }
      }
      const dm = Math.hypot(a.x - mouse.x, a.y - mouse.y);
      if (dm < 180) {
        ctx.globalAlpha = (1 - dm / 180) * 0.9;
        ctx.strokeStyle = colors.node;
        ctx.beginPath(); ctx.moveTo(a.x, a.y); ctx.lineTo(mouse.x, mouse.y); ctx.stroke();
      }
    }
    // messages travelling along links
    ctx.globalAlpha = 1;
    msgs = msgs.filter((m) => m.t <= 1);
    for (const m of msgs) {
      m.t += 0.018;
      const x = m.a.x + (m.b.x - m.a.x) * m.t, y = m.a.y + (m.b.y - m.a.y) * m.t;
      ctx.fillStyle = colors.hot;
      ctx.shadowColor = colors.hot; ctx.shadowBlur = 10;
      ctx.beginPath(); ctx.arc(x, y, 2.2, 0, Math.PI * 2); ctx.fill();
      ctx.shadowBlur = 0;
    }
    // agents
    for (const a of agents) {
      ctx.globalAlpha = a.hot ? 0.95 : 0.6;
      ctx.fillStyle = a.hot ? colors.hot : colors.node;
      ctx.beginPath(); ctx.arc(a.x, a.y, a.r, 0, Math.PI * 2); ctx.fill();
    }
    ctx.globalAlpha = 1;
    if (!reduce) raf = requestAnimationFrame(step);
  }

  window.addEventListener('pointermove', (e) => { mouse.x = e.clientX; mouse.y = e.clientY; }, { passive: true });
  window.addEventListener('pointerleave', () => { mouse.x = mouse.y = -9999; });
  window.addEventListener('resize', () => { resize(); if (reduce) step(); });
  document.addEventListener('visibilitychange', () => {
    cancelAnimationFrame(raf);
    if (!document.hidden && !reduce) raf = requestAnimationFrame(step);
  });

  window.Swarm = { recolor: () => { readColors(); if (reduce) step(); } };
  readColors(); resize(); step();
})();
