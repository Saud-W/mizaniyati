/* ميزانيتي — offline copy of the app, and notifications from the server. */
const V = 'mizaniyati-v10';
const SHELL = ['./', './index.html', './app.webmanifest', './coin-180.png', './coin-192.png', './coin-512.png'];
const HOME = () => caches.open(V).then(c => c.match('./index.html'));
self.addEventListener('install', e => {
  e.waitUntil(caches.open(V).then(c => c.addAll(SHELL.map(u => new Request(u, { cache: 'reload' })))).then(() => self.skipWaiting()));
});
self.addEventListener('activate', e => {
  e.waitUntil(caches.keys().then(ks => Promise.all(ks.filter(k => k !== V).map(k => caches.delete(k)))).then(() => self.clients.claim()));
});
self.addEventListener('fetch', e => {
  const r = e.request;
  if (r.method !== 'GET') return;
  const u = new URL(r.url), root = new URL(self.registration.scope).pathname;
  if (r.mode === 'navigate') {
    if (u.origin !== location.origin || (u.pathname !== root && u.pathname !== root + 'index.html')) return;
    /* the newest version when online; the saved copy when offline, or when the network takes too long */
    const net = fetch(r.url, { cache: 'no-cache' }).then(res => {
      if (!res.ok) return HOME().then(hit => hit || res);
      const copy = res.clone();
      return caches.open(V).then(c => c.put('./index.html', copy)).then(() => res, () => res);
    });
    const slow = new Promise(done => setTimeout(done, 5000)).then(HOME).then(hit => hit || net);
    e.respondWith(Promise.race([net, slow]).catch(() => HOME().then(hit => hit || net)));
    e.waitUntil(net.catch(() => {}));
    return;
  }
  if (u.origin === location.origin || /(^|\.)(fonts\.(googleapis|gstatic)\.com|cdn\.jsdelivr\.net)$/.test(u.hostname)) {
    e.respondWith(caches.match(r).then(hit => hit || fetch(r).then(res => {
      if (res.ok || res.type === 'opaque') { const copy = res.clone(); caches.open(V).then(c => c.put(r, copy)); }
      return res;
    })));
  }
});
self.addEventListener('push', e => {
  let d = {};
  try { d = e.data ? e.data.json() : {}; } catch (_) { d = { title: 'ميزانيتي', body: e.data ? e.data.text() : '' }; }
  e.waitUntil(self.registration.showNotification(d.title || 'ميزانيتي', {
    body: d.body || '', tag: d.tag || undefined, icon: 'coin-192.png', badge: 'coin-192.png', dir: 'auto', data: { url: d.url || './#review' }
  }));
});
self.addEventListener('notificationclick', e => {
  e.notification.close();
  const url = new URL((e.notification.data && e.notification.data.url) || './#review', self.registration.scope).href;
  e.waitUntil(self.clients.matchAll({ type: 'window', includeUncontrolled: true }).then(list => {
    const go = new URL(url).hash.slice(1) || 'home';
    for (const c of list) { if (c.url.startsWith(self.registration.scope)) { c.postMessage({ go }); return c.focus(); } }
    return self.clients.openWindow(url);
  }));
});
