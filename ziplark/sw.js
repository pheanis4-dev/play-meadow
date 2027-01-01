// Saves the game on the device so it opens without internet. Change CACHE whenever any file changes.
const CACHE='ziplark-2';
const FILES=['./','index.html','style.css','app.webmanifest','icon-180.png','icon-192.png','icon-512.png','fonts/russo-one-latin-400-normal.woff2','fonts/rubik-latin-wght-normal.woff2','vendor/three.min.js','assets/car.glb',...['sky','leaf','grass','bark',...['brick','brick2','concrete','plaster','stone'].flatMap(n=>[n,n+'-n'])].map(f=>`assets/${f}.webp`),
 ...['main','lens','city','hero','body','build','cars','foes','calls','sound'].map(f=>`js/${f}.js`)];
addEventListener('install',e=>e.waitUntil(caches.open(CACHE).then(c=>c.addAll(FILES.map(f=>new Request(f,{cache:'reload'})))).then(()=>skipWaiting())));
addEventListener('activate',e=>e.waitUntil(caches.keys().then(k=>Promise.all(k.filter(x=>x.startsWith('ziplark-')&&x!==CACHE).map(x=>caches.delete(x)))).then(()=>clients.claim())));
addEventListener('fetch',e=>{if(e.request.method==='GET')e.respondWith(caches.open(CACHE).then(c=>c.match(e.request,{ignoreSearch:true})).then(r=>r||fetch(e.request)))});
