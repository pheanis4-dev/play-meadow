// The game loop, cameras, menu and display.
import * as T from '../vendor/three.min.js';
import {PLANES,planeById} from './planes.js';
import {LANDS,Land,landById,clamp,lerp,smooth} from './terrain.js';
import {Plane,KT,FT} from './physics.js';
import {MISSIONS,Mission,missionById,MEDALS,clock,thermalsFor} from './missions.js';
import {steer} from './autopilot.js';
import {HOURS,setHaze,makeSky,skyLight,Clouds,rawColor} from './sky.js';
import {World} from './world.js';
import {Model} from './hangar.js';
import {Cockpit} from './cockpit.js';
import {Course,Puffs} from './effects.js';
import {Controls} from './controls.js';
import {Sound} from './sound.js';
const $=i=>document.getElementById(i),el=(t,c,x)=>{const e=document.createElement(t);if(c)e.className=c;if(x!==undefined)e.textContent=x;return e};

// ---- saved choices and best results
const KEY='long-final-1',save={plane:'wren',land:'alpine',hour:'morning',wind:'calm',start:'runway',tab:'free',mission:'first',best:{},opt:{}};try{Object.assign(save,JSON.parse(localStorage.getItem(KEY)||'{}'))}catch{}
const coarse=matchMedia('(pointer:coarse)').matches,opt=save.opt=Object.assign({help:true,invert:false,sense:1,units:'kt',quality:coarse?1:2,sound:true,numbers:coarse,buttons:coarse?'on':'off'},save.opt),store=()=>{try{localStorage.setItem(KEY,JSON.stringify(save))}catch{}};
const WINDS={calm:{name:'Calm',speed:0,gust:0},breeze:{name:'Breeze',speed:5,gust:.7},rough:{name:'Rough',speed:10,gust:1.9}};
if(!planeById(save.plane)||!LANDS.some(l=>l.id===save.land)||!HOURS[save.hour]||!WINDS[save.wind]||!missionById(save.mission))Object.assign(save,{plane:'wren',land:'alpine',hour:'morning',wind:'calm',mission:'first'});

// ---- graphics
let R;try{R=new T.WebGLRenderer({canvas:$('gl'),antialias:true,powerPreference:'high-performance'})}catch{$('loadT').textContent='This browser cannot show 3D graphics, which the simulator needs.';throw new Error('no WebGL')}
R.toneMapping=T.ACESFilmicToneMapping;R.shadowMap.enabled=true;R.shadowMap.type=T.PCFShadowMap;R.autoClear=false;R.info.autoReset=true;
const cam=new T.PerspectiveCamera(58,1,1.5,90000),eye=new T.PerspectiveCamera(68,1,.03,20),over=$('over').getContext('2d');let W=1,H=1,dpr=1,scale=1;
function size(){W=innerWidth;H=innerHeight;dpr=Math.min(devicePixelRatio||1,[1,1.5,2][opt.quality])*scale;R.setPixelRatio(dpr);R.setSize(W,H,false);const o=$('over'),d=Math.min(devicePixelRatio||1,2);o.width=W*d;o.height=H*d;over.setTransform(d,0,0,d,0,0);cam.aspect=eye.aspect=W/H;fov()}
const fov=()=>{const p=H>W;cam.fov=state==='menu'?46:view==='cockpit'?(p?80:66)-lean*(p?10:14):p?70:58;eye.fov=cam.fov;cam.updateProjectionMatrix();eye.updateProjectionMatrix()};

const assets={},lands={};let scene,world,sky,sun,hemi,clouds,env,hour,land,P,model,cockpit,course,puffs,M=null,chart=null,sceneKey='',state='load',view='chase',busy=0,wreck=0,smokeOn=false,demo=0;
const sound=new Sound;sound.on=opt.sound;
const tick=()=>new Promise(r=>setTimeout(r));
async function bar(f,t){$('load').querySelector('u').style.width=`${f*100}%`;if(t)$('loadT').textContent=t;await tick()}
// build a land once, then keep its shape in memory
async function getLand(id){if(lands[id])return lands[id];const L=new Land(landById(id));let t=performance.now();for(const f of L.fill(24))if(performance.now()-t>40){await bar(f*.55,{alpine:'Raising the mountains',islands:'Raising the islands',canyon:'Carving the canyon',harbour:'Building the city'}[id]);t=performance.now()}return lands[id]=L}
async function build(landId,hourId){const key=landId+hourId+opt.quality;if(key===sceneKey)return true;const job=++busy;$('load').classList.remove('off');const L=await getLand(landId);if(job!==busy)return false;await bar(.6,'Laying out the scenery');if(!assets.trees){assets.trees=await new T.TextureLoader().loadAsync('assets/trees.webp');assets.trees.colorSpace=T.SRGBColorSpace;assets.trees.anisotropy=4}await Promise.all(['400','700'].flatMap(w=>['B612','"B612 Mono"'].map(f=>document.fonts?.load(`${w} 40px ${f}`)))).catch(()=>{});if(job!==busy)return false;
 // clear the old land away
 if(world){world.dispose();env?.dispose();scene.traverse(o=>{if(!world.group.getObjectById(o.id)){o.geometry?.dispose();for(const m of[].concat(o.material||[]))m.dispose()}});scene.clear()}
 land=L;hour=HOURS[hourId];setHaze(hour);scene=new T.Scene;scene.fog=new T.Fog(0,hour.haze,900);scene.fog.color.copy(new T.Color(hour.horizon));R.toneMappingExposure=hour.exposure;
 env=skyLight(R,hour);scene.environment=env.texture;scene.environmentIntensity=hour.night?.6:.85;sky=makeSky(hour);scene.add(sky);hemi=new T.HemisphereLight(hour.sky,hour.ground,hour.hemi);scene.add(hemi);
 sun=new T.DirectionalLight(hour.light,hour.power);sun.castShadow=opt.quality>0;sun.shadow.mapSize.set(1024*Math.max(1,opt.quality),1024*Math.max(1,opt.quality));sun.shadow.bias=-.0006;sun.shadow.normalBias=.03;scene.add(sun,sun.target);await bar(.7);
 world=new World(L,hour,opt.quality,assets,R,env);scene.add(world.group);const th=L.thermals=thermalsFor(L,hourId);clouds=new Clouds(L,hour,th,opt.quality);scene.add(clouds.mesh);puffs=new Puffs;scene.add(puffs.mesh);await bar(.9);chart=drawChart(L);model=course=null;sceneKey=key;return true}
function setPlane(id){const d=planeById(id);if(model){scene.remove(model.g);model.g.traverse(o=>{o.geometry?.dispose();if(o.material){o.material.map?.dispose();o.material.dispose()}})}P=new Plane(d,land);P.thermals=land.thermals;model=new Model(d);scene.add(model.g);const s=Math.max(9,d.b*.62);Object.assign(sun.shadow.camera,{left:-s,right:s,top:s,bottom:-s,near:10,far:5000});sun.shadow.camera.updateProjectionMatrix();cockpit?.dispose();cockpit=null}
// a small painted map, used by the round map, the cockpit screens and the menu
function drawChart(L,n=512){const c=document.createElement('canvas');c.width=c.height=n;const g=c.getContext('2d'),I=g.createImageData(n,n),id=L.def.id,S={alpine:[[190,205,150],[214,203,160],[190,160,120],[245,245,242]],islands:[[170,196,130],[196,196,130],[186,150,108],[150,112,92]],canyon:[[222,190,140],[224,170,118],[200,120,76],[172,92,62]],harbour:[[206,206,170],[186,198,144],[196,176,128],[186,150,112]]}[id],top={alpine:1700,islands:900,canyon:560,harbour:520}[id];
 for(let j=0;j<n;j++)for(let i=0;i<n;i++){const u=i/n*(L.N-1)|0,v=j/n*(L.N-1)|0,k=v*L.N+u,h=L.H[k],e=L.H[Math.max(0,k-3)],o=(j*n+i)*4;let r;if(h<0){const q=clamp(-h/40,0,1);r=[lerp(168,112,q),lerp(208,164,q),lerp(222,196,q)]}else{const t=clamp(h/top,0,.999)*3,a=S[t|0],b=S[Math.min(3,(t|0)+1)],f=t%1,sh=clamp(1+(h-e)*.006,.62,1.25);r=[0,1,2].map(q=>lerp(a[q],b[q],f)*sh)}I.data[o]=r[0];I.data[o+1]=r[1];I.data[o+2]=r[2];I.data[o+3]=255}
 g.putImageData(I,0,0);const s=n/(L.half*2),X=x=>(x+L.half)*s;if(L.city){g.fillStyle='#a99b8a88';for(const b of L.city.towers)g.fillRect(X(b.x)-1,X(b.z)-1,2,2);g.fillStyle='#b2553f';for(const b of L.bridges)g.fillRect(X(b.x)-1,X(b.zc-b.span-330),2,(b.span*2+660)*s)}g.fillStyle='#20272c';g.fillRect(X(L.rw.x)-1.500,X(L.rw.z-L.rw.len/2),3,L.rw.len*s);return c}

// ---- starting a flight
function wind(id){const w=WINDS[id];P.wind={speed:w.speed,gust:w.gust,dir:.45};world.wind(P.wind)}
function begin(){model?.inside(false);if(course){scene.remove(course.g);course=null}setPlane(save.plane);P.assist=opt.help;M=null;wreck=0;smokeOn=false;const d=P.def;
 if(save.tab==='ch'){const m=missionById(save.mission);wind('calm');M=new Mission(m,land,P);course=new Course(M,hour.night);scene.add(course.g);if(M.aim&&m.final)world.mark(M.aim)}
 else{wind(save.wind);const r=land.rw;if(save.start==='runway'&&d.engine!=='none')P.reset({x:r.x,z:r.z+r.len/2-(d.len+25),h:0,ground:true,flap:d.flap.length>1?1:0});else P.reset({x:r.x,z:r.z+r.len/2+1800,y:Math.max(land.surface(r.x,r.z+r.len/2+1800)+120,r.y+(d.engine==='none'?750:420)),h:0,speed:d.cruise,throttle:d.engine==='none'?0:.6})}
 ctl.reset();acc=0;prev=null;camS=null;look.x=look.y=0;state='fly';view=view==='flyby'?'chase':view;$('menu').hidden=$('done').hidden=$('pause').hidden=true;$('hud').hidden=false;ctl.on=true;setView(view);world.update(P.p,0,true);sound.start(d.engine);
 $('gList').replaceChildren(...(M?.figures||[]).map(f=>el('li','',f.name)));$('tGear').hidden=!!d.fixed;$('tFlap').hidden=d.flap.length<2;$('gr').hidden=!!d.fixed;$('fl').hidden=d.flap.length<2;$('fl').querySelector('span').textContent=$('tFlap').firstChild.textContent=d.airbrake?'Air brakes':'Flaps';$('pw').hidden=d.engine==='none';$('throttle').hidden=d.engine==='none';
 say(M?M.def.goal:P.ground?`Full power, then pull back gently at ${spd(d.vr)}`:d.engine==='none'?'Look for rising air under the clouds':'You have control',5);fov()}
async function launch(){const m=save.tab==='ch'&&missionById(save.mission);if(m&&!m.planes.includes(save.plane))save.plane=m.best;store();sound.start();if(!await build(m?m.land:save.land,save.hour))return;await bar(.95);begin();R.compile(scene,cam);step(0);$('load').classList.add('off')}
async function hangar(){state='menu';sound.quiet();ctl.on=false;for(const i of['hud','pause','done','how','settings'])$(i).hidden=true;$('menu').hidden=false;over.clearRect(0,0,W,H);menu();const m=save.tab==='ch'&&missionById(save.mission),id=m?m.land:save.land,first=!sceneKey;$('load').classList.toggle('part',!first);if(!await build(id,save.hour))return;
 if(course){scene.remove(course.g);course=null}M=null;setPlane(save.plane);const r=land.rw,d=P.def;P.reset({x:r.x-300,z:r.z+1500,y:Math.max(r.y+260,land.surface(r.x-300,r.z)+200),speed:d.cruise,throttle:.6});world.wind({speed:0,dir:0});demo=0;view=view==='cockpit'?'cockpit':view;fov();$('load').classList.add('off');$('load').classList.add('part')}

// ---- cameras
const look={x:0,y:0,on:false},v1=new T.Vector3,v2=new T.Vector3,q1=new T.Quaternion;let camS=null,fly=null;
{const c=$('gl');let id=null,x=0,y=0,far=0;
 const ray=new T.Raycaster,at=new T.Vector2,under=e=>{if(view!=='cockpit'||!cockpit||state!=='fly')return null;at.set(e.clientX/W*2-1,1-e.clientY/H*2);eye.updateMatrixWorld();ray.setFromCamera(at,eye);return cockpit.pick(ray)};
 c.addEventListener('pointerdown',e=>{id=e.pointerId;x=e.clientX;y=e.clientY;look.on=true;far=0;c.setPointerCapture(id)});c.addEventListener('pointermove',e=>{if(id===null){const h=under(e);c.style.cursor=h?'pointer':'';c.title=h?.tip||'';return}if(e.pointerId!==id)return;far+=Math.abs(e.clientX-x)+Math.abs(e.clientY-y);look.x-=(e.clientX-x)*.006;look.y=clamp(look.y+(e.clientY-y)*.005,-1.2,1.3);x=e.clientX;y=e.clientY});for(const n of['pointerup','pointercancel'])c.addEventListener(n,e=>{if(e.pointerId!==id)return;id=null;look.on=false;if(n==='pointerup'&&far<8){const h=under(e);if(h)act(h.act)}})}
let lean=0,leanTo=0;
const VIEWS=['chase','cockpit','wing','flyby'];
function setView(v){view=v;const c=v==='cockpit'&&state!=='menu';if(c&&!cockpit)cockpit=new Cockpit(P.def,opt.quality>0);lean=leanTo=0;model?.inside(c);camS=null;fly=null;look.x=look.y=0;$('hud').classList.toggle('in',c);$('hud').classList.toggle('bare',c&&!opt.numbers);fov()}
function camera(dt){const d=P.def,p=P.p,L=Math.max(d.len,d.b*.62);if(!look.on){const k=Math.exp(-dt*1.8);if(state==='fly'){look.x*=k;look.y*=k}}
 if(state==='menu'){const a=demo*.16+2.4,r=L*1.75+2.5;v1.set(Math.sin(a+look.x)*r,r*(.2+.11*Math.sin(demo*.23)),Math.cos(a+look.x)*r).add(p);v1.y=Math.max(v1.y,land.surface(v1.x,v1.z)+3);cam.position.copy(v1);cam.up.set(0,1,0);cam.lookAt(p.x,p.y,p.z);
  const wide=W>900;if(wide)cam.setViewOffset(W,H,-280,0,W,H);else if(W<=560)cam.setViewOffset(W,H,0,H*.33,W,H);else cam.setViewOffset(W,H,-260,0,W,H);return}
 cam.clearViewOffset();
 if(view==='cockpit'){if(lean!==leanTo){lean=Math.abs(leanTo-lean)<.004?leanTo:lean+(leanTo-lean)*(1-Math.exp(-dt*9));fov()}q1.copy(model.g.quaternion);const e=d.eye;v1.set(e[0],e[1],e[2]).applyQuaternion(q1);const sh=P.ground?Math.min(1,P.speed/30)*.006:P.stalled*.012;cam.position.set(p.x+v1.x,p.y+v1.y+(Math.random()-.5)*sh*2,p.z+v1.z);cam.quaternion.copy(q1);eye.quaternion.identity();const t=q1.setFromEuler(new T.Euler(lerp(-.15,-.4,lean)+look.y*-1,look.x,0,'YXZ'));cam.quaternion.multiply(t);eye.quaternion.copy(t);eye.position.set(0,clamp((P.load-1)*-.004,-.02,.02)-lean*.07,-lean*.1);return}
 if(view==='wing'){v1.set(d.b*.42,d.gear.h*.4+.6,d.len*.28+1).applyQuaternion(model.g.quaternion).add(model.g.position);cam.position.copy(v1);v2.set(-d.b*.12,0,-d.len*.5).applyQuaternion(model.g.quaternion).add(model.g.position);cam.up.set(0,1,0).applyQuaternion(model.g.quaternion);cam.lookAt(v2);cam.rotateY(look.x);cam.rotateX(-look.y);return}
 if(view==='flyby'){const V=Math.max(P.speed,12);if(!fly||Math.hypot(fly.x-p.x,fly.y-p.y,fly.z-p.z)>V*5.5+L*3){const s=Math.random()<.5?-1:1,f=V*2.8+L;fly={x:p.x+P.v.x/V*f-P.v.z/V*s*L*1.6,y:0,z:p.z+P.v.z/V*f+P.v.x/V*s*L*1.6};fly.y=Math.max(land.surface(fly.x,fly.z)+2.2,p.y+P.v.y*2.8-L*.5)}cam.position.set(fly.x,fly.y,fly.z);cam.up.set(0,1,0);cam.lookAt(p.x,p.y,p.z);return}
 if(wreck){if(!fly)fly={a:P.heading,x:p.x,z:p.z};const r=L*2+14,a=fly.a+wreck*.12;cam.position.set(fly.x-Math.sin(a)*r,0,fly.z+Math.cos(a)*r);cam.position.y=Math.max(land.surface(cam.position.x,cam.position.z)+3,Math.max(p.y,land.surface(p.x,p.z))+r*.38)+(Math.random()-.5)*Math.max(0,1-wreck);cam.up.set(0,1,0);cam.lookAt(p.x,Math.max(p.y,land.surface(p.x,p.z)),p.z);return}
 // chase: sits behind the nose, swings a little late so turns and pulls can be felt
 const q=model.g.quaternion;if(!camS)camS={q:q.clone()};camS.q.slerp(q,1-Math.exp(-dt*(d.gMax>3?4.2:2.4)));q1.copy(camS.q);const turn=new T.Quaternion().setFromEuler(new T.Euler(-look.y,look.x,0,'YXZ'));q1.multiply(turn);const pull=1+clamp((P.speed-d.cruise)/d.cruise,-.4,.6)*.14,back=L*1.42+3;v1.set(0,L*.27+1,back*pull).applyQuaternion(q1);cam.position.set(p.x+v1.x,p.y+v1.y,p.z+v1.z);const gy=land.surface(cam.position.x,cam.position.z)+1.6;if(cam.position.y<gy)cam.position.y=gy;
 v2.set(0,L*.13+.4,-L*1.2).applyQuaternion(q1).add(model.g.position);cam.up.set(0,1,0).applyQuaternion(q1);cam.lookAt(v2);if(P.ground&&P.speed>12)cam.position.y+=(Math.random()-.5)*.02}

// ---- one frame
let acc=0,prev=null,last=0,slow=0,cnt=0;
function trail(dt){const p=P.p,d=P.def,q=model.g.quaternion;
 if(smokeOn&&!P.dead&&state==='fly'){acc+=dt;while(acc>.022){acc-=.022;v1.set(0,0,d.len*.5).applyQuaternion(q);const k=hour.night?.35:1;puffs.add(p.x+v1.x-P.v.x*acc,p.y+v1.y-P.v.y*acc,p.z+v1.z-P.v.z*acc,{vx:P.v.x*.02,vy:P.v.y*.02,vz:P.v.z*.02,s:.6,grow:1.5,life:7,r:k,g:k*.98,b:k,a:.55,drag:.6})}}
 // vapour from the wingtips in hard pulls
 if(P.load>4&&!P.dead&&state==='fly'&&d.gMax>6)for(const s of[-1,1]){v1.set(s*d.b*.5,0,.6).applyQuaternion(q);puffs.add(p.x+v1.x,p.y+v1.y,p.z+v1.z,{s:.16,grow:.5,life:.7,a:clamp((P.load-4)*.2,0,.5)*(hour.night?.3:1),drag:3})}}
function boom(){setView('chase');const p=P.p,w=/water/.test(P.dead);sound.crash();wreck=.001;model.g.visible=!/water|building|speed/.test(P.dead)&&/wheels up|wingtip|hard/.test(P.dead);const big=P.def.b*.12+1;const y=Math.max(p.y,land.surface(p.x,p.z)),k=hour.night?.4:1;
 if(w)puffs.burst(p.x,y,p.z,70,()=>({vx:(Math.random()-.5)*18,vy:6+Math.random()*22,vz:(Math.random()-.5)*18,s:1.5*big,grow:2,life:1.5+Math.random()*1.6,r:.93*k,g:.97*k,b:k,a:.24,fall:12,drag:.6}));
 else if(!model.g.visible||P.speed>45){puffs.burst(p.x,y+1,p.z,70,()=>({vx:(Math.random()-.5)*20+P.v.x*.1,vy:Math.random()*17,vz:(Math.random()-.5)*20+P.v.z*.1,s:1.4*big,grow:5*big,life:2+Math.random()*4,r:.14,g:.13,b:.13,a:.75,cool:.55+Math.random()*.6,drag:1.6,fall:-1.2}))}
 else puffs.burst(p.x,y,p.z,40,()=>({vx:(Math.random()-.5)*8,vy:Math.random()*4,vz:(Math.random()-.5)*8,s:1.2,grow:3,life:2,r:.6*k,g:.55*k,b:.48*k,a:.5}))}
function step(dt){if(!P||!model)return;const pt=P.touch?.t;
 if(state==='menu'){demo+=dt;const r=land.rw,a=demo*.05*(P.def.cruise/70),R0=Math.max(1700,P.def.cruise**2/5.2);steer(P,r.x+Math.sin(a+.5)*R0*.8,Math.max(r.y+260,land.surface(P.p.x+P.v.x*8,P.p.z+P.v.z*8)+230,land.surface(P.p.x+P.v.x*4,P.p.z+P.v.z*4)+200),r.z-Math.cos(a+.5)*R0*1.1,{speed:P.def.cruise,maxBank:.5});P.update(dt);if(P.dead)P.reset({x:r.x,z:r.z+900,y:r.y+400,speed:P.def.cruise,throttle:.6})}
 else if(state==='fly'){if(!P.dead)ctl.read(dt,P);P.update(dt);
  if(P.touch&&P.touch.t!==pt){sound.hit(clamp(.25+P.touch.sink*.25,.2,1),420,.3);const k=hour.night?.3:.85;for(const s of[-1,1]){v1.set(s*P.def.gear.track*1.4,-P.def.gear.h,P.def.gear.main).applyQuaternion(model.g.quaternion);puffs.burst(P.p.x+v1.x,P.p.y+v1.y+.2,P.p.z+v1.z,7,()=>({vx:P.v.x*.3,vy:.8,vz:P.v.z*.3,s:.4,grow:2.6,life:1.1,r:k,g:k,b:k,a:.4,drag:2}))}}
  if(P.dead&&!wreck)boom();if(wreck)wreck+=dt;
  if(M&&(!M.done||P.dead)){const t0=M.targets.map(t=>t.hit);M.update(dt);M.targets.forEach((t,i)=>{if(t.hit&&!t0[i])puffs.burst(t.x,t.y,t.z,34,()=>({vx:(Math.random()-.5)*26,vy:(Math.random()-.3)*20,vz:(Math.random()-.5)*26,s:.7,grow:.6,life:1+Math.random(),r:.85,g:.12+Math.random()*.5,b:.45,a:.9,fall:9,drag:1.4}))});
   for(const e of M.events.splice(0)){if(e.type==='ring'){sound.ring(M.i||M.figures.filter(f=>f.done).length);say(e.text,1.6)}else if(e.type==='pop'){sound.hit(.7,2400,.18);sound.ring(M.targets.filter(t=>t.hit).length);say(e.text,1.4)}else{sound.miss();say(e.text,2)}}
   if(M.done&&!M.told){M.told=true;const ok=M.done.medal>0;if(ok)sound.win();const m=M;setTimeout(()=>{if(M===m&&state==='fly')result(m.done)},ok?1300:2300)}}
  else if(P.dead&&wreck>2.2&&!M)result({medal:0,title:P.dead,rows:[]});
  const far=Math.hypot(P.p.x,P.p.z);if(far>40000&&!P.dead)P.crash('Flew off the edge of the map')}
 model.update(P,state==='pause'?0:dt);trail(dt);course?.update(dt);if(world.beam)world.beam();puffs.update(dt);camera(dt);
 const p=P.p,s=hour.sun;sun.target.position.set(p.x,p.y,p.z);sun.position.set(p.x+s.x*60,p.y+s.y*60,p.z+s.z*60);sun.shadow.camera.near=1;sun.updateMatrixWorld();sun.target.updateMatrixWorld();
 world.update(cam.position,dt);clouds.update(dt,cam.position);sky.position.copy(cam.position)}
function draw(){R.clear();R.render(scene,cam);if(view==='cockpit'&&cockpit&&state!=='menu'){const nav={map:chart,half:land.half,route:M?[...(M.rings.length?M.rings.slice(M.i):M.target?[M.target]:[])]:[]};cockpit.light(hour,hour.sun,model.g.quaternion);const now=performance.now()/1000,dt=clamp(now-(cockpit.last??now),.001,.1);cockpit.last=now;cockpit.update(P,state==='fly'||state==='hold'?dt:.001,nav,smokeOn);R.clearDepth();cockpit.s.environment=scene.environment;cockpit.s.environmentIntensity=.35;R.render(cockpit.s,eye)}}
function frame(t){requestAnimationFrame(frame);if(state==='load'||!scene||!model){last=t;return}let dt=Math.min((t-last)/1000,.1);last=t;if(document.hidden)return;if(state==='pause'||state==='done'&&!wreck){if(state==='done')dt*=0;else return}
 step(dt);if(!window.LF.blind)draw();if(state==='fly')hud(dt);
 // drop the resolution a little when the device cannot keep up
 cnt++;slow+=dt;if(cnt>=90){const f=cnt/slow;if(f<34&&scale>.6){scale=Math.max(.6,scale-.12);size()}cnt=slow=0}}

// ---- display while flying
const spd=v=>opt.units==='kt'?`${Math.round(v*KT)} knots`:opt.units==='mph'?`${Math.round(v*2.237)} mph`:`${Math.round(v*3.6)} km/h`,num=v=>opt.units==='kt'?v*KT:opt.units==='mph'?v*2.237:v*3.6;
let sayT=0;function say(t,s=2){$('msg').textContent=t;$('msg').classList.add('on');$('msg').classList.toggle('long',t.length>34);sayT=s}
const txt=(id,v)=>{const e=typeof id==='string'?$(id):id;if(e.textContent!==v)e.textContent=v};const sEl={pw:$('pw'),pb:$('pw').querySelector('b'),pu:$('pw').querySelector('u'),fl:$('fl').querySelector('b'),gr:$('gr').querySelector('b'),g:$('gl2').querySelector('b')};
let coach='';
function hud(dt){const d=P.def,p=P.p,agl=p.y-land.surface(p.x,p.z)-d.gear.h,h=Math.round(P.heading*57.2958)%360||360;if(sayT>0&&(sayT-=dt)<=0)$('msg').classList.remove('on');
 txt('hSpd',`${Math.round(num(P.speed<2&&P.ground?0:P.speed))}`);txt('hSpdU',{kt:'knots',mph:'mph',kmh:'km/h'}[opt.units]);txt('hHdg',String(h).padStart(3,'0'));txt('hCard',['N','NE','E','SE','S','SW','W','NW'][Math.round(h/45)%8]);txt('hAlt',(Math.round((p.y+land.elev)*FT/10)*10).toLocaleString('en-US'));txt('hVs',`${Math.round(P.vs*19.685)*10}`);
 txt(sEl.pb,`${Math.round(P.throttle*100)}%`);sEl.pu.style.width=`${P.throttle*100}%`;sEl.pw.classList.toggle('ab',!!d.burner&&P.throttle>.9);txt(sEl.fl,P.flap?`${P.flap} of ${d.flap.length-1}`:d.airbrake?'In':'Up');txt(sEl.gr,P.gearPos>.98?'Down':P.gearPos<.02?'Up':'Moving');sEl.gr.className=P.gearPos>.02&&P.gearPos<.98?'mid':'';txt(sEl.g,P.load.toFixed(1));sEl.g.className=P.load>d.gMax*.9?'bad':'';
 if(document.body.classList.contains('touch')){$('lever').style.bottom=`${2+P.throttle*($('throttle').clientHeight-34)}px`;const s=(b,t)=>{let q=b.querySelector('small');if(!q){q=el('small');b.append(q)}txt(q,t)};s($('tFlap'),sEl.fl.textContent);s($('tGear'),sEl.gr.textContent)}
 // warnings in order of danger
 const ahead=land.surface(p.x+P.v.x*5,p.z+P.v.z*5)-(p.y+P.v.y*5),low=!P.ground&&!P.dead&&P.air>3;let w='';if(P.dead)w='';else if(P.stalled>.15&&!P.ground)w='Stall. Push the nose down';else if(low&&ahead>0&&agl>25&&P.speed>d.app*1.15&&!land.onRunway(p.x+P.v.x*5,p.z+P.v.z*5,120))w='Pull up';else if(P.failed)w='Engine out';else if(low&&!P.gearDown&&agl<90&&P.speed<d.app*1.25&&P.vs<-1)w='Gear is up';else if(P.speed>d.vne*.99)w='Too fast';else if(Math.hypot(p.x,p.z)>30000)w='Turn back, the map ends here';txt('warn',w);
 // course
 if(M){const n=M.rings.length;txt('gMain',n?(M.i<n?`Ring ${M.i+1} of ${n}`:M.def.land_after?'Land on runway 36':'Course complete'):M.targets.length?`${M.targets.filter(t=>t.hit).length} of ${M.targets.length} balloons`:M.def.id==='thermal'?`${Math.max(0,Math.round((p.y-M.y0)*FT))} of 1,000 ft`:M.def.name);txt('gSub',M.def.final||M.def.dead?`${spd(d.app)} on the approach`:M.def.id==='thermal'?`${clock(M.t)}   air ${P.lift>=0?'rising':'sinking'} ${Math.abs(P.lift).toFixed(1)} m/s`:`${clock(M.t)}${M.miss?`   +${M.miss*8} s`:''}`);M.figures.forEach((f,i)=>{const e=$('gList').children[i];e.className=f.done?'ok':'';txt(e,f.done||f.k<.08?f.name:`${f.name}  ${Math.round(f.k*100)}%`)})}
 else{txt('gMain',land.def.name);txt('gSub',d.engine==='none'?`Air ${P.lift>=0?'rising':'sinking'} ${Math.abs(P.lift).toFixed(1)} m/s`:'')}
 // short coaching on the runway
 if(P.ground&&!P.dead&&sayT<=0&&d.engine!=='none'){const v=Math.hypot(P.v.x,P.v.z),c=P.air===0&&P.throttle>.6&&v>d.vr?'Pull back gently':P.throttle<.1&&v<1&&(!M||!M.done)&&P.t>7?'Add power to take off':'';if(c&&c!==coach)say(c,2.2);coach=c}
 guide();map()}
// arrow to the next target, and a flight path mark
function guide(){over.clearRect(0,0,W,H);if(P.dead)return;const t=M?.target;if(view!=='flyby'){v1.set(P.p.x+P.v.x*20,P.p.y+P.v.y*20,P.p.z+P.v.z*20).project(cam);if(v1.z<1&&!P.ground){const x=(v1.x*.5+.5)*W,y=(-v1.y*.5+.5)*H;over.strokeStyle='#fffc';over.lineWidth=2;over.beginPath();over.arc(x,y,7,0,7);over.moveTo(x-7,y);over.lineTo(x-18,y);over.moveTo(x+7,y);over.lineTo(x+18,y);over.moveTo(x,y-7);over.lineTo(x,y-14);over.stroke()}}
 if(!t)return;const dist=Math.hypot(t.x-P.p.x,t.y-P.p.y,t.z-P.p.z);v1.set(t.x,t.y,t.z).applyMatrix4(cam.matrixWorldInverse);const behind=v1.z>0;v1.applyMatrix4(cam.projectionMatrix);let x=v1.x,y=-v1.y;if(behind){x=-x;y=-y}const m=.82,k=Math.max(Math.abs(x)/m,Math.abs(y)/(H>W?.5:.66)),off=behind||k>1;if(off){const q=k||1;x/=q;y/=q}const X=(x*.5+.5)*W,Y=(y*.5+.5)*H;const label=dist>1000?`${(dist/1000).toFixed(1)} km`:`${Math.round(dist/10)*10} m`;over.fillStyle='#ff2f92';over.strokeStyle='#ff2f92';over.lineWidth=3;
 if(off){const a=Math.atan2(y,x);over.save();over.translate(X,Y);over.rotate(a);over.beginPath();over.moveTo(20,0);over.lineTo(-10,-15);over.lineTo(-3,0);over.lineTo(-10,15);over.fill();over.restore()}else if(!t.r||dist>t.r*7){over.beginPath();over.moveTo(X,Y-13);over.lineTo(X+13,Y);over.lineTo(X,Y+13);over.lineTo(X-13,Y);over.closePath();over.stroke()}else return;
 over.font='700 15px B612,sans-serif';over.textAlign='center';over.fillStyle='#fff';over.shadowColor='#000';over.shadowBlur=4;over.fillText(label,clamp(X,34,W-34),Y+34);over.shadowBlur=0}
const mc=$('map').getContext('2d');let mapT=0;
function map(){if(mapT++%3||!$('map').offsetParent)return;const c=mc,r=160,s=r/4200;c.setTransform(1,0,0,1,0,0);c.fillStyle='#74a4c4';c.fillRect(0,0,320,320);c.translate(160,160);c.rotate(-P.heading);const p=P.p,h=land.half,X=x=>(x-p.x)*s,Z=z=>(z-p.z)*s;c.drawImage(chart,X(-h),Z(-h),h*2*s,h*2*s);const rw=land.rw;c.strokeStyle='#20272c';c.lineWidth=6;c.beginPath();c.moveTo(X(rw.x),Z(rw.z-rw.len/2));c.lineTo(X(rw.x),Z(rw.z+rw.len/2));c.stroke();
 if(M){c.strokeStyle=c.fillStyle='#d6157a';c.lineWidth=5;c.beginPath();c.moveTo(0,0);for(const q of M.rings.slice(M.i))c.lineTo(X(q.x),Z(q.z));c.stroke();for(const q of[...M.rings.slice(M.i),...M.targets.filter(t=>!t.hit),...(M.aim?[M.aim]:[])]){c.beginPath();c.arc(X(q.x),Z(q.z),8,0,7);c.fill()}}
 if(P.def.engine==='none'){c.strokeStyle='#fff';c.lineWidth=4;for(const t of P.thermals){c.beginPath();c.arc(X(t.x),Z(t.z),t.r*s,0,7);c.stroke()}}
 c.rotate(P.heading);c.fillStyle='#20272c';c.strokeStyle='#fff';c.lineWidth=4;c.beginPath();c.moveTo(0,-20);c.lineTo(14,16);c.lineTo(0,8);c.lineTo(-14,16);c.closePath();c.stroke();c.fill();c.rotate(-P.heading);c.fillStyle='#20272c';c.font='700 26px B612';c.textAlign='center';c.textBaseline='middle';c.save();c.translate(0,-138);c.rotate(P.heading);c.fillText('N',0,0);c.restore()}

// ---- results
function result(D){state='done';ctl.on=false;sound.quiet();$('warn').textContent='';$('msg').classList.remove('on');over.clearRect(0,0,W,H);const m=M?.def,k=m&&`${m.id}/${P.def.id}`,old=k&&save.best[k];let rec=false;
 if(m&&D.medal>0){rec=!old||(D.dir>0?D.score<old.score:D.score>old.score);save.best[k]={medal:Math.max(D.medal,old?.medal||0),score:rec?D.score:old.score,dir:D.dir};store()}
 const md=$('medal');md.className='m'+D.medal;md.replaceChildren(el('div','md m'+D.medal));$('dT').textContent=D.title;$('dS').textContent=D.medal?`${MEDALS[D.medal]} medal, ${P.def.name}`:M?m.goal:'';const rows=[...D.rows];if(m&&D.medal>0){const b=save.best[k].score,f=m.final?Math.round(b)+'':m.dead?`${b} ft/min`:clock(b);rows.push([rec?'New best':'Your best',f])}
 const need=m&&D.medal>0&&D.medal<3?(M.def.final?'Gold needs 80 points':M.def.dead?'Gold needs a touch under 240 ft/min on the centre line':`Gold needs ${clock(M.par*1.12)}${M.rings.length?' with no missed rings':''}`):'';if(need)$('dS').textContent+=`. ${need}.`;
 $('dR').replaceChildren(...rows.flatMap(([a,b],i)=>[el('dt','',a),el('dd',rec&&i===rows.length-1?'hi':'',b)]));$('bNext').hidden=!m||!D.medal||MISSIONS.indexOf(m)===MISSIONS.length-1;$('done').hidden=false;$('done').querySelector('.go').focus({preventScroll:true})}

// ---- menu
const bestOf=id=>Math.max(0,...Object.entries(save.best).filter(([k])=>k.startsWith(id+'/')).map(([,v])=>v.medal));
function seg(box,items,cur,f){$(box).replaceChildren(...items.map(([v,t])=>{const b=el('button','',t);b.setAttribute('aria-pressed',v===cur);b.onclick=()=>f(v);return b}))}
const thumbs={};function thumb(id){if(!thumbs[id]){const c=thumbs[id]=document.createElement('canvas');c.width=64;c.height=72;const L=lands[id]||new Land(landById(id)),g=c.getContext('2d'),I=g.createImageData(64,72),n={alpine:[[178,196,132],[150,138,110],[246,248,250]],islands:[[214,206,150],[92,138,72],[120,88,70]],canyon:[[196,128,80],[212,152,98],[150,72,46]],harbour:[[196,192,176],[128,154,86],[148,136,104]]}[id],top={alpine:1500,islands:700,canyon:420,harbour:500}[id];for(let j=0;j<72;j++)for(let i=0;i<64;i++){const s=id==='islands'?250:190,x=(i-32)*s,z=(j-36)*s,h=L.def.h(x,z),e=L.def.h(x-s,z);let r;if(h<0)r=id==='islands'?[60,160,190]:id==='canyon'?[96,110,74]:[84,140,164];else{const t=clamp(h/top,0,.999)*2,a=n[t|0],b=n[(t|0)+1],f=t%1,q=clamp(1+(h-e)*.0032,.5,1.3);r=[0,1,2].map(k=>lerp(a[k],b[k],f)*q)}const o=(j*64+i)*4;I.data[o]=r[0];I.data[o+1]=r[1];I.data[o+2]=r[2];I.data[o+3]=255}g.putImageData(I,0,0)}return thumbs[id]}
function menu(){const ch=save.tab==='ch',m=missionById(save.mission);if(ch&&!m.planes.includes(save.plane))save.plane=m.best;$('tabFree').setAttribute('aria-selected',!ch);$('tabCh').setAttribute('aria-selected',ch);$('free').hidden=ch;$('chal').hidden=!ch;const go=f=>{f();store();hangar()};
 $('tabFree').onclick=()=>go(()=>save.tab='free');$('tabCh').onclick=()=>go(()=>save.tab='ch');
 if(!ch){$('lands').replaceChildren(...LANDS.map(l=>{const b=el('button');b.setAttribute('aria-pressed',l.id===save.land);const d=el('div');d.append(el('b','',l.name),el('span','',l.note));b.append(thumb(l.id),d);b.onclick=()=>go(()=>save.land=l.id);return b}));seg('hours',Object.entries(HOURS).map(([k,v])=>[k,v.name]),save.hour,v=>go(()=>save.hour=v));seg('winds',Object.entries(WINDS).map(([k,v])=>[k,v.name]),save.wind,v=>{save.wind=v;store();menu()});seg('starts',[['runway','Runway'],['air','In the air']],save.plane==='heron'?'air':save.start,v=>{save.start=v;store();menu()})}
 else $('list').replaceChildren(...MISSIONS.map(q=>{const b=el('button');b.setAttribute('aria-pressed',q.id===m.id);b.append(el('div','md m'+bestOf(q.id)),el('b','',q.name),el('em','',`${landById(q.land).name}, ${['easy','medium','hard'][q.level-1]}`),el('span','',q.goal));b.onclick=()=>go(()=>{save.mission=q.id;if(!q.planes.includes(save.plane))save.plane=q.best});return b}));
 $('planes').replaceChildren(...PLANES.map(d=>{const b=el('button');b.setAttribute('aria-pressed',d.id===save.plane);b.disabled=ch&&!m.planes.includes(d.id);b.append(el('b','',d.name),el('span','',d.kind));b.onclick=()=>go(()=>save.plane=d.id);return b}));
 const d=planeById(save.plane),s=$('spec'),row=(n,f,v)=>{const q=el('div');const i=el('i'),u=el('u');u.style.width=`${clamp(f,.04,1)*100}%`;i.append(u);q.append(el('span','',n),i,el('b','',v));return q};s.replaceChildren(el('p','',d.note),row('Cruise',d.cruise/200,spd(d.cruise)),row('Approach',d.app/75,spd(d.app)),row('Roll',d.pmax/4.4,`${Math.round(d.pmax*57)}°/s`),row('Weight',Math.log10(d.mass/200)/2.5,`${d.mass.toLocaleString('en-US')} kg`));$('hwVr').textContent=spd(d.vr);$('hwApp').textContent=spd(d.app)}
const OPTS=[['help','Flight help','Keeps turns tidy, levels the wings and guards against the stall. Off gives you the raw controls.',[[true,'On'],[false,'Off']]],['invert','Up arrow or stick up','',[[false,'Nose down'],[true,'Nose up']]],['sense','Stick feel','',[[.7,'Gentle'],[1,'Normal'],[1.4,'Quick']]],['units','Speed in','',[['kt','Knots'],['mph','mph'],['kmh','km/h']]],['quality','Graphics','Lower this if flight is not smooth.',[[0,'Fast'],[1,'Good'],[2,'Best']]],['buttons','On-screen controls','',[['on','Show'],['off','Hide']]],['numbers','Numbers in the cockpit','Hide them to fly by the instruments alone.',[[true,'Show'],[false,'Hide']]],['sound','Sound','',[[true,'On'],[false,'Off']]]];
function settings(){$('opts').replaceChildren(...OPTS.map(([k,n,note,vals])=>{const r=el('div','opt2'),l=el('div','',n);if(note)l.append(el('small','',note));const g=el('div','seg');for(const[v,t]of vals){const b=el('button','',t);b.setAttribute('aria-pressed',opt[k]===v);b.onclick=()=>{opt[k]=v;store();apply();settings()};g.append(b)}r.append(l,g);return r}))}
let qual=opt.quality;function apply(){document.body.classList.toggle('touch',opt.buttons==='on');sound.mute(!opt.sound);if(P)P.assist=opt.help;if(qual!==opt.quality){qual=opt.quality;scale=1;size();if(state==='menu')hangar()}}
let back=null;const sheet=(id,on)=>{$(id).hidden=!on};
function act(a){if(a==='mute'){opt.sound=!opt.sound;store();apply();return}
 if(a==='pause'){if(!$('how').hidden)return act('closeHow');if(!$('settings').hidden)return act('closeSet');if(state==='fly'){state='pause';sound.quiet();ctl.on=false;over.clearRect(0,0,W,H);sheet('pause',true);$('pause').querySelector('.go').focus({preventScroll:true})}else if(state==='pause')act('resume');return}
 if(a==='resume'){sheet('pause',false);state='fly';ctl.on=true;return}if(a==='restart'){if(state==='fly'||state==='pause'||state==='done')begin();return}if(a==='quit'){if(state!=='menu')hangar();return}
 if(a==='next'){const i=MISSIONS.findIndex(m=>m.id===save.mission);save.mission=MISSIONS[Math.min(i+1,MISSIONS.length-1)].id;launch();return}
 if(a==='how'||a==='help'){if(state==='fly')act('pause');sheet('how',true);return}if(a==='closeHow'){sheet('how',false);return}if(a==='settings'){settings();sheet('settings',true);return}if(a==='closeSet'){sheet('settings',false);return}
 if(state!=='fly'||P.dead)return;const d=P.def;
 if(a==='assist'){opt.help=P.assist=!P.assist;store();sound.click();say(P.assist?'Flight help on':'Flight help off: raw controls',2.5);return}
 if(a==='lamps'){if(view==='cockpit'){cockpit.toggleLamps();sound.click()}return}
 if(a==='lean'){if(view==='cockpit')leanTo=leanTo?0:1;else{setView('cockpit')}return}
 if(a==='camera'){setView(VIEWS[(VIEWS.indexOf(view)+1)%VIEWS.length]);return}
 if(a==='flapDown'&&d.flap.length>1&&P.flap<d.flap.length-1){P.flap++;sound.click()}else if(a==='flapUp'&&P.flap>0){P.flap--;sound.click()}else if(a==='flapCycle'&&d.flap.length>1){P.flap=(P.flap+1)%d.flap.length;sound.click()}
 else if(a==='gear'&&!d.fixed&&!P.ground){P.gearDown=!P.gearDown;sound.hit(.3,240,.6)}else if(a==='smoke')smokeOn=!smokeOn;else if(a==='trimUp')P.trim=clamp(P.trim+.006,-.1,d.stall*.8);else if(a==='trimDown')P.trim=clamp(P.trim-.006,-.1,d.stall*.8)}
const ctl=new Controls({stick:$('stick'),knob:$('knob'),throttle:$('throttle'),brake:$('tBrake'),rudL:$('rudL'),rudR:$('rudR')},opt,act);
$('bCam').onclick=()=>act('camera');$('bPause').onclick=()=>act('pause');$('tFlap').onclick=()=>act('flapCycle');$('tGear').onclick=()=>act('gear');$('bFly').onclick=launch;$('bHow').onclick=()=>act('how');$('bSet').onclick=()=>act('settings');for(const b of document.querySelectorAll('[data-a]'))b.onclick=()=>act(b.dataset.a);for(const b of document.querySelectorAll('#tools button,#keys button'))b.addEventListener('pointerup',()=>b.blur());
document.addEventListener('visibilitychange',()=>{if(document.hidden&&state==='fly')act('pause')});addEventListener('resize',size);
apply();size();hangar().catch(e=>{console.error(e);$('load').classList.remove('off','part');$('loadT').textContent='Something went wrong while loading. Reload the page to try again.'});requestAnimationFrame(frame);
if('serviceWorker'in navigator&&location.protocol==='https:'&&!window.claude)navigator.serviceWorker.register('sw.js').catch(()=>{});
// used by the checks in tools/. blind skips the drawing, which is slow without a graphics card
window.LF={blind:false,get P(){return P},get M(){return M},get cockpit(){return cockpit},get view(){return view},eye,get state(){return state},save,opt,launch,hangar,act,setView,step,draw,hud,cam,R,freeze(){state=state==='fly'?'hold':state},go(){state='fly'}};
