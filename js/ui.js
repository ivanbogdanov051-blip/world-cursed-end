'use strict';
(function (G) {
  const U = G.ui = {};
  const $ = id => document.getElementById(id);
  const esc = G.esc;
  const SHIRTS = [0x1f6fff, 0xe52b2b, 0xffc21a, 0x25b84c, 0xff7a1a, 0x8a3ffc, 0xff4fa3, 0x14c4c4, 0xf2f2f2, 0x26262b];
  const hex = n => '#' + n.toString(16).padStart(6, '0');

  U.init = function () {
    let name = '', col = '';
    name = G.store.get('wce_name') || ''; col = G.store.get('wce_color') || '';
    if (!/^#[0-9a-f]{6}$/.test(col)) col = hex(SHIRTS[0]);
    $('nm').value = name; if (G.arena) $('nm').placeholder = G.arena.alias;
    const cols = $('cols'), pk = $('colpick');
    cols.insertAdjacentHTML('afterbegin', SHIRTS.map((c, i) => `<b data-c="${hex(c)}" style="background:${hex(c)}" title="Colour ${i + 1}"></b>`).join(''));
    const setCol = h => { U.col = parseInt(h.slice(1), 16); pk.value = h; let hit = false; cols.querySelectorAll('b').forEach(x => { const on = x.dataset.c === h; hit = hit || on; x.classList.toggle('on', on); }); pk.classList.toggle('on', !hit); document.querySelectorAll('#preview i').forEach(x => x.style.backgroundColor = h); G.store.set('wce_color', h); };
    cols.addEventListener('click', e => { const b = e.target.closest('b'); if (b) setCol(b.dataset.c); });
    pk.addEventListener('input', () => setCol(pk.value.toLowerCase()));
    setCol(col);
    const gfx = q => 'Graphics: ' + (q ? 'High' : 'Low (faster)'); let q = G.quality > 0; $('bq').textContent = gfx(q);
    $('bq').onclick = () => { q = !q; G.store.set('wce_q', q ? '1' : '0'); if (!G.arena) return location.reload(); $('bq').textContent = gfx(q) + (q === G.quality > 0 ? '' : ', next time you open the game'); };
    const go = mode => { G.initAudio(); const t = $('nm').value.trim().slice(0, 16), n = t ? G.safe.name(t) : G.arena ? G.arena.alias : 'Survivor'; G.store.set('wce_name', n); G.game.start(mode, n, U.col); };
    $('bsolo').onclick = () => go('solo');
    $('bplay').onclick = () => go('all');
    // panels
    $('gemote').innerHTML = G.chars.EMOTES.map((e, i) => `<button data-e="${i}">${esc(e[0])}<small>${i < 9 && !G.isMobile ? `Key ${i + 1} in this menu` : e[2].dance ? 'Dance' : e[2].loop ? 'Until you move' : 'Gesture'}</small></button>`).join('');
    $('gemote').onclick = e => { const b = e.target.closest('button'); if (!b) return; G.game.emote(+b.dataset.e); U.closePanels(); };
    const acts = Object.entries(G.chars.ACTS).filter(([k, a]) => a.ui);
    const keys = { kick: 'F', push: 'G', hold: 'H' };
    $('gact').innerHTML = acts.map(([k, a]) => `<button data-a="${k}">${esc(a.n)}<small>${keys[k] ? 'Key ' + keys[k] : actHint(k)}</small></button>`).join('');
    $('gact').onclick = e => { const b = e.target.closest('button'); if (!b) return; G.game.doAct(b.dataset.a); U.closePanels(); };
    document.querySelectorAll('[data-close]').forEach(b => b.onclick = () => U.closePanels());
    $('tbi').onclick = () => U.codex('items'); $('tbe').onclick = () => U.codex('events');
    // chat
    const ci = $('chatin');
    ci.addEventListener('keydown', e => {
      e.stopPropagation();
      if (e.key === 'Enter') { const t = ci.value.trim(); if (t) { G.game.sendChat(t); } U.chatClose(); }
      if (e.key === 'Escape') U.chatClose();
    });
    ci.addEventListener('blur', () => setTimeout(() => { if (G.input.typing) U.chatClose(); }, 150));
    // hotbar click
    $('bar').addEventListener('pointerdown', e => { const d = e.target.closest('[data-s]'); if (d && G.player) { G.player.sel = +d.dataset.s; e.stopPropagation(); } });
    if (G.isMobile) initTouch();
    U.tags = new Map();
  };
  function actHint(k) { return { slap: 'Quick and rude', uppercut: 'Sends them up', headbutt: 'Short range', trip: 'No damage, big fall', tackle: 'Dive into someone', hug: 'Heals you both', highfive: 'Heals you both', fist: 'Heals you both', shake: 'Heals you both', spinkick: 'Hits everyone around you', slam: 'Throws them behind you', scare: 'Makes people run', revive: 'Get a friend back up' }[k] || ''; }
  U.mstat = t => { $('mstat').textContent = t; };
  U.hideMenu = () => { $('menu').hidden = true; $('hud').hidden = false; if (G.isMobile) $('touch').hidden = false; };
  U.anyPanel = () => !$('pemote').hidden || !$('pact').hidden || !$('pcodex').hidden || !$('peco').hidden || !$('pgear').hidden || !$('pplay').hidden || G.input.typing;
  U.closePanels = () => { ['pemote', 'pact', 'pcodex', 'peco', 'pgear', 'pplay'].forEach(i => $(i).hidden = true); };
  U.toggle = function (id) {
    const el = $(id), was = !el.hidden; U.closePanels();
    if (!was) { el.hidden = false; if (document.pointerLockElement) document.exitPointerLock(); if (id === 'pcodex') U.codex(U.ctab || 'items'); }
  };
  U.codex = function (tab) {
    U.ctab = tab; $('tbi').classList.toggle('on', tab === 'items'); $('tbe').classList.toggle('on', tab === 'events');
    const L = $('codexl'), found = G.game.found;
    if (tab === 'items') {
      $('ctitle').textContent = 'Items found: ' + found.size + ' of ' + G.items.count;
      L.innerHTML = G.items.ITEMS.map(it => { const f = found.has(it.id); const ds = G.items.describe(it.id); return `<div class="${f ? '' : 'no'}" style="border-color:${G.items.RAR[it.rar].c}" title="${f ? esc(ds.d) : ''}"><b>${f ? esc(it.name) : 'Unknown'}</b><br>${G.items.RAR[it.rar].n}${f ? ' · ' + esc(ds.s) : ''}</div>`; }).join('');
    } else {
      $('ctitle').textContent = 'Chaos seen: ' + G.chaos.seen.size + ' of ' + G.chaos.total;
      L.innerHTML = G.chaos.list.map((e, i) => { const f = G.chaos.seen.has(i); return `<div class="${f ? '' : 'no'}" style="border-color:${e.tone < 0 ? '#ff4d4d' : e.tone > 0 ? '#7be495' : '#b36bff'}"><b>#${i + 1} ${f ? esc(e.n) : 'Not seen yet'}</b><br>${f ? esc(e.d) + G.survive.tipsOf(e).map(t => `<br><span style="color:#8ef0a6">${esc(t)}</span>`).join('') : ''}</div>`; }).join('');
    }
  };
  U.chatOpen = function () {
    const ci = $('chatin'); ci.hidden = false; ci.value = ''; G.input.typing = true; G.input.keys = {};
    $('chatlog').classList.add('open'); if (document.pointerLockElement) document.exitPointerLock();
    setTimeout(() => ci.focus(), 0);
  };
  U.chatClose = function () { const ci = $('chatin'); ci.hidden = true; ci.blur(); G.input.typing = false; $('chatlog').classList.remove('open'); };
  U.chat = function (name, text, color) {
    const d = document.createElement('div');
    d.innerHTML = `<b style="color:${esc(color || '#fff')}">${esc(name)}</b>: ${esc(text)}`;
    const L = $('chatlog'); L.appendChild(d); while (L.children.length > 14) L.removeChild(L.firstChild);
    setTimeout(() => d.classList.add('old'), 9000);
  };
  U.feed = function (text) {
    const d = document.createElement('div'); d.textContent = text;
    const F = $('feed'); F.appendChild(d); while (F.children.length > 6) F.removeChild(F.firstChild);
    setTimeout(() => d.remove(), 6200);
  };
  U.banner = function (ev, idx) {
    const n = $('evn'); n.textContent = ev.n; n.style.color = ev.tone < 0 ? '#ff6b5b' : ev.tone > 0 ? '#8ef0a6' : '#d0a8ff';
    $('evd').textContent = ev.d;
    n.classList.add('pop'); setTimeout(() => n.classList.remove('pop'), 350);
  };
  let hurtA = 0;
  U.hurt = d => { hurtA = Math.min(1, hurtA + d / 40 + 0.15); };
  let hmT = 0;
  U.hitMark = () => { hmT = 0.12; };
  U.room = function () {
    const N = G.net;
    if (N.mode === 'solo') { $('room').textContent = ''; return; }
    const names = [G.game.name].concat([...N.info.values()].filter(i => !i.bot).map(i => i.name)), bots = G.bots.list.length || [...N.info.values()].filter(i => i.bot).length;
    const more = names.length - 8;
    $('room').textContent = (N.city > 1 ? 'City ' + N.city + ', ' : '') + names.length + ' playing: ' + names.slice(0, 8).join(', ') + (more > 0 ? ' and ' + more + ' more' : '') + (bots ? ', and ' + bots + ' bots' : '') + (N.mode === 'seek' ? '. Connecting…' : '');
  };
  U.death = function (show, txt) { $('death').hidden = !show; if (txt) $('dtxt').textContent = txt; };

  // ---------- per-frame HUD ----------
  let stackSig = '', barSig = '', miniT = 0, lastHp = -1;
  // only touch the page when something really changed, writing the same text again costs time too
  const had = {}; let barT = 0;
  const put = (id, k, v) => { if (had[id] !== v) { had[id] = v; $(id)[k] = v; } }, css = (id, k, v) => { const n = id + k; if (had[n] !== v) { had[n] = v; $(id).style[k] = v; } };
  U.update = function (dt) {
    const p = G.player; if (!p) return;
    hurtA = Math.max(0, hurtA - dt * 1.2); css('dmg', 'opacity', (hurtA + (p.hp < p.maxHp * 0.3 && !p.dead ? 0.25 + Math.sin(G.time * 5) * 0.1 : 0)).toFixed(2));
    css('flashov', 'opacity', Math.min(1, G.fx.flashA).toFixed(2));
    hmT -= dt; $('cross').classList.toggle('hit', hmT > 0);
    const hp = Math.max(0, Math.round(p.hp));
    if (hp !== lastHp) { lastHp = hp; $('hpf').style.width = (hp / p.maxHp * 100) + '%'; $('hpt').textContent = hp; }
    const st = [];
    const S = p.st;
    if (S.burn > 0) st.push('Burning'); if (S.frozen > 0) st.push('Frozen'); if (S.poison > 0) st.push('Poisoned'); if (S.glue > 0) st.push('Stuck');
    if (S.shield > 0) st.push('Shielded ' + Math.ceil(S.shield)); if (S.invis > 0) st.push('Invisible ' + Math.ceil(S.invis)); if (S.grow > 0) st.push('Giant ' + Math.ceil(S.grow)); if (S.shrink > 0) st.push('Tiny');
    if (p.car) st.push(Math.round(Math.abs(p.car.vf || 0) * 3.6) + ' km/h', 'Car ' + Math.max(0, Math.round(p.car.hp / 1.6)) + '%');
    if (G.mods.god) st.push('Invincible'); if (p.heldBy) st.push('Grabbed, mash jump'); if (p.worn) st.push(...G.gear.status(p));
    survival(dt);
    put('status', 'textContent', st.join(' · '));
    put('score', 'textContent', 'Score ' + G.game.score + ' · Items found ' + G.game.found.size + '/' + G.items.count + ' · Chaos seen ' + G.chaos.seen.size + '/' + G.chaos.total);
    // banner timer
    const t = Math.max(0, G.chaos.timer);
    css('evt', 'transform', 'scaleX(' + (1 - t / G.chaos.period).toFixed(3) + ')');
    put('evx', 'textContent', 'Next chaos in ' + Math.ceil(t) + 's');
    // active stack
    const act = G.chaos.active, sk = act.map(e => e.seed).join();
    if (sk !== stackSig) { stackSig = sk; $('stack').innerHTML = act.length ? `<h4>Chaos stack ${act.length}<span>score x${act.length}</span></h4>` + act.map(e => `<div style="--c:${e.ev.tone < 0 ? '#ff6b5b' : e.ev.tone > 0 ? '#8ef0a6' : '#d0a8ff'}"><span>${esc(e.ev.n)}</span><i></i></div>`).reverse().join('') : ''; }
    if ((barT -= dt) <= 0) { barT = 0.2; const bars = $('stack').querySelectorAll('i'); for (let i = 0; i < bars.length; i++) { const e = act[act.length - 1 - i]; if (e) bars[i].style.transform = 'scaleX(' + Math.max(0, 1 - e.t / e.dur).toFixed(3) + ')'; } }
    // hotbar
    const sig = p.inv.map(s => s.id + ':' + s.ammo + ':' + (s.rl > 0 ? 1 : 0) + ':' + Math.round(s.fuel * 10)).join(',') + '|' + p.sel + '|' + (p.inv[p.sel] ? p.inv[p.sel].sp.map(x => Math.max(0, Math.ceil(x))) : '');
    if (sig !== barSig) {
      barSig = sig;
      $('bar').innerHTML = p.inv.map((s, i) => {
        const it = G.items.ITEMS[s.id], rc = G.items.RAR[it.rar].c;
        const am = s.rl > 0 ? 'Reloading' : it.b.g === 'jetpack' ? Math.round(s.fuel * 100) + '%' : it.ammo ? s.ammo + (it.b.c === 'g' ? '/' + it.ammo : ' left') : '';
        return `<div data-s="${i}" class="${i === p.sel ? 'on' : ''}"><em>${(i + 1) % 10}</em><b>${esc(it.name)}</b><span style="font-size:10px;color:#cbbfb3">${am}</span><i style="background:${rc}"></i></div>`;
      }).join('');
      const cur = p.inv[p.sel];
      if (cur) { const it = G.items.ITEMS[cur.id]; $('iname').innerHTML = `<span style="color:${G.items.RAR[it.rar].c}">${esc(it.name)}</span>`; $('spec').innerHTML = it.sp.map((k, i) => { const n = G.items.spCost(it, i); return `<button data-i="${i}" class="${cur.sp[i] > 0 || n > cur.ammo ? 'cd' : ''}"><kbd class="${cur.sp[i] > 0 ? 't' : ''}">${cur.sp[i] > 0 ? Math.ceil(cur.sp[i]) : G.items.KEYS[i][1]}</kbd>${esc(G.items.SP[k].n)}${n ? `<u title="Uses ${n}">-${n}</u>` : ''}</button>`; }).join('') + (G.gear.slotOf(cur.id) ? '<button data-w="1"><kbd>P</kbd>WEAR</button>' : ''); }
      else $('spec').innerHTML = '', $('iname').textContent = p.inv.length ? '' : 'Empty hands. Explore buildings for loot.';
    }
    // prompt
    const pk = G.game.nearPk, hm = p.dead || G.ui.anyPanel() ? null : G.home.prompt();
    const pr = $('prompt'), hmh = h => h.t + (h.s ? '<small>' + esc(h.s) + '</small>' : '');
    if (hm && hm.strong) { pr.hidden = false; put('prompt', 'innerHTML', hmh(hm)); }
    else if (pk && !p.dead) {
      const it = G.items.ITEMS[pk.item], ds = G.items.describe(pk.item), cl = hm && G.home.homes.size === 0;
      pr.hidden = false;
      put('prompt', 'innerHTML', `${G.isMobile ? 'Tap USE' : 'Press E'} to pick up <span style="color:${G.items.RAR[it.rar].c}">${esc(it.name)}</span>${G.isMobile && cl ? '' : `<small>${G.items.RAR[it.rar].n} · ${esc(ds.s)}${G.isMobile ? '' : '<br>' + esc(ds.d)}</small>`}` + (cl ? '<small style="color:#ffd166">' + esc(hm.t) + '</small>' : ''));
    } else if (G.game.nearCar && !p.dead) { pr.hidden = false; put('prompt', 'innerHTML', (G.isMobile ? 'Tap USE' : 'Press E') + ' to drive' + (G.game.nearCar.drv ? '<small>Someone is in it. They will not be happy.</small>' : '')); }
    else if (p.climb) { pr.hidden = false; put('prompt', 'innerHTML', G.isMobile ? 'Push up or down to climb<small>JUMP lets go</small>' : 'W up, S down<small>Space lets go</small>'); }
    else if (G.game.nearLad && !p.dead && !p.car) { pr.hidden = false; put('prompt', 'innerHTML', (G.isMobile ? 'Tap USE' : 'Press E') + (G.game.nearLad.at ? ' to climb down' : ' to climb')); }
    else if (hm) { pr.hidden = false; put('prompt', 'innerHTML', hmh(hm)); }
    else pr.hidden = true;
    // minimap
    miniT -= dt; if (miniT <= 0) { miniT = G.isMobile ? 0.2 : 0.12; drawMini(); }
    tags();
  };
  // how to stay alive: a changing tip for every active disaster, meters that warn before anything hurts, and an arrow to the nearest shelter
  let svT = 0, tipT = 0, tipI = 0, tipSig = '', svSig = null;
  function survival(dt) {
    svT -= dt; tipT -= dt; const S = G.survive, box = $('surv');
    if (svT <= 0) {
      svT = 0.1; const s = S.state(), p = G.player, sig = s.t + s.bad + s.bars.map(b => b.k + b.ok).join() + !!s.goal;
      if (sig !== svSig) {
        svSig = sig; box.hidden = !s.t && !s.bars.length; box.className = s.bad ? 'bad' : '';
        box.innerHTML = (s.t ? `<p>${s.goal ? '<i></i>' : ''}<span>${esc(s.t)}</span>${s.goal ? '<b></b>' : ''}</p>` : '') + '<div>' + s.bars.map(b => `<u style="--c:${S.EX[b.k].c}"><s></s><em>${S.EX[b.k].n}</em></u>`).join('') + '</div>';
      }
      const f = box.querySelectorAll('s'); s.bars.forEach((b, i) => { if (f[i]) f[i].style.transform = 'scaleX(' + b.v.toFixed(2) + ')'; });
      if (s.goal) { const a = Math.atan2(s.goal.p.x - p.pos.x, s.goal.p.z - p.pos.z) - G.game.camYaw; box.querySelector('i').style.transform = 'rotate(' + (-a).toFixed(2) + 'rad)'; box.querySelector('b').textContent = Math.round(s.goal.d) + ' m'; }
    }
    const act = G.chaos.active, k = act.map(e => e.seed).join();
    if (k !== tipSig) { tipSig = k; tipI = -1; tipT = 0; }
    if (tipT <= 0) {
      const L = []; for (let i = act.length - 1; i >= 0; i--) for (const q of act[i].ev.p) { const P = G.chaos.PRIMS[q]; if (S.TIPS[P.k] && !L.includes(P)) L.push(P); }
      tipT = 7; tipI = L.length ? (tipI + 1) % L.length : 0; $('evh').innerHTML = L.length ? `<b>${esc(L[tipI].n)}:</b> ${esc(S.TIPS[L[tipI].k])}` : '';
    }
  }
  function drawMini() {
    const cv = $('mini'), g = cv.getContext('2d'), p = G.player, W = 300, R = 80, s = W / 2 / R;
    g.clearRect(0, 0, W, W);
    g.save(); g.beginPath(); g.arc(150, 150, 148, 0, 6.283); g.clip();
    g.fillStyle = 'rgba(20,20,24,0.55)'; g.fillRect(0, 0, W, W);
    g.translate(150, 150); g.rotate(G.game.camYaw + Math.PI); g.scale(s, s); g.translate(-p.pos.x, -p.pos.z);
    // roads hint
    g.fillStyle = 'rgba(70,70,76,0.7)';
    for (const b of G.world.buildings) {
      if (Math.abs(b.x - p.pos.x) > R + 20 || Math.abs(b.z - p.pos.z) > R + 20) continue;
      g.fillStyle = b.alive ? (b.hp < b.maxHp * 0.5 ? 'rgba(180,110,80,0.85)' : 'rgba(150,146,138,0.85)') : 'rgba(110,40,40,0.6)';
      if (b.home && b.alive) g.fillStyle = '#' + b.home.c.toString(16).padStart(6, '0'); g.fillRect(b.x - b.w / 2, b.z - b.d / 2, b.w, b.d);
      if (b.alive && b.lad) { g.fillStyle = '#ffce3a'; g.fillRect(b.lad.x - 1, b.lad.z - 1, 2, 2); }
    }
    for (const k of G.survive.marks) { g.strokeStyle = 'rgba(255,70,50,.9)'; g.lineWidth = 1; g.beginPath(); g.arc(k.p.x, k.p.z, k.r, 0, 6.283); g.stroke(); }
    if (G.survive.goal) { const q = G.survive.goal.p; g.strokeStyle = '#7be495'; g.lineWidth = 1.6; g.beginPath(); g.arc(q.x, q.z, 3.4 + Math.sin(G.time * 6), 0, 6.283); g.stroke(); }
    for (const pk of G.world.pickups) { if (!pk.act || Math.abs(pk.p.x - p.pos.x) > R || Math.abs(pk.p.z - p.pos.z) > R) continue; g.fillStyle = G.items.RAR[G.items.ITEMS[pk.item].rar].c; g.fillRect(pk.p.x - 0.8, pk.p.z - 0.8, 1.6, 1.6); }
    for (const c of G.chars.list) {
      if (c === p || c.removed || c.dead) continue;
      if (Math.abs(c.pos.x - p.pos.x) > R || Math.abs(c.pos.z - p.pos.z) > R) continue;
      const pl = c.kind === 'remote' || c.kind === 'bot'; if (c.st.invis > 0 && pl) continue;
      g.fillStyle = c.team === 'enemy' ? '#ff3b30' : c.team === 'ally' ? '#7be495' : pl ? '#' + c.col[1].getHexString() : 'rgba(255,255,255,0.5)';
      g.beginPath(); g.arc(c.pos.x, c.pos.z, pl ? 2.6 : c.type === 'titan' ? 4 : 1.6, 0, 6.283); g.fill();
      if (pl) { g.strokeStyle = c.bot ? '#ffd166' : '#fff'; g.lineWidth = 0.6; g.stroke(); }
    }
    G.home.mini(g, p, R);
    g.restore();
    g.fillStyle = '#fff'; g.beginPath(); g.moveTo(150, 140); g.lineTo(157, 158); g.lineTo(150, 154); g.lineTo(143, 158); g.closePath(); g.fill();
  }
  const tp = new THREE.Vector3();
  function tags() {
    const seen = new Set();
    for (const c of G.chars.list) {
      if ((c.kind !== 'remote' && c.kind !== 'bot') || c.removed) continue;
      seen.add(c.id);
      let el = U.tags.get(c.id);
      if (!el) { el = document.createElement('div'); el.style.cssText = 'position:absolute;left:0;top:0;will-change:transform;font:600 12px Inter;text-shadow:0 1px 3px #000;white-space:nowrap;pointer-events:none;text-align:center'; $('hud').appendChild(el); U.tags.set(c.id, el); }
      tp.copy(c.pts[0]); tp.y += 0.45 * c.scale; tp.project(G.camera);
      const vis = tp.z < 1 && Math.abs(tp.x) < 1.1 && Math.abs(tp.y) < 1.1 && !(c.st.invis > 0) && c.pts[0].distanceTo(G.camera.position) < 120;
      if (el._v !== vis) { el._v = vis; el.style.display = vis ? 'block' : 'none'; }
      if (vis) {
        el.style.transform = 'translate(' + ((tp.x + 1) / 2 * G.vw).toFixed(1) + 'px,' + ((1 - tp.y) / 2 * G.vh).toFixed(1) + 'px) translate(-50%,-100%)'; // moves without a new page layout
        const h = Math.round((c.hp == null ? 1 : Math.min(1, c.hp / c.maxHp)) * 100), tm = c.kind === 'bot' ? c.bot.leader : c.team2, mate = tm && G.player && tm === G.player.id, sig = h + c.name + mate + c.col[1].getHex();
        if (el._s !== sig) { el._s = sig; el.innerHTML = `${c.bot ? '<b class="bot">BOT</b> ' : ''}<span style="color:#${c.col[1].getHexString()}">${esc(c.name)}</span>${mate ? ' <b class="bot team">YOUR TEAM</b>' : ''}<div style="height:3px;width:44px;margin:2px auto 0;background:rgba(0,0,0,.5)"><div style="height:3px;width:${Math.max(0, h)}%;background:${h > 30 ? '#7be495' : '#ff4d4d'}"></div></div>`; }
      }
    }
    for (const [id, el] of U.tags) if (!seen.has(id)) { el.remove(); U.tags.delete(id); }
  }

  // ---------- touch ----------
  function initTouch() {
    const I = G.input, joy = $('joy'), knob = joy.querySelector('i');
    let jId = null, jx = 0, jy = 0, lId = null, lx = 0, ly = 0;
    const cv = $('c');
    const onStart = e => {
      for (const t of e.changedTouches) {
        if (t.target.closest && (t.target.closest('.btn') || t.target.closest('#bar') || t.target.closest('#spec') || t.target.closest('.pan') || t.target.closest('#tpask') || t.target.closest('#chatin'))) continue;
        if (t.clientX < innerWidth * 0.42 && jId === null) { jId = t.identifier; jx = t.clientX; jy = t.clientY; joy.style.display = 'block'; joy.style.left = (jx - 60) + 'px'; joy.style.top = (jy - 60) + 'px'; knob.style.transform = ''; }
        else if (lId === null) { lId = t.identifier; lx = t.clientX; ly = t.clientY; }
      }
    };
    const onMove = e => {
      for (const t of e.changedTouches) {
        if (t.identifier === jId) { let dx = t.clientX - jx, dy = t.clientY - jy; const d = Math.hypot(dx, dy), m = 50; if (d > m) { dx *= m / d; dy *= m / d; } I.joy.x = dx / m; I.joy.y = dy / m; knob.style.transform = `translate(${dx}px,${dy}px)`; }
        if (t.identifier === lId) { I.mdx += (t.clientX - lx) * 2.2; I.mdy += (t.clientY - ly) * 2.2; lx = t.clientX; ly = t.clientY; }
      }
      if (e.cancelable && !(e.target.closest && e.target.closest('.pan,#menu'))) e.preventDefault(); // menus scroll with the finger
    };
    const onEnd = e => {
      for (const t of e.changedTouches) {
        if (t.identifier === jId) { jId = null; I.joy.x = 0; I.joy.y = 0; joy.style.display = 'none'; }
        if (t.identifier === lId) lId = null;
      }
    };
    document.addEventListener('touchstart', onStart, { passive: true });
    document.addEventListener('touchmove', onMove, { passive: false });
    document.addEventListener('touchend', onEnd); document.addEventListener('touchcancel', onEnd);
    const hold = (id, down, up) => { const el = $(id); el.addEventListener('touchstart', e => { e.preventDefault(); el.classList.add('down'); G.initAudio(); down(); }, { passive: false }); const u = e => { el.classList.remove('down'); up && up(); }; el.addEventListener('touchend', u); el.addEventListener('touchcancel', u); };
    hold('tfire', () => { I.fire = true; I.fireJust = true; }, () => { I.fire = false; });
    hold('tjump', () => { I.tJump = true; I.tJumpJust = true; }, () => { I.tJump = false; });
    hold('tuse', () => I.pressed.add('KeyE'));
    $('spec').addEventListener('touchstart', e => { const b = e.target.closest('button'); if (b) { e.preventDefault(); if (b.dataset.w) G.gear.key(); else I.pressed.add(G.items.KEYS[b.dataset.i][0]); } }, { passive: false });
    document.querySelectorAll('#trow .btn').forEach(b => b.addEventListener('touchstart', e => {
      e.preventDefault(); const k = b.dataset.k;
      if (k === 'kick' || k === 'push' || k === 'hold') G.game.doAct(k);
      else if (k === 'acts') U.toggle('pact'); else if (k === 'emotes') U.toggle('pemote'); else if (k === 'codex') U.toggle('pcodex'); else if (k === 'chat') U.chatOpen(); else if (k === 'view') G.game.toggleView(); else if (k === 'house') G.home.menu(); else if (k === 'gear') G.gear.menu(); else if (k === 'play') G.tp.menu();
    }, { passive: false }));
  }
})(window.G);
