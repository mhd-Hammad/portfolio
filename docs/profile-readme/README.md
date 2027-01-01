<p>
<picture>
  <source media="(prefers-color-scheme: dark)" srcset="assets/header-dark.svg">
  <source media="(prefers-color-scheme: light)" srcset="assets/header-light.svg">
  <img alt="Muhammad Hammad. AI engineer: agents, RAG, guardrails, tracing. Lahore." src="assets/header-light.svg" width="100%">
</picture>
</p>

I build AI systems you can trust. They answer from real sources and show them, keep personal data away from the model, catch attacks in their inputs, record every step they take, and ask a person before they change anything. I'm studying AI at COMSATS Lahore, and I measure what actually works instead of trusting hype.

[Portfolio](https://mhd-hammad.github.io/portfolio/) · [LinkedIn](https://www.linkedin.com/in/muhammad-hammad-592337259/) · [Email](mailto:hamaadhaneef533@gmail.com)

## What I'm building now

- Taking agents toward production: [mazdor](https://github.com/mhd-Hammad/mazdor) started as a learning project and grows with each thing I learn.
- Better retrieval: hybrid search and measuring retrieval quality, as in [rag-from-scratch](https://github.com/mhd-Hammad/rag-from-scratch).
- Deploying and running LLM apps on AWS.

## Featured projects

<table>
<tr>
<td width="50%" valign="top">
<a href="https://github.com/mhd-Hammad/bank-multiagent"><b>bank-multiagent</b></a><br>
A support chat for a fictional bank where specialist agents handle balances, statements and account changes. The model only prepares a change, and nothing runs until the customer presses Confirm.<br>
<sub>LangGraph · FastAPI · React · PostgreSQL · MCP · Lakera Guard · Langfuse</sub>
</td>
<td width="50%" valign="top">
<a href="https://github.com/mhd-Hammad/immigration-rag"><b>immigration-rag</b></a> · <a href="https://immigration-rag.coaade.app/">live demo</a><br>
Cited answers on US employment-based immigration law for a law firm. Hybrid search over about 4,900 law clauses and 5,500 decision passages, with PII masking and citation checking.<br>
<sub>LangGraph · FastAPI · React · Qdrant · PostgreSQL · Langfuse · AWS Bedrock</sub>
</td>
</tr>
<tr>
<td width="50%" valign="top">
<a href="https://github.com/mhd-Hammad/mazdor"><b>mazdor</b></a><br>
A terminal coding agent I built from scratch. It plans, edits files, runs commands in a sandbox, searches the web, and uses subagents and context summarization.<br>
<sub>Python · Pydantic AI · Docker · Opik</sub>
</td>
<td width="50%" valign="top">
<a href="https://github.com/mhd-Hammad/mcp-knowledge-base"><b>mcp-knowledge-base</b></a> · <a href="https://pypi.org/project/sqlite-kb-mcp/">PyPI</a><br>
An MCP server that gives an AI assistant a searchable knowledge base with tools, resources and prompts. Ranked SQLite FTS5 search, published on PyPI as <code>sqlite-kb-mcp</code>.<br>
<sub>Python · MCP · SQLite</sub>
</td>
</tr>
</table>

## More

- [rag-from-scratch](https://github.com/mhd-Hammad/rag-from-scratch): RAG without frameworks. Section-aware chunking with hybrid search reached a 93.3% hit rate in my test.
- [VoxShield](https://github.com/mhd-Hammad/VoxShield): detecting AI-cloned voice notes with ResNet18, Grad-CAM and attention pooling.
- [Engade](https://github.com/mhd-Hammad/Engade): real-time classroom engagement from face landmarks. Runs locally and stores no video.
- [shipment-management-fastapi](https://github.com/mhd-Hammad/shipment-management-fastapi): shipment tracking API with JWT login, argon2 hashing and per-seller access.
- [REVV](https://github.com/mhd-Hammad/REVV): seven hypercars as interactive 3D models with scroll animation. [Live site](https://revv-mu.vercel.app)
- [HeartwoodDefense](https://github.com/mhd-Hammad/HeartwoodDefense): a 3D Unity 6 tower defense game for Android.

## How I build

1. **Cite sources.** immigration-rag answers from retrieved law clauses and decisions, and checks its citations.
2. **Mask personal data.** Names and account details are masked before the model sees them in immigration-rag and bank-multiagent.
3. **Guard inputs.** Lakera Guard catches prompt injection in bank-multiagent, and mazdor runs commands in a sandbox.
4. **Trace every step.** Langfuse records each step in immigration-rag and bank-multiagent, and Opik does it in mazdor.
5. **A human approves actions.** In bank-multiagent the model prepares a change and the customer confirms it.

## Stack

<picture>
  <source media="(prefers-color-scheme: dark)" srcset="https://skillicons.dev/icons?i=py%2Cpytorch%2Ctensorflow%2Csklearn%2Copencv%2Cfastapi%2Cpostgres%2Csqlite%2Cdocker%2Ckubernetes%2Caws%2Creact%2Cts%2Cthreejs%2Cgit&theme=dark&perline=15">
  <source media="(prefers-color-scheme: light)" srcset="https://skillicons.dev/icons?i=py%2Cpytorch%2Ctensorflow%2Csklearn%2Copencv%2Cfastapi%2Cpostgres%2Csqlite%2Cdocker%2Ckubernetes%2Caws%2Creact%2Cts%2Cthreejs%2Cgit&theme=light&perline=15">
  <img alt="Python, PyTorch, TensorFlow, scikit-learn, OpenCV, FastAPI, PostgreSQL, SQLite, Docker, Kubernetes, AWS, React, TypeScript, Three.js, Git" src="https://skillicons.dev/icons?i=py%2Cpytorch%2Ctensorflow%2Csklearn%2Copencv%2Cfastapi%2Cpostgres%2Csqlite%2Cdocker%2Ckubernetes%2Caws%2Creact%2Cts%2Cthreejs%2Cgit&theme=light&perline=15">
</picture>

Also: LangGraph · Pydantic AI · MCP · Qdrant · Pinecone · Langfuse · Opik · Lakera Guard

## Education

**BS Artificial Intelligence**, COMSATS University Islamabad, Lahore Campus, 2024–2028

<sub>Certifications: Retrieval Augmented Generation (DeepLearning.AI) · AI Agents and Agentic AI Architecture in Python (Vanderbilt University) · Build and Deploy ML Solutions on Vertex AI (Google Cloud) · AWS AI Practitioner Challenge (Udacity)</sub>
