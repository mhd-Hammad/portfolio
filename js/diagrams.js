// Animated architecture diagrams.
// Each diagram is drawn from the project's real source code: node names are the
// actual files and LangGraph node names, and the animation follows one request
// through the system in the same order the code runs it.

(function () {
  const NS = 'http://www.w3.org/2000/svg';
  const W = 140, H = 56;                       // node size
  const col = (c) => 20 + c * 165;             // 6 columns
  const row = (r) => 30 + r * 110;             // 4 rows
  const SPEED = 0.42;                          // px per ms for the moving packet
  const ICONS = {
    pause: '<svg viewBox="0 0 24 24" fill="currentColor"><rect x="6" y="5" width="4" height="14" rx="1"/><rect x="14" y="5" width="4" height="14" rx="1"/></svg>',
    play: '<svg viewBox="0 0 24 24" fill="currentColor"><path d="M8 5.5v13a1 1 0 0 0 1.5.86l10.5-6.5a1 1 0 0 0 0-1.72L9.5 4.64A1 1 0 0 0 8 5.5Z"/></svg>',
    replay: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"><path d="M4 12a8 8 0 1 0 2.4-5.7"/><path d="M4 4v4.5h4.5"/></svg>',
  };

  // ---------------------------------------------------------------- diagrams
  const D = {};

  D.immigration = {
    title: 'retrieval/graph.py · build_graph()',
    height: 490,
    tracer: 'langfuse',
    nodes: [
      { id: 'ui', c: 0, r: 0, t: 'React UI', s: 'Vite + TypeScript', k: 'ui' },
      { id: 'api', c: 1, r: 0, t: 'FastAPI', s: 'api/main.py · stream', k: 'api' },
      { id: 'mask', c: 2, r: 0, t: 'mask_pii', s: 'GLiNER on ONNX', k: 'guard' },
      { id: 'rewrite', c: 3, r: 0, t: 'rewrite', s: 'standalone question', k: 'node', llm: true },
      { id: 'check', c: 4, r: 0, t: 'check_input', s: 'scope check', k: 'guard', llm: true },
      { id: 'refuse', c: 5, r: 0, t: 'refuse', s: 'out of scope', k: 'guard' },
      { id: 'qdrant', c: 0, r: 1, t: 'Qdrant', s: 'laws · cases', k: 'store' },
      { id: 'cases', c: 1, r: 1, t: 'search_cases', s: 'decisions citing them', k: 'node' },
      { id: 'parents', c: 2, r: 1, t: 'add_parents', s: 'parent clauses', k: 'node' },
      { id: 'laws', c: 3, r: 1, t: 'search_laws', s: 'hybrid + rerank', k: 'node' },
      { id: 'cites', c: 4, r: 1, t: 'read_citations', s: 'clauses named in it', k: 'node' },
      { id: 'langfuse', c: 5, r: 1, t: 'Langfuse', s: 'one trace / question', k: 'store' },
      { id: 'coverage', c: 1, r: 2, t: 'coverage_check', s: 'do sources cover it?', k: 'guard' },
      { id: 'format', c: 2, r: 2, t: 'format_sources', s: '[L1] [C1] tags', k: 'node' },
      { id: 'generate', c: 3, r: 2, t: 'generate', s: 'answer from sources', k: 'node', llm: true },
      { id: 'tags', c: 4, r: 2, t: 'check_tags', s: 'drop unknown tags', k: 'guard' },
      { id: 'general', c: 2, r: 3, t: 'general', s: 'labelled background', k: 'node', llm: true },
      { id: 'remember', c: 4, r: 3, t: 'remember', s: 'save the turn', k: 'node' },
      { id: 'pg', c: 5, r: 3, t: 'PostgreSQL', s: 'chat memory', k: 'store' },
    ],
    edges: [
      { id: 'ui-api', a: 'ui', b: 'api' },
      { id: 'api-mask', a: 'api', b: 'mask' },
      { id: 'mask-rewrite', a: 'mask', b: 'rewrite' },
      { id: 'rewrite-check', a: 'rewrite', b: 'check' },
      { id: 'check-refuse', a: 'check', b: 'refuse', dash: true, label: 'blocked', labelAt: [col(5) - 12.5, row(0) - 8] },
      { id: 'check-cites', a: 'check', b: 'cites' },
      { id: 'cites-laws', a: 'cites', b: 'laws' },
      { id: 'laws-parents', a: 'laws', b: 'parents' },
      { id: 'parents-cases', a: 'parents', b: 'cases' },
      { id: 'qdrant-cases', a: 'qdrant', b: 'cases', dot: true },
      { id: 'cases-coverage', a: 'cases', b: 'coverage' },
      { id: 'coverage-format', a: 'coverage', b: 'format' },
      { id: 'format-generate', a: 'format', b: 'generate' },
      { id: 'generate-tags', a: 'generate', b: 'tags' },
      { id: 'tags-remember', a: 'tags', b: 'remember' },
      { id: 'coverage-general', a: 'coverage', b: 'general', dash: true, elbow: 'v', label: 'not covered' },
      { id: 'general-remember', a: 'general', b: 'remember', dash: true },
      { id: 'remember-pg', a: 'remember', b: 'pg', dot: true },
      { id: 'reply', a: 'remember', b: 'ui', pts: [[col(4) + W / 2, row(3) + H], [col(4) + W / 2, 470], [8, 470], [8, row(0) + H / 2], [col(0), row(0) + H / 2]] },
    ],
    steps: [
      { e: 'ui-api', log: 'POST /api/chat  "Can an H-1B worker change employers?"' },
      { e: 'api-mask', log: 'mask_pii        names, emails, IDs → [PERSON] [EMAIL]' },
      { e: 'mask-rewrite', log: 'rewrite         follow-up → standalone question' },
      { e: 'rewrite-check', log: 'check_input     employment-based immigration ✓' },
      { e: 'check-cites', log: 'read_citations  pick up clauses named in the question' },
      { e: 'cites-laws', log: 'search_laws     dense + sparse in Qdrant `laws`, rerank' },
      { e: 'laws-parents', log: 'add_parents     attach parent clauses for context' },
      { e: 'parents-cases', log: 'search_cases    decisions that cite those laws' },
      { e: 'cases-coverage', log: 'coverage_check  sources cover the question ✓' },
      { e: 'coverage-format', log: 'format_sources  number sources [L1] [L2] [C1]' },
      { e: 'format-generate', log: 'generate        LLM answers from sources only' },
      { e: 'generate-tags', log: 'check_tags      remove citations it was not given' },
      { e: 'tags-remember', log: 'remember        save turn to PostgreSQL' },
      { e: 'reply', log: 'SSE stream      answer + clickable sources → UI' },
    ],
  };

  D.bank = {
    title: 'backend/app/agent.py · build_coordinated_graph()',
    height: 490,
    tracer: 'langfuse',
    nodes: [
      { id: 'ui', c: 0, r: 0, t: 'React chat', s: 'signed-in customer', k: 'ui' },
      { id: 'api', c: 1, r: 0, t: 'FastAPI', s: '/api/chat · ES256', k: 'api' },
      { id: 'redact', c: 2, r: 0, t: 'redact()', s: 'PAN · card · phone', k: 'guard' },
      { id: 'guard', c: 3, r: 0, t: 'guardrails', s: 'rules + Lakera Guard', k: 'guard' },
      { id: 'coord', c: 4, r: 0, t: 'coordinator', s: 'only agent that replies', k: 'node', llm: true },
      { id: 'langfuse', c: 5, r: 0, t: 'Langfuse', s: 'steps, no message text', k: 'store' },
      { id: 'card', c: 0, r: 1, t: 'Confirm card', s: 'customer decides', k: 'ui' },
      { id: 'accounts', c: 3, r: 1, t: 'accounts', s: 'agent · balances', k: 'node', llm: true },
      { id: 'tx', c: 4, r: 1, t: 'transactions', s: 'agent · payments', k: 'node', llm: true },
      { id: 'service', c: 5, r: 1, t: 'service', s: 'agent · prepares changes', k: 'node', llm: true },
      { id: 'actions', c: 0, r: 2, t: 'actions.py', s: 'confirm-scope token', k: 'api' },
      { id: 'mcpA', c: 3, r: 2, t: 'MCP :8101', s: 'accounts · own login', k: 'tool' },
      { id: 'mcpT', c: 4, r: 2, t: 'MCP :8102', s: 'transactions · own login', k: 'tool' },
      { id: 'mcpS', c: 5, r: 2, t: 'MCP :8103', s: 'service · own login', k: 'tool' },
      { id: 'store', c: 3, r: 3, span: 3, t: 'Apache Fineract + PostgreSQL', s: '120 customers · 13,667 transactions · pending actions', k: 'store' },
    ],
    edges: [
      { id: 'ui-api', a: 'ui', b: 'api' },
      { id: 'api-redact', a: 'api', b: 'redact' },
      { id: 'redact-guard', a: 'redact', b: 'guard' },
      { id: 'guard-coord', a: 'guard', b: 'coord' },
      { id: 'coord-acc', a: 'coord', b: 'accounts', elbow: 'vhv' },
      { id: 'coord-tx', a: 'coord', b: 'tx' },
      { id: 'coord-svc', a: 'coord', b: 'service', elbow: 'vhv' },
      { id: 'acc-mcp', a: 'accounts', b: 'mcpA' },
      { id: 'tx-mcp', a: 'tx', b: 'mcpT' },
      { id: 'svc-mcp', a: 'service', b: 'mcpS' },
      { id: 'mcpA-store', a: 'mcpA', b: 'store', pts: [[col(3) + W / 2, row(2) + H], [col(3) + W / 2, row(3)]] },
      { id: 'mcpT-store', a: 'mcpT', b: 'store', pts: [[col(4) + W / 2, row(2) + H], [col(4) + W / 2, row(3)]] },
      { id: 'mcpS-store', a: 'mcpS', b: 'store', pts: [[col(5) + W / 2, row(2) + H], [col(5) + W / 2, row(3)]] },
      { id: 'reply', a: 'coord', b: 'ui', pts: [[col(4) + W / 2, row(0)], [col(4) + W / 2, 12], [col(0) + W / 2, 12], [col(0) + W / 2, row(0)]] },
      { id: 'ui-card', a: 'ui', b: 'card' },
      { id: 'card-actions', a: 'card', b: 'actions' },
      { id: 'actions-mcpS', a: 'actions', b: 'mcpS', pts: [[col(0) + W / 2, row(2) + H], [col(0) + W / 2, row(2) + H + 27], [col(5) - 12, row(2) + H + 27], [col(5) - 12, row(2) + H / 2], [col(5), row(2) + H / 2]] },
    ],
    steps: [
      { e: 'ui-api', log: 'POST /api/chat  "I need a new cheque book"' },
      { e: 'api-redact', log: 'redact          hide personal numbers before the model' },
      { e: 'redact-guard', log: 'guardrails      local rules ✓  Lakera Guard ✓' },
      { e: 'guard-coord', log: 'coordinator     clean message reaches the LLM' },
      { e: 'coord-svc', log: 'delegate        service agent: prepare cheque book order' },
      { e: 'svc-mcp', log: 'MCP :8103       request_cheque_book(leaves=25) · 60 s token' },
      { e: 'mcpS-store', log: 'pending action  saved, expires in 5 min — nothing changed yet' },
      { e: 'svc-mcp', rev: true, log: 'service agent   report: prepared, waiting for customer' },
      { e: 'coord-svc', rev: true, log: 'coordinator     writes the reply' },
      { e: 'reply', log: 'SSE stream      reply + Confirm card' },
      { e: 'ui-card', log: 'customer        presses Confirm' },
      { e: 'card-actions', log: 'confirm click   POST /api/actions/{id}/confirm · model not involved' },
      { e: 'actions-mcpS', log: 'execute_pending_action  token with confirm scope' },
      { e: 'mcpS-store', log: 'Fineract        cheque book ordered ✓  audit logged' },
    ],
  };

  D.mazdor = {
    title: 'main.py → agent_setup.py → tools.py',
    height: 460,
    tracer: null,
    nodes: [
      { id: 'memory', c: 1, r: 0, t: 'memory.py', s: 'MEMORY.md summaries', k: 'store' },
      { id: 'setup', c: 2, r: 0, t: 'agent_setup.py', s: 'dynamic system prompt', k: 'node' },
      { id: 'mcpc', c: 3, r: 0, t: 'mcp_client.py', s: 'external MCP servers', k: 'tool' },
      { id: 'user', c: 0, r: 1, t: 'You', s: 'terminal · Rich TUI', k: 'ui' },
      { id: 'main', c: 1, r: 1, t: 'main.py', s: 'loop + live steering', k: 'api' },
      { id: 'agent', c: 2, r: 1, t: 'Pydantic AI', s: 'agent · any LLM', k: 'node', llm: true },
      { id: 'tools', c: 3, r: 1, t: 'tools.py', s: '9 tools', k: 'tool' },
      { id: 'exec', c: 4, r: 1, t: 'executors.py', s: 'bash seam', k: 'tool' },
      { id: 'docker', c: 5, r: 1, t: 'Docker', s: 'sandbox container', k: 'guard' },
      { id: 'context', c: 2, r: 2, t: 'context.py', s: 'compaction 40% / 70%', k: 'node' },
      { id: 'sub', c: 3, r: 2, t: 'subagents.py', s: 'read-only explorers', k: 'node', llm: true },
      { id: 'lsp', c: 4, r: 2, t: 'lsp.py', s: 'py_compile check', k: 'guard' },
      { id: 'evals', c: 0, r: 3, t: 'evals/', s: 'benchmark + regression', k: 'ui' },
      { id: 'headless', c: 1, r: 3, t: 'headless.py', s: 'unattended run', k: 'api' },
      { id: 'opik', c: 2, r: 3, t: 'Opik', s: 'traces · cost · scores', k: 'store' },
    ],
    edges: [
      { id: 'memory-setup', a: 'memory', b: 'setup', dot: true },
      { id: 'setup-agent', a: 'setup', b: 'agent' },
      { id: 'user-main', a: 'user', b: 'main' },
      { id: 'main-agent', a: 'main', b: 'agent' },
      { id: 'agent-tools', a: 'agent', b: 'tools' },
      { id: 'tools-mcpc', a: 'tools', b: 'mcpc' },
      { id: 'tools-exec', a: 'tools', b: 'exec' },
      { id: 'exec-docker', a: 'exec', b: 'docker' },
      { id: 'agent-context', a: 'agent', b: 'context' },
      { id: 'tools-sub', a: 'tools', b: 'sub' },
      { id: 'tools-lsp', a: 'tools', b: 'lsp', elbow: 'vhv' },
      { id: 'evals-headless', a: 'evals', b: 'headless' },
      { id: 'headless-opik', a: 'headless', b: 'opik' },
    ],
    steps: [
      { e: 'user-main', log: 'task            "add fib() to fib.py and test it"' },
      { e: 'main-agent', log: 'run turn        input listener stays live for steering' },
      { e: 'setup-agent', rev: true, log: 'system_prompt() rebuilt for this turn' },
      { e: 'memory-setup', rev: true, log: 'memory          read MEMORY.md' },
      { e: 'memory-setup', log: 'MEMORY.md       notes from earlier sessions' },
      { e: 'setup-agent', log: 'system prompt   base + AGENTS.md + MEMORY.md + skills' },
      { e: 'agent-tools', log: 'tool call       write_file("fib.py")' },
      { e: 'tools-lsp', log: 'lsp             py_compile fib.py → no syntax errors' },
      { e: 'tools-lsp', rev: true, log: 'result          edit result + syntax check' },
      { e: 'tools-exec', log: 'tool call       bash("pytest -q")' },
      { e: 'exec-docker', log: 'sandbox         run inside the Docker container' },
      { e: 'exec-docker', rev: true, log: 'output          3 passed' },
      { e: 'tools-exec', rev: true, log: 'result          back to the tool layer' },
      { e: 'agent-tools', rev: true, log: 'agent           reads tool results' },
      { e: 'agent-context', log: 'context         window at 40% → drop old tool output' },
      { e: 'agent-context', rev: true, log: 'context         compacted history' },
      { e: 'main-agent', rev: true, log: 'agent           final report' },
      { e: 'user-main', rev: true, log: 'done            ✔ fib.py written and tested' },
      { e: 'evals-headless', log: 'evals           benchmark task in a fresh temp dir' },
      { e: 'headless-opik', log: 'Opik            trace · tokens · cost · pass/fail' },
    ],
  };

  D.mcp = {
    title: 'src/mcp_knowledge_base/server.py + db.py',
    height: 350,
    tracer: null,
    nodes: [
      { id: 'tools', c: 3, r: 0, t: '6 tools', s: 'add · search · get · list…', k: 'tool' },
      { id: 'host', c: 0, r: 1, t: 'MCP host', s: 'Claude Desktop · Mazdor', k: 'ui' },
      { id: 'uvx', c: 1, r: 1, t: 'uvx', s: 'sqlite-kb-mcp (PyPI)', k: 'api' },
      { id: 'server', c: 2, r: 1, t: 'server.py', s: 'FastMCP over stdio', k: 'node' },
      { id: 'res', c: 3, r: 1, t: '2 resources', s: 'kb://documents/{id}', k: 'tool' },
      { id: 'db', c: 4, r: 1, t: 'db.py', s: 'data layer, no MCP code', k: 'node' },
      { id: 'sqlite', c: 5, r: 1, t: 'SQLite', s: 'documents + text index', k: 'store' },
      { id: 'prompts', c: 3, r: 2, t: '2 prompts', s: 'summarize · find_related', k: 'tool' },
      { id: 'tests', c: 4, r: 2, t: 'tests/', s: 'pytest on db.py', k: 'guard' },
    ],
    edges: [
      { id: 'host-uvx', a: 'host', b: 'uvx' },
      { id: 'uvx-server', a: 'uvx', b: 'server' },
      { id: 'server-tools', a: 'server', b: 'tools', elbow: 'v' },
      { id: 'server-res', a: 'server', b: 'res' },
      { id: 'server-prompts', a: 'server', b: 'prompts', elbow: 'v' },
      { id: 'tools-db', a: 'tools', b: 'db' },
      { id: 'res-db', a: 'res', b: 'db' },
      { id: 'db-sqlite', a: 'db', b: 'sqlite' },
      { id: 'tests-db', a: 'tests', b: 'db', dot: true },
    ],
    steps: [
      { e: 'host-uvx', log: 'host            start "uvx sqlite-kb-mcp" (stdio)' },
      { e: 'uvx-server', log: 'server          FastMCP registers tools, resources, prompts' },
      { e: 'server-tools', log: 'tools/call      search_documents("langgraph")' },
      { e: 'tools-db', log: 'db.py           validate input, run search' },
      { e: 'db-sqlite', log: 'SQLite          ranked full-text match' },
      { e: 'db-sqlite', rev: true, log: 'rows            3 documents' },
      { e: 'tools-db', rev: true, log: 'tool result     documents as JSON' },
      { e: 'server-tools', rev: true, log: 'server          reply over stdio' },
      { e: 'uvx-server', rev: true, log: '' },
      { e: 'host-uvx', rev: true, log: 'host            assistant now has the documents' },
      { e: 'host-uvx', log: 'resources/read  kb://documents/2' },
      { e: 'uvx-server', log: '' },
      { e: 'server-res', log: 'resource        one_document("2")' },
      { e: 'res-db', log: 'db.py           get(2)' },
      { e: 'db-sqlite', log: 'SQLite          read one row ✓' },
    ],
  };

  // ---------------------------------------------------------------- geometry
  function box(n) {
    const w = n.span ? W * n.span + 25 * (n.span - 1) : W;
    const x = col(n.c), y = row(n.r);
    return { x, y, w, h: H, cx: x + w / 2, cy: y + H / 2 };
  }

  function edgePoints(e, nodes) {
    if (e.pts) return e.pts;
    const A = box(nodes[e.a]), B = box(nodes[e.b]);
    const sameRow = Math.abs(A.cy - B.cy) < 1, sameCol = Math.abs(A.cx - B.cx) < 1;
    if (sameRow) return A.cx < B.cx ? [[A.x + A.w, A.cy], [B.x, B.cy]] : [[A.x, A.cy], [B.x + B.w, B.cy]];
    if (sameCol) return A.cy < B.cy ? [[A.cx, A.y + A.h], [B.cx, B.y]] : [[A.cx, A.y], [B.cx, B.y + B.h]];
    const down = B.cy > A.cy, right = B.cx > A.cx;
    if (e.elbow === 'vhv') {
      const ay = down ? A.y + A.h : A.y, by = down ? B.y : B.y + B.h, mid = (ay + by) / 2;
      return [[A.cx, ay], [A.cx, mid], [B.cx, mid], [B.cx, by]];
    }
    if (e.elbow === 'v') {
      return [[A.cx, down ? A.y + A.h : A.y], [A.cx, B.cy], [right ? B.x : B.x + B.w, B.cy]];
    }
    return [[right ? A.x + A.w : A.x, A.cy], [B.cx, A.cy], [B.cx, down ? B.y : B.y + B.h]];
  }

  function roundedPath(pts, r = 9) {
    let d = `M${pts[0][0]},${pts[0][1]}`;
    for (let i = 1; i < pts.length; i++) {
      const [x, y] = pts[i];
      if (i < pts.length - 1) {
        const [px, py] = pts[i - 1], [nx, ny] = pts[i + 1];
        const l1 = Math.hypot(x - px, y - py), l2 = Math.hypot(nx - x, ny - y);
        const k = Math.min(r, l1 / 2, l2 / 2);
        const ax = x - ((x - px) / l1) * k, ay = y - ((y - py) / l1) * k;
        const bx = x + ((nx - x) / l2) * k, by = y + ((ny - y) / l2) * k;
        d += ` L${ax},${ay} Q${x},${y} ${bx},${by}`;
      } else d += ` L${x},${y}`;
    }
    return d;
  }

  const el = (tag, attrs = {}, parent) => {
    const n = document.createElementNS(NS, tag);
    for (const k in attrs) n.setAttribute(k, attrs[k]);
    if (parent) parent.appendChild(n);
    return n;
  };

  // ---------------------------------------------------------------- render
  function render(container, id) {
    const def = D[id];
    if (!def) return;
    const nodes = Object.fromEntries(def.nodes.map((n) => [n.id, n]));
    const reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

    container.classList.add('diagram');
    container.innerHTML = `
      <div class="diagram-bar">
        <span class="diagram-title"><span class="dot-live"></span>${def.title}</span>
        <span class="diagram-ctrl">
          <button type="button" class="dg-btn" data-act="toggle" aria-label="Pause"></button>
          <button type="button" class="dg-btn" data-act="replay" aria-label="Replay">${ICONS.replay}</button>
        </span>
      </div>
      <div class="diagram-body">
        <div class="diagram-canvas"></div>
        <div class="diagram-trace"><div class="trace-head">trace</div><ol class="trace-log"></ol></div>
      </div>
      <div class="diagram-legend">
        <span><i class="lg lg-ui"></i>interface</span><span><i class="lg lg-api"></i>service</span>
        <span><i class="lg lg-node"></i>step</span><span><i class="lg lg-guard"></i>guard / check</span>
        <span><i class="lg lg-tool"></i>tools / MCP</span><span><i class="lg lg-store"></i>data / tracing</span>
        <span><b class="llm-chip">LLM</b>calls a model</span>
      </div>`;

    const svg = el('svg', { viewBox: `0 0 1000 ${def.height}`, class: 'dg-svg', role: 'img', 'aria-label': `Architecture of ${id}` });
    container.querySelector('.diagram-canvas').appendChild(svg);

    const defs = el('defs', {}, svg);
    const glow = el('filter', { id: `glow-${id}`, x: '-50%', y: '-50%', width: '200%', height: '200%' }, defs);
    el('feGaussianBlur', { stdDeviation: '3.5', result: 'b' }, glow);
    const merge = el('feMerge', {}, glow);
    el('feMergeNode', { in: 'b' }, merge);
    el('feMergeNode', { in: 'SourceGraphic' }, merge);

    // edges
    const gEdges = el('g', {}, svg);
    const paths = {};
    def.edges.forEach((e) => {
      const pts = edgePoints(e, nodes);
      const d = roundedPath(pts);
      const cls = 'dg-edge' + (e.dash ? ' is-dash' : '') + (e.dot ? ' is-dot' : '');
      const p = el('path', { d, class: cls }, gEdges);
      const hl = el('path', { d, class: 'dg-edge-hl' }, gEdges);
      paths[e.id] = { p, hl, len: 0 };
      if (e.label) {
        // label sits next to the middle of the edge's last segment
        const [a, b] = [pts[pts.length - 2], pts[pts.length - 1]];
        const lx = (a[0] + b[0]) / 2, ly = (a[1] + b[1]) / 2;
        const vertical = Math.abs(a[0] - b[0]) < 1;
        if (e.labelAt) {
          el('text', { x: e.labelAt[0], y: e.labelAt[1], class: 'dg-edge-label', 'text-anchor': 'middle' }, gEdges).textContent = e.label;
          return;
        }
        el('text', { x: vertical ? lx + 6 : lx, y: vertical ? ly + 4 : ly - 7, class: 'dg-edge-label', 'text-anchor': vertical ? 'start' : 'middle' }, gEdges).textContent = e.label;
      }
    });

    // nodes
    const gNodes = el('g', {}, svg);
    const nodeEls = {};
    def.nodes.forEach((n) => {
      const b = box(n);
      const g = el('g', { class: `dg-node k-${n.k}`, transform: `translate(${b.x},${b.y})` }, gNodes);
      el('rect', { width: b.w, height: b.h, rx: 9, class: 'dg-rect' }, g);
      el('rect', { width: 4, height: b.h - 18, x: 0, y: 9, rx: 2, class: 'dg-accent' }, g);
      const t = el('text', { x: 14, y: 24, class: 'dg-t' }, g);
      t.textContent = n.t;
      const s = el('text', { x: 14, y: 42, class: 'dg-s' }, g);
      s.textContent = n.s;
      if (n.llm) {
        const c = el('g', { class: 'dg-llm', transform: `translate(${b.w - 34},-8)` }, g);
        el('rect', { width: 30, height: 16, rx: 8 }, c);
        el('text', { x: 15, y: 11.5 }, c).textContent = 'LLM';
      }
      nodeEls[n.id] = g;
    });

    // squeeze any label that is wider than its box (re-run once web fonts load)
    const fit = () => {
      def.nodes.forEach((n) => {
        const g = nodeEls[n.id], max = box(n).w - (n.llm ? 22 : 20);
        g.querySelectorAll('.dg-t, .dg-s').forEach((t) => {
          t.removeAttribute('textLength');
          const room = t.classList.contains('dg-t') && n.llm ? max - 14 : max;
          if (t.getComputedTextLength() > room) {
            t.setAttribute('textLength', room);
            t.setAttribute('lengthAdjust', 'spacingAndGlyphs');
          }
        });
      });
    };
    requestAnimationFrame(fit);
    if (document.fonts && document.fonts.ready) document.fonts.ready.then(fit);

    // moving packet
    const packet = el('circle', { r: 5.5, class: 'dg-packet', filter: `url(#glow-${id})`, opacity: 0 }, svg);

    const log = container.querySelector('.trace-log');
    let stepIdx = 0, raf = 0, timer = 0, playing = !reduce, visible = false, startedAt = 0, curNode = null;

    function reset() {
      cancelAnimationFrame(raf); clearTimeout(timer);
      stepIdx = 0; curNode = null; startedAt = performance.now(); log.innerHTML = '';
      Object.values(nodeEls).forEach((g) => g.classList.remove('active', 'done'));
      Object.values(paths).forEach(({ hl }) => { hl.style.strokeDasharray = ''; hl.classList.remove('on'); });
      packet.setAttribute('opacity', 0);
    }

    function addLog(text, node) {
      if (!text) return;
      const li = document.createElement('li');
      const sec = ((performance.now() - startedAt) / 1000).toFixed(2);
      // log lines are "label   message"; split on the first run of 2+ spaces
      const m = text.match(/^(\S.*?)\s{2,}(.*)$/);
      li.innerHTML = '<span class="tl-t"></span><span class="tl-k"></span><span class="tl-x"></span>';
      li.querySelector('.tl-t').textContent = `${sec}s`;
      li.querySelector('.tl-k').textContent = m ? m[1] : '';
      li.querySelector('.tl-x').textContent = m ? m[2] : text;
      log.appendChild(li);
      while (log.children.length > (reduce ? 99 : 5)) log.removeChild(log.firstChild);
      if (def.tracer && nodeEls[def.tracer] && node !== def.tracer) {
        const tg = nodeEls[def.tracer];
        tg.classList.remove('blink'); void tg.getBBox(); tg.classList.add('blink');
      }
    }

    function activate(nodeId) {
      Object.values(nodeEls).forEach((g) => { if (g.classList.contains('active')) { g.classList.remove('active'); g.classList.add('done'); } });
      const g = nodeEls[nodeId];
      if (g) { g.classList.remove('done'); g.classList.add('active'); }
    }

    function runStep() {
      if (!playing || !visible) return;
      if (stepIdx >= def.steps.length) {
        timer = setTimeout(() => { reset(); runStep(); }, 2600);
        return;
      }
      const st = def.steps[stepIdx];
      const e = def.edges.find((x) => x.id === st.e);
      const { p, hl } = paths[st.e];
      const len = p.getTotalLength();
      const from = st.rev ? e.b : e.a, to = st.rev ? e.a : e.b;
      // a step that starts somewhere else is a separate run: fade the packet out, restart there
      if (stepIdx > 0 && from !== curNode) {
        packet.setAttribute('opacity', 0);
        activate(from);
        curNode = from;
        timer = setTimeout(runStep, 700);
        return;
      }
      if (stepIdx === 0) activate(from);
      const dur = Math.max(380, len / SPEED);
      const t0 = performance.now();
      hl.classList.add('on');
      hl.style.strokeDasharray = `${len}`;
      packet.setAttribute('opacity', 1);
      const frame = (now) => {
        if (!playing || !visible) return;
        const k = Math.min(1, (now - t0) / dur);
        const ease = k < 0.5 ? 2 * k * k : 1 - Math.pow(-2 * k + 2, 2) / 2;
        const at = st.rev ? len * (1 - ease) : len * ease;
        const pt = p.getPointAtLength(at);
        packet.setAttribute('cx', pt.x); packet.setAttribute('cy', pt.y);
        // forward reveals the line from its start, reverse from its end
        const rest = len * (1 - ease);
        hl.style.strokeDashoffset = `${st.rev ? -rest : rest}`;
        if (k < 1) raf = requestAnimationFrame(frame);
        else {
          activate(to);
          curNode = to;
          addLog(st.log, to);
          setTimeout(() => hl.classList.remove('on'), 500);
          stepIdx++;
          timer = setTimeout(runStep, 260);
        }
      };
      raf = requestAnimationFrame(frame);
    }

    function showStatic() {
      def.steps.forEach((s) => addLog(s.log));
      Object.values(nodeEls).forEach((g) => g.classList.add('done'));
    }

    const toggleBtn = container.querySelector('[data-act="toggle"]');
    const setToggle = () => {
      toggleBtn.innerHTML = playing ? ICONS.pause : ICONS.play;
      toggleBtn.setAttribute('aria-label', playing ? 'Pause' : 'Play');
    };
    toggleBtn.addEventListener('click', () => { playing = !playing; setToggle(); if (playing) runStep(); else { cancelAnimationFrame(raf); clearTimeout(timer); } });
    container.querySelector('[data-act="replay"]').addEventListener('click', () => { playing = true; setToggle(); reset(); runStep(); });
    setToggle();

    if (reduce) { showStatic(); return; }
    const io = new IntersectionObserver((entries) => {
      entries.forEach((en) => {
        const was = visible;
        visible = en.isIntersecting;
        if (visible && !was) { if (stepIdx === 0) reset(); runStep(); }
        if (!visible) { cancelAnimationFrame(raf); clearTimeout(timer); }
      });
    }, { threshold: 0.25 });
    io.observe(container);
    container._dispose = () => { io.disconnect(); cancelAnimationFrame(raf); clearTimeout(timer); };
  }

  window.Diagrams = { render, list: Object.keys(D) };
})();
