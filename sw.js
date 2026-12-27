const CACHE_NAME = 'zarephia-dictionary-pwa-v16-spring';
const APP_SHELL = ['./', './index.html', './manifest.webmanifest', './manifest.json', './translate.html', './translator.js', './tr.js', './book.js', './motion.js', './flip.wav', './magnifier.png', './page-flip.js', './views.css', './zarephia.woff2', './zrf-corpus.json', './icons/app-logo.jpg', './icons/app-logo.svg'];
// ไฟล์เสริม: เก็บเท่าที่ได้ ตัวไหนพลาดไม่ทำให้ติดตั้งล้ม
const EXTRAS = [
  'https://fonts.googleapis.com/css2?family=Noto+Serif+Thai:wght@400;700&family=Sarabun:wght@400;700&family=Charmonman:wght@400;700&display=swap',
  'https://cdn.jsdelivr.net/npm/@supabase/supabase-js@2',
  'https://fonts.googleapis.com/css2?family=Google+Sans:opsz,wght@17..18,400..700&family=IBM+Plex+Sans+Thai:wght@300;400;500;600;700&display=swap'
];
const CDN_HOSTS = ['cdn.jsdelivr.net', 'fonts.googleapis.com', 'fonts.gstatic.com'];

async function precacheExtras(cache) {
  await Promise.allSettled(EXTRAS.map(async url => {
    const res = await fetch(url);
    if (!res.ok) return;
    const css = url.includes('fonts.googleapis.com') ? await res.clone().text() : '';
    await cache.put(url, res);
    // เก็บไฟล์ฟอนต์ที่ CSS อ้างถึงด้วย
    const fonts = css.match(/https:\/\/fonts\.gstatic\.com[^)'"]+/g) || [];
    await Promise.allSettled(fonts.map(f => cache.add(f)));
  }));
}

self.addEventListener('install', event => {
  event.waitUntil(
    caches.open(CACHE_NAME)
      .then(cache => Promise.allSettled(APP_SHELL.map(u => cache.add(u))).then(() => precacheExtras(cache)))
      .then(() => self.skipWaiting())
  );
});

self.addEventListener('activate', event => {
  event.waitUntil(
    caches.keys()
      .then(keys => Promise.all(
        keys.filter(k => k !== CACHE_NAME).map(k => caches.delete(k))
      ))
      .then(() => self.clients.claim())
  );
});

self.addEventListener('fetch', event => {
  const req = event.request;
  if (req.method !== 'GET') return;
  const url = new URL(req.url);
  const sameOrigin = url.origin === self.location.origin;
  // คำขอไป Supabase ไม่แคชที่นี่ (ข้อมูลคำเก็บใน IndexedDB แล้ว)
  if (!sameOrigin && !CDN_HOSTS.includes(url.hostname)) return;

  if (sameOrigin && url.pathname.startsWith('/api/')) return;
  // เปิดจากแคชทันที แล้วอัปเดตเบื้องหลังไว้ใช้รอบหน้า
  const key = sameOrigin ? (url.pathname === '/' ? './index.html' : url.pathname) : req;
  const network = fetch(req).then(async res => {
    if (res && (res.ok || res.type === 'opaque')) {
      const cache = await caches.open(CACHE_NAME);
      await cache.put(key, res.clone());
    }
    return res;
  });
  event.waitUntil(network.catch(() => {}));
  event.respondWith(caches.match(key).then(cached => cached || network));
});
