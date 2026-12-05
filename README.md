# 🐎 The Long Ride Home

**An open-world horseback riding game that runs in your browser.** No installs, no accounts, no internet needed after it loads — just you and a mare named Bramble, six chapters of story, and a whole valley to ride.

### ▶ Play it now: **[https://qwen4a3b.twolfe.io](https://qwen4a3b.twolfe.io)**

Click **New Ride** for the story, or **Free Roam** to explore everything with no objectives. Progress saves automatically in your browser.

---

## The Story

A letter arrives: Grandpa Aldous, who taught you to ride before you could walk, is fading. The village of Emberstead hasn't been the same since the old lighthouse went dark. You are the last of his family who still knows the way.

Six chapters take you from the village gate, south through the Greenwold and the Wolfwood, up to a spring that burns like blue oil, over the Windward Cliffs, and finally — lighting the great beacon — home.

## What's Out There

- **A living world** — day/night cycle with sunrise and sunset colors, rain, snow, storms with lightning, wind in the grass
- **Wildlife** — foxes that dart at dusk, ducks on the pond, birds that spook if you gallop too low, fireflies, dragonflies, butterflies
- **Night sky** — a full lunar cycle with moon phases, aurora ribbons, shooting stars, rare midnight meteor showers, and the Milky Way arcing overhead in dark skies
- **Secrets** — 8 pages of Grandpa's journal, 5 hidden wishing stones, a side quest, fishing at the Blue Spring (golden trout by day, moon carp by night)
- **A village dog** — Biscuit greets you at the porch by day and goes home to sleep at night
- **After storms** — rainbows park themselves in the sky opposite the sun
- **26 achievements**, a photo mode with gallery (F to capture, G to browse), horse customization at the stable

## Controls

| Key | Action |
|---|---|
| W / S | Ride forward / slow & reverse |
| A / D | Steer |
| SHIFT | Gallop |
| E | Talk, interact, advance dialogue |
| C | Cycle camera (chase / close / cinematic) |
| Mouse drag | Look around |
| B | Bramble whinnies and shakes her mane |
| N | Bend time (normal / halt / 5× speed) |
| F | Capture a photo (in photo mode) |
| G | Open the photo gallery |
| R | Teleport back to the village if stuck |

## Run It Locally

The game is fully self-contained — no build step, no dependencies to install:

```bash
git clone https://github.com/wolfebase/horseride.git
cd horseride
./start.sh          # serves on http://localhost:8390
```

(Or any static file server works — it's plain HTML/JS.)

## How It's Built

- **Three.js r158** (vendored locally, no CDN) — everything renders from code: terrain, models, sky, weather. Zero image assets; all textures are procedural canvases.
- **Procedural terrain** (`terrainHeight()` in `world.js`) — one continuous 900×900 m heightfield with a meandering river, hills, cliffs, and a lake.
- **~7,000 lines of hand-written JS**, no engine, no framework:

| File | What lives there |
|---|---|
| `index.html` | UI shell + all styles |
| `js/story.js` | Chapters, dialogue, achievements, lore (edit this to change the story) |
| `js/world.js` | Terrain, river, forest, village, lighthouse, wildlife behaviors |
| `js/horse.js` | Bramble's model, gaits, animation |
| `js/fx.js` | Sky, weather, aurora, meteors, fireflies, audio synthesis |
| `js/main.js` | Game loop, camera, story engine, saves, interactions |

## Deployment Pipeline

This repo is deployed continuously to Cloudflare Pages:

- **Live site:** https://qwen4a3b.twolfe.io (custom domain on Cloudflare Pages project `horseride`)
- **Cadence:** changes are committed and pushed here, then deployed with `wrangler pages deploy` — the live site tracks this repo.
- Manual deploy:

```bash
npx wrangler pages deploy . --project-name=horseride --branch=main --commit-dirty=true
```

## Notes for Tinkerers

- Objectives are placed to match landmarks in `world.js`. If you move a landmark, move its objective in `story.js` too.
- Saves live in `localStorage` under `longRideHome.*` keys — clearing them starts a fresh ride.
- The beacon lights automatically at the end of Chapter V and stays lit in saves.

---

*Ride slow, kid.*