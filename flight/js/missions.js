// The challenges and their rules. No graphics.
import {clamp,lerp,canyonX,riverZ,hash} from './terrain.js';

const ALL=['wren','jester','kestrel','meridian','talon','heron'],POWER=ALL.filter(x=>x!=='heron');

// Each ring course lists points [x, z, height]. A height is above ground, or above sea level when the fourth value is 1.
export const MISSIONS=[
 {id:'first',name:'First rings',kind:'Rings',land:'islands',planes:['wren','jester','kestrel','talon'],best:'wren',level:1,radius:55,goal:'Eight wide rings around the coast. A gentle start.',
  start:[-300,2900,260,0],path:()=>[[-300,1500,230,1],[-500,300,240,1],[-1100,-900,250,1],[-1000,-2300,260,1],[300,-3300,270,1],[1900,-3000,260,1],[2900,-1700,240,1],[2900,0,220,1]]},
 {id:'circuit',name:'First flight',kind:'Rings',land:'harbour',planes:POWER,best:'wren',level:1,radius:60,goal:'Take off, follow four rings around the airfield, then land on the same runway.',
  runway:true,land_after:true,path:L=>{const r=L.rw;return[[r.x,r.z-3400,210,1],[r.x-2400,r.z-4600,300,1],[r.x-3300,r.z-600,330,1],[r.x-2000,r.z+3700,310,1]]}},
 {id:'canyon',name:'Canyon thread',kind:'Rings',land:'canyon',planes:['wren','jester','kestrel'],best:'jester',level:2,radius:38,goal:'Fourteen rings between the walls, down near the river.',
  start:[z=>canyonX(z),7200,150,0],path:()=>Array.from({length:14},(_,i)=>{const z=6100-i*900;return[canyonX(z),z,[95,85,70,90,110,80,65,75,100,85,65,80,95,120][i],1]})},
 {id:'summit',name:'Summit slalom',clear:true,kind:'Rings',land:'alpine',planes:['jester','kestrel','talon'],best:'kestrel',level:2,radius:55,goal:'Climb to the high ridge, squeeze over the top and dive into the hidden valley.',
  start:[-100,4300,820,0],path:()=>[[-100,2700,860,1],[-80,1500,930,1],[50,400,1040,1],[650,-650,1190,1],[1600,-1300,1380,1],[2600,-1500,1500,1],[3450,-1650,1290,1],[4150,-2150,960,1],[4800,-2750,700,1]]},
 {id:'bridge',name:'Under the bridges',kind:'Rings',land:'harbour',planes:['jester','wren','kestrel'],best:'jester',level:3,radius:30,goal:'Between the towers and beneath both river bridges.',
  start:[2500,z=>riverZ(2500),130,0],path:L=>{const w=x=>[x,riverZ(x)];const[a,b]=L.bridges;return[[...w(1500),70,1],[b.x+0,b.zc,25,1],[...w(-300),50,1],[a.x,a.zc,32,1],[...w(-2000),75,1],[-2900,-1500,130,1],[-2850,-2600,170,1],[-2050,-3350,190,1],[-1000,-3050,190,1],[-600,-2000,170,1],[-300,-1200,110,1],[600,riverZ(600)+30,70,1]]}},
 {id:'loop',name:'Loop the loops',kind:'Rings',land:'islands',planes:['jester','kestrel','talon'],best:'jester',level:3,radius:34,goal:'Rings stood up in the sky. Pull right over the top, twice.',loops:2,start:[-2100,5200,300,0]},
 {id:'balloons',name:'Balloon hunt',kind:'Skill',land:'canyon',planes:['wren','jester','kestrel'],best:'wren',level:2,goal:'Burst all ten balloons in any order. Use the arrow to find the next one.',start:[3600,3800,470,0],
  balloons:[[3500,2600,80],[2700,1500,120],[3000,100,70],[4300,-700,150],[4900,-2000,100],[3700,-2900,160],[2300,-2500,80],[1500,-1300,170],[1500,300,90],[2300,2800,130]]},
 {id:'spot',name:'Spot landing',kind:'Landing',land:'islands',planes:ALL,best:'wren',level:2,goal:'You are lined up. Touch down softly on the pink marks and stay on the runway.',final:true},
 {id:'engine',name:'Engine out',kind:'Landing',land:'alpine',planes:ALL.filter(x=>x!=='talon'),best:'kestrel',level:3,goal:'The engine has quit above the valley. Glide to the airstrip and land.',dead:true},
 {id:'display',name:'Air display',kind:'Aerobatics',land:'harbour',planes:['jester','kestrel','talon'],best:'jester',level:3,goal:'A loop, a roll each way, and five seconds upside down. Stay above 100 feet.',start:[2600,1800,600,0],
  figures:['Loop','Roll left','Roll right','Upside down for 5 s']},
 {id:'thermal',name:'Thermal climb',kind:'Soaring',land:'alpine',planes:['heron'],best:'heron',level:2,goal:'Find rising air under the clouds and gain 1,000 feet with no engine.',start:[-100,2600,560,0]}
];
export const missionById=id=>MISSIONS.find(m=>m.id===id);
export const MEDALS=['','Bronze','Silver','Gold'];

export class Mission{
 constructor(def,land,plane){Object.assign(this,{def,land,plane});const d=plane.def;this.t=0;this.i=0;this.miss=0;this.done=null;this.rings=[];this.targets=[];this.events=[];this.figures=[];this.started=!def.runway;this.stage='';
  const val=(v,z)=>typeof v==='function'?v(z):v;
  if(def.path||def.loops)this.makeRings();
  if(def.balloons)this.targets=def.balloons.map(([x,z,h])=>({x,z,y:land.surface(x,z)+h,r:9,hit:false}));
  if(def.figures){this.figures=def.figures.map(name=>({name,done:false,k:0}));this.pitchSum=0;this.rollSum=0}
  if(def.runway){this.runwayStart()}
  else if(def.final){const r=land.rw,far=d.app*52+500;this.aim={x:r.x,z:r.z+r.len/2-330};plane.reset({x:r.x+(d.engine==='jet'?60:110),z:this.aim.z+far,y:r.y+d.gear.h+far*.055+(d.engine==='none'?40:0),h:0,speed:d.app*1.18,throttle:.42,flap:d.airbrake?0:1});plane.gearDown=true;plane.gearPos=1}
  else if(def.dead){const r=land.rw;this.aim={x:r.x,z:r.z+r.len/2-500};plane.reset({x:r.x-900,z:r.z+r.len/2+1500+d.app*26,y:r.y+Math.max(d.airbrake?250:420,d.app*(d.engine==='jet'?11.5:9.5)),h:.12,speed:Math.max(d.app*1.35,d.cruise*.7)});plane.failed=true;plane.throttle=0;plane.rpm=0}
  else{const[x,z,y,h]=def.start,zz=val(z,x),xx=val(x,zz),r0=this.rings[0];plane.reset({x:xx,z:zz,y,h:r0?Math.atan2(r0.x-xx,-(r0.z-zz)):h,speed:d.cruise,throttle:d.engine==='none'?0:.62})}
  if(def.id==='thermal'){this.y0=plane.p.y;this.goalY=this.y0+305}
  this.last={...plane.p};this.par=this.parTime()}
 runwayStart(){const r=this.land.rw,d=this.plane.def;this.plane.reset({x:r.x,z:r.z+r.len/2-(d.len+25),h:0,ground:true,flap:d.airbrake||d.flap.length<2?0:1})}
 makeRings(){const D=this.def,d=this.plane.def,L=this.land;let pts;
  if(D.loops){// loops shaped the way they are really flown: wide at the bottom, tight and slow over the top
   let z=D.start[1]-d.cruise*7,y=D.start[2];const W=d.mass*9.81,top=.72*(d.CL0+d.CLa*d.stall*.9),N=360,V0=d.cruise**2,big=V0/9.81/(d.gMax*.6-1);
   for(let k=0;k<D.loops;k++){let h=0;for(let i=0;i<=N;i++){const a=i/N*Math.PI*2,s=Math.sin(a),c=Math.cos(a);if(i%(N/6)===0)this.rings.push({x:D.start[0],y:y+h,z,nx:0,ny:s,nz:-c,r:Math.max(28,big*.17),state:0,loop:k});
     const v2=Math.max(V0-2*9.81*h*.8,V0*.12),n=Math.min(d.gMax*.6,top*.58*v2*d.S/W),R=v2/9.81/Math.max(n-c,.8);h+=R*s*Math.PI*2/N;z-=R*c*Math.PI*2/N}z-=d.cruise*(d.engine==='prop'?11:7)}return}
  // heights above ground clear the highest thing within half a kilometre
  const top=(x,z)=>{let m=0;for(let i=-4;i<=4;i++)for(let j=-4;j<=4;j++)m=Math.max(m,L.surface(x+i*130,z+j*130));return m};
  pts=D.path(L).map(([x,z,h,abs])=>[x,abs?h:top(x,z)+h,z]);if(D.clear)for(let n=0;n<4;n++)for(let i=1;i<pts.length;i++){const a=pts[i-1],b=pts[i];let need=0;for(let f=0;f<=1;f+=.05)need=Math.max(need,L.surface(lerp(a[0],b[0],f),lerp(a[2],b[2],f))+90-lerp(a[1],b[1],f));if(need>0){a[1]+=need*.7;b[1]+=need*.7}}
  const scale=D.id==='canyon'||D.id==='bridge'?Math.min(d.ring,1.35):d.ring;const from=D.runway?[L.rw.x,L.rw.y,L.rw.z]:(()=>{const[x,z,y]=D.start,zz=typeof z==='function'?z(x):z,xx=typeof x==='function'?x(zz):x;return[xx,y,zz]})();
  this.rings=pts.map((p,i)=>{const a=pts[i-1]||from,b=pts[i+1]||(D.land_after?[p[0],p[1],p[2]]:p);let nx=b[0]-a[0],ny=(b[1]-a[1])*.6,nz=b[2]-a[2];const l=Math.hypot(nx,ny,nz);let r=D.radius*scale;return{x:p[0],y:p[1],z:p[2],nx:nx/l,ny:ny/l,nz:nz/l,r,state:0}});
  if(D.id==='bridge'){this.rings[1].r=Math.min(this.rings[1].r,18);this.rings[3].r=Math.min(this.rings[3].r,24)}}
 parTime(){const d=this.plane.def,D=this.def,V=d.cruise;let len=0,a=this.plane.p;for(const r of this.rings){len+=Math.hypot(r.x-a.x,r.y-a.y,r.z-a.z);a=r}
  if(D.runway)return 12+len/(V*.92)+(d.app>60?210:150)+18*0;if(this.rings.length)return len/V*(D.loops?1.35:1.02);if(D.balloons)return 13800/V*1.25+15;if(D.figures)return 75;if(D.id==='thermal')return 330;return 0}
 // what the arrow should point at
 get target(){const p=this.plane.p;if(this.rings.length&&this.i<this.rings.length)return this.rings[this.i];if(this.targets.length){let b=null,m=1e9;for(const t of this.targets)if(!t.hit){const q=Math.hypot(t.x-p.x,t.y-p.y,t.z-p.z);if(q<m){m=q;b=t}}return b}
  if(this.aim)return{x:this.aim.x,y:this.land.rw.y+2,z:this.aim.z};if(this.def.land_after){const r=this.land.rw;return{x:r.x,y:r.y+2,z:r.z+r.len/2-250}}
  if(this.def.id==='thermal'){let b=null,m=1e9;for(const t of this.plane.thermals){const q=Math.hypot(t.x-p.x,t.z-p.z);if(q<m){m=q;b={x:t.x,y:p.y,z:t.z,soft:true}}}return b}return null}
 say(type,text){this.events.push({type,text})}
 update(dt){if(this.done)return;const P=this.plane,p=P.p,a=this.last,D=this.def;
  if(!this.started){if(P.throttle>.3)this.started=true}else this.t+=dt;
  if(P.dead){this.finish(0,P.dead);return}
  // rings: did the last bit of flight cross the ring's face?
  if(this.i<this.rings.length){for(let k=this.i;k<Math.min(this.i+2,this.rings.length);k++){const r=this.rings[k],s0=(a.x-r.x)*r.nx+(a.y-r.y)*r.ny+(a.z-r.z)*r.nz,s1=(p.x-r.x)*r.nx+(p.y-r.y)*r.ny+(p.z-r.z)*r.nz;if(s0<0&&s1>=0){const f=s0/(s0-s1),q=Math.hypot(lerp(a.x,p.x,f)-r.x,lerp(a.y,p.y,f)-r.y,lerp(a.z,p.z,f)-r.z);
     if(q<r.r){for(let j=this.i;j<k;j++)this.skip(j);r.state=1;this.i=k+1;this.say('ring',this.i===this.rings.length?(D.land_after?'Now land on the runway':'Last ring'):`${this.i} of ${this.rings.length}`);break}
     else if(k===this.i&&q<r.r*(D.loops?3:6)){this.skip(k);this.i=k+1;break}}}
   if(this.i>=this.rings.length&&!D.land_after){const got=this.rings.filter(r=>r.state===1).length,T=this.t+this.miss*8;if(got<this.rings.length*.6)this.finish(0,`Only ${got} of ${this.rings.length} rings`);else this.finish(this.medal(T,!this.miss),'Course complete',[['Time',clock(this.t)],['Missed rings',this.miss?`${this.miss} (+${this.miss*8} s)`:'None'],['Final time',clock(T)]],T,1)}}
  for(const b of this.targets)if(!b.hit){const dx=p.x-a.x,dy=p.y-a.y,dz=p.z-a.z,l=dx*dx+dy*dy+dz*dz||1,f=clamp(((b.x-a.x)*dx+(b.y-a.y)*dy+(b.z-a.z)*dz)/l,0,1);if(Math.hypot(a.x+dx*f-b.x,a.y+dy*f-b.y,a.z+dz*f-b.z)<b.r+P.def.b*.5){b.hit=true;const n=this.targets.filter(t=>t.hit).length;this.say('pop',`${n} of ${this.targets.length}`);if(n===this.targets.length)this.finish(this.medal(this.t,true),'All balloons burst',[['Time',clock(this.t)]],this.t,1)}}
  if(this.figures.length)this.fly(dt);
  if(D.id==='thermal'&&p.y>=this.goalY)this.finish(this.t<this.par?3:this.t<this.par*1.7?2:1,'1,000 feet gained',[['Time',clock(this.t)]],this.t,1);
  if(D.id==='thermal'&&P.ground&&P.speed<3)this.finish(0,'Back on the ground');
  if((this.aim||D.land_after&&this.i>=this.rings.length)&&P.ground&&Math.hypot(P.v.x,P.v.z)<(D.land_after?4:2.5))this.landed();
  this.last={...p}}
 skip(j){this.rings[j].state=2;this.miss++;this.say('miss','Missed ring, 8 seconds added')}
 medal(T,clean){return T<this.par*1.12&&clean?3:T<this.par*1.4?2:1}
 fly(dt){const P=this.plane,w=P.w,F=this.figures,low=P.p.y-this.land.surface(P.p.x,P.p.z)<30,inv=P.R[4]<-.5;
  if(low&&this.t>2){if(!this.low)this.say('miss','Too low. Climb above 100 feet');this.low=true}else this.low=false;
  // a loop is a full turn of pitch, a roll is a full turn about the nose
  if(w[0]>.08&&Math.abs(w[2])<1)this.pitchSum+=w[0]*dt;else this.pitchSum=Math.max(0,this.pitchSum-dt*.5);
  const rr=-w[2];if(Math.abs(rr)>.35){if(Math.sign(rr)!==Math.sign(this.rollSum))this.rollSum=0;this.rollSum+=rr*dt}else this.rollSum*=1-dt*1.5;
  this.inv=inv?(this.inv||0)+dt:0;const k=[this.pitchSum/6.1,-this.rollSum/6.0,this.rollSum/6.0,this.inv/5];
  F.forEach((f,i)=>{if(f.done)return;f.k=clamp(k[i],0,1);if(k[i]>=1&&!this.low){f.done=true;this.say('ring',f.name);if(i===0)this.pitchSum=0;if(i===1||i===2)this.rollSum=0}});
  if(F.every(f=>f.done))this.finish(this.medal(this.t,true),'Display complete',[['Time',clock(this.t)]],this.t,1)}
 landed(){const P=this.plane,r=this.land.rw,t=P.touch,on=this.land.onRunway(P.p.x,P.p.z,2),sink=Math.round(t.sink*196.85),off=Math.abs(t.x-r.x);
  const rows=[['Touchdown rate',`${sink} ft/min`],['Off the centre line',`${off.toFixed(1)} m`]];
  if(this.def.final){const miss=Math.abs(t.z-this.aim.z);rows.unshift(['From the pink marks',`${Math.round(miss)} m`]);const score=Math.round(clamp(100-miss*.13-Math.max(0,sink-100)*.09-off*1.6-(on?0:40),0,100));rows.push(['Score',`${score}`]);this.finish(on?score>=80?3:score>=60?2:1:0,on?'Landed':'Ran off the runway',rows,score,-1)}
  else if(this.def.dead)this.finish(on?sink<240&&off<10?3:sink<450?2:1:1,on?'Safely down':'Down in one piece, off the runway',rows,sink,1);
  else{rows.unshift(['Time',clock(this.t)]);const c=!this.miss;this.finish(on?c&&sink<300?3:c||sink<300?2:1:1,on?'Welcome back':'Landed off the runway',rows,this.t,1)}}
 finish(medal,title,rows=[],score=0,dir=1){this.done={medal,title,rows,score,dir}}
}
export const clock=q=>{const t=Math.round(q*10)/10;return `${Math.floor(t/60)}:${(t%60).toFixed(1).padStart(4,'0')}`};

// Rising air. Placed the same way every time so the clouds above can mark it.
export function thermalsFor(land,hour){if(hour==='night')return[];const o=[],k=hour==='noon'?1.15:hour==='dusk'?.6:.85;
 for(let i=-4;i<=4;i++)for(let j=-4;j<=4;j++){const x=i*2300+(hash(i,j,21)-.5)*1300,z=j*2300+(hash(i,j,22)-.5)*1300,h=land.height(x,z);if(h<3&&hash(i,j,23)>.3)continue;o.push({x,z,r:230+hash(i,j,24)*120,w:(3.4+hash(i,j,25)*2.2)*k,top:Math.max(h,0)+1250+hash(i,j,26)*250})}
 if(land.def.id==='alpine')o.push({x:-250,z:1500,r:300,w:5.2*k,top:1500});return o}
