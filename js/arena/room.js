'use strict';
// IU Arena: the city travels through the IU room. Every player hears every other player directly. One of them runs the shared
// part (bots, disasters, houses); nobody's browser is a referee for anything of value. When that player leaves, falls asleep
// or drops out, the next one carries on with the same city.
//
// A packet is { v: 1, s: session, n: number, m: [messages] } or, for something large, { v, s, n, p: [id, part, parts, text] }.
// Who sent it comes from the room, never from the packet. Every number counts once, so a repeated packet changes nothing.
(function (G) {
  const N = G.net, iu = G.arena.iu, L = N.link = {}, now = () => performance.now();
  const PACKET = 3800, PER_SEC = 17, PART = 1100, WAIT = 2500; // IU allows 4 KiB a message and about 20 messages a second
  const enc = new TextEncoder(), size = o => enc.encode(JSON.stringify(o)).length;
  const session = Math.floor(Math.random() * 2 ** 31);
  const R = G.arena.room = { joined: false, on: false, self: null, ids: new Set(), term: 0, host: null, got: 0, sent: 0 };
  let seq = 0, tokens = PER_SEC, tokenT = now(), electAt = 0, askAt = 0, claimAt = 0, hiddenAt = 0, calmAt = 0, tick = null;
  const out = [], parts = [], peers = new Map(); // id → { s, top, seen, rx, st, cnt, big, kill }

  // ---------- sending ----------
  L.can = () => R.on && N.mode !== 'solo' && R.ids.size > 1;
  L.forget = () => false; L.joined = () => { }; L.dropped = () => { }; // who is here comes from the room itself
  L.every = () => R.ids.size < 7 ? 1 / 12 : 1 / 10;
  L.send = function (m) {
    if (N.FROM_HOST.has(m.t) && N.mode !== 'host') return; // only whoever runs the city may say these
    if (size(m) <= PACKET - 80) { if (out.length < 400) out.push(m); return; }
    const t = JSON.stringify(m), id = Math.floor(Math.random() * 2 ** 31), all = Math.ceil(t.length / PART); if (all > 120) return console.warn('Too large to send', m.t);
    for (let i = 0; i < all; i++) parts.push([id, i, all, t.slice(i * PART, (i + 1) * PART)]);
  };
  const tell = m => { if (L.can()) { L.send({ ...m, f: N.myId }); flush(); } };
  function post(body) {
    const t = now(); tokens = Math.min(PER_SEC, tokens + (t - tokenT) / 1000 * PER_SEC); tokenT = t; if (tokens < 1) return false; tokens--;
    try { iu.send({ v: 1, s: session, n: ++seq, ...body }); R.sent++; } catch (e) { console.warn('The room did not take a message', e); } return true;
  }
  // what is waiting goes first, then where everybody is; whatever does not fit waits for the next turn
  function flush(state) {
    if (!L.can()) { out.length = parts.length = 0; return; }
    let room = PACKET - 60, k = 0; const list = [], fit = m => { const n = size(m) + 1; if (room < n) return false; room -= n; list.push(m); return true; };
    while (k < out.length && k < 60 && fit(out[k])) k++;
    for (const m of state || []) fit(m);
    if (list.length && post({ m: list })) out.splice(0, k);
    for (let i = 0; i < 3 && parts.length && tokens > 4; i++) if (post({ p: parts[0] })) parts.shift();
  }
  L.state = function () {
    if (!L.can()) return; const a = [N.pack(G.player)];
    if (N.mode === 'host') for (const s of N.packBots()) a.push({ t: 'sts', f: N.myId, a: [s] });
    flush(a);
  };

  // ---------- receiving ----------
  // true the first time a number of this sender comes by
  function fresh(p, s, n) {
    if (!Number.isInteger(s) || !Number.isInteger(n) || n < 1) return false;
    if (p.s !== s) { p.s = s; p.top = 0; p.seen.clear(); p.big.clear(); }
    if (n <= p.top - 512 || p.seen.has(n)) return false; p.seen.add(n); p.top = Math.max(p.top, n);
    if (p.seen.size > 1024) for (const k of p.seen) if (k <= p.top - 512) p.seen.delete(k);
    return true;
  }
  const peer = id => { let p = peers.get(id); if (!p) peers.set(id, p = { s: null, top: 0, seen: new Set(), rx: now(), st: 0, cnt: 0, big: new Map(), kill: -1e9 }); return p; };
  function onMessage(e) {
    const from = e && e.from, d = e && e.data; if (!R.on || typeof from !== 'string' || from === R.self || !R.ids.has(from) || !d || typeof d !== 'object' || d.v !== 1) return;
    const p = peer(from); if (++p.cnt > 900 || !fresh(p, d.s, d.n)) return; p.rx = now(); // cnt sinks by 60 a second: a flood is cut off, the pile that waited while this device was stuck is not
    if (Array.isArray(d.p)) {
      const [id, i, all, t] = d.p; if (![id, i, all].every(Number.isInteger) || all < 1 || all > 120 || i < 0 || i >= all || typeof t !== 'string' || t.length > PART) return;
      let b = p.big.get(id); if (!b) { if (p.big.size > 3) p.big.delete(p.big.keys().next().value); p.big.set(id, b = { all, a: [], n: 0 }); } if (b.all !== all || b.a[i] != null) return;
      b.a[i] = t; if (++b.n === all) { p.big.delete(id); let m = null; try { m = JSON.parse(b.a.join('')); } catch (er) { } take(m, from, p); }
    } else if (Array.isArray(d.m)) for (const m of d.m.slice(0, 80)) take(m, from, p);
  }
  const CONTROL = new Set(['who', 'host', 'ask', 'pass']);
  function take(m, from, p) {
    if (!m || typeof m !== 'object' || typeof m.t !== 'string' || N.mode === 'solo' || !G.player && G.game.state === 'play') return;
    if (CONTROL.has(m.t)) return control(m, from);
    if (m.t === 'welcome') { if (m.to === N.myId && R.host === from && N.mode === 'seek') welcomed(m, from); return; }
    const fromHost = from === R.host && N.mode === 'client', bot = fromHost && m.f !== from && N.info.get(m.f);
    if (N.FROM_HOST.has(m.t) && !fromHost) return;
    if ((m.t === 'join' || m.t === 'leave') && (R.ids.has(m.id) || (m.t === 'join' && !m.bot))) return; // only bots come and go this way
    m.f = bot && bot.bot ? m.f : from; // whoever runs the city also speaks for its bots
    if (m.t === 'gift' && m.f === from) return;
    if (m.t === 'kill' && m.f === from) { if (now() - p.kill < 2500) return; p.kill = now(); } // nobody is wrecked twice before getting up again
    if (m.to && m.to !== N.myId && !(N.mode === 'host' && G.bots.get(m.to))) { if (N.mode === 'host' && m.t === 'hit') G.bots.saw(G.chars.byId.get(from), G.chars.byId.get(m.to)); return; }
    if (m.t === 'sts' && Array.isArray(m.a)) m.a = m.a.slice(0, 12).filter(s => s && N.info.get(s.f) && N.info.get(s.f).bot);
    if (m.t === 'st') { m = N.cleanState(m); if (!m) return; m.f = from; p.st = now(); }
    try {
      if (!N.info.has(from) && m.t !== 'hi') { N.addRemote(from, { name: 'Player', col: [0xe0ac8a, 0xd63c3c, 0x333333, 0x222222] }); tell({ t: 'who', to: from }); } // moved before saying hello
      N.handle(m); R.got++;
    } catch (er) { console.warn('Ignored a bad message', m.t, er); }
  }

  // ---------- who runs the city ----------
  const hello = () => ({ t: 'hi', ...N.myInfo() });
  const term = x => Number.isInteger(x) && x >= 0 ? Math.min(x, R.term + 1000) : 0;
  const alive = id => { const p = peers.get(id); return !!p && now() - p.rx < 10000; };
  function control(m, from) {
    if (m.to && m.to !== N.myId) return;
    if (m.t === 'who') { tell(hello()); if (N.mode === 'host') tell({ t: 'host', k: R.term }); return; }
    if (m.t === 'ask') { if (N.mode === 'host' && m.to) { L.send({ ...N.welcome(), to: from, f: N.myId }); flush(); } return; }
    if (m.t === 'pass') { if (from === R.host && m.to && N.mode !== 'host') lead(term(m.k)); return; }
    const k = term(m.k); if (N.mode === 'host') { // two cities met: the one that changed hands more often stays, otherwise the one with the lower id
      if (k > R.term || (k === R.term && from < R.self)) { R.term = k; N.mode = 'seek'; follow(from); } else if (now() - calmAt > 400) { calmAt = now(); tell({ t: 'host', k: R.term }); } return;
    }
    if (R.host && R.host !== from && R.ids.has(R.host) && alive(R.host) && k <= R.term) return; // mine is still there
    R.term = Math.max(R.term, k); if (R.host !== from) follow(from);
  }
  function follow(id) { R.host = N.hostId = id; electAt = askAt = 0; if (N.mode === 'client') N.mode = 'seek'; ask(); G.ui.room(); }
  function ask() { if (N.mode !== 'seek' || !R.host || now() < askAt) return; askAt = now() + 2500; tell({ t: 'ask', to: R.host }); }
  function welcomed(w, from) {
    if (w.host !== from || !Number.isInteger(w.seed)) return; w.players = (Array.isArray(w.players) ? w.players : []).filter(p => p && typeof p.id === 'string' && (R.ids.has(p.id) || p.bot)).slice(0, 24);
    for (const id of R.ids) if (id !== R.self && !w.players.some(p => p.id === id)) { const i = N.info.get(id); if (i) w.players.push({ id, name: i.name, col: i.col }); }
    N.mode = 'client'; N.lost = false; N.syncInfo(w); G.game.enterCity(w); G.ui.room(); R.got++;
  }
  // I run the city from here on
  function lead(k) {
    R.term = Math.max(R.term, k || 0) + 1; R.host = R.self; electAt = 0; N.lost = false; claimAt = now() + 3000;
    N.takeOver(); G.home.orphans(id => R.ids.has(id)); tell({ t: 'host', k: R.term }); G.ui.room();
  }
  // nobody runs it: wait in a fixed order, so that only one of us takes over
  function elect(ms) { const l = [...R.ids].filter(id => id !== R.host).sort(); R.host = null; electAt = now() + ms + l.indexOf(R.self) * 700; }

  function onRoom(e) {
    if (!e || typeof e.self !== 'string' || !Array.isArray(e.players)) return;
    const ids = new Set(e.players.map(p => p && p.id).filter(x => typeof x === 'string').slice(0, 32)); ids.add(e.self);
    const back = !R.on, was = R.self, old = R.ids; R.on = true; R.self = e.self; R.ids = ids; if (!tick) tick = setInterval(step, 250); if (N.mode === 'solo') return;
    if (N.myId !== e.self) N.rename(e.self);
    for (const id of old) if (!ids.has(id) && id !== was) { peers.delete(id); G.home.left(id); } // a house leaves with its owner
    for (const [id, i] of [...N.info]) if (!i.bot && !ids.has(id)) N.drop(id);
    if (was && was !== e.self) N.was = was;
    const added = [...ids].some(id => !old.has(id) && id !== R.self); if (added || back) { tell(hello()); if (N.mode === 'host') tell({ t: 'host', k: R.term }); }
    if (ids.size === 1) { if (N.mode !== 'host') lead(); }
    else if (N.mode !== 'host' && (back || !R.host || !ids.has(R.host))) { const after = N.mode === 'client'; N.mode = 'seek'; elect(after ? 0 : 900); tell({ t: 'who' }); }
    G.ui.room();
  }
  function onOffline() {
    if (!R.on) return; const others = R.ids.size > 1 && N.mode !== 'solo'; R.on = false; out.length = parts.length = 0; electAt = 0; R.ids = new Set(); R.host = null; peers.clear(); if (N.mode === 'solo') return;
    N.mode = 'seek'; N.adopt(); for (const [id, i] of [...N.info]) if (!i.bot) N.drop(id, true);
    if (others) { N.lost = true; G.home.offline(); G.ui.feed('Connection lost. You play on alone until it is back.'); } G.ui.room();
  }
  let quarter = 0;
  function step() {
    const t = now(); if (++quarter % 4 === 0) for (const p of peers.values()) p.cnt = Math.max(0, p.cnt - 60);
    if (!R.on || N.mode === 'solo') return;
    if (N.mode === 'host') {
      if (document.hidden && t - hiddenAt > 4000) { // a hidden page stands still: hand the city to somebody who is watching
        const next = [...R.ids].filter(id => peers.has(id) && t - peers.get(id).st < 2000).sort()[0]; if (next) { tell({ t: 'pass', to: next, k: R.term }); N.mode = 'seek'; R.host = N.hostId = next; askAt = t + 1500; } return;
      }
      if (t > claimAt) { claimAt = t + 3000; tell({ t: 'host', k: R.term }); } return;
    }
    if (document.hidden) return;
    if (electAt) { if (t > electAt) lead(); return; }
    if (R.host && !alive(R.host)) { N.mode = 'seek'; elect(300); return; } // it fell silent
    if (N.mode === 'seek') ask();
  }
  document.addEventListener('visibilitychange', () => { hiddenAt = now(); for (const p of peers.values()) p.rx = now(); });

  if (iu) { iu.on('room', onRoom); iu.on('message', onMessage); iu.on('offline', onOffline); }
  L.join = function () { if (R.joined || !iu) return false; R.joined = true; iu.join(); return true; }; // one connection, however often it is asked for
  L.play = function () {
    N.mode = 'seek'; G.ui.room(); const t0 = now(); L.join();
    if (R.on) { const i = { self: R.self, players: [...R.ids].map(id => ({ id })) }; R.ids = new Set(); onRoom(i); }
    // others here: give their city a moment to arrive. Nobody, or no connection: play at once, they can come later.
    const iv = setInterval(() => {
      if (G.game.state === 'play') return clearInterval(iv);
      if (now() - t0 > (R.ids.size > 1 ? WAIT : 400)) { clearInterval(iv); G.game.enterCity(null, !iu); }
    }, 50);
  };
})(window.G);
