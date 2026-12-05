# The Long Ride Home

An open-world horseback riding game with a complete story mode, built with Three.js. Runs entirely locally — no internet needed (Three.js is vendored).

## Launch

```bash
./start.sh
```

Opens http://localhost:8390 in your browser. Ctrl+C to stop.

Or manually: `python3 -m http.server 8390` in this folder, then open the URL.

## Play

- **W / S** — ride forward / slow & reverse
- **A / D** — steer
- **SHIFT** — gallop
- **E** — talk to NPCs, pay respects, advance dialogue
- **C** — cycle camera (chase / close / cinematic)
- **Mouse drag** — look around
- **R** — teleport back to the village if stuck

## Story

Six chapters: ride south to Grandpa's marker, find the hermit Mara in the Wolfwood, fetch blue spring-light, climb the Windward Cliffs, light the lighthouse beacon, and ride home to Emberstead. Progress auto-saves to your browser (localStorage) — "Continue Ride" appears on the title screen after you've started. Free Roam mode unlocks the whole world with no objectives.

## Structure

- `index.html` — UI shell + styles
- `js/story.js` — chapters, dialogue, ambient lines (edit this to change the story)
- `js/world.js` — terrain, river, Wolfwood, village, cabin, lighthouse
- `js/horse.js` — horse model, gaits, animation
- `js/main.js` — game loop, camera, story engine, saves
- `vendor/three.min.js` — Three.js r158 (local copy)

## Notes

- Terrain is procedural (`terrainHeight()` in world.js) — objectives are placed to match landmarks. If you move a landmark, move its objective in story.js too.
- The beacon lights automatically at the end of Chapter V and stays lit in saves.
## Live

Play it in the browser: **https://qwen4a3b.twolfe.io** (Cloudflare Pages project `horseride`).

Deploy after changes:

```bash
npx wrangler pages deploy . --project-name=horseride --branch=main --commit-dirty=true
```
