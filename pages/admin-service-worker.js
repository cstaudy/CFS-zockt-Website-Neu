const OFFLINE_HTML = '<!doctype html><html lang="de"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta name="theme-color" content="#020711"><meta name="robots" content="noindex,nofollow,noarchive"><title>Offline | cfs_zockt Admin</title><style>:root{color-scheme:dark;font:16px/1.5 system-ui,sans-serif;background:#020711;color:#eff8ff}*{box-sizing:border-box}body{margin:0;min-height:100vh;display:grid;place-items:center;padding:24px}main{width:min(100%,520px);padding:28px;border:1px solid #17496a;border-radius:20px;background:#071522}h1{margin:0 0 12px;font-size:clamp(1.5rem,5vw,2rem)}p{color:#b7c8d8}a{display:inline-flex;min-height:46px;align-items:center;padding:0 18px;border-radius:12px;background:#07c8ec;color:#00121c;font-weight:700;text-decoration:none}</style><main><p>cfs_zockt Admin</p><h1>Keine Verbindung</h1><p>Die Administration benötigt eine aktive Verbindung. Anmeldedaten, Sitzungen und Admin-Daten werden nicht offline gespeichert.</p><a href="/pages/admin.html">Erneut versuchen</a></main></html>';

self.addEventListener("install", (event) => {
  self.skipWaiting();
});

self.addEventListener("activate", (event) => {
  event.waitUntil(self.clients.claim());
});

self.addEventListener("fetch", (event) => {
  const request = event.request;
  const url = new URL(request.url);
  if (request.method !== "GET" || url.origin !== self.location.origin || url.pathname.startsWith("/api/")) return;
  if (request.mode !== "navigate" || !["/pages/admin.html", "/pages/admin-creators.html"].includes(url.pathname)) return;
  event.respondWith(fetch(request).catch(async () => {
    return new Response(OFFLINE_HTML, { status: 503, headers: { "content-type": "text/html; charset=utf-8", "cache-control": "no-store" } });
  }));
});
