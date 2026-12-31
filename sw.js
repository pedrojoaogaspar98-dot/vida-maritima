// Guarda o jogo no telemóvel. Com rede vem sempre a versão nova do site; sem ela, serve a última que ficou guardada.
const STORE = 'vida-maritima';

self.addEventListener('install', () => self.skipWaiting());
self.addEventListener('activate', (event) => event.waitUntil(self.clients.claim()));

const plain = (url) => url.split(/[?#]/)[0];

/** A página diz o que usou da primeira vez, antes de este ficheiro estar a trabalhar. */
self.addEventListener('message', (event) => event.waitUntil(gather(event.data)));

self.addEventListener('fetch', (event) => {
  const { request } = event;
  if (request.method !== 'GET' || new URL(request.url).origin !== self.location.origin) return;
  event.respondWith(answer(event));
});

async function put(url, response) {
  const store = await caches.open(STORE);
  await store.put(plain(url), response);
}

async function gather(urls) {
  const store = await caches.open(STORE);
  await Promise.allSettled(urls.map(async (url) => {
    if (await store.match(url)) return;
    const response = await fetch(url);
    if (response.status === 200) await store.put(url, response);
  }));
}

async function answer(event) {
  const { request } = event;
  try {
    const response = await fetch(request, { cache: 'no-cache' }); // pergunta sempre ao site se há versão nova
    if (response.status === 200) event.waitUntil(put(request.url, response.clone()));
    return response;
  } catch (error) {
    const kept = await caches.match(plain(request.url));
    if (kept) return kept;
    throw error;
  }
}
