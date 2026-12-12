'use strict';
(function (G) {
  const V = THREE.Vector3;
  const Gm = G.game = { state: 'menu', score: 0, found: new Set(), camYaw: 0, camPitch: -0.12, dist: 4.6, name: 'Survivor', colors: [0xe0ac8a, 0x1f6fff, 0x333333, 0x222222], recoilV: 0, nearPk: null, deadT: 0 };
  G.state = 'menu';
  const _rc = {}, _v = new V(), _v2 = new V(), camT = new V(), camDir = new V(), camRight = new V(), aimPt = new V();
  const SKINS = [0xe0ac8a, 0xc68e6a, 0x8d5a3b, 0xf0d0b0, 0x6b4430];

  try {
    const f = JSON.parse(localStorage.getItem('wce_found') || '[]'); for (const i of f) Gm.found.add(i);
    const s = JSON.parse(localStorage.getItem('wce_seen') || '[]'); Gm._seen = s;
  } catch (e) { }
  let saveT = 0;
  Gm.discover = id => { if (!Gm.found.has(id)) { Gm.found.add(id); saveT = 1; } };
  Gm.saveSeen = () => { saveT = 1; };
  function persist() { try { localStorage.setItem('wce_found', JSON.stringify([...Gm.found])); localStorage.setItem('wce_seen', JSON.stringify([...G.chaos.seen])); } catch (e) { } }
  Gm.addScore = n => { Gm.score += n * Math.max(1, G.chaos.active.length); };

  function buildWorld(seed) {
    G.chaos.reset(); G.items.clear(); G.chars.clear(); G.phys.clear(); G.life.clear();
    G.world.build(seed);
    const rng = G.mulberry(seed + 7);
    for (let i = 0; i < (G.quality > 0 ? 20 : 8); i++) G.chars.spawn('civilian', G.world.randomStreet(rng));
    G.phys.seedTraffic();
  }

  function boot() {
    G.initRenderer(); G.initInput();
    G.world.initMats(); G.phys.init(); G.fx.init(); G.chars.initRender(); G.items.initRender(); G.ui.init(); G.life.init();
    if (Gm._seen) for (const i of Gm._seen) G.chaos.seen.add(i);
    buildWorld((Math.random() * 1e9) | 0);
    addEventListener('keydown', onKey);
    requestAnimationFrame(loop);
  }

  Gm.start = function (mode, name, col, code) {
    if (Gm.state !== 'menu' || Gm.starting) return;
    Gm.name = name; Gm.colors = [G.pick(SKINS), col, G.pick([0x2f3542, 0x3b3b3b, 0x4a3b2a, 0x1e2a3a, 0x5a5a5a]), G.pick([0x1c120c, 0x3b2414, 0x6a4a2a, 0xc9a15a, 0x111111])];
    if (mode === 'solo') { begin(); return; }
    Gm.starting = true;
    if (mode === 'host') {
      G.ui.mstat('Creating a room…');
      G.net.host((err, c) => { Gm.starting = false; if (err) { G.ui.mstat('Could not create a room: ' + err); return; } begin(); G.ui.room(); G.ui.feed('Room code ' + c + '. Share it with friends.'); G.ui.chat('Room', 'Your room code is ' + c + '. Friends open this game and press Join game with that code.', '#ffd166'); });
    } else {
      G.ui.mstat('Joining room ' + code.toUpperCase() + '…');
      G.net.join(code, (err, w) => {
        Gm.starting = false;
        if (err) { G.ui.mstat(err); return; }
        if (w.seed !== G.world.seed) buildWorld(w.seed);
        begin(); G.net.applyWelcome(w); G.ui.room(); G.ui.feed('Joined room ' + G.net.code);
      });
    }
  };
  function begin() {
    const pos = G.world.randomStreet();
    const p = G.player = G.chars.create({ id: G.net.mode === 'solo' ? 'local' : G.net.myId, kind: 'player', team: 'player', name: Gm.name, pos, hp: 100, speed: 12, colors: { skin: Gm.colors[0], shirt: Gm.colors[1], pants: Gm.colors[2], hair: Gm.colors[3], eye: 0x101010 } });
    for (const id of [G.items.byName('Pistol'), G.items.byName('Baseball Bat'), G.items.byName('Medkit')]) { G.items.give(p, id); Gm.discover(id); }
    p.sel = 0; p.spawnProt = 3;
    Gm.camYaw = Math.random() * 6.28; p.yaw = Gm.camYaw;
    Gm.state = 'play'; G.state = 'play';
    G.chaos.timer = 20;
    G.ui.hideMenu();
    G.ui.chat('Tip', G.isMobile ? 'Left thumb moves, right thumb looks. Chaos hits every 30 seconds and stacks up.' : 'Click to aim with the mouse. Chaos hits every 30 seconds and stacks up. Press I for the item index.', '#ffd166');
  }
  Gm.onDeath = function (src) {
    Gm.deadT = 0;
    let who = 'the city';
    if (src) who = src.kind === 'remote' ? src.name : src.name || ({ zombie: 'a zombie', runner: 'a sprinter', brute: 'a brute', ghost: 'a ghost', goblin: 'a goblin', titan: 'the Titan', robot: 'a robot', clone: 'your evil twin', ally: 'friendly fire', decoy: 'a decoy' }[src.type] || 'something');
    G.ui.death(true, 'Wrecked by ' + who + '. Respawning…');
    if (G.net.online()) G.net.send({ t: 'kill', k: src && src.kind === 'remote' ? src.id : '' });
    if (src && src.kind === 'remote') G.ui.feed(src.name + ' wrecked you');
  };
  function respawn() {
    const p = G.player;
    if (p.car) G.phys.exitCar(p);
    p.dead = false; p.hp = p.maxHp; p.rag = false; p.heldBy = null; p.hold = null; p.blend = 0; p.act = null; p.emote = -1;
    for (const k in p.st) p.st[k] = 0;
    G.items.moveChar(p, G.world.randomStreet()); p.pos.y = 0; p.vel.set(0, 0, 0);
    G.chars.setPoseNow(p);
    p.spawnProt = 3;
    if (!p.inv.length) { G.items.give(p, G.items.byName('Pistol')); p.sel = 0; }
    G.ui.death(false);
    G.fx.sparkle(p.pts[1], 1, 0xffffff, 20);
  }
  Gm.emote = i => { if (G.player && !G.player.dead) G.chars.startEmote(G.player, i); };
  Gm.doAct = k => { const p = G.player; if (!p || p.dead || p.rag) return; p.yaw = Gm.camYaw; G.chars.act(p, k); };
  Gm.sendChat = t => { G.ui.chat(Gm.name, t, '#' + G.player.col[1].getHexString()); G.net.chat(t); G.sfx('chat', null, 0.5); };
  Gm.recoil = a => { Gm.recoilV += a; };

  function onKey(e) {
    if (G.input.typing) return;
    if (Gm.state !== 'play') return;
    const c = e.code;
    if (c === 'Escape') { G.ui.closePanels(); return; }
    if (c === 'KeyT' || c === 'Enter') { e.preventDefault(); G.ui.chatOpen(); return; }
    if (c === 'KeyB') G.ui.toggle('pemote');
    if (c === 'KeyV') G.ui.toggle('pact');
    if (c === 'KeyI' || c === 'Tab') G.ui.toggle('pcodex');
  }

  // ---------- player ----------
  function aim(p) {
    const cam = G.camera;
    const hit = G.world.raycast(cam.position, camDir, 400, _rc); let t = _rc.t;
    const h = G.chars.rayChars(cam.position, camDir, t, p); if (h) t = h.t;
    const minT = cam.position.distanceTo(camT) + 0.6;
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
    const cy = Math.cos(Gm.camYaw), sy = Math.sin(Gm.camYaw);
    p.wish.set(sy * fz + cy * fx, 0, cy * fz - sy * fx);
    p.wantSpeed = Math.min(1, len); // always at full speed, there is no sprint
    p.jumpHeld = (!busy && !!K.Space) || I.tJump;
    p.wantJump = (!busy && I.just('Space')) || I.tJumpJust;
    if (p.heldBy && p.wantJump) { p.struggle = (p.struggle || 0) + 1; if (p.struggle >= 7) { p.heldBy = null; p.struggle = 0; p.ragMin = 0.3; p.ragT = 0; G.ui.feed('You broke free'); } }
    if (len > 0.1 && p.emote >= 0) p.emote = -1;
    const cur = p.inv[p.sel]; p.held = cur ? cur.id : null;
    const it = cur ? G.items.ITEMS[cur.id] : null;
    const aiming = !!(it && (it.b.c === 'g' || it.b.g === 'grapple' || it.b.g === 'teleport' || it.b.g === 'drone')) || I.fire || I.aim || !!p.hold;
    if (!p.rag) {
      if (aiming || p.act) p.yaw = Gm.camYaw;
      else if (len > 0.1 && p.emote < 0) { const ty = Math.atan2(p.wish.x, p.wish.z); let d = ty - p.yaw; while (d > Math.PI) d -= 6.283; while (d < -Math.PI) d += 6.283; p.yaw += d * Math.min(1, dt * 12); }
    }
    p.pitch = Gm.camPitch;
    // item use
    if (cur && !busy && !p.rag) {
      aim(p);
      let o, d;
      if (it.b.c === 'x') { o = _v.copy(G.camera.position).addScaledVector(camDir, G.camera.position.distanceTo(camT)); d = _v2.copy(camDir); }
      else { o = _v.copy(p.pts[6]); d = _v2.subVectors(aimPt, o).normalize(); if (it.b.c === 'm') d.copy(camDir); }
      G.items.use(p, cur, I.fire, I.fireJust, o, d, dt);
      if (cur.ammo !== undefined) Gm.discover(cur.id);
    }
    if (!busy) {
      const pe = !document.getElementById('pemote').hidden;
      for (let i = 1; i <= 6; i++) if (I.just('Digit' + i)) { if (pe) { Gm.emote(i - 1); G.ui.closePanels(); } else if (p.inv[i - 1]) p.sel = i - 1; }
      if (I.wheel && p.inv.length) p.sel = (p.sel + Math.sign(I.wheel) + p.inv.length) % p.inv.length;
      if (I.just('KeyQ') && cur) { G.world.spawnPickup(cur.id, p.pos.clone().add(new V(Math.sin(p.yaw) * 1.2, 0.6, Math.cos(p.yaw) * 1.2))); G.items.removeSlot(p, cur); }
      if (I.just('KeyR') && cur && it.b.c === 'g' && it.ammo && cur.ammo < it.ammo && cur.rl <= 0) { cur.rl = 1.3; G.sfx('reload', null, 0.6); }
      if (I.just('KeyF')) Gm.doAct('kick');
      if (I.just('KeyG')) Gm.doAct('push');
      if (I.just('KeyH')) Gm.doAct('hold');
    }
    if (p.sel >= p.inv.length) p.sel = Math.max(0, p.inv.length - 1);
    Gm.nearPk = p.dead ? null : G.world.nearestPickup(_v.copy(p.pos).setY(p.pos.y + 0.6), 2.3 * Math.max(1, p.scale));
    Gm.nearCar = !p.dead && !p.rag && !Gm.nearPk ? G.phys.nearCar(p) : null;
    if (I.just('KeyE') && Gm.nearCar) { G.phys.enterCar(p, Gm.nearCar); Gm.lookT = 0; }
    else if (I.just('KeyE') && Gm.nearPk) {
      const pk = Gm.nearPk; pk.act = false;
      const slot = G.items.give(p, pk.item); p.sel = slot; Gm.discover(pk.item);
      const itp = G.items.ITEMS[pk.item];
      G.sfx('pick', null, 0.7); G.fx.sparkle(pk.p, 0.5, G.items.RAR[itp.rar].c, 10);
      G.ui.feed('Picked up ' + itp.name);
    }
  }

  // ---------- camera ----------
  function updateCamera(dt) {
    const cam = G.camera, I = G.input, m = G.mods;
    if (Gm.state !== 'play') {
      const t = performance.now() / 1000 * 0.04, R = G.world.half * 1.25;
      cam.position.set(Math.sin(t) * R, 85, Math.cos(t) * R); cam.lookAt(0, 0, 0); camT.set(0, 0, 0); G.camTarget = camT;
      return;
    }
    const p = G.player;
    const sens = G.isMobile ? 0.0042 : 0.0022;
    if (!I.typing) { Gm.camYaw -= I.mdx * sens; Gm.camPitch -= I.mdy * sens; }
    Gm.camPitch += Gm.recoilV; Gm.recoilV *= Math.max(0, 1 - dt * 20); if (Gm.recoilV < 1e-4) Gm.recoilV = 0;
    Gm.camPitch = G.clamp(Gm.camPitch, -1.25, 1.2);
    const s = p.scale, car = p.car;
    if (car) { // the camera settles in behind the car when you are not looking around
      if (Math.abs(I.mdx) + Math.abs(I.mdy) > 1) Gm.lookT = 1.6; Gm.lookT = (Gm.lookT || 0) - dt;
      if (Gm.lookT <= 0 && Math.abs(car.vf || 0) > 3) { let d = G.phys.yawOf(car) + (car.vf < -3 ? Math.PI : 0) - Gm.camYaw; while (d > Math.PI) d -= 6.28319; while (d < -Math.PI) d += 6.28319; Gm.camYaw += d * (1 - Math.exp(-3.2 * dt)); Gm.camPitch = G.damp(Gm.camPitch, -0.16, 2, dt); }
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
    const desired = new V().copy(_v2).addScaledVector(camDir, -Gm.dist);
    const dv = new V().subVectors(desired, camT); const dl = dv.length(); dv.divideScalar(dl || 1);
    if (G.world.raycast(camT, dv, dl + 0.3, _rc) && _rc.col !== 'ground') desired.copy(camT).addScaledVector(dv, Math.max(0.2, _rc.t - 0.3));
    if (desired.y < 0.25 && G.mods.water < 0) desired.y = 0.25;
    cam.position.copy(desired);
    if (!p.rag && p.onGround && p.anim.spd > 3) cam.position.y += Math.sin(p.anim.phase * 2) * 0.018 * Math.min(1.5, p.anim.spd / 8);
    const tr = G.fx.trauma * G.fx.trauma + m.shake * 0.4;
    if (tr > 0) { cam.position.x += (Math.random() - 0.5) * tr * 0.8; cam.position.y += (Math.random() - 0.5) * tr * 0.8; cam.position.z += (Math.random() - 0.5) * tr * 0.8; }
    cam.rotation.set(pi + (tr > 0 ? (Math.random() - 0.5) * tr * 0.04 : 0), y + Math.PI, m.camRoll + (Gm.bank = G.damp(Gm.bank || 0, p.rag ? 0 : G.clamp((p.vel.x * camRight.x + p.vel.z * camRight.z) * -0.0028, -0.045, 0.045), 7, dt)) + (m.drunk ? Math.sin(G.time * 1.3) * 0.09 * m.drunk : 0));
    const fov = zoom ? 28 : I.aim ? 55 : 70 + G.clamp((Math.hypot(p.vel.x, p.vel.z) - 5) * (car ? 0.75 : 1.1), 0, car ? 22 : 14) + (m.drunk ? Math.sin(G.time * 2) * 5 : 0);
    if (Math.abs(cam.fov - fov) > 0.05) { cam.fov = G.damp(cam.fov, fov, 10, dt); cam.updateProjectionMatrix(); G.fx.onResize(); }
    G.camTarget = camT;
  }

  // ---------- main loop ----------
  let last = performance.now(), perfAcc = 0, perfN = 0, perfT = 0, lastCss = '', good = 0, shadowSkip = 2, frame = 0;
  function loop(now) {
    requestAnimationFrame(loop);
    let dt = (now - last) / 1000; last = now;
    if (!(dt > 0)) dt = 0.016; dt = Math.min(dt, 0.05);
    // adaptive resolution
    perfAcc += dt; perfN++; perfT += dt;
    if (perfT > 2) {
      const avg = perfAcc / perfN, P = G.post; perfAcc = 0; perfN = 0; perfT = 0;
      if (avg > 1 / 46) { good = 0; if (G.pr > G.basePR * 0.8) G.setPixelRatio(G.pr * 0.9); else if (P.on && P.level > 1) P.level--; else if (G.pr > 0.55) G.setPixelRatio(Math.max(0.55, G.pr * 0.88)); else if (P.on && P.level > 0) P.level--; else if (G.renderer.shadowMap.enabled && avg > 1 / 30) shadowSkip = 3; }
      else if (avg < 1 / 56 && ++good >= 4) { good = 0; if (G.pr < G.basePR * 0.8) G.setPixelRatio(Math.min(G.basePR * 0.8, G.pr * 1.08)); else if (P.on && P.level < P.cap) P.level++; else if (G.pr < G.basePR) G.setPixelRatio(Math.min(G.basePR, G.pr * 1.06)); }
    }
    G.rdt = dt; G.resetMods(); G.life.mods(G.mods); G.chaos.applyMods(G.mods);
    const m = G.mods, sdt = dt * m.timeScale;
    G.time += sdt;
    if (Gm.state === 'play') {
      playerControl(sdt);
      G.chars.update(sdt);
      G.items.update(sdt);
      G.phys.update(sdt);
      G.world.update(sdt);
      G.chaos.update(dt);
      G.net.update(dt);
    } else {
      G.chars.update(sdt); G.phys.update(sdt); G.world.update(sdt);
    }
    G.life.update(sdt, dt); G.fx.update(sdt);
    updateCamera(dt);
    G.updateEnv(dt);
    const css = m.css.trim();
    if (css !== lastCss) { lastCss = css; G.renderer.domElement.style.filter = css || 'none'; }
    G.chars.render(); G.phys.render(); G.items.render();
    const sm = G.renderer.shadowMap; sm.autoUpdate = false; if (frame++ % shadowSkip === 0) sm.needsUpdate = true; // shadows refresh every second frame
    G.post.render();
    if (Gm.state === 'play') G.ui.update(dt);
    if (saveT > 0) { saveT -= dt; if (saveT <= 0) persist(); }
    G.input.endFrame();
  }

  window.addEventListener('load', () => {
    try { boot(); }
    catch (e) { console.error(e); const s = document.getElementById('mstat'); if (s) s.textContent = 'Could not start: ' + e.message + '. Your browser may not support WebGL.'; }
  });
})(window.G);
