// How cars look: paint, glass, wheels, brake lights, skid marks, smoke and sparks.
import * as T3 from '../vendor/three.min.js';
import {groundY,wrap} from './track.js';
import {canvasTex} from './world.js';
export const PAINTS=[['Lava red','#b00a08'],['Sunburst','#f0a000'],['Electric blue','#0a4fd0'],['Racing green','#0b5a34'],['Volt orange','#e34a06'],['Ghost white','#d9dbdc'],['Midnight','#14161b'],['Ultra violet','#5a1fb0']];
const std=o=>new T3.MeshStandardMaterial(o);

export class Garage{
 constructor(gltf,A,shade){this.g=gltf.scene;this.shade=shade;
  const rep=t=>{t.wrapS=t.wrapT=T3.RepeatWrapping;return t};rep(A.hex);rep(A.tread);
  this.dash=canvasTex(512,128,g=>{g.fillStyle='#000';g.fillRect(0,0,512,128)});this.dash.flipY=false;
  const m=this.m={black:std({color:0x0b0b0c,roughness:.75}),mech:std({color:0x15161a,metalness:.7,roughness:.55}),
   glass:std({color:0x05070a,roughness:.03,metalness:.1,transparent:true,opacity:.62,envMapIntensity:1.5,depthWrite:false}),
   trim:std({color:0x0d0d0f,roughness:.55,normalMap:A.hex}),leather:std({color:0x4a0a07,roughness:.5,normalMap:A.hex}),metal:std({color:0x77797c,metalness:1,roughness:.4}),
   dash:std({color:0,emissive:0xffffff,emissiveMap:this.dash,emissiveIntensity:1.1,roughness:.4}),paint2:new T3.MeshPhysicalMaterial({color:0x0c0c0e,metalness:.6,roughness:.35,clearcoat:1,clearcoatRoughness:.05}),
   signal:std({color:0x401800,emissive:0xff7a10,emissiveIntensity:.35,roughness:.3}),head:std({color:0xffffff,emissive:0xdfeaff,emissiveIntensity:3.2}),mirror:std({color:0xffffff,metalness:1,roughness:.03}),
   caliper:std({color:0xa80c08,metalness:.3,roughness:.35}),disc:std({color:0x9a9a9a,metalness:1,roughness:.4}),tire:std({color:0x131313,roughness:.82}),tread:std({color:0x0e0e0e,roughness:.85,normalMap:A.tread,normalScale:new T3.Vector2(.45,.45)}),
   rim:std({color:0x101113,metalness:.6,roughness:.35}),rim2:std({color:0xd0d2d6,metalness:1,roughness:.18})};
  for(const k in m)if(k!=='dash')shade(m[k]);
  this.loWheel=new T3.Mesh(this.merged('wheelLo',{tire:0x131313,tread:0x0e0e0e,rim:0x15161a,rim2:0xb8babf}),shade(std({vertexColors:true,roughness:.5,metalness:.25})));this.shape=this.merged('lo',{});
  this.shadowOnly=new T3.MeshBasicMaterial({colorWrite:false,depthWrite:false});
  this.blob=new T3.MeshBasicMaterial({transparent:true,depthWrite:false,polygonOffset:true,polygonOffsetFactor:-1,color:0,opacity:.78,fog:false});
  // soft contact shadow under the car
  this.blob.alphaMap=canvasTex(64,128,(g,w,h)=>{const im=g.createImageData(w,h);for(let y=0;y<h;y++)for(let x=0;x<w;x++){const dx=Math.max(0,Math.abs(x-w/2+.5)-w*.27)/(w*.22),dy=Math.max(0,Math.abs(y-h/2+.5)-h*.36)/(h*.13),d=Math.min(1,Math.hypot(dx,dy)),v=255*(1-d*d*(3-2*d));im.data.set([v,v,v,255],(y*w+x)*4)}g.putImageData(im,0,0)},false)}
 part(name,own){const o=this.g.getObjectByName(name).clone();o.traverse(q=>{if(q.isMesh){const k=q.material.name;q.material=own[k]||this.m[k];q.castShadow=false;q.receiveShadow=k==='paint'||k==='paint2';if(k==='glass')q.renderOrder=3}});return o}
 // several parts baked into one mesh with vertex colours, so distant cars cost very little to draw
 merged(name,colors){const gs=[],c=new T3.Color;const o=this.g.getObjectByName(name);o.updateWorldMatrix(true,true);o.traverse(q=>{if(!q.isMesh)return;const s=q.geometry,n=s.attributes.position.count,g=new T3.BufferGeometry(),p=new Float32Array(n*3),r=new Float32Array(n*3),k=new Float32Array(n*3),v=new T3.Vector3,N=new T3.Matrix3().getNormalMatrix(q.matrixWorld);c.set(colors[q.material.name]??0x0b0b0c);
   for(let i=0;i<n;i++){v.fromBufferAttribute(s.attributes.position,i).applyMatrix4(q.matrixWorld).toArray(p,i*3);v.fromBufferAttribute(s.attributes.normal,i).applyMatrix3(N).normalize().toArray(r,i*3);c.toArray(k,i*3)}
   g.setAttribute('position',new T3.BufferAttribute(p,3));g.setAttribute('normal',new T3.BufferAttribute(r,3));g.setAttribute('color',new T3.BufferAttribute(k,3));g.setIndex(new T3.BufferAttribute(new Uint32Array(s.index.array),1));gs.push(g)});return T3.mergeGeometries(gs)}
 make(color,player){return new CarView(this,color,player)}
}
class CarView{
 constructor(G,color,player){this.G=G;const own=this.own={paint:G.shade(new T3.MeshPhysicalMaterial({color,metalness:.5,roughness:.3,clearcoat:1,clearcoatRoughness:.02,envMapIntensity:1.45})),brake:std({color:0x3a0303,emissive:0xff1408,emissiveIntensity:.6,roughness:.3})};
  if(!player)own.leather=G.m.black;const loGlass=std({color:0x06080b,roughness:.04,metalness:.3,envMapIntensity:1.4});
  const root=this.root=new T3.Group(),body=this.body=new T3.Group();root.add(body);
  this.hi=G.part('hi',own);this.lo=G.part('lo',{...own,glass:loGlass});body.add(this.hi,this.lo);
  this.steer=G.part('steer',own);this.steer0=this.steer.quaternion.clone();
  const sg=this.steerG=new T3.Group();const M=new T3.Matrix4().set(.966,0,-.259,.001, .241,.369,.898,.551, .096,-.929,.357,1.163, 0,0,0,1);sg.applyMatrix4(M);this.steerQ=sg.quaternion.clone();sg.add(this.steer);body.add(sg);
  const sh=new T3.Mesh(G.shape,G.shadowOnly);sh.castShadow=true;body.add(sh);
  this.wheels=[[.9755,1.486,'L'],[-.9755,1.486,'R'],[.9825,-1.314,'L'],[-.9825,-1.314,'R']].map(([x,z,s],i)=>{const p=new T3.Group(),spin=new T3.Group(),hi=G.part('wheel'+s,own),lo=G.loWheel.clone();p.position.set(x,.384,z);spin.add(hi);const lg=new T3.Group();lg.add(lo);if(s==='R')lg.rotation.y=Math.PI;spin.add(lg);const pad=G.part(`wheel${s}Pad`,own);p.add(spin,pad);root.add(p);lo.castShadow=true;return{p,spin,hi,lo:lg,pad,front:i<2}});
  const bl=new T3.Mesh(new T3.PlaneGeometry(2.75,5.3).rotateX(-Math.PI/2),G.blob);bl.position.set(0,.03,.22);bl.renderOrder=1;root.add(bl);
  this.setDetail(player)}
 setDetail(h){this.hi.visible=this.steerG.visible=h;this.lo.visible=!h;for(const w of this.wheels){w.hi.visible=w.pad.visible=h;w.lo.visible=!h}}
 paint(c){this.own.paint.color.set(c);const d=new T3.Color(c),l=d.getHSL({}).l;this.own.paint.metalness=l>.6?.15:.55}
 place(T,c){const L=c.loc,i=L.i,e=.5,s=(groundY(T,i,L.lat+e)-groundY(T,i,L.lat-e))/(2*e),g=(T.y[(i+3)%T.N]-T.y[wrap(i-3,T.N)])/(6*T.ds);
  const n=(this.n??=new T3.Vector3).set(-(-L.tz*s+L.tx*g),1,-(L.tx*s+L.tz*g)).normalize();
  const f=(this.f??=new T3.Vector3).set(Math.sin(c.h),0,Math.cos(c.h));f.addScaledVector(n,-f.dot(n)).normalize();const x=(this.x??=new T3.Vector3).crossVectors(n,f);
  (this.M??=new T3.Matrix4).makeBasis(x,n,f);const q=(this.q??=new T3.Quaternion).setFromRotationMatrix(this.M);if(this.init)this.root.quaternion.slerp(q,.35);else{this.root.quaternion.copy(q);this.init=1}
  this.root.position.set(c.x,c.gy,c.z);this.body.rotation.set(c.pitch,0,-c.roll);this.body.position.y=c.surf==='road'?0:Math.abs(c.roll)*.2;
  for(const w of this.wheels){w.spin.rotation.x=c.wheel%(Math.PI*2);if(w.front)w.p.rotation.y=-c.steer}
  this.steerG.quaternion.copy(this.steerQ).multiply((this.sq??=new T3.Quaternion).setFromAxisAngle(this.up??=new T3.Vector3(0,1,0),.262-c.steer/Math.max(c.lock(),.05)*1.5));
  this.own.brake.emissiveIntensity=c.brake>.1?5:.6}
}

const P=260;
export class Effects{
 constructor(scene){ // smoke, dust and sparks share one cloud of soft dots
  const g=this.g=new T3.BufferGeometry();this.p=[];for(const[k,n]of[['position',3],['col',4],['size',1]]){const a=new T3.BufferAttribute(new Float32Array(P*n),n);a.setUsage(T3.DynamicDrawUsage);g.setAttribute(k,a)}
  const m=this.mat=new T3.ShaderMaterial({transparent:true,depthWrite:false,uniforms:{h:{value:600}},vertexShader:'attribute vec4 col;attribute float size;uniform float h;varying vec4 c;void main(){c=col;vec4 p=modelViewMatrix*vec4(position,1.);gl_Position=projectionMatrix*p;gl_PointSize=min(size*h/max(-p.z,.5),420.);}',
   fragmentShader:'varying vec4 c;void main(){float r=length(gl_PointCoord-.5)*2.;float a=smoothstep(1.,.1,r);gl_FragColor=vec4(c.rgb,c.a*a*a);}'});
  const pts=new T3.Points(g,m);pts.frustumCulled=false;pts.renderOrder=6;scene.add(pts);this.next=0;
  // skid marks: a long ring of dark quads
  const N=this.N=1400,k=this.k=new T3.BufferGeometry(),ix=[];this.sp=new T3.BufferAttribute(new Float32Array(N*12),3);this.sa=new T3.BufferAttribute(new Float32Array(N*4),1);for(let i=0;i<N;i++)ix.push(i*4,i*4+1,i*4+2,i*4+2,i*4+1,i*4+3);k.setAttribute('position',this.sp);k.setAttribute('al',this.sa);k.setIndex(ix);
  const sm=new T3.Mesh(k,new T3.ShaderMaterial({transparent:true,depthWrite:false,side:T3.DoubleSide,polygonOffset:true,polygonOffsetFactor:-3,polygonOffsetUnits:-3,vertexShader:'attribute float al;varying float a;void main(){a=al;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',fragmentShader:'varying float a;void main(){gl_FragColor=vec4(.018,.018,.02,a);}'}));sm.frustumCulled=false;sm.renderOrder=1;scene.add(sm);this.si=0;this.prev=new Map}
 puff(x,y,z,o){const i=this.next++%P;this.p[i]={x,y,z,vx:(Math.random()-.5)*1.4+(o.vx||0),vy:.5+Math.random()*.8+(o.vy||0),vz:(Math.random()-.5)*1.4+(o.vz||0),t:0,life:.9,s0:.5,s1:3,a:.3,g:0,c:[.8,.8,.82],...o.p}}
 skid(key,x,y,z,h,a){const w=.13,cx=-Math.cos(h)*w,cz=Math.sin(h)*w,q=[x-cx,y,z-cz,x+cx,y,z+cz],o=this.prev.get(key);if(o){const d=Math.hypot(o.x-x,o.z-z);if(d<.45)return;if(d<4){const i=this.si++%this.N;this.sp.array.set([...o.q,...q],i*12);this.sa.array.set([o.a,o.a,a,a],i*4);this.sp.needsUpdate=this.sa.needsUpdate=true}}this.prev.set(key,{x,z,q,a})}
 car(c,dt,near){const s=Math.sin(c.h),o=Math.cos(c.h),hot=Math.max(c.slipR-.13,c.slipF-.17,c.spin?.1:0),loose=c.surf==='grass'||c.surf==='gravel',v=c.speed;
  for(const[k,x,z]of[[2,.95,-1.31],[3,-.95,-1.31],[0,.95,1.49],[1,-.95,1.49]]){const key=c.id*4+k,wx=c.x+o*x+s*z,wz=c.z-s*x+o*z,rear=k>1;
   const mark=c.surf!=='gravel'&&v>2&&(rear?(c.slipR>.12||c.spin):(c.slipF>.16||c.brake>.92&&v>12));
   if(mark||(loose&&v>4))this.skid(key,wx,c.gy+.02,wz,c.h,loose?.4:Math.min(.6,.22+hot*3));else this.prev.delete(key);
   if(rear&&near){if(hot>.02&&!loose&&v>4&&Math.random()<dt*60*Math.min(1,hot*7))this.puff(wx,c.gy+.2,wz,{p:{a:.16+Math.min(hot,.2),life:1.1,s1:3.6}});
    if(loose&&v>6&&Math.random()<dt*46)this.puff(wx,c.gy+.15,wz,{vy:.6,p:{c:c.surf==='gravel'?[.68,.58,.45]:[.42,.38,.25],a:c.surf==='gravel'?.42:.2,s1:c.surf==='gravel'?4:2,life:1}})}}}
 sparks(x,y,z,c,n){for(let i=0;i<n;i++)this.puff(x,y,z,{vx:Math.sin(c.h)*c.vx*.6+(Math.random()-.5)*6,vz:Math.cos(c.h)*c.vx*.6+(Math.random()-.5)*6,vy:1.5+Math.random()*2.5,p:{c:[1,.72,.3],a:1,s0:.09,s1:.03,life:.45,g:9}})}
 clear(){this.sa.array.fill(0);this.sa.needsUpdate=true;this.prev.clear();this.p=[]}
 step(dt,px){this.mat.uniforms.h.value=px;const{position:a,col:c,size:s}=this.g.attributes;for(let i=0;i<P;i++){const p=this.p[i];if(!p||(p.t+=dt)>p.life){s.array[i]=0;c.array[i*4+3]=0;continue}
   p.x+=p.vx*dt;p.y+=p.vy*dt;p.z+=p.vz*dt;p.vy-=p.g*dt;const u=p.t/p.life;a.array.set([p.x,p.y,p.z],i*3);c.array.set([...p.c,p.a*(1-u)],i*4);s.array[i]=p.s0+(p.s1-p.s0)*Math.sqrt(u)}a.needsUpdate=c.needsUpdate=s.needsUpdate=true}
}
