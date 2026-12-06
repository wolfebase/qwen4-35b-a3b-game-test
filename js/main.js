// ============================================================
//  Main: game loop, camera, input, story engine, UI
// ============================================================

(function () {
  // ---------- renderer / scene ----------
  const container = document.getElementById('game');
  const renderer = new THREE.WebGLRenderer({ antialias: true });
  renderer.setSize(window.innerWidth, window.innerHeight);
  renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
  container.appendChild(renderer.domElement);

  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(60, window.innerWidth / window.innerHeight, 0.1, 2000);

  // ---------- world ----------
  const terrainMesh = buildTerrain(scene);
  const water = buildWater(scene);
  const bendLilies = buildBendLilies(scene);
  // the river wears the sky's colors hour by hour
  const C_WATER_DAY = new THREE.Color(0x2a6f8f), C_WATER_DAWN = new THREE.Color(0xb97f63),
        C_WATER_DUSK = new THREE.Color(0xa06048), C_WATER_NIGHT = new THREE.Color(0x142a3e),
        C_WATER_STORM = new THREE.Color(0x3e5560), C_WATER_ICE = new THREE.Color(0xbfd8e4), C_AUR_WATER = new THREE.Color(0x2f6e62), waterTint = new THREE.Color();
  const skyParts = buildSky(scene);
  const trees = buildTrees(scene);

  // ----- lightning takes a tree: the strike scars what it hits, and the
  // valley remembers — a black bare trunk stands there all year -----
  const CHAR_MAT = new THREE.MeshLambertMaterial({ color: 0x241d16 });
  let struckKeys = [];
  try { struckKeys = JSON.parse(localStorage.getItem('longRideHome.struck') || '[]'); } catch (e) {}
  function treePairAt(x, z, maxD) {
    const ch = trees.group.children;
    let best = null, bd = maxD;
    for (let i = 0; i + 1 < ch.length; i += 2) {
      const tr = ch[i], lv = ch[i + 1];
      if (lv.userData.struck) continue;
      const d = Math.hypot(tr.position.x - x, tr.position.z - z);
      if (d < bd) { bd = d; best = [tr, lv]; }
    }
    return best;
  }
  function scorchNearest(x, z) {
    const pair = treePairAt(x, z, 70);
    if (!pair) return false;
    pair[0].material = CHAR_MAT;
    pair[1].visible = false;
    pair[1].userData.struck = true;
    struckKeys.push(pair[0].position.x + ',' + pair[0].position.z);
    try { localStorage.setItem('longRideHome.struck', JSON.stringify(struckKeys)); } catch (e) {}
    return true;
  }
  // restore scars from a past storm on this save
  for (const k of struckKeys) {
    const p = k.split(',');
    const pair = treePairAt(+p[0], +p[1], 0.6);
    if (pair) {
      pair[0].material = CHAR_MAT;
      pair[1].visible = false;
      pair[1].userData.struck = true;
    }
  }
  const scatterG = buildScatter(scene);
  const tuftMat = scatterG.userData.tuftMat;
  const village = buildVillage(scene);
  const washline = new WashLine(scene, 28, 300);
  const cabin = buildCabin(scene);
  const chimneySmoke = new ChimneySmoke(scene, CHIMNEY_SPOTS);
  // roofs take the snow with the terrain: remember each material's clear-weather colour
  const snowRoofMats = SNOW_ROOF_MATS.map(m => { m.userData.baseCol = m.color.clone(); return m; });
  const SNOW_WHITE = new THREE.Color(0xf2f6fa);
  const C_TUFT_WINTER = new THREE.Color(0xa99878);   // dead-grass straw: tufts read winter, not green, under snow
  const lighthouse = buildLighthouse(scene);
  const marker = buildMarker(scene);
  const clouds = buildClouds(scene);
  const cloudShadows = new CloudShadows(scene, clouds);
  const skyCloudMat = clouds.children[0].children[0].material;
  const _cloudPink = new THREE.Color(0xf0c0a0);
  const _cloudNight = new THREE.Color(0x2a3242);
  const dew = new DewSparkle(scene);
  const frostSparkle = new FrostSparkle(scene);
  const pondShimmer = new PondShimmer(scene);
  const koiPool = new KoiPool(scene);
  const cloudSea = new CloudSea(scene, 110);
  let cloudSeen = false;
  const nacreous = new Nacreous(scene);
  let nacreousSeen = false;
  const crepuscular = new Crepuscular(scene);
  let raySeen = false;
  const cumulus = new Cumulus(scene, 5);
  let cumSeen = false;
  const satellite = new Satellite(scene);
  let satSeen = false;
  // the first satellite pass gets one gentle "look up" nudge per profile: the
  // logged gap was that passes were witness-by-accident, and the worry was a
  // toast on every pass — once per profile it isn't a habit, it's a courtesy
  let satNudged = false;
  try { satNudged = localStorage.getItem('longRideHome.satNudged') === '1'; } catch (e) {}
  let satPrevOp = 0;
  // the pass the nudge fires on swallows the witness toast: two satellite
  // toasts three seconds apart is noise, and the nudge says the same thing sooner
  let satNudgePass = false;
  const cat = new VillageCat(scene, 42, 299);   // naps by the green, away from the horseshoe stake
  const festoon = new FestoonLights(scene, [[36, 290], [50, 290], [54, 302], [38, 302]]);
  const leafFall = new LeafFall(scene, -180, 60, 110, 70);
  const shafts = new LightShafts(scene, -180, 60, 6);
  const fenceMat = buildFences(scene).userData.fenceMat;

  // ---------- horse ----------
  const horse = buildHorse(scene);

  // ----- pat Bramble: a tap on his neck, touch or mouse, and the horse answers -----
  let patT = 0, patSeen = false, flickA = 0, flickB = 0, nextFlick = 2;
  function doPat() {
    patT = 1.1;
    if (audio && audio.nicker) audio.nicker();
    if (navigator.vibrate) navigator.vibrate(20);
    if (!patSeen && state.mode !== 'title') {
      patSeen = true;
      unlockAch('oldfriends');
      showToast('Bramble flicks an ear and dips his muzzle toward your hand, nickering low — old friends, no words needed.', 4200);
    }
  }
  const patRay = new THREE.Raycaster();
  const patV2 = new THREE.Vector2();
  renderer.domElement.addEventListener('pointerdown', (ev) => {
    if (state.mode === 'title' || photoMode || wolfMode) return;
    const r = renderer.domElement.getBoundingClientRect();
    patV2.set(((ev.clientX - r.left) / r.width) * 2 - 1, -((ev.clientY - r.top) / r.height) * 2 + 1);
    patRay.setFromCamera(patV2, camera);
    if (patRay.intersectObject(horse.group, true).length) doPat();
  });
  const rider = new HorseController(horse);
  // Open on the old south road, facing down it — the village wall used to
  // fill the first frame from the old spawn at (0, 320).
  rider.pos.set(12, terrainHeight(12, 272), 272);
  rider.heading = Math.atan2(8, -22);   // down the road toward (20, 250)

  // ---------- wolf: the second mount. V becomes the beast. ----------
  const wolf = buildWolf(scene);
  const wolfCtl = new WolfController(wolf);
  wolfCtl.pos.copy(rider.pos);
  let wolfMode = false;
  // whichever mount is active right now — everything player-facing reads this
  function active() { return wolfMode ? wolfCtl : rider; }

  // ---------- NPCs ----------
  function makeNPC(x, z, color) {
    const g = new THREE.Group();
    const body = new THREE.Mesh(new THREE.BoxGeometry(0.7, 1.1, 0.45),
      new THREE.MeshLambertMaterial({ color }));
    body.position.y = 1.15;
    g.add(body);
    const head = new THREE.Mesh(new THREE.SphereGeometry(0.28, 10, 8),
      new THREE.MeshLambertMaterial({ color: 0xc98d6b }));
    head.position.y = 1.95;
    g.add(head);
    // winter scarf: every resident dresses for the Wolfwood wind
    const scarf = new THREE.Mesh(new THREE.TorusGeometry(0.24, 0.08, 6, 12),
      new THREE.MeshLambertMaterial({ color: 0x9a4a3a }));
    scarf.position.y = 1.78;
    scarf.rotation.x = Math.PI / 2;
    scarf.visible = false;
    g.add(scarf);
    const y = terrainHeight(x, z);
    g.position.set(x, y, z);
    scene.add(g);
    return { group: g, x, z, body, head, scarf, anchor: { x, z }, ph: Math.random() * 6.28, t: 2 + Math.random() * 8, tx: null, tz: null };
  }
  const npcs = {
    mara: makeNPC(cabin.x + 6, cabin.z + 4, 0x4a5a6a),
    silas: makeNPC(lighthouse.x + 8, lighthouse.z + 12, 0x3a3a44),
    thomas: makeNPC(12, 292, 0x6a5a3a),  // old Thomas, sidequest giver in the village
    robin: makeNPC(120, 215, 0x7a5a6a),  // Robin the cartographer, survey post in the south meadow
    trapper: makeNPC(-238, 118, 0x4a4038) // Fen the trapper, a hide at the western edge of the Wolfwood
  };
  // Villagers are not statues: each one rests for a while, then takes a slow
  // stroll a few metres around their anchor with a walking bob, facing where
  // they go. The wander radius stays well inside the 7 m interact radius, so
  // nobody ever becomes unreachable — the village just feels lived in.
  function updateNPCs(dt) {
    const now = performance.now();
    for (const id of Object.keys(npcs)) {
      const npc = npcs[id];
      npc.t -= dt;
      if (npc.t <= 0) {
        if (npc.tx != null) { // a long walk ended without reaching — rest now
          npc.tx = null; npc.tz = null;
          npc.t = 4 + Math.random() * 9;
        } else { // time to stroll somewhere new near home
          const a = Math.random() * Math.PI * 2;
          const r = 2 + Math.random() * 3.4;
          npc.tx = npc.anchor.x + Math.sin(a) * r;
          npc.tz = npc.anchor.z + Math.cos(a) * r;
          npc.t = 30;
        }
      }
      let bob = 0;
      if (npc.tx != null) {
        const dx = npc.tx - npc.x, dz = npc.tz - npc.z;
        const d = Math.hypot(dx, dz);
        if (d < 0.15) {
          npc.tx = null; npc.tz = null;
          npc.t = 4 + Math.random() * 9;
        } else {
          const step = Math.min(0.7 * dt, d);
          npc.x += dx / d * step; npc.z += dz / d * step;
          npc.group.position.set(npc.x, terrainHeight(npc.x, npc.z), npc.z);
          const want = Math.atan2(dx, dz);
          let dyaw = want - npc.group.rotation.y;
          while (dyaw > Math.PI) dyaw -= Math.PI * 2;
          while (dyaw < -Math.PI) dyaw += Math.PI * 2;
          npc.group.rotation.y += dyaw * Math.min(1, dt * 5);
          bob = Math.sin(now * 0.012 + npc.ph) * 0.05;
        }
      }
      npc.body.position.y = 1.15 + bob;
      npc.head.position.y = 1.95 + bob;
      npc.scarf.visible = season === 'winter';
      npc.scarf.position.y = 1.78 + bob;
    }
  }

  // ---------- deer & meadow ----------
  const deerList = buildDeer(scene, 9);
  const meadow = buildMeadow(scene);
  const meadowBase = meadow.instanceColor ? meadow.instanceColor.array.slice() : null;
  const bridge = buildBridge(scene);
  const sheepList = buildSheep(scene, 7);
  const dressing = buildSeasonDressing(scene);
  const steamingPot = new SteamingPot(scene, -120, -140);
  const kite = new Kite(scene);
  let kiteToasted = false;
  // cairns at the three landmark overlooks — three stones each, set by hand
  const cairns = [new Cairn(scene, -40, -306), new Cairn(scene, 26, 40), new Cairn(scene, 100, 194)];
  const ducks = new DuckFamily(scene);
  // crumbs for the duck family: a 26 s truce with the line
  let duckFeedT = 0;
  let duckFeedPos = { x: 0, z: 0 };
  let duckSettleT = 0;
  let duckBreadSeen = false;
  const flags = new PrayerFlags(scene);
  // winter breath: an anchor at the muzzle so puffs follow the head (and grazing)
  const breath = new BreathPuffs(scene);
  const breathAnchor = new THREE.Object3D();
  breathAnchor.position.set(0, 1.02, 1.78);
  horse.neckPivot.add(breathAnchor);
  let breathT = 3;
  const _breathPos = new THREE.Vector3(), _breathDir = new THREE.Vector3();
  // days on the road: the sun returning to where it rose is one more day
  let rideDays = 1;
  try { rideDays = Math.max(1, parseInt(localStorage.getItem('longRideHome.days'), 10) || 1); } catch (e) {}
  let lastDayT = -1;   // set on the first driver frame; dayNight exists later in the file
  let grandpaOut = false;
  let grandpaNpc = null;
  const blizzard = { active: 0, wait: 150 };   // first whitewind ~2.5 min into winter
  const fogbank = { phase: 0, mix: 0, hold: 0, wait: 200 };   // gray calm: 0 wait, 1 in, 2 hold, 3 lift
  // three herons wading the river shallows: the mill ford, below the bridge, the south bend
  const heronList = [buildHeron(scene, 26, 141), buildHeron(scene, -20, -64), buildHeron(scene, -21, -248)];
  let heronWitnessed = false;
  for (const hn of heronList) hn.onTakeoff = () => {
    audio.heronCall();
    if (!heronWitnessed) {
      heronWitnessed = true;
      unlockAch('heronwatcher');
      showToast('A heron lifts off the river, unhurried.', 4200);
    }
  };
  // the Old Farmstead in the south fields — and the crows that hold its fence line
  const farmstead = buildFarmstead(scene, 120, 180);
  const morningStar = new MorningStar(scene);
  const rooster = new Rooster(scene, farmstead.x + 0.5, farmstead.z + 6.5);
  const herd = new WildHerd(scene, 75, 225);
  const waterfall = new Waterfall(scene);
  let lastCrowCaw = 0;
  for (const c of farmstead.crows) c.onScatter = () => {
    const now = performance.now();
    if (now - lastCrowCaw > 2500) { audio.crowCaw(); lastCrowCaw = now; }
  };
  const rabbitList = buildRabbits(scene, 6);
  const windmill = buildWindmill(scene);
  const mill = buildStoneMill(scene);
  const jumpLogs = buildJumpLogs(scene);
  const villageGate = buildVillageGate(scene);
  const glowShrooms = buildGlowShrooms(scene, 16);
  const bellTower = buildBellTower(scene);
  const roadLanterns = buildRoadLanterns(scene);
  const signpost = buildSignpost(scene);
  const surveyPost = buildSurveyPost(scene, 122, 213);   // Robin's post in the south meadow
  const dragonflies = new Dragonflies(scene, 8);
  const stoneCircle = buildStoneCircle(scene);
  const tailFireflies = new TailFireflies(scene, 7);
  const drawbridge = buildDrawbridge(scene);
  const windChimes = buildWindChimes(scene, village.houses.slice(0, 5));
  const lighthouseBeam = new LighthouseBeam(scene, lighthouse);
  const windowLights = buildWindowLights(scene, village.houses.slice(0, 6));
  const hearth = buildHearth(scene, village.grandpa);

  // ---------- glow halos on the brightest lights (fake bloom) ----------
  const glowHalos = buildGlowHalos(scene, [
    { pos: new THREE.Vector3(lighthouse.x, lighthouse.lampY, lighthouse.z), color: 0x88ddff, size: 6 },          // beacon
    ...roadLanterns.map(l => ({ pos: new THREE.Vector3(l.x + 0.8, l.y + 2.95, l.z), color: 0xffaa55, size: 1.4 })),
    { pos: new THREE.Vector3(village.grandpa.x + 5, village.grandpa.y + 4, village.grandpa.z + 5), color: 0xffcc77, size: 2 }, // porch light
    ...village.houses.slice(0, 6).map(h => ({ pos: new THREE.Vector3(h.x, h.y + 2.6, h.z + 3.6), color: 0xffb060, size: 1.2 }))
  ]);

  // ---------- rain drip anchors (village eaves + bridge) ----------
  const dripAnchors = [
    ...village.houses.slice(0, 6).map(h => ({ x: h.x, y: h.y + 5, z: h.z + 3.5 })),
    { x: drawbridge.x, y: WORLD.WATER_LEVEL + 6, z: drawbridge.z }
  ];
  const drips = buildDripPoints(scene, dripAnchors);

  // ---------- atmospheric haze: exponential fog that thickens with weather ----------
  const hazeMat = new THREE.FogExp2(0xc8d8e4, 0.0016);
  scene.fog = hazeMat;
  let baseHazeDensity = 0.0016;

  // ---------- saddlebags (visible on the horse) ----------
  (function buildSaddlebags() {
    const bagMat = new THREE.MeshLambertMaterial({ color: 0x5a4230 });
    const strapMat = new THREE.MeshLambertMaterial({ color: 0x3a2a1a });
    for (const side of [-1, 1]) {
      const bag = new THREE.Mesh(new THREE.BoxGeometry(0.34, 0.62, 0.75), bagMat);
      bag.position.set(side * 0.85, 2.1, -0.35);
      horse.group.add(bag);
      const flap = new THREE.Mesh(new THREE.BoxGeometry(0.36, 0.2, 0.77), strapMat);
      flap.position.set(side * 0.85, 2.42, -0.35);
      horse.group.add(flap);
    }
    // bedroll behind the saddle
    const roll = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.22, 1.1, 8),
      new THREE.MeshLambertMaterial({ color: 0x7a6a4a }));
    roll.rotation.z = Math.PI / 2;
    roll.position.set(0, 2.5, -1.0);
    horse.group.add(roll);
  })();

  // ---------- ride statistics ----------
  const stats = { distance: 0, topSpeed: 0, time: 0, fish: 0, pelts: 0, money: 0, cooked: 0 };
  try { Object.assign(stats, JSON.parse(localStorage.getItem('longRideHome.stats') || '{}')); } catch (e) {}
  // ride milestones: every five kilometres the road says something back.
  // Seeded from the saved distance so a reload never re-toasts a milestone.
  const MILE_LINES = {
    1: 'Five kilometres — the village is a smudge of chimney smoke behind you.',
    2: 'Ten kilometres — the valley starts knowing your horse by name.',
    3: 'Fifteen kilometres — your stride has settled into the road’s rhythm.',
    4: 'Twenty kilometres — you could sleep in the saddle now.',
    5: 'Twenty-five kilometres — halfway around the old loop.',
    6: 'Thirty kilometres — the hills feel closer than they measured.',
    7: 'Thirty-five kilometres — Biscuit has stopped checking back for you.',
    8: 'Forty kilometres — the road is a habit now.',
    9: 'Forty-five kilometres — the valley knows the whole story by heart.',
    10: 'Fifty kilometres — the road remembers every hooffall.'
  };
  let lastMile = Math.floor(stats.distance / 5000);
  let statAcc = 0;
  function saveStats() {
    try { localStorage.setItem('longRideHome.stats', JSON.stringify(stats)); } catch (e) {}
  }
  function toggleStats() {
    const el = document.getElementById('stats-panel');
    if (el.classList.contains('hidden')) { renderStats(); el.classList.remove('hidden'); }
    else el.classList.add('hidden');
  }
  function fmtDist(m) { return m >= 1000 ? (m / 1000).toFixed(2) + ' km' : Math.round(m) + ' m'; }
  function renderStats() {
    const rows = [
      ['Distance ridden', fmtDist(stats.distance)],
      ['Top speed', Math.round(stats.topSpeed * 3.6) + ' km/h'],
      ['Time in the saddle', fmtTime(stats.time)],
      ['Days on the road', rideDays],
      ['Small treasures', foundTreasures.size + ' / ' + TREASURES.length],
      ['Best stone skip', bestSkip],
      ['Landmarks discovered', discovered.size + ' / ' + LANDMARKS.length],
      ['Journal pages', notesFound.size + ' / ' + LORE_NOTES.length],
      ['Achievements', achUnlocked.size + ' / ' + ACHIEVEMENTS.length],
      ['Wishing stones', wishStones.filter(s => s.found).length + ' / ' + wishStones.length],
      ['Fish caught', stats.fish + (stats.moonCarp ? ' (' + stats.moonCarp + ' moon carp)' : '')],
      ['Fish cooked', stats.cooked || 0],
      ['Pelts gathered', stats.pelts || 0],
      ['Star-iron shards', stats.shards || 0],
      ['Coin', (stats.money || 0) + ' ⬡']
    ];
    document.getElementById('stats-list').innerHTML =
      rows.map(r => '<div class="row"><span>' + r[0] + '</span><span class="v">' + r[1] + '</span></div>').join('');
  }
  function fmtTime(s) {
    const h = Math.floor(s / 3600), m = Math.floor((s % 3600) / 60);
    return h > 0 ? h + 'h ' + m + 'm' : m + 'm ' + Math.floor(s % 60) + 's';
  }
  document.getElementById('stats-btn').addEventListener('click', toggleStats);
  document.getElementById('stats-btn').classList.remove('hidden');
  document.getElementById('stats-close').addEventListener('click', () => document.getElementById('stats-panel').classList.add('hidden'));

  // ---------- fishing minigame at the Blue Spring ----------
  const FISH_SPOT = { x: 220, z: 180 };
  // the mill ford: the river runs shallow past the watermill, and the herons
  // never mind a line crossing their wading
  const FORD_SPOT = { x: 20, z: 140 };
  let fishSpot = FISH_SPOT;

  // ----- skip stones off the Blue Spring: Z at the water's edge -----
  const POND = { x: 220, z: 180, y: terrainHeight(220, 180) + 0.6 };
  // The spring keeps the moon's path: a flat, stretched glow lying on the water
  // that turns to face the moon's azimuth and fades in with night. The bowl's
  // rim hides the part that reaches past the pool, so it reads as a shimmer
  // contained in the water — the valley's mirror after dark.
  const springGlow = (() => {
    const cv = document.createElement('canvas'); cv.width = cv.height = 64;
    const cx = cv.getContext('2d');
    const gr = cx.createRadialGradient(32, 32, 2, 32, 32, 30);
    gr.addColorStop(0, 'rgba(255,255,255,0.9)');
    gr.addColorStop(0.45, 'rgba(255,255,255,0.28)');
    gr.addColorStop(1, 'rgba(255,255,255,0)');
    cx.fillStyle = gr; cx.fillRect(0, 0, 64, 64);
    const geo = new THREE.PlaneGeometry(1, 1);
    geo.rotateX(-Math.PI / 2); // lie flat; the long axis runs along Z
    const m = new THREE.Mesh(geo, new THREE.MeshBasicMaterial({
      map: new THREE.CanvasTexture(cv), color: 0xdfe8f6, transparent: true,
      opacity: 0, depthWrite: false, blending: THREE.AdditiveBlending, fog: false
    }));
    m.scale.set(1.3, 1, 3.6);
    m.position.set(POND.x, POND.y + 0.05, POND.z);
    m.renderOrder = 2;
    scene.add(m);
    return m;
  })();
  // ----- fish rise at the Blue Spring: now and then a silver arc and a ring.
  // The pool is never quite still, and herons never get it right. -----
  const fishJumpMesh = new THREE.Mesh(new THREE.SphereGeometry(0.16, 8, 6),
    new THREE.MeshLambertMaterial({ color: 0xb8c4cc }));
  fishJumpMesh.scale.set(0.55, 0.5, 1.5);
  fishJumpMesh.visible = false;
  scene.add(fishJumpMesh);
  const fishJump = { wait: 6 + Math.random() * 12, t: 0, dur: 0, arc: 0, x0: 0, z0: 0, x1: 0, z1: 0 };
  function updateFishJump(dt) {
    if (!fishJump.t) {
      fishJump.wait -= dt;
      if (fishJump.wait <= 0) {
        const a = Math.random() * Math.PI * 2;
        const a1 = a + Math.PI * (0.6 + Math.random() * 0.8);
        const r0 = Math.random() * 1.5, r1 = Math.random() * 1.7;
        fishJump.x0 = POND.x + Math.cos(a) * r0; fishJump.z0 = POND.z + Math.sin(a) * r0;
        fishJump.x1 = POND.x + Math.cos(a1) * r1; fishJump.z1 = POND.z + Math.sin(a1) * r1;
        fishJump.dur = 0.9 + Math.random() * 0.3;
        fishJump.arc = 0.7 + Math.random() * 0.5;
        fishJump.t = 0.0001;
        fishJump.wait = 9 + Math.random() * 16;
      }
    }
    if (!fishJump.t) { fishJumpMesh.visible = false; return; }
    fishJump.t += dt;
    const k = fishJump.t / fishJump.dur;
    if (k >= 1) {
      fishJump.t = 0;
      fishJumpMesh.visible = false;
      if (active().distanceTo(POND.x, POND.z) < 90) ripplePool.spawn(fishJump.x1, POND.y + 0.03, fishJump.z1, 2.2, 0.9);
      return;
    }
    if (active().distanceTo(POND.x, POND.z) > 90) { fishJumpMesh.visible = false; return; }
    fishJumpMesh.visible = true;
    const x = fishJump.x0 + (fishJump.x1 - fishJump.x0) * k;
    const z = fishJump.z0 + (fishJump.z1 - fishJump.z0) * k;
    fishJumpMesh.position.set(x, POND.y + Math.sin(Math.PI * k) * fishJump.arc, z);
    const dx = (fishJump.x1 - fishJump.x0) / fishJump.dur;
    const dz = (fishJump.z1 - fishJump.z0) / fishJump.dur;
    const dy = Math.cos(Math.PI * k) * fishJump.arc * Math.PI / fishJump.dur;
    fishJumpMesh.rotation.y = Math.atan2(dx, dz);
    fishJumpMesh.rotation.x = -Math.atan2(dy, Math.hypot(dx, dz));
  }
  // ---------- fairy ring: a circle of mushrooms that keeps its own hours ----------
  // Deep in the Wolfwood, away from the cabin and the hide. By day just fungi;
  // after dark the caps breathe a slow green glow and the ground under the ring
  // holds a faint light of its own.
  const fairyRing = (() => {
    const cx = -196, cz = 78;
    const capMat = new THREE.MeshLambertMaterial({ color: 0xc8504a, emissive: 0x140404 });
    const stemMat = new THREE.MeshLambertMaterial({ color: 0xe8dcc8 });
    const stemGeo = new THREE.CylinderGeometry(0.05, 0.08, 0.24, 6);
    const capGeo = new THREE.SphereGeometry(0.16, 8, 6, 0, Math.PI * 2, 0, Math.PI / 2);
    for (let i = 0; i < 14; i++) {
      const a = (i / 14) * Math.PI * 2 + Math.random() * 0.3;
      const r = 3.1 + Math.random() * 0.7;
      const x = cx + Math.cos(a) * r, z = cz + Math.sin(a) * r;
      const y = terrainHeight(x, z);
      const stem = new THREE.Mesh(stemGeo, stemMat);
      stem.position.set(x, y + 0.12, z);
      const cap = new THREE.Mesh(capGeo, capMat);
      cap.position.set(x, y + 0.22, z);
      cap.scale.setScalar(0.8 + Math.random() * 0.6);
      scene.add(stem, cap);
    }
    const glow = new THREE.Mesh(
      new THREE.CircleGeometry(4.2, 32).rotateX(-Math.PI / 2),
      new THREE.MeshBasicMaterial({ color: 0x9fe8a0, transparent: true, opacity: 0, depthWrite: false, blending: THREE.AdditiveBlending, fog: false }));
    glow.position.set(cx, terrainHeight(cx, cz) + 0.25, cz);
    scene.add(glow);
    return { x: cx, z: cz, glow, capMat };
  })();
  function updateFairyRing(dt, nightFactor) {
    const t = performance.now() * 0.001;
    const nf = Math.max(0, nightFactor - 0.25) * 1.33;
    fairyRing.capMat.emissive.setRGB(0.08 + nf * 0.35, 0.02 + nf * 0.42, 0.02 + nf * 0.18);
    let near = 1;
    const d = camera.position.distanceTo(fairyRing.glow.position);
    near = Math.min(1, Math.max(0, (d - 1.5) / 3));
    fairyRing.glow.material.opacity = nf * 0.14 * (0.8 + Math.sin(t * 1.3) * 0.2) * near;
    fairyRing.glow.visible = fairyRing.glow.material.opacity > 0.005;
    if (nf > 0.5 && active().distanceTo(fairyRing.x, fairyRing.z) < 2.6 && !achUnlocked.has('fairyring')) {
      unlockAch('fairyring');
      showToast('The fairy ring keeps its own time — something small and quick nods to you as you pass.', 5200, true);
    }
  }
  let skipStone = null;
  let bestSkip = 0;
  try { bestSkip = parseInt(localStorage.getItem('longRideHome.bestskip') || '0', 10) || 0; } catch (e) {}
  // A skip-stone is choreographed, not integrated: a chain of shrinking arcs
  // across the water reads better than ballistics, and the hop count stays in
  // a range the valley can be proud of.
  function startSkip() {
    if (skipStone) return;
    const p = active().pos;
    const dx = POND.x - p.x, dz = POND.z - p.z;
    const dl = Math.hypot(dx, dz) || 1;
    const ux = dx / dl, uz = dz / dl;
    const sy = p.y + 1.4;
    const mesh = new THREE.Mesh(new THREE.CylinderGeometry(0.2, 0.2, 0.06, 8), new THREE.MeshLambertMaterial({ color: 0x8a8a84 }));
    mesh.position.set(p.x + ux * 1.5, sy, p.z + uz * 1.5);
    scene.add(mesh);
    // the spring is a small pool at the bottom of a bowl — water only shows
    // within ~2 m of centre — so the hops are short and tight
    const hops = [];
    let cx = POND.x - ux * (1.2 + Math.random() * 0.6);
    let cz = POND.z - uz * (1.2 + Math.random() * 0.6);
    let d = 1.0;
    while (hops.length < 8 && Math.hypot(cx - POND.x, cz - POND.z) <= 2.2) {
      hops.push([cx, cz]);
      cx += ux * d; cz += uz * d;
      d *= 0.85;
    }
    skipStone = {
      mesh, hops, skips: 0,
      from: mesh.position.clone(),
      to: new THREE.Vector3(hops[0][0], POND.y, hops[0][1]),
      dur: 0.85, dur0: 0.85,
      arcH: Math.max(1.2, (sy - POND.y) * 0.35),
      hopArc: 0.45
    };
    unlockAch('skipstone');
    showToast('You send a flat stone across the spring pond.', 2600);
  }
  function stepStone(dt) {
    if (!skipStone) return;
    const s = skipStone;
    s.dur -= dt;
    const k = Math.min(1, 1 - Math.max(0, s.dur) / s.dur0);
    s.mesh.position.lerpVectors(s.from, s.to, k);
    s.mesh.position.y += Math.sin(Math.PI * k) * s.arcH;
    s.mesh.rotation.x += dt * 6;
    if (s.dur > 0) return;
    // a contact with the water: ripple, count, and shrink the next arc
    ripplePool.spawn(s.to.x, POND.y + 0.03, s.to.z, 2.6, 1.1);
    s.skips++;
    if (s.skips >= s.hops.length) {
      scene.remove(s.mesh);
      const n = s.skips;
      skipStone = null;
      if (n > bestSkip) {
        bestSkip = n;
        try { localStorage.setItem('longRideHome.bestskip', String(n)); } catch (e) {}
      }
      if (n >= 5) unlockAch('skimmer');
      showToast(n >= 5
        ? n + ' skips — the stone crossed the whole pool like a rumour.'
        : n + (n === 1 ? ' skip' : ' skips') + ' — the pond keeps the count.', 4200);
      return;
    }
    s.from = s.mesh.position.clone();
    const h = s.hops[s.skips];
    s.to = new THREE.Vector3(h[0], POND.y, h[1]);
    s.dur0 = s.dur = Math.max(0.3, s.dur0 * 0.8);
    s.arcH *= 0.7;
  }
  const fish = { active: false, phase: 'wait', marker: 0, dir: 1, zoneStart: 0, zoneWidth: 0.22, waitT: 0, resultT: 0 };
  function startFishing() {
    fish.active = true; fish.phase = 'wait'; fish.waitT = 1.5 + Math.random() * 3;
    // remember which water we're on so the catch burst lands in the right place
    fishSpot = active().distanceTo(FORD_SPOT.x, FORD_SPOT.z) < active().distanceTo(FISH_SPOT.x, FISH_SPOT.z) ? FORD_SPOT : FISH_SPOT;
    document.getElementById('fishing').classList.remove('hidden');
    document.getElementById('fish-sub').textContent = 'Wait for the fish to rise…';
    document.getElementById('fish-zone').style.width = '0%';
    document.getElementById('fish-marker').style.left = '0%';
  }
  function endFishing(msg) {
    fish.active = false;
    document.getElementById('fishing').classList.add('hidden');
    if (msg) showToast(msg, 3500);
  }
  function updateFishing(dt) {
    if (!fish.active) return;
    if (fish.phase === 'wait') {
      fish.waitT -= dt;
      if (fish.waitT <= 0) {
        fish.phase = 'strike';
        fish.marker = 0; fish.dir = 1;
        // the bite speed depends on what's biting: pick the catch first, size the zone to it
        const night = nightFactor > 0.5;
        const roll = Math.random();
        let zw = 0.22;
        if (night && roll < 0.12) zw = 0.12;         // moon carp: tiny zone, fast marker
        else if (roll < 0.18) zw = 0.14;             // golden trout
        fish.zoneWidth = zw;
        fish.markerSpeed = zw < 0.15 ? 1.25 : 0.9;   // rare fish also run faster
        fish.zoneStart = 0.15 + Math.random() * (0.7 - fish.zoneWidth);
        const zone = document.getElementById('fish-zone');
        zone.style.left = (fish.zoneStart * 100) + '%';
        zone.style.width = (fish.zoneWidth * 100) + '%';
        document.getElementById('fish-sub').textContent = 'NOW! ' + (document.body.classList.contains('touch') ? 'Tap E' : 'Press E') + ' when the glow is in the blue zone!';
      }
    } else if (fish.phase === 'strike') {
      fish.marker += fish.dir * dt * (fish.markerSpeed || 0.9);
      if (fish.marker >= 1) { fish.marker = 1; fish.dir = -1; }
      if (fish.marker <= 0) { fish.marker = 0; fish.dir = 1; }
      document.getElementById('fish-marker').style.left = (fish.marker * 100) + '%';
    }
  }
  const FISH_TYPES = [
    { name: 'a silver fish', zone: 0.22, msg: '🐟 A silver fish, caught! It wriggles free — but the water thanks you.' },
    { name: 'an old boot', zone: 0.22, msg: '🥾 An old boot. Someone\'s lost walk went well, at least. The water keeps its secret.' },
    { name: 'a golden trout', zone: 0.14, msg: '✨ A golden trout! For one held breath it burns like the spring-water itself — then it\'s gone, and you laugh.' },
    { name: 'a moon carp', zone: 0.12, msg: '🌙 A moon carp, pale as the harvest moon. Mara says seeing one means a good year is coming. It lets you keep looking at it a moment longer than fish usually do.' }
  ];
  // the spring keeps a tally of what it has given you, in the journal
  const CATCH_KEY = 'longRideHome.catches.v1';
  let catches = [0, 0, 0, 0];
  try {
    const c = JSON.parse(localStorage.getItem(CATCH_KEY));
    if (Array.isArray(c)) catches = [c[0] | 0, c[1] | 0, c[2] | 0, c[3] | 0];
  } catch (e) {}
  function saveCatches() { try { localStorage.setItem(CATCH_KEY, JSON.stringify(catches)); } catch (e) {} }
  function fishingPress() {
    if (fish.phase !== 'strike') return false;
    const inZone = fish.marker >= fish.zoneStart && fish.marker <= fish.zoneStart + fish.zoneWidth;
    if (inZone) {
      // rarer catches at night; the golden trout and moon carp only stir after dark
      const night = nightFactor > 0.5;
      let pick;
      const roll = Math.random();
      if (night && roll < 0.12) pick = FISH_TYPES[3];        // moon carp 12% at night
      else if (roll < 0.18) pick = FISH_TYPES[2];            // golden trout 18%
      else if (roll < 0.34) pick = FISH_TYPES[1];            // boot
      else pick = FISH_TYPES[0];
      stats.fish++; saveStats();
      unlockAch('angler');
      const pi = FISH_TYPES.indexOf(pick);
      if (pi >= 0) {
        catches[pi]++; saveCatches();
        if (catches.every(n => n > 0)) unlockAch('fullbasket');
      }
      if (pick === FISH_TYPES[3]) { stats.moonCarp = (stats.moonCarp || 0) + 1; saveStats(); }
      audio.chime();
      particles.burst(new THREE.Vector3(fishSpot.x, terrainHeight(fishSpot.x, fishSpot.z) + 1.5, fishSpot.z), new THREE.Color(pick === FISH_TYPES[2] ? 0xffd878 : 0x55c8e8), 24, 4, 1.2, 1);
      endFishing(pick.msg);
    } else {
      endFishing('It slipped off the line. The spring ripples, unimpressed.');
    }
    return true;
  }
  document.getElementById('fish-cancel').addEventListener('click', () => endFishing());

  // ---------- horseshoe pitching on the village green ----------
  const HS_SPOT = { x: 52, z: 288 };
  const KITE_FIELD = { x: 96, z: 190 };   // dry ridge above the south marsh, on the west wind
  const hs = { active: false, phase: 'idle', power: 0, dir: 1, throws: 0, score: 0, ringers: 0, zoneStart: 0.6, zoneWidth: 0.16, resultT: 0, flying: false, flyT: 0, from: new THREE.Vector3(), to: new THREE.Vector3(), shoe: null };
  // the stake and its chalk ring, waiting on the green
  (() => {
    const y = terrainHeight(HS_SPOT.x, HS_SPOT.z);
    const stake = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.07, 1.0, 8), new THREE.MeshLambertMaterial({ color: 0x8a8f94 }));
    stake.position.set(HS_SPOT.x, y + 0.5, HS_SPOT.z);
    stake.rotation.z = 0.06;
    scene.add(stake);
    const ring = new THREE.Mesh(new THREE.RingGeometry(2.6, 2.75, 40), new THREE.MeshBasicMaterial({ color: 0xe8dcc0, transparent: true, opacity: 0.45, side: THREE.DoubleSide }));
    ring.rotation.x = -Math.PI / 2;
    ring.position.set(HS_SPOT.x, y + 0.06, HS_SPOT.z);
    scene.add(ring);
  })();
  const hsShoeGeo = new THREE.TorusGeometry(0.22, 0.05, 8, 18, Math.PI * 1.5);
  const hsShoeMat = new THREE.MeshLambertMaterial({ color: 0x6a6f74 });
  const hsLanded = [];
  function hsDropShoe(x, y, z) {
    const m = new THREE.Mesh(hsShoeGeo, hsShoeMat);
    m.position.set(x, y, z);
    m.rotation.x = -Math.PI / 2;
    m.rotation.z = Math.random() * Math.PI;
    scene.add(m);
    hsLanded.push(m);
    if (hsLanded.length > 8) scene.remove(hsLanded.shift());
  }
  function startHs() {
    hs.active = true; hs.phase = 'aim'; hs.throws = 0; hs.score = 0; hs.ringers = 0;
    hs.power = 0; hs.dir = 1;
    document.getElementById('horseshoes').classList.remove('hidden');
    document.getElementById('hs-sweet').style.left = (hs.zoneStart * 100) + '%';
    document.getElementById('hs-sweet').style.width = (hs.zoneWidth * 100) + '%';
    document.getElementById('hs-fill').style.width = '0%';
    document.getElementById('hs-sub').textContent = 'Three shoes. ' + (document.body.classList.contains('touch') ? 'Tap E' : 'Press E') + ' to pitch — the glowing band is the ringer.';
  }
  function endHs(msg) {
    hs.active = false; hs.phase = 'idle';
    document.getElementById('horseshoes').classList.add('hidden');
    if (msg) showToast(msg, 3500);
  }
  function hsPress() {
    if (!hs.active || hs.phase !== 'aim') return false;
    const mid = hs.zoneStart + hs.zoneWidth / 2;
    const off = hs.power - mid;                 // + flew long, - fell short
    hs.phase = 'fly'; hs.flying = true; hs.flyT = 0;
    hs.from.set(active().pos.x, active().pos.y + 1.4, active().pos.z);
    const dx = HS_SPOT.x - active().pos.x, dz = HS_SPOT.z - active().pos.z;
    const d = Math.hypot(dx, dz) || 1;
    hs.to.set(
      HS_SPOT.x - (dx / d) * off * 26 + (Math.random() - 0.5) * 0.5,
      terrainHeight(HS_SPOT.x, HS_SPOT.z),
      HS_SPOT.z - (dz / d) * off * 26 + (Math.random() - 0.5) * 0.5
    );
    hs.shoe = new THREE.Mesh(hsShoeGeo, hsShoeMat);
    hs.shoe.position.copy(hs.from);
    scene.add(hs.shoe);
    document.getElementById('hs-sub').textContent = 'Away it goes…';
    return true;
  }
  function updateHs(dt) {
    // the flight finishes even if the overlay closed mid-air
    if (hs.flying && hs.shoe) {
      hs.flyT += dt / 0.85;
      const p = Math.min(1, hs.flyT);
      hs.shoe.position.lerpVectors(hs.from, hs.to, p);
      hs.shoe.position.y += Math.sin(p * Math.PI) * 3.4;
      hs.shoe.rotation.x += dt * 9;
      hs.shoe.rotation.z += dt * 5;
      if (p >= 1) {
        hs.flying = false;
        scene.remove(hs.shoe); hs.shoe = null;
        const sy = terrainHeight(HS_SPOT.x, HS_SPOT.z);
        const d = Math.hypot(hs.to.x - HS_SPOT.x, hs.to.z - HS_SPOT.z);
        hs.throws++;
        if (d < 0.6) {
          hs.ringers++; hs.score += 3;
          unlockAch('ringer'); audio.clank();
          hsDropShoe(HS_SPOT.x, sy + 0.07, HS_SPOT.z);
          particles.burst(new THREE.Vector3(HS_SPOT.x, sy + 0.4, HS_SPOT.z), new THREE.Color(0xffe066), 14, 3, 0.8, 1);
          document.getElementById('hs-sub').textContent = 'A RINGER! The shoe rings the stake and stays there.';
        } else if (d < 2.0) {
          hs.score += 1; audio.clank(0.7);
          hsDropShoe(hs.to.x, hs.to.y + 0.07, hs.to.z);
          document.getElementById('hs-sub').textContent = 'A leaner — close enough to count, close enough to argue about.';
        } else {
          audio.thud();
          particles.burst(new THREE.Vector3(hs.to.x, hs.to.y + 0.15, hs.to.z), new THREE.Color(0x8a7a5a), 8, 2, 0.6, 1);
          document.getElementById('hs-sub').textContent = d < 5 ? 'A hair short. The green keeps its secret.' : 'Into the next field. Rowan pretends not to hear it land.';
        }
        hs.phase = 'result'; hs.resultT = 1.2;
      }
      return;
    }
    if (!hs.active) return;
    if (active().distanceTo(HS_SPOT.x, HS_SPOT.z) > 10) { endHs(); return; }
    if (hs.phase === 'aim') {
      hs.power += hs.dir * dt * 1.05;
      if (hs.power >= 1) { hs.power = 1; hs.dir = -1; }
      if (hs.power <= 0) { hs.power = 0; hs.dir = 1; }
      document.getElementById('hs-fill').style.width = (hs.power * 100) + '%';
    } else if (hs.phase === 'result') {
      hs.resultT -= dt;
      if (hs.resultT <= 0) {
        if (hs.throws < 3) {
          hs.phase = 'aim'; hs.power = 0; hs.dir = 1;
          document.getElementById('hs-fill').style.width = '0%';
          document.getElementById('hs-sub').textContent = 'Shoe ' + (hs.throws + 1) + ' of 3. The band is the ringer.';
        } else {
          endHs('Round over — ' + hs.score + ' point' + (hs.score === 1 ? '' : 's') + ', ' + hs.ringers + ' ringer' + (hs.ringers === 1 ? '' : 's') + '. ' + (hs.ringers >= 2 ? 'The green murmurs approval.' : 'Someone in a window is smiling.'));
        }
      }
    }
  }
  document.getElementById('hs-cancel').addEventListener('click', () => endHs());

  // ---------- the carried lantern (G) ----------
  let lanternOn = false;
  try { lanternOn = localStorage.getItem('longRideHome.lantern') === '1'; } catch (e) {}
  const lanternGroup = new THREE.Group();
  const lanternStick = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.03, 0.6, 5), new THREE.MeshLambertMaterial({ color: 0x4a3a28 }));
  lanternStick.position.y = 0.3;
  lanternGroup.add(lanternStick);
  const lanternGlassMat = new THREE.MeshLambertMaterial({ color: 0x554433, emissive: 0xffa050, emissiveIntensity: 0 });
  const lanternGlass = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.2, 0.16), lanternGlassMat);
  lanternGlass.position.y = 0.68;
  lanternGroup.add(lanternGlass);
  const lanternCap = new THREE.Mesh(new THREE.ConeGeometry(0.14, 0.1, 4), new THREE.MeshLambertMaterial({ color: 0x3a3226 }));
  lanternCap.position.y = 0.82;
  lanternGroup.add(lanternCap);
  const lanternLight = new THREE.PointLight(0xffa050, 0, 15);
  lanternLight.position.y = 0.68;
  lanternGroup.add(lanternLight);
  lanternGroup.visible = false;
  scene.add(lanternGroup);
  let lanternToasted = false;
  function toggleLantern() {
    lanternOn = !lanternOn;
    try { localStorage.setItem('longRideHome.lantern', lanternOn ? '1' : '0'); } catch (e) {}
    if (lanternOn && !lanternToasted) {
      lanternToasted = true;
      showToast('The lantern clicks awake. The night keeps its distance.', 3500);
    }
  }
  function updateLantern(dt, t) {
    const on = lanternOn && !wolfMode;
    lanternGroup.visible = on;
    const target = on ? 1.3 : 0;
    lanternLight.intensity += (target - lanternLight.intensity) * Math.min(1, dt * 6);
    lanternGlassMat.emissiveIntensity = lanternLight.intensity / 1.3;
    if (!on) return;
    const h = active().heading || 0;
    const spN = Math.min(1, Math.abs(active().speed) / 22);
    const rx = Math.cos(h), rz = -Math.sin(h);
    lanternGroup.position.set(
      active().pos.x + rx * 0.55,
      active().pos.y + 1.0 + Math.sin(t * 3.1) * 0.04 * (0.3 + spN),
      active().pos.z + rz * 0.55
    );
    lanternGroup.rotation.z = Math.sin(t * 2.6) * 0.08 * (0.3 + spN);
  }

  // ---------- petting the village cat ----------
  const CAT_LINES = [
    'The cat leans into your hand, then pretends it was for warmth.',
    'A slow blink. From a cat, this is a contract.',
    'The cat purrs like a small engine with opinions.',
    'It headbutts your knee once, efficiently, and sits back down.'
  ];
  let catLineIdx = 0;
  function petCat() {
    cat.pet();
    audio.purr();
    stats.pets = (stats.pets || 0) + 1; saveStats();
    unlockAch('catfriend');
    showToast(CAT_LINES[catLineIdx++ % CAT_LINES.length], 3500);
  }

  // ---------- snow caps on the cliffs (fade in with snow weather) ----------
  const snowMat = new THREE.MeshLambertMaterial({ color: 0xf4f8fc, transparent: true, opacity: 0 });
  const snowCaps = [];
  (function scatterSnow() {
    let placed = 0, tries = 0;
    const capGeo = new THREE.SphereGeometry(1, 7, 5);
    while (placed < 46 && tries < 900) {
      tries++;
      const a = Math.random() * Math.PI * 2;
      const r = 15 + Math.random() * 100;
      const x = -40 + Math.cos(a) * r, z = -330 + Math.sin(a) * r;
      const h = terrainHeight(x, z);
      if (h < 20) continue;
      const cap = new THREE.Mesh(capGeo, snowMat);
      const s = 1.5 + Math.random() * 3.5;
      cap.scale.set(s, s * 0.28, s);
      cap.position.set(x, h + 0.15, z);
      scene.add(cap);
      snowCaps.push(cap);
      placed++;
    }
  })();

  // ---------- wet-look coat in rain ----------
  let wetLevel = 0;   // 0 dry, 1 soaked
  let dustLevel = 0;  // 0 clean, 1 snow-dusted coat; builds slow, melts slower

  // ---------- horse naming ----------
  let horseName = 'Bramble';
  try { horseName = localStorage.getItem('longRideHome.horseName') || 'Bramble'; } catch (e) {}
  function setHorseName(name) {
    horseName = (name || '').trim() || 'Bramble';
    document.getElementById('horse-name-hud').textContent = horseName;
    try { localStorage.setItem('longRideHome.horseName', horseName); } catch (e) {}
  }
  setHorseName(horseName);
  document.getElementById('horse-name').value = horseName;
  document.getElementById('horse-name-save').addEventListener('click', () => {
    setHorseName(document.getElementById('horse-name').value);
    audio.chime();
  });

  // ---------- lore notes (world pickups) ----------
  const noteMeshes = [];
  for (const n of LORE_NOTES) {
    const y = terrainHeight(n.x, n.z);
    const g = new THREE.Group();
    const page = new THREE.Mesh(
      new THREE.PlaneGeometry(1.1, 1.4),
      new THREE.MeshLambertMaterial({ color: 0xe8dcc0, side: THREE.DoubleSide, emissive: 0x554422, emissiveIntensity: 0.35 })
    );
    g.add(page);
    const glow = new THREE.PointLight(0xf5d998, 0.7, 10);
    g.add(glow);
    g.position.set(n.x, y + 1.6, n.z);
    scene.add(g);
    noteMeshes.push({ def: n, mesh: g, taken: false, baseY: y + 1.6 });
  }

  // ---------- stable (coat customization) near the village ----------
  const STABLE = { x: -28, z: 288 };
  (function buildStable() {
    const h = terrainHeight(STABLE.x, STABLE.z);
    const wallMat = new THREE.MeshLambertMaterial({ color: 0x7a5a3a });
    const roofMat = new THREE.MeshLambertMaterial({ color: 0x5a3a2a });
    const body = new THREE.Mesh(new THREE.BoxGeometry(10, 5, 7), wallMat);
    body.position.set(STABLE.x, h + 2.5, STABLE.z);
    scene.add(body);
    const roof = new THREE.Mesh(new THREE.ConeGeometry(8, 3.4, 4), roofMat);
    roof.position.set(STABLE.x, h + 5 + 1.7, STABLE.z);
    roof.rotation.y = Math.PI / 4;
    scene.add(roof);
    // lantern post at the door
    const post = new THREE.Mesh(new THREE.CylinderGeometry(0.15, 0.15, 3, 6),
      new THREE.MeshLambertMaterial({ color: 0x3a2a1a }));
    post.position.set(STABLE.x + 6, h + 1.5, STABLE.z + 4);
    scene.add(post);
    const lamp = new THREE.PointLight(0xffbb66, 1.1, 22);
    lamp.position.set(STABLE.x + 6, h + 3.2, STABLE.z + 4);
    scene.add(lamp);
  })();

  // ---------- horse coats ----------
  const COATS = [
    { name: 'Bay',      coat: 0x6b4226, dark: 0x3a2417, mane: 0x241610 },
    { name: 'Black',    coat: 0x2e2a28, dark: 0x1a1816, mane: 0x0e0c0a },
    { name: 'Chestnut', coat: 0x9a5a2a, dark: 0x6a3a1a, mane: 0x4a2810 },
    { name: 'Grey',     coat: 0x8a8a8e, dark: 0x5a5a5e, mane: 0x3a3a3e },
    { name: 'Palomino', coat: 0xd8b060, dark: 0xa8843a, mane: 0xf0e0c0 },
    { name: 'Roan',     coat: 0x8a5a4a, dark: 0x5f3d32, mane: 0x2e1c16 }
  ];
  let currentCoat = 0;
  function applyCoat(idx) {
    currentCoat = idx;
    const c = COATS[idx];
    // recolor horse meshes by material identity
    horse.group.traverse(o => {
      if (!o.isMesh) return;
      const m = o.material;
      if (m === horse._matCoat) m.color.setHex(c.coat);
    });
    try { localStorage.setItem('longRideHome.coat', idx); } catch (e) {}
  }
  // tag materials once built
  horse._matCoat = null;
  horse.group.traverse(o => {
    if (o.isMesh && o.material.color && o.material.color.getHex() === 0x6b4226) horse._matCoat = o.material;
  });
  try {
    const saved = parseInt(localStorage.getItem('longRideHome.coat'));
    if (!isNaN(saved) && COATS[saved]) applyCoat(saved);
  } catch (e) {}

  // ---------- saddle blanket & mane styles ----------
  const BLANKET_COLORS = { none: null, '0x8a2e2e': 0x8a2e2e, '0x2e4a7a': 0x2e4a7a, '0x3a6a3a': 0x3a6a3a, '0x6a4a8a': 0x6a4a8a, '0xd8cbb2': 0xd8cbb2 };
  let blanketMesh = null;
  function applyBlanket(key) {
    if (blanketMesh) { scene.remove(blanketMesh); blanketMesh = null; }
    const col = BLANKET_COLORS[key];
    if (col !== undefined && col !== null) {
      blanketMesh = new THREE.Mesh(
        new THREE.BoxGeometry(1.35, 0.12, 1.35),
        new THREE.MeshLambertMaterial({ color: col })
      );
      // sit on the horse's back, parented to the horse group so it follows
      blanketMesh.position.set(0, 2.56, -0.1);
      horse.group.add(blanketMesh);
    }
    try { localStorage.setItem('longRideHome.blanket', key); } catch (e) {}
  }
  function applyMane(style) {
    // remove previous extras
    if (horse._maneExtra) { horse.neckPivot.remove(horse._maneExtra); horse._maneExtra = null; }
    if (style === 'long') {
      const m = new THREE.Mesh(new THREE.BoxGeometry(0.16, 1.7, 0.5),
        new THREE.MeshLambertMaterial({ color: horse._matCoat ? 0x241610 : 0x241610 }));
      m.position.set(0, 0.1, -0.15);
      m.rotation.x = 0.9;
      horse.neckPivot.add(m);
      horse._maneExtra = m;
    } else if (style === 'white') {
      const m = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.5, 0.2),
        new THREE.MeshLambertMaterial({ color: 0xf0ece0 }));
      m.position.set(0, 1.35, 1.1);   // forehead streak
      m.rotation.x = 0.35;
      horse.neckPivot.add(m);
      horse._maneExtra = m;
    }
    try { localStorage.setItem('longRideHome.mane', style); } catch (e) {}
  }
  document.getElementById('blanket-select').addEventListener('change', e => applyBlanket(e.target.value));
  document.getElementById('mane-select').addEventListener('change', e => applyMane(e.target.value));
  try {
    const b = localStorage.getItem('longRideHome.blanket');
    if (b !== null) { document.getElementById('blanket-select').value = b; applyBlanket(b); }
    const m = localStorage.getItem('longRideHome.mane');
    if (m) { document.getElementById('mane-select').value = m; applyMane(m); }
  } catch (e) {}

  // ---------- butterflies, tracks, cliff pines ----------
  const butterflies = new Butterflies(scene, 16);
  let bflyGift = false;
  butterflies.onLand = () => {
    if (bflyGift) return;
    bflyGift = true;
    unlockAch('meadowgift');
    showToast('One of the meadow\'s wings decides your hat is a flower and lands to look. It stays while you stay still enough to be worth it, then goes back to the flowers with your secret.', 5600, true);
  };
  const gossamer = new Gossamer(scene, 60);
  gossamer.onWitness = () => {
    unlockAch('gossamer');
    showToast('First light, and the meadow lets go its silk — old spiders\' balloons rising on the cool air, each one a small parachute carrying the whole dawn. You ride through at a walk and let them brush past your sleeve.', 6200, true);
  };
  const mist = new MistField(scene, 34);
  const skyFlock = new SkyFlock(scene);
  const ripplePool = new RipplePool(scene, 10);
  // the beaver's bend: lodge on the east bank, swim circle in the channel
  const beaver = new RiverBeaver(scene, ripplePool, 17.9, 60);
  const otters = new RiverOtter(scene, 3, ripplePool);
  const rainRings = new RainRings(scene);
  const puddles = new Puddles(scene);
  const canopyDrips = new CanopyDrips(scene, trees.swayList, ripplePool, 70,
    CHIMNEY_SPOTS.map(cs => {
      const a = Math.random() * Math.PI * 2;
      return { x: cs.x + Math.cos(a) * 2.2, z: cs.z + Math.sin(a) * 2.2, y: cs.y - 2.6 };
    }));
  const moonPath = new RiverMoon(scene);
  const _auroraTint = new THREE.Color(0x7fe8b0);
  const auroraGlow = new AuroraGlow(scene);
  const well = new VillageWell(scene, 62, 312);
  const lilies = new SpringLilies(scene, 220, 180, terrainHeight(220, 180) + 0.6);
  let coatWet = 0;
  const _wetBlue = new THREE.Color(0x2a3a4a);
  const glow = new RiverGlow(scene);
  const reeds = new RiverReeds(scene);
  const snowTracks = new SnowTracks(scene);
  // riding through a puddle kicks it up: ring, droplets, plop — one splash per
  // puddle every couple of seconds so a slow crossing doesn't machine-gun
  function updatePuddleSplash(dt) {
    if (puddles.wet <= 0.2) return;
    const p = active().pos;
    for (const it of puddles.items) {
      if (it.mat.opacity < 0.15) continue;
      it.cd = (it.cd || 0) - dt;
      if (it.cd > 0) continue;
      const dx = p.x - it.m.position.x, dz = p.z - it.m.position.z;
      const ca = Math.cos(it.m.rotation.y), sa = Math.sin(it.m.rotation.y);
      const lx = dx * ca + dz * sa, lz = -dx * sa + dz * ca;
      const rx = it.m.scale.x, rz = it.m.scale.z;
      if ((lx * lx) / (rx * rx) + (lz * lz) / (rz * rz) > 1) continue;
      it.cd = 2.5;
      ripplePool.spawn(it.m.position.x, it.m.position.y + 0.02, it.m.position.z, rx * 1.8, 0.9);
      particles.burst(new THREE.Vector3(it.m.position.x, it.m.position.y + 0.15, it.m.position.z), new THREE.Color(0x9ab8d8), 10, 2.5, 0.7, 1);
      audio.stonePlop(1.6);
    }
  }
  // The shallows kick back: hooves under the waterline throw a ring, a spray and
  // an occasional plop — one every half-second so a crossing reads as a crossing,
  // not a hose. The push-back resistance lives in horse.js.
  let wadeCd = 0, wadePlopCd = 0, wadeSeen = false;
  function updateWadeSplash(dt) {
    const p = active().pos;
    wadeCd -= dt; wadePlopCd -= dt;
    if (p.y >= WORLD.WATER_LEVEL + 0.25 || Math.abs(active().speed) < 2 || rider.ice < 1) return;
    if (!wadeSeen) {
      wadeSeen = true;
      unlockAch('ford');
      showToast('The shallow closes over the hooves and opens again behind — the river’s own gate.', 5200, true);
    }
    if (wadeCd > 0) return;
    wadeCd = 0.45;
    ripplePool.spawn(p.x, WORLD.WATER_LEVEL + 0.02, p.z, 2.4, 0.8);
    particles.burst(new THREE.Vector3(p.x, WORLD.WATER_LEVEL + 0.2, p.z), new THREE.Color(0x9ab8d8), 8, 2.2, 0.6, 1);
    if (wadePlopCd <= 0) { wadePlopCd = 1.3; audio.stonePlop(0.9); }
  }

  const tracks = new Tracks(scene, 70);
  buildCliffPines(scene);
  const ibexHerd = buildIbexHerd(scene);
  const swifts = buildSwifts(scene);
  const swiftGroup = swifts.group, swiftMat = swifts.mat, swiftList = swifts.list;
  let ibexSeen = false, swiftSeen = false, swiftOp = 0;
  const bear = buildBear(scene);
  const bearVisit = { state: 'away', t: 0, cd: 25, bush: -1, seen: false, spawn: null };
  const mine = buildMine(scene, -70, -335);
  const cave = buildCave(scene);
  let caveSeen = false;
  const bats = buildBats(scene);
  let batOp = 0, mineSeen = false, batSeen = false;
  // ----- sky optics: the Brocken glory, lenticulars, and the morning roll -----
  const optics = (() => {
    // the glory: your own shadow on the fog, ringed in pale fire
    const cv = document.createElement('canvas');
    cv.width = 256; cv.height = 256;
    const c = cv.getContext('2d');
    const rings = [[118, 'rgba(120,160,255,0.5)'], [96, 'rgba(255,255,255,0.6)'], [76, 'rgba(255,150,140,0.45)']];
    for (const [r, col] of rings) {
      c.strokeStyle = col; c.lineWidth = 10;
      c.beginPath(); c.arc(128, 128, r, 0, Math.PI * 2); c.stroke();
    }
    c.fillStyle = 'rgba(70,80,100,0.75)';
    c.fillRect(96, 118, 52, 26);                                  // horse body
    c.fillRect(100, 140, 6, 26); c.fillRect(114, 140, 6, 26);     // legs
    c.fillRect(132, 140, 6, 26); c.fillRect(144, 140, 6, 26);
    c.fillRect(146, 100, 12, 22);                                 // neck and head
    c.fillRect(112, 92, 16, 28);                                  // rider body
    c.beginPath(); c.arc(120, 86, 9, 0, Math.PI * 2); c.fill();   // head
    c.fillRect(108, 78, 24, 4);                                   // hat
    const mat = new THREE.MeshBasicMaterial({ map: new THREE.CanvasTexture(cv), transparent: true, opacity: 0, depthWrite: false, fog: false, side: THREE.DoubleSide });
    const m = new THREE.Mesh(new THREE.PlaneGeometry(30, 30), mat);
    m.scale.set(1.9, 1.9, 1.9);   // read as a glory on a far fog bank
    m.visible = false;
    scene.add(m);
    // lenticulars: stacked saucers over the peak ring in a hard wind
    const lentMat = new THREE.MeshLambertMaterial({ color: 0xf2f5f8, transparent: true, opacity: 0, fog: false, depthWrite: false });
    const lent = new THREE.Group();
    for (let i = 0; i < 3; i++) {
      const s = new THREE.Mesh(new THREE.SphereGeometry(1, 12, 8), lentMat);
      s.scale.set(70 - i * 14, 7 - i * 1.2, 26 - i * 5);
      s.position.set(i * 12 - 10, 62 + i * 11, 0);
      lent.add(s);
    }
    lent.position.set(120, 0, -400);
    lent.visible = false;
    scene.add(lent);
    // the morning glory: one smooth roll across the valley at dawn
    const rollMat = new THREE.MeshLambertMaterial({ color: 0xf8fafc, transparent: true, opacity: 0 });
    const roll = new THREE.Mesh(new THREE.SphereGeometry(1, 14, 10), rollMat);
    roll.scale.set(95, 8, 22);
    roll.position.set(-320, 46, -180);
    roll.visible = false;
    scene.add(roll);
    return { mat, m, lentMat, lent, rollMat, roll };
  })();
  let spectreOp = 0, lentOp = 0, rollActive = false, rollT = 0, rollCd = 8;
  const rollFrom = new THREE.Vector3(), rollTo = new THREE.Vector3();
  let spectreSeen = false, lentSeen = false, rollSeen = false;

  // stable UI
  const coatListEl = document.getElementById('coat-list');
  COATS.forEach((c, i) => {
    const d = document.createElement('div');
    d.className = 'coat' + (i === currentCoat ? ' sel' : '');
    d.style.background = '#' + c.coat.toString(16).padStart(6, '0');
    d.innerHTML = '<span>' + c.name + '</span>';
    d.addEventListener('click', () => {
      applyCoat(i);
      unlockAch('stylist');
      coatListEl.querySelectorAll('.coat').forEach((el, j) => el.classList.toggle('sel', j === i));
    });
    coatListEl.appendChild(d);
  });
  document.getElementById('stable-close').addEventListener('click', () => {
    document.getElementById('stable').classList.add('hidden');
  });

  // ---------- side quest state ----------
  const sq = { active: false, step: 0, done: false };
  try {
    const s = JSON.parse(localStorage.getItem('longRideHome.sidequest') || 'null');
    if (s) { sq.active = s.active; sq.step = s.step; sq.done = s.done; }
  } catch (e) {}
  function saveSidequest() {
    try { localStorage.setItem('longRideHome.sidequest', JSON.stringify(sq)); } catch (e) {}
  }

  // ---------- world map (M) with fast travel ----------
  const wmCanvas = document.getElementById('worldmap-canvas');
  const wmCtx = wmCanvas.getContext('2d');
  const WM = { size: 640, scale: 640 / WORLD.SIZE };
  function w2m(x, z) { return [ (x + WORLD.HALF) * WM.scale, (z + WORLD.HALF) * WM.scale ]; }

  // ----- map pins: press-and-hold the map to leave yourself a mark -----
  let pins = [];
  try { const sp = localStorage.getItem('longRideHome.pins'); if (sp) pins = JSON.parse(sp); } catch (e) {}
  function savePins() { try { localStorage.setItem('longRideHome.pins', JSON.stringify(pins)); } catch (e) {} }
  function togglePin(wx, wz) {
    const i = pins.findIndex(p => Math.hypot(p.x - wx, p.z - wz) < 8);
    if (i >= 0) { pins.splice(i, 1); savePins(); return 'removed'; }
    if (pins.length >= 8) return 'full';
    pins.push({ x: Math.round(wx), z: Math.round(wz) });
    savePins();
    return 'added';
  }

  function drawWorldMap() {
    const c = wmCtx;
    // parchment base
    c.fillStyle = '#1a2416';
    c.fillRect(0, 0, WM.size, WM.size);
    // terrain shading by height (coarse grid)
    const cell = 8;
    for (let py = 0; py < WM.size; py += cell) {
      for (let px = 0; px < WM.size; px += cell) {
        const wx = px / WM.scale - WORLD.HALF, wz = py / WM.scale - WORLD.HALF;
        const h = terrainHeight(wx, wz);
        let col;
        if (h < WORLD.WATER_LEVEL + 1) col = '#2a5a78';
        else if (h > 26) col = '#5a564e';
        else if (h > 14) col = '#3e5a34';
        else col = '#33512c';
        c.fillStyle = col;
        c.fillRect(px, py, cell, cell);
      }
    }
    // river highlight
    c.strokeStyle = 'rgba(90, 170, 210, 0.8)'; c.lineWidth = 4;
    c.beginPath();
    for (let z = -WORLD.HALF; z <= WORLD.HALF; z += 15) {
      const rx = -10 + Math.sin(z * 0.01) * 30;
      const [px, py] = w2m(rx, z);
      z === -WORLD.HALF ? c.moveTo(px, py) : c.lineTo(px, py);
    }
    c.stroke();
    // meadow tint
    const [mx, my] = w2m(60, 220);
    c.fillStyle = 'rgba(232, 170, 120, 0.15)';
    c.beginPath(); c.arc(mx, my, 70 * WM.scale, 0, Math.PI * 2); c.fill();

    // landmarks
    c.textAlign = 'center';
    const labelBoxes = [];
    for (const lm of LANDMARKS) {
      const [px, py] = w2m(lm.x, lm.z);
      const known = discovered.has(lm.name);
      c.fillStyle = known ? '#e8b04a' : 'rgba(232,176,74,0.3)';
      c.beginPath(); c.arc(px, py, 5, 0, Math.PI * 2); c.fill();
      if (known) {
        c.font = '13px Georgia';
        const tw = c.measureText(lm.name).width;
        // stack colliding names upward with a leader line instead of overprinting
        const clash = yy => labelBoxes.some(b => Math.abs(b.y - yy) < 13 && Math.abs(b.x - px) < (b.w + tw) / 2);
        let ly = py - 10, leader = false;
        if (clash(ly)) {
          ly = py - 24; leader = true;
          if (clash(ly)) ly = py - 38;
          if (clash(ly)) ly = py + 22;
          if (clash(ly)) continue;   // every band taken — the dot alone reads
        }
        labelBoxes.push({ y: ly, x: px, w: tw });
        if (leader) {
          c.strokeStyle = 'rgba(240,232,216,0.35)'; c.lineWidth = 1;
          c.beginPath(); c.moveTo(px, py - 6); c.lineTo(px, ly + 4); c.stroke();
        }
        c.fillStyle = '#f0e8d8';
        c.strokeStyle = 'rgba(0,0,0,0.8)'; c.lineWidth = 3;
        c.strokeText(lm.name, px, ly);
        c.fillText(lm.name, px, ly);
      }
    }
    // campfires
    for (const f of campsys.fires) {
      const [px, py] = w2m(f.x, f.z);
      c.fillStyle = '#ff8830';
      c.beginPath(); c.arc(px, py, 3, 0, Math.PI * 2); c.fill();
    }
    // wishing stones: gold diamond once found, faint rune-glow dot before
    for (const s of wishStones) {
      const [px, py] = w2m(s.group.position.x, s.group.position.z);
      if (s.found) {
        c.fillStyle = '#ffe066';
        c.save(); c.translate(px, py); c.rotate(Math.PI / 4);
        c.fillRect(-3, -3, 6, 6); c.restore();
      } else {
        c.fillStyle = 'rgba(159, 232, 255, 0.4)';
        c.beginPath(); c.arc(px, py, 2.5, 0, Math.PI * 2); c.fill();
      }
    }
    // your pins: a white dot in an amber ring
    for (const p of pins) {
      const [px, py] = w2m(p.x, p.z);
      c.strokeStyle = '#e8b04a'; c.lineWidth = 1.5;
      c.beginPath(); c.arc(px, py, 6, 0, Math.PI * 2); c.stroke();
      c.fillStyle = '#ffffff';
      c.beginPath(); c.arc(px, py, 2.5, 0, Math.PI * 2); c.fill();
    }
    // notes found indicator (tiny)
    for (const n of noteMeshes) {
      if (n.taken) continue;
      const [px, py] = w2m(n.def.x, n.def.z);
      c.fillStyle = 'rgba(245, 217, 152, 0.5)';
      c.fillRect(px - 1.5, py - 1.5, 3, 3);
    }
    // objective
    const goto = currentGoto();
    if (goto) {
      const [px, py] = w2m(goto.x, goto.z);
      c.strokeStyle = '#ff6a4a'; c.lineWidth = 2;
      c.beginPath(); c.arc(px, py, 9 + Math.sin(performance.now() * 0.004) * 2, 0, Math.PI * 2); c.stroke();
    }
    // player
    const [px, py] = w2m(rider.pos.x, rider.pos.z);
    c.save();
    c.translate(px, py);
    c.rotate(-rider.heading + Math.PI);
    c.fillStyle = '#ffffff';
    c.beginPath(); c.moveTo(0, -8); c.lineTo(5.5, 6); c.lineTo(-5.5, 6); c.closePath(); c.fill();
    c.restore();
  }

  function toggleWorldMap() {
    const el = document.getElementById('worldmap');
    if (el.classList.contains('hidden')) { el.classList.remove('hidden'); drawWorldMap(); document.body.classList.add('map-open'); }
    else { el.classList.add('hidden'); document.body.classList.remove('map-open'); }
  }
  function closeWorldMap() { document.getElementById('worldmap').classList.add('hidden'); document.body.classList.remove('map-open'); }

  // press-and-hold (450 ms, little movement) drops or takes back a pin; the
  // suppress flag keeps the click that follows from also fast-travelling
  let pinDown = null, pinSuppress = false;
  wmCanvas.addEventListener('pointerdown', e => {
    pinDown = { x: e.clientX, y: e.clientY, t: performance.now() };
  });
  wmCanvas.addEventListener('pointerup', e => {
    if (!pinDown) return;
    const held = performance.now() - pinDown.t;
    const moved = Math.hypot(e.clientX - pinDown.x, e.clientY - pinDown.y);
    pinDown = null;
    if (held < 450 || moved > 8) return;
    const rect = wmCanvas.getBoundingClientRect();
    const mx = (e.clientX - rect.left) * (WM.size / rect.width);
    const my = (e.clientY - rect.top) * (WM.size / rect.height);
    const r = togglePin(mx / WM.scale - WORLD.HALF, my / WM.scale - WORLD.HALF);
    pinSuppress = true;
    if (r === 'added') showToast('A pin in the map — press-and-hold a pin again to take it back.', 3200);
    else if (r === 'removed') showToast('Pin taken back.', 2000);
    else if (r === 'full') showToast('Eight pins is all one saddlebag holds.', 3200);
    drawWorldMap();
  });
  wmCanvas.addEventListener('contextmenu', e => e.preventDefault());

  wmCanvas.addEventListener('click', e => {
    if (pinSuppress) { pinSuppress = false; return; }
    const rect = wmCanvas.getBoundingClientRect();
    const mx = (e.clientX - rect.left) * (WM.size / rect.width);
    const my = (e.clientY - rect.top) * (WM.size / rect.height);
    // fast travel to nearest discovered landmark within 30px
    let best = null, bestD = 30;
    for (const lm of LANDMARKS) {
      if (!discovered.has(lm.name)) continue;
      const [px, py] = w2m(lm.x, lm.z);
      const d = Math.hypot(mx - px, my - py);
      if (d < bestD) { bestD = d; best = lm; }
    }
    if (best) {
      rider.pos.set(best.x + 6, 0, best.z + 6);
      rider.pos.y = terrainHeight(rider.pos.x, rider.pos.z);
      camTarget.copy(rider.pos);
      closeWorldMap();
      audio.chime();
      particles.burst(new THREE.Vector3(rider.pos.x, rider.pos.y + 2, rider.pos.z), new THREE.Color(0x88ddff), 30, 5, 1.2, 0);
      showToast('Traveled to ' + best.name + '.');
    }
  });

  // ---------- photo mode ----------
  let photoMode = false;
  // film looks for the gallery: cycle with U while in photo mode
  const PHOTO_FILTERS = [
    { name: 'plain', css: '' },
    { name: 'golden hour', css: 'sepia(0.32) saturate(1.3) brightness(1.06)' },
    { name: 'moonlit', css: 'saturate(0.72) brightness(1.14) contrast(1.08)' },
    { name: 'storybook', css: 'saturate(1.4) contrast(1.14) sepia(0.1)' },
    { name: 'silverprint', css: 'grayscale(1) contrast(1.12) brightness(1.04)' }
  ];
  let photoFilter = 0;
  function updatePhotoHint() {
    const h = document.querySelector('#photomode .hint');
    if (h) h.textContent = isTouch
      ? 'Photo mode — drag to look · ◯ shutter · POSE · FILTER: ' + PHOTO_FILTERS[photoFilter].name + ' · THIRDS · ✕ to exit · the world keeps moving'
      : 'Photo mode — drag to look · F to capture · U filter: ' + PHOTO_FILTERS[photoFilter].name
        + ' · 1 head high / 2 grazing / 3 to the camera · I thirds · P or Esc to exit · the world keeps moving';
  }
  const POSE_LABELS = {
    proud: 'Head high, chest out — the portrait pose.',
    graze: 'Nose to the grass, pretending this is all about lunch.',
    turn: 'Ears pricked, looking straight into the lens.'
  };
  let photoPose = null;
  function setPhotoPose(p) {
    photoPose = p;
    rider.pose = p;
    if (p) showToast('Pose — ' + POSE_LABELS[p], 2600);
  }
  rider.pose = null;
  let photoGridOn = false;
  // the grid must sit above the world canvas, and #hud fades to opacity 0 in
  // photo mode — lift it out of #hud the same way photo-touch is lifted out
  document.body.appendChild(document.getElementById('photo-grid'));
  function togglePhotoGrid() {
    photoGridOn = !photoGridOn;
    document.getElementById('photo-grid').classList.toggle('hidden', !photoGridOn);
    showToast(photoGridOn ? 'Thirds over the frame — compose on the lines.' : 'Grid down — just the valley.', 2600);
  }

  function setPhotoMode(on) {
    if (on) unlockAch('photographer');
    photoMode = on;
    if (!on) {
      setPhotoPose(null);
      if (photoGridOn) { photoGridOn = false; document.getElementById('photo-grid').classList.add('hidden'); }
    }
    document.getElementById('photomode').classList.toggle('hidden', !on);
    document.getElementById('hud').style.opacity = on ? '0' : '1';
    // on touch the steering bar swaps for the shutter cluster over a still scene
    if (isTouch) {
      document.getElementById('touch').classList.toggle('hidden', on);
      document.getElementById('photo-touch').classList.toggle('hidden', !on);
      // the ☰ chip lives outside #hud, so #hud's fade cannot hide it — hide it here
      document.getElementById('menu-btn').classList.toggle('hidden', on);
      document.getElementById('menu-sheet').classList.remove('open');
    }
    // photo mode frames the world — a world map left open over it ruins the shot
    if (on) { camYawOffset = 0; updatePhotoHint(); closeWorldMap(); }
    refreshStaminaVis();
  }

  // ---------- photo captures: F in photo mode snaps the canvas into a gallery ----------
  const photos = [];   // { url, when, caption } newest first
  const PHOTO_KEY = 'longRideHome.photos.v1';
  let pendingCapture = false;
  function timeWord(t) {
    if (t >= 0.2 && t < 0.3) return 'dawn';
    if (t >= 0.3 && t < 0.45) return 'morning';
    if (t >= 0.45 && t < 0.62) return 'midday';
    if (t >= 0.62 && t < 0.78) return 'dusk';
    return 'night';
  }
  // where in the valley a photo was taken, so a saved one still remembers
  function placeCaption() {
    let best = null, bestD = 1e9;
    for (const L of LANDMARKS) {
      const d = active().distanceTo(L.x, L.z);
      if (d < L.r && d < bestD) { bestD = d; best = L.name; }
    }
    return (best || 'the open valley') + ' · ' + season + ' · ' + timeWord(dayNight.time);
  }
  function persistPhotos() {
    const slim = photos.map(p => ({ url: p.url, when: p.whenMs, caption: p.caption }));
    try {
      localStorage.setItem(PHOTO_KEY, JSON.stringify(slim));
    } catch (e) {
      // quota: the oldest postcards are the cheapest to lose
      if (photos.length > 1) {
        photos.pop();
        try { localStorage.setItem(PHOTO_KEY, JSON.stringify(photos.map(p => ({ url: p.url, when: p.whenMs, caption: p.caption })))); } catch (e2) {}
      }
    }
  }
  try {
    const saved = JSON.parse(localStorage.getItem(PHOTO_KEY) || '[]');
    if (Array.isArray(saved)) {
      for (const p of saved) {
        if (p && typeof p.url === 'string' && p.url.indexOf('data:image') === 0) {
          photos.push({ url: p.url, when: new Date(p.when || Date.now()), whenMs: p.when || Date.now(), caption: p.caption || '' });
        }
      }
    }
  } catch (e) {}
  function capturePhoto(auto, capOverride) {
    renderer.render(scene, camera);   // ensure the buffer is fresh before reading it
    const src = renderer.domElement;
    // persist a downscaled copy: full-res PNGs blow the storage quota after a
    // couple of captures, and a gallery that empties on reload feels broken
    const c = document.createElement('canvas');
    const w = 960;
    c.width = w;
    c.height = Math.max(1, Math.round(src.height * (w / src.width)));
    const ctx2 = c.getContext('2d');
    ctx2.filter = PHOTO_FILTERS[photoFilter].css || 'none';
    ctx2.drawImage(src, 0, 0, c.width, c.height);
    ctx2.filter = 'none';
    photos.unshift({ url: c.toDataURL('image/jpeg', 0.8), when: new Date(), whenMs: Date.now(), caption: capOverride || placeCaption() });
    if (photos.length > 8) photos.pop();
    persistPhotos();
    if (auto) return;   // the dusk files it quietly; the trigger carries the toast
    const fl = $('flash');
    if (fl) {
      fl.style.transition = 'none'; fl.style.opacity = '0.85';
      requestAnimationFrame(() => requestAnimationFrame(() => { fl.style.transition = 'opacity 0.6s ease-out'; fl.style.opacity = '0'; }));
    }
    if (photoPose) unlockAch('portrait');
    audio.chime();
    showToast('📷 Captured — press Y to open your gallery.', 2600);
  }
  function toggleGallery() {
    const el = document.getElementById('photo-gallery');
    if (!el.classList.contains('hidden')) { el.classList.add('hidden'); return; }
    const grid = document.getElementById('gallery-grid');
    grid.innerHTML = '';
    if (photos.length === 0) {
      grid.innerHTML = '<div class="empty">No photos yet. Enter photo mode (P) and press F to capture the valley.</div>';
    } else {
      photos.forEach((p, i) => {
        const fig = document.createElement('figure');
        fig.className = 'shot';
        const img = document.createElement('img');
        img.src = p.url;
        img.title = p.when.toLocaleString();
        img.addEventListener('click', () => {
          const a = document.createElement('a');
          a.href = p.url;
          a.download = 'long-ride-home-' + (photos.length - i) + '.jpg';
          a.click();
        });
        const cap = document.createElement('figcaption');
        // the caption's last word is the in-game sky; the real clock gets a seam
        cap.textContent = (p.caption ? p.caption + ' · ' : '') + 'shot at ' + p.when.toLocaleTimeString();
        fig.appendChild(img);
        fig.appendChild(cap);
        grid.appendChild(fig);
      });
    }
    el.classList.remove('hidden');
  }

  // ---------- FX systems ----------
  const particles = new Particles(scene);
  const weather = new Weather(scene);
  const dayNight = new DayNight(scene, skyParts.sky, skyParts.sun, skyParts.amb, scene.fog);
  dayNight._camera = camera;
  const birds = new Birds(scene, 6);
  const eagle = new Eagle(scene);
  eagle.onScared = () => unlockAch('eagleseye');
  const fireflies = new Fireflies(scene, 150);
  const lanternSwarm = new LanternSwarm(scene, 8);
  const _lanternVec = new THREE.Vector3();
  const motes = new Motes(scene, 320);
  const aurora = new Aurora(scene);
  const shootingStars = new ShootingStars(scene);
  const storm = new Storm(scene);
  const bolt = new LightningBolt(scene);
  // summer storms also drop hail: beads skipping off the hard ground
  const hail = new Hail(scene);
  let hailSeen = false, hailSeenT = 0;
  const wagon = new Wagon(scene, ROAD_PATHS[0]);
  // the market cart: first light on the east trail, the hollow's stall opening at nine
  const dawnWagon = new Wagon(scene, ROAD_PATHS[1], [0.20, 0.30]);
  // the wolfwood edge keeps something that watches: three pairs of eyes
  const watchEyes = new WatchEyes(scene, [[-152, 38], [-196, 84], [-170, 96]]);
  let eyesSeen = false;

  // is this spot on a road ribbon? the hoof's answer depends on the ground
  function nearRoad(x, z) {
    for (const path of ROAD_PATHS) {
      for (let i = 0; i < path.length - 1; i++) {
        const x0 = path[i][0], z0 = path[i][1], x1 = path[i + 1][0], z1 = path[i + 1][1];
        const dx = x1 - x0, dz = z1 - z0;
        const t = Math.max(0, Math.min(1, ((x - x0) * dx + (z - z0) * dz) / (dx * dx + dz * dz)));
        if (Math.hypot(x - (x0 + dx * t), z - (z0 + dz * t)) < 2.6) return true;
      }
    }
    return false;
  }
  const kingfisher = new Kingfisher(scene, ripplePool, [
    { x: riverCenterX(-80) - 10, z: -80 },
    { x: riverCenterX(120) + 10, z: 120 },
    { x: riverCenterX(420) - 10, z: 420 }
  ]);
  const biscuit = buildDog(scene);

  // ----- Biscuit digs: the valley keeps a pocket full of small stories -----
  const TREASURES = [
    { id: 'arrowhead', name: 'a polished arrowhead', line: 'A polished arrowhead — someone held this, long ago, and threw it true.', color: 0x8a9a9a, geo: 'flat' },
    { id: 'glass', name: 'a shard of sea glass', line: 'A shard of sea glass, rounded soft as a worry.', color: 0x66c8b8, geo: 'flat' },
    { id: 'button', name: 'a brass button', line: 'A brass button off somebody’s good coat.', color: 0xc8a24a, geo: 'disc' },
    { id: 'agate', name: 'a banded agate', line: 'A banded agate, from the river, if rivers ever had a sea.', color: 0x9a7ab0, geo: 'ball' },
    { id: 'whistle', name: 'a tin whistle', line: 'A tin whistle, still sweet in the key of nothing.', color: 0xb8c0c8, geo: 'stick' },
    { id: 'antler', name: 'a shed antler tip', line: 'A shed antler tip, worn smooth by many winters.', color: 0xd8cbb0, geo: 'spike' }
  ];
  let foundTreasures = new Set();
  try { for (const id of JSON.parse(localStorage.getItem('longRideHome.treasures') || '[]')) foundTreasures.add(id); } catch (e) {}
  let buried = null;
  let digT = 0;
  const digPrev = new THREE.Vector3();
  function spawnTreasure(x, z) {
    const pool = TREASURES.filter(d => !foundTreasures.has(d.id));
    if (!pool.length) return null;
    const def = pool[Math.floor(Math.random() * pool.length)];
    let geo;
    if (def.geo === 'flat') geo = new THREE.CylinderGeometry(0.22, 0.22, 0.06, 6);
    else if (def.geo === 'disc') geo = new THREE.CylinderGeometry(0.16, 0.16, 0.05, 10);
    else if (def.geo === 'ball') geo = new THREE.SphereGeometry(0.14, 8, 6);
    else if (def.geo === 'stick') geo = new THREE.BoxGeometry(0.08, 0.08, 0.5);
    else geo = new THREE.ConeGeometry(0.09, 0.4, 5);
    const mesh = new THREE.Mesh(geo, new THREE.MeshLambertMaterial({ color: def.color, emissive: def.color, emissiveIntensity: 0.25 }));
    mesh.position.set(x, terrainHeight(x, z) + 0.12, z);
    mesh.rotation.y = Math.random() * Math.PI;
    scene.add(mesh);
    buried = { def, mesh };
    unlockAch('digsites');
    return buried;
  }
  function collectTreasure() {
    foundTreasures.add(buried.def.id);
    try { localStorage.setItem('longRideHome.treasures', JSON.stringify([...foundTreasures])); } catch (e) {}
    showToast('Biscuit drops it at your boot — ' + buried.def.line, 5200, true);
    if (foundTreasures.size === TREASURES.length) {
      unlockAch('treasurehunter');
      showToast('Six small treasures, all of them — the valley has been keeping a pocket full of stories.', 6000, true);
    }
    scene.remove(buried.mesh);
    buried = null;
  }
  // Biscuit on commission: once asked, he walks with you (persists between rides)
  let dogFollowing = false;
  try { dogFollowing = localStorage.getItem('longRideHome.dog') === '1'; } catch (e) {}
  biscuit.following = dogFollowing;

  // ----- saplings: plant one and the valley keeps growing it for you -----
  const SAP_MAX = 6;
  const saplings = [];
  try { for (const s of JSON.parse(localStorage.getItem('longRideHome.saplings') || '[]')) saplings.push(s); } catch (e) {}
  const sapGroup = new THREE.Group();
  scene.add(sapGroup);
  const sapTrunkMat = new THREE.MeshLambertMaterial({ color: 0x6a4a30 });
  const sapGlowTex = (() => {
    const c = document.createElement('canvas'); c.width = c.height = 64;
    const x = c.getContext('2d');
    const gr = x.createRadialGradient(32, 32, 0, 32, 32, 32);
    gr.addColorStop(0, 'rgba(214,240,190,0.8)');
    gr.addColorStop(1, 'rgba(214,240,190,0)');
    x.fillStyle = gr; x.fillRect(0, 0, 64, 64);
    return new THREE.CanvasTexture(c);
  })();
  function sapScale(s) { return 0.22 + 0.78 * Math.min(1, Math.max(0, (rideDays - s.d) / 5)); }
  function saveSaplings() {
    try { localStorage.setItem('longRideHome.saplings', JSON.stringify(saplings.map(s => ({ x: +s.x.toFixed(1), z: +s.z.toFixed(1), d: s.d, seen: s.seen })))); } catch (e) {}
  }
  function buildSap(s) {
    const g = new THREE.Group();
    const trunk = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.08, 1, 6), sapTrunkMat);
    trunk.position.y = 0.5;
    g.add(trunk);
    const leafMat = new THREE.MeshLambertMaterial({ color: 0x4f7a3a });
    const c1 = new THREE.Mesh(new THREE.ConeGeometry(0.5, 0.9, 7), leafMat);
    c1.position.y = 1.2;
    const c2 = new THREE.Mesh(new THREE.ConeGeometry(0.36, 0.7, 7), leafMat);
    c2.position.y = 1.75;
    g.add(c1); g.add(c2);
    const spr = new THREE.Sprite(new THREE.SpriteMaterial({ map: sapGlowTex, transparent: true, opacity: 0, depthWrite: false, blending: THREE.AdditiveBlending }));
    spr.scale.set(2.4, 2.4, 1);
    spr.position.y = 1.3;
    g.add(spr);
    g.position.set(s.x, terrainHeight(s.x, s.z), s.z);
    g.scale.setScalar(sapScale(s));
    sapGroup.add(g);
    s.mesh = g; s.leafMat = leafMat; s.cones = [c1, c2]; s.spr = spr;
    if (s.seen == null) s.seen = sapScale(s);
  }
  let sapGrewToast = 0;
  for (const s of saplings) {
    const grew = sapScale(s) - s.seen;
    buildSap(s);
    if (grew > 0.35) sapGrewToast = Math.max(sapGrewToast, grew);
  }
  for (const s of saplings) s.seen = sapScale(s);
  saveSaplings();
  if (sapGrewToast > 0) {
    setTimeout(() => showToast('A sapling you planted has grown while you were away — the valley kept its promise.', 5200, true), 3500);
  }
  function updateSaplings(dt, night) {
    for (const s of saplings) {
      s.mesh.scale.setScalar(sapScale(s));
      const bare = season === 'winter';
      s.cones.forEach(c => { c.visible = !bare; });
      s.leafMat.color.setHex(season === 'autumn' ? 0xc07830 : season === 'spring' ? 0x8fbf6f : 0x4f7a3a);
      s.spr.material.opacity = night * 0.3 * (0.8 + 0.2 * Math.sin(performance.now() * 0.001 + s.x));
    }
  }

  // ----- benches: build one at a vista so the view keeps its visitors -----
  const BENCH_MAX = 4;
  const benches = [];
  try { for (const b of JSON.parse(localStorage.getItem('longRideHome.benches') || '[]')) benches.push(b); } catch (e) {}
  const benchMat = new THREE.MeshLambertMaterial({ color: 0x7a5a3a });
  function saveBenches() { try { localStorage.setItem('longRideHome.benches', JSON.stringify(benches)); } catch (e) {} }
  function buildBench(b) {
    const g = new THREE.Group();
    const seat = new THREE.Mesh(new THREE.BoxGeometry(1.4, 0.09, 0.45), benchMat);
    seat.position.y = 0.45;
    g.add(seat);
    const back = new THREE.Mesh(new THREE.BoxGeometry(1.4, 0.5, 0.08), benchMat);
    back.position.set(0, 0.75, -0.2);
    back.rotation.x = -0.12;
    g.add(back);
    for (const sx of [-0.6, 0.6]) {
      const leg = new THREE.Mesh(new THREE.BoxGeometry(0.09, 0.45, 0.4), benchMat);
      leg.position.set(sx, 0.225, 0);
      g.add(leg);
    }
    const snowMat = benchMat.clone();
    snowMat.color.setHex(0xeef4f8);
    snowMat.transparent = true;
    snowMat.opacity = 0;
    const snow = new THREE.Mesh(new THREE.BoxGeometry(1.42, 0.07, 0.47), snowMat);
    snow.position.y = 0.53;
    g.add(snow);
    g.position.set(b.x, terrainHeight(b.x, b.z), b.z);
    g.rotation.y = b.yaw;
    scene.add(g);
    b.mesh = g;
    b.snowMesh = snow;
  }
  benches.forEach(buildBench);

  // ----- wayfinding signposts: the valley keeps its directions in wood -----
  const SIGNS = [
    buildWaySignpost(scene, 10, 314, [
      { name: 'Emberstead', x: 0, z: 300 },
      { name: "Grandpa's Marker", x: 60, z: -140 },
      { name: 'The Blue Spring', x: 220, z: 180 }
    ]),
    buildWaySignpost(scene, 48, -126, [
      { name: 'The Wolfwood', x: -180, z: 60 },
      { name: 'The Old Mine', x: -70, z: -335 },
      { name: "Grandpa's Marker", x: 60, z: -140 }
    ]),
    buildWaySignpost(scene, -158, 42, [
      { name: "Mara's Cabin", x: cabin.x, z: cabin.z },
      { name: 'The Old Mine', x: -70, z: -335 },
      { name: 'Emberstead', x: 0, z: 300 }
    ])
  ];
  const signRead = new Set();
  let signDone = false;
  let koiDwell = 0, koiSeen = false;
  let sitSnowT = 0, snowCoverNow = 0;
  const signSnowMats = SIGNS.map(sg => sg.capSnowMat);
  // the old leaning post in the village counts as a signpost too
  const SIGN_READ_POINTS = SIGNS.concat([{ x: 8, z: 285 }]);

  // ----- sitting: a bench earns its visitors -----
  // The bench build promise said "it will keep its visitors" — this is the
  // visit. Off the horse, onto the seat, camera over the shoulder into the
  // view the bench faces; the valley keeps living around you until you move.
  const sit = { active: false, b: null, t: 0, ach: false };
  const SIT_EYE = new THREE.Vector3();
  const sitter = (() => {
    const g = new THREE.Group();
    const jacket = new THREE.MeshLambertMaterial({ color: 0x7a3030 });
    const skin = new THREE.MeshLambertMaterial({ color: 0xc8a080 });
    const denim = new THREE.MeshLambertMaterial({ color: 0x3a4a5a });
    const hatM = new THREE.MeshLambertMaterial({ color: 0x3a2a1a });
    const add = (mesh, x, y, z) => { mesh.position.set(x, y, z); g.add(mesh); };
    add(new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.16, 0.5), denim), 0, 0.58, 0.2);
    add(new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.42, 0.16), denim), -0.14, 0.28, 0.42);
    add(new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.42, 0.16), denim), 0.14, 0.28, 0.42);
    add(new THREE.Mesh(new THREE.BoxGeometry(0.5, 0.6, 0.28), jacket), 0, 0.96, 0);
    add(new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.12, 0.44), jacket), -0.26, 0.72, 0.16);
    add(new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.12, 0.44), jacket), 0.26, 0.72, 0.16);
    add(new THREE.Mesh(new THREE.SphereGeometry(0.21, 10, 8), skin), 0, 1.44, 0);
    add(new THREE.Mesh(new THREE.CylinderGeometry(0.3, 0.3, 0.04, 10), hatM), 0, 1.56, 0);
    add(new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.2, 0.18, 10), hatM), 0, 1.65, 0);
    const snowMat = new THREE.MeshLambertMaterial({ color: 0xeef4f8, transparent: true, opacity: 0 });
    const hatSnow = new THREE.Mesh(new THREE.SphereGeometry(0.21, 8, 6), snowMat);
    hatSnow.scale.set(1, 0.45, 1);
    hatSnow.position.set(0, 1.72, 0);
    const shSnow = new THREE.Mesh(new THREE.BoxGeometry(0.52, 0.06, 0.3), snowMat);
    shSnow.position.set(0, 1.28, 0);
    g.add(hatSnow, shSnow);
    g.userData.snowMat = snowMat;
    g.visible = false;
    scene.add(g);
    return g;
  })();
  // sitting is a postcard moment: the desktop key-list would sit across the
  // sitter's lower half, so it fades away while you sit and returns when you rise
  const hintEl = document.getElementById('controls-hint');
  function setHintFaded(on) {
    if (!hintEl) return;
    hintEl.style.transition = 'opacity .45s ease';
    hintEl.style.opacity = on ? '0' : '';
  }
  function startSit() {
    let nb = null, nd = 99;
    for (const b of benches) {
      const d = Math.hypot(rider.pos.x - b.x, rider.pos.z - b.z);
      if (d < nd) { nd = d; nb = b; }
    }
    if (!nb || nd > 2.6) return;
    sit.active = true; sit.b = nb; sit.t = 0; sit.ach = false;
    rider.speed = 0;
    rider.heading = nb.yaw;
    horse.group.visible = false;
    sitter.position.set(nb.x, terrainHeight(nb.x, nb.z), nb.z);
    sitter.rotation.y = nb.yaw;
    sitter.visible = true;
    audio.chime();
    setHintFaded(true);
    showToast('You sit. The valley goes on breathing around you, and for once nothing is asked of you.', 5200, true);
  }
  function endSit() {
    if (!sit.active) return;
    sit.active = false;
    horse.group.visible = true;
    sitter.visible = false;
    setHintFaded(false);
  }

  // ----- the weeping willow and the moored skiff, south-west shore of the pool -----
  const WILL = { x: 217.9, z: 177.9 };
  let willSeen = false, willShadeDone = false;
  const willow = (() => {
    const g = new THREE.Group();
    g.position.set(WILL.x, terrainHeight(WILL.x, WILL.z), WILL.z);
    const bark = new THREE.MeshLambertMaterial({ color: 0x5a4632 });
    const trunk = new THREE.Mesh(new THREE.CylinderGeometry(0.45, 0.85, 4.6, 7), bark);
    trunk.position.y = 2.3; trunk.rotation.z = 0.08;
    g.add(trunk);
    const leafMat = new THREE.MeshLambertMaterial({ color: 0x7d9b57 });
    const crown = new THREE.Mesh(new THREE.SphereGeometry(2.6, 10, 8), leafMat);
    crown.scale.set(1.15, 0.62, 1.15); crown.position.y = 4.9;
    g.add(crown);
    const strands = [];
    const leafMat2 = new THREE.MeshLambertMaterial({ color: 0x93b061 });
    // clumps at the strand roots break the balloon silhouette of the crown
    const clumpGeo = new THREE.SphereGeometry(0.55, 7, 6);
    for (let i = 0; i < 9; i++) {
      const a = (i / 9) * Math.PI * 2;
      const clump = new THREE.Mesh(clumpGeo, leafMat2);
      clump.scale.set(1.3, 0.7, 1.3);
      clump.position.set(Math.cos(a) * 1.7, 4.35 - (i % 3) * 0.25, Math.sin(a) * 1.7);
      g.add(clump);
    }
    for (let i = 0; i < 60; i++) {
      const a = (i / 60) * Math.PI * 2 + Math.random() * 0.1;
      const rr = 1.5 + Math.random() * 1.6;
      const len = 2.4 + Math.random() * 1.6;
      const piv = new THREE.Group();
      piv.position.set(Math.cos(a) * rr, 4.5 - Math.random() * 0.5, Math.sin(a) * rr);
      // flare the curtain outward so the strands read as a weeping veil;
      // per-strand variance keeps it from reading as a uniform mop
      const m = 0.15 + Math.random() * 0.35;
      piv.rotation.x = Math.sin(a) * m;
      piv.rotation.z = -Math.cos(a) * m;
      const strand = new THREE.Mesh(
        new THREE.ConeGeometry(0.035 + Math.random() * 0.025, len, 4),
        i % 2 ? leafMat2 : leafMat);
      strand.rotation.x = Math.PI; // the tip hangs down
      strand.position.y = -len / 2;
      piv.add(strand);
      g.add(piv);
      strands.push({ piv, ph: Math.random() * 6.28, bx: piv.rotation.x, bz: piv.rotation.z });
    }
    scene.add(g);
    return { group: g, strands };
  })();
  // the skiff: moored a stroke off the shore, under the willow's eye
  const skiff = (() => {
    const g = new THREE.Group();
    g.position.set(219.0, POND.y + 0.12, 178.9);
    g.rotation.y = -0.8;
    g.scale.setScalar(0.55); // a moored canoe, sized for the spring pool
    const hullMat = new THREE.MeshLambertMaterial({ color: 0x6b4a30 });
    const hull = new THREE.Mesh(new THREE.SphereGeometry(1, 12, 8), hullMat);
    hull.scale.set(0.75, 0.34, 1.9);
    g.add(hull);
    const inner = new THREE.Mesh(new THREE.SphereGeometry(0.92, 10, 6), new THREE.MeshLambertMaterial({ color: 0x3c2a1c }));
    inner.scale.set(0.62, 0.26, 1.72); inner.position.y = 0.09;
    g.add(inner);
    for (const zz of [-0.7, 0.5]) {
      const seat = new THREE.Mesh(new THREE.BoxGeometry(1.1, 0.07, 0.3), hullMat);
      seat.position.set(0, 0.22, zz);
      g.add(seat);
    }
    scene.add(g);
    return g;
  })();

  // ----- the pool keeps its own sky: star reflections on still water -----
  const STARREF_N = 42;
  const starRefGeo = new THREE.BufferGeometry();
  const srPos = new Float32Array(STARREF_N * 3);
  for (let i = 0; i < STARREF_N; i++) {
    const a = Math.random() * Math.PI * 2, r = Math.sqrt(Math.random()) * 1.9;
    srPos[i * 3] = POND.x + Math.cos(a) * r;
    srPos[i * 3 + 1] = POND.y - 0.04;
    srPos[i * 3 + 2] = POND.z + Math.sin(a) * r;
  }
  starRefGeo.setAttribute('position', new THREE.BufferAttribute(srPos, 3));
  const starRefMat = new THREE.PointsMaterial({
    color: 0xcfe0f4, size: 0.05, transparent: true, opacity: 0,
    depthWrite: false, blending: THREE.AdditiveBlending, fog: false,
  });
  const starRefs = new THREE.Points(starRefGeo, starRefMat);
  scene.add(starRefs);
  let stillT = 0, stillDone = false;

  // ----- winter play: snowballs, and ice that catches the light -----
  const SPARK_N = 120;
  let snowBall = 0, snowDone = false, ballFlight = null;
  const snowMesh = new THREE.Mesh(new THREE.SphereGeometry(0.09, 8, 6),
    new THREE.MeshLambertMaterial({ color: 0xf4f8fb }));
  snowMesh.visible = false;
  scene.add(snowMesh);
  const sparkGeo = new THREE.BufferGeometry();
  const spPos = new Float32Array(SPARK_N * 3);
  {
    let i = 0;
    for (const h of village.houses.slice(0, 6)) {
      const fp = BUILD_FOOTPRINTS.find(b => Math.abs(b.x - h.x) < 0.01 && Math.abs(b.z - h.z) < 0.01);
      const rim = 1.104 * (fp ? Math.max(fp.hw, fp.hd) : 2) - 0.15;
      for (let k = 0; k < 10; k++) {
        spPos[i * 3] = h.x - 1.2 + Math.random() * 2.4;
        spPos[i * 3 + 1] = h.y + 4.7 + Math.random() * 0.5;
        spPos[i * 3 + 2] = h.z + rim - Math.random() * 0.3;
        i++;
      }
      for (let k = 0; k < 10; k++) {
        spPos[i * 3] = h.x - 1.4 + Math.random() * 2.8;
        spPos[i * 3 + 1] = h.y + 0.2 + Math.random() * 0.5;
        spPos[i * 3 + 2] = h.z + (fp ? fp.hd : 2) + 0.2 + Math.random() * 0.3;
        i++;
      }
    }
  }
  sparkGeo.setAttribute('position', new THREE.BufferAttribute(spPos, 3));
  const sparkMat = new THREE.PointsMaterial({
    color: 0xeaf6ff, size: 0.045, transparent: true, opacity: 0,
    depthWrite: false, blending: THREE.AdditiveBlending, fog: false,
  });
  const sparks = new THREE.Points(sparkGeo, sparkMat);
  scene.add(sparks);
  window.addEventListener('keydown', e => {
    if (e.code !== 'KeyO' || e.repeat) return;
    if (state.mode === 'title' || photoMode || wolfMode) return;
    if (season !== 'winter') { showToast('The ground is too dry for snowballs — come back in winter.', 2600); return; }
    if (ballFlight) return;
    const dg = biscuit.group.position;
    if (snowBall >= 0.99) {
      if (Math.hypot(dg.x - rider.pos.x, dg.z - rider.pos.z) > 20) {
        showToast('Biscuit is too far for a fair fight.', 2200);
        return;
      }
      ballFlight = { from: { x: rider.pos.x, y: rider.pos.y + 1.2, z: rider.pos.z }, to: { x: dg.x, y: terrainHeight(dg.x, dg.z) + 0.2, z: dg.z }, t: 0 };
      snowBall = 0;
      snowMesh.visible = true;
      showToast('You loose the snowball at Biscuit.', 2200);
    } else {
      snowBall = Math.min(1, snowBall + 0.34);
      if (snowBall >= 0.99) showToast('A snowball the size of your fist — throw it at someone who loves you.', 3200, true);
    }
  });

  // ----- the orchard on the south slope: blossom, fruit, and bare winter -----
  const ORCHARD = { x: 140, z: 240 };
  const orchard = (() => {
    const trunkMat = new THREE.MeshLambertMaterial({ color: 0x5a4632 });
    const canopyMat = new THREE.MeshLambertMaterial({ color: 0x5a8f4a });
    const dotMat = new THREE.MeshLambertMaterial({ color: 0xc03028 });
    const trunkGeo = new THREE.CylinderGeometry(0.25, 0.35, 2.2, 6);
    const canopyGeo = new THREE.SphereGeometry(1.8, 9, 7);
    const dotGeo = new THREE.SphereGeometry(0.09, 6, 5);
    const trees = [];
    const apples = [];
    const spots = [[134, 234], [141, 236], [148, 240], [136, 242], [144, 244], [150, 232], [130, 240]];
    for (const [tx, tz] of spots) {
      const gy = terrainHeight(tx, tz);
      const trunk = new THREE.Mesh(trunkGeo, trunkMat);
      trunk.position.set(tx, gy + 1.1, tz);
      scene.add(trunk);
      const canopy = new THREE.Mesh(canopyGeo, canopyMat);
      canopy.scale.set(1, 0.85, 1);
      canopy.position.set(tx, gy + 2.9, tz);
      scene.add(canopy);
      const tree = { x: tx, z: tz, y: gy, canopy };
      trees.push(tree);
      for (let i = 0; i < 6; i++) {
        const a = (i / 6) * Math.PI * 2 + Math.random() * 0.5;
        const r = 1.3 + Math.random() * 0.5;
        const dot = new THREE.Mesh(dotGeo, dotMat);
        const home = new THREE.Vector3(
          tx + Math.cos(a) * r, gy + 2.9 + (Math.random() - 0.3) * 1.1, tz + Math.sin(a) * r);
        dot.position.copy(home);
        scene.add(dot);
        apples.push({ mesh: dot, home, state: 'hang', vy: 0, fade: 0 });
      }
    }
    return { trees, apples, canopyMat, dotMat };
  })();
  let orchardDone = false;
  let squirrelDone = false;
  let carriedApple = false;

  // ----- squirrels live in the orchard crowns and ride the branches between them -----
  function placeSquirrel(s, tree) {
    s.g.position.set(tree.x + 0.5, tree.y + 4.5, tree.z + 0.4);
    s.heading = Math.random() * Math.PI * 2;
    s.g.rotation.y = s.heading;
  }
  function squirrelHop(s, tree) {
    s.from.copy(s.g.position);
    s.to.set(tree.x + 0.5, tree.y + 4.5, tree.z + 0.4);
    s.dest = tree;
    s.heading = Math.atan2(-(s.to.z - s.from.z), s.to.x - s.from.x);
    s.state = 'hop'; s.hop = 1; s.t = 6 + Math.random() * 7;
  }
  const squirrels = (() => {
    const bodyMat = new THREE.MeshLambertMaterial({ color: 0xa86038 });
    const tailMat = new THREE.MeshLambertMaterial({ color: 0xc07848 });
    const list = [];
    for (let i = 0; i < 2; i++) {
      const g = new THREE.Group();
      const body = new THREE.Mesh(new THREE.SphereGeometry(0.14, 8, 7), bodyMat);
      body.scale.set(0.9, 1.25, 0.8);
      body.position.y = 0.16;
      g.add(body);
      const head = new THREE.Mesh(new THREE.SphereGeometry(0.1, 8, 6), bodyMat);
      head.position.set(0.1, 0.36, 0);
      g.add(head);
      const ear = new THREE.Mesh(new THREE.ConeGeometry(0.03, 0.08, 5), bodyMat);
      ear.position.set(0.08, 0.46, 0.05);
      g.add(ear);
      const ear2 = ear.clone(); ear2.position.z = -0.05;
      g.add(ear2);
      const tail = new THREE.Mesh(new THREE.SphereGeometry(0.13, 8, 7), tailMat);
      tail.scale.set(0.55, 1.5, 0.55);
      tail.position.set(-0.16, 0.26, 0);
      tail.rotation.z = 0.45;
      g.add(tail);
      g.visible = false;
      scene.add(g);
      const s = { g, tail, tree: orchard.trees[i === 0 ? 1 : 4], state: 'perch', t: 4 + Math.random() * 6,
        ph: Math.random() * 6, from: new THREE.Vector3(), to: new THREE.Vector3(), dest: null, hop: 0, heading: 0 };
      placeSquirrel(s, s.tree);
      list.push(s);
    }
    return list;
  })();

  // ----- snails come out with the rain and leave with the drying -----
  const snails = (() => {
    const bodyMat = new THREE.MeshLambertMaterial({ color: 0xc8b898 });
    const shellMat = new THREE.MeshLambertMaterial({ color: 0x9a7a52 });
    const ringMat = new THREE.MeshLambertMaterial({ color: 0x7a5c3a });
    const list = [];
    for (let i = 0; i < 5; i++) {
      const g = new THREE.Group();
      const body = new THREE.Mesh(new THREE.SphereGeometry(0.09, 8, 6), bodyMat);
      body.scale.set(2.0, 0.65, 0.9);
      body.position.y = 0.05;
      g.add(body);
      const shell = new THREE.Mesh(new THREE.SphereGeometry(0.14, 9, 7), shellMat);
      shell.scale.set(1, 0.95, 0.95);
      shell.position.set(-0.05, 0.16, 0);
      g.add(shell);
      const ring = new THREE.Mesh(new THREE.TorusGeometry(0.13, 0.026, 6, 14), ringMat);
      ring.position.copy(shell.position);
      g.add(ring);
      const ant = new THREE.Mesh(new THREE.CylinderGeometry(0.006, 0.006, 0.1, 4), bodyMat);
      ant.position.set(0.14, 0.12, 0.03);
      ant.rotation.z = -0.5;
      g.add(ant);
      const ant2 = ant.clone(); ant2.position.z = -0.03;
      g.add(ant2);
      g.visible = false;
      scene.add(g);
      list.push({ g, alive: false, fade: 0, heading: 0, t: 0 });
    }
    return list;
  })();
  let snailSeen = false;

  // ----- the windmill wears a weathervane that reads every gust -----
  const vane = (() => {
    const wy = terrainHeight(windmill.x, windmill.z);
    const g = new THREE.Group();
    const metalMat = new THREE.MeshLambertMaterial({ color: 0x3a3a42 });
    const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.035, 0.05, 1.5, 6), metalMat);
    pole.position.set(windmill.x, wy + 20.0, windmill.z);
    g.add(pole);
    const head = new THREE.Group();
    head.position.set(windmill.x, wy + 20.8, windmill.z);
    g.add(head);
    const shaft = new THREE.Mesh(new THREE.BoxGeometry(1.2, 0.05, 0.05), metalMat);
    head.add(shaft);
    const tip = new THREE.Mesh(new THREE.ConeGeometry(0.1, 0.26, 6), metalMat);
    tip.rotation.z = -Math.PI / 2;
    tip.position.x = 0.72;
    head.add(tip);
    const fin = new THREE.Mesh(new THREE.PlaneGeometry(0.3, 0.26), metalMat);
    fin.position.x = -0.55;
    head.add(fin);
    const arms = new THREE.Mesh(new THREE.BoxGeometry(0.04, 0.04, 0.9), metalMat);
    head.add(arms);
    scene.add(g);
    return { head, x: windmill.x, z: windmill.z, a: 0.6, t: 0 };
  })();
  let windDone = false;

  // ----- St. Elmo's fire: the storm's corona on the vane tip -----
  // A real corpusant burns on sharp points in a thunderstorm's field — a
  // blue-violet flame that does not burn. The optics shelf (green flash,
  // fogbow, sundog, glory) wanted one more entry, and the mill's vane is the
  // valley's highest point, so the storm gets a saint of its own up there.
  const elmoTex = (() => {
    const c = document.createElement('canvas'); c.width = c.height = 64;
    const x = c.getContext('2d');
    const gr = x.createRadialGradient(32, 32, 0, 32, 32, 32);
    gr.addColorStop(0, 'rgba(240,245,255,1)');
    gr.addColorStop(0.35, 'rgba(160,180,255,0.6)');
    gr.addColorStop(0.7, 'rgba(120,100,230,0.22)');
    gr.addColorStop(1, 'rgba(90,70,200,0)');
    x.fillStyle = gr; x.fillRect(0, 0, 64, 64);
    return new THREE.CanvasTexture(c);
  })();
  const elmoSprite = new THREE.Sprite(new THREE.SpriteMaterial({ map: elmoTex, transparent: true, opacity: 0, depthWrite: false, blending: THREE.AdditiveBlending, fog: false }));
  elmoSprite.scale.set(3.2, 3.2, 1);
  elmoSprite.position.set(windmill.x, terrainHeight(windmill.x, windmill.z) + 20.9, windmill.z);
  elmoSprite.visible = false;
  scene.add(elmoSprite);
  const elmoLight = new THREE.PointLight(0x8fa0ff, 0, 26, 2);
  elmoLight.position.copy(elmoSprite.position);
  scene.add(elmoLight);
  let elmoOp = 0, elmoSeen = false, elmoT = 0;

  // ----- the Belt of Venus & the Earth's shadow: twilight's far side -----
  // Turn from the sun at dusk and the sky keeps a second story: a blue-grey
  // wedge — the planet's own shadow, rising off the horizon because the Earth
  // is round — and above it a rose band, the upper air still lit by a sun the
  // ground has lost. Two open cylinder segments inside the dome, walked out to
  // the camera each frame so the strata always sit on the true horizon, and
  // spun to the anti-solar azimuth. Lit only in the narrow window around
  // sunY -0.08, dawn and dusk alike.
  const bandGroup = new THREE.Group();
  bandGroup.visible = false;
  scene.add(bandGroup);
  // Soft vertical falloff comes from per-vertex alpha (a 4-component color
  // attribute), not a gradient texture: the texture route rendered nothing
  // but opaque for all its stops, and vertex alpha interpolates cleanly over
  // the band's ten height segments.
  function addBand(e0, e1, alphaFn, color) {
    const r = 1300, len = 1.35;
    const y0 = r * Math.tan(e0 * Math.PI / 180), y1 = r * Math.tan(e1 * Math.PI / 180);
    const h = y1 - y0;
    const geo = new THREE.CylinderGeometry(r, r, h, 32, 10, true, -len / 2, len);
    const pos = geo.attributes.position;
    const col = new Float32Array(pos.count * 4);
    for (let i = 0; i < pos.count; i++) {
      const t = (pos.getY(i) + h / 2) / h;      // 0 at the base, 1 at the top
      col[i * 4] = 1; col[i * 4 + 1] = 1; col[i * 4 + 2] = 1;
      col[i * 4 + 3] = alphaFn(t);
    }
    geo.setAttribute('color', new THREE.BufferAttribute(col, 4));
    const mat = new THREE.MeshBasicMaterial({
      color, vertexColors: true, transparent: true, opacity: 0,
      side: THREE.BackSide, fog: false, depthWrite: false
    });
    const m = new THREE.Mesh(geo, mat);
    m.position.y = (y0 + y1) / 2;
    bandGroup.add(m);
    return m;
  }
  // the shadow wedge: darkest at its base, thinning upward. The range sits
  // above the mid-ground hills — at 0-9 degrees the valley's own ridges hide
  // the wedge whole and leave a ribbon peeking over them.
  const earthShadow = addBand(5, 14, t => (t < 0.7 ? Math.pow(1 - t / 0.7, 1.2) * 0.95 : 0), 0x27334e);
  // the rose band above it: fades in at its base, home in the middle, gone at the top
  const beltVenus = addBand(13, 27, t => (t < 0.25 ? t / 0.25 : t > 0.6 ? Math.max(0, (0.95 - t) / 0.35) : 1) * 0.9, 0xc9798d);
  let bvOp = 0, bvSeen = false;
  function updateBelt(dt) {
    const sy = dayNight.sunY;
    // triangular window peaked at sunY -0.08: dusk's end and dawn's beginning
    const target = Math.max(0, Math.min(1, 1 - Math.abs(sy + 0.08) / 0.13));
    bvOp += (target - bvOp) * Math.min(1, dt * 0.9);
    const on = bvOp > 0.01;
    bandGroup.visible = on;
    if (!on) { earthShadow.material.opacity = 0; beltVenus.material.opacity = 0; return; }
    bandGroup.position.copy(camera.position);
    const sp = dayNight.sun.position;
    bandGroup.rotation.y = Math.atan2(-sp.x, -sp.z);
    earthShadow.material.opacity = 0.6 * bvOp;
    beltVenus.material.opacity = 0.5 * bvOp;
    if (!bvSeen && bvOp > 0.45) {
      // the witness gate: facing it, not merely standing under it
      const fx = Math.sin(rider.heading), fz = Math.cos(rider.heading);
      const al = Math.hypot(-sp.x, -sp.z) || 1;
      const dot = (fx * (-sp.x / al) + fz * (-sp.z / al));
      if (dot > 0.85) {
        bvSeen = true;
        unlockAch('beltvenus');
        showToast('Turned from the sunset: the world’s own shadow stands in the east, and above it a rose band — the air still holding the day’s last light.', 5600, true);
      }
    }
  }

  // ----- swans glide the quiet bend where the herons hunt -----
  const SWAN_Z = 40;
  const swanList = (() => {
    const bodyMat = new THREE.MeshLambertMaterial({ color: 0xf4f0e8 });
    const beakMat = new THREE.MeshLambertMaterial({ color: 0xd86018 });
    const list = [];
    for (let i = 0; i < 2; i++) {
      const g = new THREE.Group();
      const body = new THREE.Mesh(new THREE.SphereGeometry(0.4, 10, 8), bodyMat);
      body.scale.set(1.5, 0.85, 0.85);
      g.add(body);
      const neck = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.08, 0.6, 6), bodyMat);
      neck.position.set(0.42, 0.3, 0);
      neck.rotation.z = -0.35;
      g.add(neck);
      const head = new THREE.Mesh(new THREE.SphereGeometry(0.1, 8, 6), bodyMat);
      head.position.set(0.55, 0.58, 0);
      g.add(head);
      const beak = new THREE.Mesh(new THREE.ConeGeometry(0.045, 0.16, 6), beakMat);
      beak.rotation.z = -Math.PI / 2;
      beak.position.set(0.7, 0.56, 0);
      g.add(beak);
      const tail = new THREE.Mesh(new THREE.ConeGeometry(0.14, 0.34, 6), bodyMat);
      tail.rotation.z = Math.PI / 2;
      tail.position.set(-0.62, 0.14, 0);
      g.add(tail);
      g.visible = true;
      scene.add(g);
      list.push({ g, neck, head, beak, ph: i * 2.4, lat: i === 0 ? -2.2 : 2.6, dip: 0, dipT: 4 + Math.random() * 7 });
    }
    return list;
  })();
  let swanSeen = false;

  // ----- a dead snag at the wood's edge, and the drummer that works it -----
  const SNAG = { x: -140, z: -40 };
  const snag = (() => {
    const deadMat = new THREE.MeshLambertMaterial({ color: 0x6a5a48 });
    const g = new THREE.Group();
    const gy = terrainHeight(SNAG.x, SNAG.z);
    const trunk = new THREE.Mesh(new THREE.CylinderGeometry(0.26, 0.44, 5.2, 7), deadMat);
    trunk.position.set(SNAG.x, gy + 2.6, SNAG.z);
    g.add(trunk);
    for (let i = 0; i < 3; i++) {
      const br = new THREE.Mesh(new THREE.ConeGeometry(0.09, 1.5, 5), deadMat);
      const a = i * 2.1;
      br.position.set(SNAG.x + Math.cos(a) * 0.5, gy + 3 + i * 0.7, SNAG.z + Math.sin(a) * 0.5);
      br.rotation.z = Math.cos(a) * 0.9;
      br.rotation.x = -Math.sin(a) * 0.9;
      g.add(br);
    }
    const top = new THREE.Mesh(new THREE.ConeGeometry(0.2, 0.7, 6), deadMat);
    top.position.set(SNAG.x, gy + 5.4, SNAG.z);
    g.add(top);
    scene.add(g);
    return { g, x: SNAG.x, z: SNAG.z, y: gy };
  })();
  const pecker = (() => {
    const blackMat = new THREE.MeshLambertMaterial({ color: 0x2a2a2e });
    const whiteMat = new THREE.MeshLambertMaterial({ color: 0xe8e0d0 });
    const redMat = new THREE.MeshLambertMaterial({ color: 0xc02020 });
    const g = new THREE.Group();
    const body = new THREE.Mesh(new THREE.SphereGeometry(0.09, 8, 6), blackMat);
    body.scale.set(0.8, 1.35, 0.8);
    g.add(body);
    const belly = new THREE.Mesh(new THREE.SphereGeometry(0.06, 7, 6), whiteMat);
    belly.position.set(0.06, -0.02, 0);
    belly.scale.set(0.8, 1.4, 0.9);
    g.add(belly);
    const head = new THREE.Mesh(new THREE.SphereGeometry(0.06, 8, 6), blackMat);
    head.position.set(0, 0.16, 0);
    g.add(head);
    const crown = new THREE.Mesh(new THREE.SphereGeometry(0.035, 6, 5), redMat);
    crown.position.set(0.01, 0.21, 0);
    g.add(crown);
    const beak = new THREE.Mesh(new THREE.ConeGeometry(0.02, 0.1, 5), whiteMat);
    beak.rotation.z = -Math.PI / 2;
    beak.position.set(0.09, 0.15, 0);
    g.add(beak);
    g.position.set(snag.x + 0.34, snag.y + 2.4, snag.z);
    scene.add(g);
    return { g, head, burst: 0, t: 3, side: 1, tapAcc: 0, pt: 0 };
  })();
  let drumSeen = false;

  // ----- a kestrel hangs over the meadow, then drops like a dropped stone -----
  const kestrel = (() => {
    const bodyMat = new THREE.MeshLambertMaterial({ color: 0xb07040 });
    const headMat = new THREE.MeshLambertMaterial({ color: 0x8a8a92 });
    const wingMat = new THREE.MeshLambertMaterial({ color: 0x6a5a4a, side: THREE.DoubleSide });
    const g = new THREE.Group();
    const body = new THREE.Mesh(new THREE.SphereGeometry(0.13, 8, 6), bodyMat);
    body.scale.set(1.5, 0.85, 0.85);
    g.add(body);
    const head = new THREE.Mesh(new THREE.SphereGeometry(0.09, 8, 6), headMat);
    head.position.set(0.16, 0.1, 0);
    g.add(head);
    const tail = new THREE.Mesh(new THREE.BoxGeometry(0.3, 0.03, 0.12), bodyMat);
    tail.position.set(-0.28, 0.02, 0);
    g.add(tail);
    const wl = new THREE.Mesh(new THREE.PlaneGeometry(0.55, 0.16), wingMat);
    wl.position.set(0, 0.04, 0.28);
    g.add(wl);
    const wr = new THREE.Mesh(new THREE.PlaneGeometry(0.55, 0.16), wingMat);
    wr.position.set(0, 0.04, -0.28);
    g.add(wr);
    scene.add(g);
    return { g, wl, wr, t: 0, state: 'hover', dropT: 6 + Math.random() * 6, dropY: 0, t0: 0 };
  })();
  let hoverSeen = false;

  // ----- gulls draw circles over the lighthouse on the Windward Cliffs -----
  const GULLS = { x: -40, z: -330 };
  const gullList = (() => {
    const bodyMat = new THREE.MeshLambertMaterial({ color: 0xf0ece0 });
    const headMat = new THREE.MeshLambertMaterial({ color: 0x8a8a8a });
    const beakMat = new THREE.MeshLambertMaterial({ color: 0xd8a020 });
    const list = [];
    for (let i = 0; i < 3; i++) {
      const g = new THREE.Group();
      const body = new THREE.Mesh(new THREE.SphereGeometry(0.18, 8, 6), bodyMat);
      body.scale.set(1.6, 0.8, 0.8);
      g.add(body);
      const head = new THREE.Mesh(new THREE.SphereGeometry(0.09, 8, 6), headMat);
      head.position.set(0.24, 0.1, 0);
      g.add(head);
      const beak = new THREE.Mesh(new THREE.ConeGeometry(0.035, 0.14, 5), beakMat);
      beak.rotation.z = -Math.PI / 2;
      beak.position.set(0.36, 0.1, 0);
      g.add(beak);
      const tail = new THREE.Mesh(new THREE.BoxGeometry(0.26, 0.03, 0.14), bodyMat);
      tail.position.set(-0.32, 0.02, 0);
      g.add(tail);
      const wl = new THREE.Mesh(new THREE.PlaneGeometry(0.8, 0.22), bodyMat);
      wl.position.set(0, 0.05, 0.3);
      g.add(wl);
      const wr = new THREE.Mesh(new THREE.PlaneGeometry(0.8, 0.22), bodyMat);
      wr.position.set(0, 0.05, -0.3);
      g.add(wr);
      scene.add(g);
      list.push({ g, wl, wr, a: i * 2.1, r: 16 + i * 4, glide: 0, glideT: 6 + Math.random() * 8, ph: i * 1.7 });
    }
    return list;
  })();
  let gullSeen = false;

  // ----- a hedgehog forages in the autumn dusk under the orchard -----
  const HH = { x: 138, z: 247 };
  const hedgehog = (() => {
    const furMat = new THREE.MeshLambertMaterial({ color: 0x6a4a30 });
    const faceMat = new THREE.MeshLambertMaterial({ color: 0xd8c0a0 });
    const g = new THREE.Group();
    const back = new THREE.Mesh(new THREE.SphereGeometry(0.22, 10, 8), furMat);
    back.scale.set(1.3, 0.95, 1.05);
    back.position.y = 0.16;
    g.add(back);
    const face = new THREE.Mesh(new THREE.ConeGeometry(0.09, 0.24, 7), faceMat);
    face.rotation.z = -Math.PI / 2;
    face.position.set(0.3, 0.1, 0);
    g.add(face);
    const nose = new THREE.Mesh(new THREE.SphereGeometry(0.035, 6, 5), furMat);
    nose.position.set(0.42, 0.08, 0);
    g.add(nose);
    g.position.set(HH.x, terrainHeight(HH.x, HH.z), HH.z);
    g.visible = false;
    scene.add(g);
    return { g, face, nose, curl: 0, t: 0, heading: Math.random() * 6.28, state: 'forage' };
  })();
  let hhSeen = false;

  // ----- the night river keeps a glowing wake behind the rider -----
  let wakeAcc = 0, wakeSeen = false;

  // ----- spring lambs trot behind the ewes -----
  const lambs = (() => {
    const woolMat = new THREE.MeshLambertMaterial({ color: 0xf4efe2 });
    const faceMat = new THREE.MeshLambertMaterial({ color: 0x2e2a26 });
    const list = [];
    for (let i = 0; i < 2; i++) {
      const g = new THREE.Group();
      const body = new THREE.Mesh(new THREE.SphereGeometry(0.85, 8, 7), woolMat);
      body.scale.set(1.2, 0.95, 1);
      body.position.y = 1.05;
      g.add(body);
      const head = new THREE.Mesh(new THREE.BoxGeometry(0.4, 0.45, 0.55), faceMat);
      head.position.set(0, 1.25, 1.05);
      g.add(head);
      const legs = [];
      for (const [lx, lz] of [[-0.4, 0.5], [0.4, 0.5], [-0.4, -0.5], [0.4, -0.5]]) {
        const leg = new THREE.Mesh(new THREE.CylinderGeometry(0.09, 0.09, 0.75, 5), faceMat);
        leg.position.set(lx, 0.38, lz);
        g.add(leg);
        legs.push(leg);
      }
      g.scale.setScalar(0.55);
      const e = sheepList[i].group.position;
      g.position.set(e.x + 1.2, terrainHeight(e.x + 1.2, e.z), e.z);
      g.visible = false;
      scene.add(g);
      list.push({ g, legs, ewe: sheepList[i], off: i === 0 ? -0.9 : 0.9 });
    }
    return list;
  })();
  let lambSeen = false;

  // ----- fawns bedded in the fern, and gone in a flash -----
  const fawns = (() => {
    const bodyMat = new THREE.MeshLambertMaterial({ color: 0xb08050 });
    const legMat = new THREE.MeshLambertMaterial({ color: 0x8a6038 });
    const spotMat = new THREE.MeshLambertMaterial({ color: 0xf0e8d8 });
    const list = [];
    for (let i = 0; i < 2; i++) {
      const g = new THREE.Group();
      const body = new THREE.Mesh(new THREE.BoxGeometry(0.7, 0.75, 1.5), bodyMat);
      body.position.y = 1.15;
      g.add(body);
      const neck = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.7, 0.3), bodyMat);
      neck.position.set(0, 1.7, 0.65);
      g.add(neck);
      const head = new THREE.Mesh(new THREE.BoxGeometry(0.26, 0.3, 0.5), bodyMat);
      head.position.set(0, 2.05, 0.95);
      g.add(head);
      for (let s = 0; s < 3; s++) {
        const spot = new THREE.Mesh(new THREE.SphereGeometry(0.07, 5, 4), spotMat);
        spot.position.set((s - 1) * 0.25, 1.5, -0.2 + s * 0.3);
        g.add(spot);
      }
      const legs = [];
      for (const [lx, lz] of [[-0.25, 0.5], [0.25, 0.5], [-0.25, -0.5], [0.25, -0.5]]) {
        const leg = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.85, 0.14), legMat);
        leg.position.set(lx, 0.42, lz);
        g.add(leg);
        legs.push(leg);
      }
      g.scale.setScalar(0.5);
      const fx = -70 + i * 14, fz = 40 + i * 10;
      g.position.set(fx, terrainHeight(fx, fz), fz);
      g.visible = false;
      scene.add(g);
      list.push({ g, legs, state: 'bed', t: 0, dir: 0, home: { x: fx, z: fz } });
    }
    return list;
  })();
  let fawnSeen = false;

  // ----- bramble bushes on the meadow and orchard margins -----
  const berryBushes = (() => {
    const leafMat = new THREE.MeshLambertMaterial({ color: 0x3a5a30 });
    const berryMat = new THREE.MeshLambertMaterial({ color: 0xc02838 });
    const list = [];
    for (const [bx, bz] of [[88, 210], [120, 226], [52, 240]]) {
      const g = new THREE.Group();
      for (let s = 0; s < 3; s++) {
        const clump = new THREE.Mesh(new THREE.SphereGeometry(0.7, 8, 6), leafMat);
        clump.scale.set(1, 0.8, 1);
        clump.position.set((s - 1) * 0.55, 0.6 + (s === 1 ? 0.25 : 0), (s - 1) * 0.3);
        g.add(clump);
      }
      const dots = [];
      for (let d = 0; d < 8; d++) {
        const dot = new THREE.Mesh(new THREE.SphereGeometry(0.07, 6, 5), berryMat);
        const a = Math.random() * Math.PI * 2, r = 0.5 + Math.random() * 0.6;
        dot.position.set(Math.cos(a) * r, 0.7 + Math.random() * 0.5, Math.sin(a) * r);
        g.add(dot);
        dots.push(dot);
      }
      g.position.set(bx, terrainHeight(bx, bz), bz);
      scene.add(g);
      list.push({ g, dots, x: bx, z: bz, ripe: true, regrow: 0 });
    }
    return list;
  })();
  let berrySeen = false;
  // ----- poppy band and thistle stand: the meadow's own red and its autumn fluff -----
  // Instanced pairs (stems + heads) so a hundred flowers cost two draws each kind.
  // gust front travelling the meadow: the sway amplitude ripples in broad
  // bands instead of every flower breathing in unison
  const gustAt = (x, z, t) => 0.55 + 0.45 * Math.sin(x * 0.045 + z * 0.028 - t * 0.8);
  const meadowFlowers = (() => {
    const stemMat = new THREE.MeshLambertMaterial({ color: 0x4a6a3a });
    const popMat = new THREE.MeshLambertMaterial({ color: 0xc8323c });
    const thMat = new THREE.MeshLambertMaterial({ color: 0x8a7a9a });
    const thStemMat = new THREE.MeshLambertMaterial({ color: 0x6a6a4a });
    const stemGeo = new THREE.CylinderGeometry(0.025, 0.035, 0.5, 4);
    const popGeo = new THREE.SphereGeometry(0.13, 6, 5);
    const thGeo = new THREE.SphereGeometry(0.15, 6, 5);
    const mk = (n, cx, cz, w, d, kind) => {
      const isPop = kind === 'pop';
      const stems = new THREE.InstancedMesh(stemGeo, isPop ? stemMat : thStemMat, n);
      const heads = new THREE.InstancedMesh(isPop ? popGeo : thGeo, isPop ? popMat : thMat, n);
      stems.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
      heads.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
      const inst = [];
      for (let i = 0; i < n; i++) {
        const x = cx + (Math.random() - 0.5) * w, z = cz + (Math.random() - 0.5) * d;
        inst.push({ x, z, y: terrainHeight(x, z), ph: Math.random() * Math.PI * 2, ss: 0.7 + Math.random() * 0.8, hs: isPop ? 0.7 : 1.25 });
      }
      scene.add(stems);
      scene.add(heads);
      return { stems, heads, inst, kind };
    };
    return [mk(120, 70, 235, 40, 26, 'pop'), mk(80, 150, 250, 40, 28, 'th')];
  })();
  const _swayDummy = new THREE.Object3D();

  function pickBerry(i) {
    const b = berryBushes[i];
    if (!b.ripe) return;
    b.ripe = false;
    b.regrow = 120;
    audio.chime();
    if (!berrySeen) {
      berrySeen = true;
      unlockAch('bramblebite');
      showToast('Bramble berries, sweet and sour — the hedge’s late gift.', 4600, true);
    } else {
      showToast('You pick what’s ripe; the bush keeps the rest for the birds.', 3400);
    }
  }

  function pushCart() {
    const c = mine.cart;
    if (c.state !== 'parked') return;
    const dir = c.s > 11 ? -1 : 1;
    c.from = c.s;
    c.to = Math.max(8.0, Math.min(14.6, c.s + dir * 6.0));
    c.state = 'roll'; c.t = 0;
    audio.cartRattle();
    if (!c.pushed) {
      c.pushed = true;
      unlockAch('cartpush');
      showToast('The handcart answers — old rails still carry a load.', 4200, true);
    }
  }

  // ----- rare lights: night-shining clouds, the fog's bow, and the sun's siblings -----
  const nocticul = (() => {
    const cv = document.createElement('canvas');
    cv.width = 256; cv.height = 64;
    const cx = cv.getContext('2d');
    for (let i = 0; i < 16; i++) {
      const y = 6 + Math.random() * 52;
      cx.strokeStyle = 'rgba(170,225,255,' + (0.10 + Math.random() * 0.22).toFixed(2) + ')';
      cx.lineWidth = 0.8 + Math.random() * 1.8;
      cx.beginPath();
      for (let x = 0; x <= 256; x += 8) cx.lineTo(x, y + Math.sin(x * 0.06 + i * 1.7) * 3.5);
      cx.stroke();
    }
    const tex = new THREE.CanvasTexture(cv);
    tex.wrapS = THREE.RepeatWrapping;
    const mat = new THREE.MeshBasicMaterial({
      map: tex, color: 0x9fd8ff, transparent: true, opacity: 0,
      blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide
    });
    const bands = [];
    for (let i = 0; i < 4; i++) {
      const m = new THREE.Mesh(new THREE.PlaneGeometry(520, 70), mat);
      const a = (i / 4) * Math.PI * 2 + 0.5;
      m.position.set(Math.cos(a) * 380, 62 + i * 14, Math.sin(a) * 380);
      m.lookAt(0, m.position.y, 0);
      m.visible = true;
      scene.add(m);
      bands.push(m);
    }
    return { mat, bands, op: 0 };
  })();
  let ncSeen = false;
  const fogbow = (() => {
    const mat = new THREE.MeshBasicMaterial({
      color: 0xeef4f6, transparent: true, opacity: 0,
      depthWrite: false, side: THREE.DoubleSide
    });
    const m = new THREE.Mesh(new THREE.RingGeometry(26, 32, 48, 1, 0, Math.PI), mat);
    m.visible = false;
    scene.add(m);
    return { m, mat, op: 0 };
  })();
  let fbSeen = false;
  const sundogs = (() => {
    const blobMat = new THREE.MeshBasicMaterial({
      color: 0xffd090, transparent: true, opacity: 0, depthWrite: false
    });
    const ringMat = new THREE.MeshBasicMaterial({
      color: 0xffe0b0, transparent: true, opacity: 0, depthWrite: false, side: THREE.DoubleSide
    });
    const g = new THREE.Group();
    for (const s of [-1, 1]) {
      const d = new THREE.Mesh(new THREE.SphereGeometry(3, 8, 6), blobMat);
      d.position.set(s * 38, 0, 0);
      d.scale.set(1, 1.6, 1);
      g.add(d);
    }
    g.add(new THREE.Mesh(new THREE.RingGeometry(36, 39, 48), ringMat));
    // the parhelic circle: a white horizontal band through the sun, and a small
    // tangent arc curling over each dog — the same cold air, the fuller crown
    const circleMat = new THREE.MeshBasicMaterial({
      color: 0xf4f8ff, transparent: true, opacity: 0, depthWrite: false,
      side: THREE.DoubleSide, blending: THREE.AdditiveBlending
    });
    const circle = new THREE.Mesh(new THREE.PlaneGeometry(240, 3.2), circleMat);
    g.add(circle);
    const arcMat = circleMat.clone();
    for (const s of [-1, 1]) {
      const arc = new THREE.Mesh(new THREE.RingGeometry(11, 12.6, 20, 1, 0.77, 1.6), arcMat);
      arc.position.set(s * 38, -8, 0);
      g.add(arc);
    }
    g.visible = false;
    scene.add(g);
    return { g, blobMat, ringMat, circleMat, arcMat, op: 0 };
  })();
  let sdSeen = false;
  let parhSeen = false, parhOp = 0;

  // ----- hens work the farmstead yard: peck, wander, resent nothing -----
  const HEN_YARD = { x: 126, z: 186 };
  const hens = (() => {
    const bodyMat = [0xd8cbb2, 0x8a5a3a, 0x4a4440].map(c => new THREE.MeshLambertMaterial({ color: c }));
    const combMat = new THREE.MeshLambertMaterial({ color: 0xc03028 });
    const beakMat = new THREE.MeshLambertMaterial({ color: 0xd8a020 });
    const list = [];
    for (let i = 0; i < 3; i++) {
      const g = new THREE.Group();
      const body = new THREE.Mesh(new THREE.SphereGeometry(0.24, 8, 6), bodyMat[i]);
      body.scale.set(1.25, 1, 1); body.position.y = 0.26;
      g.add(body);
      const head = new THREE.Group();
      head.position.set(0.22, 0.5, 0);
      head.add(new THREE.Mesh(new THREE.SphereGeometry(0.11, 7, 6), bodyMat[i]));
      const comb = new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.07, 0.04), combMat);
      comb.position.y = 0.12;
      head.add(comb);
      const beak = new THREE.Mesh(new THREE.ConeGeometry(0.035, 0.1, 5), beakMat);
      beak.rotation.z = -Math.PI / 2; beak.position.set(0.13, 0, 0);
      head.add(beak);
      g.add(head);
      const tail = new THREE.Mesh(new THREE.ConeGeometry(0.12, 0.26, 5), bodyMat[i]);
      tail.rotation.z = 0.9; tail.position.set(-0.26, 0.36, 0);
      g.add(tail);
      g.position.set(HEN_YARD.x + (i - 1) * 1.5, 0, HEN_YARD.z + (i % 2) * 1.2);
      scene.add(g);
      list.push({ g, head, t: Math.random() * 4, state: 'peck', target: null, ph: Math.random() * 6.28 });
    }
    return list;
  })();

  // ----- scattering grain: the yard's whole day rearranges around a handful -----
  let grainT = 0, grainCd = 0, grainGi = 0;
  const grainPts = [];
  const grainMesh = (() => {
    const im = new THREE.InstancedMesh(
      new THREE.SphereGeometry(0.085, 5, 4),
      new THREE.MeshLambertMaterial({ color: 0xe6c268, transparent: true, opacity: 0 }),
      15
    );
    im.visible = false;
    scene.add(im);
    return im;
  })();
  function scatterGrain() {
    // three feed points tossed ahead-and-to-the-side: dead ahead the pile sits
    // behind the horse's silhouette on the chase camera and the swarm is
    // invisible; a stride to the right of the near shoulder reads at a glance
    const cx = rider.pos.x + Math.sin(rider.heading) * 2.4 - Math.cos(rider.heading) * 1.5;
    const cz = rider.pos.z + Math.cos(rider.heading) * 2.4 + Math.sin(rider.heading) * 1.5;
    grainPts.length = 0;
    for (let i = 0; i < 3; i++) {
      const a = (i / 3) * Math.PI * 2 + Math.random();
      grainPts.push([cx + Math.cos(a) * (0.5 + Math.random() * 0.5), cz + Math.sin(a) * (0.5 + Math.random() * 0.5)]);
    }
    const m = new THREE.Matrix4();
    let n = 0;
    for (const gp of grainPts) {
      for (let k = 0; k < 5; k++) {
        const ox = gp[0] + (Math.random() - 0.5) * 0.34, oz = gp[1] + (Math.random() - 0.5) * 0.34;
        m.makeTranslation(ox, terrainHeight(ox, oz) + 0.05, oz);
        grainMesh.setMatrixAt(n++, m);
      }
    }
    grainMesh.instanceMatrix.needsUpdate = true;
    grainMesh.visible = true;
    grainMesh.material.opacity = 0.9;
    grainT = 26;
    grainCd = 55;
    grainGi = 0;
    unlockAch('grainscatter');
    showToast('You scatter grain in the yard. Three hens arrive like they were summoned — pecking, jostling, entirely present.', 4800, true);
  }

  // ----- snow rollers: the wind's own snowballs, drummed across open ground -----
  const rollers = (() => {
    const list = [];
    // axis pre-rotated to X so a YXZ euler (spin, heading, 0) spins the drum
    // around its own axle while heading points it across the field
    const geo = new THREE.CylinderGeometry(1, 1, 1, 9, 1, false);
    geo.rotateZ(Math.PI / 2);
    const mat = new THREE.MeshLambertMaterial({ color: 0xf2f7fc });
    let spawnT = 5;
    // one wind heading per day: a field of drums each picking its own lane
    // read as coincidence, the same heading reads as weather
    let windHeading = Math.random() * Math.PI * 2;
    let windDay = -1;
    function slope(x, z) {
      const h = terrainHeight(x, z);
      return Math.hypot(terrainHeight(x + 2, z) - h, terrainHeight(x, z + 2) - h) / 2;
    }
    function spawn() {
      // a flat patch 35-90 m out, biased into wherever the rider is looking
      for (let tries = 0; tries < 12; tries++) {
        const a = rider.heading + (Math.random() - 0.5) * 2.0;
        const d = 35 + Math.random() * 55;
        const x = rider.pos.x + Math.sin(a) * d, z = rider.pos.z + Math.cos(a) * d;
        if (slope(x, z) > 0.16) continue;
        const h = terrainHeight(x, z);
        if (h < WORLD.WATER_LEVEL + 0.8) continue;
        if (windDay !== rideDays) { windDay = rideDays; windHeading = Math.random() * Math.PI * 2; }
        const m = new THREE.Mesh(geo, mat);
        scene.add(m);
        list.push({
          m,
          r: 0.1 + Math.random() * 0.06,
          x, z, dir: windHeading + (Math.random() - 0.5) * 0.5,
          v: 1.6 + Math.random() * 1.4,
          max: 0.55 + Math.random() * 0.3,
          life: 26 + Math.random() * 14,
          spin: 0,
        });
        return true;
      }
      return false;
    }
    return {
      list, spawn,
      update(dt, gated) {
        spawnT -= dt;
        if (gated && spawnT <= 0 && list.length < 3) {
          spawnT = 7 + Math.random() * 9;
          spawn();
        }
        if (!gated) spawnT = 4;
        for (let i = list.length - 1; i >= 0; i--) {
          const o = list[i];
          o.life -= dt;
          // gated: grow slow, like a real roller. Out of season: melt back into
          // the field instead of waiting out the season change
          if (gated) o.r = Math.min(o.max, o.r + dt * 0.05);
          else o.r -= dt * 0.3;
          o.x += Math.sin(o.dir) * o.v * dt;
          o.z += Math.cos(o.dir) * o.v * dt;
          o.dir += (Math.random() - 0.5) * dt * 0.25;   // the wind wanders
          o.spin += (o.v / Math.max(0.12, o.r)) * dt;
          o.m.position.set(o.x, terrainHeight(o.x, o.z) + o.r * 0.82, o.z);
          o.m.rotation.order = 'YXZ';
          o.m.rotation.set(o.spin, o.dir, 0);
          o.m.scale.set(o.r, o.r * 2.4, o.r);
          const fade = o.life < 3 ? Math.max(0, o.life / 3) : 1;
          if (fade < 1) o.m.scale.multiplyScalar(fade);
          if (o.life <= 0 || o.r <= 0.04) { scene.remove(o.m); list.splice(i, 1); }
        }
      },
    };
  })();
  let rollerSeen = false;

  // ----- tumbleweeds: dry-season gust fronts tear dead grass balls loose -----
  const tweeds = (() => {
    const list = [];
    // a solid low-poly core under a wireframe twig cage: two draws per weed,
    // and the cage's silhouette is what sells the roll at phone distance
    const coreGeo = new THREE.IcosahedronGeometry(0.5, 0);
    const twigGeo = new THREE.IcosahedronGeometry(0.58, 1);
    const coreMat = new THREE.MeshLambertMaterial({ color: 0xa8875c });
    const twigMat = new THREE.MeshLambertMaterial({ color: 0x8f7148, wireframe: true });
    let spawnT = 3;
    function slope(x, z) {
      const h = terrainHeight(x, z);
      return Math.hypot(terrainHeight(x + 2, z) - h, terrainHeight(x, z + 2) - h) / 2;
    }
    function spawn() {
      // dry flat ground 30-90 m out, biased into the rider's view
      for (let tries = 0; tries < 12; tries++) {
        const a = rider.heading + (Math.random() - 0.5) * 2.2;
        const d = 30 + Math.random() * 60;
        const x = rider.pos.x + Math.sin(a) * d, z = rider.pos.z + Math.cos(a) * d;
        if (slope(x, z) > 0.2) continue;
        const h = terrainHeight(x, z);
        if (h < WORLD.WATER_LEVEL + 0.6) continue;
        const g = new THREE.Group();
        g.add(new THREE.Mesh(coreGeo, coreMat), new THREE.Mesh(twigGeo, twigMat));
        const r = 0.3 + Math.random() * 0.28;
        g.scale.setScalar(r * 2);
        scene.add(g);
        list.push({
          g, r, x, z, dir: Math.random() * Math.PI * 2,
          v: 2.6 + Math.random() * 2.6,
          life: 18 + Math.random() * 16,
          spin: 0, tt: 0, ph: Math.random() * 6.28,
        });
        return true;
      }
      return false;
    }
    return {
      list, spawn,
      update(dt, gated) {
        spawnT -= dt;
        if (gated && spawnT <= 0 && list.length < 2) {
          spawnT = 6 + Math.random() * 8;
          spawn();
        }
        if (!gated) spawnT = 3;
        for (let i = list.length - 1; i >= 0; i--) {
          const o = list[i];
          o.life -= dt;
          o.tt += dt;
          o.x += Math.sin(o.dir) * o.v * dt;
          o.z += Math.cos(o.dir) * o.v * dt;
          o.dir += (Math.random() - 0.5) * dt * 0.5;    // gusts shove it around
          o.spin += (o.v / o.r) * dt;                   // rolls, never slides
          const hop = Math.max(0, Math.sin(o.tt * 3.2 + o.ph)) * 0.08 * (o.v / 5);
          o.g.position.set(o.x, terrainHeight(o.x, o.z) + o.r + hop, o.z);
          o.g.rotation.order = 'YXZ';
          o.g.rotation.set(o.spin, o.dir, 0);
          const fade = o.life < 2.5 ? Math.max(0, o.life / 2.5) : 1;
          o.g.scale.setScalar(o.r * 2 * fade);
          const dist = Math.hypot(o.x - rider.pos.x, o.z - rider.pos.z);
          if (o.life <= 0 || terrainHeight(o.x, o.z) < WORLD.WATER_LEVEL + 0.3 || dist > 150) {
            scene.remove(o.g);
            list.splice(i, 1);
            continue;
          }
          // witness: a weed running past close enough to read
          if (!weedSeen && dist < 26 && state.mode !== 'title') {
            weedSeen = true;
            unlockAch('tumbleweed');
            showToast('A gust off the dry meadow tears a dead ball of grass loose and it runs the road past you, hopping, never slowing — the summer’s own tumbleweeds.', 5200, true);
          }
        }
      },
    };
  })();
  let weedSeen = false;

  // ----- river skater: deep winter puts a glider on the frozen channel -----
  const skater = (() => {
    const g = new THREE.Group();
    const coat = new THREE.Mesh(new THREE.BoxGeometry(0.62, 1.05, 0.42),
      new THREE.MeshLambertMaterial({ color: 0x3a5a7a }));
    coat.position.y = 1.0;
    const head = new THREE.Mesh(new THREE.SphereGeometry(0.26, 10, 8),
      new THREE.MeshLambertMaterial({ color: 0xc98d6b }));
    head.position.y = 1.78;
    const scarf = new THREE.Mesh(new THREE.TorusGeometry(0.22, 0.07, 6, 12),
      new THREE.MeshLambertMaterial({ color: 0x9a4a3a }));
    scarf.position.y = 1.6;
    scarf.rotation.x = Math.PI / 2;
    // two blades, slightly staggered so the stance reads as skating, not standing
    const bladeMat = new THREE.MeshLambertMaterial({ color: 0xbfc8d0 });
    const bladeGeo = new THREE.BoxGeometry(0.06, 0.03, 0.7);
    const b1 = new THREE.Mesh(bladeGeo, bladeMat); b1.position.set(0.12, 0.42, 0);
    const b2 = new THREE.Mesh(bladeGeo, bladeMat); b2.position.set(-0.12, 0.42, 0.12);
    g.add(coat, head, scarf, b1, b2);
    g.visible = false;
    scene.add(g);
    // the river is the one wide frozen surface in the valley (the spring pool
    // is two metres across), so the skater runs the channel's whole length and
    // fades into the white at the far end instead of pivoting — a turn on ice
    // that fast would read as a glitch
    // the channel's shape lives in world.js's riverCenterX — one river, one definition
    let z = 40 + Math.random() * 40, fade = 1, fading = 0, prevHeading = 0, seen = false;
    return {
      dbg: () => ({ vis: g.visible, x: Math.round(g.position.x), z: Math.round(g.position.z) }),
      update(dt, gated) {
        const dist = Math.hypot(g.position.x - rider.pos.x, g.position.z - rider.pos.z);
        g.visible = gated && dist < 140;
        if (!g.visible) return;
        z += 3.4 * dt;
        if (fading === 0 && z > 205) fading = -1;
        if (fading === -1) {
          fade = Math.max(0, fade - dt / 1.1);
          if (fade === 0) { z = 40; fading = 1; }
        } else if (fading === 1) {
          fade = Math.min(1, fade + dt / 1.1);
          if (fade === 1) fading = 0;
        }
        const x = riverCenterX(z);
        const slope = (riverCenterX(z + 1) - riverCenterX(z - 1)) / 2;   // the channel's curve
        const heading = Math.atan2(slope, 1);
        let dH = heading - prevHeading;
        while (dH > Math.PI) dH -= Math.PI * 2;
        while (dH < -Math.PI) dH += Math.PI * 2;
        prevHeading = heading;
        g.position.set(x, WORLD.WATER_LEVEL + 0.02, z);
        g.rotation.order = 'YXZ';
        // lean into the curve: roll about the yawed forward axis
        g.rotation.set(0, heading, THREE.MathUtils.clamp(dH / Math.max(dt, 0.001) * 0.22, -0.45, 0.45));
        g.scale.setScalar(fade);
        if (!seen && state.mode !== 'title' && dist < 26 && fade > 0.5) {
          seen = true;
          unlockAch('skatewatch');
          showToast('Out on the river where the ice goes down clean and glassy, a skater runs the whole length of it, leaning into every bend of the channel, scarf streaming.', 5200, true);
        }
      },
    };
  })();

  // the frozen river's own weather: wisps off the ice at winter twilight
  const riverSteam = new RiverSteam(scene);

  // ----- moths circle the rider's lantern on dark nights -----
  const moths = (() => {
    const mat = new THREE.MeshBasicMaterial({
      color: 0xe8e0d0, side: THREE.DoubleSide, transparent: true, opacity: 0.8, depthWrite: false
    });
    const geo = new THREE.PlaneGeometry(0.09, 0.06);
    const list = [];
    for (let i = 0; i < 3; i++) {
      const m = new THREE.Mesh(geo, mat);
      m.visible = false;
      scene.add(m);
      list.push({ m, a: Math.random() * 6.28, sp: 2.4 + Math.random() * 1.4, ph: Math.random() * 6.28 });
    }
    return list;
  })();
  let rippleAcc = 0;

  // ----- a patchwork balloon crosses the valley by day: the sky gets a landmark -----
  const balloon = (() => {
    const cv = document.createElement('canvas'); cv.width = 256; cv.height = 128;
    const cx = cv.getContext('2d');
    const gores = ['#c8503a', '#e8d8b0', '#d89030', '#e8d8b0'];
    for (let i = 0; i < 8; i++) {
      cx.fillStyle = gores[i % 4];
      cx.fillRect(i * 32, 0, 32, 128);
      cx.fillStyle = 'rgba(60,40,25,0.35)';
      cx.fillRect(i * 32, 0, 2, 128);
    }
    const g = new THREE.Group();
    const env = new THREE.Mesh(new THREE.SphereGeometry(6, 18, 14),
      new THREE.MeshLambertMaterial({ map: new THREE.CanvasTexture(cv) }));
    env.scale.set(1, 1.18, 1); env.position.y = 10;
    g.add(env);
    const basket = new THREE.Mesh(new THREE.BoxGeometry(1.3, 1.0, 1.3),
      new THREE.MeshLambertMaterial({ color: 0x6b4a30 }));
    g.add(basket);
    const ropeMat = new THREE.MeshLambertMaterial({ color: 0x3c2a1c });
    for (const sx of [-0.55, 0.55]) for (const sz of [-0.55, 0.55]) {
      const rope = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.03, 2.6, 4), ropeMat);
      rope.position.set(sx, 1.7, sz);
      g.add(rope);
    }
    // the burner's flicker, warm under the envelope
    const fcv = document.createElement('canvas'); fcv.width = fcv.height = 64;
    const fc = fcv.getContext('2d');
    const gr = fc.createRadialGradient(32, 32, 2, 32, 32, 30);
    gr.addColorStop(0, 'rgba(255,190,90,0.95)');
    gr.addColorStop(0.5, 'rgba(255,140,50,0.4)');
    gr.addColorStop(1, 'rgba(255,120,40,0)');
    fc.fillStyle = gr; fc.fillRect(0, 0, 64, 64);
    const flame = new THREE.Sprite(new THREE.SpriteMaterial({
      map: new THREE.CanvasTexture(fcv), transparent: true,
      depthWrite: false, blending: THREE.AdditiveBlending, fog: false
    }));
    flame.position.y = 3.1; flame.scale.set(1.6, 1.6, 1);
    g.add(flame);
    g.visible = false;
    scene.add(g);
    return { g, flame };
  })();
  let balloonT = 650, balloonDone = false;

  // ----- bees work the apiary and the wildflower meadow by day -----
  const bees = (() => {
    const centers = [[126, 186], [58, 216]];
    const bodyGeo = new THREE.SphereGeometry(0.07, 6, 5);
    const bodyMat = new THREE.MeshLambertMaterial({ color: 0xc89018 });
    const wingGeo = new THREE.PlaneGeometry(0.1, 0.06);
    const wingMat = new THREE.MeshBasicMaterial({
      color: 0xf4f8ff, transparent: true, opacity: 0.45,
      side: THREE.DoubleSide, depthWrite: false
    });
    const list = [];
    for (let i = 0; i < 8; i++) {
      const g = new THREE.Group();
      const body = new THREE.Mesh(bodyGeo, bodyMat);
      body.scale.set(1.5, 1, 1);
      g.add(body);
      const wl = new THREE.Mesh(wingGeo, wingMat); wl.position.set(-0.06, 0.05, 0); g.add(wl);
      const wr = new THREE.Mesh(wingGeo, wingMat); wr.position.set(0.06, 0.05, 0); g.add(wr);
      scene.add(g);
      // the last three are field workers: they hover the sunflower heads
      // themselves instead of circling a meadow patch
      const sunWorker = i >= 5;
      list.push({
        g, wl, wr, c: sunWorker ? [-1, -1] : centers[i % 2], r: 1.4 + Math.random() * 1.8,
        a: Math.random() * 6.28, sp: 1.1 + Math.random() * 0.8, ph: Math.random() * 6.28,
        pi: i % 120, hop: 5 + Math.random() * 5
      });
    }
    return list;
  })();

  // ----- migration: the geese cross the valley in V at first and last light -----
  let migActive = false, migDone = {}, migT = 0, migSeen = false, migHonkT = 0, migZ = 150;
  const migGroup = new THREE.Group();
  migGroup.visible = false;
  const migBirds = [];
  {
    const bodyMat = new THREE.MeshLambertMaterial({ color: 0x2a2622 });
    const bodyGeo = new THREE.ConeGeometry(0.09, 0.55, 5);
    const wingGeo = new THREE.BoxGeometry(0.62, 0.02, 0.2);
    for (let i = 0; i < 7; i++) {
      const b = new THREE.Group();
      const body = new THREE.Mesh(bodyGeo, bodyMat);
      body.rotation.x = Math.PI / 2;
      b.add(body);
      for (const side of [-1, 1]) {
        const pivot = new THREE.Group();
        const wing = new THREE.Mesh(wingGeo, bodyMat);
        wing.position.x = side * 0.36;
        pivot.add(wing);
        b.add(pivot);
      }
      b.rotation.y = Math.PI / 2;
      migGroup.add(b);
      migBirds.push(b);
    }
    scene.add(migGroup);
  }

  // ----- deep winter: icicles under the eaves, drifts in the corners -----
  {
    const iceMat = new THREE.MeshLambertMaterial({ color: 0x9fc4d8, transparent: true, opacity: 0.95 });
    const iceGeo = new THREE.ConeGeometry(0.05, 0.45, 5);
    for (const h of village.houses.slice(0, 6)) {
      // hang them off the roof rim itself: the rim edge is 0.55*max(w,d) out
      // from the centre, past the wall face, so the spikes silhouette against
      // the ground beyond instead of vanishing into the snow-white roof
      const fp = BUILD_FOOTPRINTS.find(b => Math.abs(b.x - h.x) < 0.01 && Math.abs(b.z - h.z) < 0.01);
      const rim = 1.104 * (fp ? Math.max(fp.hw, fp.hd) : 2) - 0.15;
      for (let i = 0; i < 4; i++) {
        const m = new THREE.Mesh(iceGeo, iceMat);
        m.rotation.x = Math.PI;
        m.position.set(h.x - 0.9 + i * 0.6, h.y + 4.9, h.z + rim);
        m.scale.y = 0.7 + Math.random() * 0.8;
        dressing.winter.add(m);
      }
    }
    // frost spikes at the wall bases: the eave icicles hang above a rider's
    // eyeline, so the valley needs ice at standing height to be seen at all
    for (const h of village.houses.slice(0, 6)) {
      const fp = BUILD_FOOTPRINTS.find(b => Math.abs(b.x - h.x) < 0.01 && Math.abs(b.z - h.z) < 0.01);
      const front = (fp ? fp.hd : 2) + 0.25;
      for (let i = 0; i < 5; i++) {
        const m = new THREE.Mesh(iceGeo, iceMat);
        m.position.set(h.x - 1.2 + i * 0.6, h.y + 0.22, h.z + front);
        m.scale.set(0.8, 0.6 + Math.random() * 1.3, 0.8);
        dressing.winter.add(m);
      }
    }
    const driftMat = new THREE.MeshLambertMaterial({ color: 0xeef4f8 });
    const driftGeo = new THREE.SphereGeometry(0.8, 8, 6);
    for (const [dx, dz] of [[70, 200], [90, 215], [45, 290], [38, 300], [120, 250], [160, 210], [200, 160], [240, 150], [60, 180], [100, 170]]) {
      const m = new THREE.Mesh(driftGeo, driftMat);
      m.scale.set(1.3 + Math.random() * 0.6, 0.32, 1.1 + Math.random() * 0.5);
      m.position.set(dx, terrainHeight(dx, dz) + 0.05, dz);
      dressing.winter.add(m);
    }
  }

  // ----- fetch: the stick game Biscuit was born for -----
  const fetchStick = new THREE.Mesh(
    new THREE.CylinderGeometry(0.028, 0.036, 0.55, 6),
    new THREE.MeshLambertMaterial({ color: 0x6a4a2a }));
  fetchStick.visible = false;
  scene.add(fetchStick);
  const dogFetch = { state: 'none', t: 0, dropT: 0, done: false, from: null, to: null };
  const _fetchUp = new THREE.Vector3(0, 1, 0);
  const _fetchDir = new THREE.Vector3();
  window.addEventListener('keydown', e => {
    if (e.code !== 'KeyX' || e.repeat) return;
    if (state.mode === 'title' || photoMode || !dogFollowing || digT > 0) return;
    if (dogFetch.state !== 'none') return;
    const g = biscuit.group;
    if (Math.hypot(g.position.x - rider.pos.x, g.position.z - rider.pos.z) > 9) return;
    const h = rider.heading, fx = Math.sin(h), fz = Math.cos(h);
    dogFetch.from = { x: rider.pos.x + fx * 1.4, y: rider.pos.y + 1.3, z: rider.pos.z + fz * 1.4 };
    const d = 8 + Math.random() * 5;
    dogFetch.to = { x: rider.pos.x + fx * d, y: 0, z: rider.pos.z + fz * d };
    dogFetch.to.y = terrainHeight(dogFetch.to.x, dogFetch.to.z) + 0.05;
    dogFetch.state = 'throw'; dogFetch.t = 0;
    fetchStick.visible = true;
    showToast('You toss the stick. Biscuit explodes into motion.', 2600, true);
  });
  function updateDogFetch(dt) {
    const f = dogFetch, g = biscuit.group;
    const t = performance.now() * 0.001;
    if (f.state === 'none') {
      // the dropped stick lies a while, then fades out of the story
      if (fetchStick.visible) {
        f.dropT += dt;
        if (f.dropT > 8) fetchStick.visible = false;
      }
      return false;
    }
    biscuit.tailPivot.rotation.y = Math.sin(t * 16) * 0.55;
    const step = (tx, tz, sp) => {
      const dx = tx - g.position.x, dz = tz - g.position.z;
      const d = Math.hypot(dx, dz);
      if (d < 0.001) return d;
      const want = Math.atan2(dx, dz);
      let da = want - g.rotation.y;
      while (da > Math.PI) da -= Math.PI * 2;
      while (da < -Math.PI) da += Math.PI * 2;
      g.rotation.y += da * Math.min(1, dt * 8);
      const mv = Math.min(d, sp * dt);
      g.position.x += Math.sin(want) * mv;
      g.position.z += Math.cos(want) * mv;
      biscuit.legs.forEach((p, i) => { p.rotation.x = Math.sin(t * 14 + (i % 2) * Math.PI) * 0.6; });
      return d;
    };
    const mouth = () => {
      _fetchDir.set(Math.cos(g.rotation.y), 0, -Math.sin(g.rotation.y));
      fetchStick.quaternion.setFromUnitVectors(_fetchUp, _fetchDir);
      fetchStick.position.set(
        g.position.x + Math.sin(g.rotation.y) * 0.8,
        g.position.y + 0.66,
        g.position.z + Math.cos(g.rotation.y) * 0.8);
    };
    if (f.state === 'throw') {
      f.t += dt / 0.8;
      const k = Math.min(1, f.t);
      fetchStick.position.set(
        f.from.x + (f.to.x - f.from.x) * k,
        f.from.y + (f.to.y - f.from.y) * k + 1.5 * k * (1 - k),
        f.from.z + (f.to.z - f.from.z) * k);
      fetchStick.rotation.x += dt * 6;
      if (f.t >= 1) { f.state = 'chase'; fetchStick.rotation.set(0, 0, 0); }
    } else if (f.state === 'chase') {
      const d = step(f.to.x, f.to.z, 5.4);
      if (d < 0.6) { f.state = 'hold'; f.t = 0; audio.bark(); }
    } else if (f.state === 'hold') {
      f.t += dt;
      biscuit.headPivot.rotation.x += (0.45 - biscuit.headPivot.rotation.x) * dt * 6;
      mouth();
      if (f.t > 0.7) { f.state = 'return'; f.t = 0; }
    } else if (f.state === 'return') {
      const d = step(rider.pos.x, rider.pos.z, 5.8);
      biscuit.headPivot.rotation.x += (0 - biscuit.headPivot.rotation.x) * dt * 6;
      mouth();
      if (d < 2.0) {
        f.state = 'none'; f.dropT = 0;
        fetchStick.position.set(
          g.position.x + Math.sin(g.rotation.y) * 1.1,
          terrainHeight(g.position.x, g.position.z) + 0.05,
          g.position.z + Math.cos(g.rotation.y) * 1.1);
        _fetchDir.set(Math.random() - 0.5, 0.25, Math.random() - 0.5).normalize();
        fetchStick.quaternion.setFromUnitVectors(_fetchUp, _fetchDir);
        audio.bark();
        if (!f.done) {
          f.done = true;
          unlockAch('goodboy');
          showToast('Biscuit drops it at your boot, tail beating the air. Again. Please again.', 4200, true);
        }
      }
    }
    g.position.y = terrainHeight(g.position.x, g.position.z);
    return true;
  }
  const campsys = buildCampfires(scene);
  const rainbow = new Rainbow(scene);
  const petals = new PetalDrift(scene);
  const downDrift = new PetalDrift(scene, 60, 0xf2efe4, 0.2);
  let downSeen = false, popSeen = false;
  const glints = new WaterGlints(scene);
  const foxes = new Foxes(scene, FOX_SPAWNS);
  // roadside game birds on the east trail: they burst when a rider comes close
  const pheas = new Pheasants(scene, [[100, 196], [110, 192], [115, 186], [125, 190]]);
  let pheasSeen = false;
  pheas.onBurst = (near) => {
    if (!pheasSeen && near < 40) {
      pheasSeen = true;
      unlockAch('pheasant');
      showToast('A burst of iridescent green from the ridge grass — the valley keeps its own game.', 5200, true);
    }
  };
  // badgers: a sett family in the clearing at the Wolfwood edge, working the dirt at dawn and dusk
  const badgers = new Badgers(scene, -120, 100);
  let badgerSeen = false;
  badgers.onWitness = (near) => {
    if (!badgerSeen && near < 34) {
      badgerSeen = true;
      unlockAch('badger');
      showToast('Striped shapes at the sett — a badger mother works the spoil while cubs tumble behind her.', 5200, true);
    }
  };
  // moose: the old ox and his cow, wading the swan lake's shallow east shore at first and last light
  const moose = new Moose(scene, 6, 50);
  // lynxes: a shy pair on the Windward Cliffs, out at first and last light
  const lynxes = new Lynxes(scene, -40, -300);
  let lynxSeen = false;
  lynxes.onWitness = (near) => {
    if (lynxSeen) return;
    lynxSeen = true;
    unlockAch('lynx');
    showToast('Two shapes on the cliff top turn to look at you — lynx, tawny and unhurried, deciding whether you are worth the climb.', 5600, true);
  };
  // storks: a pair on the farmstead pole, homing across the valley at first and last light
  const storks = new Storks(scene, farmstead.x, farmstead.z);
  let storkSeen = false;
  storks.onWitness = (p) => {
    if (storkSeen) return;
    storkSeen = true;
    unlockAch('storks');
    showToast('Two long shadows cross the valley without a flap wasted — storks homing at the hour the light goes long, counting the poles by memory.', 5600, true);
  };
  // bison: the old herd grazing the south meadow's far edge
  const bisonHerd = new BisonHerd(scene, 60, 262);
  // sunflowers: a wild golden field beside the old south road
  const sunflowers = new SunflowerField(scene, 36, 268, 13, 120);
  let sunSeen = false;
  // dust devil: a walking column of dust on high-summer afternoons
  const devil = new DustDevil(scene, 66, 228);
  let devilSeen = false;
  // a steaming pool at the cliff foot and the storm's rolling shelf on the west
  const hotspring = new HotSpring(scene, 20, -298);
  let hsSeen = false;
  const shelf = new ShelfCloud(scene);
  let shelfSeen = false;
  // virga: rain that evaporates before it lands, hanging off a distant cloud base
  const virga = new Virga(scene);
  let virSeen = false;
  // mammatus: pouches sagging under the storm's cloud base
  const mammatus = new Mammatus(scene);
  let mamSeen = false;
  // diamond dust: star-sleet glittering down on clear winter nights
  const diamond = new DiamondDust(scene);
  let diaSeen = false;
  // sun pillar: the low sun standing up in a column of light at dawn and dusk
  const sunpillar = new SunPillar(scene);
  let spSeen = false;
  // moon halo: a silver corona-scale ring around a full moon in clear air
  const moonRing = new MoonHalo(scene);
  let mhSeen = false;
  // paraselene: the rare pair of lights flanking a halo's moon
  const moonDogs = new MoonDogs(scene);
  let mdSeen = false;
  // green flash: the emerald point the horizon keeps after the sun leaves
  const greenFlash = new GreenFlash(scene);
  let gfSeen = false;
  let gfRayTick = 0;
  let gfToastPending = false;
  // shower cell: a lone rain cloud crossing the fair-weather valley
  const showerCell = new ShowerCell(scene);
  let shSeen = false;
  // aurora water: the river carrying the green when the aurora is out
  const auroraWater = new AuroraWater(scene);
  let awSeen = false;
  // sun-shower bow: the rainbow that rises inside a passing shower
  let rbCell = null;
  let bisonSeen = false;
  // the calf grows with the days on the road, the way the saplings do:
  // stage 0 = the little one, 1 = a week of miles on it, 2 = herd-size
  let calfStage = rideDays >= 11 ? 2 : rideDays >= 5 ? 1 : 0;
  let gradSeen = false;
  let postcardDay = 0;     // the day the valley last filed a postcard for
  bisonHerd.onWitness = () => {
    if (bisonSeen) return;
    bisonSeen = true;
    unlockAch('bison');
    showToast('The grass goes still around them — bison on the south meadow, brown cliffs chewing without hurry, until the largest lifts a great head and looks back at you.', 5600, true);
  };
  let mooseSeen = false;
  moose.onWitness = (near) => {
    if (!mooseSeen && near < 32) {
      mooseSeen = true;
      unlockAch('moose');
      showToast('Something vast wades the shallow lake without hurrying — a moose, antlers like winter branches.', 5200, true);
    }
  };
  // the henge: nine standing stones on the high knoll, their runes waking after full dark
  const henge = buildHenge(scene, -60, 180);
  let hengeSeen = false;
  const meteors = new MeteorShower(scene);
  const comet = new Comet(scene);
  const murmur = new Murmuration(scene);
  murmur.onWitness = (roostName) => {
    showToast('Starlings wheel above ' + roostName + ' — a living storm of wings.', 6000);
    unlockAch('murmuration');
  };
  murmur.onGather = (roost) => {
    showToast('Starlings are gathering over ' + roost.name + ' tonight — the sky will murmur at dusk.', 5000);
  };
  const wisps = new Wisps(scene);
  wisps.onFlee = (n) => {
    if (n === 1) showToast("A will-o'-the-wisp darts away, relighting farther off. Folklore says: follow it.", 5000);
    else if (n === 2) showToast('The light leaps again — closer to whatever it is guarding.', 4000);
  };
  const owls = new Owls(scene);
  const hawks = new Hawk(scene);
  let hawkSeen = false;
  hawks.onLook = () => {
    audio.kite();
    if (!hawkSeen) {
      hawkSeen = true;
      unlockAch('hawkwind');
      showToast('You stand under a circling hawk until it folds a little and comes down to look — the same wind carries both of you.', 5600, true);
    }
  };
  hawks.onStoop = () => audio.kite();
  let lastRainL = -1, lastSnowL = -1, lastWindL = -1;   // weather-audio throttle keys
  const frost = new FrostSmoke(scene);
  let frostSeen = false;
  let ffSyncSeen = false;

  // ---------- midday mirage: a pale lake over the south basin ----------
  // Heat lays a sheet of "water" on the far ground: three additive discs on
  // the basin floor, shimmering, that fade out as you ride close enough to
  // know. Seen from the kite ridge at midday it reads as a lake; at arm's
  // length it is gone, which is the point.
  const MIRAGE_C = { x: 100, z: 150 };
  const mirageG = new THREE.Group();
  const mirageMats = [];
  const mirageBase = [0.7, 0.55, 0.42];
  for (let i = 0; i < 3; i++) {
    const mm = new THREE.MeshBasicMaterial({
      color: 0xd7ecf4, transparent: true, opacity: 0,
      alphaMap: makeShadowTexture(),
      depthWrite: false, side: THREE.DoubleSide
    });
    const disc = new THREE.Mesh(new THREE.CircleGeometry([34, 22, 12][i], 26), mm);
    disc.rotation.x = -Math.PI / 2;
    disc.position.y = 0.3 + i * 0.06;
    mirageG.add(disc);
    mirageMats.push(mm);
  }
  mirageG.position.set(MIRAGE_C.x, terrainHeight(MIRAGE_C.x, MIRAGE_C.z), MIRAGE_C.z);
  scene.add(mirageG);
  let mirageOp = 0, mirageD = 999, mirageSeen = false;
  owls.onHoot = (n) => {
    audio.hoot();
    if (n === 1) showToast('An owl calls from the wolfwood dark — two amber eyes, unblinking.', 4500);
    else if (n === 3) unlockAch('owlthree');
  };
  const wishStones = buildWishingStones(scene, WISHING_STONES);
  try {
    const found = JSON.parse(localStorage.getItem('longRideHome.wishes') || '[]');
    for (const s of wishStones) if (found.includes(s.def.id)) { s.found = true; s.rune.material.color.set(0xffe066); }
  } catch (e) {}
  const fireworks = new Fireworks(scene, particles);
  const roadMat = buildRoads(scene).userData.roadMat;
  const watchtower = buildWatchtower(scene);
  const hideout = buildHideout(scene);
  // ----- the trapper's cache: paw-prints in fresh snow lead to a waxed bundle -----
  // A fixed narrative trail — SnowTracks (the instanced circle mesh) is the
  // rider's own prints, a different thing entirely. Fourteen prints curve from
  // the wolfwood edge to a boulder where a trapper left a bundle and a note
  // for the rider who keeps the road. The prints fade with the snow pipeline;
  // the bundle and boulder are year-round, so the nook can be found any season.
  const CACHE = { x: -98, z: 48 };
  const cacheBundle = (() => {
    const printG = new THREE.CircleGeometry(0.2, 8);
    printG.rotateX(-Math.PI / 2);
    const printM = new THREE.MeshBasicMaterial({ color: 0x51677f, transparent: true, opacity: 0, depthWrite: false });
    const prints = new THREE.InstancedMesh(printG, printM, 20);
    prints.frustumCulled = false;
    const mm = new THREE.Matrix4();
    const q = new THREE.Quaternion();
    const v = new THREE.Vector3();
    const one = new THREE.Vector3(1, 1, 1);
    for (let i = 0; i < 20; i++) {
      const u = i / 19;
      const x = -128 + u * 30 + Math.sin(u * 5.1) * 2.2;
      const z = 26 + u * 22 + Math.cos(u * 4.3) * 1.8;
      q.setFromEuler(new THREE.Euler(0, Math.sin(i * 2.7) * 0.9, 0));
      mm.compose(v.set(x, terrainHeight(x, z) + 0.07, z), q, one);
      prints.setMatrixAt(i, mm);
    }
    scene.add(prints);
    const g = new THREE.Group();
    const h = terrainHeight(CACHE.x, CACHE.z);
    g.position.set(CACHE.x, h, CACHE.z);
    // light stone: the first pass's dark grey read as a hole in the snow
    const rock = new THREE.Mesh(new THREE.DodecahedronGeometry(1.5, 0), new THREE.MeshLambertMaterial({ color: 0x9a938a }));
    rock.position.set(0.4, 0.7, 0.2);
    rock.scale.set(1.2, 0.9, 1.1);
    g.add(rock);
    // bundle on the APPROACH side (-z, where the prints come from) so the
    // rider sees it before the boulder hides it — first pass put it behind
    const wrap = new THREE.Mesh(new THREE.BoxGeometry(0.7, 0.32, 0.44), new THREE.MeshLambertMaterial({ color: 0x8a4a3a }));
    wrap.position.set(-0.5, 0.16, -0.8);
    g.add(wrap);
    const strap = new THREE.Mesh(new THREE.BoxGeometry(0.74, 0.06, 0.48), new THREE.MeshLambertMaterial({ color: 0xd8cfae }));
    strap.position.set(-0.5, 0.33, -0.8);
    g.add(strap);
    scene.add(g);
    return { prints, printM, strap, open: false };
  })();
  const camp = buildWaysideCamp(scene);
  const shrine = buildWayshrine(scene, -60, 100);
  const lanternFest = buildLanternFestival(scene);
  const skyMirror = buildSkyMirror(scene, -240, -10);
  const fallenStar = buildFallenStar(scene, -160, -250);
  const eldest = buildEldestTree(scene, -215, 150);
  const peaks = buildDistantPeaks(scene);
  const hollow = buildCrystalHollow(scene, 100, -260);
  const dashBoard = buildDashBoard(scene);
  const glade = buildStarlitGlade(scene, -255, 60);
  const stag = buildSpectralStag(scene);

  // ---------- journal residents: every species the rider meets gets written down ----------
  const posOf = o => (o && o.position) ? o.position : (o && o.group) ? o.group.position : (o && o.g) ? o.g.position : o;
  const BESTIARY = [
    { id: 'deer', name: 'Red Deer', r: 16, line: 'Nine red deer graze the slopes; they taste the wind before they run.', pos: () => deerList },
    { id: 'rabbit', name: 'Rabbit', r: 12, line: 'A rabbit sits up in the grass like a small accusation.', pos: () => rabbitList },
    { id: 'fox', name: 'Red Fox', r: 13, line: 'A red fox keeps the ditch line and watches you keep the road.', pos: () => foxes.foxes },
    { id: 'owl', name: 'Tawny Owl', r: 13, line: 'An owl waits in the Wolfwood with all the patience you never learned.', pos: () => owls.owls },
    { id: 'hawk', name: 'Red-tailed Hawk', r: 46, line: 'A hawk writes the valley down in wind from sixty metres up; you noted it by standing under its circuit.', pos: () => hawks.list.map(h => h.g) },
    { id: 'butterfly', name: 'Meadow Butterfly', r: 12, line: 'The meadow keeps its weather in wings; you noted them where the flowers hold their council.', pos: () => butterflies.items.map(b => b.group) },
    { id: 'otter', name: 'River Otter', r: 12, line: 'An otter rolls the current like a problem it has already solved.', pos: () => otters.list },
    { id: 'heron', name: 'Heron', r: 12, line: 'A heron stands in the shallows — an old statue that breathes.', pos: () => heronList },
    { id: 'duck', name: 'Duck Family', r: 10, line: 'A mother duck leads three ducklings in a line across the river.', pos: () => [ducks.members[0].g] },
    { id: 'kingfisher', name: 'Kingfisher', r: 9, line: 'A kingfisher stitches the river whole in one blue stroke.', pos: () => [kingfisher.group] },
    { id: 'stag', name: 'The Spectral Stag', r: 15, line: 'A stag of light crosses when the valley is still enough to see it.', pos: () => stag.group.visible ? [stag.group] : null },
    { id: 'cat', name: 'Emberstead Cat', r: 8, line: 'The village cat naps by the green as if the village were hers. (It is.)', pos: () => [{ x: cat.ax, z: cat.az }] },
    { id: 'beaver', name: 'Beaver', r: 10, line: 'A beaver works a lodge of crossed branches; the river bends to whoever chops it.', pos: () => [beaver.group] }
  ];
  let bestSeen = new Set();
  try { bestSeen = new Set(JSON.parse(localStorage.getItem('longRideHome.best') || '[]')); } catch (e) {}
  function updateBestiary() {
    for (const e of BESTIARY) {
      if (bestSeen.has(e.id)) continue;
      const arr = e.pos();
      if (!arr) continue;
      for (const o of arr) {
        const v = posOf(o);
        if (!v) continue;
        if (Math.hypot(active().pos.x - v.x, active().pos.z - v.z) < e.r) {
          bestSeen.add(e.id);
          try { localStorage.setItem('longRideHome.best', JSON.stringify([...bestSeen])); } catch (err) {}
          showToast('Noted in your journal — ' + e.name + '. ' + e.line, 4600);
          if (bestSeen.size === BESTIARY.length) {
            unlockAch('bestiary');
            showToast('Every resident of the valley written down — the journal is full of breath.', 5200);
          }
          break;
        }
      }
    }
  }
  // horizon-haze palette for the distant peaks (tinted per-frame behind the fog line)
  const PEAK_DAY = new THREE.Color(0xc8d8e4), PEAK_DUSK = new THREE.Color(0xe8935a), PEAK_NIGHT = new THREE.Color(0x151d33);
  const PEAK_ROCK = new THREE.Color(0x5a6472), PEAK_SNOW = new THREE.Color(0xeef2f8);
  const _peakHaze = new THREE.Color();
  // alpenglow: snow-only rose for the narrow windows after sunset / before sunrise
  const ALP_ROSE = new THREE.Color(0xf5a08c);
  let alpOp = 0, alpenglowSeen = false;
  const audio = new GameAudio();
  // a backgrounded tab: the valley waits. WebAudio does not follow rAF — without
  // this the music and ambience keep sounding on a phone battery while the game
  // is not even on screen. Resume only if the player had sound on.
  document.addEventListener('visibilitychange', () => {
    // phones kill background tabs without warning: bank the ride before the
    // browser does it for us. save() carries its own clobber guard.
    if (document.hidden && state.mode !== 'title') save();
    if (!audio.ctx) return;
    try {
      if (document.hidden) audio.ctx.suspend();
      else if (audio.enabled) audio.ctx.resume();
    } catch (e) { /* a context that refuses to wait just keeps waiting */ }
  });
  // iOS Safari leans on pagehide rather than visibilitychange on close/switch
  window.addEventListener('pagehide', () => { if (state.mode !== 'title') save(); });
  const frogChorus = new FrogChorus(scene, POND, ripplePool, audio, () => unlockAch('springchorus'));
  const music = new AmbientMusic(audio);

  // ---------- achievements ----------
  let achUnlocked = new Set();
  try { achUnlocked = new Set(JSON.parse(localStorage.getItem('longRideHome.ach') || '[]')); } catch (e) {}
  const achQueue = [];
  let achShowing = false;
  function unlockAch(id) {
    if (achUnlocked.has(id)) return;
    achUnlocked.add(id);
    // a small tick in the hand on phones, where the toast is the only feedback
    if (navigator.vibrate) navigator.vibrate(12);
    try { localStorage.setItem('longRideHome.ach', JSON.stringify([...achUnlocked])); } catch (e) {}
    achQueue.push(id);
    renderAchPanel();
    pumpAchToast();
  }
  function pumpAchToast() {
    if (achShowing || achQueue.length === 0) return;
    achShowing = true;
    const id = achQueue.shift();
    const def = ACHIEVEMENTS.find(a => a.id === id);
    document.getElementById('ach-toast-name').textContent = def.name;
    document.getElementById('ach-toast-desc').textContent = def.desc;
    const toast = document.getElementById('ach-toast');
    toast.classList.add('show');
    audio.chime();
    setTimeout(() => {
      toast.classList.remove('show');
      achShowing = false;
      setTimeout(pumpAchToast, 600);
    }, 3400);
  }
  function renderAchPanel() {
    const el = document.getElementById('ach-list');
    el.innerHTML = '';
    for (const a of ACHIEVEMENTS) {
      const got = achUnlocked.has(a.id);
      const d = document.createElement('div');
      d.className = 'ach ' + (got ? 'got' : 'locked');
      d.innerHTML = '<div class="an">' + (got ? '✓ ' : '🔒 ') + a.name + '</div><div class="ad">' + a.desc + '</div>';
      el.appendChild(d);
    }
    document.getElementById('ach-btn').textContent = '🏆 ' + achUnlocked.size + '/' + ACHIEVEMENTS.length;
  }
  document.getElementById('ach-btn').addEventListener('click', () => {
    document.getElementById('ach-panel').classList.toggle('hidden');
  });
  document.getElementById('ach-btn').classList.remove('hidden');
  renderAchPanel();

  // ---------- stamina / sprint ----------
  let stamina = 100;
  let exhausted = false;
  const STAMINA_MAX = 100;

  // hoof dust color helper
  const DUST_COLOR = new THREE.Color(0x9a8a68);
  const SPARK_COLOR = new THREE.Color(0xffd878);
  const RAIN_SPLASH = new THREE.Color(0x8ab4d8);

  // ---------- landmarks & discovery ----------
  const LANDMARKS = [
    { name: 'Emberstead', x: 0, z: 300, r: 60 },
    { name: 'The Singing Falls', x: waterfall.x - 4, z: waterfall.z, r: 30 },
    { name: "Grandpa's Marker", x: 60, z: -140, r: 25 },
    { name: 'The Wolfwood', x: -180, z: 60, r: 70 },
    { name: 'The Old Mine', x: -70, z: -335, r: 20 },
    { name: "Mara's Cabin", x: cabin.x, z: cabin.z, r: 20 },
    { name: 'The Blue Spring', x: 220, z: 180, r: 35 },
    { name: 'Windward Cliffs', x: -40, z: -300, r: 60 },
    { name: 'The Last Light', x: lighthouse.x, z: lighthouse.z, r: 30 },
    { name: "Watcher's Tower", x: watchtower.x, z: watchtower.z, r: 25 },
    { name: 'Rope Bridge', x: bridge.x, z: bridge.z, r: 22 },
    { name: 'The Old Windmill', x: windmill.x, z: windmill.z, r: 30 },
    { name: 'The Old Stone Mill', x: mill.x, z: mill.z, r: 22 },
    { name: 'The Old Farmstead', x: farmstead.x, z: farmstead.z, r: 26 },
    { name: 'The Standing Stones', x: stoneCircle.x, z: stoneCircle.z, r: 28 },
    { name: 'The Drawbridge', x: drawbridge.x, z: drawbridge.z, r: 24 },
    { name: "The Hunter's Hideout", x: hideout.x, z: hideout.z, r: 22 },
    { name: "The Wanderer's Camp", x: camp.x, z: camp.z, r: 18 },
    { name: 'The Wayshrine', x: shrine.x, z: shrine.z, r: 16 },
    { name: 'The Sky Mirror', x: skyMirror.x, z: skyMirror.z, r: 16 },
    { name: 'The Fallen Star', x: fallenStar.x, z: fallenStar.z, r: 16 },
    { name: 'The Eldest Tree', x: eldest.x, z: eldest.z, r: 24 },
    { name: 'The Crystal Hollow', x: hollow.x, z: hollow.z, r: 20 },
    { name: 'The Starlit Glade', x: glade.x, z: glade.z, r: 16 },
    // the cave from the owl's-door batch: discovery, map marker and map
    // fast travel come free with the list entry
    { name: 'The Wolfwood Cave', x: -205, z: 118, r: 16 }
  ];
  const discovered = new Set();
  let discoveryTimer = null;
  function checkDiscovery() {
    for (const lm of LANDMARKS) {
      if (!discovered.has(lm.name) && active().distanceTo(lm.x, lm.z) < lm.r) {
        discovered.add(lm.name);
        if (discovered.size >= 5) unlockAch('explorer');
        if (discovered.size >= LANDMARKS.length) unlockAch('cartographer');
        const el = document.getElementById('discovery');
        document.getElementById('discovery-name').textContent = lm.name;
        el.style.opacity = 1;
        audio.chime();
        clearTimeout(discoveryTimer);
        discoveryTimer = setTimeout(() => el.style.opacity = 0, 3000);
        saveDiscovered();
        if (lm.name === "The Hunter's Hideout") discoverHideout();
        if (lm.name === "The Wanderer's Camp") discoverCamp();
        if (lm.name === 'The Wayshrine') discoverShrine();
        if (lm.name === 'The Sky Mirror') discoverSkyMirror();
        if (lm.name === 'The Fallen Star') discoverFallenStar();
        if (lm.name === 'The Eldest Tree') discoverEldest();
        if (lm.name === 'The Crystal Hollow') discoverCrystalHollow();
        if (lm.name === 'The Starlit Glade') discoverStarlitGlade();
        if (lm.name === 'The Old Stone Mill') unlockAch('stonemill');
        if (lm.name === 'The Old Farmstead') unlockAch('farmstead');
      }
    }
  }
  function saveDiscovered() {
    try { localStorage.setItem('longRideHome.discovered', JSON.stringify([...discovered])); } catch (e) {}
  }
  try {
    const d = JSON.parse(localStorage.getItem('longRideHome.discovered') || '[]');
    d.forEach(n => discovered.add(n));
  } catch (e) {}
  // restore the world-state flags for landmarks already discovered in a past session,
  // otherwise their lanterns stay dark and their interactions stay locked after a reload
  if (discovered.has("The Hunter's Hideout")) {
    hideout.discovered = true;
    hideout.lanternGlass.material.emissive.setHex(0xffaa55);
    hideout.lanternGlass.material.emissiveIntensity = 1;
    hideout.lanternLight.intensity = 1.2;
  }
  if (discovered.has("The Wanderer's Camp")) {
    camp.discovered = true;
    camp.emberMat.emissive.setHex(0xff5a20);
    camp.emberMat.emissiveIntensity = 0.8;
  }
  try {
    if (localStorage.getItem('longRideHome.starTaken') === '1') fallenStar.shardTaken = true;
    if (localStorage.getItem('longRideHome.geodeTouched') === '1') hollow.touched = true;
  } catch (e) {}

  // ---------- goal beacon (floating light column at current objective) ----------
  const beaconCol = new THREE.Mesh(
    new THREE.CylinderGeometry(1.6, 2.4, 60, 10, 1, true),
    new THREE.MeshBasicMaterial({ color: 0xe8b04a, transparent: true, opacity: 0.28, side: THREE.DoubleSide, fog: false })
  );
  beaconCol.visible = false;
  scene.add(beaconCol);

  // ---------- input ----------
  const keys = {};
  // ---------- touch controls: phones and tablets get thumbs, not keyboards ----------
  const isTouch = ('ontouchstart' in window) || (navigator.maxTouchPoints || 0) > 0
    || location.search.indexOf('touch=1') >= 0;
  if (isTouch) {
    document.getElementById('touch').classList.remove('hidden');
    document.body.classList.add('touch');
    const ch = document.getElementById('controls-hint');
    if (ch) ch.innerHTML = 'Thumbs: ◀ ▶ steer · ▲ ride · ✦ gallop · ▼ slow<br>E talk / interact · C camera<br>M map · P photo · Y gallery · X stone-skip · O snowball (winter) · ☾ stargaze · 🏮 lantern<br>In photo mode: ◯ shutter · POSE · FILTER · THIRDS (I on a keyboard) · ✕ exit';
    const hold = (id, codes) => {
      const el = document.getElementById(id);
      const on = e => { e.preventDefault(); codes.forEach(c => { keys[c] = true; }); el.classList.add('down'); };
      const off = () => { codes.forEach(c => { keys[c] = false; }); el.classList.remove('down'); };
      el.addEventListener('pointerdown', on);
      el.addEventListener('pointerup', off);
      el.addEventListener('pointercancel', off);
      el.addEventListener('pointerleave', off);
    };
    hold('t-left', ['KeyA']);
    hold('t-right', ['KeyD']);
    hold('t-ride', ['KeyW']);
    hold('t-slow', ['KeyS']);
    hold('t-gallop', ['KeyW', 'ShiftLeft']);
    const tap = (id, code) => {
      document.getElementById(id).addEventListener('pointerdown', e => {
        e.preventDefault();
        window.dispatchEvent(new KeyboardEvent('keydown', { code }));
      });
    };
    tap('t-act', 'KeyE');
    tap('t-cam', 'KeyC');
    tap('t-map', 'KeyM');
    tap('t-photo', 'KeyP');
    tap('t-throw', 'KeyX');
    tap('t-snow', 'KeyO');
    tap('t-gallery', 'KeyY');
    tap('t-sky', 'KeyK');
    tap('t-lantern', 'KeyG');
    // photo mode on touch: shutter, pose cycle, filter cycle, exit.
    // Re-parented out of #hud first: photo mode fades #hud to opacity 0 to
    // frame the world, and a parent's opacity cannot be overridden by children.
    document.body.appendChild(document.getElementById('photo-touch'));
    document.getElementById('pt-shoot').addEventListener('pointerdown', e => {
      e.preventDefault();
      pendingCapture = true;
    });
    let poseStep = 0;
    document.getElementById('pt-pose').addEventListener('pointerdown', e => {
      e.preventDefault();
      poseStep = (poseStep + 1) % 4;
      if (poseStep === 0) setPhotoPose(null);
      else window.dispatchEvent(new KeyboardEvent('keydown', { code: ['Digit1', 'Digit2', 'Digit3'][poseStep - 1] }));
    });
    document.getElementById('pt-filter').addEventListener('pointerdown', e => {
      e.preventDefault();
      window.dispatchEvent(new KeyboardEvent('keydown', { code: 'KeyU' }));
    });
    tap('pt-exit', 'KeyP');
    tap('pt-grid', 'KeyI');
    // phone menu sheet: the four corner chips measured 30-33 px tall on phones,
    // under the 44 px tap ideal; on touch they collapse into one 48 px chip
    // that opens a sheet of 56 px rows (logged mobile gap, POLISH_NOTES)
    const menuBtnEl = document.getElementById('menu-btn');
    const menuSheetEl = document.getElementById('menu-sheet');
    const setMenuSheet = (on) => {
      menuSheetEl.classList.toggle('open', on);
      if (on) document.getElementById('ms-ach').textContent =
        document.getElementById('ach-btn').textContent.replace('🏆 ', '');
    };
    menuBtnEl.addEventListener('pointerdown', e => { e.preventDefault(); setMenuSheet(true); });
    menuSheetEl.querySelector('.backdrop').addEventListener('pointerdown', () => setMenuSheet(false));
    // swipe the sheet down to dismiss: phones have no Esc and the backdrop is
    // already one gesture — a drag is the natural third. Rows act on pointerup
    // with a movement guard so a swipe starting on a row never fires the row.
    let swipeY = null;
    menuSheetEl.addEventListener('pointerdown', e => { swipeY = e.clientY; });
    menuSheetEl.addEventListener('pointermove', e => {
      if (swipeY !== null && e.clientY - swipeY > 60) {
        swipeY = null;
        setMenuSheet(false);
      }
    });
    for (const ev of ['pointerup', 'pointercancel']) {
      menuSheetEl.addEventListener(ev, () => { swipeY = null; });
    }
    for (const row of menuSheetEl.querySelectorAll('.row')) {
      row.addEventListener('pointerdown', e => { e.preventDefault(); row._ry = e.clientY; });
      row.addEventListener('pointerup', e => {
        const ry = row._ry;
        row._ry = null;
        if (ry == null || !menuSheetEl.classList.contains('open')) return;
        if (Math.abs(e.clientY - ry) > 12) return;
        setMenuSheet(false);
        // action rows: the wolf trio has no key on a phone, so the sheet carries
        // them — dispatch the same keydown the keyboard path uses
        const act = row.dataset.act;
        if (act) {
          if (act === 'pounce' && !wolfMode) {
            showToast("The pounce is the wolf's move — the wolf row changes you first.", 3200);
            return;
          }
          if (act === 'skip') {
            if (active().distanceTo(FISH_SPOT.x, FISH_SPOT.z) >= 14) {
              showToast('No water here worth skipping — the Blue Spring is where stones fly.', 3200);
              return;
            }
            window.dispatchEvent(new KeyboardEvent('keydown', { code: 'KeyZ' }));
            return;
          }
          if (act === 'cook') {
            if (!(state.interactTarget && state.interactTarget.kind === 'camp')) {
              showToast('The pot hangs at camp — rest by a fire first.', 3200);
              return;
            }
            if (!(stats.fish > 0)) {
              showToast('Saddlebag empty — a catch from the spring or the ford would do.', 3200);
              return;
            }
            window.dispatchEvent(new KeyboardEvent('keydown', { code: 'KeyQ' }));
            return;
          }
          const code = act === 'wolf' ? 'KeyV' : act === 'howl' ? 'KeyH' : 'Space';
          window.dispatchEvent(new KeyboardEvent('keydown', { code }));
          return;
        }
        document.getElementById(row.dataset.for).click();
      });
    }
  }
  window.addEventListener('keydown', e => {
    keys[e.code] = true;
    if (e.code === 'KeyE') { if (!tryEncounterInteract()) onInteract(); }
    if (e.code === 'KeyC') cycleCamera();
    if (e.code === 'KeyR') respawnOnNearestRoad();
    if (e.code === 'KeyP' && state.mode !== 'title') setPhotoMode(!photoMode);
    if (e.code === 'KeyI' && photoMode) togglePhotoGrid();
    if (photoMode && (e.code === 'Digit1' || e.code === 'Digit2' || e.code === 'Digit3')) {
      const p = ['proud', 'graze', 'turn'][Number(e.code.slice(-1)) - 1];
      setPhotoPose(photoPose === p ? null : p);
    }
    if (photoMode && e.code === 'KeyU') {
      photoFilter = (photoFilter + 1) % PHOTO_FILTERS.length;
      showToast('Filter — ' + PHOTO_FILTERS[photoFilter].name, 2600);
      updatePhotoHint();
    }
    if (e.code === 'Escape') { const gal = $('photo-gallery'); if (!gal.classList.contains('hidden')) { gal.classList.add('hidden'); return; } if (!$('credits').classList.contains('hidden')) { hideCredits(); return; } if (!settingsEl.classList.contains('hidden')) { settingsEl.classList.add('hidden'); return; } if (!$('journal').classList.contains('hidden')) { toggleJournal(); return; } if (!$('stats-panel').classList.contains('hidden')) { toggleStats(); return; } if (photoMode) setPhotoMode(false); if (stargaze) toggleStargaze(); closeWorldMap(); }
    if (e.code === 'KeyJ') toggleJournal();
    if (e.code === 'KeyM' && state.mode !== 'title') toggleWorldMap();
    if (e.code === 'KeyT' && state.mode !== 'title') toggleStats();
    if (e.code === 'KeyB' && state.mode !== 'title') { audio.whinny(); horseShakeT = 1.2; }
    if (e.code === 'KeyZ' && state.mode !== 'title' && !photoMode && active().distanceTo(FISH_SPOT.x, FISH_SPOT.z) < 14) startSkip();
    if (e.code === 'KeyN' && state.mode !== 'title') cycleTimeFlow();
    if (e.code === 'KeyK' && state.mode !== 'title' && !photoMode) { if (!stargaze && nightFactor <= 0.45) showToast('The sky is too bright to read the stars — come back after dark.', 4200); else toggleStargaze(); }
    if (e.code === 'KeyL' && state.mode !== 'title') {
      const on = music.toggle();
      showToast(on ? 'The valley hums — ambient music on.' : 'Ambient music off.', 2500);
    }
    if (e.code === 'KeyV' && state.mode !== 'title') toggleWolfMode();
    if (e.code === 'KeyH' && state.mode !== 'title') {
      if (Math.hypot(active().pos.x - cave.mouth.x, active().pos.z - cave.mouth.z) < 30) doCaveCall();
      else doHowl();
    }
    if (e.code === 'Space' && state.mode !== 'title' && wolfMode) tryWolfPounce();
    else if (e.code === 'Space' && state.mode !== 'title') rider.tryJump();
    if (e.code === 'KeyG' && state.mode !== 'title') toggleLantern();
    if (e.code === 'KeyF' && photoMode) { pendingCapture = true; }
    // F: fast travel — from a camp, or anywhere once the hideout is found (hideout = menu hub)
    if (e.code === 'KeyF' && !photoMode && state.mode !== 'title' && ((state.interactTarget && state.interactTarget.kind === 'camp') || hideout.discovered)) campFastTravel();
    if (e.code === 'KeyQ' && !photoMode && state.mode !== 'title' && state.interactTarget && state.interactTarget.kind === 'camp') cookFish();
    if (e.code === 'KeyY' && state.mode !== 'title') toggleGallery();
    if (['ArrowUp','ArrowDown','ArrowLeft','ArrowRight','Space'].includes(e.code)) e.preventDefault();
  });
  window.addEventListener('keyup', e => { keys[e.code] = false; });

  // drag to orbit camera — pointer events, so phones get the same look the
  // photo-mode hint promises; vertical drag pitches (the sky was otherwise
  // above the frame's top edge all day: hawks, sundog crowns, aurora)
  let camYawOffset = 0, camPitchOffset = 0, dragging = false, lastMX = 0, lastMY = 0;
  renderer.domElement.style.touchAction = 'none';   // phones must not hand the drag back to the browser
  renderer.domElement.addEventListener('pointerdown', e => { dragging = true; lastMX = e.clientX; lastMY = e.clientY; });
  window.addEventListener('pointerup', () => dragging = false);
  window.addEventListener('pointercancel', () => dragging = false);
  window.addEventListener('pointermove', e => {
    if (!dragging) return;
    camYawOffset += (e.clientX - lastMX) * 0.005;
    camPitchOffset = Math.max(-0.35, Math.min(0.85, camPitchOffset - (e.clientY - lastMY) * 0.004));
    lastMX = e.clientX; lastMY = e.clientY;
  });

  // ---------- camera modes ----------
  const CAM_MODES = ['chase', 'close', 'cinematic'];
  let camMode = 0;
  function cycleCamera() { camMode = (camMode + 1) % CAM_MODES.length; showToast(cameraLabel()); }
  function cameraLabel() { return 'Camera: ' + CAM_MODES[camMode]; }

  // N key: cycle the flow of time — normal, double, paused, then back to auto-normal
  const TIME_FLOWS = [
    { speed: 1 / 480, auto: true,  label: 'Time flows on.' },
    { speed: 1 / 240, auto: true,  label: 'Time hurries — the sun races overhead.' },
    { speed: 0,       auto: false, label: 'Time holds its breath.' },
    { speed: 1 / 90,  auto: true,  label: 'Time flies — night before you know it.' }
  ];
  let timeFlowIdx = 0;
  function cycleTimeFlow() {
    timeFlowIdx = (timeFlowIdx + 1) % TIME_FLOWS.length;
    const f = TIME_FLOWS[timeFlowIdx];
    dayNight.speed = f.speed;
    dayNight.auto = f.auto;
    showToast(f.label, 2500);
    if (f.auto) document.getElementById('set-time').value = 'auto';
  }

  const camTarget = new THREE.Vector3(
    rider.pos.x - Math.sin(rider.heading) * 11,
    rider.pos.y + 5.5,
    rider.pos.z - Math.cos(rider.heading) * 11
  );
  let titleT0 = null;   // the clock the title window holds still
  // the title is a window, not a wall: a slow orbit over the river bend while
  // the menu waits, so the first thing a player sees is the valley itself.
  // Day/night eases in so the sky actually lights the window (the clock itself
  // holds still); weather and animals stay frozen and the drift is the motion.
  // Called from the loop ahead of the title guard — updateCamera never runs up here.
  function updateTitleCamera(dt) {
    if (titleT0 === null) titleT0 = dayNight.time;   // captured on the first title frame
    dayNight.update(dt);
    dayNight.time = titleT0;   // the day waits on the menu: lights ease, the clock does not
    const a = performance.now() * 0.001 * 0.03;
    const cx = 18, cz = 140;
    const px = cx + Math.cos(a) * 80, pz = cz + Math.sin(a) * 80;
    camera.position.set(px, Math.max(terrainHeight(px, pz) + 8, 26), pz);
    camTarget.copy(camera.position);
    camera.lookAt(cx, terrainHeight(cx, cz) + 4, cz);
  }

  function updateCamera(dt) {
    // sitting: over the shoulder into the view the bench faces, until you move
    if (sit.active && sit.b) {
      const b = sit.b;
      const by = terrainHeight(b.x, b.z);
      const fx = Math.sin(b.yaw), fz = Math.cos(b.yaw);
      // over-the-shoulder, shifted right so the sitter reads left of the
      // minimap instead of hiding behind it
      const rx = -fz, rz = fx;
      camTarget.lerp(SIT_EYE.set(b.x - fx * 3.7 + rx * 1.2, by + 3.1, b.z - fz * 3.7 + rz * 1.2), Math.min(1, dt * 3));
      camera.position.copy(camTarget);
      camera.lookAt(b.x + fx * 18 + rx * 2.6, by + 0.9, b.z + fz * 18 + rz * 2.6);
      return;
    }
    const mode = CAM_MODES[camMode];
    const pl = active();   // camera follows whichever mount is active
    const h = pl.heading + camYawOffset;
    let dist, height, lookAhead;
    if (mode === 'chase')      { dist = 11; height = 5.5; lookAhead = 6; }
    else if (mode === 'close') { dist = 6.5; height = 3.2; lookAhead = 4; }
    else                       { dist = 16; height = 9; lookAhead = 8; }
    if (wolfMode) { dist *= 0.8; height *= 0.75; }   // the wolf is lower — tighten the rig

    const behind = new THREE.Vector3(
      pl.pos.x - Math.sin(h) * dist,
      0,
      pl.pos.z - Math.cos(h) * dist
    );
    behind.y = terrainHeight(behind.x, behind.z) + height;

    // Building avoidance: if the desired camera spot sits inside a building
    // footprint, walk it in toward the rider until it is clear. Inside one,
    // the roof cone culls away from the inside and the clipped wall-top fills
    // the bottom of the screen with a flat band.
    if (BUILD_FOOTPRINTS.length) {
      const inFoot = (fx, fz) => {
        for (const b of BUILD_FOOTPRINTS) {
          if (Math.abs(fx - b.x) < b.hw + 0.8 && Math.abs(fz - b.z) < b.hd + 0.8) return true;
        }
        return false;
      };
      if (inFoot(behind.x, behind.z)) {
        const bx = behind.x - pl.pos.x, bz = behind.z - pl.pos.z;
        const bl = Math.hypot(bx, bz) || 1;
        for (let d = dist; d >= 3; d -= 0.5) {
          const cx = pl.pos.x + (bx / bl) * d;
          const cz = pl.pos.z + (bz / bl) * d;
          if (!inFoot(cx, cz)) { behind.x = cx; behind.z = cz; break; }
        }
        behind.y = terrainHeight(behind.x, behind.z) + height;
      }
    }

    // ridge avoidance: on summit ridges the ground between camera and rider
    // can sit above the sight line and fill the frame with rock — lift the
    // camera just enough that the sight line clears the slope
    {
      const targetY = pl.pos.y + 2.2;
      for (let i = 1; i <= 6; i++) {
        const f = i / 7;
        const g = terrainHeight(behind.x + (pl.pos.x - behind.x) * f, behind.z + (pl.pos.z - behind.z) * f) + 1.5;
        const minY = (g - targetY * f) / (1 - f);
        if (minY > behind.y) behind.y = minY;
      }
    }

    camTarget.lerp(behind, Math.min(1, dt * 4));
    camera.position.copy(camTarget);

    const look = new THREE.Vector3(
      pl.pos.x + Math.sin(pl.heading) * lookAhead,
      pl.pos.y + (wolfMode ? 1.6 : 2.5) + (sgPitch + camPitchOffset) * (dist + lookAhead) * 2,
      pl.pos.z + Math.cos(pl.heading) * lookAhead
    );
    camera.lookAt(look);

    // subtle camera shake at full gallop for a sense of speed — the calm-ride
    // pin (settings) stands it down for motion-sensitive eyes
    const sp = Math.abs(pl.speed);
    if (sp > 20 && !calmRide) {
      const shake = (sp - 20) / 8 * 0.06;
      gallopShake = shake;
      const t = performance.now() * 0.001;
      camera.position.x += Math.sin(t * 37) * shake;
      camera.position.y += Math.sin(t * 43) * shake;
    } else {
      gallopShake = 0;
    }
  }

  // ---------- story engine ----------
  const SAVE_KEY = 'longRideHome.save.v1';
  const state = {
    mode: 'title',            // title | story | freeroam
    chapter: 0,               // index into STORY.chapters
    phase: 'idle',            // intro | objective | outro | done
    collected: 0,
    dialogueQueue: [],        // array of {text, chapter}
    onDialogueEnd: null,
    interactTarget: null,     // {kind:'npc'|'goal', ...}
    beaconLit: false,
    ambientTimer: 25
  };

  let collectibles = [];      // current chapter's collectible items
  let gotoWaitHinted = false; // one-time "the marker waits" toast per chapter

  function save() {
    try {
      // freeroam must never clobber a story save: one click on "Free Roam Only"
      // used to autosave over the chapter progress and the story was gone at the
      // next reload (the freeroam note then replaced it on the title). A story
      // save outranks freeroam; a freeroam-only player has no story save to lose.
      const prev = loadSave();
      if (prev && prev.mode === 'story' && state.mode === 'freeroam') return;
      localStorage.setItem(SAVE_KEY, JSON.stringify({
        mode: state.mode === 'freeroam' ? 'freeroam' : 'story',
        chapter: state.chapter,
        phase: state.phase === 'outro' ? 'objective' : state.phase, // resume at objectives
        beaconLit: state.beaconLit,
        pos: [rider.pos.x, rider.pos.z],
        heading: rider.heading
      }));
    } catch (e) { /* private mode etc. */ }
  }
  function loadSave() {
    try { return JSON.parse(localStorage.getItem(SAVE_KEY)); } catch (e) { return null; }
  }

  // ---------- UI helpers ----------
  const $ = id => document.getElementById(id);
  const hud = $('hud'), titleEl = $('title'), dialogueEl = $('dialogue');
  const objText = $('obj-text'), objSub = $('obj-sub');
  // an empty objective box is a dark pill floating over the HUD — hide it instead
  function setObj(t, s) {
    objText.textContent = t; objSub.textContent = s;
    $('objective').classList.toggle('hidden', !t && !s);
  }
  const promptEl = $('prompt'), toastEl = $('toast'), objEl = $('objective');

  let toastTimer = null;
  // story moments (priority) hold the toast line; ambient lines yield to them
  // instead of overwriting a moonbow or a season turn mid-sentence
  let toastPriorityUntil = 0;
  function showToast(text, ms = 3500, priority) {
    if (!priority && performance.now() < toastPriorityUntil) return;
    if (priority) toastPriorityUntil = performance.now() + ms;
    toastEl.textContent = text;
    toastEl.style.opacity = 1;
    document.body.classList.add('toast-on');   // yields the free-roam banner while it's up
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => { toastEl.style.opacity = 0; document.body.classList.remove('toast-on'); }, ms);
  }

  let chapterCardTimer = null;
  function showChapterCard(num, name) {
    $('cc-num').textContent = num;
    $('cc-name').textContent = name;
    const card = $('chapter-card');
    card.classList.add('show');
    clearTimeout(chapterCardTimer);
    chapterCardTimer = setTimeout(() => card.classList.remove('show'), 3200);
  }

  // ---------- dialogue system ----------
  let typeTimer = null, fullText = '', typing = false;
  function showDialogue(lines, chapterLabel, onEnd) {
    // defensive: never let a missing/empty/undefined line reach the typewriter
    state.dialogueQueue = (Array.isArray(lines) ? lines : [lines]).filter(l => typeof l === 'string' && l.length > 0);
    if (state.dialogueQueue.length === 0) {
      // nothing to say — still run the callback so chapter flow can't stall
      const cb = onEnd || null;
      state.onDialogueEnd = null;
      if (cb) cb();
      return;
    }
    state.onDialogueEnd = onEnd || null;
    $('dlg-chapter').textContent = chapterLabel || '';
    dialogueEl.classList.remove('hidden');
    document.body.classList.add('dlg-open');
    nextLine();
  }
  function nextLine() {
    if (state.dialogueQueue.length === 0) {
      dialogueEl.classList.add('hidden');
      document.body.classList.remove('dlg-open');
      const cb = state.onDialogueEnd;
      state.onDialogueEnd = null;
      if (cb) cb();
      // a V pressed mid-conversation finally lands now (re-queues itself if the cb opened another talk)
      if (pendingWolfToggle) { pendingWolfToggle = false; toggleWolfMode(); }
      return;
    }
    fullText = String(state.dialogueQueue.shift() || '');
    if (!fullText) { nextLine(); return; }   // skip any stray empty entry
    $('dlg-text').textContent = '';
    typing = true;
    let i = 0;
    clearInterval(typeTimer);
    typeTimer = setInterval(() => {
      i += 2;
      $('dlg-text').textContent = fullText.slice(0, i);
      if (i >= fullText.length) { clearInterval(typeTimer); typing = false; }
    }, 18);
  }
  function advanceDialogue() {
    if (typing) { // skip to end of line
      clearInterval(typeTimer); typing = false;
      $('dlg-text').textContent = fullText;
      return;
    }
    nextLine();
  }
  $('dialogue-box').addEventListener('click', advanceDialogue);

  // ---------- chapter flow ----------
  function startChapter(idx) {
    state.chapter = idx;
    const ch = STORY.chapters[idx];
    state.collected = 0;
    gotoWaitHinted = false;
    state.phase = 'intro';
    // refresh the banner now — otherwise the finished chapter's objective
    // (and its beacon) stay on screen until the intro ends
    updateObjectiveHUD();

    // clear old collectibles
    for (const c of collectibles) scene.remove(c.mesh);
    collectibles = [];

    showChapterCard('Chapter ' + romanize(idx + 1), ch.title.replace(/^Chapter [IVX]+ — /, ''));

    showDialogue(ch.intro, ch.title, () => {
      state.phase = 'objective';
      spawnObjectives(ch);
      updateObjectiveHUD();
      save();
    });
  }

  function romanize(n) {
    return ['I','II','III','IV','V','VI','VII','VIII'][n - 1] || n;
  }

  function spawnObjectives(ch) {
    if (ch.collectSpots && ch.objectives.some(o => o.type === 'collect')) {
      const color = ch.id === 3 ? 0x55c8e8 : 0xe8b04a;
      collectibles = buildCollectibles(scene, ch.collectSpots, color);
    }
  }

  function currentGoto() {
    if (state.phase !== 'objective') return null;
    const ch = STORY.chapters[state.chapter];
    return ch.objectives.find(o => o.type === 'goto');
  }

  function updateObjectiveHUD() {
    if (state.mode !== 'story') { setObj('', ''); beaconCol.visible = false; return; }
    const ch = STORY.chapters[state.chapter];
    if (!ch) return;
    if (state.phase === 'intro') { setObj('…', ''); beaconCol.visible = false; return; }

    const goto = currentGoto();
    const collect = ch.objectives.find(o => o.type === 'collect');
    let parts = [], subs = [];
    if (goto) parts.push(goto.label);
    if (collect && state.collected < collect.count) {
      parts.push(collect.label);
      subs.push(state.collected + ' / ' + collect.count);
    }
    setObj(parts.join('  ·  '), subs.join(''));

    // beacon at goto target
    if (goto) {
      const gy = terrainHeight(goto.x, goto.z);
      beaconCol.position.set(goto.x, gy + 30, goto.z);
      beaconCol.visible = true;
    } else {
      beaconCol.visible = false;
    }
  }

  function checkObjectives() {
    if (state.mode !== 'story' || state.phase !== 'objective') return;
    const ch = STORY.chapters[state.chapter];

    // collectibles pickup
    for (const c of collectibles) {
      if (!c.taken && rider.distanceTo(c.mesh.position.x, c.mesh.position.z) < 4.5) {
        c.taken = true;
        particles.burst(c.mesh.position, ch.id === 3 ? new THREE.Color(0x55c8e8) : SPARK_COLOR, 26, 4, 1.1, 1.5);
        scene.remove(c.mesh);
        state.collected++;
        audio.chime();
        showToast('✦ ' + (ch.id === 3 ? 'Lantern filled with spring-light' : 'Lantern collected') + ' (' + state.collected + ')');
        updateObjectiveHUD();
      }
    }

    // goto reached?
    const goto = currentGoto();
    if (goto && rider.distanceTo(goto.x, goto.z) < goto.radius) {
      const collect = ch.objectives.find(o => o.type === 'collect');
      if (collect && state.collected < collect.count) {
        // arriving early used to be a silent wall — say why the marker waits,
        // once per chapter, so the dead end reads as a to-do instead of a bug
        if (!gotoWaitHinted) {
          gotoWaitHinted = true;
          showToast('The marker waits — ' + collect.label.toLowerCase() + ' first. (' + state.collected + ' / ' + collect.count + ')', 4800);
        }
        return; // must gather first
      }

      // chapter complete → outro
      state.phase = 'outro';
      beaconCol.visible = false;
      audio.fanfare();
      particles.burst(new THREE.Vector3(rider.pos.x, rider.pos.y + 3, rider.pos.z), SPARK_COLOR, 40, 6, 1.4, 2);
      showDialogue(ch.outro, ch.title + ' — complete', () => {
        if (state.chapter === 4) lightBeacon();   // chapter V ends with lighting the lamp
        if (state.chapter >= STORY.chapters.length - 1) {
          endStory();
        } else {
          startChapter(state.chapter + 1);
        }
      });
      save();
    }
  }

  function lightBeacon() {
    state.beaconLit = true;
    unlockAch('keeper');
    lighthouse.beacon.material.emissive.setHex(0x66ccff);
    lighthouse.beacon.material.emissiveIntensity = 1;
    lighthouse.beaconLight.intensity = 2.2;
    lighthouse.beam.visible = true;
    audio.beaconSwell();
    particles.burst(new THREE.Vector3(lighthouse.x, lighthouse.lampY, lighthouse.z), new THREE.Color(0x88ddff), 60, 8, 2, 0);
    showToast('The beacon burns again over Emberstead.', 6000);
  }

  function endStory() {
    state.mode = 'freeroam';
    unlockAch('homecoming');
    fireworks.launch(12);   // celebration over Emberstead
    $('freeroam').classList.remove('hidden');
    refreshStaminaVis();
    setObj('', '');
    beaconCol.visible = false;
    save();
    showCredits();
  }

  // ---------- end credits ----------
  let creditsTimer = null;
  function showCredits() {
    const el = $('credits');
    document.getElementById('cr-horse').textContent = horseName || 'Bramble';
    document.getElementById('cr-stats').textContent =
      fmtDist(stats.distance) + ' ridden · ' + Math.round(stats.topSpeed * 3.6) + ' km/h top speed\n' +
      discovered.size + ' landmarks · ' + notesFound.size + ' journal pages · ' + achUnlocked.size + ' achievements';
    // let the fireworks breathe for a moment before the roll starts
    creditsTimer = setTimeout(() => {
      el.classList.remove('hidden');
      audio.fanfare();
    }, 6000);
  }
  function hideCredits() {
    if (creditsTimer) { clearTimeout(creditsTimer); creditsTimer = null; }
    $('credits').classList.add('hidden');
  }
  $('credits-skip').addEventListener('click', hideCredits);

  // ---------- interaction (E) ----------
  // ---------- Random road encounters: the valley has other travelers ----------
  // One at a time, spawned ahead of the rider on or near a road. Three kinds:
  //   bandit  — waylaid you for your coin; pounce him (as the wolf) or pay up
  //   traveler— lost; escort them to Emberstead for a reward
  //   merchant— trades a stamina tonic for coin
  const ENCOUNTER_SPOTS = [
    { x: 38, z: 210 }, { x: 55, z: 120 }, { x: 60, z: 20 },      // south road
    { x: -60, z: -20 }, { x: -130, z: 20 },                       // toward wolfwood
    { x: 90, z: 270 }, { x: 160, z: 225 },                        // east trail
    { x: 30, z: 260 }, { x: -20, z: 180 }                         // meadow crossings
  ];
  let encounter = null;   // {kind, group, x, z, state, timer}

  function buildEncounterFigure(color, hatColor) {
    const g = new THREE.Group();
    const body = new THREE.Mesh(new THREE.BoxGeometry(0.6, 1.0, 0.4),
      new THREE.MeshLambertMaterial({ color }));
    body.position.y = 1.1;
    g.add(body);
    const head = new THREE.Mesh(new THREE.SphereGeometry(0.24, 8, 6),
      new THREE.MeshLambertMaterial({ color: 0xc98d6b }));
    head.position.y = 1.85;
    g.add(head);
    if (hatColor !== null) {
      const hat = new THREE.Mesh(new THREE.CylinderGeometry(0.3, 0.3, 0.08, 8),
        new THREE.MeshLambertMaterial({ color: hatColor }));
      hat.position.y = 2.0;
      g.add(hat);
    }
    for (const s of [-1, 1]) {
      const leg = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.6, 0.2),
        new THREE.MeshLambertMaterial({ color: 0x3a3a44 }));
      leg.position.set(s * 0.16, 0.3, 0);
      g.add(leg);
    }
    return g;
  }

  function trySpawnEncounter() {
    if (encounter) return false;
    if (wanted > 0) return false;             // the posse is bad for business
    if (Math.random() < 0.45) return false;   // not every ride has company
    // pick a spot 60-160 m ahead of the rider, roughly on a road
    const pl = active();
    let best = null, bestScore = -1;
    for (const s of ENCOUNTER_SPOTS) {
      const d = Math.hypot(s.x - pl.pos.x, s.z - pl.pos.z);
      if (d < 50 || d > 170) continue;
      // prefer spots roughly in front of travel
      const dx = s.x - pl.pos.x, dz = s.z - pl.pos.z;
      const ahead = (dx * Math.sin(pl.heading) + dz * Math.cos(pl.heading)) / (d || 1);
      const score = ahead + Math.random() * 0.5;
      if (score > bestScore) { bestScore = score; best = s; }
    }
    if (!best) return false;

    const roll = Math.random();
    const kind = roll < 0.4 ? 'bandit' : (roll < 0.75 ? 'traveler' : 'merchant');
    let g, color, hat;
    if (kind === 'bandit') { color = 0x2e2620; hat = 0x1a1612; }
    else if (kind === 'traveler') { color = 0x5a6a4a; hat = 0x6a5a3a; }
    else { color = 0x6a4a5a; hat = null; }
    g = buildEncounterFigure(color, hat);
    const ex = best.x + (Math.random() - 0.5) * 10;
    const ez = best.z + (Math.random() - 0.5) * 10;
    g.position.set(ex, terrainHeight(ex, ez), ez);
    scene.add(g);
    encounter = { kind, group: g, x: ex, z: ez, state: 'wait', timer: 0 };

    if (kind === 'bandit') {
      showToast('A figure steps onto the road ahead — hand out sleeves, no star on them.', 4000);
    } else if (kind === 'traveler') {
      showToast('A traveler waves you down from the roadside. They look lost.', 3500);
    } else {
      showToast('A pack mule and a cheerful merchant block the road. Trade weather.', 3500);
    }
    return true;
  }

  function updateEncounter(dt) {
    if (!encounter) return;
    const e = encounter;
    const pl = active();
    const d = Math.hypot(e.x - pl.pos.x, e.z - pl.pos.z);

    if (e.kind === 'bandit') {
      // waits on the road; if you're the wolf and close, he makes a break for it
      if (wolfMode && d < 25 && e.state === 'wait') {
        e.state = 'flee';
        showToast('The bandit sees the wolf and runs! Catch him!', 3000);
      }
      if (e.state === 'flee') {
        const away = Math.atan2(e.x - pl.pos.x, e.z - pl.pos.z);
        e.x += Math.sin(away) * 8 * dt;
        e.z += Math.cos(away) * 8 * dt;
        e.group.position.set(e.x, terrainHeight(e.x, e.z), e.z);
        e.group.rotation.y = away;
        e.timer += dt;
        // caught? (recompute distance — he moved this frame)
        const dNow = Math.hypot(e.x - pl.pos.x, e.z - pl.pos.z);
        if (dNow < 4 && Math.abs(pl.speed) > 5) {
          endEncounter('caught');
          return;
        }
        // he's on foot and winded after ~20 s — then you can walk up and take the purse
        if (e.timer > 20) { e.state = 'winded'; showToast('The bandit is doubled over, winded. Catch up to him!', 3000); }
        else if (Math.hypot(e.x, e.z - 300) < 60) endEncounter('escaped');
      }
      if (e.state === 'winded' && d < 3.5) {
        endEncounter('caught');
        return;
      }
    } else if (e.kind === 'traveler') {
      // follows you once acknowledged; rewards on reaching the village
      if (e.state === 'wait' && d < 12) {
        e.state = 'follow';
        showToast('The traveler falls in beside you, relieved. "Emberstead — if you know the way?"', 3500);
      }
      if (e.state === 'follow') {
        // hurry to stay near the player — a determined traveler keeps up
        const dx = pl.pos.x - e.x, dz = pl.pos.z - e.z;
        const dd = Math.hypot(dx, dz);
        if (dd > 6) {
          const h = Math.atan2(dx, dz);
          const sp = dd > 30 ? 14 : 9;   // sprint to catch up when far behind
          e.x += Math.sin(h) * sp * dt;
          e.z += Math.cos(h) * sp * dt;
          e.group.rotation.y = h;
        }
        e.group.position.set(e.x, terrainHeight(e.x, e.z), e.z);
        // escort completes when EITHER of you reaches the village together-ish
        if (Math.hypot(e.x, e.z - 300) < 45 || (d < 45 && dd < 60)) {
          endEncounter('escorted');
          return;
        }
      }
    }
    // merchant and distant encounters just idle in place (bob gently)
    e.group.position.y = terrainHeight(e.x, e.z) + Math.sin(performance.now() * 0.002) * 0.03;
    // encounters fade if you ride far away — but a traveling companion never gives up
    if (d > 220 && !(e.kind === 'traveler' && e.state === 'follow')) endEncounter('gone');
  }

  function endEncounter(how) {
    const e = encounter;
    encounter = null;
    scene.remove(e.group);
    if (how === 'caught') {
      const purse = 8 + Math.floor(Math.random() * 10);
      stats.money = (stats.money || 0) + purse;
      saveStats();
      showToast('The wolf runs the bandit into a fence. He surrenders his purse: +' + purse + ' ⬡. "Tell the wood you are unofficial."', 5000);
      audio.chime();
      encountersDone = (encountersDone || 0) + 1;
      if (encountersDone >= 3) unlockAch('roadwarden');
    } else if (how === 'escorted') {
      const reward = 15;
      stats.money = (stats.money || 0) + reward;
      saveStats();
      showDialogue([
        'The traveler presses a small purse into your hand. "My sister\'s bakery in Emberstead — take this and eat something warm. You kept me safe on the road."',
        '"' + reward + ' coin, and a meat pie on the house. Any time."'
      ], 'A debt repaid', () => { audio.chime(); });
      showToast('+' + reward + ' ⬡ for the safe escort.', 3500);
      encountersDone = (encountersDone || 0) + 1;
      if (encountersDone >= 3) unlockAch('roadwarden');
    } else if (how === 'escaped') {
      showToast('The bandit slips into the trees. Perhaps another ride.', 3000);
    } else if (how === 'traded') {
      // a deal struck with the merchant counts toward Warden of the Roads
      encountersDone = (encountersDone || 0) + 1;
      if (encountersDone >= 3) unlockAch('roadwarden');
    }
    // 'gone' — silently fade
  }

  let encountersDone = 0;

  // talk/interact with whatever encounter is nearby (E key, before NPC handling)
  function tryEncounterInteract() {
    if (!encounter) return false;
    const pl = active();
    const d = Math.hypot(encounter.x - pl.pos.x, encounter.z - pl.pos.z);
    if (d > 8) return false;
    if (encounter.kind === 'bandit') {
      if (encounter.state === 'wait') {
        // on foot / horseback: he demands coin
        const demand = 10;
        if ((stats.money || 0) >= demand) {
          stats.money -= demand; saveStats();
          endEncounter('gone');
          showDialogue([
            'The bandit holds out his cap. You drop ' + demand + ' coin into it.',
            '"Smart rider. The wood\'s kinder to the smart. Now off — before I remember I\'m supposed to rob you."'
          ], 'A toll on the road');
        } else {
          endEncounter('gone');
          showDialogue([
            'The bandit holds out his cap. You have nothing to give.',
            '"Then ride, and may the wood be gentler with you than I was. Go on."',
          ], 'A toll on the road');
        }
      }
      return true;
    }
    if (encounter.kind === 'traveler' && encounter.state === 'wait') {
      showDialogue([
        '"You\'re going to Emberstead, aren\'t you? Let me come with you — I lose the road something terrible."',
        'He falls in beside you. Stay close until the village, and he\'ll repay you.'
      ], 'A traveling companion');
      encounter.state = 'follow';
      return true;
    }
    if (encounter.kind === 'merchant') {
      const price = 20;
      if ((stats.money || 0) >= price) {
        stats.money -= price; saveStats();
        endEncounter('traded');
        showDialogue([
          'The merchant uncorks a small vial of amber liquid. "Spring-cress tonic. Bramble will run like the wind for an hour after it."',
          'You feel steadier just watching him pack his mule. (+' + 0 + ' stamina, in spirit.)'
        ], 'The Merchant\'s Tonic');
        // tonic effect: refill stamina fully
        stamina = STAMINA_MAX;
        exhausted = false;
      } else {
        showDialogue([
          'The merchant gestures at the vial. "' + price + ' coin. Worth every drop."',
          'You don\'t have it. He shrugs, unbothered. "Come back when the wolf\'s provided."'
        ], 'The Merchant');
      }
      return true;
    }
    return false;
  }

  // ---------- The Hunter's Hideout: discovery, stash, and a safe bed ----------
  let stash = { money: 0, pelts: 0 };
  try { stash = JSON.parse(localStorage.getItem('longRideHome.stash') || '{"money":0,"pelts":0}'); } catch (e) {}

  function saveStash() {
    try { localStorage.setItem('longRideHome.stash', JSON.stringify(stash)); } catch (e) {}
  }

  function discoverHideout() {
    if (hideout.discovered) return;
    hideout.discovered = true;
    // the dead lantern catches light — someone keeps this place ready
    hideout.lanternGlass.material.emissive.setHex(0xffaa55);
    hideout.lanternGlass.material.emissiveIntensity = 1;
    hideout.lanternLight.intensity = 1.2;
    audio.chime();
    showToast("The Hunter's Hideout — a cabin the wood kept for you. (E — stash coin & pelts)", 6000);
    unlockAch('hideaway');
  }

  function discoverCamp() {
    if (camp.discovered) return;
    camp.discovered = true;
    // the great fire is banked but alive — a warm bed of embers waiting for a spark
    camp.emberMat.emissive.setHex(0xff5a20);
    camp.emberMat.emissiveIntensity = 0.8;
    audio.chime();
    showToast("The Wanderer's Camp — a waystation with a fire that never quite dies. " + (isTouch ? '(tap E — rest)' : '(E — rest · F — fast travel)'), 6000);
    unlockAch('wayside');
  }

  // ---------- The Wayshrine: an offering stone that blesses riders ----------
  let shrineGifted = false;   // the wood gives to a rider in need exactly once
  try { shrineGifted = localStorage.getItem('longRideHome.shrineGifted') === '1'; } catch (e) {}
  try {
    if (localStorage.getItem('longRideHome.shrine') === '1') {
      shrine.blessed = true;
      shrine.rune.material.opacity = 0.9;
      shrine.coinGlow.material.opacity = 0.85;
      shrine.light.intensity = 0.9;
    }
  } catch (e) {}

  function discoverShrine() {
    if (shrine.blessed) return;
    shrine.blessed = true;
    try { localStorage.setItem('longRideHome.shrine', '1'); } catch (e) {}
    shrine.rune.material.opacity = 0.9;
    shrine.light.intensity = 0.9;
    audio.chime();
    showToast("The Wayshrine — an old stone that has been watching the road for a very long time. (E — leave an offering)", 6000);
    unlockAch('wayshrine');
  }

  function shrineOffering() {
    const carry = stats.money || 0;
    if (carry >= 5) {
      stats.money -= 5; saveStats();
      shrine.coinGlow.material.opacity = 0.85;
      try { localStorage.setItem('longRideHome.shrine', '1'); } catch (e) {}
      stamina = STAMINA_MAX;
      exhausted = false;
      audio.beaconSwell();
      particles.burst(new THREE.Vector3(shrine.x, shrine.y + 1.5, shrine.z), new THREE.Color(0xa8c8ff), 26, 4, 1.4, 1.2);
      showDialogue([
        "You set five coin in the offering bowl. The cairn does not move — but the air around it does, a slow shimmer like heat over summer stone.",
        "Warmth comes off the marker stone and into your shoulders, down your arms, into Bramble's legs. The road ahead will feel shorter now."
      ], 'The Wayshrine — an offering', () => { audio.chime(); });
    } else if (!shrineGifted) {
      // the wood provides for a rider in need — exactly once
      shrineGifted = true;
      try { localStorage.setItem('longRideHome.shrineGifted', '1'); } catch (e) {}
      stats.money = (stats.money || 0) + 3; saveStats();
      shrine.coinGlow.material.opacity = 0.5;
      audio.chime();
      showDialogue([
        "You have nothing to give, and you say so out loud to a pile of stones. It feels absurd. You do it anyway.",
        "When you turn to leave, the offering bowl holds three new coin, warm to the touch. The wood provides for the rider — this once."
      ], 'The Wayshrine — the wood provides');
    } else {
      showDialogue([
        "The cairn stands quiet. Its rune holds a steady, faint light — it has already answered you, and it will again if the road turns cruel.",
        "Ride on. The stone will keep watch."
      ], 'The Wayshrine');
    }
  }

  function hideoutVisit() {
    const lines = [];
    // stash everything you carry FIRST, so the dialogue can describe the result honestly
    const movedMoney = stats.money || 0;
    const movedPelts = stats.pelts || 0;
    if (movedMoney > 0 || movedPelts > 0) {
      stash.money += movedMoney;
      stash.pelts += movedPelts;
      stats.money = 0;
      stats.pelts = 0;
      saveStats(); saveStash();
    }
    if (stash.money > 0 || stash.pelts > 0) {
      lines.push("The crate under the pelt rug holds your stash: " + stash.money + " coin and " + stash.pelts + (stash.pelts === 1 ? ' pelt' : ' pelts') + ".");
    }
    if (movedMoney > 0 || movedPelts > 0) {
      const parts = [];
      if (movedMoney > 0) parts.push(movedMoney + ' coin');
      if (movedPelts > 0) parts.push(movedPelts + (movedPelts === 1 ? ' pelt' : ' pelts'));
      lines.push("You count " + parts.join(' and ') + " into the crate. Gone — but it'll be here when you need it.");
    } else {
      if (stash.money === 0 && stash.pelts === 0) {
        lines.push("The crate under the pelt rug is empty. Whoever you are out there, this is where it stays safe.");
      }
      lines.push("You carry nothing worth hiding. The wolf travels light anyway.");
    }
    showDialogue(lines, "The Hunter's Hideout");
  }

  // ---------- The Wanderer's Camp: rest (heal/wake) + fast travel between discovered camps ----------
  const CAMP_SITES = [
    { name: "The Wanderer's Camp", x: camp.x, z: camp.z },
    { name: "The Hunter's Hideout", x: hideout.x, z: hideout.z }
  ];

  function campRest() {
    // rest by the great fire: full stamina, a small coin gift from the honor-box if you have any
    stamina = STAMINA_MAX;
    exhausted = false;
    audio.chime();
    particles.burst(new THREE.Vector3(camp.x, camp.y + 1.5, camp.z), new THREE.Color(0xffaa50), 24, 4, 1.2, 1.5);
    const gift = Math.min(stats.money || 0, 5);
    if (gift > 0) { stats.money -= gift; saveStats(); }
    showDialogue([
      "You kneel at the great fire and feed it a branch. The embers remember how to be a blaze.",
      (gift > 0 ? "You leave " + gift + " coin in the honor-box by the crate — the camp's rule: take what you need, leave what you can. " : "") +
      "Warmth goes down your back like swallowed sunlight. Bramble could ride all night now."
    ], "A rest at the Wanderer's Camp");
  }

  // ---------- supper: cook a fish from your own catch at the great fire ----------
  const COOK_LINES = [
    'Supper. The fish hisses, blisters, then smells like home. (+35 stamina)',
    'You cook the fish whole and eat it hot, salt from the saddlebag. The fire agrees it was a good catch. (+35 stamina)',
    'Fish over the fire, turned once, no hurry. It is the best thing you have eaten all week. (+35 stamina)'
  ];
  function cookFish() {
    if (stats.fish <= 0) {
      showToast('No fish in the saddlebags — the Blue Spring keeps a good mind of them.', 3800);
      return;
    }
    stats.fish--;
    stats.cooked = (stats.cooked || 0) + 1;
    saveStats();
    stamina = Math.min(STAMINA_MAX, stamina + 35);
    particles.burst(new THREE.Vector3(camp.x, terrainHeight(camp.x, camp.z) + 1.2, camp.z),
      new THREE.Color(0xffb060), 16, 2.6, 0.9, -1.5);
    audio.chime();
    showToast(COOK_LINES[Math.floor(Math.random() * COOK_LINES.length)], 4600, true);
    unlockAch('campchef');
  }
  function campFastTravel() {
    const sites = CAMP_SITES.filter(s => (s.name === "The Wanderer's Camp" ? camp.discovered : hideout.discovered));
    if (sites.length < 2) {
      showToast('Fast travel needs two camps. The wood has not shown you the second yet.', 4000);
      return;
    }
    // cycle to the other site each time
    const cur = active();
    let target = sites[0];
    let bestD = -1;
    for (const s of sites) {
      const d = Math.hypot(cur.pos.x - s.x, cur.pos.z - s.z);
      if (d > bestD) { bestD = d; target = s; }   // farthest discovered camp = the "other" one
    }
    cur.pos.x = target.x + 4;
    cur.pos.z = target.z + 4;
    cur.pos.y = terrainHeight(cur.pos.x, cur.pos.z);
    cur.speed = 0;
    camTarget.copy(cur.pos);
    audio.beaconSwell();
    particles.burst(new THREE.Vector3(target.x + 4, cur.pos.y + 1.5, target.z + 4), new THREE.Color(0x88a8e8), 30, 5, 1.6, -1);
    showToast('The road between camps is shorter than it looks. — ' + target.name, 4000);
    unlockAch('pathwalker');
  }

  // ---------- The Lantern Festival: release lanterns into the night sky ----------
  const floatingLanterns = [];   // {group, light, body, halo, hasLight, vy, sway, phase}
  let lanternsTonight = 0;
  let ambientLanternTimer = 8;
  const WISH_LINES = [
    'You whisper a wish and let go. The wind takes it seriously.',
    'Your lantern climbs past the stars it was named after. Someone, up there, reads it.',
    'Up goes the light. Somewhere in the dark, something reads your wish and nods.',
    'The lantern wavers, catches a thermals breath of wind, and keeps rising. So do you, a little.'
  ];

  function spawnLantern(x, z, hasLight) {
    const g = new THREE.Group();
    const bodyMat = new THREE.MeshLambertMaterial({ color: 0xffd9a0, emissive: 0xff9940, emissiveIntensity: 1.5, transparent: true, opacity: 0.96 });
    const body = new THREE.Mesh(new THREE.CylinderGeometry(0.26, 0.32, 0.48, 6), bodyMat);
    const halo = new THREE.Mesh(new THREE.SphereGeometry(0.66, 8, 6),
      new THREE.MeshBasicMaterial({ color: 0xffaa50, transparent: true, opacity: 0.28, depthWrite: false, blending: THREE.AdditiveBlending }));
    g.add(body, halo);
    let light = null;
    if (hasLight) {
      light = new THREE.PointLight(0xffaa50, 1.5, 26);
      g.add(light);
    }
    const y = terrainHeight(x, z) + 1.2;
    g.position.set(x, y, z);
    scene.add(g);
    floatingLanterns.push({ group: g, light, bodyMat, halo, hasLight, vy: 2.1 + Math.random() * 0.7, sway: 0.4 + Math.random() * 0.5, phase: Math.random() * 10, born: performance.now() * 0.001 });
  }

  function updateLanterns(dt, t) {
    for (let i = floatingLanterns.length - 1; i >= 0; i--) {
      const L = floatingLanterns[i];
      L.group.position.y += L.vy * dt;
      L.group.position.x += Math.sin(t * 0.7 + L.phase) * L.sway * dt;
      L.group.position.z += Math.cos(t * 0.5 + L.phase * 1.3) * L.sway * dt;
      // fade out as it climbs past the low clouds
      const h = L.group.position.y;
      if (h > 95) {
        const fade = Math.max(0, 1 - (h - 95) / 35);
        L.bodyMat.opacity = 0.96 * fade;
        L.halo.material.opacity = 0.28 * fade;
        if (L.light) L.light.intensity = 1.5 * fade;
      }
      if (h > 132) {
        scene.remove(L.group);
        floatingLanterns.splice(i, 1);
      }
    }
    // ambient festival lanterns: the village keeps releasing its own while you watch
    if (nightFactor > 0.5) {
      ambientLanternTimer -= dt;
      if (ambientLanternTimer <= 0) {
        ambientLanternTimer = 16 + Math.random() * 20;
        const ambientCount = floatingLanterns.filter(L => !L.hasLight).length;
        if (ambientCount < 2) {
          const a = Math.random() * Math.PI * 2;
          spawnLantern(lanternFest.x + Math.cos(a) * 6, lanternFest.z + Math.sin(a) * 6, false);
        }
      }
    }
    // per-night counter resets when night lifts
    if (nightFactor < 0.25 && lanternsTonight > 0) lanternsTonight = 0;
  }

  function releaseLantern() {
    const playerLanterns = floatingLanterns.filter(L => L.hasLight).length;
    if (playerLanterns >= 3) {
      showToast('Three lanterns of yours are already climbing. Give them a moment.', 3000);
      return;
    }
    const p = active().pos;
    spawnLantern(p.x, p.z, true);
    lanternsTonight++;
    audio.chime();
    showToast(WISH_LINES[Math.floor(Math.random() * WISH_LINES.length)], 4500);
    if (lanternsTonight >= 3) unlockAch('athousandlights');
  }

  // ---------- The Sky Mirror: an ancient font that holds the night sky ----------
  function discoverSkyMirror() {
    if (skyMirror.discovered) return;
    skyMirror.discovered = true;
    audio.chime();
    showToast("The Sky Mirror — an old font in the deep wood. At night, the sky pools in its water. (E — lean over)", 6000);
    unlockAch('skymirror');
  }

  function skyMirrorLean() {
    if (nightFactor > 0.4) {
      showDialogue([
        "You kneel at the rim and lean over the water. Below the surface — above it, it can't be decided — the whole night is there: every star the wood can see, drifting slow across a pool that has no bottom.",
        "The moon's road shimmers when you breathe on it. Somewhere under the water, a star blinks first, then agrees with the sky that it was there all along."
      ], 'The Sky Mirror');
    } else {
      showDialogue([
        "By day the font is just dark water in an old stone bowl — but look closely and you can see the sky's ghost in it, pale and unfinished, like a draft the wind hasn't decided on yet.",
        "Someone, a very long time ago, carved ten stones around this pool so that the sky would have a place to sit down."
      ], 'The Sky Mirror');
    }
  }

  // ---------- The Fallen Star: a still-burning meteorite and its one shard of star-iron ----------
  function discoverFallenStar() {
    if (fallenStar.discovered) return;
    fallenStar.discovered = true;
    audio.chime();
    showToast("The Fallen Star — something out of the sky is still burning in the moor. (E — touch it)", 6000);
    unlockAch('starfallen');
  }

  function fallenStarTouch() {
    if (!fallenStar.shardTaken) {
      fallenStar.shardTaken = true;
      try { localStorage.setItem('longRideHome.starTaken', '1'); } catch (e) {}
      stats.shards = (stats.shards || 0) + 1;
      saveStats();
      audio.beaconSwell();
      particles.burst(new THREE.Vector3(fallenStar.x, fallenStar.y + 1.5, fallenStar.z), new THREE.Color(0x66a8ff), 34, 5, 1.6, -1);
      showDialogue([
        "You press your palm against the meteorite. It is warm — not hot, warm, like a stone left in the sun by a sky that has already let it go.",
        "Something shifts loose: a shard of star-iron, dark as a window at midnight, with one blue vein running through it still. Fen the trapper owes the sky a debt; he'll pay it in coin."
      ], 'The Fallen Star — star-iron', () => { audio.chime(); });
    } else {
      showDialogue([
        "The meteorite ticks and settles in its scar, cooling by perhaps a degree a century. The blue vein in its glass pulses once, slow, like something breathing in its sleep.",
        "You leave it the rest of its sky."
      ], 'The Fallen Star');
    }
  }

  // ---------- The Eldest Tree: the wood's oldest resident keeps a light ----------
  function discoverEldest() {
    if (eldest.discovered) return;
    eldest.discovered = true;
    audio.chime();
    showToast("The Eldest Tree — older than the road, older than the valley's name. (E — rest beneath it)", 6000);
    unlockAch('eldest');
  }

  function eldestRest() {
    stamina = STAMINA_MAX;
    exhausted = false;
    audio.chime();
    particles.burst(new THREE.Vector3(eldest.x, eldest.y + 2, eldest.z), new THREE.Color(0xd8ff8a), 22, 3.5, 1.4, 1.2);
    showDialogue([
      "You settle against the root-flare, where the bark is worn smooth by a hundred years of riders who came before you.",
      "Inside the hollow, the tree's ember-light hums — no moth, no bee, no flame you can name. The Eldest Tree has kept it since before the road had a name, and tonight it keeps it for you.",
      "Your legs stop aching. The canopy ticks overhead, something like a slow heart."
    ], 'Beneath the Eldest Tree');
  }

  // ---------- The Crystal Hollow: the hill keeps a light, and the sky's iron answers it ----------
  function discoverCrystalHollow() {
    if (hollow.discovered) return;
    hollow.discovered = true;
    audio.chime();
    showToast('The Crystal Hollow — a geode open to the sky, and singing after dark. (E — touch the crystals)', 6000);
    unlockAch('geode');
  }

  function crystalTouch() {
    audio.chime();
    setTimeout(() => audio.chime(), 260);
    touchPulse = 1;
    particles.burst(new THREE.Vector3(hollow.x, hollow.y + 2.5, hollow.z), new THREE.Color(0x66e8d8), 26, 4, 1.5, 0.8);
    if (!hollow.touched) {
      hollow.touched = true;
      try { localStorage.setItem('longRideHome.geodeTouched', '1'); } catch (e) {}
      const lines = [
        "Your palm meets the nearest shard and the whole hollow answers — one low, clean note, like a wet finger round the rim of a glass the size of a house."
      ];
      if ((stats.shards || 0) > 0) {
        lines.push("The star-iron in your saddlebag hums in the same key. The crystals lean toward it, and for a moment the bowl holds two lights: the one the hill has always kept, and the one the sky left you.");
      } else {
        lines.push("Glowworms scatter off the crystals and re-form, offended and delighted. The hill is keeping something here, and it has decided to keep it a very long time.");
      }
      showDialogue(lines, 'The Singing Crystals');
    } else {
      showDialogue([
        "You touch a crystal again. It rings — the same note, or one whole tone above it. The glowworms settle around your shoulders like an audience taking its seats."
      ], 'The Singing Crystals');
    }
  }

  // ---------- The Village Dash: race Rowan down the long road ----------
  const DASH_ROUTE = [
    { x: 25, z: 285 },    // the board — start & finish
    { x: 60, z: -140 },   // Grandpa's marker
    { x: -120, z: -40 },  // the standing stones
    { x: -180, z: 60 },   // the Wolfwood edge
    { x: -60, z: 100 },   // the wayshrine hill
    { x: 25, z: 285 }     // home
  ];
  const DASH_SPEED = 15.5;   // Rowan's steady pace, m/s (~70 s for the full route)
  const dashSegs = [];
  let dashRouteLen = 0;
  for (let i = 1; i < DASH_ROUTE.length; i++) {
    const a = DASH_ROUTE[i - 1], b = DASH_ROUTE[i];
    const dx = b.x - a.x, dz = b.z - a.z;
    const len = Math.hypot(dx, dz);
    dashSegs.push({ ax: a.x, az: a.z, dx: dx / len, dz: dz / len, len, start: dashRouteLen });
    dashRouteLen += len;
  }
  function dashPointAt(d) {
    d = Math.max(0, Math.min(dashRouteLen - 0.001, d));
    for (const s of dashSegs) {
      if (d <= s.start + s.len) {
        const tt = d - s.start;
        return { x: s.ax + s.dx * tt, z: s.az + s.dz * tt, hx: s.dx, hz: s.dz };
      }
    }
    const s = dashSegs[dashSegs.length - 1];
    return { x: s.ax + s.dx * s.len, z: s.az + s.dz * s.len, hx: s.dx, hz: s.dz };
  }

  let race = null;         // { cp, t, rivalDist, over } while a dash is running
  let rivalG = null;
  let raceHud = null;
  let raceWins = 0;
  try { raceWins = parseInt(localStorage.getItem('longRideHome.raceWins') || '0', 10) || 0; } catch (e) {}
  function ensureRaceHud() {
    if (raceHud) return raceHud;
    raceHud = document.createElement('div');
    raceHud.style.cssText = 'position:fixed;top:14px;left:50%;transform:translateX(-50%);background:rgba(10,8,6,0.62);color:#ffd76a;font:600 14px system-ui,sans-serif;padding:7px 16px;border-radius:9px;letter-spacing:0.4px;pointer-events:none;display:none;z-index:40;border:1px solid rgba(255,215,106,0.35)';
    document.body.appendChild(raceHud);
    return raceHud;
  }
  function buildRival() {
    const g = new THREE.Group();
    const coat = new THREE.MeshLambertMaterial({ color: 0x2a2a30 });
    const body = new THREE.Mesh(new THREE.BoxGeometry(1.0, 1.0, 2.3), coat);
    body.position.y = 1.35;
    g.add(body);
    const neck = new THREE.Mesh(new THREE.BoxGeometry(0.5, 1.1, 0.5), coat);
    neck.position.set(0, 1.95, 1.15);
    neck.rotation.x = 0.5;
    g.add(neck);
    const head = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.45, 0.9), coat);
    head.position.set(0, 2.5, 1.7);
    g.add(head);
    for (const lp of [[-0.35, 0.8], [0.35, 0.8], [-0.35, -0.8], [0.35, -0.8]]) {
      const leg = new THREE.Mesh(new THREE.CylinderGeometry(0.13, 0.11, 1.35, 5), coat);
      leg.position.set(lp[0], 0.68, lp[1]);
      g.add(leg);
    }
    const cloth = new THREE.Mesh(new THREE.BoxGeometry(1.06, 0.5, 0.8), new THREE.MeshLambertMaterial({ color: 0x8a2a2a }));
    cloth.position.set(0, 1.3, -0.1);
    g.add(cloth);
    const riderBody = new THREE.Mesh(new THREE.BoxGeometry(0.55, 0.85, 0.4), new THREE.MeshLambertMaterial({ color: 0x3a4a5a }));
    riderBody.position.set(0, 2.3, -0.15);
    g.add(riderBody);
    const riderHead = new THREE.Mesh(new THREE.SphereGeometry(0.24, 8, 6), new THREE.MeshLambertMaterial({ color: 0xc8a080 }));
    riderHead.position.set(0, 2.9, -0.15);
    g.add(riderHead);
    const hat = new THREE.Mesh(new THREE.CylinderGeometry(0.34, 0.34, 0.08, 8), new THREE.MeshLambertMaterial({ color: 0x2a2018 }));
    hat.position.set(0, 3.05, -0.15);
    g.add(hat);
    const tail = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.14, 0.9), coat);
    tail.position.set(0, 1.5, -1.5);
    tail.rotation.x = 0.6;
    g.add(tail);
    g.visible = false;
    scene.add(g);
    return g;
  }
  // Rowan waits by the board between dashes, leaning on his black
  const rowanWaiting = buildRival();
  rowanWaiting.visible = true;
  rowanWaiting.position.set(dashBoard.x + 3.4, terrainHeight(dashBoard.x + 3.4, dashBoard.z + 2.6), dashBoard.z + 2.6);
  rowanWaiting.rotation.y = Math.PI * 0.85;
  function startRace() {
    if (race && !race.over) { showToast('The dash is already running — Rowan is counting on you.', 3000); return; }
    if (!rivalG) rivalG = buildRival();
    race = { cp: 1, t: 0, rivalDist: 0, over: false };
    rivalG.visible = true;
    rowanWaiting.visible = false;
    const p0 = dashPointAt(0);
    rivalG.position.set(p0.x, terrainHeight(p0.x, p0.z), p0.z);
    rivalG.rotation.y = Math.atan2(p0.hx, p0.hz);
    ensureRaceHud().style.display = 'block';
    audio.chime();
    showToast("GO! Ride the markers in order — beat Rowan home. (First stop: Grandpa's Marker)", 5000);
  }
  function endRace(won) {
    const hud = ensureRaceHud();
    hud.style.display = 'none';
    if (rivalG) rivalG.visible = false;
    rowanWaiting.visible = true;
    race = null;
    if (won) {
      raceWins++;
      try { localStorage.setItem('longRideHome.raceWins', String(raceWins)); } catch (e) {}
      const prize = 30 + Math.min(2, raceWins - 1) * 10;
      stats.money = (stats.money || 0) + prize; saveStats();
      audio.fanfare();
      const p = active().pos;
      particles.burst(new THREE.Vector3(p.x, p.y + 2, p.z), new THREE.Color(0xffd76a), 36, 5, 1.6, -1.5);
      let lines;
      if (raceWins === 1) {
        lines = [
          'You come off the last bend into the village green a length in front, and Rowan pulls up alongside, grinning, hat in hand.',
          '"Seventy seconds flat on a warm evening. Alright — the road is yours, and the thirty coin is yours. Same time tomorrow?"'
        ];
      } else if (raceWins === 2) {
        lines = [
          'Rowan crosses behind you, bent double over his neck, and laughs when he straightens. "Two out of two. The village is taking bets now, and every coin of them is on you."',
          '"Forty says I break that streak before the leaves turn. Bring your horse."'
        ];
      } else if (raceWins === 3) {
        lines = [
          'Rowan comes up at the finish and does not laugh. He takes his hat off, which is how you know it is over.',
          '"Three. I have raced this road since I was twelve and never once been beaten on it. The road has its own rider now — mine, officially, and yours by acclamation."',
          '"Fifty coin — the biggest purse the green has seen. Ride slow tonight, rider. The wood is listening."'
        ];
      } else {
        lines = [
          'Rowan gallops one more circuit for the village, then rides up and grips your forearm, the way racers do.',
          '"' + raceWins + ' now. The bets are insulted, the purse is yours, and nobody has slept much since the marker bend."'
        ];
      }
      if (raceWins === 3) unlockAch('rival');
      showDialogue(lines, 'The Village Dash — won! +' + prize + ' ⬡', () => { unlockAch('dashwin'); });
    } else {
      showDialogue([
        'Rowan crosses the finish first, gallops one more circuit to let the village cheer, then rides up and dangles a waterskin.',
        '"You were cutting the bends too wide. Tighten your line and the road is yours. Anytime."'
      ], 'The Village Dash — Rowan wins this one');
    }
  }

  // ---------- The Spectral Stag: one road, walked once a night, for riders slow enough ----------
  const STAG_PATH = [
    { x: -140, z: 140 }, { x: -190, z: 110 }, { x: -230, z: 80 }, { x: glade.x, z: glade.z }
  ];
  const stagSegs = [];
  let stagPathLen = 0;
  for (let i = 1; i < STAG_PATH.length; i++) {
    const a = STAG_PATH[i - 1], b = STAG_PATH[i];
    const len = Math.hypot(b.x - a.x, b.z - a.z);
    stagSegs.push({ ax: a.x, az: a.z, dx: (b.x - a.x) / len, dz: (b.z - a.z) / len, len, start: stagPathLen });
    stagPathLen += len;
  }
  let stagState = null;         // { dist, trailAcc } while the stag walks
  let stagNight = false;        // spawned or spooked already this night
  let stagPrevNF = 0;
  let gladeBloomed = false;
  try { gladeBloomed = localStorage.getItem('longRideHome.gladeBloomed') === '1'; } catch (e) {}
  let gladeGlow = gladeBloomed ? 0.5 : 0.12;
  let bloomBoost = 0;
  let auroraResNotified = false;

  function discoverStarlitGlade() {
    audio.chime();
    showToast('The Starlit Glade — a ring of stones and pale flowers, dark and waiting.', 5000);
  }
  function spawnStag() {
    if (stagState || stagNight) return;
    stagNight = true;
    stagState = { dist: 0, trailAcc: 0 };
    const p = STAG_PATH[0];
    stag.group.position.set(p.x, terrainHeight(p.x, p.z), p.z);
    stag.group.visible = true;
    particles.burst(new THREE.Vector3(p.x, terrainHeight(p.x, p.z) + 1.5, p.z), new THREE.Color(0xcfe0ff), 18, 3, 1.4, 0.6);
    audio.chime();
    showToast('Something pale moves between the trees — a stag, and it is made of moonlight.', 5000);
  }
  function dismissStag(spooked) {
    const p = stag.group.position;
    particles.burst(new THREE.Vector3(p.x, terrainHeight(p.x, p.z) + 1.4, p.z), new THREE.Color(0xcfe0ff), 26, 4, 1.3, 0.5);
    stag.group.visible = false;
    stagState = null;
    if (spooked) showToast('The stag dissolves into moonlight. It noticed the speed of you — come back slower.', 5000);
  }
  function stagArrive() {
    particles.burst(new THREE.Vector3(glade.x, glade.y + 1.6, glade.z), new THREE.Color(0xffeec8), 44, 5, 2.0, 0.4);
    audio.chime();
    setTimeout(() => audio.chime(), 300);
    stag.group.visible = false;
    stagState = null;
    bloomBoost = 1;
    if (!gladeBloomed) {
      gladeBloomed = true;
      gladeGlow = 0.5;
      try { localStorage.setItem('longRideHome.gladeBloomed', '1'); } catch (e) {}
      unlockAch('stagroad');
      showDialogue([
        'The stag stops among the stones, turns to face you across the flowers — and comes apart, quietly, like frost giving up in the morning. The light settles into the roots.',
        'The glade is lit now. Not loudly — the way a hearth is lit in a house you are allowed to visit. Whatever walked here last winter will walk here again, and it will remember the rider who was slow enough.'
      ], 'The Starlit Glade');
    } else {
      showToast('The stag reaches the glade and comes apart into light. The flowers lean after it, remembering.', 5000);
    }
  }

  // ---------- Fen the Trapper: the pelt economy ----------
  const PELT_PRICE = 12;   // coin per pelt
  const SHARD_PRICE = 25;  // star-iron pays double what a pelt does
  let trapperSales = 0;

  function trapperTalk() {
    const shards = stats.shards || 0;
    const pelts = stats.pelts || 0;
    if (shards > 0) {
      const earned = shards * SHARD_PRICE;
      showDialogue([
        "Fen turns the star-iron over in his hands once, twice, and doesn't let go right away.",
        "'Star-iron. I won't ask the moor what it gave you, and you won't ask me what I build with it. " + earned + " coin, and the deal is that we never had one.'",
        "'Wherever you found it — the sky doesn't drop things twice in the same place. Ride kind, star-carrier.'"
      ], 'Fen the Trapper — star-iron sold for ' + earned + ' ⬡', () => {
        stats.money = (stats.money || 0) + earned;
        stats.shards = 0;
        saveStats();
        audio.chime();
      });
    } else if (pelts > 0) {
      const earned = pelts * PELT_PRICE;
      showDialogue([
        "Fen weighs a pelt on the old brass scale, nods, and adds it to the pile.",
        "'" + pelts + (pelts === 1 ? ' pelt' : ' pelts') + " — that's " + earned + " coin. The wolf provides; I provide the market. Fair trade.'",
        "'Come again when the pack has provided more. And rider — whatever you're being followed by in these woods, move faster than it.'"
      ], 'Fen the Trapper — sold ' + pelts + (pelts === 1 ? ' pelt' : ' pelts') + ' for ' + earned + ' ⬡', () => {
        stats.money = (stats.money || 0) + earned;
        stats.pelts = 0;
        trapperSales++;
        saveStats();
        audio.chime();
        unlockAch('trapperstrade');
      });
    } else if (trapperSales === 0) {
      showDialogue([
        "Fen the Trapper sits under a tarpaulin awning, a brass scale and a stack of hides around him.",
        "'Pelts keep me in tea and lamp oil. Hare, fox, anything the wolf provides — I pay " + PELT_PRICE + " coin apiece.'",
        "'The wolf? Aye, I seen it with you. Good sign. The wood's been choosing allies again.'"
      ], 'Fen the Trapper');
    } else {
      showDialogue([
        "Fen: 'No pelts yet? The wolf hunts at dusk best. And rider — keep out of the village's sight after dark. The posse ain't friendly.'",
        "'Three stars on your head and half the valley rides for you. Hide in the tree cover and they lose the scent.'"
      ], 'Fen the Trapper');
    }
  }

  function onInteract() {
    // dialogue advance takes priority
    if (!dialogueEl.classList.contains('hidden')) { advanceDialogue(); return; }
    if (state.mode === 'title') return;
    // E means nothing under a full-screen panel — pressing it there used to
    // trigger interactions hidden behind the gallery or the map
    if (anyPanelOpen()) return;
    // while sitting, E stands up — the seat is the interaction
    if (sit.active) { endSit(); return; }
    // fishing strike input
    if (fish.active) { fishingPress(); return; }
    if (hs.active) { if (hs.phase === 'aim') hsPress(); return; }

    const t = state.interactTarget;
    if (!t) return;
    if (navigator.vibrate) navigator.vibrate(8);

    if (t.kind === 'beacon') { lightBeacon(); save(); return; }
    if (t.kind === 'snowman') { buildSnowman(); return; }
    if (t.kind === 'carter') {
      wagon.greet();
      unlockAch('carter');
      showToast('The carter tips his hat — "Evening, rider. The road\'s soft past the bridge, and the moon won\'t wait."', 5600, true);
      return;
    }
    if (t.kind === 'dawkart') {
      dawnWagon.greet();
      unlockAch('marketcart');
      showToast('The market cart\'s driver lifts his hat — "First load to the hollow, rider. The stall opens at nine, and the mist won\'t wait."', 5600, true);
      return;
    }
    if (t.kind === 'cache') {
      if (!cacheBundle.open) {
        cacheBundle.open = true;
        cacheBundle.strap.rotation.z = 0.9;
        cacheBundle.strap.position.x = -0.42;
        unlockAch('trapcache');
        showToast('The trapper\'s cache: a waxed bundle and a note weighed with a stone — "For the rider who keeps the road." Some kindnesses are meant to be passed on.', 5600, true);
      }
      return;
    }
    if (t.kind === 'pot') { soakPot(); return; }
    if (t.kind === 'kite') { flyKite(); return; }
    if (t.kind === 'cairn') { stackCairn(t.idx); return; }

    if (t.kind === 'npc') {
      if (t.id === 'robin') unlockAch('oldfriend');
      // side quest interactions with Thomas
      if (t.id === 'thomas' && !sq.done) {
        if (!sq.active) {
          sq.active = true; sq.step = 0; saveSidequest();
          showDialogue([
            "Old Thomas: 'You must be Aldous's grandchild. He spoke of you more than he spoke of bread.'",
            "'I haven't seen Mara in months — the wood gets into your bones after a while. Take this letter to her, would you? She'll know what to do with it.'",
            "He presses a sealed envelope into your hand. It smells faintly of pipe smoke."
          ], SIDEQUEST.title + ' — accepted', () => { updateQuestHUD(); renderJournal(); });
          return;
        }
        if (sq.step === 1) {
          sq.done = true; sq.active = false; saveSidequest();
          unlockAch('kindness');
          showDialogue([
            "Old Thomas: 'She wrote back? Let me guess — she'll be here for the solstice feast, and she'll bring that terrible rye bread she means as a joke.'",
            "'Best bread in the valley, that woman. Thank you, truly. Aldous would be glad.'"
          ], SIDEQUEST.title + ' — complete', () => { audio.chime(); updateQuestHUD(); renderJournal(); });
          return;
        }
        showDialogue(["Old Thomas: 'Mara in the Wolfwood? She keeps to the trees these days. Give her my love when you ride past.'"]);
        return;
      }
      // Fen the trapper: buys pelts, sells news of the woods
      if (t.id === 'trapper') { trapperTalk(); return; }
      const lines = NPC_DIALOGUE[t.id] || ['They nod at you, saying nothing.'];
      if (t.id === 'mara' && sq.active && sq.step === 0) {
        showDialogue([
          "Mara takes the letter, reads it, and goes quiet for a long moment.",
          "'So he remembered. After all these years.' She folds the page carefully. 'Tell Thomas the wood keeps its kindness. And tell him I'm coming home for the solstice.'",
          "She hands you nothing but a small oat cake wrapped in cloth. 'For the ride.'"
        ], SIDEQUEST.title, () => { sq.step = 1; saveSidequest(); updateQuestHUD(); renderJournal(); });
        return;
      }
      showDialogue(lines, t.name);
    } else if (t.kind === 'stable') {
      document.getElementById('stable').classList.remove('hidden');
    } else if (t.kind === 'marker') {
      showDialogue([
        "'Ride slow, kid.' — Grandpa Aldous",
        "You rest your hand on the cold stone for a moment."
      ], "Grandpa's marker");
    } else if (t.kind === 'fish') {
      startFishing();
    } else if (t.kind === 'hs') {
      startHs();
    } else if (t.kind === 'cat') {
      petCat();
    } else if (t.kind === 'cave') {
      doCaveCall();
    } else if (t.kind === 'sign') {
      if (t.i === SIGN_READ_POINTS.length - 1) {
        showToast('The old leaning boards: Emberstead, Wolfwood, The Cliffs. Whoever cut them meant them.', 5200);
      } else {
        const lines = SIGNS[t.i].rows.map(r => {
          const d = Math.hypot(r.x - SIGN_READ_POINTS[t.i].x, r.z - SIGN_READ_POINTS[t.i].z);
          return r.name + ' · ' + (d < 950 ? (Math.round(d / 10) * 10) + ' m' : (d / 1000).toFixed(1) + ' km');
        }).join('  ·  ');
        showToast('You read the boards: ' + lines + '.', 6200);
      }
      audio.chime();
    } else if (t.kind === 'sitting') {
      startSit();
    } else if (t.kind === 'bench') {
      const b = { x: rider.pos.x, z: rider.pos.z, yaw: rider.heading };
      benches.push(b);
      buildBench(b);
      saveBenches();
      unlockAch('benchkeeper');
      showToast('You build a bench facing the view. It will keep its visitors.', 4600, true);
    } else if (t.kind === 'plant') {
      const s = { x: rider.pos.x, z: rider.pos.z, d: rideDays };
      saplings.push(s);
      buildSap(s);
      saveSaplings();
      unlockAch('planter');
      showToast('You press the sapling into the earth and pat it flat. It will remember this.', 4200, true);
    } else if (t.kind === 'duckfeed') {
      const dm = ducks.members[0].g.position;
      duckFeedT = 26;
      duckFeedPos = { x: dm.x, z: dm.z };
      audio.chime();
      showToast('You scatter crumbs on the current. The mother decides the line is over for now; the ducklings fall in like a comma.', 4800);
    } else if (t.kind === 'windfall') {
      const a = orchard.apples[t.idx];
      if (a && a.state === 'land') {
        a.state = 'gone';
        a.mesh.visible = false;
        carriedApple = true;
        audio.chime();
        showToast('A windfall, cool from the grass. Bramble would take it if you held out your hand.', 4200);
      }
    } else if (t.kind === 'feedapple') {
      carriedApple = false;
      patT = 1.1;
      if (audio && audio.nicker) audio.nicker();
      if (navigator.vibrate) navigator.vibrate(20);
      unlockAch('windfall');
      showToast('Bramble dips his muzzle from the saddle and takes the windfall from your hand. The orchard’s grass kept it for exactly this.', 5200, true);
    } else if (t.kind === 'shake') {
      for (const a of orchard.apples) {
        a.state = 'fall';
        a.vy = 0.4 + Math.random() * 0.5;
        a.mesh.position.copy(a.home);
        a.mesh.scale.setScalar(1);
      }
      // the shake sends the squirrels scattering to the far crowns
      const farTree = orchard.trees[Math.floor(Math.random() * orchard.trees.length)];
      for (const s of squirrels) squirrelHop(s, farTree);
      if (!squirrelDone) {
        squirrelDone = true;
        unlockAch('squirrelneighbor');
        showToast('Something bushy rides the branches down — a squirrel, glaring at you from the next crown.', 4600, true);
      }
      audio.chime();
      if (!orchardDone) {
        orchardDone = true;
        unlockAch('orchardgift');
        showToast('You shake the ladder of branches; apples drum down into the grass.', 5000, true);
      } else {
        showToast('The branches give up their rain of apples. The grass keeps what it catches.', 3800);
      }
    } else if (t.kind === 'dog') {
      dogFollowing = true;
      biscuit.following = true;
      try { localStorage.setItem('longRideHome.dog', '1'); } catch (e) {}
      unlockAch('dogfriend');
      showToast('Biscuit looks up as if you finally said something worth saying — and falls in beside you.', 5200);
    } else if (t.kind === 'well') {
      well.draw();
    } else if (t.kind === 'campfire') {
      if (nightFactor > 0.4) {
        // night at a campfire: fireworks!
        fireworks.launch(6 + Math.floor(Math.random() * 5));
        audio.fanfare();
        unlockAch('fireworkkeeper');
        const fire = campsys.fires[t.idx];
        particles.burst(new THREE.Vector3(fire.x, fire.y + 1.5, fire.z), new THREE.Color(0xffcc60), 20, 4, 1, -2);
      } else {
        // daytime: just warm up, with a small ember puff
        const fire = campsys.fires[t.idx];
        particles.burst(new THREE.Vector3(fire.x, fire.y + 1.2, fire.z), new THREE.Color(0xff9940), 12, 2.5, 0.8, -1.5);
        audio.chime();
        showToast('You warm your hands over the fire. The sparks spiral up to join the stars that are not there yet.', 3500);
      }
    } else if (t.kind === 'stones') {
      // the standing stones remember: at night the altar answers with light and a low chord
      if (nightFactor > 0.5) {
        audio.beaconSwell();
        const h = terrainHeight(stoneCircle.x, stoneCircle.z);
        particles.burst(new THREE.Vector3(stoneCircle.x, h + 2.5, stoneCircle.z), new THREE.Color(0x88a8e8), 40, 5, 1.6, -1.5);
        stonePulseT = 3;   // glow surge handled in updateAmbient
        showDialogue([
          "You lay your palm flat on the altar stone. It is warmer than stone should be.",
          "The ring answers — every cap-stone flickers blue-white for a heartbeat, and a low chord rolls up out of the ground like distant thunder that never arrives.",
          "Whatever the stones are remembering, it feels like welcome."
        ], "The Standing Stones");
      } else {
        showDialogue([
          "Nine old stones in a ring, leaning like they once danced around a fire.",
          "Moss in the seams, lichen on the caps. Someone, a very long time ago, chose this exact hollow for a reason — and then the reason was kept so quiet that even the birds forgot it."
        ], "The Standing Stones");
      }
    } else if (t.kind === 'hideout') {
      hideoutVisit();
    } else if (t.kind === 'camp') {
      campRest();
    } else if (t.kind === 'shrine') {
      shrineOffering();
    } else if (t.kind === 'lantern') {
      releaseLantern();
    } else if (t.kind === 'skymirror') {
      skyMirrorLean();
    } else if (t.kind === 'fallenstar') {
      fallenStarTouch();
    } else if (t.kind === 'eldest') {
      eldestRest();
    } else if (t.kind === 'crystal') {
      crystalTouch();
    } else if (t.kind === 'dashboard') {
      if (race && !race.over) showToast('The dash is running — Rowan is out on the road right now.', 3000);
      else startRace();
    } else if (t.kind === 'rowan') {
      const rw = raceWins === 0
        ? ['Rowan is stretching his black’s legs by the board, unhurried. "You’ll want the board," he says, not unkindly. "Everyone loses the first dash. Almost everyone."',
           '"Ride the bends tight and you might take an evening off me. Might."']
        : raceWins === 1
          ? ['"One apiece in the village’s book," Rowan says, nodding at your saddle. "I do not like even books. Ride me again."',
             'The black shifts under him, already knowing the road by heart.']
          : raceWins === 2
            ? ['"Two," Rowan says. He is polishing the black’s coat with his sleeve, which is not what black coats need. "Tomorrow I will be earlier. You should bring water."',
               'Behind the grin, you can hear the arithmetic.']
            : ['"The road has its own rider," Rowan says, and means it as a compliment and a challenge in the same breath. "Champion. Still — same time tomorrow?"',
               'The village, it turns out, has already started the bets.'];
      showDialogue(rw, 'Rowan by the board');
    } else if (t.kind === 'bell') {
      bellTower.ringT = 3;
      audio.bell();
      showDialogue([
        "You pull the rope. The bell of Emberstead rings out across the valley — flat, warm, and older than anyone's memory.",
        "Somewhere in the Wolfwood, a bird startles. In the village, a dog barks. Everyone knows this sound. Everyone answers it with the same small smile."
      ], "The Village Bell");
    } else if (t.kind === 'mill') {
      showDialogue(MILL_LINES[millLineIdx++ % MILL_LINES.length], 'The Old Stone Mill');
    } else if (t.kind === 'farm') {
      showDialogue(FARM_LINES[farmLineIdx++ % FARM_LINES.length], 'The Old Farmstead');
    } else if (t.kind === 'grain') {
      scatterGrain();
    } else if (t.kind === 'river') {
      throwStone();
    } else if (t.kind === 'dandelion') {
      blowDandelion(t.idx);
    } else if (t.kind === 'berry') {
      pickBerry(t.idx);
    } else if (t.kind === 'cart') {
      pushCart();
    }
  }

  const MILL_LINES = [
    "The wheel turns without asking anyone. Grain in, flour out, and the river keeps time below.",
    "The millstone is worn to a whisper-thin edge. Whoever ground here last left the shutter open and the ledger closed.",
    "You press a palm to the mill wall. Wood, stone, and water — all three agree it is a good day to grind."
  ];
  let millLineIdx = 0;
  const FARM_LINES = [
    "The barn smells of hay and old rain. Someone stacked the bales the day before the last storm — and never came back for them.",
    "The scarecrow has held the fence line for years. The crows land on its hat like it's a tradition. Maybe it is.",
    "Tacked inside the barn door, a child's chalk drawing: a horse, a barn, and one very tall sun."
  ];
  let farmLineIdx = 0;

  // ---------- dandelion clocks in the south meadow ----------
  const DANDELIONS = [[52, 214], [70, 228], [45, 232], [78, 208], [60, 242], [38, 210]];
  const dandelionMeshes = [];
  {
    const stemMat = new THREE.MeshLambertMaterial({ color: 0x5a7a3a });
    const seedMat = new THREE.MeshLambertMaterial({ color: 0xf4f2ea, emissive: 0x555550 });
    for (const [x, z] of DANDELIONS) {
      const h = terrainHeight(x, z);
      const g = new THREE.Group();
      const stem = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.04, 0.55, 5), stemMat);
      stem.position.y = 0.27;
      g.add(stem);
      const head = new THREE.Mesh(new THREE.SphereGeometry(0.26, 8, 7), seedMat);
      head.position.y = 0.62;
      g.add(head);
      g.position.set(x, h, z);
      scene.add(g);
      dandelionMeshes.push({ g, head, x, z, seeds: true, regrowT: 0, ph: Math.random() * 6 });
    }
  }
  const DANDELION_LINES = [
    "You blow. Sixty small parachutes take the wind and spend it elsewhere.",
    "The clock empties in one breath. The meadow keeps the rest of the argument.",
    "Seeds wheel over the grass like a tiny, patient snowstorm heading somewhere better."
  ];
  let dandelionLineIdx = 0;

  function blowDandelion(i) {
    const d = dandelionMeshes[i];
    if (!d || !d.seeds) return;
    d.seeds = false;
    d.regrowT = 45 + Math.random() * 45;
    d.head.visible = false;
    for (let k = 0; k < 14; k++) {
      particles.emit(
        d.x + (Math.random() - 0.5) * 0.3, terrainHeight(d.x, d.z) + 0.7, d.z + (Math.random() - 0.5) * 0.3,
        (Math.random() - 0.5) * 1.2, 0.6 + Math.random() * 0.8, (Math.random() - 0.5) * 1.2,
        new THREE.Color(0xf8f6ee), 1.6 + Math.random(), 3);
    }
    audio.seedPuff();
    showToast(DANDELION_LINES[dandelionLineIdx++ % DANDELION_LINES.length], 3800);
  }

  // ---------- stone skipping: flat stones over the river ----------
  const stoneMesh = new THREE.Mesh(
    new THREE.DodecahedronGeometry(0.17, 0),
    new THREE.MeshLambertMaterial({ color: 0x9aa0a8, transparent: true, opacity: 1 })
  );
  stoneMesh.scale.set(1, 0.45, 1);
  stoneMesh.visible = false;
  scene.add(stoneMesh);
  const stone = { active: false, pos: new THREE.Vector3(), vel: new THREE.Vector3(), skips: 0, max: 6, phase: 'fly' };
  let stoneHinted = false;

  function throwStone() {
    if (stone.active || state.mode === 'title') return;
    const z = rider.pos.z;
    const dirX = riverCenterX(z) >= rider.pos.x ? 1 : -1;
    stone.pos.set(rider.pos.x, Math.min(rider.pos.y + 1.5, WORLD.WATER_LEVEL + 2.2), z);
    stone.vel.set(dirX * 14, 2.6, 0);
    stone.skips = 0;
    stone.max = 5 + Math.floor(Math.random() * 5);
    stone.phase = 'fly';
    stone.active = true;
    stoneMesh.visible = true;
    stoneMesh.material.opacity = 1;
    stoneMesh.position.copy(stone.pos);
    if (!stoneHinted) {
      stoneHinted = true;
      showToast('Flat and true — the stone skips. Five skips and the river takes notice.', 4500);
    }
  }

  function updateStone(dt) {
    if (!stone.active) return;
    stone.vel.y -= 9.8 * dt;
    stone.pos.addScaledVector(stone.vel, dt);
    stoneMesh.position.copy(stone.pos);
    stoneMesh.rotation.x += dt * 7;
    stoneMesh.rotation.z += dt * 3;
    const dRiv = Math.abs(stone.pos.x - riverCenterX(stone.pos.z));
    if (stone.phase === 'fly' && dRiv < 19 && stone.pos.y <= WORLD.WATER_LEVEL + 0.08 && stone.vel.y < 0) {
      stone.skips++;
      if (stone.skips > stone.max) {
        // one skip too many — the stone goes under
        stone.phase = 'sink';
        stone.vel.y = -1.4;
        stone.vel.x *= 0.25;
        audio.stonePlop(0.55);
        ripplePool.spawn(stone.pos.x, WORLD.WATER_LEVEL + 0.1, stone.pos.z, 5.5, 1.3);
        particles.emit(stone.pos.x, WORLD.WATER_LEVEL + 0.3, stone.pos.z, 0, 1.7, 0, new THREE.Color(0xcfe8ff), 0.55, 5);
      } else {
        stone.vel.y = Math.max(-stone.vel.y * 0.58, 1.5);
        stone.vel.x *= 0.88;
        audio.stonePlop(0.9 + Math.random() * 0.35);
        ripplePool.spawn(stone.pos.x, WORLD.WATER_LEVEL + 0.1, stone.pos.z, 2.6 + stone.skips * 0.5, 0.95);
        particles.emit(stone.pos.x, WORLD.WATER_LEVEL + 0.25, stone.pos.z,
          (Math.random() - 0.5) * 1.6, 1.9, (Math.random() - 0.5) * 1.6, new THREE.Color(0xcfe8ff), 0.45, 4);
        if (stone.skips >= 5) unlockAch('skipper');
      }
    }
    if (stone.phase === 'sink') {
      stoneMesh.material.opacity -= dt * 2.2;
      if (stoneMesh.material.opacity <= 0.05 || stone.pos.y < WORLD.WATER_LEVEL - 1.2) {
        stone.active = false;
        stoneMesh.visible = false;
        stoneMesh.material.opacity = 1;
      }
      return;
    }
    // reached the far bank after a skip, or left the world — retire the stone
    // (skips >= 1 guard: the opening arc passes briefly through bank soil by design)
    if (stone.skips >= 1 && dRiv >= 19 && stone.pos.y <= terrainHeight(stone.pos.x, stone.pos.z)) {
      stone.active = false;
      stoneMesh.visible = false;
      return;
    }
    if (Math.abs(stone.pos.x) > WORLD.HALF || Math.abs(stone.pos.z) > WORLD.HALF || stone.pos.y < WORLD.WATER_LEVEL - 2) {
      stone.active = false;
      stoneMesh.visible = false;
    }
  }

  const NPC_NAMES = { mara: 'Mara', silas: 'Silas', thomas: 'Old Thomas', robin: 'Robin the Cartographer', trapper: 'Fen the Trapper' };
  // full-screen panels swallow input and hide the prompt; side panels do not
  function anyPanelOpen() {
    return !document.getElementById('photo-gallery').classList.contains('hidden')
      || !document.getElementById('worldmap').classList.contains('hidden')
      || !settingsEl.classList.contains('hidden')
      || !document.getElementById('journal').classList.contains('hidden')
      || !document.getElementById('stats-panel').classList.contains('hidden')
      || stargaze;
  }
  function updateInteraction() {
    state.interactTarget = null;
    let best = null, bestD = 7;

    if (state.mode === 'story' || state.mode === 'freeroam') {
      for (const [id, npc] of Object.entries(npcs)) {
        const d = active().distanceTo(npc.x, npc.z);
        if (d < bestD) { bestD = d; best = { kind: 'npc', id, name: NPC_NAMES[id] || id }; }
      }
      const dm = active().distanceTo(marker.x, marker.z);
      if (dm < bestD) { bestD = dm; best = { kind: 'marker' }; }
      // free roam may climb the tower and light the beacon itself — in the story
      // that moment belongs to chapter V, so the offer waits for freeroam only.
      // Placed before the NPC check so a nearer resident still wins the prompt.
      if (!state.beaconLit && state.mode === 'freeroam') {
        const dbl = active().distanceTo(lighthouse.x, lighthouse.z);
        if (dbl < 16 && dbl < bestD + 10) { bestD = dbl; best = { kind: 'beacon' }; }
      }
      const ds = active().distanceTo(STABLE.x, STABLE.z);
      if (ds < bestD + 3) { bestD = ds; best = { kind: 'stable' }; }
      const db = active().distanceTo(bellTower.x, bellTower.z);
      if (db < bestD + 2) { bestD = db; best = { kind: 'bell' }; }
      const dmi = active().distanceTo(mill.x, mill.z);
      if (dmi < bestD + 2) { bestD = dmi; best = { kind: 'mill' }; }
      // the hen yard: scatter feed where the hens work. Tight radius, stopped
      // rider, and ABOVE the farmstead block — that one claims the whole yard
      // as "the farm" (the yard sits 8.5 m from the farmstead centre, inside
      // its bestD + 2 reach), so below it the grain offer could never fire.
      if (!best && grainT <= 0 && grainCd <= 0 && rider.speed < 1.2 &&
          active().distanceTo(HEN_YARD.x, HEN_YARD.z) < 3.4) {
        bestD = 2; best = { kind: 'grain' };
      }
      const dfr = active().distanceTo(farmstead.x, farmstead.z);
      if (dfr < bestD + 2) { bestD = dfr; best = { kind: 'farm' }; }
      if (!fish.active) {
        // two rods in the valley: the spring pool and the mill ford
        const df = active().distanceTo(FISH_SPOT.x, FISH_SPOT.z);
        const dw = active().distanceTo(FORD_SPOT.x, FORD_SPOT.z);
        const dmin = Math.min(df, dw);
        if (dmin < 14 && dmin < bestD) { bestD = dmin; best = { kind: 'fish' }; }
      }
      for (let i = 0; i < campsys.fires.length; i++) {
        const f = campsys.fires[i];
        const dc = active().distanceTo(f.x, f.z);
        if (dc < 6) { bestD = dc; best = { kind: 'campfire', idx: i }; }
      }
      const dcc = active().distanceTo(cat.group.position.x, cat.group.position.z);
      if (!wolfMode && dcc < 2.5 && dcc < bestD) { bestD = dcc; best = { kind: 'cat' }; }
      const ddg = active().distanceTo(biscuit.group.position.x, biscuit.group.position.z);
      if (!dogFollowing && ddg < 3.5 && ddg < bestD) { bestD = ddg; best = { kind: 'dog' }; }
      const dwl = active().distanceTo(well.x, well.z);
      if (dwl < 3.5 && !well.busy && dwl < bestD) { bestD = dwl; best = { kind: 'well' }; }
      const dhs = active().distanceTo(HS_SPOT.x, HS_SPOT.z);
      if (dhs < 5 && !hs.active && !fish.active) { bestD = dhs; best = { kind: 'hs' }; }
      const dst = active().distanceTo(stoneCircle.x, stoneCircle.z);
      if (dst < 8) { bestD = dst; best = { kind: 'stones' }; }
      const dho = active().distanceTo(hideout.x, hideout.z);
      if (dho < 7 && hideout.discovered) { bestD = dho; best = { kind: 'hideout' }; }
      const dca = active().distanceTo(camp.x, camp.z);
      if (dca < 8 && camp.discovered) { bestD = dca; best = { kind: 'camp' }; }
      const dsh = active().distanceTo(shrine.x, shrine.z);
      if (dsh < 6) { bestD = dsh; best = { kind: 'shrine' }; }
      if (nightFactor > 0.45) {
        const dln = active().distanceTo(lanternFest.x, lanternFest.z);
        if (dln < 15 && dln < bestD) { bestD = dln; best = { kind: 'lantern' }; }
      }
      const dsm = active().distanceTo(skyMirror.x, skyMirror.z);
      if (dsm < 7) { bestD = dsm; best = { kind: 'skymirror' }; }
      const dfs = active().distanceTo(fallenStar.x, fallenStar.z);
      if (dfs < 8) { bestD = dfs; best = { kind: 'fallenstar' }; }
      const det = active().distanceTo(eldest.x, eldest.z);
      if (det < 10) { bestD = det; best = { kind: 'eldest' }; }
      const dch = active().distanceTo(hollow.x, hollow.z);
      if (dch < 9) { bestD = dch; best = { kind: 'crystal' }; }
      const dsp = active().distanceTo(steamingPot.x, steamingPot.z);
      if (dsp < 5.5) { bestD = dsp; best = { kind: 'pot' }; }
      for (let ci = 0; ci < cairns.length; ci++) {
        const dck = active().distanceTo(cairns[ci].x, cairns[ci].z);
        if (dck < 4 && dck < bestD) { bestD = dck; best = { kind: 'cairn', idx: ci }; }
      }
      // the kite: once it is up, folding works anywhere; launching waits for the field
      if (kite.flying && !wolfMode) { bestD = 1; best = { kind: 'kite' }; }
      else if (season !== 'winter' && !wolfMode) {
        const dki = active().distanceTo(KITE_FIELD.x, KITE_FIELD.z);
        if (dki < 7 && dki < bestD) { bestD = dki; best = { kind: 'kite' }; }
      }
      const dbd = active().distanceTo(dashBoard.x, dashBoard.z);
      if (dbd < 6) { bestD = dbd; best = { kind: 'dashboard' }; }
      if (rowanWaiting.visible) {
        const drw = active().distanceTo(rowanWaiting.position.x, rowanWaiting.position.z);
        if (drw < 5) { bestD = drw; best = { kind: 'rowan' }; }
      }
      // dandelion clocks: rider only, nothing else in range
      if (!wolfMode && !best) {
        for (let di = 0; di < dandelionMeshes.length; di++) {
          const d = dandelionMeshes[di];
          if (!d.seeds) continue;
          const dd = active().distanceTo(d.x, d.z);
          if (dd < 2.5) { bestD = dd; best = { kind: 'dandelion', idx: di }; break; }
        }
      }
      // bramble bushes: rider only, ripe ones only
      if (!wolfMode && !best) {
        for (let bi = 0; bi < berryBushes.length; bi++) {
          const b = berryBushes[bi];
          if (!b.ripe) continue;
          const db = active().distanceTo(b.x, b.z);
          if (db < 2.2) { bestD = db; best = { kind: 'berry', idx: bi }; break; }
        }
      }
      // the handcart: rider only, close enough to touch the handles
      if (!wolfMode && !best) {
        const cp = mine.cart.g.position;
        const dc = active().distanceTo(cp.x, cp.z);
        if (dc < 2.4) { bestD = dc; best = { kind: 'cart' }; }
      }
      // the boards are small from the saddle: E reads them out in words
      if (!wolfMode && !photoMode) {
        for (let i = 0; i < SIGN_READ_POINTS.length; i++) {
          const d = active().distanceTo(SIGN_READ_POINTS[i].x, SIGN_READ_POINTS[i].z);
          if (d < 2.8 && d < bestD) { bestD = d; best = { kind: 'sign', i }; }
        }
      }
      // an existing bench asks for a visitor, not for another bench
      if (!wolfMode && !photoMode && Math.abs(active().speed) < 3) {
        for (const b of benches) {
          const d = active().distanceTo(b.x, b.z);
          if (d < 2.2 && d < bestD) { bestD = d; best = { kind: 'sitting' }; }
        }
      }
      // a bench offers itself only where the valley already pauses: the vistas
      if (vistaActive && !wolfMode && !photoMode && benches.length < BENCH_MAX &&
          !(best && best.kind === 'sitting')) {
        best = { kind: 'bench' };
      }
      // the orchard offers its branches when the fruit is heavy
      if (season === 'autumn' && !wolfMode && !photoMode) {
        // standing on the fruit outranks shaking for more: when a windfall is
        // within a stride, the E key is for picking it up, not for more apples
        let nearLand = 99;
        if (!carriedApple) {
          for (const a of orchard.apples) {
            if (a.state !== 'land') continue;
            const d = Math.hypot(a.mesh.position.x - rider.pos.x, a.mesh.position.z - rider.pos.z);
            if (d < nearLand) nearLand = d;
          }
        }
        for (const t of orchard.trees) {
          const d = Math.hypot(rider.pos.x - t.x, rider.pos.z - t.z);
          if (d < 3.5 && d < bestD && nearLand > 1.6) { bestD = d; best = { kind: 'shake' }; }
        }
        // windfall: an apple the grass caught, within a stride of the rider
        if (!carriedApple && nearLand < 3.2) {
          let bi = -1, bd = 3.2;
          for (let i = 0; i < orchard.apples.length; i++) {
            const a = orchard.apples[i];
            if (a.state !== 'land') continue;
            const d = Math.hypot(a.mesh.position.x - rider.pos.x, a.mesh.position.z - rider.pos.z);
            if (d < bd) { bd = d; bi = i; }
          }
          if (bi >= 0 && bd < bestD) { bestD = bd; best = { kind: 'windfall', idx: bi }; }
        }
      }
      // an apple in hand outranks everything else standing in range, any season
      if (carriedApple) {
        bestD = 2; best = { kind: 'feedapple' };
      }
      // (the sapling offer that used to sit here ran before the wagons and stole
      // their greetings — it now sits last, below, as its comment always claimed)
      // the riverbank: stones skip where the water runs flat — rider only, nothing else in range.
      // The band hugs the banks (8-14 m off the centerline, low ground only); a wider
      // band once matched points 30 m from a meander, i.e. on cliff tops, and offered
      // to skip stones over dry grass.
      if (!wolfMode && !best) {
        const dRiv = Math.abs(active().pos.x - riverCenterX(active().pos.z));
        if (dRiv > 8 && dRiv < 14 && terrainHeight(active().pos.x, active().pos.z) < WORLD.WATER_LEVEL + 2.5) {
          bestD = dRiv; best = { kind: 'river' };
        }
      }
      // the trapper's cache: where the paw-prints end. This block must stay
      // ABOVE the snowman offer — that one matches anywhere in winter, so
      // below it the cache prompt could never fire (same class of bug the
      // sapling block caused when it sat above the wagon greetings).
      if (!best && active().distanceTo(CACHE.x, CACHE.z) < 2.4) {
        bestD = 3; best = { kind: 'cache' };
      }
      // deep winter: anywhere the rider stands, the snow is deep enough to roll
      if (!best && season === 'winter' && snowmen.length < 12) {
        bestD = 4; best = { kind: 'snowman' };
      }
      // the dusk wagon: greet it where the road passes you
      if (!best && wagon.group.visible && active().distanceTo(wagon.group.position.x, wagon.group.position.z) < 7) {
        bestD = 3; best = { kind: 'carter' };
      }
      // the market cart: first light on the east trail
      if (!best && dawnWagon.group.visible && active().distanceTo(dawnWagon.group.position.x, dawnWagon.group.position.z) < 7) {
        bestD = 3; best = { kind: 'dawkart' };
      }
      // the duck family: crumbs settle the line, for a while
      if (!best && !wolfMode && ducks.members[0].g.visible &&
          active().distanceTo(ducks.members[0].g.position.x, ducks.members[0].g.position.z) < 9) {
        bestD = 4; best = { kind: 'duckfeed' };
      }
      // the cave: its own offer, wolf or rider — the howl row answers here too
      if (!best && active().distanceTo(cave.mouth.x, cave.mouth.z) < 10) best = { kind: 'cave' };
      // saplings: the last offer of all — stopped, open earth, nothing else in range
      if (!wolfMode && !best && rider.speed < 1.2 && saplings.length < SAP_MAX) {
        const nearSap = saplings.some(s => Math.hypot(s.x - rider.pos.x, s.z - rider.pos.z) < 4);
        if (!nearSap && active().distanceTo(POND.x, POND.z) > 7) best = { kind: 'plant' };
      }
    }

    state.interactTarget = best;
    // the objective banner fought the map's title and stargaze's constellation
    // labels for the top of the screen; one gate keeps both quiet under a panel
    objEl.style.display = anyPanelOpen() ? 'none' : '';
    if (fish.active || anyPanelOpen()) {
      promptEl.classList.add('hidden');
    } else if (best && dialogueEl.classList.contains('hidden')) {
      promptEl.classList.remove('hidden');
      promptEl.textContent =
        best.kind === 'npc' ? 'Press E to talk to ' + best.name :
        best.kind === 'beacon' ? 'Press E to climb the tower and light the beacon' :
        best.kind === 'stable' ? 'Press E to visit the stable (change coat)' :
        best.kind === 'bell' ? 'Press E to ring the village bell' :
        best.kind === 'campfire' ? (nightFactor > 0.4 ? 'Press E to set off fireworks' : 'Press E to warm your hands') :
        best.kind === 'stones' ? (nightFactor > 0.5 ? 'Press E to lay a hand on the altar stone' : 'Press E to explore the standing stones') :
        best.kind === 'fish' ? (active().distanceTo(FORD_SPOT.x, FORD_SPOT.z) < active().distanceTo(FISH_SPOT.x, FISH_SPOT.z)
          ? 'Press E to fish in the mill ford · the herons pretend not to watch'
          : 'Press E to fish at the Blue Spring · Z — skip a stone') :
        best.kind === 'hs' ? 'Press E to pitch horseshoes' :
        best.kind === 'cat' ? 'Press E to pet the cat' :
        best.kind === 'dog' ? (dogFollowing ? 'Press E to pet Biscuit · X — throw a stick' : 'Press E to ask Biscuit to walk with you') :
        sit.active ? 'Press E to stand and ride on' :
        best.kind === 'sign' ? 'Press E to read the boards' :
        best.kind === 'bench' ? 'Press E to build a bench here · it faces the view you share' :
        best.kind === 'sitting' ? 'Press E to sit a while · the view keeps its visitors' :
        best.kind === 'plant' ? 'Press E to plant a sapling here · it grows while you ride' :
        best.kind === 'shake' ? 'Press E to shake the apple tree · the grass keeps what it catches' :
        best.kind === 'windfall' ? 'Press E to pick up a windfall apple · the grass caught it' :
        best.kind === 'feedapple' ? 'Press E to hold out the windfall apple to Bramble' :
        best.kind === 'well' ? 'Press E to draw a bucket from the well' :
        best.kind === 'hideout' ? 'Press E to visit the hideout (stash coin & pelts)' :
        best.kind === 'camp' ? 'Press E to rest by the fire · F — fast travel between camps' + (stats.fish > 0 ? ' · Q — cook a fish' : '') :
        best.kind === 'shrine' ? 'Press E to leave an offering at the wayshrine' :
        best.kind === 'lantern' ? 'Press E to release a lantern into the night sky' :
        best.kind === 'skymirror' ? 'Press E to lean over the sky-mirror' :
        best.kind === 'fallenstar' ? 'Press E to touch the fallen star' :
        best.kind === 'eldest' ? 'Press E to rest beneath the Eldest Tree' :
        best.kind === 'crystal' ? 'Press E to touch the singing crystals' :
        best.kind === 'dashboard' ? (race && !race.over ? 'The dash is running — ride!' : 'Press E to start the Village Dash — beat Rowan home') :
        best.kind === 'rowan' ? 'Press E to talk to Rowan' :
        best.kind === 'mill' ? 'Press E to peer into the mill' :
        best.kind === 'farm' ? 'Press E to look around the farmstead' :
        best.kind === 'grain' ? 'Press E to scatter a handful of grain' :
        best.kind === 'river' ? 'Press E to skip stones' :
        best.kind === 'cave' ? 'Press E to call into the dark — the hill answers' :
        best.kind === 'dandelion' ? 'Press E to blow the dandelion' :
        best.kind === 'berry' ? 'Press E to pick the bramble berries' :
        best.kind === 'cart' ? 'Press E to give the handcart a push' :
        best.kind === 'snowman' ? 'Press E to build a snowman' :
        best.kind === 'carter' ? (wagon.nodded ? 'The carter rides on — his nod is spent.' : 'Press E to nod to the carter') :
        best.kind === 'dawkart' ? (dawnWagon.nodded ? 'The market cart is gone up the trail.' : 'Press E to wish the market cart well') :
        best.kind === 'duckfeed' ? 'Press E to scatter crumbs for the duck family' :
        best.kind === 'cache' ? (cacheBundle.open ? 'The bundle is open — the road keeps the loaf.' : 'Press E to open the trapper\'s cache') :
        best.kind === 'pot' ? 'Press E to soak in the Steaming Pot' :
        best.kind === 'kite' ? (kite.flying ? 'Press E to fold the kite' : 'Press E to fly the kite') :
        best.kind === 'cairn' ? (cairns[best.idx].count >= 3 ? 'The cairn stands — three stones for the road.' : 'Press E to set a stone on the cairn') :
        'Press E to pay respects';
      // phones have no keyboard — the act button is labelled E, so say tap
      if (document.body.classList.contains('touch')) {
        // "Press E" -> "Tap E" (the on-screen button is labeled E), and the
        // secondary-key clauses: X has a touch button; Z and Q now live on the
        // menu sheet (skip / cook rows), so their clauses point there instead
        // of dying; F has no row because the map already fast-travels camps
        let pt = promptEl.textContent.replace('Press E', 'Tap E');
        // drop clauses naming keys a phone does not have, separator included:
        // split on the separator so a dropped clause never eats the next one's
        pt = pt.split(' · ').filter(seg => !/^F — /.test(seg)).join(' · ');
        pt = pt.replace(/Z — /g, 'sheet — ').replace(/Q — /g, 'sheet — ');
        pt = pt.replace(/ · X — /g, ' · tap X — ');
        promptEl.textContent = pt;
      }
    } else {
      promptEl.classList.add('hidden');
    }
  }

  // ---------- journal UI ----------
  let notesFound = new Set();
  try { notesFound = new Set(JSON.parse(localStorage.getItem('longRideHome.notes') || '[]')); } catch (e) {}

  function toggleJournal() {
    const j = document.getElementById('journal');
    if (j.classList.contains('hidden')) { renderJournal(); j.classList.remove('hidden'); }
    else j.classList.add('hidden');
  }
  document.getElementById('journal-btn').addEventListener('click', toggleJournal);

  function renderJournal() {
    const notesEl = document.getElementById('journal-notes');
    notesEl.innerHTML = '';
    for (const n of LORE_NOTES) {
      const d = document.createElement('div');
      if (notesFound.has(n.id)) {
        d.className = 'note';
        d.innerHTML = '<div class="nt">✦ ' + n.title + '</div><div class="nb">' + n.text + '</div>';
        d.addEventListener('click', () => d.classList.toggle('open'));
      } else {
        d.className = 'note locked';
        d.innerHTML = '<div class="nt">— a page you have not found yet —</div>';
      }
      notesEl.appendChild(d);
    }
    // wishing stone tracker: found stones show their hint, unfound stay mysterious
    const wEl = document.getElementById('journal-wishes');
    wEl.innerHTML = '';
    for (const s of wishStones) {
      const d = document.createElement('div');
      if (s.found) {
        d.className = 'note';
        d.innerHTML = '<div class="nt">✦ A wishing stone, found</div><div class="nb">' + s.def.hint + '</div>';
      } else {
        d.className = 'note locked';
        d.innerHTML = '<div class="nt">— a stone you have not found —</div><div class="nb" style="opacity:.7">' + s.def.hint + '</div>';
      }
      wEl.appendChild(d);
    }
    // residents of the valley: every species met shows its line, the rest stay mysterious
    const bEl = document.getElementById('journal-best');
    bEl.innerHTML = '';
    for (const e of BESTIARY) {
      const d = document.createElement('div');
      if (bestSeen.has(e.id)) {
        d.className = 'note';
        d.innerHTML = '<div class="nt">✦ ' + e.name + '</div><div class="nb">' + e.line + '</div>';
      } else {
        d.className = 'note locked';
        d.innerHTML = '<div class="nt">— a resident you have not met yet —</div>';
      }
      bEl.appendChild(d);
    }
    // the sky: constellations you have held your gaze on keep their names here
    const sEl = document.getElementById('journal-stars');
    sEl.innerHTML = '';
    for (const c of CONSTELLATIONS) {
      const d = document.createElement('div');
      if (c.named) {
        d.className = 'note';
        d.innerHTML = '<div class="nt">✦ ' + c.name + '</div><div class="nb">' + c.line + '</div>';
      } else {
        d.className = 'note locked';
        d.innerHTML = '<div class="nt">— a shape in the sky you have not named —</div>';
      }
      sEl.appendChild(d);
    }
    // the spring, logged: every catch it has ever given you, by name and count
    const fEl = document.getElementById('journal-fish');
    fEl.innerHTML = '';
    for (let i = 0; i < FISH_TYPES.length; i++) {
      const d = document.createElement('div');
      if (catches[i] > 0) {
        d.className = 'note';
        d.innerHTML = '<div class="nt">✦ ' + FISH_TYPES[i].name.charAt(0).toUpperCase() + FISH_TYPES[i].name.slice(1) + ' ×' + catches[i] + '</div>';
      } else {
        d.className = 'note locked';
        d.innerHTML = '<div class="nt">— something the spring has not given you yet —</div>';
      }
      fEl.appendChild(d);
    }
    const qEl = document.getElementById('journal-quests');
    if (sq.done) qEl.innerHTML = '<div class="quest-done">✓ ' + SIDEQUEST.title + ' — complete</div>';
    else if (sq.active) qEl.innerHTML = '<div>' + SIDEQUEST.title + ' — ' + (sq.step === 0 ? 'deliver the letter to Mara in the Wolfwood' : 'ride back to Old Thomas') + '</div>';
    else qEl.innerHTML = '<div style="opacity:.6">None yet. Someone in Emberstead may need a rider…</div>';
    document.getElementById('journal-btn').textContent = '📖 Journal (' + notesFound.size + '/' + LORE_NOTES.length + ')';
  }

  function updateQuestHUD() { renderJournal(); }

  // show journal button once past the title
  document.getElementById('journal-btn').classList.remove('hidden');

  function respawnOnNearestRoad() {
    // nudge toward village center if stuck off-map or in water
    const pl = active();
    pl.pos.set(0, terrainHeight(0, 300) + 1, 300);
    camTarget.copy(pl.pos);
    showToast('Back to the village.');
  }

  // ---------- the wolf mount: V toggles, H howls, SPACE pounces ----------
  let wolfTamed = false;
  try { wolfTamed = localStorage.getItem('longRideHome.wolf') === '1'; } catch (e) {}

  let pendingWolfToggle = false;   // V pressed mid-conversation: don't drop it, run it when the talk ends
  function toggleWolfMode() {
    if (!dialogueEl.classList.contains('hidden')) { pendingWolfToggle = true; return; }
    if (!wolfTamed) {
      // first time: the grey wolf at the village gate decides to follow you
      wolfTamed = true;
      try { localStorage.setItem('longRideHome.wolf', '1'); } catch (e) {}
      showToast('A great grey wolf steps out of the pines and shakes itself off. It is yours now. ' + (isTouch ? '(the menu sheet carries the wolf — become it, howl, pounce)' : '(V — become the wolf · H — howl)'), 7000);
      audio.howl();
      wolfCtl.howlT = 2.2;
      return;
    }
    wolfMode = !wolfMode;
    if (wolfMode) {
      // swap places: the wolf takes the spot you were riding
      wolfCtl.pos.copy(rider.pos);
      wolfCtl.heading = rider.heading;
      wolfCtl.speed = rider.speed;
      horse.group.visible = false;
      wolf.group.visible = true;
      showToast('You are the wolf. ' + (isTouch ? '(menu — pounce · howl · back to Bramble)' : '(SPACE — pounce · H — howl · V — back to Bramble)'), 4000);
      unlockAch('wolfbrother');
    } else {
      rider.pos.copy(wolfCtl.pos);
      rider.heading = wolfCtl.heading;
      rider.speed = wolfCtl.speed;
      wolf.group.visible = false;
      horse.group.visible = true;
      showToast('Bramble is waiting. You are yourself again.');
    }
  }

  let howlAurora = false;
  let howlShower = false;
  // ---------- autumn leaf piles: take them at speed and the autumn scatters ----------
  // Speed-triggered, not button-triggered: phones get it for free (gallop into
  // it). Three piles, one per corner of the valley; regrow over ~150 s so the
  // kick is a moment, not a resource.
  const LEAF_PILES = [
    { x: 126, z: 186 },
    { x: -16, z: 292 },
    { x: -249, z: 66 }
  ];
  const leafPiles = LEAF_PILES.map(p => {
    const g = new THREE.Group();
    const dome = new THREE.Mesh(new THREE.SphereGeometry(1.6, 10, 7),
      new THREE.MeshLambertMaterial({ color: 0xb06a28 }));
    dome.scale.set(1.25, 0.55, 1.25);
    dome.position.y = 0.1;
    g.add(dome);
    const leafColors = [0xc07830, 0xa84a20, 0xd89a3a];
    for (let i = 0; i < 5; i++) {
      const lf = new THREE.Mesh(new THREE.CircleGeometry(0.28, 5),
        new THREE.MeshLambertMaterial({ color: leafColors[i % 3], side: THREE.DoubleSide }));
      const a = i / 5 * Math.PI * 2 + 0.7;
      lf.position.set(Math.cos(a) * 2.3, 0.06, Math.sin(a) * 2.3);
      lf.rotation.x = -Math.PI / 2 + 0.35;
      lf.rotation.z = a;
      g.add(lf);
    }
    g.position.set(p.x, terrainHeight(p.x, p.z), p.z);
    scene.add(g);
    return { x: p.x, z: p.z, g, dome, flat: 0 };
  });
  let leafKickSeen = false;
  function updateLeafPiles(dt) {
    const autumn = season === 'autumn';
    for (const p of leafPiles) {
      p.flat = Math.max(0, p.flat - dt / 150);
      p.g.visible = autumn;
      p.dome.visible = p.flat < 0.95;
      p.dome.scale.y = 0.55 * (1 - 0.85 * p.flat);
      if (!autumn || p.flat > 0.5) continue;
      if (active().speed > 4.5 && Math.hypot(active().pos.x - p.x, active().pos.z - p.z) < 2.8) {
        p.flat = 1;
        const base = new THREE.Vector3(p.x, terrainHeight(p.x, p.z) + 0.6, p.z);
        for (const c of [0xc07830, 0xa84a20, 0xd89a3a]) {
          particles.burst(base, new THREE.Color(c), 20, 5.5, 1.3, 1);
        }
        audio.splash(0.45);
        if (!leafKickSeen) {
          leafKickSeen = true;
          unlockAch('leafkick');
          showToast('The pile gives way — a hundred autumns at once, spinning down the valley.', 5200, true);
        }
      }
    }
  }

  // ---------- the cave answers: a call into the dark, returned in kind ----------
  // Three echoes at falling volume, each with a pale ring spreading from the
  // mouth so the answer is visible, not just heard. Cooldown keeps it a
  // conversation, not a shout-fest.
  let caveCallCd = 0, echoT = 0;
  const echoRings = [];
  function initEchoRings() {
    for (let i = 0; i < 3; i++) {
      const m = new THREE.Mesh(new THREE.RingGeometry(0.92, 1, 40),
        new THREE.MeshBasicMaterial({ color: 0xcfe0ee, transparent: true, opacity: 0,
          side: THREE.DoubleSide, blending: THREE.AdditiveBlending, depthWrite: false, fog: false }));
      m.visible = false;
      scene.add(m);
      echoRings.push({ mesh: m, t0: -1 });
    }
  }
  function spawnEchoRing(delay) {
    if (!echoRings.length) initEchoRings();
    for (const r of echoRings) {
      if (r.t0 >= 0) continue;
      r.t0 = echoT + delay;
      r.mesh.position.copy(cave.mouth);
      r.mesh.visible = true;
      return;
    }
  }
  function updateEchoRings(dt) {
    echoT += dt;
    caveCallCd = Math.max(0, caveCallCd - dt);
    for (const r of echoRings) {
      if (r.t0 < 0) continue;
      const age = echoT - r.t0;
      if (age < 0) { r.mesh.visible = false; continue; }
      const k = age / 1.5;
      if (k >= 1) { r.t0 = -1; r.mesh.visible = false; continue; }
      r.mesh.visible = true;
      r.mesh.scale.setScalar(0.6 + k * 6.5);
      r.mesh.material.opacity = 0.5 * (1 - k);
      r.mesh.lookAt(camera.position);
    }
  }
  function doCaveCall() {
    if (caveCallCd > 0) {
      // priority: the call toast itself is priority, and a non-priority toast
      // is suppressed while one is up — the cooldown answer would eat itself
      showToast('The dark is still thinking about your last call.', 2600, true);
      return;
    }
    caveCallCd = 9;
    unlockAch('caveecho');
    showToast('You call into the dark. The hill thinks — and answers: three times, a little further off each time.', 5600, true);
    audio.howl(1);
    const sched = [[0.8, 0.6], [1.7, 0.4], [2.7, 0.25]];
    for (const [d, v] of sched) {
      setTimeout(() => audio.howl(v), d * 1000);
      spawnEchoRing(d);
    }
  }

  let owlAnswerSeen = false;
  function doHowl() {
    if (wolfMode) {
      if (wolfCtl.howl()) {
        audio.howl();
        // the howl clears the air: small animals bolt, and at night foxes come to listen
        scareSmallAnimals(wolfCtl.pos, 30);
        // an owl within earshot answers: hoot for hoot after a beat, so the
        // wood feels occupied rather than scored
        if (nightFactor > 0.5) {
          let near = null, nd = 130;
          for (const o of owls.owls) {
            const d = Math.hypot(wolfCtl.pos.x - o.g.position.x, wolfCtl.pos.z - o.g.position.z);
            if (d < nd) { nd = d; near = o; }
          }
          if (near) {
            const speaker = near;
            setTimeout(() => {
              audio.hoot();
              speaker.hootT = 9 + Math.random() * 16;
              if (!owlAnswerSeen) {
                owlAnswerSeen = true;
                unlockAch('owlanswer');
                showToast('Two hoots back out of the black dark — the wood is holding the conversation.', 4600, true);
              }
            }, 2400 + Math.random() * 1600);
          }
        }
        // the sky answers two kinds of night
        if (auroraGlow.level > 0.35 && !howlAurora) {
          howlAurora = true;
          unlockAch('aurorahowl');
          showToast('The aurora leans down over the ridge — whatever called it, something up there answers.', 5200, true);
        }
        if (meteors.active && !howlShower) {
          howlShower = true;
          unlockAch('showerhowl');
          showToast('Your howl threads between the falling stars, and for a moment the sky feels like an audience.', 5200, true);
        }
      }
    } else {
      showToast('Only the wolf can call the night. (Press V first.)', 2500);
    }
  }

  function tryWolfPounce() {
    if (!wolfMode) return;
    if (wolfCtl.tryPounce()) {
      audio.hoof(true);   // a scrabble of paws stands in for the lunge sound
      particles.burst(
        new THREE.Vector3(wolfCtl.pos.x, wolfCtl.pos.y + 0.4, wolfCtl.pos.z),
        0x9a8a72, 14, 5, 0.6, 0.4);   // dirt kicks up
      // pouncing near small game catches it — pelts for the trapper later
      checkPounceCatch();
    }
  }

  // keep checking while a pounce is live — prey flees out of the initial radius
  function updatePounceGrace(dt) {
    if (wolfMode && wolfCtl.pounceT > 0) checkPounceCatch();
  }

  function scareSmallAnimals(pos, radius) {
    let scared = 0;
    for (const d of deerList) {
      const dd = Math.hypot(d.group.position.x - pos.x, d.group.position.z - pos.z);
      if (dd < radius && d.state !== 'flee') {
        d.state = 'flee';
        d.timer = 4 + Math.random() * 2;
        d.fleeDir = Math.atan2(d.group.position.x - pos.x, d.group.position.z - pos.z);
        scared++;
      }
    }
    for (const r of rabbitList) {
      const rr = Math.hypot(r.group.position.x - pos.x, r.group.position.z - pos.z);
      if (rr < radius * 0.7) { r.state = 'flee'; r.timer = 3; scared++; }
    }
    return scared;
  }

  let huntNightCount = 0;   // hares taken this night (for The Pack Hunts)

  function checkPounceCatch() {
    // a pounce within 4 m of a rabbit takes it (storybook — the wolf "herits" it).
    // Called once at pounce start, but prey keeps running — give it a few frames
    // of grace by also checking each frame while the pounce is live.
    for (const r of rabbitList) {
      if (r.caught) continue;
      const dd = Math.hypot(r.group.position.x - wolfCtl.pos.x, r.group.position.z - wolfCtl.pos.z);
      if (dd < 4 && Math.abs(wolfCtl.speed) > 5) {
        r.caught = true;
        r.group.visible = false;
        stats.pelts = (stats.pelts || 0) + 1;
        saveStats();
        showToast('The wolf takes a hare. (' + stats.pelts + ' pelts)', 3500);
        // the pack hunts achievement: three in one night
        if (nightFactor > 0.6) {
          huntNightCount = (huntNightCount || 0) + 1;
          if (huntNightCount >= 3) unlockAch('packhunting');
        }
        break;
      }
    }
  }

  // ---------- minimap ----------
  const mmCanvas = document.getElementById('minimap-canvas');
  const mmWrap = document.getElementById('minimap');
  const mmCtx = mmCanvas.getContext('2d');
  const MM_SCALE = 170 / (WORLD.SIZE * 1.05);   // whole world fits
  // the map disc follows the season — the world stopped being green-in-December
  const MM_TINT = { spring: '#41703c', summer: '#3a5a32', autumn: '#77683a', winter: '#c9d6de' };
  function drawMinimap() {
    // "off" hides the whole disc — an early return alone left the last frame
    // frozen on screen like a stuck photograph
    const mmOff = document.getElementById('set-minimap').value === 'off';
    mmWrap.style.display = mmOff ? 'none' : '';
    if (mmOff) return;
    // the dialogue box sits right over the disc — fade the map out underneath
    // it instead of letting two panels fight for the same corner of the eye
    mmWrap.style.opacity = dialogueEl.offsetParent !== null ? '0.15' : '';
    const cx = 85, cy = 85;
    mmCtx.clearRect(0, 0, 170, 170);
    // terrain tint
    mmCtx.fillStyle = MM_TINT[season] || '#3a5a32';
    mmCtx.beginPath(); mmCtx.arc(cx, cy, 84, 0, Math.PI * 2); mmCtx.fill();
    // river (pale ice in winter)
    mmCtx.strokeStyle = season === 'winter' ? '#9fc4d8' : '#2a6f8f'; mmCtx.lineWidth = 3;
    mmCtx.beginPath();
    for (let z = -WORLD.HALF; z <= WORLD.HALF; z += 20) {
      const rx = -10 + Math.sin(z * 0.01) * 30;
      const px = cx + rx * MM_SCALE, py = cy + z * MM_SCALE;
      z === -WORLD.HALF ? mmCtx.moveTo(px, py) : mmCtx.lineTo(px, py);
    }
    mmCtx.stroke();
    // landmarks
    const mmLabels = [];
    for (const lm of LANDMARKS) {
      const px = cx + lm.x * MM_SCALE, py = cy + lm.z * MM_SCALE;
      mmCtx.fillStyle = discovered.has(lm.name) ? '#e8b04a' : 'rgba(232,176,74,0.35)';
      mmCtx.beginPath(); mmCtx.arc(px, py, 2.5, 0, Math.PI * 2); mmCtx.fill();
      // a discovered place is worth naming: small type beside its dot,
      // skipped when a nearer label already owns that strip of the disc
      if (discovered.has(lm.name)) {
        mmCtx.font = '7px sans-serif';
        const tw = mmCtx.measureText(lm.name).width;
        const clash = mmLabels.some(b => Math.abs(b.y - py) < 9 && px + 4 < b.x1 && b.x0 < px + 4 + tw);
        if (!clash) {
          mmLabels.push({ y: py, x0: px + 4, x1: px + 4 + tw });
          mmCtx.fillStyle = 'rgba(240,232,216,0.75)';
          mmCtx.fillText(lm.name, px + 4, py + 2.5);
        }
      }
    }
    // wishing stones (tiny gold dots once found)
    for (const s of wishStones) {
      if (!s.found) continue;
      const px = cx + s.group.position.x * MM_SCALE, py = cy + s.group.position.z * MM_SCALE;
      mmCtx.fillStyle = '#ffe066';
      mmCtx.beginPath(); mmCtx.arc(px, py, 2, 0, Math.PI * 2); mmCtx.fill();
    }
    // your pins ride along on the corner disc
    for (const p of pins) {
      const px = cx + p.x * MM_SCALE, py = cy + p.z * MM_SCALE;
      mmCtx.fillStyle = '#ffffff';
      mmCtx.beginPath(); mmCtx.arc(px, py, 2, 0, Math.PI * 2); mmCtx.fill();
    }
    // current objective
    const goto = currentGoto();
    if (goto) {
      const px = cx + goto.x * MM_SCALE, py = cy + goto.z * MM_SCALE;
      mmCtx.fillStyle = '#ff6a4a';
      mmCtx.beginPath(); mmCtx.arc(px, py, 3.5, 0, Math.PI * 2); mmCtx.fill();
    }
    // night veil — the map dims after dark; the arrow stays on top so it reads
    const mmNight = dayNight.nightFactor;
    if (mmNight > 0.15) {
      mmCtx.fillStyle = 'rgba(8,12,34,' + (mmNight * 0.42).toFixed(2) + ')';
      mmCtx.beginPath(); mmCtx.arc(cx, cy, 84, 0, Math.PI * 2); mmCtx.fill();
    }
    // player arrow
    const px = cx + active().pos.x * MM_SCALE, py = cy + active().pos.z * MM_SCALE;
    mmCtx.save();
    mmCtx.translate(px, py);
    mmCtx.rotate(-active().heading + Math.PI);
    mmCtx.fillStyle = '#ffffff';
    mmCtx.beginPath();
    mmCtx.moveTo(0, -5); mmCtx.lineTo(3.5, 4); mmCtx.lineTo(-3.5, 4); mmCtx.closePath();
    mmCtx.fill();
    mmCtx.restore();
  }

  // ---------- seasons ----------
  const SEASON_TREES = {
    spring: [0x4a8a44, 0x5a9a4e],
    summer: [0x2e5a2e, 0x3a6a38],
    autumn: [0xb06a28, 0xc08030],
    winter: [0xdde8ee, 0xcddce6]
  };
  const SEASON_MEADOW = { autumn: { c: 0xc09a48, amt: 0.55 }, winter: { c: 0x9a9484, amt: 0.85 } };
  let season = 'summer';
  const SEASON_ORDER = ['spring', 'summer', 'autumn', 'winter'];
  const SEASON_LINES = {
    spring: 'The valley turns — spring. Green comes up along the river like a held breath let go.',
    summer: 'The valley turns — summer. Long light, long grass, and the spring pond waiting for night.',
    autumn: 'The valley turns — autumn. The trees hand over everything they spent the year on.',
    winter: 'The valley turns — winter. First snow comes in on the wind, quiet as a landing.'
  };
  // the valley turns on its own every four days on the road; a manual change
  // re-anchors the cycle so the player's choice isn't overwritten at once
  let seasonAnchorDay = 1;
  try { seasonAnchorDay = Math.max(1, parseInt(localStorage.getItem('longRideHome.seasonAnchor'), 10) || 1); } catch (e) {}
  let seasonSnowMix = 0;      // eases toward 1 in winter; feeds the existing snow pipeline
  // the year's first snow, once per profile: the valley's quietest moment
  // deserves a word, and a second one would be a season toggle's echo
  let firstSnowSeen = false;
  try { firstSnowSeen = localStorage.getItem('longRideHome.firstSnow') === '1'; } catch (e) {}
  let snowMixPrev = 0;
  let meadowAmt = 0;          // 0 = base flower palette, eases toward the season tint
  let lastMeadowAmt = -1;
  const _seasonCol = new THREE.Color();
  function setSeason(s, silent, line) {
    if (!SEASON_TREES[s]) return;
    const prev = season;
    season = s;
    try { localStorage.setItem('longRideHome.season', s); } catch (e) {}
    const sel = $('set-season');
    if (sel && sel.value !== s) sel.value = s;
    petals.seasonAllow = s === 'spring';
    leafFall.seasonAllow = s === 'autumn';
    if (!silent && prev !== s) {
      showToast(line || ('The season turns to ' + s + '.'), 3500, true);
      if (s === 'winter') unlockAch('winterfall');
    }
  }
  try { const sv = localStorage.getItem('longRideHome.season'); if (sv && SEASON_TREES[sv]) season = sv; } catch (e) {}
  setSeason(season, true);

  // ---------- snowmen: rolled up out of deep winter snow, melted by the thaw ----------
  const snowmen = [];
  function stackCairn(i) {
    const c = cairns[i];
    const was = c.count;
    const n = c.addStone();
    if (n === was) return;               // already three stones — the cairn stands
    audio.chime();
    particles.burst(new THREE.Vector3(c.x, c.group.position.y + 0.4, c.z), new THREE.Color(0xb8b0a4), 8, 1.4, 0.8, 1);
    if (n === 1) showToast('You set a stone on the cairn. It holds.');
    else if (n === 2) showToast('A second stone. The wind leans on it, and it holds.');
    else { unlockAch('cairn'); showToast('Three stones — a small monument for the road.', 4600); }
  }

  function flyKite() {
    const on = kite.toggle();
    audio.chime();
    if (on) {
      unlockAch('kite');
      showToast(kiteToasted ? 'The kite climbs again on the west wind.' : 'The kite catches the west wind over the south fields — gallop and it climbs, walk and it dips.', 4200);
      kiteToasted = true;
    } else {
      showToast('You fold the kite and slip it into the saddlebag.');
    }
  }

  function soakPot() {
    steamingPot.burst();
    audio.chime();
    particles.burst(new THREE.Vector3(steamingPot.x, steamingPot.y + 0.8, steamingPot.z), new THREE.Color(0xdfeee8), 16, 1.6, 1.6, 0.4);
    unlockAch('steamingpot');
    if (steamingPot.soaks === 1) showToast('You slide into the warm edge of the Steaming Pot. Steam climbs out of the water and melts the cold out of your bones.');
    else showToast('The water is still warm. You sit a while and watch the steam braid itself against the sky.');
  }

  function buildSnowman() {
    if (season !== 'winter' || snowmen.length >= 12) return;
    const pl = active();
    const sx = pl.pos.x + Math.sin(pl.heading) * 2.6;
    const sz = pl.pos.z + Math.cos(pl.heading) * 2.6;
    const gy = terrainHeight(sx, sz);
    const g = new THREE.Group();
    const snowMat = new THREE.MeshLambertMaterial({ color: 0xeef4f8 });
    const b1 = new THREE.Mesh(new THREE.SphereGeometry(0.85, 12, 10), snowMat);
    b1.position.y = 0.7; b1.scale.y = 0.9;
    const b2 = new THREE.Mesh(new THREE.SphereGeometry(0.58, 12, 10), snowMat);
    b2.position.y = 1.62;
    const b3 = new THREE.Mesh(new THREE.SphereGeometry(0.4, 12, 10), snowMat);
    b3.position.y = 2.35;
    const nose = new THREE.Mesh(new THREE.ConeGeometry(0.07, 0.34, 8), new THREE.MeshLambertMaterial({ color: 0xe07820 }));
    nose.rotation.x = Math.PI / 2; nose.position.set(0, 2.35, 0.42);
    const eyeMat = new THREE.MeshLambertMaterial({ color: 0x1a1410 });
    const e1 = new THREE.Mesh(new THREE.SphereGeometry(0.045, 6, 5), eyeMat);
    e1.position.set(-0.13, 2.48, 0.34);
    const e2 = e1.clone(); e2.position.x = 0.13;
    const armMat = new THREE.MeshLambertMaterial({ color: 0x5a4230 });
    const a1 = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.045, 0.9, 5), armMat);
    a1.rotation.z = Math.PI / 2.4; a1.position.set(-0.75, 1.7, 0);
    const a2 = a1.clone(); a2.rotation.z = -Math.PI / 2.4; a2.position.x = 0.75;
    const scarf = new THREE.Mesh(new THREE.TorusGeometry(0.42, 0.09, 6, 14), new THREE.MeshLambertMaterial({ color: 0xa84a42 }));
    scarf.rotation.x = Math.PI / 2; scarf.position.y = 2.0;
    g.add(b1, b2, b3, nose, e1, e2, a1, a2, scarf);
    g.position.set(sx, gy, sz);
    g.rotation.y = pl.heading + Math.PI;
    scene.add(g);
    snowmen.push(g);
    particles.burst(new THREE.Vector3(sx, gy + 1.2, sz), new THREE.Color(0xffffff), 14, 2.2, 0.8, 1.0);
    audio.chime();
    unlockAch('snowman');
    showToast('A snowman keeps you company. (' + snowmen.length + ')');
  }

  // ---------- stargaze: constellations over the valley ----------
  const CONSTELLATIONS = [
    { name: 'The Rider', az: 175, el: 50, line: 'A leaning figure in a riding posture — someone up there rides exactly the way you ride.', pts: [[-6, -4], [-2, 0], [2, 3], [6, 1], [8, -3], [2, -2]], edges: [[0, 1], [1, 2], [2, 3], [3, 4], [2, 5]] },
    { name: 'Bramble', az: 250, el: 42, line: 'A low head, a deep chest, and a tail that never quite stops moving.', pts: [[-5, 2], [-1, 0], [3, 1], [6, 4], [7, 0], [4, -2]], edges: [[0, 1], [1, 2], [2, 3], [3, 4], [4, 5], [5, 2]] },
    { name: 'The Lantern', az: 95, el: 55, line: 'A small square of light hung in the east — for the ones who rode ahead and left a light on.', pts: [[0, 4], [-2, 1], [2, 1], [0, -3]], edges: [[0, 1], [1, 2], [2, 3], [3, 0]] },
    { name: 'The River Serpent', az: 20, el: 38, line: 'A zigzag that follows the water’s own line; the river changed course, the sky did not.', pts: [[-8, 0], [-4, 2], [0, 0], [4, 2], [8, 0], [10, -2]], edges: [[0, 1], [1, 2], [2, 3], [3, 4], [4, 5]] },
    { name: 'The Old Bear', az: 310, el: 46, line: 'The oldest shape in the sky, circling the pole, older than any road.', pts: [[-4, 0], [0, 1], [4, 0], [3, -3], [-2, -3], [-6, -1], [0, 4]], edges: [[0, 1], [1, 2], [2, 3], [3, 4], [4, 5], [5, 0], [1, 6]] },
    // four more fill the empty arcs of the dome: heron east-south-east, well
    // south-east, road north-west, ferry west — the naming and journal loops
    // below are generic over this array, so they pick the new ones up untouched
    { name: 'The Heron', az: 55, el: 44, line: 'It stands in the shallow of the sky with one leg raised, and has stood there longer than the river has had its name.', pts: [[-7, -5], [-4, -2], [-1, 0], [0, 3], [1, 6], [-1, 8], [2, 9]], edges: [[0, 1], [1, 2], [2, 3], [3, 4], [4, 5], [5, 6]] },
    { name: 'The Well', az: 135, el: 40, line: 'A square of four stars and a post between them — everyone who ever leaned over it dropped something on purpose.', pts: [[-3, 0], [3, 0], [3, 4], [-3, 4], [0, 4], [0, 8]], edges: [[0, 1], [1, 2], [2, 3], [3, 0], [4, 5]] },
    { name: 'The Road North', az: 210, el: 36, line: 'Six stars in a line that does not wander — the old riders steered by it, and never asked why it pointed where the road did.', pts: [[-9, -4], [-5, -2], [-1, -1], [3, 0], [7, 2], [10, 4]], edges: [[0, 1], [1, 2], [2, 3], [3, 4], [4, 5]] },
    { name: 'The Ferry', az: 285, el: 44, line: 'A hull and a mast, crossing slowly. It carries nothing anyone can see, and it has never once been late.', pts: [[-5, 0], [5, 0], [3, -2], [-3, -2], [0, 1], [0, 5]], edges: [[0, 1], [1, 2], [2, 3], [3, 0], [4, 5]] }
  ];
  let stargaze = false;
  let sgSpin = 0;           // timelapse wheel speed added while stargazing
  let sgMix = 0;
  let sgPitch = 0;
  const _sgFwd = new THREE.Vector3();
  const _sgRot = new THREE.Vector3();
  const _sgUp = new THREE.Vector3(0, 1, 0);
  let iceAcc = 0, kickAcc = 0;
  let iceSkated = false;
  try { iceSkated = localStorage.getItem('longRideHome.icedSkate') === '1'; } catch (e) {}
  let sgHinted = false;
  try { sgHinted = localStorage.getItem('longRideHome.stargazeHint') === '1'; } catch (e) {}
  const sgGroup = new THREE.Group();
  sgGroup.visible = false;
  sgGroup.userData.labels = [];
  scene.add(sgGroup);
  {
    const R = 420;
    const dir = (azDeg, elDeg) => {
      const az = azDeg * Math.PI / 180, el = elDeg * Math.PI / 180;
      return new THREE.Vector3(Math.sin(az) * Math.cos(el), Math.sin(el), Math.cos(az) * Math.cos(el));
    };
    const starPos = [];
    for (const c of CONSTELLATIONS) {
      const pts = c.pts.map(p => dir(c.az + p[0], c.el + p[1]).multiplyScalar(R));
      for (const p of pts) starPos.push(p.x, p.y, p.z);
      const lp = [];
      for (const e of c.edges) lp.push(pts[e[0]].x, pts[e[0]].y, pts[e[0]].z, pts[e[1]].x, pts[e[1]].y, pts[e[1]].z);
      const lg = new THREE.BufferGeometry();
      lg.setAttribute('position', new THREE.Float32BufferAttribute(lp, 3));
      sgGroup.add(new THREE.LineSegments(lg, new THREE.LineBasicMaterial({ color: 0x9fc8ef, transparent: true, opacity: 0, depthWrite: false, fog: false })));
      const cen = new THREE.Vector3();
      for (const p of pts) cen.add(p);
      cen.multiplyScalar(1 / pts.length).normalize();
      c.dirVec = cen.clone();
      c.named = false;
      c.dwell = 0;
      cen.multiplyScalar(R * 0.96);
      const cv = document.createElement('canvas');
      cv.width = 256; cv.height = 64;
      const cx2 = cv.getContext('2d');
      const ltex = new THREE.CanvasTexture(cv);
      // blank until the rider earns the name by holding the gaze
      c.paint = (text) => {
        cx2.clearRect(0, 0, 256, 64);
        if (text) {
          cx2.font = '28px Georgia, serif';
          cx2.textAlign = 'center';
          cx2.fillStyle = 'rgba(214, 232, 250, 0.95)';
          cx2.fillText(text, 128, 40);
        }
        ltex.needsUpdate = true;
      };
      c.paint('');
      const sm = new THREE.SpriteMaterial({ map: ltex, transparent: true, opacity: 0, depthWrite: false, fog: false });
      const spr = new THREE.Sprite(sm);
      spr.position.copy(cen);
      spr.scale.set(46, 11.5, 1);
      sgGroup.add(spr);
      sgGroup.userData.labels.push(sm);
    }
    const sgeo = new THREE.BufferGeometry();
    sgeo.setAttribute('position', new THREE.Float32BufferAttribute(starPos, 3));
    const smat = new THREE.PointsMaterial({ color: 0xeaf4ff, size: 2.4, transparent: true, opacity: 0, sizeAttenuation: false, depthWrite: false, fog: false });
    sgGroup.add(new THREE.Points(sgeo, smat));
    sgGroup.userData.starMat = smat;
    // the named sky persists: yesterday's stars are still named tonight
    const savedStars = new Set();
    try { for (const n of JSON.parse(localStorage.getItem('longRideHome.stars') || '[]')) savedStars.add(n); } catch (e) {}
    for (const c of CONSTELLATIONS) if (savedStars.has(c.name)) { c.named = true; c.paint(c.name); }
  }
  function toggleStargaze() {
    if (state.mode === 'title') return;
    stargaze = !stargaze;
    if (stargaze) {
      audio.chime();
      if (nightFactor > 0.45) unlockAch('stargazer');
      showToast('You raise your eyes to the sky. The night begins to wheel — hold your gaze on a pattern to name it. (K to lower)');
    }
  }

  // ---------- settings that outlive a reload ----------
  // volume and minimap are preferences; time of day and weather are the scene's
  // current state and deliberately reset on a fresh visit
  const PREF_KEY = 'longRideHome.prefs.v1';
  const prefs = { vol: 0.5, minimap: 'on' };
  try {
    const p = JSON.parse(localStorage.getItem(PREF_KEY) || 'null');
    if (p && typeof p === 'object') {
      if (typeof p.vol === 'number' && isFinite(p.vol)) prefs.vol = Math.min(1, Math.max(0, p.vol));
      if (p.minimap === 'on' || p.minimap === 'off') prefs.minimap = p.minimap;
    }
  } catch (e) {}
  function savePrefs() { try { localStorage.setItem(PREF_KEY, JSON.stringify(prefs)); } catch (e) {} }
  $('set-vol').value = String(prefs.vol);
  $('set-minimap').value = prefs.minimap;
  audio.setVolume(prefs.vol);   // remembered before the audio context exists

  // ---------- settings panel ----------
  const settingsEl = $('settings');
  $('settings-btn').addEventListener('click', () => {
    settingsEl.classList.toggle('hidden');
    if (!settingsEl.classList.contains('hidden') && !audio.ctx) audio.init();
  });
  $('set-close').addEventListener('click', () => settingsEl.classList.add('hidden'));
  $('set-time').addEventListener('change', e => {
    if (e.target.value === 'auto') { dayNight.auto = true; }
    else { dayNight.auto = false; dayNight.setTime(parseFloat(e.target.value)); }
  });
  $('set-weather').addEventListener('change', e => {
    if (e.target.value === 'fog') {
      // fog is an event, not a weather type — the calm supersedes any standing
      // rain, snow or blizzard, so clear them first or the roll-in skips silently
      if (weather.type !== 'none') weather.setType('none');
      if (blizzard.active > 0) {
        blizzard.active = 0;
        weather.setType('none');
      }
      fogbank.wait = 0.01;
      e.target.value = 'none';
    } else weather.setType(e.target.value);
  });
  $('set-season').addEventListener('change', e => {
    setSeason(e.target.value);
    seasonAnchorDay = rideDays;
    try { localStorage.setItem('longRideHome.seasonAnchor', String(seasonAnchorDay)); } catch (err) {}
  });
  $('set-vol').addEventListener('input', e => { if (!audio.ctx) audio.init(); audio.setVolume(parseFloat(e.target.value)); prefs.vol = parseFloat(e.target.value); savePrefs(); });
  $('set-minimap').addEventListener('change', e => { prefs.minimap = e.target.value; savePrefs(); });

  // ---------- stamina bar: only while riding, never on the title screen or in photo mode ----------
  const staminaWrap = $('stamina-wrap');
  function refreshStaminaVis() {
    const show = state.mode !== 'title' && !photoMode;
    staminaWrap.classList.toggle('hidden', !show);
  }
  refreshStaminaVis();   // start hidden behind the title screen

  // ---------- title screen ----------
  $('btn-new').addEventListener('click', () => {
    audio.init();
    state.mode = 'story';
    titleEl.classList.add('hidden');
    hud.classList.remove('hidden');
    refreshStaminaVis();
    startChapter(0);
  });
  $('btn-continue').addEventListener('click', () => {
    audio.init();
    const s = loadSave();
    titleEl.classList.add('hidden');
    hud.classList.remove('hidden');
    // a freeroam save must come back as freeroam — resuming it into the story
    // replayed the chapter intro over a world the player had already shaped
    if (s && s.mode === 'freeroam') {
      state.mode = 'freeroam';
      $('freeroam').classList.remove('hidden');
      rider.pos.x = s.pos[0]; rider.pos.z = s.pos[1];
      rider.heading = s.heading || 0;
      rider.pos.y = terrainHeight(rider.pos.x, rider.pos.z);
      camTarget.copy(rider.pos);
      if (s.beaconLit) lightBeacon();
      setObj('', '');
      // after mode is set: the bar hides itself on the title screen
      refreshStaminaVis();
      return;
    }
    state.mode = 'story';
    refreshStaminaVis();
    if (s) {
      rider.pos.x = s.pos[0]; rider.pos.z = s.pos[1];
      rider.heading = s.heading || 0;
      rider.pos.y = terrainHeight(rider.pos.x, rider.pos.z);
      camTarget.copy(rider.pos);
      if (s.beaconLit) lightBeacon();
      startChapter(Math.min(s.chapter, STORY.chapters.length - 1));
    } else {
      startChapter(0);
    }
  });
  $('btn-freeroam').addEventListener('click', () => {
    audio.init();
    state.mode = 'freeroam';
    titleEl.classList.add('hidden');
    hud.classList.remove('hidden');
    $('freeroam').classList.remove('hidden');
    refreshStaminaVis();
    setObj('', '');
  });
  const contSave = loadSave();
  if (contSave) {
    $('btn-continue').classList.remove('hidden');
    // the title should remember what the save remembers: which chapter, how
    // far, how many days — a bare "Continue" makes a player guess
    const chTitle = contSave.mode === 'freeroam'
      ? 'Free roam'
      : ((STORY.chapters[Math.min(contSave.chapter, STORY.chapters.length - 1)] || {}).title || 'The ride');
    const note = $('continue-note');
    note.textContent = chTitle + ' · ' + fmtDist(stats.distance) + ' · ' + rideDays + (rideDays === 1 ? ' day' : ' days') + ' on the road';
    note.classList.remove('hidden');
  }

  // ---------- ambient life ----------
  let prevDayTime = null;
  let herdAch = false;
  let fallsAch = false;
  let jumpAch = false;

  // ---------- vistas: stop on a ridge that sees the whole valley and the
  // camera pulls back cinematic while a card names the view ----------
  const VISTAS = [
    { name: 'Windward Cliffs', x: -40, z: -310, r: 12, ach: 'vistaCliffs' },
    { name: 'The Western Ridge', x: -120, z: 200, r: 12, ach: 'vistaRidge' },
    { name: 'Gate Ridge', x: -70, z: 250, r: 12, ach: 'vistaGate' },
    { name: 'Steam Overlook', x: -112, z: -146, r: 10, ach: 'vistaPot' },
    { name: 'The Kite Ridge', x: 100, z: 196, r: 10, ach: 'vistaKite' },
    { name: 'Falls Overlook', x: 26, z: 38, r: 10, ach: 'vistaFalls' }
  ];
  const vistaDone = {};
  const CINE_MODE = CAM_MODES.indexOf('cinematic');
  let vistaActive = null;
  let vistaDwell = 0;
  let vistaPrevMode = null;
  function updateVistas(dt) {
    if (state.mode === 'title') return;
    const pl = active();
    let inV = null;
    for (const v of VISTAS) {
      if (pl.distanceTo(v.x, v.z) < v.r && Math.abs(pl.speed) < 0.8) { inV = v; break; }
    }
    if (inV) {
      if (vistaActive !== inV) { vistaActive = inV; vistaDwell = 0; }
      vistaDwell += dt;
      if (vistaDwell > 0.8 && camMode !== CINE_MODE && !photoMode) {
        vistaPrevMode = camMode;
        camMode = CINE_MODE;
      }
      if (!vistaDone[inV.name] && vistaDwell > 1.2) {
        vistaDone[inV.name] = true;
        unlockAch(inV.ach);
        showChapterCard('VISTA', inV.name);
      }
    } else if (vistaActive) {
      vistaActive = null;
      if (camMode === CINE_MODE && vistaPrevMode !== null) { camMode = vistaPrevMode; vistaPrevMode = null; }
    }
  }
  let bellRungDawn = false;
  let bellRungDusk = false;
  function updateAmbient(dt) {
    state.ambientTimer -= dt;
    if (state.ambientTimer <= 0) {
      state.ambientTimer = 35 + Math.random() * 40;
      if (dialogueEl.classList.contains('hidden') && Math.abs(active().speed) > 8) {
        // sometimes the road has other things on it: encounters replace ambient lines
        if (!trySpawnEncounter()) {
          showToast(AMBIENT_LINES[Math.floor(Math.random() * AMBIENT_LINES.length)], 4000);
        }
      }
    }
    // sky clouds keep their own light — lambert alone goes muddy olive
    // under dim dawn light against a pink sky
    {
      const ct = dayNight.time;
      const cd = Math.max(0, 1 - Math.abs(ct - 0.25) / 0.13);
      const ck = Math.max(0, 1 - Math.abs(ct - 0.75) / 0.13);
      skyCloudMat.color.setHex(0xffffff).lerp(_cloudPink, cd * 0.55).lerp(_cloudPink, ck * 0.4);
      if (ct < 0.14 || ct > 0.86) skyCloudMat.color.lerp(_cloudNight, 0.75);
      skyCloudMat.emissive.copy(skyCloudMat.color).multiplyScalar(0.5);
    }
    // clouds drift
    for (const c of clouds.children) {
      c.position.x += c.userData.speed * dt;
      if (c.position.x > WORLD.HALF + 80) c.position.x = -WORLD.HALF - 80;
    }
    // collectible bob
    const t = performance.now() * 0.002;
    for (const c of collectibles) {
      if (!c.taken) {
        c.mesh.position.y = c.baseY + Math.sin(t + c.baseY) * 0.35;
        c.mesh.rotation.y += dt * 1.5;
      }
    }
    // beacon beam rotation
    if (state.beaconLit) lighthouse.beam.rotation.y += dt * 0.6;
    // spring shimmer
    water.springMat.emissiveIntensity = 0.6 + Math.sin(t * 2) * 0.3;
    // the river takes the sky's color: rose at dawn, ember at dusk, deep blue at night,
    // slate under storm — eased so a changing sky bleeds into the water, never snaps
    const dawnF = Math.max(0, 1 - Math.abs(dayNight.time - 0.27) / 0.09);
    const duskF = Math.max(0, 1 - Math.abs(dayNight.time - 0.77) / 0.09);
    waterTint.copy(C_WATER_DAY);
    if (dawnF > 0) waterTint.lerp(C_WATER_DAWN, dawnF);
    if (duskF > 0) waterTint.lerp(C_WATER_DUSK, duskF);
    waterTint.lerp(C_WATER_NIGHT, nightFactor * 0.85);
    if (weather.type === 'rain' || weather.type === 'snow') waterTint.lerp(C_WATER_STORM, weather.intensity * 0.6);
    // deep winter: the river glazes over
    if (seasonSnowMix > 0.25) waterTint.lerp(C_WATER_ICE, Math.min(1, (seasonSnowMix - 0.25) / 0.75) * 0.85);
    // the night river mirrors the aurora: a faint green sheen over the night tint
    const aurVis = Math.max(0, nightFactor - 0.45) * 1.8;
    if (aurVis > 0) waterTint.lerp(C_AUR_WATER, Math.min(0.32, aurVis * 0.28));
    water.waterMat.color.lerp(waterTint, Math.min(1, dt * 0.8));

    // lore note pickup + bob
    for (const n of noteMeshes) {
      if (n.taken) continue;
      n.mesh.position.y = n.baseY + Math.sin(t * 1.5 + n.baseY) * 0.25;
      n.mesh.rotation.y += dt * 0.8;
      if (active().distanceTo(n.def.x, n.def.z) < 4) {
        n.taken = true;
        scene.remove(n.mesh);
        notesFound.add(n.def.id);
        if (notesFound.size >= LORE_NOTES.length) unlockAch('scholar');
        try { localStorage.setItem('longRideHome.notes', JSON.stringify([...notesFound])); } catch (e) {}
        particles.burst(n.mesh.position, new THREE.Color(0xf5d998), 20, 3, 1, 1);
        audio.chime();
        showDialogue([n.text], n.def.title + '  (' + notesFound.size + '/' + LORE_NOTES.length + ')');
        renderJournal();
      }
    }

    // side quest step tracking (goto marker)
    if (sq.active && sq.step === 0 && rider.distanceTo(-172, 56) < SIDEQUEST.steps[0].radius) {
      // handled by talking to Mara; nudge player if they ride past without stopping
    }

    // shooting stars: count them for the starwish achievement
    const wasActive = shootingStars.active;
    if (wasActive && !shootingStars._counted) {
      shootingStars._counted = true;
      starsSeen++;
      showToast('✦ A shooting star crosses the sky. (' + starsSeen + '/3)', 2500);
      if (starsSeen >= 3) unlockAch('starwish');
    }
    if (!shootingStars.active) shootingStars._counted = false;

    // deer, sheep, rabbits
    updateDeer(deerList, dt, active().pos);
    updateSheep(sheepList, dt, active().pos);
    for (const hn of heronList) updateHeron(hn, dt, active().pos);
    for (const c of farmstead.crows) updateCrow(c, dt, active().pos);
    updateRabbits(rabbitList, dt, active().pos);

    // windmill blades + fireworks + jump logs
    windmill.hub.rotation.z -= dt * 0.7;
    // the Old Stone Mill: wheel turns with the ford, windows glow after dark, chimney smokes
    mill.spin.rotation.z -= dt * 0.5;
    for (const wm of mill.windowMats) wm.opacity = nightFactor * 0.85;
    // village windows: candle-warm flicker, a touch stronger in deep winter
    const winGlow = nightFactor * (0.85 + seasonSnowMix * 0.15) * (0.92 + Math.sin(t * 1.7) * 0.06);
    for (const wm of village.windowMats) wm.opacity = winGlow;
    const mt = performance.now() * 0.001;
    for (const s of mill.smoke) {
      s.p += dt / s.dur; if (s.p >= 1) s.p -= 1;
      s.m.position.set(mill.x + 2.6 + Math.sin(mt * 0.4 + s.ph) * 0.7 + s.p * 2.2,
        mill.y + 8.4 + s.p * 7.5,
        mill.z - 2 + Math.cos(mt * 0.33 + s.ph) * 0.5);
      s.m.scale.setScalar(0.45 + s.p * 1.8);
      s.m.material.opacity = Math.sin(s.p * Math.PI) * 0.34;
    }
    for (const sp of mill.splashes) sp.m.material.opacity = Math.max(0, Math.sin(mt * sp.sp + sp.ph)) * 0.55;

    // ride stats accumulation
    if (state.mode !== 'title') {
      stats.distance += Math.abs(active().speed) * dt;
      const mile = Math.floor(stats.distance / 5000);
      if (mile > lastMile) {
        lastMile = mile;
        showToast(MILE_LINES[mile] || (mile * 5 + ' km — the road remembers every hooffall.'), 5200, true);
        if (mile >= 10) unlockAch('longroad');
      }
      stats.topSpeed = Math.max(stats.topSpeed, Math.abs(active().speed));
      stats.time += dt;
      statAcc += dt;
      if (statAcc > 5) {
        statAcc = 0;
        saveStats();
        // free roam has no chapter beats to hang a save on: keep the rider's
        // position fresh so Continue resumes where they rode to, not where
        // they entered
        if (state.mode === 'freeroam') save();
      }
    }
    updateFishing(dt);
    updateHs(dt);
    tailFireflies.update(dt, nightFactor, active().pos, active().heading, active().speed);
    updateDrawbridge(drawbridge, dt, active().pos);

    // lighthouse beam sweeps the land at night once the story has lit it
    lighthouseBeam.update(dt, nightFactor, state.beaconLit);

    // village windows glow after dusk; haze thickens in rain/snow
    updateWindowLights(windowLights, dt, nightFactor);
    updateHearth(hearth, particles, dt, nightFactor);
    updateGlowHalos(glowHalos, dt, nightFactor, camera.position);
    updateDrips(drips, dt, weather.type === 'rain' ? weather.intensity : 0);
    const hazeTarget = baseHazeDensity + (weather.type === 'rain' ? weather.intensity * 0.004 : 0) + (weather.type === 'snow' ? weather.intensity * 0.005 : 0) + fogbank.mix * 0.0085;
    hazeMat.density += (hazeTarget - hazeMat.density) * Math.min(1, dt * 0.5);

    // wind chimes sway with the wind; horse breathes visible puffs in the cold
    const windStrength = 0.3 + Math.min(1, Math.abs(active().speed) / 26) * 0.4 + (weather.type === 'rain' || weather.type === 'snow' ? 0.3 : 0) + 0.12 * (0.5 + 0.5 * Math.sin(t * 0.1));
    // wind through the canopy: every treetop leans on its own rhythm
    const swayW = 0.35 + windStrength * 0.9;
    for (const tr of trees.swayList) {
      tr.m.rotation.z = Math.sin(t * tr.sp + tr.ph) * tr.amp * swayW;
      tr.m.rotation.x = Math.cos(t * tr.sp * 0.8 + tr.ph * 1.7) * tr.amp * 0.7 * swayW;
    }
    // hearth smoke: the village breathes at dawn, dusk and dark — not at noon
    const smokeIntensity = Math.max(
      nightFactor,
      Math.max(0, 1 - Math.abs(dayNight.time - 0.3) / 0.1),
      Math.max(0, 1 - Math.abs(dayNight.time - 0.76) / 0.09) * 0.85
    );
    chimneySmoke.update(dt, smokeIntensity, windStrength);
    updateWindChimes(windChimes, dt, windStrength);
    leafFall.update(dt, active().pos, windStrength, t);
    reeds.update(dt, windStrength);
    // fresh snow falls into prints; a settled winter pack takes prints too —
    // a cold clear morning should still show where the ride has been
    snowTracks.update(dt, rider.pos, rider.heading, rider.speed,
      Math.max(weather.type === 'snow' ? weather.intensity : 0, seasonSnowMix));
    // winter settles on the things you pause on: bench seats, signpost caps,
    // and — while you sit in it — your own hat and shoulders
    const snowCover = Math.max(seasonSnowMix, weather.type === 'snow' ? weather.intensity : 0);
    snowCoverNow = snowCover;
    for (const b of benches) {
      if (!b.snowMesh) continue;
      b.snowMesh.material.opacity += ((snowCover > 0.35 ? 0.95 : 0) - b.snowMesh.material.opacity) * Math.min(1, dt * 2);
    }
    for (const sm of signSnowMats) {
      sm.opacity += ((snowCover > 0.35 ? 0.9 : 0) - sm.opacity) * Math.min(1, dt * 2);
    }
    if (sit.active && snowCover > 0.35) sitSnowT += dt; else sitSnowT = Math.max(0, sitSnowT - dt * 2);
    sitter.userData.snowMat.opacity = Math.min(0.9, sitSnowT / 8) * (snowCover > 0.35 ? 1 : 0);
    const cold = weather.type === 'snow' ? weather.intensity : 0;
    breathAcc += dt;
    if (cold > 0.1 && breathAcc > 1.4) { breathAcc = 0; emitBreath(particles, active().pos, active().heading, cold); }
    // dry-season gallop kicks a low dust trail off the hooves; deep winter throws
    // white spray instead — the season always answers the hooves
    dustAcc += dt;
    if (dustAcc > 0.5 && rider.speed > 7 &&
        weather.type !== 'rain' && blizzard.active <= 0 && state.mode !== 'title') {
      dustAcc = 0;
      const dp = active().pos;
      const wintery = seasonSnowMix >= 0.3;
      particles.burst(
        new THREE.Vector3(dp.x - Math.sin(rider.heading) * 1.3, terrainHeight(dp.x, dp.z) + 0.25, dp.z - Math.cos(rider.heading) * 1.3),
        wintery ? SNOW_SPRAY : DUST_TAN, wintery ? 6 : 5, wintery ? 1.5 : 0.5, wintery ? 0.7 : 1.1, wintery ? 0.7 : 0.35);
    }

    // night crickets + evening birds hand off at dusk; stone circle glow
    const isNight = nightFactor > 0.55;
    audio.setCrickets(isNight);
    if (!isNight && lastDayLight > 0.2) {
      birdTimer -= dt;
      if (birdTimer <= 0) { birdTimer = 6 + Math.random() * 12; audio.birdCall(); }
    }
    // the altar's glow surges for a few seconds after you touch it at night
    if (stonePulseT > 0) {
      stonePulseT -= dt;
      stoneCircle.glow.intensity = 0.25 + nightFactor * 1.3 + Math.sin(t * 1.3) * 0.15 + stonePulseT * 2.2;
      stoneCircle.glow.color.setHex(0xa8c8ff);
    } else {
      stoneCircle.glow.color.setHex(0x88a8e8);
      stoneCircle.glow.intensity = 0.25 + nightFactor * 1.3 + Math.sin(t * 1.3) * 0.15;
    }

    // hoof-sparks when galloping on the rocky cliffs
    if (Math.abs(active().speed) > 18 && active().pos.y > 18 && Math.random() < dt * 20) {
      particles.emit(
        active().pos.x + (Math.random() - 0.5), active().pos.y + 0.2, active().pos.z + (Math.random() - 0.5),
        (Math.random() - 0.5) * 2, 1 + Math.random() * 2, (Math.random() - 0.5) * 2,
        new THREE.Color(0xffcc80), 0.4, 6);
    }
    fireworks.update(dt);
    let allCleared = true;
    for (const log of jumpLogs) {
      if (!log.cleared && active().distanceTo(log.x, log.z) < 5) {
        log.cleared = true;
        particles.burst(new THREE.Vector3(log.x, terrainHeight(log.x, log.z) + 1.5, log.z), SPARK_COLOR, 14, 3, 0.8, 2);
        audio.chime();
      }
      // clearing a log from the air gets the full sparkle
      if (!log.cleared && rider.onGround === false && active().distanceTo(log.x, log.z) < 4) {
        log.cleared = true;
        particles.burst(new THREE.Vector3(log.x, terrainHeight(log.x, log.z) + 1.5, log.z), SPARK_COLOR, 26, 4, 1.0, 1.6);
        audio.chime();
      }
      if (!log.cleared) allCleared = false;
    }
    if (allCleared) unlockAch('leaper');

    // butterflies + hoof tracks (dayLight computed below; use last frame's value)
    butterflies.update(dt, lastDayLight, season === 'spring' || season === 'summer', active().pos, Math.abs(active().speed));
    gossamer.update(dt, t, active().pos, Math.abs(active().speed), dayNight.sunY,
      weather.type === 'none' && storm.active <= 0 && blizzard.active <= 0,
      season === 'spring' || season === 'summer' || season === 'autumn');
    // daytime bird flocks: only in settled weather — the sky empties when storms roll in
    if (weather.type === 'none' && weather.intensity < 0.3) skyFlock.update(dt, lastDayLight);
    ripplePool.update(dt);
    updateStone(dt);
    rainRings.update(dt, active().pos, weather.type === 'rain' ? weather.intensity : 0);
    puddles.update(dt, active().pos, weather, showerCell.active && showerCell.dist < 90 ? 1 : 0);
    updatePuddleSplash(dt);
    updateWadeSplash(dt);
    updateBelt(dt);
    canopyDrips.update(dt, weather, active().pos);
    for (const d of dandelionMeshes) {
      if (d.seeds) {
        d.g.rotation.z = Math.sin(t * 1.3 + d.ph) * 0.06;
      } else {
        d.regrowT -= dt;
        if (d.regrowT <= 0) { d.seeds = true; d.head.visible = true; }
      }
    }
    // a soaked horse shakes itself dry
    if (!wolfMode && weather.type === 'rain' && weather.intensity > 0.65 && Math.random() < dt * 0.05) horseShakeT = 1.2;
    // dawn mist: the valley breathes fog at first light
    const mistFactor = mist.update(dt, dayNight.time, camera);
    if (mistFactor > 0.55 && prevMist <= 0.55 && !mist.notified) {
      mist.notified = true;
      showToast('Mist lies low in the valley — the day is just waking.', 3500);
    }
    if (mistFactor < 0.1) mist.notified = false;
    prevMist = mistFactor;
    petals.update(dt, lastDayLight, weather.type, windStrength);
    // poppies and thistles sway with the wind; the thistle's fluff lets go in autumn
    {
      const tf = performance.now() * 0.001;
      const swayW = Math.min(1.4, windStrength);
      const popOn = season === 'spring' || season === 'summer';
      const thOn = season === 'summer' || season === 'autumn';
      for (const grp of meadowFlowers) {
        const on = grp.kind === 'pop' ? popOn : thOn;
        grp.stems.visible = on;
        grp.heads.visible = on;
        if (!on) continue;
        for (let i = 0; i < grp.inst.length; i++) {
          const f = grp.inst[i];
          const g = gustAt(f.x, f.z, tf);
          const rz = Math.sin(tf * 1.6 + f.ph) * 0.10 * (0.4 + swayW * g);
          const rx = Math.cos(tf * 1.3 + f.ph) * 0.06 * (0.4 + swayW * g);
          _swayDummy.position.set(f.x, f.y + 0.25 * f.ss, f.z);
          _swayDummy.rotation.set(rx, 0, rz);
          _swayDummy.scale.set(1, f.ss, 1);
          _swayDummy.updateMatrix();
          grp.stems.setMatrixAt(i, _swayDummy.matrix);
          const L = 0.5 * f.ss + 0.06;
          _swayDummy.position.set(f.x - Math.sin(rz) * L, f.y + Math.cos(rz) * Math.cos(rx) * L, f.z + Math.sin(rx) * L);
          _swayDummy.rotation.set(rx, 0, rz);
          _swayDummy.scale.set(1, f.hs, 1);
          _swayDummy.updateMatrix();
          grp.heads.setMatrixAt(i, _swayDummy.matrix);
        }
        grp.stems.instanceMatrix.needsUpdate = true;
        grp.heads.instanceMatrix.needsUpdate = true;
      }
      if (!popSeen && popOn && Math.hypot(rider.pos.x - 70, rider.pos.z - 235) < 40) {
        popSeen = true;
        unlockAch('poppyfield');
        showToast('Poppies burn red in the long grass — the meadow keeps its own fireworks.', 4800, true);
      }
      downDrift.seasonAllow = season === 'autumn';
      downDrift.update(dt, lastDayLight, weather.type, windStrength);
      if (!downSeen && downDrift.mat.opacity > 0.4 && Math.hypot(rider.pos.x - 150, rider.pos.z - 250) < 70) {
        downSeen = true;
        unlockAch('downdrift');
        showToast('The thistle’s fluff takes the west wind — the meadow spends its summer in one breath.', 4800, true);
      }
    }
    // water glints: sparkle in daylight, strongest when the sun is low (golden hour)
    const sunLow = Math.max(0, 1 - lastDayLight / 0.7);
    const moonGlintNight = (weather.type === 'none' || weather.intensity < 0.25) ? nightFactor : 0;
    glints.update(dt, lastDayLight, sunLow * 0.8, moonGlintNight, dayNight.moon, dayNight.lunarDay);
    tracks.update(dt);
    // near-camera guard (scan pass): arriving at Grandpa's marker put the chase
    // camera inside the memorial stone; the stone and its plaque fade out as the
    // camera closes within ~4.5 m — never from a distance, so the landmark still
    // reads from the ride in. (Canopy wedges were attempted here and reverted:
    // see the 2026-12-06 guard note in POLISH_NOTES.)
    {
      const dStone = Math.hypot(camera.position.x - marker.x, camera.position.z - marker.z);
      const fade = THREE.MathUtils.clamp((dStone - 2.2) / 2.2, 0, 1);
      for (const idx of [0, 3]) {
        const mat = marker.group.children[idx].material;
        mat.transparent = true;
        mat.opacity = fade;
        marker.group.children[idx].visible = fade > 0.02;
      }
    }
    // Same guard for the Windward Cliffs prayer flags: at the bench spot a
    // pole stands exactly between camera and rider (logged 2026-12-06 scan).
    flags.fadeNear(camera.position.x, camera.position.z);
    if (!wolfMode && Math.abs(rider.speed) > 2) {
      trackAcc += dt;
      const interval = Math.abs(rider.speed) > 16 ? 0.18 : 0.34;
      if (trackAcc >= interval) {
        trackAcc = 0;
        tracks.stamp(
          rider.pos.x - Math.sin(rider.heading) * 1.2,
          rider.pos.z - Math.cos(rider.heading) * 1.2,
          rider.heading,
          weather.type === 'snow' ? 'snow' : 'dirt');
      }
    }
    // ----- hoofbeats: the ride has never been silent -----
    // cadence follows gait; the ground answers by surface (road click,
    // snow hush, meadow thud). Beats only while the horse actually travels.
    if (!wolfMode && !photoMode && Math.abs(rider.speed) > 0.5) {
      hoofAcc += dt;
      const sp = Math.abs(rider.speed);
      const interval = sp > 16 ? 0.26 : sp > 7 ? 0.42 : 0.62;
      if (hoofAcc >= interval) {
        hoofAcc = 0;
        lastGallop = sp > 16;
        lastSurf = nearRoad(rider.pos.x, rider.pos.z) ? 'road'
          : (weather.type === 'snow' || season === 'winter') ? 'snow' : 'grass';
        hoofBeats++;
        audio.hoof(lastGallop, lastSurf);
      }
    }
    // ----- ford splash: hooves and paws through the shallow river -----
    if (active().pos.y < WORLD.WATER_LEVEL + 0.5 && Math.abs(active().speed) > 3) {
      splashAcc += dt * Math.min(12, Math.abs(active().speed));
      if (splashAcc >= 1) {
        splashAcc = 0;
        const p = active().pos;
        particles.emit(
          p.x + (Math.random() - 0.5) * 1.4, p.y + 0.15, p.z + (Math.random() - 0.5) * 1.4,
          (Math.random() - 0.5) * 2.4, 1.6 + Math.random() * 2.2, (Math.random() - 0.5) * 2.4,
          new THREE.Color(0xbfe8ff), 0.5, 6);
        if (Math.random() < 0.3) audio.splash(Math.min(1, Math.abs(active().speed) / 14));
      }
    }

    // ----- B-key head shake: Bramble flicks her ears and shakes her mane -----
    if (horseShakeT > 0) {
      horseShakeT -= dt;
      const s = Math.max(0, horseShakeT / 1.2);
      horse.neckPivot.rotation.y = Math.sin(performance.now() * 0.03) * 0.35 * s;
      if (horseShakeT <= 0) horse.neckPivot.rotation.y = 0;
    }
    // mane and tail ride the wind and the gallop — they were built to move
    if (!wolfMode) {
      const spN = Math.min(1, Math.abs(rider.speed) / 22);
      horse.tailPivot.rotation.x = 0.15 + spN * 1.05 + Math.sin(t * 2.2) * 0.06 * (0.4 + spN);
      horse.tailPivot.rotation.z = Math.sin(t * 1.7 + 1) * 0.07 * (0.4 + spN);
      horse.manePivot.rotation.x = Math.sin(t * 7.3) * 0.1 * (0.3 + spN) + windStrength * 0.04;
      horse.manePivot.rotation.z = Math.sin(t * 5.1 + 2) * 0.06 * (0.3 + spN);
    }

    // ----- riding achievements -----
    if (Math.hypot(active().pos.x, active().pos.z - 300) > 45) unlockAch('first_ride');
    const gallopping = Math.abs(active().speed) > 20;
    if (gallopping) {
      unlockAch('gallop');
      if (weather.type === 'rain') unlockAch('stormrider');
      if (nightFactor > 0.6) unlockAch('night_rider');
      // full moon: lunarDay near 0 means the lit face is toward us (cos(0)=1 = full)
      const squeeze = Math.cos(dayNight.lunarDay * Math.PI * 2);
      if (nightFactor > 0.7 && squeeze > 0.93) unlockAch('fullmoon');
    }
    // winter trail: ride a good long way while it snows
    if (weather.type === 'snow' && weather.intensity > 0.5 && Math.abs(active().speed) > 2) {
      snowTrailDist += Math.abs(active().speed) * dt;
      if (snowTrailDist > 120) unlockAch('wintertrail');
    }

    // ---- FX systems ----
    const dn = dayNight.update(dt);
    if (dayNight.eclipseState === 1 && !dayNight.bloodToasted) {
      dayNight.bloodToasted = true;
      unlockAch('bloodmoon');
      showToast('The moon darkens from within — a blood moon. The valley turns the colour of embers.', 5200, true);
    }
    if (dayNight.eclipseState === 0) dayNight.bloodToasted = false;
    nightFactor = dn.nightFactor;
    lastDayLight = dn.dayLight;

    // the village bell rings itself at first light and last — nobody rings it
    // first frame only seeds the clock: a stale prevDayTime would read as a
    // false dawn crossing and ring the bell at spawn
    if (prevDayTime === null) { prevDayTime = dayNight.time; return; }
    const pt = prevDayTime;
    if (dayNight.time < pt) { bellRungDawn = false; bellRungDusk = false; }
    if (pt < 0.252 && dayNight.time >= 0.252) {
      bellRungDawn = true;
      bellTower.ringT = 2.5;
      if (active().distanceTo(bellTower.x, bellTower.z) < 220) {
        audio.bell();
        if (!achUnlocked.has('bellring')) {
          unlockAch('bellring');
          showToast('The village bell rings itself at first light. Nobody rings it — it has kept the hours longer than anyone remembers.', 4500);
        }
      }
    } else if (pt < 0.748 && dayNight.time >= 0.748) {
      bellRungDusk = true;
      bellTower.ringT = 2.5;
      if (active().distanceTo(bellTower.x, bellTower.z) < 220) audio.bell();
    }
    prevDayTime = dayNight.time;
    cloudShadows.update(dt, dn.dayLight, weather.type === 'rain' ? weather.intensity : 0);
    shafts.update(dt, dayNight.time, dn.dayLight, weather.type, active().pos);
    if (shafts.level > 0.45 && !achUnlocked.has('shaftwood')) {
      const dxs = active().pos.x + 180, dzs = active().pos.z - 60;
      if (dxs * dxs + dzs * dzs < 6400) {
        unlockAch('shaftwood');
        showToast('Light falls through the Wolfwood in solid bars, and the wood lets you see. You ride through one — it is warm.', 4500);
      }
    }
    moonPath.update(dt, dn.nightFactor, dn.moonPhase, active().pos);
    // when the aurora runs, the river takes the sky's own colour
    if (auroraGlow.level > 0.45 && dn.nightFactor > 0.4) {
      const k = Math.min(1, (auroraGlow.level - 0.45) * 2.2) * 0.65;
      moonPath.mat.color.setHex(0xbfd9ff).lerp(_auroraTint, k);
      moonPath.coreMat.color.setHex(0x9fc4ff).lerp(_auroraTint, k);
    }
    if (moonPath.level > 0.45 && !achUnlocked.has('moonriver')) {
      const dxm = active().pos.x - riverCenterX(active().pos.z);
      if (Math.abs(dxm) < 25) {
        unlockAch('moonriver');
        showToast('The full moon lays a silver road on the river and the water carries it downstream. You ride beside it, unhurried.', 4500);
      }
    }
    auroraGlow.update(dt, aurora.level || 0, t);
    if (auroraGlow.level > 0.12 && !achUnlocked.has('aurorariver')) {
      const dxa = active().pos.x - riverCenterX(active().pos.z);
      if (Math.abs(dxa) < 25) {
        unlockAch('aurorariver');
        showToast('The aurora leans down to look at itself in the river, and the water carries the green light slowly south.', 4500);
      }
    }
    morningStar.update(dt, dayNight.time, weather, camera);
    if (morningStar.level > 0.4 && !achUnlocked.has('eveningstar')) {
      unlockAch('eveningstar');
      showToast('One star keeps its own hours: the morning star, low and steady, going ahead of the sun the whole day long.', 4500);
    }
    rooster.update(dt, dayNight.time, () => {
      if (active().distanceTo(rooster.x, rooster.z) < 90) audio.roosterCrow();
    });
    washline.update(dt, windStrength, t);
    kingfisher.update(dt, active(), t);
    // day time, not the animation clock t beside it
    wagon.update(dt, dayNight.time);
    dawnWagon.update(dt, dayNight.time);
    watchEyes.update(dt, nightFactor, active().pos);
    // the first time a watched pair shies away marks the rider
    for (const e of watchEyes.spots) {
      if (e.on) e.wasOn = true;
      if (!e.on && e.wasOn && e.gone && !eyesSeen) {
        eyesSeen = true;
        unlockAch('watched');
        showToast('Something at the wolfwood edge watched a moment longer than the trees should — then the dark kept it.', 5600, true);
      }
      if (!e.gone) e.wasOn = e.on;
    }
    herd.update(dt, active().pos, active().speed, audio, t);
    if (herd.seen && !herdAch) {
      herdAch = true;
      unlockAch('wildherd');
      showToast('Six heads lift, chew, and lower again. The meadow keeps them.', 4500);
    }
    waterfall.update(dt, t);
    updateVistas(dt);
    const wfD = Math.hypot(active().pos.x - waterfall.baseX, active().pos.z - waterfall.z);
    audio.waterfallBed(dt, wfD);
    if (!fallsAch && wfD < 14) {
      fallsAch = true;
      unlockAch('waterfall');
      showToast('The falls sing one long note — spray on your face, sun in it.', 5000);
    }
    if (kingfisher.state === 'carry' && !achUnlocked.has('kingfisher') && active().distanceTo(kingfisher.perch.x, kingfisher.perch.z) < 60) {
      unlockAch('kingfisher');
      showToast('A blue flash leaves the bank, takes the water, and comes up with a fish — the river keeping one bright secret.', 4500);
    }
    if (windStrength > 0.65 && !achUnlocked.has('washday')) {
      const dwx = active().distanceTo(washline.x, washline.z);
      if (dwx < 14) {
        unlockAch('washday');
        showToast('Three shirts and a sheet snap hard to the east — the village washing line doing its loud, daily work.', 4500);
      }
    }
    if (rooster.crowT > 0 && !achUnlocked.has('firstcrow') && active().distanceTo(rooster.x, rooster.z) < 60) {
      unlockAch('firstcrow');
      showToast('The rooster throws its head back and calls the farm awake. Everything in the yard pretends it was already up.', 4500);
    }
    well.update(dt);
    if (well.justDone) {
      well.justDone = false;
      unlockAch('wellwater');
      showToast('The bucket comes up dripping and cold. The well is deeper than the river and answers with the same water.', 4500);
    }
    glow.update(dt, active().pos, dn.nightFactor);
    if (glow.stirred && !achUnlocked.has('bluefire')) {
      unlockAch('bluefire');
      showToast('Blue fire wakes under the hooves and trails a minute behind in the dark water — the river, lit from within.', 4500);
    }
    dew.update(dt, dayNight.time, active().pos);
    cat.update(dt, active().pos, t);
    festoon.update(dt, nightFactor, t);
    updateLantern(dt, t);
    otters.update(dt, active().pos, t);
    hawks.update(dt, t, active().pos, Math.abs(active().speed), dayNight.sunY,
      weather.type === 'rain' || blizzard.active > 0 || storm.active > 0);
    // rain and snow get their own voices: the patter follows the local cell,
    // the hiss is the blizzard's, and the wind leans in for storms. Throttled
    // to rounded levels so the gain events do not pile up every frame.
    const rainLvl = Math.min(1.3,
      (weather.type === 'rain' ? weather.intensity : 0)
      + (showerCell.active ? showerCell.op * Math.max(0, 1 - showerCell.dist / 140) : 0));
    const snowLvl = weather.type === 'snow' ? weather.intensity * (0.5 + 0.5 * Math.min(1, blizzard.active)) : 0;
    const windLvl = storm.active > 0 || blizzard.active > 0 ? 1 : 0;
    const rl = Math.round(rainLvl * 20) / 20, sl = Math.round(snowLvl * 20) / 20;
    if (rl !== lastRainL || sl !== lastSnowL || windLvl !== lastWindL) {
      lastRainL = rl; lastSnowL = sl; lastWindL = windLvl;
      audio.setWeatherAudio(rl, sl, windLvl);
    }
    for (const o of otters.list) {
      if (!o.justSurfaced) continue;
      o.justSurfaced = false;
      if (active().distanceTo(o.g.position.x, o.g.position.z) < 12) {
        unlockAch('otterwatch');
        showToast('An otter surfaces a bend ahead, whiskers dripping, entirely unbothered.', 4000);
      }
    }
    if (dew.win > 0.35 && !dew.toasted) {
      dew.toasted = true;
      showToast('The grass holds the night’s dew — every blade tipped with a small light.', 4500);
    }
    frostSparkle.update(dt, nightFactor, seasonSnowMix, active().pos);
    // the trapper's paw-prints live only while the snow does
    cacheBundle.printM.opacity = 0.85 * seasonSnowMix;
    cacheBundle.prints.visible = cacheBundle.printM.opacity > 0.02;
    if (frostSparkle.win > 0.4 && !frostSparkle.toasted) {
      frostSparkle.toasted = true;
      unlockAch('frostdiamonds');
      showToast('The frost catches the starlight — the whole valley, scattered with cold diamonds.', 5000);
    }
    pondShimmer.update(dt, nightFactor, auroraGlow.level, season);
    koiPool.update(dt, t, nightFactor, (x, z) => ripplePool.spawn(x, POND.y + 0.03, z, 1.1, 0.45));
    // moon path on the Blue Spring — follows the moon's azimuth, night only
    {
      const mm = dayNight.moon;
      if (mm && mm.visible && nightFactor > 0.15) {
        const mdx = mm.position.x - POND.x, mdz = mm.position.z - POND.z;
        const mdl = Math.hypot(mdx, mdz) || 1;
        springGlow.position.set(POND.x + (mdx / mdl) * 1.3, POND.y + 0.05, POND.z + (mdz / mdl) * 1.3);
        springGlow.rotation.y = Math.atan2(mdx, mdz);
        springGlow.material.opacity = Math.min(0.4, nightFactor * 0.46) * (0.82 + Math.sin(performance.now() * 0.0017) * 0.18);
      } else if (springGlow.material.opacity > 0) {
        springGlow.material.opacity = 0;
      }
    }
    updateFishJump(dt);
    lilies.update(dt, nightFactor);
    // rain soaks the coat: everything on the horse and rider darkens and cools
    // while it's wet, and dries out slowly once the sky clears
    {
      const wetTarget = weather.type === 'rain' ? Math.min(1, weather.intensity) : 0;
      // soaks in slower than it dries out
      coatWet += (wetTarget - coatWet) * Math.min(1, dt * (wetTarget > coatWet ? 0.5 : 1.2));
      if (coatWet > 0.01) {
        const k = 1 - 0.34 * coatWet;
        horse.group.traverse(o => {
          if (!o.isMesh || !o.material || !o.material.color) return;
          const m = o.material;
          if (m.userData.base == null) m.userData.base = m.color.getHex();
          m.color.setHex(m.userData.base).multiplyScalar(k).lerp(_wetBlue, 0.22 * coatWet);
        });
      } else if (horse.group.userData.wetApplied) {
        horse.group.traverse(o => {
          if (!o.isMesh || !o.material || !o.material.color || o.material.userData.base == null) return;
          o.material.color.setHex(o.material.userData.base);
        });
        horse.group.userData.wetApplied = false;
      }
      horse.group.userData.wetApplied = coatWet > 0.01;
    }
    cloudSea.update(dt, dayNight.time, windStrength, auroraGlow.level);
    if (!cloudSeen && cloudSea.op > 0.55 && active().pos.y > 12) {
      cloudSeen = true;
      unlockAch('cloudfloor');
      showToast('The valley drops away under a sea of cloud — from up here the peaks are island shores.', 5200, true);
    }
    nacreous.update(dt, active().pos, dayNight.time, season === 'winter', weather.type === 'none');
    // crepuscular rays: golden shafts in the golden-hour windows, on a slow gap cycle
    {
      const sp = dayNight.sun.position;
      const elev = sp.y / 400;
      crepuscular.update(dt, active().pos, camera.position, sp,
        weather.type === 'none' && elev > 0.1 && elev < 0.52 && state.mode !== 'title');
      if (!raySeen && crepuscular.op > 0.5) {
        raySeen = true;
        unlockAch('crepuscular');
        showToast('Crepuscular rays — a gap in the cloud cuts the light into golden shafts, converging on the sun above the valley.', 5600, true);
      }
    }
    // fair-weather cumulus: cotton towers on a still summer afternoon
    cumulus.update(dt, t, season === 'summer' && weather.type === 'none' &&
      dayNight.time > 0.36 && dayNight.time < 0.66 && state.mode !== 'title');
    if (!cumSeen && cumulus.master > 0.6) {
      cumSeen = true;
      unlockAch('cumulus');
      showToast('Fair-weather cumulus — cotton anchors dropped on a still afternoon, towering over the ridge while the valley breathes.', 5200, true);
    }
    // satellite pass: one steady light crawling the night dome
    satellite.update(dt, camera.position, weather.type === 'none' && nightFactor > 0.55 && state.mode !== 'title');
    if (satellite.op > 0.12 && satPrevOp <= 0.12 && !satNudged) {
      satNudged = true;
      satNudgePass = true;
      try { localStorage.setItem('longRideHome.satNudged', '1'); } catch (e) {}
      showToast('A slow star is crossing the dark — the kind you make a wish on. Look up.', 5200, true);
    }
    if (satellite.op < 0.05) satNudgePass = false;
    satPrevOp = satellite.op;
    if (!satSeen && satellite.op > 0.5) {
      satSeen = true;
      unlockAch('satellite');
      if (!satNudgePass) showToast('A slow star crossing — a satellite riding the dark, steady and unhurried. Make a wish if you catch it.', 5200, true);
    }
    if (!nacreousSeen && nacreous.op > 0.35) {
      nacreousSeen = true;
      unlockAch('nacreous');
      showToast('Mother-of-pearl clouds — ice high in the stratosphere combing the last light into colour over the winter ridge.', 5600, true);
    }
    if (pondShimmer.win > 0.5 && !pondShimmer.toasted) {
      pondShimmer.toasted = true;
      unlockAch('pondlight');
      showToast(pondShimmer.mood === 'aurora'
        ? 'The spring pond holds the aurora — a green-violet light on the water, turning slowly.'
        : 'The spring pond is lit from within — summer light living in the water.', 5200);
    }
    // distant peaks sit behind the fog line: tint them toward the current horizon haze
    _peakHaze.copy(PEAK_NIGHT).lerp(PEAK_DAY, lastDayLight).lerp(PEAK_DUSK, dn.duskFactor * 0.55);
    peaks.farRock.color.copy(_peakHaze).lerp(PEAK_ROCK, 0.16);
    peaks.farSnow.color.copy(_peakHaze).lerp(PEAK_SNOW, 0.34);
    peaks.midRock.color.copy(_peakHaze).lerp(PEAK_ROCK, 0.38);
    peaks.midSnow.color.copy(_peakHaze).lerp(PEAK_SNOW, 0.58);
    // alpenglow: on a clear morning or evening, in the narrow window when the sun
    // is just below the valley's horizon, the snowlines catch rose light while the
    // valley floor sits in shadow — snow caps only, rock stays cold, faint glow of
    // their own. The general dusk haze tints everything orange; this is the real thing.
    {
      const tAlp = dayNight.time;
      let alpT = 0;
      if (weather.type === 'none') {
        if (tAlp > 0.18 && tAlp < 0.26) alpT = Math.sin(Math.PI * (tAlp - 0.18) / 0.08);
        else if (tAlp > 0.74 && tAlp < 0.82) alpT = Math.sin(Math.PI * (tAlp - 0.74) / 0.08);
      }
      alpOp += (alpT - alpOp) * Math.min(1, dt * 0.9);
      if (alpOp > 0.01) {
        peaks.farSnow.color.lerp(ALP_ROSE, alpOp * 0.72);
        peaks.midSnow.color.lerp(ALP_ROSE, alpOp * 0.82);
      }
      const ag = alpOp * 0.42;
      peaks.farSnow.emissive.setRGB(ag, ag * 0.3, ag * 0.24);
      peaks.midSnow.emissive.setRGB(ag, ag * 0.3, ag * 0.24);
      if (!alpenglowSeen && alpOp > 0.45 && state.mode !== 'title') {
        alpenglowSeen = true;
        unlockAch('alpenglow');
        showToast('Alpenglow — the last light catches the snowlines and holds them rose, while the valley waits below in shadow.', 5600, true);
      }
    }
    // winter blizzard: the white wind rolls through every few minutes, snowfall
    // alone stays calm — the gust flag is what turns snow into a whiteout
    if (season === 'winter') {
      if (blizzard.active > 0) {
        blizzard.active -= dt;
        if (blizzard.active <= 0) {
          weather.setType('none');
          $('set-weather').value = 'none';
          blizzard.wait = 240 + Math.random() * 180;
          showToast('The white wind dies down; the valley comes back into focus.');
        }
      } else {
        blizzard.wait -= dt;
        if (blizzard.wait <= 0 && weather.type === 'none' && weather.intensity < 0.2) {
          weather.setType('snow');
          $('set-weather').value = 'snow';
          blizzard.active = 100 + Math.random() * 60;
          unlockAch('blizzard');
          showToast('The white wind rises out of the north — hold on to the reins.', 4600);
        }
      }
    } else if (blizzard.active > 0) {
      // season changed mid-blow: stand it down
      blizzard.active = 0;
      weather.setType('none');
      $('set-weather').value = 'none';
    }
    // gray calm: now and then a bank of fog walks up the valley and the far
    // hills forget they are there until it lifts again
    if (fogbank.phase !== 0 && fogbank.phase !== 3 && weather.type !== 'none') fogbank.phase = 3;
    if (fogbank.phase === 0) {
      fogbank.wait -= dt;
      if (fogbank.wait <= 0) {
        fogbank.wait = 320 + Math.random() * 240;
        if (weather.type === 'none' && blizzard.active <= 0) {
          fogbank.phase = 1;
          unlockAch('fogbank');
          showToast('A gray calm walks up the valley — the far hills forget they are there.', 5200);
        }
      }
    } else if (fogbank.phase === 1) {
      fogbank.mix = Math.min(1, fogbank.mix + dt / 18);
      if (fogbank.mix >= 1) { fogbank.phase = 2; fogbank.hold = 55 + Math.random() * 35; }
    } else if (fogbank.phase === 2) {
      fogbank.hold -= dt;
      if (fogbank.hold <= 0) {
        fogbank.phase = 3;
        showToast('The air clears; the valley remembers its edges.');
      }
    } else if (fogbank.phase === 3) {
      fogbank.mix = Math.max(0, fogbank.mix - dt / 22);
      if (fogbank.mix <= 0) fogbank.phase = 0;
    }
    weather.update(dt, active().pos, season === 'winter' && blizzard.active > 0 ? 1 : 0);
    birds.update(dt, nightFactor, active().pos);
    eagle.update(dt, nightFactor, active().pos, active().speed);
    updateNPCs(dt);
    // insects fly in the warm season only — no fireflies over winter snow
    fireflies.seasonAllow = season === 'spring' || season === 'summer';
    lanternSwarm.seasonAllow = season === 'spring' || season === 'summer';
    if (fireflies.syncK > 0.5 && !ffSyncSeen && state.mode !== 'title') {
      ffSyncSeen = true;
      unlockAch('firesync');
      showToast('For a moment the meadow flashes as one — no bug leading, no bug following; the valley keeps one clock.', 5600, true);
    }
    fireflies.update(dt, nightFactor, camera.position,
      lanternOn ? lanternLight.getWorldPosition(_lanternVec) : null);
    lanternSwarm.update(dt, nightFactor,
      lanternOn ? lanternLight.getWorldPosition(_lanternVec) : null, lanternOn);
    updateFairyRing(dt, nightFactor);
    aurora.update(dt, nightFactor, t, 1 + seasonSnowMix * 0.7);
    auroraWater.update(dt, t, nightFactor, aurora.level, active().pos);
    if (!awSeen && auroraWater.op > 0.2) {
      awSeen = true;
      unlockAch('aurorawater');
      showToast('The river keeps the sky tonight — green light lying on the water, answering the aurora ribbon for ribbon.', 5600, true);
    }
    murmur.update(dt, nightFactor, t, active().pos);
    wisps.update(dt, nightFactor, t, active().pos);
    owls.update(dt, nightFactor, active().pos);
    // the cave: stand at its mouth and the Wolfwood answers
    if (!caveSeen) {
      const dCave = Math.hypot(active().pos.x - cave.mouth.x, active().pos.z - cave.mouth.z);
      if (dCave < 12) {
        caveSeen = true;
        unlockAch('cavemouth');
        showToast('The cave breathes cool mineral air out of the Wolfwood dark. From the trees above, two amber eyes keep watch — the owl’s own door.', 5600, true);
      }
    }
    bendLilies.update(dt, t, nightFactor, season);
    updateEchoRings(dt);
    updateLeafPiles(dt);
    if (wisps.cache) {
      const hoard = wisps.tryCollect(active().pos);
      if (hoard) {
        stats.money = (stats.money || 0) + hoard.coins;
        if (hoard.shard) stats.shards = (stats.shards || 0) + 1;
        saveStats();
        const hy = terrainHeight(hoard.x, hoard.z);
        for (let i = 0; i < 26; i++) {
          const a = Math.random() * Math.PI * 2, sp = 1 + Math.random() * 2.5;
          particles.emit(hoard.x, hy + 0.6, hoard.z, Math.cos(a) * sp, 1.5 + Math.random() * 2.5, Math.sin(a) * sp, new THREE.Color(0xffd76a), 1.2 + Math.random() * 0.6, -3);
        }
        showToast(hoard.shard
          ? "The wisp's hoard glitters — " + hoard.coins + ' coin, and a shard of star-iron among them. Fen will pay for it.'
          : 'The wisp settles over a hidden hoard — ' + hoard.coins + ' coin, glinting under the leaves.', 6000);
        unlockAch('wispfinder');
        audio.chime();
      }
    }
    // ----- the Village Dash: Rowan runs his pace down the route -----
    if (race && !race.over) {
      race.t += dt;
      race.rivalDist += DASH_SPEED * dt;
      if (race.rivalDist >= dashRouteLen) {
        endRace(false);
      } else {
        const rp = dashPointAt(race.rivalDist);
        rivalG.position.set(rp.x, terrainHeight(rp.x, rp.z) + Math.abs(Math.sin(race.t * 9)) * 0.25, rp.z);
        rivalG.rotation.y = Math.atan2(rp.hx, rp.hz);
        const cp = DASH_ROUTE[race.cp];
        if (active().distanceTo(cp.x, cp.z) < 13) {
          race.cp++;
          audio.chime();
          if (race.cp >= DASH_ROUTE.length) {
            endRace(true);
          } else {
            showToast('Checkpoint ' + race.cp + ' of ' + (DASH_ROUTE.length - 1) + ' — keep riding.', 2500);
          }
        }
        if (race) {
          const left = Math.max(0, Math.ceil((dashRouteLen - race.rivalDist) / DASH_SPEED));
          ensureRaceHud().textContent = 'DASH · CP ' + Math.min(race.cp, DASH_ROUTE.length - 1) + '/' + (DASH_ROUTE.length - 1) + ' · Rowan home in ' + left + 's';
        }
      }
    }
    // ----- the spectral stag: one deep-night walk, one road, slow riders only -----
    {
      if (stagPrevNF <= 0.65 && nightFactor > 0.65 && !stagNight && !stagState && Math.random() < 0.55) spawnStag();
      stagPrevNF = nightFactor;
      if (nightFactor < 0.3) {
        stagNight = false;
        auroraResNotified = false;
        if (stagState) { stag.group.visible = false; stagState = null; }
      }
      if (stagState) {
        stagState.dist += 3.4 * dt;
        const d = stagState.dist;
        if (d >= stagPathLen) {
          stagArrive();
        } else {
          let seg = stagSegs[0];
          for (const s of stagSegs) { if (d >= s.start) seg = s; }
          const tt = d - seg.start;
          const x = seg.ax + seg.dx * tt, z = seg.az + seg.dz * tt;
          const now = performance.now() * 0.001;
          stag.group.position.set(x, terrainHeight(x, z) + Math.abs(Math.sin(now * 6)) * 0.06, z);
          stag.group.rotation.y = Math.atan2(seg.dx, seg.dz);
          stag.legs.forEach((leg, i) => { leg.rotation.x = Math.sin(now * 7 + i * Math.PI / 2) * 0.5; });
          stagState.trailAcc += dt;
          if (stagState.trailAcc > 0.14) {
            stagState.trailAcc = 0;
            particles.emit(x, terrainHeight(x, z) + 1.2, z, (Math.random() - 0.5) * 0.3, 0.4 + Math.random() * 0.5, (Math.random() - 0.5) * 0.3, new THREE.Color(0xcfe0ff), 1.1 + Math.random() * 0.5, -0.2);
          }
          // it notices haste — and closeness
          const pd = active().distanceTo(x, z);
          if (pd < 7 || (pd < 45 && Math.abs(active().speed) > 10)) dismissStag(true);
        }
      }
      // the glade's light: faint at night once found, in full bloom when the stag arrives
      bloomBoost = Math.max(0, bloomBoost - dt * 0.14);
      const nightG = Math.max(0, nightFactor - 0.25);
      const glow = gladeGlow + bloomBoost * 1.2;
      glade.light.intensity = nightG * 2.4 * glow;
      for (const fm of glade.flowerMats) fm.emissiveIntensity = nightG * 1.4 * glow + bloomBoost * 0.7;
    }
    // ----- the valley's own sound: crickets after dark, birds at first light -----
    {
      music.update(dt, nightFactor);
      if (nightFactor > 0.6 && weather.type !== 'rain' && Math.random() < dt * 0.12) audio.cricket();
      frogChorus.update(dt, nightFactor, season, rider.pos, rider.speed, weather.type);
      updateSaplings(dt, nightFactor);
      // ----- the willow breathes with the wind; the skiff keeps station -----
      {
        const w = 0.5 + windStrength;
        const now = performance.now();
        for (const s of willow.strands) {
          s.piv.rotation.x = s.bx + Math.sin(now * 0.0009 + s.ph) * 0.055 * w;
          s.piv.rotation.z = s.bz + Math.cos(now * 0.0007 + s.ph * 1.3) * 0.055 * w;
        }
        const t = now * 0.001;
        skiff.position.y = POND.y + 0.12 + Math.sin(t * 1.1) * 0.035;
        skiff.rotation.z = Math.sin(t * 0.9) * 0.045;
        skiff.rotation.x = Math.cos(t * 0.7) * 0.03;
        const dw = Math.hypot(rider.pos.x - WILL.x, rider.pos.z - WILL.z);
        if (!willSeen && dw < 14) {
          willSeen = true;
          showToast('A willow leans over the water, shading a skiff that has waited all year.', 4600);
        }
        if (!willShadeDone && dw < 7 && season !== 'winter' && lastDayLight > 0.12 && lastDayLight < 0.65) {
          willShadeDone = true;
          unlockAch('willowshade');
        }
      }
      // ----- the balloon crosses by day; the bees work their flowers -----
      {
        const bFly = lastDayLight > 0.25 && weather.type !== 'rain' && weather.type !== 'snow';
        balloon.g.visible = bFly;
        if (bFly) {
          balloonT += dt * 2.6;
          const bx = -650 + (balloonT % 1300);
          const bz = -260 + Math.sin(balloonT * 0.004) * 140;
          const by = terrainHeight(bx, bz) + 48 + Math.sin(balloonT * 0.05) * 5;
          balloon.g.position.set(bx, by, bz);
          const now = performance.now();
          balloon.flame.scale.set(
            1.6 * (0.75 + 0.25 * Math.sin(now * 0.012)),
            1.6 * (0.8 + 0.4 * Math.sin(now * 0.021)), 1);
          balloon.flame.material.opacity = 0.55 + 0.35 * Math.sin(now * 0.017);
          if (!balloonDone && Math.hypot(rider.pos.x - bx, rider.pos.z - bz) < 90) {
            balloonDone = true;
            unlockAch('crosswinds');
            showToast('A patchwork balloon crosses the valley — someone up there is waving back.', 5000, true);
          }
        }
        const beeOn = lastDayLight > 0.3 && (season === 'spring' || season === 'summer') && weather.type === 'none';
        for (const b of bees) {
          b.g.visible = beeOn;
          if (!beeOn) continue;
          b.a += dt * b.sp;
          const now = performance.now();
          let bx, by, bz;
          if (b.c[0] === -1 && sunflowers.stems.visible) {
            // field workers: a lazy figure-eight over an actual head, hopping
            // plant to plant every few seconds
            b.hop -= dt;
            if (b.hop <= 0) { b.hop = 5 + Math.random() * 5; b.pi = Math.floor(Math.random() * sunflowers.n); }
            const hp = sunflowers.headPos[b.pi];
            bx = hp.x + Math.cos(b.a) * 0.4;
            bz = hp.z + Math.sin(b.a * 2) * 0.35;
            by = hp.y + 0.32 + Math.sin(now * 0.0021 + b.ph) * 0.09;
          } else {
            bx = b.c[0] + Math.cos(b.a) * b.r + Math.sin(now * 0.003 + b.ph) * 0.4;
            by = terrainHeight(b.c[0], b.c[1]) + 1.1 + Math.sin(now * 0.0021 + b.ph) * 0.3;
            bz = b.c[1] + Math.sin(b.a) * b.r + Math.cos(now * 0.0026 + b.ph) * 0.4;
          }
          b.g.position.set(bx, by, bz);
          b.g.rotation.y = -b.a;
          const fl = Math.sin(now * 0.09 + b.ph) * 0.9;
          b.wl.rotation.z = 0.5 + fl;
          b.wr.rotation.z = -0.5 - fl;
        }
      }
      // ----- the orchard keeps its seasons: blossom, fruit, bare winter -----
      {
        orchard.canopyMat.color.set(
          season === 'spring' ? 0xe8b0c4 : season === 'summer' ? 0x5a8f4a :
          season === 'autumn' ? 0x4a7a3a : 0x5a8f4a);
        orchard.dotMat.color.set(season === 'spring' ? 0xd87898 : 0xc03028);
        const bare = season === 'winter';
        const dots = season === 'spring' || season === 'autumn';
        for (const t of orchard.trees) t.canopy.visible = !bare;
        for (const a of orchard.apples) {
          a.mesh.visible = dots && a.state !== 'gone';
          if (a.state === 'fall') {
            a.vy -= 9.8 * dt;
            a.mesh.position.y += a.vy * dt;
            const gy = terrainHeight(a.mesh.position.x, a.mesh.position.z) + 0.09;
            if (a.mesh.position.y <= gy) {
              a.mesh.position.y = gy;
              a.state = 'land';
              a.fade = 10;
            }
          } else if (a.state === 'land') {
            a.fade -= dt;
            a.mesh.scale.setScalar(Math.max(0, Math.min(1, a.fade / 2)));
            if (a.fade <= 0) { a.state = 'gone'; a.mesh.scale.setScalar(1); }
          }
        }
      }
      // ----- the hens keep their yard; the moths keep their lantern -----
      if (grainT > 0) {
        grainT -= dt;
        grainMesh.material.opacity = Math.min(0.9, grainT / 3); // fade the last specks out
        if (grainT <= 0) { grainT = 0; grainMesh.visible = false; }
      }
      if (grainCd > 0) grainCd -= dt;
      for (const h of hens) {
        if (grainT > 0) {
          // feed is out: the yard forgets everything else
          if (h.state !== 'gather') {
            h.state = 'gather';
            h.gp = grainPts[(grainGi++) % grainPts.length];
          }
          const dgx = h.gp[0] - h.g.position.x, dgz = h.gp[1] - h.g.position.z;
          const dd = Math.hypot(dgx, dgz);
          h.g.rotation.y = Math.atan2(-dgz, dgx);
          if (dd > 0.5) {
            h.g.position.x += (dgx / dd) * dt * 1.2;
            h.g.position.z += (dgz / dd) * dt * 1.2;
            h.head.rotation.z = 0;
          } else {
            // at the feed: a faster, hungrier peck than the idle one below
            h.head.rotation.z = -Math.max(0, Math.sin(performance.now() * 0.016 + h.ph)) * 1.05;
          }
          h.g.position.y = terrainHeight(h.g.position.x, h.g.position.z);
          continue;
        }
        if (h.state === 'gather') { h.state = 'walk'; h.t = 0.4; h.target = null; h.head.rotation.z = 0; }
        h.t -= dt;
        if (h.t <= 0) {
          if (h.state === 'peck') {
            h.state = 'walk';
            h.t = 2 + Math.random() * 3;
            const a = Math.random() * Math.PI * 2, r = Math.random() * 5;
            h.target = [HEN_YARD.x + Math.cos(a) * r, HEN_YARD.z + Math.sin(a) * r];
          } else {
            h.state = 'peck';
            h.t = 1.5 + Math.random() * 2.5;
            h.target = null;
          }
        }
        if (h.state === 'walk' && h.target) {
          const dx = h.target[0] - h.g.position.x, dz = h.target[1] - h.g.position.z;
          const d = Math.hypot(dx, dz);
          if (d > 0.2) {
            h.g.position.x += (dx / d) * dt * 0.5;
            h.g.position.z += (dz / d) * dt * 0.5;
            h.g.rotation.y = Math.atan2(-dz, dx);
          }
        }
        h.g.position.y = terrainHeight(h.g.position.x, h.g.position.z);
        const peck = h.state === 'peck' ? Math.max(0, Math.sin(performance.now() * 0.012 + h.ph)) : 0;
        h.head.rotation.z = -peck * 0.9;
      }
      {
        const mothOn = lanternOn && nightFactor > 0.5;
        for (const mo of moths) {
          mo.m.visible = mothOn;
          if (!mothOn) continue;
          mo.a += dt * mo.sp;
          const lp = lanternLight.position;
          const now = performance.now();
          mo.m.position.set(
            lp.x + Math.cos(mo.a) * 0.55 + Math.sin(now * 0.011 + mo.ph) * 0.12,
            lp.y + 0.25 + Math.sin(now * 0.008 + mo.ph) * 0.18,
            lp.z + Math.sin(mo.a) * 0.55 + Math.cos(now * 0.009 + mo.ph) * 0.12);
          mo.m.rotation.z = Math.sin(now * 0.05 + mo.ph) * 0.8;
          mo.m.rotation.y = -mo.a;
        }
      }
      // ----- rain writes its ringlets on every pool and on the river -----
      if (weather.type === 'rain' && weather.intensity > 0.25) {
        rippleAcc -= dt;
        if (rippleAcc <= 0) {
          rippleAcc = 0.09;
          if (Math.random() < 0.5 && active().distanceTo(POND.x, POND.z) < 40) {
            const a = Math.random() * Math.PI * 2, r = Math.random() * 1.7;
            ripplePool.spawn(POND.x + Math.cos(a) * r, POND.y + 0.03, POND.z + Math.sin(a) * r, 1.5, 0.8);
          } else {
            const z0 = rider.pos.z + (Math.random() - 0.5) * 40;
            const x0 = riverCenterX(z0) + (Math.random() - 0.5) * 24;
            ripplePool.spawn(x0, WORLD.WATER_LEVEL - 0.15, z0, 1.5, 0.8);
          }
        }
      }
      // ----- squirrels perch and flick; snails cross the wet ground; the vane reads the wind -----
      {
        const sNow = performance.now();
        const bare = season === 'winter';
        for (const s of squirrels) {
          s.g.visible = !bare;
          if (bare) continue;
          s.tail.rotation.z = 0.45 + Math.sin(sNow * 0.0022 + s.ph) * 0.14;
          if (s.state === 'hop') {
            s.hop -= dt / 0.8;
            const k = 1 - Math.max(0, s.hop);
            s.g.position.lerpVectors(s.from, s.to, k);
            s.g.position.y += Math.sin(k * Math.PI) * 1.4;
            s.g.rotation.y = s.heading;
            if (s.hop <= 0) { s.state = 'perch'; s.tree = s.dest; }
          } else {
            s.t -= dt;
            if (s.t <= 0) {
              const others = orchard.trees.filter(t => t !== s.tree);
              squirrelHop(s, others[Math.floor(Math.random() * others.length)]);
            }
          }
        }
        let aliveN = 0;
        for (const s of snails) if (s.alive) aliveN++;
        for (const s of snails) {
          if (s.alive) {
            s.t -= dt;
            if (s.t <= 0) { s.t = 2 + Math.random() * 3; s.heading += (Math.random() - 0.5) * 2.2; }
            s.g.position.x += Math.sin(s.heading) * 0.12 * dt;
            s.g.position.z += Math.cos(s.heading) * 0.12 * dt;
            s.g.position.y = terrainHeight(s.g.position.x, s.g.position.z) + 0.01;
            s.g.rotation.y = s.heading;
            if (s.g.scale.x < 1) s.g.scale.setScalar(Math.min(1, s.g.scale.x + dt * 1.6));
            if (weather.intensity < 0.1 ||
                Math.hypot(s.g.position.x - rider.pos.x, s.g.position.z - rider.pos.z) > 70) {
              s.alive = false; s.fade = 1.2;
            }
          } else if (s.fade > 0) {
            s.fade -= dt;
            s.g.scale.setScalar(Math.max(0.001, s.fade / 1.2));
            if (s.fade <= 0) s.g.visible = false;
          } else if (weather.type === 'rain' && weather.intensity > 0.3 && season !== 'winter' && aliveN < 3 && !s.g.visible) {
            for (let tries = 0; tries < 6; tries++) {
              const a = Math.random() * Math.PI * 2, r = 6 + Math.random() * 18;
              const sx = rider.pos.x + Math.cos(a) * r, sz = rider.pos.z + Math.sin(a) * r;
              if (terrainHeight(sx, sz) <= WORLD.WATER_LEVEL + 0.3) continue;
              s.g.position.set(sx, terrainHeight(sx, sz) + 0.01, sz);
              s.g.scale.setScalar(0.001);
              s.g.visible = true; s.alive = true; s.fade = 0;
              s.heading = Math.random() * Math.PI * 2; s.t = 2 + Math.random() * 3;
              aliveN++;
              if (!snailSeen) {
                snailSeen = true;
                unlockAch('snailmail');
                showToast('Snails on the wet grass — the rain brought the slow travellers out.', 4600, true);
              }
              break;
            }
          }
        }
        vane.t += dt;
        let ta;
        if (weather.intensity > 0.65) { vane.a += 2.6 * dt; ta = vane.a; }
        else ta = Math.sin(vane.t * 0.05) * 1.2 + Math.sin(vane.t * 0.013 + 2) * 2.2;
        let vd = (ta - vane.head.rotation.y) % (Math.PI * 2);
        if (vd > Math.PI) vd -= Math.PI * 2;
        if (vd < -Math.PI) vd += Math.PI * 2;
        vane.head.rotation.y += vd * Math.min(1, dt * (1.2 + weather.intensity * 6));
        if (!windDone && weather.intensity > 0.7 &&
            Math.hypot(rider.pos.x - vane.x, rider.pos.z - vane.z) < 32) {
          windDone = true;
          unlockAch('windreader');
          showToast('Under the Old Windmill in full storm, the weathervane spins like a held breath let go.', 4800, true);
        }
        // St. Elmo's fire rides the storm's field, not the rider's errands:
        // the corona breathes under a fast flicker and spikes on every
        // lightning strike — the sky testing the mill — and fades out with
        // the rain so the last drop leaves the vane dark again.
        elmoT += dt;
        // clamped: the storm's hysteresis band lets intensity sag below 0.5
        // while it is still "active", and a negative target would sink the
        // corona's opacity below zero
        const elmoTarget = storm.active ? Math.max(0, Math.min(1, (weather.intensity - 0.5) * 2.2)) : 0;
        elmoOp += (elmoTarget - elmoOp) * Math.min(1, dt * 1.5);
        if (elmoOp > 0.01) {
          const flick = 0.62 + 0.38 * Math.sin(elmoT * 21 + Math.sin(elmoT * 6.7) * 2.4);
          const spike = storm.flashT > 0 ? 0.6 : 0;
          elmoSprite.visible = true;
          elmoSprite.material.opacity = Math.min(1, elmoOp * flick + spike * elmoOp);
          elmoLight.intensity = elmoOp * (0.5 + flick * 0.7) * 2.2 + spike * 2;
        } else {
          elmoSprite.visible = false;
          elmoSprite.material.opacity = 0;
          elmoLight.intensity = 0;
        }
        if (!elmoSeen && elmoOp > 0.35 &&
            Math.hypot(rider.pos.x - vane.x, rider.pos.z - vane.z) < 45) {
          elmoSeen = true;
          unlockAch('elmosfire');
          showToast('On the weathervane tip burns a blue-violet flame that does not burn — the storm’s own saint, keeping the mill.', 5200, true);
        }
      }
      // ----- swans glide the bend; the woodpecker drums the snag; the kestrel hunts -----
      {
        const bNow = performance.now();
        // deep winter freezes the bend: the swans slide instead of paddling,
        // and a beak that dips into solid ice reads as a bug, so it stays dry
        const frozen = season === 'winter' && seasonSnowMix > 0.6;
        for (let i = 0; i < swanList.length; i++) {
          const s = swanList[i];
          s.ph += dt * (frozen ? 0.03 : 0.018);
          const zz = SWAN_Z + Math.sin(s.ph) * 18;
          const zz2 = SWAN_Z + Math.sin(s.ph + 0.05) * 18;
          const x = riverCenterX(zz) + s.lat;
          s.g.position.set(x, WORLD.WATER_LEVEL - 0.04 + Math.sin(bNow * 0.001 + i * 2) * 0.02, zz);
          const dx = riverCenterX(zz2) - riverCenterX(zz);
          const dz = zz2 - zz;
          s.g.rotation.y = Math.atan2(-dz, dx);
          if (frozen) {
            s.dip = Math.max(0, s.dip - dt * 1.4);
          } else {
            s.dipT -= dt;
            if (s.dipT <= 0) { s.dip = Math.min(1, s.dip + dt * 1.4); if (s.dip >= 1) s.dipT = 5 + Math.random() * 8; }
            else s.dip = Math.max(0, s.dip - dt * 1.4);
          }
          const d = s.dip * s.dip;
          s.neck.rotation.z = -0.35 - d * 0.8;
          s.head.position.set(0.55 - d * 0.3, 0.58 - d * 0.5, 0);
          s.beak.position.set(0.7 - d * 0.3, 0.56 - d * 0.55, 0);
          if (!swanSeen && Math.hypot(s.g.position.x - rider.pos.x, s.g.position.z - rider.pos.z) < 12) {
            swanSeen = true;
            unlockAch('riverqueens');
            showToast('Two swans on the quiet bend — the river’s queens, gliding like slow letters.', 4800, true);
          }
        }
        const pDay = lastDayLight > 0.25;
        pecker.g.visible = pDay;
        if (pDay) {
          if (pecker.burst > 0) {
            pecker.burst -= dt;
            pecker.pt += dt * 26;
            pecker.head.position.y = 0.16 - Math.abs(Math.sin(pecker.pt)) * 0.06;
            pecker.g.position.y = snag.y + 2.4 - Math.abs(Math.sin(pecker.pt)) * 0.03;
            pecker.tapAcc -= dt;
            if (pecker.tapAcc <= 0) { pecker.tapAcc = 0.09; audio.woodTap(); }
            if (!drumSeen && Math.hypot(rider.pos.x - pecker.g.position.x, rider.pos.z - pecker.g.position.z) < 8) {
              drumSeen = true;
              unlockAch('woodsdrummer');
              showToast('A woodpecker works the dead trunk — the woods’ own drum, keeping time no one wrote.', 4800, true);
            }
          } else {
            pecker.head.position.y = 0.16;
            pecker.g.position.y = snag.y + 2.4;
            pecker.t -= dt;
            if (pecker.t <= 0) {
              if (Math.random() < 0.6) { pecker.burst = 0.9 + Math.random() * 0.7; pecker.tapAcc = 0; }
              else {
                pecker.g.position.y = snag.y + 1.6 + Math.random() * 2.4;
                pecker.side *= -1;
                pecker.g.position.x = snag.x + 0.34 * pecker.side;
                pecker.g.rotation.y = pecker.side > 0 ? 0 : Math.PI;
                pecker.t = 2.5 + Math.random() * 3;
              }
            }
          }
        }
        const hunt = season !== 'winter' && lastDayLight > 0.3;
        kestrel.g.visible = hunt;
        if (hunt) {
          kestrel.t += dt;
          if (kestrel.state === 'hover') {
            const kx = 60 + Math.sin(kestrel.t * 0.11) * 22;
            const kz = 220 + Math.cos(kestrel.t * 0.07) * 18;
            const kz2 = 220 + Math.cos((kestrel.t + 0.05) * 0.07) * 18;
            const kx2 = 60 + Math.sin((kestrel.t + 0.05) * 0.11) * 22;
            kestrel.g.position.set(kx, terrainHeight(kx, kz) + 5.5 + Math.sin(kestrel.t * 2.2) * 0.15, kz);
            kestrel.g.rotation.y = Math.atan2(-(kz2 - kz), kx2 - kx);
            const flap = Math.sin(kestrel.t * 9) * 0.08;
            kestrel.wl.rotation.x = Math.PI / 2 - 0.15 + flap;
            kestrel.wr.rotation.x = Math.PI / 2 + 0.15 - flap;
            kestrel.dropT -= dt;
            if (kestrel.dropT <= 0) { kestrel.state = 'drop'; kestrel.dropY = kestrel.g.position.y; kestrel.t0 = 0; }
            if (!hoverSeen && Math.hypot(kx - rider.pos.x, kz - rider.pos.z) < 15) {
              hoverSeen = true;
              unlockAch('windhover');
              showToast('A kestrel hangs in the meadow air, wings beating the wind aside.', 4800, true);
            }
          } else {
            kestrel.t0 += dt;
            const k = Math.min(1, kestrel.t0 / 1.1);
            kestrel.g.position.y = kestrel.dropY - Math.sin(k * Math.PI) * 3.8;
            kestrel.wl.rotation.x = Math.PI / 2;
            kestrel.wr.rotation.x = Math.PI / 2;
            if (k >= 1) { kestrel.state = 'hover'; kestrel.dropT = 6 + Math.random() * 8; }
          }
        }
      }
      // ----- gulls circle the light; the hedgehog works the dusk; the night ford glows -----
      {
        const gullDay = lastDayLight > 0.2;
        const gBase = terrainHeight(GULLS.x, GULLS.z);
        for (const gl of gullList) {
          gl.g.visible = gullDay;
          if (!gullDay) continue;
          gl.a += dt * 0.22;
          const gx = GULLS.x + Math.cos(gl.a) * gl.r;
          const gz = GULLS.z + Math.sin(gl.a) * gl.r;
          gl.g.position.set(gx, gBase + 22 + Math.sin(gl.a * 2 + gl.ph) * 1.6, gz);
          gl.g.rotation.y = Math.atan2(-Math.cos(gl.a), -Math.sin(gl.a));
          gl.g.rotation.z = 0.35;
          gl.glideT -= dt;
          if (gl.glideT <= 0) { gl.glide = gl.glide > 0 ? 0 : 1; gl.glideT = gl.glide ? 3 : 7 + Math.random() * 7; }
          const flap = gl.glide ? 0 : Math.sin(performance.now() * 0.008 + gl.ph) * 0.35;
          gl.wl.rotation.x = Math.PI / 2 - 0.1 + flap;
          gl.wr.rotation.x = Math.PI / 2 + 0.1 - flap;
          if (!gullSeen && Math.hypot(gx - rider.pos.x, gz - rider.pos.z) < 25) {
            gullSeen = true;
            unlockAch('cliffcircles');
            showToast('Gulls draw slow circles over the light — the cliff’s cartographers.', 4800, true);
          }
        }
        const dusk = season === 'autumn' && dn.duskFactor > 0.25 && lastDayLight > 0.12;
        hedgehog.g.visible = dusk;
        if (dusk) {
          const dR = Math.hypot(rider.pos.x - hedgehog.g.position.x, rider.pos.z - hedgehog.g.position.z);
          if (hedgehog.state === 'forage') {
            hedgehog.t -= dt;
            if (hedgehog.t <= 0) { hedgehog.t = 2 + Math.random() * 3; hedgehog.heading += (Math.random() - 0.5) * 2.4; }
            hedgehog.g.position.x += Math.sin(hedgehog.heading) * 0.2 * dt;
            hedgehog.g.position.z += Math.cos(hedgehog.heading) * 0.2 * dt;
            hedgehog.g.position.y = terrainHeight(hedgehog.g.position.x, hedgehog.g.position.z);
            hedgehog.g.rotation.y = hedgehog.heading;
            hedgehog.g.scale.set(1, 1, 1);
            hedgehog.face.visible = true;
            hedgehog.nose.visible = true;
            if (dR < 5) { hedgehog.state = 'curled'; hedgehog.t = 3 + Math.random() * 3; }
          } else {
            hedgehog.curl = Math.min(1, hedgehog.curl + dt * 2);
            hedgehog.g.scale.set(1 + hedgehog.curl * 0.15, 1 - hedgehog.curl * 0.35, 1 + hedgehog.curl * 0.15);
            hedgehog.face.visible = hedgehog.curl < 0.5;
            hedgehog.nose.visible = hedgehog.curl < 0.5;
            hedgehog.t -= dt;
            if (hedgehog.t <= 0 || dR > 8) {
              hedgehog.state = 'forage';
              hedgehog.curl = 0;
              if (!hhSeen) {
                hhSeen = true;
                unlockAch('hedgehogdusk');
                showToast('A hedgehog in the dusk — it curls, considers you, and uncurls to its business.', 4800, true);
              }
            }
          }
        }
        const inFord = active().pos.y < WORLD.WATER_LEVEL + 0.5 &&
          Math.abs(active().pos.x - riverCenterX(active().pos.z)) < 12;
        if (dn.nightFactor > 0.5 && inFord && Math.abs(active().speed) > 1.5) {
          wakeAcc += dt * Math.min(10, Math.abs(active().speed)) * 0.9;
          while (wakeAcc >= 1) {
            wakeAcc -= 1;
            const p = active().pos;
            particles.emit(
              p.x + (Math.random() - 0.5) * 1.6, p.y + 0.1, p.z + (Math.random() - 0.5) * 1.6,
              (Math.random() - 0.5) * 0.6, 0.5 + Math.random() * 0.5, (Math.random() - 0.5) * 0.6,
              new THREE.Color(0x7ff0d8), 0.4, 2.6);
          }
          if (!wakeSeen) {
            wakeSeen = true;
            unlockAch('riverremembers');
            showToast('The night ford keeps a teal wake behind you — the river, lit from under.', 4800, true);
          }
        }
      }
      // ----- lambs trot, fawns bed and bolt, brambles ripen -----
      {
        const t4 = performance.now() * 0.001;
        const spring = season === 'spring';
        for (const lb of lambs) {
          lb.g.visible = spring;
          if (!spring) continue;
          const e = lb.ewe.group;
          const tx = e.position.x - Math.sin(e.rotation.y) * 1.5 + Math.cos(e.rotation.y) * lb.off;
          const tz = e.position.z - Math.cos(e.rotation.y) * 1.5 - Math.sin(e.rotation.y) * lb.off;
          const dx = tx - lb.g.position.x, dz = tz - lb.g.position.z;
          const d = Math.hypot(dx, dz);
          if (d > 0.3) {
            const dir = Math.atan2(dx, dz);
            const sp = Math.min(4.2, 1 + d * 1.5);
            lb.g.position.x += Math.sin(dir) * sp * dt;
            lb.g.position.z += Math.cos(dir) * sp * dt;
            lb.g.rotation.y = dir;
            lb.legs.forEach((leg, i2) => { leg.rotation.x = Math.sin(t4 * 10 + i2 * Math.PI) * 0.5; });
          } else {
            lb.legs.forEach(leg => { leg.rotation.x *= 0.85; });
          }
          lb.g.position.y = terrainHeight(lb.g.position.x, lb.g.position.z);
          if (!lambSeen && Math.hypot(lb.g.position.x - rider.pos.x, lb.g.position.z - rider.pos.z) < 8) {
            lambSeen = true;
            unlockAch('springlambs');
            showToast('Two lambs behind the ewes — the paddock’s small weather, trotting.', 4800, true);
          }
        }
        const fawnOn = season === 'spring' || season === 'summer';
        for (const fn of fawns) {
          fn.g.visible = fawnOn;
          if (!fawnOn) continue;
          const dR = Math.hypot(fn.g.position.x - rider.pos.x, fn.g.position.z - rider.pos.z);
          if (fn.state === 'bed') {
            fn.legs.forEach(l => { l.scale.y = 0.35; });
            if (dR < 7) {
              fn.state = 'run';
              fn.t = 2.2;
              fn.dir = Math.atan2(fn.g.position.x - rider.pos.x, fn.g.position.z - rider.pos.z);
              fn.legs.forEach(l => { l.scale.y = 1; });
              fn.g.rotation.y = fn.dir;
            }
          } else {
            fn.t -= dt;
            fn.g.position.x += Math.sin(fn.dir) * 5.5 * dt;
            fn.g.position.z += Math.cos(fn.dir) * 5.5 * dt;
            fn.g.rotation.y = fn.dir;
            fn.legs.forEach((leg, i3) => { leg.rotation.x = Math.sin(t4 * 12 + i3 * Math.PI) * 0.6; });
            const hx = fn.g.position.x - fn.home.x, hz = fn.g.position.z - fn.home.z;
            if (Math.hypot(hx, hz) > 34) fn.dir = Math.atan2(fn.home.x - fn.g.position.x, fn.home.z - fn.g.position.z);
            if (fn.t <= 0) { fn.state = 'bed'; fn.g.rotation.y = 0.6; fn.legs.forEach(leg => { leg.rotation.x = 0; }); }
          }
          fn.g.position.y = terrainHeight(fn.g.position.x, fn.g.position.z);
          if (!fawnSeen && dR < 10) {
            fawnSeen = true;
            unlockAch('fawnbed');
            showToast('A fawn in the fern — still as a dropped scarf, then gone between the trees.', 4800, true);
          }
        }
        const berryOn = season === 'summer' || season === 'autumn';
        for (const b of berryBushes) {
          const on = berryOn && b.ripe;
          for (const dot of b.dots) dot.visible = on;
          if (!berryOn) { b.ripe = false; continue; }
          if (!b.ripe) { b.regrow -= dt; if (b.regrow <= 0) b.ripe = true; }
        }
      }
      // ----- rare lights rise and fall with the hour and the air -----
      {
        const ncOn = dn.nightFactor > 0.6 && weather.type === 'none' && fogbank.phase === 0;
        nocticul.op += ((ncOn ? 0.55 : 0) - nocticul.op) * Math.min(1, dt * 0.5);
        nocticul.mat.opacity = nocticul.op;
        nocticul.mat.map.offset.x += dt * 0.004;
        for (const b of nocticul.bands) b.visible = nocticul.op > 0.02;
        if (!ncSeen && nocticul.op > 0.2) {
          ncSeen = true;
          unlockAch('noctilucent');
          showToast('High over the valley the night-shining clouds ripple — electric blue at midnight.', 5000, true);
        }
        const fbOn = fogbank.phase >= 1 && fogbank.phase <= 2 && fogbank.mix > 0.3 &&
          lastDayLight > 0.08 && lastDayLight < 0.45;
        fogbow.op += ((fbOn ? 0.4 : 0) - fogbow.op) * Math.min(1, dt * 0.6);
        fogbow.mat.opacity = fogbow.op;
        fogbow.m.visible = fogbow.op > 0.02;
        if (fogbow.op > 0.02) {
          const sv = dayNight.sun.position.clone().sub(rider.pos);
          sv.y = 0;
          if (sv.lengthSq() > 0.001) sv.normalize();
          fogbow.m.position.set(rider.pos.x - sv.x * 90, rider.pos.y + 14, rider.pos.z - sv.z * 90);
          fogbow.m.lookAt(rider.pos.x, rider.pos.y + 2, rider.pos.z);
        }
        if (!fbSeen && fogbow.op > 0.15) {
          fbSeen = true;
          unlockAch('fogbow');
          showToast('In the bank’s grey light a white bow — the fog’s own, colourless and wide.', 5000, true);
        }
        const sdOn = lastDayLight > 0.22 && lastDayLight < 0.55 && weather.type === 'none' && fogbank.phase === 0;
        sundogs.op += ((sdOn ? 0.75 : 0) - sundogs.op) * Math.min(1, dt * 0.6);
        sundogs.blobMat.opacity = sundogs.op;
        sundogs.ringMat.opacity = sundogs.op * 0.25;
        sundogs.g.visible = sundogs.op > 0.02;
        if (sundogs.op > 0.02) {
          const sv = dayNight.sun.position.clone().sub(rider.pos);
          if (sv.lengthSq() > 0.001) {
            sv.normalize();
            sundogs.g.position.set(rider.pos.x + sv.x * 100, rider.pos.y + sv.y * 100, rider.pos.z + sv.z * 100);
            sundogs.g.lookAt(rider.pos);
          }
        }
        if (!sdSeen && sundogs.op > 0.2) {
          sdSeen = true;
          unlockAch('sundogs');
          showToast('Two bright siblings flank the sun — the sky’s own trio, low over the valley.', 5000, true);
        }
        // the parhelic circle needs the same crystals and the same low sun as
        // the dogs, so it rides the sundogs' gate and eases on its own clock
        parhOp += ((sdOn ? 0.7 : 0) - parhOp) * Math.min(1, dt * 0.4);
        sundogs.circleMat.opacity = parhOp;
        sundogs.arcMat.opacity = parhOp;
        if (!parhSeen && parhOp > 0.2) {
          parhSeen = true;
          unlockAch('parhelion');
          showToast('A white band runs through the sun and both dogs, and small arcs rise from the dogs — the sky wears its whole crown.', 5600, true);
        }
      }
      // ----- cliff ecology: ibex pick their way along the ledges, swifts stitch the air -----
      {
        const rp = rider.pos;
        let ibexNear = 1e9;
        for (const b of ibexHerd.list) {
          const dR = Math.hypot(rp.x - b.g.position.x, rp.z - b.g.position.z);
          if (dR < ibexNear) ibexNear = dR;
          b.t -= dt;
          if (b.t <= 0 && b.state !== 'hop') {
            if (dR < 9) { b.state = 'alert'; b.t = 2.5; }
            else {
              const r = Math.random();
              if (r < 0.5) { b.state = 'graze'; b.t = 5 + Math.random() * 6; }
              else if (r < 0.8) { b.state = 'scan'; b.t = 3 + Math.random() * 3; }
              else {
                b.state = 'hop'; b.hopT = 0; b.from = b.g.position.clone();
                b.fromY = b.g.position.y;
                const a = Math.random() * Math.PI * 2, rr = 2 + Math.random() * 4;
                b.target = new THREE.Vector3(b.home.x + Math.cos(a) * rr, b.home.h, b.home.z + Math.sin(a) * rr);
                b.toY = terrainHeight(b.target.x, b.target.z);
                b.t = 0.9;
              }
            }
          }
          if (b.state === 'alert' && dR > 12) { b.state = 'scan'; b.t = 3; }
          if (b.state === 'hop') {
            b.hopT = Math.min(1, b.hopT + dt / 0.9);
            const k = b.hopT;
            b.g.position.x = b.from.x + (b.target.x - b.from.x) * k;
            b.g.position.z = b.from.z + (b.target.z - b.from.z) * k;
            b.g.position.y = b.fromY + (b.toY - b.fromY) * k + Math.sin(Math.PI * k) * 1.1;
            for (let i = 0; i < 4; i++) b.legs[i].rotation.x = Math.sin(Math.PI * k) * 0.5 * (i < 2 ? 1 : -1);
            if (b.hopT >= 1) {
              b.state = 'graze'; b.t = 4 + Math.random() * 5;
              b.g.position.y = b.toY;
              for (const l of b.legs) l.rotation.x = 0;
            }
          } else {
            const want = b.state === 'graze' ? 0.85 : b.state === 'scan' ? -0.15 : b.state === 'alert' ? 0.05 : 0.3;
            b.headPivot.rotation.x += (want - b.headPivot.rotation.x) * Math.min(1, dt * 3);
            if (b.state === 'scan') b.headPivot.rotation.y = Math.sin(performance.now() * 0.0007 + b.home.x) * 0.6;
            else if (b.state === 'alert') {
              const wantYaw = Math.atan2(rp.x - b.g.position.x, rp.z - b.g.position.z) - b.g.rotation.y;
              b.headPivot.rotation.y += (wantYaw - b.headPivot.rotation.y) * Math.min(1, dt * 4);
            } else b.headPivot.rotation.y += (0 - b.headPivot.rotation.y) * Math.min(1, dt * 2);
            b.g.position.y += (terrainHeight(b.g.position.x, b.g.position.z) - b.g.position.y) * Math.min(1, dt * 6);
          }
        }
        if (!ibexSeen && ibexNear < 28) {
          ibexSeen = true;
          unlockAch('ibexcliff');
          showToast('Sure-footed shadows pick their way along the ledge — the ibex never look down.', 5000, true);
        }
        const swOn = lastDayLight > 0.06 && lastDayLight < 0.42 && weather.type !== 'rain';
        swiftOp += ((swOn ? 0.9 : 0) - swiftOp) * Math.min(1, dt * 0.7);
        swiftMat.opacity = swiftOp;
        swiftGroup.visible = swiftOp > 0.02;
        if (swiftOp > 0.02) {
          const tt = performance.now() * 0.001;
          for (let i = 0; i < swiftList.length; i++) {
            const s = swiftList[i];
            const a = tt * s.rate + s.ph;
            const r = s.rad + Math.sin(tt * 0.9 + s.ph * 2) * 6;
            s.m.position.set(-40 + Math.cos(a) * r, s.alt + Math.sin(tt * s.bobF + s.ph) * 4 + Math.sin(tt * 3.1 + i) * 0.8, -322 + Math.sin(a) * r);
            s.m.rotation.y = -a;
            s.m.rotation.z = Math.sin(tt * 9 + i) * 0.4;
            const flap = Math.sin(tt * 14 + s.ph) * 0.55;
            s.wings[0].rotation.z = -0.15 - flap;
            s.wings[1].rotation.z = 0.15 + flap;
          }
        }
        if (!swiftSeen && swiftOp > 0.5 && ibexNear < 90) {
          swiftSeen = true;
          unlockAch('swiftlight');
          showToast('Swifts stitch the cliff face at last light — all angles and no hesitation.', 5000, true);
        }
      }
      // ----- the bramble's other guest: a bear and her cubs in autumn -----
      {
        const bv = bearVisit;
        bv.cd -= dt;
        const mom = bear.mom, cubs = bear.cubs;
        const walkTo = (obj, tx, tz, sp, ph) => {
          const dx = tx - obj.g.position.x, dz = tz - obj.g.position.z;
          const d = Math.hypot(dx, dz);
          if (d > 0.2) {
            const dir = Math.atan2(dx, dz);
            const st = Math.min(sp, 0.6 + d * 1.2);
            obj.g.position.x += Math.sin(dir) * st * dt;
            obj.g.position.z += Math.cos(dir) * st * dt;
            let dy = dir - obj.g.rotation.y;
            while (dy > Math.PI) dy -= Math.PI * 2;
            while (dy < -Math.PI) dy += Math.PI * 2;
            obj.g.rotation.y += dy * Math.min(1, dt * 4);
            const sw = Math.sin(performance.now() * 0.006 + ph + (ph > 0 ? Math.PI : 0));
            for (let i = 0; i < 4; i++) obj.legs[i].rotation.x = sw * 0.4 * Math.min(1, st / 2);
          }
          obj.g.position.y += (terrainHeight(obj.g.position.x, obj.g.position.z) - obj.g.position.y) * Math.min(1, dt * 8);
        };
        if (bv.state === 'away') {
          let bi = -1;
          for (let i = 0; i < berryBushes.length; i++) if (berryBushes[i].ripe) { bi = i; break; }
          if (season === 'autumn' && bv.cd <= 0 && !wolfMode && bi >= 0 &&
              Math.hypot(rider.pos.x - berryBushes[bi].x, rider.pos.z - berryBushes[bi].z) < 110) {
            const b = berryBushes[bi];
            const a = Math.random() * Math.PI * 2;
            bv.spawn = { x: b.x + Math.cos(a) * 35, z: b.z + Math.sin(a) * 35 };
            bv.bush = bi; bv.state = 'approach'; bv.t = 0;
            const sy = terrainHeight(bv.spawn.x, bv.spawn.z);
            mom.g.position.set(bv.spawn.x, sy, bv.spawn.z);
            for (let i = 0; i < 2; i++) cubs[i].g.position.set(bv.spawn.x + (i ? 2 : -2), sy, bv.spawn.z - 1.5);
            mom.g.visible = true;
            for (const c of cubs) c.g.visible = true;
          } else if (bv.cd <= 0) bv.cd = 10;
        } else {
          const b = berryBushes[bv.bush];
          const tp = mom.g.position;
          const dR = Math.hypot(rider.pos.x - tp.x, rider.pos.z - tp.z);
          if (bv.state === 'approach') {
            walkTo(mom, b.x, b.z, 2.4, 0);
            for (let i = 0; i < 2; i++) walkTo(cubs[i], tp.x + (i ? 2.2 : -2.2), tp.z - 1.5, 2.8, i + 1);
            if (Math.hypot(b.x - tp.x, b.z - tp.z) < 2.2) {
              bv.state = 'feed'; bv.t = 30 + Math.random() * 15;
              b.ripe = false; b.regrow = 120;
            }
          } else if (bv.state === 'feed') {
            bv.t -= dt;
            mom.headPivot.rotation.x += (0.95 - mom.headPivot.rotation.x) * Math.min(1, dt * 3);
            mom.g.position.y += (terrainHeight(tp.x, tp.z) - mom.g.position.y) * Math.min(1, dt * 8);
            for (const l of mom.legs) l.rotation.x *= 0.9;
            for (let i = 0; i < 2; i++) {
              const c = cubs[i];
              const dM = Math.hypot(tp.x - c.g.position.x, tp.z - c.g.position.z);
              if (dM > 3.5) {
                walkTo(c, tp.x + Math.sin(i * 3 + performance.now() * 0.0003) * 2.5, tp.z + Math.cos(i * 3 + performance.now() * 0.0003) * 2.5, 2.2, i + 1);
                c.hop = undefined;
              } else {
                if ((c.t = (c.t || 0) - dt) <= 0) { c.t = 2 + Math.random() * 3; c.hop = 0; }
                if (c.hop !== undefined && c.hop < 1) {
                  c.hop = Math.min(1, c.hop + dt / 0.7);
                  c.g.position.y = terrainHeight(c.g.position.x, c.g.position.z) + Math.sin(Math.PI * c.hop) * 0.5;
                  c.g.rotation.z = Math.sin(Math.PI * c.hop * 2) * 0.35;
                } else {
                  c.g.rotation.z *= 0.9;
                  c.g.position.y += (terrainHeight(c.g.position.x, c.g.position.z) - c.g.position.y) * Math.min(1, dt * 8);
                }
                c.headPivot.rotation.x += (0.2 - c.headPivot.rotation.x) * Math.min(1, dt * 3);
              }
            }
            if (!bv.seen && dR < 35) {
              bv.seen = true;
              unlockAch('bramblebear');
              showToast('A bear and two cubs pick through the bramble — the hedge’s late bounty, shared.', 5200, true);
            }
            if (dR < 11 || bv.t <= 0) { bv.state = 'flee'; audio.huff(); }
          } else if (bv.state === 'flee') {
            walkTo(mom, bv.spawn.x, bv.spawn.z, 3.4, 0);
            for (let i = 0; i < 2; i++) walkTo(cubs[i], bv.spawn.x + (i ? 2 : -2), bv.spawn.z - 1.5, 3.8, i + 1);
            if (Math.hypot(bv.spawn.x - tp.x, bv.spawn.z - tp.z) < 1.5) {
              bv.state = 'away'; bv.cd = 110 + Math.random() * 90;
              mom.g.visible = false;
              for (const c of cubs) c.g.visible = false;
            }
          }
        }
      }
      // ----- the old mine: adit and rails, a cart that still answers, bats at dusk -----
      {
        const mn = mine;
        const dM = Math.hypot(rider.pos.x - mn.mx, rider.pos.z - mn.mz);
        if (!mineSeen && dM < 14) {
          mineSeen = true;
          unlockAch('minedark');
          showToast('The adit stands open after all these years — the mountain keeps its dark for nobody now.', 5000, true);
        }
        const c = mn.cart;
        if (c.state === 'roll') {
          c.t = Math.min(1, c.t + dt / 1.4);
          const e = 1 - (1 - c.t) * (1 - c.t);
          const s = c.from + (c.to - c.from) * e;
          const cx = mn.ax + mn.dx * s, cz = mn.az + mn.dz * s;
          c.g.position.set(cx, terrainHeight(cx, cz) + 0.1, cz);
          c.s = s;
          if (c.t >= 1) c.state = 'parked';
        }
        const batOn = season !== 'winter' && lastDayLight > 0.08 && lastDayLight < 0.35 && dM < 90;
        batOp += ((batOn ? 0.9 : 0) - batOp) * Math.min(1, dt * 0.7);
        bats.mat.opacity = batOp;
        bats.group.visible = batOp > 0.02;
        if (bats.group.visible) {
          const tt = performance.now() * 0.001;
          for (let i = 0; i < bats.list.length; i++) {
            const sb = bats.list[i];
            const a = tt * sb.rate + sb.ph;
            const r = sb.rad + Math.sin(tt * 1.7 + sb.jit) * 2.5;
            sb.m.position.set(mn.ax + Math.cos(a) * r, mn.gy + 3 + Math.sin(tt * 2.3 + sb.jit) * 1.6 + Math.sin(tt * 5.7 + sb.ph) * 0.5, mn.az + Math.sin(a) * r);
            sb.m.rotation.y = -a;
            const flap = Math.sin(tt * 22 + sb.ph) * 0.9;
            sb.wings[0].rotation.z = -0.2 - flap;
            sb.wings[1].rotation.z = 0.2 + flap;
          }
        }
        if (!batSeen && batOp > 0.5 && dM < 45) {
          batSeen = true;
          unlockAch('batdusk');
          showToast('Bats stitch the dusk above the adit — quick, dark, and unhurried.', 5000, true);
        }
      }
      // ----- sky optics: the glory on the fog, lenticulars in the wind, the dawn roll -----
      {
        const dCliff = Math.hypot(rider.pos.x + 40, rider.pos.z + 300);
        // the glory only reads when the fog sea below is actually in view:
        // sample the sight-line from the eye to the fog bank opposite the sun
        let fogInView = true;
        {
          const sv0 = dayNight.sun.position.clone().sub(rider.pos);
          sv0.y = 0;
          if (sv0.lengthSq() > 0.001) sv0.normalize();
          for (let d = 24; d <= 180; d += 24) {
            const lx = rider.pos.x - sv0.x * d, lz = rider.pos.z - sv0.z * d;
            const ly = rider.pos.y + (12 - rider.pos.y) * (d / 180);
            if (terrainHeight(lx, lz) > ly + 1.5) { fogInView = false; break; }
          }
        }
        const spOn = fogbank.phase >= 1 && fogbank.phase <= 2 && fogbank.mix > 0.3 && dCliff < 70 && lastDayLight > 0.12 && lastDayLight < 0.5 && fogInView;
        spectreOp += ((spOn ? 0.85 : 0) - spectreOp) * Math.min(1, dt * 0.5);
        optics.mat.opacity = spectreOp;
        optics.m.visible = spectreOp > 0.02;
        if (spectreOp > 0.02) {
          const sv = dayNight.sun.position.clone().sub(rider.pos);
          sv.y = 0;
          if (sv.lengthSq() > 0.001) sv.normalize();
          // on the fog sea opposite the sun, seen from above — the true Brocken view
          optics.m.position.set(rider.pos.x - sv.x * 180, 12, rider.pos.z - sv.z * 180);
          optics.m.lookAt(rider.pos.x, rider.pos.y, rider.pos.z);
        }
        if (!spectreSeen && spectreOp > 0.5) {
          spectreSeen = true;
          unlockAch('brocken');
          showToast('Across the mist, a giant with your shape — and a ring of pale fire around its head.', 5200, true);
        }
        const lentOn = weather.type === 'none' && windStrength > 0.62 && lastDayLight > 0.3;
        lentOp += ((lentOn ? 0.8 : 0) - lentOp) * Math.min(1, dt * 0.3);
        optics.lentMat.opacity = lentOp;
        optics.lent.visible = lentOp > 0.02;
        if (lentOp > 0.02) {
          optics.lent.rotation.y += dt * 0.01;
          // drift out ahead of the rider, over the peak ring, so the saucers
          // are always where the wind made them — in view, not off-map
          const lx = rider.pos.x + Math.sin(rider.heading) * 700;
          const lz = rider.pos.z + Math.cos(rider.heading) * 700;
          optics.lent.position.x += (lx - optics.lent.position.x) * Math.min(1, dt * 0.6);
          optics.lent.position.z += (lz - optics.lent.position.z) * Math.min(1, dt * 0.6);
          optics.lent.position.y += (190 - optics.lent.position.y) * Math.min(1, dt * 0.6);
        }
        if (!lentSeen && lentOp > 0.5) {
          lentSeen = true;
          unlockAch('lenticular');
          showToast('Over the peaks the clouds sit still as poured glass — the wind runs through them and leaves.', 5000, true);
        }
        rollCd -= dt;
        if (!rollActive && rollCd <= 0 && lastDayLight > 0.1 && lastDayLight < 0.4 && weather.type === 'none' && windStrength > 0.45) {
          rollActive = true; rollT = 0;
          // cross in front of whoever is watching: perpendicular to facing
          rollFrom.set(rider.pos.x + Math.cos(rider.heading) * 340, 0, rider.pos.z - Math.sin(rider.heading) * 340);
          rollTo.set(rider.pos.x - Math.cos(rider.heading) * 340, 0, rider.pos.z + Math.sin(rider.heading) * 340);
        }
        if (rollActive) {
          rollT += dt / 70;
          optics.roll.rotation.y = rider.heading;   // long axis along the travel line
          optics.roll.position.set(
            rollFrom.x + (rollTo.x - rollFrom.x) * rollT,
            46 + Math.sin(rollT * Math.PI) * 6,
            rollFrom.z + (rollTo.z - rollFrom.z) * rollT);
          if (rollT >= 1) { rollActive = false; rollCd = 300; }
        }
        optics.rollMat.opacity += ((rollActive ? 0.85 : 0) - optics.rollMat.opacity) * Math.min(1, dt * 0.6);
        optics.roll.visible = optics.rollMat.opacity > 0.02;
        if (rollActive && optics.rollMat.opacity > 0.4) {
          if (!rollSeen) {
            rollSeen = true;
            unlockAch('gloryroll');
            showToast('A smooth white roll of cloud crosses the valley at dawn — the sky turning over in its sleep.', 5200, true);
          }
        }
      }
      // ----- migration: a V of geese crosses once per season, at first or last light -----
      {
        const migr = (season === 'spring' || season === 'autumn') && !migActive && !migDone[season] &&
          lastDayLight > 0.15 && lastDayLight < 0.6 && weather.type !== 'rain';
        if (migr) {
          migActive = true; migDone[season] = true; migT = 0; migSeen = false; migHonkT = 2.5;
          migZ = rider.pos.z + 45;
          migGroup.visible = true;
          audio.honk();
          showToast('Geese cross the valley in V — somebody up there is calling the roll.', 4600, true);
        }
        if (migActive) {
          migT += dt * 9;
          const span = WORLD.HALF + 60;
          const x = -span + migT;
          if (x > span) {
            migActive = false;
            migGroup.visible = false;
          } else {
            for (let i = 0; i < 7; i++) {
              const row = Math.ceil(i / 2), side = i % 2 ? 1 : -1;
              const bx = x - row * 2.6;
              const bz = migZ + side * row * 2.0 + Math.sin(performance.now() * 0.001 + i) * 0.4;
              const by = terrainHeight(bx, bz) + 20 + Math.sin(migT * 0.05 + i * 1.3) * 1.2;
              const b = migBirds[i];
              b.position.set(bx, by, bz);
              const flap = Math.sin(performance.now() * 0.012 + i * 0.9);
              b.children[1].rotation.z = -0.5 * flap;
              b.children[2].rotation.z = 0.5 * flap;
            }
            if (!migSeen && Math.hypot(rider.pos.x - migBirds[0].position.x, rider.pos.z - migBirds[0].position.z) < 120) {
              migSeen = true;
              unlockAch('migration');
            }
            migHonkT -= dt;
            if (migHonkT <= 0) { migHonkT = 4 + Math.random() * 3; audio.honk(); }
          }
        }
      }
      // winter play: the ice only glitters in daylight, and the ball only flies when thrown
      {
        const dayK = season === 'winter' ? Math.max(0, 1 - nightFactor * 1.6) : 0;
        sparkMat.opacity = dayK * (0.3 + 0.22 * Math.sin(performance.now() * 0.0013));
        sparks.visible = sparkMat.opacity > 0.02;
        if (snowBall > 0 && !ballFlight) {
          snowMesh.visible = true;
          snowMesh.scale.setScalar(0.35 + 0.65 * snowBall);
          snowMesh.position.set(
            rider.pos.x + Math.sin(rider.heading) * 0.9,
            rider.pos.y + 1.0,
            rider.pos.z + Math.cos(rider.heading) * 0.9);
        }
        if (ballFlight) {
          ballFlight.t += dt / 0.7;
          const k = Math.min(1, ballFlight.t);
          snowMesh.position.set(
            ballFlight.from.x + (ballFlight.to.x - ballFlight.from.x) * k,
            ballFlight.from.y + (ballFlight.to.y - ballFlight.from.y) * k + 3 * k * (1 - k),
            ballFlight.from.z + (ballFlight.to.z - ballFlight.from.z) * k);
          snowMesh.scale.setScalar(0.8);
          if (ballFlight.t >= 1) {
            const to = ballFlight.to;
            ballFlight = null;
            snowMesh.visible = false;
            const d = biscuit.group.position;
            if (Math.hypot(d.x - to.x, d.z - to.z) < 1.1) {
              audio.bark();
              biscuit.headPivot.rotation.x = 0.6;
              if (!snowDone) {
                snowDone = true;
                unlockAch('snowballer');
                showToast('Biscuit shakes himself dry, betrayed and delighted. That is a hit.', 4200, true);
              }
            }
          }
        }
      }
      // the pool's own sky: only on clear still nights, and it shimmers
      {
        const srVis = nightFactor > 0.55 && weather.type === 'none';
        starRefMat.opacity += ((srVis ? 0.75 : 0) - starRefMat.opacity) * Math.min(1, dt * 1.5);
        starRefs.visible = starRefMat.opacity > 0.02;
        if (srVis) {
          const pos = starRefGeo.attributes.position.array;
          for (let i = 0; i < STARREF_N; i++) {
            pos[i * 3 + 1] = POND.y - 0.04 + Math.sin(performance.now() * 0.002 + i * 1.7) * 0.012;
          }
          starRefGeo.attributes.position.needsUpdate = true;
          if (!stillDone && active().distanceTo(POND.x, POND.z) < 12 && rider.speed < 2.5) {
            stillT += dt;
            if (stillT > 20) {
              stillDone = true;
              unlockAch('stillwater');
              showToast('The pool keeps its own sky — every star in the valley has a twin under the water.', 5200, true);
            }
          } else stillT = Math.max(0, stillT - dt * 0.5);
        }
      }
      if (prevDayLight < 0.25 && lastDayLight >= 0.25) { audio.birdChirp(); setTimeout(() => audio.birdChirp(), 750); }
      if (lastDayLight > 0.55 && Math.random() < dt * 0.012) audio.birdChirp();
      prevDayLight = lastDayLight;
    }
    // ----- The Running Horse: first sighting on a clear deep night -----
    if (!constellationSeen && nightFactor > 0.8 && weather.type === 'none') {
      constellationSeen = true;
      try { localStorage.setItem('longRideHome.constellation', '1'); } catch (e) {}
      unlockAch('horseshow');
      showToast('Look up — the Horse runs the night sky, the Hound at his heel and the Lantern over the ridge. Someone, long ago, decided riders never ride alone in the dark.', 6500);
    }
    shootingStars.update(dt, nightFactor);
    // ----- meteor shower: rare midnight spectacle -----
    if (meteors.update(dt, nightFactor, active().pos)) {
      // a shower overhead is wasted on a face planted in the reins — cue the look-up
      const mv = new THREE.Vector3();
      camera.getWorldDirection(mv);
      showToast(mv.y < 0.25
        ? 'The sky opens — tilt your view up; the stars streak low and fast.'
        : 'The sky opens — a shower of falling stars!', 5000);
      unlockAch('starherder');
    }
    // ----- the comet: a rare night visitor, at most once every few nights -----
    {
      // detect the rising edge of full night: roll once per night
      if (prevNightFactor <= 0.55 && nightFactor > 0.55) {
        cometNightCooldown--;
        if (cometNightCooldown <= 0 && weather.type === 'none' && Math.random() < 0.4) {
          cometNightCooldown = 2 + Math.floor(Math.random() * 3);   // next window is 2-4 nights away
          comet.launch();
        }
      }
      prevNightFactor = nightFactor;
      const cometEvent = comet.update(dt, nightFactor);
      if (cometEvent === 'started') {
        showToast('A comet crosses the night sky — its tail longer than the road home.', 6000);
        unlockAch('cometwatch');
      }
    }
    // ----- the glowfield: the wolfwood's mushroom meadow breathes light after dark -----
    if (nightFactor > 0.5 && active().distanceTo(-180, 60) < 70) unlockAch('glowfield');
    updateCampfires(campsys, particles, dt, nightFactor);
    // the Wanderer's Camp great fire: banked glow by day, living blaze at night
    {
      const t = performance.now() * 0.001;
      camp.fireLight.intensity = (nightFactor > 0.3 ? 2.6 : 1.4) + Math.sin(t * 8 + 1.7) * 0.4 + Math.sin(t * 21) * 0.25;
      if (camp.discovered) camp.emberMat.emissiveIntensity = 0.7 + Math.sin(t * 6) * 0.25;
      // the wayshrine: once blessed, its rune breathes and the bowl keeps a faint glow
      if (shrine.blessed) {
        shrine.rune.material.opacity = 0.7 + Math.sin(t * 1.4) * 0.25;
        shrine.light.intensity = 0.8 + Math.sin(t * 2.1) * 0.2;
        if (shrine.coinGlow.material.opacity > 0) shrine.coinGlow.material.opacity = 0.6 + Math.sin(t * 3) * 0.2;
      }
      // the lantern festival strings: paper lanterns wake at dusk and breathe through the night
      for (const L of lanternFest.lanternMats) {
        L.mat.emissiveIntensity = 0.15 + nightFactor * (1.1 + Math.sin(t * 2.4 + L.phase) * 0.25);
      }
      // the sky mirror: at night the pool fills with drifting reflected stars and a moon-road
      skyMirror.starPoints.rotation.y += dt * 0.03;
      skyMirror.starMat.opacity = nightFactor * 0.95;
      skyMirror.starPoints.visible = nightFactor > 0.05;
      skyMirror.discMat.emissiveIntensity = 0.2 + nightFactor * 0.55;
      const mgA = t * 0.05;
      skyMirror.moonDisc.position.set(Math.cos(mgA) * 2.1, 0.8, Math.sin(mgA) * 2.1);
      skyMirror.moonDisc.material.opacity = nightFactor * (0.4 + Math.sin(t * 1.7) * 0.12);
      // the fallen star: the meteorite breathes heat — brighter at night, embers rising from the scar
      const starPulse = 0.5 + nightFactor * 0.9 + Math.sin(t * 1.9) * 0.25;
      fallenStar.meteMat.emissiveIntensity = starPulse;
      fallenStar.veinMat.emissiveIntensity = 0.4 + nightFactor * 0.8 + Math.sin(t * 2.6 + 1) * 0.2;
      fallenStar.light.intensity = 0.4 + nightFactor * 1.1 + Math.sin(t * 3.1) * 0.2;
      if (Math.random() < dt * (2 + nightFactor * 5)) {
        particles.emit(
          fallenStar.x + (Math.random() - 0.5) * 2.4, fallenStar.y + 0.8, fallenStar.z + (Math.random() - 0.5) * 2.4,
          (Math.random() - 0.5) * 0.4, 0.8 + Math.random() * 1.2, (Math.random() - 0.5) * 0.4,
          new THREE.Color(0xff8a40), 1.2 + Math.random(), -0.6);
      }
    }
    // ----- the Eldest Tree: ember-light in the hollow, fireflies gathering after dark -----
    {
      const flick = 0.85 + Math.sin(t * 5.3) * 0.1 + Math.sin(t * 13.7) * 0.05;
      eldest.light.intensity = nightFactor * 1.7 * flick;
      eldest.emberMat.opacity = nightFactor * 0.85 * flick;
      eldest.swarmMat.opacity = Math.min(0.9, Math.max(0, nightFactor - 0.35) * 1.15) * (0.8 + Math.sin(t * 2.3) * 0.2);
      eldest.swarm.visible = eldest.swarmMat.opacity > 0.02;
      if (eldest.swarm.visible) {
        const sp = eldest.swarmPos;
        for (let i = 0; i < eldest.swarmSeeds.length; i++) {
          const s = eldest.swarmSeeds[i];
          s.a += s.sp * dt;
          sp[i * 3] = Math.cos(s.a) * s.r;
          sp[i * 3 + 1] = s.y + Math.sin(t * 1.7 + s.ph) * 1.4;
          sp[i * 3 + 2] = Math.sin(s.a) * s.r;
        }
        eldest.swarm.geometry.attributes.position.needsUpdate = true;
      }
    }
    // ----- the Crystal Hollow: singing shards, glowworms, and a teal breath of light -----
    {
      touchPulse = Math.max(0, touchPulse - dt * 0.45);
      // under a high aurora the crystals answer: brighter, slower, shedding sparks
      const auroraUp = nightFactor > 0.6;
      const cbase = (hollow.touched ? 0.28 : 0.1) + nightFactor * 1.05 + touchPulse * 1.4 + (auroraUp ? 0.3 + Math.sin(t * 0.9) * 0.12 : 0);
      if (auroraUp && !auroraResNotified) {
        auroraResNotified = true;
        showToast("The northern lights are up — the hollow's crystals answer, brighter and slower.", 5000);
      }
      if (auroraUp && Math.random() < dt * 1.5) {
        particles.emit(hollow.x + (Math.random() - 0.5) * 6, hollow.y + 1, hollow.z + (Math.random() - 0.5) * 6, 0, 0.8 + Math.random(), 0, new THREE.Color(0x8affd8), 1.6, -0.3);
      }
      for (const c of hollow.crystals) {
        c.mat.emissiveIntensity = cbase * (0.75 + Math.sin(t * 1.3 + c.phase) * 0.25);
      }
      hollow.pool.material.emissiveIntensity = 0.2 + nightFactor * 0.5 + touchPulse * 0.8;
      hollow.light.intensity = (nightFactor * 1.5 + touchPulse * 2.0) * (0.85 + Math.sin(t * 1.7) * 0.15);
      const wtarget = nightFactor > 0.3 ? 0.75 : 0;
      hollow.wormMat.opacity += (wtarget * (0.7 + Math.sin(t * 2.1) * 0.3) - hollow.wormMat.opacity) * Math.min(1, dt * 1.2);
      hollow.worms.visible = hollow.wormMat.opacity > 0.02;
      if (hollow.worms.visible) {
        const wp = hollow.wormPos;
        for (let i = 0; i < hollow.wormSeeds.length; i++) {
          const s = hollow.wormSeeds[i];
          wp[i * 3] = s.x + Math.sin(t * s.sp + s.ph) * 1.6;
          wp[i * 3 + 1] = s.y + Math.sin(t * s.sp * 1.4 + s.ph * 2) * 0.8;
          wp[i * 3 + 2] = s.z + Math.cos(t * s.sp * 0.8 + s.ph) * 1.6;
        }
        hollow.worms.geometry.attributes.position.needsUpdate = true;
      }
    }
    updateLanterns(dt, t);
    updateGlowShrooms(glowShrooms, dt, nightFactor);
    updateBellTower(bellTower, dt);
    dragonflies.update(dt, dn.dayLight, season === 'summer');
    motes.update(dt, t, active().pos, dn.dayLight);
    // lightning: flash + a visible bolt striking somewhere out in the storm, then thunder rolls in
    const prevFlash = storm.flashT;
    storm.update(dt, weather.intensity, () => audio.thunder());
    // hail rides the same storm: summer only, and only when the rain gets hard
    const hailGate = (season === 'summer' && weather.type === 'rain' && weather.intensity > 0.55 && state.mode !== 'title')
      ? Math.min(1, (weather.intensity - 0.55) / 0.45) : 0;
    hail.update(dt, active().pos, hailGate);
    if (hailGate > 0.3) {
      hailSeenT += dt;
      if (!hailSeen && hailSeenT > 2.5) {
        hailSeen = true;
        unlockAch('hail');
        showToast('Beads of ice rattle off the road and skip — the storm is chewing the ground.', 5200, true);
      }
    }
    if (storm.flashT > 0 && prevFlash <= 0) {
      // a new strike just began — put the bolt a safe distance from the rider
      const a = Math.random() * Math.PI * 2;
      const d = 180 + Math.random() * 220;
      const sx = active().pos.x + Math.cos(a) * d;
      const sz = active().pos.z + Math.sin(a) * d;
      bolt.strike(sx, sz);
      // sometimes the strike finds a tree, and the scar stays in the valley
      if (Math.random() < 0.3 && scorchNearest(sx, sz)) {
        unlockAch('strucktree');
        showToast('Lightning took a tree out in the storm — it will stand black and bare, a marker the valley keeps.', 5600, true);
      }
    }
    bolt.update(dt);

    // ----- lanterns: light up at dusk/night, or when you ride close -----
    let allLit = true;
    for (const l of roadLanterns) {
      const near = active().distanceTo(l.x, l.z) < 6;
      if ((dn.nightFactor > 0.35 || near) && !l.lit) {
        l.lit = true;
        l.glass.material.emissive.setHex(0xffaa55);
        l.glass.material.emissiveIntensity = 1;
        l.light.intensity = 1.4;
        particles.burst(new THREE.Vector3(l.x + 0.8, terrainHeight(l.x, l.z) + 3, l.z), new THREE.Color(0xffaa55), 10, 2, 0.7, 0);
        audio.chime();
      }
      if (l.lit) {
        // gentle flicker
        l.light.intensity = 1.3 + Math.sin(t * 11 + l.x) * 0.18;
        l.glowT = 1;
      } else allLit = false;
      // ----- crimes: knocking a lit lantern off its post at night -----
      if (l.lit && !l.smashed && active().distanceTo(l.x, l.z) < 2.2 && Math.abs(active().speed) > 10) {
        l.smashed = true;
        l.lit = false;
        l.glass.material.emissiveIntensity = 0;
        l.light.intensity = 0;
        particles.burst(new THREE.Vector3(l.x + 0.8, terrainHeight(l.x, l.z) + 2.95, l.z), new THREE.Color(0xffcc60), 16, 4, 0.8, 3);
        audio.thunder();   // a glassy crash stand-in
        addWanted(1, 'You knock a lit lantern off its post. The village will hear that break.');
      }
    }
    if (roadLanterns.length > 0 && allLit) unlockAch('lamplighter');

    // ----- crimes: howling inside the village after dark -----
    if (nightFactor > 0.5 && wolfMode && wanted === 0 && crimeCooldown <= 0) {
      const dv = Math.hypot(active().pos.x, active().pos.z - 300);
      if (dv < 55 && wolfCtl.howlT > 1.8) {
        addWanted(1, 'Your howl rolls through Emberstead\'s streets. Curtains twitch. Wrong house, rider.');
      }
    }

    // snow caps fade with snow weather; coat gets a wet sheen in rain
    // seasons ease in frame by frame: canopies, meadow tint, and winter snow
    const treeCols = SEASON_TREES[season];
    for (let i = 0; i < trees.leafMats.length; i++) {
      trees.leafMats[i].color.lerp(_seasonCol.setHex(treeCols[i]), Math.min(1, dt * 1.5));
    }
    const mSpec = SEASON_MEADOW[season];
    meadowAmt += ((mSpec ? mSpec.amt : 0) - meadowAmt) * Math.min(1, dt * 0.9);
    if (meadowBase && Math.abs(meadowAmt - lastMeadowAmt) > 0.015) {
      lastMeadowAmt = meadowAmt;
      const marr = meadow.instanceColor.array;
      if (mSpec) _seasonCol.setHex(mSpec.c);
      for (let i = 0; i < marr.length; i += 3) {
        marr[i]     = meadowBase[i]     + (_seasonCol.r - meadowBase[i])     * meadowAmt;
        marr[i + 1] = meadowBase[i + 1] + (_seasonCol.g - meadowBase[i + 1]) * meadowAmt;
        marr[i + 2] = meadowBase[i + 2] + (_seasonCol.b - meadowBase[i + 2]) * meadowAmt;
      }
      meadow.instanceColor.needsUpdate = true;
    }
    if (lastDayT >= 0 && dayNight.time < lastDayT - 0.5) {
      rideDays++;
      try { localStorage.setItem('longRideHome.days', String(rideDays)); } catch (e) {}
      if (rideDays === 7) {
        unlockAch('weekroad');
        showToast('Seven days on the road — the valley is starting to know your horse.', 5200);
      }
      // the calf's growth milestones, read off the same day counter
      const cStage = rideDays >= 11 ? 2 : rideDays >= 5 ? 1 : 0;
      if (cStage > calfStage) {
        calfStage = cStage;
        if (cStage === 2) unlockAch('calfgrown');
        // the day turns at midnight, the same moment the night-sky witnesses fire —
        // wait for the toast line to go quiet, or the calf's news is clobbered unseen
        const msg = cStage === 1
          ? 'The calf that trailed the herd has put a week of miles on — it keeps pace with the old ones now.'
          : 'The little one that stumbled at the herd\'s edge stands nearly as tall as the old bull. Ten days on the road, and the valley raised it while you rode.';
        let tries = 0;
        const attempt = () => {
          if (toastEl.style.opacity === '1' && tries < 20) { tries++; setTimeout(attempt, 1500); return; }
          showToast(msg, cStage === 1 ? 5200 : 6200, true);
        };
        setTimeout(attempt, 7000);
      }
    }
    lastDayT = dayNight.time;
    // every fourth day on the road, the valley turns on its own
    if (rideDays - seasonAnchorDay >= 4) {
      seasonAnchorDay = rideDays;
      try { localStorage.setItem('longRideHome.seasonAnchor', String(seasonAnchorDay)); } catch (e) {}
      const nextSeason = SEASON_ORDER[(SEASON_ORDER.indexOf(season) + 1) % SEASON_ORDER.length];
      setSeason(nextSeason, false, SEASON_LINES[nextSeason]);
      unlockAch('seasonturn');
    }
    // after the last chapter, Grandpa is on the porch the story left him on
    if (!grandpaOut && state.chapter >= STORY.chapters.length - 1) {
      grandpaOut = true;
      grandpaNpc = makeNPC(village.grandpa.x + 2.5, village.grandpa.z + 3, 0x8a8078);
    }
    seasonSnowMix += ((season === 'winter' ? 1 : 0) - seasonSnowMix) * Math.min(1, dt * 0.35);
    if (season !== 'winter' && seasonSnowMix < 0.005) seasonSnowMix = 0;
    if (!firstSnowSeen && seasonSnowMix > 0.5 && snowMixPrev <= 0.5 && state.mode !== 'title') {
      firstSnowSeen = true;
      try { localStorage.setItem('longRideHome.firstSnow', '1'); } catch (e) {}
      unlockAch('firstsnow');
      showToast('The year’s first snow — the valley goes quiet the way a room does when news arrives.', 5600, true);
    }
    snowMixPrev = seasonSnowMix;
    // snow rollers need deep winter and a wind: falling snow or a blizzard's gust
    const rollersGated = season === 'winter' && seasonSnowMix > 0.5 &&
      (weather.type === 'snow' || blizzard.active > 0);
    rollers.update(dt, rollersGated);
    // the wind's drums: first roller grown big enough to read, seen up close
    if (!rollerSeen && rollersGated && state.mode !== 'title') {
      for (const o of rollers.list) {
        if (o.r > 0.42 && Math.hypot(o.x - rider.pos.x, o.z - rider.pos.z) < 45) {
          rollerSeen = true;
          unlockAch('snowroller');
          showToast('The wind is rolling the fresh snow into drums — they grow as they go, heavy and round, and the field wears a seam of them.', 5200, true);
          break;
        }
      }
    }
    // tumbleweeds need dry ground and a passing gust front: summer or autumn,
    // with the gust wave high over the rider's patch of the field
    const tweedsGated = (season === 'summer' || season === 'autumn') &&
      gustAt(rider.pos.x, rider.pos.z, t) > 0.78 && state.mode !== 'title';
    tweeds.update(dt, tweedsGated);
    // the skater only lives when the river is truly frozen and the rider is near
    skater.update(dt, season === 'winter' && seasonSnowMix > 0.6);
    riverSteam.update(dt, t, seasonSnowMix > 0.6, dayNight.sunY, rider.pos);
    // the valley keeps a diary: one postcard a day, filed by the dusk itself —
    // the view you were riding through, stamped with the day number, no button
    if (state.mode !== 'title' && !photoMode && !wolfMode &&
        dayNight.time > 0.68 && dayNight.time < 0.76 && postcardDay !== rideDays) {
      postcardDay = rideDays;
      capturePhoto(true, 'Day ' + rideDays + ' · ' + placeCaption());
      unlockAch('postcard');
      showToast('A postcard from the road — Day ' + rideDays + ' is filed in your gallery. (Y)', 4200);
    }
    waterfall.setIce(seasonSnowMix);
    steamingPot.update(dt, nightFactor, seasonSnowMix, t);
    kite.update(dt, rider.pos, rider.speed, t);
    for (const c of cairns) c.update(dt);
    if (duckFeedT > 0) duckFeedT -= dt;
    ducks.update(dt, seasonSnowMix, nightFactor, duckFeedT > 0 ? { x: duckFeedPos.x, z: duckFeedPos.z, t: duckFeedT } : null, rider.pos);
    if (ducks.startledEvent) {
      ducks.startledEvent = false;
      if (!achUnlocked.has('duckscatter')) {
        unlockAch('duckscatter');
        showToast('Feathers off your bow: the family paddles the hurry, mother first, ducklings in her wake.', 5200, true);
      }
    }
    if (duckFeedT > 0) {
      const dm = ducks.members[0].g.position;
      if (Math.hypot(dm.x - duckFeedPos.x, dm.z - duckFeedPos.z) < 4) duckSettleT += dt; else duckSettleT = 0;
      if (duckSettleT > 4 && !duckBreadSeen) {
        duckBreadSeen = true;
        unlockAch('duckbread');
        showToast('The line becomes a cluster: mother first, ducklings folded in close, heads down at the crumbs. The river has a keeper now.', 5200, true);
      }
    } else duckSettleT = 0;
    // the duck family answers in their own voice when the rider rides by
    if (nightFactor < 0.3 && weather.type !== 'rain' && Math.random() < dt * 0.1) {
      const dm = ducks.members[0].g.position;
      if (active().distanceTo(dm.x, dm.z) < 26) audio.quack();
    }
    beaver.update(dt, rider.pos, t, (x, z) => {
      if (Math.hypot(rider.pos.x - x, rider.pos.z - z) < 45) audio.splash(0.7);
    });
    if (!beaver.met && Math.hypot(rider.pos.x - 17.9, rider.pos.z - 60) < 10) {
      beaver.met = true;
      unlockAch('beaver');
      showToast('A lodge of crossed branches, and a flat tail-slap for your trouble — the beaver means no harm.', 5200);
    }
    // cold air makes the horse's breath visible
    if (seasonSnowMix > 0.3 || blizzard.active > 0) {
      breathT -= dt;
      if (breathT <= 0) {
        breathAnchor.getWorldPosition(_breathPos);
        _breathDir.set(Math.sin(rider.heading), 0.15, Math.cos(rider.heading)).normalize();
        breath.spawn(_breathPos, _breathDir, 2 + (Math.random() < 0.4 ? 1 : 0));
        breathT = 2.4 + Math.random() * 2.6;
        unlockAch('frostbreath');
      }
    }
    breath.update(dt);
    updateBestiary();
    flags.update(dt, t, 0.5 + weather.gust);
    if (!flags.met) {
      const df = Math.hypot(rider.pos.x - flags.mid.x, rider.pos.z - flags.mid.z);
      if (df < 14) {
        flags.met = true;
        unlockAch('flags');
        showToast('Prayer flags snap in the wind above the cliffs — someone has been asking the sky for safe roads for a very long time.', 5200);
      }
    }
    if (!ducks.met && ducks.members[0].g.visible) {
      const dm = ducks.members[0].g.position;
      if (Math.hypot(rider.pos.x - dm.x, rider.pos.z - dm.z) < 9) {
        ducks.met = true;
        unlockAch('ducklings');
        showToast('A mother duck leads three ducklings in single file across the river.', 4600);
      }
    }
    if (!steamingPot.met) {
      const dPot = Math.hypot(rider.pos.x - steamingPot.x, rider.pos.z - steamingPot.z);
      if (dPot < 16) { steamingPot.met = true; showToast('A breath of warm air rises out of the west hills — steam standing in the cold.'); }
    }
    // stargaze: constellations fade in on nights while the rider looks up
    const sgTarget = stargaze && nightFactor > 0.45 ? 1 : 0;
    sgMix += (sgTarget - sgMix) * Math.min(1, dt * 2.2);
    sgPitch += ((stargaze && !photoMode ? 0.5 : 0) - sgPitch) * Math.min(1, dt * 3);
    // stargaze turns the night into a timelapse: the dome wheels and the named
    // constellations ride the same wheel, so the patterns hold together
    sgSpin += ((stargaze && nightFactor > 0.45 ? 0.1 : 0) - sgSpin) * Math.min(1, dt * 1.2);
    dayNight.spinRate = 0.01 + sgSpin;
    sgGroup.rotation.y += dt * dayNight.spinRate;
    if (sgMix > 0.01) {
      sgGroup.visible = true;
      sgGroup.userData.starMat.opacity = sgMix * 0.95;
      for (const ch of sgGroup.children) {
        if (ch.isLineSegments) ch.material.opacity = sgMix * 0.5;
      }
      for (const sm of sgGroup.userData.labels) sm.opacity = sgMix * 0.9;
    } else {
      sgGroup.visible = false;
    }
    // holding a gaze on a constellation names it, one by one
    if (stargaze && nightFactor > 0.45 && sgMix > 0.5) {
      const fwd = camera.getWorldDirection(_sgFwd);
      let namedN = 0;
      for (const c of CONSTELLATIONS) {
        if (c.named) { namedN++; continue; }
        // the sky wheels under stargaze, so the gaze check rides the rotation
        _sgRot.copy(c.dirVec).applyAxisAngle(_sgUp, sgGroup.rotation.y);
        if (fwd.dot(_sgRot) > 0.9) {
          c.dwell += dt;
          if (c.dwell > 1.2) {
            c.named = true;
            c.paint(c.name);
            namedN++;
            audio.chime();
            if (navigator.vibrate) navigator.vibrate(20);   // the naming tick on phones
            showToast('You name it ' + c.name + '. (' + namedN + '/' + CONSTELLATIONS.length + ')');
            try { localStorage.setItem('longRideHome.stars', JSON.stringify(CONSTELLATIONS.filter(k => k.named).map(k => k.name))); } catch (e) {}
            if (namedN === CONSTELLATIONS.length) {
              unlockAch('skyward');
              showToast('The whole sky is read — every pattern overhead carries a name now.');
            }
          }
        } else {
          c.dwell = Math.max(0, c.dwell - dt * 2);
        }
      }
    }
    if (!sgHinted && nightFactor > 0.5 && state.mode !== 'title') {
      sgHinted = true;
      try { localStorage.setItem('longRideHome.stargazeHint', '1'); } catch (e) {}
      showToast('The stars are out. Press K to read the night sky.');
    }
    if (season !== 'winter' && snowmen.length) {
      for (const sm of snowmen) scene.remove(sm);
      snowmen.length = 0;
      showToast('The snowmen melt into the thaw.');
    }
    // winter river ice: the glazed river is a skate — weak grip, long glide
    if (!wolfMode) {
      const onIce = seasonSnowMix > 0.6 &&
        Math.abs(rider.pos.x - riverCenterX(rider.pos.z)) < 10 &&
        terrainHeight(rider.pos.x, rider.pos.z) < WORLD.WATER_LEVEL + 1.5;
      rider.ice = onIce ? 0.16 : 1;
      if (onIce) {
        if (!iceSkated) {
          iceSkated = true;
          try { localStorage.setItem('longRideHome.icedSkate', '1'); } catch (e) {}
          showToast('The river is a mirror of ice — you glide.');
        }
        if (Math.abs(rider.speed) > 8) {
          unlockAch('skater');
          iceAcc += dt;
          if (iceAcc > 0.22) {
            iceAcc = 0;
            particles.burst(new THREE.Vector3(rider.pos.x, rider.pos.y + 0.15, rider.pos.z), new THREE.Color(0xdfeef6), 5, 1.8, 0.5, 0.7);
          }
        }
      }
    }
    dressing.autumn.visible = season === 'autumn';
    dressing.spring.visible = season === 'spring';
    dressing.summer.visible = season === 'summer';
    dressing.winter.visible = season === 'winter';
    horse.scarf.visible = seasonSnowMix > 0.4;
    // riding at speed kicks up what the season leaves lying: leaves, then petals
    kickAcc += dt;
    if (kickAcc > 0.3 && active().speed > 9) {
      const pl2 = active();
      if (season === 'autumn' && Math.hypot(pl2.pos.x + 180, pl2.pos.z - 60) < 110) {
        kickAcc = 0;
        particles.burst(new THREE.Vector3(pl2.pos.x, pl2.pos.y + 0.4, pl2.pos.z), new THREE.Color(0xb06a28), 8, 1.6, 0.9, 0.8);
      } else if (season === 'spring' && Math.hypot(pl2.pos.x - 60, pl2.pos.z - 220) < 80) {
        kickAcc = 0;
        particles.burst(new THREE.Vector3(pl2.pos.x, pl2.pos.y + 0.5, pl2.pos.z), new THREE.Color(0xf5c8d8), 8, 1.4, 1.1, 0.7);
      }
    }
    const snowMix = Math.max(weather.type === 'snow' ? weather.intensity : 0, seasonSnowMix);
    if (Math.abs(snowMix - lastSnowMix) > 0.04) {
      lastSnowMix = snowMix;
      updateTerrainSnow(terrainMesh, snowMix);
      for (const m of snowRoofMats) m.color.copy(m.userData.baseCol).lerp(SNOW_WHITE, snowMix * 0.85);
      reeds.setFrost(snowMix);
      tuftMat.color.copy(tuftMat.userData.baseCol).lerp(C_TUFT_WINTER, snowMix * 0.85);
      // trodden surfaces take a dusting, not a burial: roads and fence wood stay
      // legible as road and fence, but read as winter under full snow cover
      roadMat.color.copy(roadMat.userData.baseCol).lerp(SNOW_WHITE, snowMix * 0.55);
      fenceMat.color.copy(fenceMat.userData.baseCol).lerp(SNOW_WHITE, snowMix * 0.5);
    }
    const snowTarget = Math.max(weather.type === 'snow' ? weather.intensity * 0.95 : 0, seasonSnowMix * 0.75);
    snowMat.opacity += (snowTarget - snowMat.opacity) * Math.min(1, dt * 0.6);
    const wetTarget = weather.type === 'rain' ? weather.intensity : 0;
    wetLevel += (wetTarget - wetLevel) * Math.min(1, dt * 0.4);
    const dustTarget = weather.type === 'snow' ? 1 : 0;
    dustLevel += (dustTarget - dustLevel) * Math.min(1, dt * (weather.type === 'snow' ? 0.06 : 0.12));
    if (horse._matCoat) {
      const c = COATS[currentCoat];
      const base = new THREE.Color(c.coat);
      base.lerp(new THREE.Color(0x1a1410), wetLevel * 0.45);       // darken when wet
      base.lerp(new THREE.Color(0xdfe6ea), dustLevel * 0.35);      // dusted white while it snows
      horse._matCoat.color.copy(base);
      horse._matCoat.shininess = undefined;   // Lambert has no shininess; use emissive sheen instead
      horse._matCoat.emissive.setScalar(wetLevel * 0.06);
    }
    if (!updateDogFetch(dt)) updateDog(biscuit, dt, active().pos, nightFactor, digT > 0);
    // Biscuit digs: walking with you, he stops now and then to dig
    {
      const moved = biscuit.group.position.distanceTo(digPrev);
      digPrev.copy(biscuit.group.position);
      if (digT > 0) {
        digT -= dt;
        if (digT <= 0 && !buried) spawnTreasure(biscuit.group.position.x + 0.8, biscuit.group.position.z + 0.8);
      } else if (dogFollowing && moved > 0.02 && !buried && foundTreasures.size < TREASURES.length && Math.random() < dt / 26) {
        digT = 2.4;
      }
      if (buried) {
        buried.mesh.rotation.y += dt * 0.8;
        if (active().distanceTo(buried.mesh.position.x, buried.mesh.position.z) < 2.2) collectTreasure();
      }
    }
    stepStone(dt);
    particles.update(dt);
    audio.updateHooves(dt, active().speed, input_gallop_flag);
    audio.setWind(active().speed, input_gallop_flag);

    // hoof dust / rain splashes while moving
    if (Math.abs(active().speed) > 3) {
      dustTimer -= dt;
      if (dustTimer <= 0) {
        dustTimer = Math.abs(active().speed) > 16 ? 0.05 : 0.14;
        const back = new THREE.Vector3(
          active().pos.x - Math.sin(active().heading) * 1.4,
          active().pos.y + 0.2,
          active().pos.z - Math.cos(active().heading) * 1.4
        );
        if (weather.type === 'rain') {
          particles.burst(back, RAIN_SPLASH, 3, 1.6, 0.35, 6);
        } else {
          particles.emit(
            back.x + (Math.random() - 0.5), back.y, back.z + (Math.random() - 0.5),
            (Math.random() - 0.5) * 1.2, 0.8 + Math.random(), (Math.random() - 0.5) * 1.2,
            DUST_COLOR, 0.7 + Math.random() * 0.5, 0.4);
        }
      }
    }

    // rain thunder ambience
    if (weather.type === 'rain') {
      thunderTimer -= dt;
      if (thunderTimer <= 0) {
        thunderTimer = 9 + Math.random() * 18;
        audio.thunder();
      }
      wasRaining = true;
    }

    // ----- rainbow: rises when rain clears in daylight, fades when it rains again or night falls -----
    if (wasRaining && weather.type === 'none' && weather.intensity < 0.15) {
      wasRaining = false;
      if (lastDayLight > 0.25) {
        rainbow.appear();
        unlockAch('afterglow');
        showToast('A great bow of light rises over the valley.', 4500);
      } else if (lastDayLight < 0.15 && Math.cos(dayNight.moonPhase * Math.PI * 2) > 0.9 && Math.random() < 0.6) {
        rainbow.appearMoon();
        unlockAch('moonbow');
        showToast("A moonbow — the rain's memory drawn in pale light, where the sun set.", 5200, true);
      }
    }
    // sun-shower bow: the afterglow waits for rain to clear; this one rises
    // while the shower is still falling and the sun still standing
    if (!rbCell && showerCell.active && showerCell.op > 0.35 && showerCell.dist < 160 && lastDayLight > 0.3) {
      rbCell = showerCell;
      rainbow.appear();
      unlockAch('showerbow');
      showToast('A bow inside the shower — the sun still standing, the rain still falling, the sky bending between them.', 5200, true);
    }
    if (rbCell && (!showerCell.active || showerCell.op < 0.15 || showerCell.dist > 220)) {
      rainbow.fade();
      rbCell = null;
    }
    if (weather.type === 'rain' || (lastDayLight < 0.15 && !rainbow.moon) || (lastDayLight > 0.2 && rainbow.moon)) rainbow.fade();
    rainbow.update(dt, camera, active().pos, dayNight.time * Math.PI * 2);
    if (rainbow.alpha > 0.6 && rainbow.doubleFlag && !rainbow.doubleToast) {
      rainbow.doubleToast = true;
      unlockAch('doublebow');
      showToast('Two bows — the second fainter, its colors in reverse, with a dark band of sky between them.', 5200, true);
    }

    // ----- foxes: out at dawn and dusk -----
    const dawnDusk = Math.max(0, 1 - Math.abs(lastDayLight - 0.45) / 0.35); // peaks around low golden sun
    foxes.update(dt, t, lastDayLight > 0.1 ? dawnDusk : 0, active().pos);
    pheas.update(dt, t, active().pos);
    badgers.update(dt, t, lastDayLight > 0.1 ? dawnDusk : 0, active().pos);
    moose.update(dt, t, lastDayLight > 0.1 ? dawnDusk : 0, active().pos);
    lynxes.update(dt, t, lastDayLight > 0.1 ? dawnDusk : 0, active().pos);
    storks.update(dt, t, lastDayLight > 0.1 ? dawnDusk : 0, active().pos, season);
    bisonHerd.calfGrowth = Math.min(1, Math.max(0, (rideDays - 1) / 10));
    bisonHerd.wantGrad = rideDays >= 14;
    bisonHerd.update(dt, t, active().pos, season);
    if (bisonHerd.staring && !bisonSeen) bisonHerd.onWitness();
    if (bisonHerd.graduated && !gradSeen) {
      gradSeen = true;
      unlockAch('calfleaves');
      showToast('The grown calf leaves the herd\'s edge — it runs with the bulls now, and the valley raised it while you rode.', 6200, true);
    }
    sunflowers.update(dt, t, season, weather.type, dayNight);
    const dv = devil.update(dt, t, season, lastDayLight, weather.type, active().pos);
    if (dv !== false && dv < 26 && !devilSeen) {
      devilSeen = true;
      unlockAch('devil');
      showToast('A column of dust walks the meadow without hurry — a dust devil, leaning into the wind with grit trailing behind it.', 5600, true);
    }
    hotspring.update(dt, season, dayNight.nightFactor, windStrength);
    frost.update(dt, (season === 'winter' && dayNight.nightFactor > 0.25) ? 1 : 0, active().pos);
    {
      const md = Math.hypot(active().pos.x - MIRAGE_C.x, active().pos.z - MIRAGE_C.z);
      mirageD = md;
      const want = (season === 'summer' && lastDayLight > 0.55 && md > 25 && md < 320) ? 1 : 0;
      mirageOp += (want - mirageOp) * Math.min(1, dt * 1.5);
      const shim = 0.75 + 0.25 * Math.sin(t * 7.3) * Math.sin(t * 3.1 + 1.2);
      mirageG.visible = mirageOp > 0.02;
      if (mirageG.visible) {
        for (let i = 0; i < mirageMats.length; i++) {
          mirageMats[i].opacity = mirageOp * mirageBase[i] * shim;
        }
        mirageG.rotation.y = Math.sin(t * 0.7) * 0.02;
      }
      if (mirageOp > 0.5 && md < 90 && !mirageSeen && state.mode !== 'title') {
        mirageSeen = true;
        unlockAch('mirage');
        showToast('Pale water lies on the far ground — a lake over the south basin. Ride closer and it is only light and heat.', 5600, true);
      }
    }
    if (frost.level > 0.6 && !frostSeen && state.mode !== 'title') {
      frostSeen = true;
      unlockAch('frostsmoke');
      showToast('The river breathes on the cold night — low smoke leaning downwind off the open water.', 5200, true);
    }
    shelf.update(dt, storm.active, weather.intensity, active().pos);
    virga.update(dt, weather.intensity, active().pos);
    mammatus.update(dt, t, storm.active, weather.intensity, active().pos);
    diamond.update(dt, t, season, dayNight.nightFactor, weather.type, active().pos);
    if (!diaSeen && diamond.op > 0.3) {
      diaSeen = true;
      unlockAch('diamond');
      showToast('The cold air is coming down in diamonds — star-sleet, ice crystals catching the lantern light out of a clear winter night.', 5600, true);
    }
    sunpillar.update(dt, t, lastDayLight, weather.type === 'none' && fogbank.phase === 0, dayNight.sun.position, active().pos);
    if (!spSeen && sunpillar.op > 0.3) {
      spSeen = true;
      unlockAch('sunpillar');
      showToast('A column of light stands straight up from the horizon — the cold air stacking the low sun into a pillar.', 5600, true);
    }
    moonRing.update(dt, t, dayNight.nightFactor, weather.type === 'none' && fogbank.phase === 0,
      (1 + Math.cos(dayNight.lunarDay * Math.PI * 2)) / 2, dayNight.moon.position, camera.position);
    if (!mhSeen && moonRing.op > 0.3 && (moonWitnessTick = (moonWitnessTick + 1) % 10) === 0 &&
        sightClear(dayNight.moon.position)) {
      mhSeen = true;
      unlockAch('moonhalo');
      showToast('A thin silver ring settles around the moon — the cold air drawing a hoop of bent light.', 5600, true);
    }
    moonDogs.update(dt, t, dayNight.nightFactor, weather.type === 'none' && fogbank.phase === 0,
      (1 + Math.cos(dayNight.lunarDay * Math.PI * 2)) / 2, dayNight.moon.position, camera.position, rideDays);
    if (!mdSeen && moonDogs.op > 0.22 && (moonWitnessTick = (moonWitnessTick + 1) % 10) === 0 &&
        sightClear(dayNight.moon.position)) {
      mdSeen = true;
      unlockAch('moondogs');
      showToast('Two faint lights stand at the moon’s sides, hound at either hand — the cold air doubling it.', 5600, true);
    }
    greenFlash.update(dt, weather.type === 'none' && fogbank.phase === 0, dayNight, camera.position);
    if (!gfSeen && greenFlash.op > 0.45) {
      // witness means facing the horizon the sun left — a 30-degree cone on
      // its azimuth — and the point actually in view: from a village street
      // the flash really can sit behind a roof, and a toast claiming the
      // sight would be a lie. One raycast every few frames while it lasts.
      const _f = new THREE.Vector3();
      camera.getWorldDirection(_f);
      const _s = new THREE.Vector3(dayNight.sun.position.x, 0, dayNight.sun.position.z).normalize();
      if (_f.dot(_s) > 0.86 && (gfRayTick = (gfRayTick + 1) % 6) === 0) {
        // setFromCamera, not set(): sprite raycasts read raycaster.camera
        const _ndc = greenFlash.mesh.position.clone().project(camera);
        if (Math.abs(_ndc.x) < 1 && Math.abs(_ndc.y) < 1 && _ndc.z < 1) {
          const _rc = new THREE.Raycaster();
          _rc.setFromCamera(new THREE.Vector2(_ndc.x, _ndc.y), camera);
          const _dist = camera.position.distanceTo(greenFlash.mesh.position);
          // hidden pools and parked meshes must not count as occluders — the
          // raycaster walks straight through anything invisible
          const _blocked = _rc.intersectObject(scene, true).some(h => {
            if (h.object === greenFlash.mesh) return false;
            for (let o = h.object; o; o = o.parent) if (!o.visible) return false;
            const m = h.object.material;
            if (m && m.opacity !== undefined && m.opacity < 0.5) return false;   // glows and mist do not hide a star
            return h.distance < _dist - 5;
          });
          if (!_blocked) {
            gfSeen = true;
            unlockAch('greenflash');
            gfToastPending = true;   // announced after the flash, so the toast never covers the moment
          }
        }
      }
    }
    if (gfToastPending && greenFlash.timer < 0) {
      gfToastPending = false;
      showToast('One green point where the sun stood a moment after leaving — the sky kept the last of the light.', 5600, true);
    }
    if (greenFlash.timer < 0) gfSeen = false;   // one flash per sunset; reset for the next
    showerCell.update(dt, weather.type === 'none' && fogbank.phase === 0 && season !== 'winter', active().pos, camera.position);
    if (!shSeen && showerCell.active && showerCell.op > 0.25 && showerCell.dist < 55) {
      shSeen = true;
      unlockAch('shower');
      showToast('You rode straight through the middle of a passing shower — dry a minute ago, rain now, and blue sky behind it.', 5600, true);
    }
    if (!mamSeen && mammatus.op > 0.3) {
      mamSeen = true;
      unlockAch('mammatus');
      showToast("Pouches hang beneath the storm's cloud base, sagging slow as honey over the west — the sky's underbelly showing.", 5600, true);
    }
    if (!virSeen && virga.op > 0.25) {
      virSeen = true;
      unlockAch('virga');
      showToast('Rain falls in the west and never lands — virga, streaking out of the cloud base and evaporating into dry air.', 5600, true);
    }
    if (!hsSeen && Math.hypot(active().pos.x - hotspring.x, active().pos.z - hotspring.z) < 16) {
      hsSeen = true;
      unlockAch('hotspring');
      showToast('Steam rises straight up from a warm green pool at the foot of the cliffs — the hill keeps one warm breath for whoever finds it.', 5600, true);
    }
    if (!shelfSeen && shelf.op > 0.3) {
      shelfSeen = true;
      unlockAch('shelf');
      showToast('A shelf cloud rolls in off the west, a dark wave stacked on the horizon — the storm arrives with its own front.', 5600, true);
    }
    if (!sunSeen && Math.hypot(active().pos.x - 36, active().pos.z - 268) < 17) {
      sunSeen = true;
      unlockAch('sunflowers');
      showToast('A hundred yellow faces turn with the wind — a wild sunflower field beside the old road, taller than the saddle.', 5600, true);
    }
    updateHenge(henge, dt, nightFactor, active().pos);
    if (!hengeSeen && nightFactor > 0.45 && Math.hypot(active().pos.x - henge.cx, active().pos.z - henge.cz) < 6) {
      hengeSeen = true;
      unlockAch('henge');
      showToast('The old runes wake as you ride the circle — someone, long ago, meant this place to be kept.', 5600, true);
    }
    if (foxes.nearestTo(active().pos) < 2.2) unlockAch('foxwhisperer');

    // ----- wishing stones: ride close and the rune wakes -----
    const foundStone = updateWishingStones(wishStones, dt, active().pos, 3.5);
    if (foundStone) {
      audio.chime();
      particles.burst(new THREE.Vector3(foundStone.group.position.x, foundStone.group.position.y + 1.2, foundStone.group.position.z),
        new THREE.Color(0xffe066), 24, 3, 1.2, -1);
      const n = wishStones.filter(s => s.found).length;
      showToast('A wishing stone! Its rune warms under your hand. (' + n + ' / ' + wishStones.length + ')', 4500);
      try { localStorage.setItem('longRideHome.wishes', JSON.stringify(wishStones.filter(s => s.found).map(s => s.def.id))); } catch (e) {}
      if (wishStones.every(s => s.found)) unlockAch('wishfinder');
    }

    // village windows glow at night handled via porch light boost
    checkDiscovery();
  }
  let dustTimer = 0, thunderTimer = 12, nightFactor = 0, input_gallop_flag = false, trackAcc = 0,
      hoofAcc = 0, hoofBeats = 0, lastSurf = '', lastGallop = false, lastDayLight = 1, starsSeen = 0, breathAcc = 0, birdTimer = 4, wasRaining = false, horseShakeT = 0, snowTrailDist = 0, stonePulseT = 0, splashAcc = 0, lastSnowMix = -1, dustAcc = 0;
  const DUST_TAN = new THREE.Color(0xc9b391);
  const SNOW_SPRAY = new THREE.Color(0xeef4f8);
  let prevNightFactor = 0, cometNightCooldown = 1, touchPulse = 0, prevDayLight = 0, prevMist = 0;
  let constellationSeen = false;
  try { constellationSeen = localStorage.getItem('longRideHome.constellation') === '1'; } catch (e) {}

  // ---------- HUD updates ----------
  // ---------- the wanted system: crimes earn stars, the posse comes ----------
  let wantedFadeAcc = 0;
  // Stars: 1 = minor trouble, 2 = the posse rides, 3 = half the valley.
  // Wash out by getting deep under tree cover (the wood eats your scent).
  let wanted = 0;             // 0..3
  let crimeCooldown = 0;      // prevents star-stacking from one incident
  const posse = [];           // {group, legs, speed, state}

  function addWanted(n, reason) {
    if (crimeCooldown > 0 && wanted > 0) return;   // one crime at a time counts
    const before = wanted;
    wanted = Math.min(3, wanted + n);
    crimeCooldown = 8;
    renderWanted();
    if (wanted > before) {
      showToast(reason || 'That was not kind. Word travels. (' + '★'.repeat(wanted) + ')', 4000);
      if (wanted >= 2) spawnPosse();
    }
  }

  function renderWanted() {
    const el = $('wanted');
    if (wanted <= 0) { el.classList.remove('on', 'pulse'); el.innerHTML = ''; return; }
    el.classList.add('on');
    el.classList.toggle('pulse', wanted >= 3);
    let html = '';
    for (let i = 0; i < 3; i++) html += '<span class="star' + (i < wanted ? '' : ' off') + '">★</span>';
    el.innerHTML = html;
  }

  function inTreeCover(pos) {
    // the Wolfwood cluster and any dense tree zone — approximate by proximity
    // to the wood's center plus the scattered-tree ring check used at build time
    const dWood = Math.hypot(pos.x + 180, pos.z - 60);
    if (dWood < 120) return true;
    // elsewhere: near any of the "scattered" trees is a coin flip — use simple
    // noise-free rule: within 8m of a few known grove spots
    const groves = [[90, -40], [-60, -200], [140, -30], [-250, 140], [60, 120]];
    for (const [gx, gz] of groves) if (Math.hypot(pos.x - gx, pos.z - gz) < 26) return true;
    return false;
  }

  function updateWanted(dt) {
    if (crimeCooldown > 0) crimeCooldown -= dt;
    if (wanted <= 0) { despawnPosse(); return; }
    // decay: the wood hides you fast (~12 s/star under cover), open ground slowly (~45 s/star)
    const covered = inTreeCover(active().pos);
    wantedFadeAcc += dt;
    if (wantedFadeAcc >= (covered ? 12 : 45)) {
      wantedFadeAcc = 0;
      wanted--;
      renderWanted();
      if (wanted === 0) {
        showToast('The valley forgets — for now.', 3500);
        despawnPosse();
      }
    }
    updatePosse(dt);
  }

  // ----- the posse: riders who hunt you -----
  function buildPosseRider(color) {
    const g = new THREE.Group();
    // simple horse-ish mount
    const body = new THREE.Mesh(new THREE.BoxGeometry(0.9, 0.9, 1.8),
      new THREE.MeshLambertMaterial({ color: 0x3a2c22 }));
    body.position.y = 1.0;
    g.add(body);
    const head = new THREE.Mesh(new THREE.BoxGeometry(0.35, 0.7, 0.35),
      new THREE.MeshLambertMaterial({ color: 0x3a2c22 }));
    head.position.set(0, 1.6, 0.9);
    head.rotation.x = 0.4;
    g.add(head);
    for (const [lx, lz] of [[-0.3, 0.6], [0.3, 0.6], [-0.3, -0.6], [0.3, -0.6]]) {
      const leg = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.8, 0.16),
        new THREE.MeshLambertMaterial({ color: 0x2a1e16 }));
      leg.position.set(lx, 0.4, lz);
      g.add(leg);
    }
    const riderBody = new THREE.Mesh(new THREE.BoxGeometry(0.5, 0.7, 0.35),
      new THREE.MeshLambertMaterial({ color }));
    riderBody.position.y = 1.8;
    g.add(riderBody);
    const rHead = new THREE.Mesh(new THREE.SphereGeometry(0.2, 8, 6),
      new THREE.MeshLambertMaterial({ color: 0xc98d6b }));
    rHead.position.y = 2.3;
    g.add(rHead);
    const hat = new THREE.Mesh(new THREE.CylinderGeometry(0.28, 0.28, 0.07, 8),
      new THREE.MeshLambertMaterial({ color: 0x1e1a16 }));
    hat.position.y = 2.42;
    g.add(hat);
    g.visible = false;
    scene.add(g);
    return g;
  }

  function spawnPosse() {
    const count = wanted >= 3 ? 3 : 2;
    while (posse.length < count) {
      const colors = [0x5a2a2a, 0x2a3a5a, 0x4a4a2a];
      const g = buildPosseRider(colors[posse.length % 3]);
      posse.push({ group: g, speed: 0, state: 'ride', phase: Math.random() * 10 });
    }
    // place them off behind the player, out of breath already chasing
    for (const p of posse) {
      const a = rider_angle_away();
      p.group.position.set(
        active().pos.x + Math.sin(a) * 90,
        terrainHeight(active().pos.x + Math.sin(a) * 90, active().pos.z + Math.cos(a) * 90),
        active().pos.z + Math.cos(a) * 90);
      p.group.visible = true;
    }
    showToast('The posse rides for you! Lose them in the tree cover.', 4500);
  }

  function rider_angle_away() {
    // a random bearing roughly behind the player's travel
    return active().heading + Math.PI + (Math.random() - 0.5) * 1.2;
  }

  function despawnPosse(dt) {
    for (const p of posse) p.group.visible = false;
    posse.length = 0;
  }

  function updatePosse(dt) {
    const pl = active();
    let caught = false;
    for (const p of posse) {
      if (!p.group.visible) continue;
      const dx = pl.pos.x - p.group.position.x;
      const dz = pl.pos.z - p.group.position.z;
      const d = Math.hypot(dx, dz);
      // ride toward the player at a speed that keeps pressure but stays catchable
      const targetSpeed = d > 25 ? 17 : (d > 10 ? 12 : 8);
      p.speed += (targetSpeed - p.speed) * Math.min(1, dt * 1.5);
      const h = Math.atan2(dx, dz);
      // smooth turn
      let dh = h - p.group.rotation.y;
      while (dh > Math.PI) dh -= Math.PI * 2;
      while (dh < -Math.PI) dh += Math.PI * 2;
      p.group.rotation.y += dh * Math.min(1, dt * 3);
      p.group.position.x += Math.sin(p.group.rotation.y) * p.speed * dt;
      p.group.position.z += Math.cos(p.group.rotation.y) * p.speed * dt;
      p.group.position.y = terrainHeight(p.group.position.x, p.group.position.z);
      // bob
      p.phase += dt * (4 + p.speed * 0.4);
      p.group.position.y += Math.abs(Math.sin(p.phase)) * 0.12;
      // caught!
      if (d < 3.5) caught = true;
    }
    if (caught) getCaught();
  }

  function getCaught() {
    const lost = Math.min(stats.money || 0, 10 + wanted * 10);
    stats.money = (stats.money || 0) - lost;
    saveStats();
    wanted = 0;
    renderWanted();
    despawnPosse();
    // the wolf frees you with a howl — no harm, just coin lighter
    audio.howl();
    const msg = lost > 0
      ? 'The posse runs you down. A purse of ' + lost + ' ⬡ changes hands — but the wolf\'s howl brings the fight to a stop. They let you go. This time.'
      : 'The posse runs you down, takes one look at your empty purse and your wolf, and decides you are not worth the trouble. They let you go. This time.';
    showToast(msg, 6500);
    unlockAch('outlaw');
  }

  function updateHUD() {
    const kmh = Math.abs(active().speed) * 3.6;
    $('spd').textContent = Math.round(kmh);
    $('gait').textContent = wolfMode
      ? (active().speed < 0.5 ? 'sitting' : (Math.abs(active().speed) < 7 ? 'prowl' : (Math.abs(active().speed) < 14 ? 'lope' : 'RUN')))
      : (rider.speed < 0.5 ? 'standing' :
      (Math.abs(rider.speed) < 8 ? 'walk' : (Math.abs(rider.speed) < 16 ? 'trot' : 'GALLOP')));

    // compass needle points toward current goto, else north-relative heading
    const goto = currentGoto();
    let angle;
    if (goto) {
      const dx = goto.x - active().pos.x, dz = goto.z - active().pos.z;
      const targetHeading = Math.atan2(dx, dz);
      angle = (targetHeading - active().heading) * 180 / Math.PI;
    } else {
      angle = -active().heading * 180 / Math.PI;
    }
    $('needle').style.transform = 'translate(-50%, -100%) rotate(' + angle + 'deg)';
  }

  // ---------- main loop ----------
  let lastT = performance.now();
  // adaptive detail: on GPUs that cannot hold the frame, drop the pixel ratio
  // once — fill rate is the biggest cost on phones, and the world stays whole
  let qEma = 60, qLowT = 0, qDropped = false, qGoodT = 0, qRestored = false, qStrict = false;
  function dropQuality() {
    qDropped = true;
    qGoodT = 0;
    renderer.setPixelRatio(1);
    showToast('Thin pixels, whole world — the ride just lowered screen detail to stay smooth.', 4200);
  }
  // ---------- graphics quality: auto (the EMA dance) / forced low / forced high ----------
  // weak GPUs and hot phones deserve a say: the auto system reacts to frames,
  // but a player who knows their device should be able to pin it
  let qMode = 'auto';
  try { qMode = localStorage.getItem('longRideHome.quality') || 'auto'; } catch (e) {}
  function applyQuality() {
    if (qMode === 'low') { qDropped = true; qRestored = false; renderer.setPixelRatio(1); }
    else if (qMode === 'high') { qDropped = false; qRestored = true; qStrict = true; renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2)); }
    else renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
  }
  {
    const sq = $('set-quality');
    if (sq) {
      sq.value = qMode;
      sq.addEventListener('change', e => {
        qMode = e.target.value;
        try { localStorage.setItem('longRideHome.quality', qMode); } catch (err) {}
        applyQuality();
      });
    }
    applyQuality();
  }
  // Witness gate for sky sights: the thing must be on screen, in the camera's
  // frame — the noctilucent precedent's projected-NDC check. A toast claiming
  // a sight the player cannot see is a lie. No raycast here on purpose: the
  // green flash raycasts because it hugs the horizon behind roofs; a halo or
  // moon dog is a ring in the open sky, and a ridge clipping its lower arc is
  // not the same as the sight being hidden. The raycast version made both
  // achievements effectively unreachable — the moon sits either behind the
  // peak ring or above the chase camera's top edge all night.
  let moonWitnessTick = 0;
  function sightClear(pos) {
    const _ndc = pos.clone().project(camera);
    return Math.abs(_ndc.x) < 1 && Math.abs(_ndc.y) < 1 && _ndc.z < 1;
  }
  // calm skies: the storm's flash is a double-strike strobe by default — real
  // lightning, but not for every eye. Persisted like the quality pin.
  let calmSkies = false;
  try { calmSkies = localStorage.getItem('longRideHome.calm') === '1'; } catch (e) {}
  storm.calm = calmSkies;
  {
    const sc = $('set-calm');
    if (sc) {
      sc.value = calmSkies ? 'on' : 'off';
      sc.addEventListener('change', e => {
        calmSkies = e.target.value === 'on';
        storm.calm = calmSkies;
        try { localStorage.setItem('longRideHome.calm', calmSkies ? '1' : '0'); } catch (err) {}
      });
    }
  }
  // calm ride: the gallop camera sway is a sense-of-speed cue, not a necessity —
  // phones and motion-sensitive eyes get a still camera. Persisted like calm skies.
  let calmRide = false;
  let gallopShake = 0;
  try { calmRide = localStorage.getItem('longRideHome.calmride') === '1'; } catch (e) {}
  {
    const cr = $('set-calmride');
    if (cr) {
      cr.value = calmRide ? 'on' : 'off';
      cr.addEventListener('change', e => {
        calmRide = e.target.value === 'on';
        try { localStorage.setItem('longRideHome.calmride', calmRide ? '1' : '0'); } catch (err) {}
      });
    }
  }
  function loop(now) {
    requestAnimationFrame(loop);
    const dt = Math.min(0.05, (now - lastT) / 1000);
    lastT = now;
    if (state.mode === 'title') updateTitleCamera(dt);
    if (state.mode !== 'title') {
      const fps = dt > 0 ? 1 / dt : 60;
      qEma += (fps - qEma) * Math.min(1, dt * 0.6);
      if (qMode !== 'auto') { /* pinned by the player: the EMA dance stands down */ }
      else if (qDropped && !qRestored) {
        // a drop can be a one-off stall (a GC pause, a waking tab): if the frame
        // holds high for half a minute, lend the pixels back — once
        if (qEma >= 55) qGoodT += dt; else qGoodT = 0;
        if (qGoodT > 30) {
          qRestored = true; qStrict = true; qGoodT = 0; qDropped = false;
          renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
          showToast('The frame held — the ride takes its pixels back and lifts detail again.', 4200);
        }
      } else if (qMode === 'auto' && !qDropped) {
        // after a restore the window turns strict, so a truly slow device settles
        // low for good instead of ping-ponging detail every half minute
        const at = qStrict ? 30 : 38, need = qStrict ? 6 : 4;
        if (qEma < at) qLowT += dt; else qLowT = Math.max(0, qLowT - dt * 0.5);
        if (qLowT > need) dropQuality();
      }
    }

    if (state.mode !== 'title') {
      const input = {
        forward: (keys['KeyW'] || keys['ArrowUp'] ? 1 : 0) + (keys['KeyS'] || keys['ArrowDown'] ? -1 : 0),
        turn: (keys['KeyA'] || keys['ArrowLeft'] ? 1 : 0) + (keys['KeyD'] || keys['ArrowRight'] ? -1 : 0),
        gallop: !!(keys['ShiftLeft'] || keys['ShiftRight']) && !exhausted
      };

      // ----- stamina -----
      if (!wolfMode && input.gallop && Math.abs(rider.speed) > 4) {
        stamina -= 16 * dt;
        if (stamina <= 0) { stamina = 0; exhausted = true; showToast('Bramble is winded — let her catch her breath.', 2500); }
      } else {
        stamina = Math.min(STAMINA_MAX, stamina + (Math.abs(rider.speed) < 2 ? 14 : 8) * dt);
        if (exhausted && stamina >= 35) exhausted = false;
      }
      const sf = document.getElementById('stamina-fill');
      sf.style.width = stamina + '%';
      sf.classList.toggle('tired', exhausted || stamina < 25);
      // freeze movement during dialogue
      if (!dialogueEl.classList.contains('hidden')) { input.forward = 0; input.turn = 0; input.gallop = false; }
      // the koi reward a still moment at the spring
      if (Math.hypot(active().pos.x - POND.x, active().pos.z - POND.z) < 8) {
        koiDwell += dt;
        if (koiDwell > 8 && !koiSeen) { koiSeen = true; unlockAch('koiewatch'); }
      } else koiDwell = 0;
      // signposts: standing close enough to read the boards counts as reading
      if (!signDone) {
        for (let i = 0; i < SIGN_READ_POINTS.length; i++) {
          if (Math.hypot(active().pos.x - SIGN_READ_POINTS[i].x, active().pos.z - SIGN_READ_POINTS[i].z) < 7) signRead.add(i);
        }
        if (signRead.size === SIGN_READ_POINTS.length) { signDone = true; unlockAch('signreader'); }
      }
      // sitting: off the horse, the valley has the floor — any steer or move
      // key (or the wolf's call) stands you back up
      if (sit.active) {
        if (input.forward !== 0 || input.turn !== 0 || wolfMode) {
          endSit();
        } else {
          input.forward = 0; input.turn = 0; input.gallop = false;
          sit.t += dt;
          if (sit.t > 8 && !sit.ach) { sit.ach = true; unlockAch('sitstill'); }
        }
      }

      // rain gear: the hood and cape follow the weather, not a button
      rider.envRain = weather.type === 'rain' && weather.intensity > 0.2 ? weather.intensity : 0;

      active().update(dt, input, camera);
      // ear language: the horse reads the weather and the pace before the
      // rider feels it — pinned in storms, forward at a gallop, idle flicks
      // at flies, and a dip of the muzzle when the hand lands on his neck
      if (!wolfMode) {
        nextFlick -= dt;
        if (nextFlick <= 0) {
          nextFlick = 2.5 + Math.random() * 5;
          if (Math.random() < 0.5) flickA = 0.35; else flickB = 0.35;
        }
        flickA = Math.max(0, flickA - dt);
        flickB = Math.max(0, flickB - dt);
        let earBase = 0;
        if (weather.type === 'rain' || blizzard.active > 0) earBase = -0.7;
        else if (rider.speed > 8) earBase = 0.22;
        const pulse = (f) => f > 0 ? Math.sin((1 - f / 0.35) * Math.PI) * 0.3 : 0;
        horse.ears[0].rotation.x = earBase + pulse(flickA);
        horse.ears[1].rotation.x = earBase + pulse(flickB);
        if (patT > 0) {
          patT -= dt;
          const env = Math.sin(Math.max(0, patT) / 1.1 * Math.PI);
          horse.neckPivot.rotation.x -= 0.14 * env;
          horse.neckPivot.rotation.y += 0.1 * env;
        }
      }
      // hoof-fall dust on landing, and the first leap earns its own toast
      const ctlNow = active();
      if (ctlNow.justLanded) {
        particles.burst(new THREE.Vector3(ctlNow.pos.x, ctlNow.pos.y + 0.2, ctlNow.pos.z),
          new THREE.Color(0xb8a888), 10, 2.5, 0.7, 1.2);
        ctlNow.justLanded = false;
      }
      if (!jumpAch && rider.onGround === false) {
        jumpAch = true;
        unlockAch('soar');
      }
      updatePounceGrace(dt);
      input_gallop_flag = input.gallop;
      updateCamera(dt);
      checkObjectives();
      updateInteraction();
      updateAmbient(dt);
      updateWanted(dt);
      updateEncounter(dt);
      updateHUD();
      drawMinimap();
    }

    renderer.render(scene, camera);
    if (pendingCapture) { pendingCapture = false; if (navigator.vibrate) navigator.vibrate(12); capturePhoto(); }
  }
  camTarget.copy(rider.pos);
  requestAnimationFrame(loop);

  // ---------- resize ----------
  window.addEventListener('resize', () => {
    camera.aspect = window.innerWidth / window.innerHeight;
    camera.updateProjectionMatrix();
    renderer.setSize(window.innerWidth, window.innerHeight);
  });

  // debug hook (used by automated tests; harmless in play)
  window.__game = { rider, npcs, rabbitList, deerList, getEncounter: () => encounter, getEncountersDone: () => encountersDone, forceEncounter: (kind) => { if (encounter) { scene.remove(encounter.group); encounter = null; } const spots = ENCOUNTER_SPOTS; const s0 = spots[0]; let g2, color, hat; if (kind === "bandit") { color = 0x2e2620; hat = 0x1a1612; } else if (kind === "traveler") { color = 0x5a6a4a; hat = 0x6a5a3a; } else { color = 0x6a4a5a; hat = null; } g2 = buildEncounterFigure(color, hat); g2.position.set(s0.x, terrainHeight(s0.x, s0.z), s0.z); scene.add(g2); encounter = { kind, group: g2, x: s0.x, z: s0.z, state: "wait", timer: 0 }; return kind; }, wolf: wolfCtl, wolfMode: () => wolfMode, state, scene, camera, STORY, dayNight, weather, foxes, rainbow, achUnlocked, meteors, comet, murmur, wisps, peaks, hollow, dashBoard, startRace, raceState: () => race, glade, stag, forceStag: () => spawnStag(), stagState: () => stagState, owls, rowanWaiting, raceWins: () => raceWins, horse, audio, music, fish, stats, mist, mill, herons: heronList, farmstead, skyFlock, stone, ripplePool, glints, rainRings, trees, chimneySmoke, terrain: terrainMesh, water, dandelions: dandelionMeshes, cloudShadows, horseshoe: hs, dew, cat, otters, festoon, leafFall, petals, butterflies, dragonflies, snowRoofMats, dressing, steamingPot, kite, eclipse: () => +dayNight.eclipse.toFixed(2), mw: () => ({ op: +dayNight.mwMat.opacity.toFixed(3), vis: dayNight.milkyWay.visible }), lynx: () => lynxes.list.map(b => b.state + '@' + Math.round(b.g.position.x) + ',' + Math.round(b.g.position.z)), storks: () => ({ flying: storks.flying ? +storks.flying.p.toFixed(2) : null, chicks: storks.chicks[0].g.visible, adults: storks.adults.map(a => a.state) }), bison: () => bisonHerd.list.map(b => b.state), calf: () => bisonHerd.calf ? { s: +bisonHerd.calf.g.scale.x.toFixed(2), growth: +bisonHerd.calfGrowth.toFixed(2), shag: +bisonHerd.shag.toFixed(2), stage: calfStage, x: Math.round(bisonHerd.calf.g.position.x), z: Math.round(bisonHerd.calf.g.position.z) } : { gone: bisonHerd.graduated }, postcard: () => ({ day: postcardDay, n: photos.length, last: photos[0] ? photos[0].caption : '' }), sunflowers: () => ({ n: sunflowers.n, vis: sunflowers.stems.visible, droop: sunflowers.droop, az: +sunflowers.sunAz.toFixed(2) }), devil: () => ({ s: devil.state, x: Math.round(devil.x), z: Math.round(devil.z), op: +devil.mat.opacity.toFixed(2) }), forceDevil: () => { devil.wait = 0.01; }, forceMeteors: () => { meteors.start(45); }, hotspring: () => ({ x: hotspring.x, z: hotspring.z }), shelf: () => ({ op: +shelf.op.toFixed(2), band2: +shelf.op2.toFixed(2) }), virga: () => +virga.op.toFixed(2), diamond: () => +diamond.op.toFixed(2), sunpillar: () => +sunpillar.op.toFixed(2), greenflash: () => ({ op: +greenFlash.op.toFixed(2), t: +greenFlash.timer.toFixed(2) }), forceFlash: () => greenFlash.force(), wagon: () => ({ t: +wagon.t.toFixed(2), vis: wagon.group.visible, x: Math.round(wagon.group.position.x), z: Math.round(wagon.group.position.z), force: (v) => { wagon.t = v; } }), dawnwagon: () => ({ t: +dawnWagon.t.toFixed(2), vis: dawnWagon.group.visible, x: Math.round(dawnWagon.group.position.x), z: Math.round(dawnWagon.group.position.z), force: (v) => { dawnWagon.t = v; } }), eyes: () => watchEyes.spots.map(e => ({ on: e.on, gone: e.gone, op: +e.op.toFixed(2), d: Math.round(e.dist || 0) })), hoof: () => ({ beats: hoofBeats, surf: lastSurf, gallop: lastGallop }), moonhalo: () => +moonRing.op.toFixed(2), fb: () => fogbank.phase, shower: () => ({ op: +showerCell.op.toFixed(2), d: Math.round(showerCell.dist), x: Math.round(showerCell.x), z: Math.round(showerCell.z) }),
quality: () => renderer.getPixelRatio(), dropQuality: () => { dropQuality(); }, qstate: () => ({ dropped: qDropped, restored: qRestored, strict: qStrict, ema: Math.round(qEma) }), qmode: () => qMode, moondogs: () => +moonDogs.op.toFixed(2), moondogsOn: () => moonDogs.on, hail: () => ({ op: +hail.op.toFixed(2), alive: hail.alive }), puddle: () => +puddles.wet.toFixed(2),
aurorawater: () => +auroraWater.op.toFixed(2), forceShower: () => { showerCell.force(active().pos); }, mammatus: () => +mammatus.op.toFixed(2), eclipseState: () => dayNight.eclipseState, blizzard: () => ({ active: Math.round(blizzard.active), wait: Math.round(blizzard.wait) }), forceBlizzard: () => { blizzard.wait = 0.01; }, fogbank: () => ({ phase: fogbank.phase, mix: +fogbank.mix.toFixed(2), wait: Math.round(fogbank.wait) }), forceFog: () => { fogbank.wait = 0.01; }, cairns: () => cairns.map(c => c.count), ducks: () => ducks.members.map(m => m.g.visible ? [Math.round(m.g.position.x), Math.round(m.g.position.z), +m.g.position.y.toFixed(2)] : null), duckst: () => +ducks.startleMix.toFixed(2), wade: () => ({ inW: active().pos.y < WORLD.WATER_LEVEL + 0.25, sp: +active().speed.toFixed(1) }), duckfeed: () => ({ t: +duckFeedT.toFixed(1), d: +Math.hypot(ducks.members[0].g.position.x - duckFeedPos.x, ducks.members[0].g.position.z - duckFeedPos.z).toFixed(1), seen: duckBreadSeen }), best: () => [...bestSeen], flags: () => flags.met, sit: () => ({ on: sit.active, t: Math.round(sit.t), ach: sit.ach }), sign: () => ({ read: signRead.size, total: SIGN_READ_POINTS.length, done: signDone }), snow: () => ({ cover: +snowCoverNow.toFixed(2), bench: benches.filter(b => b.snowMesh && b.snowMesh.material.opacity > 0.5).length, hat: +sitter.userData.snowMat.opacity.toFixed(2) }), koi: () => ({ n: koiPool.list.length, wake: +koiPool.list[0].wake.material.opacity.toFixed(2), dwell: +koiDwell.toFixed(1), seen: koiSeen }), flagFade: () => ({ post: flags.posts.map(p => +p.fade.toFixed(2)), vis: flags.posts.map(p => p.mesh.visible), cloth: flags.flags.filter(f => f.fade < 1).length, faded: flags.faded }), breath: () => breath.live, frost: () => +frostSparkle.win.toFixed(2), beaver: () => ({ state: beaver.state, met: beaver.met, x: +beaver.group.position.x.toFixed(1), z: +beaver.group.position.z.toFixed(1) }), doubleBow: () => { rainbow.appear(); rainbow.double = true; rainbow.doubleFlag = true; return true; }, skipBest: () => bestSkip, stoneInFlight: () => !!skipStone, storyDbg: () => ({ marker: [Math.round(marker.x), Math.round(marker.z)], collects: collectibles.length, taken: state.collected, spots: collectibles.filter(c => !c.taken).map(c => [Math.round(c.mesh.position.x), Math.round(c.mesh.position.z)]), chapter: state.chapter, phase: state.phase }), sgDbg: () => ({ sgSpin: +sgSpin.toFixed(3), rate: +dayNight.spinRate.toFixed(3), sgRotY: +sgGroup.rotation.y.toFixed(2), domeY: +dayNight.starDome.rotation.y.toFixed(2) }), cons: () => CONSTELLATIONS.map(c => ({ n: c.name, named: c.named })), lighthouse: () => ({ x: lighthouse.x, z: lighthouse.z, lit: state.beaconLit, beam: lighthouse.beam.visible }),
    forceMoonbow: () => { rainbow.appearMoon(); return true; },
    scorch: (x, z) => scorchNearest(x, z),
    struck: () => struckKeys.length,
    moonbow: () => (rainbow.moon ? +rainbow.alpha.toFixed(2) : -1), days: () => rideDays, grandpa: () => !!grandpaNpc, grandpaPos: () => grandpaNpc ? [grandpaNpc.x, grandpaNpc.z] : null, pondLight: () => ({ win: +pondShimmer.win.toFixed(2), mood: pondShimmer.mood }), dog: () => ({ following: dogFollowing, x: +biscuit.group.position.x.toFixed(1), z: +biscuit.group.position.z.toFixed(1) }),
    treasures: () => [...foundTreasures],
    buried: () => (buried ? buried.def.id : null),
    dig: () => { digT = 2.4; return true; },
    stone: () => (skipStone ? skipStone.skips : -1),
    skip: () => { startSkip(); return true; }, puddles, canopyDrips, shafts, moonPath, springGlow, glow, fireflies, fishJumpDbg: () => ({ t: +fishJump.t.toFixed(2), vis: fishJumpMesh.visible }), reeds, snowTracks, frogChorus, saplings, dressing, mig: () => ({ active: migActive, z: migZ, n: migBirds.length, x: migBirds[0] ? Math.round(migBirds[0].position.x) : null }), migSet: (t) => { migT = t; }, willow: () => ({ x: WILL.x, z: WILL.z, strands: willow.strands.length, skiffY: +skiff.position.y.toFixed(3), light: +lastDayLight.toFixed(3), dw: +Math.hypot(rider.pos.x - WILL.x, rider.pos.z - WILL.z).toFixed(2), season }), balloon: () => ({ vis: balloon.g.visible, x: Math.round(balloon.g.position.x), z: Math.round(balloon.g.position.z), y: Math.round(balloon.g.position.y) }), bees: () => bees.filter(b => b.g.visible).length, orchard: () => ({ x: ORCHARD.x, z: ORCHARD.z, season, falling: orchard.apples.filter(a => a.state === 'fall').length, landed: orchard.apples.filter(a => a.state === 'land').length, carried: carriedApple }), hens: () => hens.map(h => ({ s: h.state, x: Math.round(h.g.position.x * 10) / 10, z: Math.round(h.g.position.z * 10) / 10 })), grain: () => ({ t: +grainT.toFixed(1), cd: Math.round(grainCd), pts: grainPts.length, vis: grainMesh.visible }), rollers: () => rollers.list.map(o => ({ r: +o.r.toFixed(2), d: Math.round(Math.hypot(o.x - rider.pos.x, o.z - rider.pos.z)), x: Math.round(o.x), z: Math.round(o.z) })), forceRoller: () => rollers.spawn(), weeds: () => tweeds.list.map(o => ({ v: +o.v.toFixed(1), d: Math.round(Math.hypot(o.x - rider.pos.x, o.z - rider.pos.z)), x: Math.round(o.x), z: Math.round(o.z) })), forceWeed: () => tweeds.spawn(), skaterDbg: () => skater.dbg(), riverSteam: () => ({ op: +riverSteam.op.toFixed(2), vis: riverSteam.pts.visible }), coat: () => ({ wet: +wetLevel.toFixed(2), dust: +dustLevel.toFixed(2), hex: horse._matCoat ? horse._matCoat.color.getHexString() : null }), bfly: () => ({ vis: butterflies.items.filter(b => b.group.visible).length, landed: butterflies.landed ? 'land' : null, still: +butterflies.stillT.toFixed(1), scatter: +Math.max(...butterflies.items.map(b => Math.hypot(b.ox, b.oz))).toFixed(1) }), gos: () => ({ op: +gossamer.op.toFixed(2), wit: +gossamer.witness.toFixed(1), vis: gossamer.pts.visible, sunY: +dayNight.sunY.toFixed(3) }), hawk: () => ({ y: Math.round(hawks.list[0].y), agl: Math.round(hawks.list[0].y - terrainHeight(hawks.list[0].cx, hawks.list[0].cz)), vis: hawks.list[0].g.visible, look: +hawks.list[0].lookT.toFixed(1), stoop: +hawks.list[0].stoop.toFixed(1), x: Math.round(hawks.list[0].g.position.x), z: Math.round(hawks.list[0].g.position.z) }), hawkStoop: () => { hawks.list[0].stoopT = 0.05; hawks.list[0].lookT = 0; }, parh: () => +parhOp.toFixed(2), calmset: () => ({ skies: calmSkies, ride: calmRide, storm: storm.calm }), shake: () => +gallopShake.toFixed(3), pins: () => pins.map(p => [p.x, p.z]), pinAt: (x, z) => { const r = togglePin(x, z); drawWorldMap(); return r; }, squir: () => squirrels.map(s => ({ p: s.state, v: s.g.visible })), snails: () => snails.map(s => (s.alive ? 1 : 0)), vane: () => ({ y: Math.round(vane.head.rotation.y * 100) / 100 }), elmo: () => ({ op: +elmoOp.toFixed(2), act: storm.active, vis: elmoSprite.visible, spike: storm.flashT > 0 }), flashI: () => +storm.light.intensity.toFixed(2), calm: () => storm.calm, bv: () => ({ op: +bvOp.toFixed(2), sy: +dayNight.sunY.toFixed(3), vis: bandGroup.visible }), swans: () => swanList.map(s => [Math.round(s.g.position.x), Math.round(s.g.position.z), +s.dip.toFixed(2)]), pecker: () => ({ b: +pecker.burst.toFixed(2), v: pecker.g.visible }), kestrel: () => ({ s: kestrel.state, v: kestrel.g.visible, y: +kestrel.g.position.y.toFixed(1) }), gulls: () => gullList.filter(g => g.g.visible).length, hedgehog: () => ({ v: hedgehog.g.visible, s: hedgehog.state, c: +hedgehog.curl.toFixed(2) }), lambs: () => lambs.map(l => ({ v: l.g.visible, x: Math.round(l.g.position.x), z: Math.round(l.g.position.z) })), fawns: () => fawns.map(f => ({ s: f.state, v: f.g.visible })), berries: () => berryBushes.map(b => (b.ripe ? 1 : 0)), rare: () => ({ nc: +nocticul.op.toFixed(2), fb: +fogbow.op.toFixed(2), sd: +sundogs.op.toFixed(2), fbpos: [Math.round(fogbow.m.position.x), Math.round(fogbow.m.position.z)], light: +lastDayLight.toFixed(2) }), ibex: () => ibexHerd.list.map(b => ({ s: b.state, x: Math.round(b.g.position.x), z: Math.round(b.g.position.z), y: +b.g.position.y.toFixed(1) })), bear: () => ({ s: bearVisit.state, x: Math.round(bear.mom.g.position.x), z: Math.round(bear.mom.g.position.z), cd: Math.round(bearVisit.cd) }), mine: () => ({ s: mine.cart.state, x: Math.round(mine.cart.g.position.x), z: Math.round(mine.cart.g.position.z), bats: +batOp.toFixed(2), adit: [Math.round(mine.ax), Math.round(mine.az)] }), cave: () => ({ x: Math.round(cave.mouth.x), z: Math.round(cave.mouth.z), d: +Math.hypot(rider.pos.x - cave.mouth.x, rider.pos.z - cave.mouth.z).toFixed(1), seen: caveSeen, cd: +caveCallCd.toFixed(1), rings: echoRings.filter(r => r.mesh.visible).length }), bendLilies: () => ({ vis: bendLilies.group.visible, n: bendLilies.pads.length, blooms: bendLilies.blooms.length, open: +bendLilies.open().toFixed(2) }), leaves: () => leafPiles.map(p => [+p.flat.toFixed(2), p.g.visible]), frost: () => ({ lv: +frost.level.toFixed(2), n: frost.puffs.filter(p => p.s.visible).length }), ffsync: () => +fireflies.syncK.toFixed(2), forcesync: () => fireflies.force(), mirage: () => ({ op: +mirageOp.toFixed(2), d: Math.round(mirageD) }), th: (x, z) => +terrainHeight(x, z).toFixed(1), meadow: () => ({ pop: meadowFlowers[0].stems.visible ? meadowFlowers[0].inst.length : 0, th: meadowFlowers[1].stems.visible ? meadowFlowers[1].inst.length : 0, down: +downDrift.mat.opacity.toFixed(2) }), optics: () => ({ sp: +spectreOp.toFixed(2), lent: +lentOp.toFixed(2), roll: rollActive ? Math.round(rollT * 100) : -1 }),
      pheas: () => pheas.birds.map(b => b.state + "@" + Math.round(b.g.position.x) + "," + Math.round(b.g.position.z)), badgers: () => badgers.list.map(b => b.state + "@" + Math.round(b.g.position.x) + "," + Math.round(b.g.position.z)), moose: () => moose.list.map(b => b.state + "@" + Math.round(b.g.position.x) + "," + Math.round(b.g.position.z)), henge: () => ({ glow: +henge.glow.toFixed(2), d: +Math.hypot(active().pos.x - henge.cx, active().pos.z - henge.cz).toFixed(1) }), swifts: () => ({ op: +swiftOp.toFixed(2), n: swiftList.length, alt: Math.round(swiftList[0].m.position.y) }), auroraGlow, aurora, well, lilies, morningStar, rooster, washline, kingfisher, herd, waterfall, jumpLogs, camMode: () => camMode, vistaDbg: () => ({ active: vistaActive ? vistaActive.name : null, dwell: +vistaDwell.toFixed(2), prev: vistaPrevMode }), lantern: { isOn: () => lanternOn, light: lanternLight, toggle: toggleLantern }, photoPose: () => photoPose, gust: () => +gustAt(active().pos.x, active().pos.z, performance.now() * 0.001).toFixed(2), grid: () => photoGridOn, pat: () => doPat(), patDbg: () => ({ patT: +patT.toFixed(2), ear0: +horse.ears[0].rotation.x.toFixed(2), ear1: +horse.ears[1].rotation.x.toFixed(2) }),
    cloudSea: () => +cloudSea.op.toFixed(2), nacreous: () => +nacreous.op.toFixed(2), alpenglow: () => +alpOp.toFixed(2), crepuscular: () => +crepuscular.op.toFixed(2), cumulus: () => +cumulus.master.toFixed(2), forceRays: () => { crepuscular.wait = 0.01; }, sat: () => ({ op: +satellite.op.toFixed(2), p: +(satellite.t / satellite.dur).toFixed(2), x: Math.round(satellite.head.position.x), y: Math.round(satellite.head.position.y), z: Math.round(satellite.head.position.z) }), forceSat: () => { satellite.wait = 0.01; }, cache: () => ({ open: cacheBundle.open, x: CACHE.x, z: CACHE.z, prints: +cacheBundle.printM.opacity.toFixed(2) }),
    season: () => season, setSeason: (s) => setSeason(s), seasonSnowMix: () => +seasonSnowMix.toFixed(2), snowmen: () => snowmen.length, stargaze: () => stargaze, sgMix: () => +sgMix.toFixed(2), sgPitch: () => +sgPitch.toFixed(2), sgNamed: () => CONSTELLATIONS.filter(c => c.named).length, stars: () => CONSTELLATIONS.filter(c => c.named).map(c => c.name), ice: () => rider.ice, forceComet: () => comet.launch() };
})();