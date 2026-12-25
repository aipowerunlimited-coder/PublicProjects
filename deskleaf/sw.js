'use strict';
/* Keeps a complete copy of one version for offline use. The build fills in the list and the version,
   so any changed file makes a new version. Each file must match its SHA-256 or the update is refused. */
const VERSION = '__VERSION__', FILES = /*FILES*/{};
const CACHE = 'deskleaf-' + VERSION, at = p => new URL(p, self.registration.scope).href;
addEventListener('install', e => e.waitUntil(caches.open(CACHE).then(c => Promise.all(Object.entries(FILES).map(async ([p, integrity]) => {
  const r = await fetch(new Request(at(p), { cache: 'no-cache', integrity })); if (!r.ok) throw Error(p + ' ' + r.status); await c.put(at(p), r);
})))));
addEventListener('activate', e => e.waitUntil((async () => {
  for (const k of await caches.keys()) if (k.startsWith('deskleaf-') && k !== CACHE) await caches.delete(k);
  await clients.claim();
})()));
addEventListener('message', e => { if (e.data === 'activate') skipWaiting(); });
addEventListener('fetch', e => {
  if (e.request.method !== 'GET' || !e.request.url.startsWith(self.registration.scope)) return;
  const u = new URL(e.request.url); u.search = u.hash = ''; if (u.pathname.endsWith('/')) u.pathname += 'index.html';
  e.respondWith(caches.open(CACHE).then(c => c.match(u.href)).then(r => r || fetch(e.request)));
});
