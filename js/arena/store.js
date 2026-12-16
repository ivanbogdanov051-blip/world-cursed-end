'use strict';
// IU Arena: settings and progress live in one value of the player's own IU storage, 'progress.v1'.
// Everything read from there is checked for type and range before the game sees it; save.js and home.js check items and houses again.
window.G = window.G || {};
(function (G) {
  const iu = globalThis.IUArena || null, KEY = 'progress.v1', MAX = 400000; // the whole storage holds 512 KiB
  G.arena = { iu, rev: 0, saved: 0, locked: false };
  const ids = a => Array.isArray(a) ? [...new Set(a)].filter(i => Number.isInteger(i) && i >= 0 && i < 20000) : [];
  const num = (x, hi) => typeof x === 'number' && isFinite(x) ? Math.min(hi, Math.max(0, x)) : 0;
  const slots = (a, n) => (Array.isArray(a) ? a : []).slice(0, n).filter(q => Array.isArray(q) && Number.isInteger(q[0]) && q[0] >= 0 && q[0] < 20000).map(q => [q[0], Math.floor(num(q[1], 9999))]);
  const home = h => {
    if (!h || typeof h !== 'object' || !h.up || typeof h.up !== 'object') return null;
    const up = {}; for (const k of Object.keys(h.up).slice(0, 80)) if (/^[a-z]{1,2}$/.test(k)) up[k] = Math.floor(num(h.up[k], 9));
    return { up, box: [0, 1, 2].map(i => slots(Array.isArray(h.box) ? h.box[i] : [], 20)) };
  };
  const save = d => d && typeof d === 'object' && d.v === 1 && Array.isArray(d.inv) ? { v: 1, inv: slots(d.inv, 10), sel: Math.floor(num(d.sel, 9)), worn: slots(d.worn, 6), cash: Math.floor(num(d.cash, 1e9)), score: Math.floor(num(d.score, 1e9)), home: home(d.home) } : null;
  // the names the game uses for its settings, and where each one is kept
  const PART = {
    wce_q: { k: 'q', ok: v => v === '0' || v === '1' }, wce_fp: { k: 'fp', ok: v => v === '0' || v === '1' },
    wce_name: { k: 'name', ok: v => typeof v === 'string' && v.length <= 16 }, wce_color: { k: 'color', ok: v => /^#[0-9a-f]{6}$/.test(v) },
    wce_found: { k: 'found', json: ids }, wce_seen: { k: 'seen', json: ids }, wce_save: { k: 'save', json: save }
  };
  const clean = d => {
    const o = { v: 1 }; for (const n in PART) { const p = PART[n], v = d[p.k]; if (v == null) continue; if (p.json) { const c = p.json(v); if (c) o[p.k] = c; } else if (p.ok(v)) o[p.k] = v; } return o;
  };
  let doc = { v: 1 }, last = '';
  try {
    const raw = iu && iu.storage.getItem(KEY), d = raw ? JSON.parse(raw) : null;
    if (d && d.v === 1) { doc = clean(d); last = raw; } else if (d && d.v > 1) G.arena.locked = true; // written by a newer version: leave it alone
  } catch (e) { console.warn('The saved progress could not be read', e); }
  function write() {
    const s = JSON.stringify(doc); if (s === last || !iu || G.arena.locked) return; if (s.length > MAX) return console.warn('Progress is too large to save');
    try { iu.storage.setItem(KEY, s); last = s; G.arena.rev++; } catch (e) { console.warn('Saving did not work', e); }
  }
  if (iu) iu.on('saved', m => { G.arena.saved = m && m.rev || 0; });
  G.store = {
    get(n) { const p = PART[n], v = p && doc[p.k]; return v == null ? null : p.json ? JSON.stringify(v) : v; },
    set(n, v) { const p = PART[n]; if (!p) return; try { const x = p.json ? p.json(JSON.parse(v)) : p.ok(v) ? v : null; if (x != null) { doc[p.k] = x; write(); } } catch (e) { } },
    del(n) { const p = PART[n]; if (p && p.k in doc) { delete doc[p.k]; write(); } }
  };
})(window.G);
