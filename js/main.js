'use strict';
(function (G) {
  const V = THREE.Vector3;
  const Gm = G.game = { state: 'menu', score: 0, found: new Set(), camYaw: 0, camPitch: -0.12, dist: 4.6, name: 'Survivor', colors: [0xe0ac8a, 0x1f6fff, 0x333333, 0x222222], recoilV: 0, nearPk: null, deadT: 0 };
  G.state = 'menu';
  const _rc = {}, _v = new V(), _v2 = new V(), camT = new V(), camDir = new V(), camRight = new V(), aimPt = new V();
  const SKINS = [0xe0ac8a, 0xc68e6a, 0x8d5a3b, 0xf0d0b0, 0x6b4430];

  try {
    const f = JSON.parse(G.store.get('wce_found') || '[]'); for (const i of f) Gm.found.add(i);
    const s = JSON.parse(G.store.get('wce_seen') || '[]'); Gm._seen = s;
  } catch (e) { }
  Gm.fp = G.store.get('wce_fp') === '1';
  let saveT = 0;
  Gm.discover = id => { if (!Gm.found.has(id)) { Gm.found.add(id); saveT = 1; } };
  Gm.saveSeen = now => { saveT = 1; if (now) persist(); };
  function persist() { G.store.set('wce_found', JSON.stringify([...Gm.found])); G.store.set('wce_seen', JSON.stringify([...G.chaos.seen])); }
  Gm.addScore = n => { Gm.score += n * Math.max(1, G.chaos.active.length); };

  function buildWorld(seed) {
    G.bots.reset(); G.chaos.reset(); G.items.clear(); G.chars.clear(); G.phys.clear(); G.life.clear();
    G.world.build(seed); G.home.onBuild();
    const rng = G.mulberry(seed + 7);
    for (let i = 0; i < (G.quality > 0 ? 20 : 8); i++) G.chars.spawn('civilian', G.world.randomStreet(rng));
    G.phys.seedTraffic();
  }

  // lets the browser draw the loading screen; the timer is for tabs in the background, which get no frames
  const paint = () => new Promise(r => { let d = 0; const f = () => { if (!d) { d = 1; r(); } }; requestAnimationFrame(() => setTimeout(f, 0)); setTimeout(f, 120); });
  async function boot() {
    const step = async (k, text, fn) => { LOAD.set(k, text); await paint(); fn(); };
    await step(0.48, 'Starting the engine', () => { G.initRenderer(); if (G.soft) document.body.classList.add('still'); G.initInput(); });
    await step(0.55, 'Mixing concrete and brick', () => { G.world.initMats(); G.phys.init(); });
    await step(0.64, 'Teaching zombies to walk', () => { G.fx.init(); G.chars.initRender(); });
    await step(0.7, 'Forging ' + G.items.count + ' items', () => { G.items.initRender(); G.ui.init(); G.life.init(); if (Gm._seen) for (const i of Gm._seen) G.chaos.seen.add(i); });
    await step(0.8, 'Building the city', () => buildWorld((Math.random() * 1e9) | 0));
    await step(0.92, 'Turning on the lights', () => { addEventListener('keydown', onKey); last = performance.now(); loop(last); G.warmUp(); }); // the first picture takes longest
    LOAD.set(1, 'Ready'); await paint(); LOAD.hide();
  }

  Gm.start = function (mode, name, col, code) {
    if (Gm.state !== 'menu' || Gm.starting) return;
    Gm.name = name; Gm.colors = [G.pick(SKINS), col, G.pick([0x2f3542, 0x3b3b3b, 0x4a3b2a, 0x1e2a3a, 0x5a5a5a]), G.pick([0x1c120c, 0x3b2414, 0x6a4a2a, 0xc9a15a, 0x111111])];
    if (mode === 'solo') { begin(); return; }
    Gm.starting = true; G.ui.mstat('Finding the city…'); LOAD.wait('Finding the city'); G.net.play();
  };
  // Called when we reach the shared city (w describes it), or with nothing to carry on in our own copy of it
  Gm.enterCity = function (w, offline) {
    const playing = Gm.state === 'play'; Gm.starting = false; LOAD.hide();
    if (w && w.seed !== G.world.seed) { // a different city: move there with everything we carry
      const p = G.player, sc = Gm.score, hs = p && G.home.keepsake(); G.net.info.clear(); G.player = null;
      buildWorld(w.seed | 0); begin(playing);
      if (p) { G.player.inv = p.inv; G.player.worn = p.worn; G.player.sel = p.sel; Gm.score = sc; G.home.unpack(hs); G.ui.death(false); G.ui.feed('Found the others. You are in their city now.'); }
    } else if (!playing) begin();
    if (w) G.net.applyWelcome(w);
    if (!playing) G.ui.feed(w ? 'You joined ' + (n => n + (n === 1 ? ' other player' : ' other players'))(w.players.filter(p => !p.bot && p.id !== G.net.myId).length) : offline ? 'No connection. Others appear as soon as you are online.' : G.arena ? 'Nobody else is here yet. Whoever comes into your room appears in this city.' : 'Nobody else is here yet. Everyone who presses Play lands in this city.');
    G.ui.room();
  };
  function begin(moved) {
    const pos = G.world.randomStreet();
    const p = G.player = G.chars.create({ id: G.net.mode === 'solo' ? 'local' : G.net.myId, kind: 'player', team: 'player', name: Gm.name, pos, hp: G.chars.HP, speed: 12, colors: { skin: Gm.colors[0], shirt: Gm.colors[1], pants: Gm.colors[2], hair: Gm.colors[3], eye: 0x101010 } });
    p.sel = 0; p.spawnProt = 3; if (!moved) G.save.restore(p);
    Gm.camYaw = Math.random() * 6.28; p.yaw = Gm.camYaw;
    Gm.state = 'play'; G.state = 'play';
    G.chaos.timer = 20;
    G.ui.hideMenu(); if (moved) return;
    G.ui.chat('Tip', G.isMobile ? 'Left thumb moves, right thumb looks. Chaos hits every 30 seconds and stacks up.' : G.input.free ? 'Move the mouse to look around. Keep it at the left or right edge to go on turning. Chaos hits every 30 seconds and stacks up. Press I for the item index.' : 'Click to aim with the mouse. Chaos hits every 30 seconds and stacks up. Press I for the item index.', '#ffd166');
    G.ui.chat('Tip', 'Players with a BOT tag read the chat. Try: team up, follow me, attack Rex, dance.', '#ffd166');
    G.ui.chat('Tip', (G.isMobile ? 'Tap HOUSE' : 'Press M') + ' inside an empty building to make it your house. Sell loot at the old shop, the $ on the map. If you die, you drop everything.', '#ffd166');
    G.ui.chat('Tip', 'Jetpacks, boots, coats and helmets can be worn: ' + (G.isMobile ? 'tap WEAR while you hold one. GEAR shows' : 'press P while you hold one. P also shows') + ' what you wear. Your progress is saved by itself.', '#ffd166');
    G.ui.chat('Tip', G.isMobile ? 'Tap USE next to any car to drive it, and VIEW for first person. Rockets, C4 and cars smash through walls.' : 'Press E next to any car to drive it and C for first person. Rockets, C4, the sledgehammer and cars smash through walls.', '#ffd166');
  }
  Gm.onDeath = function (src) {
    Gm.deadT = 0; const lost = G.home.die(G.player);
    let who = 'the city';
    if (src) who = src.kind === 'remote' || src.kind === 'bot' ? src.name : src.name || ({ zombie: 'a zombie', runner: 'a sprinter', brute: 'a brute', ghost: 'a ghost', goblin: 'a goblin', titan: 'the Titan', robot: 'a robot', clone: 'your evil twin', ally: 'friendly fire', decoy: 'a decoy' }[src.type] || 'something');
    G.ui.death(true, 'Wrecked by ' + who + '.' + lost + ' Respawning…');
    if (G.net.online()) G.net.send({ t: 'kill', k: src && (src.kind === 'remote' || src.kind === 'bot') ? src.id : '' });
    if (src && (src.kind === 'remote' || src.kind === 'bot')) G.ui.feed(src.name + ' wrecked you');
    if (src && src.kind === 'bot') G.bots.gloat(src, G.player);
  };
  function respawn() {
    const p = G.player;
    if (p.car) G.phys.exitCar(p);
    p.dead = false; p.hp = p.maxHp; p.rag = false; p.heldBy = null; p.hold = null; p.blend = 0; p.act = null; p.emote = -1;
    for (const k in p.st) p.st[k] = 0;
    const bed = G.home.spawn(); G.items.moveChar(p, bed || G.world.randomStreet()); p.pos.y = 0; p.vel.set(0, 0, 0);
    G.chars.setPoseNow(p);
    p.spawnProt = 5;
    if (!p.inv.length) { G.items.give(p, G.items.byName('Pistol')); p.sel = 0; }
    const c4 = G.items.byName('Remote C4'); if (p.inv.length < G.items.SLOTS && !p.inv.some(s => s.id === c4)) G.items.give(p, c4); // everyone can always wreck something
    G.ui.death(false);
    G.fx.sparkle(p.pts[1], 1, 0xffffff, 20);
  }
  Gm.emote = i => { if (G.player && !G.player.dead) { const p = G.player; if (p.emote === i) p.emote = -1; else G.chars.startEmote(p, i); } }; // pick the same one again to stop
  Gm.doAct = k => { const p = G.player; if (!p || p.dead || p.rag || p.climb) return; p.yaw = Gm.camYaw; G.chars.act(p, k); };
  Gm.toggleView = () => { Gm.fp = !Gm.fp; G.store.set('wce_fp', Gm.fp ? '1' : '0'); G.ui.feed(Gm.fp ? 'First person view' : 'Third person view'); };
  Gm.sendChat = t => { t = G.safe.text(t); G.ui.chat(Gm.name, t, '#' + G.player.col[1].getHexString()); G.net.chat(t); G.sfx('chat', null, 0.5); };
  Gm.gift = id => { const p = G.player; if (p) G.world.tossPickup(id, p.pos.clone().add(new V(Math.sin(p.yaw) * 0.6, 1, Math.cos(p.yaw) * 0.6)), p.yaw, 1.6); };
  Gm.recoil = a => { Gm.recoilV += a; };

  function onKey(e) {
    if (G.input.typing) return;
    if (Gm.state !== 'play') return;
    const c = e.code;
    if (c === 'Escape') { G.ui.closePanels(); return; }
    if (c === 'KeyT' || c === 'Enter') { e.preventDefault(); G.ui.chatOpen(); return; }
    if (c === 'KeyB') G.ui.toggle('pemote');
    if (c === 'KeyV') G.ui.toggle('pact');
    if (c === 'KeyC') Gm.toggleView();
    if (c === 'KeyM') G.home.menu();
    if (c === 'KeyP') G.gear.key();
    if (c === 'KeyO') G.tp.menu();
    if (c === 'KeyJ' || c === 'KeyK') G.tp.say(c === 'KeyJ'); // answer a teleport request
    if (c === 'KeyI' || c === 'Tab') G.ui.toggle('pcodex');
  }

  // ---------- player ----------
  function aim(p) {
    const cam = G.camera;
    const hit = G.world.raycast(cam.position, camDir, 400, _rc); let t = _rc.t;
    const h = G.chars.rayChars(cam.position, camDir, t, p); if (h) t = h.t;
    const minT = Gm.fpOn ? 0.3 : cam.position.distanceTo(camT) + 0.6;
    if (t < minT) t = minT + 4;
    aimPt.copy(cam.position).addScaledVector(camDir, t);
    return hit;
  }
  function playerControl(dt) {
    const p = G.player, I = G.input, K = I.keys;
    G.items.tickSlots(p, dt);
    if (p.car) { // at the wheel
      const b = p.car, busy = I.typing || G.ui.anyPanel(); let f = 0, s = 0; if (!busy) { if (K.KeyW || K.ArrowUp) f += 1; if (K.KeyS || K.ArrowDown) f -= 1; if (K.KeyA || K.ArrowLeft) s += 1; if (K.KeyD || K.ArrowRight) s -= 1; }
      b.inp.f = G.clamp(f - I.joy.y, -1, 1); b.inp.s = G.clamp(s - I.joy.x, -1, 1); b.inp.hb = (!busy && !!K.Space) || I.tJump; p.wish.set(0, 0, 0); p.held = null; Gm.nearPk = null; Gm.nearCar = null;
      if (I.fireJust || (!busy && I.just('KeyH'))) G.sfx('horn', b.pos, 1);
      if (!busy && (I.just('KeyE') || I.just('KeyF'))) { G.phys.exitCar(p); return; }
      for (const c of G.chars.list) if (c.kind === 'remote' && !c.dead && !c.carNet && Math.abs(b.vf || 0) > 6 && c.pos.distanceTo(b.pos) < 2.6 && !(c.ranT > G.time)) { c.ranT = G.time + 1; G.net.send({ t: 'hit', to: c.id, k: 'car', yaw: p.yaw }); }
      return;
    }
    if (p.dead) { Gm.deadT += dt; p.wish.set(0, 0, 0); if (Gm.deadT > 4) respawn(); return; }
    const busy = I.typing || G.ui.anyPanel();
    let fx = 0, fz = 0;
    if (!busy) { if (K.KeyW || K.ArrowUp) fz += 1; if (K.KeyS || K.ArrowDown) fz -= 1; if (K.KeyA || K.ArrowLeft) fx += 1; if (K.KeyD || K.ArrowRight) fx -= 1; }
    fx -= I.joy.x; fz -= I.joy.y;
    const len = Math.hypot(fx, fz); if (len > 1) { fx /= len; fz /= len; }
    const cy = Math.cos(Gm.camYaw), sy = Math.sin(Gm.camYaw), kx = fx, kz = fz;
    p.wish.set(sy * fz + cy * fx, 0, cy * fz - sy * fx);
    // ladders: walk into one to grab it. The key held at that moment keeps climbing the same way until released, then W is up and S is down.
    const ld = Gm.nearLad = p.climb || p.rag || p.grabT > G.time ? null : G.world.nearLadder(p.pos);
    if (ld) {
      const into = -(p.wish.x * ld.nx + p.wish.z * ld.nz), lat = Math.abs((p.pos.x - ld.x) * ld.nz - (p.pos.z - ld.z) * ld.nx), out = (p.pos.x - ld.x) * ld.nx + (p.pos.z - ld.z) * ld.nz, use = !busy && I.just('KeyE') && !G.world.nearestPickup(_v.copy(p.pos).setY(p.pos.y + 0.6), 2.3);
      if (use || (lat < 0.48 && (ld.at ? into < -0.6 && out > -0.5 : into > 0.6 && out < 0.8))) { if (use) I.pressed.delete('KeyE'); G.chars.grab(p, ld, !!ld.at); p.latch = use ? null : { x: kx, z: kz, d: ld.at ? -1 : 1 }; }
    }
    if (p.climb) { if (p.latch && kx * p.latch.x + kz * p.latch.z < 0.3) p.latch = null; p.climbV = p.latch ? p.latch.d * Math.min(1, len) : G.clamp(kz, -1, 1); }
    p.wantSpeed = Math.min(1, len); // always at full speed, there is no sprint
    p.jumpHeld = (!busy && !!K.Space) || I.tJump;
    p.wantJump = (!busy && I.just('Space')) || I.tJumpJust;
    if (p.heldBy && p.wantJump) { p.struggle = (p.struggle || 0) + 1; if (p.struggle >= 7) { p.heldBy = null; p.struggle = 0; p.ragMin = 0.3; p.ragT = 0; G.ui.feed('You broke free'); } }
    // you can emote on the run; only moves that need the legs stop when you walk. Jumping or attacking ends any of them.
    if (p.emote >= 0 && (p.wantJump || I.fireJust || I.aim || (len > 0.1 && G.chars.emoteOpt(p.emote).full))) p.emote = -1;
    const pal = p.act && G.chars.ACTS[p.act.k].pal, mate = p.act && p.act.to && !p.act.to.removed ? p.act.to : null;
    const cur = p.inv[p.sel]; p.held = cur && !p.climb && !pal && p.emote < 0 ? cur.id : null; // hands free
    const it = cur ? G.items.ITEMS[cur.id] : null;
    const aiming = p.emote < 0 && !!(it && (it.b.c === 'g' || it.b.g === 'grapple' || it.b.g === 'teleport' || it.b.g === 'drone')) || I.fire || I.aim || !!p.hold || p.spT > G.time;
    if (!p.rag && !p.climb) {
      if (mate) { if (!pal) p.yaw = Math.atan2(mate.pos.x - p.pos.x, mate.pos.z - p.pos.z); /* with a partner chars.js turns us */ }
      else if (aiming || p.act || (Gm.fp && p.emote < 0)) p.yaw = Gm.camYaw;
      else if (len > 0.1) { const ty = Math.atan2(p.wish.x, p.wish.z); let d = ty - p.yaw; while (d > Math.PI) d -= 6.283; while (d < -Math.PI) d += 6.283; p.yaw += d * Math.min(1, dt * 12); }
    }
    p.pitch = Gm.camPitch;
    // item use
    if (cur && !busy && !p.rag && !p.climb) {
      aim(p);
      let o, d;
      if (it.b.c === 'x') { o = _v.copy(G.camera.position).addScaledVector(camDir, G.camera.position.distanceTo(camT)); d = _v2.copy(camDir); }
      else { const ph = Gm.fpOn && p._vm > 0.3 ? p._fp[6] : p.pts[6]; o = _v.copy(ph); if (Gm.fpOn && aimPt.distanceTo(G.camera.position) < 1.1) o.copy(G.camera.position); /* hugging a wall: the hand could be on its far side */ d = _v2.subVectors(aimPt, o).normalize(); if (it.b.c === 'm') d.copy(camDir); }
      if (!pal) G.items.use(p, cur, I.fire, I.fireJust, o, d, dt);
      for (let i = 0; i < it.sp.length; i++) if (!pal && I.just(G.items.KEYS[i][0])) { if (!p.act) p.yaw = Gm.camYaw; G.items.useSpecial(p, cur, i, o, d); }
      if (cur.ammo !== undefined) Gm.discover(cur.id);
    }
    if (!busy) {
      const pe = !document.getElementById('pemote').hidden;
      for (let i = 1; i <= 10; i++) if (I.just('Digit' + i % 10)) { if (pe) { Gm.emote(i - 1); G.ui.closePanels(); } else if (p.inv[i - 1]) p.sel = i - 1; }
      if (I.wheel && p.inv.length) p.sel = (p.sel + Math.sign(I.wheel) + p.inv.length) % p.inv.length;
      if (I.just('KeyQ') && cur) { G.home.toss(p, cur, 3); G.items.removeSlot(p, cur); }
      if (I.just('KeyR') && cur && it.b.c === 'g' && it.ammo && cur.ammo < it.ammo && cur.rl <= 0) { cur.rl = 1.3; G.sfx('reload', null, 0.6); }
      if (I.just('KeyF')) Gm.doAct('kick');
      if (I.just('KeyG')) Gm.doAct('push');
      if (I.just('KeyH')) Gm.doAct('hold');
    }
    if (p.sel >= p.inv.length) p.sel = Math.max(0, p.inv.length - 1);
    if (!busy && I.just('KeyE') && G.home.use()) I.pressed.delete('KeyE');
    Gm.nearPk = p.dead ? null : G.world.nearestPickup(_v.copy(p.pos).setY(p.pos.y + 0.6), 2.3 * Math.max(1, p.scale));
    Gm.nearCar = !p.dead && !p.rag && !p.climb && !Gm.nearPk ? G.phys.nearCar(p) : null;
    if (I.just('KeyE') && Gm.nearCar) { G.phys.enterCar(p, Gm.nearCar); Gm.lookT = 0; }
    else if (I.just('KeyE') && Gm.nearPk) {
      const pk = Gm.nearPk; pk.act = false; G.home.took(pk, true); G.look.grab(pk, p);
      const am = pk.am, slot = G.items.give(p, pk.item); p.sel = slot; if (am != null && G.items.ITEMS[pk.item].ammo) p.inv[slot].ammo = Math.min(am, G.items.ITEMS[pk.item].ammo); Gm.discover(pk.item);
      const itp = G.items.ITEMS[pk.item];
      G.sfx('pick', null, 0.7); G.fx.sparkle(pk.p, 0.5, G.items.RAR[itp.rar].c, 10);
      G.ui.feed('Picked up ' + itp.name);
      if (itp.sp.length && !Gm.spTold) { Gm.spTold = true; G.ui.feed(G.isMobile ? 'It has special attacks: the round buttons with their names' : 'It has special attacks: press ' + G.items.KEYS.slice(0, itp.sp.length).map(k => k[1]).join(', ')); }
    }
  }

  // ---------- camera ----------
  const cocks = [null, null]; let cock = null; const eye = new V(), core = new V();
  // cabin for driving in first person: floor, dashboard, steering wheel, pillars and roof edge
  function cockpit(car) {
    const suv = car.ty ? 1 : 0; let c = cocks[suv];
    if (!c) {
      c = cocks[suv] = new THREE.Group(); const mk = (col, r) => new THREE.MeshStandardMaterial({ color: col, roughness: r }), mat = mk(0x202226, 0.8), pm = mk(0x0c0d0f, 0.6), box = new THREE.BoxGeometry(1, 1, 1);
      const bx = (x, y, z, sx, sy, sz, m, rx, par) => { const q = new THREE.Mesh(box, m || mat); q.position.set(x, y, z); q.scale.set(sx, sy, sz); q.rotation.x = rx || 0; (par || c).add(q); return q; };
      const bar = (a, b, t) => { const q = new THREE.Mesh(box, pm); q.position.addVectors(a, b).multiplyScalar(0.5); q.scale.set(t, t, a.distanceTo(b)); q.lookAt(b); c.add(q); };
      const d = suv ? 0.31 : 0.26, rf = suv ? 0.84 : 0.66, zf = suv ? 0.2 : 0.1;
      bx(0, d + 0.015, -0.35, 1.62, 0.03, 1.9, pm); bx(0, d + 0.05, 0.76, 1.6, 0.09, 0.42, mat, 0.1); bx(0.36, d + 0.1, 0.68, 0.42, 0.07, 0.16, pm, -0.3); bx(-0.1, d + 0.1, 0.6, 0.26, 0.1, 0.03, mk(0x27465a, 0.2), -0.3);
      for (const s of [-1, 1]) { bar(new V(s * 0.8, d, 0.98), new V(s * 0.62, rf, zf), 0.055); bar(new V(s * 0.82, d + 0.02, 0.95), new V(s * 0.82, d + 0.02, -1.1), 0.06); bar(new V(s * 0.63, rf, zf), new V(s * 0.63, rf, -0.9), 0.05); }
      bar(new V(-0.64, rf, zf), new V(0.64, rf, zf), 0.05); bx(0, rf - 0.05, zf - 0.02, 0.2, 0.055, 0.02, pm);
      const w = c.userData.w = new THREE.Group(); w.position.set(0.36, d + 0.1, 0.44); w.rotation.order = 'XYZ'; w.add(new THREE.Mesh(new THREE.TorusGeometry(0.15, 0.014, 8, 28), pm)); bx(0, 0, 0, 0.28, 0.03, 0.015, pm, 0, w); bx(0, -0.07, 0, 0.03, 0.14, 0.015, pm, 0, w); c.add(w);
      G.scene.add(c);
    }
    cock = c; c.visible = true; c.position.copy(car.pos); c.quaternion.copy(car.q); c.userData.w.rotation.set(0.4, 0, -(car.steer || 0) * 3.2);
  }
  function updateCamera(dt) {
    const cam = G.camera, I = G.input, m = G.mods;
    Gm.fpOn = false; if (cock) cock.visible = false;
    if (Gm.state !== 'play') {
      const t = performance.now() / 1000 * 0.04, R = G.world.half * 1.25;
      cam.position.set(Math.sin(t) * R, 85, Math.cos(t) * R); cam.lookAt(0, 0, 0); camT.set(0, 0, 0); G.camTarget = camT;
      return;
    }
    const p = G.player;
    const sens = G.isMobile ? 0.0042 : 0.0022;
    if (I.edge) I.edge(dt);
    if (!I.typing) { Gm.camYaw -= I.mdx * sens; Gm.camPitch -= I.mdy * sens; }
    Gm.camPitch += Gm.recoilV; Gm.recoilV *= Math.max(0, 1 - dt * 20); if (Gm.recoilV < 1e-4) Gm.recoilV = 0;
    Gm.camPitch = G.clamp(Gm.camPitch, -1.25, 1.2);
    const s = p.scale, car = p.car, em = p.emote >= 0 && !car ? G.chars.emoteOpt(p.emote) : null, fp = Gm.fpOn = !!Gm.fp && !p.dead && !(em && (em.full || em.dance)); // step out of your head to watch yourself dance
    if (fp && car) { const cy = G.phys.yawOf(car); if (Gm.carYaw != null) { let d = cy - Gm.carYaw; while (d > Math.PI) d -= 6.28319; while (d < -Math.PI) d += 6.28319; Gm.camYaw += d; } Gm.carYaw = cy; } else Gm.carYaw = null; // the view turns with the car
    if (car) { // the camera settles in behind the car when you are not looking around
      if (Math.abs(I.mdx) + Math.abs(I.mdy) > 1) Gm.lookT = 1.6; Gm.lookT = (Gm.lookT || 0) - dt;
      if (Gm.lookT <= 0 && Math.abs(car.vf || 0) > 3) { let d = G.phys.yawOf(car) + (car.vf < -3 ? Math.PI : 0) - Gm.camYaw; while (d > Math.PI) d -= 6.28319; while (d < -Math.PI) d += 6.28319; Gm.camYaw += d * (1 - Math.exp(-3.2 * dt)); Gm.camPitch = G.damp(Gm.camPitch, fp ? -0.04 : -0.16, 2, dt); }
    }
    const tgt = car ? _v.set(car.pos.x, car.pos.y + 1.15, car.pos.z) : p.rag ? _v.copy(p.pts[1]).setY(p.pts[1].y + 0.4) : _v.set(p.pos.x, p.pos.y + 1.6 * s, p.pos.z);
    if (camT.distanceToSquared(tgt) > 400) camT.copy(tgt); else camT.lerp(tgt, 1 - Math.exp(-18 * dt));
    const cur = p.inv[p.sel], it = cur ? G.items.ITEMS[cur.id] : null;
    const zoom = I.aim && it && it.b.zoom;
    const want = (zoom ? 1.4 : I.aim ? 2.4 : 4.4) * Math.max(0.55, Math.sqrt(s)) + (p.rag ? 1 : 0) + (car ? 2.6 + Math.abs(car.vf || 0) * 0.05 : 0);
    Gm.dist = G.damp(Gm.dist, want, 10, dt);
    const y = Gm.camYaw + (m.drunk ? Math.sin(G.time * 0.9) * 0.08 * m.drunk : 0), pi = Gm.camPitch;
    camDir.set(Math.sin(y) * Math.cos(pi), Math.sin(pi), Math.cos(y) * Math.cos(pi));
    camRight.set(-Math.cos(y), 0, Math.sin(y));
    const side = (Gm.side = G.damp(Gm.side == null ? 0.55 : Gm.side, car ? 0 : 0.55, 5, dt)) * Math.max(0.6, s);
    _v2.copy(camT).addScaledVector(camRight, side);
    let desired;
    if (fp) {
      if (car) { eye.set(0.36, car.ty ? 0.68 : 0.54, -0.1).applyQuaternion(car.q).add(car.pos); cockpit(car); }
      else {
        eye.copy(p.pts[0]); eye.y += 0.03 * s; eye.x += Math.sin(y) * 0.1 * s; eye.z += Math.cos(y) * 0.1 * s;
        // kerbs and stairs lift the view gently
        const dy = p.pos.y - (Gm.lastY || 0); Gm.lastY = p.pos.y; if (p.onGround && !p.climb && !p.rag && Math.abs(dy) > 0.1 && Math.abs(dy) < 0.8) Gm.stepY = (Gm.stepY || 0) - dy; Gm.stepY = G.damp(Gm.stepY || 0, 0, 14, dt); eye.y += Gm.stepY;
        // never look through a wall the head leans into
        if (p.rag) core.copy(p.pts[1]); else core.set(p.pos.x, eye.y, p.pos.z);
        _v.subVectors(eye, core); const l = _v.length(); if (l > 1e-3) { _v.divideScalar(l); if (G.world.raycast(core, _v, l + 0.16, _rc) && _rc.col !== 'ground') eye.copy(core).addScaledVector(_v, Math.max(0, _rc.t - 0.16)); }
        if (eye.y < 0.18 && G.mods.water < 0) eye.y = 0.18;
      }
      desired = eye; camT.copy(eye); Gm.dist = 0.4;
    } else {
    desired = new V().copy(_v2).addScaledVector(camDir, -Gm.dist);
    const dv = new V().subVectors(desired, camT); const dl = dv.length(); dv.divideScalar(dl || 1);
    if (G.world.raycast(camT, dv, dl + 0.3, _rc) && _rc.col !== 'ground') desired.copy(camT).addScaledVector(dv, Math.max(0.2, _rc.t - 0.3));
    if (desired.y < 0.25 && G.mods.water < 0) desired.y = 0.25;
    }
    cam.position.copy(desired);
    if (!fp && !p.rag && p.onGround && p.anim.spd > 3) cam.position.y += Math.sin(p.anim.phase * 2) * 0.018 * Math.min(1.5, p.anim.spd / 8);
    const tr = G.fx.trauma * G.fx.trauma + m.shake * 0.4;
    if (tr > 0) { cam.position.x += (Math.random() - 0.5) * tr * 0.8; cam.position.y += (Math.random() - 0.5) * tr * 0.8; cam.position.z += (Math.random() - 0.5) * tr * 0.8; }
    cam.rotation.set(pi + (tr > 0 ? (Math.random() - 0.5) * tr * 0.04 : 0), y + Math.PI, m.camRoll + (Gm.bank = G.damp(Gm.bank || 0, p.rag ? 0 : G.clamp((p.vel.x * camRight.x + p.vel.z * camRight.z) * -0.0028, -0.045, 0.045), 7, dt)) + (m.drunk ? Math.sin(G.time * 1.3) * 0.09 * m.drunk : 0));
    const fov = zoom ? 28 : I.aim ? 55 : (fp ? 76 : 70) + G.clamp((Math.hypot(p.vel.x, p.vel.z) - 5) * (car ? 0.75 : 1.1), 0, car ? 22 : 14) + (m.drunk ? Math.sin(G.time * 2) * 5 : 0);
    if (Math.abs(cam.fov - fov) > 0.05) { cam.fov = G.damp(cam.fov, fov, 10, dt); cam.updateProjectionMatrix(); G.fx.onResize(); }
    G.camTarget = camT;
  }

  // ---------- main loop ----------
  let last = performance.now(), lastCss = ''; let SKIP = G.isMobile ? 3 : 2, shadowSkip = SKIP, frame = 0;
  // When it is too slow, give up one thing at a time (drawn dots first, then effects) and take it back if that did not help,
  // for example because the battery saver only allows 30 pictures a second.
  let pT = 0, pN = 0, pWas = 0, pUndo = null, pHold = 3, pGood = 0, pNeed = 3;
  function tune(raw) {
    pT += Math.min(raw, 0.25); pN++; if (pT < 2) return;
    const avg = pT / pN, top = G.basePR, P = G.post; pT = pN = 0; if (pHold > 0) pHold--;
    if (pWas) { const helped = avg < pWas * 0.94; pWas = 0; if (!helped) { pUndo(); pHold = 15; return; } pNeed = Math.min(30, pNeed * 2); }
    if (avg > 1 / 50) {
      pGood = 0; if (pHold) return; const low = Math.min(top, P.on ? (avg > 1 / 30 ? 0.7 : 0.85) * (G.isMobile ? 1 : 0.85) : avg > 1 / 30 ? 1 : 1.2), pr = G.pr, lv = P.level;
      if (pr > low + 0.01) { pUndo = () => G.setPixelRatio(pr); G.setPixelRatio(Math.max(low, pr * 0.78)); } else if (P.on && lv > 0) { pUndo = () => { P.level = lv; }; P.level = lv > 2 ? 1 : 0; } else if (shadowSkip < 5) { pUndo = () => { shadowSkip = SKIP; }; shadowSkip = 5; } else return;
      pWas = avg;
    } else if (avg < 1 / 54 && ++pGood >= pNeed) { pGood = 0; if (shadowSkip > SKIP) shadowSkip = SKIP; else if (P.on && P.level < P.cap) P.level = P.level < 2 ? 2 : 3; else if (G.pr < top) G.setPixelRatio(Math.min(top, G.pr * 1.15)); }
  }
  let drawMs = 60, drew = 0, drawAt = 0;
  function loop(now) {
    requestAnimationFrame(loop);
    if (G.isMobile && now - last < 10) return; // 60 pictures a second are plenty on a 120 Hz phone and keep it cool
    if (drew) { drew = 0; drawMs = G.lerp(drawMs, Math.min(1000, now - last), 0.3); } // G.soft: how long the processor was busy with the last picture
    let dt = (now - last) / 1000; last = now; if (!G.soft) tune(dt);
    if (!(dt > 0)) dt = 0.016; dt = Math.min(dt, 0.05);
    G.rdt = dt; G.resetMods(); G.life.mods(G.mods); G.chaos.applyMods(G.mods);
    const m = G.mods, sdt = dt * m.timeScale;
    G.time += sdt;
    if (Gm.state === 'play') {
      playerControl(sdt);
      G.chars.update(sdt);
      G.items.update(sdt);
      G.phys.update(sdt);
      G.world.update(sdt);
      G.chaos.update(dt); G.survive.update(sdt);
      G.bots.update(sdt); G.home.update(sdt);
      G.net.update(dt); G.tp.update(dt); G.save.update(dt);
    } else {
      G.chars.update(sdt); G.phys.update(sdt); G.world.update(sdt);
    }
    G.life.update(sdt, dt); G.fx.update(sdt);
    updateCamera(dt); G.lookNow();
    G.updateEnv(dt);
    const css = m.css.trim();
    if (css !== lastCss) { lastCss = css; G.renderer.domElement.style.filter = css || 'none'; }
    // without a graphics chip the game goes on at full speed and draws when there is time for it, so that keys and touches get through
    const draw = !G.soft || (Gm.state === 'play' && now - drawAt > Math.max(80, drawMs * 2)); if (draw) {
    if (G.soft) { if (!drawAt) document.body.classList.remove('still'); drawAt = now; drew = 1; }
    G.chars.render(); G.phys.render(); G.items.render();
    const sm = G.renderer.shadowMap; sm.autoUpdate = false; if (frame++ % shadowSkip === 0) sm.needsUpdate = true; // shadows refresh every second or third frame
    G.world.cull();
    G.post.render();
    }
    if (Gm.state === 'play') G.ui.update(dt);
    if (saveT > 0) { saveT -= dt; if (saveT <= 0) persist(); }
    G.input.endFrame();
  }

  window.addEventListener('load', () => {
    boot().catch(e => { console.error(e); LOAD.fail('Could not start: ' + e.message + '. Your browser may not support WebGL.'); });
  });
})(window.G);
