/* =============================================================================
   sw.js — Service Worker: website ko mobile par "App" banata hai
   • Install ke baad website ka dhancha (HTML / CSS / JS) mobile mein save rehta hai
   • Internet na ho tab bhi app khul jati hai (videos ke liye internet zaroori hai)
   • YouTube videos, thumbnails aur fonts hamesha seedha internet se aate hain
   Naya version deploy karein to CACHE ka number badal dein (v11 → v12).
   ============================================================================= */
const CACHE = "hnstv-v13";
const CORE = [
  "static/css/style.css",
  "static/css/auth.css",
  "static/css/paid.css",
  "static/js/paid-ui.js",
  "static/js/auth.js",
  "static/js/auth-ui.js",
  "static/js/app.js",
  "static/js/core.js",
  "static/js/components.js",
  "static/js/pages.js",
  "static/js/code.js",
  "static/js/zip.js",
  "static/js/icons.js",
  "static/images/hero.jpg",
  "static/icons/icon-192.png",
  "static/icons/icon-512.png",
];

const SCOPE = new URL(self.registration.scope);
const HOME = SCOPE.href;

self.addEventListener("install", (event) => {
  event.waitUntil((async () => {
    const cache = await caches.open(CACHE);
    const home = await fetch(new Request("./", { cache: "reload" })).catch(() => null);
    const html = home ? await home.clone().text() : "";
    const hasStaticAssets = /<link[^>]+href=["']\/static\/css\/style\.css/.test(html);
    const urls = hasStaticAssets ? ["./", ...CORE] : ["./", "icons/icon-192.png", "icons/icon-512.png"];
    await Promise.all(urls.map(async (url) => {
      const res = url === "./" ? home : await fetch(new Request(url, { cache: "reload" })).catch(() => null);
      if (res && res.ok && !/no-store|private/i.test(res.headers.get("Cache-Control") || "")) await cache.put(url, res);
    }));
    await self.skipWaiting();
  })());
});

self.addEventListener("activate", (event) => {
  event.waitUntil(
    caches
      .keys()
      .then((keys) => Promise.all(keys.filter((k) => k.startsWith("hnstv-") && k !== CACHE).map((k) => caches.delete(k))))
      .then(() => self.clients.claim()),
  );
});

const save = (key, res) => {
  if (res && res.ok && !/no-store|private/i.test(res.headers.get("Cache-Control") || "")) {
    const copy = res.clone();
    caches.open(CACHE).then((cache) => cache.put(key, copy));
  }
  return res;
};

self.addEventListener("fetch", (event) => {
  const req = event.request;
  if (req.method !== "GET") return;
  const url = new URL(req.url);
  if (url.origin !== SCOPE.origin) return; // YouTube, Google fonts, thumbnails → seedha internet
  const path = `/${url.pathname.slice(SCOPE.pathname.length)}`;
  if (/^\/(api|admin|download|login|signup|register|forgot-password|reset-password|logout)(\/|$)/.test(path)) return; // auth aur private data kabhi cache nahi

  // Pages: pehle internet, na mile to save kiya hua Home page (JavaScript sahi page bana deta hai)
  if (req.mode === "navigate") {
    event.respondWith(
      fetch(req)
        .then((res) => (url.href.split(/[?#]/)[0] === HOME ? save(HOME, res) : res))
        .catch(() => caches.match(req).then((hit) => hit || caches.match(HOME))),
    );
    return;
  }

  // CSS / JavaScript: pehle internet (taaza code), na mile to save ki hui copy
  if (/\.(js|css)$/.test(url.pathname)) {
    event.respondWith(fetch(req).then((res) => save(req, res)).catch(() => caches.match(req)));
    return;
  }

  // Tasveerein / icons: pehle save ki hui copy (tez), warna internet
  event.respondWith(caches.match(req).then((hit) => hit || fetch(req).then((res) => save(req, res))));
});
