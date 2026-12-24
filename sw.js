// Pacu Kebun: simpan fail supaya game boleh dimain offline.
// index.html sentiasa cuba ambil versi baharu dahulu. Untuk fail lain
// (ikon, font, three.min.js), naikkan nombor VERSI apabila ia berubah.
const VERSI = 'v1';
const CACHE = 'pacu-kebun-' + VERSI;
const FAIL = ['./', 'three.min.js', 'manifest.webmanifest',
  'fonts/lilita-one-latin-400-normal.woff2', 'fonts/nunito-latin-700-normal.woff2',
  'icons/icon-192.png', 'icons/icon-512.png', 'icons/maskable-512.png', 'icons/apple-touch-icon.png'];

self.addEventListener('install', e => {
  e.waitUntil(caches.open(CACHE)
    .then(c => c.addAll(FAIL.map(f => new Request(f, { cache: 'reload' }))))
    .then(() => self.skipWaiting()));
});

self.addEventListener('activate', e => {
  // Buang cache lama game ini sahaja. Domain github.io dikongsi dengan PWA lain.
  e.waitUntil(caches.keys()
    .then(k => Promise.all(k.filter(n => n.startsWith('pacu-kebun-') && n !== CACHE).map(n => caches.delete(n))))
    .then(() => self.clients.claim()));
});

async function halaman(req) {
  const c = await caches.open(CACHE);
  const net = fetch(req, { cache: 'no-cache' }).then(async r => {
    if (r.ok) await c.put('./', r.clone());
    return r;
  });
  net.catch(() => {});
  const simpan = await c.match('./');
  if (!simpan) return net;
  // Talian perlahan: guna salinan simpanan selepas 3 saat.
  const lambat = new Promise(ok => setTimeout(() => ok(simpan.clone()), 3000));
  return Promise.race([net.then(r => r.ok ? r : simpan.clone()).catch(() => simpan.clone()), lambat]);
}

// PWA lain di domain github.io yang sama boleh memadam cache game ini.
// Setiap kali game dibuka dengan internet, isi semula fail yang hilang.
async function pulih() {
  const c = await caches.open(CACHE);
  for (const f of FAIL) {
    if (!(await c.match(f))) await c.add(new Request(f, { cache: 'no-cache' })).catch(() => {});
  }
}

self.addEventListener('fetch', e => {
  const u = new URL(e.request.url);
  if (e.request.method !== 'GET' || u.origin !== location.origin) return;
  if (e.request.mode === 'navigate') {
    const r = halaman(e.request);
    e.respondWith(r);
    e.waitUntil(r.then(pulih, () => {}));
    return;
  }
  e.respondWith(caches.open(CACHE).then(c => c.match(e.request)).then(r => r || fetch(e.request)));
});
