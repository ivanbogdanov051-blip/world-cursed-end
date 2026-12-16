'use strict';
// Money, houses and the old shop.
// Anyone can claim an empty building, pay for upgrades (protection, storage, money and comfort) and repair it.
// The player who runs the city keeps the list of houses: the others ask ('hq'), and everybody gets the result ('hs').
// Whoever dies drops all items and money; those drops are shared, so whoever is first gets them.
(function (G) {
  const V = THREE.Vector3, C = G.chars, It = G.items, W = G.world, TAU = Math.PI * 2;
  const E = G.home = { cash: 0, homes: new Map(), piles: [], drops: [], shop: null, view: null, saved: null };
  const $ = id => document.getElementById(id), money = n => '$' + Math.round(n).toLocaleString('en-US');
  const _v = new V(), _o = new V(), _p = new V(), _m = new THREE.Matrix4(), _q = new THREE.Quaternion(), _s = new V(), _e = new THREE.Euler(), _c = new THREE.Color(), _rc = {};
  const OUT = [[-1, 0], [1, 0], [0, -1], [0, 1]], DW = 2.4, DH = 2.9, CHEST = [10, 15, 20];
  const feed = t => G.ui.feed(t), me = () => G.player, mine = () => { const p = me(); return p ? E.of(p.id) : null; };
  E.of = id => { for (const h of E.homes.values()) if (h.o === id) return h; return null; };

  // ---------- prices ----------
  // h starts a new heading in the list
  const UP = E.UP = {
    w: { h: 'Protection', n: 'Walls', cost: [300, 700, 1500, 3000, 6000], d: ['Wooden beams', 'Steel plates and corner posts', 'Bars on the windows', 'A steel ring around the house', 'Energy reinforced: one seventh of all damage'] },
    d: { n: 'Door', cost: [200, 600, 1500, 3500], d: ['A wooden door. It opens for you and stays shut for others', 'A steel door, three times as strong', 'A vault door, seven times as strong', 'An energy door, fifteen times as strong'] },
    t: { n: 'Guard turrets', cost: [900, 2200, 3500, 5000], d: ['Shoots monsters and attackers at your door', 'A second one inside, for thieves', 'Heavy barrels: twice the damage', 'Long range: shoots almost twice as far'] },
    z: { n: 'Tesla coil', cost: [1500, 3000, 5500], d: ['Lightning strikes attackers within 10 m, even through walls', 'Reaches 16 m and strikes two at once', 'Reaches 24 m and strikes three at once'] },
    f: { n: 'Spikes', cost: [350, 900, 2000], d: ['In front of your door. They slow strangers down and deal 10 damage every second', '20 damage every second', '35 damage every second'] },
    n: { n: 'Shock door', cost: [600, 1500], d: ['Whoever attacks your door up close gets an electric shock', 'Twice as strong, and it stuns'] },
    i: { n: 'Freeze trap', cost: [800, 1900], d: ['Freezes thieves inside for 2 seconds, every 12 seconds', 'Freezes thieves inside every 6 seconds'] },
    e: { n: 'Disaster shield', cost: [1000, 2400, 5000], d: ['Disasters and monsters do 40% less damage to the house', 'They do 65% less damage', 'They do 85% less damage'] },
    ro: { n: 'Rocket launcher', cost: [2000, 4000, 7000], d: ['A rocket every 8 seconds at monsters and attackers within 45 m. It never damages buildings', 'A rocket every 5 seconds', 'A rocket every 3 seconds'] },
    pu: { n: 'Boxing glove', cost: [500, 1300], d: ['Punches strangers away from your door, every 4 seconds', 'Every 2 seconds, and they fly much further'] },
    ga: { n: 'Gas trap', cost: [700, 1700], d: ['Thieves inside are poisoned for as long as they stay', 'Twice the damage, and they can only walk slowly'] },
    fl: { n: 'Flame jets', cost: [700, 1600, 3200], d: ['Monsters and attackers within 5 m of your door catch fire, every 5 seconds', 'Every 3 seconds', 'Every 2 seconds, within 8 m'] },
    fe: { n: 'Electric fence', cost: [600, 1400], d: ['Monsters and attackers who touch your walls get a shock', 'Three times as strong, and it throws them back'] },
    mi: { n: 'Mines', cost: [800, 1900], d: ['Two mines in front of your house. Only monsters and attackers set them off, and they come back after 20 seconds', 'Four mines, back after 10 seconds'] },
    so: { n: 'Soapy floor', cost: [400, 1000], d: ['Thieves slip and fall inside your house, every 8 seconds', 'Every 4 seconds, and they stay down longer'] },
    ra: { n: 'Radar', cost: [400, 1000], d: ['Your map shows monsters and strangers within 40 m of your house in red, wherever you are', 'Reaches 100 m, and finds invisible people too'] },
    a: { n: 'Alarm', cost: [400, 900], d: ['Tells you who walks into your house, wherever you are', 'Strong locks: breaking into a chest takes three times as long'] },
    r: { n: 'Repair robot', cost: [1200, 2500, 4500], d: ['Repairs everything for free, 3 minutes after the first damage', 'Repairs everything 90 seconds after the first damage', 'Repairs everything 40 seconds after the first damage'] },
    s: { h: 'Money and storage', n: 'Connection with shop', cost: [2500], d: ['Buy and sell from home, without walking to the old shop'] },
    g: { n: 'Generators', cost: [500, 900, 1500, 2400, 3600], d: ['Earns $2 every second', '$4 every second', '$6 every second', '$8 every second', '$10 every second'] },
    tu: { n: 'Turbo for generators', cost: [1500, 3500, 7000], d: ['Your generators earn half as much again', 'They earn twice as much', 'They earn three times as much'] },
    mt: { n: 'Money tree', cost: [600, 1500, 3500], d: ['Grows $120 every minute, up to $600. Walk up to it to pick the money', '$250 every minute, up to $1,500', '$500 every minute, up to $4,000'] },
    bk: { n: 'Piggy bank', cost: [1000, 2500, 5000], d: ['Pays you 1% of your money every minute, at most $150', '2%, at most $400', '3%, at most $1,000'] },
    fo: { n: 'Forge', cost: [1200, 3000, 7000], d: ['Melt three Common or Uncommon items into a better one, in this menu', 'Melts Rare and Epic items too', 'Melts Legendary and Mythic items too, even into an Ultra'] },
    bo: { n: 'Bounty board', cost: [700, 1800, 4500], d: ['50% more money for everything you wreck', 'Twice the money', 'Three times the money'] },
    ct: { n: 'Shop contract', cost: [900, 2200, 4500], d: ['The old shop pays you 10% more and sells 5% cheaper', 'Pays 20% more, sells 10% cheaper', 'Pays 30% more, sells 15% cheaper'] },
    v: { n: 'Safe', cost: [800, 1800, 4000], d: ['You keep 30% of your money when you die', 'You keep 60% of your money when you die', 'You keep 90% of your money when you die'] },
    is: { n: 'Item safe', cost: [1200, 3000, 6500], d: ['You keep your best item when you die', 'You keep your three best items', 'You keep your five best items'] },
    c: { n: 'Chests', cost: [250, 600, 1200], d: ['A chest for ten items', 'A second chest', 'A third chest'] },
    x: { n: 'Bigger chests', cost: [700, 1600], d: ['Every chest holds 15 items', 'Every chest holds 20 items'] },
    su: { n: 'Supply box', cost: [900, 2200, 4800], d: ['Puts a free item into your chest every 5 minutes. Needs a chest with space', 'Better items, every 4 minutes', 'Rare to Legendary items, every 3 minutes'] },
    b: { h: 'Living', n: 'Bed', cost: [400], d: ['You wake up at home after you die'] },
    m: { n: 'Healing station', cost: [600, 1400, 3000], d: ['Heals you and your team at home, 10 health every second', 'Heals 25 health every second', 'Heals 50 health every second'] },
    k: { n: 'Workbench', cost: [1000, 2200, 4200], d: ['At home, items that run out get one use back every 20 seconds', 'One use back every 10 seconds', 'One use back every 5 seconds'] },
    ki: { n: 'Kitchen', cost: [500, 1200, 2800], d: ['Eat at home, then heal 2 health every second for 2 minutes, even in a fight', '4 health every second', '6 health every second'] },
    gy: { n: 'Gym', cost: [800, 2000, 4500], d: ['25 more health, as long as your house stands', '50 more health', '100 more health'] },
    ar: { n: 'Armour stand', cost: [900, 2300, 5000], d: ['You take 8% less damage, as long as your house stands', '16% less damage', '25% less damage'] },
    an: { n: 'Guardian angel', cost: [2500, 5000, 9000], d: ['Saves your life once every 5 minutes, as long as your house stands', 'Every 3 minutes', 'Every 90 seconds'] },
    tm: { n: 'Treadmill', cost: [900, 2400], d: ['You run 8% faster, as long as your house stands', '15% faster'] },
    tp: { n: 'Teleporter', cost: [1500, 3500], d: ['A button in this menu takes you home, every 2 minutes', 'Every 30 seconds'] },
    de: { n: 'Decoration', cost: [150, 400, 900, 2000], d: ['Plants next to your door', 'A row of coloured lights on the front', 'A big carpet and lamps inside', 'Neon lines around the whole house'] },
    dr: { h: 'Outside and helpers', n: 'Guard drone', cost: [1800, 3800, 7500], d: ['Flies with you everywhere and shoots monsters and attackers within 14 m', 'Twice the damage, within 18 m', 'Three times the damage, within 24 m'] },
    pe: { n: 'Dog', cost: [500, 1500, 3500], d: ['Follows you everywhere and fetches money within 12 m', 'Bites monsters and attackers', 'Bites twice as hard and fetches money within 25 m'] },
    ca: { n: 'Garage', cost: [800, 2200], d: ['A button in this menu brings you a car at home, every 2 minutes', 'Brings it to you anywhere, every minute'] },
    tr: { n: 'Trampoline', cost: [300, 900], d: ['In front of your house. Throws you and your team high into the air', 'More than twice as high'] }
  };
  const FLAME = [0, 5, 3, 2], TREE = [0, 120, 250, 500], TREEMAX = [0, 600, 1500, 4000], BANK = [0, 150, 400, 1000], MELT = [0, 2, 4, 6], ARMOR = [0, 0.08, 0.16, 0.25], ANGEL = [0, 300, 180, 90], DRONE = [0, 14, 18, 24], FETCH = [0, 12, 12, 25], CARS = [0, 120, 60], PART = [];
  for (const k in UP) { if (UP[k].h) PART.push(UP[k].h); UP[k].part = PART.length - 1; }
  const ROCKET = [0, 8, 5, 3], PUNCH = [0, 4, 2], RADAR = [0, 40, 100], TURBO = [1, 1.5, 2, 3], BOUNTY = [1, 1.5, 2, 3], PAYS = [1, 1.1, 1.2, 1.3], COSTS = [1, 0.95, 0.9, 0.85], KEEP = [0, 1, 3, 5], SUPPLY = [0, 300, 240, 180], FOOD = [0, 2, 4, 6], GYM = [0, 25, 50, 100], RUN = [1, 1.08, 1.15], BEAM = [0, 120, 30];
  // the level of something in my own house, or 0 while the house lies in ruins
  const perk = k => { const h = mine(), b = h && W.buildings[h.b]; return b && b.alive && !b.fall ? h.up[k] : 0; };
  const HEAL = [0, 10, 25, 50], BENCH = [0, 20, 10, 5], ROBOT = [0, 180, 90, 40], SAFE = [0, 0.3, 0.6, 0.9], COIL = [0, 10, 16, 24], SPIKE = [0, 10, 20, 35], ICE = [0, 12, 6], CALM = [1, 0.6, 0.35, 0.15], cap = up => CHEST[up.x || 0];
  const DOORHP = [0, 350, 1050, 2450, 5250], VALUE = [10, 25, 70, 160, 350, 900, 4000], KILL = 120, SLAY = { zombie: 6, runner: 10, brute: 60, robot: 20, ghost: 12, goblin: 8, clone: 30, titan: 400 };
  const uses = it => it.b.c !== 'g' && it.ammo;
  const worth = E.worth = (id, am) => { const it = It.ITEMS[id]; return Math.max(5, Math.round(VALUE[it.rar] * G.clamp(it.v || 1, 0.88, 1.25) * (uses(it) ? 0.3 + 0.7 * Math.min(1, am / it.ammo) : 1) / 5) * 5); };
  const price = E.price = id => Math.round(worth(id, 1e9) * (It.ITEMS[id].rar > 5 ? 1.7 : 3.3) * COSTS[perk('ct')] / 10) * 10, pays = (id, am) => Math.round(worth(id, am) * PAYS[perk('ct')]);
  const income = h => h.up.g * 2 * TURBO[h.up.tu];
  E.earn = function (n, why) { E.cash += n; const u = $('cashup'); u.textContent = '+' + money(n); u.classList.remove('go'); void u.offsetWidth; u.classList.add('go'); if (why) feed('+' + money(n) + ' ' + why); };
  E.killed = n => E.earn(KILL * BOUNTY[perk('bo')], 'for wrecking ' + n);
  E.slew = t => E.earn(Math.round((SLAY[t] || 5) * BOUNTY[perk('bo')]));
  function pay(n) { if (E.cash < n) { feed('You need ' + money(n - E.cash) + ' more'); G.sfx('click', null, 0.6); return false; } E.cash -= n; G.sfx('pick', null, 0.7); return true; }

  // ---------- places in and around a building ----------
  // u runs along the front wall, v towards the street
  const at = (b, u, v, y) => { const n = OUT[b.side]; return new V(b.x + n[0] * v + Math.abs(n[1]) * u, y || 0, b.z + n[1] * v + Math.abs(n[0]) * u); };
  const half = b => b.side < 2 ? [b.d / 2, b.w / 2] : [b.w / 2, b.d / 2];
  const yawOut = b => Math.atan2(OUT[b.side][0], OUT[b.side][1]);
  const inside = (b, p, r) => Math.abs(p.x - b.x) < b.w / 2 + (r || 0) && Math.abs(p.z - b.z) < b.d / 2 + (r || 0) && p.y < 4.2 && p.y > -1;
  // free spots along the walls, each with the direction it faces
  function slots(b) {
    if (b._sl) return b._sl; const [hu, hv] = half(b), L = [], n = yawOut(b), side = b.side < 2 ? [Math.PI, 0] : [-Math.PI / 2, Math.PI / 2];
    const ok = (p, r) => !b.cols.some(c => c.miny < 0.1 && c.maxy < 2 && p.x + r > c.minx && p.x - r < c.maxx && p.z + r > c.minz && p.z - r < c.maxz);
    const add = (u, v, yaw) => { const p = at(b, u, v); if (ok(p, 0.75)) L.push({ p, yaw }); };
    for (const s of [0, 1]) for (let v = hv - 1.3; v > -hv + 1.7; v -= 1.7) { const u = (s ? -1 : 1) * (hu - 0.9); add(u, v, side[s]); }
    for (let u = DW / 2 + 1.5; u < hu - 2.2; u += 1.7) for (const s of [1, -1]) add(u * s, hv - 0.9, n + Math.PI);
    return b._sl = L;
  }

  // ---------- building blocks: boxes that share the big batches of the city ----------
  const free = []; let glow = null, gfree = [], dirty = false;
  function cell(list, lay, col, x, y, z, sx, sy, sz, yaw, rx, rz) {
    _q.setFromEuler(_e.set(rx || 0, yaw || 0, rz || 0, 'YXZ')); _m.compose(_p.set(x, y, z), _q, _s.set(sx, sy, sz)); dirty = true;
    if (lay === 'glow') { const i = gfree.length ? gfree.pop() : glow.count < glow.userData.cap ? glow.count++ : -1; if (i < 0) return; glow.setMatrixAt(i, _m); glow.setColorAt(i, _c.set(col)); list.push(-1 - i); return; }
    const m = W.plain, i = free.length ? free.pop() : W.rubFree.length ? W.rubFree.pop() : m.count < m.userData.cap ? m.count++ : -1; if (i < 0) return;
    m.setMatrixAt(i, _m); m.setColorAt(i, _c.set(col)); m.userData.aT.array.set([lay, (x * 0.37 + z * 0.21) % 1, 0, 0], i * 4); list.push(i);
  }
  function wipe(list) { for (const i of list) if (i < 0) { glow.setMatrixAt(-1 - i, W.ZERO); gfree.push(-1 - i); } else { W.plain.setMatrixAt(i, W.ZERO); free.push(i); } list.length = 0; dirty = true; }
  function flush() { if (!dirty) return; dirty = false; const m = W.plain; m.instanceMatrix.needsUpdate = true; m.instanceColor.needsUpdate = true; m.userData.aT.needsUpdate = true; glow.instanceMatrix.needsUpdate = true; if (glow.instanceColor) glow.instanceColor.needsUpdate = true; }
  // parts: [surface, colour, x, y, z, sx, sy, sz, tiltX, tiltZ] around a spot that faces yaw
  function thing(list, p, yaw, parts) { const c = Math.cos(yaw), s = Math.sin(yaw); for (const q of parts) cell(list, q[0], q[1], p.x + q[2] * c + q[4] * s, p.y + q[3], p.z - q[2] * s + q[4] * c, q[5], q[6], q[7], yaw, q[8], q[9]); }
  // several coloured boxes as one mesh, for things that move
  let vmat = null; const box = new THREE.BoxGeometry(1, 1, 1).toNonIndexed();
  function bake(parts) {
    vmat = vmat || new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.6, metalness: 0.15 }); const P = [], N = [], K = [], bp = box.attributes.position, bn = box.attributes.normal;
    for (const [col, x, y, z, sx, sy, sz, rx, ry, rz] of parts) { _q.setFromEuler(_e.set(rx || 0, ry || 0, rz || 0, 'YXZ')); _c.set(col); for (let i = 0; i < bp.count; i++) { _v.fromBufferAttribute(bp, i); _v.set(_v.x * sx, _v.y * sy, _v.z * sz).applyQuaternion(_q); P.push(_v.x + x, _v.y + y, _v.z + z); _v.fromBufferAttribute(bn, i).applyQuaternion(_q); N.push(_v.x, _v.y, _v.z); K.push(_c.r, _c.g, _c.b); } }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(N, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(K, 3));
    const m = new THREE.Mesh(g, vmat); m.castShadow = m.receiveShadow = G.shadows; return m;
  }
  function board(w, h, px, draw) { const cv = document.createElement('canvas'); cv.width = px; cv.height = Math.round(px * h / w); draw(cv.getContext('2d'), cv.width, cv.height); const t = new THREE.CanvasTexture(cv); t.encoding = THREE.sRGBEncoding; t.anisotropy = 4; return new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ map: t })); }
  function drop3d(o) { if (!o) return; G.scene.remove(o); o.traverse(q => { if (q.geometry && q.geometry !== box) q.geometry.dispose(); if (q.material && q.material !== vmat) { if (q.material.map) q.material.map.dispose(); q.material.dispose(); } }); }

  // ---------- how a house looks ----------
  const GOLD = 0xd9a832, IRON = 0x3c4148, STEEL = 0x8b939c, WOOD = 0x8a5a34;
  const chestParts = col => [[29, WOOD, 0, 0.27, 0, 1.15, 0.5, 0.66], [29, 0x9a683c, 0, 0.6, -0.02, 1.19, 0.18, 0.7], [29, 0x9a683c, 0, 0.71, -0.02, 1.1, 0.08, 0.5], ...[-0.42, 0, 0.42].map(x => [-1, IRON, x, 0.38, 0, 0.09, 0.74, 0.74]), [-1, GOLD, 0, 0.5, 0.37, 0.16, 0.2, 0.05], [-1, col, 0, 0.755, -0.02, 0.9, 0.02, 0.3]];
  const genParts = [[-1, 0x23262b, 0, 0.09, 0, 1.3, 0.18, 0.85], [-1, 0xd98a1f, -0.16, 0.5, 0, 0.8, 0.62, 0.66], [-1, IRON, 0.42, 0.45, 0, 0.36, 0.5, 0.6], ...[0, 1, 2, 3].map(i => [-1, 0x16181b, -0.4 + i * 0.16, 0.5, 0.335, 0.05, 0.44, 0.02]), [-1, STEEL, -0.45, 0.95, -0.2, 0.1, 0.5, 0.1], [-1, 0x23262b, 0.1, 0.86, 0.05, 0.34, 0.12, 0.3], ['glow', 0x6bff8a, 0.1, 0.93, 0.05, 0.26, 0.03, 0.22], ['glow', 0x52d6ff, 0.42, 0.55, 0.31, 0.22, 0.14, 0.02], [-1, GOLD, 0.42, 0.32, 0.31, 0.2, 0.05, 0.03]];
  const bedParts = col => [[29, 0x6e4a30, 0, 0.16, 0.45, 1.15, 0.22, 2.05], [29, 0x6e4a30, 0, 0.5, -0.55, 1.15, 0.9, 0.1], [-1, 0xe8e4da, 0, 0.36, 0.45, 1.05, 0.2, 1.9], [-1, col, 0, 0.4, 0.75, 1.09, 0.2, 1.3], [-1, 0xffffff, 0, 0.5, -0.28, 0.75, 0.14, 0.38]];
  const shopParts = [[29, 0x6b4a2c, 0, 0.42, 0, 1.3, 0.84, 0.6], [29, 0x8a6238, 0, 0.87, 0, 1.4, 0.07, 0.7], [-1, 0x23262b, 0, 0.98, -0.1, 0.3, 0.16, 0.16], [-1, 0x23262b, 0, 1.36, -0.12, 0.95, 0.64, 0.08], ['glow', 0x1c6b4a, 0, 1.36, -0.075, 0.87, 0.56, 0.02], ['glow', 0xffd166, 0, 1.51, -0.06, 0.6, 0.07, 0.01], ...[0, 1, 2].map(i => ['glow', [0x8ef0a6, 0xffb347, 0xc77dff][i], -0.26 + i * 0.26, 1.29, -0.06, 0.17, 0.17, 0.01]), [-1, 0x3c4148, 0, 0.92, 0.2, 0.55, 0.03, 0.18], [29, 0x9a683c, 0.95, 0.2, 0.05, 0.4, 0.4, 0.4], [-1, GOLD, 0.95, 0.41, 0.05, 0.09, 0.02, 0.41]];
  const healParts = [[-1, 0xe9edf0, 0, 0.08, 0, 1.2, 0.16, 1.1], ['glow', 0x7bff9a, 0, 0.17, 0.1, 0.85, 0.02, 0.7], [-1, 0xe9edf0, 0, 1.05, -0.42, 1.1, 1.9, 0.16], [-1, 0xb9c2c9, 0, 2.02, -0.1, 1.1, 0.1, 0.8], ['glow', 0x7bff9a, 0, 1.96, -0.1, 0.8, 0.02, 0.5], ['glow', 0xff4d4d, 0, 1.35, -0.33, 0.46, 0.15, 0.02], ['glow', 0xff4d4d, 0, 1.35, -0.33, 0.15, 0.46, 0.021]];
  const benchParts = [[29, 0x9a683c, 0, 0.88, 0, 1.4, 0.1, 0.72], ...[[-0.6, -0.26], [0.6, -0.26], [-0.6, 0.26], [0.6, 0.26]].map(q => [29, 0x6e4a30, q[0], 0.42, q[1], 0.1, 0.84, 0.1]), [29, 0x6e4a30, 0, 0.25, 0, 1.2, 0.05, 0.5], [29, 0x7a5a38, 0, 1.45, -0.34, 1.4, 0.8, 0.05], [-1, STEEL, -0.4, 1.5, -0.3, 0.06, 0.45, 0.04], [-1, IRON, -0.4, 1.7, -0.29, 0.26, 0.11, 0.07], [-1, 0xc4362e, 0.05, 1.5, -0.3, 0.07, 0.4, 0.05], [-1, STEEL, 0.35, 1.48, -0.3, 0.3, 0.3, 0.03], [-1, 0x2f5f9a, 0.42, 1.02, 0.05, 0.3, 0.2, 0.26], [-1, STEEL, -0.25, 0.96, 0.08, 0.45, 0.06, 0.1], ['glow', 0xffd166, 0.42, 1.13, 0.05, 0.12, 0.02, 0.12], [-1, 0xd98a1f, -0.3, 0.38, 0, 0.5, 0.22, 0.34]];
  const safeParts = [[-1, 0x2f343b, 0, 0, 0, 0.8, 0.7, 0.4], [-1, 0x59616a, 0, 0, 0.21, 0.68, 0.58, 0.04], [-1, GOLD, 0.05, 0, 0.25, 0.22, 0.04, 0.04], [-1, GOLD, 0.05, 0, 0.25, 0.04, 0.22, 0.04], ['glow', 0x6bff8a, -0.22, 0.17, 0.235, 0.12, 0.06, 0.01]];
  const robotParts = [[-1, 0x23262b, 0, 0.3, 0, 0.1, 0.5, 0.1], [-1, 0xe0a12a, 0, 0, 0, 0.5, 0.34, 0.42], [-1, 0x23262b, 0, 0, 0.22, 0.38, 0.16, 0.02], ['glow', 0x52d6ff, -0.09, 0, 0.235, 0.08, 0.08, 0.01], ['glow', 0x52d6ff, 0.09, 0, 0.235, 0.08, 0.08, 0.01], ...[-1, 1].map(q => [-1, STEEL, q * 0.32, -0.14, 0.12, 0.07, 0.4, 0.07]), ...[-1, 1].map(q => [-1, IRON, q * 0.32, -0.34, 0.17, 0.14, 0.07, 0.18])];
  const alarmParts = [[-1, 0x23262b, 0, -0.1, 0, 0.34, 0.1, 0.3], ['glow', 0xff3b30, 0, 0.03, 0, 0.22, 0.18, 0.2], [-1, STEEL, 0, 0.14, 0, 0.26, 0.04, 0.24]];
  const coilParts = [[-1, IRON, 0, 0, -0.2, 0.3, 0.3, 0.4], [-1, 0x23262b, 0, 0.3, 0.1, 0.16, 0.9, 0.16], ...[0, 1, 2, 3].map(i => [-1, 0xb8733a, 0, 0.02 + i * 0.17, 0.1, 0.34 - i * 0.03, 0.07, 0.34 - i * 0.03]), ['glow', 0x9fe8ff, 0, 0.85, 0.1, 0.3, 0.24, 0.3], [-1, STEEL, 0, 0.85, 0.1, 0.42, 0.08, 0.42]];
  const spikeParts = [[-1, 0x23262b, 0, 0.03, 0, 2.5, 0.06, 1.3], ...[-0.4, 0, 0.4].flatMap((z, j) => [0, 1, 2, 3, 4, 5].map(i => [-1, STEEL, -1.05 + i * 0.42 + (j % 2) * 0.1, 0.17, z, 0.06, 0.3, 0.06, 0.25, (i % 2 ? 1 : -1) * 0.2])), [-1, 0xd9a832, 0, 0.065, 0.62, 2.5, 0.02, 0.06]];
  const iceParts = [[-1, 0xdfe7ec, 0, 0.1, 0, 0.8, 0.22, 0.8], [-1, 0x59616a, 0, -0.03, 0, 0.62, 0.06, 0.62], ['glow', 0x9fe8ff, 0, -0.07, 0, 0.5, 0.03, 0.1], ['glow', 0x9fe8ff, 0, -0.07, 0, 0.1, 0.03, 0.5]];
  const rodParts = [[-1, IRON, 0, 0, -0.2, 0.3, 0.3, 0.4], [-1, STEEL, 0, 0.5, 0.1, 0.07, 1.4, 0.07], [-1, 0x2f5f9a, 0, 0.1, 0.1, 0.34, 0.34, 0.34], ['glow', 0x5aa8ff, 0, 0.45, 0.1, 0.4, 0.05, 0.4], ['glow', 0x5aa8ff, 0, 0.7, 0.1, 0.3, 0.05, 0.3], ['glow', 0x5aa8ff, 0, 0.95, 0.1, 0.2, 0.05, 0.2]];
  const gunParts = [[-1, IRON, 0, 0.1, -0.25, 0.2, 0.2, 0.5], [-1, 0x2a2d33, 0, 0, 0.1, 0.42, 0.34, 0.55], [-1, STEEL, 0.1, 0, 0.6, 0.07, 0.07, 0.6], [-1, STEEL, -0.1, 0, 0.6, 0.07, 0.07, 0.6], ['glow', 0xff3030, 0, 0.19, 0.2, 0.1, 0.05, 0.2]];
  const rocketParts = [[-1, IRON, 0, 0, -0.25, 0.24, 0.24, 0.4], [-1, 0x4a5a3a, 0, 0.12, 0.1, 0.74, 0.5, 0.9], ...[-0.18, 0.18].flatMap(x => [0, 0.24].map(y => [-1, 0x16181b, x, y, 0.56, 0.2, 0.17, 0.04])), ...[-0.18, 0.18].flatMap(x => [0, 0.24].map(y => [-1, 0xc4362e, x, y, 0.585, 0.1, 0.09, 0.04])), ['glow', 0xff3030, 0, 0.4, 0.3, 0.1, 0.05, 0.1]];
  const radarParts = [[-1, IRON, 0, 0, -0.15, 0.2, 0.2, 0.5], [-1, STEEL, 0, 0.2, 0.1, 0.08, 0.4, 0.08], [-1, 0xdfe7ec, 0, 0.5, 0.15, 0.9, 0.55, 0.07, -0.4], [-1, STEEL, 0, 0.6, 0.35, 0.05, 0.05, 0.4], ['glow', 0x6bff8a, 0, 0.6, 0.56, 0.09, 0.09, 0.09]];
  const gasParts = [[-1, 0x59616a, 0, 0.06, 0, 0.5, 0.16, 0.5], [-1, 0x4f8a2f, 0, -0.1, 0, 0.34, 0.18, 0.34], ['glow', 0x9cff4a, 0, -0.2, 0, 0.16, 0.03, 0.16]];
  const boardParts = [[29, 0x6e4a30, 0, 0, 0, 1.0, 1.2, 0.07], [-1, 0xe9dfc2, -0.22, 0.24, 0.045, 0.36, 0.48, 0.02, 0, 0.05], [-1, 0xe9dfc2, 0.24, 0.2, 0.045, 0.34, 0.5, 0.02, 0, -0.06], [-1, 0xe9dfc2, -0.02, -0.32, 0.045, 0.5, 0.4, 0.02], [-1, 0x8a2f2a, -0.22, 0.28, 0.06, 0.18, 0.18, 0.01], [-1, 0x27486b, 0.24, 0.25, 0.06, 0.18, 0.18, 0.01], [-1, 0x3a2a1c, -0.02, -0.28, 0.06, 0.18, 0.18, 0.01], [-1, GOLD, 0, 0.64, 0, 1.06, 0.08, 0.1]];
  const dealParts = [[-1, GOLD, 0, 0, 0, 0.74, 0.94, 0.05], [-1, 0xf2ead2, 0, 0, 0.03, 0.62, 0.82, 0.02], ...[0, 1, 2, 3].map(i => [-1, 0x4a4a4a, i === 3 ? -0.08 : 0, 0.2 - i * 0.11, 0.045, i === 3 ? 0.26 : 0.44, 0.03, 0.01]), [-1, 0x2f8a4f, 0, 0.32, 0.045, 0.3, 0.08, 0.01], [-1, 0xc4362e, 0.17, -0.27, 0.045, 0.15, 0.15, 0.02]];
  const keepParts = [[-1, 0x2f343b, 0, 0, 0, 1.0, 0.6, 0.34], ['glow', 0x2a6f8a, 0, 0, 0.175, 0.88, 0.48, 0.01], [-1, STEEL, -0.22, 0, 0.19, 0.1, 0.34, 0.02, 0, 0.5], [-1, GOLD, 0.1, 0, 0.19, 0.3, 0.1, 0.02], [-1, GOLD, 0.3, -0.02, 0.19, 0.09, 0.22, 0.02], [-1, GOLD, 0, -0.33, 0, 1.06, 0.06, 0.38]];
  const supplyParts = [[-1, 0x59616a, 0, 0.05, 0, 1.0, 0.1, 1.0], [-1, 0x2f5f9a, 0, -0.22, 0, 0.8, 0.46, 0.8], [-1, GOLD, 0, -0.22, 0, 0.16, 0.48, 0.82], [-1, GOLD, 0, -0.22, 0, 0.82, 0.48, 0.16], ['glow', 0xffd166, 0, -0.46, 0, 0.3, 0.02, 0.3]];
  const kitchenParts = [[-1, 0xe9edf0, -0.36, 0.45, 0, 0.66, 0.9, 0.62], [-1, 0x23262b, -0.36, 0.91, 0, 0.66, 0.03, 0.62], [-1, 0x23262b, -0.36, 0.42, 0.315, 0.48, 0.4, 0.02], ['glow', 0xff7a2a, -0.36, 0.4, 0.33, 0.34, 0.2, 0.01], ['glow', 0xff5a2a, -0.5, 0.93, -0.12, 0.18, 0.02, 0.18], [-1, STEEL, -0.22, 1.02, 0.08, 0.28, 0.18, 0.28], [-1, 0xb8733a, -0.22, 1.12, 0.08, 0.24, 0.03, 0.24], [-1, 0xd5dde2, 0.36, 0.85, -0.02, 0.64, 1.7, 0.6], [-1, 0x8b939c, 0.36, 1.1, 0.285, 0.6, 0.02, 0.02], [-1, 0x59616a, 0.12, 1.3, 0.3, 0.04, 0.3, 0.04], [-1, 0x59616a, 0.12, 0.8, 0.3, 0.04, 0.4, 0.04]];
  const gymParts = [[-1, 0xc4362e, 0, 0.42, 0.1, 0.42, 0.12, 1.25], ...[-0.4, 0.55].map(z => [-1, IRON, 0, 0.18, z, 0.3, 0.36, 0.1]), ...[-1, 1].map(q => [-1, IRON, q * 0.36, 0.6, -0.4, 0.08, 1.2, 0.08]), [-1, STEEL, 0, 1.16, -0.36, 1.5, 0.05, 0.05], ...[-1, 1].flatMap(q => [[-1, 0x23262b, q * 0.62, 1.16, -0.36, 0.09, 0.48, 0.48], [-1, 0x2f5f9a, q * 0.72, 1.16, -0.36, 0.08, 0.36, 0.36]])];
  const treadParts = [[-1, 0x2a2d33, 0, 0.1, 0, 0.85, 0.2, 1.7], [-1, 0x111215, 0, 0.21, 0.08, 0.6, 0.02, 1.5], ...[-1, 1].map(q => [-1, STEEL, q * 0.38, 0.65, -0.7, 0.06, 1.0, 0.06]), [-1, 0x2a2d33, 0, 1.18, -0.7, 0.85, 0.26, 0.1], ['glow', 0x52d6ff, 0, 1.2, -0.645, 0.5, 0.14, 0.01], ...[-1, 1].map(q => [-1, STEEL, q * 0.38, 0.95, -0.45, 0.05, 0.05, 0.5])];
  const padParts = [[-1, 0x2a2d33, 0, 0.03, 0, 1.5, 0.06, 1.5], ...[-1, 1].flatMap(q => [['glow', 0xc77dff, q * 0.62, 0.065, 0, 0.06, 0.02, 1.3], ['glow', 0xc77dff, 0, 0.065, q * 0.62, 1.3, 0.02, 0.06]]), ['glow', 0xe3c2ff, 0, 0.065, 0, 0.5, 0.02, 0.5]];
  const plantParts = [[-1, 0x8a4a2f, 0, 0.22, 0, 0.5, 0.44, 0.5], [-1, 0x3a2a1c, 0, 0.45, 0, 0.42, 0.02, 0.42], [-1, 0x2f7a3a, 0, 0.8, 0, 0.5, 0.6, 0.5, 0.1, 0.1], [-1, 0x3c9448, 0.1, 1.15, 0.05, 0.36, 0.4, 0.36, 0.2, -0.2], [-1, 0xff7ab0, -0.2, 1.0, 0.2, 0.12, 0.12, 0.12], [-1, 0xffd166, 0.22, 0.85, 0.2, 0.12, 0.12, 0.12]];
  const lampParts = [[-1, 0x23262b, 0, 0.02, 0, 0.36, 0.04, 0.36], [-1, 0x23262b, 0, 0.75, 0, 0.05, 1.5, 0.05], ['glow', 0xffdfa0, 0, 1.6, 0, 0.32, 0.32, 0.32]];
  const gloveParts = [[STEEL, 0, 0, -0.45, 0.12, 0.12, 0.9], [0xf2ead2, 0, 0, 0.02, 0.3, 0.3, 0.12], [0xd0302a, 0, 0, 0.28, 0.46, 0.44, 0.44], [0xd0302a, 0.26, 0.02, 0.2, 0.14, 0.2, 0.26]];
  const fenceParts = [[-1, IRON, 0, 1, 0, 0.1, 2, 0.1], ['glow', 0xffe14a, 0, 2.05, 0, 0.16, 0.12, 0.16]];
  const mineParts = [[-1, 0x3c4148, 0, 0.04, 0, 0.6, 0.08, 0.6], [-1, 0x23262b, 0, 0.1, 0, 0.36, 0.06, 0.36], ['glow', 0xff3030, 0, 0.14, 0, 0.12, 0.03, 0.12]];
  const soapParts = [[-1, 0xcfeaf5, 0, 0.012, 0, 1.7, 0.02, 1.3], [-1, 0xe6f6fb, 0.5, 0.016, 0.5, 0.9, 0.026, 0.9], [-1, 0xffffff, -0.4, 0.06, 0.2, 0.14, 0.12, 0.14], [-1, 0xffffff, 0.2, 0.05, -0.3, 0.1, 0.1, 0.1], [-1, 0xffd21f, 0.9, 0.36, -0.3, 0.42, 0.7, 0.04, -0.2], [-1, 0xffd21f, 0.9, 0.36, -0.52, 0.42, 0.7, 0.04, 0.2], [-1, 0x23262b, 0.9, 0.42, -0.265, 0.06, 0.26, 0.04, -0.2], [-1, 0x23262b, 0.9, 0.2, -0.22, 0.06, 0.06, 0.04, -0.2]];
  const jetParts = [[-1, 0x23262b, 0, 0, 0, 0.2, 0.2, 0.4], [-1, 0xc4362e, 0, 0.22, -0.1, 0.22, 0.26, 0.22], ['glow', 0xff8a2a, 0, 0, 0.21, 0.11, 0.11, 0.02]];
  const treeParts = [[29, 0x6e4a30, 0, 0.2, 0, 0.8, 0.4, 0.8], [29, 0x5a3c22, 0, 0.9, 0, 0.16, 1.1, 0.16], [-1, 0x2f7a3a, 0, 1.75, 0, 1.0, 0.8, 1.0], [-1, 0x3c9448, 0.1, 2.25, 0.05, 0.6, 0.5, 0.6], ...[[-0.52, 1.7, 0.2], [0.52, 1.6, -0.1], [0.15, 1.55, 0.52], [-0.2, 2.0, 0.52], [0.1, 1.9, -0.52]].map(q => ['glow', 0x8ef0a6, q[0], q[1], q[2], 0.22, 0.13, 0.22])];
  const pigParts = [[-1, 0xf09ab0, 0, 0.3, 0, 0.4, 0.34, 0.56], [-1, 0xf09ab0, 0, 0.36, 0.34, 0.28, 0.26, 0.2], [-1, 0xd97890, 0, 0.33, 0.46, 0.15, 0.1, 0.05], ...[-1, 1].flatMap(q => [[-1, 0xd97890, q * 0.1, 0.52, 0.32, 0.08, 0.08, 0.04], [-1, 0xd97890, q * 0.13, 0.07, 0.18, 0.1, 0.14, 0.1], [-1, 0xd97890, q * 0.13, 0.07, -0.18, 0.1, 0.14, 0.1]]), ['glow', GOLD, 0, 0.54, 0, 0.05, 0.16, 0.2]];
  const forgeParts = [[-1, 0x4a4541, 0, 0.42, -0.2, 1.4, 0.84, 0.8], ['glow', 0xff6a1a, 0, 0.45, 0.205, 0.7, 0.4, 0.02], ['glow', 0xffb347, 0, 0.85, -0.2, 0.9, 0.03, 0.45], [-1, 0x35312e, 0, 1.5, -0.45, 0.5, 1.4, 0.3], [-1, IRON, 0.45, 0.2, 0.55, 0.26, 0.4, 0.26], [-1, STEEL, 0.45, 0.47, 0.55, 0.6, 0.16, 0.26]];
  const armorParts = [[-1, STEEL, 0, 0, 0, 0.56, 0.62, 0.22], [-1, 0xb9c2c9, 0, 0.06, 0.12, 0.4, 0.36, 0.04], ...[-1, 1].map(q => [-1, 0xb9c2c9, q * 0.36, 0.24, 0, 0.2, 0.18, 0.26]), [-1, STEEL, 0, 0.55, 0, 0.34, 0.34, 0.3], [-1, 0x16181b, 0, 0.55, 0.155, 0.26, 0.06, 0.01], [-1, 0xc4362e, 0, 0.78, 0, 0.06, 0.14, 0.3]];
  const angelParts = [[-1, 0xe9edf0, 0, 0.05, 0, 0.5, 0.1, 0.3], [-1, 0xffffff, 0, 0.35, 0, 0.24, 0.5, 0.18], [-1, 0xffffff, 0, 0.72, 0, 0.2, 0.2, 0.2], ...[-1, 1].map(q => [-1, 0xf6f0d8, q * 0.28, 0.5, -0.08, 0.36, 0.34, 0.05, 0, q * 0.5]), ['glow', 0xffe9a0, 0, 0.9, 0, 0.24, 0.04, 0.24]];
  const kennelParts = [[29, 0xa8542e, 0, 0.35, 0, 0.9, 0.7, 0.9], [-1, 0x16110d, 0, 0.3, 0.455, 0.44, 0.52, 0.01], ...[-1, 1].map(q => [29, 0x5a3c22, q * 0.27, 0.85, 0, 0.75, 0.08, 1.05, 0, -q * 0.65]), [-1, 0xf2ead2, 0, 0.64, 0.46, 0.4, 0.1, 0.02]];
  const garageParts = [[-1, 0x23262b, 0, 0, 0, 1.3, 0.7, 0.07], [-1, 0x2f5f9a, 0, 0, 0.03, 1.2, 0.6, 0.04], [-1, 0xffffff, 0, -0.06, 0.055, 0.8, 0.16, 0.02], [-1, 0xffffff, -0.02, 0.07, 0.055, 0.44, 0.14, 0.02], ...[-1, 1].map(q => [-1, 0x16181b, q * 0.25, -0.16, 0.06, 0.15, 0.15, 0.02])];
  const trampParts = [[-1, 0x2f5f9a, 0, 0.3, 0, 1.9, 0.12, 1.9], [-1, 0x111215, 0, 0.365, 0, 1.5, 0.02, 1.5], ...[-1, 1].flatMap(x => [-1, 1].map(z => [-1, STEEL, x * 0.85, 0.14, z * 0.85, 0.08, 0.28, 0.08])), ['glow', 0xffd166, 0, 0.38, 0, 0.5, 0.01, 0.5]];
  const droneParts = [[0x2a2d33, 0, 0, 0, 0.34, 0.16, 0.42], [0x35e0ff, 0, 0, 0.215, 0.2, 0.07, 0.02], [STEEL, 0, -0.11, 0.16, 0.06, 0.06, 0.34], ...[-1, 1].flatMap(x => [-1, 1].flatMap(z => [[IRON, x * 0.2, 0.05, z * 0.22, 0.2, 0.04, 0.05], [0x8b939c, x * 0.32, 0.1, z * 0.24, 0.3, 0.015, 0.05, 0, x * z], [0x8b939c, x * 0.32, 0.1, z * 0.24, 0.05, 0.015, 0.3, 0, x * z]]))];
  const dogParts = [[0xb0743a, 0, 0.38, 0, 0.26, 0.26, 0.6], [0xf2ead2, 0, 0.3, 0.1, 0.2, 0.14, 0.36], [0xb0743a, 0, 0.62, 0.36, 0.26, 0.26, 0.26], [0xf2ead2, 0, 0.56, 0.54, 0.14, 0.12, 0.14], [0x15171a, 0, 0.6, 0.615, 0.07, 0.05, 0.02], ...[-1, 1].flatMap(q => [[0x15171a, q * 0.07, 0.67, 0.495, 0.04, 0.05, 0.01], [0x6e4220, q * 0.14, 0.7, 0.33, 0.06, 0.2, 0.12], [0x8a5a2c, q * 0.09, 0.13, 0.2, 0.09, 0.26, 0.09], [0x8a5a2c, q * 0.09, 0.13, -0.2, 0.09, 0.26, 0.09]]), [0x6e4220, 0, 0.56, -0.36, 0.07, 0.28, 0.07, -0.6], [0xd0302a, 0, 0.5, 0.26, 0.28, 0.06, 0.22]];
  const minesAt = b => [2, -2, 4.4, -4.4].map(u => at(b, u, half(b)[1] + 3.4)), treeAt = b => at(b, half(b)[0] - 0.6, half(b)[1] + 0.9), trampAt = b => at(b, 0.9 - half(b)[0], half(b)[1] + 1.95);
  const LIGHTS = [0xff5a4a, 0xffd166, 0x6bff8a, 0x52d6ff, 0xc77dff];
  const DOORS = [null,
    [...[0, 1, 2, 3, 4].map(i => [[0x8a5a34, 0x7a4e2c, 0x94633a][i % 3], -0.96 + i * 0.48, 1.45, 0, 0.465, 2.86, 0.09]), [0x5c3a20, 0, 0.5, 0, 2.36, 0.2, 0.15], [0x5c3a20, 0, 2.35, 0, 2.36, 0.2, 0.15], [0x5c3a20, 0, 1.42, 0, 2.45, 0.18, 0.13, 0, 0, 0.62], [GOLD, 0.98, 1.3, 0, 0.1, 0.1, 0.3]],
    [[0x7d858e, 0, 1.45, 0, 2.38, 2.86, 0.12], [0x59616a, 0, 0.75, 0, 1.9, 1.05, 0.17], [0x59616a, 0, 2.1, 0, 1.9, 1.15, 0.17], [0xd9a832, 0, 1.42, 0, 2.38, 0.14, 0.15], [0x23262b, 0.95, 1.3, 0, 0.12, 0.4, 0.28]],
    [[0x4a5058, 0, 1.45, 0, 2.4, 2.88, 0.2], [0x6b737c, 0, 1.45, 0, 2.05, 2.5, 0.26], [0x2a2d33, 0, 1.45, 0, 1.0, 1.0, 0.32], [0x2a2d33, 0, 1.45, 0, 1.0, 1.0, 0.31, 0, 0, 0.785], [GOLD, 0, 1.45, 0, 0.9, 0.1, 0.42], [GOLD, 0, 1.45, 0, 0.1, 0.9, 0.42], [0x35e0ff, 0, 2.62, 0, 1.6, 0.05, 0.28], [0x35e0ff, 0, 0.28, 0, 1.6, 0.05, 0.28]],
    [[0x1d2733, 0, 1.45, 0, 2.4, 2.88, 0.24], [0x31465c, 0, 1.45, 0, 2.1, 2.55, 0.28], ...[0, 1, 2, 3, 4].map(i => [i % 2 ? 0x8ff3ff : 0x35e0ff, 0, 0.45 + i * 0.5, 0, 1.9, 0.12, 0.32]), ...[-1, 1].map(q => [0x8ff3ff, q * 1.02, 1.45, 0, 0.07, 2.6, 0.32]), [GOLD, 0, 1.45, 0, 0.5, 0.5, 0.38]]];
  const sigOf = h => { const b = W.buildings[h.b]; return [...Object.values(h.up), h.dh > 0 ? 1 : 0, b.alive && !b.fall ? 1 : 0, b.panels.reduce((n, q) => n + (q.off ? 1 : 0), 0), h.n].join(); };
  const spots = h => { const s = slots(W.buildings[h.b]), bed = h.up.b ? 1 : 0; return { c: s.slice(0, h.up.c), g: s.slice(4, 4 + h.up.g), b: bed ? s[3] : null, s: h.up.s ? s[9] : null, m: h.up.m ? s[10] : null, k: h.up.k ? s[11] : null, v: h.up.v ? s[3] : null, is: h.up.is ? s[2] : null, ki: h.up.ki ? s[12] || corner(h, 1) : null, gy: h.up.gy ? s[13] || corner(h, -1) : null }; }; // the smallest houses have room for twelve
  function corner(h, s) { const b = W.buildings[h.b], [hu, hv] = half(b); return { p: at(b, s * (hu - 1.05), 1 - hv), yaw: yawOut(b) }; } // next to the shelf on the back wall
  function undress(h) { drop3d(h.glove); h.glove = null; wipe(h.parts); for (const c of h.cols) c.dead = true; h.cols.length = 0; drop3d(h.door); drop3d(h.plate); h.door = h.plate = null; }
  function dress(h) {
    undress(h); const b = W.buildings[h.b], up = h.up, L = h.parts, [hu, hv] = half(b), sp = spots(h); h.sig = sigOf(h);
    const solid = (p, rx, rz, y) => h.cols.push(W.addCol(p.x - rx, p.y, p.z - rz, p.x + rx, p.y + y, p.z + rz, null)), turned = (yaw, a, c) => Math.abs(Math.sin(yaw)) > 0.7 ? [c, a] : [a, c];
    // the furniture stays even when the house falls down
    for (const s of sp.c) { thing(L, s.p, s.yaw, chestParts(h.c)); solid(s.p, ...turned(s.yaw, 0.6, 0.36), 0.75); }
    for (const s of sp.g) { thing(L, s.p, s.yaw, genParts); solid(s.p, ...turned(s.yaw, 0.65, 0.43), 0.95); }
    for (const [s, parts, x, z, y] of [[sp.s, shopParts, 0.7, 0.36, 1], [sp.k, benchParts, 0.7, 0.38, 1], [sp.m, healParts, 0.6, 0.5, 0.15], [sp.ki, kitchenParts, 0.7, 0.32, 1.7], [sp.gy, gymParts, 0.4, 0.6, 0.5]]) if (s) { thing(L, s.p, s.yaw, parts); solid(s.p, ...turned(s.yaw, x, z), y); }
    if (!b.alive || b.fall) { flush(); return; }
    if (sp.b) thing(L, sp.b.p, sp.b.yaw, bedParts(h.c));
    if (sp.v) thing(L, _o.set(sp.v.p.x - Math.sin(sp.v.yaw) * 0.45, 1.75, sp.v.p.z - Math.cos(sp.v.yaw) * 0.45), sp.v.yaw, safeParts);
    if (sp.is) thing(L, _o.set(sp.is.p.x - Math.sin(sp.is.yaw) * 0.5, 1.8, sp.is.p.z - Math.cos(sp.is.yaw) * 0.5), sp.is.yaw, keepParts);
    const yo = yawOut(b); if (up.ro) thing(L, at(b, 2.6, hv + 0.55, 5.1), yo, rocketParts); if (up.ra) thing(L, at(b, -2.6, hv + 0.4, 5), yo, radarParts);
    if (up.ga) thing(L, at(b, 1.5, hv - 3.9, 3.95), yo, gasParts); if (up.su) thing(L, at(b, -1.5, hv - 4.2, 3.95), yo, supplyParts);
    if (up.bo) thing(L, at(b, 2.4, hv + 0.36, 1.75), yo, boardParts); if (up.ct) thing(L, at(b, 1.85, hv - 0.42, 2), yo + Math.PI, dealParts);
    if (up.tp) thing(L, at(b, 0, 0), yo, padParts);
    if (up.tm) { const p = at(b, 0, 2.4 - hv); thing(L, p, yo + Math.PI / 2, treadParts); solid(p, ...turned(yo + Math.PI / 2, 0.42, 0.85), 0.2); }
    if (up.pu) { h.glove = bake(gloveParts); h.glove.rotation.y = yo; h.gx = 0; h.glove.position.copy(at(b, -1.75, hv + 0.45, 1.5)); G.scene.add(h.glove); }
    if (up.fl) for (const q of [-1, 1]) thing(L, at(b, q * 1.42, hv + 0.3, 0.75), yo, jetParts);
    if (up.mi) for (const p of minesAt(b).slice(0, up.mi * 2)) thing(L, p, yo, mineParts);
    if (up.so) thing(L, at(b, -2.1, hv - 3.2), yo, soapParts);
    if (up.fe) for (const [u0, v0, u1, v1] of [[hu, hv, hu, -hv], [hu, -hv, -hu, -hv], [-hu, -hv, -hu, hv]]) { // two wires along every wall but the front
      const o = 0.5, q = (u, v) => at(b, u + Math.sign(u) * o, v + (v < 0 ? -o : 0)), a = q(u0, v0), z = q(u1, v1), x = Math.abs(a.x - z.x), w = Math.abs(a.z - z.z), n = Math.round(Math.max(x, w) / 3.2);
      for (const y of [0.7, 1.75]) cell(L, 'glow', 0xffe14a, (a.x + z.x) / 2, y, (a.z + z.z) / 2, Math.max(x, 0.035), 0.035, Math.max(w, 0.035)); for (let i = 0; i < n; i++) thing(L, _o.lerpVectors(a, z, i / n), 0, fenceParts);
    }
    if (up.mt) thing(L, treeAt(b), yo, treeParts); if (up.tr) thing(L, trampAt(b), yo, trampParts); if (up.pe) thing(L, at(b, 0.6 - hu, hv + 0.55), yo, kennelParts); if (up.ca) thing(L, at(b, 3.9, hv + 0.32, 3), yo, garageParts);
    if (up.bk) thing(L, at(b, 1.5, 0.6 - hv, 1.8), yo, pigParts); if (up.an) thing(L, at(b, 0, 0.6 - hv, 1.8), yo, angelParts);
    if (up.ar) { const s = slots(b)[0]; thing(L, _o.set(s.p.x - Math.sin(s.yaw) * 0.5, 1.75, s.p.z - Math.cos(s.yaw) * 0.5), s.yaw, armorParts); }
    if (up.fo) { const p = [1, -1].map(q => at(b, q * hu * 0.5, 0)).find(p => !b.cols.some(c => c.miny < 0.1 && c.maxy < 2 && p.x + 0.5 > c.minx && p.x - 0.5 < c.maxx && p.z + 0.5 > c.minz && p.z - 0.5 < c.maxz)) || at(b, hu * 0.5, 0); thing(L, p, yo, forgeParts); solid(p, ...turned(yo, 0.7, 0.6), 0.85); }
    if (up.de) for (const q of [-1, 1]) thing(L, at(b, q * 3.4, hv + 0.75), yo, plantParts);
    if (up.de > 1) { const n = Math.min(14, Math.floor(hu * 1.8)); for (let i = 0; i < n; i++) { const p = at(b, (i / (n - 1) - 0.5) * (hu * 2 - 0.6), hv + 0.3, 4.5 + (i % 2) * 0.1); cell(L, 'glow', LIGHTS[i % 5], p.x, p.y, p.z, 0.15, 0.2, 0.15, yo); } }
    if (up.de > 2) { const p = at(b, 0, hv - 2.4), x = b.side < 2; cell(L, -1, h.c, p.x, 0.012, p.z, x ? 2.6 : 2.2, 0.024, x ? 2.2 : 2.6); cell(L, -1, 0xf2ead2, p.x, 0.014, p.z, x ? 2.2 : 1.8, 0.03, x ? 1.8 : 2.2); cell(L, -1, h.c, p.x, 0.016, p.z, x ? 1.9 : 1.5, 0.036, x ? 1.5 : 1.9); for (const q of [-1, 1]) thing(L, at(b, q * (hu * 0.55 + 0.5), 0.65 - hv), yo, lampParts); }
    if (up.de > 3) for (const y of [0.22, 4.2]) for (const q of [-1, 1]) { const door = y < 1 && q === (b.side % 2 ? 1 : -1); if (!door || b.side > 1) cell(L, 'glow', h.c, b.x + q * (b.w / 2 + 0.16), y, b.z, 0.08, 0.08, b.d + 0.3); if (!door || b.side < 2) cell(L, 'glow', h.c, b.x, y, b.z + q * (b.d / 2 + 0.16), b.w + 0.3, 0.08, 0.08); }
    if (up.r) thing(L, at(b, 1.5, hv - 2.2, 3.55), yawOut(b) + Math.PI, robotParts);
    if (up.a) thing(L, at(b, -1.55, hv + 0.3, 3.15), yawOut(b), alarmParts);
    if (up.f) thing(L, at(b, 0, hv + 1.15), yawOut(b), spikeParts);
    if (up.i) thing(L, at(b, -1.5, hv - 2.4, 3.95), yawOut(b), iceParts);
    if (up.z) thing(L, at(b, 0.6 - hu, hv + 0.4, 4.75), yawOut(b), coilParts);
    if (up.e) thing(L, at(b, hu - 0.6, hv + 0.4, 4.75), yawOut(b), rodParts);
    if (up.t > 0) thing(L, at(b, 0, hv + 0.55, 5.6), yawOut(b), gunParts); if (up.t > 1) thing(L, at(b, 0, -hv + 1.4, 3.7), yawOut(b), gunParts);
    if (up.w) { // plates along the outside, with gaps where the wall is gone
      const runs = []; for (const ax of [1, 3]) for (const s of [-1, 1]) {
        const k = ax === 1 ? 'z' : 'x', e = ax === 1 ? 'x' : 'z', ps = b.panels.filter(q => q.ax === ax && q.y0 < 0.1 && !q.off && Math.sign(q[e] - b[e]) === s).sort((p, q) => p[k] - q[k]);
        let r = null; for (const q of ps) { const a = q[k] - q.w / 2, z = q[k] + q.w / 2; if (r && Math.abs(a - r.z) < 0.05) r.z = z; else runs.push(r = { ax, s, w: q[e] + s * 0.175, a, z }); }
        if (up.w > 2) for (const q of ps) if (q.c.panes) for (const p of q.c.panes.values()) for (const o of [-0.3, 0, 0.3]) { const u = p[k] + o * p.w, w = q[e] + s * 0.21; cell(L, -1, IRON, ax === 1 ? w : u, 2.45, ax === 1 ? u : w, 0.06, 2.05, 0.06); }
      }
      const beam = (r, y, h2, t, lay, col) => { const m = (r.a + r.z) / 2, l = r.z - r.a, w = r.w + r.s * t / 2; if (r.ax === 1) cell(L, lay, col, w, y, m, t, h2, l); else cell(L, lay, col, m, y, w, l, h2, t); };
      for (const r of runs) {
        if (up.w === 1) { beam(r, 0.45, 0.3, 0.1, 9, WOOD); beam(r, 1.12, 0.26, 0.1, 9, 0x9a683c); } else { beam(r, 0.68, 1.3, 0.08, -1, STEEL); beam(r, 1.3, 0.1, 0.13, -1, IRON); beam(r, 0.1, 0.14, 0.13, -1, IRON); }
        if (up.w > 3) beam(r, 3.78, 0.5, 0.1, -1, STEEL); if (up.w > 4) { beam(r, 3.78, 0.06, 0.14, 'glow', 0x35e0ff); beam(r, 0.75, 0.05, 0.12, 'glow', 0x35e0ff); }
      }
      if (up.w > 1) for (const sx of [-1, 1]) for (const sz of [-1, 1]) { cell(L, -1, IRON, b.x + sx * b.w / 2, 2.15, b.z + sz * b.d / 2, 0.5, 4.3, 0.5); if (up.w > 4) cell(L, 'glow', 0x35e0ff, b.x + sx * (b.w / 2 + 0.2), 2.2, b.z + sz * (b.d / 2 + 0.2), 0.14, 3, 0.14); }
    }
    const w = Math.min(4.2, hu * 1.3), pl = h.plate = board(w, w * 0.2, 512, (g, x, y) => { g.fillStyle = '#17191d'; g.fillRect(0, 0, x, y); g.strokeStyle = '#' + _c.set(h.c).getHexString(); g.lineWidth = 12; g.strokeRect(6, 6, x - 12, y - 12); g.fillStyle = '#fff'; g.font = '700 54px "Chakra Petch", Arial, sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(h.n + "'s house", x / 2, y / 2 + 2, x - 50); });
    pl.position.copy(at(b, 0, hv + 0.2, 5.75 + (up.t ? 0.75 : 0))); pl.rotation.y = yawOut(b); pl.visible = b.h > 6; G.scene.add(pl);
    if (up.d && h.dh > 0) { const g = h.door = new THREE.Group(), m = bake(DOORS[up.d]); m.position.x = 1.2; g.add(m); g.position.copy(at(b, 0, hv - 0.175)); _v.set(-1.2, 0, 0).applyAxisAngle(G.UP, yawOut(b)); g.position.add(_v); h.ang = h.want = 0; g.rotation.y = yawOut(b); G.scene.add(g); }
    flush();
  }

  // ---------- the list of houses ----------
  const int = (x, lo, hi) => Math.min(hi, Math.max(lo, x | 0)), slotOk = s => Array.isArray(s) && It.ITEMS[s[0]] ? [s[0], int(s[1], 0, 9999)] : null;
  const pack = h => ({ b: h.b, o: h.o, n: h.n, c: h.c, up: h.up, dh: Math.round(h.dh), box: h.box });
  function clean(m) { // anything that arrives from somebody else
    const b = m && W.buildings[m.b]; if (!b || b.shop || typeof m.o !== 'string' || !m.up) return null; const up = {}; for (const k in UP) up[k] = int(m.up[k], 0, UP[k].cost.length);
    return { b: b.id, o: m.o, n: String(m.n || 'Player').slice(0, 16), c: m.c & 0xffffff, up, dh: G.clamp(+m.dh || 0, 0, DOORHP[up.d]), box: [0, 1, 2].map(i => (Array.isArray(m.box) && Array.isArray(m.box[i]) ? m.box[i] : []).slice(0, cap(up)).map(slotOk).filter(Boolean)) };
  }
  // the newest state of one house, or null when nobody owns it any more
  function setHome(id, m, fx) {
    const b = W.buildings[id], old = E.homes.get(id); if (!b) return; if (!m) { if (old) { undress(old); E.homes.delete(id); b.home = null; if (b._dc) b._dc.dead = true; } flush(); return; }
    const h = old || { parts: [], cols: [], door: null, plate: null, gone: 0, ang: 0, want: 0 }, was = old ? old.dh : 0; Object.assign(h, m); E.homes.set(id, h); b.home = h;
    if (fx === 'fix') W.repair(b);
    if (sigOf(h) !== h.sig) dress(h); if (me() && h.o === me().id) G.save.touch();
    if (old && h.o === (me() && me().id) && h.dh < was && !(E.warnT > G.time)) { E.warnT = G.time + 9; feed(h.dh > 0 ? 'Someone is attacking the door of your house!' : 'Your door is broken!'); G.sfx('alarm', null, 0.6); }
    const c = at(b, 0, half(b)[1], 1.5); if (fx === 'up' || fx === 'claim') { G.fx.sparkle(c, 2, h.c, 40); G.sfx('good', c, 0.8); } else if (fx === 'fix') G.sfx('good', c, 0.8); else if (fx === 'hit' && h.dh <= 0 && was > 0) { G.sfx('crumble', c, 1); G.fx.dust(c, 10, 1.5); }
  }
  E.recv = m => { const h = m.h ? clean(m.h) : null; if (m.h && !h) return; setHome(m.b | 0, h, m.x); };
  E.list = () => [...E.homes.values()].map(pack);
  function share(h, fx) { const m = { t: 'hs', b: h.b, h: pack(h), x: fx }; G.net.send(m); setHome(h.b, clean(m.h), fx); }
  const N = () => G.net, runs = () => N().mode !== 'client';
  // While the line to a shared city is cut, its houses stay as they are: what was paid or put in comes straight back.
  const ask = q => {
    if (N().lost) { if (q.$ > 0) E.cash += q.$; if (q.op === 'put') receive(q.it); if (q.op !== 'hit' && (q.op !== 'fix' || q.$)) feed('No connection. Houses and chests work again when it is back.'); return; }
    q.t = 'hq'; if (runs()) serve(me().id, q); else { q.to = N().hostId; N().send(q); } };
  const tell = (id, m) => { m.t = 'hn'; if (id === me().id) E.note(m); else { m.to = id; N().send(m); } };
  // only runs on the computer that keeps the city
  const serve = E.serve = function (id, q) {
    const b = W.buildings[q.b | 0], h = b && E.homes.get(b.id), own = h && h.o === id, no = text => tell(id, { m: text, $: +q.$ || 0, it: q.it }); if (!b) return;
    const who = id === me().id ? { name: G.game.name, col: me().col[1].getHex() } : (i => ({ name: i ? i.name : 'Player', col: i ? i.col[1] : 0xcccccc }))(N().info.get(id));
    switch (q.op) {
      case 'claim': case 'bring': {
        const bring = q.op === 'bring' && clean(q.h); if (!b.alive || b.shop) return; if (h) return own ? 0 : no('This house belongs to ' + h.n); if (E.of(id)) return no('You already have a house');
        if ((!bring || q.here) && C.list.some(c => c.team === 'player' && c.id !== id && c !== (id === me().id ? me() : null) && !c.dead && inside(b, c.pos))) return no('Someone is inside. Only an empty house can be claimed.');
        if (bring && q.was) bring.box = settle(String(q.was), bring.box);
        share(Object.assign(bring || { up: Object.fromEntries(Object.keys(UP).map(k => [k, 0])), dh: 0, box: [[], [], []] }, { b: b.id, o: id, n: who.name, c: who.col }), 'claim'); break;
      }
      case 'leave': if (own) release(h, !q.w); break;
      case 'up': { const U = UP[q.k], n = own && U ? h.up[q.k] : 0; if (!own || !U || !b.alive || n >= U.cost.length) return no('That did not work'); h.up = Object.assign({}, h.up, { [q.k]: n + 1 }); if (q.k === 'd') h.dh = DOORHP[n + 1]; share(h, 'up'); break; }
      case 'fix': if (!own) return no('That did not work'); h.dh = DOORHP[h.up.d]; share(h, 'fix'); break;
      case 'hit': if (h && h.up.d && h.dh > 0) { h.dh = Math.max(0, h.dh - G.clamp(+q.d || 0, 0, 2000)); share(h, 'hit'); } break;
      case 'put': { const s = slotOk(q.it), x = h && q.c < h.up.c && h.box[q.c | 0]; if (!s) return; if (!own || !x || x.length >= cap(h.up)) return no('The chest is full'); x.push(s); share(h); break; }
      case 'take': { const x = h && h.box[q.c | 0], i = x ? x[q.i] && x[q.i][0] === q.id ? q.i : x.findIndex(s => s[0] === q.id) : -1; if (i < 0) return no('That is gone'); const s = x.splice(i, 1)[0]; share(h); tell(id, { it: s, m: 'Took ' + It.ITEMS[s[0]].name }); if (!own) tell(h.o, { m: who.name + ' stole your ' + It.ITEMS[s[0]].name + '!', a: 1 }); break; }
      case 'pick': if (h && !own) tell(h.o, { m: who.name + ' is picking the lock of your chest!', a: 1 }); break;
    }
  };
  function release(h, spill) { // the owner gave it up and the chests spill out, or left the city: then everything is saved on the owner's device
    const b = W.buildings[h.b], s = spots(h).c, L = h.box.flat(); if (spill && L.length) E.spill((s[0] ? s[0].p : at(b, 0, 0)).clone().setY(1), L, 0); N().send({ t: 'hs', b: h.b, h: null }); setHome(h.b, null);
  }
  // Somebody left the room: their house goes with them at once. What was in the chests is remembered for a while, because a
  // thief may have been faster than the bad news: whatever is gone by then stays gone when the owner comes back.
  const ledger = new Map();
  E.left = id => { const h = E.of(id); if (!h) return; ledger.set(id, h.box.flat().map(s => s[0])); if (ledger.size > 16) ledger.delete(ledger.keys().next().value); if (runs()) release(h); };
  E.orphans = here => { for (const h of [...E.homes.values()]) if (!here(h.o)) E.left(h.o); };
  function settle(was, box) { const have = ledger.get(was); if (!have) return box; ledger.delete(was); return box.map(x => x.filter(s => { const i = have.indexOf(s[0]); if (i < 0) return false; have.splice(i, 1); return true; })); }
  E.offline = () => { for (const h of [...E.homes.values()]) if (h.o !== me().id) setHome(h.b, null); };
  // a message only for me: text, money back, or an item
  E.note = function (m) { if (m.$ > 0) E.cash += Math.min(1e5, m.$); const s = slotOk(m.it); if (s) receive(s); if (m.m) feed(String(m.m).slice(0, 80)); if (m.a) G.sfx('alarm', null, 0.7); G.save.touch(); };
  function receive(s) { const p = me(), i = It.give(p, s[0]), it = It.ITEMS[s[0]]; if (it.ammo && p.inv[i]) p.inv[i].ammo = Math.min(it.ammo, s[1]); G.game.discover(s[0]); return i; }

  // ---------- doors ----------
  const doorway = b => b._dw || (b._dw = at(b, 0, half(b)[1] - 0.175, 1.4));
  const shut = h => h.up.d > 0 && h.dh > 0 && W.buildings[h.b].alive;
  const friend = (h, c) => c.id === h.o || (c === me() && h.o === c.id) || !!(c.bot && c.bot.leader === h.o);
  E.locked = (b, c) => !!(b.shop ? false : b.home && shut(b.home) && !(c && friend(b.home, c)));
  function doors(dt) {
    for (const h of E.homes.values()) {
      const b = W.buildings[h.b]; let dc = b._dc; if (!h.door || !shut(h)) { if (dc) dc.dead = true; continue; }
      if (!dc) { const p = doorway(b), x = b.side < 2; dc = b._dc = W.addCol(p.x - (x ? 0.12 : 1.2), 0, p.z - (x ? 1.2 : 0.12), p.x + (x ? 0.12 : 1.2), DH, p.z + (x ? 1.2 : 0.12), null); dc.dead = true; } dc.door = b;
      h.chk = (h.chk || 0) - dt; if (h.chk <= 0) {
        h.chk = 0.08; const p = doorway(b); let open = false, inWay = false;
        for (const c of C.list) { if (c.removed || c.dead || c.T.ghost) continue; const d2 = (c.pos.x - p.x) ** 2 + (c.pos.z - p.z) ** 2; if (d2 > 11 || c.pos.y > 3) continue; if (friend(h, c) || (d2 < 3.6 && inside(b, c.pos, -0.5))) { open = true; break; } if (d2 < 0.7) inWay = true; }
        if (inWay && h.want) open = true; if (open !== !!h.want) G.sfx('servo', p, 0.5, open ? 0.8 : 0.6); h.want = open ? 1 : 0;
      }
      h.ang = G.damp(h.ang, h.want, 12, dt); h.door.rotation.y = yawOut(b) + h.ang * 1.75; dc.dead = h.want > 0;
    }
  }
  const hits = new Map();
  function bash(h, d) { hits.set(h.b, (hits.get(h.b) || 0) + d); }
  // the shock door: only for whoever is close enough to touch it
  function shock(h, c) {
    const p = doorway(W.buildings[h.b]); if (!h.up.n || c.kind === 'remote' || c.dead || friend(h, c) || c.shockT > G.time || c.pts[1].distanceTo(p) > 5) return; c.shockT = G.time + 0.7;
    G.fx.bolt(p, c.pts[1], 0x8ff3ff, 1); G.sfx('zap', p, 0.7, 1.2); if (h.up.n > 1) c.st.stun = Math.max(c.st.stun || 0, 0.6); C.damage(c, 14 * h.up.n, lord(h));
  }
  // the owner of a house as a character, so its defences count as theirs
  const lord = h => h.o === me().id ? me() : C.byId.get(h.o) || null;
  E.calm = b => b.home ? CALM[b.home.up.e] : 1;
  let angelT = 0;
  E.guard = function (p, d) {
    d *= 1 - ARMOR[perk('ar')]; const a = perk('an'); if (!a || d < p.hp || angelT > G.time) return d;
    angelT = G.time + ANGEL[a]; p.hp = Math.max(p.hp, p.maxHp / 2); p.spawnProt = Math.max(p.spawnProt || 0, 3); p.st.burn = p.st.poison = 0; feed('Your guardian angel saved you'); G.sfx('good', null, 0.9); G.fx.sparkle(p.pts[1], 1.4, 0xffe9a0, 40); G.fx.ring(p.pts[1], 4, 0xffe9a0, 0.5); return 0;
  };
  E.wronged = b => { if (b.home && b.home.o !== me().id) b.home.wantedT = G.time + 12; };
  E.hitDoor = function (b, d, owner) { const h = b.home; if (!h || !shut(h) || (owner ? owner.kind === 'remote' || owner.id === h.o : !runs())) return; if (owner) shock(h, owner); else d *= CALM[h.up.e]; if (owner === me()) h.wantedT = G.time + 12; bash(h, d); G.fx.spark(doorway(b), 4, 0xffd8a0, 4); };
  E.blast = function (p, r, d, owner) { for (const h of E.homes.values()) if (shut(h)) { const k = 1 - doorway(W.buildings[h.b]).distanceTo(p) / (r + 1); if (k > 0) E.hitDoor(W.buildings[h.b], d * k, owner); } };

  // ---------- drops everybody sees ----------
  let pile = null, nDrop = 0, fedT = 0;
  E.spill = function (p, items, cash, f) { // items [id, ammo]
    if (!items.length && !(cash > 0)) return; const m = { t: 'dr', k: (me() ? me().id.slice(-6) : 'x') + (nDrop++) + Math.floor(Math.random() * 1e4), p: [p.x, p.y, p.z].map(x => Math.round(x * 100) / 100), i: items.slice(0, 30), c: Math.round(cash) }; if (f) m.f = f; N().send(m); E.dropped(m);
  };
  // every drop and every find counts once, also when the message comes twice or in the wrong order
  const known = new Set(), taken = new Set(), claims = new Map(), note = (s, x) => { s.add(x); if (s.size > 2000) s.delete(s.values().next().value); };
  E.dropped = function (m) {
    const p = new V(m.p[0], Math.max(0.7, m.p[1]), m.p[2]), k = String(m.k).slice(0, 24); if (known.has(k)) return; note(known, k);
    const L = (Array.isArray(m.i) ? m.i : []).slice(0, 30).map(slotOk).filter(Boolean), c = G.clamp(+m.c || 0, 0, 1e6);
    L.forEach((s, i) => { if (taken.has(k + ':' + i)) return; const pk = W.tossPickup(s[0], p, i / L.length * TAU + 0.4, 1.2 + (i % 3) * 0.7); if (pk) { pk.nid = k + ':' + i; pk.am = s[1]; E.drops.push({ pk, n: pk.nid, t: 240 }); } });
    if (c > 0 && !taken.has(k + ':c')) E.piles.push({ n: k + ':c', p: p.clone(), v: 3, c, t: 240, a: Math.random() * 6 });
  };
  // I took it. Should somebody else have taken the same thing in the same moment, the lower id keeps it and the other one gives it up.
  const took = (n, undo) => { note(taken, n); N().send({ t: 'dt', n }); claims.set(n, { t: G.time, undo }); if (claims.size > 60) claims.delete(claims.keys().next().value); };
  E.gone = function (n, from) {
    n = String(n).slice(0, 32); note(taken, n); const q = claims.get(n); if (q && from && from < me().id && G.time - q.t < 5) { claims.delete(n); q.undo(); G.save.touch(); }
    for (const d of E.drops) if (d.n === n && d.pk.nid === n) d.pk.act = false; const i = E.piles.findIndex(q => q.n === n); if (i >= 0) E.piles.splice(i, 1); };
  E.took = (pk, mine) => {
    if (pk.nid) { const id = pk.item; took(pk.nid, () => { const s = mine && me().inv.filter(s => s.id === id).pop(); if (s) { It.removeSlot(me(), s); feed('Somebody else was quicker'); } }); pk.nid = null; }
    if (mine) G.save.touch();
  };
  const cashTaken = q => took(q.n, () => { E.cash = Math.max(0, E.cash - q.c); feed('Somebody else was quicker'); });
  // put one item on the ground for everybody
  E.toss = function (c, s, sp) { if (c === me()) G.save.touch(); const p = c.pts[6]; E.spill(new V(p.x + Math.sin(c.yaw) * sp * 0.35, p.y, p.z + Math.cos(c.yaw) * sp * 0.35), [[s.id, s.ammo]], 0, c.bot ? c.id : undefined); };
  E.die = function (p) { const L = p.inv.concat(G.gear.list(p)), h = mine(), kept = h && W.buildings[h.b].alive ? Math.floor(E.cash * SAFE[h.up.v]) : 0, c = E.cash - kept, best = L.slice().sort((x, y) => It.ITEMS[y.id].rar - It.ITEMS[x.id].rar || worth(y.id, y.ammo) - worth(x.id, x.ammo)).slice(0, KEEP[perk('is')]), lost = L.filter(s => !best.includes(s)), n = lost.length; p.worn = {}; E.spill(p.pts[1], lost.map(s => [s.id, Math.max(0, s.ammo | 0)]), c); p.inv.length = 0; p.inv.push(...best); p.sel = 0; fedT = 0; E.cash = kept; E.close(); G.save.touch(); return (n || c >= 1 ? ' You dropped ' + [n ? n + (n === 1 ? ' item' : ' items') : '', c >= 1 ? money(c) : ''].filter(Boolean).join(' and ') + '.' : '') + (kept ? ' Your safe kept ' + money(kept) + '.' : '') + (best.length ? ' You still have ' + (best.length === 1 ? It.ITEMS[best[0].id].name : 'your ' + best.length + ' best items') + '.' : ''); };
  E.botDied = function (c) { const L = c.inv.slice().sort((a, b) => It.ITEMS[b.id].rar - It.ITEMS[a.id].rar).slice(0, 2).map(s => [s.id, s.ammo]); E.spill(c.pts[1], L, 30 + Math.floor(Math.random() * 90), c.id); c.inv.length = 0; c.worn = {}; };
  function drops(dt) {
    for (let i = E.drops.length - 1; i >= 0; i--) { const d = E.drops[i]; d.t -= dt; if (d.pk.nid !== d.n || !d.pk.act) E.drops.splice(i, 1); else if (d.t <= 0) { d.pk.act = false; E.drops.splice(i, 1); } }
    const p = me(); let n = 0;
    for (let i = E.piles.length - 1; i >= 0; i--) {
      const q = E.piles[i]; q.t -= dt; if (q.t <= 0) { E.piles.splice(i, 1); continue; } q.v -= 14 * dt; q.p.y = Math.max(0.25, q.p.y + q.v * dt); if (q.p.y > 0.3 && q.v < 0 && W.sphereCollide(_o.copy(q.p), 0.2, null)) { q.p.y -= q.v * dt; q.v = 0; }
      if (q.t < 238.8 && !p.dead && !p.car && Math.hypot(p.pos.x - q.p.x, p.pos.z - q.p.z) < 1.7 && Math.abs(p.pos.y - q.p.y) < 2.2) { E.piles.splice(i, 1); cashTaken(q); E.earn(q.c, 'picked up'); G.sfx('pick', null, 0.9, 1.4); G.fx.sparkle(q.p, 0.6, 0x7be495, 16); continue; }
      const l = q.c > 600 ? 4 : q.c > 200 ? 3 : q.c > 60 ? 2 : 1; for (let k = 0; k < l && n < 120; k++) { _q.setFromAxisAngle(G.UP, q.a + k * 1.1); pile.setMatrixAt(n++, _m.compose(_p.set(q.p.x, q.p.y - 0.14 + k * 0.11, q.p.z), _q, _s.set(0.44, 0.1, 0.24))); }
      if (Math.random() < dt * 3) G.fx.glint(q.p, _c.set(0x7be495));
    }
    pile.count = n; pile.visible = n > 0; if (n) pile.instanceMatrix.needsUpdate = true;
  }

  // ---------- the old shop ----------
  const SAY = ['Everything must go. Mostly the roof.', 'It leaks, but the prices are fair.', 'Found it, fixed it, sold it.', 'Ultras are in. Do not ask where from.', 'No refunds. No walls either, some days.', 'Mind the hole in the floor.'];
  const turn = () => Math.floor(Date.now() / 180000), left = () => 180 - Math.floor(Date.now() / 1000) % 180;
  const stock = { t: -1, L: [], sold: new Set(), show: [], say: '' };
  function restock() {
    const t = turn(); if (stock.t === t || !E.shop) return; stock.t = t; stock.sold.clear(); const R = G.mulberry((W.seed ^ t) >>> 0), B = It.x.BYR, pick = r => B[r][Math.floor(R() * B[r].length)], L = new Set();
    for (const r of [6, 6, 6, 5, 5, 4, 4, 3, 3]) { let i = pick(r), n = 0; while (L.has(i) && n++ < 9) i = pick(r); L.add(i); } L.add(It.byName('Medkit')); L.add(It.byName('Rocket Launcher')); stock.L = [...L]; stock.say = SAY[Math.floor(R() * SAY.length)];
    for (const pk of stock.show) if (pk.shop) pk.act = false; stock.show = []; const b = E.shop, v = -half(b)[1] + 2.9;
    for (let i = 0; i < 3; i++) { const pk = W.spawnPickup(stock.L[i], at(b, (i - 1) * 0.95, v, 1.42)); if (pk) { pk.shop = true; stock.show.push(pk); } }
    if (E.view && (E.view.k === 'shop' || E.view.a)) feed('The shop has new stock');
  }
  function openShop(b) {
    b.shop = true; b.hp = b.maxHp * 0.42; E.shop = b; const L = E.shopParts = [], [hu, hv] = half(b), R = G.mulberry(W.seed + 99), y0 = yawOut(b), rr = (a, z) => a + (z - a) * R();
    const loc = (u, v, y, sx, sy, sz, lay, col, rz, yaw, rx) => { const p = at(b, u, v, y); cell(L, lay, col, p.x, p.y, p.z, sx, sy, sz, y0 + (yaw || 0), rx || 0, rz || 0); return p; };
    // boards nailed over the windows, rusty sheets and a beam that came loose
    for (const p of b.panes) { if (R() < 0.3) continue; const ax = p.ax === 1, s = Math.sign(ax ? p.x - b.x : p.z - b.z), yaw = ax ? Math.PI / 2 : 0; for (let i = 0; i < 3; i++) cell(L, 9, [0x6b4a2c, 0x5a4028, 0x7a5a38][i], p.x + (ax ? s * 0.24 : rr(-0.1, 0.1)), 1.75 + i * 0.62 + rr(-0.1, 0.1), p.z + (ax ? rr(-0.1, 0.1) : s * 0.24), 2.1, 0.22, 0.05, yaw, 0, rr(-0.22, 0.22)); }
    for (const q of b.panels) if (q.y0 < 0.1 && R() < 0.4) { const ax = q.ax === 1, s = Math.sign(ax ? q.x - b.x : q.z - b.z); cell(L, -1, [0x7a4526, 0x6a5a48, 0x8a5530][Math.floor(R() * 3)], q.x + (ax ? s * 0.2 : 0), 0.75, q.z + (ax ? 0 : s * 0.2), Math.min(1.7, q.w * 0.8), 1.2, 0.04, ax ? Math.PI / 2 : 0, 0, rr(-0.12, 0.12)); }
    loc(2.1, hv + 0.55, 1.5, 0.22, 3.4, 0.07, 9, 0x5a4028, 0.12, 0, -0.28); loc(-2.2, hv + 0.8, 0.35, 0.8, 0.7, 0.7, 9, 0x6b4a2c, 0, 0.4); loc(-2.9, hv + 0.7, 0.28, 0.6, 0.55, 0.6, 9, 0x7a5a38, 0, -0.3); loc(-2.3, hv + 0.78, 0.95, 0.5, 0.45, 0.5, 9, 0x5a4028, 0, 0.9);
    // counter, till, crates, a shelf that gave way
    const cv = -hv + 2.9, c = loc(0, cv, 0.5, 3.1, 1, 0.7, 29, 0x6b4a2c), x = b.side < 2; loc(0, cv, 1.03, 3.3, 0.08, 0.85, 29, 0x8a6238); for (let i = -3; i < 4; i++) loc(i * 0.44, cv + 0.36, 0.5, 0.05, 0.9, 0.04, 29, 0x4a3220);
    b.cols.push(W.addCol(c.x - (x ? 0.4 : 1.6), 0, c.z - (x ? 1.6 : 0.4), c.x + (x ? 0.4 : 1.6), 1.08, c.z + (x ? 1.6 : 0.4), null));
    loc(-1.45, cv - 0.1, 1.22, 0.36, 0.28, 0.34, -1, 0x6a3a22); loc(-1.45, cv - 0.2, 1.42, 0.34, 0.16, 0.1, -1, 0x2a2d33); loc(-1.45, cv - 0.145, 1.42, 0.26, 0.09, 0.02, 'glow', 0x6bff8a);
    for (const [u, v, s, a] of [[-hu + 1, hv - 1.1, 0.9, 0.2], [-hu + 1.9, hv - 1, 0.7, -0.3], [-hu + 1.1, hv - 1.2, 0.6, 0.6], [hu - 1, -hv + 2.2, 0.9, 0.1], [hu - 1.1, -hv + 3.2, 0.7, 0.5]]) loc(u, v, s === 0.6 ? 1.2 : s / 2, s, s, s, 29, 0x7a5a38, 0, a);
    for (let i = 0; i < 2; i++) loc((i - 0.5) * 2, -hv + 0.75, 2.3 + i * 0.1, 1.9, 0.06, 0.4, 29, 0x7a5a38, i ? -0.2 : 0.05);
    for (let i = 0; i < 9; i++) loc(rr(-1.7, 1.7), -hv + 0.75, 1.98, rr(0.12, 0.24), rr(0.2, 0.36), 0.2, 29, [0x8a3a2a, 0x3a5a6a, 0x6a6a3a, 0x9a8a6a][i % 4], rr(-0.1, 0.1));
    loc(0, cv + 0.6, 2.95, 0.22, 0.22, 0.22, 'glow', 0xffc878); E.bulbI = -1 - L[L.length - 1]; loc(0, cv + 0.6, 3.6, 0.02, 1.1, 0.02, -1, 0x15151a);
    // whoever runs it: a very old cube person
    const k = E.keep = new THREE.Group(), body = bake([[0x5a4636, -0.11, 0.42, 0, 0.2, 0.84, 0.22], [0x5a4636, 0.11, 0.42, 0, 0.2, 0.84, 0.22], [0x8a7a5a, 0, 1.12, 0, 0.5, 0.58, 0.28], [0x4a5a3a, 0, 0.98, 0.15, 0.4, 0.72, 0.03], [0x8a7a5a, -0.33, 1.1, 0.16, 0.15, 0.15, 0.5], [0x8a7a5a, 0.33, 1.1, 0.16, 0.15, 0.15, 0.5], [0x9a8a6a, 0.33, 1.1, 0.44, 0.15, 0.15, 0.1], [0x9a8a6a, -0.33, 1.1, 0.44, 0.15, 0.15, 0.1]]);
    const head = E.head = bake([[0x9a8a6a, 0, 0.18, 0, 0.36, 0.36, 0.36], [0x15171a, -0.08, 0.22, 0.185, 0.05, 0.07, 0.01], [0x15171a, 0.08, 0.22, 0.185, 0.05, 0.07, 0.01], [0xe8e4da, 0, 0.04, 0.17, 0.3, 0.16, 0.08], [0xe8e4da, 0, -0.08, 0.17, 0.2, 0.14, 0.06], [0xe8e4da, -0.08, 0.3, 0.19, 0.09, 0.025, 0.02, 0, 0, 0.2], [0xe8e4da, 0.08, 0.3, 0.19, 0.09, 0.025, 0.02, 0, 0, -0.2], [0x3a2a1c, 0, 0.38, 0, 0.56, 0.04, 0.56], [0x3a2a1c, 0, 0.47, 0, 0.34, 0.18, 0.34], [0x8a3a2a, 0, 0.41, 0, 0.35, 0.05, 0.35]]); head.position.y = 1.42;
    k.add(body, head); k.position.copy(at(b, 0, -hv + 1.95)); k.rotation.y = y0; G.scene.add(k);
    const s = E.sign = board(4.6, 1.15, 1024, (g, w, h) => {
      const r = (a, z) => a + (z - a) * R(); for (let i = 0; i < 4; i++) { g.fillStyle = ['#5a4028', '#4c3520', '#63482e', '#523a24'][i]; g.fillRect(0, i * h / 4, w, h / 4 - 3); } for (let i = 0; i < 240; i++) { g.fillStyle = 'rgba(20,12,6,' + r(0.05, 0.3) + ')'; g.fillRect(r(0, w), r(0, h), r(20, 160), r(1, 3)); }
      g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillStyle = '#f2d9a0'; g.font = '700 118px "Chakra Petch", Georgia, serif'; g.save(); g.translate(w / 2, h * 0.4); g.rotate(-0.015); g.fillText('OLD SHOP', 0, 0); g.restore(); g.font = '600 44px Georgia, serif'; g.fillStyle = '#d8b878'; g.fillText('buys everything, sells ULTRAS', w / 2, h * 0.8);
      g.globalCompositeOperation = 'destination-out'; g.beginPath(); g.moveTo(w, 0); g.lineTo(w - 90, 0); g.lineTo(w - 40, 60); g.lineTo(w, 90); g.fill();
    }); s.material.transparent = true; s.material.side = THREE.DoubleSide; s.position.copy(at(b, 0, hv + 0.34, 4.95)); s.rotation.set(0, y0, 0.045, 'YXZ'); G.scene.add(s);
    stock.t = -1; restock(); flush();
  }
  E.onBuild = function () { // a new city
    for (const h of E.homes.values()) { drop3d(h.door); drop3d(h.plate); drop3d(h.glove); } E.homes.clear(); E.piles.length = E.drops.length = free.length = 0; gfree = []; rockets.length = 0; hits.clear(); drop3d(E.keep); drop3d(E.sign); E.close();
    if (!glow) {
      glow = G.mkInst(new THREE.BoxGeometry(1, 1, 1), new THREE.MeshBasicMaterial({ color: 0xffffff }), 1500, false); G.scene.add(glow);
      pile = G.mkInst(new THREE.BoxGeometry(1, 1, 1), new THREE.MeshStandardMaterial({ color: 0x57b368, emissive: 0x1f6a30, emissiveIntensity: 0.7, roughness: 0.7 }), 130, true); G.scene.add(pile);
    }
    glow.count = 0; let best = null, bs = 1e9;
    for (const b of W.buildings) { const s = b.h * 3 + Math.hypot(b.x, b.z) * 0.12 + (Math.min(b.w, b.d) < 10 ? 60 : 0) + Math.max(b.w, b.d) * 0.4; if (s < bs) { bs = s; best = b; } }
    if (best) openShop(best);
  };
  // the house as it is saved, and as it moves to another city: upgrades and chests, without a building
  E.keepsake = function () { const h = mine(); return h ? { up: h.up, box: h.box } : E.saved; };
  E.forget = function () { const h = me() && mine(); E.saved = null; if (h) ask({ op: 'leave', b: h.b, w: 1 }); };
  E.unpack = function (k) { if (!k) return; E.saved = k; feed('This is a different city. Walk into an empty building to put your house there.'); };
  E.sync = function (list) { // what the running city says, when I join it
    const old = mine(), keep = old && pack(old); for (const id of [...E.homes.keys()]) setHome(id, null); for (const m of Array.isArray(list) ? list.slice(0, 40) : []) { const h = clean(m); if (h) setHome(h.b, h); } if (keep && !mine()) ask({ op: 'bring', b: keep.b, h: keep, was: N().was || me().id }); N().was = undefined;
  };
  E.renamed = (a, b) => { for (const h of E.homes.values()) if (h.o === a) h.o = b; };

  // ---------- what I am standing at ----------
  let spot = null, spotT = 0, pickT = null; const opened = new Map();
  const canOpen = (h, i) => h.o === me().id || !W.buildings[h.b].alive || opened.get(h.b + ':' + i) > G.time;
  const lockTime = h => (4 + h.up.d * 2) * (h.up.a > 1 ? 3 : 1);
  // the connection with the shop works anywhere inside your own house, as long as it stands
  const linked = h => !!h && h.up.s > 0 && W.buildings[h.b].alive && !W.buildings[h.b].fall && inside(W.buildings[h.b], me().pos);
  function look() {
    const p = me(); spot = null; if (!p || p.dead || p.car || p.rag || p.climb || p.pos.y > 3) return;
    const s = E.shop; if (s && inside(s, p.pos) && p.pos.distanceTo(at(s, 0, -half(s)[1] + 4.1)) < 2.6) { spot = { k: 'shop' }; return; }
    for (const h of E.homes.values()) { const b = W.buildings[h.b]; if (!inside(b, p.pos, 1)) continue; const L = spots(h).c; for (let i = 0; i < L.length; i++) if (Math.hypot(L[i].p.x - p.pos.x, L[i].p.z - p.pos.z) < 1.75) { spot = { k: 'chest', h, i }; return; } const t = h.o === p.id && linked(h) && spots(h).s; if (t && Math.hypot(t.p.x - p.pos.x, t.p.z - p.pos.z) < 1.75) { spot = { k: 'link', h }; return; } }
    const b = W.buildingAt(p.pos); if (!b || b.shop) return; spot = b.home ? { k: b.home.o === p.id ? 'home' : 'other', h: b.home } : { k: 'empty', b };
  }
  // text for the middle of the screen; strong ones come before items on the ground
  E.prompt = function () {
    if (!spot) return null; const key = (k, t) => G.isMobile ? 'Tap ' + t : 'Press ' + k;
    if (spot.k === 'shop') return { strong: 1, t: key('E', 'USE') + ' to trade', s: stock.say };
    if (spot.k === 'link') return { strong: 1, t: key('E', 'USE') + ' to buy and sell', s: 'Connected with the old shop.' };
    if (spot.k === 'chest') { const h = spot.h, n = h.box[spot.i].length; if (pickT) return { strong: 1, t: 'Picking the lock… ' + Math.round(pickT.t / pickT.T * 100) + '%', s: 'Stay close. ' + h.n + ' has been warned.' }; return canOpen(h, spot.i) ? { strong: 1, t: key('E', 'USE') + ' to open the chest', s: n + ' of ' + cap(h.up) + ' items' } : { strong: 1, t: key('E', 'USE') + ' to break into this chest', s: 'It belongs to ' + h.n + '. Takes ' + lockTime(h) + ' seconds.' }; }
    if (spot.k === 'empty') return mine() ? null : E.saved ? { t: key('M', 'HOUSE') + ' to put your house here', s: 'All your upgrades and chests come along.' } : { t: key('M', 'HOUSE') + ' to claim this house', s: 'Nobody owns it. Repair it, add a door, chests and generators.' };
    if (spot.k === 'home') return { t: key('M', 'HOUSE') + ' to upgrade or repair your house' };
    return { t: 'This house belongs to ' + spot.h.n };
  };
  // E was pressed; true when it was meant for me
  E.use = function () {
    if (!spot) return false; if (spot.k === 'shop') { open('shop', 'buy'); return true; } if (spot.k === 'link') { E.view = null; open('house', 'buy'); return true; } if (spot.k !== 'chest') return false; const { h, i } = spot;
    if (canOpen(h, i)) { E.view = null; open('chest', i, h.b); } else if (!pickT) { pickT = { b: h.b, i, t: 0, T: lockTime(h) }; h.wantedT = G.time + 15; ask({ op: 'pick', b: h.b }); } return true;
  };
  // M, or the HOUSE button
  E.menu = function () { const p = me(); if (!p || p.dead) return; look(); if (spot && spot.k === 'empty' && !mine()) { const b = spot.b.id; ask(E.saved ? { op: 'bring', here: 1, b, h: { b, o: p.id, up: E.saved.up, box: E.saved.box, dh: 1e9 } } : { op: 'claim', b }); if (!runs()) feed('Claiming…'); return; } if (E.view) return E.close(); open('house'); };
  E.spawn = function () { const h = mine(), b = h && W.buildings[h.b], s = h && h.up.b && b.alive && !b.fall && spots(h).b; if (!s) return null; return new V(s.p.x + Math.sin(s.yaw) * 1.9, 0, s.p.z + Math.cos(s.yaw) * 1.9); };

  // ---------- the panel ----------
  const esc = s => G.esc(s); let html = '', sure = 0;
  function open(k, a, b) { if ($('peco').hidden) G.ui.toggle('peco'); E.view = { k, a, b }; html = ''; sure = 0; paint(); $('peco').scrollTop = 0; }
  E.close = function () { if (!E.view) return; E.view = null; $('peco').hidden = true; };
  const name = id => `<b style="color:${It.RAR[It.ITEMS[id].rar].c}">${esc(It.ITEMS[id].name)}</b>`;
  const row = (id, am, act, label, dis, extra) => { const ds = It.describe(id); return `<div class="er"><p>${name(id)}<small>${It.RAR[It.ITEMS[id].rar].n}${uses(It.ITEMS[id]) && am < It.ITEMS[id].ammo ? ', ' + am + ' left' : ''} · ${esc(ds.s)}${extra ? '<br>' + esc(ds.d) : ''}</small></p><button data-a="${act}" ${dis ? 'disabled' : ''}>${label}</button></div>`; };
  const fixCost = (b, h) => b.alive ? Math.ceil(((1 - Math.max(0, b.hp) / b.maxHp) * 350 + b.panels.filter(q => q.off).length * 20 + b.lost * 30 + (h.up.d ? (1 - h.dh / DOORHP[h.up.d]) * UP.d.cost[h.up.d - 1] * 0.4 : 0)) / 5) * 5 : 450;
  const dist = b => Math.round(Math.hypot(b.x - me().pos.x, b.z - me().pos.z));
  const tabsOf = (L, on) => L.map(([k, n]) => `<button data-a="tab:${k}" class="${on === k ? 'on' : ''}">${n}</button>`).join(''), TRADE = [['buy', 'Buy'], ['sell', 'Sell your items']];
  function trade(a) { // what the shop has, or what it would pay for my things
    const p = me(); if (a === 'buy') return `<p class="en">${esc(stock.say)} New stock every three minutes. Ultra items are sold nowhere else.</p><div class="eg">` + stock.L.map((id, i) => { const c = price(id); return stock.sold.has(i) ? '' : row(id, 1e9, 'buy:' + i, money(c), E.cash < c, It.ITEMS[id].rar > 5); }).join('') + '</div>';
    const junk = p.inv.filter(s => It.ITEMS[s.id].rar < 3), sum = junk.reduce((a, s) => a + pays(s.id, s.ammo), 0); return (junk.length > 1 ? `<button data-a="junk" class="pri">Sell everything below Epic for ${money(sum)}</button>` : '') + (p.inv.length ? '<div class="eg">' + p.inv.map((s, i) => row(s.id, s.ammo, 'sell:' + i + ':' + s.id, 'Sell ' + money(pays(s.id, s.ammo)))).join('') + '</div>' : '<p class="en">Your bag is empty. Loot houses and the streets, then come back.</p>');
  }
  function paint() {
    const v = E.view; if (!v) return; const p = me(); let t = '', tabs = '', o = '';
    if (v.k === 'shop') {
      t = 'The old shop'; tabs = tabsOf(TRADE, v.a); o = trade(v.a);
    } else if (v.k === 'chest') {
      const h = E.homes.get(v.b); if (!h || !h.box[v.a] || h.up.c <= v.a) return E.close(); const own = h.o === p.id, x = h.box[v.a]; t = own ? 'Your chest' : 'Chest of ' + h.n;
      o = `<div class="e2"><div><h4>In the chest, ${x.length} of ${cap(h.up)}</h4>${x.map((s, i) => row(s[0], s[1], 'take:' + i + ':' + s[0], own ? 'Take' : 'Steal', p.inv.length >= It.SLOTS)).join('') || '<p class="en">Empty</p>'}</div><div><h4>Your bag, ${p.inv.length} of ${It.SLOTS}</h4>${p.inv.map((s, i) => row(s.id, s.ammo, 'put:' + i + ':' + s.id, 'Store', !own || x.length >= cap(h.up))).join('') || '<p class="en">Empty</p>'}</div></div>`;
    } else {
      const h = mine(), link = linked(h); t = 'Your house'; const melt = h && h.up.fo && W.buildings[h.b].alive && inside(W.buildings[h.b], p.pos); if (v.a === 'forge' ? !melt : !link) v.a = null; if (link || melt) tabs = tabsOf([['house', 'House'], ...(link ? TRADE : []), ...(melt ? [['forge', 'Forge']] : [])], v.a || 'house');
      if (v.a === 'forge') { t = 'Your forge'; o = forge(h); } else if (v.a) { t = 'The old shop, from home'; o = trade(v.a); } else if (!h) o = `<p class="en">${E.saved ? 'Your house is saved with all its upgrades. To put it somewhere, walk' : 'You have no house yet. Walk'} into any building that nobody owns and ${G.isMobile ? 'tap HOUSE' : 'press M'} to claim it. It is free.</p><p class="en">Money comes from wrecking players and monsters, from selling items in the old shop (the $ on the map${E.shop ? ', ' + dist(E.shop) + ' m away' : ''}) and from generators in your house.</p>`;
      else {
        const b = W.buildings[h.b], near = inside(b, p.pos, 10), fc = fixCost(b, h), hp = b.alive ? Math.round(Math.max(0, b.hp) / b.maxHp * 100) : 0, off = b.panels.filter(q => q.off).length;
        o = `<p class="en">${b.alive ? 'Condition ' + hp + '%' + (off ? ', ' + off + (off === 1 ? ' wall panel' : ' wall panels') + ' missing' : '') + (h.up.d ? ', door ' + Math.round(h.dh / DOORHP[h.up.d] * 100) + '%' : ', no door') : 'Your house was destroyed. Chests lie open in the rubble until you rebuild'}${h.up.g ? '. Generators ' + (b.alive ? 'earn ' + money(income(h)) + ' every second' : 'are off') : ''}.${near ? '' : ' <b>Go home to build and repair (' + dist(b) + ' m away).</b>'}</p>`;
        if (fc > 0) o += `<div class="er"><p><b>${b.alive ? 'Repair' : 'Rebuild'}</b><small>${b.alive ? 'Walls, windows, storeys and the door are good as new.' : 'Everything you bought comes back with it.'}</small></p><button class="pri" data-a="fix" ${near && E.cash >= fc ? '' : 'disabled'}>${money(fc)}</button></div>`;
        if (h.up.tp && b.alive && !b.fall && !inside(b, p.pos)) { const s = Math.ceil(beamT - G.time); o += `<div class="er" style="margin-top:5px"><p><b>Teleporter</b><small>${s > 0 ? 'Charging, ready in ' + s + ' seconds.' : 'Takes you home at once.'}</small></p><button class="pri" data-a="beam" ${s > 0 ? 'disabled' : ''}>Go home</button></div>`; }
        if (h.up.ca && b.alive && !b.fall && (near || h.up.ca > 1)) { const s = Math.ceil(carT - G.time); o += `<div class="er" style="margin-top:5px"><p><b>Garage</b><small>${s > 0 ? 'Your next car is ready in ' + s + ' seconds.' : 'Puts a new car next to you. Go outside first.'}</small></p><button class="pri" data-a="car" ${s > 0 ? 'disabled' : ''}>Get a car</button></div>`; }
        o += `<div class="tabs" style="margin-top:6px">${PART.map((n, i) => `<button data-a="part:${i}" class="${i === part ? 'on' : ''}">${n}</button>`).join('')}</div><div class="eg">`;
        for (const k in UP) { const U = UP[k], n = h.up[k], max = n >= U.cost.length; if (U.part !== part) continue; o += `<div class="er"><p><b>${U.n}</b><i>${U.cost.map((_, i) => `<s class="${i < n ? 'on' : ''}"></s>`).join('')}</i><small>${k === 's' && max ? (link ? 'Connected. Buy and Sell are at the top of this list.' : 'Go inside your house to buy and sell.') : max ? 'Fully upgraded. ' + (n > 1 && k === 't' ? 'Heavy barrels and long range.' : U.d[n - 1] + '.') : (n ? 'Next: ' : '') + U.d[n] + '.'}</small></p><button data-a="up:${k}" ${max || !near || !b.alive || E.cash < U.cost[n] ? 'disabled' : ''}>${max ? 'Max' : money(U.cost[n])}</button></div>`; }
        o += `</div><button data-a="leave" style="margin-top:10px">${sure ? 'Click again to give up this house' : 'Give up this house'}</button>`;
      }
    }
    const s = t + '|' + tabs + '|' + o; $('ecoc').textContent = money(E.cash); if (s === html) return; html = s; $('ecot').textContent = t; $('ecotabs').innerHTML = tabs; $('ecob').innerHTML = o;
  }
  let beamT = 0, carT = 0, part = 0;
  // the forge: the three cheapest items of one rarity become one of the next
  const ofRar = r => me().inv.filter(s => It.ITEMS[s.id].rar === r).sort((a, b) => worth(a.id, a.ammo) - worth(b.id, b.ammo));
  function forge(h) {
    return '<p class="en">Three items of the same kind become one random item of the next kind. The cheapest three in your bag are used.</p><div class="eg">' + It.RAR.slice(0, 6).map((R, r) => { const L = ofRar(r), ok = r < MELT[h.up.fo]; return `<div class="er"><p><b style="color:${R.c}">${R.n}</b> to <b style="color:${It.RAR[r + 1].c}">${It.RAR[r + 1].n}</b><small>${!ok ? 'Upgrade your forge first.' : L.length < 3 ? 'You have ' + L.length + ' of 3.' : 'Uses ' + L.slice(0, 3).map(s => esc(It.ITEMS[s.id].name)).join(', ') + '.'}</small></p><button data-a="melt:${r}" ${ok && L.length > 2 ? '' : 'disabled'}>Melt</button></div>`; }).join('') + '</div>';
  }
  function melt(h, r) {
    const b = W.buildings[h.b], L = ofRar(r); if (!b.alive || !inside(b, me().pos) || !(r >= 0 && r < MELT[h.up.fo]) || L.length < 3) return; for (const s of L.slice(0, 3)) It.removeSlot(me(), s);
    const B = It.x.BYR[r + 1], id = B[Math.floor(Math.random() * B.length)]; me().sel = receive([id, 1e9]); feed('Your forge made ' + It.ITEMS[id].name); G.sfx('metal', null, 0.8); G.fx.fire(me().pts[1], 6, 0.5); G.fx.sparkle(me().pts[1], 1, It.ITEMS[id].col.getHex(), 30);
  }
  function bringCar(h) {
    const p = me(), b = W.buildings[h.b], P = G.phys; if (carT > G.time || !b.alive || b.fall || p.car) return; let s = null;
    const ok = q => !W.sphereCollide(_o.copy(q).setY(1.5), 1.25, null) && ![-1.4, 1.4].some(k => W.sphereCollide(_o.set(q.x + Math.sin(yaw) * k, 1.5, q.z + Math.cos(yaw) * k), 1.1, null)) && !P.bodies.some(o => !o.dead && Math.hypot(o.pos.x - q.x, o.pos.z - q.z) < 4) && !C.list.some(c => !c.removed && Math.hypot(c.pos.x - q.x, c.pos.z - q.z) < 2);
    const home = inside(b, p.pos, 10), yaw = home ? yawOut(b) + Math.PI / 2 : p.yaw; if (home) s = [0, 5, -5, 9, -9].map(u => at(b, u, half(b)[1] + 6, 0.9)).find(ok);
    for (const r of [3.5, 5, 7]) for (let i = 0; i < 8 && !s; i++) { const q = new V(p.pos.x + Math.sin(i * 0.785) * r, 0.9, p.pos.z + Math.cos(i * 0.785) * r); if (p.pos.y < 2 && !W.buildingAt(q) && ok(q)) s = q; }
    if (!s) return feed('No space for a car here. Try it on the street'); carT = G.time + CARS[h.up.ca];
    const o = P.addCar(s, yaw, h.c); P.pid--; o.pid = 1e6 + Math.floor(Math.random() * 1e9); o.sleep = 0; N().send({ f: p.id, t: 'cx', p: [s.x, s.y, s.z], y: yaw, c: h.c, ty: o.ty, lv: 0, hp: o.hp, bu: 0, pid: o.pid }); G.fx.sparkle(s, 2, h.c, 30); G.sfx('horn', s, 0.8); E.close(); feed('Your car is here');
  }
  function beam(h) {
    const p = me(), b = W.buildings[h.b]; if (!h.up.tp || !b.alive || b.fall || beamT > G.time) return; if (p.rag || p.heldBy) return feed('You have to stand up first'); if (G.time - (p.hurtT || -99) < 4) return feed('Not while you are being hurt. Try again in a few seconds');
    beamT = G.time + BEAM[h.up.tp]; G.tp.jump(p, at(b, 0, 0, 0.08), yawOut(b)); E.close(); feed('You are home');
  }
  function act(a) {
    const [k, x, id] = a.split(':'), p = me(), v = E.view; if (!v || !p || p.dead) return; const slot = p.inv[x], right = slot && slot.id === +id;
    const sell = s => { const c = pays(s.id, s.ammo); It.removeSlot(p, s); return c; }, h = mine();
    if (k === 'tab') { v.a = x === 'house' ? null : x; $('peco').scrollTop = 0; }
    else if (k === 'buy') { const i = stock.L[x]; if (p.inv.length >= It.SLOTS) feed('Your bag is full'); else if (!stock.sold.has(+x) && pay(price(i))) { stock.sold.add(+x); p.sel = receive([i, 1e9]); if (stock.show[x] && +x < 3) stock.show[x].act = false; feed('Bought ' + It.ITEMS[i].name); G.fx.sparkle(p.pts[1], 1, It.ITEMS[i].col.getHex(), 30); } }
    else if (k === 'sell' && right) { E.earn(sell(slot)); G.sfx('pick', null, 0.8, 1.3); }
    else if (k === 'junk') { let c = 0; for (const s of p.inv.slice()) if (It.ITEMS[s.id].rar < 3) c += sell(s); if (c) { E.earn(c, 'for your items'); G.sfx('pick', null, 0.8, 1.3); } }
    else if (k === 'take') { if (p.inv.length < It.SLOTS) ask({ op: 'take', b: v.b, c: v.a, i: +x, id: +id }); }
    else if (k === 'put' && right) { It.removeSlot(p, slot); ask({ op: 'put', b: v.b, c: v.a, it: [slot.id, Math.max(0, slot.ammo | 0)] }); }
    else if (k === 'up' && h) { const c = UP[x].cost[h.up[x]]; if (c && pay(c)) ask({ op: 'up', b: h.b, k: x, $: c }); }
    else if (k === 'fix' && h) { const c = fixCost(W.buildings[h.b], h); if (pay(c)) ask({ op: 'fix', b: h.b, $: c }); }
    else if (k === 'part') part = G.clamp(x | 0, 0, PART.length - 1);
    else if (k === 'beam' && h) return beam(h);
    else if (k === 'car' && h) return bringCar(h);
    else if (k === 'melt' && h) melt(h, x | 0);
    else if (k === 'leave' && h) { if (!sure) sure = 1; else { sure = 0; ask({ op: 'leave', b: h.b }); } }
    G.save.touch(); paint();
  }
  addEventListener('load', () => $('peco').addEventListener('click', e => { const b = e.target.closest('[data-a]'); if (b && !b.disabled) act(b.dataset.a); }));

  // ---------- the map ----------
  E.mini = function (g, p, R) {
    const mark = (b, t, col) => { let x = b.x - p.pos.x, z = b.z - p.pos.z; const d = Math.hypot(x, z), k = d > R - 7 ? (R - 7) / d : 1; g.save(); g.translate(p.pos.x + x * k, p.pos.z + z * k); g.rotate(-(G.game.camYaw + Math.PI)); g.fillStyle = 'rgba(10,8,8,.85)'; g.beginPath(); g.arc(0, 0, 5.6, 0, 6.283); g.fill(); g.lineWidth = 1; g.strokeStyle = col; g.stroke(); g.fillStyle = col; if (t) { g.font = '700 9px Arial'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(t, 0, 0.5); } else { g.beginPath(); g.moveTo(0, -3.8); g.lineTo(3.8, -0.2); g.lineTo(2.5, -0.2); g.lineTo(2.5, 3); g.lineTo(-2.5, 3); g.lineTo(-2.5, -0.2); g.lineTo(-3.8, -0.2); g.fill(); } g.restore(); };
    const h = mine(); if (E.shop) mark(E.shop, '$', '#ffd166'); if (h) mark(W.buildings[h.b], '', '#7be495');
    const r = RADAR[perk('ra')]; if (r) { // the radar: whoever is near my house, at the edge of the map when it is far away
      const b = W.buildings[h.b]; let n = 0; g.strokeStyle = '#ff3b30'; g.lineWidth = 1.2;
      for (const c of C.list) { if (c === p || c.removed || c.dead || c.team === 'ally' || friend(h, c) || (c.team !== 'enemy' && c.team !== 'player') || (c.st.invis > 0 && h.up.ra < 2) || Math.hypot(c.pos.x - b.x, c.pos.z - b.z) > r || ++n > 40) continue; const x = c.pos.x - p.pos.x, z = c.pos.z - p.pos.z, d = Math.hypot(x, z), k = d > R - 4 ? (R - 4) / d : 1; g.beginPath(); g.arc(p.pos.x + x * k, p.pos.z + z * k, 3.6, 0, 6.283); g.stroke(); }
    }
    g.fillStyle = '#7be495'; for (const q of E.piles) if (Math.abs(q.p.x - p.pos.x) < R && Math.abs(q.p.z - p.pos.z) < R) g.fillRect(q.p.x - 1, q.p.z - 1, 2, 2);
  };

  // ---------- every frame ----------
  let slow = 0, sec = 0, gun = 0, uiT = 0, lastCash = -1;
  function guards() { // turrets: every computer hurts only the characters it is in charge of
    for (const h of E.homes.values()) {
      const b = W.buildings[h.b]; if (!h.up.t || !b.alive || b.fall) continue; const v = half(b)[1], o = C.byId.get(h.o) || (me().id === h.o ? me() : null);
      const fire = (from, ok) => { let best = null, bd = h.up.t > 3 ? 32 : 18; for (const c of C.list) { if (c.removed || c.dead || c.T.ghost || friend(h, c) || !ok(c)) continue; const d = c.pts[1].distanceTo(from); if (d < bd) { bd = d; best = c; } } if (!best) return; _v.subVectors(best.pts[1], from); const l = _v.length(); if (W.raycast(from, _v.divideScalar(l), l - 0.4, _rc)) return; G.fx.tracer(from, best.pts[1], 0xff6040, 0.08); G.sfx('shot', from, 0.4, 1.4); if (best.kind !== 'remote') C.damage(best, h.up.t > 2 ? 14 : 7, o); };
      const foe = c => c.team === 'enemy' || (c === me() && h.wantedT > G.time) || (c.bot && c.bot.foe && c.bot.foe === o);
      fire(at(b, 0, v + 1.5, 5.6), foe); if (h.up.t > 1) fire(at(b, 0, -v + 2.3, 3.6), c => inside(b, c.pos) && (c.team === 'player' || c.team === 'enemy'));
    }
  }
  // coil, spikes and freeze trap. Everybody sees them work, and again every computer hurts only its own characters.
  const person = c => !c.removed && !c.dead && !c.T.ghost && (c.team === 'player' || c.team === 'enemy');
  function traps() {
    for (const h of E.homes.values()) {
      const b = W.buildings[h.b], up = h.up; if (!(up.z || up.f || up.i) || !b.alive || b.fall) continue; const [hu, hv] = half(b), n = OUT[b.side], o = lord(h);
      if (up.z && !(h.coilT > G.time)) {
        const from = at(b, 0.6 - hu, hv + 0.5, 5.6), L = []; for (const c of C.list) if (person(c) && !friend(h, c) && (c.team === 'enemy' || inside(b, c.pos) || (c === me() && h.wantedT > G.time) || (c.bot && c.bot.foe && c.bot.foe === o))) { const d = Math.hypot(Math.max(0, Math.abs(c.pos.x - b.x) - b.w / 2), Math.max(0, Math.abs(c.pos.z - b.z) - b.d / 2)); if (d < COIL[up.z] && c.pos.y < 20) L.push([d, c]); }
        if (L.length) { h.coilT = G.time + 2.2; L.sort((x, y) => x[0] - y[0]); for (const [, c] of L.slice(0, up.z)) { G.fx.bolt(from, c.pts[1], 0x9fe8ff, 2); if (c.kind !== 'remote') { c.st.stun = Math.max(c.st.stun || 0, 0.35); C.damage(c, 22, o); } } G.sfx('zap', from, 0.9); }
      }
      if (up.f) for (const c of C.list) { if (!person(c) || c.kind === 'remote' || c.pos.y > 0.7 || friend(h, c)) continue; const x = c.pos.x - b.x, z = c.pos.z - b.z, v = x * n[0] + z * n[1] - hv, u = x * Math.abs(n[1]) + z * Math.abs(n[0]); if (Math.abs(u) > 1.4 || v < 0.3 || v > 2) continue; c.st.glue = Math.max(c.st.glue || 0, 0.5); C.damage(c, SPIKE[up.f] * 0.3, o); G.fx.spark(_o.copy(c.pos).setY(0.25), 3, 0xd8dde2, 3); }
      if (up.i && !(h.iceT > G.time)) {
        const L = C.list.filter(c => person(c) && !friend(h, c) && inside(b, c.pos, -0.3)); if (!L.length) continue; h.iceT = G.time + ICE[up.i];
        for (const c of L) { G.fx.puff(c.pts[1], 0xdff6ff, 10); if (c.kind !== 'remote') { c.st.frozen = Math.max(c.st.frozen || 0, 2); if (c === me()) feed('You walked into a freeze trap'); } } G.sfx('zap', L[0].pos, 0.8, 2);
      }
    }
  }
  // rocket launcher, boxing glove and gas. The same rule: every computer hurts only its own characters.
  const rockets = [];
  function heavy() {
    for (const h of E.homes.values()) {
      const b = W.buildings[h.b], up = h.up; if (!(up.ro || up.pu || up.ga) || !b.alive || b.fall) continue; const [, hv] = half(b), o = lord(h);
      if (up.ro && !(h.rockT > G.time)) {
        const from = at(b, 2.6, hv + 1.6, 5.3), L = []; for (const c of C.list) if (person(c) && !friend(h, c) && (c.team === 'enemy' || (c === me() && h.wantedT > G.time) || (c.bot && c.bot.foe && c.bot.foe === o))) { const d = c.pts[1].distanceTo(from); if (d < 45 && d > 4) L.push([d, c]); }
        L.sort((x, y) => x[0] - y[0]); for (const [d, c] of L.slice(0, 4)) { _v.subVectors(c.pts[1], from).divideScalar(d); if (W.raycast(from, _v, d - 0.4, _rc)) continue; h.rockT = G.time + ROCKET[up.ro]; rockets.push({ p: from, c, h, t: 0 }); G.sfx('whoosh', from, 0.9, 0.7); G.fx.smoke(from, 5, 0.5); break; }
      }
      if (up.pu && !(h.punT > G.time)) {
        const p = doorway(b), n = OUT[b.side]; let hit = false;
        for (const c of C.list) { if (!person(c) || friend(h, c) || c.pos.y > 2) continue; const x = c.pos.x - p.x, z = c.pos.z - p.z, v = x * n[0] + z * n[1], u = x * Math.abs(n[1]) + z * Math.abs(n[0]); if (v < 0.2 || v > 2.8 || Math.abs(u) > 2.2) continue; hit = true; if (c.kind === 'remote') continue; const f = up.pu > 1 ? 15 : 9; C.damage(c, 12 * up.pu, o); C.push(c, _o.set(n[0] * f, 5 + up.pu, n[1] * f), true, 1.2); }
        if (hit) { h.punT = G.time + PUNCH[up.pu]; h.gx = 1; G.sfx('punch', p, 1, 0.7); G.fx.ring(p, 1.4, 0xffe9a0, 0.25); }
      }
      if (up.ga) { let n = 0; for (const c of C.list) { if (!person(c) || friend(h, c) || !inside(b, c.pos, -0.3)) continue; if (n++ < 3) G.fx.puff(_o.copy(c.pos).setY(c.pos.y + 0.6), 0x8fd84a, 2); if (c.kind === 'remote') continue; c.lastSrc = o || c.lastSrc; c.st.poison = Math.max(c.st.poison || 0, 1); if (up.ga > 1) { c.st.glue = Math.max(c.st.glue || 0, 0.5); C.damage(c, 1.5, o); } if (c === me() && !(h.gasT > G.time)) { h.gasT = G.time + 15; feed('This house is full of gas. Get out!'); } } }
    }
  }
  // who the defences outside go for: monsters, and people who attacked this house or its owner
  const foe = (h, c, o) => person(c) && !friend(h, c) && (c.team === 'enemy' || (c === me() && h.wantedT > G.time) || !!(c.bot && c.bot.foe && c.bot.foe === o));
  function garden() {
    for (const h of E.homes.values()) {
      const b = W.buildings[h.b], up = h.up; if (!(up.fl || up.fe || up.mi || up.so) || !b.alive || b.fall) continue; const [hu, hv] = half(b), o = lord(h), n = OUT[b.side];
      const near = C.list.filter(c => person(c) && !friend(h, c) && c.pos.y < 3 && inside(b, c.pos, 9)), bad = near.filter(c => foe(h, c, o)); if (!near.length) continue;
      if (up.fl && !(h.flT > G.time)) {
        const p = doorway(b), r = up.fl > 2 ? 8 : 5, L = bad.filter(c => c.pos.distanceTo(p) < r && (c.pos.x - p.x) * n[0] + (c.pos.z - p.z) * n[1] > 0.1);
        if (L.length) { h.flT = G.time + FLAME[up.fl]; for (const q of [-1, 1]) for (let i = 1; i < 5; i++) G.fx.fire(at(b, q * (1.42 + i * 0.2), hv + 0.4 + i * r / 6, 0.8), 2, 0.4 + i * 0.12); G.sfx('flame', p, 1); for (const c of L) if (c.kind !== 'remote') { c.lastSrc = o || c.lastSrc; c.st.burn = Math.max(c.st.burn || 0, 2.5); C.damage(c, 10, o); } }
      }
      if (up.fe) for (const c of bad) {
        const x = c.pos.x - b.x, z = c.pos.z - b.z, v = x * n[0] + z * n[1], u = x * Math.abs(n[1]) + z * Math.abs(n[0]); if (c.fenT > G.time || inside(b, c.pos) || !inside(b, c.pos, 1.3) || v > hv) continue; c.fenT = G.time + 1;
        G.fx.bolt(_o.set(c.pos.x, 1.75, c.pos.z), c.pts[1], 0xffe14a, 1); G.sfx('zap', c.pos, 0.6, 1.3); if (c.kind === 'remote') continue; C.damage(c, up.fe > 1 ? 30 : 10, o);
        if (up.fe > 1) { const s = Math.abs(u) > hu ? [Math.abs(n[1]) * Math.sign(u), Math.abs(n[0]) * Math.sign(u)] : [-n[0], -n[1]]; C.push(c, _o.set(s[0] * 8, 4, s[1] * 8), true, 1); }
      }
      if (up.mi) { const T = h.mineT || (h.mineT = [0, 0, 0, 0]); minesAt(b).slice(0, up.mi * 2).forEach((p, i) => {
        if (T[i] > G.time || !bad.some(c => Math.hypot(c.pos.x - p.x, c.pos.z - p.z) < 1.3 && c.pos.y < 1)) return; T[i] = G.time + (up.mi > 1 ? 10 : 20); p.y = 0.4;
        G.sfx('boom', p, 0.9); G.fx.flash(p, 0xffa050, 3, 12, 0.2); G.fx.ring(p, 3, 0xffb060, 0.3); G.fx.fire(p, 10, 1); G.fx.dust(p, 6, 1);
        for (const c of bad) { const d = c.pos.distanceTo(p); if (c.kind === 'remote' || d > 3.2) continue; C.damage(c, 70 * (1 - d / 7), o); C.push(c, _o.subVectors(c.pos, p).setY(0).normalize().multiplyScalar(4).setY(8), true, 1.2); }
      }); }
      if (up.so && !(h.soT > G.time)) { const L = near.filter(c => inside(b, c.pos, -0.3) && !c.rag); if (L.length) { h.soT = G.time + (up.so > 1 ? 4 : 8); for (const c of L) { G.fx.puff(_o.copy(c.pos).setY(0.2), 0xe6f6fb, 6); if (c.kind === 'remote') continue; C.push(c, _o.set(Math.sin(c.yaw) * 4, 2, Math.cos(c.yaw) * 4), true, up.so > 1 ? 2.4 : 1.4); if (c === me()) feed('You slipped on the soap'); } G.sfx('slap', L[0].pos, 0.8, 0.7); } }
    }
  }
  // drone and dog. They belong to a house and stay with its owner; every computer moves its own picture of them.
  const pals = new Map();
  function helpers(dt) {
    for (const [h, q] of pals) if (E.homes.get(h.b) !== h) { drop3d(q.dr); drop3d(q.pe); pals.delete(h); }
    for (const h of E.homes.values()) {
      const b = W.buildings[h.b], o = lord(h), on = !!o && !o.removed && !o.dead && b.alive && !b.fall; let q = pals.get(h); if (!q) { if (!on || !(h.up.dr || h.up.pe)) continue; pals.set(h, q = { dr: null, pe: null, shot: 0, look: 0, bite: 0, goal: null, pile: null, y: 0, run: 0 }); }
      q.look -= dt; const scan = q.look <= 0; if (scan) q.look = 0.25;
      if (h.up.dr && !q.dr && on) { q.dr = bake(droneParts); q.dr.scale.setScalar(0.75); q.dr.position.copy(o.pts[0]); G.scene.add(q.dr); } if (h.up.pe && !q.pe && on) { q.pe = bake(dogParts); q.pe.position.copy(o.pos); q.y = o.pos.y; G.scene.add(q.pe); }
      if (q.dr) {
        const d = q.dr; d.visible = on; if (on) {
          _v.set(o.pos.x + Math.cos(o.yaw) * -0.95, o.pos.y + 2.35 + Math.sin(G.time * 2.4) * 0.08, o.pos.z + Math.sin(o.yaw) * 0.95); if (d.position.distanceToSquared(_v) > 900) d.position.copy(_v); d.position.lerp(_v, 1 - Math.exp(-7 * dt)); q.shot -= dt; let t = q.aim;
          if (scan) { t = null; let bd = DRONE[h.up.dr]; for (const c of C.list) if (foe(h, c, o)) { const l = c.pts[1].distanceTo(d.position); if (l < bd && !W.raycast(d.position, _o.subVectors(c.pts[1], d.position).divideScalar(l), l - 0.4, _rc)) { bd = l; t = c; } } q.aim = t; }
          if (t && (t.dead || t.removed)) t = q.aim = null; let w = o.yaw; if (t) { w = Math.atan2(t.pts[1].x - d.position.x, t.pts[1].z - d.position.z); if (q.shot <= 0) { q.shot = 0.6; G.fx.tracer(d.position, t.pts[1], 0x35e0ff, 0.08); G.sfx('laser', d.position, 0.3, 1.5); if (t.kind !== 'remote') C.damage(t, 6 * h.up.dr, o); } }
          d.rotation.y += Math.atan2(Math.sin(w - d.rotation.y), Math.cos(w - d.rotation.y)) * Math.min(1, dt * 10);
        }
      }
      if (q.pe) {
        const d = q.pe, P = d.position; d.visible = on && !o.car && !o.carNet; if (!on) { q.goal = q.pile = null; continue; }
        if (scan) { // what is worth running to: money for me, then something to bite
          q.goal = q.pile = null; const r = FETCH[h.up.pe]; let bd = r;
          if (o === me() && !o.car) for (const m of E.piles) { const l = Math.hypot(m.p.x - o.pos.x, m.p.z - o.pos.z); if (l < bd && Math.abs(m.p.y - o.pos.y) < 2 && m.t < 238.8) { bd = l; q.pile = m; } }
          if (!q.pile && h.up.pe > 1) { bd = 11; for (const c of C.list) if (foe(h, c, o)) { const l = c.pos.distanceTo(o.pos); if (l < bd && Math.abs(c.pos.y - o.pos.y) < 1.5) { bd = l; q.goal = c; } } }
        }
        const g = q.pile ? q.pile.p : q.goal && !q.goal.dead ? q.goal.pos : null; if (g) _v.copy(g); else _v.set(o.pos.x + Math.cos(o.yaw) * 1.3 - Math.sin(o.yaw) * 0.6, 0, o.pos.z - Math.sin(o.yaw) * 1.3 - Math.cos(o.yaw) * 0.6);
        if (Math.hypot(o.pos.x - P.x, o.pos.z - P.z) > 32) { P.copy(o.pos); q.y = o.pos.y; } const x = _v.x - P.x, z = _v.z - P.z, l = Math.hypot(x, z), stop = g ? 0.5 : 0.25; let s = 0;
        if (l > stop) { s = Math.min(g ? 15 : Math.min(18, l * 4), (l - stop) / dt); P.x += x / l * s * dt; P.z += z / l * s * dt; } const w = s > 0.6 ? Math.atan2(x, z) : o.yaw; d.rotation.y += Math.atan2(Math.sin(w - d.rotation.y), Math.cos(w - d.rotation.y)) * Math.min(1, dt * 10);
        q.y = G.damp(q.y, o.onGround === false && o.pos.y > q.y ? q.y : o.pos.y, 9, dt); q.run += dt * Math.min(14, s * 2.5); P.y = q.y + (s > 0.6 ? Math.abs(Math.sin(q.run)) * 0.14 : 0); d.rotation.x = s > 0.6 ? Math.sin(q.run * 2) * 0.1 : 0;
        if (q.pile && l < 0.9) { const i = E.piles.indexOf(q.pile); if (i >= 0) { E.piles.splice(i, 1); cashTaken(q.pile); E.earn(q.pile.c, 'from your dog'); G.sfx('pick', null, 0.9, 1.4); } q.pile = null; }
        else if (q.goal && l < 1.1 && !(q.bite > G.time)) { q.bite = G.time + 0.8; G.sfx('growl', P, 0.5, 1.8); G.fx.spark(q.goal.pts[1], 4, 0xffffff, 3); if (q.goal.kind !== 'remote') C.damage(q.goal, h.up.pe > 2 ? 30 : 15, o); }
      }
    }
  }
  function bounce() { // the trampolines
    for (const h of E.homes.values()) { const b = W.buildings[h.b]; if (!h.up.tr || !b.alive || b.fall) continue; const p = trampAt(b); for (const c of C.list) { if (c.kind === 'remote' || c.team !== 'player' || c.removed || c.dead || c.rag || c.car || !friend(h, c) || c.pos.y > 0.6 || c.vel.y > 1 || Math.abs(c.pos.x - p.x) > 0.95 || Math.abs(c.pos.z - p.z) > 0.95) continue; c.pos.y += 0.1; c.vel.y = h.up.tr > 1 ? 30 : 19; c.onGround = false; G.sfx('jump', p, 1, 0.6); G.fx.ring(_o.copy(p).setY(0.4), 1.6, 0xffd166, 0.3); } }
  }
  function fly(dt) {
    for (const h of E.homes.values()) if (h.glove && h.gx > 0) { h.gx = Math.max(0, h.gx - dt * 1.6); const b = W.buildings[h.b], k = Math.sin(Math.min(1, (1 - h.gx) * 3) * Math.PI / 2) * Math.min(1, h.gx * 2); h.glove.position.copy(at(b, -1.75, half(b)[1] + 0.45 + k * 1.3, 1.5)); }
    for (let i = rockets.length - 1; i >= 0; i--) {
      const r = rockets[i], q = r.c.pts[1]; r.t += dt; _v.subVectors(q, r.p); const d = _v.length(), s = (16 + r.t * 22) * dt; G.fx.trail(r.p, 0xff9a40, 0.5, 0.3); if (G.quality > 0 || Math.random() < 0.5) G.fx.smoke(r.p, 1, 0.3);
      if (!r.c.removed && d > s + 0.5 && r.t < 4) { r.p.addScaledVector(_v, s / d); continue; } rockets.splice(i, 1); if (r.c.removed || r.t >= 4) continue;
      G.sfx('boom', r.p, 0.8); G.fx.flash(r.p, 0xffa050, 3, 12, 0.2); G.fx.ring(r.p, 3.5, 0xffb060, 0.3); G.fx.fire(r.p, 10, 1); G.fx.smoke(r.p, 6, 0.9);
      for (const c of C.list) { if (!person(c) || c.kind === 'remote' || friend(r.h, c)) continue; const e = c.pts[1].distanceTo(r.p); if (e > 3.5 || (c.team !== 'enemy' && c !== r.c)) continue; _o.subVectors(c.pts[1], r.p).setY(0).normalize().multiplyScalar(5).setY(6); C.damage(c, 45 * (1 - e / 7), lord(r.h)); C.push(c, _o, true, 1); }
    }
  }
  // once a second: healing for everybody this computer is in charge of, and in my own house the workbench and the alarm
  let benchT = 0, robotT = 0, supT = 0, bankT = 0, tree = 0; const seen = new Map();
  function living() {
    for (const h of E.homes.values()) { const b = W.buildings[h.b]; if (!h.up.m || !b.alive || b.fall) continue; for (const c of C.list) if (c.kind !== 'remote' && c.team === 'player' && !c.removed && !c.dead && c.hp < c.maxHp && G.time - (c.hurtT || 0) > 2 && friend(h, c) && inside(b, c.pos)) C.heal(c, HEAL[h.up.m]); }
    const p = me(), h = mine(), b = h && W.buildings[h.b], max = C.HP + GYM[perk('gy')]; p.speed = 12 * RUN[perk('tm')]; if (p.maxHp !== max) { const up = max - p.maxHp; p.maxHp = max; if (!p.dead) p.hp = Math.min(max, p.hp + Math.max(0, up)); }
    const food = perk('ki'); if (food && !p.dead && inside(b, p.pos)) { if (fedT < G.time + 60) { feed('You ate something good. You heal ' + FOOD[food] + ' health every second for 2 minutes'); G.sfx('heal', null, 0.5); } fedT = G.time + 120; }
    if (food && fedT > G.time && !p.dead && p.hp < p.maxHp) p.hp = Math.min(p.maxHp, p.hp + FOOD[food]);
    if (!h || !b.alive || b.fall) { benchT = 0; return; }
    if (h.up.mt) tree = Math.min(TREEMAX[h.up.mt], tree + TREE[h.up.mt] / 60);
    if (h.up.bk && ++bankT >= 60) { bankT = 0; const n = Math.floor(Math.min(BANK[h.up.bk], E.cash * 0.01 * h.up.bk)); if (n > 0) E.earn(n, 'from your piggy bank'); }
    if (h.up.su && ++supT >= SUPPLY[h.up.su]) { const i = h.box.findIndex((x, i) => i < h.up.c && x.length < cap(h.up)); if (i >= 0) { supT = 0; const B = It.x.BYR[h.up.su - 1 + Math.floor(Math.random() * Math.random() * 3)], id = B[Math.floor(Math.random() * B.length)]; ask({ op: 'put', b: h.b, c: i, it: [id, It.ITEMS[id].ammo || 0] }); feed('Your supply box put ' + It.ITEMS[id].name + ' into your chest'); } }
    if (h.up.k && !p.dead && inside(b, p.pos)) {
      const L = p.inv.filter(s => uses(It.ITEMS[s.id]) && s.ammo < It.ITEMS[s.id].ammo); if (!L.length) benchT = 0;
      else if (++benchT >= BENCH[h.up.k]) { benchT = 0; for (const s of L) s.ammo++; G.sfx('reload', null, 0.5); G.fx.sparkle(p.pts[1], 0.6, 0xffd166, 8); feed('Your workbench refilled ' + (L.length === 1 ? It.ITEMS[L[0].id].name : L.length + ' items')); }
    } else benchT = 0;
    if (h.up.a) for (const c of C.list) {
      if (c.team !== 'player' || c.removed || c.dead || friend(h, c) || !inside(b, c.pos)) continue; const q = seen.get(c.id) || -1e9; seen.set(c.id, G.time);
      if (G.time - q > 20) { feed(c.name + ' is in your house!'); G.sfx('alarm', null, 0.7); }
    }
  }
  E.update = function (dt) {
    const p = me(); if (!p || !glow) return; spotT -= dt; if (spotT <= 0) { spotT = 0.1; look(); }
    doors(dt); drops(dt);
    if (pickT) { // lock picking: it only goes on while you stand there
      if (!spot || spot.k !== 'chest' || spot.h.b !== pickT.b || spot.i !== pickT.i || p.hp < pickT.hp - 25) pickT = null; else { pickT.hp = Math.max(pickT.hp || 0, p.hp); pickT.t += dt; if (Math.random() < dt * 5) G.sfx('click', p.pos, 0.6, 0.8 + Math.random()); if (pickT.t >= pickT.T) { opened.set(pickT.b + ':' + pickT.i, G.time + 60); const q = pickT; pickT = null; open('chest', q.i, q.b); } }
    }
    gun -= dt; if (gun <= 0) { gun = 0.3; guards(); traps(); heavy(); garden(); } fly(dt); helpers(dt); bounce();
    sec += dt; if (sec >= 1) { sec -= 1; living(); const h = mine(); if (h && h.up.g && W.buildings[h.b].alive) { E.cash += income(h); for (const s of spots(h).g) if (s.p.distanceToSquared(G.camera.position) < 900) G.fx.glint(_o.copy(s.p).setY(1), _c.set(0x6bff8a)); } }
    slow -= dt; if (slow <= 0) {
      slow = 0.25; restock(); for (const h of E.homes.values()) if (sigOf(h) !== h.sig) dress(h);
      const h = mine(); if (h) E.saved = null; if (tree >= 20 && !p.dead && !p.car && perk('mt')) { const q = treeAt(W.buildings[h.b]); if (Math.hypot(q.x - p.pos.x, q.z - p.pos.z) < 1.9 && p.pos.y < 2) { E.earn(Math.floor(tree), 'from your money tree'); tree = 0; G.sfx('pick', null, 0.9, 1.4); G.fx.sparkle(q.setY(1.8), 1, 0x7be495, 24); } }
      if (h && shut(h) && !h.want) { const d = doorway(W.buildings[h.b]); let n = 0; for (const c of C.list) if (c.team === 'enemy' && !c.dead && !c.removed && c.pos.distanceTo(d) < 2.4) { n++; shock(h, c); } if (n) bash(h, n * 4); } // monsters hammer on it
      if (h && h.up.r && W.buildings[h.b].alive && !W.buildings[h.b].fall && fixCost(W.buildings[h.b], h) > 0) { robotT += 0.25; if (robotT >= ROBOT[h.up.r]) { robotT = 0; ask({ op: 'fix', b: h.b }); feed('Your repair robot fixed the house'); } } else robotT = 0;
      for (const [b, d] of hits) ask({ op: 'hit', b, d: Math.round(d * 10) / 10 }); hits.clear();
      if (runs()) for (const h of E.homes.values()) { if (h.o === p.id || N().info.has(h.o)) h.gone = 0; else if ((h.gone += 0.25) > 40) release(h); } // the owner left
      if (E.view && ((E.view.k === 'shop' && !(spot && spot.k === 'shop')) || (E.view.k === 'chest' && !(spot && spot.k === 'chest')) || p.dead)) E.close();
    }
    if (E.view && $('peco').hidden) E.view = null; uiT -= dt; if (E.view && uiT <= 0) { uiT = 0.3; paint(); }
    const c = Math.floor(E.cash); if (c !== lastCash) { lastCash = c; $('cash').textContent = money(c); }
    if (E.keep) { const q = E.keep, d = q.position.distanceTo(p.pos); if (d < 40) { let a = d < 12 ? Math.atan2(p.pos.x - q.position.x, p.pos.z - q.position.z) - q.rotation.y : 0; a = Math.atan2(Math.sin(a), Math.cos(a)); E.head.rotation.y = G.damp(E.head.rotation.y, G.clamp(a, -1, 1), 5, dt); q.scale.y = 1 + Math.sin(G.time * 2) * 0.006; const f = Math.sin(G.time * 31) * Math.sin(G.time * 7.3) > 0.82 ? 0.35 : 1; E.sign.material.color.setScalar(0.75 + 0.25 * f); if (E.bulbI >= 0) { glow.setColorAt(E.bulbI, _c.set(0xffc878).multiplyScalar(f)); glow.instanceColor.needsUpdate = true; } } }
    flush();
  };
})(window.G);
