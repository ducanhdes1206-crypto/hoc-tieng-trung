// Giữ một bản của trang trong máy để mở được khi không có mạng.
// Có mạng thì luôn lấy bản mới nhất; mất mạng hoặc mạng quá chậm thì dùng bản đã lưu.

const PREFIX = 'hoc-tieng-trung-'; // các trang khác trên cùng địa chỉ github.io có kho riêng
const APP_CACHE = `${PREFIX}app-v5`;
const FONT_CACHE = `${PREFIX}font-v1`;
const SLOW_NETWORK_MS = 3000;

// File bài học không ghi ở đây: danh sách lấy từ data/index.json.
const FILES = [
  './',
  'manifest.webmanifest',
  'css/style.css',
  'css/icon.svg',
  'icons/icon-180.png',
  'icons/icon-192.png',
  'icons/icon-512.png',
  'icons/icon-maskable-512.png',
  'js/app.js',
  'js/art.js',
  'js/assessment.js',
  'js/data.js',
  'js/data-settings.js',
  'js/dom.js',
  'js/exam.js',
  'js/exam-result.js',
  'js/exam-view.js',
  'js/listen.js',
  'js/mirror.js',
  'js/offline.js',
  'js/questions.js',
  'js/quiz.js',
  'js/results-view.js',
  'js/review.js',
  'js/review-view.js',
  'js/scenery.js',
  'js/schedule.js',
  'js/scoring.js',
  'js/session.js',
  'js/session-view.js',
  'js/speech.js',
  'js/store.js',
  'js/views.js',
  'js/voice-settings.js',
  'data/index.json',
];

// Phải giống hệt đường dẫn phông chữ trong index.html.
const FONT_CSS = 'https://fonts.googleapis.com/css2?family=Be+Vietnam+Pro:wght@400;600;700&family=Noto+Serif+SC:wght@500;700&display=swap';
const FONT_HOSTS = ['fonts.googleapis.com', 'fonts.gstatic.com'];

self.addEventListener('install', (event) => {
  event.waitUntil(saveApp().then(() => self.skipWaiting()));
});

self.addEventListener('activate', (event) => {
  event.waitUntil((async () => {
    for (const name of await caches.keys()) {
      if (name.startsWith(PREFIX) && name !== APP_CACHE && name !== FONT_CACHE) await caches.delete(name);
    }
    await self.clients.claim();
  })());
});

self.addEventListener('message', (event) => {
  if (event.data === 'save-fonts') event.waitUntil(saveFonts().catch(() => {})); // lần mở sau sẽ thử lại
});

self.addEventListener('fetch', (event) => {
  const { request } = event;
  if (request.method !== 'GET') return;
  const url = new URL(request.url);
  if (FONT_HOSTS.includes(url.hostname)) {
    event.respondWith(fontFile(request.url));
  } else if (request.url.startsWith(self.registration.scope)) {
    event.respondWith(newestOrSaved(event));
  }
});

async function saveApp() {
  const cache = await caches.open(APP_CACHE);
  const fresh = (path) => new Request(path, { cache: 'reload' });
  await cache.addAll(FILES.map(fresh));
  const courses = await (await cache.match('data/index.json')).json();
  await cache.addAll(courses.map((file) => fresh(`data/${file}`)));
}

async function newestOrSaved(event) {
  const { request } = event;
  const cache = await caches.open(APP_CACHE);
  const key = request.mode === 'navigate' ? './' : request.url;
  const network = fetch(request.url, { cache: 'no-cache' }).then(async (response) => {
    if (response.status === 200) await cache.put(key, response.clone());
    return response;
  });
  event.waitUntil(network.catch(() => {}));
  const saved = await cache.match(key);
  if (!saved) return network;
  const tooSlow = new Promise((resolve) => { setTimeout(resolve, SLOW_NETWORK_MS, null); });
  const response = await Promise.race([network.catch(() => null), tooSlow]);
  return response?.ok ? response : saved;
}

async function fontFile(url) {
  const cache = await caches.open(FONT_CACHE);
  const saved = await cache.match(url);
  if (saved) return saved;
  const response = await fetch(url);
  if (response.ok) await cache.put(url, response.clone());
  return response;
}

/** Lưu trước các phần phông chữ có chứa chữ dùng trong trang và trong bài học. */
async function saveFonts() {
  const cache = await caches.open(APP_CACHE);
  const used = new Set();
  for (const request of await cache.keys()) {
    if (request.url.endsWith('.png')) continue;
    for (const char of await (await cache.match(request)).text()) used.add(char.codePointAt(0));
  }
  const css = await (await fontFile(FONT_CSS)).text();
  const urls = new Set();
  for (const [block] of css.matchAll(/@font-face\s*{[^}]*}/g)) {
    const url = block.match(/url\(([^)]+)\)/)?.[1].replace(/["']/g, '');
    const ranges = (block.match(/unicode-range:([^;}]+)/)?.[1] ?? 'U+0-10FFFF').split(',').map((part) => {
      const [from, to = from] = part.trim().slice(2).split('-');
      return [parseInt(from, 16), parseInt(to, 16)];
    });
    if (url && [...used].some((code) => ranges.some(([from, to]) => code >= from && code <= to))) urls.add(url);
  }
  const queue = [...urls];
  await Promise.all(Array.from({ length: 6 }, async () => {
    while (queue.length) await fontFile(queue.pop());
  }));
}
