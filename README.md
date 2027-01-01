# Muhammad Hammad · Portfolio

**Live:** https://mhd-hammad.github.io/portfolio/

My portfolio as an AI engineer, told as one scroll story called **One Question**. A visitor asks "Who is Muhammad Hammad, and can he build my AI system?", and the site answers it the way my systems would: the question is read as tokens, matched against evidence, handled by agents, checked by a trust layer, and returned as an answer with citations. A humanoid robot works through each step in 3D.

## The story

| # | Chapter | What it shows | Backed by |
|---|---|---|---|
| 0 | The question | The visitor's question being typed | |
| 1 | Read | Tokens and attention | LLM fine-tuning, deep learning |
| 2 | Understand | Latent space, with my projects as clusters | All AI projects |
| 3 | Retrieve | RAG: documents ranked and cited | immigration-rag, rag-from-scratch, mcp-knowledge-base |
| 4 | Act | Agents split the work, a person approves every action | bank-multiagent, mazdor |
| 5 | Protect | Prompt injection blocked, agents limited to their own tools, sandboxed code | Lakera Guard, mazdor sandbox, shipment API auth |
| 6 | Keep private | Personal data masked before the model sees it | PII masking in immigration-rag and bank-multiagent, Engade |
| 7 | Show every step | A trace of every step, with one failed check opened | Langfuse, Opik, citation checking |
| 8 | Answer | One answer card with citations and links | |

After the story there is a plain list of all projects, research results, skills, education and contact details. "Skip to projects" jumps straight there.

## Built with

- Plain HTML, CSS and ES modules. No build step. Hosted on GitHub Pages.
- [Three.js](https://threejs.org) 0.170 for the 3D scenes, loaded from a CDN through an import map.
- [GSAP](https://gsap.com) ScrollTrigger and [Lenis](https://lenis.darkroom.engineering) for scroll.
- The robot (`assets/robot.glb`) is modelled, rigged and animated in Blender, with 10 animations.

The site also works without 3D: phones get lighter scenes, "reduce motion" shows still frames, and without WebGL every chapter is still readable as text.

## Files

```
index.html          all page text, SEO tags, import map
css/style.css       layout and the colour palette (one :root block)
js/main.js          start-up, quality level, animation loop
js/scroll.js        smooth scroll and chapter progress
js/stage.js         the WebGL renderer, scene loading and crossfades
js/character.js     loads the robot once for all scenes
js/robot.js         robot animation: clips per chapter, head look-at, visor glow
js/config.js        settings (robot file, fade length)
scenes/scene0-8.js  the nine chapters
scenes/lib/         shared colours and helpers for the scenes
assets/robot.glb    the robot
assets/og.png       share image
tools/og.html       source of the share image
cv.pdf              CV
```

## Run locally

```bash
python3 -m http.server 8000
# open http://localhost:8000
```

The page must be served over HTTP, because browsers block ES modules opened as files.

## Contact

- Email: hamaadhaneef533@gmail.com
- LinkedIn: https://www.linkedin.com/in/muhammad-hammad-592337259/
- GitHub: https://github.com/mhd-Hammad
