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

  for (const side of [-1, 1]) {
    const ear = new THREE.Mesh(new THREE.ConeGeometry(0.09, 0.3, 5), darkMat);
    ear.position.set(side * 0.18, 1.62, 0.62);
    neckPivot.add(ear);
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
  return { group, neckPivot, tailPivot, manePivot, legs, rider, hood, cape, jacketMats, hat, hatTop };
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
  }

  // input: {forward, turn, gallop} ; dt in seconds
  update(dt, input, camera) {
    const h = this.horse;

    // ----- speed -----
    const maxS = input.gallop ? this.maxGallop : (input.forward > 0 ? this.maxTrot : this.maxWalk);
    const accel = input.gallop ? 14 : 10;
    if (input.forward !== 0) {
      this.speed += input.forward * accel * dt;
    } else {
      // friction
      const f = 8 * dt;
      if (Math.abs(this.speed) <= f) this.speed = 0;
      else this.speed -= Math.sign(this.speed) * f;
    }
    this.speed = Math.max(-this.maxWalk * 0.6, Math.min(maxS, this.speed));

    // ----- steering (only while moving) -----
    const steerRate = 1.9 * (0.35 + 0.65 * Math.min(1, Math.abs(this.speed) / this.maxTrot));
    if (Math.abs(this.speed) > 0.3) {
      this.heading += input.turn * steerRate * dt * Math.sign(this.speed);
    }

    // ----- move + terrain clamp -----
    const nx = this.pos.x + Math.sin(this.heading) * this.speed * dt;
    const nz = this.pos.z + Math.cos(this.heading) * this.speed * dt;
    const lim = WORLD.HALF - 8;
    this.pos.x = Math.max(-lim, Math.min(lim, nx));
    this.pos.z = Math.max(-lim, Math.min(lim, nz));
    this.pos.y = terrainHeight(this.pos.x, this.pos.z);

    h.group.position.copy(this.pos);
    // smooth heading rotation
    h.group.rotation.y = this.heading;

    // ----- leg animation -----
    const absS = Math.abs(this.speed);
    if (absS > 0.5) {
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
      // idle: settle legs, maybe graze
      h.legs.forEach(leg => {
        leg.pivot.rotation.x *= 0.9;
        leg.lowerPivot.rotation.x *= 0.9;
      });
      this.grazeTimer += dt;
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
}