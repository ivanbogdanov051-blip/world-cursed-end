'use strict';
// Every disaster can be survived. This file holds the ways how: shelter, meters that fill up before anything hurts,
// red circles where something is about to land, limits on disaster damage, healing when you stay out of trouble, and the advice on screen.
(function (G) {
  const V = THREE.Vector3, C = G.chars, S = G.survive = {}, _v = new V(), _o = new V(), _rc = {};

  // what to do about each disaster, shown on screen while it is active
  S.TIPS = {
    meteor: 'Run out of the red circles, or wait inside a building.', quake: 'Stand still when a jolt comes and you keep your feet. Stay away from buildings.', horde: 'They are slower than you. Keep moving, or fight from a doorway.',
    runners: 'Get in a car, or fight with your back to a wall.', brutes: 'They are slow. Keep your distance and shoot.', robots: 'Break their line of sight behind walls and cars.',
    tornado: 'Run sideways, you are faster. Buildings and cars hold you down.', lightning: 'Go indoors, or run out of the red circles.', airstrike: 'Red circles show where the bombs land. Walls protect you.',
    collapse: 'Dust and rumbling mean a building is about to fall. Get away from it.', flood: 'Climb a ladder to a roof, or hold jump to swim.', lava: 'Hop onto cars and crates, or go indoors. Your feet can take the heat for a moment.',
    acid: 'Get under a roof or into a car before the acid meter is full.', blackhole: 'Run away from it. Walls and cars hold you down.', fires: 'Keep away from the flames. Rain and water put you out.',
    toxic: 'The gas stays low and outside: go indoors, into a car or up on a roof.', blizzard: 'Warm up indoors, in a car or near a fire. Running slows the cold down.', sandstorm: 'Wait indoors where the wind cannot push you, or use the map.',
    wind: 'Indoors the wind cannot push you. Keep away from loose cars.', carrain: 'Run out of the red circles, or wait inside a building.', missiles: 'Go indoors and they lose you, or dodge sideways at the last moment.',
    mines: 'Mines blink red and beep when you are close. Walk around them.', night: 'Zombies are slow. Follow the street lights and the red dots on the map.', ghosts: 'They are slower than you, and bullets work. Keep moving.',
    goblins: 'They are weak. Swing something wide, or drive a car.', clones: 'Use cover and fight them one at a time.', titan: 'It is slow. Stay out of reach of its feet and shoot from far away.',
    orbital: 'Keep running, you are faster. It stops to cool down every few seconds.', volcano: 'Run out of the red circles, or wait inside a building.', tsunami: 'Climb to a roof, or wait indoors. It is over quickly.',
    shockwaves: 'Jump just as the circle closes and it passes under you.', magstorm: 'Go indoors or sit in a car: loose metal cannot reach you.', hail: 'Get under any roof or into a car.',
    bees: 'You are faster. Go indoors or into a car and they give up.', nuke: 'Get indoors or behind a building before it lands. Far away is safer.', gravflip: 'Hold jump while you fall to land softly, or stay under a ceiling.',
    highgrav: 'Falls hurt more. Take the ladder down instead of jumping.', fog: 'Stay near walls and use the map.', floaty: 'Hold jump while you fall to land softly.'
  };
  S.tipsOf = ev => ev.p.map(i => S.TIPS[G.chaos.PRIMS[i].k]).filter(Boolean);

  // ---------- shelter ----------
  function look(c) {
    const p = c.rag ? c.pts[1] : c.pos, b = p.y < 4 ? G.world.buildingAt(p) : null, s = c.sh || (c.sh = {});
    s.b = b; s.in = !!(b || c.car); s.roof = s.in || G.world.covered(c.pts[0]); s.high = p.y > 6; s.warm = false;
    for (const d of G.items.deps) if ((d.type === 'tent' || d.type === 'camp') && Math.abs(p.y - d.p.y) < 2.5) { const q = (p.x - d.p.x) ** 2 + (p.z - d.p.z) ** 2; if (d.type === 'tent' && q < 4.4) s.in = s.roof = true; if (d.type === 'camp' && q < 36) s.warm = true; }
    if (G.mods.cold > 0) for (const z of G.fx.zones) if (z.type === 'fire' && z.p.distanceToSquared(p) < (z.r + 5) * (z.r + 5)) { s.warm = true; break; }
  }
  S.sheltered = c => !!(c && c.sh && c.sh.in);
  S.calm = c => !!(c.sh && c.sh.roof); // out of the wind

  // up: seconds in the open before it starts to hurt, down: seconds to recover, d: damage a second after that
  const EX = S.EX = {
    gas: { m: 'poison', up: 15, down: 4, d: 4, n: 'Gas', c: '#a5d64a' }, cold: { m: 'cold', up: 22, down: 4, d: 3, n: 'Cold', c: '#9fd8ff' },
    acid: { m: 'acid', up: 8, down: 3, d: 5, n: 'Acid', c: '#d7f05a' }, heat: { m: 'lava', up: 2.2, down: 1.2, d: 9, n: 'Heat', c: '#ff8a3a' }
  };
  function safe(k, c) {
    const s = c.sh;
    if (k === 'gas') return s.in || s.high; if (k === 'cold') return s.in || s.warm; if (k === 'acid') return s.roof;
    return s.in || !(c.rag ? c.pts[2].y < 0.5 : c.onGround && c.pos.y < 0.15) || c.pos.y < G.mods.water;
  }
  // once a frame for everybody this computer is in charge of
  S.tick = function (c, dt) {
    c.shT = (c.shT || 0) - dt; if (c.shT <= 0 || !c.sh) { c.shT = c === G.player ? 0.15 : 0.35 + Math.random() * 0.15; look(c); }
    const ex = c.ex || (c.ex = { gas: 0, cold: 0, acid: 0, heat: 0 }), st = c.st; let hurt = 0;
    for (const k in EX) {
      const E = EX[k], m = G.mods[E.m];
      if (c.dead) { ex[k] = 0; continue; }
      if (!(m > 0) || safe(k, c) || G.gear.proof(c, k)) { if (ex[k] > 0) ex[k] = Math.max(0, ex[k] - dt / E.down); continue; }
      ex[k] = Math.min(1, ex[k] + dt * Math.min(1, m) / E.up * (k === 'cold' && c.anim.spd > 4 ? 0.55 : 1));
      if (ex[k] >= 1) { hurt = Math.max(hurt, E.d * Math.min(1, m)); if (k === 'heat') st.burn = Math.max(st.burn || 0, 0.4); }
    }
    if (c.dead) return;
    if (hurt) C.damage(c, hurt * dt, null);
    if (c.dead) return;
    if (st.burn > 0 && (c.pos.y + 0.4 < G.mods.water || (G.mods.rain > 0.4 && !c.sh.roof && !(G.mods.acid > 0)))) st.burn -= dt * 2.5; // water puts you out
    if (c.team === 'player' && c.hp < c.maxHp && G.time - (c.hurtT || 0) > 5) c.hp = Math.min(c.maxHp, c.hp + (c.sh.in ? 9 : 5) * dt); // catch your breath
  };
  // Disasters pile up, so no single one may finish a healthy player, and a hard hit is followed by a short breather.
  S.soften = function (c, d) {
    if (d >= 4) {
      if (c.mercy > G.time) d *= 0.25; else if (d >= 10) c.mercy = G.time + 1.4;
      d = Math.min(d, 45); return c.hp > 30 && d >= c.hp ? c.hp - 5 : d;
    }
    const t = Math.min(1, Math.max(0, G.time - (c.envT || 0))); c.envT = G.time; // at most 9 a second from everything together
    c.env = Math.min(8, (c.env == null ? 8 : c.env) + t * 9); d = Math.min(d, c.env); c.env -= d; return d;
  };
  // is there a wall or roof between a blast and this character?
  S.shielded = function (p, c) {
    const s = c.sh; if (!s) return false;
    if (s.b && (p.y > 4.2 || G.world.buildingAt(p) !== s.b)) return true;
    _o.copy(p); _o.y += 0.4; _v.subVectors(c.pts[1], _o); const l = _v.length(); if (l < 1.5) return false;
    return G.world.raycast(_o, _v.divideScalar(l), l - 0.4, _rc) && !!_rc.col && _rc.col !== 'ground';
  };

  // ---------- red circles ----------
  const marks = S.marks = [], MAX = 60, _m = new THREE.Matrix4(), _q = new THREE.Quaternion(), _s = new V(), _c = new THREE.Color(); let ring = null;
  S.mark = function (p, r, t) { // something lands at p in t seconds and hurts within r metres
    if (marks.length >= MAX || p.distanceToSquared(G.camera.position) > 14400) return;
    if (p.y < 1 && G.world.buildingAt(p)) return; // it will hit the roof
    marks.push({ p: p.clone(), r, t, d: t });
  };
  S.inMark = p => { for (const k of marks) if (Math.abs(p.y - k.p.y) < 6 && (p.x - k.p.x) ** 2 + (p.z - k.p.z) ** 2 < k.r * k.r) return k; return null; };
  S.init = () => {
    if (!ring) {
      const g = new THREE.RingGeometry(0.92, 1, 40); g.rotateX(-Math.PI / 2);
      ring = G.mkInst(g, new THREE.MeshBasicMaterial({ transparent: true, opacity: 0.85, depthWrite: false, side: THREE.DoubleSide, forceSinglePass: true, toneMapped: false }), MAX * 2, false); ring.frustumCulled = false; G.scene.add(ring); ring.count = 0;
    }
  };
  function drawMarks(dt) {
    S.init();
    let n = 0;
    for (let i = marks.length - 1; i >= 0; i--) {
      const k = marks[i]; k.t -= dt; if (k.t <= 0) { marks.splice(i, 1); continue; }
      const y = Math.max(k.p.y, 0, G.mods.water) + 0.14, f = k.t / k.d, b = 0.7 + 0.3 * Math.sin(G.time * 18);
      ring.setMatrixAt(n, _m.compose(_o.set(k.p.x, y, k.p.z), _q, _s.set(k.r, 1, k.r))); ring.setColorAt(n++, _c.setRGB(b, 0.1 * b, 0.05 * b));
      ring.setMatrixAt(n, _m.compose(_o, _q, _s.set(k.r * f, 1, k.r * f))); ring.setColorAt(n++, _c.setRGB(1, 0.4, 0.08));
    }
    ring.visible = n > 0; ring.count = n; ring.instanceMatrix.needsUpdate = true; if (ring.instanceColor) ring.instanceColor.needsUpdate = true;
  }

  // ---------- buildings that are about to fall ----------
  const doom = S.doom = [];
  S.doomed = b => doom.some(d => d.b === b);
  S.condemn = function (b, t, fromNet) {
    if (!b || !b.alive || b.fall || b.shop || S.doomed(b)) return; doom.push({ b, t, s: 0 });
    G.sfx('crumble', new V(b.x, 2, b.z), 0.8, 0.6); if (!fromNet && G.net) G.net.send({ t: 'dm', b: b.id, s: t });
  };
  function stepDoom(dt) {
    for (let i = doom.length - 1; i >= 0; i--) {
      const d = doom[i], b = d.b; d.t -= dt; d.s -= dt; if (!b.alive) { doom.splice(i, 1); continue; }
      if (d.s <= 0) {
        d.s = 0.12;
        for (let k = 0; k < 3; k++) { const s = Math.random() < 0.5 ? 1 : -1, x = Math.random() < 0.5; G.fx.dust(new V(b.x + (x ? s * (b.w / 2 + 0.4) : (Math.random() - 0.5) * b.w), Math.random() * 4, b.z + (x ? (Math.random() - 0.5) * b.d : s * (b.d / 2 + 0.4))), 2, 1.6); }
        if (G.player && Math.hypot(G.player.pos.x - b.x, G.player.pos.z - b.z) < 35) G.fx.shake(0.05);
      }
      if (d.t <= 0) { doom.splice(i, 1); G.world.destroyBuilding(b); }
    }
  }
  const beside = (b, p, r) => Math.abs(p.x - b.x) < b.w / 2 + r && Math.abs(p.z - b.z) < b.d / 2 + r;

  // ---------- the way to the nearest shelter ----------
  const OUT = [[-1, 0], [1, 0], [0, -1], [0, 1]];
  S.door = (b, out) => { const o = OUT[b.side]; return new V(b.x + o[0] * (b.w / 2 + out), 0, b.z + o[1] * (b.d / 2 + out)); };
  S.nearest = function (p, cars, c) {
    let best = null, bd = 1e9;
    for (const b of G.world.buildings) { if (!b.alive || b.fall || S.doomed(b) || G.home.locked(b, c)) continue; const q = S.door(b, 0), d = Math.hypot(q.x - p.x, q.z - p.z); if (d < bd) { bd = d; best = { p: q, d, b }; } }
    if (cars) { const c = G.phys.nearCar({ pos: p }, Math.min(bd, 40)); if (c) best = { p: c.pos, d: Math.hypot(c.pos.x - p.x, c.pos.z - p.z), car: c }; }
    return best;
  };

  // ---------- advice for the player ----------
  let sayT = 0, sayS = '';
  S.alert = (s, t) => { sayS = s; sayT = t; };
  const NEED = { gas: 'Toxic gas: go indoors, into a car or up on a roof', cold: 'Freezing: go indoors, into a car or near a fire', acid: 'Acid rain: get under a roof or into a car', heat: 'Lava: get off the ground or go indoors' };
  // what the screen should say right now: t text, bad urgent, bars the meters, goal the nearest shelter
  S.state = function () {
    const p = G.player, r = { t: '', bad: false, bars: [], goal: null }; S.goal = null; if (!p || p.dead || !p.ex || !p.sh) return r;
    let worst = null;
    for (const k in EX) {
      const on = G.mods[EX[k].m] > 0, v = p.ex[k]; if (!on && v < 0.02) continue;
      const ok = !on || safe(k, p); r.bars.push({ k, v, ok }); if (!ok && (!worst || v > p.ex[worst])) worst = k;
    }
    const d = doom.find(d => beside(d.b, p.pos, 5) && p.pos.y < d.b.h + 3), b = p.sh.b, k = !p.sh.in && S.inMark(p.pos);
    if (d) { r.t = 'This building is about to fall, get away'; r.bad = true; }
    else if (k) { r.t = k.jump ? 'Jump when the circle closes' : 'Get out of the red circle'; r.bad = true; }
    else if (sayT > 0) { r.t = sayS; r.bad = true; }
    else if (b && b.hp < b.maxHp * 0.3) { r.t = 'This building will not last much longer'; r.bad = true; }
    else if (worst) { r.t = NEED[worst]; r.bad = p.ex[worst] > 0.6; r.goal = S.nearest(p.pos, true, p); }
    else if (r.bars.some(q => G.mods[EX[q.k].m] > 0)) r.t = 'You are safe here';
    S.goal = r.goal; return r;
  };

  S.update = function (dt) { if (sayT > 0) sayT -= dt; stepDoom(dt); drawMarks(dt); };
  S.reset = function () { marks.length = doom.length = 0; sayT = 0; S.goal = null; };
})(window.G);
