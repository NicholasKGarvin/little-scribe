// Offline cache: the app makes no network requests besides its own files.
// Voice clips are cached the first time each one plays.
const CACHE = 'little-scribe-v4';
const FILES = ['./', 'index.html', 'manifest.webmanifest', 'icon-96.png', 'icon-180.png', 'icon-512.png', 'assets/garden.jpg', 'assets/owl_a.png', 'assets/owl_b.png', 'assets/owl_happy.png', 'assets/star.png', 'assets/flower_pink.png', 'assets/flower_orange.png', 'assets/flower_purple.png', 'assets/flower_blue.png', 'assets/themes/brush.png', 'assets/themes/lantern.png', 'assets/themes/mugunghwa.png', 'assets/themes/gimbap.png', 'assets/themes/subway.png', 'assets/words/word_a.png', 'assets/words/word_b.png', 'assets/words/word_c.png', 'assets/words/word_d.png', 'assets/words/word_e.png', 'assets/words/word_f.png', 'assets/words/word_g.png', 'assets/words/word_h.png', 'assets/words/word_i.png', 'assets/words/word_j.png', 'assets/words/word_k.png', 'assets/words/word_l.png', 'assets/words/word_m.png', 'assets/words/word_n.png', 'assets/words/word_o.png', 'assets/words/word_p.png', 'assets/words/word_q.png', 'assets/words/word_r.png', 'assets/words/word_s.png', 'assets/words/word_t.png', 'assets/words/word_u.png', 'assets/words/word_v.png', 'assets/words/word_w.png', 'assets/words/word_x.png', 'assets/words/word_y.png', 'assets/words/word_z.png'];
self.addEventListener('install', e => e.waitUntil(caches.open(CACHE).then(c => c.addAll(FILES)).then(() => self.skipWaiting())));
self.addEventListener('activate', e => e.waitUntil(caches.keys().then(ks => Promise.all(ks.filter(k => k !== CACHE).map(k => caches.delete(k)))).then(() => self.clients.claim())));
self.addEventListener('fetch', e => {
  if (e.request.method !== 'GET') return;
  e.respondWith(fetch(e.request).then(r => { const copy = r.clone(); caches.open(CACHE).then(c => c.put(e.request, copy)); return r; })
    .catch(() => caches.match(e.request, { ignoreSearch: true })));
});
