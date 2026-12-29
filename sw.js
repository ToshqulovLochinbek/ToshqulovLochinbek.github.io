/* Service worker: ilovani tez ochish va telefonga o'rnatish uchun.
   Strategiyalar:
   - Ilova fayllari (index.html, css, js): AVVAL INTERNETDAN (network-first). Internet bo'lsa doim
     eng yangi versiya keladi; internet sekin yoki yo'q bo'lsa, saqlangan nusxa ochiladi.
   - MediaPipe kutubxonasi va qo'l modeli (versiyasi URL ichida, hech qachon o'zgarmaydi):
     AVVAL KESHDAN (cache-first). ~10 MB faqat bir marta yuklanadi, keyin kamera tez yoqiladi.
   - Qolganlari (Azure ovozi, tashqi videolar, ro'yxatda yo'q fayllar): service worker aralashmaydi.
   Keshga faqat quyidagi ro'yxatdagi fayllar tushadi va manzildagi "?..." qismi hisobga olinmaydi: aks holda
   har xil "?x=1", "?x=2" havolalar bilan telefon xotirasini keraksiz nusxalarga to'ldirib yuborish mumkin edi.
   GitHub Pages har faylni brauzerga 10 daqiqaga keshlatadi (max-age=600). Shuning uchun fayllar har safar serverdan
   "o'zgardimi?" deb so'raladi ('no-cache'; o'zgarmagan fayl qayta yuklanmaydi) va sahifaga ham shu belgi bilan beriladi
   (live): aks holda yangilanishdan keyin yangi sahifa eski dastur fayllari bilan aralashib qolishi mumkin edi.
   Fayllar ro'yxati o'zgarsa yoki keshni tozalash kerak bo'lsa, VERSION ni oshiring. */
const VERSION = 'v17';
const APP = 'ishora-app-' + VERSION;
const MODELS = 'ishora-models-v1';
const SHELL = [
  './', 'index.html', 'privacy.html', 'consent.html', 'manifest.webmanifest', 'css/style.css', 'css/doc.css',
  'js/core.js', 'js/db.js', 'js/recognize.js', 'js/train.js', 'js/dataset.js', 'js/import.js', 'js/vidtrain.js', 'js/lesson.js', 'js/engine.js', 'js/pose.js', 'js/camera.js', 'js/correct.js', 'js/nn.js',
  'js/conversation.js', 'js/chat.js', 'js/a11y.js', 'js/ui.js', 'js/text2sign.js', 'js/server.js', 'js/grammar.js', 'js/privacy.js', 'js/feedback.js', 'js/pwa.js', 'js/main.js', 'js/doc.js',
  'icons/icon.svg', 'icons/icon-192.png', 'icons/icon-512.png', 'icons/apple-touch-icon.png'
];
const OWN = new Set(SHELL.map(p => new URL(p, self.registration.scope).href));
const DATA = new URL('data/', self.registration.scope).href;   // lug'at fayllari (bo'lsa)
const IMMUTABLE = [
  /^https:\/\/cdn\.jsdelivr\.net\/npm\/@mediapipe\/[a-z-]+@[\d.]+\//,
  /^https:\/\/storage\.googleapis\.com\/mediapipe-models\//
];

self.addEventListener('install', e => {
  const fresh = SHELL.map(u => new Request(u, { cache: 'reload' }));   // brauzer keshidagi eski nusxalar emas
  e.waitUntil(caches.open(APP).then(c => c.addAll(fresh)).then(() => self.skipWaiting()));
});

self.addEventListener('activate', e => {
  e.waitUntil(caches.keys()
    .then(keys => Promise.all(keys.filter(k => k !== APP && k !== MODELS).map(k => caches.delete(k))))
    .then(() => self.clients.claim()));
});

self.addEventListener('fetch', e => {
  const req = e.request;
  if (req.method !== 'GET') return;
  const url = new URL(req.url);

  if (IMMUTABLE.some(r => r.test(req.url))) { e.respondWith(cacheFirst(req)); return; }
  const key = url.origin + url.pathname;
  if ((OWN.has(key) || key.startsWith(DATA)) && !req.headers.has('range')) { e.respondWith(networkFirst(req, key)); return; }
});

async function cacheFirst(req) {
  const c = await caches.open(MODELS);
  const hit = await c.match(req);
  if (hit) return hit;
  const res = await fetch(req);
  if (res.ok) c.put(req, res.clone()).catch(() => {});   // joy yetmasa ham fayl ishlatiladi
  return res;
}

async function networkFirst(req, key) {
  const c = await caches.open(APP);
  try {
    const res = await fetchWithTimeout(req.url, { cache: 'no-cache', redirect: req.redirect }, 4000);
    if (res.ok) c.put(key, res.clone()).catch(() => {});
    return live(res);
  } catch (err) {
    const hit = await c.match(key);
    if (hit) return live(hit);
    throw err;
  }
}

// "10 daqiqa yangi" belgisi olib tashlanadi: aks holda brauzer keyingi ochilishda faylni o'z xotirasidan olib, bu yerga murojaat ham qilmaydi
function live(res) {
  if (res.type !== 'basic') return res;   // masalan, boshqa manzilga yo'naltirish: brauzer o'zi hal qiladi
  const headers = new Headers(res.headers); headers.set('Cache-Control', 'no-cache');
  return new Response(res.body, { status: res.status, statusText: res.statusText, headers });
}

function fetchWithTimeout(url, opt, ms) {
  return new Promise((ok, no) => {
    const t = setTimeout(() => no(new Error('timeout')), ms);
    fetch(url, opt).then(r => { clearTimeout(t); ok(r); }, e => { clearTimeout(t); no(e); });
  });
}
