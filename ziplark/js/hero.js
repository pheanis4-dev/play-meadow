// How Ziplark moves: run, jump, swing on the line, climb, zip and splash. No graphics here.
import {clamp,lerp,turn,road,SHORE,SEA,N,P,ROAD} from './city.js';
const G=24,TALL=1.85,RAD=.45;
export class Hero{
 constructor(city){this.c=city;this.p={x:0,y:.2,z:34};this.v={x:0,y:0,z:0};this.face=Math.PI;this.mode='ground';this.ev=[];this.up={swing:0,jump:0};this.t=0;this.air=0;this.flip=0;this.flips=0;this.wait=0;this.safe={x:0,z:34};this.lock=0;this.wall=null;this.rope=null}
 say(e,d){this.ev.push([e,d])}
 get speed(){return Math.hypot(this.v.x,this.v.z)}
 put(x,y,z){Object.assign(this.p,{x,y,z});Object.assign(this.v,{x:0,y:0,z:0});this.mode='air';this.rope=this.wall=null}
 // Find something tall, ahead, to throw the line at
 anchor(dx,dz){const{p,c}=this,tx=p.x+dx*20,ty=p.y+27,tz=p.z+dz*20;let best=null,bs=55;
  for(const b of c.near(p.x+dx*14,p.z+dz*14,58,this.tmp??=[])){if(b.y1<p.y+8||b.prop)continue;const q={x:clamp(tx,b.x0,b.x1),y:clamp(ty,Math.max(b.y0,p.y+8),b.y1-.2),z:clamp(tz,b.z0,b.z1)};
   const ahead=(q.x-p.x)*dx+(q.z-p.z)*dz;if(ahead<1)continue;const sd=Math.sign((q.x-p.x)*dz-(q.z-p.z)*dx),s=Math.hypot(q.x-tx,(q.y-ty)*.8,q.z-tz)+(sd===this.side?9:0);if(s<bs){bs=s;best=q}}
  return best}
 attach(dx,dz){const{p,v}=this,q=this.anchor(dx,dz);if(!q)return false;
  // The line is drawn to the real wall, but the swing stays mostly over the street so nobody is dragged sideways
  this.side=Math.sign((q.x-p.x)*dz-(q.z-p.z)*dx);const ax=q.x-p.x,az=q.z-p.z,al=ax*dx+az*dz,sx=ax-al*dx,sz=az-al*dz,A={x:p.x+al*dx+sx*.05,y:q.y,z:p.z+al*dz+sz*.05},low=this.c.floor(p.x,p.z,p.y)+2.6;
  const L=Math.min(Math.hypot(A.x-p.x,A.y-p.y,A.z-p.z)*.96,A.y-low);if(L<5)return false;
  this.rope={q,A,L,t:0};this.mode='swing';if(v.y>6)v.y=6;const s=this.speed,w=Math.max(s,13);v.x=lerp(v.x,dx*w,.7);v.z=lerp(v.z,dz*w,.7);this.say('rope');return true}
 release(boost){const{v}=this;this.rope=null;this.mode='air';this.air=0;this.wait=.32;if(boost){const s=this.speed||1;v.x+=v.x/s*3;v.z+=v.z/s*3;v.y=Math.max(v.y,0)*.9+5.5;this.flip=1;this.flips=(this.flips+1)%3;this.say('fly')}}
 zipTo(q){const t=Math.hypot(q.x-this.p.x,q.y-this.p.y,q.z-this.p.z);this.rope={q,zip:1,t:0,max:t/44+.25};this.mode='zip';this.say('zip')}
 // i: x,z = where the stick points in the world; jump = pressed now; rope = held
 step(dt,i){const{p,v,c}=this;this.t+=dt;this.wait-=dt;this.lock-=dt;this.flip=Math.max(0,this.flip-dt*1.7);const m=Math.min(1,Math.hypot(i.x,i.z)),sx=m>.1?i.x/Math.max(m,1e-6):0,sz=m>.1?i.z/Math.max(m,1e-6):0;
  const sp=this.speed;let dx=sp>4?v.x/sp:Math.sin(this.face),dz=sp>4?v.z/sp:Math.cos(this.face);
  if((this.mode==='swing'||this.mode==='air')&&sp>12)this.street(dt,dx,dz,sx,sz,m);
  if(this.mode==='ground'){const top=11.5,k=Math.min(1,dt*(m>.1?9:12));if(this.lock<0){v.x+=(sx*m*top-v.x)*k;v.z+=(sz*m*top-v.z)*k}v.y=0;
   if(m>.1&&this.lock<0)this.face+=turn(Math.atan2(sx,sz)-this.face)*Math.min(1,dt*13);
   const f=c.floor(p.x,p.z,p.y);if(p.y-f>.5){this.mode='air';this.air=0}else p.y=f;
   if(f>=0)this.safe={x:clamp(p.x,-SHORE+2,SHORE-2),z:clamp(p.z,-SHORE+2,SHORE-2)};
   if(i.jump){v.y=12.5+this.up.jump*2.2;p.y+=.05;this.mode='air';this.air=0;this.say('jump')}
   else if(i.rope&&this.wait<0){v.y=11;p.y+=.05;this.mode='air';this.air=0;this.wait=.22;this.say('jump')}}
  else if(this.mode==='air'){this.air+=dt;v.y-=G*dt*(v.y>0&&!i.hold?1.25:1);if(v.y<-46)v.y=-46;
   if(m>.1&&this.lock<0){const top=Math.max(12,sp),k=dt*22;v.x+=sx*m*k;v.z+=sz*m*k;const s=this.speed;if(s>top){v.x*=top/s;v.z*=top/s}}
   if(sp>3)this.face+=turn(Math.atan2(v.x,v.z)-this.face)*Math.min(1,dt*8);
   if(i.rope&&this.wait<0&&(v.y<1||this.fresh)){const ax=m>.1?lerp(dx,sx,.6):dx,az=m>.1?lerp(dz,sz,.6):dz,l=Math.hypot(ax,az)||1;if(!this.attach(ax/l,az/l)){this.wait=.08;if(this.fresh)this.say('none')}}
   if(i.rope&&this.wait<0)this.fresh=false;if(!i.rope)this.fresh=true}
  else if(this.mode==='swing'){const R=this.rope,A=R.A,max=33+this.up.swing*4;R.t+=dt;v.y-=G*dt;
   if(sp<max&&(p.x-A.x)*dx+(p.z-A.z)*dz<R.L*.4){v.x+=dx*11*dt;v.z+=dz*11*dt}
   if(m>.1){const w=clamp(turn(Math.atan2(sx,sz)-Math.atan2(dx,dz)),-1,1)*1.7*dt,C=Math.cos(w),S=Math.sin(w),rot=(o,a,b)=>{const x=o[a],z=o[b];o[a]=x*C+z*S;o[b]=z*C-x*S};rot(v,'x','z');const o={x:A.x-p.x,z:A.z-p.z};rot(o,'x','z');A.x=p.x+o.x;A.z=p.z+o.z}
   const ox=p.x-A.x,oy=p.y-A.y,oz=p.z-A.z,d=Math.hypot(ox,oy,oz)||1;if(d>R.L){const nx=ox/d,ny=oy/d,nz=oz/d,o=v.x*nx+v.y*ny+v.z*nz;if(o>0){const s0=Math.hypot(v.x,v.y,v.z);v.x-=o*nx;v.y-=o*ny;v.z-=o*nz;const s1=Math.hypot(v.x,v.y,v.z)||1,k=Math.min(1.25,lerp(1,s0/s1,.8));v.x*=k;v.y*=k;v.z*=k}const e=(d-R.L)*Math.min(1,dt*14);p.x-=nx*e;p.y-=ny*e;p.z-=nz*e}
   this.face+=turn(Math.atan2(v.x,v.z)-this.face)*Math.min(1,dt*9);
   const gone=(ox*dx+oz*dz)/R.L;if(gone>.72||gone>.15&&v.y<0&&R.t>.5)this.release(true);else if(!i.rope)this.release(v.y>-2);else if(i.jump)this.release(true)}
  else if(this.mode==='zip'){const R=this.rope,q=R.q;R.t+=dt;const ox=q.x-p.x,oy=q.y+.3-p.y,oz=q.z-p.z,d=Math.hypot(ox,oy,oz);v.x=ox/d*44;v.y=oy/d*44;v.z=oz/d*44;this.face+=turn(Math.atan2(ox,oz)-this.face)*Math.min(1,dt*14);
   if(d<1.6||R.t>R.max){const s=this.speed||1;v.x*=.2;v.z*=.2;v.y=6.5;if(d<3){p.x=q.x;p.z=q.z;p.y=Math.max(p.y,q.y+.1)}this.rope=null;this.mode='air';this.flip=1;this.wait=.3}}
  else if(this.mode==='wall'){const w=this.wall,into=-(sx*w.x+sz*w.z)*m,side=(sx*-w.z+sz*w.x)*m;v.x=-w.z*side*8-w.x*1.5;v.z=w.x*side*8-w.z*1.5;this.rush=Math.max(0,(this.rush||0)-dt*14);v.y=Math.max(this.rush,into*9);this.face+=turn(Math.atan2(-w.x,-w.z)-this.face)*Math.min(1,dt*14);
   if(i.jump||i.rope&&this.fresh){v.x=w.x*9+sx*4;v.z=w.z*9+sz*4;v.y=11+this.up.jump;this.mode='air';this.air=0;this.wall=null;this.wait=.3;this.lock=.25;this.face=Math.atan2(v.x,v.z);this.fresh=false;this.say('jump')}else if(!i.rope)this.fresh=true;
   if(this.mode==='wall'&&p.y>w.b.y1-.7){v.x=-w.x*6;v.z=-w.z*6;v.y=7.5;p.y=Math.max(p.y,w.b.y1-.4);this.mode='air';this.lock=.2;this.wall=null;this.flip=1}
   if(this.mode==='wall'&&p.y<=c.base(p.x,p.z)+.02&&into<=0){this.mode='ground';this.wall=null}}
  p.x+=v.x*dt;p.y+=v.y*dt;p.z+=v.z*dt;
  if(this.mode!=='zip'||this.rope.t>.15){const h=c.push(p,RAD,TALL);if(h){const hard=-(v.x*h.x+v.z*h.z),d=Math.max(0,hard);v.x+=h.x*d;v.z+=h.z*d;
    if(this.mode==='zip'&&p.y<this.rope.q.y-.5){p.y+=14*dt}
    else if(h.b.y1-p.y>1.2&&this.mode!=='wall'&&(this.mode!=='ground'||m>.5&&hard>2)&&hard>1&&this.lock<0){this.rush=clamp(hard*.7+Math.max(0,v.y)*.5,0,20);if(this.rope)this.rope=null;this.mode='wall';this.wall=h;this.fresh=false;this.say('cling')}
    else if(this.mode==='wall')this.wall=h}
   else if(this.mode==='wall'){const w=this.wall;p.x-=w.x*.3;p.z-=w.z*.3;if(!c.push(p,RAD,TALL)){this.mode='air';this.wall=null;this.wait=.1}}}
  const f=c.floor(p.x,p.z,p.y-Math.min(0,v.y*dt));
  if(p.y<=f&&this.mode!=='ground'){p.y=f;if(this.mode==='air'||this.mode==='zip'){this.say('land',-v.y);this.mode='ground';this.rope=null;v.y=0}else if(this.mode==='swing'){v.y=Math.max(v.y,2)}else if(v.y<0)v.y=0}
  if(p.y<SEA-.6&&this.mode!=='ground'||f<SEA&&this.mode==='ground'&&p.y<SEA+.5){this.say('splash',{x:p.x,z:p.z});this.put(this.safe.x,4,this.safe.z);this.v.y=6}
 }
 // Flying along a street with no hard steering: ease towards the middle of it
 street(dt,dx,dz,sx,sz,m){if(m>.1&&sx*dx+sz*dz<.86)return;const{p,v,rope}=this,ns=Math.abs(dz)>Math.abs(dx),a=ns?'x':'z',side=ns?dx:dz;if(Math.abs(side)>.34)return;const r=road(Math.round(p[a]/P+N/2)),o=r-p[a];if(Math.abs(o)>ROAD/2+3)return;const k=(clamp(o*.9,-5,5)-v[a])*Math.min(1,dt*1.6);v[a]+=k;if(rope?.A)rope.A[a]+=(p[a]+o*.3-rope.A[a])*Math.min(1,dt*2)}
 // the best roof edge near the middle of the view, for the zip button
 aim(o,d){let best=null,bs=.2;const p=this.p;for(const b of this.c.near(p.x+d.x*34,p.z+d.z*34,46,this.tmp2??=[])){if(b.prop||b.y1<p.y-25||b.y1>p.y+62)continue;
   for(const s of[14,26,40,58]){const q={x:clamp(o.x+d.x*s,b.x0+.7,b.x1-.7),y:b.y1,z:clamp(o.z+d.z*s,b.z0+.7,b.z1-.7)};
    // move to the edge that faces us
    if(p.x<b.x0)q.x=b.x0+.7;else if(p.x>b.x1)q.x=b.x1-.7;if(p.z<b.z0)q.z=b.z0+.7;else if(p.z>b.z1)q.z=b.z1-.7;
    const x=q.x-o.x,y=q.y-o.y,z=q.z-o.z,l=Math.hypot(x,y,z),far=Math.hypot(q.x-p.x,q.y-p.y,q.z-p.z);if(far<7||far>72)continue;const a=1-(x*d.x+y*d.y+z*d.z)/l;if(a<bs&&this.c.ray({x:p.x,y:p.y+1.4,z:p.z},{x:q.x,y:q.y+.5,z:q.z},-.05)>=.97){bs=a;best=q}}}return best}
}
