/* The build inserts the cache version and paths of its static assets. */
const CACHE_PREFIX = 'paperpath-runtime-'
const cacheName = CACHE_PREFIX + BUILD_VERSION
const assets = new Set(BUILD_ASSETS.map(path => new URL(path, self.registration.scope).href))

self.addEventListener('install', event => event.waitUntil(self.skipWaiting()))

self.addEventListener('activate', event => {
  event.waitUntil((async () => {
    const names = await caches.keys()
    await Promise.all(names.filter(name => name.startsWith(CACHE_PREFIX) && name !== cacheName)
      .map(name => caches.delete(name)))
    await self.clients.claim()
  })())
})

self.addEventListener('fetch', event => {
  const request = event.request
  if (request.method !== 'GET' || !assets.has(request.url) || request.headers.has('range')) return

  event.respondWith((async () => {
    // Cache Storage can be disabled by browser settings or storage pressure.
    const cache = await caches.open(cacheName).catch(() => null)
    const cached = await cache?.match(request).catch(() => null)
    if (cached) return cached

    const response = await fetch(request)
    if (cache && response.ok && !response.redirected && response.type === 'basic'
      && !response.headers.get('content-type')?.includes('text/html')) {
      await cache.put(request, response.clone()).catch(() => {})
    }
    return response
  })())
})
