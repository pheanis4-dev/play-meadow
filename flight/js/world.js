// Turns a Land into scenery: ground, water, trees, airfield, city.
import * as T from '../vendor/three.min.js';
import {Land,clamp,lerp,smooth,hash,noise,riverZ} from './terrain.js';
import {SKY,HAZE,skyUniforms,rawColor} from './sky.js';
const canvas=(w,h,f)=>{const c=document.createElement('canvas');c.width=w;c.height=h;f(c.getContext('2d'),w,h);return c};
const col=c=>{const k=new T.Color(c);return`vec3(${k.r.toFixed(4)},${k.g.toFixed(4)},${k.b.toFixed(4)})`};
const FC=T.ShaderChunk;

// how thickly trees grow at a point, 0 to 1
export function cover(land,x,z,h,ny){const id=land.def.id;if(h<4||land.onRunway(x-55,z,230)||Math.abs(x-land.rw.x)<160&&Math.abs(z-land.rw.z)<land.rw.len/2+700)return 0;
 if(id==='alpine')return smooth(-.12,.22,noise(x/800,z/800)+.5*noise(x/240,z/240)+smooth(60,260,h)*.75-smooth(850,1250,h)*2.2)*smooth(.6,.75,ny);
 if(id==='islands')return smooth(-.05,.3,noise(x/600,z/600)+.5*noise(x/170,z/170)+smooth(10,120,h)*.45-smooth(600,850,h)*2)*smooth(.55,.72,ny)*smooth(5,14,h);
 if(id==='harbour')return smooth(.05,.35,noise(x/700,z/700)+.4*noise(x/210,z/210)+smooth(30,160,h)*.7-.12)*smooth(.55,.7,ny)*(1-(land.urban?land.urban(x,z):0));
 return 0}

const FIELDS=`vec3 fields(vec2 p,vec3 a,vec3 b,vec3 c){float t=.35;p=mat2(cos(t),-sin(t),sin(t),cos(t))*p;float row=floor(p.y/310.);p.x+=hh(vec2(row,3.))*400.;vec2 q=vec2(p.x/(260.+hh(vec2(row,9.))*240.),p.y/310.),i=floor(q),f=fract(q);float r=hh(i),s=hh(i+7.);
 vec3 k=r<.4?a:r<.75?b:c;k*=.82+.36*s;k*=1.+.07*sin((s>.5?p.x:p.y)*.7)*fadeN;float e=min(min(f.x,1.-f.x)*380.,min(f.y,1.-f.y)*310.);return mix(k*.5,k,smoothstep(3.,8.,e));}`;
// ground colours for each land. h height, s steepness 0..1, n1..n4 noise from broad to fine, tree cover
const GROUND={
 alpine:`vec3 meadow=mix(${col('#74874b')},${col('#8f9560')},n1.r);c=mix(meadow,fields(wp.xz,${col('#74894a')},${col('#97974f')},${col('#5c7440')}),smoothstep(130.,60.,h)*smoothstep(.5,.6,n1.g+.15));
  c=mix(c,${col('#2f4427')}*(.7+n3.g*.7),cv*.95);c=mix(c,mix(${col('#7a7c5c')},${col('#8d8a72')},n2.r),smoothstep(900.,1250.,h+n2.g*250.-120.));
  vec3 rock=mix(${col('#6e6a66')},${col('#9a948b')},n2.b)*(.72+.5*n3.r);rock*=.9+.2*smoothstep(.3,.7,texture2D(uNoise,vec2((wp.x-wp.z)*.5,wp.y*1.6)/610.).r);c=mix(c,rock,smoothstep(.2,.36,s+n2.r*.08-.04));
  float sn=smoothstep(1020.,1330.,h+n2.g*330.-160.+(nw.z<0.?120.:-60.))*smoothstep(.52,.34,s+n3.g*.1-.05);c=mix(c,vec3(.86,.9,.96)*(.93+.1*n3.r),sn);c=mix(${col('#7d7762')},c,smoothstep(1.,5.,h));`,
 islands:`c=mix(${col('#74894a')},${col('#9a9a55')},n1.r*.9);c=mix(c,${col('#2c4a22')}*(.7+n3.g*.8),cv*.95);vec3 rock=mix(${col('#51463f')},${col('#7c6c5e')},n2.b)*(.75+.5*n3.r);c=mix(c,rock,smoothstep(.26,.44,s+n2.r*.1-.05));
  c=mix(c,mix(${col('#3a2f2c')},${col('#6d4a3a')},n2.g),smoothstep(760.,980.,h+n2.r*160.));vec3 sand=mix(${col('#e8d9b0')},${col('#d9c493')},n3.g);c=mix(sand,c,smoothstep(3.6,7.5,h+n2.g*3.-1.5));c*=mix(.62,1.,smoothstep(-.4,1.2,h));`,
 canyon:`float y=h+n2.r*16.+n1.g*22.;float b1=texture2D(uNoise,vec2(y/330.,.37)).g,b2=texture2D(uNoise,vec2(y/90.,.71)).r;vec3 wall=mix(${col('#8e3f22')},${col('#cf8150')},smoothstep(.25,.75,b1));wall=mix(wall,${col('#e3b58a')},smoothstep(.6,.75,b2)*.65);wall=mix(wall,${col('#6b2c1c')},smoothstep(.36,.2,b2)*.6);wall*=.78+.42*n3.r;
  vec3 dirt=mix(${col('#b9774a')},${col('#cf9a68')},n1.r);dirt=mix(dirt,${col('#8d8a5a')},smoothstep(.56,.68,n4.g)*.55*fadeN+smoothstep(.5,.8,n2.g)*.22);c=mix(dirt,wall,smoothstep(.1,.28,s+n3.g*.06-.03));c=mix(mix(${col('#5f7038')},${col('#a08a5c')},n2.r),c,smoothstep(9.,17.,h+n2.g*5.));c*=mix(.7,1.,smoothstep(0.,2.,h));`,
 harbour:`vec3 g0=mix(${col('#748c48')},${col('#94955a')},n1.r);c=mix(g0,fields(wp.xz,${col('#7b8f45')},${col('#a39c5c')},${col('#5c7836')}),.85*smoothstep(90.,40.,h));c=mix(c,${col('#33492a')}*(.7+n3.g*.7),cv*.95);c=mix(c,mix(${col('#77736a')},${col('#97907f')},n2.b),smoothstep(.3,.46,s));
  float ur=texture2D(uTown,uv).r;if(ur>.02){vec2 q=(wp.xz-vec2(-1500.,-700.))/90.+.5,f=abs(fract(q)-.5)*90.;float d=45.-max(f.x,f.y),road=1.-smoothstep(6.,7.5,d),walk=1.-smoothstep(9.,10.5,d);float core=smoothstep(.75,.95,ur);
   vec3 yard=mix(mix(${col('#6d8248')},${col('#8a8a62')},n3.r),mix(${col('#8f8c86')},${col('#a7a29a')},n3.g),core);yard=mix(yard,${col('#aaa69d')},walk);float lane=(1.-smoothstep(.15,.4,45.-max(f.x,f.y)))*step(.5,fract((wp.x+wp.z)/9.))*fadeN;yard=mix(yard,mix(${col('#4a4b4e')},${col('#d8d4c4')},lane),road);c=mix(c,yard,smoothstep(.02,.2,ur));
   #ifdef NIGHT\n vec2 lp=abs(fract(wp.xz/30.)-.5)*30.;glowE+=vec3(1.,.62,.28)*ur*(road*.12+walk*.75*exp(-dot(lp,lp)*.02));\n #endif\n}
  c=mix(${col('#8b8574')},c,smoothstep(1.,4.,h));`};

export class World{
 constructor(land,hour,quality,assets,renderer,env){Object.assign(this,{land,hour,quality});this.group=new T.Group;this.u={time:{value:0}};this.makeMaps();this.ground();this.water();this.runway();if(land.city)this.town(env);if(land.def.tree!=='none')this.trees(assets.trees)}
 // ---- pictures of the whole land: slope, sun shadow, tree cover
 makeMaps(){const L=this.land,{N,D,H,half}=L,d=new Uint8Array(N*N*4),sun=this.hour.sun,flat=Math.hypot(sun.x,sun.z),sx=sun.x/flat/D,sz=sun.z/flat/D,rise=sun.y/flat;
  if(L.city){const m=this.town8=new Float32Array(256*256);for(const b of[...L.city.towers,...L.city.houses]){const i=(b.x+half)/(half*2)*256|0,j=(b.z+half)/(half*2)*256|0,v=b.kind===2?.55:1;for(let q=-1;q<=1;q++)for(let w=-1;w<=1;w++){const k=(j+q)*256+i+w;m[k]=Math.max(m[k],v)}}L.urban=(x,z)=>{const i=(x+half)/(half*2)*256|0,j=(z+half)/(half*2)*256|0;return i<0||j<0||i>255||j>255?0:Math.min(1,m[j*256+i]*2)}}
  const steps=[24,48,80,130,200,300,440,640,920,1300,1800,2500,3400,4800];
  for(let j=0;j<N;j++)for(let i=0;i<N;i++){const k=j*N+i,h=H[k],a=H[k-(i>0?1:0)],b=H[k+(i<N-1?1:0)],c=H[k-(j>0?N:0)],e=H[k+(j<N-1?N:0)],nx=a-b,nz=c-e,l=Math.hypot(nx,2*D,nz),ny=2*D/l;let lit=1;
   for(const s of steps){const u=i+sx*s|0,v=j+sz*s|0;if(u<0||v<0||u>=N||v>=N)break;const over=(h+rise*s-H[v*N+u])/(s*.045+6);if(over<lit){lit=over;if(lit<=0){lit=0;break}}}
   d[k*4]=127.5+nx/l*127.5;d[k*4+1]=127.5+nz/l*127.5;d[k*4+2]=lit*255;d[k*4+3]=(i&1||j&1)&&this.quality<2?d[Math.max(0,(j&~1)*N+(i&~1))*4+3]:cover(L,i*D-half,j*D-half,h,ny)*255}
  const t=this.map=new T.DataTexture(d,N,N,T.RGBAFormat);t.magFilter=T.LinearFilter;t.minFilter=T.LinearMipmapLinearFilter;t.generateMipmaps=true;t.anisotropy=4;t.needsUpdate=true;this.mapData=d;
  // sea bed depth for the water
  const M=512,w=new Uint8Array(M*M);for(let j=0;j<M;j++)for(let i=0;i<M;i++)w[j*M+i]=clamp(-H[Math.min(N-1,j/M*N|0)*N+Math.min(N-1,i/M*N|0)]*4+8,0,255);const b=this.bed=new T.DataTexture(w,M,M,T.RedFormat);b.magFilter=b.minFilter=T.LinearFilter;b.needsUpdate=true;
  const tw=new Uint8Array(L.city?65536:1);if(L.city)this.town8.forEach((v,i)=>tw[i]=v*255);const q=this.townT=new T.DataTexture(tw,L.city?256:1,L.city?256:1,T.RedFormat);q.magFilter=q.minFilter=T.LinearFilter;q.needsUpdate=true;
  // repeating noise
  const Z=512,n=new Uint8Array(Z*Z*4),val=(x,y,f,s)=>{const X=Math.floor(x*f),Y=Math.floor(y*f),u=x*f-X,v=y*f-Y,r=(a,b)=>hash((X+a)%f,(Y+b)%f,s),su=u*u*(3-2*u),sv=v*v*(3-2*v);return lerp(lerp(r(0,0),r(1,0),su),lerp(r(0,1),r(1,1),su),sv)};
  for(let j=0;j<Z;j++)for(let i=0;i<Z;i++)for(let c=0;c<3;c++){let s=0,a=.5;for(let o=0,f=c===2?16:6;o<5;o++,f*=2){s+=a*val(i/Z,j/Z,f,c*9+o);a*=.55}n[(j*Z+i)*4+c]=clamp((s/1.06-.5)*1.7+.5,0,1)*255}
  const nt=this.noiseT=new T.DataTexture(n,Z,Z,T.RGBAFormat);nt.wrapS=nt.wrapT=T.RepeatWrapping;nt.magFilter=T.LinearFilter;nt.minFilter=T.LinearMipmapLinearFilter;nt.generateMipmaps=true;nt.anisotropy=8;nt.needsUpdate=true}
 groundMaterial(outer){const id=this.land.def.id,night=this.hour.night,m=new T.MeshLambertMaterial({color:0xffffff}),half=this.land.half;m.defines={...(outer?{OUTER:1}:{}),...(night?{NIGHT:1}:{})};
  m.onBeforeCompile=s=>{Object.assign(s.uniforms,{uMap:{value:this.map},uNoise:{value:this.noiseT},uTown:{value:this.townT}});
   s.vertexShader=s.vertexShader.replace('#include <common>','#include <common>\nvarying vec3 wp;\n#ifdef OUTER\nattribute float aCover;varying float vCover;varying vec3 vN;\n#endif').replace('#include <fog_vertex>','#include <fog_vertex>\nwp=(modelMatrix*vec4(transformed,1.)).xyz;\n#ifdef OUTER\nvCover=aCover;vN=normal;\n#endif');
   s.fragmentShader=s.fragmentShader.replace('#include <common>',`#include <common>
varying vec3 wp;uniform sampler2D uMap,uNoise,uTown;float bake,fadeN;vec3 nw,glowE;
#ifdef OUTER
varying float vCover;varying vec3 vN;
#endif
float hh(vec2 p){vec3 q=fract(vec3(p.xyx)*.1031);q+=dot(q,q.yzx+33.33);return fract((q.x+q.y)*q.z);}${FIELDS}`)
   .replace('#include <color_fragment>',`vec2 uv=(wp.xz+${half.toFixed(1)}+8.)/${(half*2+16).toFixed(1)};float cv,dist=length(cameraPosition-wp);fadeN=smoothstep(2600.,300.,dist);glowE=vec3(0.);
#ifdef OUTER
 nw=normalize(vN);cv=vCover;bake=1.;
#else
 vec4 M=texture2D(uMap,uv);nw.xz=M.rg*2.-1.;nw.y=sqrt(max(.02,1.-dot(nw.xz,nw.xz)));bake=M.b;cv=M.a;
#endif
 vec4 n1=texture2D(uNoise,wp.xz/5200.),n2=texture2D(uNoise,wp.xz/910.),n3=texture2D(uNoise,wp.xz/137.),n4=mix(texture2D(uNoise,mat2(.8,.6,-.6,.8)*wp.xz/29.),texture2D(uNoise,mat2(.28,-.96,.96,.28)*wp.xz/71.),.5);n3=mix(vec4(.5),n3,smoothstep(9000.,1500.,dist));
 float h=wp.y,s=1.-nw.y,steep=smoothstep(.13,.34,s);n3=mix(n3,texture2D(uNoise,vec2((wp.x+wp.z)*.75,wp.y*1.3+(wp.x-wp.z)*.1)/150.),steep);vec3 c;${GROUND[id]}
 c*=mix(1.,.74+.52*n4.r,fadeN);c*=mix(1.,.72+.56*texture2D(uNoise,mat2(.6,.8,-.8,.6)*wp.xz/7.3).g,smoothstep(220.,10.,dist));
 // small bumps in the light
 vec2 bump=(vec2(texture2D(uNoise,(wp.xz+vec2(3.,0.))/137.).r,texture2D(uNoise,(wp.xz+vec2(0.,3.))/137.).r)-n3.r)*1.4*fadeN*2.2*(1.-steep);nw=normalize(nw-vec3(bump.x,0.,bump.y));
 diffuseColor.rgb=c;`).replace('#include <normal_fragment_begin>','vec3 normal=normalize((viewMatrix*vec4(nw,0.)).xyz),nonPerturbedNormal=normal;')
   .replace('#include <emissivemap_fragment>','#include <emissivemap_fragment>\ntotalEmissiveRadiance+=glowE;')
   .replace('#include <lights_fragment_begin>',FC.lights_fragment_begin.replace('getDirectionalLightInfo( directionalLight, directLight );','getDirectionalLightInfo( directionalLight, directLight );directLight.color*=bake;'))};
  m.customProgramCacheKey=()=>'ground'+id+(outer?1:0)+(night?1:0);return m}
 // ---- ground in 12 by 12 squares, each with coarser copies for the distance
 ground(){const L=this.land,Q=128,D=L.D,n=(L.N-1)/Q;this.chunks=[];this.mat=this.groundMaterial(false);this.lod=[];
  for(const st of[1,2,4,8]){const k=Q/st,ix=[],w=k+1;for(let j=0;j<k;j++)for(let i=0;i<k;i++){const a=j*w+i;ix.push(a,a+w,a+1,a+1,a+w,a+w+1)}
   // a hanging edge hides the gaps between fine and coarse squares
   const e=[];for(let i=0;i<w;i++)e.push(i);for(let j=1;j<w;j++)e.push(j*w+k);for(let i=k-1;i>=0;i--)e.push(k*w+i);for(let j=k-1;j>=0;j--)e.push(j*w);const b=w*w;for(let i=0;i<e.length-1;i++)ix.push(e[i],e[i+1],b+i,e[i+1],b+i+1,b+i);this.lod.push({st,w,e,ix:new T.BufferAttribute(new Uint32Array(ix),1)})}
  const g=this.groundG=new T.Group;g.name='ground';for(let j=0;j<n;j++)for(let i=0;i<n;i++){const x=i*Q*D-L.half,z=j*Q*D-L.half,m=new T.Mesh(new T.BufferGeometry,this.mat);m.position.set(x,0,z);m.receiveShadow=true;m.matrixAutoUpdate=false;m.updateMatrix();g.add(m);this.chunks.push({m,i:i*Q,j:j*Q,x:x+Q*D/2,z:z+Q*D/2,g:[],l:-1})}this.group.add(g);this.update({x:0,y:300,z:0},0,true);
  // far land beyond the detailed square
  const S=384,R=112,In=L.half/S,p=[],no=[],co=[],id=new Map,ix=[],v=(i,j)=>{const k=i*1000+j;if(id.has(k))return id.get(k);const x=i*S,z=j*S,edge=Math.max(Math.abs(i),Math.abs(j))<=In,h=edge?L.height(clamp(x,-L.half,L.half-1),clamp(z,-L.half,L.half-1)):L.raw(x,z),nx=L.raw(x-60,z)-L.raw(x+60,z),nz=L.raw(x,z-60)-L.raw(x,z+60),l=Math.hypot(nx,120,nz);p.push(x,h-(edge?6:0),z);no.push(nx/l,120/l,nz/l);co.push(cover({...L,def:L.def,rw:L.rw,onRunway:()=>false},x,z,h,120/l));id.set(k,p.length/3-1);return p.length/3-1};
  for(let j=-R;j<R;j++)for(let i=-R;i<R;i++){if(i>=-In&&i<In&&j>=-In&&j<In||Math.hypot(i,j)>R)continue;const a=v(i,j),b=v(i+1,j),c=v(i,j+1),d=v(i+1,j+1);ix.push(a,c,b,b,c,d)}
  const o=new T.BufferGeometry;o.setAttribute('position',new T.Float32BufferAttribute(p,3));o.setAttribute('normal',new T.Float32BufferAttribute(no,3));o.setAttribute('aCover',new T.Float32BufferAttribute(co,1));o.setIndex(ix);const far=new T.Mesh(o,this.groundMaterial(true));far.frustumCulled=false;this.group.add(far)}
 chunkGeometry(c,l){if(c.g[l])return c.g[l];const{st,w,e,ix}=this.lod[l],L=this.land,D=L.D,p=new Float32Array((w*w+e.length)*3);let lo=1e9,hi=-1e9;for(let j=0;j<w;j++)for(let i=0;i<w;i++){const k=(j*w+i)*3,h=L.H[(c.j+j*st)*L.N+c.i+i*st];p[k]=i*st*D;p[k+1]=h;p[k+2]=j*st*D;if(h<lo)lo=h;if(h>hi)hi=h}
  e.forEach((q,i)=>{const k=(w*w+i)*3;p[k]=p[q*3];p[k+1]=p[q*3+1]-12-st*14;p[k+2]=p[q*3+2]});const g=new T.BufferGeometry;g.setAttribute('position',new T.BufferAttribute(p,3));g.setIndex(ix);g.boundingSphere=new T.Sphere(new T.Vector3(1024,(lo+hi)/2,1024),Math.hypot(1449,(hi-lo)/2+130));c.lo=lo;return c.g[l]=g}
 // ---- sea, lakes and rivers
 water(){const h=this.hour,def=this.land.def,deep={alpine:'#123f4c',islands:'#0a3a5e',canyon:'#4b5a40',harbour:'#1d4656'}[def.id],shal={alpine:'#3f8f8c',islands:'#4fd0c4',canyon:'#7d8560',harbour:'#4f8784'}[def.id],k=h.night?.1:h===undefined?1:h.power/3.5*.9;
  const m=this.waterM=new T.ShaderMaterial({toneMapped:false,uniforms:{...skyUniforms(h),time:this.u.time,uNoise:{value:this.noiseT},bed:{value:this.bed},deep:{value:rawColor(deep).multiplyScalar(k)},shal:{value:rawColor(shal).multiplyScalar(k)},den:{value:h.haze},calm:{value:def.id==='islands'?1:.55},reef:{value:def.id==='islands'?1:0},surf:{value:def.id==='islands'?1:.18}},
   vertexShader:'varying vec3 wp;void main(){vec4 p=modelMatrix*vec4(position,1.);wp=p.xyz;gl_Position=projectionMatrix*viewMatrix*p;}',
   fragmentShader:`varying vec3 wp;uniform sampler2D uNoise,bed;uniform vec3 deep,shal;uniform float time,den,calm,reef,surf;${SKY}${HAZE}
vec2 wave(vec2 p,float t){return texture2D(uNoise,p+vec2(t,t*.6)).rg+texture2D(uNoise,p*1.37-vec2(t*.8,-t)).gr-1.;}
void main(){vec3 v=wp-cameraPosition;float d=length(v);vec3 e=v/d;vec2 w=wave(wp.xz/310.,time*.004)*.5*smoothstep(16000.,2000.,d)+wave(wp.xz/47.,time*.017)*.6*smoothstep(4000.,300.,d)+wave(wp.xz/9.,time*.07)*.5*smoothstep(500.,20.,d);
 vec3 n=normalize(vec3(w.x*.16*calm,1.,w.y*.16*calm));float f=.02+.98*pow(1.-max(dot(-e,n),0.),5.);f=min(f,.75);vec3 r=reflect(e,n);r.y=abs(r.y);vec2 u=(wp.xz+${this.land.half.toFixed(1)})/${(this.land.half*2).toFixed(1)};float dep=1.;if(u.x>0.&&u.y>0.&&u.x<1.&&u.y<1.)dep=texture2D(bed,u).r;
 float t=smoothstep(.0,.85,dep+(texture2D(uNoise,wp.xz/900.).r-.5)*.25*reef);vec3 c=mix(shal,deep,t);c*=.9+.25*texture2D(uNoise,wp.xz/2600.).g;
 float foam=smoothstep(.05,.028,dep)*smoothstep(.42,.62,texture2D(uNoise,wp.xz/38.+time*.01).r)*step(u.x,1.);c=mix(c,vec3(.92)*(night>.5?.12:1.),foam*.6*surf);
 c=mix(c,skyAt(r),f);float s=max(dot(r,sun),0.);c+=disc*(pow(s,420.)*2.2+pow(s,60.)*.22)*(night>.5?.35:1.);gl_FragColor=vec4(hazeAt(c,v,den,900.,horizon,glow,sun),1.);}`});
  const g=new T.CircleGeometry(44000,72);g.rotateX(-Math.PI/2);const o=this.sea=new T.Mesh(g,m);o.frustumCulled=false;this.group.add(o)}
 // ---- airfield
 runway(){const L=this.land,r=L.rw,night=this.hour.night,g=this.field=new T.Group;g.position.set(r.x,r.y,r.z);this.group.add(g);const W=r.w,len=r.len;
  const tex=new T.CanvasTexture(canvas(256,4096,(c,w,h)=>{const X=m=>(m+W/2)/W*w,Y=m=>h-m/len*h,bar=(x,y,bw,l,a=.92)=>{c.fillStyle=`rgba(238,239,234,${a})`;c.fillRect(X(x),Y(y+l),bw/W*w,l/len*h)};c.fillStyle='#565759';c.fillRect(0,0,w,h);let k=0;const R=()=>hash(k++,3,91);
   for(let i=0;i<900;i++){c.fillStyle=R()<.5?'#3f414433':'#77777a22';c.fillRect(R()*w,R()*h,4+R()*50,6+R()*90)}for(let i=0;i<260;i++){const e=R()<.5,y=e?300+R()*420:len-300-R()*420;c.fillStyle='#17181a30';c.fillRect(X((R()<.5?-1:1)*(2.500+R()*4)),Y(y),3+R()*7,30+R()*90)}
   for(const e of[0,1])for(let q=0;q<6;q++)for(const s of[-1,1])bar(s>0?2.2+q*3.2:-4-q*3.2,e?len-40:8,1.8,32);
   for(const s of[-9,6]){for(const y of[300,len-346])bar(s,y,3.4,46);for(const y of[150,450,len-172,len-472])bar(s,y,2,22,.85)}for(let y=110;y<len-120;y+=50)bar(-.45,y,.9,30);bar(-W/2+.7,0,.9,len);bar(W/2-1.600,0,.9,len);
   const num=(t,y,flip)=>{c.save();c.translate(X(0),Y(y));c.scale(w/W*.16*(flip?-1:1),h/len*.24*(flip?-1:1));c.fillStyle='#eeefea';c.font='700 90px B612,sans-serif';c.textAlign='center';c.fillText(t,0,34);c.restore()};num('36',62);num('18',len-62,true)}));tex.colorSpace=T.SRGBColorSpace;tex.anisotropy=8;
  const flat=(w,l,x,y,z,m)=>{const o=new T.Mesh(new T.PlaneGeometry(w,l),m);o.rotation.x=-Math.PI/2;o.position.set(x,y,z);o.receiveShadow=true;g.add(o);return o},mat=(c,o)=>new T.MeshStandardMaterial({color:c,roughness:.9,...o}),off=n=>({polygonOffset:true,polygonOffsetFactor:-n,polygonOffsetUnits:-n*4});
  flat(W,len,0,.12,0,mat(0xffffff,{map:tex,...off(6)}));const tar=mat(0x5d5e60,off(3)),con=mat(0x9b9a94,off(2));
  flat(16,len-120,95,.06,0,tar);for(const z of[-len/2+70,0,len/2-70])flat(74,18,58,.07,z,tar);flat(130,420,168,.05,250,con);
  // lights
  const p=[],c=[],pt=(x,z,k,y=.6)=>{p.push(x,y,z);const q=new T.Color(k);c.push(q.r,q.g,q.b)};for(let z=-len/2;z<=len/2;z+=60)for(const s of[-1,1])pt(s*(W/2+1.500),z,Math.abs(z)>len/2-600?'#ffd98a':'#fff6dc');for(let x=-W/2;x<=W/2;x+=5)for(const s of[-1,1]){pt(x,s*(len/2+2),'#36ff7a');pt(x,s*(len/2+3.500),'#ff3322')}
  for(const s of[-1,1])for(let q=60;q<=720;q+=60){for(const x of[-2,0,2])pt(x,s*(len/2+q),'#fffbe8',1.6);if(q===300)for(let x=-15;x<=15;x+=3)pt(x,s*(len/2+q),'#fffbe8',1.6)}for(let z=-len/2+80;z<len/2;z+=50)for(const s of[-1,1])pt(95+s*8.500,z,'#3a6bff');
  const lg=new T.BufferGeometry;lg.setAttribute('position',new T.Float32BufferAttribute(p,3));lg.setAttribute('color',new T.Float32BufferAttribute(c,3));this.lights=new T.Points(lg,this.dot(night?5.5:2.6,night?1:.75));g.add(this.lights);
  // PAPI: four lamps that turn from white to red as you sink below a three degree path
  this.papi=[];for(const e of[-1,1]){const q=new T.BufferGeometry;q.setAttribute('position',new T.Float32BufferAttribute([0,1,2,3].flatMap(i=>[-e*(W/2+14+i*9),1.2,e*(len/2-330)]),3));q.setAttribute('color',new T.Float32BufferAttribute(new Float32Array(12),3));const o=new T.Points(q,this.dot(night?9:7,1));g.add(o);this.papi.push({o,z:r.z+e*(len/2-330),e})}
  // buildings
  const wall=mat(0xcfd2d0,{metalness:.2,roughness:.6}),roofs=[0x8f3a30,0x3c5c72,0x6f7468].map(k=>mat(k,{metalness:.3,roughness:.5})),dark=mat(0x23282c,{roughness:.4}),glass=mat(0x16262e,{roughness:.08,metalness:.7});const add=(geo,m,x,y,z,ry=0)=>{const o=new T.Mesh(geo,m);o.position.set(x,y,z);o.rotation.y=ry;g.add(o);return o};
  const arch=(w,h,l)=>{const s=new T.Shape;s.moveTo(-w/2,0);s.lineTo(-w/2,h*.6);s.quadraticCurveTo(-w/2,h,0,h);s.quadraticCurveTo(w/2,h,w/2,h*.6);s.lineTo(w/2,0);const e=new T.ExtrudeGeometry(s,{depth:l,bevelEnabled:false});e.translate(0,0,-l/2);return e};
  [[100],[165],[230]].forEach(([z],i)=>{add(arch(52,17,44),roofs[i],262,0,z,Math.PI/2);add(new T.PlaneGeometry(40,11),dark,239.500,5.500,z,-Math.PI/2)});add(new T.BoxGeometry(24,9,120),wall,262,4.500,370);add(new T.BoxGeometry(24.600,4,118),glass,262,4.500,370);
  add(new T.CylinderGeometry(4,5,26,12),wall,255,13,455);add(new T.CylinderGeometry(7,5.500,5,12),glass,255,28.500,455);add(new T.CylinderGeometry(7.600,7.600,.8,12),wall,255,31.400,455);
  L.addBox(r.x+262,r.z+165,r.y,r.y+16,23,92,{});L.addBox(r.x+262,r.z+370,r.y,r.y+9,12,60,{});L.addBox(r.x+255,r.z+455,r.y,r.y+32,6,6,{});
  // windsock
  const pole=add(new T.CylinderGeometry(.12,.16,7,6),wall,-W/2-28,3.500,len/2-420);const sock=this.sock=new T.Group;sock.position.set(0,3.400,0);pole.add(sock);const cone=new T.CylinderGeometry(.28,.6,4,10,4,true);cone.rotateX(Math.PI/2);cone.translate(0,0,-2.1);sock.add(new T.Mesh(cone,new T.MeshStandardMaterial({side:T.DoubleSide,map:new T.CanvasTexture(canvas(8,64,(c,w,h)=>{for(let i=0;i<5;i++){c.fillStyle=i%2?'#f4f1ea':'#e8591c';c.fillRect(0,i*h/5,w,h/5+1)}}))})))}
 dot(size,op){const m=new T.PointsMaterial({size:size*(this.quality>1?1.6:1.2),sizeAttenuation:false,vertexColors:true,transparent:true,opacity:op,depthWrite:false,toneMapped:false});m.onBeforeCompile=s=>{s.fragmentShader=s.fragmentShader.replace('#include <color_fragment>','#include <color_fragment>\nfloat q=length(gl_PointCoord-.5)*2.;diffuseColor.a*=smoothstep(1.,.35,q);')};return m}
 // pink touchdown marks for landing challenges
 mark(aim){const c=new T.MeshBasicMaterial({color:0xd81e7a,polygonOffset:true,polygonOffsetFactor:-9,polygonOffsetUnits:-40});for(const s of[-1,1])for(let i=0;i<3;i++){const o=new T.Mesh(new T.PlaneGeometry(4,60),c);o.rotation.x=-Math.PI/2;o.position.set(aim.x+s*(7+i*5.5),this.land.rw.y+.16,aim.z);this.group.add(o)}}
 // ---- city
 town(env){const L=this.land,{towers,houses}=L.city,night=this.hour.night,o=new T.Object3D,inst=(list,geo,m,colour)=>{const q=new T.InstancedMesh(geo,m,list.length);list.forEach((b,i)=>{o.position.set(b.x,b.y0,b.z);o.scale.set(b.hx*2,b.y1-b.y0,b.hz*2);o.updateMatrix();q.setMatrixAt(i,o.matrix);q.setColorAt(i,colour(b))});q.frustumCulled=false;this.group.add(q);return q};
  const box=new T.BoxGeometry(1,1,1);box.translate(0,.5,0);const facade=new T.MeshStandardMaterial({roughness:.6,metalness:.1,envMapIntensity:.9});facade.defines=night?{NIGHT:1}:{};
  facade.onBeforeCompile=s=>{s.vertexShader=s.vertexShader.replace('#include <common>','#include <common>\nvarying vec3 vL,vNl;varying float vS;').replace('#include <begin_vertex>','#include <begin_vertex>\nvec3 sc=vec3(length(instanceMatrix[0].xyz),length(instanceMatrix[1].xyz),length(instanceMatrix[2].xyz));vL=position*sc;vNl=normal;vS=fract(instanceMatrix[3].x*.0137+instanceMatrix[3].z*.0071);');
   s.fragmentShader=s.fragmentShader.replace('#include <common>','#include <common>\nvarying vec3 vL,vNl;varying float vS;float win,lit;float hh(vec2 p){vec3 q=fract(vec3(p.xyx)*.1031);q+=dot(q,q.yzx+33.33);return fract((q.x+q.y)*q.z);}')
    .replace('#include <color_fragment>',`#include <color_fragment>
 float dd=length(vViewPosition),fd=smoothstep(3800.,900.,dd);vec2 w=vec2(abs(vNl.x)>.5?vL.z:vL.x,vL.y);vec2 bay=vec2(vS>.5?3.2:2.1,vS>.5?3.8:3.5),q=w/bay,f=fract(q);win=0.;lit=0.;if(abs(vNl.y)<.5){vec2 e=vS>.5?vec2(.06,.2):vec2(.2,.24);win=smoothstep(e.x,e.x+.06,f.x)*smoothstep(1.-e.x,.94-e.x,f.x)*smoothstep(e.y,e.y+.06,f.y)*smoothstep(1.,.94,f.y);win=mix(vS>.5?.68:.42,win,fd);lit=step(.76,hh(floor(q)+floor(vS*90.)));lit=mix(.13,lit,fd);}
 else diffuseColor.rgb*=.55;diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.05,.085,.11)*(.7+.6*hh(floor(q))),win*.92);`)
    .replace('#include <roughnessmap_fragment>','float roughnessFactor=mix(roughness,.12,win);').replace('#include <metalnessmap_fragment>','float metalnessFactor=mix(metalness,.65,win);')
    .replace('#include <emissivemap_fragment>','#ifdef NIGHT\ntotalEmissiveRadiance+=win*lit*mix(vec3(1.,.72,.4),vec3(.8,.9,1.),vS)*1.1;\n#endif')};
  const tones=['#b9b3a6','#8e9499','#c9c4ba','#6d747a','#a58f7c','#d6d3cb','#7f8a90'];inst(towers,box,facade,b=>new T.Color(tones[b.tone*7|0]));
  // houses with pitched roofs
  const hp=[],hc=[],q=(a,b,c,d,k)=>{for(const v of[a,b,c,a,c,d]){hp.push(...v);hc.push(k?1:.0,0,0)}},A=[-.5,0,-.5],B=[.5,0,-.5],C=[.5,0,.5],D=[-.5,0,.5],y=.62,A1=[-.5,y,-.5],B1=[.5,y,-.5],C1=[.5,y,.5],D1=[-.5,y,.5],M=[-.34,1,0],N=[.34,1,0];q(D,C,C1,D1);q(C,B,B1,C1);q(B,A,A1,B1);q(A,D,D1,A1);q(D1,C1,N,M,1);q(B1,A1,M,N,1);for(const t of[[C1,B1,N],[A1,D1,M]])for(const v of t){hp.push(...v);hc.push(1,0,0)}
  const hg=new T.BufferGeometry;hg.setAttribute('position',new T.Float32BufferAttribute(hp,3));hg.setAttribute('aRoof',new T.Float32BufferAttribute(hc,3));hg.computeVertexNormals();const hm=new T.MeshLambertMaterial({side:T.DoubleSide});hm.onBeforeCompile=s=>{s.vertexShader=s.vertexShader.replace('#include <common>','#include <common>\nattribute vec3 aRoof;varying float vR,vT;').replace('#include <begin_vertex>','#include <begin_vertex>\nvR=aRoof.x;vT=fract(instanceMatrix[3].x*.137+instanceMatrix[3].z*.071);');
   s.fragmentShader=s.fragmentShader.replace('#include <common>','#include <common>\nvarying float vR,vT;').replace('#include <color_fragment>',`#include <color_fragment>\nif(vR>.5)diffuseColor.rgb=vT<.4?${col('#8d4a36')}:vT<.7?${col('#5a5d62')}:${col('#77614e')};`).replace('#include <emissivemap_fragment>',night?'if(vR<.5)totalEmissiveRadiance+=vec3(1.,.66,.34)*step(.4,vT)*.35;':'')};
  const wt=['#e2dccd','#d3c5ab','#c6cbcb','#b99b84','#e8e6df'];inst(houses,hg,hm,b=>new T.Color(wt[b.tone*5|0]));
  // bridges
  const red=new T.MeshStandardMaterial({color:0xa33b28,roughness:.6}),road=new T.MeshStandardMaterial({color:0x55565a,roughness:.9});for(const b of L.bridges){const g=new T.Group;g.position.set(b.x,0,b.zc);this.group.add(g);const m=(w,h,l,x,y,z,k=red)=>{const o=new T.Mesh(new T.BoxGeometry(w,h,l),k);o.position.set(x,y,z);g.add(o);return o};const tz=b.span*.52,len=b.span*2+660;m(22,3,len,0,b.deck,0);m(18,.4,len,0,b.deck+1.700,0,road);
   for(const s of[-1,1]){for(const x of[-11,11])m(4,b.top+20,6,x,(b.top-20)/2,s*tz);for(const y of[b.deck+30,b.deck+60,b.top-3])m(22,4,5,0,y,s*tz);for(let k=1;k<4;k++)m(12,b.deck+10,4,0,b.deck/2-6,s*(tz+k*110))}
   const pts=[],low=b.deck+8;for(let z=-tz-240;z<=tz+240;z+=16){const a=Math.abs(z);pts.push([z,a<=tz?low+(b.top-low)*(a/tz)**2:lerp(b.top,b.deck,(a-tz)/240)])}for(const x of[-10.500,10.500]){const c=new T.CatmullRomCurve3(pts.map(([z,y])=>new T.Vector3(x,y,z)));g.add(new T.Mesh(new T.TubeGeometry(c,80,.55,5),red));const v=[];for(const[z,y]of pts)if(y>b.deck+3)v.push(x,y,z,x,b.deck,z);const l=new T.BufferGeometry;l.setAttribute('position',new T.Float32BufferAttribute(v,3));g.add(new T.LineSegments(l,new T.LineBasicMaterial({color:night?0x4a2018:0x7a3022})))}
   if(night){const p=[],c=[];for(const x of[-10,10])for(let z=-len/2;z<=len/2;z+=30){p.push(x,b.deck+7,z);c.push(1,.75,.45)}for(const s of[-1,1])for(const x of[-11,11]){p.push(x,b.top+1,s*tz);c.push(1,.1,.05)}const l=new T.BufferGeometry;l.setAttribute('position',new T.Float32BufferAttribute(p,3));l.setAttribute('color',new T.Float32BufferAttribute(c,3));g.add(new T.Points(l,this.dot(5,1)))}}
  if(night){const p=[],c=[];for(const b of towers)if(b.y1>150){p.push(b.x,b.y1+3,b.z);c.push(1,.12,.06)}const l=new T.BufferGeometry;l.setAttribute('position',new T.Float32BufferAttribute(p,3));l.setAttribute('color',new T.Float32BufferAttribute(c,3));this.beacons=new T.Points(l,this.dot(6,1));this.group.add(this.beacons)}}
 // ---- trees near the plane, planted a square at a time
 trees(tex){this.tiles=new Map;this.TS=384;this.reach=[1300,1900,2700][this.quality];const kind=this.land.def.tree;
  // two crossed pictures. Cells of the picture sheet: broadleaf, broadleaf, pine, bush
  const cell={pine:[[0,0]],palm:[[.5,0],[.5,.5]],leaf:[[0,.5],[.5,.5]]}[kind];this.kinds=cell.map(([u,v])=>{const p=[],q=[],n=[];for(const a of[0,Math.PI/2]){const c=Math.cos(a)*.5,s=Math.sin(a)*.5;for(const[x,y]of[[-1,0],[1,0],[1,1],[-1,0],[1,1],[-1,1]]){p.push(x*c,y,x*s);q.push(u+(x+1)*.25*.98+.005,v+y*.485+.002);n.push(0,1,0)}}const g=new T.BufferGeometry;g.setAttribute('position',new T.Float32BufferAttribute(p,3));g.setAttribute('uv',new T.Float32BufferAttribute(q,2));g.setAttribute('normal',new T.Float32BufferAttribute(n,3));return g});
  this.treeM=new T.MeshLambertMaterial({map:tex,alphaTest:.35,side:T.DoubleSide});this.treeM.color.setRGB(...(kind==='pine'?[1.02,1.2,.98]:kind==='palm'?[1.2,1.3,.95]:[1.6,1.7,1.25]));this.treeM.onBeforeCompile=s=>{s.fragmentShader=s.fragmentShader.replace('#include <normal_fragment_begin>','vec3 normal=normalize(vNormal),nonPerturbedNormal=normal;')};this.treeG=new T.Group;this.group.add(this.treeG)}
 plant(i,j){const S=this.TS,L=this.land,D=L.D,N=L.N,d=this.mapData,kind=L.def.tree,step=kind==='pine'?15:18,o=new T.Object3D,lists=this.kinds.map(()=>[]);for(let a=0;a<S/step;a++)for(let b=0;b<S/step;b++){const id=i*64+a,jd=j*64+b,x=i*S+(a+hash(id,jd,31))*step,z=j*S+(b+hash(id,jd,32))*step,u=Math.round((x+L.half)/D),v=Math.round((z+L.half)/D);if(u<0||v<0||u>=N||v>=N)continue;const k=(v*N+u)*4,c=d[k+3]/255;if(c<.12||hash(id,jd,33)>c*.95)continue;const h=L.height(x,z);if(h<3)continue;lists[hash(id,jd,34)*lists.length|0].push([x,h,z,hash(id,jd,35),d[k+2]/255])}
  return lists.map((l,q)=>{if(!l.length)return null;const m=new T.InstancedMesh(this.kinds[q],this.treeM,l.length),c=new T.Color;l.forEach(([x,y,z,r,lit],n)=>{const s=(kind==='pine'?15:12)*(.65+r*.75);o.position.set(x,y-.6,z);o.rotation.y=r*40;o.scale.set(s*(kind==='pine'?.62:1.05),s,s*(kind==='pine'?.62:1.05));o.updateMatrix();m.setMatrixAt(n,o.matrix);const b=(.65+r*.55)*lerp(.42,1,lit);m.setColorAt(n,c.setRGB(b*(1+(r-.5)*.25),b,b*.92))});m.computeBoundingSphere();this.treeG.add(m);return m}).filter(Boolean)}
 update(c,dt,all){this.u.time.value+=dt;for(const k of this.chunks){const d=Math.hypot(k.x-c.x,k.z-c.z,c.y*.5),q=this.quality,l=d<(q>1?3400:2300)?0:d<(q>1?6200:4600)?1:d<(q>1?11000:8500)?2:3;if(l!==k.l){k.l=l;k.m.geometry=this.chunkGeometry(k,l)}}
  if(this.sea)this.sea.position.set(Math.round(c.x/500)*500,0,Math.round(c.z/500)*500);
  if(this.papi)for(const p of this.papi){const dz=(c.z-p.z)*p.e,ang=Math.atan2(c.y-this.land.rw.y,Math.max(dz,1))*57.3,a=p.o.geometry.attributes.color;p.o.visible=dz>0;[3.5,3.17,2.83,2.5].forEach((t,i)=>{const w=ang>t;a.setXYZ(i,1,w?1:.05,w?.95:.02)});a.needsUpdate=true}
  if(this.beacons)this.beacons.visible=this.u.time.value%1.6<1;
  if(this.tiles&&c.y<4500){const S=this.TS,R=this.reach,ci=Math.floor(c.x/S),cj=Math.floor(c.z/S),n=Math.ceil(R/S);let built=0;
   if(this.last!==ci+','+cj||this.todo){this.last=ci+','+cj;this.todo=false;for(const[k,t]of this.tiles)if(Math.hypot((t.i+.5)*S-c.x,(t.j+.5)*S-c.z)>R+S*1.6){for(const m of t.m){this.treeG.remove(m);m.dispose()}this.tiles.delete(k)}
    const want=[];for(let i=ci-n;i<=ci+n;i++)for(let j=cj-n;j<=cj+n;j++){const d=Math.hypot((i+.5)*S-c.x,(j+.5)*S-c.z);if(d<R&&!this.tiles.has(i+','+j))want.push([d,i,j])}want.sort((a,b)=>a[0]-b[0]);for(const[,i,j]of want){if(!all&&built++>=3){this.todo=true;break}this.tiles.set(i+','+j,{i,j,m:this.plant(i,j)})}}}}
 wind(W){if(this.sock){this.sock.rotation.set(-lerp(1.25,0,smooth(0,9,W.speed)),-W.dir+Math.PI,0,'YXZ')}}
 dispose(){this.group.traverse(o=>{o.geometry?.dispose();for(const m of[].concat(o.material||[])){m.map?.image?.tagName==='CANVAS'&&m.map.dispose();m.dispose()}});for(const c of this.chunks)for(const g of c.g)g?.dispose();for(const t of[this.map,this.bed,this.noiseT,this.townT])t.dispose()}
}
