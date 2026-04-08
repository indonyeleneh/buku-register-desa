Write-Host "=== Buku Register Auto Deploy ===" -ForegroundColor Cyan

# Generate timestamp sebagai cache version
$ts = Get-Date -Format "yyyyMMddHHmmss"
Write-Host "Cache version: register-$ts" -ForegroundColor Yellow

# Tulis sw.js baru dengan versi cache fresh setiap deploy
$swContent = @"
const CACHE = "register-$ts";
const ASSETS = [
  "./",
  "./index.html",
  "./app.html",
  "./manifest.json",
  "./css/style.css",
  "./js/firebase-config.js",
  "./js/auth.js",
  "./js/lock.js",
  "./js/ui.js",
  "./js/export.js",
  "./js/app.js",
  "./icons/icon-72.png",
  "./icons/icon-96.png",
  "./icons/icon-128.png",
  "./icons/icon-144.png",
  "./icons/icon-152.png",
  "./icons/icon-192.png",
  "./icons/icon-384.png",
  "./icons/icon-512.png"
];

self.addEventListener("install", e => {
  e.waitUntil(
    caches.open(CACHE)
      .then(c => c.addAll(ASSETS.filter(a => !a.includes("icon") || fetch(a).then(() => true).catch(() => false))))
      .then(() => self.skipWaiting())
  );
});

self.addEventListener("activate", e => {
  e.waitUntil(
    caches.keys()
      .then(keys => Promise.all(
        keys.filter(k => k !== CACHE).map(k => caches.delete(k))
      ))
      .then(() => self.clients.claim())
  );
});

self.addEventListener("fetch", e => {
  // Network-only: Firebase & CDN eksternal
  if (e.request.url.includes("firebasedatabase.app") ||
      e.request.url.includes("firebaseapp.com") ||
      e.request.url.includes("googleapis.com") ||
      e.request.url.includes("gstatic.com") ||
      e.request.url.includes("cdnjs.cloudflare.com")) {
    e.respondWith(fetch(e.request).catch(() => caches.match(e.request)));
    return;
  }
  // Network-first untuk semua aset lokal
  e.respondWith(
    fetch(e.request)
      .then(res => {
        if (!res || res.status !== 200 || res.type !== "basic") return res;
        const clone = res.clone();
        caches.open(CACHE).then(c => c.put(e.request, clone));
        return res;
      })
      .catch(() => caches.match(e.request).then(r => r || caches.match("./index.html")))
  );
});

self.addEventListener("message", e => {
  if (e.data && e.data.type === "SKIP_WAITING") self.skipWaiting();
});
"@

Set-Content -Path "public\sw.js" -Value $swContent -Encoding UTF8
Write-Host "sw.js diperbarui dengan cache version: register-$ts" -ForegroundColor Green

# Deploy ke Firebase
Write-Host "Deploying ke Firebase Hosting..." -ForegroundColor Cyan
firebase deploy --only hosting --project buku-register-desa

Write-Host ""
Write-Host "=== Deploy selesai! ===" -ForegroundColor Green
Write-Host "Live: https://buku-register-desa.web.app" -ForegroundColor Cyan
