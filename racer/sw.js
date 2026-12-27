// Saves the game on the phone so it opens without internet. Change CACHE whenever any file changes.
const CACHE='sunrise-gt-3';
const FILES=['./','index.html','style.css','app.webmanifest','icon-180.png','icon-192.png','icon-512.png','fonts/saira-condensed-latin-500-normal.woff2','fonts/saira-condensed-latin-700-normal.woff2','vendor/three.min.js',
 ...['main','track','car','race','world','look','sound','controls'].map(f=>`js/${f}.js`),...['car.glb','sky.webp','grass.webp','trees.webp','hex.png','tread.png','light.hdr','sky-sunset.webp','light-sunset.hdr','sky-desert.webp','light-desert.hdr'].map(f=>'assets/'+f)];
addEventListener('install',e=>e.waitUntil(caches.open(CACHE).then(c=>c.addAll(FILES.map(f=>new Request(f,{cache:'reload'})))).then(()=>skipWaiting())));
addEventListener('activate',e=>e.waitUntil(caches.keys().then(k=>Promise.all(k.filter(x=>x.startsWith('sunrise-gt-')&&x!==CACHE).map(x=>caches.delete(x)))).then(()=>clients.claim())));
addEventListener('fetch',e=>{if(e.request.method==='GET')e.respondWith(caches.open(CACHE).then(c=>c.match(e.request,{ignoreSearch:true})).then(r=>r||fetch(e.request)))});
