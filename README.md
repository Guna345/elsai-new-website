# The Play — agent orchestration on a basketball court (scroll story)

A ball is passed through six players on a navy/orange court, then the last player shoots it into the hoop. The story is driven by scrolling (Three.js), with Auto-play, Skip intro and progress ticks.

## Just view it
Open `dist/index.html` — one self-contained file, works by double-click (no server needed).

## Develop
Source is `index.html` + `js/main.js` (ES modules, Three.js vendored in `vendor/`). Serve the folder, e.g. `python3 -m http.server`, and open http://127.0.0.1:8000.
Rebuild the single file after changes (needs `npm i esbuild`):

    python3 build.py

## Where to edit
- Copy and chapters: `COPY` / `CHAPTERS` at the top of `js/main.js` (placeholder text).
- Players, passes and shot timing: `IDS`, `ROUTES`, `PASSES`, `SHOT` in `js/main.js`.
- Camera path: `CAM` keyframes.
- `?t=5.2` freezes the story clock; `?record=1` records a preview video (see `js/record.js`).

`preview/lsi-hero-preview.mp4` is a rendered walkthrough.

## Themes / branches
- `main`: navy floor + burnt-orange paint palette (from the brand reference image), centred serif opening, role tags, handoff callouts and live agent log. `preview/lsi-hero-preview.mp4` is recorded from this version.
- `updated`: the same layout in a near-white / grey Anthropic-style palette.
- `v1-navy-court`: the earlier left-aligned navy layout.
