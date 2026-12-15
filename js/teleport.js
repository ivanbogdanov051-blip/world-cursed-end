'use strict';
// Teleport requests: ask somebody from the player list, and when they say yes you appear next to them.
(function (G) {
  const V = THREE.Vector3, $ = id => document.getElementById(id);
  const WAIT = 20, AGAIN = 15; // seconds to answer, and before the same person can ask again after a no
  const T = G.tp = { out: null, asks: [] };
  const no = new Map(), bots = []; // who was turned down until when, and bots making up their mind
  const now = () => Date.now() / 1000, feed = t => G.ui.feed(t);
  const people = () => G.chars.list.filter(c => (c.kind === 'remote' || c.kind === 'bot') && !c.removed);
  const isBot = c => c.kind === 'bot' || !!c.bot;

  // ---------- asking ----------
  T.ask = function (id) {
    const p = G.player, c = G.chars.byId.get(id); if (!p || !c || c.removed || T.out) return;
    if (p.dead) return feed('Wait until you are back on your feet');
    T.out = { id, name: c.name, t: now() + WAIT + 3 };
    feed('You asked ' + c.name + ' for a teleport');
    if (c.kind === 'bot') T.asked(c, p); else G.net.send({ t: 'tq', to: id });
  };
  // the answer to my question
  T.answer = function (id, ok, at) {
    const o = T.out; if (!o || o.id !== id) return; T.out = null; const p = G.player, c = G.chars.byId.get(id);
    if (!ok) feed(o.name + ' said no to your teleport');
    else if (!p || p.dead) feed('You cannot teleport while you are wrecked');
    else if (!c || c.removed) feed(o.name + ' is gone');
    else { go(p, c, at); feed('You teleported to ' + o.name); G.ui.closePanels(); }
    paint();
  };

  // ---------- being asked ----------
  // me: who the question is for, the player here or a bot this computer runs
  T.asked = function (me, src) {
    if (!me || !src || src.removed) return;
    if (me !== G.player) { if (!bots.some(q => q.c === me && q.o === src)) bots.push({ c: me, o: src, t: now() + 1 + Math.random() * 1.5 }); return; }
    if ((no.get(src.id) || 0) > now() || T.asks.length > 4) return reply(me, src.id, false);
    if (T.asks.some(q => q.id === src.id)) return;
    T.asks.push({ id: src.id, name: src.name, t: now() + WAIT }); G.sfx('chat', null, 0.9); show();
  };
  function reply(me, id, ok) {
    if (G.player && id === G.player.id) return T.answer(me.id, ok); // a bot here answers me
    const c = me.pos; G.net.send({ t: 'ta', f: me.id, to: id, ok: ok ? 1 : 0, p: [c.x, c.y, c.z].map(x => Math.round(x * 100) / 100) });
  }
  // yes or no to the oldest question. Returns whether there was one.
  T.say = function (yes) {
    const q = T.asks.shift(), p = G.player; if (!q) return false;
    if (yes && p && p.dead) { yes = false; feed('You are wrecked, so ' + q.name + ' cannot come now'); }
    else { if (!yes) no.set(q.id, now() + AGAIN); feed(yes ? q.name + ' is coming to you' : 'You said no to ' + q.name); }
    if (p) reply(p, q.id, yes); show(); return true;
  };
  T.waiting = () => T.asks.length > 0;
  function decide(c, o) {
    if (c.removed || o.removed) return;
    const b = c.bot, mate = b.leader === o.id || (b.leader && b.leader === o.team2), r = b.rel.get(o.id) || 0;
    const ok = !c.dead && b.foe !== o && (mate || r > 1 || (r > -1 && Math.random() < 0.75));
    G.bots.say(c, ok ? G.pick(['Sure, come over.', 'Yes, come here!', 'Okay, hop over.']) : c.dead ? 'Bad moment.' : G.pick(['No thanks.', 'Not now.', 'Nope, stay there.']));
    reply(c, o.id, ok);
  }

  // ---------- travelling ----------
  const o1 = new V(), d1 = new V(), dn = new V(0, -1, 0), rc = {};
  // a free place to stand beside somebody: on their floor and on their side of every wall
  function spot(c, at) {
    const b = at || c.pos, wide = c.car || c.carNet, a0 = c.yaw || 0;
    for (const r of wide ? [3, 4, 5] : [1.8, 1.3, 2.6]) for (let i = 0; i < 8; i++) {
      const a = a0 + i * Math.PI / 4; d1.set(Math.sin(a), 0, Math.cos(a)); let free = true;
      for (const h of [0.3, 1.2]) { o1.set(b.x, b.y + h, b.z); if (G.world.raycast(o1, d1, r + 0.4, rc)) free = false; }
      if (!free) continue;
      o1.set(b.x + d1.x * r, b.y + 1, b.z + d1.z * r); if (!G.world.raycast(o1, dn, 2, rc)) continue; // no floor there
      const y = rc.point.y; o1.y = y + 0.9; if (G.world.sphereCollide(o1.clone(), 0.4, null)) continue;
      return new V(o1.x, y + 0.02, o1.z);
    }
    return new V(b.x, Math.max(0, b.y) + 0.05, b.z);
  }
  function go(p, c, at) {
    const known = c.kind === 'bot' || c.net, to = spot(c, known ? null : at && new V(...at)), far = Math.hypot(c.pos.x - to.x, c.pos.z - to.z) > 0.3;
    T.jump(p, to, far ? Math.atan2(c.pos.x - to.x, c.pos.z - to.z) : null); // look at them
  }
  T.jump = function (p, to, yaw) {
    const puff = () => { G.fx.sparkle(p.pos.clone().setY(p.pos.y + 1), 1, 0xc77dff, 24); G.sfx('zap', p.pos, 0.7, 1.5); };
    puff(); if (p.car) G.phys.exitCar(p); if (p.hold) G.chars.release(p, 0);
    p.heldBy = null; p.rag = false; p.blend = 0; p.act = null; p.emote = -1;
    G.items.moveChar(p, to); p.vel.set(0, 0, 0); p.onGround = true; p.air = 0; p._pv = null; G.chars.setPoseNow(p);
    if (yaw != null) p.yaw = G.game.camYaw = yaw;
    puff();
  };

  // ---------- on screen ----------
  let html = '';
  T.menu = function () { if (!G.player) return; G.ui.toggle('pplay'); html = ''; paint(); };
  function paint() {
    if ($('pplay').hidden || !G.player) return; const p = G.player, L = people().map(c => ({ c, d: Math.round(c.pos.distanceTo(p.pos) / 5) * 5 })).sort((a, b) => isBot(a.c) - isBot(b.c) || a.c.name.localeCompare(b.c.name));
    const s = '<p class="en">If they say yes, you appear next to them. If they say no, nothing happens.</p><div class="eg">' + L.map(({ c, d }) => `<div class="er"><p><b style="color:#${c.col[1].getHexString()}">${G.esc(c.name)}</b>${isBot(c) ? ' <b class="bot">BOT</b>' : ''}<small>${c.dead ? 'Wrecked right now' : d < 5 ? 'Right next to you' : 'About ' + d + ' m away'}</small></p><button data-tp="${G.esc(c.id)}"${T.out ? ' disabled' : ''}>${T.out && T.out.id === c.id ? 'Waiting…' : 'Ask to teleport'}</button></div>`).join('') + '</div>' + (L.length ? '' : '<p class="en">Nobody else is here yet.</p>');
    if (s !== html) { html = s; $('playb').innerHTML = s; }
  }
  function show() {
    const q = T.asks[0], el = $('tpask'); el.hidden = !q; if (!q) return;
    $('tpname').textContent = q.name; $('tpyes').textContent = G.isMobile ? 'Yes' : 'Yes (J)'; $('tpno').textContent = G.isMobile ? 'No' : 'No (K)';
  }
  let upT = 0;
  T.update = function (dt) {
    upT -= dt; if (upT > 0) return; upT = 0.25; const t = now();
    for (let i = bots.length - 1; i >= 0; i--) if (bots[i].t <= t) { const q = bots.splice(i, 1)[0]; decide(q.c, q.o); }
    if (T.out) { const c = G.chars.byId.get(T.out.id); if (t > T.out.t || !c || c.removed) { feed(T.out.name + (c && !c.removed ? ' did not answer' : ' is gone')); T.out = null; } }
    if (T.asks.length) {
      T.asks = T.asks.filter(q => { const c = G.chars.byId.get(q.id); return q.t > t && c && !c.removed; }); show();
      if (T.asks.length) $('tpbar').style.transform = 'scaleX(' + ((T.asks[0].t - t) / WAIT).toFixed(3) + ')';
    }
    paint();
  };
  addEventListener('load', () => {
    $('pplay').addEventListener('click', e => { const b = e.target.closest('[data-tp]'); if (b && !b.disabled) { T.ask(b.dataset.tp); paint(); } });
    $('tpyes').onclick = () => T.say(true); $('tpno').onclick = () => T.say(false);
  });
})(window.G);
