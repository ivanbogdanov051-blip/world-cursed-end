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
      hp: o.hp || T.hp || 100, maxHp: o.hp || T.hp || 100, speed: o.speed || T.spd || 4.6,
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
  const EMOTES = C.EMOTES = [
    ['Wave', t => arm(1, 0.32, 1.58, 0.05, 0.36 + Math.sin(t * 9) * 0.13, 1.9, 0.1)],
    ['Dance', t => { const b = Math.sin(t * 7), a = Math.abs(Math.cos(t * 7)); shift(b * 0.07, -a * 0.05, 0); L[2].x += b * 0.05; L[13].x += b * 0.05; L[14].x += b * 0.05; arm(0, 0.3, 1.25 + a * 0.2, 0.15, 0.25, 1.3 + a * 0.45, 0.35); arm(1, 0.3, 1.45 - a * 0.1, 0.15, 0.3, 1.7 - a * 0.5, 0.25); L[7].z += 0.14 * a; L[9].z += 0.14 * (1 - a); L[7].y += 0.05 * a; L[8].y += 0.08 * a; }],
    ['Disco', t => { const p = Math.floor(t * 2) % 2; if (p) { arm(1, 0.32, 1.62, 0.05, 0.42, 1.95, 0.1); arm(0, 0.25, 1.15, 0.05, 0.3, 0.86, 0.1); } else { arm(0, 0.32, 1.62, 0.05, 0.42, 1.95, 0.1); arm(1, 0.25, 1.15, 0.05, 0.3, 0.86, 0.1); } shift((p ? 1 : -1) * 0.05, 0, 0); }],
    ['Clap', t => { const o = Math.abs(Math.sin(t * 9)) * 0.12; arm(0, 0.28, 1.22, 0.2, 0.04 + o, 1.33, 0.38); arm(1, 0.28, 1.22, 0.2, 0.04 + o, 1.33, 0.38); }],
    ['Bow', t => { lean(0.8 * Math.min(1, t * 3)); arm(1, 0.15, 1.2, 0.15, -0.05, 1.15, 0.2); }],
    ['Salute', t => arm(1, 0.32, 1.48, 0.2, 0.1, 1.74, 0.14)],
    ['Cheer', t => { const j = Math.abs(Math.sin(t * 6)) * 0.15; shift(0, j, 0, true); arm(0, 0.3, 1.6, 0, 0.36, 1.95, 0.05); arm(1, 0.3, 1.6, 0, 0.36, 1.95, 0.05); }],
    ['Laugh', t => { lean(-0.2 + Math.sin(t * 14) * 0.07); arm(0, 0.28, 1.12, 0.15, 0.12, 1.1, 0.25); arm(1, 0.28, 1.12, 0.15, 0.12, 1.1, 0.25); }],
    ['Cry', t => { lean(0.25); arm(0, 0.22, 1.3, 0.25, 0.06, 1.6 + Math.sin(t * 10) * 0.02, 0.22); arm(1, 0.22, 1.3, 0.25, 0.06, 1.6, 0.22); L[0].x += Math.sin(t * 12) * 0.02; }],
    ['Point', t => arm(1, 0.22, 1.42, 0.28, 0.22, 1.45, 0.62)],
    ['Sit', t => { shift(0, -0.5, 0.05); L[2].y = 0.45; L[13].y = 0.42; L[14].y = 0.42; leg(0, 0.13, 0.52, 0.42, 0.13, 0.08, 0.6); leg(1, 0.13, 0.52, 0.42, 0.13, 0.08, 0.6); arm(0, 0.25, 0.72, 0.2, 0.18, 0.58, 0.42); arm(1, 0.25, 0.72, 0.2, 0.18, 0.58, 0.42); }],
    ['Flex', t => { arm(0, 0.44, 1.42, 0, 0.42, 1.72, 0.02); arm(1, 0.44, 1.42, 0, 0.42, 1.72, 0.02); L[1].z += 0.03; }],
    ['Facepalm', t => { lean(0.15); arm(1, 0.25, 1.4, 0.28, 0.04, 1.66, 0.2); }],
    ['Shrug', t => { L[11].y += 0.06; L[12].y += 0.06; arm(0, 0.32, 1.15, 0.1, 0.42, 1.22, 0.3); arm(1, 0.32, 1.15, 0.1, 0.42, 1.22, 0.3); }],
    ['Robot', t => { const q = Math.floor(t * 4) % 2; arm(0, 0.25, 1.38, 0.2, 0.25, q ? 1.38 : 1.65, 0.5); arm(1, 0.25, 1.38, 0.2, 0.25, q ? 1.65 : 1.38, 0.5); L[0].x = q ? 0.04 : -0.04; }],
    ['Chicken', t => { const f = Math.abs(Math.sin(t * 10)); arm(0, 0.32 + f * 0.15, 1.3, -0.05, 0.12, 1.38, 0.05); arm(1, 0.32 + f * 0.15, 1.3, -0.05, 0.12, 1.38, 0.05); L[0].z += Math.sin(t * 10) * 0.07; shift(0, -0.06, 0); }],
    ['Spin', t => { arm(0, 0.5, 1.42, 0, 0.78, 1.42, 0); arm(1, 0.5, 1.42, 0, 0.78, 1.42, 0); }],
    ['Jumping jacks', t => { const o = (Math.sin(t * 8) + 1) / 2; shift(0, o * 0.12, 0, true); arm(0, 0.3 + o * 0.15, 1.15 + o * 0.4, 0, 0.3 + o * 0.25, 0.88 + o * 1.0, 0); arm(1, 0.3 + o * 0.15, 1.15 + o * 0.4, 0, 0.3 + o * 0.25, 0.88 + o * 1.0, 0); leg(0, 0.12 + o * 0.1, 0.53 + o * 0.12, 0.02, 0.12 + o * 0.25, 0.08 + o * 0.12, 0); leg(1, 0.12 + o * 0.1, 0.53 + o * 0.12, 0.02, 0.12 + o * 0.25, 0.08 + o * 0.12, 0); }],
    ['Think', t => { arm(1, 0.22, 1.3, 0.25, 0.05, 1.62, 0.17); arm(0, 0.2, 1.2, 0.2, -0.1, 1.25, 0.25); }],
    ['Taunt', t => { lean(-0.15); arm(1, 0.25, 1.4, 0.3, 0.2, 1.5 + Math.sin(t * 8) * 0.1, 0.55); }]
  ];
  // Moves: d duration, h hit time, r range. eff applies to target. ui true = shown in moves menu.
  const ACTS = C.ACTS = {
    kick: { n: 'Kick', d: 0.55, h: 0.22, r: 1.8, ui: 1, p: k => { const e = env(k); leg(1, 0.12, 0.53 + 0.32 * e, 0.03 + 0.45 * e, 0.12, 0.08 + 0.85 * e, 0.9 * e); lean(-0.25 * e); } },
    push: { n: 'Push', d: 0.45, h: 0.18, r: 1.7, ui: 1, p: k => { const e = env(k); arm(0, 0.25, 1.35, 0.25 + 0.15 * e, 0.2, 1.38, 0.3 + 0.35 * e); arm(1, 0.25, 1.35, 0.25 + 0.15 * e, 0.2, 1.38, 0.3 + 0.35 * e); lean(0.2 * e); } },
    hold: { n: 'Hold / throw', d: 0.3, h: 0.1, r: 1.9, ui: 1, p: k => { } },
    slap: { n: 'Slap', d: 0.4, h: 0.16, r: 1.6, ui: 1, p: k => arm(1, 0.35, 1.45, 0.2, G.lerp(0.65, -0.25, k), 1.5, 0.45) },
    uppercut: { n: 'Uppercut', d: 0.55, h: 0.28, r: 1.6, ui: 1, p: k => { const e = env(k); arm(1, 0.25, 1.1 + 0.4 * e, 0.3, 0.18, 1.0 + 0.95 * e, 0.45); lean(-0.1 * e); } },
    headbutt: { n: 'Headbutt', d: 0.5, h: 0.25, r: 1.5, ui: 1, p: k => lean(0.65 * env(k)) },
    trip: { n: 'Trip', d: 0.5, h: 0.22, r: 1.7, ui: 1, p: k => { const e = env(k); shift(0, -0.2 * e, 0); leg(1, 0.25, 0.35, 0.3 * e, 0.12 + 0.35 * e, 0.1, 0.6 * e); } },
    tackle: { n: 'Tackle', d: 0.7, h: 0.12, r: 2.2, ui: 1, p: k => { lean(0.8); arm(0, 0.25, 1.3, 0.35, 0.2, 1.3, 0.65); arm(1, 0.25, 1.3, 0.35, 0.2, 1.3, 0.65); } },
    hug: { n: 'Hug', d: 1.3, h: 0.45, r: 1.7, ui: 1, p: k => { arm(0, 0.3, 1.3, 0.3, -0.05, 1.3, 0.45); arm(1, 0.3, 1.3, 0.3, -0.05, 1.3, 0.45); } },
    highfive: { n: 'High five', d: 0.8, h: 0.35, r: 2, ui: 1, p: k => arm(1, 0.3, 1.6, 0.15, 0.3, 1.95, 0.3) },
    revive: { n: 'Revive', d: 1.2, h: 0.6, r: 2.3, ui: 1, p: k => { shift(0, -0.35, 0.1); arm(0, 0.25, 0.95, 0.3, 0.2, 0.7, 0.55); arm(1, 0.25, 0.95, 0.3, 0.2, 0.7, 0.55); } },
    swipe: { d: 0.7, h: 0.35, r: 1.4, p: k => arm(1, 0.3, 1.5, 0.3, G.lerp(0.5, -0.2, k), G.lerp(1.7, 1.0, k), 0.6) },
    stomp: { d: 1.0, h: 0.55, r: 6, p: k => { const e = env(k); leg(1, 0.12, 0.53 + 0.4 * e, 0.2 * e, 0.12, 0.08 + 0.6 * e, 0.3 * e); } },
    swing: { d: 0.42, h: 0.17, r: 2.2, p: k => arm(1, 0.32, 1.45, 0.1 + 0.2 * k, G.lerp(0.45, -0.25, k), G.lerp(1.85, 1.1, k), G.lerp(0.1, 0.7, Math.sin(k * Math.PI))) },
    throw: { d: 0.5, h: 0.2, r: 0, p: k => arm(1, 0.3, 1.55, G.lerp(-0.2, 0.3, k), 0.3, G.lerp(1.85, 1.4, k), G.lerp(-0.3, 0.6, k)) },
    use: { d: 0.35, h: 0.1, r: 0, p: k => arm(1, 0.25, 1.3, 0.25, 0.15, 1.35, 0.5) }
  };
  function animPose(c) {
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
      const r = Math.sin(c.pos.y / 0.8 * 6.28318) * 0.02; L[1].x += r; L[0].x += r; solveLimbs(); return;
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
    if (c.act) { const A = ACTS[c.act.k]; if (A) A.p(Math.min(1, c.act.t / A.d)); }
    const em = c.st.dance > 0 ? 1 : c.emote;
    if (em >= 0 && !c.act) EMOTES[em][1](G.time - c.emoteT);
    if (c.fl.lengthSq() > 1e-5) for (const i of UPPER) { const k = i === 0 ? 1.5 : 1; L[i].x += c.fl.x * k; L[i].z += c.fl.z * k; }
    solveLimbs();
    if (c.tiltX || c.tiltZ) for (const p of L) { p.x += p.y * c.tiltX; p.z += p.y * c.tiltZ; }
  }
  // weight: lean into acceleration, knees absorb landings, hits knock the upper body back, eyes follow what matters
  function feel(c, dt) {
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
      if (wind.x || wind.z) { v.x += wind.x * dt * 0.6; v.z += wind.z * dt * 0.6; }
      if (P[i].y < wl) { v.y += g * 1.3 * dt; v.multiplyScalar(1 - 2 * dt); }
      v.multiplyScalar(0.998);
      c.old[i].copy(P[i]); P[i].addScaledVector(v, dt);
    }
    if (c.heldBy && !c.heldBy.removed) {
      const h = c.heldBy, hp = h.pts;
      _v.addVectors(hp[4], hp[6]).multiplyScalar(0.5);
      _v.x += Math.sin(h.yaw) * 0.3 * h.scale; _v.z += Math.cos(h.yaw) * 0.3 * h.scale; _v.y += 0.05;
      P[1].lerp(_v, 0.7);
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
  C.isLocalPlayer = c => c === G.player;
  C.damage = function (c, dmg, src, opt) {
    if (!c || c.dead || c.removed || dmg <= 0) return;
    if (c.kind === 'remote') return;
    if (c.team === 'player' && (G.mods.god || c.spawnProt > 0)) { G.fx.spark(c.pts[1], 4, 0x88ccff, 4); return; }
    if (c.st.shield > 0) { G.fx.spark(c.pts[1], 4, 0x66ccff, 5); return; }
    if (src && src.team === 'ally' && c.team === 'player') return;
    c.hp -= dmg; c.flash = 0.1; c.lastSrc = src;
    if (src && src.pos && dmg > 2) { const a = Math.atan2(c.pos.x - src.pos.x, c.pos.z - src.pos.z) - c.yaw, f = Math.min(6, 1.5 + dmg * 0.12); c.flv.x += Math.sin(a) * f; c.flv.z += Math.cos(a) * f; }
    if (c === G.player) { G.ui.hurt(dmg); G.fx.shake(Math.min(0.35, dmg / 70)); }
    if (src === G.player && c !== G.player) G.ui.hitMark(c.hp <= 0);
    if (c.T.z && Math.random() < 0.3) G.sfx('growl', c.pts[0], 0.6, c.scale > 2 ? 0.5 : 1);
    if (c.hp <= 0) C.kill(c, src, opt);
  };
  C.heal = function (c, a) { if (c.dead || c.kind === 'remote') return; c.hp = Math.min(c.maxHp, c.hp + a); G.fx.sparkle(c.pts[1], 0.5, 0x7bff9a, 6); };
  C.kill = function (c, src, opt) {
    if (c.dead) return;
    c.dead = true; c.hp = 0; c.deadT = 0; C.ragdoll(c, 1e9);
    if (c.heldBy) c.heldBy = null;
    if (c === G.player) { G.game.onDeath(src); return; }
    if (c.team === 'enemy') {
      if (src === G.player || (src && src.owner === G.player)) G.game.addScore(c.type === 'titan' ? 50 : c.type === 'brute' ? 10 : 1);
      if (Math.random() < (c.type === 'titan' ? 1 : c.type === 'brute' ? 0.7 : 0.18)) G.world.spawnPickup(G.items.randomItem(null, c.type === 'titan' ? 4 : c.type === 'brute' ? 2 : 0), c.pts[2].clone().setY(0.6));
      if (opt && opt.gold) for (let i = 0; i < 2; i++) G.world.spawnPickup(G.items.randomItem(null, 3), c.pts[2].clone().setY(0.6).add(new V(Math.random() - 0.5, 0, Math.random() - 0.5)));
    }
  };
  C.explosion = function (p, r, dmg, owner, opt) {
    const R = r * 2;
    for (const c of C.list) {
      if (c.removed) continue;
      const d = c.pts[1].distanceTo(p); if (d > R) continue;
      const k = 1 - d / R;
      if (opt && opt.friendly && (c.team === 'player' || c.team === 'ally')) continue;
      _v.subVectors(c.pts[1], p).normalize();
      C.damage(c, dmg * Math.min(1, k * 1.4), owner, opt);
      _v.multiplyScalar((10 + r * 2) * k); _v.y += (5 + r) * k;
      if (c === G.player || c.kind !== 'remote') C.push(c, _v, k > 0.2, 1.5 + k * 2);
      if (opt && opt.ignite) c.st.burn = Math.max(c.st.burn, 3);
    }
  };
  C.areaHit = function (p, r, dmg, owner, kb, rag) {
    for (const c of C.list) {
      if (c.removed) continue;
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
  C.startEmote = function (c, i) { if (c.rag || c.dead || c.climb) return; c.emote = i; c.emoteT = G.time; c.act = null; };
  C.act = function (c, k, cb) {
    if (c.rag || c.dead || c.act) return false;
    if (c.st.frozen > 0) return false;
    if (k === 'hold') { C.toggleHold(c); return true; }
    c.act = { k, t: 0, done: false, cb }; c.emote = -1;
    if (k === 'tackle') { const f = c.scale * 9; c.vel.x += Math.sin(c.yaw) * f; c.vel.z += Math.cos(c.yaw) * f; c.vel.y += 2.5; }
    if (k === 'swing' || k === 'kick' || k === 'slap' || k === 'uppercut') G.sfx('swing', c.pts[6], 0.6);
    return true;
  };
  function frontTargets(c, range, all) {
    const fx = Math.sin(c.yaw), fz = Math.cos(c.yaw), out = [];
    for (const o of C.list) {
      if (o === c || o.removed || (o.dead && !all)) continue;
      const dx = o.pts[1].x - c.pts[1].x, dz = o.pts[1].z - c.pts[1].z, dy = o.pts[1].y - c.pts[1].y;
      const d = Math.hypot(dx, dz);
      const r = range * c.scale + 0.3 * o.scale;
      if (d > r || Math.abs(dy) > 2 * Math.max(c.scale, o.scale)) continue;
      if (d > 0.4 && (dx * fx + dz * fz) / d < 0.35) continue;
      out.push({ o, d });
    }
    out.sort((a, b) => a.d - b.d);
    return out;
  }
  C.frontTargets = frontTargets;
  // kicks and shoves also hit bins, cars, barrels and windows
  function hitThings(c, k) {
    const f = { kick: 9, push: 8, uppercut: 7, headbutt: 5, tackle: 11, slap: 3, trip: 4, swipe: 5 }[k]; if (!f) return;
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
    const ts = frontTargets(c, A.r, k === 'revive');
    if (!ts.length) return;
    const list = (k === 'swipe') ? ts.slice(0, 1) : ts.slice(0, 1);
    for (const { o } of list) {
      if (c.team === 'enemy' && o.team === 'enemy') continue;
      if (o.kind === 'remote') { if (c === G.player && G.net) G.net.send({ t: 'hit', to: o.id, k, yaw: c.yaw }); if (k === 'hug' || k === 'highfive') C.applyAct(k, c, o); continue; }
      C.applyAct(k, c, o);
    }
  };
  C.applyAct = function (k, a, t) {
    const fx = Math.sin(a.yaw), fz = Math.cos(a.yaw), s = a.scale;
    const self = t === G.player || t.kind !== 'remote';
    const P = (f, up, rag, minT, idx) => { if (self) C.push(t, _v2.set(fx * f * s, up * s, fz * f * s), rag, minT, idx); };
    switch (k) {
      case 'car': C.damage(t, Math.min(70, 12 + (a.carNet ? Math.abs(a.carNet.vf) * 2 : 20)), a); P(13, 7, true, 2.2); G.sfx('punch', t.pts[1], 1.2, 0.6); break;
      case 'kick': C.damage(t, 12 * s, a); P(9, 4, true, 1.6); G.sfx('punch', t.pts[1]); G.fx.puff(t.pts[1], 0xcccccc, 6); break;
      case 'push': C.damage(t, 2, a); P(8, 2.5, true, 1.2); G.sfx('punch', t.pts[1], 0.6, 1.3); break;
      case 'slap': C.damage(t, 5, a); if (self) C.push(t, _v2.set(fz * 5, 1.5, -fx * 5), true, 0.9, 0); G.sfx('slap', t.pts[0]); break;
      case 'uppercut': C.damage(t, 16 * s, a); P(3, 13, true, 2, 0); G.sfx('punch', t.pts[0], 1, 0.8); G.fx.spark(t.pts[0], 8, 0xffffff, 6); break;
      case 'headbutt': C.damage(t, 11, a); P(6, 2, true, 1.5, 0); G.sfx('punch', t.pts[0], 1, 0.7); break;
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
    const ts = frontTargets(c, 1.9, true); if (!ts.length) return;
    const t = ts[0].o; if (t.heldBy || t.hold) return;
    c.hold = t; c.holdT = 0;
    if (t.kind === 'remote') { if (c === G.player && G.net) G.net.send({ t: 'grab', to: t.id }); }
    else { t.heldBy = c; C.ragdoll(t, 1e9); }
    G.sfx('punch', t.pts[1], 0.5, 1.5);
  };
  C.release = function (c, throwIt) {
    const t = c.hold; if (!t) return; c.hold = null;
    const fx = Math.sin(c.yaw), fz = Math.cos(c.yaw), cp = Math.cos(c.pitch || 0), sp = Math.sin(c.pitch || 0);
    const v = throwIt ? new V(fx * 15 * cp, 6 + sp * 12, fz * 15 * cp).multiplyScalar(Math.sqrt(c.scale)) : new V();
    if (t.kind === 'remote') { if (c === G.player && G.net) G.net.send({ t: 'throw', to: t.id, v: [v.x, v.y, v.z] }); }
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
  function think(c, dt) {
    const a = c.ai, T = c.T;
    c.wish.set(0, 0, 0); c.wantJump = false; c.wantSpeed = 1;
    if (c.team === 'decoy') return;
    if ((G.mods.enemyDance && c.team === 'enemy') || c.st.dance > 0) { if (c.emote !== 1) C.startEmote(c, 1); return; }
    else if (c.emote === 1 && c.team === 'enemy') c.emote = -1;
    if (c.st.frozen > 0 || c.st.stun > 0 || (G.mods.enemyFreeze && c.team === 'enemy')) return;
    a.retarget -= dt; a.cd -= dt;
    if (c.team === 'neutral') {
      if (a.retarget <= 0) { a.retarget = 0.5; a.threat = C.nearest(c.pos, 16, o => o.team === 'enemy' && !o.dead); const n = C.nearest(c.pos, 5, o => o.team === 'player' && !o.dead); c.lookAt = n; }
      if (a.threat && !a.threat.removed) { c.scared = Math.max(c.scared || 0, 2); c.from0 = a.threat.pos; }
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
          if (r > 0.6) { a.idle = 2 + Math.random() * 5; if (Math.random() < 0.6) C.startEmote(c, G.pick([0, 7, 13, 18, 18])); }
        } else { c.wish.copy(_v.divideScalar(d)); c.wantSpeed = 0.75 + (c.seed % 1) * 0.35; }
      }
    } else {
      if (a.retarget <= 0) { a.retarget = 0.4 + Math.random() * 0.4; a.target = findTarget(c); a.lad = a.target && !T.gun && !T.ghost && c.scale < 1.3 && a.target.pos.y > c.pos.y + 3 ? G.world.ladderFor(a.target.pos) : null; }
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
    if (m.wind.x || m.wind.z) c.vel.addScaledVector(m.wind, dt * (ground ? 0.3 : 0.9) / Math.max(1, s));
    let inWater = false;
    if (c.pos.y + 1.0 * s < m.water) { inWater = true; c.vel.y += 22 * 1.25 * dt; c.vel.multiplyScalar(1 - 1.8 * dt); }
    if (c.wantJump && (ground || inWater)) { c.vel.y = (isP ? 9.6 : 8.2) * m.jump * Math.sqrt(s) * (st.spring > 0 ? 1.9 : 1); if (c === G.player) G.sfx('jump', null, 0.5); }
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
    if (m.lava > 0 && g && c.pos.y < 0.15 && c.team !== 'enemy') { c.st.burn = Math.max(c.st.burn, 1); C.damage(c, 14 * dt * m.lava, null); }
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
      if (!c.dead) {
        if (st.burn > 0) { C.damage(c, 7 * dt, c.lastSrc); if (Math.random() < 0.5) G.fx.fire(c.pts[1], 1, 0.6 * c.scale); }
        if (st.poison > 0) { C.damage(c, 5 * dt, c.lastSrc); if (Math.random() < 0.15) G.fx.puff(c.pts[0], 0x7cff3a, 1); }
        if (c.team !== 'enemy') {
          if (m.acid > 0 && !G.world.covered(c.pts[0])) { if (Math.random() < 0.1) c._acid = 1; C.damage(c, 5 * m.acid * dt, null); }
          if (m.poison > 0) C.damage(c, 2.5 * m.poison * dt, null);
          if (m.cold > 0) C.damage(c, 1.2 * m.cold * dt, null);
          if (m.heal > 0) c.hp = Math.min(c.maxHp, c.hp + m.heal * dt);
        }
        if (c.hold && (c.hold.removed || (c.hold.kind !== 'remote' && c.hold.heldBy !== c))) c.hold = null;
        if (c.hold) { c.holdT += dt; if (c.holdT > 8) C.release(c, 0); }
      } else {
        c.deadT += dt;
        if (c !== G.player && c.deadT > 7) { C.remove(c); continue; }
      }
      // scale
      let ts = c.base * (st.shrink > 0 ? 0.5 : 1) * (st.grow > 0 ? 2.1 : 1) * (c.team === 'player' ? m.playerScale : 1);
      c.scale = G.damp(c.scale, ts, 4, dt);
      if (c.kind === 'npc' && !c.dead && !c.rag) think(c, dt);
      if (c.act) { c.act.t += dt; const A = ACTS[c.act.k]; if (!c.act.done && c.act.t >= A.h) { c.act.done = true; resolveAct(c); } if (c.act && c.act.t >= A.d) c.act = null; }
      c.yawOff = (c.emote === 16 && !c.act) ? (G.time - c.emoteT) * 12 : 0;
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
        const me = c === G.player, min = me ? Math.min(0.5, c.ragMin * 0.3) : c.ragMin;
        if (!c.dead && !c.heldBy) {
          let sp = 0, vy = 0; for (const p of c.pv) { sp += p.lengthSq(); vy += p.y; }
          c.restT = Math.abs(vy / NP) < 1.2 && sp / NP < 36 ? (c.restT || 0) + dt : 0; // landed, not just at the top of the arc
          if (c.ragT > min && ((me ? c.restT > 0.15 : sp / NP < 2.5) || c.ragT > min + 4)) getUp(c);
        }
        if (c.heldBy && (c.heldBy.removed || c.heldBy.rag || c.heldBy.dead || (c.heldBy.kind !== 'remote' && c.heldBy.hold !== c))) { c.heldBy = null; c.ragMin = 0.8; c.ragT = 0; }
      } else {
        move(c, dt);
        if (c.blend > 0) c.blend = Math.max(0, c.blend - dt * (c === G.player ? 5 : 2.2));
        feel(c, dt); placePose(c, dt);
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
    const sx = G.lerp(0.23, 0.0, aim), sy = G.lerp(-0.3, -0.27, aim);
    if (gun) { hand(6, 5, 12, sx, sy, 0.6, 1); hand(4, 3, 11, sx - 0.1, sy - 0.09, 0.56, -1); } else hand(6, 5, 12, 0.27, -0.24, 0.48, 1);
    return P;
  }
  C.render = function () {
    let bi = 0, ti = 0, ei = 0; const FP = G.game.fpOn;
    const cam = G.camera.position, bh = G.mods.bigHeads;
    for (const c of C.list) {
      if (c.removed) continue;
      if (ti >= 150) break;
      const far = c.pts[2].distanceToSquared(cam) > 160000;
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
      if (c.st.shield > 0 && !fpv) G.fx.bubble(P[1], 1.3 * s, 0x66ccff);
      if (c === G.player && G.mods.god && !fpv) G.fx.bubble(P[1], 1.2 * s, 0xffd447);
      // held item model
      if (c.held != null && !c.dead) {
        if (!c.model || c.modelId !== c.held) { if (c.model) G.scene.remove(c.model); c.model = G.items.model(c.held); c.modelId = c.held; G.scene.add(c.model); }
        c.model.visible = true;
        c.model.position.copy(P[6]);
        const it = G.items.ITEMS[c.held]; if (fpv && c._vm > 0.5 && it.b.c === 'g') c.model.position.addScaledVector(vU, 0.075 * s).addScaledVector(vF, 0.06 * s); // sits on top of the fist
        if (fpv && c._vm > 0.5 && (it.b.c === 'g' || it.b.c === 'x')) G.camera.getWorldDirection(tA);
        else if (!c.rag && (it.b.c === 'g' || it.b.c === 'x')) tA.set(Math.sin(c.yaw) * Math.cos(c.pitch), Math.sin(c.pitch), Math.cos(c.yaw) * Math.cos(c.pitch));
        else if (fpv && c._vm > 0.5) tA.set(0.12, 0.8, -0.62).applyQuaternion(G.camera.quaternion);
        else tA.subVectors(P[6], P[5]).normalize().addScaledVector(tUp, 0.8).normalize();
        c.model.lookAt(tA.add(P[6]));
        c.model.scale.setScalar(s);
      } else if (c.model) { G.scene.remove(c.model); c.model = null; }
    }
    C.boxM.count = bi; C.eyeM.count = ei;
    for (const m of [C.boxM, C.eyeM]) { m.instanceMatrix.needsUpdate = true; m.instanceColor.needsUpdate = true; }
    G.fx.bubblesEnd();
  };
  C.handPos = (c, out) => out.copy(c.pts[6]);
})(window.G);
