// Turns the Khronos "Car Concept" sample (CC BY 4.0) into racer/assets/car.glb:
// logos and textures removed, parts merged by material, a detailed and a light version.
// Usage: node build-car.mjs CarConcept.glb out.glb
//   (needs @gltf-transform/core, /extensions, /functions and meshoptimizer)
import {NodeIO,Document} from '@gltf-transform/core';
import {ALL_EXTENSIONS,EXTMeshoptCompression} from '@gltf-transform/extensions';
import {PropertyType} from '@gltf-transform/core';
import {weld,simplifyPrimitive,joinPrimitives,reorder,quantize,prune,dedup} from '@gltf-transform/functions';
import {MeshoptSimplifier,MeshoptEncoder} from 'meshoptimizer';
await MeshoptSimplifier.ready;await MeshoptEncoder.ready;
const io=new NodeIO().registerExtensions(ALL_EXTENSIONS).registerDependencies({'meshopt.encoder':MeshoptEncoder});
const src=await io.read(process.argv[2]);
await src.transform(weld());
const MAT={'':'black',Mechanical:'mech',Glass:'glass','Interior 1':'trim',Floormat:'trim','Panel Sides':'trim','Interior 2':'trim','Interior 3 Carmine':'leather',Hardware:'metal',
 Dashboard:'dash','Paint 1 Carmine':'paint','Paint 2 Carmine':'paint2',Signallight:'signal',Brakelight:'brake',Headlight:'head',Mirror:'mirror',Brake:'caliper',Disc:'disc',Tireside:'tire',Tiretread:'tread',Rim1:'rim',Rim2:'rim2'};
const UV=new Set(['trim','leather','dash','tread']);
const out=new Document(),buf=out.createBuffer(),scene=out.createScene(),mats={};
const mat=n=>mats[n]??=out.createMaterial(n);
const inv=m=>{ // inverse of rotation+uniform scale+translation
 const s2=m[0]**2+m[1]**2+m[2]**2,r=[m[0],m[4],m[8],m[1],m[5],m[9],m[2],m[6],m[10]].map(v=>v/s2);
 const t=[m[12],m[13],m[14]];return p=>{const d=[p[0]-t[0],p[1]-t[1],p[2]-t[2]];return[0,1,2].map(i=>r[i*3]*d[0]+r[i*3+1]*d[1]+r[i*3+2]*d[2])}};
const groups={}; // group -> material -> [prims]
function add(g,m,prim,node,local){
 const W=node.getWorldMatrix(),P=prim.getAttribute('POSITION'),N=prim.getAttribute('NORMAL'),U=prim.getAttribute('TEXCOORD_0'),n=P.getCount(),p=new Float32Array(n*3),q=new Float32Array(n*3),a=[];
 for(let i=0;i<n;i++){P.getElement(i,a);let v=[0,1,2].map(k=>W[k]*a[0]+W[4+k]*a[1]+W[8+k]*a[2]+W[12+k]);p.set(local?local(v):v,i*3);
  N.getElement(i,a);v=[0,1,2].map(k=>W[k]*a[0]+W[4+k]*a[1]+W[8+k]*a[2]);if(local){const o=local([0,0,0]);v=local(v).map((x,k)=>x-o[k])}
  const l=Math.hypot(...v)||1;q.set(v.map(x=>x/l),i*3)}
 const r=out.createPrimitive().setMaterial(mat(m)).setIndices(out.createAccessor().setType('SCALAR').setArray(new Uint32Array(prim.getIndices().getArray())).setBuffer(buf))
  .setAttribute('POSITION',out.createAccessor().setType('VEC3').setArray(p).setBuffer(buf)).setAttribute('NORMAL',out.createAccessor().setType('VEC3').setArray(q).setBuffer(buf));
 if(UV.has(m)){const u=new Float32Array(n*2);if(U)for(let i=0;i<n;i++){U.getElement(i,a);u.set(a.slice(0,2),i*2)}r.setAttribute('TEXCOORD_0',out.createAccessor().setType('VEC2').setArray(u).setBuffer(buf))}
 ((groups[g]??={})[m]??=[]).push(r)}
const under=(n,re)=>{for(;n&&n.getName;n=n.getParentNode())if(re.test(n.getName()))return n;return null};
for(const n of src.getRoot().listNodes()){const mesh=n.getMesh();if(!mesh)continue;const nm=n.getName();
 for(const p of mesh.listPrimitives()){const mn=p.getMaterial()?.getName()??'';if(mn==='License'||nm==='InteriorSteeringEmblem')continue;const m=MAT[mn]??'black';
  const wheel=under(n,/^Wheel(Front|Rear)[LR]$/),st=under(n,/^InteriorSteeringCylinder$/);
  if(wheel){const g={WheelFrontL:'wheelL',WheelFrontR:'wheelR'}[wheel.getName()];if(!g)continue;
   const t=wheel.getWorldTranslation(),f=v=>v.map((x,i)=>x-t[i]),pad=/BrakePad/.test(nm);
   add(pad?g+'Pad':g,m,p,n,f);if(!pad&&!/Disc/.test(nm)&&g==='wheelL')add('wheelLo',m,p,n,f)}
  else if(st)add('steer',m,p,n,inv(st.getWorldMatrix()));
  else{add('hi',m,p,n);
   if(!/^Interior|Wiper|HoodInterior|Engine/.test(nm)&&!['mech','mirror','signal'].includes(m))add('lo',m==='paint2'?'paint2':m,p,n);
   if(/InteriorSeatsColor1|InteriorDashSides/.test(nm))add('lo','black',p,n)}}}
const ratio=(g,m)=>g==='lo'?({paint:.12,paint2:.12,glass:.2,black:.12}[m]??.3):g==='wheelLo'?({tire:1,tread:1}[m]??.1):g.startsWith('wheel')?({tire:1,tread:1,disc:.6}[m]??.5):({glass:.6,black:.22,paint:.7,paint2:.7,mech:.6}[m]??.6);
for(const[g,ms]of Object.entries(groups)){const mesh=out.createMesh(g);let tot=0;
 for(const[m,ps]of Object.entries(ms)){let p=ps.length>1?joinPrimitives(ps):ps[0];const r=ratio(g,m);
  if(r<1){p=simplifyPrimitive(p,{simplifier:MeshoptSimplifier,ratio:r,error:/^(lo|wheelLo)$/.test(g)?.02:.0015})}
  mesh.addPrimitive(p);tot+=p.getIndices().getCount()/3}
 scene.addChild(out.createNode(g).setMesh(mesh));console.log(g,tot|0)}
await out.transform(prune({keepAttributes:true}),dedup({propertyTypes:[PropertyType.ACCESSOR]}),reorder({encoder:MeshoptEncoder,target:'size'}),quantize({quantizePosition:14,quantizeNormal:10,quantizeTexcoord:12}));
out.createExtension(EXTMeshoptCompression).setRequired(true).setEncoderOptions({method:EXTMeshoptCompression.EncoderMethod.QUANTIZE});
await io.write(process.argv[3],out);
