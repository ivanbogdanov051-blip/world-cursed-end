// Checks that the web page version (index.html, as on GitHub Pages) still works: node qa/pages.cjs
// The first part runs without any outside connection. With --online two players also meet over PeerJS, in a city of their own.
const assert = require('node:assert/strict'), fs = require('node:fs'), path = require('node:path'), http = require('node:http')
const { chromium } = require('playwright')
const root = path.join(__dirname, '..'), errors = [], sleep = n => new Promise(r => setTimeout(r, n)), say = (w, m) => console.log('ok  ' + w + (m == null ? '' : ': ' + m))
const TYPE = { '.html': 'text/html', '.js': 'text/javascript', '.webp': 'image/webp', '.png': 'image/png', '.webmanifest': 'application/manifest+json' }
const server = http.createServer((q, r) => { const f = path.join(root, decodeURIComponent(q.url.split('?')[0]).replace(/\/$/, '/index.html')); if (!f.startsWith(root + path.sep) || !fs.existsSync(f)) { r.writeHead(404); return r.end() } r.writeHead(200, { 'content-type': TYPE[path.extname(f)] || 'application/octet-stream' }); fs.createReadStream(f).pipe(r) })

async function main(browser, url) {
  const open = async (ctx, online) => {
    if (!online) await ctx.route(u => !u.href.startsWith(url) && !/^(data|blob):/.test(u.href), r => r.abort())
    const p = await ctx.newPage(); p.setDefaultTimeout(240000); p.on('pageerror', e => errors.push(e.message)); await p.goto(url); await p.waitForFunction(() => document.getElementById('load').className.includes('out')); return p
  }
  for (const phone of [false, true]) {
    const ctx = await browser.newContext({ viewport: phone ? { width: 390, height: 844 } : { width: 1280, height: 720 }, isMobile: phone, hasTouch: phone, serviceWorkers: 'block' })
    // progress of an earlier version, as it lies on the players' devices
    await ctx.addInitScript(() => { if (!localStorage.getItem('wce_save')) { localStorage.setItem('wce_save', JSON.stringify({ v: 1, inv: [[0, 5], [7, 0]], sel: 1, worn: [], cash: 1234, score: 77, home: { up: { d: 2, c: 1 }, box: [[[9, 0]], [], []] } })); localStorage.setItem('wce_found', '[1,2,3]'); localStorage.setItem('wce_name', 'Tester') } })
    const p = await open(ctx); assert.equal(await p.evaluate(() => typeof IUArenaTest + typeof G.arena), 'undefinedundefined'); assert.equal(await p.inputValue('#nm'), 'Tester')
    const b = p.locator('#bsolo'); await (phone ? b.tap() : b.click()); await p.waitForFunction(() => G.game.state === 'play')
    assert.deepEqual(await p.evaluate(() => [G.home.cash, G.game.score, G.player.inv.map(s => s.id), G.home.saved.up.d, G.game.found.has(3)]), [1234, 77, [0, 7], 2, true]); say((phone ? 'phone' : 'desktop') + ': starts and goes on from an old wce_save')
    const x = await p.evaluate(() => G.player.pos.toArray()); if (phone) await p.evaluate(() => { G.input.joy.y = -1 }); else await p.keyboard.down('KeyW'); await sleep(1500); if (phone) await p.evaluate(() => { G.input.joy.y = 0 }); else await p.keyboard.up('KeyW')
    const z = await p.evaluate(() => G.player.pos.toArray()); assert.ok(Math.hypot(x[0] - z[0], x[2] - z[2]) > 1); await p.evaluate(() => { G.home.cash = 4321; G.save.write() })
    await p.reload(); await p.waitForFunction(() => document.getElementById('load').className.includes('out')); assert.equal(await p.evaluate(() => JSON.parse(localStorage.getItem('wce_save')).cash), 4321)
    await (phone ? p.locator('#bplay').tap() : p.locator('#bplay').click()); await p.waitForFunction(() => G.game.state === 'play'); assert.equal(await p.evaluate(() => G.home.cash), 4321); say((phone ? 'phone' : 'desktop') + ': walks, saves, reloads, and Play free for all starts without a connection'); await ctx.close()
  }
  if (process.argv.includes('--online')) {
    const pre = 'wctest-' + Math.random().toString(36).slice(2) + '-', P = []
    for (const n of ['One', 'Two']) { const c = await browser.newContext({ serviceWorkers: 'block' }), p = await open(c, true); await p.evaluate(pre => { G.net.prefix = pre }, pre); await p.fill('#nm', n); await p.click('#bplay'); await p.waitForFunction(m => G.net.mode === m, n === 'One' ? 'host' : 'client'); P.push(p) }
    await P[0].waitForFunction(() => [...G.net.info.values()].some(i => i.name === 'Two')); assert.equal(await P[0].evaluate(() => G.world.seed), await P[1].evaluate(() => G.world.seed)); await P[0].evaluate(() => G.game.emote(0))
    await P[1].waitForFunction(() => G.chars.byId.get(G.net.hostId).emote === 0); say('two players meet over PeerJS and see each other wave')
    await P[0].close(); await P[1].waitForFunction(() => G.net.mode === 'host'); say('the host left, the other one carries on')
  }
  assert.deepEqual(errors, [])
}
;(async () => {
  await new Promise(r => server.listen(0, '127.0.0.1', r)); const browser = await chromium.launch(process.env.QA_GPU ? { args: ['--enable-gpu', '--ignore-gpu-blocklist', '--use-angle=d3d11'] } : {})
  try { await main(browser, `http://127.0.0.1:${server.address().port}/`); console.log('OK · web page version') } finally { await browser.close(); server.close() }
})().catch(e => { console.error(e, errors.slice(0, 5)); process.exitCode = 1 })
