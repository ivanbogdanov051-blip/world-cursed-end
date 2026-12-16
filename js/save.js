'use strict';
// Saves your own progress on this device: items, what you wear, money, score and the house with its chests.
// The house is not tied to one building: in the next city you put it into any empty building and everything you bought is there again.
(function (G) {
  const KEY = 'wce_save', It = G.items, $ = id => document.getElementById(id), S = G.save = {};
  const START = ['Pistol', 'Rocket Launcher', 'Remote C4', 'Sledgehammer', 'Medkit'];
  let last = '', t = 0;
  const slot = q => { if (!Array.isArray(q) || !It.ITEMS[q[0]]) return null; const s = It.slot(q[0]), a = It.ITEMS[q[0]].ammo; if (a) s.ammo = G.clamp(q[1] | 0, 0, a); return s; }, pack = s => [s.id, Math.max(0, s.ammo | 0)];
  S.read = function () { try { const d = JSON.parse(G.store.get(KEY)); return d && d.v === 1 && Array.isArray(d.inv) ? d : null; } catch (e) { return null; } };
  const put = d => { if (d) G.store.set(KEY, JSON.stringify(d)); else G.store.del(KEY); };
  const kit = p => { p.inv.length = 0; p.sel = 0; for (const n of START) { const id = It.byName(n); It.give(p, id); G.game.discover(id); } };
  S.write = function () {
    const p = G.player; if (!p || G.game.state !== 'play') return;
    const d = { v: 1, inv: p.inv.map(pack), sel: p.sel, worn: G.gear.list(p).map(pack), cash: Math.floor(G.home.cash), score: Math.floor(G.game.score), home: G.home.keepsake() }, s = JSON.stringify(d); if (s !== last) { last = s; put(d); }
  };
  // a new player character: everything from last time, or the starter set
  S.restore = function (p) {
    const d = S.read(); if (!d) { kit(p); return; }
    for (const q of d.inv.slice(0, It.SLOTS)) { const s = slot(q); if (s) p.inv.push(s); } p.sel = G.clamp(d.sel | 0, 0, Math.max(0, p.inv.length - 1)); if (!p.inv.length) kit(p);
    p.worn = {}; for (const q of Array.isArray(d.worn) ? d.worn : []) { const s = slot(q), k = s && G.gear.slotOf(s.id); if (k) p.worn[k] = s; }
    G.home.cash = G.clamp(+d.cash || 0, 0, 1e9); G.game.score = G.clamp(+d.score || 0, 0, 1e9); G.home.saved = d.home && d.home.up ? d.home : null;
    G.ui.feed('Welcome back. Your progress was loaded.');
    if (G.home.saved) G.ui.chat('Tip', 'Your house was saved. Walk into any empty building and ' + (G.isMobile ? 'tap HOUSE' : 'press M') + ' to put it there with all upgrades and chests.', '#ffd166');
  };
  S.touch = () => { t = 1e9; }; // something changed hands: save with the next picture, so that leaving now neither doubles nor loses it
  S.update = function (dt) { t += dt; if (t > 3) { t = 0; S.write(); } };
  addEventListener('pagehide', S.write); document.addEventListener('visibilitychange', () => { if (document.hidden) S.write(); });

  // ---------- starting over ----------
  // only the items: money, score and the house stay
  S.starter = function () {
    const p = G.player; if (p) { p.worn = {}; kit(p); S.write(); G.ui.feed('You have the starter set again'); G.sfx('pick', null, 0.7); }
    else { const d = S.read(); if (d) { d.inv = []; d.worn = []; put(d); } }
  };
  S.wipe = function () {
    G.game.found.clear(); G.chaos.seen.clear(); G.game.score = 0; G.home.cash = 0; G.home.forget(); const p = G.player;
    if (p) { p.worn = {}; kit(p); S.write(); G.ui.feed('Everything was reset. A fresh start.'); } else put(null);
    G.game.saveSeen(true);
  };
  // the part in the start menu
  let sure = '', sureT = null; const LABEL = { starter: 'Starter set instead of my items', wipe: 'Reset all progress' }, SURE = { starter: 'Tap again to delete your items', wipe: 'Tap again to delete everything' };
  S.menu = function () {
    const d = S.read(); $('saved').hidden = !d && !G.game.found.size; const n = d ? d.inv.length + (d.worn || []).length : 0, h = d && d.home;
    $('savedt').textContent = d ? (G.arena ? 'Your saved progress: ' : 'Saved on this device: ') + (n ? n + (n === 1 ? ' item' : ' items') : 'the starter set') + ', $' + Math.floor(+d.cash || 0).toLocaleString('en-US') + (h ? ' and your house' : '') + '.' : (G.arena ? 'Your saved progress' : 'Saved on this device') + ': your item index.';
    $('bstarter').hidden = !n; for (const k of ['starter', 'wipe']) $('b' + k).textContent = sure === k ? SURE[k] : LABEL[k];
  };
  addEventListener('load', () => { for (const k of ['starter', 'wipe']) $('b' + k).onclick = () => { clearTimeout(sureT); if (sure === k) { sure = ''; S[k](); } else { sure = k; sureT = setTimeout(() => { sure = ''; S.menu(); }, 5000); } S.menu(); }; S.menu(); });
})(window.G);
