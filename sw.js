// Lets the game be installed and played offline. Online it always asks the server first, so updates arrive
// without changing anything here. A new game file only needs adding to FILES.
const CACHE = 'wce-1', FONTS = 'wce-fonts';
const FILES = ['./', 'manifest.webmanifest', 'icons/icon-32.png', 'icons/icon-192.png', 'icons/apple-180.png', 'icons/loading.webp',
  'lib/three.min.js', 'lib/peerjs.min.js',
  ...['store', 'textures', 'core', 'post', 'world', 'physics', 'fx', 'chars', 'emotes', 'survive', 'items', 'models', 'arsenal', 'arsenal2', 'ultra', 'specials', 'moveset', 'gear', 'itemlook', 'home', 'save', 'bots', 'botchat', 'life', 'chaos', 'net', 'peer', 'ui', 'teleport', 'main', 'install'].map(f => `js/${f}.js`)];

self.addEventListener('install', e => e.waitUntil(
  caches.open(CACHE).then(c => c.addAll(FILES)).then(() => self.skipWaiting())));

self.addEventListener('activate', e => e.waitUntil(
  caches.keys().then(ks => Promise.all(ks.filter(k => k.startsWith('wce-') && k !== CACHE && k !== FONTS).map(k => caches.delete(k))))
    .then(() => self.clients.claim())));

async function page(req) {
  const cache = await caches.open(CACHE);
  try {
    const res = req.mode === 'navigate' ? await fetch(req) : await fetch(req, { cache: 'no-cache' });
    if (res.ok && res.status === 200 && !res.redirected) await cache.put(req, res.clone()).catch(() => { });
    return res;
  } catch (err) {
    const hit = await cache.match(req, { ignoreSearch: true }) || (req.mode === 'navigate' && await cache.match('./'));
    if (hit) return hit;
    throw err;
  }
}
async function font(req) {
  const cache = await caches.open(FONTS), hit = await cache.match(req);
  if (hit) return hit;
  const res = await fetch(req.url, { mode: 'cors', credentials: 'omit' });
  if (res.ok) await cache.put(req, res.clone()).catch(() => { });
  return res;
}
self.addEventListener('fetch', e => {
  const req = e.request, url = new URL(req.url);
  if (req.method !== 'GET') return;
  if (url.origin === location.origin) e.respondWith(page(req));
  else if (/^fonts\.(googleapis|gstatic)\.com$/.test(url.hostname)) e.respondWith(font(req));
});
