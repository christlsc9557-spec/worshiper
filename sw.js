// 인터넷이 없어도 열리게 한다. 앱 파일은 새 것을 먼저 받고, 안 되면 저장해 둔 것을 쓴다.
const OWN = 'conti-own-2', LIB = 'conti-lib-1';
const FILES = ['./', 'index.html', 'style.css', 'core.js', 'hymns.js', 'samples.js', 'paper.js', 'app.js', 'manifest.webmanifest', 'icon-180.png', 'icon-192.png', 'icon-512.png'];
const LIBS = [
  'https://cdn.jsdelivr.net/npm/abcjs@6.4.4/dist/abcjs-basic-min.js',
  'https://cdnjs.cloudflare.com/ajax/libs/jspdf/2.5.1/jspdf.umd.min.js',
  'https://cdnjs.cloudflare.com/ajax/libs/pdf.js/3.11.174/pdf.min.js',
  'https://cdnjs.cloudflare.com/ajax/libs/pdf.js/3.11.174/pdf.worker.min.js',
  'https://fonts.googleapis.com/css2?family=IBM+Plex+Sans+KR:wght@400;500;700&display=swap'
];
const HOSTS = ['cdn.jsdelivr.net', 'cdnjs.cloudflare.com', 'fonts.googleapis.com', 'fonts.gstatic.com'];

self.addEventListener('install', e => e.waitUntil((async () => {
  await (await caches.open(OWN)).addAll(FILES.map(f => new Request(f, { cache: 'reload' })));
  const lib = await caches.open(LIB);
  await Promise.allSettled(LIBS.map(u => lib.add(new Request(u, { mode: 'cors' }))));
  await self.skipWaiting();
})()));

self.addEventListener('activate', e => e.waitUntil((async () => {
  for (const k of await caches.keys()) if (k.startsWith('conti-') && k !== OWN && k !== LIB) await caches.delete(k);
  await self.clients.claim();
})()));

const own = async req => {
  const c = await caches.open(OWN), old = () => c.match(req, { ignoreSearch: true, ignoreVary: true });
  const net = fetch(req).then(r => { if (r.ok) c.put(req, r.clone()); return r; });
  net.catch(() => {});
  const slow = new Promise(r => setTimeout(r, 4000));
  try { return await Promise.race([net, slow.then(old).then(r => r || net)]); }
  catch (x) { const r = await old() || (req.mode === 'navigate' && await c.match('./')); if (r) return r; throw x; }
};
const lib = async req => {
  const c = await caches.open(LIB), hit = await c.match(req.url, { ignoreVary: true });
  if (hit) return hit;
  const r = await fetch(req.url, { mode: 'cors' }); if (r.ok) c.put(req.url, r.clone()); return r;
};
self.addEventListener('fetch', e => {
  if (e.request.method !== 'GET') return;
  const u = new URL(e.request.url);
  if (u.origin === location.origin) e.respondWith(own(e.request));
  else if (HOSTS.includes(u.hostname)) e.respondWith(lib(e.request));
});
