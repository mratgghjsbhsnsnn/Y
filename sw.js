const CACHE_NAME = 'zarephia-dictionary-pwa-v5-offline';
const APP_SHELL = ['./', './index.html', './manifest.webmanifest', './manifest.json'];
// ไฟล์เสริม: เก็บเท่าที่ได้ ตัวไหนพลาดไม่ทำให้ติดตั้งล้ม
const EXTRAS = [
  'https://cdn.jsdelivr.net/npm/@supabase/supabase-js@2',
  'https://fonts.googleapis.com/css2?family=Google+Sans:opsz,wght@17..18,400..700&family=IBM+Plex+Sans+Thai:wght@300;400;500;600;700&display=swap',
  './icons/app-logo.png'
];
const CDN_HOSTS = ['cdn.jsdelivr.net', 'fonts.googleapis.com', 'fonts.gstatic.com', 'i.ibb.co'];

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
      .then(cache => cache.addAll(APP_SHELL).then(() => precacheExtras(cache)))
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

  if (req.mode === 'navigate') {
    const network = fetch(req, {cache:'no-store'}).then(res => {
      if (res && res.ok) {
        const copy = res.clone();
        caches.open(CACHE_NAME).then(c => c.put('./index.html', copy)).catch(()=>{});
      }
      return res;
    });
    const cached = () => caches.match('./index.html');
    // เน็ตช้าเกิน 3 วินาที ให้เปิดจากแคชเลย
    const slow = new Promise(resolve => setTimeout(resolve, 3000)).then(cached);
    event.respondWith(
      Promise.race([network, slow.then(res => res || network)])
        .catch(() => cached().then(res => res || new Response('Offline', {status:503})))
    );
    return;
  }

  event.respondWith(
    caches.match(req).then(cached => {
      if (cached) return cached;
      return fetch(req).then(res => {
        if (res && (res.ok || res.type === 'opaque')) {
          const copy = res.clone();
          caches.open(CACHE_NAME).then(c => c.put(req, copy)).catch(()=>{});
        }
        return res;
      });
    })
  );
});
