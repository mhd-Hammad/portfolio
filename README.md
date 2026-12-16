# Muhammad Hammad · Portfolio

A single-page, agent-themed portfolio for an AI/ML engineer: an animated agent swarm in the background, a hero "agent console" that runs scripted demos, sections that light up like steps of one agent run, and an **animated architecture diagram** for each project drawn from its real source code.

Plain HTML, CSS, and JavaScript. No build step and no dependencies.

## Files

```
index.html          page shell (nav, progress rail, footer)
css/style.css       layout, dark/light themes, animations
css/diagram.css     styles for the architecture diagrams
js/data.js          ALL content: text, skills, projects, research, certifications, links
js/app.js           sections, hero console demo, project switcher, theme, contact form
js/diagrams.js      the animated architecture diagrams
js/swarm.js         the background agent-swarm animation
assets/favicon.svg
cv.pdf              your CV
```

## Editing content

Everything you'd normally change is in `js/data.js`:

- `email`: add your email to show the email icon and the contact form.
- `photo`: add e.g. `photo: 'assets/me.png'` to show your photo instead of the animated network.
- `projects`, `skills`, `certifications`: edit the lists.

## Run locally

```bash
python3 -m http.server 8000
# open http://localhost:8000
```

## Deploy

Any static host works. On Vercel: import the GitHub repo, keep the framework preset on **Other**, leave the build command empty, and deploy. GitHub Pages also works (Settings → Pages → deploy from `main`).

## Credits

The first version was inspired by [Muhammad Haris Ahsan's portfolio](https://github.com/Haris-Mughal/Haris-Portfolio) (MIT). The code here is written from scratch.
