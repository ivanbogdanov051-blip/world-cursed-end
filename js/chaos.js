'use strict';
(function (G) {
  const V = THREE.Vector3, Col = THREE.Color;
  const CH = G.chaos = { active: [], timer: 20, period: 30, list: [], seen: new Set(), count: 0 };
  const _v = new V(), _p = new V();
  const pl = () => G.player;
  const ppos = () => G.player ? G.player.pos : new V();
  const around = (e, a, b) => { const p = ppos(), an = e.r() * 6.283, d = a + e.r() * (b - a); return new V(p.x + Math.sin(an) * d, 0, p.z + Math.cos(an) * d); };
  const area = (e, r, at) => { const p = ppos(), a = e.r() * 6.283, d = Math.sqrt(e.r()) * (at && e.r() < at ? 5 : r); return new V(p.x + Math.sin(a) * d, 0, p.z + Math.cos(a) * d); }; // spread evenly; at: how often it lands close to you
  const S = G.survive, hidden = () => S.sheltered(pl());
  const rate = (st, key, dt, per, fn) => { st[key] = (st[key] || 0) + dt * per; let n = 0; while (st[key] >= 1 && n < 20) { st[key]--; n++; fn(); } };
  const MAXE = () => G.quality > 0 ? 34 : 20;
  const spawn = (type, n, e, a, b) => { for (let i = 0; i < n; i++) { if (type === 'ally' ? G.chars.count('ally') >= 10 : G.chars.count('enemy') >= MAXE()) return; G.chars.spawn(type, around(e, a, b)); } };
  const enemies = () => G.chars.list.filter(c => c.team === 'enemy' && !c.dead && !c.removed);
  const hue = (t, s, l) => new Col().setHSL(((t % 1) + 1) % 1, s, l);
  const fade = (e, inT, outT) => Math.min(1, e.t / (inT || 2), (e.dur - e.t) / (outT || 2));

  // tone: -1 disaster, 0 weird, 1 blessing
  const P = CH.PRIMS = [
    { k: 'meteor', n: 'Meteor Shower', a: 'Meteoric', d: 'Flaming rocks are falling from the sky.', tone: -1, m: (m, e) => { m.skyHor = new Col(0xd59a78); m.fogCol = new Col(0xb58a70); }, u: (e, dt, k, s) => rate(s, 'a', dt, 2.4 * k, () => { const t = area(e, 50, 0.16); S.mark(t, 6.3, 1.95); const f = t.clone().add(new V(e.r() * 50 - 25, 140, e.r() * 50 - 25)); G.items.proj('meteor', f, t.sub(f).normalize().multiplyScalar(70), null, null, { r: 3.6, dmg: 42 }); }) },
    { k: 'quake', n: 'Earthquake', a: 'Quaking', d: 'The ground shakes and buildings crumble.', tone: -1, m: (m, e, k) => { m.shake = 0.32 * k * fade(e, 1, 2); }, u: (e, dt, k, s) => { rate(s, 'b', dt, 0.28 * k, () => { const p = ppos(); let best = null, bd = 1e9; for (const b of G.world.buildings) { if (!b.alive) continue; const d = Math.hypot(b.x - p.x, b.z - p.z) + e.r() * 60; if (d < bd && d > 10) { bd = d; best = b; } } if (best) S.condemn(best, 4.5); }); rate(s, 'r', dt, 0.12 * k, () => { S.alert('A jolt is coming, stand still', 1.8); G.sfx('crumble', null, 0.5); G.items.after(1.8, () => { G.fx.shake(0.45); for (const c of G.chars.list) if (c.kind !== 'remote' && !c.removed && !c.dead && !c.car && c.onGround && Math.hypot(c.vel.x, c.vel.z) > 2.5 && c.pos.distanceTo(ppos()) < 60) G.chars.push(c, new V(e.r() * 6 - 3, 4, e.r() * 6 - 3), true, 1.2); }); }); rate(s, 'd', dt, 8, () => G.fx.dust(around(e, 2, 20), 2, 2)); G.phys.impulse(ppos(), 40, 0.6 * k, 1.2 * k); } },
    { k: 'horde', n: 'Zombie Horde', a: 'Undead', d: 'The dead are rising and they are hungry.', tone: -1, s: (e, k) => spawn('zombie', Math.round(10 + 8 * k), e, 22, 45), u: (e, dt, k, s) => rate(s, 'z', dt, 0.6 * k, () => spawn('zombie', 1, e, 30, 45)) },
    { k: 'runners', n: 'Sprinter Plague', a: 'Sprinting', d: 'Fast zombies. Run.', tone: -1, s: (e, k) => spawn('runner', Math.round(8 * k + 2), e, 30, 50) },
    { k: 'brutes', n: 'Brute Squad', a: 'Brutal', d: 'Huge zombies that hit like trucks.', tone: -1, s: (e, k) => spawn('brute', Math.max(1, Math.round(3 * k)), e, 30, 45) },
    { k: 'robots', n: 'Robot Uprising', a: 'Robotic', d: 'Armed machines hunt anything that moves.', tone: -1, s: (e, k) => spawn('robot', Math.round(6 * k), e, 30, 50), u: (e, dt, k, s) => rate(s, 'r', dt, 0.15 * k, () => spawn('robot', 1, e, 35, 50)) },
    { k: 'tornado', n: 'Tornado', a: 'Twisting', d: 'A twister is tearing through the streets.', tone: -1, m: (m, e) => { m.skyHor = new Col(0x8c9488); m.skyTop = new Col(0x4a5048); m.fogCol = new Col(0x8a8f86); m.fogFar = 220; m.night = 0.2; m.rain = 0.5; }, s: (e, k, s) => { s.p = around(e, 45, 60); s.p.y = 0; G.sfx('wind', s.p, 2); }, u: (e, dt, k, s) => tornado(e, dt, k, s) },
    { k: 'lightning', n: 'Lightning Storm', a: 'Electric', d: 'Lightning strikes at random. Stay indoors.', tone: -1, m: (m) => { m.night = 0.55; m.rain = 1; m.skyHor = new Col(0x3a4250); m.fogCol = new Col(0x3a4250); m.fogFar = 260; }, u: (e, dt, k, s) => rate(s, 'l', dt, 1.5 * k, () => { const p = e.r() < 0.12 && pl() && !G.world.covered(pl().pts[0]) ? pl().pos.clone() : area(e, 45), b = G.world.buildingAt(p); if (b) p.y = b.h + 0.4; else S.mark(p, 4.5, 1.3); G.items.after(1.3, () => G.items.lightning(p, null, 35)); }) },
    { k: 'airstrike', n: 'Carpet Bombing', a: 'Bombarding', d: 'Bomber runs are flattening the city.', tone: -1, u: (e, dt, k, s) => rate(s, 'a', dt, 0.33 * k, () => { const st = area(e, 32), an = e.r() * 6.28, dx = Math.sin(an), dz = Math.cos(an); G.sfx('whoosh', st, 1.5, 0.4); for (let i = 0; i < 8; i++) { const p = new V(st.x + dx * (i - 4) * 5, 45, st.z + dz * (i - 4) * 5); S.mark(new V(p.x + dx * 7, 0, p.z + dz * 7), 8.5, 2.4 + i * 0.12); G.items.after(1.2 + i * 0.12, () => G.items.proj('bomb', p, new V(dx * 6, -25, dz * 6), null, null, { r: 5, dmg: 50 })); } }) },
    { k: 'collapse', n: 'Structural Failure', a: 'Crumbling', d: 'Buildings are collapsing on their own.', tone: -1, s: (e, k) => { const p = ppos(); const bs = G.world.buildings.filter(b => b.alive).sort((a, b) => Math.hypot(a.x - p.x, a.z - p.z) - Math.hypot(b.x - p.x, b.z - p.z)).slice(1, 3 + Math.round(5 * k)); bs.forEach((b, i) => G.items.after(1 + i * 2.2, () => S.condemn(b, 5))); } },
    { k: 'flood', n: 'Flash Flood', a: 'Flooded', d: 'The water is rising fast. Get high.', tone: -1, m: (m, e, k) => { m.water = Math.max(-5, G.lerp(-0.5, 2.4 * k + 0.4, Math.min(1, e.t / 8)) * (e.t > e.dur - 5 ? (e.dur - e.t) / 5 : 1)); m.rain = 0.7; m.fogCol = new Col(0x7a8a98); m.skyHor = new Col(0x8a98a6); } },
    { k: 'lava', n: 'Floor Is Lava', a: 'Molten', d: 'The ground burns. Stand on cars, rooftops, anything.', tone: -1, m: (m, e, k) => { m.lava = k * fade(e, 3, 2); m.skyHor = new Col(0xe07040); m.fogCol = new Col(0x6a3018); m.fogFar = 240; m.night = 0.3; }, u: (e, dt, k, s) => rate(s, 'f', dt, 12, () => { const p = around(e, 0, 25); if (!G.world.buildingAt(p)) G.fx.fire(p.setY(0.05), 1, 0.7); }) },
    { k: 'acid', n: 'Acid Rain', a: 'Acidic', d: 'The rain burns. Find a roof.', tone: -1, m: (m, e, k) => { m.acid = k; m.rain = 1; m.rainCol = 0xb6ff4a; m.fogCol = new Col(0x6c7a3a); m.skyHor = new Col(0x9aa860); m.fogFar = 220; } },
    { k: 'blackhole', n: 'Black Hole', a: 'Gravitational', d: 'A black hole opened above the street.', tone: -1, m: (m) => { m.night = 0.4; m.skyHor = new Col(0x5a4a7a); }, s: (e, k, s) => { const p = around(e, 30, 40); p.y = 7; s.p = p; s.d = G.items.deploy('sing', p, null, null, { t: e.dur - 1, r: 28 * k + 6, env: 1 }); G.sfx('bigboom', p, 1); }, u: (e, dt, k, s) => { G.world.damageArea(s.p, 9, 260 * dt, s.p); } },
    { k: 'fires', n: 'Wildfire', a: 'Burning', d: 'Fires are spreading across the block.', tone: -1, m: (m) => { m.skyHor = new Col(0xc08a60); m.fogCol = new Col(0x8a6a50); }, s: (e, k, s) => { s.f = []; for (let i = 0; i < Math.round(10 * k); i++) { const p = around(e, 5, 40); s.f.push(p); G.fx.zone('fire', p, 2.5 + e.r() * 1.5, 22, 14, null); } }, u: (e, dt, k, s) => rate(s, 's', dt, 0.7 * k, () => { const b = s.f[Math.floor(e.r() * s.f.length)]; if (!b) return; const p = b.clone().add(new V(e.r() * 8 - 4, 0, e.r() * 8 - 4)); s.f.push(p); G.fx.zone('fire', p, 2.5, 15, 14, null); }) },
    { k: 'toxic', n: 'Toxic Fog', a: 'Toxic', d: 'Poison gas fills the streets.', tone: -1, m: (m, e, k) => { m.poison = k * fade(e, 3, 2); m.fogCol = new Col(0x5c7a2a); m.fogNear = 4; m.fogFar = 70; m.skyHor = new Col(0x6a8a3a); }, u: (e, dt, k, s) => rate(s, 's', dt, 10, () => G.fx.smoke(around(e, 0, 18).setY(0.5), 1, 4, 0x7a9a3a, 0.3)) },
    { k: 'blizzard', n: 'Blizzard', a: 'Frozen', d: 'Snow, ice and bitter cold.', tone: -1, m: (m, e, k) => { m.snow = 1; m.friction = 0.35; m.cold = k; m.fogCol = new Col(0xdfe7ee); m.fogNear = 8; m.fogFar = 110; m.skyHor = new Col(0xe8eef2); m.skyTop = new Col(0xaeb8c2); m.wind.add(_v.set(5, 0, 2)); } },
    { k: 'sandstorm', n: 'Sandstorm', a: 'Dusty', d: 'A wall of sand blots out the sun.', tone: -1, m: (m, e, k) => { m.fogCol = new Col(0xc8a062); m.fogNear = 2; m.fogFar = 55; m.skyHor = new Col(0xd0a466); m.skyTop = new Col(0xb08850); m.wind.add(_v.set(14 * k, 0, 6 * k)); }, u: (e, dt, k, s) => rate(s, 's', dt, 25, () => { const p = around(e, 0, 20); G.fx.N.spawn(p.x, 0.3 + e.r() * 4, p.z, 10, 0, 4, new Col(0xc8a062), 1.2, 1.5, 0, 0, 1, 0.4); }) },
    { k: 'wind', n: 'Hurricane Winds', a: 'Windswept', d: 'Winds strong enough to throw cars.', tone: -1, s: (e, k, s) => { const a = e.r() * 6.28; s.w = new V(Math.sin(a), 0, Math.cos(a)); G.sfx('wind', null, 1.5); }, m: (m, e, k) => { const s = e.d.wind; if (s && s.w) m.wind.addScaledVector(s.w, 24 * k * fade(e, 3, 3)); m.rain = 0.6; m.skyHor = new Col(0x8a96a2); }, u: (e, dt, k, s) => rate(s, 'p', dt, 14, () => { const p = around(e, 0, 25); G.fx.N.spawn(p.x, 0.5 + e.r() * 3, p.z, 0, 0.5, 0, new Col(0x6a7a3a), 0.15, 2.5, 0, 0, 0, 1); }) },
    { k: 'carrain', n: 'Raining Cars', a: 'Car-Raining', d: 'Cars are falling from the sky.', tone: -1, u: (e, dt, k, s) => rate(s, 'c', dt, 1.5 * k, () => { if (G.phys.bodies.filter(b => b.kind === 'car').length >= 115) return; const at = area(e, 35, 0.12), h = 55 + e.r() * 20; S.mark(at, 3.2, (Math.sqrt(144 + 44 * h) - 12) / 22); const c = G.phys.addCar(at.setY(h), e.r() * 6.28, null); c.sleep = 0; c.life = 40; c.vel.set(0, -12, 0); c.av.set(e.r() * 3, e.r() * 3, e.r() * 3); }) },
    { k: 'missiles', n: 'Missile Barrage', a: 'Homing', d: 'Guided missiles are locked on to you.', tone: -1, u: (e, dt, k, s) => rate(s, 'm', dt, 0.35 * k, () => { if (!pl() || pl().dead || hidden()) return; const f = around(e, 60, 80).setY(40); G.items.proj('missile', f, ppos().clone().setY(1).sub(f).normalize().multiplyScalar(18), null, null, { target: pl() }); G.sfx('beep', null, 0.6); }) },
    { k: 'mines', n: 'Minefield', a: 'Mined', d: 'Landmines are hidden in the streets.', tone: -1, s: (e, k) => { for (let i = 0; i < Math.round(22 * k); i++) { const p = around(e, 4, 55); if (!G.world.buildingAt(p)) G.items.deploy('mine', p, null, null, { t: e.dur + 40 }); } } },
    { k: 'night', n: 'Eternal Night', a: 'Midnight', d: 'Darkness falls over the city.', tone: -1, m: (m) => { m.night = 1; }, s: (e, k) => spawn('zombie', Math.round(5 * k), e, 30, 45) },
    { k: 'ghosts', n: 'Haunting', a: 'Haunted', d: 'Ghosts drift through walls toward you.', tone: -1, m: (m) => { m.night = 0.6; m.fogCol = new Col(0x2a3040); }, s: (e, k) => spawn('ghost', Math.round(8 * k), e, 25, 40) },
    { k: 'goblins', n: 'Goblin Swarm', a: 'Goblin', d: 'Tiny fast creatures everywhere.', tone: -1, s: (e, k) => spawn('goblin', Math.round(16 * k), e, 20, 40) },
    { k: 'clones', n: 'Evil Twins', a: 'Cloned', d: 'Armed copies of you are hunting you.', tone: -1, s: (e, k) => spawn('clone', Math.round(5 * k), e, 25, 40) },
    { k: 'titan', n: 'Titan', a: 'Titanic', d: 'A giant zombie stomps through buildings.', tone: -1, s: (e, k) => { G.chars.spawn('titan', around(e, 40, 55)); G.sfx('growl', ppos(), 2, 0.4); } },
    { k: 'orbital', n: 'Orbital Laser', a: 'Orbital', d: 'A laser from space is tracking you.', tone: -1, s: (e, k, s) => { s.p = around(e, 30, 40); const m = new THREE.Mesh(new THREE.CylinderGeometry(1.4, 1.4, 400, 16, 1, true), new THREE.MeshBasicMaterial({ color: 0xff3040, transparent: true, opacity: 0.75, blending: THREE.AdditiveBlending, depthWrite: false })); const m2 = new THREE.Mesh(new THREE.CylinderGeometry(0.5, 0.5, 400, 8), new THREE.MeshBasicMaterial({ color: 0xffffff })); m.add(m2); s.mesh = m; G.scene.add(m); }, u: (e, dt, k, s) => { s.mesh.visible = e.t % 12 < 8.5; if (!s.mesh.visible) return; /* cooling down */ const t = ppos(); _v.subVectors(t, s.p).setY(0); const d = _v.length(); if (d > 0.5) s.p.addScaledVector(_v.normalize(), Math.min(d, 6.5 * k * dt)); s.mesh.position.set(s.p.x, 200, s.p.z); s.mesh.scale.x = s.mesh.scale.z = 1 + Math.sin(G.time * 30) * 0.1; G.fx.fire(s.p.clone().setY(0.2), 3, 1.4); G.fx.spark(s.p.clone().setY(0.3), 3, 0xff8080, 12); G.world.damageArea(s.p.clone().setY(2), 4, 500 * dt, s.p); rate(s, 'h', dt, 4, () => { G.chars.areaHit(s.p.clone().setY(1), 3.5, 8, null, 6, false); for (const c of G.chars.near(s.p, 3)) c.st.burn = Math.max(c.st.burn || 0, 0.8); G.phys.impulse(s.p, 4, 6, 8); }); rate(s, 'sc', dt, 4, () => G.fx.scorch(s.p, 2)); G.fx.flash(s.p.clone().setY(2), 0xff3040, 6, 25, 0.05); G.fx.shake(0.02); }, e: (e, s) => { if (s.mesh) G.scene.remove(s.mesh); } },
    { k: 'volcano', n: 'Volcano', a: 'Volcanic', d: 'A volcano burst out of the ground and is raining lava.', tone: -1, m: (m) => { m.skyHor = new Col(0xb06a40); m.fogCol = new Col(0x6a4030); m.night = 0.35; }, s: (e, k, s) => { s.p = around(e, 50, 70); const g = new THREE.Mesh(new THREE.ConeGeometry(16, 22, 24, 1, true), new THREE.MeshStandardMaterial({ color: 0x2a201c, roughness: 1, flatShading: true, emissive: 0x401000 })); g.position.set(s.p.x, -22, s.p.z); s.mesh = g; G.scene.add(g); G.sfx('bigboom', s.p, 2); G.fx.shake(0.4); for (const b of G.world.buildings) if (b.alive && Math.hypot(b.x - s.p.x, b.z - s.p.z) < 18) G.world.destroyBuilding(b, s.p); }, u: (e, dt, k, s) => { s.mesh.position.y = Math.min(11, s.mesh.position.y + dt * 12); const top = s.p.clone().setY(s.mesh.position.y + 10); rate(s, 'b', dt, 5 * k, () => { const a = e.r() * 6.28, sp = 6 + e.r() * 14, vy = 26 + e.r() * 14, g = 22 * Math.max(0.2, G.mods.gravity), t = (vy + Math.sqrt(vy * vy + 2 * g * Math.max(0, top.y))) / g, at = new V(top.x + Math.sin(a) * sp * t, 0, top.z + Math.cos(a) * sp * t); G.items.proj('lavabomb', top, new V(Math.sin(a) * sp, vy, Math.cos(a) * sp), null, null); if (at.distanceTo(ppos()) < 40) G.items.after(Math.max(0, t - 1.7), () => S.mark(at, 4.7, Math.min(t, 1.7))); }); rate(s, 's', dt, 10, () => G.fx.smoke(top, 1, 8, 0x2a2420, 6)); G.fx.fire(top, 2, 3); }, e: (e, s) => { if (s.mesh) G.scene.remove(s.mesh); } },
    { k: 'tsunami', n: 'Tsunami', a: 'Tidal', d: 'A giant wave is sweeping the city.', tone: -1, s: (e, k, s) => { const a = Math.floor(e.r() * 4); s.ax = a % 2; s.sg = a < 2 ? 1 : -1; s.pos = -s.sg * (G.world.half + 60); const L = G.world.half * 2 + 300; const m = new THREE.Mesh(new THREE.BoxGeometry(s.ax ? L : 6, 12, s.ax ? 6 : L), new THREE.MeshStandardMaterial({ color: 0x2a7a9a, roughness: 0.1, metalness: 0.2, transparent: true, opacity: 0.85 })); s.mesh = m; G.scene.add(m); G.sfx('wave', null, 2); }, m: (m, e) => { const s = e.d.tsunami; if (!s || s.pos == null) return; const pp = ppos(); const pc = s.ax ? pp.z : pp.x; const past = (s.pos - pc) * s.sg; if (past > 0) m.water = Math.max(m.water, 1.3 * Math.min(1, e.t) - past / 130); }, u: (e, dt, k, s) => { s.pos += s.sg * 17 * dt; const pp = ppos(); if (s.ax) s.mesh.position.set(pp.x, 5, s.pos); else s.mesh.position.set(s.pos, 5, pp.z); for (const c of G.chars.list) { if (c.removed || c.kind === 'remote') continue; const cc = s.ax ? c.pos.z : c.pos.x; if (Math.abs(cc - s.pos) < 4 && c.pos.y < 11) { const v = s.ax ? new V(0, 6, s.sg * 24) : new V(s.sg * 24, 6, 0); const in_ = S.sheltered(c); if (in_) v.multiplyScalar(0.25); G.chars.push(c, v.multiplyScalar(dt * 5), !in_, 2); s.hit = s.hit || new Set(); if (!s.hit.has(c)) { s.hit.add(c); G.chars.damage(c, in_ ? 8 : 20, null); } } } for (const b of G.phys.bodies) { const bc = s.ax ? b.pos.z : b.pos.x; if (Math.abs(bc - s.pos) < 5 && b.pos.y < 11) { if (s.ax) b.vel.z = s.sg * 18; else b.vel.x = s.sg * 18; b.vel.y = Math.max(b.vel.y, 3); b.sleep = 0; } } const fp = s.ax ? new V(pp.x, 10, s.pos) : new V(s.pos, 10, pp.z); if (Math.abs((s.ax ? pp.z : pp.x) - s.pos) < 80) rate(s, 'sp', dt, 30, () => { const off = e.r() * 60 - 30; G.fx.N.spawn(fp.x + (s.ax ? off : 0), 11, fp.z + (s.ax ? 0 : off), 0, 3, 0, new Col(0xdff4ff), 2, 1.2, 4, 0.5, 1, 0.6); }); }, e: (e, s) => { if (s.mesh) G.scene.remove(s.mesh); } },
    { k: 'shockwaves', n: 'Shockwaves', a: 'Shocking', d: 'Blasts erupt from the ground.', tone: -1, u: (e, dt, k, s) => rate(s, 's', dt, 0.8 * k, () => { const p = area(e, 26); S.mark(p, 11, 1.6); const mk = S.marks[S.marks.length - 1]; if (mk && mk.r === 11) mk.jump = true; G.items.after(1.6, () => { G.fx.ring(p, 14, 0xffe0c0, 0.6); G.fx.dust(p, 10, 2); G.sfx('boom', p, 1, 1.4); for (const c of G.chars.list) { if (c.removed || c.kind === 'remote' || c.car || (!c.onGround && !c.rag) || c.pos.y > 3) continue; const f = _v.subVectors(c.pts[1], p).length(); if (f > 11) continue; G.chars.damage(c, 12 * (1 - f / 11), null); G.chars.push(c, _v.setY(0).normalize().multiplyScalar(13 * (1 - f / 13)).setY(7), true, 1.4); } G.phys.impulse(p, 12, 16, 8); }); }) },
    { k: 'magstorm', n: 'Magnetic Storm', a: 'Magnetic', d: 'Metal is flying toward people.', tone: -1, m: (m) => { m.skyHor = new Col(0x8a7ac8); m.night = 0.3; }, u: (e, dt, k, s) => { const p = pl(); if (!p) return; if (!hidden()) for (const b of G.phys.bodies) { if (b.dead || b.kind === 'deb' || b.pos.distanceTo(p.pos) > 45) continue; if (e.r() < dt * 0.14) { _v.subVectors(p.pts[1], b.pos).normalize().multiplyScalar(14 * k); b.vel.add(_v); b.vel.y += 6; b.sleep = 0; b.owner = null; } } rate(s, 'z', dt, 2, () => { const a = around(e, 3, 25).setY(1 + e.r() * 6), b = a.clone().add(new V(e.r() * 10 - 5, e.r() * 4, e.r() * 10 - 5)); G.fx.bolt(a, b, 0xb090ff); G.sfx('zap', a, 0.5); }); } },
    { k: 'hail', n: 'Hailstorm', a: 'Hailing', d: 'Chunks of ice are pelting the city.', tone: -1, m: (m) => { m.fogCol = new Col(0x9aa6b0); m.skyHor = new Col(0xaab4bc); m.night = 0.2; }, u: (e, dt, k, s) => rate(s, 'h', dt, 28 * k, () => G.items.proj('hail', (e.r() < 0.04 ? area(e, 1.6) : area(e, 24)).setY(45), new V(e.r() * 2, -30, e.r() * 2), null, null)) },
    { k: 'bees', n: 'Killer Bees', a: 'Buzzing', d: 'A swarm of bees is chasing you.', tone: -1, s: (e, k, s) => { s.p = around(e, 30, 40).setY(2); }, u: (e, dt, k, s) => { const p = pl(); if (!p) return; _v.subVectors(p.pts[1], s.p); const d = _v.length(), away = hidden() || p.pos.y + 0.5 < G.mods.water; if (!away) s.p.addScaledVector(_v.normalize(), Math.min(d, 6.2 * dt)); else if (d < 12) s.p.addScaledVector(_v.setY(0).normalize(), -4 * dt); /* lost you */ rate(s, 'pp', dt, 60 * (G.quality ? 1 : 0.5), () => G.fx.A.spawn(s.p.x + (e.r() - 0.5) * 3, s.p.y + (e.r() - 0.5) * 2, s.p.z + (e.r() - 0.5) * 3, (e.r() - 0.5) * 6, (e.r() - 0.5) * 6, (e.r() - 0.5) * 6, new Col(0xffc020), 0.12, 0.3, 0, 0, 0, 1)); if (d < 3 && !away) G.chars.damage(p, 7 * k * dt, null); rate(s, 'b', dt, 3, () => G.sfx('saw', s.p, 0.3, 2.5)); for (const c of G.chars.near(s.p, 3, c => c.team === 'neutral')) G.chars.damage(c, 5 * dt, null); } },
    { k: 'nuke', n: 'Nuclear Strike', a: 'Nuclear', d: 'A warhead is incoming. Take cover.', tone: -1, s: (e, k, s) => { s.p = around(e, 70, 90); s.done = false; G.fx.ring(s.p.clone().setY(0.2), 45, 0xff3030, 3); }, u: (e, dt, k, s) => { if (!s.done && e.t < 13) rate(s, 'a', dt, 0.5, () => G.sfx('alarm', null, 0.8)); if (!s.done && !s.b && e.t > 13) { s.b = true; G.items.proj('bomb', s.p.clone().setY(80), new V(0, -60, 0), null, null, { r: 1, dmg: 1 }); } if (!s.done && e.t >= 14.3) { s.done = true; nuke(s.p); } } },
    { k: 'gravflip', n: 'Gravity Flips', a: 'Upside-Down', d: 'Gravity keeps reversing.', tone: -1, m: (m, e) => { m.glide = true; m.gravity *= (e.t % 6) < 2.2 ? -0.35 : 1; } },
    { k: 'supply', n: 'Supply Drop', a: 'Supplied', d: 'Rare loot is parachuting down near you.', tone: 1, s: (e, k) => { for (let i = 0; i < Math.round(4 * k) + 1; i++) G.world.spawnPickup(G.items.randomItem(e.r, 3), around(e, 3, 25).setY(45 + e.r() * 20), -5); } },
    { k: 'healrain', n: 'Healing Rain', a: 'Healing', d: 'The rain restores your health.', tone: 1, m: (m, e, k) => { m.heal = 8 * k; m.rain = 0.8; m.rainCol = 0x9affb8; m.skyHor = new Col(0xb8e0c8); }, u: (e, dt, k, s) => rate(s, 'h', dt, 8, () => G.fx.sparkle(around(e, 0, 10).setY(1), 1, 0x7bff9a, 2)) },
    { k: 'itemrain', n: 'Loot Rain', a: 'Loot-Raining', d: 'Items are falling from the sky everywhere.', tone: 1, s: (e, k) => { for (let i = 0; i < Math.round(25 * k); i++) G.world.spawnPickup(G.items.randomItem(e.r), around(e, 2, 45).setY(35 + e.r() * 30), -7); } },
    { k: 'lowgrav', n: 'Low Gravity', a: 'Floaty', d: 'Everything is light as a feather.', tone: 1, m: (m) => { m.gravity *= 0.35; } },
    { k: 'speed', n: 'Super Speed', a: 'Hyperactive', d: 'You run nearly twice as fast.', tone: 1, m: (m) => { m.speed *= 1.8; } },
    { k: 'superjump', n: 'Super Jump', a: 'Springy', d: 'Jump onto rooftops.', tone: 1, m: (m) => { m.jump *= 2.1; } },
    { k: 'god', n: 'Invincibility', a: 'Invincible', d: 'Players cannot be hurt.', tone: 1, m: (m) => { m.god = true; } },
    { k: 'legendary', n: 'Legendary Gift', a: 'Legendary', d: 'You received a legendary item.', tone: 1, s: (e, k) => { if (pl() && !pl().dead) { const id = G.items.randomItem(e.r, 4); G.items.give(pl(), id); G.ui.feed('You received ' + G.items.ITEMS[id].name); G.game.discover(id); } } },
    { k: 'friendlystrike', n: 'Air Support', a: 'Supported', d: 'Friendly airstrikes target the enemies.', tone: 1, u: (e, dt, k, s) => rate(s, 'a', dt, 1.2 * k, () => { const es = enemies().filter(c => c.pos.distanceTo(ppos()) < 90); const t = es[Math.floor(e.r() * es.length)]; if (!t) return; const p = t.pos.clone(); G.fx.ring(p.clone().setY(0.1), 4, 0x60ff80, 1); G.items.after(0.9, () => { G.fx.tracer(p.clone().setY(60), p, 0xffe0a0, 0.15); G.fx.explode(p.setY(0.5), 4, 80, null, { friendly: true }); }); }) },
    { k: 'allies', n: 'Reinforcements', a: 'Reinforced', d: 'Armed allies arrived to help.', tone: 1, s: (e, k) => spawn('ally', Math.round(5 * k), e, 5, 14) },
    { k: 'freeze', n: 'Deep Freeze', a: 'Freezing', d: 'Every enemy is frozen solid.', tone: 1, m: (m) => { m.enemyFreeze = true; }, s: (e) => { for (const c of enemies()) c.st.frozen = e.dur; } },
    { k: 'popenemies', n: 'Enemy Meltdown', a: 'Self-Destructing', d: 'Enemies are exploding one by one.', tone: 1, s: (e) => { enemies().forEach((c, i) => G.items.after(0.5 + i * 0.3, () => { if (!c.removed && !c.dead) G.fx.explode(c.pts[1].clone(), 3, 400, null, { friendly: true, noBld: true }); })); } },
    { k: 'slowmo', n: 'Slow Motion', a: 'Slow-Motion', d: 'Time crawls.', tone: 0, m: (m) => { m.timeScale *= 0.5; } },
    { k: 'rainbow', n: 'Rainbow Sky', a: 'Rainbow', d: 'The sky turns every colour. Small heal.', tone: 1, m: (m) => { m.skyTop = hue(G.time * 0.1, 0.7, 0.45); m.skyHor = hue(G.time * 0.1 + 0.3, 0.7, 0.7); m.heal += 2; } },
    { k: 'fireworks', n: 'Fireworks Show', a: 'Festive', d: 'Fireworks light up the night.', tone: 1, m: (m) => { m.night = Math.max(m.night, 0.75); }, u: (e, dt, k, s) => rate(s, 'f', dt, 3, () => { const p = around(e, 10, 60); const h = 30 + e.r() * 25; for (let i = 0; i < 6; i++) G.items.after(i * 0.05, () => G.fx.trail(p.clone().setY(h * i / 6), 0xffd0a0, 0.3, 0.5)); G.items.after(0.4, () => G.fx.firework(p.setY(h))); }) },
    { k: 'shrinkenemies', n: 'Tiny Enemies', a: 'Shrunken', d: 'All enemies shrink to half size.', tone: 1, u: (e) => { for (const c of enemies()) c.st.shrink = 2; } },
    { k: 'rapidfire', n: 'Bottomless Ammo', a: 'Trigger-Happy', d: 'Infinite ammo, faster firing.', tone: 1, m: (m) => { m.fireRate *= 2.5; m.infAmmo = true; } },
    { k: 'shields', n: 'Force Field', a: 'Shielded', d: 'You get a protective bubble.', tone: 1, s: (e) => { if (pl()) pl().st.shield = 15; } },
    { k: 'flight', n: 'Flight', a: 'Flying', d: 'Hold jump to fly.', tone: 1, m: (m) => { m.fly = 1; } },
    { k: 'golden', n: 'Golden Hour', a: 'Golden', d: 'Warm light and full health.', tone: 1, m: (m) => { m.skyHor = new Col(0xffb060); m.skyTop = new Col(0x6a5aa0); m.sunCol = new Col(0xffc070); m.heal += 3; }, s: (e) => { if (pl() && !pl().dead) pl().hp = pl().maxHp; }, u: (e, dt, k, s) => rate(s, 'g', dt, 6, () => G.fx.sparkle(around(e, 0, 12).setY(2), 2, 0xffc300, 2)) },
    { k: 'rebuild', n: 'City Restoration', a: 'Restored', d: 'Every destroyed building is rebuilt.', tone: 1, s: () => G.world.rebuildAll() },
    { k: 'highgrav', n: 'Heavy Gravity', a: 'Heavy', d: 'Everything weighs twice as much.', tone: -1, m: (m) => { m.gravity *= 2.2; } },
    { k: 'bouncy', n: 'Bouncy World', a: 'Bouncy', d: 'Everyone bounces off the ground.', tone: 0, m: (m) => { m.bounce = 1; } },
    { k: 'ice', n: 'Ice Rink', a: 'Slippery', d: 'Every surface is frictionless ice.', tone: 0, m: (m) => { m.friction *= 0.15; m.snow = Math.max(m.snow, 0.3); m.fogCol = new Col(0xe0eaf0); } },
    { k: 'floaty', n: 'Weightless Pulses', a: 'Weightless', d: 'Gravity switches off in pulses.', tone: 0, m: (m, e) => { m.glide = true; m.gravity *= (e.t % 8) < 2.5 ? -0.25 : 0.6; } },
    { k: 'giants', n: 'Giant Players', a: 'Giant', d: 'All players are huge.', tone: 0, m: (m) => { m.playerScale *= 2.2; } },
    { k: 'tiny', n: 'Tiny Players', a: 'Tiny', d: 'All players are tiny.', tone: 0, m: (m) => { m.playerScale *= 0.45; } },
    { k: 'ragparty', n: 'Ragdoll Party', a: 'Floppy', d: 'Everyone falls over every few seconds.', tone: 0, u: (e, dt, k, s) => rate(s, 'r', dt, 0.33, () => { for (const c of G.chars.list) { if (c.removed || c.dead || c.kind === 'remote' || c.pos.distanceTo(ppos()) > 60) continue; G.chars.push(c, new V(e.r() * 8 - 4, 5 + e.r() * 4, e.r() * 8 - 4), true, 1.2); } }) },
    { k: 'disco', n: 'Disco Inferno', a: 'Disco', d: 'Lights, music, and nobody can stop dancing.', tone: 0, m: (m) => { m.night = Math.max(m.night, 0.85); m.skyTop = hue(G.time * 0.5, 0.8, 0.2); m.skyHor = hue(G.time * 0.5 + 0.5, 0.8, 0.35); m.enemyDance = true; }, u: (e, dt, k, s) => { rate(s, 'f', dt, 5, () => G.fx.flash(around(e, 2, 15).setY(4), hue(e.r(), 1, 0.5).getHex(), 12, 30, 0.3)); rate(s, 'b', dt, 2.2, () => G.sfx('click', null, 0.6)); for (const c of G.chars.list) if (c.kind === 'npc' && !c.dead) c.st.dance = 0.5; } },
    { k: 'invert', n: 'Inverted Reality', a: 'Inverted', d: 'Every colour is flipped.', tone: 0, m: (m) => { m.css += ' invert(1) hue-rotate(180deg)'; } },
    { k: 'drunk', n: 'Wobble Vision', a: 'Wobbly', d: 'The camera cannot stand still.', tone: 0, m: (m) => { m.drunk = 1; m.css += ' saturate(1.4)'; } },
    { k: 'fog', n: 'Pea Soup Fog', a: 'Foggy', d: 'You can barely see your hand.', tone: -1, m: (m) => { m.fogNear = 1; m.fogFar = 42; m.fogCol = new Col(0xc0c4c8); } },
    { k: 'sunset', n: 'Endless Sunset', a: 'Twilight', d: 'The sun is stuck at dusk.', tone: 0, m: (m) => { m.skyTop = new Col(0x3a2a6a); m.skyHor = new Col(0xff8a4a); m.sunCol = new Col(0xff9a5a); m.night = Math.max(m.night, 0.2); } },
    { k: 'balloon', n: 'Balloon Day', a: 'Balloon', d: 'Hold jump to float upward.', tone: 1, m: (m) => { m.fly = Math.max(m.fly, 0.45); }, u: (e, dt, k, s) => rate(s, 'c', dt, 2, () => G.fx.confetti(around(e, 2, 15).setY(8), 10, 3)) },
    { k: 'shuffle', n: 'Teleport Shuffle', a: 'Shuffled', d: 'Everyone got teleported somewhere random.', tone: 0, s: (e) => { for (const c of G.chars.list) { if (c.removed || c.kind === 'remote' || c.dead) continue; if (c.rag && c !== pl()) continue; G.fx.sparkle(c.pts[1], 1, 0xc77dff, 10); G.items.moveChar(c, G.world.randomStreet(e.r)); } } },
    { k: 'confetti', n: 'Confetti Storm', a: 'Confetti', d: 'It is raining confetti. That is all.', tone: 0, u: (e, dt, k, s) => rate(s, 'c', dt, 6, () => G.fx.confetti(around(e, 0, 18).setY(12), 25, 5)) },
    { k: 'bigheads', n: 'Big Head Mode', a: 'Big-Headed', d: 'Everyone has an enormous head.', tone: 0, m: (m) => { m.bigHeads = 2.6; } },
    { k: 'camspin', n: 'Tilted World', a: 'Tilted', d: 'The horizon will not stay level.', tone: 0, m: (m, e) => { m.camRoll = Math.sin(e.t * 0.6) * 0.45; } },
    { k: 'fasttime', n: 'Fast Forward', a: 'Fast-Forward', d: 'Everything moves at 1.5x speed.', tone: 0, m: (m) => { m.timeScale *= 1.5; } },
    { k: 'enemydance', n: 'Dance Fever', a: 'Groovy', d: 'Enemies forget to fight and dance instead.', tone: 1, m: (m) => { m.enemyDance = true; } },
    { k: 'swapinv', n: 'Inventory Scramble', a: 'Scrambled', d: 'Your items were swapped for random ones.', tone: 0, s: (e) => { const p = pl(); if (!p) return; for (let i = 0; i < p.inv.length; i++) { const id = G.items.randomItem(e.r); p.inv[i] = G.items.slot(id); G.game.discover(id); } } },
    { k: 'retro', n: 'Old Film', a: 'Vintage', d: 'The world looks like an old movie.', tone: 0, m: (m) => { m.css += ' sepia(0.85) contrast(1.15) saturate(0.8)'; } },
    { k: 'deepfried', n: 'Deep Fried', a: 'Deep-Fried', d: 'Saturation to the max.', tone: 0, m: (m) => { m.css += ' saturate(3) contrast(1.5)'; } },
    { k: 'noir', n: 'Noir City', a: 'Noir', d: 'Black and white, hard shadows.', tone: 0, m: (m) => { m.css += ' grayscale(1) contrast(1.3)'; } }
  ];

  function tornado(e, dt, k, s) {
    s.gt = (s.gt || 0) - dt; if (s.gt <= 0) { s.gt = 5 + e.r() * 4; s.on = !s.on && !hidden(); s.g = around(e, 25, 45); } // chases you for a while, then wanders off
    const tgt = s.on ? ppos() : s.g; _v.subVectors(tgt, s.p).setY(0); const d = _v.length();
    s.w = (s.w || 0) + dt; const wob = new V(Math.sin(s.w * 0.7) * 3, 0, Math.cos(s.w * 0.5) * 3);
    if (d > 1) s.p.addScaledVector(_v.normalize(), Math.min(d, 5.5 * dt)).addScaledVector(wob, dt);
    const R = 22 * k + 6;
    const q = G.quality > 0 ? 1 : 0.5;
    for (let i = 0; i < Math.ceil(28 * q); i++) {
      const h = Math.random() * 45, r = 1.5 + h * 0.35, a = Math.random() * 6.283 + G.time * 4;
      const x = s.p.x + Math.cos(a) * r, z = s.p.z + Math.sin(a) * r;
      const c = 0.35 + Math.random() * 0.2;
      G.fx.N.spawn(x, h, z, -Math.sin(a) * r * 2.5, 3, Math.cos(a) * r * 2.5, new Col(c, c * 0.97, c * 0.9), 2.5 + h * 0.12, 0.6 + Math.random() * 0.5, 0, 0.5, 1, 0.5);
    }
    for (const c of G.chars.list) {
      if (c.removed || c.kind === 'remote') continue;
      _v.subVectors(s.p, c.pos).setY(0); const dist = _v.length(); if (dist > R) continue;
      const f = (1 - dist / R) * (S.sheltered(c) ? 0.12 : 1); _v.normalize();
      const tang = new V(-_v.z, 0, _v.x);
      const pull = _v.multiplyScalar(14 * f).add(tang.multiplyScalar(22 * f)); pull.y = 16 * f;
      if (dist < R * 0.42 && !c.rag && !S.sheltered(c)) G.chars.ragdoll(c, 2);
      if (c.rag) for (const v of c.pv) v.addScaledVector(pull, dt * 2.5); else c.vel.addScaledVector(pull, dt);
      if (dist < 4) G.chars.damage(c, 10 * dt, null);
    }
    for (const b of G.phys.bodies) {
      if (b.dead) continue; _v.subVectors(s.p, b.pos).setY(0); const dist = _v.length(); if (dist > R) continue;
      const f = 1 - dist / R; _v.normalize(); b.vel.addScaledVector(_v, 18 * f * dt).add(new V(-_v.z, 0, _v.x).multiplyScalar(30 * f * dt)); b.vel.y += 30 * f * dt; b.sleep = 0;
    }
    G.world.damageArea(s.p.clone().setY(3), 7, 320 * dt, s.p);
    rate(s, 'snd', dt, 0.4, () => G.sfx('wind', s.p, 2));
  }
  function nuke(p) {
    G.sfx('bigboom', null, 3); G.fx.whiteFlash(1.3); G.fx.shake(1);
    G.fx.explode(p.clone().setY(1), 14, 150, null, { color: 0xffe0a0 });
    G.fx.ring(p.clone().setY(0.5), 120, 0xffd0a0, 2.5);
    G.world.damageArea(p, 45, 1e6, p);
    const q = G.quality > 0 ? 1 : 0.5;
    for (let i = 0; i < 160 * q; i++) {
      const h = Math.random() * 60, top = h > 45; const r = top ? 8 + Math.random() * 14 : 3 + Math.random() * 3; const a = Math.random() * 6.28;
      const c = new Col().setHSL(0.06, 0.6, 0.25 + Math.random() * 0.25);
      G.fx.N.spawn(p.x + Math.cos(a) * r, h, p.z + Math.sin(a) * r, Math.cos(a) * 2, 2 + (top ? 1 : 4), Math.sin(a) * 2, c, 8 + Math.random() * 8, 8 + Math.random() * 6, -0.05, 0.3, 2, 0.8, 1);
    }
    for (const c of G.chars.list) {
      if (c.removed || c.kind === 'remote') continue;
      _v.subVectors(c.pos, p).setY(0); const d = _v.length(); if (d > 120) continue;
      const k = (1 - d / 120) * (S.shielded(_p.copy(p).setY(6), c) ? 0.3 : 1); G.chars.push(c, _v.normalize().multiplyScalar(30 * k).setY(12 * k), true, 3); G.chars.damage(c, 120 * k * k, null);
    }
    G.phys.impulse(p, 120, 40, 15);
  }

  // ---------- event list: every primitive alone, then named pairs ----------
  P.forEach((p, i) => CH.list.push({ n: p.n, d: p.d, p: [i], tone: p.tone }));
  (function () {
    const pairs = []; for (let i = 0; i < P.length; i++) for (let j = 0; j < P.length; j++) if (i !== j) pairs.push([i, j]);
    const r = G.mulberry(90210);
    for (let i = pairs.length - 1; i > 0; i--) { const j = Math.floor(r() * (i + 1)); const t = pairs[i]; pairs[i] = pairs[j]; pairs[j] = t; }
    const used = new Set();
    for (const [a, b] of pairs) {
      if (CH.list.length >= 340) break;
      const key = Math.min(a, b) + '_' + Math.max(a, b); if (used.has(key)) continue; used.add(key);
      const A = P[a], B = P[b];
      CH.list.push({ n: A.a + ' ' + B.n, d: A.d + ' ' + B.d, p: [a, b], tone: Math.sign(A.tone + B.tone) });
    }
  })();
  CH.total = CH.list.length;

  // ---------- stacking ----------
  // Every event stays active after the next one arrives, so they pile up and combine.
  const LONG = 150, SHORT = { lava: 60, toxic: 60, acid: 70, gravflip: 45, god: 45, slowmo: 45, blackhole: 45, orbital: 60, invert: 40, drunk: 60, camspin: 60, fog: 75, sandstorm: 75, acidrain: 60, disco: 75, missiles: 75, freeze: 45, floaty: 50, bees: 75, tornado: 80, airstrike: 80, highgrav: 75, flood: 75, tsunami: 60, ragparty: 45, quake: 60, earthquake: 60, deepfried: 60, noir: 75, retro: 75, shockwaves: 80, blizzard: 90, ice: 75, nuke: 30, shuffle: 12, legendary: 12, rebuild: 12, swapinv: 12, popenemies: 30, shields: 20 };
  CH.maxStack = () => G.quality > 0 || G.net.online() ? 6 : 4; // everyone in one city sees the same stack
  CH.reset = function () { for (const e of CH.active) end(e); CH.active.length = 0; S.reset(); CH.timer = 20; CH.cur = null; };
  function end(e) { for (const i of e.ev.p) { const p = P[i]; if (p.e) p.e(e, e.d[p.k]); } }
  // late: seconds the event has already been running, used when joining a game in progress
  CH.trigger = function (idx, seed, late) {
    const ev = CH.list[idx]; if (!ev) return;
    while (CH.active.length >= CH.maxStack()) end(CH.active.shift());
    const dur = Math.max(...ev.p.map(i => SHORT[P[i].k] || LONG));
    const e = { idx, ev, seed, t: late || 0, dur: ev.p.length > 1 ? Math.min(...ev.p.map(i => Math.max(40, SHORT[P[i].k] || LONG))) : dur, int: ev.p.length > 1 ? 0.75 : 1, r: G.mulberry(seed), d: {} };
    for (const i of ev.p) e.d[P[i].k] = {};
    CH.active.push(e); CH.cur = e; CH.count++;
    for (const i of ev.p) { const p = P[i]; if (p.s && (!late || p.u || p.m)) p.s(e, e.int, e.d[p.k]); if (late && p.k === 'nuke') e.d.nuke.done = true; }
    if (late) return;
    CH.seen.add(idx); G.game.saveSeen();
    G.ui.banner(ev, idx);
    G.sfx(ev.tone < 0 ? 'alarm' : ev.tone > 0 ? 'good' : 'weird', null, 0.9);
    G.ui.feed('Chaos #' + (idx + 1) + ': ' + ev.n + (CH.active.length > 1 ? ' (stack of ' + CH.active.length + ')' : ''));
  };
  CH.update = function (dt) {
    const auth = !G.net || G.net.isAuthority();
    CH.timer -= dt;
    if (auth && CH.timer <= 0) {
      CH.timer = CH.period;
      const idx = Math.floor(Math.random() * CH.list.length), seed = (Math.random() * 1e9) | 0;
      CH.trigger(idx, seed);
      if (G.net) G.net.send({ t: 'chaos', i: idx, s: seed });
    }
    for (let i = CH.active.length - 1; i >= 0; i--) {
      const e = CH.active[i]; e.t += dt;
      for (const pi of e.ev.p) { const p = P[pi]; if (p.u) p.u(e, dt, e.int, e.d[p.k]); }
      if (e.t >= e.dur) { end(e); CH.active.splice(i, 1); if (CH.cur === e) CH.cur = null; }
    }
  };
  // Combine the world changes of all stacked events: strongest value wins, colours blend, multipliers multiply.
  const MAX = { night: 0, rain: 0, snow: 0, lava: 0, acid: 0, poison: 0, cold: 0, water: -5, fly: 0, bounce: 0, drunk: 0, shake: 0, bigHeads: 1 }, MIN = { fogNear: 40, fogFar: 460 }, COL = ['skyTop', 'skyHor', 'fogCol', 'sunCol'], acc = {};
  CH.applyMods = function (m) {
    const css = new Set(); let roll = 0, heal = 0;
    for (const e of CH.active) for (const pi of e.ev.p) {
      const p = P[pi]; if (!p.m) continue;
      for (const k in MAX) { acc[k] = m[k]; m[k] = MAX[k]; } for (const k in MIN) { acc[k] = m[k]; m[k] = MIN[k]; } for (const k of COL) { acc[k] = m[k]; m[k] = null; }
      m.css = ''; m.camRoll = 0; m.heal = 0;
      p.m(m, e, e.int);
      for (const k in MAX) m[k] = Math.max(m[k], acc[k]); for (const k in MIN) m[k] = Math.min(m[k], acc[k]);
      for (const k of COL) if (acc[k]) m[k] = m[k] ? m[k].lerp(acc[k], 0.45) : acc[k];
      if (m.css) css.add(m.css); roll += m.camRoll; heal += m.heal;
    }
    m.css = [...css].join(''); m.camRoll = G.clamp(roll, -0.6, 0.6); m.heal = Math.min(heal, 12);
    m.gravity = G.clamp(m.gravity, -0.5, 2.6); m.speed = Math.min(m.speed, 2.2); m.jump = Math.min(m.jump, 3); m.timeScale = G.clamp(m.timeScale, 0.4, 1.8); m.fireRate = Math.min(m.fireRate, 5);
    m.playerScale = G.clamp(m.playerScale, 0.35, 2.8); m.friction = Math.max(m.friction, 0.08); if (m.wind.length() > 34) m.wind.setLength(34);
  };
})(window.G);
