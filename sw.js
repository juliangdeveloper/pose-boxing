const PREFIX = "pose-boxing-";
const CACHE = PREFIX + "v1.5.0-u";
const RUNTIME = PREFIX + "runtime-v1.5.0-u";
const RUNTIME_HOSTS = ["cdn.jsdelivr.net", "storage.googleapis.com"];
const ASSETS = [
  "./",
  "./index.html",
  "./css/app.css",
  "./js/app.js",
  "./js/adapters.js",
  "./js/mapping.js",
  "./js/library.js",
  "./js/keys.js",
  "./js/sheet.js",
  "./js/touch.js",
  "./js/defaults.js",
  "./vendor/pose-engine/index.js",
  "./vendor/pose-engine/landmarks.js",
  "./vendor/pose-engine/smoothing.js",
  "./vendor/pose-engine/features.js",
  "./vendor/pose-engine/grading.js",
  "./vendor/pose-engine/matcher.js",
  "./vendor/pose-engine/movements.js",
  "./vendor/pose-engine/capture.js",
  "./vendor/pose-engine/calibration.js",
  "./vendor/pose-engine/detector.js",
  "./vendor/pose-engine/camera.js",
  "./vendor/pose-engine/depth.js",
  "./vendor/pose-engine/motion.js",
  "./vendor/pose-engine/overlay.js",
  "./vendor/pose-engine/overlay-ui.js",
  "./vendor/pose-engine/capture-ui.js",
  "./vendor/pose-engine/library-ui.js",
  "./vendor/pose-engine/reset-ui.js",
  "./vendor/pose-engine/version.txt",
  "./manifest.json",
  "./assets/icon.svg",
  "./assets/icon-180.png",
  "./assets/icon-512.png",
];

self.addEventListener("install", (event) => {
  event.waitUntil(
    caches.open(CACHE)
      .then((cache) => cache.addAll(ASSETS))
      .then(() => self.skipWaiting()),
  );
});

self.addEventListener("activate", (event) => {
  event.waitUntil(
    caches.keys()
      .then((keys) => Promise.all(keys.filter((key) => key.startsWith(PREFIX) && key !== CACHE && key !== RUNTIME).map((key) => caches.delete(key))))
      .then(() => self.clients.claim()),
  );
});

self.addEventListener("fetch", (event) => {
  if (event.request.method !== "GET") return;
  const url = new URL(event.request.url);
  if (RUNTIME_HOSTS.indexOf(url.hostname) !== -1 && event.request.mode === "cors") {
    event.respondWith(
      caches.open(RUNTIME).then((cache) => cache.match(event.request).then((hit) => hit || fetch(event.request).then((response) => {
        if (response.ok) cache.put(event.request, response.clone()).catch(() => {});
        return response;
      }))),
    );
    return;
  }
  if (url.origin !== self.location.origin) return;
  const scope = new URL(self.registration.scope);
  if (!url.pathname.startsWith(scope.pathname)) return;
  event.respondWith(
    fetch(event.request, { cache: "no-cache" })
      .then((response) => {
        if (response.ok) {
          const copy = response.clone();
          caches.open(CACHE).then((cache) => cache.put(event.request, copy)).catch(() => {});
        }
        return response;
      })
      .catch(() => caches.match(event.request, { ignoreSearch: true }).then((hit) => hit || (event.request.mode === "navigate" ? caches.match("./index.html") : Response.error()))),
  );
});
