'use strict';
// Emotes: whole-body poses, sounds and particles on the beat, and the way people nearby react.
(function (G) {
  const C = G.chars, { L, arm, leg, shift, lean } = C.pose, sin = Math.sin, cos = Math.cos, abs = Math.abs, PI = Math.PI, V = THREE.Vector3;
  const BT = 0.5; // one beat: every dance shares it, so people who dance together move together
  const st = (t, a, b) => { const k = G.clamp((t - a) / (b - a), 0, 1); return k * k * (3 - 2 * k); };
  const hip = (x, y) => { for (const i of [2, 13, 14]) { L[i].x += x; L[i].y += y; } };
  const down = k => { for (let i = 0; i < 15; i++) if (i < 7 || i > 10) L[i].y -= k; }; // bend the knees
  const nod = (x, y, z) => { L[0].x += x; L[0].y += y; L[0].z += z; };
  const both = (ex, ey, ez, hx, hy, hz) => { arm(0, ex, ey, ez, hx, hy, hz); arm(1, ex, ey, ez, hx, hy, hz); };
  const step = (b, w) => { const s = sin(b * PI); for (let q = 0; q < 2; q++) { const u = Math.max(0, q ? s : -s); leg(q, 0.12 + w, 0.45 + u * 0.12, 0.05 + u * 0.16, 0.12 + w * 1.4, 0.08 + u * 0.16, u * 0.06); } };
  const crossed = (t, dt, per, off) => t >= (off || 0) && Math.floor((t - (off || 0)) / per) !== Math.floor((t - dt - (off || 0)) / per);
  const at = (t, dt, x) => t >= x && t - dt < x;

  // ---------- dance moves, four beats each ----------
  const MOVES = [
    b => { const s = sin(b * PI), u = abs(s); step(b, 0.03); hip(s * 0.09, 0); shift(s * 0.05, 0, 0); down(0.05 + u * 0.04); arm(0, 0.36, 1.25 + u * 0.12, 0.16, 0.26, 1.25 + s * 0.25, 0.4); arm(1, 0.36, 1.25 + u * 0.12, 0.16, 0.26, 1.25 - s * 0.25, 0.4); nod(s * 0.03, 0, u * 0.05); },
    b => { const s = sin(b * PI), u = abs(s); step(b, 0.08); down(0.08 - u * 0.06); hip(-s * 0.05, 0); both(0.36, 1.65, 0.04, 0.34 + s * 0.1, 1.98 + u * 0.06, 0.05); L[4].x += s * 0.14; L[6].x += s * 0.14; nod(s * 0.05, 0, 0); },
    b => { const s = Math.floor(b) % 2 ? 1 : -1, k = st(b % 1, 0, 0.35); leg(0, 0.2, 0.46, 0.08, 0.2 + (s > 0 ? 0.14 * k : 0), 0.08, 0); leg(1, 0.2, 0.46, 0.08, 0.2 + (s < 0 ? 0.14 * k : 0), 0.08, 0); down(0.09); hip(s * 0.08 * k, 0); shift(-s * 0.06 * k, 0, 0); const i = s > 0 ? 0 : 1; arm(i, 0.38, 1.6, 0.05, 0.3 + 0.28 * k, 1.5 + 0.48 * k, 0.1); arm(1 - i, 0.4, 1.2, -0.04, 0.2, 1.0, 0.1); nod(s * 0.06 * k, 0, 0.02); },
    b => { const s = sin(b * PI), r = b * PI; step(b, 0.05); down(0.1 + s * s * 0.05); const a = sin(r) * 0.16, d = cos(r) * 0.14; arm(0, 0.34, 1.22, 0.16, 0.1 + a, 1.32 + d, 0.36); arm(1, 0.34, 1.22, 0.16, 0.1 - a, 1.32 - d, 0.36); L[11].y += s * 0.04; L[12].y -= s * 0.04; hip(s * 0.06, 0); nod(0, 0, abs(s) * 0.07); }
  ];
  const loop = { loop: 1, full: 1 }, DANCE = { loop: 1, dance: 1 };
  const _p = new V(), HUE = new THREE.Color(), TEAR = new THREE.Color(0x8fd0ff), PINK = new THREE.Color(0xff6fae), ZED = new THREE.Color(0xa9c8ff);
  const foot = c => _p.copy(c.pos).setY(c.pos.y + 0.05);
  const snd = (c, n, v, p) => G.sfx(n, c === G.player ? null : c.pos, v, p);
  // a beat and coloured sparks; however many people dance, the beat is only played once
  let lastB = 0;
  const grooveFx = (c, t, dt) => {
    if (!crossed(t, dt, BT)) return; const n = Math.round(t / BT);
    HUE.setHSL((n * 0.13 + c.seed * 0.1) % 1, 0.9, 0.6); G.fx.sparkle(c.pts[0], 0.5 * c.scale, HUE.getHex(), 2);
    if (Math.abs(G.time - lastB) < BT * 0.7) return; lastB = G.time;
    snd(c, 'drum', 0.5); snd(c, n % 2 ? 'clap' : 'hat', 0.35);
    if (n % 4 === 0 && C.near(c.pos, 7, o => C.dancing(o)).length > 1) G.fx.ring(_p.copy(c.pos).setY(c.pos.y + 0.1), 3.5, HUE.getHex(), 0.6);
  };
  // robot arm positions: elbow height and reach, hand height and reach, for both arms
  const U = [1.48, 0.12, 1.78, 0.2], F = [1.3, 0.2, 1.32, 0.5], D = [1.22, 0.04, 0.92, 0.12], POSE = [[...U, ...F], [...F, ...F], [...F, ...U], [...D, ...U], [...D, ...D], [...F, ...D], [...U, ...U], [...U, ...D]];

  // [name, pose(time, whole-body turn, character), options]. The order is part of the network protocol: only add at the end.
  // d: seconds until it ends by itself, loop: goes on until stopped, full: uses the legs, so walking ends it. Everything else also works on the run.
  C.EMOTES = [
    ['Wave', t => { const k = st(t, 0, 0.25), s = sin(t * 10); arm(1, 0.36, 1.62, 0.05, 0.34 + s * 0.2, 1.98, 0.1); shift(-0.04 * k + s * 0.012, abs(sin(t * 5)) * 0.02, 0); nod(-0.05 * k, 0, 0.02); arm(0, 0.36, 1.2, 0.0, 0.3, 0.94, 0.1); }, { d: 2.6, re: 'wave' }],
    ['Dance', t => { const b = t / BT, m = Math.floor(b / 4) % 4; MOVES[m](b); return m; }, { ...DANCE, fx: grooveFx, re: 'dance' }],
    ['Disco', (t, q) => { const b = t / BT, n = Math.floor(b), k = st(b % 1, 0, 0.4), up = n % 2, sp = n % 8 === 7; if (up) { arm(1, 0.32, 1.62, 0.05, 0.3 + 0.3 * k, 1.1 + 0.9 * k, 0.12); arm(0, 0.42, 1.2, -0.05, 0.14, 1.0, 0.05); } else { arm(1, 0.3, 1.2, 0.2, -0.16 * k, 0.95, 0.3); arm(0, 0.42, 1.2, -0.05, 0.14, 1.0, 0.05); } hip((up ? 1 : -1) * 0.1 * k, 0); step(b, 0.06); down(0.06); shift((up ? -1 : 1) * 0.05 * k, 0, 0); if (sp) q.ry = st(b % 1, 0, 1) * 2 * PI; }, { ...DANCE, fx: grooveFx, re: 'dance' }],
    ['Clap', t => { const o = abs(sin(t * 9)), k = o * 0.22; both(0.32, 1.28, 0.2, 0.02 + k, 1.42 + o * 0.05, 0.38); shift(0, (1 - o) * 0.02, 0); nod(0, 0, 0.03 * (1 - o)); }, { d: 3.6, re: 'clap', fx: (c, t, dt) => { if (crossed(t, dt, PI / 9)) snd(c, 'clap', 0.5, 0.9 + Math.random() * 0.2); } }],
    ['Bow', t => { const k = st(t, 0, 0.4) * (1 - st(t, 1.3, 1.8)); lean(1.0 * k); arm(1, 0.3, 1.2, 0.15, 0.3 - 0.4 * k, 1.1 + 0.1 * k, 0.1 + 0.16 * k); arm(0, 0.34, 1.2, -0.1 * k, 0.3 + 0.2 * k, 1.0 + 0.3 * k, -0.2 * k); leg(1, 0.1, 0.45, 0.04, 0.12, 0.08, -0.22 * k); }, { d: 1.9, full: 1, re: 'bow' }],
    ['Salute', t => { const k = st(t, 0, 0.14) * (1 - st(t, 1.7, 1.95)); arm(1, 0.36 + 0.06 * k, 1.2 + 0.32 * k, 0.12 * k, G.lerp(0.25, 0.1, k), G.lerp(0.9, 1.8, k), 0.18 * k); arm(0, 0.27, 1.2, 0, 0.25, 0.88, 0); L[1].z += 0.03 * k; nod(0, 0.02 * k, 0); leg(0, 0.07, 0.45, 0.02, 0.07, 0.08, 0); leg(1, 0.07, 0.45 + 0.4 * (k - k * k), 0.02, 0.07, 0.08, 0); }, { d: 2, re: 'salute', fx: (c, t, dt) => { if (at(t, dt, 0.14)) snd(c, 'step', 0.6, 1.4); } }],
    ['Cheer', t => { const s = sin(t * 6.5), j = abs(s); down(0.1 * (1 - j)); shift(0, j * j * 0.28, 0, true); arm(0, 0.36, 1.66, 0, 0.36 + s * 0.12, 1.95 + j * 0.1, 0.08); arm(1, 0.36, 1.66, 0, 0.36 - s * 0.12, 1.95 + j * 0.1, 0.08); if (j > 0.3) { const q = j - 0.3; L[7].z += 0.17 * q; L[9].z += 0.17 * q; L[8].z -= 0.23 * q; L[10].z -= 0.23 * q; } }, { d: 3.4, re: 'cheer', fx: (c, t, dt) => { if (crossed(t, dt, PI / 6.5)) { snd(c, 'step', 0.5); G.fx.confetti(c.pts[0], 7, 3); if (Math.random() < 0.5) snd(c, 'whoo', 0.5, 0.9 + (c.seed % 1) * 0.5); } } }],
    ['Laugh', t => { const k = st(t, 0, 0.3), w = sin(t * 1.6), s = sin(t * 16) * 0.05; lean((w > 0 ? 0.5 : -0.28) * abs(w) * k + s); both(0.34, 1.14, 0.12, 0.08, 1.14, 0.26); nod(0, s * 0.4, 0); down(0.06 * k); if (w > 0.3) arm(1, 0.3, 1.0, 0.25, 0.14, 0.72, 0.34 + s); }, { d: 3.4, re: 'laugh', fx: (c, t, dt) => { if (crossed(t, dt, 0.2) && t % 1.2 < 0.85) snd(c, 'ha', 0.6, (0.8 + (c.seed % 1) * 0.6) * (1.15 - (t % 1.2) * 0.3)); } }],
    ['Cry', t => { const s = sin(t * 12) * 0.025, k = st(t, 0, 0.4); down(0.14 * k); lean(0.42 * k + sin(t * 2) * 0.06); both(0.3, 1.4, 0.2, 0.07, 1.7, 0.22); L[1].y += s; nod(s, s, 0); }, { d: 4.5, re: 'hug', fx: (c, t, dt) => { if (crossed(t, dt, 0.06) && Math.random() < 0.8) for (const s of [1, -1]) G.fx.N.spawn(c.pts[0].x, c.pts[0].y, c.pts[0].z, sin(c.yaw) * 1.6 + cos(c.yaw) * s * 1.4, 2 + Math.random(), cos(c.yaw) * 1.6 - sin(c.yaw) * s * 1.4, TEAR, 0.07, 0.7, 12, 0, 0, 0.8); if (crossed(t, dt, 0.55)) snd(c, 'sob', 0.5, 0.9 + (c.seed % 1) * 0.4); } }],
    ['Point', t => { const k = st(t, 0.1, 0.25), j = sin(Math.min(1, t / 0.5) * PI) * 0.06; arm(1, 0.28, 1.46, 0.28 * k, 0.16, 1.52, 0.1 + 0.55 * k + j); arm(0, 0.42, 1.2, -0.04, 0.16, 1.0, 0.06); shift(0, 0, 0.05 * k); leg(0, 0.1, 0.45, 0.14, 0.12, 0.08, 0.2 * k); }, { d: 2.4, re: 'look' }],
    ['Sit', t => { const k = st(t, 0, 0.45), w = sin(t * 1.8); hip(0, -0.66 * k); shift(0, -0.66 * k, -0.17 * k); for (const i of [2, 13, 14]) L[i].z -= 0.12 * k; leg(0, 0.14, 0.43 + 0.04 * k, 0.4 * k, 0.15, 0.08, 0.55 * k); leg(1, 0.14, 0.43 + (0.04 + w * 0.02) * k, 0.4 * k, 0.15, 0.08, 0.55 * k); arm(0, 0.36, 0.85, -0.2, 0.38, 0.12 + (1 - k) * 0.6, -0.35); arm(1, 0.3, 0.72, 0.16, 0.14, 0.52, 0.34); nod(sin(t * 0.7) * 0.03, 0, 0); }, loop],
    ['Flex', t => { const n = Math.floor(t / 0.9) % 3, k = st(t % 0.9, 0, 0.25), p = sin(t * 14) * 0.012; if (n === 0) both(0.5, 1.5, 0, 0.42 - 0.05 * k, 1.5 + 0.28 * k + p, 0.04); else if (n === 1) { both(0.44, 1.22, 0.14, 0.08, 1.08 + p, 0.32); lean(0.18 * k); } else { arm(1, 0.5, 1.52, 0, 0.4, 1.82 + p, 0.04); arm(0, 0.45, 1.68, 0, 0.66, 1.5 + 0.5 * k, 0.02); shift(-0.07 * k, 0, 0); } L[1].z += 0.05 * k; return n; }, { d: 3.6, re: 'cheer', fx: (c, t, dt) => { if (crossed(t, dt, 0.9, 0.2)) { G.fx.sparkle(c.pts[6], 0.15, 0xfff2b0, 6); snd(c, 'pop', 0.4, 0.8); } } }],
    ['Facepalm', t => { const k = st(t, 0.1, 0.3), s = sin(t * 5) * 0.03 * st(t, 0.5, 0.8); lean(0.26 * k); arm(1, 0.3, 1.45, 0.25, 0.03, 1.3 + 0.42 * k, 0.4 - 0.2 * k); arm(0, 0.36, 1.15, 0.12, 0.02, 1.16, 0.26); nod(s, -0.02 * k, 0.03 * k); }, { d: 2.4, fx: (c, t, dt) => { if (at(t, dt, 0.3)) snd(c, 'slap', 0.35); } }],
    ['Shrug', t => { const k = st(t, 0, 0.22) * (1 - st(t, 1.1, 1.4)); L[11].y += 0.09 * k; L[12].y += 0.09 * k; both(0.36, 1.16, 0.08, 0.3 + 0.22 * k, 0.95 + 0.34 * k, 0.1 + 0.22 * k); nod(0.06 * k, -0.02 * k, 0); hip(0.03 * k, 0); }, { d: 1.5 }],
    ['Robot', t => { const b = t / BT * 2, n = Math.floor(b), k = Math.min(1, (b % 1) * 5), m = n % 8, a = x => G.lerp(POSE[(m + 7) % 8][x], POSE[m][x], k); arm(0, 0.36, a(0), a(1), 0.3, a(2), a(3)); arm(1, 0.36, a(4), a(5), 0.3, a(6), a(7)); const x = (m % 4 < 2 ? 1 : -1) * 0.06; shift(x, 0, 0); hip(-x * 0.5, 0); nod((m % 2 ? 1 : -1) * 0.04 * k, 0, 0); leg(m % 2, 0.11, 0.5, 0.16, 0.11, 0.14, 0.05); }, { ...DANCE, re: 'dance', fx: (c, t, dt) => { if (crossed(t, dt, BT / 2)) snd(c, 'servo', 0.25, 0.8 + Math.random() * 0.6); grooveFx(c, t, dt); } }],
    ['Chicken', t => { const b = t / BT * 2, f = abs(sin(b * PI)); both(0.4 + f * 0.12, 1.32 + f * 0.14, -0.06, 0.16, 1.42, 0.06); nod(0, 0, f * 0.13); const s = sin(b * PI / 2); down(0.16 + f * 0.04); lean(0.18); hip(s * 0.08, 0); step(b / 2, 0.06); }, { ...DANCE, re: 'laugh', fx: (c, t, dt) => { if (crossed(t, dt, 1)) { snd(c, 'cluck', 0.5); G.fx.puff(c.pts[2], 0xffffff, 3, 0.12); } } }],
    ['Spin', (t, q) => { const v = Math.min(1, t / 0.8); q.ry = t < 0.8 ? t * t * 8.75 : 5.6 + (t - 0.8) * 14; const s = 1 - st(t, 1.4, 2) * 0.6; both(0.5 * s + 0.1, 1.46, 0, 0.75 * s, 1.46 + (1 - s) * 0.3, 0); leg(1, 0.08, 0.6, 0.18, 0.04, 0.34, 0); shift(0, 0.03 * v, 0); }, { d: 3.2, full: 1, re: 'clap', fx: (c, t, dt) => { if (crossed(t, dt, 0.45)) { snd(c, 'swing', 0.35); G.fx.dust(foot(c), 2, 0.5); } } }],
    ['Jumping jacks', t => { const o = (1 - cos(t * 8)) / 2, h = abs(sin(t * 8)) * 0.14; shift(0, h, 0, true); both(0.34 + o * 0.1, 1.2 + o * 0.42, 0.02, 0.3 + o * 0.12 + sin(o * PI) * 0.25, 0.9 + o * 1.12, 0.02); const y = 0.08 + h; leg(0, 0.12 + o * 0.12, 0.46 + h, 0.04, 0.1 + o * 0.28, y, 0); leg(1, 0.12 + o * 0.12, 0.46 + h, 0.04, 0.1 + o * 0.28, y, 0); }, { ...loop, fx: (c, t, dt) => { if (crossed(t, dt, PI / 8)) snd(c, 'step', 0.5); } }],
    ['Think', t => { const s = sin(t * 2.4); arm(1, 0.3, 1.28, 0.24, 0.04, 1.6 + s * 0.015, 0.2); arm(0, 0.32, 1.16, 0.16, -0.14, 1.22, 0.26); nod(0.05 + s * 0.02, 0, 0.01); hip(0.05, 0); leg(1, 0.14, 0.45, 0.06, 0.16, 0.08, 0.1); }, { d: 5 }],
    ['Taunt', t => { const b = sin(t * 9), k = st(t, 0, 0.2); lean(-0.14 * k); arm(1, 0.32, 1.42, 0.28, 0.2, 1.4 + b * 0.16, 0.52 - abs(b) * 0.1); arm(0, 0.42, 1.24, 0.06, 0.4, 1.45 - b * 0.08, 0.3); down(0.05 + abs(b) * 0.03); hip(b * 0.04, 0); nod(b * 0.03, 0, 0.04); }, { d: 2.8, re: 'taunt', fx: (c, t, dt) => { if (at(t, dt, 0.15)) snd(c, 'whoo', 0.8, 0.6); } }],
    ['Backflip', (t, q) => { const a = G.clamp((t - 0.22) / 0.62, 0, 1), h = 4 * a * (1 - a), cr = st(t, 0, 0.18) * (1 - st(t, 0.18, 0.28)) + st(t, 0.8, 0.88) * (1 - st(t, 0.9, 1.1)); down(0.3 * cr); q.cy = 1; q.rx = -2 * PI * G.lerp(a, st(a, 0, 1), 0.6); q.dy = h * 1.35; const tk = Math.min(1, h * 1.5); both(0.34, 1.2 + 0.4 * (1 - tk) * a, 0.1, 0.3, G.lerp(1.0 + 0.9 * st(t, 0.1, 0.25) * (1 - a), 0.75, tk), G.lerp(0.1, 0.36, tk)); if (tk > 0) for (let s = 0; s < 2; s++) leg(s, 0.12, G.lerp(0.45, 0.95, tk), G.lerp(0.05, 0.38, tk), 0.1, G.lerp(0.08, 0.62, tk), G.lerp(0, 0.2, tk)); }, { d: 1.15, full: 1, re: 'cheer', fx: (c, t, dt) => { if (at(t, dt, 0.22)) { snd(c, 'jump', 0.5); snd(c, 'swing', 0.5); } if (at(t, dt, 0.84)) { snd(c, 'land', 0.7); G.fx.dust(foot(c), 5, 0.8); if (c === G.player) G.fx.shake(0.12); } } }],
    ['Floss', t => { const b = t / BT * 2, sw = sin(b * PI) * 0.42, fr = Math.floor(b + 0.5) % 2 ? 1 : -1, z0 = cos(b * PI); hip(-sw * 0.28, 0); shift(sw * 0.06, 0, 0); for (const [e, h, i] of [[3, 4, 11], [5, 6, 12]]) { const d = i === 11 ? 1 : -1, z = d * fr * abs(z0) * 0.22 + 0.04; L[h].set(sw + d * 0.12, 0.98, z); L[e].set((L[i].x + L[h].x) / 2, 1.24, z * 0.7); } down(0.05); }, { ...DANCE, fx: grooveFx, re: 'dance' }],
    ['Breakdance', (t, q) => { const a = st(t, 0, 0.5), m = Math.floor(t / 2) % 2, o = sin(t * 7); q.cy = 0.94; q.rx = -1.5 * a; q.dy = -0.72 * a; q.ry = Math.max(0, t - 0.2) * 10; if (m) { both(0.4, 1.3, 0.12, 0.1, 1.25, 0.3); for (let s = 0; s < 2; s++) leg(s, 0.16, 0.95, 0.35, 0.08, 0.72, 0.4); } else { both(0.5, 1.5, -0.02, 0.75, 1.5, -0.04); leg(0, 0.28, 0.55, 0.26 + o * 0.1, 0.5, 0.35, 0.4 + o * 0.2); leg(1, 0.28, 0.55, 0.26 - o * 0.1, 0.5, 0.35, 0.4 - o * 0.2); } return m; }, { loop: 1, full: 1, dance: 1, re: 'cheer', fx: (c, t, dt) => { grooveFx(c, t, dt); if (crossed(t, dt, 0.4)) { G.fx.dust(foot(c), 1, 0.5); snd(c, 'swing', 0.2, 0.7); } } }],
    ['Air guitar', t => { const b = t / BT, s = sin(b * 4 * PI), n = sin(b * PI), big = b % 8 > 7; arm(0, 0.44, 1.2, 0.18, 0.52 - n * 0.06, 1.42, 0.3); if (big) { const k = (b % 8 - 7) * 2 * PI; arm(1, 0.36, 1.4 + cos(k) * 0.2, 0.1, 0.3 + sin(k) * 0.25, 1.3 + cos(k) * 0.6, 0.2); } else arm(1, 0.38, 1.2, 0.1, 0.06, 1.1 + s * 0.09, 0.3); down(0.08); lean(0.14 + abs(n) * 0.16); nod(0, -abs(n) * 0.03, abs(n) * 0.07); leg(0, 0.2, 0.45, 0.1, 0.24, 0.08, 0.12); leg(1, 0.2, 0.45, 0.04, 0.24, 0.08, -0.1); }, { ...DANCE, re: 'dance', fx: (c, t, dt) => { if (crossed(t, dt, BT / 2)) snd(c, 'strum', 0.45, [1, 1, 1.2, 1.335, 1, 1.335, 1.5, 1.2][Math.floor(t / BT) % 8]); grooveFx(c, t, dt); } }],
    ['Push-ups', (t, q) => { const k = st(t, 0, 0.35), dn = (1 - cos(Math.max(0, t - 0.35) * 5.5)) / 2, a = (1.2 + 0.22 * dn) * k; q.cy = 0.08; q.rx = a; const z = k < 0.6 ? 0.4 : Math.min(0.6, (1.4 * cos(a) - 0.02) / Math.max(0.5, sin(a))); both(0.44, 1.42, 0.05 + z * 0.4 - 0.1 * dn, 0.24, 1.46, z); nod(0, 0, 0.03); }, { ...loop, re: 'clap', fx: (c, t, dt) => { if (crossed(t, dt, 2 * PI / 5.5, 0.35 + PI / 5.5)) snd(c, 'sob', 0.3, 0.45); } }],
    ['Nap', (t, q) => { const k = st(t, 0, 0.7), br = sin(t * 1.5) * 0.02; q.cy = 0.08; q.rx = -1.52 * k; L[1].z += br; both(0.46, 1.72, -0.05, 0.1, 1.82, -0.12); leg(0, 0.12, 0.5, 0.2, 0.1, 0.2, 0.02); leg(1, 0.1, 0.45, 0.06, 0.14, 0.08, 0); }, { ...loop, fx: (c, t, dt) => { if (t > 1 && crossed(t, dt, 4.2, 1)) snd(c, 'snore', 0.5, 0.9 + (c.seed % 1) * 0.3); if (t > 1 && crossed(t, dt, 0.7)) G.fx.glint(c.pts[0], ZED); } }],
    ['Rage', t => { const b = t * 3.2, s = Math.floor(b) % 2, u = abs(sin(b * PI)), v = st(t, 1.5, 1.7); leg(s, 0.14, 0.45 + u * 0.28, 0.08 + u * 0.2, 0.14, 0.08 + u * 0.3, 0.04); lean(G.lerp(0.22, -0.28, v) + sin(t * 30) * 0.03); both(0.46, G.lerp(1.25, 1.6, v), 0.14 * (1 - v), G.lerp(0.34, 0.5, v), G.lerp(1.2, 1.9, v) + sin(t * 26) * 0.05, G.lerp(0.38, 0.05, v)); nod(sin(t * 34) * 0.02, 0, 0.03); }, { d: 2.6, full: 1, re: 'scared', fx: (c, t, dt) => { if (crossed(t, dt, 1 / 3.2)) { snd(c, 'land', 0.9); G.fx.dust(foot(c), 3, 0.7); if (c === G.player) G.fx.shake(0.1); } if (at(t, dt, 1.6)) { snd(c, 'roar', 1); G.fx.ring(foot(c), 5, 0xff6040, 0.5); } if (t > 1.5 && crossed(t, dt, 0.1)) G.fx.puff(c.pts[0], 0xd8d8d8, 1, 0.16); } }],
    ['Faint', t => { const k = st(t, 0, 0.6); arm(1, 0.36, 1.6, 0.12, 0.02, 1.8, 0.18); arm(0, 0.36, 1.2, 0, 0.36, 0.95, 0.02); shift(sin(t * 8) * 0.07 * k, 0, 0); lean(-0.3 * k * k); down(0.1 * k); }, { d: 0.95, re: 'help', end: c => { C.push(c, _p.set(-sin(c.yaw) * 2.4, 0.5, -cos(c.yaw) * 2.4), true, 4); } }],
    ['Blow a kiss', t => { const k = st(t, 0.5, 0.75); arm(1, 0.34, 1.45, 0.2 + 0.08 * k, 0.03 + 0.12 * k, 1.68 - 0.06 * k, 0.24 + 0.36 * k); arm(0, 0.42, 1.2, -0.04, 0.16, 1.0, 0.04); lean(0.12 * k); hip(0.07, 0); leg(1, 0.1, 0.46, 0.02, 0.1, 0.14, -0.14 * k); }, { d: 1.6, re: 'love', fx: (c, t, dt) => { if (at(t, dt, 0.55)) snd(c, 'kiss', 0.6); if (t > 0.6 && t < 1.2 && crossed(t, dt, 0.05)) { const h = c.pts[6], a = (Math.random() - 0.5) * 0.5 + c.yaw; G.fx.A.spawn(h.x, h.y, h.z, sin(a) * 4, 0.8 + Math.random(), cos(a) * 4, PINK, 0.3, 1.2, -0.4, 1, 0.05, 1); } } }],
    ['Beg', t => { const k = st(t, 0, 0.35), s = sin(t * 6); hip(0, -0.4 * k); shift(0, -0.4 * k, 0); for (let i = 0; i < 2; i++) leg(i, 0.12, 0.43 - 0.33 * k, 0.1 * k, 0.12, 0.08, -0.32 * k); both(0.26, 1.18 - 0.4 * k, 0.22, 0.02, 1.36 - 0.4 * k + s * 0.07, 0.36); nod(s * 0.03, 0, 0.05); }, { ...loop, re: 'look' }],
    ['Moonwalk', t => { const s = sin(t * 2.4); arm(1, 0.36, 1.4, 0.14, 0.06, 1.94, 0.16); arm(0, 0.36, 1.2, -0.04 + s * 0.06, 0.3, 0.92, s * 0.16); lean(0.1); nod(0, -0.02, 0.05); }, { ...DANCE, re: 'cheer', slide: 2.3, fx: grooveFx }]
  ];

  const E = C.EMOTES, NONE = {}, opt = i => (i >= 0 && E[i] && E[i][2]) || NONE; C.emoteOpt = opt;
  const idx = C.emoteId = n => E.findIndex(e => e[0] === n);
  C.dancing = c => !c.dead && !c.rag && (c.st.dance > 0 || !!opt(c.emote).dance);

  C.startEmote = function (c, i) {
    if (c.rag || c.dead || c.climb || c.car || c.hold || !E[i]) return; c.act = null; c.emote = i; c.emoteT = G.time;
    if (opt(i).dance) { // fall in with whoever is already dancing: copy their place in the routine
      const o = C.nearest(c.pos, 12, o => o !== c && C.dancing(o)); if (o) { const p = o.emote === i ? 8 : 4, e = G.time - o.emoteT; c.emoteT = G.time - (((e % p) + p) % p); }
    }
    if (c.team === 'player') C.social(c, i);
  };

  // ---------- people nearby answer ----------
  const ANSWER = { wave: ['Wave'], clap: ['Clap', 'Cheer'], bow: ['Bow'], salute: ['Salute'], cheer: ['Cheer', 'Clap', 'Cheer'], laugh: ['Laugh'], love: ['Cheer', 'Blow a kiss', 'Laugh'], taunt: ['Laugh', 'Facepalm', 'Shrug'], hug: ['Shrug', 'Think'], help: ['Facepalm', 'Think'], look: ['Think', 'Shrug'] };
  C.social = function (c, i) {
    const re = opt(i).re; if (!re) return;
    for (const o of C.list) {
      if (o === c || o.removed || o.dead || o.rag || o.kind !== 'npc' || o.car) continue; const d = o.pos.distanceTo(c.pos);
      if (o.team === 'neutral') {
        if (d > (re === 'scared' ? 9 : 14) || o.scared > 0) continue;
        if (re === 'scared') { o.scared = 2.5; o.from0 = c.pos.clone(); if (Math.random() < 0.4) G.sfx('scream', o.pos, 0.4, 1 + (o.seed % 1) * 0.4); }
        else if (d < 6 || Math.random() < 0.65) o.react = { t: 0.25 + Math.random() * 0.9 + d * 0.04, to: c, i: re === 'dance' ? i : idx(G.pick(ANSWER[re])), dance: re === 'dance' };
      } else if (o.team === 'enemy' && !o.T.ghost) {
        if (re === 'taunt' && d < 26) { o.ai.target = c; o.ai.mad = 4; if (o.scale < 2) o.st.fast = Math.max(o.st.fast, 1.2); if (Math.random() < 0.3) G.sfx('growl', o.pos, 0.8); } // they forget everyone else and come for you
        else if (opt(i).dance && d < 9 && o.T.z && o.scale < 2 && !(o.danceCd > G.time) && Math.random() < 0.35) { o.danceCd = G.time + 14; o.st.dance = 2.5 + Math.random() * 2; } // some zombies cannot help themselves
      }
    }
  };
  // returns true while a bystander is busy answering
  C.reacting = function (c, dt) {
    const r = c.react; if (!r) return false;
    if (c.scared > 0 || r.to.removed || r.to.pos.distanceToSquared(c.pos) > 500) { c.react = null; c.emote = -1; return false; }
    c.lookAt = r.to; const d = Math.atan2(r.to.pos.x - c.pos.x, r.to.pos.z - c.pos.z) - c.yaw; c.yaw += Math.atan2(sin(d), cos(d)) * Math.min(1, dt * 7);
    r.t -= dt; if (c.act) return true;
    if (!r.on) { if (r.t <= 0) { r.on = true; C.startEmote(c, r.i); r.t = r.dance ? 1e9 : (opt(r.i).d || 3); } }
    else if (r.dance ? !C.dancing(r.to) : c.emote < 0 || r.t <= 0) { c.emote = -1; c.react = r.dance && Math.random() < 0.6 ? { t: 0.2 + Math.random() * 0.4, to: r.to, i: idx(Math.random() < 0.5 ? 'Clap' : 'Cheer') } : null; }
    return true;
  };

  // once per frame for everyone who can move
  C.emoteStep = function (c, dt) {
    const i = c.st.dance > 0 ? 1 : c.emote; if (i < 0 || c.act || c.rag || c.dead) return; const o = opt(i), t = G.time - c.emoteT;
    if (o.fx && c.pos.distanceToSquared(G.camera.position) < 1600) o.fx(c, t, dt);
    if (c.kind === 'remote') return;
    if (o.d && t > o.d && c.team !== 'decoy' && !(c.st.dance > 0)) { c.emote = -1; if (o.end) o.end(c); return; }
    if (c === G.player && o.dance) { // dancing in company heals a little
      const n = C.near(c.pos, 8, x => x !== c && C.dancing(x)).length; if (n && c.hp < c.maxHp) c.hp = Math.min(c.maxHp, c.hp + Math.min(8, n * 2.5) * dt);
      if (n && !c.partied) { c.partied = true; G.ui.feed('Dance party! Dancing together heals you'); }
    }
  };
})(window.G);
