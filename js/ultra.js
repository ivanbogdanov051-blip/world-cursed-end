'use strict';
// Ultra items: rarer than Mythic and only sold in the old shop. There is one for every weapon and gadget.
// Each starts from the best Mythic version and hits twice as hard and twice as fast, with four or five attacks (moveset.js picks them).
(function (G) {
  const It = G.items, X = It.x, C3 = THREE.Color, TAU = Math.PI * 2;
  const m = { n: 'Ultra', k: 'uniq', col: '#35f5ff', t: 6, d: 'Twice as strong and twice as fast as a Mythic.' }; It.MODS.push(m); const mi = It.MODS.length - 1;
  X.FIN2.Ultra = [6, 2, 7];
  const PAL = { A: 0xffd873, B: 0x16121f, C: 0xd8fbff }, best = new Map();
  for (const it of It.ITEMS) if (it.rar === 5) best.set(it.b, it);
  // two glowing rings around the item and crystals that float beside it
  function dress(sh) {
    let z0 = 1e9, z1 = -1e9, w = 0.04, y0 = 0; for (const p of sh) { const e = p[0] === 'v' ? p[1] : (p[3] || 0) / 2; z0 = Math.min(z0, p[6] - e); z1 = Math.max(z1, p[6] + e); w = Math.max(w, Math.abs(p[4]) + p[1] / 2); y0 += p[5] / sh.length; }
    const L = z1 - z0, R = Math.min(0.2, Math.max(0.07, w * 1.15)), at = f => z0 + L * f, o = [];
    o.push(['r', R, R, 0.07, 0, y0, at(0.38), 'e', 0, 0, 0, ['spin', 0, y0, 2.2, 10]], ['r', R * 0.8, R * 0.8, 0.07, 0, y0, at(0.72), 'e', 0, 0, 0, ['spin', 0, y0, -2.2, -10]]);
    for (let i = 0; i < 4; i++) { const a = i / 4 * TAU; o.push(['g', 0.024, 0.024, 0.024, Math.cos(a) * R * 1.12, y0 + Math.sin(a) * R * 1.12, at(0.38), i % 2 ? 'e' : 'A', 0, 0, 0, ['spin', 0, y0, 2.2, 10]]); }
    return o;
  }
  for (const b of It.BASES.concat(It.arsenal.BASES, It.arsenal2.BASES)) {
    const s = best.get(b); if (!s) { console.error('no Mythic ' + b.n); continue; } const sh = s.sh || b.sh, f = s.rate * 2, rate = Math.min(30, f), gun = b.c === 'g';
    const it = Object.assign({}, s, { id: It.ITEMS.length, m, mi, name: 'Ultra ' + b.n, src: s, rar: 6, dmg: s.dmg * 2 * f / rate, rate, kb: s.kb * 1.25, ammo: s.ammo ? Math.ceil(s.ammo * 2) : 0, pal: PAL, sh: sh.concat(dress(sh)), col: new C3(m.col) });
    if (gun && it.ammo && it.ammo / rate < 1.5) it.ammo = Math.ceil(rate * 1.5); // twice as fast should not mean always reloading
    if (!it.extra.length) it.extra = ['shock', 'vamp'];
    It.ITEMS.push(it); X.BYR[6].push(it.id);
  }
  It.count = It.ITEMS.length;
})(window.G);
