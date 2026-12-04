// Service Worker：页面/脚本/数据网络优先（保证更新及时），图片缓存优先，断网回退缓存
const CACHE_NAME = 'zhscq-v17';
const CORE_ASSETS = [
    './',
    'index.html',
    'style.css',
    'app.js',
    'bazi.js',
    'manifest.json',
    'chinese-words.json',
    'english-words.json',
    'family-name.json',
    'Male-name.json',
    'Female-name.json',
    'pinyin.json',
    'char-data.json',
    'name-char-data.json',
    'given-names.json',
    'images/icon-192.png',
    'images/icon-512.png',
    'images/bg_clean.png',
    'images/person_1440.png',
    'images/person_main.png'
];

self.addEventListener('install', event => {
    event.waitUntil(
        caches.open(CACHE_NAME)
            .then(cache => cache.addAll(CORE_ASSETS))
            .then(() => self.skipWaiting())
    );
});

self.addEventListener('activate', event => {
    event.waitUntil(
        caches.keys()
            .then(keys => Promise.all(keys.filter(k => k !== CACHE_NAME).map(k => caches.delete(k))))
            .then(() => self.clients.claim())
    );
});

self.addEventListener('fetch', event => {
    const request = event.request;
    if (request.method !== 'GET' || new URL(request.url).origin !== self.location.origin) return;
    const isImage = request.destination === 'image';
    if (isImage) {
        // 图片：缓存优先
        event.respondWith(
            caches.match(request).then(cached => cached || fetch(request).then(response => {
                if (response && response.ok) {
                    const copy = response.clone();
                    caches.open(CACHE_NAME).then(cache => cache.put(request, copy));
                }
                return response;
            }))
        );
    } else {
        // 页面 / 脚本 / 样式 / 数据：网络优先，拿到新版就更新缓存，断网用缓存
        event.respondWith(
            fetch(request).then(response => {
                if (response && response.ok) {
                    const copy = response.clone();
                    caches.open(CACHE_NAME).then(cache => cache.put(request, copy));
                }
                return response;
            }).catch(() => caches.match(request))
        );
    }
});
