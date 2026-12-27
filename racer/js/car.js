// Car physics: two-axle tyre model with weight transfer, downforce, a 7-speed gearbox and driver aids.
import {locate,groundY,lerp,clamp,smooth,HALF,CURB} from './track.js';
const M=1300,IZ=1950,A=1.49,B=1.31,WB=A+B,CG=.42,G=9.81,RW=.38,MU=1.42,DRAG=.62,DOWN=1.5;
export const GEARS=[3.1,2.2,1.68,1.36,1.13,.96,.83],FINAL=4.6,REDLINE=8400,IDLE=1100;
const torque=n=>500*(1-((n-5600)/6800)**2)*(n>REDLINE?0:1);
const tyre=a=>Math.sin(1.45*Math.atan(9.5*a)); // grip against slip angle, peaks near 11 degrees

export class Car{
 constructor(T){this.T=T;this.loc={};this.power=1;this.aid=1;this.reset(0,0)}
 reset(s,lat){const T=this.T,p=this.place=T;const f=((s/T.ds%T.N)+T.N)%T.N|0;this.x=T.x[f]-T.tz[f]*lat;this.z=T.z[f]+T.tx[f]*lat;this.h=Math.atan2(T.tx[f],T.tz[f]);
  this.vx=this.vy=this.r=this.ax=this.ay=this.speed=0;this.gear=1;this.rpm=IDLE;this.shift=0;this.steer=0;this.gas=this.brake=0;this.roll=this.pitch=this.rollV=this.pitchV=0;this.wheel=0;this.slipF=this.slipR=0;this.hit=0;this.hitSide=0;this.stuck=0;this.rev=false;
  locate(T,this.x,this.z,f,this.loc);this.y=this.gy=groundY(T,f,lat);this.surf='road'}
 // steering lock that is useful at this speed: full input = the most grip the front tyres have
 lock(){const v=Math.max(Math.abs(this.vx),4);return Math.min(.56,Math.atan(WB*MU*1.12*G/(v*v))+.085)}
 step(dt,c){ // c = {steer -1..1, gas 0..1, brake 0..1}
  const T=this.T,L=this.loc;const v=this.vx,av=Math.abs(v);
  this.gas+=clamp(c.gas-this.gas,-dt*9,dt*5);this.brake+=clamp(c.brake-this.brake,-dt*12,dt*7);
  const want=clamp(c.steer,-1,1)*this.lock();this.steer+=clamp(want-this.steer,-dt*2.6,dt*2.6);
  // surface under the car
  const off=Math.abs(L.lat)-HALF,i=L.i;const curb=(L.lat>0?T.curbR:T.curbL)[i]>.5;let mu=MU,roll=.012;this.surf='road';
  if(off>-.6&&curb&&off<CURB+.3){this.surf='curb';mu*=.96}
  else if(off>.3&&!T.paved){const g=T.gravel[i]*Math.sign(L.lat)>.5&&off>3;this.surf=g?'gravel':'grass';mu*=g?.6:.62;roll=(g?.13:.05)*smooth(0,1.5,off)}
  this.mu=mu;
  // gearbox
  if(this.shift>0)this.shift-=dt;
  const ratio=g=>GEARS[g-1]*FINAL,toRpm=g=>av/RW*ratio(g)*9.549;
  if(this.gear>0&&this.shift<=0){if(this.rpm>8050&&this.gear<7&&this.gas>.2){this.gear++;this.shift=.13}else if(this.gear>1&&toRpm(this.gear-1)<(this.brake>.1?7000:5600)){this.gear--;this.shift=.1}}
  const clutch=Math.max(toRpm(this.gear||1),IDLE+this.gas*(this.gear<2?3400:0));this.rpm+=(clutch-this.rpm)*Math.min(1,dt*(this.shift>0?14:26));
  // brake pedal becomes reverse once stopped
  if(c.brake>.5&&av<.6&&c.gas<.1)this.rev=true;if(c.gas>.1||(c.brake<.1&&av<.3))this.rev=false;
  let drive=0,brk=0;
  if(this.rev)drive=v>-9?-this.brake*5200:0;else{drive=this.shift>0?0:this.gas*torque(this.rpm)*this.power*ratio(this.gear)/RW*.9;brk=this.brake*M*G*1.75;
   if(this.gas<.05)brk+=Math.min(900,av*60)}
  // axle loads
  const down=DOWN*v*v,tr=M*this.ax*CG/WB,Nf=Math.max(400,M*G*B/WB-tr+down*.45),Nr=Math.max(400,M*G*A/WB+tr+down*.55);
  const Df=mu*Nf,Dr=mu*1.05*Nr,sg=v>=0?1:-1;
  // traction control and anti-lock keep some grip free for turning
  const keep=lerp(.97,.86,this.aid);let cut=1;if(this.aid>.2&&this.slipR>.13)cut=clamp(1-(this.slipR-.13)*7*this.aid,.25,1);
  const bf=Math.min(brk*.6,Df*keep),br=Math.min(brk*.4,Dr*keep*.9);
  const fade=clamp(av/.5,0,1);let Fxf=-bf*sg*fade,Fxr=clamp(drive*cut,-Dr*keep,Dr*keep)-br*sg*fade;this.spin=drive>Dr*keep&&this.gas>.5&&av<22;
  const res=(roll*M*G+DRAG*v*av*sg)*sg*clamp(av,0,1);
  const slope=(T.y[(i+3)%T.N]-T.y[(i-3+T.N)%T.N])/(6*T.ds)*(Math.sin(this.h)*L.tx+Math.cos(this.h)*L.tz);
  let Fyf=0,Fyr=0;const d=this.steer;
  const u=Math.max(av,2.5),aF=d*sg-Math.atan2(this.vy+A*this.r,u),aR=-Math.atan2(this.vy-B*this.r,u);
  Fyf=Df*tyre(aF)*Math.sqrt(Math.max(.05,1-(Fxf/Df)**2));Fyr=Dr*tyre(aR)*Math.sqrt(Math.max(.05,1-(Fxr/Dr)**2));
  this.slipF=Math.abs(aF)*fade;this.slipR=Math.abs(aR)*fade;
  const ax=(Fxf*Math.cos(d)-Fyf*Math.sin(d)+Fxr-res)/M-G*slope,ay=(Fyf*Math.cos(d)+Fxf*Math.sin(d)+Fyr)/M+G*T.bank[i]*(Math.abs(off)<30&&off<2?1:0)*(L.tx*Math.sin(this.h)+L.tz*Math.cos(this.h));
  let mz=A*(Fyf*Math.cos(d)+Fxf*Math.sin(d))-B*Fyr;
  // stability control: damp any spin beyond what the wheel is asking for
  const rMax=mu*G*1.05/Math.max(av,6),rRef=clamp(v*Math.tan(d)/WB,-rMax,rMax);const ex=this.r-rRef;if(ex*this.r>0)mz-=ex*IZ*7*this.aid;
  this.vx+=(ax+this.vy*this.r)*dt;this.vy+=(ay-this.vx*this.r)*dt;this.r+=mz/IZ*dt;
  if(av<4){const b=1-av/4,k=Math.min(1,dt*18*b);this.vy*=1-k;this.r+=(this.vx*Math.tan(d)/WB-this.r)*k} // tyres simply roll at walking pace
  if(!this.gas&&!this.rev&&Math.abs(this.vx)<.25){this.vx*=.8}
  this.ax+=(ax-this.ax)*Math.min(1,dt*12);this.ay+=(ay-this.ay)*Math.min(1,dt*12);
  this.h-=this.r*dt;const s=Math.sin(this.h),co=Math.cos(this.h);this.x+=(s*this.vx-co*this.vy)*dt;this.z+=(co*this.vx+s*this.vy)*dt;
  locate(T,this.x,this.z,L.i,L);this.walls();
  // body movement on its springs
  const rough=this.surf==='grass'?.5:this.surf==='gravel'?.8:this.surf==='curb'?.55:.05,jit=rough*Math.min(av/25,1);
  this.rollV+=(-(this.roll-this.ay*.0042)*150-this.rollV*13+(Math.random()-.5)*jit*42)*dt;this.roll+=this.rollV*dt;
  this.pitchV+=(-(this.pitch+this.ax*.0026)*150-this.pitchV*14+(Math.random()-.5)*jit*26)*dt;this.pitch+=this.pitchV*dt;
  const j=(L.i0+1)%T.N,gy=lerp(groundY(T,L.i0,L.lat),groundY(T,j,L.lat),L.t);this.gy=gy;this.y=gy;
  this.wheel+=this.vx/RW*dt;this.speed=Math.hypot(this.vx,this.vy)}
 walls(){const T=this.T,L=this.loc,i=L.i;
  const s=Math.sin(this.h),c=Math.cos(this.h),along=s*L.tx+c*L.tz,side=-s*L.tz+c*L.tx; // side = how far the nose points right of the road
  const ext=.96*Math.abs(along)+2.1*Math.abs(side);const r=L.lat+ext-T.wallR[i],l=-L.lat+ext-T.wallL[i],pen=Math.max(r,l);if(pen<=0)return;
  const dir=r>l?1:-1,nx=-L.tz*dir,nz=L.tx*dir;this.x-=nx*pen;this.z-=nz*pen;L.lat-=dir*pen;
  let wx=s*this.vx-c*this.vy,wz=c*this.vx+s*this.vy;const vn=wx*nx+wz*nz;if(vn<=0)return;
  const vt=wx*L.tx+wz*L.tz,nt=vt*(1-Math.min(.3,vn*.02))-Math.sign(vt)*Math.min(Math.abs(vt),vn*.12),nn=-vn*.22;wx=L.tx*nt+nx*nn;wz=L.tz*nt+nz*nn;
  this.vx=s*wx+c*wz;this.vy=-c*wx+s*wz;
  if(along>0)this.r-=clamp(side*dir,0,1)*dir*Math.min(2.2,vn*.35);this.r*=.8; // the barrier turns the nose back along the road
  if(vn>this.hit){this.hit=vn;this.hitSide=dir}}
}
// Bodies are two discs each; share out the push and the speed.
export function collide(a,b){const dx=b.x-a.x,dz=b.z-a.z;if(dx*dx+dz*dz>25)return 0;let hit=0;
 for(const p of[1.25,0,-1.25])for(const q of[1.25,0,-1.25]){const ox=Math.sin(a.h)*p,oz=Math.cos(a.h)*p,qx=Math.sin(b.h)*q,qz=Math.cos(b.h)*q;
  let nx=b.x+qx-a.x-ox,nz=b.z+qz-a.z-oz,d=Math.hypot(nx,nz);if(d>=2.02||d<1e-3)continue;nx/=d;nz/=d;const pen=(2.02-d)/2;a.x-=nx*pen;a.z-=nz*pen;b.x+=nx*pen;b.z+=nz*pen;
  const w=c=>[Math.sin(c.h)*c.vx-Math.cos(c.h)*c.vy,Math.cos(c.h)*c.vx+Math.sin(c.h)*c.vy],va=w(a),vb=w(b),rel=(va[0]-vb[0])*nx+(va[1]-vb[1])*nz;if(rel<=0)continue;
  const J=rel*.58;hit=Math.max(hit,rel);const put=(c,v,g,ax,az)=>{const x=v[0]+nx*g,z=v[1]+nz*g,s=Math.sin(c.h),o=Math.cos(c.h);c.vx=s*x+o*z;c.vy=-o*x+s*z;c.r+=clamp((-(ax*nz-az*nx)*-g)*.12,-.5,.5)};
  put(a,va,-J,ox,oz);put(b,vb,J,qx,qz)}
 return hit}
