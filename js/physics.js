'use strict';
(function (G) {
  const V = THREE.Vector3;
  const P = G.phys = { bodies: [] };
  const _m = new THREE.Matrix4(), _m2 = new THREE.Matrix4(), _q = new THREE.Quaternion(), _s = new V(), _p = new V(), _c = new THREE.Color(), _v = new V(), _w = new V();
  const CAR_COLS = [0xb3261e, 0x1f4e8c, 0xe8e4da, 0x1c1c1e, 0x6d7378, 0x2f6b3a, 0xd4a017, 0x7a2048, 0xc45a1a, 0x3d8fb8];

  P.init = function () {
    if (P.debMesh) return;
    const box = new THREE.BoxGeometry(1, 1, 1);
    P.cap = G.quality > 0 ? 420 : 200;
    P.debMesh = G.mkInst(box, G.worldMat(new THREE.MeshStandardMaterial({ roughness: 0.92 }), 'diffuseColor.rgb *= 0.65+0.6*nn(vWP.xz*2.1+vWP.y*3.0);'), P.cap, true);
    // car shell: side profiles extruded across the width
    const ext = (sh, w, bev) => { const g = new THREE.ExtrudeGeometry(sh, { depth: w - bev * 2, bevelEnabled: true, bevelSize: bev, bevelThickness: bev, bevelSegments: 2, curveSegments: 7 }); g.translate(0, 0, -(w - bev * 2) / 2); g.rotateY(-Math.PI / 2); return g; };
    const S = new THREE.Shape(); S.moveTo(-2.08, -0.38); S.lineTo(-1.78, -0.42); S.absarc(-1.35, -0.4, 0.44, Math.PI, 0, true); S.lineTo(0.91, -0.42); S.absarc(1.35, -0.4, 0.44, Math.PI, 0, true); S.lineTo(2.06, -0.38); S.lineTo(2.1, -0.08); S.lineTo(1.95, 0.08); S.lineTo(0.95, 0.2); S.lineTo(-1.45, 0.24); S.lineTo(-2.05, 0.16); S.closePath();
    const T = new THREE.Shape(); T.moveTo(1.05, 0.16); T.lineTo(0.35, 0.64); T.lineTo(-0.95, 0.66); T.lineTo(-1.62, 0.2); T.closePath();
    const R = new THREE.Shape(); R.moveTo(0.36, 0.64); R.lineTo(0.22, 0.7); R.lineTo(-0.85, 0.72); R.lineTo(-1.02, 0.65); R.closePath();
    P.carBody = G.mkInst(ext(S, 1.84, 0.07), new THREE.MeshStandardMaterial({ roughness: 0.22, metalness: 0.35 }), 120, true);
    P.carRoof = G.mkInst(ext(R, 1.5, 0.04), P.carBody.material, 120, false);
    P.carTop = G.mkInst(ext(T, 1.56, 0.05), new THREE.MeshStandardMaterial({ color: 0x0d1216, roughness: 0.05, metalness: 0.5 }), 120, true);
    const wg = new THREE.CylinderGeometry(0.37, 0.37, 0.24, 14); wg.rotateZ(Math.PI / 2);
    const rg = new THREE.CylinderGeometry(0.22, 0.22, 0.26, 7); rg.rotateZ(Math.PI / 2);
    P.rim = G.mkInst(rg, new THREE.MeshStandardMaterial({ color: 0x9aa0a6, roughness: 0.3, metalness: 0.8, flatShading: true }), 480, false);
    // headlight pools on the road, only drawn at night
    const bc = document.createElement('canvas'); bc.width = 64; bc.height = 128; const bx = bc.getContext('2d'), im = bx.createImageData(64, 128);
    for (let y = 0; y < 128; y++) for (let x = 0; x < 64; x++) { const v = 1 - y / 127, w = 0.16 + v * 0.8, a = Math.max(0, 1 - Math.abs(x / 63 * 2 - 1) / w), o = (y * 64 + x) * 4, k = Math.min(1, v * 8) * Math.pow(1 - v, 1.5) * a * a * (3 - 2 * a) * 255; im.data[o] = k; im.data[o + 1] = k * 0.92; im.data[o + 2] = k * 0.75; im.data[o + 3] = 255; }
    bx.putImageData(im, 0, 0);
    const bg = new THREE.PlaneGeometry(6.5, 15); bg.rotateX(-Math.PI / 2); bg.rotateY(Math.PI); bg.translate(0, 0, 9.6);
    P.beam = G.mkInst(bg, new THREE.MeshBasicMaterial({ map: new THREE.CanvasTexture(bc), transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, fog: false, opacity: 0.8 }), 40, false);
    P.wheel = G.mkInst(wg, new THREE.MeshStandardMaterial({ color: 0x111111, roughness: 0.8 }), 480, true);
    P.lights = G.mkInst(box, new THREE.MeshBasicMaterial({ color: 0xffffff }), 240, false);
    P.barrel = G.mkInst(new THREE.CylinderGeometry(0.4, 0.4, 1.1, 14), new THREE.MeshStandardMaterial({ roughness: 0.45, metalness: 0.4 }), 80, true);
    for (const m of [P.debMesh, P.carBody, P.carRoof, P.carTop, P.wheel, P.rim, P.lights, P.beam, P.barrel]) G.scene.add(m);
  };
  P.clear = function () { P.bodies.length = 0; };

  function body(kind, pos, half, opt) {
    const b = { kind, pos: pos.clone(), vel: new V(), q: new THREE.Quaternion(), av: new V(), half: half.clone(), r: half.length(), mass: 1, bounce: 0.25, fric: 5, sleep: 0, hp: 100, color: new THREE.Color(0x888888), life: -1, dead: false, hurtT: 0 };
    Object.assign(b, opt || {});
    P.bodies.push(b); return b;
  }
  P.addDebris = function (pos, vel, size, color, life, mass) {
    let n = 0, oldest = null;
    for (const b of P.bodies) if (b.kind === 'deb' && !b.dead) { n++; if (!oldest || b.life < oldest.life) oldest = b; }
    if (n >= P.cap && oldest) oldest.dead = true;
    const b = body('deb', pos, _v.copy(size).multiplyScalar(0.5), { life: life || 12, mass: mass || 0.6, bounce: 0.3 });
    b.vel.copy(vel); b.color.set(color);
    b.av.set((Math.random() - 0.5) * 8, (Math.random() - 0.5) * 8, (Math.random() - 0.5) * 8);
    b.q.setFromEuler(new THREE.Euler(Math.random() * 3, Math.random() * 3, Math.random() * 3));
    return b;
  };
  P.addCar = function (pos, yaw, color) {
    const b = body('car', pos, new V(0.95, 0.75, 2.15), { mass: 5, bounce: 0.15, fric: 3, hp: 160 });
    b.q.setFromAxisAngle(G.UP, yaw);
    b.color.set(color != null ? color : CAR_COLS[Math.floor(Math.random() * CAR_COLS.length)]);
    b.sleep = 2;
    return b;
  };
  P.addBarrel = function (pos) {
    const b = body('barrel', pos, new V(0.4, 0.55, 0.4), { mass: 1.2, bounce: 0.3, fric: 4, hp: 25 });
    b.color.set(0xb3261e); b.sleep = 2;
    return b;
  };
  // ---------- traffic ----------
  // Cars follow right-hand lanes and turn at crossings until something knocks them off course.
  const LANE = { z: [3.9, 7.2], x: [6.1, 2.6] }; // offset inside the road for + and - direction
  const lanePos = (ax, dir, i) => -G.world.half + i * 40 + LANE[ax][dir > 0 ? 0 : 1];
  function spawnTraffic(any) {
    const w = G.world, N = w.N, ax = Math.random() < 0.5 ? 'x' : 'z', dir = Math.random() < 0.5 ? 1 : -1, i = Math.floor(Math.random() * N), al = -w.half + Math.floor(Math.random() * N) * 40 + 14 + Math.random() * 20, c = lanePos(ax, dir, i);
    const pos = ax === 'x' ? new V(al, 0.77, c) : new V(c, 0.77, al), pp = G.camera.position, d = Math.hypot(pos.x - pp.x, pos.z - pp.z);
    if (!any && (d < 60 || d > 190)) return;
    for (const b of P.bodies) if (b.kind === 'car' && Math.abs(b.pos.x - pos.x) < (ax === 'x' ? 8 : 2) && Math.abs(b.pos.z - pos.z) < (ax === 'z' ? 8 : 2)) return;
    const yaw = ax === 'x' ? dir * Math.PI / 2 : dir > 0 ? 0 : Math.PI, b = P.addCar(pos, yaw, null);
    b.sleep = 0; b.drv = { ax, dir, lane: c, yaw, spd: 8, max: 9 + Math.random() * 5, vx: 0, vz: 0, turn: null, wait: 0, push: 0, rude: Math.random() < 0.25, last: null, honk: 0 };
    b.vel.set(Math.sin(yaw) * 8, 0, Math.cos(yaw) * 8); b.drv.vx = b.vel.x; b.drv.vz = b.vel.z;
  }
  P.trafficT = 0;
  P.traffic = function (dt) {
    const w = G.world, want = G.quality > 0 ? 16 : 7; let n = 0, cars = 0;
    for (const b of P.bodies) if (b.kind === 'car' && !b.dead) { cars++; if (b.drv) n++; }
    P.trafficT -= dt;
    if (P.trafficT <= 0 && n < want) { P.trafficT = 0.5; if (cars < 104) spawnTraffic(false); else { const pp = G.camera.position; const old = P.bodies.find(b => b.kind === 'car' && !b.drv && b.pos.distanceToSquared(pp) > 10000); if (old) old.dead = true; } }
    const off = G.mods.gravity < 0.5 || G.mods.gravity > 3 || G.mods.water > 0.7 || G.mods.wind.lengthSq() > 260;
    for (const b of P.bodies) {
      const d = b.drv; if (!d || b.dead) continue;
      const dvx = b.vel.x - d.vx, dvz = b.vel.z - d.vz;
      if (off || b.burnt || b.pos.y > 1.3 || dvx * dvx + dvz * dvz > 14) { b.drv = null; continue; }
      const X = d.ax === 'x', al = X ? b.pos.x : b.pos.z, la = X ? b.pos.z : b.pos.x;
      // pick a way through the next crossing
      const ci = Math.round((al + w.half - 5) / 40), cc = -w.half + ci * 40 + 5, toC = (cc - al) * d.dir;
      if (toC > 0 && toC < 9 && d.last !== ci) {
        d.last = ci; const opts = [], li = Math.round((la + w.half - 5) / 40);
        const okStraight = d.dir > 0 ? ci < w.N - 1 : ci > 0; if (okStraight) opts.push(null, null);
        if (li < w.N - 1) opts.push(1); if (li > 0) opts.push(-1);
        const p = opts[Math.floor(Math.random() * opts.length)]; d.turn = p ? { dir: p, at: lanePos(X ? 'z' : 'x', p, ci) } : null;
      }
      if (d.turn && (d.turn.at - al) * d.dir < 2.6) { d.ax = X ? 'z' : 'x'; d.dir = d.turn.dir; d.lane = d.turn.at; d.turn = null; d.last = null; d.slow = 1.2; const nal = d.ax === 'x' ? b.pos.x : b.pos.z; d.last = Math.round((nal + w.half - 5) / 40); }
      // look ahead for cars and people
      const fx = Math.sin(d.yaw), fz = Math.cos(d.yaw); let gap = 99, person = false;
      for (const o of P.bodies) { if (o === b || o.dead || o.kind !== 'car') continue; const dx = o.pos.x - b.pos.x, dz = o.pos.z - b.pos.z, f = dx * fx + dz * fz; if (f < 1 || f > 13 || Math.abs(dx * fz - dz * fx) > 1.75) continue; gap = Math.min(gap, f - 4.6); }
      if (!d.rude) for (const c of G.chars.list) { if (c.removed || c.team === 'enemy' || c.pos.y > 2) continue; const dx = c.pos.x - b.pos.x, dz = c.pos.z - b.pos.z, f = dx * fx + dz * fz; if (f < 1 || f > 12 || Math.abs(dx * fz - dz * fx) > 1.5) continue; if (f - 3.2 < gap) { gap = f - 3.2; person = true; } }
      d.push = Math.max(0, d.push - dt); if (d.push > 0) gap = 99;
      let v = d.max; if (d.slow > 0) { d.slow -= dt; v = 5.5; } else if (d.turn) v = 6.5; if (gap < 8) v = Math.min(v, Math.max(0, gap * 1.4));
      if (v < 0.6) { d.wait += dt; d.honk -= dt; if (person && d.honk <= 0) { d.honk = 2 + Math.random() * 2; G.sfx('horn', b.pos, 0.9, 0.85 + (b.color.r + b.color.g) * 0.2); } if (d.wait > 5) { d.wait = 0; d.push = 2; } } else d.wait = 0;
      d.spd += G.clamp(v - d.spd, -22 * dt, 5 * dt);
      const base = d.ax === 'x' ? d.dir * Math.PI / 2 : d.dir > 0 ? 0 : Math.PI, off2 = (d.lane - (d.ax === 'x' ? b.pos.z : b.pos.x));
      const steer = G.clamp(off2 * 0.35, -0.7, 0.7) * (d.ax === 'x' ? -d.dir : d.dir); let e = base + steer - d.yaw; while (e > Math.PI) e -= 6.28319; while (e < -Math.PI) e += 6.28319;
      const ty = G.clamp(e * 5, -2.6, 2.6) * Math.min(1, d.spd / 4); d.yaw += ty * dt;
      d.vx = Math.sin(d.yaw) * d.spd; d.vz = Math.cos(d.yaw) * d.spd; b.vel.x = d.vx; b.vel.z = d.vz; b.av.set(0, 0, 0); b.q.setFromAxisAngle(G.UP, d.yaw); b.sleep = 0; b.roll = (b.roll || 0) + d.spd * dt / 0.37;
      if (Math.max(Math.abs(b.pos.x), Math.abs(b.pos.z)) > w.half + 30) b.dead = true;
    }
  };
  P.seedTraffic = function () { for (let i = 0; i < (G.quality > 0 ? 26 : 10); i++) spawnTraffic(true); };

  P.wake = b => { b.sleep = 0; };

  P.impulse = function (c, r, str, up, src) {
    for (const b of P.bodies) {
      if (b.dead) continue;
      _v.subVectors(b.pos, c); const d = _v.length(); if (d > r) continue;
      const k = (1 - d / r) * str / b.mass;
      _v.normalize(); b.vel.addScaledVector(_v, k); b.vel.y += (up || 0) * (1 - d / r) / Math.sqrt(b.mass);
      b.av.x += (Math.random() - 0.5) * k * 0.8; b.av.z += (Math.random() - 0.5) * k * 0.8; b.av.y += (Math.random() - 0.5) * k * 0.4;
      b.sleep = 0;
      if (b.kind !== 'deb' && str > 6) P.damage(b, str * (1 - d / r) * 2, src);
    }
  };
  P.pull = function (c, r, str, dt) {
    for (const b of P.bodies) {
      if (b.dead) continue;
      _v.subVectors(c, b.pos); const d = _v.length(); if (d > r || d < 0.5) continue;
      b.vel.addScaledVector(_v.normalize(), str * dt * (1 - d / r * 0.5) / Math.sqrt(b.mass)); b.sleep = 0;
    }
  };
  P.damage = function (b, dmg, src) {
    if (b.dead) return;
    b.hp -= dmg; b.sleep = 0; b.hurtT = 0.1;
    if (b.hp <= 0) {
      if (b.kind === 'barrel') { b.dead = true; G.fx.explode(b.pos.clone(), 5, 60, src || null, { color: 0xff7a2a }); }
      else if (b.kind === 'car' && !b.burnt) { b.burnt = true; b.color.multiplyScalar(0.25); b.vel.y += 6; G.fx.explode(b.pos.clone(), 6, 55, src || null, { color: 0xff8a3a }); b.hp = 1e9; }
    }
  };
  P.raycast = function (o, d, maxD) {
    let best = maxD, bb = null;
    for (const b of P.bodies) {
      if (b.dead || b.kind === 'deb') continue;
      const r = b.kind === 'car' ? 1.6 : 0.6;
      _v.subVectors(b.pos, o); const t = _v.dot(d); if (t < 0 || t > best) continue;
      const d2 = _v.lengthSq() - t * t; if (d2 > r * r) continue;
      const th = t - Math.sqrt(r * r - d2); if (th < best) { best = th; bb = b; }
    }
    return bb ? { b: bb, t: best } : null;
  };
  // character standing on / pushed by cars & barrels
  P.charVs = function (c, r, h) {
    let ground = false;
    for (const b of P.bodies) {
      if (b.dead || b.kind === 'deb') continue;
      const dx0 = c.pos.x - b.pos.x, dz0 = c.pos.z - b.pos.z;
      if (dx0 * dx0 + dz0 * dz0 > 12) continue;
      // car local frame (yaw only)
      _v.set(0, 0, 1).applyQuaternion(b.q); const yaw = Math.atan2(_v.x, _v.z);
      const cs = Math.cos(yaw), sn = Math.sin(yaw);
      const lx = dx0 * cs - dz0 * sn, lz = dx0 * sn + dz0 * cs;
      const hx = b.half.x + r, hz = b.half.z + r, top = b.pos.y + b.half.y, bot = b.pos.y - b.half.y;
      if (Math.abs(lx) > hx || Math.abs(lz) > hz) continue;
      if (c.pos.y >= top - 0.05) { if (c.pos.y - top < 0.08 && c.vel.y <= 0.01) ground = true; continue; }
      if (c.pos.y + h < bot) continue;
      if (top - c.pos.y < 0.7 && c.vel.y <= 0) { c.pos.y = top; c.vel.y = 0; ground = true; continue; }
      const px = hx - Math.abs(lx), pz = hz - Math.abs(lz);
      let ox = 0, oz = 0;
      if (px < pz) ox = Math.sign(lx) * px; else oz = Math.sign(lz) * pz;
      // back to world
      c.pos.x += ox * cs + oz * sn; c.pos.z += -ox * sn + oz * cs;
      const rv = c.vel.length();
      if (rv > 6 && b.kind === 'car') { b.vel.x += c.vel.x * 0.15; b.vel.z += c.vel.z * 0.15; b.sleep = 0; }
    }
    return ground;
  };

  P.update = function (dt) {
    P.traffic(dt);
    const g = 22 * G.mods.gravity, wl = G.mods.water, wind = G.mods.wind;
    for (let i = P.bodies.length - 1; i >= 0; i--) {
      const b = P.bodies[i];
      if (b.dead) { P.bodies.splice(i, 1); continue; }
      if (b.life > 0) { b.life -= dt; if (b.life <= 0) { b.dead = true; continue; } }
      if (b.hurtT > 0) b.hurtT -= dt;
      if (b.burnt && Math.random() < dt * 6) G.fx.smoke(_p.copy(b.pos).setY(b.pos.y + 1), 1, 2.5, 0x222222);
      if (b.sleep > 1 && wl < b.pos.y - 1 && G.mods.gravity > 0.5 && wind.lengthSq() < 30) continue;
      b.vel.y -= g * dt;
      if (wind.lengthSq() > 0) b.vel.addScaledVector(wind, dt * (b.kind === 'deb' ? 0.35 : 0.12) / b.mass);
      if (b.pos.y < wl) { b.vel.y += g * 1.5 * dt + (wl - b.pos.y) * 4 * dt; b.vel.multiplyScalar(1 - 1.4 * dt); }
      if (b.magnet) { _v.subVectors(b.magnet, b.pos); const d = _v.length(); if (d > 1.5) b.vel.addScaledVector(_v.normalize(), 60 * dt); b.magnet = null; }
      b.pos.addScaledVector(b.vel, dt);
      _q.set(b.av.x * dt * 0.5, b.av.y * dt * 0.5, b.av.z * dt * 0.5, 0).multiply(b.q);
      b.q.x += _q.x; b.q.y += _q.y; b.q.z += _q.z; b.q.w += _q.w; b.q.normalize();
      _m.makeRotationFromQuaternion(b.q); const e = _m.elements;
      const hy = Math.abs(e[1]) * b.half.x + Math.abs(e[5]) * b.half.y + Math.abs(e[9]) * b.half.z;
      let ground = false;
      if (b.pos.y - hy < 0) {
        b.pos.y = hy;
        if (b.vel.y < 0) { const imp = -b.vel.y; b.vel.y = imp > 2.5 ? imp * b.bounce * (1 + G.mods.bounce * 2) : 0; if (imp > 9 && b.kind !== 'deb') G.sfx('land', b.pos, 0.8); if (imp > 6 && b.kind === 'deb' && Math.random() < 0.3) G.fx.dust(b.pos, 1, 3); }
        if (!b.drv) { const f = Math.max(0, 1 - dt * b.fric * G.mods.friction); b.vel.x *= f; b.vel.z *= f; }
        if (b.kind === 'car' && !b.drv && b.vel.lengthSq() > 60 && Math.random() < dt * 25) G.fx.spark(_p.copy(b.pos).setY(0.15), 3, 0xffc070, 5);
        b.av.multiplyScalar(Math.max(0, 1 - dt * 4));
        // cars & barrels right themselves slowly
        if (b.kind !== 'deb') { _v.set(0, 1, 0).applyQuaternion(b.q); if (_v.y > 0.3) { _w.crossVectors(_v, G.UP); b.av.addScaledVector(_w, dt * 30); } }
        ground = true;
      }
      if (b.kind === 'deb') { if (W().sphereCollide(b.pos, Math.min(b.half.x, b.half.y, b.half.z) + 0.2, b.vel, b.bounce)) b.av.multiplyScalar(0.85); }
      else if (b.drv ? false : (b.kind === 'car' && b.vel.lengthSq() > 49 && (W().breakNear(b.pos.x, b.pos.z, 2, b.vel), false)) || W().sphereCollide(b.pos, b.kind === 'car' ? 1.0 : 0.45, b.vel, b.bounce)) b.av.multiplyScalar(0.85);
      const sp2 = b.vel.lengthSq();
      if (ground && sp2 < 0.04 && b.av.lengthSq() < 0.05) b.sleep += dt; else b.sleep = 0;
      if (sp2 > 70 && b.mass >= 0.5) G.chars.bodyHit(b, Math.sqrt(sp2));
      if (b.kind !== 'deb' && !b.drv && sp2 > 400 && ground) P.damage(b, 5, null);
    }
    // body-body: cars push each other (cheap)
    const cars = P.bodies.filter(b => b.kind !== 'deb' && !b.dead && b.sleep < 1);
    for (const a of cars) for (const b of P.bodies) {
      if (a === b || b.kind === 'deb' || b.dead) continue;
      _v.subVectors(b.pos, a.pos); const d = _v.length(), rr = a.drv || b.drv ? 2.05 : (a.kind === 'car' ? 1.7 : 0.5) + (b.kind === 'car' ? 1.7 : 0.5);
      if (d < rr && d > 0.01) { _v.multiplyScalar((rr - d) / d * 0.5); b.pos.add(_v); a.pos.sub(_v); const rv = a.vel.clone().sub(b.vel).dot(_v.normalize()); if (rv > 0) { b.vel.addScaledVector(_v, rv * 0.6); a.vel.addScaledVector(_v, -rv * 0.6); b.sleep = 0; } }
    }
  };
  const W = () => G.world;

  P.render = function () {
    let nd = 0, nc = 0, nw = 0, nl = 0, nb = 0, nh = 0;
    for (const b of P.bodies) {
      if (b.dead) continue;
      if (b.kind === 'deb') {
        if (nd >= P.cap) continue;
        _m.compose(b.pos, b.q, _s.copy(b.half).multiplyScalar(2));
        if (b.life < 2) _m.scale(_s.setScalar(Math.max(b.life / 2, 0.01)));
        P.debMesh.setMatrixAt(nd, _m); P.debMesh.setColorAt(nd, b.color); nd++;
      } else if (b.kind === 'car') {
        if (nc >= 120) continue;
        _m.compose(b.pos, b.q, _s.set(1, 1, 1));
        P.carBody.setMatrixAt(nc, _m); P.carBody.setColorAt(nc, b.hurtT > 0 ? _c.set(0xffffff) : b.color); P.carRoof.setMatrixAt(nc, _m); P.carRoof.setColorAt(nc, b.color); P.carTop.setMatrixAt(nc, _m);
        nc++;
        for (let k = 0; k < 4; k++) { _m2.makeRotationX(b.roll || 0); _m2.setPosition(k % 2 ? 0.82 : -0.82, -0.4, k < 2 ? 1.35 : -1.35); _m2.premultiply(_m); P.rim.setMatrixAt(nw, _m2); P.wheel.setMatrixAt(nw++, _m2); }
        const on = G.env.night > 0.4 && !b.burnt;
        for (let k = 0; k < 2; k++) { _m2.makeTranslation(k ? 0.62 : -0.62, -0.04, 2.1).scale(_s.set(0.4, 0.15, 0.12)); P.lights.setMatrixAt(nl, _m2.premultiply(_m)); P.lights.setColorAt(nl++, on ? _c.setRGB(7, 6.2, 4.6) : _c.set(0xb8b8b0)); }
        for (let k = 0; k < 2; k++) { _m2.makeTranslation(k ? 0.64 : -0.64, 0.02, -2.12).scale(_s.set(0.4, 0.13, 0.1)); P.lights.setMatrixAt(nl, _m2.premultiply(_m)); P.lights.setColorAt(nl++, on ? _c.setRGB(4, 0.12, 0.08) : _c.set(0x701010)); }
        if (on && b.drv && nh < 40) { _m2.makeTranslation(b.pos.x, 0.06, b.pos.z).multiply(_m.makeRotationY(b.drv.yaw)); P.beam.setMatrixAt(nh++, _m2); }
      } else if (b.kind === 'barrel') {
        if (nb >= 80) continue;
        _m.compose(b.pos, b.q, _s.set(1, 1, 1)); P.barrel.setMatrixAt(nb, _m); P.barrel.setColorAt(nb, b.hurtT > 0 ? _c.set(0xffffff) : b.color); nb++;
      }
    }
    P.debMesh.count = nd; P.carBody.count = nc; P.carTop.count = nc; P.carRoof.count = nc; P.wheel.count = nw; P.rim.count = nw; P.beam.count = nh; P.lights.count = nl; P.barrel.count = nb;
    for (const m of [P.debMesh, P.carBody, P.carRoof, P.carTop, P.wheel, P.rim, P.lights, P.beam, P.barrel]) { m.instanceMatrix.needsUpdate = true; if (m.instanceColor) m.instanceColor.needsUpdate = true; }
  };
})(window.G);
