// 電波なし（機内モード）でも開けるようにする仕組み（2026-12-23）
// 電波があるときは新しい版を取りに行き、取れたら控えを入れ替える。
// 電波が無い・3秒で返事が無いときは、iPhoneに残した控えを出す。
const CACHE = 'daikucalc-v1';
const FILES = ['./', './index.html', './icon.png'];

self.addEventListener('install', e => {
  e.waitUntil(caches.open(CACHE).then(c => c.addAll(FILES)).then(() => self.skipWaiting()));
});

self.addEventListener('activate', e => {
  e.waitUntil(
    caches.keys()
      .then(keys => Promise.all(keys.filter(k => k !== CACHE).map(k => caches.delete(k))))
      .then(() => self.clients.claim())
  );
});

self.addEventListener('fetch', e => {
  const req = e.request;
  if (req.method !== 'GET' || new URL(req.url).origin !== location.origin) return;
  e.respondWith((async () => {
    const cache = await caches.open(CACHE);
    // 機内モードなど電波が無いと分かっているときは、通信せずに控えを出す
    // （通信しようとすると、iPhoneが「機内モードをオフにするか…」のお知らせを出すため）
    if (self.navigator.onLine === false) {
      const hit = await cache.match(req, { ignoreSearch: true })
        || (req.mode === 'navigate' && await cache.match('./index.html'));
      if (hit) return hit;
    }
    try {
      const res = await Promise.race([
        fetch(req),
        new Promise((_, ng) => setTimeout(() => ng(new Error('timeout')), 3000)),
      ]);
      if (res && res.ok) cache.put(req, res.clone());
      return res;
    } catch (err) {
      const hit = await cache.match(req, { ignoreSearch: true });
      if (hit) return hit;
      // ページを開くときは、どのURLで来ても控えのページを出す
      if (req.mode === 'navigate') {
        const page = await cache.match('./index.html') || await cache.match('./');
        if (page) return page;
      }
      throw err;
    }
  })());
});
