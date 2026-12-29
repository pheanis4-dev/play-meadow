// Checks the flight model against sensible figures, then flies every challenge with every plane allowed in it.
//   node flight/tools/test.mjs            all checks
//   node flight/tools/test.mjs canyon     one challenge
import {PLANES,planeById} from '../js/planes.js';
import {LANDS,Land,clamp} from '../js/terrain.js';
import {Plane,KT} from '../js/physics.js';
import {MISSIONS,Mission,MEDALS,clock,thermalsFor} from '../js/missions.js';
import {steer,loopTo,land as toLand} from '../js/autopilot.js';
const only=process.argv[2];let bad=0;const ok=(v,m)=>{console.log(v?'ok  ':'FAIL',m);if(!v)bad++};
const lands={},L=id=>lands[id]||(lands[id]=new Land(LANDS.find(l=>l.id===id)).fillNow()),flat={height:()=>0,surface:()=>0,normal:(x,z,o)=>(o[0]=o[2]=0,o[1]=1,o),onRunway:()=>true,boxes:new Map,elev:0,rw:{x:0,z:0,y:0,len:3000,w:45}};
const run=(P,sec,f)=>{for(let t=0;t<sec&&!P.dead;t+=1/60){f&&f(t);P.update(1/60)}};
if(!only||only==='model')for(const d of PLANES){const P=new Plane(d,flat);
 // top speed, level
 let vmax=0;if(d.engine!=='none'){P.reset({x:0,y:600,z:0,speed:d.cruise,throttle:1});P.gearPos=d.fixed?1:0;run(P,120,()=>{P.throttle=1;P.set({roll:0,pitch:clamp((600-P.p.y)*.004-P.vs*.03,-1,1)})});vmax=P.speed;ok(!P.dead&&vmax>d.cruise*1.02&&(vmax<d.vne*1.12),`${d.name}: top speed ${(vmax*KT).toFixed(0)} kt, cruise ${(d.cruise*KT).toFixed(0)}, limit ${(d.vne*KT).toFixed(0)} ${P.dead||''}`)}
 // stall without help
 P.reset({x:0,y:900,z:0,speed:d.app*1.4});P.assist=false;let vs=99;run(P,60,t=>{P.throttle=0;P.set({pitch:Math.min(1,t/25)});if(P.stalled>.3&&vs===99)vs=P.speed});ok(vs<d.app*1.05&&vs>d.app*.5,`${d.name}: stalls at ${(vs*KT).toFixed(0)} kt clean, approach ${(d.app*KT).toFixed(0)}`);P.assist=true;
 // flight help must not stall with the stick held back
 P.reset({x:0,y:900,z:0,speed:d.app*1.4,throttle:0});let worst=0;run(P,20,()=>{P.set({pitch:1,roll:0});worst=Math.max(worst,P.stalled)});ok(worst<.4,`${d.name}: help keeps it out of the stall (${worst.toFixed(2)})`);
 // hands off, level flight
 P.reset({x:0,y:900,z:0,speed:d.cruise,throttle:.6});P.set({pitch:0,roll:0});const y=P.p.y;run(P,20);ok(Math.abs(P.bank)<.05&&Math.abs(P.pitch)<.3,`${d.name}: hands off for 20 s, height change ${(P.p.y-y).toFixed(0)} m, load ${P.load.toFixed(2)}`);
 // raw controls: hands off must settle, not run away. Then help in rough air
 P.assist=false;P.reset({x:0,y:1500,z:0,speed:d.cruise,throttle:d.engine==='none'?0:.5});P.set({pitch:0,roll:0});let wob=0;run(P,60,t=>{if(t>30)wob=Math.max(wob,Math.abs(P.pitch),Math.abs(P.bank))});ok(!P.dead&&wob<.5,`${d.name}: raw controls, hands off for 60 s stays within ${(wob*57).toFixed(0)} degrees ${P.dead||''}`);P.assist=true;
 P.wind={speed:10,dir:1,gust:1.9};P.reset({x:0,y:300,z:0,speed:d.cruise,throttle:.6});P.set({pitch:0,roll:0});wob=0;run(P,60,()=>wob=Math.max(wob,Math.abs(P.bank)));ok(!P.dead&&wob<.6,`${d.name}: holds in rough wind, bank up to ${(wob*57).toFixed(0)} degrees ${P.dead||''}`);P.wind={speed:0,dir:0,gust:0};
 P.reset({x:0,y:2000,z:0,speed:d.cruise*1.15,throttle:1});let pk=0,g=0;run(P,4,()=>{P.set({roll:1,pitch:0});pk=Math.max(pk,-P.w[2])});P.reset({x:0,y:2000,z:0,speed:d.cruise*1.15,throttle:1});run(P,3,()=>{P.set({roll:0,pitch:1});g=Math.max(g,P.load)});console.log(`     roll ${(pk*57.3).toFixed(0)} deg/s, pull ${g.toFixed(1)} g`);ok(pk>d.pmax*.5&&g<d.gMax*1.25&&g>1.4,`${d.name}: rolls and pulls within limits`);
 if(d.engine!=='none'){P.reset({x:0,z:0,ground:true,flap:d.flap.length>1?1:0});P.throttle=0;run(P,4);const still=Math.hypot(P.v.x,P.v.z);const z=P.p.z;let lift=0;run(P,60,()=>{P.throttle=1;P.set({pitch:P.speed>d.vr&&!lift?.55:0,roll:0,brake:0});if(!lift&&P.p.y>d.gear.h+3)lift=z-P.p.z});ok(still<.6&&lift>50&&lift<2000&&!P.dead,`${d.name}: sits still, takes off in ${lift.toFixed(0)} m ${P.dead||''}`)}
 else{P.reset({x:0,y:900,z:0,speed:d.cruise});run(P,5);const a={...P.p};run(P,60);const gr=Math.hypot(P.p.x-a.x,P.p.z-a.z)/(a.y-P.p.y);ok(gr>25&&gr<60,`${d.name}: glides ${gr.toFixed(0)} to 1`)}}
if(!only||only==='land')for(const l of LANDS){const t=performance.now(),g=L(l.id),ms=performance.now()-t;let lo=1e9,hi=-1e9;for(const h of g.H){lo=Math.min(lo,h);hi=Math.max(hi,h)}const r=g.rw;let rough=0;for(let z=-r.len/2;z<r.len/2;z+=50)rough=Math.max(rough,Math.abs(g.height(r.x,r.z+z)-r.y));let app=0;for(const s of[-1,1])for(let q=200;q<3500;q+=50)app=Math.max(app,(g.surface(r.x,r.z+s*(r.len/2+q))-r.y)/(q+100));ok(rough<.01&&hi>100&&app<.05,`${l.name}: ${lo.toFixed(0)} to ${hi.toFixed(0)} m, runway flat, approach slope ${app.toFixed(3)}, built in ${ms.toFixed(0)} ms, ${g.boxes.size} building squares`)}
for(const m of MISSIONS)if(!only||only===m.id)for(const id of m.planes){const g=L(m.land),P=new Plane(planeById(id),g),d=P.def;P.thermals=thermalsFor(g,'noon');const M=new Mission(m,g,P);for(const r of M.rings){const c=r.y-g.surface(r.x,r.z);if(c<r.r*.9)ok(false,`${m.name} / ${d.name}: ring at ${r.x|0},${r.z|0} is ${c|0} m up with radius ${r.r|0}`)}let phase=0,stageT=0,log=[];
 const f=()=>{const T=M.target,p=P.p,r=g.rw;
  if(M.rings.length&&M.i<M.rings.length){const R=M.rings[M.i];if(m.runway&&P.p.y<r.y+60){P.throttle=1;P.set({pitch:P.speed>d.vr*1.05?.4:0,roll:P.ground?clamp((r.x-p.x)*.02,-.3,.3):0});return}if(P.p.y>r.y+80){P.flap=0;P.gearDown=!!d.fixed}
   if(m.loops){P.throttle=id==='talon'?(P.speed>d.cruise*1.05?.3:.85):P.speed>d.cruise*1.16?.4:1;const lo=M.i%7;if(lo>0)loopTo(P,R);else steer(P,R.x,R.y,R.z,{maxBank:.3});return}
   // aim a little before the ring so the plane arrives square
   const dist=Math.hypot(R.x-p.x,R.z-p.z),lead=Math.min(dist*.45,d.cruise*4),tight=['canyon','bridge','summit'].includes(m.id);steer(P,R.x-R.nx*lead,R.y-R.ny*lead,R.z-R.nz*lead,{speed:d.cruise*(tight&&id==='talon'?.72:1),maxBank:d.gMax>3?1.2:.7});return}
  if(T&&M.targets.length){steer(P,T.x,T.y,T.z,{speed:d.cruise,maxBank:1.25});return}
  if(m.dead||m.final||m.land_after){const ax=M.aim?M.aim.x:r.x,az=M.aim?M.aim.z:r.z+r.len/2-350,h=p.y-r.y;
   if(m.land_after&&phase===0){P.flap=d.flap.length>1?1:0;const wz=az+(d.app>60?4800:2600);if(!stageT&&d.app>60){steer(P,ax-2600,r.y+300,wz-300,{speed:d.app*1.35,maxBank:.75});if(p.z>wz-1300)stageT=1;return}steer(P,ax,r.y+(wz-az)*.055,wz+(p.x<ax-1200?500:0),{speed:d.app*1.35,maxBank:.75});if(Math.abs(Math.atan2(P.v.x,-P.v.z))<.9&&Math.hypot(p.x-ax,p.z-wz)<(d.app>60?1500:700)&&Math.abs(p.x-ax)<(d.app>60?1300:600))phase=1;return}
   if(m.dead){// glide: steer for a point on the centre line, then fly the approach, holding speed with the nose
    const dist=p.z-az;if(P.ground){toLand(P,ax,az);return}const slope=h/Math.max(dist,60);P.gearDown=slope>.05&&h<260||h<90;if(!d.airbrake)P.flap=slope>.12?d.flap.length-1:0;else P.flap=slope>.06?2:0;
    toLand(P,ax,az,{speed:d.app*(h>60||d.gMax<3?1.25:1.12)});return}
   if(d.airbrake)P.flap=h>8+(p.z-az)*.05?2:0;else P.flap=d.flap.length-1;toLand(P,ax,az+(d.app*1.5),{glide:.055});return}
  if(M.figures.length){P.throttle=id==='talon'?.6:1;const F=M.figures,n=F.findIndex(q=>!q.done);if(n===0){if(M.pitchSum>.3||P.speed>d.cruise*.92)P.set({pitch:.75,roll:0});else steer(P,p.x,p.y-70,p.z-900)}else if(P.R[4]<0&&n!==3&&!M.rollSum){P.set({roll:1,pitch:0})}else if(n===1)P.set({roll:-1,pitch:0});else if(n===2)P.set({roll:1,pitch:0});else P.set({roll:P.R[4]>-.9?.8:0,pitch:P.R[4]<-.5?-.35:.1});return}
  if(m.id==='thermal'){const dist=Math.hypot(T.x-p.x,T.z-p.z);if(dist>260)steer(P,T.x,p.y-2,T.z,{maxBank:.6});else{const ang=Math.atan2(p.x-T.x,-(p.z-T.z))+.9;steer(P,T.x+Math.sin(ang)*105,p.y+(P.speed-27)*3,T.z-Math.cos(ang)*105,{maxBank:.75})}return}};
 let n=0;while(!M.done&&n++<60*900){f();P.update(1/60);M.update(1/60);if(process.env.LOG&&n%120===0)console.log((n/60).toFixed(0),M.i,'pos',P.p.x.toFixed(0),P.p.y.toFixed(0),P.p.z.toFixed(0),'agl',(P.p.y-g.surface(P.p.x,P.p.z)).toFixed(0),'v',P.speed.toFixed(0),'pitch',(P.pitch*57).toFixed(0),'bank',(P.bank*57).toFixed(0),'g',P.load.toFixed(1),'al',P.alpha.toFixed(2),'el',P.elev.toFixed(2),'T',P.target)}
 const D=M.done;ok(D&&D.medal>0,`${m.name} / ${d.name}: ${D?D.title:'never finished'} ${D?MEDALS[D.medal]:''} in ${clock(M.t)}, par ${clock(M.par)} ${D?D.rows.slice(0,4).map(r=>r.join(' ')).join(', '):''} [${M.i}/${M.rings.length}]`)}
console.log(bad?`${bad} failed`:'All good');process.exit(bad?1:0);
