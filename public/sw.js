/**
 * Service worker — tam çevrimdışı çalışma.
 *
 * Strateji: "cache first, network fallback". Oyun statik; ağa hiç çıkmadan
 * açılması gerekiyor. Yeni sürüm yayınlandığında CACHE adı değişir,
 * activate aşamasında eski önbellekler silinir.
 *
 * Bu dosya App Store 4.2 açısından da önemli: uçak modunda açılıp
 * oynanabilen bir uygulama "yeniden paketlenmiş web sitesi" değildir.
 */

const VERSION = "buzkule-v0.5.0";
const CORE = "./";

self.addEventListener("install", (e) => {
  // Yeni sürüm hazır olur olmaz devreye girsin
  self.skipWaiting();
  e.waitUntil(
    caches.open(VERSION).then((cache) =>
      cache.addAll([
        "./",
        "./index.html",
        "./manifest.webmanifest",
        "./icon.svg",
        "./fonts.css",
      ]).catch(() => {
        /* biri eksikse kurulumu düşürme; gerisi runtime'da dolar */
      })
    )
  );
});

self.addEventListener("activate", (e) => {
  e.waitUntil(
    caches
      .keys()
      .then((keys) => Promise.all(keys.filter((k) => k !== VERSION).map((k) => caches.delete(k))))
      .then(() => self.clients.claim())
  );
});

self.addEventListener("fetch", (e) => {
  const req = e.request;
  if (req.method !== "GET") return;

  const url = new URL(req.url);
  if (url.origin !== self.location.origin) return; // dış kaynak yok zaten

  e.respondWith(
    caches.match(req).then((hit) => {
      if (hit) return hit;
      return fetch(req)
        .then((res) => {
          // Başarılı yanıtları çalışma anında önbelleğe al
          if (res && res.status === 200 && res.type === "basic") {
            const copy = res.clone();
            caches.open(VERSION).then((c) => c.put(req, copy));
          }
          return res;
        })
        .catch(() => {
          // Çevrimdışı ve önbellekte yok: gezinme isteğiyse ana sayfaya düş
          if (req.mode === "navigate") return caches.match("./index.html");
          return new Response("", { status: 504, statusText: "Offline" });
        });
    })
  );
});
