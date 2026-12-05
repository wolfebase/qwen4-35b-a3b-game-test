# Polish Notes

Running log of findings from polish-audit passes. Fixed items are struck through with the fix noted; open items stay listed.

## 2026-12-05 (motes tick)

**Fixed:**
- ~~Ford reads as a subtle dip; no splash at the hooves~~ — crossing the river now kicks up pale-blue splash particles at the feet (rate scales with speed) plus a short filtered-noise splash sound (`GameAudio.splash`). Verified by pinning the rider in the ford at speed: ~5 splash particles alive at steady state.

## 2026-12-05 (lantern tick)

**Fixed:**
- ~~V pressed mid-conversation was silently dropped~~ — `toggleWolfMode` now sets `pendingWolfToggle` when a dialogue is open, and `nextLine` consumes it the moment the talk ends (re-queuing itself if the callback opened another dialogue). The press can no longer be eaten.

## 2026-12-05 (hideout tick)

**Fixed:**
- ~~Intermittent `TypeError: fullText.slice` in the dialogue typewriter~~ — hardened both ends: `showDialogue` now filters out non-string/empty lines and still fires the onEnd callback when nothing is left to say (so chapter flow can't stall), and `nextLine` coerces the shifted entry with `String(... || '')` plus a skip-and-recurse guard. Verified: full hideout stash cycle + wolf toggle, zero console errors on local and live builds.

## 2026-12-05 audit (post wolf/wanted/encounters)

**Fixed this pass:**
- ~~River trench trapped the rider~~ — the riverbed carved to −17…−26 m while the water plane sat at −10, so riding in meant being submerged under the surface with no way out but R. Now the inner 14 m is a shallow **ford** (floor at WATER_LEVEL−0.8) and the water planes sit at −6.2: you splash through knee-deep instead of drowning. Verified crossing on horseback at speed 14.
- ~~Controls hints didn't mention the wolf~~ — both the in-game hint and the title-screen keys list now show `V — become the wolf · H — howl · SPACE — pounce`.

**Verified healthy:**
- Story chapter I plays start-to-finish: intro → lantern collect (gating works: marker won't complete until 3/3) → outro → chapter II.
- Save/load: reload → Continue Ride restores chapter, position, and objective correctly. All `longRideHome.*` keys present.
- Performance: **60 FPS** with storm + full night + meteor shower + encounter figure simultaneously.
- Stats panel shows Pelts + Coin rows; journal/map/stats panels open and close cleanly; wanted HUD hidden at 0 stars.

**Open (non-critical):**
- ~~Wolf-mode toggle parity~~ — fixed in the lantern tick: V now queues during dialogue and lands when the talk ends (see top section).
- ~~The ford reads as a subtle dip~~ — fixed in the motes tick: splash particles + splash sound at the hooves when crossing (see top section).
- Spring hollow floor sits well below the waterline but has no water mesh except the small pool — intentional (it's a dry bowl with a glowing pool), no action needed.