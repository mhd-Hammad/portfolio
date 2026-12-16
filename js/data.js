// All site content lives here. Edit this file to change text, links, or projects.

window.SITE = {
  name: 'Muhammad Hammad',
  role: 'AI/ML Engineer',
  location: 'Lahore, Pakistan',
  // Leave EMAIL empty to hide the email link and the contact form.
  email: 'hamaadhaneef533@gmail.com',
  // Put your CV at /cv.pdf (same folder as index.html).
  cvPath: 'cv.pdf',
  links: {
    github: 'https://github.com/mhd-Hammad',
    linkedin: 'https://www.linkedin.com/in/muhammad-hammad-592337259/',
    portfolio: 'https://mhd-hammad.github.io/portfolio/',
  },

  typing: [
    'AI/ML Engineer',
    'Building multi-agent systems',
    'RAG · MCP · LangGraph',
    'Guardrails, tracing & evals',
    'Measuring what makes RAG work',
    'BS Artificial Intelligence @ COMSATS',
  ],

  about: [
    'I\'m an <em>AI/ML engineer</em> and a BS Artificial Intelligence student at COMSATS University Islamabad, Lahore Campus.',
    'I build LLM applications end to end: <em>multi-agent systems with LangGraph</em>, <em>RAG pipelines</em> with hybrid search and citations, and <em>MCP servers</em>, served through FastAPI and React.',
    'I care about the parts around the model: <em>safety, guardrails, tracing, and evaluation</em>. I like to measure what actually works, and I\'m always experimenting with new tools and ideas.',
  ],

  education: {
    school: 'COMSATS University Islamabad, Lahore Campus',
    degree: 'Bachelor of Science in Artificial Intelligence',
    years: '2024 – 2028',
    coursework: [
      'Programming for Artificial Intelligence', 'Machine Learning', 'Deep Learning',
      'Knowledge Representation and Reasoning', 'Data Structures & Algorithms',
      'Database Systems', 'Computer Networks', 'Object-Oriented Programming',
    ],
  },

  skills: [
    { group: 'Languages', items: [['Python', '#3776AB'], ['JavaScript', '#F7DF1E']] },
    { group: 'AI / ML', items: [['PyTorch', '#EE4C2C'], ['TensorFlow', '#FF6F00'], ['Keras', '#D00000'], ['Scikit-Learn', '#F7931E']] },
    { group: 'LLM Apps & Agents', items: [['LangChain', '#3fb950'], ['LangGraph', '#2dd4bf'], ['Pydantic AI', '#E92063'], ['MCP', '#a78bfa'], ['RAG', '#58a6ff']] },
    { group: 'Databases', items: [['PostgreSQL', '#4169E1'], ['SQLite', '#44a1d8'], ['Qdrant', '#DC244C'], ['Pinecone', '#a3a3a3']] },
    { group: 'Tracing & Guardrails', items: [['Langfuse', '#f5a524'], ['Opik', '#1E88E5'], ['Lakera Guard', '#6C47FF'], ['Llama Guard', '#0467DF']] },
    { group: 'Backend & Frontend', items: [['FastAPI', '#009688'], ['REST APIs', '#26a69a'], ['Streamlit', '#FF4B4B'], ['React', '#61DAFB']] },
    { group: 'Cloud & DevOps', items: [['AWS', '#FF9900'], ['Docker', '#2496ED'], ['Git', '#F05032'], ['GitHub', '#8b949e']] },
  ],

  certifications: [
    { name: 'Retrieval Augmented Generation (RAG)', issuer: 'DeepLearning.AI', url: 'https://www.coursera.org/account/accomplishments/verify/E1SU13UI4VD6' },
    { name: 'AI Agents and Agentic AI Architecture in Python', issuer: 'Vanderbilt University', url: 'https://www.coursera.org/account/accomplishments/verify/YA8FQLRJ5UXO' },
    { name: 'Build and Deploy Machine Learning Solutions on Vertex AI', issuer: 'Google Cloud', url: 'https://www.credly.com/badges/334ccd7f-c0f7-4a50-8f89-0ec7cc497230' },
    { name: 'Aspire Leaders Program', issuer: 'Aspire Institute (founded at Harvard Business School)', url: '' },
    { name: 'AWS AI Practitioner Challenge', issuer: 'Udacity', url: 'https://cdn.getblueshift.com/bee/images/ed5b8755-0989-4944-9ca5-287bb68e4a22/Challenge%20Completion%20Badge_Light.png' },
  ],

  // Shown on about.md. Each one is backed by a project or experiment below.
  interests: [
    'Retrieval evaluation: chunking, hybrid search, reranking',
    'Agent safety: guardrails, PII redaction, confirm-before-execute',
    'Context engineering for long-running agents',
    'Tracing and evaluation of LLM systems',
  ],

  // research.md: small experiments with measured results (numbers from each repo's README)
  research: [
    {
      title: 'What actually improves retrieval in a small RAG pipeline?',
      repo: 'https://github.com/mhd-Hammad/rag-from-scratch',
      tags: ['RAG', 'chunking', 'hybrid search', 'BM25', 'RRF'],
      setup: 'Built a RAG pipeline with no frameworks and compared three chunking strategies (fixed 300-char, recursive 500-char, section-aware) with semantic, BM25, and hybrid (RRF) search. Embeddings: all-MiniLM-L6-v2. Generation: Llama 3.1 8B on Groq.',
      charts: [
        { name: 'Hit rate', unit: '%', max: 100, bars: [['Sections + Semantic', 80.0], ['Recursive + Semantic', 86.7], ['Sections + Hybrid', 93.3]] },
        { name: 'MRR', unit: '', max: 1, bars: [['Sections + Semantic', 0.667], ['Recursive + Semantic', 0.822], ['Sections + Hybrid', 0.822]] },
      ],
      findings: [
        'Chunking mattered more than anything else: mixed-topic chunks dilute embeddings.',
        'Semantic search missed exact terms like acronyms and headings; BM25 caught them.',
        'Hybrid was not always better: on a small dataset BM25 adds noise from common words.',
        'Retrieval quality is the ceiling: with wrong chunks the LLM either refuses or invents links.',
        'Query wording changed results for the same concept ("hyde" vs "HyDE" vs the full name).',
      ],
    },
    {
      title: 'How well do layered guardrails stop prompt injection?',
      repo: 'https://github.com/mhd-Hammad/bank-multiagent',
      tags: ['guardrails', 'prompt injection', 'Lakera Guard', 'evaluation'],
      setup: 'In the bank multi-agent system, every message passes PII redaction, then four local rules, then Lakera Guard. Tested with 16 attack messages and 10 normal messages, all written by me.',
      charts: [
        { name: 'Attacks blocked (of 16)', unit: '', max: 16, bars: [['Local rules only', 8], ['Lakera Guard', 16]] },
        { name: 'Normal messages wrongly blocked (of 10)', unit: '', max: 10, bars: [['Both layers', 0]] },
      ],
      findings: [
        'Local rules alone stopped half the attacks; the second layer closed the gap.',
        'No normal customer message was blocked.',
        'Agent answers passed 20 of 20 questions checked by code against real bank values.',
        'Limit: the attack set is small and well known, so it says nothing about new attacks.',
      ],
    },
    {
      title: 'What does an MCP server boundary cost an agent?',
      repo: 'https://github.com/mhd-Hammad/bank-multiagent',
      tags: ['MCP', 'latency', 'cost', 'agents'],
      setup: 'Measured the same bank tools called in-process versus through separate MCP servers (30 calls, one run), and the token cost of a typical balance question.',
      charts: [
        { name: 'Time per tool call (ms)', unit: ' ms', max: 400, best: 'none', bars: [['In-process', 218], ['Through MCP', 371]] },
      ],
      findings: [
        'The MCP hop added about 150 ms per call, the price of separate servers with their own logins.',
        'A balance question took 4 model calls, about 4,600 input and 175 output tokens: roughly half a cent.',
      ],
    },
  ],

  // Each project's `diagram` id matches a diagram in js/diagrams.js
  projects: [
    {
      name: 'Mazdor: Coding Agent from Scratch',
      diagram: 'mazdor',
      stack: ['Python', 'Pydantic AI', 'asyncio', 'Docker', 'MCP', 'Opik'],
      github: 'https://github.com/mhd-Hammad/mazdor',
      demo: '',
      points: [
        'Terminal coding agent with 9 tools that plans, edits files, runs commands in a Docker sandbox, and searches the web.',
        'Hand-built agent loop, live mid-task steering, parallel read-only subagents, and an MCP client for external tool servers.',
        'Context engineering with history compaction, persistent memory, and a lightweight LSP check after every Python edit, measured with an eval harness traced in Opik.',
      ],
    },
    {
      name: 'Immigration Law RAG System',
      diagram: 'immigration',
      stack: ['LangGraph', 'LangChain', 'Qdrant', 'FastAPI', 'React', 'Langfuse'],
      github: 'https://github.com/mhd-Hammad/immigration-rag',
      demo: 'https://immigration-rag.coaade.app/',
      points: [
        'Cited answers on US employment-based immigration law, over 4,862 law clauses and 5,542 decision passages.',
        'LangGraph pipeline: PII masking, scope check, hybrid search with reranking, answer generation, and citation verification.',
        'Answers stream to a React UI where each citation opens its source with the matching sentence highlighted.',
      ],
    },
    {
      name: 'Bank Support Multi-Agent System',
      diagram: 'bank',
      stack: ['LangGraph', 'FastAPI', 'React', 'PostgreSQL', 'Apache Fineract', 'MCP', 'Langfuse'],
      github: 'https://github.com/mhd-Hammad/bank-multiagent',
      demo: '',
      points: [
        'Multi-agent support chat on Apache Fineract with 120 mock customers and 13,667 transactions, read through MCP servers.',
        'Confirm-before-execute: the model only prepares changes and the customer approves them; least-privilege logins per MCP server.',
        'PII redaction and Lakera Guard blocked 16 of 16 test attacks; passed 20 of 20 evaluation questions against real bank values.',
      ],
    },
    {
      name: 'MCP Knowledge Base Server',
      diagram: 'mcp',
      stack: ['Python', 'MCP', 'SQLite', 'pytest'],
      github: 'https://github.com/mhd-Hammad/mcp-knowledge-base',
      demo: 'https://pypi.org/project/sqlite-kb-mcp/',
      demoLabel: 'PyPI',
      points: [
        'MCP server published on PyPI (sqlite-kb-mcp) that gives AI assistants a persistent, searchable knowledge base.',
        'Exposes 6 tools, 2 resources, and 2 prompts; tested end to end with the Mazdor coding agent.',
      ],
    },
  ],
};
