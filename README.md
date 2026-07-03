# JavaScript Pro, The Interactive Study Guide

An interactive study website generated from the notes in
[Captain-Price-1/Javascript-Pro-UDEMY](https://github.com/Captain-Price-1/Javascript-Pro-UDEMY).

The raw course notes are markdown files full of commented code. This site rebuilds them
as a real study guide: every topic gets a written explanation, curated code examples with
expected output, diagrams, runnable in-page playgrounds, and one interactive visualizer
per module for the concept that is hardest to picture (the event loop, the prototype
chain, closures in loops, debounce vs throttle, and so on).

## Structure

```
docs/                    the whole website (static, no build step)
  index.html             home page and course map
  modules/*.html         one page per module (12 modules)
  assets/style.css       shared design (dark and light theme)
  assets/app.js          sidebar, search, playgrounds, syntax highlighting
  assets/nav.js          generated sidebar data
  assets/search-data.js  generated search index
  .nojekyll              tells GitHub Pages to serve the files as-is
tools/build_index.py     regenerates nav.js and search-data.js from the pages
tools/_template.html     skeleton used when authoring a new module page
```

## Run locally

No build step. Either open `docs/index.html` directly in a browser, or serve it:

```bash
python3 -m http.server 4173 -d docs
# then open http://localhost:4173
```

## After editing content

If you add, remove, or rename a `<section class="topic">` in any module page,
regenerate the sidebar and search index:

```bash
python3 tools/build_index.py
```

## Deploy to GitHub Pages

The site is plain static files under `docs/`, so GitHub Pages can serve it directly:
push this repository to GitHub, then in the repository settings enable
Pages with source "Deploy from a branch", branch `main`, folder `/docs`.
