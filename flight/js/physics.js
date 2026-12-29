// Flight model: six degrees of freedom, wing lift with a real stall, propeller and jet thrust, wheels on springs.
// Body axes: x right, y up, z back (the nose points to -z), the same as the 3D library.
import {clamp,lerp,smooth,noise} from './terrain.js';
const G=9.81,STEP=1/240;
export const KT=1.944,FT=3.281;

export class Plane{
 constructor(def,land){this.def=def;this.land=land;const m=def.mass,g=def.gear;
  this.Ix=m*((m>3e4?.13:.16)*def.len)**2;this.Iz=m*(def.engine==='jet'?.11*def.b:.1*def.b)**2*1.15;this.Iy=(this.Ix+this.Iz)*.92;
  const tail=g.tail;this.wheels=[{x:-g.track,y:-g.h,z:g.main,n:0},{x:g.track,y:-g.h,z:g.main,n:0},{x:0,y:tail?-g.h*.42:-g.h,z:g.nose,n:0,steer:true}];
  this.ks=[1,1,1].map((_,i)=>{const a=Math.abs(g.main),b=Math.abs(g.nose),load=i<2?b/(a+b)/2:a/(a+b);return{k:m*G*Math.max(load,.12)/(.045*def.gear.h+.03),c:m*Math.max(load,.12)*6.5}});
  const b=def.b/2,l=def.len/2,wy=def.id==='wren'?.8:def.id==='heron'?.5:-g.h*.25;
  this.hull=[[-b,wy,.2],[b,wy,.2],[0,0,-l],[0,.1,l],[0,def.gear.h*.9,l*.92],[0,-g.h*.42,-l*.35],[0,-g.h*.3,l*.35]];
  this.p={x:0,y:0,z:0};this.v={x:0,y:0,z:0};this.q=[0,0,0,1];this.w=[0,0,0];this.R=new Float64Array(9);
  this.wind={speed:0,dir:0,gust:0};this.thermals=[];this.assist=true;this.real=false;this.n=[0,1,0];this.reset({x:0,y:500,z:0,h:0,speed:def.cruise})}
 reset({x,z,y,h=0,speed=0,throttle=0,flap=0,ground=false}){const d=this.def;const t=Math.asin(clamp(this.trimAlpha(speed),-.1,.2))||0;
  this.p.x=x;this.p.z=z;this.p.y=ground?this.land.height(x,z)+d.gear.h:y;const pitch=ground?(d.gear.tail?Math.atan2(d.gear.h*.58,Math.abs(d.gear.nose-d.gear.main)):0):t;
  const a=-h/2,b=pitch/2;this.q=[Math.cos(a)*Math.sin(b),Math.sin(a)*Math.cos(b),-Math.sin(a)*Math.sin(b),Math.cos(a)*Math.cos(b)];
  this.v.x=Math.sin(h)*speed;this.v.z=-Math.cos(h)*speed;this.v.y=0;this.w=[0,0,0];
  this.throttle=throttle;this.rpm=ground?.15:throttle;this.flap=flap;this.flapPos=flap;this.gearDown=ground||!!d.fixed;this.gearPos=this.gearDown?1:0;
  this.trim=this.trimAlpha(Math.max(speed,d.app));this.elev=this.ail=this.rud=0;this.stick={pitch:0,roll:0,yaw:0,brake:0};this.hold=0;this.holding=false;this.dead=null;this.ground=ground;this.load=1;this.alpha=this.beta=0;this.stalled=0;this.touch=null;this.failed=false;this.jam=null;this.over=0;this.crank=0;this.power=1;this.mass=d.mass;this.rtrim=0;this.park=false;this.ias=speed*Math.sqrt(this.rho(this.p.y)/1.225);this.t=0;this.acc=0;this.air=0;this.vs=0;this.speed=speed;this.wasStick=0;this.lift=0;this.matrix()}
 // angle of attack that carries the weight at this speed
 trimAlpha(v){const d=this.def,q=.5*this.rho(this.p.y||0)*v*v*d.S;return clamp((d.mass*G/Math.max(q,1)-d.CL0-(this.flapPos?this.lerpT(d.flap,this.flapPos):0))/d.CLa,-.1,d.stall*.9)}
 rho(y){return 1.225*Math.exp(-(y+this.land.elev)/9000)}
 lerpT(t,f){const i=Math.min(Math.floor(f),t.length-1);return lerp(t[i],t[Math.min(i+1,t.length-1)],f-i)}
 matrix(){const[x,y,z,w]=this.q,R=this.R;R[0]=1-2*(y*y+z*z);R[1]=2*(x*y-z*w);R[2]=2*(x*z+y*w);R[3]=2*(x*y+z*w);R[4]=1-2*(x*x+z*z);R[5]=2*(y*z-x*w);R[6]=2*(x*z-y*w);R[7]=2*(y*z+x*w);R[8]=1-2*(x*x+y*y);
  this.pitch=Math.asin(clamp(-R[5],-1,1));this.bank=Math.atan2(-R[3],R[4]);this.heading=(Math.atan2(-R[2],R[8])+Math.PI*2)%(Math.PI*2)}
 // air movement at a point: steady wind, gusts, rising air on slopes and in thermals
 airAt(x,y,z,o){const W=this.wind,agl=Math.max(0,y-this.land.surface(x,z)),k=W.speed*(.55+.45*smooth(0,300,agl)),wx=Math.sin(W.dir)*-k,wz=Math.cos(W.dir)*k;let up=0;
  if(W.speed>.5){const n=this.land.normal(x,z,this.n);up=clamp(-(wx*n[0]+wz*n[2])/Math.max(n[1],.3),-4,7)*Math.exp(-agl/320)*.9}
  for(const t of this.thermals){const r=Math.hypot(x-t.x,z-t.z)/t.r;if(r<2.2&&y<t.top)up+=t.w*(Math.exp(-r*r*1.2)*1.15-.12)*smooth(0,250,agl)*smooth(t.top,t.top-250,y)}
  const s=W.gust*(.4+.6*smooth(500,40,agl)),T=this.t;o[0]=wx+s*noise(T*.55,3.1)*1.6;o[1]=up+s*noise(T*.8,17.7);o[2]=wz+s*noise(T*.55,41.3)*1.6;return o}
 set(s){Object.assign(this.stick,s)}
 update(dt){this.acc=Math.min(this.acc+dt,.1);while(this.acc>=STEP){this.acc-=STEP;if(!this.dead)this.step(STEP)}}
 step(dt){const d=this.def,{p,v,w,R,stick:s}=this;this.t+=dt;this.matrix();
  const A=this._a||(this._a=[0,0,0]);if(!(this._k=(this._k||0)+1&7)||this._k===1)this.airAt(p.x,p.y,p.z,A);this.lift=A[1];
  const ax=v.x-A[0],ay=v.y-A[1],az=v.z-A[2];const u=-(R[2]*ax+R[5]*ay+R[8]*az),r=R[0]*ax+R[3]*ay+R[6]*az,up=R[1]*ax+R[4]*ay+R[7]*az;
  const V=Math.max(Math.hypot(u,r,up),.5),rho=this.rho(p.y),Q=.5*rho*V*V,qS=Q*d.S;this.speed=V;this.ias=V*Math.sqrt(rho/1.225);this.vs=v.y;const real=this.real&&!this.assist,m=real?this.mass:d.mass;
  const al=this.alpha=Math.atan2(-up,Math.max(u,.01)*(u<0?-1:1)),be=this.beta=Math.asin(clamp(r/V,-1,1));
  // moving parts take time
  if(real)this.limits(dt);if(this.jam!=='flaps')this.flapPos+=clamp(this.flap-this.flapPos,-dt*.45,dt*.45);if(this.jam!=='gear')this.gearPos=clamp(this.gearPos+(this.gearDown?1:-1)*dt/3.2,0,1);
  const spool=d.engine==='jet'?.55:2.2,want=this.failed?0:this.throttle;this.rpm+=clamp(want-this.rpm,-dt*spool,dt*spool);
  const agl=p.y-this.land.surface(p.x,p.z),ge=1-.55*smooth(d.b*.9,d.b*.06,agl);
  // ---- lift and drag
  const fl=this.lerpT(d.flap,this.flapPos),fd=this.lerpT(d.flapDrag,this.flapPos),flapStall=fl>0?fl*.05:0,lim=d.stall-flapStall;
  const st=this.stalled=smooth(lim-.02,lim+.1,al)+smooth(-lim*.85+.02,-lim*.85-.1,al),lin=d.CL0+fl+d.CLa*al,plate=1.05*Math.sin(2*al);
  const CL=lerp(lin,plate,st),AR=d.b*d.b/d.S;let CD=d.CD0+fd+(d.fixed?0:.02*this.gearPos)+CL*CL/(Math.PI*AR*d.e)*ge+st*1.7*Math.sin(al)**2+Math.abs(be)*be*0+.5*be*be;
  if(d.engine==='jet'&&s.brake&&!this.ground)CD+=.055; // air brakes
  const mach=V/335;if(mach>.82)CD+=smooth(.82,1.08,mach)*.028;
  const L=qS*CL,D=qS*CD,Y=-qS*.55*be;
  // ---- thrust
  let T=0;if(d.engine==='prop'){T=Math.min(d.static*(1-V/(d.vne*2.6)),d.power*.82/V)*this.rpm**1.35*Math.min(1,rho/1.225+.05)*(real?this.power:1);if(this.rpm<.06)T-=qS*.012}
  else if(d.engine==='jet'){const ab=d.burner?smooth(.9,.96,this.rpm):0,x=d.burner?Math.min(1,this.rpm/.9):this.rpm;T=lerp(d.thrust*(.03+.97*x**1.6),d.burner||0,ab)*Math.pow(rho/1.225,.7)*(1-.25*Math.min(V/300,1))}
  if(this.assist&&T>0)T*=1-smooth(d.vne*.94,d.vne*1.02,V)*.97; // flight help eases the power off at the speed limit
  if(this.failed)T=d.engine==='prop'?-qS*.01:0;this.thrust=T;
  // ---- pilot inputs, or flight help
  this.control(dt,V,qS,al,be,lim,fl);
  const ph=w[0]*d.c/(2*V),bump=this.wind.gust&&!this.ground?this.wind.gust*(.4+.6*smooth(500,40,agl))*noise(this.t*.9,63.7)*4/V:0,pr=-w[2]*d.b/(2*V)+bump,yr=-w[1]*d.b/(2*V);
  const Cm=-.95*(al-this.elev)-(d.engine==='jet'?20:16)*ph-st*.08*Math.sign(al);
  const Cl=(-.075*be+.09*yr*Math.min(1,Math.abs(CL)))*(1-st)-(.46-.62*st)*pr+this.ail*(1-.55*st)+.012*this.rud*.5+(st>.3?.028*st*(noise(this.t*.6,8.8)*1.4+Math.sign(be)*.4):0);
  const Cn=.085*be*(1-.45*st)-.15*yr+.05*this.rud-.07*this.ail*Math.max(CL,0)*.5;
  let Mx=qS*d.c*Cm,My=-qS*d.b*Cn,Mz=-qS*d.b*Cl;
  // ---- the propeller twists the plane left and swings the nose left. Its wash also makes the tail bite at low speed
  if(real&&d.engine==='prop'&&T>0){const rad=d.id==='kestrel'?1.6:.97,wash=.35*T/(Math.PI*rad*rad),k=wash*d.S*d.b;Mz+=d.power/(d.id==='kestrel'?150:283)*this.rpm;My+=T*d.b*(.042+.05*clamp(al,0,.25));My-=k*(.05*this.rud);Mx-=-wash*d.S*d.c*.22*this.elev}
  // ---- a wing that lets go first drops, and keeps the plane turning
  if(real&&st>.25&&!this.ground)Mz-=qS*d.b*.02*st*Math.sign(this.rud*2-w[1]*2+be*2+noise(this.t*.3,5.5)*.4)
  // ---- forces in body axes: lift is square to the airflow
  const ca=Math.cos(al),sa=Math.sin(al);let Fx=Y,Fy=L*ca+D*sa,Fz=-(T+L*sa-D*ca);this.load+=((Fy/(m*G))-this.load)*Math.min(1,dt*12);
  let X=R[0]*Fx+R[1]*Fy+R[2]*Fz,Yy=R[3]*Fx+R[4]*Fy+R[5]*Fz-m*G,Z=R[6]*Fx+R[7]*Fy+R[8]*Fz;
  // ---- wheels
  this.ground=false;if(agl<d.gear.h*2.2+3){for(let i=0;i<3;i++){const o=this.wheels[i],c=this.ks[i],gx=R[0]*o.x+R[1]*o.y+R[2]*o.z,gy=R[3]*o.x+R[4]*o.y+R[5]*o.z,gz=R[6]*o.x+R[7]*o.y+R[8]*o.z,h=this.land.height(p.x+gx,p.z+gz),dep=h-(p.y+gy);o.n=0;if(dep<=0||this.gearPos<.98)continue;
    const wx=R[0]*w[0]+R[1]*w[1]+R[2]*w[2],wy=R[3]*w[0]+R[4]*w[1]+R[5]*w[2],wz=R[6]*w[0]+R[7]*w[1]+R[8]*w[2],px=v.x+wy*gz-wz*gy,py=v.y+wz*gx-wx*gz,pz=v.z+wx*gy-wy*gx;
    if(h<-.2)return this.crash('Ditched in the water');if(!this.touch||this.t-this.touch.t>2&&this.air>1)this.touch={t:this.t,sink:-v.y,x:p.x,z:p.z,bank:this.bank,speed:V};this.ground=true;
    if(-py>(d.engine==='jet'?5.5:5))return this.crash('Hit the runway too hard');
    const N=Math.max(0,c.k*dep-c.c*py);o.n=N;const steer=o.steer?(this.rud+(this.assist?s.roll:0))*.5/(1+V*.07)*(d.gear.tail?-1:1):0,cs=Math.cos(steer),sn=Math.sin(steer);
    let fx=-R[2]*cs+R[0]*sn,fz=-R[8]*cs+R[6]*sn;const fl2=Math.hypot(fx,fz)||1;fx/=fl2;fz/=fl2;const rx=-fz,rz=fx,vf=px*fx+pz*fz,vr=px*rx+pz*rz,rough=this.land.onRunway(p.x,p.z,60)?1:3;
    const cc=c.c*2.4,Fr=-clamp(vr*cc,-N*.75,N*.75),br=(o.steer?0:Math.max(s.brake,this.park?1:0)*(d.gear.tail?.34:.5))+.018*rough,Ff=-clamp(vf*cc,-N*br,N*br);
    if(d.gear.tail&&!o.steer)My-=o.z*Fr*(this.assist?2:1); // main wheels ahead of the weight would swing a tailwheel plane round
    const qx=fx*Ff+rx*Fr,qz=fz*Ff+rz*Fr;X+=qx;Yy+=N;Z+=qz;const tx=gy*qz-gz*N,ty=gz*qx-gx*qz,tz=gx*N-gy*qx;Mx+=R[0]*tx+R[3]*ty+R[6]*tz;My+=R[1]*tx+R[4]*ty+R[7]*tz;Mz+=R[2]*tx+R[5]*ty+R[8]*tz}
   for(let i=0;i<this.hull.length;i++){const o=this.hull[i],gx=R[0]*o[0]+R[1]*o[1]+R[2]*o[2],gy=R[3]*o[0]+R[4]*o[1]+R[5]*o[2],gz=R[6]*o[0]+R[7]*o[1]+R[8]*o[2],h=this.land.height(p.x+gx,p.z+gz);
    if(p.y+gy<Math.max(h,0)-(this.gearPos>.98&&i>1?.12:0)){if(h<0)return this.crash('Ditched in the water');return this.crash(this.gearPos<.98&&!d.fixed&&v.y>-4&&Math.abs(this.bank)<.3?'Landed with the wheels up':i<2?'A wingtip hit the ground':'Flew into the ground')}}}
  // on the wheels: keep the nose following the path. A real tailwheel plane is unstable here, so without help this is weak
  if(this.ground&&V>3){const k=this.assist?1:.35,slip=Math.asin(clamp((R[0]*v.x+R[6]*v.z)/Math.max(Math.hypot(v.x,v.z),1),-1,1));My-=this.Iy*k*(slip*Math.min(V*.25,6)+w[1]*2.2)}
  this.air=this.ground?0:this.air+dt;
  if(this._k%6===0&&this.land.boxes.size&&this.land.hitBox(p.x,p.y,p.z,Math.min(d.b*.25,3)))return this.crash('Flew into a building');
  if((real?this.ias:V)>d.vne*1.18&&!this.assist&&d.id!=='talon')return this.crash('Broke up from too much speed');
  // ---- move
  v.x+=X/m*dt;v.y+=Yy/m*dt;v.z+=Z/m*dt;p.x+=v.x*dt;p.y+=v.y*dt;p.z+=v.z*dt;
  const{Ix,Iy,Iz}=this;w[0]+=(Mx-(Iz-Iy)*w[1]*w[2])/Ix*dt;w[1]+=(My-(Ix-Iz)*w[2]*w[0])/Iy*dt;w[2]+=(Mz-(Iy-Ix)*w[0]*w[1])/Iz*dt;
  for(let i=0;i<3;i++)w[i]=clamp(w[i],-9,9);
  const[a,b,c,e]=this.q,h=dt/2;this.q=[a+h*(w[0]*e+w[2]*b-w[1]*c),b+h*(w[1]*e+w[0]*c-w[2]*a),c+h*(w[2]*e+w[1]*a-w[0]*b),e-h*(w[0]*a+w[1]*b+w[2]*c)];const l=Math.hypot(...this.q);for(let i=0;i<4;i++)this.q[i]/=l;
  if(!Number.isFinite(p.x+p.y+p.z))this.crash('Lost control')}
 // Turns the stick into surface positions. elev is the angle of attack the tail is asking for.
 control(dt,V,qS,al,be,lim,fl){const d=this.def,s=this.stick,w=this.w,m=d.mass,rate=dt*5;
  const aG=g=>(g*m*G/Math.max(qS,1)-d.CL0-fl)/d.CLa,top=Math.min(aG(d.gMax*1.1),lim*(this.assist?.9:1.3)),bot=Math.max(aG(d.gMin*1.1),-lim*.8);let E,Ai,Ru;
  const cap=Math.min(d.roll,d.pmax*d.b/(2*V)*.46);
  if(!this.assist){E=this.trim+(s.pitch>0?s.pitch*Math.max(top-this.trim,.02):s.pitch*Math.max(this.trim-bot,.02));Ai=s.roll*cap;Ru=s.yaw+this.rtrim+(this.real&&d.engine==='jet'&&!this.ground?clamp(be*3,-.4,.4):0)}
  else{ // ---- flight help: hold the path when the stick is centred, level the wings, keep the turn tidy, avoid the stall
   const cb=Math.cos(this.bank),gam=Math.atan2(this.v.y,Math.hypot(this.v.x,this.v.z)),over=Math.abs(this.bank)>1.35;
   if(Math.abs(s.pitch)>.04||this.ground||over){this.hold=gam;this.holding=false}else if(!this.holding){this.hold=gam;this.holding=true;this.holdV=Math.max(this.speed,d.app*1.15)}
   // no engine: hold the speed instead. Too slow: ease the nose down
   if(this.holding){if(this.failed||d.engine==='none')this.hold+=(clamp((V-this.holdV)*.012-.04-(this.vs/V+.04)*0,-.35,.12)-this.hold)*Math.min(1,dt*.8);else if(V<d.app*1.02&&!this.gearDown)this.hold+=(-.1-this.hold)*dt*.6}
   let base=Math.cos(this.pitch)*(over?cb:1/Math.max(cb,.35));base+=clamp((this.hold-gam)*V*.16,-.6,.6)*(over?0:1);
   const nTop=Math.min(d.gMax,(d.CL0+fl+d.CLa*lim*.88)*qS/(m*G)),nBot=d.gMin*.8,n=s.pitch>0?lerp(Math.min(base,nTop),nTop,s.pitch**1.4*(d.gMax>5?.85:1)):lerp(base,nBot,(-s.pitch)**1.4);
   // ease off before a zoom climb runs out of speed. Planes that cannot loop also get a steepest climb
   const tired=cb>0?Math.max(smooth(d.app*1.12,d.app*.85,V)*smooth(.12,.45,gam),d.loop?0:smooth(.1,.38,gam+w[0]*.45)):0;let ac=clamp(aG(lerp(n,0,tired)),bot,top);if(this.ground)ac=s.pitch>0?s.pitch*Math.min(lim*.75,.2):0;
   const qc=G/V*(n-Math.cos(this.pitch)*cb);const damp=(d.engine==='jet'?20:16)*w[0]*d.c/(2*V)/.95;const kq=clamp(1.7/Math.sqrt(.95*qS*d.c/this.Ix),.18,1.4);E=Math.min(ac+clamp((qc-w[0])*kq+damp,-.3,.3),lim*.9+Math.max(damp,0)-Math.max(0,al-lim*.85)*2);
   let pc=s.roll*d.pmax*Math.min(1,.45+V/d.cruise*.55);if(Math.abs(s.roll)<.05&&!this.ground)pc=Math.abs(this.bank)<1.2?clamp(-this.bank*1.6,-d.pmax*.45,d.pmax*.45):0;
   if(this.ground)pc=clamp(-this.bank*2,-.5,.5);const k=(pc+w[2]);Ai=clamp((pc*.46+k*2.2)*d.b/(2*V),-cap,cap);
   Ru=clamp(s.yaw+(this.ground?0:be*3+w[1]*0),-1,1)}
  E=clamp(E,-.6,.62);this.elev+=clamp(E-this.elev,-rate*.5,rate*.5);this.ail+=clamp(Ai-this.ail,-rate*d.roll*2,rate*d.roll*2);this.rud+=clamp(Ru-this.rud,-rate,rate)}
 // too fast for the flaps or the wheels: a warning first, then they jam where they are
 limits(dt){const d=this.def,f=!d.airbrake&&this.flapPos>.1&&this.ias>this.vfe,g=!d.fixed&&this.gearPos>.02&&this.ias>this.vle;this.fast=f?'flaps':g?'gear':'';this.over=f||g?this.over+dt:Math.max(0,this.over-dt*.5);if(this.over>5&&!this.jam)this.jam=this.fast}
 get vfe(){return this.def.app*1.75} get vle(){return this.def.app*2.1}
 crash(why){this.dead=why;return why}
}
