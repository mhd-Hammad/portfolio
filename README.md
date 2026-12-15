# Muhammad Hammad · Portfolio

A VS Code-style portfolio for an AI/ML engineer. Each project has an **animated architecture diagram** drawn from the project's real source code: the boxes are the actual files and LangGraph nodes, and a request moves through them in the order the code runs, with a live trace log underneath.

Plain HTML, CSS, and JavaScript. No build step and no dependencies.

## Files

```
index.html          page shell (title bar, explorer, tabs, status bar)
css/style.css       layout, the three themes, animations
js/data.js          ALL content: text, skills, projects, certifications, links
js/diagrams.js      the animated architecture diagrams
js/app.js           routing, tabs, themes, page views
assets/favicon.svg
cv.pdf              add your CV here (the site detects it automatically)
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

Layout inspired by [Muhammad Haris Ahsan's portfolio](https://github.com/Haris-Mughal/Haris-Portfolio) (MIT). The code here is written from scratch.
