'use strict';
// Everything that makes the city feel alive between disasters: weather, birds, litter, steam, burst hydrants, panic and background sound.
(function (G) {
  const V = THREE.Vector3;
  const L = G.life = { wx: 'clear', wxT: 70, k: { rain: 0, cloud: 0, fog: 0, wind: 0.3 }, jets: [] };
  G.danger = { p: new V(), t: 0 };
  const _m = new THREE.Matrix4(), _q = new THREE.Quaternion(), _s = new V(), _p = new V(), _v = new V(), _e = new THREE.Euler(), _c = new THREE.Color();
  const rs = s => (Math.random() - 0.5) * 2 * s;
  const WX = { clear: [0, -0.12, 0, 0.2], cloudy: [0, 0.42, 0, 0.5], breeze: [0, 0.1, 0, 1.1], rain: [0.75, 0.3, 0.12, 0.6], drizzle: [0.3, 0.5, 0.25, 0.3], mist: [0, 0.35, 0.75, 0.1] };

  L.setWeather = k => { if (WX[k]) L.wx = k; };
  function weather(dt) {
    const auth = !G.net || G.net.isAuthority();
    if (auth) { L.wxT -= dt; if (L.wxT <= 0) { L.wxT = 55 + Math.random() * 60; const o = ['clear', 'clear', 'cloudy', 'breeze', 'rain', 'drizzle', 'mist'].filter(k => k !== L.wx); L.wx = G.pick(o); if (G.net) G.net.send({ t: 'wx', k: L.wx }); } }
    const w = WX[L.wx], k = L.k; k.rain = G.damp(k.rain, w[0], 0.25, dt); k.cloud = G.damp(k.cloud, w[1], 0.2, dt); k.fog = G.damp(k.fog, w[2], 0.15, dt); k.wind = G.damp(k.wind, w[3], 0.3, dt);
    if (L.wx === 'rain' && Math.random() < dt * 0.05) { G.fx.whiteFlash(0.13); setTimeout(() => G.sfx('thunder', null, 0.5), 500 + Math.random() * 1800); }
  }
  // base weather, written before the chaos events so they can overrule it
  L.mods = function (m) {
    const k = L.k; m.rain = k.rain > 0.03 ? k.rain : 0; m.cloud = k.cloud; m.breeze = k.wind + Math.sin(G.time * 0.37) * 0.2 * k.wind;
    if (k.fog > 0.02) { m.fogNear = G.lerp(40, 4, k.fog); m.fogFar = G.lerp(460, 130, k.fog); }
  };

  // ---------- panic ----------
  L.scare = function (p, r, t) {
    if (!(G.danger.t > 0) || G.danger.p.distanceTo(p) > 10) { G.danger.p.copy(p); for (const f of flocks) if (f.p.distanceTo(p) < r + 25) f.fly = true; }
    G.danger.t = Math.max(G.danger.t, Math.min(4, t));
    for (const c of G.chars.list) if (c.team === 'neutral' && !c.dead && c.pos.distanceTo(p) < r) { if (!(c.scared > 0) && Math.random() < 0.35) G.sfx('scream', c.pts[0], 0.6, 0.8 + Math.random() * 0.5); c.scared = t * (0.7 + Math.random() * 0.6); c.from0 = p.clone(); }
  };

  // ---------- birds ----------
  const flocks = []; let birdM, birdA;
  function initBirds() {
    const P = G.phys, g = P.merge([P.BX(0.09, 0.09, 0.2, 0, 0, 0, 0x6b7280), P.BX(0.06, 0.07, 0.07, 0, 0.07, 0.11, 0x3f5a52), P.BX(0.02, 0.02, 0.05, 0, 0.065, 0.16, 0xc98a3a), P.BX(0.07, 0.015, 0.12, 0, 0, -0.14, 0x3a3f48), P.BX(0.24, 0.012, 0.13, 0.15, 0.03, 0, 0x8b929c), P.BX(0.24, 0.012, 0.13, -0.15, 0.03, 0, 0x8b929c), P.BX(0.015, 0.06, 0.015, 0.02, -0.07, 0, 0xb0533a), P.BX(0.015, 0.06, 0.015, -0.02, -0.07, 0, 0xb0533a)]);
    birdA = new THREE.InstancedBufferAttribute(new Float32Array(60 * 2), 2); birdA.setUsage(THREE.DynamicDrawUsage); g.setAttribute('aF', birdA);
    const m = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.8 });
    m.onBeforeCompile = sh => { sh.vertexShader = 'attribute vec2 aF;\n' + sh.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\n float wx = abs(position.x); if(wx > 0.028 && position.y > 0.0 && position.y < 0.04 && abs(position.z) < 0.07){ float o = wx-0.03; transformed.x = sign(position.x)*(0.03+o*mix(0.12,1.0,aF.y)); transformed.y += sin(aF.x)*o*0.9*aF.y; }'); };
    birdM = G.mkInst(g, m, 60, true); G.scene.add(birdM);
  }
  function newFlock(f) {
    const a = Math.random() * 6.28, d = 26 + Math.random() * 40, c = G.camTarget || G.camera.position, W = G.world; let x = c.x + Math.cos(a) * d, z = c.z + Math.sin(a) * d;
    const b = 40, i = Math.floor((x + W.half) / b), j = Math.floor((z + W.half) / b); if (i < 0 || j < 0 || i >= W.N || j >= W.N) return false;
    if (Math.random() < 0.5) x = -W.half + i * b + (Math.random() < 0.5 ? 2 + Math.random() * 6 : 10.9); else z = -W.half + j * b + (Math.random() < 0.5 ? 2 + Math.random() * 6 : 10.9);
    f.p.set(x, 0, z); f.fly = false; f.t = 0; f.n = 5 + Math.floor(Math.random() * 7); f.b = [];
    for (let k = 0; k < f.n; k++) f.b.push({ p: new V(x + rs(2.2), 0.1, z + rs(2.2)), v: new V(), y: Math.random() * 6.28, t: Math.random() * 3, ph: Math.random() * 6, del: Math.random() * 0.5, f: 0 });
    return true;
  }
  function birds(dt) {
    if (!birdM) return; const want = G.quality > 0 ? 5 : 2, bad = G.mods.rain > 0.5 || G.env.night > 0.85; while (flocks.length < want) flocks.push({ p: new V(), b: [], n: 0, t: 0, fly: false, dead: 0 });
    let n = 0; const cam = G.camera.position;
    for (const f of flocks) {
      if (!f.b.length) { f.dead -= dt; if (f.dead <= 0 && !bad) { if (!newFlock(f)) f.dead = 0.5; } continue; }
      f.t += dt;
      if (!f.fly) {
        for (const c of G.chars.list) if (!c.removed && Math.abs(c.pos.x - f.p.x) < 7 && Math.abs(c.pos.z - f.p.z) < 7 && (c.anim.spd > 3 || c.rag || c.pos.distanceToSquared(f.p) < 9)) { f.fly = true; break; }
        if (!f.fly) for (const b of G.phys.bodies) if (b.kind === 'car' && b.sleep < 1 && Math.abs(b.pos.x - f.p.x) < 9 && Math.abs(b.pos.z - f.p.z) < 9) { f.fly = true; break; }
        if (f.p.distanceToSquared(cam) > 10000) { f.b.length = 0; f.dead = 1; continue; }
        if (f.fly) { G.sfx('flap', f.p, 1.1); f.t = 0; f.dir = Math.random() * 6.28; }
      } else if (f.t > 9) { f.b.length = 0; f.dead = 2 + Math.random() * 8; continue; }
      for (const b of f.b) {
        if (f.fly && f.t > b.del) {
          if (b.f === 0) { b.v.set(Math.sin(f.dir) * 4 + rs(3), 5 + Math.random() * 3, Math.cos(f.dir) * 4 + rs(3)); b.f = 1; }
          b.v.x += (Math.sin(f.dir + f.t * 0.35) * 11 - b.v.x) * dt * 1.2; b.v.z += (Math.cos(f.dir + f.t * 0.35) * 11 - b.v.z) * dt * 1.2; b.v.y += ((f.t < 4 ? 4.5 : 1) - b.v.y) * dt; b.p.addScaledVector(b.v, dt); b.y = Math.atan2(b.v.x, b.v.z); b.ph += dt * 34;
        } else { b.t -= dt; if (b.t <= 0) { b.t = 0.4 + Math.random() * 2.5; b.y += rs(1.4); b.hop = Math.random() < 0.6 ? 0.35 : 0; } if (b.hop > 0) { b.hop -= dt; b.p.x += Math.sin(b.y) * dt * 0.7; b.p.z += Math.cos(b.y) * dt * 0.7; } }
        if (n >= 60) break;
        const peck = b.f ? -0.15 : Math.sin(G.time * 7 + b.ph * 9) > 0.55 && !(b.hop > 0) ? 0.75 : 0;
        _q.setFromEuler(_e.set(peck, b.y, b.f ? Math.sin(f.t + b.ph) * 0.1 : 0, 'YXZ')); birdM.setMatrixAt(n, _m.compose(b.p, _q, _s.setScalar(1.15))); birdA.array[n * 2] = b.ph; birdA.array[n * 2 + 1] = b.f; n++;
      }
    }
    birdM.count = n; birdM.instanceMatrix.needsUpdate = true; birdA.needsUpdate = true;
  }

  // ---------- leaves and paper blowing around ----------
  const lit = []; let litM;
  const LC = [0x8a6a2c, 0x9c5a22, 0x6f7a2e, 0xb0a894, 0x7a4a24];
  function initLitter() {
    const g = new THREE.PlaneGeometry(0.13, 0.09); g.rotateX(-Math.PI / 2);
    litM = G.mkInst(g, new THREE.MeshStandardMaterial({ roughness: 0.95, side: THREE.DoubleSide }), 150, false); litM.receiveShadow = G.quality > 0; G.scene.add(litM);
    const n = G.quality > 0 ? 110 : 40; for (let i = 0; i < 150; i++) lit.push({ p: new V(0, -50, 0), v: new V(), r: new V(Math.random() * 6, Math.random() * 6, Math.random() * 6), w: rs(6), on: i < n, s: 0.7 + Math.random() * 0.9, c: G.pick(LC), t: 0 });
    L.litN = n;
  }
  function litter(dt) {
    if (!litM) return; const cam = G.camTarget || G.camera.position, br = (G.mods.breeze || 0.3) * 2.4, wx = G.mods.wind.x * 0.6 + Math.sin(G.time * 0.13) * br, wz = G.mods.wind.z * 0.6 + Math.cos(G.time * 0.09) * br, cars = G.phys.bodies.filter(b => b.kind === 'car' && b.sleep < 1 && b.pos.distanceToSquared(cam) < 1600);
    let n = 0;
    for (let i = 0; i < lit.length; i++) {
      const o = lit[i]; if (!o.on) continue; const ex = i >= L.litN;
      if (ex) { o.t -= dt; if (o.t <= 0) { o.on = false; continue; } }
      else if (Math.abs(o.p.x - cam.x) > 32 || Math.abs(o.p.z - cam.z) > 32 || o.p.y < -1) o.p.set(cam.x + rs(32), o.p.y < -1 ? 0.03 : 0.03 + (Math.random() < 0.2 ? Math.random() * 6 : 0), cam.z + rs(32)), o.v.set(0, 0, 0);
      const gust = Math.sin(G.time * 0.8 + o.p.x * 0.12 + o.p.z * 0.09) * 0.5 + 0.5, air = o.p.y > 0.06;
      o.v.x += (wx * gust * (air ? 1.3 : 0.35) - o.v.x) * dt * (air ? 1.6 : 2.6); o.v.z += (wz * gust * (air ? 1.3 : 0.35) - o.v.z) * dt * (air ? 1.6 : 2.6);
      if (!air && gust > 0.93 && Math.random() < dt * 2.2 * br) o.v.y = 1.5 + Math.random() * 2; o.v.y -= (o.v.y + (air ? 0.9 : 3)) * dt * 2.2;
      for (const b of cars) { const dx = o.p.x - b.pos.x, dz = o.p.z - b.pos.z, d = dx * dx + dz * dz; if (d < 7) { const sp = b.vel.length(); if (sp > 4) { o.v.x += b.vel.x * dt * 4 + dx * dt * 9; o.v.z += b.vel.z * dt * 4 + dz * dt * 9; o.v.y += sp * dt * 3.2; } } }
      o.p.addScaledVector(o.v, dt); if (o.p.y < 0.03) { o.p.y = 0.03; o.v.y = 0; }
      const sp = Math.hypot(o.v.x, o.v.z) + (air ? 1 : 0); if (sp > 0.5) { o.r.x += o.w * dt * sp * 0.35; o.r.z += o.w * dt * sp * 0.3; } else { o.r.x *= 0.9; o.r.z *= 0.9; }
      _q.setFromEuler(_e.set(o.r.x, o.r.y, o.r.z, 'XYZ')); litM.setMatrixAt(n, _m.compose(o.p, _q, _s.setScalar(ex ? 1.6 : o.s))); litM.setColorAt(n, _c.set(o.c)); n++;
    }
    litM.count = n; litM.instanceMatrix.needsUpdate = true; litM.instanceColor.needsUpdate = true;
  }
  L.papers = function (p, n) { let k = 0; for (let i = L.litN; i < lit.length && k < n; i++) { const o = lit[i]; if (o.on) continue; o.on = true; o.t = 6 + Math.random() * 6; o.c = 0xe6e2d8; o.p.set(p.x + rs(0.3), p.y + Math.random() * 0.6, p.z + rs(0.3)); o.v.set(rs(4), 4 + Math.random() * 5, rs(4)); k++; } };

  // ---------- burst hydrants ----------
  L.jet = function (p) { L.jets.push({ p, t: 40 }); if (L.jets.length > 6) L.jets.shift(); };
  const WATER = new THREE.Color(0xcfe4ee);
  function jets(dt) {
    for (let i = L.jets.length - 1; i >= 0; i--) {
      const j = L.jets[i]; j.t -= dt; if (j.t <= 0) { L.jets.splice(i, 1); continue; } const k = Math.min(1, j.t / 5);
      if (j.p.distanceToSquared(G.camera.position) < 8100) { for (let n = 0; n < (G.quality > 0 ? 7 : 3); n++) G.fx.N.spawn(j.p.x + rs(0.08), 0.15, j.p.z + rs(0.08), rs(1.1), (11 + Math.random() * 3.5) * k, rs(1.1), WATER, 0.1 + Math.random() * 0.16, 1.25, 20, 0.25, 0.32, 0.5); if (Math.random() < dt * 4) G.sfx('splash', j.p, 0.5); }
      for (const c of G.chars.list) { if (c.removed || c.kind === 'remote' || c.car) continue; const dx = c.pos.x - j.p.x, dz = c.pos.z - j.p.z; if (dx * dx + dz * dz < 1.1 && c.pos.y < 5 * k) { if (c.rag) for (const v of c.pv) v.y += 46 * dt; else c.vel.y = Math.max(c.vel.y, 8.5 * k); c.st.burn = 0; } }
      for (const b of G.phys.bodies) if (!b.dead && b.kind !== 'car' && Math.abs(b.pos.x - j.p.x) < 0.8 && Math.abs(b.pos.z - j.p.z) < 0.8 && b.pos.y < 4) { b.vel.y += 40 * dt; b.sleep = 0; }
    }
  }

  // ---------- steam, rain splashes, dust ----------
  let stT = 0; const STEAM = new THREE.Color(0xb9bec4), DROP = new THREE.Color(0xa9bac6);
  function small(dt) {
    const c = G.camera.position, W = G.world; stT -= dt;
    if (stT <= 0) { stT = 0.06; const x0 = Math.floor((c.x + rs(34) + W.half) / 40) * 40 - W.half, z0 = Math.floor((c.z + rs(34) + W.half) / 40) * 40 - W.half, h = W.MANHOLES[(Math.abs(x0 * 3 + z0 * 7) / 40) % 4 | 0]; G.fx.N.spawn(x0 + h[0] + rs(0.25), 0.1, z0 + h[1] + rs(0.25), rs(0.2) + (G.mods.breeze || 0) * 0.5, 0.9 + Math.random() * 0.6, rs(0.3), STEAM, 0.5, 2.8, -0.12, 0.4, 1.25, 0.06, 1); }
    if (G.mods.rain > 0.1) { const n = G.mods.rain * (G.quality > 0 ? 9 : 3); for (let i = 0; i < n; i++) { const r = 2 + Math.random() * 14, a = Math.random() * 6.283, x = c.x + Math.cos(a) * r, z = c.z + Math.sin(a) * r; G.fx.N.spawn(x, 0.04, z, rs(0.8), 1.3 + Math.random(), rs(0.8), DROP, 0.05, 0.22, 14, 0, 0.1, 0.6); } }
  }

  // ---------- background sound ----------
  const S = {}; let nextB = 2, nextS = 20;
  function loop(type, f, q) { const A = G.audio, s = A.ctx.createBufferSource(); s.buffer = A.noise; s.loop = true; const b = A.ctx.createBiquadFilter(); b.type = type; b.frequency.value = f; b.Q.value = q || 0.7; const g = A.ctx.createGain(); g.gain.value = 0; s.connect(b); b.connect(g); g.connect(A.master); s.start(0, Math.random()); return { f: b, g }; }
  function sound(dt) {
    const A = G.audio; if (!A.ctx || A.ctx.state !== 'running') return; const t = A.ctx.currentTime, set = (p, v) => p.setTargetAtTime(v, t, 0.15);
    if (!S.city) {
      S.city = loop('lowpass', 190, 0.5); S.wind = loop('bandpass', 420, 0.8); S.rain = loop('highpass', 1700, 0.4);
      const o = A.ctx.createOscillator(), o2 = A.ctx.createOscillator(); o.type = 'sawtooth'; o2.type = 'square'; const f = A.ctx.createBiquadFilter(), g = A.ctx.createGain(); f.type = 'lowpass'; f.frequency.value = 400; g.gain.value = 0; o.connect(f); o2.connect(f); f.connect(g); g.connect(A.master); o.start(); o2.start(); S.eng = { o, o2, f, g };
    }
    const on = G.state === 'play' ? 1 : 0.4, p = G.player, c = G.camera.position, inside = p && G.world.buildingAt(p.pos) ? 1 : 0, n = G.env.night;
    set(S.city.g.gain, on * (0.13 - n * 0.05) * (inside ? 0.5 : 1)); const w = (G.mods.breeze || 0.2) * 0.05 + Math.min(0.35, G.mods.wind.length() * 0.012) + Math.min(0.12, Math.max(0, c.y - 10) * 0.004) + (p && !p.car ? Math.min(0.16, Math.max(0, p.vel.length() - 13) * 0.012) : 0);
    set(S.wind.g.gain, on * w * (inside ? 0.35 : 1)); S.wind.f.frequency.value = 330 + Math.sin(G.time * 0.7) * 120 + w * 900; set(S.rain.g.gain, on * G.mods.rain * (inside ? 0.06 : 0.2)); S.rain.f.frequency.value = inside ? 500 : 1700;
    const b = p && p.car; if (b) { const v = Math.abs(b.vf || 0), gear = v < 9 ? v / 9 : v < 19 ? (v - 5) / 14 : (v - 11) / 25, r = 46 + gear * 95 + (b.inp && b.inp.f ? 14 : 0); set(S.eng.o.frequency, r); set(S.eng.o2.frequency, r * 0.5); set(S.eng.f.frequency, 260 + gear * 700 + (b.inp && b.inp.f > 0 ? 500 : 0)); set(S.eng.g.gain, 0.1 + gear * 0.06); } else set(S.eng.g.gain, 0);
    nextB -= dt; if (nextB <= 0) { nextB = 1.5 + Math.random() * 5; const a = Math.random() * 6.28, q = _p.set(c.x + Math.cos(a) * 18, 5, c.z + Math.sin(a) * 18).clone(); if (G.mods.rain < 0.3) { if (n < 0.4) G.sfx('chirp', q, 0.5, 0.8 + Math.random() * 0.7); else G.sfx('cricket', q.setY(0.5), 0.6); } }
    nextS -= dt; if (nextS <= 0) { nextS = 25 + Math.random() * 45; const a = Math.random() * 6.28, q = new V(c.x + Math.cos(a) * 60, 3, c.z + Math.sin(a) * 60); G.sfx(Math.random() < 0.5 ? 'siren' : 'horn', q, 1.6, 0.8); }
    for (const x of G.phys.bodies) if (x.kind === 'car' && x.drv && x.liv === 2 && !x.dead) { x.sir = (x.sir || 0) - dt; if (x.sir <= 0) { x.sir = 2.2; G.sfx('siren', x.pos, 0.6); } }
  }

  L.init = function () { if (birdM) return; initBirds(); initLitter(); };
  L.clear = function () { L.jets.length = 0; for (const f of flocks) { f.b.length = 0; f.dead = Math.random() * 3; } G.danger.t = 0; };
  L.update = function (dt, rdt) {
    if (G.danger.t > 0) G.danger.t -= dt;
    weather(rdt); birds(dt); litter(dt); jets(dt); small(dt); sound(rdt);
  };
})(window.G);
