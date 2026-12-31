// Saves the app on the phone so it opens without internet (with the last prices seen). Change CACHE whenever any file changes.
const CACHE='tickerbook-12';
const FILES=['./','index.html','style.css','app.webmanifest','icon-180.png','icon-192.png','icon-512.png','fonts/libre-franklin-latin-wght-normal.woff2',...['app','store','importer','portfolio','market','stats','sync'].map(f=>`js/${f}.js`)];
addEventListener('install',e=>e.waitUntil(caches.open(CACHE).then(c=>c.addAll(FILES.map(f=>new Request(f,{cache:'reload'})))).then(()=>skipWaiting())));
addEventListener('activate',e=>e.waitUntil(caches.keys().then(k=>Promise.all(k.filter(x=>x.startsWith('tickerbook-')&&x!==CACHE).map(x=>caches.delete(x)))).then(()=>clients.claim())));
// Prices, news and charts always go to the network.
addEventListener('fetch',e=>{if(e.request.method==='GET'&&new URL(e.request.url).origin===location.origin)e.respondWith(caches.open(CACHE).then(c=>c.match(e.request,{ignoreSearch:true})).then(r=>r||fetch(e.request)))});
