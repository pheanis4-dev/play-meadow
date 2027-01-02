// The camera: soft shade in corners, glow around bright things, and film colour. Left out on slower devices.
import * as T3 from '../vendor/three.min.js';
import {SUN} from './build.js';
const VS='varying vec2 v;void main(){v=uv;gl_Position=vec4(position.xy,0.,1.);}';
export class Lens{
 constructor(r){this.r=r;this.on=true;this.cam=new T3.OrthographicCamera(-1,1,1,-1,0,1);this.q=new T3.Mesh(new T3.PlaneGeometry(2,2));this.q.frustumCulled=false;this.s=new T3.Scene;this.s.add(this.q);
  const H=T3.HalfFloatType,rt=(o={})=>new T3.WebGLRenderTarget(4,4,{type:H,depthBuffer:false,...o});this.main=rt({depthBuffer:true,samples:4});this.main.depthTexture=new T3.DepthTexture(4,4,T3.UnsignedIntType);this.ao=rt({type:T3.UnsignedByteType});this.ao2=rt({type:T3.UnsignedByteType});this.g=[0,1,2,3].map(()=>rt());this.g2=[0,1,2].map(()=>rt());
  const m=(u,f)=>new T3.ShaderMaterial({uniforms:Object.fromEntries(Object.entries(u).map(([k,v])=>[k,{value:v}])),vertexShader:VS,fragmentShader:'varying vec2 v;'+Object.entries(u).map(([k,v])=>`uniform ${v==null?'sampler2D':v.isVector4?'vec4':v.isVector3?'vec3':v.isVector2?'vec2':'float'} ${k};`).join('')+f,depthTest:false,depthWrite:false,toneMapped:false});
  // how much of the sky each point can see, from the depth picture
  this.mAo=m({d:null,p:new T3.Vector4,px:new T3.Vector2},`float z(vec2 u){float a=texture2D(d,u).x*2.-1.;return 2.*p.z*p.w/(p.w+p.z-a*(p.w-p.z));}vec3 P(vec2 u){u=(floor(u/px+.25)+.5)*px;float q=z(u);return vec3((u*2.-1.)*p.xy*q,q);}
   void main(){vec3 o=P(v);if(o.z>260.||o.z<.4){gl_FragColor=vec4(1.);return;}vec3 a=P(v+vec2(px.x,0.))-o,a2=o-P(v-vec2(px.x,0.)),b=P(v+vec2(0.,px.y))-o,b2=o-P(v-vec2(0.,px.y));if(abs(a2.z)<abs(a.z))a=a2;if(abs(b2.z)<abs(b.z))b=b2;vec3 n=normalize(cross(b,a));if(n.z>0.)n=-n;
   float h=fract(52.9829189*fract(dot(gl_FragCoord.xy,vec2(.06711056,.00583715))))*6.2831,s=0.;for(int i=0;i<12;i++){float f=(float(i)+.5)/12.,g=h+float(i)*2.39996;float R=i<6?.55:2.6;vec2 u=v+vec2(cos(g),sin(g))*f*R/(o.z*p.xy*2.)*vec2(1.);vec3 k=P(u)-o;float l=dot(k,k);s+=max(0.,dot(n,k)/sqrt(l+1e-4)-.09)/(1.+l/(R*R)*1.6);}
   gl_FragColor=vec4(vec3(clamp(1.-s/12.*2.5,0.,1.)),1.);}`);
  this.mBl=m({t:null,d:null,px:new T3.Vector2,p:new T3.Vector4},`float z(vec2 u){float a=texture2D(d,u).x*2.-1.;return 2.*p.z*p.w/(p.w+p.z-a*(p.w-p.z));}void main(){float c=z(v),s=0.,w=0.;for(int i=-2;i<=2;i++){vec2 u=v+px*float(i);float k=exp(-abs(z(u)-c)/(.04*c+.1));s+=texture2D(t,u).r*k;w+=k;}gl_FragColor=vec4(vec3(s/w),1.);}`);
  this.mDn=m({t:null,px:new T3.Vector2,cut:0},`void main(){vec3 c=vec3(0.);for(int i=0;i<4;i++){vec2 o=vec2(i<2?-1.:1.,(i==0||i==2)?-1.:1.);c+=min(texture2D(t,v+px*o).rgb,vec3(18.))*.25;}float l=max(c.r,max(c.g,c.b));gl_FragColor=vec4(cut>0.?c*smoothstep(cut,cut*2.4,l):c,1.);}`);
  this.mUp=m({t:null,b:null,px:new T3.Vector2},`void main(){vec3 c=texture2D(t,v).rgb*.25;for(int i=0;i<4;i++){float a=float(i)*1.5708;c+=texture2D(t,v+px*vec2(cos(a),sin(a))*1.4).rgb*.1875;}gl_FragColor=vec4(c*.85+texture2D(b,v).rgb,1.);}`);
  this.mEnd=m({t:null,a:null,b:null,sun:new T3.Vector3,rush:0,asp:1,px:new T3.Vector2},`
   void main(){vec2 o=v-.5;vec3 c=texture2D(t,v).rgb;float r=dot(o,o);if(rush>.01){float j=fract(52.98*fract(dot(gl_FragCoord.xy,vec2(.0671,.00584))));for(int i=0;i<5;i++)c+=texture2D(t,v-o*max(0.,r-.07)*rush*.026*(float(i)+j)).rgb;c/=6.;}
   vec3 n=(texture2D(t,v+vec2(px.x,0.)).rgb+texture2D(t,v-vec2(px.x,0.)).rgb+texture2D(t,v+vec2(0.,px.y)).rgb+texture2D(t,v-vec2(0.,px.y)).rgb)*.25;c=max(c+clamp((c-n)*.28*(1.-min(1.,rush)),-.12,.12),0.);
   float ao=texture2D(a,v).r;c*=mix(vec3(ao*ao*.55+ao*.45),vec3(1.),smoothstep(1.2,3.,max(c.r,c.g)));c+=texture2D(b,v).rgb*.13;
   if(sun.z>0.){vec2 s=(v-sun.xy)*vec2(asp,1.);c+=vec3(1.,.72,.42)*exp(-dot(s,s)*3.2)*.16*sun.z;}
   float l=dot(c,vec3(.2126,.7152,.0722));c=mix(vec3(l),c,1.04);c*=mix(vec3(.95,1.,1.07),vec3(1.05,1.,.93),smoothstep(.03,.6,l));c*=1.-r*.62;gl_FragColor=vec4(c,1.);
   #include <tonemapping_fragment>
   #include <colorspace_fragment>
   gl_FragColor.rgb+=(fract(52.98*fract(dot(gl_FragCoord.xy,vec2(.0671,.00584))))-.5)*.012;}`);this.mEnd.toneMapped=true;this.v=new T3.Vector3}
 size(w,h){this.main.setSize(w,h);const s=(t,k)=>t.setSize(Math.max(2,w/k|0),Math.max(2,h/k|0));s(this.ao,2);s(this.ao2,2);this.g.forEach((t,i)=>s(t,4<<i));this.g2.forEach((t,i)=>s(t,4<<i));this.w=this.main.width;this.h=this.main.height}
 pass(m,to,u){for(const k in u){const x=m.uniforms[k];if(x.value?.set&&Array.isArray(u[k]))x.value.set(...u[k]);else x.value=u[k]}this.q.material=m;this.r.setRenderTarget(to);this.r.render(this.s,this.cam)}
 render(scene,cam,rush=0){const r=this.r;if(!this.on){r.setRenderTarget(null);r.render(scene,cam);return}r.setRenderTarget(this.main);r.render(scene,cam);const sh=r.shadowMap.autoUpdate;r.shadowMap.autoUpdate=false;
  const ty=Math.tan(cam.fov*Math.PI/360),p=[ty*cam.aspect,ty,cam.near,cam.far],d=this.main.depthTexture,ax=this.ao.width,ay=this.ao.height;this.pass(this.mAo,this.ao,{d,p,px:[1/this.w,1/this.h]});this.pass(this.mBl,this.ao2,{t:this.ao.texture,d,p,px:[1/ax,0]});this.pass(this.mBl,this.ao,{t:this.ao2.texture,d,p,px:[0,1/ay]});
  const g=this.g;let from=this.main;g.forEach((t,i)=>{this.pass(this.mDn,t,{t:from.texture,px:[.5/t.width,.5/t.height],cut:i?0:1.1});from=t});for(let i=2;i>=0;i--){this.pass(this.mUp,this.g2[i],{t:from.texture,b:g[i].texture,px:[1/from.width,1/from.height]});from=this.g2[i]}
  const s=this.v.copy(SUN).multiplyScalar(900).add(cam.position).project(cam),vis=s.z<1?Math.max(0,1-Math.max(Math.abs(s.x),Math.abs(s.y))*.45):0;this.pass(this.mEnd,null,{t:this.main.texture,a:this.ao.texture,b:this.g2[0].texture,sun:[s.x*.5+.5,s.y*.5+.5,vis],rush,asp:cam.aspect,px:[1/this.w,1/this.h]});r.shadowMap.autoUpdate=sh}
}
