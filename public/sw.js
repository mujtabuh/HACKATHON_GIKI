// HaqAI service worker: offline app shell + cached programme data.
// Cloud AI endpoints are never faked offline.
const CACHE = 'haqai-v3';
const SHELL = ['/', '/index.html', '/icon.svg', '/manifest.webmanifest'];

self.addEventListener('install', (e) => {
  e.waitUntil(caches.open(CACHE).then((c) => c.addAll(SHELL)).then(() => self.skipWaiting()));
});
self.addEventListener('activate', (e) => {
  e.waitUntil(caches.keys().then((ks) => Promise.all(ks.filter((k) => k !== CACHE).map((k) => caches.delete(k)))).then(() => self.clients.claim()));
});

const offlineJSON = () => new Response(JSON.stringify({ ok: false, error: { code: 'offline', message: 'You are offline. New AI analysis needs an internet connection. Your saved guidance still works.' } }), { status: 503, headers: { 'content-type': 'application/json' } });

self.addEventListener('fetch', (e) => {
  const req = e.request;
  const url = new URL(req.url);
  if (req.method !== 'GET') {
    if (url.pathname.startsWith('/api/')) e.respondWith(fetch(req).catch(offlineJSON));
    return;
  }
  if (url.pathname === '/api/programmes' || url.pathname === '/api/health') {
    e.respondWith(fetch(req).then((res) => { const copy = res.clone(); caches.open(CACHE).then((c) => c.put(req, copy)); return res; }).catch(() => caches.match(req).then((r) => r || offlineJSON())));
    return;
  }
  if (req.mode === 'navigate' || url.pathname === '/' || url.pathname === '/index.html') {
    e.respondWith(fetch(req).then((res) => { const copy = res.clone(); caches.open(CACHE).then((c) => c.put('/index.html', copy)); return res; }).catch(() => caches.match('/index.html').then((r) => r || caches.match('/'))));
    return;
  }
  // Static assets & fonts: cache-first, then network (and store).
  e.respondWith(caches.match(req).then((hit) => hit || fetch(req).then((res) => {
    if ((res.ok || res.type === 'opaque') && (url.origin === location.origin || url.hostname.endsWith('gstatic.com') || url.hostname.endsWith('googleapis.com'))) {
      const copy = res.clone(); caches.open(CACHE).then((c) => c.put(req, copy));
    }
    return res;
  })));
});
