'use strict';
// Computer players. They loot, fight, team up, dance and drive like anybody else, and always carry a BOT tag.
// Only the player running the city thinks for them; everyone else sees them as another player with the tag.
// What they say and understand is in botchat.js.
(function (G) {
  const V = THREE.Vector3, C = G.chars, R = Math.random, pick = a => a[Math.floor(R() * a.length)], rnd = (a, b) => a + R() * (b - a);
  const B = G.bots = { list: [], on: true };
  // ag: how often they pick fights, sk: aim, soc: how much they talk and team up
  const CAST = [
    { n: 'Rex', ag: 0.9, sk: 0.6, soc: 0.5, c: 0xc0392b }, { n: 'Luna', ag: 0.35, sk: 0.75, soc: 0.9, c: 0x9b6bff }, { n: 'Tank', ag: 0.7, sk: 0.4, soc: 0.4, c: 0x4f6b3a }, { n: 'Pixel', ag: 0.5, sk: 0.65, soc: 0.8, c: 0x14c4c4 },
    { n: 'Nova', ag: 0.6, sk: 0.85, soc: 0.5, c: 0xff9f1a }, { n: 'Biscuit', ag: 0.15, sk: 0.3, soc: 1, c: 0xd9a066 }, { n: 'Ziggy', ag: 0.5, sk: 0.5, soc: 1, c: 0xffe14d }, { n: 'Moxie', ag: 0.8, sk: 0.7, soc: 0.7, c: 0xff4fa3 }
  ];
  const _v = new V(), _v2 = new V(), _o = new V(), _d = new V(), _rc = {}, _ch = {};
  const wrap = a => Math.atan2(Math.sin(a), Math.cos(a)), flat = (a, b) => Math.hypot(a.x - b.x, a.z - b.z);
  const gone = c => !c || c.removed, person = c => !!c && c.team === 'player', isBot = c => !!(c && c.bot);
  const byId = id => id ? (G.player && G.player.id === id ? G.player : C.byId.get(id)) : null;
  const nameOf = c => c === G.player ? G.game.name : c.name;
  const say = (...a) => B.say(...a), quip = (...a) => B.quip(...a);
  B.get = id => { const c = C.byId.get(id); return c && c.kind === 'bot' ? c : null; };

  // ---------- coming and going ----------
  function create(id, name, col, pos) {
    const p = CAST.find(x => x.n === name) || CAST[0];
    const c = C.create({ id, kind: 'bot', team: 'player', name, pos, hp: C.HP, speed: 11, colors: { skin: col, shirt: col, pants: col, hair: col, eye: 0x101010 } });
    c.bot = { p, rel: new Map(), truce: new Map(), talk: new Map(), leader: null, foe: null, foeT: 0, t: R(), plan: null, calm: rnd(12, 30), order: null, wpT: 0, wp: new V(), err: new V(), burst: 0, aimT: 0, stuck: 0, stuckAll: 0, last: pos.clone(), side: 1, sideT: 0, strafe: 1, ask: null, oops: 0, quiet: 0 };
    c.yaw = R() * 6.28; arm(c); c.spawnProt = 2; B.list.push(c); return c;
  }
  const GADGET = { medkit: 1, shield: 1, giant: 1, turret: 1, decoy: 1, mega: 1, clones: 1, mines: 1, totem: 1, freeze: 1 };
  const useful = b => b.c === 'g' || b.c === 'm' || (b.c === 't' && b.proj !== 'c4') || !!GADGET[b.g];
  function arm(c) {
    const I = G.items; c.inv.length = 0; c.sel = 0;
    I.give(c, I.byName(pick(['Pistol', 'SMG', 'Assault Rifle', 'Shotgun', 'Revolver', 'Nail Gun']))); I.give(c, I.byName(pick(['Baseball Bat', 'Frying Pan', 'Wet Fish', 'Katana', 'Stop Sign']))); I.give(c, I.byName('Medkit'));
    for (let i = 0; i < 2; i++) { const id = I.randomItem(); if (useful(I.ITEMS[id].b)) I.give(c, id); }
  }
  const info = c => ({ id: c.id, name: c.name, col: [0, 1, 2, 4].map(i => c.col[i].getHex()), bot: 1 });
  B.infos = () => B.list.map(info);
  function add() {
    const used = new Set(B.list.map(c => c.name)), p = pick(CAST.filter(p => !used.has(p.n))); if (!p) return;
    let id = 'bot-'; for (let i = 0; i < 10; i++) id += Math.floor(R() * 36).toString(36);
    const c = create(id, p.n, p.c, G.world.randomStreet()); G.net.send({ t: 'join', ...info(c) }); G.ui.room();
  }
  function remove(c) { B.list.splice(B.list.indexOf(c), 1); if (c.car) G.phys.exitCar(c); C.remove(c); G.net.send({ t: 'leave', id: c.id }); G.ui.room(); }
  // I just took over the city: the bots I could see are mine to run now
  B.adopt = function (id, inf) {
    const old = C.byId.get(id), pos = old ? old.pos.clone() : G.world.randomStreet(), s = old && old.net; if (old) C.remove(old);
    const c = create(id, inf.name, inf.col[1], pos); if (!s) return;
    c.yaw = s.y; c.hp = G.clamp(s.hp, 1, C.HP); c.bot.leader = s.tm || null; if (s.d) C.kill(c, null);
  };
  B.reset = () => { B.list.length = 0; B.hush(); };
  B.clear = function () { for (const c of B.list) if (!c.removed) { if (c.car) G.phys.exitCar(c); C.remove(c); } B.reset(); };
  const humans = B.humans = () => C.list.filter(c => person(c) && !c.bot);
  let popT = 0;
  function population(dt) {
    popT -= dt; if (popT > 0) return; popT = B.list.length ? 2.5 : 0.8;
    if (G.net.mode === 'seek' && [...G.net.info.values()].some(i => i.bot)) return; // the city is changing hands, its bots come along
    const h = humans().length, want = !B.on || h > 12 ? 0 : G.clamp((G.quality > 0 ? 6 : 5) - h, 2, 5);
    if (B.list.length < want) add();
    else if (B.list.length > want) remove(B.list.find(c => c.dead) || B.list.find(c => !c.bot.leader) || B.list[0]);
  }

  // ---------- who likes whom ----------
  const rel = (c, o) => c.bot.rel.get(o.id) || 0;
  const like = (c, o, n) => c.bot.rel.set(o.id, G.clamp(rel(c, o) + n, -6, 6));
  const leaderOf = c => c.kind === 'bot' ? c.bot.leader : null;
  const mates = (a, b) => { if (a === b) return true; const la = leaderOf(a), lb = leaderOf(b); return la === b.id || lb === a.id || (!!la && la === lb); };
  const truced = (c, o) => (c.bot.truce.get(o.id) || 0) > G.time;
  function join(c, o) {
    const b = c.bot; b.leader = o.id; b.order = b.foe = b.plan = null; b.oops = 0; if (rel(c, o) < 2) b.rel.set(o.id, 2);
    for (const x of B.list) if (x.bot.foe && mates(x, x.bot.foe)) x.bot.foe = null;
  }
  function leave(c) { c.bot.leader = null; c.bot.order = null; }
  function setFoe(c, o, t) { if (gone(o) || o === c || o.dead) return; const b = c.bot; b.foe = o; b.foeT = t || 18; b.aimT = rnd(0.35, 0.9); b.plan = null; c.emote = -1; }
  const owner = s => s && s.owner && s.owner.pos ? s.owner : s;

  // somebody hurt somebody: stand by your team
  B.saw = function (src, t) {
    src = owner(src); if (!src || src === t || !src.pos || gone(src)) return;
    for (const c of B.list) {
      if (c.dead || c === src || c === t) continue; const b = c.bot;
      if (mates(c, t) && !mates(c, src) && (!b.foe || b.foe.team === 'enemy')) setFoe(c, src, 15);
      else if (person(t) && mates(c, src) && !mates(c, t) && !b.foe && b.order !== 'stay') setFoe(c, t, 12);
    }
  };
  B.hurt = function (c, src, dmg) {
    src = owner(src); if (!src || src === c || !src.pos || gone(src)) return; const b = c.bot;
    if (!person(src)) { if (!b.foe && src.team === 'enemy') setFoe(c, src, 8); return; }
    if (mates(c, src)) {
      b.oops += dmg;
      if (b.oops > 70) { say(c, pick(['That is it, we are done.', 'You keep hitting me! Team over.', 'Traitor!']), 0.4); leave(c); if (leaderOf(src) === c.id) leave(src); like(c, src, -5); setFoe(c, src); }
      else if (dmg > 3) quip(c, ['Hey! Same team!', 'Watch your aim!', 'Ow, I am on your side.'], 6);
      return;
    }
    like(c, src, -dmg / 22); b.truce.delete(src.id);
    if (b.foe === src) b.foeT = 18;
    else if (!b.foe || b.foe.team === 'enemy' || R() < 0.35) { if (R() < 0.35 * b.p.soc) quip(c, ['Oh, it is on, @.', 'Bad idea, @!', 'Hey! What was that for, @?', 'You want a fight, @? Fine.'], 14, src); setFoe(c, src); }
  };
  B.onDeath = function (c, src) {
    src = owner(src); const b = c.bot; b.foe = b.plan = null; G.home.botDied(c);
    if (person(src) && src !== c) {
      like(c, src, -1.5); G.ui.feed(nameOf(src) + ' wrecked ' + c.name); if (src === G.player) { G.game.addScore(5); G.home.killed(c.name); }
      if (src.kind === 'bot') B.gloat(src, c);
      else if (R() < 0.4) quip(c, ['Okay, that was clean.', 'I will be back, @.', 'Rude.', 'gg', 'How did you even hit that, @?', 'Lag. Definitely lag.'], 8, src, 1);
    } else if (R() < 0.15) quip(c, ['This city hates me.', 'Wrecked by the weather again.', 'I saw that coming and still died.'], 20, null, 1);
    G.net.send({ t: 'kill', k: person(src) ? src.id : '', f: c.id });
  };
  B.gloat = function (c, victim) {
    if (R() < 0.35 * c.bot.p.soc) quip(c, ['Got you, @.', 'Sit down, @.', 'Too easy.', 'gg @', 'Nothing personal, @.'], 12, victim, 0.8);
    if (c.bot.foe === victim) c.bot.foe = null; if (R() < 0.3) c.bot.plan = { k: 'emote', i: pick(['Taunt', 'Flex', 'Laugh', 'Floss']), t: 2.2 };
  };
  // a real player wants a hug, a high five or a handshake
  B.invited = (c, src, k) => { if (c.bot.foe === src) return; C.joinAct(c, k, src); like(c, src, 0.7); if (R() < 0.4) quip(c, ['Nice.', 'Aww.', 'Yes!', 'Good one, @.'], 10, src, 0.7); };

  // ---------- getting around ----------
  function walkable(a, p) {
    _d.set(p.x - a.x, 0, p.z - a.z); const d = _d.length(); if (d < 0.5) return true; _d.divideScalar(d);
    for (const s of [-0.4, 0.4]) { _o.set(a.x - _d.z * s, a.y + 0.9, a.z + _d.x * s); if (G.world.raycast(_o, _d, d - 0.3, _rc) && _rc.col !== 'ground') return false; }
    return true;
  }
  // straight there if nothing is in the way, otherwise along the streets, crossing by crossing
  function route(c, p, skip) {
    const W = G.world, H = W.half, w = c.bot.wp; if (flat(c.pos, p) < 70 && walkable(c.pos, p)) return w.copy(p);
    const ci = Math.round((c.pos.x + H - 5) / W.B), cj = Math.round((c.pos.z + H - 5) / W.B); let best = 1e9, bx = p.x, bz = p.z;
    for (let i = ci - 1; i <= ci + 1; i++) for (let j = cj - 1; j <= cj + 1; j++) {
      if (i < 0 || j < 0 || i >= W.N || j >= W.N) continue; const x = i * W.B - H + 5, z = j * W.B - H + 5, d = Math.hypot(x - c.pos.x, z - c.pos.z); if (d < skip) continue;
      const cost = d + Math.abs(x - p.x) + Math.abs(z - p.z); if (cost >= best || !walkable(c.pos, _v2.set(x, 0, z))) continue; best = cost; bx = x; bz = z;
    }
    return w.set(bx, 0, bz);
  }
  function go(c, p, stop, dt) { // true once we are there
    const b = c.bot; if (flat(c.pos, p) < stop && Math.abs(p.y - c.pos.y) < 3) return true;
    const l = p.y > c.pos.y + 3 ? G.world.ladderFor(p) : null;
    if (l && l.b.alive) { // they are on a roof: use the ladder
      const out = (c.pos.x - l.x) * l.nx + (c.pos.z - l.z) * l.nz, lat = (c.pos.x - l.x) * l.nz - (c.pos.z - l.z) * l.nx;
      if (out > 0 && out < 1.1 && Math.abs(lat) < 0.55 && !(c.grabT > G.time)) { C.grab(c, l, false); return false; }
      p = new V(l.x + l.nx * 0.7, 0, l.z + l.nz * 0.7);
    }
    b.wpT -= dt; if (b.wpT <= 0 || flat(c.pos, b.wp) < 1.2) { b.wpT = rnd(0.5, 0.9); route(c, p, 3); }
    c.wish.set(b.wp.x - c.pos.x, 0, b.wp.z - c.pos.z); const k = c.wish.length(); if (k > 0.01) c.wish.divideScalar(k);
    return false;
  }
  function unstick(c, dt) {
    const b = c.bot, moved = flat(c.pos, b.last) / Math.max(dt, 1e-3); b.last.copy(c.pos);
    if (moved < 2.5 && !c.act) { b.stuck += dt; b.stuckAll += dt; if (b.stuck > 0.45) { b.stuck = 0; b.side = R() < 0.5 ? 1 : -1; b.sideT = rnd(0.5, 1.4); if (R() < 0.6) c.wantJump = true; } }
    else { b.stuck = Math.max(0, b.stuck - dt); b.stuckAll = Math.max(0, b.stuckAll - dt * 0.7); }
    if (b.stuckAll > 7) { b.stuckAll = 0; b.plan = null; if (!humans().some(h => h.pos.distanceTo(c.pos) < 35)) { G.items.moveChar(c, G.world.randomStreet()); return; } }
    if (b.sideT > 0) { b.sideT -= dt; const a = b.side * 1.35, x = c.wish.x, z = c.wish.z, s = Math.sin(a), k = Math.cos(a); c.wish.set(x * k - z * s, 0, x * s + z * k); }
  }
  const turn = (c, y, dt, k) => { c.yaw += wrap(y - c.yaw) * Math.min(1, dt * (k || 11)); };
  const face = (c, p, dt, k) => turn(c, Math.atan2(p.x - c.pos.x, p.z - c.pos.z), dt, k);

  // ---------- fighting ----------
  const ITEM = s => G.items.ITEMS[s.id], blast = b => (b.c === 't' && !/banana|flash|shuriken|axe|boomer/.test(b.proj) && !b.soft) || b.boom || /rocket|grenade|plasma|firework|^ball/.test(b.proj || '');
  function choose(c, dist) { // best thing in the bag for this distance
    let bi = 0, bs = -1;
    c.inv.forEach((s, i) => {
      const it = ITEM(s), b = it.b; let v = 0;
      if (b.c === 'g') v = dist < (b.proj === 'flame' ? 9 : b.cone ? 8 : b.rng || 90) ? 4 + Math.min(4, it.dmg * (b.pel || 1) * it.rate / 60) - (s.rl > 0 ? 3 : 0) : 0.5;
      else if (b.c === 'm') v = dist < 4.5 ? 6 : 0.4; else if (b.c === 't') v = dist > 9 && dist < 26 ? 5.5 : 0;
      if (blast(b) && dist < 8) v = 0.1; v *= rnd(0.8, 1.2); if (v > bs) { bs = v; bi = i; }
    });
    return bi;
  }
  const MOVES = ['kick', 'push', 'slap', 'uppercut', 'headbutt', 'trip', 'tackle', 'spinkick', 'slam', 'hold'];
  function shoot(c, s, o, d, dt) { c.held = s.id; G.items.use(c, s, true, true, o.clone(), d.clone(), dt); }
  function useGadget(c, g) {
    const s = c.inv.find(s => ITEM(s).b.g === g); if (!s || s.cd > 0 || c.act || (g === 'giant' && G.mods.playerScale > 1.2)) return false;
    shoot(c, s, c.pts[6], _d.set(Math.sin(c.yaw), 0, Math.cos(c.yaw)), 0.016); return true;
  }
  function fight(c, t, dt) {
    const b = c.bot, dist = c.pos.distanceTo(t.pos); b.foeT -= dt; b.wepT = (b.wepT || 0) - dt;
    if (c.hp < c.maxHp * 0.35 && useGadget(c, 'medkit')) return;
    if (c.hp < c.maxHp * 0.28 && b.p.ag < 0.6 && dist < 25) { // run away
      const p = new V().subVectors(c.pos, t.pos).setY(0).normalize().multiplyScalar(30).add(c.pos).setY(0); go(c, p, 1, dt); turn(c, Math.atan2(c.wish.x, c.wish.z), dt); if (R() < dt * 0.5) c.wantJump = true; return;
    }
    if (c.hold) { // swing them round, then let fly
      if (!(b.holdT > 0)) b.holdT = rnd(0.4, 1.4); b.holdT -= dt; turn(c, c.yaw + 0.5, dt, 14); if (b.holdT <= 0) { if (R() < 0.6) C.release(c, 1); else C.act(c, pick(['kick', 'push', 'uppercut'])); } return;
    }
    if (b.wepT <= 0) { b.wepT = rnd(1.2, 3); if (!c.act) { b.rush = dist < 14 && R() < 0.25 + b.p.ag * 0.25; const m = b.rush ? c.inv.findIndex(s => ITEM(s).b.c === 'm') : -1; c.sel = m >= 0 ? m : choose(c, dist); } if (R() < 0.08) useGadget(c, pick(['shield', 'giant', 'turret', 'decoy', 'clones', 'mines', 'totem', 'freeze', 'camp', 'skates', 'storm', 'hive'])); }
    b.seeT = (b.seeT || 0) - dt; if (b.seeT <= 0) { b.seeT = 0.25; b.sees = C.los(c, t); }
    const s = c.inv[c.sel], it = s && ITEM(s), w = it && it.b, melee = !w || w.c === 'm' || w.c === 'x', want = melee || b.rush ? 1.3 : w.proj === 'flame' || w.pel ? 6 : 13;
    if (!b.sees || dist > want * 1.6 || (want < 2 && dist > want)) go(c, t.pos, 1, dt);
    else if (want > 2) { // circle and dodge
      _v.subVectors(t.pos, c.pos).setY(0).normalize(); const k = dist < want * 0.6 ? -0.8 : 0.15; if (R() < dt * 0.7) b.strafe *= -1;
      c.wish.set(_v.x * k - _v.z * b.strafe, 0, _v.z * k + _v.x * b.strafe).normalize(); c.wantSpeed = 0.75; if (R() < dt * 0.35) c.wantJump = true;
    }
    const ty = Math.atan2(t.pos.x - c.pos.x, t.pos.z - c.pos.z);
    if (b.sees || dist < 4) turn(c, ty, dt, 13); else turn(c, Math.atan2(c.wish.x, c.wish.z), dt);
    b.aimT -= dt; if (!b.sees) return;
    if (dist < 2.6 && Math.abs(t.pos.y - c.pos.y) < 2 && !c.act && b.aimT <= 0 && (!melee || R() < 0.45)) { C.act(c, pick(MOVES)); b.aimT = rnd(0.35, 0.9); return; }
    if (it && it.sp.length && !c.act && R() < dt * 2.2 && Math.abs(wrap(ty - c.yaw)) < 0.3 && G.items.botSpecial(c, s, dist, _d.subVectors(t.pts[1], c.pts[6]).normalize())) return;
    if (!w || c.act || Math.abs(wrap(ty - c.yaw)) > 0.4 || (blast(w) && dist < 7)) return;
    if (melee) { if (w.c === 'm' && dist < (w.rng || 2.2) + 0.4) shoot(c, s, c.pts[6], _d.subVectors(t.pts[1], c.pts[6]).normalize(), dt); return; }
    // lead the target, with a hand that is never perfectly steady
    const h = c.pts[6], fl = w.ps ? dist / w.ps : 0, sh = (1.15 - b.p.sk) * (isBot(t) ? 0.06 : 0.085) * (1 + Math.hypot(t.vel.x, t.vel.z) * 0.05);
    if (R() < dt * 4) b.err.set(rnd(-1, 1), rnd(-0.6, 0.6), rnd(-1, 1));
    _v.copy(t.pts[1]); _v.x += t.vel.x * fl; _v.z += t.vel.z * fl; if (w.c === 't' || w.proj === 'grenade') _v.y += dist * 0.14;
    _d.subVectors(_v, h).normalize().addScaledVector(b.err, sh).normalize(); c.pitch = Math.asin(G.clamp(_d.y, -1, 1));
    if (b.aimT > 0) return;
    const hit = C.rayChars(h, _d, dist + 2, c, _ch); if (hit && hit.c !== t && person(hit.c) && mates(c, hit.c)) return; // a friend is in the way
    b.burst -= dt; if (b.burst < -rnd(0.5, 1.3)) b.burst = w.auto ? rnd(0.4, 1.1) : 0.12; if (b.burst > 0) { shoot(c, s, h, _d, dt); if (!w.auto) b.burst = 0; }
  }

  // ---------- deciding what to do ----------
  function decide(c) {
    const b = c.bot, f = b.foe; let L = byId(b.leader); if (b.leader && gone(L)) { leave(c); L = null; }
    if (f && (gone(f) || f.dead || b.foeT <= 0 || c.pos.distanceTo(f.pos) > 95 || f.st.invis > 0 || (person(f) && (mates(c, f) || truced(c, f))))) b.foe = null;
    if (!b.foe) {
      const z = C.nearest(c.pos, 17, o => o.team === 'enemy' && !o.dead); if (z) { setFoe(c, z, 8); return; }
      if (b.order === 'fight') { const o = C.nearest(c.pos, 80, o => person(o) && !o.dead && o !== c && !mates(c, o)); if (o) setFoe(c, o, 25); return; }
    }
    if (!b.foe && c.hp < c.maxHp * 0.6 && useGadget(c, 'medkit')) return;
    if (b.foe || b.order) return;
    b.calm -= 0.45;
    if (b.calm <= 0) { // pick a fight, or make a friend
      b.calm = rnd(14, 45) * (1.4 - b.p.ag);
      const near = C.list.filter(o => person(o) && o !== c && !o.dead && !mates(c, o) && o.pos.distanceTo(c.pos) < 55 && !(o.spawnProt > 0) && !(o.st.invis > 0));
      const after = o => B.list.filter(x => x.bot.foe === o).length; // never a whole crowd against one person
      const prey = near.filter(o => !truced(c, o) && rel(c, o) < 2.5 && after(o) < (isBot(o) ? 2 : 1)).map(o => [o, rel(c, o) + rnd(-2, 2)]).sort((x, y) => x[1] - y[1])[0];
      if (prey && R() < b.p.ag) { setFoe(c, prey[0], rnd(12, 24)); if (R() < 0.4 * b.p.soc) quip(c, ['Hey @, catch!', 'Nice spot, @. Mine now.', 'You look easy to hit, @.', 'Nothing personal, @.', '@! Fight me!'], 15, prey[0]); return; }
      const pal = pick(near.filter(o => rel(c, o) > -2 && !leaderOf(o)));
      if (pal && !b.leader && R() < b.p.soc * 0.45 && !B.list.some(x => x.bot.leader === c.id)) {
        if (pal.kind === 'bot') { const yes = R() < pal.bot.p.soc; say(c, pal.name + pick([', want to team up?', ', you and me against the rest?']), 0.2); say(pal, yes ? pick(['Sure, let us go.', 'Deal.', 'I am in.']) : pick(['I work alone.', 'Nah, not today.']), 2.4); if (yes) join(pal, c); }
        else if (!(b.askCd > G.time)) { b.askCd = G.time + 90; b.ask = { id: pal.id, t: G.time + 25 }; say(c, 'Hey ' + nameOf(pal) + ', want to team up? Just say yes.', 0.2); }
        return;
      }
    }
    if (L || b.plan) return;
    const r = R();
    if (r < 0.14) { const pk = G.world.nearestPickup(c.pos, 30); if (pk && pk.p.y < 2 && useful(G.items.ITEMS[pk.item].b) && walkable(c.pos, pk.p)) { b.plan = { k: 'loot', pk, t: 9 }; return; } }
    else if (r < 0.2) b.plan = { k: 'emote', i: pick(C.EMOTES)[0], t: rnd(2.5, 6) };
    else if (r < 0.26 && c.inv.some(s => blast(ITEM(s).b))) b.plan = { k: 'smash', t: 7 };
    else if (r < 0.34) { const car = parked(c, 25); if (car) b.plan = { k: 'car', car, t: 8 }; }
    if (!b.plan) { const h = R() < 0.4 ? pick(humans()) : null, p = h && !h.dead ? h.pos.clone().add(_v.set(rnd(-9, 9), 0, rnd(-9, 9))) : G.world.randomStreet(); p.y = 0; b.plan = { k: 'walk', p, t: 22 }; }
  }
  function carryOut(c, dt) {
    const b = c.bot, P = b.plan; P.t -= dt; if (P.t <= 0) { if (P.k === 'emote') c.emote = -1; b.plan = null; return; }
    if (P.k === 'walk') { if (go(c, P.p, 2.5, dt)) b.plan = null; c.wantSpeed = 0.8; }
    else if (P.k === 'loot') {
      if (!P.pk.act) b.plan = null;
      else if (go(c, P.pk.p, 1.4, dt)) { const it = G.items.ITEMS[P.pk.item]; P.pk.act = false; G.home.took(P.pk); G.look.grab(P.pk, c); b.plan = null; G.sfx('pick', c.pos, 0.6); if (c.inv.length > 5) c.inv.splice(Math.floor(R() * 5), 1); c.sel = G.items.give(c, it.id); if (it.rar > 2) quip(c, ['Ooh, a ' + it.name + '!'], 30); }
    }
    else if (P.k === 'emote') { if (!P.on && c.onGround) { P.on = true; C.startEmote(c, C.emoteId(P.i)); } }
    else if (P.k === 'act') { // walk up to somebody, then do it
      const o = byId(P.to); if (gone(o) || o.dead) b.plan = null;
      else if (go(c, o.pos, 2, dt)) { b.plan = null; if (P.give) hand(c, o, P.give); else { c.yaw = Math.atan2(o.pos.x - c.pos.x, o.pos.z - c.pos.z); C.act(c, P.a); } }
    }
    else if (P.k === 'car') { if (P.car.pilot || P.car.dead || P.car.burnt) b.plan = null; else if (go(c, P.car.pos, 3.2, dt)) { G.phys.enterCar(c, P.car); b.driveT = rnd(14, 30); b.rev = b.jam = 0; b.goal = null; b.plan = null; } }
    else if (P.k === 'smash') {
      const s = c.inv.find(s => blast(ITEM(s).b) && s.rl <= 0), far = x => Math.hypot(x.x - c.pos.x, x.z - c.pos.z); if (!s || (P.hit && !P.hit.alive)) { b.plan = null; return; }
      const t = P.hit = P.hit || G.world.buildings.filter(x => x.alive && !x.fall && far(x) > 18).sort((x, y) => far(x) - far(y))[0]; if (!t) { b.plan = null; return; }
      face(c, t, dt); if (far(t) > 42) { go(c, new V(t.x, 0, t.z), 1, dt); return; }
      c.sel = c.inv.indexOf(s); c.held = s.id; P.aim = (P.aim || 0) + dt;
      if (P.aim > 0.7) { _d.set(t.x - c.pos.x, 5, t.z - c.pos.z).normalize(); const h = C.rayChars(c.pts[6], _d, 30, c, _ch); if (h && person(h.c)) return; shoot(c, s, c.pts[6], _d, dt); P.n = (P.n || 0) + 1; P.aim = -0.6; if (P.n > 2) P.t = 0.5; }
    }
  }
  function drive(c, dt) {
    const b = c.bot, car = c.car, T = b.foe && !b.foe.dead ? b.foe : null, v = car.vf || 0; b.driveT -= dt; c.held = null;
    if (b.driveT <= 0 || b.jam > 3 || b.order) { if (Math.abs(v) < 6) G.phys.exitCar(c); else { car.inp.f = 0; car.inp.hb = true; } return; }
    if (!b.goal || flat(c.pos, b.goal) < 12) b.goal = G.world.randomStreet();
    b.wpT -= dt; if (b.wpT <= 0 || flat(c.pos, b.wp) < 6) { b.wpT = 0.8; route(c, T ? T.pos : b.goal, 8); }
    const dy = wrap(Math.atan2(b.wp.x - c.pos.x, b.wp.z - c.pos.z) - G.phys.yawOf(car)), top = Math.abs(dy) > 0.5 ? 8 : 20; car.inp.hb = false;
    if (b.rev > 0) { b.rev -= dt; car.inp.f = -1; car.inp.s = -Math.sign(dy); return; }
    car.inp.s = G.clamp(dy * 2.2, -1, 1); car.inp.f = v > top + 3 ? -0.6 : v > top ? 0 : 1;
    if (Math.abs(v) < 1.2) { b.slow = (b.slow || 0) + dt; if (b.slow > 1.3) { b.slow = 0; b.rev = 1.1; b.jam = (b.jam || 0) + 1; } } else b.slow = 0;
    for (const o of C.list) if (o.kind === 'remote' && !o.dead && !o.carNet && Math.abs(v) > 6 && o.pos.distanceTo(car.pos) < 2.6 && !(o.ranT > G.time)) { o.ranT = G.time + 1; G.net.send({ t: 'hit', to: o.id, k: 'car', yaw: c.yaw, f: c.id }); }
  }
  // run inside before gas, cold, acid or lava starts to hurt, wait there until it wears off, and step out of red circles
  function shelter(c, dt) {
    const b = c.bot, S = G.survive, ex = c.ex; if (!ex || !c.sh) return false;
    const w = Math.max(ex.gas, ex.cold, ex.acid, ex.heat), k = !c.sh.in && S.inMark(c.pos);
    if (k) { c.wish.set(c.pos.x - k.p.x, 0, c.pos.z - k.p.z); if (c.wish.lengthSq() < 0.01) c.wish.x = 1; c.wish.normalize(); turn(c, Math.atan2(c.wish.x, c.wish.z), dt); b.last.copy(c.pos); return true; }
    if (b.hide && (!b.hide.alive || S.doomed(b.hide) || w < 0.04 || b.hideT > 25)) { b.hide = null; b.hideT = 0; }
    if (!b.hide) {
      if (w < 0.4 || (b.foe && w < 0.7) || c.sh.in) return false;
      const n = S.nearest(c.pos, false, c); if (!n || n.d > 70) return false; b.hide = n.b; b.hideIn = false; b.hideT = 0; c.emote = -1;
    }
    b.hideT += dt; const foe = b.foe && !gone(b.foe) && !b.foe.dead && c.pos.distanceTo(b.foe.pos) < 9;
    if (c.sh.b === b.hide && flat(c.pos, S.door(b.hide, 0)) > 2) { b.last.copy(c.pos); return !foe; }
    const out = S.door(b.hide, 1.6), d = flat(c.pos, out); if (d < 1.6) b.hideIn = true; else if (d > 9) b.hideIn = false;
    go(c, b.hideIn ? S.door(b.hide, -3) : out, 0.6, dt); unstick(c, dt); turn(c, Math.atan2(c.wish.x, c.wish.z), dt); return true;
  }
  // called by the character code once a frame while the bot is on its feet
  B.think = function (c, dt) {
    const b = c.bot; c.wish.set(0, 0, 0); c.wantSpeed = 1; c.wantJump = c.jumpHeld = false; G.items.tickSlots(c, dt);
    if (c.st.frozen > 0 || c.st.stun > 0) return;
    if (c.st.dance > 0) { if (c.emote !== 1 && !c.act) C.startEmote(c, 1); return; }
    if (c.act && c.act.to && C.ACTS[c.act.k].pal) { c.held = null; return; }
    b.t -= dt; if (b.t <= 0) { b.t = rnd(0.3, 0.6); decide(c); }
    if (c.climb) { const up = b.foe || byId(b.leader); c.climbV = up && up.pos.y > c.pos.y - 1 ? 1 : -1; c.held = null; return; }
    if (c.car) return drive(c, dt);
    if (G.mods.lava > 0.3 && c.pos.y < 0.4 && R() < dt * 5) c.wantJump = true;
    if (shelter(c, dt)) return;
    const L = byId(b.leader); c.lookAt = b.foe || C.nearest(c.pos, 7, o => person(o) && o !== c && !o.dead);
    if (b.foe && !gone(b.foe) && !b.foe.dead) { c.emote = -1; fight(c, b.foe, dt); }
    else if (b.plan && (b.plan.told || !L)) carryOut(c, dt);
    else if (b.order === 'stay') { if (c.emote < 0 && c.lookAt) face(c, c.lookAt.pos, dt, 5); }
    else if (b.order === 'come') { const o = byId(b.to); if (gone(o) || go(c, o.pos, 3, dt)) b.order = null; }
    else if (L && !L.dead) { // stay close to the team, dance when they dance
      const i = B.list.indexOf(c), d = flat(c.pos, L.pos), there = go(c, new V(L.pos.x + Math.sin(i * 2.1) * 2.6, L.pos.y, L.pos.z + Math.cos(i * 2.1) * 2.6), 2.6, dt);
      if (there && C.dancing(L) && !C.dancing(c)) C.startEmote(c, L.emote); else if (c.emote >= 0 && C.emoteOpt(c.emote).dance && !C.dancing(L)) c.emote = -1;
      if (!there) { c.emote = -1; c.wantSpeed = d > 7 ? 1 : 0.6; }
      if (d > 70 && L.pos.y < 1) { b.far = (b.far || 0) + dt; if (b.far > 12) { b.far = 0; G.items.moveChar(c, L.pos.clone().add(_v.set(4, 0, 4))); } } else b.far = 0;
    }
    if (c.wish.lengthSq() > 0.01) { unstick(c, dt); if (!b.foe) { turn(c, Math.atan2(c.wish.x, c.wish.z), dt); c.pitch = 0; } if (c.emote >= 0 && C.emoteOpt(c.emote).full) c.emote = -1; } else b.last.copy(c.pos);
    const s = c.inv[c.sel]; c.held = s && c.emote < 0 && !c.hold && (b.foe || ITEM(s).b.c !== 'x') ? s.id : null;
  };
  B.update = function (dt) {
    if (!G.net.isAuthority()) return;
    population(dt);
    for (const c of B.list) {
      const b = c.bot;
      if (c.dead) { if (c.car) G.phys.exitCar(c); if (c.deadT > 4.5) revive(c); continue; }
      if (c.heldBy) { b.grab = (b.grab || 0) + dt; if (b.grab > 3 + (c.seed % 1) * 3) { b.grab = 0; c.heldBy = null; c.ragMin = 0.3; c.ragT = 0; } } else b.grab = 0; // wriggle free
      if (b.oops > 0) b.oops -= dt * 1.5;
    }
    B.talkStep(dt);
  };
  function revive(c) {
    const b = c.bot, L = byId(b.leader); c.dead = false; c.hp = c.maxHp; c.rag = false; c.heldBy = c.hold = c.act = c.held = null; c.blend = 0; c.emote = -1; for (const k in c.st) c.st[k] = 0;
    const p = L && !L.dead && !gone(L) && L.pos.y < 1 ? L.pos.clone().add(_v.set(rnd(-6, 6), 0, rnd(-6, 6))) : null;
    G.items.moveChar(c, p && !G.world.buildingAt(p) ? p : G.world.randomStreet()); c.pos.y = 0; c.vel.set(0, 0, 0); C.setPoseNow(c); arm(c); c.spawnProt = 2.5; b.foe = b.hide = null; b.stuckAll = 0; b.calm = rnd(8, 20); G.fx.sparkle(c.pts[1], 1, 0xffffff, 12);
  }
  // put an item at somebody's feet; pickups live on each player's own screen
  function hand(c, o, kind) {
    const I = G.items, have = c.inv.find(s => kind === 'med' ? ITEM(s).b.g === 'medkit' : ITEM(s).b.c === 'g'), id = kind === 'any' || !have ? (kind === 'med' ? I.byName('Medkit') : I.randomItem(null, 1)) : have.id;
    C.act(c, 'throw', () => { }); if (o.kind === 'remote') G.net.send({ t: 'gift', to: o.id, i: id }); else if (o === G.player) G.game.gift(id);
    say(c, pick(['Here you go: ', 'Catch! ', 'Take this: ']) + I.ITEMS[id].name + '.', 1.1); like(c, o, 0.5);
  }
  // the nearest car that is standing still
  const parked = (c, r) => { let best = null; for (const b of G.phys.bodies) { if (b.kind !== 'car' || b.dead || b.burnt || b.pilot || b.drv || b.pos.y > 3 || b.vel.lengthSq() > 9) continue; const d = flat(b.pos, c.pos); if (d < r) { r = d; best = b; } } return best; };
  B.x = { parked, R, pick, rnd, flat, wrap, gone, person, isBot, byId, nameOf, rel, like, leaderOf, mates, join, leave, setFoe, owner, ITEM, blast };
})(window.G);
