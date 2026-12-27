/* 一起拼（/nb_cvc/）同域隔离离线缓存 Service Worker */
const STATIC_CACHE = 'nbCvc-static-v3'
const MEDIA_CACHE = 'nbCvc-media-v2'
const SCOPE_PREFIX = '/nb_cvc/'

self.addEventListener('install', (event) => {
  event.waitUntil(self.skipWaiting())
})

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches
      .keys()
      .then((names) =>
        Promise.all(
          names
            .filter(
              (name) =>
                name.toLowerCase().includes('nbcvc') &&
                name !== STATIC_CACHE &&
                name !== MEDIA_CACHE,
            )
            .map((name) => caches.delete(name)),
        ),
      )
      .then(() => self.clients.claim()),
  )
})

self.addEventListener('fetch', (event) => {
  const req = event.request
  if (req.method !== 'GET') return

  const url = new URL(req.url)
  if (url.origin !== self.location.origin) return
  if (!url.pathname.startsWith(SCOPE_PREFIX) && url.pathname !== '/nb_cvc') return

  // 版本清单永远走网络，避免更新提醒被缓存卡住
  if (url.pathname.endsWith('/versions.json')) return

  // 离线语音 MP3 与水粉插画 WebP：Cache-First
  if (
    (url.pathname.includes('/audio/') && url.pathname.endsWith('.mp3')) ||
    (url.pathname.includes('/art/') && url.pathname.endsWith('.webp'))
  ) {
    event.respondWith(
      caches.open(MEDIA_CACHE).then(async (cache) => {
        const cached = await cache.match(req)
        if (cached) return cached
        const res = await fetch(req)
        if (res && res.ok && res.status === 200) {
          cache.put(req, res.clone()).catch(() => {})
        }
        return res
      }),
    )
    return
  }

  // 构建产物与图标：Cache-First
  if (url.pathname.includes('/assets/') || url.pathname.includes('/icons/')) {
    event.respondWith(
      caches.open(STATIC_CACHE).then(async (cache) => {
        const cached = await cache.match(req)
        if (cached) return cached
        const res = await fetch(req)
        if (res && res.ok && res.status === 200) {
          cache.put(req, res.clone()).catch(() => {})
        }
        return res
      }),
    )
    return
  }

  // 页面入口 HTML：Network-First，断网时回退本地缓存
  if (
    req.mode === 'navigate' ||
    url.pathname === SCOPE_PREFIX ||
    url.pathname.endsWith('/index.html')
  ) {
    event.respondWith(
      caches.open(STATIC_CACHE).then(async (cache) => {
        try {
          const res = await fetch(req)
          if (res && res.ok && res.status === 200) {
            cache.put(SCOPE_PREFIX, res.clone()).catch(() => {})
          }
          return res
        } catch {
          const cached =
            (await cache.match(req, { ignoreSearch: true })) ||
            (await cache.match(SCOPE_PREFIX))
          if (cached) return cached
          return new Response('Offline', { status: 503 })
        }
      }),
    )
  }
})
