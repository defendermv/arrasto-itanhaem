const V='arrasto-v4';
const FILES=['./','index.html','tokens.css','card.css','app.css','design-system.html','app.js','vendor/html-to-image.js','tides.json','manifest.webmanifest','assets/praia.jpg','assets/ic_mare.png','assets/ic_onda.png','assets/ic_vento.png','assets/ic_corrente.png','assets/ic_chuva.png','assets/ic_temp.png','assets/ic_w_sol.png','assets/ic_w_sol_nuvem.png','assets/ic_w_nublado.png','assets/ic_w_chuva.png','assets/ic_w_chuva_forte.png','assets/ic_w_tempestade.png','assets/ic_w_lua.png','assets/ic_w_lua_nuvem.png','assets/icon-192.png','assets/icon-512.png'];
self.addEventListener('install',e=>{e.waitUntil(caches.open(V).then(c=>c.addAll(FILES)));self.skipWaiting()});
self.addEventListener('activate',e=>{e.waitUntil(caches.keys().then(k=>Promise.all(k.filter(x=>x!==V).map(x=>caches.delete(x)))));self.clients.claim()});
self.addEventListener('fetch',e=>{const u=new URL(e.request.url);
 if(u.origin!==location.origin)return; // APIs de clima sempre na rede
 e.respondWith(fetch(e.request).then(r=>{const c=r.clone();caches.open(V).then(x=>x.put(e.request,c));return r}).catch(()=>caches.match(e.request)))});
