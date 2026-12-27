// Shared by every game: the canvas, the clock, touches, sounds, sparks and saved scores.
// A game calls Snack.add({...}) and its start(api) returns {update,draw,down,move,up,key}.
// Games draw on a page 360 wide and api.H tall, whatever the phone.
const Snack=(()=>{
const $=id=>document.getElementById(id),games=[],W=360,STEP=1/120;
const store={get(k,d){try{return JSON.parse(localStorage.getItem('snackade-'+k))??d}catch{return d}},set(k,v){try{localStorage.setItem('snackade-'+k,JSON.stringify(v))}catch{}}};
const cv=$('c'),c=cv.getContext('2d');
let def=null,game=null,api=null,scale=1,H=600,raf=0,last=0,acc=0,dead=false,paused=false,sparks=[],words=[],shake=0,ac=null,muted=store.get('muted',false),onEnd=()=>{},waiting=false,hm=null;const keys=new Set();
const tones={tap:[440,.05,'triangle'],good:[660,.09,'triangle',880],great:[660,.2,'triangle',1320],bad:[200,.22,'sawtooth',90],drop:[300,.1,'sine',150],pop:[900,.05,'sine',500],hit:[170,.06,'square',120],win:[523,.4,'triangle',1046],tick:[1000,.02,'square'],kick:[150,.13,'sine',45],hat:[5200,.03,'square'],bass:[262,.22,'triangle'],whoosh:[260,.16,'sine',620]};
function wake(){if(!ac)try{ac=new (window.AudioContext||window.webkitAudioContext)()}catch{}if(ac&&ac.state!=='running')ac.resume().catch(()=>{})}
function sfx(n,pitch=1){if(muted||!ac||ac.state!=='running')return;const[f,d,type,to]=tones[n],t=ac.currentTime,o=ac.createOscillator(),g=ac.createGain();o.type=type;o.frequency.setValueAtTime(f*pitch,t);if(to)o.frequency.exponentialRampToValueAtTime(to*pitch,t+d);g.gain.setValueAtTime(type==='sawtooth'||type==='square'?.06:.16,t);g.gain.exponentialRampToValueAtTime(.001,t+d);o.connect(g).connect(ac.destination);o.start(t);o.stop(t+d)}
// A steady engine note. It fades out by itself when a game stops asking for it.
function hum(f,v){if(!ac||ac.state!=='running')return;if(!hm){const o=ac.createOscillator(),l=ac.createBiquadFilter(),g=ac.createGain();o.type='sawtooth';l.type='lowpass';l.frequency.value=420;g.gain.value=0;o.connect(l).connect(g).connect(ac.destination);o.start();hm={o,g}}hm.at=performance.now();const n=ac.currentTime;hm.o.frequency.setTargetAtTime(f,n,.05);hm.g.gain.setTargetAtTime(muted?0:v*2.500,n,.06)}
setInterval(()=>{if(hm&&hm.at&&performance.now()-hm.at>150){hm.at=0;hm.g.gain.setTargetAtTime(0,ac.currentTime,.08)}},100);
const better=(a,b)=>b==null||(def.low?a<b:a>b);
const show=v=>v==null?'–':String(v);
function makeApi(){let s=def.low?0:def.level?store.get(def.id+'-level',1):0;$('score').textContent=s;
 return{W,H,c,sfx,hum,keys,get score(){return s},set score(v){s=v;$('score').textContent=v},
  get level(){return store.get(def.id+'-level',1)},set level(v){store.set(def.id+'-level',v)},
  rnd:(a=1,b)=>b===undefined?Math.random()*a:a+Math.random()*(b-a),
  burst(x,y,col,n=12,v=160){for(let i=0;i<n&&sparks.length<220;i++){const a=Math.random()*7,k=v*(.3+Math.random()*.7);sparks.push({x,y,vx:Math.cos(a)*k,vy:Math.sin(a)*k,t:.5+Math.random()*.3,col,r:2+Math.random()*3})}},
  record(v){store.set('best-'+def.id,v);$('best').textContent=v},
  say(text,x,y,col='#fff'){words.push({text,x,y,col,t:.9})},
  shake(n=8){shake=n;try{navigator.vibrate?.(25)}catch{}},
  // record:false means the try failed and the score does not count
  end({title,sub='',again='Play again',record=true,delay=.7}){if(dead)return;dead=true;const me=api,g=def;setTimeout(()=>{if(api!==me)return;const old=store.get('best-'+g.id,null);let note='';if(record&&better(s,old)){store.set('best-'+g.id,s);$('best').textContent=s;if(old!=null)note='New best!'}
   $('ct').textContent=title;$('cs').textContent=sub;$('cb').textContent=note||(old!=null?`Best: ${old}`:'');$('again').textContent=again;onEnd(g);$('card').hidden=false;$('again').focus({preventScroll:true})},delay*1000)}}}
function fit(){const r=$('stage').getBoundingClientRect();if(!r.width||!r.height)return;const w=Math.min(r.width,r.height*.72),d=Math.min(devicePixelRatio||1,2.5);scale=w/W;H=r.height/scale;cv.style.width=w+'px';cv.style.height=r.height+'px';cv.width=w*d;cv.height=r.height*d;c.setTransform(cv.width/W,0,0,cv.width/W,0,0)}
function begin(){dead=false;keys.clear();paused=false;sparks=[];words=[];shake=0;acc=0;last=0;fit();api=makeApi();$('card').hidden=true;waiting=!!def.wait;$('how').textContent=def.how+(waiting?' Tap to start.':'');$('how').classList.remove('off');game=def.start(api)}
function start(d){stop();def=d;$('play').hidden=false;$('play').style.setProperty('--g',d.ground);$('play').style.setProperty('--gi',d.ink||'#fff');$('unit').textContent=d.unit||'Score';$('best').textContent=show(store.get('best-'+d.id,null));begin();raf=requestAnimationFrame(tick)}
function stop(){cancelAnimationFrame(raf);def=game=api=null;$('play').hidden=true}
function step(dt){if(!dead||game.after)game.update(dt,dead);for(const p of sparks){p.x+=p.vx*dt;p.y+=p.vy*dt;p.vy+=260*dt;p.t-=dt}for(const w of words){w.y-=46*dt;w.t-=dt}shake=Math.max(0,shake-dt*30)}
function draw(){c.save();if(shake)c.translate((Math.random()-.5)*shake,(Math.random()-.5)*shake);game.draw(c);for(const p of sparks){c.globalAlpha=Math.max(0,Math.min(1,p.t*3));c.fillStyle=p.col;c.beginPath();c.arc(p.x,p.y,p.r,0,7);c.fill()}c.textAlign='center';c.textBaseline='middle';for(const w of words){c.globalAlpha=Math.max(0,Math.min(1,w.t*2));c.font='24px "Titan One",sans-serif';c.fillStyle=w.col;c.fillText(w.text,w.x,w.y)}c.restore()}
function tick(t){raf=requestAnimationFrame(tick);if(!game)return;const dt=last?Math.min(.05,(t-last)/1000):0;last=t;if(!paused&&!waiting){acc+=dt;while(acc>=STEP){step(STEP);acc-=STEP}sparks=sparks.filter(p=>p.t>0);words=words.filter(w=>w.t>0)}draw()}
const at=e=>{const r=cv.getBoundingClientRect();return{id:e.pointerId,x:(e.clientX-r.left)/scale,y:(e.clientY-r.top)/scale}};
let finger=null;
cv.addEventListener('pointerdown',e=>{wake();if(!game||dead||finger!=null&&!def.multi)return;e.preventDefault();finger=e.pointerId;try{cv.setPointerCapture(finger)}catch{}$('how').classList.add('off');if(waiting){waiting=false;return}game.down?.(at(e))});
cv.addEventListener('pointermove',e=>{if(game&&!dead&&(def.multi||e.pointerId===finger))game.move?.(at(e))});
for(const n of['pointerup','pointercancel'])cv.addEventListener(n,e=>{if(e.pointerId!==finger&&!def?.multi)return;if(e.pointerId===finger)finger=null;if(game&&!dead)n==='pointerup'?game.up?.(at(e)):(game.cancel||game.up)?.call(game,at(e))});
addEventListener('keydown',e=>{const k=e.key.length===1?e.key.toLowerCase():e.key;if(!game||dead||!$('card').hidden||e.repeat||e.ctrlKey||e.metaKey||e.altKey||e.target.closest?.('button,input'))return;if(k===' '||k.startsWith('Arrow')||/^[a-z1-9]$/.test(k)){e.preventDefault();wake();$('how').classList.add('off');if(waiting){waiting=false;return}keys.add(k);if(game.key)game.key(k);else if(k===' ')game.down?.({x:W/2,y:H/2})}});
addEventListener('keyup',e=>keys.delete(e.key.length===1?e.key.toLowerCase():e.key));addEventListener('blur',()=>keys.clear());
document.addEventListener('visibilitychange',()=>{paused=document.hidden;last=0});
// A turned phone changes the page's shape, so the round starts over at the new size.
let rt=0;addEventListener('resize',()=>{clearTimeout(rt);rt=setTimeout(()=>{if(!def)return;const h=H;fit();if(Math.abs(h-H)>2&&$('card').hidden){finger=null;begin()}},150)});
return{games,add(g){games.push(g)},store,start,stop,wake,sfx,again:()=>{if(def){finger=null;begin()}},onEnd(f){onEnd=f},get muted(){return muted},set muted(v){muted=v;store.set('muted',v)},get current(){return def},
 test:{get game(){return game},get dead(){return dead},get api(){return api},run(s){for(let i=0;i<s/STEP;i++)step(STEP)}}};
})();
// Drawing helpers
const box=(c,x,y,w,h,r,f)=>{c.beginPath();c.roundRect(x,y,w,h,r);if(f){c.fillStyle=f;c.fill()}},
 dot=(c,x,y,r,f)=>{c.beginPath();c.arc(x,y,Math.max(0,r),0,Math.PI*2);if(f){c.fillStyle=f;c.fill()}},
 label=(c,t,x,y,size,f,font='"Titan One"')=>{c.font=`${size}px ${font},sans-serif`;c.textAlign='center';c.textBaseline='middle';c.fillStyle=f;c.fillText(t,x,y)};
// Repeatable random numbers, so a level is the same each time
const seeded=n=>()=>{n=n+0x6D2B79F5|0;let t=Math.imul(n^n>>>15,1|n);t=t+Math.imul(t^t>>>7,61|t)^t;return((t^t>>>14)>>>0)/4294967296};
