// Makes arena/index.html, the IU Arena version of the game: one file with everything inside.   node tools/build-arena.cjs
// It takes index.html and its scripts in their own order and swaps only what Arena does differently:
//   js/store.js → js/arena/store.js + words.js    js/peer.js → js/arena/room.js + test.js    PeerJS, installer and web fonts are left out
const fs = require('node:fs'), path = require('node:path'), esbuild = require('esbuild')
const root = path.join(__dirname, '..'), read = f => fs.readFileSync(path.join(root, f), 'utf8').replace(/\r\n/g, '\n')
const SWAP = {
  'lib/three.min.js': [], 'lib/peerjs.min.js': [], 'js/install.js': [], // Three.js r149 comes from npm below, without the parts nobody uses
  'js/store.js': ['js/arena/store.js'], 'js/core.js': ['js/core.js', 'js/arena/words.js'], 'js/peer.js': ['js/arena/room.js'], 'js/main.js': ['js/main.js', 'js/arena/test.js']
}
const once = (s, a, b) => { const n = s.split(a).length - 1; if (n !== 1) throw new Error(`Expected once, found ${n} times: ${a}`); return s.replace(a, () => b) }

async function build() {
  let html = read('index.html')
  const files = [...html.matchAll(/<script src="([^"]+)"><\/script>\n/g)].map(m => m[1])
  for (const f of Object.keys(SWAP)) if (!files.includes(f)) throw new Error('index.html does not load ' + f)
  const parts = files.flatMap(f => SWAP[f] || [f])
  if (!parts.length || parts.some(f => !fs.existsSync(path.join(root, f)))) throw new Error('A script is missing')
  const textures = read('js/textures.js') // 4 MB of pictures as text: nothing to shorten
  const code = "import * as THREE from 'three';\n" + parts.filter(f => f !== 'js/textures.js').map(f => `// ${f}\n;${read(f)}`).join('\n')
  const out = await esbuild.build({
    stdin: { contents: code, resolveDir: root, sourcefile: 'arena.js' }, bundle: true, write: false, format: 'iife', platform: 'browser', target: 'es2020',
    minify: true, charset: 'utf8', legalComments: 'none', logLevel: 'warning'
  })
  const js = out.outputFiles[0].text

  html = html.replace(/<script src="[^"]+"><\/script>\n/g, '').replace(/<link [^>]*>\n/g, '').replace(/<meta name="(?:mobile-web-app|apple-mobile)[^>]*>\n/g, '').replace(/<meta name="claude:search"[^>]*>\n/, '')
  html = html.replace(/    <div class="row" id="inst"[^\n]*\n/, '')
  html = once(html, 'url(icons/loading.webp)', `url(data:image/webp;base64,${fs.readFileSync(path.join(root, 'icons/loading.webp')).toString('base64')})`)
  html = once(html, '<label for="nm">Your name</label>', '<label for="nm">Your nickname (not your real name)</label>')
  html = once(html, 'Everyone plays in the same city, so anyone online can join you.', 'Up to 8 players share one city.')
  html = once(html, 'Items, money, score and house are saved on this device.', 'Items, money, score and house are saved in your IU progress for this game.')
  html = once(html, 'mouse to look,', 'mouse to look (rest it at the left or right edge to go on turning),')
  html = once(html, ', <kbd>Esc</kbd> free the mouse.', ', <kbd>Esc</kbd> close a menu.')
  const three = read('node_modules/three/LICENSE').trim().replace(/--/g, '- -')
  html = once(html, '<head>\n', `<head>\n<!--\nWorld Cursed End, IU Arena version. Made by tools/build-arena.cjs, do not edit by hand.\nSurfaces: photo-scanned materials from polyhaven.com, public domain (CC0).\nThree.js r149:\n${three}\n-->\n`)
  const inline = s => s.replace(/<\/(script)/gi, '<\\/$1').replace(/<!--/g, '<\\!--')
  html = once(html, '</body>', `<script>${inline(textures)}</script>\n<script>${inline(js)}</script>\n</body>`)

  check(html, html.replace(textures, ''))
  fs.mkdirSync(path.join(root, 'arena'), { recursive: true }); return html
}
// what the Arena page must not contain
function check(html, lean) {
  const markup = html.replace(/<script>[\s\S]*?<\/script>/g, ''), outside = html.match(/https?:\/\/[^\s"'`)<]+/g) || []
  const odd = outside.filter(u => !/^https?:\/\/(?:www\.w3\.org\/)/.test(u)); if (odd.length) console.log('Addresses in the file (text only):', [...new Set(odd)].join(' '))
  for (const [what, re, text = lean] of [
    ['an address outside the file', /(?:src|href)\s*=\s*["']?(?!data:|#)[^"'\s>]|url\((?!data:|#)|@import/i, markup], ['network access', /\bfetch\s*\(|XMLHttpRequest|WebSocket|EventSource|sendBeacon|RTCPeerConnection|importScripts|\bnew Peer\b/],
    ['browser storage', /localStorage|sessionStorage|indexedDB|document\.cookie|caches\./], ['made-up code', /\beval\s*\(|new Function\b|\bFunction\s*\(/], ['a worker', /serviceWorker|new Worker|SharedWorker/],
    ['the page around the game', /window\.(?:parent|top)\b|\bparent\.postMessage/], ['a dialog', /(?:window\.|(?<![\w$.]))(?:alert|confirm|prompt)\s*\(/]
  ]) { const m = re.exec(text); if (m) throw new Error(`The Arena page contains ${what}: …${text.slice(Math.max(0, m.index - 60), m.index + 80)}…`) }
  if (Buffer.byteLength(html) > 16 * 1024 * 1024) throw new Error('Larger than 16 MiB')
}

build().then(html => {
  const f = path.join(root, 'arena/index.html'), old = fs.existsSync(f) ? fs.readFileSync(f, 'utf8') : ''
  if (process.argv.includes('--check')) { if (old !== html) throw new Error('arena/index.html is out of date. Run: npm run build:arena'); console.log('arena/index.html is up to date'); return }
  fs.writeFileSync(f, html); console.log(`arena/index.html ${(Buffer.byteLength(html) / 1048576).toFixed(2)} MiB${old === html ? ', unchanged' : ''}`)
}).catch(e => { console.error(e.message); process.exitCode = 1 })
