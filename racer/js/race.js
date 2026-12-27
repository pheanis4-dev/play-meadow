// Race rules, rival drivers and the helpers. No graphics here, so it can be tested on its own.
import {Car,collide} from './car.js';
import {pointAt,at,clamp,lerp,wrap,HALF} from './track.js';
export const LEVELS={
 rookie:{name:'Rookie',skill:.85,aid:1,help:.2,autoBrake:true,line:true,band:.07},
 racer:{name:'Racer',skill:.92,aid:.85,help:.1,autoBrake:false,line:true,band:.05},
 pro:{name:'Pro',skill:.975,aid:.45,help:0,autoBrake:false,line:false,band:0}};
export const RIVALS=['Turbo Tess','Max Apex','Dash Rivera','Nitro Nick','Ziggy Volt'];

// Steers and brakes a car along the racing line (used by rivals, helpers and after the finish).
export function autopilot(T,c,pace=1,offset=0){
 const v=Math.max(c.vx,0),la=6+v*.4,s=c.loc.s,lim=HALF-1.1,lat=clamp(at(T,T.line,s+la)+offset,-lim,lim),p=pointAt(T,s+la,lat);
 const dx=p.x-c.x,dz=p.z-c.z,f=Math.sin(c.h)*dx+Math.cos(c.h)*dz,r=-Math.cos(c.h)*dx+Math.sin(c.h)*dz,d=Math.hypot(dx,dz)||1;
 const k=2*r/(d*d),steer=clamp((Math.atan(2.8*k)+k*v*v*.0042-(c.r-v*k)*.05)/c.lock(),-1,1);
 const off=Math.abs(c.loc.lat)>HALF+.5?.75:1,tgt=Math.min(at(T,T.v,s+v*.12),at(T,T.v,s+3+v*.3)+3)*pace*off,e=tgt-v;
 return{steer:f<0?Math.sign(r)||1:steer,gas:e>0?clamp(e*.5+.15,0,1):0,brake:e<-.6?clamp(-e*.22,0,1):0,target:tgt}}

export class Race{
 constructor(T,{level='rookie',laps=3,mode='race'}={}){this.T=T;this.lv=LEVELS[level];this.laps=laps;this.mode=mode;this.time=0;this.state='grid';this.cars=[];this.events=[];
  const n=mode==='race'?6:1;for(let i=0;i<n;i++){const c=new Car(T),me=i===0,slot=n-1-(me?0:i);const g=me?n-1:i-1;
   c.reset(T.L-9-g*8.5,g%2?2.7:-2.7);c.me=me;c.id=i;c.name=me?'You':RIVALS[i-1];c.prog=-9-g*8.5;c.lastS=c.loc.s;c.lap=0;c.lapStart=0;c.last=c.best=null;c.done=null;c.off=0;c.offT=0;
   c.skill=this.lv.skill*(1+(2-(i-1))*.012);c.aid=me?this.lv.aid:.9;c.wob=i*1.7;this.cars.push(c)}
  if(mode==='trial'){const c=this.cars[0];c.reset(T.L-150,0);c.prog=-150;c.lastS=c.loc.s;this.state='race'}
  this.me=this.cars[0];this.rank()}
 go(){this.state='race';this.time=0}
 rank(){this.order=[...this.cars].sort((a,b)=>(a.done??1e9)-(b.done??1e9)||b.prog-a.prog);this.order.forEach((c,i)=>c.pos=i+1)}
 rivalCtl(c,dt){const T=this.T;
  let block=null,gap=99;for(const o of this.cars)if(o!==c){let d=o.prog-c.prog;d=wrap(d+T.L/2,T.L)-T.L/2;if(d>1&&d<28&&Math.abs(o.loc.lat-c.loc.lat)<2.7&&d<gap)gap=d,block=o}
  if(block&&c.vx-block.vx>-1.5){const room=block.loc.lat>at(T,T.line,c.loc.s+20)*.3?-1:1;c.offT=block.loc.lat+room*3-at(T,T.line,c.loc.s+15)}else c.offT*=1-dt*.6;
  // hold your line beside another car
  for(const o of this.cars)if(o!==c&&Math.abs(o.prog-c.prog)<4.6){const d=o.loc.lat-c.loc.lat;if(Math.abs(d)<2.9)c.offT-=Math.sign(d||1)*dt*4}
  c.offT=clamp(c.offT,-8,8);c.off+=clamp(c.offT-c.off,-dt*3.2,dt*3.2);
  let pace=c.skill*(1+.012*Math.sin(this.time*.21+c.wob));const lead=c.prog-this.me.prog;if(this.lv.band&&!this.me.done)pace*=1-this.lv.band*clamp(lead/120,-.35,1);
  const a=autopilot(T,c,pace,c.off);a.gas*=clamp(.6+pace*.42,0,1);
  if(block&&gap<9&&c.vx>block.vx+1){a.gas=0;a.brake=Math.max(a.brake,clamp((c.vx-block.vx)*(9-gap)*.03,0,.8))}
  return a}
 step(dt,input){const T=this.T;this.time+=dt;
  for(const c of this.cars){let u;
   if(this.state==='grid')u={steer:c.me?input.steer:0,gas:0,brake:1};
   else if(c.done)u=autopilot(T,c,.62,c.me?0:c.off);
   else if(c.me){u={...input};const a=autopilot(T,c,1.0,0);this.advice=a;const h=this.lv.help;
    if(h&&c.vx>6&&!u.raw){u.steer=clamp(u.steer*(1-h*.35)+a.steer*h,-1,1)}
    if(this.lv.autoBrake&&c.vx>a.target*1.04+1){u.gas=0;u.brake=Math.max(u.brake,clamp((c.vx-a.target)*.16,0,1))}}
   else u=this.rivalCtl(c,dt);
   if(this.state==='grid'){c.gas=c.me?input.gas:.3;c.rpm+=((c.me&&input.gas>.1?6800:c.me?1300:3200)-c.rpm)*dt*6;c.brake=1;continue}
   c.step(dt,u);
   let d=c.loc.s-c.lastS;if(d<-T.L/2)d+=T.L;else if(d>T.L/2)d-=T.L;c.lastS=c.loc.s;const old=c.prog;c.prog+=d;
   const lap=Math.floor(c.prog/T.L)+1;
   if(lap>c.lap&&c.prog>=0&&old<c.prog){ // crossed the line going forward
    const t=this.time-dt*(c.prog-(lap-1)*T.L)/Math.max(d,1e-6);
    if(c.lap>0&&!c.done){c.last=t-c.lapStart;const rec=c.best==null||c.last<c.best;if(rec)c.best=c.last;if(c.me)this.events.push({type:'lap',lap:c.lap,time:c.last,rec})}
    c.lap=lap;c.lapStart=t;
    if(this.mode==='race'&&lap>this.laps&&!c.done){c.done=t;if(c.me)this.events.push({type:'finish'})}}
   c.wrong=Math.sin(c.h)*c.loc.tx+Math.cos(c.h)*c.loc.tz<-.3;
   // put a stranded car back on the road
   const trying=c.me?input.gas>.5||input.brake>.5:true;c.stuck=(c.speed<1.6&&trying)||(c.me&&c.wrong&&c.speed>2&&input.gas>.5)?c.stuck+dt:0;
   if(c.stuck>(c.wrong&&c.speed>2?2.5:3.2))this.rescue(c)}
  for(let i=0;i<this.cars.length;i++)for(let j=i+1;j<this.cars.length;j++){const a=this.cars[i],b=this.cars[j],h=collide(a,b);if(h>.6&&(a.me||b.me))this.events.push({type:'bump',v:h})}
  this.rank()}
 rescue(c){const p=c.prog,s=c.loc.s,d={lap:c.lap};let lat=clamp(at(this.T,this.T.line,s),-3,3);for(const o of this.cars)if(o!==c&&Math.abs(o.prog-c.prog)<7&&Math.abs(o.loc.lat-lat)<2.5)lat=o.loc.lat>0?-3:3;
  c.reset(s,lat);c.vx=8;c.gear=1;let q=c.loc.s-c.lastS;c.lastS=c.loc.s;if(Math.abs(q)<50)c.prog=p+q;c.stuck=0;c.off=c.offT=0;if(c.me)this.events.push({type:'rescue'})}
}
