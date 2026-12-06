// ============================================================
//  Horse + rider, movement and animation
// ============================================================

function buildHorse(scene) {
  const group = new THREE.Group();

  const coatMat  = new THREE.MeshLambertMaterial({ color: 0x6b4226 }); // bay
  const darkMat  = new THREE.MeshLambertMaterial({ color: 0x3a2417 });
  const maneMat  = new THREE.MeshLambertMaterial({ color: 0x241610 });
  const skinMat  = new THREE.MeshLambertMaterial({ color: 0xc98d6b }); // rider skin

  // ---- body ----
  const body = new THREE.Mesh(new THREE.BoxGeometry(1.5, 1.5, 2.6), coatMat);
  body.position.set(0, 1.55, 0);
  group.add(body);

  const chest = new THREE.Mesh(new THREE.SphereGeometry(0.78, 10, 8), coatMat);
  chest.position.set(0, 1.6, 1.25);
  group.add(chest);

  const rump = new THREE.Mesh(new THREE.SphereGeometry(0.8, 10, 8), coatMat);
  rump.position.set(0, 1.6, -1.2);
  group.add(rump);

  // ---- neck + head (pivots for gallop bob / grazing) ----
  const neckPivot = new THREE.Group();
  neckPivot.position.set(0, 2.1, 1.35);
  group.add(neckPivot);

  const neck = new THREE.Mesh(new THREE.BoxGeometry(0.62, 1.5, 0.7), coatMat);
  neck.position.set(0, 0.55, 0.28);
  neck.rotation.x = 0.5;
  neckPivot.add(neck);

  const head = new THREE.Mesh(new THREE.BoxGeometry(0.5, 0.55, 1.15), coatMat);
  head.position.set(0, 1.25, 0.85);
  head.rotation.x = 0.35;
  neckPivot.add(head);

  const muzzle = new THREE.Mesh(new THREE.BoxGeometry(0.36, 0.36, 0.4), darkMat);
  muzzle.position.set(0, 1.08, 1.45);
  neckPivot.add(muzzle);

  const ears = [];
  for (const side of [-1, 1]) {
    const ear = new THREE.Mesh(new THREE.ConeGeometry(0.09, 0.3, 5), darkMat);
    ear.position.set(side * 0.18, 1.62, 0.62);
    neckPivot.add(ear);
    ears.push(ear);
    const eye = new THREE.Mesh(new THREE.SphereGeometry(0.06, 6, 6), maneMat);
    eye.position.set(side * 0.26, 1.35, 0.95);
    neckPivot.add(eye);
  }

  // mane along the neck (on a pivot so wind can ripple it)
  const manePivot = new THREE.Group();
  manePivot.position.set(0, 0.75, 0.05);
  neckPivot.add(manePivot);
  const mane = new THREE.Mesh(new THREE.BoxGeometry(0.14, 1.1, 0.75), maneMat);
  mane.position.set(0, 0, 0);
  mane.rotation.x = 0;
  manePivot.add(mane);

  // ---- tail (on a pivot for wind sway) ----
  const tailPivot = new THREE.Group();
  tailPivot.position.set(0, 1.9, -1.9);
  group.add(tailPivot);
  const tail = new THREE.Mesh(new THREE.BoxGeometry(0.28, 1.5, 0.3), maneMat);
  tail.position.set(0, -0.6, -0.15);
  tail.rotation.x = 0.35;
  tailPivot.add(tail);

  // ---- legs: each in a pivot at the hip/shoulder so it can swing ----
  const legs = [];
  const legDefs = [
    { x: -0.55, z: 1.0, front: true },   // front left
    { x: 0.55, z: 1.0, front: true },    // front right
    { x: -0.55, z: -1.05, front: false },// back left
    { x: 0.55, z: -1.05, front: false }  // back right
  ];
  for (const d of legDefs) {
    const pivot = new THREE.Group();
    pivot.position.set(d.x, 1.35, d.z);
    group.add(pivot);

    const upper = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.85, 0.36), coatMat);
    upper.position.y = -0.42;
    pivot.add(upper);

    const lowerPivot = new THREE.Group();
    lowerPivot.position.y = -0.85;
    pivot.add(lowerPivot);

    const lower = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.7, 0.26), darkMat);
    lower.position.y = -0.35;
    lowerPivot.add(lower);

    const hoof = new THREE.Mesh(new THREE.BoxGeometry(0.26, 0.18, 0.3), maneMat);
    hoof.position.y = -0.72;
    lowerPivot.add(hoof);

    legs.push({ pivot, lowerPivot, front: d.front });
  }

  // ---- saddle + rider ----
  const saddle = new THREE.Mesh(new THREE.BoxGeometry(1.1, 0.25, 1.1), darkMat);
  saddle.position.set(0, 2.42, -0.1);
  group.add(saddle);

  const rider = new THREE.Group();
  rider.position.set(0, 2.55, -0.1);
  group.add(rider);

  const jacketMats = [];
  const torso = new THREE.Mesh(new THREE.BoxGeometry(0.62, 0.85, 0.4),
    new THREE.MeshLambertMaterial({ color: 0x7a2e2e })); // red jacket
  torso.position.y = 0.75;
  rider.add(torso);
  jacketMats.push(torso.material);

  const riderHead = new THREE.Mesh(new THREE.SphereGeometry(0.26, 10, 8), skinMat);
  riderHead.position.y = 1.42;
  rider.add(riderHead);

  const hat = new THREE.Mesh(new THREE.CylinderGeometry(0.34, 0.34, 0.08, 10),
    new THREE.MeshLambertMaterial({ color: 0x4a3a2a }));
  hat.position.y = 1.56;
  rider.add(hat);
  const hatTop = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.24, 0.22, 10),
    new THREE.MeshLambertMaterial({ color: 0x4a3a2a }));
  hatTop.position.y = 1.68;
  rider.add(hatTop);
  // winter scarf: appears when the cold does (main toggles with the season)
  const scarf = new THREE.Mesh(new THREE.TorusGeometry(0.17, 0.06, 6, 12),
    new THREE.MeshLambertMaterial({ color: 0xa84a42 }));
  scarf.rotation.x = Math.PI / 2;
  scarf.position.y = 1.42;
  scarf.visible = false;
  rider.add(scarf);

  // ---- rain gear: waxed-canvas hood and cape, pulled on when it rains ----
  const hoodMat = new THREE.MeshLambertMaterial({ color: 0x5f4c36 });
  const hood = new THREE.Mesh(new THREE.SphereGeometry(0.31, 10, 8, 0, Math.PI * 2, 0, Math.PI * 0.62), hoodMat);
  hood.position.y = 1.44;
  hood.visible = false;
  rider.add(hood);
  const cape = new THREE.Mesh(new THREE.ConeGeometry(0.42, 0.62, 10, 1, true), hoodMat);
  cape.position.set(0, 0.85, -0.08);
  cape.visible = false;
  rider.add(cape);

  for (const side of [-1, 1]) {
    const arm = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.7, 0.2),
      new THREE.MeshLambertMaterial({ color: 0x7a2e2e }));
    arm.position.set(side * 0.42, 0.75, 0.1);
    arm.rotation.x = -0.5;
    rider.add(arm);
    jacketMats.push(arm.material);

    const legR = new THREE.Mesh(new THREE.BoxGeometry(0.2, 0.75, 0.24),
      new THREE.MeshLambertMaterial({ color: 0x3a3a44 }));
    legR.position.set(side * 0.42, 0.05, 0.15);
    rider.add(legR);
  }

  scene.add(group);
  return { group, neckPivot, tailPivot, manePivot, legs, rider, hood, cape, jacketMats, hat, hatTop, scarf, ears };
}

// ---------- Horse controller ----------
class HorseController {
  constructor(horse) {
    this.horse = horse;
    this.pos = new THREE.Vector3(0, 0, 320);       // start near the village gate
    this.heading = Math.PI;                         // facing -z (south into the world)
    this.speed = 0;
    this.maxWalk = 7;
    this.maxTrot = 14;
    this.maxGallop = 26;
    this.gallopPhase = 0;
    this.trotPhase = 0;
    this.walkPhase = 0;
    this.grazeTimer = 0;
    this.grazing = false;
    this.envRain = 0;
    this.rainWet = 0;
    this.shakeT = 0;
    this.wasWetStill = false;
    this.wetCol = new THREE.Color(0x3a1d1d);
    this.baseJacket = new THREE.Color(0x7a2e2e);
    this.vy = 0;
    this.onGround = true;
    this.ice = 1;   // 1 = dry ground; low values glide (winter river ice)
    this.justLanded = false;
    this.air = 0;
  }

  // a full leap: vertical airtime over logs and stiles (SPACE on horseback)
  tryJump() {
    if (this.onGround) {
      this.vy = 7.6;
      this.onGround = false;
      this.justLanded = false;
    }
  }

  // input: {forward, turn, gallop} ; dt in seconds
  update(dt, input, camera) {
    const h = this.horse;

    // ----- speed -----
    const maxS = input.gallop ? this.maxGallop : (input.forward > 0 ? this.maxTrot : this.maxWalk);
    // ice kills grip: weak push-off, weak steering, almost no friction — a glide
    const accel = (input.gallop ? 14 : 10) * (0.35 + 0.65 * this.ice);
    if (input.forward !== 0) {
      this.speed += input.forward * accel * dt;
    } else {
      // friction
      const f = 8 * dt * this.ice;
      if (Math.abs(this.speed) <= f) this.speed = 0;
      else this.speed -= Math.sign(this.speed) * f;
    }
    if (this.ice < 1 && this.speed > maxS) {
      // gliding on ice: overspeed bleeds off through friction instead of clamping
    } else {
      this.speed = Math.max(-this.maxWalk * 0.6, Math.min(maxS, this.speed));
      // wade resistance: the river pushes back — a walk through the shallows,
      // never a gallop across it (the splash that kicks up lives in main.js)
      // wade resistance only on unfrozen water: on the ice the glide is the point
      if (this.pos.y < WORLD.WATER_LEVEL + 0.25 && this.ice >= 1) this.speed = Math.min(this.speed, 5.2);
    }

    // ----- steering (only while moving) -----
    const steerRate = 1.9 * (0.35 + 0.65 * Math.min(1, Math.abs(this.speed) / this.maxTrot)) * (0.35 + 0.65 * this.ice);
    if (Math.abs(this.speed) > 0.3) {
      this.heading += input.turn * steerRate * dt * Math.sign(this.speed);
    }

    // ----- move + terrain clamp -----
    const nx = this.pos.x + Math.sin(this.heading) * this.speed * dt;
    const nz = this.pos.z + Math.cos(this.heading) * this.speed * dt;
    const lim = WORLD.HALF - 8;
    this.pos.x = Math.max(-lim, Math.min(lim, nx));
    this.pos.z = Math.max(-lim, Math.min(lim, nz));
    // ----- move + terrain clamp; air height persists between frames -----
    const gy = terrainHeight(this.pos.x, this.pos.z);
    if (this.onGround) {
      this.pos.y = gy;
    } else {
      this.vy -= 22 * dt;
      this.air += this.vy * dt;
      if (this.air <= 0) {
        this.air = 0; this.vy = 0; this.onGround = true; this.justLanded = true;
      }
      this.pos.y = gy + this.air;
    }

    h.group.position.copy(this.pos);
    // smooth heading rotation
    h.group.rotation.y = this.heading;

    // ----- leg animation -----
    const absS = Math.abs(this.speed);
    if (!this.onGround) {
      // tucked legs and a stretched neck read as flight
      for (const leg of h.legs) {
        leg.pivot.rotation.x = leg.front ? 0.55 : -0.45;
        leg.lowerPivot.rotation.x = 0.8;
      }
      h.neckPivot.rotation.x += (-0.25 - h.neckPivot.rotation.x) * Math.min(1, dt * 6);
      h.tailPivot.rotation.x += (-0.6 - h.tailPivot.rotation.x) * Math.min(1, dt * 6);
    } else if (absS > 0.5) {
      this.grazing = false;
      const freq = absS < 8 ? 6 : (absS < 16 ? 9 : 13);
      const phaseKey = absS < 8 ? 'walkPhase' : (absS < 16 ? 'trotPhase' : 'gallopPhase');
      this[phaseKey] += dt * freq;
      const amp = absS < 8 ? 0.5 : (absS < 16 ? 0.7 : 0.95);

      h.legs.forEach((leg, i) => {
        // diagonal gait: front-left with back-right, etc.
        const offset = (i === 0 || i === 3) ? 0 : Math.PI;
        const swing = Math.sin(this[phaseKey] + offset) * amp;
        leg.pivot.rotation.x = swing;
        leg.lowerPivot.rotation.x = Math.max(0, -swing) * 0.9 + 0.1;
      });

      // body bob
      const bob = absS < 8 ? 0.05 : (absS < 16 ? 0.12 : 0.2);
      h.group.position.y += Math.abs(Math.sin(this[phaseKey])) * bob;
      h.neckPivot.rotation.x = Math.sin(this[phaseKey] * 0.5) * 0.06 - (absS > 18 ? 0.12 : 0);
    } else {
      // idle: settle legs, maybe graze — or hold a photo pose
      h.legs.forEach(leg => {
        leg.pivot.rotation.x *= 0.9;
        leg.lowerPivot.rotation.x *= 0.9;
      });
      const pose = this.pose || null;
      this.grazeTimer += dt;
      if (pose === 'graze') {
        this.grazing = true;
        h.neckPivot.rotation.x += ((1.1) - h.neckPivot.rotation.x) * Math.min(1, dt * 2);
        h.neckPivot.rotation.y *= 0.9;
      } else if (pose === 'proud') {
        this.grazing = false;
        h.neckPivot.rotation.x += (-0.38 - h.neckPivot.rotation.x) * Math.min(1, dt * 2.5);
        h.neckPivot.rotation.y *= 0.9;
      } else if (pose === 'turn') {
        // the head follows the lens: yaw the neck toward the camera
        this.grazing = false;
        let want = Math.atan2(camera.position.x - this.pos.x, camera.position.z - this.pos.z) - this.heading;
        while (want > Math.PI) want -= Math.PI * 2;
        while (want < -Math.PI) want += Math.PI * 2;
        want = Math.max(-1.05, Math.min(1.05, want));
        h.neckPivot.rotation.x += (-0.06 - h.neckPivot.rotation.x) * Math.min(1, dt * 2.5);
        h.neckPivot.rotation.y += (want * 0.7 - h.neckPivot.rotation.y) * Math.min(1, dt * 3);
      } else {
        if (this.grazeTimer > 6 && !this.grazing && Math.random() < 0.005) {
          this.grazing = true;
          this.grazeTimer = 0;
        }
        if (this.grazing) {
          h.neckPivot.rotation.x += ((1.1) - h.neckPivot.rotation.x) * Math.min(1, dt * 2);
          if (this.grazeTimer > 4) { this.grazing = false; this.grazeTimer = 0; }
        } else {
          h.neckPivot.rotation.x *= 0.95;
        }
      }
    }

    // tail swish + wind lift at speed
    const windLift = Math.min(1, absS / this.maxGallop);
    h.tailPivot.rotation.z = Math.sin(performance.now() * 0.002) * 0.15;
    h.tailPivot.rotation.x = (absS > 16 ? -0.3 : 0) - windLift * 0.5;   // streams back when fast

    // mane ripples in the wind, lifting with speed
    if (h.manePivot) {
      const t = performance.now() * 0.001;
      h.manePivot.rotation.x = -windLift * 0.6 + Math.sin(t * 6) * 0.08 * (0.3 + windLift);
      h.manePivot.rotation.z = Math.sin(t * 4.5) * 0.1 * (0.2 + windLift);
    }

    // ears flick now and then — a horse that never moves them reads as a toy
    if (h.ears && h.ears.length === 2) {
      h.earT = (h.earT || 0) - dt;
      if (h.earT <= 0 && Math.random() < dt * 0.3) { h.earT = 0.45; h.earPh = Math.random() * 6.28; }
      if (h.earT > 0) {
        const w = Math.sin(h.earT * 42 + h.earPh) * 0.3 * (h.earT / 0.45);
        h.ears[0].rotation.z = w;
        h.ears[1].rotation.z = -w * 0.8;
      } else if (h.ears[0].rotation.z !== 0 || h.ears[1].rotation.z !== 0) {
        h.ears[0].rotation.z = 0;
        h.ears[1].rotation.z = 0;
      }
    }

    // rider leans slightly into turns / speed
    h.rider.rotation.z = -input.turn * 0.12 * Math.min(1, absS / this.maxTrot);
    h.rider.rotation.x = input.gallop && input.forward > 0 ? 0.15 : 0;

    // ----- rain: hood and cape on, jacket darkens, shake off when still -----
    this.rainWet += ((this.envRain || 0) - this.rainWet) * Math.min(1, dt * 0.6);
    const wetOn = this.rainWet > 0.3;
    if (h.hood) {
      h.hood.visible = wetOn;
      h.cape.visible = wetOn;
      h.hat.visible = !wetOn;
      h.hatTop.visible = !wetOn;
      for (const jm of h.jacketMats) jm.color.copy(this.baseJacket).lerp(this.wetCol, this.rainWet * 0.55);
    }
    if (this.rainWet > 0.5 && absS < 0.4) {
      if (!this.wasWetStill) { this.wasWetStill = true; this.shakeT = 0.9; }
    } else if (absS > 1) {
      this.wasWetStill = false;
    }
    if (this.shakeT > 0) {
      this.shakeT -= dt;
      const s = Math.max(0, this.shakeT / 0.9);
      h.group.rotation.z = Math.sin(this.shakeT * 55) * 0.05 * s;
      if (this.shakeT <= 0) h.group.rotation.z = 0;
    }
  }

  distanceTo(x, z) {
    return Math.hypot(this.pos.x - x, this.pos.z - z);
  }
}// ============================================================
//  Wild horses of the south meadow — a herd that grazes,
//  wanders, and bolts when something gallops at them.
// ============================================================
class WildHorse {
  constructor(scene, x, z, coat, maneC, scale) {
    this.homeX = x; this.homeZ = z;
    this.pos = new THREE.Vector3(x, terrainHeight(x, z), z);
    this.heading = Math.random() * Math.PI * 2;
    this.speed = 0;
    this.state = 'graze';
    this.timer = 2 + Math.random() * 6;
    this.phase = Math.random() * 10;
    this.wx = x; this.wz = z;

    const g = new THREE.Group();
    const coatMat = new THREE.MeshLambertMaterial({ color: coat });
    const darkMat = new THREE.MeshLambertMaterial({ color: 0x2a1a10 });
    const maneMat = new THREE.MeshLambertMaterial({ color: maneC });
    const body = new THREE.Mesh(new THREE.BoxGeometry(1.2, 1.3, 2.2), coatMat);
    body.position.y = 1.45; g.add(body);
    const chest = new THREE.Mesh(new THREE.SphereGeometry(0.62, 8, 6), coatMat);
    chest.position.set(0, 1.5, 1.05); g.add(chest);
    const rump = new THREE.Mesh(new THREE.SphereGeometry(0.64, 8, 6), coatMat);
    rump.position.set(0, 1.5, -1.0); g.add(rump);
    const neckPivot = new THREE.Group(); neckPivot.position.set(0, 1.85, 1.05); g.add(neckPivot);
    const neck = new THREE.Mesh(new THREE.BoxGeometry(0.5, 1.2, 0.55), coatMat);
    neck.position.set(0, 0.45, 0.22); neck.rotation.x = 0.5; neckPivot.add(neck);
    const head = new THREE.Mesh(new THREE.BoxGeometry(0.4, 0.44, 0.9), coatMat);
    head.position.set(0, 1.0, 0.7); head.rotation.x = 0.35; neckPivot.add(head);
    const muzzle = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.28, 0.3), darkMat);
    muzzle.position.set(0, 0.88, 1.12); neckPivot.add(muzzle);
    for (const s of [-1, 1]) {
      const ear = new THREE.Mesh(new THREE.ConeGeometry(0.07, 0.24, 4), maneMat);
      ear.position.set(s * 0.14, 1.3, 0.5); neckPivot.add(ear);
    }
    const mane = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.9, 0.6), maneMat);
    mane.position.set(0, 0.6, 0.05); neckPivot.add(mane);
    const tailPivot = new THREE.Group(); tailPivot.position.set(0, 1.7, -1.55); g.add(tailPivot);
    const tail = new THREE.Mesh(new THREE.BoxGeometry(0.22, 1.2, 0.24), maneMat);
    tail.position.set(0, -0.5, -0.12); tail.rotation.x = 0.3; tailPivot.add(tail);
    const legs = [];
    const defs = [[-0.42, 0.8, 0], [0.42, 0.8, Math.PI], [-0.42, -0.85, Math.PI], [0.42, -0.85, 0]];
    for (const [lx, lz, off] of defs) {
      const pivot = new THREE.Group(); pivot.position.set(lx, 1.3, lz); g.add(pivot);
      const up = new THREE.Mesh(new THREE.BoxGeometry(0.26, 0.7, 0.3), coatMat);
      up.position.y = -0.35; pivot.add(up);
      const lo = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.55, 0.2), darkMat);
      lo.position.y = -0.95; pivot.add(lo);
      const hoof = new THREE.Mesh(new THREE.BoxGeometry(0.2, 0.14, 0.22), maneMat);
      hoof.position.y = -1.25; pivot.add(hoof);
      legs.push({ pivot, off });
    }
    g.scale.setScalar(scale || 1);
    scene.add(g);
    this.group = g; this.neckPivot = neckPivot; this.tailPivot = tailPivot; this.legs = legs;
  }

  turnToward(want, dt, rate) {
    let dh = want - this.heading;
    while (dh > Math.PI) dh -= Math.PI * 2;
    while (dh < -Math.PI) dh += Math.PI * 2;
    this.heading += dh * Math.min(1, dt * rate);
  }

  pickWander() {
    const a = Math.random() * Math.PI * 2, r = 4 + Math.random() * 14;
    this.wx = this.homeX + Math.cos(a) * r;
    this.wz = this.homeZ + Math.sin(a) * r;
  }

  update(dt, riderPos, riderSpeed, audio, now) {
    const dx = riderPos.x - this.pos.x, dz = riderPos.z - this.pos.z;
    const d = Math.hypot(dx, dz) || 0.001;
    this.timer -= dt;

    if (this.state !== 'flee' && d < 26 && riderSpeed > 10) {
      this.state = 'flee';
      this.timer = 4 + Math.random() * 3;
      if (audio && d < 90) audio.whinny();
    }

    let targetSpeed = 0, neckT = 0.15;
    if (this.state === 'graze') {
      targetSpeed = 0; neckT = 0.9;
      if (this.timer <= 0) { this.state = 'wander'; this.timer = 6 + Math.random() * 8; this.pickWander(); }
    } else if (this.state === 'wander') {
      targetSpeed = 2.1; neckT = 0.15;
      this.turnToward(Math.atan2(this.wx - this.pos.x, this.wz - this.pos.z), dt, 2.5);
      if (this.timer <= 0 || Math.hypot(this.wx - this.pos.x, this.wz - this.pos.z) < 2) {
        this.state = 'graze'; this.timer = 4 + Math.random() * 7;
      }
    } else {
      // flee: straight away from the threat, then wander back home
      targetSpeed = 21; neckT = -0.1;
      this.turnToward(Math.atan2(-dx, -dz), dt, 4);
      if (this.timer <= 0) {
        this.state = 'wander'; this.timer = 8 + Math.random() * 6;
        this.wx = this.homeX + (Math.random() - 0.5) * 10;
        this.wz = this.homeZ + (Math.random() - 0.5) * 10;
      }
    }

    this.speed += (targetSpeed - this.speed) * Math.min(1, dt * (this.state === 'flee' ? 2.2 : 1.4));
    this.pos.x += Math.sin(this.heading) * this.speed * dt;
    this.pos.z += Math.cos(this.heading) * this.speed * dt;
    const rc = riverCenterX(this.pos.z);
    if (this.pos.x < rc + 6) this.pos.x = rc + 6;      // they will not drink in the river
    const lim = WORLD.HALF - 10;
    this.pos.x = Math.max(-lim, Math.min(lim, this.pos.x));
    this.pos.z = Math.max(-lim, Math.min(lim, this.pos.z));
    this.pos.y = terrainHeight(this.pos.x, this.pos.z);

    const absS = this.speed;
    if (absS > 0.3) {
      this.phase += dt * (3.5 + absS * 0.55);
      const amp = Math.min(0.75, 0.22 + absS * 0.028);
      for (const leg of this.legs) leg.pivot.rotation.x = Math.sin(this.phase + leg.off) * amp;
    } else {
      for (const leg of this.legs) leg.pivot.rotation.x *= 0.88;
    }
    const grazeBob = this.state === 'graze' ? Math.sin(now * 0.7 + this.phase) * 0.06 : 0;
    this.neckPivot.rotation.x += (neckT + grazeBob - this.neckPivot.rotation.x) * Math.min(1, dt * 3);
    this.tailPivot.rotation.z = Math.sin(now * 2.1 + this.phase) * 0.14;
    this.tailPivot.rotation.x = (this.state === 'flee' ? -0.55 : 0.1) - Math.min(0.4, absS * 0.02);
    this.group.position.copy(this.pos);
    this.group.rotation.y = this.heading;
  }
}

class WildHerd {
  constructor(scene, cx, cz) {
    const coats = [0x6b4226, 0x2e2620, 0xb8a88a, 0x8a5a3a, 0x4a3a30, 0xd8d0c0];
    const manes = [0x241610, 0x16120c, 0x8a7a5a, 0x3a2a1a, 0x241610, 0xa89880];
    this.horses = [];
    for (let i = 0; i < 6; i++) {
      const a = (i / 6) * Math.PI * 2 + 0.4;
      const r = 5 + (i % 3) * 5;
      this.horses.push(new WildHorse(scene, cx + Math.cos(a) * r, cz + Math.sin(a) * r, coats[i], manes[i], 1));
    }
    this.foal = new WildHorse(scene, cx + 2, cz + 3, 0x9a6a42, 0x3a2a1a, 0.6);
    this.mom = this.horses[0];
    this.list = this.horses.concat([this.foal]);
    this.calm = 0;
    this.seen = false;
  }

  update(dt, riderPos, riderSpeed, audio, now) {
    for (const h of this.horses) h.update(dt, riderPos, riderSpeed, audio, now);

    // the foal never strays far from its mother
    const f = this.foal, m = this.mom;
    const fdx = m.pos.x + 2.5 - f.pos.x, fdz = m.pos.z - 2.5 - f.pos.z;
    const fd = Math.hypot(fdx, fdz);
    if (fd > 3) {
      f.turnToward(Math.atan2(fdx, fdz), dt, 3);
      const cap = m.state === 'flee' ? 19 : (fd > 10 ? 9 : 4.5);
      f.speed = Math.min(cap, f.speed + dt * 8);
      f.pos.x += Math.sin(f.heading) * f.speed * dt;
      f.pos.z += Math.cos(f.heading) * f.speed * dt;
      f.pos.y = terrainHeight(f.pos.x, f.pos.z);
      f.phase += dt * (4 + f.speed * 0.6);
      for (const leg of f.legs) leg.pivot.rotation.x = Math.sin(f.phase + leg.off) * 0.3;
    } else {
      f.speed *= 0.9;
      for (const leg of f.legs) leg.pivot.rotation.x *= 0.88;
    }
    f.group.position.copy(f.pos);
    f.group.rotation.y = f.heading;

    // a quiet moment among them (walking, not galloping) earns their trust
    let near = 0;
    for (const h of this.list) {
      if (Math.hypot(h.pos.x - riderPos.x, h.pos.z - riderPos.z) < 16) near++;
    }
    if (near >= 2 && riderSpeed < 8) this.calm += dt;
    else this.calm = Math.max(0, this.calm - dt * 2);
    if (this.calm > 8) this.seen = true;
  }
}