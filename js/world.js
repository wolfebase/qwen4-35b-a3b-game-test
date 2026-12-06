// ============================================================
//  World: terrain, sky, lighting, props
// ============================================================

const WORLD = {
  SIZE: 900,          // world is SIZE x SIZE
  HALF: 450,
  WATER_LEVEL: -6
};

// roof materials the builders register so snowfall can whiten them with the terrain
const SNOW_ROOF_MATS = [];

// ---------- Terrain height function (shared by mesh + placement) ----------
// The river's centerline curve through the valley — water, terrain carve, and
// interactions (stone-skipping) all agree on this one formula.
function riverCenterX(z) { return -10 + Math.sin(z * 0.01) * 30; }

function terrainHeight(x, z) {
  // rolling hills
  let h = 0;
  h += Math.sin(x * 0.012) * Math.cos(z * 0.010) * 8;
  h += Math.sin(x * 0.03 + 1.7) * Math.sin(z * 0.026 + 0.6) * 4;
  h += Math.sin(x * 0.005 - 0.4) * Math.cos(z * 0.006 + 2.1) * 14;

  // river valley: a channel running roughly along x = -10 with meander
  const riverX = -10 + Math.sin(z * 0.01) * 30;
  const dRiver = Math.abs(x - riverX);
  if (dRiver < 45) {
    const t = 1 - dRiver / 45;             // 1 at center
    h -= t * t * 22;                        // carve channel down to ~-16
    // the innermost stretch is a shallow FORD you can ride through:
    // keep the bed just under the waterline so hooves/paws splash, not drown
    if (dRiver < 14) h = Math.max(h, WORLD.WATER_LEVEL - 0.8);
  }

  // Windward Cliffs: raised plateau around the lighthouse (-40, -330)
  const dl = Math.hypot(x - (-40), z - (-330));
  if (dl < 120) {
    const t = Math.max(0, 1 - dl / 120);
    h += t * t * 40;                        // +40 plateau at center
  }

  // hollow for the blue spring (220, 180): gentle bowl
  const dh = Math.hypot(x - 220, z - 180);
  if (dh < 55) {
    const t = 1 - dh / 55;
    h -= t * t * 8;
  }

  // flatten around Emberstead village (0, 300)
  const dv = Math.hypot(x - 0, z - 300);
  if (dv < 70) {
    const t = Math.max(0, 1 - dv / 70);
    h = h * (1 - t) + 2 * t;
  }

  return h;
}

// ---------- Build the terrain mesh ----------
function buildTerrain(scene) {
  const segs = 180;
  const geo = new THREE.PlaneGeometry(WORLD.SIZE, WORLD.SIZE, segs, segs);
  geo.rotateX(-Math.PI / 2);

  const pos = geo.attributes.position;
  const colors = [];
  const cGrass = new THREE.Color(0x4a7c3a);
  const cGrassDry = new THREE.Color(0x7a8a45);
  const cRock = new THREE.Color(0x6e6a63);
  const cSand = new THREE.Color(0xb0a272);
  const tmp = new THREE.Color();

  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i), z = pos.getZ(i);
    const h = terrainHeight(x, z);
    pos.setY(i, h);

    // vertex color by height + noise
    const n = (Math.sin(x * 0.11) + Math.cos(z * 0.13)) * 0.5;
    if (h < WORLD.WATER_LEVEL + 2) tmp.copy(cSand);
    else if (h > 26) tmp.copy(cRock).lerp(cGrassDry, Math.max(0, (40 - h) / 30));
    else tmp.copy(cGrass).lerp(cGrassDry, 0.3 + n * 0.3);
    colors.push(tmp.r, tmp.g, tmp.b);
  }
  geo.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3));
  geo.computeVertexNormals();

  const mat = new THREE.MeshLambertMaterial({ vertexColors: true });
  const mesh = new THREE.Mesh(geo, mat);
  mesh.userData.base = geo.attributes.color.array.slice();   // for the snow blanket
  scene.add(mesh);
  return mesh;
}

// ---------- Snow blanket: the valley's colors drift toward white as snow falls ----------
// Throttled by the caller (only when intensity crosses a step), so the lerp
// runs a couple dozen times per storm instead of every frame.
function updateTerrainSnow(mesh, mix) {
  const attr = mesh.geometry.attributes.color;
  const base = mesh.userData.base;
  const arr = attr.array;
  const sr = 0.95, sg = 0.97, sb = 1.0;
  for (let i = 0; i < arr.length; i += 3) {
    arr[i] = base[i] + (sr - base[i]) * mix;
    arr[i + 1] = base[i + 1] + (sg - base[i + 1]) * mix;
    arr[i + 2] = base[i + 2] + (sb - base[i + 2]) * mix;
  }
  attr.needsUpdate = true;
}

// ---------- Water (river + spring pool) ----------
function buildWater(scene) {
  // river strip following the meander
  const pts = [];
  for (let z = -WORLD.HALF; z <= WORLD.HALF; z += 10) {
    const rx = -10 + Math.sin(z * 0.01) * 30;
    pts.push([rx, z]);
  }
  const group = new THREE.Group();
  const waterMat = new THREE.MeshLambertMaterial({
    color: 0x2a6f8f, transparent: true, opacity: 0.85
  });
  for (let i = 0; i < pts.length - 1; i++) {
    const [x0, z0] = pts[i], [x1, z1] = pts[i + 1];
    const len = Math.hypot(x1 - x0, z1 - z0);
    const g = new THREE.PlaneGeometry(38, len * 1.2);
    g.rotateX(-Math.PI / 2);
    const m = new THREE.Mesh(g, waterMat);
    // surface sits just under the ford floor — a shallow river you splash through,
    // with the deep channel implied by the banks falling away on either side
    m.position.set((x0 + x1) / 2, WORLD.WATER_LEVEL - 0.2, (z0 + z1) / 2);
    m.rotation.y = Math.atan2(x1 - x0, z1 - z0);
    group.add(m);
  }

  // blue spring pool in the hollow
  const springMat = new THREE.MeshLambertMaterial({
    color: 0x3fa8c8, emissive: 0x1a5f78, transparent: true, opacity: 0.9
  });
  // the pool disc is clipped to the hollow the terrain actually holds water in;
  // a wider disc leaked through the slope as hard-edged patches on the bank
  const sg = new THREE.CircleGeometry(2.0, 24);
  sg.rotateX(-Math.PI / 2);
  const spring = new THREE.Mesh(sg, springMat);
  spring.position.set(220, terrainHeight(220, 180) + 0.6, 180);
  group.add(spring);

  scene.add(group);
  return { group, springMat, waterMat };
}

// ---------- Bend lilies: pads on the quiet bend ----------
// SpringLilies (fx.js) owns the blue spring; this is the river's other quiet
// water — the swan bend at z=40, which had nothing floating on it. Same visual
// vocabulary as the spring's lilies (notched pads, sphere blooms) so the valley
// reads consistent. Pads land only on open water (terrain-checked), hug the
// shores so the swans' gliding corridor stays clear, bob gently, carry their
// blooms as children, close at night on the same nightFactor convention, and
// vanish when winter freezes the bend.
function buildBendLilies(scene) {
  const group = new THREE.Group();
  const padGeo = new THREE.CircleGeometry(1, 14, 0, 5.5).rotateX(-Math.PI / 2);
  const padMat = new THREE.MeshLambertMaterial({ color: 0x4a8a42, side: THREE.DoubleSide });
  const bloomMat = new THREE.MeshLambertMaterial({ color: 0xf0a0c0 });

  let seed = 20261206;
  const rnd = () => ((seed = (seed * 1664525 + 1013904223) >>> 0) / 4294967296);

  const pads = [];
  const blooms = [];
  const wy = WORLD.WATER_LEVEL - 0.2 + 0.06;
  for (let i = 0; i < 90 && pads.length < 16; i++) {
    const z = 40 + (rnd() * 2 - 1) * 20;
    const side = rnd() < 0.5 ? -1 : 1;
    // the visible water at the bend is only ~±9 wide (terrain climbs out of the
    // channel faster than the 38-wide plane implies), so the fringe 6.8-8.8 is
    // where pads float: shore-hugging, clear of the swans' corridor
    const d = 6.8 + rnd() * 2.0;
    const x = riverCenterX(z) + side * d;
    if (terrainHeight(x, z) > WORLD.WATER_LEVEL - 0.45) continue;
    const s = 0.45 + rnd() * 0.4;
    const m = new THREE.Mesh(padGeo, padMat);
    m.position.set(x, wy, z);
    m.scale.setScalar(s);
    m.rotation.y = rnd() * Math.PI * 2;
    group.add(m);
    const p = { mesh: m, phase: rnd() * 6.28, baseY: wy };
    if (pads.length % 5 === 2) {   // a bloom on every fifth pad or so
      const b = new THREE.Mesh(new THREE.SphereGeometry(0.16, 8, 6), bloomMat);
      b.position.set(0.2, 0.2, 0.15);   // pad-local: rides the bob and sway
      // the pad's scale rides into its children, so counter-scale here: the
      // bloom should match SpringLilies' 0.13 world radius, not shrink with the pad
      b.userData.k = 0.95 / s;
      b.scale.setScalar(b.userData.k);
      m.add(b);
      blooms.push(b);
    }
    pads.push(p);
  }

  scene.add(group);

  let open = 1;
  function update(dt, t, nightFactor, season) {
    const winter = season === 'winter';
    group.visible = !winter;
    if (winter) return;
    open += ((nightFactor > 0.45 ? 0 : 1) - open) * Math.min(1, dt * 0.7);
    for (const p of pads) {
      p.mesh.position.y = p.baseY + Math.sin(t * 0.7 + p.phase) * 0.025;
      p.mesh.rotation.x = Math.sin(t * 0.5 + p.phase) * 0.03;
      p.mesh.rotation.z = Math.cos(t * 0.45 + p.phase) * 0.03;
    }
    for (const b of blooms) {
      b.scale.setScalar(b.userData.k * (0.22 + 0.78 * open));
      b.position.y = 0.12 + 0.08 * open;
    }
  }
  return { group, pads, blooms, update, open: () => open };
}

// ---------- Sky, sun, fog ----------
function buildSky(scene) {
  // gradient sky dome
  const canvas = document.createElement('canvas');
  canvas.width = 1; canvas.height = 256;
  const ctx = canvas.getContext('2d');
  const grad = ctx.createLinearGradient(0, 0, 0, 256);
  grad.addColorStop(0, '#3a6ea8');
  grad.addColorStop(0.5, '#8ab4d8');
  grad.addColorStop(0.75, '#cfe0ec');
  grad.addColorStop(1, '#e8ddc8');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 1, 256);
  const tex = new THREE.CanvasTexture(canvas);
  const skyGeo = new THREE.SphereGeometry(1400, 16, 16);
  const skyMat = new THREE.MeshBasicMaterial({ map: tex, side: THREE.BackSide, fog: false });
  const sky = new THREE.Mesh(skyGeo, skyMat);
  scene.add(sky);

  scene.fog = new THREE.Fog(0xc8d8e4, 180, 700);

  const sun = new THREE.DirectionalLight(0xfff2dd, 1.15);
  sun.position.set(200, 300, 100);
  scene.add(sun);
  const amb = new THREE.HemisphereLight(0xbfd4e8, 0x4a5a3a, 0.75);
  scene.add(amb);

  // sun disc
  const sunDisc = new THREE.Mesh(
    new THREE.SphereGeometry(30, 16, 16),
    new THREE.MeshBasicMaterial({ color: 0xfff4c8, fog: false })
  );
  sunDisc.position.set(700, 500, 300);
  scene.add(sunDisc);

  return { sky, sun, amb };
}

// ---------- Trees (Wolfwood + scattered) ----------
function buildTrees(scene) {
  const trunkGeo = new THREE.CylinderGeometry(0.5, 0.8, 6, 6);
  const trunkMat = new THREE.MeshLambertMaterial({ color: 0x5a4230 });
  const leafGeo = new THREE.ConeGeometry(4, 9, 7);
  const leafMat = new THREE.MeshLambertMaterial({ color: 0x2e5a2e });
  const leafMat2 = new THREE.MeshLambertMaterial({ color: 0x3a6a38 });

  // deterministic grove: the same valley every visit, so lightning scars and
  // landmarks persist across sessions (visual jitter stays random)
  let seed = 20261205;
  const rnd = () => ((seed = (seed * 1664525 + 1013904223) >>> 0) / 4294967296);
  const spots = [];
  // Wolfwood cluster around (-180, 60)
  for (let i = 0; i < 90; i++) {
    const a = rnd() * Math.PI * 2;
    const r = 20 + rnd() * 110;
    spots.push([-180 + Math.cos(a) * r, 60 + Math.sin(a) * r]);
  }
  // scattered trees elsewhere (avoid village, lighthouse plateau, spring hollow, river)
  let tries = 0;
  while (spots.length < 220 && tries < 4000) {
    tries++;
    const x = (rnd() * 2 - 1) * (WORLD.HALF - 30);
    const z = (rnd() * 2 - 1) * (WORLD.HALF - 30);
    if (Math.hypot(x, z - 300) < 85) continue;                    // village
    if (Math.hypot(x + 40, z + 330) < 90) continue;               // lighthouse
    if (Math.hypot(x - 220, z - 180) < 60) continue;              // spring
    const riverX = -10 + Math.sin(z * 0.01) * 30;
    if (Math.abs(x - riverX) < 50) continue;                      // river
    spots.push([x, z]);
  }

  const group = new THREE.Group();
  const swayList = [];
  for (const [x, z] of spots) {
    const h = terrainHeight(x, z);
    if (h < WORLD.WATER_LEVEL + 1) continue;
    const s = 0.7 + Math.random() * 0.9;
    const trunk = new THREE.Mesh(trunkGeo, trunkMat);
    trunk.position.set(x, h + 3 * s, z);
    trunk.scale.setScalar(s);
    group.add(trunk);
    const leaves = new THREE.Mesh(leafGeo, Math.random() < 0.5 ? leafMat : leafMat2);
    leaves.position.set(x, h + (6 + 4) * s, z);
    leaves.scale.setScalar(s);
    group.add(leaves);
    swayList.push({
      m: leaves,
      ph: Math.random() * Math.PI * 2,
      sp: 0.7 + Math.random() * 0.6,
      amp: 0.02 + Math.random() * 0.025
    });
  }
  scene.add(group);
  return { group, swayList, leafMats: [leafMat, leafMat2] };
}

// ---------- Rocks & grass tufts ----------
function buildScatter(scene) {
  const rockGeo = new THREE.DodecahedronGeometry(1.4, 0);
  const rockMat = new THREE.MeshLambertMaterial({ color: 0x77736c });
  const group = new THREE.Group();

  for (let i = 0; i < 80; i++) {
    const x = (Math.random() * 2 - 1) * (WORLD.HALF - 20);
    const z = (Math.random() * 2 - 1) * (WORLD.HALF - 20);
    const h = terrainHeight(x, z);
    if (h < WORLD.WATER_LEVEL) continue;
    const rock = new THREE.Mesh(rockGeo, rockMat);
    const s = 0.4 + Math.random() * 1.6;
    rock.position.set(x, h + 0.3, z);
    rock.scale.set(s, s * (0.5 + Math.random() * 0.7), s);
    rock.rotation.y = Math.random() * Math.PI;
    group.add(rock);
  }

  // grass tufts (cheap cross-planes)
  const tuftGeo = new THREE.ConeGeometry(0.35, 1.2, 4);
  const tuftMat = new THREE.MeshLambertMaterial({ color: 0x6a9448 });
  for (let i = 0; i < 300; i++) {
    const x = (Math.random() * 2 - 1) * (WORLD.HALF - 20);
    const z = (Math.random() * 2 - 1) * (WORLD.HALF - 20);
    const h = terrainHeight(x, z);
    if (h < WORLD.WATER_LEVEL + 1 || h > 30) continue;
    const t = new THREE.Mesh(tuftGeo, tuftMat);
    t.position.set(x, h + 0.5, z);
    t.scale.setScalar(0.6 + Math.random() * 0.9);
    group.add(t);
  }

  scene.add(group);
  return group;
}

// ---------- Village of Emberstead (0, 300) ----------
// Chimney tops across the valley — the hearth-smoke system reads this list.
const CHIMNEY_SPOTS = [];
// Horizontal footprints of solid buildings (x, z, half-extents). The chase
// camera pulls in toward the rider when its desired spot falls inside one —
// inside a building the roof cone culls away and the clipped wall-top fills
// the bottom of the screen with a flat band.
const BUILD_FOOTPRINTS = [];

function buildVillage(scene) {
  const group = new THREE.Group();
  const wallMat = new THREE.MeshLambertMaterial({ color: 0xd8cbb2 });
  const roofMat = new THREE.MeshLambertMaterial({ color: 0x8a4a3a });
  SNOW_ROOF_MATS.push(roofMat);
  // lamplit windows: warm quads whose opacity the main loop raises after dark,
  // so the village glows like a lantern from the roads around it
  const winMat = new THREE.MeshBasicMaterial({ color: 0xffc37a, transparent: true, opacity: 0, fog: false });
  const winGeo = new THREE.PlaneGeometry(0.9, 1.0);

  function house(x, z, w, d, rh) {
    const h = terrainHeight(x, z);
    const body = new THREE.Mesh(new THREE.BoxGeometry(w, 5, d), wallMat);
    body.position.set(x, h + 2.5, z);
    group.add(body);
    const roof = new THREE.Mesh(new THREE.ConeGeometry(Math.max(w, d) * 0.78, rh, 4), roofMat);
    roof.position.set(x, h + 5 + rh / 2, z);
    roof.rotation.y = Math.PI / 4;
    group.add(roof);
    // stone chimney on the roof slope — the hearth smoke reads CHIMNEY_SPOTS
    const chim = new THREE.Mesh(new THREE.BoxGeometry(0.9, 2.6, 0.9), roofMat);
    chim.position.set(x + w * 0.28, h + 5 + rh * 0.45, z + d * 0.28);
    group.add(chim);
    CHIMNEY_SPOTS.push({ x: chim.position.x, y: chim.position.y + 1.5, z: chim.position.z });
    BUILD_FOOTPRINTS.push({ x, z, hw: w / 2, hd: d / 2 });
    // two lamplit windows on the street face, one on each gable end
    const wy = h + 2.9;
    const w1 = new THREE.Mesh(winGeo, winMat); w1.position.set(x - w * 0.22, wy, z + d / 2 + 0.06); group.add(w1);
    const w2 = new THREE.Mesh(winGeo, winMat); w2.position.set(x + w * 0.22, wy, z + d / 2 + 0.06); group.add(w2);
    const w3 = new THREE.Mesh(winGeo, winMat); w3.position.set(x + w / 2 + 0.06, wy, z); w3.rotation.y = Math.PI / 2; group.add(w3);
    const w4 = new THREE.Mesh(winGeo, winMat); w4.position.set(x - w / 2 - 0.06, wy, z); w4.rotation.y = Math.PI / 2; group.add(w4);
    return { x, z, y: h };
  }

  const houses = [
    house(-20, 285, 9, 7, 4), house(18, 290, 8, 8, 4),
    house(-30, 315, 7, 7, 3.5), house(25, 318, 9, 6, 4),
    house(0, 330, 8, 7, 4), house(-8, 262, 6, 6, 3),
    house(35, 275, 6, 6, 3)
  ];

  // Grandpa's porch house (goal of final chapter) — a bit bigger with a light
  const gp = house(-2, 305, 11, 9, 5);
  const porchLight = new THREE.PointLight(0xffcc77, 1.4, 40);
  porchLight.position.set(gp.x + 5, gp.y + 4, gp.z + 5);
  group.add(porchLight);

  // well in the middle
  const well = new THREE.Mesh(new THREE.CylinderGeometry(2, 2.2, 1.6, 10), rockMat());
  function rockMat() { return new THREE.MeshLambertMaterial({ color: 0x77736c }); }
  well.position.set(5, terrainHeight(5, 300) + 0.8, 300);
  group.add(well);

  scene.add(group);
  return { group, houses, grandpa: gp, windowMats: [winMat] };
}

// ---------- Mara's cabin in the Wolfwood (-180, 60) ----------
function buildCabin(scene) {
  const x = -172, z = 52;
  const h = terrainHeight(x, z);
  const group = new THREE.Group();
  const wallMat = new THREE.MeshLambertMaterial({ color: 0x6a5138 });
  const roofMat = new THREE.MeshLambertMaterial({ color: 0x4a3a2a });
  SNOW_ROOF_MATS.push(roofMat);

  const body = new THREE.Mesh(new THREE.BoxGeometry(8, 4.5, 6), wallMat);
  body.position.set(x, h + 2.25, z);
  group.add(body);
  const roof = new THREE.Mesh(new THREE.ConeGeometry(6.5, 3, 4), roofMat);
  roof.position.set(x, h + 4.5 + 1.5, z);
  roof.rotation.y = Math.PI / 4;
  group.add(roof);
  BUILD_FOOTPRINTS.push({ x, z, hw: 4, hd: 3 });

  // chimney smoke (simple animated sprite-less puffs handled in main loop)
  const chimney = new THREE.Mesh(new THREE.BoxGeometry(1, 2.5, 1), wallMat);
  chimney.position.set(x + 2.5, h + 7, z);
  CHIMNEY_SPOTS.push({ x: x + 2.5, y: h + 8.4, z: z });
  group.add(chimney);

  scene.add(group);
  return { group, x, z, y: h };
}

// ---------- The Hunter's Hideout: a derelict hunting cabin deep in the Wolfwood ----------
// Tucked behind a rise at (-250, 130), out of sight from the road. The outlaw's stash.
function buildHideout(scene) {
  const x = -250, z = 130;
  const h = terrainHeight(x, z);
  const group = new THREE.Group();

  const wallMat = new THREE.MeshLambertMaterial({ color: 0x4a3c2c });   // weathered darker than Mara's
  const roofMat = new THREE.MeshLambertMaterial({ color: 0x332a20 });
  const stoneMat = new THREE.MeshLambertMaterial({ color: 0x5a564e });

  // main cabin, half-sunk into the rise like a burrow
  const body = new THREE.Mesh(new THREE.BoxGeometry(7, 4, 5.5), wallMat);
  body.position.set(x, h + 1.8, z);
  group.add(body);
  // sagging roof (slightly rotated for age)
  const roof = new THREE.Mesh(new THREE.ConeGeometry(5.8, 2.6, 4), roofMat);
  roof.position.set(x, h + 3.8 + 1.3, z);
  roof.rotation.y = Math.PI / 4;
  roof.rotation.z = 0.06;
  group.add(roof);

  // stone hearth out the back with a cold fire ring
  const hearth = new THREE.Mesh(new THREE.BoxGeometry(2.2, 1.4, 1.6), stoneMat);
  hearth.position.set(x - 4.5, h + 0.7, z - 1);
  group.add(hearth);
  for (let i = 0; i < 7; i++) {
    const a = (i / 7) * Math.PI * 2;
    const stone = new THREE.Mesh(new THREE.DodecahedronGeometry(0.3, 0), stoneMat);
    stone.position.set(x - 6.2 + Math.cos(a) * 1.1, h + 0.15, z + 2.5 + Math.sin(a) * 1.1);
    group.add(stone);
  }

  // a lean-to shelter on the open side
  const leanRoof = new THREE.Mesh(new THREE.BoxGeometry(5, 0.2, 3.5), roofMat);
  leanRoof.position.set(x + 4.5, h + 2.6, z + 1);
  leanRoof.rotation.z = -0.35;
  group.add(leanRoof);
  for (const [px, pz] of [[x + 6.6, z + 2.4], [x + 6.6, z - 0.4]]) {
    const post = new THREE.Mesh(new THREE.CylinderGeometry(0.12, 0.14, 2.6, 5), wallMat);
    post.position.set(px, h + 1.3, pz);
    group.add(post);
  }

  // stash crate + a wolf-pelt rug over it (the "bank")
  const crate = new THREE.Mesh(new THREE.BoxGeometry(1.4, 1, 1), new THREE.MeshLambertMaterial({ color: 0x6a5138 }));
  crate.position.set(x + 2, h + 0.5, z + 3.2);
  group.add(crate);
  const pelt = new THREE.Mesh(new THREE.BoxGeometry(1.5, 0.12, 1.1), new THREE.MeshLambertMaterial({ color: 0x8a8f96 }));
  pelt.position.set(x + 2, h + 1.06, z + 3.2);
  pelt.rotation.y = 0.2;
  group.add(pelt);

  // a carved mark on the doorpost: three stars (the outlaw's sign)
  const markMat = new THREE.MeshBasicMaterial({ color: 0xf5b942 });
  for (let i = 0; i < 3; i++) {
    const star = new THREE.Mesh(new THREE.OctahedronGeometry(0.14, 0), markMat);
    star.position.set(x + 3.56, h + 2.6 - i * 0.5, z + 1.2);
    group.add(star);
  }

  // dead lantern on a hook (lights when you discover the place)
  const lanternPost = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.1, 2.2, 5), wallMat);
  lanternPost.position.set(x + 3.8, h + 1.1, z - 2.2);
  group.add(lanternPost);
  const lanternGlass = new THREE.Mesh(new THREE.BoxGeometry(0.35, 0.45, 0.35),
    new THREE.MeshLambertMaterial({ color: 0x554433, emissive: 0x000000 }));
  lanternGlass.position.set(x + 3.8, h + 2.3, z - 2.2);
  group.add(lanternGlass);
  const lanternLight = new THREE.PointLight(0xffaa55, 0, 16);
  lanternLight.position.set(x + 3.8, h + 2.3, z - 2.2);
  group.add(lanternLight);

  scene.add(group);
  return { group, x, z, y: h, lanternGlass, lanternLight, discovered: false };
}

// ---------- The Wolfwood cave (-205, 118): a rock knoll with a dark mouth ----------
// Deep in the grove, under the first tawny-owl roost — the owl's own door.
// Built facing the village road; the witness gate lives in main.js.
function buildCave(scene) {
  const x = -205, z = 118;
  const h = terrainHeight(x, z);
  const g = new THREE.Group();
  g.position.set(x, h, z);
  const th = Math.atan2(205, 182);   // mouth faces the village side
  g.rotation.y = th;

  const rockMat = new THREE.MeshLambertMaterial({ color: 0x5a564e });
  const rockDark = new THREE.MeshLambertMaterial({ color: 0x4c4841 });

  // the knoll: chunky flat facets read as rock better than a smooth sphere
  const knoll = new THREE.Mesh(new THREE.DodecahedronGeometry(7, 0), rockMat);
  knoll.scale.set(1.35, 0.8, 1.15);
  knoll.position.set(0, 0.4, -1.8);
  knoll.rotation.y = 0.6;
  g.add(knoll);
  // a second crag behind it for silhouette interest
  const crag = new THREE.Mesh(new THREE.DodecahedronGeometry(4.5, 0), rockDark);
  crag.scale.set(1, 1.15, 1);
  crag.position.set(2.6, 1.2, -4.2);
  crag.rotation.y = 1.9;
  g.add(crag);
  // shoulder boulders flanking the mouth so the void reads as a door between rocks
  const sh1 = new THREE.Mesh(new THREE.DodecahedronGeometry(2.4, 0), rockDark);
  sh1.position.set(-4.8, 0.3, 3.8);
  sh1.scale.set(1, 0.8, 0.9);
  g.add(sh1);
  const sh2 = new THREE.Mesh(new THREE.DodecahedronGeometry(2.0, 0), rockMat);
  sh2.position.set(4.6, 0.2, 4.4);
  sh2.scale.set(1.1, 0.75, 1);
  g.add(sh2);

  // the mouth: black disc capping a back-side tunnel — depth when seen at an angle.
  // sunk into the knoll's face so the hole reads recessed, not pasted on.
  const voidMat = new THREE.MeshBasicMaterial({ color: 0x060809 });
  const mouth = new THREE.Mesh(new THREE.CircleGeometry(2.1, 20), voidMat);
  mouth.position.set(0, 1.5, 5.4);
  mouth.scale.set(1.12, 0.92, 1);   // a perfect circle reads as a decal; skew it wild
  mouth.rotation.z = 0.18;
  g.add(mouth);
  const tunnel = new THREE.Mesh(new THREE.CylinderGeometry(2.0, 2.3, 8, 14, 1, true),
    new THREE.MeshBasicMaterial({ color: 0x060809, side: THREE.BackSide }));
  tunnel.rotation.x = Math.PI / 2;
  tunnel.position.set(0, 1.5, 1.8);
  g.add(tunnel);
  // rock apron under the mouth so the void meets the ground through stone
  const apron = new THREE.Mesh(new THREE.DodecahedronGeometry(2.9, 0), rockDark);
  apron.scale.set(1.2, 0.35, 0.9);
  apron.position.set(0, 0.1, 5.2);
  g.add(apron);

  // rim stones arcing across the mouth's base
  for (let i = 0; i < 6; i++) {
    const a = Math.PI * (0.2 + 0.6 * i / 5);
    const rs = new THREE.Mesh(new THREE.DodecahedronGeometry(0.5 + Math.random() * 0.5, 0), rockDark);
    rs.position.set(Math.cos(a) * 3.4, 0.3, 4.6 + Math.sin(a) * 1.8);
    rs.scale.y = 0.7;
    rs.rotation.y = Math.random() * 3;
    g.add(rs);
  }
  // moss at the base — the cave has stood here a long time
  const mossMat = new THREE.MeshLambertMaterial({ color: 0x3a5a34 });
  for (const [mx, mz, ms] of [[-3.4, 5.6, 1.4], [3.6, 5.2, 1.1], [0.4, 7.0, 0.9]]) {
    const m = new THREE.Mesh(new THREE.SphereGeometry(ms, 7, 5), mossMat);
    m.scale.y = 0.25;
    m.position.set(mx, 0.05, mz);
    g.add(m);
  }

  scene.add(g);
  const mouthPos = new THREE.Vector3(x + Math.sin(th) * 7, h + 1.5, z + Math.cos(th) * 7);
  return { group: g, mouth: mouthPos };
}

// ---------- Wanderer's Camp (80, 190): a waystation between the mill and the spring ----------
function buildWaysideCamp(scene) {
  const x = 80, z = 190;
  const h = terrainHeight(x, z);
  const group = new THREE.Group();

  // big central fire pit: wide stone ring + crossed logs
  const ringMat = new THREE.MeshLambertMaterial({ color: 0x6e6a63 });
  for (let i = 0; i < 12; i++) {
    const a = (i / 12) * Math.PI * 2;
    const stone = new THREE.Mesh(new THREE.DodecahedronGeometry(0.55, 0), ringMat);
    stone.position.set(Math.cos(a) * 1.9, 0.25, Math.sin(a) * 1.9);
    stone.rotation.y = a * 3;
    group.add(stone);
  }
  const logMat = new THREE.MeshLambertMaterial({ color: 0x4a3220 });
  for (let i = 0; i < 5; i++) {
    const log = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.26, 2.2, 5), logMat);
    log.position.set(0, 0.4 + (i % 2) * 0.3, 0);
    log.rotation.z = Math.PI / 2 - 0.25;
    log.rotation.y = (i / 5) * Math.PI;
    group.add(log);
  }
  // charred center + ember bed (glows at night)
  const emberMat = new THREE.MeshLambertMaterial({ color: 0x331108, emissive: 0x000000 });
  const embers = new THREE.Mesh(new THREE.CylinderGeometry(1.1, 1.3, 0.25, 8), emberMat);
  embers.position.y = 0.15;
  group.add(embers);
  const fireLight = new THREE.PointLight(0xff8830, 0, 34);
  fireLight.position.set(0, 1.6, 0);
  group.add(fireLight);

  // two log benches around the fire
  for (let i = 0; i < 2; i++) {
    const a = i * Math.PI * 0.7 + 0.4;
    const bench = new THREE.Mesh(new THREE.CylinderGeometry(0.35, 0.35, 3.4, 6), logMat);
    bench.position.set(Math.cos(a) * 4.2, 0.35, Math.sin(a) * 4.2);
    bench.rotation.z = Math.PI / 2;
    bench.rotation.y = a + Math.PI / 2;
    group.add(bench);
  }

  // canvas teepee: three poles + tilted canvas cone, sleep marker inside
  const tx = -6.5, tz = 3.5;
  const poleMat = new THREE.MeshLambertMaterial({ color: 0x5a4632 });
  for (let i = 0; i < 3; i++) {
    const a = (i / 3) * Math.PI * 2 + 0.5;
    const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.09, 0.12, 5.4, 5), poleMat);
    pole.position.set(tx + Math.cos(a) * 1.1, 2.6, tz + Math.sin(a) * 1.1);
    pole.rotation.z = Math.cos(a) * 0.42;
    pole.rotation.x = -Math.sin(a) * 0.42;
    group.add(pole);
  }
  const canvasMat = new THREE.MeshLambertMaterial({ color: 0xb8a888, side: THREE.DoubleSide });
  const teepee = new THREE.Mesh(new THREE.ConeGeometry(2.1, 4.6, 7, true), canvasMat);
  teepee.position.set(tx, 2.3, tz);
  group.add(teepee);
  // sleeping roll + a small bedroll bundle at the teepee door
  const roll = new THREE.Mesh(new THREE.CylinderGeometry(0.32, 0.32, 1.9, 6),
    new THREE.MeshLambertMaterial({ color: 0x7a4a3a }));
  roll.position.set(tx + 0.4, 0.32, tz + 0.4);
  roll.rotation.z = Math.PI / 2;
  group.add(roll);

  // supply crate + water barrel near the fire
  const crate = new THREE.Mesh(new THREE.BoxGeometry(1.1, 0.9, 0.8),
    new THREE.MeshLambertMaterial({ color: 0x6a5236 }));
  crate.position.set(3.4, 0.45, -2.6);
  crate.rotation.y = 0.5;
  group.add(crate);
  const barrel = new THREE.Mesh(new THREE.CylinderGeometry(0.5, 0.45, 1.1, 8),
    new THREE.MeshLambertMaterial({ color: 0x54402c }));
  barrel.position.set(-3.2, 0.55, -3.0);
  group.add(barrel);

  // drying rack: two posts + crossbar with hanging pelts/herbs
  const rx = 5.8, rz = 3.2;
  for (const s of [-1.4, 1.4]) {
    const post = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.1, 2.6, 5), poleMat);
    post.position.set(rx + s * 0.7, 1.3, rz - s * 0.7);
    group.add(post);
  }
  const crossbar = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.06, 3.2, 5), poleMat);
  crossbar.position.set(rx, 2.5, rz);
  crossbar.rotation.z = Math.PI / 2;
  crossbar.rotation.y = -Math.PI / 4;
  group.add(crossbar);
  const peltMat = new THREE.MeshLambertMaterial({ color: 0x8a7a66, side: THREE.DoubleSide });
  for (let i = 0; i < 3; i++) {
    const pelt = new THREE.Mesh(new THREE.PlaneGeometry(0.7, 1.0), peltMat);
    const t = (i - 1) * 0.9;
    pelt.position.set(rx + t * 0.7, 1.9, rz - t * 0.7);
    pelt.rotation.y = -Math.PI / 4;
    group.add(pelt);
  }

  // a leaning "you are here" signpost at the trail junction
  const signPost = new THREE.Mesh(new THREE.CylinderGeometry(0.09, 0.11, 2.4, 5), poleMat);
  signPost.position.set(2.5, 1.2, 5.5);
  signPost.rotation.z = 0.12;
  group.add(signPost);
  const signBoard = new THREE.Mesh(new THREE.BoxGeometry(1.7, 0.5, 0.08),
    new THREE.MeshLambertMaterial({ color: 0x7a6244 }));
  signBoard.position.set(2.6, 2.1, 5.5);
  signBoard.rotation.z = 0.12;
  group.add(signBoard);

  group.position.set(x, h, z);
  scene.add(group);
  return { group, x, z, y: h, fireLight, emberMat, discovered: false };
}

// ---------- Lighthouse (-40, -330) on the cliffs ----------
function buildLighthouse(scene) {
  const x = -40, z = -330;
  const h = terrainHeight(x, z);
  const group = new THREE.Group();

  // tower: stacked cylinders, white with red bands
  const whiteMat = new THREE.MeshLambertMaterial({ color: 0xe8e4da });
  const redMat = new THREE.MeshLambertMaterial({ color: 0xb03a2e });
  let y = h;
  for (let i = 0; i < 6; i++) {
    const rTop = 5 - i * 0.45, rBot = 5.6 - i * 0.45;
    const seg = new THREE.Mesh(new THREE.CylinderGeometry(rTop, rBot, 7, 12), i % 2 ? redMat : whiteMat);
    seg.position.set(x, y + 3.5, z);
    group.add(seg);
    y += 7;
  }
  // lamp room
  const lampRoom = new THREE.Mesh(
    new THREE.CylinderGeometry(3.4, 3.4, 4, 10),
    new THREE.MeshLambertMaterial({ color: 0x2a2a2e })
  );
  lampRoom.position.set(x, y + 2, z);
  group.add(lampRoom);

  // the beacon (starts dark; lit at story end)
  const beaconMat = new THREE.MeshLambertMaterial({ color: 0x554433, emissive: 0x000000 });
  const beacon = new THREE.Mesh(new THREE.SphereGeometry(2.2, 12, 12), beaconMat);
  beacon.position.set(x, y + 2, z);
  group.add(beacon);

  const beaconLight = new THREE.PointLight(0x66ccff, 0, 900);
  beaconLight.position.set(x, y + 2, z);
  group.add(beaconLight);

  // rotating beam (cone), hidden until lit
  const beamMat = new THREE.MeshBasicMaterial({
    color: 0x88ddff, transparent: true, opacity: 0.25, side: THREE.DoubleSide, fog: false
  });
  const beam = new THREE.Mesh(new THREE.ConeGeometry(14, 260, 12, 1, true), beamMat);
  beam.rotation.z = Math.PI / 2;
  beam.position.set(x + 130, y + 2, z);
  beam.visible = false;
  group.add(beam);

  // gate posts at the path top
  const postMat = new THREE.MeshLambertMaterial({ color: 0x4a3a2a });
  for (const dx of [-3, 3]) {
    const post = new THREE.Mesh(new THREE.CylinderGeometry(0.4, 0.4, 4, 6), postMat);
    post.position.set(x + dx, terrainHeight(x + dx, z + 25) + 2, z + 25);
    group.add(post);
  }

  scene.add(group);
  return { group, x, z, y, beacon, beaconLight, beam, lampY: y + 2 };
}

// ---------- Grandpa's marker (chapter 1 goal) near (60, -140) ----------
function buildMarker(scene) {
  const x = 60, z = -140;
  const h = terrainHeight(x, z);
  const group = new THREE.Group();
  const stone = new THREE.Mesh(
    new THREE.BoxGeometry(2.2, 3, 0.7),
    new THREE.MeshLambertMaterial({ color: 0x8a867e })
  );
  stone.position.set(x, h + 1.5, z);
  group.add(stone);

  // split oak beside it
  const trunk = new THREE.Mesh(
    new THREE.CylinderGeometry(0.9, 1.3, 8, 7),
    new THREE.MeshLambertMaterial({ color: 0x5a4230 })
  );
  trunk.position.set(x + 5, h + 4, z - 2);
  group.add(trunk);
  const crown = new THREE.Mesh(
    new THREE.SphereGeometry(5.5, 8, 7),
    new THREE.MeshLambertMaterial({ color: 0x3a6a38 })
  );
  crown.position.set(x + 5, h + 10, z - 2);
  group.add(crown);

  // small bronze memorial plaque on the stone's face
  const plaque = new THREE.Mesh(
    new THREE.BoxGeometry(1.4, 0.9, 0.08),
    new THREE.MeshLambertMaterial({ color: 0x8a6a3a, emissive: 0x2a1a08, emissiveIntensity: 0.3 })
  );
  plaque.position.set(x, h + 1.8, z + 0.4);
  group.add(plaque);

  scene.add(group);
  return { group, x, z };
}

// ---------- Collectibles (lanterns / spring lanterns) ----------
function buildCollectibles(scene, spots, color) {
  const items = [];
  for (const s of spots) {
    const h = terrainHeight(s.x, s.z);
    const g = new THREE.Group();
    const body = new THREE.Mesh(
      new THREE.OctahedronGeometry(1.1, 0),
      new THREE.MeshLambertMaterial({ color, emissive: color, emissiveIntensity: 0.5 })
    );
    g.add(body);
    const glow = new THREE.PointLight(color, 0.9, 18);
    g.add(glow);
    g.position.set(s.x, h + 2.2, s.z);
    scene.add(g);
    items.push({ mesh: g, baseY: h + 2.2, taken: false });
  }
  return items;
}

// ---------- Clouds ----------
function buildClouds(scene) {
  const group = new THREE.Group();
  const mat = new THREE.MeshLambertMaterial({ color: 0xffffff, transparent: true, opacity: 0.85 });
  for (let i = 0; i < 18; i++) {
    const c = new THREE.Group();
    const puffs = 3 + Math.floor(Math.random() * 3);
    for (let j = 0; j < puffs; j++) {
      const p = new THREE.Mesh(new THREE.SphereGeometry(8 + Math.random() * 10, 7, 6), mat);
      p.position.set(j * 12 - puffs * 5, Math.random() * 4, Math.random() * 8);
      p.scale.y = 0.5;
      c.add(p);
    }
    c.position.set(
      (Math.random() * 2 - 1) * WORLD.HALF,
      130 + Math.random() * 60,
      (Math.random() * 2 - 1) * WORLD.HALF
    );
    c.userData.speed = 1.5 + Math.random() * 2;
    group.add(c);
  }
  scene.add(group);
  return group;
}

// ---------- Deer (wildlife that flees the rider) ----------
function buildDeer(scene, count = 8) {
  const bodyMat = new THREE.MeshLambertMaterial({ color: 0x9a6b42 });
  const legMat = new THREE.MeshLambertMaterial({ color: 0x7a5232 });
  const deer = [];
  for (let i = 0; i < count; i++) {
    const g = new THREE.Group();
    const body = new THREE.Mesh(new THREE.BoxGeometry(0.7, 0.75, 1.5), bodyMat);
    body.position.y = 1.15;
    g.add(body);
    const neck = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.7, 0.3), bodyMat);
    neck.position.set(0, 1.7, 0.65);
    neck.rotation.x = 0.4;
    g.add(neck);
    const head = new THREE.Mesh(new THREE.BoxGeometry(0.26, 0.3, 0.5), bodyMat);
    head.position.set(0, 2.05, 0.95);
    g.add(head);
    for (const s of [-1, 1]) {
      const antler = new THREE.Mesh(new THREE.ConeGeometry(0.05, 0.55, 4), legMat);
      antler.position.set(s * 0.12, 2.35, 0.85);
      antler.rotation.z = s * -0.4;
      g.add(antler);
    }
    const legs = [];
    for (const [lx, lz] of [[-0.22, 0.55], [0.22, 0.55], [-0.22, -0.55], [0.22, -0.55]]) {
      const leg = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.85, 0.14), legMat);
      leg.position.set(lx, 0.42, lz);
      g.add(leg);
      legs.push(leg);
    }
    // place in wolfwood / scattered
    let x, z;
    if (i < 5) { x = -180 + (Math.random() - 0.5) * 160; z = 60 + (Math.random() - 0.5) * 160; }
    else { x = (Math.random() - 0.5) * 700; z = (Math.random() - 0.5) * 700; }
    g.position.set(x, terrainHeight(x, z), z);
    scene.add(g);
    deer.push({ group: g, legs, home: { x, z }, state: 'graze', timer: Math.random() * 5, fleeDir: 0, phase: Math.random() * 10 });
  }
  return deer;
}

function updateDeer(deerList, dt, riderPos) {
  const t = performance.now() * 0.001;
  for (const d of deerList) {
    const dist = Math.hypot(d.group.position.x - riderPos.x, d.group.position.z - riderPos.z);
    if (dist < 22 && d.state !== 'flee') {
      d.state = 'flee';
      d.timer = 3 + Math.random() * 2;
      d.fleeDir = Math.atan2(d.group.position.x - riderPos.x, d.group.position.z - riderPos.z);
    }
    if (d.state === 'flee') {
      d.timer -= dt;
      const sp = 9;
      d.group.position.x += Math.sin(d.fleeDir) * sp * dt;
      d.group.position.z += Math.cos(d.fleeDir) * sp * dt;
      d.group.rotation.y = d.fleeDir;
      // leg scurry
      d.legs.forEach((leg, i) => { leg.rotation.x = Math.sin(t * 18 + i * Math.PI) * 0.7; });
      if (d.timer <= 0) d.state = 'graze';
    } else {
      // graze: bob head occasionally, wander near home
      d.timer -= dt;
      if (d.timer <= 0) {
        d.timer = 4 + Math.random() * 6;
        d.wanderDir = Math.random() * Math.PI * 2;
      }
      const hx = d.group.position.x - d.home.x, hz = d.group.position.z - d.home.z;
      if (Math.hypot(hx, hz) > 40) d.wanderDir = Math.atan2(d.home.x - d.group.position.x, d.home.z - d.group.position.z);
      if (d.wanderDir !== undefined && Math.random() < 0.5) {
        d.group.position.x += Math.sin(d.wanderDir) * 0.8 * dt;
        d.group.position.z += Math.cos(d.wanderDir) * 0.8 * dt;
        d.group.rotation.y = d.wanderDir;
      }
      d.legs.forEach(leg => { leg.rotation.x *= 0.9; });
    }
    d.group.position.y = terrainHeight(d.group.position.x, d.group.position.z);
  }
}

// ---------- Wildflower meadow (instanced) ----------
function buildMeadow(scene) {
  // a big meadow patch south of the village
  const cx = 60, cz = 220, R = 70;
  const count = 900;
  const geo = new THREE.ConeGeometry(0.12, 0.55, 4);
  geo.translate(0, 0.27, 0);
  const mat = new THREE.MeshLambertMaterial({ color: 0xffffff });
  const inst = new THREE.InstancedMesh(geo, mat, count);
  const dummy = new THREE.Object3D();
  const color = new THREE.Color();
  const palette = [0xe86a8a, 0xf5d998, 0x9a7ae8, 0xffffff, 0xe8a04a];
  let placed = 0;
  for (let i = 0; i < count * 3 && placed < count; i++) {
    const a = Math.random() * Math.PI * 2;
    const r = Math.sqrt(Math.random()) * R;
    const x = cx + Math.cos(a) * r, z = cz + Math.sin(a) * r;
    const h = terrainHeight(x, z);
    if (h < WORLD.WATER_LEVEL + 1) continue;
    dummy.position.set(x, h, z);
    dummy.scale.setScalar(0.7 + Math.random() * 0.8);
    dummy.rotation.y = Math.random() * Math.PI;
    dummy.updateMatrix();
    inst.setMatrixAt(placed, dummy.matrix);
    inst.setColorAt(placed, color.setHex(palette[Math.floor(Math.random() * palette.length)]));
    placed++;
  }
  inst.count = placed;
  inst.instanceMatrix.needsUpdate = true;
  if (inst.instanceColor) inst.instanceColor.needsUpdate = true;
  scene.add(inst);
  return inst;
}

// ---------- Dirt road network (ribbon meshes draped on terrain) ----------
// waypoints in world coords; roads are catmull-smoothed ribbons. Shared with
// anything that travels the valley (the dusk wagon rides ROAD_PATHS[0]).
const ROAD_PATHS = [
  // village -> marker -> wolfwood (the old south road)
  [[0, 295], [20, 250], [45, 180], [60, 60], [60, -60], [30, -120], [-40, -60], [-120, 0], [-172, 52]],
  // village -> spring hollow (east trail)
  [[5, 300], [70, 280], [140, 240], [190, 200], [218, 182]],
  // marker area -> cliffs base (west track)
  [[60, -140], [10, -190], [-30, -240], [-40, -295]],
  // village fields loop
  [[-25, 290], [-45, 260], [-20, 235], [20, 240], [35, 270], [10, 292]]
];

function densifyPath(path) {
  const pts = [];
  for (let i = 0; i < path.length - 1; i++) {
    const [x0, z0] = path[i], [x1, z1] = path[i + 1];
    const steps = Math.max(2, Math.ceil(Math.hypot(x1 - x0, z1 - z0) / 6));
    for (let s = 0; s < steps; s++) {
      const t = s / steps;
      pts.push([x0 + (x1 - x0) * t, z0 + (z1 - z0) * t]);
    }
  }
  pts.push(path[path.length - 1]);
  return pts;
}

function buildRoads(scene) {
  const group = new THREE.Group();
  const roadMat = new THREE.MeshLambertMaterial({ color: 0x8a7452, polygonOffset: true, polygonOffsetFactor: -2 });
  const W = 3.2; // half-width

  for (const path of ROAD_PATHS) {
    const pts = densifyPath(path);

    // build ribbon geometry
    const verts = [], idx = [];
    for (let i = 0; i < pts.length; i++) {
      const [x, z] = pts[i];
      // direction
      const prev = pts[Math.max(0, i - 1)], next = pts[Math.min(pts.length - 1, i + 1)];
      let dx = next[0] - prev[0], dz = next[1] - prev[1];
      const len = Math.hypot(dx, dz) || 1;
      dx /= len; dz /= len;
      // perpendicular
      const px = -dz, pz = dx;
      for (const side of [-1, 1]) {
        const vx = x + px * W * side, vz = z + pz * W * side;
        verts.push(vx, terrainHeight(vx, vz) + 0.12, vz);
      }
      if (i < pts.length - 1) {
        const a = i * 2;
        idx.push(a, a + 1, a + 2, a + 1, a + 3, a + 2);
      }
    }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.Float32BufferAttribute(verts, 3));
    geo.setIndex(idx);
    geo.computeVertexNormals();
    const mesh = new THREE.Mesh(geo, roadMat);
    group.add(mesh);
  }
  scene.add(group);
  return group;
}

// ---------- Watchtower ruin on the cliffs (photo spot) ----------
function buildWatchtower(scene) {
  const x = 10, z = -255;
  const h = terrainHeight(x, z);
  const group = new THREE.Group();
  const stoneMat = new THREE.MeshLambertMaterial({ color: 0x7a766e });
  const darkStone = new THREE.MeshLambertMaterial({ color: 0x5a564e });

  // broken circular tower: two courses of blocks with a gap
  const courses = [
    { y: 0, r: 4.2, hgt: 2.6, skip: [] },
    { y: 2.6, r: 3.8, hgt: 2.2, skip: [2, 3] },
    { y: 4.8, r: 3.4, hgt: 1.4, skip: [1, 2, 3, 9] }
  ];
  for (const c of courses) {
    const blocks = 12;
    for (let i = 0; i < blocks; i++) {
      if (c.skip.includes(i)) continue;
      const a = (i / blocks) * Math.PI * 2;
      const block = new THREE.Mesh(new THREE.BoxGeometry(2.0, c.hgt, 1.1), i % 3 ? stoneMat : darkStone);
      block.position.set(x + Math.cos(a) * c.r, h + c.y + c.hgt / 2, z + Math.sin(a) * c.r);
      block.rotation.y = -a + Math.PI / 2;
      // slight random tilt for ruin feel
      block.rotation.z = (Math.sin(i * 7.3) * 0.06);
      group.add(block);
    }
  }
  // fallen blocks around the base
  for (let i = 0; i < 7; i++) {
    const a = Math.random() * Math.PI * 2, r = 5 + Math.random() * 4;
    const fx = x + Math.cos(a) * r, fz = z + Math.sin(a) * r;
    const block = new THREE.Mesh(new THREE.BoxGeometry(1.6, 0.9, 1), stoneMat);
    block.position.set(fx, terrainHeight(fx, fz) + 0.4, fz);
    block.rotation.set(Math.random() * 0.4, Math.random() * Math.PI, Math.random() * 0.3);
    group.add(block);
  }
  scene.add(group);
  return { group, x, z };
}

// ---------- Rope footbridge over the river ----------
function buildBridge(scene) {
  const bz = -60;
  const cx = -10 + Math.sin(bz * 0.01) * 30;   // river center at this z
  const span = 52;
  const group = new THREE.Group();
  const woodMat = new THREE.MeshLambertMaterial({ color: 0x6a5138 });
  const darkWood = new THREE.MeshLambertMaterial({ color: 0x4a3826 });
  const ropeMat = new THREE.MeshLambertMaterial({ color: 0x9a8a6a });

  const deckY = WORLD.WATER_LEVEL + 3.5;       // deck height above water
  const nPlanks = 26;
  const plankGeo = new THREE.BoxGeometry(3.6, 0.14, 0.75);
  for (let i = 0; i < nPlanks; i++) {
    const t = i / (nPlanks - 1);
    const x = cx - span / 2 + t * span;
    const arc = Math.sin(t * Math.PI) * 1.1;   // gentle arch
    const plank = new THREE.Mesh(plankGeo, i % 2 ? woodMat : darkWood);
    plank.position.set(x, deckY + arc, bz);
    plank.rotation.z = Math.cos(t * Math.PI) * 0.06;
    group.add(plank);
  }

  // posts at both ends + mid supports
  for (const t of [0, 0.5, 1]) {
    const x = cx - span / 2 + t * span;
    const arc = Math.sin(t * Math.PI) * 1.1;
    for (const side of [-1, 1]) {
      const post = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.22, 3.2, 6), darkWood);
      post.position.set(x, deckY + arc + 1.6, bz + side * 1.9);
      group.add(post);
    }
  }

  // rope handrails (segmented lines following the arch)
  for (const side of [-1, 1]) {
    let prev = null;
    for (let i = 0; i <= nPlanks; i += 2) {
      const t = i / (nPlanks - 1);
      const x = cx - span / 2 + t * span;
      const arc = Math.sin(t * Math.PI) * 1.1;
      const sag = Math.sin(t * Math.PI * 4) * 0.12;   // rope sag between posts
      const p = new THREE.Vector3(x, deckY + arc + 2.6 + sag, bz + side * 1.9);
      if (prev) {
        const len = prev.distanceTo(p);
        const seg = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.05, len, 4), ropeMat);
        seg.position.copy(prev).add(p).multiplyScalar(0.5);
        seg.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), p.clone().sub(prev).normalize());
        group.add(seg);
      }
      prev = p;
    }
  }

  // ramps down to the banks so the road meets the deck
  for (const side of [-1, 1]) {
    const xEnd = cx + side * (span / 2 + 6);
    const hEnd = terrainHeight(xEnd, bz);
    const rampLen = Math.hypot(xEnd - (cx + side * span / 2), deckY - hEnd);
    const ramp = new THREE.Mesh(new THREE.BoxGeometry(rampLen, 0.3, 3.6), woodMat);
    ramp.position.set((xEnd + cx + side * span / 2) / 2, (deckY + hEnd) / 2, bz);
    ramp.rotation.z = side * Math.atan2(deckY - hEnd, Math.abs(xEnd - (cx + side * span / 2)));
    group.add(ramp);
  }

  scene.add(group);
  return { group, x: cx, z: bz, deckY };
}

// ---------- Sheep flock near the village ----------
function buildSheep(scene, count = 7) {
  const woolMat = new THREE.MeshLambertMaterial({ color: 0xe8e2d4 });
  const faceMat = new THREE.MeshLambertMaterial({ color: 0x2e2a26 });
  const sheep = [];
  for (let i = 0; i < count; i++) {
    const g = new THREE.Group();
    const body = new THREE.Mesh(new THREE.SphereGeometry(0.85, 8, 7), woolMat);
    body.scale.set(1.2, 0.95, 1);
    body.position.y = 1.05;
    g.add(body);
    // wool bumps
    for (let b = 0; b < 5; b++) {
      const bump = new THREE.Mesh(new THREE.SphereGeometry(0.34, 6, 5), woolMat);
      const a = (b / 5) * Math.PI * 2;
      bump.position.set(Math.cos(a) * 0.6, 1.25 + Math.sin(a * 2) * 0.2, Math.sin(a) * 0.5);
      g.add(bump);
    }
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
    // graze in a paddock east of the village
    const x = 55 + (Math.random() - 0.5) * 40, z = 265 + (Math.random() - 0.5) * 35;
    g.position.set(x, terrainHeight(x, z), z);
    scene.add(g);
    sheep.push({ group: g, legs, home: { x, z }, timer: Math.random() * 4, dir: Math.random() * Math.PI * 2 });
  }
  return sheep;
}

function updateSheep(list, dt, riderPos) {
  const t = performance.now() * 0.001;
  for (const s of list) {
    const dist = Math.hypot(s.group.position.x - riderPos.x, s.group.position.z - riderPos.z);
    if (dist < 8) {
      // scatter a little
      s.dir = Math.atan2(s.group.position.x - riderPos.x, s.group.position.z - riderPos.z);
      s.timer = 1.2;
    }
    s.timer -= dt;
    if (s.timer > 0) {
      const sp = dist < 8 ? 3.4 : 0.7;
      s.group.position.x += Math.sin(s.dir) * sp * dt;
      s.group.position.z += Math.cos(s.dir) * sp * dt;
      s.group.rotation.y = s.dir;
      s.legs.forEach((leg, i) => { leg.rotation.x = Math.sin(t * 8 + i * Math.PI) * 0.4; });
    } else {
      s.timer = 3 + Math.random() * 5;
      s.dir = Math.random() * Math.PI * 2;
      // drift back toward home if it wanders far
      const hx = s.group.position.x - s.home.x, hz = s.group.position.z - s.home.z;
      if (Math.hypot(hx, hz) > 26) s.dir = Math.atan2(s.home.x - s.group.position.x, s.home.z - s.group.position.z);
      s.legs.forEach(leg => { leg.rotation.x *= 0.85; });
      // grazing bob
      s.group.children[1].position.y = 1.25 + Math.sin(t * 1.5 + s.home.x) * 0.12;
    }
    s.group.position.y = terrainHeight(s.group.position.x, s.group.position.z);
  }
}

// ---------- Herons: wading in the river shallows, lifting off when approached ----------
// They make good on an old ambient line: "A heron lifts off the river, unhurried."
function buildHeron(scene, x, z) {
  const g = new THREE.Group();
  const plumeMat = new THREE.MeshLambertMaterial({ color: 0x9aa8b8 });
  const wingMat = new THREE.MeshLambertMaterial({ color: 0x7c8a9c });
  const darkMat = new THREE.MeshLambertMaterial({ color: 0x33383e });
  const beakMat = new THREE.MeshLambertMaterial({ color: 0xd8c06a });

  // long thin legs — they stand in the shallows
  const legs = [];
  for (const lx of [-0.14, 0.14]) {
    const leg = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.04, 1.7, 5), darkMat);
    leg.position.set(lx, 0.85, 0);
    g.add(leg); legs.push(leg);
  }
  // body
  const body = new THREE.Mesh(new THREE.SphereGeometry(0.5, 8, 7), plumeMat);
  body.scale.set(0.85, 0.8, 1.5);
  body.position.y = 1.95;
  g.add(body);
  const tail = new THREE.Mesh(new THREE.ConeGeometry(0.2, 0.66, 5), wingMat);
  tail.rotation.x = Math.PI / 2 + 0.4;
  tail.position.set(0, 2.0, -0.8);
  g.add(tail);
  // neck + head — neckG swings for the preen and the flight posture
  const neckG = new THREE.Group();
  neckG.position.set(0, 2.2, 0.5);
  g.add(neckG);
  const neckLow = new THREE.Mesh(new THREE.CylinderGeometry(0.09, 0.11, 0.9, 6), plumeMat);
  neckLow.position.set(0, 0.4, 0.1);
  neckLow.rotation.x = -0.2;
  neckG.add(neckLow);
  const neckUp = new THREE.Mesh(new THREE.CylinderGeometry(0.07, 0.09, 0.72, 6), plumeMat);
  neckUp.position.set(0, 1.0, 0.26);
  neckUp.rotation.x = 0.34;
  neckG.add(neckUp);
  const head = new THREE.Mesh(new THREE.SphereGeometry(0.16, 7, 6), plumeMat);
  head.position.set(0, 1.3, 0.42);
  neckG.add(head);
  const crest = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.05, 0.34), darkMat);
  crest.position.set(0, 1.42, 0.3);
  crest.rotation.x = 0.5;
  neckG.add(crest);
  const beak = new THREE.Mesh(new THREE.ConeGeometry(0.055, 0.6, 5), beakMat);
  beak.rotation.x = Math.PI / 2;
  beak.position.set(0, 1.28, 0.78);
  neckG.add(beak);
  // wings folded against the flanks; they spread and flap in flight
  const wings = [];
  for (const side of [-1, 1]) {
    const wing = new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.5, 1.45), wingMat);
    wing.position.set(side * 0.42, 2.0, -0.05);
    g.add(wing); wings.push(wing);
  }
  g.position.set(x, terrainHeight(x, z), z);
  g.rotation.y = Math.random() * Math.PI * 2;
  scene.add(g);
  return { group: g, legs, neckG, wings, body, state: 'perch', timer: 2 + Math.random() * 5, grace: 0, preenT: 0, runT: 0, target: null, flyY: 0, landY: 0, home: { x, z }, onTakeoff: null };
}

function updateHeron(h, dt, riderPos) {
  const t = performance.now() * 0.001;
  const g = h.group;
  const dist = Math.hypot(g.position.x - riderPos.x, g.position.z - riderPos.z);
  const clampW = v => Math.max(-430, Math.min(430, v));

  if (h.state === 'perch') {
    h.grace = Math.max(0, h.grace - dt);
    h.timer -= dt;
    if (h.timer <= 0) { h.preenT = 1.8; h.timer = 4 + Math.random() * 7; }
    if (h.preenT > 0) {
      h.preenT -= dt;
      h.neckG.rotation.x = Math.sin(h.preenT * 7) * 0.4 - 0.3;   // head down among the flank feathers
      h.neckG.rotation.z = Math.sin(h.preenT * 5) * 0.14;
    } else {
      h.neckG.rotation.x = Math.sin(t * 0.8 + h.home.x) * 0.06;   // idle, unhurried sway
      h.neckG.rotation.z *= 0.9;
    }
    h.legs.forEach(l => { l.rotation.x *= 0.9; });
    h.wings.forEach((w, i) => {
      const s = i === 0 ? -1 : 1;
      w.rotation.z *= 0.85;
      w.position.x += (s * 0.42 - w.position.x) * Math.min(1, dt * 4);
    });
    g.position.y = terrainHeight(g.position.x, g.position.z);
    if (dist < 11 && h.grace <= 0) { h.state = 'run'; h.runT = 0.7; h.body.rotation.x = -0.25; }
  } else if (h.state === 'run') {
    // a short scrambling hop before liftoff, away from the rider
    h.runT -= dt;
    const away = Math.atan2(g.position.x - riderPos.x, g.position.z - riderPos.z);
    g.rotation.y = away;
    g.position.x += Math.sin(away) * 5.5 * dt;
    g.position.z += Math.cos(away) * 5.5 * dt;
    g.position.y = terrainHeight(g.position.x, g.position.z) + Math.abs(Math.sin(t * 16)) * 0.22;
    h.legs.forEach((l, i) => { l.rotation.x = Math.sin(t * 18 + i * Math.PI) * 0.55; });
    h.neckG.rotation.x = -0.35;   // neck stretched out beside the body
    if (h.runT <= 0) {
      h.state = 'fly';
      h.body.rotation.x = 0;
      const a = away + (Math.random() - 0.5) * 0.9;
      const d = 55 + Math.random() * 40;
      h.target = { x: clampW(g.position.x + Math.sin(a) * d), z: clampW(g.position.z + Math.cos(a) * d) };
      h.flyY = terrainHeight(h.target.x, h.target.z) + 13 + Math.random() * 5;
      if (h.onTakeoff) h.onTakeoff();
    }
  } else if (h.state === 'fly') {
    const dx = h.target.x - g.position.x, dz = h.target.z - g.position.z;
    const d = Math.hypot(dx, dz);
    if (d < 1.6) {
      h.state = 'land';
      h.landY = terrainHeight(h.target.x, h.target.z);
    } else {
      const sp = 11;
      g.rotation.y = Math.atan2(dx, dz);
      g.position.x += (dx / d) * sp * dt;
      g.position.z += (dz / d) * sp * dt;
      g.position.y += (h.flyY - g.position.y) * Math.min(1, dt * 1.1);
      const flap = Math.sin(t * 9) * 0.55;
      h.wings.forEach((w, i) => {
        const s = i === 0 ? -1 : 1;
        w.rotation.z = s * (0.4 + flap * 0.5);
        w.position.x = s * 0.78;
      });
      h.legs.forEach(l => { l.rotation.x = 0.55; });   // trailing behind
      h.neckG.rotation.x = 0.25;                        // neck stretched forward
    }
  } else if (h.state === 'land') {
    g.position.y += (h.landY - g.position.y) * Math.min(1, dt * 2.4);
    const flap = Math.sin(t * 11) * 0.35;
    h.wings.forEach((w, i) => {
      const s = i === 0 ? -1 : 1;
      w.rotation.z = s * (0.55 + flap);
      w.position.x = s * 0.6;
    });
    h.neckG.rotation.x = 0.1;
    if (Math.abs(g.position.y - h.landY) < 0.12) {
      g.position.y = h.landY;
      h.state = 'perch';
      h.preenT = 0;
      h.timer = 3 + Math.random() * 6;
      h.grace = 5;   // a settled heron isn't spooked again for a few seconds
      h.home.x = g.position.x; h.home.z = g.position.z;
      h.body.rotation.x = 0;
    }
  }
}

// ---------- The Old Farmstead (120, 180): barn, silo, scarecrow, hay, and the crows ----------
// The south fields kept sheep and a fence line; this is where the bread came from.
function buildFarmstead(scene, fx, fz) {
  const x = fx, z = fz;
  const h = terrainHeight(x, z);
  const group = new THREE.Group();
  const barnMat = new THREE.MeshLambertMaterial({ color: 0x8a4030 });
  const roofMat = new THREE.MeshLambertMaterial({ color: 0x54402e });
  const woodMat = new THREE.MeshLambertMaterial({ color: 0x5a4230 });
  const darkWood = new THREE.MeshLambertMaterial({ color: 0x46351f });
  const stoneMat = new THREE.MeshLambertMaterial({ color: 0x9a948a });
  const strawMat = new THREE.MeshLambertMaterial({ color: 0xd8c078 });

  // the barn: red walls, pyramid roof, big double doors facing the meadow road
  const body = new THREE.Mesh(new THREE.BoxGeometry(11, 5.5, 7.5), barnMat);
  body.position.set(x, h + 2.75, z);
  group.add(body);
  const roof = new THREE.Mesh(new THREE.ConeGeometry(8.4, 3.2, 4), roofMat);
  roof.position.set(x, h + 7.1, z);
  roof.rotation.y = Math.PI / 4;
  group.add(roof);
  BUILD_FOOTPRINTS.push({ x, z, hw: 5.5, hd: 3.75 });
  for (const side of [-1, 1]) {
    const door = new THREE.Mesh(new THREE.BoxGeometry(1.7, 3.4, 0.16), darkWood);
    door.position.set(x + side * 0.9, h + 1.7, z + 3.8);
    group.add(door);
  }
  // hayloft window + hoist beam
  const loft = new THREE.Mesh(new THREE.BoxGeometry(0.9, 0.9, 0.2), darkWood);
  loft.position.set(x, h + 5.9, z + 3.3);
  group.add(loft);
  const beam = new THREE.Mesh(new THREE.CylinderGeometry(0.09, 0.09, 1.4, 6), woodMat);
  beam.rotation.x = Math.PI / 2 - 0.5;
  beam.position.set(x, h + 6.2, z + 3.9);
  group.add(beam);

  // the silo
  const silo = new THREE.Mesh(new THREE.CylinderGeometry(1.7, 1.7, 8, 10), stoneMat);
  silo.position.set(x + 7.5, h + 4, z - 4);
  group.add(silo);
  const siloCap = new THREE.Mesh(new THREE.ConeGeometry(1.95, 1.5, 10), roofMat);
  siloCap.position.set(x + 7.5, h + 8.7, z - 4);
  group.add(siloCap);

  // the scarecrow — it has held the fence line for years
  const sx = x - 8, sz = z + 6;
  const sh = terrainHeight(sx, sz);
  const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.09, 2.8, 6), woodMat);
  pole.position.set(sx, sh + 1.4, sz);
  group.add(pole);
  const arms = new THREE.Mesh(new THREE.BoxGeometry(2.2, 0.09, 0.09), woodMat);
  arms.position.set(sx, sh + 2.15, sz);
  group.add(arms);
  const coat = new THREE.Mesh(new THREE.BoxGeometry(0.95, 1.05, 0.55), new THREE.MeshLambertMaterial({ color: 0x5a6a8a }));
  coat.position.set(sx, sh + 1.75, sz);
  group.add(coat);
  const head = new THREE.Mesh(new THREE.SphereGeometry(0.32, 8, 7), new THREE.MeshLambertMaterial({ color: 0xc8b088 }));
  head.position.set(sx, sh + 2.62, sz);
  group.add(head);
  const hat = new THREE.Mesh(new THREE.ConeGeometry(0.44, 0.55, 8), strawMat);
  hat.position.set(sx, sh + 3.0, sz);
  group.add(hat);

  // hay bales on their sides
  for (const [bx, bz, ry] of [[x - 6, z - 6, 0.4], [x - 3.4, z - 7.6, 1.9], [x + 4.5, z + 6.5, 2.7]]) {
    const bale = new THREE.Mesh(new THREE.CylinderGeometry(0.85, 0.85, 1.5, 10), strawMat);
    bale.rotation.z = Math.PI / 2;
    bale.rotation.y = ry;
    bale.position.set(bx, terrainHeight(bx, bz) + 0.85, bz);
    group.add(bale);
  }

  // the fence line along the north edge
  const fenceZ = z - 10;
  for (let i = 0; i <= 6; i++) {
    const px = x - 12 + i * 4;
    const post = new THREE.Mesh(new THREE.BoxGeometry(0.16, 1.25, 0.16), woodMat);
    post.position.set(px, terrainHeight(px, fenceZ) + 0.62, fenceZ);
    group.add(post);
  }
  for (const ry of [0.5, 0.95]) {
    const rail = new THREE.Mesh(new THREE.BoxGeometry(24, 0.09, 0.09), woodMat);
    rail.position.set(x, terrainHeight(x - 12, fenceZ) + ry, fenceZ);
    rail.rotation.z = 0;
    group.add(rail);
  }

  scene.add(group);

  // three crows: one on a fence post, one on the barn apex, one on the scarecrow's hat
  const crowMat = new THREE.MeshLambertMaterial({ color: 0x1a1a1e });
  const beakMat = new THREE.MeshLambertMaterial({ color: 0x4a4a44 });
  const perchSpots = [
    { x: x - 8, z: fenceZ, y: terrainHeight(x - 8, fenceZ) + 1.3 },
    { x: x + 0.4, z: z + 0.3, y: h + 8.75 },
    { x: sx, z: sz, y: sh + 3.25 }
  ];
  const crows = perchSpots.map((p, i) => {
    const cg = new THREE.Group();
    const cbody = new THREE.Mesh(new THREE.SphereGeometry(0.22, 7, 6), crowMat);
    cbody.scale.set(1.35, 1, 1);
    cg.add(cbody);
    const chead = new THREE.Mesh(new THREE.SphereGeometry(0.13, 6, 5), crowMat);
    chead.position.set(0, 0.16, 0.24);
    cg.add(chead);
    const cbeak = new THREE.Mesh(new THREE.ConeGeometry(0.045, 0.24, 5), beakMat);
    cbeak.rotation.x = Math.PI / 2;
    cbeak.position.set(0, 0.14, 0.42);
    cg.add(cbeak);
    const ctail = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.05, 0.5), crowMat);
    ctail.position.set(0, 0.02, -0.34);
    ctail.rotation.x = -0.25;
    cg.add(ctail);
    const wings = [];
    for (const side of [-1, 1]) {
      const w = new THREE.Mesh(new THREE.BoxGeometry(0.5, 0.05, 0.26), crowMat);
      w.position.set(side * 0.24, 0.06, -0.02);
      cg.add(w); wings.push(w);
    }
    cg.position.set(p.x, p.y, p.z);
    cg.rotation.y = Math.random() * Math.PI * 2;
    scene.add(cg);
    return { group: cg, wings, state: 'perch', baseY: p.y, timer: 1.5 + Math.random() * 4, grace: 0, hopT: 0, ph: i * 2.1, target: null, flyY: 0, landY: 0, onScatter: null };
  });

  return { group, x, z, y: h, crows };
}

function updateCrow(c, dt, riderPos) {
  const t = performance.now() * 0.001;
  const g = c.group;
  const dist = Math.hypot(g.position.x - riderPos.x, g.position.z - riderPos.z);
  const clampW = v => Math.max(-430, Math.min(430, v));
  if (c.state === 'perch') {
    c.grace = Math.max(0, c.grace - dt);
    c.timer -= dt;
    if (c.timer <= 0) { c.timer = 2.5 + Math.random() * 5; c.hopT = 0.45; }
    if (c.hopT > 0) {
      c.hopT -= dt;
      g.position.y = c.baseY + Math.abs(Math.sin(c.hopT * 7)) * 0.18;
    } else {
      g.position.y = c.baseY;
      g.rotation.z = Math.sin(t * 1.7 + c.ph) * 0.05;   // restless little sway
    }
    c.wings.forEach(w => { w.rotation.z *= 0.85; });
    if (dist < 9 && c.grace <= 0) {
      c.state = 'fly';
      g.rotation.z = 0;
      const away = Math.atan2(g.position.x - riderPos.x, g.position.z - riderPos.z);
      const a = away + (Math.random() - 0.5) * 1.2;
      const d = 45 + Math.random() * 30;
      c.target = { x: clampW(g.position.x + Math.sin(a) * d), z: clampW(g.position.z + Math.cos(a) * d) };
      c.flyY = terrainHeight(c.target.x, c.target.z) + 6 + Math.random() * 4;
      if (c.onScatter) c.onScatter();
    }
  } else if (c.state === 'fly') {
    const dx = c.target.x - g.position.x, dz = c.target.z - g.position.z;
    const d = Math.hypot(dx, dz);
    if (d < 1.4) {
      c.state = 'land';
      c.landY = terrainHeight(c.target.x, c.target.z);
    } else {
      const sp = 9;
      g.rotation.y = Math.atan2(dx, dz);
      g.position.x += (dx / d) * sp * dt;
      g.position.z += (dz / d) * sp * dt;
      g.position.y += (c.flyY - g.position.y) * Math.min(1, dt * 1.4);
      const flap = Math.sin(t * 14) * 0.7;
      c.wings.forEach((w, i) => { const s = i === 0 ? -1 : 1; w.rotation.z = s * (0.3 + flap * 0.5); });
    }
  } else if (c.state === 'land') {
    g.position.y += (c.landY - g.position.y) * Math.min(1, dt * 3);
    const flap = Math.sin(t * 16) * 0.4;
    c.wings.forEach((w, i) => { const s = i === 0 ? -1 : 1; w.rotation.z = s * (0.4 + flap); });
    if (Math.abs(g.position.y - c.landY) < 0.1) {
      g.position.y = c.landY;
      c.state = 'perch';
      c.baseY = c.landY;
      c.timer = 2 + Math.random() * 5;
      c.grace = 5;
      c.wings.forEach(w => { w.rotation.z = 0; });
    }
  }
}

// ---------- Rabbits (hop away from the rider) ----------
function buildRabbits(scene, count = 6) {
  const mat = new THREE.MeshLambertMaterial({ color: 0x9a8a72 });
  const whiteMat = new THREE.MeshLambertMaterial({ color: 0xe8e2d4 });
  const rabbits = [];
  for (let i = 0; i < count; i++) {
    const g = new THREE.Group();
    const body = new THREE.Mesh(new THREE.SphereGeometry(0.32, 7, 6), mat);
    body.scale.set(1, 0.85, 1.3);
    body.position.y = 0.35;
    g.add(body);
    const head = new THREE.Mesh(new THREE.SphereGeometry(0.18, 7, 6), mat);
    head.position.set(0, 0.55, 0.35);
    g.add(head);
    for (const s of [-1, 1]) {
      const ear = new THREE.Mesh(new THREE.BoxGeometry(0.07, 0.34, 0.1), mat);
      ear.position.set(s * 0.08, 0.82, 0.3);
      ear.rotation.z = s * -0.15;
      g.add(ear);
    }
    const tail = new THREE.Mesh(new THREE.SphereGeometry(0.1, 6, 5), whiteMat);
    tail.position.set(0, 0.4, -0.42);
    g.add(tail);
    let x, z;
    if (i < 3) { x = 40 + (Math.random() - 0.5) * 60; z = 240 + (Math.random() - 0.5) * 50; }
    else { x = (Math.random() - 0.5) * 500; z = (Math.random() - 0.5) * 500; }
    g.position.set(x, terrainHeight(x, z), z);
    scene.add(g);
    rabbits.push({ group: g, home: { x, z }, state: 'idle', timer: 1 + Math.random() * 3, hopT: 0, dir: 0 });
  }
  return rabbits;
}

function updateRabbits(list, dt, riderPos) {
  for (const r of list) {
    if (r.caught) continue;
    const dist = Math.hypot(r.group.position.x - riderPos.x, r.group.position.z - riderPos.z);
    // a howl sends them bolting — faster than their normal hop
    if (r.state === 'flee') {
      r.timer -= dt;
      r.dir += (Math.random() - 0.5) * 0.4;
      r.group.position.x += Math.sin(r.dir) * 6 * dt;
      r.group.position.z += Math.cos(r.dir) * 6 * dt;
      r.group.rotation.y = r.dir;
      r.group.position.y = terrainHeight(r.group.position.x, r.group.position.z);
      if (r.timer <= 0) { r.state = 'idle'; r.timer = 2 + Math.random() * 3; }
      continue;
    }
    if (r.state === 'idle') {
      r.timer -= dt;
      if (dist < 14) {
        r.state = 'hop';
        r.dir = Math.atan2(r.group.position.x - riderPos.x, r.group.position.z - riderPos.z);
        r.hops = 3 + Math.floor(Math.random() * 3);
        r.hopT = 0;
      } else if (r.timer <= 0) {
        r.timer = 2 + Math.random() * 4;
        r.dir = Math.random() * Math.PI * 2;
        r.walking = Math.random() < 0.5;
      }
      if (r.walking) {
        r.group.position.x += Math.sin(r.dir) * 0.5 * dt;
        r.group.position.z += Math.cos(r.dir) * 0.5 * dt;
        r.group.rotation.y = r.dir;
      }
      r.group.position.y = terrainHeight(r.group.position.x, r.group.position.z);
    } else { // hopping
      r.hopT -= dt;
      if (r.hopT <= 0 && r.hops > 0) {
        r.hops--;
        r.hopT = 0.28;
        r.jumpV = 3.2;
      }
      if (r.jumpV > 0) {
        r.jumpV -= 12 * dt;
        r.group.position.y += r.jumpV * dt;
        r.group.position.x += Math.sin(r.dir) * 4.5 * dt;
        r.group.position.z += Math.cos(r.dir) * 4.5 * dt;
        r.group.rotation.y = r.dir;
        if (r.jumpV <= 0) {
          const gy = terrainHeight(r.group.position.x, r.group.position.z);
          if (r.group.position.y <= gy) { r.group.position.y = gy; r.jumpV = 0; }
        }
      } else if (r.hops <= 0) {
        r.state = 'idle';
        r.timer = 2 + Math.random() * 3;
        // drift home if far
        const hx = r.group.position.x - r.home.x, hz = r.group.position.z - r.home.z;
        if (Math.hypot(hx, hz) > 60) r.dir = Math.atan2(r.home.x - r.group.position.x, r.home.z - r.group.position.z);
      }
    }
  }
}

// ---------- Standing stones monument on the open plain ----------
function buildStoneCircle(scene) {
  const x = -120, z = -40;
  const h = terrainHeight(x, z);
  const group = new THREE.Group();
  const stoneMat = new THREE.MeshLambertMaterial({ color: 0x7a766e });
  const mossMat = new THREE.MeshLambertMaterial({ color: 0x5a6a4a });

  // ring of tall tilted stones
  const n = 9;
  for (let i = 0; i < n; i++) {
    const a = (i / n) * Math.PI * 2;
    const sx = x + Math.cos(a) * 11, sz = z + Math.sin(a) * 11;
    const sh = terrainHeight(sx, sz);
    const stone = new THREE.Mesh(new THREE.BoxGeometry(1.6, 6.5 + Math.sin(i * 3.1) * 1.2, 1.1), i % 3 ? stoneMat : mossMat);
    stone.position.set(sx, sh + 3, sz);
    stone.rotation.y = -a;
    stone.rotation.z = Math.sin(i * 7.7) * 0.12;      // slight lean, ancient feel
    group.add(stone);
    // cap stone (rounded top)
    const cap = new THREE.Mesh(new THREE.SphereGeometry(0.85, 7, 5), stoneMat);
    cap.scale.set(1, 0.5, 0.75);
    cap.position.set(sx, sh + 6.3 + Math.sin(i * 3.1) * 0.6, sz);
    group.add(cap);
  }
  // central altar stone
  const altar = new THREE.Mesh(new THREE.BoxGeometry(2.6, 1.2, 2.6), stoneMat);
  altar.position.set(x, h + 0.6, z);
  altar.rotation.y = 0.4;
  group.add(altar);

  // faint mystic glow at the center (stronger at night)
  const glow = new THREE.PointLight(0x88a8e8, 0.4, 26);
  glow.position.set(x, h + 3, z);
  group.add(glow);

  scene.add(group);
  return { group, x, z, glow };
}

// ---------- Roadside lanterns (lightable at dusk) ----------
function buildRoadLanterns(scene) {
  // positions along the roads and trails
  const spots = [
    { x: 12, z: 270 }, { x: 38, z: 210 }, { x: 55, z: 120 }, { x: 60, z: 20 },   // south road
    { x: -60, z: -20 }, { x: -130, z: 20 },                                       // toward wolfwood
    { x: 90, z: 270 }, { x: 160, z: 225 }                                         // east trail
  ];
  const postMat = new THREE.MeshLambertMaterial({ color: 0x3a2a1a });
  const lanterns = [];
  for (const s of spots) {
    const y = terrainHeight(s.x, s.z);
    const group = new THREE.Group();
    const post = new THREE.Mesh(new THREE.CylinderGeometry(0.12, 0.16, 3.4, 6), postMat);
    post.position.y = 1.7;
    group.add(post);
    const arm = new THREE.Mesh(new THREE.BoxGeometry(0.9, 0.1, 0.1), postMat);
    arm.position.set(0.4, 3.3, 0);
    group.add(arm);
    // lantern box
    const box = new THREE.Mesh(new THREE.BoxGeometry(0.5, 0.62, 0.5),
      new THREE.MeshLambertMaterial({ color: 0x2a2a2e }));
    box.position.set(0.8, 2.95, 0);
    group.add(box);
    const glass = new THREE.Mesh(new THREE.BoxGeometry(0.4, 0.5, 0.4),
      new THREE.MeshLambertMaterial({ color: 0x554433, emissive: 0x000000, transparent: true, opacity: 0.9 }));
    glass.position.set(0.8, 2.95, 0);
    group.add(glass);
    const light = new THREE.PointLight(0xffaa55, 0, 20);
    light.position.set(0.8, 2.95, 0);
    group.add(light);
    group.position.set(s.x, y, s.z);
    scene.add(group);
    lanterns.push({ x: s.x, z: s.z, y, glass, light, lit: false, glowT: 0 });
  }
  return lanterns;
}

// ---------- Signpost with directions ----------
function buildSignpost(scene) {
  const x = 8, z = 285;
  const y = terrainHeight(x, z);
  const group = new THREE.Group();
  const woodMat = new THREE.MeshLambertMaterial({ color: 0x6a5138 });
  const post = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.18, 3.6, 6), woodMat);
  post.position.y = 1.8;
  group.add(post);

  // canvas-texture signs with real place names + directions
  function makeSign(text, angle) {
    const cv = document.createElement('canvas');
    cv.width = 256; cv.height = 64;
    const c = cv.getContext('2d');
    c.fillStyle = '#8a7452';
    c.fillRect(0, 0, 256, 64);
    c.strokeStyle = '#5a4a34'; c.lineWidth = 6;
    c.strokeRect(3, 3, 250, 58);
    c.fillStyle = '#2e2416';
    c.font = 'bold 30px Georgia';
    c.textAlign = 'center'; c.textBaseline = 'middle';
    c.fillText(text, 128, 34);
    const tex = new THREE.CanvasTexture(cv);
    const board = new THREE.Mesh(new THREE.BoxGeometry(2.6, 0.65, 0.1),
      new THREE.MeshLambertMaterial({ map: tex }));
    board.position.set(Math.sin(angle) * 1.3, 3.1, Math.cos(angle) * 1.3);
    board.rotation.y = angle;
    return board;
  }
  group.add(makeSign('Emberstead', 0));
  group.add(makeSign('Wolfwood →', Math.PI / 2));
  group.add(makeSign('The Cliffs ↑', Math.PI));

  group.position.set(x, y, z);
  scene.add(group);
  return { group, x, z };
}

// ---------- Bell tower in the village ----------
function buildBellTower(scene) {
  const x = -18, z = 318;
  const h = terrainHeight(x, z);
  const group = new THREE.Group();
  const stoneMat = new THREE.MeshLambertMaterial({ color: 0xc4bca8 });
  const woodMat = new THREE.MeshLambertMaterial({ color: 0x5a4230 });
  const roofMat = new THREE.MeshLambertMaterial({ color: 0x7a4a3a });

  // square tower, three tiers
  const tiers = [ { w: 4.4, hgt: 6 }, { w: 3.8, hgt: 5 }, { w: 3.2, hgt: 4 } ];
  let y = h;
  for (const t of tiers) {
    const box = new THREE.Mesh(new THREE.BoxGeometry(t.w, t.hgt, t.w), stoneMat);
    box.position.set(x, y + t.hgt / 2, z);
    group.add(box);
    y += t.hgt;
  }
  // belfry opening: four posts + roof
  const topY = y;
  for (const [dx, dz] of [[-1.2, -1.2], [1.2, -1.2], [-1.2, 1.2], [1.2, 1.2]]) {
    const post = new THREE.Mesh(new THREE.BoxGeometry(0.35, 2.6, 0.35), woodMat);
    post.position.set(x + dx, topY + 1.3, z + dz);
    group.add(post);
  }
  const roof = new THREE.Mesh(new THREE.ConeGeometry(3, 2.4, 4), roofMat);
  roof.position.set(x, topY + 3.8, z);
  roof.rotation.y = Math.PI / 4;
  group.add(roof);

  // the bell (pivots to swing)
  const bellPivot = new THREE.Group();
  bellPivot.position.set(x, topY + 2.4, z);
  group.add(bellPivot);
  const bell = new THREE.Mesh(new THREE.CylinderGeometry(0.5, 0.85, 1.1, 10, 1, true),
    new THREE.MeshLambertMaterial({ color: 0xc8a038, side: THREE.DoubleSide }));
  bell.position.y = -0.7;
  bellPivot.add(bell);
  const clapper = new THREE.Mesh(new THREE.SphereGeometry(0.16, 6, 6), woodMat);
  clapper.position.y = -1.2;
  bellPivot.add(clapper);

  scene.add(group);
  return { group, x, z, bellPivot, ringT: 0 };
}

function updateBellTower(tower, dt) {
  if (tower.ringT > 0) {
    tower.ringT -= dt;
    tower.bellPivot.rotation.z = Math.sin(tower.ringT * 9) * 0.5 * Math.min(1, tower.ringT);
  } else {
    tower.bellPivot.rotation.z *= 0.95;
  }
}

// ---------- Village gate arch (south entrance to Emberstead) ----------
function buildVillageGate(scene) {
  const x = 0, z = 252;
  const h = terrainHeight(x, z);
  const group = new THREE.Group();
  const stoneMat = new THREE.MeshLambertMaterial({ color: 0xb0a894 });
  const woodMat = new THREE.MeshLambertMaterial({ color: 0x5a4230 });

  // two pillars + arch
  for (const side of [-1, 1]) {
    const pillar = new THREE.Mesh(new THREE.BoxGeometry(1.6, 6, 1.6), stoneMat);
    pillar.position.set(x + side * 4, h + 3, z);
    group.add(pillar);
    // lantern on each pillar
    const lamp = new THREE.Mesh(new THREE.SphereGeometry(0.35, 8, 6),
      new THREE.MeshLambertMaterial({ color: 0xffcc77, emissive: 0xcc8833, emissiveIntensity: 0.8 }));
    lamp.position.set(x + side * 4, h + 6.4, z);
    group.add(lamp);
    const light = new THREE.PointLight(0xffbb66, 0.9, 18);
    light.position.set(x + side * 4, h + 6.4, z);
    group.add(light);
  }
  // arch: segmented stones across the top
  const nSeg = 9;
  for (let i = 0; i < nSeg; i++) {
    const t = i / (nSeg - 1);
    const a = Math.PI * t;
    const seg = new THREE.Mesh(new THREE.BoxGeometry(1.15, 0.9, 1.4), stoneMat);
    seg.position.set(x + Math.cos(a) * -4.4, h + 6 + Math.sin(a) * 2.6, z);
    seg.rotation.z = a - Math.PI / 2;
    group.add(seg);
  }
  // wooden sign hanging under the arch
  const sign = new THREE.Mesh(new THREE.BoxGeometry(3.4, 1, 0.15), woodMat);
  sign.position.set(x, h + 5.2, z);
  group.add(sign);

  scene.add(group);
  return { group, x, z };
}

// ---------- Glowing mushrooms (Wolfwood) ----------
function buildGlowShrooms(scene, count = 14) {
  const stemMat = new THREE.MeshLambertMaterial({ color: 0xd8d0c0 });
  const capMat = new THREE.MeshLambertMaterial({ color: 0x4ae8c8, emissive: 0x2a8878, emissiveIntensity: 0.9 });
  const shrooms = [];
  for (let i = 0; i < count; i++) {
    const a = Math.random() * Math.PI * 2;
    const r = 15 + Math.random() * 90;
    const x = -180 + Math.cos(a) * r, z = 60 + Math.sin(a) * r;
    const y = terrainHeight(x, z);
    if (y < WORLD.WATER_LEVEL + 1) continue;
    const g = new THREE.Group();
    const s = 0.5 + Math.random() * 0.9;
    const stem = new THREE.Mesh(new THREE.CylinderGeometry(0.12 * s, 0.18 * s, 0.5 * s, 6), stemMat);
    stem.position.y = 0.25 * s;
    g.add(stem);
    const cap = new THREE.Mesh(new THREE.SphereGeometry(0.32 * s, 8, 6, 0, Math.PI * 2, 0, Math.PI / 2), capMat);
    cap.position.y = 0.48 * s;
    g.add(cap);
    const glow = new THREE.PointLight(0x4ae8c8, 0.5, 7);
    glow.position.y = 0.6 * s;
    g.add(glow);
    g.position.set(x, y, z);
    scene.add(g);
    shrooms.push({ group: g, light: glow, phase: Math.random() * 10 });
  }
  return shrooms;
}

function updateGlowShrooms(shrooms, dt, nightFactor) {
  const t = performance.now() * 0.001;
  for (const s of shrooms) {
    // pulse stronger at night
    const pulse = 0.6 + Math.sin(t * 1.8 + s.phase) * 0.3;
    s.light.intensity = (0.25 + nightFactor * 1.1) * pulse;
    s.group.children[1].material.emissiveIntensity = 0.5 + nightFactor * 1.2 * pulse;
  }
}

// ---------- River reeds ----------
function buildReeds(scene) {
  const mat = new THREE.MeshLambertMaterial({ color: 0x7a8a4a, side: THREE.DoubleSide });
  const geo = new THREE.PlaneGeometry(0.16, 1.6);
  geo.translate(0, 0.8, 0);
  const count = 260;
  const inst = new THREE.InstancedMesh(geo, mat, count);
  const dummy = new THREE.Object3D();
  let placed = 0;
  for (let i = 0; i < count * 4 && placed < count; i++) {
    const z = (Math.random() - 0.5) * WORLD.SIZE * 0.9;
    const rx = -10 + Math.sin(z * 0.01) * 30;
    const side = Math.random() < 0.5 ? -1 : 1;
    const x = rx + side * (16 + Math.random() * 8);
    const y = terrainHeight(x, z);
    if (y < WORLD.WATER_LEVEL - 1 || y > WORLD.WATER_LEVEL + 3) continue;  // only at the water's edge
    dummy.position.set(x, y, z);
    dummy.rotation.y = Math.random() * Math.PI;
    dummy.scale.setScalar(0.7 + Math.random() * 0.8);
    dummy.updateMatrix();
    inst.setMatrixAt(placed, dummy.matrix);
    placed++;
  }
  inst.count = placed;
  inst.instanceMatrix.needsUpdate = true;
  scene.add(inst);
  return inst;
}

// ---------- Windmill on the hill east of the village ----------
function buildWindmill(scene) {
  const x = 150, z = 120;
  const h = terrainHeight(x, z);
  const group = new THREE.Group();
  const stoneMat = new THREE.MeshLambertMaterial({ color: 0xcfc4ae });
  const roofMat = new THREE.MeshLambertMaterial({ color: 0x6a4a3a });
  const woodMat = new THREE.MeshLambertMaterial({ color: 0x5a4230 });

  // tapered tower
  const tower = new THREE.Mesh(new THREE.CylinderGeometry(3.2, 4.6, 16, 10), stoneMat);
  tower.position.set(x, h + 8, z);
  group.add(tower);
  const roof = new THREE.Mesh(new THREE.ConeGeometry(3.8, 3.4, 10), roofMat);
  roof.position.set(x, h + 17.6, z);
  group.add(roof);
  // door
  const door = new THREE.Mesh(new THREE.BoxGeometry(1.6, 2.6, 0.3), woodMat);
  door.position.set(x, h + 1.3, z + 4.4);
  group.add(door);

  // blade hub + 4 sails (rotate around z-axis facing +z... face the wind: hub on the side)
  const hub = new THREE.Group();
  hub.position.set(x, h + 15.5, z + 3.6);
  group.add(hub);
  const hubMesh = new THREE.Mesh(new THREE.CylinderGeometry(0.5, 0.5, 1.2, 8), woodMat);
  hubMesh.rotation.x = Math.PI / 2;
  hub.add(hubMesh);
  const sailMat = new THREE.MeshLambertMaterial({ color: 0xe8e0cc, side: THREE.DoubleSide });
  for (let i = 0; i < 4; i++) {
    const arm = new THREE.Group();
    const spar = new THREE.Mesh(new THREE.BoxGeometry(0.25, 9, 0.25), woodMat);
    spar.position.y = 4.5;
    arm.add(spar);
    const sail = new THREE.Mesh(new THREE.PlaneGeometry(1.6, 7.4), sailMat);
    sail.position.set(0.95, 4.9, 0.05);
    arm.add(sail);
    arm.rotation.z = (i / 4) * Math.PI * 2;
    hub.add(arm);
  }

  scene.add(group);
  return { group, hub, x, z };
}

// ---------- The Old Stone Mill (40, 140): a watermill on the east bank of the river ford ----------
// The wheel never stops — the ford has been turning it since before anyone planted the village.
function buildStoneMill(scene) {
  const x = 40, z = 140;
  const h = terrainHeight(x, z);            // ≈ -4: the bank steps down to the water here
  const group = new THREE.Group();
  const stoneMat = new THREE.MeshLambertMaterial({ color: 0x8a8272 });
  const wallMat = new THREE.MeshLambertMaterial({ color: 0xa89878 });
  const woodMat = new THREE.MeshLambertMaterial({ color: 0x5a4230 });
  const darkWood = new THREE.MeshLambertMaterial({ color: 0x46351f });
  const roofMat = new THREE.MeshLambertMaterial({ color: 0x54402e });

  // stone footing, stepping down the bank and out into the shallow water
  const footing = new THREE.Mesh(new THREE.BoxGeometry(14, 9, 10.5), stoneMat);
  footing.position.set(x - 1.5, h - 4.2, z);
  group.add(footing);

  // the mill house
  const body = new THREE.Mesh(new THREE.BoxGeometry(8, 4.4, 8.5), wallMat);
  body.position.set(x, h + 2.5, z);
  group.add(body);
  const roof = new THREE.Mesh(new THREE.ConeGeometry(6.4, 2.8, 4), roofMat);
  roof.position.set(x, h + 6.1, z);
  roof.rotation.y = Math.PI / 4;
  group.add(roof);
  const door = new THREE.Mesh(new THREE.BoxGeometry(0.25, 2.6, 1.5), woodMat);
  door.position.set(x + 4.05, h + 1.6, z + 1.8);
  group.add(door);
  // windows: warm light after dark (opacity driven from the main loop)
  const winMat = new THREE.MeshBasicMaterial({ color: 0xffc878, transparent: true, opacity: 0 });
  const win1 = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.9, 0.9), winMat);
  win1.position.set(x + 4.06, h + 3.1, z - 2);
  const win2 = new THREE.Mesh(new THREE.BoxGeometry(0.9, 0.9, 0.18), winMat.clone());
  win2.position.set(x - 1, h + 3.1, z + 4.3);
  group.add(win1, win2);
  const chimney = new THREE.Mesh(new THREE.BoxGeometry(1, 2.8, 1), stoneMat);
  chimney.position.set(x + 2.6, h + 7, z - 2);
  group.add(chimney);

  // the great wheel: disc in the y-z plane, axle running east into the mill wall,
  // paddles dipping a meter under the ford
  const wheelX = x - 5.5, wheelY = h + 1.1;
  const wheelG = new THREE.Group();
  wheelG.position.set(wheelX, wheelY, z);
  wheelG.rotation.y = Math.PI / 2;
  group.add(wheelG);
  const spin = new THREE.Group();
  wheelG.add(spin);
  spin.add(new THREE.Mesh(new THREE.TorusGeometry(3.8, 0.17, 6, 30), darkWood));
  spin.add(new THREE.Mesh(new THREE.TorusGeometry(2.9, 0.12, 6, 26), darkWood));
  for (let i = 0; i < 6; i++) {
    const spoke = new THREE.Mesh(new THREE.BoxGeometry(0.14, 7.5, 0.14), woodMat);
    spoke.rotation.z = (i / 6) * Math.PI;
    spin.add(spoke);
  }
  for (let i = 0; i < 12; i++) {
    const a = (i / 12) * Math.PI * 2;
    const paddle = new THREE.Mesh(new THREE.BoxGeometry(1.15, 0.16, 1.25), woodMat);
    paddle.position.set(Math.cos(a) * 3.45, Math.sin(a) * 3.45, 0);
    paddle.rotation.z = a;
    spin.add(paddle);
  }
  const hub = new THREE.Mesh(new THREE.CylinderGeometry(0.38, 0.38, 1.5, 8), woodMat);
  hub.rotation.x = Math.PI / 2;
  spin.add(hub);
  const axle = new THREE.Mesh(new THREE.CylinderGeometry(0.17, 0.17, 3.4, 8), woodMat);
  axle.rotation.z = Math.PI / 2;
  axle.position.set(x - 3.6, wheelY, z);
  group.add(axle);
  // stone pier holding the wheel in the ford
  const pier = new THREE.Mesh(new THREE.BoxGeometry(2.4, 8, 2.8), stoneMat);
  pier.position.set(wheelX, h - 4.6, z);
  group.add(pier);

  // splash where the paddles enter the water
  const splashMat = new THREE.MeshBasicMaterial({ color: 0xeaf6ff, transparent: true, opacity: 0 });
  const splashes = [];
  for (let i = 0; i < 6; i++) {
    const m = new THREE.Mesh(new THREE.SphereGeometry(0.22, 6, 5), splashMat.clone());
    m.position.set(wheelX + (Math.random() - 0.5) * 1.4, WORLD.WATER_LEVEL + 0.12, z + (Math.random() - 0.5) * 2.6);
    m.scale.y = 0.5;
    group.add(m);
    splashes.push({ m, sp: 1.5 + Math.random() * 2, ph: Math.random() * Math.PI * 2 });
  }

  // chimney smoke: soft puffs that rise, widen, and fade — updated in the main loop
  const smoke = [];
  for (let i = 0; i < 5; i++) {
    const m = new THREE.Mesh(new THREE.SphereGeometry(0.55, 7, 6),
      new THREE.MeshBasicMaterial({ color: 0xd9d5cc, transparent: true, opacity: 0 }));
    m.position.set(x + 2.6, h + 8.4, z - 2);
    group.add(m);
    smoke.push({ m, p: i / 5, dur: 8 + Math.random() * 3, ph: Math.random() * Math.PI * 2 });
  }

  scene.add(group);
  return { group, x, z, y: h, spin, windowMats: [winMat, win2.material], smoke, splashes, wheelX, wheelY };
}

// ---------- Jumpable logs (obstacles with a bonus) ----------
function buildJumpLogs(scene) {
  // a row of fallen logs on the fields loop road near the village
  const spots = [
    { x: -38, z: 262 }, { x: 30, z: 243 }, { x: -12, z: 238 }
  ];
  const mat = new THREE.MeshLambertMaterial({ color: 0x5a4230 });
  const endMat = new THREE.MeshLambertMaterial({ color: 0x8a7452 });
  const logs = [];
  for (const s of spots) {
    const y = terrainHeight(s.x, s.z);
    const log = new THREE.Mesh(new THREE.CylinderGeometry(0.55, 0.55, 4.6, 8), mat);
    log.rotation.z = Math.PI / 2;
    log.rotation.y = Math.random() * 0.6;
    log.position.set(s.x, y + 0.55, s.z);
    scene.add(log);
    // pale cut ends
    for (const side of [-1, 1]) {
      const end = new THREE.Mesh(new THREE.CircleGeometry(0.55, 8), endMat);
      const dir = new THREE.Vector3(side, 0, 0).applyAxisAngle(new THREE.Vector3(0, 1, 0), log.rotation.y);
      end.position.set(s.x + dir.x * 2.31, y + 0.55, s.z + dir.z * 2.31);
      end.lookAt(end.position.clone().add(dir));
      scene.add(end);
    }
    logs.push({ x: s.x, z: s.z, cleared: false });
  }
  return logs;
}

// ---------- Fireworks (story-end celebration) ----------
class Fireworks {
  constructor(scene, particles) {
    this.particles = particles;
    this.active = false;
    this.timer = 0;
    this.shells = 0;
    this.colors = [0xff6a6a, 0x6ad8ff, 0xffd878, 0x9aff9a, 0xc89aff].map(c => new THREE.Color(c));
  }

  launch(count = 10) {
    this.active = true;
    this.shells = count;
    this.timer = 0.2;
  }

  update(dt) {
    if (!this.active) return;
    this.timer -= dt;
    if (this.timer <= 0 && this.shells > 0) {
      this.shells--;
      this.timer = 0.5 + Math.random() * 0.9;
      // burst over the village
      const x = (Math.random() - 0.5) * 80;
      const z = 300 + (Math.random() - 0.5) * 60;
      const y = terrainHeight(0, 300) + 45 + Math.random() * 30;
      const col = this.colors[Math.floor(Math.random() * this.colors.length)];
      this.particles.burst(new THREE.Vector3(x, y, z), col, 46, 11, 1.8, 3.5);
    }
    if (this.shells <= 0 && this.timer <= -2) this.active = false;
  }
}

// ---------- Clifftop windblown pines ----------
function buildCliffPines(scene) {
  const trunkGeo = new THREE.CylinderGeometry(0.35, 0.55, 4, 6);
  const trunkMat = new THREE.MeshLambertMaterial({ color: 0x4a3626 });
  const pineMat = new THREE.MeshLambertMaterial({ color: 0x2a4a34 });
  const group = new THREE.Group();
  let placed = 0, tries = 0;
  while (placed < 26 && tries < 800) {
    tries++;
    const a = Math.random() * Math.PI * 2;
    const r = 30 + Math.random() * 85;
    const x = -40 + Math.cos(a) * r, z = -330 + Math.sin(a) * r;
    const h = terrainHeight(x, z);
    if (h < 18) continue;                       // only up on the cliffs
    if (Math.hypot(x + 40, z + 330) < 18) continue;  // keep the lighthouse clear
    const s = 0.7 + Math.random() * 0.7;
    const lean = 0.12 + Math.random() * 0.2;    // wind lean, always toward -x (westerlies)
    const trunk = new THREE.Mesh(trunkGeo, trunkMat);
    trunk.position.set(x, h + 2 * s, z);
    trunk.scale.setScalar(s);
    trunk.rotation.z = lean;
    group.add(trunk);
    // two stacked cones, also leaning
    for (let i = 0; i < 2; i++) {
      const cone = new THREE.Mesh(new THREE.ConeGeometry(2.6 - i * 0.9, 4.5 - i, 7), pineMat);
      cone.position.set(x - Math.sin(lean) * (4 + i * 2.4) * s, h + (4.5 + i * 2.6) * s, z);
      cone.scale.setScalar(s);
      cone.rotation.z = lean * 1.4;
      group.add(cone);
    }
    placed++;
  }
  scene.add(group);
  return group;
}

// ---------- Ibex on the Windward Cliffs: sure-footed shadows on the ledges ----------
// Up where the pines lean and the cairns keep count, a small herd picks its way
// along the rock: grazing, scanning the valley, and hopping ledge to ledge.
function buildIbexHerd(scene) {
  const spots = [];
  for (let i = 0; i < 600 && spots.length < 4; i++) {
    const a = Math.random() * Math.PI * 2;
    const r = 22 + Math.random() * 60;
    const x = -40 + Math.cos(a) * r, z = -322 + Math.sin(a) * r;
    const h = terrainHeight(x, z);
    if (h < 19 || h > 46) continue;
    if (Math.hypot(x + 40, z + 330) < 20) continue;              // keep the lighthouse clear
    if (spots.some(s => Math.hypot(s.x - x, s.z - z) < 14)) continue;
    spots.push({ x, z, h });
  }
  const coatMat = new THREE.MeshLambertMaterial({ color: 0x8f8271 });
  const kidMat = new THREE.MeshLambertMaterial({ color: 0xab9c85 });
  const hornMat = new THREE.MeshLambertMaterial({ color: 0x4a4136 });
  const list = [];
  spots.forEach((sp, i) => {
    const kid = i === 3;
    const mat = kid ? kidMat : coatMat;
    const g = new THREE.Group();
    const body = new THREE.Mesh(new THREE.BoxGeometry(0.62, 0.6, 1.25), mat);
    body.position.y = 0.95;
    g.add(body);
    const neck = new THREE.Mesh(new THREE.BoxGeometry(0.3, 0.62, 0.34), mat);
    neck.position.set(0, 1.28, 0.62);
    neck.rotation.x = 0.5;
    g.add(neck);
    const headPivot = new THREE.Group();
    headPivot.position.set(0, 1.5, 0.74);
    g.add(headPivot);
    const head = new THREE.Mesh(new THREE.BoxGeometry(0.26, 0.28, 0.5), mat);
    head.position.set(0, 0, 0.2);
    headPivot.add(head);
    const beard = new THREE.Mesh(new THREE.ConeGeometry(0.06, 0.22, 5), mat);
    beard.position.set(0, -0.2, 0.3);
    beard.rotation.x = 0.25;
    headPivot.add(beard);
    for (const side of [-1, 1]) {
      const horn = new THREE.Mesh(new THREE.ConeGeometry(0.05, kid ? 0.5 : 0.85, 6), hornMat);
      horn.position.set(side * 0.11, 0.22, 0.05);
      horn.rotation.set(-0.75, 0, side * 0.28);                  // swept back over the neck
      headPivot.add(horn);
    }
    const legs = [];
    for (const [lx, lz] of [[-0.2, 0.45], [0.2, 0.45], [-0.2, -0.45], [0.2, -0.45]]) {
      const pivot = new THREE.Group();
      pivot.position.set(lx, 0.72, lz);
      const leg = new THREE.Mesh(new THREE.BoxGeometry(0.13, 0.72, 0.15), mat);
      leg.position.y = -0.36;
      pivot.add(leg);
      g.add(pivot);
      legs.push(pivot);
    }
    const tail = new THREE.Mesh(new THREE.ConeGeometry(0.08, 0.26, 5), mat);
    tail.position.set(0, 1.1, -0.66);
    tail.rotation.x = -0.9;
    g.add(tail);
    g.scale.setScalar(kid ? 0.55 : 0.9 + Math.random() * 0.25);
    g.position.set(sp.x, sp.h, sp.z);
    g.rotation.y = Math.random() * Math.PI * 2;
    scene.add(g);
    list.push({ g, headPivot, legs, home: sp, state: 'graze', t: 2 + Math.random() * 5, hopT: 0, from: null, target: null });
  });
  return { list };
}

// ---------- Cliff swifts: darting stitches of wing at first and last light ----------
// A loose flock circles the cliff face on fast, jittery loops — all angles, no hesitation.
function buildSwifts(scene) {
  const mat = new THREE.MeshLambertMaterial({ color: 0x241f1a, transparent: true, opacity: 0 });
  const group = new THREE.Group();
  const list = [];
  for (let i = 0; i < 9; i++) {
    const m = new THREE.Group();
    const body = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.1, 0.5), mat);
    m.add(body);
    const wings = [];
    for (const side of [-1, 1]) {
      const wg = new THREE.Group();
      const wing = new THREE.Mesh(new THREE.BoxGeometry(0.62, 0.02, 0.2), mat);
      wing.position.x = side * 0.34;
      wg.add(wing);
      m.add(wg);
      wings.push(wg);
    }
    group.add(m);
    list.push({ m, wings, ph: Math.random() * Math.PI * 2, rate: 0.22 + Math.random() * 0.2,
      rad: 24 + Math.random() * 22, alt: 26 + Math.random() * 12, bobF: 0.7 + Math.random() * 0.8 });
  }
  scene.add(group);
  return { group, list, mat };
}

// ---------- The bramble's other guest: a bear and her two cubs ----------
// Autumn evenings the mother picks through the ripe bramble while the cubs
// tumble around her; riders who come too close get a huff and an exit.
function buildBear(scene) {
  const furMat = new THREE.MeshLambertMaterial({ color: 0x4a3626 });
  const cubMat = new THREE.MeshLambertMaterial({ color: 0x5d452f });
  const mk = (mat, s) => {
    const g = new THREE.Group();
    const body = new THREE.Mesh(new THREE.SphereGeometry(0.62, 10, 8), mat);
    body.scale.set(1, 0.9, 1.5);
    body.position.y = 0.78;
    g.add(body);
    const headPivot = new THREE.Group();
    headPivot.position.set(0, 1.05, 0.85);
    g.add(headPivot);
    const head = new THREE.Mesh(new THREE.SphereGeometry(0.34, 9, 7), mat);
    headPivot.add(head);
    const snout = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.18, 0.3), mat);
    snout.position.set(0, -0.06, 0.3);
    headPivot.add(snout);
    for (const side of [-1, 1]) {
      const ear = new THREE.Mesh(new THREE.SphereGeometry(0.11, 6, 5), mat);
      ear.position.set(side * 0.22, 0.26, 0);
      headPivot.add(ear);
    }
    const legs = [];
    for (const [lx, lz] of [[-0.3, 0.5], [0.3, 0.5], [-0.3, -0.5], [0.3, -0.5]]) {
      const pivot = new THREE.Group();
      pivot.position.set(lx, 0.62, lz);
      const leg = new THREE.Mesh(new THREE.BoxGeometry(0.2, 0.62, 0.22), mat);
      leg.position.y = -0.31;
      pivot.add(leg);
      g.add(pivot);
      legs.push(pivot);
    }
    const tail = new THREE.Mesh(new THREE.SphereGeometry(0.12, 6, 5), mat);
    tail.position.set(0, 0.85, -0.95);
    g.add(tail);
    g.scale.setScalar(s);
    g.visible = false;
    scene.add(g);
    return { g, headPivot, legs };
  };
  return { mom: mk(furMat, 1.0), cubs: [mk(cubMat, 0.45), mk(cubMat, 0.42)] };
}

// ---------- The Old Mine: an adit, two rails, and a handcart that still answers ----------
function buildMine(scene, mx, mz) {
  const group = new THREE.Group();
  const gy = terrainHeight(mx, mz);
  const soilMat = new THREE.MeshLambertMaterial({ color: 0x5a4a38 });
  const rockMat = new THREE.MeshLambertMaterial({ color: 0x6e6a63 });
  const woodMat = new THREE.MeshLambertMaterial({ color: 0x4a3626 });
  const rustMat = new THREE.MeshLambertMaterial({ color: 0x7a4a30 });
  const dx = 0.83, dz = -0.55;                      // the adit faces this way
  const px = -dz, pz = dx;                          // perpendicular across the face
  const mound = new THREE.Mesh(new THREE.SphereGeometry(6, 12, 8), soilMat);
  mound.scale.set(1.3, 0.55, 1.1);
  mound.position.set(mx, gy - 0.6, mz);
  group.add(mound);
  const ax = mx + dx * 6.8, az = mz + dz * 6.8;     // the mouth at the foot of the mound
  const ay = gy + 0.6;                              // the mound's surface sits ~gy+0.7 here
  const dark = new THREE.Mesh(new THREE.CircleGeometry(1.0, 16), new THREE.MeshBasicMaterial({ color: 0x0b0a08 }));
  dark.position.set(ax, ay + 0.3, az);
  dark.lookAt(ax + dx * 6, ay + 0.1, az + dz * 6);
  group.add(dark);
  for (const side of [-1, 1]) {
    const post = new THREE.Mesh(new THREE.BoxGeometry(0.22, 2.2, 0.22), woodMat);
    post.position.set(ax + px * side * 1.0, ay + 1.0, az + pz * side * 1.0);
    group.add(post);
  }
  const lintel = new THREE.Mesh(new THREE.BoxGeometry(2.4, 0.24, 0.24), woodMat);
  lintel.position.set(ax, ay + 2.0, az);
  lintel.rotation.y = Math.atan2(-pz, px);
  group.add(lintel);
  const railStart = 7.0, railLen = 8.0;
  for (const side of [-1, 1]) {
    for (let s = 0; s < 6; s++) {
      const s0 = railStart + s * (railLen / 6), s1 = railStart + (s + 1) * (railLen / 6);
      const x0 = ax + dx * s0, z0 = az + dz * s0, y0 = terrainHeight(x0, z0) + 0.06;
      const x1 = ax + dx * s1, z1 = az + dz * s1, y1 = terrainHeight(x1, z1) + 0.06;
      const seg = new THREE.Mesh(new THREE.BoxGeometry(0.09, 0.09, Math.hypot(x1 - x0, z1 - z0)), rustMat);
      seg.position.set((x0 + x1) / 2 + px * side * 0.45, (y0 + y1) / 2, (z0 + z1) / 2 + pz * side * 0.45);
      seg.rotation.y = Math.atan2(x1 - x0, z1 - z0);
      group.add(seg);
    }
  }
  const spoil = new THREE.Mesh(new THREE.ConeGeometry(3.2, 2.6, 9), rockMat);
  spoil.position.set(mx - dx * 7, gy + 0.8, mz - dz * 7);
  group.add(spoil);
  const cart = new THREE.Group();
  const bed = new THREE.Mesh(new THREE.BoxGeometry(1.1, 0.45, 0.8), rustMat);
  bed.position.y = 0.45;
  cart.add(bed);
  for (const [wx, wz] of [[-0.35, 0.45], [0.35, 0.45], [-0.35, -0.45], [0.35, -0.45]]) {
    const w = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.18, 0.08, 8), woodMat);
    w.rotation.z = Math.PI / 2;
    w.position.set(wx, 0.18, wz);
    cart.add(w);
  }
  for (const side of [-1, 1]) {
    const handle = new THREE.Mesh(new THREE.BoxGeometry(0.07, 0.07, 1.0), woodMat);
    handle.position.set(side * 0.4, 0.6, -0.8);
    handle.rotation.x = 0.35;
    cart.add(handle);
  }
  cart.rotation.y = Math.atan2(dx, dz);
  const cartS = 9.0;
  cart.position.set(ax + dx * cartS, terrainHeight(ax + dx * cartS, az + dz * cartS) + 0.1, az + dz * cartS);
  group.add(cart);
  scene.add(group);
  return { group, mx, mz, gy, ax, az, dx, dz, cart: { g: cart, state: 'parked', t: 0, from: cartS, to: cartS, s: cartS, pushed: false } };
}

// ---------- Bats over the adit: dusk stitches of wing on jittery loops ----------
function buildBats(scene) {
  const mat = new THREE.MeshLambertMaterial({ color: 0x1a1612, transparent: true, opacity: 0 });
  const group = new THREE.Group();
  const list = [];
  for (let i = 0; i < 6; i++) {
    const m = new THREE.Group();
    const body = new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.09, 0.3), mat);
    m.add(body);
    const wings = [];
    for (const side of [-1, 1]) {
      const wg = new THREE.Group();
      const wing = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.02, 0.16), mat);
      wing.position.x = side * 0.24;
      wg.add(wing);
      m.add(wg);
      wings.push(wg);
    }
    group.add(m);
    list.push({ m, wings, ph: Math.random() * Math.PI * 2, rate: 0.5 + Math.random() * 0.4,
      rad: 4 + Math.random() * 7, jit: Math.random() * Math.PI * 2 });
  }
  group.visible = false;
  scene.add(group);
  return { group, list, mat };
}

// ---------- Fences near the village ----------
function buildFences(scene) {
  const mat = new THREE.MeshLambertMaterial({ color: 0x6a5138 });
  const group = new THREE.Group();
  // a fence line along z=250 from x=-40..40
  for (let x = -40; x <= 40; x += 4) {
    const h = terrainHeight(x, 250);
    const post = new THREE.Mesh(new THREE.BoxGeometry(0.3, 1.8, 0.3), mat);
    post.position.set(x, h + 0.9, 250);
    group.add(post);
    if (x < 40) {
      const rail = new THREE.Mesh(new THREE.BoxGeometry(4, 0.15, 0.15), mat);
      const h2 = terrainHeight(x + 2, 250);
      rail.position.set(x + 2, (h + h2) / 2 + 1.4, 250);
      group.add(rail);
    }
  }
  scene.add(group);
  return group;
}
// ---------- Rainbow: a seven-band arc that rises after rain and fades as it dries ----------
const _bowFwd = new THREE.Vector3();
// pale silver bands for the moonbow — the same rig, moonlight instead of sun
const MOONBOW_COLORS = [0xf2f6fa, 0xe2eaf2, 0xd2deea, 0xc2d2e2, 0xb2c6da, 0xa2bad2, 0x92aed0];

class Rainbow {
  constructor(scene) {
    this.group = new THREE.Group();
    this.alpha = 0;          // current fade 0..1
    this.target = 0;         // desired fade
    this.mats = [];
    const R = 260, bands = RAINBOW_COLORS.length;
    for (let i = 0; i < bands; i++) {
      const r = R - i * 7;
      const geo = new THREE.TorusGeometry(r, 2.4, 8, 64, Math.PI); // half torus = arc
      const mat = new THREE.MeshBasicMaterial({
        color: RAINBOW_COLORS[i], transparent: true, opacity: 0,
        depthWrite: false, side: THREE.DoubleSide, fog: false
      });
      const band = new THREE.Mesh(geo, mat);
      this.group.add(band);
      this.mats.push(mat);
    }
    this.group.visible = false;
    scene.add(this.group);
    // the secondary bow: wider, thinner, colors reversed — and only sometimes
    this.group2 = new THREE.Group();
    this.mats2 = [];
    const R2 = R + 62;
    for (let i = 0; i < bands; i++) {
      const r = R2 + i * 6;
      const geo = new THREE.TorusGeometry(r, 1.7, 8, 64, Math.PI);
      const mat = new THREE.MeshBasicMaterial({
        color: RAINBOW_COLORS[bands - 1 - i], transparent: true, opacity: 0,
        depthWrite: false, side: THREE.DoubleSide, fog: false
      });
      const band = new THREE.Mesh(geo, mat);
      this.group2.add(band);
      this.mats2.push(mat);
    }
    this.group2.visible = false;
    scene.add(this.group2);
    this.double = false;
    this.doubleFlag = false;
    this.doubleToast = false;
    this.moon = false;
  }

  // call when rain has just cleared (or set directly)
  appear() {
    this.target = 1;
    this.moon = false;
    for (let i = 0; i < this.mats.length; i++) this.mats[i].color.setHex(RAINBOW_COLORS[i]);
    for (let i = 0; i < this.mats2.length; i++) this.mats2[i].color.setHex(RAINBOW_COLORS[this.mats2.length - 1 - i]);
    this.double = Math.random() < 0.45;
    if (this.double) this.doubleFlag = true;
  }
  // a moonbow: the same rig in pale silver, no secondary bow, much fainter
  appearMoon() {
    this.target = 1;
    this.moon = true;
    this.double = false;
    this.doubleFlag = false;
    for (let i = 0; i < this.mats.length; i++) this.mats[i].color.setHex(MOONBOW_COLORS[i]);
  }
  fade() { this.target = 0; }

  update(dt, camera, riderPos, sunAzimuth) {
    this.alpha += (this.target - this.alpha) * Math.min(1, dt * 0.35);
    const vis = this.alpha > 0.02;
    if (this.group.visible !== vis) this.group.visible = vis;
    const vis2 = vis && this.double;
    if (this.group2.visible !== vis2) this.group2.visible = vis2;
    if (!vis) return;

    // stand the bow in front of whatever the camera is looking at: a rainbow
    // parked overhead or behind the rider is a rainbow nobody sees
    camera.getWorldDirection(_bowFwd);
    const fl = Math.hypot(_bowFwd.x, _bowFwd.z) || 1;
    const fx = _bowFwd.x / fl, fz = _bowFwd.z / fl;
    // 500 m out and sunk low, the bow rises horizon-to-horizon inside the frame.
    this.group.position.set(
      riderPos.x + fx * 500,
      terrainHeight(riderPos.x, riderPos.z) - 120,
      riderPos.z + fz * 500
    );
    this.group.rotation.y = Math.atan2(fx, fz);
    this.group2.position.copy(this.group.position);
    this.group2.rotation.copy(this.group.rotation);

    for (let i = 0; i < this.mats.length; i++) {
      // gentle shimmer per band so it feels alive
      const shimmer = 0.9 + Math.sin(performance.now() * 0.001 + i) * 0.1;
      this.mats[i].opacity = this.alpha * (this.moon ? 0.26 : 0.5) * shimmer;
    }
    for (let i = 0; i < this.mats2.length; i++) {
      const shimmer = 0.9 + Math.sin(performance.now() * 0.0013 + i * 1.7) * 0.1;
      this.mats2[i].opacity = this.alpha * 0.2 * shimmer;
    }
  }
}

// ---------- Henge: a ring of weathered standing stones on the high knoll ----------
function buildHenge(scene, cx, cz) {
  const ring = 7.5;
  const runes = [];
  const stoneMats = [
    new THREE.MeshLambertMaterial({ color: 0x8a8a88 }),
    new THREE.MeshLambertMaterial({ color: 0x7e8078 }),
    new THREE.MeshLambertMaterial({ color: 0x94948e })
  ];
  for (let i = 0; i < 9; i++) {
    const a = (i / 9) * Math.PI * 2;
    const x = cx + Math.sin(a) * ring, z = cz + Math.cos(a) * ring;
    const h = terrainHeight(x, z);
    const g = new THREE.Group();
    const hgt = 3.2 + ((i * 37) % 10) / 10 * 1.3;
    const w = 0.55 + ((i * 13) % 7) / 7 * 0.25;
    const mat = stoneMats[i % 3];
    const stone = new THREE.Mesh(new THREE.CylinderGeometry(w * 0.72, w, hgt, 6), mat);
    stone.position.y = hgt / 2 - 0.18;
    stone.rotation.y = a;
    stone.rotation.z = Math.sin(i * 2.3) * 0.05;
    g.add(stone);
    // the carved rune faces the ring centre — it only shows after full dark
    const rune = new THREE.Mesh(new THREE.CircleGeometry(0.3, 10),
      new THREE.MeshBasicMaterial({ color: 0x9fe8ff, transparent: true, opacity: 0 }));
    rune.position.set(0, hgt * 0.55, -(w + 0.03));
    rune.rotation.y = Math.PI;
    g.add(rune);
    runes.push(rune);
    // moss ring at the base so the stones look weathered, not poured
    const moss = new THREE.Mesh(new THREE.TorusGeometry(w + 0.18, 0.13, 6, 12),
      new THREE.MeshLambertMaterial({ color: 0x4a6a3a }));
    moss.rotation.x = Math.PI / 2;
    moss.position.y = 0.1;
    g.add(moss);
    g.position.set(x, h, z);
    g.rotation.y = a;
    scene.add(g);
    // pale scatter stones settled around the base
    for (let k = 0; k < 3; k++) {
      const s = new THREE.Mesh(new THREE.SphereGeometry(0.16 + Math.random() * 0.14, 6, 5), mat);
      s.scale.y = 0.6;
      const sa = a + (Math.random() - 0.5) * 0.35;
      const sr = ring + (Math.random() - 0.5) * 2.4;
      const sx = cx + Math.sin(sa) * sr, sz = cz + Math.cos(sa) * sr;
      s.position.set(sx, terrainHeight(sx, sz) + 0.05, sz);
      scene.add(s);
    }
  }
  // the fallen stone: one monolith lying across the grass inside the ring
  const fa = 1.1, fx = cx + Math.sin(fa) * 2.6, fz = cz + Math.cos(fa) * 2.6;
  const fallen = new THREE.Mesh(new THREE.CylinderGeometry(0.5, 0.6, 3.4, 6), stoneMats[1]);
  fallen.rotation.z = Math.PI / 2;
  fallen.rotation.y = 0.7;
  fallen.position.set(fx, terrainHeight(fx, fz) + 0.42, fz);
  scene.add(fallen);
  return { runes, glow: 0, cx, cz };
}

function updateHenge(henge, dt, nightFactor, riderPos) {
  const d = Math.hypot(riderPos.x - henge.cx, riderPos.z - henge.cz);
  const target = nightFactor > 0.45 && d < 14 ? Math.min(1, (nightFactor - 0.45) * 3) : 0;
  henge.glow += (target - henge.glow) * Math.min(1, dt * 1.5);
  if (henge.glow > 0.01) {
    const now = performance.now() * 0.002;
    for (let i = 0; i < henge.runes.length; i++) {
      henge.runes[i].material.opacity = henge.glow * (0.45 + Math.sin(now + i * 1.7) * 0.2);
    }
  } else {
    for (const r of henge.runes) r.material.opacity = 0;
  }
}

// ---------- Wishing stones: small carved standing stones with a faint shimmer ----------
function buildWishingStones(scene, defs) {
  const stoneMat = new THREE.MeshLambertMaterial({ color: 0x8a857c });
  const runeMat = new THREE.MeshBasicMaterial({ color: 0x9fe8ff, transparent: true, opacity: 0.0 });
  const stones = [];
  for (const d of defs) {
    const g = new THREE.Group();
    const h = terrainHeight(d.x, d.z);
    // rounded boulder-ish stone, slightly tilted like it settled long ago
    const stone = new THREE.Mesh(new THREE.SphereGeometry(0.7, 7, 6), stoneMat);
    stone.scale.set(1, 1.35, 0.75);
    stone.rotation.z = (Math.random() - 0.5) * 0.3;
    stone.position.y = 0.75;
    g.add(stone);
    // carved spiral rune on the face — a tiny emissive disc that shimmers when near
    const rune = new THREE.Mesh(new THREE.CircleGeometry(0.22, 12), runeMat.clone());
    rune.position.set(0, 0.95, 0.56);
    g.add(rune);
    // moss ring at the base
    const moss = new THREE.Mesh(new THREE.TorusGeometry(0.75, 0.14, 6, 12),
      new THREE.MeshLambertMaterial({ color: 0x4a6a3a }));
    moss.rotation.x = Math.PI / 2;
    moss.position.y = 0.12;
    g.add(moss);

    g.position.set(d.x, h, d.z);
    scene.add(g);
    stones.push({ def: d, group: g, rune, found: false, shimmerT: Math.random() * 6 });
  }
  return stones;
}

// shimmer + found-glow update; returns true the first frame a stone comes within `radius`
function updateWishingStones(stones, dt, riderPos, radius) {
  let justFound = null;
  for (const s of stones) {
    const d = Math.hypot(s.group.position.x - riderPos.x, s.group.position.z - riderPos.z);
    if (!s.found && d < radius) {
      s.found = true;
      s.rune.material.color.set(0xffe066);
      justFound = s;
    }
    // shimmer: stronger as you approach, steady gold once found
    s.shimmerT += dt;
    if (s.found) {
      s.rune.material.opacity = 0.55 + Math.sin(s.shimmerT * 2) * 0.15;
    } else {
      const near = Math.max(0, 1 - d / 25);
      s.rune.material.opacity = near * (0.35 + Math.sin(s.shimmerT * 3) * 0.2);
    }
  }
  return justFound;
}

// ---------- A cartographer's survey post: tripod easel with a half-finished map ----------
function buildSurveyPost(scene, x, z) {
  const g = new THREE.Group();
  const woodMat = new THREE.MeshLambertMaterial({ color: 0x6a5138 });
  // tripod legs
  for (const a of [0, Math.PI * 0.66, Math.PI * 1.33]) {
    const leg = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.08, 2.2, 5), woodMat);
    leg.position.set(Math.sin(a) * 0.5, 1.0, Math.cos(a) * 0.5);
    leg.rotation.x = Math.cos(a) * 0.28;
    leg.rotation.z = -Math.sin(a) * 0.28;
    g.add(leg);
  }
  // drafting board, tilted up
  const board = new THREE.Mesh(new THREE.BoxGeometry(1.3, 0.9, 0.06), woodMat);
  board.position.set(0, 1.9, 0.15);
  board.rotation.x = -0.5;
  g.add(board);
  // the half-finished map: canvas texture with contour scribbles
  const cv = document.createElement('canvas');
  cv.width = 128; cv.height = 96;
  const c = cv.getContext('2d');
  c.fillStyle = '#e8dcc0'; c.fillRect(0, 0, 128, 96);
  c.strokeStyle = '#7a6a4a'; c.lineWidth = 1;
  for (let i = 0; i < 5; i++) {
    c.beginPath();
    for (let a = 0; a <= Math.PI * 2 + 0.1; a += 0.3) {
      const r = 8 + i * 7 + Math.sin(a * 3 + i) * 3;
      const px = 64 + Math.cos(a) * r, py = 48 + Math.sin(a) * r * 0.7;
      a === 0 ? c.moveTo(px, py) : c.lineTo(px, py);
    }
    c.stroke();
  }
  c.strokeStyle = '#a04030'; c.lineWidth = 1.5;   // a red route line, unfinished
  c.beginPath(); c.moveTo(20, 80); c.quadraticCurveTo(50, 40, 88, 30); c.stroke();
  c.setLineDash([3, 3]);
  c.beginPath(); c.moveTo(88, 30); c.lineTo(108, 22); c.stroke();
  const mapTex = new THREE.CanvasTexture(cv);
  const mapMesh = new THREE.Mesh(new THREE.PlaneGeometry(1.15, 0.78),
    new THREE.MeshLambertMaterial({ map: mapTex }));
  mapMesh.position.set(0, 1.9, 0.19);
  mapMesh.rotation.x = -0.5;
  g.add(mapMesh);
  // a weight (stone) on one corner so the wind can't have it
  const weight = new THREE.Mesh(new THREE.DodecahedronGeometry(0.12, 0),
    new THREE.MeshLambertMaterial({ color: 0x77736c }));
  weight.position.set(0.5, 1.62, 0.28);
  g.add(weight);

  const y = terrainHeight(x, z);
  g.position.set(x, y, z);
  scene.add(g);
  return { group: g, x, z };
}

// ---------- Biscuit: the old village dog who follows riders she half remembers ----------
function buildDog(scene) {
  const g = new THREE.Group();
  const furMat = new THREE.MeshLambertMaterial({ color: 0x9a7a52 });
  const darkMat = new THREE.MeshLambertMaterial({ color: 0x5a4230 });
  const body = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.4, 0.85), furMat);
  body.position.y = 0.5;
  g.add(body);
  const chest = new THREE.Mesh(new THREE.SphereGeometry(0.24, 7, 6), furMat);
  chest.position.set(0, 0.48, 0.35);
  g.add(chest);
  const headPivot = new THREE.Group();
  headPivot.position.set(0, 0.72, 0.5);
  g.add(headPivot);
  const head = new THREE.Mesh(new THREE.BoxGeometry(0.3, 0.28, 0.34), furMat);
  head.position.set(0, 0.05, 0.08);
  headPivot.add(head);
  const snout = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.13, 0.2), darkMat);
  snout.position.set(0, 0.0, 0.3);
  headPivot.add(snout);
  const nose = new THREE.Mesh(new THREE.BoxGeometry(0.07, 0.06, 0.05),
    new THREE.MeshLambertMaterial({ color: 0x1a1410 }));
  nose.position.set(0, 0.03, 0.41);
  headPivot.add(nose);
  for (const side of [-1, 1]) {
    const ear = new THREE.Mesh(new THREE.BoxGeometry(0.09, 0.18, 0.05), darkMat);
    ear.position.set(side * 0.11, 0.2, -0.02);
    ear.rotation.z = side * 0.3;   // floppy ears
    headPivot.add(ear);
  }
  // tail on a pivot for wagging
  const tailPivot = new THREE.Group();
  tailPivot.position.set(0, 0.62, -0.42);
  g.add(tailPivot);
  const tail = new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.1, 0.35), furMat);
  tail.position.set(0, 0.1, -0.14);
  tail.rotation.x = -0.7;
  tailPivot.add(tail);
  // legs
  const legs = [];
  for (const d of [[-0.13, 0.3], [0.13, 0.3], [-0.13, -0.3], [0.13, -0.3]]) {
    const p = new THREE.Group();
    p.position.set(d[0], 0.32, d[1]);
    const leg = new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.32, 0.11), darkMat);
    leg.position.y = -0.16;
    p.add(leg);
    g.add(p);
    legs.push(p);
  }
  // old-man grey muzzle: a lighter patch on the snout
  const grey = new THREE.Mesh(new THREE.BoxGeometry(0.17, 0.08, 0.1),
    new THREE.MeshLambertMaterial({ color: 0xd8d0c0 }));
  grey.position.set(0, 0.08, 0.32);
  headPivot.add(grey);

  const hx = -2, hz = 305;   // grandpa's house
  g.position.set(hx + 4, terrainHeight(hx + 4, hz + 5), hz + 5);
  scene.add(g);
  return { group: g, headPivot, tailPivot, legs, home: new THREE.Vector3(hx + 4, 0, hz + 5) };
}

// Biscuit's day: naps by the porch by day, trots to greet riders who come near,
// wags hard for anyone who stops, wanders back at night.
function updateDog(dog, dt, riderPos, nightFactor, hold) {
  const t = performance.now() * 0.001;
  const g = dog.group;
  const dHome = Math.hypot(g.position.x - dog.home.x, g.position.z - dog.home.z);
  const dRider = Math.hypot(g.position.x - riderPos.x, g.position.z - riderPos.z);
  const riderSlow = Math.abs(window.__game ? window.__game.rider.speed : 0) < 3;

  // tail: always somewhat happy, full wag when the rider is close and stopped
  const wagRate = dRider < 12 && riderSlow ? 14 : (dRider < 25 ? 8 : 3);
  dog.tailPivot.rotation.y = Math.sin(t * wagRate) * (dRider < 25 ? 0.5 : 0.25);

  if (hold) {
    // digging: stay put, nose to the dirt in quick strokes
    g.position.y = terrainHeight(g.position.x, g.position.z);
    dog.headPivot.rotation.x = 0.55 + Math.sin(performance.now() * 0.03) * 0.18;
    return;
  }

  // a dog on commission stays with you — even past dark
  if (dog.following && dRider > 60) {
    // outrun him and he catches up off-screen rather than giving up
    g.position.set(riderPos.x + 2, terrainHeight(riderPos.x + 2, riderPos.z + 2), riderPos.z + 2);
  }

  if (nightFactor > 0.6 && !dog.following) {
    // night: amble home and settle
    if (dHome > 3) {
      const want = Math.atan2(dog.home.x - g.position.x, dog.home.z - g.position.z);
      let da = want - g.rotation.y;
      while (da > Math.PI) da -= Math.PI * 2;
      while (da < -Math.PI) da += Math.PI * 2;
      g.rotation.y += da * Math.min(1, dt * 4);
      g.position.x += Math.sin(g.rotation.y) * 1.6 * dt;
      g.position.z += Math.cos(g.rotation.y) * 1.6 * dt;
      dog.legs.forEach((p, i) => { p.rotation.x = Math.sin(t * 8 + (i % 2) * Math.PI) * 0.4; });
    } else {
      // lying down: sink the body, tuck the head
      dog.headPivot.rotation.x += (0.5 - dog.headPivot.rotation.x) * dt * 2;
    }
    g.position.y = terrainHeight(g.position.x, g.position.z);
    return;
  }
  dog.headPivot.rotation.x += (0 - dog.headPivot.rotation.x) * dt * 2;

  if (dRider < 30 && dRider > 2.5) {
    // greet: trot toward the rider, then sit and watch
    const want = Math.atan2(riderPos.x - g.position.x, riderPos.z - g.position.z);
    let da = want - g.rotation.y;
    while (da > Math.PI) da -= Math.PI * 2;
    while (da < -Math.PI) da += Math.PI * 2;
    g.rotation.y += da * Math.min(1, dt * 5);
    const sp = dRider > 8 ? 4.5 : 2;
    g.position.x += Math.sin(g.rotation.y) * sp * dt;
    g.position.z += Math.cos(g.rotation.y) * sp * dt;
    dog.legs.forEach((p, i) => { p.rotation.x = Math.sin(t * 12 + (i % 2) * Math.PI) * 0.55; });
  } else if (dRider <= 2.5 || dHome > 40) {
    // close enough to pet, or strayed too far: settle / turn home
    dog.legs.forEach(p => { p.rotation.x *= 0.85; });
    if (dHome > 40 && !dog.following) {
      const want = Math.atan2(dog.home.x - g.position.x, dog.home.z - g.position.z);
      g.rotation.y += (want - g.rotation.y) * dt * 3;
    }
  } else {
    // idle by the porch: slow wander near home, occasional head lift
    dog.legs.forEach(p => { p.rotation.x *= 0.85; });
    if (Math.sin(t * 0.3 + dog.home.x) > 0.95) {
      g.position.x += Math.sin(t * 2) * dt * 0.4;
      g.position.z += Math.cos(t * 2) * dt * 0.4;
    }
    dog.headPivot.rotation.y = Math.sin(t * 0.7) * 0.3;
  }
  g.position.y = terrainHeight(g.position.x, g.position.z);
}

// ---------- The Wayshrine: a small stone cairn that answers riders who leave offerings ----------
function buildWayshrine(scene, x, z) {
  const h = terrainHeight(x, z);
  const group = new THREE.Group();
  const stoneMat = new THREE.MeshLambertMaterial({ color: 0x8a857c });
  const mossMat = new THREE.MeshLambertMaterial({ color: 0x5a6a4a });

  // stacked cairn: five stones, each smaller, slightly rotated like generations placed them
  const sizes = [1.5, 1.2, 0.95, 0.72, 0.5];
  let y = 0;
  for (let i = 0; i < sizes.length; i++) {
    const s = sizes[i];
    const stone = new THREE.Mesh(new THREE.DodecahedronGeometry(s * 0.62, 0), i % 2 ? stoneMat : mossMat);
    stone.scale.set(1, 0.62, 0.9);
    stone.position.set((Math.random() - 0.5) * 0.15, y + s * 0.3, (Math.random() - 0.5) * 0.15);
    stone.rotation.y = i * 1.3;
    group.add(stone);
    y += s * 0.52;
  }
  // offering bowl at the base: a shallow dish for coins
  const bowl = new THREE.Mesh(new THREE.CylinderGeometry(0.55, 0.35, 0.22, 10),
    new THREE.MeshLambertMaterial({ color: 0x6a5a48 }));
  bowl.position.set(1.3, 0.11, 0.6);
  group.add(bowl);
  // the coin glow inside (hidden until first offering)
  const coinGlow = new THREE.Mesh(new THREE.CircleGeometry(0.4, 10),
    new THREE.MeshBasicMaterial({ color: 0xffd870, transparent: true, opacity: 0, depthWrite: false }));
  coinGlow.rotation.x = -Math.PI / 2;
  coinGlow.position.set(1.3, 0.24, 0.6);
  group.add(coinGlow);

  // a standing marker stone behind the cairn with a carved eye-rune
  const marker = new THREE.Mesh(new THREE.BoxGeometry(0.9, 2.6, 0.4), stoneMat);
  marker.position.set(0, 1.3, -1.6);
  marker.rotation.z = 0.06;
  group.add(marker);
  const runeMat = new THREE.MeshBasicMaterial({ color: 0x9fe8ff, transparent: true, opacity: 0.25 });
  const rune = new THREE.Mesh(new THREE.CircleGeometry(0.28, 12), runeMat);
  rune.position.set(0, 1.7, -1.38);
  group.add(rune);

  // faint shrine light — barely there by day, steady at night once blessed
  const light = new THREE.PointLight(0xa8c8ff, 0.15, 14);
  light.position.set(0, 2.2, 0);
  group.add(light);

  group.position.set(x, h, z);
  scene.add(group);
  return { group, x, z, y: h, coinGlow, rune, light, blessed: false, blessedAt: 0 };
}

// ---------- The Lantern Festival: strings of paper lanterns around the village green ----------
function buildLanternFestival(scene) {
  const cx = 10, cz = 305, R = 12;
  const group = new THREE.Group();
  const woodMat = new THREE.MeshLambertMaterial({ color: 0x5a4230 });
  const stringMat = new THREE.LineBasicMaterial({ color: 0x3a3226, transparent: true, opacity: 0.8 });
  const lanternMats = [];   // one material per hanging lantern so they can flicker together-but-not
  const nPosts = 8;
  const postTops = [];

  for (let i = 0; i < nPosts; i++) {
    const a = (i / nPosts) * Math.PI * 2;
    const px = cx + Math.cos(a) * R, pz = cz + Math.sin(a) * R;
    const ph = terrainHeight(px, pz);
    // post
    const post = new THREE.Mesh(new THREE.CylinderGeometry(0.09, 0.13, 3.6, 5), woodMat);
    post.position.set(px, ph + 1.8, pz);
    group.add(post);
    // little cap
    const cap = new THREE.Mesh(new THREE.ConeGeometry(0.22, 0.3, 5), woodMat);
    cap.position.set(px, ph + 3.7, pz);
    group.add(cap);
    postTops.push(new THREE.Vector3(px, ph + 3.4, pz));
  }

  // strings between neighboring posts, with a catenary sag and small lanterns hanging
  for (let i = 0; i < nPosts; i++) {
    const a = postTops[i], b = postTops[(i + 1) % nPosts];
    const sag = 0.9;
    const pts = [];
    const segs = 8;
    for (let s = 0; s <= segs; s++) {
      const t = s / segs;
      const x = a.x + (b.x - a.x) * t;
      const z = a.z + (b.z - a.z) * t;
      const y = a.y + (b.y - a.y) * t - Math.sin(t * Math.PI) * sag;
      pts.push(new THREE.Vector3(x, y, z));
    }
    const lineGeo = new THREE.BufferGeometry().setFromPoints(pts);
    group.add(new THREE.Line(lineGeo, stringMat));
    // hang 3 lanterns along each string
    for (let l = 1; l <= 3; l++) {
      const t = l / 4;
      const x = a.x + (b.x - a.x) * t;
      const z = a.z + (b.z - a.z) * t;
      const y = a.y + (b.y - a.y) * t - Math.sin(t * Math.PI) * sag - 0.28;
      const mat = new THREE.MeshLambertMaterial({ color: 0xffd9a0, emissive: 0xff9940, emissiveIntensity: 0.3, transparent: true, opacity: 0.95 });
      const lan = new THREE.Mesh(new THREE.SphereGeometry(0.16, 7, 6), mat);
      lan.scale.y = 1.25;
      lan.position.set(x, y, z);
      group.add(lan);
      lanternMats.push({ mat, phase: Math.random() * 10 });
    }
  }

  scene.add(group);
  return { group, x: cx, z: cz, lanternMats };
}

// ---------- The Sky Mirror: an ancient font in the deep Wolfwood where the night sky pools ----------
function buildSkyMirror(scene, x, z) {
  const h = terrainHeight(x, z);
  const group = new THREE.Group();
  const stoneMat = new THREE.MeshLambertMaterial({ color: 0x7a766e });
  const mossMat = new THREE.MeshLambertMaterial({ color: 0x5a6a4a });

  // raised stone pedestal — the font basin itself
  const pedestal = new THREE.Mesh(new THREE.CylinderGeometry(4.3, 4.7, 0.7, 14), stoneMat);
  pedestal.position.y = 0.35;
  group.add(pedestal);
  // mossy ring on the pedestal edge
  const mossRing = new THREE.Mesh(new THREE.TorusGeometry(4.3, 0.22, 6, 18), mossMat);
  mossRing.rotation.x = Math.PI / 2;
  mossRing.position.y = 0.72;
  group.add(mossRing);

  // the water: a dark, still disc — it holds the sky at night
  const discMat = new THREE.MeshLambertMaterial({
    color: 0x0a1420, emissive: 0x061018, emissiveIntensity: 0.3,
    transparent: true, opacity: 0.92
  });
  const disc = new THREE.Mesh(new THREE.CircleGeometry(3.7, 24), discMat);
  disc.rotation.x = -Math.PI / 2;
  disc.position.y = 0.74;
  group.add(disc);

  // reflected stars: a scatter of additive points riding just above the water,
  // rotating slowly so the "sky" drifts across the pool
  const starCount = 220;
  const spos = new Float32Array(starCount * 3);
  for (let i = 0; i < starCount; i++) {
    const a = Math.random() * Math.PI * 2;
    const r = Math.sqrt(Math.random()) * 3.4;
    spos[i * 3] = Math.cos(a) * r;
    spos[i * 3 + 1] = 0.82;
    spos[i * 3 + 2] = Math.sin(a) * r;
  }
  const starGeo = new THREE.BufferGeometry();
  starGeo.setAttribute('position', new THREE.BufferAttribute(spos, 3));
  const starMat = new THREE.PointsMaterial({
    color: 0xcfe0ff, size: 0.14, transparent: true, opacity: 0,
    depthWrite: false, blending: THREE.AdditiveBlending
  });
  const starPoints = new THREE.Points(starGeo, starMat);
  group.add(starPoints);

  // the moon's glitter path: a small warm disc that drifts across the pool
  const moonDisc = new THREE.Mesh(new THREE.CircleGeometry(0.55, 12),
    new THREE.MeshBasicMaterial({ color: 0xe8ecf4, transparent: true, opacity: 0, depthWrite: false, blending: THREE.AdditiveBlending }));
  moonDisc.rotation.x = -Math.PI / 2;
  moonDisc.position.y = 0.8;
  group.add(moonDisc);

  // ring of standing stones around the font, each a little leaning
  for (let i = 0; i < 10; i++) {
    const a = (i / 10) * Math.PI * 2 + 0.3;
    const sx = Math.cos(a) * 6.2, sz = Math.sin(a) * 6.2;
    const sh = 1.8 + Math.sin(i * 5.3) * 0.5;
    const stone = new THREE.Mesh(new THREE.BoxGeometry(0.9, sh, 0.55), i % 3 ? stoneMat : mossMat);
    stone.position.set(sx, sh / 2 - 0.15, sz);
    stone.rotation.y = -a;
    stone.rotation.z = Math.sin(i * 7.1) * 0.1;
    group.add(stone);
  }

  group.position.set(x, h, z);
  scene.add(group);
  return { group, x, z, y: h, disc, discMat, starPoints, starMat, moonDisc, discovered: false };
}

// ---------- The Fallen Star: a impact crater in the high moor with a still-burning meteorite ----------
function buildFallenStar(scene, x, z) {
  const h = terrainHeight(x, z);
  const group = new THREE.Group();
  const rockMat = new THREE.MeshLambertMaterial({ color: 0x5a564e });
  const darkRock = new THREE.MeshLambertMaterial({ color: 0x3a3730 });

  // impact scar: a dark scorched disc sunk into the ground
  const scar = new THREE.Mesh(new THREE.CircleGeometry(5.2, 18),
    new THREE.MeshLambertMaterial({ color: 0x241f18 }));
  scar.rotation.x = -Math.PI / 2;
  scar.position.y = 0.06;
  group.add(scar);

  // ring of upturned rocks thrown out by the impact, each tilted outward
  for (let i = 0; i < 14; i++) {
    const a = (i / 14) * Math.PI * 2 + Math.sin(i * 3.7) * 0.2;
    const r = 5.4 + Math.sin(i * 5.1) * 0.7;
    const rock = new THREE.Mesh(new THREE.DodecahedronGeometry(0.5 + Math.random() * 0.5, 0), i % 3 ? rockMat : darkRock);
    rock.position.set(Math.cos(a) * r, 0.25 + Math.random() * 0.2, Math.sin(a) * r);
    rock.rotation.set(Math.random() * 2, Math.random() * 2, Math.random() * 2);
    rock.scale.y = 0.7;
    group.add(rock);
  }

  // the meteorite itself: a fused, glassy chunk half-buried at the center
  const meteMat = new THREE.MeshLambertMaterial({
    color: 0x2a2a33, emissive: 0xff6a20, emissiveIntensity: 0.5,
    transparent: false
  });
  const meteorite = new THREE.Mesh(new THREE.IcosahedronGeometry(1.15, 1), meteMat);
  meteorite.position.y = 0.75;
  meteorite.rotation.set(0.4, 0.8, 0.2);
  meteorite.scale.set(1, 0.8, 1.1);
  group.add(meteorite);
  // fused glass veins: a couple of thin emissive shards jutting from it
  const veinMat = new THREE.MeshLambertMaterial({ color: 0x445, emissive: 0x66a8ff, emissiveIntensity: 0.6 });
  for (let i = 0; i < 3; i++) {
    const vein = new THREE.Mesh(new THREE.ConeGeometry(0.12, 0.9, 4), veinMat);
    const a = i * 2.1;
    vein.position.set(Math.cos(a) * 0.7, 1.1 + i * 0.12, Math.sin(a) * 0.7);
    vein.rotation.z = Math.cos(a) * 0.6;
    vein.rotation.x = Math.sin(a) * 0.6;
    group.add(vein);
  }
  // the heat still in it: a warm light that breathes
  const light = new THREE.PointLight(0xff7a30, 0.6, 18);
  light.position.y = 1.4;
  group.add(light);

  group.position.set(x, h, z);
  scene.add(group);
  return { group, x, z, y: h, meteorite, meteMat, veinMat, light, discovered: false, shardTaken: false };
}

// ---------- The Eldest Tree: a giant that has kept a light in the Wolfwood for a thousand years ----------
function buildEldestTree(scene, x, z) {
  const h = terrainHeight(x, z);
  const group = new THREE.Group();
  group.position.set(x, h, z);
  const barkMat = new THREE.MeshLambertMaterial({ color: 0x4a3626 });
  const leafMat = new THREE.MeshLambertMaterial({ color: 0x2e4a2a });
  const leafMat2 = new THREE.MeshLambertMaterial({ color: 0x3a5a32 });

  // trunk, tapering and leaning a barely-perceptible amount
  const trunk = new THREE.Mesh(new THREE.CylinderGeometry(2.0, 3.8, 34, 10), barkMat);
  trunk.position.y = 17;
  trunk.rotation.z = 0.04;
  group.add(trunk);

  // buttress roots flaring out of the ground
  for (let i = 0; i < 7; i++) {
    const a = (i / 7) * Math.PI * 2 + 0.3;
    const root = new THREE.Mesh(new THREE.CylinderGeometry(0.35, 1.15, 5.5, 6), barkMat);
    root.position.set(Math.cos(a) * 2.9, 1.5, Math.sin(a) * 2.9);
    root.rotation.z = Math.cos(a) * 0.55;
    root.rotation.x = -Math.sin(a) * 0.55;
    group.add(root);
  }

  // branches climbing out of the upper trunk
  for (let i = 0; i < 5; i++) {
    const a = (i / 5) * Math.PI * 2 + 1.1;
    const br = new THREE.Mesh(new THREE.CylinderGeometry(0.25, 0.75, 11, 6), barkMat);
    br.position.set(Math.cos(a) * 3.2, 31, Math.sin(a) * 3.2);
    br.rotation.z = Math.cos(a) * 0.85;
    br.rotation.x = -Math.sin(a) * 0.85;
    group.add(br);
  }

  // canopy: overlapping leaf clusters — a roof some 26 m across
  const blobs = [
    [0, 38, 0, 9.5], [5.5, 35, 3, 7], [-5, 36, -4, 7.5], [3, 41, -5.5, 6.5],
    [-4.5, 40, 5, 6], [7, 39, -2, 5.5], [-7, 34, 2.5, 5.5], [0, 44, 2, 5]
  ];
  blobs.forEach((b, i) => {
    const leaf = new THREE.Mesh(new THREE.IcosahedronGeometry(b[3], 1), i % 2 ? leafMat : leafMat2);
    leaf.position.set(b[0], b[1], b[2]);
    leaf.scale.y = 0.72;
    group.add(leaf);
  });

  // the hollow: a dark doorway in the trunk, with an ember-light kept inside after dark
  const hollow = new THREE.Mesh(new THREE.SphereGeometry(1.5, 10, 8), new THREE.MeshBasicMaterial({ color: 0x140d06 }));
  hollow.scale.set(0.55, 1, 0.8);
  hollow.position.set(2.55, 9, 1.1);
  group.add(hollow);
  const emberMat = new THREE.MeshBasicMaterial({ color: 0xffb050, transparent: true, opacity: 0 });
  const ember = new THREE.Mesh(new THREE.SphereGeometry(0.85, 8, 6), emberMat);
  ember.position.set(2.85, 9, 1.1);
  group.add(ember);
  const light = new THREE.PointLight(0xffb060, 0, 30);
  light.position.set(3.6, 9.5, 1.1);
  group.add(light);

  // fireflies that gather around the tree after dark
  const N = 44;
  const fpos = new Float32Array(N * 3);
  const seeds = [];
  for (let i = 0; i < N; i++) {
    seeds.push({ a: Math.random() * Math.PI * 2, r: 4 + Math.random() * 12, y: 2 + Math.random() * 34, sp: 0.15 + Math.random() * 0.35, ph: Math.random() * 6.28 });
  }
  const fgeo = new THREE.BufferGeometry();
  fgeo.setAttribute('position', new THREE.BufferAttribute(fpos, 3));
  const swarmMat = new THREE.PointsMaterial({ color: 0xd8ff8a, size: 0.34, transparent: true, opacity: 0, depthWrite: false, blending: THREE.AdditiveBlending, fog: false, alphaMap: makeShadowTexture() });
  const swarm = new THREE.Points(fgeo, swarmMat);
  swarm.frustumCulled = false;
  group.add(swarm);

  scene.add(group);
  return { group, x, z, y: h, light, emberMat, swarm, swarmMat, swarmSeeds: seeds, swarmPos: fpos, discovered: false };
}

// ---------- Distant peaks: the snowline that rings the whole world ----------
// Rendered without scene fog and hand-tinted toward the horizon-haze color every
// frame, so they sit behind the fog line: pale blue by day, rose-gold at dusk,
// pale silhouettes by night. Two rings (far/tall + mid/lower) for layered depth.
function buildDistantPeaks(scene) {
  const ring = (count, rMin, rMax, hMin, hMax, baseY, rockMat, snowMat) => {
    for (let i = 0; i < count; i++) {
      const a = (i / count) * Math.PI * 2 + (Math.random() - 0.5) * 0.16;
      const r = rMin + Math.random() * (rMax - rMin);
      const x = Math.cos(a) * r, z = Math.sin(a) * r;
      const h = hMin + Math.random() * (hMax - hMin);
      const rad = h * (0.55 + Math.random() * 0.35);
      const body = new THREE.Mesh(new THREE.ConeGeometry(rad, h, 6, 1), rockMat);
      body.position.set(x, baseY + h / 2, z);
      body.rotation.y = Math.random() * Math.PI;
      scene.add(body);
      const capH = h * 0.34;
      const cap = new THREE.Mesh(new THREE.ConeGeometry(rad * 0.34 * 1.08, capH, 6, 1), snowMat);
      cap.position.set(x, baseY + h - capH / 2 + 0.4, z);
      cap.rotation.y = body.rotation.y;
      scene.add(cap);
    }
  };
  const farRock = new THREE.MeshLambertMaterial({ color: 0x8a94a4, fog: false });
  const farSnow = new THREE.MeshLambertMaterial({ color: 0xdfe6ee, fog: false });
  const midRock = new THREE.MeshLambertMaterial({ color: 0x76808e, fog: false });
  const midSnow = new THREE.MeshLambertMaterial({ color: 0xd6dee8, fog: false });
  ring(24, 940, 1060, 160, 320, -30, farRock, farSnow);   // far ring: tall, deeply hazed
  ring(16, 720, 850, 90, 190, -18, midRock, midSnow);     // mid ring: lower, darker, nearer
  return { farRock, farSnow, midRock, midSnow };
}

// ---------- The Crystal Hollow: a geode basin where the hill keeps a light ----------
// A broken rim of rock spires around a bowl of singing crystals, a still pool, and
// glowworms drifting in the dark. After first touch the crystals keep a faint day-glow.
function buildCrystalHollow(scene, x, z) {
  const h = terrainHeight(x, z);
  const group = new THREE.Group();
  group.position.set(x, h, z);

  // scarred ground inside the bowl
  const floor = new THREE.Mesh(new THREE.CircleGeometry(10.5, 20), new THREE.MeshLambertMaterial({ color: 0x3a3a42 }));
  floor.rotation.x = -Math.PI / 2;
  floor.position.y = 0.06;
  group.add(floor);

  // broken rim: rock spires leaning outward, gap-free enough to read as a crater
  const rockMat = new THREE.MeshLambertMaterial({ color: 0x6a6a72 });
  for (let i = 0; i < 13; i++) {
    const a = (i / 13) * Math.PI * 2 + Math.sin(i * 7.3) * 0.1;
    const r = 9.5 + Math.sin(i * 3.7) * 1.2;
    const sh = 4 + ((i * 37) % 5);
    const spire = new THREE.Mesh(new THREE.ConeGeometry(1.5 + (i % 3) * 0.4, sh, 5), rockMat);
    spire.position.set(Math.cos(a) * r, sh / 2 - 0.4, Math.sin(a) * r);
    spire.rotation.z = Math.cos(a) * 0.22;
    spire.rotation.x = -Math.sin(a) * 0.22;
    group.add(spire);
  }

  // the crystals: teal and violet shards, taller toward the middle
  const crystals = [];
  const tealMat = () => new THREE.MeshLambertMaterial({ color: 0x1e5a4e, emissive: 0x66e8d8, emissiveIntensity: 0.4 });
  const violetMat = () => new THREE.MeshLambertMaterial({ color: 0x3a2e5e, emissive: 0x9a7ae8, emissiveIntensity: 0.4 });
  const spots = [
    [0, 0, 3.6, 0], [2.6, 1.4, 2.6, 1], [-2.8, 1.0, 2.9, 0], [1.2, -2.9, 2.4, 1],
    [-1.6, -2.6, 2.2, 0], [4.8, -1.2, 1.8, 1], [-4.9, -1.6, 1.7, 0], [3.4, 3.8, 1.6, 0], [-3.6, 3.9, 1.5, 1]
  ];
  for (const s of spots) {
    const mat = s[3] ? violetMat() : tealMat();
    const c = new THREE.Mesh(new THREE.OctahedronGeometry(0.62, 0), mat);
    c.scale.set(1, s[2], 1);
    c.position.set(s[0], s[2] * 0.55, s[1]);
    c.rotation.y = s[0] * 1.7 + s[1];
    c.rotation.z = s[0] * 0.06;
    group.add(c);
    crystals.push({ mat, phase: s[0] * 2.3 + s[1] * 1.7 });
  }

  // still pool at the heart of the bowl
  const pool = new THREE.Mesh(new THREE.CircleGeometry(2.0, 16),
    new THREE.MeshLambertMaterial({ color: 0x16324a, emissive: 0x2a6a8a, emissiveIntensity: 0.25 }));
  pool.rotation.x = -Math.PI / 2;
  pool.position.set(-5.6, 0.1, 4.6);
  group.add(pool);

  // the hill's light: a teal glow that breathes after dark
  const light = new THREE.PointLight(0x66e8d8, 0, 34);
  light.position.set(0, 3.5, 0);
  group.add(light);

  // glowworms drifting over the bowl
  const N = 60;
  const wpos = new Float32Array(N * 3);
  const seeds = [];
  for (let i = 0; i < N; i++) {
    const a = Math.random() * Math.PI * 2, r = Math.random() * 8;
    seeds.push({ x: Math.cos(a) * r, z: Math.sin(a) * r, y: 1 + Math.random() * 4.5, ph: Math.random() * 6.28, sp: 0.2 + Math.random() * 0.5 });
    wpos[i * 3] = seeds[i].x; wpos[i * 3 + 1] = seeds[i].y; wpos[i * 3 + 2] = seeds[i].z;
  }
  const wgeo = new THREE.BufferGeometry();
  wgeo.setAttribute('position', new THREE.BufferAttribute(wpos, 3));
  const wormMat = new THREE.PointsMaterial({ color: 0xaef4e0, size: 0.2, transparent: true, opacity: 0, depthWrite: false, blending: THREE.AdditiveBlending, fog: false, alphaMap: makeShadowTexture() });
  const worms = new THREE.Points(wgeo, wormMat);
  worms.frustumCulled = false;
  group.add(worms);

  scene.add(group);
  return { group, x, z, y: h, crystals, pool, light, worms, wormMat, wormPos: wpos, wormSeeds: seeds, discovered: false, touched: false };
}

// ---------- The Dash Board: where the village races the long road ----------
function buildDashBoard(scene) {
  const x = 25, z = 285;
  const h = terrainHeight(x, z);
  const group = new THREE.Group();
  group.position.set(x, h, z);
  const woodMat = new THREE.MeshLambertMaterial({ color: 0x5a4230 });
  const plankMat = new THREE.MeshLambertMaterial({ color: 0x7a5c3e });
  for (const side of [-1.4, 1.4]) {
    const post = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.18, 3.2, 6), woodMat);
    post.position.set(side, 1.6, 0);
    group.add(post);
  }
  const board = new THREE.Mesh(new THREE.BoxGeometry(3.2, 1.7, 0.14), plankMat);
  board.position.set(0, 2.2, 0.1);
  board.rotation.x = -0.12;
  group.add(board);
  // painted "text" lines
  const lineMat = new THREE.MeshLambertMaterial({ color: 0xd8c8a0 });
  for (let i = 0; i < 3; i++) {
    const line = new THREE.Mesh(new THREE.BoxGeometry(2.3 - i * 0.5, 0.12, 0.05), lineMat);
    line.position.set(-0.2 + i * 0.1, 2.6 - i * 0.42, 0.2);
    line.rotation.x = -0.12;
    group.add(line);
  }
  // little roof against the weather
  const roof = new THREE.Mesh(new THREE.BoxGeometry(3.8, 0.12, 0.9), woodMat);
  roof.position.set(0, 3.25, 0.15);
  roof.rotation.x = 0.18;
  group.add(roof);
  scene.add(group);
  return { group, x, z, y: h };
}

// ---------- The Starlit Glade: a hidden ring of stones and pale flowers ----------
function buildStarlitGlade(scene, x, z) {
  const h = terrainHeight(x, z);
  const group = new THREE.Group();
  group.position.set(x, h, z);
  // soft floor
  const floor = new THREE.Mesh(new THREE.CircleGeometry(7.5, 18), new THREE.MeshLambertMaterial({ color: 0x4a6a3a }));
  floor.rotation.x = -Math.PI / 2;
  floor.position.y = 0.05;
  group.add(floor);
  // ring of low stones
  const stoneMat = new THREE.MeshLambertMaterial({ color: 0x7a766e });
  for (let i = 0; i < 10; i++) {
    const a = (i / 10) * Math.PI * 2;
    const st = new THREE.Mesh(new THREE.DodecahedronGeometry(0.45 + (i % 3) * 0.12, 0), stoneMat);
    st.position.set(Math.cos(a) * 6.4, 0.2, Math.sin(a) * 6.4);
    st.rotation.set(i, i * 2, 0);
    group.add(st);
  }
  // the flower ring: pink and gold heads that catch light when the glade is lit
  const flowerMats = [];
  const stemMat = new THREE.MeshLambertMaterial({ color: 0x3a5a2a });
  for (let i = 0; i < 14; i++) {
    const a = (i / 14) * Math.PI * 2 + 0.2;
    const r = 2.5 + (i % 3) * 1.4;
    const fx = Math.cos(a) * r, fz = Math.sin(a) * r;
    const stem = new THREE.Mesh(new THREE.CylinderGeometry(0.035, 0.05, 0.9, 4), stemMat);
    stem.position.set(fx, 0.45, fz);
    group.add(stem);
    const fm = new THREE.MeshLambertMaterial({ color: i % 2 ? 0xffb0d0 : 0xffe0a0, emissive: i % 2 ? 0xff8ab8 : 0xffc860, emissiveIntensity: 0.1 });
    const head = new THREE.Mesh(new THREE.IcosahedronGeometry(0.17, 0), fm);
    head.position.set(fx, 0.95, fz);
    group.add(head);
    flowerMats.push(fm);
  }
  // the hearth-light at the heart of the ring
  const light = new THREE.PointLight(0xffe8b0, 0, 26);
  light.position.set(0, 2.2, 0);
  group.add(light);
  scene.add(group);
  return { group, x, z, y: h, light, flowerMats };
}

// ---------- The Spectral Stag: a deer made of moonlight, walking one road ----------
function buildSpectralStag(scene) {
  const g = new THREE.Group();
  const coat = new THREE.MeshLambertMaterial({ color: 0xcdd4e0, emissive: 0x2a3a55, emissiveIntensity: 0.4, transparent: true, opacity: 0.94 });
  const antlerMat = new THREE.MeshBasicMaterial({ color: 0xffeec8, fog: false });
  const body = new THREE.Mesh(new THREE.BoxGeometry(0.85, 0.9, 1.8), coat);
  body.position.y = 1.4;
  g.add(body);
  const neck = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.85, 0.34), coat);
  neck.position.set(0, 2.1, 0.78);
  neck.rotation.x = 0.4;
  g.add(neck);
  const head = new THREE.Mesh(new THREE.BoxGeometry(0.3, 0.34, 0.6), coat);
  head.position.set(0, 2.55, 1.15);
  g.add(head);
  // branching antlers, lit from inside
  for (const s of [-1, 1]) {
    const beam = new THREE.Mesh(new THREE.ConeGeometry(0.06, 1.2, 5), antlerMat);
    beam.position.set(s * 0.22, 3.25, 0.95);
    beam.rotation.z = s * -0.35;
    beam.rotation.x = -0.15;
    g.add(beam);
    const tine1 = new THREE.Mesh(new THREE.ConeGeometry(0.045, 0.55, 4), antlerMat);
    tine1.position.set(s * 0.4, 3.45, 1.02);
    tine1.rotation.z = s * -0.9;
    g.add(tine1);
    const tine2 = new THREE.Mesh(new THREE.ConeGeometry(0.045, 0.5, 4), antlerMat);
    tine2.position.set(s * 0.3, 3.7, 0.78);
    tine2.rotation.z = s * -0.5;
    g.add(tine2);
  }
  const legs = [];
  for (const [lx, lz] of [[-0.26, 0.66], [0.26, 0.66], [-0.26, -0.66], [0.26, -0.66]]) {
    const leg = new THREE.Mesh(new THREE.BoxGeometry(0.16, 1.05, 0.16), coat);
    leg.position.set(lx, 0.52, lz);
    g.add(leg);
    legs.push(leg);
  }
  const tail = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.3, 0.12), coat);
  tail.position.set(0, 1.6, -0.95);
  g.add(tail);
  g.visible = false;
  scene.add(g);
  return { group: g, legs };
}

// ---------- seasonal dressing: props that belong to one season ----------
function buildSeasonDressing(scene) {
  const autumn = new THREE.Group();
  const spring = new THREE.Group();
  const summer = new THREE.Group();
  const winter = new THREE.Group();
  // autumn: wheat sheaves and pumpkins in the farm fields, a scarecrow keeping them
  const sheafMat = new THREE.MeshLambertMaterial({ color: 0xd8b060 });
  const sheafGeo = new THREE.ConeGeometry(0.5, 1.3, 7);
  for (const [sx, sz] of [[96, 206], [100, 212], [105, 208], [92, 212], [108, 214], [99, 217], [104, 203], [94, 203]]) {
    const m = new THREE.Mesh(sheafGeo, sheafMat);
    m.position.set(sx, terrainHeight(sx, sz) + 0.65, sz);
    m.scale.setScalar(0.85 + Math.random() * 0.4);
    autumn.add(m);
  }
  const pumpMat = new THREE.MeshLambertMaterial({ color: 0xc86020 });
  const stemMat = new THREE.MeshLambertMaterial({ color: 0x4a6a30 });
  for (const [px, pz] of [[116, 184], [121, 182], [114, 181]]) {
    const p = new THREE.Mesh(new THREE.SphereGeometry(0.38, 10, 8), pumpMat);
    p.position.set(px, terrainHeight(px, pz) + 0.3, pz);
    p.scale.y = 0.75;
    const st = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.07, 0.22, 6), stemMat);
    st.position.set(px, terrainHeight(px, pz) + 0.62, pz);
    autumn.add(p, st);
  }
  const sc = new THREE.Group();
  const postMat = new THREE.MeshLambertMaterial({ color: 0x5a4230 });
  const post = new THREE.Mesh(new THREE.CylinderGeometry(0.07, 0.09, 2.4, 6), postMat);
  post.position.y = 1.2;
  const armBar = new THREE.Mesh(new THREE.BoxGeometry(1.7, 0.09, 0.09), postMat);
  armBar.position.y = 1.7;
  const head = new THREE.Mesh(new THREE.SphereGeometry(0.24, 8, 6), new THREE.MeshLambertMaterial({ color: 0xd8c080 }));
  head.position.y = 2.5;
  const shat = new THREE.Mesh(new THREE.ConeGeometry(0.3, 0.4, 8), new THREE.MeshLambertMaterial({ color: 0x8a3a30 }));
  shat.position.y = 2.8;
  sc.add(post, armBar, head, shat);
  sc.position.set(100, terrainHeight(100, 210), 210);
  autumn.add(sc);
  // spring: a row of blossom trees along the village lane
  const trunkMat = new THREE.MeshLambertMaterial({ color: 0x6a4a38 });
  const bl1 = new THREE.MeshLambertMaterial({ color: 0xe8a0b8 });
  const bl2 = new THREE.MeshLambertMaterial({ color: 0xf0b8c8 });
  let bi = 0;
  for (const [bx, bz] of [[-16, 270], [-8, 274], [0, 270], [8, 274], [16, 270], [-24, 274]]) {
    const h = terrainHeight(bx, bz);
    const tr = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.26, 2.2, 6), trunkMat);
    tr.position.set(bx, h + 1.1, bz);
    const cn = new THREE.Mesh(new THREE.ConeGeometry(1.5, 2.6, 7), bi++ % 2 ? bl1 : bl2);
    cn.position.set(bx, h + 3.2, bz);
    spring.add(tr, cn);
  }
  // summer: hay bales lying in the fields
  const hayMat = new THREE.MeshLambertMaterial({ color: 0xd8c080 });
  // the south basin is a marsh (floor -6 to -11, under the -6 waterline), so the
  // bales sit on the dry ridge north of it, around the kite field
  for (const [hx2, hz2, ry] of [[105, 195, 0.4], [110, 190, 1.2], [102, 193, 0.8], [94, 196, 2.1]]) {
    const hay = new THREE.Mesh(new THREE.CylinderGeometry(0.55, 0.55, 0.9, 10), hayMat);
    hay.rotation.z = Math.PI / 2;
    hay.rotation.y = ry;
    hay.position.set(hx2, terrainHeight(hx2, hz2) + 0.55, hz2);
    summer.add(hay);
  }
  // winter: an ice-fishing hut on the river bend, a warm light over the door
  const hutMat = new THREE.MeshLambertMaterial({ color: 0xeef4f8 });
  const hutX = 15, hutZ = 40;   // east bank below the Singing Falls; the channel floor sits at -6.8
  const hut = new THREE.Mesh(new THREE.BoxGeometry(1.7, 1.3, 1.7), hutMat);
  hut.position.set(hutX, terrainHeight(hutX, hutZ) + 0.65, hutZ);
  const hole = new THREE.Mesh(new THREE.CircleGeometry(0.3, 12), new THREE.MeshBasicMaterial({ color: 0x1a2a38 }));
  hole.rotation.x = -Math.PI / 2;
  hole.position.set(hutX, terrainHeight(hutX, hutZ) + 1.31, hutZ);
  const hutLight = new THREE.PointLight(0xffa050, 0.9, 14);
  hutLight.position.set(hutX + 1.1, terrainHeight(hutX, hutZ) + 1.0, hutZ);
  winter.add(hut, hole, hutLight);
  scene.add(autumn, spring, summer, winter);
  return { autumn, spring, summer, winter };
}

// ---------- Wayfinding signposts ----------
// A post with arrow planks that genuinely point at their landmark, text and
// distance burned into a canvas texture. Two planes per plank, the back one
// from a pre-mirrored canvas, so the board reads correctly from either side.
function drawSignPlank(ctx, W, H, label, mirror) {
  ctx.clearRect(0, 0, W, H);
  ctx.save();
  if (mirror) { ctx.translate(W, 0); ctx.scale(-1, 1); }
  // arrow silhouette: body + tip
  const tip = 84;
  ctx.beginPath();
  ctx.moveTo(0, 6);
  ctx.lineTo(W - tip, 6);
  ctx.lineTo(W - 6, H / 2);
  ctx.lineTo(W - tip, H - 6);
  ctx.lineTo(0, H - 6);
  ctx.closePath();
  ctx.fillStyle = '#8a6a4a';
  ctx.fill();
  ctx.strokeStyle = '#5f4630';
  ctx.lineWidth = 6;
  ctx.stroke();
  // wood grain
  ctx.strokeStyle = 'rgba(95,70,48,0.35)';
  ctx.lineWidth = 2;
  for (let i = 1; i <= 3; i++) {
    const y = (H / 4) * i;
    ctx.beginPath(); ctx.moveTo(10, y); ctx.lineTo(W - tip - 6, y); ctx.stroke();
  }
  // label, shrinking until it fits the board
  let size = 58;
  ctx.textBaseline = 'middle';
  ctx.fillStyle = '#f0e6d2';
  while (size > 26) {
    ctx.font = 'bold ' + size + 'px Georgia, serif';
    if (ctx.measureText(label).width <= W - tip - 40) break;
    size -= 4;
  }
  ctx.fillText(label, 26, H / 2 + 2);
  ctx.restore();
}
function buildWaySignpost(scene, x, z, rows) {
  const g = new THREE.Group();
  const gy = terrainHeight(x, z);
  const postMat = new THREE.MeshLambertMaterial({ color: 0x6a4a30 });
  const post = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.11, 2.5, 6), postMat);
  post.position.set(x, gy + 1.25, z);
  g.add(post);
  const cap = new THREE.Mesh(new THREE.ConeGeometry(0.14, 0.22, 6), postMat);
  cap.position.set(x, gy + 2.6, z);
  g.add(cap);
  const capSnowMat = new THREE.MeshLambertMaterial({ color: 0xeef4f8, transparent: true, opacity: 0 });
  const capSnow = new THREE.Mesh(new THREE.SphereGeometry(0.15, 8, 6), capSnowMat);
  capSnow.scale.set(1, 0.5, 1);
  capSnow.position.set(x, gy + 2.72, z);
  g.add(capSnow);
  const n = rows.length;
  rows.forEach((r, i) => {
    const dx = r.x - x, dz = r.z - z;
    const d = Math.hypot(dx, dz);
    const dist = d < 950 ? (Math.round(d / 10) * 10) + ' m' : (d / 1000).toFixed(1) + ' km';
    const label = r.name.toUpperCase() + ' · ' + dist;
    const yaw = Math.atan2(-dz, dx);
    const W = 512, H = 116;
    const cv = document.createElement('canvas');
    cv.width = W; cv.height = H;
    drawSignPlank(cv.getContext('2d'), W, H, label, false);
    const tex = new THREE.CanvasTexture(cv);
    tex.anisotropy = 4;
    const mat = new THREE.MeshLambertMaterial({ map: tex, alphaTest: 0.5 });
    const holder = new THREE.Group();
    holder.position.set(x, gy + 2.05 - i * 0.42, z);
    holder.rotation.y = yaw;
    // two faces, back-to-back: the second plane is turned around, which is
    // all the mirroring a double-sided board needs
    const faceA = new THREE.Mesh(new THREE.PlaneGeometry(1.5, 0.34), mat);
    faceA.position.z = 0.012;
    const faceB = new THREE.Mesh(new THREE.PlaneGeometry(1.5, 0.34), mat);
    faceB.rotation.y = Math.PI;
    faceB.position.z = -0.012;
    holder.add(faceA, faceB);
    g.add(holder);
  });
  scene.add(g);
  return { x, z, rows, capSnowMat };
}
