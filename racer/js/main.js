import * as T3 from '../vendor/three.min.js';
import {buildTrack,COURSES,pointAt,at,clamp,lerp} from './track.js';
import {Race,LEVELS} from './race.js';
import {buildWorld,nightSky} from './world.js';
import {Garage,Effects,PAINTS} from './look.js';
import {Sound} from './sound.js';
import {Controls} from './controls.js';
const $=i=>document.getElementById(i),show=(i,on=true)=>{$(i).hidden=!on};
const store={get(k,d){try{return JSON.parse(localStorage.getItem('sunrise-gt-'+k))??d}catch{return d}},set(k,v){try{localStorage.setItem('sunrise-gt-'+k,JSON.stringify(v))}catch{}}};
const touchy=matchMedia('(pointer:coarse)').matches;
const opt={steer:'tilt',sense:1,flip:false,line:'auto',laps:3,unit:/^en-(US|GB)|^en$/i.test(navigator.language)?'mph':'km/h',sound:true,paint:2,level:'rookie',cam:0,course:'meadow',...store.get('options',{})};
const save=()=>store.set('options',opt);// best lap and wins, kept separately for every course
let all=store.get('courses',null);if(!all)all={meadow:store.get('records',{})};let records=all.meadow??={};
const time=t=>t==null?'–':`${t/60|0}:${(t%60).toFixed(3).padStart(6,'0')}`;

const stage=$('stage'),renderer=new T3.WebGLRenderer({canvas:$('gl'),antialias:true,powerPreference:'high-performance'});
renderer.toneMapping=T3.ACESFilmicToneMapping;renderer.toneMappingExposure=1.05;renderer.shadowMap.enabled=true;renderer.shadowMap.type=T3.PCFShadowMap;
const cam=new T3.PerspectiveCamera(50,2,.12,6000);let W=2,H=1,dpr=Math.min(devicePixelRatio||1,2);
function size(){const w=innerWidth,h=innerHeight,turn=touchy&&h>w;stage.classList.toggle('turned',turn);W=turn?h:w;H=turn?w:h;stage.style.width=W+'px';stage.style.height=H+'px';renderer.setPixelRatio(dpr);renderer.setSize(W,H,false);cam.aspect=W/H;cam.updateProjectionMatrix()}
addEventListener('resize',size);size();

let T;const snd=new Sound();snd.on=opt.sound;
const ctl=new Controls(stage,$('gas'),$('brake'),opt);
ctl.findHost();let noTilt=false;
let world,garage,fx,views=[],race,mode='menu',A,acc=0,last=0,count=0,shake=0,msgT=0,endT=0,camPos=new T3.Vector3,camLook=new T3.Vector3,snap=true,menuA=0,fovK=0;

// ---------------------------------------------------------------- loading
async function load(){
 let n=0;const total=7,tick=()=>{$('bar').style.width=4+96*++n/total+'%'},step=p=>p.then(v=>(tick(),v));
 const tl=new T3.TextureLoader,tex=(u,srgb=true)=>step(tl.loadAsync('assets/'+u).then(t=>{if(srgb)t.colorSpace=T3.SRGBColorSpace;t.anisotropy=8;return t}));
 const gl=new T3.GLTFLoader;gl.setMeshoptDecoder(T3.MeshoptDecoder);
 const[grass,trees,hex,tread,gltf]=await Promise.all([tex('grass.webp'),tex('trees.webp'),tex('hex.png',false),tex('tread.png',false),step(gl.loadAsync('assets/car.glb')),document.fonts?.load('700 40px "Saira Condensed"').catch(()=>{})]);
 grass.wrapS=grass.wrapT=T3.RepeatWrapping;A={grass,trees,hex,tread};base={...A};
 $('lmsg').textContent='Building the circuit…';await new Promise(r=>setTimeout(r,30));
 await build(COURSES.find(c=>c.id===opt.course)||COURSES[0]);tick();garage=new Garage(gltf,A,world.shade);
 for(let i=0;i<6;i++){const v=garage.make(PAINTS[(opt.paint+i)%PAINTS.length][1],i===0);world.scene.add(v.root);views.push(v)}
 menu();await renderer.compileAsync(world.scene,cam).catch(()=>{});tick();ready=true;$('load').style.opacity=0;setTimeout(()=>show('load',false),500);requestAnimationFrame(frame)}

// ---------------------------------------------------------------- courses
let base,ready=false,busy=false;const skies={};
async function air(look){if(skies[look])return skies[look];if(look==='night')return skies.night=nightSky(renderer);const n={meadow:'',pine:'-sunset',canyon:'-desert'}[look];
 const[sky,hdr]=await Promise.all([new T3.TextureLoader().loadAsync(`assets/sky${n}.webp`),new T3.HDRLoader().loadAsync(`assets/light${n}.hdr`)]);sky.colorSpace=T3.SRGBColorSpace;sky.generateMipmaps=false;sky.minFilter=T3.LinearFilter;hdr.mapping=T3.EquirectangularReflectionMapping;const p=new T3.PMREMGenerator(renderer),env=p.fromEquirectangular(hdr).texture;p.dispose();hdr.dispose();return skies[look]={sky,env}}
async function build(c){const a=await air(c.look);if(world){for(const v of views)world.scene.remove(v.root);world.dispose()}
 A={...base,...a};T=buildTrack(c);world=buildWorld(T,A,renderer);renderer.toneMappingExposure=world.exposure;fx=new Effects(world.scene);for(const v of views){v.init=0;world.scene.add(v.root)}records=all[c.id]??={};makeMap()}
async function pick(c){if(busy||T.course.id===c.id)return;busy=true;const l=$('load');$('lmsg').textContent='Driving to '+c.name+'…';l.style.opacity=1;show('load');await new Promise(r=>setTimeout(r,60));
 try{await build(c);opt.course=c.id;save();menu();courses();await renderer.compileAsync(world.scene,cam).catch(()=>{})}catch(e){console.error(e);menu();say('That course could not load',2)}
 busy=false;l.style.opacity=0;setTimeout(()=>busy||show('load',false),400)}
for(const c of COURSES){const b=document.createElement('button'),k=document.createElement('canvas'),n=document.createElement('span');k.width=k.height=120;outline(k.getContext('2d'),c.pts.map(p=>[-p[0],-p[1]]),120,[[9,'#f6f2e8']],true);n.textContent=c.name;b.append(k,n);b.dataset.id=c.id;b.className='c-'+c.look;b.onclick=()=>pick(c);$('courses').append(b)}
function courses(){for(const b of $('courses').children)b.setAttribute('aria-pressed',b.dataset.id===T.course.id)}
// draws a course from above and returns how to place a point on it
function outline(g,P,n,pens,curvy){let a=[1e9,-1e9,1e9,-1e9];for(const[x,y]of P)a=[Math.min(a[0],x),Math.max(a[1],x),Math.min(a[2],y),Math.max(a[3],y)];const k=n*.88/Math.max(a[1]-a[0],a[3]-a[2]),ox=n/2-(a[0]+a[1])/2*k,oy=n/2-(a[2]+a[3])/2*k,q=P.map(([x,y])=>[x*k+ox,y*k+oy]),m=q.length;
 for(const[w,c]of pens){g.beginPath();if(curvy)for(let i=0;i<m;i++){const s=q[i],e=q[(i+1)%m],u=[(s[0]+e[0])/2,(s[1]+e[1])/2],v=q[(i+2)%m];if(!i)g.moveTo(...u);g.quadraticCurveTo(...e,(e[0]+v[0])/2,(e[1]+v[1])/2)}else for(const p of q)g.lineTo(...p);g.closePath();g.lineWidth=w;g.strokeStyle=c;g.lineJoin='round';g.stroke()}return(x,y)=>[x*k+ox,y*k+oy]}

// ---------------------------------------------------------------- menus
function seg(id,list,get,set){const el=$(id);el.replaceChildren(...list.map(([v,t])=>{const b=document.createElement('button');b.textContent=t;b.onclick=()=>{set(v);save();draw()};b.dataset.v=JSON.stringify(v);return b}));const draw=()=>{for(const b of el.children)b.setAttribute('aria-pressed',b.dataset.v===JSON.stringify(get()))};draw();return draw}
const dress=()=>views.forEach((v,i)=>v.paint(PAINTS[(opt.paint+i)%PAINTS.length][1]));
PAINTS.forEach(([n,c],i)=>{const b=document.createElement('button');b.style.background=c;b.setAttribute('aria-label',n);b.onclick=()=>{opt.paint=i;save();dress();paints()};$('paints').append(b)});
const paints=()=>{[...$('paints').children].forEach((b,i)=>b.setAttribute('aria-pressed',i===opt.paint));$('pname').textContent=PAINTS[opt.paint][0]};paints();
const blurb={rookie:'Rookie: helps you brake and steer',racer:'Racer: a real fight',pro:'Pro: no helpers'};
const lname=()=>{if(!T)return;$('lname').textContent=blurb[opt.level];const b=records.best,w=['rookie','racer','pro'].filter(l=>records[l]===1).map(l=>LEVELS[l].name);$('rec').textContent=[T.course.name,b?'Best lap '+time(b):'',w.length?'Won '+w.join(', '):''].filter(Boolean).join('. ')};
seg('levels',Object.entries(LEVELS).map(([k,v])=>[k,v.name]),()=>opt.level,v=>{opt.level=v;lname()});
seg('oSteer',[['tilt','Turn phone'],['slide','Slide thumb']],()=>opt.steer,v=>{opt.steer=v;noTilt=false;if(v==='tilt')ctl.askTilt()});
seg('oSense',[[.7,'Calm'],[1,'Normal'],[1.4,'Quick']],()=>opt.sense,v=>opt.sense=v);
seg('oFlip',[[false,'Normal'],[true,'Swapped']],()=>opt.flip,v=>opt.flip=v);
seg('oLine',[['auto','By level'],['on','On'],['off','Off']],()=>opt.line,v=>opt.line=v);
seg('oLaps',[[1,'1'],[3,'3'],[5,'5'],[10,'10']],()=>opt.laps,v=>opt.laps=v);
seg('oUnit',[['mph','mph'],['km/h','km/h']],()=>opt.unit,v=>opt.unit=v);
seg('oSound',[[true,'On'],[false,'Off']],()=>opt.sound,v=>{opt.sound=v;snd.mute(!v)});
function menu(){mode='menu';race=new Race(T,{level:opt.level});for(const[i,c]of race.cars.entries())if(i){c.reset(T.L-30-i*9,i%2?3:-3)}race.me.reset(24,-1.6);race.me.steer=-.32;snd.quiet();fx.clear();world.setGuide(false);['hud','pause','result','settings','how','noTilt'].forEach(i=>show(i,false));show('menu');lname();courses();snap=true;for(const v of views)v.init=0}
async function begin(kind){if(busy)return;snd.start();
 if(opt.steer==='tilt'&&touchy&&!noTilt)while(!ctl.tiltSeen&&!await ctl.askTilt()){ // say so, rather than quietly changing the steering
  $('tiltWhy').textContent=window.claude?'Turning the phone does not work inside the Claude app. Open this page in Safari instead, then tap Allow when it asks about motion.':'The phone is not sharing its motion. Close the game completely, open it again, tap Race, then tap Allow.';show('noTilt');const again=await new Promise(r=>{$('bTilt').onclick=()=>r(true);$('bSlide').onclick=()=>r(false)});show('noTilt',false);if(!again){noTilt=true;break}}
 const slide=opt.steer!=='tilt'||noTilt;$('how').classList.toggle('slide',slide);$('howSteer').textContent=!touchy?'Arrow keys or A and D. Up is gas, down is brake':slide?'Slide a thumb left or right while you hold a pedal':'Turn the phone like a steering wheel';
 const seen=touchy?(slide?'slide':'tilt'):'keys';
 if(store.get('seen','')!==seen){show('how');await new Promise(r=>$('bHow').onclick=r);store.set('seen',seen);show('how',false)}
 start(kind)}
let kind='race';
function start(k){kind=k;race=new Race(T,{level:opt.level,laps:opt.laps,mode:k});fx.clear();for(const v of views)v.init=0;['menu','pause','result'].forEach(i=>show(i,false));show('hud');const ln=opt.line==='auto'?race.lv.line||k==='trial':opt.line==='on';world.setGuide(ln);
 $('posn').style.visibility=k==='race'?'':'hidden';$('best').textContent=records.best?'Best '+time(records.best):'';snap=true;acc=0;endT=0;mode='drive';count=k==='race'?-1.6:99;lit=-1;world.lamps.forEach(l=>l.material.emissiveIntensity=0);if(k==='trial'){race.me.vx=32;race.me.gear=3;say('Clock starts at the line',2.2)}}
let lit=-1;
$('bRace').onclick=()=>begin('race');$('bTrial').onclick=()=>begin('trial');$('bSet').onclick=()=>show('settings');$('bDone').onclick=()=>show('settings',false);
const pause=()=>{if(mode==='drive'&&!endT){mode='pause';show('pause');snd.quiet()}};
$('bPause').onclick=pause;$('bResume').onclick=()=>{show('pause',false);mode='drive';snd.start()};$('bRestart').onclick=()=>start(kind);$('bQuit').onclick=$('bMenu').onclick=menu;$('bAgain').onclick=()=>start(kind);
$('bCam').onclick=()=>{opt.cam=(opt.cam+1)%3;save();snap=true};
addEventListener('keydown',e=>{if(e.code==='KeyC'&&mode==='drive')$('bCam').click();if(e.code==='Escape')mode==='pause'?$('bResume').click():pause()});
document.addEventListener('visibilitychange',()=>{if(document.hidden){pause();snd.ctx?.suspend()}else snd.ctx?.resume()});
function say(t,s=1.6,big){const m=$('msg');m.textContent=t;m.className='on'+(big?' big':'');msgT=s}

// ---------------------------------------------------------------- finish
function results(){show('hud',false);show('result');mode='done';const me=race.me,p=me.pos;$('rTitle').textContent=['You won!','Second place','Third place'][p-1]||`You finished ${p}th`;
 const rec=!records.best||me.best<records.best;if(rec)records.best=me.best;if(!records[opt.level]||p<records[opt.level])records[opt.level]=p;store.set('courses',all);
 $('rSub').textContent='Best lap '+time(me.best)+(rec?' – new record!':'');snd.fanfare(p===1);list()}
function list(){const w=race.order[0].done;$('rList').replaceChildren(...race.order.map((c,i)=>{const li=document.createElement('li');if(c.me)li.className='me';for(const t of[i+1,c.name,c.done==null?'still racing':i?'+'+(c.done-w).toFixed(3):time(c.done)]){const s=document.createElement('span');s.textContent=t;li.append(s)}return li}))}

// ---------------------------------------------------------------- map
const map=$('map').getContext('2d');let bg;
function makeMap(){bg=document.createElement('canvas');bg.width=bg.height=220;const g=bg.getContext('2d'),f=outline(g,Array.from({length:T.N/4|0},(_,i)=>[-T.x[i*4],-T.z[i*4]]),220,[[13,'#000a'],[7,'#f6f2e8']]);map.xy=(x,z)=>f(-x,-z);const[x,y]=map.xy(0,0);g.fillStyle='#c3271b';g.fillRect(x-9,y-2.5,18,5)}
function drawMap(){map.clearRect(0,0,220,220);map.drawImage(bg,0,0);race.cars.slice().reverse().forEach(c=>{const[x,y]=map.xy(c.x,c.z);map.beginPath();map.arc(x,y,c.me?10:7,0,7);map.fillStyle=c.me?'#ffb52e':PAINTS[(opt.paint+c.id)%PAINTS.length][1];map.fill();map.lineWidth=2.5;map.strokeStyle=c.me?'#111':'#fff';map.stroke()})}

let hudN=0;const put=(i,t)=>{const e=$(i);if(e.textContent!==t)e.textContent=t};
function hud(dt,inp){const c=race.me,k=opt.unit==='mph'?2.237:3.6;put('spd',String(Math.round(c.speed*k)));put('gear',race.state==='grid'?'N':c.rev?'R':String(c.gear));put('unit',opt.unit);const r=clamp((c.rpm-1000)/7400,0,1);$('rev').firstElementChild.style.clipPath=`inset(0 ${100-r*100}% 0 0)`;$('rev').classList.toggle('max',r>.94);$('st').firstElementChild.style.transform=`translateX(${inp.steer*100}px)`;
 if(hudN++%4)return;put('pos',String(c.pos));put('of','/'+race.cars.length);put('lap',kind==='trial'?'Lap '+Math.max(1,c.lap):`Lap ${clamp(c.lap,1,race.laps)}/${race.laps}`);put('time',time(c.lap?Math.max(0,race.time-c.lapStart):0));drawMap();
 $('dash').classList.toggle('in',opt.cam===2);if(opt.cam===2)dash(c,k)}
function dash(c,k){const t=garage.dash,g=t.image.getContext('2d');g.fillStyle='#020202';g.fillRect(0,0,512,128);const n=22,r=(c.rpm-1000)/7400*n;for(let i=0;i<n;i++){g.fillStyle=i<r?(i>18?'#f21':i>13?'#fa2':'#e9e4d8'):'#222';g.fillRect(70+i*17,12,13,22)}g.fillStyle='#ffb52e';g.textAlign='center';g.font='700 84px "Saira Condensed",sans-serif';g.fillText(race.state==='grid'?'N':c.rev?'R':c.gear,150,114);g.fillStyle='#fff';g.fillText(Math.round(c.speed*k),310,114);g.font='700 28px "Saira Condensed",sans-serif';g.fillText(opt.unit,415,112);t.needsUpdate=true}

// ---------------------------------------------------------------- cameras
const v1=new T3.Vector3,v2=new T3.Vector3,qa=new T3.Quaternion;
function camera(dt,t){const c=race.me,v=views[0];let fov=50;
 if(mode==='menu'){menuA+=dt*.1;const a=.62+Math.sin(menuA)*.5,p=v.root.position;cam.position.set(p.x+Math.sin(a)*6,p.y+1.05+.25*Math.sin(menuA*1.7),p.z+Math.cos(a)*6);cam.up.set(0,1,0);v1.set(p.x,p.y+.62,p.z);cam.lookAt(v1);cam.rotateY(.2);cam.rotateX(-.03);fov=40}
 else if(endT||mode==='done'){const p=v.root.position,s=c.loc.s,q=pointAt(T,Math.floor(s/150)*150+90,11);cam.position.set(q.x,q.y+2.4,q.z);v1.set(p.x,p.y+.7,p.z);const d=cam.position.distanceTo(v1);cam.up.set(0,1,0);cam.lookAt(v1);cam.rotateY(.1*(mode==='done'));fov=clamp(420/d,14,52)}
 else{const sp=clamp(c.speed/80,0,1);shake=Math.max(0,shake-dt*2.2);const j=(sp**3*.012+(c.surf==='road'?0:.03*Math.min(1,c.speed/20))+shake*.07);const jx=(Math.random()-.5)*j,jy=(Math.random()-.5)*j;
  if(opt.cam===0){const s=Math.sin(c.h),o=Math.cos(c.h),wx=s*c.vx-o*c.vy,wz=o*c.vx+s*c.vy,k=clamp(c.vx/14,0,1)*.62;let dx=lerp(s,wx/(c.speed||1),k),dz=lerp(o,wz/(c.speed||1),k);const l=Math.hypot(dx,dz)||1;dx/=l;dz/=l;
   fovK+=(clamp(c.ax*.028,-.35,.35)-fovK)*Math.min(1,dt*3);const D=5.75+fovK+sp*.35;v2.set(dx,0,dz);if(snap)camLook.copy(v2);else camLook.lerp(v2,1-Math.exp(-dt*7)).normalize();
   const gx=c.x-camLook.x*D,gz=c.z-camLook.z*D,behind=pointAt(T,c.loc.s-D,clamp(c.loc.lat,-7,7)),y=lerp(c.gy,behind.y,.75)+1.62;camPos.y=snap?y:lerp(camPos.y,y,1-Math.exp(-dt*11));cam.position.set(gx+jx,camPos.y+jy,gz);
   const a=pointAt(T,c.loc.s+9,0);cam.up.set(0,1,0);v1.set(c.x+camLook.x*7,lerp(c.gy,a.y,.7)+.3,c.z+camLook.z*7);cam.lookAt(v1);cam.rotateZ(-c.ay*.0011);fov=51+sp*17}
  else{const h=opt.cam===1;v1.set(0,h?1.0:.94,h?1.42:.1).applyQuaternion(v.root.quaternion);cam.position.copy(v.root.position).add(v1);cam.position.y+=jy*.5+(h?c.pitch*-.6:0);qa.setFromAxisAngle(v2.set(0,1,0),Math.PI-(h?0:c.steer*.22));cam.quaternion.copy(v.root.quaternion).multiply(qa);cam.rotateX(-.045-(c.pitch*.5));cam.rotateZ(c.roll*.35+jx*.1);fov=(h?54:56)+sp*13}
  snap=false}
 cam.fov=fov;cam.updateProjectionMatrix();
 const bon=mode==='drive'&&!endT&&opt.cam===1;v.lo.visible=false;v.hi.visible=true;v.steerG.visible=!bon;
 // cameras never dip under the grass
 world.sky.position.copy(cam.position)}

// ---------------------------------------------------------------- one frame
let slow=0,fast=0,settle=0;
function frame(t){requestAnimationFrame(frame);let dt=(t-last)/1000||.016;last=t;if(dt>.1)dt=.1;tune(dt);const n=Math.round(dt*120);if(n>0&&Math.abs(dt-n/120)<.0016)dt=n/120;tick(dt);renderer.render(world.scene,cam)}
function tune(dt){if(mode!=='drive'||(settle+=dt)<2)return;if(dt>.0205)slow++;else fast++;if(slow+fast<70)return;if(slow>42&&dpr>1){dpr=Math.max(1,dpr-.25);size()}else if(slow>50&&dpr<=1&&world.sun.shadow.mapSize.x>1024){world.sun.shadow.mapSize.set(1024,1024);world.sun.shadow.map?.dispose();world.sun.shadow.map=null;world.scene.userData.tufts.forEach((m,i)=>m.count=360)}slow=fast=0}
function tick(dt){let inp={steer:0,gas:0,brake:0};
 if(mode==='drive'||mode==='done'){inp=ctl.read(dt);
  if(race.state==='grid'){count+=dt;const n=Math.floor(count);if(n!==lit&&n>=0&&n<5){world.lamps[n].material.emissiveIntensity=6;snd.tone(440)}lit=n;if(count>5.7){race.go();world.lamps.forEach(l=>l.material.emissiveIntensity=0);snd.tone(880,.6);say('Go!',1.1,true);count=99}}
  acc+=dt;while(acc>=1/120-1e-6){race.step(1/120,inp);acc-=1/120}
  const me=race.me;for(const e of race.events){if(e.type==='lap'){if(!records.best||e.time<records.best){if(kind==='trial'){records.best=e.time;store.set('courses',all);say('New record '+time(e.time),2.6);snd.fanfare(true)}else if(!me.done)say(time(e.time),2.4)}else if(!me.done)say(time(e.time),2.4);if(e.lap===race.laps-1&&kind==='race')setTimeout(()=>mode==='drive'&&say('Final lap',1.8),1500);$('best').textContent='Best '+time(Math.min(records.best||1e9,me.best))}
   else if(e.type==='finish'){endT=.001;say('Finish!',2.4,true)}else if(e.type==='bump'){snd.thud(e.v);shake=Math.min(1,shake+e.v*.12)}else if(e.type==='rescue'){say('Back on track',1.3);snap=true;for(const v of views)v.init=0}}race.events.length=0;
  if(me.hit>.8){snd.thud(me.hit);shake=Math.min(1,shake+me.hit*.14);if(me.speed>7)fx.sparks(me.x-Math.cos(me.h)*me.hitSide,me.gy+.5,me.z+Math.sin(me.h)*me.hitSide,me,Math.min(24,6+me.hit*4|0))}for(const c of race.cars)c.hit=0;
  if(me.wrong&&me.speed>3&&!me.done&&msgT<=0)say('Turn around',.4);
  if(endT){endT+=dt;if(mode==='drive'&&endT>3)results()}if(mode==='done'&&hudN++%30===0)list();
  if(mode==='drive')hud(dt,inp);snd.update(me,race.cars,opt.cam===2&&!endT)}
 if(msgT>0&&(msgT-=dt)<=0)$('msg').classList.remove('on');
 for(const[i,v]of views.entries()){const c=race.cars[i];v.root.visible=!!c;if(!c)continue;v.place(T,c);if(i){const d=Math.hypot(c.x-cam.position.x,c.z-cam.position.z);v.setDetail(mode!=='menu'&&d<11);if(mode==='drive'||mode==='done')fx.car(c,dt,d<60)}else if(mode==='drive'||mode==='done')fx.car(c,dt,true)}
 camera(dt);fx.step(dt,H*dpr/(2*Math.tan(cam.fov*Math.PI/360)));
 const c=race.me,f=mode==='menu'?0:9;world.sun.target.position.set(c.x+Math.sin(c.h)*f,c.gy,c.z+Math.cos(c.h)*f);world.sun.position.copy(world.sun.target.position).addScaledVector(SUNV,70);
 world.guide.uniforms.s.value=c.loc.s;world.guide.uniforms.v.value=c.vx}
import {SUN as SUNV} from './world.js';
// used by the automatic tests
window.game={get race(){return race},get mode(){return mode},get view(){return{cam,scene:world.scene,renderer}},tick:(s,ai)=>{const o=ctl.read;if(ai)ctl.read=()=>ai(race);for(let i=0;i<s*60;i++)tick(1/60);ctl.read=o;renderer.render(world.scene,cam)},opt,start,menu,pick:id=>pick(COURSES.find(c=>c.id===id)),ctl,stats:()=>({...renderer.info.render,geo:renderer.info.memory})};
load().catch(e=>{console.error(e);$('lmsg').textContent='The game could not load. Check the internet connection, then close it and open it again.'});
if('serviceWorker'in navigator&&/^(https:|http:\/\/localhost)/.test(location.href)&&!/claude/.test(location.host))navigator.serviceWorker.register('sw.js').catch(()=>{});
