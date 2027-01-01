// The Rustlings: runaway cleaning robots, their flying mops, the getaway van and Baron Rattle.
import * as T3 from '../vendor/three.min.js';
import {clamp,lerp,turn,road,N,P,ROAD} from './city.js';
import {Body,POSE,robot,robotMat} from './body.js';
import {join} from './build.js';
const KIND={tin:{hp:4,speed:4.6,reach:1.9,scale:1,dmg:1,pay:5,wind:.75},brute:{hp:11,speed:3.4,reach:2.9,scale:1.45,dmg:1,pay:15,wind:.9},boss:{hp:48,speed:4,reach:8,scale:3.1,dmg:1,pay:150,wind:1.25},buzz:{hp:3,speed:6,reach:16,dmg:1,pay:8,wind:.9},van:{hp:6,speed:15,pay:30}};
export class Foes{
 constructor(scene,city,traffic,vanMat,fx){Object.assign(this,{scene,city,traffic,vanMat,fx});this.list=[];this.shots=[];this.geo={};
  this.drone=join([[new T3.SphereGeometry(.42,18,12).scale(1,.62,1),0x6fa8a0],[new T3.TorusGeometry(.43,.04,8,24).rotateX(Math.PI/2),0xc98a3c],[new T3.SphereGeometry(.16,12,10).translate(0,-.03,.33),0xff8a30],...[0,1,2,3].flatMap(i=>{const a=i*Math.PI/2+.785,x=Math.sin(a)*.72,z=Math.cos(a)*.72;return[[new T3.CylinderGeometry(.04,.04,.7,6).rotateX(Math.PI/2).rotateY(a).translate(x*.6,.08,z*.6),0x35393f],[new T3.TorusGeometry(.27,.03,6,18).rotateX(Math.PI/2).translate(x,.14,z),0x35393f]]}),...Array.from({length:9},(_,i)=>{const a=i/9*6.28;return[new T3.CylinderGeometry(.05,.03,.5,5).translate(Math.sin(a)*.17,-.45,Math.cos(a)*.17),0xf0e6cc]})]);
  this.rotor=new T3.BoxGeometry(.5,.015,.05);this.shotG=new T3.SphereGeometry(.2,12,8);this.shotM=new T3.MeshBasicMaterial({color:0xffb43a})}
 add(kind,x,z,y){const k=KIND[kind],f={kind,...k,max:k.hp,p:{x,y:y??this.city.floor(x,z,3),z},v:{x:0,y:0,z:0},face:Math.random()*6,s:'go',t:.6+Math.random(),h:Math.random()*6,tall:(k.scale||.6)*1.8};
  if(kind==='van'){const m=new T3.Mesh(this.traffic.geo.getaway,this.vanMat);m.castShadow=true;f.root=m;f.tall=2.3;f.d=0;f.i=Math.round(x/P+N/2);f.j=Math.round(z/P+N/2);f.goal=null}
  else if(kind==='buzz'){const g=f.root=new T3.Group,m=new T3.Mesh(this.drone,f.mat=new T3.MeshStandardMaterial({vertexColors:true,roughness:.35,metalness:.4,emissive:0xffa040,emissiveIntensity:0}));m.castShadow=true;g.add(m);f.rot=[0,1,2,3].map(i=>{const a=i*Math.PI/2+.785,r=new T3.Mesh(this.rotor,this.shotM);r.position.set(Math.sin(a)*.72,.16,Math.cos(a)*.72);g.add(r);return r});f.p.y=y??9;f.base=f.p.y}
  else{f.mat=robotMat();f.body=new Body(this.geo[kind]??=robot(kind),f.mat,k.scale);f.root=f.body.root}
  this.scene.add(f.root);this.list.push(f);this.fx.ring(f.p.x,f.p.y+1,f.p.z,[1,.8,.4],14);return f}
 clear(){for(const f of this.list)this.scene.remove(f.root);for(const s of this.shots)this.scene.remove(s.m);this.list=[];this.shots=[]}
 get alive(){return this.list.filter(f=>f.hp>0)}
 // what a punch would go for
 target(p,dx,dz,r=13){let b=null,bs=r;for(const f of this.list){if(f.hp<=0)continue;const x=f.p.x-p.x,y=f.p.y-p.y,z=f.p.z-p.z,d=Math.hypot(x,y,z)-(f.kind==='boss'?2:f.kind==='van'?2:0),w=(x*dx+z*dz)/(Math.hypot(x,z)||1),s=d*(1.25-w*.35);if(d<r*1.25&&s<bs){bs=s;b=f}}return b}
 hurt(f,n,x,z,big){if(f.hp<=0)return;f.hp-=n;f.flash=1;const l=Math.hypot(x,z)||1,k=f.kind==='boss'?.12:f.kind==='brute'?.5:1,o=(big?15:5)*k;if(f.kind!=='van'){f.v.x=x/l*o;f.v.z=z/l*o;if(big&&k===1)f.v.y=7;if(f.kind!=='boss'||f.s!=='wind'){f.s='stun';f.t=f.kind==='boss'?.25:big?1:.55}}else f.slow=1;
  this.fx.bolts(f.p.x,f.p.y+f.tall*.6,f.p.z,f.hp<=0?26:8);if(f.hp<=0){f.hp=0;f.s='dead';f.t=f.kind==='van'?9:2;this.fx.ring(f.p.x,f.p.y+1,f.p.z,[1,.75,.3],24);this.onDown?.(f)}else if(f.kind==='boss'&&Math.floor((f.hp+n)/12)>Math.floor(f.hp/12)&&this.alive.length<5){for(const s of[-1,1])this.add('tin',f.p.x+s*5,f.p.z+4)}}
 step(dt,hero,hit){const H=hero.p,A=this.alive;let turnTaken=A.some(f=>f.s==='wind');
  for(const f of this.list){const{p,v}=f;f.t-=dt;f.flash=Math.max(0,(f.flash||0)-dt*5);const dx=H.x-p.x,dz=H.z-p.z,d=Math.hypot(dx,dz)||1,dy=H.y-p.y;
   if(f.kind==='van'){this.van(f,dt,hero);continue}
   if(f.kind==='buzz'){for(const r of f.rot)r.rotation.y+=dt*40;f.mat.emissiveIntensity=f.flash+(f.s==='wind'?.4:0);if(f.s==='dead'){v.y-=20*dt;p.x+=v.x*dt;p.y+=v.y*dt;p.z+=v.z*dt;f.root.rotation.x+=dt*9;if(p.y<this.city.floor(p.x,p.z,p.y)+.3&&f.t>0){this.fx.bolts(p.x,p.y+.3,p.z,14);f.t=0}}
    else{f.h+=dt;const want=d>11?1:d<7?-1:0,k=Math.min(1,dt*2);v.x=lerp(v.x,dx/d*want*f.speed-dz/d*2.2,k);v.z=lerp(v.z,dz/d*want*f.speed+dx/d*2.2,k);if(d>45){v.x=lerp(v.x,0,k*3);v.z=lerp(v.z,0,k*3)}const y=clamp(H.y+3,f.base-3,f.base+7)+Math.sin(f.h*2)*.6;v.y=lerp(v.y,clamp(y-p.y,-4,4),k*2);p.x+=v.x*dt;p.y+=v.y*dt;p.z+=v.z*dt;this.city.push(p,.9,.8);f.face+=turn(Math.atan2(dx,dz)-f.face)*Math.min(1,dt*5);
     if(f.s==='go'&&f.t<0&&d<22&&!turnTaken){f.s='wind';f.t=f.wind;turnTaken=true}else if(f.s==='wind'&&f.t<0){f.s='go';f.t=2+Math.random()*2;const l=Math.hypot(dx,dy+1,dz)||1,m=new T3.Mesh(this.shotG,this.shotM);m.position.set(p.x,p.y-.1,p.z);this.scene.add(m);this.shots.push({m,v:[dx/l*13,(dy+1)/l*13,dz/l*13],t:3});this.fx.sound('pew')}else if(f.s==='stun'&&f.t<0)f.s='go'}
    f.root.position.set(p.x,p.y,p.z);f.root.rotation.y=f.face;if(f.s!=='dead')f.root.rotation.x=clamp((v.x*Math.sin(f.face)+v.z*Math.cos(f.face))*.05,-.3,.3);continue}
   const b=f.body,R=f.reach;let pose;f.mat.flash.value=Math.max(f.flash,f.s==='wind'?.25+.25*Math.sin(f.t*26):0);
   if(f.s==='go'){const near=f.kind==='boss'?5:R*.85;f.face+=turn(Math.atan2(dx,dz)-f.face)*Math.min(1,dt*6);let sp=d>near&&d<70?f.speed:0;if(sp&&turnTaken&&d<5+(f.h0??=Math.random()*3)&&f.kind!=='boss')sp=0;const k=Math.min(1,dt*6);v.x=lerp(v.x,dx/d*sp,k);v.z=lerp(v.z,dz/d*sp,k);f.h+=Math.hypot(v.x,v.z)*dt*2/f.scale;const m=Math.hypot(v.x,v.z);pose=m>.6?POSE.run(f.h,.3):POSE.guard(f.h+f.t);
    if(f.t<0&&d<R&&Math.abs(dy)<3.5&&(!turnTaken||f.kind==='boss')){f.s='wind';f.t=f.wind;turnTaken=true;this.fx.warn(f)}}
   else if(f.s==='wind'){v.x*=.9;v.z*=.9;pose=POSE.wind();if(f.t>f.wind*.35)f.face+=turn(Math.atan2(dx,dz)-f.face)*Math.min(1,dt*6);if(f.t<0){f.s='hit';f.t=.5;if(f.kind==='boss'){this.fx.shock(p.x+Math.sin(f.face)*3,p.y,p.z+Math.cos(f.face)*3,9);if(Math.hypot(H.x-p.x-Math.sin(f.face)*3,H.z-p.z-Math.cos(f.face)*3)<8.5&&dy<1.1)hit(f.dmg,dx,dz)}else{const a=Math.abs(turn(Math.atan2(dx,dz)-f.face));if(d<R+.5&&a<1&&Math.abs(dy)<2)hit(f.dmg,dx,dz)}}}
   else if(f.s==='hit'){v.x*=.9;v.z*=.9;pose=POSE.slam();if(f.t<0){f.s='go';f.t=f.kind==='boss'?1.5:.9+Math.random()*1.3}}
   else if(f.s==='stun'){pose=POSE.ow();v.x*=1-dt*3;v.z*=1-dt*3;if(f.t<0){f.s='go';f.t=.5}}
   else{pose=POSE.dead();v.x*=1-dt*3;v.z*=1-dt*3}
   for(const o of A)if(o!==f&&o.body&&f.s!=='dead'){const x=p.x-o.p.x,z=p.z-o.p.z,q=Math.hypot(x,z)||1,m=.6*(f.scale+o.scale);if(q<m){p.x+=x/q*(m-q)*.3;p.z+=z/q*(m-q)*.3}}
   v.y-=24*dt;p.x+=v.x*dt;p.y+=v.y*dt;p.z+=v.z*dt;const w=this.city.push(p,.5*f.scale,f.tall);if(w&&f.s==='go'&&w.b.y1-p.y<2&&v.y<=0)v.y=9;const g=this.city.floor(p.x,p.z,p.y+.2);if(p.y<g){p.y=Math.max(g,-.5);v.y=0}
   b.pose(pose,dt,f.s==='hit'?30:12);f.root.position.set(p.x,p.y,p.z);f.root.rotation.y=f.face;if(f.s==='dead'&&f.t<.6)f.root.scale.setScalar(f.scale*Math.max(.01,f.t/.6))}
  this.list=this.list.filter(f=>{if(f.s==='dead'&&f.t<=0){this.scene.remove(f.root);return false}return true});
  this.shots=this.shots.filter(s=>{const q=s.m.position;q.x+=s.v[0]*dt;q.y+=s.v[1]*dt;q.z+=s.v[2]*dt;s.t-=dt;this.fx.trail(q);const near=Math.hypot(q.x-H.x,q.y-H.y-1,q.z-H.z)<.95;if(near)hit(1,s.v[0],s.v[2]);if(near||s.t<0||q.y<this.city.base(q.x,q.z)||this.city.near(q.x,q.z,.1,this.tmp??=[]).some(b=>q.y<b.y1&&q.y>b.y0)){this.fx.bolts(q.x,q.y,q.z,5);this.scene.remove(s.m);return false}return true})}
 van(f,dt,hero){const p=f.p;if(f.s==='dead'){f.sp=Math.max(0,(f.sp||0)-20*dt);if(Math.random()<dt*20)this.fx.smoke(p.x,1.6,p.z)}else{f.slow=Math.max(0,(f.slow||0)-dt*.8);const far=Math.hypot(hero.p.x-p.x,hero.p.z-p.z);f.sp=lerp(f.sp||0,f.speed*(1-f.slow*.65)*(far>55?.45:1),Math.min(1,dt*2));if(Math.random()<dt*3*(f.max-f.hp))this.fx.smoke(p.x,1.8,p.z)}
  if(!f.goal){const o=[[0,1],[1,0],[0,-1],[-1,0]].map(([a,b],d)=>({i:f.i+a,j:f.j+b,d})).filter(o=>o.i>0&&o.i<N&&o.j>0&&o.j<N&&(f.last==null||(o.d+2)%4!==f.last)),n=o[Math.random()*o.length|0];f.goal=n;f.last=n.d;f.i=n.i;f.j=n.j}
  const tx=road(f.goal.i),tz=road(f.goal.j),dx=tx-p.x,dz=tz-p.z,d=Math.hypot(dx,dz);f.face+=turn(Math.atan2(dx,dz)-f.face)*Math.min(1,dt*4);p.x+=dx/d*f.sp*dt;p.z+=dz/d*f.sp*dt;p.y=0;if(d<5)f.goal=null;f.root.position.set(p.x,Math.abs(Math.sin(performance.now()/90))*.03*(f.sp>2),p.z);f.root.rotation.y=f.face}
}
