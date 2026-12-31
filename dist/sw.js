const CACHE_NAME = 'travel-guide-v80';
const DATA_CACHE = 'travel-guide-data-2'; // 도시 자료: 앱만 바뀔 때는 지우지 않는다. 자료를 크게 고치면 숫자를 올린다
const DOC = './index.html'; // 어느 주소로 열어도 같은 앱 → 한 벌만 저장한다
const SLOW_MS = 4000;
const ASSETS = ['./manifest.webmanifest', './icon-192.png', './icon-512.png', './icon.svg'];

self.addEventListener('install', (e) => {
  e.waitUntil(caches.open(CACHE_NAME).then((c) => c.addAll(ASSETS)).catch(() => {}));
  self.skipWaiting();
});

self.addEventListener('activate', (e) => {
  // 새 판을 받기 전에 인터넷이 끊겨도 열리도록 지금 쓰던 앱은 옮겨 둔다
  e.waitUntil((async () => {
    const now = await caches.open(CACHE_NAME);
    for (const k of await caches.keys()) {
      if (k === CACHE_NAME || k === DATA_CACHE) continue;
      const c = await caches.open(k);
      if (k.startsWith('travel-guide-data-')) await moveData(c);
      const doc = (await c.match(DOC)) || (await c.match('./'));
      if (doc && doc.ok && !(await now.match(DOC))) await now.put(DOC, doc);
      await caches.delete(k);
    }
    await self.clients.claim();
  })());
});

// 저장해 둔 도시 자료는 새것으로 다시 받는다 (못 받으면 쓰던 것을 그대로 옮긴다)
async function moveData(from) {
  const to = await caches.open(DATA_CACHE);
  await Promise.all((await from.keys()).map(async (r) => {
    const res = await fetch(new Request(r.url, { cache: 'no-cache' })).catch(() => null);
    const use = res && res.ok ? res : await from.match(r);
    if (use) await to.put(r.url, use);
  }));
}

// 바뀌지 않았으면 다시 받지 않고(304), 신호가 약하면 저장된 앱을 먼저 연다
async function openDoc(e) {
  const c = await caches.open(CACHE_NAME);
  const old = await c.match(DOC);
  const net = fetch(new Request(e.request.url, { cache: 'no-cache' })).then(async (res) => {
    if (!res.ok) throw new Error(String(res.status));
    if (!old) { e.waitUntil(c.put(DOC, res.clone())); return res; }
    await c.put(DOC, res.clone());
    return res;
  });
  if (!old) return net;
  e.waitUntil(net.catch(() => {}));
  return Promise.race([net.catch(() => old), new Promise((r) => setTimeout(() => r(old), SLOW_MS))]);
}

// 저장된 자료를 바로 쓰고, 새것은 뒤에서 받아 다음에 쓴다
async function openData(e) {
  const c = await caches.open(DATA_CACHE);
  const old = await c.match(e.request.url);
  const net = fetch(new Request(e.request.url, { cache: 'no-cache' })).then(async (res) => {
    if (res.ok) await c.put(e.request.url, res.clone());
    return res;
  });
  if (!old) return net;
  e.waitUntil(net.catch(() => {}));
  return old;
}

self.addEventListener('fetch', (e) => {
  if (e.request.method !== 'GET') return;
  const url = new URL(e.request.url);
  if (url.origin !== location.origin) return;
  if (url.pathname.endsWith('live.js')) {
    e.respondWith(fetch(e.request).catch(() => new Response('', { headers: { 'Content-Type': 'text/javascript' } })));
    return;
  }
  if (e.request.mode === 'navigate' || url.pathname.endsWith('/') || url.pathname.endsWith('.html')) {
    e.respondWith(openDoc(e));
    return;
  }
  if (url.pathname.includes('/world_guides/')) {
    e.respondWith(openData(e));
    return;
  }
  e.respondWith(
    caches.match(e.request).then((cached) =>
      cached || fetch(e.request).then((res) => {
        if (res.ok) {
          const clone = res.clone();
          e.waitUntil(caches.open(CACHE_NAME).then((c) => c.put(e.request, clone)));
        }
        return res;
      })
    )
  );
});
