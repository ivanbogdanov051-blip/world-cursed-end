'use strict';
// How the city is found on the web page. Each city has a fixed address (the "door") on the PeerJS server. Whoever finds it free
// takes it and runs the city; everyone else connects to it. When that player leaves, hides the tab or drops out,
// the others race for the door and the same city carries on. Player ids never change while that happens.
(function (G) {
  const N = Object.assign(G.net, { me: null, door: null, conns: new Map(), hostConn: null, prefix: 'wcend-v3-city-', max: 16 }), L = N.link = {};
  const sleep = ms => new Promise(r => setTimeout(r, ms));
  const box = new Map(); // host: newest state of every player, sent on in one bundle
  let seeking = false, lastRx = 0, lastTx = 0, hiddenAt = 0, meErr = null, redoor = 0;
  L.can = () => N.mode === 'host' || N.mode === 'client';
  L.forget = id => { box.delete(id); return N.conns.delete(id); };
  L.dropped = id => { if (N.mode === 'host') for (const c of N.conns.values()) safeSend(c, { t: 'leave', id, f: N.myId }); };
  L.joined = (id, inf) => { if (N.mode === 'host') for (const [o, c] of N.conns) if (o !== id) safeSend(c, { t: 'join', id, ...inf, f: N.myId }); };

  // ---------- finding the city ----------
  L.play = function () { N.mode = 'seek'; seek(); };
  async function seek() {
    if (seeking) return; seeking = true; N.mode = 'seek'; N.city = 1; G.ui.room();
    const t0 = Date.now(); let t1 = t0;
    while (N.mode === 'seek') {
      if (document.hidden) { await sleep(500); t1 = Date.now(); continue; } // a hidden tab cannot run a city
      let r = typeof Peer === 'undefined' ? 'offline' : await claim(N.city);
      if (r === 'mine') { hosting(); break; }
      if (r === 'taken') {
        r = await call(N.city);
        if (r.w) { N.mode = 'client'; lastRx = Date.now(); N.syncInfo(r.w); G.game.enterCity(r.w); break; }
        if (r === 'full' || Date.now() - t1 > 80000) { N.city++; t1 = Date.now(); continue; } // full, or no way through to that player
      }
      if (r === 'offline' || Date.now() - t0 > 8000) G.game.enterCity(null, r === 'offline'); // play now, keep looking in the background
      await sleep(r === 'offline' ? 10000 : 300 + Math.random() * 900);
    }
    seeking = false; G.ui.room();
  }
  function claim(n) {
    return new Promise(res => {
      let done = false; const d = new Peer(N.prefix + n, { debug: 0 });
      const end = r => { if (done) return; done = true; clearTimeout(to); if (r === 'mine') N.door = d; else d.destroy(); res(r); };
      const to = setTimeout(() => end('offline'), 9000);
      d.on('open', () => end('mine'));
      d.on('error', e => { if (!done) end(e.type === 'unavailable-id' ? 'taken' : 'offline'); else if (N.door === d && e.type === 'unavailable-id') stepDown(); }); // someone else has the door now: join them
      d.on('connection', conn => knock(d, conn));
    });
  }
  // my own connection to the PeerJS server, kept for the whole session
  function me() {
    return new Promise(res => {
      let p = N.me; if (p && p.open) return res(p);
      if (p && !p.destroyed && p.disconnected) p.reconnect();
      else if (!p || p.destroyed) {
        p = N.me = new Peer(N.myId, { debug: 0 });
        p.on('error', e => { if (e.type === 'unavailable-id') { N.rename(N.newId()); p.destroy(); } if (meErr) meErr(e.type); });
      }
      const t = Date.now(), iv = setInterval(() => { if (p.open || p.destroyed || Date.now() - t > 8000) { clearInterval(iv); res(p.open ? p : null); } }, 50);
    });
  }
  async function call(n) {
    const p = await me(); if (!p) return 'offline';
    return new Promise(res => {
      let done = false; const conn = p.connect(N.prefix + n, { reliable: true });
      const end = r => { if (done) return; done = true; clearTimeout(to); meErr = null; if (r.w) N.hostConn = conn; else if (conn) conn.close(); res(r); };
      const to = setTimeout(() => end('slow'), 10000);
      meErr = t => end(t === 'peer-unavailable' ? 'gone' : 'offline');
      if (!conn) return end('offline');
      conn.on('data', d => {
        if (!done) { if (d && d.t === 'welcome') end({ w: d }); else if (d && d.t === 'full') end('full'); return; }
        if (N.hostConn === conn) { lastRx = Date.now(); onData(d, ''); }
      });
      const gone = () => { if (!done) end('gone'); else if (N.hostConn === conn) lost(); };
      conn.on('close', gone); conn.on('error', gone);
    });
  }
  // the player running the city is gone: find the new one, or take over
  function lost() {
    const c = N.hostConn, h = N.hostId; N.hostConn = null; if (c) c.close();
    if (N.mode !== 'client') return;
    N.mode = 'seek'; if (h) N.drop(h);
    setTimeout(() => { if (N.mode === 'seek') seek(); }, 150 + Math.random() * 350);
  }

  // ---------- running the city ----------
  function hosting() {
    box.clear(); N.takeOver();
    setTimeout(() => { if (N.mode === 'host') for (const id of [...N.info.keys()]) if (!N.conns.has(id)) N.drop(id); }, 15000); // never came back after the move
  }
  function knock(d, conn) {
    const id = conn.peer;
    conn.on('open', () => {
      if (N.mode !== 'host' || N.door !== d) return conn.close();
      const old = N.conns.get(id);
      if (!old && N.conns.size + 1 >= N.max) { safeSend(conn, { t: 'full' }); setTimeout(() => conn.close(), 1500); return; }
      N.conns.set(id, conn); if (old) old.close(); conn.rx = Date.now(); conn.cnt = 0;
      safeSend(conn, N.welcome());
    });
    conn.on('data', m => { if (N.conns.get(id) !== conn) return; conn.rx = Date.now(); conn.cnt++; onData(m, id); });
    const gone = () => { if (N.conns.get(id) === conn) N.drop(id); };
    conn.on('close', gone); conn.on('error', gone);
  }
  // hand the city to the others
  function stepDown() {
    if (N.mode !== 'host') return;
    N.mode = 'seek'; const cs = [...N.conns.values()]; N.conns.clear();
    for (const c of cs) c.close();
    if (N.door) { const d = N.door; N.door = null; d.destroy(); }
    seek();
  }
  setInterval(() => {
    const t = Date.now();
    if (N.mode === 'client') {
      if (t - lastTx > 2000) N.send({ t: 'ping' });
      if (!document.hidden && t - lastRx > 8000) lost();
    } else if (N.mode === 'host') {
      for (const [id, c] of N.conns) { if (t - c.rx > 20000 || c.cnt > 900) { N.drop(id); c.close(); } c.cnt = 0; }
      if (!N.door || N.door.destroyed || (document.hidden && t - hiddenAt > 4000)) return stepDown();
      if (N.door.disconnected && t - redoor > 5000) { redoor = t; try { N.door.reconnect(); } catch (e) { } }
    }
  }, 1000);
  document.addEventListener('visibilitychange', () => { const t = hiddenAt = lastRx = Date.now(); for (const c of N.conns.values()) c.rx = t; });
  addEventListener('pagehide', () => { if (N.door) N.door.destroy(); if (N.me) N.me.destroy(); });

  function safeSend(conn, msg) { try { if (conn && conn.open) conn.send(msg); } catch (e) { } }
  L.send = function (msg) {
    if (N.mode === 'host') {
      if (msg.to) { safeSend(N.conns.get(msg.to), msg); return; }
      for (const c of N.conns.values()) safeSend(c, msg);
    } else { lastTx = Date.now(); safeSend(N.hostConn, msg); }
  };
  function onData(m, from) {
    if (!m || typeof m !== 'object' || typeof m.t !== 'string' || m.t === 'ping') return;
    if (N.mode === 'host') {
      if (N.FROM_HOST.has(m.t)) return;
      m.f = from;
      if (m.t === 'st') { m = N.cleanState(m); if (!m) return; box.set(from, m); }
      else if (m.t !== 'hi') {
        if (m.t === 'chat') m.m = String(m.m).slice(0, 160);
        if (m.to && m.to !== N.myId && !G.bots.get(m.to)) { safeSend(N.conns.get(m.to), m); if (m.t === 'hit') G.bots.saw(G.chars.byId.get(from), G.chars.byId.get(m.to)); return; }
        if (!m.to) for (const [id, c] of N.conns) if (id !== from) safeSend(c, m);
      }
    }
    try { N.handle(m); } catch (e) { console.warn('Ignored a bad message', m.t, e); }
  }

  // ---------- state sync ----------
  L.every = () => N.info.size < 7 ? 1 / 15 : 1 / 11; // a full city sends a little less often
  L.state = function () {
    if (N.mode === 'host' && !N.conns.size) return;
    const m = N.pack(G.player); if (N.mode === 'client') { N.send(m); return; }
    const all = [m, ...box.values(), ...N.packBots()]; box.clear();
    for (const [id, c] of N.conns) safeSend(c, { t: 'sts', f: N.myId, a: all.filter(s => s.f !== id) });
  };
})(window.G);
