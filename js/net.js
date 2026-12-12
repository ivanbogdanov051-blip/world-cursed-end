'use strict';
(function (G) {
  const V = THREE.Vector3;
  const N = G.net = { mode: 'solo', peer: null, conns: new Map(), hostConn: null, myId: 'local', info: new Map(), sendT: 0, code: '' };
  const PREFIX = 'wcend-v1-';
  N.isAuthority = () => N.mode !== 'client';
  N.online = () => N.mode !== 'solo';
  N.myInfo = () => { const p = G.player; return { name: G.game.name, col: p ? [p.col[0].getHex(), p.col[1].getHex(), p.col[2].getHex(), p.col[4].getHex()] : G.game.colors }; };
  const code5 = () => { const A = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789'; let s = ''; for (let i = 0; i < 5; i++) s += A[Math.floor(Math.random() * A.length)]; return s; };

  N.host = function (cb, tries) {
    if (typeof Peer === 'undefined') return cb('Multiplayer library did not load. Check your connection.');
    const code = code5();
    const peer = new Peer(PREFIX + code, { debug: 0 });
    N.peer = peer;
    peer.on('open', id => { N.mode = 'host'; N.myId = id; N.code = code; cb(null, code); });
    peer.on('connection', conn => {
      conn.on('open', () => { N.conns.set(conn.peer, conn); safeSend(conn, welcome()); });
      conn.on('data', d => onData(d, conn.peer));
      conn.on('close', () => drop(conn.peer));
      conn.on('error', () => drop(conn.peer));
    });
    peer.on('error', err => {
      if (err.type === 'unavailable-id' && (tries || 0) < 3) { peer.destroy(); N.host(cb, (tries || 0) + 1); return; }
      if (N.mode !== 'host') cb(err.type || String(err)); else G.ui.feed('Network: ' + (err.type || err));
    });
    peer.on('disconnected', () => { try { peer.reconnect(); } catch (e) { } });
  };
  N.join = function (code, cb) {
    if (typeof Peer === 'undefined') return cb('Multiplayer library did not load. Check your connection.');
    code = code.trim().toUpperCase();
    let done = false;
    const fail = m => { if (done) return; done = true; try { N.peer && N.peer.destroy(); } catch (e) { } N.mode = 'solo'; cb(m); };
    const to = setTimeout(() => fail('Could not reach room ' + code + '. Check the code and that the host is still playing.'), 15000);
    const peer = new Peer(undefined, { debug: 0 });
    N.peer = peer;
    peer.on('open', id => {
      N.myId = id;
      const conn = N.hostConn = peer.connect(PREFIX + code, { reliable: true });
      conn.on('open', () => { N.code = code; });
      conn.on('data', d => {
        if (d.t === 'welcome' && !done) { done = true; clearTimeout(to); N.mode = 'client'; N.hostId = conn.peer; cb(null, d); return; }
        onData(d, conn.peer);
      });
      conn.on('close', () => { if (N.mode === 'client') { G.ui.feed('Host left the game. You are now playing solo.'); N.mode = 'solo'; for (const c of G.chars.list.filter(c => c.kind === 'remote')) G.chars.remove(c); G.ui.room(); } });
    });
    peer.on('error', err => fail(err.type === 'peer-unavailable' ? 'Room ' + code + ' was not found.' : 'Network error: ' + (err.type || err)));
  };
  function safeSend(conn, msg) { try { if (conn && conn.open) conn.send(msg); } catch (e) { } }
  function welcome() {
    const players = [{ id: N.myId, ...N.myInfo() }];
    for (const [id, inf] of N.info) players.push({ id, ...inf });
    return { t: 'welcome', seed: G.world.seed, bd: G.world.buildings.filter(b => !b.alive).map(b => b.id), bw: G.world.buildings.filter(b => b.alive && (b.lost || b.panels.some(p => p.off))).map(b => [b.id, b.lost, b.panels.filter(p => p.off).map(p => p.id)]), players, timer: G.chaos.timer, ch: G.chaos.active.map(e => ({ i: e.idx, s: e.seed, t: e.t })), tod: G.tod, wx: G.life.wx };
  }
  N.send = function (msg) {
    if (N.mode === 'solo') return;
    msg.f = N.myId;
    if (N.mode === 'host') {
      if (msg.to) { const c = N.conns.get(msg.to); safeSend(c, msg); return; }
      for (const c of N.conns.values()) safeSend(c, msg);
    } else safeSend(N.hostConn, msg);
  };
  function drop(id) {
    if (!N.conns.has(id) && !N.info.has(id)) return;
    N.conns.delete(id);
    const inf = N.info.get(id); N.info.delete(id);
    const c = G.chars.byId.get(id); if (c) G.chars.remove(c);
    if (inf) G.ui.feed(inf.name + ' left');
    if (N.mode === 'host') for (const cn of N.conns.values()) safeSend(cn, { t: 'leave', id, f: N.myId });
    G.ui.room();
  }
  N.addRemote = function (id, inf) {
    if (id === N.myId) return;
    N.info.set(id, { name: inf.name, col: inf.col });
    let c = G.chars.byId.get(id);
    if (!c) {
      c = G.chars.create({ id, kind: 'remote', team: 'player', name: inf.name, pos: G.world.randomStreet(), colors: { skin: inf.col[0], shirt: inf.col[1], pants: inf.col[2], hair: inf.col[3], eye: 0x101010 } });
      c.held = null;
    }
    c.name = inf.name;
    G.ui.room();
    return c;
  };
  N.applyWelcome = function (w) {
    for (const p of w.players) N.addRemote(p.id, p);
    for (const id of w.bd) { const b = G.world.buildings[id]; if (b) G.world.destroyBuilding(b, null, true); }
    if (Array.isArray(w.bw)) for (const [id, n, ps] of w.bw) { const b = G.world.buildings[id]; if (!b) continue; G.world.loseStoreys(b, n | 0, true, true); for (const i of ps || []) if (b.panels[i]) G.world.breakPanel(b, b.panels[i], null, true, true); }
    if (typeof w.tod === 'number') G.tod = w.tod % 1; if (w.wx) G.life.setWeather(w.wx);
    if (Array.isArray(w.ch)) for (const e of w.ch.slice(0, 8)) G.chaos.trigger(e.i | 0, e.s | 0, Math.max(0.01, +e.t || 0));
    G.chaos.timer = w.timer;
    N.send({ t: 'hi', ...N.myInfo() });
  };

  function onData(m, from) {
    if (!m || typeof m !== 'object' || typeof m.t !== 'string') return;
    if (N.mode === 'host') {
      m.f = from;
      if (m.to && m.to !== N.myId) { safeSend(N.conns.get(m.to), m); return; }
      if (!m.to) for (const [id, c] of N.conns) if (id !== from) safeSend(c, m);
    }
    handle(m);
  }
  function handle(m) {
    const src = G.chars.byId.get(m.f);
    switch (m.t) {
      case 'hi': {
        const inf = { name: String(m.name || 'Player').slice(0, 16), col: Array.isArray(m.col) ? m.col.slice(0, 4).map(x => x | 0) : [0xe0ac8a, 0xd63c3c, 0x333333, 0x222222] };
        const isNew = !N.info.has(m.f);
        N.addRemote(m.f, inf);
        if (isNew) G.ui.feed(inf.name + ' joined');
        if (N.mode === 'host') for (const [id, c] of N.conns) if (id !== m.f) safeSend(c, { t: 'join', id: m.f, ...inf, f: N.myId });
        break;
      }
      case 'join': if (m.id !== N.myId) { const isNew = !N.info.has(m.id); N.addRemote(m.id, { name: String(m.name || 'Player').slice(0, 16), col: m.col || [0xe0ac8a, 0xd63c3c, 0x333333, 0x222222] }); if (isNew) G.ui.feed((m.name || 'Player') + ' joined'); } break;
      case 'leave': drop(m.id); break;
      case 'st': if (src) { src.net = m; src.netT = G.time; } break;
      case 'chat': if (typeof m.m === 'string') { const n = N.info.get(m.f); G.ui.chat(n ? n.name : 'Player', m.m.slice(0, 160), src ? '#' + src.col[1].getHexString() : '#ccc'); G.sfx('chat', null, 0.6); } break;
      case 'use': if (src && Array.isArray(m.o) && Array.isArray(m.d)) G.items.remoteUse(src, m); break;
      case 'wx': if (N.mode === 'client') G.life.setWeather(m.k); break;
      case 'cx': if (Array.isArray(m.p)) { if (src) { src.carNet = null; if (src.net) src.net.v = null; } if (m.pid >= 0) for (const o of G.phys.bodies) if (o.kind === 'car' && o.pid === m.pid && !o.pilot) o.dead = true; const b = G.phys.addCar(new V(+m.p[0] || 0, Math.max(0.75, +m.p[1] || 0), +m.p[2] || 0), +m.y || 0, m.c | 0); G.phys.pid--; b.pid = typeof m.pid === 'number' ? m.pid : -1; b.ty = m.ty ? 1 : 0; b.liv = m.lv | 0; b.sleep = 0; if (m.bu) { b.burnt = true; b.hp = 1e9; } else b.hp = G.clamp(+m.hp || 160, 1, 160); } break;
      case 'c4': if (src) G.items.detonateC4(src); break;
      case 'hit': if (m.to === N.myId && src && G.player && !G.player.dead) { const y = src.yaw; if (typeof m.yaw === 'number') src.yaw = m.yaw; G.chars.applyAct(m.k, src, G.player, m.pw); src.yaw = y; } break;
      case 'ia': if (m.to === N.myId && src && G.player && !G.input.fire && G.player.pos.distanceTo(src.pos) < 8 && G.chars.ACTS[m.k]) G.chars.joinAct(G.player, m.k, src); break; // a friend wants a hug or a high five
      case 'grab': if (m.to === N.myId && src && G.player && !G.player.dead) { G.player.heldBy = src; G.chars.ragdoll(G.player, 1e9); G.ui.feed((src.name || 'Someone') + ' grabbed you. Mash jump to break free.'); } break;
      case 'throw': if (m.to === N.myId && G.player && G.player.heldBy === src) { const p = G.player; p.heldBy = null; p.ragMin = 1.2; p.ragT = 0; if (Array.isArray(m.v)) for (const v of p.pv) v.set(+m.v[0] || 0, +m.v[1] || 0, +m.v[2] || 0); } break;
      case 'chaos': if (N.mode === 'client') { G.chaos.trigger(m.i | 0, m.s | 0); G.chaos.timer = G.chaos.period; } break;
      case 'bd': { const b = G.world.buildings[m.b | 0]; if (b && b.alive) G.world.destroyBuilding(b, null, true); break; }
      case 'bp': { const b = G.world.buildings[m.b | 0], q = b && b.panels[m.p | 0]; if (q) G.world.breakPanel(b, q, null, true); break; }
      case 'bs': { const b = G.world.buildings[m.b | 0]; if (b) G.world.loseStoreys(b, m.n | 0, true); break; }
      case 'br': G.world.restoreBuilding(G.world.buildings[m.b | 0], true); break;
      case 'kill': { const a = N.info.get(m.k), v = N.info.get(m.f); const an = m.k === N.myId ? G.game.name : a ? a.name : 'The city', vn = v ? v.name : 'Someone'; G.ui.feed(an + ' wrecked ' + vn); if (m.k === N.myId) G.game.addScore(5); break; }
    }
  }

  // ---------- state sync ----------
  const r2 = x => Math.round(x * 100) / 100;
  N.update = function (dt) {
    if (N.mode === 'solo' || !G.player) return;
    N.sendT -= dt;
    if (N.sendT > 0) return;
    N.sendT = 1 / 15;
    const p = G.player;
    const m = { t: 'st', p: [r2(p.pos.x), r2(p.pos.y), r2(p.pos.z)], y: r2(p.yaw), pi: r2(p.pitch), sp: r2(p.anim.spd), g: p.onGround ? 1 : 0, vy: r2(p.vel.y), e: p.emote, et: r2(G.time - p.emoteT), a: p.act ? p.act.k : '', as: p.act && p.act.side ? 1 : 0, ab: p.act && p.act.to ? p.act.to.id : 0, at: p.act ? r2(p.act.t) : 0, h: p.held, sc: r2(p.scale), hp: Math.round(p.hp), iv: p.st.invis > 0 ? 1 : 0, sh: p.st.shield > 0 ? 1 : 0, d: p.dead ? 1 : 0, ho: p.hold ? p.hold.id : 0, cl: p.climb ? 1 : 0 };
    if (p.car) { const b = p.car; m.p = [r2(b.pos.x), r2(b.pos.y), r2(b.pos.z)]; m.v = { q: [b.q.x, b.q.y, b.q.z, b.q.w].map(x => Math.round(x * 1000) / 1000), c: b.color.getHex(), ty: b.ty, lv: b.liv, d: r2(G.clamp(1 - b.hp / 160, 0, 1)), b: b.brake ? 1 : 0, s: r2(b.steer || 0), vf: r2(b.vf || 0), pid: b.pid }; }
    if (p.rag) { const a = []; for (const q of p.pts) a.push(r2(q.x), r2(q.y), r2(q.z)); m.r = a; }
    N.send(m);
  };
  const tv = new V(), REMOTE_LADDER = {};
  N.updateRemote = function (c, dt) {
    const s = c.net; if (!s) { G.chars.placePose(c, dt); return; }
    const k = 1 - Math.exp(-14 * dt);
    c.hp = s.hp; c.dead = !!s.d; c.held = s.h == null ? null : s.h;
    c.st.invis = s.iv ? 1 : 0; c.st.shield = s.sh ? 1 : 0;
    c.scale = G.damp(c.scale, s.sc || 1, 6, dt);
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
  N.chat = function (text) { N.send({ t: 'chat', m: text }); };
})(window.G);
