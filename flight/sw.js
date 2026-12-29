// Saves the game on the device so it opens without internet. Change CACHE whenever any file changes.
const CACHE='long-final-3';
const FILES=['./','index.html','style.css','app.webmanifest','icon-180.png','icon-192.png','icon-512.png','vendor/three.min.js','assets/trees.webp',
 ...['b612-latin-400','b612-latin-700','b612-mono-latin-400','b612-mono-latin-700'].map(f=>`fonts/${f}-normal.woff2`),
 ...['main','planes','terrain','physics','autopilot','systems','missions','sky','world','hangar','cockpit','effects','controls','sound'].map(f=>`js/${f}.js`)];
addEventListener('install',e=>e.waitUntil(caches.open(CACHE).then(c=>c.addAll(FILES.map(f=>new Request(f,{cache:'reload'})))).then(()=>skipWaiting())));
addEventListener('activate',e=>e.waitUntil(caches.keys().then(k=>Promise.all(k.filter(x=>x.startsWith('long-final-')&&x!==CACHE).map(x=>caches.delete(x)))).then(()=>clients.claim())));
addEventListener('fetch',e=>{if(e.request.method==='GET')e.respondWith(caches.open(CACHE).then(c=>c.match(e.request,{ignoreSearch:true})).then(r=>r||fetch(e.request)))});
