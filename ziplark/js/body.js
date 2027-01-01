// Characters: sculpted in code from soft shapes, given a skeleton, and moved by poses.
import * as T3 from '../vendor/three.min.js';
import {clamp,lerp} from './city.js';
const S=Math.SQRT1_2,len=Math.hypot;
// name, parent, rest position. Left is +x; everyone faces +z and stands on y=0
const SH=[.2,1.47,0],EL=[.2+.29*S,1.47-.29*S,0],WR=[.2+.56*S,1.47-.56*S,.01];
const J=[['hips',-1,[0,.98,0]],['spine',0,[0,1.12,0]],['chest',1,[0,1.3,0]],['neck',2,[0,1.55,0]],['head',3,[0,1.63,0]]];
for(const[s,n]of[[1,'L'],[-1,'R']]){const m=p=>[p[0]*s,p[1],p[2]],b=J.length;J.push(['arm'+n,2,m(SH)],['fore'+n,b,m(EL)],['hand'+n,b+1,m(WR)],['thigh'+n,0,m([.1,.95,0])],['shin'+n,b+3,m([.125,.52,.01])],['foot'+n,b+4,m([.135,.09,-.02])])}
export const BONE=Object.fromEntries(J.map((j,i)=>[j[0],i]));
const TIP={hips:[0,1.1,0],spine:[0,1.3,0],chest:[0,1.5,0],neck:[0,1.63,0],head:[0,1.85,0]};
for(const[s,n]of[[1,'L'],[-1,'R']])Object.assign(TIP,{['arm'+n]:[EL[0]*s,EL[1],0],['fore'+n]:[WR[0]*s,WR[1],0],['hand'+n]:[(WR[0]+.09)*s,WR[1]-.09,0],['thigh'+n]:[.125*s,.52,.01],['shin'+n]:[.135*s,.09,-.02],['foot'+n]:[.145*s,.03,.15]});

// --- sculpting: round cones and ellipsoids melted together
const cone=(a,b,r,q,k=.03)=>({a,b,r,q,k}),egg=(c,r,k=.03)=>({c,e:r,k});
function shapes(kind){const o=[],two=f=>{for(const s of[1,-1])o.push(...f(s))},hero=kind==='hero',w=hero?1:.86;
 const arm=(s,t,z=0)=>[(.2+t*S)*s,1.47-t*S,z];
 o.push(cone([0,1.02,0],[0,1.2,.005],.118*w,.112*w,.05),cone([0,1.2,0],[0,1.4,-.005],.112*w,.13*w,.05),cone([0,1.5,-.005],[0,1.62,.008],.058*w,.052*w,.04));
 two(s=>[cone([.05*s,1.15,0],[.1*s,1.38,-.01],.085*w,hero?.125:.095,.05),egg([.075*s,.96,-.035],[.095*w,.1,.1*w],.05),cone([.04*s,1.57,-.015],[.17*s,1.5,-.01],.04,.045,.04),
  egg([.212*s,1.465,0],hero?[.088,.085,.085]:[.066,.066,.066],.03),cone(arm(s,.03),arm(s,.28),hero?.066:.05,hero?.049:.04,.03),cone(arm(s,.3),arm(s,.54,.008),hero?.055:.042,hero?.037:.03,.025),cone(arm(s,.58,.012),arm(s,.655,.022),hero?.047:.034,hero?.045:.03,.015),
  cone([.1*s,.93,0],[.125*s,.54,.01],.103*w,.064*w,.035),cone([.126*s,.52,.008],[.135*s,.12,-.015],.06*w,.041*w,.025),egg([.134*s,.37,-.034],[.052*w,.115,.05*w],.03),cone([.135*s,.06,-.04],[.147*s,.042,.14],.052,.04,.025)]);
 if(hero){two(s=>[egg([.078*s,1.41,.082],[.088,.068,.055],.02),egg([.105*s,1.3,.03],[.05,.11,.07],.03),...[1.08,1.165,1.25].map(y=>egg([.036*s,y,.098-(y-1.15)*.03],[.034,.038,.022],.012)),
   egg([arm(s,.15)[0],arm(s,.15)[1]+.01,.03],[.05,.062,.045],.02),egg([arm(s,.15)[0],arm(s,.15)[1]+.01,-.035],[.045,.06,.04],.02),
   egg([.105*s,.76,.045],[.066,.15,.055],.03),egg([.07*s,.64,.03],[.04,.07,.045],.025),
   cone(arm(s,.42,.005),arm(s,.53,.008),.058,.053,.01),egg([arm(s,.47,-.05)[0],arm(s,.47)[1],-.045],[.034,.05,.03],.01), // the winch on each wrist
   ...[-.032,-.0105,.011,.0325].flatMap((z,i)=>{const L=[.02,.03,.033,.028][i],a=arm(s,.672,z+.022),b=arm(s,.69+L,z*.95+.024),q=(p,d,u)=>[p[0]-d*S*s+u*S*s,p[1]-d*S-u*S,p[2]];const m=q(b,.014,0),e=q(b,.046,-.012);return[cone(a,m,.0135,.0125,.005),cone(m,e,.0125,.0105,.004)]}),cone(arm(s,.61,.05),[arm(s,.67)[0]-.02*s,arm(s,.67)[1]-.02,.078],.0165,.0125,.012),
   cone([.129*s,.4,-.012],[.131*s,.37,-.012],.071,.069,.008)]);
  // helmet with a lark's crest swept back, and a brow over the visor
  o.push(egg([0,1.72,.008],[.09,.118,.11],.02),egg([0,1.645,.045],[.055,.045,.055],.03),egg([0,1.765,.09],[.082,.016,.034],.012),cone([0,1.825,.05],[0,1.9,-.15],.018,.008,.02),cone([0,1.8,-.03],[0,1.84,-.17],.02,.007,.02));two(s=>[cone([.06*s,1.77,-.02],[.085*s,1.81,-.14],.02,.006,.015)])}
 else{o.push(egg([0,1.715,.008],[.076,.108,.092],.02),egg([0,1.65,.035],[.05,.045,.05],.03),egg([0,1.7,.1],[.014,.022,.02],.012),egg([0,1.755,-.02],[.09,.085,.095],.012));
  if(kind==='woman')o.push(cone([0,1.74,-.07],[0,1.52,-.095],.07,.045,.03))}
 return o}
function dist(s,x,y,z){if(s.e){const[a,b,c]=s.e,p=(x-s.c[0]),q=(y-s.c[1]),r=(z-s.c[2]),k0=len(p/a,q/b,r/c),k1=len(p/a/a,q/b/b,r/c/c);return k1<1e-6?-Math.min(a,b,c):k0*(k0-1)/k1}
 const{a,b}=s,ux=b[0]-a[0],uy=b[1]-a[1],uz=b[2]-a[2],px=x-a[0],py=y-a[1],pz=z-a[2],t=clamp((px*ux+py*uy+pz*uz)/(ux*ux+uy*uy+uz*uz),0,1);return len(px-ux*t,py-uy*t,pz-uz*t)-lerp(s.r,s.q,t)}
function field(list){return(x,y,z)=>{let d=9;for(const s of list){const e=dist(s,x,y,z);if(e>d+s.k)continue;const h=Math.max(s.k-Math.abs(d-e),0)/s.k;d=Math.min(d,e)-h*h*s.k*.25}return d}}
// turn the soft shape into a mesh (surface nets)
export function sculpt(kind,h){const f=field(shapes(kind)),lo=[-.74,-.03,-.24],n=[Math.ceil(1.48/h),Math.ceil(1.98/h),Math.ceil(.5/h)],[X,Y,Z]=n,D=new Float32Array(X*Y*Z).fill(1),C=4,id=(i,j,k)=>i+X*(j+Y*k);
 for(let k=0;k<Z;k+=C)for(let j=0;j<Y;j+=C)for(let i=0;i<X;i+=C){if(Math.abs(f(lo[0]+(i+2)*h,lo[1]+(j+2)*h,lo[2]+(k+2)*h))>h*C*1.3)continue;
  for(let c=k;c<Math.min(Z,k+C);c++)for(let b=j;b<Math.min(Y,j+C);b++)for(let a=i;a<Math.min(X,i+C);a++)D[id(a,b,c)]=f(lo[0]+a*h,lo[1]+b*h,lo[2]+c*h)}
 // cells skipped inside the body must count as inside
 for(let k=0;k<Z;k+=C)for(let j=0;j<Y;j+=C)for(let i=0;i<X;i+=C)if(D[id(i,j,k)]===1&&f(lo[0]+(i+2)*h,lo[1]+(j+2)*h,lo[2]+(k+2)*h)<0)for(let c=k;c<Math.min(Z,k+C);c++)for(let b=j;b<Math.min(Y,j+C);b++)for(let a=i;a<Math.min(X,i+C);a++)D[id(a,b,c)]=-1;
 const V=new Int32Array(X*Y*Z).fill(-1),P=[],I=[];const ed=[];for(let a=0;a<8;a++)for(const b of[1,2,4])if(!(a&b))ed.push([a,a|b]);
 for(let k=0;k<Z-1;k++)for(let j=0;j<Y-1;j++)for(let i=0;i<X-1;i++){const d=[];let m=0;for(let c=0;c<8;c++){const v=D[id(i+(c&1),j+(c>>1&1),k+(c>>2))];d.push(v);if(v<0)m++}if(!m||m===8)continue;let x=0,y=0,z=0,q=0;for(const[a,b]of ed)if(d[a]<0!==d[b]<0){const t=d[a]/(d[a]-d[b]);x+=lerp(a&1,b&1,t);y+=lerp(a>>1&1,b>>1&1,t);z+=lerp(a>>2,b>>2,t);q++}V[id(i,j,k)]=P.length/3;P.push(lo[0]+(i+x/q)*h,lo[1]+(j+y/q)*h,lo[2]+(k+z/q)*h)}
 const quad=(a,b,c,d,fl)=>{if(a<0||b<0||c<0||d<0)return;fl?I.push(a,b,c,a,c,d):I.push(a,c,b,a,d,c)};
 for(let k=1;k<Z-1;k++)for(let j=1;j<Y-1;j++)for(let i=1;i<X-1;i++){const s=D[id(i,j,k)]<0;
  if(s!==D[id(i+1,j,k)]<0)quad(V[id(i,j-1,k-1)],V[id(i,j,k-1)],V[id(i,j,k)],V[id(i,j-1,k)],s);
  if(s!==D[id(i,j+1,k)]<0)quad(V[id(i-1,j,k-1)],V[id(i-1,j,k)],V[id(i,j,k)],V[id(i,j,k-1)],s);
  if(s!==D[id(i,j,k+1)]<0)quad(V[id(i-1,j-1,k)],V[id(i,j-1,k)],V[id(i,j,k)],V[id(i-1,j,k)],s)}
 const c=P.length/3,N=new Float32Array(c*3),si=new Uint16Array(c*4),sw=new Float32Array(c*4),e=h*.6;
 for(let v=0;v<c;v++){const[x,y,z]=[P[v*3],P[v*3+1],P[v*3+2]];let a=f(x+e,y,z)-f(x-e,y,z),b=f(x,y+e,z)-f(x,y-e,z),g=f(x,y,z+e)-f(x,y,z-e);const l=len(a,b,g)||1;N.set([a/l,b/l,g/l],v*3);
  const w=J.map(([n,,p],i)=>{if(n.endsWith('L')&&x<-.01||n.endsWith('R')&&x>.01)return[i,0];const r=/hips|spine|chest/.test(n)?.1:n==='head'?.06:n.startsWith('thigh')?.05:.02;const d=Math.max(.012,dist({a:p,b:TIP[n],r,q:r},x,y,z));return[i,1/d**5]}).sort((a,b)=>b[1]-a[1]).slice(0,4),t=w.reduce((q,o)=>q+o[1],0);w.forEach((o,i)=>{si[v*4+i]=o[0];sw[v*4+i]=o[1]/t})}
 const g=new T3.BufferGeometry();g.setAttribute('position',new T3.Float32BufferAttribute(P,3));g.setAttribute('normal',new T3.BufferAttribute(N,3));g.setAttribute('skinIndex',new T3.BufferAttribute(si,4));g.setAttribute('skinWeight',new T3.BufferAttribute(sw,4));g.setIndex(I);return g}

// --- clothes are painted by position on the body, so edges stay sharp
const paintBy=(m,uni,code,extra='')=>{m.onBeforeCompile=s=>{Object.assign(s.uniforms,uni);s.vertexShader=s.vertexShader.replace('#include <common>','#include <common>\nvarying vec3 vRest;').replace('#include <begin_vertex>','#include <begin_vertex>\nvRest=position;');
 s.fragmentShader=s.fragmentShader.replace('#include <common>',`#include <common>\nvarying vec3 vRest;${Object.keys(uni).map(k=>`uniform vec3 ${k};`).join('')}float ss(float a){return smoothstep(-.0025,.0025,a);}float hv(vec3 p){p=fract(p*.3183099+.1);p*=17.;return fract(p.x*p.y*p.z*(p.x+p.y+p.z));}float vn(vec3 x){vec3 i=floor(x),f=fract(x);f=f*f*(3.-2.*f);return mix(mix(mix(hv(i),hv(i+vec3(1,0,0)),f.x),mix(hv(i+vec3(0,1,0)),hv(i+vec3(1,1,0)),f.x),f.y),mix(mix(hv(i+vec3(0,0,1)),hv(i+vec3(1,0,1)),f.x),mix(hv(i+vec3(0,1,1)),hv(i+vec3(1,1,1)),f.x),f.y),f.z);}`).replace('#include <map_fragment>',`vec3 q=vRest;float ax=abs(q.x),gl=0.,mt=0.,hd=0.,rg=roughness;vec3 col;${code}
{float w=vn(q*vec3(9.,7.,9.))*.6+vn(q*31.)*.4;col*=.72+.5*w;col*=mix(.6,1.,smoothstep(.0,.5,q.y));}diffuseColor.rgb=col;`).replace('#include <normal_fragment_maps>',`#include <normal_fragment_maps>
{ // cloth weave up close, and creases where the body bends
float el=(ax-.2)*.7071-(q.y-1.47)*.7071,onA=max(step(.2,ax)*step(.96,q.y),step(.36,ax)),near=smoothstep(4.5,1.2,length(vViewPosition));float bend=onA>.5?exp(-pow((el-.29)/.075,2.)):exp(-pow((q.y-.53)/.085,2.))+exp(-pow((q.y-1.06)/.07,2.))*.8+exp(-pow((q.y-.9)/.06,2.))*.8;float h=(vn(vec3(q.x*16.,(q.y+ax*.4)*58.,q.z*16.))*.0075*bend+vn(vec3(q.x*26.,q.y*17.,q.z*26.))*.0035)*${extra||'1.'}*(1.-hd)+hd*vn(q*60.)*.0004;h+=sin((q.x+q.y+q.z)*1400.)*sin((q.x-q.y+q.z)*1400.)*.00016*near*(1.-hd);vec3 dx=dFdx(-vViewPosition),dy=dFdy(-vViewPosition),r1=cross(dy,normal),r2=cross(normal,dx);float dt=dot(dx,r1);normal=normalize(abs(dt)*normal-sign(dt)*(dFdx(h)*r1+dFdy(h)*r2));}`).replace('#include <roughnessmap_fragment>','float roughnessFactor=mix(rg,.08,gl);').replace('#include <metalnessmap_fragment>','float metalnessFactor=mt;')};m.customProgramCacheKey=()=>code.length+code.slice(0,40)+extra;return m};
export const SUITS=[['First Flight',0x0d6265,0xc95a14,0xd2c3a0,0x14191c,0xe09a28],['Night Shift',0x1d2130,0x5f8f2c,0xb9c4a4,0x0e1014,0xa9cf4a],['Snowbird',0xaab2b8,0x22678f,0xe4e6e4,0x252e38,0xd88a3a],['Plum Jam',0x452450,0xb9862a,0xcdb9bd,0x17101a,0x5fb8aa]];
export const suitMat=()=>{const c=()=>({value:new T3.Color}),uni={cA:c(),cB:c(),cC:c(),cD:c(),cV:c()},m=paintBy(new T3.MeshStandardMaterial({roughness:.68}),uni,`
 float arm=(ax-.2)*.7071-(q.y-1.47)*.7071,isArm=max(step(.2,ax)*step(.96,q.y),step(.36,ax));col=cA;
 float chev=q.y-1.24-ax*1.05;float front=ss(chev)*(1.-isArm);col=mix(col,cB,front);                                  // orange yoke
 col=mix(col,cC,ss(.013-abs(chev))*(1.-isArm)*step(ax,.24));                                                             // cream piping
 col=mix(col,cD,ss(ax-.112+abs(q.y-1.15)*.16)*step(q.y,1.33)*step(1.04,q.y)*(1.-isArm));                               // dark sides
 if(q.z>0.&&isArm<.5){float w=q.y-1.405+ax*.35-max(0.,ax-.035)*1.1;float wing=ss(.014-abs(w))*ss(.088-ax)+ss(.011-abs(w+.034))*ss(.058-ax)+ss(.02-length(vec2(ax,q.y-1.412)));col=mix(col,cC,min(1.,wing));} // wings on the chest
 col=mix(col,cD,ss(.028-abs(q.y-1.005))*(1.-isArm));col=mix(col,cV,ss(.026-max(ax,abs(q.y-1.005)))*step(0.,q.z));       // belt
 col=mix(col,cD,isArm*ss(.012-abs(arm-.14)));col=mix(col,cC,isArm*ss(.006-abs(arm-.14)));
 float gl2=isArm*ss(arm-.405);col=mix(col,cB,gl2);col=mix(col,cD,isArm*ss(arm-.545));col=mix(col,cC,isArm*ss(.006-abs(arm-.415)));
 if(isArm>.5&&q.z<-.052&&arm>.42&&arm<.52){col=cV;mt=.8;gl=.7;}
 if(q.y<.94&&isArm<.5){float st=ss(ax-.168+(.94-q.y)*.03);col=mix(col,cD,st*step(.42,q.y));col=mix(col,cB,ss(.395-q.y));col=mix(col,cC,ss(.01-abs(q.y-.392)));col=mix(col,cD,ss(.03-q.y));}
 if(q.y>1.565&&isArm<.5){col=mix(cA,cD,ss(1.6-q.y));col=mix(col,cB,ss(.02+max(0.,-q.z)*.12-ax)*ss(q.y-1.775)+ss(-.13-q.z));
  float vi=ss(.038-abs(q.y-1.718+ax*.12))*ss(q.z-.035)*ss(.088-ax);col=mix(col,cC,ss(.047-abs(q.y-1.718+ax*.12))*ss(q.z-.025)*step(1.66,q.y));col=mix(col,cV,vi);gl=max(gl,vi);mt=max(mt,vi*.7);}
 float arB=distance(col,cB),arD=distance(col,cD);if(arB<.004&&(q.y<.4||isArm>.5||q.y>1.56)){hd=1.;rg=.36+.25*vn(q*40.);}else if(arB<.004)rg=.55;else if(arD<.004)rg=.5;if(q.y>1.6&&isArm<.5&&gl<.5){hd=1.;rg=.34;}col*=1.-.55*ss(.0035-abs(abs(chev)-.0155))*step(1.05,q.y)*(1.-isArm);`);
 m.wear=i=>['cA','cB','cC','cD','cV'].forEach((k,n)=>uni[k].value.set(SUITS[i][n+1]));m.wear(0);return m};
export const cloth=(skin,hair,top,legs,shoe)=>{const c=v=>({value:new T3.Color(v)});return paintBy(new T3.MeshStandardMaterial({roughness:.8}),{cS:c(skin),cH:c(hair),cT:c(top),cL:c(legs),cF:c(shoe)},`
 float arm=(ax-.2)*.7071-(q.y-1.47)*.7071,isArm=max(step(.2,ax)*step(.96,q.y),step(.36,ax));col=mix(cL,cT,ss(q.y-1.0));if(isArm>.5)col=mix(cT,cS,ss(arm-.2));
 if(q.y<.95)col=mix(cL,cF,ss(.085-q.y));if(isArm<.5&&q.y>1.5){col=mix(cT,cS,ss(q.y-1.53));float h=max(ss(q.y-1.775),ss(.01-q.z)*ss(q.y-1.62));if(q.z<-.05)h=1.;col=mix(col,cH,h);if(q.z>.07){col=mix(col,vec3(.03),ss(.0085-length(vec2(ax-.032,q.y-1.722))));col=mix(col,vec3(.35,.08,.07),ss(.018-ax)*ss(.004-abs(q.y-1.66)));}}`)};

// --- robots: hard parts, each fixed to one bone
export function robot(kind){const gs=[],C=new T3.Color;const add=(g,bone,col,x=0,y=0,z=0,glow=0)=>{if(g.index)g=g.toNonIndexed();g.translate(x,y,z);const n=g.attributes.position.count,si=new Uint16Array(n*4),sw=new Float32Array(n*4),cl=new Float32Array(n*3),gw=new Float32Array(n).fill(glow);C.set(col);for(let i=0;i<n;i++){si[i*4]=BONE[bone];sw[i*4]=1;C.toArray(cl,i*3)}g.deleteAttribute('uv');g.setAttribute('skinIndex',new T3.BufferAttribute(si,4));g.setAttribute('skinWeight',new T3.BufferAttribute(sw,4));g.setAttribute('color',new T3.BufferAttribute(cl,3));g.setAttribute('glow',new T3.BufferAttribute(gw,1));gs.push(g)};
 const cyl=(a,b,h,s=18)=>new T3.CylinderGeometry(a,b,h,s),ball=r=>new T3.SphereGeometry(r,16,12),lathe=p=>new T3.LatheGeometry(p.map(v=>new T3.Vector2(...v)),22),ring=(r,t)=>new T3.TorusGeometry(r,t,8,22).rotateX(Math.PI/2);
 const big=kind==='brute'||kind==='boss',body=kind==='boss'?0x4d2a5c:big?0x8a2c1c:0x566b2c,trim=0x35393f,rust=0xc98a3c,eye=kind==='boss'?0xff5a2a:big?0xffb020:0x7dffea,w=big?1.35:1;
 add(lathe([[0,.98],[.13*w,.99],[.19*w,1.08],[.215*w,1.25],[.2*w,1.42],[.13*w,1.5],[0,1.51]]),'chest',body);for(const y of[1.1,1.4])add(ring(.2*w,.014),'chest',rust,0,y);add(cyl(.07*w,.07*w,.02).rotateX(Math.PI/2),'chest',eye,0,1.27,.212*w,.8);add(ring(.078*w,.012).rotateX(Math.PI/2),'chest',trim,0,1.27,.215*w);
 add(cyl(.05,.06,.1),'neck',trim,0,1.54);add(cyl(.16,.12,.05),'hips',trim,0,.95);
 // an upturned bucket for a head, with its handle
 add(lathe([[0,1.86],[.095,1.855],[.11,1.84],[.14,1.62],[.15,1.61],[.15,1.59],[0,1.59]]),'head',kind==='boss'?0xd8b04a:0xb9c0c4);add(new T3.TorusGeometry(.13,.01,6,20,Math.PI),'head',trim,0,1.8,0);add(new T3.BoxGeometry(.17,.05,.03),'head',0x15181b,0,1.72,.117);for(const s of[1,-1])add(ball(.021),'head',eye,.042*s,1.72,.13,1.6);
 if(kind==='boss'){for(let i=0;i<5;i++){const a=(i-2)*.5;add(new T3.ConeGeometry(.03,.12,4),'head',0xffd75e,Math.sin(a)*.1,1.9,Math.cos(a)*.1-.03)}}
 for(const[s,n]of[[1,'L'],[-1,'R']]){const at=(t)=>[(.2+t*S)*s,1.47-t*S,0],rot=g=>g.rotateZ(s*Math.PI/4),x=big?.05:.02;
  add(ball(.085*w),'arm'+n,rust,at(0)[0]+x*s,at(0)[1],0);add(rot(cyl(.035*w,.035*w,.26)),'arm'+n,trim,at(.16)[0]+x*s,at(.16)[1],0);add(ball(.052*w),'fore'+n,rust,at(.29)[0]+x*s,at(.29)[1],0);add(rot(cyl(.05*w,.075*w*(big?1.25:1),.25)),'fore'+n,body,at(.44)[0]+x*s,at(.44)[1],0);
  for(const[a,b]of[[.04,.02],[-.04,.02],[0,-.045]])add(rot(new T3.BoxGeometry(.03*w,.12*w,.03*w)),'hand'+n,trim,at(.63)[0]+x*s+a*S*w,at(.63)[1]+a*S*w*s,b*w);
  add(ball(.06),'thigh'+n,rust,.1*s,.93);add(cyl(.04*w,.04*w,.36),'thigh'+n,trim,.112*s,.74);add(ball(.056*w),'shin'+n,rust,.125*s,.52,.01);add(cyl(.05*w,.072*w,.34),'shin'+n,body,.13*s,.31);add(new T3.BoxGeometry(.14*w,.075,.26*w),'foot'+n,trim,.14*s,.038,.045)}
 return T3.mergeGeometries(gs)}
export const robotMat=()=>{const m=new T3.MeshStandardMaterial({vertexColors:true,roughness:.36,metalness:.5});const u=m.flash={value:0};m.onBeforeCompile=s=>{s.uniforms.flash=u;s.vertexShader=s.vertexShader.replace('#include <common>','#include <common>\nattribute float glow;varying float vG;varying vec3 vRest;').replace('#include <begin_vertex>','#include <begin_vertex>\nvG=glow;vRest=position;');s.fragmentShader=s.fragmentShader.replace('#include <common>','#include <common>\nvarying float vG;uniform float flash;varying vec3 vRest;float hv(vec3 p){p=fract(p*.3183099+.1);p*=17.;return fract(p.x*p.y*p.z*(p.x+p.y+p.z));}float vn(vec3 x){vec3 i=floor(x),f=fract(x);f=f*f*(3.-2.*f);return mix(mix(mix(hv(i),hv(i+vec3(1,0,0)),f.x),mix(hv(i+vec3(0,1,0)),hv(i+vec3(1,1,0)),f.x),f.y),mix(mix(hv(i+vec3(0,0,1)),hv(i+vec3(1,0,1)),f.x),mix(hv(i+vec3(0,1,1)),hv(i+vec3(1,1,1)),f.x),f.y),f.z);}').replace('#include <color_fragment>','#include <color_fragment>\nfloat ru=vn(vRest*11.)*.55+vn(vRest*37.)*.3+vn(vRest*95.)*.15,rs=smoothstep(.52,.64,ru);diffuseColor.rgb*=.55+.6*vn(vRest*vec3(23.,5.,23.));diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.13,.05,.022)*(.6+ru),rs*.9*(1.-min(1.,vG)));').replace('#include <roughnessmap_fragment>','float roughnessFactor=mix(.3+.25*ru,.92,rs);').replace('#include <metalnessmap_fragment>','float metalnessFactor=mix(.72,.1,rs);').replace('#include <emissivemap_fragment>','totalEmissiveRadiance+=vColor.rgb*vG+vec3(1.,.75,.35)*flash;')};m.customProgramCacheKey=()=>'robot';return m};

// --- skeleton and poses. Angles are degrees from standing with arms at the sides
const E=new T3.Euler,Q=new T3.Quaternion,R=Math.PI/180,DL=new T3.Quaternion().setFromAxisAngle(new T3.Vector3(0,0,1),-Math.PI/4),DR=DL.clone().invert();
export class Body{
 constructor(geo,mat,scale=1){const bones=this.bones=J.map(([n,p,at],i)=>{const b=new T3.Bone;b.name=n;const o=p<0?[0,0,0]:J[p][2];b.position.set(at[0]-o[0],at[1]-o[1],at[2]-o[2]);return b});J.forEach(([,p],i)=>{if(p>=0)bones[p].add(bones[i])});
  const m=this.mesh=new T3.SkinnedMesh(geo,mat);m.add(bones[0]);m.updateMatrixWorld(true);m.bind(new T3.Skeleton(bones));m.castShadow=true;m.receiveShadow=true;m.frustumCulled=false;this.root=new T3.Group;this.tilt=new T3.Group;this.tilt.add(m);this.root.add(this.tilt);this.root.scale.setScalar(scale);this.a=new Float32Array(J.length*3);this.to=new Float32Array(J.length*3);this.y=0}
 pose(p,dt,rate=14){const{a,to,bones}=this,k=dt>=1?1:1-Math.exp(-dt*rate);to.fill(0);for(const n in p){if(n==='y')continue;const i=BONE[n],v=p[n];if(typeof v==='number')to[i*3]=v;else to.set(v,i*3)}for(let i=0;i<a.length;i++)a[i]+=(to[i]-a[i])*k;this.y+=((p.y||0)-this.y)*k;
  for(let i=0;i<J.length;i++){const n=J[i][0],right=n.endsWith('R');E.set(a[i*3]*R,a[i*3+1]*R*(right?-1:1),a[i*3+2]*R*(right?-1:1));const q=bones[i].quaternion.setFromEuler(E),D=right?DR:DL;if(n.startsWith('arm'))q.multiply(D);else if(/^(fore|hand)/.test(n)){Q.copy(D).invert();q.premultiply(Q).multiply(D)}}
  bones[0].position.y=.98+this.y}
 at(n,out){return this.bones[BONE[n]].getWorldPosition(out)}
}
const s=Math.sin;
export const POSE={
 idle:t=>({spine:2+s(t*1.8),chest:-4,armL:[-4,0,15+s(t*1.8)*1.5],armR:[-4,0,15+s(t*1.8)*1.5],foreL:-24,foreR:-24,thighL:[-4,0,7],thighR:[3,0,7],shinL:5,shinR:5,footL:-2,footR:-6,head:[0,s(t*.5)*14,0],y:-.008}),
 guard:t=>({hips:[0,20,0],spine:8,chest:[4,-10,0],armL:[-52,0,14],armR:[-38,0,16],foreL:-92,foreR:-112,thighL:[-30,0,8],thighR:[16,0,10],shinL:34,shinR:30,footL:-6,footR:-30,head:[0,-10,0],y:-.06+s(t*6)*.008}),
 run:(h,k)=>{const a=s(h),b=s(h+Math.PI),kn=o=>Math.max(0,Math.sin(h+o))*lerp(40,98,k)+lerp(8,14,k),am=lerp(24,58,k);return{hips:[lerp(2,10,k),-a*9,0],spine:lerp(2,8,k),chest:[2,a*16,0],head:[-lerp(2,14,k),-a*6,0],thighL:-a*am-lerp(2,14,k),thighR:-b*am-lerp(2,14,k),shinL:kn(-1.9+Math.PI),shinR:kn(-1.9),footL:a*16,footR:b*16,armL:[a*am*.95,0,10],armR:[b*am*.95,0,10],foreL:-lerp(28,92,k),foreR:-lerp(28,92,k),y:Math.abs(Math.cos(h))*.05*k-.03}},
 up:()=>({spine:-6,chest:-8,head:-8,armL:[-150,0,24],armR:[-40,0,40],foreL:-20,foreR:-50,thighL:-72,thighR:8,shinL:88,shinR:38,footL:30,footR:40}),
 fall:t=>({spine:6,chest:-10,head:16,armL:[-28,0,82+s(t*7)*7],armR:[-28,0,82-s(t*7)*7],foreL:-30,foreR:-30,thighL:[-34,0,12],thighR:[4,0,14],shinL:52,shinR:46,footL:30,footR:34}),
 dive:()=>({spine:-4,chest:-6,head:-36,armL:[22,0,24],armR:[22,0,24],foreL:-8,foreR:-8,thighL:[4,0,3],thighR:[10,0,3],shinL:8,shinR:14,footL:48,footR:48}),
 // one arm up the line; legs kick through as the swing passes the bottom
 swing:(g,right)=>{const o={spine:[-6-g*12,0,0],chest:[-8,right?-16:16,0],head:[10+g*12,right?14:-14,0],thighL:lerp(26,-84,g*.5+.5),thighR:lerp(40,-52,g*.5+.5),shinL:lerp(72,42,g*.5+.5),shinR:lerp(46,74,g*.5+.5),footL:36,footR:36};o['arm'+(right?'R':'L')]=[-176,0,6];o['fore'+(right?'R':'L')]=-6;o['arm'+(right?'L':'R')]=[lerp(36,-26,g*.5+.5),0,62];o['fore'+(right?'L':'R')]=-34;return o},
 tuck:()=>({spine:34,chest:22,head:30,armL:[-64,0,10],armR:[-64,0,10],foreL:-84,foreR:-84,thighL:-112,thighR:-112,shinL:124,shinR:124,footL:20,footR:20}),
 climb:h=>{const a=s(h);return{spine:-4,chest:[-6,a*8,0],head:-30,armL:[-140-a*34,0,24],armR:[-140+a*34,0,24],foreL:-46+a*30,foreR:-46-a*30,thighL:[-62+a*34,0,38],thighR:[-62-a*34,0,38],shinL:92-a*22,shinR:92+a*22,footL:16,footR:16}},
 zip:()=>({spine:4,chest:-8,head:-40,armL:[-178,0,2],armR:[-178,0,2],foreL:-4,foreR:-4,thighL:10,thighR:22,shinL:12,shinR:34,footL:46,footR:46}),
 dash:()=>({hips:[34,0,0],spine:16,chest:6,head:-44,armL:[44,0,24],armR:[44,0,24],foreL:-18,foreR:-18,thighL:-76,thighR:34,shinL:74,shinR:28,footL:0,footR:36,y:-.1}),
 hit0:()=>({hips:[6,-24,0],spine:10,chest:[8,-34,0],head:[0,46,0],armR:[-94,0,-4],foreR:-4,armL:[14,0,24],foreL:-122,thighL:-36,thighR:28,shinL:40,shinR:18,footR:-36,y:-.08}),
 hit1:()=>({hips:[6,26,0],spine:8,chest:[6,38,0],head:[0,-48,0],armL:[-98,0,-6],foreL:-4,armR:[14,0,24],foreR:-122,thighR:-38,thighL:26,shinR:42,shinL:18,footL:-34,y:-.08}),
 hit2:()=>({hips:[-26,-34,0],spine:-14,chest:[-4,14,0],head:[20,24,0],thighR:[-112,0,10],shinR:6,footR:10,thighL:10,shinL:10,armL:[-30,0,64],armR:[30,0,54],foreL:-60,foreR:-60}),
 burst:()=>({spine:-16,chest:-20,head:-12,armL:[-20,0,98],armR:[-20,0,98],foreL:-4,foreR:-4,thighL:[-10,0,24],thighR:[-4,0,24],shinL:12,shinR:10,y:-.03}),
 ow:()=>({hips:[-14,0,0],spine:-20,chest:-14,head:26,armL:[-54,0,40],armR:[-54,0,40],foreL:-50,foreR:-50,thighL:-34,thighR:-6,shinL:30,shinR:30,y:-.05}),
 wave:t=>({head:[-18,0,0],armR:[-150,0,26+s(t*9)*16],foreR:-24,armL:[0,0,10],foreL:-12}),
 wind:()=>({hips:[-8,-26,0],chest:[-8,-36,0],armR:[-150,0,40],foreR:-70,armL:[-60,0,20],foreL:-40,thighL:-24,thighR:14,shinL:26,shinR:14,y:-.04}),
 slam:()=>({hips:[24,16,0],spine:18,chest:[12,24,0],armR:[-72,0,4],foreR:-10,armL:[16,0,30],foreL:-40,thighL:-48,thighR:18,shinL:54,shinR:22,y:-.14}),
 dead:()=>({hips:[-86,0,0],armL:[-30,0,80],armR:[-60,0,70],foreL:-20,foreR:-40,thighL:[-20,0,14],thighR:[0,0,18],shinL:30,shinR:10,y:-.84})};
