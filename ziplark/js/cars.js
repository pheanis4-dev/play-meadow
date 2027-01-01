// Cars: shapes built in code for traffic, a detailed sports car to drive, and how they all move.
import * as T3 from '../vendor/three.min.js';
import {N,P,BLOCK,ROAD,EDGE,clamp,lerp,turn,random,road} from './city.js';
import {join} from './build.js';
const V3=T3.Vector3;
// a skin stretched over rounded slices: [z, half width, bottom, top, corner]
function loft(S){const g=[],ix=[],K=16;S.forEach(([z,w,b,t,r=.16])=>{const cy=(b+t)/2,h=(t-b)/2;for(let i=0;i<K;i++){const a=(i+.5)/K*Math.PI*2,c=Math.cos(a),s=Math.sin(a),p=Math.pow(Math.abs(c)**4+Math.abs(s)**4,-.25);g.push(c*p*w*(s>0?1-r*.35*s:1),cy+s*p*h,z)}});for(let j=0;j<S.length-1;j++)for(let i=0;i<K;i++){const a=j*K+i,b=j*K+(i+1)%K;ix.push(a,b,a+K,b,b+K,a+K)}for(const[j,f]of[[0,1],[S.length-1,0]])for(let i=1;i<K-1;i++)f?ix.push(j*K,j*K+i+1,j*K+i):ix.push(j*K,j*K+i,j*K+i+1);
 const q=new T3.BufferGeometry();q.setAttribute('position',new T3.Float32BufferAttribute(g,3));q.setAttribute('uv',new T3.Float32BufferAttribute(new Float32Array(g.length/3*2),2));q.setIndex(ix);q.computeVertexNormals();return q}
const bx=(w,h,d,x,y,z)=>new T3.BoxGeometry(w,h,d).translate(x,y,z);
function shape(kind){const L=[],add=(g,c)=>L.push([g,c]),G=0x1a2a33,wh=(x,z,r=.34)=>{add(new T3.CylinderGeometry(r,r,.24,14).rotateZ(Math.PI/2).translate(x,r,z),0x17181a);add(new T3.CylinderGeometry(r*.6,r*.6,.26,10).rotateZ(Math.PI/2).translate(x,r,z),0xb9bec2)};
 if(kind==='van'||kind==='getaway'){add(loft([[-2.55,.9,.4,2.1],[-2.5,.98,.34,2.3],[1.1,.98,.34,2.3],[1.75,.96,.34,1.7],[2.45,.92,.36,1.15],[2.6,.84,.42,.95]]),0xffffff);add(loft([[.95,.99,1.35,2.05],[1.25,.985,1.3,2],[1.72,.97,1.25,1.66],[1.95,.9,1.22,1.4]]),G);add(bx(1.5,1.3,.05,0,1.35,-2.56),0xdddddd);for(const s of[-1,1]){wh(s*.86,1.65,.38);wh(s*.86,-1.6,.38)}}
 else{const suv=kind==='suv'?.18:0;add(loft([[-2.25,.78,.45,.82+suv],[-2.15,.9,.3,.95+suv],[-1.3,.94,.26,.98+suv],[.7,.94,.26,.95+suv],[1.6,.92,.27,.86+suv],[2.1,.86,.32,.74+suv],[2.25,.74,.4,.66+suv]]),0xffffff);
  const b=suv?-2:-1.75;add(loft([[b,.76,.9+suv,1+suv],[b+.45,.77,.9+suv,1.36+suv*1.6],[-.2,.78,.9+suv,1.44+suv*1.6],[.35,.77,.9+suv,1.4+suv*1.6],[1.05,.76,.88+suv,.96+suv]]),G);add(loft([[b+.4,.66,1.35+suv*1.6,1.4+suv*1.6],[-.2,.69,1.42+suv*1.6,1.48+suv*1.6],[.35,.66,1.38+suv*1.6,1.43+suv*1.6]]),0xffffff);
  for(const s of[-1,1])add(bx(.05,.5,.08,s*.765,1.15+suv,-.55),0xffffff);for(const s of[-1,1]){wh(s*.84,1.4,.34+suv*.2);wh(s*.84,-1.35,.34+suv*.2)}}
 for(const s of[-1,1]){const f=kind==='van'||kind==='getaway'?2.5:2.13,k=kind==='suv'?.14:f>2.3?.16:0;add(bx(.34,.13,.16,s*.62,.66+k,f),0xfffbe8);add(bx(.36,.12,.1,s*.62,.74+k,f>2.3?-2.55:-2.19),0xd02a20)}add(bx(1,.14,.1,0,.42,kind==='van'||kind==='getaway'?2.57:2.2),0x222629);
 if(kind==='patrol'){add(bx(1.9,.3,1.3,0,.72,-.2),0x1e8d86);add(bx(1,.08,.3,0,1.5,-.25),0x222222);add(bx(.4,.14,.28,-.28,1.58,-.25),0x37e0a0);add(bx(.4,.14,.28,.28,1.58,-.25),0xffb02e)}
 if(kind==='getaway'){add(bx(2,.16,3.4,0,1.15,-.8),0x2b2b2b);add(new T3.CylinderGeometry(.32,.26,.5,14).translate(0,2.55,-.6),0xb9c0c4);add(new T3.TorusGeometry(.3,.03,6,16,Math.PI).translate(0,2.78,-.6),0x333333)}
 return join(L)}
export const carMat=()=>new T3.MeshStandardMaterial({vertexColors:true,roughness:.24,metalness:.35,envMapIntensity:1.25});
const COLS=[0xf4f4f0,0x2b3138,0xc8ccd0,0x2f6fb0,0x3c8f6a,0xe9a62a,0xd9683c,0x7b8a96,0xf1d9a8,0x5d3f6a],DIR=[[0,1],[1,0],[0,-1],[-1,0]]; // 0 +z, 1 +x, 2 -z, 3 -x

export class Traffic{
 constructor(scene,count,mat){const r=this.r=random(31);this.cars=[];this.parked=[];this.kinds=['sedan','suv','van','patrol'];this.geo=Object.fromEntries([...this.kinds,'getaway'].map(k=>[k,shape(k)]));
  for(let i=0;i<count;i++){const d=r()*4|0,a=1+(r()*(N-1)|0),b=(r()*N|0);this.cars.push({kind:i%9===4?'patrol':i%5===3?'van':i%3===1?'suv':'sedan',col:i%9===4?0xffffff:COLS[r()*COLS.length|0],d,x:0,z:0,h:0,v:8,vmax:8+r()*4,wait:0,lane:a,s:(b+r()*.8-N/2)*P})}
  for(const c of this.cars)this.lay(c);
  const spot=[];for(let i=1;i<N;i++)for(let j=0;j<N;j++)for(const o of[-20,-13,-6,2,9,16])for(const s of[-1,1])for(const t of[0,1])if(r()<.15)spot.push({a:road(i)+s*7.8,b:road(j)+P/2+o,t,s});
  for(const q of spot)this.parked.push({kind:['sedan','suv','sedan','van'][r()*4|0],col:COLS[r()*COLS.length|0],x:q.t?q.b:q.a,z:q.t?q.a:q.b,h:(q.t?Math.PI/2:0)+(q.s>0?0:Math.PI)});
  const m=new T3.Matrix4,U=new V3(0,1,0),Q=new T3.Quaternion,one=new V3(1,1,1),c=new T3.Color;this.mesh={};for(const k of this.kinds){const own=this.cars.filter(a=>a.kind===k),pk=this.parked.filter(a=>a.kind===k),I=new T3.InstancedMesh(this.geo[k],mat,own.length);own.forEach((a,i)=>{a.i=i;I.setColorAt(i,c.set(a.col))});I.frustumCulled=false;I.castShadow=true;scene.add(I);this.mesh[k]=I;if(!pk.length)continue;
   for(const[sx,sz]of[[0,0],[0,1],[1,0],[1,1]]){const l=pk.filter(a=>a.x>0==!!sx&&a.z>0==!!sz);if(!l.length)continue;const J=new T3.InstancedMesh(this.geo[k],mat,l.length);l.forEach((a,i)=>{m.compose(new V3(a.x,0,a.z),Q.setFromAxisAngle(U,a.h),one);J.setMatrixAt(i,m);J.setColorAt(i,c.set(a.col))});J.castShadow=J.receiveShadow=true;J.computeBoundingSphere();scene.add(J)}}
  this.m=m;this.U=U;this.Q=Q;this.one=one}
 // drive on the right: lanes sit to the right of the centre line
 lay(c){const[dx,dz]=DIR[c.d],L=road(c.lane);if(dx){c.x=c.s;c.z=L+dx*3.1}else{c.z=c.s;c.x=L-dz*3.1}c.h=Math.atan2(dx,dz)}
 step(dt,block){for(const c of this.cars){const fx=Math.sin(c.h),fz=Math.cos(c.h);let stop=false;const see=(x,z,l)=>{const a=(x-c.x)*fx+(z-c.z)*fz,b=Math.abs((x-c.x)*fz-(z-c.z)*fx);return a>0&&a<l&&b<1.9};for(const o of this.cars)if(o!==c&&see(o.x,o.z,7.5)&&Math.cos(o.h-c.h)>-.3)stop=true;if(block&&see(block.x,block.z,9)&&block.y<2.4)stop=true;
   c.wait=stop?c.wait+dt:0;if(c.wait>5)stop=false;c.v+=clamp((stop?0:c.vmax)-c.v,-26*dt,6*dt);
   if(c.turn){const t=c.turn;t.t=Math.min(1,t.t+c.v*.7*dt/t.len);const u=t.t,w=1-u;c.x=w*w*t.a[0]+2*w*u*t.b[0]+u*u*t.c[0];c.z=w*w*t.a[1]+2*w*u*t.b[1]+u*u*t.c[1];c.h=Math.atan2(w*(t.b[0]-t.a[0])+u*(t.c[0]-t.b[0]),w*(t.b[1]-t.a[1])+u*(t.c[1]-t.b[1]));if(u>=1){c.d=t.d;c.lane=t.lane;c.s=t.s;c.turn=null;this.lay(c)}}
   else{const[dx,dz]=DIR[c.d],s=dx||dz,before=c.s;c.s+=s*c.v*dt;this.lay(c);
    // at each junction pick a way out that stays in town
    const e=s*ROAD/2,k=Math.round((c.s+e)/P+N/2),j=road(k)-e;if((before-j)*s<0&&(c.s-j)*s>=0){const go=[0,1,3].map(t=>(c.d+t)%4).filter(d=>{const[a,b]=DIR[d];return a?k+(dx?a:0)>=0&&this.ok(dx?k+a:c.lane+a,dx?c.lane:k):this.ok(dz?k+b:c.lane+b,dz?c.lane:k)}),d=go.length?go[this.r()*go.length|0]:(c.d+2)%4;
     if(d!==c.d){const[a,b]=DIR[d],X=dx?road(k):road(c.lane),Z=dx?road(c.lane):road(k),ex=X+(a?a*ROAD/2:-b*3.1),ez=Z+(b?b*ROAD/2:a*3.1);c.turn={t:0,len:d===(c.d+2)%4?14:13,d,lane:dx?k:k,s:a?ex:ez,a:[c.x,c.z],c:[ex,ez],b:d===(c.d+2)%4?[X+dx*6,Z+dz*6]:dx?[ex,c.z]:[c.x,ez]};c.turn.lane=a?(dx?c.lane:k):(dz?c.lane:k)}}}
   this.m.compose(this.p??=new V3,this.Q.setFromAxisAngle(this.U,c.h),this.one);this.m.setPosition(c.x,0,c.z);this.mesh[c.kind].setMatrixAt(c.i,this.m)}
  for(const k in this.mesh)this.mesh[k].instanceMatrix.needsUpdate=true}
 ok(i,j){return i>=0&&i<=N&&j>=0&&j<=N}
}

// The sports car you can borrow
export const PAINTS=[0xf08a1c,0x0f8f8a,0xe8e6de,0x6c4fb0,0x74b72e,0x2c3138];
export class Sports{
 constructor(gltf,scene){this.cars=[];const o=gltf.scene;o.updateMatrixWorld(true);const part=(name,col)=>{const gs={paint:[],rest:[]};o.getObjectByName(name).traverse(q=>{if(!q.isMesh)return;const n=q.material.name,s=q.geometry,g=new T3.BufferGeometry(),c=s.attributes.position.count,p=new Float32Array(c*3),r=new Float32Array(c*3),k=new Float32Array(c*3),v=new V3,M=new T3.Matrix3().getNormalMatrix(q.matrixWorld),C=new T3.Color(col[n]??0x101113);for(let i=0;i<c;i++){v.fromBufferAttribute(s.attributes.position,i).applyMatrix4(q.matrixWorld).toArray(p,i*3);v.fromBufferAttribute(s.attributes.normal,i).applyMatrix3(M).normalize().toArray(r,i*3);C.toArray(k,i*3)}g.setAttribute('position',new T3.BufferAttribute(p,3));g.setAttribute('normal',new T3.BufferAttribute(r,3));g.setAttribute('color',new T3.BufferAttribute(k,3));g.setIndex([...s.index.array]);gs[n==='paint'?'paint':'rest'].push(g)});return gs};
  const b=part('lo',{glass:0x0a1016,brake:0xd0281c,head:0xffffff,paint:0xffffff,paint2:0x0d0e10}),w=part('wheelLo',{rim2:0xc4c8cc,rim:0x24262a});this.body=T3.mergeGeometries(b.paint);this.rest=T3.mergeGeometries(b.rest);this.wheel=T3.mergeGeometries([...w.paint,...w.rest]);
  this.dark=new T3.MeshStandardMaterial({vertexColors:true,roughness:.2,metalness:.35,envMapIntensity:1.3});this.scene=scene}
 add(x,z,h,i){const c={x,z,h,y:0,v:0,slip:0,steer:0,roll:0,spin:0,home:[x,z,h]},root=c.root=new T3.Group,body=c.body=new T3.Group,paint=new T3.Mesh(this.body,new T3.MeshPhysicalMaterial({color:PAINTS[i%PAINTS.length],metalness:.45,roughness:.28,clearcoat:1,clearcoatRoughness:.03,envMapIntensity:1.3})),rest=new T3.Mesh(this.rest,this.dark);paint.castShadow=rest.castShadow=true;body.add(paint,rest);root.add(body);
  c.wheels=[[.9755,1.486],[-.9755,1.486],[.9825,-1.314],[-.9825,-1.314]].map(([X,Z],k)=>{const p=new T3.Group,s=new T3.Group,m=new T3.Mesh(this.wheel,this.dark);if(X<0)m.rotation.y=Math.PI;s.add(m);p.add(s);p.position.set(X,.384,Z);root.add(p);return{p,s,front:k<2}});this.scene.add(root);this.cars.push(c);this.place(c);return c}
 place(c){c.root.position.set(c.x,c.y,c.z);c.root.rotation.y=c.h;c.body.rotation.set(-(c.pitch||0),0,c.roll);for(const w of c.wheels){w.s.rotation.x=c.spin;if(w.front)w.p.rotation.y=c.steer*.45}}
 // i: steer -1 to 1 (left is +), gas, brake. Returns how hard it hit something
 drive(c,dt,i,city){const top=38,v0=c.v;if(i.gas)c.v+=(c.v<0?30:17*(1-c.v/top))*dt;else if(i.brake)c.v-=(c.v>0?34:9)*dt;else c.v-=Math.sign(c.v)*Math.min(Math.abs(c.v),5*dt);c.v=clamp(c.v,-9,top);c.steer+=clamp(i.steer-c.steer,-6*dt,6*dt);
  const a=Math.abs(c.v),w=c.steer*Math.sign(c.v||1)*Math.min(a/5,1)*lerp(2.3,1.05,clamp(a/top,0,1));c.h+=w*dt;c.slip+=(w*a*.035-c.slip)*Math.min(1,dt*5);const m=c.h-c.slip*.35;c.x+=Math.sin(m)*c.v*dt;c.z+=Math.cos(m)*c.v*dt;
  c.roll+=(-w*a*.0022-c.roll)*Math.min(1,dt*8);c.pitch=lerp(c.pitch||0,clamp((c.v-v0)/dt*.0011,-.03,.02),Math.min(1,dt*8));c.spin+=c.v/.38*dt;let bump=0;
  for(const o of[1.3,-1.3]){const q={x:c.x+Math.sin(c.h)*o,y:c.y,z:c.z+Math.cos(c.h)*o},X=q.x,Z=q.z,t=city.push(q,1.05,1.3);if(t){c.x+=q.x-X;c.z+=q.z-Z;const k=Math.abs(Math.sin(c.h)*t.x+Math.cos(c.h)*t.z);bump=Math.max(bump,a*k);c.v*=1-Math.min(1,k*6*dt+k*.25)}}
  const E=EDGE+6;if(Math.abs(c.x)>E||Math.abs(c.z)>E){bump=Math.max(bump,a*.6);c.x=clamp(c.x,-E,E);c.z=clamp(c.z,-E,E);c.v*=.9}
  const f=city.base(c.x,c.z);c.y+=(f-c.y)*Math.min(1,dt*14);this.place(c);return bump}
}
