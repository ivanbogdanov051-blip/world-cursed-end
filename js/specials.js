'use strict';
// Extra attacks for strong items: Rare has one, Epic two, Legendary and Mythic three, the last one being an ultimate.
// Which ones an item gets depends only on its number, so every player sees the same attacks.
(function (G) {
  const V = THREE.Vector3, It = G.items, X = It.x, { hitChar, hitWorld, hitscan, shot, PDEF, around, freeze, rush } = X;
  const _v = new V(), _w = new V(), _hc = {}, TAU = Math.PI * 2, NONE = It.MODS[0];
  It.KEYS = [['KeyZ', 'Z'], ['KeyX', 'X'], ['KeyN', 'N']];

  // ---------- helpers ----------
  const power = it => G.clamp((it.dmg || 30) * (it.b.pel || 1) * Math.sqrt(it.rate || 1), 22, 80) * (1 + Math.max(0, it.rar - 2) * 0.12);
  const sub = (it, dmg, kb, b, o) => Object.assign({}, it, { dmg, kb, calm: 1, trait: null, m: it.m.k === 'split' ? NONE : it.m, b: Object.assign({}, it.b, b) }, o);
  const facing = c => new V(Math.sin(c.yaw) * Math.cos(c.pitch || 0), Math.sin(c.pitch || 0), Math.cos(c.yaw) * Math.cos(c.pitch || 0));
  // follows where the owner looks, keeping the small correction from the hand to the crosshair
  const track = (c, d) => { const off = d.clone().sub(facing(c)); if (off.lengthSq() > 0.3) off.set(0, 0, 0); return () => facing(c).add(off).normalize(); };
  const turned = (d, a) => new V(d.x * Math.cos(a) + d.z * Math.sin(a), d.y, d.z * Math.cos(a) - d.x * Math.sin(a));
  const hand = c => c.pts[6].clone();
  const ok = c => !c.removed && !c.dead;
  const move = (c, k) => { if (c.kind !== 'remote') G.chars.act(c, k, () => { }); };
  function target(c, o, d, max) { G.world.raycast(o, d, max, X.rc); const t = X.rc.t, p = X.rc.point.clone(), h = G.chars.rayChars(o, d, t, c, _hc); if (h) p.copy(o).addScaledVector(d, h.t); p.y = Math.max(0.1, p.y); return p; }
  const fx = (it, p, n, r) => { G.fx.sparkle(p, r || 1, it.col.getHex(), n || 20); };
  const mod = (c, it, p, t, d, pw) => It.applyMod(it.m.k, it, c, p, t, d || null, pw || 1);

  // ---------- projectiles only the specials use ----------
  const arc = []; for (let i = 0; i < 7; i++) { const a = (i - 3) * 0.3; arc.push(['b', 0.34, 0.04, 0.17 - Math.abs(i - 3) * 0.035, Math.sin(a) * 0.95, 0, Math.cos(a) * 0.95 - 0.95, i % 2 ? 'e' : 'a', 0, a]); }
  Object.assign(PDEF, { wave: { g: 0, life: 0.85, r: 0.6, s: 0, c: 0xffffff, nob: 1, look: arc } });
  It.PX.wave = (pj, p, nrm, hc, t, dir) => { if (t) { const h = pj.hit || (pj.hit = new Set()); if (!h.has(t)) { h.add(t); hitChar(pj.owner, pj.it, t, p, dir, hc.i); } return 'keep'; } hitWorld(pj.owner, pj.it, p, X.rc.col, dir); G.world.damageArea(p, 2, pj.it.dmg, p, pj.owner); return true; };
  It.PU.wave = pj => { const s = G.clamp(pj.age * 8 + 0.4, 0, 1.4); pj.opt.big = s; if (Math.random() < 0.8) G.fx.trail(_v.copy(pj.p).add(_w.set((Math.random() - 0.5) * 1.6, 0, (Math.random() - 0.5) * 1.6)), pj.it.col.getHex(), 0.2, 0.25); return false; };

  // ---------- the attacks: n name, d text, cd seconds, r distance a bot uses it at ----------
  // run(c owner, it item, o start, d direction, R random numbers (same for everyone), pw power, local: decided on this computer)
  const SP = It.SP = {
    // guns
    fan: { n: 'Fan shot', d: 'Nine shots spread wide.', cd: 5, r: [0, 22], run: (c, it, o, d, R, pw) => { const q = sub(it, Math.min(it.dmg, pw * 2.6 / 9), it.kb, { pel: 1, twin: 0 }); for (let i = -4; i < 5; i++) shot(c, q, turned(d, i * 0.11), R); G.sfx('heavy', hand(c), 0.8, 0.8); } },
    over: { n: 'Charged beam', d: 'Charges up, then pierces everything.', cd: 7, r: [6, 60], run: (c, it, o, d, R, pw) => {
      const aim = track(c, d); G.sfx('servo', hand(c), 0.9, 1.6); for (let i = 0; i < 6; i++) It.after(i * 0.07, () => ok(c) && G.fx.sparkle(c.pts[6], 0.3, it.col.getHex(), 5));
      It.after(0.45, () => { if (!ok(c)) return; const dir = aim(), e = hitscan(c, sub(it, pw * 1.9, 18, { beam: 1, pierce: 1, rng: 160, bld: 1 }), hand(c), dir); G.sfx('laser', c.pts[6], 1.3, 0.5); G.fx.flash(hand(c), it.col.getHex(), 8, 18, 0.2); G.fx.explode(e.clone(), 3, pw * 0.7, c, { color: it.col.getHex(), safe: true }); if (c === G.player) G.game.recoil(0.08); });
    } },
    nade: { n: 'Under-barrel grenade', d: 'One grenade on the side.', cd: 5, r: [9, 30], run: (c, it, o, d, R, pw) => { const v = d.clone().multiplyScalar(26); v.y += 2; It.proj('grenade', hand(c), v, c, sub(it, pw * 1.5, 8, { proj: 'grenade', r: 4.5 })); G.sfx('heavy', hand(c), 0.8, 1.3); } },
    swarm: { n: 'Rocket swarm', d: 'Six small rockets that find their own targets.', cd: 9, r: [8, 45], run: (c, it, o, d, R, pw) => { const q = sub(it, pw * 0.8, 6, { proj: 'firework', r: 2.6, n: 'x' }, { trait: 'homing' }); for (let i = 0; i < 6; i++) { const a = R() - 0.5, b = R(); It.after(i * 0.09, () => { if (!ok(c)) return; const v = turned(d, a * 0.9).multiplyScalar(30); v.y += 4 + b * 5; It.proj('firework', hand(c), v, c, q, { safe: true }); G.sfx('whoosh', c.pts[6], 0.5, 1.4); }); } } },
    ringb: { n: 'Bullet ring', d: 'Fires in every direction at once.', cd: 7, r: [0, 10], run: (c, it, o, d, R, pw) => { const q = sub(it, Math.min(it.dmg, pw * 2.2 / 16) * 1.4, it.kb + 3, { pel: 1, twin: 0 }); move(c, 'whirl'); for (let i = 0; i < 16; i++) It.after(i * 0.022, () => { if (!ok(c)) return; const a = i / 16 * TAU; shot(c, q, turned(new V(0, 0.01, 1), a), R); }); } },
    storm: { n: 'Bullet storm', d: 'Eighteen shots in one second.', cd: 8, r: [5, 30], run: (c, it, o, d, R, pw) => { const aim = track(c, d), q = sub(it, Math.min(it.dmg, pw * 3.2 / 18), it.kb, { pel: 1, twin: 0 }); for (let i = 0; i < 18; i++) { const a = (R() - 0.5) * 0.09, b = (R() - 0.5) * 0.06; It.after(i * 0.055, () => { if (!ok(c) || c.rag) return; const dir = turned(aim(), a); dir.y += b; shot(c, q, dir.normalize(), R); }); } } },
    bjump: { n: 'Blast jump', d: 'An explosion at your feet that throws you upwards.', cd: 5, r: [0, 5], run: (c, it, o, d, R, pw, local) => { const p = c.pos.clone().setY(c.pos.y + 0.3); G.fx.explode(p, 4, pw, c, { color: it.col.getHex(), safe: true }); mod(c, it, p, null, d); if (local) { c.vel.set(d.x * 9, 17 * G.mods.jump, d.z * 9); c.onGround = false; c.st.spring = Math.max(c.st.spring || 0, 3); } } },
    // melee
    whirl: { n: 'Whirlwind', d: 'Spins round and hits everyone close by.', cd: 4.5, r: [0, 3], run: (c, it, o, d, R, pw) => { move(c, 'whirl'); G.sfx('whoosh', c.pos, 0.9); for (let k = 0; k < 3; k++) It.after(0.12 + k * 0.17, () => { if (!ok(c)) return; G.sfx('swing', c.pts[6], 0.8, 0.8 + k * 0.15); G.fx.ring(c.pos.clone().setY(c.pos.y + 1), 3.2, it.col.getHex(), 0.25); const q = sub(it, pw * 0.5, k === 2 ? 15 : 3, {}); around(c.pts[1], 3.3 * c.scale, c, t => { _v.subVectors(t.pts[1], c.pts[1]).setY(0).normalize(); hitChar(c, q, t, t.pts[1].clone(), _v.clone(), 1); }); G.phys.impulse(c.pts[1].clone(), 3.4, 9, 2); }); } },
    smash: { n: 'Ground smash', d: 'Leaps and cracks the ground open.', cd: 6, r: [0, 4.5], run: (c, it, o, d, R, pw, local) => { if (local) { c.vel.x = Math.sin(c.yaw) * 7; c.vel.z = Math.cos(c.yaw) * 7; } It.act(c, 'smash', a => { const p = new V(a.pos.x + Math.sin(a.yaw) * 1.2, a.pos.y + 0.1, a.pos.z + Math.cos(a.yaw) * 1.2); G.fx.ring(p, 8, it.col.getHex(), 0.5); G.fx.dust(p, 18, 2.2); G.fx.scorch(p, 2); G.sfx('bigboom', p, 0.9, 1.2); G.fx.shake(0.4 * G.clamp(1 - p.distanceTo(G.camera.position) / 40, 0, 1)); G.chars.areaHit(p, 6, pw * 1.5, a, 17, true, true); G.phys.impulse(p, 6, 16, 8); G.world.damageArea(p, 4, pw * 1.6, p, a); mod(a, it, p, null, null, 1.2); }); } },
    dash: { n: 'Dash strike', d: 'Charges forward through everyone.', cd: 4, r: [3, 10], run: (c, it, o, d, R, pw, local) => { move(c, 'stab'); rush(c, it, local, 30, pw * 1.05, 12); } },
    wave: { n: 'Blade wave', d: 'Sends a cutting wave forward.', cd: 5, r: [3, 20], run: (c, it, o, d, R, pw) => { It.act(c, 'swing2', a => { const p = a.pts[1].clone(); p.y -= 0.1; It.proj('wave', p, It.reaim(a, o, d, p).multiplyScalar(30), a, sub(it, pw * 1.15, 10, { bld: 0.6 })); G.sfx('laser', p, 0.7, 0.6); }); } },
    toss: { n: 'Boomerang throw', d: 'Throws the weapon, and it flies back.', cd: 5, r: [4, 17], run: (c, it, o, d, R, pw) => { It.act(c, 'throw', a => { a.tossT = G.time + 1.3; It.proj('boomer', hand(a), It.reaim(a, o, d, hand(a)).multiplyScalar(28), a, sub(it, pw * 0.95, 9, { proj: 'toss' }), { free: 1, big: 1.15 }); G.sfx('swing', a.pts[6], 0.8, 0.7); }); } },
    upper: { n: 'Sky launcher', d: 'Knocks people in front high into the air.', cd: 4.5, r: [0, 2.8], run: (c, it, o, d, R, pw) => { It.act(c, 'uppercut', a => { const q = sub(it, pw * 0.9, 2, {}); let n = 0; for (const { o: t } of G.chars.frontTargets(a, 3, false).slice(0, 4)) { if (t.kind === 'remote') continue; n++; hitChar(a, q, t, t.pts[1].clone(), facing(a), 1); G.chars.push(t, _v.set(Math.sin(a.yaw) * 4, 22, Math.cos(a.yaw) * 4), true, 3); G.fx.ring(t.pos, 2.5, it.col.getHex(), 0.4); } G.sfx(n ? 'punch' : 'swing', a.pts[6], 1, 0.7); fx(it, a.pts[6], 16, 0.6); }); } },
    // throwables
    triple: { n: 'Triple throw', d: 'Three at once.', cd: 6, r: [8, 25], run: (c, it, o, d) => { It.act(c, 'throw', a => { const e = It.reaim(a, o, d, hand(a)); for (let i = -1; i < 2; i++) { const v = turned(e, i * 0.14).multiplyScalar(it.b.ps); v.y += it.b.up == null ? 3.5 : it.b.up; It.proj(it.b.proj, hand(a), v, a, it, { free: 1 }); } G.sfx('swing', a.pts[6], 0.8); }); } },
    rain: { n: 'Rain', d: 'Six of them fall where you aim.', cd: 9, r: [9, 40], run: (c, it, o, d, R) => { const p = target(c, o, d, 70); move(c, 'cast'); G.fx.ring(p, 6, it.col.getHex(), 1); G.sfx('beep', p, 0.8, 0.8); const q = sub(it, it.dmg * 0.7, it.kb, {}); for (let i = 0; i < 6; i++) { const a = R() * TAU, s = R() * 5; It.after(0.5 + i * 0.12, () => It.proj(it.b.proj, new V(p.x + Math.cos(a) * s, p.y + 16, p.z + Math.sin(a) * s), new V(0, -14, 0), c, q, { free: 1 })); } } },
    big: { n: 'Giant throw', d: 'The same thing, three times the size.', cd: 8, r: [10, 25], run: (c, it, o, d) => { It.act(c, 'throw', a => { const v = d.clone().multiplyScalar(it.b.ps * 0.9); v.y += 4; const pj = It.proj(it.b.proj, hand(a), v, a, sub(it, it.dmg * 1.8, (it.kb || 4) * 2, { r: (it.b.r || 3) * 1.4 }), { free: 1, big: 3 }); pj.r *= 2; pj.s *= 2; G.sfx('heavy', a.pts[6], 0.7, 0.7); }); } },
    // gadgets
    nova: { n: 'Nova', d: 'Pushes everyone away from you.', cd: 6, r: [0, 5], run: (c, it, o, d, R, pw) => { move(c, 'cast'); const p = c.pts[1].clone(); G.fx.ring(p, 9, it.col.getHex(), 0.45); fx(it, p, 40, 1.5); G.sfx('whoosh', p, 1, 0.7); G.chars.areaHit(p, 7, 18, c, 18, true, true); G.phys.impulse(p, 7, 20, 6); G.world.breakGlass(p.x, p.y, p.z, 6); mod(c, it, p, null, d); } },
    blink: { n: 'Blink', d: 'Jumps twelve metres forward in an instant.', cd: 4, r: [8, 30], run: (c, it, o, d, R, pw, local) => { const p = c.pts[1].clone(), dir = new V(d.x, 0, d.z).normalize(); G.world.raycast(p, dir, 12, X.rc, true); const s = Math.max(0, Math.min(12, X.rc.t) - 0.7); fx(it, p, 24); for (let i = 1; i < s; i += 1.2) G.fx.trail(_v.copy(p).addScaledVector(dir, i), it.col.getHex(), 0.5, 0.4); if (local) It.moveChar(c, c.pos.clone().addScaledVector(dir, s)); fx(it, p.clone().addScaledVector(dir, s), 24); G.sfx('zap', p, 0.8, 1.8); } },
    aura: { n: 'Guardian aura', d: 'Shields you for three seconds and heals.', cd: 12, r: [0, 30], run: (c, it, o, d, R, pw, local) => { move(c, 'cast'); if (local) { c.st.shield = Math.max(c.st.shield || 0, 3); G.chars.heal(c, 35); } G.fx.ring(c.pts[1], 3, it.col.getHex(), 0.5); fx(it, c.pts[1], 30, 1); G.sfx('heal', c.pts[1], 0.9); } },
    // ultimates
    meteor: { n: 'Meteor shower', u: 1, d: 'Seven burning rocks fall where you aim.', cd: 24, r: [10, 60], run: (c, it, o, d, R, pw) => { const p = target(c, o, d, 110); move(c, 'cast'); G.fx.ring(p, 9, 0xff6a20, 1.2); G.sfx('alarm', p, 0.7, 0.8); for (let i = 0; i < 7; i++) { const a = R() * TAU, s = i ? 2 + R() * 6 : 0; It.after(0.7 + i * 0.2, () => It.proj('meteor', new V(p.x + Math.cos(a) * s - 12, p.y + 42, p.z + Math.sin(a) * s), new V(10, -34, 0), c, null, { r: 4.5, dmg: pw * 0.85 })); } } },
    lstorm: { n: 'Thunderstorm', u: 1, d: 'Nine lightning strikes around the spot you aim at.', cd: 22, r: [8, 60], run: (c, it, o, d, R, pw) => { const p = target(c, o, d, 90); move(c, 'cast'); G.fx.ring(p, 9, 0xa0c0ff, 1.2); G.fx.smoke(p.clone().setY(p.y + 14), 14, 6, 0x3a4250); for (let i = 0; i < 9; i++) { const a = R() * TAU, s = i ? R() * 7 : 0, q = new V(p.x + Math.cos(a) * s, p.y, p.z + Math.sin(a) * s); It.after(0.5 + i * 0.2, () => { const n = G.chars.nearest(q, 3.5, t => t !== c && !t.dead); It.lightning(n ? n.pos.clone() : q, c, pw * 0.7); }); } } },
    hole: { n: 'Black hole', u: 1, d: 'Swallows everything near the spot you aim at, then bursts.', cd: 24, r: [12, 50], run: (c, it, o, d, R, pw) => { const p = target(c, o, d, 60); p.y += 2; move(c, 'cast'); It.deploy('sing', p, c, it, { t: 4, r: 13 }); G.sfx('weird', p, 1.2, 0.5); It.after(4, () => G.fx.explode(p, 6, pw * 1.3, c, { color: 0xb07cff, safe: true })); } },
    deep: { n: 'Deep freeze', u: 1, d: 'Everything within fourteen metres turns to ice.', cd: 22, r: [0, 11], run: (c, it, o, d, R, pw) => { It.act(c, 'smash', a => { const p = a.pts[1].clone(); for (let i = 1; i < 4; i++) It.after(i * 0.08, () => G.fx.ring(p, i * 5, 0xbfefff, 0.6)); G.fx.puff(p, 0xeafaff, 50, 0.5); G.sfx('glass', p, 1.2, 0.6); G.sfx('wind', p, 1); G.chars.areaHit(p, 14, pw, a, 2, false, true); freeze(p, 14, a, 3.5); G.world.breakGlass(p.x, p.y, p.z, 12); }); } },
    breath: { n: 'Dragon breath', u: 1, d: 'Two seconds of fire wherever you look.', cd: 20, r: [0, 12], run: (c, it, o, d, R, pw) => { const q = sub(it, pw * 0.07, 1, { proj: 'flame' }, { m: NONE }); G.sfx('roar', c.pts[0], 1.2, 0.7); for (let i = 0; i < 44; i++) { const a = (R() - 0.5) * 0.28, b = (R() - 0.5) * 0.16, s = 20 + R() * 8; It.after(i * 0.045, () => { if (!ok(c)) return; const v = turned(facing(c), a); v.y += b; It.proj('flame', c.pts[0].clone().addScaledVector(v, 0.5), v.multiplyScalar(s), c, q); if (i % 5 === 0) G.sfx('flame', c.pts[0], 0.7); }); } } },
    blades: { n: 'Blade storm', u: 1, d: 'Three rounds of cutting waves in all directions.', cd: 20, r: [0, 12], run: (c, it, o, d, R, pw) => { const q = sub(it, pw * 0.75, 9, { bld: 0.5 }); for (let k = 0; k < 3; k++) It.after(k * 0.32, () => { if (!ok(c)) return; move(c, 'whirl'); G.sfx('laser', c.pts[1], 0.8, 0.6 + k * 0.15); for (let i = 0; i < 8; i++) It.proj('wave', c.pts[1].clone(), turned(new V(0, 0, 1), c.yaw + (i + k / 3) / 8 * TAU).multiplyScalar(24), c, q); }); } },
    quake: { n: 'Earthquake', u: 1, d: 'Three shockwaves that shake buildings apart.', cd: 24, r: [0, 10], run: (c, it, o, d, R, pw) => { It.act(c, 'smash', a => { const p = a.pos.clone().setY(a.pos.y + 0.2); for (let i = 0; i < 3; i++) It.after(i * 0.3, () => { const r = 5 + i * 5; G.fx.ring(p, r * 1.3, it.col.getHex(), 0.6); G.fx.dust(p, 16, r * 0.4); G.sfx('bigboom', p, 1, 0.8 + i * 0.1); G.fx.shake(0.5 * G.clamp(1 - p.distanceTo(G.camera.position) / 60, 0, 1)); G.chars.areaHit(p, r, pw * 0.9, a, 14, true, true); G.phys.impulse(p, r, 18, 9); G.world.damageArea(p, r * 0.75, pw * 2.2, p, a); }); }); } },
    bees: { n: 'Killer swarm', u: 1, d: 'Twenty bees look for the nearest people.', cd: 20, r: [4, 35], run: (c, it, o, d, R, pw) => { move(c, 'cast'); const q = sub(it, pw * 0.14, 2, { proj: 'bee' }); for (let i = 0; i < 20; i++) { const a = R() * TAU, u = 3 + R() * 5; It.after(i * 0.05, () => { if (ok(c)) { It.proj('bee', c.pts[0].clone().setY(c.pts[0].y + 0.6), new V(Math.cos(a) * 9 + d.x * 8, u, Math.sin(a) * 9 + d.z * 8), c, q); if (i % 4 === 0) G.sfx('saw', c.pts[0], 0.4, 2); } }); } } },
    titan: { n: 'Titan form', u: 1, d: 'Grows huge and shrugs off damage for a moment.', cd: 30, r: [0, 25], run: (c, it, o, d, R, pw, local) => { if (local) { c.st.grow = 12; c.st.shrink = 0; c.st.shield = Math.max(c.st.shield || 0, 4); G.chars.heal(c, 50); } const p = c.pts[1].clone(); fx(it, p, 50, 2); G.fx.ring(p, 10, it.col.getHex(), 0.6); G.sfx('roar', p, 1.3, 0.6); G.chars.areaHit(p, 7, pw * 0.6, c, 16, true, true); } }
  };

  // ---------- which item gets which ----------
  const POOL = { g: ['fan', 'over', 'nade', 'swarm', 'ringb', 'storm', 'bjump'], m: ['whirl', 'smash', 'dash', 'wave', 'toss', 'upper'], t: ['triple', 'rain', 'big'], x: ['nova', 'blink', 'aura'] };
  const ULT = { fire: ['meteor', 'breath'], boom: ['meteor', 'quake'], ice: ['deep'], shock: ['lstorm'], thunder: ['lstorm'], grav: ['hole'], toxic: ['bees'], glue: ['bees'], repel: ['quake'], launch: ['quake'], grow: ['titan'], vamp: ['blades', 'titan'], spook: ['breath', 'bees'], chaos: ['hole', 'meteor'], gold: ['titan', 'meteor'], swap: ['hole'], rag: ['quake', 'blades'] }, ANY = ['meteor', 'lstorm', 'hole', 'deep', 'breath', 'blades', 'quake', 'bees', 'titan'];
  const HEAVY = /rocket|vortex|ball|grenade|plasma|harpoon|firework/;
  for (const it of It.ITEMS) {
    it.sp = []; if (it.rar < 2) continue; const R = G.mulberry(it.id * 9173 + 77), b = it.b;
    let p = POOL[b.c].slice(); if (b.c === 'g' && (HEAVY.test(b.proj || '') || b.cone || b.gf)) p = ['over', 'nade', 'swarm', 'bjump']; if (b.proj === 'c4' || b.proj === 'banana') p = ['triple', 'rain'];
    for (let i = p.length - 1; i > 0; i--) { const j = Math.floor(R() * (i + 1)); [p[i], p[j]] = [p[j], p[i]]; }
    it.sp = p.slice(0, Math.min(2, it.rar - 1));
    if (it.rar > 3) { const ef = [it.m.k, ...it.extra].filter(e => ULT[e]), u = ef.length && R() < 0.6 ? ULT[ef[Math.floor(R() * ef.length)]] : ANY; let k = u[Math.floor(R() * u.length)]; if (k === 'blades' && b.c !== 'm') k = 'lstorm'; it.sp.push(k); }
  }

  // ---------- what they cost ----------
  // the stronger the attack, the bigger the share of a full magazine (guns) or of all uses (throwables, gadgets) it takes.
  // Things that never run out, like swords, pay nothing.
  const COST = { bjump: 0.2, blink: 0.2, nade: 0.25, fan: 0.3, nova: 0.3, over: 0.4, ringb: 0.4, triple: 0.4, swarm: 0.5, big: 0.5, aura: 0.5, storm: 0.6, rain: 0.6, deep: 0.7, breath: 0.7, blades: 0.7, bees: 0.7, lstorm: 0.75, meteor: 0.8, hole: 0.8, quake: 0.8, titan: 0.8 };
  It.spCost = (it, i) => it.ammo && !(it.b.c === 'g' && G.mods && G.mods.infAmmo) ? Math.max(1, Math.round(it.ammo * (COST[it.sp[i]] || 0.3))) : 0;

  // ---------- using them ----------
  It.special = function (c, it, i, o, d, seed, local) { const S = it.sp && SP[it.sp[i]]; if (S && !c.dead && !c.removed) S.run(c, it, o.clone(), d.clone().normalize(), G.mulberry(seed), power(it), local); };
  It.useSpecial = function (c, s, i, o, d) {
    const it = It.ITEMS[s.id], S = SP[it.sp[i]]; if (!S || s.sp[i] > 0 || c.rag || c.dead || c.climb || c.car || c.st.frozen > 0 || (c.act && !S.u && it.b.c !== 'g')) return false;
    const cost = It.spCost(it, i), gun = it.b.c === 'g';
    if (cost) {
      if (s.rl > 0) return false;
      if (s.ammo < cost) { if (c === G.player) { G.ui.feed(S.n + ' needs ' + cost + (gun ? ' rounds' : cost > 1 ? ' uses' : ' use') + ', ' + Math.max(0, s.ammo) + ' left'); G.sfx('click', null, 0.6); if (gun) { s.rl = 1.3; G.sfx('reload', null, 0.6); } } return false; }
      s.ammo -= cost; if (s.ammo <= 0) { if (gun) s.rl = 1.3; else if (it.b.proj !== 'c4') It.removeSlot(c, s); }
    }
    s.sp[i] = S.cd; c.spT = G.time + (S.u ? 2.2 : 1); c.held = s.id; c.emote = -1; const seed = (Math.random() * 1e9) | 0;
    It.special(c, it, i, o, d, seed, true); if (S.u) { G.fx.flash(c.pts[1], it.col.getHex(), 8, 16, 0.4); fx(it, c.pts[1], 24, 0.9); }
    if (G.net) G.net.send({ t: 'use', i: s.id, x: i, o: X.arr(o), d: X.arr(d), s: seed, f: c.kind === 'bot' ? c.id : undefined });
    return true;
  };
  // a bot picks one that makes sense at this distance
  It.botSpecial = function (c, s, dist, d) { const it = It.ITEMS[s.id]; for (let i = it.sp.length - 1; i >= 0; i--) { const S = SP[it.sp[i]]; if (!(s.sp[i] > 0) && dist >= S.r[0] && dist <= S.r[1] && Math.random() < 0.6) return It.useSpecial(c, s, i, c.pts[6].clone(), d.clone()); } return false; };
})(window.G);
