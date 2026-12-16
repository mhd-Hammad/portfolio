# Muhammad Hammad · Portfolio

**Live:** https://mhd-hammad.github.io/portfolio/

My portfolio as an AI/ML engineer, laid out like a code editor: each page is a file (`about.md`, `projects.ipynb`, `research.md`…), and every project has an architecture diagram that animates a real request through the code.

## What's on the site

- **Editor layout:** explorer sidebar, tabs, breadcrumbs, and a status bar with a theme picker (dark, blue, light).
- **Projects (`projects.ipynb`):** a switcher for four projects. Each one has an animated architecture diagram drawn from its source code, with a live trace log:
  - **Mazdor:** coding agent from scratch
  - **Immigration Law RAG:** cited legal answers with a LangGraph pipeline
  - **Bank Support Multi-Agent:** coordinator, three agents, MCP servers, and confirm-before-execute
  - **MCP Knowledge Base:** MCP server published on PyPI
- **Research (`research.md`):** small experiments with measured results and animated charts: RAG retrieval quality, guardrails against prompt injection, and the cost of an MCP boundary.
- **Skills, certifications, and contact:** skills, verified certifications, and a contact form that opens the visitor's email app.
- **CV viewer:** opens on the page with zoom (50–200%), download, and open-in-new-tab.
- **Responsive:** works on phones and respects reduced-motion settings.

## Built with

Plain HTML, CSS, and JavaScript. No framework, no build step, no dependencies. Hosted on GitHub Pages.

## Files

```
index.html          page shell: title bar, explorer, tabs, status bar, CV viewer
css/style.css       layout, themes, animations
js/data.js          all content: text, skills, projects, research, certifications, links
js/app.js           pages, tabs, themes, CV viewer, contact form
js/diagrams.js      animated architecture diagrams
assets/favicon.svg
cv.pdf              CV (PDF download)
```

## Editing content

All text lives in `js/data.js`: bio, skills, projects, research results, certifications, and links. After changing a CSS or JS file, bump the `?v=` number on its link in `index.html` so browsers load the new version.

## Run locally

```bash
python3 -m http.server 8000
# open http://localhost:8000
```

## Contact

- Email: hamaadhaneef533@gmail.com
- LinkedIn: https://www.linkedin.com/in/muhammad-hammad-592337259/
- GitHub: https://github.com/mhd-Hammad
