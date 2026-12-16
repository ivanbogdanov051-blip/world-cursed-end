'use strict';
(function (G) {
  const V = THREE.Vector3, Col = THREE.Color;
  const C = G.chars = { list: [], byId: new Map(), seq: 1 };
  // 0 head 1 chest 2 pelvis 3 lElbow 4 lHand 5 rElbow 6 rHand 7 lKnee 8 lFoot 9 rKnee 10 rFoot 11 lShoulder 12 rShoulder 13 lHip 14 rHip  (local +x = left, +z = forward)
  // same proportions as the box person in the jetpack game: 0.48 m chest, 0.36 m cube head, two-part limbs
  const REST = [[0, 1.78, 0.01], [0, 1.42, 0], [0, 0.94, 0], [0.325, 1.2, 0], [0.325, 0.88, 0.02], [-0.325, 1.2, 0], [-0.325, 0.88, 0.02], [0.1, 0.43, 0.01], [0.1, 0.08, 0], [-0.1, 0.43, 0.01], [-0.1, 0.08, 0], [0.325, 1.51, 0], [-0.325, 1.51, 0], [0.1, 0.84, 0], [-0.1, 0.84, 0]];
  const UA = 0.31, FA = 0.32, TH = 0.41, SH = 0.35;
  const NP = 15;
  const PAIRS = [[1, 0], [11, 3], [3, 4], [12, 5], [5, 6], [13, 7], [7, 8], [14, 9], [9, 10], [1, 11], [1, 12], [11, 12], [2, 13], [2, 14], [13, 14], [1, 2], [11, 13], [12, 14], [11, 14], [12, 13], [0, 11], [0, 12], [1, 13], [1, 14]];
  const CONS = PAIRS.map(([a, b]) => [a, b, Math.hypot(REST[a][0] - REST[b][0], REST[a][1] - REST[b][1], REST[a][2] - REST[b][2])]);
  const PR = [0.17, 0.2, 0.2, 0.08, 0.08, 0.08, 0.08, 0.1, 0.09, 0.1, 0.09, 0.1, 0.1, 0.1, 0.1];
  const LIM = [[0, 2, 0.6], [11, 4, 0.24], [12, 6, 0.24], [13, 8, 0.3], [14, 10, 0.3], [4, 2, 0.26], [6, 2, 0.26], [7, 9, 0.17], [8, 10, 0.18], [7, 1, 0.55], [9, 1, 0.55], [3, 2, 0.3], [5, 2, 0.3], [4, 0, 0.26], [6, 0, 0.26]];
  const HINGE = [[13, 7, 8, 1], [14, 9, 10, 1], [11, 3, 4, -1], [12, 5, 6, -1]];
  C.REST = REST;
  const _v = new V(), _v2 = new V(), _v3 = new V(), _q = new THREE.Quaternion(), _m = new THREE.Matrix4(), _s = new V();
  const WHITE = new Col(0xffffff), ICE = new Col(0x9fdcff), BURN = new Col(0xff5a1a), TOX = new Col(0x7cff3a), GOLD = new Col(0xffd447);

  const TYPES = C.TYPES = {
    zombie: { team: 'enemy', hp: 70, spd: 4.6, dmg: 9, range: 1.35, cd: 1.1, skin: [0x6f8f5a, 0x7d9a62, 0x5e7d52, 0x8a9a6a], eye: 0xff3020, z: 1 },
    runner: { team: 'enemy', hp: 45, spd: 10.2, dmg: 7, range: 1.35, cd: 0.8, skin: [0x8aa070, 0x9aab7a], eye: 0xffe040, z: 1 },
    brute: { team: 'enemy', hp: 450, spd: 5, dmg: 26, range: 1.4, cd: 1.6, scale: 1.75, skin: [0x5a7048], eye: 0xff6020, z: 1, kb: 12 },
    ghost: { team: 'enemy', hp: 50, spd: 7.5, dmg: 8, range: 1.35, cd: 1, ghost: 1, skin: [0xcfe3ff], shirt: 0xe6f0ff, pants: 0xcfe3ff, eye: 0x40e0ff, z: 1 },
    goblin: { team: 'enemy', hp: 28, spd: 10.8, dmg: 6, range: 1.3, cd: 0.7, scale: 0.55, skin: [0x7aa83a], eye: 0xffd000, z: 1 },
    titan: { team: 'enemy', hp: 2400, spd: 4.2, dmg: 45, range: 1.2, cd: 2.6, scale: 4.2, skin: [0x4d6040], eye: 0xff2000, atk: 'stomp', z: 1, kb: 20 },
    robot: { team: 'enemy', hp: 110, spd: 6, gun: 1, rate: 1.3, dmg: 7, skin: [0x9aa3ab], shirt: 0x8b949c, pants: 0x2e3338, eye: 0xff2a2a, spread: 0.05, held: 3 },
    clone: { team: 'enemy', hp: 100, spd: 8.5, gun: 1, rate: 1.6, dmg: 6, spread: 0.06, held: 0 },
    ally: { team: 'ally', hp: 180, spd: 9, gun: 1, rate: 2.4, dmg: 18, spread: 0.03, skin: [0xc68e6a, 0x8d5a3b, 0xe8c4a2], shirt: 0x2fae5a, pants: 0x2f3a2c, eye: 0x111111, held: 3 },
    civilian: { team: 'neutral', hp: 50, spd: 2.6, skin: [0xc68e6a, 0x8d5a3b, 0xe8c4a2, 0x6b4430, 0xf0d0b0], eye: 0x111111 },
    decoy: { team: 'decoy', hp: 250, spd: 0, still: 1, eye: 0x111111 }
  };
  const DULL = [0x5b4a3e, 0x3e4a5b, 0x5b3e44, 0x4a5b3e, 0x6b6b6b, 0x3a3a3a, 0x7a5a3a, 0x2f4f5f];
  const BRIGHT = [0xd63c3c, 0x2f7de1, 0xf2c14e, 0x3cb371, 0xe07b39, 0x8e5bd6, 0xe85d9f, 0x2bb3b3, 0xf4f1de, 0x222222];

  C.initRender = function () {
    if (C.boxM) return;
    const cap = 150;
    const box = new THREE.BoxGeometry(1, 1, 1);
    C.boxM = G.mkInst(roundBox(0.07), new THREE.MeshStandardMaterial({ roughness: 0.48, metalness: 0.04 }), cap * 15, true);
    C.eyeM = G.mkInst(box, new THREE.MeshBasicMaterial({ color: 0xffffff }), cap * 2, false);
    for (const m of [C.boxM, C.eyeM]) G.scene.add(m);
  };
  // unit cube with softened edges
  function roundBox(r) {
    const g = new THREE.BoxGeometry(1, 1, 1, 3, 3, 3), p = g.attributes.position, n = g.attributes.normal, h = 0.5 - r, v = new V(), c = new V();
    for (let i = 0; i < p.count; i++) {
      v.fromBufferAttribute(p, i); for (const k of ['x', 'y', 'z']) if (Math.abs(v[k]) < 0.4) v[k] = Math.sign(v[k]) * h;
      c.set(G.clamp(v.x, -h, h), G.clamp(v.y, -h, h), G.clamp(v.z, -h, h)); v.sub(c);
      const nn = v.lengthSq() > 1e-9 ? v.normalize() : new V().fromBufferAttribute(n, i);
      n.setXYZ(i, nn.x, nn.y, nn.z); p.setXYZ(i, c.x + nn.x * r, c.y + nn.y * r, c.z + nn.z * r);
    }
    return g;
  }
  C.clear = function () {
    for (const c of C.list) if (c.model) G.scene.remove(c.model);
    C.list.length = 0; C.byId.clear();
  };

  const f2 = (c, k) => c.clone().lerp(WHITE, k);
  C.create = function (o) {
    const T = TYPES[o.type] || {};
    const c = {
      id: o.id || ('n' + (C.seq++)), kind: o.kind || 'npc', type: o.type || o.kind, team: o.team || T.team || 'neutral', name: o.name || '',
      pos: o.pos.clone(), vel: new V(), yaw: o.yaw || 0, yawOff: 0, pitch: 0,
      base: o.scale || T.scale || 1, scale: o.scale || T.scale || 1,
      hp: o.hp || T.hp || C.HP, maxHp: o.hp || T.hp || C.HP, speed: o.speed || T.spd || 4.6,
      pts: REST.map(() => new V()), pv: REST.map(() => new V()), old: REST.map(() => new V()), from: REST.map(() => new V()),
      rag: false, ragT: 0, ragMin: 2, blend: 0, onGround: true, air: 0,
      anim: { phase: Math.random() * 6, spd: 0 }, tiltX: 0, tiltZ: 0, sq: 0, sqv: 0, hy: 0, hp2: 0, fl: new V(), flv: new V(), emote: -1, emoteT: 0, act: null,
      st: { burn: 0, frozen: 0, poison: 0, glue: 0, shrink: 0, grow: 0, invis: 0, shield: 0, dance: 0, flee: 0, stun: 0, lowgrav: 0, spring: 0, fast: 0 },
      wish: new V(), wantSpeed: 0, wantJump: false, jumpHeld: false,
      ai: { retarget: 0, target: null, cd: Math.random(), wt: 0, wdir: Math.random() * 6, stuckT: 0, side: 1, sideT: 0, strafe: Math.random() < 0.5 ? 1 : -1, lastPos: new V() },
      dead: false, deadT: 0, flash: 0, hold: null, heldBy: null, held: o.held != null ? o.held : (T.held != null ? T.held : null), aim: false,
      seed: Math.random() * 100, T, inv: [], sel: 0, removed: false, hitBy: new Map()
    };
    const pick = a => Array.isArray(a) ? a[Math.floor(Math.random() * a.length)] : a;
    const cols = o.colors || {};
    // everyone is one colour, with darker hands and feet
    const base = new Col(cols.shirt != null ? cols.shirt : T.shirt != null ? T.shirt : pick(T.z ? T.skin : BRIGHT));
    const tone = f => base.clone().multiplyScalar(f);
    c.col = [base.clone(), base, base.clone(), tone(0.5), tone(0.5), new Col(cols.eye != null ? cols.eye : T.eye != null ? T.eye : 0x15171a)];
    c.tc = c.col.map(x => x.clone());
    setPoseNow(c);
    C.list.push(c); C.byId.set(c.id, c);
    return c;
  };
  C.spawn = function (type, pos, o) {
    o = o || {}; o.type = type; o.pos = pos; o.kind = 'npc';
    if (type === 'clone' && G.player) o.colors = { skin: G.player.col[0].getHex(), shirt: G.player.col[1].getHex(), pants: G.player.col[2].getHex(), hair: G.player.col[4].getHex(), eye: 0xff2020 };
    const c = C.create(o);
    if (type === 'ghost') { c.pos.y = 2; }
    return c;
  };
  C.count = team => { let n = 0; for (const c of C.list) if (c.team === team && !c.dead) n++; return n; };
  C.remove = function (c) {
    if (c.car) { c.car.pilot = null; c.car.inp = null; c.car = null; }
    c.removed = true; const i = C.list.indexOf(c); if (i >= 0) C.list.splice(i, 1); C.byId.delete(c.id);
    if (c.model) { G.scene.remove(c.model); c.model = null; }
    if (c.hold) { if (c.hold.heldBy === c) c.hold.heldBy = null; c.hold = null; }
    if (c.heldBy && c.heldBy.hold === c) c.heldBy.hold = null;
  };

  // ---------------- poses ----------------
  const L = REST.map(a => new V());
  const UPPER = [0, 1, 3, 4, 5, 6, 11, 12];
  // poses were drawn around a narrow shoulder, so shift them onto the real one; solveLimbs() then fixes the bone lengths
  function arm(side, ex, ey, ez, hx, hy, hz) { const s = side ? -1 : 1, e = side ? 5 : 3, h = side ? 6 : 4, w = G.clamp(hx / 0.25, -1, 1); L[e].set((ex + 0.11) * s, ey + 0.1, ez); L[h].set((hx + 0.11 * w) * s, hy + 0.1, hz); }
  function swingArm(side, th, bend, out) { const s = side ? -1 : 1, e = side ? 5 : 3, h = side ? 6 : 4, r = L[side ? 12 : 11]; L[e].set(r.x + out * s, r.y - UA * Math.cos(th), r.z + UA * Math.sin(th)); L[h].set(L[e].x - s * 0.05 * bend, L[e].y - FA * Math.cos(th + bend), L[e].z + FA * Math.sin(th + bend)); }
  const _d = new V(), _p2 = new V();
  function ik(a, m, b, l1, l2, pz) {
    _d.subVectors(L[b], L[a]); let d = _d.length(); if (d < 1e-4) { _d.set(0, -1, 0); d = 0.3; } else _d.divideScalar(d);
    d = G.clamp(d, 0.16, l1 + l2 - 0.002);
    const x = (l1 * l1 - l2 * l2 + d * d) / (2 * d), h = Math.sqrt(Math.max(0, l1 * l1 - x * x));
    _p2.subVectors(L[m], L[a]); _p2.z += pz; _p2.addScaledVector(_d, -_p2.dot(_d)); if (_p2.lengthSq() < 1e-6) _p2.set(0, 0, Math.sign(pz)); _p2.normalize();
    L[m].copy(L[a]).addScaledVector(_d, x).addScaledVector(_p2, h); L[b].copy(L[a]).addScaledVector(_d, d);
  }
  function solveLimbs() { ik(11, 3, 4, UA, FA, -0.06); ik(12, 5, 6, UA, FA, -0.06); ik(13, 7, 8, TH, SH, 0.12); ik(14, 9, 10, TH, SH, 0.12); }
  function leg(side, kx, ky, kz, fx, fy, fz) { const s = side ? -1 : 1, k = side ? 9 : 7, f = side ? 10 : 8; L[k].set(kx * s, ky, kz); L[f].set(fx * s, fy, fz); }
  function shift(dx, dy, dz, all) { const idx = all ? null : UPPER; if (all) for (const p of L) { p.x += dx; p.y += dy; p.z += dz; } else for (const i of idx) { L[i].x += dx; L[i].y += dy; L[i].z += dz; } }
  function lean(a) { const cs = Math.cos(a), sn = Math.sin(a); for (const i of UPPER) { const dy = L[i].y - 0.98, dz = L[i].z; L[i].z = dz * cs + dy * sn; L[i].y = 0.98 + dy * cs - dz * sn; } }
  function pitchArms(a) { const cs = Math.cos(a), sn = Math.sin(a); for (const i of [3, 4, 5, 6]) { const dy = L[i].y - 1.5, dz = L[i].z; L[i].y = 1.5 + dy * cs + dz * sn; L[i].z = dz * cs - dy * sn; } }
  const env = k => k < 0.4 ? k / 0.4 : Math.max(0, 1 - (k - 0.4) / 0.6);
  C.pose = { L, arm, leg, shift, lean }; // emotes.js draws with these
  const SW = [[3, 5], [4, 6], [7, 9], [8, 10], [11, 12], [13, 14]];
  function mirror() { for (const p of L) p.x = -p.x; for (const [a, b] of SW) { const p = L[a]; L[a] = L[b]; L[b] = p; } }
  const sink = k => { for (let i = 0; i < 15; i++) if (i < 7 || i > 10) L[i].y -= k; }; // knees bend, feet stay
  // a hit: wind up, snap out to full reach at time w, then recover
  const snap = (k, w) => k < w * 0.45 ? -0.35 * Math.sin(k / (w * 0.45) * 1.5708) : k < w ? G.lerp(-0.35, 1, Math.pow((k - w * 0.45) / (w * 0.55), 1.6)) : 1 - Math.pow(G.clamp((k - w - 0.08) / (0.92 - w), 0, 1), 1.5);
  const mid = (c, lo, hi) => { const o = c.act && c.act.to; return o ? G.clamp(Math.hypot(o.pos.x - c.pos.x, o.pos.z - c.pos.z) / 2 / c.scale, lo, hi) : hi; }; // where two people meet in the middle
  // Moves: d duration, h hit time, r range, gap: distance to stand at. ui: shown in the moves menu, pal: the other person takes part, round: hits all around, alt: left and right take turns.
  const ACTS = C.ACTS = {
    kick: { n: 'Kick', d: 0.55, h: 0.2, r: 1.8, ui: 1, gap: 1.05, p: k => { const e = snap(k, 0.38), u = Math.max(0, e); leg(1, 0.12, 0.5 + 0.4 * u, e > 0 ? 0.42 * e : 0.1 * e, 0.08, 0.1 + 0.95 * u, e > 0 ? 0.9 * e : 0.7 * e); lean(-0.34 * e); L[2].z += 0.1 * u; arm(0, 0.36, 1.3, 0.12, 0.34, 1.35, 0.1 + 0.3 * u); arm(1, 0.42, 1.25, -0.12, 0.5, 1.1, -0.2 * u); } },
    dropkick: { d: 0.7, h: 0.12, r: 2.4, gap: 1, p: (k, c, q) => { const e = env(Math.min(1, k * 1.3)); q.cy = 1; q.rx = -1.1 * e; for (let s = 0; s < 2; s++) leg(s, 0.1, 0.5, 0.15 * (1 - e) + 0.05, 0.1, 0.08, 0.05); arm(0, 0.5, 1.5, 0, 0.6, 1.4, 0); arm(1, 0.5, 1.5, 0, 0.6, 1.4, 0); } },
    spinkick: { n: 'Spin kick', d: 0.7, h: 0.28, r: 2.1, ui: 1, round: 1, p: (k, c, q) => { const e = Math.sin(Math.min(1, k * 1.15) * Math.PI); q.ry = 6.2832 * (k * k * (3 - 2 * k)); leg(1, 0.3 * e + 0.1, 0.5 + 0.4 * e, 0.2 * e, 0.1 + 0.75 * e, 0.08 + 0.95 * e, 0.12 * e); shift(0.14 * e, 0.05 * e, 0); arm(0, 0.46, 1.4, 0, 0.62, 1.35, 0); arm(1, 0.42, 1.3, 0.1, 0.2, 1.3, 0.3); } },
    push: { n: 'Push', d: 0.45, h: 0.17, r: 1.7, ui: 1, gap: 0.95, p: k => { const e = snap(k, 0.38), u = Math.max(0, e), z = 0.28 + 0.36 * e; arm(0, 0.32, 1.32, z * 0.5, 0.2, 1.4, z); arm(1, 0.32, 1.32, z * 0.5, 0.2, 1.4, z); lean(0.28 * e); leg(0, 0.1, 0.45, 0.12, 0.12, 0.08, 0.26 * u); leg(1, 0.1, 0.45, 0.02, 0.12, 0.08, -0.24 * u); } },
    hold: { n: 'Hold / throw', d: 0.3, h: 0.1, r: 1.9, ui: 1, p: k => { } },
    slam: { n: 'Body slam', d: 0.75, h: 0.26, r: 1.8, ui: 1, gap: 0.75, p: k => { const u = Math.min(1, k / 0.34), o = G.clamp((k - 0.34) / 0.3, 0, 1), r = G.clamp((k - 0.75) / 0.25, 0, 1); for (let i = 0; i < 2; i++) arm(i, 0.34, 1.2 + 0.4 * o, 0.3, 0.22, 1.1 + 0.85 * o * (1 - r * 0.8), 0.5 - 0.35 * o); sink(0.2 * u * (1 - o)); lean(G.lerp(0.5 * u, -0.75, o) * (1 - r)); } },
    slap: { n: 'Slap', d: 0.4, h: 0.15, r: 1.6, ui: 1, gap: 0.85, alt: 1, p: k => { const w = G.clamp((k - 0.15) / 0.45, 0, 1), e = w * w * (3 - 2 * w); arm(1, 0.42, 1.5, 0.2, G.lerp(0.72, -0.3, e), G.lerp(1.62, 1.55, e), G.lerp(0.1, 0.5, Math.sin(Math.min(1, e * 1.2) * 1.57))); L[12].z += 0.14 * (e - 0.4); L[11].z -= 0.14 * (e - 0.4); L[0].x += 0.03 * e; } },
    uppercut: { n: 'Uppercut', d: 0.55, h: 0.24, r: 1.6, ui: 1, gap: 0.8, alt: 1, p: k => { const e = snap(k, 0.44), u = Math.max(0, e), w = Math.max(0, -e) * 2.8; sink(w * 0.2 - u * 0.04); arm(1, 0.34, 1.12 + 0.42 * u - w * 0.2, 0.18 + 0.12 * u, 0.12, 0.95 + 1.0 * u - w * 0.2, 0.3 + 0.14 * u); arm(0, 0.36, 1.25, 0.14, 0.18, 1.45, 0.3); lean(-0.16 * e); L[12].z += 0.1 * u; } },
    headbutt: { n: 'Headbutt', d: 0.5, h: 0.22, r: 1.5, ui: 1, gap: 0.72, p: k => { const e = snap(k, 0.44); arm(0, 0.4, 1.2, 0.1, 0.36, 1.1, 0.3); arm(1, 0.4, 1.2, 0.1, 0.36, 1.1, 0.3); lean(0.7 * e); L[0].z += 0.1 * e; } },
    trip: { n: 'Trip', d: 0.5, h: 0.2, r: 1.7, ui: 1, gap: 1, alt: 1, p: k => { const e = env(k), w = G.clamp(k / 0.7, 0, 1); sink(0.3 * e); leg(1, 0.25, 0.35, 0.3 * e, G.lerp(0.5, -0.2, w) * e + 0.1, 0.1, 0.75 * e); arm(0, 0.46, 1.1, -0.05, 0.6, 1.0, 0); lean(0.15 * e); } },
    tackle: { n: 'Tackle', d: 0.7, h: 0.12, r: 2.2, ui: 1, p: (k, c, q) => { const e = Math.min(1, k * 4); q.cy = 0.9; q.rx = 0.75 * e; arm(0, 0.3, 1.45, 0.3, 0.2, 1.6, 0.5); arm(1, 0.3, 1.45, 0.3, 0.2, 1.6, 0.5); leg(0, 0.1, 0.48, -0.02, 0.12, 0.2, -0.22); leg(1, 0.1, 0.5, 0.05, 0.1, 0.1, -0.06); } },
    scare: { n: 'Scare', d: 0.8, h: 0.2, r: 0, ui: 1, round: 1, p: k => { const e = snap(k, 0.28), u = Math.max(0, e); sink(Math.max(0, -e) * 0.5); for (let i = 0; i < 2; i++) arm(i, 0.45, 1.45 + 0.15 * u, 0.15, 0.42, 1.5 + 0.4 * u, 0.1 + 0.28 * u); lean(0.2 * e); L[0].x += Math.sin(k * 60) * 0.02; } },
    hug: { n: 'Hug', d: 1.5, h: 0.4, r: 1.7, ui: 1, pal: 1, gap: 0.62, then: 'Cheer', p: k => { const e = env(Math.min(1, k * 1.1)), o = Math.min(1, k * 5), s = Math.sin(k * 14) * 0.04 * e; arm(0, 0.42, 1.36, 0.3, G.lerp(0.6, -0.06, e), 1.34, 0.28 + 0.26 * o); arm(1, 0.42, 1.28, 0.3, G.lerp(0.6, -0.02, e), 1.2, 0.28 + 0.26 * o); lean(0.12 * e); L[0].x += 0.09 * e; shift(s, 0, 0); L[2].x += s * 0.5; } },
    highfive: { n: 'High five', d: 0.85, h: 0.34, r: 2, ui: 1, pal: 1, gap: 0.95, then: 'Cheer', p: (k, c) => { const e = snap(k, 0.4), u = Math.max(0, e), z = mid(c, 0.34, 0.5); arm(1, 0.3, 1.66, 0.1 * u, G.lerp(0.3, 0.0, u), 1.75 + 0.22 * u, z * u - 0.15 * (1 - u)); L[12].z += 0.1 * u; sink(-0.04 * u); lean(0.08 * e); } },
    fist: { n: 'Fist bump', d: 0.8, h: 0.32, r: 2, ui: 1, pal: 1, gap: 1.05, then: 'Salute', p: (k, c) => { const e = snap(k, 0.4), u = Math.max(0, e), z = mid(c, 0.36, 0.56) - 0.06; arm(1, 0.3, 1.3, 0.15, G.lerp(0.25, 0.0, u), 1.36, G.lerp(0.16, z, u)); if (k > 0.5) { const b = (k - 0.5) * 2; L[6].x -= 0.2 * b; L[6].y += 0.4 * b; } L[12].z += 0.08 * u; } },
    shake: { n: 'Handshake', d: 1.5, h: 0.4, r: 2, ui: 1, pal: 1, gap: 1.05, then: 'Bow', p: (k, c) => { const e = Math.min(1, k * 4) * Math.min(1, (1 - k) * 5), z = mid(c, 0.36, 0.56) - 0.04, b = k > 0.25 && k < 0.85 ? Math.sin((k - 0.25) * 42) * 0.07 : 0; arm(1, 0.3, 1.2, 0.14, G.lerp(0.25, 0.0, e), G.lerp(0.92, 1.18 + b, e), z * e); lean(0.12 * e); L[0].y += b * 0.15; } },
    revive: { n: 'Revive', d: 1.2, h: 0.6, r: 2.3, ui: 1, p: k => { const e = Math.min(1, k * 5) * Math.min(1, (1 - k) * 6), b = Math.abs(Math.sin(k * 16)) * 0.14 * e; sink(0.42 * e); leg(0, 0.13, 0.43 - 0.3 * e, 0.12 * e, 0.12, 0.08, -0.25 * e); leg(1, 0.13, 0.43, 0.3 * e, 0.13, 0.08, 0.28 * e); lean(0.5 * e); arm(0, 0.2, 0.9, 0.3, 0.04, 0.62 - b, 0.5); arm(1, 0.2, 0.9, 0.3, 0.04, 0.62 - b, 0.5); } },
    swipe: { d: 0.7, h: 0.35, r: 1.4, p: k => arm(1, 0.3, 1.5, 0.3, G.lerp(0.5, -0.2, k), G.lerp(1.7, 1.0, k), 0.6) },
    stomp: { d: 1.0, h: 0.55, r: 6, p: k => { const e = env(k); leg(1, 0.12, 0.53 + 0.4 * e, 0.2 * e, 0.12, 0.08 + 0.6 * e, 0.3 * e); } },
    swing: { d: 0.42, h: 0.17, r: 2.2, p: k => arm(1, 0.32, 1.45, 0.1 + 0.2 * k, G.lerp(0.45, -0.25, k), G.lerp(1.85, 1.1, k), G.lerp(0.1, 0.7, Math.sin(k * Math.PI))) },
    swing2: { d: 0.42, h: 0.17, r: 2.2, p: k => arm(1, 0.36, 1.35, 0.1 + 0.2 * k, G.lerp(-0.25, 0.62, k), G.lerp(1.5, 1.15, k), G.lerp(0.25, 0.6, Math.sin(k * Math.PI))) },
    stab: { d: 0.36, h: 0.14, r: 2.4, p: k => { const e = snap(k, 0.4), u = Math.max(0, e); arm(1, 0.3, 1.2, 0.05 + 0.25 * e, 0.18 - 0.1 * u, 1.2 + 0.1 * u, 0.25 + 0.5 * e); lean(0.2 * e); leg(0, 0.1, 0.45, 0.1 + 0.2 * u, 0.12, 0.08, 0.35 * u); } },
    whirl: { d: 0.72, h: 0.12, r: 3, round: 1, p: (k, c, q) => { q.ry = 12.5664 * (k * k * (3 - 2 * k)); const e = Math.sin(Math.min(1, k * 1.1) * Math.PI); arm(1, 0.45, 1.3, 0.1, 0.5 + 0.22 * e, 1.25, 0.12); arm(0, 0.45, 1.35, 0, 0.5 + 0.2 * e, 1.3, 0); sink(0.12 * e); } },
    smash: { d: 0.8, h: 0.42, r: 5, round: 1, p: (k, c, q) => { const u = G.clamp(k / 0.35, 0, 1), o = G.clamp((k - 0.4) / 0.14, 0, 1), r = G.clamp((k - 0.75) / 0.25, 0, 1); q.dy = 0.55 * Math.sin(Math.min(1, k / 0.55) * Math.PI); for (let i = 0; i < 2; i++) arm(i, 0.3, G.lerp(1.6, 1.15, o), 0.15, 0.1, G.lerp(1.3 + 0.75 * u, 0.6 + 0.5 * r, o), G.lerp(0.2 - 0.25 * u, 0.6, o)); sink(0.35 * o * (1 - r)); lean((0.65 * o - 0.2 * u) * (1 - r)); } },
    cast: { d: 0.6, h: 0.22, r: 0, p: k => { const e = env(k); arm(0, 0.42, 1.5, 0.1, 0.4, 1.4 + 0.55 * e, 0.2); arm(1, 0.36, 1.55, 0.12, 0.22, 1.3 + 0.75 * e, 0.25); lean(-0.12 * e); } },
    throw: { d: 0.5, h: 0.2, r: 0, p: k => arm(1, 0.3, 1.55, G.lerp(-0.2, 0.3, k), 0.3, G.lerp(1.85, 1.4, k), G.lerp(-0.3, 0.6, k)) },
    use: { d: 0.35, h: 0.1, r: 0, p: k => arm(1, 0.25, 1.3, 0.25, 0.15, 1.35, 0.5) }
  };
  const PO = { rx: 0, ry: 0, cy: 1, dy: 0 }, LEGS = [2, 7, 8, 9, 10, 13, 14], LB = REST.map(() => new V()), wrap = a => Math.atan2(Math.sin(a), Math.cos(a));
  function animPose(c) {
    PO.rx = PO.ry = PO.dy = 0; PO.cy = 1;
    for (let i = 0; i < NP; i++) L[i].fromArray(REST[i]);
    const a = c.anim, s = a.spd / Math.max(0.5, c.scale), t = G.time + c.seed;
    const walk = G.clamp(s / 2, 0, 1), run = G.clamp((s - 3) / 4, 0, 1), ph = a.phase;
    L[1].y += Math.sin(t * 2) * 0.008; L[0].y += Math.sin(t * 2) * 0.01;
    if (c.climb) { // hands and feet take turns on the rungs, driven by height so it also matches for other players
      for (let q = 0; q < 2; q++) {
        const s = q ? -1 : 1, h = q ? 6 : 4, e = q ? 5 : 3, f = q ? 10 : 8, kn = q ? 9 : 7, fr = x => x - Math.floor(x);
        let k = fr((c.pos.y - 0.2) / 0.8 + q * 0.5), g = k < 0.5 ? 0 : Math.sin((k - 0.5) * 2 * Math.PI), y = k < 0.5 ? 1.9 - k * 0.8 : G.lerp(1.5, 1.9, (k - 0.5) * 2);
        L[h].set(0.17 * s, y, 0.27 - g * 0.09); L[e].set(0.45 * s, y - 0.35, 0.08);
        k = fr(c.pos.y / 0.8 + q * 0.5 + 0.5); g = k < 0.5 ? 0 : Math.sin((k - 0.5) * 2 * Math.PI); y = k < 0.5 ? 0.56 - k * 0.8 : G.lerp(0.16, 0.56, (k - 0.5) * 2);
        L[f].set(0.12 * s, y, 0.18 - g * 0.08); L[kn].set(0.2 * s, y + 0.4, 0.3);
      }
      const r = Math.sin(c.pos.y / 0.8 * 6.28318) * 0.02; L[1].x += r; L[0].x += r; solveLimbs(); c.pk = null; return;
    }
    const sw0 = Math.sin(t * 0.6) * 0.012; L[1].x += sw0; L[0].x += sw0 * 1.4; L[2].x += sw0 * 0.6;
    if (!c.onGround && c.air > 0.15 && !c.T.ghost) {
      const up = c.vel.y > 0, fl = G.clamp(-c.vel.y / 14, 0, 1), w = Math.sin(t * 11) * 0.12 * fl;
      if (up) { leg(0, 0.12, 0.62, 0.3, 0.12, 0.34, 0.12); leg(1, 0.12, 0.45, 0.05, 0.12, 0.14, -0.2); swingArm(0, -0.9, 0.9, 0.1); swingArm(1, 1.3, 1.1, 0.08); }
      else { leg(0, 0.14, 0.55, 0.22 + w, 0.15, 0.2, 0.12 + w); leg(1, 0.14, 0.5, 0.1 - w, 0.15, 0.14, -0.1 - w); arm(0, 0.36 + fl * 0.1, 1.35 + fl * 0.15 + w, 0.02, 0.5, 1.5 + fl * 0.3 + w, 0.08); arm(1, 0.36 + fl * 0.1, 1.35 + fl * 0.15 - w, 0.02, 0.5, 1.5 + fl * 0.3 - w, 0.08); lean(0.1); }
    } else if (walk > 0.02) {
      const st = (0.2 + 0.18 * walk + run * 0.16), duty = G.lerp(0.62, 0.36, run), lift = (0.1 + 0.3 * run) * walk, sn = Math.sin(ph), cs2 = Math.cos(ph * 2);
      for (let q = 0; q < 2; q++) {
        let k = (ph / 6.28318 + q * 0.5) % 1; if (k < 0) k += 1; let z, y = 0.08;
        if (k < duty) z = G.lerp(st, -st * 1.05, k / duty); else { k = (k - duty) / (1 - duty); const e = k * k * (3 - 2 * k); z = G.lerp(-st * 1.05, st, e); y += Math.sin(Math.PI * Math.min(1, k * 1.05)) * lift * (1 + (1 - k) * 0.7 * run); }
        leg(q, 0.1 - 0.03 * run, 0.5, 0.2, 0.1 - 0.04 * run, y, z);
      }
      // hips and shoulders twist against each other, arms swing from the shoulder
      const tw = Math.cos(ph) * (0.1 + 0.16 * run) * walk; for (const [i, k] of [[11, -1], [12, -1], [13, 0.6], [14, 0.6]]) L[i].z += (L[i].x > 0 ? 1 : -1) * tw * k * Math.abs(L[i].x) * 1.6;
      const a0 = Math.cos(ph) * (0.42 * walk + 0.62 * run), bend = 0.22 + 1.35 * run; swingArm(0, -a0 + 0.1 * run, bend, 0.02 + 0.05 * run); swingArm(1, a0 + 0.1 * run, bend, 0.02 + 0.05 * run);
      const bob = (0.02 + 0.045 * run) * walk * (1 + cs2 * 0.9) + 0.03 * run; for (const i of UPPER) L[i].y -= bob; L[2].y -= bob; L[13].y -= bob; L[14].y -= bob;
      lean(0.1 * run + 0.03 * walk + G.clamp((s - 7) / 8, 0, 1) * 0.12); L[0].x += sn * 0.008;
    } else { const br = Math.sin(t * 2) * 0.03; swingArm(0, 0.04 + br, 0.2, 0.03); swingArm(1, 0.04 - br, 0.2, 0.03); }
    if (c.sq > 0.004) { const k = Math.min(0.42, c.sq); for (const i of UPPER) { L[i].y -= k; L[i].z += k * 0.25; } L[2].y -= k; L[13].y -= k; L[14].y -= k; }
    if (c.T.z && c.emote < 0) { arm(0, 0.22, 1.38, 0.28, 0.22, 1.36, 0.6); arm(1, 0.22, 1.38, 0.28, 0.22, 1.36, 0.6); L[0].x += 0.05; lean(0.12); }
    else if (c.hold) { arm(0, 0.25, 1.42, 0.3, 0.15, 1.52, 0.55); arm(1, 0.25, 1.42, 0.3, 0.15, 1.52, 0.55); }
    else if (c.held != null && c.emote < 0) {
      const it = G.items.ITEMS[c.held];
      if (it && it.b.c === 'g') { arm(1, 0.18, 1.3, 0.27, 0.1, 1.35, 0.55); arm(0, 0.2, 1.22, 0.3, -0.02, 1.32, 0.48); pitchArms(c.pitch); }
      else if (it) arm(1, 0.27, 1.15, 0.12, 0.23, 1.0, 0.3);
    }
    const em = c.st.dance > 0 ? 1 : c.emote; let key = 0;
    if (c.act) { const A = ACTS[c.act.k]; if (A) { key = c.act.k; if (c.act.side) mirror(); A.p(Math.min(1, c.act.t / A.d), c, PO); if (c.act.side) mirror(); } }
    else if (em >= 0 && C.EMOTES[em]) {
      const E = C.EMOTES[em], mv = !E[2].full && (walk > 0.02 || !c.onGround); if (mv) for (const i of LEGS) LB[i].copy(L[i]);
      key = 1 + em * 8 + (E[1](Math.max(0, G.time - c.emoteT), PO, c) || 0);
      if (mv) { const dy = LB[2].y - L[2].y, dx = LB[2].x - L[2].x; for (const i of LEGS) L[i].copy(LB[i]); for (const i of UPPER) { L[i].y += dy; L[i].x += dx; } } // on the move: the legs keep running
    }
    // melt from one move into the next
    const lf = c.lf || (c.lf = { p: new Float32Array(48), q: new Float32Array(48), k: 0, t: 0, d: 0.2 });
    if (c.pk == null) { lf.k = 0; c.pk = key; } else if (c.pk !== key) { c.pk = key; lf.q.set(lf.p); lf.k = 1; lf.d = c.act ? 0.09 : 0.2; }
    if (lf.k > 0) {
      lf.k = Math.max(0, lf.k - G.clamp(G.time - lf.t, 0, 0.05) / lf.d); const k = lf.k * lf.k * (3 - 2 * lf.k), q = lf.q;
      for (let i = 0; i < NP; i++) { const p = L[i]; p.x += (q[i * 3] - p.x) * k; p.y += (q[i * 3 + 1] - p.y) * k; p.z += (q[i * 3 + 2] - p.z) * k; }
      PO.rx += wrap(q[45] - PO.rx) * k; PO.ry += wrap(q[46] - PO.ry) * k; PO.dy += (q[47] - PO.dy) * k;
    }
    lf.t = G.time; for (let i = 0; i < NP; i++) L[i].toArray(lf.p, i * 3); lf.p[45] = wrap(PO.rx); lf.p[46] = wrap(PO.ry); lf.p[47] = PO.dy;
    if (c.fl.lengthSq() > 1e-5) for (const i of UPPER) { const k = i === 0 ? 1.5 : 1; L[i].x += c.fl.x * k; L[i].z += c.fl.z * k; }
    solveLimbs();
    if (PO.rx || PO.ry || PO.dy) { // turn the whole body: flips, lying down, spinning
      const a = Math.cos(PO.rx), b = Math.sin(PO.rx), d = Math.cos(PO.ry), e = Math.sin(PO.ry); let lo = 0;
      for (let i = 0; i < NP; i++) { const p = L[i], y = p.y - PO.cy, z = p.z; p.y = PO.cy + y * a - z * b + PO.dy; p.z = z * a + y * b; const x = p.x; p.x = x * d + p.z * e; p.z = p.z * d - x * e; lo = Math.max(lo, PR[i] * 0.8 - p.y); }
      if (lo > 0) for (const p of L) p.y += lo;
    }
    if (c.tiltX || c.tiltZ) for (const p of L) { p.x += p.y * c.tiltX; p.z += p.y * c.tiltZ; }
  }
  // weight: lean into acceleration, knees absorb landings, hits knock the upper body back, eyes follow what matters
  function feel(c, dt) {
    C.emoteStep(c, dt); c.yv = G.damp(c.yv || 0, dt > 0 ? wrap(c.yaw - (c.yl == null ? c.yaw : c.yl)) / dt : 0, 6, dt); c.yl = c.yaw;
    const cy = Math.cos(c.yaw), sy = Math.sin(c.yaw), pv = c._pv || (c._pv = c.vel.clone()), k = 1 / Math.max(dt, 1e-3);
    const ax = G.clamp((c.vel.x - pv.x) * k, -60, 60), az = G.clamp((c.vel.z - pv.z) * k, -60, 60); pv.copy(c.vel);
    const on = c.onGround ? 1 : 0.3;
    c.tiltX = G.damp(c.tiltX, G.clamp((ax * cy - az * sy) * 0.006, -0.22, 0.22) * on, 9, dt); c.tiltZ = G.damp(c.tiltZ, G.clamp((ax * sy + az * cy) * 0.005, -0.25, 0.2) * on, 9, dt);
    c.sqv += (-c.sq * 170 - c.sqv * 17) * dt; c.sq += c.sqv * dt;
    c.flv.addScaledVector(c.fl, -260 * dt).multiplyScalar(Math.max(0, 1 - 16 * dt)); c.fl.addScaledVector(c.flv, dt); if (c.fl.lengthSq() > 0.09) c.fl.setLength(0.3);
    let hy = 0, hp = 0; const t = c.ai.target && !c.ai.target.removed ? c.ai.target : c.lookAt && !c.lookAt.removed ? c.lookAt : null;
    if (c === G.player) { hy = G.game.camYaw - c.yaw; hp = G.game.camPitch; } else if (t) { const dx = t.pts[0].x - c.pts[0].x, dz = t.pts[0].z - c.pts[0].z; hy = Math.atan2(dx, dz) - c.yaw; hp = Math.atan2(t.pts[0].y - c.pts[0].y, Math.hypot(dx, dz)); } else hy = Math.sin(G.time * 0.5 + c.seed) * 0.5;
    while (hy > Math.PI) hy -= 6.28319; while (hy < -Math.PI) hy += 6.28319; if (Math.abs(hy) > 2.2) hy = 0;
    c.hy = G.damp(c.hy, G.clamp(hy, -1.15, 1.15), 9, dt); c.hp2 = G.damp(c.hp2, G.clamp(hp, -0.6, 0.6), 9, dt);
  }
  C.feel = feel;
  function placePose(c, dt) {
    animPose(c);
    const s = c.scale, y = c.yaw + c.yawOff, cy = Math.cos(y), sy = Math.sin(y), P = c.pts;
    const b = c.blend > 0 ? (1 - c.blend) : 1;
    for (let i = 0; i < NP; i++) {
      const lx = L[i].x * s, ly = L[i].y * s, lz = L[i].z * s;
      _v.set(c.pos.x + lx * cy + lz * sy, c.pos.y + ly, c.pos.z - lx * sy + lz * cy);
      if (c.blend > 0) _v.lerpVectors(c.from[i], _v, b * b * (3 - 2 * b));
      if (dt > 0) { c.pv[i].subVectors(_v, P[i]).divideScalar(dt); if (c.pv[i].lengthSq() > 400) c.pv[i].setLength(20); }
      P[i].copy(_v);
    }
  }
  function setPoseNow(c) { placePose(c, 0); for (const p of c.pv) p.set(0, 0, 0); }
  C.placePose = placePose;
  C.setPoseNow = setPoseNow;

  // ---------------- ragdoll ----------------
  C.ragdoll = function (c, minT) {
    if (c.kind === 'remote') return;
    if (c.car) { if (!c.dead) return; G.phys.exitCar(c); }
    c.climb = null;
    if (!c.rag) { c.rag = true; c.ragT = c.ragMin = c.restT = 0; c.blend = 0; c.emote = -1; c.act = null; }
    c.ragMin = Math.max(c.ragMin && c.rag && c.ragT < c.ragMin ? c.ragMin - c.ragT : 0, minT == null ? 1.8 : minT); c.ragT = 0;
    if (c.hold) C.release(c, 0);
  };
  C.push = function (c, v, rag, minT, idx) {
    if (c.kind === 'remote' || c.removed) return;
    if (c.st.shield > 0 && c.team !== 'enemy') { v = _v3.copy(v).multiplyScalar(0.2); rag = false; }
    if (rag) C.ragdoll(c, minT);
    if (c.car) return;
    if (c.rag) { for (let i = 0; i < NP; i++) c.pv[i].addScaledVector(v, i === idx ? 1.6 : 1); }
    else { if (c.climb) { c.climb = null; c.grabT = G.time + 0.6; c.onGround = false; } c.vel.add(v); }
  };
  function ragStep(c, dt) {
    const g = 22 * G.mods.gravity * (c.st.lowgrav > 0 ? 0.35 : 1), s = c.scale, P = c.pts, Vv = c.pv, wl = G.mods.water, wind = G.mods.wind;
    for (let i = 0; i < NP; i++) {
      const v = Vv[i]; v.y -= g * dt;
      if ((wind.x || wind.z) && !G.survive.calm(c)) { v.x += wind.x * dt * 0.6; v.z += wind.z * dt * 0.6; }
      if (P[i].y < wl) { v.y += g * 1.3 * dt; v.multiplyScalar(1 - 2 * dt); }
      v.multiplyScalar(0.998);
      c.old[i].copy(P[i]); P[i].addScaledVector(v, dt);
    }
    if (c.heldBy && !c.heldBy.removed) {
      const h = c.heldBy, hp = h.pts;
      _v.addVectors(hp[4], hp[6]).multiplyScalar(0.5);
      _v.x += Math.sin(h.yaw) * 0.3 * h.scale; _v.z += Math.cos(h.yaw) * 0.3 * h.scale; _v.y += 0.05;
      P[1].lerp(_v, 0.7);
      if (!c.dead) for (const i of [4, 6, 8, 10]) { const a = G.time * 17 + i * 1.7 + c.seed; Vv[i].x += Math.sin(a) * 46 * dt; Vv[i].y += Math.cos(a * 1.1) * 40 * dt; Vv[i].z += Math.cos(a) * 46 * dt; } // kicking and struggling
    }
    for (let it = 0; it < 5; it++) {
      for (let k = 0; k < CONS.length; k++) {
        const cn = CONS[k], a = P[cn[0]], b = P[cn[1]];
        _v.subVectors(b, a); const len = _v.length(); if (len < 1e-6) continue;
        const diff = (len - cn[2] * s) / len * 0.5;
        a.addScaledVector(_v, diff); b.addScaledVector(_v, -diff);
      }
      // joints stop folding flat or inside out
      for (const q of LIM) { const a = P[q[0]], b = P[q[1]], m = q[2] * s; _v.subVectors(b, a); const l2 = _v.lengthSq(); if (l2 < m * m && l2 > 1e-8) { const l = Math.sqrt(l2), df = (l - m) / l * 0.5; a.addScaledVector(_v, df); b.addScaledVector(_v, -df); } }
      for (let i = 0; i < NP; i++) { const r = PR[i] * s; if (P[i].y < r) P[i].y = r; }
    }
    // knees only bend forward, elbows only backward
    _v.subVectors(P[11], P[12]); _v2.subVectors(P[1], P[2]); _v3.crossVectors(_v, _v2).normalize();
    for (const [a, m, b, sg] of HINGE) { _v.addVectors(P[a], P[b]).multiplyScalar(0.5).sub(P[m]); const w = _v.dot(_v3) * sg; if (w > 0) { P[m].addScaledVector(_v3, w * sg * 0.5); P[a].addScaledVector(_v3, -w * sg * 0.25); P[b].addScaledVector(_v3, -w * sg * 0.25); } }
    for (const i of [0, 1, 2, 4, 6, 8, 10]) G.world.sphereCollide(P[i], PR[i] * s * 1.1, null);
    const fr = Math.min(1, 0.25 * G.mods.friction);
    for (let i = 0; i < NP; i++) {
      if (P[i].y <= PR[i] * s + 0.02) { P[i].x = G.lerp(P[i].x, c.old[i].x, fr); P[i].z = G.lerp(P[i].z, c.old[i].z, fr); }
      Vv[i].subVectors(P[i], c.old[i]).divideScalar(dt);
      if (Vv[i].lengthSq() > 3600) Vv[i].setLength(60);
    }
  }
  function getUp(c) {
    c.rag = false; c.blend = 1;
    for (let i = 0; i < NP; i++) c.from[i].copy(c.pts[i]);
    let lowY = 1e9; for (const i of [2, 8, 10]) lowY = Math.min(lowY, c.pts[i].y);
    c.pos.set(c.pts[2].x, Math.max(0, lowY - 0.1 * c.scale), c.pts[2].z);
    _v.subVectors(c.pts[0], c.pts[2]); if (_v.x * _v.x + _v.z * _v.z > 0.01) c.yaw = Math.atan2(_v.x, _v.z);
    c.vel.set(0, 0, 0);
  }

  // ---------------- damage & effects ----------------
  C.HP = 200; // health of every player and bot
  C.isLocalPlayer = c => c === G.player;
  C.damage = function (c, dmg, src, opt) {
    if (!c || c.dead || c.removed || dmg <= 0) return;
    if (c.kind === 'remote') return;
    if (c.team === 'player' && (G.mods.god || c.spawnProt > 0)) { G.fx.spark(c.pts[1], 4, 0x88ccff, 4); return; }
    if (c.st.shield > 0) { G.fx.spark(c.pts[1], 4, 0x66ccff, 5); return; }
    if (src && src.team === 'ally' && c.team === 'player') return;
    if (c.team === 'player') { if (!src) dmg = G.survive.soften(c, dmg); else if (src.team === 'enemy') dmg *= 0.75; dmg = G.gear.guard(c, dmg, src); if (c === G.player && dmg > 0) dmg = G.home.guard(c, dmg); if (!(dmg > 0)) return; c.hurtT = G.time; }
    c.hp -= dmg; c.flash = 0.1; c.lastSrc = src;
    if (src && src.pos && dmg > 2) { const a = Math.atan2(c.pos.x - src.pos.x, c.pos.z - src.pos.z) - c.yaw, f = Math.min(6, 1.5 + dmg * 0.12); c.flv.x += Math.sin(a) * f; c.flv.z += Math.cos(a) * f; }
    if (c === G.player) { G.ui.hurt(dmg); G.fx.shake(Math.min(0.35, dmg / 70)); }
    if (src === G.player && c !== G.player) G.ui.hitMark(c.hp <= 0);
    if (c.T.z && Math.random() < 0.3) G.sfx('growl', c.pts[0], 0.6, c.scale > 2 ? 0.5 : 1);
    if (src && src !== c && dmg > 1 && G.net.isAuthority()) { if (c.kind === 'bot') G.bots.hurt(c, src, dmg); G.bots.saw(src, c); }
    if (c.hp <= 0) C.kill(c, src, opt);
  };
  C.heal = function (c, a) { if (c.dead || c.kind === 'remote') return; c.hp = Math.min(c.maxHp, c.hp + a); G.fx.sparkle(c.pts[1], 0.5, 0x7bff9a, 6); };
  C.kill = function (c, src, opt) {
    if (c.dead) return;
    c.dead = true; c.hp = 0; c.deadT = 0; C.ragdoll(c, 1e9);
    if (c.heldBy) c.heldBy = null;
    if (c === G.player) { G.game.onDeath(src); return; }
    if (c.kind === 'bot') { G.bots.onDeath(c, src); return; }
    if (c.team === 'enemy') {
      if (src === G.player || (src && src.owner === G.player)) { G.game.addScore(c.type === 'titan' ? 50 : c.type === 'brute' ? 10 : 1); G.home.slew(c.type); }
      if (Math.random() < (c.type === 'titan' ? 1 : c.type === 'brute' ? 1 : 0.4)) G.world.tossPickup(G.items.randomItem(null, c.type === 'titan' ? 4 : c.type === 'brute' ? 2 : 0), c.pts[2]);
      if (opt && opt.gold) for (let i = 0; i < 2; i++) G.world.tossPickup(G.items.randomItem(null, 3), c.pts[2]);
    }
  };
  C.explosion = function (p, r, dmg, owner, opt) {
    const R = r * 2;
    for (const c of C.list) {
      if (c.removed) continue;
      const d = c.pts[1].distanceTo(p); if (d > R) continue;
      const k = 1 - d / R;
      if (opt && opt.friendly && (c.team === 'player' || c.team === 'ally')) continue;
      if (opt && opt.safe && c === owner) continue;
      if (!owner && c.kind !== 'remote' && G.survive.shielded(p, c)) { C.damage(c, dmg * k * 0.12, owner, opt); continue; } // walls stop disasters
      _v.subVectors(c.pts[1], p).normalize();
      C.damage(c, dmg * Math.min(1, k * 1.4), owner, opt);
      _v.multiplyScalar((10 + r * 2) * k); _v.y += (5 + r) * k;
      if (c === G.player || c.kind !== 'remote') C.push(c, _v, k > 0.2, 1.5 + k * 2);
      if (opt && opt.ignite) c.st.burn = Math.max(c.st.burn, owner ? 3 : 1.2);
    }
  };
  C.areaHit = function (p, r, dmg, owner, kb, rag, safe) {
    for (const c of C.list) {
      if (c.removed || (safe && c === owner)) continue;
      const d = c.pts[1].distanceTo(p); if (d > r) continue;
      const k = 1 - d / r;
      C.damage(c, dmg * k, owner);
      _v.subVectors(c.pts[1], p).setY(0).normalize().multiplyScalar(kb * k); _v.y = kb * 0.5 * k;
      C.push(c, _v, rag && k > 0.15, 2);
    }
  };
  C.zoneTick = function (z) {
    for (const c of C.list) {
      if (c.removed || c.dead) continue;
      const d = c.pos.distanceTo(z.p); if (d > z.r + 0.4) continue;
      if (z.type === 'fire') { c.st.burn = Math.max(c.st.burn, 2.5); C.damage(c, z.dmg * 0.3, z.owner); }
      else if (z.type === 'poison') { c.st.poison = Math.max(c.st.poison, 3); C.damage(c, z.dmg * 0.3, z.owner); }
      else if (z.type === 'heal') { if (c.team !== 'enemy') C.heal(c, z.dmg * 0.3); }
    }
  };
  C.bodyHit = function (b, speed) {
    for (const c of C.list) {
      if (c.removed || c.kind === 'remote' || c.car) continue;
      const d = c.pts[1].distanceTo(b.pos); if (d > b.r + 0.6 * c.scale) continue;
      if (b.kind === 'car') { _v.subVectors(c.pts[2], b.pos).applyQuaternion(_q.copy(b.q).conjugate()); if (Math.abs(_v.x) > b.half.x + 0.35 * c.scale || Math.abs(_v.z) > b.half.z + 0.45 * c.scale || Math.abs(_v.y) > b.half.y + 0.5 * c.scale) continue; }
      const last = c.hitBy.get(b) || 0; if (G.time - last < 0.6) continue;
      c.hitBy.set(b, G.time); if (c.hitBy.size > 30) c.hitBy.clear();
      C.damage(c, speed * b.mass * (b.drv ? 0.3 : 0.6), b.owner || null);
      _v.copy(b.vel).multiplyScalar(0.5 * Math.min(2, b.mass)); _v.y += 3;
      C.push(c, _v, true, 2);
      G.sfx('punch', c.pts[1], 0.8);
    }
  };
  C.rayChars = function (o, d, maxD, ignore, out) {
    let best = maxD, bc = null, part = -1;
    for (const c of C.list) {
      if (c === ignore || (ignore && ignore.has && ignore.has(c)) || c.removed || (c.st.invis > 0 && c !== G.player && c.team === 'player')) continue;
      _v.subVectors(c.pts[2], o); const t = _v.dot(d);
      if (t < -2 || t > best + 2) continue;
      const lim = 1.6 * c.scale; if (_v.lengthSq() - t * t > lim * lim) continue;
      for (let i = 0; i < NP; i++) {
        const r = (i === 0 ? 0.2 : i < 3 ? 0.26 : 0.13) * c.scale;
        _v.subVectors(c.pts[i], o); const tc = _v.dot(d); if (tc < 0) continue;
        const d2 = _v.lengthSq() - tc * tc; if (d2 > r * r) continue;
        const th = tc - Math.sqrt(r * r - d2); if (th < best) { best = th; bc = c; part = i; }
      }
    }
    if (!bc) return null;
    out = out || {}; out.c = bc; out.t = best; out.part = part; return out;
  };
  C.near = function (p, r, filter) { const a = []; for (const c of C.list) { if (c.removed) continue; if (c.pos.distanceTo(p) < r && (!filter || filter(c))) a.push(c); } return a; };
  C.nearest = function (p, r, filter) { let b = null, bd = r; for (const c of C.list) { if (c.removed) continue; const d = c.pos.distanceTo(p); if (d < bd && (!filter || filter(c))) { bd = d; b = c; } } return b; };
  C.hostile = (a, b) => a !== b && !b.dead && (a.team === 'enemy' ? b.team !== 'enemy' : (b.team === 'enemy' || (a.team === 'player' && b.team === 'player') || b.team === 'decoy' && a.team !== 'player'));

  // ---------------- moves (attacks + interactions) ----------------
  const you = c => c === G.player, own = c => c === G.player || c.kind === 'bot', from = c => c.kind === 'bot' ? c.id : undefined; // own: moves are decided on this computer
  // carrying someone turns the usual moves into finishers
  function carryMove(c, k) {
    const t = c.hold, fx = Math.sin(c.yaw), fz = Math.cos(c.yaw), s = Math.sqrt(c.scale);
    const v = k === 'kick' || k === 'spinkick' ? new V(fx * 21, 8, fz * 21) : k === 'uppercut' ? new V(fx * 3, 20, fz * 3) : new V(fx * 5, -17, fz * 5);
    C.release(c, 0, v.multiplyScalar(s)); if (k === 'push') k = 'slam'; c.act = { k, t: ACTS[k].h * 0.7, done: true }; c.emote = -1;
    if (t.kind === 'remote') { if (own(c) && G.net) G.net.send({ t: 'hit', to: t.id, k: 'carried', yaw: c.yaw, pw: 1, f: from(c) }); } else C.applyAct('carried', c, t, 1);
    if (v.y < 0) { const p = c.pos.clone().addScaledVector(v, 0.12).setY(c.pos.y + 0.1); G.fx.ring(p, 4, 0xd8c8a8, 0.4); G.fx.dust(p, 8, 1.2); G.sfx('heavy', p, 0.6, 0.7); if (you(c)) G.fx.shake(0.3); }
    return true;
  }
  // the other person joins in: hugs back, raises a hand for the high five
  C.joinAct = function (t, k, c) {
    const A = ACTS[k]; if (!A || !A.pal || t.rag || t.dead || t.act || t.car || t.climb || t.hold || t.st.frozen > 0 || t.T.ghost || t.scale > c.scale * 2.2 || t.scared > 0) return false;
    t.act = { k, t: 0, done: true, to: c, mate: true }; t.emote = -1; t.react = null; if (t.team === 'neutral') t.ai.idle = A.d + 2.5;
    return true;
  };
  C.act = function (c, k, cb) {
    if (c.rag || c.dead || c.act) return false;
    if (c.st.frozen > 0) return false;
    if (k === 'hold') { C.toggleHold(c); return true; }
    if (c.hold && (k === 'kick' || k === 'push' || k === 'slam' || k === 'uppercut' || k === 'spinkick')) return carryMove(c, k);
    if (k === 'kick' && own(c) && !c.onGround && c.air > 0.12) k = 'dropkick';
    const A = ACTS[k], run = Math.hypot(c.vel.x, c.vel.z);
    c.act = { k, t: 0, done: false, cb, to: null }; c.emote = -1;
    if (own(c) && (A.ui || k === 'dropkick')) {
      // hits in quick succession build a combo, and running into it adds force
      const n = c.combo && G.time - c.combo.t < 1.5 ? c.combo.n : 0; c.act.pw = A.pal ? 1 : 1 + Math.min(run, 14) / 14 * 0.45 + Math.min(n, 3) * 0.2;
      if (A.alt) c.act.side = (c.altN = (c.altN || 0) + 1) % 2 === 0 ? 1 : 0;
      const g = !A.round && k !== 'tackle' && k !== 'revive' ? frontTargets(c, A.r + (A.pal ? 2.6 : 1.7) + run * 0.06, false, false, k === 'dropkick' ? 5 : 0)[0] : null;
      if (g) {
        const t = c.act.to = g.o, need = g.d - (A.gap || 0.9) * (c.scale + t.scale) / 2; _v.subVectors(t.pos, c.pos).setY(0).normalize(); c.yaw = Math.atan2(_v.x, _v.z);
        if (!A.pal && need > 0) c.vel.addScaledVector(_v, Math.min(26, need * (c.onGround ? 14 : 5))); // step into it
        if (A.pal) { if (t.kind === 'bot') G.bots.invited(t, c, k); else if (t.kind !== 'remote') C.joinAct(t, k, c); else if (G.net) G.net.send({ t: 'ia', to: t.id, k, f: from(c) }); }
      } else if (!A.pal && A.gap && c.onGround) { c.vel.x += Math.sin(c.yaw) * 5; c.vel.z += Math.cos(c.yaw) * 5; }
      if (k === 'dropkick') { c.vel.x += Math.sin(c.yaw) * 5; c.vel.z += Math.cos(c.yaw) * 5; c.act.pw += 0.25; if (g) c.vel.y = G.clamp((g.o.pos.y - c.pos.y) / 0.16, -18, 2); /* dive at them */ G.sfx('swing', c.pts[6], 0.8, 0.7); }
      if (k === 'spinkick') G.sfx('swing', c.pts[6], 0.9, 0.8);
    }
    if (k === 'tackle') { const f = c.scale * (9 + Math.min(run, 14) * 0.4); c.vel.x += Math.sin(c.yaw) * f; c.vel.z += Math.cos(c.yaw) * f; c.vel.y += 2.5; }
    if (k === 'swing' || k === 'swing2' || k === 'stab' || k === 'whirl' || k === 'kick' || k === 'slap' || k === 'uppercut') G.sfx('swing', c.pts[6], 0.6);
    return true;
  };
  function frontTargets(c, range, all, round, high) {
    const fx = Math.sin(c.yaw), fz = Math.cos(c.yaw), out = [];
    for (const o of C.list) {
      if (o === c || o.removed || (o.dead && !all)) continue;
      const dx = o.pts[1].x - c.pts[1].x, dz = o.pts[1].z - c.pts[1].z, dy = o.pts[1].y - c.pts[1].y;
      const d = Math.hypot(dx, dz);
      const r = range * c.scale + 0.3 * o.scale;
      if (d > r || Math.abs(dy) > (high || 2) * Math.max(c.scale, o.scale)) continue;
      if (!round && d > 0.4 && (dx * fx + dz * fz) / d < 0.35) continue;
      out.push({ o, d });
    }
    out.sort((a, b) => a.d - b.d);
    return out;
  }
  C.frontTargets = frontTargets;
  // kicks and shoves also hit bins, cars, barrels and windows
  function hitThings(c, k) {
    const f = { kick: 9, dropkick: 15, spinkick: 10, push: 8, uppercut: 7, headbutt: 5, tackle: 11, slap: 3, trip: 4, swipe: 5 }[k]; if (!f) return;
    _v.set(Math.sin(c.yaw), 0, Math.cos(c.yaw)); let any = false;
    for (const b of G.phys.bodies) { if (b.dead || b === c.car) continue; _v2.subVectors(b.pos, c.pts[1]); const dy = _v2.y; _v2.y = 0; const d = _v2.length(); if (d > (b.kind === 'car' ? 2.9 : 1.9) * c.scale || Math.abs(dy) > 2 * c.scale || (d > 0.3 && _v2.dot(_v) / d < 0.4)) continue; const q = f * c.scale / Math.sqrt(b.mass); b.vel.addScaledVector(_v, q); b.vel.y += q * 0.45; b.av.set(_v.z * q * 0.7, rnd(2), -_v.x * q * 0.7); b.sleep = 0; if (b.kind !== 'deb') { G.phys.damage(b, f * 1.2 * c.scale, c); any = true; } }
    _v3.copy(c.pts[1]).setY(c.pos.y + 1.6 * c.scale); if (c.team !== 'enemy' || Math.random() < 0.5) G.world.raycast(_v3, _v2.copy(_v), 1.7 * c.scale, _rc, true);
    if (any) G.sfx('metal', c.pts[1], 0.5, 0.8);
  }
  const rnd = s => (Math.random() - 0.5) * 2 * s;
  function resolveAct(c) {
    const A = ACTS[c.act.k], k = c.act.k; if (c.kind !== 'remote') hitThings(c, k);
    if (c.act.cb) { c.act.cb(c); return; }
    if (c.kind === 'remote') return;
    if (k === 'swing' || k === 'throw' || k === 'use') return;
    if (k === 'stomp') { const p = c.pos.clone().add(new V(Math.sin(c.yaw) * 2 * c.scale, 0.2, Math.cos(c.yaw) * 2 * c.scale)); G.fx.ring(p, 14, 0xc8b090, 0.6); G.fx.dust(p, 20, 3); G.sfx('boom', p, 1.4); G.fx.shake(0.4 * G.clamp(1 - p.distanceTo(G.camera.position) / 60, 0, 1)); C.areaHit(p, 7, c.T.dmg || 40, c, 14, true); G.phys.impulse(p, 9, 20, 10); G.world.damageArea(p, 6, 150, p); return; }
    if (k === 'scare') {
      G.sfx('roar', c.pts[0], 0.9, 1.3); G.fx.ring(_v.copy(c.pos).setY(c.pos.y + 1.2), 6, 0xfff0c0, 0.4); if (you(c)) G.fx.shake(0.15);
      for (const o of C.list) { if (o === c || o.dead || o.rag || o.kind !== 'npc') continue; const d = o.pos.distanceTo(c.pos); if (o.team === 'neutral' && d < 10) { o.scared = 4; o.from0 = c.pos.clone(); o.react = null; if (!o.act) { o.vel.y = 4; G.sfx('scream', o.pos, 0.6, 1 + (o.seed % 1) * 0.4); } } else if (o.team === 'enemy' && d < 6 && o.scale < 2) o.st.flee = 1.8; }
      return;
    }
    const pw = c.act.pw || 1, yaw0 = c.yaw; let ts = A.round ? frontTargets(c, A.r, false, true).slice(0, 5) : frontTargets(c, A.r, k === 'revive', false, k === 'dropkick' ? 2.6 : 0).slice(0, A.pal ? 9 : 1);
    if (A.pal) ts = ts.filter(x => x.o === c.act.to);
    if (!ts.length) { if (A.pal && own(c)) c.act.then = 'Shrug'; return; } // left hanging
    for (const { o } of ts) {
      if (c.team === 'enemy' && o.team === 'enemy') continue;
      if (A.round) c.yaw = Math.atan2(o.pos.x - c.pos.x, o.pos.z - c.pos.z);
      if (o.kind === 'remote') { if (own(c) && G.net) G.net.send({ t: 'hit', to: o.id, k, yaw: c.yaw, pw, f: from(c) }); if (A.pal) C.applyAct(k, c, o); }
      else C.applyAct(k, c, o, pw);
    }
    c.yaw = yaw0;
    if (you(c) && !A.pal && k !== 'revive') {
      const b = c.combo && G.time - c.combo.t < 1.5 ? c.combo : (c.combo = { n: 0 }), o = ts[0].o; b.n++; b.t = G.time; G.fx.shake(0.1 + Math.min(0.25, (pw - 1) * 0.3)); G.fx.spark(o.pts[1], 4 + b.n * 2, 0xfff0c0, 5 + b.n);
      if (b.n % 4 === 0) { G.fx.ring(o.pts[1], 4, 0xffd447, 0.35); G.sfx('heavy', o.pts[1], 0.4, 1.4); G.ui.feed(b.n + ' hit combo'); }
    }
  };
  C.applyAct = function (k, a, t, pw) {
    pw = G.clamp(+pw || 1, 0.5, 2.3);
    const fx = Math.sin(a.yaw), fz = Math.cos(a.yaw), s = a.scale;
    const self = t === G.player || t.kind !== 'remote';
    const P = (f, up, rag, minT, idx) => { if (self) C.push(t, _v2.set(fx * f * s * pw, up * s * (0.5 + pw * 0.5), fz * f * s * pw), rag, minT, idx); };
    switch (k) {
      case 'car': C.damage(t, Math.min(70, 12 + (a.carNet ? Math.abs(a.carNet.vf) * 2 : 20)), a); P(13, 7, true, 2.2); G.sfx('punch', t.pts[1], 1.2, 0.6); break;
      case 'kick': C.damage(t, 12 * s * pw, a); P(9, 4, true, 1.6); G.sfx('punch', t.pts[1]); G.fx.puff(t.pts[1], 0xcccccc, 6); break;
      case 'dropkick': C.damage(t, 18 * s * pw, a); P(14, 5, true, 2.2); G.sfx('punch', t.pts[1], 1.2, 0.6); G.fx.puff(t.pts[1], 0xdddddd, 10); G.fx.ring(t.pts[1], 3, 0xffffff, 0.3); break;
      case 'spinkick': C.damage(t, 10 * s * pw, a); P(8, 5, true, 1.5); G.sfx('punch', t.pts[1], 1, 0.9); G.fx.puff(t.pts[1], 0xcccccc, 6); break;
      case 'slam': C.damage(t, 15 * s * pw, a); if (self && !(t.st.shield > 0)) { C.ragdoll(t, 2); for (const v of t.pv) v.set(-fx * 6.5 * s, 9 * s, -fz * 6.5 * s); t.pv[0].y += 5; t.pv[8].y -= 4; t.pv[10].y -= 4; } G.sfx('swing', t.pts[1], 1, 0.6); G.fx.puff(t.pts[1], 0xcccccc, 6); break; // over the shoulder
      case 'carried': C.damage(t, 18 * s, a); G.sfx('punch', t.pts[1], 1.1, 0.7); break;
      case 'fist': if (t.team !== 'enemy') { C.heal(t, 8); C.heal(a, 8); } _v.lerpVectors(t.pts[6], a.pts[6], 0.5); G.fx.ring(_v, 1.6, 0xffe9a0, 0.3); G.fx.spark(_v, 10, 0xffe9a0, 5); G.sfx('pop', t.pts[1], 0.8, 0.6); break;
      case 'shake': if (t.team !== 'enemy') { C.heal(t, 12); C.heal(a, 12); } G.fx.sparkle(_v.lerpVectors(t.pts[6], a.pts[6], 0.5), 0.25, 0xfff2b0, 8); G.sfx('pop', t.pts[1], 0.5); break;
      case 'push': C.damage(t, 2 * pw, a); P(8, 2.5, true, 1.2); G.sfx('punch', t.pts[1], 0.6, 1.3); break;
      case 'slap': { // the first ones make them reel, keep going and they spin to the ground
        const n = t.slapT > G.time ? t.slapN + 1 : 1, sd = n % 2 ? 1 : -1; t.slapN = n; t.slapT = G.time + 1.6; C.damage(t, 5 * pw, a);
        if (self) {
          if (n >= 3) { C.push(t, _v2.set(fz * 6 * sd, 4, -fx * 6 * sd), true, 1.3, 0); t.slapN = 0; }
          else { C.push(t, _v2.set(fz * 3 * sd, 1, -fx * 3 * sd), false); const r = a.yaw - t.yaw + 1.57 * sd; t.flv.x += Math.sin(r) * 6; t.flv.z += Math.cos(r) * 6; if (t.kind === 'npc') { t.st.stun = Math.max(t.st.stun, 0.6); if (t.team === 'neutral') { t.scared = 4; t.from0 = a.pos; } } }
        }
        G.sfx('slap', t.pts[0]); G.fx.puff(t.pts[0], 0xffffff, 4, 0.15); break;
      }
      case 'uppercut': C.damage(t, 16 * s * pw, a); P(3, 13, true, 2, 0); G.sfx('punch', t.pts[0], 1, 0.8); G.fx.spark(t.pts[0], 8, 0xffffff, 6); break;
      case 'headbutt': C.damage(t, 11 * pw, a); P(6, 2, true, 1.5, 0); G.sfx('punch', t.pts[0], 1, 0.7); break;
      case 'trip': if (self) { C.ragdoll(t, 1.6); t.pv[8].add(_v2.set(-fx * 7, 1, -fz * 7)); t.pv[10].add(_v2); t.pv[0].add(_v2.set(fx * 4, 0, fz * 4)); } G.sfx('swing', t.pts[1]); break;
      case 'tackle': C.damage(t, 8, a); P(9, 3, true, 1.8); if (a !== G.player || true) C.ragdoll(a, 1); G.sfx('punch', t.pts[1], 1, 0.6); break;
      case 'hug': if (t.team !== 'enemy') { C.heal(t, 15); C.heal(a, 15); } G.fx.sparkle(t.pts[1], 0.6, 0xff7ab0, 12); G.sfx('heal', t.pts[1], 0.6); break;
      case 'highfive': if (t.team !== 'enemy') { C.heal(t, 10); C.heal(a, 10); } G.fx.confetti(t.pts[6].clone().lerp(a.pts[6], 0.5), 30, 4); G.sfx('slap', t.pts[1], 1.2); break;
      case 'revive': if (!t.dead || t.kind !== 'npc') { C.heal(t, 40); if (t.rag && self) { t.ragMin = 0; t.ragT = 99; } t.st.burn = 0; t.st.poison = 0; t.st.frozen = 0; } G.fx.sparkle(t.pts[1], 0.8, 0x9fffb0, 16); break;
      case 'swipe': C.damage(t, a.T.dmg || 9, a); P(a.T.kb || 4, 2, (a.T.kb || 0) > 5 || Math.random() < 0.15, 1.2); G.sfx('punch', t.pts[1], 0.8, 0.8); G.fx.puff(t.pts[1], 0x8a1010, 4); break;
    }
  };
  C.toggleHold = function (c) {
    if (c.hold) { C.release(c, 1); return; }
    const ts = frontTargets(c, 2.3, true); if (!ts.length) return; c.emote = -1;
    const t = ts[0].o; if (t.heldBy || t.hold) return;
    c.hold = t; c.holdT = 0;
    if (t.kind === 'remote') { if (own(c) && G.net) G.net.send({ t: 'grab', to: t.id, f: from(c) }); }
    else { t.heldBy = c; C.ragdoll(t, 1e9); }
    G.sfx('punch', t.pts[1], 0.5, 1.5);
  };
  C.release = function (c, throwIt, vel) {
    const t = c.hold; if (!t) return; c.hold = null;
    const fx = Math.sin(c.yaw), fz = Math.cos(c.yaw), cp = Math.cos(c.pitch || 0), sp = Math.sin(c.pitch || 0);
    const v = vel || (throwIt ? new V(fx * 15 * cp, 6 + sp * 12, fz * 15 * cp).multiplyScalar(Math.sqrt(c.scale) * (1 + Math.min(12, Math.abs(c.yv || 0)) / 12 * 0.7)).addScaledVector(c.vel, 0.5) : new V()); // swing them round or run for a longer throw
    if (throwIt) c.act = { k: 'push', t: 0.1, done: true };
    if (t.kind === 'remote') { if (own(c) && G.net) G.net.send({ t: 'throw', to: t.id, v: [v.x, v.y, v.z], f: from(c) }); }
    else { t.heldBy = null; t.ragMin = 1.2; t.ragT = 0; for (const p of t.pv) p.copy(v); }
    if (throwIt) G.sfx('whoosh', c.pts[1], 0.8);
  };

  // ---------------- AI ----------------
  function findTarget(c) {
    let best = null, bd = 1e9;
    for (const o of C.list) {
      if (o === c || o.dead || o.removed) continue;
      let w;
      if (c.team === 'enemy') { if (o.team === 'enemy' || o.team === 'neutral' && Math.random() < 0.3) continue; if (o.st.invis > 0) continue; w = o.team === 'decoy' ? 0.25 : o.team === 'neutral' ? 1.6 : 1; }
      else if (c.team === 'ally') { if (o.team !== 'enemy') continue; w = 1; }
      else continue;
      const d = c.pos.distanceTo(o.pos) * w; if (d < bd && d < 85) { bd = d; best = o; }
    }
    return best;
  }
  const _rc = {};
  function los(c, t) { _v.copy(c.pts[0]); _v2.subVectors(t.pts[1], _v); const d = _v2.length(); _v2.divideScalar(d); return !G.world.raycast(_v, _v2, d - 0.5, _rc) || _rc.col === 'ground'; }
  C.los = los;
  let IDLES = null;
  function think(c, dt) {
    const a = c.ai, T = c.T;
    c.wish.set(0, 0, 0); c.wantJump = false; c.wantSpeed = 1;
    if (c.team === 'decoy') return;
    if ((G.mods.enemyDance && c.team === 'enemy') || c.st.dance > 0) { if (c.emote !== 1 && !c.act) C.startEmote(c, 1); return; }
    else if (c.emote === 1 && c.team === 'enemy') c.emote = -1;
    if (c.st.frozen > 0 || c.st.stun > 0 || (G.mods.enemyFreeze && c.team === 'enemy')) return;
    a.retarget -= dt; a.cd -= dt;
    if (c.team === 'neutral') {
      if (a.retarget <= 0) { a.retarget = 0.5; a.threat = C.nearest(c.pos, 16, o => o.team === 'enemy' && !o.dead); const n = C.nearest(c.pos, 5, o => o.team === 'player' && !o.dead); c.lookAt = n; }
      if (a.threat && !a.threat.removed) { c.scared = Math.max(c.scared || 0, 2); c.from0 = a.threat.pos; }
      if (c.act && c.act.mate) return;
      if (C.reacting(c, dt)) return;
      if (c.scared > 0) { // run for it, arms up
        c.scared -= dt; c.emote = -1; a.idle = 0; _v.subVectors(c.pos, c.from0 || G.danger.p).setY(0); if (_v.lengthSq() < 0.01) _v.set(1, 0, 0); _v.normalize(); c.wish.copy(_v); c.wantSpeed = 3.1 + (c.seed % 1);
      } else if (a.idle > 0) { a.idle -= dt; if (a.idle <= 0) c.emote = -1; }
      else { // stroll from corner to corner, stop now and then
        const W = G.world, B = 40, j = (c.seed % 1) * 0.5 + 10.5;
        if (!a.wp) { a.bi = G.clamp(Math.floor((c.pos.x + W.half) / B), 0, W.N - 1); a.bj = G.clamp(Math.floor((c.pos.z + W.half) / B), 0, W.N - 1); a.cn = Math.floor(Math.random() * 4); a.wp = new V(); a.cw = Math.random() < 0.5 ? 1 : 3; a.set = true; }
        if (a.set) { const ox = a.cn === 0 || a.cn === 3 ? j : 50 - j, oz = a.cn < 2 ? j : 50 - j; a.wp.set(-W.half + a.bi * B + ox, 0, -W.half + a.bj * B + oz); a.set = false; a.wt = 0; }
        _v.subVectors(a.wp, c.pos).setY(0); const d = _v.length(); a.wt += dt;
        if (d < 1 || a.wt > 28) {
          a.set = true; const r = Math.random();
          if (r < 0.3) { const e = a.cn; if ((e === 1 || e === 2) && a.bi < W.N - 1 && Math.random() < 0.5) { a.bi++; a.cn = e === 1 ? 0 : 3; } else if ((e === 2 || e === 3) && a.bj < W.N - 1) { a.bj++; a.cn = e === 2 ? 1 : 0; } else if ((e === 0 || e === 3) && a.bi > 0) { a.bi--; a.cn = e === 0 ? 1 : 2; } else a.cn = (e + a.cw) % 4; }
          else a.cn = (a.cn + a.cw) % 4;
          if (r > 0.6) { a.idle = 2 + Math.random() * 5; if (Math.random() < 0.6) C.startEmote(c, G.pick(IDLES || (IDLES = ['Wave', 'Laugh', 'Shrug', 'Think', 'Think', 'Clap', 'Flex', 'Air guitar'].map(C.emoteId)))); }
        } else { c.wish.copy(_v.divideScalar(d)); c.wantSpeed = 0.75 + (c.seed % 1) * 0.35; }
      }
    } else {
      if (a.retarget <= 0) { a.retarget = 0.4 + Math.random() * 0.4; a.mad = Math.max(0, (a.mad || 0) - a.retarget); a.target = a.mad > 0 && a.target && !a.target.dead && !a.target.removed ? a.target : findTarget(c); a.lad = a.target && !T.gun && !T.ghost && c.scale < 1.3 && a.target.pos.y > c.pos.y + 3 ? G.world.ladderFor(a.target.pos) : null; }
      if (c.climb) { c.climbV = 1; return; }
      const t = a.target && !a.target.removed && !a.target.dead ? a.target : null;
      if (!t) { a.wt -= dt; if (a.wt <= 0) { a.wt = 3 + Math.random() * 4; a.wdir = Math.random() * 6.28; } c.wish.set(Math.sin(a.wdir), 0, Math.cos(a.wdir)); c.wantSpeed = 0.4; }
      else {
        const dx = t.pos.x - c.pos.x, dz = t.pos.z - c.pos.z, dist = Math.hypot(dx, dz) + 1e-4;
        let ux = dx / dist, uz = dz / dist;
        if (c.st.flee > 0) { ux = -ux; uz = -uz; c.wish.set(ux, 0, uz); c.wantSpeed = 1.3; }
        else if (T.gun) {
          if (dist > 17) c.wish.set(ux, 0, uz); else if (dist < 7) c.wish.set(-ux, 0, -uz); else { c.wish.set(-uz * a.strafe, 0, ux * a.strafe); c.wantSpeed = 0.5; if (Math.random() < dt * 0.3) a.strafe *= -1; }
          c.yaw = Math.atan2(dx, dz); c.pitch = Math.atan2(t.pts[1].y - c.pts[1].y, dist);
          if (a.cd <= 0 && dist < 50 && c.st.stun <= 0) { a.cd = (1 / T.rate) * (0.7 + Math.random() * 0.6); if (los(c, t)) G.items.npcShoot(c, t); }
        } else if (a.lad && a.lad.b.alive) { // the target is on a roof: run around to the ladder and climb after them
          const l = a.lad, b = l.b, out = (c.pos.x - l.x) * l.nx + (c.pos.z - l.z) * l.nz, lat = (c.pos.x - l.x) * l.nz - (c.pos.z - l.z) * l.nx; let gx = l.x + l.nx * 0.7, gz = l.z + l.nz * 0.7;
          if (out < 0.28) { if (l.nx) { gz = b.z + (c.pos.z > b.z ? 1 : -1) * (b.d / 2 + 1); gx = l.x + l.nx; } else { gx = b.x + (c.pos.x > b.x ? 1 : -1) * (b.w / 2 + 1); gz = l.z + l.nz; } }
          else if (out < 1 && Math.abs(lat) < 0.5 && !(c.grabT > G.time)) C.grab(c, l, false);
          const ex = gx - c.pos.x, ez = gz - c.pos.z, ed = Math.hypot(ex, ez) || 1; c.wish.set(ex / ed, 0, ez / ed); c.yaw = Math.atan2(ex, ez);
        } else {
          const reach = (T.range || 1.35) * c.scale + 0.25 * t.scale;
          if (dist > reach * 0.85 || Math.abs(t.pos.y - c.pos.y) > 1.5 * c.scale) c.wish.set(ux, 0, uz);
          else if (a.cd <= 0) { C.act(c, T.atk || 'swipe'); a.cd = T.cd || 1.1; }
          c.yaw = Math.atan2(dx, dz);
          if (c.type === 'titan') { a.bt = (a.bt || 0) - dt; if (a.bt <= 0) { a.bt = 0.5; const b = G.world.buildingAt(_v.set(c.pos.x + ux * 3, 1, c.pos.z + uz * 3)); if (b) G.world.destroyBuilding(b, c.pos.clone()); } if (dist < 8 && a.cd <= 0) { C.act(c, 'stomp'); a.cd = T.cd; } }
          if (t.pos.y > c.pos.y + 1.2 && dist < 3 && c.onGround && Math.random() < dt * 2) c.wantJump = true;
        }
      }
    }
    // unstick
    const moved = Math.hypot(c.pos.x - a.lastPos.x, c.pos.z - a.lastPos.z) / Math.max(dt, 1e-3);
    a.lastPos.copy(c.pos);
    if (c.wish.lengthSq() > 0.1 && moved < 0.35 * c.speed * c.wantSpeed && !c.act) { a.stuckT += dt; if (a.stuckT > 0.5) { a.stuckT = 0; a.side = Math.random() < 0.5 ? 1 : -1; a.sideT = 0.8 + Math.random(); if (Math.random() < 0.4) c.wantJump = true; } }
    else a.stuckT = Math.max(0, a.stuckT - dt);
    if (a.sideT > 0) { a.sideT -= dt; const an = a.side * 1.3, cs = Math.cos(an), sn = Math.sin(an), x = c.wish.x, z = c.wish.z; c.wish.set(x * cs - z * sn, 0, x * sn + z * cs); }
    if (c.wish.lengthSq() > 0.01 && !T.gun) c.yaw = c.team === 'enemy' && a.sideT <= 0 && a.target ? c.yaw : Math.atan2(c.wish.x, c.wish.z);
    if (c.wish.lengthSq() > 0.01 && c.team === 'neutral') c.yaw = Math.atan2(c.wish.x, c.wish.z);
  }

  // ---------------- ladders ----------------
  function ease(c, k) { for (let i = 0; i < NP; i++) c.from[i].copy(c.pts[i]); c.blend = k; }
  C.grab = function (c, l, top) {
    if (c.climb || c.rag || c.dead || c.car) return; if (c.hold) C.release(c, 0);
    ease(c, 0.6); c.climb = l; c.climbV = 0; c.act = null; c.emote = -1; c.grapple = null; c.vel.set(0, 0, 0); if (top) c.pos.y = l.top - 0.35; G.sfx('metal', c === G.player ? null : c.pos, 0.25, 1.5);
  };
  function climb(c, dt) { // returns true while on the ladder
    const l = c.climb, s = c.scale;
    if (!l.b.alive || l.b.fall) { c.climb = null; c.onGround = false; return false; }
    if (c.wantJump) { c.climb = null; c.grabT = G.time + 0.5; c.onGround = false; c.vel.set(l.nx * 6, 5.5, l.nz * 6); c.wish.set(0, 0, 0); if (c === G.player) G.sfx('jump', null, 0.5); return false; }
    const v = (c.st.frozen > 0 ? 0 : c.climbV || 0) * (c.team === 'player' ? 6.5 : 3.6) * (c.st.fast > 0 ? 1.6 : 1) * (v0 => v0 < 0 ? 1.5 : 1)(c.climbV || 0), y0 = c.pos.y, o = 0.3 + 0.28 * s;
    c.vel.set(0, G.damp(c.vel.y, v, 16, dt), 0); c.pos.x = G.damp(c.pos.x, l.x + l.nx * o, 16, dt); c.pos.z = G.damp(c.pos.z, l.z + l.nz * o, 16, dt); c.pos.y += c.vel.y * dt;
    let d = Math.atan2(-l.nx, -l.nz) - c.yaw; while (d > Math.PI) d -= 6.28319; while (d < -Math.PI) d += 6.28319; c.yaw += d * Math.min(1, dt * 14);
    c.onGround = true; c.air = 0; c.anim.spd = 0;
    if (Math.floor(y0 / 0.4) !== Math.floor(c.pos.y / 0.4) && (c === G.player || c.pos.distanceToSquared(G.camera.position) < 300)) G.sfx('step', c === G.player ? null : c.pos, 0.22, 1.7 + Math.random() * 0.2);
    if (c.pos.y <= 0) { c.pos.y = 0; if (v < 0) { ease(c, 0.5); c.climb = null; c.grabT = G.time + 0.4; } }
    else if (c.pos.y >= l.top) { ease(c, 0.6); c.climb = null; c.grabT = G.time + 0.5; c.pos.set(l.x + l.nx * 0.25, l.top, l.z + l.nz * 0.25); c.vel.set(-l.nx * 5, 0, -l.nz * 5); }
    return true;
  }
  // ---------------- movement ----------------
  const DUST = new Col(0x8f887c), SPL = new Col(0xa9bac6);
  C.stride = v => Math.min(v, 2.5) * 3.5 + Math.max(0, v - 2.5) * 0.85; // steps get longer, not just quicker
  function move(c, dt) {
    if (c.climb && climb(c, dt)) return;
    const m = G.mods, s = c.scale, st = c.st;
    const isP = c.team === 'player';
    let spd = c.speed * c.wantSpeed * (isP ? m.speed : 1) * (st.glue > 0 ? 0.4 : 1) * (st.fast > 0 ? 1.8 : 1) * (0.75 + 0.25 * s);
    if (st.frozen > 0) spd = 0;
    if (c.act && c.act.k === 'revive') spd = 0;
    const ground = c.onGround, ice = m.friction < 0.6;
    const acc = ground ? (ice ? 1.2 : isP ? 14 : 10) : (c.T.ghost ? 6 : isP ? 6.5 : 3.5);
    c.vel.x = G.damp(c.vel.x, c.wish.x * spd, acc, dt); c.vel.z = G.damp(c.vel.z, c.wish.z * spd, acc, dt);
    if (c.T.ghost) {
      const ty = c.ai.target ? c.ai.target.pos.y + 1.4 + Math.sin(G.time * 2 + c.seed) * 0.5 : 2;
      c.vel.y = G.damp(c.vel.y, (ty - c.pos.y) * 2, 3, dt);
      c.pos.addScaledVector(c.vel, dt); c.onGround = false; c.air = 0; if (c.pos.y < 0) c.pos.y = 0;
      c.anim.spd = 0; return;
    }
    c.vel.y -= 22 * m.gravity * (st.lowgrav > 0 ? 0.35 : 1) * dt;
    if (isP && m.fly > 0 && c.jumpHeld) c.vel.y = Math.min(c.vel.y + 46 * m.fly * dt, 9 * m.fly);
    if ((m.wind.x || m.wind.z) && !G.survive.calm(c)) c.vel.addScaledVector(m.wind, dt * (ground ? 0.3 : 0.9) / Math.max(1, s));
    let inWater = false;
    if (c.pos.y + 1.0 * s < m.water) { inWater = true; c.vel.y += 22 * 1.25 * dt; c.vel.multiplyScalar(1 - 1.8 * dt); }
    if (c.wantJump && (ground || inWater)) { c.vel.y = (isP ? 9.6 : 8.2) * m.jump * Math.sqrt(s) * (st.spring > 0 ? 1.9 : 1); if (c === G.player) G.sfx('jump', null, 0.5); }
    if (m.glide && isP && c.vel.y < -11 && (c.jumpHeld || c.kind === 'bot')) c.vel.y = G.damp(c.vel.y, -11, 9, dt); // hold jump to land softly
    if (c.vel.y < -45) c.vel.y = -45;
    const py0 = c.pos.y, vy0 = c.vel.y;
    // fast movers are stepped so they cannot pass through walls
    let g = false; const ns = Math.min(6, Math.ceil(c.vel.length() * dt / (0.28 * Math.max(0.6, s)))) || 1;
    for (let k = 0, y0 = py0; k < ns; k++) { c.pos.addScaledVector(c.vel, dt / ns); g = G.world.charCollide(c.pos, c.vel, 0.3 * s, 1.8 * s, y0); if (G.phys.charVs(c, 0.3 * s, 1.8 * s)) g = true; y0 = c.pos.y; }
    if (c.pos.y <= 0) {
      const imp = -c.vel.y; c.pos.y = 0;
      if (m.bounce > 0 && imp > 4) { c.vel.y = imp * 0.82 * m.bounce; g = false; } else { c.vel.y = 0; g = true; }
    }
    if (g && !c.onGround) {
      const imp = -vy0;
      if (imp > 3) c.sqv += Math.min(5.5, imp * 0.32);
      if (imp > 9 && c === G.player) { G.sfx('land', null, 0.5); G.fx.dust(c.pos, 3, 0.7); }
      if (imp > 21 && !(m.bounce > 0)) { C.damage(c, (imp - 21) * 2.5, null); if (imp > 26) C.ragdoll(c, 1.5); G.fx.dust(c.pos, 6, 1.2); }
    }
    c.onGround = g; c.air = g ? 0 : c.air + dt;
    const lim = G.world.half + 140; c.pos.x = G.clamp(c.pos.x, -lim, lim); c.pos.z = G.clamp(c.pos.z, -lim, lim);
    const hs = Math.hypot(c.vel.x, c.vel.z);
    const ph0 = c.anim.phase; c.anim.spd = hs; c.anim.phase += dt * C.stride(hs / Math.max(0.5, s));
    if (g && hs > 1 && Math.floor(ph0 / Math.PI) !== Math.floor(c.anim.phase / Math.PI) && (c === G.player || c.pos.distanceToSquared(G.camera.position) < 400)) { const wet = G.env.wet > 0.4 && c.pos.y < 0.1; G.sfx(wet ? 'stepwet' : s > 2 ? 'land' : 'step', c === G.player ? null : c.pos, (c === G.player ? 0.16 : 0.3) * Math.min(1.5, 0.5 + hs / 12), 1 / Math.sqrt(s)); if (wet && hs > 4) for (let i = 0; i < 5; i++) G.fx.N.spawn(c.pos.x, 0.05, c.pos.z, (Math.random() - 0.5) * 3, 1.5 + Math.random() * 1.5, (Math.random() - 0.5) * 3, SPL, 0.05, 0.35, 14, 0, 0.05, 0.7); }
    if (isP && g && hs > 8 && Math.random() < dt * 9) G.fx.N.spawn(c.pos.x, 0.08 + c.pos.y, c.pos.z, -c.vel.x * 0.1, 0.5, -c.vel.z * 0.1, DUST, 0.35, 0.6, -0.1, 1, 0.9, 0.22, 1);
  }

  // ---------------- per-frame ----------------
  C.update = function (dt) {
    const m = G.mods;
    for (let i = C.list.length - 1; i >= 0; i--) {
      const c = C.list[i];
      if (c.removed) continue;
      const st = c.st;
      for (const k in st) if (st[k] > 0) st[k] -= dt;
      if (c.flash > 0) c.flash -= dt;
      if (c.spawnProt > 0) c.spawnProt -= dt;
      if (c.kind === 'remote') { G.net.updateRemote(c, dt); continue; }
      if (c.team !== 'enemy') G.survive.tick(c, dt);
      if (!c.dead) {
        if (st.burn > 0) { C.damage(c, 7 * dt, c.lastSrc); if (Math.random() < 0.5) G.fx.fire(c.pts[1], 1, 0.6 * c.scale); }
        if (st.poison > 0) { C.damage(c, 5 * dt, c.lastSrc); if (Math.random() < 0.15) G.fx.puff(c.pts[0], 0x7cff3a, 1); }
        if (c.team !== 'enemy') {
          if (m.heal > 0) c.hp = Math.min(c.maxHp, c.hp + m.heal * dt);
        }
        if (c.hold && (c.hold.removed || (c.hold.kind !== 'remote' && c.hold.heldBy !== c))) c.hold = null;
        if (c.hold) { c.holdT += dt; if (c.holdT > 8) C.release(c, 0); }
      } else {
        c.deadT += dt;
        if (c !== G.player && c.kind !== 'bot' && c.deadT > 7) { C.remove(c); continue; }
      }
      // scale
      let ts = c.base * (st.shrink > 0 ? 0.5 : 1) * (st.grow > 0 ? 2.1 : 1) * (c.team === 'player' ? m.playerScale : 1);
      c.scale = G.damp(c.scale, ts, 4, dt);
      if (c.kind === 'npc' && !c.dead && !c.rag) think(c, dt);
      else if (c.kind === 'bot' && !c.dead && !c.rag) G.bots.think(c, dt);
      if (c.act) { c.act.t += dt; const A = ACTS[c.act.k]; if (!c.act.done && c.act.t >= A.h) { c.act.done = true; resolveAct(c); } if (c.act && c.act.t >= A.d) { const q = c.act; c.act = null; if (q.then) C.startEmote(c, C.emoteId(q.then)); else if (q.mate && c.team === 'neutral') C.startEmote(c, C.emoteId(A.then)); } }
      if (c.act && ACTS[c.act.k].pal && c.act.to) { // face each other and keep the right distance
        const o = c.act.to, A = ACTS[c.act.k]; if (o.removed || o.dead || (c.act.t > A.h && c.wish.lengthSq() > 0.2 && you(c))) c.act = null;
        else { _v.subVectors(o.pos, c.pos).setY(0); const d = _v.length() || 1; c.yaw += wrap(Math.atan2(_v.x, _v.z) - c.yaw) * Math.min(1, dt * 16); c.wish.copy(_v).multiplyScalar(G.clamp((d - (A.gap || 0.9) * (c.scale + o.scale) / 2) * 7, -5, 9) / d / Math.max(1, c.speed)); c.wantSpeed = 1; c.lookAt = o; }
      }
      const sl = !c.act && c.emote >= 0 && C.emoteOpt(c.emote).slide; if (sl && c.wish.lengthSq() < 0.01) { c.wish.set(-Math.sin(c.yaw) * sl / c.speed, 0, -Math.cos(c.yaw) * sl / c.speed); c.wantSpeed = 1; }
      if (c.car) { // sitting in a car: the car moves us
        const b = c.car; if (b.dead || c.dead || b.burnt) G.phys.exitCar(c); else { c.pos.set(b.pos.x, b.pos.y - 0.55, b.pos.z); c.vel.copy(b.vel); c.yaw = G.phys.yawOf(b); c.anim.spd = 0; c.onGround = true; c.air = 0; c.rag = false; c._pv = null; placePose(c, dt); continue; }
      }
      if (c.rag) {
        c.ragT += dt;
        const n = dt > 1 / 45 ? 2 : 1;
        for (let k = 0; k < n; k++) ragStep(c, dt / n);
        let lowY = 1e9; for (const j of [2, 8, 10]) lowY = Math.min(lowY, c.pts[j].y);
        c.pos.set(c.pts[2].x, Math.max(0, lowY - 0.1), c.pts[2].z);
        c.onGround = false;
        // players are back on their feet almost as soon as they land; everyone else lies there a while
        const me = own(c), min = me ? Math.min(0.5, c.ragMin * 0.3) : c.ragMin;
        if (!c.dead && !c.heldBy) {
          let sp = 0, vy = 0; for (const p of c.pv) { sp += p.lengthSq(); vy += p.y; }
          c.restT = Math.abs(vy / NP) < 1.2 && sp / NP < 36 ? (c.restT || 0) + dt : 0; // landed, not just at the top of the arc
          if (c.ragT > min && ((me ? c.restT > 0.15 : sp / NP < 2.5) || c.ragT > min + 4)) getUp(c);
        }
        if (c.heldBy && (c.heldBy.removed || c.heldBy.rag || c.heldBy.dead || (c.heldBy.kind !== 'remote' && c.heldBy.hold !== c))) { c.heldBy = null; c.ragMin = 0.8; c.ragT = 0; }
      } else {
        move(c, dt);
        if (c.blend > 0) c.blend = Math.max(0, c.blend - dt * (own(c) ? 5 : 2.2));
        // phones: people out of view or far away move their arms and legs every third frame only, in between the whole body slides along
        const pp = c._pp || (c._pp = new V()), ld = c._ld = (c._ld || 0) + dt;
        if (G.quality < 1 && c !== G.player && !c.act && !(c.blend > 0) && (c._lz = (c._lz || 0) + 1) % 3 && !G.seen(c.pts[2], 3 * c.scale, 45 * Math.max(1, c.scale))) { _v.subVectors(c.pos, pp); if (_v.lengthSq() < 25) for (const q of c.pts) q.add(_v); else placePose(c, 0); }
        else { c._ld = 0; feel(c, ld); placePose(c, ld); }
        pp.copy(c.pos);
      }
    }
    // separation
    const L2 = C.list;
    for (let i = 0; i < L2.length; i++) {
      const a = L2[i]; if (a.rag || a.removed || a.T.ghost || a.car) continue;
      for (let j = i + 1; j < L2.length; j++) {
        const b = L2[j]; if (b.rag || b.removed || b.T.ghost || b.car) continue;
        const dx = b.pos.x - a.pos.x, dz = b.pos.z - a.pos.z, r = 0.32 * (a.scale + b.scale), d2 = dx * dx + dz * dz;
        if (d2 >= r * r || d2 < 1e-6 || Math.abs(a.pos.y - b.pos.y) > 1.5) continue;
        if (a.act && a.act.to === b && ACTS[a.act.k].pal && d2 > r * r * 0.7) continue; // close enough to hug
        const d = Math.sqrt(d2), k = (r - d) / d * 0.5;
        const wa = a.kind === 'remote' ? 0 : b.kind === 'remote' ? 2 : 1, wb = 2 - wa;
        a.pos.x -= dx * k * wa; a.pos.z -= dz * k * wa; b.pos.x += dx * k * wb; b.pos.z += dz * k * wb;
      }
    }
  };

  // ---------------- render ----------------
  const tc = [new Col(), new Col(), new Col(), new Col(), new Col(), new Col()];
  const tUp = new V(), tLat = new V(), tFw = new V(), tHy = new V(), tHc = new V(), tA = new V(), tB = new V(), tFf = new V(), tLx = new V(), tFy = new V();
  // [from, to, width, length, depth, centre from joint, then the darker hand or foot: width, height, depth, distance from joint, forward offset]
  const CUBES = [[11, 3, 0.16, 0.34, 0.17, 0.14], [3, 4, 0.14, 0.34, 0.15, 0.16, 0.16, 0.13, 0.17, 0.33, 0], [12, 5, 0.16, 0.34, 0.17, 0.14], [5, 6, 0.14, 0.34, 0.15, 0.16, 0.16, 0.13, 0.17, 0.33, 0], [13, 7, 0.18, 0.42, 0.21, 0.2], [7, 8, 0.16, 0.4, 0.18, 0.2, 0.18, 0.12, 0.3, 0.37, 0.05], [14, 9, 0.18, 0.42, 0.21, 0.2], [9, 10, 0.16, 0.4, 0.18, 0.2, 0.18, 0.12, 0.3, 0.37, 0.05]];
  function basis(x, y, z, sx, sy, sz, px, py, pz) { const e = _m.elements; e[0] = x.x * sx; e[1] = x.y * sx; e[2] = x.z * sx; e[3] = 0; e[4] = y.x * sy; e[5] = y.y * sy; e[6] = y.z * sy; e[7] = 0; e[8] = z.x * sz; e[9] = z.y * sz; e[10] = z.z * sz; e[11] = 0; e[12] = px; e[13] = py; e[14] = pz; e[15] = 1; return e; }
  function setI(mesh, i, e, color) { mesh.instanceMatrix.array.set(e, i * 16); color.toArray(mesh.instanceColor.array, i * 3); }
  // first person: the arms hold the item steady in front of the eyes instead of following the third person pose
  const vF = new V(), vR = new V(), vU = new V(), vH = new V(), vD = new V(), vE = new V();
  function viewPts(c) {
    const P = c._fp || (c._fp = REST.map(() => new V())), s = c.scale, cam = G.camera; for (let i = 0; i < NP; i++) P[i].copy(c.pts[i]);
    const it = c.held != null ? G.items.ITEMS[c.held] : null, on = it && !c.rag && !c.climb && !c.hold && !c.dead && c.emote < 0 && !(c.st.dance > 0) && !(c.act && c.act.k !== 'use');
    const k = c._vm = G.damp(c._vm || 0, on ? 1 : 0, on ? 10 : 22, G.rdt || 0.016); if (k < 0.02) return P;
    vR.set(1, 0, 0).applyQuaternion(cam.quaternion); vU.set(0, 1, 0).applyQuaternion(cam.quaternion); vF.set(0, 0, -1).applyQuaternion(cam.quaternion);
    const w = c.onGround ? Math.min(1, c.anim.spd / 10) : 0, bx = Math.sin(c.anim.phase) * 0.014 * w, by = -Math.abs(Math.cos(c.anim.phase)) * 0.016 * w - G.clamp(c.vel.y, -8, 8) * 0.003, gun = it && it.b.c === 'g', aim = c._ads = G.damp(c._ads || 0, G.input.aim && gun ? 1 : 0, 14, G.rdt || 0.016), kick = G.clamp(G.game.recoilV * 1.6, 0, 0.12);
    const hand = (h, e, sh, r, u, f, side) => {
      vH.copy(cam.position).addScaledVector(vR, (r + bx) * s).addScaledVector(vU, (u + by) * s).addScaledVector(vF, (f - kick) * s); P[h].lerp(vH, k);
      vD.subVectors(P[h], P[sh]); const d = vD.length() || 1e-3, m = (UA + FA - 0.01) * s; vD.divideScalar(d); if (d > m) P[sh].copy(P[h]).addScaledVector(vD, -m);
      const dd = Math.min(d, m), x = dd / 2, y = Math.sqrt(Math.max(0, UA * FA * s * s - x * x)); vE.copy(vU).multiplyScalar(-1).addScaledVector(vR, side * 0.5); vE.addScaledVector(vD, -vE.dot(vD)).normalize(); P[e].copy(P[sh]).addScaledVector(vD, x).addScaledVector(vE, y);
    };
    const sx = G.lerp(0.23, 0.0, aim), sy = G.lerp(-0.3, -0.27, aim) - G.look.dip(c) * 0.05;
    if (gun) { hand(6, 5, 12, sx, sy, 0.6, 1); hand(4, 3, 11, sx - 0.1, sy - 0.09, 0.56, -1); } else hand(6, 5, 12, 0.27, -0.24, 0.48, 1);
    return P;
  }
  C.render = function () {
    let bi = 0, ti = 0, ei = 0; const FP = G.game.fpOn;
    const cam = G.camera.position, bh = G.mods.bigHeads;
    for (const c of C.list) {
      if (c.removed) continue;
      if (ti >= 150) break;
      const far = c.pts[2].distanceToSquared(cam) > 160000 || (c !== G.player && !G.seen(c.pts[2], 2.6 * c.scale, 170 * Math.max(1, c.scale)));
      if ((c.st.invis > 0 && c !== G.player) || far || c.car || c.carNet) { if (c.model) c.model.visible = false; continue; }
      const fpv = FP && c === G.player, P = fpv ? viewPts(c) : c.pts, s = c.scale;
      for (let k = 0; k < 6; k++) {
        tc[k].copy(c.col[k]);
        if (k === 5) continue;
        if (c.flash > 0) tc[k].lerp(WHITE, 0.7);
        else if (c.st.frozen > 0) tc[k].lerp(ICE, 0.65);
        else if (c.st.burn > 0) tc[k].lerp(BURN, 0.25 + 0.15 * Math.sin(G.time * 20));
        else if (c.st.poison > 0) tc[k].lerp(TOX, 0.3);
        else if (c.st.grow > 0 && c.team === 'player') tc[k].lerp(GOLD, 0.1);
        if (c.dead && c !== G.player) tc[k].multiplyScalar(0.6);
        if (c.st.invis > 0) tc[k].multiplyScalar(0.35);
      }
      ti++;
      tUp.subVectors(P[1], P[2]); const th = tUp.length() || 1; tUp.divideScalar(th);
      tLat.subVectors(P[11], P[12]); tLat.addScaledVector(tUp, -tLat.dot(tUp)); if (tLat.lengthSq() < 1e-8) tLat.set(1, 0, 0); tLat.normalize();
      tFw.crossVectors(tLat, tUp);
      const p2 = P[2], bx = (o, w, h, d, col) => setI(C.boxM, bi++, basis(tLat, tUp, tFw, w * s, h * s, d * s, p2.x + tUp.x * o * s, p2.y + tUp.y * o * s, p2.z + tUp.z * o * s), col);
      bx(0, 0.36, 0.22, 0.25, tc[1]); bx(0.37, 0.48, 0.52, 0.29, tc[1]);
      for (const q of CUBES) {
        const a = P[q[0]]; tA.subVectors(P[q[1]], a); const len = tA.length(); if (len < 1e-4) continue; tA.divideScalar(len);
        const ax = Math.abs(tA.dot(tLat)) < 0.85 ? tLat : tFw; // pick a stable sideways axis
        tB.copy(ax).addScaledVector(tA, -ax.dot(tA)).normalize(); tFf.crossVectors(tA, tB).negate(); tA.negate(); tFf.crossVectors(tB, tA);
        const c0 = -q[5] * s; setI(C.boxM, bi++, basis(tB, tA, tFf, q[2] * s, q[3] * s, q[4] * s, a.x + tA.x * c0, a.y + tA.y * c0, a.z + tA.z * c0), tc[1]);
        if (q[6]) { const c1 = -q[9] * s, f = q[10] * s; setI(C.boxM, bi++, basis(tB, tA, tFf, q[6] * s, q[7] * s, q[8] * s, a.x + tA.x * c1 + tFf.x * f, a.y + tA.y * c1 + tFf.y * f, a.z + tA.z * c1 + tFf.z * f), tc[3]); }
      }
      // cube head with two dark eyes, turned towards what the person is looking at
      const hs = 0.36 * s * bh;
      tHy.subVectors(P[0], P[1]); if (tHy.lengthSq() < 1e-8) tHy.set(0, 1, 0); tHy.normalize();
      tLx.copy(tLat).addScaledVector(tHy, -tLat.dot(tHy)).normalize(); tFy.crossVectors(tLx, tHy);
      if (!c.rag && (c.hy || c.hp2)) { const a = Math.cos(c.hy), b = Math.sin(c.hy); tA.copy(tLx); tLx.multiplyScalar(a).addScaledVector(tFy, -b); tFy.multiplyScalar(a).addScaledVector(tA, b); const e = Math.cos(c.hp2 * 0.7), f = Math.sin(c.hp2 * 0.7); tA.copy(tHy); tHy.multiplyScalar(e).addScaledVector(tFy, -f); tFy.multiplyScalar(e).addScaledVector(tA, f); }
      tHc.copy(P[0]).addScaledVector(tHy, (hs - 0.36 * s) / 2);
      if (fpv) tHc.copy(cam); // we look out from inside our own head: it is invisible from there but still casts a shadow
      setI(C.boxM, bi++, basis(tLx, tHy, tFy, hs, hs, hs, tHc.x, tHc.y, tHc.z), tc[0]);
      const eh = c.dead ? 0.04 : (G.time + c.seed) % 3.7 < 0.12 ? 0.05 : 0.28; // blink
      if (!fpv) for (const sd of [1, -1]) {
        tA.copy(tHc).addScaledVector(tFy, hs * 0.5).addScaledVector(tLx, sd * hs * 0.236).addScaledVector(tHy, hs * 0.083);
        setI(C.eyeM, ei++, basis(tLx, tHy, tFy, hs * 0.194, hs * eh, hs * 0.06, tA.x, tA.y, tA.z), tc[5]);
      }
      if (!fpv) G.gear.draw(c, P, tLat, tUp, tFw, tLx, tHy, tFy, tHc, hs);
      if (c.st.shield > 0 && !fpv) G.fx.bubble(P[1], 1.3 * s, 0x66ccff);
      if (c === G.player && G.mods.god && !fpv) G.fx.bubble(P[1], 1.2 * s, 0xffd447);
      // held item model
      if (c.held != null && !c.dead) {
        if (!c.model || c.modelId !== c.held) { if (c.model) G.scene.remove(c.model); c.model = G.items.model(c.held); c.modelId = c.held; G.scene.add(c.model); }
        c.model.visible = !(c.tossT > G.time); // thrown away for a moment
        c.model.position.copy(P[6]);
        const it = G.items.ITEMS[c.held]; if (fpv && c._vm > 0.5 && it.b.c === 'g') c.model.position.addScaledVector(vU, 0.075 * s).addScaledVector(vF, 0.06 * s); // sits on top of the fist
        if (fpv && c._vm > 0.5 && (it.b.c === 'g' || it.b.c === 'x')) G.camera.getWorldDirection(tA);
        else if (!c.rag && (it.b.c === 'g' || it.b.c === 'x')) tA.set(Math.sin(c.yaw) * Math.cos(c.pitch), Math.sin(c.pitch), Math.cos(c.yaw) * Math.cos(c.pitch));
        else if (fpv && c._vm > 0.5) tA.set(0.12, 0.8, -0.62).applyQuaternion(G.camera.quaternion);
        else tA.subVectors(P[6], P[5]).normalize().addScaledVector(tUp, 0.8).normalize();
        c.model.lookAt(tA.add(P[6]));
        c.model.scale.setScalar(s); G.look.hold(c, fpv && c._vm > 0.5);
      } else if (c.model) { G.scene.remove(c.model); c.model = null; }
    }
    C.boxM.count = bi; C.eyeM.count = ei;
    for (const m of [C.boxM, C.eyeM]) G.upload(m);
    G.fx.bubblesEnd();
  };
  C.handPos = (c, out) => out.copy(c.pts[6]);
})(window.G);
