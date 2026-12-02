# Laocoön — Bronze and Time

A cinematic, scroll-driven WebGL page: a bronze horse on a black stage, a 360° camera
orbit driven by scroll, forge sparks, and a liquid-bronze background shader that shifts
to sapphire as you scroll.

Everything lives in one self-contained file, `index.html` (HTML + CSS + ES-module JS).
Three.js r0.160 and `GLTFLoader` load from unpkg via an importmap; the model and the
editorial image come from the public asset bucket declared as `ASSET_BASE_URL` in the
script. No build step, no framework, no bundler.

## Run locally

```sh
npm run dev      # python3 -m http.server on :3000, bound to 0.0.0.0
```

Open the printed URL. Scroll the full 900vh page to drive the camera orbit, slide
reveals, grid dots, story progress and the shader palette.

## Edit

- `index.html` — the whole site. Copy, colours, typography, camera constants, shader and
  interaction all sit in this file.

## Build and publish

```sh
npm run build    # copies index.html into dist/
```

`deploy.json` deploys `dist/` through `worker/index.js`, which serves the built assets
via the platform `ASSETS` binding.
