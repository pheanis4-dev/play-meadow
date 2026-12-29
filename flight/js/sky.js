// Light, haze, sky and clouds for four times of day.
import * as T from '../vendor/three.min.js';
import {hash,clamp} from './terrain.js';
const dir=(az,el)=>{const a=az*Math.PI/180,e=el*Math.PI/180;return new T.Vector3(Math.sin(a)*Math.cos(e),Math.sin(e),-Math.cos(a)*Math.cos(e))};
// az and el place the sun. horizon is also the haze colour, so distant land melts into the sky.
export const HOURS={
 morning:{name:'Morning',sun:dir(118,17),zenith:'#3d74b8',horizon:'#cfdbe3',glow:'#6b4a22',light:'#ffd8ad',power:3.3,sky:'#b3c4d9',ground:'#6f6a52',hemi:1.25,haze:.000052,cloud:'#fff3e4',shade:'#9fb0c6',exposure:.95},
 noon:{name:'Midday',sun:dir(205,57),zenith:'#2a69b8',horizon:'#bdd5e8',glow:'#151a1c',light:'#fff4e2',power:3.5,sky:'#bccde2',ground:'#7b7760',hemi:1.35,haze:.000036,cloud:'#ffffff',shade:'#a9bccf',exposure:.9},
 dusk:{name:'Sunset',sun:dir(292,6.5),zenith:'#35508f',horizon:'#d9a58c',glow:'#6e3c08',light:'#ff9f5a',power:3.2,sky:'#9a97b8',ground:'#6b5347',hemi:1.05,haze:.00005,cloud:'#ffc79c',shade:'#8a7c98',exposure:1.02},
 night:{name:'Night',sun:dir(150,38),zenith:'#050b1c',horizon:'#16233d',glow:'#04060a',light:'#a9c0ec',power:.55,sky:'#2b3f69',ground:'#141a24',hemi:.55,haze:.00004,cloud:'#2c3a55',shade:'#141d31',exposure:1.05,night:true}
};
const raw=c=>new T.Color().setStyle(c,T.LinearSRGBColorSpace); // display values, left as they are

// ---- haze: thicker near the ground, brighter towards the sun. Replaces the library's own fog in every material.
const C=T.ShaderChunk;
C.fog_pars_vertex='#ifdef USE_FOG\nvarying vec3 vFogP;\n#endif';
C.fog_vertex='#ifdef USE_FOG\nvFogP=transpose(mat3(viewMatrix))*mvPosition.xyz;\n#endif';
export const HAZE=`vec3 hazeAt(vec3 c,vec3 v,float density,float tall,vec3 base,vec3 glow,vec3 sun){float d=length(v);vec3 e=v/max(d,.001);float k=e.y/tall,o=abs(k*d)<.001?d:(1.-exp(-k*d))/k;
 float f=1.-exp(-density*exp(-max(cameraPosition.y,0.)/tall)*max(o,0.));vec3 h=base+glow*pow(max(dot(e,sun),0.),5.);return mix(c,h,clamp(f,0.,1.));}`;
C.fog_pars_fragment=`#ifdef USE_FOG\nuniform vec3 fogColor,fogSun,fogGlow;varying vec3 vFogP;uniform float fogNear,fogFar;\n${HAZE}\n#endif`;
C.fog_fragment='#ifdef USE_FOG\ngl_FragColor.rgb=hazeAt(gl_FragColor.rgb,vFogP,fogNear,fogFar,fogColor,fogGlow,fogSun);\n#endif';
export function setHaze(h){for(const k of['standard','physical','lambert','basic','points','phong'])Object.assign(T.ShaderLib[k].uniforms,{fogSun:{value:h.sun.clone()},fogGlow:{value:raw(h.glow)}})}

export const skyUniforms=h=>({zenith:{value:raw(h.zenith)},horizon:{value:raw(h.horizon)},glow:{value:raw(h.glow)},sun:{value:h.sun.clone()},night:{value:h.night?1:0},disc:{value:raw(h.night?'#e8eefc':h.light)}});
export const SKY=`uniform vec3 zenith,horizon,glow,sun,disc;uniform float night;
vec3 skyAt(vec3 e){float y=max(e.y,0.),s=max(dot(e,sun),0.);vec3 c=mix(horizon,zenith,1.-exp(-y*4.2));c=mix(c,zenith*.82,smoothstep(.35,1.,y));
 c+=glow*pow(s,5.)*(1.-y*.6);c+=glow*1.3*pow(s,28.);return c;}
vec3 sunAt(vec3 e){float s=max(dot(e,sun),0.);return mix(disc*(pow(s,900.)*.5+smoothstep(.99988,.99993,s)*1.6),disc*smoothstep(.99985,.9999,s)+disc*.12*pow(s,350.),night);}`;
const NOISE=`float h3(vec3 p){p=fract(p*.3183+.1);p*=17.;return fract(p.x*p.y*p.z*(p.x+p.y+p.z));}
float h2(vec2 p){vec3 q=fract(vec3(p.xyx)*.1031);q+=dot(q,q.yzx+33.33);return fract((q.x+q.y)*q.z);}
float n2(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(h2(i),h2(i+vec2(1,0)),f.x),mix(h2(i+vec2(0,1)),h2(i+1.),f.x),f.y);}
float f2(vec2 p){float a=.5,s=0.;for(int i=0;i<5;i++){s+=a*n2(p);p=p*2.07+7.3;a*=.5;}return s;}`;

export function makeSky(h){const u={...skyUniforms(h),lin:{value:0},cirrus:{value:raw(h.cloud)}};
 const m=new T.ShaderMaterial({uniforms:u,side:T.BackSide,depthWrite:false,depthTest:false,fog:false,toneMapped:false,
  vertexShader:'varying vec3 e;void main(){e=position;vec4 p=projectionMatrix*mat4(mat3(modelViewMatrix))*vec4(position,1.);gl_Position=p.xyww;}',
  fragmentShader:`varying vec3 e;uniform float lin;uniform vec3 cirrus;${SKY}${NOISE}
void main(){vec3 d=normalize(e),c=skyAt(d);if(lin<.5)c+=sunAt(d);
 if(d.y>.02){vec2 q=d.xz/(d.y+.12);float w=f2(vec2(q.x*1.3+q.y*.5,q.y*3.1-q.x)*1.1),a=smoothstep(.5,.86,w)*smoothstep(.02,.22,d.y)*.42;c=mix(c,cirrus,a*(night>.5?.5:1.));
  if(night>.5){vec3 g=floor(d*170.);float r=h3(g);vec3 f=fract(d*170.)-.5;c+=vec3(.9,.95,1.)*step(.9945,r)*smoothstep(.32,.0,length(f))*(.35+.65*h3(g+3.))*smoothstep(.02,.25,d.y)*(1.-a*2.);}}
 if(lin>.5)c=pow(c,vec3(2.2))*1.25;gl_FragColor=vec4(c,1.);}`});
 const o=new T.Mesh(new T.SphereGeometry(1,48,32),m);o.frustumCulled=false;o.renderOrder=-100;return o}
// a small blurred copy of the sky for reflections
export function skyLight(renderer,h){const s=new T.Scene,d=makeSky(h);d.material.uniforms.lin.value=1;d.material.vertexShader='varying vec3 e;void main(){e=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position*50.,1.);}';s.add(d);const g=new T.PMREMGenerator(renderer),t=g.fromScene(s,.02);g.dispose();d.geometry.dispose();d.material.dispose();return t}

// ---- clouds: soft puffs that always face the camera
function puff(){const c=document.createElement('canvas');c.width=c.height=256;const g=c.getContext('2d');let k=0;const r=()=>hash(k++,5,77);
 for(let i=0;i<150;i++){const a=r()*7,d=Math.sqrt(r())*72,x=128+Math.cos(a)*d,y=128+Math.sin(a)*d*.85,s=(1-d/110)*(24+r()*30),q=g.createRadialGradient(x,y,0,x,y,s);q.addColorStop(0,'rgba(255,255,255,.17)');q.addColorStop(1,'rgba(255,255,255,0)');g.fillStyle=q;g.fillRect(0,0,256,256)}
 const t=new T.CanvasTexture(c);t.generateMipmaps=true;return t}
export class Clouds{
 constructor(land,h,thermals,quality){const P=[];let id=0;const cloud=(x,z,y,s,n)=>{for(let i=0;i<n;i++){const a=hash(id,i,1)*6.283,d=Math.sqrt(hash(id,i,2)),v=hash(id,i,3)*(1-d*.75);P.push({x:x+Math.cos(a)*d*s*1.35,y:y+v*s*.75,z:z+Math.sin(a)*d*s*.95,s:s*(.55+hash(id,i,4)*.5)*(1-d*.25),l:clamp(.12+v*1.15+Math.cos(a)*d*.12,0,1),r:hash(id,i,5)*6.283,f:hash(id,i,6)})}id++};
  const extra=land.def.id==='alpine'?500:0;for(const t of thermals)cloud(t.x,t.z,t.top+extra*.2+40,230+hash(t.x|0,2,3)*150,quality>1?15:9);
  for(let i=0;i<70;i++)cloud((hash(i,1,51)-.5)*44000,(hash(i,2,51)-.5)*44000,1500+extra*1.6+hash(i,3,51)*500,240+hash(i,4,51)*380,quality>1?16:9);
  const n=P.length;this.P=P;const g=new T.InstancedBufferGeometry;g.setAttribute('position',new T.Float32BufferAttribute([-1,-1,0,1,-1,0,1,1,0,-1,1,0],3));g.setIndex([0,1,2,0,2,3]);this.a=new T.InstancedBufferAttribute(new Float32Array(n*4),4);this.b=new T.InstancedBufferAttribute(new Float32Array(n*3),3);g.setAttribute('a',this.a);g.setAttribute('b',this.b);g.instanceCount=n;
  const m=new T.ShaderMaterial({transparent:true,depthWrite:false,toneMapped:false,uniforms:{map:{value:puff()},lit:{value:raw(h.cloud)},shade:{value:raw(h.shade)},den:{value:h.haze},base:{value:raw(h.horizon)},glow:{value:raw(h.glow)},sun:{value:h.sun.clone()}},
   vertexShader:'attribute vec4 a;attribute vec3 b;varying vec2 u;varying vec3 v,w;void main(){vec4 p=viewMatrix*vec4(a.xyz,1.);float s=sin(b.y),c=cos(b.y);p.xy+=mat2(c,s,-s,c)*position.xy*a.w;u=position.xy*.5+.5;w=vec3(b.x+position.y*c*.18+position.x*s*.18,b.z,-p.z);v=transpose(mat3(viewMatrix))*p.xyz;gl_Position=projectionMatrix*p;}',
   fragmentShader:`uniform sampler2D map;uniform vec3 lit,shade,base,glow,sun;uniform float den;varying vec2 u;varying vec3 v,w;${HAZE}
void main(){float t=texture2D(map,u).a,a=smoothstep(.04,.8,t)*.82*smoothstep(8.,170.,w.z);if(a<.004)discard;vec3 c=mix(shade,lit,clamp(w.x+t*.14-.05,0.,1.));float s=max(dot(normalize(v),sun),0.);c+=glow*pow(s,8.)*1.3*(1.-t*.6);
 gl_FragColor=vec4(hazeAt(c,v,den*.62,1500.,base,glow,sun),a*exp(-max(w.z-14000.,0.)/9000.));}`});
  this.mesh=new T.Mesh(g,m);this.mesh.frustumCulled=false;this.mesh.renderOrder=20;this.t=0;this.sort({x:0,y:0,z:0})}
 // far puffs first, so near ones cover them
 sort(c){for(const p of this.P)p.d=(p.x-c.x)**2+(p.y-c.y)**2+(p.z-c.z)**2;this.P.sort((p,q)=>q.d-p.d);const a=this.a.array,b=this.b.array;this.P.forEach((p,i)=>{a[i*4]=p.x;a[i*4+1]=p.y;a[i*4+2]=p.z;a[i*4+3]=p.s;b[i*3]=p.l;b[i*3+1]=p.r;b[i*3+2]=p.f});this.a.needsUpdate=this.b.needsUpdate=true}
 update(dt,c){if((this.t+=dt)>.7){this.t=0;this.sort(c)}}
}
export const rawColor=raw;
