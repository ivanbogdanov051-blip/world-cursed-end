'use strict';
// One shared city for everybody: what players tell each other and how it is shown. One player runs the city (bots, disasters,
// houses), the others follow. How messages travel and who runs the city is up to N.link: js/peer.js on the web page,
// js/arena/room.js in IU Arena.
(function (G) {
  const V = THREE.Vector3;
  const newId = () => { let s = 'wcp-'; for (let i = 0; i < 16; i++) s += 'abcdefghijklmnopqrstuvwxyz0123456789'[Math.floor(Math.random() * 36)]; return s; };
  // mode: solo = playing alone by choice, seek = looking for the city (the game keeps running), client, host
  const N = G.net = { mode: 'solo', myId: newId(), newId, info: new Map(), sendT: 0, city: 1, link: null };
  N.FROM_HOST = new Set(['join', 'leave', 'chaos', 'wx', 'sts', 'welcome', 'full', 'hs', 'hn']); // only believed when they come from whoever runs the city
  N.isAuthority = () => N.mode !== 'client';
  N.online = () => N.mode !== 'solo';
  N.myInfo = () => { const p = G.player; return { name: G.game.name, col: p ? [p.col[0].getHex(), p.col[1].getHex(), p.col[2].getHex(), p.col[4].getHex()] : G.game.colors }; };

  N.play = () => N.link.play();
  N.rename = function (id) { const p = G.player, old = N.myId; N.myId = id; if (p && p.id === old) { G.chars.byId.delete(old); p.id = id; G.chars.byId.set(id, p); G.home.renamed(old, id); } };
  // I run the city from now on, and its bots with it
  N.takeOver = function () { N.mode = 'host'; N.hostId = N.myId; N.adopt(); G.game.enterCity(null); };
  N.adopt = () => { for (const [id, inf] of [...N.info]) if (inf.bot) { N.info.delete(id); G.bots.adopt(id, inf); } };
  N.welcome = function () {
    const players = [{ id: N.myId, ...N.myInfo() }];
    for (const [id, inf] of N.info) players.push({ id, ...inf });
    players.push(...G.bots.infos());
    return { t: 'welcome', host: N.myId, seed: G.world.seed, bd: G.world.buildings.filter(b => !b.alive).map(b => b.id), bw: G.world.buildings.filter(b => b.alive && (b.lost || b.panels.some(p => p.off))).map(b => [b.id, b.lost, b.panels.filter(p => p.off).map(p => p.id)]), players, timer: G.chaos.timer, ch: G.chaos.active.map(e => ({ i: e.idx, s: e.seed, t: e.t })), hm: G.home.list(), tod: G.tod, wx: G.life.wx };
  };
  N.send = function (msg) {
    if (!N.link || !N.link.can()) return;
    msg.f = msg.f || N.myId; // whoever runs the city also speaks for the bots
    N.link.send(msg);
  };
  const drop = N.drop = function (id, quiet) {
    if (!N.link.forget(id) && !N.info.has(id)) return;
    const inf = N.info.get(id); N.info.delete(id);
    const c = G.chars.byId.get(id); if (c && c.kind === 'remote') G.chars.remove(c);
    if (inf && !quiet && !inf.bot) G.ui.feed(inf.name + ' left');
    N.link.dropped(id);
    G.ui.room();
  };
  const DEFCOL = [0xe0ac8a, 0xd63c3c, 0x333333, 0x222222];
  const cleanInfo = m => ({ name: G.safe.name(String(m.name || 'Player').slice(0, 16)), col: Array.isArray(m.col) && m.col.length >= 4 ? m.col.slice(0, 4).map(x => x & 0xffffff) : DEFCOL });
  N.addRemote = function (id, inf, bot) {
    if (id === N.myId || typeof id !== 'string') return;
    N.info.set(id, { name: inf.name, col: inf.col, bot: bot ? 1 : 0 });
    let c = G.chars.byId.get(id);
    if (!c) {
      c = G.chars.create({ id, kind: 'remote', team: 'player', hp: G.chars.HP, name: inf.name, pos: G.world.randomStreet(), colors: { skin: inf.col[0], shirt: inf.col[1], pants: inf.col[2], hair: inf.col[3], eye: 0x101010 } });
      c.held = null;
    }
    c.name = inf.name; c.bot = !!bot;
    G.ui.room();
    return c;
  };
  N.syncInfo = function (w) { N.hostId = w.host; const ids = new Set((Array.isArray(w.players) ? w.players : []).map(p => p.id)); for (const id of [...N.info.keys()]) if (!ids.has(id)) drop(id, true); };
  // bring my copy of the city in line with the one everybody shares
  N.applyWelcome = function (w) {
    G.bots.clear();
    for (const p of w.players) N.addRemote(p.id, cleanInfo(p), p.bot);
    const bd = new Set(w.bd); for (const b of G.world.buildings) if (!b.alive && !bd.has(b.id)) G.world.restoreBuilding(b, true);
    for (const id of bd) { const b = G.world.buildings[id]; if (b) G.world.destroyBuilding(b, null, true); }
    if (Array.isArray(w.bw)) for (const [id, n, ps] of w.bw) { const b = G.world.buildings[id]; if (!b) continue; G.world.loseStoreys(b, n | 0, true, true); for (const i of ps || []) if (b.panels[i]) G.world.breakPanel(b, b.panels[i], null, true, true); }
    if (typeof w.tod === 'number') G.tod = w.tod % 1; if (w.wx) G.life.setWeather(w.wx);
    const ch = Array.isArray(w.ch) ? w.ch.slice(0, 8) : [];
    if (ch.map(e => e.s).join() !== G.chaos.active.map(e => e.seed).join()) { G.chaos.reset(); for (const e of ch) G.chaos.trigger(e.i | 0, e.s | 0, Math.max(0.01, +e.t || 0)); }
    G.chaos.timer = G.clamp(+w.timer || 0, 0, G.chaos.period);
    N.send({ t: 'hi', ...N.myInfo() }); G.home.sync(w.hm);
  };

  // ---------- messages ----------
  // Anyone can be in the city, so nothing that arrives is trusted: odd values are dropped before they reach the game.
  const num = (x, lo, hi, def) => typeof x === 'number' && isFinite(x) ? Math.min(hi, Math.max(lo, x)) : def || 0;
  const vec = (a, n, lim) => Array.isArray(a) && a.length === n && a.every(x => typeof x === 'number' && isFinite(x) && Math.abs(x) <= lim);
  const cleanState = N.cleanState = function (m) {
    if (!m || !vec(m.p, 3, 3000)) return null;
    const s = { t: 'st', f: m.f, p: m.p, y: num(m.y, -1e4, 1e4), pi: num(m.pi, -2, 2), sp: num(m.sp, 0, 80), g: m.g ? 1 : 0, vy: num(m.vy, -99, 99), e: num(m.e, -1, G.chars.EMOTES.length - 1, -1) | 0, et: num(m.et, 0, 1e5), a: typeof m.a === 'string' ? m.a : '', as: m.as ? 1 : 0, ab: m.ab, at: num(m.at, 0, 99), h: G.items.ITEMS[m.h] ? m.h : null, sc: num(m.sc, 0.2, 5, 1), hp: num(m.hp, 0, 1e6), w: Array.isArray(m.w) ? m.w.slice(0, 6).filter(i => G.gear.slotOf(i)) : undefined, iv: m.iv, sh: m.sh, d: m.d, ho: m.ho, cl: m.cl, tm: typeof m.tm === 'string' ? m.tm : 0 };
    if (m.v && vec(m.v.q, 4, 1.1)) s.v = m.v;
    if (vec(m.r, 45, 3000)) s.r = m.r;
    return s;
  };
  function state(m) { const src = G.chars.byId.get(m.f); if (src && src.kind === 'remote') { src.net = m; src.netT = G.time; } }
  const C = () => G.chars;
  N.nameOf = id => { const c = id === N.myId ? null : N.info.get(id) || G.bots.get(id); return id === N.myId ? G.game.name : c ? c.name : ''; };
  N.handle = function (m) {
    const src = G.chars.byId.get(m.f);
    const me = m.to === N.myId ? G.player : N.mode === 'host' && m.to ? G.bots.get(m.to) : null; // who this is meant for: me, or a bot I run
    switch (m.t) {
      case 'hi': {
        const inf = cleanInfo(m), isNew = !N.info.has(m.f);
        N.addRemote(m.f, inf);
        if (isNew) G.ui.feed(inf.name + ' joined');
        N.link.joined(m.f, inf);
        break;
      }
      case 'join': if (m.id !== N.myId) { const isNew = !N.info.has(m.id), inf = cleanInfo(m); N.addRemote(m.id, inf, m.bot); if (isNew && !m.bot) G.ui.feed(inf.name + ' joined'); } break;
      case 'leave': drop(m.id); break;
      case 'st': state(m); break;
      case 'sts': if (Array.isArray(m.a)) for (const q of m.a) { const s = cleanState(q); if (s) state(s); } break;
      case 'chat': if (typeof m.m === 'string') { m.m = G.safe.text(m.m.slice(0, 160)); const n = N.info.get(m.f); G.ui.chat((n ? n.name : 'Player') + (n && n.bot ? ' [BOT]' : ''), m.m.slice(0, 160), src ? '#' + src.col[1].getHexString() : '#ccc'); G.sfx('chat', null, 0.6); if (N.mode === 'host') G.bots.hear(src, m.m); } break;
      case 'tq': if (me && src && m.to) G.tp.asked(me, src); break; // somebody wants to teleport to me, or to a bot I run
      case 'ta': if (m.to === N.myId) G.tp.answer(m.f, !!m.ok, vec(m.p, 3, 3000) ? m.p : null); break;
      case 'gift': if (m.to === N.myId && G.items.ITEMS[m.i]) G.game.gift(m.i); break; // a bot dropped something for me
      case 'use': if (src && vec(m.o, 3, 3000) && vec(m.d, 3, 3000)) G.items.remoteUse(src, m); break;
      case 'hq': if (N.mode === 'host' && m.to === N.myId) G.home.serve(m.f, m); break; // somebody wants to do something with a house
      case 'hs': if (N.mode === 'client') G.home.recv(m); break;
      case 'hn': if (N.mode === 'client' && m.to === N.myId) G.home.note(m); break;
      case 'dr': if (vec(m.p, 3, 3000)) G.home.dropped(m); break; // items and money somebody dropped, and who took them
      case 'dt': G.home.gone(m.n, m.f); break;
      case 'wx': if (N.mode === 'client') G.life.setWeather(m.k); break;
      case 'cx': if (vec(m.p, 3, 3000)) { if (src) { src.carNet = null; if (src.net) src.net.v = null; } if (m.pid >= 0) for (const o of G.phys.bodies) if (o.kind === 'car' && o.pid === m.pid && !o.pilot) o.dead = true; const b = G.phys.addCar(new V(+m.p[0] || 0, Math.max(0.75, +m.p[1] || 0), +m.p[2] || 0), +m.y || 0, m.c | 0); G.phys.pid--; b.pid = typeof m.pid === 'number' ? m.pid : -1; b.ty = m.ty ? 1 : 0; b.liv = m.lv | 0; b.sleep = 0; if (m.bu) { b.burnt = true; b.hp = 1e9; } else b.hp = G.clamp(+m.hp || 160, 1, 160); } break;
      case 'c4': if (src) G.items.detonateC4(src); break;
      case 'hit': if (me && src && !me.dead) { const y = src.yaw; src.yaw = num(m.yaw, -1e4, 1e4, y); G.chars.applyAct(m.k, src, me, m.pw); src.yaw = y; } break;
      case 'ia': if (me && src && me.pos.distanceTo(src.pos) < 8 && G.chars.ACTS[m.k]) { if (me !== G.player) G.bots.invited(me, src, m.k); else if (!G.input.fire) G.chars.joinAct(me, m.k, src); } break; // a friend wants a hug or a high five
      case 'grab': if (me && src && !me.dead) { me.heldBy = src; G.chars.ragdoll(me, 1e9); if (me === G.player) G.ui.feed((src.name || 'Someone') + ' grabbed you. Mash jump to break free.'); } break;
      case 'throw': if (me && src && me.heldBy === src) { const p = me; p.heldBy = null; p.ragMin = 1.2; p.ragT = 0; if (vec(m.v, 3, 200)) for (const v of p.pv) v.set(m.v[0], m.v[1], m.v[2]); } break;
      case 'chaos': if (N.mode === 'client') { G.chaos.trigger(m.i | 0, m.s | 0); G.chaos.timer = G.chaos.period; } break;
      case 'bd': { const b = G.world.buildings[m.b | 0]; if (b && b.alive) G.world.destroyBuilding(b, null, true); break; }
      case 'bp': { const b = G.world.buildings[m.b | 0], q = b && b.panels[m.p | 0]; if (q) G.world.breakPanel(b, q, null, true); break; }
      case 'bs': { const b = G.world.buildings[m.b | 0]; if (b) G.world.loseStoreys(b, m.n | 0, true); break; }
      case 'dm': G.survive.condemn(G.world.buildings[m.b | 0], G.clamp(+m.s || 4, 1, 8), true); break;
      case 'br': G.world.restoreBuilding(G.world.buildings[m.b | 0], true); break;
      case 'kill': { G.ui.feed((N.nameOf(m.k) || 'The city') + ' wrecked ' + (N.nameOf(m.f) || 'Someone')); if (m.k === N.myId) { G.game.addScore(5); G.home.killed(N.nameOf(m.f) || 'someone'); } const b = N.mode === 'host' && G.bots.get(m.k); if (b && src) G.bots.gloat(b, src); break; }
    }
  };

  // ---------- state sync ----------
  const r2 = x => Math.round(x * 100) / 100;
  N.update = function (dt) {
    if (!N.link || !N.link.can() || !G.player) return;
    N.sendT -= dt;
    if (N.sendT > 0) return;
    N.sendT = N.link.every(); N.link.state();
  };
  N.packBots = () => G.bots.list.map(c => { const s = pack(c); s.tm = c.bot.leader || 0; return s; });
  const pack = N.pack = function (p) {
    const m = { t: 'st', f: p.id, p: [r2(p.pos.x), r2(p.pos.y), r2(p.pos.z)], y: r2(p.yaw), pi: r2(p.pitch), sp: r2(p.anim.spd), g: p.onGround ? 1 : 0, vy: r2(p.vel.y), e: p.emote, et: r2(G.time - p.emoteT), a: p.act ? p.act.k : '', as: p.act && p.act.side ? 1 : 0, ab: p.act && p.act.to ? p.act.to.id : 0, at: p.act ? r2(p.act.t) : 0, h: p.held, sc: r2(p.scale), hp: Math.round(p.hp), iv: p.st.invis > 0 ? 1 : 0, sh: p.st.shield > 0 ? 1 : 0, d: p.dead ? 1 : 0, ho: p.hold ? p.hold.id : 0, cl: p.climb ? 1 : 0 };
    if (p.worn) { const w = G.gear.ids(p); if (w.length) m.w = w; }
    if (p.car) { const b = p.car; m.p = [r2(b.pos.x), r2(b.pos.y), r2(b.pos.z)]; m.v = { q: [b.q.x, b.q.y, b.q.z, b.q.w].map(x => Math.round(x * 1000) / 1000), c: b.color.getHex(), ty: b.ty, lv: b.liv, d: r2(G.clamp(1 - b.hp / 160, 0, 1)), b: b.brake ? 1 : 0, s: r2(b.steer || 0), vf: r2(b.vf || 0), pid: b.pid }; }
    if (p.rag) { const a = []; for (const q of p.pts) a.push(r2(q.x), r2(q.y), r2(q.z)); m.r = a; }
    return m;
  };
  const tv = new V(), REMOTE_LADDER = {};
  N.updateRemote = function (c, dt) {
    const s = c.net; if (!s) { G.chars.placePose(c, dt); return; }
    const k = 1 - Math.exp(-14 * dt);
    c.hp = s.hp; c.dead = !!s.d; c.held = s.h == null ? null : s.h; c.wornIds = s.w;
    c.st.invis = s.iv ? 1 : 0; c.st.shield = s.sh ? 1 : 0;
    c.scale = G.damp(c.scale, s.sc || 1, 6, dt); c.team2 = s.tm;
    if (s.v && Array.isArray(s.v.q) && s.v.q.length === 4) { // driving: the car they took is gone from its parking spot here too
      const v = s.v; if (!c.carNet) { c.carQ = null; if (v.pid >= 0) for (const b of G.phys.bodies) if (b.pid === v.pid && b.kind === 'car') { if (b.pilot) G.phys.exitCar(b.pilot); b.dead = true; } }
      c.carNet = { q: v.q.map(x => +x || 0), c: v.c | 0, ty: v.ty | 0, lv: v.lv | 0, d: +v.d || 0, b: v.b ? 1 : 0, s: +v.s || 0, vf: +v.vf || 0 }; c.rag = false; const t = tv.set(+s.p[0] || 0, +s.p[1] || 0, +s.p[2] || 0); if (c.pos.distanceToSquared(t) > 400) c.pos.copy(t); else c.pos.lerp(t, k); c.yaw = s.y; c.held = null; G.chars.placePose(c, dt); return;
    }
    c.carNet = null;
    if (Array.isArray(s.r) && s.r.length === 45) {
      if (!c.rag) { c.rag = true; }
      for (let i = 0; i < 15; i++) c.pts[i].lerp(tv.set(s.r[i * 3], s.r[i * 3 + 1], s.r[i * 3 + 2]), k);
      c.pos.set(c.pts[2].x, Math.max(0, c.pts[2].y - 0.9), c.pts[2].z);
      return;
    }
    if (c.rag) { c.rag = false; c.blend = 1; for (let i = 0; i < 15; i++) c.from[i].copy(c.pts[i]); }
    const tp = tv.set(s.p[0], s.p[1], s.p[2]);
    if (c.pos.distanceToSquared(tp) > 100) c.pos.copy(tp); else c.pos.lerp(tp, k);
    let dy = s.y - c.yaw; while (dy > Math.PI) dy -= 6.283; while (dy < -Math.PI) dy += 6.283; c.yaw += dy * k;
    c.climb = s.cl ? REMOTE_LADDER : null; c.pitch = s.pi || 0; c.anim.spd = s.sp || 0; c.onGround = !!s.g; c.air = s.g ? 0 : c.air + dt;
    c.anim.phase += dt * G.chars.stride(c.anim.spd / Math.max(0.5, c.scale));
    if (s.e >= 0) { const eT = (c.netT || G.time) - (s.et || 0); if (c.emote !== s.e || Math.abs(c.emoteT - eT) > 0.6) { const nw = c.emote !== s.e; c.emote = s.e; c.emoteT = eT; if (nw && G.chars.EMOTES[s.e]) G.chars.social(c, s.e); } } else c.emote = -1;
    c.act = s.a && G.chars.ACTS[s.a] ? { k: s.a, t: Math.min(s.at + (G.time - (c.netT || G.time)), G.chars.ACTS[s.a].d - 0.01), done: true, side: s.as, to: s.ab ? (s.ab === N.myId ? G.player : G.chars.byId.get(s.ab) || null) : null } : null;
    c.hold = s.ho ? (s.ho === N.myId ? G.player : G.chars.byId.get(s.ho) || null) : null;
    if (c.blend > 0) c.blend = Math.max(0, c.blend - dt * 5);
    c.vel.set(Math.sin(c.yaw) * c.anim.spd, (s.vy || 0), Math.cos(c.yaw) * c.anim.spd); G.chars.feel(c, dt);
    G.chars.placePose(c, dt);
  };
  N.chat = function (text) { N.send({ t: 'chat', m: text }); G.bots.hear(G.player, text); };
})(window.G);
