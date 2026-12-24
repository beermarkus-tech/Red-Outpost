// Eigener Code: erst Netz, dann Speicher. So kommt jede neue Version sofort an, offline läuft die letzte.
const C='red-outpost-v1';
const FILES=['./','index.html','css/style.css','manifest.webmanifest','icons/app-192.png','icons/app-512.png','icons/app-maske-512.png','vendor/three.min.js','vendor/saira-400.woff2','vendor/saira-600.woff2',...['version','update','config','util','textures','terrain','models','scatter','sky','base','cave','station','input','audio','ui','main'].map(f=>`js/${f}.js`),...['kunststoff','verbund','alu','noppen','beton','stoff','solar','keramik'].flatMap(f=>[`tex/${f}-farbe.jpg`,`tex/${f}-karten.jpg`])];
self.addEventListener('install',e=>e.waitUntil(caches.open(C).then(c=>c.addAll(FILES.map(f=>new Request(f,{cache:'no-cache'})))).then(()=>self.skipWaiting())));
self.addEventListener('activate',e=>e.waitUntil(caches.keys().then(k=>Promise.all(k.filter(n=>n.startsWith('red-outpost-')&&n!==C).map(n=>caches.delete(n)))).then(()=>self.clients.claim())));
self.addEventListener('fetch',e=>{
  const u=new URL(e.request.url);if(e.request.method!=='GET'||u.origin!==location.origin||u.searchParams.has('t'))return; // ?t=: Versionsabfrage, immer echtes Netz
  const save=r=>{if(r.ok){const k=r.clone();e.waitUntil(caches.open(C).then(c=>c.put(e.request,k)))}return r};
  if(u.pathname.includes('/vendor/'))e.respondWith(caches.match(e.request).then(r=>r||fetch(e.request).then(save)));
  else e.respondWith(fetch(e.request,{cache:'no-cache'}).then(save).catch(()=>caches.match(e.request,{ignoreSearch:true}).then(r=>r||Response.error())));
});
