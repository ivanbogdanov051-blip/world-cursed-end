'use strict';
(function (G) {
  const V = THREE.Vector3;
  const It = G.items = { projs: [], deps: [], timers: [] };
  const RAR = It.RAR = [{ n: 'Common', c: '#c9c9c9' }, { n: 'Uncommon', c: '#5fd16a' }, { n: 'Rare', c: '#4aa3ff' }, { n: 'Epic', c: '#b36bff' }, { n: 'Legendary', c: '#ffb347' }, { n: 'Mythic', c: '#ff4d6d' }, { n: 'Ultra', c: '#35f5ff' }]; // Ultra is never found, only sold (ultra.js, home.js)
  It.SLOTS = 10; // how many items fit in the bag
  const _v = new V(), _v2 = new V(), _v3 = new V(), _rc = {}, _hc = {}, PP = new V(), PD = new V();

  // ---------- shape helpers (model space: +z forward, origin at the grip) ----------
  const box = (sx, sy, sz, x, y, z, c) => ['b', sx, sy, sz, x, y, z, c];
  const cyl = (r, l, x, y, z, c) => ['c', r, r, l, x, y, z, c];
  const cyv = (r, l, x, y, z, c) => ['v', r, l, r, x, y, z, c];
  const sph = (sx, sy, sz, x, y, z, c) => ['s', sx, sy, sz, x, y, z, c];
  const gun = (L, h, br, ex) => [box(0.07, h, L * 0.55, 0, 0.05, L * 0.27, 'k'), cyl(br, L * 0.5, 0, 0.07, L * 0.72, 'm'), box(0.055, 0.15, 0.07, 0, -0.07, 0.02, 'k'), box(0.075, 0.025, L * 0.3, 0, 0.05 + h / 2, L * 0.25, 'a')].concat(ex || []);

  // c: g gun, m melee, t throwable, x gadget
  const B = It.BASES = [
    { n: 'Pistol', c: 'g', d: 'Reliable semi-auto sidearm.', dmg: 20, rate: 4, spr: 0.012, kb: 3, ammo: 14, len: 0.36, sh: gun(0.36, 0.11, 0.02) },
    { n: 'Revolver', c: 'g', d: 'Six heavy rounds that knock people over.', dmg: 48, rate: 1.6, spr: 0.006, kb: 8, ammo: 6, snd: 'heavy', len: 0.42, sh: gun(0.42, 0.12, 0.028, [cyl(0.05, 0.09, 0, 0.05, 0.12, 'm')]) },
    { n: 'SMG', c: 'g', d: 'Sprays fast at close range.', dmg: 11, rate: 12, spr: 0.045, auto: 1, ammo: 35, len: 0.5, sh: gun(0.5, 0.12, 0.022, [box(0.05, 0.18, 0.06, 0, -0.1, 0.2, 'k')]) },
    { n: 'Assault Rifle', c: 'g', d: 'Full-auto all-rounder.', dmg: 16, rate: 9, spr: 0.02, auto: 1, ammo: 30, kb: 2, len: 0.8, sh: gun(0.8, 0.13, 0.022, [box(0.06, 0.12, 0.25, 0, 0.02, -0.15, 'w'), box(0.05, 0.2, 0.07, 0, -0.11, 0.25, 'k')]) },
    { n: 'Shotgun', c: 'g', d: 'Nine pellets of close-range regret.', dmg: 11, rate: 1.3, spr: 0.09, pel: 9, rng: 45, kb: 4, ammo: 8, snd: 'heavy', len: 0.75, sh: gun(0.75, 0.11, 0.035, [box(0.06, 0.11, 0.24, 0, 0.02, -0.14, 'w'), box(0.07, 0.06, 0.25, 0, -0.02, 0.45, 'w')]) },
    { n: 'Sniper Rifle', c: 'g', d: 'One shot, very far, very hard. Right click zooms.', dmg: 150, rate: 0.7, rng: 420, kb: 14, ammo: 5, snd: 'heavy', len: 1.1, zoom: 1, t: 1, sh: gun(1.1, 0.11, 0.02, [cyl(0.035, 0.3, 0, 0.16, 0.25, 'x'), box(0.06, 0.12, 0.3, 0, 0.02, -0.17, 'w')]) },
    { n: 'Minigun', c: 'g', d: 'Twenty-two rounds a second.', dmg: 9, rate: 22, spr: 0.06, auto: 1, ammo: 220, kb: 1.5, len: 0.9, t: 1, sh: [box(0.16, 0.16, 0.3, 0, 0.05, 0.1, 'k'), cyl(0.025, 0.6, 0.04, 0.08, 0.5, 'm'), cyl(0.025, 0.6, -0.04, 0.08, 0.5, 'm'), cyl(0.025, 0.6, 0, 0.0, 0.5, 'm'), cyl(0.05, 0.05, 0, 0.05, 0.78, 'a'), box(0.06, 0.15, 0.07, 0, -0.08, 0, 'k')] },
    { n: 'Rocket Launcher', c: 'g', d: 'Rockets that level buildings.', proj: 'rocket', dmg: 95, rate: 0.8, ps: 45, ammo: 4, r: 4.5, snd: 'whoosh', len: 1.0, t: 1, sh: [cyl(0.09, 1.0, 0, 0.12, 0.25, 'g'), cyl(0.1, 0.08, 0, 0.12, 0.76, 'a'), box(0.05, 0.15, 0.07, 0, -0.02, 0.05, 'k'), box(0.05, 0.12, 0.06, 0, -0.01, 0.3, 'k')] },
    { n: 'Grenade Launcher', c: 'g', d: 'Lobs bouncing grenades.', proj: 'grenade', dmg: 70, rate: 1.4, ps: 24, ammo: 6, r: 4, snd: 'heavy', len: 0.7, sh: gun(0.6, 0.12, 0.06, [cyl(0.09, 0.14, 0, 0.05, 0.18, 'm')]) },
    { n: 'Flamethrower', c: 'g', d: 'A river of fire.', proj: 'flame', dmg: 6, rate: 20, auto: 1, ps: 16, ammo: 160, snd: 'flame', len: 0.8, sh: gun(0.8, 0.1, 0.03, [cyv(0.08, 0.35, 0, -0.18, 0.2, 'r'), cyl(0.05, 0.06, 0, 0.07, 0.97, 'a')]) },
    { n: 'Laser Rifle', c: 'g', d: 'Precise beam, no drop.', dmg: 24, rate: 6, spr: 0.004, auto: 1, beam: 1, ammo: 40, snd: 'laser', len: 0.8, sh: gun(0.8, 0.13, 0.018, [box(0.02, 0.02, 0.5, 0.045, 0.05, 0.35, 'e'), box(0.02, 0.02, 0.5, -0.045, 0.05, 0.35, 'e')]) },
    { n: 'Railgun', c: 'g', d: 'Pierces through everyone in a line.', dmg: 200, rate: 0.45, pierce: 1, rng: 500, kb: 22, ammo: 3, snd: 'laser', beam: 1, len: 1.0, t: 1, sh: [box(0.1, 0.14, 0.9, 0, 0.06, 0.35, 'k'), box(0.03, 0.03, 0.95, 0.06, 0.06, 0.4, 'e'), box(0.03, 0.03, 0.95, -0.06, 0.06, 0.4, 'e'), box(0.055, 0.15, 0.07, 0, -0.08, 0.02, 'k')] },
    { n: 'Crossbow', c: 'g', d: 'Silent bolts that pin targets.', proj: 'bolt', dmg: 75, rate: 1.1, ps: 70, ammo: 8, kb: 6, len: 0.6, snd: 'swing', sh: gun(0.6, 0.08, 0.015, [box(0.65, 0.03, 0.05, 0, 0.08, 0.55, 'w'), box(0.6, 0.005, 0.005, 0, 0.08, 0.45, 'm')]) },
    { n: 'Nail Gun', c: 'g', d: 'Rapid nails, short range.', proj: 'nail', dmg: 13, rate: 8, auto: 1, ps: 80, ammo: 50, len: 0.4, snd: 'click', sh: gun(0.4, 0.16, 0.02, [box(0.04, 0.16, 0.12, 0, -0.04, 0.32, 'y')]) },
    { n: 'Plasma Cannon', c: 'g', d: 'Slow glowing orbs that burst.', proj: 'plasma', dmg: 60, rate: 1.5, ps: 30, ammo: 10, r: 3, snd: 'laser', len: 0.85, t: 1, sh: gun(0.85, 0.15, 0.07, [sph(0.09, 0.09, 0.09, 0, 0.08, 0.95, 'e')]) },
    { n: 'Tesla Gun', c: 'g', d: 'Lightning jumps between targets.', chain: 1, dmg: 20, rate: 5, auto: 1, ammo: 40, rng: 30, snd: 'zap', len: 0.6, sh: gun(0.6, 0.13, 0.02, [cyv(0.06, 0.12, 0, 0.18, 0.35, 'm'), sph(0.07, 0.07, 0.07, 0, 0.28, 0.35, 'e'), cyl(0.04, 0.08, 0, 0.07, 0.78, 'e')]) },
    { n: 'Leaf Blower', c: 'g', d: 'Blows people, cars and debris away.', cone: 1, dmg: 1, rate: 10, auto: 1, kb: 9, ammo: 0, rng: 14, snd: 'wind', len: 0.8, sh: [cyl(0.12, 0.25, 0, 0.05, 0.12, 'o'), cyl(0.05, 0.75, 0, 0.0, 0.55, 'k'), box(0.05, 0.15, 0.07, 0, -0.08, 0, 'k')] },
    { n: 'Harpoon Gun', c: 'g', d: 'Spears a target and reels it in.', proj: 'harpoon', dmg: 35, rate: 0.9, ps: 60, ammo: 5, len: 0.9, snd: 'heavy', sh: gun(0.85, 0.11, 0.03, [sph(0.04, 0.04, 0.12, 0, 0.07, 1.02, 'm')]) },
    { n: 'Baseball Bat', c: 'm', d: 'Home run swings.', dmg: 28, rate: 1.8, rng: 2.3, kb: 11, sh: [cyl(0.028, 0.35, 0, 0, 0.1, 'x'), cyl(0.05, 0.55, 0, 0, 0.55, 'w')] },
    { n: 'Katana', c: 'm', d: 'Fast, sharp, stylish.', dmg: 45, rate: 2.4, rng: 2.6, kb: 4, sh: [cyl(0.022, 0.22, 0, 0, 0.05, 'x'), box(0.12, 0.025, 0.04, 0, 0, 0.18, 'a'), box(0.012, 0.05, 0.8, 0, 0, 0.6, 'm')] },
    { n: 'Sledgehammer', c: 'm', d: 'Huge knockback, cracks walls.', dmg: 70, rate: 0.8, rng: 2.4, kb: 22, bld: 1, sh: [cyl(0.025, 0.85, 0, 0, 0.38, 'w'), box(0.32, 0.15, 0.15, 0, 0, 0.82, 'm')] },
    { n: 'Fire Axe', c: 'm', d: 'Chops people and doors alike.', dmg: 50, rate: 1.3, rng: 2.3, kb: 8, bld: 0.5, sh: [cyl(0.025, 0.75, 0, 0, 0.33, 'w'), box(0.025, 0.25, 0.18, 0, 0.09, 0.68, 'r')] },
    { n: 'Frying Pan', c: 'm', d: 'The sound alone is worth it.', dmg: 22, rate: 2.2, rng: 2.0, kb: 12, snd: 'pan', sh: [cyl(0.02, 0.3, 0, 0, 0.12, 'x'), cyv(0.17, 0.035, 0, 0, 0.45, 'x'), cyv(0.15, 0.01, 0, 0.02, 0.45, 'm')] },
    { n: 'Chainsaw', c: 'm', d: 'Continuous shredding up close.', dmg: 9, rate: 14, auto: 1, rng: 2.1, kb: 1, saw: 1, sh: [box(0.13, 0.17, 0.32, 0, 0.02, 0.12, 'o'), box(0.03, 0.09, 0.6, 0, 0.0, 0.55, 'm'), box(0.04, 0.03, 0.12, 0, 0.12, 0.0, 'x')] },
    { n: 'Boxing Glove', c: 'm', d: 'Low damage, enormous knockback.', dmg: 14, rate: 3, rng: 1.8, kb: 20, sh: [sph(0.12, 0.12, 0.15, 0, 0.02, 0.1, 'r'), cyl(0.07, 0.08, 0, 0, -0.04, 'm')] },
    { n: 'Stop Sign', c: 'm', d: 'Long reach, traffic-grade authority.', dmg: 32, rate: 1.2, rng: 2.9, kb: 14, sh: [cyl(0.02, 1.1, 0, 0, 0.45, 'm'), box(0.03, 0.42, 0.42, 0, 0, 1.05, 'r'), box(0.035, 0.1, 0.3, 0, 0, 1.05, 'wh')] },
    { n: 'Wet Fish', c: 'm', d: 'Every slap ragdolls.', dmg: 6, rate: 3, rng: 1.9, kb: 6, rag: 1, snd: 'slap', sh: [sph(0.07, 0.1, 0.32, 0, 0, 0.3, 'f'), box(0.01, 0.14, 0.1, 0, 0, 0.65, 'f')] },
    { n: 'Frag Grenade', c: 't', d: 'Bounces, then explodes.', proj: 'frag', dmg: 85, ps: 18, ammo: 5, r: 5, sh: [sph(0.07, 0.07, 0.08, 0, 0, 0.05, 'g'), cyl(0.02, 0.04, 0, 0.07, 0.04, 'm')] },
    { n: 'Molotov', c: 't', d: 'Spreads a pool of fire.', proj: 'molotov', dmg: 30, ps: 17, ammo: 4, sh: [cyv(0.05, 0.18, 0, 0, 0.05, 'bt'), cyv(0.022, 0.08, 0, 0.12, 0.05, 'wh'), sph(0.025, 0.03, 0.025, 0, 0.17, 0.05, 'o')] },
    { n: 'Sticky Bomb', c: 't', d: 'Sticks to whatever it touches.', proj: 'sticky', dmg: 90, ps: 18, ammo: 4, r: 4.5, sh: [sph(0.08, 0.08, 0.08, 0, 0, 0.06, 'a'), sph(0.05, 0.05, 0.05, 0, 0.05, 0.09, 'g')] },
    { n: 'Cluster Bomb', c: 't', d: 'Splits into six bomblets.', proj: 'cluster', dmg: 50, ps: 17, ammo: 3, r: 3.5, t: 1, sh: [cyv(0.06, 0.16, 0, 0, 0.05, 'k'), box(0.13, 0.02, 0.03, 0, 0.07, 0.05, 'a')] },
    { n: 'Banana Peel', c: 't', d: 'Leaves a slippery trap.', proj: 'banana', ps: 10, ammo: 6, sh: [sph(0.035, 0.035, 0.14, 0, 0, 0.08, 'y')] },
    { n: 'Flashbang', c: 't', d: 'Blinds and stuns.', proj: 'flash', ps: 18, ammo: 4, sh: [cyv(0.045, 0.14, 0, 0, 0.05, 'm'), box(0.07, 0.02, 0.03, 0, 0.07, 0.05, 'x')] },
    { n: 'Remote C4', c: 't', d: 'Throw, then use again to detonate.', proj: 'c4', dmg: 150, ps: 14, ammo: 3, r: 7, t: 1, sh: [box(0.14, 0.07, 0.2, 0, 0, 0.08, 'bt'), sph(0.02, 0.02, 0.02, 0, 0.05, 0.1, 'e')] },
    { n: 'Jetpack', c: 'x', g: 'jetpack', d: 'Hold to fly. Fuel recharges.', auto: 1, t: 1, sh: [cyv(0.07, 0.35, 0.08, 0, -0.05, 'm'), cyv(0.07, 0.35, -0.08, 0, -0.05, 'm'), box(0.2, 0.2, 0.08, 0, 0.02, 0.02, 'a')] },
    { n: 'Grappling Hook', c: 'x', g: 'grapple', d: 'Zip to walls or yank people.', rate: 1.2, sh: gun(0.5, 0.11, 0.025, [sph(0.05, 0.05, 0.07, 0, 0.07, 0.55, 'm'), box(0.1, 0.015, 0.015, 0, 0.07, 0.58, 'm')]) },
    { n: 'Teleporter', c: 'x', g: 'teleport', d: 'Blink to where you aim.', rate: 0.8, ammo: 8, sh: [box(0.1, 0.14, 0.22, 0, 0.02, 0.1, 'k'), cyl(0.06, 0.02, 0, 0.04, 0.24, 'e'), sph(0.04, 0.04, 0.04, 0, 0.13, 0.1, 'e')] },
    { n: 'Medkit', c: 'x', g: 'medkit', d: 'Heals 50.', rate: 0.7, ammo: 3, sh: [box(0.25, 0.18, 0.12, 0, 0, 0.1, 'wh'), box(0.12, 0.04, 0.005, 0, 0, 0.163, 'r'), box(0.04, 0.12, 0.005, 0, 0, 0.163, 'r')] },
    { n: 'Shield Bubble', c: 'x', g: 'shield', d: 'Eight seconds of immunity.', rate: 0.2, ammo: 2, sh: [cyl(0.04, 0.12, 0, 0, 0.04, 'k'), sph(0.08, 0.08, 0.08, 0, 0.0, 0.15, 'e')] },
    { n: 'Spring Boots', c: 'x', g: 'spring', d: 'Huge leaps; higher jumps for a while.', rate: 1.2, sh: [box(0.12, 0.08, 0.2, 0, 0, 0.1, 'k'), cyv(0.05, 0.12, 0, -0.08, 0.1, 'm')] },
    { n: 'Cloak', c: 'x', g: 'cloak', d: 'Ten seconds of invisibility.', rate: 0.2, ammo: 2, sh: [box(0.2, 0.25, 0.04, 0, -0.05, 0.1, 'pu')] },
    { n: 'Magnet', c: 'x', g: 'magnet', d: 'Hold to pull loot and debris.', auto: 1, sh: [box(0.05, 0.05, 0.25, 0.09, 0, 0.15, 'r'), box(0.05, 0.05, 0.25, -0.09, 0, 0.15, 'r'), box(0.23, 0.05, 0.05, 0, 0, 0.03, 'r'), box(0.05, 0.05, 0.04, 0.09, 0, 0.29, 'm'), box(0.05, 0.05, 0.04, -0.09, 0, 0.29, 'm')] },
    { n: 'Drone Strike Remote', c: 'x', g: 'drone', d: 'Calls six bombs on the spot you aim at.', rate: 0.15, ammo: 2, t: 1, sh: [box(0.12, 0.05, 0.18, 0, 0, 0.08, 'k'), cyv(0.006, 0.18, 0.04, 0.1, 0.12, 'm'), sph(0.015, 0.015, 0.015, 0, 0.03, 0.05, 'e')] },
    { n: 'Decoy Dummy', c: 'x', g: 'decoy', d: 'Enemies chase it, then it explodes.', rate: 0.3, ammo: 3, sh: [sph(0.06, 0.06, 0.06, 0, 0.12, 0.08, 'wh'), cyv(0.04, 0.14, 0, 0, 0.08, 'a')] },
    { n: 'Wingsuit', c: 'x', g: 'wingsuit', d: 'Hold in the air to glide.', auto: 1, sh: [box(0.5, 0.02, 0.25, 0, 0, 0, 'a')] },
    { n: 'Ragdoll Tonic', c: 'x', g: 'ragself', d: 'Become a flying noodle on purpose.', rate: 0.6, ammo: 5, sh: [cyv(0.04, 0.14, 0, 0, 0.06, 'p'), cyv(0.02, 0.05, 0, 0.09, 0.06, 'wh')] },
    { n: 'Giant Tonic', c: 'x', g: 'giant', d: 'Grow huge for twelve seconds.', rate: 0.2, ammo: 2, t: 1, sh: [cyv(0.055, 0.18, 0, 0, 0.06, 'y'), cyv(0.025, 0.06, 0, 0.12, 0.06, 'wh')] },
    { n: 'Turret Kit', c: 'x', g: 'turret', d: 'Deploys an auto turret.', rate: 0.25, ammo: 2, sh: [box(0.2, 0.15, 0.2, 0, 0, 0.1, 'k'), cyl(0.025, 0.15, 0, 0.08, 0.25, 'm')] },
    { n: 'Trampoline Kit', c: 'x', g: 'tramp', d: 'Deploys a bouncy pad.', rate: 0.5, ammo: 3, sh: [cyv(0.16, 0.05, 0, 0, 0.1, 'bl'), cyv(0.12, 0.055, 0, 0, 0.1, 'x')] },
    { n: 'Megaphone', c: 'x', g: 'mega', d: 'A shout that blows people over.', rate: 1, sh: [cyl(0.05, 0.12, 0, 0, 0.05, 'wh'), cyl(0.11, 0.15, 0, 0, 0.2, 'r')] }
  ];
  const M = It.MODS = [
    { n: 'Standard', k: 'none', col: '#c8c8c8', t: 0, d: '' },
    { n: 'Incendiary', k: 'fire', col: '#ff6a1f', t: 1, d: 'Sets targets and the ground on fire.' },
    { n: 'Cryo', k: 'ice', col: '#7fd8ff', t: 1, d: 'Freezes targets solid.' },
    { n: 'Voltaic', k: 'shock', col: '#b9a0ff', t: 2, d: 'Lightning arcs to three nearby targets.' },
    { n: 'Toxic', k: 'toxic', col: '#8fe33a', t: 1, d: 'Leaves a poison cloud.' },
    { n: 'Explosive', k: 'boom', col: '#ff3b30', t: 2, d: 'Every hit explodes.' },
    { n: 'Singularity', k: 'grav', col: '#8a4cff', t: 3, d: 'Opens a small black hole that pulls everything in.' },
    { n: 'Repulsor', k: 'repel', col: '#5ce1e6', t: 2, d: 'Blasts everything near the hit away.' },
    { n: 'Bouncy', k: 'bounce', col: '#ff7ad9', t: 1, d: 'Projectiles bounce; targets get bounced up.' },
    { n: 'Splitting', k: 'split', col: '#ffd166', t: 2, d: 'Fires three times as many shots.' },
    { n: 'Seeking', k: 'homing', col: '#4dd4a0', t: 2, d: 'Shots curve toward targets.' },
    { n: 'Vampiric', k: 'vamp', col: '#c0182f', t: 3, d: 'Heals you for a third of the damage.' },
    { n: 'Floppy', k: 'rag', col: '#f4a261', t: 1, d: 'Anyone hit turns into a ragdoll.' },
    { n: 'Launching', k: 'launch', col: '#48cae4', t: 2, d: 'Launches targets into the sky.' },
    { n: 'Rapid', k: 'rapid', col: '#e9ff70', t: 1, d: 'Double fire rate, less damage.' },
    { n: 'Heavy', k: 'heavy', col: '#8d99ae', t: 1, d: 'Double damage and knockback, slower.' },
    { n: 'Shrinking', k: 'tiny', col: '#a8dadc', t: 2, d: 'Shrinks targets to half size.' },
    { n: 'Growth', k: 'grow', col: '#90be6d', t: 2, d: 'Makes targets huge.' },
    { n: 'Swapping', k: 'swap', col: '#c77dff', t: 3, d: 'Swaps your place with whoever you hit.' },
    { n: 'Party', k: 'party', col: '#ff4d9d', t: 1, d: 'Confetti, and targets start dancing.' },
    { n: 'Haunted', k: 'spook', col: '#dfe7ff', t: 2, d: 'Targets run away in fear.' },
    { n: 'Golden', k: 'gold', col: '#ffc300', t: 4, d: 'Kills drop rare loot.' },
    { n: 'Chaotic', k: 'chaos', col: '#e85d75', t: 4, d: 'A random effect on every hit.' },
    { n: 'Gluey', k: 'glue', col: '#d4a373', t: 1, d: 'Targets get stuck and slow.' },
    { n: 'Thunder', k: 'thunder', col: '#fff3b0', t: 3, d: 'Calls lightning down on the hit spot.' },
    { n: 'Mythic', k: 'mythic', col: '#ff4d6d', t: 5, d: 'Huge stats plus two bonus effects.' }
  ];
  const EFX = ['fire', 'ice', 'shock', 'toxic', 'boom', 'grav', 'repel', 'bounce', 'vamp', 'rag', 'launch', 'tiny', 'grow', 'party', 'spook', 'glue', 'thunder'];
  const EN = { ice: 'freeze', shock: 'lightning arcs', toxic: 'poison', boom: 'explosions', grav: 'black hole', repel: 'shockwave', bounce: 'bounce', vamp: 'healing', rag: 'ragdoll', tiny: 'shrink', grow: 'growth', party: 'dancing', spook: 'fear', thunder: 'thunder', gold: 'loot' };
  const ITEMS = It.ITEMS = [];
  const BYR = [[], [], [], [], [], [], []];
  for (let mi = 0; mi < M.length; mi++) for (let bi = 0; bi < B.length; bi++) {
    const id = ITEMS.length, r = G.mulberry(id * 7919 + 13), v = 0.86 + r() * 0.4, b = B[bi], m = M[mi];
    let dmg = (b.dmg || 0) * v, rate = b.rate || 1, kb = b.kb || 0, ammo = b.ammo || 0;
    if (m.k === 'rapid') { rate *= 2; dmg *= 0.65; ammo = Math.ceil(ammo * 1.5); }
    if (m.k === 'heavy') { dmg *= 2; rate *= 0.55; kb *= 2; }
    if (m.k === 'mythic') { dmg *= 1.6; rate *= 1.25; ammo = Math.ceil(ammo * 2); kb *= 1.4; }
    let rar = m.t + (b.t || 0) + (v > 1.16 ? 1 : 0);
    rar = m.k === 'mythic' ? 5 : Math.min(4, rar);
    const extra = m.k === 'mythic' ? [EFX[Math.floor(r() * EFX.length)], EFX[Math.floor(r() * EFX.length)]] : [];
    const name = m.k === 'none' ? b.n : m.n + ' ' + b.n;
    const it = { id, b, m, bi, mi, name, dmg, rate, kb, ammo, rar, v, extra, col: new THREE.Color(m.col) };
    ITEMS.push(it); BYR[rar].push(id);
  }
  It.count = ITEMS.length;
  // a trait works on the shot itself (split, homing, bounce); it comes from the mod or, for arsenal items, from the item
  const has = (it, k) => it.m.k === k || it.trait === k;
  It.byName = (n, mod) => ITEMS.find(i => i.b.n === n && i.m.k === (mod || 'none')).id;
  const W8 = [40, 28, 17, 9, 4.5, 1.5];
  It.randomItem = function (rng, minR) {
    rng = rng || Math.random; minR = minR || 0;
    let tot = 0; for (let i = minR; i < 6; i++) if (BYR[i].length) tot += W8[i];
    let x = rng() * tot, r = minR;
    for (let i = minR; i < 6; i++) { if (!BYR[i].length) continue; x -= W8[i]; if (x <= 0) { r = i; break; } }
    const a = BYR[r]; return a[Math.floor(rng() * a.length)];
  };
  It.describe = function (id) {
    const it = ITEMS[id], b = it.b;
    const st = [];
    if (it.dmg) st.push(Math.round(it.dmg) + (b.pel ? '×' + b.pel * (has(it, 'split') ? 3 : 1) : '') + ' dmg');
    if (b.c !== 't' && b.rate) st.push(it.rate.toFixed(1) + '/s');
    if (it.ammo) st.push(it.ammo + (b.c === 'g' ? ' mag' : ' uses'));
    if (it.extra.length) st.push('+' + it.extra.map(e => EN[e] || e).join(', +'));
    if (it.sp && it.sp.length && It.SP) st.push('Special: ' + it.sp.map((k, i) => It.SP[k].n + (It.spCost(it, i) ? ' (-' + It.spCost(it, i) + ')' : '')).join(', '));
    return { d: (b.d + ' ' + it.m.d).trim(), s: st.join(' · ') };
  };

  // ---------- colours of the models (models.js has the shapes, itemlook.js draws them) ----------
  const COL = { k: 0x2a2d33, m: 0x9aa0a8, w: 0x7a4a2a, x: 0x15151a, r: 0xb3261e, g: 0x4e6b3a, o: 0xd9682b, y: 0xe3c341, wh: 0xe8e6e0, f: 0x6f8f9a, bt: 0x3c6b3a, p: 0xe86aa6, pu: 0x3c1f4f, bl: 0x2e6fb2 };

  // ---------- inventory ----------
  It.slot = id => ({ id, ammo: ITEMS[id].ammo || 0, cd: 0, rl: 0, fuel: 1, modT: 0, c4: [], sp: [0, 0, 0, 0, 0] });
  It.give = function (c, id) {
    if (c.inv.length < It.SLOTS) { c.inv.push(It.slot(id)); return c.inv.length - 1; }
    const old = c.inv[c.sel];
    G.home.toss(c, old, 2.2);
    c.inv[c.sel] = It.slot(id); return c.sel;
  };

  // ---------- mod effects ----------
  It.applyMod = function (k, it, owner, p, t, d, pw) {
    pw = pw || 1;
    if (owner) { owner._modT = owner._modT || {}; const heavy = { boom: 0.15, thunder: 0.25, grav: 0.8, fire: 0.2, toxic: 0.3, repel: 0.15, quake: 0.3, geyser: 0.3, pull: 0.4, echo: 0.1 }[k]; if (heavy) { if (G.time - (owner._modT[k] || -9) < heavy) return; owner._modT[k] = G.time; } }
    const ok = t && t !== owner && !t.removed;
    switch (k) {
      case 'fire': G.fx.zone('fire', _v.set(p.x, Math.max(0, p.y - 0.4), p.z), 1.7, 3.5, 10, owner); if (ok) t.st.burn = 4; break;
      case 'ice': if (ok) t.st.frozen = 2.5; G.fx.spark(p, 12, 0xbfefff, 5); G.fx.puff(p, 0xdff6ff, 6); G.sfx('zap', p, 0.4, 2); break;
      case 'shock': { let from = p.clone(); const hit = new Set([owner, t]); for (let i = 0; i < 3; i++) { const n = G.chars.nearest(from, 9, o => !hit.has(o) && !o.dead && (!owner || G.chars.hostile(owner, o))); if (!n) break; G.fx.bolt(from, n.pts[1], 0xb9a0ff); G.chars.damage(n, it.dmg * 0.4 + 6, owner); n.st.stun = 0.6; hit.add(n); from = n.pts[1].clone(); } G.sfx('zap', p, 0.8); break; }
      case 'toxic': G.fx.zone('poison', p, 2.6, 5, 12, owner); break;
      case 'boom': G.fx.explode(p.clone(), 2.8 * pw, 30 * pw, owner, { color: 0xff5030, safe: it.b.c === 'm' }); break;
      case 'grav': It.deploy('sing', p.clone(), owner, it, { t: 2.5, r: 10 }); break;
      case 'repel': G.chars.areaHit(p, 5, 0, owner, 16, true, it.b.c === 'm'); G.phys.impulse(p, 6, 20, 6); G.fx.ring(p, 6, 0x5ce1e6, 0.4); G.sfx('whoosh', p, 0.8); break;
      case 'bounce': if (ok) G.chars.push(t, _v.set(0, 12, 0), true, 1.5); break;
      case 'vamp': if (owner && it.dmg) G.chars.heal(owner, it.dmg * 0.33); break;
      case 'rag': if (ok) G.chars.push(t, _v.set((d ? d.x : 0) * 3, 3, (d ? d.z : 0) * 3), true, 2.5); break;
      case 'launch': if (ok) G.chars.push(t, _v.set((d ? d.x : 0) * 4, 22, (d ? d.z : 0) * 4), true, 3); break;
      case 'tiny': if (ok) { t.st.shrink = 10; t.st.grow = 0; } G.fx.sparkle(p, 0.5, 0xa8dadc, 8); break;
      case 'grow': if (ok) { t.st.grow = 10; t.st.shrink = 0; } G.fx.sparkle(p, 0.5, 0x90be6d, 8); break;
      case 'swap': if (ok && owner && t.kind !== 'remote' && owner.kind !== 'remote') { const a = owner.pos.clone(), b = t.pos.clone(); It.moveChar(owner, b); It.moveChar(t, a); G.fx.sparkle(a, 1, 0xc77dff, 20); G.fx.sparkle(b, 1, 0xc77dff, 20); G.sfx('zap', b, 0.7, 1.5); } break;
      case 'party': G.fx.confetti(p, 30); if (ok) t.st.dance = 4; G.sfx('pop', p, 0.6); break;
      case 'spook': if (ok) t.st.flee = 6; G.fx.smoke(p, 4, 1, 0xd6e4ff); break;
      case 'gold': if (ok && t.dead && !t.goldDrop) { t.goldDrop = 1; G.world.tossPickup(It.randomItem(null, 3), t.pts[2]); G.fx.sparkle(t.pts[1], 1, 0xffc300, 20); } break;
      case 'chaos': It.applyMod(EFX[Math.floor(Math.random() * EFX.length)], it, owner, p, t, d, pw); break;
      case 'glue': if (ok) t.st.glue = 5; G.fx.puff(p, 0xd4a373, 6); break;
      case 'thunder': It.lightning(p, owner, 40); break;
      case 'uniq': case 'mythic': for (const e of it.extra) It.applyMod(e, it, owner, p, t, d, pw); break;
      default: if (It.EF[k]) It.EF[k](it, owner, p, ok ? t : null, d, pw);
    }
  };
  It.moveChar = function (c, p) {
    c.climb = null;
    _v3.subVectors(p, c.pos);
    for (const q of c.pts) q.add(_v3);
    for (const q of c.from) q.add(_v3);
    c.pos.copy(p);
  };
  It.lightning = function (p, owner, dmg) {
    const top = new V(p.x + (Math.random() - 0.5) * 6, p.y + 60, p.z + (Math.random() - 0.5) * 6);
    G.fx.bolt(top, p, 0xdfe8ff, true); G.fx.bolt(top, p, 0xa0b8ff, true);
    G.fx.flash(p, 0xcfe0ff, 14, 50, 0.25); G.fx.whiteFlash(p.distanceTo(G.camera.position) < 60 ? 0.25 : 0.08);
    G.sfx('thunder', p, 1.6);
    G.fx.explode(p.clone(), 2.5, dmg == null ? 35 : dmg, owner, { color: 0xa0c8ff, noBld: true });
  };

  // ---------- hit resolution ----------
  function hitChar(owner, it, t, p, d, part) {
    if (t.kind === 'remote' || t === owner) return;
    const b = it.b;
    let dmg = it.dmg * (part === 0 ? 1.8 : 1) * (owner && owner.st.grow > 0 ? 1.6 : 1);
    if (owner && owner.team === 'enemy' && t.team === 'enemy') return;
    G.chars.damage(t, dmg, owner);
    const kb = (it.kb || 2) * (owner && owner.st.grow > 0 ? 1.8 : 1);
    G.chars.push(t, _v2.set(d.x * kb, kb * 0.35 + 1, d.z * kb), kb > 9 || b.rag || t.dead || Math.random() < kb / 30, 1.4, part);
    G.fx.puff(p, t.type === 'robot' ? 0xffd080 : t.T.z ? 0x3d5a1e : 0x8a1010, 5, 0.2);
    if (t.type === 'robot') G.fx.spark(p, 6, 0xffd080, 6);
    G.sfx('hit', p, 0.7);
    It.applyMod(it.m.k, it, owner, p, t, d, 1);
    if (b.oh && !t.removed) b.oh(owner, it, t, p, d);
  }
  const _hn = new THREE.Vector3();
  function hitWorld(owner, it, p, col, d, n) {
    G.fx.spark(p, 5, 0xffd8a0, 5, 0.08);
    if (n && !it.b.beam) { _hn.copy(n); G.fx.hole(p, _hn, 0.13 + Math.min(0.25, it.dmg * 0.0035)); }
    if (n && p.distanceToSquared(G.camera.position) < 3600) { // chips and dust spray away from the surface
      const bc = col && col.owner ? col.owner.color : 0x77726a, c = new THREE.Color(bc); for (let i = 0; i < 5; i++) G.fx.N.spawn(p.x, p.y, p.z, n.x * (2 + Math.random() * 4) + (Math.random() - 0.5) * 3, n.y * 3 + Math.random() * 3, n.z * (2 + Math.random() * 4) + (Math.random() - 0.5) * 3, c, 0.04 + Math.random() * 0.06, 0.6 + Math.random() * 0.5, 16, 0.3, 0, 1);
      c.lerp(new THREE.Color(0x9a948a), 0.5); G.fx.N.spawn(p.x, p.y, p.z, n.x * 1.4, n.y + 0.4, n.z * 1.4, c, 0.25, 0.8, -0.1, 2, 0.9, 0.5, 1);
    } else G.fx.puff(p, 0x8a8478, 3, 0.25);
    if (col && col.door) G.home.hitDoor(col.door, it.dmg * (it.b.bld ? 1.6 : 0.5), owner);
    if (col && col.owner && col.owner.alive && !col.owner.shop) { const b = col.owner; G.world.hurt(b, it.dmg * (it.b.bld ? 1.6 : 0.12), p.clone(), owner); if (col.pn && b.alive) { col.pn.hp -= it.dmg * (it.b.bld ? 1.6 * it.b.bld : 0.2) * G.world.armor(b, owner); if (col.pn.hp <= 0) G.world.breakPanel(b, col.pn, owner ? owner.pos : null); } }
    It.applyMod(it.m.k, it, owner, p, null, d, 1);
  }
  function homing(owner, o, d, cone) {
    let best = null, bd = cone;
    for (const c of G.chars.list) {
      if (c === owner || c.dead || c.removed || (owner && !G.chars.hostile(owner, c))) continue;
      _v.subVectors(c.pts[1], o); const dist = _v.length(); if (dist > 80) continue;
      const a = 1 - _v.dot(d) / dist; if (a < bd) { bd = a; best = c; }
    }
    return best;
  }
  function hitscan(owner, it, o, d) {
    const b = it.b, maxD = b.rng || 160;
    const hw = G.world.raycast(o, d, maxD, _rc, true), nrm = _rc.normal;
    if (G.life && owner) G.life.scare(o, 24, 4);
    let endT = _rc.t;
    const hb = G.phys.raycast(o, d, endT); if (hb) endT = hb.t;
    let hits = [];
    if (b.pierce) {
      const ign = new Set([owner]);
      for (let i = 0; i < 10; i++) { const h = G.chars.rayChars(o, d, endT, ign, {}); if (!h) break; ign.add(h.c); hits.push(h); }
    } else { const h = G.chars.rayChars(o, d, endT, owner, _hc); if (h) { endT = h.t; hits.push({ c: h.c, t: h.t, part: h.part }); } }
    const end = o.clone().addScaledVector(d, endT);
    const col = it.col.getHex();
    G.fx.tracer(o, end, b.beam ? col : 0xffe2a8, b.beam ? 0.18 : 0.06);
    if (b.beam) { for (let s = 1; s < Math.min(endT, 60); s += 1.2) G.fx.trail(_v.copy(o).addScaledVector(d, s), col, b.pierce ? 0.35 : 0.15, b.pierce ? 0.5 : 0.15); }
    for (const h of hits) hitChar(owner, it, h.c, o.clone().addScaledVector(d, h.t), d, h.part);
    if (!hits.length || b.pierce) {
      if (hb && hb.t <= _rc.t) { G.phys.damage(hb.b, it.dmg, owner); hb.b.vel.addScaledVector(d, (it.kb || 2) / hb.b.mass); hb.b.sleep = 0; G.fx.spark(end, 6, 0xffe0a0, 6); It.applyMod(it.m.k, it, owner, end, null, d, 1); }
      else if (hw) { hitWorld(owner, it, end, _rc.col, d, nrm); }
    }
    return end;
  }

  // ---------- firing ----------
  function shot(c, it, d, rng) {
    const b = it.b, split = has(it, 'split'), muzzle = c.pts[6].clone().addScaledVector(d, (b.len || 0.4) * c.scale);
    {
      G.sfx(b.snd || 'shot', muzzle, 0.9, 0.9 + rng() * 0.2);
      if (!b.proj || b.proj !== 'flame') G.fx.muzzle(muzzle, d, b.beam ? it.col.getHex() : 0xffc46b);
      const pel = (b.pel || 1) * (split ? 3 : 1), spread = (b.spr || 0) + (split ? 0.05 : 0), mz = muzzle.clone();
      for (let i = 0; i < pel; i++) {
        const dir = d.clone(); dir.x += (rng() - 0.5) * 2 * spread; dir.y += (rng() - 0.5) * 2 * spread; dir.z += (rng() - 0.5) * 2 * spread; dir.normalize();
        if (b.twin) { const s = i % 2 ? 0.14 : -0.14; muzzle.set(mz.x + d.z * s, mz.y, mz.z - d.x * s); }
        if (has(it, 'homing') && !b.proj) { const t = homing(c, muzzle, dir, 0.03); if (t) dir.subVectors(t.pts[1], muzzle).normalize(); }
        if (b.proj) It.proj(b.proj, muzzle, dir.multiplyScalar(b.ps * (b.proj === 'flame' ? 1 + rng() * 0.3 : 1)), c, it);
        else if (b.gf) It.GF[b.gf](c, it, muzzle, dir, rng);
        else if (b.chain) tesla(c, it, muzzle, dir);
        else if (b.cone) blower(c, it, muzzle, dir);
        else hitscan(c, it, muzzle, dir);
      }
      if (c === G.player && !it.calm) G.game.recoil(Math.min(0.06, (it.kb || 2) * 0.004 + it.dmg * 0.0003));
    }
  }
  // play a move and run fn when it lands. Other players' moves are drawn from their network state, so here only the timing is kept.
  It.act = function (c, k, fn) {
    if (c.kind === 'remote') It.after(G.chars.ACTS[k].h, () => { if (!c.removed) fn(c); });
    else if (!G.chars.act(c, k, fn)) fn(c);
  };
  // the hand moves while throwing: find what was aimed at (from o along d), and aim there again from p
  It.reaim = function (c, o, d, p) {
    const t = G.world.raycast(o, d, 45, _rc, true) ? _rc.t : 45, h = G.chars.rayChars(o, d, t, c, _hc), k = Math.max(3, h ? h.t : t);
    return new V().copy(o).addScaledVector(d, k).sub(p).normalize();
  };
  It.fire = function (c, id, o, d, seed, local) {
    const it = ITEMS[id], b = it.b;
    if (b.c === 'g') {
      shot(c, it, d, G.mulberry(seed));
      for (let i = 1; i < (b.burst || 1); i++) { const dd = d.clone(); It.after(i * 0.07, () => { if (!c.removed && !c.dead) shot(c, it, dd, G.mulberry(seed + i)); }); }
    } else if (b.c === 't') {
      o = o.clone(); d = d.clone();
      const cb = a => {
        const p = a.pts[6].clone(), v = (b.up == null ? d.clone() : It.reaim(a, o, d, p)).multiplyScalar(b.ps * Math.sqrt(a.scale)); v.y += b.up == null ? 3.5 : b.up;
        It.proj(b.proj, p, v, a, it); G.sfx('swing', p, 0.6);
      };
      It.act(c, 'throw', cb);
    } else if (b.c === 'm') {
      if (b.saw) { sawHit(c, it, d); return; }
      It.act(c, b.sty === 'stab' ? 'stab' : (c.swN = (c.swN || 0) + 1) % 2 ? 'swing' : 'swing2', a => meleeHit(a, it, d));
    }
  };
  function meleeHit(a, it, d) {
    const b = it.b, ts = G.chars.frontTargets(a, (b.rng || 2.2) / Math.max(1, a.scale) * Math.max(1, a.scale), false);
    let any = false; const fx = Math.sin(a.yaw), fz = Math.cos(a.yaw); _v3.set(fx, 0, fz);
    for (const { o } of ts.slice(0, b.wide || b.n === 'Sledgehammer' || b.n === 'Stop Sign' ? 3 : 1)) {
      any = true;
      if (o.kind === 'remote') continue;
      hitChar(a, it, o, o.pts[1].clone(), _v3, 1);
    }
    if (any) G.sfx(b.snd || 'punch', a.pts[6], 1, b.snd === 'pan' ? 1 : 0.9);
    else {
      const o = a.pts[1].clone(); const hw = G.world.raycast(o.setY(b.bld ? a.pos.y + 1.1 : Math.max(o.y, a.pos.y + 1.6)), _v3, b.rng || 2.2, _rc, true);
      if (hw && _rc.col !== 'ground') { hitWorld(a, it, _rc.point.clone(), _rc.col, _v3); G.sfx('punch', _rc.point, 0.6, 0.7); }
      for (const bd of G.phys.bodies) { if (bd.kind === 'deb' || bd.dead) continue; if (bd.pos.distanceTo(o) < (b.rng || 2.2) + 1) { bd.vel.addScaledVector(_v3, (it.kb || 5) * 1.2 / bd.mass); bd.vel.y += 3; bd.sleep = 0; G.phys.damage(bd, it.dmg * 0.5, a); } }
    }
  }
  function sawHit(c, it, d) {
    const ts = G.chars.frontTargets(c, it.b.rng, false); G.sfx('saw', c.pts[6], 0.5);
    _v3.set(Math.sin(c.yaw), 0, Math.cos(c.yaw));
    if (ts.length) { const o = ts[0].o; if (o.kind !== 'remote') hitChar(c, it, o, o.pts[1].clone(), _v3, 1); G.fx.spark(o.pts[1], 4, 0xffc070, 4); }
    G.fx.spark(_v.copy(c.pts[6]).addScaledVector(_v3, 0.6), 2, 0xffd090, 3, 0.06);
  }
  function tesla(c, it, o, d) {
    const b = it.b; let t = homing(c, o, d, 0.12);
    if (t && t.pts[1].distanceTo(o) > b.rng) t = null;
    if (!t) { const hw = G.world.raycast(o, d, b.rng, _rc); G.fx.bolt(o, _rc.point, it.col.getHex()); if (hw) hitWorld(c, it, _rc.point.clone(), _rc.col, d); return; }
    G.fx.bolt(o, t.pts[1], 0xb9d0ff); hitChar(c, it, t, t.pts[1].clone(), d, 1);
    let from = t.pts[1].clone(); const hit = new Set([c, t]);
    for (let i = 0; i < 2; i++) { const n = G.chars.nearest(from, 8, x => !hit.has(x) && !x.dead && G.chars.hostile(c, x)); if (!n) break; G.fx.bolt(from, n.pts[1], 0xb9d0ff); if (n.kind !== 'remote') G.chars.damage(n, it.dmg * 0.6, c); hit.add(n); from = n.pts[1].clone(); }
  }
  function blower(c, it, o, d) {
    for (let i = 0; i < 3; i++) G.fx.N.spawn(o.x, o.y, o.z, d.x * 18 + (Math.random() - 0.5) * 4, d.y * 18 + (Math.random() - 0.5) * 4, d.z * 18 + (Math.random() - 0.5) * 4, new THREE.Color(0xd8d4cc), 0.25, 0.5, 0, 2, 1.5, 0.35);
    for (const t of G.chars.list) {
      if (t === c || t.removed || t.kind === 'remote') continue;
      _v.subVectors(t.pts[1], o); const dist = _v.length(); if (dist > it.b.rng) continue;
      if (_v.dot(d) / dist < 0.8) continue;
      const k = (1 - dist / it.b.rng) * it.kb;
      G.chars.push(t, _v2.copy(d).multiplyScalar(k).setY(k * 0.35 + 0.6), k > 5, 1);
      if (Math.random() < 0.15) It.applyMod(it.m.k, it, c, t.pts[1], t, d, 0.6);
    }
    for (const bd of G.phys.bodies) {
      if (bd.dead) continue; _v.subVectors(bd.pos, o); const dist = _v.length(); if (dist > it.b.rng) continue;
      if (_v.dot(d) / dist < 0.75) continue; bd.vel.addScaledVector(d, (1 - dist / it.b.rng) * 2.2 / Math.sqrt(bd.mass)); bd.sleep = 0;
    }
  }

  // ---------- projectiles ----------
  const PDEF = {
    rocket: { g: 0, life: 6, r: 0.2, s: 0.22, c: 0xffb070 }, grenade: { g: 1, life: 6, r: 0.13, s: 0.13, c: 0x4e6b3a, bounce: 0.45, fuse: 2.2 },
    flame: { g: -0.12, life: 0.55, r: 0.45, s: 0, c: 0xff7a2a }, bolt: { g: 0.25, life: 4, r: 0.07, s: 0.07, c: 0x9a7a5a }, nail: { g: 0.1, life: 2, r: 0.05, s: 0.05, c: 0xcccccc },
    plasma: { g: 0, life: 4, r: 0.25, s: 0.28, c: 0x66ffcc }, harpoon: { g: 0.2, life: 3, r: 0.08, s: 0.09, c: 0x9aa0a8 }, frag: { g: 1, life: 8, r: 0.12, s: 0.12, c: 0x4e6b3a, bounce: 0.4, fuse: 2.4 },
    molotov: { g: 1, life: 6, r: 0.12, s: 0.12, c: 0x3c6b3a }, sticky: { g: 1, life: 30, r: 0.12, s: 0.13, c: 0x7dff6a, fuse: 2.2 }, cluster: { g: 1, life: 6, r: 0.12, s: 0.13, c: 0x2a2d33, bounce: 0.3, fuse: 1.8 },
    bomblet: { g: 1, life: 4, r: 0.1, s: 0.1, c: 0x333333, bounce: 0.35, fuse: 0.9 }, banana: { g: 1, life: 6, r: 0.1, s: 0.1, c: 0xe3c341 }, flash: { g: 1, life: 6, r: 0.1, s: 0.1, c: 0xcccccc, bounce: 0.4, fuse: 1.5 },
    c4: { g: 1, life: 90, r: 0.12, s: 0.14, c: 0x3c6b3a }, meteor: { g: 0.25, life: 10, r: 1.1, s: 1.3, c: 0xff6a20 }, missile: { g: 0, life: 12, r: 0.25, s: 0.25, c: 0xff3030 },
    lavabomb: { g: 1, life: 8, r: 0.5, s: 0.55, c: 0xff5010 }, hail: { g: 1, life: 6, r: 0.18, s: 0.2, c: 0xdff6ff }, bomb: { g: 1, life: 10, r: 0.3, s: 0.35, c: 0x222222 }, spit: { g: 0.6, life: 3, r: 0.2, s: 0.2, c: 0x8fe33a }
  };
  It.initRender = function () {
    if (It.pm) return;
    It.pm = G.mkInst(new THREE.SphereGeometry(1, 10, 8), new THREE.MeshBasicMaterial({ color: 0xffffff }), 400, false);
    G.scene.add(It.pm);
  };
  It.clear = function () { It.projs.length = 0; for (const d of It.deps) if (d.mesh) G.scene.remove(d.mesh); It.deps.length = 0; It.timers.length = 0; };
  It.proj = function (type, p, v, owner, it, opt) {
    if (It.projs.length > 380) It.projs.shift();
    const D = PDEF[type];
    const pj = { type, p: p.clone(), v: v.clone(), owner: owner || null, it: it || null, life: D.life, g: D.g, r: D.r, s: D.s, col: new THREE.Color(D.c), bounce: D.bounce || 0, fuse: D.fuse || 0, age: 0, stuck: null, so: new V(), opt: opt || {} };
    if (it && has(it, 'bounce') && !D.nob) { pj.bounce = Math.max(pj.bounce, 0.7); pj.bounces = 4; }
    if (it && (type === 'rocket' || type === 'plasma')) pj.col.lerp(it.col, 0.4);
    if (it && D.tint) pj.col.copy(it.col);
    It.projs.push(pj); return pj;
  };
  function detonate(pj, p, t) {
    const it = pj.it, o = pj.owner, b = it ? it.b : null, opt = pj.opt;
    if (It.PD[pj.type]) return It.PD[pj.type](pj, p, t, o, it);
    switch (pj.type) {
      case 'rocket': case 'grenade': case 'frag': case 'sticky': case 'c4': case 'plasma': case 'bomblet': case 'bomb':
        G.fx.explode(p, (b && b.r) || opt.r || (pj.type === 'bomblet' ? 2.5 : pj.type === 'bomb' ? 5 : 4), (it ? it.dmg : opt.dmg || 60) * (pj.type === 'bomblet' ? 0.5 : 1), o, { friendly: opt.friendly, color: pj.type === 'plasma' ? 0x66ffcc : null });
        if (it) It.applyMod(it.m.k, it, o, p, t, pj.v.clone().normalize(), 1.2);
        break;
      case 'cluster':
        G.fx.explode(p, 2.5, 25, o);
        for (let i = 0; i < 6; i++) It.proj('bomblet', p.clone().setY(p.y + 0.3), new V((Math.random() - 0.5) * 12, 6 + Math.random() * 5, (Math.random() - 0.5) * 12), o, it);
        break;
      case 'molotov': G.fx.zone('fire', p.clone().setY(Math.max(0, p.y - 0.2)), 3.6, 7, 14, o); G.sfx('splash', p, 0.8); G.fx.fire(p, 12, 1.5); if (it) It.applyMod(it.m.k, it, o, p, t, null, 1); break;
      case 'flash': G.fx.flash(p, 0xffffff, 30, 40, 0.3); G.sfx('boom', p, 0.8, 2);
        { const pl = G.player, d = p.distanceTo(G.camera.position); if (pl && d < 28) { _v.subVectors(p, G.camera.position).normalize(); const look = G.camera.getWorldDirection(_v2).dot(_v); G.fx.whiteFlash(G.clamp((1 - d / 28) * (0.5 + look), 0, 1.2)); } }
        for (const c of G.chars.near(p, 16)) { if (c.team === 'enemy' || c.team === 'neutral') c.st.stun = 3.5; }
        if (it) It.applyMod(it.m.k, it, o, p, t, null, 1); break;
      case 'banana': It.deploy('banana', p.clone().setY(0.05 + Math.max(0, p.y - 0.1)), o, it, { t: 120 }); break;
      case 'meteor': G.fx.explode(p, opt.r || 4.5, opt.dmg || 55, o, { color: 0xff6a20, ignite: true }); G.fx.zone('fire', p.clone().setY(p.y < 1.5 ? 0 : p.y), 2.5, 5, 10, o); break;
      case 'missile': G.fx.explode(p, 3.5, 40, null, {}); break;
      case 'lavabomb': G.fx.explode(p, 2.6, 28, null, { color: 0xff5010, ignite: true, noBld: true }); G.fx.zone('fire', p.clone().setY(p.y < 1.5 ? 0 : p.y), 2, 4, 10, null); break;
      case 'hail': G.fx.puff(p, 0xdff6ff, 4, 0.15); if (t) { G.chars.damage(t, 6, null); } break;
      case 'spit': G.fx.zone('poison', p, 1.6, 3, 8, o); break;
    }
  }
  It.detonateC4 = function (owner) { let n = 0; for (const pj of It.projs) if (pj.type === 'c4' && pj.owner === owner && pj.life > 0) { pj.life = 0; detonate(pj, pj.p.clone(), null); n++; } return n; };
  // checks the whole way flown since the last frame (a to pj.p), so fast shots cannot skip over anyone. Returns the body part hit first.
  const _sg = new V();
  function projHitChar(pj, a) {
    _sg.subVectors(pj.p, a); const l2 = _sg.lengthSq(), len = Math.sqrt(l2); let best = null, bk = 2;
    for (const c of G.chars.list) {
      if (c.removed || (c === pj.owner && pj.age < 0.35)) continue;
      if (pj.owner && pj.owner.team === 'enemy' && c.team === 'enemy') continue;
      const s = c.scale, lim = pj.r + 1.1 * s + len;
      if (Math.abs(c.pts[2].x - pj.p.x) > lim || Math.abs(c.pts[2].z - pj.p.z) > lim || Math.abs(c.pts[2].y - pj.p.y) > lim + 0.5) continue;
      for (let i = 0; i < 15; i++) { const r = (i === 0 ? 0.2 : i < 3 ? 0.27 : 0.13) * s + pj.r; _v.subVectors(c.pts[i], a); const k = l2 > 0 ? G.clamp(_v.dot(_sg) / l2, 0, 1) : 0; if (k < bk && _v.addScaledVector(_sg, -k).lengthSq() < r * r) { bk = k; best = { c, i }; } }
    }
    if (best && len > 0.5 && bk > 0) { if (G.world.raycast(a, _v.copy(_sg).divideScalar(len), bk * len, _rc, true)) return null; } // a wall in between
    if (best) best.p = a.clone().addScaledVector(_sg, bk); return best;
  }
  function projImpact(pj, p, nrm, hc) {
    const it = pj.it, t = hc ? hc.c : null, d = _v3.copy(pj.v).normalize();
    if (It.PX[pj.type]) { const r = It.PX[pj.type](pj, p, nrm, hc, t, d); if (r !== undefined) return r; }
    switch (pj.type) {
      case 'flame': if (t && t.kind !== 'remote') { t.st.burn = Math.max(t.st.burn, 3); G.chars.damage(t, it.dmg, pj.owner); if (Math.random() < 0.08) It.applyMod(it.m.k, it, pj.owner, p, t, d, 0.5); } else if (!t && Math.random() < 0.1) G.fx.zone('fire', p.clone().setY(Math.max(0, p.y - 0.3)), 1.2, 1.5, 6, pj.owner); return true;
      case 'bolt': case 'nail':
        if (t) { hitChar(pj.owner, it, t, p, d, hc.i); return true; }
        hitWorld(pj.owner, it, p, _rc.col, d);
        if (pj.bounces > 0) return false;
        pj.stuck = 'world'; pj.life = Math.min(pj.life, 3); return 'keep';
      case 'harpoon':
        if (t) { hitChar(pj.owner, it, t, p, d, hc.i); if (pj.owner && t.kind !== 'remote') { _v.subVectors(pj.owner.pos, t.pos); _v.y = 0; const dist = _v.length(); _v.normalize().multiplyScalar(Math.min(22, dist * 1.6)); _v.y = 5; G.chars.push(t, _v, true, 1.5); } G.fx.tracer(p, pj.owner ? pj.owner.pts[6] : p, 0x9aa0a8, 0.4); return true; }
        hitWorld(pj.owner, it, p, _rc.col, d); return true;
      case 'sticky': case 'c4':
        if (pj.stuck) return 'keep';
        if (t) { pj.stuck = t; pj.si = hc.i; pj.so.subVectors(p, t.pts[hc.i]); } else { pj.stuck = 'world'; }
        pj.v.set(0, 0, 0); G.sfx('click', p, 0.6); return 'keep';
      case 'banana': if (nrm && nrm.y > 0.5) { detonate(pj, p, null); return true; } return false;
      case 'hail': detonate(pj, p, t); return true;
    }
    if (pj.fuse > 0 && !t) return false; // bounce
    if (pj.fuse > 0 && t && pj.type !== 'sticky') { pj.v.multiplyScalar(-0.2); return false; }
    if (t) hitChar(pj.owner, it || { dmg: pj.opt.dmg || 20, kb: 6, b: {}, m: { k: 'none' }, col: pj.col, extra: [] }, t, p, d, hc.i);
    detonate(pj, p, t);
    return true;
  }
  It.update = function (dt) {
    const m = G.mods;
    for (let i = It.projs.length - 1; i >= 0; i--) {
      const pj = It.projs[i];
      pj.age += dt; pj.life -= dt;
      if (pj.fuse > 0 && pj.age >= pj.fuse && !(pj.type === 'c4')) { detonate(pj, pj.p.clone(), null); It.projs.splice(i, 1); continue; }
      if (pj.life <= 0) { if (pj.type === 'rocket' || pj.type === 'missile' || pj.type === 'meteor' || PDEF[pj.type].end) detonate(pj, pj.p.clone(), null); It.projs.splice(i, 1); continue; }
      if (pj.stuck) {
        if (pj.stuck !== 'world') { const c = pj.stuck; if (c.removed) { pj.stuck = 'world'; } else pj.p.addVectors(c.pts[pj.si], pj.so); }
        if ((pj.type === 'sticky' || pj.type === 'c4') && Math.random() < dt * 4) G.fx.glint(pj.p, pj.col);
        continue;
      }
      const sp = pj.v.length();
      if (It.PU[pj.type] && It.PU[pj.type](pj, dt, sp)) { It.projs.splice(i, 1); continue; }
      if (pj.type === 'missile' && pj.opt.target && !pj.opt.target.removed && pj.age < 9) { if (G.survive.sheltered(pj.opt.target)) { pj.opt.target = null; continue; } /* lost you behind a wall */ _v.subVectors(pj.opt.target.pts[1], pj.p).normalize().multiplyScalar(26); pj.v.lerp(_v, Math.min(1, dt * 1.15)); }
      else if (pj.it && has(pj.it, 'homing') && pj.age > 0.1 && sp > 5) { const t = homing(pj.owner, pj.p, _v2.copy(pj.v).divideScalar(sp), 0.5); if (t) { _v.subVectors(t.pts[1], pj.p).normalize().multiplyScalar(sp); pj.v.lerp(_v, Math.min(1, dt * 4)); } }
      pj.v.y -= pj.g * 22 * m.gravity * dt;
      if (m.wind.x || m.wind.z) pj.v.addScaledVector(m.wind, dt * 0.15);
      const _pp = PP.copy(pj.p); pj.p.addScaledVector(pj.v, dt);
      if (pj.p.y < m.water && _pp.y >= m.water) { G.sfx('splash', pj.p, 0.5); G.fx.puff(pj.p, 0xbfe6ff, 6, 0.3); pj.v.multiplyScalar(0.4); if (pj.type === 'flame') { It.projs.splice(i, 1); continue; } }
      // trails
      const far = pj.p.distanceToSquared(G.camera.position) > 14400;
      if (!far) {
        if (pj.type === 'rocket' || pj.type === 'missile') { G.fx.trail(pj.p, 0xffb060, 0.5, 0.25); if (Math.random() < 0.7) G.fx.smoke(pj.p, 1, 0.8, 0x777777, 0.3); }
        else if (pj.type === 'meteor' || pj.type === 'lavabomb') { G.fx.fire(pj.p, 2, pj.r * 1.6); if (Math.random() < 0.6) G.fx.smoke(pj.p, 1, pj.r * 2.5, 0x333333, 0.2); }
        else if (pj.type === 'flame') { if (Math.random() < 0.9) { G.fx.A.spawn(pj.p.x, pj.p.y, pj.p.z, pj.v.x * 0.2, pj.v.y * 0.2 + 1, pj.v.z * 0.2, new THREE.Color().setHSL(0.04 + Math.random() * 0.08, 1, 0.55), 0.5 + pj.age * 2.2, 0.25, -1, 2, 1.5, 0.9); } }
        else if (pj.type === 'plasma') G.fx.trail(pj.p, 0x66ffcc, 0.45, 0.3);
        else if (pj.it && pj.it.m.k !== 'none' && Math.random() < 0.5) G.fx.trail(pj.p, pj.it.col.getHex(), 0.18, 0.25);
      }
      // collisions
      const hc = projHitChar(pj, _pp);
      if (hc) { const r = projImpact(pj, hc.p, null, hc); if (r === true) { It.projs.splice(i, 1); continue; } if (r === 'keep') continue; }
      if (PDEF[pj.type].ghost) continue;
      const segL = PD.subVectors(pj.p, _pp).length();
      let hitW = false;
      if (segL > 1e-5) { PD.divideScalar(segL); hitW = G.world.raycast(_pp, PD, segL + pj.r, _rc, true); }
      if (hitW) {
        const pt = _rc.point.clone().addScaledVector(_rc.normal, pj.r * 0.5);
        const r = projImpact(pj, pt, _rc.normal, null);
        if (r === true) { It.projs.splice(i, 1); continue; }
        if (r === 'keep') { pj.p.copy(pt); continue; }
        // bounce
        pj.p.copy(pt); const vn = pj.v.dot(_rc.normal); pj.v.addScaledVector(_rc.normal, -(1 + Math.max(pj.bounce, 0.2)) * vn); pj.v.multiplyScalar(0.8);
        if (pj.bounces > 0) pj.bounces--;
        if (Math.abs(vn) > 3) G.sfx('click', pj.p, 0.4, 0.6);
        if (pj.v.lengthSq() < 0.5 && _rc.normal.y > 0.5) { pj.v.set(0, 0, 0); pj.g = 0; }
      }
      const hb = G.phys.bodies.length && sp > 10 ? G.phys.raycast(_pp, PD, segL) : null;
      if (hb && pj.type !== 'flame') { G.phys.damage(hb.b, pj.it ? pj.it.dmg : 30, pj.owner); const r = projImpact(pj, pj.p.clone(), _v3.set(0, 1, 0), null); if (r === true) { It.projs.splice(i, 1); continue; } }
    }
    // deployables
    for (let i = It.deps.length - 1; i >= 0; i--) { const d = It.deps[i]; d.t -= dt; if (d.t <= 0 || d.dead) { depEnd(d); It.deps.splice(i, 1); continue; } depUpdate(d, dt); }
    // timers
    for (let i = It.timers.length - 1; i >= 0; i--) { const t = It.timers[i]; t.t -= dt; if (t.t <= 0) { It.timers.splice(i, 1); t.fn(); } }
  };
  It.after = (t, fn) => It.timers.push({ t, fn });
  It.render = function () {
    let n = 0; const m = new THREE.Matrix4(), q = new THREE.Quaternion(), s = new V();
    for (const pj of It.projs) {
      if (!pj.s || (G.look && G.look.shows(pj))) continue;
      m.compose(pj.p, q, s.setScalar(pj.s)); It.pm.setMatrixAt(n, m); It.pm.setColorAt(n, pj.col); n++;
      if (n >= 400) break;
    }
    It.pm.count = n; G.upload(It.pm);
    if (G.look) G.look.render();
  };

  // ---------- deployables ----------
  const DM = {};
  function depMesh(type, it) {
    const g = new THREE.Group();
    const add = (geo, color, glow, x, y, z, sx, sy, sz) => { const ms = new THREE.Mesh(geo, glow ? new THREE.MeshBasicMaterial({ color, transparent: true, opacity: 0.9 }) : new THREE.MeshStandardMaterial({ color, roughness: 0.5, metalness: 0.4 })); ms.position.set(x, y, z); ms.scale.set(sx, sy, sz); ms.castShadow = true; g.add(ms); return ms; };
    const bx = DM.b || (DM.b = new THREE.BoxGeometry(1, 1, 1)), cy = DM.c || (DM.c = new THREE.CylinderGeometry(1, 1, 1, 16)), sp = DM.s || (DM.s = new THREE.SphereGeometry(1, 16, 12));
    const ac = it ? it.col.getHex() : 0xff3030;
    if (It.DB[type]) It.DB[type](g, add, { bx, cy, sp }, ac);
    if (type === 'turret') { add(cy, 0x2a2d33, 0, 0, 0.4, 0, 0.35, 0.8, 0.35); g.userData.head = add(bx, 0x4a525a, 0, 0, 0.95, 0, 0.4, 0.3, 0.6); add(bx, ac, 1, 0, 1.12, 0, 0.42, 0.04, 0.62); }
    if (type === 'tramp') { add(cy, 0x2e6fb2, 0, 0, 0.25, 0, 1.4, 0.08, 1.4); add(cy, 0x15151a, 0, 0, 0.12, 0, 1.5, 0.24, 1.5); }
    if (type === 'banana') { add(sp, 0xe3c341, 0, 0, 0.05, 0, 0.12, 0.04, 0.3); }
    if (type === 'mine') { add(cy, 0x3a3a30, 0, 0, 0.06, 0, 0.35, 0.12, 0.35); g.userData.light = add(sp, 0xff2020, 1, 0, 0.14, 0, 0.06, 0.06, 0.06); }
    if (type === 'sing') { add(sp, 0x000000, 1, 0, 0, 0, 0.9, 0.9, 0.9); g.userData.ring = add(new THREE.TorusGeometry(1.5, 0.08, 8, 40), 0xb07cff, 1, 0, 0, 0, 1, 1, 1); g.userData.ring.rotation.x = Math.PI / 2; }
    return g;
  }
  It.deploy = function (type, p, owner, it, o) {
    o = o || {};
    if (It.deps.length > 80) { const old = It.deps.shift(); depEnd(old); }
    const d = { type, p: p.clone(), owner, it, t: o.t || 20, cd: 0, r: o.r || 1, data: o };
    if (type !== 'decoy') { d.mesh = depMesh(type, it); d.mesh.position.copy(p); G.scene.add(d.mesh); }
    if (type === 'decoy') { d.c = G.chars.create({ kind: 'npc', type: 'decoy', team: 'decoy', pos: p, yaw: owner ? owner.yaw : 0, colors: owner ? { skin: owner.col[0].getHex(), shirt: owner.col[1].getHex(), pants: owner.col[2].getHex(), hair: owner.col[4].getHex() } : null }); G.chars.startEmote(d.c, 19); }
    It.deps.push(d); return d;
  };
  function depEnd(d) {
    if (d.mesh) G.scene.remove(d.mesh);
    if (d.type === 'decoy' && d.c && !d.c.removed) { G.fx.explode(d.c.pts[1].clone(), 4, 50, d.owner); if (d.it) It.applyMod(d.it.m.k, d.it, d.owner, d.c.pts[1].clone(), null, null, 1.5); G.chars.remove(d.c); }
  }
  function depUpdate(d, dt) {
    if (d.type === 'turret') {
      d.cd -= dt;
      const t = G.chars.nearest(d.p, 32, c => !c.dead && d.owner && G.chars.hostile(d.owner, c) && c !== d.owner && c.team !== 'player');
      if (t) {
        const head = d.mesh.userData.head; head.rotation.y = Math.atan2(t.pts[1].x - d.p.x, t.pts[1].z - d.p.z);
        if (d.cd <= 0) {
          d.cd = 0.18; const o = d.p.clone().setY(d.p.y + 1); const dir = _v.subVectors(t.pts[1], o).normalize().clone();
          dir.x += (Math.random() - 0.5) * 0.05; dir.y += (Math.random() - 0.5) * 0.05; dir.normalize();
          const tit = { dmg: 9, kb: 2, b: { rng: 60 }, m: d.it ? d.it.m : { k: 'none' }, col: d.it ? d.it.col : new THREE.Color(0xffffff), extra: d.it ? d.it.extra : [] };
          hitscan(d.owner, tit, o, dir); G.sfx('shot', o, 0.5, 1.3); G.fx.muzzle(o.addScaledVector(dir, 0.4), dir);
        }
      }
    } else if (d.type === 'tramp') {
      for (const c of G.chars.list) {
        if (c.removed || c.kind === 'remote') continue;
        if (Math.hypot(c.pos.x - d.p.x, c.pos.z - d.p.z) > 1.4 || c.pos.y - d.p.y > 0.7 || c.pos.y < d.p.y - 0.3) continue;
        if (c.rag) { for (const v of c.pv) v.y = Math.max(v.y, 19); }
        else if (c.vel.y <= 1) { c.vel.y = 19 * G.mods.jump; c.onGround = false; G.sfx('jump', c.pos, 0.8, 0.6); if (d.it && c !== d.owner) It.applyMod(d.it.m.k, d.it, d.owner, c.pts[1], c, null, 0.6); }
      }
    } else if (d.type === 'banana') {
      for (const c of G.chars.list) {
        if (c.removed || c.kind === 'remote' || c.rag || c.T.ghost) continue;
        if (c === d.owner && d.data.t - d.t < 1.5) continue;
        if (Math.hypot(c.pos.x - d.p.x, c.pos.z - d.p.z) > 0.6 * c.scale || Math.abs(c.pos.y - d.p.y) > 0.5) continue;
        G.chars.ragdoll(c, 1.8); const f = Math.max(4, c.anim.spd * 1.3);
        c.pv[8].add(_v.set(Math.sin(c.yaw) * f, 3, Math.cos(c.yaw) * f)); c.pv[10].add(_v); c.pv[0].add(_v.set(-Math.sin(c.yaw) * 3, 0, -Math.cos(c.yaw) * 3));
        G.sfx('swing', c.pos, 0.9, 1.6); if (d.it) It.applyMod(d.it.m.k, d.it, d.owner, c.pts[1], c, null, 1);
        d.dead = true; break;
      }
    } else if (d.type === 'mine') {
      d.mesh.userData.light.visible = Math.sin(G.time * 8) > 0;
      if (!d.owner && G.player && !G.player.dead) { const q = G.player.pos.distanceTo(d.p); d.bp = (d.bp || 0) - dt; if (q < 7 && d.bp <= 0) { d.bp = 0.12 + q * 0.11; G.sfx('beep', d.p, 0.7, 1.5); G.survive.alert('Mine close by, look for the red light', 0.9); } }
      for (const c of G.chars.list) { if (c.removed || c.dead || c.T.ghost || c === d.owner || (c.kind === 'remote' && !d.owner)) continue; if (c.pos.distanceTo(d.p) < 1.3 * c.scale) { const p = d.p.clone(); p.y += 0.3; G.fx.explode(p, 3.5, d.data.dmg || 55, d.owner || null); if (d.it) It.applyMod(d.it.m.k, d.it, d.owner, p, c, null, 1); d.dead = true; break; } }
    } else if (d.type === 'sing') {
      const r = d.r; d.mesh.userData.ring.rotation.z += dt * 4; d.mesh.scale.setScalar(Math.min(1, (d.data.t - d.t) * 3) * (r / 10) * 1.2 + 0.2);
      for (const c of G.chars.list) {
        if (c.removed || c.kind === 'remote' || c === d.owner) continue;
        _v.subVectors(d.p, c.pts[1]); const dist = _v.length(); if (dist > r) continue;
        if (d.data.env) { // the disaster: you can outrun it, shelter holds you, and it spits people out again
          if ((c.sh && c.sh.in) || c.flung > G.time) continue; const u = _v.divideScalar(Math.max(0.1, dist)), f = 1 - dist / r;
          if (!c.rag && dist < 9) G.chars.ragdoll(c, 1.5); if (c.rag) for (const v of c.pv) v.addScaledVector(u, dt * 34); else c.vel.addScaledVector(u, dt * 130 * f);
          if (dist < 2.5) { c.flung = G.time + 5; G.chars.damage(c, 22, null); const a = Math.random() * 6.283; for (const v of c.pv) v.set(Math.sin(a) * 22, 11, Math.cos(a) * 22); G.fx.ring(d.p, 8, 0xb07cff, 0.5); G.sfx('whoosh', d.p, 1, 0.6); }
          continue;
        }
        if (!c.rag && dist < r * 0.6) G.chars.ragdoll(c, 1.5);
        if (c.rag) for (const v of c.pv) v.addScaledVector(_v, dt * 30 / Math.max(1, dist)); else c.vel.addScaledVector(_v, dt * 6);
        if (dist < 1.5) G.chars.damage(c, 30 * dt, d.owner);
      }
      G.phys.pull(d.p, r * 1.2, 40, dt);
      if (Math.random() < 0.8) { _v.set((Math.random() - 0.5), (Math.random() - 0.5), (Math.random() - 0.5)).normalize().multiplyScalar(r * 0.6); G.fx.A.spawn(d.p.x + _v.x, d.p.y + _v.y, d.p.z + _v.z, -_v.x * 1.5, -_v.y * 1.5, -_v.z * 1.5, new THREE.Color(0xb07cff), 0.2, 0.5, 0, 0, -0.2, 1); }
    } else if (d.type === 'decoy') {
      if (d.c.removed || d.c.dead) d.t = 0;
    } else if (It.DU[d.type]) It.DU[d.type](d, dt);
  }

  // ---------- gadgets ----------
  It.gadget = function (c, s, o, d, held, just, local, dt) {
    const it = ITEMS[s.id], b = it.b, g = b.g, mk = it.m.k;
    const mod = (p, t) => It.applyMod(mk, it, c, p, t, d, 1);
    const fx = Math.sin(c.yaw), fz = Math.cos(c.yaw);
    const aimPoint = (maxD) => { G.world.raycast(o, d, maxD, _rc); const h = G.chars.rayChars(o, d, _rc.t, c, _hc); return h ? { p: o.clone().addScaledVector(d, h.t), c: h.c, n: _v3.set(0, 1, 0) } : { p: _rc.point.clone(), c: null, n: _rc.normal.clone(), hit: _rc.col }; };
    switch (g) {
      case 'jetpack':
        if (!held || s.fuel <= 0) return false;
        if (local) { c.vel.y = Math.min(c.vel.y + 42 * dt, 10); c.onGround = false; }
        s.fuel = Math.max(0, s.fuel - dt * 0.2);
        _v.set(c.pts[1].x - fx * 0.25 * c.scale, c.pts[1].y - 0.2, c.pts[1].z - fz * 0.25 * c.scale);
        G.fx.A.spawn(_v.x, _v.y, _v.z, (Math.random() - 0.5) * 2, -9, (Math.random() - 0.5) * 2, new THREE.Color().setHSL(0.07, 1, 0.55), 0.45, 0.3, 0, 1, 0.4, 1);
        if (Math.random() < 0.3) G.fx.smoke(_v, 1, 0.8, 0x888888, -1);
        G.sfx('flame', _v, 0.4);
        s.modT -= dt; if (s.modT <= 0 && mk !== 'none') { s.modT = 0.6; mod(_v.clone().setY(Math.max(0, c.pos.y - 1)), null); }
        return false;
      case 'wingsuit':
        if (!held || c.onGround) return false;
        if (local) { c.vel.y = Math.max(c.vel.y, -2.5); c.vel.x += fx * 18 * dt; c.vel.z += fz * 18 * dt; const h = Math.hypot(c.vel.x, c.vel.z); if (h > 24) { c.vel.x *= 24 / h; c.vel.z *= 24 / h; } }
        if (Math.random() < 0.5) G.fx.trail(c.pts[4], it.col.getHex(), 0.15, 0.4);
        return false;
      case 'magnet':
        if (!held) return false;
        for (const pk of G.world.pickups) if (pk.act && !pk.shop && pk.p.distanceTo(c.pos) < 30) pk.mag = c.pts[1].clone().setY(Math.max(0.6, c.pos.y + 0.6));
        for (const bd of G.phys.bodies) if (!bd.dead && bd.pos.distanceTo(c.pos) < 22) bd.magnet = c.pts[1];
        if (Math.random() < 0.5) G.fx.sparkle(c.pts[6], 0.3, 0xff4040, 1);
        s.modT -= dt; if (s.modT <= 0 && mk !== 'none') { s.modT = 1; const t = G.chars.nearest(c.pos, 8, x => x !== c && !x.dead && G.chars.hostile(c, x)); if (t) mod(t.pts[1], t); }
        return false;
    }
    if (!just) return false;
    if (It.GX[g]) { It.GX[g](c, s, o, d, local, it, mod, aimPoint); return true; }
    switch (g) {
      case 'grapple': {
        const a = aimPoint(80);
        G.fx.tracer(c.pts[6], a.p, 0xcccccc, 0.3);
        if (a.c) { if (a.c.kind !== 'remote') { _v.subVectors(c.pos, a.c.pos).setY(0); const dist = _v.length(); _v.normalize().multiplyScalar(Math.min(24, dist * 1.4)); _v.y = 6; G.chars.push(a.c, _v, true, 1.5); mod(a.p, a.c); } }
        else if (a.hit && local) { c.grapple = { p: a.p.clone(), t: 1.6 }; mod(a.p, null); }
        G.sfx('whoosh', c.pts[6], 0.7); break;
      }
      case 'teleport': {
        const a = aimPoint(60); const dst = a.p.clone();
        if (a.n && a.n.y > 0.5) dst.y += 0.05; else dst.addScaledVector(d, -0.8);
        dst.y = Math.max(0, dst.y - (a.n && a.n.y > 0.5 ? 0 : 0.9));
        G.fx.sparkle(c.pts[1], 0.8, it.col.getHex(), 24); G.sfx('zap', c.pts[1], 0.8, 2);
        if (local) { It.moveChar(c, dst); c.vel.set(0, 0, 0); }
        G.fx.sparkle(dst.clone().setY(dst.y + 1), 0.8, it.col.getHex(), 24); mod(dst.clone().setY(dst.y + 0.5), null); break;
      }
      case 'medkit': if (local) G.chars.heal(c, 50); G.sfx('heal', c.pts[1], 0.8); if (mk !== 'none') { const t = G.chars.nearest(c.pos, 6, x => x !== c && !x.dead); mod(t ? t.pts[1] : c.pos.clone().setY(1), t); } break;
      case 'shield': if (local) c.st.shield = 8; G.sfx('heal', c.pts[1], 0.8, 0.5); if (mk !== 'none') mod(c.pts[1].clone().addScaledVector(d, 2), null); break;
      case 'spring': if (local) { c.vel.set(fx * 14, 17 * G.mods.jump, fz * 14); c.st.spring = 6; c.onGround = false; } G.sfx('jump', c.pos, 1, 0.5); G.fx.dust(c.pos, 6, 1); if (mk !== 'none') mod(c.pos.clone(), null); break;
      case 'cloak': if (local) c.st.invis = 10; G.fx.smoke(c.pts[1], 8, 1.2, 0x3c1f4f); G.sfx('whoosh', c.pts[1], 0.6); break;
      case 'drone': {
        const a = aimPoint(150); const p = a.p.clone();
        G.fx.ring(p.clone().setY(p.y + 0.1), 7, 0xff3030, 1.2); G.sfx('beep', p, 1.2);
        for (let i = 0; i < 6; i++) It.after(1.2 + i * 0.16, () => { const q = p.clone().add(new V((Math.random() - 0.5) * 8, 0, (Math.random() - 0.5) * 8)); G.fx.tracer(q.clone().setY(q.y + 50), q, 0xffd0a0, 0.15); G.fx.explode(q, 4, 55, c); if (mk !== 'none') mod(q, null); });
        break;
      }
      case 'decoy': It.deploy('decoy', c.pos.clone().add(new V(fx * 2, 0, fz * 2)), c, it, { t: 10 }); G.sfx('pop', c.pos, 0.8); break;
      case 'ragself': if (local) { G.chars.push(c, _v.set(fx * 9 + (Math.random() - 0.5) * 6, 11, fz * 9 + (Math.random() - 0.5) * 6), true, 2.5); c.pv[0].y += 6; c.pv[8].x += 5; } G.sfx('whoosh', c.pos, 0.8, 0.7); if (mk !== 'none') mod(c.pts[1].clone(), null); break;
      case 'giant': if (local) { c.st.grow = 12; c.st.shrink = 0; } G.fx.sparkle(c.pts[1], 1.2, 0xffd447, 30); G.sfx('good', c.pos, 0.6); if (mk !== 'none') mod(c.pos.clone().setY(1), null); break;
      case 'turret': It.deploy('turret', c.pos.clone().add(new V(fx * 1.6, 0, fz * 1.6)).setY(c.onGround ? c.pos.y : 0), c, it, { t: 25 }); G.sfx('click', c.pos, 1); break;
      case 'tramp': It.deploy('tramp', c.pos.clone().add(new V(fx * 2.4, 0, fz * 2.4)).setY(c.onGround ? c.pos.y : 0), c, it, { t: 60 }); G.sfx('click', c.pos, 1); break;
      case 'mega': {
        G.sfx('alarm', c.pts[0], 1.2); G.fx.ring(c.pts[1].clone().addScaledVector(d, 3), 8, 0xffffff, 0.4);
        for (let k = 0; k < 20; k++) G.fx.N.spawn(c.pts[6].x, c.pts[6].y, c.pts[6].z, d.x * 20 + (Math.random() - 0.5) * 8, d.y * 20 + (Math.random() - 0.5) * 8, d.z * 20 + (Math.random() - 0.5) * 8, new THREE.Color(0xeeeeee), 0.3, 0.5, 0, 2, 2, 0.35);
        for (const t of G.chars.list) {
          if (t === c || t.removed || t.kind === 'remote') continue;
          _v.subVectors(t.pts[1], c.pts[1]); const dist = _v.length(); if (dist > 14 || _v.dot(d) / dist < 0.7) continue;
          const k = 1 - dist / 14; G.chars.damage(t, 4, c); G.chars.push(t, _v2.copy(d).multiplyScalar(18 * k).setY(6 * k), true, 1.8); if (mk !== 'none') mod(t.pts[1], t);
        }
        G.phys.impulse(c.pts[1].clone().addScaledVector(d, 5), 9, 14, 3); break;
      }
    }
    return true;
  };

  // ---------- local player use (called by main) ----------
  It.use = function (c, s, held, just, o, d, dt) {
    const it = ITEMS[s.id], b = it.b;
    if (s.rl > 0) return;
    const trigger = b.auto ? held : just;
    if (b.c === 'x' && (b.g === 'jetpack' || b.g === 'wingsuit' || b.g === 'magnet')) { if (held) { It.gadget(c, s, o, d, held, just, true, dt); if (G.net && (G.time - (s.netT || 0)) > 0.1) { s.netT = G.time; G.net.send({ t: 'use', i: s.id, o: arr(o), d: arr(d), h: 1, f: c.kind === 'bot' ? c.id : undefined }); } } return; }
    if (!trigger || s.cd > 0) return;
    if (b.proj === 'c4' && s.ammo <= 0 && !It.projs.some(q => q.type === 'c4' && q.owner === c)) { remove(c, s); return; }
    if (b.c === 't' && b.proj === 'c4' && It.detonateC4(c) > 0) { s.cd = 0.5; G.sfx('beep', c.pos, 0.8); if (G.net) G.net.send({ t: 'c4' }); if (s.ammo <= 0) remove(c, s); return; }
    if (b.c === 'g' && it.ammo && s.ammo <= 0 && !G.mods.infAmmo) { s.rl = 1.3; G.sfx('reload', c === G.player ? null : c.pos, 0.6); return; }
    const rate = it.rate * (b.c === 'g' ? G.mods.fireRate : 1);
    s.cd = 1 / rate;
    const seed = (Math.random() * 1e9) | 0;
    if (b.c === 'x') { const used = It.gadget(c, s, o, d, held, just, true, dt); if (!used) return; if (it.ammo) { s.ammo--; if (s.ammo <= 0) remove(c, s); } }
    else {
      It.fire(c, s.id, o, d, seed, true);
      if (it.ammo && !(b.c === 'g' && G.mods.infAmmo)) { s.ammo--; if (s.ammo <= 0) { if (b.c === 'g') s.rl = 1.3; else if (b.proj !== 'c4') remove(c, s); } }
    }
    if (G.net) G.net.send({ t: 'use', i: s.id, o: arr(o), d: arr(d), s: seed, f: c.kind === 'bot' ? c.id : undefined });
  };
  const arr = v => [+v.x.toFixed(2), +v.y.toFixed(2), +v.z.toFixed(2)];
  function remove(c, s) { const i = c.inv.indexOf(s); if (i >= 0) { c.inv.splice(i, 1); if (c.sel >= c.inv.length) c.sel = Math.max(0, c.inv.length - 1); } }
  It.removeSlot = remove;
  It.tickSlots = function (c, dt) {
    G.gear.tick(c, dt);
    for (const s of c.inv) {
      if (s.cd > 0) s.cd -= dt;
      for (let i = 0; i < s.sp.length; i++) if (s.sp[i] > 0) s.sp[i] -= dt;
      if (s.rl > 0) { s.rl -= dt; if (s.rl <= 0) { s.ammo = ITEMS[s.id].ammo; G.sfx('reload', c === G.player ? null : c.pos, 0.4); } }
      if (ITEMS[s.id].b.g === 'jetpack' && s.fuel < 1) s.fuel = Math.min(1, s.fuel + dt * (c.onGround ? 0.3 : 0.06));
    }
    if (c.grapple) {
      c.grapple.t -= dt; _v.subVectors(c.grapple.p, c.pts[1]); const dist = _v.length();
      if (c.grapple.t <= 0 || dist < 1.5 || c.rag) c.grapple = null;
      else { c.vel.addScaledVector(_v.normalize(), 60 * dt); const sp = c.vel.length(); if (sp > 30) c.vel.multiplyScalar(30 / sp); c.onGround = false; G.fx.tracer(c.pts[6], c.grapple.p, 0xbbbbbb, 0.03); }
    }
  };
  It.remoteUse = function (c, msg) {
    const it = ITEMS[msg.i]; if (!it || (msg.w && !G.gear.slotOf(msg.i))) return;
    const o = new V(msg.o[0], msg.o[1], msg.o[2]), d = new V(msg.d[0], msg.d[1], msg.d[2]).normalize();
    if (!msg.w) c.held = msg.i; // worn things leave the hands alone
    if (msg.x != null) { It.special(c, it, msg.x | 0, o, d, msg.s | 0, false); return; }
    if (it.b.c === 'x') { const s = { id: msg.i, fuel: 1, modT: 0 }; It.gadget(c, s, o, d, !!msg.h, !msg.h, false, 0.1); }
    else It.fire(c, msg.i, o, d, msg.s || 1, false);
  };

  // ---------- for arsenal.js, specials.js and itemlook.js ----------
  It.GF = {}; It.PX = {}; It.PU = {}; It.PD = {}; It.GX = {}; It.DU = {}; It.DB = {}; It.EF = {}; // gun fire, projectile hit / update / end, gadgets, deployables, effects
  It.x = { hitChar, hitWorld, homing, hitscan, shot, meleeHit, blower, detonate, has, arr, PDEF, EFX, EN, BYR, COL, rc: _rc };

  // ---------- NPC shooting ----------
  const NPCIT = { dmg: 7, kb: 2, b: { rng: 80 }, m: { k: 'none' }, col: new THREE.Color(0xff6040), extra: [] };
  It.npcShoot = function (c, t) {
    const o = c.pts[6].clone(); _v.subVectors(t.pts[1], o); const dist = _v.length();
    const sp = (c.T.spread || 0.04) * (1 + dist / 25);
    const d = _v.divideScalar(dist).clone(); d.x += (Math.random() - 0.5) * sp * 2; d.y += (Math.random() - 0.5) * sp * 2; d.z += (Math.random() - 0.5) * sp * 2; d.normalize();
    NPCIT.dmg = c.T.dmg || 7;
    G.sfx(c.team === 'ally' ? 'shot' : 'laser', o, 0.7, c.team === 'ally' ? 1.1 : 1.6);
    G.fx.muzzle(o.addScaledVector(d, 0.5), d, c.team === 'ally' ? 0xffc46b : 0xff5040);
    G.world.raycast(o, d, 90, _rc); let endT = _rc.t;
    const h = G.chars.rayChars(o, d, endT, c, _hc);
    let end;
    if (h && !(c.team === 'enemy' && h.c.team === 'enemy')) { endT = h.t; end = o.clone().addScaledVector(d, endT); hitChar(c, NPCIT, h.c, end, d, h.part); }
    else end = o.clone().addScaledVector(d, endT);
    G.fx.tracer(o, end, c.team === 'ally' ? 0xffe2a8 : 0xff6040, 0.08);
  };
})(window.G);
