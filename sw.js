// Keeps a copy of the pages so the card games (against bots) and the space game open without a connection.
// The network is always asked first; the copy is only a fallback.
const CACHE = 'atumaa-v15';
const MUSIC = 'atumaa-music'; // the tracks live apart, so a new version of the pages does not throw them away
const CORE = ['./', 'index.html', 'style.css', 'game.js', 'favicon.svg', 'manifest.webmanifest', 'icon-192.png',
  'cards/', 'cards/index.html', 'cards/cards.css', 'cards/cards.js', 'cards/engine.js', 'cards/betting.js', 'cards/bridge.js', 'cards/boards.js', 'cards/shop.js', 'cards/poison.js', 'cards/p2p.js',
  'music/prelude.mp3'];

self.addEventListener('install', (e) => {
  e.waitUntil(Promise.all(CORE.map((u) => caches.open(u.startsWith('music/') ? MUSIC : CACHE).then((c) => c.add(u)).catch(() => {}))).then(() => self.skipWaiting()));
});
self.addEventListener('activate', (e) => {
  e.waitUntil(caches.keys().then((ks) => Promise.all(ks.filter((k) => k !== CACHE && k !== MUSIC).map((k) => caches.delete(k)))).then(() => self.clients.claim()));
});

// a page is kept under its address without the query (?home=1 and the like)
const keyOf = (req) => { const u = new URL(req.url); return req.mode === 'navigate' || u.pathname.endsWith('/') || u.pathname.endsWith('.html') ? u.origin + u.pathname : req.url; };

// music is asked for in pieces; a piece is cut from the whole file kept here
async function music(req) {
  const c = await caches.open(MUSIC), range = req.headers.get('range');
  let hit = await c.match(req.url);
  if (!hit) {
    try {
      const res = await fetch(req);
      if (res.status === 200) c.put(req.url, res.clone()); else if (res.ok) fetch(req.url).then((full) => { if (full.status === 200) c.put(req.url, full); }).catch(() => {});
      return res;
    } catch (e) { return new Response('', { status: 504 }); }
  }
  if (!range) return hit;
  const buf = await hit.arrayBuffer(), m = /bytes=(\d*)-(\d*)/.exec(range) || [];
  const start = m[1] ? +m[1] : Math.max(0, buf.byteLength - +m[2]), end = m[1] && m[2] ? Math.min(+m[2], buf.byteLength - 1) : buf.byteLength - 1;
  if (start > end) return new Response('', { status: 416, headers: { 'Content-Range': 'bytes */' + buf.byteLength } });
  return new Response(buf.slice(start, end + 1), { status: 206, headers: { 'Content-Type': 'audio/mpeg', 'Accept-Ranges': 'bytes', 'Content-Length': String(end - start + 1), 'Content-Range': `bytes ${start}-${end}/${buf.byteLength}` } });
}

self.addEventListener('fetch', (e) => {
  const req = e.request, u = new URL(req.url);
  if (req.method !== 'GET' || u.origin !== location.origin) return;
  if (u.pathname.includes('/music/')) return e.respondWith(music(req));
  e.respondWith((async () => {
    const c = await caches.open(CACHE), key = keyOf(req);
    try {
      const res = await fetch(req);
      if (res.status === 200) c.put(key, res.clone());
      return res;
    } catch (err) {
      return (await c.match(key)) || new Response('Offline', { status: 503, headers: { 'Content-Type': 'text/plain' } });
    }
  })());
});
