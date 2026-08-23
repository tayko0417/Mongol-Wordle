/* ============================================================
   Монгол Wordle — service worker
   1) Offline кэш (өмнөх хэвээр)
   2) Өдрийн сануулга — хуудас хаалттай үед мэдэгдэл харуулах
   Тоглоомын логикт огт хамаагүй.
   Кэшлэсэн файл өөрчлөгдвөл CACHE_NAME-ийн дугаарыг ахиулна.
   ============================================================ */

import {
  nextLocalMidnight,
  checkReminder
} from './reminder-logic.js';

const CACHE_NAME = 'mongol-wordle-v3';
const CACHE_PREFIX = 'mongol-wordle-';

const PRECACHE_URLS = [
  './index.html',
  './styles.css',
  './words.js',
  './logic.js',
  './app.js',
  './manifest.webmanifest'
];

const REMINDER_TAG = 'mw-daily-reminder';

/* ============================================================
   Сануулгын төлөв — IndexedDB (хуудас ба SW хоёулаа хандана)
   ============================================================ */

const DB_NAME = 'mw-reminder';
const STORE = 'state';

function idb(mode, fn) {
  return new Promise((resolve, reject) => {
    let open;
    try { open = indexedDB.open(DB_NAME, 1); }
    catch (e) { reject(e); return; }
    open.onupgradeneeded = () => {
      if (!open.result.objectStoreNames.contains(STORE)) open.result.createObjectStore(STORE);
    };
    open.onerror = () => reject(open.error);
    open.onsuccess = () => {
      const db = open.result;
      let req;
      try {
        const tx = db.transaction(STORE, mode);
        req = fn(tx.objectStore(STORE));
        tx.oncomplete = () => { db.close(); resolve(req && req.result); };
        tx.onerror = () => { db.close(); reject(tx.error); };
      } catch (e) { db.close(); reject(e); }
    };
  });
}

const getReminder = () => idb('readonly', (s) => s.get('reminder'));
const putReminder = (v) => idb('readwrite', (s) => s.put(v, 'reminder'));

// Хугацаа нь болсон бол мэдэгдэнэ. SW дахин эхэлсэн ч төлөвөө
// IndexedDB-ээс сэргээдэг тул давхар мэдэгдэл гарахгүй.
async function maybeShowReminder() {
  let st;
  try { st = await getReminder(); } catch (e) { return; }

  // Шийдвэрийг цэвэр логик гаргана; SW нь зөвхөн гаж нөлөөг хариуцна.
  const result = checkReminder(st, new Date());

  if (!result.due) {
    // Төлөв өөрчлөгдсөн үед л хадгална (ж: анхны хуваарь тавигдсан)
    if (result.state !== st) {
      try { await putReminder(result.state); } catch (e) {}
    }
    return;
  }

  try {
    await self.registration.showNotification(result.state.title || 'Монгол Wordle', {
      body: result.state.body || '',
      icon: result.state.icon,
      badge: result.state.icon,
      tag: REMINDER_TAG,          // ижил tag — давхардвал орлуулна
      data: { url: './' }
    });
    try { await putReminder(result.state); } catch (e) {}
  } catch (e) {
    // Зөвшөөрөл байхгүй бол чимээгүй өнгөрнө. Мэдэгдэл ГАРААГҮЙ тул
    // lastShownDay-г шинэчлэхгүй — зөвхөн хуваарь урагшилна.
    try {
      await putReminder({ ...result.state, lastShownDay: st.lastShownDay });
    } catch (e2) {}
  }
}

/* ============================================================
   Lifecycle
   ============================================================ */

self.addEventListener('install', (event) => {
  event.waitUntil(
    caches.open(CACHE_NAME)
      .then((cache) => cache.addAll(PRECACHE_URLS))
      .then(() => self.skipWaiting())
  );
});

self.addEventListener('activate', (event) => {
  event.waitUntil((async () => {
    const keys = await caches.keys();
    await Promise.all(
      keys
        .filter((key) => key.startsWith(CACHE_PREFIX) && key !== CACHE_NAME)
        .map((key) => caches.delete(key))
    );
    await self.clients.claim();
    // SW дахин асахад хугацаа нь хэтэрсэн сануулга байгаа эсэхийг шалгана
    await maybeShowReminder();
  })());
});

// Хуудаснаас тохиргоо ирэх суваг
self.addEventListener('message', (event) => {
  const msg = event.data;
  if (!msg) return;

  // 'mw-reminder' — зөвхөн тохиргоо/төлөв синк, анхны хуваарь тавих
  if (msg.type === 'mw-reminder') {
    event.waitUntil((async () => {
      let st = {};
      try { st = (await getReminder()) || {}; } catch (e) {}

      st.enabled = !!msg.enabled;
      if (msg.title) st.title = msg.title;
      if (msg.body) st.body = msg.body;
      if (msg.icon) st.icon = msg.icon;

      if (st.enabled) {
        // Зөвхөн хуваарь огт байхгүй үед л тавина.
        // Хугацаа нь ХЭТЭРСЭН nextAt бол ЯГ ТЭР нь «одоо мэдэгдэх ёстой»
        // гэсэн дохио тул хөндөхгүй — маргааш руу түлхвэл шөнө дундын
        // мэдэгдэл алга болно.
        if (!st.nextAt) st.nextAt = nextLocalMidnight(Date.now());
      } else {
        st.nextAt = null;                       // унтраасан бол хуваарь цуцлана
      }

      try { await putReminder(st); } catch (e) {}
      if (st.enabled) await maybeShowReminder();
    })());
    return;
  }

  // 'mw-check' — зөвхөн «мэдэгдэх цаг болсон уу» гэдгийг шалгана.
  // Хуваарь, тохиргоо, lastShownDay-г энд огт өөрчлөхгүй.
  if (msg.type === 'mw-check') {
    event.waitUntil(maybeShowReminder());
    return;
  }
});

// Chromium дээр суулгасан PWA-д боломжтой — хуудас хаалттай үед сэрээнэ
self.addEventListener('periodicsync', (event) => {
  if (event.tag === REMINDER_TAG) event.waitUntil(maybeShowReminder());
});

self.addEventListener('notificationclick', (event) => {
  event.notification.close();
  event.waitUntil((async () => {
    const url = (event.notification.data && event.notification.data.url) || './';
    const target = new URL(url, self.location.href).href;
    const all = await self.clients.matchAll({ type: 'window', includeUncontrolled: true });
    // Нээлттэй цонх байвал түүнийг ашиглана — шинэ таб нээхгүй
    for (const client of all) {
      if ('focus' in client) {
        if (client.url === target && 'navigate' in client) return client.focus();
        return client.focus();
      }
    }
    if (self.clients.openWindow) return self.clients.openWindow(target);
  })());
});

/* ============================================================
   Fetch — кэшийн стратеги (өөрчлөгдөөгүй)
   ============================================================ */

self.addEventListener('fetch', (event) => {
  const request = event.request;

  if (request.method !== 'GET') return;

  let url;
  try { url = new URL(request.url); } catch (e) { return; }
  if (url.origin !== self.location.origin) return;

  if (request.mode === 'navigate') {
    // Хуудас нээгдэх бүрд нэг удаа шалгана (хямд, өөрөө хязгаарлагдмал)
    event.waitUntil(maybeShowReminder());
    event.respondWith(networkFirst(request));
    return;
  }

  event.respondWith(staleWhileRevalidate(request, event));
});

async function networkFirst(request) {
  try {
    const fresh = await fetch(request);
    if (fresh && fresh.ok) {
      const cache = await caches.open(CACHE_NAME);
      await cache.put('./index.html', fresh.clone());
    }
    return fresh;
  } catch (err) {
    const cached = await caches.match('./index.html');
    if (cached) return cached;
    throw err;
  }
}

// Stale-while-revalidate: кэштэй бол шууд буцаана (хурдан, offline-д ажиллана),
// зэрэгцээд арын хүсэлтээр кэшээ шинэчилнэ.
// Өмнө нь цэвэр cache-first байсан тул CACHE_NAME-ийг ахиулахаа мартвал
// хэрэглэгч хуучин app.js / styles.css дээр ҮҮРД гацаж болох байсан.
// Одоо шинэ deploy эхний ачаалалт дээр хуучин хувилбараа өгч магадгүй ч,
// арын хүсэлт кэшийг шинэчилдэг тул ХОЁР ДАХЬ ачаалалт дээр шинэ хувилбар
// хүчин төгөлдөр болно — хэзээ ч шинэчлэгдэхгүй гэсэн байдал үүсэхгүй.
async function staleWhileRevalidate(request, event) {
  const cached = await caches.match(request);

  const revalidate = fetch(request).then((fresh) => {
    if (fresh && fresh.ok) {
      const copy = fresh.clone();
      caches.open(CACHE_NAME).then((cache) => cache.put(request, copy));
    }
    return fresh;
  });

  if (cached) {
    // Хариу аль хэдийн буцсан тул арын шинэчлэлийг SW унтрахаас өмнө
    // дуустал хүлээнэ; амжилтгүй болбол (offline) чимээгүй өнгөрнө.
    try { event.waitUntil(revalidate.catch(() => {})); } catch (e) {}
    return cached;
  }

  // Кэшгүй бол сүлжээнээс авна. Сүлжээ ч ажиллахгүй бол алдаа нь
  // хэвийн замаар гарна — өөр хамаагүй нөөцийг орлуулж буцаахгүй.
  return revalidate;
}
