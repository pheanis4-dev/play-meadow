// Saves the whole app on the phone so it opens without internet.
const CACHE='play-meadow-348cf9a0cb';
const FILES=["./","index.html","app.webmanifest","music.mp3","icon-180.png","icon-192.png","icon-512.png","fonts/baloo-2-latin-600-normal.woff2","fonts/baloo-2-latin-800-normal.woff2","voice.mp3"];
addEventListener('install',e=>e.waitUntil(caches.open(CACHE).then(c=>c.addAll(FILES.map(f=>new Request(f,{cache:'reload'})))).then(()=>skipWaiting())));
addEventListener('activate',e=>e.waitUntil(caches.keys().then(k=>Promise.all(k.filter(x=>x.startsWith('play-meadow-')&&x!==CACHE).map(x=>caches.delete(x)))).then(()=>clients.claim())));
addEventListener('fetch',e=>{if(e.request.method==='GET')e.respondWith(caches.match(e.request,{ignoreSearch:true}).then(r=>r||fetch(e.request)))});
