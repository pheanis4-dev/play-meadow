// Saves every game on the phone so they open without internet. Change CACHE whenever any file changes.
const CACHE='snackade-3';
const FILES=['./','index.html','style.css','app.webmanifest','icon-180.png','icon-192.png','icon-512.png','fonts/russo-one-latin-400-normal.woff2','fonts/rubik-latin-wght-normal.woff2','js/stage3d.js','js/engine.js','js/app.js','vendor/three.min.js','assets/trees.webp','assets/sky.webp','assets/sky-dusk.webp','assets/foil.webp','shots/sunrise-gt.webp',
 ...['sky-school','snow-shift','clover-acre','pocket-putt','skyline-stack','powder-line','top-corner','deep-lantern','booster-back','ten-down'].map(f=>`js/3d/${f}.js`),
 ...['sky-school','snow-shift','clover-acre','moth-light','sum-snack','pocket-putt','crab-shove','toast-drum','dandelion','gutter-gecko','echo-frogs','soup-rain','penguin-post','skyline-stack','post-haste','wobble-goat','odd-sock','comet-keeper','paint-creep','bun-bounce','powder-line','top-corner','deep-lantern','booster-back','ten-down'].flatMap(f=>[`js/games/${f}.js`,`shots/${f==='skyline-stack'?'pudding-pile':f}.webp`])];
addEventListener('install',e=>e.waitUntil(caches.open(CACHE).then(c=>c.addAll(FILES.map(f=>new Request(f,{cache:'reload'})))).then(()=>skipWaiting())));
addEventListener('activate',e=>e.waitUntil(caches.keys().then(k=>Promise.all(k.filter(x=>x.startsWith('snackade-')&&x!==CACHE).map(x=>caches.delete(x)))).then(()=>clients.claim())));
addEventListener('fetch',e=>{if(e.request.method==='GET')e.respondWith(caches.open(CACHE).then(c=>c.match(e.request,{ignoreSearch:true})).then(r=>r||fetch(e.request)))});
