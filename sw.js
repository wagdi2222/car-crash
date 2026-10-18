// عامل الخدمة: يحفظ ملفات اللعبة لتفتح بسرعة وتعمل دون إنترنت (اللعب الفردي).
// نجلب من الشبكة أولاً حتى تصل التحديثات فوراً، ونستخدم النسخة المحفوظة عند انقطاع الاتصال.
const CACHE = 'rimal-v1';

self.addEventListener('install', (e) => { self.skipWaiting(); });
self.addEventListener('activate', (e) => {
  e.waitUntil(caches.keys().then((keys) => Promise.all(keys.filter((k) => k !== CACHE).map((k) => caches.delete(k)))).then(() => self.clients.claim()));
});

self.addEventListener('fetch', (e) => {
  const req = e.request;
  if (req.method !== 'GET') return;
  const url = new URL(req.url);
  if (url.origin !== location.origin) return; // الخطوط والاتصال بالأصدقاء تمر مباشرة
  e.respondWith(
    fetch(req).then((res) => {
      if (res.ok) { const copy = res.clone(); caches.open(CACHE).then((c) => c.put(req, copy)); }
      return res;
    }).catch(() => caches.match(req).then((r) => r || caches.match('./')))
  );
});
