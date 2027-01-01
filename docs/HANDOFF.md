# Handoff: portfolio and profile README redesign

Read this file first. It lets a new agent in a fresh sandbox continue the work without starting over.
Last updated: 2026-12-31.

## 1. Goal

Muhammad Hammad (GitHub `mhd-Hammad`, AI/ML engineer, BS AI student at COMSATS Lahore) wants:

1. **Portfolio site** (`mhd-Hammad/portfolio`, GitHub Pages at https://mhd-hammad.github.io/portfolio/): premium, clean and creative, led by animation that explains AI concepts. The full concept is in [`docs/concept.md`](concept.md) ("One Question").
2. **Profile README** (`mhd-Hammad/mhd-Hammad`): premium and clean, matching the site.

## 2. What the user decided (do not re-ask or redo)

| Topic | Decision |
|---|---|
| Old VS Code layout | Rejected. Removed. |
| Minimal blog-style sites (brittanychiang, karpathy, leerob, paco …) | Rejected as references. He wants immersive 3D and animation. |
| Dark background with mint #5EF2C3 and violet #8B7BFF | Rejected ("do not like color choices"). |
| Palette | **Signal Paper** is in use: bg `#F2ECE1`, surface `#FAF6EE`, ink `#17150F`, muted `#7B7366`, accent orange `#FF4A1C`, accent-2 ink blue `#2B3A67`. Fonts: Instrument Serif, Inter, JetBrains Mono. He never explicitly confirmed it but didn't object. Colours are in one `:root` block (`css/style.css`) and `scenes/lib/palette.js`, so swapping is cheap. |
| Concept | "One Question" approved, including the security, confidentiality and tracing chapters he asked for. |
| Character | **Humanoid robot in the style of Tesla Optimus** (original design, no logos). It appears only inside the concept scenes, **not** as a mascot on the front page. |
| Rejected characters | A hand-built cartoon avatar of him, and a realistic MakeHuman human ("shitty character"). Both were deleted. Don't bring back human avatars. |
| Robot movement | He wants it smooth and natural. |
| Way of working | He wants speed: run sub-agents in parallel. |

## 3. Current state

### Portfolio repo: `mhd-Hammad/portfolio`
- **Branch:** `redesign-one-question`. **PR #1:** https://github.com/mhd-Hammad/portfolio/pull/1 (open, into `main`). Pages deploys from `main` at `/`, so merging publishes the site.
- **On the branch:**
  - The full new site: `index.html`, `css/`, `js/`, `scenes/`, `assets/`, `cv.pdf`.
  - `README.md`, which describes the site and its files.
  - **This file**, `docs/concept.md`, `docs/screenshots/`.
  - `docs/profile-readme/`: the finished profile README draft (see below).
  - `tools/robot/`: Blender source of the robot (v2 work in progress plus `v1/`).
  - `tools/setup-blender.sh`: installs headless Blender in a new sandbox.
  - `tools/og.html`: source of the share image `assets/og.png`.
- The old files `js/app.js`, `js/data.js` and `js/diagrams.js` were removed on this branch. They are still on `main` if you need content from them. The old animated architecture diagrams were the best part of the old site, and are a candidate for "Under the hood" panels.

### Profile README repo: `mhd-Hammad/mhd-Hammad`
- **Status: NOT pushed.** Pushing to this repo returned **HTTP 403** ("Resource not accessible by integration"): the sandbox's GitHub access does not cover this repo. The user has to grant it, or apply the change himself.
- The finished draft is saved on the portfolio branch at `docs/profile-readme/` (`README.md` plus `assets/header-light.svg` and `assets/header-dark.svg`). To apply it once access works:
  ```bash
  git clone https://github.com/mhd-Hammad/mhd-Hammad.git && cd mhd-Hammad
  git switch -c readme-redesign
  cp ../portfolio/docs/profile-readme/README.md README.md
  mkdir -p assets && cp ../portfolio/docs/profile-readme/assets/*.svg assets/
  git add -A && git commit -m "redesign profile readme with svg header and fewer badges"
  git push -u origin readme-redesign
  gh api repos/mhd-Hammad/mhd-Hammad/pulls -f title="Redesign profile README" -f head=readme-redesign -f base=master -f body="..."
  ```
  The default branch of that repo is **`master`**.
- What the draft does:
  - Removes the 76 shields badges, the typing SVG and the emoji headers.
  - Adds a self-contained SVG header for light and dark mode (text drawn as outlines, an orange SMIL pulse along question → tokens → retrieve → agents → guard → answer).
  - Featured projects in a 2×2 table, plus "More" and "How I build" sections.
  - One skillicons row. The commas in the URL are encoded as `%2C`, because `srcset` splits on commas.
- **Open wording check:** the old README called mazdor "plain Python", but the repo uses Pydantic AI. The draft says "built from scratch" and lists Pydantic AI.

## 4. The site in short (details in `README.md`)

- **Stack:** plain HTML, CSS and ES modules with no build step. Three.js 0.170 comes from unpkg through an import map; GSAP ScrollTrigger and Lenis come from jsDelivr.
- **Rendering:** there is one fixed WebGL canvas. Each `<section data-chapter>` drives `scenes/sceneN.js` with a scroll progress from 0 to 1.
  - Scenes load just before they are needed and crossfade over 0.6 s.
  - Scenes more than 2 chapters away are disposed.
- **Fallbacks:** reduced motion renders stills at progress 0.5, and without WebGL every chapter is plain text.
- **Scene contract:** `createScene({ renderer, canvas, character, quality, reducedMotion })` returns `{ scene, camera, update(progress, dt), resize(w,h), dispose(), robot }`.
  - Scenes must never change renderer state, because two scenes render at the same time during a crossfade.
  - Use `character.instance()` (a clone) in each scene.
- **Robot controller (`js/robot.js`):**
  - Each scene has a beat list that maps progress to a clip, with 0.5 s crossfades.
  - The head looks at a target, layered on the animation with damping and limits.
  - It breathes while idle.
  - The visor pulses while "thinking" and flashes orange on events (attack blocked, Confirm pressed).
  - The beats table is in `README.md` and in the site README section "Beats per scene".
- **Character loading:** `js/config.js` sets `CHARACTER.url = 'assets/robot.glb'` and `fallback: ''`. With no file, a simple primitive robot is drawn. The three.js Xbot stand-in was used during development but is **not** in the repo, because its Mixamo origin makes redistribution unclear.

## 5. Robot

### Previous: v1 (scripts in `tools/robot/v1/`)
- 1.73 m tall, Y-up, feet at the origin, faces +Z. 58k triangles, no textures.
- **Materials:** `shell` (pearl white with clearcoat), graphite joints, `visor_glass` (black), `visor` (emissive light line), `accent` (orange emissive strip on the neck).
- **Bones (50):**
  - Body: `root, hips, spine, chest, neck, head`
  - Arms: `shoulder, upper_arm, forearm, hand` (.L/.R)
  - Fingers: `thumb/index/middle/ring/pinky_01..03` (.L/.R)
  - Legs: `thigh, shin, foot` (.L/.R)
- **Clips (30 fps):** `idle` 4 s loop, `talk_gesture` 3, `point` 2.5, `reach` 3, `present` 2.5, `type` 3 loop, `think` 3, `wave` 2.5, `turn_to_camera` 2.5 (+X to +Z), `walk` 1.2 loop.
- Renders are in `docs/screenshots/robot-v1-contact-sheet.jpg`.
- **Honest assessment:** it's clean and the poses look natural, but it isn't Optimus-level. The head is a round "fishbowl" that is too large, the limbs are plain tubes, the shoulder caps look like balls, and the fingers look thin and claw-like.

### Shipped: v2 (`assets/robot.glb`, 2.60 MB, 57,314 tris)
- Same bones, clip names, lengths and material names as v1. Height 1.728 m.
- **Changes:**
  - Smaller head with a black face that wraps around the front.
  - Armoured shoulder caps.
  - Muscle-shaped thigh, calf, upper-arm and forearm shells.
  - Slimmer hands with a relaxed curl.
  - Sculpted chest and a narrower pelvis.
  - Deep black `visor_glass`.
  - `postglb.py` strips channels that never change.
  - `clipcheck.py` is a new numeric clipping check.
- **Known defects (fix next):**
  1. **Jagged grey patches on both lower shins just above the ankles**, visible in the three-quarter render. It is likely the calf shell intersecting the ankle or a shading glitch.
  2. The numeric check still flags overlaps: thigh into pelvis, 16.5 mm (turn_to_camera frame 28); bicep and forearm, 6.8 mm (wave frame 18); chest and bicep, about 5 mm (think frame 90). None of these showed up in renders.
  3. The helmet is still quite round from the side, and the muscle shapes are subtle from a distance.
  4. reach, type and talk_gesture were checked only numerically, not in renders.

### Rebuilding the robot
```bash
bash tools/setup-blender.sh                           # once per sandbox, installs bpy 5.0.1
cd tools/robot
./run.sh build.py --glb                               # builds the model, rig and animations, writes robot.blend and robot.glb
./run.sh postglb.py                                   # optional: strip unused channels (check its arguments first)
./run.sh render.py --fast                             # previews, written to tools/robot/renders/
./run.sh render.py                                    # final renders (Cycles CPU, about 2 min each)
./run.sh verify.py                                    # re-import: animations, bones, height, triangles
./run.sh sheet.py                                     # contact sheet
```
- **Files:**
  - `geo.py`: modelling and materials.
  - `rig.py`: the armature plus an IK pose solver.
  - `anim.py`: the clips.
  - `build.py`: runs everything.
  - `g_*.py` and `headdim.py`: v2 helper scripts.
- **How the animation is made:** key poses are solved with IK and baked to bone rotations, with easing, the head leading and the limbs following. Read `anim.py` before you change any motion.
- **Hard-coded paths:** some scripts still assume `/projects/sandbox/...`. `build.py` uses its own folder, and `render.py` now writes to `tools/robot/renders`. `grep -n /projects tools/robot/*.py` lists the rest. `run.sh` works out its own folder, and the variable `BLENDER_ROOT` (default `/projects/sandbox`) says where `.blender-env` lives.

## 6. Sandbox gotchas (these cost time before)

- **Read-only and denied paths:** `/tmp` is not usable (cleared and read-denied), and `~/.local` and `/projects/.*` are read-only. Put venvs, caches and temp files under `/projects/sandbox/`.
- **Blender:** it is not preinstalled. Use `tools/setup-blender.sh`; it uses `rpm2archive` because there is no `cpio` or `bsdtar`. There is no PIL either; the Blender image API works for resizing images.
- **Playwright:**
  - Load the power with `load_resource power::playwright::overview`.
  - Background `http.server` processes are killed between shell calls, and the shared browser can't reach them. **Serve files through Playwright route interception** (`context.route('http://site.local/**', ...)` reading files from disk). `file://` blocks ES modules.
  - The browser is **shared between parallel agents**. Each agent must create its own `browser.newContext()` and never navigate the default page.
  - Scripts for `browser_run_code_unsafe` may only be loaded from `/projects/sandbox/.kiro/artifacts/screenshots/`. Examples from earlier runs are there in the old sandbox but are not in the repo; re-create them as needed.
  - WebGL in headless mode is software rendering (SwiftShader) at 2–12 fps. **Real frame rate has never been measured**, so a real-device check is still open.
- **GitHub:**
  - Use `git push` and `gh api` REST only. `gh pr create` and other GraphQL commands fail.
  - Create PRs with `gh api repos/{owner}/{repo}/pulls -f title=... -f head=... -f base=...`.
  - `mhd-Hammad/mhd-Hammad` returns 403 for pushes (see section 3).
- **User preferences:**
  - Commit messages are short, all lowercase, with no punctuation or prefixes.
  - Normally work step by step and show results, but this user explicitly wants parallel agents and speed.
  - The user cannot see the terminal. Point them to the PR, or to files under the session's side panel.

## 7. Remaining work, in priority order

1. **Fix the robot v2 defects** (section 5), then re-screenshot all chapters and push to `redesign-one-question` (PR #1 updates automatically).
2. **Profile README:** get push access to `mhd-Hammad/mhd-Hammad` from the user and apply `docs/profile-readme/` (section 3). After merging, check on GitHub that the SVG animation plays and the icons render.
3. **Performance check** on a real GPU and phone. If needed, merge the glow tubes in the Retrieve and Act scenes, cut instance counts, or add an FPS-based quality drop.
4. **Polish items.** These were done in round 3: scene 8 robot larger on phones, scene 2 robot reaching into the cloud, scene 3 feet off the shelf, scenes 5 and 6 less busy with bigger labels, and an FPS-based quality drop (`QUALITY_DROP` in `js/config.js`). Still open:
  - Some text is under 11px at 1440px: the chapter 5 document body, the door number plates, the console screen, and the chapter 6 chat bubble body.
  - At progress 0.6 in chapter 6, the reply bubble passes behind the robot.
  - On phones, the robot in chapters 2 and 3 is small (about 90px).
  - Scene 7's timings are labelled illustrative only in "Under the hood", not on screen.

  Original list, kept for reference:
  - On phones, the robot in the Answer chapter is small.
  - In Understand, the robot stands apart from the point cloud.
  - In Retrieve, the robot's feet overlap the left shelf.
  - Protect and Keep private are still a bit busy, and small labels are hard to read at 1440 px.
  - Some illustrative numbers are invented for the visuals: attention weights, retrieval scores, trace timings, the 0.98 injection score, and the mock customer "Sara Malik". They are labelled as illustrative or mock; keep them labelled.
5. **Maybe:** bring the old animated architecture diagrams from `main` (`js/diagrams.js`) into the "Under the hood" panels.
6. **After merging PR #1:** confirm the live site loads, the OG image shows when the link is shared, and `cv.pdf` downloads.
7. **Repo housekeeping the user may want:** a description and homepage for the portfolio repo, and a tidier description for mazdor. These are only suggestions; nothing was done.

## 8. Content facts that may be used (don't invent others)

| Project | Facts |
|---|---|
| immigration-rag | US employment-based immigration law. About 4,900 law clauses and 5,500 decision passages. LangGraph, hybrid search in Qdrant, reranking, PII masking, citation checking, Langfuse. Live at https://immigration-rag.coaade.app/ |
| bank-multiagent | LangGraph coordinator plus agents, MCP servers, confirm-before-execute, PII redaction, Lakera Guard, Langfuse, mock data. |
| mazdor | Coding agent built from scratch with Pydantic AI. Plans, edits files, runs commands in a sandbox, searches the web, uses subagents and context summarization. Traced with Opik. |
| mcp-knowledge-base | MCP server with SQLite FTS5. On PyPI as `sqlite-kb-mcp`. |
| rag-from-scratch | Section-aware chunking plus hybrid search reached a 93.3% hit rate in his test. |
| VoxShield | Detects AI-cloned voice notes with ResNet18, Grad-CAM and attention pooling. University project. |
| Engade | Classroom engagement from MediaPipe face landmarks (head pose, blinks, mouth). Streamlit dashboard. Runs locally and stores no video. |
| shipment-management-fastapi | FastAPI, SQLModel, async PostgreSQL, JWT with argon2, per-seller access, status history, Docker Compose. |
| REVV | Three.js and GSAP hypercar site, https://revv-mu.vercel.app |
| HeartwoodDefense | Unity 6 3D tower defense game for Android. |

- **Education:** BS Artificial Intelligence, COMSATS University Islamabad, Lahore Campus, 2024–2028. CGPA 3.54 appears only in the CV.
- **Certifications:** RAG (DeepLearning.AI), AI Agents and Agentic AI Architecture in Python (Vanderbilt), Vertex AI ML (Google Cloud), AWS AI Practitioner Challenge (Udacity), Aspire Leaders Program.
- **Contact:** hamaadhaneef533@gmail.com, https://www.linkedin.com/in/muhammad-hammad-592337259/, https://github.com/mhd-Hammad
- `clinical-mind` and `tripwire` exist but have no public description. Don't feature them without asking.
