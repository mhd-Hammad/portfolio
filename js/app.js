// App shell: explorer, tabs, routing, themes and the page views.
(function () {
  const S = window.SITE;
  const reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  const $ = (sel, root = document) => root.querySelector(sel);
  const esc = (s) => String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

  // ------------------------------------------------------------ icons
  const ICON = {
    github: '<svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M12 .5C5.65.5.5 5.65.5 12a11.5 11.5 0 0 0 7.86 10.92c.58.1.79-.25.79-.56v-2c-3.2.7-3.87-1.37-3.87-1.37-.52-1.33-1.28-1.69-1.28-1.69-1.05-.72.08-.7.08-.7 1.16.08 1.77 1.19 1.77 1.19 1.03 1.77 2.7 1.26 3.36.96.1-.75.4-1.26.73-1.55-2.55-.29-5.24-1.28-5.24-5.68 0-1.25.45-2.28 1.19-3.08-.12-.29-.52-1.46.11-3.05 0 0 .97-.31 3.17 1.18a11 11 0 0 1 5.77 0c2.2-1.49 3.17-1.18 3.17-1.18.63 1.59.23 2.76.11 3.05.74.8 1.19 1.83 1.19 3.08 0 4.41-2.69 5.39-5.26 5.67.41.36.78 1.06.78 2.14v3.17c0 .31.21.67.8.56A11.5 11.5 0 0 0 23.5 12C23.5 5.65 18.35.5 12 .5Z"/></svg>',
    linkedin: '<svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M20.45 20.45h-3.56v-5.57c0-1.33-.02-3.04-1.85-3.04-1.86 0-2.14 1.45-2.14 2.94v5.67H9.35V9h3.41v1.56h.05c.48-.9 1.64-1.85 3.37-1.85 3.6 0 4.27 2.37 4.27 5.46v6.28ZM5.34 7.43a2.06 2.06 0 1 1 0-4.13 2.06 2.06 0 0 1 0 4.13ZM7.12 20.45H3.56V9h3.56v11.45ZM22.22 0H1.77C.79 0 0 .77 0 1.73v20.54C0 23.23.79 24 1.77 24h20.45c.98 0 1.78-.77 1.78-1.73V1.73C24 .77 23.2 0 22.22 0Z"/></svg>',
    mail: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true"><rect x="2.5" y="4.5" width="19" height="15" rx="2.5"/><path d="m3.5 6.5 8.5 6.5 8.5-6.5"/></svg>',
    ext: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true"><path d="M14 4h6v6M20 4l-9 9M18 14v5a1 1 0 0 1-1 1H5a1 1 0 0 1-1-1V7a1 1 0 0 1 1-1h5"/></svg>',
  };

  function socialLinks() {
    const out = [
      `<a class="social" href="${S.links.github}" target="_blank" rel="noopener" title="GitHub" aria-label="GitHub">${ICON.github}</a>`,
      `<a class="social" href="${S.links.linkedin}" target="_blank" rel="noopener" title="LinkedIn" aria-label="LinkedIn">${ICON.linkedin}</a>`,
    ];
    if (S.email) out.push(`<a class="social" href="mailto:${esc(S.email)}" title="Email" aria-label="Email">${ICON.mail}</a>`);
    return out.join('');
  }

  // ------------------------------------------------------------ routes
  const ROUTES = [
    { path: 'home', file: 'home.py', fi: 'py', view: viewHome },
    { path: 'about', file: 'about.md', fi: 'md', view: viewAbout },
    { path: 'skills', file: 'skills.yaml', fi: 'yaml', view: viewSkills },
    { path: 'projects', file: 'projects.ipynb', fi: 'nb', view: viewProjects },
    { path: 'research', file: 'research.md', fi: 'md', view: viewResearch },
    { path: 'certifications', file: 'certifications.json', fi: 'json', view: viewCerts },
    { path: 'contact', file: 'contact.py', fi: 'py', view: viewContact },
  ];
  const CV_ROUTE = { path: 'cv', file: 'cv.pdf', fi: 'pdf', view: viewCV, closable: true };
  let cvOpen = false;
  let cvAvailable = null; // null = unknown yet

  const routes = () => (cvOpen ? [...ROUTES, CV_ROUTE] : ROUTES);
  const current = () => {
    const p = (location.hash.replace(/^#\/?/, '') || 'home').split('?')[0];
    if (p === 'cv') { cvOpen = true; return CV_ROUTE; }
    return ROUTES.find((r) => r.path === p) || ROUTES[0];
  };

  // ------------------------------------------------------------ shell
  const pageEl = $('[data-page]');
  const explorer = $('.explorer');
  const burger = $('.hamburger');

  function renderShell(active) {
    const fileHtml = (r) => `<a class="file ${r === active ? 'active' : ''}" href="#/${r.path}"><span class="fi fi-${r.fi}"></span>${r.file}</a>`;
    $('[data-files]').innerHTML = routes().map(fileHtml).join('');
    $('[data-tabs]').innerHTML = routes().map((r) => `
      <a class="tab ${r === active ? 'active' : ''}" href="#/${r.path}" role="tab" aria-selected="${r === active}">
        <span class="fi fi-${r.fi}"></span>${r.file}${r.closable ? '<button class="x" type="button" data-close-cv aria-label="Close CV"><svg viewBox="0 0 24 24" width="12" height="12" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round"><path d="M6 6l12 12M18 6 6 18"/></svg></button>' : ''}
      </a>`).join('') + '<div class="tabs-fill"></div>';
    $('[data-crumbs]').innerHTML = `portfolio › <b>${active.file}</b>`;
    document.querySelectorAll('[data-socials], [data-socials-sm]').forEach((n) => { n.innerHTML = socialLinks(); });
  }

  function render() {
    const r = current();
    renderShell(r);
    pageEl.querySelectorAll('.diagram').forEach((d) => d._dispose && d._dispose());
    pageEl.innerHTML = '';
    const wrap = document.createElement('div');
    wrap.className = 'page-in';
    wrap.style.minHeight = '100%';
    pageEl.appendChild(wrap);
    r.view(wrap);
    pageEl.scrollTop = 0;
    const at = document.querySelector('.tab.active');
    if (at) at.scrollIntoView({ block: 'nearest', inline: 'nearest' });
    document.title = `${r.file} · ${S.name}`;
    explorer.classList.remove('open');
    burger.classList.remove('open');
    burger.setAttribute('aria-expanded', 'false');
  }

  document.addEventListener('click', (ev) => {
    if (ev.target.closest('[data-close-cv]')) {
      ev.preventDefault(); ev.stopPropagation();
      cvOpen = false;
      location.hash = '#/home';
      render();
    }
    if (ev.target.closest('[data-open-cv]')) {
      ev.preventDefault();
      cvOpen = true;
      location.hash = '#/cv';
    }
  });
  window.addEventListener('hashchange', render);

  $('.folder').addEventListener('click', (e) => {
    const btn = e.currentTarget;
    const open = btn.getAttribute('aria-expanded') !== 'true';
    btn.setAttribute('aria-expanded', String(open));
    $('[data-files]').hidden = !open;
  });
  burger.addEventListener('click', () => {
    const open = !explorer.classList.contains('open');
    explorer.classList.toggle('open', open);
    burger.classList.toggle('open', open);
    burger.setAttribute('aria-expanded', String(open));
  });

  // ------------------------------------------------------------ themes
  const THEMES = ['dark', 'blue', 'light'];
  const themeName = $('[data-theme-name]');
  const dialog = $('[data-theme-dialog]');
  function getTheme() { try { return localStorage.getItem('theme') || 'dark'; } catch (e) { return 'dark'; } }
  function setTheme(t) {
    document.documentElement.className = 'theme-' + t;
    try { localStorage.setItem('theme', t); } catch (e) { /* private mode */ }
    themeName.textContent = t;
    renderThemeOpts();
  }
  function renderThemeOpts() {
    const cur = getTheme();
    $('[data-theme-opts]').innerHTML = THEMES.map((t) => `<button class="btn btn-sm" type="button" data-theme="${t}" ${t === cur ? 'disabled' : ''}>${t}</button>`).join('');
  }
  $('[data-theme-btn]').addEventListener('click', () => { dialog.hidden = !dialog.hidden; });
  $('[data-theme-close]').addEventListener('click', () => { dialog.hidden = true; });
  $('[data-theme-opts]').addEventListener('click', (e) => {
    const b = e.target.closest('[data-theme]');
    if (b) { setTheme(b.dataset.theme); dialog.hidden = true; }
  });
  themeName.textContent = getTheme();
  renderThemeOpts();

  // ------------------------------------------------------------ CV helpers
  function cvButtons(small) {
    const cls = small ? 'btn btn-sm' : 'btn';
    const dl = `<a class="${cls}" href="${S.cvPath}" download="Muhammad_Hammad_CV.pdf">Download CV</a>`;
    return small ? dl : `${dl}<button class="btn btn-2" type="button" data-cv-open>Open CV</button>`;
  }
  fetch(S.cvPath, { method: 'HEAD' })
    .then((r) => { cvAvailable = r.ok; })
    .catch(() => { cvAvailable = false; })
    .finally(() => { if (['home', 'skills', 'projects', 'cv'].includes(current().path)) render(); });

  // ------------------------------------------------------------ views
  function viewHome(root) {
    root.innerHTML = `
      <div class="home">
        <div class="home-text"><div>
          <p class="hello"><span class="deco">&gt;&gt;&gt;</span>Hi 👋 my name is</p>
          <h1 class="my-name">${esc(S.name)} <span class="hl">()</span></h1>
          <span class="typing"><span data-typed></span><span class="caret"></span></span>
          <div class="home-actions">${cvButtons(false)}</div>
        </div></div>
        <div class="home-art">${S.photo ? `<img src="${esc(S.photo)}" alt="${esc(S.name)}" loading="lazy">` : neuralNet()}</div>
      </div>`;
    typeLoop(root.querySelector('[data-typed]'), S.typing);
  }

  let typingTimer = 0;
  function typeLoop(el, lines) {
    clearTimeout(typingTimer);
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) { el.textContent = lines[0]; return; }
    let li = 0, ci = 0, deleting = false;
    const tick = () => {
      if (!el.isConnected) return;
      const line = lines[li];
      if (!deleting) {
        ci++;
        el.textContent = line.slice(0, ci);
        if (ci === line.length) { deleting = true; typingTimer = setTimeout(tick, 1400); return; }
        typingTimer = setTimeout(tick, 55 + Math.random() * 45);
      } else {
        ci--;
        el.textContent = line.slice(0, ci);
        if (ci === 0) { deleting = false; li = (li + 1) % lines.length; typingTimer = setTimeout(tick, 350); return; }
        typingTimer = setTimeout(tick, 28);
      }
    };
    tick();
  }

  // decorative neural network drawn in place of a photo
  function neuralNet() {
    const layers = [3, 5, 5, 2];
    const xs = [60, 190, 320, 440], Hh = 420;
    const pos = layers.map((n, i) => Array.from({ length: n }, (_, j) => [xs[i], (Hh / (n + 1)) * (j + 1)]));
    let edges = '', pulses = '', nodes = '';
    let k = 0;
    for (let i = 0; i < pos.length - 1; i++) {
      pos[i].forEach(([x1, y1]) => pos[i + 1].forEach(([x2, y2]) => {
        edges += `<line class="nn-edge" x1="${x1}" y1="${y1}" x2="${x2}" y2="${y2}"/>`;
        if ((k++ * 7) % 5 === 0) pulses += `<path class="nn-pulse" d="M${x1},${y1} L${x2},${y2}" style="animation-delay:${(k * 0.37) % 2.8}s"/>`;
      }));
    }
    pos.forEach((layer, i) => layer.forEach(([x, y], j) => {
      const hot = (i + j) % 2 === 0 ? ' hot' : '';
      const out = i === pos.length - 1 ? ' out' : '';
      nodes += `<circle class="nn-node${hot}${out}" cx="${x}" cy="${y}" r="${i === pos.length - 1 ? 13 : 11}" style="animation-delay:${(i * 0.5 + j * 0.3).toFixed(1)}s"/>`;
    }));
    const labels = ['query', 'retrieve', 'reason', 'answer'].map((t, i) => `<text class="nn-label" x="${xs[i]}" y="${Hh + 26}" text-anchor="middle">${t}</text>`).join('');
    return `<svg viewBox="0 0 500 460" role="img" aria-label="Animated neural network">${edges}${pulses}${nodes}${labels}</svg>`;
  }

  function viewAbout(root) {
    const e = S.education;
    root.innerHTML = `
      <div class="about">
        <div>
          <div class="deco">class AboutMe:</div>
          <div class="deco ind1">"""</div>
          <h1 class="ind2">Hello,</h1>
          ${S.about.map((p) => `<p class="ind2">${p}</p>`).join('')}
          <div class="deco ind1">"""</div>
          <div class="deco ind1" style="margin-top:14px">education = {</div>
          <div class="edu ind2">
            <div class="edu-school">${esc(e.school)}</div>
            <div class="edu-meta">${esc(e.degree)} · ${esc(e.years)}</div>
            <div class="chips">${e.coursework.map((c) => `<span class="chip">${esc(c)}</span>`).join('')}</div>
          </div>
          <div class="deco ind1">}</div>
          <div class="deco ind1" style="margin-top:14px">research_interests = [</div>
          <ul class="interests ind2">${S.interests.map((x) => `<li>${esc(x)}</li>`).join('')}</ul>
          <div class="deco ind1">]</div>
          <p class="ind2 about-more">See the measured results on <a href="#/research">research.md</a>.</p>
        </div>
      </div>`;
  }

  const ABBR = { PostgreSQL: 'PG', SQLite: 'SQ', 'Scikit-Learn': 'SK', 'REST APIs': 'API', 'Lakera Guard': 'LK', 'Llama Guard': 'LG', LangGraph: 'LGr', RAG: 'RAG', MCP: 'MCP', AWS: 'AWS' };
  function initials(name) {
    if (ABBR[name]) return ABBR[name];
    const caps = name.match(/[A-Z]/g) || [];
    if (caps.length >= 2 && !name.includes(' ')) return caps.slice(0, 2).join('');
    const parts = name.replace(/[^A-Za-z0-9 .+-]/g, ' ').split(/[\s.-]+/).filter(Boolean);
    if (parts.length === 1) return parts[0].slice(0, 2);
    return (parts[0][0] + parts[1][0]).toUpperCase();
  }
  const lightColors = ['#F7DF1E', '#61DAFB', '#F7931E', '#FF9900', '#fbbf24', '#a3a3a3'];

  function viewSkills(root) {
    root.innerHTML = `
      <div class="page-title"><span class="deco">#</span><h2>Professional <span class="hl">Skillset</span></h2></div>
      ${S.skills.map((g) => `
        <div class="skill-group"><span class="deco">${esc(slug(g.group))}:</span></div>
        <div class="grid">
          ${g.items.map(([n, c]) => `
            <div class="card skill">
              <div class="logo ${lightColors.includes(c) ? 'dark-ink' : ''}" style="--c:${c}">${esc(initials(n))}</div>
              <div><div class="skill-name">${esc(n)}</div><div class="skill-sub">${esc(g.group)}</div></div>
            </div>`).join('')}
        </div>`).join('')}
      <div class="more"><i>More information</i>${cvButtons(true)}</div>`;
  }
  const slug = (s) => s.toLowerCase().replace(/[^a-z0-9]+/g, '_').replace(/^_|_$/g, '');

  function viewProjects(root) {
    root.innerHTML = `
      <div class="page-title"><span class="deco">#</span><h2>My <span class="hl">Projects</span></h2></div>
      ${S.projects.map((p, i) => `
        <div class="nb-cell">
          <div class="nb-gutter">In [${i + 1}]:</div>
          <div class="card nb-in">
            <div class="proj-head">
              <h3 class="proj-name">${esc(p.name)}</h3>
              <div class="proj-links">
                ${p.github ? `<a class="plink" href="${p.github}" target="_blank" rel="noopener">${ICON.github} Visit project</a>` : ''}
                ${p.demo ? `<a class="plink alt" href="${p.demo}" target="_blank" rel="noopener">${ICON.ext} ${esc(p.demoLabel || 'Live demo')}</a>` : ''}
              </div>
            </div>
            <div class="stack"><span class="stack-label">Main stack:</span><div class="chips">${p.stack.map((s) => `<span class="chip chip-accent">${esc(s)}</span>`).join('')}</div></div>
            <ul class="proj-points">${p.points.map((x) => `<li>${esc(x)}</li>`).join('')}</ul>
          </div>
        </div>
        <div class="nb-cell">
          <div class="nb-gutter out">Out[${i + 1}]:</div>
          <div data-diagram="${p.diagram}"></div>
        </div>`).join('')}
      <div class="more"><i>More information</i>${cvButtons(true)}</div>`;
    root.querySelectorAll('[data-diagram]').forEach((d) => window.Diagrams.render(d, d.dataset.diagram));
  }

  function fmt(v, unit) {
    const s = Number.isInteger(v) ? String(v) : (v < 1 ? v.toFixed(3) : v.toFixed(1));
    return s + (unit || '');
  }

  function viewResearch(root) {
    root.innerHTML = `
      <div class="page-title"><span class="deco">#</span><h2>Research &amp; <span class="hl">Experiments</span></h2></div>
      <p class="research-intro">Small experiments I ran inside my projects. Each one starts with a question and reports the numbers I measured.</p>
      ${S.research.map((r, i) => `
        <article class="card study">
          <div class="study-head">
            <span class="study-no">§${i + 1}</span>
            <h3>${esc(r.title)}</h3>
          </div>
          <div class="chips study-tags">${r.tags.map((t) => `<span class="chip">${esc(t)}</span>`).join('')}</div>
          <div class="study-label">## Setup</div>
          <p class="study-text">${esc(r.setup)}</p>
          <div class="study-label">## Results</div>
          <div class="charts">
            ${r.charts.map((c) => {
              const top = c.best === 'none' ? NaN : Math.max(...c.bars.map((b) => b[1]));
              return `
              <figure class="chart">
                <figcaption>${esc(c.name)}</figcaption>
                ${c.bars.map(([label, v]) => `
                  <div class="bar-row">
                    <span class="bar-label">${esc(label)}</span>
                    <span class="bar-track"><span class="bar-fill ${v === top && c.bars.length > 1 ? 'best' : ''}" style="--w:${Math.max(0.5, (v / c.max) * 100)}%"></span></span>
                    <span class="bar-val">${fmt(v, c.unit)}</span>
                  </div>`).join('')}
              </figure>`;
            }).join('')}
          </div>
          <div class="study-label">## Findings</div>
          <ol class="findings">${r.findings.map((f) => `<li>${esc(f)}</li>`).join('')}</ol>
          <a class="plink" href="${r.repo}" target="_blank" rel="noopener">${ICON.github} Code &amp; full write-up</a>
        </article>`).join('')}`;

    // grow the bars when each chart scrolls into view
    const io = new IntersectionObserver((entries) => entries.forEach((en) => {
      if (en.isIntersecting) { en.target.classList.add('in'); io.unobserve(en.target); }
    }), { threshold: 0.3 });
    root.querySelectorAll('.chart').forEach((c) => io.observe(c));
  }

  function viewCerts(root) {
    root.innerHTML = `
      <div class="page-title"><span class="deco">#</span><h2>Licenses &amp; <span class="hl">Certifications</span></h2></div>
      <div class="json">
        <div><span class="p">{</span> <span class="k">"certifications"</span><span class="p">: [</span></div>
        ${S.certifications.map((c, i) => `
          <div class="cert">
            <span class="p">{ </span><span class="k">"name"</span><span class="p">: </span><span class="s">"${esc(c.name)}"</span><span class="p">,</span><br>
            &nbsp;&nbsp;<span class="k">"issuer"</span><span class="p">: </span><span class="s">"${esc(c.issuer)}"</span>${c.url ? `<span class="p">,</span><br>
            &nbsp;&nbsp;<span class="k">"credential"</span><span class="p">: </span><a href="${c.url}" target="_blank" rel="noopener">"show credential ↗"</a>` : ''}
            <span class="p"> }${i < S.certifications.length - 1 ? ',' : ''}</span>
          </div>`).join('')}
        <div><span class="p">] }</span></div>
      </div>`;
  }

  function viewContact(root) {
    const form = S.email ? `
      <form class="code-form" data-form novalidate>
        <div class="ln"><span class="hl">contact_me</span> <span>= {</span></div>
        <div class="ln in"><span>"email":</span><input name="email" type="email" required aria-label="Your email" autocomplete="email"></div>
        <div class="ln in"><span>"subject":</span><input name="subject" type="text" required aria-label="Subject"></div>
        <div class="ln in"><span>"message":</span><textarea name="message" required aria-label="Message"></textarea></div>
        <div class="ln"><button class="btn btn-sm" type="submit">send()</button></div>
        <div class="ln"><span>}</span></div>
        <div class="form-status" data-status></div>
      </form>` : `
      <div class="code-form">
        <div class="ln"><span class="hl">contact_me</span> <span>= {</span></div>
        <div class="ln in"><span>"linkedin":</span><a href="${S.links.linkedin}" target="_blank" rel="noopener">"message me ↗"</a></div>
        <div class="ln in"><span>"github":</span><a href="${S.links.github}" target="_blank" rel="noopener">"mhd-Hammad ↗"</a></div>
        <div class="ln"><span>}</span></div>
      </div>`;
    root.innerHTML = `
      <div class="page-title"><span class="deco">#</span><h2>Get in Touch<span class="hl"> - Contact Me</span></h2></div>
      <div class="contact">
        <div class="find-me">
          <h3>FIND ME ON</h3>
          <p>Please don't hesitate to reach out <span class="hl">and connect.</span></p>
          <div class="social-grid">${socialLinks()}</div>
        </div>
        ${form}
      </div>`;
    const f = root.querySelector('[data-form]');
    if (f) f.addEventListener('submit', (ev) => {
      ev.preventDefault();
      const st = root.querySelector('[data-status]');
      const d = Object.fromEntries(new FormData(f));
      if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(d.email || '')) { st.textContent = '⚠ Please enter a valid email address.'; return; }
      if (!d.subject.trim() || !d.message.trim()) { st.textContent = '⚠ Please fill in the subject and message.'; return; }
      const body = `${d.message}\n\nFrom: ${d.email}`;
      location.href = `mailto:${S.email}?subject=${encodeURIComponent(d.subject)}&body=${encodeURIComponent(body)}`;
      st.textContent = 'Opening your email app…';
    });
  }

  function viewCV(root) {
    if (cvAvailable === false) {
      root.innerHTML = `<div class="cv-missing"><p>The CV PDF isn't uploaded yet.</p><p>It will appear here once <code>${esc(S.cvPath)}</code> is added to the site.</p><a class="btn btn-sm" href="${S.links.linkedin}" target="_blank" rel="noopener">View LinkedIn instead</a></div>`;
      return;
    }
    root.innerHTML = `
      <div class="cv-wrap">
        <div><a class="btn btn-sm" href="${S.cvPath}" download="Muhammad_Hammad_CV.pdf">Download CV</a></div>
        <iframe src="${S.cvPath}#view=FitH" title="CV of ${esc(S.name)}"></iframe>
      </div>`;
  }

  render();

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
        ${sec('Summary', `<p>AI/ML engineering student who builds LLM applications end to end: multi-agent systems with LangGraph, Retrieval-Augmented Generation (RAG) pipelines with hybrid search, and Model Context Protocol (MCP) servers, served through FastAPI and React. I focus on safety, tracing, and measuring results. Seeking an AI engineering internship to build and evaluate LLM systems.</p>`)}
        ${sec('Education', `<div class="p-row"><b>${esc(e.school)}</b><span>${esc(e.years)} (Ongoing)</span></div>
          <div class="p-row p-sub"><i>${esc(e.degree)}</i><b>CGPA: 3.54 / 4.00</b></div>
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
