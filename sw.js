// Lägger appen på enheten så att den öppnas utan nät. Rör aldrig sparade kontroller.
const VERSION = '0.1.0-1aa7f7a2', SKAL = 'halapp-skal-' + VERSION, FILER = [["./","8dd4090b6516ad09"],["./app.js","bb43b3b279e507e5"],["./delad.js","e93c5e95f5877cb7"],["./ikoner/180.png","248d18b54264dd91"],["./ikoner/192.png","dc8537cad55a7bbc"],["./ikoner/512.png","f87289893a7a380a"],["./lager.js","d63592526cdee68f"],["./manifest.webmanifest","307627f43ba74e28"],["./moln.js","0f082eaecc6ec482"],["./narbild.js","6b3061f89949aac4"],["./plan.js","6e1d2695b449b317"],["./start.js","ac9c25336f5ab2ec"],["./stil.css","b023a90e729594e5"],["./summering.js","8f5e6a922b60cf1c"],["./synk.js","ed42df16bd6ab0a4"],["./vendor/OrbitControls.js","e9c4f26866d39a36"],["./vendor/inter-tight-latin-wght-normal.woff2","8c752f61869ea45a"],["./vendor/three.module.min.js","08fd7545d13d2c7f"],["./vy3d.js","28cb95735df1057a"]];
const fyll = async () => {
  // Varje fil kontrolleras mot sitt fingeravtryck, så att en halvt uppdaterad webbplats aldrig blir en trasig app.
  const c = await caches.open(SKAL); await Promise.all(FILER.map(async ([f, sum]) => { const r = await fetch(f + '?v=' + VERSION, { cache: 'reload' }), b = await r.clone().arrayBuffer(); if (!r.ok || [...new Uint8Array(await crypto.subtle.digest('SHA-256', b))].map(x => x.toString(16).padStart(2, '0')).join('').slice(0, 16) !== sum) throw new Error('Filen är inte uppdaterad än: ' + f); await c.put(f, r); }));
};
self.addEventListener('install', e => e.waitUntil(fyll()));
// Andra appar på samma github.io-adress kan tömma lagret när de uppdateras. Då hämtas appens filer igen nästa gång den öppnas.
const laga = async () => { if ((await (await caches.open(SKAL)).keys()).length < FILER.length) await fyll(); };
self.addEventListener('activate', e => e.waitUntil((async () => { for (const k of await caches.keys()) if (k.startsWith('halapp-skal-') && k !== SKAL) await caches.delete(k); await clients.claim(); })()));
self.addEventListener('message', e => { if (e.data === 'uppdatera') self.skipWaiting(); });
self.addEventListener('fetch', e => {
  const u = new URL(e.request.url); if (e.request.method !== 'GET' || u.origin !== location.origin) return;
  if (u.pathname.startsWith('/api/foto/')) return e.respondWith((async () => { const c = await caches.open('halapp-foton'), f = await c.match(e.request); if (f) return f; const r = await fetch(e.request); if (r.ok) await c.put(e.request, r.clone()).catch(() => {}); return r; })());
  if (u.pathname.startsWith('/api/modell/')) return e.respondWith((async () => { const c = await caches.open('halapp-modell'), f = await c.match(e.request); if (f) return f; const r = await fetch(e.request); if (r.ok) await c.put(e.request, r.clone()).catch(() => {}); return r; })());
  if (u.pathname.startsWith('/api/')) return;
  if (e.request.mode === 'navigate') e.waitUntil(laga().catch(() => {}));
  e.respondWith((async () => (await (await caches.open(SKAL)).match(e.request.mode === 'navigate' ? './' : e.request, { ignoreSearch: true })) ?? fetch(e.request))());
});
