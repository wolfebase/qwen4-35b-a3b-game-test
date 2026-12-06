# Polish Notes

Running log of findings from polish-audit passes. Fixed items are struck through with the fix noted; open items stay listed.


## 2026-12-06 (batch: trodden surfaces take a dusting, not a burial)

**Fixed — the brown band under full snow was the road, and roads now take snow.** The "paddock" that stayed bare while everything around it whitened turned out to be road ribbon: `ROAD_PATHS` includes the village fields loop, so two brown ribbons run parallel there and the fence line between them made the pair read as a paddock. The winter judgment: trodden surfaces should read as winter, not as missing snow. The road material (`buildRoads` → `userData.roadMat`) now lerps 0.55 toward snow white and the fence wood (`buildFences` → `userData.fenceMat`) 0.5, inside the same snowMix block that whitens terrain, roofs, tufts and reeds — a dusting that keeps the ribbon legible as a road instead of burying it. Deep-winter screenshot: packed-snow path, dusted fence rails, valley reads winter end to end; summer untouched by construction (factor zero, and the block never runs at mix 0).

**Left open, recorded — one wood structure still stands bare.** The long bridge/deck rail crossing the road at the village gate keeps its brown under full snow: a separate material inside its own builder, shaded wood rather than trodden ground, so judged minor this batch. The three-line exposure pattern (`userData` material + base colour + lerp in the snowMix block) applies whenever a pass wants it.

## 2026-12-06 (batch: dawn lets the valley go its silk)

**Added — Gossamer, the spiders' balloons of first light.** Inventory first: crickets, rainbow, dew and the sky are all filled; spider/silk/gossamer were zero hits — the missing dawn note was the air itself. One draw call: sixty additive points with per-particle colour, each glinting on its own slow sine, drifting east on the dawn air, reseeded around the rider whenever the ring empties so the phenomenon is findable anywhere in the warm seasons. The gate is a time window — sunY between 0.02 and 0.34, the hour around dawn (measured: clock 0.27 → sunY 0.13, clock 0.33 → 0.49), settled weather, spring to autumn. Ride through unhurried (under 6 m/s) for five seconds and the air is shared: achievement 206, "The Valley Lets Go Its Silk", with its own verse. The witness clock resets whenever the gate closes, so dawns cannot be pre-charged — verified: noon reads op 0 / wit 0 / hidden, then dawn again op 0.91 with wit exactly 6.0.

**Fixed before shipping — the silk glinted as square pixels.** The first pass used a bare PointsMaterial; at two to six pixels the squares read as dust on the lens, not light. Now a 32 px radial-gradient canvas sprite — the same inline pattern the milky way's glow clouds use, whose comment cites the same hard-quad reason; that helper is local to the sky builder, not shared, so nothing was duplicated. Re-shot headless: soft round motes over the dawn meadow, achievement toast and the sundogs' crown sharing the frame.

**Note, recorded — my own probe moved the window.** The first dawn probe read witness 14.1 before I had stood still that long: my time-sweep probe had walked the world through the dawn window itself (sunY easing 0.13 → 0.31 between my sets), and the clock accumulated honestly while it did. Not a bug — the reset is the guarantee, and the reset is what got verified. When a number looks impossible, check whether the probe left the world somewhere the narrative did not.

## 2026-12-06 (batch: the meadow lends you a wing)

**Added — butterflies scatter from a gallop and land on stillness.** The meadow's butterflies existed as pure decoration (flutter around a home point, nothing else). They now read as wildlife: a gallop within five metres scatters them — they climb and drift away on an offset that eases back over ~10 s — and standing still six seconds in a warm-season day meadow, the nearest wing inside 14 m decides the rider is a flower, eases onto the hat brim and perches there with wings breathing open and shut for 7–10 s, then returns to the flowers with a ten-second cooldown. First perch is achievement 205, "A Meadow's Gift", with its own verse, and the butterfly joins the journal bestiary at r 12. Verified headless: 16 visible in summer day; stillT eases past 6 → landed, the hat perch in frame, `meadowgift` true in achUnlocked; rider placed 2 m from a blade at 12 m/s lifts scatter to 8.1 and eases back; winter hides all sixteen (vis 0); audit clean at 205; no new UI, so phones are untouched.

**Observation, recorded — a brown band beside the road under full snow.** Deep-winter screenshots show the paddock between the road and the village fence staying bare brown while terrain, roofs and reeds all take snow. A raycast probe through those pixels returns a flat white sheet at y −0.9 (the snow/ice plane) under the trodden ground, and the road itself is bare too — trodden surfaces staying brown may be intentional (the road reads that way), but the paddock has not been judged. Resolved in the "trodden surfaces take a dusting" batch above: the band was road ribbon, and roads and fence wood now take a snow dusting.

**Note, recorded — the plural hid the system from my own inventory.** The batch idea was "add butterflies"; the inventory grep for `butterfly` returned zero systems, because the class is `Butterflies` and "Butterflies" does not contain the string "Butterfly" — the only hit was the section header. Rule: grep the plural, the singular and the section-header convention (`---------- Name`, which every system here carries), not one spelling.

## 2026-12-06 (batch: the valley drops a duplicate; the grass turns to straw)

**Removed — a second set of reeds nobody was tinting.** The winter screenshot showed saturated green spikes standing in full snow at the water's edge. Inventory found two reed systems: `RiverReeds` (fx.js — 550 swaying blades on the true waterline, per-instance frost, cattail heads) and a leftover static `buildReeds` (world.js — 260 olive planes parked 16–24 m off the channel, no sway, no frost, no heads, return value discarded). The green-under-snow was the duplicate, and it also drew a second, worse reed band beside the better one. The call and the function are gone; the swaying frosted band is the only reeds now.

**Fixed — grass tufts were green all year.** The 300 scatter tufts share one material nothing ever tinted, so they stood green cones through full snow cover (the "colourful cones under snow" from the coat-dust screenshot: meadow flowers were never the culprit — they hide in winter correctly; the tufts were the gap). The tuft material now rides the existing snowMix block — the same one that whitens the terrain, the roofs and frosts the reeds — green → dead-grass straw at `snowMix * 0.85`, base colour kept in `userData` exactly like the roof mats. Exposed through `scatterG.userData.tuftMat` at the build call.

**Note, recorded — a system with no driver and no hook is a leftover.** The duplicate survived because nothing references it: no hook, no update call, no tint. The frost hook (`reeds.setFrost`) pointed at the fx.js class and that was the whole trace. Before winterizing a system, check whether a better one already owns the same ground — sometimes the fix is deletion. Verified: node --check clean; fresh browser (cache trap); summer bank still reeds-and-heads; 7 s into deep winter the reeds read pale, the tufts read straw, 0 console errors — and the tuft line sits two lines below `setFrost` in the same block, so the reeds frosting is the proof it ran.

## 2026-12-06 (batch: the coat takes the weather; the hawk clears the rise)

**Added — snow dusts the coat.** The wet-darkening sheen on the horse already existed (rain darkens the bay, emissive gloss follows); snowfall had no answer. A `dustLevel` now builds while it snows (slow, ~16 s to full) and melts out at twice that once it stops, lerping the coat 0.35 toward winter white on top of the wet darkening — inside the existing coat-weathering block, not beside it. Verified: 20 s of snowfall puts the coat at hex 938580 against a base of 6b4226, twelve seconds after the sky clears it is mid-melt at 765849, and a full-winter screenshot shows the pale coat reading against the snow.

**Fixed — the hawk's circuit could put a wing in a rise.** Circuit altitude sampled only the thermal's centre terrain; a thermal drifting onto a slope could hang a banking wing in the hillside. The circuit now respects the highest ground on the circle (four radius samples), and the curious descent clears the edge too. Inert on flat country, as measured: clear-day AGL 66, visible, circling.

**Trap, recorded — my own second copy, caught by verification.** This batch first shipped a parallel wet/dust coat line in the ambient update; the colour never moved. The game already owned the coat colour — a later block in the same frame rewrote it every frame — and the batch-start inventory grep *had* looked for `coat` in main.js but was piped through `head -8`, and all eight hits came from horse.js. The main.js answers were truncated out of my own sight. The rule now stands: an inventory grep asking "does X exist" never gets a `head`, and when a new visual refuses to appear while its driver provably runs, suspect a second writer later in the frame — the trace that settled it: set the value by hand, read it back one frame later, see what overwrites it.

## 2026-12-06 (batch: bank the ride before the browser does)

**Fixed — a hidden tab lost the ride.** `visibilitychange` suspended the audio and nothing else. Free roam autosaves every five seconds, but story beats, the last position and anything since the last beat lived only in memory — and phones kill background tabs without warning, mid-ride, with no unload chance. `visibilitychange` (hidden) and `pagehide` (what iOS leans on for close/switch) now both call `save()`, which carries its own story-over-freeroam clobber guard, and both skip the title screen. Verified end to end: teleport to (140,−30), fire pagehide, reload, Continue — the rider stands at (140,−30).

**Verified — the new drag-look works with a finger.** The pointer-event orbit/pitch added for the hawks was tested at 390×844 with `?touch=1`: the gallop thumb accelerates to 21.2 m/s as before, and a touch drag on the canvas pitches the camera from world-dir Y −0.23 (horizon) to +0.75 (sky) — so the shower, the hawk and the aurora are now in reach on phones too, which is half of why the pitch landed. Taps still pat and act; drags that start on the horse also pat, which is the existing pointerdown behaviour and reads as a happy accident, not a bug.

**Note, recorded — headless has no fingers.** `touchscreen.tap` needs hasTouch on the browser context, which playwright-cli cannot set; touch was verified by dispatching synthetic PointerEvents straight at the real handlers — the same event stream a finger produces, pointerType included.

## 2026-12-06 (batch: the valley learns the sound of weather)

**Added — rain and snow finally speak.** Enumerating the audio vocabulary found the biggest sensory gap in the game: rain was silent. The sky opens, streaks fall, rings pucker the puddles — and the only sound was the thunder that came after. Two looped noise voices join the wind now: a bandpassed patter for rain and a high airy hiss for snowfall, both at zero gain until the weather asks. The rain level follows the global weather *and* the local passing shower cell (distance-faded), so riding out of a cell drains the patter behind you; the snow hiss swells with the blizzard; and the wind leans in (+0.045 over its base) while a storm or blizzard is up. Verified headless: ctx running after the start gesture, rain gain 0.046 at intensity 0.83, snow 0.022 at its half level without a blizzard, both back to zero on clear, wind returning to base through its LFO band.

**Note, recorded — throttle the gain events.** The drive runs every frame but only calls `setWeatherAudio` when a rounded level (0.05 steps) actually changes; `setTargetAtTime` events would otherwise pile up on the AudioParam timeline a few hundred times a minute for no audible difference. The gains do their own smoothing, so the throttle is inaudible.

## 2026-12-06 (batch: the shower gets a radiant)

**Fixed — the shower was sparks, not light.** MeteorShower threw every streak in a random horizontal bearing, so the sky opened like a sprinkler. A real shower is near-parallel light diverging from one patch of sky: each shower now picks a radiant (random azimuth, 54–72° up) and births its meteors around that patch in a narrow 12% cone flying away from it. Verified headless: 29 live meteors with velocity-vs-radiant dot 0.997–1.0, and an NDC probe putting them mid-frame before a single screenshot was trusted.

**Fixed — the first radiant was literally invisible.** Birthed at 520 m with `size: 1.6` and size-attenuation, each meteor was a sub-pixel additive dot: the NDC probe said on-screen at opacity 0.95 while the screenshot showed clean sky. The radiant came in to 340 m and the point size went to 3.0; the near-far size gradient now reads as depth, and the convergence carries the spectacle. Honest note: Points cannot draw trails, so a shower is parallel glowing dots on the move, not streaks — the radiant is what makes it read.

**Fixed — the shower toast fired ~300 times.** `update` returned "started" on every frame for the first five seconds of every shower, and main.js toasts (plus re-checks the camera pitch) on each true. Latched to the first frame.

**Trap, recorded — the duplicate-key trap, again.** The new `forceShower` hook was shadowed two lines below by a pre-existing `forceShower` (the rain showerCell's) in the same `window.__game` literal — last key wins, no warning. This is the same trap logged for the calm-ride `calm` key; it recurred because the key was added without grepping its exact name first. Renamed `forceMeteors`. The rule now stands: grep the hook name before adding it, every time.

## 2026-12-06 (batch: the valley gets a sentinel)

**Added — two hawks ride the thermals.** The kestrel works the meadow at five metres; nothing worked the sky at sixty. Two hawks circle slow, wandering thermals over the west meadow and the east valley — flap in bursts, hold a long glide with a slight dihedral sway, bank into the turn, one left-hand circuit and one right — and every half-minute or so fold their wings and stoop: radius tightens, nose follows the dive, pull out and climb back. They are day birds and storm-shy: gone at night and in rain or blizzard, when the owls take the watch.

**Added — the hawk notices you.** Stand still under a circuit for a couple of seconds and the hawk slows, folds a little, and eases down to twenty-four metres to look — then a thin descending scream, far off, because it is far off. Achievement 204, "The Same Wind". It also joins the journal as the twelfth resident, noted by standing under its circuit.

**Fixed — the camera could not look up all day.** The photo-mode hint has always said "drag to look", but the drag handler was mouse-only and yaw-only: vertical drags did nothing on desktop and touch had no look handler at all. So every sky spectacle — the hawk's circuit, the sundogs' crown, the aurora overhead — sat above the frame's top edge in daylight, unphotographable. Drag is now pointer events (mouse, touch, pen), vertical drag pitches the look point (clamped so the horizon never flips), and the canvas carries `touch-action: none` so phones hand the gesture to the game instead of the browser's overscroll. Verified: dragging up puts a stooping hawk in frame at thirty metres; a plain ride without dragging frames the horizon exactly as before.

**Trap, recorded — a staring hawk will not stoop.** The forced-stoop probe hook read stoop 0 forever: the stoop is suppressed while the rider stands under the circuit (correct — a bird that has you is not diving), and the hook only pushed `stoopT`. The hook now clears `lookT` too. When a forced action never fires, check what state gates it before trusting the physics.

**Note, recorded — the journal radius must cover the whole circuit.** The hawk's circuit radius rolls 26–44 m; the bestiary entry first shipped at r 38, so a rider standing at the circuit centre with a wide hawk would never note it. Widened to 46: standing anywhere under the circuit, the journal fills.

## 2026-12-06 (batch: the ledger of the sky, audited)

**Fixed — a second achievement pair shared one id.** `starwish` and the constellation reader were both `stargazer` in the table (the shooting-star wish at story.js:191, "Reader of the Stars" unlocked in toggleStargaze at main.js:6412). Same id-keyed guard as the skater pair: whichever fired first kept the id, the other could never toast, and the list could never complete. The wish is now `starwish` (story + its unlock at main.js:6668); the constellation reader keeps `stargazer`.

**Added — `audit-achievements.js`, a repeatable QA pass.** The duplicate slipped past review twice because nothing checks the table against the unlock calls. The script counts every `{ id: '…', name:` entry, every `unlockAch('…')` call and every dynamic `ach: '…'` reference (the six vistas unlock through `unlockAch(inV.ach)`), and reports duplicate ids, unlock ids missing from the table, and table entries that can never fire. It exits non-zero on any finding, so future batches can run it before shipping.

**Trap, recorded — the audit's own regex was lying.** The first run reported 195 entries against a HUD total of 203, and "clean". Eight ids carry underscores or capitals (`first_ride`, `night_rider`, `vistaCliffs` … `vistaFalls`) and a `[a-z0-9]+` pattern silently drops them from both sides of the check — the same class of silent-skip bug as the duplicate keys themselves. Loose patterns (`[A-Za-z0-9_]+`) now cover all 203. Lesson: when a count disagrees with the number the game itself displays, the checker is wrong before the code is.

**Housekeeping — four doubled section headings** from earlier batches (a repeated heading line) removed; the log reads clean top to bottom.


## 2026-12-06 (batch: the lantern gets a thumb of its own)

**Fixed — phones could never light the lantern.** The inventory of touch buttons turned up a missing verb: thirteen thumbs for thirteen verbs, but the lantern — the game's signature night light, moths and all — had no touch path at all, no button and no legend entry, so on a phone it was simply unreachable. A 🏮 button joins the right column in all three layouts (own slot beside the cam row in portrait, beside stargaze on narrow, under the cam in landscape), wires through the same `tap(…, 'KeyG')` path as everything else, and the touch legend now lists it. Verified: tapping it flips the persisted lantern flag both ways, and a night phone screenshot shows the lit glyph and the warm pool of light on the rider under the aurora.

**Fixed — a pre-existing 4 px sliver on tablet-width touch windows.** Measuring all fourteen buttons pairwise after the addition surfaced a latent overlap the earlier passes never measured (they measured 390×844, 640×800, 844×390 — all under 700 px): between 701 and 1049 px wide the default block's 5/13 vw columns pinch the 64 px circles, and the wide E button (84 px) crossed the gallop button by 4 px. A five-line media block opens the second column to 17 vw in exactly that band. Verified: zero overlaps and zero off-screen buttons across six viewports — 390×844, 844×390, 768×1024, 1000×700, 1040×760, 1280×720 — with all fourteen buttons up.

## 2026-12-06 (batch: winter answers the hooves; a calm ride for tired eyes)

**Added — a gallop in deep winter throws white spray.** The hoof-kick system was dry-season only: under snow the gate (`seasonSnowMix < 0.3`) correctly kept tan dust off the white ground, but then nothing answered the hooves at all. Now the same burst becomes a pale `SNOW_SPRAY` puff with ice-spray physics (faster, shorter-lived, falls back) once the pack is in. Verified at 94 km/h across the east meadow: spray reads behind the hooves in a screenshot, the tan trail is untouched in the dry season (the gate only changed shape, not meaning).

**Added — "Calm ride" in settings.** The gallop camera sway is a sense-of-speed cue, not a necessity; a new row beside Calm skies pins it off for motion-sensitive eyes and phones. Persisted like every other pin. Verified live both ways: at 26 m/s with sway on the shake amplitude reads 0.045 on a probe hook; flipping the row to On drops it to 0 while the speed holds, and the setting survives a reload through localStorage.

**Trap, recorded — the giant hook literal ate a new key silently.** The new `calm` probe hook was shadowed by a pre-existing `calm: () => storm.calm` further down the same `window.__game` object: an object literal keeps the last duplicate key with no warning, so the probe read a boolean's `.ride` as undefined while the settings handler ran perfectly. Renamed to `calmset`. New hook names get a uniqueness grep before they get trusted.

**Note, recorded — a blocked rider looks like a broken gate.** The first shake/spray probe galloped from the spawn and read 5.2 m/s forever: the rider was pinned against a village obstacle, so the speed-gated burst never fired and the sway never engaged. Probe `speed` (and `state.mode`, per the earlier trap) before concluding a gate is wrong.

## 2026-12-06 (batch: the sky wears its whole crown)

**Added — the parhelic circle and its tangent arcs.** On the same cold, clear, low-sun air that raises the sun's two siblings, a white horizontal band now runs the width of the sky through the sun, and a small arc curls tangent over each dog. Three extra meshes inside the existing sundogs group (a 240 m additive band, two ring-segment arcs seated so their crowns touch the dogs' tops), easing on its own clock on the sundogs' gate — the same crystals and the same sun make the circle physically, so it shares their trigger. Achievement 203, "The Sky's Full Crown", fires with its own verse; the HUD total reads 203. Verified headless at the morning light (band 0.28 dayLight): `parh()` eases 0.4 → 0.61, the band reads across the sky in a screenshot facing the sun, the arcs show faintly over the dogs, and depth is right — the band hides behind a nearer house and only runs over the far mountains.

**Honest note — the arcs are the faintest element, and that is faithful.** In the field the upper tangent arcs are the hardest part of the crown to see against a bright sky; here they read as a suggestion at dawn and will read a shade stronger at dusk. The band and the dogs carry the moment. If a future pass wants the arcs bolder, raise `arcMat`'s ceiling, not the band's — the band at full width is already at the edge of "pretty" and "stripe across the frame".

## 2026-12-06 (batch: the frozen river breathes, and two ice bugs die)

**Added — wisps off the ice.** Deep winter glazes the river; at winter twilight (`seasonSnowMix > 0.6`, sun between −0.3 and 0.22) the cold channel gives its heat back to the air: a 26-point additive cloud of soft wisps rises 2.8 m over the water, each on its own life cycle, sway and drift, re-seated along the channel around the rider each frame so the breath always reads in front of the saddle. One Points mesh, no lights, trivial frame cost. First pass read as discrete bubbles at size 2.6 and as nothing at 1.8; landed at 2.2 with a softer alpha falloff and tint 0.75/0.85/0.95 — screenshot-judged at the dawn channel. Hook: `riverSteam()`.

**Fixed — two achievements shared one id.** `story.js` listed `skater` twice: "Mirror of Ice" (glide the river yourself) and "The River Runs Skates" (watch the NPC skater). The unlock guard is id-keyed, so whichever fired first kept the id forever and the other could never toast under its own name — the list could never complete. The watch one is now `skatewatch` (story + its unlock call), and both were verified live end to end: teleport onto the skater unlocks `skatewatch`; galloping the frozen channel unlocks `skater`. The skater's private copy of the channel formula was also folded into world.js's `riverCenterX` — one river, one definition.

**Fixed — the wade cap made "Mirror of Ice" nearly unreachable.** horse.js clamps speed to 5.2 whenever the rider is under the waterline — right for a shallow crossing, wrong on the ice, because the channel bed sits below the waterline. A gallop on the frozen river was silently capped at trot-plus, so the glide (and its achievement at speed > 8) could only ever fire on the raised bank edge inside the ice window. The cap now skips when `ice < 1`, and the wade splash (rings, spray, plop, and its own `ford` achievement) got the same guard so the ice no longer throws water rings. Verified: gallop down the channel reaches 25.5 on ice 0.16 and unlocks `skater`; unfrozen wading is untouched (the guard only adds the ice condition).

**Trap, recorded — the browser caches the file you forgot you touched.** Three verification rounds "failed" with the speed still capped at 5.2 because the page kept serving a stale `horse.js`: the `?v=` query busts index.html only, and python http.server's Last-Modified lets the browser heuristically cache a script whose last edit was long ago. Fresh-edited files revalidate (that is why the steam and sign edits showed up), an old one does not. When a probe contradicts the code on disk, close the browser before debugging the code.

## 2026-12-06 (batch: winter settles on the things you pause on)

**Added — snow settles on benches, signpost caps, and your hat.** Winter cover (season mix or a live snowfall, whichever is stronger) now fades in a pale slab on every bench seat, a soft cap on each wayfinding signpost's post, and — if you take a seat while it snows — a dusting on the sitter's hat and shoulders that builds over about eight seconds of sitting and melts back when you rise or the season turns. One shared cover value drives all of it, each material easing toward its target so the thaw is as soft as the settle. Verified headless: winter pinned at the Cliffs bench → `snow()` reports cover 0.83→1, one snowed bench, hat 0 while riding; after sitting, hat reaches 0.9 and the white cap reads clearly in a screenshot; console clean.

**Fixed — the key-list no longer sits across the sitter.** Judging the sit framing by eye this pass caught what the probes couldn't: the desktop controls-hint bar, bottom-left, covered the sitter's lower half in the over-the-shoulder view. The bar now fades out (0.45 s) the moment you sit — the centred prompt already carries the only verb, *Press E to stand and ride on* — and returns when you rise. Touch play is untouched; the bar isn't on phones to begin with. Verified: opacity 0 while sitting, back to its CSS 0.65 after standing, on a fresh load.

**Note, recorded — the snowed bench is probe-verified, not eye-verified, from the saddle.** In wide camera the bench at the Cliffs spot hides behind the rider's silhouette (the same collinear trap logged with the signposts), so the batch's screenshots judge the sit view and the hat; the bench slab itself is confirmed through the `snow` hook (opacity > 0.5 on exactly one bench at the wintered Cliffs site). If a future pass adds a closer bench cam, re-judge it by eye.

## 2026-12-06 (batch: the koi of the Blue Spring)

**Added — six koi circle the spring.** `KoiPool` in fx.js: six orange, white and gold fish cruise the Blue Spring at the waterline, backs breaking the surface, each on its own circle and bob, tails flicking against the turn. Every few seconds one rolls and a ring widens from it through the existing ripple pool; after dark each trails an additive teal wake riding ON the water, answering the spring's own bioluminescence (verified at night: wake opacity 0.36 and rising, teal streaks on the water in the screenshot). Standing still within 8 m of the pool for eight seconds unlocks achievement 202, "The Pond Keeps Colours"; the dwell timer is exposed on the `koi` hook and verified accumulating to unlock. Frame cost is twelve small meshes, no lights, no new pools.

**Two honest notes from the first probe.** The wake plane was first written 0.1 below the koi bodies and therefore *under* the water (water sits at −20.3, the wake at −20.42): additive glow swallowed by a 0.9-opacity surface. It now rides at +0.32 above the body line. And the day-side presence is deliberately understated: the spring's water is 0.9 opacity and the willow stands near mid-pool, so from most shore angles the day koi read as faint hints while the night wake is the show — the pool's bowl is also deeper and narrower than older screenshots suggest. Terrain and water are audit-verified systems; neither was touched to chase a prettier angle, only noted.

## 2026-12-06 (batch: the valley keeps its directions in wood)

**Added — wayfinding signposts.** Three new arrow-plank signposts — the village gate, the bend above Grandpa's Marker, the Wolfwood edge by Mara's cabin — join the old leaning post that was already standing in the village. Each plank is a canvas-textured arrow that genuinely points at its landmark, name and live distance burned in, double-faced so the board reads from either side, and the text shrinks itself to fit the plank. From the saddle the boards are too small to read (the chase camera keeps you ten metres out), so standing within 2.8 m offers *Press E to read the boards* and the toast lists them in words — which is also the phone-friendly path. Reading every signpost, the old post included, unlocks achievement 201, "The Wayfinder". Verified headless: prompt and toast at the bend sign with live distances ("The Wolfwood · 290 m · The Old Mine · 240 m · Grandpa's Marker · 20 m"), all four read points register (4/4, done true), placements judged by eye at three sites (no tree or path collisions; the Wolfwood sign lands on the path edge beside the cabin), console clean.

**Note, recorded — a sign dead ahead hides behind the rider.** From the chase camera a sign exactly on the rider's heading is occluded by the rider's own silhouette; it reads from any angled approach or stopped beside it. Not a bug, but it is why the boards got an E-read verb instead of relying on canvas text at 16 m.

**Trap, recorded — the inventory grep that truncated.** The pre-write grep for signposts was piped through `head -8` and the cut hid the existing `buildSignpost` in main.js; the new builder appended to world.js shadowed it by name and startup threw on the old call site until the rename. Grep with counts or no head when the answer decides the batch.

## 2026-12-06 (batch: the bench gets its visitor)

**Added — you can sit on the bench you built.** The bench's own promise was "it will keep its visitors" and until now there was no way to become one. Within 2.2 m of an existing bench, stopped, a new interaction offers itself: *Press E to sit a while · the view keeps its visitors*. Sitting lifts you off the horse (the horse hides, a simple seated figure takes the seat), the camera eases over-the-shoulder into the view the bench faces — shifted right so the sitter reads in the left third of the frame instead of hiding behind the minimap, pitched down so figure and valley both fit — and the world keeps living around you: day-night, weather, birds, all of it. Any steer or move key, E, or the wolf's call stands you back up. Eight seconds of sitting unlocks achievement 200, "The Visitor". The touch action button drives it through the existing KeyE tap path, so phones get it untouched. Verified headless: build at the Cliffs vista → the prompt switches from build to sit → `sit.on` true with the horse hidden → framing judged by eye across three camera revisions (the first two hid the sitter behind the minimap or cut it at the frame bottom) → W stands up with the horse back → the achievement fires past 8 s and the counter reads 30/200 → console clean. The sit offer is gated so it never competes with the bench-build offer, wolf mode, or photo mode.

## 2026-12-06 (batch: the prayer flags get out of the way)

**Fixed — the prayer-flag poles no longer slice the frame at the Cliffs bench spot.** The scan pass's logged clipping case — a pole standing exactly between camera and rider at the Windward Cliffs bench spot — now fades like the memorial stone does. Each of the three posts carries its own material clone and fades out as the camera closes (gone under ~1.8 m, full by ~5.5 m), so only the pole actually crossing the frame thins, never the whole run. The two catenary strings fade per-vertex through RGBA color attributes (alpha = the same camera-distance window), so a string near the camera dissolves while the rest of the 30 m span keeps drawing; the cloth flags fade per-flag on the same window. The whole guard is gated to within 34 m of the run and one restore pass puts everything back to full on exit. Verified headless: camera 2.0 m from the middle post → post opacity 0.05 and nothing in frame; camera ~4.6 m → post 0.86 with 7 cloths mid-fade; 60 m out → all posts 1.0, `faded: false`, and the run (posts, strings, flags) reads complete in a screenshot. String buffers probed at itemSize 4 with minAlpha 0.00 on the near string and 1.00 on the far one. Console clean.

## 2026-12-06 (batch: the save that stops clobbering, the stone that gets out of the way)

**Fixed — free roam no longer overwrites a story save.** The scan pass caught it live: one click on Free Roam Only, a minute of riding, and the 5-second autosave wrote `mode: 'freeroam'` over the chapter progress; the next reload's Continue resumed freeroam and the story was gone. `save()` now reads the existing save first: a story save outranks freeroam, so freeroam riding never clobbers it. A freeroam-only player (no story save yet) saves exactly as before. Verified end to end: seeded a story save, rode freeroam past an autosave tick, the save still read `story` and the title note still showed the chapter.

**Fixed — the camera no longer ends up inside the memorial stone.** Arriving at Grandpa's Marker put the chase camera inside the 2.2×3 m stone (a dark box filling the bottom of the frame). The stone and its bronze plaque now fade out as the camera closes within ~4.5 m and fade back as it pulls away — from a distance the landmark reads exactly as before. Judged by eye at 1.8 m and from 20 m.

**Attempted and reverted — the canopy wedges.** The scan pass also logged leaf cones drawing as wedges across the frame when the chase camera passes through a canopy. A per-frame containment guard (hide a cone or trunk whose volume contains the camera) was written, probed, and killed: in the Wolfwood the cone sweeping the top of the frame sits 8.6 m horizontally from the camera (dy −7.2), so covering that eaves case would cull every canopy within ~9 m — a bald forest with visible pops on every grove ride. The guard was a no-op on the real cases and only risked pops, so it is out; the stone fade, which worked, stays. Open item with the probe numbers for whoever picks it up: the wedge wants a frustum-aware foliage rule or a camera-height canopy exception, not a proximity one.

**Trap, recorded — the screenshot pipeline swaps frames.** Three times this pass, and twice in the scan pass, a screenshot file contained a different moment than the one named: dusk files with winter in them, marker files with the cliffs, and in this batch the marker and grove shots arrived swapped. In-frame achievement counters plus the teleport order proved file ≠ capture moment. When a frame contradicts a probe, trust the probe; re-shoot single states with settle, one command each. Related: `playwright-cli run-code` accepts arrows (the ban is on `eval`'s serialization), which is how the cone probe got numbers without comma chains.

## 2026-12-06 (batch: the clutter pass — three logged fixes, one new finding)

**Fixed — the map no longer fights the thumb layer on mobile.** Opening it adds `body.map-open`; CSS hides every `#touch .tbtn` except `#t-map` itself, so the thirteen circles stop sitting on the map face firing hidden actions underneath — and the one button that closes the map stays up, so the trap the scan pass worried about cannot happen. Verified by tap: M closes the map, the class leaves the body, the thumb layer returns. `closeWorldMap()` (the fast-travel path) clears the class too.

**Fixed — the control hint no longer runs through the steer row.** `body.touch #controls-hint` now parks at bottom 6px in 9px type: under the bottom-anchored steer cluster at any phone height, and clear of the horse-name box on the right by the 72vw cap. Shot at 390×844: steer circles above, hint below, nothing touching.

**Fixed — the prompt and the objective banner go quiet under any panel.** `anyPanelOpen()` now covers the journal, the stats panel and stargaze on top of gallery/map/settings. The interaction prompt hides under all of them, and the `onInteract` guard comes along for free (E under an open journal no longer plants a sapling you cannot see). A per-frame gate in `updateInteraction` hides `#objective` while any panel or stargaze is up — which also ends the stargaze fight where constellation labels sat under the objective banner. Verified in story mode: objective block → none under J → block on close → none under K → block on close; prompt none under J; console 0 errors.

**~~New finding, open — free-roam play overwrites the story save.~~ Fixed in the save-that-stops-clobbering section above — `save()` refuses to overwrite a story save with freeroam.** The scan pass clicked Free Roam Only, rode 60 s, and the periodic autosave wrote `mode: 'freeroam'` over the Chapter II save; a later Continue Ride resumed as freeroam with the story gone (the title note read "Free roam · …"). Freeroam saves being first-class is deliberate (main.js:6304) — silently clobbering a story save is not. Needs a design call: a separate slot for freeroam, or freeroam started from the title stays ephemeral. Not fixed blind.

**Trap, recorded — the test that proved nothing was testing freeroam.** The first two gate-test runs showed the objective hidden and looked exactly like a regression; the save was in freeroam mode, where the objective is legitimately empty. Probe `state.mode` before concluding a gate is broken — a hidden HUD element has several legitimate owners.

## 2026-12-06 (play-and-scan pass: played like a player, found no crash — found clutter)

A play pass, not a build pass: title → Chapter I start-to-finish (intro dialogue, all three lanterns, the goto gate's "collect first" hold, outro, chapter advance) → every panel (J journal, M map, T stats, Y gallery, P photo, K stargaze — named The River Serpent 1/9 — O snowball correctly refused outside winter) → settings cycle (4 times of day, 4 weathers, 4 seasons) → reload → Continue Ride (save note read "Chapter II — The Wolfwood · 3.23 km · 4 days", resumed at the marker with the intro) → reload → Free Roam Only + 60 s of held-key gallop (banner up, 1.1 km ridden) → three landmarks ridden into (Grandpa's Marker, Windward Cliffs, The Old Mine, each with its discovery line) → mobile 390×844 `?touch=1` (title, HUD, all 13 touch buttons tapped, map/photo/gallery shots). **Console 0 errors across every session.** No code changes this pass: nothing was broken enough to fix blind; everything below is logged for the feature loops.

**~~Open — mobile: the touch-button layer sits on top of full-screen panels.~~ Fixed in the clutter pass above — `body.map-open` hides every tbtn except M, and M closes.** With the map open at 390×844 the thirteen tbtn circles draw over the map face (O/☾/P/X/C/✦ across the middle, M/Y/E over the bottom labels) and their hidden actions still fire underneath. The obvious fix — hide the touch layer while a panel is open — needs a close path first: the map footer says "M or Esc to close", and on touch the M button *is* that close, so hiding the layer traps the player unless the map also gains a tap-backdrop-to-close. Decide that first, then hide.

**~~Open — mobile: the control-hint block collides with the steer row.~~ Fixed in the clutter pass above — hint parks at bottom 6px in 9px type.** At 390×844 the four-line hint ("Thumbs: ◀ ▶ steer · ▲ ride …") runs underneath the ◀ and ▼ button circles. Readable through the translucent circles, but cluttered; narrow-screen layout wants the hint above the buttons or collapsed to one line.

**~~Open — the interaction prompt and objective banner draw over/behind open panels.~~ Fixed in the clutter pass above — `anyPanelOpen()` extended plus a per-frame objective gate.** The stats panel shows the sapling prompt through and around it; stargaze keeps the prompt, objective, legend and minimap up while the camera is in the sky; the map dims the objective behind its own title. One gate would cover all three: hide `#prompt` (and probably `#objective`) whenever a panel or stargaze is open.

**Open — near-plane clipping at landmark close range (canopy wedges only).** (Fixed 2026-12-06: the memorial stone and plaque fade as the camera closes, and the prayer-flag pole at the Cliffs bench spot got its own per-post / per-vertex-string / per-cloth camera-distance fade the same day — see the prayer-flags batch above. The canopy wedges remain open — see the guard note for why the proximity guard was reverted.) One frame caught a tree-canopy wedge clipping the top-left. Landmark arrival is the game's best moment and the camera is worst there — worth a near-range camera collision or an arrival nudge for the wedges.

**Observation — the rider's hat went missing for exactly one frame.** A single noon screenshot showed a bare head; every other frame of every session (dawn, rain, snow, dusk, winter, night, mobile, both viewports) has the hat. Never reproduced since. Filed as an observation, not a bug: if it pops again, suspect a hat-physics or respawn edge, not the renderer.

**Design notes, not bugs (recorded so the next pass doesn't "fix" them).** (1) The season director advances on day rollover and overrides a season set through `__game.setSeason`; the settings SELECT pins it via `seasonAnchorDay`. A cycle driven through the hooks saw seasons flip mid-test — that is the director working, and it is why two cycle screenshots came out "swapped". (2) Choosing Clear does not veto the next natural shower — a rainbow, puddles and the Snail Mail achievement arrived right after selecting Clear. (3) Fog is an event, not a weather type: the select deliberately resets itself to Clear and arms `fogbank`; the bank rolls in on the horizon (verified facing west). (4) The free-roam banner fades while any toast is up (`body.toast-on #freeroam`), so a banner-less screenshot is not a missing banner.

**Local vs live — the known disagreement, re-confirmed.** `https://qwen4a3b.twolfe.io/js/main.js` is 380 KB and contains none of the mirage / frost-smoke / firefly-sync code; local is 457 KB with all of it. The live site serves the last build from before the wrangler-auth block; the 35-minute deploy cron retries and will ship the difference the moment `npx wrangler login` lands. Until then every live check is a check of an older world.

**Traps from this pass.** `playwright-cli eval` rejects any expression containing a top-level arrow or IIFE ("result is not a function", and with output redirected the failure is silent) — comma chains and plain expressions only. `playwright-cli click "#sel"` exits 0 without dispatching the `pointerdown` the touch buttons bind; a synthetic `new PointerEvent('pointerdown', {bubbles:true})` is the reliable probe tap (the first tap batch silently no-oped and "proved" the map button broken until re-tapped). Screenshots taken inside a running transition pair with the wrong state more than once this pass — the achievement counter in-frame (53/199 vs 49/199) proved file order ≠ capture order; settle 8–12 s and trust probes over single frames. Queued vignette dialogue (the Starlit Glade stag line) opens mid-story and freezes world input; the waypoint loop is now dialogue-aware (press E until `#dialogue` is hidden). The stale-`#prompt`-textContent trap resurfaced: probe `className`, never text, for visibility.

## 2026-12-06 (batch: the lake that wasn't there)

**Added — a midday mirage over the south basin (achievement 199, "The Lake That Wasn't There").** Three nested discs (radii 34/22/12) lie on the basin floor at (100, 150), soft radial alphaMap (the fireflies' `makeShadowTexture`, reused), pale sky-blue in normal blend with a double-sine shimmer on opacity. The window is summer, real daylight (`lastDayLight > 0.55`), and 25–320 m from the basin centre; the level lerps at 1.5/s and the lake **vanishes as you ride inside 25 m** — it only exists at distance, which is the whole point. Witness line and achievement on the first look inside 90 m. Hook `mirage()` reports level and live distance.

**Placement, judged by eye across four screenshots.** v1: additive discs at 80 m read as a thin sliver hidden behind the mid-ground rise. Fixed by moving the centre north to (100, 150) — 40 m off the kite ridge, in the sightline. v2: the sheet was there but its elliptical edge was a hard decal line. Fixed with the soft alphaMap and a sky-blue normal blend instead of additive (additive over green grass turned mint; normal blend reads as water). v3: feathered but too faint. v4: radii widened and opacity lifted one notch — the feathered silver sheet lies in the far field and reads as water from the ridge. Approach fade (d 15 → op 0) and the winter gate probed; console 0 errors.

**Honest note.** A mirage is inherently subtle and a still frame undersells it: the shimmer is a 7.3 Hz double-sine riding the opacity, visible in motion, not in a screenshot. The screenshot proves placement and reading; the shimmer is a promise.

## 2026-12-06 (batch: the meadow keeps one clock)

**Added — firefly synchrony (achievement 198, "The Meadow Flashes As One").** The fireflies blink on a pulse wave that rolls across the valley, and the class comment used to brag that the meadows "breathe in light instead of blinking in unison like one big lamp." This batch grants the one exception: once a night, with luck, in insect season (arm rate 0.0012/s while dark, then a 25–115 s delay), a 16–28 s window in which the rolling wave eases out and a single global pulse eases in — `syncK` 0→1 over 2.5 s and back over 3.5 s, with the per-bug secondary flicker damped to 30% so the whole meadow breathes together. Witness line and achievement on the first window seen; hooks `ffsync()` (live k) and `forcesync()` (open a window now). Nothing schedules while the bugs are hidden: the opacity early-return runs before the sync block, so winter never pays for it.

**Verification:** `node --check` clean; summer night, village cluster: `ffsync()` 0 before, `forcesync()` → 0.99; after the window closed, k decayed 0.03 → 0 on its own; second window in the south meadow shot shows the bugs over the night grass. Console 0 errors.

**Honest note — synchrony is timing, not brightness.** A still frame cannot show it: near bugs look brighter only because the point sprites attenuate with distance. The sync was verified by probe (`ffsync()` ≈ 1 during the window, 0 after), and by reading the blend, not by eye. The first screenshot of the batch was also the inside of a village cottage — the chase camera buried in a house wall after a teleport into the village centre; moving to the open meadow cluster fixed the frame, and that is a probe mistake, not a game bug.

## 2026-12-06 (batch: the river breathes)

**Added — frost smoke on deep-winter nights (achievement 197, "The River Breathes").** Supercooled fog off open water: 26 soft sprites sharing one canvas radial gradient, spawned on the water within ±35 m of the rider on the river's analytic centerline (`riverX(z) = -10 + sin(z*0.01)*30`, world.js), each rising ~0.3 m/s, leaning downwind, growing to ~3× and dying on a sine opacity envelope. The window is winter plus `nightFactor > 0.25`, with a 0.5/s level lerp so it opens and closes gently; verified both directions (autumn → lv 0.13 mid-fade, winter noon → lv 0.01). Checked before building that the river never freezes here — `WF_ICE` is the waterfall's frozen sheet and hail is a summer storm — so open water all winter is true and the breath never has to stop.

**Fixed mid-batch — the first wiring gated on a lie.** `windStrength` (main.js:6524) sounded like weather and is not: it is the rustle gain, driven by the rider's own speed plus a slow sine. Gated or drifted on it, the smoke would vanish whenever the player galloped past — the exact bug the loop asks us to fix mid-batch. A real wind vector does not exist anywhere in the codebase (grepped `weather.wind`, `windDir`, `windX/Z`: nothing), so the class now owns the valley's west wind: one steady +x lean with per-puff jitter. The lesson filed under traps: a variable's name is not its meaning; read the formula.

**Placement, judged by eye.** First screenshot had puffs drifting over the east bank; the spawn band tightened from ±7 to ±5.5 m off the centerline (visible water is ~±9) and the re-shot frame shows the mist lying on the water by the mill wheel under the aurora. Puffs that pass the camera read as mist brushing the rider, which is the point.

**Test-origin hygiene.** The day-14 session from the herd batch left `longRideHome.days` in the test origin's localStorage; cleared on first open this batch (the key name is right there in main.js:249). The achievements key guess (`longRideHome.ach`) was wrong and harmless — the counter kept accumulating across test sessions, which only matters when reading unlocked totals, not deltas.

**Verification:** `node --check` clean; sessions `?v=34/35`: winter night at the ford (riverX(140) ≈ 19.5) → `frost()` lv 0.95-0.97, 13-16 live puffs, screenshots judged twice; autumn and winter-noon probes close the window; console 0 errors. 26 sprites and one small loop — negligible frame cost on weak GPUs.

## 2026-12-06 (batch: the herd carries on)

**Added — the calf graduates (achievement 196, "The Herd Carries On").** The calf grew over the days on the road (growth milestones at day 5 and 11) but never left the herd's edge — the logged open item. Now, three days past full height (`rideDays >= 14`), it graduates: `grow` off, scale completed to 0.95 (adult range is 0.9–1.05), a new grazing home 26 m out on a random bearing, walking state, and it keeps the herd's existing stare/trot/graze cycle as an adult. The calf hook now returns `{gone: true}` after graduation — before this the hook would have thrown on a null `bisonHerd.calf`. Witness line: "The grown calf leaves the herd's edge — it runs with the bulls now, and the valley raised it while you rode."

**Added — winter coat tufts.** The winter shag was two clean boxes (mantle + skirt) over the body — a heavier coat, not a shaggy one. Three tuft boxes hang off the mantle's lower edge and one off the skirt's side, scaled with the coat, so the silhouette breaks up. Close-up screenshot judged: reads angular-shag at arm's length, subtle at distance — honest about that in the section, the tufts are a silhouette fix, not a fur system.

**Trap, recorded — the grep that nearly shipped a duplicate.** This batch started as twilight bats wheeling around the rider, written and wired, and `node --check` caught `Identifier 'bats' has already been declared`: `buildBats(scene)` at main.js:1083 — the old mine's dusk bats — already existed. The inventory grep that missed it: `grep -rn "\bbat\b\|bats\|…"` on macOS BSD grep, where the `\b`-in-BRE semantics and a `head -6` truncation filled the output with "den" matches inside "hidden"/"warden" and never reached the real hits. The bat patch was reverted whole before any commit (fx class, three main.js wires, the story entry, one stray blank line — tree verified clean with `git status`). Rule for this repo: stem greps without `\b`, never `head`-truncate, and let `node --check`'s identifier collisions be the last line of defense, not the first.

**Identified, not built — the pale round bodies.** Day and winter herd screenshots show pale rounded animals with dark legs beside the bison; compared across seasons they are the pre-existing sheep (and lambs), not a new system and not the winter coat. Noted so nobody builds a sheep twice.

**Verification:** `node --check` clean; session `?v=32`: calf hook `(62, 267)` at scale 0.6, `setSeason('winter')` → shag 0.93, close-up screenshot of the coat; session `?v=33` with `localStorage longRideHome.days = 14`: calf hook `{gone: true}`, witness toast live, HUD counter 5/196 → 7/196 (calfleaves plus the ambient day-milestone "The Valley Turns"); console 0 errors in both.

## 2026-12-06 (batch: the sheet learns two small hands, and the owl answers)

**Added — touch routes for stone-skip (Z) and cooking (Q): the long-open item, closed.** Two more action rows on the menu sheet: 🪨 Skip a stone ("at the Blue Spring — stones off the water") and 🍳 Cook a fish ("at camp, with a catch in the saddlebag"). They dispatch the same KeyZ / KeyQ keydowns the keyboard path uses, with in-row guards that name the place instead of failing silently: away from the spring, "No water here worth skipping — the Blue Spring is where stones fly."; away from camp, "The pot hangs at camp — rest by a fire first."; at camp with an empty saddlebag, "Saddlebag empty — a catch from the spring or the ford would do.". Verified headless at 390x844: nine rows, scrollHeight == clientHeight (576) — nothing scrolls in portrait; landscape still scrolls inside the existing cap.

**Fixed — the dropped Z/Q clauses now point at the sheet.** The touch post-processor dropped `· Z —` and `· Q —` clauses wholesale because no touch route existed; honest, but it lost the information. It now drops only the F clause (the map already fast-travels camps) and rewords Z/Q to `· sheet —`: the spring prompt on a phone reads "Tap E to fish at the Blue Spring · sheet — skip a stone" (probe-verified). The touch legend line names the two new rows.

**Added — the owl answers a howl (achievement 195, "The Wood Answers Back").** Howl at night within 130 m of either Wolfwood owl and, after a beat of 2.4–4 s, a hoot comes back from the nearest speaker (its own hoot timer pushed out so it never double-calls); the first answer is the achievement plus a witness line. The owls already hooted on their own timers and the howl already had aurora and meteor answers — this closes the circle: the wood talks back to the one thing that calls into it.

**Probe traps, recorded this time.** (1) The first guard-toast read came back as an ambient toast because the dispatch eval was a multi-statement program and `playwright-cli eval` rejects those ("Passed function is not well-serializable") — with output suppressed the failure was invisible. Single-expression comma chains only. (2) A howl probe inside 30 m of the cave mouth rings the cave, not the howl — the H divert from the cave-answers batch working exactly as designed; the second probe moved 40 m clear and the answer arrived.

**Verification:** `node --check` clean; touch session (`?v=28`): both row guards, the skip row at the spring starting the skip (stone toast + minigame UI live), the reworded prompt string, portrait sheet screenshot; night session (`?v=29`): `setTime(0)` → nightFactor 1, V/V → wolfMode true, howl at (-200, 80) → owl answer toast + achievement; console 0 errors in both.

## 2026-12-06 (batch: the autumn leaf piles)

**Added — three leaf piles you can take at speed (achievement 194, "The Autumn Gives Way").** Autumn-only mounds at the farmstead yard (126, 186), the village green (-16, 292) and inside the Starlit Glade (-249, 66): a squashed dome in 0xb06a28 with five tilted leaf circles scattered around its skirt. Gallop into one (speed > 4.5, within 2.8 m) and it gives way — a 60-particle three-colour burst (rust / amber / gold) with the existing splash noise at 0.45 strength as a dry rustle — and the five circles stay behind as debris on the bare ground while the mound reforms over ~150 s. Speed-triggered rather than button-triggered on purpose: phones get the whole interaction for free, no new key, no new touch button, and it rewards the thing the game is about — riding fast. First kick is the achievement; the regrow gate (`flat > 0.5` blocks re-kicks) makes each pile a moment, not a resource. Hook `leaves()` reports `[flat, groupVisible]` per pile (group visible = season shows it; the dome hides itself inside while flat ≥ 0.95).

**Fixed mid-batch — the kicked pile froze mid-regrow.** The dome's regrow scale update sat below the re-kick gate (`flat > 0.5 → continue`), so between flat 0.95 and 0.5 — about a minute — a kicked mound would hang at 60% height before snapping to full. The scale line moved above the gate: `0.55 * (1 - 0.85 * flat)` now tracks regrow every frame, and the dome hides only while `flat >= 0.95` (the debris circles stay, so the kick reads as "scattered, then reformed" instead of "deleted, then respawned"). First pass also had the burst at 14×3; screenshots read sparse, now 20×3 at speed 5.5.

**Inventory-grep results (what the world did NOT get this batch).** Moonbow already exists (`forceMoonbow` + achievement), mushrooms/fairy rings and the glowing meadow both exist, and cloud iridescence was rejected on visual fit: the clouds are fat opaque Lambert puffs at y 130–190, and a pastel decal would sit on them like a sticker. The three "pile" grep hits were feed points, stones and a pelt pile — no leaf system existed, hence this one. The `leafFall` hook (falling autumn leaves) is a different thing and stays.

**Verification:** `node --check` clean; fresh sessions (`?v=26/27`): `setSeason('autumn')` shows all three piles, other seasons hide them; teleport + held speed kicks pile 1 (`leaves()` → `[0.99, true]`, dome hidden, debris on ground); screenshot judged by eye at all three placements — farmstead mound beside the hay bales clear of the barn wall, village mound on open lawn clear of the cottages, glade mound in the open ring among the stones; achievement counter 4/194 → 5/194 on first kick; console 0 errors. No HUD change; three small groups, one update loop.

## 2026-12-06 (batch: the cave joins the map)

**Added — the Wolfwood Cave on the world map.** One LANDMARKS entry (`x -205, z 118, r 16`) and the cave inherits everything the list provides: the discovery radius and toast, the map marker with its label, and map fast travel. Verified end to end headless: standing at the mouth fires the discovery; the map screenshot shows "The Wolfwood Cave" beside The Wolfwood; a click at the computed `w2m` pixel (493, 447) teleported the rider from the village to (-199, 124) and closed the map; console 0 errors.

**Corrected — a wrong open item from the touch batch.** Batch 23 recorded "fast travel wants a map route, not another button." It wanted nothing: the map's click handler has always fast-travelled to any discovered landmark — both camps included — with tap support and a footer hint that says so ("Click a discovered landmark to fast-travel · press-and-hold to drop a pin"). The F cycle is a convenience, not the only route, and phones always had it. Struck through in that section; the remaining open items (touch routes for stone-skip Z and cooking Q) stood then — closed 2026-12-06 by the sheet batch above.

**Why this batch is one entry and a correction.** The map system already provides discovery, markers and travel; the only real gap was an unregistered landmark. Where a list entry does the job, the cheap and consistent change is the right one — the loop's inventory-grep rule paid for itself twice here (once in batch 23's miss, once in this correction).

## 2026-12-06 (batch: the cave answers)

**Added — the Wolfwood cave talks back (achievement 193, "What the Hill Answers").** The cave from the owl's-door batch had one offer: stand near it. Now it has two. Standing within 10 m of the mouth the prompt reads "Press E to call into the dark — the hill answers" (touch: "Tap E …"), and calling — E, H, or the menu sheet's howl row — answers: the call, then three echoes at falling volume (0.6 / 0.4 / 0.25 of a full howl, via a new `vol` parameter on `GameAudio.howl`), each staggered with a pale additive ring spreading from the mouth and billboarded to the camera, so the answer is visible and not just heard. A 9 s cooldown keeps it a conversation; calling again inside it gets "The dark is still thinking about your last call." Works rider or wolf — the howl row from the touch pass routes here too (H within 30 m of the mouth diverts to the call instead of the plain howl). Hook `cave()` grew `cd` and live `rings`.

**Fixed — the cooldown answer ate itself.** `showToast` suppresses non-priority toasts while a priority one is up (by design, so chapter cards and witness lines aren't drowned). The call toast is priority — so the guard toast, fired half a second later, was invisible: the player called twice and got silence both times. The guard is now priority too; player-initiated feedback must never be suppressible. Found by probing: the first guard read came back as the call toast, and the second attempt looked like a dead E key until `showToast`'s priority line explained it.

**Verification:** `node --check` clean; fresh sessions (`?v=29/31`): prompt reads at 4.7 m; first call → toast + achievement + `cd` 9 decaying + 3 rings scheduled, frame judged by eye — the ring sweeps out of the mouth as a pale wave through the trees; second call inside the window → guard toast (fresh session, post-fix); H at the mouth routes to the call (guard toast proves the divert); console 0 errors. No HUD or touch-layout change; three pooled ring meshes, one small update loop.

## 2026-12-06 (batch: the wolf rides in the menu sheet)

**Fixed — the logged mobile prompt gap, and the dead keys behind it.** The open item said prompts still said "Press E" on phones; the main chain in fact already swapped to "Tap E" (the on-screen `#t-act` button is labeled E). What was actually broken underneath: prompts and toasts *teaching keys a phone does not have*. The camp prompt named F (fast travel) and Q (cook a fish), the spring prompt named Z, the dog prompt named X, and the wolf toasts named V, H and SPACE — of those, only X has a touch button (`#t-throw`). A phone player reading them was being told to press keys that do not exist.

**Added — the menu sheet carries the wolf.** Three action rows under The Ride: 🐺 The wolf, 🌙 Howl, 🐾 Pounce. They dispatch the same keydowns the keyboard path uses (`KeyV`, `KeyH`, `Space`), so taming, becoming, howling and pouncing all work with thumbs; the pounce row guards with a toast ("the pounce is the wolf's move — the wolf row changes you first") when you are not the wolf. Rows act through the sheet's existing pointerup-with-movement-guard, so a swipe that starts on a row never fires it. The wolf was previously *unreachable* on touch: first V tames, second V becomes — both now one tap each.

**Fixed — touch wording post-processor.** On touch the prompt string now: swaps "Press E" → "Tap E"; drops `· F — …`, `· Z — …`, `· Q — …` clauses (split on the separator and filter, so a dropped clause never eats the next one's — the first regex attempt `[^·]*` ate the following separator's leading space and glued "· Q —" to the previous clause; unit-tested both forms against five real prompt strings); rewords `· X — …` to `· tap X — …` since X has a button. The three key-naming toasts (wanderer's camp, wolf discovery, wolf form) got touch variants naming the sheet instead. The touch legend gained a line: the menu sheet carries the wolf.

**Fixed — the sheet would have run off a landscape phone.** Seven 56 px rows are ~454 px; `.rows` had no height cap, so on an 844x390 landscape phone the top rows would sit above the screen. Capped at `calc(100vh - 56px)` with `overflow-y: auto` — measured 390x844: all seven rows visible; 844x390: scrollHeight 454 in a 333 px box, top at 56 px, scrollable.

**Still open (honest):** ~~touch routes for stone-skip (Z) and cooking (Q) do not exist yet; their prompt clauses are dropped on touch until then, so nothing dead is displayed~~ (closed 2026-12-06: the menu sheet carries Skip a stone and Cook a fish rows with place-naming guards, and the post-processor rewords those clauses to "· sheet —" instead of dropping them — see the sheet batch at the top). ~~fast travel wants a map route, not another button~~ (wrong, corrected 2026-12-06 in the cave-map batch: clicking a discovered landmark on the world map — camps included — fast-travels on every platform, tap included; the map footer has always said so, and the F cycle is only a convenience).

**Verification:** clause-split unit cases (5/5); headless `?touch=1` at 390x844: sheet fits with seven rows and the sapling prompt reading "Tap E to plant a sapling here"; pounce row unguarded → guard toast; wolf row tap 1 → taming toast ("A great grey wolf steps out…"), tap 2 → `wolfMode` true; pounce row while wolf → Space dispatched, no guard, still wolf; landscape measurements above; console 0 errors. One probe race recorded: the first guard-toast read came back as an ambient cumulus toast that fired in the same second — re-stepped with state reads between dispatches and it holds.

## 2026-12-06 (batch: lilies on the quiet bend)

**Added — bend lilies (`buildBendLilies`, world.js).** The swan bend at z≈40 — the quietest water in the valley, where herons hunt and swans glide — had nothing floating on it. Sixteen notched pads now hug its shores: three pink blooms on every fifth pad, pads bobbing and swaying on their own phases, blooms closing down to their pads after dark on the same `nightFactor > 0.45` convention the spring's lilies use, and the whole group vanishing in winter, because deep winter freezes the bend and the swans slide there. Hook `bendLilies()`.

**A pad only lands on open water.** The bend's visible water is narrower than the river strip implies: the 38-wide water plane buries itself in the channel banks beyond ~±9 m, so the first scatter band (d 8.5-12 from the centreline) survived the water check 3 times in 30 tries — every other candidate sat on dry bank and was skipped. The band moved to the shore fringe (d 6.8-8.8, terrain-checked against `WATER_LEVEL - 0.45`), which is also where real lilies grow, and which leaves the swans' gliding corridor clear. 16 pads, 3 blooms.

**Caught mid-batch — a second copy of the spring's lilies.** `SpringLilies` (fx.js:6877) already owned the blue spring: notched pads, sphere blooms, sun-tracking open/close. The first draft duplicated the spring pads and the bloom-night system, and its hook key `lilies` would have *silently shadowed* the existing `lilies` hook (the SpringLilies instance) inside the giant hook object literal — a probe tooling regression nobody would see. The spring half is deleted; the bend takes SpringLilies' vocabulary (notched `CircleGeometry(1, 14, 0, 5.5)`, same pad and bloom colors) so the valley reads consistent, and the binding/hook are named `bendLilies` everywhere. **Two grep lessons recorded:** the batch's first candidate scan repeated the `\|`-under-`-E` trap (literal pipe, meaningless zeros across every candidate), and the corrected scan still missed SpringLilies because "lily" is not a substring of "Lilies" — stem and class-name greps, not word greps, are what catch duplicates.

**Fixed — blooms inherited their pad's scale.** As children of the pads (so they ride the bob and sway), the blooms shrank with them: half of SpringLilies' radius and floating a hand's width above the pad. Each bloom now counter-scales (`userData.k = 0.95 / padScale`) and rests at pad-local y 0.12-0.20, closing to the pad at night instead of hovering above it.

**Verification:** `node --check` clean; fresh session (`?v=27`): `bendLilies()` reports 16 pads / 3 blooms / open 1; clock parked at night → open 0.01 (blooms closed); `setSeason('winter')` → group hidden, back to summer → visible; frames judged by eye at 15-25 m and 8 m — notched pads on the shore fringe, a pink bloom on its pad, swans gliding the clear corridor, the falls' spray behind; console 0 errors. +19 static meshes and one 16-pad update loop, no HUD or touch changes.

## 2026-12-06 (batch: the owl's own door)

**Added — the Wolfwood cave (-205, 118), achievement 192 "The Mouth of the Old Hill".** The grove had Mara's cabin, the Hunter's hideout, Fen's cache and the tawny owls, but no place to *stand*. A rock knoll (two detail-0 dodecahedra — flat facets read as rock where a smooth sphere reads as a blob) with a dark mouth: a black disc capping a back-side tunnel cylinder for depth at an angle, a rock apron under it so the void meets the ground through stone, six rim stones arcing across the base, three moss patches. The mouth faces the village road; the witness gate is pure proximity (< 12 m, any hour) and the toast ties the landmark to the first owl roost at (-200, 100), eighteen metres overhead — "the owl's own door". Hook `cave()`.

**Placement was decided by a node replica of the tree scatter, not by eye.** `buildTrees` is deterministic (seed 20261205), so the batch re-ran its spot generation in a scratch script and measured trunk distances at five candidate sites: (-195, 108) had trunks at 2.4 m and 3.0 m, (-200, 112) at 6.3 m — both would have put a trunk through the knoll. (-205, 118) was 14 m clear of the nearest trunk and 62 m / 47 m from Mara's cabin and the hideout; Fen's cache (-98, 48) and the mine adit (-70, -335) are far off. The knoll is its own landform, so the gentle terrain under it (h 9.23, ±0.5 m across the footprint) needs no carving.

**Fixed during verification — the mouth read as a decal.** The first build put a perfect circle at the top of the knoll's face: sunk too high, too round, floating over the rock. It now sits recessed in the face (y 1.5, z 5.4), skewed off-circle (`scale 1.12/0.92`, `rotation.z 0.18`) so the silhouette is wild, with the apron carrying it to the ground. Second failure was the probe, not the code: the first judgment screenshot had the chase camera clipping into the knoll's side because the rider was teleported flush against it — the cinematic rig (16 m back, 9 m up) and a front-facing placement at 14-25 m are what the cave was judged from.

**Verification:** `node --check` clean on all four files; fresh session (`?v=23`): `cave()` reports the mouth at (-200, 123); rider teleported to 4.7 m → `seen: true`, achievement unlocked, toast on screen in the screenshot; frames judged by eye at 10 m and 25 m — recessed hole, rim stones and moss reading, crag breaking the silhouette, no trunk within 14 m; console 0 errors. ~16 static meshes, no per-frame update and no HUD or touch changes, so mobile cost is unchanged.

## 2026-12-06 (batch: the moon's witnesses learn to look)

**Removed — a duplicate moon-dog system, caught pre-commit.** This batch opened by writing a second pair of moon dogs into `DayNight` (halo-flanking pale discs, fade-in, update block) — and the inventory-grep's second pass found `class MoonDogs` (fx.js:4234) already fully wired: instantiation, update call, witness toast and the `moondogs` hook, with placement notes ("a touch outside the halo ring's outer edge… a gap reads as lights flanking the moon"). All of the new code deleted before commit. **Root cause of the miss, recorded so it stays missed once:** the batch's candidate scan piped patterns through `grep -icE` with `\|` separators — under `-E` that is a *literal pipe*, not alternation, so every "0 hits" in the scan (dust devils, moon dogs, cloud iridescence, red sprites) was a false negative. The corrected scans found dust devils and moon dogs already alive. The rule: inventory greps use plain BRE `"a\|b"` or `-E` with bare `|`, and never `head`.

**Fixed — the moon halo and moon dogs witnessed sights the player could not see.** Both unlocks fired on `op` alone, whatever the camera faced: a halo unlocked from a village street with the moon behind the peak ring, a toast claiming a hoop of light nobody had seen. The green flash two blocks below already documents why that is a lie, and the noctilucent dedup section set the sky precedent — a projected-NDC check. Both witnesses now share a tick-gated `sightClear(pos)` (the moon inside the camera frame), proven both ways: facing away with `op` past both gates → nothing unlocks; facing, in-frame, clear and full → both fire (`mh` 0.42, `md` 0.30, achievements + toasts).

**The first gate was too strict, and the notes say so.** The initial `sightClear` copied the green flash's raycast occlusion test; under it, no session ever produced a positive unlock — the moon at twilight sits at ~14° elevation, behind the peak ring or near the chase camera's top edge, so a ray to it meets ridge most of the night. (The separately stuck-at-zero probe sessions were the *fog bank*, `fb()` phase ≠ 0, proven later — two causes, one symptom; the fog-bank half is correct behaviour and stays.) Raycasts belong to horizon-hugging sights behind roofs and ridges; a halo is a ring in the open sky, and a ridge clipping its lower arc is not the same as hidden. The NDC precedent applies; the raycast version is gone and the reasoning is in the code comment. With it, the first pinned clear session unlocked both.

**Added — `fb()` hook** (fog-bank phase), added while chasing the stuck-at-zero probe session: a halo inside a fog bank is not "clear", and `ok` already said so — the hook just makes that visible to probes instead of inferred.

**Verification:** `node --check` clean; fresh session: negative case (facing away, ops past both gates, no unlock); positive case pinned (lunar 0.97, weather none, heading on the moon's azimuth) → both achievements; fog-bank blocking observed live (phase ≠ 0 held `op` at 0 for 50 s — correct behaviour, now hook-visible); frame judged by eye (silver ring around the phase-shadowed moon, a pale dog at its left flank); console 0 errors.

## 2026-12-06 (batch: the rose above the shadow)

**Added — the Belt of Venus & the Earth's shadow (achievement 191, "The Rose Above the Shadow").** The twilight shelf had the sunset's front side (green flash, alpenglow) and nothing for its back side. Turn from the sun at dusk and the sky keeps a second story: a blue-grey wedge — the planet's own shadow, rising because the Earth is round — and above it a rose band, upper air still lit by a sun the ground has lost. Two open cylinder segments (r 1300, 76° of azimuth) inside the dome, walked out to the camera each frame so the strata sit on the true horizon and spun to the anti-solar azimuth; a triangular opacity window peaked at `sunY -0.08`, dawn and dusk alike. The witness gate demands the player actually face it (dot > 0.85), not merely stand under it. Hook `bv()`.

**Four failures recorded, because the path matters more than the result.** (1) The bands' soft edges first came as a gradient alpha texture — and rendered *nothing*: an opaque-red forcing showed the geometry was right, nulling the map showed the map was wrong. Replaced with per-vertex alpha (4-component color attribute over ten height segments), which interpolates cleanly. (2) Vertex alpha then drew a dark ribbon along each band's top edge — the top ring survived the ramp; fixed by zeroing the alpha before it (cutoffs at t 0.7 and 0.95). (3) The first elevation range (0.4-9° / 8-22°) sat *behind the valley's mid-ground hills*: the wedge hid whole and only its top peeked over the ridge as that ribbon. Raised to 5-14° / 13-27°, so the wedge now rises from behind the ridgeline the way it does in real life from a valley floor. (4) Two "empty sky" screenshots were probe errors, not code: reading `dayNight.sunY` / `sun.position` in the same evaluate that sets the time returns the *previous* frame's values, so the heading faced the exact opposite azimuth. The analytic anti-solar heading at t=0.7628 is `atan2(399, -120)` ≈ 1.863 rad; probes must wait a frame or compute it.

**Verification:** `node --check` clean; fresh session: clock parked at `sunY -0.08`, rider faced analytically → `bv()` op 0.98 visible, achievement + toast fired on the facing gate; frame judged by eye — rose wash above, slate wedge in the gaps between peaks, alpenglow caps drawn in front of both (depth correct), no ribbon; console 0 errors.

## 2026-12-06 (batch: calm skies, and a settings sheet that scrolls)

**Added — "Calm skies" (settings), a photosensitivity toggle.** The storm's flash is a double-strike flicker — `sin(t*60)`, a ~9 Hz full-scene strobe. Real lightning; not for every eye. A new settings row swaps it for one soft decaying glow (`pow(t/0.35, 1.6)`) while the storm stays whole: rain, thunder, the mill's corona all keep working. Persisted in localStorage like the quality pin; default off so the drama stays for anyone who wants it. Hooks `flashI()` and `calm()`.

**Fixed — the settings sheet clipped on short screens.** `#settings` is absolutely positioned with no height cap: on a 390 px landscape phone six rows already ran to the bottom edge, and a seventh would have pushed the Close button off-screen. The panel now caps at `calc(100vh - 80px)` and scrolls — measured at 844x390: panel rows 60-370 inside a 308 px client box with 320 px of content, Close reachable.

**Removed — a duplicate winter-breath system, caught before commit.** This batch started as "winter breath: the horse's weather in cold air" and was fully written — pooled sprites, muzzle anchor, achievement 191 — when the inventory-grep's second pass found the valley already had it: `BreathPuffs` + `emitBreath` (fx.js:2028), a muzzle anchor on the neck pivot (main.js:240), a cold-gated emitter in the loop and the achievement `frostbreath`, "White Ghosts". The first grep piped through `head -4` and cut the hit list off before main.js — the rule worked, the pipe didn't. All of it (system, call, hook, achievement) deleted pre-commit; nothing shipped twice.

**Verification:** `node --check` clean on main/fx/story; fresh session: calm row present with both options; flash captured at 60 Hz through `flashI()` — default stroke **6 direction reversals** in a 20-sample flash, calm skies **0 reversals** (monotone decay, peak 2.22), storm still active in both; toggle wired through the real select and persisted; landscape-overflow numbers above; phone portrait frame judged by eye (seven rows, sheet reads clean); console 0 errors.

## 2026-12-06 (batch: St. Elmo keeps the mill)

**Added — St. Elmo's fire on the weathervane (achievement 190, "The Saint on the Mill").** The optics shelf — green flash, fogbow, sundogs, glory, moonhalo, moonbow, noctilucent — had one storm-time entry missing: the corona discharge that burns on sharp points in a thunderstorm's field, a blue-violet flame that does not burn. The Old Windmill's vane is the valley's highest point, so the storm got a saint of its own up there: an additive corona sprite plus a faint blue point light at the vane tip, lit only while `storm.active` and scaled by rain intensity. It breathes under a fast flicker and **spikes on every lightning strike** — the sky testing the mill — and fades out with the rain so the last drop leaves the vane dark. First sighting within 45 m unlocks the achievement with its toast. Hook `elmo()`.

**Fixed mid-batch — two tuning faults the screenshots caught.** The first corona (scale 2.6, narrow core) rendered but did not *read*: at 55 m it was a ~12 px speck lost against the storm sky — proven by forcing the sprite to 7× in a probe, which showed the system was right and the tuning was wrong. The core gradient widened and the scale went to 3.2; the flame now reads at gameplay distance as a small blue-white burn on the vane. The second: inside the storm's hysteresis band (rain sagging 0.5→0.2 while `storm.active` holds) the intensity target went **negative** and sank the corona's opacity below zero — the hook caught `op: -0.14`; the target is now clamped at 0.

**Verification:** `node --check` clean; fresh session: rain forced → storm rolls in → corona peaks (`op` 1.0, visible); rider teleported ~7 m from the mill → achievement 190 + toast fire; rain released → `op` eases to 0 and the sprite hides; night frame at 55 m judged by eye (flame on the vane tip against the storm sky); console 0 errors. Probe notes: the first light-scan matched a *different* distance-26 point light at ground level — the elmo light is the one at the mill (150, ~19, 120); and a stag dialogue popped mid-shot, hiding the frame — dismissed before judging.

## 2026-12-06 (batch: the valley waits when you leave)

**Added — a backgrounded tab goes silent.** WebAudio does not follow `requestAnimationFrame`: the moment a player switched apps on their phone — the game is played on phones — the music and ambience kept sounding from a tab they could not see, quietly eating the battery that gets them home. A `visibilitychange` listener (main.js, beside the `GameAudio` construction) now suspends the audio context the instant `document.hidden` flips true, and resumes on return **only if the player had sound on** — a muted ride stays muted when they come back. Inventory-grep first: no `visibilitychange`/`document.hidden` handling existed anywhere, and haptics on achievements (main.js:3201, in `unlockAch`) were already in, so the phone got its half for free.

**Inventory findings (no code written — already present):** there is no separate lake to populate (the "swan lake" of the story text is the quiet river bend, `SWAN_Z = 40`); herons already take off with `onTakeoff` + `audio.heronCall()` + the `heronwatcher` achievement; swans, foxes, lynxes, storks, bison with a growing calf, otters, owls, wisps and dragonflies all exist in the hooks list. The world does not want more creatures; it wanted this.

**Verification:** `node --check` clean; fresh session: audio initialised and enabled → hide → `ctx.state` `suspended`, show → `running`; muted case proven separately (enabled false, suspended, show → stays `suspended`); native `document.hidden` restored after the probe (`delete` + prototype getter confirmed); console 0 errors.

## 2026-12-06 (batch: the ford pushes back)

**Added — wade splash and resistance (achievement 189, "The River's Own Gate").** The mill ford was the one water the horse could cross in silence and at full speed: the puddles had rings, droplets and a plop, but the river had nothing, and a gallop through the shallows read as dry land. Now hooves under the waterline kick back every 0.45 s — ripple ring, eight droplets, a plop every 1.3 s — and the water pushes back: speed caps at 5.2 in the shallow, so the ford is a walk, never a crossing (the cap holds against Shift+W; the resistance lives in horse.js, the splash in main.js). The first crossing unlocks achievement 189 with its toast. Hook `wade()`.

**Verification:** `node --check` clean; fresh session: teleport to the ford → wade reads in-water with speed capped at 5.2 under both W and Shift+W, achievement + toast fire, splash frame judged by eye (ring at the hooves, droplets, the Old Stone Mill title in the same frame); riding out to land clears the in-water state; console 0 errors.

## 2026-12-06 (batch: the title becomes a window)

**Added — a living title.** The first thing a player saw was a near-opaque scrim over a dark frozen frame: the sim is gated off in title mode, so the sky's light was never initialised and the valley behind the menu was black. The title is now a window. `updateTitleCamera` (main.js) runs ahead of the title guard — the first attempt put the branch inside `updateCamera`, which the loop never calls up there, so the drift and the light both stayed dead until the probe said sunY 0; it is now its own function the loop calls on the title path. A slow orbit over the river bend (r 80, a turn in ~3.5 min, terrain clearance so the rim never eats the frame) while `dayNight.update` eases the morning light in — with the clock held at the first title frame (`titleT0`), so the day waits on the menu and a new ride still starts at the intended morning. Weather and animals stay frozen; the drift is the only motion. On start the chase rig lerps back to the rider from wherever the orbit happened to be — a one-second glide, not a cut. Verified: sunY 0.426 on the title (was 0), clock held at 0.32 across a 10 s dwell then resuming on start, mode + camera handoff clean, desktop and phone frames judged by eye.

**Fixed — phone title typography and legend.** At 390 px the 54 px headline wrapped to three lines above a wall of small keyboard keys — for players with no keyboard. A ≤480 px media block scales the whole column (32 px headline, tighter tagline and buttons, 11 px legend), and the keyboard legend swaps for a touch legend on `body.touch` (buttons, ☾ stargaze, photo, map, sheet swipe). The scrim also lightened a step (0.48/0.75) so the valley sings without putting type contrast at the mercy of the scene.

**Verification:** `node --check` clean; fresh sessions at 1280x800 and 390x844 `?touch=1`; story start from the new title hands off to the rider camera cleanly; console 0 errors.

## 2026-12-06 (batch: regression scan after a day of code changes + the feeding truce)

**Scanned:** today's four changes (rain-streak sprite, duck startle, dialogue lift, dedup) got a headless scan pass. Touch portrait 390x844 `?touch=1`: thirteen thumb buttons, zero pairwise overlaps, zero offscreen, every one ≥44 px; the 48 px ☰ chip opens the menu sheet, a 90 px drag closes it, a backdrop tap closes it. Desktop story run: chapter dialogue clicks through to the end, W moves the rider 47 m, K engages stargaze (the trail ghosts sit behind the bright stars), Escape releases it. Console 0 errors at both viewports.

**Fixed — feeding, then standing still, ended in a scatter (found by reasoning about yesterday's startle).** The family bolted the moment the crumbs ran out even when the rider was still standing there — punishing exactly the right behaviour. Feeding now grants an 8 s truce (`fedT`): startle is suppressed until it expires, so a rider who fed has time to move on before the hurry resumes. Proven with a pinned rider: crumbs confirmed, rider 2.2 m off the mother, startleMix holds 0 through crumbs+4 s (the old code fired there), then reaches 0.89 at +12 s and pushes the family out past the 8 m boundary.

**Fixed — the dialogue lift regressed landscape phones.** Yesterday's ≥700 px lift (the desktop overlap fix) pushed a full dialogue box into the compass and minimap corners on a ~390 px tall landscape phone. Height-gated: the lift now applies at (min-width: 700 px) and (min-height: 560 px); landscape keeps the old margin (box rows 207-363 at 844x390, corners clear) and desktop keeps the lift (36 px of clearance over the hint at both 720 and 800 viewport heights).

**Verification:** `node --check` clean; the scan numbers above; the grace timeline measured with a confirmed feed (the first attempt mis-probed — E pressed before the prompt existed, so no crumbs and no truce to test; re-run with the fed value checked); stargaze frame judged by eye; console 0 errors.

## 2026-12-06 (batch: the duck family notices you)

**Added — duck scatter (achievement 188, "The River's Hurry").** The duck family was the one animal in the valley that ignored the rider: badgers flee, flocks startle, wisps dodge — and mother and her three ducklings looped their meander through everything. Now a rider inside 8 m of the mother sends the family into a hurry: the course speeds 1.4x and a lateral push carries them off the bow, with the ducklings inheriting all of it through the wake they ride (the pushed line goes into the same history the ducklings read). Two guards keep it honest: the push is clamped to a ±10 m water corridor so a scare can never beach the family on the bank, and feeding outranks fright — with crumbs out the family stays, because the toast already promised it. The startle eases in and out over about half a second, so it is a paddle and not a cut; the first scatter per profile unlocks achievement 188 with its toast. Hook `duckst()`.

**Fixed — the dialogue box overlapped the bottom-left controls hint on wide screens (logged open item).** The dim forgave the overlap; the note said moving was cleaner, so at ≥700 px the box now sits 148 px up, above the hint's top edge. Measured with a dialogue open at 1280x800: box rows 416-572 against hint rows 608-702 — clear, no intersection.

**Verification:** `node --check` clean on fx/main/story; fresh session: rider teleported 3 m off the mother → startleMix 0.97, achievement + toast, family holding the 8 m boundary; teleported 80 m away → mix decays to 0 and the line reforms in single file on the water (positions finite, no teleport artifact); scatter frame judged by eye (huddle reads at the bow, toast legible); dialogue rects measured clear at desktop width; console 0 errors. Probe note: the `ducks()` hook packs `[x, z, y]` — the first probe read index 2 as z and chased a phantom; the game was right.

## 2026-12-06 (batch: rain learns to fall)

**Fixed — spring rain read as static dots, "fireflies at noon".** The logged open item was right and the code comment was lying: `Weather`'s rain material carried the round `makeShadowTexture()` alphaMap the comment claimed were "thin streaks", so at size 0.2 every drop drew as a soft round speck — against a pale noon sky, fireflies. Rain now gets its own canvas sprite: an opaque black field with one elongated soft dash (white→black on the green channel, the same rule `makeShadowTexture` documents, squashed to 30 % width and stretched the full height), and the point size moved 0.2 → 0.3 so the dash survives at phone distances. Snow and hail keep the round flake — snowfall should not streak. Two reads by eye: the first cut (dash at 16 % width, size 0.26) anti-aliased back into dots at ~8 px on screen; at 30 % the frame shows vertical dashes of varying length over sky and grass at 1280x800, and holds at 390x844.

**Note struck — the phone menu chips.** The carried open item ("~33 px tall, under the 44 px ideal; a proper phone menu sheet would be the real fix") was already stale: the sheet landed with the swipe-to-dismiss pass — one 48 px ☰ chip on touch opening the sheet, the four corner chips gone in that layout (index.html `#menu-btn`, the sheet wiring in main.js). Struck.

**Verification:** `node --check` clean; fresh session (?v=r2): noon + forced rain ramps to op 0.67 at size 0.3; desktop and phone frames judged by eye across two dash widths; console at 0 errors (known UMD warning only); touch layout untouched — no HUD changes this tick.

## 2026-12-06 (batch: dedup — one midnight sky, not two)

**Removed — the duplicate noctilucent (batch 9's mistake, grepped out).** The batch-9 section below added `class Noctilucent` (fx.js), achievement 188 "The Night's Blue Hour" and a `noctil()` hook for a sky the valley already had: night-shining clouds have lived in main.js all along — four additive ripple bands at r 380, canvas-drawn, gated to clear nights past `nightFactor > 0.6`, with their own witness toast and the original 'noctilucent' chip ("Night-Shining Clouds"). Two systems drawing one sky, two witnesses for one moment, and a duplicate id in the achievement array — the chip count and the journal would both lie. Out with all of it: the fx class, the main.js instance + update/witness block + hook, and the duplicate story.js entry. The inventory-grep rule exists for exactly this; it ran one batch late.

**Verified — the original still works, and reads right.** Fresh-session probe at midnight (nightFactor 1, clear): the bands rise to op 0.51 toward their 0.55 target, the witness toast fires, the 'noctilucent' chip unlocks once. The array ends at 187 (duckbread) and the chip count derives from its length. Frame judged by eye: faint electric-blue ripples high in the dark sky, above the cloud line — the phenomenon, not haze; at its own target opacity it needs no tune. `node --check` clean on main/fx/story; console clean.

## 2026-12-06 (batch: noctilucent — the last empty sky)

**Superseded the same day — the sky was never empty.** The system described below was a second copy of the night-shining clouds that main.js already carried; the class, achievement 188 and the `noctil()` hook were removed the same day and the original verified in their place. See the dedup section above. What follows is kept as the record of the mistake and its two placement fixes.

**Added — noctilucent clouds (achievement 188, "The Night's Blue Hour").** The sky's inventory had exactly one hole left: ice crystals ~80 km up, lit from below by a sun the ground has already lost. `class Noctilucent` (fx.js): three wavy additive bands standing off toward the sun's azimuth, breathing slowly, gated to clear summer twilight (sunY −0.30..−0.06) and ramping over ~10 s because the phenomenon is not sudden. Achievement 188 witnesses only while a band is actually in frame (a projected-NDC check) — an achievement for something unseen is a broken promise. Hook `noctil()`.

**Fixed mid-batch — the bands hid behind the rim.** The first version parked them at a fixed height; from the village hollow the depth test buried them under the peak line and the witness fired over an invisible sky. They now march the sightline out to their own distance — the trick the green flash already uses — and stand just above the local skyline, which is how an 80 km layer really clears the rim; capped, so a hollow keeps its ridge and a cliff gets its glow. Second fix from reading the clip: at 0.34 opacity the additive bands read as pale haze rather than blue — color deepened to 0x6f9dff and the target to 0.44, after which the sky clip shows ripples, not fog.

**Verification:** `node --check` clean; fresh-session probe: the twilight scan lands in-window (sunY −0.064 easing to −0.167), op ramps past the witness gate with the on-screen check, sky clip judged by eye across both iterations; console at 0 errors / 1 known warning.

## 2026-12-06 (batch: crumbs for the duck line)

**Added — duck feeding (achievement 187, "Bread for the Line").** The mother and her three ducklings had one behaviour: the slow looping course along the meander, ducklings riding the wake in single file. Now the rider within 9 m of the line gets an offer — "Press E to scatter crumbs for the duck family" — and for 26 s the line is suspended: the family paddles to a loose orbit around the crumbs (mother first, ducklings a step behind), heads down pecking, and when the truce ends they blend back onto the course instead of teleporting. The mother settling inside 4 m for 4 s unlocks achievement 187 with the line about the river having a keeper. It reuses the DuckFamily and the yard's grain-scatter idea, but with its own state — the hens keep their grain, the ducks keep their river.

**Fixed mid-batch, twice, both caught by probes:** `feedMix` was never initialised in the constructor, so the first frame wrote NaN into every duck position (and the probe then teleported the rider onto that NaN, which is what produced the waterfall-bed audio errors — the probe's fault, not the game's); and the feed object was passed without its `t` field, so the fx side saw `undefined > 0` and ignored the crumbs entirely while the toast claimed otherwise. After both: approach 17.8 m → 5.5 m → settled, achievement unlocked, cluster frame judged by eye.

**Verification:** `node --check` clean; fresh-session probe: prompt at the river, E scatters, mother settles (d 5.5 at 9 s, seen true by 29 s), witness toast fires, console at 0 errors / 1 known warning.

## 2026-12-06 (batch: the year's first snow, and the green glow finally named)

**Added — the year's first snow (achievement 186, "The Year's First Snow").** Once per profile, when the season's snow mix crosses half, the valley gets one line: "the valley goes quiet the way a room does when news arrives." The persist flag is what keeps it honest — a second crossing would be a season toggle's echo, not a first snow. Verified on a fresh session: winter switch → achievement + toast + flag set.

**Explained — the unexplained green glow in a Chapter I outro frame (the old open item).** It was the green flash, caught on film: the class arms once per day on the sun's downward crossing and only shows inside a narrow sunY band (-0.06..0.035), which at this sky's speed is a one-to-two second real-time window at the exact sunset — which is why nobody ever reproduced it by waiting. Reproduced on purpose this tick: clock parked just before the crossing, facing the sun's azimuth, the flash reached op 0.66 at sunY -0.004 and the point is in the frame. It reads pale-white against a bright pink dusk (additive over a light sky) and green against a darker one — the outro frame's sky was the darker kind. No bug; the phenomenon is already witnessed by achievement 'greenflash' with its own deferred toast so it never covers the moment.

**Note corrected:** the photo-mode open item below still described the ♞ ❖ ▦ dingbats as live; they were replaced with words (POSE / FILTER / THIRDS) in the mobile-readability pass — struck through.

**Verification:** `node --check` clean; fresh-session probe: first-snow achievement + toast + persisted flag; green flash caught at op 0.66 / sunY -0.004 with the frame judged by eye; a second catch attempt armed and fired (op tail 0.14 after the envelope) confirming the once-per-day arm; console at 0 errors.

## 2026-12-06 (batch: windfall apples, and the satellite learns to say look up)

**Added — windfall (achievement 185, "Windfall").** Shaking the orchard has always rained apples into the grass, and the grass kept them ten seconds and then melted them — nothing ever picked one up. Now a landed apple within a stride (3.2 m) offers "Press E to pick up a windfall apple", and standing on the fruit outranks shaking for more, so the E key does what the eyes are asking. Carrying the apple outranks everything else in range, any season: "Press E to hold out the windfall apple to Bramble" — he dips his muzzle from the saddle (the pat's dip), nickers, and the phone ticks 20 ms; the first feeding unlocks achievement 185. Phones get the same beats: the prompt already reads "Tap E" on touch.

**Fixed — the satellite's first pass could still be missed, and the obvious nudge would have been noise.** The logged gap: nothing points the player at the sky when a pass goes up, and a toast on every pass was rejected as noise. The fix is once per profile: on the first pass ever (op crossing 0.12) a gentle "look up" toast, persisted so it never repeats; that pass's witness toast is swallowed, because two satellite toasts three seconds apart is noise and the nudge says the same thing sooner. Later sessions keep the witness toast exactly as it was, and the achievement still unlocks on the nudged pass — the toast is the courtesy, the chip is the record.

**Verified:** `node --check` clean; fresh-session probe: shake → 42 apples land → the prompt reads windfall at the tree's centre (the shake's zero distance no longer steals it) → E carries → prompt reads feed → E feeds with the achievement unlocked; satellite: the nudge toast still on screen at op 0.55 with the achievement unlocked and the flag persisted; windfall frame judged by eye (prompt legible, apples on the grass); console at 0 errors.

**Note corrected:** the Ferry constellation note below claimed el 50 and a fix to lower it; the array has carried el 44 for a while — struck through as stale.

## 2026-12-06 (batch: summer storms get hail — beads skipping off hard ground)

**Added — hail.** The storm had rain, bolts and thunder, but a summer storm also does what rain alone never does: `class Hail` (fx.js) drops 90 beads that fall fast (−8 to −12 m/s under gravity), skip off the terrain twice at a 32 % rebound, and pack into the puddles they make. One Points draw, beads parked below the world when idle so a calm sky pays nothing. Gate: summer only, rain intensity above 0.55, ramping with the storm's own intensity. First 2.5 s inside the hail unlocks achievement 184 "Hail on the Hard Road" with the witness toast. Hook `hail()`.

**Fixed — the beads drew as squares.** Bare `PointsMaterial` draws square gl-points; the first screenshot's hail read as scattered pixel artifacts. The rain and snow in the same file already use `makeShadowTexture()` for round points, and hail now does too — the frame reads as beads, not bugs. (Second fix from the same read: at size 0.11 the beads were too faint on a phone; 0.15 with opacity 0.9 sits between the snow's 0.3 and the rain's 0.2 so the seasons stay tellable apart.)

**Verified:** `node --check` clean; fresh-session probe: summer storm → op 0.94 with 89-90 beads alive and the achievement unlocked; winter under the same rain falls as snow and the hail decays to op 0 / 0 beads, so the gate holds both ways; three screenshots judged by eye across the two bead fixes; console at 0 errors.

**Note corrected:** the mobile-sheet section below still listed swipe-to-dismiss as an open item — it landed and was verified with real taps in the mobile-readability pass (a 90 px downward drag closes the sheet without firing a row); struck through there.

## 2026-12-06 (batch: a quality you can pin + hounds at the moon)

**Added — graphics quality setting.** The auto-dropper thinned pixels when the frame EMA sank, but nothing let a weak GPU stay thin by choice or a strong one demand full pixels. Settings gain a Quality row — Auto (the EMA dance, unchanged), Low (pixelRatio 1 pinned), High (full device pixels pinned, auto-restore off). The choice persists (`longRideHome.quality`) and applies at load; while pinned, the EMA stands down so the player and the monitor never tug-of-war. The row reuses the settings' existing row/select styling, so phone touch layout is untouched. Verified on a fresh session: `qmode`/`quality` track auto → low → high → auto and `qstate().dropped` follows the pin in low.

**Added — paraselene, the moon dogs (achievement 183, "Hounds at the Moon").** On clear halo nights with a near-full moon, some ride-days (`rideDays % 3`, a rare pair rather than a fixture of every halo night) stand two faint lights at the moon's sides, level with it, breathing slower and softer than the halo. First witnessed per profile with a quiet toast. Achievement 183 keeps the chip count honest (it derives from the array length).

**Fixed — the dogs sat on the halo ring.** First screenshot put them at ±146, inside the ring's 138-152 band: two beads on a wheel, not lights flanking a moon. Moved out to ±182 so a gap reads between ring and dogs; the stargaze clip now shows a clear pair at the moon's sides. (The red disc in the same clip was the existing blood-moon eclipse on its own cooldown — a feature arriving at the same moment, not a fault.)

**Verification:** `node --check` clean on main/fx/story; fresh-session probe: quality states as above, dogs op 0.27 / on true on a full clear night, achievement unlocked (probe note: `achUnlocked` is a Set, not an array); stargaze clip judged by eye; 0 console errors.

## 2026-12-06 (batch: four logged wants — company for the falls, a nasal nicker, one shared wind, far cumulus)

**Fixed — the falls' floating slab.** The big rock beside the Singing Falls read as a lone crate where the ice plane met it at distance. Two slabs are tucked behind and beside it now (same materials, half-buried), so the silhouette reads as a rock mass. Screenshot judged: the cluster sits in the bank, no floating box.

**Fixed — the nicker's timbre.** Two soft triangle blips read as a warm grunt at arm's length but a bird close up. It's a sawtooth with a faster pitch drop (0.14 → 0.09 s) and a tamer peak (0.12 → 0.07) — nasal, not whistly. The logged fix, exactly as specified.

**Fixed — roller heading coincidence.** Each snow-roller picked a fully random lane, so a field of drums read as coincidence. They now share one wind heading per ride-day (re-rolled when `rideDays` changes) with ±0.25 rad of jitter — the field reads as weather, not as dice.

**Fixed — cumulus sitting on the peaks.** The fair-weather towers parked at r 620-880 landed on this valley's summits from some headings. They moved out to r 900-1180 (wrap widened 900 → 1400 to match), among the far ring's summits instead. Screenshot: the cotton sits hazy at the horizon line, towering over the ridge as the toast promises.

**Verification:** `node --check` on both touched files; fresh-session probe: cumulus master 0.78 under a clear noon gate and judged by eye at the horizon; falls frame judged by eye; 0 console errors.

## 2026-12-06 (batch: the valley remembers the ride — pack prints + hoof dust)

**Fixed — prints only existed while it was snowing.** `SnowTracks` took the falling-snow intensity and nothing else, so a cold clear morning over a settled pack showed no trace of the ride at all. The caller now passes `max(falling intensity, seasonSnowMix)`: deep winter prints whether or not the sky is working. Verified on a fresh session: 51 prints alive after a 4 s clear-winter ride, 71 after an arc; the arc screenshot shows the trail curving across the pack, reading as a track and not as dots.

**Added — dry-ground hoof dust.** Galloping over dry country (no pack, no rain, no blizzard, speed > 7) now kicks a small tan puff behind the hooves every 0.5 s, from the existing particle pool — no new system, no new mesh, nothing to leak on a weak GPU. Deliberately a shimmer at 94 km/h, not a sandstorm; the summer gallop screenshot shows it as a faint trail under the tail.

**Verification:** `node --check` clean; fresh-session probe: winter pack prints counted and judged by eye (arc frame), summer gallop dust judged by eye, 0 console errors in every run.

## 2026-12-06 (batch: labels that don't overprint, swans with dry beaks, a look-up cue)

**Fixed — world-map label overprint.** The 640 px valley map drew every discovered name straight above its dot, so landmarks 12 m apart (Mara's Cabin / The Wolfwood) overprinted into one blob. Labels now test placed boxes and stack upward with a faint leader line, then below, and skip to dot-only if every band is taken — the minimap's existing skip logic already handled the disc, both surfaces read clean now. Verified on a screenshot: two clean lines where a blob used to be.

**Fixed — swans on the frozen river.** Deep winter kept the dip cycle running, so a beak stabbed into solid ice. The bend now freezes the pair: glide quickens (0.018 → 0.03 rad/s) and the dip is suppressed, decaying to zero. Verified: dip stays 0 across a 2 s winter sample while the pair keeps running the bend.

**Fixed — meteor look-up cue.** A shower toast could fire while the rider faced the horizon and the whole spectacle happened off-screen; when the camera pitches low the toast now says tilt up.

**Fixed — photo caption seam.** The caption ended with the in-game sky word and then the real clock ("summer · dusk · 6:38:18 AM"), which reads like one timestamp; the real time now carries its own seam: "· shot at 6:38:18 AM".

**Verification:** `node --check` clean; probe discovered the 12 m-apart pair and the map screenshot shows staggered labels; winter swan sample dip=0 with positions advancing; a captured photo's figcaption reads "… · morning · shot at 6:52:39 AM"; 0 console errors.

~~**Open (sighted, not fixed):** a grey rock slab beside the Singing Falls reads as a floating box at distance.~~ Fixed 2026-12-06: two slabs tucked behind and beside it; the cluster reads as a rock mass.

## 2026-12-06 (play-and-scan pass: chapter I played start to finish)

**Played, like a player:** chapter I end to end — intro dialogue, three lantern collectibles (the marker gate correctly refuses arrival until 3/3, with the one-time "the marker waits" toast), goto to Grandpa's marker, outro beats flowing into chapter II's intro; free roam ~60 s of real keys; every panel (J M T Y P) plus the K/O daylight/winter guards; reload → Continue Ride; all four seasons, all four weather options and all five time-of-day options; ridden past the willow pool, Emberstead and the Wolfwood (discovery banners fired, Mara's Cabin among them); night stargaze; mobile 390×844 `?touch=1` tap sweep (ride/steer/gallop, map toggle, photo chain incl. POSE/FILTER/THIRDS/shutter/exit, menu sheet rows, guards). Console stayed at 0 errors the whole pass; the single warning is the three.js r158 UMD deprecation notice from the vendored build (ES-module migration is out of scope for polish).

**Fixed — the stale objective banner.** `startChapter` never refreshed the objective HUD, so a finished chapter's objective (and its goto beacon) stayed on screen until the next intro ended — chapter II's intro opened under a banner still reading "Ride to Grandpa's marker". `updateObjectiveHUD` already had an intro branch (the "…" pill) that was dead code; the chapter now calls it at start. Verified both directions: intro shows "…", the intro→objective flip prints the chapter line with its 0/3 sub, and a resumed save lands consistent.

**Fixed — toast painted over the free-roam banner.** Both live top-centre (toast top 80, banner top 70), so every ambient line sat on top of "FREE ROAM — THE WORLD IS YOURS". The banner now yields while a toast is up (`body.toast-on`, 0.4 s fade); verified end to end in a fresh session: toast visible ⇒ banner opacity 0.

**Fixed — the thumb cluster had a dead strip.** `#controls-hint` is passive text but took pointer events, and on phones its top edge overlapped the bottom of the steer arrows — taps there hit the hint. It's `pointer-events: none` now.

**Open (not fixed):**
- No collision against buildings or canopies: the rider sails through Emberstead house walls and the camera clips inside Wolfwood tree crowns. Camera/building collision is a real feature, not a polish-line fix.
- ~~Landmark labels collide on the valley map and minimap when places sit close (Mara's Cabin/The Wolfwood, The Old Stone Mill/The Drawbridge). A label-collision pass would fix both.~~ Fixed the same day: the valley map stacks colliding names with a leader line (the disc already skipped clashes).
- ~~Photo captions mix the in-game phase word with the real capture clock without a seam.~~ Fixed: the real time now reads "· shot at H:MM:SS AM".
- Stamina pacing: ~15 s of gallop winds Bramble and she stands until recovered — as designed, but it stalls anything that holds W; burst-and-rest clears the marker fine.

**Environment lessons (this machine, not the game):** `python3 -m http.server` binds IPv6-only by default — always `--bind 127.0.0.1`; and Chrome's heuristic cache will serve a stale `js/main.js` after edits on the same URL, so verify fixes in a fresh browser session (this pass nearly "fixed" a working fix because of it).

**Local vs live:** the public site loads clean (0 errors) but is an older build — 0/166 achievements, no pin hooks — while local is 182. The deploy stays blocked until Tyler runs `! npx wrangler login`; the 35-minute loop retries and will ship everything below once auth is back.

## 2026-12-06 (map-pins pass: leave yourself marks on the valley)

**Added:** map pins. Press-and-hold the world map 450 ms (under 8 px of movement) and a pin drops — a white dot in an amber ring — at that world spot; hold an existing pin (within 8 m) to take it back; eight per saddlebag. Pins persist in `longRideHome.pins` and draw on both the 640 px valley map and the minimap's corner disc, so a mark dropped at dusk is still there in the morning. A suppress flag keeps the click that follows a hold from also firing the existing fast-travel, and `touch-action: none` plus a contextmenu guard stop the hold from turning into scroll/select on phones. The map's hint line now states the gesture. Hooks `pins()` / `pinAt(x,z)`.

**Why pins and not another creature or phenomenon:** the inventory grep has come back saturated several ticks running — starling murmuration, wisps, fireflies, frog chorus, and even the moonbow (`rainbow.appearMoon()` already existed when I went to build one). What the valley lacked was a way to *remember*: 182 achievements and dozens of one-time phenomena, and no way to mark "go back here". Pins are the QoL layer an exploring game like this was missing.

**Verification:** `node --check` clean; probe with real pointer input: hold drops a pin at world (0,0) without fast-travelling the rider, a second hold removes it, `pinAt(120,180)` survives a full reload; screenshot judged by eye — the ringed pin reads distinctly against landmark and campfire dots and the hint line carries the gesture; 0 console errors.

## 2026-12-06 (mobile readability + QoL pass: the sheet that wasn't, and labels that read)

**Fixed — a mobile bug that shipped two ticks ago, caught by making the probe use real taps:** the menu sheet (☰ chip, sheet, rows, backdrop) sits inside `#hud`, which is `pointer-events: none`, and that property *inherits* — the sheet's CSS never re-enabled it, so on a real phone the chip and every row were dead to fingers. The original verification passed because synthetic `dispatchEvent` calls ignore pointer-events; only real input respects it. `#menu-btn` and `#menu-sheet.open` now opt back in explicitly. Re-verified with real taps: the chip opens the sheet, a 90 px downward drag closes it without firing the row, a row tap opens the panel and closes the sheet.

**Fixed — the dingbats that blob:** the photo-mode touch buttons for pose/filter/thirds carried ♞ ❖ ▦, which render as solid blobs on some phone fonts (a logged open item). They now carry words — POSE / FILTER / THIRDS — in a 10 px label style, with a matching override in the narrow-screen media block; the touch hint and the help panel read the words too. ◯ shutter and  exit are geometric shapes that render everywhere, so they stay.

**Fixed — The Ferry sits lower:** el 50 → 44, the logged open item, so the constellation centers in the stargaze frame instead of cropping near its top edge.

**Added — swipe-to-dismiss on the menu sheet:** the other logged open item. A downward drag of 60 px+ anywhere on the sheet closes it; rows now act on pointerup behind a 12 px movement guard, so a swipe that starts on a row never fires the row. The backdrop stays the other gesture.

**Probe lessons, again, worth keeping:** synthetic events bypass pointer-events, so any touch verification must go through the real input path; and `#dialogue` is a full-screen modal catcher, so sheet and photo probes must dismiss the dialogue first or every gesture lands on the dialog.

## 2026-12-06 (companion pass: Bramble has ears, and opinions)

**Added:** ear language and the pat. The ears existed as cones on the neck pivot and never moved; they now talk — idle flicks at random, pinned back in rain or blizzard, forward at a gallop. And a tap on the horse's neck (pointerdown raycast against the horse group — one path for touch and mouse) makes Bramble dip his muzzle toward the hand, flick both ears, nicker (two warm triangle blips added to the existing audio class), and tick the phone for 20 ms. First pat unlocks achievement 182 "Old Friends". The muzzle dip is additive *after* the horse's own update, so it never fights the gait/graze animations that rewrite `neckPivot` every frame. Hooks `pat()` / `patDbg()`.

**What the probe caught (world logic, not a bug):** clicking the horse during a story dialogue does nothing, because `#dialogue` is a full-screen click-to-advance catcher on purpose — the box says "click or press E", and while `dlg-open` the thumb controls are deliberately faded. So patting is a between-dialogue gesture; once the dialogue closes, a real mouse click on the horse pats it (patT 0.88 in the probe). If pat ever needs to work during dialogue the catcher would have to yield the horse's region — not worth the complexity yet.

**Verification:** `node --check` clean; probe: idle flick seen inside a 5 s sample, `pat()` hook fires and unlocks oldfriends (chip reads n/182), real click raycast pats after the dialogue closes, rain sets both ears to -0.7 (pinned) with the screenshot judged by eye; 0 console errors.

~~**Open (non-critical):** the nicker is two soft blips — it reads as a warm grunt at arm's length, but if it ever sounds like a bird the fix is a nasal sawtooth with a faster pitch drop.~~ Fixed 2026-12-06: sawtooth, 0.09 s pitch drop, peak 0.07.

## 2026-12-06 (skater pass: a glider on the frozen river)

**Added:** a winter skater. Deep winter (seasonSnowMix > 0.6) puts a lone skater on the river, running the channel's whole length at 3.4 m/s — position on the centerline `riverX(z)`, heading from the curve's slope, leaning into every bend with a roll about the yawed forward axis, two staggered blades so the stance reads as skating not standing. At the far end it fades into the white and reappears at the channel's head; a pivot at that speed would read as a glitch. It lives only while the river is frozen and the rider is within 140 m — hidden and zero-cost the rest of the year. Witness: first skate within 26 m unlocks achievement 181 "The River Runs Skates". Hook `skaterDbg()`.

**Why the river and not the willow pond:** the first draft looped an ellipse around the willow, and a terrain probe killed it on the spot — the Blue Spring is a two-metre pool at the bottom of a deep bowl (floor at -20 against a water line of -6), so an 8/12 m loop would have floated the skater in mid-air over the bowl. The river is the one wide frozen surface in the valley, and it already has winter language (the Mirror of Ice glide, the ice tint).

**Verification:** `node --check` clean; probe: winter set through `#set-season` (input+change), skater visible and running (z 57→61 between samples, x tracking `riverX`), witness fires, screenshot judged by eye — figure on the pale ice sheet between the reeds, on the channel, nothing floating; 0 console errors.

~~**Open (non-critical):** the screenshot also showed the swans resting on the winter ice sheet rather than an open-water lead.~~ Resolved 2026-12-06: in deep winter the pair now runs the bend at double glide and keeps its beak dry, so the ice reads as a slide, not a still-life.

## 2026-12-06 (tumbleweed pass: the dry-season gusts carry the meadow's dead balls)

**Added:** tumbleweeds. In summer or autumn, when the gust-front wave (the same `gustAt` that makes the meadow ripple) runs high over the rider's patch, dead grass balls tear loose 30-90 m out and run the field at 2.6-5.2 m/s — rolling on their axle (spin = v/r), hopping slightly on the gust, shoved around a quarter-radian at a time by the wandering wind, living 18-34 s before they fade, and gone if they roll into water or more than 150 m from the rider. Two draws per weed: a solid low-poly icosahedron core under a wireframe twig cage — the cage's silhouette is what sells the roll at phone distance. Max two at a time, one torn loose every 6-14 s while a gust holds. Witness: first weed running within 26 m unlocks achievement 180 "The Rolling Country". Hooks `weeds()` / `forceWeed()`.

**Why this batch:** the inventory grep came back saturated again — fireflies, frog chorus, aurora, fog banks, dust devils, bison, storks, otters, lynxes, badgers, moose all already exist. What the wind system didn't yet carry was something the wind *moves*: last tick's gust fronts got the flowers to ripple; tumbleweeds give them a payload.

**Verification:** `node --check` clean; probe: two forced weeds roll (positions advance between samples at the sampled speeds), the witness fires and the count chip reads n/180, screenshot judged by eye — ball sitting on the ground beside the rider, tan twig silhouette readable against the grass, nothing floating; 0 console errors.

**Probe trap worth remembering:** on this Mac a bare `python3 -m http.server` binds IPv6-only — Chrome dialing `128.0.0.1` hangs in SYN_SENT while curl to `127.0.0.1` gets 200. Serve with `--bind 127.0.0.1` (or browse localhost) when probing the game.

## 2026-12-06 (wind + photo pass: gust fronts and a thirds grid)

**Added:** gust fronts across the meadow. Flower sway was a per-flower sine at one global wind strength, so every bloom nodded in phase — wind you could hear but not see as *weather*. Sway now reads a traveling gust, `gustAt(x, z, t)` (a slow sine sweeping ~1/14 Hz across the field), so pressure waves visibly roll through the grass: some patches lean while others stand calm, and riding into a gust stiffens the bloom ahead of you. It multiplies into the existing sway math (`0.4 + swayW * g`), so calm evenings stay gentle and storms still whip. Hook `gust()` samples it at the rider for probes.

**Added:** a rule-of-thirds grid for photo mode — desktop `I`, phones a new `▦` button (`#pt-grid`, left edge above the shutter cluster) that forwards the same key. One absolutely-positioned div drawing four hairlines from layered linear-gradients: zero geometry, zero draw calls, and it fades with the rest of photo mode's furniture. Shutter capture now also ticks the phone haptic (12 ms), matching the achievement and constellation ticks — a photo taken one-handed on a phone previously had no confirmation at all.

**Two traps, both caught by screenshots:** (1) the grid div was authored inside `#hud`'s markup, and photo mode fades `#hud` to opacity 0 — the grid existed in the DOM, computed "visible", and rendered nothing; it is re-parented to `document.body` at init, the same treatment `#photo-touch` already gets. (2) Full-viewport thirds lines ran straight across the 9 vh letterbox bars, reading as a rendering bug; the div is now inset `top/bottom: 9vh` so the grid sits exactly on the frame a photographer sees.

**Fixed — the hint never said so:** the touch hint got "· ▦ thirds" but the desktop string never mentioned the key; the desktop screenshot showed a grid with no documented way to toggle it. The desktop hint now reads "· I thirds" beside the capture/filter/pose keys. (Found by reading my own screenshot, again.)

**Verification:** `node --check` on every file; probe: gust samples swing 0.27-0.78 across positions (a real wave, not a constant), grid off → on → off with the hidden class tracking, exiting photo mode resets it; touch 390x844: `▦` rect overlaps shutter/pose/filter/exit all false, grid on in both frames; desktop and touch screenshots judged by eye — hairlines on the letterbox frame, clear of the thumb cluster.

## 2026-12-06 (discovery-banner pass: the phone layout bug caught in a screenshot)

**Fixed — a real portrait collision, found by reading my own screenshot:** the menu-sheet probe frame showed the discovery banner ("DISCOVERED / The Old Farmstead") landing straight on the portrait prompt stack — `#discovery` sits at `top: 30%`, which on a 844 px phone is y≈253, inside the prompt box (219-265) and grazing the stamina bar (292). On desktop 30% is open sky, so this only ever bit phones. The banner now sits at 52% — the band between stamina and the upper touch rows — with a smaller 24 px name and a soft dark plate (`rgba(10,12,16,0.55)`, 12 px radius, 8/16 padding) so the gold text never fuses with the faint touch-button circles behind it; without the plate the ✕ button's glyph read as part of the name ("XThe Old"). Landscape phones keep the 30% centre lane (the portrait rule is scoped to the `max-width: 700px` block, so desktop is untouched).

**Verification:** rect-overlap probe of discovery vs prompt/toast/freeroam/stamina at 390x844, 375x667 and 844x390 — false everywhere, banner opacity ≈1 at trigger in all three; portrait screenshot judged by eye (plate reads as intentional UI, buttons dimmed beneath it, prompt stack clear).

**Probe trap worth remembering:** playwright-cli reuses one browser session across `run-code` calls, and discovery fires once per profile — a re-probe in the same session measured opacity 0 and a blank screenshot until the session was closed and reopened. Any probe that triggers a one-shot discovery or achievement needs a fresh session, or a `localStorage.clear()` + reload first.

## 2026-12-06 (sky pass: four more constellations to name)

**Added:** four constellations filling the empty arcs of the dome — The Heron (az 55), The Well (az 135), The Road North (az 210), The Ferry (az 285), each with pts/edges/lines in the existing shape of the array, so the build loop, the gaze-naming loop, the persistent `longRideHome.stars` save and the journal's star rows pick them up untouched. The naming count was hardcoded in three places and is now generic: the naming toast's `(n/5)` became `(n/CONSTELLATIONS.length)`, the "All five burn overhead" completion toast is count-free, and the `skyward` achievement description says "every constellation overhead". Naming also gained the phone haptic tick (20 ms) alongside the chime, matching the achievement tick already in `unlockAch`. Hook `cons()` (name + named) for probes.

**Why content, not a system:** this tick inventoried several "new idea" candidates against the hook line before writing — eagles, kingfishers, the 22° ring (inside the sundogs), moon halos, adaptive quality, Biscuit's buried treasures (`TREASURES` + the dig loop), and the constellation system itself all already exist. The sky had four empty azimuth arcs and a hardcoded five; filling them is the batch.

**Verification:** `node --check` on every touched file; fresh-session probe: `cons()` returns nine unnamed, night + stargaze + heading aimed at The Road North (az plus the dome's current rotation, since the timelapse wheels the sky) names it by dwell, journal star rows render nine, screenshot shows several line figures in one frame including the road's six-star chain; 0 console errors.

~~**Open (non-critical):** The Ferry sits at el 50, near the top edge of the stargaze frame — catchable but cropped on some pitches; lowering it to ~44 would center it if it ever reads as clipped.~~ **Resolved as stale:** the array has carried `el: 44` for a while — the note described a fix that had already landed.

## 2026-12-06 (snow-roller pass: the wind's own snowballs)

**Added:** snow rollers. Deep winter (seasonSnowMix > 0.5) with the wind up — falling snow or a live blizzard gust — the wind drums fresh snow into rolls on open flat ground 35-90 m out, biased into the rider's view: up to three at a time, each starting pea-sized and growing 0.05 m/s to a 0.55-0.85 m radius over its 26-40 s life, travelling 1.6-3 m/s with the wind wandering a quarter-radian at a time, spinning at v/r so the drum really rolls. Spawn search rejects slopes over 0.16 and ground under the water line (12 tries); out of season a live roller melts back at 0.3 m/s instead of waiting for the season to turn. Geometry is one pre-rotated cylinder shared by all rollers under one Lambert material, so three rollers cost three draws and zero in the other three seasons. Witness: first roller past 0.42 m within 45 m unlocks achievement 179 "Snow Rollers". Hooks `rollers()` (r, distance, position) and `forceRoller()`.

**Bug caught by the probe, fixed mid-batch:** the first cut wrote the out-of-season branch as a *faster grow* (`r + dt * 0.3`) while the comment promised a melt — the probe's summer regression showed the radii climbing instead of shrinking. Now gated grows and ungated melts, with removal at 0.04 m. The probe also caught the first spawn failing all eight slope tries on one patch of ground (tries 8→12), and confirmed the witness needs the rider to ride up to the drum — the re-check runs every frame, so chasing a roller fires it; standing still watching one roll away does not, which is the honest reading of "seen up close".

**Verification:** `node --check` on every touched file; fresh-session probe: winter+snow gate grows three rollers at ~0.05/s from 0.1 to 0.55, witness fires at d 36-41 and again on approach, summer regression melts the field to empty, screenshot judged by eye (drums sitting heavy on the snow under falling snow, not floating); 0 console errors.

~~**Open (non-critical):** a roller's heading is random rather than aligned to a wind vector.~~ Fixed 2026-12-06: one wind heading per ride-day with ±0.25 rad jitter — the field reads as weather.

## 2026-12-06 (mobile menu sheet: the chips that were under the tap ideal)

**Fixed — a logged mobile gap:** the four corner menu chips (Settings / Journal / 🏆 / 🐎 The Ride) measured 30-33 px tall on phones — tappable, but under the 44 px ideal, and the old note said a proper sheet was "the real fix". On touch they now collapse into a single 48 px ☰ chip (top-left in portrait, first slot of the landscape strip with the objective sliding left into the freed space) that opens a bottom sheet: four 56 px rows, icon + label + a right-hand sub-line (the Achievements row carries the live count), amber hairline over dark glass, safe-area padding. Row tap closes the sheet and fires the chip's own click handler — one source of truth per action; backdrop tap closes; photo mode hides the chip (it lives top-level, outside the `#hud` fade, so the hide is explicit) and closes the sheet. Desktop is untouched: the chips stay exactly where they were and ☰ is `display:none` without `body.touch`.

**Placement facts from the probe:** the chip sits inside `#hud`'s markup slot, so it stays hidden on the title screen like the chips it replaces — same reveal timing, no new state. Landscape objective shift is scoped `body.touch` so a short desktop window keeps the chip row. Verified at 390x844 and 844x390: 48x48 chip at (10,72)/(10,8), rows 56 px, zero rect overlaps with minimap/compass/objective, sheet open → row → settings panel opens with the sheet closed, backdrop closes, photo mode hides and restores the chip, desktop page shows chips and hides ☰; screenshot of the open sheet judged by eye.

~~**Open (non-critical):** the sheet has no swipe-to-dismiss and no Esc-equivalent beyond the backdrop (phones have no Esc; the backdrop is the gesture) — if it ever feels trapped, a downward drag on the rows is the move.~~ **Resolved:** swipe-to-dismiss landed after this note was written (a >60 px downward drag on the sheet closes it, and the rows' 12 px movement guard means a swipe never fires a row) — verified with real taps in the mobile-readability pass above. Map and gallery deliberately stay out of the sheet: they already have their own thumb buttons (`#t-map`, `#t-gallery`) and duplicating them would add rows nobody needs.

## 2026-12-06 (hen-yard pass: scatter and gather — and a killed feature)

**Added:** scattering grain in the hen yard. Stop within 3.4 m of the yard (126, 186) and the prompt offers a handful of grain; E tosses three feed points a stride ahead-and-right of the horse (15 instanced specks, 0.085 r, wheat 0xe6c268), and for 26 s the hens abandon peck/walk entirely: each picks a feed point, walks at 1.2 m/s (faster than their idle stroll), faces it, and pecks at a hungrier 1.05 rad amplitude. The specks fade over the last 3 s; a 55 s cooldown keeps it from becoming a spam button. Achievement 178 "Scatter and Gather". Hooks `grain()` (timer, cooldown, point count) alongside the existing `hens()`.

**Killed: the full-circle rainbow.** Built this same tick and reverted before committing. The physics would not allow it: a rainbow's ring is centred on the anti-solar point *below* the horizon, so from any ground-level eye the lower half is behind the ground — the world's reachable high ground tops out at 18.5 m, which is nowhere near tall enough to see past the valley floor, and every placement tried (500 m out sunk 120-170 m, closer, smaller) rendered as an arc whose ends dive behind terrain. The probe made it honest: the hook reported `full: true` while the screenshot showed the ordinary arc, meaning achievement 178 would have fired on a shot indistinguishable from the plain bow. A feature that fires on a lie is worse than no feature. `class Rainbow` is back to arc-only, the `fullbow` achievement and hook are gone, and the count is back to 178 with grainscatter taking the slot. If a full circle ever belongs in this world, it needs a place the rider can genuinely get above the rain — a cliff or the beacon tower — not a vantage gate.

**Scan-order lesson, third time:** the farmstead block (`dfr < bestD + 2`) claims the whole yard as "the farm" — the yard sits 8.5 m from the farmstead centre, inside its reach — so the grain block sits *above* it with a comment saying why. Same class as the sapling/snowman thefts: ubiquitous offers must sit below specific-location ones.

**Probe rounds on the read:** first teleport landed 4.0 m from the yard centre, outside the 3.4 m radius — nothing offered, which is the gate working, not a bug (the probe's fault). First real frame put the feed dead ahead, where the chase camera hides the pile and two of three hens behind the horse's body; specks at 0.05 r were near-invisible on a phone. Tossed the grain ahead-and-right (the -cos h / +sin h lateral offset is the chase camera's right vector) and grew the specks: third frame shows two hens jostling at the feed beside the horse's shoulder with the third walking over — the swarm reads without moving the camera.

**Verification:** `node --check` on every touched file; fresh-session probe: prompt and target at the yard, KeyE scatters (t 25.5, cd 55, 3 points, visible), all three hens `gather` and converge on the feed, offer suppressed while feed is out, farmstead centre still offers "the farm", rainbow has no `full` and no `rainbowFull` hook, achievement counter 7/178 with `grainscatter` unlocked, 0 console errors; three screenshots judged by eye across the placement iterations.

**Open (non-critical):** the hens commit to the feed for the full 26 s even if the rider gallops off — deliberate (feed is feed) but a rider who leaves mid-swarm never sees the fade; and the specks are InstancedMesh spheres, so on a very weak GPU the 15 instances cost one draw call — negligible, but it is the only new per-frame geometry in the yard.

## 2026-12-06 (trapper's cache pass: paw-prints that lead somewhere)

**Added:** the trapper's cache. A fixed narrative trail — 20 instanced paw prints curving from the wolfwood edge (-128, 26) to a boulder at (-98, 48), where a waxed bundle and strap wait on the approach side. The prints fade with `seasonSnowMix` (live only while the snow does); the boulder and bundle are year-round, so the nook can be found in any season but the prints tell the story only in winter. Within 2.4 m the prompt offers the cache; opening it drops the strap, unlocks achievement 177 "The Trapper's Cache" and tells the note's line. Hook `cache()`. Distinct from `SnowTracks`, which is the rider's own instanced prints that follow them — a different system with a different job.

**The probe caught the same class of bug as the sapling block:** the unconditional winter "build a snowman" offer sits above every specific offer in the scan, so in winter the cache prompt could never fire — the probe's rider standing at the cache got "Press E to build a snowman". The cache block now sits above the snowman offer (with a comment saying why), verified both ways: at the cache the cache prompt fires, three metres away in winter the snowman offer still fires.

**Two visual fixes from the screenshots:** the dodecahedron boulder's dark grey read as a hole punched in the snow (lightened to 0x9a938a), and the bundle first sat on the boulder's far side where the horse hides it from the approach direction (moved to the -z approach side, prints' side). Prints went 14→20 and 0.17→0.2 radius after the first trail frame showed them too sparse to follow on a phone.

**Verification:** `node --check` on every touched file; fresh-session probe: winter prints fade in to 0.75-0.78 and decay to ~0.1 by summer, prompt correct at the cache and snowman correct away from it, KeyE opens (strap drops, achievement, toast, spent prompt), approach and opened frames judged by eye; 0 console errors.

**Open (non-critical):** the trail's curve pushes some prints a couple of metres east of the straight line between wood and boulder, so a rider following too closely may step off it; the offset is deliberate (paws don't walk straight lines) but if it ever confuses more than it charms the move is to reduce the sine amplitude, not the print count.

## 2026-12-06 (satellite pass: one steady light crossing the night)

**Added:** satellite passes. `class Satellite` (fx.js): a bright head sprite with six fading echo sprites behind it, anchored to the camera at sky radius 1500 so distance never changes, crawling the dome over ~82 s on a 300-600 s cycle — steady and unhurried, no fire streak and no twinkle, because that is what a satellite actually is. Gate: clear + nightFactor > 0.55 + not title. Witness over 0.5 unlocks achievement 176 "The Slow Star" with the make-a-wish toast. Hooks `sat()` (op, pass fraction, head position for projection) and `forceSat()`. Seven sprites, visible only during a pass — phones pay nothing otherwise.

**Three probe rounds on the arc, all camera-truth:** the first pass peaked at 50° elevation and spent the middle of the crossing off the top of the follow camera's frame (projection debug: `inFront: true` but sy -684); a second at 29° still cropped (sy -66) because the follow camera pitches slightly down and its top edge sits near +20°. The arc now peaks ~15° — a low crawl just above the ridge line, catchable at every heading, and prettier for it: the light skims the peaks under the aurora. Echo opacity and head size got one boost after the first crop showed the trail too faint to read as motion — motion is the cue that separates a satellite from a star.

**Verification:** `node --check` on every touched file; fresh-session probe: day gate refuses `forceSat()` (op 0), night pass reaches op 1 with the witness and card, head projected into frame and crop screenshots judged by eye across the arc iterations; 0 console errors.

~~**Open (non-critical):** the pass is witness-by-accident — nothing points the player at the sky when a pass is live, so a first pass can be missed entirely; a faint "look up" nudge toast on pass start would fix it but adds a toast to an already busy night, so it waits for a player report.~~ **Resolved 2026-12-06:** a once-per-profile "look up" nudge on the first pass ever (persisted flag, op crossing 0.12), with that pass's witness toast swallowed so a profile never sees two satellite toasts in one pass; later sessions keep the witness as before. The once-per-profile gate is what answers the busy-night worry.

## 2026-12-06 (cumulus pass: cotton towers on a still summer afternoon)

**Added:** fair-weather cumulus. `class Cumulus` (fx.js): five masses of faceted Lambert puffs on a ring at r 620-880, y 150-202 — just above the mid ridge line, ~13° elevation, so they tower over the ridge instead of cropping at the top of frame. Each mass runs its own life cycle (build over the first third, hold, dissolve over the last quarter, ~210-370 s) with staggered phases, grows as it builds, and drifts slow with the wind; an anchor puff under each base is what makes it read as towering rather than fluffy. Gate: summer + clear + time 0.36-0.66 + not title, eased over ~4 s (`master`). Witness over 0.6 unlocks achievement 175 "The Fair-Weather Sailors". Hook `cumulus()`. The whole group goes `visible=false` outside the gate, so phones pay nothing in the other seasons.

**Two probe rounds on the look.** First pass parked the ring at y 205-273 and the follow camera cropped the masses at the screen edge; worse, lit-from-below-only puffs went near-black and read as grey smudges. Fix in one: ring lowered to 150-202, and a dim slate emissive floor so bases stay cotton-grey. Second pass showed the puffs laid in a horizontal ring — flat grey lenses from the side — so the layout became a vertical cauliflower (narrow footprint, tall spread, bigger anchor) and the emissive brightened to keep noon cotton-white. Third frame judged by eye: two bright towers sitting on the peak line with shaded undersides — the read the toast promises.

**Verification:** `node --check` on every touched file; fresh-session probe: summer afternoon master 0.83 with witness and card, winter gate decayed 0.83→0.24 and falling, screenshots judged by eye across three iterations; 0 console errors.

~~**Open (non-critical):** the masses hug the peak line closely — from some headings a tower sits *on* a summit rather than behind it.~~ Fixed 2026-12-06: masses moved to r 900-1180 (wrap 1400), among the far ring's summits; horizon frame judged by eye.

## 2026-12-06 (mobile photo pass: the shutter the phone never had)

**Fixed — a real mobile gap:** photo mode was keyboard-only end to end. Touch could enter it (`#t-photo` → P) but nothing on a phone could capture (F), cycle poses (1/2/3), cycle filters (U), or exit (P/Esc) — a phone player could frame a shot and never take it. Now, on touch only, photo mode swaps the steering bar (dead weight over a still scene) for a shutter cluster: a 76 px shutter bottom-centre, and a right-hand column — ♞ pose cycle (heads high → grazing → to the camera → none), ❖ filter cycle, ✕ exit — same `.tbtn` look, same z, same dim-with-dialog rule, 52 px variant in the small-screen media query. The photo hint text branches for touch ("◯ shutter · ♞ pose · ❖ filter · ✕ to exit") and the thumbs-hint line gains the photo row.

**The bug the screenshot caught:** the first portrait probe showed the cluster's classes toggling correctly with no buttons on screen — `#photo-touch` sat inside `#hud`, and photo mode fades `#hud` to opacity 0 to frame the world; a parent's opacity cannot be overridden by children, so the whole cluster faded with it. The cluster is now re-parented to `<body>` at touch-init (desktop never sees it: the swap and the re-parent are both isTouch-gated). Verified: phone portrait 390×844 shows shutter + column clear of the hint text; shutter tap moved the gallery 0→1; filter tap changed the hint; exit restored the steering bar; desktop 1280×720 keeps the cluster hidden in and out of photo mode with the parent untouched.

**Verification:** `node --check` on every touched file; fresh-session probes at 390×844 (?touch=1) and 1280×720 (no touch) with the photo-mode screenshot judged by eye and button rects measured; 0 console errors in every run.

~~**Open (non-critical):** the ♞ glyph renders as a solid silhouette in some phone fonts — readable as a chess knight, but if it ever reads as a blob the fix is a label like the E/W buttons carry, not a new icon~~ **Resolved:** the fix landed the same way the note proposed — the pose/filter/thirds buttons carry the words POSE / FILTER / THIRDS now (mobile-readability pass); the glyph survives only in a CSS comment. Photo-mode drag-to-look on touch was already there and is untouched.

## 2026-12-06 (crepuscular pass: golden shafts through a cloud gap)

**Added:** crepuscular rays. `class Crepuscular` (fx.js): six additive quads on a slow "gap cycle" (open ~45 s, closed 260-500 s), gated to clear weather and a golden-hour sun elevation (0.1-0.52, i.e. morning/afternoon low sun, never title). Each quad is a cylindrical billboard aligned to the sun vector — long axis toward the sun, face turned to the camera around that axis — so the fan reads as one bundle from wherever the rider stands; a canvas shaft texture fades both ends to nothing, so no hard cut where a shaft meets terrain or sky. Witness over 0.5 unlocks achievement 174 "Shafts of the Gap". Hooks `crepuscular()` / `forceRays()`. Six transparent quads, four matrix builds per frame — phone-safe. Distinct from the existing `LightShafts` (`shaftwood`): those are the fixed grove's canopy shafts at one spot; these are open-valley convergence on the sun, on a gap cycle, in the golden-hour windows — two different phenomena, not a second copy.

**Three probe rounds to get the read right, and the middle one was a real bug:** the fan centre was based on `terrainHeight` 190 m ahead, which climbs the ridge — the whole fan projected at screen y≈15, over the top of frame, leaving only its faded tail as faint smudges over the mountains (projected the six centres through the camera to see it: y 13-16). Anchoring the fan to the *rider's* ground (+55) put the bodies in frame; opacity 0.34→0.6 and a warmer gold (0xffc478) gave the shafts presence against the hazy sky. Final frame judged by eye: shafts converge from above the frame and fan down across the peak line — the iconic read.

**Gates verified both directions:** rain at the golden hour decays op 0.83→0.17; at noon `forceRays()` is refused by the elevation gate (op stays ≤0.04); the cycle closes on its own after the hold.

**Verification:** `node --check` on every touched file; fresh-session probes at golden hour (screenshot judged), rain gate, noon gate, plus an in-page projection debug of the six shaft centres; 0 console errors in every run.

**Open (non-critical):** against the brightest part of a hazy sky the shafts read pale rather than gold — true to morning haze, and the convergence plus the toast carry the discovery; if they ever need more punch the move is a slightly warmer sky at golden hour, not brighter quads.

## 2026-12-06 (alpenglow pass: the snowlines catch the last light)

**Added:** alpenglow. The peak ring already got a generic dusk haze (everything lerped toward orange near the horizon), but real alpenglow is the opposite shape: a narrow window when the sun is just below the valley's horizon, snow caps only, rose not orange, glowing while the valley floor sits in shadow. Now in the per-frame peak-tint block (main.js): a sine-bell window at 0.18-0.26 and 0.74-0.82, gated on clear weather, eased in/out (`alpOp`, ~1 s time constant); the snow materials lerp toward rose (0.72/0.82 strength, rock untouched so it stays cold) and carry a faint emissive rose glow (`ag = alpOp * 0.42`, set every frame so it dies to black with the window). Witness over 0.45 fires achievement 173 "Alpenglow" + a priority toast, gated off the title screen. New hook `alpenglow()`. No new geometry, no new draw calls — four colour writes per frame.

**Window placement took two probe rounds.** The first window (0.19-0.265 / 0.735-0.81) peaked where the valley sky is still bright peach, so the rose caps read as uniform pink cones against a pink sky — the phenomenon's whole drama is the *contrast* with a shadowed valley. Shifting both windows ~0.015 earlier puts the peak in deeper twilight: the dusk frame now shows rose caps floating over a dark valley under a grey sky, which is the shot the toast describes. Judged by eye at both windows (dawn 0.22 → alp 0.97, dusk 0.78 → alp 1.0) plus a noon control (alp 0, grey-blue peaks with white caps) and a rain gate (same dawn time under rain → alp decays to 0).

**Probe-note:** the dawn window also crosses the morning-star and (at night-adjacent times) other witness windows, so several achievement cards queue behind the alpenglow toast in one dawn pass — expected queueing, not a clobber; each card matches its own unlock.

**Verification:** `node --check` on every touched file; fresh-session probes at four states (dawn peak, noon control, dusk peak, rain gate) with screenshots judged by eye; achievement 173 unlock + card + toast observed; 0 console errors in every run.

**Open (non-critical):** at the dawn peak the valley is dim but not truly dark — the game's dawn ramp brightens early, so the "valley waits in shadow" half of the phenomenon reads weaker than the dusk half; if it ever needs more drama the move is a darker dawn ramp, not a stronger glow.

## 2026-12-06 (nacreous pass: mother-of-pearl over the winter ridge, plus two fairness fixes)

**Added:** nacreous clouds. `class Nacreous` (fx.js): three thin additive ribbons on the north arc above the peak ring (y 150-196 — low enough to sit just above the peak line in the follow camera; band centres project to 41-59% x / 21-26% y), a canvas-gradient pastel texture (rose → green → blue → lilac) with soft vertical edges, colour drifting slowly along the band, yawed to face the rider. Gate: clear winter twilight only (time 0.20-0.30 or 0.74-0.80); op over 0.35 witnesses achievement 172 "Mother-of-Pearl". New hook `nacreous()`. Three transparent planes — negligible frame cost on phones.

**Fixed mid-batch, two fairness items:**
1. **Fireflies flew over winter snow.** `Fireflies.update` gated on night alone, so a clear winter dusk put green dots over the meadow. Both insect systems (`Fireflies`, `LanternSwarm`) now take an eased `seasonAllow` gate (spring + summer, the pattern petals and leafFall already use). Verified both directions: the winter dusk frame shows ribbons and no dots; the summer night still shows them.
2. **The quality ratchet had no way back** (old open item: a one-off stall left a phone at ratio 1 for the whole session). After a drop, if the frame holds ≥55 fps for 30 s the pixels are lent back — once; after a restore the drop window turns strict (30 fps / 6 s) so a truly slow device settles low for good instead of ping-ponging detail. Traced through the new `qstate()` hook: drop → restore → strict → second drop stays dropped.

**Verification:** `node --check` on every touched file; fresh-session probe: winter twilight ribbons at op 0.97 with witness and achievement, summer decay to 0.05, both screenshots judged by eye; the quality cycle traced end to end; 0 console errors in every run.

**Open (non-critical):** the ribbons are subtle against a bright peach twilight — true to the phenomenon and the toast carries the discovery, but if they ever read as nothing the move is a deeper-twilight window (0.77-0.81), not brighter bands; and the dawn window (0.20-0.30) has never been photographed, only reasoned from the dusk side.

## 2026-12-06 (dawn cart pass: east-trail traffic, and a scan-order bug that stole greetings)

**Added:** the market cart — a second Wagon on the east trail (ROAD_PATHS[1]) riding first light (time 0.20-0.30; the Wagon's dusk window is now a constructor parameter, so both carts share one class and one update path). Meet it within 7 m and the prompt offers "wish the market cart well"; the hat-tip, achievement 171 "The Early Cart" and the driver's line follow the dusk carter's pattern, and the spent-nod prompt closes the meeting. New hook `dawnwagon()`.

**The bug the probe caught, and it was real:** the ubiquitous "plant a sapling" offer — commented "the last offer of all" — sat *above* the wagon blocks in the interact scan, so standing stopped beside the dusk wagon, a snowman, or the new cart showed the sapling prompt instead of the greeting. The probe could not get a dawkart target at eight offsets around the cart before seeing the ordering. The sapling block now sits last, below every other offer, as its comment always claimed; verified both directions (the cart greets at 4 m; open earth still offers the sapling).

**Mobile (320×568):** the free-roam banner now stacks *above* the toast in the ≤380 px portrait block (chips → 4 px → banner → 6 px → toast), closing the old "two-line toast within 2 px of the banner" gap and making a long-toast overlap impossible in that column; measured rects: chips 108-146, banner 150-172, three-line toast 178-221.

**Verification:** `node --check` on every touched file; fresh-session probe: cart visible and moving on the east trail at t 0.24, target, prompt, greet, achievement and spent-nod prompt all read; open-earth sapling offer intact after the reorder; 320×568 rects measured; greeting screenshot judged by eye (lantern point and driver silhouette in the pre-sunrise dim, prompt and speedo clear of each other); 0 console errors in every run.

**Open (non-critical):** both carts share the Wagon's single 140 s pass, so each is one crossing per window with no respawn mid-window (the meeting-not-service design the dusk wagon already had); and at 320 px the achievement panel is a top-centre overlay that briefly covers the toast column while it shows — true at every width, just tighter on the small strip.

## 2026-12-06 (postcard pass: the valley keeps a diary)

**Added:** one postcard a day, filed by the dusk itself. When the day crosses into golden hour (time 0.68-0.76, the band `timeWord` calls dusk) the view you were riding through is captured quietly — no flash, no chime, no photo mode — and stamped "Day N · <place> · <season> · dusk" into the existing gallery, with achievement 170 "A Postcard a Day" on the first. It reuses `capturePhoto` behind an `auto` flag plus a caption override: there is still exactly one capture path in the engine, and the manual photo-mode flow (flash, chime, "press Y" toast) is untouched. The gallery's eight-card quota and oldest-first eviction carry over unchanged, so the diary runs eight days deep by design.

**Verified:** fresh-session probe (after last pass's lesson about stale probe browsers): day-1 dusk files card one and the achievement; re-entering the window the same day does not duplicate; a day-wrap then dusk files day two; the mobile 390×844 `?touch=1` pass opens the gallery off the t-gallery button and stacks two cards cleanly under "THE VALLEY, REMEMBERED" with legible captions; 0 console errors in every run.

**Fixed mid-batch:** the first window (0.76-0.86) stamped its cards "night" — `timeWord` only calls 0.62-0.78 dusk, and the card fires on the window's first frame. The window moved to 0.68-0.76 so every postcard is stamped dusk, in the warm light rather than the blue hour.

**Open (non-critical):** the card captures whatever light is on screen when the window opens — real play crosses it continuously, so the light is genuine golden hour, but a probe that jumps the clock catches a still-easing sky (the daylight-lit "dusk" cards in this pass's screenshots are that artifact, not a bug); and the diary is eight cards deep because the storage quota is eight — a "keep the newer of auto vs manual" ring is the move if the diary ever wants to run longer.

## 2026-12-06 (calf-growth pass: the herd ages with the player, and grows a winter coat)

**The world wanted:** two old open items on the same animals — "the bison have no shaggier winter silhouette and the calf never grows up." The south meadow herd was five fixed-scale bodies with one permanent small one.

**Added:** the calf now grows with the days on the road, on the same `rideDays` clock the saplings and the season turn ride: ten days and it stands herd-size (scale 0.6 → 1.0, derived from the saved day counter, so a returning player's calf is already grown). A week-of-miles toast at day 5; achievement 169 "Tall in the Grass" and the full-grown toast at day 11. And the whole herd grows a shag — two dark boxes per bison (mantle + skirt) that fill out over the body as winter eases in and drain back out on the thaw; the winter silhouette reads visibly bulkier and darker in the close-up while the summer one stays lean. New hook `calf()` reports {s, growth, shag, stage, x, z} for probes.

**The bug the verification caught, honestly:** the first close-up pass came back with the "winter" screenshot showing a green summer meadow and the "summer" one showing snow, and the achievement counter reading 5/169 then 4/169 with no reload between — impossible on one tab. The suspicion was a real season-visual bug (a saved-winter boot not applying). A clean fresh-browser reproduction killed it: a live summer→winter switch snows in ~4 s and a reload with saved winter boots snowy; both correct. The contradiction was the probe browser itself — one session reused across six navigations with mid-session localStorage edits was serving stale composite frames to `page.screenshot`. Lesson logged: judge season visuals in a fresh session, and read a count that moves backwards as a probe artifact, not a game bug.

**The toast-ordering fix, mid-batch:** the day turns at midnight — the same moment the night-sky witnesses fire — so the calf's milestone toast was being clobbered by the noctilucent-cloud toast (then the moon halo) before it was ever seen. The milestone toast now waits for the toast line to go quiet (`toastEl.style.opacity !== '1'`, retrying every 1.5 s up to 30 s) and then shows at priority. Traced end-to-end: moon halo → calf news in full → shooting star, in order.

**Verification:** `node --check` on the three touched files; hooks read day 1 → s 0.6 / stage 0, day 5 → 0.76 / stage 1, day 11 → 1.0 / stage 2 with the achievement unlocked; forced day-wraps drive both milestone toasts; the winter shag eases 0 → 0.98 and back to 0.01 on the thaw; winter and summer close-ups judged by eye; console 0 errors in every run. No DOM or HUD change, so touch play is untouched by construction.

**Open (non-critical):** the calf's growth is uniform scale — a real calf would also grow out of its proportions, and the shag is two boxes rather than fur; both read fine at herd distance and are the cheap version on purpose. The milestone toast waits on the toast line, so in a pathological chain of witnesses the calf news can land up to 30 s late (capped, never lost).

## 2026-12-06 (play-and-scan pass: played like a player, three real bugs fixed)

**The play:** title → Chapter I start-to-finish on real input (intro dialogue → goto marker → three lanterns → return to the marker → outro → Chapter II), ~60 s of free roam on real keys, every panel (J M T Y P) opened and closed on Escape, K's day-gate toast, night stargaze (constellation figures, moon halo, the noctilucent-cloud toast), winter + the snowman prompt, reload → Continue Ride, every settings option, three landmarks, and a full 390×844 `?touch=1` mobile pass. Console stayed clean throughout — the only standing warning is the vendored three.js UMD deprecation notice.

**Fixed, three:** (1) the desktop stamina bar sat *across* the speedo — the speedo grew its horse-name row (now ~75px tall) while `#stamina-wrap` stayed pinned at `bottom:74px`, and the wanted stars at `bottom:96px` landed on the new speedo top too; the column re-stacks at 99/125 with measured 6px and 4px gaps (rects 599–621 vs 627–702 at 1280×720). (2) **Continue Ride resumed with the stamina bar hidden for the whole session**: the handler called `refreshStaminaVis()` *before* setting `state.mode`, so the bar's title-screen rule hid it and nothing re-showed it — the call now runs after the mode is set in both the freeroam and story branches. (3) the world map stayed open *over* photo mode (tap map, then photo, on touch: the map panel and the photo hint share the screen); `setPhotoMode(true)` now closes the map — a map over the view you are framing is never right.

**Verified good, not just assumed:** Continue Ride restores mode and position from the 5 s freeroam autosave; landmark discovery fires banner + chime and persists (`longRideHome.discovered` survives reload — which is also why re-visiting a discovered landmark correctly shows *no* banner); the map's fast-travel hint is truthful (click a discovered landmark → teleport + chime + map closes); all four time-of-day options plus auto apply and `dayNight.sunY` follows; rain and snow apply; the fog option behaves as its comment claims (an event, not a type — it clears standing weather and resets the select to `none`); seasons change the world (winter and summer frames differ everywhere); mobile: all 13 touch buttons tapped with zero HUD rect overlaps and zero clipped text at 390×844.

**Open (non-critical):** (a) from the rope-footbridge road a cluster of tilted dark slabs and two grey posts reads as floating — resolved the pass after: from the south ridge the cluster is the Standing Stones' ring seen base-first over the ridge line, and the on-site visit had shown every stone grounded at its own terrain height; it is occlusion, not floating geometry, so no mesh was moved; (b) ~~one unreproduced green glow in a Chapter I outro frame, still unexplained~~ explained 2026-12-06: the green flash at its once-per-day sunset crossing — a one-to-two second window nobody reproduced by waiting; caught on purpose at op 0.66 / sunY -0.004 (see the 2026-12-06 first-snow section); (c) the daytime white soft orbs are pollen motes by design — confirmed there is no duplicate firefly system to remove; (d) a season probe that samples `terrain.material.color` is blind (the tint lives in vertex colors) — use screenshots for season checks.

## 2026-12-06 (hoofbeat pass: the ride was silent)

**The gap:** `GameAudio.hoof(gallop)` has existed since early on — a filtered noise burst per stride — and the only caller in the whole game was the wolf's lunge ("a scrabble of paws stands in for the lunge sound"). The player's horse never made a sound moving: the most central interaction in the game, riding, was mute on the ground while the valley sang around it (frogs, roosters, thunder, splash all present).

**Added:** a hoofbeat scheduler beside the track-stamp block. Beats fire only while the horse actually travels (`|speed| > 0.5`, not in wolf mode or photo mode), with cadence following gait — 0.62 s walk, 0.42 s canter, 0.26 s gallop — and the ground answering by surface: `nearRoad()` projects the rider onto the shared `ROAD_PATHS` segments (the same table the ribbon and the dusk wagon use) for a hard 620 Hz click off the road, a muffled 240 Hz hush over snow (weather snow *or* winter season), a 350–500 Hz meadow thud otherwise. `hoof()` gained an optional second parameter for the surface; the single-timbre design is unchanged, so there is still exactly one hoof sound in the engine. Hook `hoof()` reports {beats, surf, gallop} for probes.

**Verification:** headless at 390×844 `?touch=1` (mobile viewport, touch boot path): ride on the south road → beats accumulate with surf `road`; ride off it → `grass`; flip weather to snow → `snow`; audio context live and enabled after the freeroam click; zero console errors. Cadence counted out of the beat counter matches the gait intervals (4 beats in a 2.2 s walk).

**Open (non-critical):** hoofbeats are one mono source at the rider, so they do not attenuate with distance — fine alone, but if a second rider ever joins the valley the beats will need a distance gain. The ford already has its own splash layer (`audio.splash` on water entry), which deliberately sits under the hoofbeat rather than replacing it.

## 2026-12-06 (watch-eyes pass: the valley looks back, plus a tick in the hand)

**Added:** watch eyes at the wolfwood edge. The valley had phenomena and traffic but nothing that *noticed* the rider. Three pairs of eyes now wait at the wolfwood (-152,38), (-196,84), (-170,96): after dark (night factor > 0.5) and at a distance (12–50 m) a pair of soft amber lamps fades in above the grass, blinks on its own clock every 2.5–7 s, and turns to face the rider from any approach angle. Come within twelve metres and they shy away — fade, gone, and the trees keep whatever was watching; ride back out past thirty and they may return. The first sighting marks the rider: achievement 168, "The Valley Looks Back", with one line of toast. Hook `eyes()` reports per-spot {on, gone, op, d} for probes.

**The square-sprite bug, caught by eye:** the first frame showed the pair as two hard additive *squares* — a SpriteMaterial without an alpha map is a quad, and additive quads read as pixels. Both eye materials now carry `makeShadowTexture()`, the same soft radial the fireflies use; the rerun frame shows a gentle glow pair against the dark trees, which is the whole mood of the vignette.

**Also, mobile:** a small haptic tick where the toast is the only feedback — `navigator.vibrate(12)` on achievement unlock and `vibrate(8)` when an interaction actually fires (guarded, so desktop and unsupported browsers ignore it). No DOM, no layout, no tap-size change.

**Considered and declined, honestly:** a firefly synchrony wave (the Great Smoky Mountains phenomenon) — but `Fireflies.update` already carries a travelling pulse wave, and its comment records that the author *deliberately* kept the bugs blinking on their own clocks ("the meadows breathe in light instead of blinking in unison like one big lamp"). Adding unison would fight a recorded design decision, so the synchrony idea dies here.

**Verification:** `node --check` on fx.js/main.js/story.js; headless at time 0.85 in the wolfwood: three pairs on at 23/43/37 m (op 0.84), approach to 2 m → first pair gone and faded, toast + achievement 168 fired; screenshot judged by eye for the square-sprite fix; haptics are code-present only (headless Chrome has no motor).

## 2026-12-06 (dusk wagon pass: the valley's last traffic)

**Added:** the dusk wagon. The world had phenomena everywhere and traffic nowhere — every creature and sky event was static or wildlife, and the roads only ever carried the rider. Now, in the dusk window (day time 0.66–0.88), a farm wagon makes one slow pass along the old south road: bed loaded with sacks and a crate, stake sides, iron wheels turning at walking pace, a horse swinging four legs hinged at the hip, and a lantern on the tail stake with a real point light so the road reads in the failing light. A driver sits on the front bench; ride within seven metres and the prompt offers a nod — the carter tips his hat (a one-shot animation on the hat bone) and trades a line of road news. Achievement 167, "The Carter's Nod"; hook `wagon()` ({t, vis, x, z, force}) for probes.

**No second copy of the road:** the waypoint table lived as a local const inside `buildRoads`; it is now a module-level `ROAD_PATHS` with the densify step lifted into `densifyPath(path)`, so the ribbon and the wagon ride the same numbers. If the road ever moves, the wagon follows for free.

**The bug verification caught, honestly:** the first headless run showed the wagon frozen at the path start with `vis:false` at dusk. The update call sat beside `kingfisher.update(dt, active(), t)` and copied its third argument — but that `t` is the animation clock (`performance.now() * 0.002`), not day time, so the dusk window never opened and the wagon silently did nothing. It now passes `dayNight.time` explicitly. A second trap on the way: every playwright run-code gets a fresh page, so probes that skip the cache-disabled `goto` keep testing a stale main.js — the "hook missing force" errors were the browser's cache, not the code.

**Verification:** `node --check` on all four touched files; headless: set time 0.75, wagon visible and moving along the path, prompt "Press E to nod to the carter" beside it, E fires the hat-tip + toast + achievement, hook reads the pass progressing; screenshot judged by eye — lantern glow reads against the dusk, driver and load silhouetted, wagon on the ribbon, roads still drawn after the refactor. Mobile: no DOM or HUD change; the carter prompt goes through the tap-wording rewrite automatically.

**Open (non-critical):** the wagon is one pass per dusk with no respawn mid-window, so a player who misses it rides on without it until the next evening — deliberate (it is a meeting, not a service), but a second wagon on the east trail at dawn is the obvious next breath if the valley ever wants more traffic.

## 2026-12-06 (tap wording pass: phones no longer get told to press a key)

**The gap, from the list above:** every interaction prompt said "Press E" on phones, where the verb is a tap. The act button is literally labelled **E**, so the wording was never wrong about *which* control — but "press" describes a keyboard nobody is holding. The prompt chain now ends with one post-assignment: if `body.touch`, `Press E` becomes `Tap E` — same length, so no layout reflow at 390×844 or at the 320×568 strip where the prompt parks bottom-left. The two timed sub-prompts (the fishing "NOW!" line and the horseshoe ringer line) get the same swap at their single assignment each. Secondary key mentions (`· Z — skip a stone`, `· X — throw a stick`) are left alone on purpose: X has a touch button, Z and F do not, and renaming half the hints without adding buttons would be worse than leaving them.

**Verification:** 390×844 `?touch=1` reads "Tap E to plant a sapling here · it grows while you ride" beside the sapling spot; 1280×720 desktop still reads "Press E …" unchanged; `node --check` clean; console clean. First verification run read the stale string and was a cache race, not the code — rerun with the served file confirmed carrying the change passed. Deploy to Pages was attempted this tick and is blocked on a fresh `wrangler login` (the OAuth session expired; the DNS-scoped token in milestg/.env is not accepted for Pages) — the commit is pushed and the 35-minute loop deploys once auth is restored.

## 2026-12-06 (green flash pass: the emerald point after sunset)

**Added:** the green flash. `class GreenFlash` (fx.js): when the sun crosses zero downward — setting only, a rising sun gets no flash — one emerald point hangs for ~2.7 s at the sun's azimuth: sharp 0.35 s rise, 1.35 s hold, 1 s fall. A single named plane with an elliptical canvas gradient (white-hot core over an emerald smear), additive, fog-free. Placement is measured, not guessed: terrainHeight is marched outward 50 m at a time toward the sun, the steepest sightline taken, and the point stood just above it — the base lift clears the treeline and the rider's own silhouette, and the cap keeps a deep hollow honest, because where the sunset is truly behind the hill the flash stays hidden with it. `DayNight` now exposes `sunY` per frame. The witness needs both a 30-degree cone on the sun's azimuth *and* the point actually in view — an occlusion raycast every 6 frames that ignores hidden pools, faded meshes and anything under half opacity: from a village street the flash really can sit behind a roof, and a toast claiming the sight would be a lie. The announcement toast fires *after* the flash ends, so the toast never covers the moment it announces. Achievement 166, "The Green Flash"; hooks `greenflash()` ({op, t}) and `forceFlash()`.

**The debugging trail, honestly:** the first four screenshots showed nothing, and each suspicion was wrong in turn — terrain occlusion (no: terrain hidden, still empty), a dead canvas gradient (no: pixel-sampled, white core a=242), a depth failure against the sky dome (no: the 1400 m dome sits behind the 853 m point). What the pixel crops finally showed: the probe camera faced the village, and the "empty sky" pixel I kept sampling was a house's roof cone at 44 m with the witness toast hovering over the horizon band. The openness raycast lied twice as well: `Raycaster.set()` leaves `raycaster.camera` null and Sprite.raycast throws on it (fixed with `setFromCamera`), and the raycaster walks straight through hidden pools and opacity-0 fades (filtered). Placement then iterated on screenshots: lift 14 hid behind mid-distance cones, 45 touched the rider's hat, 90 floats the point in a clean gap of dusk sky — judged by eye, like every placement in this log.

**Verification:** real crossing, no force: arms on the downward zero-crossing, envelope rise–hold–fall over 2.7 s in a 37-sample trace, clean end; noon gate: a forced flash at t=0.5 stays dark (op 0, invisible); witness fires from an open hilltop with achievement 166 and no toast during the flash; screenshot judged by eye — emerald point in the dusk sky above the ridge line; fresh-load console 0 errors; touch play untouched (no DOM or HUD edits this tick).

**Open (non-critical):** the flash stands at a fixed 850 m with the lift march, so on a knife-edge ridge the point can sit a degree or two above the true horizon rather than on it — the smear reaches down toward it, and pushing the base lift higher starts to read as a star instead of a flash; and the witness raycast walks the whole scene every 6 frames during the 2.7 s window — cheap in practice because the window is rare, but a cached terrain-only list is the move if it ever shows up in a profile.

## 2026-12-06 (narrow-phone HUD pass: the 568px layout)

**The audit, not the guesswork:** a pairwise rect-overlap audit (>2px on both axes) over all 13 touch buttons plus #prompt, #stamina-wrap, #speedo, #wanted, #minimap, #controls-hint, #toast, #freeroam, run at 320×568 and 360×740 with the game's longest prompt string force-injected (the camp line with the cook-a-fish tail, 78 chars). Button-to-button was already clean at both sizes — the ≤700px thumb cluster spaces itself correctly. What was *not* clean, all pre-existing: at 568px tall the ≤700px stack collides (prompt top 219 landed inside the 52vh snowball/stargaze row, 44px at 320; the stamina bar at top 292 sat on the 40vh action row, 57×22), the key legend sat under the steering cluster, and — found only because the speedo was added to the checklist — the 75px-tall speedo reached up into the 14vh steering row (t-ride 64×7, t-slow 15×7).

**Why px tops can't win:** every button row is vh-anchored (14/26/40/52vh), so a fixed-px prompt top lands in a different row at every height — the first attempt (top 260px) collided at both sizes. Measured, the rows leave no free band ≥30px between them at 568px (52↔40 gap 4.2px, 40↔26 15.5px, 26↔14 4.2px); the only real room is the strip under the steering row, 79.5px tall at 568.

**The fix** is a new `@media (max-width: 380px) and (orientation: portrait)` block: the legend hides (every button carries its own glyph or letter); the prompt parks bottom-left in that strip (bottom 38px, 10px type, 66vw, line-height 1.25 — even the 78-char camp prompt stays two lines, 8px clear of the steering row and 7px above the stamina bar); stamina parks bottom-centre; and the speedo shrinks to ~52px (10px type, 15px big number, 4px padding) so it clears the steering row. The horse name's inline `font-size:13px` moved to a CSS rule (`#horse-name-hud`) so the query can shrink it — verified still 13px on desktop and at 390×844.

**Verification:** audit clean at 320×568 and 360×740 (19 visible elements each, zero overlaps, zero offscreen, worst-case prompt measured 211×33 and 238×33); regression pass: 390×844 touch clean (20 elements) and desktop 1280×800 boots with the name at 13px; screenshots at both small sizes judged by eye — prompt legible bottom-left and clear of the thumb cluster, toast/banner stack clear of the 52vh row, compact speedo tucked under the ▲ button; console 0 errors. Layout-only tick: no JS touched, no new systems.

**Open (non-critical):** ~~prompts still say "Press E" on phones where interaction is a tap — a touch-aware reword (name the action button or a glyph instead of the key) is the next mobile pass~~ (closed 2026-12-06, wolf-sheet pass: touch post-processor swaps Press→Tap, drops clauses naming keyless keys, and the menu sheet now carries the wolf trio — see the top section); and ~~at 568px a two-line toast can come within 2px of the free-roam banner~~ (closed 2026-12-06, dawn cart pass: banner stacks above the toast in the ≤380px portrait block, measured gaps 4/6px).

## 2026-12-06 (sun-shower bow pass: rain and sun in the same frame)

**Added:** the bow inside the shower. The rainbow system had one trigger — rain that clears — so a rainbow could never share a frame with its own rain. Now, while a passing shower is within 160 m of the rider with the sun still up (`lastDayLight > 0.3`), the bow rises inside the falling streaks: sun standing, rain falling, sky bending between them. It is the existing Rainbow rig re-triggered, not a copy — same torus bands, same camera-standing placement, same double-bow roll (the screenshot caught the double and earned "The Second Bow" too). Latched per cell (`rbCell`): fires once per shower, fades when the cell passes on or dies, and the afterglow/moonbow paths are untouched — the shower never sets `wasRaining`, so the two triggers cannot collide. Achievement 165, "A Bow in the Shower"; no new hook (the existing `rainbow` hook carries alpha).

**Verification:** noon sun + forced cell: bow alpha 0.62 while the cell was within 150 m, witness toast + achievement fire, screenshot judged by eye — double bow arcing over the village with shower streaks falling inside it, no fight with terrain; console 0 errors; touch play untouched.

**Open (non-critical):** the bow stands where the camera looks, so a player who turns away mid-shower sees it rise behind them — the rig already stands bows in view for the afterglow, and this inherits that behavior; ~~the "Second Bow" text still says "after a rain"~~ (closed same tick: the achievement desc now covers both contexts; the in-frame toast was already context-neutral).

## 2026-12-06 (aurora water pass: the river carries the sky)

**Added:** aurora water. `class AuroraWater` (fx.js): when the aurora is out at night and the rider is within 30 m of the river centerline, twenty-four soft additive green patches lie on the water along the centerline, each shimmering on its own phase — the river answers the sky ribbon for ribbon. Hidden the moment the rider leaves the water or the aurora drops, so no green ever floats over dry grass. 24 instanced quads, one draw call: negligible; touch play untouched. Achievement 164, "The River Keeps the Sky"; new hook `__game.aurorawater()`.

**Not a duplicate, but adjacent — and the screenshot proved it:** the first river frame also carried the "Blue Fire in the Water" toast — that is the pre-existing RiverGlow system, wake-following blue bioluminescence stirred by the rider. Different trigger (stirring vs the aurora's presence), different color, different geometry; the two coexist in one frame without reading as one system.

**Mid-batch catches:** first cut drew the patches as hard-edged quads — floating glass panels on the water, the virga lesson repeating itself; a radial alphaMap canvas fixed it (soft patches, not plates). The first probe also teleported to the wrong water: it used the rider's village-side z and the camera ended up facing the wrong bank; the river centerline is analytic (`riverCenterX(z) = -10 + sin(z·0.01)·30`), so probes can now place the rider on any river bend deliberately.

**Verification:** night + clear at the river ramp op to 0.23, witness toast and achievement 164 fire; screenshot judged by eye — soft green shimmer on dark water, no hard edges, no float over grass; console 0 errors.

**Open (non-critical):** the patches hold the centerline with no lateral drift — if the water ever wants more life, a slow per-strip sine offset in x is the move; and the shimmer is river-only for now (lakes and the spring pool carry no aurora answer), deliberate until a second water body proves it reads there too.

## 2026-12-06 (wet ground + living spring + adaptive detail pass)

**The passing shower now wets the ground** — the open item the shower pass owed. `Puddles.update` takes an `extraWet` input, and the driver feeds it `showerCell.active && dist < 90`: puddles grow under and around the cell's path while it is overhead, then dry on the usual 45 s taper once it moves on, without the global rain state ever learning about it. Verified: `puddle()` hook reads 0.34 while a forced cell was within 85 m, from a dry start under clear sky.

**The hot spring breathes on its surface.** Five additive teal rings (old open item: "the spring still has no surface ripples") expand across the pool on staggered steam-driven cycles — scale 0.3→3.0 with a (1-t) fade, re-seeded at a random spot after each ring dies, so the water reads alive instead of a painted disc. Verified by screenshot at the pool: rings visible on the surface in daylight, and they will carry further at night over the emissive water.

**Adaptive detail for weak GPUs.** The frame loop keeps an fps EMA; below 38 fps for four sustained seconds the renderer drops its pixel ratio to 1 once, with a toast ("Thin pixels, whole world…"). Fill rate is the biggest cost on phones and the world stays whole — no system is hidden, the pixels just thin. One-way ratchet by design (no oscillation), and the auto path shares its body with the `dropQuality()` hook. Headless Chrome runs at dpr 1, so the drop could only be verified by direct call (clean, no errors, ratio 1); the real drop happens on dpr-2/3 phones, which is where the frame cost lives. New hooks: `quality()`, `dropQuality()`, `puddle()`.

**Verification:** `node --check` clean; headless probe: quality path clean, wet ground ramps under the passing cell, spring screenshot judged by eye; console 0 errors. Touch play untouched.

**Open (non-critical):** daylight ripples are subtle (they shine at night — if they ever need more presence, the move is a second offset ring set, not brighter rings); ~~the quality step has no auto-recovery (a ratchet), so a one-off stall can leave a phone at ratio 1 for the session — acceptable, and recoverable by reload~~ (closed 2026-12-06, nacreous pass: one 30 s high-frame restore, then a strict re-drop window so slow devices settle low for good).

## 2026-12-06 (passing shower pass: rain in the next field)

**Added:** the passing shower. `class ShowerCell` (fx.js): the other kind of rain. The storm family is one global front; this is a single small cloud — four squashed spheres at y 95 — that spawns 750-1000 m off in fair weather (never winter, never mid-storm), sweeps across the valley at a walking 9 m/s for ~150 s, and drenches exactly the hundred metres it passes over. Under it: 140 instanced vertical streaks (0.35 x 5 m, billboarded yaw) plus six 10 x 95 m veils at 0.3 opacity — virga's clustered-curtain trick — so the curtain reads from a saddle-length off, not only up close. Dry here, raining there, then blue sky behind it. Witness is *being in it* (cell within 55 m while op > 0.25), so the achievement, 163 "The Passing Shower", fires when the rider is inside the column, not on spawn; new hooks `__game.shower()` ({op, d, x, z}) and `__game.forceShower()` for probes. 140 streaks + 6 veils + 4 spheres of matrix work per frame: negligible; touch play untouched.

**Mid-batch catches, all caught by looking at screenshots:** first cut aimed the cell with a 0.35 lateral lead — the path rotated ~19° and the column missed the rider by ~200 m, so the "passing shower" was a passing miss (poll: 603→206→256 m, never inside). Lead cut to 0.05. Second: the first rain render was 260 additive points — invisible against a bright summer field (2 px dots, no contrast); replaced with billboarded streaks. Third: even the streaks alone are ~10 px at 250 m — the veils exist because of that screenshot. And the probe kept photographing empty sky because it never turned toward the cell; the shower hook now carries x/z so probes can face it.

**Verification:** forced cell swept 620 m → inside at 51 m with the witness toast and achievement; far frame shows the dark base and the veil falling on the mountainside, inside frame shows cloud and curtain overhead; achievement 163; console 0 errors. Natural spawns use the same aim, so a real ride meets the same sweep.

**Open (non-critical):** at the far distance the veil reads as a soft gray curtain rather than crisp streaks — correct for rain 300 m off, but if it ever reads as "smoke", the move is narrower veils (6 m) at higher opacity, not more of them. ~~The cell does not wet the ground (no puddle response)~~ (closed 2026-12-06: `extraWet` wiring grows puddles under the cell's path).

## 2026-12-06 (moon halo pass: the silver hoop)

**Added:** the moon halo. `class MoonHalo` (fx.js): a thin silver ring (RingGeometry 138-152) around the full moon, facing the camera, with a slow shimmer and breath. Deliberately corona-scale, ~9 degrees of radius at the moon's distance — the removed SunHalo's open item was that a true 22-degree ring is bigger than a portrait phone at most heights, so this one fits the frame whole on a phone and reads instantly. Gate: deep night + clear air + no fogbank phase + `lit > 0.7`, where lit = (1+cos(lunarDay·2π))/2 — the moon's own phase term, so a crescent never wears the ring. Op over 0.3 unlocks achievement 162, "The Silver Hoop"; new hook `__game.moonhalo()`. One ring, no per-frame allocation; touch play untouched.

**Mid-batch catches:** the first stargaze screenshot looked like the ring was centred on the wrong object — a cream disc sat top-right, unhooped. Projection settled it: the ring and the moon mesh are concentric by construction (both read `dayNight.moon.position`); the cream disc was a rising floating lantern, a ground system passing through the sky view. Re-probed at t=0.8 (moon ~14° up, inside the normal frame): moon NDC (0, 0.82), hoop concentric around it, witness toast and achievement firing.

**Verification:** full moon ramps to 0.38 with toast; new moon (lunarDay 0.5) decays to 0.02 in 8 s; screenshots judged by eye at t=0.9 (hoop against the dark sky, clean circle) and t=0.8 (thinner contrast against dusk, still legible); console 0 errors.

**Open (non-critical):** against a bright dusk sky the hoop is subtle — it shines at deeper night, and the gate permits any full-moon night, so most players will meet it dark. No reddish inner rim like a true 22° halo: kept clean blue-white for phone legibility; if it ever reads too plain, a 1-px warm inner edge is the move.

## 2026-12-06 (sun pillar pass: the sun stands up)

**Added:** the sun pillar. `class SunPillar` (fx.js): with the sun just above the horizon in clear cold air, plate crystals mirror it into a vertical column — two additive gradient planes (32 m and 10 m wide, soft on every edge via a destination-in horizontal falloff, virga's lesson), yawed toward the sun but never pitched so the column stays plumb, base anchored below the horizon 550 m out, shimmer and a slow width wobble. Gate: `dayLight` in (0.04, 0.2) — the dawn/dusk band that never overlaps the sundogs' (0.22-0.55), plus clear air and no fogbank phase — so the sky-optics family now reads ring by day-mid, pillar by day-edge, moonbow and fogbow by fog, and the two never fire together. Op over 0.3 unlocks achievement 161, "The Sun Stands Up"; new hook `__game.sunpillar()`. Two planes, no per-frame allocation: nothing to worry about on weak GPUs; touch play untouched.

**Mid-batch catches:** the headless scan for the dawn band failed twice before it worked. First because `dayLight` is not an instance field — it lives inside the sample object main.js:5707 reads, so `dayNight.dayLight` is undefined; second because a 1/60-of-a-day scan steps *over* the narrow horizon band (the sun moves ~25 m of altitude per step against a 14 m band). The fix that ended it: the sun is analytic — sunY = sin((t-0.25)·2π), dayLight = clamp(sunY·2.2) — so the probe computes the time instead of scanning: t = 0.25 + asin(0.055)/2π ≈ 0.2588 for dayLight ≈ 0.12. And the first cut (900 m out, 24 m wide) was a faint smear against the bright peach dawn sky; at 550 m, 32 m wide, stronger alphas it reads as a column rising out of the horizon glow.

**Verification:** dawn t=0.2588 ramps to 0.66 within ~4 s with the witness toast; screenshot judged by eye — plumb warm column at the sun's azimuth, base hidden behind the ridge, soft edges, no fight with terrain or camera; noon decays to 0.01 in 9 s; achievement fires; console 0 errors.

**Open (non-critical):** the gate band occurs at both dawn and dusk and only the dawn cut was photographed; dusk should read better still (darker sky behind the column). The pillar is plumb by design and does not track the sun's altitude second by second — at the gate's upper edge (sun ~5° up) the brightest stop sits at ~3°, close enough that the mismatch is invisible in play.

## 2026-12-06 (duplicate removal + diamond dust pass)

**Removed: the winter halo (SunHalo), a duplicate.** The halo shipped earlier today turned out to re-invent the sundogs system that already lives in main.js as an IIFE (~line 2182): mock suns on a +-38 m offset plus a RingGeometry ring, gated on lastDayLight 0.22-0.55 + clear, with its own achievement. Two 22-degree-ring systems on the same gate meant two overlapping rings and two toasts for one phenomenon. `class SunHalo` deleted from fx.js, its const/update/witness/hook deleted from main.js, and its achievement entry in story.js replaced by the diamond entry below (count stays 160). **The lesson, recorded because it will bite again: the inventory grep must cover main.js's IIFE systems (sundogs, fogbow, nocticul, lenticular, glory, roll), not just fx.js classes and the `__game` hook line** — a feature that exists as a bare IIFE with no hook is invisible to a hook-line-only inventory.

**Added: diamond dust, star-sleet.** `class DiamondDust` (fx.js): 90 additive points with a 32 px radial-gradient canvas sprite, drifting down through the 36 m box around the rider (fall 0.25-0.75 m/s, slow lateral sway), each crystal flashing bright when its own sine phase passes 0.75 so the sleet glitters instead of raining as uniform dots. Ramps in only on winter + night + clear air (lerp dt*0.5), out otherwise; op over 0.3 unlocks achievement 160, "The Sky Falls Diamonds", with a witness toast; new hook `__game.diamond()`. Distinct from the existing FrostSparkle ('frostdiamonds'): that one is glitter ON the snow surface gated by snow mix, this one is crystals falling through the air gated by clear air — the sky answer and the ground answer, and the gates never overlap. Verified: winter night clear ramps to 0.42 within the first poll and decays to 0.02 in summer within 7 s; achievement fires; `typeof __game.halo === 'undefined'`; screenshot shows the glitter reading around the rider under the aurora; sundogs IIFE and driver untouched; console clean on the fixed load (the session's two ReferenceErrors are stale-buffer entries from the mid-batch broken story.js, before the comma fix).

**Open (non-critical):** the flash frequency (sin t*2.6 + per-crystal phase) reads as glitter in a still screenshot but is untested against a weak GPU at 90 points — if it ever flickers as noise, drop the count before the frequency; and like every gated phenomenon it needs a player who switches to a clear winter night to ever see it, which is the standing discovery problem, not a new one.

## 2026-12-06 (mammatus pass: the storm's underbelly)

**Added:** mammatus. The storm family had virga for dry air ahead of it and the shelf for the front, but nothing under the cloud base: `class Mammatus` (fx.js) hangs fourteen instanced squashed spheres in one connected west row under their own dark cap cylinder (BackSide, theta span matched to the pouch row), sagging slow on per-pouch sine phases and breathing a little, but never travelling — mammatus hang in the wave. Ramps in only while a storm is armed and rain is at intensity, on its own slower lerp (dt*0.18) so the pouches develop after the front arrives; fades out in clear air. Op over 0.3 unlocks achievement 160, "The Storm's Underbelly"; new hook `__game.mammatus()`. Fourteen spheres and one cylinder: no measurable frame cost, touch play untouched.

**Mid-batch catches:** first cut scattered the pouches over 1.9 rad with Lambert lighting — they read as pale eggs in the haze because the sun caught their crowns; narrowed to one 1.1 rad row, gave them their own dark cap (the shelf band washes out in rain haze, so the pouches needed something to hang from that does not wash out), and moved them to unlit MeshBasicMaterial so a pouch stays a shadowed underside. A stray `this.group.add(this.base)` placed before the group existed threw at `new Mammatus` and took the whole boot down with it — caught only by the browser console, not by `node --check`; worth remembering that syntax-clean is not boot-clean. Verified: storm ramp 0 -> 0.39 with the shelf at 0.48/0.23 beside it, clear air decays to ~0.1 and on; achievement fires; fresh-session console 0 errors.

**Open (non-critical):** in heavy rain haze the middle of the pouch row can read fainter than the flanks where pouches sit behind their own cap wall; the row is atmospheric rather than dramatic, and if it ever needs more presence the move is a second, lower cap tier, not brighter pouches.

## 2026-12-06 (depth pass: four thin systems thickened)

**No new systems this tick — depth instead.** Four open items from earlier passes closed:

- **Shelf cloud now has a trailing band.** `ShelfCloud` gained a second, lower (y 96 vs 120), shorter cylinder on its own slower lerp (dt*0.13 vs 0.25) at 72% of the front's opacity, so the front arrives as two stacked walls instead of one painted backdrop. Hook `__game.shelf()` now returns `{ op, band2 }`. Verified in-storm: op 0.48 with band2 0.24 trailing behind it on the west frame.
- **The hot spring's steam shears in wind and the pool reads warm from a distance.** `hotspring.update` takes the same `windStrength` the chimneys use (0.4 base + wind*0.9), so the plume leans when the rider's own speed and weather lean it; and a faint additive teal halo sprite (8 x 5.5 m, shimmering at night) now sits over the pool so the warmth reads from a saddle-length off instead of only at the rim. Verified at night: pool glow, leaning steam, halo all present.
- **The dust devil touches the ground.** A second 14-point Points system orbits grit at 0.7-1.8 m around the column's base with its own faster spin and a bob, fading on the column's own curve; both hide together on death and spawn together on roll-out. Verified close-up: a skittering ring at the contact point, column above.
- **The bison breathe in winter and read brown again.** Each animal now puffs BreathPuffs (the horse's own system, reused) every 2.6-6.2 s in winter unless trotting, from a point ahead of its head; and the hide material went one notch lighter (0x5f452e -> 0x6d5138) so the herd stops reading near-black at distance. Verified in a winter frame: puffs over the grazing animals, brown hides.

**Verification:** `node --check` clean; headless 1280x800: winter bison frame, night spring frame, storm west frame (shelf hook 0.48/0.24), forced summer devil close-up; console 0 errors. Touch play untouched — no HUD changes this tick.

**Open (non-critical):** ~~the spring still has no surface ripples~~ (closed 2026-12-06, ripple rings); the devil still never walks onto the rider's road (leash by design); ~~the bison have no shaggier winter silhouette and the calf never grows up~~ (closed 2026-12-06, winter shag + calf growth on the ride-days clock); the shelf's trailing band is subtle in full dusk light and may need a second alpha ramp if it ever reads as a double horizon.

## 2026-12-06 (winter halo pass)

**Added:** the 22-degree ice-crystal halo. `class SunHalo` (fx.js): on a clear winter day with the sun up, a thin additive ring (2.5 degrees of arc at 800 m, faint reddish-white, slow shimmer) forms around the sun with two warm sun-dog glows riding on it at plus/minus 22 degrees azimuth, same altitude — the ring group rides the camera ray toward the sun so it always encircles the real sun wherever the rider looks. Fades out in summer, in rain, and after dark. Op over 0.35 unlocks achievement 159, "The Winter Halo"; new hook `__game.halo()`. Frame cost is one 72-segment ring and two sprites: nothing to worry about on weak GPUs.

**Mid-batch catches:** first cut used a 12%-of-radius thick ring at full shimmer opacity — on screen it was a fat bright band, not a halo; narrowed to 5% of radius and halved the shimmer so it reads as light bending, not a pipe. Sun dogs shrunk 90 -> 70 m. Verified at 0.30 (sun ~20 degrees up, desktop 1280x800): ring, sun and both dogs in one frame with the dogs sitting on the ring exactly as physics puts them; winter ramp 0.23 -> 0.42+ within ~5 s, summer decays to 0.03 in 7 s, achievement fires; mobile 390x844 holds op 0.46 with no HUD change; console 0 errors.

**Struck 2026-12-06 as stale:** ~~on a portrait phone the whole ring is bigger than the frame at mid-morning sun heights, so players may see only an arc or the dogs at the screen edges until the sun sits lower; the fix would be scaling the ring radius with the view frustum, not dimming it~~ the `SunHalo` class this note describes was removed when the corona-scale MoonHalo landed — fx.js carries no SunHalo any more, and the portrait framing problem went with it.

## 2026-12-06 (mobile sky button and virga pass)

**Added:** a stargaze button for phones. `KeyK` had no touch path, so stargaze was desktop-only; new `#t-sky` (`☾`) joins the right touch column (own row at `bottom: 57vh` wide, `52vh` narrow, clear of every other button at both widths), wired `tap('t-sky', 'KeyK')` and added to the touch hint legend. The day/night guard still applies: tapping in daylight shows the "too bright" toast, tapping after dark engages stargaze (verified: `stargaze()` true, `sgPitch` 0.5, `sgMix` 0.97; 13 touch buttons, zero pairwise overlaps, none offscreen at 390x844).

And virga: rain that evaporates before it lands. `class Virga` (fx.js) hangs twelve wide instanced curtains (26 x 38 m) in four loose clusters on a west arc ~500-610 m out, just above the ridge line, with a vertical alpha ramp that fades in soft at the top (no hard edge where it would meet a cloud base) and dies before the ground; they ride with the rider so the west always keeps its distant rain. Fades in only while rain intensity is above 0.45, out when it drops; op over 0.25 unlocks achievement 158, "The Rain That Never Lands". New hook `__game.virga()`. In a real rain the sequence now reads: rain starts, virga streaks the west, then the shelf rolls in and the storm arrives — virga sits behind the shelf band once the front is overhead, which is the right order.

**Mid-batch catches:** first cut was twenty-six thin 1.6 m planes — on a phone screen half a degree wide, invisible scratches; widened to clustered 26 m curtains after projecting instance positions to screen pixels. The hard opaque top edge read as floating scratches, so the alpha ramp now fades in at the top too. Placed at 92-106 m first (reads, but hangs in empty sky), then 52-60 m (the west ridge hides them completely — mountains sit between rider and curtains), settled at 86-98 m. Pale 0xa8bccd vanished against the noon rain sky; deepened to slate 0x8aa0b4 with the opacity ceiling at 0.62.

**Verification:** `node --check` clean; headless at 390x844 `?touch=1` and 1280x800: clear weather holds virga at 0, rain ramps it 0.03 -> 0.26+ within ~8 s and the toast + achievement fire, clear weather again fades it to 0; day tap toasts "too bright" and leaves stargaze off, night tap engages; screenshots judged west-facing at noon and dusk on both viewports; console 0 errors.

**Open (non-critical):** virga is deliberately subtle — on a pale noon sky it is a whisper rather than a statement; that matches the real thing and the toast carries the discovery, but if it ever reads as nothing at all on weak GPUs, the fallback is raising the opacity ceiling, not the geometry.

## 2026-12-06 (spring and storm pass)

**Added:** two horizon-scale pieces. A hot spring at the flat ground east of the Windward Cliffs (20, -298): a teal pool sitting in a low mineral collar ringed with ten rocks, steam rising off it (the chimney-smoke system reused, thicker in winter), and a faint inner glow after dark; within 16 m unlocks achievement 156, "The Hill's Warm Breath". And a shelf cloud: while a storm is armed in the rain, a dark band with vertically faded top and bottom edges ramps in on the western horizon and rides ahead of the front, facing the rider wherever he goes; op over 0.3 unlocks achievement 157, "The Shelf Rolls In". New hooks `__game.hotspring()` and `__game.shelf()`.

**Fixed mid-batch, three times:** (1) the first spring site sat on a slope and the pool became a well — the water disc, facing up, was culled from the downhill approach and the 3 m collar hid the interior; a scene probe (the pool mesh existed at the right coordinates, visible, opacity 0.95 — my first probe filter even missed it because THREE stores colors linear) plus an in-page terrain scan for flat ground found the site now used, and the collar shrank to a 90 cm lip. (2) the shelf arc's `rotation.y` was +90 degrees, putting the band on the wall BEHIND the rider — west looks showed empty sky; now -90. (3) the band read as a ribbon with cut edges; added a vertical alpha ramp and widened the theta span so the arc ends fall outside the view.

**Verified headless:** syntax clean; both achievements fire from their witnesses; shelf ramps to 0.26-0.36 under rain and decays with the storm; screenshots judged by eye across four probe runs — the pool reads as teal water in a rock ring with steam, and the shelf as a soft dark wave stacked on the western peaks with the spring steaming beside it. Console clean across six sessions (0 errors; known three.js deprecation warning only).

**Open (non-critical):** ~~the shelf is a single band; a second, lower trailing band would make the front read deeper~~ — fixed 2026-12-06 (depth pass): trailing band on a slower lerp, hook returns `{ op, band2 }`. ~~The pool has no ripples or steam-wind shear — steam rises straight even in wind~~ — shear fixed (the chimneys' windStrength now shears the steam); ~~the spring's glow is emissive only; a faint halo sprite would read from further off~~ — additive teal halo sprite added. The pool still has no surface ripples.

## 2026-12-06 (dust devil pass)

**Added:** a dust devil walks the south meadow on high-summer afternoons — a 130-point soft-sprite column (alpha-mapped like the rest of the particle systems) that spins tighter and quicker toward the ground, wanders at a walking pace leashed to 55 m of home ground, lives 38-52 s, then waits 90-170 s. Gated to summer, full daylight and clear-or-fog weather; standing within 26 m unlocks achievement 155, "The Meadow's Little Storm". New hooks `__game.devil()` and `__game.forceDevil()`.

**Caught mid-batch:** this pass started as dust devil plus alpenglow on the distant peaks — then the inventory grep showed the peaks already carry a per-frame horizon haze that lerps toward a warm `PEAK_DUSK` (0xe8935a) by dusk factor, i.e. alpenglow already exists in another guise. The duplicate was dropped; the tick shipped the devil alone. Third near-miss of the session after the Bees class and the firefly pulse wave; the grep keeps earning its place in the loop.

**Verified headless:** syntax clean; gates probe clean (forced spawns refused in winter and at night, both stay `wait`), forced summer-noon spawn ramps opacity 0.16 to 0.55 beside the rider and fires the achievement; three screenshots judged by eye — first showed square point sprites reading as blobs (added the soft alpha map), second was too faint and half-hidden behind the horse (opacity 0.55 to 0.75, size 0.55 to 0.7, re-shot from an offset where the column clears the rider); the column reads as a leaning tan vortex against the village and meadow. Console clean across four sessions (0 errors; known three.js deprecation warning only).

**Open (non-critical):** ~~the column is particles only — no debris fleeds or grass-bend wake at its base; a few orbiting grit specks would sell the ground contact~~ — fixed 2026-12-06 (depth pass): a skittering grit ring at the contact point, fading on the column's curve. It still never walks toward the rider's road, only leashed to its meadow home, so chasing one is a short ride, not a hunt.

## 2026-12-06 (pollinator pass)

**Added:** the sunflower heads now follow the sun — each head yaws to the sun's azimuth (Euler YXZ, computed from `dayNight.sun.position` at the 15 Hz sway write) so the patch visibly turns through the day. Three of the existing eight meadow bees were reborn as field workers: instead of circling a meadow patch at chest height they hover a lazy figure-eight over an actual sunflower head, hopping plant to plant every 5-10 s, and fall back to their meadow circuit when the field is bare (spring) or the sky turns. Bison hide lightened one notch (0x4a3423 to 0x5f452e) so the herd reads brown at distance instead of near-black, keeping the darker mantle and legs.

**Caught mid-batch:** the first cut of this pass wrote a whole new `Bees` class in fx.js — then the inventory grep the loop demands showed `const bees` already existed in main.js (apiary + meadow bees, with its own hook). The duplicate class was deleted before committing and the feature rebuilt on top of the existing system instead. Second near-miss of the same kind (fireflies pulse wave, aurora) — the grep is not optional.

**Verified headless:** syntax clean; sun azimuth probes 1.96 (morning) / -2.9 (noon) / -1.9 (evening) confirm the heads track; bee counts 8 at summer noon, 0 at night, 0 in winter with the field bare; screenshots judged by eye — heads yaw together at noon with worker bees over them, and the herd reads mid-brown with dark manes. Console clean across three sessions (0 errors; known three.js deprecation warning only).

**Open (non-critical):** field workers are tiny at riding distance — 7 cm bodies read as specks beyond ~10 m; a slightly larger body or a wing glint would carry closer. Bees still work spring meadows while the sunflower field is bare, which is correct but means the two pollinator behaviors never overlap on screen.

## 2026-12-06 (sunflower pass)

**Added:** a wild sunflower field on the meadow's south shoulder (36, 268) — 120 instanced plants (stem + petal disc + dark core) 1.5-2.4 m tall, placed by rejection sampling above the water line, with per-plant hue variation and a gust-driven sway rewritten at 15 Hz (three instanced meshes, three draw calls total). Seasonal: bare in spring/winter, bright gold in summer, bowed deep-ochre seed heads in autumn. Riding in unlocks achievement 154, "The Golden Acre". New hook `__game.sunflowers()`.

**Fixed mid-batch:** the first placement (36, 242) sat on the drawbridge's east ramp and raised leaf — the verification screenshots showed a giant dark slab across the frame. Moved the field 26 m south to open ground clear of the bridge span, the old road and the bison herd's ground; re-verified with fresh screenshots.

**Verified headless:** syntax clean; 120 plants placed, hidden in winter, droop 0.55 + ochre petals in autumn; achievement fires inside the field; wide, in-field and autumn screenshots judged by eye — the patch reads as a golden band from the road and as head-high yellow faces from inside, feet planted, nothing clipping. Console clean (0 errors; known three.js deprecation warning only).

**Open (non-critical):** ~~sheep graze through the field's west edge and clip stems at close range~~ — re-reviewed in fresh close-up frames: 4 cm stems passing wool reads as pastoral coexistence, not a clash; closed as acceptable. ~~Heads tilt uniformly sunward~~ — fixed the next tick: heads yaw to the sun's azimuth. ~~No bees yet~~ — fixed the next tick: three of the existing meadow bees work the heads themselves.

## 2026-12-06 (bison pass)

**Added:** a bison herd on the south meadow's far edge (60, 262) — four old ones and a calf, brown-boxed with a shoulder hump, shaggy mantle and cream horns, ~50 m off the default spawn so the first thing a free-roam rider can turn toward is living weight. States: graze (head down, bobbing, slow leash back to home ground), walk, stare (a rider inside 30 m pulls some animals' heads up to look back for 4-7 s), trot (crowd within 6 m and they roll out at 5 m/s). Legs swing while walking, heads lerp between poses, everything follows terrainHeight. Stare witness unlocks achievement 153, "Thunder on the Grass". New hook `__game.bison()`.

**Verified headless:** syntax clean; teleports west/east/inside the herd probed all four states (graze at distance, stare fired, trot when crowded), achievement unlocked, and both screenshots judged by eye — the herd reads as humped brown cliffs grazing among the meadow flowers, feet planted, clear of the barn, road and river. Console clean (0 errors; known three.js deprecation warning only).

**Open (non-critical):** ~~the mantle hides most of the body color in shadow, so at distance the herd reads near-black rather than brown — a one-notch lighter body would sell the hide~~ — fixed 2026-12-06 (depth pass), hide one notch lighter. ~~No winter treatment yet: no breath in the cold air while the horse has its BreathPuffs~~ — winter breath added, the horse's own BreathPuffs reused per animal. ~~Still open: no shaggier winter silhouette, and the calf never grows up or leaves the herd.~~ Both closed 2026-12-06 (herd-carries-on batch): coat tufts break the silhouette, and the calf graduates at day 14 into the bulls' flank.

## 2026-12-06 (storks pass)

**Added:** a stork pair at the farmstead. Nest pole (post + platform + torus nest) stands to the right of the barn, platform at eave height, clear of the roof line. Two adults and — spring/summer only — two chicks in the nest; idle on the pole at first/last light, grazing the ground near the farm otherwise. At dawn/dusk the adults take off on a 26 s arcing crossing (flapping wings, black wingtips, ~16 m above the ridge) and settle back with an 80 s cool; winter empties the nest and freezes any crossing mid-flight until spring. Witnessing the crossing unlocks achievement 152, "Home by the Long Light", with a toast. New hook `__game.storks()` for probes.

**Verified headless:** rode to the farmstead (11 m out), adults on the pole with chicks visible in summer; at t=0.73 the flight began, adults flipped to fly and the achievement fired; winter hid the chicks and held the in-progress flight frozen; autumn resumed it. Screenshots judged by eye: the pole reads beside the barn without fighting terrain or the camera, and mid-crossing the two winged silhouettes read clearly against the peaks. Console clean (0 errors; only the known three.js UMD deprecation warning).

**Open:** the birds on the pole read small from rider distance — the nest lump is ambiguous in frame; a second, closer nest or a wings-half-spread perch pose would sell it. Chicks never fledge, they just pop out with the season. The crossing route is a fixed straight A-to-B arc; a per-crossing curve or altitude variation would make repeat sightings feel less scripted.

## 2026-12-06 (play-and-scan pass)

Headless play-through on a local server plus a live-site smoke: title, Chapter I start to finish, 60 s+ free roam with real key input, every panel key (J M T Y P K O), reload, Continue Ride, all four seasons / four weathers / five times of day, three landmarks, and a 390x844 `?touch=1` pass tapping all twelve touch buttons. Console stayed clean everywhere (only the known three.js UMD deprecation warning); live site loads with zero errors.

**Fixed on the spot:**
- Escape now exits stargaze. Every other overlay (gallery, credits, settings, journal, stats, photo mode, map) was in the Escape chain; stargaze was not, so K left the camera raised with no way down except pressing K again — a scan run rode 500 m with the camera pointed at the sky because of it.
- The portrait prompt pill hugged a fixed row width, so short prompts ("Press E to pay respects") left a half-empty bar; it is now `width: max-content` with a max-width that still clears the thumb cluster.
- The dialogue box lands under the thumb clusters on phones: the M/Y/E buttons and the arrow pad drew on top of the dialogue text. A `body.dlg-open` class (set where the dialogue opens and closes) fades the touch controls to 0.12 and the desktop controls hint to 0.15 while a dialogue is up; the box itself stays tappable, which is the mobile advance gesture. Verified: dims on open, restores on close.

**Open (for the feature loops):**
- ~~Fog banks wash out close actors~~ **Corrected after a controlled test:** a forced fog bank at mix 1 reads as intended haze and the rider is crisp once it clears; the washed-out frames that started this note turned out to have the camera pitched up (stargaze left on), not fog. No change made. If a close-range wash is ever seen with a level camera, cap the FogExp2 density instead.
- ~~Spring rain reads as sparse static dots rather than streaks; it looks like fireflies at noon~~ Fixed 2026-12-06 (rain-streak batch): rain got its own elongated dash sprite at size 0.3; snow keeps the round flake.
- ~~Stargaze in daylight raises the camera but the constellations only fade in after dark~~ Fixed in the sky pass below: K in daylight now answers with a toast and leaves the camera alone.
- ~~The toast line sits ~4 px under the 2x2 chip grid in portrait~~ Fixed in the sky pass below (top 147 -> 154).
- ~~Touch button glyphs (O P X Y M) have no legend~~ Fixed in the sky pass below: the touch hint now lists every button.
- ~~Desktop: the dialogue box overlaps the controls hint at the bottom left; the dim helps, but on wide screens moving the hint or the box would be cleaner~~ Fixed 2026-12-06 (duck-scatter batch): at ≥700 px the box lifts 148 px clear of the hint; rects measured non-intersecting at 1280x800.
- ~~The journal panel clips its last row at max-height 70vh with no scroll affordance~~ Fixed in the sky pass below: a gold scrollbar thumb and track now show there is more below.
- Local is ahead of live until the 35-minute deploy cron runs: the live site has no henge/moose/badgers and none of today's three fixes. Expected, not a bug.

## 2026-12-06 (cliff cats pass)

**Added:**
- A shy pair of lynxes on the Windward Cliffs: crepuscular like the foxes but bigger and rarer. They emerge at first and last light, patrol the cliff tops at a slow trot, stop to sniff the rock, stand and stare the rider down from ten metres, and slip away along the rock when you close inside five. One group, two cats, fourteen meshes total. Achievement 151, "The Cliffs' Quiet Cats". Hook: `__game.lynx()`.

**Fixed:**
- `DayNight.setTime` now ignores non-finite values. A headless test set the time select to a value that is not one of its options (0.72 against 0.27/0.5/0.73/0.9); the browser sanitised the select to the empty string, `parseFloat` gave NaN, and the NaN poisoned the sky gradient with an exception every frame until reload. Real users cannot pick a missing option, but one `isFinite` guard makes the whole failure mode impossible.
- The lynxes used to walk in from the world origin when they emerged; they now appear at home on the cliff with their feet on the terrain.

**Open (for the feature loops):**
- The lynx pair shares one hide point; a second hide on the far side of the cliffs would make the flee direction read better when you approach from the east.
- Their patrol is a sine drift around home; on a waypoint path along the cliff edge they would read as more purposeful.

## 2026-12-06 (sky pass)

**Added:**
- The Milky Way: a dense dust-star band with a clumped core bulge plus a fainter halo, two Points layers riding the DayNight dome so the band wheels with the sky like everything else overhead. Fades in with nightFactor exactly like the star field, invisible by day, one extra draw call per layer. Hook: `__game.mw()`. Verified at night by screenshot; the band reads as a river of dust-stars crossing the upper sky.

**Fixed:**
- Stargaze in daylight: K used to raise the camera into an empty bright sky (the constellations only fade in after dark), which read as a broken camera. K in daylight now answers with "The sky is too bright to read the stars — come back after dark." and leaves the camera level; at night K stargazes as before and Escape lowers it.
- "Lamplighter" (light every lantern along the roads) unlocked on a fresh free-roam profile with zero lanterns in the valley: the all-lit check ran over an empty list and stayed vacuously true. Now guarded on `roadLanterns.length > 0`.
- Portrait toast moved to clear the 2x2 chip grid (top 154 px).
- The journal panel now shows a gold scrollbar thumb and track, so a clipped last row reads as "more below" instead of "that's all".
- The touch hint lists every on-screen button (M map, P photo, Y gallery, X stone-skip, O snowball) instead of saying "the rest lives in the menus".

**Open (for the feature loops):**
- The Milky Way band is uniform dust; real skies have dark dust lanes cutting the band. A second sparse negative layer or a darker stripe along the core would sell it, but it costs another draw call.
- The band's core bulge sits wherever the random arc lands; if a future pass wants it over a specific horizon landmark, rotate the layer's start angle.

## 2026-12-06 (henge pass)

**Added:**
- The henge on the high knoll at (-60, 180): nine weathered monoliths with moss collars, scatter stones and one fallen stone, placed after full dark and verified at noon by screenshot. Runes on the inward faces wake to a cyan shimmer while a rider is within 14 m at night; riding the circle under a night sky unlocks achievement #150.

**Open (non-critical, carried):**
- The henge runes are plain glowing discs, the same primitive the wishing stones use; carved spiral geometry would read better up close but costs more draw calls per stone.
- The ring has no minimap or compass marker, so finding it is a rider's discovery; if players keep missing it, a faint landmark dot after first unlock is the fix.

## 2026-12-06 (moose pass)

**Added:**
- A moose pair (bull with antlers, cow) wade the swan lake's shallow east shore at dawn and dusk, on the same light window as the foxes and badgers. They graze head-down in the water, stand and look when a rider comes within 7 m (the cow sidles away at 5 m), and slip into a reedy corner when the light goes. Witness toast plus achievement #149, "Old Ox of the Lake".

**Fixed mid-batch:**
- ~~The first moose placement put them in the south marsh basin, which turns out to be a dry hollow with no water mesh~~ — moved to the swan lake, which has real water and a −6.8 lakebed at 0.6–0.8 m depth, the correct wading depth. The first lake placement then put the homes on the shore bank and the cow's home in a deeper pocket (she stood half-submerged); both homes moved into the shallow water band.
- The moose heads and necks were built on the −z side while the wander yaw faces +z, so they walked backwards with their heads trailing; flipped forward.
- Antler palms first read as flags on sticks at game scale and were removed; the thickened beams and tines carry the silhouette now.

**Open (non-critical, carried):**
- A grazing moose seen from a high angle hides its head behind the shoulder hump, so the cow can read as a headless blob from above; at riding eye level she reads correctly. Left as-is — it is the grazing pose doing its job.

## 2026-12-06 (badger sett pass)

**Added:**
- A badger family at the clearing on the Wolfwood edge (−120, 100): dirt mound, dark mouth and a ring of spoil heaps; a mother and two cubs come out at dawn and dusk (same light window as the foxes), the mother digs in cycles while the cubs hop about, and anything riding within 5.5 m startles the whole family into the sett (30–55 s before they peek out again). Witness toast plus the achievement "The Sett's Tenants" — 148 now.

**Open (non-critical, carried):**
- The sett mouth is a flat dark disc; from ground level on the mound's flank it reads as a decal rather than a hole. A recessed arch (half-cylinder + dark cap) would be the real fix.
- The cubs wander ~3 m east of the mouth, so a rider arriving from the south-east startles them before reaching viewing distance — the witness wants you holding ~8 m or more. Deliberate (shy cubs), but a first-time rider may ride past without seeing the family.

## 2026-12-06 (mobile HUD pass)

**Fixed this pass:**
- ~~Narrow windows (<700 px) HUD collisions (objective/toast top overlap, hint bar/minimap bottom overlap)~~ — the HUD now has a second layout below 700 px wide: the objective tucks in beside the compass, the four menu buttons become a 2x2 grid of thumb-sized chips, toast / free-roam banner / interaction prompt stack left-aligned under them, the minimap shrinks and sits under the compass, the wanted stars clear the thumb row, the hint bar keeps clear of the speedo, and the thumb cluster moves to a roomy two-column four-row grid (every button clear of its neighbours, 64 px targets kept). Verified by pairwise rect-overlap measurement of every HUD element plus every touch button at 390x844 with ?touch=1 and at 640x800 desktop: zero overlaps at both; screenshots judged by eye at both sizes; desktop 1280x720 layout measured unchanged (objective still centred, minimap bottom-centre).

**Fixed later the same day (stamina + landscape):**
- ~~Landscape phones (~844x390) still get the desktop corner layout, where the hint bar and minimap crowd the thumb buttons~~ — a (max-height: 480px) and (orientation: landscape) block now gives landscape its own layout: menu chips in one top row with the objective beside them, minimap + compass shrunk to the top-right corner, freeroam banner and toast centred in a second strip, prompt and speedo stacked in the clear centre lane, and the twelve touch buttons as 52 px gamepad clusters hugging the sides (steering left, throttle right, utilities in two rows above each). The keyboard hint hides on touch in landscape. Verified by pairwise rect-overlap measurement with a forced long toast at 844x390, 667x375 and 390x844: zero overlaps at all three; screenshots judged by eye at 844x390 and 390x844.
- ~~The stamina bar sat on the thumb cluster in every touch layout (the earlier portrait pass missed it — it was not in the measured element list)~~ — portrait moves it to the empty band under the prompt stack, landscape tucks it under the menu chips; both re-measured clean.

**Open (non-critical, carried):**
- ~~The phone menu chips are ~33 px tall in portrait and ~30 px in landscape — tappable, but under the 44 px ideal; a proper phone menu sheet would be the real fix~~ Stale, struck 2026-12-06: the phone menu sheet landed with the swipe-to-dismiss pass — one 48 px ☰ chip on touch, corner chips gone in that layout.

## 2026-12-06 audit (post hens/moths/ringlets + squirrels/snails/vane)

**Fixed this pass:**
- ~~Snails crawled in winter rain~~ — the spawn gate checked rain type and intensity only, so the slow travellers came out on frozen ground in winter. Gated out winter; verified no snails in winter rain and three alive in summer rain (cap holds).

**Verified healthy this pass:**
- Story chapter I start-to-finish headless: intro → 3/3 lanterns (teleport pickups, collect gate holds) → goto → outro → chapter II opens; `save.v1` written with mode/chapter/phase/pos at the transition.
- Save/load: all seven `longRideHome.*` keys survive a reload; Continue Ride restores chapter 1 and the saved position; the intro replay during the recap is the known deliberate mapping.
- Performance under load: midnight + rain at intensity 1 + aurora 0.99 + an active meteor shower together → p50 16.7 / p95 18.3 / max 18.9 ms over 240 frames, zero frames over 33 ms — identical to the calm-noon baseline.
- Achievements panel renders all 123 rows including the three new ones (The Orchard's Neighbor, Snail Mail, Wind Reader); the button count tracks the unlocked set.
- Panel and key sweep (J/M/T/Y/P) open and close without exception; console clean across the whole session (story run, reload, resume, load perf run).

**Open (non-critical, carried):**
- ~~Narrow windows (<700 px) still have the logged HUD collisions (objective/toast top overlap, hint bar/minimap bottom overlap).~~ Fixed 2026-12-06 — see the mobile HUD pass at the top.
- Resume replays the chapter intro dialogue (deliberate recap).

## 2026-12-06 audit (post migration / fetch / saplings / benches / snowballs)

**Fixed this pass:**
- ~~Touch snowball button collided with the fetch button on narrow screens~~ — `#t-snow` sat 8 vw beside `#t-throw` on the same row; below ~800 px wide the 64 px circles overlapped. It now sits alone on its own row (`5vw / 57vh`, the same 16 vh row spacing the map/gallery and photo/fetch rows use). Verified by rect measurement in a `?touch=1` session: no intersection with throw, photo or map.

**Verified healthy this pass:**
- Story chapter I start-to-finish on the current build: intro → 3/3 collectibles (teleport pickups, gate holds) → goto → outro → chapter II; save written with mode/chapter/phase/pos at each transition.
- Save/load integrity: key dump (season, ach, saplings, horseName, stats, discovered, save.v1) survives reload; Continue Ride restores mode, chapter and position; the chapter recap replays and the objective pill ("Find Mara's cabin in the Wolfwood") plus its beacon appear the moment the recap ends — the pill being hidden *during* the recap is by design (`updateObjectiveHUD` runs in the intro's onEnd).
- Performance under load: night + rain at intensity 1 + meteor shower together → p50 16.7 ms / p95 18.3 ms / max 21.7 ms over 240 frames, statistically identical to the calm clear-noon baseline (16.7 / 18.2 / 22.9). No frame over 33 ms. Zero console errors in both runs.
- Migration geese: trigger gate (spring/autumn, first/last light, clear air) fires once per season; formation places, flaps and honks; achievement unlocks when the flock passes within 120 m; `migSet` debug setter used only for test framing.

**Open (non-critical):**
- ~~Narrow windows (<700 px) still have the logged HUD collisions (objective/toast top overlap, hint bar/minimap bottom overlap). Keyboard-first desktop game; unchanged to avoid regressions without a real responsive pass.~~ Fixed 2026-12-06 — see the mobile HUD pass at the top.
- Resume replays the chapter intro dialogue (deliberate recap, carried from the 2026-12-05 audit).

## 2026-12-06 (willow tick) — pond fix found while placing the vignette

**Fixed:**
- ~~The Blue Spring's water disc leaked through the slope~~ — the disc was radius 12 but the terrain bowl only holds water above roughly radius 2; on the south-west slope the flat disc poked through the bank as hard-edged blue patches. The disc is now radius 2.0 (the hollow the terrain actually holds), the moon-path glow shrank to match (1.3 × 3.6), and the lily pads — placed at radius 3–9.5, i.e. buried on dry land — moved inside the pool (0.5–1.7). The willow vignette and its canoe were repointed to the true water's edge (willow at 217.9/177.9, canoe moored at 219/178.9). Verified: pool water sits inside the bank from several angles, no leak patches, fish/ripples/stars all still land on water.
- Investigated and cleared: the floating grey "slab" seen at the spring is a **lore-note pickup** (cream page at y+1.6 with its point-light glow), working as designed.

**Open (non-critical):**
- The spring pool is intimate (~4 m across) because the terrain bowl is gentle; a true lake would need a terrainHeight carve and a pass over every shore-keyed system (frogs, lilies, fish, ripples, sapling gate). Logged, not attempted, to avoid touching audit-verified systems at night.

## 2026-12-05 audit (post fog bank / motes & pill fixes)

**Fixed this pass:**
- ~~Summoning the fog bank from the weather select did nothing while rain, snow or a blizzard stood~~ — the director's roll-in gate wants calm air, so the manual summon skipped silently and the select snapped back to Clear as if it had worked. The select now clears standing weather (and stands a blizzard down) before arming the roll-in. Verified: rain standing + Fog bank selected → weather none and phase 1 within a second.

**Verified healthy this pass:**
- Story chapter I start-to-finish: intro dialogue → 3/3 lanterns collected (gating holds: the marker won't complete until all three are in) → goto arrival → outro → chapter II opens with its own objective pill ("Find Mara's cabin in the Wolfwood").
- Save/load: `longRideHome.save.v1` written at each chapter transition; in-place reload → Continue Ride restores chapter, phase and position; the auxiliary `longRideHome.*` keys (ach, stats, discovered, season, horseName in the dump; wishes, stash, sidequest, coat, blanket, mane, lantern written when their events fire) ride along with the save across reloads.
- Performance: **60.2 FPS** with full night + rain at intensity 1 + an active meteor shower + aurora simultaneously.
- Panels J/M/T/Y open and close cleanly; photo mode P → capture F puts a downloadable photo in the gallery; minimap disc and objective pill render correctly (pill hidden while empty, populated while an objective lives).

**Open (non-critical):**
- Resume replays the chapter intro dialogue instead of dropping straight into the objective. Deliberate (re-reads the setup after a break), but a "skip to objective" affordance is worth considering if it ever feels tedious.
- Harness notes, not game bugs: synthetic KeyboardEvents must carry `code` (handlers read `e.code`, not `e.key`); a fresh `open` is a new browser profile, so localStorage does not survive across opens — reload in place when testing saves.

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
## 2026-12-05 audit (post mist/music/mill)

**Fixed this pass:**
- ~~Stats panel visible from the moment the game starts~~ — `#stats-panel` was the only overlay missing its initial `class="hidden"` (journal, map, gallery, credits, dialogue all had it), so an empty "The Ride So Far" panel floated over the HUD from New Game/Free Roam onward. Worse, it made the T key feel broken: the first press *closed* the invisible-state panel instead of opening it. Added the missing class. Verified on a fresh page: hidden on title and after start, first T opens with all 11 rows, second T closes.
- ~~favicon.ico 404 spamming the console on every load~~ — added an inline SVG horse favicon as a data URI in `<head>`; the browser no longer requests /favicon.ico. Console is clean on load.

**Verified healthy (this pass):**
- Story chapter I, fresh save, start-to-finish: intro dialogue → 3/3 lanterns (auto-pickup at collect spots) → goto marker → outro → chapter II begins. Save written with the intended outro→objective resume mapping.
- Save/load via a real page reload: Continue Ride restores chapter, position, and discoveries (Emberstead, Grandpa's Marker); every `longRideHome.*` key parses as valid JSON (`horseName` is raw by design).
- Performance: **60 FPS** with midnight + rain (intensity 0.99, lightning armed) + meteor shower + aurora (nightFactor 1.0) — 2418 meshes, 68 lights, 60 sprites in the scene — identical to the calm noon baseline. No frame drops.
- UX sweep: journal/map/stats/photo-mode toggles, the mill prompt + E-dialogue, discovery banner, and Continue-button visibility (hidden with no save) all behave.

**Open (non-critical):**
- Resuming a mid-story save replays the chapter's intro dialogue (2 lines) before objectives rather than jumping straight in — deliberate resume mapping (`phase: outro → objective` in the save), minor repetition, left as-is.
- One-off: in the first audit run the mill dialogue ignored 6 advance-clicks; it closed correctly on the first click-pair in three later reproductions across two page loads with a clean console. Likely a test-harness transient, not reproducible in-game — watch item only.
- Spring hollow floor sits below the waterline with no water mesh except the small pool — intentional (dry bowl with a glowing pool), no action needed.

## 2026-12-05 stone-skipping tick
- Added: river stone-skipping (E on the bank, 13-30m from the river centerline),
  ripples + splash particles + plop audio, 'Skimstones' achievement (52 total).
- Verified headless: 6-9 skips per throw inside the 38m water band, sink + fade,
  re-throw mid-flight ignored, wolf form gated out of the prompt, prompt returns
  for the rider, achievement persists.
- CLOSED (root cause found): the fishing minigame "transient" was never transient.
  `<div id="fishing">` shipped without class="hidden", so its base CSS — a
  full-screen dim overlay with display:flex and pointer-events:auto — was visible
  from page load on every session, phantom-panel bug class (same as the stats
  panel found in the 2026-12-05 audit). Fixed: ships hidden; verified hidden at
  load, opens on E at the spring, hides on Walk away.

## 2026-12-05 polish audit #2 (story flow, saves, perf, UX sweep)
- Story Chapter I played headless start-to-finish: prologue + intro dialogue click
  through, 3/3 lanterns picked up on their collect spots, goto (60,-140) flips the
  phase to outro, fanfare + sparks fire, outro clicks hand off to Chapter II with
  the correct objective label ("Find Mara's cabin in the Wolfwood"). No dead ends.
- Save/load: keys on disk after play = longRideHome.{ach, horseName, stats,
  discovered, save.v1}. Reload -> Continue Ride resumes at chapter 1 in objective
  phase (intro replay is the deliberate mapping already logged above). ach +
  discovered survive the reload.
- Performance: 60 FPS calm-noon baseline and 60 FPS under max load (rain at full
  intensity + night 0.9 with aurora + meteor shower armed + comet). No frame drops.
- UX sweep: Settings / Journal / Achievements / The Ride panels and the M world map
  all open and close cleanly, console clean. Settings expose weather (none/rain/
  snow) and time (auto/dawn/noon/dusk/night), so every time-gated system is
  player-reachable.

**Open (non-critical):**
- The white specks in daylight skies chased twice by audits are the SkyFlock's wing
  planes (white wings over dark bodies at distance) — existing feature reading
  correctly. Do not re-chase; verified via scene traverse that no high-altitude
  Points/Sprite is visible at noon except opacity-0 stars/meteors.
- 'starherder' desc says "at midnight" but the shower auto-starts whenever
  nightFactor > 0.85 (random 50%), which the Night setting reaches — reachable,
  wording only slightly narrow. Left as-is.

## 2026-12-05 audit (post wild-herd tick)

**Fixed this pass:**
- ~~In-game controls hint omitted four working keys~~ — the persistent hint box
  now carries a fourth line: `M — map · N — time of day · P — photo mode · Y —
  gallery`. The title-screen key list already documented all of them; the
  in-game hint is what players actually stare at while riding.

**Verified healthy (re-run of the full audit scope):**
- Chapter I played start-to-finish headless: Begin the Story → intro dialogue →
  goto objective gated until the 3 lanterns are in (marker alone does nothing —
  correct, and the HUD sub-line shows 0/3) → outro → chapter II card + objective
  swap → save.v1 written with chapter/pos.
- Save/load integrity inside one browser session: injected save + reload →
  Continue Ride visible, resumes chapter 1 at the saved position; achievements
  survive via longRideHome.ach; discovered landmarks restore their flags
  (lanterns lit, camp interactions unlocked).
- Prompt suppression during open dialogue is correct behavior, not a bug —
  the camp prompt ("Press E to rest by the fire · F — fast travel") appears the
  moment the intro dialogue closes. Verified at the Wanderer's Camp (80,190).
- Performance re-measured with frame-time sampling: 60 FPS calm baseline
  (p95 18.4 ms) and 60 FPS under rain at intensity 1 + night + aurora level 0.99
  + meteor shower active on all 180 sampled frames + a comet (p95 17.2 ms).
  No frame drops, no console errors.
- Panels: achievements list renders all 66 (new 'Shadows in the Meadow' present),
  settings expose time/weather/sound/minimap, photo mode and gallery self-document
  their keys, gallery empty-state explains how to take the first photo.

**Open (non-critical):**
- Resuming a save replays the chapter intro dialogue before the objective.
  Deliberate (recap), but a "skip recap" affordance could be nice someday.
- Arriving at a goto objective before its collectibles gives no feedback beyond
  the HUD sub-line; a one-time toast ("the marker waits — the lanterns first")
  would soften it. Not done this tick to keep the audit to fixes only.

## 2026-12-05 night-sky audit (stargaze tick)

- FIXED: milky-way "glow clouds" were untextured additive sprites — hard-edged quads that
  read as pale rectangles pasted on the night sky (visible whenever 2-3 overlapped the view).
  Now carry a radial canvas alpha map; the band reads as nebulous light. (fx.js DayNight.)
- FIXED: aurora ribbons were flat untextured planes; same rectangle artifact at grazing
  angles. Now carry a curtain alpha map (vertical band fade x edge fade x streaks). (fx.js Aurora.)
- ADDED: stargaze (K) — camera lifts to the sky, five named constellations fade in on
  clear nights (The Rider, Bramble, The Lantern, The River Serpent, The Old Bear),
  achievement "Reader of the Stars", one-time hint toast at first nightfall.
- NOTE: hunting the rectangle artifact cost several wrong probes (hiding the wrong group,
  mis-filtered traversals); the reliable method was screen-direction angle sweeps returning
  object type/colour/opacity lists, not visual guessing.

## 2026-12-05 audit pass (polish, no new features)

- FIXED: arriving at a goto objective before its collectibles was a silent wall
  (open item from the previous audit). Now a one-time-per-chapter toast names the
  reason: "The marker waits — collect lanterns along the way first. (0 / 3)".
  Flag resets in startChapter. (main.js checkObjectives.)
- FIXED: the world map canvas is drawn at a fixed 644 px and hung off both edges
  of a narrow window (measured left -72 at 500 px wide). CSS max-width 92vw +
  height auto scales it; the fast-travel click handler already rescales through
  getBoundingClientRect, so clicks stay accurate. Verified at 500x800: 460 px
  canvas, 20 px margins.
- VERIFIED: full chapter I loop headless (intro -> 3 collect pickups -> goto ->
  outro -> chapter II), save written with chapter/pos/mode, Continue restores
  chapter and position on reload.
- VERIFIED: corrupt save (chapter 99, pos ["NaN", null]) hides Continue and
  boots to a clean title — no crash, zero console errors.
- VERIFIED performance under load: night + rain intensity 1 + meteor shower +
  aurora level 0.99 together: p50 16.6 ms / p95 18.5 ms over 480 frames,
  zero frames over 33 ms — statistically identical to the calm 60 FPS baseline.
- VERIFIED: stargaze wheel keeps sgGroup and starDome rotation aligned to two
  decimals; gaze-naming rotates with the sky.

**Open (non-critical):**
- Narrow windows (<700 px) have HUD collisions: the objective line and the
  achievement toast overlap at the top; the key-hint bar overlaps the minimap
  and stamina block at the bottom. The game is keyboard-first desktop; a
  responsive pass (or touch controls) would be the fix if narrow screens ever
  matter. Logged, not changed, to avoid desktop regressions without a real pass.
- Resuming a save replays the chapter intro dialogue (deliberate recap, carried
  over from the previous audit).
