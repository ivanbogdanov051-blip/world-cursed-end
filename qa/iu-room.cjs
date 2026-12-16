// More checks of arena/index.html with a make-believe IU room: several games, each with its own storage, in one city.
// node qa/iu-room.cjs           Local simulation only: real accounts, moderation and IU's own servers are not part of it.
// QA_GPU=1 uses the graphics chip of this computer (the full graphics). Pictures go to qa/shots.
const assert = require('node:assert/strict'), fs = require('node:fs'), path = require('node:path')
const { chromium } = require('playwright')
const html = fs.readFileSync(path.join(__dirname, '../arena/index.html'), 'utf8'), shots = path.join(__dirname, 'shots')
const csp = "default-src 'none'; script-src 'unsafe-inline'; style-src 'unsafe-inline'; img-src data:; media-src data:; font-src data:; connect-src 'none'; worker-src 'none'; form-action 'none'; base-uri 'none'"
const errors = [], sleep = n => new Promise(r => setTimeout(r, n))
const say = (what, more) => console.log('ok  ' + what + (more == null ? '' : ': ' + more))

function harness(initial) { // stands in for what IU puts into the page
  const values = new Map(Object.entries(initial)), on = new Map(), emit = (n, p) => { for (const f of on.get(n) || []) f(p) }
  const qa = window.__qa = { emit, values, joins: 0, sent: [], writes: 0, blocked: '' }
  addEventListener('securitypolicyviolation', e => { qa.blocked = e.violatedDirective })
  window.IUArena = {
    storage: { getItem: k => values.get(String(k)) ?? null, setItem(k, v) { values.set(String(k), String(v)); const rev = ++qa.writes; queueMicrotask(() => emit('saved', { rev })) }, removeItem: k => values.delete(String(k)) },
    on(n, f) { if (!on.has(n)) on.set(n, new Set()); on.get(n).add(f); return () => on.get(n).delete(f) },
    join() { qa.joins++; window.__room('join') },
    send(d) { const s = JSON.stringify(d); qa.sent.push([performance.now(), new TextEncoder().encode(s).length]); window.__room('send', s) }
  }
}

class Room {
  constructor() { this.in = new Map(); this.lag = 20; this.log = [] }
  tell() { const players = [...this.in.keys()].map(id => ({ id })); for (const [id, g] of this.in) g.emit('room', { self: id, players }) }
  enter(g, id) { g.id = id; this.in.set(id, g); this.tell() }
  leave(g) { this.in.delete(g.id); this.tell() }
  cut(g) { g.emit('offline', {}); this.leave(g) } // the line breaks: the others see the player go
  send(g, s) { if (this.in.get(g.id) !== g) return; this.log.push([g.id, s]); for (const o of this.in.values()) if (o !== g) setTimeout(() => { if (this.in.get(o.id) === o) o.emit('message', { from: g.id, data: JSON.parse(s) }) }, this.lag) }
}

async function open(browser, room, id, { saved = {}, phone = false, play = true } = {}) {
  const ctx = await browser.newContext({ viewport: phone ? { width: 390, height: 844 } : { width: 1280, height: 720 }, hasTouch: phone, isMobile: phone }), page = await ctx.newPage(), g = { page, id, room }
  page.setDefaultTimeout(240000); page.on('pageerror', e => errors.push(id + ': ' + e.message)); page.on('console', m => { if (/warn|error/.test(m.type()) && !/GL Driver|GPU stall|error from the audio device/.test(m.text())) errors.push(id + ': ' + m.text()) })
  await ctx.route('**/*', r => { errors.push('network ' + r.request().url().slice(0, 80)); return r.abort() })
  await page.exposeBinding('__room', (_, what, s) => { if (what === 'join') g.room.enter(g, g.id); else g.room.send(g, s) })
  await page.setContent('<meta name="viewport" content="width=device-width,initial-scale=1"><body style="margin:0"><iframe sandbox="allow-scripts" style="border:0;width:100vw;height:100dvh"></iframe>')
  const setup = `<meta http-equiv="Content-Security-Policy" content="${csp}"><script>(${harness})(${JSON.stringify(saved).replaceAll('<', '\\u003c')})</script>`
  const [frame] = await Promise.all([page.waitForEvent('framenavigated', { predicate: f => f.url() === 'about:srcdoc' }), page.locator('iframe').evaluate((el, c) => { el.srcdoc = c }, html.replace('<head>', () => '<head>' + setup))])
  g.emit = (n, p) => frame.evaluate(([n, p]) => window.__qa.emit(n, p), [n, p]).catch(() => { })
  g.run = (f, a) => frame.evaluate(f, a)
  g.until = async (f, a, what, ms = 90000) => { const t = Date.now(); while (Date.now() - t < ms) { if (await g.run(f, a)) return; await sleep(100) } throw new Error(`${id}: waited in vain for ${what}. ${await g.run(() => JSON.stringify({ mode: G.net.mode, host: G.net.hostId, me: G.net.myId, info: [...G.net.info.keys()], lost: G.net.lost, feed: document.getElementById('feed').innerText }))}`) }
  g.shot = n => { fs.mkdirSync(shots, { recursive: true }); return page.screenshot({ path: path.join(shots, n + '.png') }) }
  g.saved = () => frame.evaluate(() => Object.fromEntries(window.__qa.values)); g.close = () => ctx.close(); g.frame = frame
  await frame.waitForFunction(() => !!globalThis.IUArenaTest)
  if (play) { const b = frame.locator('#bplay'); await (phone ? b.tap() : b.click()); await g.until(() => G.game.state === 'play', null, 'the city') }
  await g.run(() => { if (G.player) G.player.spawnProt = 1e9; window.seed = () => G.world.seed })
  return g
}
// no disasters and no fighting bots, so that only what is being checked can change something
const calm = g => g.run(() => { G.chaos.reset(); G.chaos.update = () => { }; G.bots.update = () => { }; G.player.spawnProt = 1e9; window.put = (u, v) => { const b = window.hs, o = [[-1, 0], [1, 0], [0, -1], [0, 1]][b.side], d = (b.side < 2 ? b.w : b.d) / 2 + v; G.items.moveChar(G.player, new G.V(b.x + o[0] * d + Math.abs(o[1]) * u, 0, b.z + o[1] * d + Math.abs(o[0]) * u)) } })
const bag = g => g.run(() => G.player.inv.map(s => s.id))

async function main(browser) {
  const room = new Room()
  // ---------- one player and bots ----------
  let t = Date.now(); const a = await open(browser, room, 'a1111111'); say('one player is in the city after', ((Date.now() - t) / 1000).toFixed(1) + ' s with opening and loading')
  say('graphics', await a.run(() => JSON.stringify({ quality: G.quality, withoutChip: G.soft })))
  await a.until(() => G.net.mode === 'host' && G.bots.list.length > 0, null, 'bots'); say('alone with bots', await a.run(() => G.bots.list.length))
  assert.match(await a.run(() => G.game.name), /^[A-Z][a-z]+[A-Z][a-z]+\d*$/); say('empty name became', await a.run(() => G.game.name))
  await a.run(() => { IUArenaTest.join(); IUArenaTest.join() }); assert.equal(await a.run(() => window.__qa.joins), 1); say('join() again opens no second connection')
  await a.shot('arena-desktop')
  // the mouse works without being caught
  const y0 = await a.run(() => G.game.camYaw); await a.page.mouse.move(600, 350); await a.page.mouse.move(760, 360, { steps: 6 }); await sleep(300); const y1 = await a.run(() => G.game.camYaw); assert.ok(Math.abs(y1 - y0) > 0.05)
  await a.page.mouse.move(1275, 360); await sleep(700); const y2 = await a.run(() => G.game.camYaw); await sleep(500); assert.ok(Math.abs(await a.run(() => G.game.camYaw) - y2) > 0.1); await a.page.mouse.move(640, 360); say('the mouse turns the view without pointer lock, and goes on at the edge')
  const ammo = () => a.run(() => G.player.inv[G.player.sel].ammo), am = await ammo(); await a.page.mouse.down(); await sleep(600); await a.page.mouse.up(); assert.ok(await ammo() < am); assert.equal(await a.run(() => !!document.pointerLockElement), false); say('clicking uses the item')
  await a.run(() => { G.world.destroyBuilding(G.world.buildings.filter(b => b.alive && !b.shop)[7], null) })

  // ---------- two players in one city ----------
  const b = await open(browser, room, 'b2222222', { phone: true }); await b.until(() => G.net.mode === 'client', null, 'the shared city')
  assert.equal(await a.run(() => seed()), await b.run(() => seed())); const ruins = g => g.run(() => G.world.buildings.filter(x => !x.alive).map(x => x.id).join()); await sleep(800); assert.equal(await ruins(a), await ruins(b)); say('two players share one city and its ruins')
  await a.until(() => G.net.info.get('b2222222'), null, 'the other player'); assert.equal(await a.run(() => G.net.info.get('b2222222').name), await b.run(() => G.game.name)); await b.shot('arena-phone')
  await calm(a); await calm(b)
  const r0 = await b.run(() => IUArenaTest.received()); const waving = setInterval(() => a.run(() => IUArenaTest.send()).catch(() => { }), 1500); await b.until(() => { const c = G.chars.byId.get('a1111111'); return c && c.emote === 0 }, null, 'the wave'); clearInterval(waving); assert.ok(await b.run(() => IUArenaTest.received()) > r0); say('a wave arrives at the other player')
  await a.run(() => { G.input.keys.KeyW = true }); await sleep(1500); await a.run(() => { G.input.keys.KeyW = false }); await sleep(900)
  const pa = await a.run(() => G.player.pos.toArray()), pb = await b.run(() => G.chars.byId.get('a1111111').pos.toArray()); assert.ok(Math.hypot(pa[0] - pb[0], pa[2] - pb[2]) < 1.5, pa + ' / ' + pb); say('walking is seen at the same place')

  // a packet that comes twice counts once
  const packet = await a.run(() => { const s = { v: 1, s: 99, n: 1, m: [{ t: 'chat', m: 'hello' }] }; return s }), chats = () => b.run(() => (document.getElementById('chatlog').innerText.match(/hello/g) || []).length), c0 = await chats()
  const got = await b.run(async p => { const x = IUArenaTest.received(); __qa.emit('message', { from: 'a1111111', data: p }); const y = IUArenaTest.received(); __qa.emit('message', { from: 'a1111111', data: p }); return [y - x, IUArenaTest.received() - y] }, packet)
  assert.deepEqual(got, [1, 0]); assert.equal(await chats() - c0, 1); say('the same packet twice counts once')
  // strangers, odd types and things only the city host may say
  await b.run(() => { const e = (from, data) => __qa.emit('message', { from, data }), p = G.player, n = [p.inv.length, G.home.cash, G.home.homes.size]; for (const d of [null, 5, 'x', [], {}, { v: 2, s: 1, n: 1, m: [] }, { v: 1, s: 1.5, n: 1, m: [] }, { v: 1, s: 1, n: -4, m: [] }, { v: 1, s: 1, n: 9, p: [1, 0, 1e9, 'x'] }, { v: 1, s: 1, n: 10, m: [null, 4, {}, { t: 7 }, { t: 'st', p: ['x', null, 1e99] }, { t: 'constructor' }] }]) e('a1111111', d)
    e('nobody00', { v: 1, s: 5, n: 1, m: [{ t: 'chat', m: 'hello stranger' }] }); e('a1111111', { v: 1, s: 98, n: 1, m: [{ t: 'gift', to: p.id, i: 5 }, { t: 'dr', p: [1, 2], k: 'x', l: 'y' }] }); if (p.inv.length !== n[0] || G.home.cash !== n[1] || G.home.homes.size !== n[2] || /stranger/.test(document.getElementById('chatlog').innerText)) throw new Error('something got through') }); say('strangers, broken packets and gifts from other players are ignored')
  await a.run(() => G.game.sendChat('you are a f u c k e r, see www.example.com or call +49 170 1234567')); await sleep(500); const chat = await b.run(() => document.getElementById('chatlog').innerText); assert.ok(!/f u c k|example|1234567/.test(chat), chat); say('chat without swearing, links and numbers', JSON.stringify(chat.split('\n').pop()))
  assert.equal(await b.run(() => /fuck|хуй/i.test(G.safe.name('fuck you') + G.safe.name('ХуЙло'))), false); say('names are checked', await b.run(() => ['Fuck', 'Max 2', 'Хуйло', 'Маша'].map(n => n.replace(/[uу]/i, '*') + ' → ' + G.safe.name(n)).join(', ')))

  // ---------- one find, reported twice ----------
  await a.run(() => { const p = G.player; p.sel = 0; window.spot0 = p.pos.clone() }); const item = await a.run(() => { const p = G.player, s = p.inv[0]; G.home.toss(p, s, 3); G.items.removeSlot(p, s); return s.id })
  await b.until(id => G.world.pickups.some(p => p.act && p.nid && p.item === id), item, 'the dropped item'); const nid = await b.run(id => G.world.pickups.find(p => p.act && p.nid && p.item === id).nid, item)
  const before = (await bag(b)).length; await b.run(n => { const k = G.world.pickups.find(p => p.act && p.nid === n); G.items.moveChar(G.player, new G.V(k.p.x, 0, k.p.z)); G.player.inv.length = Math.min(5, G.player.inv.length) }, nid); const base = (await bag(b)).filter(i => i === item).length
  await sleep(400); await b.run(() => G.input.pressed.add('KeyE')); await b.until(([id, n]) => G.player.inv.filter(s => s.id === id).length === n + 1, [item, base], 'picking it up')
  await a.until(n => !G.world.pickups.some(p => p.act && p.nid === n), nid, 'the item to be gone')
  const twice = await a.run(([n, id]) => { const c = () => G.player.inv.filter(s => s.id === id).length, x = c(), f = G.game.found.size; for (let i = 1; i < 3; i++) __qa.emit('message', { from: 'b2222222', data: { v: 1, s: 4242, n: i, m: [{ t: 'dt', n }] } }); return [c() - x, G.game.found.size - f] }, [nid, item]); assert.deepEqual(twice, [0, 0])
  await b.run(() => IUArenaTest.save()); const rec = JSON.parse((await b.saved())['progress.v1']); assert.equal(rec.save.inv.filter(q => q[0] === item).length, base + 1); assert.equal(rec.found.filter(i => i === item).length, 1); assert.ok(before > 0); say('a find that is reported twice is one item and one entry in the index')
  // the drop message itself twice, and after it was taken
  const again = await a.run(() => { const m = { t: 'dr', k: 'zz1', p: [G.player.pos.x + 9, 1, G.player.pos.z], i: [[5, 3]], c: 0 }, n = () => G.world.pickups.filter(p => p.act && String(p.nid).startsWith('zz1')).length, o = []; G.home.dropped(JSON.parse(JSON.stringify(m))); o.push(n()); G.home.dropped(JSON.parse(JSON.stringify(m))); o.push(n()); for (const p of G.world.pickups) if (p.act && String(p.nid).startsWith('zz1')) p.act = false; G.home.dropped(JSON.parse(JSON.stringify(m))); o.push(n()); return o }); assert.deepEqual(again, [1, 1, 0]); say('a drop that comes again makes nothing new', again)
  // both grab the same thing in the same moment
  room.lag = 250; await a.run(() => { const p = G.player; window.gem = G.items.byName('Rocket Launcher'); p.inv.length = 1; p.inv.push(G.items.slot(gem)); G.home.toss(p, p.inv[1], 3); G.items.removeSlot(p, p.inv[1]) }); await sleep(900)
  const gem = await a.run(() => gem), gid = await a.run(() => { const k = G.world.pickups.find(p => p.act && p.nid && p.item === gem); return k.nid }); const count = g => g.run(i => G.player.inv.filter(s => s.id === i).length, gem)
  await b.until(n => G.world.pickups.some(p => p.act && p.nid === n), gid, 'the launcher'); for (const g of [a, b]) await g.run(([n, i]) => { G.player.inv = G.player.inv.filter(s => s.id !== i).slice(0, 4); const k = G.world.pickups.find(p => p.act && p.nid === n); G.items.moveChar(G.player, new G.V(k.p.x, 0, k.p.z)) }, [gid, gem])
  await sleep(500); await Promise.all([a, b].map(g => g.run(() => G.input.pressed.add('KeyE')))); await sleep(1800); const both = [await count(a), await count(b)]; assert.equal(both[0] + both[1], 1, 'launchers ' + both); say('two players grab one item at once: one of them has it', both); room.lag = 20

  // ---------- house and chest ----------
  for (const g of [a, b]) await g.run(() => { window.hs = G.world.buildings.filter(x => x.alive && !x.shop && x.w < 12.5 && x.d < 12.5)[0] })
  await a.run(() => put(0, 30)); await b.run(() => put(0, 45)); await a.run(() => put(0, -5)); await sleep(700); await a.run(() => G.home.menu()); await a.until(() => G.home.of(G.player.id), null, 'the house')
  await a.run(async () => { const w = ms => new Promise(r => setTimeout(r, ms)), h = () => G.home.of(G.player.id); G.home.cash = 5000; G.player.inv = G.player.inv.slice(0, 2); for (const i of [0, 1, 2]) G.items.give(G.player, 20 + i); for (const k of ['c', 'd']) { G.home.serve(G.player.id, { op: 'up', b: h().b, k }); await w(50) } for (const i of [20, 21]) { const s = G.player.inv.find(s => s.id === i); G.items.removeSlot(G.player, s); G.home.serve(G.player.id, { op: 'put', b: h().b, c: 0, it: [i, 0] }) } })
  const house = (g, id) => g.run(id => { const h = G.home.of(id); return h && { b: h.b, c: h.up.c, d: h.up.d, box: h.box.flat().map(s => s[0]) } }, id)
  await sleep(600); const mine = await house(a, 'a1111111'); assert.deepEqual(mine.box, [20, 21]); for (let i = 0; i < 100 && JSON.stringify(await house(b, 'a1111111')) !== JSON.stringify(mine); i++) await sleep(200); assert.deepEqual(await house(b, 'a1111111'), mine); say('a house with two things in its chest is the same for both')
  const seed = await a.run(() => seed()), bagA = await bag(a); await a.run(() => IUArenaTest.save()); await sleep(100); const keep = await a.saved(), progress = await a.run(() => IUArenaTest.progress())

  // ---------- the one who runs the city leaves ----------
  assert.equal(await a.run(() => G.net.mode), 'host'); await a.run(() => { G.world.destroyBuilding(G.world.buildings.filter(b => b.alive && !b.shop && b !== hs)[9], null) }); await sleep(1200); const left = await ruins(a); assert.ok(left.length > 0); room.leave(a); await a.close(); await b.until(() => G.net.mode === 'host', null, 'taking over')
  assert.equal(await b.run(() => seed()), seed); assert.equal(await ruins(b), left); assert.equal(await house(b, 'a1111111'), null); await b.until(() => G.bots.list.length > 0, null, 'the bots to go on'); say('the host left: the other one carries on with the same city, ruins and bots')
  const a2 = await open(browser, room, 'a3333333', { saved: keep, play: false }); assert.equal(await a2.run(() => IUArenaTest.progress()), progress)
  await a2.frame.locator('#bplay').click(); await a2.until(() => G.game.state === 'play' && G.net.mode === 'client', null, 'the shared city'); await calm(a2); assert.equal(await a2.run(() => seed()), seed); assert.deepEqual((await bag(a2)).sort(), bagA.sort()); say('back with a new id: same city, nothing doubled in the bag')
  await a2.run(() => { window.hs = G.world.buildings.filter(x => x.alive && !x.shop && x.w < 12.5 && x.d < 12.5)[0]; put(0, -5) }); await sleep(800); await a2.run(() => { if (!G.home.of(G.player.id)) G.home.menu() }); await a2.until(() => G.home.of(G.player.id), null, 'the house again'); await sleep(500)
  for (const g of [a2, b]) { assert.deepEqual((await house(g, 'a3333333')).box, [20, 21]); assert.equal(await g.run(() => [...G.home.homes.values()].length), 1) } say('the house is there once, with its two things once')

  // ---------- the line breaks and comes back ----------
  const packets = a2.run(() => __qa.sent.length); await packets; room.cut(a2); await a2.until(() => G.net.lost && G.game.state === 'play', null, 'playing on alone'); await sleep(600)
  await a2.run(() => G.home.serve && G.input.pressed.add('KeyM')); room.enter(a2, 'a4444444'); await a2.until(() => G.net.mode === 'client' && !G.net.lost, null, 'the city after the break'); await sleep(1200)
  assert.equal(await a2.run(() => seed()), seed); assert.deepEqual((await bag(a2)).sort(), bagA.sort()); const hb = await b.run(() => [...G.home.homes.values()].map(h => [h.o, h.box.flat().map(s => s[0])])); assert.deepEqual(hb, [['a4444444', [20, 21]]]); say('cut off and back with another id: same city, one house, chest as before')
  // somebody emptied the chest while the owner was cut off and nobody had noticed yet
  room.in.delete('a4444444'); a2.emit('offline', {}); await sleep(200); await b.run(() => { const h = G.home.of('a4444444'); G.player.inv.length = 1; G.home.serve(G.player.id, { op: 'take', b: h.b, c: 0, i: 0, id: 20 }) }); room.tell(); await sleep(300); room.enter(a2, 'a5555555'); await a2.until(() => G.net.mode === 'client' && G.home.of(G.player.id), null, 'the city'); await sleep(800)
  const n20 = (await bag(b)).filter(i => i === 20).length + (await house(b, 'a5555555')).box.filter(i => i === 20).length; assert.equal(n20, 1); say('stolen during the break: still only one of it')
  // the one who runs the city loses the line and comes back
  room.cut(b); await a2.until(() => G.net.mode === 'host', null, 'taking over'); await sleep(700); room.enter(b, 'b2222222'); await b.until(() => G.net.mode === 'client', null, 'following'); await sleep(600); assert.equal(await b.run(() => seed()), await a2.run(() => seed())); assert.equal(await b.run(() => G.net.hostId), 'a5555555'); say('the host was cut off: one host afterwards, one city')

  // ---------- separate progress, a third player, limits ----------
  const sa = await a2.saved(), sb = await b.saved(); assert.notEqual(sa['progress.v1'], sb['progress.v1']); for (const s of [sa, sb]) { assert.ok(Object.keys(s).length <= 128 && Buffer.byteLength(JSON.stringify(s)) < 524288); assert.equal(JSON.parse(s['progress.v1']).v, 1) } say('each player has their own progress', Buffer.byteLength(sa['progress.v1']) + ' bytes')
  const c = await open(browser, room, 'c6666666', { saved: { 'progress.v1': '{"v":1,"save":{"v":1,"inv":[[5,"x"],[-3,1],["a"],[1e9,2],[20,99999]],"cash":-50,"score":"many","worn":7,"home":{"up":{"d":99,"__proto__":4},"box":"no"}},"found":[1,1,"2",-4],"color":"red;","name":"a name that is far too long to be one"}' } }); await c.until(() => G.net.mode === 'client', null, 'the shared city'); assert.ok(await c.run(() => G.home.cash >= 0 && G.game.score >= 0 && G.player.inv.every(s => G.items.ITEMS[s.id]))); say('odd values in the storage are dropped')
  const bad = await open(browser, new Room(), 'd7777777', { saved: { 'progress.v1': '{"v":9,"save":"from the future"}' } }); await sleep(400); assert.equal((await bad.saved())['progress.v1'], '{"v":9,"save":"from the future"}'); await bad.close(); say('progress of a newer version is left alone')
  for (const g of [a2, b, c]) { await sleep(200); const s = await g.run(() => __qa.sent), big = Math.max(...s.map(x => x[1])); let most = 0; for (let i = 0, k = 0; i < s.length; i++) { while (s[i][0] - s[k][0] > 5000) k++; most = Math.max(most, (i - k + 1) / 5) } assert.ok(big <= 4096, 'size ' + big); assert.ok(most <= 20.5, 'rate ' + most); say(g.id + ' sent', `${s.length} messages, at most ${big} bytes and ${most.toFixed(1)} a second`) }
  // falling, waking up again, then a restart of the page
  await c.run(() => { window.seen = []; setInterval(() => { const s = IUArenaTest.state(); if (seen[seen.length - 1] !== s) seen.push(s) }, 30); G.player.spawnProt = 0; G.player.hp = 1; G.chars.damage(G.player, 1e6, null) }); await c.until(() => /wrecked,city/.test(seen.join()), null, 'being wrecked and getting up again'); say('wrecked and back in the city')
  await b.run(() => { G.ui.closePanels && G.ui.closePanels() }); await sleep(300); await b.shot('arena-phone-2'); for (const g of [a2, b, c]) { assert.equal(await g.run(() => __qa.blocked), ''); assert.ok(await g.run(() => document.documentElement.scrollWidth <= innerWidth + 5)) }
  assert.deepEqual(errors, []); say('no errors, nothing blocked, no network')
}
;(async () => {
  const browser = await chromium.launch(process.env.QA_GPU ? { args: ['--enable-gpu', '--ignore-gpu-blocklist', '--use-angle=d3d11'] } : {})
  try { await main(browser); console.log('OK · local simulation only') } finally { await browser.close() }
})().catch(e => { console.error(e); if (errors.length) console.error('Errors in the page:', errors.slice(0, 8)); process.exit(1) })
