'use strict';
// Things to wear. One item each on the head, body, back, feet, belt and wrist. What you wear takes no space in the bag and
// works by itself or with the jump button, so both hands stay free: a jetpack flies while you shoot.
// Jetpacks, wingsuits, cloaks, boots, skates, magnets, shields and watches of every kind can be worn, and there are seven new pieces.
(function (G) {
  const V = THREE.Vector3, It = G.items, X = It.x, C = G.chars, $ = id => document.getElementById(id), _v = new V(), _o = new V(), _d = new V();
  const E = G.gear = { SLOTS: { head: 'Head', body: 'Body', back: 'Back', feet: 'Feet', belt: 'Belt', wrist: 'Wrist' } };
  // gadgets that already existed: where they go and what they do once worn
  const OLD = {
    jetpack: ['back', 'Hold jump in the air to fly'], wingsuit: ['back', 'Hold jump in the air to glide'], cloak: ['back', 'Stand still and you turn invisible'],
    spring: ['feet', 'Every jump is a huge leap'], dash: ['feet', 'Press jump in the air to dash'], skates: ['feet', 'You run much faster'],
    magnet: ['belt', 'Loot nearby flies to you'], shield: ['belt', 'A bubble protects you when you are badly hurt'],
    rewind: ['wrist', 'Saves you from dying once, then needs 90 seconds'], freeze: ['wrist', 'Freezes attackers close to you']
  };

  // ---------- seven new pieces in three qualities ----------
  // Shapes are in metres around the middle of the head, chest or back of a person. A is the main colour.
  const b = (sx, sy, sz, x, y, z, c, rx, ry, rz) => ['b', sx, sy, sz, x, y, z, c, rx, ry, rz], c = (r, l, x, y, z, q) => ['c', r, r, l, x, y, z, q], v = (r, l, x, y, z, q) => ['v', r, l, r, x, y, z, q], s = (x1, y1, z1, x, y, z, q) => ['s', x1, y1, z1, x, y, z, q], two = f => [...f(1), ...f(-1)];
  const NEW = [
    { n: 'Gas Mask', p: 'head', k: 'gas', hint: 'Poison gas does nothing to you', arm: [0.05, 0.1, 0.2], col: [0x3a3f3a, 0x2c3a52, 0xd8a93a], sh: [b(0.32, 0.2, 0.06, 0, -0.07, 0.2, 'A:4'), ...two(q => [c(0.066, 0.03, q * 0.085, 0.05, 0.205, 'k'), c(0.052, 0.036, q * 0.085, 0.05, 0.207, 'gl:7'), c(0.045, 0.07, q * 0.1, -0.12, 0.25, 'A:0')]), c(0.06, 0.1, 0, -0.1, 0.25, 'k'), c(0.045, 0.104, 0, -0.1, 0.253, 'm'), b(0.385, 0.045, 0.385, 0, 0.05, 0, 'k:5')] },
    { n: 'Steel Helmet', p: 'head', hint: 'You take less damage', arm: [0.12, 0.18, 0.28], col: [0x4e5b3a, 0x50565e, 0xe0b040], sh: [s(0.262, 0.2, 0.27, 0, 0.11, 0, 'A:2'), v(0.285, 0.022, 0, 0.09, 0.015, 'A:2'), ...two(q => [b(0.012, 0.24, 0.03, q * 0.19, -0.04, 0.05, 'le')]), b(0.39, 0.026, 0.03, 0, -0.165, 0.05, 'le')] },
    { n: 'Bulletproof Vest', p: 'body', hint: 'You take much less damage', arm: [0.25, 0.35, 0.45], col: [0x2d3b32, 0x23262c, 0xc8992e], sh: [...two(q => [b(0.46, 0.44, 0.055, 0, -0.01, q * 0.175, 'A:9'), b(0.05, 0.3, 0.34, q * 0.262, -0.07, 0, 'A:9'), b(0.1, 0.05, 0.36, q * 0.16, 0.245, 0, 'A:9')]), b(0.3, 0.16, 0.02, 0, 0.1, 0.21, 'k:4'), ...[-0.14, 0, 0.14].map(x => b(0.115, 0.13, 0.05, x, -0.12, 0.22, 'k:9')), ...[-0.14, 0, 0.14].map(x => b(0.117, 0.035, 0.056, x, -0.07, 0.221, 'A:9'))] },
    { n: 'Winter Coat', p: 'body', k: 'cold', hint: 'Blizzards cannot freeze you', arm: [0.05, 0.1, 0.2], col: [0x8a3a2a, 0x2a5578, 0xd9a441], sh: [...[-0.2, -0.06, 0.08, 0.2].map(y => b(0.575, 0.13, 0.365, 0, y, 0, 'A:9')), b(0.5, 0.5, 0.33, 0, -0.01, 0, 'A:9'), b(0.44, 0.1, 0.4, 0, 0.275, 0, 'wh:9'), b(0.6, 0.06, 0.39, 0, -0.28, 0, 'wh:9'), b(0.02, 0.48, 0.01, 0, 0, 0.187, 'm')] },
    { n: 'Raincoat', p: 'body', k: 'acid', hint: 'Acid rain runs off', arm: [0.05, 0.1, 0.2], col: [0xe3c341, 0x3f8f5a, 0xffa92e], sh: [b(0.56, 0.6, 0.35, 0, -0.03, 0, 'A:13'), b(0.61, 0.14, 0.4, 0, -0.29, 0, 'A:13'), b(0.4, 0.1, 0.38, 0, 0.28, -0.02, 'A:13'), b(0.565, 0.04, 0.356, 0, -0.1, 0, 'wh'), ...[0.15, 0.02, -0.18].map(y => s(0.018, 0.018, 0.01, 0.05, y, 0.178, 'k'))] },
    { n: 'Fire Suit', p: 'body', k: 'heat', hint: 'Lava and fire do not burn you', arm: [0.05, 0.1, 0.2], col: [0xa9aeb2, 0xc4561e, 0xe8bd4a], sh: [b(0.56, 0.6, 0.35, 0, -0.03, 0, 'A:9'), b(0.42, 0.1, 0.38, 0, 0.28, 0, 'A:9'), b(0.567, 0.05, 0.357, 0, 0.08, 0, 'y'), b(0.567, 0.05, 0.357, 0, -0.22, 0, 'y'), ...two(q => [b(0.05, 0.4, 0.36, q * 0.15, 0.06, 0, 'r:9')]), v(0.045, 0.2, 0.2, -0.05, 0.2, 'r')] },
    { n: 'Parachute', p: 'back', hint: 'Hold jump while you fall to float down', arm: [0.02, 0.05, 0.1], col: [0x3b5a3a, 0x2e6fb2, 0xe0a62e], sh: [b(0.36, 0.42, 0.15, 0, 0, 0, 'A:9'), b(0.3, 0.13, 0.05, 0, -0.1, -0.09, 'A:9'), b(0.37, 0.03, 0.156, 0, 0.08, 0, 'k:5'), ['c', 0.055, 0.055, 0.34, 0, 0.23, 0, 'le', 0, Math.PI / 2, 0], ...two(q => [b(0.04, 0.5, 0.03, q * 0.14, 0, 0.085, 'k:5')]), ['r', 0.03, 0.03, 0.2, 0.2, 0.1, 0, 'r']] }
  ];
  const TIER = [['', 1, ''], ['Reinforced ', 3, 'Reinforced.'], ['Golden ', 4, 'The best quality there is.']];
  E.first = It.ITEMS.length; const byRar = [[], [], [], [], [], [], []];
  for (const q of NEW) {
    const base = { n: q.n, c: 'x', g: 'wear', d: q.hint + '.', rate: 1, sh: q.sh };
    TIER.forEach(([pre, rar, d], i) => {
      const it = { id: It.ITEMS.length, b: base, m: { n: pre.trim() || 'Standard', k: 'none', col: '#c8c8c8', t: 0, d }, bi: -1, mi: 0, name: pre + q.n, dmg: 0, rate: 1, kb: 0, ammo: 0, rar, v: 1, extra: [], sp: [], col: new THREE.Color(q.col[i]), pal: { A: q.col[i] }, gear: { p: q.p, k: q.k, hint: q.hint, arm: q.arm[i] } };
      It.ITEMS.push(it); X.BYR[rar].push(it.id);
    });
  }
  It.count = It.ITEMS.length;
  for (const it of It.ITEMS) if (it.rar < 6 && (it.gear || OLD[it.b.g])) byRar[it.rar].push(it.id);
  // among so many items these would hardly ever turn up, so every twelfth find is something to wear
  const any = It.randomItem; It.randomItem = function (rng, minR) {
    const f = rng || Math.random; if (f() > 0.085) return any(rng, minR);
    const W = [40, 28, 17, 9, 4.5, 1.5]; let t = 0, r = -1; for (let i = minR || 0; i < 6; i++) if (byRar[i].length) t += W[i];
    let x = f() * t; for (let i = minR || 0; i < 6; i++) if (byRar[i].length) { r = i; x -= W[i]; if (x <= 0) break; }
    if (r < 0) return any(rng, minR); const a = byRar[r]; return a[Math.floor(f() * a.length)];
  };
  It.GX.wear = (c, sl, o, d, local) => { if (local) E.wear(c, sl); };
  const pct = it => Math.round(it.gear.arm * 100) + '% less damage';
  const desc = It.describe; It.describe = id => { const q = desc(id), it = It.ITEMS[id], p = E.slotOf(id); return p ? { d: q.d, s: [it.gear ? pct(it) : q.s, 'Wear it: ' + E.SLOTS[p].toLowerCase()].filter(Boolean).join(' · ') } : q; };

  // ---------- putting on and taking off ----------
  const worn = c => c.worn || (c.worn = {}), feed = t => G.ui.feed(t);
  E.slotOf = id => { const it = It.ITEMS[id]; return !it ? null : it.gear ? it.gear.p : OLD[it.b.g] ? OLD[it.b.g][0] : null; };
  E.hint = id => { const it = It.ITEMS[id]; return it.gear ? it.gear.hint : OLD[it.b.g][1]; };
  E.list = c => c.worn ? Object.values(c.worn) : [];
  E.ids = c => c.kind === 'remote' ? c.wornIds || [] : E.list(c).map(q => q.id);
  E.wear = function (c, sl) {
    const p = E.slotOf(sl.id), W = worn(c), old = W[p]; if (!p || !c.inv.includes(sl)) return; It.removeSlot(c, sl); W[p] = sl; if (old) c.inv.push(old);
    G.sfx('flap', c.pts[1], 0.6, 1.4); if (c === G.player) { feed('You wear the ' + It.ITEMS[sl.id].name + '. ' + E.hint(sl.id) + '.'); paint(); }
  };
  E.off = function (c, p) {
    const W = worn(c), sl = W[p]; if (!sl) return; if (c.inv.length >= It.SLOTS) { if (c === G.player) feed('Your bag is full'); return; }
    delete W[p]; c.inv.push(sl); G.sfx('flap', c.pts[1], 0.5, 0.9); paint();
  };

  // ---------- what it does ----------
  E.proof = (c, k) => { if (c.worn) for (const p in c.worn) { const g = It.ITEMS[c.worn[p].id].gear; if (g && g.k === k) return true; } return false; };
  // damage on its way to somebody who wears something. The waits belong to the person, so taking a watch off and on does not help.
  E.guard = function (c, dmg, src) {
    if (!c.worn) return dmg; let a = 0; for (const q of E.list(c)) { const g = It.ITEMS[q.id].gear; if (g) a += g.arm; } dmg *= 1 - Math.min(0.6, a);
    const w = c.worn.wrist, g = w && It.ITEMS[w.id].b.g;
    if (g === 'freeze' && src && src !== c && dmg > 2 && !(c.iceT > G.time) && src.pos && src.pos.distanceTo(c.pos) < 9) { c.iceT = G.time + 15; for (const q of C.list) if (q !== c && !q.dead && !q.removed && q.kind !== 'remote' && C.hostile(c, q) && q.pos.distanceTo(c.pos) < 8) { q.st.frozen = 2.5; G.fx.puff(q.pts[1], 0xdff6ff, 6); } G.fx.ring(c.pts[1], 8, 0xbfefff, 0.5); G.sfx('zap', c.pos, 0.7, 2); }
    if (g === 'rewind' && dmg >= c.hp && !(c.backT > G.time)) { c.backT = G.time + 90; c.hp = Math.max(c.hp, c.maxHp / 2); c.spawnProt = Math.max(c.spawnProt || 0, 2); c.st.burn = c.st.poison = 0; G.fx.sparkle(c.pts[1], 1.2, 0x8ff0ff, 40); G.fx.ring(c.pts[1], 4, 0x8ff0ff, 0.5); G.sfx('weird', c.pos, 0.9); if (c === G.player) feed('Your watch turned back time. It needs 90 seconds now.'); return 0; }
    return dmg;
  };
  const sent = (c, q, held) => { if (!G.net || (held && G.time - (q.netT || 0) < 0.1)) return; q.netT = G.time; G.net.send({ t: 'use', i: q.id, o: X.arr(_o), d: X.arr(_d), h: held ? 1 : undefined, s: 1, w: 1, f: c.kind === 'bot' ? c.id : undefined }); };
  E.tick = function (c, dt) {
    if (!c.worn) return; c.chute = false; const off = c.dead || c.rag || c.car || c.climb, me = c === G.player, air = !c.onGround && c.air > 0.25 && !off, jump = air && c.jumpHeld && !(me && G.input.typing);
    for (const p in c.worn) {
      const q = c.worn[p], it = It.ITEMS[q.id], g = it.gear ? it.gear.k || it.b.n : it.b.g; if (q.cd > 0) q.cd -= dt;
      if (g === 'jetpack' && q.fuel < 1 && !jump) q.fuel = Math.min(1, q.fuel + dt * (c.onGround ? 0.3 : 0.06));
      if (off) continue; _o.copy(c.pts[1]); _d.set(Math.sin(c.yaw), 0, Math.cos(c.yaw));
      switch (g) {
        case 'jetpack': case 'wingsuit': if (jump) { It.gadget(c, q, _o, _d, true, false, true, dt); sent(c, q, true); } break;
        case 'Parachute': if (jump && c.vel.y < -2) { c.chute = true; c.vel.y = G.damp(c.vel.y, -3.6, 7, dt); c.vel.x += _d.x * 5 * dt; c.vel.z += _d.z * 5 * dt; } break;
        case 'dash': if (air && c.wantJump && q.cd <= 0) { q.cd = 1.2; It.GX.dash(c, q, _o, _d, true, it, () => { }); sent(c, q); } break;
        case 'spring': c.st.spring = Math.max(c.st.spring || 0, 0.15); break;
        case 'skates': c.st.fast = Math.max(c.st.fast || 0, 0.15); if (c.onGround && c.anim.spd > 5 && Math.random() < dt * 12) G.fx.spark(_v.copy(c.pos).setY(c.pos.y + 0.08), 2, it.col.getHex(), 3); break;
        case 'cloak': { const busy = Math.hypot(c.vel.x, c.vel.z) > 0.6 || c.act || (me && G.input.fire) || (c.wa && c.wa.last != null && G.time - c.wa.last < 1); q.still = busy ? 0 : (q.still || 0) + dt; if (q.still > 1.2) { if (!(c.st.invis > 0)) G.fx.smoke(c.pts[1], 5, 0.9, 0x3c1f4f); c.st.invis = Math.max(c.st.invis || 0, 0.25); } break; }
        case 'magnet': for (const k of G.world.pickups) { if (!k.act || k.shop || k.age < 3) continue; const x = k.p.x - c.pos.x, z = k.p.z - c.pos.z, d = x * x + z * z; if (d < 81 && d > 1.4 && Math.abs(k.p.y - c.pos.y) < 4) k.mag = new V(c.pos.x, c.pos.y + 0.6, c.pos.z); } break;
        case 'shield': if (c.hp < c.maxHp * 0.4 && !(c.bubT > G.time)) { c.bubT = G.time + 45; c.st.shield = Math.max(c.st.shield || 0, 5); G.sfx('heal', c.pts[1], 0.8, 0.5); if (me) feed('Your shield switched itself on'); } break;
        case 'heat': c.st.burn = 0; break;
      }
    }
  };
  // for the line under the health bar: only what runs empty or has to wait
  E.status = c => E.list(c).map(q => { const it = It.ITEMS[q.id], g = it.b.g, w = g === 'shield' ? c.bubT : g === 'rewind' ? c.backT : g === 'freeze' ? c.iceT : 0; return g === 'jetpack' ? 'Fuel ' + Math.round(q.fuel * 100) + '%' : w > G.time ? { shield: 'Shield in ', rewind: 'Rewind in ', freeze: 'Freeze in ' }[g] + Math.ceil(w - G.time) + 's' : ''; }).filter(Boolean);

  // ---------- how it looks ----------
  const _m = new THREE.Matrix4(), _t = new THREE.Matrix4(), dn = new V(), RX = new THREE.Matrix4().makeRotationX(Math.PI / 2);
  const at = (x, y, z, p, k) => _m.makeBasis(x, y, z).scale(_v.set(k, k, k)).setPosition(p);
  let dome = null;
  // the feet of a person are big blocks, so worn boots get their own shape in the colour of the item
  const FEET = new Map(), HP = Math.PI / 2, COL = { spring: 0x3f9a55, dash: 0x7b3fc4, skates: 0xc4362e };
  const BOOT = [b(0.2, 0.1, 0.33, 0, 0.035, 0, 'A:9'), b(0.205, 0.2, 0.225, 0, 0.15, -0.045, 'A:9'), b(0.212, 0.03, 0.232, 0, 0.245, -0.045, 'wh:9'), b(0.212, 0.06, 0.345, 0, -0.04, 0, 'k'), ...[0, 1, 2].map(i => b(0.1, 0.014, 0.012, 0, 0.1 + i * 0.045, 0.071, 'wh'))];
  const EXTRA = { spring: [...[0, 1].map(i => ['r', 0.12, 0.12, 0.1, 0, -0.03 - i * 0.03, 0, 'm', HP, 0, 0])], dash: two(q => [['c', 0.028, 0.028, 0.13, q * 0.12, 0.13, -0.1, 'm', HP, 0, 0], ['c', 0.02, 0.02, 0.135, q * 0.12, 0.13, -0.1, 'gl', HP, 0, 0]]), skates: [-0.12, -0.04, 0.04, 0.12].map(z => ['c', 0.035, 0.035, 0.226, 0, -0.045, z, 'y', 0, HP, 0]) };
  const boots = id => { const it = It.ITEMS[id], g = it.b.g, plain = !it.m || it.m.k === 'none' || !it.col, k = g + (plain ? '' : it.col.getHexString()); let a = FEET.get(k); if (!a) { const h = plain ? COL[g] : it.col.getHex(); a = G.look.make(BOOT.concat(EXTRA[g]), { pal: { A: h }, m: { n: 'Standard', k: 'none' }, b: { n: 'Boots' }, col: new THREE.Color(h) }); FEET.set(k, a); } return a; };
  const canopy = () => dome || (dome = G.look.make([['s', 1.5, 0.62, 1.5, 0, 2.9, 0, 'A:9'], ['s', 1.515, 0.2, 1.515, 0, 2.78, 0, 'wh:9'], ...[[1, 1], [1, -1], [-1, 1], [-1, -1]].map(([i, j]) => ['b', 0.014, 2.1, 0.014, i * 0.55, 1.65, j * 0.55, 'k:5', j * 0.42, 0, -i * 0.42])], { pal: { A: 0xd9472b }, m: { n: 'Standard', k: 'none' }, b: { n: 'Parachute' }, col: new THREE.Color(0xd9472b) }));
  // x, y, z are the directions of the chest; hx, hy, hz and hc those of the head and its middle
  E.draw = function (c, P, x, y, z, hx, hy, hz, hc, hs) {
    const L = E.ids(c); if (!L.length) return; const s = c.scale; if (P[1].distanceToSquared(G.camera.position) > (G.quality > 0 ? 6400 : 1600) * s * s) return;
    for (const id of L) {
      const it = It.ITEMS[id], g = it.gear, p = E.slotOf(id); if (!p) continue; const k = it.b.g, a = G.look.of(id), mid = m => g ? m : m.multiply(_t.makeTranslation(-a.ctr.x, -a.ctr.y, -a.ctr.z));
      if (p === 'head') G.look.wear(id, at(hx, hy, hz, hc, hs / 0.36));
      else if (p === 'body') G.look.wear(id, at(x, y, z, _o.copy(P[2]).addScaledVector(y, 0.36 * s), s));
      else if (p === 'back') {
        const f = k === 'jetpack' ? 0.26 : g ? 0.225 : 0.18; at(x, y, z, _o.copy(P[2]).addScaledVector(y, (k === 'cloak' ? 0.3 : 0.38) * s).addScaledVector(z, -f * s), s * (g ? 1 : k === 'jetpack' ? 1.25 : k === 'cloak' ? 2 : 1.5)); if (k === 'wingsuit') _m.multiply(RX); G.look.wear(id, mid(_m));
        if (it.b.n === 'Parachute' && (c.chute || (c.kind === 'remote' && c.air > 1 && c.vel.y < -1.5 && c.vel.y > -5))) { _d.set(Math.cos(c.yaw), 0, -Math.sin(c.yaw)); dn.set(Math.sin(c.yaw), 0, Math.cos(c.yaw)); G.look.wear(canopy(), at(_d, G.UP, dn, P[1], s)); }
      } else if (p === 'feet') { for (const [knee, foot] of [[7, 8], [9, 10]]) { dn.subVectors(P[knee], P[foot]).normalize(); _d.crossVectors(x, dn).normalize(); G.look.wear(boots(id), at(x, dn, _d, _o.copy(P[foot]).addScaledVector(_d, 0.05 * s), s)); } }
      else if (p === 'belt') G.look.wear(id, mid(at(x, y, z, _o.copy(P[2]).addScaledVector(x, -0.27 * s).addScaledVector(y, 0.12 * s).addScaledVector(z, 0.06 * s), s * 0.85)));
      else { dn.subVectors(P[3], P[4]).normalize(); _d.crossVectors(x, dn).normalize(); G.look.wear(id, mid(at(x, dn, _d, _o.copy(P[4]).addScaledVector(dn, 0.06 * s), s * 0.8))); }
    }
  };

  // ---------- the panel ----------
  let sure = '', sureT = 0;
  const row = (id, act, label) => { const it = It.ITEMS[id]; return `<div class="er"><p><b style="color:${It.RAR[it.rar].c}">${G.esc(it.name)}</b><small>${E.SLOTS[E.slotOf(id)]} · ${E.hint(id)}${it.gear ? ' · ' + pct(it) : ''}</small></p><button data-g="${act}">${label}</button></div>`; };
  function paint() {
    if ($('pgear').hidden) return; const p = G.player, W = worn(p), bag = p.inv.map((s, i) => [s, i]).filter(q => E.slotOf(q[0].id));
    $('gearb').innerHTML = '<h4>You wear</h4>' + (Object.keys(W).map(k => row(W[k].id, 'off:' + k, 'Take off')).join('') || '<p class="en">Nothing yet. Jetpacks, boots, coats, helmets and watches can be worn. Worn things take no space in your bag.</p>') +
      '<h4 style="margin-top:14px">In your bag</h4>' + (bag.map(([s, i]) => row(s.id, 'on:' + i + ':' + s.id, 'Wear')).join('') || '<p class="en">Nothing to wear in your bag.</p>') +
      `<h4 style="margin-top:18px">Saved progress</h4><p class="en">Your items, money, house and score are saved on this device by themselves.</p><div class="row"><button data-g="starter">${sure === 'starter' ? 'Click again to delete your items' : 'Starter set instead of my items'}</button><button data-g="wipe">${sure === 'wipe' ? 'Click again to delete everything' : 'Reset all progress'}</button></div>`;
  }
  E.menu = function () { if (!G.player || G.player.dead) return; sure = ''; G.ui.toggle('pgear'); paint(); };
  // P: put on what is in the hand, otherwise open the list
  E.key = function () { const p = G.player; if (!p || p.dead) return; const s = p.inv[p.sel]; if (s && E.slotOf(s.id) && $('pgear').hidden) E.wear(p, s); else E.menu(); };
  addEventListener('load', () => $('pgear').addEventListener('click', e => {
    const q = e.target.closest('[data-g]'), p = G.player; if (!q || !p || p.dead) return; const [k, x, id] = q.dataset.g.split(':');
    if (k === 'off') E.off(p, x); else if (k === 'on') { const s = p.inv[x]; if (s && s.id === +id) E.wear(p, s); }
    else if (sure === k && Date.now() - sureT < 6000) { sure = ''; G.save[k](); } else { sure = k; sureT = Date.now(); }
    paint();
  }));
})(window.G);
