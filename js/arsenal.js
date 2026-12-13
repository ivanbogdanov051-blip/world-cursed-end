'use strict';
// 1,000 more items: 50 new bases times 20 themes. Every one gets its own shape, size, colours, stats and effects.
// They are added after the first 1,300, because item numbers are saved on the player's computer and sent between players.
(function (G) {
  const V = THREE.Vector3, It = G.items, X = It.x, { hitChar, hitWorld, has, PDEF } = X;
  const _v = new V(), _w = new V(), C3 = THREE.Color, TAU = Math.PI * 2;

  // ---------- shapes: [type, sx, sy, sz, x, y, z, colour, rotX, rotY, rotZ] ----------
  // types: b box, c tube along z, v upright tube, s ball, k cone (tip +z), d pyramid (tip +z), r ring (hole along z), g gem
  // colours: A main, B second, C trim, a effect colour, e glowing effect colour, or one of the fixed ones in items.js
  const b = (sx, sy, sz, x, y, z, c, rx, ry, rz) => ['b', sx, sy, sz, x, y, z, c, rx, ry, rz];
  const c = (r, l, x, y, z, c, rx, ry, rz) => ['c', r, r, l, x, y, z, c, rx, ry, rz];
  const v = (r, l, x, y, z, c, rx, ry, rz) => ['v', r, l, r, x, y, z, c, rx, ry, rz];
  const s = (sx, sy, sz, x, y, z, c, rx, ry, rz) => ['s', sx, sy, sz, x, y, z, c, rx, ry, rz];
  const k = (r, l, x, y, z, c, rx, ry, rz) => ['k', r, r, l, x, y, z, c, rx, ry, rz];
  const d = (sx, sy, sz, x, y, z, c, rx, ry, rz) => ['d', sx, sy, sz, x, y, z, c, rx, ry, rz];
  const r = (rd, t, x, y, z, c, rx, ry, rz) => ['r', rd, rd, t, x, y, z, c, rx, ry, rz];
  const g = (sz, x, y, z, c, rx, ry, rz) => ['g', sz, sz, sz, x, y, z, c, rx, ry, rz];
  const join = (a, ...more) => { a = a.slice(); for (const q of more) typeof q[0] === 'string' ? a.push(q) : a.push(...q); return a; }; // parts and lists of parts into one list
  const grip = z => b(0.055, 0.16, 0.07, 0, -0.07, z || 0.02, 'B', 0.25);
  const body = (L, h, br) => [b(0.07, h, L * 0.55, 0, 0.05, L * 0.27, 'A'), c(br, L * 0.5, 0, 0.07, L * 0.72, 'B'), b(0.076, 0.025, L * 0.36, 0, 0.05 + h / 2, L * 0.25, 'C'), grip()];
  const stock = L => b(0.06, 0.12, L || 0.25, 0, 0.02, -0.15, 'B', -0.1);
  const bow = (w, z) => [c(0.018, w, w * 0.45, 0.06, z - 0.06, 'A', 0, 1.15), c(0.018, w, -w * 0.45, 0.06, z - 0.06, 'A', 0, -1.15), b(w * 1.8, 0.006, 0.006, 0, 0.06, z - 0.2, 'wh')];
  const hilt = (w, l) => [c(0.024, l || 0.24, 0, 0, 0.04, 'B'), b(w || 0.16, 0.035, 0.045, 0, 0, 0.18, 'C'), s(0.034, 0.034, 0.034, 0, 0, -0.1, 'C')];
  const pole = (l, z) => c(0.022, l, 0, 0, z, 'B');
  const arrow = [c(0.014, 0.62, 0, 0, 0, 'w'), d(0.07, 0.02, 0.12, 0, 0, 0.36, 'm'), b(0.1, 0.006, 0.12, 0, 0, -0.27, 'C'), b(0.006, 0.1, 0.12, 0, 0, -0.27, 'C')];

  // R: a fixed random generator per item, so shapes differ inside a base as well
  const BASES = [
    // guns
    { n: 'Hand Cannon', c: 'g', d: 'A pistol that should have been a cannon.', dmg: 62, rate: 1.5, spr: 0.01, kb: 13, ammo: 5, snd: 'heavy', len: 0.5, sh: R => [b(0.1, 0.14, 0.26, 0, 0.05, 0.12, 'A'), c(0.062, 0.3, 0, 0.07, 0.36, 'B'), r(0.066, 0.1, 0, 0.07, 0.5, 'C'), c(0.045, 0.012, 0, 0.07, 0.512, 'x'), grip(0)] },
    { n: 'Burst Rifle', c: 'g', d: 'Three shots with every pull.', dmg: 19, rate: 2.8, burst: 3, spr: 0.012, kb: 2.5, ammo: 18, len: 0.8, sh: R => join(body(0.8, 0.12, 0.022), stock(), b(0.05, 0.2, 0.08, 0, -0.1, 0.27, 'C', -0.2), b(0.03, 0.05, 0.3, 0, 0.16, 0.22, 'B')) },
    { n: 'Repeater Bow', c: 'g', d: 'A crossbow that never learned to stop.', proj: 'arrow', dmg: 26, rate: 5, auto: 1, ps: 65, spr: 0.015, ammo: 24, kb: 3, len: 0.6, snd: 'swing', sh: R => join(body(0.6, 0.08, 0.015), bow(0.3 + R() * 0.08, 0.55), b(0.06, 0.16, 0.16, 0, 0.16, 0.28, 'C')) },
    { n: 'Longbow', c: 'g', d: 'Long range, heavy arrows, no noise.', proj: 'arrow', dmg: 88, rate: 1.2, ps: 95, ammo: 12, kb: 8, len: 0.4, snd: 'swing', zoom: 1, sh: R => { const w = 0.4 + R() * 0.1; return [v(0.024, 0.2, 0, 0, 0.05, 'B'), v(0.017, w, 0, 0.1 + w * 0.46, 0, 'A', -0.32), v(0.017, w, 0, -0.1 - w * 0.46, 0, 'A', 0.32), b(0.005, w * 1.9 + 0.2, 0.005, 0, 0, -0.08, 'wh'), g(0.03, 0, 0.12 + w * 0.95, -0.06, 'C'), g(0.03, 0, -0.12 - w * 0.95, -0.06, 'C')].concat(arrow.map(p => { p = p.slice(); p[6] += 0.18; return p; })); } },
    { n: 'Blunderbuss', c: 'g', d: 'Fourteen pellets and a cloud of smoke.', dmg: 10, rate: 0.9, spr: 0.16, pel: 14, rng: 32, kb: 5, ammo: 4, snd: 'heavy', len: 0.75, sh: R => [b(0.07, 0.1, 0.35, 0, 0.04, 0.12, 'A'), c(0.04, 0.4, 0, 0.07, 0.42, 'C'), ['k', 0.13, 0.13, 0.3, 0, 0.07, 0.66, 'C', Math.PI], c(0.1, 0.01, 0, 0.07, 0.812, 'x'), stock(0.3), grip(), b(0.02, 0.07, 0.03, 0, 0.12, 0.0, 'B', -0.5)] },
    { n: 'Disc Launcher', c: 'g', d: 'Razor discs that bounce off walls and cut through people.', proj: 'disc', dmg: 34, rate: 2, ps: 42, ammo: 10, kb: 5, len: 0.6, snd: 'swing', sh: R => [b(0.09, 0.1, 0.4, 0, 0.02, 0.18, 'A'), v(0.15, 0.03, 0, 0.1, 0.34, 'C'), v(0.11, 0.04, 0, 0.1, 0.34, 'e'), b(0.3, 0.03, 0.06, 0, 0.06, 0.5, 'B'), grip(), stock(0.16)] },
    { n: 'Ice Cannon', c: 'g', d: 'Frozen spikes that burst into frost.', proj: 'icicle', dmg: 46, rate: 1.4, ps: 48, ammo: 8, kb: 5, len: 0.8, snd: 'laser', t: 1, sh: R => join(body(0.75, 0.15, 0.06), d(0.05, 0.05, 0.22, 0, 0.18, 0.4, 'e', -0.7), d(0.04, 0.04, 0.18, 0.07, 0.14, 0.3, 'e', -0.6, 0.6), d(0.04, 0.04, 0.18, -0.07, 0.14, 0.3, 'e', -0.6, -0.6), k(0.06, 0.1, 0, 0.07, 0.95, 'e')) },
    { n: 'Bubble Blaster', c: 'g', d: 'Bubbles that carry people off into the sky.', proj: 'bubble', dmg: 9, rate: 6, auto: 1, ps: 13, spr: 0.07, ammo: 40, len: 0.5, snd: 'pop', sh: R => [b(0.08, 0.12, 0.28, 0, 0.05, 0.12, 'A'), r(0.09, 0.2, 0, 0.07, 0.36, 'C'), c(0.02, 0.1, 0, 0.07, 0.3, 'B'), s(0.075, 0.1, 0.075, 0, 0.19, 0.08, 'e'), grip()] },
    { n: 'Cannonball Gun', c: 'g', d: 'Real iron balls. Walls are optional.', proj: 'ball', dmg: 78, rate: 0.8, ps: 34, ammo: 5, r: 3, kb: 24, snd: 'heavy', len: 0.95, t: 1, sh: R => [c(0.11, 0.85, 0, 0.1, 0.35, 'A'), r(0.12, 0.25, 0, 0.1, 0.75, 'C'), r(0.115, 0.25, 0, 0.1, 0.35, 'C'), r(0.115, 0.25, 0, 0.1, 0.02, 'C'), s(0.1, 0.1, 0.07, 0, 0.1, -0.08, 'A'), c(0.085, 0.012, 0, 0.1, 0.778, 'x'), grip(0.05), b(0.05, 0.12, 0.06, 0, -0.04, 0.35, 'B')] },
    { n: 'Firework Launcher', c: 'g', d: 'Celebrate. Directly at someone.', proj: 'firework', dmg: 55, rate: 1.8, ps: 32, ammo: 8, r: 4, kb: 7, snd: 'whoosh', len: 0.8, sh: R => { const o = [b(0.16, 0.16, 0.1, 0, 0.08, 0.1, 'A'), grip(), b(0.05, 0.05, 0.3, 0, 0.0, 0.2, 'B')]; for (let i = 0; i < 4; i++) { const x = i % 2 ? 0.045 : -0.045, y = i < 2 ? 0.045 : 0.125; o.push(c(0.04, 0.5, x, y, 0.4, i % 3 ? 'C' : 'A'), k(0.042, 0.09, x, y, 0.69, 'e')); } return o; } },
    { n: 'Bee Gun', c: 'g', d: 'A hive with a trigger. They find people themselves.', proj: 'bee', dmg: 12, rate: 5, auto: 1, ps: 15, spr: 0.2, ammo: 40, len: 0.55, snd: 'saw', sh: R => [s(0.13, 0.13, 0.17, 0, 0.1, 0.16, 'y'), r(0.12, 0.35, 0, 0.1, 0.1, 'k'), r(0.12, 0.35, 0, 0.1, 0.22, 'k'), c(0.05, 0.2, 0, 0.1, 0.4, 'A'), r(0.055, 0.2, 0, 0.1, 0.5, 'C'), grip(), b(0.05, 0.05, 0.2, 0, -0.02, 0.1, 'B')] },
    { n: 'Snowball Gun', c: 'g', d: 'Slows people down, one snowball at a time.', proj: 'snowball', dmg: 14, rate: 6, auto: 1, ps: 38, spr: 0.03, ammo: 30, kb: 5, len: 0.6, snd: 'pop', sh: R => join(body(0.55, 0.13, 0.055), s(0.1, 0.1, 0.1, 0, 0.2, 0.14, 'wh'), s(0.07, 0.07, 0.07, 0.04, 0.27, 0.2, 'wh')) },
    { n: 'Star Thrower', c: 'g', d: 'Glowing stars that hop from wall to wall.', proj: 'star', dmg: 24, rate: 4, auto: 1, ps: 36, spr: 0.02, ammo: 24, len: 0.6, snd: 'zap', sh: R => { const o = [b(0.06, 0.1, 0.36, 0, 0.04, 0.16, 'A'), grip(), g(0.06, 0, 0.07, 0.5, 'e')], n = 5 + Math.floor(R() * 2); for (let i = 0; i < n; i++) { const a = i / n * TAU; o.push(d(0.05, 0.03, 0.14, Math.sin(a) * 0.1, 0.07 + Math.cos(a) * 0.1, 0.45, 'C', -Math.PI / 2 + a, 0, 0)); o[o.length - 1][8] = -Math.PI / 2; o[o.length - 1][10] = -a; } return o; } },
    { n: 'Sonic Gun', c: 'g', d: 'A wall of sound that flattens whatever is in front.', gf: 'sonic', dmg: 26, rate: 1.4, kb: 17, rng: 17, ammo: 10, len: 0.6, snd: 'alarm', sh: R => [b(0.08, 0.12, 0.3, 0, 0.05, 0.12, 'A'), ['k', 0.18, 0.18, 0.22, 0, 0.07, 0.4, 'C', Math.PI], r(0.17, 0.2, 0, 0.07, 0.5, 'B'), r(0.11, 0.2, 0, 0.07, 0.46, 'e'), s(0.05, 0.05, 0.05, 0, 0.07, 0.44, 'e'), grip()] },
    { n: 'Sun Beam', c: 'g', d: 'A steady ray as bright as noon.', dmg: 9, rate: 18, auto: 1, beam: 1, rng: 90, ammo: 120, snd: 'laser', len: 0.8, t: 1, sh: R => join(body(0.75, 0.12, 0.03), s(0.075, 0.075, 0.075, 0, 0.2, 0.28, 'e'), r(0.11, 0.12, 0, 0.2, 0.28, 'C', 0, 0.6), r(0.07, 0.15, 0, 0.07, 0.95, 'C'), s(0.035, 0.035, 0.035, 0, 0.07, 0.97, 'e')) },
    { n: 'Twin Blasters', c: 'g', d: 'Two barrels are better than one.', dmg: 15, rate: 7, auto: 1, pel: 2, twin: 1, beam: 1, spr: 0.014, ammo: 36, snd: 'laser', len: 0.55, sh: R => { const o = [b(0.22, 0.05, 0.12, 0, 0.05, 0.1, 'B'), grip()]; for (const q of [1, -1]) o.push(b(0.07, 0.1, 0.3, q * 0.1, 0.07, 0.2, 'A'), c(0.022, 0.26, q * 0.1, 0.08, 0.46, 'B'), b(0.02, 0.02, 0.26, q * 0.142, 0.08, 0.22, 'e'), r(0.028, 0.3, q * 0.1, 0.08, 0.58, 'C')); return o; } },
    { n: 'Acid Sprayer', c: 'g', d: 'A garden sprayer with a horrible filling.', proj: 'acid', dmg: 5, rate: 18, auto: 1, ps: 17, spr: 0.05, ammo: 150, len: 0.7, snd: 'flame', sh: R => [c(0.03, 0.6, 0, 0.06, 0.4, 'B'), b(0.07, 0.1, 0.25, 0, 0.04, 0.1, 'A'), v(0.09, 0.26, 0, 0.2, 0.02, 'e'), v(0.094, 0.05, 0, 0.33, 0.02, 'C'), v(0.094, 0.05, 0, 0.09, 0.02, 'C'), ['k', 0.06, 0.06, 0.1, 0, 0.06, 0.72, 'C', Math.PI], grip()] },
    { n: 'Potato Gun', c: 'g', d: 'Surprisingly painful vegetables.', proj: 'potato', dmg: 40, rate: 1.7, ps: 46, ammo: 8, kb: 15, len: 0.85, snd: 'pop', sh: R => [c(0.06, 0.75, 0, 0.08, 0.4, 'A'), c(0.09, 0.28, 0, 0.08, -0.02, 'B'), r(0.07, 0.3, 0, 0.08, 0.76, 'C'), s(0.05, 0.045, 0.07, 0, 0.08, 0.8, 'w'), r(0.092, 0.25, 0, 0.08, 0.1, 'C'), grip(0.12)] },
    { n: 'Card Dealer', c: 'g', d: 'Deals five sharp cards at a time.', proj: 'card', dmg: 14, rate: 2.6, pel: 5, spr: 0.07, ps: 50, ammo: 20, len: 0.35, snd: 'swing', sh: R => { const o = [b(0.13, 0.1, 0.2, 0, 0.04, 0.12, 'A'), b(0.14, 0.02, 0.21, 0, 0.1, 0.12, 'C'), grip()]; for (let i = 0; i < 5; i++) { const a = (i - 2) * 0.28; o.push(b(0.07, 0.006, 0.11, Math.sin(a) * 0.17, 0.05 + i * 0.008, 0.16 + Math.cos(a) * 0.15, i % 2 ? 'wh' : 'a', 0, a)); } return o; } },
    { n: 'Vortex Rifle', c: 'g', d: 'A drifting whirl that sucks people along.', proj: 'vortex', dmg: 42, rate: 0.7, ps: 16, ammo: 4, r: 7, snd: 'weird', len: 0.9, t: 1, sh: R => join(body(0.8, 0.14, 0.035), r(0.1, 0.16, 0, 0.07, 0.5, 'C'), r(0.12, 0.16, 0, 0.07, 0.64, 'C'), r(0.1, 0.16, 0, 0.07, 0.78, 'C'), s(0.055, 0.055, 0.055, 0, 0.07, 0.86, 'e')) },
    // melee
    { n: 'Greatsword', c: 'm', d: 'Takes both hands and hits everyone in front.', dmg: 72, rate: 1.1, rng: 3.1, kb: 13, wide: 1, t: 1, sh: R => { const w = 0.12 + R() * 0.06, l = 0.95 + R() * 0.2; return join(hilt(0.3, 0.34), b(0.026, w, l, 0, 0, 0.2 + l / 2, 'A'), b(0.03, w * 0.3, l * 0.9, 0, 0, 0.2 + l * 0.45, 'a'), d(0.026, w, 0.2, 0, 0, 0.3 + l, 'A')); } },
    { n: 'Rapier', c: 'm', d: 'Quick stabs with a very long reach.', dmg: 34, rate: 3.6, rng: 3, kb: 3, sty: 'stab', sh: R => [c(0.02, 0.2, 0, 0, 0.02, 'B'), s(0.075, 0.075, 0.05, 0, 0, 0.14, 'C'), b(0.2, 0.016, 0.016, 0, 0, 0.12, 'C'), k(0.016, 1.05, 0, 0, 0.68, 'A'), g(0.032, 0, 0, -0.1, 'e')] },
    { n: 'Battle Axe', c: 'm', d: 'Two edges, no patience.', dmg: 66, rate: 1.1, rng: 2.5, kb: 12, bld: 0.6, wide: 1, sh: R => { const w = 0.22 + R() * 0.1, o = [pole(0.95, 0.35), c(0.04, 0.2, 0, 0, 0.78, 'C')]; for (const q of [1, -1]) o.push(b(0.02, 0.12, 0.16, 0, q * 0.08, 0.78, 'A'), b(0.016, 0.07, w * 1.4, 0, q * 0.17, 0.78, 'A'), d(0.018, w * 1.5, 0.07, 0, q * 0.24, 0.78, 'a', -q * Math.PI / 2)); o.push(d(0.05, 0.05, 0.14, 0, 0, 0.95, 'C')); return o; } },
    { n: 'War Hammer', c: 'm', d: 'One end for people, one for buildings.', dmg: 84, rate: 0.75, rng: 2.5, kb: 26, bld: 1, wide: 1, t: 1, sh: R => [pole(0.95, 0.35), b(0.17, 0.34 + R() * 0.1, 0.17, 0, 0, 0.84, 'A'), b(0.19, 0.06, 0.19, 0, 0.16, 0.84, 'C'), b(0.19, 0.06, 0.19, 0, -0.16, 0.84, 'C'), b(0.18, 0.1, 0.05, 0, 0, 0.84, 'e'), d(0.07, 0.07, 0.12, 0, 0, 0.98, 'C')] },
    { n: 'Spear', c: 'm', d: 'Keeps everyone at a polite distance.', dmg: 42, rate: 1.9, rng: 3.7, kb: 8, sty: 'stab', sh: R => [pole(1.5, 0.35), d(0.11, 0.03, 0.3 + R() * 0.1, 0, 0, 1.24, 'A'), d(0.08, 0.03, 0.08, 0, 0, 1.06, 'A', Math.PI), r(0.03, 0.4, 0, 0, 1.04, 'C'), b(0.012, 0.12, 0.1, 0, -0.06, 0.98, 'a')] },
    { n: 'Scythe', c: 'm', d: 'Wide, quiet sweeps.', dmg: 58, rate: 1.2, rng: 3.2, kb: 7, wide: 1, t: 1, sh: R => { const o = [pole(1.3, 0.4), b(0.05, 0.06, 0.07, 0, 0, 1.03, 'C')]; let y = 0.04, z = 1.05, a = -1.35; const L = 0.16 + R() * 0.03; for (let i = 0; i < 4; i++) { const w = 0.1 - i * 0.02; o.push(b(0.014, w, L, 0, y + Math.sin(-a) * L * 0.5, z + Math.cos(a) * L * 0.5, i === 3 ? 'a' : 'A', a)); y += Math.sin(-a) * L * 0.9; z += Math.cos(a) * L * 0.9; a -= 0.3; } o.push(d(0.014, 0.04, 0.12, 0, y + Math.sin(-a) * 0.06, z + Math.cos(a) * 0.06, 'A', a)); return o; } },
    { n: 'Trident', c: 'm', d: 'Three points, all of them sharp.', dmg: 48, rate: 1.6, rng: 3.4, kb: 10, sty: 'stab', sh: R => { const w = 0.1 + R() * 0.03, o = [pole(1.3, 0.35), b(w * 2 + 0.03, 0.035, 0.035, 0, 0, 1.0, 'C'), g(0.045, 0, 0, 1.0, 'e')]; for (const q of [-1, 0, 1]) o.push(c(0.014, 0.22, q * w, 0, 1.12, 'A'), d(0.05, 0.02, 0.12, q * w, 0, 1.28 + (q ? 0 : 0.05), 'A')); return o; } },
    { n: 'Mace', c: 'm', d: 'A heavy ball of bad news.', dmg: 54, rate: 1.4, rng: 2.2, kb: 15, sh: R => { const o = [pole(0.6, 0.2), s(0.1, 0.1, 0.1, 0, 0, 0.58, 'A'), r(0.1, 0.2, 0, 0, 0.58, 'C')], n = 6 + Math.floor(R() * 3); for (let i = 0; i < n; i++) { const a = i / n * TAU; o.push(d(0.045, 0.045, 0.1, Math.cos(a) * 0.12, Math.sin(a) * 0.12, 0.58, 'C', -Math.sin(a) * 1.5708, Math.cos(a) * 1.5708)); } o.push(d(0.05, 0.05, 0.12, 0, 0, 0.72, 'C')); return o; } },
    { n: 'Nunchucks', c: 'm', d: 'Very fast, slightly dangerous for everyone.', dmg: 19, rate: 5, rng: 2, kb: 5, sh: R => [c(0.026, 0.32, 0, 0, 0.06, 'A'), c(0.026, 0.32, 0.12, 0, 0.5, 'A', 0, 0.5), r(0.018, 0.5, 0, 0, 0.25, 'm'), r(0.018, 0.5, 0.015, 0, 0.29, 'm', 1.57), r(0.018, 0.5, 0.035, 0, 0.33, 'm'), c(0.029, 0.05, 0, 0, 0.18, 'C'), c(0.029, 0.05, 0.065, 0, 0.395, 'C', 0, 0.5)] },
    { n: 'Claws', c: 'm', d: 'For people who prefer it personal.', dmg: 24, rate: 4.4, rng: 1.9, kb: 4, sh: R => { const o = [b(0.14, 0.05, 0.12, 0, 0.02, 0.05, 'B'), b(0.15, 0.055, 0.03, 0, 0.02, 0.11, 'C')], n = 3 + Math.floor(R() * 2); for (let i = 0; i < n; i++) { const x = (i / (n - 1) - 0.5) * 0.12; o.push(b(0.012, 0.03, 0.16, x, 0.03, 0.2, 'A'), d(0.012, 0.03, 0.16, x, 0.015, 0.35, 'a', 0.18)); } return o; } },
    { n: 'Twin Daggers', c: 'm', d: 'Short, sharp and everywhere.', dmg: 22, rate: 5, rng: 1.9, kb: 2, sty: 'stab', sh: R => { const o = []; for (const q of [1, -1]) o.push(c(0.018, 0.12, q * 0.05, 0, 0.02, 'B'), b(0.08, 0.02, 0.025, q * 0.05, 0, 0.09, 'C'), b(0.03, 0.01, 0.18, q * 0.05, 0, 0.19, 'A'), d(0.03, 0.01, 0.1, q * 0.05, 0, 0.33, 'a')); return o; } },
    { n: 'Whip', c: 'm', d: 'Reaches people who thought they were safe.', dmg: 25, rate: 1.9, rng: 4.6, kb: 9, rag: 1, snd: 'slap', sh: R => { const o = [c(0.026, 0.24, 0, 0, 0.03, 'B'), r(0.03, 0.3, 0, 0, 0.15, 'C')], w = 0.05 + R() * 0.03; for (let i = 0; i < 9; i++) o.push(s(0.018 - i * 0.0012, 0.018 - i * 0.0012, 0.06, Math.sin(i * 0.9) * w, Math.cos(i * 0.9) * w * 0.6, 0.2 + i * 0.095, i % 2 ? 'A' : 'a', 0, Math.cos(i * 0.9) * 0.5)); return o; } },
    { n: 'Energy Blade', c: 'm', d: 'Hums nicely. Cuts through armour and cars.', dmg: 60, rate: 2.2, rng: 2.8, kb: 5, snd: 'zap', t: 1, sh: R => [c(0.03, 0.26, 0, 0, 0.04, 'A'), r(0.032, 0.3, 0, 0, 0.0, 'C'), r(0.032, 0.3, 0, 0, 0.1, 'C'), r(0.036, 0.3, 0, 0, 0.17, 'B'), c(0.026, 0.8 + R() * 0.1, 0, 0, 0.6, 'e'), s(0.026, 0.026, 0.04, 0, 0, 1.02, 'e')] },
    { n: 'Umbrella', c: 'm', d: 'Polite until opened.', dmg: 26, rate: 2.2, rng: 2.6, kb: 14, sh: R => [c(0.014, 0.9, 0, 0, 0.35, 'B'), r(0.04, 0.3, 0, -0.04, -0.1, 'C', 0, 1.57), k(0.1, 0.62, 0, 0, 0.5, 'A'), k(0.104, 0.16, 0, 0, 0.27, 'a'), d(0.02, 0.02, 0.1, 0, 0, 0.85, 'm')] },
    { n: 'Electric Guitar', c: 'm', d: 'The last note is always the loudest.', dmg: 44, rate: 1.3, rng: 2.5, kb: 17, wide: 1, snd: 'strum', sh: R => [b(0.06, 0.035, 0.6, 0, 0, 0.25, 'B'), b(0.09, 0.04, 0.12, 0, 0, -0.1, 'C'), s(0.17, 0.035, 0.14, 0, 0, 0.62, 'A'), s(0.2, 0.035, 0.16, 0, 0, 0.82, 'A'), b(0.09, 0.045, 0.04, 0, 0.02, 0.66, 'x'), b(0.09, 0.045, 0.04, 0, 0.02, 0.8, 'x'), b(0.05, 0.006, 0.95, 0, 0.024, 0.36, 'e'), k(0.06, 0.16, 0.13, 0, 0.5, 'A', Math.PI), k(0.06, 0.16, -0.13, 0, 0.5, 'A', Math.PI)] },
    { n: 'Shovel', c: 'm', d: 'Digs, flattens, rings like a bell.', dmg: 37, rate: 1.6, rng: 2.6, kb: 13, snd: 'pan', bld: 0.3, sh: R => [pole(0.95, 0.35), b(0.15, 0.025, 0.03, 0, 0, -0.14, 'C'), b(0.2, 0.02, 0.22, 0, 0.0, 0.92, 'A'), d(0.2, 0.02, 0.12, 0, 0, 1.09, 'A'), c(0.03, 0.12, 0, 0, 0.78, 'C')] },
    { n: 'Rubber Chicken', c: 'm', d: 'Nobody has ever kept their dignity after this.', dmg: 8, rate: 3.2, rng: 2, kb: 17, rag: 1, snd: 'cluck', sh: R => [s(0.08, 0.09, 0.17, 0, 0, 0.36, 'y'), c(0.028, 0.2, 0, 0.02, 0.14, 'y'), s(0.05, 0.05, 0.055, 0, 0.03, 0.02, 'y'), k(0.02, 0.07, 0, 0.02, -0.05, 'o', Math.PI), b(0.012, 0.05, 0.07, 0, 0.09, 0.02, 'r'), c(0.012, 0.16, 0.035, -0.03, 0.56, 'o'), c(0.012, 0.16, -0.035, -0.03, 0.56, 'o'), b(0.06, 0.01, 0.06, 0.035, -0.03, 0.65, 'o'), b(0.06, 0.01, 0.06, -0.035, -0.03, 0.65, 'o'), r(0.04, 0.3, 0, 0.02, 0.2, 'A'), g(0.03, 0, 0.1, 0.36, 'a')] },
    { n: 'Cutlass', c: 'm', d: 'A curved blade for people in a hurry.', dmg: 40, rate: 2.5, rng: 2.5, kb: 6, sh: R => { const o = [c(0.023, 0.2, 0, 0, 0.03, 'B'), r(0.07, 0.2, 0, -0.03, 0.06, 'C', 0, 1.57), b(0.1, 0.02, 0.03, 0, 0, 0.14, 'C')]; let y = 0, a = 0.05; for (let i = 0; i < 4; i++) { o.push(b(0.014, 0.07 + i * 0.008, 0.17, 0, y, 0.23 + i * 0.155, i === 3 ? 'a' : 'A', -a)); y += Math.sin(a) * 0.17; a += 0.1 + R() * 0.04; } o.push(d(0.014, 0.09, 0.16, 0, y + 0.02, 0.86, 'A', -a)); return o; } },
    // throwables
    { n: 'Shuriken', c: 't', d: 'Flat, fast, sticks where it lands.', proj: 'shuriken', dmg: 42, ps: 46, up: 0.6, rate: 3.5, ammo: 12, kb: 3, sh: R => { const n = 4 + Math.floor(R() * 3), o = [v(0.045, 0.016, 0, 0, 0.06, 'A'), v(0.016, 0.02, 0, 0, 0.06, 'C')]; for (let i = 0; i < n; i++) { const a = i / n * TAU; o.push(d(0.05, 0.012, 0.1, Math.sin(a) * 0.075, 0, 0.06 + Math.cos(a) * 0.075, 'A', 0, a)); } return o; } },
    { n: 'Throwing Axe', c: 't', d: 'Turns end over end and hits hard.', proj: 'axe', dmg: 78, ps: 28, up: 2.2, rate: 1.6, ammo: 6, kb: 12, sh: R => [c(0.016, 0.4, 0, 0, 0.12, 'B'), b(0.018, 0.13, 0.11, 0, 0.06, 0.28, 'A'), d(0.018, 0.16, 0.06, 0, 0.15, 0.28, 'a', -Math.PI / 2), c(0.022, 0.05, 0, 0, 0.28, 'C')] },
    { n: 'Boomerang', c: 't', d: 'Comes back if nobody is standing in the way.', proj: 'boomer', dmg: 34, ps: 26, up: 0, rate: 1.4, ammo: 3, kb: 8, sh: R => [b(0.06, 0.02, 0.3, 0.085, 0, 0.1, 'A', 0, -0.62), b(0.06, 0.02, 0.3, -0.085, 0, 0.1, 'A', 0, 0.62), b(0.064, 0.022, 0.05, 0.14, 0, 0.18 - 0.16, 'a', 0, -0.62), b(0.064, 0.022, 0.05, -0.14, 0, 0.02, 'a', 0, 0.62), s(0.05, 0.016, 0.05, 0, 0, 0.21, 'C')] },
    { n: 'Snow Globe', c: 't', d: 'Break it and winter comes out.', proj: 'globe', dmg: 22, ps: 18, rate: 1, ammo: 4, r: 6.5, sh: R => [s(0.085, 0.085, 0.085, 0, 0.06, 0.05, 'e'), v(0.075, 0.05, 0, -0.02, 0.05, 'A'), v(0.08, 0.016, 0, -0.04, 0.05, 'C'), d(0.06, 0.06, 0.07, 0, 0.16, 0.05, 'wh', -1.5708)] },
    { n: 'Rubber Duck', c: 't', d: 'Squeaks twice. Run before the third one.', proj: 'duck', dmg: 105, ps: 16, rate: 1, ammo: 3, r: 6, t: 1, sh: R => [s(0.08, 0.065, 0.1, 0, 0, 0.05, 'y'), s(0.05, 0.05, 0.05, 0, 0.09, 0.1, 'y'), b(0.04, 0.014, 0.05, 0, 0.085, 0.16, 'o'), s(0.01, 0.01, 0.01, 0.03, 0.11, 0.135, 'x'), s(0.01, 0.01, 0.01, -0.03, 0.11, 0.135, 'x'), v(0.04, 0.03, 0, 0.145, 0.1, 'A'), v(0.06, 0.008, 0, 0.132, 0.1, 'C'), g(0.02, 0, 0.17, 0.1, 'a')] },
    { n: 'Stink Bomb', c: 't', d: 'Clears a room faster than a fire alarm.', proj: 'stink', dmg: 20, ps: 18, rate: 1.2, ammo: 5, sh: R => [s(0.07, 0.07, 0.07, 0, 0, 0.05, 'A'), v(0.03, 0.05, 0, 0.08, 0.05, 'B'), r(0.072, 0.15, 0, 0, 0.05, 'e', 1.5708), b(0.07, 0.05, 0.004, 0, 0, 0.121, 'y'), k(0.014, 0.06, 0, 0.13, 0.05, 'e', -1.5708)] },
    { n: 'Storm Bottle', c: 't', d: 'A thunderstorm in glass. Three strikes inside.', proj: 'bottle', dmg: 40, ps: 18, rate: 0.9, ammo: 3, t: 1, sh: R => [v(0.06, 0.13, 0, 0, 0.05, 'e'), v(0.064, 0.02, 0, -0.06, 0.05, 'A'), v(0.025, 0.07, 0, 0.1, 0.05, 'B'), v(0.03, 0.03, 0, 0.145, 0.05, 'C'), b(0.02, 0.07, 0.004, 0.008, 0.02, 0.112, 'wh', 0, 0, 0.5), b(0.02, 0.07, 0.004, -0.008, -0.025, 0.112, 'wh', 0, 0, 0.5)] },
    // gadgets
    { n: 'Dash Boots', c: 'x', g: 'dash', d: 'Shoot forward and knock over whoever is in the way.', rate: 1.1, dmg: 22, sh: R => { const o = []; for (const q of [1, -1]) o.push(b(0.075, 0.07, 0.17, q * 0.055, -0.02, 0.08, 'A'), b(0.07, 0.12, 0.08, q * 0.055, 0.06, 0.03, 'A'), b(0.08, 0.02, 0.18, q * 0.055, -0.06, 0.08, 'C'), d(0.012, 0.09, 0.1, q * 0.1, 0.06, -0.03, 'e', Math.PI)); return o; } },
    { n: 'Healing Totem', c: 'x', g: 'totem', d: 'Stands there and heals everyone near it.', rate: 0.4, ammo: 2, sh: R => [v(0.06, 0.1, 0, -0.05, 0.08, 'A'), v(0.07, 0.1, 0, 0.05, 0.08, 'B'), v(0.06, 0.1, 0, 0.15, 0.08, 'A'), b(0.18, 0.03, 0.04, 0, 0.16, 0.08, 'C'), g(0.05, 0, 0.26, 0.08, 'e'), b(0.03, 0.02, 0.01, 0.03, 0.06, 0.15, 'wh'), b(0.03, 0.02, 0.01, -0.03, 0.06, 0.15, 'wh')] },
    { n: 'Freeze Watch', c: 'x', g: 'freeze', d: 'Everyone around you stops for three seconds.', rate: 0.2, ammo: 3, t: 1, sh: R => [c(0.09, 0.03, 0, 0.03, 0.1, 'A'), c(0.078, 0.034, 0, 0.03, 0.1, 'wh'), r(0.088, 0.14, 0, 0.03, 0.116, 'C'), b(0.01, 0.06, 0.004, 0, 0.055, 0.119, 'x'), b(0.045, 0.01, 0.004, 0.02, 0.03, 0.119, 'x'), v(0.015, 0.04, 0, 0.14, 0.1, 'C'), r(0.03, 0.25, 0, 0.18, 0.1, 'C'), g(0.018, 0, -0.03, 0.12, 'e')] },
    { n: 'Mine Layer', c: 'x', g: 'mines', d: 'Drops three mines. They leave you alone.', rate: 0.6, ammo: 4, dmg: 55, sh: R => [b(0.2, 0.1, 0.24, 0, 0, 0.1, 'A'), b(0.21, 0.02, 0.25, 0, 0.05, 0.1, 'C'), v(0.07, 0.03, 0, 0.075, 0.1, 'k'), s(0.02, 0.02, 0.02, 0, 0.095, 0.1, 'e'), b(0.04, 0.04, 0.12, 0, 0.0, -0.06, 'B')] },
    { n: 'Clone Mirror', c: 'x', g: 'clones', d: 'Three copies of you. All of them explode.', rate: 0.25, ammo: 2, t: 1, sh: R => [c(0.02, 0.2, 0, -0.06, 0.04, 'B', 1.5708), r(0.11, 0.16, 0, 0.14, 0.04, 'A'), c(0.1, 0.012, 0, 0.14, 0.04, 'e'), g(0.028, 0, 0.27, 0.04, 'C'), g(0.02, 0.12, 0.14, 0.04, 'C'), g(0.02, -0.12, 0.14, 0.04, 'C')] }
  ];

  // ---------- themes: colours A B C, glow colour, tier, strength, speed, effects (first one always, one more from the rest), decoration ----------
  const T = [
    { n: 'Rusty', p: [0x7a4b33, 0x4a3a32, 0x9a6a3c], col: '#b4703a', t: 0, pw: 0.95, sp: 1, e: [], x: 'patch', d: 'Held together by hope.' },
    { n: 'Toy', p: [0xff5a3c, 0x2f7df0, 0xffd23c], col: '#ff8a3c', t: 0, pw: 0.85, sp: 1.2, e: [['bounce', 'party']], x: 'ball', d: 'Not suitable for children.' },
    { n: 'Pirate', p: [0x5a3a22, 0x1c1a1a, 0xc79a3a], col: '#e0b04a', t: 1, pw: 1.05, sp: 1, e: [['boom', 'rag', 'gold']], x: 'skull', d: 'Smells of salt and bad decisions.' },
    { n: 'Jungle', p: [0x3f6b34, 0x5a4226, 0x9ccf4a], col: '#8fe04a', t: 1, pw: 1, sp: 1.08, e: [['toxic', 'glue', 'grow']], x: 'leaf', d: 'Still growing.' },
    { n: 'Bone', p: [0xe2d9c2, 0x9a8f78, 0x6a5a48], col: '#f0e4c0', t: 1, pw: 1.08, sp: 0.97, e: [['spook', 'rag', 'vamp']], x: 'spike', d: 'Nobody asks whose bones.' },
    { n: 'Candy', p: [0xff9ac8, 0xfff1f6, 0x7ee0d0], col: '#ff7ac0', t: 1, pw: 0.95, sp: 1.15, e: [['party', 'glue', 'tiny']], x: 'swirl', d: 'Sticky and cheerful.' },
    { n: 'Frost', p: [0x9fd4ee, 0x3d6f94, 0xe8f8ff], col: '#8fe3ff', t: 2, pw: 1.08, sp: 1, e: ['ice', ['repel', 'tiny', 'split']], x: 'shard', d: 'Cold to the touch.' },
    { n: 'Venom', p: [0x2c4a24, 0x161d14, 0x8fe33a], col: '#9cf03a', t: 2, pw: 1.05, sp: 1.08, e: ['toxic', ['glue', 'vamp', 'spook']], x: 'fang', d: 'Drips.' },
    { n: 'Samurai', p: [0xc9ced6, 0x8a1c1c, 0xd8b04a], col: '#ff5a4a', t: 2, pw: 1.15, sp: 1.12, e: [['rag', 'repel', 'launch'], ['vamp', 'homing']], x: 'wrap', d: 'Folded a thousand times.' },
    { n: 'Cyber', p: [0x23262e, 0x3a4150, 0xff3fa8], col: '#35f0ff', t: 2, pw: 1.05, sp: 1.25, e: ['shock', ['homing', 'split', 'repel']], x: 'neon', d: 'Version 9.4, needs an update.' },
    { n: 'Crystal', p: [0xb58cff, 0x5a3f94, 0xf0dcff], col: '#d49cff', t: 2, pw: 1.12, sp: 1, e: ['split', ['ice', 'grow', 'tiny']], x: 'gems', d: 'Rings when tapped.' },
    { n: 'Storm', p: [0x33445e, 0x1c2433, 0xffe66a], col: '#9ad4ff', t: 3, pw: 1.15, sp: 1.15, e: ['thunder', ['shock', 'launch', 'repel']], x: 'bolt', d: 'The hair on your arms stands up.' },
    { n: 'Phantom', p: [0x4a5674, 0x232838, 0xc4d2ff], col: '#a8c0ff', t: 3, pw: 1.15, sp: 1.15, e: ['spook', ['homing', 'vamp', 'swap']], x: 'orbit', d: 'You can almost see through it.' },
    { n: 'Solar', p: [0xe88a1c, 0x8a3410, 0xffe08a], col: '#ffb02e', t: 3, pw: 1.22, sp: 1.05, e: ['fire', ['boom', 'repel', 'grow']], x: 'sun', d: 'Warm. Too warm.' },
    { n: 'Lunar', p: [0xd4d8e6, 0x48507a, 0x9aa6e0], col: '#c4ccff', t: 3, pw: 1.18, sp: 1.08, e: ['grav', ['ice', 'launch', 'homing']], x: 'moon', d: 'Lighter than it looks.' },
    { n: 'Royal', p: [0xd8a628, 0x5a1c6a, 0xfff0c0], col: '#ffd24a', t: 4, pw: 1.32, sp: 1.1, e: ['gold', ['split', 'repel', 'launch']], x: 'crown', d: 'Kneeling is optional.' },
    { n: 'Dragon', p: [0x8a1a14, 0x2a1410, 0xe8a03a], col: '#ff5a1e', t: 4, pw: 1.38, sp: 1.05, e: ['fire', ['boom', 'spook', 'repel']], x: 'horns', d: 'It breathes.' },
    { n: 'Angel', p: [0xf6f2e4, 0xd8c48a, 0xfff6c8], col: '#fff0a0', t: 4, pw: 1.3, sp: 1.15, e: ['vamp', ['thunder', 'launch', 'homing']], x: 'wings', d: 'Heavenly, but not gentle.' },
    { n: 'Demon', p: [0x3a0c12, 0x140608, 0xd0182a], col: '#ff2a3c', t: 4, pw: 1.42, sp: 1.05, e: ['vamp', ['fire', 'spook', 'chaos']], x: 'demon', d: 'It whispers offers.' },
    { n: 'Void', p: [0x120a20, 0x2a1448, 0x8a4cff], col: '#b05cff', t: 5, pw: 1.6, sp: 1.2, e: ['grav', ['chaos', 'boom', 'thunder'], ['homing', 'split', 'swap']], x: 'void', d: 'Light does not come back from it.' }
  ];
  const TRAIT = { split: 1, homing: 1, bounce: 1 };

  // ---------- decorations: they follow the size of the item they sit on ----------
  function bounds(sh) { const q = [1e9, -1e9, 1e9, -1e9, 1e9, -1e9]; for (const p of sh) for (let i = 0; i < 3; i++) { const e = p[0] === 'r' && i === 2 ? p[1] * p[3] / 2 : p[0] === 'b' || p[0] === 'd' ? p[1 + i] / 2 : (p[0] === 'c' || p[0] === 'k') && i === 2 || p[0] === 'v' && i === 1 ? p[1 + i] / 2 : p[1 + i]; q[i * 2] = Math.min(q[i * 2], p[4 + i] - e); q[i * 2 + 1] = Math.max(q[i * 2 + 1], p[4 + i] + e); } return q; }
  function decorate(x, sh, R, cls) {
    const q = bounds(sh), L = q[5] - q[4], z0 = q[4], top = cls === 'g' ? 0.13 : q[3], rnd = (a, z) => a + (z - a) * R(), n = 2 + Math.floor(R() * 3), o = [];
    const at = f => z0 + L * f, sz = G.clamp(L * 0.16, 0.05, 0.13), side = cls === 'g' ? 0.05 : Math.max(0.03, Math.min(0.09, q[1] * 0.8)), ty = cls === 'm' ? 0.035 : top;
    const spikes = (m, col, big) => { for (let i = 0; i < m; i++) o.push(d(sz * 0.4, sz * 0.4, sz * rnd(0.9, 1.5) * (big || 1), 0, ty + sz * 0.2, at(0.15 + 0.5 * (i + 0.5) / m), col, -rnd(0.9, 1.5))); };
    switch (x) {
      case 'patch': for (let i = 0; i < n; i++) o.push(b(sz * rnd(0.5, 0.9), sz * 0.16, sz * rnd(0.5, 1), rnd(-0.02, 0.02), ty, at(rnd(0.15, 0.7)), i % 2 ? 'C' : 'B', 0, rnd(-0.6, 0.6))); o.push(r(sz * 0.4, 0.3, 0, 0.03, at(rnd(0.3, 0.6)), 'm')); break;
      case 'ball': for (let i = 0; i < n; i++) o.push(s(sz * 0.3, sz * 0.3, sz * 0.3, 0, ty + sz * 0.2, at(0.2 + i * 0.16), ['C', 'a', 'B', 'A'][i % 4])); o.push(b(side * 2.1, sz * 0.22, sz * 0.22, 0, 0.04, at(rnd(0.25, 0.5)), 'C')); break;
      case 'skull': { const z = at(rnd(0.25, 0.45)), y = ty + sz * 0.4; o.push(s(sz * 0.42, sz * 0.42, sz * 0.42, 0, y, z, 'wh'), b(sz * 0.4, sz * 0.25, sz * 0.3, 0, y - sz * 0.35, z + sz * 0.2, 'wh'), s(sz * 0.11, sz * 0.11, sz * 0.1, sz * 0.16, y, z + sz * 0.36, 'x'), s(sz * 0.11, sz * 0.11, sz * 0.1, -sz * 0.16, y, z + sz * 0.36, 'x'), r(sz * 0.5, 0.25, 0, 0.03, at(rnd(0.5, 0.7)), 'C')); break; }
      case 'leaf': for (let i = 0; i < n + 1; i++) { const a = rnd(-1, 1); o.push(s(sz * 0.2, sz * 0.05, sz * 0.5, side * Math.sign(a), ty * 0.6, at(0.12 + i * 0.15), i % 2 ? 'C' : 'A', -0.5, a)); } o.push(s(sz * 0.2, sz * 0.2, sz * 0.2, side, ty, at(0.4), 'e')); break;
      case 'spike': spikes(n + 1, 'A', 1.1); break;
      case 'swirl': for (let i = 0; i < n; i++) o.push(r(side * rnd(0.9, 1.3), 0.25, 0, cls === 'm' ? 0 : 0.06, at(0.15 + i * 0.17), i % 2 ? 'C' : 'a')); o.push(s(sz * 0.35, sz * 0.35, sz * 0.12, 0, ty + sz * 0.35, at(0.3), 'a'), r(sz * 0.3, 0.3, 0, ty + sz * 0.35, at(0.3) + sz * 0.06, 'wh')); break;
      case 'shard': for (let i = 0; i < n + 2; i++) o.push(d(sz * 0.3, sz * 0.3, sz * rnd(0.9, 1.9), rnd(-1, 1) * side, ty * 0.7, at(rnd(0.15, 0.7)), i % 2 ? 'e' : 'C', -rnd(0.5, 1.9), rnd(-0.7, 0.7))); break;
      case 'fang': for (const m of [1, -1]) o.push(d(sz * 0.3, sz * 0.3, sz * 1.1, m * side, -0.02, at(0.55), 'wh', 1.0, m * 0.3)); for (let i = 0; i < n; i++) o.push(s(sz * 0.16, sz * 0.22, sz * 0.16, rnd(-1, 1) * side, -0.03 - i * 0.012, at(rnd(0.2, 0.7)), 'e')); break;
      case 'wrap': for (let i = 0; i < n + 2; i++) o.push(r(Math.max(0.03, side * 0.8), 0.35, 0, cls === 'm' ? 0 : 0.06, at(0.06 + i * 0.07), i % 2 ? 'B' : 'C')); o.push(b(0.01, sz * 1.1, sz * 0.3, side, -sz * 0.5, at(0.1), 'a', 0.3), b(0.01, sz * 0.9, sz * 0.3, side * 1.2, -sz * 0.4, at(0.14), 'a', -0.2)); break;
      case 'neon': o.push(b(0.012, 0.012, L * rnd(0.4, 0.6), side * 1.1, cls === 'm' ? 0.01 : 0.06, at(0.4), 'e'), b(0.012, 0.012, L * rnd(0.4, 0.6), -side * 1.1, cls === 'm' ? 0.01 : 0.06, at(0.4), 'e'), b(sz * 0.7, sz * 0.4, sz * 0.8, 0, ty + sz * 0.15, at(0.25), 'B'), b(sz * 0.6, sz * 0.05, sz * 0.6, 0, ty + sz * 0.37, at(0.25), 'C')); break;
      case 'gems': for (let i = 0; i < n + 1; i++) o.push(g(sz * rnd(0.25, 0.5), (i % 2 ? 1 : -1) * side * 0.7, ty * 0.8, at(0.15 + i * 0.15), i % 2 ? 'e' : 'C', rnd(0, 1), rnd(0, 1))); break;
      case 'bolt': for (const m of [1, -1]) { const z = at(rnd(0.3, 0.5)); o.push(b(0.01, sz * 0.22, sz * 0.8, m * side * 1.15, 0.07, z, 'C', 0.7), b(0.01, sz * 0.22, sz * 0.8, m * side * 1.15, 0.07 - sz * 0.3, z + sz * 0.35, 'C', 0.7)); } o.push(v(sz * 0.1, sz * 1.1, 0, ty + sz * 0.5, at(0.2), 'm'), s(sz * 0.22, sz * 0.22, sz * 0.22, 0, ty + sz * 1.1, at(0.2), 'e')); break;
      case 'orbit': for (let i = 0; i < n + 1; i++) { const a = i / (n + 1) * TAU; o.push(s(sz * 0.18, sz * 0.18, sz * 0.18, Math.cos(a) * (side + sz * 0.7), 0.04 + Math.sin(a) * (side + sz * 0.7), at(0.45), 'e')); } o.push(r(side + sz * 0.7, 0.06, 0, 0.04, at(0.45), 'C')); break;
      case 'sun': { const z = at(0.3), y = ty + sz * 0.6; o.push(s(sz * 0.34, sz * 0.34, sz * 0.34, 0, y, z, 'e')); const m = 6 + Math.floor(R() * 3); for (let i = 0; i < m; i++) { const a = i / m * TAU; o.push(d(sz * 0.2, sz * 0.2, sz * 0.4, 0, y + Math.sin(a) * sz * 0.55, z + Math.cos(a) * sz * 0.55, 'C', -a)); } break; }
      case 'moon': { const z = at(0.3), y = ty + sz * 0.6; for (let i = 0; i < 6; i++) { const a = (i / 5 - 0.5) * 3.6 + 1.2; o.push(s(sz * (0.22 - Math.abs(i - 2.5) * 0.05), sz * (0.22 - Math.abs(i - 2.5) * 0.05), sz * 0.2, 0, y + Math.sin(a) * sz * 0.45, z + Math.cos(a) * sz * 0.45, 'e')); } for (let i = 0; i < n; i++) o.push(g(sz * 0.12, rnd(-1, 1) * side * 1.6, rnd(0, 0.12), at(rnd(0.3, 0.8)), 'C')); break; }
      case 'crown': { const z = at(0.28), w = sz * 0.5, y = ty + sz * 0.15; o.push(v(w, sz * 0.25, 0, y, z, 'A')); for (let i = 0; i < 5; i++) { const a = i / 5 * TAU; o.push(d(sz * 0.2, sz * 0.2, sz * 0.5, Math.cos(a) * w * 0.85, y + sz * 0.35, z + Math.sin(a) * w * 0.85, 'A', -1.5708)); } o.push(g(sz * 0.2, 0, y + sz * 0.05, z + w, 'e'), r(side * 1.2, 0.25, 0, cls === 'm' ? 0 : 0.06, at(0.55), 'C'), g(sz * 0.2, side, 0.05, at(0.55), 'e')); break; }
      case 'horns': for (const m of [1, -1]) o.push(d(sz * 0.4, sz * 0.4, sz * 1.3, m * side * 1.1, ty * 0.8, at(0.5), 'C', -0.7, m * 0.7), s(sz * 0.14, sz * 0.14, sz * 0.14, m * side, ty * 0.6 + 0.01, at(0.62), 'e')); spikes(n + 1, 'C', 0.8); break;
      case 'wings': for (const m of [1, -1]) for (let i = 0; i < 3; i++) o.push(s(sz * 1.1 - i * sz * 0.22, sz * 0.06, sz * 0.26, m * (side + sz * (0.8 - i * 0.15)), ty * 0.7 + i * sz * 0.12, at(0.34) - i * sz * 0.35, i ? 'wh' : 'C', 0, m * (0.35 + i * 0.12), m * (0.35 + rnd(0, 0.2)))); o.push(r(sz * 0.5, 0.14, 0, ty + sz * 0.9, at(0.3), 'e', 1.5708)); break;
      case 'demon': for (const m of [1, -1]) o.push(d(sz * 0.36, sz * 0.36, sz * 1.2, m * sz * 0.4, ty + sz * 0.45, at(0.3), 'C', -1.3, m * 0.5), b(sz * 1.1, 0.01, sz * 0.7, m * (side + sz * 0.6), ty * 0.6, at(0.5), 'A', 0, m * 0.5, m * 0.6)); o.push(s(sz * 0.24, sz * 0.16, sz * 0.24, 0, ty, at(0.3), 'e')); spikes(n, 'C', 0.7); break;
      case 'void': { o.push(s(sz * 0.4, sz * 0.4, sz * 0.4, 0, ty + sz * 0.5, at(0.35), 'x'), r(sz * 0.65, 0.12, 0, ty + sz * 0.5, at(0.35), 'e', rnd(0.6, 1.4), rnd(-0.5, 0.5)), r(sz * 0.9, 0.06, 0, ty + sz * 0.5, at(0.35), 'C', rnd(0.6, 1.8), rnd(-0.8, 0.8))); for (let i = 0; i < n + 1; i++) o.push(d(sz * 0.22, sz * 0.22, sz * rnd(0.5, 1), rnd(-1, 1) * side * 1.6, rnd(0, 0.1), at(rnd(0.3, 0.95)), 'e', rnd(-2, 2), rnd(-1, 1))); break; }
    }
    return o;
  }

  // ---------- make the items ----------
  const first = It.ITEMS.length, hex = new C3();
  T.forEach((t, ti) => {
    const m = { n: t.n, k: 'uniq', col: t.col, t: t.t, d: t.d }; It.MODS.push(m); const mi = It.MODS.length - 1;
    BASES.forEach((bs, bi) => {
      const id = It.ITEMS.length, R = G.mulberry(id * 6271 + 101), vr = 0.88 + R() * 0.34, gun = bs.c === 'g';
      const rar = t.t === 5 ? 5 : Math.min(4, t.t + (bs.t || 0) + (vr > 1.16 ? 1 : 0));
      let trait = null; const extra = [];
      for (const e of t.e) {
        const pool = typeof e === 'string' ? [e] : e, ok = pool.filter(q => !(TRAIT[q] && (!(gun || bs.c === 't') || bs.gf || (q === 'homing' && bs.c === 't') || (bs.pel > 4 && q === 'split'))));
        const p = ok.length ? ok[Math.floor(R() * ok.length)] : pool.includes('homing') ? 'shock' : 'repel';
        if (TRAIT[p]) { if (!trait) trait = p; } else if (!extra.includes(p)) extra.push(p);
      }
      const len = 0.9 + R() * 0.28, wid = 0.92 + R() * 0.24, big = bs.c === 't' || bs.c === 'x' ? 1 + R() * 0.15 : 1;
      let sh = bs.sh(R); sh = sh.concat(decorate(t.x, sh, R, bs.c)).map(p => { p = p.slice(); const flat = !p[8] && !p[9]; p[1] *= wid * big; p[2] *= wid * big; p[3] *= (flat ? len : wid) * big; p[4] *= wid * big; p[5] *= wid * big; p[6] *= len * big; return p; });
      // a slightly different shade for every single item
      const pal = { A: hex.setHex(t.p[0]).offsetHSL((R() - 0.5) * 0.05, (R() - 0.5) * 0.12, (R() - 0.5) * 0.1).getHex(), B: hex.setHex(t.p[1]).offsetHSL((R() - 0.5) * 0.05, 0, (R() - 0.5) * 0.08).getHex(), C: hex.setHex(t.p[2]).offsetHSL((R() - 0.5) * 0.06, 0, (R() - 0.5) * 0.08).getHex() };
      const it = { id, b: bs, m, bi: 50 + bi, mi, name: t.n + ' ' + bs.n, dmg: (bs.dmg || 0) * vr * t.pw * (trait === 'split' ? 0.6 : 1), rate: (bs.rate || 1) * t.sp, kb: (bs.kb || 0) * (0.9 + R() * 0.3), ammo: bs.ammo ? Math.max(1, Math.round(bs.ammo * (0.85 + R() * 0.5 + t.t * 0.06))) : 0, rar, v: vr, extra, trait, pal, sh, col: new C3(t.col) };
      It.ITEMS.push(it); X.BYR[rar].push(id);
    });
  });
  It.count = It.ITEMS.length; It.arsenal = { first, BASES, T };

  // ---------- helpers ----------
  // everyone close by whose moves are decided on this computer, except the owner
  const around = X.around = function (p, r, owner, fn) { for (const q of G.chars.list) { if (q.removed || q.dead || q === owner || q.kind === 'remote') continue; const ds = q.pts[1].distanceTo(p); if (ds < r) fn(q, ds); } };
  const mod = (pj, p, t, pw) => { if (pj.it) It.applyMod(pj.it.m.k, pj.it, pj.owner, p, t, _w.copy(pj.v).normalize(), pw || 1); };
  const once = (pj, q, t) => { const h = pj.hit || (pj.hit = new Map()); if (G.time - (h.get(q) || -9) < (t || 0.5)) return false; h.set(q, G.time); return true; };
  const freeze = X.freeze = (p, r, owner, t) => around(p, r, owner, q => { if (!(q.st.shield > 0)) q.st.frozen = Math.max(q.st.frozen || 0, t); });
  const home = (pj, dt, turn, sp) => { const t = X.homing(pj.owner, pj.p, _w.copy(pj.v).normalize(), 1.2); if (!t) return; _v.subVectors(t.pts[1], pj.p).normalize().multiplyScalar(sp); pj.v.lerp(_v, Math.min(1, dt * turn)); };
  const own = q => q === G.player || (q && q.kind === 'bot' && G.net.isAuthority());

  // ---------- new projectiles ----------
  Object.assign(PDEF, {
    arrow: { g: 0.28, life: 5, r: 0.07, s: 0.07, c: 0x9a7a5a, look: arrow }, disc: { g: 0, life: 4, r: 0.14, s: 0.14, c: 0xffffff, spin: 1, nob: 1, tint: 1, look: [v(0.17, 0.03, 0, 0, 0, 'A'), v(0.12, 0.04, 0, 0, 0, 'e')] },
    icicle: { g: 0.1, life: 4, r: 0.12, s: 0.12, c: 0xbfefff, look: [d(0.13, 0.13, 0.5, 0, 0, 0.1, 'e'), d(0.13, 0.13, 0.15, 0, 0, -0.22, 'wh', Math.PI)] }, bubble: { g: -0.03, life: 4.5, r: 0.32, s: 0.3, c: 0xbfeaff, tint: 1, nob: 1, end: 1 },
    ball: { g: 0.6, life: 7, r: 0.26, s: 0.28, c: 0x2c2d30, bounce: 0.5, nob: 1 }, firework: { g: 0.05, life: 1.6, r: 0.12, s: 0.12, c: 0xff5a8a, end: 1, look: [c(0.05, 0.28, 0, 0, 0, 'A'), k(0.06, 0.12, 0, 0, 0.2, 'e'), c(0.01, 0.4, 0, -0.05, -0.2, 'w')] },
    bee: { g: 0, life: 5, r: 0.1, s: 0.07, c: 0xffd23c, nob: 1, look: [s(0.06, 0.06, 0.09, 0, 0, 0, 'y'), r(0.056, 0.4, 0, 0, 0, 'k'), b(0.2, 0.008, 0.06, 0, 0.06, 0, 'wh')] }, snowball: { g: 0.8, life: 4, r: 0.11, s: 0.12, c: 0xffffff }, star: { g: 0.25, life: 3.5, r: 0.12, s: 0.1, c: 0xffffff, tint: 1, spin: 2, bounce: 0.95, look: [g(0.14, 0, 0, 0, 'e'), b(0.3, 0.05, 0.05, 0, 0, 0, 'C'), b(0.05, 0.3, 0.05, 0, 0, 0, 'C'), b(0.05, 0.05, 0.3, 0, 0, 0, 'C')] },
    acid: { g: 0.5, life: 1.1, r: 0.3, s: 0, c: 0x9cf03a, nob: 1 }, potato: { g: 0.7, life: 5, r: 0.12, s: 0.12, c: 0x9a6a3a, bounce: 0.5, spin: 2, look: [s(0.09, 0.08, 0.13, 0, 0, 0, 'w'), s(0.015, 0.015, 0.015, 0.05, 0.05, 0.04, 'x'), s(0.015, 0.015, 0.015, -0.04, 0.05, -0.05, 'x')] },
    card: { g: 0.05, life: 1.6, r: 0.08, s: 0.07, c: 0xffffff, spin: 1, look: [b(0.14, 0.008, 0.2, 0, 0, 0, 'wh'), b(0.06, 0.012, 0.06, 0, 0, 0, 'a', 0, 0.785)] }, vortex: { g: 0, life: 2.6, r: 0.3, s: 0, c: 0xb05cff, nob: 1, end: 1 },
    shuriken: { g: 0.12, life: 4, r: 0.1, s: 0.1, c: 0xcccccc, spin: 1, look: 'item' }, axe: { g: 0.8, life: 6, r: 0.14, s: 0.12, c: 0x9aa0a8, spin: 3, look: 'item' }, boomer: { g: 0, life: 5, r: 0.18, s: 0.12, c: 0xd9a05a, spin: 1, nob: 1, look: 'item' },
    globe: { g: 1, life: 6, r: 0.12, s: 0.12, c: 0xdff6ff, spin: 2, look: 'item' }, duck: { g: 1, life: 9, r: 0.13, s: 0.12, c: 0xe3c341, bounce: 0.75, fuse: 3, spin: 2, look: 'item' }, stink: { g: 1, life: 6, r: 0.11, s: 0.11, c: 0x8fa33a, spin: 2, look: 'item' }, bottle: { g: 1, life: 6, r: 0.11, s: 0.11, c: 0x9ad4ff, spin: 2, look: 'item' }
  });
  for (const t of ['frag', 'molotov', 'sticky', 'cluster', 'banana', 'flash', 'c4']) { PDEF[t].look = 'item'; PDEF[t].spin = 2; }

  const PX = It.PX, PD = It.PD, PU = It.PU;
  const stab = (pj, p, nrm, hc, t, dir) => { // hits like a bolt: hurts people, sticks in walls
    if (t) { hitChar(pj.owner, pj.it, t, p, dir, hc.i); return true; }
    hitWorld(pj.owner, pj.it, p, X.rc.col, dir); if (pj.bounces > 0) return false;
    pj.stuck = 'world'; pj.life = Math.min(pj.life, 4); return 'keep';
  };
  PX.arrow = PX.shuriken = PX.axe = stab;
  PX.disc = (pj, p, nrm, hc, t, dir) => { if (t) { if (once(pj, t)) hitChar(pj.owner, pj.it, t, p, dir, hc.i); return 'keep'; } pj.n = (pj.n || 0) + 1; if (pj.n > 6) { G.fx.spark(p, 8, 0xffe0a0, 6); return true; } G.sfx('metal', p, 0.5, 1.8); G.fx.spark(p, 5, 0xffe0a0, 6); if (nrm) { const k = -2 * pj.v.dot(nrm); pj.v.addScaledVector(nrm, k); pj.p.copy(p).addScaledVector(nrm, 0.05); } if (X.rc.col && X.rc.col.owner && pj.n === 1) hitWorld(pj.owner, pj.it, p, X.rc.col, dir); return 'keep'; };
  PX.card = (pj, p, nrm, hc, t, dir) => { if (t) { if (once(pj, t)) hitChar(pj.owner, pj.it, t, p, dir, hc.i); return 'keep'; } return stab(pj, p, nrm, hc, t, dir); };
  PX.bubble = (pj, p, nrm, hc, t) => { if (t && t.kind !== 'remote') { G.chars.damage(t, pj.it.dmg, pj.owner); G.chars.push(t, _v.set(pj.v.x * 0.15, 9, pj.v.z * 0.15), true, 2); t.st.lowgrav = Math.max(t.st.lowgrav || 0, 3.5); } G.sfx('pop', p, 0.6, 1.4); G.fx.sparkle(p, 0.3, 0xdff6ff, 8); mod(pj, p, t, 0.7); return true; };
  PX.ball = (pj, p, nrm, hc, t, dir) => {
    if (t) { if (once(pj, t, 0.8)) { hitChar(pj.owner, pj.it, t, p, dir, hc.i); G.sfx('heavy', p, 0.6, 0.7); } return 'keep'; }
    const sp = pj.v.length(); if (sp > 9) { G.world.damageArea(p, pj.it.b.r || 3, pj.it.dmg * 1.5, p, pj.owner); G.fx.dust(p, 8, 1.3); G.sfx('boom', p, 0.6, 0.8); if (!pj.n) mod(pj, p, null, 1); pj.n = (pj.n || 0) + 1; } return pj.n > 4;
  };
  PX.bee = (pj, p, nrm, hc, t, dir) => { if (t) { hitChar(pj.owner, pj.it, t, p, dir, hc.i); if (t.kind !== 'remote') t.st.poison = Math.max(t.st.poison || 0, 1.5); return true; } if (nrm) { pj.v.addScaledVector(nrm, -2 * pj.v.dot(nrm)); pj.v.y += 3; pj.p.copy(p).addScaledVector(nrm, 0.1); } return 'keep'; };
  PX.snowball = (pj, p, nrm, hc, t, dir) => { G.fx.puff(p, 0xf4fbff, 10, 0.2); if (t) { hitChar(pj.owner, pj.it, t, p, dir, hc.i); if (t.kind !== 'remote') t.st.glue = Math.max(t.st.glue || 0, 1.6); return true; } hitWorld(pj.owner, pj.it, p, X.rc.col, dir); return true; };
  PX.star = (pj, p, nrm, hc, t, dir) => { G.fx.sparkle(p, 0.2, pj.col.getHex(), 6); if (t) { hitChar(pj.owner, pj.it, t, p, dir, hc.i); return true; } pj.n = (pj.n || 0) + 1; return pj.n > 5; };
  PX.acid = (pj, p, nrm, hc, t, dir) => { if (t) { if (t.kind !== 'remote') { t.st.poison = Math.max(t.st.poison || 0, 3); G.chars.damage(t, pj.it.dmg, pj.owner); if (Math.random() < 0.08) mod(pj, p, t, 0.5); } } else { if (X.rc.col && X.rc.col.owner && X.rc.col.owner.alive) G.world.hurt(X.rc.col.owner, pj.it.dmg * 0.6, p.clone(), pj.owner); if (Math.random() < 0.08) { G.fx.zone('poison', p, 1.4, 2.5, 8, pj.owner); G.fx.puff(p, 0x9cf03a, 5, 0.2); } } return true; };
  PX.potato = (pj, p, nrm, hc, t, dir) => { if (t) { hitChar(pj.owner, pj.it, t, p, dir, hc.i); G.sfx('punch', p, 0.8, 0.8); G.fx.puff(p, 0xe8c878, 8, 0.12); return true; } pj.n = (pj.n || 0) + 1; if (pj.n === 1) hitWorld(pj.owner, pj.it, p, X.rc.col, dir); return pj.n > 3; };
  PX.vortex = (pj, p, nrm, hc, t) => { if (t) return 'keep'; };
  PX.boomer = (pj, p, nrm, hc, t, dir) => {
    if (t) { if (t === pj.owner) return 'keep'; if (once(pj, t, 0.7)) hitChar(pj.owner, pj.it, t, p, dir, hc.i); return 'keep'; }
    if (pj.age < 0.1) pj.age = 0.1; if (!pj.back) { pj.back = true; G.sfx('click', p, 0.6, 0.8); } if (nrm) pj.p.copy(p).addScaledVector(nrm, 0.15); return 'keep';
  };
  PU.boomer = (pj, dt) => {
    const o = pj.owner; if (Math.random() < 0.6) G.fx.trail(pj.p, pj.it.col.getHex(), 0.14, 0.25);
    if (pj.age > 0.75) pj.back = true; if (!pj.back) return false; if (!o || o.removed || o.dead) return pj.age > 2;
    _v.subVectors(o.pts[1], pj.p); const ds = _v.length(); pj.v.lerp(_v.normalize().multiplyScalar(30), Math.min(1, dt * 7));
    if (ds < 1.3) { // caught again
      G.sfx('pick', pj.p, 0.5);
      if (own(o) && pj.it.b.proj === 'boomer' && !pj.opt.free) { const sl = o.inv.find(q => q.id === pj.it.id); if (sl) sl.ammo = Math.min(pj.it.ammo, sl.ammo + 1); else if (o.inv.length < 6 && !o.dead) { o.inv.push(It.slot(pj.it.id)); o.inv[o.inv.length - 1].ammo = 1; } }
      return true;
    }
    return pj.age > 3.5;
  };
  PU.bee = (pj, dt) => { pj.v.x += (Math.random() - 0.5) * 60 * dt; pj.v.y += (Math.random() - 0.5) * 60 * dt; pj.v.z += (Math.random() - 0.5) * 60 * dt; if (pj.age > 0.15) home(pj, dt, 6, 17); const sp = pj.v.length(); if (sp > 20) pj.v.multiplyScalar(20 / sp); return false; };
  PU.firework = (pj, dt) => { if (has(pj.it, 'homing') && pj.age > 0.12) home(pj, dt, 7, 30); pj.v.x += Math.sin(pj.age * 22) * 20 * dt; pj.v.y += Math.cos(pj.age * 19) * 20 * dt; G.fx.trail(pj.p, pj.it.col.getHex(), 0.3, 0.35); if (Math.random() < 0.5) G.fx.spark(pj.p, 1, 0xffe0a0, 3, 0.07); return false; };
  PU.acid = (pj) => { if (Math.random() < 0.8) { hex.setHSL(0.24 + Math.random() * 0.06, 0.9, 0.45); G.fx.N.spawn(pj.p.x, pj.p.y, pj.p.z, pj.v.x * 0.3, pj.v.y * 0.3, pj.v.z * 0.3, hex, 0.14 + pj.age * 0.35, 0.3, 6, 1, 0.4, 0.85); } return false; };
  PU.icicle = pj => { if (Math.random() < 0.7) G.fx.trail(pj.p, 0xbfefff, 0.22, 0.3); return false; };
  PU.bubble = (pj, dt) => { pj.v.multiplyScalar(1 - dt * 0.7); pj.v.y += dt * 1.2; if (G.fx.bubble && pj.p.distanceToSquared(G.camera.position) < 3600) pj.wob = Math.sin(pj.age * 9) * 0.03; pj.s = 0.3 * Math.min(1, pj.age * 5) + (pj.wob || 0); return false; };
  PU.vortex = (pj, dt) => {
    const R = (pj.it && pj.it.b.r) || 7; pj.hum = (pj.hum || 0) - dt; if (pj.hum <= 0) { pj.hum = 0.4; G.sfx('whoosh', pj.p, 0.4, 0.6); }
    for (let i = 0; i < 2; i++) { const a = pj.age * 14 + i * Math.PI + Math.random(), q = 0.5 + Math.random() * 1.4; G.fx.A.spawn(pj.p.x + Math.cos(a) * q, pj.p.y + (Math.random() - 0.5) * 1.5, pj.p.z + Math.sin(a) * q, -Math.sin(a) * 6, 0, Math.cos(a) * 6, pj.it.col, 0.3, 0.35, 0, 0, -0.3, 1); }
    around(pj.p, R, pj.owner, (q, ds) => { if (!q.rag && ds < R * 0.5) G.chars.ragdoll(q, 1.2); _v.subVectors(pj.p, q.pts[1]).normalize().multiplyScalar(dt * 46); if (q.rag) for (const u of q.pv) u.add(_v); else q.vel.addScaledVector(_v, 0.5); if (ds < 1.6) G.chars.damage(q, pj.it.dmg * dt, pj.owner); });
    G.phys.pull(pj.p, R, 40, dt); return false;
  };
  PD.icicle = (pj, p, t, o, it) => { G.fx.puff(p, 0xe4f8ff, 14, 0.3); G.fx.ring(p, 4, 0xbfefff, 0.35); G.sfx('glass', p, 0.6, 1.5); G.chars.areaHit(p, 3, it.dmg * 0.5, o, 5, false, true); freeze(p, 2.6, o, 1.8); mod(pj, p, t); };
  PD.bubble = (pj, p) => { G.sfx('pop', p, 0.4, 1.5); G.fx.sparkle(p, 0.3, 0xdff6ff, 6); };
  PD.firework = (pj, p, t, o, it) => { G.fx.explode(p, it.b.r && pj.type === it.b.proj ? it.b.r : 3, it.dmg, o, { color: it.col.getHex(), safe: pj.opt.safe }); G.fx.firework(p); mod(pj, p, t); };
  PD.vortex = (pj, p, t, o, it) => { G.fx.explode(p, 4, it.dmg, o, { color: it.col.getHex() }); mod(pj, p, t); };
  PD.globe = (pj, p, t, o, it) => { const R = it.b.r || 6; G.sfx('glass', p, 1); G.sfx('wind', p, 0.8); G.fx.ring(p, R, 0xdff6ff, 0.6); G.fx.puff(p, 0xffffff, 40, 0.3); G.chars.areaHit(p, R, it.dmg, o, 3, false, true); freeze(p, R, o, 3.2); mod(pj, p, t); for (let i = 1; i < 6; i++) It.after(i * 0.3, () => G.fx.sparkle(p, R * 0.5, 0xeafaff, 16)); };
  PD.stink = (pj, p, t, o, it) => { G.sfx('splash', p, 0.7, 0.7); G.fx.smoke(p, 10, 3, 0x8fa33a); G.fx.zone('poison', p, 5, 8, it.dmg, o); around(p, 7, o, q => { q.st.flee = Math.max(q.st.flee || 0, 5); q.st.poison = Math.max(q.st.poison || 0, 3); }); mod(pj, p, t); };
  PD.duck = (pj, p, t, o, it) => { G.sfx('cluck', p, 1.2, 1.6); G.fx.explode(p, it.b.r || 6, it.dmg, o, { color: 0xffe04a }); G.fx.confetti(p, 30, 9); mod(pj, p, t, 1.2); };
  PU.duck = pj => { const n = Math.floor(pj.age); if (n !== pj.qk) { pj.qk = n; G.sfx('cluck', pj.p, 0.8, 1.7 + n * 0.2); G.fx.ring(pj.p, 1, 0xffe04a, 0.25); } return false; };
  PD.bottle = (pj, p, t, o, it) => { G.sfx('glass', p, 0.8); G.fx.smoke(p, 6, 2, 0x4a5670); for (let i = 0; i < 3; i++) It.after(0.15 + i * 0.3, () => It.lightning(new V(p.x + (Math.random() - 0.5) * 5 * Math.min(1, i), p.y, p.z + (Math.random() - 0.5) * 5 * Math.min(1, i)), o, it.dmg)); mod(pj, p, t); };
  // what lands only once and then bursts
  for (const q of ['icicle', 'firework', 'globe', 'stink', 'bottle']) PX[q] = (pj, p, nrm, hc, t, dir) => { if (t && pj.type === 'icicle') hitChar(pj.owner, pj.it, t, p, dir, hc.i); PD[pj.type](pj, p, t, pj.owner, pj.it); return true; };

  It.GF.sonic = function (c, it, o, dir) {
    for (let i = 0; i < 3; i++) It.after(i * 0.07, () => G.fx.ring(_w.copy(o).addScaledVector(dir, 2 + i * 4), 3 + i * 2.5, it.col.getHex(), 0.35));
    for (let i = 0; i < 16; i++) G.fx.A.spawn(o.x, o.y, o.z, dir.x * 34 + (Math.random() - 0.5) * 12, dir.y * 34 + (Math.random() - 0.5) * 12, dir.z * 34 + (Math.random() - 0.5) * 12, it.col, 0.25, 0.4, 0, 1, 1.2, 0.6);
    let any = null;
    for (const t of G.chars.list) { if (t === c || t.removed || t.kind === 'remote') continue; _v.subVectors(t.pts[1], o); const ds = _v.length(); if (ds > it.b.rng || (ds > 1 && _v.dot(dir) / ds < 0.82)) continue; const f = 1 - ds / it.b.rng * 0.7; G.chars.damage(t, it.dmg * f, c); G.chars.push(t, _w.copy(dir).multiplyScalar(it.kb * f).setY(it.kb * 0.3 * f + 1), true, 1.6); t.st.stun = Math.max(t.st.stun || 0, 0.8); any = any || t; }
    const e = _v.copy(o).addScaledVector(dir, 6).clone(); G.phys.impulse(e, 8, 16, 4); G.world.breakGlass(e.x, e.y, e.z, 7);
    It.applyMod(it.m.k, it, c, any ? any.pts[1] : e, any, dir, 1);
  };

  // ---------- new gadgets ----------
  const fwd = (c, n) => new V(c.pos.x + Math.sin(c.yaw) * n, c.pos.y, c.pos.z + Math.cos(c.yaw) * n);
  X.rush = function (c, it, local, sp, dmg, kb) { // a short sprint that ploughs through people
    const fx = Math.sin(c.yaw), fz = Math.cos(c.yaw), hit = new Set(); if (local) { c.vel.x = fx * sp; c.vel.z = fz * sp; c.vel.y = Math.max(c.vel.y, 2.5); }
    G.sfx('whoosh', c.pos, 0.9, 1.3); const col = it.col.getHex();
    for (let i = 0; i < 8; i++) It.after(i * 0.04, () => {
      if (c.removed || c.dead) return; if (local && !c.rag && i < 6) { c.vel.x = fx * sp; c.vel.z = fz * sp; }
      for (const j of [1, 2, 8, 10]) G.fx.trail(c.pts[j], col, 0.4, 0.35);
      around(c.pts[1], 1.9 * c.scale, c, q => { if (hit.has(q)) return; hit.add(q); _v.set(fx, 0, fz); hitChar(c, Object.assign({}, it, { dmg, kb }), q, q.pts[1].clone(), _v.clone(), 1); G.sfx('punch', q.pts[1], 0.9); });
    });
  };
  It.GX.dash = (c, sl, o, dir, local, it) => { X.rush(c, it, local, 27, it.dmg, 14); };
  It.GX.totem = (c, sl, o, dir, local, it) => { It.deploy('totem', fwd(c, 1.6).setY(c.onGround ? c.pos.y : 0), c, it, { t: 18 }); G.sfx('click', c.pos, 1); };
  It.GX.freeze = (c, sl, o, dir, local, it, m) => { const p = c.pts[1].clone(); G.fx.ring(p, 15, 0xbfefff, 0.7); G.fx.whiteFlash(p.distanceTo(G.camera.position) < 20 ? 0.3 : 0); G.sfx('beep', p, 1, 0.5); G.sfx('wind', p, 0.7); freeze(p, 15, c, 3); around(p, 15, c, q => { G.fx.puff(q.pts[1], 0xdff6ff, 8); }); const t = G.chars.nearest(c.pos, 15, q => q !== c && !q.dead); if (t) m(t.pts[1], t); };
  It.GX.mines = (c, sl, o, dir, local, it) => { for (let i = -1; i < 2; i++) { const a = c.yaw + i * 0.7, p = new V(c.pos.x + Math.sin(a) * 2.2, c.onGround ? c.pos.y : 0, c.pos.z + Math.cos(a) * 2.2); It.deploy('mine', p, c, it, { t: 60, dmg: it.dmg }); } G.sfx('click', c.pos, 1, 0.8); };
  It.GX.clones = (c, sl, o, dir, local, it) => { for (let i = -1; i < 2; i++) { const a = c.yaw + i * 1.1; It.deploy('decoy', new V(c.pos.x + Math.sin(a) * 2, c.pos.y, c.pos.z + Math.cos(a) * 2), c, it, { t: 8 + i }); } G.fx.sparkle(c.pts[1], 1.5, it.col.getHex(), 30); G.sfx('pop', c.pos, 0.8, 0.7); };
  It.DB.totem = (g, add, q, ac) => { add(q.cy, 0x6a4a30, 0, 0, 0.3, 0, 0.22, 0.6, 0.22); add(q.cy, 0x8a6238, 0, 0, 0.8, 0, 0.26, 0.4, 0.26); add(q.cy, 0x6a4a30, 0, 0, 1.2, 0, 0.22, 0.4, 0.22); add(q.bx, ac, 0, 0, 1.2, 0, 0.8, 0.12, 0.14); add(q.sp, 0xfff4d0, 1, 0.09, 0.85, 0.22, 0.05, 0.06, 0.05); add(q.sp, 0xfff4d0, 1, -0.09, 0.85, 0.22, 0.05, 0.06, 0.05); g.userData.gem = add(q.sp, 0x7bff9a, 1, 0, 1.62, 0, 0.16, 0.16, 0.16); };
  It.DU.totem = (dp, dt) => {
    dp.mesh.userData.gem.position.y = 1.62 + Math.sin(G.time * 3) * 0.06; dp.cd -= dt; if (dp.cd > 0) return; dp.cd = 0.6; G.fx.ring(_v.copy(dp.p).setY(dp.p.y + 0.15), 6, 0x7bff9a, 0.6);
    for (const q of G.chars.list) if (!q.removed && !q.dead && q.kind !== 'remote' && q.team !== 'enemy' && q.pos.distanceTo(dp.p) < 6 && q.hp < q.maxHp) G.chars.heal(q, 5);
    const z = G.chars.nearest(dp.p, 6, q => q.team === 'enemy' && !q.dead); if (z && dp.it) It.applyMod(dp.it.m.k, dp.it, dp.owner, z.pts[1], z, null, 0.7);
  };
})(window.G);
