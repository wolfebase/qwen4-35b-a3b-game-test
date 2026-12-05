// ============================================================
//  The wolf — companion mount. You become the beast (V key).
//  Faster off-road than Bramble, tighter turns, and a pounce.
// ============================================================

function buildWolf(scene) {
  const group = new THREE.Group();

  const furMat   = new THREE.MeshLambertMaterial({ color: 0x5a5f66 }); // grey coat
  const darkMat  = new THREE.MeshLambertMaterial({ color: 0x33373d }); // legs / muzzle / ear backs
  const paleMat  = new THREE.MeshLambertMaterial({ color: 0xb8bcc2 }); // chest / tail tip
  const eyeMat   = new THREE.MeshBasicMaterial({ color: 0xffb340 });   // amber eyes (glow at night)

  // ---- body: leaner and lower than the horse ----
  const body = new THREE.Mesh(new THREE.BoxGeometry(1.0, 1.0, 2.2), furMat);
  body.position.set(0, 1.05, 0);
  group.add(body);

  const chest = new THREE.Mesh(new THREE.SphereGeometry(0.55, 9, 7), furMat);
  chest.position.set(0, 1.05, 1.0);
  group.add(chest);

  const rump = new THREE.Mesh(new THREE.SphereGeometry(0.52, 9, 7), furMat);
  rump.position.set(0, 1.1, -1.0);
  group.add(rump);

  // ---- neck + head on a pivot (sniff / pounce lunge) ----
  const neckPivot = new THREE.Group();
  neckPivot.position.set(0, 1.45, 1.15);
  group.add(neckPivot);

  const neck = new THREE.Mesh(new THREE.BoxGeometry(0.5, 0.9, 0.55), furMat);
  neck.position.set(0, 0.3, 0.2);
  neck.rotation.x = 0.55;
  neckPivot.add(neck);

  const head = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.42, 0.8), furMat);
  head.position.set(0, 0.75, 0.62);
  head.rotation.x = 0.2;
  neckPivot.add(head);

  const muzzle = new THREE.Mesh(new THREE.BoxGeometry(0.26, 0.24, 0.42), darkMat);
  muzzle.position.set(0, 0.62, 1.1);
  neckPivot.add(muzzle);

  const nose = new THREE.Mesh(new THREE.SphereGeometry(0.07, 6, 5),
    new THREE.MeshLambertMaterial({ color: 0x14161a }));
  nose.position.set(0, 0.64, 1.32);
  neckPivot.add(nose);

  const eyes = [];
  for (const side of [-1, 1]) {
    const ear = new THREE.Mesh(new THREE.ConeGeometry(0.13, 0.42, 4), darkMat);
    ear.position.set(side * 0.16, 1.05, 0.42);
    ear.rotation.z = side * -0.2;
    neckPivot.add(ear);

    const eye = new THREE.Mesh(new THREE.SphereGeometry(0.055, 6, 6), eyeMat.clone());
    eye.position.set(side * 0.19, 0.82, 0.88);
    neckPivot.add(eye);
    eyes.push(eye);
  }

  // ---- bushy tail on a pivot ----
  const tailPivot = new THREE.Group();
  tailPivot.position.set(0, 1.3, -1.45);
  group.add(tailPivot);
  const tail = new THREE.Mesh(new THREE.BoxGeometry(0.26, 0.9, 0.28), furMat);
  tail.position.set(0, -0.15, -0.3);
  tail.rotation.x = 1.1;   // held out behind, wolf-style (not tucked)
  tailPivot.add(tail);
  const tailTip = new THREE.Mesh(new THREE.SphereGeometry(0.16, 7, 6), paleMat);
  tailTip.position.set(0, -0.42, -0.72);
  tailPivot.add(tailTip);

  // ---- legs: digitigrade-ish — upper leg angled, lower leg straight ----
  const legs = [];
  const legDefs = [
    { x: -0.36, z: 0.85, front: true },
    { x: 0.36, z: 0.85, front: true },
    { x: -0.36, z: -0.9, front: false },
    { x: 0.36, z: -0.9, front: false }
  ];
  for (const d of legDefs) {
    const pivot = new THREE.Group();
    pivot.position.set(d.x, 1.0, d.z);
    group.add(pivot);

    const upper = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.6, 0.3), furMat);
    upper.position.y = -0.3;
    pivot.add(upper);

    const lowerPivot = new THREE.Group();
    lowerPivot.position.y = -0.58;
    pivot.add(lowerPivot);

    const lower = new THREE.Mesh(new THREE.BoxGeometry(0.17, 0.5, 0.19), darkMat);
    lower.position.y = -0.25;
    lowerPivot.add(lower);

    const paw = new THREE.Mesh(new THREE.BoxGeometry(0.2, 0.12, 0.3), darkMat);
    paw.position.set(0, -0.52, 0.05);
    lowerPivot.add(paw);

    legs.push({ pivot, lowerPivot, front: d.front });
  }

  group.visible = false;   // main.js shows it only in wolf mode
  scene.add(group);
  return { group, neckPivot, tailPivot, legs, eyes };
}

// ---------- Wolf controller ----------
// Same input contract as HorseController: {forward, turn, gallop}.
// The wolf is quicker off the line and corners tighter than Bramble,
// but its top speed sits between trot and gallop — plus a pounce.
class WolfController {
  constructor(wolf) {
    this.wolf = wolf;
    this.pos = new THREE.Vector3(0, 0, 320);
    this.heading = Math.PI;
    this.speed = 0;
    this.maxTrot = 12;
    this.maxRun = 22;          // "gallop" for a wolf
    this.gallopPhase = 0;
    this.trotPhase = 0;
    this.walkPhase = 0;
    this.pounceT = 0;          // >0 while mid-pounce
    this.pounceCd = 0;         // cooldown countdown
    this.howlT = 0;            // >0 while howling (animation)
  }

  distanceTo(x, z) {
    return Math.hypot(this.pos.x - x, this.pos.z - z);
  }

  tryPounce() {
    if (this.pounceCd <= 0 && this.pounceT <= 0) {
      this.pounceT = 0.55;
      this.pounceCd = 6;
      return true;
    }
    return false;
  }

  howl() {
    if (this.howlT <= 0) { this.howlT = 2.2; return true; }
    return false;
  }

  // input: {forward, turn, gallop} ; dt in seconds
  update(dt, input, camera) {
    const w = this.wolf;

    if (this.pounceCd > 0) this.pounceCd -= dt;
    if (this.howlT > 0) this.howlT -= dt;

    // ----- speed -----
    // pounce: big burst forward regardless of input
    let maxS = input.gallop ? this.maxRun : (input.forward > 0 ? this.maxTrot : 8);
    if (this.pounceT > 0) {
      this.pounceT -= dt;
      const pf = Math.max(0, this.pounceT / 0.55);
      maxS = this.maxRun * (1 + pf * 0.6);   // overshoot cap during the lunge
    }
    const accel = (this.pounceT > 0) ? 30 : (input.gallop ? 16 : 12);
    if (input.forward !== 0 || this.pounceT > 0) {
      this.speed += (input.forward !== 0 ? input.forward : 1) * accel * dt;
    } else {
      const f = 9 * dt;
      if (Math.abs(this.speed) <= f) this.speed = 0;
      else this.speed -= Math.sign(this.speed) * f;
    }
    this.speed = Math.max(-5, Math.min(maxS, this.speed));

    // ----- steering: wolves corner on a dime -----
    const steerRate = 2.6 * (0.4 + 0.6 * Math.min(1, Math.abs(this.speed) / this.maxTrot));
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

    w.group.position.copy(this.pos);
    w.group.rotation.y = this.heading;

    // ----- leg animation: a lope, not a trot -----
    const absS = Math.abs(this.speed);
    if (absS > 0.5) {
      const freq = absS < 7 ? 7 : (absS < 14 ? 10 : 14);
      const phaseKey = absS < 7 ? 'walkPhase' : (absS < 14 ? 'trotPhase' : 'gallopPhase');
      this[phaseKey] += dt * freq;
      const amp = absS < 7 ? 0.55 : (absS < 14 ? 0.8 : 1.05);

      w.legs.forEach((leg, i) => {
        // wolves pace-ish: both sides of the same pair together at speed
        const offset = leg.front ? 0 : Math.PI;
        const swing = Math.sin(this[phaseKey] + offset) * amp;
        leg.pivot.rotation.x = swing;
        leg.lowerPivot.rotation.x = Math.max(0, -swing) * 0.8 + 0.15;
      });

      // body bob — lower and longer than the horse's
      const bob = absS < 7 ? 0.06 : (absS < 14 ? 0.13 : 0.22);
      w.group.position.y += Math.abs(Math.sin(this[phaseKey])) * bob;

      // neck stretches low when running fast (predator sprint posture)
      const stretch = absS > 15 ? -0.35 : 0;
      w.neckPivot.rotation.x += ((stretch + Math.sin(this[phaseKey] * 0.5) * 0.08) - w.neckPivot.rotation.x) * Math.min(1, dt * 6);
    } else {
      w.legs.forEach(leg => {
        leg.pivot.rotation.x *= 0.9;
        leg.lowerPivot.rotation.x *= 0.9;
      });
      // idle: alert head up, slow scan
      const scan = Math.sin(performance.now() * 0.0008) * 0.15;
      w.neckPivot.rotation.x *= 0.92;
      w.neckPivot.rotation.y += (scan - w.neckPivot.rotation.y) * Math.min(1, dt * 2);
    }

    // pounce animation: crouch, then lunge the whole body low+forward
    if (this.pounceT > 0) {
      const pf = this.pounceT / 0.55;
      w.group.position.y -= Math.sin(pf * Math.PI) * 0.35;      // dip low mid-pounce
      w.neckPivot.rotation.x = -0.5 * Math.sin(pf * Math.PI);   // head down through the lunge
    }

    // howl animation: head tips skyward
    if (this.howlT > 0) {
      const hf = Math.min(1, this.howlT / 2.2);
      w.neckPivot.rotation.x = -0.7 * Math.sin(hf * Math.PI);
    }

    // tail: swishes when idle, streams straight back at speed
    const windLift = Math.min(1, absS / this.maxRun);
    w.tailPivot.rotation.z = Math.sin(performance.now() * 0.0025) * (absS < 2 ? 0.3 : 0.08);
    w.tailPivot.rotation.x = -windLift * 0.4;

    // eyes glow brighter at night — main.js can modulate via wolf.eyes
  }
}