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
    P.debMesh = G.mkInst(box, new THREE.MeshStandardMaterial({ roughness: 0.92 }), P.cap, true);
    P.carBody = G.mkInst(box, new THREE.MeshStandardMaterial({ roughness: 0.3, metalness: 0.55 }), 120, true);
    P.carTop = G.mkInst(box, new THREE.MeshStandardMaterial({ color: 0x1c2a34, roughness: 0.06, metalness: 0.6 }), 120, true);
    const wg = new THREE.CylinderGeometry(0.4, 0.4, 0.3, 12); wg.rotateZ(Math.PI / 2);
    P.wheel = G.mkInst(wg, new THREE.MeshStandardMaterial({ color: 0x111111, roughness: 0.8 }), 480, true);
    P.lights = G.mkInst(box, new THREE.MeshBasicMaterial({ color: 0xffffff }), 240, false);
    P.barrel = G.mkInst(new THREE.CylinderGeometry(0.4, 0.4, 1.1, 14), new THREE.MeshStandardMaterial({ roughness: 0.45, metalness: 0.4 }), 80, true);
    for (const m of [P.debMesh, P.carBody, P.carTop, P.wheel, P.lights, P.barrel]) G.scene.add(m);
    P.envMats = [P.carBody.material, P.carTop.material, P.barrel.material];
    if (G.envMap) for (const mt of P.envMats) { mt.envMap = G.envMap; mt.needsUpdate = true; }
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
        const f = Math.max(0, 1 - dt * b.fric * G.mods.friction); b.vel.x *= f; b.vel.z *= f;
        b.av.multiplyScalar(Math.max(0, 1 - dt * 4));
        // cars & barrels right themselves slowly
        if (b.kind !== 'deb') { _v.set(0, 1, 0).applyQuaternion(b.q); if (_v.y > 0.3) { _w.crossVectors(_v, G.UP); b.av.addScaledVector(_w, dt * 30); } }
        ground = true;
      }
      if (b.kind === 'deb') { if (W().sphereCollide(b.pos, Math.min(b.half.x, b.half.y, b.half.z) + 0.2, b.vel, b.bounce)) b.av.multiplyScalar(0.85); }
      else if (W().sphereCollide(b.pos, b.kind === 'car' ? 1.0 : 0.45, b.vel, b.bounce)) b.av.multiplyScalar(0.85);
      const sp2 = b.vel.lengthSq();
      if (ground && sp2 < 0.04 && b.av.lengthSq() < 0.05) b.sleep += dt; else b.sleep = 0;
      if (sp2 > 70 && b.mass >= 0.5) G.chars.bodyHit(b, Math.sqrt(sp2));
      if (b.kind !== 'deb' && sp2 > 400 && ground) P.damage(b, 5, null);
    }
    // body-body: cars push each other (cheap)
    const cars = P.bodies.filter(b => b.kind !== 'deb' && !b.dead && b.sleep < 1);
    for (const a of cars) for (const b of P.bodies) {
      if (a === b || b.kind === 'deb' || b.dead) continue;
      _v.subVectors(b.pos, a.pos); const d = _v.length(), rr = (a.kind === 'car' ? 1.7 : 0.5) + (b.kind === 'car' ? 1.7 : 0.5);
      if (d < rr && d > 0.01) { _v.multiplyScalar((rr - d) / d * 0.5); b.pos.add(_v); a.pos.sub(_v); const rv = a.vel.clone().sub(b.vel).dot(_v.normalize()); if (rv > 0) { b.vel.addScaledVector(_v, rv * 0.6); a.vel.addScaledVector(_v, -rv * 0.6); b.sleep = 0; } }
    }
  };
  const W = () => G.world;

  P.render = function () {
    let nd = 0, nc = 0, nw = 0, nl = 0, nb = 0;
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
        _m2.makeTranslation(0, -0.15, 0).scale(_s.set(1.9, 0.75, 4.3)); P.carBody.setMatrixAt(nc, _m2.premultiply(_m)); P.carBody.setColorAt(nc, b.hurtT > 0 ? _c.set(0xffffff) : b.color);
        _m2.makeTranslation(0, 0.48, -0.2).scale(_s.set(1.7, 0.62, 2.3)); P.carTop.setMatrixAt(nc, _m2.premultiply(_m));
        nc++;
        for (let k = 0; k < 4; k++) { _m2.makeTranslation(k % 2 ? 0.88 : -0.88, -0.45, k < 2 ? 1.35 : -1.35); P.wheel.setMatrixAt(nw++, _m2.premultiply(_m)); }
        const on = G.env.night > 0.4 && !b.burnt;
        for (let k = 0; k < 2; k++) { _m2.makeTranslation(k ? 0.65 : -0.65, -0.05, 2.16).scale(_s.set(0.4, 0.18, 0.05)); P.lights.setMatrixAt(nl, _m2.premultiply(_m)); P.lights.setColorAt(nl++, _c.set(on ? 0xfff4d0 : 0x8a8a7a)); }
        for (let k = 0; k < 2; k++) { _m2.makeTranslation(k ? 0.7 : -0.7, -0.05, -2.16).scale(_s.set(0.35, 0.16, 0.05)); P.lights.setMatrixAt(nl, _m2.premultiply(_m)); P.lights.setColorAt(nl++, _c.set(on ? 0xff2020 : 0x701010)); }
      } else if (b.kind === 'barrel') {
        if (nb >= 80) continue;
        _m.compose(b.pos, b.q, _s.set(1, 1, 1)); P.barrel.setMatrixAt(nb, _m); P.barrel.setColorAt(nb, b.hurtT > 0 ? _c.set(0xffffff) : b.color); nb++;
      }
    }
    P.debMesh.count = nd; P.carBody.count = nc; P.carTop.count = nc; P.wheel.count = nw; P.lights.count = nl; P.barrel.count = nb;
    for (const m of [P.debMesh, P.carBody, P.carTop, P.wheel, P.lights, P.barrel]) { m.instanceMatrix.needsUpdate = true; if (m.instanceColor) m.instanceColor.needsUpdate = true; }
  };
})(window.G);
