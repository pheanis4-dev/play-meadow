// Builds everything you can see around the circuit.
import * as T3 from '../vendor/three.min.js';
import {groundY,pointAt,at,smooth,lerp,clamp,wrap,HALF,CURB} from './track.js';
// Each scenery style: light, mist and what grows there
export const LOOKS={
 meadow:{sun:[0xffd39a,6.2],env:1.05,exp:1.05,fog:0x9fadb6,far:1050,glow:1},
 pine:{sun:[0xffa878,5.4],env:.8,exp:1.0,fog:0xc3b6c6,far:1500,glow:.55},
 canyon:{sun:[0xffe0b0,6.4],env:.8,exp:.98,fog:0xc9bfae,far:2100,glow:.5},
 night:{sun:[0xdfe6ff,2.6],env:.75,exp:1.05,fog:0x1c1a29,far:900,glow:0}};
const GROUND={
 meadow:`vec3 col=g1*(.35+3.4*dot(g2,vec3(.33)))*(.4+3.*dot(g3,vec3(.33)));col*=vec3(.92,1.12,.52);float dry=smoothstep(.2,.34,g3.r+g2.r*.4);col=mix(col,col*vec3(1.45,1.1,.8),dry*.4);`,
 pine:`vec3 col=g1*(.35+3.2*dot(g2,vec3(.33)))*(.4+2.8*dot(g3,vec3(.33)))*vec3(.8,.98,.58);float st=abs(normalize(cross(dFdx(vW),dFdy(vW))).y),rn=texture2D(tA,p*.02).r;
  col=mix(vec3(.2,.19,.19)*(.4+rn*1.1),col,smoothstep(.74,.86,st+rn*.08));col=mix(col,vec3(.8,.83,.9),smoothstep(62.,84.,vW.y+rn*30.)*smoothstep(.55,.75,st));`,
 canyon:`float st=abs(normalize(cross(dFdx(vW),dFdy(vW))).y),r1=texture2D(tA,p*.21).r,r2=texture2D(tA,p*.013).r;vec3 col=vec3(.47,.27,.15)*(.55+.6*r1)*(.55+.9*r2);
  float ly=vW.y+r2*4.;vec3 cl=mix(vec3(.42,.16,.075),vec3(.62,.36,.2),.5+.5*sin(ly*1.1))*(.7+.35*sin(ly*3.7+1.));col=mix(cl*(.7+.5*r2),col,smoothstep(.72,.9,st));`,
 night:`float r1=texture2D(tA,p*.4).r,r2=texture2D(tA,p*.03).r;vec3 col=vec3(.13,.13,.14)*(.5+.7*r1)*(.6+.7*r2);vec2 sl=abs(fract(p/3.)-.5);col*=1.-.4*smoothstep(.485,.5,max(sl.x,sl.y));`};
const POOL='.5+.95*pow(.5+.5*cos(vR.y*6.28318/30.),2.)'; // light under each street lamp
const S={value:null},SM={value:new T3.Matrix4()};
export const SUN=new T3.Vector3(.814*Math.cos(.44),Math.sin(.44),.581*Math.cos(.44)).normalize();
const V=(x,y,z)=>new T3.Vector3(x,y,z);
let seed=7;const rnd=()=>{seed=(seed*16807)%2147483647;return seed/2147483647};
const hash=(x,y)=>{const s=Math.sin(x*127.1+y*311.7)*43758.5453;return s-Math.floor(s)};
const noise=(x,y)=>{const i=Math.floor(x),j=Math.floor(y),u=smooth(0,1,x-i),v=smooth(0,1,y-j);return lerp(lerp(hash(i,j),hash(i+1,j),u),lerp(hash(i,j+1),hash(i+1,j+1),u),v)};
const fbm=(x,y)=>noise(x,y)*.55+noise(x*2.1+7,y*2.1)*.3+noise(x*4.3,y*4.3+3)*.15;

// Morning mist that glows towards the sun
const C=T3.ShaderChunk,sunV=`vec3(${SUN.x.toFixed(4)},0.05,${SUN.z.toFixed(4)})`;
C.fog_pars_vertex='#ifdef USE_FOG\nvarying float vFogDepth;varying vec3 vFogW;\n#endif';
C.fog_vertex='#ifdef USE_FOG\nvFogDepth=-mvPosition.z;vFogW=(vec4(mvPosition.xyz,0.)*viewMatrix).xyz;\n#endif';
C.fog_pars_fragment='#ifdef USE_FOG\nuniform vec3 fogColor;varying float vFogDepth;varying vec3 vFogW;uniform float fogNear;uniform float fogFar;\n#endif';
C.fog_fragment=`#ifdef USE_FOG
 float fogD=length(vFogW),fogF=1.-exp(-pow(fogD/fogFar,1.35));float fogS=max(dot(vFogW/fogD,${sunV}),0.);
 gl_FragColor.rgb=mix(gl_FragColor.rgb,mix(fogColor,vec3(1.,.93,.76),fogNear*(.12*fogS+.8*pow(fogS,9.))),fogF);
#endif`;

// A night sky, and the lights a car's paint would mirror under street lamps
export function nightSky(renderer){const sky=canvasTex(2048,544,(g,w,h)=>{const r=g.createLinearGradient(0,0,0,h);r.addColorStop(0,'#04060d');r.addColorStop(.6,'#0a0e1d');r.addColorStop(.85,'#1b1a2e');r.addColorStop(.95,'#3a2a35');r.addColorStop(1,'#4a3438');g.fillStyle=r;g.fillRect(0,0,w,h);for(let i=0;i<900;i++){g.fillStyle=`rgba(255,255,255,${.15+hash(i,3)*.7})`;const z=hash(i,4)>.94?2.2:1.2;g.fillRect(hash(i,1)*w,hash(i,2)**1.3*h*.8,z,z)}});
 const s=new T3.Scene;s.background=new T3.Color(.012,.014,.026);const add=(x,y,z,w,h,d,c)=>{const m=new T3.Mesh(new T3.BoxGeometry(w,h,d),new T3.MeshBasicMaterial({color:new T3.Color(...c)}));m.position.set(x,y,z);s.add(m)};for(let i=0;i<10;i++)for(const q of[-1,1])add(q*9,8,i*7-31,3,.3,.9,[26,22,16]);for(let i=0;i<30;i++){const a=i/30*6.283;add(Math.cos(a)*40,2+hash(i,1)*5,Math.sin(a)*40,3,3+hash(i,2)*8,3,hash(i,3)>.5?[.9,.55,.25]:[.25,.35,.7])}add(0,-3,0,90,.2,90,[.035,.035,.04]);
 const p=new T3.PMREMGenerator(renderer),env=p.fromScene(s,.02).texture;p.dispose();return{sky,env}}
export function canvasTex(w,h,draw,srgb=true){const c=document.createElement('canvas');c.width=w;c.height=h;draw(c.getContext('2d'),w,h);const t=new T3.CanvasTexture(c);if(srgb)t.colorSpace=T3.SRGBColorSpace;t.anisotropy=8;return t}
function asphalt(){ // stones pressed into tar, as a brightness map and a matching bump
 const n=512,H=new Float32Array(n*n);let s=3;const R=()=>(s=(s*16807)%2147483647)/2147483647;
 for(let k=0;k<30000;k++){const x=R()*n|0,y=R()*n|0,r=1+R()*2.3,h=.35+R()*.65;for(let j=-3;j<=3;j++)for(let i=-3;i<=3;i++){const d=i*i+j*j;if(d<r*r){const q=((y+j+n)%n)*n+(x+i+n)%n;H[q]=Math.max(H[q],h*(1-d/(r*r)*.6))}}}
 const mk=f=>{const t=canvasTex(n,n,g=>{const im=g.createImageData(n,n);for(let i=0;i<n*n;i++){im.data.set(f(i),i*4)}g.putImageData(im,0,0)},false);t.wrapS=t.wrapT=T3.RepeatWrapping;return t};
 const col=mk(i=>{const v=95+H[i]*95+(R()-.5)*34;return[v,v,v,255]});
 const nor=mk(i=>{const x=i%n,y=i/n|0,dx=H[y*n+(x+1)%n]-H[y*n+(x+n-1)%n],dy=H[((y+1)%n)*n+x]-H[((y+n-1)%n)*n+x];return[128-dx*70,128+dy*70,230,255]});return[col,nor]}

export function buildWorld(T,A,renderer){
 const look=T.course.look,LK=LOOKS[look],night=look==='night';seed=7;
 const scene=new T3.Scene();scene.fog=new T3.Fog(LK.fog,LK.glow,LK.far);
 // Sun-shadow picture of trees and buildings, taken once and laid over the ground
 let shadeId=0;const shade=(m,extra)=>{const id='sh'+(extra?T.course.id+(++shadeId):0);const old=m.onBeforeCompile;m.onBeforeCompile=(s,r)=>{old&&old.call(m,s,r);extra&&extra(s);s.uniforms.shMap=S;s.uniforms.shMat=SM;
   s.vertexShader=s.vertexShader.replace('#include <common>','#include <common>\nuniform mat4 shMat;varying vec2 vSh;').replace('#include <fog_vertex>','#include <fog_vertex>\nvSh=(shMat*vec4((vec4(mvPosition.xyz-viewMatrix[3].xyz,0.)*viewMatrix).xyz,1.)).xy*.5+.5;');
   s.fragmentShader=s.fragmentShader.replace('#include <common>','#include <common>\nuniform sampler2D shMap;varying vec2 vSh;').replace('#include <lights_fragment_end>','#include <lights_fragment_end>\nfloat shd=1.-.9*texture2D(shMap,vSh).r;reflectedLight.directDiffuse*=shd;reflectedLight.directSpecular*=shd;')};
  m.customProgramCacheKey=()=>id;return m};
 const casters=[];let rtKeep;

 // ---- sky
 const sg=new T3.SphereGeometry(3000,64,40,0,Math.PI*2,0,Math.PI*.53);{const u=sg.attributes.uv,n=u.count;for(let i=0;i<n;i++)u.setX(i,1-u.getX(i))}
 const sky=new T3.Mesh(sg,new T3.MeshBasicMaterial({map:A.sky,side:T3.BackSide,depthWrite:false,fog:false,toneMapped:false}));sky.renderOrder=-10;sky.frustumCulled=false;scene.add(sky);
 scene.environment=A.env;scene.environmentIntensity=LK.env;
 const sun=new T3.DirectionalLight(...LK.sun);sun.castShadow=true;sun.shadow.mapSize.set(1536,1536);const sc=sun.shadow.camera;sc.left=sc.bottom=-19;sc.right=sc.top=19;sc.near=1;sc.far=140;sun.shadow.bias=-.0006;sun.shadow.normalBias=.03;sun.shadow.radius=2.5;scene.add(sun,sun.target);

 // ---- ribbons that follow the road, in pieces so off-screen ones are skipped
 const PIECES=26;
 function ribbon(mat,lats,yOff,attrs,{keep,order=0,cast}={}){for(let q=0;q<PIECES;q++){const a=Math.floor(q*T.N/PIECES),b=Math.floor((q+1)*T.N/PIECES),pos=[],nor=[],uv=[],ex={},idx=[];for(const k in attrs||{})ex[k]=[];let w=0;
   for(let i=a;i<=b;i++){const j=i%T.N,ls=lats(j);w=ls.length;for(let c=0;c<w;c++){const l=ls[c],y=groundY(T,j,l)+yOff(j,l,c);pos.push(T.x[j]-T.tz[j]*l,y,T.z[j]+T.tx[j]*l);
     const e=.4,s=(groundY(T,j,l+e)-groundY(T,j,l-e))/(2*e),g=(T.y[(j+2)%T.N]-T.y[wrap(j-2,T.N)])/(4*T.ds),n=V(-(-T.tz[j]*s+T.tx[j]*g),1,-(T.tx[j]*s+T.tz[j]*g)).normalize();nor.push(n.x,n.y,n.z);uv.push(l,i*T.ds);for(const k in attrs||{})ex[k].push(attrs[k](j,l,c))}
    if(i<b&&(!keep||keep(j)))for(let c=0;c<w-1;c++){const p=(i-a)*w+c;idx.push(p,p+w,p+1,p+1,p+w,p+w+1)}}
   if(!idx.length)continue;const g=new T3.BufferGeometry();g.setAttribute('position',new T3.Float32BufferAttribute(pos,3));g.setAttribute('normal',new T3.Float32BufferAttribute(nor,3));g.setAttribute('uv',new T3.Float32BufferAttribute(uv,2));for(const k in ex)g.setAttribute(k,new T3.Float32BufferAttribute(ex[k],1));
   // face up whichever way the strip was listed
   {const p=pos,[i0,i1,i2]=idx,ux=p[i1*3]-p[i0*3],uz=p[i1*3+2]-p[i0*3+2],vx=p[i2*3]-p[i0*3],vz=p[i2*3+2]-p[i0*3+2];if(uz*vx-ux*vz<0)for(let i=0;i<idx.length;i+=3){const t=idx[i];idx[i]=idx[i+1];idx[i+1]=t}}
   g.setIndex(idx);const m=new T3.Mesh(g,mat);m.receiveShadow=true;m.renderOrder=order;scene.add(m)}}
 const vary=(names)=>s=>{s.vertexShader=s.vertexShader.replace('#include <common>','#include <common>\n'+names.map(n=>`attribute float ${n};varying float v_${n};`).join('')+'varying vec2 vR;varying vec3 vW;').replace('#include <begin_vertex>','#include <begin_vertex>\nvR=uv;vW=position;'+names.map(n=>`v_${n}=${n};`).join(''));
  s.fragmentShader=s.fragmentShader.replace('#include <common>','#include <common>\n'+names.map(n=>`varying float v_${n};`).join('')+'varying vec2 vR;varying vec3 vW;')};
 const[aCol,aNor]=asphalt();

 const road=new T3.MeshStandardMaterial({normalMap:aNor,normalScale:new T3.Vector2(.7,.7),roughness:.9});
 shade(road,s=>{vary(['ln'])(s);s.uniforms.tA={value:aCol};s.vertexShader=s.vertexShader.replace('#include <uv_vertex>','#include <uv_vertex>\n#ifdef USE_NORMALMAP\nvNormalMapUv=uv*.45;\n#endif');
  s.fragmentShader=s.fragmentShader.replace('#include <common>','#include <common>\nuniform sampler2D tA;float rub;').replace('#include <map_fragment>',`
   float l=vR.x,sD=vR.y;float a=texture2D(tA,vR*.45).r,b=texture2D(tA,vR*vec2(.031,.011)).r,c=texture2D(tA,vR*vec2(.17,.004)).r;
   vec3 col=vec3(.098,.099,.104)*(.45+a*1.05)*(.72+b*.6);
   float d=(l-v_ln);rub=(exp(-pow(abs(d-.8)/.55,2.))+exp(-pow(abs(d+.8)/.55,2.)))*.55+exp(-d*d*.16)*.3;rub*=.65+c*.6;col*=1.-.62*clamp(rub,0.,1.);
   col*=1.-.35*smoothstep(.035,.0,abs(l-.02)); // paving seam
   float aa=fwidth(l)+.004,wear=.72+.4*a;
   float w=smoothstep(.09+aa,.09,abs(abs(l)-6.27));
   float sF=fwidth(sD)+.004;
   float st=smoothstep(.75+sF,.75,abs(sD-.75))*step(abs(l),6.2);float ck=step(.5,fract(l*.8))==step(.5,fract(sD*1.333/2.))?1.:0.;
   col=mix(col,mix(vec3(.02),vec3(.72),ck),st*.95);
   float back=${T.L.toFixed(2)}-sD-6.4,g=floor(back/8.5),fr=back-g*8.5,side=mod(g,2.)<.5?-2.7:2.7; // grid boxes
   if(g>=0.&&g<8.){float lx=abs(l-side);float bx=max(smoothstep(.07+sF,.07,abs(fr-.1))*step(lx,1.25),smoothstep(.06+aa,.06,abs(lx-1.2))*step(fr,1.6)*step(0.,fr));w=max(w,bx);}
   col=mix(col,vec3(.62,.62,.6)*wear,w*.92);${night?'col*='+POOL+';':''}diffuseColor.rgb=col;`)
   .replace('#include <roughnessmap_fragment>','float roughnessFactor=mix(.93,.62,clamp(rub,0.,1.)*.8)-w*.25'+(night?'-.18':'')+';')});
 ribbon(road,()=>[-HALF,-2.2,2.2,HALF],()=>0,{ln:i=>T.line[i]});

 const curb=shade(new T3.MeshStandardMaterial({roughness:.7}),s=>{vary([])(s);s.uniforms.tA={value:aCol};s.fragmentShader=s.fragmentShader.replace('#include <common>','#include <common>\nuniform sampler2D tA;').replace('#include <map_fragment>',`
  float q=fract(vR.y/3.),f=fwidth(vR.y/3.);float k=smoothstep(.5-f,.5+f,q)-smoothstep(1.-f,1.,q)+smoothstep(f,0.,q);float n=texture2D(tA,vR*.3).r,n2=texture2D(tA,vR*vec2(.12,.02)).r;
  float edge=smoothstep(6.45,7.,abs(vR.x));vec3 c=mix(vec3(.66,.65,.62),vec3(.52,.022,.018),k);diffuseColor.rgb=mix(vec3(.05),c,clamp(.35+edge*.5+n2*.4,0.,1.))*(.6+.6*n);`)});
 for(const sd of[-1,1])ribbon(curb,()=>[HALF-.02,HALF+.25,HALF+CURB,HALF+CURB+.12].map(x=>x*sd),(i,l,c)=>[.004,.035,.075,-.04][c],null,{keep:i=>(sd>0?T.curbR:T.curbL)[i]>.5});

 const turf=(m,names)=>shade(m,s=>{vary(names)(s);s.uniforms.tG={value:A.grass};s.uniforms.tA={value:aCol};s.fragmentShader=s.fragmentShader.replace('#include <common>','#include <common>\nuniform sampler2D tG,tA;').replace('#include <map_fragment>',`
  vec2 p=vW.xz;vec3 g1=texture2D(tG,p*.23).rgb,g2=texture2D(tG,p.yx*.041+.3).rgb,g3=texture2D(tG,p*.0071).rgb;
  ${GROUND[look]}
  ${names.length&&night?'col*='+POOL+';':''}${names.length&&!night?`float o=abs(vR.x)-${HALF.toFixed(1)};float band=smoothstep(-.08,.08,sin(o*1.57+.4));col*=mix(1.,mix(${look==='canyon'?'1.,1.':'.86,1.16'},band),smoothstep(1.6,2.4,o)*smoothstep(13.,9.,o));
  float n=texture2D(tA,p*.35).r,n2=texture2D(tA,p*.05).r;vec3 dirt=vec3(.17,.125,.08)*(.5+n);col=mix(col,dirt,smoothstep(1.3,.1,o-n2*.9)*.85);
  float gv=smoothstep(.45,.55,v_gv*sign(vR.x)+(n2-.5)*.25)*smoothstep(2.6,3.1,o+n2*.6);vec3 gc=vec3(.47,.40,.31)*(.35+1.1*n)*(.8+.4*sin(vR.y*3.+n2*3.)*.25+.2);col=mix(col,gc,gv);`:''}
  diffuseColor.rgb=col;`)});
 const verge=turf(new T3.MeshStandardMaterial({roughness:1,envMapIntensity:.75}),['gv']);
 for(const sd of[-1,1])ribbon(verge,i=>{const w=(sd>0?T.wallR:T.wallL)[i];return[HALF-.15,HALF+.7,HALF+1.6,lerp(HALF+1.6,w,.5),w+1,w+6,w+16].map(x=>x*sd)},(i,l,c)=>[-.03,-.02,0,0,0,-.2,-3.4][c],{gv:i=>T.gravel[i]});

 // ---- hills
 const wallAt=(i,sd)=>(sd>0?T.wallR:T.wallL)[i];
 const near=(x,z)=>{let b=1e12,bi=0;for(let i=0;i<T.N;i+=6){const d=(x-T.x[i])**2+(z-T.z[i])**2;if(d<b)b=d,bi=i}return[Math.sqrt(b),bi]};
 let x0=1e9,x1=-1e9,z0=1e9,z1=-1e9;for(let i=0;i<T.N;i++){x0=Math.min(x0,T.x[i]);x1=Math.max(x1,T.x[i]);z0=Math.min(z0,T.z[i]);z1=Math.max(z1,T.z[i])}
 const hill=(x,z)=>{const[d,i]=near(x,z),far=smooth(170,900,d);let n;const f1=fbm(x*.0062+3,z*.0062)-.42;
  if(look==='pine'){const r=1-Math.abs(fbm(x*.0034+1,z*.0034)*2-1);n=f1*50+smooth(90,520,d)*r*r*210-10}
  else if(look==='canyon'){const m=fbm(x*.0052+11,z*.0052+5);n=f1*10+smooth(45,130,d)*(smooth(.52,.56,m)*30+smooth(.6,.635,m)*36+far*smooth(.5,.54,m)*45)}
  else if(night)n=-1-far*14;else n=f1*44+far*fbm(x*.0021,z*.0021+9)*95;return lerp(T.y[i]-(d<30?1.7:1.7*(1-smooth(30,48,d))),n,smooth(34,look==='canyon'?120:230,d))};
 {const G=150,m=760,n=(G+1)**2,pos=new Float32Array(n*3),idx=[];const ax=(t,a,b)=>{const c=(t-.5)*2;const u=.5+.5*(.62*c+.38*c*c*c);return lerp(a-m,b+m,u)};
  for(let j=0;j<=G;j++)for(let i=0;i<=G;i++){const x=ax(i/G,x0,x1),z=ax(j/G,z0,z1);pos.set([x,hill(x,z),z],(j*(G+1)+i)*3);if(i<G&&j<G){const p=j*(G+1)+i;idx.push(p,p+G+1,p+1,p+1,p+G+1,p+G+2)}}
  const g=new T3.BufferGeometry();g.setAttribute('position',new T3.BufferAttribute(pos,3));g.setAttribute('uv',new T3.BufferAttribute(new Float32Array(n*2),2));g.setIndex(idx);g.computeVertexNormals();scene.add(new T3.Mesh(g,turf(new T3.MeshStandardMaterial({roughness:1,envMapIntensity:.75}),[])))
 }
 // ---- things built from boxes, merged per material
 const bins={};const put=(mat,g,x=0,y=0,z=0,h=0)=>{g.rotateY(h).translate(x,y,z);(bins[mat]??=[]).push(g.index?g.toNonIndexed():g)};
 const box=(w,h,d)=>new T3.BoxGeometry(w,h,d);
 const local=(s,lat)=>{const p=pointAt(T,s,lat);return p};
 // armco barriers
 const steel=shade(new T3.MeshStandardMaterial({color:night?0xb7b4ac:0xb9b8b2,metalness:night?0:.45,roughness:.55,envMapIntensity:.7,side:T3.DoubleSide}));
 {const prof=night?[[0,0],[.05,.2],[.2,.35],[.26,.9],[.2,.94],[.05,.94],[0,.94],[0,.9]]:[[.0,.42],[.07,.47],[.07,.55],[.0,.6],[.0,.66],[.07,.71],[.07,.79],[0,.84]];const posts=[];
  for(const sd of[-1,1])for(let q=0;q<PIECES;q++){const a=Math.floor(q*T.N/PIECES),b=Math.floor((q+1)*T.N/PIECES),pos=[],idx=[];let row=0;
   for(let i=a;i<=b;i+=2){if(i>b-2)i=b;const j=i%T.N,w=wallAt(j,sd);for(const[o,y]of prof){const l=(w+.1-o)*sd;pos.push(T.x[j]-T.tz[j]*l,groundY(T,j,w*sd)+y,T.z[j]+T.tx[j]*l)}if(row)for(let c=0;c<7;c++){const p=row*8+c;idx.push(p-8,p,p-7,p-7,p,p+1)}row++;if(i<b)posts.push(j,sd)}
   const g=new T3.BufferGeometry();g.setAttribute('position',new T3.Float32BufferAttribute(pos,3));g.setIndex(idx);g.computeVertexNormals();scene.add(new T3.Mesh(g,steel))}
  const n=posts.length/2,im=new T3.InstancedMesh(box(.12,1.1,.14).translate(0,.3,0),new T3.MeshStandardMaterial({color:0x6d6a64,roughness:.8}),n),M=new T3.Matrix4();for(let i=0;i<n;i++){const j=posts[i*2],sd=posts[i*2+1],l=(wallAt(j,sd)+.2)*sd;M.makeTranslation(T.x[j]-T.tz[j]*l,groundY(T,j,l),T.z[j]+T.tx[j]*l);im.setMatrixAt(i,M)}im.frustumCulled=false;scene.add(im)}
 // tyre walls where the gravel is
 const tyreT=canvasTex(256,128,(g,w,h)=>{for(let i=0;i<4;i++){g.fillStyle=i%4<2?'#b51a1a':'#d9d7d0';g.fillRect(i*64,0,64,h);for(let k=0;k<5;k++){const gr=g.createLinearGradient(0,k*26,0,k*26+26);gr.addColorStop(0,'#0008');gr.addColorStop(.4,'#0000');gr.addColorStop(1,'#000c');g.fillStyle=gr;g.fillRect(i*64,k*26,64,26)}const s=g.createLinearGradient(i*64,0,i*64+64,0);s.addColorStop(0,'#000a');s.addColorStop(.5,'#0000');s.addColorStop(1,'#000a');g.fillStyle=s;g.fillRect(i*64,0,64,h)}});tyreT.wrapS=T3.RepeatWrapping;
 const tyreM=shade(new T3.MeshStandardMaterial({map:tyreT,roughness:.85,side:T3.DoubleSide}));
 for(let q=0;q<PIECES;q++)for(const sd of[-1,1]){const a=Math.floor(q*T.N/PIECES),b=Math.floor((q+1)*T.N/PIECES),pos=[],uv=[],idx=[];for(let i=a;i<=b;i++){const j=i%T.N,w=wallAt(j,sd)-.1;for(const[l,y,v]of[[w-.75,0,0],[w-.7,1.05,1],[w,1.05,1.3]]){const k=l*sd;pos.push(T.x[j]-T.tz[j]*k,groundY(T,j,k)+y,T.z[j]+T.tx[j]*k);uv.push(i*T.ds/2.6,v)}if(i<b&&T.gravel[j]*sd>.55){const p=(i-a)*3;for(const c of[0,1])idx.push(p+c,p+c+3,p+c+1,p+c+1,p+c+3,p+c+4)}}
  if(!idx.length)continue;const g=new T3.BufferGeometry();g.setAttribute('position',new T3.Float32BufferAttribute(pos,3));g.setAttribute('uv',new T3.Float32BufferAttribute(uv,2));g.setIndex(idx);g.computeVertexNormals();scene.add(new T3.Mesh(g,tyreM))}

 // sponsor boards (all invented)
 const ADS=[['SUNRISE GT','#f4f1e8','#c3271b'],['VOLTIQ energy','#0c2d57','#ffd23f'],['kestrel tyres','#f2c200','#151515'],['Bolt & Badger','#1d6b4f','#f5f0df'],['HALCYON OIL','#e9e6df','#164a9c'],['Pip’s Pancakes','#d8442b','#fff3d6'],['NORTHLINE','#15171a','#e9ecef'],['meadow ring','#5a8f2e','#ffffff']];
 const adT=canvasTex(1024,1024,(g,w,h)=>{g.textAlign='center';g.textBaseline='middle';ADS.forEach(([t,b,f],i)=>{const y=i*128;g.fillStyle=b;g.fillRect(0,y,w,128);g.fillStyle=f;g.font='italic 700 88px "Saira Condensed",sans-serif';g.fillText(t,w/2,y+68,960);g.fillRect(24,y+24,60,80*0+6);g.fillRect(w-84,y+98,60,6)})});
 const adUV=(g,k,faces=1)=>{const u=g.attributes.uv;for(let i=0;i<u.count;i++)u.setY(i,1-(k+1-u.getY(i))/8);return g};
 const board=(s,lat,k,w=8,h=1,y=.75)=>{const p=local(s,lat),sd=Math.sign(lat);put('ad',adUV(new T3.PlaneGeometry(w,h),k),p.x,p.y+y+h/2-.4,p.z,p.h+(sd>0?Math.PI/2:-Math.PI/2));put('dark',box(.08,h+.5,w),p.x+-p.tz*.09*sd,p.y+h/2+.05,p.z+p.tx*.09*sd,p.h)};
 for(let i=0,k=0;i<T.N;i+=1){const c=Math.abs(T.k[i]);if(i%5===0){const s=i*T.ds;if(s<440||s>T.L-120){if(i%5===0&&i%10===0)board(s,-(wallAt(i,-1)+.55),(k++*3)%8,8.4,.9,.95)}else if(i%50<35&&noise(i*.013,4)>.42){const sd=T.gravel[i]>.5?1:T.gravel[i]<-.5?-1:noise(i*.004,9)>.5?1:-1;board(s,(wallAt(i,sd)+.6)*sd,(i/5|0)*3%8,8.6,1,.95)}}}

 // grandstand, crowd
 {const P=[],sLen=150,s0=20;for(let r=0;r<11;r++)for(let k=0;k<5;k++){const p=local(s0+(k+.5)*sLen/5,-(19.5+r*.95));put('concrete',box(1,.5+r*.52,sLen/5+.1),p.x,p.y+(.5+r*.52)/2,p.z,p.h)}
  for(let k=0;k<=10;k++){const p=local(s0+k*sLen/10,-30.4);put('dark',box(.35,11,.35),p.x,p.y+5.5,p.z,p.h);const q=local(s0+k*sLen/10,-24);put('dark',box(13.5,.3,.25).rotateZ(-.09),q.x,q.y+10.9,q.z,q.h)}
  for(let k=0;k<5;k++){const p=local(s0+(k+.5)*sLen/5,-24);put('white',box(14.5,.18,sLen/5+.05).rotateZ(-.09),p.x,p.y+11.2,p.z,p.h);const e=local(s0+(k+.5)*sLen/5,-16.9);put('ad',adUV(new T3.PlaneGeometry(sLen/5,1.3),[0,2,4,1,7][k]),e.x,e.y+10.4,e.z,e.h-Math.PI/2)}
  const w=[];for(let r=0;r<11;r++)for(let q=0;q<sLen/.62;q++)if(rnd()<.8){const p=local(s0+q*.62+rnd()*.15,-(19.5+r*.95));w.push([p.x,p.y+.5+r*.52,p.z,p.h-Math.PI/2+(rnd()-.5)*.6])}
  const body=T3.mergeGeometries([new T3.CapsuleGeometry(.19,.42,1,5).translate(0,.42,0),new T3.SphereGeometry(.12,5,3).translate(0,.95,.02)].map((g,i)=>{g=g.toNonIndexed();g.deleteAttribute('uv');const n=g.attributes.position.count;g.setAttribute('color',new T3.Float32BufferAttribute(Array.from({length:n},()=>i?[.62,.42,.31]:[1,1,1]).flat(),3));return g}));
  const im=new T3.InstancedMesh(body,new T3.MeshLambertMaterial({vertexColors:true}),w.length),O=new T3.Object3D(),c=new T3.Color(),pal=['#c22','#1b4b9b','#eee','#222','#e8b21a','#2f7d4a','#e4e0d5','#7a8790','#d2612a','#355'];w.forEach((p,i)=>{O.position.set(p[0],p[1]-.12,p[2]);O.rotation.y=p[3];O.scale.setScalar(.9+rnd()*.25);O.updateMatrix();im.setMatrixAt(i,O.matrix);im.setColorAt(i,c.set(pal[rnd()*pal.length|0]))});scene.add(im)}
 // pit building
 {const L0=-70,len=200,n=20;const fac=canvasTex(512,512,(g,w,h)=>{g.fillStyle='#dcdad3';g.fillRect(0,0,w,h);g.fillStyle='#23282d';g.fillRect(0,20,w,150);const gr=g.createLinearGradient(0,20,0,170);gr.addColorStop(0,'#8fa6b8');gr.addColorStop(1,'#2b3640');g.fillStyle=gr;for(let i=0;i<4;i++)g.fillRect(i*128+4,26,120,138);g.fillStyle='#b9b6ae';g.fillRect(0,186,w,6);g.fillStyle='#c3271b';g.fillRect(0,196,w,16);g.fillStyle='#1a1c1e';g.fillRect(40,236,432,276);const d=g.createLinearGradient(0,236,0,512);d.addColorStop(0,'#5a5f62');d.addColorStop(.5,'#2a2d2f');d.addColorStop(1,'#3a3c3d');g.fillStyle=d;g.fillRect(52,246,408,266);g.fillStyle='#fff8d8';g.fillRect(80,262,130,7);g.fillRect(300,262,130,7);g.fillStyle='#8a1f18';g.fillRect(52,440,408,20)});
  bins.facT=fac;for(let k=0;k<n;k++){const s=L0+(k+.5)*len/n,p=local(s,26);const g=new T3.PlaneGeometry(len/n+.02,8.4);const q=local(s,22);put('fac',g,q.x,q.y+4.2,q.z,q.h+Math.PI/2);put('concrete',box(9,8.3,len/n+.02),p.x+-p.tz*.6,p.y+4.15,p.z+p.tx*.6,p.h);put('white',box(12.5,.3,len/n+.02),p.x+p.tz*1.2,p.y+8.6,p.z-p.tx*1.2,p.h);if(k%2)put('dark',box(2.2,1.2,2.2),p.x,p.y+9.3,p.z,p.h);
   const a=local(s,16.8);put('tar',box(9.6,.06,len/n+.05),a.x,a.y+.06,a.z,a.h)}
  for(let k=0;k<12;k++){const p=local(L0+8+k*17,20.2),c=['#c3271b','#f2c200','#164a9c','#fff'][k%4];put('dark',box(.08,5,.08),p.x,p.y+11,p.z);const f=new T3.PlaneGeometry(2.6,1.4,6,1),a=f.attributes.position;for(let i=0;i<a.count;i++)a.setZ(i,Math.sin(a.getX(i)*2.2+k)*.18);put('flag'+c,f,p.x+1.35,p.y+12.7,p.z)}}
 // start gantry with lights
 const lamps=[];
 const arch=(s,k,h=6.6)=>{for(const l of[-10.6,10.6]){const p=local(s,l);put('dark',box(.5,h+1.4,.5),p.x,p.y+(h+1.4)/2,p.z,p.h)}const p=local(s,0);put('dark',box(21.6,.25,.7),p.x,p.y+h,p.z,p.h);put('dark',box(21.6,.25,.7),p.x,p.y+h+1.5,p.z,p.h);for(const d of[-1,1])put('ad',adUV(new T3.PlaneGeometry(21,1.3),k),p.x+p.tx*.37*d,p.y+h+.75,p.z+p.tz*.37*d,p.h+(d>0?0:Math.PI));return p};
 {const p=arch(3,0);const g=new T3.SphereGeometry(.2,12,8);const bk=local(2.5,0);put('dark',box(5.4,.75,.2),bk.x,bk.y+6.05,bk.z,bk.h);for(let i=0;i<5;i++){const m=new T3.Mesh(g,new T3.MeshStandardMaterial({color:0x220303,emissive:0xff1505,emissiveIntensity:0,roughness:.3})),q=local(2.35,-2+i);m.position.set(q.x,q.y+6.05,q.z);scene.add(m);lamps.push(m)}}
 arch(T.L*.36,2);arch(T.L*.66,1);
 // braking boards
 const bT=canvasTex(384,128,g=>['150','100','50'].forEach((t,i)=>{g.fillStyle='#f5f4ef';g.fillRect(i*128,0,128,128);g.fillStyle='#c3271b';for(let k=0;k<3-i;k++)g.fillRect(i*128,100-k*13,128,8);g.fillStyle='#111';g.font='700 66px "Saira Condensed",sans-serif';g.textAlign='center';g.fillText(t,i*128+64,62)}));
 for(let i=0,last=-999;i<T.N;i++){const k=T.gravel[i];if(Math.abs(k)>.5&&i-last>120){last=i;const s=i*T.ds+12;[150,100,50].forEach((d,q)=>{const sd=Math.sign(k),p=local(s-d,sd*(HALF+2.6)),g=new T3.PlaneGeometry(1.1,1.1),u=g.attributes.uv;for(let e=0;e<4;e++)u.setX(e,(u.getX(e)+q)/3);put('brk',g,p.x,p.y+1.35,p.z,p.h+Math.PI);put('dark',box(.08,1.9,.05),p.x+p.tx*.05,p.y+.95,p.z+p.tz*.05,p.h)})}else if(Math.abs(k)>.5)last=i}
 // marshal huts
 for(let q=0;q<9;q++){const s=300+q*310,i=Math.floor(s/T.ds)%T.N,sd=q%2?1:-1,p=local(s,sd*(wallAt(i,sd)+3.6));if(s<450)continue;put('orange',box(1.8,2.3,1.8),p.x,p.y+1.2,p.z,p.h);put('white',box(2.4,.12,2.4),p.x,p.y+2.45,p.z,p.h)}
 if(look==='canyon')for(let q=0,n=0;q<4000&&n<230;q++){const s=rnd()*T.L,i=Math.floor(s/T.ds)%T.N,sd=rnd()<.5?-1:1,st=s<450||s>T.L-140,l=wallAt(i,sd)+(st?38:5)+rnd()**2*90,p=pointAt(T,s,l*sd);if(near(p.x,p.z)[0]<wallAt(i,sd)+4)continue;n++;const r=.6+rnd()**3*5,g=new T3.IcosahedronGeometry(r,1),a=g.attributes.position;for(let e=0;e<a.count;e++){const v=V(a.getX(e),a.getY(e),a.getZ(e)),m=.72+.5*hash(Math.round(v.x*9/r)+n,Math.round(v.y*9/r)+Math.round(v.z*9/r)*7);a.setXYZ(e,v.x*m,v.y*m*.75,v.z*m)}put('rock',g,p.x,hill(p.x,p.z)+r*.15,p.z)}
 if(night){const glow=[];for(let s=0,q=0;s<T.L-15;s+=30,q++){const i=Math.floor(s/T.ds)%T.N,sd=q%2?1:-1,w=wallAt(i,sd)+.8,p=local(s,sd*w),a=local(s,sd*(w-2.6)),b=local(s,sd*(w-1.3));put('dark',box(.2,9.4,.2),p.x,p.y+4.7,p.z,p.h);put('dark',box(2.7,.12,.14),b.x,b.y+9.3,b.z,b.h);put('lamp',box(1.1,.1,.4),a.x,a.y+9.2,a.z,a.h);glow.push(a.x,a.y+9.1,a.z)}
  const g=new T3.BufferGeometry();g.setAttribute('position',new T3.Float32BufferAttribute(glow,3));const t=canvasTex(64,64,c=>{const r=c.createRadialGradient(32,32,0,32,32,32);r.addColorStop(0,'#fff');r.addColorStop(.15,'#ffe9c0a0');r.addColorStop(1,'#ffcf8000');c.fillStyle=r;c.fillRect(0,0,64,64)});const m=new T3.Points(g,new T3.PointsMaterial({map:t,size:5.5,transparent:true,depthWrite:false,blending:T3.AdditiveBlending,opacity:.55,fog:false}));m.frustumCulled=false;m.renderOrder=5;scene.add(m)}
 const mats={dark:{color:0x24272a,roughness:.6,metalness:.3},white:{color:0xdfddd6,roughness:.6},concrete:{color:0x9b9890,roughness:.9},tar:{color:0x3a3b3d,roughness:.95},orange:{color:0xd2541a,roughness:.7},ad:{map:adT,roughness:.55,...(night&&{emissive:0xffffff,emissiveMap:adT,emissiveIntensity:.75})},fac:{map:bins.facT,roughness:.35,...(night&&{emissive:0xffffff,emissiveMap:bins.facT,emissiveIntensity:.35})},rock:{color:0x9a5532,roughness:.95,flatShading:true},lamp:{color:0xffffff,emissive:0xfff0d0,emissiveIntensity:5},brk:{map:bT,roughness:.6}};delete bins.facT;
 for(const k in bins){const g=T3.mergeGeometries(bins[k]);const o=k.startsWith('flag')?{color:k.slice(4),side:T3.DoubleSide,roughness:.8}:mats[k];const m=new T3.Mesh(g,shade(new T3.MeshStandardMaterial(o)));m.receiveShadow=k==='tar';scene.add(m);if(/dark|white|concrete|orange|ad/.test(k))casters.push(m)}
 // fence in front of the crowd
 const fT=canvasTex(64,64,g=>{g.clearRect(0,0,64,64);g.strokeStyle='#8d9296';g.lineWidth=3;g.beginPath();g.moveTo(0,0);g.lineTo(64,64);g.moveTo(64,0);g.lineTo(0,64);g.stroke()});fT.wrapS=fT.wrapT=T3.RepeatWrapping;
 {const pos=[],uv=[],idx=[];let r=0;for(let s=-60;s<=420;s+=4){const p=local(s,-13.4);pos.push(p.x,p.y+.8,p.z,p.x,p.y+4.2,p.z);uv.push(s*3,0,s*3,10);if(r)idx.push(r*2-2,r*2,r*2-1,r*2-1,r*2,r*2+1);r++}const g=new T3.BufferGeometry();g.setAttribute('position',new T3.Float32BufferAttribute(pos,3));g.setAttribute('uv',new T3.Float32BufferAttribute(uv,2));g.setIndex(idx);g.computeVertexNormals();scene.add(new T3.Mesh(g,new T3.MeshLambertMaterial({map:fT,transparent:true,opacity:.8,side:T3.DoubleSide,depthWrite:false})))}

 // ---- the city at night
 if(night){const win=(lit)=>canvasTex(256,512,(g,w,h)=>{let q=11;const R=()=>(q=(q*16807)%2147483647)/2147483647;g.fillStyle=lit?'#000':'#3a3d46';g.fillRect(0,0,w,h);for(let y=0;y<16;y++){const row=R();for(let x=0;x<8;x++){const on=R()<(row>.75?.75:.3),c=['#ffd796','#ffe9c4','#bcd6ff','#ffc06a'][R()*4|0];g.globalAlpha=lit?.35+R()*.65:1;g.fillStyle=lit?(on?c:'#020305'):'#15181f';g.fillRect(x*32+5,y*32+7,22,17)}}g.globalAlpha=1});
  const mt=win(false),et=win(true);for(const t of[mt,et])t.wrapS=t.wrapT=T3.RepeatWrapping;const gs=[],put2=(x,z,w,d,h,r)=>{const g=new T3.BoxGeometry(w,h,d),u=g.attributes.uv,o=Math.floor(rnd()*8)/8,o2=Math.floor(rnd()*16)/16;for(let i=0;i<24;i++){const f=i>>2,top=f===2||f===3,W=f<2?d:w;u.setXY(i,top?.01:u.getX(i)*Math.max(1,Math.round(W/3))/8+o,top?.01:u.getY(i)*Math.max(1,Math.round(h/3))/16+o2)}g.rotateY(r).translate(x,h/2-2,z);gs.push(g)};
  let n=0;for(let q=0;q<9000&&n<330;q++){const s=rnd()*T.L,sd=rnd()<.5?-1:1,w=11+rnd()*16,d=11+rnd()*16,off=(s<470||s>T.L-140?44:15)+rnd()**2*190+Math.max(w,d)*.7,p=pointAt(T,s,sd*off);if(near(p.x,p.z)[0]<off-3)continue;let ok=1;for(const g of gs)if((g.c[0]-p.x)**2+(g.c[1]-p.z)**2<(g.c[2]+Math.max(w,d)*.62)**2){ok=0;break}if(!ok)continue;const h=rnd()<.14?45+rnd()*55:9+rnd()*24;put2(p.x,p.z,w,d,h+off*.08,p.h);gs.at(-1).c=[p.x,p.z,Math.max(w,d)*.62];n++}
  const m=new T3.Mesh(T3.mergeGeometries(gs),new T3.MeshStandardMaterial({map:mt,emissive:0xffffff,emissiveMap:et,emissiveIntensity:1.25,roughness:.6}));scene.add(m)}
 // ---- trees: crossed pictures, grouped by area
 const treeM=shade(new T3.MeshLambertMaterial({color:look==='canyon'?0xc9b089:0xffffff,map:A.trees,side:T3.DoubleSide,alphaTest:.32,alphaToCoverage:true}),s=>{s.fragmentShader=s.fragmentShader.replace('#include <normal_fragment_begin>','vec3 normal=normalize(vNormal);vec3 nonPerturbedNormal=normal;').replace('#include <lights_fragment_end>','#include <lights_fragment_end>\nreflectedLight.directDiffuse*=1.25;')});
 treeM.onBeforeCompile=(f=>(s,r)=>{f(s,r);s.fragmentShader=s.fragmentShader.replace('float shd=1.-.9*','float shd=1.-.0*')})(treeM.onBeforeCompile);
 {const cells={};let n=0;const tree=(x,z,ty,h)=>{const y=hill(x,z)-.35,key=(x/230|0)+','+(z/230|0),c=cells[key]??={p:[],n:[],u:[],i:[]},rot=rnd()*Math.PI,half=h/2,u0=(ty%2)*.5,v0=ty>1?0:.5;
   for(let q=0;q<2;q++){const a=rot+q*Math.PI/2,dx=Math.cos(a)*half,dz=Math.sin(a)*half,b=c.p.length/3,fl=rnd()<.5;for(const[s,t]of[[-1,0],[1,0],[-1,1],[1,1]]){c.p.push(x+dx*s,y+t*h,z+dz*s);const N=V(dx*s/half*.75,.35+t*.7,dz*s/half*.75).normalize();c.n.push(N.x,N.y,N.z);c.u.push(u0+(((fl?-s:s)+1)/2)*.5,v0+t*.5)}c.i.push(b,b+1,b+2,b+2,b+1,b+3)}n++};
  let tries=0;const most={meadow:2700,pine:4200,canyon:520,night:0}[look];while(n<most&&tries++<60000){const x=lerp(x0-330,x1+330,rnd()),z=lerp(z0-330,z1+330,rnd()),[d,i]=near(x,z);const s=i*T.ds;const min=((s<470||s>T.L-140)?52:29);if(d<min+rnd()*5)continue;if(look==='canyon'){tree(x,z,3,1.2+rnd()*2.6);continue}const dens=fbm(x*.011+20,z*.011)+(look==='pine'?.09:0);if(dens<.47+(d>150?.04:-.045)*1+(rnd()-.5)*.12)continue;
   const ty=look==='pine'?(rnd()<.95?2:0):noise(x*.006,z*.006+40)>.52?(rnd()<.85?2:0):(rnd()<.12?2:rnd()<.5?0:1);tree(x,z,ty,ty===2?13+rnd()*11:10+rnd()*8);if(rnd()<.35)tree(x+rnd()*6-3,z+rnd()*6-3,3,2.5+rnd()*2.5)}
  for(const k in cells){const c=cells[k],g=new T3.BufferGeometry();g.setAttribute('position',new T3.Float32BufferAttribute(c.p,3));g.setAttribute('normal',new T3.Float32BufferAttribute(c.n,3));g.setAttribute('uv',new T3.Float32BufferAttribute(c.u,2));g.setIndex(c.i);const m=new T3.Mesh(g,treeM);scene.add(m);casters.push(m)}}
 // ---- long grass by the barriers
 scene.userData.tufts=[];if(!night){const b=[],nn=[],cc=[];for(let i=0;i<7;i++){const a=i*2.4,r=.05+.16*hash(i,2),x=Math.cos(a)*r,z=Math.sin(a)*r,h=.22+.3*hash(i,5),w=.022,lx=Math.cos(a)*h*.45,lz=Math.sin(a)*h*.45,px=-Math.sin(a)*w,pz=Math.cos(a)*w;b.push(x-px,0,z-pz,x+px,0,z+pz,x+lx,h,z+lz);for(let k=0;k<3;k++)nn.push(lx*.6,1,lz*.6);cc.push(.45,.5,.4,.45,.5,.4,1.25,1.2,.9)}
  const g=new T3.BufferGeometry();g.setAttribute('position',new T3.Float32BufferAttribute(b,3));g.setAttribute('normal',new T3.Float32BufferAttribute(nn,3));g.setAttribute('color',new T3.Float32BufferAttribute(cc,3));
  const m=shade(new T3.MeshLambertMaterial({vertexColors:true,side:T3.DoubleSide}),s=>{s.fragmentShader=s.fragmentShader.replace('#include <normal_fragment_begin>','vec3 normal=normalize(vNormal);vec3 nonPerturbedNormal=normal; ')});
  const O=new T3.Object3D(),col=new T3.Color(),Q=52;for(let q=0;q<Q;q++){const a=q*T.L/Q,len=T.L/Q,n=look==='canyon'?200:720,im=new T3.InstancedMesh(g,m,n);for(let k=0;k<n;k++){const s=a+rnd()*len,i=Math.floor(s/T.ds)%T.N,sd=rnd()<.5?-1:1,w=wallAt(i,sd),st=s<440||s>T.L-110;let l=w-1.6*rnd()**2+(rnd()<.55?rnd()*6:0);if(T.gravel[i]*sd>.4||st)l=w+.4+rnd()*3;if(st&&sd>0)l=-60;const p=pointAt(T,s,l*sd);O.position.set(p.x,p.y-(l>w+1?.04*(l-w-1):0),p.z);O.rotation.y=rnd()*6.3;O.scale.set(1+rnd()*.7,.6+rnd()*.9,1+rnd()*.7);O.updateMatrix();im.setMatrixAt(k,O.matrix);const t=rnd();im.setColorAt(k,look==='canyon'?col.setRGB(.42+t*.15,.3+t*.1,.13):col.setRGB(.13+t*.12,.17+t*.07,.045+t*.03))}im.computeBoundingSphere();scene.add(im);scene.userData.tufts.push(im)}}

 // ---- take the shadow picture
 {const cam=new T3.OrthographicCamera(),c=V((x0+x1)/2,0,(z0+z1)/2);cam.position.copy(c).addScaledVector(SUN,1500);cam.up.set(0,1,0);cam.lookAt(c);cam.updateMatrixWorld();cam.matrixWorldInverse.copy(cam.matrixWorld).invert();
  let a=[1e9,-1e9,1e9,-1e9];for(let i=0;i<T.N;i+=4)for(const l of[-45,45]){const p=V(T.x[i]-T.tz[i]*l,T.y[i],T.z[i]+T.tx[i]*l).applyMatrix4(cam.matrixWorldInverse);a=[Math.min(a[0],p.x),Math.max(a[1],p.x),Math.min(a[2],p.y),Math.max(a[3],p.y)]}
  Object.assign(cam,{left:a[0],right:a[1],bottom:a[2],top:a[3],near:1,far:3000});cam.updateProjectionMatrix();
  const big=renderer.capabilities.maxTextureSize>=4096?4096:2048,rt=new T3.WebGLRenderTarget(big,big/2,{generateMipmaps:true,minFilter:T3.LinearMipmapLinearFilter,depthBuffer:false,format:T3.RedFormat});rt.texture.anisotropy=4;
  const s2=new T3.Scene,mt=new T3.MeshBasicMaterial({map:A.trees,alphaTest:.4,side:T3.DoubleSide,toneMapped:false}),ms=new T3.MeshBasicMaterial({color:0xffffff,side:T3.DoubleSide,toneMapped:false});
  mt.onBeforeCompile=s=>{s.fragmentShader=s.fragmentShader.replace('#include <opaque_fragment>','gl_FragColor=vec4(.92);')};
  for(const m of casters)s2.add(new T3.Mesh(m.geometry,m.material===treeM?mt:ms));
  const cc=new T3.Color();renderer.getClearColor(cc);const ca=renderer.getClearAlpha();renderer.setRenderTarget(rt);renderer.setClearColor(0,1);renderer.clear();renderer.render(s2,cam);renderer.setRenderTarget(null);renderer.setClearColor(cc,ca);
  S.value=rt.texture;rtKeep=rt;SM.value.multiplyMatrices(cam.projectionMatrix,cam.matrixWorldInverse)}

 // ---- coloured racing line: green = go, red = brake
 const guide=new T3.ShaderMaterial({transparent:true,depthWrite:false,polygonOffset:true,polygonOffsetFactor:-2,polygonOffsetUnits:-2,uniforms:{s:{value:0},v:{value:0},L:{value:T.L}},
  vertexShader:'attribute float tv;varying vec2 u;varying float t;void main(){u=uv;t=tv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
  fragmentShader:`uniform float s,v,L;varying vec2 u;varying float t;void main(){float d=mod(u.y-s,L);if(d>150.||d<5.)discard;float need=(v*v-t*t)/(2.*max(d,4.));float r=smoothstep(2.,9.5,need);
   float ch=fract((u.y-abs(u.x)*1.1)/2.4);float a=smoothstep(.0,.08,ch)*smoothstep(.62,.54,ch)*smoothstep(1.,.86,abs(u.x));vec3 c=r<.5?mix(vec3(.12,.85,.35),vec3(1.,.8,.1),r*2.):mix(vec3(1.,.8,.1),vec3(1.,.12,.07),r*2.-1.);
   gl_FragColor=vec4(c,a*.62*smoothstep(150.,90.,d)*smoothstep(5.,14.,d));}`});
 const before=scene.children.length;ribbon(guide,i=>[T.line[i]-.5,T.line[i]+.5],()=>.02,{tv:i=>T.v[i]},{order:2});const guides=scene.children.slice(before);
 guides.forEach(m=>{const u=m.geometry.attributes.uv;for(let i=0;i<u.count;i++)u.setX(i,i%2?1:-1)});
 // give everything back to the phone before another course is built
 const dispose=()=>{rtKeep.dispose();sun.shadow.map?.dispose();const keep=new Set(Object.values(A));scene.traverse(o=>{o.geometry?.dispose();if(o.isInstancedMesh)o.dispose();for(const m of[o.material].flat())if(m){for(const k in m)if(m[k]?.isTexture&&!keep.has(m[k]))m[k].dispose();m.dispose()}});aCol.dispose()};
 return{dispose,exposure:LK.exp,scene,sun,sky,lamps,guide,guides,shade,hill,setGuide:on=>guides.forEach(g=>g.visible=on)}}
