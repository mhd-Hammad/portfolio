// Single-page "agent workspace" portfolio.
(function () {
  const S = window.SITE;
  const $ = (sel, root = document) => root.querySelector(sel);
  const $$ = (sel, root = document) => [...root.querySelectorAll(sel)];
  const esc = (s) => String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

  // ------------------------------------------------------------ icons
  const ICON = {
    github: '<svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M12 .5C5.65.5.5 5.65.5 12a11.5 11.5 0 0 0 7.86 10.92c.58.1.79-.25.79-.56v-2c-3.2.7-3.87-1.37-3.87-1.37-.52-1.33-1.28-1.69-1.28-1.69-1.05-.72.08-.7.08-.7 1.16.08 1.77 1.19 1.77 1.19 1.03 1.77 2.7 1.26 3.36.96.1-.75.4-1.26.73-1.55-2.55-.29-5.24-1.28-5.24-5.68 0-1.25.45-2.28 1.19-3.08-.12-.29-.52-1.46.11-3.05 0 0 .97-.31 3.17 1.18a11 11 0 0 1 5.77 0c2.2-1.49 3.17-1.18 3.17-1.18.63 1.59.23 2.76.11 3.05.74.8 1.19 1.83 1.19 3.08 0 4.41-2.69 5.39-5.26 5.67.41.36.78 1.06.78 2.14v3.17c0 .31.21.67.8.56A11.5 11.5 0 0 0 23.5 12C23.5 5.65 18.35.5 12 .5Z"/></svg>',
    linkedin: '<svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M20.45 20.45h-3.56v-5.57c0-1.33-.02-3.04-1.85-3.04-1.86 0-2.14 1.45-2.14 2.94v5.67H9.35V9h3.41v1.56h.05c.48-.9 1.64-1.85 3.37-1.85 3.6 0 4.27 2.37 4.27 5.46v6.28ZM5.34 7.43a2.06 2.06 0 1 1 0-4.13 2.06 2.06 0 0 1 0 4.13ZM7.12 20.45H3.56V9h3.56v11.45ZM22.22 0H1.77C.79 0 0 .77 0 1.73v20.54C0 23.23.79 24 1.77 24h20.45c.98 0 1.78-.77 1.78-1.73V1.73C24 .77 23.2 0 22.22 0Z"/></svg>',
    mail: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true"><rect x="2.5" y="4.5" width="19" height="15" rx="2.5"/><path d="m3.5 6.5 8.5 6.5 8.5-6.5"/></svg>',
    ext: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true"><path d="M14 4h6v6M20 4l-9 9M18 14v5a1 1 0 0 1-1 1H5a1 1 0 0 1-1-1V7a1 1 0 0 1 1-1h5"/></svg>',
    arrow: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M5 12h14M13 6l6 6-6 6"/></svg>',
    sun: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" aria-hidden="true"><circle cx="12" cy="12" r="4.5"/><path d="M12 2v2M12 20v2M4.9 4.9l1.4 1.4M17.7 17.7l1.4 1.4M2 12h2M20 12h2M4.9 19.1l1.4-1.4M17.7 6.3l1.4-1.4"/></svg>',
    moon: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linejoin="round" aria-hidden="true"><path d="M20 14.5A8.5 8.5 0 0 1 9.5 4 8.5 8.5 0 1 0 20 14.5Z"/></svg>',
  };
  const socials = (cls = '') => [
    `<a class="social ${cls}" href="${S.links.github}" target="_blank" rel="noopener" aria-label="GitHub">${ICON.github}</a>`,
    `<a class="social ${cls}" href="${S.links.linkedin}" target="_blank" rel="noopener" aria-label="LinkedIn">${ICON.linkedin}</a>`,
    S.email ? `<a class="social ${cls}" href="mailto:${esc(S.email)}" aria-label="Email">${ICON.mail}</a>` : '',
  ].join('');

  // ------------------------------------------------------------ sections
  const SECTIONS = [
    { id: 'home', label: 'home.py', ft: 'py', render: home },
    { id: 'about', label: 'about.md', ft: 'md', render: about },
    { id: 'projects', label: 'projects.ipynb', ft: 'nb', render: projects },
    { id: 'research', label: 'research.md', ft: 'md', render: research },
    { id: 'skills', label: 'toolbelt.yaml', ft: 'yml', render: skills },
    { id: 'certifications', label: 'credentials.json', ft: 'json', render: certs },
    { id: 'contact', label: 'contact.py', ft: 'py', render: contact },
  ];
  const FT = Object.fromEntries(SECTIONS.map((s) => [s.label, s.ft]));
  const badge = (label) => `<span class="ft ft-${FT[label] || 'md'}">${FT[label] || ''}</span>`;

  const head = (no, kicker, title, sub) => `
    <div class="sec-head reveal">
      <span class="sec-mark" aria-hidden="true">${no}</span>
      <span class="sec-kicker">${badge(kicker)}${kicker}<span class="sec-no">// ${no}</span></span>
      <h2>${title}</h2>
      ${sub ? `<p class="sec-sub">${sub}</p>` : ''}
    </div>`;

  // collapsible block with an arrow; content stays in the page for search engines
  let expId = 0;
  const expand = (label, body, open = false) => {
    const id = 'exp' + (++expId);
    return `
    <div class="expand ${open ? 'open' : ''}">
      <button type="button" class="exp-btn" aria-expanded="${open}" aria-controls="${id}">
        <span>${label}</span>
        <svg class="exp-arrow" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="m6 9 6 6 6-6"/></svg>
      </button>
      <div class="exp-body" id="${id}" role="region"><div class="exp-inner">${body}</div></div>
    </div>`;
  };

  // ------------------------------------------------------------ home
  function home() {
    return `
      <div class="hero">
        <div class="hero-text">
          <span class="status reveal"><span class="pulse"></span>agent online · ${esc(S.location)}</span>
          <h1 class="hero-name reveal">${esc(S.name.split(' ')[0])}<br><span class="grad">${esc(S.name.split(' ').slice(1).join(' '))}</span></h1>
          <p class="hero-role reveal"><span class="prompt">&gt;</span> <span data-typed></span><span class="caret"></span></p>
          <p class="hero-bio reveal">I build LLM systems that <b>plan, use tools, and check their own work</b>: multi-agent apps with LangGraph, RAG with citations, and MCP servers. Then I measure what actually works.</p>
          <div class="hero-cta reveal">
            <a class="btn btn-glow" href="#projects">See the agents I built ${ICON.arrow}</a>
            <button class="btn btn-ghost" type="button" data-cv-open>View CV</button>
          </div>
          <div class="hero-socials reveal">${socials()}</div>
        </div>
        <div class="console reveal" data-console>
          <div class="console-bar">
            <span class="dots"><i></i><i></i><i></i></span>
            <span class="console-title">hammad.agent <span class="dim">— run <b data-run>#1</b></span></span>
            <span class="console-tag">scripted demo</span>
          </div>
          <div class="console-body" data-console-body></div>
          <div class="console-input">
            <span class="prompt">&gt;</span><span data-console-q></span><span class="caret"></span>
          </div>
          <div class="console-chips" data-chips>
            ${DEMOS.map((d, i) => `<button type="button" class="chip-btn" data-demo="${i}">${esc(d.q)}</button>`).join('')}
          </div>
        </div>
      </div>
      <a class="scroll-hint" href="#about" aria-label="Scroll down"><span></span></a>`;
  }

  // scripted agent runs shown in the hero console
  const DEMOS = [
    {
      q: 'who is hammad?', go: 'about',
      steps: [
        ['plan', 'read profile → summarize in one line'],
        ['tool', 'read_profile()', '✓ 38ms'],
        ['tool', 'read_education()', '✓ BS AI · COMSATS'],
        ['answer', 'AI/ML engineer in Lahore who builds multi-agent systems, RAG pipelines, and MCP servers.'],
      ],
    },
    {
      q: 'what has he built?', go: 'projects',
      steps: [
        ['plan', 'list projects → rank by complexity'],
        ['tool', 'spawn_agents(["mazdor", "immigration-rag", "bank-multiagent", "mcp-kb"])', '✓ 4 reports'],
        ['tool', 'read_architecture("bank-multiagent")', '✓ coordinator + 3 agents'],
        ['answer', 'A coding agent from scratch, a cited legal RAG system, a multi-agent bank assistant, and an MCP server on PyPI.'],
      ],
    },
    {
      q: 'does any of it work?', go: 'research',
      steps: [
        ['plan', 'load measured results, not claims'],
        ['tool', 'load_metrics("rag-from-scratch")', '✓ hit rate 93.3%'],
        ['tool', 'load_metrics("guardrails")', '✓ 16/16 attacks blocked'],
        ['guard', 'check: are the test sets small?', 'yes → said so'],
        ['answer', 'Yes, with numbers and their limits on the research page.'],
      ],
    },
    {
      q: 'how do I reach him?', go: 'contact',
      steps: [
        ['plan', 'hand off to a human'],
        ['tool', 'get_contact()', '✓ email · LinkedIn · GitHub'],
        ['answer', `Email ${S.email || 'via LinkedIn'}, or use the form at the bottom of this page.`],
      ],
    },
  ];

  let demoToken = 0;
  async function runConsole(startAt = 0, oneShot = false) {
    const body = $('[data-console-body]'), q = $('[data-console-q]'), run = $('[data-run]');
    if (!body) return;
    const token = ++demoToken;
    let i = startAt, n = 1;
    const alive = () => token === demoToken && body.isConnected;
    while (alive()) {
      const d = DEMOS[i];
      run.textContent = '#' + n++;
      $$('[data-demo]').forEach((b) => b.classList.toggle('on', +b.dataset.demo === i));
      body.innerHTML = '';
      q.textContent = '';
      for (const ch of d.q) { if (!alive()) return; q.textContent += ch; await sleep(reduce ? 0 : 45); }
      await sleep(350);
      const asked = document.createElement('div');
      asked.className = 'c-line c-user';
      asked.innerHTML = `<span class="c-k">you</span><span class="c-v"></span>`;
      asked.querySelector('.c-v').textContent = d.q;
      body.appendChild(asked);
      q.textContent = '';
      for (const [kind, text, res] of d.steps) {
        if (!alive()) return;
        const line = document.createElement('div');
        line.className = `c-line c-${kind}`;
        line.innerHTML = `<span class="c-k">${kind}</span><span class="c-v"></span>${res ? '<span class="c-r"></span>' : ''}`;
        body.appendChild(line);
        const v = line.querySelector('.c-v');
        if (kind === 'answer') {
          for (const w of text.split(' ')) { if (!alive()) return; v.textContent += (v.textContent ? ' ' : '') + w; await sleep(reduce ? 0 : 55); }
        } else {
          line.classList.add('busy');
          v.textContent = text;
          await sleep(reduce ? 0 : 650);
          line.classList.remove('busy');
          if (res) line.querySelector('.c-r').textContent = res;
        }
        await sleep(reduce ? 0 : 260);
      }
      if (oneShot) {
        await sleep(900);
        if (!alive()) return;
        document.getElementById(d.go)?.scrollIntoView({ behavior: reduce ? 'auto' : 'smooth' });
        oneShot = false;
      }
      await sleep(3200);
      i = (i + 1) % DEMOS.length;
    }
  }

  // ------------------------------------------------------------ about
  function about() {
    const e = S.education;
    return `
      ${head('01', 'about.md', 'An engineer who measures', '')}
      <div class="about-grid">
        <div class="about-text reveal">
          ${S.about.map((p) => `<p>${p}</p>`).join('')}
        </div>
        <div class="about-side">
          <div class="glass edu reveal">
            <div class="card-k">education</div>
            <div class="edu-school">${esc(e.school)}</div>
            <div class="edu-meta">${esc(e.degree)} · ${esc(e.years)}</div>
            ${expand(`Core coursework <span class="exp-count">${e.coursework.length}</span>`, `<div class="chips">${e.coursework.map((c) => `<span class="chip">${esc(c)}</span>`).join('')}</div>`)}
          </div>
          <div class="glass reveal">
            <div class="card-k">research interests</div>
            <ul class="interests">${S.interests.map((x) => `<li>${esc(x)}</li>`).join('')}</ul>
          </div>
        </div>
      </div>`;
  }

  // ------------------------------------------------------------ projects
  function projects() {
    return `
      ${head('02', 'projects.ipynb', 'Agents &amp; systems I built', 'Pick one. The diagram below it is drawn from the real code, and a request moves through it in the order the code runs.')}
      <div class="proj-tabs reveal" role="tablist">
        ${S.projects.map((p, i) => `<button type="button" role="tab" class="proj-tab ${i === 0 ? 'on' : ''}" data-proj="${i}" aria-selected="${i === 0}">
            <span class="pt-no">0${i + 1}</span><span class="pt-name">${esc(p.name.split(':')[0])}</span></button>`).join('')}
      </div>
      <div class="proj-stage glass reveal" data-proj-stage></div>`;
  }

  function showProject(i) {
    const p = S.projects[i];
    const stage = $('[data-proj-stage]');
    $$('[data-proj]').forEach((b) => { const on = +b.dataset.proj === i; b.classList.toggle('on', on); b.setAttribute('aria-selected', on); });
    stage.querySelectorAll('.diagram').forEach((d) => d._dispose && d._dispose());
    stage.innerHTML = `
      <div class="proj-top">
        <div>
          <h3 class="proj-name">${esc(p.name)}</h3>
          <div class="chips">${p.stack.map((s) => `<span class="chip chip-accent">${esc(s)}</span>`).join('')}</div>
        </div>
        <div class="proj-links">
          ${p.github ? `<a class="btn btn-sm btn-dark" href="${p.github}" target="_blank" rel="noopener">${ICON.github} Code</a>` : ''}
          ${p.demo ? `<a class="btn btn-sm btn-ghost" href="${p.demo}" target="_blank" rel="noopener">${ICON.ext} ${esc(p.demoLabel || 'Live demo')}</a>` : ''}
        </div>
      </div>
      <ul class="proj-points">${p.points.map((x) => `<li>${esc(x)}</li>`).join('')}</ul>
      <div data-diagram="${p.diagram}"></div>`;
    stage.classList.remove('swap'); void stage.offsetWidth; stage.classList.add('swap');
    window.Diagrams.render(stage.querySelector('[data-diagram]'), p.diagram);
  }

  // ------------------------------------------------------------ research
  function fmt(v, unit) {
    const s = Number.isInteger(v) ? String(v) : (v < 1 ? v.toFixed(3) : v.toFixed(1));
    return s + (unit || '');
  }
  function research() {
    return `
      ${head('03', 'research.md', 'Experiments, with numbers', 'Small experiments I ran inside my projects. Each starts with a question and reports what I measured.')}
      <div class="studies">
      ${S.research.map((r, i) => `
        <article class="glass study reveal">
          <div class="study-head"><span class="study-no">§${i + 1}</span><h3>${esc(r.title)}</h3></div>
          <div class="chips">${r.tags.map((t) => `<span class="chip">${esc(t)}</span>`).join('')}</div>
          <div class="study-label">results</div>
          <div class="charts">
            ${r.charts.map((c) => {
              const top = c.best === 'none' ? NaN : Math.max(...c.bars.map((b) => b[1]));
              return `<figure class="chart"><figcaption>${esc(c.name)}</figcaption>
                ${c.bars.map(([label, v]) => `
                  <div class="bar-row"><span class="bar-label">${esc(label)}</span>
                    <span class="bar-track"><span class="bar-fill ${v === top && c.bars.length > 1 ? 'best' : ''}" style="--w:${Math.max(0.5, (v / c.max) * 100)}%"></span></span>
                    <span class="bar-val">${fmt(v, c.unit)}</span></div>`).join('')}
              </figure>`;
            }).join('')}
          </div>
          ${expand(`Setup &amp; findings <span class="exp-count">${r.findings.length}</span>`, `
            <div class="study-label">setup</div>
            <p class="study-text">${esc(r.setup)}</p>
            <div class="study-label">findings</div>
            <ol class="findings">${r.findings.map((f) => `<li>${esc(f)}</li>`).join('')}</ol>
            <a class="text-link" href="${r.repo}" target="_blank" rel="noopener">${ICON.github} code &amp; full write-up ${ICON.arrow}</a>`)}
        </article>`).join('')}
      </div>`;
  }

  // ------------------------------------------------------------ skills
  function skills() {
    const total = S.skills.reduce((n, g) => n + g.items.length, 0);
    return `
      ${head('04', 'toolbelt.yaml', 'Tools this agent can call', `<span class="mono">tools_loaded = ${total}</span>`)}
      <div class="tool-groups">
        ${S.skills.map((g) => `
          <div class="glass tool-group reveal">
            <div class="card-k">${esc(g.group)}</div>
            <div class="tools">
              ${g.items.map(([n, c]) => `<span class="tool" style="--c:${c}"><i></i>${esc(n)}</span>`).join('')}
            </div>
          </div>`).join('')}
      </div>`;
  }

  // ------------------------------------------------------------ certifications
  function certs() {
    return `
      ${head('05', 'credentials.json', 'Verified credentials', '')}
      <div class="cert-grid">
        ${S.certifications.map((c) => `
          <div class="glass cert reveal">
            <div class="cert-issuer">${esc(c.issuer)}</div>
            <div class="cert-name">${esc(c.name)}</div>
            ${c.url ? `<a class="text-link" href="${c.url}" target="_blank" rel="noopener">verify ${ICON.ext}</a>` : '<span class="cert-none">certificate on request</span>'}
          </div>`).join('')}
      </div>`;
  }

  // ------------------------------------------------------------ contact
  function contact() {
    const form = S.email ? `
      <form class="glass handoff reveal" data-form novalidate>
        <div class="card-k">handoff_to_human()</div>
        <label>your email<input name="email" type="email" required autocomplete="email" placeholder="you@company.com"></label>
        <label>subject<input name="subject" type="text" required placeholder="Internship, project, collaboration…"></label>
        <label>message<textarea name="message" required rows="4" placeholder="Hi Hammad, …"></textarea></label>
        <button class="btn btn-glow" type="submit">Send ${ICON.arrow}</button>
        <div class="form-status" data-status></div>
      </form>` : '';
    return `
      ${head('06', 'contact.py', 'Let’s build something', 'The agent hands off here. A real human reads every message.')}
      <div class="contact-grid">
        <div class="glass reach reveal">
          <div class="card-k">reach me</div>
          ${S.email ? `<a class="reach-line" href="mailto:${esc(S.email)}">${ICON.mail}<span>${esc(S.email)}</span></a>` : ''}
          <a class="reach-line" href="${S.links.linkedin}" target="_blank" rel="noopener">${ICON.linkedin}<span>LinkedIn</span></a>
          <a class="reach-line" href="${S.links.github}" target="_blank" rel="noopener">${ICON.github}<span>github.com/mhd-Hammad</span></a>
          <div class="reach-loc">📍 ${esc(S.location)}</div>
        </div>
        ${form}
      </div>`;
  }

  // ------------------------------------------------------------ mount
  const main = $('[data-main]');
  main.innerHTML = SECTIONS.map((s, i) => `
    <section id="${s.id}" class="sec sec-${s.id} ${i === 0 ? '' : i % 2 ? 'band' : 'band band-alt'}">
      <div class="sec-inner">${s.render()}</div>
    </section>`).join('');
  $('[data-nav]').innerHTML = SECTIONS.slice(1).map((s) => `<a href="#${s.id}" data-link="${s.id}">${badge(s.label)}${s.label}</a>`).join('');
  $('[data-rail]').innerHTML = `<div class="rail-line"><span class="rail-fill"></span></div>` +
    SECTIONS.map((s) => `<a class="rail-node" href="#${s.id}" data-rail-node="${s.id}" tabindex="-1"><i></i><span>${s.label}</span></a>`).join('');

  // typing line
  (function typeLoop() {
    const el = $('[data-typed]'); const lines = S.typing;
    if (reduce) { el.textContent = lines[0]; return; }
    let li = 0, ci = 0, del = false;
    const tick = () => {
      const line = lines[li];
      if (!del) { el.textContent = line.slice(0, ++ci); if (ci === line.length) { del = true; return setTimeout(tick, 1500); } return setTimeout(tick, 50 + Math.random() * 40); }
      el.textContent = line.slice(0, --ci);
      if (ci === 0) { del = false; li = (li + 1) % lines.length; return setTimeout(tick, 300); }
      setTimeout(tick, 24);
    };
    tick();
  })();

  // console demo
  runConsole(0);
  $('[data-chips]').addEventListener('click', (e) => {
    const b = e.target.closest('[data-demo]');
    if (b) runConsole(+b.dataset.demo, true);
  });

  // expand / collapse
  document.addEventListener('click', (e) => {
    const b = e.target.closest('.exp-btn');
    if (!b) return;
    const box = b.parentElement, open = !box.classList.contains('open');
    box.classList.toggle('open', open);
    b.setAttribute('aria-expanded', String(open));
  });

  // projects
  showProject(0);
  $('.proj-tabs').addEventListener('click', (e) => { const b = e.target.closest('[data-proj]'); if (b) showProject(+b.dataset.proj); });

  // reveal on scroll + bars
  const revealer = new IntersectionObserver((ents) => ents.forEach((en) => {
    if (en.isIntersecting) { en.target.classList.add('in'); revealer.unobserve(en.target); }
  }), { threshold: 0.12 });
  $$('.reveal, .chart').forEach((el) => revealer.observe(el));

  // active section -> nav + progress rail
  const ids = SECTIONS.map((s) => s.id);
  const onScroll = () => {
    const y = window.scrollY + window.innerHeight * 0.35;
    let cur = ids[0];
    ids.forEach((id) => { const el = document.getElementById(id); if (el.offsetTop <= y) cur = id; });
    $$('[data-link]').forEach((a) => a.classList.toggle('on', a.dataset.link === cur));
    const idx = ids.indexOf(cur);
    $$('[data-rail-node]').forEach((n, i) => { n.classList.toggle('done', i < idx); n.classList.toggle('on', i === idx); });
    const max = document.documentElement.scrollHeight - window.innerHeight;
    $('.rail-fill').style.height = `${Math.min(100, (window.scrollY / Math.max(1, max)) * 100)}%`;
    $('.nav').classList.toggle('scrolled', window.scrollY > 10);
  };
  window.addEventListener('scroll', onScroll, { passive: true });
  onScroll();

  // switch the nav to the menu button whenever the links don't fit (works for any font / zoom level)
  const navEl = $('.nav'), linksEl = $('[data-nav]');
  function fitNav() {
    document.body.classList.remove('nav-compact');
    const tooWide = linksEl.scrollWidth > linksEl.clientWidth + 1 || navEl.scrollWidth > navEl.clientWidth + 1;
    document.body.classList.toggle('nav-compact', tooWide);
    if (!tooWide) document.body.classList.remove('menu-open');
  }
  window.addEventListener('resize', fitNav);
  if (document.fonts && document.fonts.ready) document.fonts.ready.then(fitNav);
  fitNav();

  // mobile menu
  const burger = $('[data-burger]');
  burger.addEventListener('click', () => {
    const open = !document.body.classList.contains('menu-open');
    document.body.classList.toggle('menu-open', open);
    burger.setAttribute('aria-expanded', String(open));
  });
  $('[data-nav]').addEventListener('click', () => { document.body.classList.remove('menu-open'); burger.setAttribute('aria-expanded', 'false'); });

  // theme
  const tbtn = $('[data-theme-toggle]');
  const curTheme = () => (document.documentElement.className.includes('light') ? 'light' : 'dark');
  const paintToggle = () => { tbtn.innerHTML = curTheme() === 'dark' ? ICON.sun : ICON.moon; };
  tbtn.addEventListener('click', () => {
    const t = curTheme() === 'dark' ? 'light' : 'dark';
    document.documentElement.className = 'theme-' + t;
    try { localStorage.setItem('theme2', t); } catch (e) { /* private mode */ }
    paintToggle();
    window.Swarm && window.Swarm.recolor();
  });
  paintToggle();

  // contact form -> opens the visitor's email app
  const f = $('[data-form]');
  if (f) f.addEventListener('submit', (ev) => {
    ev.preventDefault();
    const st = $('[data-status]');
    const d = Object.fromEntries(new FormData(f));
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(d.email || '')) { st.textContent = 'Please enter a valid email address.'; return; }
    if (!d.subject.trim() || !d.message.trim()) { st.textContent = 'Please fill in the subject and message.'; return; }
    location.href = `mailto:${S.email}?subject=${encodeURIComponent(d.subject)}&body=${encodeURIComponent(`${d.message}\n\nFrom: ${d.email}`)}`;
    st.textContent = 'Opening your email app…';
  });

  // ------------------------------------------------------------ CV viewer
  const modal = $('[data-cv-modal]'), view = $('[data-cv-view]');
  let lastFocus = null;
  // The CV is drawn as a paper page from the same data as the site, so it looks the
  // same on every device (phones can't show PDFs inline). The real PDF is one click away.
  function cvPaper() {
    const e = S.education;
    const sec = (t, body) => `<h4>${t}</h4>${body}`;
    const link = (href, label) => `<a href="${href}" target="_blank" rel="noopener">${label}</a>`;
    return `
      <article class="paper">
        <header class="p-head">
          <h3>${esc(S.name)}</h3>
          <div class="p-role">${esc(S.role)}</div>
          <div class="p-contact">
            ${S.email ? `<a href="mailto:${esc(S.email)}">${esc(S.email)}</a><span>|</span>` : ''}
            ${link(S.links.linkedin, 'LinkedIn')}<span>|</span>${link(S.links.github, 'GitHub')}<span>|</span>${link(S.links.portfolio, 'Portfolio')}<span>|</span>${esc(S.location)}
          </div>
        </header>
        ${sec('Summary', `<p>AI/ML engineering student who builds LLM applications end to end: multi-agent systems with LangGraph, RAG pipelines with hybrid search, and MCP servers, served through FastAPI and React. I focus on safety, tracing, and measuring results. I'm passionate about learning, and I like to experiment with new tools and ideas.</p>`)}
        ${sec('Education', `<div class="p-row"><b>${esc(e.school)}</b><span>${esc(e.years)}</span></div>
          <div class="p-row p-sub"><i>${esc(e.degree)}</i><i>Ongoing</i></div>
          <ul><li>Core coursework: ${e.coursework.map(esc).join(', ')}.</li></ul>`)}
        ${sec('Technical Skills', `<div class="p-skills">${S.skills.map((g) => `<div><b>${esc(g.group)}:</b> ${g.items.map((x) => esc(x[0])).join(', ')}</div>`).join('')}</div>`)}
        ${sec('Projects', S.projects.map((p) => `
          <div class="p-row"><span><b>${esc(p.name)}</b> | <i>${p.stack.map(esc).join(', ')}</i></span>
            <span>${p.demo ? link(p.demo, esc(p.demoLabel || 'Live Demo')) + ' | ' : ''}${link(p.github, 'GitHub')}</span></div>
          <ul>${p.points.map((x) => `<li>${esc(x)}</li>`).join('')}</ul>`).join(''))}
        ${sec('Certifications', `<ul>${S.certifications.map((c) => `<li>${esc(c.name)} – ${esc(c.issuer)}${c.url ? ' | ' + link(c.url, 'Credential') : ''}</li>`).join('')}</ul>`)}
      </article>`;
  }
  function openCV() {
    lastFocus = document.activeElement;
    if (!view.dataset.ready) { view.innerHTML = cvPaper(); view.dataset.ready = '1'; }
    view.scrollTop = 0;
    modal.hidden = false;
    setZoom(fitZoom());
    requestAnimationFrame(() => modal.classList.add('open'));
    document.body.classList.add('no-scroll');
    $('[data-cv-close].icon-btn').focus();
  }
  function closeCV() {
    modal.classList.remove('open');
    document.body.classList.remove('no-scroll');
    setTimeout(() => { modal.hidden = true; }, reduce ? 0 : 250);
    if (lastFocus) lastFocus.focus();
  }
  document.addEventListener('click', (e) => {
    if (e.target.closest('[data-cv-open]')) { e.preventDefault(); openCV(); }
    else if (e.target.closest('[data-cv-close]')) closeCV();
  });
  // zoom like a PDF viewer: the page opens at "fit width", − / + step through levels,
  // and the % label returns to fit. When zoomed past the panel width, the page scrolls sideways.
  const LEVELS = [0.5, 0.67, 0.75, 0.8, 0.9, 1, 1.1, 1.25, 1.5, 1.75, 2];
  const PAGE_W = 820;
  const zoomVal = $('[data-zoom-val]');
  let z = 1;
  const fitZoom = () => {
    if (window.matchMedia('(max-width: 760px)').matches) return 1; // phones reflow the text instead
    const avail = view.clientWidth - 40;
    return Math.max(LEVELS[0], Math.min(1, avail / PAGE_W));
  };
  function setZoom(next) {
    z = Math.max(LEVELS[0], Math.min(LEVELS[LEVELS.length - 1], next));
    view.style.setProperty('--z', z);
    zoomVal.textContent = Math.round(z * 100) + '%';
    $('[data-zoom="-1"]').disabled = z <= LEVELS[0] + 1e-6;
    $('[data-zoom="1"]').disabled = z >= LEVELS[LEVELS.length - 1] - 1e-6;
  }
  const stepZoom = (dir) => {
    const next = dir > 0 ? LEVELS.find((l) => l > z + 1e-6) : [...LEVELS].reverse().find((l) => l < z - 1e-6);
    if (next !== undefined) setZoom(next);
  };
  $('.cv-zoom').addEventListener('click', (e) => {
    const b = e.target.closest('[data-zoom]');
    if (b) stepZoom(+b.dataset.zoom);
    else if (e.target.closest('[data-zoom-val]')) setZoom(fitZoom());
  });


  document.addEventListener('keydown', (e) => {
    if (modal.hidden || e.ctrlKey || e.metaKey) return;
    if (e.key === 'Escape') closeCV();
    else if (e.key === '+' || e.key === '=') { e.preventDefault(); stepZoom(1); }
    else if (e.key === '-') { e.preventDefault(); stepZoom(-1); }
    else if (e.key === '0') setZoom(fitZoom());
  });
})();
