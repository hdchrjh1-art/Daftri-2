/* sw.js - تخزين مؤقت للتطبيق عشان يشتغل أوفلاين. غيّر رقم النسخة V لما تحدّث التطبيق. */
const V = 'daftari-v106';
/* ملفات خلفية الكاميرا (MediaPipe): بتتخزن أول مرة وبتضل حتى لو تغيّر V */
const MP = 'daftari-mediapipe';
const SHELL = ['./', 'index.html', 'manifest.webmanifest', 'icon-192.png', 'icon-512.png', 'apple-touch-icon.png'];

self.addEventListener('install', e => {
  e.waitUntil(
    caches.open(V)
      .then(c => Promise.all(SHELL.map(u => c.add(u).catch(() => {}))))
      .then(() => self.skipWaiting())
  );
});

self.addEventListener('activate', e => {
  e.waitUntil(
    caches.keys()
      .then(ks => Promise.all(ks.filter(k => k !== V && k !== MP).map(k => caches.delete(k))))
      .then(() => self.clients.claim())
  );
});

/* مصدر التطبيق + pdf.js من cdnjs: بيرجع النسخة المخزّنة فوراً وبيحدّثها بالخلفية */
self.addEventListener('fetch', e => {
  const r = e.request;
  if (r.method !== 'GET') return;
  const u = new URL(r.url);
  if (u.pathname.endsWith('/version.json')) return; /* دايماً من السيرفر (التحديث الإجباري) */
  if ((u.hostname === 'cdn.jsdelivr.net' && u.pathname.startsWith('/npm/@mediapipe/')) ||
      (u.hostname === 'storage.googleapis.com' && u.pathname.startsWith('/mediapipe-models/')) ||
      (u.hostname === 'huggingface.co' && u.pathname.startsWith('/litert-community/MediaPipe-'))) {
    e.respondWith(caches.open(MP).then(async c => {
      const hit = await c.match(r);
      if (hit) return hit;
      const res = await fetch(r);
      if (res.ok) e.waitUntil(c.put(r, res.clone()));
      return res;
    }));
    return;
  }
  if (u.origin !== location.origin && u.hostname !== 'cdnjs.cloudflare.com') return;
  e.respondWith(
    caches.open(V).then(async c => {
      const hit = await c.match(r);
      const net = fetch(r).then(res => {
        if (res && (res.ok || res.type === 'opaque')) c.put(r, res.clone());
        return res;
      }).catch(() => null);
      if (hit) { e.waitUntil(net); return hit; }
      const res = await net;
      if (res) return res;
      if (r.mode === 'navigate') {
        const f = (await c.match('index.html')) || (await c.match('./'));
        if (f) return f;
      }
      return Response.error();
    })
  );
});
