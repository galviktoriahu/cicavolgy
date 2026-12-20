/* Cicavölgy – offline működés.
   Az oldalt mindig a hálózatról kéri (így a legújabb változat jön), és csak net nélkül
   vagy nagyon lassú netnél veszi elő az elmentett példányt. */
const CACHE = 'cicavolgy-4';
const FILES = ['./', './three-r128.min.js', './allatok-2.bin', './manifest.webmanifest', './icon-192.png'];

self.addEventListener('install', e => {
  e.waitUntil(caches.open(CACHE)
    .then(c => c.addAll(FILES.map(f => new Request(f, { cache: 'no-cache' }))))
    .then(() => self.skipWaiting()));
});

self.addEventListener('activate', e => {
  e.waitUntil(caches.keys()
    .then(k => Promise.all(k.filter(n => n.startsWith('cicavolgy-') && n !== CACHE).map(n => caches.delete(n))))
    .then(() => self.clients.claim()));
});

async function page(e) {
  const cache = await caches.open(CACHE);
  const net = fetch(e.request.url, { cache: 'no-cache' }).then(async r => {
    if (r.ok) await cache.put('./', r.clone());
    return r;
  });
  e.waitUntil(net.catch(() => {}));
  const saved = await cache.match('./');
  if (!saved) return net;
  const slow = new Promise(ok => setTimeout(() => ok(saved), 5000));
  return Promise.race([net.then(r => r.ok ? r : saved, () => saved), slow]);
}

async function asset(req) {
  const cache = await caches.open(CACHE);
  const hit = await cache.match(req);
  if (hit) return hit;
  const r = await fetch(req);
  if (r.ok || r.type === 'opaque') cache.put(req, r.clone()).catch(() => {});
  return r;
}

self.addEventListener('fetch', e => {
  const r = e.request;
  if (r.method !== 'GET') return;
  const u = new URL(r.url);
  if (r.mode === 'navigate') {
    if (u.origin === location.origin && /\/(index\.html)?$/.test(u.pathname)) e.respondWith(page(e));
  } else if (u.pathname.endsWith('/three-r128.min.js') || u.pathname.endsWith('.bin') || u.pathname.endsWith('.png') || /^fonts\.(googleapis|gstatic)\.com$/.test(u.hostname)) e.respondWith(asset(r));
});
