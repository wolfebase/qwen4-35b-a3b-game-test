// ============================================================
//  FX: particles, weather, day/night, audio, birds, fireflies
// ============================================================

// ---------- Particle system (single pooled Points cloud) ----------
class Particles {
  constructor(scene, max = 600) {
    this.max = max;
    this.positions = new Float32Array(max * 3);
    this.colors = new Float32Array(max * 3);
    this.velocities = new Float32Array(max * 3);
    this.life = new Float32Array(max);      // remaining seconds
    this.maxLife = new Float32Array(max);
    this.gravity = new Float32Array(max);
    this.cursor = 0;

    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(this.positions, 3));
    geo.setAttribute('color', new THREE.BufferAttribute(this.colors, 3));
    const mat = new THREE.PointsMaterial({
      size: 0.35, vertexColors: true, transparent: true, opacity: 0.9,
      depthWrite: false, blending: THREE.AdditiveBlending, alphaMap: makeShadowTexture()
    });
    this.points = new THREE.Points(geo, mat);
    this.points.frustumCulled = false;
    scene.add(this.points);
  }

  // spawn one particle
  emit(x, y, z, vx, vy, vz, color, life, gravity = 0) {
    const i = this.cursor;
    this.cursor = (this.cursor + 1) % this.max;
    this.positions[i * 3] = x; this.positions[i * 3 + 1] = y; this.positions[i * 3 + 2] = z;
    this.velocities[i * 3] = vx; this.velocities[i * 3 + 1] = vy; this.velocities[i * 3] = vz;
    this.colors[i * 3] = color.r; this.colors[i * 3 + 1] = color.g; this.colors[i * 3 + 2] = color.b;
    this.life[i] = life; this.maxLife[i] = life; this.gravity[i] = gravity;
  }

  burst(pos, color, count, speed, life, gravity = 0) {
    for (let k = 0; k < count; k++) {
      const a = Math.random() * Math.PI * 2;
      const b = Math.random() * Math.PI - Math.PI / 2;
      const s = speed * (0.4 + Math.random() * 0.6);
      this.emit(pos.x, pos.y, pos.z,
        Math.cos(a) * Math.cos(b) * s, Math.sin(b) * s + speed * 0.3, Math.sin(a) * Math.cos(b) * s,
        color, life * (0.6 + Math.random() * 0.4), gravity);
    }
  }

  update(dt) {
    for (let i = 0; i < this.max; i++) {
      if (this.life[i] <= 0) { this.positions[i * 3 + 1] = -9999; continue; }
      this.life[i] -= dt;
      this.velocities[i * 3 + 1] -= this.gravity[i] * dt;
      this.positions[i * 3] += this.velocities[i * 3] * dt;
      this.positions[i * 3 + 1] += this.velocities[i * 3 + 1] * dt;
      this.positions[i * 3 + 2] += this.velocities[i * 3 + 2] * dt;
      // fade by shrinking color toward black (additive blending)
      const f = Math.max(0, this.life[i] / this.maxLife[i]);
      this.colors[i * 3] *= (0.97 + 0.03 * f);
    }
    this.points.geometry.attributes.position.needsUpdate = true;
    this.points.geometry.attributes.color.needsUpdate = true;
  }
}

// ---------- Weather: rain & snow ----------
class Weather {
  constructor(scene, count = 1500) {
    this.scene = scene;
    this.count = count;
    this.type = 'none';           // none | rain | snow
    this.intensity = 0;           // 0..1 (lerped)
    this.targetIntensity = 0;

    const pos = new Float32Array(count * 3);
    this.speeds = new Float32Array(count);
    for (let i = 0; i < count; i++) {
      pos[i * 3] = (Math.random() - 0.5) * 120;
      pos[i * 3 + 1] = Math.random() * 60;
      pos[i * 3 + 2] = (Math.random() - 0.5) * 120;
      this.speeds[i] = 0.7 + Math.random() * 0.6;
    }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));

    // rain: falling streaks, not static dots. The round alphaMap at size 0.2 read
    // as fireflies at noon (logged open item); an elongated soft dash inside the
    // square point sprite gives every drop a fall direction.
    // soft round flakes: a bare PointsMaterial draws hard squares, and blizzard
    // flake sizes (0.55) make them obvious
    const rcv = document.createElement('canvas');
    rcv.width = rcv.height = 64;
    const rc = rcv.getContext('2d');
    rc.fillStyle = '#000';
    rc.fillRect(0, 0, 64, 64);
    // alphaMap reads the GREEN channel, so fade white->black opaquely, not by alpha
    rc.translate(32, 32);
    rc.scale(0.3, 1);
    const rg = rc.createRadialGradient(0, 0, 2, 0, 0, 30);
    rg.addColorStop(0, 'rgb(255,255,255)');
    rg.addColorStop(0.5, 'rgb(140,140,140)');
    rg.addColorStop(1, 'rgb(0,0,0)');
    rc.fillStyle = rg;
    rc.beginPath();
    rc.arc(0, 0, 30, 0, 6.2832);
    rc.fill();
    const rainTex = new THREE.CanvasTexture(rcv);
    this.rainMat = new THREE.PointsMaterial({ color: 0x9ab8d8, size: 0.3, transparent: true, opacity: 0, depthWrite: false, alphaMap: rainTex });
    this.snowMat = new THREE.PointsMaterial({ color: 0xffffff, size: 0.3, transparent: true, opacity: 0, depthWrite: false, alphaMap: makeShadowTexture() });
    this.points = new THREE.Points(geo, this.rainMat);
    this.points.frustumCulled = false;
    scene.add(this.points);
    this.geo = geo;

    // blizzard streaks: thin fast puffs ripping sideways, only visible while
    // the gust flag is up — the difference between snowfall and a whiteout
    const scv = document.createElement('canvas');
    scv.width = scv.height = 64;
    const sc2 = scv.getContext('2d');
    const sg = sc2.createRadialGradient(32, 32, 2, 32, 32, 30);
    sg.addColorStop(0, 'rgba(255,255,255,0.9)');
    sg.addColorStop(0.6, 'rgba(255,255,255,0.35)');
    sg.addColorStop(1, 'rgba(255,255,255,0)');
    sc2.fillStyle = sg; sc2.fillRect(0, 0, 64, 64);
    const streakTex = new THREE.CanvasTexture(scv);
    this.streaks = [];
    for (let i = 0; i < 28; i++) {
      const mat = new THREE.SpriteMaterial({ map: streakTex, transparent: true, opacity: 0, depthWrite: false, color: 0xeef4f6 });
      const s = new THREE.Sprite(mat);
      s.scale.set(6 + Math.random() * 5, 0.5, 1);
      scene.add(s);
      this.streaks.push({ s, mat, sp: Math.random(), ph: Math.random() * 6.28, y: 1 + Math.random() * 22, init: false });
    }
    this.gust = 0;
    this.streakT = 0;
  }

  setType(type) {
    if (this.type === type) return;
    this.type = type;
    this.targetIntensity = type === 'none' ? 0 : 1;
    this.points.material = type === 'snow' ? this.snowMat : this.rainMat;
  }

  update(dt, center, gust = 0) {
    // ease intensity
    this.intensity += (this.targetIntensity - this.intensity) * Math.min(1, dt * 0.5);

    // blizzard streaks ride the gust flag; snowfall alone leaves them dark
    this.gust += (gust - this.gust) * Math.min(1, dt * 0.5);
    this.streakT += dt;
    const gustVis = this.gust * (this.type === 'snow' ? 1 : 0);
    for (const p of this.streaks) {
      if (!p.init) {
        p.s.position.set(center.x + (Math.random() - 0.5) * 120, center.y + p.y, center.z + (Math.random() - 0.5) * 120);
        p.init = true;
      }
      p.s.position.x += (14 + p.sp * 12) * dt * (0.25 + gustVis * 1.4);
      p.s.position.y = center.y + p.y + Math.sin(this.streakT * 0.8 + p.ph) * 1.5;
      if (p.s.position.x > center.x + 60) p.s.position.x = center.x - 60;
      if (Math.abs(p.s.position.z - center.z) > 70) p.s.position.z = center.z + (Math.random() - 0.5) * 120;
      p.mat.opacity = gustVis * (0.14 + p.sp * 0.12);
    }
    this.snowMat.size = 0.3 + this.gust * 0.25;

    const vis = this.type === 'none' ? 0 : this.intensity;
    this.rainMat.opacity = this.type === 'rain' ? vis * 0.7 : 0;
    this.snowMat.opacity = this.type === 'snow' ? vis * 0.9 : 0;
    if (vis <= 0.01) { this.points.visible = false; return; }
    this.points.visible = true;

    const pos = this.geo.attributes.position.array;
    const fall = this.type === 'snow' ? 6 + this.gust * 7 : 42;
    const drift = this.type === 'snow' ? 1.2 : 0.5;
    const t = performance.now() * 0.001;

    for (let i = 0; i < this.count; i++) {
      pos[i * 3 + 1] -= fall * this.speeds[i] * dt;
      if (this.type === 'snow') {
        pos[i * 3] += (Math.sin(t * 1.3 + i) * drift + this.gust * 16) * dt;
        pos[i * 3 + 2] += Math.cos(t * 1.1 + i * 0.7) * drift * dt;
      }
      // recycle around the camera center
      const dx = pos[i * 3] - center.x, dz = pos[i * 3 + 2] - center.z;
      if (pos[i * 3 + 1] < center.y - 5 || Math.abs(dx) > 60 || Math.abs(dz) > 60) {
        pos[i * 3] = center.x + (Math.random() - 0.5) * 120;
        pos[i * 3 + 1] = center.y + 25 + Math.random() * 30;
        pos[i * 3 + 2] = center.z + (Math.random() - 0.5) * 120;
      }
    }
    this.geo.attributes.position.needsUpdate = true;
  }
}

// ---------- Day/night cycle ----------
const TW_HEMI = new THREE.Color(0xc98a7a);   // twilight rose for the hemisphere light

const C_BLOOD = new THREE.Color(0xb04030);        // blood-moon face at peak
const C_BLOOD_HALO = new THREE.Color(0xd4704c);   // its ember halo
class DayNight {
  constructor(scene, skyMesh, sun, hemi, fog) {
    this.scene = scene;
    this.sky = skyMesh;
    this.sun = sun;
    this.hemi = hemi;
    this.fog = fog;
    this.time = 0.32;               // 0..1, 0=midnight, 0.25=sunrise, 0.5=noon, 0.75=sunset
    this.sunY = 0;                  // sun elevation, refreshed each update
    this.speed = 1 / 480;           // full day in 8 minutes
    this.auto = true;

    // key colors
    this.daySky = { top: new THREE.Color(0x3a6ea8), bot: new THREE.Color(0xe8ddc8) };
    this.nightSky = { top: new THREE.Color(0x0a1024), bot: new THREE.Color(0x1a2438) };
    this.duskSky = { top: new THREE.Color(0x4a3a6a), bot: new THREE.Color(0xe8935a) };
    this._c1 = new THREE.Color(); this._c2 = new THREE.Color();

    // star field on a rotating dome (wheels around the celestial pole at night)
    const starGeo = new THREE.BufferGeometry();
    const sp = new Float32Array(700 * 3);
    for (let i = 0; i < 700; i++) {
      const a = Math.random() * Math.PI * 2;
      const e = Math.acos(Math.random() * 0.95);
      const r = 1300;
      sp[i * 3] = Math.cos(a) * Math.sin(e) * r;
      sp[i * 3 + 1] = Math.cos(e) * r;
      sp[i * 3 + 2] = Math.sin(a) * Math.sin(e) * r;
    }
    starGeo.setAttribute('position', new THREE.BufferAttribute(sp, 3));
    this.starMat = new THREE.PointsMaterial({ color: 0xcfe0ff, size: 2.2, transparent: true, opacity: 0, fog: false, alphaMap: makeShadowTexture() });
    this.stars = new THREE.Points(starGeo, this.starMat);
    // tilt the dome so the pole sits above the northern horizon, then spin it
    this.starDome = new THREE.Group();
    this.starDome.add(this.stars);
    // time-lapse trails: two ghost copies of the star field lag behind the dome
    // while the sky is turned by hand (the stargaze wheel), so bright stars
    // draw short arcs the way a long exposure would see them
    this.trails = [0.055, 0.12].map((lag, i) => {
      const m = new THREE.PointsMaterial({
        color: 0xcfe0ff, size: 2.2 - i * 0.5, transparent: true, opacity: 0,
        fog: false, alphaMap: makeShadowTexture(), depthWrite: false
      });
      const p = new THREE.Points(starGeo, m);
      p.visible = false;
      this.starDome.add(p);
      return { mesh: p, mat: m, lag, dim: i === 0 ? 1 : 0.55 };
    });
    // ----- the Milky Way: a band of dust-stars along one great circle -----
    // A dense core band with a clumped "core" bulge plus a fainter halo, both on
    // the dome's equator so the dome's own tilt and spin carry them like the rest
    // of the sky. Two Points draw calls, invisible by day.
    const mwLayer = (n, sig, size, bright) => {
      const geo = new THREE.BufferGeometry();
      const p = new Float32Array(n * 3);
      for (let i = 0; i < n; i++) {
        const a = Math.random() * Math.PI * 2;
        // density bulges where the galactic core would be (a near 0)
        const core = Math.pow(Math.cos(a * 0.5), 6);
        const s = sig * (0.6 + core * 1.4);
        const off = (Math.random() + Math.random() + Math.random() - 1.5) * s * 2.2;
        const r = 1300;
        p[i * 3] = Math.cos(a) * r;
        p[i * 3 + 1] = off * r;
        p[i * 3 + 2] = Math.sin(a) * r;
      }
      geo.setAttribute('position', new THREE.BufferAttribute(p, 3));
      const mat = new THREE.PointsMaterial({
        color: bright ? 0xbcc8e8 : 0x9fb0d8, size, transparent: true, opacity: 0,
        fog: false, alphaMap: makeShadowTexture(), depthWrite: false,
        blending: THREE.AdditiveBlending
      });
      const pts = new THREE.Points(geo, mat);
      this.starDome.add(pts);
      return { pts, mat };
    };
    const mw = mwLayer(1600, 0.035, 4.4, true);
    const mwh = mwLayer(800, 0.14, 3.0, false);
    this.milkyWay = mw.pts;
    this.mwMat = mw.mat;
    this.mwHaloMat = mwh.mat;

    this.starDome.rotation.z = 0.6;
    this.spinRate = 0.01;   // ambient wheel; stargaze raises it into a timelapse

    // ----- The Running Horse: a constellation of bright stars and faint lines -----
    // eight stars in a galloping silhouette, riding the same wheeling dome as the field stars
    // Constellations over the valley: the Running Horse, the Hound at his heel,
    // and the Lantern on its pole — all fade up together after full dark.
    const SHAPES = [
      {
        a0: 0.7, p0: 0.72, size: 5.2,
        stars: [
          [5.2, 4.0], [3.9, 4.9], [1.6, 2.6], [-1.2, 1.8],
          [-3.8, 1.2], [-6.6, 2.7], [4.2, -1.2], [-4.9, -2.1]
        ],
        lines: [[0, 1], [1, 2], [2, 3], [3, 4], [4, 5], [2, 6], [4, 7]]
      },
      {
        a0: -0.35, p0: 0.62, size: 4.6,
        stars: [
          [5.8, 1.2], [4.9, 1.8], [4.0, 1.3], [2.4, 1.5], [0.8, 1.3],
          [-0.4, 2.1], [-1.3, 2.9], [3.0, -0.7], [0.6, -0.8]
        ],
        lines: [[0, 1], [1, 2], [2, 3], [3, 4], [4, 5], [5, 6], [2, 7], [4, 8]]
      },
      {
        a0: 1.55, p0: 0.95, size: 4.4,
        stars: [
          [0, 0], [0, 2.0], [-0.55, 2.4], [-0.55, 3.5], [0.55, 3.5], [0.55, 2.4], [0, 4.2]
        ],
        lines: [[0, 1], [1, 2], [2, 3], [3, 4], [4, 5], [5, 2], [1, 6]]
      }
    ];
    const conR = 1288;
    this.conGroups = [];
    for (const sh of SHAPES) {
      const cp = new Float32Array(sh.stars.length * 3);
      sh.stars.forEach((uv, i) => {
        const a = sh.a0 + uv[0] * Math.PI / 180;
        const p = sh.p0 - uv[1] * Math.PI / 180;
        cp[i * 3] = Math.cos(a) * Math.sin(p) * conR;
        cp[i * 3 + 1] = Math.cos(p) * conR;
        cp[i * 3 + 2] = Math.sin(a) * Math.sin(p) * conR;
      });
      const geo = new THREE.BufferGeometry();
      geo.setAttribute('position', new THREE.BufferAttribute(cp, 3));
      const starMat = new THREE.PointsMaterial({
        color: 0xeaf2ff, size: sh.size, transparent: true, opacity: 0,
        fog: false, depthWrite: false, alphaMap: makeShadowTexture()
      });
      const pts = new THREE.Points(geo, starMat);
      this.starDome.add(pts);
      const lp = new Float32Array(sh.lines.length * 6);
      sh.lines.forEach((seg, i) => {
        lp[i * 6] = cp[seg[0] * 3]; lp[i * 6 + 1] = cp[seg[0] * 3 + 1]; lp[i * 6 + 2] = cp[seg[0] * 3 + 2];
        lp[i * 6 + 3] = cp[seg[1] * 3]; lp[i * 6 + 4] = cp[seg[1] * 3 + 1]; lp[i * 6 + 5] = cp[seg[1] * 3 + 2];
      });
      const lgeo = new THREE.BufferGeometry();
      lgeo.setAttribute('position', new THREE.BufferAttribute(lp, 3));
      const lineMat = new THREE.LineBasicMaterial({
        color: 0xaebcd8, transparent: true, opacity: 0, fog: false, depthWrite: false
      });
      const lines = new THREE.LineSegments(lgeo, lineMat);
      this.starDome.add(lines);
      this.conGroups.push({ pts, lines, starMat, lineMat });
    }

    // ----- the Milky Way: a great river of faint stars across the dome -----
    // a tilted great-circle band, dense core + thin halo, plus soft glow clouds
    const mwGeo = new THREE.BufferGeometry();
    const MW_N = 2400;
    const mp = new Float32Array(MW_N * 3);
    const mc = new Float32Array(MW_N * 3);
    const mwTilt = 1.05;                       // radians — band leans across the sky
    const cosT = Math.cos(mwTilt), sinT = Math.sin(mwTilt);
    for (let i = 0; i < MW_N; i++) {
      // angle along the band; density biased toward a "core" region
      let a = Math.random() * Math.PI * 2;
      if (Math.random() < 0.45) a = 0.6 + (Math.random() - 0.5) * 1.3;   // clump near the core
      const bandR = 1280;
      // gaussian-ish spread off the band plane, tighter in the core
      const nearCore = Math.abs(((a + Math.PI) % (Math.PI * 2)) - Math.PI - 0.6) < 0.7;
      const spread = (nearCore ? 0.10 : 0.16) * (Math.random() + Math.random() + Math.random() - 1.5);
      // point on the great circle in band space, then tilt it about X so a good
      // arc rises high over head (a vertical great circle would sink half below)
      const x0 = Math.cos(a) * bandR;
      const y0 = spread * bandR;
      const z0 = Math.sin(a) * bandR;
      mp[i * 3] = x0;
      mp[i * 3 + 1] = y0 * cosT - z0 * sinT + 260;   // tilted plane, lifted clear of the horizon
      mp[i * 3 + 2] = y0 * sinT + z0 * cosT;
      // warm-white core stars, cool faint halo stars
      const warm = nearCore && Math.random() < 0.7;
      if (warm) { mc[i * 3] = 1.0; mc[i * 3 + 1] = 0.92; mc[i * 3 + 2] = 0.78; }
      else { mc[i * 3] = 0.72; mc[i * 3 + 1] = 0.8; mc[i * 3 + 2] = 1.0; }
    }
    mwGeo.setAttribute('position', new THREE.BufferAttribute(mp, 3));
    mwGeo.setAttribute('color', new THREE.BufferAttribute(mc, 3));
    this.milkyMat = new THREE.PointsMaterial({
      size: 2.4, vertexColors: true, transparent: true, opacity: 0,
      depthWrite: false, blending: THREE.AdditiveBlending, fog: false, alphaMap: makeShadowTexture()
    });
    this.milkyWay = new THREE.Points(mwGeo, this.milkyMat);
    // soft glow clouds along the band — big faint additive sprites read as nebulous light.
    // They need a radial alpha map: an untextured sprite is a hard-edged quad, and at
    // night twenty-odd overlapping quads read as pale rectangles pasted on the sky.
    const glowCv = document.createElement('canvas');
    glowCv.width = glowCv.height = 128;
    const glowCx = glowCv.getContext('2d');
    const glowGrad = glowCx.createRadialGradient(64, 64, 2, 64, 64, 62);
    glowGrad.addColorStop(0, 'rgba(255,255,255,1)');
    glowGrad.addColorStop(0.5, 'rgba(255,255,255,0.45)');
    glowGrad.addColorStop(1, 'rgba(255,255,255,0)');
    glowCx.fillStyle = glowGrad;
    glowCx.fillRect(0, 0, 128, 128);
    const glowTex = new THREE.CanvasTexture(glowCv);
    this.milkyClouds = [];
    const cloudMat = () => new THREE.SpriteMaterial({
      color: 0xbcc8f0, transparent: true, opacity: 0, fog: false, map: glowTex,
      blending: THREE.AdditiveBlending, depthWrite: false
    });
    for (let i = 0; i < 26; i++) {
      const a = Math.random() * Math.PI * 2;
      const nearCore = Math.abs(((a + Math.PI) % (Math.PI * 2)) - Math.PI - 0.6) < 0.8;
      const spr = new THREE.Sprite(cloudMat());
      const r = 1250;
      const x0 = Math.cos(a) * r, z0 = Math.sin(a) * r;
      spr.position.set(x0, (-z0) * sinT * 0.9 + (Math.random() - 0.3) * 80 + 260, z0 * cosT);
      spr.scale.setScalar(nearCore ? 420 + Math.random() * 260 : 240 + Math.random() * 160);
      if (nearCore) spr.material.color.setHex(0xd8d0c0);   // warmer core glow
      this.milkyWay.add(spr);
      this.milkyClouds.push(spr);
    }
    this.starDome.add(this.milkyWay);

    scene.add(this.starDome);

    // moon — with a soft halo and a phase shadow that drifts across a lunar month
    this.moon = new THREE.Mesh(
      new THREE.SphereGeometry(18, 14, 12),
      new THREE.MeshBasicMaterial({ color: 0xe8ecf4, fog: false })
    );
    scene.add(this.moon);
    // halo: additive sprite-like disc that always faces the camera
    // soft radial falloff: without an alphaMap the additive halo reads as a
    // flat disc with a hard edge, worst under the blood-moon tint. The falloff
    // goes in RGB because three's alphaMap samples the green channel, not alpha.
    const hcv = document.createElement('canvas');
    hcv.width = hcv.height = 128;
    const hc = hcv.getContext('2d');
    const hg = hc.createRadialGradient(64, 64, 8, 64, 64, 64);
    hg.addColorStop(0, '#ffffff');
    hg.addColorStop(0.5, '#757575');
    hg.addColorStop(1, '#000000');
    hc.fillStyle = hg; hc.fillRect(0, 0, 128, 128);
    const haloAlpha = new THREE.CanvasTexture(hcv);
    this.moonHalo = new THREE.Mesh(
      new THREE.CircleGeometry(34, 24),
      new THREE.MeshBasicMaterial({ color: 0xbcc8e8, transparent: true, opacity: 0.16, fog: false, depthWrite: false, blending: THREE.AdditiveBlending, alphaMap: haloAlpha })
    );
    scene.add(this.moonHalo);
    // phase shadow: a dark disc that slides over the moon face
    this.moonShadow = new THREE.Mesh(
      new THREE.CircleGeometry(18.5, 24),
      // depthWrite off: it rides just in front of the moon sphere (see update)
      // so it paints the face while clouds in front of it still occlude it
      new THREE.MeshBasicMaterial({ color: 0x0a1024, fog: false, depthWrite: false, transparent: true })
    );
    scene.add(this.moonShadow);
    this.lunarDay = Math.random();        // 0..1 through the month, advances slowly
    this.eclipse = 0;                     // 0..1 blood-moon eclipse progress
    this.eclipseState = 0;                // 0 idle, 1 rising, 2 peak, 3 setting
    this.eclipseHold = 0;
    this.eclipseCool = 100;               // seconds of night before the first one
    this.bloodToasted = false;

    // rebuild sky gradient texture on demand
    this.skyCanvas = document.createElement('canvas');
    this.skyCanvas.width = 1; this.skyCanvas.height = 256;
    this.skyCtx = this.skyCanvas.getContext('2d');
    this.skyTex = new THREE.CanvasTexture(this.skyCanvas);
    this.sky.material.map = this.skyTex;
    this.sky.material.needsUpdate = true;

    this.nightFactor = 0;   // 0 day, 1 night — used by other systems (fireflies, lamps)
  }

  setTime(t) { if (!isFinite(t)) return; this.time = ((t % 1) + 1) % 1; }

  update(dt) {
    if (this.auto) this.time = (this.time + this.speed * dt) % 1;
    const t = this.time;

    // sun elevation: sin curve peaking at 0.5
    const sunAngle = (t - 0.25) * Math.PI * 2;      // -PI/2 at midnight-ish
    const sunY = Math.sin(sunAngle);
    const sunX = Math.cos(sunAngle);
    this.sunY = sunY;                               // read by the green flash and probes

    this.sun.position.set(sunX * 400, Math.max(-50, sunY * 380), 120);
    const dayLight = Math.max(0, Math.min(1, sunY * 2.2));
    this.sun.intensity = 0.15 + dayLight * 1.05;

    // night factor: 0 when sun well up, 1 when well down
    this.nightFactor = Math.max(0, Math.min(1, -sunY * 3 + 0.15));
    const duskFactor = Math.max(0, 1 - Math.abs(sunY) * 4);   // near horizon

    // sky gradient blend: day -> dusk -> night
    this._c1.copy(this.daySky.top).lerp(this.nightSky.top, this.nightFactor);
    this._c2.copy(this.daySky.bot).lerp(this.nightSky.bot, this.nightFactor);
    if (duskFactor > 0) {
      this._c1.lerp(this.duskSky.top, duskFactor * 0.7);
      this._c2.lerp(this.duskSky.bot, duskFactor * 0.8);
    }
    const g = this.skyCtx.createLinearGradient(0, 0, 0, 256);
    g.addColorStop(0, '#' + this._c1.getHexString());
    g.addColorStop(0.55, '#' + this._c1.clone().lerp(this._c2, 0.5).getHexString());
    g.addColorStop(1, '#' + this._c2.getHexString());
    this.skyCtx.fillStyle = g;
    this.skyCtx.fillRect(0, 0, 1, 256);
    this.skyTex.needsUpdate = true;

    // fog color follows horizon
    this.fog.color.copy(this._c2).lerp(new THREE.Color(0x0a1024), this.nightFactor * 0.5);

    // hemisphere light dims at night
    // twilight floor: with the sun on the horizon the sky glows while the
    // valley would otherwise render pitch black — lift just enough to read
    // as silhouette instead of a hole in the world
    const tw = Math.max(0, 1 - Math.abs(sunY) * 5);
    this.hemi.intensity = 0.25 + dayLight * 0.55 + tw * 0.28;
    if (!this._hemiBase) this._hemiBase = new THREE.Color(0xbfd4e8);
    if (tw > 0) this.hemi.color.copy(this._hemiBase).lerp(TW_HEMI, tw * 0.55);
    else this.hemi.color.copy(this._hemiBase);

    // stars & moon — the dome slowly wheels around the pole at night
    this.starMat.opacity = this.nightFactor * 0.9;
    this.stars.visible = this.nightFactor > 0.05;
    this.mwMat.opacity = this.nightFactor * 0.5;
    this.mwHaloMat.opacity = this.nightFactor * 0.22;
    this.milkyWay.visible = this.nightFactor > 0.05;
    this.starDome.rotation.y += dt * this.spinRate;
    // trails only while the wheel is actually turning the sky
    const trailK = Math.min(1, Math.max(0, (this.spinRate - 0.03) * 6));
    for (const tr of this.trails) {
      tr.mat.opacity = this.starMat.opacity * 0.5 * trailK * tr.dim;
      tr.mesh.rotation.y = -tr.lag;
      tr.mesh.visible = tr.mat.opacity > 0.01;
    }
    // the Milky Way only reads in truly dark skies — deep night, past the stars' fade-in
    const mwVis = Math.max(0, (this.nightFactor - 0.55) / 0.45);
    this.milkyMat.opacity = mwVis * 0.95;
    for (const c of this.milkyClouds) c.material.opacity = mwVis * 0.11;
    this.milkyWay.visible = mwVis > 0.02;
    // the Running Horse: deep-night only — stars first, the figure fainter still
    const conVis = Math.max(0, (this.nightFactor - 0.5) / 0.5);
    for (const g of this.conGroups) {
      g.starMat.opacity = conVis * 0.95;
      g.lineMat.opacity = conVis * 0.26;
      g.pts.visible = conVis > 0.02;
      g.lines.visible = conVis > 0.02;
    }
    const moonPos = new THREE.Vector3(-sunX * 900, Math.max(40, -sunY * 700), -200);
    this.moon.position.copy(moonPos);
    this.moon.visible = this.nightFactor > 0.1;

    // lunar month: a full cycle every 8 in-game days; phase shadow slides across the face
    this.lunarDay = (this.lunarDay + dt * this.speed * 8) % 1;   // speed is per-second-of-game-time
    const haloVis = this.nightFactor > 0.1;
    this.moonHalo.visible = haloVis;
    this.moonShadow.visible = haloVis;
    if (haloVis) {
      // face the camera for halo + shadow discs
      this.moonHalo.position.copy(moonPos);
      this.moonShadow.position.copy(moonPos);
      const cam = this._camera;
      if (cam) {
        this.moonHalo.lookAt(cam.position);
        this.moonShadow.lookAt(cam.position);
        // sit the shadow disc just in front of the sphere so it paints the face
        // with depth testing on, while anything closer still occludes it
        const toCam = new THREE.Vector3().subVectors(cam.position, moonPos);
        if (toCam.lengthSq() > 0) this.moonShadow.position.addScaledVector(toCam.normalize(), 20);
      }
      // phase: the shadow disc slides off the face as the moon waxes; waxing and
      // waning slide to opposite sides so the crescent flips through the month
      const ph = this.lunarDay * Math.PI * 2;
      const lit = (1 + Math.cos(ph)) / 2;          // 1 full, 0 new
      const off = lit * 40;
      const side = Math.sin(ph) >= 0 ? 1 : -1;
      // orient the slide perpendicular to the camera's view of the moon
      const right = new THREE.Vector3().subVectors(moonPos, cam ? cam.position : new THREE.Vector3()).cross(new THREE.Vector3(0, 1, 0)).normalize();
      this.moonShadow.position.addScaledVector(right, off * side);
      this.moonShadow.scale.x = 1;
      // fade the shadow out as it slides past the limb — a hard cutoff left a
      // stray black disc floating beside a near-full moon
      const shOp = Math.max(0, Math.min(1, (0.88 - lit) / 0.22));
      this._shPhase = shOp;
      this.moonShadow.material.opacity = shOp;
      this.moonShadow.visible = haloVis && shOp > 0.01;
      // halo swells near full moon
      this.moonHalo.material.opacity = (0.1 + lit * 0.14) * this.nightFactor;
      this.moonHalo.scale.setScalar(1 + lit * 0.35);
    }

    // blood moon: a rare eclipse at deep night — the face reddens from within,
    // holds at the peak, then cools back to silver
    if (this.eclipseState === 0) {
      this.eclipseCool -= dt;
      if (this.eclipseCool <= 0 && this.nightFactor > 0.6) this.eclipseState = 1;
    } else if (this.eclipseState === 1) {
      this.eclipse = Math.min(1, this.eclipse + dt / 34);
      if (this.eclipse >= 1) this.eclipseState = 2;
    } else if (this.eclipseState === 2) {
      this.eclipseHold += dt;
      if (this.eclipseHold > 50) this.eclipseState = 3;
    } else {
      this.eclipse = Math.max(0, this.eclipse - dt / 34);
      if (this.eclipse <= 0) {
        this.eclipseState = 0; this.eclipseHold = 0;
        this.eclipseCool = 260 + Math.random() * 240;
      }
    }
    const e = this.eclipse;
    if (haloVis) {
      // the phase shadow lifts as the eclipse rises, so the blood moon blooms
      // into a full red disc at the peak instead of a sliced crescent; the
      // phase fade (a near-full moon slides its shadow past the limb) still
      // applies — the two fades multiply through a min
      this.moonShadow.material.opacity = Math.min(this._shPhase != null ? this._shPhase : 1, 1 - e);
    }
    if (e > 0 && haloVis) {
      this.moon.material.color.setHex(0xe8ecf4).lerp(C_BLOOD, e);
      this.moonHalo.material.color.setHex(0xbcc8e8).lerp(C_BLOOD_HALO, e);
      this.moonHalo.material.opacity += e * 0.12;
    }

    return { dayLight, duskFactor, nightFactor: this.nightFactor, moonPhase: this.lunarDay };
  }
}

// ---------- Birds (simple flapping V-flocks) ----------
class Birds {
  constructor(scene, count = 5) {
    this.flocks = [];
    const mat = new THREE.MeshBasicMaterial({ color: 0x2a2a30, side: THREE.DoubleSide });
    for (let f = 0; f < count; f++) {
      const group = new THREE.Group();
      const birds = [];
      const n = 4 + Math.floor(Math.random() * 4);
      for (let i = 0; i < n; i++) {
        const b = new THREE.Group();
        // two triangle wings
        const wingGeo = new THREE.BufferGeometry();
        wingGeo.setAttribute('position', new THREE.Float32BufferAttribute([0,0,0, 1.1,0.25,0.3, 1.1,0,-0.35], 3));
        const w1 = new THREE.Mesh(wingGeo, mat);
        const w2 = new THREE.Mesh(wingGeo, mat);
        w2.scale.x = -1;
        b.add(w1, w2);
        b.position.set((Math.random() - 0.5) * 14, (Math.random() - 0.5) * 3, (Math.random() - 0.5) * 14);
        b.userData.wings = [w1, w2];
        b.userData.phase = Math.random() * Math.PI * 2;
        group.add(b);
        birds.push(b);
      }
      group.position.set((Math.random() - 0.5) * 600, 70 + Math.random() * 50, (Math.random() - 0.5) * 600);
      group.userData.dir = Math.random() * Math.PI * 2;
      group.userData.speed = 8 + Math.random() * 6;
      scene.add(group);
      this.flocks.push({ group, birds });
    }
  }

  update(dt, nightFactor, riderPos) {
    const visible = nightFactor < 0.7;   // birds rest at night
    for (const f of this.flocks) {
      f.group.visible = visible;
      if (!visible) continue;
      const u = f.group.userData;

      // startle: a fast rider passing low underneath sends the flock up and spooked
      if (riderPos) {
        const dx = f.group.position.x - riderPos.x, dz = f.group.position.z - riderPos.z;
        const d = Math.hypot(dx, dz);
        const dy = f.group.position.y - riderPos.y;
        if (d < 34 && dy < 85 && dy > -5) {
          if (!u.spooked) { u.spooked = 1.6; u.spookDir = Math.atan2(dx, dz); }
        }
      }
      if (u.spooked > 0) {
        u.spooked -= dt;
        // climb away fast along the scare direction, wings beating hard
        f.group.position.x += Math.sin(u.spookDir) * 26 * dt;
        f.group.position.z += Math.cos(u.spookDir) * 26 * dt;
        f.group.position.y += 14 * dt;
        u.dir = u.spookDir;
      } else {
        // gentle turning
        u.dir += (Math.random() - 0.5) * 0.3 * dt;
        f.group.position.x += Math.sin(u.dir) * u.speed * dt;
        f.group.position.z += Math.cos(u.dir) * u.speed * dt;
        // settle back to cruising altitude
        if (f.group.position.y > 75) f.group.position.y -= 6 * dt;
      }
      // keep in bounds
      if (Math.abs(f.group.position.x) > 420) u.dir += Math.PI;
      if (Math.abs(f.group.position.z) > 420) u.dir += Math.PI;

      const t = performance.now() * 0.001;
      const flapRate = u.spooked > 0 ? 16 : 7;
      for (const b of f.birds) {
        const flap = Math.sin(t * flapRate + b.userData.phase) * (u.spooked > 0 ? 0.8 : 0.55);
        b.userData.wings[0].rotation.z = flap;
        b.userData.wings[1].rotation.z = -flap;
      }
    }
  }
}

// ---------- The Golden Eagle: one great bird circling the high country by day ----------
class Eagle {
  constructor(scene) {
    this.group = new THREE.Group();
    const bodyMat = new THREE.MeshLambertMaterial({ color: 0x3a2c1a });
    const headMat = new THREE.MeshLambertMaterial({ color: 0xd8c078 });   // the golden nape
    const wingMat = new THREE.MeshLambertMaterial({ color: 0x2c2114, side: THREE.DoubleSide });

    const body = new THREE.Mesh(new THREE.BoxGeometry(0.5, 0.42, 1.7), bodyMat);
    this.group.add(body);
    const head = new THREE.Mesh(new THREE.SphereGeometry(0.26, 8, 6), headMat);
    head.position.set(0, 0.18, 0.95);
    this.group.add(head);
    const beak = new THREE.Mesh(new THREE.ConeGeometry(0.09, 0.3, 5),
      new THREE.MeshLambertMaterial({ color: 0x3a3a3a }));
    beak.position.set(0, 0.14, 1.2);
    beak.rotation.x = Math.PI / 2;
    this.group.add(beak);
    const tail = new THREE.Mesh(new THREE.BoxGeometry(0.55, 0.06, 0.9), bodyMat);
    tail.position.set(0, 0.02, -1.1);
    this.group.add(tail);

    // wings: long tapered planes anchored at the shoulders
    const wingGeo = new THREE.BufferGeometry();
    wingGeo.setAttribute('position', new THREE.Float32BufferAttribute([
      0, 0, 0.55,   2.6, 0.1, 0.25,   3.4, 0.05, -0.15,
      0, 0, 0.55,   3.4, 0.05, -0.15,   0, 0, -0.75
    ], 3));
    wingGeo.computeVertexNormals();
    this.wingL = new THREE.Mesh(wingGeo, wingMat);
    this.wingR = new THREE.Mesh(wingGeo, wingMat);
    this.wingR.scale.x = -1;
    this.wingL.position.set(0.2, 0.1, 0);
    this.wingR.position.set(-0.2, 0.1, 0);
    this.group.add(this.wingL, this.wingR);

    this.group.scale.setScalar(1.6);
    scene.add(this.group);

    // state: a wide thermal circuit over the high country (cliffs → stone circle → mill)
    this.centerX = -20; this.centerZ = -140;
    this.radius = 120;
    this.alt = 78;
    this.angle = Math.random() * Math.PI * 2;
    this.glideT = 0;
    this.glide = false;
    this.scared = 0;
  }

  update(dt, nightFactor, playerPos, playerSpeed) {
    const visible = nightFactor < 0.6;
    this.group.visible = visible;
    if (!visible) return;

    // occasionally break the circuit into a long glide (wings locked, no flapping)
    this.glideT -= dt;
    if (this.glideT <= 0) {
      this.glide = !this.glide && Math.random() < 0.3;
      this.glideT = this.glide ? 4 + Math.random() * 4 : 6 + Math.random() * 8;
    }

    // a rider galloping far beneath sends it climbing away — and earns the rider's respect
    if (playerPos) {
      const dx = this.group.position.x - playerPos.x, dz = this.group.position.z - playerPos.z;
      const dy = this.group.position.y - playerPos.y;
      if (Math.hypot(dx, dz) < 34 && dy < 110 && dy > -4 && Math.abs(playerSpeed || 0) > 9) {
        this.scared = 2.5;
        if (this.onScared) this.onScared();
      }
    }
    if (this.scared > 0) this.scared -= dt;

    const speed = this.scared > 0 ? 0.55 : (this.glide ? 0.16 : 0.24);   // rad/s around the circuit
    this.angle += speed * dt;
    const r = this.radius + Math.sin(this.angle * 2.3) * 22;             // the thermal wanders
    const x = this.centerX + Math.cos(this.angle) * r;
    const z = this.centerZ + Math.sin(this.angle) * r;
    const y = this.alt + Math.sin(this.angle * 1.7) * 9 + (this.scared > 0 ? 26 : 0);
    this.group.position.set(x, y, z);
    // face along the path
    const ahead = this.angle + 0.08;
    const ax = this.centerX + Math.cos(ahead) * r, az = this.centerZ + Math.sin(ahead) * r;
    this.group.rotation.y = Math.atan2(ax - x, az - z);
    this.group.rotation.z = Math.cos(this.angle) * 0.18;                 // bank into the turn

    // wings: slow majestic flap while gliding-stopping, locked spread while gliding
    const t = performance.now() * 0.001;
    if (this.glide) {
      this.wingL.rotation.z = 0.06; this.wingR.rotation.z = -0.06;
    } else {
      const flap = Math.sin(t * 2.2) * 0.3;
      this.wingL.rotation.z = flap; this.wingR.rotation.z = -flap;
    }
  }
}

// ---------- Fireflies (night only, near village & woods) ----------
class Fireflies {
  constructor(scene, count = 130) {
    this.count = count;
    this.seasonAllow = true;   // main.js gates this to insect season
    this.allowOp = 1;
    const pos = new Float32Array(count * 3);
    this.seeds = [];
    for (let i = 0; i < count; i++) {
      // clusters: village, wolfwood, and the Blue Spring (the spring's glow a little bluer)
      const r = Math.random();
      let cx, cz;
      if (r < 0.35) { cx = 0; cz = 300; }
      else if (r < 0.58) { cx = -180; cz = 60; }
      else if (r < 0.73) { cx = 220; cz = 180; }   // the Blue Spring hollow
      else { cx = 90; cz = 200; }                  // the south meadows and the farmstead
      const x = cx + (Math.random() - 0.5) * 90;
      const z = cz + (Math.random() - 0.5) * 90;
      pos[i * 3] = x;
      pos[i * 3 + 1] = terrainHeight(x, z) + 1 + Math.random() * 3;
      pos[i * 3 + 2] = z;
      this.seeds.push({ x, z, phase: Math.random() * Math.PI * 2, speed: 0.5 + Math.random(), g: 0 });
    }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    geo.setAttribute('color', new THREE.BufferAttribute(new Float32Array(count * 3), 3));
    this.mat = new THREE.PointsMaterial({
      color: 0xd8e878, size: 0.5, transparent: true, opacity: 0, vertexColors: true,
      depthWrite: false, blending: THREE.AdditiveBlending, alphaMap: makeShadowTexture()
    });
    this.points = new THREE.Points(geo, this.mat);
    this.points.frustumCulled = false;
    scene.add(this.points);
    this.geo = geo;
    // synchrony: once a night, with luck, the valley's bugs agree on one clock
    // for a few seconds — the rolling wave collapses and the meadow flashes whole
    this.syncK = 0;
    this.armed = false;
    this.syncAt = -1;
    this.syncDur = 0;
  }

  force() {
    this.armed = true;
    this.syncAt = performance.now() * 0.001 - 1;
    this.syncDur = 20;
  }

  update(dt, nightFactor, camPos, lanternPos) {
    // insect season: fireflies over winter snow read as a bug, not a meadow
    this.allowOp += ((this.seasonAllow ? 1 : 0) - this.allowOp) * Math.min(1, dt * 0.5);
    this.mat.opacity = Math.max(0, nightFactor - 0.3) * 1.3 * this.allowOp;
    if (this.mat.opacity <= 0.01) { this.points.visible = false; return; }
    this.points.visible = true;
    const t = performance.now() * 0.001;
    if (nightFactor < 0.4) { this.armed = false; this.syncAt = -1; this.syncK = 0; }
    else if (!this.armed && this.syncAt < 0 && Math.random() < dt * 0.0012) {
      this.armed = true;
      this.syncAt = t + 25 + Math.random() * 90;
      this.syncDur = 16 + Math.random() * 12;
    }
    let k = 0;
    if (this.armed) {
      if (t >= this.syncAt && t <= this.syncAt + this.syncDur) {
        k = Math.min(Math.min(1, (t - this.syncAt) / 2.5), Math.min(1, (this.syncAt + this.syncDur - t) / 3.5));
      } else if (t > this.syncAt + this.syncDur) {
        this.armed = false;
        this.syncAt = -1;
      }
    }
    this.syncK += (k - this.syncK) * Math.min(1, dt * 2);
    const pos = this.geo.attributes.position.array;
    const col = this.geo.attributes.color.array;
    for (let i = 0; i < this.count; i++) {
      const s = this.seeds[i];
      let px = s.x + Math.sin(t * s.speed + s.phase) * 2.5;
      let py = pos[i * 3 + 1] + Math.sin(t * 1.7 + s.phase * 2) * 0.004;
      let pz = s.z + Math.cos(t * s.speed * 0.8 + s.phase) * 2.5;
      // a lit lantern is the brightest thing in the meadow at night: nearby
      // bugs gather around it in a slow orbit instead of drifting on alone
      if (lanternPos) {
        // the gather factor is state, not a per-frame step: the drift position
        // is rebuilt from the seed every frame, so a single step never lands
        const d = Math.hypot(lanternPos.x - s.x, lanternPos.z - s.z);
        const gate = Math.min(1, Math.max(0, (18 - d) / 10));
        s.g += (gate - s.g) * Math.min(1, dt * 0.9);
        if (s.g > 0.01) {
          const oa = t * 0.7 + s.phase * 3;
          const or = 0.9 + (i % 4) * 0.4;
          px += (lanternPos.x + Math.cos(oa) * or - px) * s.g;
          py += (lanternPos.y + 0.5 + Math.sin(t * 1.3 + s.phase) * 0.5 - py) * s.g;
          pz += (lanternPos.z + Math.sin(oa) * or - pz) * s.g;
        }
      } else if (s.g > 0) {
        s.g = Math.max(0, s.g - dt * 0.5);
      }
      pos[i * 3] = px; pos[i * 3 + 1] = py; pos[i * 3 + 2] = pz;
      // a pulse wave rolls across the valley while every bug still flickers on
      // its own clock — the meadows breathe in light instead of blinking in
      // unison like one big lamp
      const wave = Math.sin(t * 0.85 - (s.x + s.z) * 0.055);
      let w = Math.max(0, wave);
      if (this.syncK > 0.002) {
        // one shared clock: the rolling wave eases out, a global pulse eases in
        w = w * (1 - this.syncK) + Math.max(0, Math.sin(t * 1.15)) * this.syncK;
      }
      let b = 0.16 + 0.84 * w * w
        + 0.12 * Math.sin(t * s.speed * 3.1 + s.phase * 5) * (1 - this.syncK * 0.7);
      // a point sprite at arm's length is a screen-filling blob: dim the ones
      // drifting right past the camera instead
      if (camPos) {
        const d = Math.hypot(pos[i * 3] - camPos.x, pos[i * 3 + 1] - camPos.y, pos[i * 3 + 2] - camPos.z);
        b *= Math.min(1, Math.max(0, (d - 1.5) / 3));
      }
      const c = Math.max(0, b);
      col[i * 3] = c; col[i * 3 + 1] = c; col[i * 3 + 2] = c * 0.85;
    }
    this.geo.attributes.position.needsUpdate = true;
    this.geo.attributes.color.needsUpdate = true;
  }
}

// ---------- Lantern swarm: a handful of bugs that dance around a lit lantern ----------
// The valley's fireflies live in clusters and can't always be near the rider;
// this small swarm is the lantern's own company — it fades in with the flame
// and orbits it while the light is lit after dark.
class LanternSwarm {
  constructor(scene, count = 8) {
    this.items = [];
    this.seasonAllow = true;   // main.js gates this to insect season
    this.allowOp = 1;
    const geo = new THREE.SphereGeometry(0.09, 6, 5);
    for (let i = 0; i < count; i++) {
      const mat = new THREE.MeshBasicMaterial({ color: 0xd8e878, transparent: true, opacity: 0, fog: false });
      const m = new THREE.Mesh(geo, mat);
      m.visible = false;
      scene.add(m);
      this.items.push({ mesh: m, mat, r: 0.8 + Math.random() * 1.4, sp: 0.8 + Math.random() * 1.2, ph: Math.random() * 6.28, yb: 0.3 + Math.random() * 0.8 });
    }
    this.on = 0;
  }
  update(dt, nightFactor, lanternPos, lanternOn) {
    const target = lanternOn && nightFactor > 0.35 ? 1 : 0;
    this.on += (target - this.on) * Math.min(1, dt * 2);
    this.allowOp += ((this.seasonAllow ? 1 : 0) - this.allowOp) * Math.min(1, dt * 0.5);
    const t = performance.now() * 0.001;
    for (const f of this.items) {
      f.mat.opacity = this.on * this.allowOp * (0.5 + Math.sin(t * 2.4 + f.ph) * 0.4);
      f.mesh.visible = f.mat.opacity > 0.02 && !!lanternPos;
      if (!f.mesh.visible) continue;
      const a = t * f.sp + f.ph;
      f.mesh.position.set(
        lanternPos.x + Math.cos(a) * f.r,
        lanternPos.y + 0.4 + Math.sin(t * 1.7 + f.ph) * f.yb,
        lanternPos.z + Math.sin(a) * f.r);
    }
  }
}

// ---------- Aurora borealis (night sky ribbon) ----------
class Aurora {
  constructor(scene) {
    this.group = new THREE.Group();
    this.ribbons = [];
    const colors = [0x3ae8a0, 0x4ac8e8, 0x8a5ae8, 0x3ae8a0];
    // soft curtain alpha: fades top/bottom and at the edges, with vertical streaks.
    // Without it the ribbons read as hard-edged rectangles against the night sky.
    const cv = document.createElement('canvas');
    cv.width = 256; cv.height = 64;
    const cx = cv.getContext('2d');
    const img = cx.createImageData(256, 64);
    for (let y = 0; y < 64; y++) {
      const v = y / 63;
      const band = Math.sin(Math.PI * Math.min(1, Math.max(0, (v - 0.06) / 0.88)));
      for (let x = 0; x < 256; x++) {
        const u = x / 255;
        const edge = Math.sin(Math.PI * Math.min(1, Math.max(0, (u - 0.02) / 0.96)));
        const streak = 0.7 + 0.3 * Math.sin(u * 90 + Math.sin(u * 23) * 3);
        const a = Math.max(0, band * edge * streak);
        const i = (y * 256 + x) * 4;
        img.data[i] = img.data[i + 1] = img.data[i + 2] = Math.round(a * 255);
        img.data[i + 3] = 255;
      }
    }
    cx.putImageData(img, 0, 0);
    this.alphaTex = new THREE.CanvasTexture(cv);
    // ribbons placed around the sky at different azimuths so they wrap the horizon
    const azimuths = [0, Math.PI * 0.6, Math.PI * 1.1, Math.PI * 1.7];
    for (let r = 0; r < 4; r++) {
      const geo = new THREE.PlaneGeometry(1100, 190, 56, 1);
      const mat = new THREE.MeshBasicMaterial({
        color: colors[r], transparent: true, opacity: 0, alphaMap: this.alphaTex,
        side: THREE.DoubleSide, depthWrite: false, blending: THREE.AdditiveBlending, fog: false
      });
      const mesh = new THREE.Mesh(geo, mat);
      const az = azimuths[r];
      const dist = 620 + r * 40;
      mesh.position.set(Math.sin(az) * dist, 300 + r * 55, Math.cos(az) * dist);
      mesh.rotation.y = az + Math.PI;   // face inward toward the player
      this.group.add(mesh);
      this.ribbons.push({ mesh, base: geo.attributes.position.array.slice(), phase: Math.random() * 10, speed: 0.3 + r * 0.12 });
    }
    scene.add(this.group);
  }

  update(dt, nightFactor, t, boost = 1) {
    const vis = Math.max(0, nightFactor - 0.45) * 1.8 * boost;
    this.level = vis;
    this.group.visible = vis > 0.02;
    if (!this.group.visible) return;
    for (const rb of this.ribbons) {
      rb.mesh.material.opacity = vis * (0.15 + Math.sin(t * 0.4 + rb.phase) * 0.07);
      const pos = rb.mesh.geometry.attributes.position;
      const arr = pos.array, base = rb.base;
      for (let i = 0; i < arr.length; i += 3) {
        const x = base[i];
        arr[i + 1] = base[i + 1] + Math.sin(x * 0.011 + t * rb.speed + rb.phase) * 30
                                   + Math.sin(x * 0.028 - t * rb.speed * 1.6) * 12;
      }
      pos.needsUpdate = true;
    }
  }
}

// ---------- Murmuration: a dusk flock of starlings wheeling over the valley ----------
// O(n) swirl swarm: every bird orbits a slowly drifting, breathing cloud center with
// its own radius/altitude/wobble, and a traveling density wave makes clumps form and
// dissolve — the shape-shifting look of a real murmuration, at a fraction of boids' cost.
// ---------- AuroraWater: the river carrying the aurora at night ----------
// The sky gets a light show and the water answers: thin additive green
// strips lie on the river under the aurora, shimmering per strip along the
// centerline. Hidden whenever the rider is off the water or the aurora is
// down — no floating green over dry grass.
class AuroraWater {
  constructor(scene, n = 24) {
    this.op = 0;
    this.n = n;
    const geo = new THREE.PlaneGeometry(2.6, 6);
    geo.rotateX(-Math.PI / 2);
    // soft radial alpha: hard-edged quads read as floating glass panels
    const cv = document.createElement('canvas');
    cv.width = 64; cv.height = 64;
    const ctx = cv.getContext('2d');
    const rg = ctx.createRadialGradient(32, 32, 4, 32, 32, 32);
    rg.addColorStop(0, 'rgb(255,255,255)');
    rg.addColorStop(0.6, 'rgb(120,120,120)');
    rg.addColorStop(1, 'rgb(0,0,0)');
    ctx.fillStyle = rg; ctx.fillRect(0, 0, 64, 64);
    this.mat = new THREE.MeshBasicMaterial({
      color: 0xffffff, transparent: true, opacity: 0,
      blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide,
      alphaMap: new THREE.CanvasTexture(cv)
    });
    this.mesh = new THREE.InstancedMesh(geo, this.mat, n);
    this.mesh.frustumCulled = false;
    this.mesh.visible = false;
    scene.add(this.mesh);
    this.dummy = new THREE.Object3D();
    this.col = new THREE.Color();
  }
  update(dt, t, nightFactor, level, riderPos) {
    const nearRiver = Math.abs(riderPos.x - riverCenterX(riderPos.z)) < 30;
    const gate = nightFactor > 0.5 && level > 0.3 && nearRiver;
    this.op += ((gate ? 0.26 : 0) - this.op) * Math.min(1, dt * 0.6);
    this.mesh.visible = this.op > 0.02;
    if (!this.mesh.visible) { this.mat.opacity = 0; return; }
    this.mat.opacity = this.op;
    const d = this.dummy;
    for (let i = 0; i < this.n; i++) {
      const z = riderPos.z + (i - this.n / 2) * 7;
      const x = riverCenterX(z);
      d.position.set(x, WORLD.WATER_LEVEL + 0.06, z);
      d.updateMatrix();
      this.mesh.setMatrixAt(i, d.matrix);
      const sh = 0.45 + 0.55 * (0.5 + 0.5 * Math.sin(t * 1.3 + i * 0.7));
      this.col.setRGB(0.35 * sh, 0.88 * sh, 0.66 * sh);
      this.mesh.setColorAt(i, this.col);
    }
    this.mesh.instanceMatrix.needsUpdate = true;
    if (this.mesh.instanceColor) this.mesh.instanceColor.needsUpdate = true;
  }
}

// ---------- RiverSteam: breath rising off the frozen channel at winter twilight ----------
// Deep winter glazes the river; when the sun sits low the cold water keeps giving
// off heat the air shows as wisps. One Points cloud, re-seated along the channel
// around the rider each frame, so the breath always reads in front of the saddle.
class RiverSteam {
  constructor(scene, n = 26) {
    this.n = n;
    const cv = document.createElement('canvas');
    cv.width = cv.height = 64;
    const ctx = cv.getContext('2d');
    const rg = ctx.createRadialGradient(32, 32, 2, 32, 32, 32);
    rg.addColorStop(0, 'rgb(255,255,255)');
    rg.addColorStop(0.35, 'rgb(150,150,150)');
    rg.addColorStop(1, 'rgb(0,0,0)');
    ctx.fillStyle = rg; ctx.fillRect(0, 0, 64, 64);
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(new Float32Array(n * 3), 3));
    geo.setAttribute('color', new THREE.BufferAttribute(new Float32Array(n * 3), 3));
    this.mat = new THREE.PointsMaterial({
      size: 2.2, color: 0xffffff, vertexColors: true,
      alphaMap: new THREE.CanvasTexture(cv), transparent: true, opacity: 0,
      depthWrite: false, blending: THREE.AdditiveBlending,
    });
    this.pts = new THREE.Points(geo, this.mat);
    this.pts.frustumCulled = false;
    this.pts.visible = false;
    scene.add(this.pts);
    this.off = []; this.ph = []; this.spd = [];
    for (let i = 0; i < n; i++) {
      this.off.push((Math.random() - 0.5) * 7);
      this.ph.push(Math.random());
      this.spd.push(0.10 + Math.random() * 0.08);
    }
    this.op = 0;
  }
  // frozen: the season's snow mix is past the ice line. sunY: dayNight.sunY —
  // twilight only, when wisps read against the low light instead of glare.
  update(dt, t, frozen, sunY, riderPos) {
    const gate = frozen && sunY < 0.22 && sunY > -0.3 &&
      Math.abs(riderPos.x - riverCenterX(riderPos.z)) < 50;
    this.op += ((gate ? 0.5 : 0) - this.op) * Math.min(1, dt * 0.8);
    this.pts.visible = this.op > 0.02;
    if (!this.pts.visible) { this.mat.opacity = 0; return; }
    this.mat.opacity = this.op;
    const pos = this.pts.geometry.attributes.position, col = this.pts.geometry.attributes.color;
    for (let i = 0; i < this.n; i++) {
      const life = (t * this.spd[i] + this.ph[i]) % 1;
      const z = riderPos.z + (i - this.n / 2) * 3.6;
      const x = riverCenterX(z) + this.off[i] + Math.sin(t * 0.5 + this.ph[i] * 6.28) * 0.8 + life * 1.4;
      pos.setXYZ(i, x, WORLD.WATER_LEVEL + 0.25 + life * 2.8, z);
      const a = Math.sin(Math.PI * life) * (0.55 + 0.45 * Math.sin(t * 1.2 + i * 1.7));
      col.setXYZ(i, 0.75 * a, 0.85 * a, 0.95 * a);
    }
    pos.needsUpdate = true;
    col.needsUpdate = true;
  }
}

class Murmuration {
  constructor(scene, count = 240) {
    this.count = count;
    this.roosts = [
      { x: 45, z: 295, name: 'the village green' },
      { x: -150, z: 40, name: 'the edge of the Wolfwood' },
      { x: 140, z: -30, name: 'the east meadows' }
    ];
    this.roost = null;
    this.active = false;
    this.birds = [];
    for (let i = 0; i < count; i++) {
      this.birds.push({
        ang: Math.random() * Math.PI * 2,
        angSpeed: 0.18 + Math.random() * 0.22,
        rFrac: 0.25 + Math.pow(Math.random(), 0.7) * 0.75,   // spread through the cloud radius
        altOff: (Math.random() - 0.5) * 26,
        wobAmp: 1.5 + Math.random() * 4,
        wobFreq: 0.5 + Math.random() * 1.4,
        phase: Math.random() * Math.PI * 2
      });
    }
    const pos = new Float32Array(count * 3);
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    this.mat = new THREE.PointsMaterial({
      color: 0x181820, size: 1.15, sizeAttenuation: true,
      transparent: true, opacity: 0, depthWrite: false, fog: false, alphaMap: makeShadowTexture()
    });
    this.points = new THREE.Points(geo, this.mat);
    this.points.frustumCulled = false;
    this.points.visible = false;
    scene.add(this.points);
    this.geo = geo;
    this.vis = 0;            // 0..1 visibility factor (fades in/out with the dusk window)
    this.witnessed = false;  // one toast + achievement per evening
    this.onWitness = null;
    this.onGather = null;    // fired once when the flock picks its roost at dusk
  }

  // Dusk window: starlings gather in the half-light and scatter by full night.
  update(dt, nightFactor, t, playerPos) {
    const inWindow = nightFactor > 0.22 && nightFactor < 0.62;
    if (inWindow && !this.active) {
      this.active = true;
      this.roost = this.roosts[Math.floor(Math.random() * this.roosts.length)];
      this.witnessed = false;
      if (this.onGather) this.onGather(this.roost);
    } else if (!inWindow && this.active) {
      this.active = false;
      this.roost = null;
    }
    const target = inWindow ? 1 : 0;
    this.vis += (target - this.vis) * Math.min(1, dt * (inWindow ? 0.7 : 1.6));
    this.points.visible = this.vis > 0.02;
    if (!this.points.visible) return;
    if (!this.active || !this.roost) return;

    // cloud center drifts lazily; base height rides ~58 m above the roost's ground
    const groundY = terrainHeight(this.roost.x, this.roost.z);
    const cx = this.roost.x + Math.sin(t * 0.07) * 16;
    const cz = this.roost.z + Math.cos(t * 0.053) * 13;
    const cy = groundY + 58;
    // the whole cloud breathes: radius swells and shrinks on two slow beats
    const R = 30 + Math.sin(t * 0.21) * 8 + Math.sin(t * 0.083 + 2) * 4;
    const pos = this.geo.attributes.position.array;
    for (let i = 0; i < this.count; i++) {
      const b = this.birds[i];
      const ang = b.ang + t * b.angSpeed;
      // density wave: radius modulated by bearing + time, so clumps form and dissolve
      const wave = 1 + 0.3 * Math.sin(ang * 3 - t * 0.9 + b.phase * 0.3);
      const r = b.rFrac * R * wave;
      pos[i * 3]     = cx + Math.cos(ang) * r;
      pos[i * 3 + 1] = cy + b.altOff + Math.sin(t * b.wobFreq + b.phase) * b.wobAmp;
      pos[i * 3 + 2] = cz + Math.sin(ang) * r * 0.82;   // slightly flattened oval
    }
    this.geo.attributes.position.needsUpdate = true;
    this.mat.opacity = this.vis * 0.9;

    // witnessing: close enough to look up, and the flock is properly gathered
    if (!this.witnessed && this.vis > 0.5 && playerPos &&
        Math.hypot(playerPos.x - this.roost.x, playerPos.z - this.roost.z) < 140) {
      this.witnessed = true;
      if (this.onWitness) this.onWitness(this.roost.name);
    }
  }
}

// ---------- Will-o'-the-wisps: false lights that drift through the Wolfwood at night ----------
// Approach one and it darts away, relighting farther off. Follow the chase through
// three leaps and the light settles over a hidden hoard of coin, glinting under the leaves.
class Wisps {
  constructor(scene, count = 6) {
    this.scene = scene;
    this.group = new THREE.Group();
    scene.add(this.group);
    this.bounds = { minX: -265, maxX: -105, minZ: -70, maxZ: 175 };   // the Wolfwood
    this.wisps = [];
    for (let i = 0; i < count; i++) {
      const home = this.randomPoint();
      const core = new THREE.Mesh(new THREE.SphereGeometry(0.22, 8, 6),
        new THREE.MeshBasicMaterial({ color: 0xe8fff4, transparent: true, opacity: 0, fog: false }));
      const glow = new THREE.Mesh(new THREE.SphereGeometry(0.65, 8, 6),
        new THREE.MeshBasicMaterial({ color: 0x6fe8c0, transparent: true, opacity: 0, fog: false, depthWrite: false, blending: THREE.AdditiveBlending }));
      const g = new THREE.Group();
      g.add(core, glow);
      g.position.set(home.x, terrainHeight(home.x, home.z) + 1.5, home.z);
      this.group.add(g);
      this.wisps.push({
        g, core, glow,
        home: { x: home.x, z: home.z },
        driftPhase: Math.random() * Math.PI * 2,
        driftR: 1.5 + Math.random() * 2.5,
        driftSpeed: 0.25 + Math.random() * 0.3,
        bobPhase: Math.random() * Math.PI * 2
      });
    }
    this.vis = 0;
    this.follows = 0;         // leaps taken tonight; three reveals the hoard
    this.fleeCooldown = 0;    // one wisp can flee at a time — no frame-multi-triggers
    this.cache = null;        // { g, gem, x, z, baseY, spin }
    this.onFlee = null;       // callback(follows) after each leap
  }

  randomPoint() {
    const b = this.bounds;
    return { x: b.minX + Math.random() * (b.maxX - b.minX), z: b.minZ + Math.random() * (b.maxZ - b.minZ) };
  }

  update(dt, nightFactor, t, playerPos) {
    // dawn resets the chase — three leaps must happen in one night
    if (nightFactor < 0.3) this.follows = 0;
    const target = nightFactor > 0.45 ? Math.min(1, (nightFactor - 0.45) * 2.2) : 0;
    this.vis += (target - this.vis) * Math.min(1, dt * 1.5);
    this.group.visible = this.vis > 0.02;
    this.fleeCooldown = Math.max(0, this.fleeCooldown - dt);

    if (this.cache) {
      this.cache.spin += dt;
      this.cache.g.rotation.y = this.cache.spin * 1.4;
      this.cache.gem.position.y = 0.5 + Math.sin(this.cache.spin * 2.2) * 0.15;
      this.cache.gem.material.opacity = this.vis * (0.75 + Math.sin(this.cache.spin * 5) * 0.2);
    }
    if (!this.group.visible) return;

    for (const w of this.wisps) {
      const hy = terrainHeight(w.home.x, w.home.z);
      w.g.position.x = w.home.x + Math.cos(t * w.driftSpeed + w.driftPhase) * w.driftR;
      w.g.position.z = w.home.z + Math.sin(t * w.driftSpeed * 0.8 + w.driftPhase) * w.driftR;
      w.g.position.y = hy + 1.5 + Math.sin(t * 1.3 + w.bobPhase) * 0.5;
      const flick = 0.8 + Math.sin(t * 7 + w.bobPhase * 3) * 0.2;
      w.core.material.opacity = this.vis * flick;
      w.glow.material.opacity = this.vis * 0.4 * flick;
      w.glow.scale.setScalar(1 + Math.sin(t * 3.1 + w.bobPhase) * 0.15);

      // the false light: rider too close → it darts away and relights farther off
      if (this.fleeCooldown <= 0 && playerPos &&
          Math.hypot(playerPos.x - w.g.position.x, playerPos.z - w.g.position.z) < 3.4) {
        this.fleeCooldown = 1.2;
        const b = this.bounds;
        for (let tries = 0; tries < 8; tries++) {
          const a = Math.random() * Math.PI * 2;
          const d = 14 + Math.random() * 12;
          const nx = w.g.position.x + Math.cos(a) * d;
          const nz = w.g.position.z + Math.sin(a) * d;
          if (nx > b.minX && nx < b.maxX && nz > b.minZ && nz < b.maxZ) {
            w.home.x = nx; w.home.z = nz;
            break;
          }
        }
        this.follows++;
        if (this.onFlee) this.onFlee(this.follows);
        if (this.follows >= 3 && !this.cache) this.spawnCache(w);
      }
    }
  }

  spawnCache(w) {
    const x = w.g.position.x, z = w.g.position.z;
    const g = new THREE.Group();
    const gem = new THREE.Mesh(new THREE.OctahedronGeometry(0.4, 0),
      new THREE.MeshBasicMaterial({ color: 0xffd76a, transparent: true, opacity: 0, fog: false }));
    gem.position.y = 0.5;
    g.add(gem);
    g.position.set(x, terrainHeight(x, z), z);
    this.scene.add(g);
    this.cache = { g, gem, x, z, spin: 0 };
  }

  // rider over the hoard → take it. Returns { coins, shard, x, z } or null.
  tryCollect(playerPos) {
    if (!this.cache) return null;
    if (Math.hypot(playerPos.x - this.cache.x, playerPos.z - this.cache.z) < 3.5) {
      const out = { coins: 8 + Math.floor(Math.random() * 9), shard: Math.random() < 0.2, x: this.cache.x, z: this.cache.z };
      this.scene.remove(this.cache.g);
      this.cache = null;
      return out;
    }
    return null;
  }
}

// ---------- Frost smoke: the river breathes on cold clear nights ----------
// Supercooled fog off open water: low soft puffs that rise a metre, lean
// downwind and die a few metres out. The river never freezes here, so on
// deep-winter nights the water breathes all night. 26 sprites, one canvas
// gradient shared between them.
class FrostSmoke {
  constructor(scene) {
    this.puffs = [];
    this.level = 0;
    this.acc = 0;
    const cv = document.createElement('canvas');
    cv.width = cv.height = 64;
    const g = cv.getContext('2d');
    const rg = g.createRadialGradient(32, 32, 2, 32, 32, 30);
    rg.addColorStop(0, 'rgba(224,234,242,0.9)');
    rg.addColorStop(0.55, 'rgba(224,234,242,0.3)');
    rg.addColorStop(1, 'rgba(224,234,242,0)');
    g.fillStyle = rg;
    g.fillRect(0, 0, 64, 64);
    const tex = new THREE.CanvasTexture(cv);
    for (let i = 0; i < 26; i++) {
      const mat = new THREE.SpriteMaterial({ map: tex, transparent: true, depthWrite: false, opacity: 0 });
      const s = new THREE.Sprite(mat);
      s.visible = false;
      scene.add(s);
      this.puffs.push({ s, life: -1, max: 1, rise: 0.3, sc: 2, jx: 0, jz: 0 });
    }
  }

  spawn(p, pos) {
    const z = pos.z + (Math.random() - 0.5) * 70;
    const x = -10 + Math.sin(z * 0.01) * 30 + (Math.random() - 0.5) * 11;
    p.life = 0;
    p.max = 6 + Math.random() * 4;
    p.rise = 0.22 + Math.random() * 0.2;
    p.sc = 1.6 + Math.random() * 1.4;
    p.jx = (Math.random() - 0.5) * 0.5;
    p.jz = (Math.random() - 0.5) * 0.5;
    p.s.position.set(x, terrainHeight(x, z) + 0.5 + Math.random() * 0.6, z);
    p.s.scale.setScalar(p.sc);
    p.s.visible = true;
  }

  update(dt, want, pos) {
    this.level += (want - this.level) * Math.min(1, dt * 0.5);
    this.acc += dt * 3.2 * this.level;
    while (this.acc > 1) {
      this.acc -= 1;
      const dead = this.puffs.find(p => p.life < 0);
      if (dead) this.spawn(dead, pos);
    }
    for (const p of this.puffs) {
      if (p.life < 0) continue;
      p.life += dt;
      const k = p.life / p.max;
      if (k >= 1) { p.life = -1; p.s.visible = false; continue; }
      p.s.position.y += p.rise * dt;
      // the valley's west wind: one steady lean, jittered per puff
      p.s.position.x += (0.5 + p.jx) * dt * 1.1;
      p.s.position.z += (0.1 + p.jz) * dt * 1.1;
      p.s.scale.setScalar(p.sc * (1 + k * 2.2));
      p.s.material.opacity = Math.sin(Math.min(1, k) * Math.PI) * 0.4 * this.level;
    }
  }
}

// ---------- Owls: amber eyes in the wolfwood dark, and the calls that answer ----------
class Owls {
  constructor(scene) {
    this.owls = [];
    const spots = [{ x: -200, z: 100 }, { x: -140, z: 20 }];
    for (const s of spots) {
      const gy = terrainHeight(s.x, s.z);
      const g = new THREE.Group();
      const mkEye = () => new THREE.Mesh(new THREE.SphereGeometry(0.16, 6, 5),
        new THREE.MeshBasicMaterial({ color: 0xffc860, transparent: true, opacity: 0, fog: false }));
      const e1 = mkEye(), e2 = mkEye();
      e1.position.set(-0.24, 0, 0);
      e2.position.set(0.24, 0, 0);
      g.add(e1, e2);
      g.position.set(s.x, gy + 9, s.z);
      scene.add(g);
      this.owls.push({ g, eyes: [e1, e2], blinkT: 1.5 + Math.random() * 3, hootT: 7 + Math.random() * 14 });
    }
    this.hoots = 0;       // calls heard tonight, counted while the rider is close
    this.onHoot = null;
  }

  update(dt, nightFactor, playerPos) {
    if (nightFactor < 0.3) this.hoots = 0;   // dawn: the count starts over
    const vis = nightFactor > 0.5 ? Math.min(1, (nightFactor - 0.5) * 2.5) : 0;
    for (const o of this.owls) {
      const dx = playerPos.x - o.g.position.x, dz = playerPos.z - o.g.position.z;
      o.g.rotation.y = Math.atan2(dx, dz);   // the eyes follow you
      o.blinkT -= dt;
      let eyeOp = vis;
      if (o.blinkT <= 0) {
        eyeOp = vis * 0.07;                  // eyes shut — just dark
        if (o.blinkT < -0.18) o.blinkT = 2 + Math.random() * 4;
      }
      o.eyes[0].material.opacity = eyeOp;
      o.eyes[1].material.opacity = eyeOp;
      o.hootT -= dt;
      if (o.hootT <= 0) {
        o.hootT = 9 + Math.random() * 16;
        const d = Math.hypot(dx, dz);
        if (vis > 0.5 && d < 130 && this.onHoot) {
          this.hoots++;
          this.onHoot(this.hoots);
        }
      }
    }
  }
}

// ---------- Hawks: the valley's sentinels, riding thermals no one else feels ----------
// A kestrel works the meadow at five metres; a hawk works the sky at sixty.
// Two birds circle slow thermals over the open country — flap, glide, flap —
// and now and then fold their wings and stoop. Stand still under a circuit
// long enough and the hawk notices, and comes down to look.
class Hawk {
  constructor(scene) {
    this.list = [];
    const homes = [{ x: -70, z: -170 }, { x: 130, z: 40 }];   // west meadow, east valley
    for (let i = 0; i < homes.length; i++) {
      const h0 = homes[i];
      const g = new THREE.Group();
      g.rotation.order = 'YXZ';      // yaw, then pitch, then roll — the bank reads right at any heading
      const mat = new THREE.MeshLambertMaterial({ color: 0x3a2c20, side: THREE.DoubleSide });
      const body = new THREE.Mesh(new THREE.SphereGeometry(0.2, 6, 5), mat);
      body.scale.set(0.9, 0.75, 2.4);
      const tail = new THREE.Mesh(new THREE.BoxGeometry(0.36, 0.035, 0.55), mat);
      tail.position.z = -0.62;
      const wingL = new THREE.Group(); wingL.position.set(-0.16, 0.02, 0);
      const wl = new THREE.Mesh(new THREE.BoxGeometry(1.25, 0.03, 0.4), mat);
      wl.position.x = -0.62;
      wingL.add(wl);
      const wingR = new THREE.Group(); wingR.position.set(0.16, 0.02, 0);
      const wr = new THREE.Mesh(new THREE.BoxGeometry(1.25, 0.03, 0.4), mat);
      wr.position.x = 0.62;
      wingR.add(wr);
      g.add(body, tail, wingL, wingR);
      scene.add(g);
      const s = i === 0 ? 1 : -1;    // one circles left, one right
      const h = {
        g, wingL, wingR, s,
        cx: h0.x, cz: h0.z, tx: h0.x, tz: h0.z,   // thermal centre and its slow drift target
        r: 26 + Math.random() * 18,
        a: Math.random() * Math.PI * 2,
        w: 0.26 + Math.random() * 0.1,
        baseY: terrainHeight(h0.x, h0.z) + 46 + Math.random() * 24,
        y: 0, phase: Math.random() * 6,
        flapT: 2 + Math.random() * 3,
        stoop: 0, stoopT: 24 + Math.random() * 30,
        lookT: 0, looked: false,
        driftT: 30 + Math.random() * 40,
      };
      h.y = h.baseY;
      this.list.push(h);
    }
    this.onLook = null;    // the hawk has come down to look at the rider
    this.onStoop = null;   // a stoop passed near enough to hear
  }

  update(dt, t, riderPos, riderSpeed, sunY, bad) {
    const day = sunY > -0.02 && !bad;
    for (const h of this.list) {
      h.g.visible = day;
      if (!day) continue;
      // the thermal wanders; the hawk follows it at a drifting pace
      h.driftT -= dt;
      if (h.driftT <= 0) {
        h.driftT = 45 + Math.random() * 45;
        h.tx = h.cx + (Math.random() - 0.5) * 70;
        h.tz = h.cz + (Math.random() - 0.5) * 70;
      }
      h.cx += (h.tx - h.cx) * Math.min(1, dt * 0.02);
      h.cz += (h.tz - h.cz) * Math.min(1, dt * 0.02);

      // curiosity: the rider stands still under the circuit — the hawk notices
      const dc = Math.hypot(riderPos.x - h.cx, riderPos.z - h.cz);
      if (dc < 30 && riderSpeed < 1.5) h.lookT += dt; else h.lookT = Math.max(0, h.lookT - dt * 1.5);
      const curious = h.lookT > 2.5;
      if (curious && !h.looked && h.stoop <= 0) {
        h.looked = true;
        if (this.onLook) this.onLook(dc);
      }

      // now and then, a stoop: fold, dive, pull out
      if (h.stoop > 0) h.stoop -= dt;
      else {
        h.stoopT -= dt;
        if (h.stoopT <= 0 && !curious) {
          h.stoop = 4.5;
          h.stoopT = 34 + Math.random() * 40;
          if (this.onStoop && dc < 90) this.onStoop();
        }
      }
      const dive = h.stoop > 0 ? Math.sin((1 - h.stoop / 4.5) * Math.PI) : 0;

      // altitude: the breathing circuit, or the slow descent to look, or the stoop's dive
      const gy = terrainHeight(h.cx, h.cz);
      // clearance: a thermal wandering onto a rise must not put a wing in it —
      // the circuit altitude respects the highest ground on the circle, not just
      // the centre
      let edge = gy;
      edge = Math.max(edge, terrainHeight(h.cx + h.r, h.cz), terrainHeight(h.cx - h.r, h.cz),
                      terrainHeight(h.cx, h.cz + h.r), terrainHeight(h.cx, h.cz - h.r));
      const cruise = Math.max(h.baseY, edge + 28);
      let targetY = cruise + Math.sin(t * 0.5 + h.phase) * 0.8;
      if (curious) targetY = Math.max(gy + 24, edge + 16);
      if (dive > 0) targetY = cruise - (cruise - (gy + 9)) * dive;
      h.y += (targetY - h.y) * Math.min(1, dt * (dive > 0 ? 2.2 : curious ? 0.4 : 0.6));

      // the circuit: radius and speed tighten through the dive; the circle slows when curious
      h.a += h.w * h.s * (curious ? 0.7 : 1) * (1 + 1.9 * dive) * dt;
      const rEff = h.r * (1 - 0.62 * dive);
      h.g.position.set(h.cx + Math.cos(h.a) * rEff, h.y, h.cz + Math.sin(h.a) * rEff);
      // heading along the tangent; bank into the turn; nose follows the dive
      const fx = -Math.sin(h.a) * h.s, fz = Math.cos(h.a) * h.s;
      h.g.rotation.y = Math.atan2(fx, fz);
      h.g.rotation.z = 0.42 * h.s * (1 - 0.5 * dive);
      h.g.rotation.x = dive > 0 ? 0.55 * Math.cos((1 - h.stoop / 4.5) * Math.PI) : 0.04;

      // wings: flap in bursts, then hold the glide; tuck straight for the stoop
      if (dive > 0.15) {
        h.wingL.rotation.z = -0.06; h.wingR.rotation.z = 0.06;
      } else if (h.flapT > 0) {
        h.flapT -= dt;
        const f = Math.sin(t * 8.5 + h.phase) * 0.55;
        h.wingL.rotation.z = -f; h.wingR.rotation.z = f;
      } else {
        const sway = Math.sin(t * 0.9 + h.phase) * 0.02;
        h.wingL.rotation.z = -0.1 + sway; h.wingR.rotation.z = 0.1 - sway;
        if (h.flapT < -4) h.flapT = 1.6 + Math.random() * 2.6;   // resume flapping after a long glide
      }
    }
  }
}

// ---------- Ambient music: a quiet pad that follows the sun ----------
// Slow-swelling chords from two progressions — warmer by day, lower and darker
// at night — crossfading every 20-28 s. Toggled with L. Deliberately tiny
// against the SFX: presence, not a soundtrack.
class AmbientMusic {
  constructor(audio) {
    this.audio = audio;
    this.on = true;
    this.playing = false;
    this.acc = 0;
    this.mood = 'day';
    this.current = null;
    this.progs = {
      day: [
        [261.63, 329.63, 392.00],   // C
        [220.00, 261.63, 329.63],   // Am
        [174.61, 220.00, 261.63],   // F
        [196.00, 246.94, 293.66]    // G
      ],
      night: [
        [146.83, 174.61, 220.00],   // Dm
        [116.54, 146.83, 174.61],   // Bb
        [130.81, 164.81, 196.00],   // C
        [110.00, 130.81, 164.81]    // Am, low
      ]
    };
    this.idx = { day: 0, night: 0 };
  }

  begin() {
    if (this.playing) return;
    this.playing = true;
    this.acc = 0.1;
  }

  stop(fade = 2.5) {
    this.playing = false;
    if (this.current && this.audio.ctx) {
      const t = this.audio.ctx.currentTime;
      const bus = this.current;
      const g = bus.gain;
      g.cancelScheduledValues(t);
      g.setValueAtTime(Math.max(0.0001, g.value), t);
      g.exponentialRampToValueAtTime(0.0001, t + fade);
      this.current = null;
      setTimeout(() => { try { bus.disconnect(); } catch (e) {} }, (fade + 0.5) * 1000);
    }
  }

  toggle() {
    this.on = !this.on;
    if (this.on) this.begin(); else this.stop();
    return this.on;
  }

  update(dt, nightFactor) {
    const a = this.audio;
    if (!this.on || !a || !a.ctx || !a.enabled) return;
    if (!this.playing) { this.begin(); return; }   // waits for the audio context, then starts softly
    this.mood = nightFactor > 0.5 ? 'night' : 'day';
    this.acc -= dt;
    if (this.acc <= 0) {
      this.acc = 20 + Math.random() * 8;
      this.playChord(this.mood);
    }
  }

  playChord(mood) {
    const a = this.audio;
    const ctx = a.ctx;
    const t = ctx.currentTime;
    const dur = 27;
    const freqs = this.progs[mood][this.idx[mood] % this.progs[mood].length];
    this.idx[mood]++;
    // fade the previous chord out under this one
    if (this.current) {
      const old = this.current;
      const og = old.gain;
      og.cancelScheduledValues(t);
      og.setValueAtTime(Math.max(0.0001, og.value), t);
      og.exponentialRampToValueAtTime(0.0001, t + 5);
      setTimeout(() => { try { old.disconnect(); } catch (e) {} }, 6000);
    }
    const bus = ctx.createGain();
    const level = mood === 'night' ? 0.055 : 0.045;
    bus.gain.setValueAtTime(0.0001, t);
    bus.gain.exponentialRampToValueAtTime(level, t + 5);        // slow swell in
    bus.gain.setValueAtTime(level, t + dur - 6);
    bus.gain.exponentialRampToValueAtTime(0.0001, t + dur);     // and out
    bus.connect(a.master);
    freqs.forEach((f, i) => {
      const o = ctx.createOscillator();
      o.type = 'sine';
      o.frequency.value = f;
      const g = ctx.createGain();
      g.gain.value = i === 0 ? 0.5 : 0.38;
      o.connect(g).connect(bus);
      o.start(t); o.stop(t + dur + 0.5);
      if (i === 1) {
        // a warm triangle ghost an octave up on the middle voice
        const o2 = ctx.createOscillator();
        o2.type = 'triangle';
        o2.frequency.value = f * 2;
        const g2 = ctx.createGain();
        g2.gain.value = 0.06;
        o2.connect(g2).connect(bus);
        o2.start(t); o2.stop(t + dur + 0.5);
      }
    });
    this.current = bus;
  }
}

// ---------- Shooting stars ----------
class ShootingStars {
  constructor(scene) {
    this.star = new THREE.Mesh(
      new THREE.SphereGeometry(1.6, 6, 6),
      new THREE.MeshBasicMaterial({ color: 0xfff8e0, transparent: true, opacity: 0, fog: false })
    );
    this.trail = new THREE.Mesh(
      new THREE.CylinderGeometry(0.5, 0.05, 40, 5),
      new THREE.MeshBasicMaterial({ color: 0xcfe0ff, transparent: true, opacity: 0, fog: false })
    );
    this.group = new THREE.Group();
    this.group.add(this.star, this.trail);
    scene.add(this.group);
    this.timer = 4 + Math.random() * 8;
    this.active = false;
    this.life = 0;
  }

  update(dt, nightFactor) {
    if (!this.active) {
      this.timer -= dt;
      if (this.timer <= 0 && nightFactor > 0.5) {
        // launch
        this.active = true; this.life = 1.6;
        const a = Math.random() * Math.PI * 2;
        this.group.position.set(Math.cos(a) * 500, 500 + Math.random() * 200, Math.sin(a) * 500 - 300);
        this.dir = new THREE.Vector3((Math.random() - 0.5) * 2, -0.7 - Math.random() * 0.5, (Math.random() - 0.5) * 2).normalize();
        this.timer = 6 + Math.random() * 14;
      }
      return;
    }
    this.life -= dt;
    if (this.life <= 0) { this.active = false; this.star.material.opacity = 0; this.trail.material.opacity = 0; return; }
    const fade = Math.min(1, this.life * 2);
    this.star.material.opacity = fade;
    this.trail.material.opacity = fade * 0.5;
    this.group.position.addScaledVector(this.dir, 380 * dt);
    // orient trail along direction
    this.trail.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), this.dir);
    this.trail.position.copy(this.dir).multiplyScalar(-20);
  }
}

// ---------- The Comet: a rare night visitor with a long glowing tail ----------
class Comet {
  constructor(scene) {
    this.group = new THREE.Group();
    // head: bright core + soft additive glow, placed far out at sky distance like the moon
    this.head = new THREE.Mesh(new THREE.SphereGeometry(6, 8, 6),
      new THREE.MeshBasicMaterial({ color: 0xeaf4ff, fog: false }));
    this.glow = new THREE.Mesh(new THREE.SphereGeometry(14, 8, 6),
      new THREE.MeshBasicMaterial({ color: 0x88c8ff, transparent: true, opacity: 0.35, fog: false, depthWrite: false, blending: THREE.AdditiveBlending }));
    this.group.add(this.head, this.glow);
    this.group.visible = false;
    scene.add(this.group);

    // tail: a trail of additive points that fade to black (invisible) along their length
    this.N = 90;
    this.hist = [];
    const pos = new Float32Array(this.N * 3);
    const col = new Float32Array(this.N * 3);
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    geo.setAttribute('color', new THREE.BufferAttribute(col, 3));
    this.mat = new THREE.PointsMaterial({
      size: 2.6, vertexColors: true, transparent: true, opacity: 0.95,
      depthWrite: false, blending: THREE.AdditiveBlending, sizeAttenuation: false, fog: false, alphaMap: makeShadowTexture()
    });
    this.points = new THREE.Points(geo, this.mat);
    this.points.frustumCulled = false;
    this.points.visible = false;
    scene.add(this.points);

    this.state = 'idle';       // idle | flying | fading
    this.t = 0;
    this.dur = 26;
    this.p0 = new THREE.Vector3(); this.p1 = new THREE.Vector3(); this.p2 = new THREE.Vector3();
    this.startedFired = false;
  }

  launch() {
    if (this.state !== 'idle') return false;
    // rise in the east-ish, arc overhead, set in the west-ish — azimuth randomized each time
    const a = Math.random() * Math.PI * 2;
    const R = 820;
    this.p0.set(Math.cos(a) * R, 40, Math.sin(a) * R);
    this.p2.set(Math.cos(a + Math.PI) * R, 60, Math.sin(a + Math.PI) * R);
    // apex high over the middle, biased to one side so it crosses the zenith region
    this.p1.set((this.p0.x + this.p2.x) * 0.5 + (Math.random() - 0.5) * 200, 480, (this.p0.z + this.p2.z) * 0.5 + (Math.random() - 0.5) * 200);
    this.t = 0;
    this.state = 'flying';
    this.startedFired = false;
    // pre-fill the trail at the start point so it doesn't streak in from nowhere
    this.hist = [];
    for (let i = 0; i < this.N; i++) this.hist.push(this.p0.clone());
    this.group.visible = true;
    this.points.visible = true;
    return true;
  }

  // returns 'started' on the first frame of a launch (for toast/achievement), else null
  update(dt, nightFactor) {
    if (this.state === 'idle') return null;
    // day or storm swallows it
    if (nightFactor < 0.25 && this.state === 'flying') { this.end(); return null; }
    this.t += dt / this.dur;
    if (this.t >= 1) { this.state = 'fading'; }
    const t = Math.min(1, this.t);
    // quadratic bezier
    const it = 1 - t;
    const x = it * it * this.p0.x + 2 * it * t * this.p1.x + t * t * this.p2.x;
    const y = it * it * this.p0.y + 2 * it * t * this.p1.y + t * t * this.p2.y;
    const z = it * it * this.p0.z + 2 * it * t * this.p1.z + t * t * this.p2.z;
    this.group.position.set(x, y, z);

    // fade in at rise, fade out at the end of the arc
    let vis = 1;
    if (t < 0.08) vis = t / 0.08;
    if (this.state === 'fading') vis = Math.max(0, 1 - (this.t - 1) * this.dur / 3);
    this.glow.material.opacity = 0.35 * vis;
    this.head.material.opacity = vis;
    this.head.material.transparent = true;

    // trail history + per-point fade colors
    this.hist.unshift(new THREE.Vector3(x, y, z));
    if (this.hist.length > this.N) this.hist.pop();
    const pos = this.points.geometry.attributes.position.array;
    const col = this.points.geometry.attributes.color.array;
    for (let i = 0; i < this.N; i++) {
      const h = this.hist[Math.min(i, this.hist.length - 1)];
      pos[i * 3] = h.x; pos[i * 3 + 1] = h.y; pos[i * 3 + 2] = h.z;
      const b = Math.pow(1 - i / this.N, 1.7) * vis;
      col[i * 3] = 0.62 * b; col[i * 3 + 1] = 0.8 * b; col[i * 3 + 2] = 1.0 * b;
    }
    this.points.geometry.attributes.position.needsUpdate = true;
    this.points.geometry.attributes.color.needsUpdate = true;

    if (!this.startedFired && this.state === 'flying' && t > 0.02) {
      this.startedFired = true;
      return 'started';
    }
    if (this.state === 'fading' && vis <= 0) this.end();
    return null;
  }

  end() {
    this.state = 'idle';
    this.group.visible = false;
    this.points.visible = false;
  }
}

// ---------- Motes: sunlit pollen & dust drifting in the living air (day only) ----------
class Motes {
  constructor(scene, count = 320) {
    this.count = count;
    this.pos = new Float32Array(count * 3);
    this.seeds = [];
    for (let i = 0; i < count; i++) {
      this.seeds.push({
        vx: (Math.random() - 0.5) * 0.5,
        vy: 0.08 + Math.random() * 0.22,
        vz: (Math.random() - 0.5) * 0.5,
        phase: Math.random() * Math.PI * 2,
        swayAmp: 0.3 + Math.random() * 0.7
      });
      this.pos[i * 3] = (Math.random() - 0.5) * 70;
      this.pos[i * 3 + 1] = Math.random() * 14;
      this.pos[i * 3 + 2] = (Math.random() - 0.5) * 70;
    }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(this.pos, 3));
    this.mat = new THREE.PointsMaterial({
      color: 0xfff2cc, size: 0.16, transparent: true, opacity: 0,
      depthWrite: false, blending: THREE.AdditiveBlending, alphaMap: makeShadowTexture()
    });
    this.points = new THREE.Points(geo, this.mat);
    this.points.frustumCulled = false;
    scene.add(this.points);
    this.geo = geo;
    this.inited = false;
  }

  // dayLight: 0 at night → 1 high noon. Motes fade in with the sun and ride the air around the player.
  update(dt, t, playerPos, dayLight) {
    const target = Math.max(0, Math.min(1, dayLight - 0.15)) * 0.5;
    this.mat.opacity += (target - this.mat.opacity) * Math.min(1, dt * 2);
    this.points.visible = this.mat.opacity > 0.01;
    if (!this.points.visible) return;

    // first frame after becoming visible: center the cloud on the player
    if (!this.inited) {
      for (let i = 0; i < this.count; i++) {
        this.pos[i * 3] = playerPos.x + (Math.random() - 0.5) * 70;
        this.pos[i * 3 + 1] = playerPos.y + Math.random() * 12;
        this.pos[i * 3 + 2] = playerPos.z + (Math.random() - 0.5) * 70;
      }
      this.inited = true;
    }
    const R = 35;   // wrap radius around the player
    for (let i = 0; i < this.count; i++) {
      const s = this.seeds[i];
      this.pos[i * 3] += (s.vx + Math.sin(t * 0.6 + s.phase) * s.swayAmp * 0.4) * dt;
      this.pos[i * 3 + 1] += s.vy * dt;
      this.pos[i * 3 + 2] += (s.vz + Math.cos(t * 0.5 + s.phase * 1.3) * s.swayAmp * 0.4) * dt;
      // gentle wrap so the cloud always surrounds the rider
      let dx = this.pos[i * 3] - playerPos.x;
      let dz = this.pos[i * 3 + 2] - playerPos.z;
      if (dx > R) this.pos[i * 3] -= R * 2; else if (dx < -R) this.pos[i * 3] += R * 2;
      if (dz > R) this.pos[i * 3 + 2] -= R * 2; else if (dz < -R) this.pos[i * 3 + 2] += R * 2;
      const dy = this.pos[i * 3 + 1] - playerPos.y;
      if (dy > 14) this.pos[i * 3 + 1] -= 14; else if (dy < -2) this.pos[i * 3 + 1] += 14;
    }
    this.geo.attributes.position.needsUpdate = true;
  }
}

// ---------- Campfire (particle fire + light) ----------
function buildCampfires(scene) {
  const spots = [
    { x: 45, z: 295 },     // village green
    { x: -160, z: 75 },    // wolfwood clearing near Mara
    { x: 205, z: 195 }     // by the blue spring
  ];
  const fires = [];
  const fireColor = new THREE.Color(0xff8830);
  const emberColor = new THREE.Color(0xffcc60);
  for (const s of spots) {
    const y = terrainHeight(s.x, s.z);
    // stone ring
    const ringMat = new THREE.MeshLambertMaterial({ color: 0x6e6a63 });
    for (let i = 0; i < 8; i++) {
      const a = (i / 8) * Math.PI * 2;
      const stone = new THREE.Mesh(new THREE.DodecahedronGeometry(0.45, 0), ringMat);
      stone.position.set(s.x + Math.cos(a) * 1.3, y + 0.2, s.z + Math.sin(a) * 1.3);
      scene.add(stone);
    }
    // logs
    const logMat = new THREE.MeshLambertMaterial({ color: 0x4a3220 });
    for (let i = 0; i < 3; i++) {
      const log = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.18, 1.6, 5), logMat);
      log.position.set(s.x, y + 0.25, s.z);
      log.rotation.z = Math.PI / 2;
      log.rotation.y = (i / 3) * Math.PI;
      scene.add(log);
    }
    const light = new THREE.PointLight(0xff8830, 1.6, 26);
    light.position.set(s.x, y + 1.4, s.z);
    scene.add(light);
    fires.push({ x: s.x, z: s.z, y, light, emitAcc: 0 });
  }
  return { fires, fireColor, emberColor };
}

function updateCampfires(campsys, particles, dt, nightFactor) {
  const t = performance.now() * 0.001;
  for (const f of campsys.fires) {
    // flicker
    f.light.intensity = (nightFactor > 0.3 ? 2.2 : 1.2) + Math.sin(t * 9 + f.x) * 0.35 + Math.sin(t * 23 + f.z) * 0.2;
    // emit flames
    f.emitAcc += dt * 26;
    while (f.emitAcc >= 1) {
      f.emitAcc -= 1;
      const c = Math.random() < 0.7 ? campsys.fireColor : campsys.emberColor;
      particles.emit(
        f.x + (Math.random() - 0.5) * 0.7, f.y + 0.4, f.z + (Math.random() - 0.5) * 0.7,
        (Math.random() - 0.5) * 0.5, 1.6 + Math.random() * 1.6, (Math.random() - 0.5) * 0.5,
        c, 0.5 + Math.random() * 0.5, -0.5);   // negative gravity = rising
    }
  }
}

// ---------- Storm: lightning flashes + heavy rain ----------
class Storm {
  constructor(scene) {
    this.light = new THREE.DirectionalLight(0xd8e8ff, 0);
    this.light.position.set(100, 400, -100);
    scene.add(this.light);
    this.timer = 4 + Math.random() * 8;
    this.flashT = 0;
    this.active = false;
    this.calm = false;   // calm skies: soft decay instead of the strobe flicker
  }

  // intensity 0..1 driven by weather (rain) — storms roll in and out
  update(dt, rainIntensity, onThunder) {
    if (rainIntensity > 0.5) {
      if (!this.active && Math.random() < dt * 0.08) this.active = true;
    } else if (rainIntensity < 0.2) {
      this.active = false;
    }

    if (this.active) {
      this.timer -= dt;
      if (this.timer <= 0) {
        this.timer = 5 + Math.random() * 12;
        this.flashT = 0.35;   // seconds of flicker
        if (onThunder) onThunder();
      }
    }

    if (this.flashT > 0) {
      this.flashT -= dt;
      // the double-strike flicker is a ~9 Hz full-scene strobe — real lightning,
      // but not for every eye. Calm skies trades the flicker for one soft
      // decaying glow: the strike still reads, the scene stops stuttering.
      const t = this.flashT;
      this.light.intensity = this.calm
        ? Math.pow(t / 0.35, 1.6) * 2.4
        : (Math.sin(t * 60) > 0 ? 1 : 0.3) * (t / 0.35) * 2.4;
    } else {
      this.light.intensity = 0;
    }
  }
}

// ---------- Ducks on the river ----------
// ---------- Butterfly (daytime meadow wildlife) ----------
class Butterflies {
  constructor(scene, count = 14) {
    this.items = [];
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.Float32BufferAttribute([0,0,0, 0.5,0.3,0.15, 0.45,0,-0.2], 3));
    const palette = [0xf5d998, 0xe86a8a, 0x9ab8e8, 0xffffff, 0xe8a04a];
    for (let i = 0; i < count; i++) {
      const mat = new THREE.MeshBasicMaterial({ color: palette[i % palette.length], side: THREE.DoubleSide, transparent: true, opacity: 0 });
      const g = new THREE.Group();
      const w1 = new THREE.Mesh(geo, mat);
      const w2 = new THREE.Mesh(geo, mat);
      w2.scale.x = -1;
      g.add(w1, w2);
      // cluster over the meadow and village gardens
      const cx = Math.random() < 0.7 ? 60 : 0, cz = Math.random() < 0.7 ? 220 : 290;
      const x = cx + (Math.random() - 0.5) * 80, z = cz + (Math.random() - 0.5) * 80;
      g.position.set(x, terrainHeight(x, z) + 1 + Math.random() * 1.5, z);
      scene.add(g);
      this.items.push({ group: g, wings: [w1, w2], mat, home: { x, z }, phase: Math.random() * 10, speed: 0.6 + Math.random() * 0.8,
        state: 'fly', fleeT: 0, landT: 0, ox: 0, oy: 0, oz: 0, ax: 0, az: 0 });
    }
    this.stillT = 0;
    this.coolT = 0;
    this.landed = null;
    this.onLand = null;
    this.onLift = null;
  }

  update(dt, dayLight, seasonOk = true, riderPos = null, riderSpeed = 0) {
    const vis = seasonOk ? Math.max(0, dayLight - 0.25) * 1.4 : 0;   // only by day, warm seasons only
    const t = performance.now() * 0.001;
    if (riderPos && riderSpeed < 0.4) this.stillT += dt; else this.stillT = 0;
    this.coolT = Math.max(0, this.coolT - dt);
    for (const b of this.items) {
      b.mat.opacity = vis;
      b.group.visible = vis > 0.03;
      if (!b.group.visible) continue;
      if (b.state === 'land' && riderPos) {
        // perch on the hat brim: ease in from wherever it was, wings breathing open and shut
        b.landT -= dt;
        const p = b.group.position;
        p.lerp(_bflyHat.copy(riderPos).add(_bflyUp.set(0.16, 1.74, 0.1)), Math.min(1, dt * 2.5));
        const br = 0.3 + Math.sin(t * 1.15 + b.phase) * 0.24;
        b.wings[0].rotation.y = br;
        b.wings[1].rotation.y = -br;
        b.group.rotation.y = t * 0.12 + b.phase;
        if (b.landT <= 0) {
          b.state = 'fly'; b.ox = b.oy = b.oz = 0;
          this.coolT = 10; this.landed = null;
          if (this.onLift) this.onLift();
        }
        continue;
      }
      // a gallop within five metres scatters them: climb and drift away
      if (riderPos && riderSpeed > 3 && b.fleeT <= 0) {
        const dx = b.group.position.x - riderPos.x, dz = b.group.position.z - riderPos.z;
        const dl = Math.hypot(dx, dz);
        if (dl < 5 && dl > 0.01) { b.fleeT = 1.6; b.ax = dx / dl; b.az = dz / dl; }
      }
      if (b.fleeT > 0) {
        b.fleeT -= dt;
        b.ox += b.ax * 9 * dt; b.oz += b.az * 9 * dt; b.oy += 3.2 * dt;
      } else {
        const k = Math.exp(-dt * 0.9);
        b.ox *= k; b.oy *= k; b.oz *= k;
      }
      // flutter around home, plus any scatter offset
      b.group.position.x = b.home.x + Math.sin(t * b.speed + b.phase) * 6 + Math.sin(t * 2.3 + b.phase) * 1.5 + b.ox;
      b.group.position.z = b.home.z + Math.cos(t * b.speed * 0.8 + b.phase) * 6 + b.oz;
      b.group.position.y = terrainHeight(b.group.position.x, b.group.position.z) + 1.2 + Math.sin(t * 3 + b.phase) * 0.5 + b.oy;
      b.group.rotation.y = t * b.speed + b.phase;
      const flap = Math.sin(t * 18 + b.phase) * 0.9;
      b.wings[0].rotation.y = flap;
      b.wings[1].rotation.y = -flap;
    }
    // stillness in the meadow: the nearest wing decides the rider is a flower
    if (!this.landed && this.coolT <= 0 && this.stillT > 6 && riderPos && riderSpeed < 0.4) {
      let best = null, bd = 14;
      for (const b of this.items) {
        if (!b.group.visible || b.state !== 'fly') continue;
        const d = b.group.position.distanceTo(riderPos);
        if (d < bd) { bd = d; best = b; }
      }
      if (best) { best.state = 'land'; best.landT = 7 + Math.random() * 3; this.landed = best; if (this.onLand) this.onLand(); }
    }
  }
}
const _bflyHat = new THREE.Vector3();
const _bflyUp = new THREE.Vector3();

// ---------- Gossamer: spiders' balloons drifting in first-light air ----------
// One draw call: additive points with per-particle colour, so a silk glints
// only when its own sine says so. The field is local — particles outside the
// ring are reseeded around the rider, so the phenomenon is findable anywhere
// in the warm seasons, but only while the sun sits low (the dawn window).
class Gossamer {
  constructor(scene, count = 60) {
    this.pos = new Float32Array(count * 3);
    this.col = new Float32Array(count * 3);
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(this.pos, 3));
    geo.setAttribute('color', new THREE.BufferAttribute(this.col, 3));
    // soft round sprite: a bare PointsMaterial draws square pixels, and silk
    // that glints as squares reads as dust on the lens, not as light
    const cv = document.createElement('canvas');
    cv.width = cv.height = 32;
    const cx = cv.getContext('2d');
    const grad = cx.createRadialGradient(16, 16, 0, 16, 16, 16);
    grad.addColorStop(0, 'rgba(255,255,255,1)');
    grad.addColorStop(0.4, 'rgba(255,255,255,0.55)');
    grad.addColorStop(1, 'rgba(255,255,255,0)');
    cx.fillStyle = grad;
    cx.fillRect(0, 0, 32, 32);
    const mat = new THREE.PointsMaterial({
      size: 0.3, map: new THREE.CanvasTexture(cv), vertexColors: true, transparent: true,
      blending: THREE.AdditiveBlending, depthWrite: false, sizeAttenuation: true
    });
    this.pts = new THREE.Points(geo, mat);
    this.pts.frustumCulled = false;
    this.pts.visible = false;
    scene.add(this.pts);
    this.count = count;
    this.p = [];
    for (let i = 0; i < count; i++) this.p.push({ sp: 0.5 + Math.random() * 0.9, ph: Math.random() * 10, age: Math.random() * 50 });
    this.op = 0;
    this.witness = 0;
    this.onWitness = null;
  }
  _seed(i, rx, rz) {
    const a = Math.random() * Math.PI * 2, d = 6 + Math.random() * 34;
    const x = rx + Math.cos(a) * d, z = rz + Math.sin(a) * d;
    this.pos[i * 3] = x;
    this.pos[i * 3 + 1] = terrainHeight(x, z) + 0.4 + Math.random() * 2.6;
    this.pos[i * 3 + 2] = z;
    this.p[i].age = 0;
  }
  update(dt, t, riderPos, riderSpeed, sunY, clear, warm) {
    const target = (warm && clear && sunY > 0.02 && sunY < 0.34) ? 1 : 0;
    this.op += (target - this.op) * Math.min(1, dt * 0.4);
    this.pts.visible = this.op > 0.02;
    if (!this.pts.visible) { this.witness = 0; return; }
    for (let i = 0; i < this.count; i++) {
      const q = this.p[i];
      q.age += dt;
      this.pos[i * 3] += (0.55 + q.sp * 0.5) * dt * 1.1;               // gentle drift on the dawn air
      this.pos[i * 3 + 2] += Math.sin(t * 0.4 + q.ph) * 0.35 * dt;
      this.pos[i * 3 + 1] += Math.sin(t * q.sp + q.ph) * 0.22 * dt;
      const dx = this.pos[i * 3] - riderPos.x, dz = this.pos[i * 3 + 2] - riderPos.z;
      if (q.age > 50 || dx * dx + dz * dz > 2100) this._seed(i, riderPos.x, riderPos.z);
      const g = (0.3 + 0.7 * Math.pow(Math.max(0, Math.sin(t * 1.25 + q.ph)), 3)) * this.op;
      this.col[i * 3] = g; this.col[i * 3 + 1] = g * 0.96; this.col[i * 3 + 2] = g * 0.82;
    }
    this.pts.geometry.attributes.position.needsUpdate = true;
    this.pts.geometry.attributes.color.needsUpdate = true;
    // unhurried inside the silk: the air is shared, not outrun
    if (riderSpeed < 6) this.witness += dt; else this.witness = 0;
    if (this.witness > 5 && this.onWitness) { const f = this.onWitness; this.onWitness = null; f(); }
  }
}

// ---------- Horse tracks (fading quads behind the hooves) ----------
class Tracks {
  constructor(scene, max = 60) {
    this.max = max;
    this.cursor = 0;
    this.quads = [];
    const geo = new THREE.PlaneGeometry(0.34, 0.5);
    geo.rotateX(-Math.PI / 2);
    for (let i = 0; i < max; i++) {
      const mat = new THREE.MeshBasicMaterial({ color: 0x5a4a34, transparent: true, opacity: 0, depthWrite: false });
      const m = new THREE.Mesh(geo, mat);
      m.visible = false;
      scene.add(m);
      this.quads.push({ mesh: m, life: 0 });
    }
    this.acc = 0;
  }

  // mode: 'dirt' (brown fade) or 'snow' (white pressed-in look, lasts longer)
  stamp(x, z, heading, mode = 'dirt') {
    const q = this.quads[this.cursor];
    this.cursor = (this.cursor + 1) % this.max;
    q.mesh.position.set(x + (Math.random() - 0.5) * 0.6, terrainHeight(x, z) + 0.06, z + (Math.random() - 0.5) * 0.6);
    q.mesh.rotation.y = heading;
    q.mesh.visible = true;
    q.life = mode === 'snow' ? 14 : 6;
    q.maxLife = q.life;
    q.mode = mode;
    q.mesh.material.color.setHex(mode === 'snow' ? 0xbcc8d8 : 0x5a4a34);
    q.mesh.material.opacity = mode === 'snow' ? 0.55 : 0.4;
  }

  update(dt) {
    for (const q of this.quads) {
      if (q.life <= 0) continue;
      q.life -= dt;
      const base = q.mode === 'snow' ? 0.55 : 0.4;
      q.mesh.material.opacity = Math.max(0, (q.life / q.maxLife) * base);
      if (q.life <= 0) q.mesh.visible = false;
    }
  }
}

// ---------- Rain dripping off eaves & bridges ----------
function buildDripPoints(scene, anchors) {
  // anchors: array of {x, y, z} where water drips (eaves, bridge edges)
  const drips = [];
  const dropGeo = new THREE.SphereGeometry(0.05, 4, 4);
  const dropMat = new THREE.MeshBasicMaterial({ color: 0x9ab8d8, transparent: true, opacity: 0 });
  for (const a of anchors) {
    for (let i = 0; i < 3; i++) {
      const m = new THREE.Mesh(dropGeo, dropMat.clone());
      m.position.set(a.x + (Math.random() - 0.5) * 2, a.y, a.z + (Math.random() - 0.5) * 1);
      m.visible = false;
      scene.add(m);
      drips.push({ mesh: m, anchor: a, y: a.y, vy: 0, wait: Math.random() * 2, active: false });
    }
  }
  return drips;
}

function updateDrips(drips, dt, rainIntensity) {
  const t = performance.now() * 0.001;
  for (const d of drips) {
    if (rainIntensity < 0.2) { d.mesh.visible = false; d.active = false; continue; }
    if (!d.active) {
      d.wait -= dt * rainIntensity * 3;
      if (d.wait <= 0) {
        d.active = true;
        d.vy = 0;
        d.mesh.position.set(d.anchor.x + (Math.random() - 0.5) * 2, d.anchor.y, d.anchor.z + (Math.random() - 0.5));
        d.mesh.visible = true;
        d.mesh.material.opacity = 0.7 * rainIntensity;
        d.wait = 1 + Math.random() * 2.5;
      }
    } else {
      d.vy += 9.8 * dt;
      d.mesh.position.y -= d.vy * dt;
      d.mesh.scale.y = 1 + d.vy * 0.15;   // stretch as it falls
      if (d.mesh.position.y < d.anchor.y - 6) { d.active = false; d.mesh.visible = false; }
    }
  }
}

// ---------- Soft glow halos on bright lights (fake bloom) ----------
function buildGlowHalos(scene, lightSources) {
  // lightSources: [{pos: Vector3, color, size}]
  const halos = [];
  const geo = new THREE.SphereGeometry(1, 10, 8);
  for (const s of lightSources) {
    const mat = new THREE.MeshBasicMaterial({
      color: s.color, transparent: true, opacity: 0, depthWrite: false,
      blending: THREE.AdditiveBlending, fog: false
    });
    const m = new THREE.Mesh(geo, mat);
    m.position.copy(s.pos);
    m.scale.setScalar(s.size);
    scene.add(m);
    halos.push({ mesh: m, mat, baseSize: s.size, phase: Math.random() * 10 });
  }
  return halos;
}

function updateGlowHalos(halos, dt, nightFactor, camPos) {
  const t = performance.now() * 0.001;
  const on = Math.max(0, nightFactor - 0.1);
  for (const h of halos) {
    const pulse = 0.85 + Math.sin(t * 2 + h.phase) * 0.15;
    // a fake-bloom sphere at arm's length is a milky full-screen wash, not a
    // glow: fade each halo out as the camera moves inside it
    let near = 1;
    if (camPos) {
      const d = h.mesh.position.distanceTo(camPos);
      near = Math.min(1, Math.max(0, (d - h.baseSize * 0.5) / (h.baseSize * 2.2)));
    }
    h.mat.opacity = on * 0.35 * pulse * near;
    h.mesh.scale.setScalar(h.baseSize * (1 + Math.sin(t * 1.5 + h.phase) * 0.08));
    h.mesh.visible = on > 0.02 && near > 0.01;
  }
}

// ---------- Chimney smoke + hearth glow (Grandpa's house) ----------
function buildHearth(scene, housePos) {
  const x = housePos.x, z = housePos.z, y = housePos.y;
  // chimney on the roof
  const chimMat = new THREE.MeshLambertMaterial({ color: 0x6a5a4a });
  const chimney = new THREE.Mesh(new THREE.BoxGeometry(1, 3, 1), chimMat);
  chimney.position.set(x + 2.5, y + 8, z - 1);
  scene.add(chimney);

  // warm interior glow spilling from the windows (a soft point light inside)
  const hearthLight = new THREE.PointLight(0xff9040, 0, 16);
  hearthLight.position.set(x, y + 2.5, z);
  scene.add(hearthLight);

  return { chimneyTop: new THREE.Vector3(x + 2.5, y + 9.6, z - 1), hearthLight, smokeAcc: 0 };
}

function updateHearth(hearth, particles, dt, nightFactor) {
  // hearth glow stronger at night
  // a fire breathes: the hearth light flickers the way the window lights do
  const hflick = 0.9 + Math.sin(performance.now() * 0.0073) * 0.07 + Math.sin(performance.now() * 0.0137) * 0.05;
  hearth.hearthLight.intensity = Math.max(0, nightFactor - 0.1) * 1.4 * hflick;
  // chimney smoke puffs, more when cold/night (a fire is going)
  hearth.smokeAcc += dt;
  const rate = 0.5;   // seconds between puffs
  if (hearth.smokeAcc >= rate) {
    hearth.smokeAcc = 0;
    const col = new THREE.Color(0x9a9a9a);
    particles.emit(
      hearth.chimneyTop.x + (Math.random() - 0.5) * 0.3,
      hearth.chimneyTop.y,
      hearth.chimneyTop.z + (Math.random() - 0.5) * 0.3,
      (Math.random() - 0.5) * 0.3, 1.2 + Math.random() * 0.6, (Math.random() - 0.5) * 0.3,
      col, 2.5 + Math.random(), -0.1);
  }
}

// ---------- Village window lights (glow at dusk/night) ----------
function buildWindowLights(scene, housePositions) {
  const lights = [];
  const winMat = new THREE.MeshLambertMaterial({ color: 0x3a3226, emissive: 0x000000 });
  for (const hp of housePositions) {
    // two windows on the front face, slightly above ground
    for (const dx of [-1.4, 1.4]) {
      const win = new THREE.Mesh(new THREE.PlaneGeometry(0.9, 1.1), winMat.clone());
      win.position.set(hp.x + dx, hp.y + 2.6, hp.z + 3.55);
      scene.add(win);
      const glow = new THREE.PointLight(0xffb060, 0, 12);
      glow.position.set(hp.x + dx, hp.y + 2.6, hp.z + 4.2);
      scene.add(glow);
      lights.push({ win, glow, phase: Math.random() * 10 });
    }
  }
  return lights;
}

function updateWindowLights(lights, dt, nightFactor) {
  const t = performance.now() * 0.001;
  const on = Math.max(0, nightFactor - 0.15) * 1.2;   // fade in after dusk
  for (const w of lights) {
    // occasional flicker like real firelight
    const flick = 0.85 + Math.sin(t * 7 + w.phase) * 0.08 + Math.sin(t * 13 + w.phase * 2) * 0.05;
    w.glow.intensity = on * 1.1 * flick;
    w.win.material.emissive.setRGB(on * 0.9 * flick, on * 0.6 * flick, on * 0.25 * flick);
  }
}

// ---------- Lighthouse sweeping beam (visible at night once lit) ----------
class LighthouseBeam {
  constructor(scene, lighthouse) {
    this.lh = lighthouse;
    // a long translucent cone that rotates around the lamp
    this.pivot = new THREE.Group();
    this.pivot.position.set(lighthouse.x, lighthouse.lampY, lighthouse.z);
    scene.add(this.pivot);
    const len = 420;
    const geo = new THREE.ConeGeometry(26, len, 16, 1, true);
    geo.translate(0, -len / 2, 0);          // apex at pivot, cone hangs down
    geo.rotateX(Math.PI / 2);               // point along +z
    this.mat = new THREE.MeshBasicMaterial({
      color: 0x9ad8ff, transparent: true, opacity: 0, side: THREE.DoubleSide,
      depthWrite: false, blending: THREE.AdditiveBlending, fog: false
    });
    this.cone = new THREE.Mesh(geo, this.mat);
    this.pivot.add(this.cone);
    this.angle = 0;
  }

  update(dt, nightFactor, lit) {
    const vis = lit ? Math.max(0, nightFactor - 0.2) * 0.5 : 0;
    this.mat.opacity = vis * (0.5 + Math.sin(performance.now() * 0.001) * 0.1);
    this.pivot.visible = vis > 0.01;
    if (!this.pivot.visible) return;
    this.angle += dt * 0.5;                  // sweep
    this.pivot.rotation.y = this.angle;
    // tilt the beam slightly downward so it grazes the land
    this.cone.rotation.x = 0.12;
  }
}

// ---------- Wind chimes on village houses ----------
function buildWindChimes(scene, housePositions) {
  const chimes = [];
  const stringMat = new THREE.MeshLambertMaterial({ color: 0x8a7a5a });
  const tubeMat = new THREE.MeshLambertMaterial({ color: 0xc8a860 });
  for (const hp of housePositions) {
    const g = new THREE.Group();
    // hanging from a small bracket under the eave
    const bracket = new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.5, 0.1), stringMat);
    bracket.position.y = 0.25;
    g.add(bracket);
    const tubes = [];
    for (let i = 0; i < 4; i++) {
      const a = (i / 4) * Math.PI * 2;
      const tube = new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.04, 0.6 + i * 0.08, 5), tubeMat);
      tube.position.set(Math.cos(a) * 0.14, -0.3 - i * 0.04, Math.sin(a) * 0.14);
      g.add(tube);
      tubes.push(tube);
    }
    const clapper = new THREE.Mesh(new THREE.SphereGeometry(0.06, 5, 5), tubeMat);
    clapper.position.y = -0.55;
    g.add(clapper);
    g.position.set(hp.x, hp.y + 5.2, hp.z);
    scene.add(g);
    chimes.push({ group: g, tubes, phase: Math.random() * 10, swing: 0 });
  }
  return chimes;
}

function updateWindChimes(chimes, dt, windStrength) {
  const t = performance.now() * 0.001;
  for (const c of chimes) {
    // gentle sway driven by wind; tubes clink (small random rotation)
    c.swing += ((Math.sin(t * 1.3 + c.phase) * 0.5 + 0.5) * windStrength - c.swing) * dt * 2;
    c.group.rotation.z = Math.sin(t * 2 + c.phase) * 0.15 * (0.3 + windStrength);
    c.tubes.forEach((tube, i) => {
      tube.rotation.x = Math.sin(t * 6 + i + c.phase) * 0.1 * windStrength;
    });
  }
}

// ---------- Cold-weather breath particles ----------
function emitBreath(particles, horsePos, heading, coldLevel) {
  if (coldLevel <= 0.05) return;
  // puff from the horse's muzzle occasionally
  const mx = horsePos.x + Math.sin(heading) * 2.0;
  const mz = horsePos.z + Math.cos(heading) * 2.0;
  const my = horsePos.y + 2.6;
  const col = new THREE.Color(0xdfe8f0);
  particles.emit(mx, my, mz,
    Math.sin(heading) * 0.4 + (Math.random() - 0.5) * 0.2,
    0.3 + Math.random() * 0.2,
    Math.cos(heading) * 0.4 + (Math.random() - 0.5) * 0.2,
    col, 1.2 + Math.random() * 0.6, -0.15);
}

// ---------- Horse-tail fireflies (follow the rider at night) ----------
class TailFireflies {
  constructor(scene, count = 7) {
    this.items = [];
    const geo = new THREE.SphereGeometry(0.12, 6, 5);
    for (let i = 0; i < count; i++) {
      const mat = new THREE.MeshBasicMaterial({ color: 0xd8e878, transparent: true, opacity: 0, fog: false });
      const m = new THREE.Mesh(geo, mat);
      scene.add(m);
      this.items.push({ mesh: m, mat, phase: (i / count) * Math.PI * 2, radius: 1.2 + Math.random() * 1.4, speed: 1.5 + Math.random() });
    }
    this.light = new THREE.PointLight(0xd8e878, 0, 14);
    scene.add(this.light);
  }

  update(dt, nightFactor, horsePos, heading, speed) {
    const vis = Math.max(0, nightFactor - 0.4) * 1.6;
    const t = performance.now() * 0.001;
    this.light.intensity = vis * 0.8;
    // orbit around the horse's tail/rear
    const bx = horsePos.x - Math.sin(heading) * 2.2;
    const bz = horsePos.z - Math.cos(heading) * 2.2;
    this.light.position.set(bx, horsePos.y + 2.2, bz);
    for (const f of this.items) {
      f.mat.opacity = vis * (0.5 + Math.sin(t * 3 + f.phase) * 0.4);
      f.mesh.visible = vis > 0.03;
      if (!f.mesh.visible) continue;
      const a = t * f.speed + f.phase;
      f.mesh.position.set(
        bx + Math.cos(a) * f.radius,
        horsePos.y + 1.8 + Math.sin(t * 2 + f.phase) * 0.6,
        bz + Math.sin(a) * f.radius
      );
    }
  }
}

// ---------- Drawbridge over the river (east trail) ----------
function buildDrawbridge(scene) {
  const bz = 240;
  const cx = -10 + Math.sin(bz * 0.01) * 30;   // river center at this z (~ -1.4... compute)
  const span = 40;
  const group = new THREE.Group();
  const woodMat = new THREE.MeshLambertMaterial({ color: 0x6a5138 });
  const darkWood = new THREE.MeshLambertMaterial({ color: 0x4a3826 });
  const ironMat = new THREE.MeshLambertMaterial({ color: 0x3a3a40 });

  const deckY = WORLD.WATER_LEVEL + 3;
  // fixed approach ramps on both banks
  for (const side of [-1, 1]) {
    const xEnd = cx + side * (span / 2 + 8);
    const hEnd = terrainHeight(xEnd, bz);
    const ramp = new THREE.Mesh(new THREE.BoxGeometry(9, 0.35, 4), woodMat);
    ramp.position.set(cx + side * (span / 2 + 4), (deckY + hEnd) / 2, bz);
    ramp.rotation.z = side * Math.atan2(deckY - hEnd, 8);
    group.add(ramp);
  }

  // two lifting leaves, each hinged at its bank post
  const leaves = [];
  for (const side of [-1, 1]) {
    const hinge = new THREE.Group();
    hinge.position.set(cx + side * span / 2, deckY, bz);
    group.add(hinge);
    const leaf = new THREE.Group();
    const nPlanks = 9;
    for (let i = 0; i < nPlanks; i++) {
      const t = (i + 0.5) / nPlanks;
      const plank = new THREE.Mesh(new THREE.BoxGeometry(span / 2 / nPlanks, 0.16, 4), i % 2 ? woodMat : darkWood);
      plank.position.set(-side * (span / 2 / nPlanks) * (i + 0.5), 0, 0);
      leaf.add(plank);
    }
    // side rails
    for (const zs of [-1.9, 1.9]) {
      const rail = new THREE.Mesh(new THREE.BoxGeometry(span / 2, 0.5, 0.14), darkWood);
      rail.position.set(-side * span / 4, 0.45, zs);
      leaf.add(rail);
    }
    hinge.add(leaf);
    // hinge post + counterweight arm
    const post = new THREE.Mesh(new THREE.CylinderGeometry(0.3, 0.35, 7, 8), darkWood);
    post.position.set(cx + side * span / 2, deckY + 3, bz);
    group.add(post);
    leaves.push({ hinge, side });
  }

  scene.add(group);
  return { group, x: cx, z: bz, leaves, raised: 0, targetRaised: 0 };
}

function updateDrawbridge(bridge, dt, riderPos) {
  // raise when the rider is close (they "open" it by riding up)
  const near = riderPos && Math.hypot(riderPos.x - bridge.x, riderPos.z - bridge.z) < 26;
  bridge.targetRaised = near ? 1 : 0;
  bridge.raised += (bridge.targetRaised - bridge.raised) * Math.min(1, dt * 1.6);
  const angle = bridge.raised * 1.15;   // ~66 degrees up
  for (const l of bridge.leaves) {
    l.hinge.rotation.z = -l.side * angle;
  }
}

// ---------- Dragonflies over the Blue Spring ----------
class Dragonflies {
  constructor(scene, count = 8) {
    this.items = [];
    const bodyGeo = new THREE.CylinderGeometry(0.045, 0.03, 0.7, 5);
    bodyGeo.rotateX(Math.PI / 2);
    const wingGeo = new THREE.PlaneGeometry(0.5, 0.14);
    const palette = [0x4ac8e8, 0xe86a6a, 0x8ae84a, 0x6a8ae8];
    for (let i = 0; i < count; i++) {
      const mat = new THREE.MeshLambertMaterial({ color: palette[i % palette.length] });
      const wingMat = new THREE.MeshBasicMaterial({ color: 0xd8e8f0, transparent: true, opacity: 0.45, side: THREE.DoubleSide });
      const g = new THREE.Group();
      const body = new THREE.Mesh(bodyGeo, mat);
      g.add(body);
      const wings = [];
      for (const [wx, wz] of [[-0.22, 0.1], [0.22, 0.1], [-0.22, -0.12], [0.22, -0.12]]) {
        const w = new THREE.Mesh(wingGeo, wingMat);
        w.position.set(wx, 0.05, wz);
        g.add(w);
        wings.push(w);
      }
      const cx = 220 + (Math.random() - 0.5) * 40, cz = 180 + (Math.random() - 0.5) * 40;
      g.position.set(cx, terrainHeight(220, 180) + 1.5 + Math.random() * 2, cz);
      scene.add(g);
      this.items.push({ group: g, wings, home: { x: cx, z: cz }, phase: Math.random() * 10, speed: 1 + Math.random() * 1.4, dartT: 0 });
    }
  }

  update(dt, dayLight, seasonOk = true) {
    const vis = seasonOk ? Math.max(0, dayLight - 0.2) : 0;
    const t = performance.now() * 0.001;
    for (const d of this.items) {
      d.group.visible = vis > 0.05;
      if (!d.group.visible) continue;
      // dragonflies dart: mostly hover with sudden bursts
      d.dartT -= dt;
      if (d.dartT <= 0) {
        d.dartT = 0.4 + Math.random() * 1.6;
        d.tx = d.home.x + (Math.random() - 0.5) * 24;
        d.tz = d.home.z + (Math.random() - 0.5) * 24;
      }
      const dx = d.tx - d.group.position.x, dz = d.tz - d.group.position.z;
      const dist = Math.hypot(dx, dz);
      if (dist > 0.5) {
        const sp = Math.min(7, dist * 3);
        d.group.position.x += (dx / dist) * sp * dt;
        d.group.position.z += (dz / dist) * sp * dt;
        d.group.rotation.y = Math.atan2(dx, dz);
      }
      d.group.position.y = terrainHeight(220, 180) + 1.6 + Math.sin(t * 2.4 + d.phase) * 0.5;
      // wing blur
      const flap = Math.sin(t * 40 + d.phase) * 0.5;
      d.wings.forEach((w, i) => { w.rotation.z = (i < 2 ? 1 : -1) * (0.3 + flap * 0.4); });
    }
  }
}

// ---------- Procedural audio (WebAudio, no files) ----------
class GameAudio {
  constructor() {
    this.ctx = null;
    this.enabled = false;
    this.master = null;
    this.hoofTimer = 0;
  }

  init() {
    if (this.ctx) return;
    try {
      this.ctx = new (window.AudioContext || window.webkitAudioContext)();
      this.master = this.ctx.createGain();
      this.master.gain.value = this.vol != null ? this.vol : 0.5;
      this.master.connect(this.ctx.destination);
      this.enabled = true;
      this.startWind();
      this.startRain();
    } catch (e) { this.enabled = false; }
  }

  // continuous waterfall roar: one looping noise bed whose gain follows distance
  waterfallBed(dt, dist) {
    if (!this.ctx || !this.master) return;
    if (!this._wf) {
      const len = this.ctx.sampleRate * 2;
      const buf = this.ctx.createBuffer(1, len, this.ctx.sampleRate);
      const d = buf.getChannelData(0);
      for (let i = 0; i < len; i++) d[i] = (Math.random() * 2 - 1) * 0.6;
      const src = this.ctx.createBufferSource();
      src.buffer = buf; src.loop = true;
      const f = this.ctx.createBiquadFilter();
      f.type = 'lowpass'; f.frequency.value = 480; f.Q.value = 0.6;
      const g = this.ctx.createGain();
      g.gain.value = 0;
      src.connect(f).connect(g).connect(this.master);
      src.start();
      this._wf = g;
    }
    const target = this.enabled ? Math.max(0, 1 - dist / 110) * 0.2 : 0;
    this._wf.gain.setTargetAtTime(target, this.ctx.currentTime, 0.5);
  }

  setVolume(v) { this.vol = v; if (this.master) this.master.gain.value = v; }

  // speed-scaled wind: call every frame with current speed (m/s)
  setWind(speed, gallopping) {
    if (!this.enabled || !this.windGain) return;
    const s = Math.min(1, Math.abs(speed) / 26);
    const target = 0.04 + s * 0.16 + (gallopping ? 0.05 : 0);
    this.windGain.gain.value += (target - this.windGain.gain.value) * 0.08;
  }

  // soft looping wind noise
  startWind() {
    const len = this.ctx.sampleRate * 2;
    const buf = this.ctx.createBuffer(1, len, this.ctx.sampleRate);
    const d = buf.getChannelData(0);
    for (let i = 0; i < len; i++) d[i] = (Math.random() * 2 - 1) * 0.3;
    const src = this.ctx.createBufferSource();
    src.buffer = buf; src.loop = true;
    const filter = this.ctx.createBiquadFilter();
    filter.type = 'lowpass'; filter.frequency.value = 300;
    this.windGain = this.ctx.createGain();
    this.windGain.gain.value = 0.05;
    src.connect(filter).connect(this.windGain).connect(this.master);
    src.start();
    // slow LFO on wind volume
    const lfo = this.ctx.createOscillator();
    lfo.frequency.value = 0.13;
    const lfoGain = this.ctx.createGain();
    lfoGain.gain.value = 0.025;
    lfo.connect(lfoGain).connect(this.windGain.gain);
    lfo.start();
  }

  // rain and snow get their own voices: a bandpassed patter for rain, a high
  // airy hiss for snow. Both looped noise, gain zero until the weather asks.
  startRain() {
    const len = this.ctx.sampleRate * 2;
    const buf = this.ctx.createBuffer(1, len, this.ctx.sampleRate);
    const d = buf.getChannelData(0);
    for (let i = 0; i < len; i++) d[i] = Math.random() * 2 - 1;
    const src = this.ctx.createBufferSource();
    src.buffer = buf; src.loop = true;
    const bp = this.ctx.createBiquadFilter();
    bp.type = 'bandpass'; bp.frequency.value = 2400; bp.Q.value = 0.5;
    this.rainGain = this.ctx.createGain();
    this.rainGain.gain.value = 0;
    src.connect(bp).connect(this.rainGain).connect(this.master);
    src.start();
    const src2 = this.ctx.createBufferSource();
    src2.buffer = buf; src2.loop = true;
    const hp = this.ctx.createBiquadFilter();
    hp.type = 'highpass'; hp.frequency.value = 3800;
    this.snowGain = this.ctx.createGain();
    this.snowGain.gain.value = 0;
    src2.connect(hp).connect(this.snowGain).connect(this.master);
    src2.start();
  }

  // 0..1 levels, smoothed by the gains themselves; wind leans in for storms.
  // main.js calls this only when a rounded level actually changes.
  setWeatherAudio(rain, snow, wind) {
    if (!this.ctx || !this.rainGain) return;
    const t = this.ctx.currentTime;
    this.rainGain.gain.setTargetAtTime(rain * 0.06, t, 0.5);
    this.snowGain.gain.setTargetAtTime(snow * 0.045, t, 0.5);
    this.windGain.gain.setTargetAtTime(0.05 + wind * 0.045, t, 0.8);
  }

  // hoofbeat: filtered noise burst + low thump
  hoof(gallop, surf) {
    if (!this.enabled) return;
    const t = this.ctx.currentTime;
    const buf = this.ctx.createBuffer(1, this.ctx.sampleRate * 0.08, this.ctx.sampleRate);
    const d = buf.getChannelData(0);
    for (let i = 0; i < d.length; i++) d[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / d.length, 2);
    const src = this.ctx.createBufferSource();
    src.buffer = buf;
    // the ground answers: a hard click off the road, a muffled hush off snow
    const f = this.ctx.createBiquadFilter();
    f.type = 'lowpass';
    f.frequency.value = surf === 'road' ? 620 : surf === 'snow' ? 240 : gallop ? 500 : 350;
    const g = this.ctx.createGain();
    const vol = surf === 'snow' ? 0.7 : 1;
    g.gain.setValueAtTime((gallop ? 0.28 : 0.16) * vol, t);
    g.gain.exponentialRampToValueAtTime(0.001, t + 0.09);
    src.connect(f).connect(g).connect(this.master);
    src.start(t);
  }

  // a happy horse whinny: two rising-falling glides with a breathy overtone
  whinny() {
    if (!this.enabled) return;
    const t = this.ctx.currentTime;
    const calls = [[620, 980, 0], [700, 520, 0.34]];   // (start Hz, end Hz, delay)
    for (const [f0, f1, d] of calls) {
      const o = this.ctx.createOscillator();
      o.type = 'sawtooth';
      o.frequency.setValueAtTime(f0, t + d);
      o.frequency.exponentialRampToValueAtTime(f1, t + d + 0.26);
      const o2 = this.ctx.createOscillator();          // breathy octave-up shimmer
      o2.type = 'sine';
      o2.frequency.setValueAtTime(f0 * 2.02, t + d);
      o2.frequency.exponentialRampToValueAtTime(f1 * 2.02, t + d + 0.26);
      const f = this.ctx.createBiquadFilter();
      f.type = 'bandpass'; f.frequency.value = 900; f.Q.value = 1.2;
      const g = this.ctx.createGain();
      g.gain.setValueAtTime(0.0001, t + d);
      g.gain.exponentialRampToValueAtTime(0.14, t + d + 0.05);
      g.gain.exponentialRampToValueAtTime(0.0001, t + d + 0.32);
      const g2 = this.ctx.createGain();
      g2.gain.setValueAtTime(0.0001, t + d);
      g2.gain.exponentialRampToValueAtTime(0.04, t + d + 0.05);
      g2.gain.exponentialRampToValueAtTime(0.0001, t + d + 0.3);
      o.connect(f); o2.connect(g2); f.connect(g); g2.connect(g);
      g.connect(this.master);
      o.start(t + d); o.stop(t + d + 0.36);
      o2.start(t + d); o2.stop(t + d + 0.34);
    }
  }

  // wolf howl: a long two-part glide — rise, hold with vibrato, fall away
  // vol scales both voices — the cave's echoes return quieter each time
  howl(vol = 1) {
    if (!this.enabled) return;
    const t = this.ctx.currentTime;
    const o = this.ctx.createOscillator();
    o.type = 'sawtooth';
    // rise 280→520 Hz over 0.5 s, hold, fall to 240 by 2.1 s
    o.frequency.setValueAtTime(280, t);
    o.frequency.exponentialRampToValueAtTime(520, t + 0.5);
    o.frequency.setValueAtTime(520, t + 1.3);
    o.frequency.exponentialRampToValueAtTime(240, t + 2.1);
    // vibrato on the sustain
    const lfo = this.ctx.createOscillator();
    lfo.type = 'sine'; lfo.frequency.value = 5.5;
    const lfoG = this.ctx.createGain();
    lfoG.gain.setValueAtTime(0, t);
    lfoG.gain.linearRampToValueAtTime(14, t + 0.6);
    lfoG.gain.setValueAtTime(14, t + 1.3);
    lfoG.gain.linearRampToValueAtTime(0, t + 2.1);
    lfo.connect(lfoG); lfoG.connect(o.frequency);
    // a second voice a fifth up, quieter — the "pack" answer far off
    const o2 = this.ctx.createOscillator();
    o2.type = 'sawtooth';
    o2.frequency.setValueAtTime(420, t + 0.9);
    o2.frequency.exponentialRampToValueAtTime(780, t + 1.3);
    o2.frequency.exponentialRampToValueAtTime(360, t + 2.3);
    const f = this.ctx.createBiquadFilter();
    f.type = 'bandpass'; f.frequency.value = 700; f.Q.value = 0.8;
    const g = this.ctx.createGain();
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(0.22 * vol, t + 0.15);
    g.gain.setValueAtTime(0.22 * vol, t + 1.4);
    g.gain.exponentialRampToValueAtTime(0.0001, t + 2.3);
    const g2 = this.ctx.createGain();
    g2.gain.setValueAtTime(0.0001, t + 0.9);
    g2.gain.exponentialRampToValueAtTime(0.05 * vol, t + 1.2);
    g2.gain.exponentialRampToValueAtTime(0.0001, t + 2.3);
    o.connect(f); o2.connect(g2); f.connect(g); g2.connect(g);
    g.connect(this.master);
    o.start(t); o.stop(t + 2.4);
    lfo.start(t); lfo.stop(t + 2.2);
    o2.start(t + 0.9); o2.stop(t + 2.35);
  }

  // pickup chime: two sine blips
  chime() {
    if (!this.enabled) return;
    const t = this.ctx.currentTime;
    for (const [freq, delay] of [[880, 0], [1320, 0.09]]) {
      const o = this.ctx.createOscillator();
      o.type = 'sine'; o.frequency.value = freq;
      const g = this.ctx.createGain();
      g.gain.setValueAtTime(0.0001, t + delay);
      g.gain.exponentialRampToValueAtTime(0.18, t + delay + 0.02);
      g.gain.exponentialRampToValueAtTime(0.0001, t + delay + 0.5);
      o.connect(g).connect(this.master);
      o.start(t + delay); o.stop(t + delay + 0.55);
    }
  }

  // nicker: a soft nasal two-blip, low and warm — the horse's thank-you
  nicker() {
    if (!this.enabled) return;
    const t = this.ctx.currentTime;
    // nasal, not whistly: a sawtooth through the nose with a faster pitch
    // drop reads as a horse; the triangle read as a bird at arm's length
    for (const [f0, f1, delay] of [[300, 170, 0], [270, 150, 0.14]]) {
      const o = this.ctx.createOscillator();
      o.type = 'sawtooth';
      o.frequency.setValueAtTime(f0, t + delay);
      o.frequency.exponentialRampToValueAtTime(f1, t + delay + 0.09);
      const g = this.ctx.createGain();
      g.gain.setValueAtTime(0.0001, t + delay);
      g.gain.exponentialRampToValueAtTime(0.07, t + delay + 0.03);
      g.gain.exponentialRampToValueAtTime(0.0001, t + delay + 0.2);
      o.connect(g).connect(this.master);
      o.start(t + delay); o.stop(t + delay + 0.25);
    }
  }

  // owl call: two soft descending hoots
  hoot() {
    if (!this.enabled) return;
    const t = this.ctx.currentTime;
    for (const call of [[430, 300, 0, 0.09], [390, 270, 0.55, 0.07]]) {
      const o = this.ctx.createOscillator();
      o.type = 'sine';
      o.frequency.setValueAtTime(call[0], t + call[2]);
      o.frequency.exponentialRampToValueAtTime(call[1], t + call[2] + 0.28);
      const g = this.ctx.createGain();
      g.gain.setValueAtTime(0.0001, t + call[2]);
      g.gain.exponentialRampToValueAtTime(call[3], t + call[2] + 0.06);
      g.gain.exponentialRampToValueAtTime(0.0001, t + call[2] + 0.42);
      o.connect(g).connect(this.master);
      o.start(t + call[2]); o.stop(t + call[2] + 0.5);
    }
  }

  // hawk's scream: a thin, fierce descending whistle — faint, because it is far
  kite() {
    if (!this.enabled || !this.ctx) return;
    const t = this.ctx.currentTime;
    const o = this.ctx.createOscillator();
    o.type = 'sawtooth';
    o.frequency.setValueAtTime(1650, t);
    o.frequency.exponentialRampToValueAtTime(1050, t + 0.5);
    const f = this.ctx.createBiquadFilter();
    f.type = 'bandpass';
    f.frequency.value = 1400;
    f.Q.value = 1.2;
    const g = this.ctx.createGain();
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(0.02, t + 0.07);
    g.gain.exponentialRampToValueAtTime(0.0001, t + 0.62);
    o.connect(f); f.connect(g); g.connect(this.master);
    o.start(t); o.stop(t + 0.68);
  }

  heronCall() {
    if (!this.enabled || !this.ctx) return;
    const t = this.ctx.currentTime;
    // a low, reedy scream: sawtooth falling through a lowpass, with a thin square overtone
    const o = this.ctx.createOscillator();
    o.type = 'sawtooth';
    o.frequency.setValueAtTime(330, t);
    o.frequency.exponentialRampToValueAtTime(150, t + 0.3);
    const f = this.ctx.createBiquadFilter();
    f.type = 'lowpass';
    f.frequency.value = 1100;
    const g = this.ctx.createGain();
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(0.05, t + 0.05);
    g.gain.exponentialRampToValueAtTime(0.0001, t + 0.36);
    o.connect(f).connect(g).connect(this.master);
    o.start(t); o.stop(t + 0.4);
    const o2 = this.ctx.createOscillator();
    o2.type = 'square';
    o2.frequency.setValueAtTime(660, t + 0.05);
    o2.frequency.exponentialRampToValueAtTime(320, t + 0.3);
    const g2 = this.ctx.createGain();
    g2.gain.setValueAtTime(0.0001, t + 0.05);
    g2.gain.exponentialRampToValueAtTime(0.012, t + 0.09);
    g2.gain.exponentialRampToValueAtTime(0.0001, t + 0.32);
    o2.connect(g2).connect(this.master);
    o2.start(t + 0.05); o2.stop(t + 0.36);
  }

  seedPuff() {
    if (!this.enabled || !this.ctx) return;
    const t = this.ctx.currentTime;
    const len = Math.floor(this.ctx.sampleRate * 0.22);
    const buf = this.ctx.createBuffer(1, len, this.ctx.sampleRate);
    const d = buf.getChannelData(0);
    for (let i = 0; i < len; i++) {
      const env = Math.pow(1 - i / len, 1.8);
      d[i] = (Math.random() * 2 - 1) * env;
    }
    const src = this.ctx.createBufferSource();
    src.buffer = buf;
    const f = this.ctx.createBiquadFilter();
    f.type = 'bandpass';
    f.frequency.setValueAtTime(2400, t);
    f.frequency.exponentialRampToValueAtTime(900, t + 0.2);
    f.Q.value = 0.8;
    const g = this.ctx.createGain();
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(0.05, t + 0.02);
    g.gain.exponentialRampToValueAtTime(0.0001, t + 0.22);
    src.connect(f).connect(g).connect(this.master);
    src.start(t);
  }

  stonePlop(pitch = 1) {
    if (!this.enabled || !this.ctx) return;
    const t = this.ctx.currentTime;
    // a stone striking water: short descending plop through a lowpass
    const o = this.ctx.createOscillator();
    o.type = 'sine';
    o.frequency.setValueAtTime(700 * pitch, t);
    o.frequency.exponentialRampToValueAtTime(170 * pitch, t + 0.09);
    const f = this.ctx.createBiquadFilter();
    f.type = 'lowpass';
    f.frequency.value = 1400;
    const g = this.ctx.createGain();
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(0.085, t + 0.012);
    g.gain.exponentialRampToValueAtTime(0.0001, t + 0.17);
    o.connect(f).connect(g).connect(this.master);
    o.start(t); o.stop(t + 0.2);
  }

  clank(v = 1) {
    if (!this.enabled || !this.ctx) return;
    const t = this.ctx.currentTime;
    // iron on iron: three detuned triangles ringing out together
    for (const [f, g0] of [[1180, 0.075], [1771, 0.04], [2650, 0.02]]) {
      const o = this.ctx.createOscillator();
      o.type = 'triangle';
      o.frequency.setValueAtTime(f * v, t);
      const g = this.ctx.createGain();
      g.gain.setValueAtTime(g0, t);
      g.gain.exponentialRampToValueAtTime(0.0001, t + 0.5);
      o.connect(g).connect(this.master);
      o.start(t); o.stop(t + 0.55);
    }
  }

  thud() {
    if (!this.enabled || !this.ctx) return;
    const t = this.ctx.currentTime;
    // iron into dirt: a dull noise burst through a low lowpass
    const len = Math.floor(this.ctx.sampleRate * 0.12);
    const buf = this.ctx.createBuffer(1, len, this.ctx.sampleRate);
    const d = buf.getChannelData(0);
    for (let i = 0; i < len; i++) d[i] = (Math.random() * 2 - 1) * (1 - i / len);
    const src = this.ctx.createBufferSource();
    src.buffer = buf;
    const f = this.ctx.createBiquadFilter();
    f.type = 'lowpass';
    f.frequency.value = 320;
    const g = this.ctx.createGain();
    g.gain.setValueAtTime(0.12, t);
    g.gain.exponentialRampToValueAtTime(0.0001, t + 0.12);
    src.connect(f).connect(g).connect(this.master);
    src.start(t);
  }

  purr() {
    if (!this.enabled || !this.ctx) return;
    const t = this.ctx.currentTime;
    // a rumble: lowpassed noise with a 26 Hz amplitude wobble
    const len = Math.floor(this.ctx.sampleRate * 1.1);
    const buf = this.ctx.createBuffer(1, len, this.ctx.sampleRate);
    const d = buf.getChannelData(0);
    for (let i = 0; i < len; i++) d[i] = (Math.random() * 2 - 1) * 0.6;
    const src = this.ctx.createBufferSource();
    src.buffer = buf;
    const f = this.ctx.createBiquadFilter();
    f.type = 'lowpass';
    f.frequency.value = 240;
    const g = this.ctx.createGain();
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(0.07, t + 0.15);
    g.gain.setValueAtTime(0.07, t + 0.8);
    g.gain.exponentialRampToValueAtTime(0.0001, t + 1.1);
    const lfo = this.ctx.createOscillator();
    lfo.frequency.value = 26;
    const lfoG = this.ctx.createGain();
    lfoG.gain.value = 0.03;
    lfo.connect(lfoG).connect(g.gain);
    src.connect(f).connect(g).connect(this.master);
    src.start(t);
    lfo.start(t);
    src.stop(t + 1.15);
    lfo.stop(t + 1.15);
  }

  crowCaw() {
    if (!this.enabled || !this.ctx) return;
    const t = this.ctx.currentTime;
    // two hard caws through a bandpass — gravel, not song
    for (const caw of [[0, 620, 380, 0.045], [0.2, 580, 350, 0.038]]) {
      const o = this.ctx.createOscillator();
      o.type = 'sawtooth';
      o.frequency.setValueAtTime(caw[1], t + caw[0]);
      o.frequency.exponentialRampToValueAtTime(caw[2], t + caw[0] + 0.13);
      const f = this.ctx.createBiquadFilter();
      f.type = 'bandpass';
      f.frequency.value = 900;
      f.Q.value = 1.2;
      const g = this.ctx.createGain();
      g.gain.setValueAtTime(0.0001, t + caw[0]);
      g.gain.exponentialRampToValueAtTime(caw[3], t + caw[0] + 0.02);
      g.gain.exponentialRampToValueAtTime(0.0001, t + caw[0] + 0.16);
      o.connect(f).connect(g).connect(this.master);
      o.start(t + caw[0]); o.stop(t + caw[0] + 0.2);
    }
  }

  // rooster: cocky four-note call — two bumps, then the cheer-up
  roosterCrow() {
    if (!this.enabled || !this.ctx) return;
    const t = this.ctx.currentTime;
    const notes = [
      [0, 620, 700, 0.09],
      [0.16, 620, 680, 0.08],
      [0.34, 700, 1050, 0.12],
      [0.52, 1050, 780, 0.16]
    ];
    for (const n of notes) {
      const o = this.ctx.createOscillator();
      o.type = 'square';
      o.frequency.setValueAtTime(n[1], t + n[0]);
      o.frequency.exponentialRampToValueAtTime(n[2], t + n[0] + n[3] * 0.6);
      const f = this.ctx.createBiquadFilter();
      f.type = 'bandpass';
      f.frequency.value = 1400;
      f.Q.value = 2;
      const g = this.ctx.createGain();
      g.gain.setValueAtTime(0.0001, t + n[0]);
      g.gain.exponentialRampToValueAtTime(0.05, t + n[0] + 0.02);
      g.gain.exponentialRampToValueAtTime(0.0001, t + n[0] + n[3]);
      o.connect(f).connect(g).connect(this.master);
      o.start(t + n[0]); o.stop(t + n[0] + n[3] + 0.05);
    }
  }

  // cricket: a dry three-pulse chirp, barely there
  cricket() {
    if (!this.enabled) return;
    const t = this.ctx.currentTime;
    for (let i = 0; i < 3; i++) {
      const o = this.ctx.createOscillator();
      o.type = 'square'; o.frequency.value = 4200;
      const g = this.ctx.createGain();
      const t0 = t + i * 0.09;
      g.gain.setValueAtTime(0.0001, t0);
      g.gain.exponentialRampToValueAtTime(0.016, t0 + 0.012);
      g.gain.exponentialRampToValueAtTime(0.0001, t0 + 0.05);
      o.connect(g).connect(this.master);
      o.start(t0); o.stop(t0 + 0.06);
    }
  }

  // a frog croak: square blip gliding down with a sawtooth throat rattle
  croak(vol) {
    if (!this.enabled) return;
    const t = this.ctx.currentTime;
    const o = this.ctx.createOscillator();
    o.type = 'square';
    o.frequency.setValueAtTime(250 + Math.random() * 70, t);
    o.frequency.exponentialRampToValueAtTime(150 + Math.random() * 30, t + 0.1);
    const o2 = this.ctx.createOscillator();
    o2.type = 'sawtooth';
    o2.frequency.setValueAtTime(520, t);
    o2.frequency.exponentialRampToValueAtTime(300, t + 0.1);
    const f = this.ctx.createBiquadFilter();
    f.type = 'bandpass'; f.frequency.value = 330; f.Q.value = 2.2;
    const g = this.ctx.createGain();
    const v = 0.055 * Math.min(1.2, vol || 1);
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(v, t + 0.02);
    g.gain.exponentialRampToValueAtTime(0.0001, t + 0.16);
    o.connect(f); o2.connect(f); f.connect(g); g.connect(this.master);
    o.start(t); o2.start(t); o.stop(t + 0.18); o2.stop(t + 0.18);
  }

  // a bark: two short filtered noise bursts, the second a shade lower
  bark() {
    if (!this.enabled) return;
    const t0 = this.ctx.currentTime;
    for (const [d, f0] of [[0, 640], [0.16, 560]]) {
      const len = Math.floor(this.ctx.sampleRate * 0.09);
      const buf = this.ctx.createBuffer(1, len, this.ctx.sampleRate);
      const dta = buf.getChannelData(0);
      for (let i = 0; i < len; i++) dta[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / len, 1.6);
      const src = this.ctx.createBufferSource(); src.buffer = buf;
      const f = this.ctx.createBiquadFilter(); f.type = 'bandpass'; f.frequency.value = f0; f.Q.value = 1.6;
      const g = this.ctx.createGain();
      g.gain.setValueAtTime(0.0001, t0 + d);
      g.gain.exponentialRampToValueAtTime(0.09, t0 + d + 0.015);
      g.gain.exponentialRampToValueAtTime(0.0001, t0 + d + 0.1);
      src.connect(f).connect(g).connect(this.master);
      src.start(t0 + d);
    }
  }

  // goose honk: two descending sawtooth calls through a bright bandpass
  honk() {
    if (!this.enabled) return;
    const t = this.ctx.currentTime;
    for (const d of [0, 0.28]) {
      const o = this.ctx.createOscillator();
      o.type = 'sawtooth';
      o.frequency.setValueAtTime(620, t + d);
      o.frequency.exponentialRampToValueAtTime(360, t + d + 0.22);
      const f = this.ctx.createBiquadFilter();
      f.type = 'bandpass'; f.frequency.value = 900; f.Q.value = 1.8;
      const g = this.ctx.createGain();
      g.gain.setValueAtTime(0.0001, t + d);
      g.gain.exponentialRampToValueAtTime(0.06, t + d + 0.03);
      g.gain.exponentialRampToValueAtTime(0.0001, t + d + 0.25);
      o.connect(f); f.connect(g); g.connect(this.master);
      o.start(t + d); o.stop(t + d + 0.27);
    }
  }

  // a woodpecker knock: a dry click plus the trunk's low body resonance
  huff() {
    if (!this.enabled) return;
    const t = this.ctx.currentTime;
    const o = this.ctx.createOscillator();
    o.type = 'sawtooth';
    o.frequency.setValueAtTime(120, t);
    o.frequency.exponentialRampToValueAtTime(65, t + 0.3);
    const f = this.ctx.createBiquadFilter();
    f.type = 'lowpass'; f.frequency.value = 420; f.Q.value = 0.8;
    const g = this.ctx.createGain();
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(0.07, t + 0.05);
    g.gain.exponentialRampToValueAtTime(0.0001, t + 0.34);
    o.connect(f); f.connect(g); g.connect(this.master);
    o.start(t); o.stop(t + 0.36);
  }
  cartRattle() {
    if (!this.enabled) return;
    const t = this.ctx.currentTime;
    for (const d of [0, 0.09, 0.2]) {
      const o = this.ctx.createOscillator();
      o.type = 'square';
      o.frequency.setValueAtTime(240 - d * 300, t + d);
      const f = this.ctx.createBiquadFilter();
      f.type = 'bandpass'; f.frequency.value = 500; f.Q.value = 1.2;
      const g = this.ctx.createGain();
      g.gain.setValueAtTime(0.0001, t + d);
      g.gain.exponentialRampToValueAtTime(0.035, t + d + 0.01);
      g.gain.exponentialRampToValueAtTime(0.0001, t + d + 0.08);
      o.connect(f); f.connect(g); g.connect(this.master);
      o.start(t + d); o.stop(t + d + 0.1);
    }
  }
  woodTap() {
    if (!this.enabled) return;
    const t = this.ctx.currentTime;
    const o = this.ctx.createOscillator();
    o.type = 'square';
    o.frequency.setValueAtTime(1400, t);
    o.frequency.exponentialRampToValueAtTime(500, t + 0.04);
    const g = this.ctx.createGain();
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(0.05, t + 0.004);
    g.gain.exponentialRampToValueAtTime(0.0001, t + 0.06);
    o.connect(g); g.connect(this.master);
    o.start(t); o.stop(t + 0.08);
    const b = this.ctx.createOscillator();
    b.type = 'triangle';
    b.frequency.setValueAtTime(240, t);
    const g2 = this.ctx.createGain();
    g2.gain.setValueAtTime(0.0001, t);
    g2.gain.exponentialRampToValueAtTime(0.03, t + 0.008);
    g2.gain.exponentialRampToValueAtTime(0.0001, t + 0.12);
    b.connect(g2); g2.connect(this.master);
    b.start(t); b.stop(t + 0.14);
  }

  // a duck quack: sawtooth glide down through a nasal bandpass, doubled
  quack() {
    if (!this.enabled) return;
    const t = this.ctx.currentTime;
    for (const d of [0, 0.13]) {
      const o = this.ctx.createOscillator();
      o.type = 'sawtooth';
      o.frequency.setValueAtTime(430 + Math.random() * 40, t + d);
      o.frequency.exponentialRampToValueAtTime(240, t + d + 0.09);
      const f = this.ctx.createBiquadFilter();
      f.type = 'bandpass'; f.frequency.value = 700; f.Q.value = 3;
      const g = this.ctx.createGain();
      g.gain.setValueAtTime(0.0001, t + d);
      g.gain.exponentialRampToValueAtTime(0.05, t + d + 0.02);
      g.gain.exponentialRampToValueAtTime(0.0001, t + d + 0.11);
      o.connect(f); f.connect(g); g.connect(this.master);
      o.start(t + d); o.stop(t + d + 0.13);
    }
  }

  // dawn bird: two or three bright rising chirps
  birdChirp() {
    if (!this.enabled) return;
    const t = this.ctx.currentTime;
    const n = 2 + Math.floor(Math.random() * 2);
    for (let i = 0; i < n; i++) {
      const o = this.ctx.createOscillator();
      o.type = 'sine';
      const t0 = t + i * 0.16;
      const f0 = 2100 + Math.random() * 500;
      o.frequency.setValueAtTime(f0, t0);
      o.frequency.exponentialRampToValueAtTime(f0 * 1.4, t0 + 0.07);
      const g = this.ctx.createGain();
      g.gain.setValueAtTime(0.0001, t0);
      g.gain.exponentialRampToValueAtTime(0.03, t0 + 0.02);
      g.gain.exponentialRampToValueAtTime(0.0001, t0 + 0.11);
      o.connect(g).connect(this.master);
      o.start(t0); o.stop(t0 + 0.13);
    }
  }

  // chapter complete: rising arpeggio
  fanfare() {
    if (!this.enabled) return;
    const t = this.ctx.currentTime;
    const notes = [523, 659, 784, 1047];
    notes.forEach((freq, i) => {
      const o = this.ctx.createOscillator();
      o.type = 'triangle'; o.frequency.value = freq;
      const g = this.ctx.createGain();
      const st = t + i * 0.13;
      g.gain.setValueAtTime(0.0001, st);
      g.gain.exponentialRampToValueAtTime(0.15, st + 0.03);
      g.gain.exponentialRampToValueAtTime(0.0001, st + 0.7);
      o.connect(g).connect(this.master);
      o.start(st); o.stop(st + 0.75);
    });
  }

  // beacon ignition: deep swell
  beaconSwell() {
    if (!this.enabled) return;
    const t = this.ctx.currentTime;
    const o = this.ctx.createOscillator();
    o.type = 'sawtooth';
    o.frequency.setValueAtTime(55, t);
    o.frequency.exponentialRampToValueAtTime(110, t + 2.5);
    const f = this.ctx.createBiquadFilter();
    f.type = 'lowpass'; f.frequency.value = 400;
    const g = this.ctx.createGain();
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(0.22, t + 1.8);
    g.gain.exponentialRampToValueAtTime(0.0001, t + 4);
    o.connect(f).connect(g).connect(this.master);
    o.start(t); o.stop(t + 4.2);
  }

  // crickets: start/stop a soft chirping loop at night
  setCrickets(on) {
    if (!this.enabled) return;
    if (on && !this._cricket) {
      // two detuned square blips through a bandpass, pulsed by an LFO
      const t = this.ctx.currentTime;
      this._cricketGain = this.ctx.createGain();
      this._cricketGain.gain.value = 0;
      this._cricketGain.connect(this.master);
      const mk = (freq) => {
        const o = this.ctx.createOscillator();
        o.type = 'square'; o.frequency.value = freq;
        const f = this.ctx.createBiquadFilter();
        f.type = 'bandpass'; f.frequency.value = freq * 2; f.Q.value = 8;
        const g = this.ctx.createGain(); g.gain.value = 0.5;
        o.connect(f).connect(g).connect(this._cricketGain);
        o.start(t);
        return o;
      };
      this._cricketOscs = [mk(4200), mk(4350)];
      // chirp pulse
      const lfo = this.ctx.createOscillator();
      lfo.type = 'square'; lfo.frequency.value = 2.6;
      const lfoG = this.ctx.createGain(); lfoG.gain.value = 0.5;
      this._cricketLfo = lfo;
      lfo.connect(lfoG).connect(this._cricketGain.gain);
      lfo.start(t);
      this._cricketGain.gain.setTargetAtTime(0.012, t, 1.5);
    } else if (!on && this._cricket) {
      const t = this.ctx.currentTime;
      this._cricketGain.gain.setTargetAtTime(0, t, 0.8);
      const oscs = this._cricketOscs, lfo = this._cricketLfo, g = this._cricketGain;
      setTimeout(() => { try { oscs.forEach(o => o.stop()); lfo.stop(); g.disconnect(); } catch (e) {} }, 2500);
      this._cricket = null;
    }
    if (on) this._cricket = true;
  }

  // evening bird call: a soft descending two-note chirp
  birdCall() {
    if (!this.enabled) return;
    const t = this.ctx.currentTime;
    for (const [f0, f1, delay] of [[1800, 1200, 0], [1500, 1000, 0.18]]) {
      const o = this.ctx.createOscillator();
      o.type = 'sine';
      o.frequency.setValueAtTime(f0, t + delay);
      o.frequency.exponentialRampToValueAtTime(f1, t + delay + 0.12);
      const g = this.ctx.createGain();
      g.gain.setValueAtTime(0.0001, t + delay);
      g.gain.exponentialRampToValueAtTime(0.06, t + delay + 0.02);
      g.gain.exponentialRampToValueAtTime(0.0001, t + delay + 0.16);
      o.connect(g).connect(this.master);
      o.start(t + delay); o.stop(t + delay + 0.2);
    }
  }

  // bell toll: struck metal partials with long decay
  bell() {
    if (!this.enabled) return;
    const t = this.ctx.currentTime;
    const partials = [ [220, 0.30], [554, 0.16], [884, 0.10], [1310, 0.05] ];
    for (const [freq, vol] of partials) {
      const o = this.ctx.createOscillator();
      o.type = 'sine'; o.frequency.value = freq;
      const g = this.ctx.createGain();
      g.gain.setValueAtTime(0.0001, t);
      g.gain.exponentialRampToValueAtTime(vol, t + 0.015);
      g.gain.exponentialRampToValueAtTime(0.0001, t + 3.2);
      o.connect(g).connect(this.master);
      o.start(t); o.stop(t + 3.4);
    }
  }

  // thunder: noise burst with rumble
  thunder() {
    if (!this.enabled) return;
    const t = this.ctx.currentTime + Math.random() * 0.5;
    const len = this.ctx.sampleRate * 1.8;
    const buf = this.ctx.createBuffer(1, len, this.ctx.sampleRate);
    const d = buf.getChannelData(0);
    for (let i = 0; i < len; i++) {
      const env = Math.pow(1 - i / len, 1.5);
      d[i] = (Math.random() * 2 - 1) * env;
    }
    const src = this.ctx.createBufferSource();
    src.buffer = buf;
    const f = this.ctx.createBiquadFilter();
    f.type = 'lowpass'; f.frequency.setValueAtTime(600, t);
    f.frequency.exponentialRampToValueAtTime(80, t + 1.8);
    const g = this.ctx.createGain();
    g.gain.value = 0.4;
    src.connect(f).connect(g).connect(this.master);
    src.start(t);
  }

  // water splash: a short bright noise burst with a falling bandpass — hooves in the ford
  splash(strength = 1) {
    if (!this.enabled) return;
    const t = this.ctx.currentTime;
    const len = Math.floor(this.ctx.sampleRate * 0.35);
    const buf = this.ctx.createBuffer(1, len, this.ctx.sampleRate);
    const d = buf.getChannelData(0);
    for (let i = 0; i < len; i++) {
      const env = Math.pow(1 - i / len, 2.2);
      d[i] = (Math.random() * 2 - 1) * env;
    }
    const src = this.ctx.createBufferSource();
    src.buffer = buf;
    const f = this.ctx.createBiquadFilter();
    f.type = 'bandpass';
    f.frequency.setValueAtTime(2400 + Math.random() * 800, t);
    f.frequency.exponentialRampToValueAtTime(500, t + 0.3);
    f.Q.value = 0.7;
    const g = this.ctx.createGain();
    g.gain.setValueAtTime(0.16 * strength, t);
    g.gain.exponentialRampToValueAtTime(0.001, t + 0.35);
    src.connect(f).connect(g).connect(this.master);
    src.start(t);
  }

  // call hoofbeats based on speed; returns nothing, manages its own timer
  updateHooves(dt, speed, gallopping) {
    if (!this.enabled || Math.abs(speed) < 1) return;
    const interval = gallopping ? 0.28 : (Math.abs(speed) < 8 ? 0.62 : 0.42);
    this.hoofTimer -= dt;
    if (this.hoofTimer <= 0) {
      this.hoofTimer = interval;
      this.hoof(gallopping);
      if (gallopping) setTimeout(() => this.hoof(true), interval * 500); // double-beat gallop
    }
  }
}
// ---------- Pheasants: roadside game birds that burst when you come close ----------
class Pheasants {
  constructor(scene, spots) {
    this.onBurst = null;
    this.birds = [];
    const maleMat = new THREE.MeshLambertMaterial({ color: 0x1d4c3a });   // iridescent green
    const henMat = new THREE.MeshLambertMaterial({ color: 0x8a6a42 });
    const redMat = new THREE.MeshLambertMaterial({ color: 0xb03a2e });
    const tailMat = new THREE.MeshLambertMaterial({ color: 0xc8a06a });
    const wingMat = new THREE.MeshLambertMaterial({ color: 0x7fa88f, side: THREE.DoubleSide });
    spots.forEach((s, i) => {
      const male = i === 0;
      const bodyMat = male ? maleMat : henMat;
      const g = new THREE.Group();
      const body = new THREE.Mesh(new THREE.SphereGeometry(0.22, 8, 6), bodyMat);
      body.scale.set(0.85, 0.8, 1.5);
      body.position.y = 0.3;
      g.add(body);
      const headPivot = new THREE.Group();
      headPivot.position.set(0, 0.46, 0.28);
      g.add(headPivot);
      const head = new THREE.Mesh(new THREE.SphereGeometry(0.09, 8, 6), male ? redMat : bodyMat);
      headPivot.add(head);
      const tail = new THREE.Mesh(new THREE.BoxGeometry(0.09, 0.05, male ? 0.85 : 0.5), tailMat);
      tail.position.set(0, 0.34, -0.42);
      tail.rotation.x = 0.25;
      g.add(tail);
      const wings = [];
      for (const side of [-1, 1]) {
        const w = new THREE.Mesh(new THREE.PlaneGeometry(0.42, 0.2), wingMat);
        w.position.set(side * 0.2, 0.34, 0);
        g.add(w);
        wings.push(w);
      }
      for (const side of [-1, 1]) {
        const leg = new THREE.Mesh(new THREE.CylinderGeometry(0.015, 0.015, 0.22, 4), tailMat);
        leg.position.set(side * 0.06, 0.11, 0.02);
        g.add(leg);
      }
      g.position.set(s[0], terrainHeight(s[0], s[1]), s[1]);
      g.rotation.y = Math.random() * 6.28;
      g.scale.set(1.25, 1.25, 1.25);
      scene.add(g);
      this.birds.push({
        g, headPivot, wings, male, hx: s[0], hz: s[1],
        state: 'ground', t: 0, cd: 0, ph: Math.random() * 6.28,
        walkT: 2 + Math.random() * 4, yaw: g.rotation.y,
        from: new THREE.Vector3(), to: new THREE.Vector3()
      });
    });
  }
  update(dt, t, riderPos) {
    for (const b of this.birds) {
      b.t += dt;
      if (b.state === 'hide') {
        if (b.t > b.cd) {
          b.state = 'ground'; b.t = 0; b.g.visible = true;
          b.g.position.set(b.hx, terrainHeight(b.hx, b.hz), b.hz);
          b.yaw = Math.random() * 6.28;
        }
      } else if (b.state === 'ground') {
        b.g.position.y = terrainHeight(b.g.position.x, b.g.position.z);
        b.walkT -= dt;
        if (b.walkT <= 0) { b.walkT = 3 + Math.random() * 5; b.yaw = Math.random() * 6.28; }
        const nx = b.g.position.x + Math.sin(b.yaw) * dt * 0.5;
        const nz = b.g.position.z + Math.cos(b.yaw) * dt * 0.5;
        if (Math.hypot(nx - b.hx, nz - b.hz) < 6) { b.g.position.x = nx; b.g.position.z = nz; }
        b.headPivot.rotation.x = Math.max(0, Math.sin(t * 2.2 + b.ph)) * 0.7;   // pecking
        b.g.rotation.y = b.yaw;
        b.wings[0].rotation.z = 0; b.wings[1].rotation.z = 0;
        const d = Math.hypot(riderPos.x - b.g.position.x, riderPos.z - b.g.position.z);
        if (d < 13) {
          b.state = 'burst'; b.t = 0;
          b.from.copy(b.g.position);
          const away = Math.atan2(b.g.position.x - riderPos.x, b.g.position.z - riderPos.z);
          b.to.set(b.g.position.x + Math.sin(away) * 70, 0, b.g.position.z + Math.cos(away) * 70);
          if (this.onBurst) this.onBurst(d);
        }
      } else if (b.state === 'burst') {
        const k = Math.min(1, b.t / 2.4);
        b.g.position.x = b.from.x + (b.to.x - b.from.x) * k;
        b.g.position.z = b.from.z + (b.to.z - b.from.z) * k;
        b.g.position.y = terrainHeight(b.g.position.x, b.g.position.z) + Math.sin(k * Math.PI) * 7;
        b.g.rotation.y = Math.atan2(b.to.x - b.from.x, b.to.z - b.from.z);
        const flap = Math.sin(t * 26) * 0.9;
        b.wings[0].rotation.z = flap; b.wings[1].rotation.z = -flap;
        if (b.t >= 2.4) { b.state = 'hide'; b.t = 0; b.cd = 25 + Math.random() * 20; b.g.visible = false; }
      }
    }
  }
}

// ---------- Badgers: a sett family that works the dirt at first and last light ----------
class Badgers {
  constructor(scene, sx, sz) {
    this.onWitness = null;
    this.list = [];
    this.cd = 5;
    this.active = 0;
    const gy = terrainHeight(sx, sz);
    const dirtMat = new THREE.MeshLambertMaterial({ color: 0x8a7452 });
    const mound = new THREE.Mesh(new THREE.SphereGeometry(3.2, 10, 8), dirtMat);
    mound.scale.set(1.5, 0.55, 1.3);
    mound.position.set(sx, gy - 0.5, sz);
    scene.add(mound);
    // the mouth: a dark arch facing the open ground (south-southeast)
    const face = 0.35;
    const mx = sx + Math.sin(face) * 4.2, mz = sz + Math.cos(face) * 4.2;
    const mouth = new THREE.Mesh(new THREE.CircleGeometry(0.85, 12), new THREE.MeshBasicMaterial({ color: 0x0b0a08 }));
    mouth.position.set(mx, gy + 0.4, mz);
    mouth.rotation.y = face;
    scene.add(mouth);
    // spoil heaps: fresh dark dirt flung around the mound, each sitting on its own ground height
    const spoilMat = new THREE.MeshLambertMaterial({ color: 0x4a3d2c });
    for (let i = 0; i < 12; i++) {
      const s = new THREE.Mesh(new THREE.SphereGeometry(0.3 + Math.random() * 0.3, 6, 5), spoilMat);
      s.scale.y = 0.4;
      const a = (i / 12) * Math.PI * 2 + Math.random() * 0.4;
      const r = 3.6 + Math.random() * 2.4;
      s.position.set(sx + Math.sin(a) * r, terrainHeight(sx + Math.sin(a) * r, sz + Math.cos(a) * r) + 0.12, sz + Math.cos(a) * r);
      scene.add(s);
    }
    this.mouth = { x: mx, z: mz, y: gy };
    // mother + two cubs
    const furMat = new THREE.MeshLambertMaterial({ color: 0x8a8894 });
    const whiteMat = new THREE.MeshLambertMaterial({ color: 0xe8e4da });
    const blackMat = new THREE.MeshLambertMaterial({ color: 0x1a1a1c });
    for (let i = 0; i < 3; i++) {
      const s = i === 0 ? 0.8 : 0.45;
      const g = new THREE.Group();
      const body = new THREE.Mesh(new THREE.SphereGeometry(0.5, 10, 8), furMat);
      body.scale.set(0.8, 0.72, 1.25);
      body.position.y = 0.42;
      g.add(body);
      const headPivot = new THREE.Group();
      headPivot.position.set(0, 0.5, 0.62);
      g.add(headPivot);
      const head = new THREE.Mesh(new THREE.SphereGeometry(0.26, 10, 8), whiteMat);
      head.scale.set(0.85, 0.8, 1.15);
      headPivot.add(head);
      for (const side of [-1, 1]) {
        const stripe = new THREE.Mesh(new THREE.BoxGeometry(0.09, 0.1, 0.5), blackMat);
        stripe.position.set(side * 0.13, 0.16, -0.02);
        headPivot.add(stripe);
        const ear = new THREE.Mesh(new THREE.SphereGeometry(0.07, 6, 5), blackMat);
        ear.position.set(side * 0.16, 0.2, -0.1);
        headPivot.add(ear);
      }
      const nose = new THREE.Mesh(new THREE.SphereGeometry(0.06, 6, 5), blackMat);
      nose.position.set(0, 0.02, 0.3);
      headPivot.add(nose);
      const legs = [];
      for (const fx2 of [-1, 1]) for (const fz of [-1, 1]) {
        const leg = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.07, 0.28, 5), blackMat);
        leg.position.set(fx2 * 0.26, 0.14, fz * 0.34);
        g.add(leg);
        legs.push(leg);
      }
      g.scale.set(s, s, s);
      g.visible = false;
      scene.add(g);
      this.list.push({
        g, headPivot, legs, kid: i > 0, ph: Math.random() * 6.28,
        state: 'in', t: 0, yaw: 0,
        hx: mx + 1.5 + i * 1.1, hz: mz + (i - 1) * 1.6,
        from: new THREE.Vector3(), to: new THREE.Vector3()
      });
    }
  }
  update(dt, t, active, riderPos) {
    this.active = active;
    let allOut = 0;
    for (const b of this.list) {
      b.t += dt;
      const mouth = this.mouth;
      if (b.state === 'in') {
        if (active > 0.3) { b.cdT = (b.cdT || 0) - dt; }
        if (active > 0.3 && (b.cdT || 0) <= 0 && b.t > 0) {
          b.state = 'out'; b.t = 0; b.g.visible = true;
          b.g.position.set(mouth.x, mouth.y, mouth.z);
        }
      } else if (b.state === 'out') {
        if (active < 0.1) {   // the light goes: everyone heads home
          b.state = 'dash'; b.t = 0;
          b.from.copy(b.g.position);
          b.to.set(mouth.x, 0, mouth.z);
        } else {
          // waddle a slow loop around their patch of sett
          const r = 2.2 + (b.kid ? 0.8 : 0);
          const a = t * (b.kid ? 0.5 : 0.3) + b.ph;
          const wx = b.hx + Math.cos(a) * r, wz = b.hz + Math.sin(a) * r * 0.8;
          b.g.position.x += (wx - b.g.position.x) * Math.min(1, dt * 1.4);
          b.g.position.z += (wz - b.g.position.z) * Math.min(1, dt * 1.4);
          b.g.position.y = terrainHeight(b.g.position.x, b.g.position.z) + (b.kid ? Math.max(0, Math.sin(t * 3 + b.ph)) * 0.12 : 0);
          const dx = wx - b.g.position.x, dz = wz - b.g.position.z;
          if (dx * dx + dz * dz > 0.0004) b.yaw = Math.atan2(dx, dz);
          b.g.rotation.y = b.yaw;
          const step = Math.sin(t * 5 + b.ph);
          b.legs[0].rotation.x = step * 0.4; b.legs[3].rotation.x = step * 0.4;
          b.legs[1].rotation.x = -step * 0.4; b.legs[2].rotation.x = -step * 0.4;
          // mother digs in cycles; cubs just roll about
          const dig = b.kid ? 0 : Math.max(0, Math.sin(t * 0.35 + b.ph)) - 0.75;
          b.headPivot.rotation.x = dig > 0 ? 0.85 : Math.max(0, Math.sin(t * 1.1 + b.ph)) * 0.15;
          if (dig > 0) {
            b.g.rotation.z = Math.sin(t * 9 + b.ph) * 0.06;
            b.legs[2].rotation.x = -0.6 - Math.sin(t * 12) * 0.3;
            b.legs[3].rotation.x = -0.6 - Math.cos(t * 12) * 0.3;
          } else b.g.rotation.z = 0;
          const d = Math.hypot(riderPos.x - b.g.position.x, riderPos.z - b.g.position.z);
          if (d < 5.5) {
            b.state = 'dash'; b.t = 0;
            b.from.copy(b.g.position);
            b.to.set(mouth.x, 0, mouth.z);
          }
        }
      } else if (b.state === 'dash') {
        const k = Math.min(1, b.t / 1.1);
        b.g.position.x = b.from.x + (b.to.x - b.from.x) * k;
        b.g.position.z = b.from.z + (b.to.z - b.from.z) * k;
        b.g.position.y = terrainHeight(b.g.position.x, b.g.position.z) - k * 1.2;   // sink into the sett
        b.g.rotation.y = Math.atan2(b.to.x - b.from.x, b.to.z - b.from.z);
        if (k >= 1) { b.state = 'in'; b.t = 0; b.g.visible = false; b.cdT = 30 + Math.random() * 25; }
      }
      if (b.state === 'out') allOut++;
    }
    if (this.onWitness && allOut === this.list.length) {
      const d = Math.hypot(riderPos.x - this.mouth.x, riderPos.z - this.mouth.z);
      if (d < 34) this.onWitness(d);
    }
  }
}

// ---------- Moose: the basin's old ox and his cow, wading the marsh at first and last light ----------
class Moose {
  constructor(scene, bx, bz) {
    this.onWitness = null;
    this.list = [];
    this.active = 0;
    const hideX = bx + 6, hideZ = bz + 7;   // a reedy corner they slip into when the light goes
    const make = (bull, hx, hz, s, coat) => {
      const g = new THREE.Group();
      const mat = new THREE.MeshLambertMaterial({ color: coat });
      const body = new THREE.Mesh(new THREE.SphereGeometry(0.9, 10, 8), mat);
      body.scale.set(0.85, 0.8, 1.35);
      body.position.y = 1.35;
      g.add(body);
      const hump = new THREE.Mesh(new THREE.SphereGeometry(0.55, 8, 6), mat);
      hump.scale.set(0.8, 0.7, 1);
      hump.position.set(0, 1.85, 0.45);
      g.add(hump);
      const neck = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.3, 0.9, 8), mat);
      neck.position.set(0, 1.85, 0.85);
      neck.rotation.x = 0.5;
      g.add(neck);
      const headPivot = new THREE.Group();
      headPivot.position.set(0, 2.15, 1.25);
      g.add(headPivot);
      const head = new THREE.Mesh(new THREE.SphereGeometry(0.3, 8, 6), mat);
      head.scale.set(0.8, 0.85, 1.3);
      headPivot.add(head);
      const muzzle = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.22, 0.5), mat);
      muzzle.position.set(0, -0.08, 0.45);
      headPivot.add(muzzle);
      for (const side of [-1, 1]) {
        const ear = new THREE.Mesh(new THREE.ConeGeometry(0.08, 0.22, 5), mat);
        ear.position.set(side * 0.24, 0.22, 0.12);
        ear.rotation.z = side * 0.7;
        headPivot.add(ear);
        if (bull) {
          const beam = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.08, 0.85, 5), new THREE.MeshLambertMaterial({ color: 0xb0a080 }));
          beam.position.set(side * 0.28, 0.5, 0.05);
          beam.rotation.z = side * 0.9;
          headPivot.add(beam);
          const tine = new THREE.Mesh(new THREE.CylinderGeometry(0.045, 0.06, 0.42, 4), new THREE.MeshLambertMaterial({ color: 0xb0a080 }));
          tine.position.set(side * 0.46, 1.08, 0.05);
          tine.rotation.z = side * 0.25;
          headPivot.add(tine);
        }
      }
      const dewlap = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.3, 0.1), mat);
      dewlap.position.set(0, 1.55, 1.15);
      g.add(dewlap);
      const legs = [];
      for (const fx of [-1, 1]) for (const fz of [-1, 1]) {
        const leg = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.06, 1.15, 6), mat);
        leg.position.set(fx * 0.42, 0.57, fz * 0.72);
        g.add(leg);
        legs.push(leg);
        const hoof = new THREE.Mesh(new THREE.CylinderGeometry(0.09, 0.1, 0.12, 6), new THREE.MeshLambertMaterial({ color: 0x2a2018 }));
        hoof.position.set(fx * 0.42, 0.06, fz * 0.72);
        g.add(hoof);
      }
      const tail = new THREE.Mesh(new THREE.SphereGeometry(0.12, 6, 5), mat);
      tail.position.set(0, 1.5, -1.25);
      g.add(tail);
      g.scale.set(s, s, s);
      g.visible = false;
      scene.add(g);
      this.list.push({ g, headPivot, legs, bull, ph: Math.random() * 6.28, state: 'in', t: 0, cdT: 0, yaw: 0, hx, hz });
    };
    make(true, bx, bz, 1.15, 0x3f2e22);
    make(false, bx + 2, bz + 4, 1.0, 0x54402e);
    this.hide = { x: hideX, z: hideZ };
  }
  update(dt, t, active, riderPos) {
    this.active = active;
    let allOut = 0;
    for (const b of this.list) {
      b.t += dt;
      const g = b.g;
      if (b.state === 'in') {
        if (active > 0.3) { b.cdT -= dt; }
        if (active > 0.3 && b.cdT <= 0 && b.t > 0) {
          b.state = 'out'; b.t = 0; b.cdT = 0;
          g.visible = true;
          g.position.set(b.hx, terrainHeight(b.hx, b.hz), b.hz);
        }
      } else if (b.state === 'out') {
        if (active < 0.1) { b.state = 'leave'; b.t = 0; }
        else {
          const d = Math.hypot(riderPos.x - g.position.x, riderPos.z - g.position.z);
          // a moose does not run: it stands, looks, and decides
          b.state = d < 7 ? 'watch' : 'out';
          if (b.state === 'out') {
            const a = t * 0.06 + b.ph;
            const wx = b.hx + Math.cos(a) * 5, wz = b.hz + Math.sin(a) * 4;
            const dx = wx - g.position.x, dz = wz - g.position.z;
            const dl = Math.hypot(dx, dz) || 1;
            if (dl > 0.4) {
              g.position.x += dx / dl * dt * 0.35;
              g.position.z += dz / dl * dt * 0.35;
              b.yaw = Math.atan2(dx, dz);
            }
            g.rotation.y = b.yaw;
            g.position.y = terrainHeight(g.position.x, g.position.z) + Math.sin(t * 1.6 + b.ph) * 0.03;
            const step = Math.sin(t * 1.8 + b.ph);
            b.legs[0].rotation.x = step * 0.16; b.legs[3].rotation.x = step * 0.16;
            b.legs[1].rotation.x = -step * 0.16; b.legs[2].rotation.x = -step * 0.16;
            // graze cycle: head down into the shallow water, up again
            const graze = Math.sin(t * 0.12 + b.ph);
            b.headPivot.rotation.x = graze < -0.3 ? 0.95 : graze > 0.5 ? -0.15 : 0.4;
          }
        }
      } else if (b.state === 'watch') {
        if (active < 0.1) { b.state = 'leave'; b.t = 0; }
        else {
          const d = Math.hypot(riderPos.x - g.position.x, riderPos.z - g.position.z);
          if (d > 12) b.state = 'out';
          else {
            // stand still, head up, face the rider; the cow sidles away at close quarters
            b.yaw = Math.atan2(riderPos.x - g.position.x, riderPos.z - g.position.z);
            g.rotation.y = b.yaw;
            b.headPivot.rotation.x += (-0.45 - b.headPivot.rotation.x) * Math.min(1, dt * 2);
            for (const leg of b.legs) leg.rotation.x *= 0.9;
            if (!b.bull && d < 5) {
              const a = b.yaw + Math.PI / 2;
              g.position.x += Math.sin(a) * dt * 0.5;
              g.position.z += Math.cos(a) * dt * 0.5;
              g.position.y = terrainHeight(g.position.x, g.position.z);
            }
          }
        }
      } else if (b.state === 'leave') {
        // slip into the reedy corner and let the mist take them
        const dx = this.hide.x - g.position.x, dz = this.hide.z - g.position.z;
        const dl = Math.hypot(dx, dz) || 1;
        if (dl < 1 || b.t > 14) { b.state = 'in'; b.t = 0; b.cdT = 30 + Math.random() * 25; g.visible = false; }
        else {
          g.position.x += dx / dl * dt * 0.8;
          g.position.z += dz / dl * dt * 0.8;
          b.yaw = Math.atan2(dx, dz);
          g.rotation.y = b.yaw;
          g.position.y = terrainHeight(g.position.x, g.position.z);
        }
      }
      if (b.state === 'out' || b.state === 'watch') allOut++;
    }
    if (this.onWitness && allOut === this.list.length) {
      const d = Math.hypot(riderPos.x - this.list[0].g.position.x, riderPos.z - this.list[0].g.position.z);
      if (d < 32) this.onWitness(d);
    }
  }
}

// ---------- Lynxes: a shy pair of cliff cats that watch from the Windward Cliffs ----------
// Crepuscular like the foxes but bigger and rarer: they come out at first and last
// light, patrol the cliff tops, stare the rider down from a distance and slip away
// along the rock when you get too close. One group, two cats, four leg cylinders
// each — cheap enough for the weak GPUs the game is played on.
class Lynxes {
  constructor(scene, cx, cz) {
    this.cx = cx; this.cz = cz;
    this.list = [];
    this.onWitness = null;
    this.witnessed = false;
    this.hide = { x: cx - 9, z: cz + 7 };
    const mk = (hx, hz, s, ph) => {
      const g = new THREE.Group();
      const coat = 0xb9a894, pale = 0xd8cfc0, dark = 0x8a7a68, black = 0x14100c;
      const matC = new THREE.MeshLambertMaterial({ color: coat });
      const matP = new THREE.MeshLambertMaterial({ color: pale });
      const matD = new THREE.MeshLambertMaterial({ color: dark });
      const matB = new THREE.MeshLambertMaterial({ color: black });
      const body = new THREE.Mesh(new THREE.SphereGeometry(0.5, 10, 8), matC);
      body.scale.set(0.85, 0.8, 1.5);
      body.position.y = 0.78;
      g.add(body);
      const headPivot = new THREE.Group();
      headPivot.position.set(0, 1.02, 0.7);
      g.add(headPivot);
      const head = new THREE.Mesh(new THREE.SphereGeometry(0.26, 10, 8), matC);
      head.scale.set(1, 0.95, 0.95);
      head.position.z = 0.08;
      headPivot.add(head);
      const muz = new THREE.Mesh(new THREE.SphereGeometry(0.11, 8, 6), matP);
      muz.position.set(0, -0.06, 0.3);
      headPivot.add(muz);
      for (const sx of [-1, 1]) {
        const ear = new THREE.Mesh(new THREE.ConeGeometry(0.09, 0.22, 4), matC);
        ear.position.set(sx * 0.14, 0.24, 0.02);
        ear.rotation.x = -0.15;
        headPivot.add(ear);
        const tuft = new THREE.Mesh(new THREE.ConeGeometry(0.028, 0.13, 4), matB);
        tuft.position.set(sx * 0.14, 0.4, 0.02);
        headPivot.add(tuft);
        // the cheek ruffs that make a lynx a lynx
        const ruff = new THREE.Mesh(new THREE.ConeGeometry(0.13, 0.34, 4), matP);
        ruff.position.set(sx * 0.2, -0.02, 0.06);
        ruff.rotation.z = sx * -1.9;
        headPivot.add(ruff);
      }
      const tail = new THREE.Mesh(new THREE.ConeGeometry(0.08, 0.3, 5), matD);
      tail.position.set(0, 0.88, -0.78);
      tail.rotation.x = Math.PI / 2 * 0.9;
      g.add(tail);
      const legs = [];
      for (const [lx, lz] of [[-0.22, 0.4], [0.22, 0.4], [-0.22, -0.42], [0.22, -0.42]]) {
        const leg = new THREE.Mesh(new THREE.CylinderGeometry(0.055, 0.065, 0.72, 6), matC);
        leg.position.set(lx, 0.36, lz);
        g.add(leg);
        legs.push(leg);
      }
      g.scale.setScalar(s);
      g.visible = false;
      scene.add(g);
      return { g, hx, hz, s, ph, headPivot, legs, state: 'in', cdT: 5 + Math.random() * 9, px: hx, pz: hz, fleeT: 0, yaw: 0 };
    };
    this.list.push(mk(cx, cz, 1.0, 0.0));
    this.list.push(mk(cx + 5.5, cz - 3.5, 0.9, 2.1));
  }
  update(dt, t, active, riderPos) {
    for (const b of this.list) {
      const g = b.g;
      if (b.state === 'in') {
        b.cdT -= dt * (active > 0.3 ? 1 : 0.4);
        if (b.cdT <= 0) {
          b.state = 'out'; g.visible = true;
          // appear at home on the cliff, never walk in from the world origin
          b.px = b.hx; b.pz = b.hz;
          g.position.x = b.hx; g.position.z = b.hz;
          g.position.y = terrainHeight(b.hx, b.hz);
        }
        continue;
      }
      const dx = riderPos.x - g.position.x, dz = riderPos.z - g.position.z;
      const d = Math.hypot(dx, dz);
      if (b.state === 'watch') {
        // stand still and stare; the rider's business is not welcome up close
        const want = Math.atan2(dx, dz);
        let e = want - b.yaw;
        while (e > Math.PI) e -= Math.PI * 2;
        while (e < -Math.PI) e += Math.PI * 2;
        b.yaw += e * Math.min(1, dt * 2.5);
        g.rotation.y = b.yaw;
        b.headPivot.rotation.y = 0;
        if (d < 5.5) { b.state = 'flee'; b.fleeT = 0; }
      } else if (b.state === 'flee') {
        b.fleeT += dt;
        const ax = g.position.x - riderPos.x, az = g.position.z - riderPos.z;
        const al = Math.hypot(ax, az) || 1;
        const tx = ax / al, tz = az / al;
        b.px = g.position.x + tx * dt * 4.2;
        b.pz = g.position.z + tz * dt * 4.2;
        b.yaw = Math.atan2(tx, tz);
        g.rotation.y = b.yaw;
        this.step(g, b, dt, 4.2);
        const hd = Math.hypot(b.px - this.hide.x, b.pz - this.hide.z);
        if (hd < 2.5 || b.fleeT > 25) {
          b.state = 'in'; g.visible = false;
          b.cdT = 40 + Math.random() * 30;
        }
      } else {
        // out: slow patrol of the cliff top, stopping to look around
        b.px = b.hx + Math.sin(t * 0.07 + b.ph) * 5;
        b.pz = b.hz + Math.cos(t * 0.05 + b.ph * 1.7) * 4;
        const wx = b.px - g.position.x, wz = b.pz - g.position.z;
        const wl = Math.hypot(wx, wz);
        if (wl > 0.3) {
          b.yaw = Math.atan2(wx, wz);
          g.rotation.y = b.yaw;
          g.position.x += (wx / wl) * dt * 0.55;
          g.position.z += (wz / wl) * dt * 0.55;
          this.step(g, b, dt, 0.55);
        } else {
          b.yaw += Math.sin(t * 0.4 + b.ph) * dt * 0.6;
          g.rotation.y = b.yaw;
        }
        b.headPivot.rotation.x = Math.max(0, Math.sin(t * 0.23 + b.ph)) * 0.5;  // graze-sniff the rock
        if (d < 10) { b.state = 'watch'; b.fleeT = 0; }
        else if (d < 4.5) { b.state = 'flee'; b.fleeT = 0; }
      }
      g.position.y = terrainHeight(g.position.x, g.position.z);
    }
    if (!this.witnessed && active > 0.3) {
      const both = this.list.every(b => b.state === 'out' || b.state === 'watch');
      if (both) {
        let dmin = 1e9;
        for (const b of this.list) dmin = Math.min(dmin, Math.hypot(riderPos.x - b.g.position.x, riderPos.z - b.g.position.z));
        if (dmin < 30) { this.witnessed = true; if (this.onWitness) this.onWitness(dmin); }
      }
    }
  }
  step(g, b, dt, speed) {
    const sw = Math.sin(performance.now() * 0.001 * (2 + speed) + b.ph * 3) * 0.5 * Math.min(1, speed);
    b.legs[0].rotation.x = sw; b.legs[3].rotation.x = sw;
    b.legs[1].rotation.x = -sw; b.legs[2].rotation.x = -sw;
  }
}

// ---------- Storks: a paired pair on the farmstead pole, homing at first and last light ----------
// Iconic silhouettes: white bodies, black flight feathers, red beaks and legs.
// A nest pole beside the barn, two chicks in the warm seasons, and a synchronized
// dawn/dusk crossing of the valley that the rider can watch from the road.
class Storks {
  constructor(scene, fx, fz) {
    this.fx = fx; this.fz = fz;
    this.flying = null;
    this.cool = 20;
    this.nest = { x: fx + 7, z: fz + 5 };
    const nestY = terrainHeight(this.nest.x, this.nest.z);
    this.nestY = nestY;
    const pole = new THREE.Group();
    const poleM = new THREE.MeshLambertMaterial({ color: 0x6a5a44 });
    const post = new THREE.Mesh(new THREE.CylinderGeometry(0.13, 0.18, 6.5, 6), poleM);
    post.position.y = 3.25;
    pole.add(post);
    const plat = new THREE.Mesh(new THREE.CylinderGeometry(0.85, 0.85, 0.15, 10),
      new THREE.MeshLambertMaterial({ color: 0x8a7452 }));
    plat.position.y = 6.4;
    pole.add(plat);
    const nest = new THREE.Mesh(new THREE.TorusGeometry(0.6, 0.2, 6, 10),
      new THREE.MeshLambertMaterial({ color: 0x7a6a4a }));
    nest.rotation.x = Math.PI / 2;
    nest.position.y = 6.6;
    pole.add(nest);
    pole.position.set(this.nest.x, nestY, this.nest.z);
    scene.add(pole);
    this.make = (s) => {
      const g = new THREE.Group();
      const white = new THREE.MeshLambertMaterial({ color: 0xf2efe6 });
      const black = new THREE.MeshLambertMaterial({ color: 0x1c1a18 });
      const red = new THREE.MeshLambertMaterial({ color: 0xb03a2e });
      const body = new THREE.Mesh(new THREE.SphereGeometry(0.32, 8, 6), white);
      body.scale.set(0.8, 0.8, 1.4);
      body.position.y = 0.62;
      g.add(body);
      const neck = new THREE.Mesh(new THREE.CylinderGeometry(0.07, 0.09, 0.5, 6), white);
      neck.position.set(0, 0.95, 0.34);
      neck.rotation.x = 0.5;
      g.add(neck);
      const head = new THREE.Mesh(new THREE.SphereGeometry(0.15, 8, 6), white);
      head.position.set(0, 1.2, 0.5);
      g.add(head);
      const beak = new THREE.Mesh(new THREE.ConeGeometry(0.045, 0.34, 5), red);
      beak.position.set(0, 1.18, 0.76);
      beak.rotation.x = Math.PI / 2;
      g.add(beak);
      for (const sx of [-0.1, 0.1]) {
        const leg = new THREE.Mesh(new THREE.CylinderGeometry(0.022, 0.022, 0.5, 5), red);
        leg.position.set(sx, 0.25, -0.05);
        g.add(leg);
      }
      const wings = [];
      for (const sx of [-1, 1]) {
        const w = new THREE.Group();
        w.position.set(sx * 0.22, 0.72, 0);
        const inner = new THREE.Mesh(new THREE.PlaneGeometry(0.75, 0.3), white);
        inner.position.x = sx * 0.38;
        inner.rotation.x = -Math.PI / 2;
        w.add(inner);
        const tip = new THREE.Mesh(new THREE.PlaneGeometry(0.4, 0.26), black);
        tip.position.x = sx * 0.95;
        tip.rotation.x = -Math.PI / 2;
        w.add(tip);
        g.add(w);
        wings.push({ w, sx });
      }
      g.scale.setScalar(s);
      scene.add(g);
      return { g, wings, state: 'ground', ph: Math.random() * 6 };
    };
    this.chicks = [this.make(0.55), this.make(0.55)];
    this.chicks[0].g.position.set(this.nest.x - 0.22, nestY + 6.72, this.nest.z);
    this.chicks[1].g.position.set(this.nest.x + 0.22, nestY + 6.72, this.nest.z + 0.1);
    this.adults = [this.make(1.0), this.make(1.0)];
    this.adults[0].g.position.set(this.nest.x + 0.62, nestY + 6.48, this.nest.z + 0.3);
    this.adults[1].g.position.set(this.nest.x + 0.9, nestY + 6.48, this.nest.z - 0.4);
    this.witnessed = false;
    this.onWitness = null;
    this.routeA = { x: fx - 70, z: fz + 55 };
    this.routeB = { x: fx + 85, z: fz - 75 };
  }
  update(dt, t, active, riderPos, season) {
    const gone = season === 'winter';
    const warm = season === 'spring' || season === 'summer';
    for (const c of this.chicks) c.g.visible = warm && !gone;
    for (const a of this.adults) a.g.visible = !gone;
    if (gone) return;
    if (this.flying) {
      const f = this.flying;
      f.p += dt / 26;
      const p = Math.min(1, f.p);
      const x = f.a.x + (f.b.x - f.a.x) * p;
      const z = f.a.z + (f.b.z - f.a.z) * p;
      const y = f.y0 + (f.y1 - f.y0) * p + Math.sin(p * Math.PI) * 6;
      for (const a of this.adults) {
        a.g.position.set(x + (a === this.adults[1] ? 3 : 0), y, z + (a === this.adults[1] ? 2 : 0));
        a.g.rotation.y = Math.atan2(f.b.x - f.a.x, f.b.z - f.a.z);
        const flap = Math.sin(t * 5.5 + a.ph) * 0.65;
        for (const wg of a.wings) wg.w.rotation.z = wg.sx * flap;
        a.state = 'fly';
      }
      if (!this.witnessed && p > 0.25 && p < 0.75 &&
          Math.hypot(riderPos.x - x, riderPos.z - z) < 45) {
        this.witnessed = true;
        if (this.onWitness) this.onWitness(p);
      }
      if (p >= 1) { this.flying = null; this.cool = 80; for (const a of this.adults) a.state = 'ground'; }
      return;
    }
    this.cool -= dt;
    const dusk = active;  // caller passes the dawnDusk envelope as `active`
    if (dusk > 0.25 && this.cool <= 0) {
      this.flying = { p: 0, a: this.routeA, b: this.routeB, y0: terrainHeight(this.routeA.x, this.routeA.z) + 16, y1: terrainHeight(this.routeB.x, this.routeB.z) + 16 };
      return;
    }
    // idle: on the pole in the warm seasons, working the meadow grass otherwise
    for (const a of this.adults) {
      if (warm) {
        a.g.position.set(this.nest.x + 0.62 + (a === this.adults[1] ? 0.28 : 0), this.nestY + 6.48, this.nest.z + (a === this.adults[1] ? -0.4 : 0.3));
        a.g.rotation.y = Math.sin(t * 0.3 + a.ph) * 0.6;
        for (const wg of a.wings) wg.w.rotation.z = 0;
        a.state = 'pole';
      } else {
        const gx = this.fx + 24 + (a === this.adults[1] ? 3 : 0);
        const gz = this.fz + 14 + (a === this.adults[1] ? 2 : 0);
        a.g.position.set(gx, terrainHeight(gx, gz), gz);
        a.g.rotation.y = Math.sin(t * 0.22 + a.ph) * 1.2;
        for (const wg of a.wings) wg.w.rotation.z = 0;
        a.state = 'ground';
      }
    }
    for (const c of this.chicks) {
      if (!c.g.visible) continue;
      c.g.position.y = this.nestY + 6.72 + Math.sin(t * 2 + c.ph) * 0.03;
      c.g.rotation.y = Math.sin(t * 0.8 + c.ph) * 0.8;
    }
  }
}

// ---------- Sunflowers: a wild golden field on the meadow's west shoulder ----------
class SunflowerField {
  constructor(scene, cx, cz, r, count) {
    this.cx = cx; this.cz = cz; this.r = r;
    this.acc = 999;
    this.season = '';
    this.droop = 0;
    const stemG = new THREE.CylinderGeometry(0.035, 0.055, 1, 5);
    stemG.translate(0, 0.5, 0);
    const petalG = new THREE.CylinderGeometry(0.3, 0.24, 0.09, 9);
    const coreG = new THREE.CylinderGeometry(0.14, 0.14, 0.12, 8);
    this.stemM = new THREE.MeshLambertMaterial({ color: 0x4a6a2a });
    this.petalM = new THREE.MeshLambertMaterial({ color: 0xf2c230 });
    this.coreM = new THREE.MeshLambertMaterial({ color: 0x5a3a1a });
    this.xs = []; this.zs = []; this.ys = []; this.hs = []; this.ph = [];
    let tries = 0;
    while (this.xs.length < count && tries < count * 4) {
      tries++;
      const a = Math.random() * Math.PI * 2, rr = Math.sqrt(Math.random()) * r;
      const x = cx + Math.cos(a) * rr, z = cz + Math.sin(a) * rr;
      const h = terrainHeight(x, z);
      if (h < WORLD.WATER_LEVEL + 1) continue;
      this.xs.push(x); this.zs.push(z); this.ys.push(h);
      this.hs.push(1.5 + Math.random() * 0.9);
      this.ph.push(Math.random() * Math.PI * 2);
    }
    this.n = this.xs.length;
    this.stems = new THREE.InstancedMesh(stemG, this.stemM, this.n);
    this.petals = new THREE.InstancedMesh(petalG, this.petalM, this.n);
    this.cores = new THREE.InstancedMesh(coreG, this.coreM, this.n);
    for (const m of [this.stems, this.petals, this.cores]) {
      m.frustumCulled = false;
      scene.add(m);
    }
    this.dummy = new THREE.Object3D();
    this.dummy.rotation.order = 'YXZ';
    this.v = new THREE.Vector3();
    this.w = new THREE.Vector3();
    this.sunAz = 0;
    this.headPos = [];
    for (let i = 0; i < this.n; i++) this.headPos.push(new THREE.Vector3());
    const col = new THREE.Color();
    for (let i = 0; i < this.n; i++) {
      this.petals.setColorAt(i, col.setHSL(0.12 + Math.random() * 0.02, 0.85, 0.5 + Math.random() * 0.08));
    }
    if (this.petals.instanceColor) this.petals.instanceColor.needsUpdate = true;
    this.write(0, 0.3);
  }
  write(t, wind) {
    const d = this.dummy;
    for (let i = 0; i < this.n; i++) {
      const gust = (Math.sin(t * 1.2 + this.ph[i]) * 0.05 + Math.sin(t * 0.41 + this.ph[i] * 2) * 0.025) * (1 + wind * 1.6);
      const gust2 = Math.cos(t * 0.9 + this.ph[i]) * 0.04 * (1 + wind * 1.6);
      d.rotation.set(gust2, 0, gust);
      d.position.set(this.xs[i], this.ys[i], this.zs[i]);
      d.scale.set(1, this.hs[i], 1);
      d.updateMatrix();
      this.stems.setMatrixAt(i, d.matrix);
      d.scale.set(1, 1, 1);
      this.v.set(0, this.hs[i], 0).applyEuler(d.rotation).add(d.position);
      this.headPos[i].copy(this.v);
      // heads yaw to the sun's azimuth through the day, then tilt up toward it
      d.rotation.set(gust2 + 0.4 + this.droop, this.sunAz, gust);
      d.position.copy(this.v);
      d.updateMatrix();
      this.petals.setMatrixAt(i, d.matrix);
      this.w.set(0, 0.09, 0).applyEuler(d.rotation).add(this.v);
      d.position.copy(this.w);
      d.updateMatrix();
      this.cores.setMatrixAt(i, d.matrix);
    }
    this.stems.instanceMatrix.needsUpdate = true;
    this.petals.instanceMatrix.needsUpdate = true;
    this.cores.instanceMatrix.needsUpdate = true;
  }
  update(dt, t, season, weatherType, dayNight) {
    const bare = season === 'winter' || season === 'spring';
    this.stems.visible = this.petals.visible = this.cores.visible = !bare;
    if (bare) return;
    if (season !== this.season) {
      this.season = season;
      this.droop = season === 'autumn' ? 0.55 : 0;
      this.petalM.color.set(season === 'autumn' ? 0xd89a20 : 0xf2c230);
    }
    this.acc += dt;
    if (this.acc < 1 / 15) return;
    this.acc = 0;
    if (dayNight && dayNight.sun) {
      this.sunAz = Math.atan2(dayNight.sun.position.x - this.cx, dayNight.sun.position.z - this.cz);
    }
    const wind = 0.3 + (weatherType === 'rain' || weatherType === 'snow' ? 0.35 : 0)
      + 0.2 * (0.5 + 0.5 * Math.sin(t * 0.1));
    this.write(t, wind);
  }
}

// ---------- HotSpring: a steaming pool at the foot of the cliffs ----------
class HotSpring {
  constructor(scene, x, z) {
    this.x = x; this.z = z;
    // sit the pool on the highest point of the ring so a sloping hillside
    // never leaves the water hanging over a dip
    let maxH = -1e9;
    for (let i = 0; i <= 8; i++) {
      const a = (i / 8) * Math.PI * 2;
      const r = i === 8 ? 0 : 3.6;
      maxH = Math.max(maxH, terrainHeight(x + Math.cos(a) * r, z + Math.sin(a) * r));
    }
    const poolY = maxH + 0.05;
    this.y = poolY;
    const g = new THREE.Group();
    g.position.set(x, 0, z);
    const poolM = new THREE.MeshLambertMaterial({
      color: 0x3fae9f, transparent: true, opacity: 0.95, emissive: 0x000000
    });
    this.poolM = poolM;
    // water sits above the collar lip so the rim never masks the pool
    const pool = new THREE.Mesh(new THREE.CircleGeometry(3.4, 20), poolM);
    pool.rotation.x = -Math.PI / 2;
    pool.position.y = poolY + 0.08;
    g.add(pool);
    // low mineral lip: the site is scanned for flat ground, so a 90 cm collar
    // reads as a spring mound instead of a well the water hides inside
    const collar = new THREE.Mesh(
      new THREE.CylinderGeometry(3.9, 4.3, 0.9, 18, 1, true),
      new THREE.MeshLambertMaterial({ color: 0x6a5a44, side: THREE.DoubleSide }));
    collar.position.y = poolY - 0.42;
    g.add(collar);
    const rockM = new THREE.MeshLambertMaterial({ color: 0x9a8f7a });
    for (let i = 0; i < 10; i++) {
      const a = (i / 10) * Math.PI * 2 + Math.random() * 0.3;
      const r = 3.9 + Math.random() * 0.4;
      const rock = new THREE.Mesh(new THREE.DodecahedronGeometry(0.32 + Math.random() * 0.28, 0), rockM);
      rock.position.set(Math.cos(a) * r, poolY + 0.08 + Math.random() * 0.12, Math.sin(a) * r);
      rock.rotation.set(Math.random() * 3, Math.random() * 3, 0);
      g.add(rock);
    }
    scene.add(g);
    this.group = g;
    this.steam = new ChimneySmoke(scene, [{ x, y: poolY + 0.25, z }], 5);
    // faint teal halo so the pool reads warm from a distance; the emissive
    // water alone only reaches as far as its own rim
    const cv = document.createElement('canvas');
    cv.width = 64; cv.height = 64;
    const ctx = cv.getContext('2d');
    const rg = ctx.createRadialGradient(32, 32, 2, 32, 32, 30);
    rg.addColorStop(0, 'rgba(130,235,215,0.8)');
    rg.addColorStop(0.5, 'rgba(90,210,190,0.28)');
    rg.addColorStop(1, 'rgba(80,200,180,0)');
    ctx.fillStyle = rg;
    ctx.fillRect(0, 0, 64, 64);
    this.glowM = new THREE.SpriteMaterial({
      map: new THREE.CanvasTexture(cv), transparent: true, opacity: 0,
      blending: THREE.AdditiveBlending, depthWrite: false
    });
    const halo = new THREE.Sprite(this.glowM);
    halo.scale.set(8, 5.5, 1);
    halo.position.set(0, poolY + 1.2, 0);
    g.add(halo);
    this.poolY = poolY;
    // surface ripples: steam-driven rings expanding across the pool so the
    // water reads alive instead of a still painted disc
    this.ripples = [];
    const rgeo = new THREE.RingGeometry(0.86, 1.0, 24);
    rgeo.rotateX(-Math.PI / 2);
    for (let i = 0; i < 5; i++) {
      const rm = new THREE.MeshBasicMaterial({
        color: 0xbfeee2, transparent: true, opacity: 0, depthWrite: false,
        side: THREE.DoubleSide, blending: THREE.AdditiveBlending
      });
      const m = new THREE.Mesh(rgeo, rm);
      const a0 = Math.random() * Math.PI * 2, r0 = Math.random() * 2.2;
      m.position.set(Math.cos(a0) * r0, poolY + 0.06, Math.sin(a0) * r0);
      g.add(m);
      this.ripples.push({ m, rm, t: i * 0.4, wait: i * 0.5 });
    }
    this._tt = 0;
  }
  update(dt, season, nightFactor, wind) {
    // cold air takes more steam; wind shears the plume like everything else
    this.steam.update(dt, season === 'winter' ? 1.4 : 1.0, 0.4 + (wind || 0) * 0.9);
    this._tt += dt;
    const glow = 0.25 + nightFactor * 0.75;
    this.poolM.emissive.setRGB(0.04 * glow, 0.16 * glow, 0.15 * glow);
    this.glowM.opacity = Math.max(0, nightFactor * (0.3 + 0.07 * Math.sin(this._tt * 1.6)));
    for (const r of this.ripples) {
      if (r.wait > 0) { r.wait -= dt; r.rm.opacity = 0; continue; }
      r.t += dt * 0.55;
      if (r.t >= 1) {
        r.t = 0;
        r.wait = 0.6 + Math.random() * 2.4;
        const a = Math.random() * Math.PI * 2, rr = Math.random() * 2.2;
        r.m.position.set(Math.cos(a) * rr, this.poolY + 0.06, Math.sin(a) * rr);
        continue;
      }
      const s = 0.3 + r.t * 2.7;
      r.m.scale.set(s, 1, s);
      r.rm.opacity = (1 - r.t) * 0.28;
    }
  }
}

// ---------- ShelfCloud: the storm's own rolling front on the western horizon ----------
class ShelfCloud {
  constructor(scene) {
    this.op = 0;
    // theta span wide enough that the arc's ends fall outside the rider's view
    const geo = new THREE.CylinderGeometry(420, 420, 55, 28, 1, true, -1.3, 2.6);
    // vertical alpha ramp so the band fades into the sky at top and bottom
    // instead of reading as a ribbon with cut edges
    const cv = document.createElement('canvas');
    cv.width = 8; cv.height = 64;
    const ctx = cv.getContext('2d');
    const g = ctx.createLinearGradient(0, 0, 0, 64);
    g.addColorStop(0, 'rgb(0,0,0)');
    g.addColorStop(0.3, 'rgb(255,255,255)');
    g.addColorStop(0.72, 'rgb(255,255,255)');
    g.addColorStop(1, 'rgb(0,0,0)');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, 8, 64);
    this.mat = new THREE.MeshBasicMaterial({
      color: 0x3e4856, transparent: true, opacity: 0, alphaMap: new THREE.CanvasTexture(cv),
      side: THREE.BackSide, depthWrite: false, fog: false
    });
    this.m = new THREE.Mesh(geo, this.mat);
    this.m.position.set(0, 120, 0);
    this.m.visible = false;
    scene.add(this.m);
    // a second, lower band trailing the front at its own slower pace: one band
    // alone reads as a painted backdrop, two give the front a depth
    this.m2 = new THREE.Mesh(
      new THREE.CylinderGeometry(420, 420, 30, 28, 1, true, -1.3, 2.6),
      new THREE.MeshBasicMaterial({
        color: 0x465060, transparent: true, opacity: 0,
        alphaMap: this.mat.alphaMap, side: THREE.BackSide, depthWrite: false, fog: false
      })
    );
    this.m2.position.set(0, 96, 0);
    this.m2.visible = false;
    this.op2 = 0;
    scene.add(this.m2);
  }
  update(dt, stormActive, rainIntensity, riderPos) {
    const target = stormActive ? Math.min(0.62, rainIntensity * 0.68) : 0;
    this.op += (target - this.op) * Math.min(1, dt * 0.25);
    this.op2 += (target * 0.72 - this.op2) * Math.min(1, dt * 0.13);
    this.m.visible = this.op > 0.02;
    if (!this.m.visible) {
      this.mat.opacity = 0;
      this.op2 = 0;
      this.m2.visible = false;
      this.m2.material.opacity = 0;
      return;
    }
    this.mat.opacity = this.op;
    // ride the front in from the west: the arc must sit on the wall the rider
    // looks west at, i.e. the far side of the cylinder axis from him
    if (riderPos) {
      this.m.position.x = riderPos.x - 260;
      this.m.position.z = riderPos.z;
    }
    this.m.rotation.y = -Math.PI / 2;
    this.m2.visible = this.op2 > 0.02;
    if (this.m2.visible) {
      this.m2.material.opacity = this.op2;
      this.m2.position.x = this.m.position.x;
      this.m2.position.z = this.m.position.z;
      this.m2.rotation.y = this.m.rotation.y;
    } else {
      this.m2.material.opacity = 0;
    }
  }
}

// ---------- Virga: distant rain that evaporates before it lands ----------
class Virga {
  constructor(scene) {
    this.op = 0;
    // tall thin planes with a vertical alpha ramp: solid at the cloud base,
    // gone mid-fall, which is the whole point of virga
    const cv = document.createElement('canvas');
    cv.width = 8; cv.height = 64;
    const ctx = cv.getContext('2d');
    const grad = ctx.createLinearGradient(0, 0, 0, 64);
    // soft in at the top (emerging from the cloud base, no hard edge),
    // solid through the upper fall, gone before it would land
    grad.addColorStop(0, 'rgb(120,120,120)');
    grad.addColorStop(0.18, 'rgb(255,255,255)');
    grad.addColorStop(0.5, 'rgb(170,170,170)');
    grad.addColorStop(1, 'rgb(0,0,0)');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, 8, 64);
    this.mat = new THREE.MeshBasicMaterial({
      color: 0x8aa0b4, transparent: true, opacity: 0,
      alphaMap: new THREE.CanvasTexture(cv), depthWrite: false,
      side: THREE.DoubleSide, fog: false
    });
    // four clustered groups of wide curtains, not one thin line per degree —
    // virga falls in coherent sheets off a common base, and on a phone screen
    // a 5 m shaft at 520 m is half a degree: invisible
    const N = this.n = 12;
    this.m = new THREE.InstancedMesh(new THREE.PlaneGeometry(26, 38), this.mat, N);
    this.m.frustumCulled = false;
    const d = new THREE.Object3D();
    const clusters = [-0.75, -0.28, 0.18, 0.68];
    for (let i = 0; i < N; i++) {
      const c = clusters[i % 4];
      const a = c + (Math.random() - 0.5) * 0.22;
      const r = 500 + Math.random() * 110;
      const x = -Math.cos(a) * r, z = Math.sin(a) * r;   // west arc, group rides with the rider
      // just above the west ridge line: lower and the ridge hides them,
      // higher and they hang in empty sky with no base to fall from
      d.position.set(x + (Math.random() - 0.5) * 30, 86 + Math.random() * 12, z + (Math.random() - 0.5) * 30);
      d.rotation.y = Math.atan2(-x, -z);
      d.updateMatrix();
      this.m.setMatrixAt(i, d.matrix);
    }
    this.group = new THREE.Group();
    this.group.add(this.m);
    scene.add(this.group);
  }
  update(dt, rainIntensity, riderPos) {
    const target = rainIntensity > 0.45 ? Math.min(0.62, rainIntensity * 0.68) : 0;
    this.op += (target - this.op) * Math.min(1, dt * 0.12);
    this.group.visible = this.op > 0.02;
    if (!this.group.visible) { this.mat.opacity = 0; return; }
    this.mat.opacity = this.op;
    if (riderPos) { this.group.position.x = riderPos.x; this.group.position.z = riderPos.z; }
  }
}

// ---------- Mammatus: pouches sagging under the storm's cloud base ----------
class Mammatus {
  constructor(scene) {
    this.op = 0;
    const N = this.n = 14;
    // unlit, like the cap: a pouch is a shadowed underside, and Lambert would
    // catch the sun on its crown and turn the whole row pale
    this.mat = new THREE.MeshBasicMaterial({
      color: 0x46505c, transparent: true, opacity: 0, depthWrite: false, fog: false
    });
    this.m = new THREE.InstancedMesh(new THREE.SphereGeometry(1, 12, 10), this.mat, N);
    this.m.frustumCulled = false;
    this.seed = [];
    const d = new THREE.Object3D();
    for (let i = 0; i < N; i++) {
      // a connected row, not scattered eggs: pouches overlap into one underbelly
      const a = -0.55 + (i / (N - 1)) * 1.1;
      this.seed.push({
        a, r: 380 + Math.random() * 50,
        y: 78 + Math.random() * 9,
        s: 14 + Math.random() * 10,
        sy: 0.55 + Math.random() * 0.2,
        ph: Math.random() * 6.28
      });
    }
    // its own dark cap: the pouches must hang from something even when the
    // storm's shelf band is washed out by rain haze
    this.baseMat = new THREE.MeshBasicMaterial({
      color: 0x2f3844, transparent: true, opacity: 0,
      side: THREE.BackSide, depthWrite: false, fog: false
    });
    this.base = new THREE.Mesh(
      new THREE.CylinderGeometry(400, 400, 26, 24, 1, true, -Math.PI / 2 - 0.62, 1.24),
      this.baseMat);
    this.base.position.y = 100;
    this.group = new THREE.Group();
    this.group.add(this.m);
    this.group.add(this.base);
    this.group.visible = false;
    scene.add(this.group);
    this.d = d;
  }
  update(dt, t, stormActive, rainIntensity, riderPos) {
    const target = stormActive ? Math.min(0.6, rainIntensity * 0.66) : 0;
    this.op += (target - this.op) * Math.min(1, dt * 0.18);
    this.group.visible = this.op > 0.02;
    if (!this.group.visible) { this.mat.opacity = 0; this.baseMat.opacity = 0; return; }
    this.mat.opacity = this.op;
    this.baseMat.opacity = this.op * 0.92;
    if (riderPos) { this.group.position.x = riderPos.x; this.group.position.z = riderPos.z; }
    // pouches sag slow as honey and breathe a little, but never travel:
    // mammatus hang in the wave under the base
    for (let i = 0; i < this.n; i++) {
      const s = this.seed[i];
      const sag = Math.sin(t * 0.25 + s.ph) * 1.6;
      this.d.position.set(-Math.cos(s.a) * s.r, s.y + sag, Math.sin(s.a) * s.r);
      this.d.scale.set(s.s, s.s * s.sy, s.s);
      this.d.updateMatrix();
      this.m.setMatrixAt(i, this.d.matrix);
    }
    this.m.instanceMatrix.needsUpdate = true;
  }
}

// ---------- DiamondDust: star-sleet glittering down on clear winter nights ----------
class DiamondDust {
  constructor(scene, count = 90) {
    this.op = 0;
    const cv = document.createElement('canvas');
    cv.width = 32; cv.height = 32;
    const ctx = cv.getContext('2d');
    const g = ctx.createRadialGradient(16, 16, 0, 16, 16, 15);
    g.addColorStop(0, 'rgba(255,255,255,1)');
    g.addColorStop(0.35, 'rgba(210,235,255,0.6)');
    g.addColorStop(1, 'rgba(190,220,255,0)');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, 32, 32);
    const N = this.n = count;
    this.mat = new THREE.PointsMaterial({
      size: 0.17, map: new THREE.CanvasTexture(cv), transparent: true, opacity: 0,
      blending: THREE.AdditiveBlending, depthWrite: false, vertexColors: true
    });
    this.pos = new Float32Array(N * 3);
    this.col = new Float32Array(N * 3);
    for (let i = 0; i < N * 3; i++) this.pos[i] = -9999;
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(this.pos, 3));
    geo.setAttribute('color', new THREE.BufferAttribute(this.col, 3));
    this.geo = geo;
    this.points = new THREE.Points(geo, this.mat);
    this.points.frustumCulled = false;
    this.points.visible = false;
    scene.add(this.points);
    this.d = [];
    for (let i = 0; i < N; i++) {
      this.d.push({ x: 0, y: -9999, z: 0, sp: 0.25 + Math.random() * 0.5, ph: Math.random() * 6.28 });
    }
    this._seed = 0;
  }
  // (re)seed one crystal in the column of air around the rider
  _respawn(i, riderPos) {
    const d = this.d[i];
    d.x = riderPos.x + (Math.random() - 0.5) * 36;
    d.z = riderPos.z + (Math.random() - 0.5) * 36;
    d.y = riderPos.y + 2 + Math.random() * 9;
  }
  update(dt, t, season, nightFactor, weatherType, riderPos) {
    const on = season === 'winter' && nightFactor > 0.5 && weatherType === 'none';
    this.op += ((on ? 0.8 : 0) - this.op) * Math.min(1, dt * 0.5);
    this.points.visible = this.op > 0.02;
    if (!this.points.visible) { this.mat.opacity = 0; return; }
    this.mat.opacity = this.op;
    for (let i = 0; i < this.n; i++) {
      const d = this.d[i];
      if (d.y < -100) this._respawn(i, riderPos);
      d.y -= d.sp * dt;
      d.x += Math.sin(t * 0.5 + d.ph) * 0.25 * dt;
      // below the rider's feet it is ground sparkle's business, not the air's
      if (d.y < riderPos.y - 1.5) this._respawn(i, riderPos);
      this.pos[i * 3] = d.x;
      this.pos[i * 3 + 1] = d.y;
      this.pos[i * 3 + 2] = d.z;
      // a crystal only flashes when it turns its facet to the eye
      const f = Math.sin(t * 2.6 + d.ph * 7);
      const c = f > 0.75 ? (f - 0.75) * 4 : 0;
      this.col[i * 3] = 0.55 + c * 0.45;
      this.col[i * 3 + 1] = 0.7 + c * 0.3;
      this.col[i * 3 + 2] = 0.9 + c * 0.1;
    }
    this.geo.attributes.position.needsUpdate = true;
    this.geo.attributes.color.needsUpdate = true;
  }
}

// ---------- SunPillar: the low sun standing up in a column of light ----------
// With the sun just above the horizon in clear cold air, plate crystals
// mirror it into a vertical pillar. Two additive gradient planes (soft on
// every edge, virga's lesson) rise from the horizon at the sun's azimuth,
// yawed toward the rider so the column stays plumb. Dawn and dusk only —
// the gate band (dayLight 0.04-0.2) never overlaps the sundogs' (0.22-0.55).
class SunPillar {
  constructor(scene) {
    this.op = 0;
    const cv = document.createElement('canvas');
    cv.width = 64; cv.height = 256;
    const c = cv.getContext('2d');
    const v = c.createLinearGradient(0, 256, 0, 0);
    v.addColorStop(0, 'rgba(255,186,110,0)');
    v.addColorStop(0.1, 'rgba(255,198,130,0.85)');
    v.addColorStop(0.42, 'rgba(255,216,168,0.5)');
    v.addColorStop(0.9, 'rgba(255,230,190,0)');
    c.fillStyle = v; c.fillRect(0, 0, 64, 256);
    c.globalCompositeOperation = 'destination-in';
    const h = c.createLinearGradient(0, 0, 64, 0);
    h.addColorStop(0, 'rgba(0,0,0,0)');
    h.addColorStop(0.5, 'rgba(0,0,0,1)');
    h.addColorStop(1, 'rgba(0,0,0,0)');
    c.fillStyle = h; c.fillRect(0, 0, 64, 256);
    const tex = new THREE.CanvasTexture(cv);
    this.mat = new THREE.MeshBasicMaterial({
      map: tex, color: 0xffc890, transparent: true, opacity: 0,
      blending: THREE.AdditiveBlending, depthWrite: false, fog: false, side: THREE.DoubleSide
    });
    this.coreMat = new THREE.MeshBasicMaterial({
      map: tex, color: 0xffe6c0, transparent: true, opacity: 0,
      blending: THREE.AdditiveBlending, depthWrite: false, fog: false, side: THREE.DoubleSide
    });
    const outer = new THREE.Mesh(new THREE.PlaneGeometry(32, 320), this.mat);
    outer.geometry.translate(0, 140, 0);
    const core = new THREE.Mesh(new THREE.PlaneGeometry(10, 240), this.coreMat);
    core.geometry.translate(0, 100, 0);
    this.group = new THREE.Group();
    this.group.add(outer, core);
    this.group.visible = false;
    scene.add(this.group);
  }
  update(dt, t, dayLight, ok, sunPos, riderPos) {
    const target = (dayLight > 0.04 && dayLight < 0.2 && ok) ? 0.7 : 0;
    this.op += (target - this.op) * Math.min(1, dt * 0.5);
    this.group.visible = this.op > 0.02;
    if (!this.group.visible) { this.mat.opacity = 0; this.coreMat.opacity = 0; return; }
    const dx = sunPos.x - riderPos.x, dz = sunPos.z - riderPos.z;
    const L = Math.hypot(dx, dz) || 1;
    this.group.position.set(riderPos.x + dx / L * 550, riderPos.y - 50, riderPos.z + dz / L * 550);
    this.group.rotation.y = Math.atan2(dx, dz);
    const shimmer = 0.82 + 0.18 * Math.sin(t * 1.6) + 0.06 * Math.sin(t * 3.7 + 1.2);
    this.mat.opacity = this.op * 0.85 * shimmer;
    this.coreMat.opacity = this.op * shimmer;
    this.group.scale.x = 1 + 0.07 * Math.sin(t * 0.8 + 0.5);
  }
}

// ---------- MoonHalo: a thin silver ring around the moon in clear cold air ----------
// Not the 22-degree ring — that one is bigger than a portrait phone at most
// moon heights. This is the corona-scale hoop (~9 degrees of radius at the
// moon's distance): the whole ring fits the frame, reads instantly on a
// phone, and stays distinct from the moon's soft glow disc in DayNight.
class MoonHalo {
  constructor(scene) {
    this.op = 0;
    this.mat = new THREE.MeshBasicMaterial({
      color: 0xcfe0ff, transparent: true, opacity: 0,
      blending: THREE.AdditiveBlending, depthWrite: false, fog: false, side: THREE.DoubleSide
    });
    const ring = new THREE.Mesh(new THREE.RingGeometry(138, 152, 72), this.mat);
    this.group = new THREE.Group();
    this.group.add(ring);
    this.group.visible = false;
    scene.add(this.group);
  }
  update(dt, t, nightFactor, ok, lit, moonPos, camPos) {
    const target = (nightFactor > 0.5 && ok && lit > 0.7) ? 0.42 : 0;
    this.op += (target - this.op) * Math.min(1, dt * 0.4);
    this.group.visible = this.op > 0.02;
    if (!this.group.visible) { this.mat.opacity = 0; return; }
    this.group.position.copy(moonPos);
    this.group.lookAt(camPos);
    const shimmer = 0.85 + 0.15 * Math.sin(t * 0.9 + 1.0);
    this.mat.opacity = this.op * shimmer;
    const s = 1 + 0.02 * Math.sin(t * 0.5);
    this.group.scale.set(s, s, 1);
  }
}

// ---------- MoonDogs: paraselene — two faint lights flanking a full moon ----------
// Real moon dogs are ice crystals bending the moon sideways at ~22°; here they
// only show on the colder nights the halo needs, and only on some of those —
// a rare pair at the moon's sides, not a fixture of every halo night.
class MoonDogs {
  constructor(scene) {
    this.op = 0;
    this.on = false;
    this.mat = new THREE.MeshBasicMaterial({
      color: 0xdfe8ff, transparent: true, opacity: 0,
      blending: THREE.AdditiveBlending, depthWrite: false, fog: false, side: THREE.DoubleSide
    });
    this.group = new THREE.Group();
    // a touch outside the halo ring's outer edge (152), level with the moon:
    // a gap reads as lights flanking the moon, where sitting on the band
    // (138-152) read as beads on a wheel
    for (const s of [-1, 1]) {
      const m = new THREE.Mesh(new THREE.SphereGeometry(7, 8, 6), this.mat);
      m.position.set(s * 182, 0, 0);
      this.group.add(m);
    }
    this.group.visible = false;
    scene.add(this.group);
  }
  update(dt, t, nightFactor, ok, lit, moonPos, camPos, nightSeed) {
    this.on = (nightSeed % 3) === 1;
    const target = (nightFactor > 0.5 && ok && lit > 0.7 && this.on) ? 0.3 : 0;
    this.op += (target - this.op) * Math.min(1, dt * 0.35);
    this.group.visible = this.op > 0.02;
    if (!this.group.visible) { this.mat.opacity = 0; return; }
    this.group.position.copy(moonPos);
    this.group.lookAt(camPos);
    // a breath slower and softer than the halo: the dogs are the quiet pair
    this.mat.opacity = this.op * (0.8 + 0.2 * Math.sin(t * 0.7 + 2.2));
  }
}

// ---------- Hail: ice beads skipping off hard ground in summer storms ----------
// Rain already owns the storm's sound and its look; hail is what a summer storm
// does to it — beads that fall fast, skip twice off the road and pack, then
// melt into the puddles they make. One Points draw, beads parked below the
// world when idle so a calm sky pays nothing.
class Hail {
  constructor(scene, n = 90) {
    this.n = n;
    this.op = 0;
    this.alive = 0;
    this.p = [];
    const pos = new Float32Array(n * 3);
    for (let i = 0; i < n; i++) {
      this.p.push({ x: 0, y: -999, z: 0, vy: 0, b: 0, on: false });
      pos[i * 3 + 1] = -999;
    }
    this.geo = new THREE.BufferGeometry();
    this.geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    // round soft bead: bare points draw as squares, which reads as a pixel bug
    this.mat = new THREE.PointsMaterial({ color: 0xeaf2ff, size: 0.15, transparent: true, opacity: 0, depthWrite: false, alphaMap: makeShadowTexture() });
    this.points = new THREE.Points(this.geo, this.mat);
    this.points.frustumCulled = false;
    scene.add(this.points);
  }
  update(dt, center, gate) {
    this.op += (gate - this.op) * Math.min(1, dt * 0.8);
    this.mat.opacity = this.op * 0.9;
    this.points.visible = this.op > 0.02;
    if (!this.points.visible) { this.alive = 0; return; }
    const arr = this.geo.attributes.position.array;
    let alive = 0;
    for (let i = 0; i < this.n; i++) {
      const b = this.p[i];
      if (!b.on) {
        if (this.op > 0.25 && Math.random() < dt * 22) {
          const a = Math.random() * Math.PI * 2, r = 2 + Math.random() * 22;
          b.x = center.x + Math.cos(a) * r; b.z = center.z + Math.sin(a) * r;
          b.y = terrainHeight(b.x, b.z) + 7 + Math.random() * 4;
          b.vy = -8 - Math.random() * 4; b.b = 0; b.on = true;
        } else { arr[i * 3 + 1] = -999; continue; }
      }
      b.vy -= 14 * dt;
      b.y += b.vy * dt;
      const th = terrainHeight(b.x, b.z) + 0.04;
      if (b.y <= th) {
        b.y = th;
        b.b++;
        b.vy = -b.vy * 0.32;
        // two skips and it packs into the puddle it made
        if (b.b > 2 || b.vy < 1.1) { b.on = false; b.vy = 0; arr[i * 3 + 1] = -999; continue; }
      }
      arr[i * 3] = b.x; arr[i * 3 + 1] = b.y; arr[i * 3 + 2] = b.z;
      alive++;
    }
    this.alive = alive;
    this.geo.attributes.position.needsUpdate = true;
  }
}

// ---------- GreenFlash: the emerald point the horizon keeps after sunset ----------
// The real thing lasts one to two seconds: as the sun's disc slips behind the
// horizon the atmosphere has already bent the green out of the beam, and for a
// moment that last green image hangs just above where the sun stood. This arms
// on the downward zero-crossing of the sun (setting only — a rising sun gets no
// flash), runs a sharp rise / hold / fall envelope, and stands a point of light
// at the sun's azimuth, a degree above the horizon, facing the camera.
class GreenFlash {
  constructor(scene) {
    this.op = 0;
    this.timer = -1;
    this.prevSunY = null;
    // one plane, elliptical gradient: white-hot core over an emerald smear,
    // the vertical stretch the atmosphere gives the last point of light
    const cv = document.createElement('canvas');
    cv.width = 64; cv.height = 128;
    const cx = cv.getContext('2d');
    cx.translate(32, 64);
    cx.scale(1, 2.1);
    const g = cx.createRadialGradient(0, 0, 1, 0, 0, 30);
    g.addColorStop(0, 'rgba(255,255,255,0.95)');
    g.addColorStop(0.25, 'rgba(150,255,205,0.75)');
    g.addColorStop(0.6, 'rgba(60,230,150,0.28)');
    g.addColorStop(1, 'rgba(40,200,130,0)');
    cx.fillStyle = g;
    cx.beginPath();
    cx.arc(0, 0, 30, 0, Math.PI * 2);
    cx.fill();
    const tex = new THREE.CanvasTexture(cv);
    this.mat = new THREE.MeshBasicMaterial({
      map: tex, transparent: true, opacity: 0, depthWrite: false,
      blending: THREE.AdditiveBlending, fog: false
    });
    this.mesh = new THREE.Mesh(new THREE.PlaneGeometry(20, 40), this.mat);
    this.mesh.name = 'greenflash';
    this.mesh.visible = false;
    this.mesh.renderOrder = 6;
    scene.add(this.mesh);
    this._dir = new THREE.Vector3();
  }

  // probes and the stargaze wheel both move the sun by hand; this lets a
  // screenshot stand the flash without waiting for a real crossing
  force() { if (this.timer < 0) this.timer = 0; }

  update(dt, ok, dayNight, camPos) {
    const sunY = dayNight.sunY;
    // arm once per day: the sun leaving the sky, not arriving
    if (this.prevSunY !== null && this.prevSunY > 0 && sunY <= 0 && this.timer < 0) {
      this.timer = 0;
    }
    this.prevSunY = sunY;

    let env = 0;
    if (this.timer >= 0) {
      this.timer += dt;
      env = this.timer < 0.35 ? this.timer / 0.35
        : this.timer < 1.7 ? 1
        : Math.max(0, 1 - (this.timer - 1.7) / 1.0);
      if (this.timer > 2.7) this.timer = -1;
    }
    // the flash is a horizon event: with the sun well up or well down there
    // is nothing to bend, so the point never shows (this also makes force()
    // probe-safe at any time of day)
    const target = (ok && sunY > -0.06 && sunY < 0.035) ? env : 0;
    this.op += (target - this.op) * Math.min(1, dt * 8);
    this.mesh.visible = this.op > 0.02;
    if (!this.mesh.visible) { this.mat.opacity = 0; return; }

    // stand at the sun's azimuth, 850 m out — but above the local skyline, not
    // at a fixed eye height: in a valley a fixed lift buries the point inside
    // the hill it should be hovering over. March the terrain outward, take the
    // steepest sightline, and sit the point just over it (capped: in a deep
    // hollow the sunset really is hidden, and the flash should stay hidden).
    this._dir.set(dayNight.sun.position.x, 0, dayNight.sun.position.z);
    if (this._dir.lengthSq() < 1e-6) this._dir.set(0, 0, 1);
    this._dir.normalize();
    // dense march: a 150 m step missed ridge crests between samples and the
    // point landed inside fogged slopes (which read as sky but write depth)
    let maxAng = 0;
    for (let d = 50; d <= 850; d += 50) {
      const ang = (terrainHeight(camPos.x + this._dir.x * d, camPos.z + this._dir.z * d) - camPos.y) / d;
      if (ang > maxAng) maxAng = ang;
    }
    // the base lift clears the treeline and the rider's own silhouette (a
    // 14 m lift is under a degree and hides behind mid-distance cones); the
    // march adds the valley rim; the cap keeps a deep hollow honest — there
    // the sunset really is behind the hill and the flash stays hidden
    const lift = Math.min(140, Math.max(90, maxAng * 850 + 45));
    this.mesh.position.set(camPos.x + this._dir.x * 850, camPos.y + lift, camPos.z + this._dir.z * 850);
    this.mesh.lookAt(camPos);
    // the flash breathes barely at all — a held point, not a flicker
    const s = 1 + 0.03 * Math.sin(performance.now() * 0.001 * 11);
    this.mesh.scale.set(s, s, 1);
    this.mat.opacity = this.op * 0.9;
  }
}

// ---------- ShowerCell: a lone rain cloud crossing a fair-weather valley ----------
// The storm family is one global front; this is the other kind of rain: a
// single small cloud that spawns far off, sweeps across the valley at a
// walking pace, and drenches exactly the ninety metres it passes over. Dry
// here, raining there — then dry again behind it. Fair weather only, never
// winter: summer squalls and spring passes.
class ShowerCell {
  constructor(scene) {
    this.op = 0;
    this.dist = 1e9;
    this.active = false;
    this.wait = 30 + Math.random() * 50;
    this.age = 0;
    this.x = 0; this.z = 0; this.dx = 1; this.dz = 0;
    this.cloudMat = new THREE.MeshBasicMaterial({ color: 0x3f4954, transparent: true, opacity: 0, depthWrite: false });
    this.cloud = new THREE.Group();
    for (const [ox, oz, s] of [[0, 0, 1], [38, 14, 0.8], [-30, -18, 0.75], [14, -34, 0.7]]) {
      const m = new THREE.Mesh(new THREE.SphereGeometry(34 * s, 10, 8), this.cloudMat);
      m.scale.set(1.5, 0.42, 1.1);
      m.position.set(ox, 0, oz);
      this.cloud.add(m);
    }
    this.cloud.visible = false;
    scene.add(this.cloud);
    // vertical streaks, not dots: 2 px points vanished against a bright
    // summer field, and rain reads as falling lines at any distance
    const N = 140;
    this.N = N;
    this.mat = new THREE.MeshBasicMaterial({
      color: 0x8195a5, transparent: true, opacity: 0,
      depthWrite: false, side: THREE.DoubleSide
    });
    this.rain = new THREE.InstancedMesh(new THREE.PlaneGeometry(0.35, 5), this.mat, N);
    this.rain.frustumCulled = false;
    this.rain.visible = false;
    scene.add(this.rain);
    this.drops = [];
    for (let i = 0; i < N; i++) {
      const a = Math.random() * Math.PI * 2, r = Math.sqrt(Math.random()) * 50;
      this.drops.push({ x: Math.cos(a) * r, z: Math.sin(a) * r, y: Math.random() * 95, v: 45 + Math.random() * 20 });
    }
    // wide veils under the cloud: the streaks alone are ~10 px at 250 m, too
    // sparse to read as rain from a distance — virga's clustered-curtain trick
    this.curtMat = new THREE.MeshBasicMaterial({ color: 0x7c92a2, transparent: true, opacity: 0, depthWrite: false, side: THREE.DoubleSide });
    this.curt = new THREE.InstancedMesh(new THREE.PlaneGeometry(10, 95), this.curtMat, 6);
    this.curt.frustumCulled = false;
    this.curt.visible = false;
    scene.add(this.curt);
    this.curtPos = [];
    for (let i = 0; i < 6; i++) {
      const a = Math.random() * Math.PI * 2, r = Math.sqrt(Math.random()) * 30;
      this.curtPos.push({ x: Math.cos(a) * r, z: Math.sin(a) * r });
    }
    this.dummy = new THREE.Object3D();
  }
  spawn(riderPos, near) {
    this.active = true;
    this.age = 0;
    const ang = Math.random() * Math.PI * 2;
    const R = near ? 620 : 750 + Math.random() * 250;
    this.x = riderPos.x + Math.cos(ang) * R;
    this.z = riderPos.z + Math.sin(ang) * R;
    // travel across the rider's spot with a small lead: enough to sweep by,
    // not so much that the column misses the rider (0.35 lead = ~200 m miss)
    const tx = riderPos.x - this.x, tz = riderPos.z - this.z;
    const L = Math.hypot(tx, tz) || 1;
    this.dx = tx / L - tz / L * 0.05;
    this.dz = tz / L + tx / L * 0.05;
    const D = Math.hypot(this.dx, this.dz) || 1;
    this.dx /= D; this.dz /= D;
  }
  force(riderPos) { this.spawn(riderPos, true); this.wait = 90; }
  update(dt, ok, riderPos, camPos) {
    if (!this.active && ok) {
      this.wait -= dt;
      if (this.wait <= 0) { this.wait = 70 + Math.random() * 100; this.spawn(riderPos, false); }
    }
    if (this.active) {
      this.age += dt;
      this.x += this.dx * 9 * dt;
      this.z += this.dz * 9 * dt;
      const env = Math.min(1, this.age / 6) * Math.min(1, Math.max(0, (150 - this.age) / 6));
      this.op += ((ok ? env : 0) - this.op) * Math.min(1, dt * 1.2);
      if (this.age > 150 || (!ok && this.age > 10 && this.op < 0.02)) { this.active = false; this.op = 0; }
    } else {
      this.op += (0 - this.op) * Math.min(1, dt * 1.2);
    }
    this.dist = Math.hypot(riderPos.x - this.x, riderPos.z - this.z);
    this.cloud.visible = this.op > 0.02;
    this.rain.visible = this.cloud.visible;
    this.curt.visible = this.cloud.visible;
    if (!this.cloud.visible) { this.cloudMat.opacity = 0; this.mat.opacity = 0; this.curtMat.opacity = 0; return; }
    this.cloudMat.opacity = this.op * 0.8;
    this.cloud.position.set(this.x, 95, this.z);
    this.mat.opacity = this.op * 0.7;
    const d = this.dummy;
    for (let i = 0; i < this.N; i++) {
      const dr = this.drops[i];
      dr.y -= dr.v * dt;
      if (dr.y < 0) dr.y = 95;
      d.position.set(this.x + dr.x, dr.y, this.z + dr.z);
      d.rotation.y = Math.atan2(camPos.x - d.position.x, camPos.z - d.position.z);
      d.updateMatrix();
      this.rain.setMatrixAt(i, d.matrix);
    }
    this.rain.instanceMatrix.needsUpdate = true;
    this.curtMat.opacity = this.op * 0.3;
    for (let i = 0; i < 6; i++) {
      const cp = this.curtPos[i];
      d.position.set(this.x + cp.x, 47.5, this.z + cp.z);
      d.rotation.y = Math.atan2(camPos.x - d.position.x, camPos.z - d.position.z);
      d.updateMatrix();
      this.curt.setMatrixAt(i, d.matrix);
    }
    this.curt.instanceMatrix.needsUpdate = true;
  }
}

// ---------- DustDevil: a walking column of dust on high-summer afternoons ----------
class DustDevil {
  constructor(scene, cx, cz) {
    this.cx = cx; this.cz = cz;
    this.state = 'wait'; this.wait = 25;
    this.x = 0; this.z = 0; this.dir = 0; this.t = 0; this.life = 0;
    const N = this.n = 130;
    this.seed = [];
    for (let i = 0; i < N; i++) {
      this.seed.push({ h: Math.random() * 4.6, a: Math.random() * Math.PI * 2, r: 0.6 + Math.random() * 0.7, s: 0.8 + Math.random() * 0.6 });
    }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(new Float32Array(N * 3), 3));
    this.mat = new THREE.PointsMaterial({ color: 0xcbb797, size: 0.7, transparent: true, opacity: 0, depthWrite: false, alphaMap: makeShadowTexture() });
    this.points = new THREE.Points(geo, this.mat);
    this.points.frustumCulled = false;
    this.points.visible = false;
    scene.add(this.points);
    this.pos = geo.attributes.position.array;
    // grit skittering in a tight ring at the ground contact: the column needs
    // to touch the grass, not hover over it
    const FN = this.fn = 14;
    const fgeo = new THREE.BufferGeometry();
    fgeo.setAttribute('position', new THREE.BufferAttribute(new Float32Array(FN * 3), 3));
    this.fmat = new THREE.PointsMaterial({
      color: 0xb7a687, size: 0.28, transparent: true, opacity: 0,
      depthWrite: false, alphaMap: makeShadowTexture()
    });
    this.fpoints = new THREE.Points(fgeo, this.fmat);
    this.fpoints.frustumCulled = false;
    this.fpoints.visible = false;
    scene.add(this.fpoints);
    this.fpos = fgeo.attributes.position.array;
    this.fseed = [];
    for (let i = 0; i < FN; i++) {
      this.fseed.push({
        a: Math.random() * Math.PI * 2,
        r: 0.7 + Math.random() * 1.1,
        s: 2.2 + Math.random() * 1.6,
        h: 0.1 + Math.random() * 0.6
      });
    }
  }
  // returns false when idle, else the rider's distance to the column
  update(dt, t, season, lastDayLight, weatherType, riderPos) {
    if (this.state === 'wait') {
      this.wait -= dt;
      if (this.wait <= 0 && season === 'summer' && lastDayLight > 0.55
          && (weatherType === 'none' || weatherType === 'fog')) {
        this.state = 'out';
        this.life = 38 + Math.random() * 14;
        this.t = 0;
        const a = Math.random() * Math.PI * 2, r = Math.random() * 45;
        this.x = this.cx + Math.cos(a) * r;
        this.z = this.cz + Math.sin(a) * r;
        this.dir = Math.random() * Math.PI * 2;
        this.points.visible = true;
        this.fpoints.visible = true;
      }
      return false;
    }
    this.t += dt; this.life -= dt;
    // wander: a slow heading drift at a walking pace, leashed to home ground
    this.dir += Math.sin(this.t * 0.23 + this.seed[0].a) * dt * 0.35;
    this.x += Math.sin(this.dir) * 0.9 * dt;
    this.z += Math.cos(this.dir) * 0.9 * dt;
    const hx = this.x - this.cx, hz = this.z - this.cz;
    if (Math.hypot(hx, hz) > 55) this.dir = Math.atan2(-hx, -hz);
    const y0 = terrainHeight(this.x, this.z);
    // spin tightens and quickens toward the ground, like the real thing
    for (let i = 0; i < this.n; i++) {
      const s = this.seed[i];
      const y = (s.h + this.t * 1.1 * s.s) % 4.6;
      const rad = (0.25 + y * 0.22) * s.r;
      const ang = s.a + this.t * (3.4 - y * 0.55);
      this.pos[i * 3] = this.x + Math.cos(ang) * rad;
      this.pos[i * 3 + 1] = y0 + y;
      this.pos[i * 3 + 2] = this.z + Math.sin(ang) * rad;
    }
    this.points.geometry.attributes.position.needsUpdate = true;
    this.mat.opacity = 0.75 * Math.max(0, Math.min(1, this.t / 3) * Math.min(1, this.life / 4));
    const fade = Math.max(0, Math.min(1, this.t / 3) * Math.min(1, this.life / 4));
    for (let i = 0; i < this.fn; i++) {
      const s = this.fseed[i];
      const ang = s.a + this.t * s.s;
      this.fpos[i * 3] = this.x + Math.cos(ang) * s.r;
      this.fpos[i * 3 + 1] = y0 + s.h + Math.sin(this.t * 3 + s.a) * 0.12;
      this.fpos[i * 3 + 2] = this.z + Math.sin(ang) * s.r;
    }
    this.fpoints.geometry.attributes.position.needsUpdate = true;
    this.fmat.opacity = 0.55 * fade;
    const d = riderPos ? Math.hypot(riderPos.x - this.x, riderPos.z - this.z) : 1e9;
    if (this.life <= 0) {
      this.state = 'wait';
      this.wait = 90 + Math.random() * 80;
      this.points.visible = false;
      this.mat.opacity = 0;
      this.fpoints.visible = false;
      this.fmat.opacity = 0;
      return false;
    }
    return d;
  }
}

// ---------- Bison: the old herd on the south meadow ----------
class BisonHerd {
  constructor(scene, cx, cz) {
    this.cx = cx; this.cz = cz;
    this.staring = false;
    this.list = [];
    // winter breath: the herd in cold air, like the horse's own puff cloud
    this.breath = new BreathPuffs(scene, 16);
    this._bo = new THREE.Vector3();
    this._bd = new THREE.Vector3();
    const brown = new THREE.MeshLambertMaterial({ color: 0x6d5138 });
    const dark = new THREE.MeshLambertMaterial({ color: 0x2e2013 });
    const dark2 = new THREE.MeshLambertMaterial({ color: 0x241a0e });
    const hornM = new THREE.MeshLambertMaterial({ color: 0xcfc3a6 });
    const bodyG = new THREE.BoxGeometry(1.5, 1.35, 2.6);
    const humpG = new THREE.SphereGeometry(0.8, 8, 6);
    const mantleG = new THREE.BoxGeometry(1.62, 1.0, 1.2);
    const skullG = new THREE.BoxGeometry(0.72, 0.8, 1.05);
    const muzzleG = new THREE.BoxGeometry(0.5, 0.42, 0.5);
    const hornG = new THREE.ConeGeometry(0.09, 0.4, 5);
    const legG = new THREE.BoxGeometry(0.3, 1.0, 0.3);
    const tailG = new THREE.BoxGeometry(0.13, 0.8, 0.13);
    // winter shag: a thicker, darker coat the herd grows as the cold comes in —
    // two boxes per bison that fill out over the mantle and belly when winter sets in
    this.shag = 0;
    this.calfGrowth = 0;      // 0..1, driven from the days on the road in main.js
    this.wantGrad = false;    // main: rideDays >= 14
    this.graduated = false;
    this.calf = null;
    const shagM = new THREE.MeshLambertMaterial({ color: 0x201609 });
    const shagMantleG = new THREE.BoxGeometry(1.78, 1.22, 1.45);
    const shagSkirtG = new THREE.BoxGeometry(1.66, 0.78, 2.4);
    // four old ones and a calf, scattered across the herd's ground
    const spots = [[0, 0, 1], [9, 4, 0.95], [-8, 6, 1.05], [4, -9, 0.9], [2, 5, 0.6]];
    for (const [ox, oz, s] of spots) {
      const g = new THREE.Group();
      const body = new THREE.Mesh(bodyG, brown);
      body.position.y = 1.5;
      g.add(body);
      const hump = new THREE.Mesh(humpG, dark);
      hump.scale.set(0.95, 0.75, 1.05);
      hump.position.set(0, 2.15, -0.55);
      g.add(hump);
      const mantle = new THREE.Mesh(mantleG, dark);
      mantle.position.set(0, 1.85, -0.8);
      g.add(mantle);
      const head = new THREE.Group();
      head.position.set(0, 1.75, 1.25);
      const skull = new THREE.Mesh(skullG, dark);
      skull.position.set(0, 0, 0.35);
      head.add(skull);
      const muzzle = new THREE.Mesh(muzzleG, dark2);
      muzzle.position.set(0, -0.25, 0.95);
      head.add(muzzle);
      for (const sx of [-1, 1]) {
        const h = new THREE.Mesh(hornG, hornM);
        h.position.set(sx * 0.4, 0.35, 0.45);
        h.rotation.z = sx * -0.7;
        h.rotation.x = -0.4;
        head.add(h);
      }
      g.add(head);
      const legs = [];
      for (const [lx, lz] of [[-0.5, 0.85], [0.5, 0.85], [-0.5, -0.85], [0.5, -0.85]]) {
        const leg = new THREE.Mesh(legG, dark2);
        leg.position.set(lx, 0.5, lz);
        g.add(leg);
        legs.push(leg);
      }
      const tail = new THREE.Mesh(tailG, dark);
      tail.position.set(0, 1.5, -1.35);
      g.add(tail);
      // the winter coat starts hidden inside the body and fills out as the cold comes
      const shagMantle = new THREE.Mesh(shagMantleG, shagM);
      shagMantle.position.set(0, 1.92, -0.72);
      shagMantle.visible = false;
      g.add(shagMantle);
      const shagSkirt = new THREE.Mesh(shagSkirtG, shagM);
      shagSkirt.position.set(0, 0.98, 0.05);
      shagSkirt.visible = false;
      g.add(shagSkirt);
      // tufts: the winter coat reads shaggy at the silhouette, not like two clean boxes
      const tuftG = new THREE.BoxGeometry(0.5, 0.42, 0.3);
      for (let i = 0; i < 3; i++) {
        const tf = new THREE.Mesh(tuftG, shagM);
        tf.position.set(-0.6 + i * 0.6, -0.5, 0.62);
        tf.rotation.z = (i - 1) * 0.22;
        shagMantle.add(tf);
      }
      const tf2 = new THREE.Mesh(tuftG, shagM);
      tf2.position.set(0.86, -0.3, 0.4);
      tf2.rotation.x = 0.3;
      shagSkirt.add(tf2);
      g.scale.setScalar(s);
      const b = {
        g, head, legs, s, shagMantle, shagSkirt,
        grow: s < 0.8,   // the one small one is the calf — it grows with the days
        hx: cx + ox, hz: cz + oz,
        tx: cx + ox, tz: cz + oz,
        state: 'graze', st: 3 + Math.random() * 9,
        heading: Math.random() * Math.PI * 2,
        breathT: 1 + Math.random() * 4,
      };
      g.position.set(b.tx, terrainHeight(b.tx, b.tz), b.tz);
      g.rotation.y = b.heading;
      if (b.grow) this.calf = b;
      this.list.push(b);
      scene.add(g);
    }
  }
  update(dt, t, riderPos, season) {
    this.staring = false;
    // graduation: three days past full height the calf leaves the herd's edge
    // and takes the bulls' flank — the herd goes on without a calf behind it
    if (this.wantGrad && this.calf) {
      const c = this.calf;
      c.grow = false;
      c.s = 0.95;
      c.g.scale.setScalar(0.95);
      const a = Math.random() * Math.PI * 2;
      c.hx += Math.cos(a) * 26;
      c.hz += Math.sin(a) * 26;
      c.tx = c.hx; c.tz = c.hz;
      c.state = 'walk'; c.st = 8;
      this.calf = null;
      this.graduated = true;
    }
    // the coat eases in with the season and back out with the thaw
    this.shag += ((season === 'winter' ? 1 : 0) - this.shag) * Math.min(1, dt * 0.5);
    const shagOn = this.shag > 0.02;
    for (const b of this.list) {
      // the calf grows toward herd size over the days on the road
      if (b.grow) b.g.scale.setScalar(0.6 + 0.4 * this.calfGrowth);
      b.shagMantle.visible = b.shagSkirt.visible = shagOn;
      if (shagOn) {
        const ss = Math.max(0.001, this.shag);
        b.shagMantle.scale.setScalar(ss);
        b.shagSkirt.scale.setScalar(ss);
      }
      b.st -= dt;
      if (season === 'winter' && b.state !== 'trot') {
        b.breathT -= dt;
        if (b.breathT <= 0) {
          b.breathT = 2.6 + Math.random() * 3.6;
          const sy = Math.sin(b.heading), cy = Math.cos(b.heading);
          this._bo.set(b.g.position.x + sy * 1.7, b.g.position.y + 2.0, b.g.position.z + cy * 1.7);
          this._bd.set(sy * 0.35, 0.3, cy * 0.35);
          this.breath.spawn(this._bo, this._bd, 2);
        }
      }
      const dx = riderPos.x - b.g.position.x, dz = riderPos.z - b.g.position.z;
      const d = Math.hypot(dx, dz);
      const turn = (want, rate) => {
        let err = want - b.heading;
        while (err > Math.PI) err -= Math.PI * 2;
        while (err < -Math.PI) err += Math.PI * 2;
        b.heading += THREE.MathUtils.clamp(err, -dt * rate, dt * rate);
      };
      if (b.st <= 0) {
        if (d < 6 && b.state !== 'trot') { b.state = 'trot'; b.st = 5; }
        else if (b.state === 'graze' || b.state === 'walk') {
          if (d < 30 && Math.random() < 0.55) { b.state = 'stare'; b.st = 4 + Math.random() * 3; }
          else if (b.state === 'graze') {
            b.state = 'walk'; b.st = 6 + Math.random() * 8;
            const a = Math.random() * Math.PI * 2, r = 4 + Math.random() * 10;
            b.tx = b.hx + Math.cos(a) * r; b.tz = b.hz + Math.sin(a) * r;
          } else { b.state = 'graze'; b.st = 6 + Math.random() * 10; }
        } else { b.state = 'graze'; b.st = 5 + Math.random() * 9; }
      }
      let move = 0, headT = 0.62;
      if (b.state === 'walk') {
        const wx = b.tx - b.g.position.x, wz = b.tz - b.g.position.z;
        const wd = Math.hypot(wx, wz);
        if (wd > 1) { move = 1.1; turn(Math.atan2(wx, wz), 0.8); headT = 0.35; }
        else { b.state = 'graze'; b.st = 6 + Math.random() * 8; }
      } else if (b.state === 'trot') {
        move = 5.2; turn(Math.atan2(-dx, -dz), 2.2); headT = 0.05;
      } else if (b.state === 'stare') {
        turn(Math.atan2(dx, dz), 1.4); headT = 0.05;
        this.staring = true;
      } else {
        headT = 0.62 + Math.sin(t * 0.7 + b.hx) * 0.09;
        const dh = Math.hypot(b.g.position.x - b.hx, b.g.position.z - b.hz);
        if (dh > 8) { move = 0.5; turn(Math.atan2(b.hx - b.g.position.x, b.hz - b.g.position.z), 0.6); headT = 0.4; }
      }
      if (move > 0) {
        b.g.position.x += Math.sin(b.heading) * move * dt;
        b.g.position.z += Math.cos(b.heading) * move * dt;
      }
      b.g.position.y = terrainHeight(b.g.position.x, b.g.position.z);
      b.g.rotation.y = b.heading;
      b.head.rotation.x += (headT - b.head.rotation.x) * Math.min(1, dt * 3);
      const sw = b.state === 'trot' ? 0.6 : b.state === 'walk' ? 0.28 : (move > 0 ? 0.12 : 0);
      for (let i = 0; i < 4; i++) {
        b.legs[i].rotation.x = sw > 0 ? Math.sin(t * (b.state === 'trot' ? 9 : 4) + i * 1.9) * sw : b.legs[i].rotation.x * Math.max(0, 1 - dt * 6);
      }
    }
  }
}

// ---------- Foxes: shy wild foxes that appear at dawn and dusk ----------
class Foxes {
  constructor(scene, spawns) {
    this.spawns = spawns;
    this.foxes = [];
    const furMat  = new THREE.MeshLambertMaterial({ color: 0xc4612a });
    const darkMat = new THREE.MeshLambertMaterial({ color: 0x3a2417 });
    const whiteMat = new THREE.MeshLambertMaterial({ color: 0xf0e8d8 });

    for (const s of spawns) {
      const g = new THREE.Group();
      const body = new THREE.Mesh(new THREE.BoxGeometry(0.34, 0.32, 0.75), furMat);
      body.position.y = 0.42;
      g.add(body);
      const headPivot = new THREE.Group();
      headPivot.position.set(0, 0.55, 0.38);
      g.add(headPivot);
      const head = new THREE.Mesh(new THREE.BoxGeometry(0.26, 0.24, 0.3), furMat);
      head.position.set(0, 0.05, 0.1);
      headPivot.add(head);
      const snout = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.1, 0.16), darkMat);
      snout.position.set(0, 0.0, 0.3);
      headPivot.add(snout);
      for (const side of [-1, 1]) {
        const ear = new THREE.Mesh(new THREE.ConeGeometry(0.05, 0.14, 4), darkMat);
        ear.position.set(side * 0.08, 0.2, 0.05);
        headPivot.add(ear);
      }
      const chest = new THREE.Mesh(new THREE.BoxGeometry(0.2, 0.14, 0.2), whiteMat);
      chest.position.set(0, 0.3, 0.32);
      g.add(chest);
      // bushy tail with white tip
      const tailPivot = new THREE.Group();
      tailPivot.position.set(0, 0.45, -0.38);
      g.add(tailPivot);
      const tail = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.14, 0.42), furMat);
      tail.position.z = -0.2;
      tail.rotation.x = 0.3;
      tailPivot.add(tail);
      const tip = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.12, 0.12), whiteMat);
      tip.position.set(0, 0.14, -0.4);
      tailPivot.add(tip);
      // little legs
      const legs = [];
      for (const d of [[-0.11, 0.26], [0.11, 0.26], [-0.11, -0.26], [0.11, -0.26]]) {
        const p = new THREE.Group();
        p.position.set(d[0], 0.3, d[1]);
        const leg = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.3, 0.09), darkMat);
        leg.position.y = -0.15;
        p.add(leg);
        g.add(p);
        legs.push(p);
      }
      g.visible = false;
      scene.add(g);
      this.foxes.push({
        group: g, headPivot, tailPivot, legs,
        home: new THREE.Vector3(s.x, 0, s.z),
        target: new THREE.Vector3(s.x, 0, s.z),
        state: 'idle', timer: Math.random() * 4, speed: 0, alpha: 0
      });
    }
  }

  update(dt, t, presence /* 0..1 dawn/dusk factor */, riderPos) {
    for (const f of this.foxes) {
      // fade in/out by proximity to home + time-of-day presence
      const distHome = Math.hypot(f.group.position.x - f.home.x, f.group.position.z - f.home.z);
      if (presence > 0.25 && distHome < 60) f.alpha = Math.min(1, f.alpha + dt * 0.8);
      else f.alpha = Math.max(0, f.alpha - dt * 1.5);
      const vis = f.alpha > 0.03;
      if (f.group.visible !== vis) f.group.visible = vis;
      if (!vis) continue;
      f.group.scale.setScalar(Math.max(0.01, f.alpha));

      f.timer -= dt;
      const dToRider = Math.hypot(f.group.position.x - riderPos.x, f.group.position.z - riderPos.z);

      if (f.state === 'idle') {
        f.speed *= 0.85;
        // sniff around: turn head slowly
        f.headPivot.rotation.y = Math.sin(t * 1.7 + f.home.x) * 0.4;
        if (f.timer <= 0) {
          f.timer = 2 + Math.random() * 5;
          // dart to a nearby random point, or bolt if the rider is close
          const flee = dToRider < 14;
          const ang = flee ? Math.atan2(f.group.position.x - riderPos.x, f.group.position.z - riderPos.z) + (Math.random() - 0.5) : Math.random() * Math.PI * 2;
          const dist = flee ? 16 : 3 + Math.random() * 7;
          f.target.set(
            f.home.x + Math.sin(ang) * dist, 0,
            f.home.z + Math.cos(ang) * dist);
          f.speed = flee ? 9 : 2.2;
          f.state = 'move';
        }
      } else {
        const dx = f.target.x - f.group.position.x, dz = f.target.z - f.group.position.z;
        const d = Math.hypot(dx, dz);
        if (d < 0.4) { f.state = 'idle'; f.timer = 1 + Math.random() * 3; }
        else {
          const want = Math.atan2(dx, dz);
          // smooth turn toward target
          let da = want - f.group.rotation.y;
          while (da > Math.PI) da -= Math.PI * 2;
          while (da < -Math.PI) da += Math.PI * 2;
          f.group.rotation.y += da * Math.min(1, dt * 8);
          f.group.position.x += Math.sin(f.group.rotation.y) * f.speed * dt;
          f.group.position.z += Math.cos(f.group.rotation.y) * f.speed * dt;
          // scuttle animation
          const ph = t * (f.speed > 5 ? 22 : 14);
          f.legs.forEach((p, i) => { p.rotation.x = Math.sin(ph + (i % 2 ? Math.PI : 0) + (i > 1 ? Math.PI / 2 : 0)) * 0.6; });
        }
      }
      f.tailPivot.rotation.y = Math.sin(t * 3 + f.home.z) * 0.25;
      f.group.position.y = terrainHeight(f.group.position.x, f.group.position.z);
    }
  }

  // closest fox distance to a point (for the achievement check)
  nearestTo(pos) {
    let best = Infinity;
    for (const f of this.foxes) {
      if (!f.group.visible) continue;
      const d = Math.hypot(f.group.position.x - pos.x, f.group.position.z - pos.z);
      if (d < best) best = d;
    }
    return best;
  }
}

// ---------- Meteor shower: a rare midnight event — dozens of trailing stars ----------
class MeteorShower {
  constructor(scene, count = 40) {
    this.count = count;
    this.active = false;
    this.timer = 0;          // countdown to next spontaneous shower
    this.duration = 0;
    this.spawnAcc = 0;
    const pos = new Float32Array(count * 3);
    for (let i = 0; i < count * 3; i++) pos[i] = 0;
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    this.mat = new THREE.PointsMaterial({
      color: 0xfff4d8, size: 3.0, transparent: true, opacity: 0,
      depthWrite: false, blending: THREE.AdditiveBlending, fog: false, alphaMap: makeShadowTexture()
    });
    this.points = new THREE.Points(geo, this.mat);
    this.points.frustumCulled = false;
    this.points.visible = false;
    scene.add(this.points);
    this.geo = geo;
    // each meteor: pos + velocity + life
    this.meteors = [];
    for (let i = 0; i < count; i++) this.meteors.push({ x: 0, y: -9999, z: 0, vx: 0, vy: 0, vz: 0, life: 0 });
  }

  start(duration = 45) {
    this.active = true;
    this.duration = duration;
    this._told = false;
    // the radiant: one patch of sky every streak in this shower diverges from.
    // A real shower is near-parallel light from a single direction, not sparks
    // thrown in every bearing — the radiant is what makes it read as a shower.
    const az = Math.random() * Math.PI * 2;
    const el = 0.95 + Math.random() * 0.3;          // 54–72° above the horizon
    this.rad = new THREE.Vector3(Math.cos(az) * Math.cos(el), Math.sin(el), Math.sin(az) * Math.cos(el));
  }

  // returns true on the first frame a shower begins (for toasts/achievements)
  update(dt, nightFactor, riderPos) {
    if (!this.active) {
      // rare spontaneous showers: only deep at night, roughly every few minutes of riding
      this.timer -= dt;
      if (this.timer <= 0) {
        this.timer = 150 + Math.random() * 240;
        if (nightFactor > 0.85 && Math.random() < 0.5) this.start();
      }
      this.mat.opacity = Math.max(0, this.mat.opacity - dt);
      if (this.mat.opacity <= 0.01) this.points.visible = false;
      return false;
    }

    this.duration -= dt;
    let started = false;
    // latch: the first frame only — without this main.js re-fired the toast
    // every frame for the first five seconds of every shower
    if (this.duration > 40 && !this._told) { this._told = true; started = true; }
    if (this.duration <= 0) { this.active = false; this._told = false; }

    // fade in/out with the shower envelope
    const env = Math.min(1, Math.max(0, Math.min(this.duration, 45 - this.duration) / 4));
    this.mat.opacity = env * 0.95;
    this.points.visible = this.mat.opacity > 0.01;

    // spawn meteors above and around the rider, streaking down at an angle
    this.spawnAcc += dt * 14;
    const arr = this.geo.attributes.position.array;
    while (this.spawnAcc >= 1) {
      this.spawnAcc -= 1;
      const m = this.meteors.find(mm => mm.life <= 0);
      if (m) {
        m.life = 1.6 + Math.random() * 1.4;
        const R = this.rad;
        const jx = Math.random() - 0.5, jy = Math.random() - 0.5, jz = Math.random() - 0.5;
        // birthed around the radiant patch, flying away from it with a narrow cone
        m.x = riderPos.x + R.x * 340 + jx * 90;
        m.y = riderPos.y + R.y * 340 + jy * 50;
        m.z = riderPos.z + R.z * 340 + jz * 90;
        const spd = 70 + Math.random() * 60;
        m.vx = -R.x * spd + jx * spd * 0.12;
        m.vy = -R.y * spd + jy * spd * 0.12;
        m.vz = -R.z * spd + jz * spd * 0.12;
      }
    }
    for (let i = 0; i < this.count; i++) {
      const m = this.meteors[i];
      if (m.life > 0) {
        m.life -= dt;
        m.x += m.vx * dt; m.y += m.vy * dt; m.z += m.vz * dt;
        arr[i * 3] = m.x; arr[i * 3 + 1] = m.y; arr[i * 3 + 2] = m.z;
        if (m.y < terrainHeight(m.x, m.z)) m.life = 0;
      } else {
        arr[i * 3 + 1] = -9999;
      }
    }
    this.geo.attributes.position.needsUpdate = true;
    return started;
  }
}

// ---------- Petal drift: meadow petals on the wind, thickest in spring light ----------
class PetalDrift {
  constructor(scene, count = 70, color = 0xf5c8d8, size = 0.34) {
    this.count = count;
    const pos = new Float32Array(count * 3);
    this.seeds = [];
    for (let i = 0; i < count; i++) {
      // seed around the meadow and wolfwood edge where flowers live
      const cx = Math.random() < 0.7 ? 60 : -170;
      const cz = Math.random() < 0.7 ? 220 : 50;
      const s = {
        x: cx + (Math.random() - 0.5) * 140,
        z: cz + (Math.random() - 0.5) * 140,
        y: 1 + Math.random() * 6,
        phase: Math.random() * Math.PI * 2,
        spin: 1 + Math.random() * 2,
        driftX: 0.8 + Math.random() * 1.4,     // prevailing westerly drift
        fall: 0.25 + Math.random() * 0.35
      };
      this.seeds.push(s);
      pos[i * 3] = s.x; pos[i * 3 + 1] = s.y; pos[i * 3 + 2] = s.z;
    }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    this.mat = new THREE.PointsMaterial({
      color, size, transparent: true, opacity: 0,
      depthWrite: false, alphaMap: makeShadowTexture()
    });
    this.points = new THREE.Points(geo, this.mat);
    this.points.frustumCulled = false;
    scene.add(this.points);
    this.geo = geo;
    this.t = 0;
    this.seasonAllow = true;   // main.js gates this to spring
  }

  // petals ride the warm hours of clear days; gusts thicken them
  update(dt, dayLight, weatherType, windStrength) {
    const vis = dayLight > 0.35 && weatherType !== 'rain' && weatherType !== 'snow' && this.seasonAllow;
    this.mat.opacity += ((vis ? 0.75 : 0) - this.mat.opacity) * Math.min(1, dt * 0.8);
    if (this.mat.opacity <= 0.02) { this.points.visible = false; return; }
    this.points.visible = true;
    this.t += dt;
    const arr = this.geo.attributes.position.array;
    for (let i = 0; i < this.count; i++) {
      const s = this.seeds[i];
      // drift east-down, flutter on a sine, recycle when low or far
      s.x += s.driftX * dt * (1 + windStrength);
      s.z += Math.sin(this.t * 0.5 + s.phase) * dt * 0.8;
      s.y -= s.fall * dt * (0.6 + Math.sin(this.t * s.spin + s.phase) * 0.4);
      if (s.y < 0.3 || s.x > 440) {
        // recycle upwind and high
        s.x = -200 - Math.random() * 150;
        s.z = (Math.random() - 0.5) * 700;
        s.y = 5 + Math.random() * 8;
      }
      arr[i * 3] = s.x; arr[i * 3 + 1] = s.y; arr[i * 3 + 2] = s.z;
    }
    this.geo.attributes.position.needsUpdate = true;
  }
}

// ---------- Lightning bolts: a visible jagged strike in the storm sky ----------
class LightningBolt {
  constructor(scene) {
    this.group = new THREE.Group();
    this.segs = [];
    const mat = new THREE.MeshBasicMaterial({
      color: 0xeaf2ff, transparent: true, opacity: 0,
      fog: false, depthWrite: false, blending: THREE.AdditiveBlending
    });
    this.mat = mat;
    // a pool of bolt segments (thin stretched boxes), reused per strike
    for (let i = 0; i < 14; i++) {
      const m = new THREE.Mesh(new THREE.BoxGeometry(1, 1, 1), mat);
      m.visible = false;
      this.group.add(m);
      this.segs.push(m);
    }
    // branch bolts
    this.branches = [];
    for (let i = 0; i < 4; i++) {
      const m = new THREE.Mesh(new THREE.BoxGeometry(1, 1, 1), mat);
      m.visible = false;
      this.group.add(m);
      this.branches.push(m);
    }
    scene.add(this.group);
    this.life = 0;
  }

  // strike at a world position (usually far away, high up)
  strike(x, z) {
    const topY = 240 + Math.random() * 80;
    const groundY = terrainHeight(x, z);
    let px = x + (Math.random() - 0.5) * 120, py = topY, pz = z + (Math.random() - 0.5) * 120;
    const steps = this.segs.length;
    for (let i = 0; i < steps; i++) {
      const frac = (i + 1) / steps;
      const nx = x + (px - x) * 0 ; // placeholder
      const tx = x + (Math.random() - 0.5) * 60 * (1 - frac);
      const tz = z + (Math.random() - 0.5) * 60 * (1 - frac);
      const ty = topY + (groundY - topY) * frac;
      // segment from previous point to this one
      const dx = tx - px, dy = ty - py, dz = tz - pz;
      const len = Math.hypot(dx, dy, dz);
      const m = this.segs[i];
      m.visible = true;
      m.position.set((px + tx) / 2, (py + ty) / 2, (pz + tz) / 2);
      m.scale.set(1.6 + Math.random() * 1.4, len, 1.6 + Math.random() * 1.4);
      m.lookAt(tx, ty, tz);
      m.rotateX(Math.PI / 2);
      px = tx; py = ty; pz = tz;
    }
    // a couple of branches near the top
    for (let b = 0; b < this.branches.length; b++) {
      const m = this.branches[b];
      if (Math.random() < 0.6) {
        const a = Math.random() * Math.PI * 2;
        const len = 30 + Math.random() * 50;
        m.visible = true;
        m.position.set(x + (Math.random() - 0.5) * 40, topY - 40 - Math.random() * 80, z + (Math.random() - 0.5) * 40);
        m.scale.set(1, len, 1);
        m.rotation.set(Math.random() * 0.8 - 0.4, a, Math.random() * 0.8 - 0.4);
      } else m.visible = false;
    }
    this.life = 0.32;
  }

  update(dt) {
    if (this.life <= 0) { if (this.mat.opacity !== 0) this.mat.opacity = 0; return; }
    this.life -= dt;
    // strobe: bright, dim, bright, then fade — like a real forked strike
    const t = this.life;
    this.mat.opacity = (Math.sin(t * 55) > -0.2 ? 1 : 0.25) * Math.min(1, t / 0.32);
    if (this.life <= 0) {
      for (const m of this.segs) m.visible = false;
      for (const m of this.branches) m.visible = false;
    }
  }
}

// ---------- Water glints: sun sparkle dancing on the river and spring ----------
class WaterGlints {
  constructor(scene, count = 90) {
    this.count = count;
    const pos = new Float32Array(count * 3);
    this.seeds = [];
    for (let i = 0; i < count; i++) {
      // scatter along the river meander + a ring around the spring pool
      let x, z;
      if (i < count * 0.75) {
        const zz = (Math.random() - 0.5) * WORLD.SIZE * 0.9;
        const rx = -10 + Math.sin(zz * 0.01) * 30;
        x = rx + (Math.random() - 0.5) * 30;
        z = zz;
      } else {
        const a = Math.random() * Math.PI * 2;
        const r = Math.random() * 11;
        x = 220 + Math.cos(a) * r;
        z = 180 + Math.sin(a) * r;
      }
      const y = (Math.abs(x - 220) < 14 && Math.abs(z - 180) < 14)
        ? terrainHeight(220, 180) + 0.75          // spring pool surface
        : WORLD.WATER_LEVEL - 3.6;                 // river surface
      this.seeds.push({ x, y, z, phase: Math.random() * Math.PI * 2, speed: 2 + Math.random() * 4 });
      pos[i * 3] = x; pos[i * 3 + 1] = y; pos[i * 3 + 2] = z;
    }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    geo.setAttribute('color', new THREE.BufferAttribute(new Float32Array(count * 3), 3));
    this.mat = new THREE.PointsMaterial({
      color: 0xffffff, size: 0.5, transparent: true, opacity: 0,
      vertexColors: true,
      depthWrite: false, blending: THREE.AdditiveBlending, alphaMap: makeShadowTexture()
    });
    this.points = new THREE.Points(geo, this.mat);
    this.points.frustumCulled = false;
    scene.add(this.points);
    this.geo = geo;
  }

  // glints ride the light: the low golden sun by day, the moon by night
  update(dt, dayLight, duskFactor, nightFactor = 0, moon = null, moonPhase = 0) {
    const t = performance.now() * 0.001;
    const dayVis = dayLight > 0.15;
    const moonUp = !!moon && moon.position.y > 60;
    const nightVis = !dayVis && nightFactor > 0.3 && moonUp;
    const target = dayVis ? (0.35 + duskFactor * 0.5)
      : (nightVis ? 0.3 * nightFactor * (0.45 + 0.55 * moonPhase) : 0);
    this.mat.opacity += (target - this.mat.opacity) * Math.min(1, dt * 2);
    if (this.mat.opacity <= 0.02) { this.points.visible = false; return; }
    this.points.visible = true;
    const arr = this.geo.attributes.position.array;
    const col = this.geo.attributes.color.array;
    const base = dayVis ? [1.0, 0.96, 0.85] : [0.62, 0.76, 1.0];
    // the bank side facing the moon shimmers a shade brighter
    let mx = 0;
    if (!dayVis && moonUp) {
      const ml = Math.hypot(moon.position.x, moon.position.z) || 1;
      mx = moon.position.x / ml;
    }
    for (let i = 0; i < this.count; i++) {
      const s = this.seeds[i];
      const tw = Math.max(0, Math.sin(t * (dayVis ? s.speed : s.speed * 0.45) + s.phase));
      arr[i * 3] = s.x + Math.sin(t * 0.4 + s.phase) * 0.8;
      arr[i * 3 + 1] = s.y + 0.05;
      arr[i * 3 + 2] = s.z + Math.cos(t * 0.3 + s.phase) * 0.8;
      let b;
      if (dayVis) {
        b = tw;
      } else {
        // sparse, slower shimmer than the sun's, brighter on the moon's side
        const gate = tw > 0.45 ? 1 : 0.1;
        const ox = (s.x - (-10 + Math.sin(s.z * 0.01) * 30)) / 15;
        const dirF = 0.55 + 0.45 * Math.max(-1, Math.min(1, ox * mx));
        b = tw * gate * dirF * (0.5 + 0.5 * moonPhase);
      }
      col[i * 3] = base[0] * b;
      col[i * 3 + 1] = base[1] * b;
      col[i * 3 + 2] = base[2] * b;
    }
    this.geo.attributes.position.needsUpdate = true;
    this.geo.attributes.color.needsUpdate = true;
    this.mat.size = dayVis ? 0.4 + Math.max(0, Math.sin(t * 1.3)) * 0.25 : 0.34;
  }
}

// ---------- Dawn mist: a low veil drifting through the valley at first light ----------
class MistField {
  constructor(scene, count = 34) {
    this.scene = scene;
    this.sprites = [];
    this.factor = 0;        // 0 = clear air, 1 = peak of the dawn veil
    this.notified = false;  // toast fires once per dawn

    // one soft radial blob, drawn once and shared by every veil
    const cv = document.createElement('canvas');
    cv.width = cv.height = 128;
    const c2 = cv.getContext('2d');
    const grad = c2.createRadialGradient(64, 64, 4, 64, 64, 62);
    grad.addColorStop(0, 'rgba(255,255,255,0.9)');
    grad.addColorStop(0.5, 'rgba(255,255,255,0.35)');
    grad.addColorStop(1, 'rgba(255,255,255,0)');
    c2.fillStyle = grad;
    c2.fillRect(0, 0, 128, 128);
    const tex = new THREE.CanvasTexture(cv);

    // zones: the low ground where mist pools — central valley, south fields,
    // Wolfwood edge, east meadows, south hills, and the spring hollow
    const zones = [
      { x: 0, z: 120, r: 150, n: 8 },
      { x: 60, z: 255, r: 110, n: 6 },
      { x: -160, z: 40, r: 110, n: 6 },
      { x: 175, z: -55, r: 100, n: 6 },
      { x: -60, z: -195, r: 110, n: 5 },
      { x: 215, z: 175, r: 70, n: 3 }
    ];
    let placed = 0;
    for (const zn of zones) {
      for (let i = 0; i < zn.n && placed < count; i++, placed++) {
        const a = Math.random() * Math.PI * 2;
        const d = Math.sqrt(Math.random()) * zn.r;
        const x = zn.x + Math.cos(a) * d;
        const z = zn.z + Math.sin(a) * d;
        const mat = new THREE.SpriteMaterial({ map: tex, transparent: true, opacity: 0, depthWrite: false, fog: true, color: 0xeef2f6 });
        const s = new THREE.Sprite(mat);
        const w = 26 + Math.random() * 34;
        s.scale.set(w, w * 0.4, 1);
        s.position.set(x, terrainHeight(x, z) + 1.2 + Math.random() * 2.4, z);
        scene.add(s);
        this.sprites.push({
          s, mat, zone: zn, hw: w / 2,
          vx: 0.5 + Math.random() * 0.9,          // a slow wind from the west
          vz: (Math.random() - 0.5) * 0.5,
          gain: 0.5 + Math.random() * 0.45,
          ph: Math.random() * Math.PI * 2,
          sp: 0.1 + Math.random() * 0.2
        });
      }
    }
    this._cool = new THREE.Color(0xdde6f2);
    this._warm = new THREE.Color(0xf8e6c8);
    this._tint = new THREE.Color();
  }

  // time: DayNight's 0..1 clock (0.25 = sunrise). Returns the current mist factor.
  update(dt, time, cam) {
    // a dawn bell: the veil peaks a little after first light and is gone by mid-morning
    let d = Math.abs(time - 0.28);
    d = Math.min(d, 1 - d);                        // wrap around midnight
    const bell = Math.max(0, 1 - (d / 0.115) * (d / 0.115));
    this.factor += (bell - this.factor) * Math.min(1, dt * 0.5);
    const f = this.factor;
    const vis = f > 0.02;
    // golden just after sunrise, cooling toward white as the morning grows
    const warm = Math.max(0, 1 - Math.abs(time - 0.3) / 0.09);
    this._tint.copy(this._cool).lerp(this._warm, warm * 0.85);
    const t = performance.now() * 0.001;
    for (const p of this.sprites) {
      p.s.visible = vis;
      if (!vis) continue;
      p.mat.color.copy(this._tint);
      // drift with the wind; wrap back to the upwind side when the veil leaves its zone
      p.s.position.x += p.vx * dt;
      p.s.position.z += p.vz * dt;
      const dx = p.s.position.x - p.zone.x, dz = p.s.position.z - p.zone.z;
      const lim = p.zone.r + 24;
      if (dx * dx + dz * dz > lim * lim) {
        p.s.position.x = p.zone.x - p.zone.r * (0.6 + Math.random() * 0.4);
        p.s.position.z = p.zone.z + (Math.random() - 0.5) * p.zone.r * 1.4;
        p.s.position.y = terrainHeight(p.s.position.x, p.s.position.z) + 1.2 + Math.random() * 2.4;
      }
      // each veil breathes on its own rhythm
      const breathe = 0.55 + 0.45 * Math.sin(t * p.sp + p.ph);
      let op = f * p.gain * breathe * 0.34;
      // a veil the camera is near or sitting inside must not become a flat
      // sheet across the whole screen — fade each veil out relative to its
      // own width, so big veils fade from farther away
      if (cam) {
        const ddx = cam.position.x - p.s.position.x;
        const ddy = cam.position.y - p.s.position.y;
        const ddz = cam.position.z - p.s.position.z;
        const near = Math.min(1, Math.max(0, (Math.sqrt(ddx * ddx + ddy * ddy + ddz * ddz) - p.hw * 1.6) / (p.hw * 1.4)));
        op *= near;
      }
      p.mat.opacity = op;
    }
    return f;
  }
}

// ---------- Daytime bird flocks: a loose band crossing the high sky ----------
// Every couple of minutes in good light, a flock wanders over the valley —
// the daytime sky's answer to the evening murmuration.
class SkyFlock {
  constructor(scene, count = 18) {
    this.scene = scene;
    this.active = false;
    this.timer = 35 + Math.random() * 50;   // the first crossing comes sooner
    this.head = 0;
    this.dir = 1;
    this.startX = 0; this.z0 = 0; this.y0 = 80;
    this.speed = 13;
    this.group = new THREE.Group();
    this.group.visible = false;
    scene.add(this.group);
    const bodyMat = new THREE.MeshLambertMaterial({ color: 0x3a3f4a });
    const wingMat = new THREE.MeshLambertMaterial({ color: 0x2e323c, side: THREE.DoubleSide });
    this.birds = [];
    for (let i = 0; i < count; i++) {
      const b = new THREE.Group();
      const body = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.18, 0.72), bodyMat);
      b.add(body);
      const wl = new THREE.Mesh(new THREE.PlaneGeometry(1.15, 0.42), wingMat);
      wl.position.set(-0.62, 0.06, 0);
      const wr = new THREE.Mesh(new THREE.PlaneGeometry(1.15, 0.42), wingMat);
      wr.position.set(0.62, 0.06, 0);
      b.add(wl, wr);
      b.userData = {
        ox: (Math.random() - 0.5) * 28,
        oy: (Math.random() - 0.5) * 11,
        oz: (Math.random() - 0.5) * 28,
        ph: Math.random() * Math.PI * 2,
        sp: 0.8 + Math.random() * 0.45
      };
      this.group.add(b);
      this.birds.push({ g: b, wl, wr });
    }
  }

  launch() {
    this.dir = Math.random() < 0.5 ? 1 : -1;
    this.startX = -this.dir * 340;
    this.z0 = (Math.random() - 0.5) * 560;
    this.y0 = 68 + Math.random() * 32;
    this.head = 0;
    this.speed = 11 + Math.random() * 5;
    this.active = true;
    this.group.visible = true;
  }

  update(dt, dayLight) {
    if (!this.active) {
      this.timer -= dt;
      if (this.timer <= 0) {
        this.timer = 100 + Math.random() * 140;
        if (dayLight > 0.45 && Math.random() < 0.65) this.launch();
      }
      return;
    }
    this.head += this.speed * dt;
    if (this.head > 660) {
      this.active = false;
      this.group.visible = false;
      return;
    }
    const t = performance.now() * 0.001;
    this.group.position.set(
      this.startX + this.dir * this.head,
      this.y0 + Math.sin(this.head * 0.01) * 4,
      this.z0 + Math.sin(this.head * 0.006) * 18
    );
    this.group.rotation.y = this.dir > 0 ? Math.PI / 2 : -Math.PI / 2;
    for (const bd of this.birds) {
      const u = bd.g.userData;
      bd.g.position.set(
        u.ox + Math.sin(t * 0.7 + u.ph) * 1.7,
        u.oy + Math.sin(t * 1.1 + u.ph * 2) * 0.9,
        u.oz
      );
      const flap = Math.sin(t * 7 * u.sp + u.ph);
      bd.wl.rotation.z = flap * 0.55;
      bd.wr.rotation.z = -flap * 0.55;
    }
  }
}

// ---------- Ripples: expanding rings where a stone skips the water ----------
class RipplePool {
  constructor(scene, n = 10) {
    this.items = [];
    const geo = new THREE.RingGeometry(0.5, 0.72, 26);
    geo.rotateX(-Math.PI / 2);
    for (let i = 0; i < n; i++) {
      const mat = new THREE.MeshBasicMaterial({
        color: 0xdfefff, transparent: true, opacity: 0,
        depthWrite: false, side: THREE.DoubleSide
      });
      const m = new THREE.Mesh(geo, mat);
      m.visible = false;
      scene.add(m);
      this.items.push({ mesh: m, t: 0, dur: 1, max: 4 });
    }
    this.cursor = 0;
  }

  spawn(x, y, z, maxScale = 4, dur = 1) {
    const it = this.items[this.cursor];
    this.cursor = (this.cursor + 1) % this.items.length;
    it.mesh.position.set(x, y, z);
    it.mesh.scale.setScalar(0.4);
    it.mesh.material.opacity = 0.7;
    it.mesh.visible = true;
    it.t = 0; it.dur = dur; it.max = maxScale;
  }

  update(dt) {
    for (const it of this.items) {
      if (!it.mesh.visible) continue;
      it.t += dt;
      const p = it.t / it.dur;
      if (p >= 1) { it.mesh.visible = false; continue; }
      it.mesh.scale.setScalar(0.4 + p * it.max);
      it.mesh.material.opacity = 0.7 * (1 - p) * (1 - p);
    }
  }
}

// ---------- Rain rings: where storm rain strikes the river and the spring ----------
class RainRings {
  constructor(scene, n = 26) {
    this.items = [];
    const geo = new THREE.RingGeometry(0.26, 0.4, 20);
    geo.rotateX(-Math.PI / 2);
    for (let i = 0; i < n; i++) {
      const mat = new THREE.MeshBasicMaterial({
        color: 0xbcd6e4, transparent: true, opacity: 0,
        depthWrite: false, side: THREE.DoubleSide
      });
      const m = new THREE.Mesh(geo, mat);
      m.visible = false;
      scene.add(m);
      this.items.push({ mesh: m, t: 0 });
    }
    this.cursor = 0;
    this.acc = 0;
  }

  spawn(x, y, z) {
    const it = this.items[this.cursor];
    this.cursor = (this.cursor + 1) % this.items.length;
    it.mesh.position.set(x, y, z);
    it.mesh.scale.setScalar(0.5);
    it.mesh.material.opacity = 0.5;
    it.mesh.visible = true;
    it.t = 0;
  }

  // intensity 0..1 of falling rain; rings only where the water is
  update(dt, riderPos, intensity) {
    if (intensity > 0.25) {
      this.acc += dt * intensity * 14;
      while (this.acc >= 1) {
        this.acc -= 1;
        if (Math.random() < 0.3 && Math.abs(riderPos.x - 220) < 70 && Math.abs(riderPos.z - 180) < 70) {
          const a = Math.random() * Math.PI * 2, r = Math.random() * 10;
          this.spawn(220 + Math.cos(a) * r, terrainHeight(220, 180) + 0.68, 180 + Math.sin(a) * r);
        } else {
          const z = riderPos.z + (Math.random() - 0.5) * 100;
          const x = riverCenterX(z) + (Math.random() - 0.5) * 34;
          this.spawn(x, WORLD.WATER_LEVEL + 0.06, z);
        }
      }
    } else {
      this.acc = 0;
    }
    for (const it of this.items) {
      if (!it.mesh.visible) continue;
      it.t += dt;
      const p = it.t / 0.7;
      if (p >= 1) { it.mesh.visible = false; continue; }
      it.mesh.scale.setScalar(0.5 + p * 2.6);
      it.mesh.material.opacity = 0.5 * (1 - p) * (1 - p);
    }
  }
}

// ---------- Hearth smoke: village chimneys breathe at dawn, dusk and dark ----------
class ChimneySmoke {
  constructor(scene, spots, puffsPer = 3) {
    this.items = [];
    const geo = new THREE.SphereGeometry(0.55, 7, 6);
    for (const sp of spots) {
      for (let k = 0; k < puffsPer; k++) {
        const mat = new THREE.MeshBasicMaterial({
          color: 0xcfc9be, transparent: true, opacity: 0, depthWrite: false
        });
        const m = new THREE.Mesh(geo, mat);
        m.visible = false;
        scene.add(m);
        this.items.push({
          m, mat, sp,
          p: (k + Math.random() * 0.3) / puffsPer,
          dur: 5 + Math.random() * 3,
          drift: 0.5 + Math.random() * 0.5
        });
      }
    }
  }

  update(dt, intensity, wind) {
    for (const it of this.items) {
      it.p += dt / it.dur;
      if (it.p >= 1) it.p -= 1;
      const p = it.p;
      const vis = intensity > 0.04 && p < 0.92;
      it.m.visible = vis;
      if (!vis) { it.mat.opacity = 0; continue; }
      const rise = p * 5.2;
      const sway = Math.sin(p * 9 + it.sp.x) * 0.3;
      it.m.position.set(
        it.sp.x + it.drift * wind * p * p * 3 + sway,
        it.sp.y + rise,
        it.sp.z + Math.cos(p * 7 + it.sp.z) * 0.2
      );
      it.m.scale.setScalar(0.5 + p * 2.1);
      it.mat.opacity = Math.sin(p * Math.PI) * 0.26 * intensity;
    }
  }
}

// ---------- Cloud shadows: soft dark patches sliding along under the drifting clouds ----------
// The ambient lines promised "clouds race overhead, casting quick shadows over the
// hills" — this is the promise made good. One blob per cloud, sitting on whatever
// terrain is below it, fading out at night and in storm gloom.
function makeShadowTexture() {
  const cv = document.createElement('canvas');
  cv.width = cv.height = 128;
  const ctx = cv.getContext('2d');
  // alphaMap reads the GREEN channel, so fade white->black opaquely, not by alpha
  const g = ctx.createRadialGradient(64, 64, 6, 64, 64, 64);
  g.addColorStop(0, 'rgb(255,255,255)');
  g.addColorStop(0.5, 'rgb(150,150,150)');
  g.addColorStop(1, 'rgb(0,0,0)');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, 128, 128);
  const tex = new THREE.CanvasTexture(cv);
  return tex;
}

class CloudShadows {
  constructor(scene, clouds) {
    this.clouds = clouds;
    this.mat = new THREE.MeshBasicMaterial({
      color: 0x0a141e, transparent: true, opacity: 0,
      alphaMap: makeShadowTexture(), depthWrite: false
    });
    const geo = new THREE.CircleGeometry(1, 22);
    geo.rotateX(-Math.PI / 2);
    this.items = [];
    for (const c of clouds.children) {
      const m = new THREE.Mesh(geo, this.mat);
      const span = 46 + Math.random() * 34;              // a cloud is wide, not round
      m.scale.set(span, 1, span * (0.55 + Math.random() * 0.3));
      m.renderOrder = 2;
      m.visible = false;
      scene.add(m);
      this.items.push(m);
    }
    this.vis = 0;
  }

  update(dt, dayLight, stormI) {
    // daytime only; rain already darkens the world, so halve them there
    const target = Math.max(0, Math.min(1, dayLight)) * 0.21 * (1 - stormI * 0.5);
    this.vis += (target - this.vis) * Math.min(1, dt * 2);
    this.mat.opacity = this.vis;
    const show = this.vis > 0.005;
    const cs = this.clouds.children;
    for (let i = 0; i < this.items.length; i++) {
      const m = this.items[i], c = cs[i];
      // keep shadows off the void beyond the terrain edge
      m.visible = show && Math.abs(c.position.x) < 440 && Math.abs(c.position.z) < 440;
      if (!m.visible) continue;
      // sit on the ground under the cloud: sample centre + edges, take the highest
      let gy = -1e9;
      const r = m.scale.x * 0.55;
      const cx = c.position.x, cz = c.position.z;
      const hs = [
        terrainHeight(cx, cz),
        terrainHeight(cx + r, cz), terrainHeight(cx - r, cz),
        terrainHeight(cx, cz + r), terrainHeight(cx, cz - r)
      ];
      for (const h of hs) if (h > gy) gy = h;
      m.position.set(cx, gy + 0.35, cz);
    }
  }
}

// ---------- Dawn dew: every blade near the rider tipped with a small light ----------
// A ring of twinkling points that follows the rider, alive only in the first hour
// of daylight — the valley's way of saying the night left something behind.
class DewSparkle {
  constructor(scene, count = 240) {
    this.count = count;
    this.center = new THREE.Vector2(1e9, 1e9);
    this.pts = [];
    const pos = new Float32Array(count * 3);
    const col = new Float32Array(count * 3);
    for (let i = 0; i < count; i++) {
      const a = Math.random() * Math.PI * 2;
      const r = 3 + Math.sqrt(Math.random()) * 24;
      this.pts.push({
        ox: Math.cos(a) * r, oz: Math.sin(a) * r,
        yOff: 0.12 + Math.random() * 0.45,
        ph: Math.random() * Math.PI * 2,
        sp: 5 + Math.random() * 9
      });
    }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    geo.setAttribute('color', new THREE.BufferAttribute(col, 3));
    // round soft sprite: white core fading to black (additive — black adds nothing),
    // or the points render as hard little squares
    const cv = document.createElement('canvas');
    cv.width = cv.height = 32;
    const ctx = cv.getContext('2d');
    const grad = ctx.createRadialGradient(16, 16, 0, 16, 16, 16);
    grad.addColorStop(0, 'rgb(255,255,255)');
    grad.addColorStop(0.4, 'rgb(120,120,120)');
    grad.addColorStop(1, 'rgb(0,0,0)');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, 32, 32);
    this.mat = new THREE.PointsMaterial({
      size: 0.22, map: new THREE.CanvasTexture(cv), vertexColors: true, transparent: true,
      blending: THREE.AdditiveBlending, depthWrite: false
    });
    this.points = new THREE.Points(geo, this.mat);
    this.points.frustumCulled = false;
    this.points.visible = false;
    scene.add(this.points);
    this.geo = geo;
    this.win = 0;
  }

  update(dt, time, riderPos) {
    // the dew window: a triangle peaking at mid-morning-light, 0.20 -> 0.42
    const w = Math.max(0, 1 - Math.abs(time - 0.31) / 0.11);
    this.win = w;
    if (w <= 0.01) { this.points.visible = false; return; }
    this.points.visible = true;
    // re-seed the ring when the rider has moved on
    const cx = riderPos.x, cz = riderPos.z;
    if (Math.hypot(cx - this.center.x, cz - this.center.y) > 9) {
      this.center.set(cx, cz);
      const pa = this.geo.attributes.position.array;
      for (let i = 0; i < this.count; i++) {
        const p = this.pts[i];
        const x = cx + p.ox, z = cz + p.oz;
        pa[i * 3] = x;
        pa[i * 3 + 1] = terrainHeight(x, z) + p.yOff;
        pa[i * 3 + 2] = z;
      }
      this.geo.attributes.position.needsUpdate = true;
    }
    // twinkle: a slow sine sharpened to a spark, carried by the window
    const t = performance.now() * 0.001;
    const ca = this.geo.attributes.color.array;
    for (let i = 0; i < this.count; i++) {
      const p = this.pts[i];
      const s = Math.sin(t * p.sp + p.ph);
      const tw = s > 0 ? s * s * s : 0;
      const c = tw * w * 0.85;
      ca[i * 3] = c * 0.72;
      ca[i * 3 + 1] = c * 0.88;
      ca[i * 3 + 2] = c;
    }
    this.geo.attributes.color.needsUpdate = true;
  }
}

// ---------- frost glitter: winter nights turn the valley into scattered diamonds ----------
// The morning-dew trick inverted: additive sparkles only read on dark ground,
// so this waits for deep winter after nightfall, when the snow goes blue-black.
class FrostSparkle {
  constructor(scene, count = 260) {
    this.count = count;
    this.center = new THREE.Vector2(1e9, 1e9);
    this.pts = [];
    const pos = new Float32Array(count * 3);
    const col = new Float32Array(count * 3);
    for (let i = 0; i < count; i++) {
      const a = Math.random() * Math.PI * 2;
      const r = 3 + Math.sqrt(Math.random()) * 25;
      this.pts.push({
        ox: Math.cos(a) * r, oz: Math.sin(a) * r,
        yOff: 0.1 + Math.random() * 0.45,
        ph: Math.random() * Math.PI * 2,
        sp: 2 + Math.random() * 5
      });
    }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    geo.setAttribute('color', new THREE.BufferAttribute(col, 3));
    const cv = document.createElement('canvas');
    cv.width = cv.height = 32;
    const ctx = cv.getContext('2d');
    const grad = ctx.createRadialGradient(16, 16, 0, 16, 16, 16);
    grad.addColorStop(0, 'rgb(255,255,255)');
    grad.addColorStop(0.35, 'rgb(110,110,110)');
    grad.addColorStop(1, 'rgb(0,0,0)');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, 32, 32);
    this.mat = new THREE.PointsMaterial({
      size: 0.2, map: new THREE.CanvasTexture(cv), vertexColors: true, transparent: true,
      blending: THREE.AdditiveBlending, depthWrite: false
    });
    this.points = new THREE.Points(geo, this.mat);
    this.points.frustumCulled = false;
    this.points.visible = false;
    scene.add(this.points);
    this.geo = geo;
    this.win = 0;
    this.toasted = false;
  }

  update(dt, nightFactor, snowMix, riderPos) {
    // only once the snow is deep AND the night has darkened it
    const w = Math.min(1, Math.max(0, (snowMix - 0.5) / 0.4)) *
              Math.min(1, Math.max(0, (nightFactor - 0.35) / 0.3));
    this.win = w;
    if (w <= 0.02) { this.points.visible = false; return; }
    this.points.visible = true;
    // re-seed the ring when the rider has moved on
    const cx = riderPos.x, cz = riderPos.z;
    if (Math.hypot(cx - this.center.x, cz - this.center.y) > 9) {
      this.center.set(cx, cz);
      const pa = this.geo.attributes.position.array;
      for (let i = 0; i < this.count; i++) {
        const p = this.pts[i];
        const x = cx + p.ox, z = cz + p.oz;
        pa[i * 3] = x;
        pa[i * 3 + 1] = terrainHeight(x, z) + p.yOff;
        pa[i * 3 + 2] = z;
      }
      this.geo.attributes.position.needsUpdate = true;
    }
    const t = performance.now() * 0.001;
    const ca = this.geo.attributes.color.array;
    for (let i = 0; i < this.count; i++) {
      const p = this.pts[i];
      const s = Math.sin(t * p.sp + p.ph);
      // a faint standing shimmer plus a sharp diamond flash on top
      const tw = s > 0 ? 0.22 * s * s + 0.78 * Math.pow(s, 6) : 0;
      const c = tw * w;
      ca[i * 3] = c * 0.65;
      ca[i * 3 + 1] = c * 0.85;
      ca[i * 3 + 2] = c;
    }
    this.geo.attributes.color.needsUpdate = true;
  }
}

// ---------- The village cat: a small warmth with opinions ----------
// Sits, wanders a few metres, watches the rider pass, and accepts pets.
class VillageCat {
  constructor(scene, ax, az) {
    this.ax = ax; this.az = az;
    const g = new THREE.Group();
    const fur = new THREE.MeshLambertMaterial({ color: 0x37343c });
    const furLight = new THREE.MeshLambertMaterial({ color: 0x4a4650 });
    const body = new THREE.Mesh(new THREE.BoxGeometry(0.62, 0.3, 0.26), fur);
    body.position.y = 0.3;
    g.add(body);
    const chest = new THREE.Mesh(new THREE.BoxGeometry(0.2, 0.22, 0.2), furLight);
    chest.position.set(0.26, 0.26, 0);
    g.add(chest);
    const head = new THREE.Mesh(new THREE.BoxGeometry(0.26, 0.24, 0.24), fur);
    head.position.set(0.36, 0.52, 0);
    g.add(head);
    this.head = head;
    for (const s of [-1, 1]) {
      const ear = new THREE.Mesh(new THREE.ConeGeometry(0.06, 0.14, 4), fur);
      ear.position.set(0.36, 0.7, s * 0.08);
      g.add(ear);
    }
    const tailPivot = new THREE.Group();
    tailPivot.position.set(-0.3, 0.36, 0);
    const tail = new THREE.Mesh(new THREE.BoxGeometry(0.4, 0.07, 0.07), fur);
    tail.position.x = -0.2;
    tailPivot.add(tail);
    g.add(tailPivot);
    this.tail = tailPivot;
    this.legs = [];
    for (const [lx, lz] of [[0.22, 0.09], [0.22, -0.09], [-0.2, 0.09], [-0.2, -0.09]]) {
      const leg = new THREE.Mesh(new THREE.BoxGeometry(0.07, 0.22, 0.07), fur);
      leg.position.set(lx, 0.11, lz);
      g.add(leg);
      this.legs.push(leg);
    }
    const y = terrainHeight(ax, az);
    g.position.set(ax, y, az);
    scene.add(g);
    this.group = g;
    this.state = 'sit';
    this.t = 4 + Math.random() * 6;
    this.tx = ax; this.tz = az;
    this.lean = 0;
    this.phase = Math.random() * 7;
  }

  pet() {
    this.lean = 0.6;
    return true;
  }

  update(dt, riderPos, t) {
    const g = this.group;
    this.t -= dt;
    if (this.state === 'sit') {
      // tail sways; a watching cat turns its head toward the rider
      this.tail.rotation.y = Math.sin(t * 1.6 + this.phase) * 0.35;
      this.tail.rotation.z = 0.25 + Math.sin(t * 0.9 + this.phase) * 0.1;
      const d = Math.hypot(riderPos.x - g.position.x, riderPos.z - g.position.z);
      if (d < 5) {
        const want = Math.atan2(-(riderPos.z - g.position.z), riderPos.x - g.position.x) - g.rotation.y;
        this.head.rotation.y += (Math.max(-0.7, Math.min(0.7, want)) - this.head.rotation.y) * Math.min(1, dt * 3);
      }
      for (const leg of this.legs) leg.rotation.x *= 0.85;
      if (this.t <= 0) {
        // pick a wander point a few metres out and stand up
        this.state = 'walk';
        this.t = 3 + Math.random() * 3;
        const a = Math.random() * Math.PI * 2, r = 2 + Math.random() * 5;
        this.tx = this.ax + Math.cos(a) * r;
        this.tz = this.az + Math.sin(a) * r;
      }
    } else {
      const dx = this.tx - g.position.x, dz = this.tz - g.position.z;
      const d = Math.hypot(dx, dz);
      if (d < 0.15 || this.t <= 0) {
        this.state = 'sit';
        this.t = 5 + Math.random() * 8;
        this.head.rotation.y *= 0.9;
      } else {
        const sp = 0.9;
        g.position.x += (dx / d) * sp * dt;
        g.position.z += (dz / d) * sp * dt;
        g.rotation.y += (Math.atan2(-dz, dx) - g.rotation.y) * Math.min(1, dt * 4);
        const sw = Math.sin(t * 9 + this.phase) * 0.5;
        this.legs[0].rotation.x = sw; this.legs[3].rotation.x = sw;
        this.legs[1].rotation.x = -sw; this.legs[2].rotation.x = -sw;
        this.tail.rotation.y = Math.sin(t * 3 + this.phase) * 0.2;
      }
    }
    g.position.y = terrainHeight(g.position.x, g.position.z);
    if (this.lean > 0) {
      this.lean -= dt;
      const k = Math.sin(Math.max(0, this.lean) / 0.6 * Math.PI);
      this.head.position.y = 0.52 - k * 0.06;
      g.children[0].scale.y = 1 + k * 0.12;   // the body, a soft squash of a purr
    }
  }
}

// ---------- River otters: the river's own residents ----------
// Swim the current, dive when a rider comes too close, surface a bend ahead,
// and sometimes haul out on the bank to sit up and wash their face.
class RiverOtter {
  constructor(scene, count = 3, ripples = null) {
    this.ripples = ripples;
    this.list = [];
    const fur = new THREE.MeshLambertMaterial({ color: 0x4a3826 });
    const snoutMat = new THREE.MeshLambertMaterial({ color: 0x6a5638 });
    for (let i = 0; i < count; i++) {
      const g = new THREE.Group();
      const body = new THREE.Mesh(new THREE.SphereGeometry(0.26, 8, 6), fur);
      body.scale.set(1.7, 0.85, 0.85);
      g.add(body);
      const head = new THREE.Mesh(new THREE.SphereGeometry(0.15, 8, 6), fur);
      head.position.set(0.42, 0.14, 0);
      g.add(head);
      const snout = new THREE.Mesh(new THREE.SphereGeometry(0.07, 6, 5), snoutMat);
      snout.position.set(0.55, 0.1, 0);
      g.add(snout);
      for (const s of [-1, 1]) {
        const ear = new THREE.Mesh(new THREE.SphereGeometry(0.045, 5, 4), fur);
        ear.position.set(0.38, 0.26, s * 0.09);
        g.add(ear);
      }
      const tail = new THREE.Mesh(new THREE.BoxGeometry(0.55, 0.05, 0.12), fur);
      tail.position.set(-0.62, 0, 0);
      g.add(tail);
      scene.add(g);
      const z0 = -200 + Math.random() * 400;
      this.list.push({
        g, head, tail,
        z: z0, dir: Math.random() < 0.5 ? 1 : -1,
        speed: 1.4 + Math.random() * 0.8,
        off: (Math.random() - 0.5) * 10,
        state: 'swim', t: 4 + Math.random() * 8,
        wakeT: Math.random(),
        justSurfaced: false
      });
    }
  }

  update(dt, riderPos, t) {
    for (const o of this.list) {
      const g = o.g;
      o.t -= dt;
      if (o.state === 'swim') {
        o.z += o.dir * o.speed * dt;
        if (Math.abs(o.z) > 380) o.dir *= -1;
        const off = o.off + Math.sin(t * 0.5 + o.z * 0.05) * 3;
        const x = riverCenterX(o.z) + off;
        g.position.set(x, WORLD.WATER_LEVEL - 0.1 + Math.sin(t * 2.2 + o.z) * 0.04, o.z);
        g.rotation.y = o.dir > 0 ? Math.PI / 2 : -Math.PI / 2;
        g.rotation.z = Math.sin(t * 3 + o.z) * 0.06;
        o.tail.rotation.y = Math.sin(t * 6 + o.z) * 0.4;
        o.head.rotation.y = 0;
        // wake rings off the bow
        o.wakeT -= dt;
        if (o.wakeT <= 0 && this.ripples) {
          o.wakeT = 1.1 + Math.random() * 0.5;
          this.ripples.spawn(x, WORLD.WATER_LEVEL - 0.14, o.z, 2.4, 1.1);
        }
        // too close? down they go, and up a bend ahead
        if (Math.hypot(riderPos.x - x, riderPos.z - o.z) < 8) {
          o.state = 'dive';
          o.t = 2.2 + Math.random() * 1.5;
          o.diveT0 = o.t;
        } else if (o.t <= 0) {
          // haul out on the bank for a spell
          o.state = 'sit';
          o.t = 5 + Math.random() * 6;
          const side = Math.random() < 0.5 ? 1 : -1;
          o.bankX = riverCenterX(o.z) + side * 13;
        }
      } else if (o.state === 'dive') {
        const sink = Math.min(1, (o.diveT0 - o.t) / 0.4);
        g.position.y = WORLD.WATER_LEVEL - 0.1 - sink * 0.7;
        if (o.t <= 0) {
          o.z += o.dir * 12;                     // surface a bend ahead
          o.justSurfaced = true;
          o.state = 'swim';
          o.t = 5 + Math.random() * 9;
          if (this.ripples) this.ripples.spawn(g.position.x, WORLD.WATER_LEVEL - 0.14, o.z, 3.2, 1.2);
        }
      } else {
        // lying on the bank, washing the face
        const dx = o.bankX - g.position.x;
        if (Math.abs(dx) > 0.2) g.position.x += Math.sign(dx) * 1.2 * dt;
        g.position.y = terrainHeight(g.position.x, o.z) + 0.16;
        g.rotation.z += (0 - g.rotation.z) * Math.min(1, dt * 3);
        g.rotation.y = o.dir > 0 ? Math.PI / 2 : -Math.PI / 2;
        o.head.rotation.y = Math.sin(t * 5 + o.z) * 0.5;              // face-washing
        o.tail.rotation.y = Math.sin(t * 2 + o.z) * 0.2;
        if (o.t <= 0) {
          o.state = 'swim';
          o.t = 6 + Math.random() * 8;
        }
      }
    }
  }
}

// ---------- Festoon lights across the village green ----------
// Four poles at the corners of the green and sagging spans of warm bulbs
// between them, lit after dark with one soft glow over the whole green.
class FestoonLights {
  constructor(scene, pts) {
    const poleMat = new THREE.MeshLambertMaterial({ color: 0x6a5238 });
    this.poles = [];
    for (const [x, z] of pts) {
      const y = terrainHeight(x, z);
      const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.07, 0.09, 3.2, 6), poleMat);
      pole.position.set(x, y + 1.6, z);
      scene.add(pole);
      this.poles.push(new THREE.Vector3(x, y + 3.1, z));
    }
    const bulbGeo = new THREE.SphereGeometry(0.09, 6, 5);
    this.bulbMat = new THREE.MeshBasicMaterial({ color: 0x3a3226 });
    this.spans = [];
    const n = pts.length;
    for (let i = 0; i < n; i++) {
      const a = this.poles[i], b = this.poles[(i + 1) % n];
      const per = 9;
      for (let k = 1; k < per; k++) {          // bulbs hang between the poles, not on them
        const t = k / per;
        const p = a.clone().lerp(b, t);
        p.y -= Math.sin(t * Math.PI) * 0.9;    // the sag
        this.spans.push({ p, ph: Math.random() * 7 });
      }
    }
    this.inst = new THREE.InstancedMesh(bulbGeo, this.bulbMat, this.spans.length);
    this.inst.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    // matrices are first written in update(), so a cached bounding sphere from
    // frame one (identity matrices at the origin) would cull every bulb forever
    this.inst.frustumCulled = false;
    scene.add(this.inst);
    this.glow = new THREE.PointLight(0xffb066, 0, 20);
    const cx = pts.reduce((s, p) => s + p[0], 0) / n;
    const cz = pts.reduce((s, p) => s + p[1], 0) / n;
    this.glow.position.set(cx, terrainHeight(cx, cz) + 2.4, cz);
    scene.add(this.glow);
    this.m = new THREE.Matrix4();
    this.lit = 0;
  }

  update(dt, nightFactor, t) {
    const target = nightFactor > 0.35 ? Math.min(1, (nightFactor - 0.35) / 0.4) : 0;
    this.lit += (target - this.lit) * Math.min(1, dt * 1.5);
    this.glow.intensity = this.lit * 1.1;
    const on = this.lit > 0.02;
    this.inst.visible = on;
    if (!on) return;
    // MeshBasicMaterial: the colour IS the brightness, so a slow flicker reads as filament
    const flick = 0.85 + Math.sin(t * 7.3) * 0.05 + Math.sin(t * 13.1) * 0.04;
    const c = this.lit * flick;
    this.bulbMat.color.setRGB(c, 0.72 * c, 0.38 * c);
    for (let i = 0; i < this.spans.length; i++) {
      const s = this.spans[i];
      const sway = Math.sin(t * 1.3 + s.ph) * 0.06;
      this.m.makeTranslation(s.p.x + sway, s.p.y - 0.08 + Math.sin(t * 1.7 + s.ph) * 0.03, s.p.z);
      this.inst.setMatrixAt(i, this.m);
    }
    this.inst.instanceMatrix.needsUpdate = true;
  }
}

// ---------- Leaf-fall in the Wolfwood ----------
// Gold and rust leaves detaching above the rider and drifting down through
// the forest light, swaying with the wind, settling, and starting again.
class LeafFall {
  constructor(scene, cx, cz, radius = 110, count = 70) {
    this.cx = cx; this.cz = cz; this.radius = radius;
    this.count = count;
    this.seasonAllow = true;   // main.js gates this to autumn
    this.center = new THREE.Vector2(1e9, 1e9);
    this.pts = [];
    const pos = new Float32Array(count * 3);
    const col = new Float32Array(count * 3);
    const PALETTE = [[0.85, 0.55, 0.2], [0.75, 0.38, 0.15], [0.9, 0.7, 0.3], [0.6, 0.3, 0.12]];
    for (let i = 0; i < count; i++) {
      const p = PALETTE[i % PALETTE.length];
      col[i * 3] = p[0]; col[i * 3 + 1] = p[1]; col[i * 3 + 2] = p[2];
      this.pts.push(this.spawn({ x: 0, z: 0 }, true));
      pos[i * 3] = 0; pos[i * 3 + 1] = -999; pos[i * 3 + 2] = 0;
    }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    geo.setAttribute('color', new THREE.BufferAttribute(col, 3));
    this.mat = new THREE.PointsMaterial({
      size: 0.3, alphaMap: makeShadowTexture(), vertexColors: true, transparent: true,
      opacity: 0.9, depthWrite: false
    });
    this.points = new THREE.Points(geo, this.mat);
    this.points.frustumCulled = false;
    this.points.visible = false;
    scene.add(this.points);
    this.geo = geo;
  }

  spawn(riderPos, initial) {
    const a = Math.random() * Math.PI * 2;
    const r = Math.sqrt(Math.random()) * 34;
    const x = riderPos.x + Math.cos(a) * r;
    const z = riderPos.z + Math.sin(a) * r;
    return {
      x, z,
      y: terrainHeight(x, z) + (initial ? 1 + Math.random() * 5 : 4 + Math.random() * 4),
      fall: 0.5 + Math.random() * 0.5,
      ph: Math.random() * 7,
      sw: 0.4 + Math.random() * 0.6,
      rest: 0
    };
  }

  update(dt, riderPos, wind, t) {
    const inWood = Math.hypot(riderPos.x - this.cx, riderPos.z - this.cz) < this.radius;
    this.points.visible = inWood && this.seasonAllow;
    if (!inWood) return;
    const pa = this.geo.attributes.position.array;
    for (let i = 0; i < this.count; i++) {
      let p = this.pts[i];
      if (p.rest > 0) {
        p.rest -= dt;
        if (p.rest <= 0) p = this.pts[i] = this.spawn(riderPos, false);
      } else {
        p.y -= p.fall * dt;
        const gy = terrainHeight(p.x, p.z);
        if (p.y <= gy + 0.04) { p.y = gy + 0.04; p.rest = 1.2 + Math.random() * 1.5; }
      }
      const sway = Math.sin(t * (1.2 + p.sw) + p.ph) * (0.3 + wind * 0.5);
      pa[i * 3] = p.x + sway * 0.6;
      pa[i * 3 + 1] = p.y;
      pa[i * 3 + 2] = p.z + Math.cos(t * (1.0 + p.sw) + p.ph) * (0.2 + wind * 0.3);
    }
    this.geo.attributes.position.needsUpdate = true;
  }
}

// ---------- Puddles: the ground remembers the rain ----------
// While it pours, flat spots around the rider darken into puddles; when the
// rain stops they linger for a minute and dry away.
class Puddles {
  constructor(scene, count = 10) {
    this.items = [];
    const geo = new THREE.CircleGeometry(1, 18);
    geo.rotateX(-Math.PI / 2);
    for (let i = 0; i < count; i++) {
      const mat = new THREE.MeshBasicMaterial({ color: 0x35607a, transparent: true, opacity: 0, depthWrite: false });
      const m = new THREE.Mesh(geo, mat);
      m.visible = false;
      scene.add(m);
      this.items.push({ m, mat });
    }
    this.center = new THREE.Vector2(1e9, 1e9);
    this.wet = 0;
    this.placed = false;
  }

  place(riderPos) {
    this.center.set(riderPos.x, riderPos.z);
    for (const it of this.items) {
      for (let tries = 0; tries < 10; tries++) {
        const a = Math.random() * Math.PI * 2, r = 4 + Math.random() * 26;
        const x = riderPos.x + Math.cos(a) * r, z = riderPos.z + Math.sin(a) * r;
        const h = terrainHeight(x, z);
        const flat = Math.abs(terrainHeight(x + 1.2, z) - h) < 0.25 &&
                     Math.abs(terrainHeight(x, z + 1.2) - h) < 0.25;
        if (flat && h > WORLD.WATER_LEVEL + 0.5) {
          it.m.position.set(x, h + 0.03, z);
          const s = 0.8 + Math.random() * 1.6;
          it.m.scale.set(s, 1, s * (0.55 + Math.random() * 0.3));
          it.m.rotation.y = Math.random() * Math.PI;
          it.m.visible = true;
          break;
        }
      }
    }
  }

  update(dt, riderPos, weather, extraWet = 0) {
    // extraWet lets a localized shower (ShowerCell) wet the ground under its
    // own column without touching the global rain state
    if ((weather.type === 'rain' && weather.intensity > 0.25) || extraWet > 0.25) this.wet = Math.min(1, this.wet + dt * 0.5);
    else this.wet = Math.max(0, this.wet - dt / 45);
    if (this.wet <= 0.02) {
      this.placed = false;
      for (const it of this.items) { it.mat.opacity = 0; it.m.visible = false; }
      return;
    }
    const moved = Math.hypot(riderPos.x - this.center.x, riderPos.z - this.center.y) > 60;
    if (!this.placed || moved) { this.place(riderPos); this.placed = true; }
    const target = this.wet * 0.4;
    for (const it of this.items) {
      it.m.visible = true;
      it.mat.opacity += (target - it.mat.opacity) * Math.min(1, dt * 2);
    }
  }
}

// ---------- Canopy Drips: after the rain stops, water keeps falling from the treetops ----------
class CanopyDrips {
  constructor(scene, swayList, ripples, count = 70, eaveSpots = []) {
    this.ripples = ripples;
    this.spots = [];
    for (const e of swayList) {
      const p = e.m.position;
      const s = e.m.scale.x;
      this.spots.push({ x: p.x, y: p.y - 4.2 * s, z: p.z, r: 3.0 * s });
    }
    // village eaves: rain keeps dripping off the roof edges too
    for (const e of eaveSpots) this.spots.push({ x: e.x, y: e.y, z: e.z, r: 0.7 });
    this.count = count;
    this.pos = new Float32Array(count * 3);
    for (let i = 0; i < count; i++) this.pos[i * 3 + 1] = -9999;
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(this.pos, 3));
    this.geo = geo;
    this.mat = new THREE.PointsMaterial({
      color: 0xaac6e4, size: 0.16, transparent: true, opacity: 0.85,
      alphaMap: makeShadowTexture(), depthWrite: false
    });
    this.points = new THREE.Points(geo, this.mat);
    this.points.frustumCulled = false;
    this.points.visible = false;
    scene.add(this.points);
    this.drips = [];
    for (let i = 0; i < count; i++) this.drips.push({ alive: false, x: 0, y: 0, z: 0, vy: 0, ground: 0 });
    this.wet = 0;
    this.acc = 0;
  }
  update(dt, weather, rider) {
    if (weather.type === 'rain' && weather.intensity > 0.3) this.wet = 1;
    else this.wet = Math.max(0, this.wet - dt / 30);
    if (this.wet > 0.05) {
      this.acc += dt * (6 + this.wet * 20);
      while (this.acc >= 1) { this.acc -= 1; this.spawnOne(rider); }
    }
    let anyAlive = false;
    for (let i = 0; i < this.count; i++) {
      const d = this.drips[i];
      if (!d.alive) continue;
      d.vy -= 13 * dt;
      d.y += d.vy * dt;
      if (d.y <= d.ground) {
        d.alive = false;
        this.pos[i * 3 + 1] = -9999;
        if (this.ripples && Math.random() < 0.3) this.ripples.spawn(d.x, d.ground + 0.06, d.z, 0.55, 0.5);
        continue;
      }
      anyAlive = true;
      this.pos[i * 3] = d.x;
      this.pos[i * 3 + 1] = d.y;
      this.pos[i * 3 + 2] = d.z;
    }
    this.geo.attributes.position.needsUpdate = true;
    this.points.visible = anyAlive || this.wet > 0.05;
  }
  spawnOne(rider) {
    for (let tries = 0; tries < 8; tries++) {
      const s = this.spots[(Math.random() * this.spots.length) | 0];
      if (!s) return;
      const dx = s.x - rider.x, dz = s.z - rider.z;
      if (dx * dx + dz * dz > 2025) continue; // 45m
      for (let i = 0; i < this.count; i++) {
        const d = this.drips[i];
        if (d.alive) continue;
        d.alive = true;
        const a = Math.random() * Math.PI * 2, rr = Math.random() * s.r;
        d.x = s.x + Math.cos(a) * rr;
        d.z = s.z + Math.sin(a) * rr;
        d.y = s.y - Math.random() * 0.6;
        d.vy = -0.4 - Math.random() * 0.5;
        d.ground = terrainHeight(d.x, d.z);
        return;
      }
      return;
    }
  }
}

// ---------- Light Shafts: god rays through the Wolfwood canopy at dawn and dusk ----------
class LightShafts {
  constructor(scene, cx, cz, count = 6) {
    this.cx = cx; this.cz = cz;
    this.level = 0;
    this.tt = 0;
    // Opaque grayscale gradient: soft at the sides, faded at both ends (alphaMap-safe)
    const cv = document.createElement('canvas');
    cv.width = 64; cv.height = 256;
    const ctx = cv.getContext('2d');
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(0, 0, 64, 256);
    let g = ctx.createLinearGradient(0, 0, 64, 0);
    g.addColorStop(0, '#000000'); g.addColorStop(0.5, '#ffffff'); g.addColorStop(1, '#000000');
    ctx.globalCompositeOperation = 'multiply';
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, 64, 256);
    g = ctx.createLinearGradient(0, 0, 0, 256);
    g.addColorStop(0, '#000000'); g.addColorStop(0.28, '#ffffff');
    g.addColorStop(0.72, '#ffffff'); g.addColorStop(1, '#000000');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, 64, 256);
    ctx.globalCompositeOperation = 'source-over';
    const tex = new THREE.CanvasTexture(cv);
    this.mat = new THREE.MeshBasicMaterial({
      color: 0xffe6b0, alphaMap: tex, transparent: true, opacity: 0,
      blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide, fog: false
    });
    this.group = new THREE.Group();
    this.shafts = [];
    for (let i = 0; i < count; i++) {
      const a = (i / count) * Math.PI * 2 + Math.random() * 0.8;
      const r = 12 + Math.random() * 42;
      const x = cx + Math.cos(a) * r, z = cz + Math.sin(a) * r;
      const w = 6 + Math.random() * 5;
      const m = new THREE.Mesh(new THREE.PlaneGeometry(w, 32), this.mat.clone());
      m.position.set(x, terrainHeight(x, z) + 13, z);
      m.rotation.y = Math.random() * Math.PI;
      m.rotation.z = 0.38 + Math.random() * 0.2;
      m.renderOrder = 5;
      this.group.add(m);
      this.shafts.push({ m, ph: Math.random() * Math.PI * 2, base: 0.5 + Math.random() * 0.28 });
    }
    this.group.visible = false;
    scene.add(this.group);
  }
  update(dt, time, dayLight, weatherType, rider) {
    this.tt += dt;
    const wrap = (a, b) => { const d = Math.abs(a - b); return Math.min(d, 1 - d); };
    const dawn = Math.exp(-Math.pow(wrap(time, 0.28) / 0.055, 2));
    const dusk = 0.62 * Math.exp(-Math.pow(wrap(time, 0.745) / 0.05, 2));
    const wet = (weatherType === 'rain' || weatherType === 'snow') ? 0 : 1;
    const dx = rider.x - this.cx, dz = rider.z - this.cz;
    const near = (dx * dx + dz * dz) < 130 * 130 ? 1 : 0;
    const target = Math.max(dawn, dusk) * Math.min(1, dayLight * 2.2) * wet * near;
    this.level += (target - this.level) * Math.min(1, dt * 1.5);
    const show = this.level > 0.02;
    this.group.visible = show;
    if (!show) return;
    for (const s of this.shafts) {
      s.m.material.opacity = this.level * s.base * (0.72 + 0.28 * Math.sin(this.tt * 0.6 + s.ph));
    }
  }
}

// ---------- River Moon: a glittering silver road on the water under a full moon ----------
class RiverMoon {
  constructor(scene, z0 = -440, z1 = 440, step = 10, width = 7) {
    this.tt = 0;
    this.level = 0;
    // glitter texture: random bright dashes, soft at the banks (opaque grayscale)
    const cv = document.createElement('canvas');
    cv.width = 64; cv.height = 256;
    const ctx = cv.getContext('2d');
    ctx.fillStyle = '#000000';
    ctx.fillRect(0, 0, 64, 256);
    // soft streaks: radial gradients composited over the opaque black stay grayscale
    for (let i = 0; i < 46; i++) {
      const x = 32 + (Math.random() - 0.5) * 40 * (0.4 + Math.random() * 0.6);
      const y = Math.random() * 256;
      const w = 3 + Math.random() * 5, h = 1.2 + Math.random() * 1.8;
      ctx.save();
      ctx.translate(x, y);
      ctx.scale(1, h / w);
      const rg = ctx.createRadialGradient(0, 0, 0, 0, 0, w / 2);
      rg.addColorStop(0, 'rgba(255,255,255,0.95)');
      rg.addColorStop(0.6, 'rgba(255,255,255,0.45)');
      rg.addColorStop(1, 'rgba(255,255,255,0)');
      ctx.fillStyle = rg;
      ctx.beginPath();
      ctx.arc(0, 0, w / 2, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }
    // fade the banks
    const g = ctx.createLinearGradient(0, 0, 64, 0);
    g.addColorStop(0, '#000000'); g.addColorStop(0.5, '#ffffff'); g.addColorStop(1, '#000000');
    ctx.globalCompositeOperation = 'multiply';
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, 64, 256);
    ctx.globalCompositeOperation = 'source-over';
    const tex = new THREE.CanvasTexture(cv);
    tex.wrapS = THREE.RepeatWrapping;
    tex.wrapT = THREE.RepeatWrapping;
    tex.repeat.set(1, 14);
    this.tex = tex;
    // ribbon along the river centreline
    const rows = Math.floor((z1 - z0) / step) + 1;
    const pos = new Float32Array(rows * 2 * 3);
    const uv = new Float32Array(rows * 2 * 2);
    const idx = [];
    for (let r = 0; r < rows; r++) {
      const z = z0 + r * step;
      const cx = riverCenterX(z);
      pos[r * 6 + 0] = cx - width / 2; pos[r * 6 + 1] = WORLD.WATER_LEVEL + 0.06; pos[r * 6 + 2] = z;
      pos[r * 6 + 3] = cx + width / 2; pos[r * 6 + 4] = WORLD.WATER_LEVEL + 0.06; pos[r * 6 + 5] = z;
      const v = r / (rows - 1);
      uv[r * 4 + 0] = 0; uv[r * 4 + 1] = v;
      uv[r * 4 + 2] = 1; uv[r * 4 + 3] = v;
      if (r < rows - 1) {
        const a = r * 2;
        idx.push(a, a + 1, a + 2, a + 1, a + 3, a + 2);
      }
    }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    geo.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
    geo.setIndex(idx);
    this.mat = new THREE.MeshBasicMaterial({
      color: 0xbfd9ff, alphaMap: tex, transparent: true, opacity: 0,
      blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide, fog: false
    });
    this.mesh = new THREE.Mesh(geo, this.mat);
    this.mesh.frustumCulled = false;
    this.mesh.renderOrder = 4;
    this.mesh.visible = false;
    scene.add(this.mesh);
    // continuous faint core: the road itself under the glitter
    const cv2 = document.createElement('canvas');
    cv2.width = 64; cv2.height = 8;
    const c2 = cv2.getContext('2d');
    const g2 = c2.createLinearGradient(0, 0, 64, 0);
    g2.addColorStop(0, '#000000'); g2.addColorStop(0.5, '#ffffff'); g2.addColorStop(1, '#000000');
    c2.fillStyle = g2;
    c2.fillRect(0, 0, 64, 8);
    const coreTex = new THREE.CanvasTexture(cv2);
    this.coreMat = new THREE.MeshBasicMaterial({
      color: 0x9fc4ff, alphaMap: coreTex, transparent: true, opacity: 0,
      blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide, fog: false
    });
    const geo2 = geo.clone();
    // narrow it: scale x around each row's centre is not possible per-vertex cheaply;
    // instead rebuild a narrow strip
    const pos2 = new Float32Array(rows * 2 * 3);
    for (let r = 0; r < rows; r++) {
      const z = z0 + r * step;
      const cx = riverCenterX(z);
      pos2[r * 6 + 0] = cx - 1.6; pos2[r * 6 + 1] = WORLD.WATER_LEVEL + 0.07; pos2[r * 6 + 2] = z;
      pos2[r * 6 + 3] = cx + 1.6; pos2[r * 6 + 4] = WORLD.WATER_LEVEL + 0.07; pos2[r * 6 + 5] = z;
    }
    geo2.setAttribute('position', new THREE.BufferAttribute(pos2, 3));
    this.core = new THREE.Mesh(geo2, this.coreMat);
    this.core.frustumCulled = false;
    this.core.renderOrder = 4;
    this.core.visible = false;
    scene.add(this.core);
  }
  update(dt, nightFactor, moonPhase, rider) {
    this.tt += dt;
    const full = Math.max(0, Math.cos(moonPhase * Math.PI * 2));   // 1 at full moon
    const nightGate = Math.max(0, Math.min(1, (nightFactor - 0.35) / 0.3));
    const fullGate = Math.max(0, Math.min(1, (full - 0.45) / 0.5));
    const target = nightGate * fullGate;
    this.level += (target - this.level) * Math.min(1, dt * 1.2);
    const show = this.level > 0.02;
    this.mesh.visible = show;
    this.core.visible = show;
    if (!show) return;
    this.tex.offset.y = (this.tex.offset.y - dt * 0.12) % 1;       // glitter drifts downstream
    this.mat.opacity = this.level * (0.4 + 0.1 * Math.sin(this.tt * 1.7) + 0.05 * Math.sin(this.tt * 3.3));
    this.coreMat.opacity = this.level * (0.10 + 0.03 * Math.sin(this.tt * 1.3));
  }
}

// ---------- River Glow: blue fire in the night river — ambient motes and a glowing wake ----------
class RiverGlow {
  constructor(scene, count = 120) {
    this.count = count;
    this.pos = new Float32Array(count * 3);
    this.col = new Float32Array(count * 3);
    for (let i = 0; i < count; i++) this.pos[i * 3 + 1] = -9999;
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(this.pos, 3));
    geo.setAttribute('color', new THREE.BufferAttribute(this.col, 3));
    this.geo = geo;
    this.mat = new THREE.PointsMaterial({
      size: 0.7, vertexColors: true, transparent: true,
      alphaMap: makeShadowTexture(), blending: THREE.AdditiveBlending,
      depthWrite: false
    });
    this.points = new THREE.Points(geo, this.mat);
    this.points.frustumCulled = false;
    this.points.visible = false;
    scene.add(this.points);
    this.d = [];
    for (let i = 0; i < count; i++) this.d.push({ alive: false, x: 0, y: 0, z: 0, vx: 0, vz: 0, life: 0, max: 1, ph: 0 });
    this.acc = 0;
    this.prev = new THREE.Vector2(1e9, 1e9);
    this.speed = 0;
    this.inWater = false;
    this.stirred = false;
    this.tt = 0;
  }
  spawn(x, z, burst) {
    for (let i = 0; i < this.count; i++) {
      const d = this.d[i];
      if (d.alive) continue;
      d.alive = true;
      d.x = x; d.z = z;
      d.y = WORLD.WATER_LEVEL + 0.06 + Math.random() * 0.1;
      if (burst) {
        const a = Math.random() * Math.PI * 2, sp = 0.6 + Math.random() * 1.4;
        d.vx = Math.cos(a) * sp; d.vz = Math.sin(a) * sp;
        d.max = d.life = 1.0 + Math.random() * 0.7;
      } else {
        d.vx = (Math.random() - 0.5) * 0.25; d.vz = 0.15 + Math.random() * 0.3;
        d.max = d.life = 2.2 + Math.random() * 2.2;
      }
      d.ph = Math.random() * Math.PI * 2;
      return;
    }
  }
  update(dt, rider, nightFactor) {
    this.tt += dt;
    const night = nightFactor > 0.45;
    const dx = rider.x - this.prev.x, dz = rider.z - this.prev.y;
    this.speed = this.prev.x > 1e8 ? 0 : Math.min(30, Math.sqrt(dx * dx + dz * dz) / Math.max(dt, 1e-3));
    this.prev.set(rider.x, rider.z);
    this.inWater = night && rider.y < WORLD.WATER_LEVEL + 0.5 &&
      Math.abs(rider.x - riverCenterX(rider.z)) < 45;
    // ambient motes drift on the water near a rider by the river at night
    if (night && Math.abs(rider.x - riverCenterX(rider.z)) < 34) {
      this.acc += dt * 7;
      while (this.acc >= 1) {
        this.acc -= 1;
        const z = rider.z + (Math.random() - 0.5) * 40;
        this.spawn(riverCenterX(z) + (Math.random() - 0.5) * 12, z, false);
      }
    }
    // the wake: riding through the water stirs the blue fire
    if (this.inWater && this.speed > 2) {
      this.stirred = true;
      const n = this.speed > 8 ? 3 : 1;
      for (let k = 0; k < n; k++) {
        this.spawn(rider.x + (Math.random() - 0.5) * 2.4, rider.z + (Math.random() - 0.5) * 2.4, true);
      }
    }
    let anyAlive = false;
    for (let i = 0; i < this.count; i++) {
      const d = this.d[i];
      if (!d.alive) continue;
      d.life -= dt;
      if (d.life <= 0) { d.alive = false; this.pos[i * 3 + 1] = -9999; this.col[i * 3] = this.col[i * 3 + 1] = this.col[i * 3 + 2] = 0; continue; }
      anyAlive = true;
      d.x += d.vx * dt; d.z += d.vz * dt;
      d.vx *= 1 - Math.min(1, dt * 1.5); d.vz *= 1 - Math.min(1, dt * 1.5);
      const f = d.life / d.max;
      const tw = 0.75 + 0.25 * Math.sin(this.tt * 6 + d.ph);
      const a = f * tw * (night ? 1 : 0);
      this.pos[i * 3] = d.x;
      this.pos[i * 3 + 1] = d.y + Math.sin(this.tt * 2 + d.ph) * 0.04;
      this.pos[i * 3 + 2] = d.z;
      this.col[i * 3] = 0.12 * a; this.col[i * 3 + 1] = 0.95 * a; this.col[i * 3 + 2] = 0.8 * a;
    }
    this.geo.attributes.position.needsUpdate = true;
    this.geo.attributes.color.needsUpdate = true;
    this.points.visible = anyAlive || this.inWater;
  }
}

// ---------- River Reeds: swaying blades along both banks of the river ----------
class RiverReeds {
  constructor(scene, clumps = 110, per = 5) {
    this.tt = 0;
    const total = clumps * per;
    const geo = new THREE.PlaneGeometry(0.14, 1.5, 1, 3);
    geo.translate(0, 0.75, 0); // pivot at the base so sway bends from the root
    const mat = new THREE.MeshLambertMaterial({ color: 0xffffff, side: THREE.DoubleSide });
    this.mesh = new THREE.InstancedMesh(geo, mat, total);
    this.mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    this.mesh.frustumCulled = false; // geometry bounds are one blade at the origin
    this.blades = [];
    this.baseCols = [];
    this.frost = 0;
    const cA = new THREE.Color(0x3f6a34), cB = new THREE.Color(0x8aa04a), c = new THREE.Color();
    let n = 0;
    let tries = 0;
    while (n < total && tries < total * 30) {
      tries++;
      const z = -430 + Math.random() * 860;
      const side = Math.random() < 0.5 ? -1 : 1;
      // march outward until the bank rises out of the water: reeds belong at the edge
      let edge = -1;
      for (let d = 1; d < 22; d += 0.4) {
        if (terrainHeight(riverCenterX(z) + side * d, z) >= WORLD.WATER_LEVEL + 0.1) { edge = d; break; }
      }
      if (edge < 0) continue;
      const x = riverCenterX(z) + side * (edge + 0.3 + Math.random() * 1.5);
      const h = terrainHeight(x, z);
      if (h > WORLD.WATER_LEVEL + 3.0) continue;
      for (let b = 0; b < per && n < total; b++, n++) {
        this.blades.push({
          x: x + (Math.random() - 0.5) * 0.9,
          y: h,
          z: z + (Math.random() - 0.5) * 0.9,
          h: 1.4 + Math.random() * 0.9,
          ph: Math.random() * Math.PI * 2,
          sp: 0.9 + Math.random() * 0.7,
          tilt: (Math.random() - 0.5) * 0.16,
          yaw: Math.random() * Math.PI
        });
        c.copy(cA).lerp(cB, Math.random());
        this.mesh.setColorAt(n, c);
        this.baseCols.push(c.clone());
      }
    }
    this.count = n;
    this.mesh.count = n;
    if (this.mesh.instanceColor) this.mesh.instanceColor.needsUpdate = true;
    this.dummy = new THREE.Object3D();
    scene.add(this.mesh);
    // cattail heads: brown sausages on a fraction of the blades, riding the same sway
    this.heads = [];
    for (let i = 0; i < this.count; i++) {
      if (Math.random() < 0.45) this.heads.push(i);
    }
    const hgeo = new THREE.CylinderGeometry(0.07, 0.055, 0.45, 6);
    const hmat = new THREE.MeshLambertMaterial({ color: 0x6a4a2a });
    this.headMesh = new THREE.InstancedMesh(hgeo, hmat, this.heads.length);
    this.headMesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    this.headMesh.frustumCulled = false;
    scene.add(this.headMesh);
    this._up = new THREE.Vector3();
    this._q = new THREE.Quaternion();
    this._e = new THREE.Euler();
  }
  update(dt, wind) {
    this.tt += dt;
    const w = 0.35 + wind * 0.9;
    for (let i = 0; i < this.count; i++) {
      const b = this.blades[i];
      const s = Math.sin(this.tt * b.sp + b.ph);
      const d = this.dummy;
      d.position.set(b.x, b.y, b.z);
      d.rotation.set(Math.cos(this.tt * b.sp * 0.8 + b.ph) * 0.06 * w, b.yaw, b.tilt + s * 0.1 * w);
      d.scale.set(1, b.h / 1.5, 1);
      d.updateMatrix();
      this.mesh.setMatrixAt(i, d.matrix);
    }
    this.mesh.instanceMatrix.needsUpdate = true;
    for (let k = 0; k < this.heads.length; k++) {
      const b = this.blades[this.heads[k]];
      const s2 = Math.sin(this.tt * b.sp + b.ph);
      this._e.set(Math.cos(this.tt * b.sp * 0.8 + b.ph) * 0.06 * w, b.yaw, b.tilt + s2 * 0.1 * w);
      this._q.setFromEuler(this._e);
      this._up.set(0, b.h * 0.92, 0).applyQuaternion(this._q);
      this.dummy.position.set(b.x + this._up.x, b.y + this._up.y, b.z + this._up.z);
      this.dummy.rotation.copy(this._e);
      this.dummy.scale.set(1, 1, 1);
      this.dummy.updateMatrix();
      this.headMesh.setMatrixAt(k, this.dummy.matrix);
    }
    this.headMesh.instanceMatrix.needsUpdate = true;
  }
  // frost: instance colours drift toward white as snow sets in
  setFrost(mix) {
    if (Math.abs(mix - this.frost) < 0.05) return;
    this.frost = mix;
    const c = new THREE.Color(), w = new THREE.Color(0xf2f6fa);
    for (let i = 0; i < this.count; i++) {
      c.copy(this.baseCols[i]).lerp(w, mix * 0.75);
      this.mesh.setColorAt(i, c);
    }
    if (this.mesh.instanceColor) this.mesh.instanceColor.needsUpdate = true;
  }
}

// ---------- Snow Tracks: hoofprint trail pressed into fresh snow, melting away ----------
class SnowTracks {
  constructor(scene, count = 90) {
    this.count = count;
    const geo = new THREE.CircleGeometry(0.5, 10);
    geo.rotateX(-Math.PI / 2); // lie flat; instance matrices place and spin them
    this.mat = new THREE.MeshBasicMaterial({ color: 0x51677f, transparent: true, opacity: 0.9, depthWrite: false });
    this.mesh = new THREE.InstancedMesh(geo, this.mat, count);
    this.mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    this.mesh.frustumCulled = false;
    scene.add(this.mesh);
    this.t = [];
    for (let i = 0; i < count; i++) this.t.push({ alive: false, x: 0, y: 0, z: 0, a: 0, s: 1, life: 0, max: 26 });
    this.dummy = new THREE.Object3D();
    // park unspawned instances at zero scale (identity would print at the origin)
    this.dummy.scale.set(0, 0, 0);
    this.dummy.updateMatrix();
    for (let i = 0; i < count; i++) this.mesh.setMatrixAt(i, this.dummy.matrix);
    this.mesh.instanceMatrix.needsUpdate = true;
    this.distAcc = 0;
    this.prev = new THREE.Vector2(1e9, 1e9);
    this.side = 1;
    this.acc = 0;
  }
  spawn(x, z, a, y) {
    for (let i = 0; i < this.count; i++) {
      const t = this.t[i];
      if (t.alive) continue;
      t.alive = true;
      t.x = x; t.z = z; t.y = y; t.a = a;
      t.s = 0.45 + Math.random() * 0.12;
      t.life = t.max = 22 + Math.random() * 8;
      return;
    }
  }
  update(dt, rider, heading, speed, snowMix) {
    // distance-driven: one print pair per ~0.9 m of travel
    if (this.prev.x < 1e8 && snowMix > 0.3 && speed > 1.5) {
      const dx = rider.x - this.prev.x, dz = rider.z - this.prev.y;
      this.acc += Math.sqrt(dx * dx + dz * dz);
      while (this.acc > 0.9) {
        this.acc -= 0.9;
        this.side = -this.side;
        const px = Math.cos(heading) * this.side * 0.28;
        const pz = -Math.sin(heading) * this.side * 0.28;
        const x = rider.x - Math.sin(heading) * 0.4 + px;
        const z = rider.z - Math.cos(heading) * 0.4 + pz;
        this.spawn(x, z, heading + Math.random() * 0.4, terrainHeight(x, z) + 0.04);
      }
    }
    this.prev.set(rider.x, rider.z);
    let any = false;
    for (let i = 0; i < this.count; i++) {
      const t = this.t[i];
      if (!t.alive) continue;
      t.life -= dt;
      if (t.life <= 0) { t.alive = false; continue; }
      any = true;
      const melt = Math.min(1, t.life / 6);          // shrink as it melts
      const d = this.dummy;
      d.position.set(t.x, t.y, t.z);
      d.rotation.set(0, t.a, 0);
      d.scale.set(t.s * melt, 1, t.s * 1.35 * melt);
      d.updateMatrix();
      this.mesh.setMatrixAt(i, d.matrix);
    }
    this.mesh.instanceMatrix.needsUpdate = true;
    this.mesh.visible = any;
  }
}

// ---------- Aurora Glow: the sky's green light lying on the river at night ----------
class AuroraGlow {
  constructor(scene, z0 = -440, z1 = 440, step = 12, width = 13) {
    this.tt = 0;
    this.level = 0;
    const rows = Math.floor((z1 - z0) / step) + 1;
    const pos = new Float32Array(rows * 2 * 3);
    const uv = new Float32Array(rows * 2 * 2);
    const idx = [];
    for (let r = 0; r < rows; r++) {
      const z = z0 + r * step;
      const cx = riverCenterX(z);
      pos[r * 6 + 0] = cx - width / 2; pos[r * 6 + 1] = WORLD.WATER_LEVEL + 0.05; pos[r * 6 + 2] = z;
      pos[r * 6 + 3] = cx + width / 2; pos[r * 6 + 4] = WORLD.WATER_LEVEL + 0.05; pos[r * 6 + 5] = z;
      const v = r / (rows - 1);
      uv[r * 4 + 0] = 0; uv[r * 4 + 1] = v * 10;
      uv[r * 4 + 2] = 1; uv[r * 4 + 3] = v * 10;
      if (r < rows - 1) {
        const a = r * 2;
        idx.push(a, a + 1, a + 2, a + 1, a + 3, a + 2);
      }
    }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    geo.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
    geo.setIndex(idx);
    // soft band: faded banks, slow vertical ripple via uv scroll
    const cv = document.createElement('canvas');
    cv.width = 64; cv.height = 64;
    const ctx = cv.getContext('2d');
    const g = ctx.createLinearGradient(0, 0, 64, 0);
    g.addColorStop(0, '#000000'); g.addColorStop(0.5, '#ffffff'); g.addColorStop(1, '#000000');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, 64, 64);
    // vertical bands so the uv scroll reads as light moving on the water
    const gv = ctx.createLinearGradient(0, 0, 0, 64);
    gv.addColorStop(0, '#9a9a9a'); gv.addColorStop(0.35, '#ffffff');
    gv.addColorStop(0.7, '#8a8a8a'); gv.addColorStop(1, '#d0d0d0');
    ctx.globalCompositeOperation = 'multiply';
    ctx.fillStyle = gv;
    ctx.fillRect(0, 0, 64, 64);
    ctx.globalCompositeOperation = 'source-over';
    const tex = new THREE.CanvasTexture(cv);
    tex.wrapS = THREE.ClampToEdgeWrapping;
    tex.wrapT = THREE.RepeatWrapping;
    this.tex = tex;
    this.mat = new THREE.MeshBasicMaterial({
      color: 0x46e0b0, alphaMap: tex, transparent: true, opacity: 0,
      blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide, fog: false
    });
    this.mesh = new THREE.Mesh(geo, this.mat);
    this.mesh.frustumCulled = false;
    this.mesh.renderOrder = 4;
    this.mesh.visible = false;
    scene.add(this.mesh);
  }
  update(dt, level, t) {
    this.tt += dt;
    this.level += (level - this.level) * Math.min(1, dt * 1.2);
    const show = this.level > 0.03;
    this.mesh.visible = show;
    if (!show) return;
    this.tex.offset.y = (this.tex.offset.y + dt * 0.05) % 1;
    this.mat.opacity = this.level * 0.21 * (0.75 + 0.25 * Math.sin(this.tt * 0.5));
  }
}

// ---------- Village Well: draw a bucket of cold water from the green ----------
class VillageWell {
  constructor(scene, x, z) {
    this.x = x; this.z = z;
    const y = terrainHeight(x, z);
    this.g = new THREE.Group();
    this.g.position.set(x, y, z);
    const stone = new THREE.MeshLambertMaterial({ color: 0x9a9a94 });
    const ring = new THREE.Mesh(new THREE.CylinderGeometry(1.15, 1.3, 0.85, 12, 1, true), stone);
    ring.position.y = 0.42;
    ring.material.side = THREE.DoubleSide;
    this.g.add(ring);
    const water = new THREE.Mesh(
      new THREE.CircleGeometry(1.05, 16).rotateX(-Math.PI / 2),
      new THREE.MeshBasicMaterial({ color: 0x14324a }));
    water.position.y = 0.5;
    this.g.add(water);
    const wood = new THREE.MeshLambertMaterial({ color: 0x6a4a2a });
    for (const s of [-1, 1]) {
      const post = new THREE.Mesh(new THREE.BoxGeometry(0.14, 2.3, 0.14), wood);
      post.position.set(s * 1.05, 1.15, 0);
      this.g.add(post);
    }
    const beam = new THREE.Mesh(new THREE.BoxGeometry(2.5, 0.16, 0.16), wood);
    beam.position.y = 2.3;
    this.g.add(beam);
    const crank = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.05, 0.5, 6), wood);
    crank.rotation.z = Math.PI / 2;
    crank.position.set(1.3, 2.3, 0);
    this.g.add(crank);
    this.rope = new THREE.Mesh(new THREE.CylinderGeometry(0.02, 0.02, 1, 4),
      new THREE.MeshBasicMaterial({ color: 0x3a2a1a }));
    this.g.add(this.rope);
    this.bucket = new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.19, 0.32, 10), wood);
    this.g.add(this.bucket);
    this.state = 'idle';
    this.t = 0;
    this.busy = false;
    this.justDone = false;
    this.setBucket(1.55);
    scene.add(this.g);
  }
  setBucket(y) {
    this.bucket.position.y = y;
    const top = 2.28;
    const len = Math.max(0.05, top - y - 0.16);
    this.rope.scale.y = len;
    this.rope.position.y = y + 0.16 + len / 2;
  }
  draw() {
    if (this.busy) return;
    this.busy = true;
    this.state = 'drop';
    this.t = 0;
  }
  update(dt) {
    if (!this.busy) return;
    this.t += dt;
    if (this.state === 'drop') {
      this.setBucket(1.55 - Math.min(1, this.t / 0.9) * 0.95);
      if (this.t > 1.0) { this.state = 'hang'; this.t = 0; }
    } else if (this.state === 'hang') {
      this.setBucket(0.6 + Math.sin(this.t * 9) * 0.03);
      if (this.t > 0.8) { this.state = 'rise'; this.t = 0; }
    } else if (this.state === 'rise') {
      this.setBucket(0.6 + Math.min(1, this.t / 1.1) * 0.95);
      if (this.t > 1.2) {
        this.busy = false;
        this.state = 'idle';
        this.justDone = true;
        this.setBucket(1.55);
      }
    }
  }
}

// ---------- Spring Lilies: pads and blossoms on the blue spring ----------
class SpringLilies {
  constructor(scene, cx, cz, py) {
    const g = new THREE.Group();
    const padMat = new THREE.MeshLambertMaterial({ color: 0x4a8a42, side: THREE.DoubleSide });
    const bloomMat = new THREE.MeshLambertMaterial({ color: 0xf0a0c0 });
    this.blooms = [];
    for (let i = 0; i < 9; i++) {
      const a = Math.random() * Math.PI * 2;
      const r = 0.5 + Math.random() * 1.2;
      const x = cx + Math.cos(a) * r, z = cz + Math.sin(a) * r;
      const pad = new THREE.Mesh(
        new THREE.CircleGeometry(0.7 + Math.random() * 0.6, 14, 0, 5.5).rotateX(-Math.PI / 2),
        padMat);
      pad.position.set(x, py + 0.03, z);
      pad.rotation.y = Math.random() * Math.PI * 2;
      g.add(pad);
      if (i % 4 === 0) {
        const bloom = new THREE.Mesh(new THREE.SphereGeometry(0.13, 8, 6), bloomMat);
        bloom.position.set(x, py + 0.12, z);
        g.add(bloom);
        this.blooms.push(bloom);
      }
    }
    scene.add(g);
    this.group = g;
    this.py = py;
    this.open = 1;
  }
  // water lilies keep their own hours: blooms open with the sun and close
  // down to their pads after dark, the way the real things do
  update(dt, nightFactor) {
    const target = nightFactor > 0.45 ? 0 : 1;
    this.open += (target - this.open) * Math.min(1, dt * 0.7);
    for (const b of this.blooms) {
      b.scale.setScalar(0.22 + 0.78 * this.open);
      b.position.y = this.py + 0.05 + 0.07 * this.open;
    }
  }
}
// ============================================================
//  MorningStar — Venus: the one star that keeps its own hours
// ============================================================
function makeStarTexture() {
  const c = document.createElement('canvas');
  c.width = 128; c.height = 128;
  const g = c.getContext('2d');
  const grad = g.createRadialGradient(64, 64, 2, 64, 64, 26);
  grad.addColorStop(0, 'rgba(255,255,255,1)');
  grad.addColorStop(0.35, 'rgba(255,244,214,0.55)');
  grad.addColorStop(1, 'rgba(255,244,214,0)');
  g.fillStyle = grad;
  g.fillRect(0, 0, 128, 128);
  // four soft spikes so it reads as a star and not a mote
  g.strokeStyle = 'rgba(255,248,228,0.5)';
  g.lineWidth = 2;
  g.beginPath();
  g.moveTo(64, 10); g.lineTo(64, 118);
  g.moveTo(10, 64); g.lineTo(118, 64);
  g.stroke();
  return new THREE.CanvasTexture(c);
}

class MorningStar {
  constructor(scene) {
    this.mat = new THREE.MeshBasicMaterial({
      map: makeStarTexture(), transparent: true, opacity: 0,
      depthWrite: false, blending: THREE.AdditiveBlending, fog: false
    });
    this.mesh = new THREE.Mesh(new THREE.PlaneGeometry(70, 70), this.mat);
    this.mesh.frustumCulled = false;
    this.mesh.visible = false;
    scene.add(this.mesh);
    this.level = 0;
    // dawn in the east, dusk in the west — the star keeps its own hours
    this.dawnDir = new THREE.Vector3(0.62, 0.22, 0.35).normalize();
    this.duskDir = new THREE.Vector3(-0.66, 0.20, -0.28).normalize();
  }
  update(dt, time, weather, cam) {
    const dawn = Math.exp(-Math.pow((time - 0.265) / 0.045, 2));
    const dusk = Math.exp(-Math.pow((time - 0.755) / 0.045, 2));
    const w = Math.max(dawn, dusk);
    const wet = (weather.type === 'rain' || weather.type === 'snow') ? weather.intensity : 0;
    const target = w * (1 - Math.min(1, wet));
    this.level += (target - this.level) * Math.min(1, dt * 1.2);
    const vis = this.level > 0.02;
    this.mesh.visible = vis;
    if (!vis) return;
    const dir = dawn >= dusk ? this.dawnDir : this.duskDir;
    this.mesh.position.copy(cam.position).addScaledVector(dir, 760);
    this.mesh.lookAt(cam.position);
    this.mat.opacity = this.level * (0.75 + 0.25 * Math.sin(performance.now() * 0.003));
  }
}

// ============================================================
//  Rooster — the farmstead's alarm clock, calls at first light
// ============================================================
class Rooster {
  constructor(scene, x, z) {
    this.x = x; this.z = z;
    this.y = terrainHeight(x, z);
    const g = new THREE.Group();
    const bodyMat = new THREE.MeshLambertMaterial({ color: 0x9a5a30 });
    const tailMat = new THREE.MeshLambertMaterial({ color: 0x2e2418 });
    const combMat = new THREE.MeshLambertMaterial({ color: 0xc23a2e });
    const body = new THREE.Mesh(new THREE.SphereGeometry(0.24, 10, 8), bodyMat);
    body.scale.set(1, 0.9, 1.25);
    body.position.y = 0.34;
    g.add(body);
    const neck = new THREE.Mesh(new THREE.SphereGeometry(0.13, 8, 6), bodyMat);
    neck.position.set(0, 0.55, 0.2);
    g.add(neck);
    const comb = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.12, 0.16), combMat);
    comb.position.set(0, 0.68, 0.2);
    g.add(comb);
    const beak = new THREE.Mesh(new THREE.ConeGeometry(0.05, 0.14, 6),
      new THREE.MeshLambertMaterial({ color: 0xe0a83a }));
    beak.rotation.x = Math.PI / 2;
    beak.position.set(0, 0.55, 0.36);
    g.add(beak);
    for (let i = 0; i < 3; i++) {
      const f = new THREE.Mesh(new THREE.BoxGeometry(0.04, 0.3, 0.1), tailMat);
      f.position.set(0, 0.5 - i * 0.02, -0.28);
      f.rotation.x = -0.7 - i * 0.25;
      g.add(f);
    }
    for (const side of [-1, 1]) {
      const leg = new THREE.Mesh(new THREE.CylinderGeometry(0.025, 0.025, 0.24, 5),
        new THREE.MeshLambertMaterial({ color: 0xc89030 }));
      leg.position.set(side * 0.09, 0.12, 0.02);
      g.add(leg);
    }
    g.position.set(x, this.y, z);
    g.rotation.y = 2.2;
    scene.add(g);
    this.group = g;
    this.head = neck;
    this.crowT = 0;
    this.peckT = 1 + Math.random() * 3;
    this.cried = false;
  }
  // dawn window 0.21..0.27: one good call, head thrown back
  update(dt, time, onCrow) {
    const dawn = time > 0.21 && time < 0.27;
    if (dawn && !this.cried) { this.cried = true; this.crowT = 1.4; if (onCrow) onCrow(); }
    if (!dawn) this.cried = false;
    if (this.crowT > 0) {
      this.crowT -= dt;
      const k = Math.sin((1 - this.crowT / 1.4) * Math.PI);
      this.head.position.y = 0.55 + 0.16 * k;
      this.head.position.z = 0.2 - 0.06 * k;
      this.group.position.y = this.y + 0.12 * k;   // small hop
    } else {
      this.head.position.y = 0.55;
      this.head.position.z = 0.2;
      this.group.position.y = this.y;
      // idle peck at the dirt
      this.peckT -= dt;
      if (this.peckT <= 0) this.peckT = 2 + Math.random() * 5;
      if (this.peckT < 0.5) {
        const p = Math.sin((0.5 - this.peckT) * Math.PI * 2);
        this.head.position.y = 0.55 - Math.max(0, p) * 0.18;
      }
    }
  }
}// ============================================================
//  WashLine — the village keeps its washing up in the wind
// ============================================================
class WashLine {
  constructor(scene, x, z) {
    this.x = x; this.z = z;
    const hy0 = terrainHeight(x - 6, z);
    const hy1 = terrainHeight(x + 6, z);
    this.y = Math.min(hy0, hy1);
    const g = new THREE.Group();
    const woodMat = new THREE.MeshLambertMaterial({ color: 0x5a4230 });
    const postGeo = new THREE.CylinderGeometry(0.07, 0.09, 1.8, 6);
    for (const side of [-1, 1]) {
      const p = new THREE.Mesh(postGeo, woodMat);
      const py = side < 0 ? hy0 : hy1;
      p.position.set(side * 6, py + 0.9, 0);
      g.add(p);
    }
    const lineY = (hy0 + hy1) / 2 + 1.68;
    const line = new THREE.Mesh(new THREE.CylinderGeometry(0.02, 0.02, 12, 4), woodMat);
    line.rotation.z = Math.PI / 2;
    line.position.y = lineY;
    g.add(line);
    this.cloths = [];
    const cols = [0xd8cfc0, 0x7a9ab8, 0xc07a6a, 0xe4e0d2];
    for (let i = 0; i < 4; i++) {
      const geo = new THREE.PlaneGeometry(0.85, 1.05);
      geo.translate(0, -0.525, 0);            // pivot at the top edge
      const m = new THREE.Mesh(geo, new THREE.MeshLambertMaterial({ color: cols[i], side: THREE.DoubleSide }));
      m.position.set(-4.5 + i * 3, lineY - 0.02, 0);
      g.add(m);
      this.cloths.push({ m, ph: i * 1.7 });
    }
    g.position.set(x, 0, z);
    scene.add(g);
    this.group = g;
  }
  update(dt, wind, t) {
    const a = 0.12 + wind * 0.5;
    for (const c of this.cloths) {
      c.m.rotation.x = Math.sin(t * 3.2 + c.ph) * a;
      c.m.rotation.y = Math.sin(t * 2.1 + c.ph * 1.3) * a * 0.5;
    }
  }
}// ============================================================
//  Kingfisher — a blue flash on the bank that dives and wins
// ============================================================
class Kingfisher {
  constructor(scene, ripples, spots) {
    this.ripples = ripples;
    this.spots = spots;
    this.i = 0;
    this.state = 'perch';
    this.t = 0;
    this.cool = 8 + Math.random() * 10;
    this.onDone = null;
    const g = new THREE.Group();
    const blueMat = new THREE.MeshLambertMaterial({ color: 0x2a7ab8 });
    blueMat.side = THREE.DoubleSide;
    const rustMat = new THREE.MeshLambertMaterial({ color: 0xd86a3a });
    const darkMat = new THREE.MeshLambertMaterial({ color: 0x1a2a3a });
    const body = new THREE.Mesh(new THREE.SphereGeometry(0.11, 8, 6), blueMat);
    body.scale.set(0.9, 0.9, 1.3);
    g.add(body);
    const head = new THREE.Mesh(new THREE.SphereGeometry(0.08, 8, 6), blueMat);
    head.position.set(0, 0.09, 0.1);
    g.add(head);
    const breast = new THREE.Mesh(new THREE.SphereGeometry(0.07, 8, 6), rustMat);
    breast.position.set(0, -0.02, 0.09);
    g.add(breast);
    const beak = new THREE.Mesh(new THREE.ConeGeometry(0.025, 0.12, 6), darkMat);
    beak.rotation.x = Math.PI / 2;
    beak.position.set(0, 0.08, 0.22);
    g.add(beak);
    const wingL = new THREE.Mesh(new THREE.PlaneGeometry(0.16, 0.09), blueMat);
    wingL.position.set(-0.1, 0.02, -0.02);
    g.add(wingL);
    const wingR = new THREE.Mesh(new THREE.PlaneGeometry(0.16, 0.09), blueMat);
    wingR.position.set(0.1, 0.02, -0.02);
    g.add(wingR);
    const fish = new THREE.Mesh(new THREE.SphereGeometry(0.04, 6, 5),
      new THREE.MeshLambertMaterial({ color: 0x9ab8c8 }));
    fish.scale.set(0.5, 0.5, 1.4);
    fish.position.set(0, 0.06, 0.26);
    fish.visible = false;
    g.add(fish);
    scene.add(g);
    this.group = g;
    this.wingL = wingL;
    this.wingR = wingR;
    this.fish = fish;
    this.perch = new THREE.Vector3();
    this.setPerch();
  }
  setPerch() {
    const s = this.spots[this.i % this.spots.length];
    // march outward until the bank is dry — the river channel is wide and
    // a perch standing in the water would read as a bug
    let bx = s.x;
    const rc = riverCenterX(s.z);
    const away = s.x < rc ? -1 : 1;
    for (let i = 0; i < 40 && terrainHeight(bx, s.z) < WORLD.WATER_LEVEL + 0.3; i++) bx += away;
    this.perch.set(bx, terrainHeight(bx, s.z) + 1.1, s.z);
    this.yaw = Math.atan2(rc - bx, 20);
    this.group.position.copy(this.perch);
    this.group.rotation.set(0, this.yaw, 0);
    this.state = 'perch';
    this.t = 0;
    this.cool = 8 + Math.random() * 14;
    this.fish.visible = false;
    this.wingL.rotation.z = 0;
    this.wingR.rotation.z = 0;
  }
  update(dt, rider, t) {
    this.t += dt;
    const g = this.group;
    if (this.state === 'perch') {
      g.position.copy(this.perch);
      g.position.y += Math.sin(t * 2.2) * 0.01;
      g.rotation.y = this.yaw;
      const d = Math.hypot(rider.pos.x - this.perch.x, rider.pos.z - this.perch.z);
      this.cool -= dt;
      if (this.cool <= 0 && d < 9 && Math.abs(rider.speed) < 3.5) {
        this.state = 'dive';
        this.t = 0;
        this.from = this.perch.clone();
        const rcx = riverCenterX(this.perch.z);
        this.diveTo = new THREE.Vector3((this.perch.x + rcx) / 2, WORLD.WATER_LEVEL + 0.05, this.perch.z + 2 + Math.random() * 3);
      }
    } else if (this.state === 'dive') {
      const k = Math.min(1, this.t / 0.45);
      g.position.lerpVectors(this.from, this.diveTo, k * k);
      g.rotation.x = k * 0.9;
      if (k >= 1) {
        this.state = 'carry';
        this.t = 0;
        this.fish.visible = true;
        if (this.ripples) this.ripples.spawn(this.diveTo.x, this.diveTo.y + 0.05, this.diveTo.z, 0.5, 0.5);
      }
    } else if (this.state === 'carry') {
      g.position.copy(this.diveTo);
      g.position.y += Math.sin(this.t * 10) * 0.02;
      g.rotation.x = 0;
      if (this.t > 0.7) {
        this.state = 'fly';
        this.t = 0;
        this.flyFrom = g.position.clone();
        this.flyTo = new THREE.Vector3(this.perch.x + 40, this.perch.y + 6, this.perch.z + 26);
      }
    } else if (this.state === 'fly') {
      const k = Math.min(1, this.t / 1.6);
      g.position.lerpVectors(this.flyFrom, this.flyTo, k);
      g.position.y += Math.sin(k * Math.PI) * 2.5;
      const flap = Math.sin(t * 30) * 0.9;
      this.wingL.rotation.z = flap;
      this.wingR.rotation.z = -flap;
      g.rotation.x = -0.2;
      if (k >= 1) {
        this.i++;
        this.setPerch();
        if (this.onDone) this.onDone();
      }
    }
  }
}// ============================================================
//  The Singing Falls — water pouring off a stone back into the
//  river: streaked sheet, foam, rising spray, a low constant roar.
// ============================================================
const WF_ICE = new THREE.Color(0xa6c2d2);   // muted ice: a frozen sheet must not glow like a lamp

class Waterfall {
  constructor(scene) {
    this.z = 30;
    this.x = riverCenterX(this.z) + 13;
    this.baseX = this.x - 4.2;               // where the sheet lands
    const W = WORLD.WATER_LEVEL;
    this.topY = 2.6;

    const g = new THREE.Group();
    // lit from the front all day: lighter albedo + a touch of emissive so the
    // vertical faces never crush to black at dawn and dusk
    const rockA = new THREE.MeshLambertMaterial({ color: 0x9a948a, emissive: 0x26211b });
    const rockB = new THREE.MeshLambertMaterial({ color: 0x847e72, emissive: 0x211c17 });
    const rocks = [
      [this.x + 1.5, -3.5, this.z, 8, 6, 7, 0.15, rockA],
      [this.x + 2.5, -0.6, this.z + 1.5, 6, 4.5, 5, 0.5, rockB],
      [this.x + 0.5, 0.0, this.z - 2, 5, 5.5, 4.5, -0.3, rockA],
      [this.x - 4.5, -6.4, this.z + 2, 2.5, 2, 2.5, 0.8, rockB],
      [this.x - 5, -6.6, this.z - 2.5, 2, 1.8, 2, -0.5, rockA],
      // a pair tucked behind the big slab: from across the ice the lone box
      // read as a floating crate until something sat behind it
      [this.x + 0.5, -4.6, this.z + 3.5, 5, 3.5, 4, 0.5, rockB],
      [this.x + 4, -4.4, this.z - 1.5, 4.5, 3.2, 4, -0.4, rockA]
    ];
    for (const [rx, ry, rz, w, h, d, ry2, mat] of rocks) {
      const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat);
      m.position.set(rx, ry, rz);
      m.rotation.y = ry2;
      g.add(m);
    }
    // the stream feeding the lip
    const stream = new THREE.Mesh(new THREE.BoxGeometry(2.6, 0.3, 4),
      new THREE.MeshLambertMaterial({ color: 0x7aa8c8 }));
    stream.position.set(this.x + 0.8, this.topY - 0.1, this.z - 2.5);
    g.add(stream);

    // streaked falling sheet
    const cv = document.createElement('canvas');
    cv.width = 64; cv.height = 256;
    const c = cv.getContext('2d');
    c.fillStyle = 'rgba(205,228,240,0.5)';
    c.fillRect(0, 0, 64, 256);
    for (let i = 0; i < 26; i++) {
      c.fillStyle = 'rgba(255,255,255,' + (0.25 + Math.random() * 0.5).toFixed(2) + ')';
      c.fillRect(Math.random() * 64, Math.random() * 256, 1 + Math.random() * 3, 40 + Math.random() * 120);
    }
    const tex = new THREE.CanvasTexture(cv);
    tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
    tex.repeat.set(1, 2);
    this.tex = tex;
    // soft-edge alpha map: the streak canvas fills edge to edge, so without
    // this a still (frozen) sheet reads as a hard bright rectangle in the sky
    const ac = document.createElement('canvas');
    ac.width = 64; ac.height = 256;
    const actx = ac.getContext('2d');
    const aimg = actx.createImageData(64, 256);
    for (let y = 0; y < 256; y++) {
      const vFade = Math.min(1, y / 20) * Math.min(1, (255 - y) / 14);
      for (let x = 0; x < 64; x++) {
        const hFade = Math.min(1, x / 7) * Math.min(1, (63 - x) / 7);
        const v = Math.round(255 * Math.min(1, vFade * hFade));
        const i = (y * 64 + x) * 4;
        aimg.data[i] = v; aimg.data[i + 1] = v; aimg.data[i + 2] = v; aimg.data[i + 3] = 255;
      }
    }
    actx.putImageData(aimg, 0, 0);
    this.alphaTex = new THREE.CanvasTexture(ac);
    const sheetGeo = new THREE.PlaneGeometry(6, 8.8);
    const sheet = new THREE.Mesh(sheetGeo, new THREE.MeshBasicMaterial({
      map: tex, alphaMap: this.alphaTex, transparent: true, opacity: 0.85, side: THREE.DoubleSide, depthWrite: false
    }));
    sheet.position.set(this.x - 2.9, this.topY - 4.4, this.z);   // clear of the rock face
    sheet.rotation.y = Math.PI / 2;
    g.add(sheet);
    const inner = new THREE.Mesh(sheetGeo, new THREE.MeshBasicMaterial({
      map: tex, alphaMap: this.alphaTex, color: 0x9fc4d8, transparent: true, opacity: 0.4, side: THREE.DoubleSide, depthWrite: false
    }));
    inner.position.set(this.x - 2.4, this.topY - 4.4, this.z);
    inner.rotation.y = Math.PI / 2;
    inner.scale.setScalar(0.8);
    g.add(inner);
    this.sheetMat = sheet.material;
    this.innerMat = inner.material;
    this.iceMix = 0;
    this.flowT = 0;

    // foam pool where it lands
    const foam = new THREE.Mesh(new THREE.CircleGeometry(3.4, 20),
      new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.38, depthWrite: false }));
    foam.rotation.x = -Math.PI / 2;
    foam.position.set(this.baseX + 0.5, W + 0.15, this.z);
    g.add(foam);
    this.foam = foam;

    this.rings = [];
    for (let i = 0; i < 3; i++) {
      const r = new THREE.Mesh(new THREE.RingGeometry(0.6, 0.85, 24),
        new THREE.MeshBasicMaterial({ color: 0xe8f4fa, transparent: true, opacity: 0.3, side: THREE.DoubleSide, depthWrite: false }));
      r.rotation.x = -Math.PI / 2;
      r.position.set(this.baseX + 0.5, W + 0.2, this.z);
      g.add(r);
      this.rings.push({ mesh: r, phase: i / 3 });
    }

    // soft radial sprite texture for spray and mist
    const sc = document.createElement('canvas');
    sc.width = 64; sc.height = 64;
    const s = sc.getContext('2d');
    const grad = s.createRadialGradient(32, 32, 2, 32, 32, 30);
    grad.addColorStop(0, 'rgba(255,255,255,0.9)');
    grad.addColorStop(1, 'rgba(255,255,255,0)');
    s.fillStyle = grad;
    s.fillRect(0, 0, 64, 64);
    const sprayTex = new THREE.CanvasTexture(sc);

    this.spray = [];
    for (let i = 0; i < 12; i++) {
      const sp = new THREE.Sprite(new THREE.SpriteMaterial({ map: sprayTex, transparent: true, opacity: 0, depthWrite: false, color: 0xf4fbff }));
      const sc2 = 2 + Math.random() * 2;
      sp.scale.set(sc2, sc2, 1);
      g.add(sp);
      this.spray.push({ sp, life: Math.random() * 3, max: 2.5 + Math.random() * 1.5, ox: (Math.random() - 0.5) * 5, oz: (Math.random() - 0.5) * 5 });
    }
    this.mist = [];
    for (let i = 0; i < 4; i++) {
      const sp = new THREE.Sprite(new THREE.SpriteMaterial({ map: sprayTex, transparent: true, opacity: 0.1, depthWrite: false, color: 0xeef6fa }));
      const sc3 = 9 + Math.random() * 5;
      sp.scale.set(sc3, sc3 * 0.55, 1);
      sp.position.set(this.baseX + (Math.random() - 0.5) * 4, W + 1.5 + Math.random() * 1.5, this.z + (Math.random() - 0.5) * 4);
      g.add(sp);
      this.mist.push({ sp, ph: Math.random() * 6 });
    }

    scene.add(g);
  }

  // winter: the falls slow, glaze pale, and barely move
  setIce(m) {
    this.iceMix = m;
    this.innerMat.color.setHex(0x9fc4d8).lerp(WF_ICE, m * 0.85);
    this.sheetMat.color.setHex(0xffffff).lerp(WF_ICE, m * 0.55);
    // frozen water reads matte: a little less bright, a little more transparent
    this.sheetMat.opacity = 0.85 - m * 0.22;
    this.innerMat.opacity = 0.4 - m * 0.14;
  }

  update(dt, t) {
    this.flowT += dt * (0.55 - this.iceMix * 0.46);
    this.tex.offset.y = this.flowT % 1;
    const W = WORLD.WATER_LEVEL;
    this.foam.scale.setScalar(1 + Math.sin(t * 2.3) * 0.06);
    this.foam.material.opacity = 0.34 + Math.sin(t * 3.1) * 0.06;
    for (const r of this.rings) {
      const k = (t * 0.45 + r.phase) % 1;
      r.mesh.scale.setScalar(1 + k * 5);
      r.mesh.material.opacity = 0.32 * (1 - k);
    }
    for (const p of this.spray) {
      p.life += dt;
      if (p.life > p.max) { p.life = 0; p.ox = (Math.random() - 0.5) * 5; p.oz = (Math.random() - 0.5) * 5; }
      const k = p.life / p.max;
      p.sp.position.set(this.baseX + p.ox, W + 0.3 + k * 3.8, this.z + p.oz);
      p.sp.material.opacity = 0.35 * Math.sin(Math.PI * k);
    }
    for (const m of this.mist) {
      m.sp.position.x = this.baseX + Math.sin(t * 0.1 + m.ph) * 2;
      m.sp.position.y = W + 2 + Math.sin(t * 0.17 + m.ph) * 0.5;
    }
  }
}// ---------- the Steaming Pot: a geothermal pool in the west hills ----------
// Cold air drinks the vapour, so the steam column is thickest in deep winter
// and thins to a whisper in summer; it leans east on the prevailing west wind.
const C_AUR_STEAM = new THREE.Color(0x9fe0b8);   // the pot borrows the aurora's green at night
class SteamingPot {
  constructor(scene, x, z) {
    this.x = x; this.z = z;
    this.y = terrainHeight(x, z);
    this.group = new THREE.Group();
    this.group.position.set(x, this.y, z);
    scene.add(this.group);

    const cv = document.createElement('canvas');
    cv.width = cv.height = 128;
    const c2 = cv.getContext('2d');
    const grad = c2.createRadialGradient(64, 64, 6, 64, 64, 62);
    grad.addColorStop(0, 'rgba(255,255,255,0.95)');
    grad.addColorStop(0.55, 'rgba(255,255,255,0.4)');
    grad.addColorStop(1, 'rgba(255,255,255,0)');
    c2.fillStyle = grad; c2.fillRect(0, 0, 128, 128);
    const puffTex = new THREE.CanvasTexture(cv);

    // mineral terrace: the bowl slopes, so the pool sits on a low mound that
    // reads as a stepped crust instead of a disc half-buried in the hillside
    const mound = new THREE.Mesh(new THREE.CylinderGeometry(3.6, 4.3, 0.7, 24),
      new THREE.MeshLambertMaterial({ color: 0xcfd8cc }));
    mound.position.y = -0.05;
    this.group.add(mound);

    // mineral water: a pale teal heart deepening to a green rim
    const wcv = document.createElement('canvas');
    wcv.width = wcv.height = 128;
    const wc = wcv.getContext('2d');
    const wg = wc.createRadialGradient(64, 64, 4, 64, 64, 64);
    wg.addColorStop(0, '#d8f4ec');
    wg.addColorStop(0.45, '#8fd8cc');
    wg.addColorStop(1, '#5aa89e');
    wc.fillStyle = wg; wc.fillRect(0, 0, 128, 128);
    const pool = new THREE.Mesh(new THREE.CircleGeometry(2.7, 28),
      new THREE.MeshBasicMaterial({ map: new THREE.CanvasTexture(wcv), transparent: true, opacity: 0.95 }));
    pool.rotation.x = -Math.PI / 2;
    pool.position.y = 0.32;
    this.group.add(pool);
    this.poolMat = pool.material;

    // pale mineral crust around the water
    const crust = new THREE.Mesh(new THREE.RingGeometry(2.7, 3.3, 28),
      new THREE.MeshLambertMaterial({ color: 0xdfe6da, transparent: true, opacity: 0.9 }));
    crust.rotation.x = -Math.PI / 2;
    crust.position.y = 0.3;
    this.group.add(crust);

    // rim stones, two taller on the north side so the pool catches the eye from the trail
    const rockMat = new THREE.MeshLambertMaterial({ color: 0x8a8478 });
    for (let i = 0; i < 10; i++) {
      const a = (i / 10) * Math.PI * 2 + 0.3;
      const r = 3.1 + Math.sin(i * 2.7) * 0.3;
      const m = new THREE.Mesh(new THREE.DodecahedronGeometry(0.32 + (i % 3) * 0.1, 0), rockMat);
      m.position.set(Math.cos(a) * r, 0.36, Math.sin(a) * r);
      m.rotation.set(i, i * 2, i * 0.5);
      this.group.add(m);
    }
    for (const [sx, sz, s] of [[-1.5, -3.4, 0.8], [2.2, -3.0, 0.6]]) {
      const m = new THREE.Mesh(new THREE.BoxGeometry(s, s * 2.2, s), rockMat);
      m.position.set(sx, s * 1.0 + 0.25, sz);
      m.rotation.y = sx;
      this.group.add(m);
    }

    // the steam column: twelve puffs on slow loops, each fading in and out
    this.steam = [];
    for (let i = 0; i < 12; i++) {
      const mat = new THREE.SpriteMaterial({ map: puffTex, transparent: true, opacity: 0, depthWrite: false, color: 0xeef4f0, fog: true });
      const s = new THREE.Sprite(mat);
      const a = Math.random() * Math.PI * 2;
      const r = Math.random() * 2.2;
      s.position.set(Math.cos(a) * r, 0.5, Math.sin(a) * r);
      this.group.add(s);
      // staggered starts keep the column continuous instead of clumping into puffs
      this.steam.push({ s, mat, rise: (i / 12 + Math.random() * 0.06) % 1, speed: 0.16 + Math.random() * 0.12, ox: Math.cos(a) * r, oz: Math.sin(a) * r, sway: Math.random() * 6.28 });
    }

    // a soft glow over the water at night so the pool reads from the trail
    this.glow = new THREE.Sprite(new THREE.SpriteMaterial({ map: puffTex, transparent: true, opacity: 0, depthWrite: false, blending: THREE.AdditiveBlending, color: 0xbfeee2, fog: false }));
    this.glow.scale.set(7, 4.5, 1);
    this.glow.position.y = 1.6;
    this.group.add(this.glow);

    this.intensity = 0.5;
    this.puff = 0;
    this.soaks = 0;
    this.met = false;
  }

  update(dt, nightFactor, snowMix, t) {
    this.puff = Math.max(0, this.puff - dt * 0.5);
    // cold air drinks the vapour: the column thickens with the frost and the night
    const target = Math.min(1.5, 0.42 + snowMix * 0.75 + nightFactor * 0.12 + this.puff);
    this.intensity += (target - this.intensity) * Math.min(1, dt * 0.8);
    // under a night sky the steam takes on the aurora's green — the pot borrows it
    const tint = nightFactor * 0.6;
    for (const p of this.steam) {
      p.mat.color.setHex(0xeef4f0).lerp(C_AUR_STEAM, tint);
      p.rise += dt * p.speed * (0.7 + this.intensity * 0.5);
      if (p.rise > 1) {
        p.rise -= 1;
        p.ox = (Math.random() - 0.5) * 4.4;
        p.oz = (Math.random() - 0.5) * 4.4;
      }
      const h = p.rise * 4.6;
      p.s.position.set(p.ox + Math.sin(t * 0.5 + p.sway) * 0.5 + h * 0.22, 0.5 + h, p.oz + Math.cos(t * 0.4 + p.sway) * 0.3);
      const sc = 1.6 + p.rise * 4.2;
      p.s.scale.set(sc, sc, 1);
      p.mat.opacity = Math.sin(Math.PI * p.rise) * 0.24 * this.intensity;
    }
    this.glow.material.color.setHex(0xbfeee2).lerp(C_AUR_STEAM, tint);
    this.glow.material.opacity = nightFactor * 0.22 + snowMix * 0.05;
  }

  burst() { this.puff = 1; this.soaks++; }
}// ---------- the kite: a two-tone diamond on a sagging string ----------
// Flown from the south fields on the west wind: the kite climbs when the
// horse gallops and dips when it slows, and the tail ripples behind it.
class Kite {
  constructor(scene) {
    this.scene = scene;
    this.flying = false;
    this.t = 0;
    this.pos = new THREE.Vector3();

    this.group = new THREE.Group();
    this.group.visible = false;
    scene.add(this.group);

    const body = new THREE.Mesh(new THREE.OctahedronGeometry(0.6, 0),
      new THREE.MeshLambertMaterial({ color: 0xd8524a }));
    body.scale.z = 0.2;
    this.group.add(body);
    const sparMat = new THREE.MeshLambertMaterial({ color: 0x6a4a30 });
    this.group.add(new THREE.Mesh(new THREE.BoxGeometry(0.05, 1.85, 0.05), sparMat));
    const hspar = new THREE.Mesh(new THREE.BoxGeometry(1.12, 0.05, 0.05), sparMat);
    this.group.add(hspar);

    // tail ribbons live in world space so they can lag and ripple behind
    this.tail = [];
    for (let i = 0; i < 7; i++) {
      const m = new THREE.Mesh(new THREE.PlaneGeometry(0.16, 0.34),
        new THREE.MeshBasicMaterial({ color: i % 2 ? 0xf0e6d2 : 0xd8524a, side: THREE.DoubleSide }));
      m.visible = false;
      scene.add(m);
      this.tail.push(m);
    }

    // the string: a sagging line from the rider's hand to the kite's keel
    const sg = new THREE.BufferGeometry();
    sg.setAttribute('position', new THREE.BufferAttribute(new Float32Array(9 * 3), 3));
    this.string = new THREE.Line(sg, new THREE.LineBasicMaterial({ color: 0xd8d0c0, transparent: true, opacity: 0.7 }));
    this.string.frustumCulled = false;
    this.string.visible = false;
    scene.add(this.string);
  }

  toggle() {
    this.flying = !this.flying;
    this.group.visible = this.flying;
    this.string.visible = this.flying;
    for (const m of this.tail) m.visible = this.flying;
    if (this.flying) this.t = 0;
    return this.flying;
  }

  update(dt, riderPos, speed, t) {
    if (!this.flying) return;
    this.t += dt;
    // the kite climbs on a gallop and dips when the rider slows
    const alt = 6.5 + Math.min(4.5, speed * 0.35) + Math.sin(this.t * 0.6) * 0.7;
    const sway = Math.sin(this.t * 0.9) * 1.5 + Math.sin(this.t * 2.3) * 0.45;
    // leaning east on the prevailing west wind
    this.pos.set(riderPos.x + 2.6 + sway * 0.4, riderPos.y + alt, riderPos.z + 3.2 + sway);
    this.group.position.copy(this.pos);
    this.group.rotation.set(0.28, Math.sin(this.t * 0.7) * 0.2, sway * 0.14);

    for (let i = 0; i < this.tail.length; i++) {
      const m = this.tail[i];
      m.position.set(
        this.pos.x - 0.3 - i * 0.26 - Math.sin(t * 3 - i * 0.8) * 0.1,
        this.pos.y - 0.42 - i * 0.2 + Math.sin(t * 2.6 - i * 0.7) * 0.14,
        this.pos.z + 0.1 + Math.sin(t * 2.2 - i * 0.9) * 0.22
      );
      m.rotation.z = Math.sin(t * 2.4 - i) * 0.3;
    }

    // string: quadratic sag between hand and keel, tighter the faster we ride
    const hx = riderPos.x + 0.35, hy = riderPos.y + 1.25, hz = riderPos.z - 0.5;
    const kx = this.pos.x, ky = this.pos.y - 0.9, kz = this.pos.z;
    const sag = 0.9 - Math.min(0.6, speed * 0.05);
    const attr = this.string.geometry.attributes.position;
    for (let i = 0; i <= 8; i++) {
      const u = i / 8;
      const w = Math.sin(Math.PI * u) * sag;
      attr.setXYZ(i,
        hx + (kx - hx) * u + Math.sin(t * 3 + u * 6) * 0.05 * w,
        hy + (ky - hy) * u - w,
        hz + (kz - hz) * u);
    }
    attr.needsUpdate = true;
  }
}// ---------- cairns: three stones for the road, stacked by hand ----------
// Riders leave a stone at the overlooks; the stack wobbles when you set each
// one and settles. Three stones makes a small monument.
class Cairn {
  constructor(scene, x, z) {
    this.x = x; this.z = z;
    this.count = 0;
    const y = terrainHeight(x, z);
    this.group = new THREE.Group();
    this.group.position.set(x, y, z);
    scene.add(this.group);

    const base = new THREE.Mesh(new THREE.CylinderGeometry(0.55, 0.62, 0.12, 9),
      new THREE.MeshLambertMaterial({ color: 0x8a8478 }));
    base.position.y = 0.06;
    this.group.add(base);

    const stoneMat = new THREE.MeshLambertMaterial({ color: 0x9a948a });
    this.slots = [];
    const radii = [0.42, 0.33, 0.24];
    for (let i = 0; i < 3; i++) {
      const s = new THREE.Mesh(new THREE.CylinderGeometry(radii[i], radii[i] * 1.12, 0.11, 8), stoneMat);
      s.position.y = 0.17 + i * 0.11;
      s.rotation.y = i * 1.3;
      s.visible = false;
      this.group.add(s);
      this.slots.push({ m: s, w: 0 });
    }
  }

  addStone(t) {
    if (this.count >= 3) return this.count;
    const slot = this.slots[this.count];
    slot.m.visible = true;
    slot.m.rotation.y = this.count * 1.3 + Math.random();
    slot.m.rotation.z = (Math.random() - 0.5) * 0.2;
    slot.w = 1;
    this.count++;
    return this.count;
  }

  update(dt) {
    for (const slot of this.slots) {
      if (slot.w > 0) {
        slot.w = Math.max(0, slot.w - dt * 1.6);
        slot.m.rotation.z += Math.sin(slot.w * 22) * 0.02 * slot.w;
      }
    }
  }
}
// ---------- duck family: a mother and three ducklings paddling the river ----------
// The mother walks a slow loop along the meander; the ducklings ride her wake a
// beat behind so the line never breaks. They duck under now and then, leaving a
// ring on the surface, and slip away when the river freezes or night falls.
class DuckFamily {
  constructor(scene) {
    this.members = [];
    this.hist = [];                    // mother's course, newest last
    this.t = Math.random() * 100;
    this.diveT = 4 + Math.random() * 5;
    this.met = false;
    this.feedMix = 0;
    this.startle = 0;            // seconds of hurry left once a rider cuts inside 8 m
    this.startleMix = 0;         // eased 0..1, so the scatter is a paddle, not a jump cut
    this.startledEvent = false;  // set once per scatter so main.js can witness it
    this.fedT = 0;               // grace after crumbs: feeding, then standing still,
                                 // must not end in the family bolting (8 s of truce)

    this.ring = new THREE.Mesh(new THREE.RingGeometry(0.3, 0.42, 20),
      new THREE.MeshBasicMaterial({ color: 0xcfe8f0, transparent: true, opacity: 0, side: THREE.DoubleSide, depthWrite: false }));
    this.ring.rotation.x = -Math.PI / 2;
    this.ring.visible = false;
    scene.add(this.ring);

    for (let i = 0; i < 4; i++) {
      const g = new THREE.Group();
      const duckling = i > 0;
      const body = new THREE.Mesh(new THREE.SphereGeometry(0.3, 10, 8),
        new THREE.MeshLambertMaterial({ color: duckling ? 0xd8c890 : 0x8a7a5a }));
      body.scale.set(1, 0.72, 1.45);
      g.add(body);
      const head = new THREE.Mesh(new THREE.SphereGeometry(0.15, 8, 6),
        new THREE.MeshLambertMaterial({ color: duckling ? 0xc8bc80 : 0x4a6a3a }));
      head.position.set(0, 0.28, 0.34);
      g.add(head);
      const beak = new THREE.Mesh(new THREE.ConeGeometry(0.06, 0.16, 6),
        new THREE.MeshLambertMaterial({ color: 0xe0a030 }));
      beak.rotation.x = Math.PI / 2;
      beak.position.set(0, 0.26, 0.5);
      g.add(beak);
      g.scale.setScalar(duckling ? 0.55 : 1);
      g.visible = false;
      scene.add(g);
      this.members.push({ g, head, dive: 0, bob: Math.random() * 6.28 });
    }
  }

  update(dt, snowMix, nightFactor, feed, near) {
    const out = snowMix > 0.5 || nightFactor > 0.6;
    for (const m of this.members) m.g.visible = !out;
    if (out) { this.ring.visible = false; return; }

    // the family notices you: a rider inside 8 m sends mother into a hurry along
    // the meander and off the bow; the ducklings inherit it through the wake.
    // Feeding outranks fright — crumbs win, and the toast already said so.
    if (feed && feed.t > 0) this.fedT = 8;
    this.fedT = Math.max(0, this.fedT - dt);
    if (near) {
      const m0 = this.members[0].g.position;
      const nd = Math.hypot(near.x - m0.x, near.z - m0.z);
      if (this.feedMix < 0.25 && this.fedT <= 0 && nd < 8 && this.startle === 0) {
        this.startle = 5;
        this.startledEvent = true;
      }
    }
    this.startle = Math.max(0, this.startle - dt);
    this.startleMix += ((this.startle > 0 ? 1 : 0) - this.startleMix) * Math.min(1, dt * 2);
    const sm = this.startleMix;
    this.t += dt * (1 + sm * 1.4);
    // mother's course: a slow loop along the meander, staying on the water
    const z = 40 + Math.sin(this.t * 0.021) * 150;
    const x = riverCenterX(z) + Math.sin(this.t * 0.13) * 6;
    const y = WORLD.WATER_LEVEL - 0.1;
    const mother = this.members[0];
    const z2 = 40 + Math.sin((this.t + 0.5) * 0.021) * 150;
    const x2 = riverCenterX(z2) + Math.sin((this.t + 0.5) * 0.13) * 6;
    const courseRot = [Math.atan2(x2 - x, z2 - z)];
    const course = [[x, z]];

    if (near && sm > 0.01) {
      // off the bow: a lateral push away from the rider, clamped to the water
      // corridor so a scare can never beach the family on the bank
      const fdx = x - near.x, fdz = z - near.z;
      const fl = Math.max(0.001, Math.hypot(fdx, fdz));
      let fx = x + fdx / fl * 5 * sm, fz = z + fdz / fl * 5 * sm;
      const cx = riverCenterX(fz);
      const off = fx - cx;
      if (Math.abs(off) > 10) fx = cx + (off > 0 ? 10 : -10);
      course[0] = [fx, fz];
      if (sm > 0.5) courseRot[0] = Math.atan2(fdx, fdz);
      this.hist.push([fx, fz]);
    } else {
      this.hist.push([x, z]);
    }
    if (this.hist.length > 240) this.hist.shift();

    // ducklings ride the wake a beat behind, in single file
    for (let i = 1; i < this.members.length; i++) {
      const idx = this.hist.length - 1 - i * 26;
      const p = this.hist[Math.max(0, idx)];
      const q = this.hist[Math.max(0, idx - 4)];
      course.push(p ? [p[0], p[1]] : [x, z]);
      courseRot.push(q && p ? Math.atan2(q[0] - p[0], q[1] - p[1]) : courseRot[0]);
    }

    // crumbs: when the rider scatters, the line is over for a while — the
    // family paddles to a loose orbit and pecks; the blend keeps the resume
    // a paddle back to the course instead of a teleport
    this.feedMix += ((feed && feed.t > 0 ? 1 : 0) - this.feedMix) * Math.min(1, dt * 0.7);
    const fm = this.feedMix;
    for (let i = 0; i < this.members.length; i++) {
      const m = this.members[i];
      let px = m.g.position.x, pz = m.g.position.z, rot = courseRot[i];
      if (feed && feed.t > 0) {
        const ang = this.t * 0.35 + i * (Math.PI / 2);
        const r = i === 0 ? 0 : 1.4 + i * 0.55;
        const tx = feed.x + Math.cos(ang) * r, tz = feed.z + Math.sin(ang) * r;
        const dx = tx - px, dz = tz - pz;
        const d = Math.hypot(dx, dz);
        if (d > 0.12) {
          const sp = Math.min(d, dt * 2.6);
          px += dx / d * sp; pz += dz / d * sp;
          rot = Math.atan2(dx, dz);
        }
        m.head.rotation.x = d < 3.5 ? Math.max(0, Math.sin(this.t * 6 + m.bob)) * 0.55 : 0;
      } else {
        m.head.rotation.x = 0;
      }
      const c = course[i];
      const w = 1 - fm;
      m.g.position.set(
        (c ? c[0] : x) * w + px * fm,
        y + Math.sin(this.t * 1.7 + m.bob) * 0.03,
        (c ? c[1] : z) * w + pz * fm);
      m.g.rotation.y = rot;
    }

    // now and then someone ducks under and leaves a ring on the surface
    this.diveT -= dt;
    if (this.diveT <= 0) {
      this.diveT = 5 + Math.random() * 6;
      const m = this.members[1 + Math.floor(Math.random() * 3)];
      m.dive = 1.2;
      this.ring.position.set(m.g.position.x, y + 0.12, m.g.position.z);
      this.ring.scale.setScalar(0.4);
      this.ring.material.opacity = 0.5;
      this.ring.visible = true;
    }
    for (const m of this.members) {
      if (m.dive > 0) {
        m.dive -= dt;
        m.head.position.y = 0.28 - Math.min(0.42, (1.2 - m.dive) * 0.7);
        m.g.rotation.x = Math.sin((1.2 - m.dive) * 2.6) * 0.35;
        if (m.dive <= 0) { m.head.position.y = 0.28; m.g.rotation.x = 0; }
      }
    }
    if (this.ring.visible) {
      this.ring.scale.multiplyScalar(1 + dt * 1.6);
      this.ring.material.opacity -= dt * 0.35;
      if (this.ring.material.opacity <= 0) this.ring.visible = false;
    }
  }
}
// ---------- prayer flags above the Windward Cliffs ----------
// Two spans of small cloth flags strung down the ridge, snapping in whatever
// wind comes off the peaks — someone up here has been asking the sky for
// safe roads for a very long time.
class PrayerFlags {
  constructor(scene) {
    const postXZ = [[-54, -318], [-42, -311], [-30, -304]];
    // Each post gets its own material clone so the near-camera fade only
    // touches the pole actually crossing the frame, not the whole run.
    const woodMat = new THREE.MeshLambertMaterial({ color: 0x5a4230 });
    const stringMat = new THREE.LineBasicMaterial({ color: 0x3a3226, transparent: true, opacity: 0.85 });
    const tops = [];
    this.posts = [];
    this.strings = [];
    for (const [px, pz] of postXZ) {
      const ph = terrainHeight(px, pz);
      const pm = woodMat.clone();
      const post = new THREE.Mesh(new THREE.CylinderGeometry(0.07, 0.11, 3.2, 5), pm);
      post.position.set(px, ph + 1.6, pz);
      scene.add(post);
      tops.push(new THREE.Vector3(px, ph + 3.1, pz));
      this.posts.push({ mesh: post, mat: pm, x: px, z: pz, fade: 1 });
    }
    const palette = [0x2f6e9e, 0xe8e4d8, 0xc04838, 0x4a8a44, 0xe0b040];
    this.flags = [];
    let fi = 0;
    for (let s = 0; s < tops.length - 1; s++) {
      const a = tops[s], b = tops[s + 1];
      const pts = [];
      const segs = 10;
      for (let i = 0; i <= segs; i++) {
        const t = i / segs;
        pts.push(new THREE.Vector3(
          a.x + (b.x - a.x) * t,
          a.y + (b.y - a.y) * t - Math.sin(t * Math.PI) * 0.7,
          a.z + (b.z - a.z) * t
        ));
      }
      // Per-vertex alpha (RGBA color attribute) so a string near the camera
      // fades out while the rest of the span stays visible — flat opacity
      // would blink the whole 30 m run whenever you pass one post.
      const sm = stringMat.clone();
      sm.vertexColors = true;
      const geo = new THREE.BufferGeometry().setFromPoints(pts);
      const colAttr = new THREE.BufferAttribute(new Float32Array((segs + 1) * 4), 4);
      for (let i = 0; i < colAttr.count; i++) colAttr.setXYZW(i, 1, 1, 1, 1);
      geo.setAttribute('color', colAttr);
      const line = new THREE.Line(geo, sm);
      scene.add(line);
      this.strings.push({ mat: sm, attr: colAttr, pts });
      for (let i = 1; i < segs; i++) {
        const t = i / segs;
        const g = new THREE.Group();
        g.position.copy(pts[i]);
        const clothMat = new THREE.MeshLambertMaterial({ color: palette[fi % palette.length], side: THREE.DoubleSide, transparent: true });
        const cloth = new THREE.Mesh(new THREE.PlaneGeometry(0.52, 0.36), clothMat);
        cloth.position.y = -0.22;
        g.add(cloth);
        // face the cloth's width along the string so the flags hang in a row
        const d = new THREE.Vector3().subVectors(pts[Math.min(i + 1, segs)], pts[Math.max(i - 1, 0)]);
        g.rotation.y = Math.atan2(d.z, d.x);
        scene.add(g);
        this.flags.push({ g, ph: fi * 0.7, mat: clothMat, x: pts[i].x, z: pts[i].z, fade: 1 });
        fi++;
      }
    }
    this.mid = new THREE.Vector3(-42, terrainHeight(-42, -311), -311);
    this.met = false;
    this.faded = false; // true while fadeNear has thinned anything (restore bookkeeping)
  }
  // Near-camera guard: the Windward Cliffs bench spot has a prayer-flag pole
  // standing exactly between chase camera and rider (logged 2026-12-06). Fade
  // posts, strings and cloths by camera distance — a window similar to the
  // memorial-stone guard's — so nothing slices through the frame up close while
  // the run still reads from the ride in.
  fadeNear(cx, cz) {
    const NEAR = 1.8, FAR = 5.5;
    if (Math.hypot(cx - this.mid.x, cz - this.mid.z) > 34) {
      if (this.faded) { this.restore(); this.faded = false; }
      return;
    }
    this.faded = true;
    for (const p of this.posts) {
      const f = THREE.MathUtils.clamp((Math.hypot(cx - p.x, cz - p.z) - NEAR) / (FAR - NEAR), 0, 1);
      p.fade = f;
      p.mat.opacity = f;
      p.mesh.visible = f > 0.02;
    }
    for (const s of this.strings) {
      for (let i = 0; i < s.attr.count; i++) {
        const pt = s.pts[i];
        const f = THREE.MathUtils.clamp((Math.hypot(cx - pt.x, cz - pt.z) - NEAR) / (FAR - NEAR), 0, 1);
        s.attr.setXYZW(i, 1, 1, 1, f);
      }
      s.attr.needsUpdate = true;
    }
    for (const fl of this.flags) {
      const f = THREE.MathUtils.clamp((Math.hypot(cx - fl.x, cz - fl.z) - NEAR) / (FAR - NEAR), 0, 1);
      fl.fade = f;
      fl.mat.opacity = f;
      fl.g.visible = f > 0.02;
    }
  }
  restore() {
    for (const p of this.posts) { p.fade = 1; p.mat.opacity = 1; p.mesh.visible = true; }
    for (const s of this.strings) {
      for (let i = 0; i < s.attr.count; i++) s.attr.setXYZW(i, 1, 1, 1, 1);
      s.attr.needsUpdate = true;
    }
    for (const fl of this.flags) { fl.fade = 1; fl.mat.opacity = 1; fl.g.visible = true; }
  }
  update(dt, t, wind) {
    for (const f of this.flags) {
      f.g.rotation.x = 0.3 + Math.sin(t * 4 + f.ph) * 0.28 * (0.4 + wind);
      f.g.rotation.z = Math.sin(t * 3.1 + f.ph * 1.3) * 0.14 * (0.5 + wind);
    }
  }
}
// ---------- winter breath ----------
// On cold mornings you can see your own breath — and so can the horse's.
// A small pool of soft sprites exhaled at the muzzle, drifting up and away.
class BreathPuffs {
  constructor(scene, count = 36) {
    this.count = count;
    const cv = document.createElement('canvas');
    cv.width = 64; cv.height = 64;
    const ctx = cv.getContext('2d');
    const g = ctx.createRadialGradient(32, 32, 2, 32, 32, 30);
    g.addColorStop(0, 'rgba(255,255,255,0.9)');
    g.addColorStop(0.55, 'rgba(255,255,255,0.35)');
    g.addColorStop(1, 'rgba(255,255,255,0)');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, 64, 64);
    const tex = new THREE.CanvasTexture(cv);
    this.puffs = [];
    for (let i = 0; i < count; i++) {
      const sm = new THREE.SpriteMaterial({ map: tex, transparent: true, opacity: 0, depthWrite: false, color: 0xe8f0f6 });
      const sp = new THREE.Sprite(sm);
      sp.visible = false;
      sp.scale.setScalar(0.01);
      scene.add(sp);
      this.puffs.push({ sp, sm, alive: false, life: 0, max: 1, vx: 0, vy: 0, vz: 0 });
    }
    this.live = 0;
  }
  spawn(origin, dir, n) {
    let spawned = 0;
    for (const p of this.puffs) {
      if (p.alive || spawned >= n) continue;
      p.alive = true;
      spawned++;
      p.max = 0.9 + Math.random() * 0.5;
      p.life = p.max;
      p.sp.visible = true;
      // start just ahead of the muzzle so the puff never blooms in the camera's face
      p.sp.position.set(
        origin.x + dir.x * 0.35 + (Math.random() - 0.5) * 0.12,
        origin.y + (Math.random() - 0.5) * 0.08,
        origin.z + dir.z * 0.35 + (Math.random() - 0.5) * 0.12
      );
      const s = 0.9 + Math.random() * 0.5;   // leaves the muzzle fast, like real breath
      p.vx = dir.x * s + (Math.random() - 0.5) * 0.2;
      p.vy = 0.3 + Math.random() * 0.2;
      p.vz = dir.z * s + (Math.random() - 0.5) * 0.2;
      p.sm.opacity = 0;
      p.sp.scale.setScalar(0.1);
    }
  }
  update(dt) {
    this.live = 0;
    for (const p of this.puffs) {
      if (!p.alive) continue;
      p.life -= dt;
      if (p.life <= 0) { p.alive = false; p.sp.visible = false; p.sm.opacity = 0; continue; }
      this.live++;
      const k = 1 - p.life / p.max;              // 0 → 1 over the puff's life
      p.vy += 0.1 * dt;                           // gentle buoyancy
      p.vx *= 1 - 0.6 * dt; p.vz *= 1 - 0.6 * dt; // air resistance
      p.sp.position.x += p.vx * dt;
      p.sp.position.y += p.vy * dt;
      p.sp.position.z += p.vz * dt;
      p.sp.scale.setScalar(0.1 + k * 0.38);      // the puff expands as it cools
      p.sm.opacity = 0.32 * Math.min(1, k * 6) * Math.pow(1 - k, 1.5);
    }
  }
}

// ---------- the beaver: a lodge of crossed branches at the river bend ----------
// One resident with a day job: swims a tight circle off the bank, and warns
// off visitors with the only announcement it has — a flat tail-slap on the water.
class RiverBeaver {
  constructor(scene, ripples, bx, bz) {
    this.ripples = ripples;
    const fur = new THREE.MeshLambertMaterial({ color: 0x5a4632 });
    const darkMat = new THREE.MeshLambertMaterial({ color: 0x2e2418 });
    const mudMat = new THREE.MeshLambertMaterial({ color: 0x4a3a28 });
    const woodMat = new THREE.MeshLambertMaterial({ color: 0x6a5138 });
    // the lodge: a mud dome with branches crossed over it
    const lodge = new THREE.Group();
    const dome = new THREE.Mesh(new THREE.SphereGeometry(1.1, 10, 8), mudMat);
    dome.scale.set(1.25, 0.7, 1.25);
    lodge.add(dome);
    for (let i = 0; i < 9; i++) {
      const a = (i / 9) * Math.PI * 2 + Math.random() * 0.4;
      const br = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.07, 1.9, 5), woodMat);
      br.position.set(Math.cos(a) * 0.5, 0.55, Math.sin(a) * 0.5);
      br.rotation.z = Math.cos(a) * 0.9;
      br.rotation.x = -Math.sin(a) * 0.9;
      lodge.add(br);
    }
    lodge.position.set(bx, terrainHeight(bx, bz) + 0.15, bz);
    scene.add(lodge);
    this.lodge = lodge;
    // the beaver
    const g = new THREE.Group();
    const body = new THREE.Mesh(new THREE.SphereGeometry(0.36, 9, 7), fur);
    body.scale.set(1.5, 0.9, 1.0);
    g.add(body);
    const head = new THREE.Mesh(new THREE.SphereGeometry(0.2, 8, 6), fur);
    head.position.set(0.5, 0.14, 0);
    g.add(head);
    const snout = new THREE.Mesh(new THREE.SphereGeometry(0.09, 6, 5), fur);
    snout.position.set(0.66, 0.08, 0);
    g.add(snout);
    const teethMat = new THREE.MeshLambertMaterial({ color: 0xe8d8b0 });
    for (const s of [-1, 1]) {
      const tooth = new THREE.Mesh(new THREE.BoxGeometry(0.03, 0.07, 0.03), teethMat);
      tooth.position.set(0.72, 0.0, s * 0.035);
      g.add(tooth);
      const ear = new THREE.Mesh(new THREE.SphereGeometry(0.05, 5, 4), fur);
      ear.position.set(0.44, 0.3, s * 0.1);
      g.add(ear);
    }
    this.tailPivot = new THREE.Group();
    this.tailPivot.position.set(-0.5, 0.1, 0);
    const tail = new THREE.Mesh(new THREE.BoxGeometry(0.62, 0.05, 0.36), darkMat);
    tail.position.x = -0.31;
    this.tailPivot.add(tail);
    g.add(this.tailPivot);
    scene.add(g);
    this.group = g;
    this.cx = bx - 7;   // swim circle out in the water, off the bank
    this.cz = bz;
    this.a = Math.random() * Math.PI * 2;
    this.state = 'swim';
    this.slapT = 3 + Math.random() * 5;
    this.slapK = 0;
    this.struck = false;
    this.diveT = 0;
    this.met = false;
    g.position.set(this.cx + 3, WORLD.WATER_LEVEL - 0.08, this.cz);
  }

  update(dt, riderPos, t, onSlap) {
    const g = this.group;
    const wy = WORLD.WATER_LEVEL - 0.08;
    const dRider = Math.hypot(riderPos.x - g.position.x, riderPos.z - g.position.z);
    if (this.state !== 'dive' && dRider < 7) {
      this.state = 'dive';
      this.diveT = 2.4 + Math.random() * 1.2;
      this.tailPivot.rotation.z = 0;
    }
    if (this.state === 'swim') {
      this.a += dt * 0.55;
      const x = this.cx + Math.cos(this.a) * 3;
      const z = this.cz + Math.sin(this.a) * 3;
      g.position.set(x, wy + Math.sin(t * 2.4) * 0.03, z);
      // face along the circle's tangent (model's forward is +x)
      g.rotation.y = Math.atan2(-Math.cos(this.a), -Math.sin(this.a));
      g.rotation.z = Math.sin(t * 3.1) * 0.05;
      this.tailPivot.rotation.y = Math.sin(t * 5) * 0.18;
      this.slapT -= dt;
      if (this.slapT <= 0) { this.state = 'slap'; this.slapK = 0; this.struck = false; }
    } else if (this.state === 'slap') {
      this.slapK += dt;
      const wind = 0.45, strike = 0.15;
      if (this.slapK < wind) {
        this.tailPivot.rotation.z = 1.15 * (this.slapK / wind);   // lift the paddle
        this.tailPivot.rotation.y = 0;
      } else {
        if (!this.struck) {
          this.struck = true;
          if (this.ripples) this.ripples.spawn(g.position.x, wy - 0.04, g.position.z, 2.2, 1.0);
          if (onSlap) onSlap(g.position.x, g.position.z);
        }
        const k = Math.min(1, (this.slapK - wind) / strike);
        this.tailPivot.rotation.z = 1.15 - k * 1.3;               // slam it down
        if (k >= 1) {
          this.state = 'swim';
          this.slapT = 6 + Math.random() * 6;
          this.tailPivot.rotation.z = 0;
        }
      }
    } else { // dive
      this.diveT -= dt;
      const sink = Math.min(1, (2.4 + 1.2 - this.diveT) / 0.4);
      g.position.y = wy - sink * 0.8;
      if (this.diveT <= 0) {
        this.state = 'swim';
        this.a = Math.random() * Math.PI * 2;
        this.slapT = 3 + Math.random() * 4;
      }
    }
  }
}

// ---------- the spring pond, lit: bioluminescence in summer, aurora in winter ----------
// One point field over the pond with two moods: a soft teal glow on warm nights
// when the water is alive with light, and the aurora's own colors when it runs.
class PondShimmer {
  constructor(scene, count = 220) {
    this.count = count;
    this.cx = 220; this.cz = 180;
    this.y = terrainHeight(220, 180) + 1.0;   // a hair above the water plane, or the depth test eats it
    const pos = new Float32Array(count * 3);
    const col = new Float32Array(count * 3);
    this.seeds = [];
    for (let i = 0; i < count; i++) {
      const a = Math.random() * Math.PI * 2;
      const r = Math.sqrt(Math.random()) * 6.0;
      const x = this.cx + Math.cos(a) * r, z = this.cz + Math.sin(a) * r;
      pos[i * 3] = x; pos[i * 3 + 1] = this.y; pos[i * 3 + 2] = z;
      this.seeds.push({ ph: Math.random() * Math.PI * 2, sp: 0.6 + Math.random() * 1.4, hue: Math.random() });
    }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    geo.setAttribute('color', new THREE.BufferAttribute(col, 3));
    const cv = document.createElement('canvas');
    cv.width = cv.height = 32;
    const ctx = cv.getContext('2d');
    const grad = ctx.createRadialGradient(16, 16, 0, 16, 16, 16);
    grad.addColorStop(0, 'rgb(255,255,255)');
    grad.addColorStop(0.45, 'rgb(110,110,110)');
    grad.addColorStop(1, 'rgb(0,0,0)');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, 32, 32);
    this.mat = new THREE.PointsMaterial({
      size: 0.7, map: new THREE.CanvasTexture(cv), vertexColors: true, transparent: true,
      blending: THREE.AdditiveBlending, depthWrite: false
    });
    this.points = new THREE.Points(geo, this.mat);
    this.points.frustumCulled = false;
    this.points.visible = false;
    scene.add(this.points);
    // a soft pool of light under the sparkles, so the pond reads as lit, not dotted
    const gcv = document.createElement('canvas');
    gcv.width = gcv.height = 64;
    const gctx = gcv.getContext('2d');
    const gg = gctx.createRadialGradient(32, 32, 4, 32, 32, 32);
    gg.addColorStop(0, 'rgba(255,255,255,0.55)');
    gg.addColorStop(0.6, 'rgba(255,255,255,0.18)');
    gg.addColorStop(1, 'rgba(255,255,255,0)');
    gctx.fillStyle = gg;
    gctx.fillRect(0, 0, 64, 64);
    this.glowMat = new THREE.MeshBasicMaterial({
      map: new THREE.CanvasTexture(gcv), transparent: true, opacity: 0,
      blending: THREE.AdditiveBlending, depthWrite: false, fog: false
    });
    // kept inside the visible pool (~4 m across): a wider disc rides up the
    // rim slope and the terrain clips its edge into a hard bright rectangle
    this.glow = new THREE.Mesh(new THREE.CircleGeometry(4.6, 40).rotateX(-Math.PI / 2), this.glowMat);
    // floats a little above the bowl: the rim slope is higher than the water
    // plane, and the gradient fades to nothing at the edge so the lift reads
    // as light hovering over the pond, not a disc stuck in the mud
    this.glow.position.set(this.cx, this.y + 0.45, this.cz);
    this.glow.visible = false;
    scene.add(this.glow);
    this.geo = geo;
    this.win = 0;
    this.toasted = false;
    this.mood = 'none';
  }

  update(dt, nightFactor, auroraLevel, season) {
    // cold seasons hold the aurora on the water; warm seasons glow from within
    // (chapter III: "the water is cold and glows faintly, like a star dissolved in it")
    let target = 0;
    if (nightFactor > 0.4) {
      if (season === 'winter' || season === 'autumn') {
        this.mood = 'aurora';
        target = 0.4 + 0.6 * Math.min(1, auroraLevel * 2);   // full when the sky runs with it
      } else { this.mood = 'bio'; target = 0.85; }
    }
    this.win += (target - this.win) * Math.min(1, dt * 0.8);
    this.glow.visible = this.win > 0.02;
    this.glowMat.opacity = this.win * (this.mood === 'aurora' ? 0.22 : 0.3);
    this.glowMat.color.setHex(this.mood === 'aurora' ? 0x7fe8b0 : 0x35e0b0);
    if (this.win <= 0.02) { this.points.visible = false; return; }
    this.points.visible = true;
    const t = performance.now() * 0.001;
    const ca = this.geo.attributes.color.array;
    for (let i = 0; i < this.count; i++) {
      const s = this.seeds[i];
      const tw = 0.45 + 0.55 * Math.sin(t * s.sp + s.ph);
      const c = tw * tw * this.win;
      if (this.mood === 'aurora') {
        // green to violet across the pond, the sky's own pair
        ca[i * 3] = c * (0.35 + s.hue * 0.35);
        ca[i * 3 + 1] = c * 0.95;
        ca[i * 3 + 2] = c * (0.55 + s.hue * 0.45);
      } else {
        // teal bioluminescence, a breath warmer at the heart of the pond
        ca[i * 3] = c * 0.35;
        ca[i * 3 + 1] = c * 1.0;
        ca[i * 3 + 2] = c * 0.85;
      }
    }
    this.geo.attributes.color.needsUpdate = true;
  }
}

// ---------- Cloud sea: an inversion layer the valley floats above ----------
// A deck of soft flattened billboards at mid height; brightest at dawn and
// dusk, thin blue-grey at night, a low haze by day. Reads as weather only
// when the terrain rises above it, which is the point: the peaks become
// islands in a white sea.
class CloudSea {
  constructor(scene, count = 64) {
    const cv = document.createElement('canvas');
    cv.width = cv.height = 128;
    const g = cv.getContext('2d');
    const rad = g.createRadialGradient(64, 64, 4, 64, 64, 62);
    rad.addColorStop(0, 'rgba(255,255,255,0.85)');
    rad.addColorStop(0.55, 'rgba(255,255,255,0.38)');
    rad.addColorStop(1, 'rgba(255,255,255,0)');
    g.fillStyle = rad;
    g.fillRect(0, 0, 128, 128);
    const tex = new THREE.CanvasTexture(cv);
    this.mat = new THREE.SpriteMaterial({ map: tex, transparent: true, opacity: 0, depthWrite: false, color: 0xffffff });
    this.sprites = [];
    for (let i = 0; i < count; i++) {
      const s = new THREE.Sprite(this.mat);
      const a = Math.random() * Math.PI * 2;
      const r = 40 + Math.random() * 400;
      s.position.set(Math.cos(a) * r, 14 + (Math.random() - 0.5) * 5, Math.sin(a) * r);
      const w = 70 + Math.random() * 90;
      s.scale.set(w, w * (0.22 + Math.random() * 0.12), 1);
      s.material.rotation = 0;
      scene.add(s);
      this.sprites.push(s);
    }
    this.op = 0;
    this._white = new THREE.Color(0xffffff);
    this._pink = new THREE.Color(0xf6d7bc);
    this._amber = new THREE.Color(0xe8b088);
    this._night = new THREE.Color(0x39445c);
    this._aurora = new THREE.Color(0x59d8a8);
    this._c = new THREE.Color();
  }
  update(dt, time, wind, aurora) {
    // dawn and dusk windows around t=0.25 and t=0.75
    const d = Math.max(0, 1 - Math.abs(time - 0.25) / 0.13);
    const k = Math.max(0, 1 - Math.abs(time - 0.75) / 0.13);
    const night = (time < 0.14 || time > 0.86) && d < 0.1 && k < 0.1;
    this.op = Math.min(0.95, 0.16 + 0.74 * Math.max(d, k * 0.85) + (night ? 0.14 : 0));
    this.mat.opacity = this.op;
    this._c.copy(this._white).lerp(this._pink, d).lerp(this._amber, k * 0.7);
    if (night) this._c.lerp(this._night, 0.75);
    // an aurora overhead tints the cloud sea the same green the sky wears
    if (aurora && night) this._c.lerp(this._aurora, Math.min(1, (aurora - 0.3) * 1.4) * 0.55);
    this.mat.color.copy(this._c);
    const drift = (0.4 + wind) * 2.2 * dt;
    for (const s of this.sprites) {
      s.position.x += drift;
      if (s.position.x > 460) s.position.x = -460;
    }
  }
}

// ---------- The Spring Chorus: the Blue Spring's night shift ----------
// Five frogs own the spring after dark: they breathe on the shore ring,
// inflate their throats when they croak, and sometimes plop into the pool
// for a ripple. When the rider stops quiet nearby the whole chorus swells
// and answers; listen to that for 25 s and the spring signs your journal.
class FrogChorus {
  constructor(scene, pond, ripplePool, audio, onListen) {
    this.pond = pond;
    this.ripple = ripplePool || null;
    this.audio = audio || null;
    this.onListen = onListen || null;
    this.swell = 0;
    this.listenT = 0;
    this.chorusT = 1.5;
    this.listened = false;
    this.active = false;
    this.group = new THREE.Group();
    this.group.visible = false;
    scene.add(this.group);
    this.eyeMat = new THREE.MeshBasicMaterial({ color: 0xd9f2a6, transparent: true, opacity: 0 });
    const bodyGeo = new THREE.SphereGeometry(0.075, 10, 8);
    const eyeGeo = new THREE.SphereGeometry(0.02, 6, 6);
    const mats = [0x4a6b3a, 0x5d7a45, 0x3f5c33].map(c => new THREE.MeshStandardMaterial({ color: c, roughness: 0.9 }));
    this.frogs = [];
    for (let i = 0; i < 5; i++) {
      const g = new THREE.Group();
      const body = new THREE.Mesh(bodyGeo, mats[i % 3]);
      body.scale.set(1, 0.82, 1.25);
      g.add(body);
      const e1 = new THREE.Mesh(eyeGeo, this.eyeMat); e1.position.set(-0.034, 0.056, 0.06);
      const e2 = new THREE.Mesh(eyeGeo, this.eyeMat); e2.position.set(0.034, 0.056, 0.06);
      g.add(e1); g.add(e2);
      const f = { g, body, ph: Math.random() * 6.28, state: 'sit', t: Math.random() * 4, next: 1.5 + Math.random() * 5, jumpT: 0, jumpDur: 0.6, croakT: 9, from: null, to: null };
      this.settle(f);
      this.group.add(g);
      this.frogs.push(f);
    }
  }

  groundY(x, z) { return terrainHeight(x, z) + 0.04; }

  shorePoint() {
    const a = Math.random() * Math.PI * 2, r = 2.3 + Math.random() * 1.3;
    return { x: this.pond.x + Math.cos(a) * r, z: this.pond.z + Math.sin(a) * r };
  }

  settle(f) {
    const s = this.shorePoint();
    f.state = 'sit'; f.t = 0; f.next = 1.5 + Math.random() * 5;
    f.g.position.set(s.x, this.groundY(s.x, s.z), s.z);
    f.g.rotation.y = Math.atan2(this.pond.x - s.x, this.pond.z - s.z) + (Math.random() - 0.5) * 0.9;
    f.body.scale.set(1, 0.82, 1.25);
  }

  beginJump(f) {
    const splash = Math.random() < 0.22;
    let to;
    if (splash) {
      const a = Math.random() * Math.PI * 2, r = 0.7 + Math.random() * 1.1;
      to = { x: this.pond.x + Math.cos(a) * r, z: this.pond.z + Math.sin(a) * r, y: this.pond.y - 0.02 };
    } else {
      const s = this.shorePoint();
      to = { x: s.x, z: s.z, y: this.groundY(s.x, s.z) };
    }
    f.from = { x: f.g.position.x, y: f.g.position.y, z: f.g.position.z };
    f.to = to;
    f.jumpT = 0;
    f.jumpDur = 0.55 + Math.random() * 0.25;
    f.state = 'air';
  }

  croak(f, dist, mul) {
    f.croakT = 0;
    const vol = (1 - dist / 45) * (0.7 + this.swell * 0.5) * (mul || 1);
    if (vol <= 0.06 || !this.audio || !this.audio.enabled) return;
    this.audio.croak(Math.min(1.1, vol));
  }

  update(dt, nightFactor, season, riderPos, riderSpeed, weatherType) {
    const active = nightFactor > 0.25 && season !== 'winter';
    if (active !== this.active) {
      this.active = active;
      this.group.visible = active;
      if (!active) this.frogs.forEach(f => this.settle(f));
    }
    if (!active) return;
    this.eyeMat.opacity = Math.min(0.9, (nightFactor - 0.25) * 1.8);
    const d = Math.hypot(riderPos.x - this.pond.x, riderPos.z - this.pond.z);
    const near = d < 15 && riderSpeed < 2.5;
    this.swell += ((near ? 1 : 0) - this.swell) * Math.min(1, dt * (near ? 0.7 : 0.4));
    if (near && nightFactor > 0.5 && !this.listened) {
      this.listenT += dt;
      if (this.listenT > 25) { this.listened = true; if (this.onListen) this.onListen(); }
    } else if (!near) {
      this.listenT = Math.max(0, this.listenT - dt * 0.5);
    }
    const raining = weatherType === 'rain';
    for (const f of this.frogs) {
      f.croakT += dt;
      if (f.state === 'sit') {
        f.t += dt;
        f.body.scale.y = 0.82 * (1 + 0.05 * Math.sin(f.t * 2.2 + f.ph));
        if (f.croakT < 0.18) f.body.scale.y = 0.82 * (1 + 0.16 * Math.sin((f.croakT / 0.18) * Math.PI));
        f.next -= dt;
        if (f.next <= 0) {
          f.next = (3.5 + Math.random() * 6) / (1 + this.swell * 2.5);
          if (!raining) this.croak(f, d, 1);
        }
        if (Math.random() < dt * 0.05 * (1 + this.swell)) this.beginJump(f);
      } else if (f.state === 'air') {
        f.jumpT += dt / f.jumpDur;
        const t = Math.min(1, f.jumpT);
        f.g.position.x = f.from.x + (f.to.x - f.from.x) * t;
        f.g.position.z = f.from.z + (f.to.z - f.from.z) * t;
        f.g.position.y = f.from.y + (f.to.y - f.from.y) * t + 1.5 * t * (1 - t);
        f.body.scale.set(0.9, 0.9, 1.45);
        if (f.jumpT >= 1) {
          const splash = Math.hypot(f.to.x - this.pond.x, f.to.z - this.pond.z) < 2.0;
          if (splash) {
            if (this.ripple) this.ripple.spawn(f.to.x, this.pond.y + 0.03, f.to.z, 1.1, 0.45);
            f.state = 'paddle'; f.t = 0;
          } else {
            f.state = 'sit'; f.t = 0;
            f.g.position.y = f.to.y;
            f.body.scale.set(1, 0.82, 1.25);
          }
        }
      } else {
        f.t += dt;
        f.g.position.y = this.pond.y - 0.03 + 0.012 * Math.sin(f.t * 6);
        if (f.t > 1.2) {
          const s = this.shorePoint();
          f.from = { x: f.g.position.x, y: this.pond.y - 0.02, z: f.g.position.z };
          f.to = { x: s.x, z: s.z, y: this.groundY(s.x, s.z) };
          f.jumpT = 0; f.jumpDur = 0.6; f.state = 'air';
        }
      }
    }
    this.chorusT -= dt;
    if (this.chorusT <= 0) {
      this.chorusT = 0.9 + Math.random() * 1.6;
      if (this.swell > 0.5 && !raining) this.croak(this.frogs[(Math.random() * this.frogs.length) | 0], d, 0.8);
    }
  }
}

// ---------- Dusk wagon — the valley's last traffic ----------
// A farm wagon rides the old south road (ROAD_PATHS[0]) in the dusk window:
// lantern on the tail stake, wheels turning, horse swinging its legs, and a
// driver who tips his hat once if the rider greets him. One pass per dusk.
class Wagon {
  constructor(scene, path, win) {
    this.path = densifyPath(path);
    this.win = win || [0.66, 0.88];   // the dusk road by default; the market cart rides first light
    this.t = 0;
    this.tip = 0;
    this.nodded = false;

    const g = new THREE.Group();
    const wood = new THREE.MeshLambertMaterial({ color: 0x6a5138 });
    const dark = new THREE.MeshLambertMaterial({ color: 0x4a3826 });
    const iron = new THREE.MeshLambertMaterial({ color: 0x2a2a2e });

    const bed = new THREE.Mesh(new THREE.BoxGeometry(1.9, 0.22, 3.4), wood);
    bed.position.y = 0.95;
    g.add(bed);
    for (const side of [-1, 1]) {
      const rail = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.34, 3.4), dark);
      rail.position.set(side * 0.95, 1.35, 0);
      g.add(rail);
      for (const z of [-1.6, 0, 1.6]) {
        const st = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.5, 0.12), dark);
        st.position.set(side * 0.95, 1.3, z);
        g.add(st);
      }
    }
    // load: sacks and a crate, strapped under the open sky
    const sack = new THREE.Mesh(new THREE.SphereGeometry(0.5, 7, 5), new THREE.MeshLambertMaterial({ color: 0x8a7a5a }));
    sack.scale.set(1.2, 0.7, 1.4);
    sack.position.set(0, 1.25, -0.7);
    g.add(sack);
    const crate = new THREE.Mesh(new THREE.BoxGeometry(0.8, 0.7, 0.8), dark);
    crate.position.set(-0.3, 1.4, 0.6);
    crate.rotation.y = 0.4;
    g.add(crate);

    // wheels: axle baked along x so rotation.x rolls them
    this.wheels = [];
    const wgBig = new THREE.CylinderGeometry(0.62, 0.62, 0.14, 10);
    wgBig.rotateZ(Math.PI / 2);
    const wgSmall = new THREE.CylinderGeometry(0.5, 0.5, 0.14, 10);
    wgSmall.rotateZ(Math.PI / 2);
    for (const side of [-1, 1]) {
      const w1 = new THREE.Mesh(wgBig, iron);
      w1.position.set(side * 1.02, 0.62, -1.1);
      g.add(w1);
      this.wheels.push(w1);
      const w2 = new THREE.Mesh(wgSmall, iron);
      w2.position.set(side * 1.02, 0.5, 1.2);
      g.add(w2);
      this.wheels.push(w2);
    }

    // lantern on the tail stake: a real light so the dusk road reads
    const post = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.05, 0.9, 5), dark);
    post.position.set(0.95, 1.9, -1.6);
    g.add(post);
    const lamp = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.3, 0.22), new THREE.MeshBasicMaterial({ color: 0xffc478 }));
    lamp.position.set(0.95, 2.3, -1.6);
    g.add(lamp);
    this.light = new THREE.PointLight(0xffb066, 0, 20);
    this.light.position.set(0.95, 2.3, -1.6);
    g.add(this.light);

    // driver on the front bench: seated silhouette with a hat that tips once
    const drv = new THREE.Group();
    const torso = new THREE.Mesh(new THREE.BoxGeometry(0.5, 0.7, 0.35), new THREE.MeshLambertMaterial({ color: 0x3a4a5a }));
    torso.position.y = 0.35;
    drv.add(torso);
    const head = new THREE.Mesh(new THREE.SphereGeometry(0.2, 8, 6), new THREE.MeshLambertMaterial({ color: 0xc8a080 }));
    head.position.y = 0.85;
    drv.add(head);
    this.hat = new THREE.Mesh(new THREE.CylinderGeometry(0.26, 0.26, 0.1, 8), new THREE.MeshLambertMaterial({ color: 0x2a241c }));
    this.hat.position.y = 1.0;
    drv.add(this.hat);
    drv.position.set(0, 1.05, 1.35);
    g.add(drv);
    this.driver = drv;

    // the horse: body, neck, head, four legs hinged at the hip, a tail
    const hor = new THREE.Group();
    const coat = new THREE.MeshLambertMaterial({ color: 0x5a4632 });
    const body = new THREE.Mesh(new THREE.BoxGeometry(0.8, 0.8, 1.7), coat);
    body.position.y = 1.15;
    hor.add(body);
    const neck = new THREE.Mesh(new THREE.BoxGeometry(0.3, 0.7, 0.35), coat);
    neck.position.set(0, 1.65, 0.95);
    neck.rotation.x = 0.5;
    hor.add(neck);
    const head2 = new THREE.Mesh(new THREE.BoxGeometry(0.26, 0.3, 0.6), coat);
    head2.position.set(0, 1.95, 1.25);
    hor.add(head2);
    this.legs = [];
    for (const [lx, lz] of [[-0.28, 0.6], [0.28, 0.6], [-0.28, -0.6], [0.28, -0.6]]) {
      const leg = new THREE.Mesh(new THREE.CylinderGeometry(0.09, 0.07, 1.0, 5), coat);
      leg.geometry = leg.geometry.clone();
      leg.geometry.translate(0, -0.5, 0);   // pivot at the hip, swing from there
      leg.position.set(lx, 1.0, lz);
      hor.add(leg);
      this.legs.push(leg);
    }
    const tail = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.5, 0.1), new THREE.MeshLambertMaterial({ color: 0x2a241c }));
    tail.position.set(0, 1.3, -0.9);
    tail.rotation.x = 0.3;
    hor.add(tail);
    hor.position.set(0, 0, 3.6);
    g.add(hor);
    this.horse = hor;
    for (const side of [-1, 1]) {
      const sh = new THREE.Mesh(new THREE.BoxGeometry(0.07, 0.07, 2.2), dark);
      sh.position.set(side * 0.4, 0.85, 2.4);
      g.add(sh);
    }

    this.group = g;
    scene.add(g);
    g.visible = false;
  }

  // day time 0..1: the wagon exists only in the dusk window and makes one pass
  update(dt, dayTime) {
    const on = dayTime > this.win[0] && dayTime < this.win[1];
    this.group.visible = on;
    this.light.intensity = on ? 0.9 : 0;
    if (!on) { this.t = 0; this.nodded = false; return; }
    this.t = Math.min(1, this.t + dt / 140);

    const pts = this.path, n = pts.length - 1;
    const i = Math.min(n - 1, Math.floor(this.t * n));
    const f = this.t * n - i;
    const x0 = pts[i][0], z0 = pts[i][1], x1 = pts[i + 1][0], z1 = pts[i + 1][1];
    const wx = x0 + (x1 - x0) * f, wz = z0 + (z1 - z0) * f;
    this.group.position.set(wx, terrainHeight(wx, wz), wz);
    this.group.rotation.y = Math.atan2(x1 - x0, z1 - z0);

    for (const w of this.wheels) w.rotation.x -= 2.2 * dt / 0.6;
    const ph = this.t * 220;
    for (let k = 0; k < this.legs.length; k++) {
      this.legs[k].rotation.x = Math.sin(ph + (k % 2 ? Math.PI : 0) + (k > 1 ? 0.6 : 0)) * 0.45;
    }

    if (this.tip > 0) {
      this.tip = Math.max(0, this.tip - dt);
      const k = Math.sin(Math.min(1, this.tip) * Math.PI);
      this.hat.position.set(0.25 * k, 1.0 - 0.25 * k, 0.1 * k);
      this.hat.rotation.z = -0.5 * k;
    }
  }

  greet() {
    this.tip = 1.2;
    this.nodded = true;
  }
}

// ---------- Watch eyes at the wolfwood edge ----------
// Two small lamps in the dark, steady a moment too long. They appear only
// after dark, only at a distance (twelve to fifty metres), blink on their own
// clocks, and shy away the moment the rider comes close — the valley is not
// empty, it is watching. One sighting is enough to mark a rider.
class WatchEyes {
  constructor(scene, spots) {
    this.spots = spots.map(([x, z]) => {
      const mat = new THREE.SpriteMaterial({
        color: 0xd8c060, transparent: true, opacity: 0,
        depthWrite: false, blending: THREE.AdditiveBlending,
        alphaMap: makeShadowTexture()   // a soft round glow, not an additive square
      });
      const a = new THREE.Sprite(mat);
      a.position.set(-0.22, 0, 0);
      a.scale.set(0.34, 0.34, 1);
      const b = new THREE.Sprite(mat.clone());
      b.position.set(0.22, 0.03, 0);
      b.scale.set(0.34, 0.34, 1);
      const g = new THREE.Group();
      g.add(a);
      g.add(b);
      g.position.set(x, terrainHeight(x, z) + 1.1 + Math.random() * 0.6, z);
      scene.add(g);
      return { x, z, g, mats: [mat, b.material], on: false, wasOn: false, op: 0,
               blinkT: 2 + Math.random() * 5, blink: 0, gone: false };
    });
  }

  update(dt, nightFactor, riderPos) {
    for (const e of this.spots) {
      const d = Math.hypot(riderPos.x - e.x, riderPos.z - e.z);
      // shy: once the rider is inside twelve metres the eyes are gone, and they
      // only return once the rider is well away again
      if (d < 12) e.gone = true;
      else if (d > 30) e.gone = false;
      const want = (nightFactor > 0.5 && d > 12 && d < 50 && !e.gone) ? 1 : 0;
      e.op += (want * 0.85 - e.op) * Math.min(1, dt * 3);
      e.blinkT -= dt;
      if (e.blinkT <= 0) { e.blink = 0.12; e.blinkT = 2.5 + Math.random() * 5; }
      if (e.blink > 0) e.blink -= dt;
      const sy = e.blink > 0 ? 0.06 : 0.34;
      for (const m of e.mats) m.opacity = e.op;
      e.g.children[0].scale.y = sy;
      e.g.children[1].scale.y = sy;
      // turn the pair to face the rider from any approach angle
      e.g.rotation.y = Math.atan2(riderPos.x - e.x, riderPos.z - e.z);
      e.on = e.op > 0.2;
      e.dist = d;
    }
  }
}

// ---------- Nacreous: mother-of-pearl clouds in the winter twilight ----------
// High stratospheric ice combs the last light into pastel ribbons — thin, bright,
// and gone with the light. Three bands on the north arc above the peak ring,
// yawed to face the rider, their colour drifting slowly along the band.
function makeNacreousTexture() {
  const c = document.createElement('canvas');
  c.width = 256; c.height = 64;
  const g = c.getContext('2d');
  const grad = g.createLinearGradient(0, 0, 256, 0);
  grad.addColorStop(0.00, 'rgba(255,190,205,0)');
  grad.addColorStop(0.12, 'rgba(255,190,205,0.55)');
  grad.addColorStop(0.30, 'rgba(190,235,205,0.50)');
  grad.addColorStop(0.50, 'rgba(185,215,250,0.55)');
  grad.addColorStop(0.70, 'rgba(230,200,240,0.50)');
  grad.addColorStop(0.88, 'rgba(255,205,180,0.55)');
  grad.addColorStop(1.00, 'rgba(255,190,205,0)');
  g.fillStyle = grad;
  g.fillRect(0, 0, 256, 64);
  // soften the top and bottom edges so the ribbons have no hard line
  const vg = g.createLinearGradient(0, 0, 0, 64);
  vg.addColorStop(0, 'rgba(0,0,0,1)');
  vg.addColorStop(0.25, 'rgba(0,0,0,0)');
  vg.addColorStop(0.75, 'rgba(0,0,0,0)');
  vg.addColorStop(1, 'rgba(0,0,0,1)');
  g.globalCompositeOperation = 'destination-out';
  g.fillStyle = vg;
  g.fillRect(0, 0, 256, 64);
  g.globalCompositeOperation = 'source-over';
  const t = new THREE.CanvasTexture(c);
  t.wrapS = THREE.RepeatWrapping;
  return t;
}

class Nacreous {
  constructor(scene) {
    this.op = 0;
    this.tex = makeNacreousTexture();
    this.group = new THREE.Group();
    this.bands = [];
    // low enough to sit just above the peak line in the follow camera's view,
    // high enough to read as stratospheric ice against the twilight sky
    const spots = [[-150, 150, -520], [0, 172, -560], [150, 196, -515]];
    for (let i = 0; i < spots.length; i++) {
      const m = new THREE.Mesh(
        new THREE.PlaneGeometry(300 - i * 40, 20 - i * 3),
        new THREE.MeshBasicMaterial({
          map: this.tex, transparent: true, opacity: 0, fog: false,
          depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending,
        }));
      m.position.set(spots[i][0], spots[i][1], spots[i][2]);
      this.group.add(m);
      this.bands.push(m);
    }
    scene.add(this.group);
  }
  update(dt, riderPos, dayTime, winter, clear) {
    const on = winter && clear &&
      ((dayTime > 0.20 && dayTime < 0.30) || (dayTime > 0.74 && dayTime < 0.80));
    this.op += ((on ? 1 : 0) - this.op) * Math.min(1, dt * (on ? 0.4 : 0.5));
    this.group.visible = this.op > 0.02;
    if (!this.group.visible) return;
    this.tex.offset.x += dt * 0.006;
    for (let i = 0; i < this.bands.length; i++) {
      const b = this.bands[i];
      b.material.opacity = this.op * (0.62 - i * 0.09);
      b.rotation.y = Math.atan2(riderPos.x - b.position.x, riderPos.z - b.position.z);
    }
  }
}

// ---------- Crepuscular rays: golden shafts through a cloud gap ----------
// Golden-hour windows on a clear sky, on a slow gap cycle: shafts converge on
// the sun over the middle-distance valley, then the "cloud" passes and they
// close. Each quad is a cylindrical billboard aligned to the sun vector: long
// axis toward the sun, face turned to the camera, so the fan reads as one
// bundle from wherever the rider stands. Both texture ends fade to nothing,
// so the shafts never show a hard cut where they meet terrain or sky.
function makeShaftTexture() {
  const c = document.createElement('canvas');
  c.width = 64; c.height = 256;
  const g = c.getContext('2d');
  const edge = g.createLinearGradient(0, 0, 64, 0);
  edge.addColorStop(0, 'rgba(255,255,255,0)');
  edge.addColorStop(0.5, 'rgba(255,255,255,1)');
  edge.addColorStop(1, 'rgba(255,255,255,0)');
  g.fillStyle = edge;
  g.fillRect(0, 0, 64, 256);
  g.globalCompositeOperation = 'destination-in';
  const vert = g.createLinearGradient(0, 0, 0, 256);
  vert.addColorStop(0, 'rgba(0,0,0,0)');
  vert.addColorStop(0.3, 'rgba(0,0,0,0.8)');
  vert.addColorStop(0.62, 'rgba(0,0,0,0.62)');
  vert.addColorStop(1, 'rgba(0,0,0,0)');
  g.fillStyle = vert;
  g.fillRect(0, 0, 64, 256);
  return new THREE.CanvasTexture(c);
}

class Crepuscular {
  constructor(scene) {
    this.op = 0; this.on = false; this.wait = 150; this.hold = 0;
    this.tex = makeShaftTexture();
    this.group = new THREE.Group();
    this.group.visible = false;
    scene.add(this.group);
    this.rays = [];
    for (let i = 0; i < 6; i++) {
      const w = 10 + (i % 3) * 7;
      const m = new THREE.Mesh(
        new THREE.PlaneGeometry(w, 210),
        new THREE.MeshBasicMaterial({
          map: this.tex, color: 0xffc478, transparent: true, opacity: 0,
          fog: false, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide
        })
      );
      this.group.add(m);
      this.rays.push(m);
    }
    this._dir = new THREE.Vector3();
    this._sun = new THREE.Vector3();
    this._side = new THREE.Vector3();
    this._vp = new THREE.Vector3();
    this._z = new THREE.Vector3();
    this._x = new THREE.Vector3();
    this._m = new THREE.Matrix4();
  }
  update(dt, riderPos, camPos, sunPos, gateOK) {
    // gap cycle: open ~45 s, then the cloud passes for a few minutes
    if (this.on) {
      this.hold += dt;
      if (this.hold > 45 || !gateOK) { this.on = false; this.hold = 0; this.wait = 260 + Math.random() * 240; }
    } else {
      this.wait -= dt;
      if (this.wait <= 0 && gateOK) { this.on = true; this.hold = 0; }
    }
    this.op += ((this.on ? 1 : 0) - this.op) * Math.min(1, dt * 0.35);
    this.group.visible = this.op > 0.02;
    if (!this.group.visible) return;
    // fan centre: middle distance toward the sun's azimuth, standing on terrain
    this._dir.set(sunPos.x - riderPos.x, 0, sunPos.z - riderPos.z);
    if (this._dir.lengthSq() < 1) this._dir.set(0, 0, 1);
    this._dir.normalize();
    const cx = riderPos.x + this._dir.x * 190, cz = riderPos.z + this._dir.z * 190;
    // anchor the fan to the RIDER's ground: the terrain 190 m ahead climbs the
    // ridge, and basing the centre there lifted the whole fan over the top of frame
    const cy = terrainHeight(riderPos.x, riderPos.z) + 55;
    // long axis toward the sun; face turned to the camera around that axis
    this._sun.set(sunPos.x - cx, sunPos.y - cy, sunPos.z - cz).normalize();
    this._vp.set(camPos.x - cx, 0, camPos.z - cz);
    this._side.crossVectors(this._sun, this._vp);
    if (this._side.lengthSq() < 0.01) this._side.set(1, 0, 0);
    this._side.normalize();
    const t = performance.now() * 0.001;
    for (let i = 0; i < this.rays.length; i++) {
      const m = this.rays[i];
      const off = (i - 2.5) * 26;
      const rx = cx + this._side.x * off + this._sun.x * (i % 2 ? 10 : -6);
      const ry = cy + this._sun.y * (i % 2 ? 10 : -6);
      const rz = cz + this._side.z * off + this._sun.z * (i % 2 ? 10 : -6);
      m.position.set(rx, ry, rz);
      this._vp.set(camPos.x - rx, camPos.y - ry, camPos.z - rz);
      this._vp.addScaledVector(this._sun, -this._vp.dot(this._sun));
      if (this._vp.lengthSq() < 0.01) this._vp.set(0, 0, 1);
      this._vp.normalize();
      this._x.crossVectors(this._sun, this._vp).normalize();
      this._m.makeBasis(this._x, this._sun, this._vp);
      m.quaternion.setFromRotationMatrix(this._m);
      m.material.opacity = this.op * (0.6 - i * 0.04) * (0.85 + 0.15 * Math.sin(t * 0.7 + i * 1.7));
    }
  }
}

// ---------- Fair-weather cumulus: cotton towers on a still summer afternoon ----------
// The sky had wisps and storm shelves but no plain summer cloud. Five masses of
// faceted Lambert puffs on a ring over the ridge, each on its own life cycle —
// build over the first third, hold, dissolve over the last quarter — drifting
// slow with the wind. fog:false like the peak ring, or distance haze would eat
// them at 600-900 m.
class Cumulus {
  constructor(scene, count) {
    this.master = 0;
    this.group = new THREE.Group();
    scene.add(this.group);
    this.puffG = new THREE.SphereGeometry(1, 9, 7);
    this.masses = [];
    for (let i = 0; i < count; i++) {
      // emissive floor: lit from below only by ambient, the puffs went near-black
      // and read as smudges; a dim slate emissive keeps the base cotton-grey
      const mat = new THREE.MeshLambertMaterial({
        color: 0xffffff, emissive: 0x8e99a6, transparent: true, opacity: 0,
        flatShading: true, depthWrite: false, fog: false
      });
      const g = new THREE.Group();
      const n = 5 + (i % 3);
      const R = 26 + (i % 4) * 9;
      for (let p = 0; p < n; p++) {
        const m = new THREE.Mesh(this.puffG, mat);
        const a = (p / n) * Math.PI * 2 + i;
        // a vertical cauliflower, not a horizontal ring: narrow footprint,
        // tall spread — the first pass laid puffs in a flat disc and the
        // masses read as grey smears from the follow camera
        const rr = R * (0.15 + Math.random() * 0.35);
        m.position.set(Math.cos(a) * rr, (Math.random() - 0.25) * R * 0.5, Math.sin(a) * rr);
        const s = R * (0.38 + Math.random() * 0.26);
        m.scale.set(s, s * (0.55 + Math.random() * 0.25), s * 0.9);
        g.add(m);
      }
      // the anchor puff under the base is what makes it read as towering, not fluffy
      const anchor = new THREE.Mesh(this.puffG, mat);
      anchor.position.set(0, -R * 0.4, 0);
      anchor.scale.set(R * 0.42, R * 0.5, R * 0.4);
      g.add(anchor);
      const a = (i / count) * Math.PI * 2 + 0.7;
      // sit just above the mid ridge (~13 deg elevation): tower over the ridge
      // line, not over the top of frame — the first pass parked them at 205-273
      // and the follow camera cropped them at the screen edge
      // out among the far ring's summits, not sitting on this valley's peaks
      const r = 900 + (i % 3) * 140;
      g.position.set(Math.cos(a) * r, 150 + (i % 3) * 26, Math.sin(a) * r);
      this.group.add(g);
      this.masses.push({ g, mat, off: i * 0.37, cycle: 210 + i * 40, drift: 1.6 + (i % 3) * 0.5 });
    }
  }
  update(dt, clock, gateOK) {
    this.master += ((gateOK ? 1 : 0) - this.master) * Math.min(1, dt * 0.25);
    this.group.visible = this.master > 0.02;
    if (!this.group.visible) return;
    for (const b of this.masses) {
      const p = ((clock / b.cycle) + b.off) % 1;
      const life = Math.min(1, p / 0.3) * Math.min(1, (1 - p) / 0.25);
      b.mat.opacity = this.master * 0.85 * life;
      b.g.scale.setScalar(0.85 + 0.3 * Math.min(1, p / 0.5));
      b.g.position.x += b.drift * dt;
      if (b.g.position.x > 1400) b.g.position.x = -1400;
    }
  }
}

// ---------- Satellite pass: one steady light crossing the night ----------
// Not a shooting star: a satellite carries no fire streak and does not twinkle —
// it crawls the dome over ~80 s and is gone. A bright head with six fading
// echoes behind it, anchored to the camera at sky radius so distance never
// changes, on a slow cycle (one pass every few clear nights' minutes).
function makeSatGlow() {
  const c = document.createElement('canvas');
  c.width = 32; c.height = 32;
  const g = c.getContext('2d');
  const r = g.createRadialGradient(16, 16, 0, 16, 16, 16);
  r.addColorStop(0, 'rgba(255,246,224,1)');
  r.addColorStop(0.35, 'rgba(255,240,210,0.55)');
  r.addColorStop(1, 'rgba(255,240,210,0)');
  g.fillStyle = r;
  g.fillRect(0, 0, 32, 32);
  return new THREE.CanvasTexture(c);
}

class Satellite {
  constructor(scene) {
    this.op = 0; this.active = false; this.wait = 260; this.t = 0; this.dur = 82;
    this.a0 = Math.random() * Math.PI * 2;
    this.tex = makeSatGlow();
    this.head = new THREE.Sprite(new THREE.SpriteMaterial({ map: this.tex, transparent: true, opacity: 0, depthWrite: false, fog: false }));
    this.head.scale.setScalar(18);
    this.head.visible = false;
    scene.add(this.head);
    this.echoes = [];
    for (let i = 0; i < 6; i++) {
      const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: this.tex, transparent: true, opacity: 0, depthWrite: false, fog: false }));
      s.scale.setScalar(10 - i * 1.2);
      s.visible = false;
      scene.add(s);
      this.echoes.push(s);
    }
    this._d = new THREE.Vector3();
  }
  _dirAt(p, out) {
    const az = this.a0 + p * 1.6;
    // peak ~15 deg, not overhead: the follow camera pitches slightly down and
    // its top edge sits near +20 deg — a first pass at 50 deg and a second at
    // 29 deg both spent the middle of the crossing off the top of frame.
    // A low crawl just above the ridge stays catchable at every heading.
    const el = 0.05 + Math.sin(Math.PI * Math.min(1, Math.max(0, p))) * 0.26;
    return out.set(Math.cos(el) * Math.sin(az), Math.sin(el), Math.cos(el) * Math.cos(az));
  }
  update(dt, camPos, nightOK) {
    if (this.active) {
      this.t += dt;
      const p = this.t / this.dur;
      if (p >= 1) { this.active = false; this.op = 0; this.wait = 300 + Math.random() * 300; }
      else this.op = Math.min(1, Math.sin(Math.PI * p) * 2.4);
    } else {
      this.wait -= dt;
      if (this.wait <= 0 && nightOK) { this.active = true; this.t = 0; this.a0 = Math.random() * Math.PI * 2; }
    }
    const vis = this.op > 0.02;
    this.head.material.opacity = this.op * 0.95;
    for (let i = 0; i < this.echoes.length; i++) this.echoes[i].material.opacity = this.op * (0.42 - i * 0.06);
    this.head.visible = vis;
    for (const s of this.echoes) s.visible = vis;
    if (!vis) return;
    const p = this.t / this.dur;
    this._dirAt(p, this._d);
    this.head.position.copy(camPos).addScaledVector(this._d, 1500);
    for (let i = 0; i < this.echoes.length; i++) {
      this._dirAt(Math.max(0, p - (i + 1) * 0.014), this._d);
      this.echoes[i].position.copy(camPos).addScaledVector(this._d, 1500);
    }
  }
}

// ---------- Koi of the Blue Spring ----------
// Six koi circle the pond just under the skin of the water: faint orange and
// white ghosts by day through the 0.85 water, and at night each trails a soft
// teal wake that answers the spring's own bioluminescence. Every few seconds
// one rolls at the surface and a ring widens out from it.
class KoiPool {
  constructor(scene) {
    this.cx = 220; this.cz = 180;
    this.y = terrainHeight(220, 180) + 0.6 - 0.02;   // cruising at the surface, backs breaking the waterline
    this.list = [];
    const bodyGeo = new THREE.SphereGeometry(0.5, 8, 6);
    bodyGeo.scale(0.62, 0.22, 0.2);
    const tailGeo = new THREE.ConeGeometry(0.16, 0.34, 4);
    tailGeo.rotateZ(Math.PI / 2);
    const wakeGeo = new THREE.PlaneGeometry(1.7, 0.22);
    wakeGeo.rotateX(-Math.PI / 2);
    const colors = [0xe87830, 0xf0ece0, 0xe8b040, 0xe87830, 0xf0ece0, 0xd85838];
    for (let i = 0; i < 6; i++) {
      const g = new THREE.Group();
      const body = new THREE.Mesh(bodyGeo, new THREE.MeshLambertMaterial({ color: colors[i] }));
      const tail = new THREE.Mesh(tailGeo, new THREE.MeshLambertMaterial({ color: colors[i] }));
      tail.position.x = -0.42;
      const wake = new THREE.Mesh(wakeGeo, new THREE.MeshBasicMaterial({
        color: 0x7fe8dc, transparent: true, opacity: 0,
        blending: THREE.AdditiveBlending, depthWrite: false
      }));
      wake.position.set(-1.05, 0.32, 0);   // rides ON the water so the additive glow is not swallowed by it
      g.add(body, tail, wake);
      scene.add(g);
      this.list.push({
        g, wake,
        ox: (Math.random() - 0.5) * 3.2, oz: (Math.random() - 0.5) * 3.2,
        r: 1.4 + Math.random() * 2.2,
        w: (0.16 + Math.random() * 0.2) * (Math.random() < 0.5 ? -1 : 1),
        a: Math.random() * Math.PI * 2,
        ph: Math.random() * 6.28,
        rippleT: 4 + Math.random() * 8
      });
    }
  }
  update(dt, t, nightFactor, ripple) {
    for (const k of this.list) {
      k.a += k.w * dt;
      const x = this.cx + k.ox + Math.cos(k.a) * k.r;
      const z = this.cz + k.oz + Math.sin(k.a) * k.r;
      const y = this.y + Math.sin(t * 0.9 + k.ph) * 0.05;
      k.g.position.set(x, y, z);
      // tangent heading: local +X along the swim direction
      const vx = -Math.sin(k.a) * Math.sign(k.w), vz = Math.cos(k.a) * Math.sign(k.w);
      k.g.rotation.y = Math.atan2(-vz, vx);
      // tail flick rides the circle a little faster than the body
      k.g.rotation.z = Math.sin(t * 3.1 + k.ph) * 0.08;
      k.wake.material.opacity = nightFactor * (0.3 + 0.14 * Math.sin(t * 2 + k.ph));
      k.rippleT -= dt;
      if (k.rippleT <= 0) {
        k.rippleT = 6 + Math.random() * 8;
        ripple(x, z);
      }
    }
  }
}
