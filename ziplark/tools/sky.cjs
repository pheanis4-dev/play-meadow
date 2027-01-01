// Draws the sky picture (sun, haze and lit clouds) once, so the game only has to show it.
//   node ziplark/tools/sky.cjs out.png     then save it as assets/sky.webp
const{chromium}=require('playwright'),fs=require('fs');const W=4096,H=1024,TW=512,TH=256;
const frag=`#version 300 es
precision highp float;out vec4 o;uniform vec2 off;const vec3 S=vec3(.507,.663,.551);
float h(vec3 p){p=fract(p*.3183099+.1);p*=17.;return fract(p.x*p.y*p.z*(p.x+p.y+p.z));}
float n(vec3 x){vec3 i=floor(x),f=fract(x);f=f*f*f*(f*(f*6.-15.)+10.);return mix(mix(mix(h(i),h(i+vec3(1,0,0)),f.x),mix(h(i+vec3(0,1,0)),h(i+vec3(1,1,0)),f.x),f.y),mix(mix(h(i+vec3(0,0,1)),h(i+vec3(1,0,1)),f.x),mix(h(i+vec3(0,1,1)),h(i+vec3(1,1,1)),f.x),f.y),f.z);}
mat3 m=mat3(0.,.8,.6,-.8,.36,-.48,-.6,-.48,.64);
float fb(vec3 p,int c){float v=0.,a=.5;for(int i=0;i<c;i++){v+=a*n(p);p=m*p*2.07;a*=.5;}return v;}
const float B=1300.,T=3000.;
float den(vec3 p,int c){float y=(p.y-B)/(T-B);if(y<0.||y>1.)return 0.;float cov=fb(vec3(p.xz*.00017,3.7),3);float s=smoothstep(.5,.7,cov);float prof=smoothstep(0.,.09,y)*smoothstep(1.,.25,y/(.35+.75*s));float d=fb(p*.00105+vec3(5.,0.,2.),c);return clamp((d-.62+s*.36)*prof*3.4,0.,1.);}
void main(){vec2 uv=(gl_FragCoord.xy+off)/vec2(${W}.,${H}.);float a=(uv.x-.5)*6.2831853,e=uv.y*1.5707963;vec3 v=vec3(cos(a)*cos(e),sin(e),sin(a)*cos(e));
 float mu=dot(v,S),y=max(v.y,0.);vec3 zen=vec3(.085,.2,.47),hor=vec3(.52,.62,.72);vec3 c=mix(hor,zen,1.-exp(-y*3.4));c=mix(c,vec3(.78,.7,.58),exp(-y*9.)*.45*(.55+.45*mu));c+=vec3(1.,.78,.5)*(pow(max(mu,0.),6.)*.13+pow(max(mu,0.),60.)*.3);
 float tr=1.;vec3 L=vec3(0.);if(v.y>.012){float t0=B/v.y,t1=min(T/v.y,t0+16000.);const int N=72;float dt=(t1-t0)/float(N),t=t0+dt*h(vec3(gl_FragCoord.xy+off,1.));float ph=.35+1.1*pow(max(mu*.5+.5,0.),5.)+.9*pow(max(mu,0.),24.);
  for(int i=0;i<N;i++){vec3 p=v*t;float d=den(p,6);if(d>.005){float l=0.;for(int k=1;k<=6;k++)l+=den(p+S*float(k*k)*18.,4)*float(2*k-1)*18.;float q=exp(-l*.011)*.8+exp(-l*.0025)*.28,pow_=1.-.75*exp(-d*9.);float yy=(p.y-B)/(T-B);vec3 li=vec3(1.,.9,.76)*q*pow_*ph*1.75+mix(vec3(.3,.34,.4),vec3(.46,.56,.7),yy)*.72;float s=1.-exp(-d*dt*.0085);L+=tr*s*mix(li,c*1.05,1.-exp(-t*.000055));tr*=1.-s;if(tr<.01)break;}t+=dt;}
  float ci=fb(vec3(v.xz/v.y*vec2(.9,2.6)+9.,1.),6);c+=vec3(.5,.5,.5)*smoothstep(.5,.85,ci)*.45*smoothstep(.05,.3,v.y);}
 c=c*tr+L;c=1.-exp(-c*1.05);o=vec4(pow(c,vec3(1./2.2)),1.);}`;
(async()=>{const b=await chromium.launch({args:['--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader']});const p=await b.newPage();p.on('console',m=>console.log(m.text().slice(0,300)));
 const url=await p.evaluate(async([frag,W,H,TW,TH])=>{const c=document.createElement('canvas');c.width=TW;c.height=TH;const g=c.getContext('webgl2',{preserveDrawingBuffer:true}),s=(t,x)=>{const q=g.createShader(t);g.shaderSource(q,x);g.compileShader(q);if(!g.getShaderParameter(q,g.COMPILE_STATUS))console.log(g.getShaderInfoLog(q));return q},P=g.createProgram();g.attachShader(P,s(g.VERTEX_SHADER,'#version 300 es\nvoid main(){gl_Position=vec4(vec2[3](vec2(-1,-1),vec2(3,-1),vec2(-1,3))[gl_VertexID],0.,1.);}'));g.attachShader(P,s(g.FRAGMENT_SHADER,frag));g.linkProgram(P);g.useProgram(P);const out=document.createElement('canvas');out.width=W;out.height=H;const k=out.getContext('2d'),u=g.getUniformLocation(P,'off');for(let y=0;y<H;y+=TH)for(let x=0;x<W;x+=TW){g.uniform2f(u,x,y);g.drawArrays(g.TRIANGLES,0,3);g.finish();k.drawImage(c,x,H-TH-y);await new Promise(r=>setTimeout(r))}return out.toDataURL('image/png')},[frag,W,H,TW,TH]);
 fs.writeFileSync(process.argv[2],Buffer.from(url.split(',')[1],'base64'));await b.close()})()
