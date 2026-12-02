# NEXUS V2.8

A personal intelligence and finance surface: four static pages plus one Cloudflare
Worker that serves them with read-only market, identity and timetable APIs.

No framework, no bundler, no database on this host. Every page is a single
self-contained HTML file; the Worker only adds the `/api/*` routes and serves the
built assets from the platform `ASSETS` binding.

## Live site

| URL | Page |
| --- | --- |
| <https://nexus-quotes-u8sn10.freebuff.site/> | Landing page — "Good morning, Harish · NEXUS" |
| <https://nexus-quotes-u8sn10.freebuff.site/nexus> | NEXUS command surface, with the rotating market/economy quote |
| <https://nexus-quotes-u8sn10.freebuff.site/dashboard> | Bloomberg-style finance dashboard |

## Layout

| Path | What it is |
| --- | --- |
| `index.html` | NEXUS landing page (greeting, clock, module shortcuts) |
| `nexus.html` | Command surface: hero quote, Arbor timetable card, connector states |
| `dashboard.html` | Finance dashboard: tiles, price chart, sector race, breadth, detail panel |
| `laocoon-cinematic.html` | The original scroll-driven Three.js page (Laocoön bronze horse) |
| `worker/index.js` | Cloudflare Worker: `/api/*` routes, then `env.ASSETS` |
| `deploy.json` | Sites deploy manifest — Worker entrypoint plus `./dist` assets |
| `package.json` | `dev`, `build`, `preview` scripts only |
| `arbor.test.mjs` | Arbor connector state-machine test (52 assertions, 14 groups) |
| `verify-spec.mjs` | Structural spec check for the Laocoön page |
| `nexus/` | Separate Next.js app (private owner console), not served by this Worker |

## How the pages behave

**Rotating quote (`nexus.html`).** The greeting quote is chosen from 14
market/economy lines by `Math.floor(Date.now() / QUOTE_SLOT_MS) % QUOTES.length`,
where `QUOTE_SLOT_MS` is ten minutes of wall-clock time. It is stable inside a slot
and changes at the boundary; a timer plus `visibilitychange`/`pageshow` handlers
re-sync a page that was asleep. `Welcome, Harish.` sits under the quote.

**Dashboard (`dashboard.html`).** Tiles, chart, sector race and breadth all come
from `/api/finance/*`. Provider data is delayed upstream data — nothing is
generated, estimated or simulated, and a provider failure is reported as
unavailable rather than filled in.

## API

All routes are read-only except the chat POST.

| Route | Notes |
| --- | --- |
| `GET /api/finance/market?class=stocks\|crypto\|etf\|commodities` | Yahoo Finance chart endpoint (CoinGecko for crypto), cached 60 s |
| `GET /api/finance/series?symbol=AAPL&days=7\|30\|90` | Cached 180 s |
| `GET /api/finance/portfolio?class=...` | Equal-weight snapshot of the class |
| `GET /api/whoami` | Anonymous development viewer on this host |
| `GET /api/arbor/timetable` | School timetable; needs the Arbor env vars, otherwise `state: "unconfigured"`. Cached 300 s on the path alone |
| `POST /api/ai/chat` | Reports that no model is configured instead of inventing a reply |

## Environment

Copy `.env.example` to `.env.local` and fill in what you actually use. Only the
Arbor trio is read by this Worker; the rest belong to the `nexus/` Next.js app.
Secrets are never committed — `.env*` is ignored.

## Run locally

```sh
npm run dev          # python3 -m http.server on :3000, bound to 0.0.0.0
```

Open `http://localhost:3000/index.html`, `/dashboard.html` or `/nexus.html`.
The static server does not implement `/api/*`, so the dashboard and the Arbor card
report unavailable data locally — that is expected, not a bug.

## Build and test

```sh
npm run build                       # index, dashboard and nexus into dist/
npm run preview                     # serve dist/ on :4173
node arbor.test.mjs                 # ALL ARBOR TESTS PASSED
node verify-spec.mjs laocoon-cinematic.html   # 169/169 checks passed
```

`verify-spec.mjs` checks the Laocoön page, which now lives in
`laocoon-cinematic.html`; `index.html` is the NEXUS landing page, so running the
spec against it fails by design.

## Deploy

`deploy.json` points a Freebuff Sites / Cloudflare deployment at
`worker/index.js` with `dist/` as static assets, so the Worker serves the pages
*and* the APIs from one origin.

Hosting the repo on **GitHub Pages** would serve the HTML but not the Worker:
`/api/finance/*`, `/api/whoami` and `/api/arbor/timetable` would 404, and the
pages use root-absolute links (`/dashboard`, `/nexus`), which break under a
`/Nexus-V2.8/` base path. For a working deployment connect the repo to a
Workers-capable host instead.

## Credits

Three.js r0.160 and `GLTFLoader` load from unpkg in `laocoon-cinematic.html`; the
model and editorial image come from the public asset bucket declared as
`ASSET_BASE_URL` in that file.
