// The shape of each land. No graphics: the physics and the scenery both read heights from here.
// x is east, z is south, y is up, sea and lake level is 0.
export const clamp=(v,a,b)=>v<a?a:v>b?b:v,lerp=(a,b,t)=>a+(b-a)*t;
export const smooth=(a,b,x)=>{const t=clamp((x-a)/(b-a),0,1);return t*t*(3-2*t)};
export const hash=(x,y,s=0)=>{let h=Math.imul(x|0,374761393)+Math.imul(y|0,668265263)+Math.imul(s|0,1274126177)|0;h=Math.imul(h^h>>>13,1274126177);return((h^h>>>16)>>>0)/4294967296};

// gradient noise, about -1 to 1
const GX=new Float32Array(256),GY=new Float32Array(256),PM=new Uint8Array(512);
for(let i=0;i<256;i++){const a=hash(i,7,3)*Math.PI*2;GX[i]=Math.cos(a)*1.45;GY[i]=Math.sin(a)*1.45;PM[i]=i}
for(let i=255;i>0;i--){const j=hash(i,1,9)*(i+1)|0,t=PM[i];PM[i]=PM[j];PM[j]=t}for(let i=0;i<256;i++)PM[i+256]=PM[i];
export function noise(x,y){const xi=Math.floor(x),yi=Math.floor(y),u=x-xi,v=y-yi,X=xi&255,Y=yi&255,a=PM[X]+Y,b=PM[X+1]+Y,g=(h,p,q)=>GX[h]*p+GY[h]*q,
 s=u*u*u*(u*(u*6-15)+10),t=v*v*v*(v*(v*6-15)+10);
 const n0=g(PM[a],u,v),n1=g(PM[b],u-1,v),n2=g(PM[a+1],u,v-1),n3=g(PM[b+1],u-1,v-1);
 return lerp(lerp(n0,n1,s),lerp(n2,n3,s),t)}
const fbm=(x,y,o)=>{let a=.5,f=1,s=0;for(let i=0;i<o;i++){s+=a*noise(x*f+i*17.3,y*f-i*9.1);f*=2.03;a*=.5}return s};
// sharp crests: each octave is stronger where the last one was already high
const ridge=(x,y,o)=>{let a=.55,f=1,s=0,w=1;for(let i=0;i<o;i++){let n=1-Math.abs(noise(x*f+i*31.7,y*f+i*11.9));n*=n;n*=w;w=clamp(n*1.9,0,1);s+=n*a;f*=2.07;a*=.5}return s};

const alpineX=z=>900*Math.sin(z/5200)+260*Math.sin(z/1900);
export const canyonX=z=>-1500+1500*Math.sin(z/2300)+420*Math.sin(z/870+1);
const canyonSlope=z=>1500/2300*Math.cos(z/2300)+420/870*Math.cos(z/870+1);
export const riverZ=x=>-900+500*Math.sin(x/2600)+130*Math.sin(x/800);

export const LANDS=[
 {id:'alpine',name:'Alpine valley',note:'Snow peaks, a long lake and one valley airstrip',elev:540,start:{x:0,z:0},
  runway:{x:-120,z:1500,y:34,len:2500,w:45},tree:'pine',
  h(x,z){const d=Math.abs(x-alpineX(z)),wx=x+260*noise(x/900,z/900),wz=z+260*noise(x/900+40,z/900);
   const floor=30+16*fbm(x/1400,z/1400,3)+smooth(500,1500,d)*26,lake=smooth(700,250,Math.hypot((x-alpineX(z))*1.35,(z+3600)*.36))*62;
   const up=smooth(1050,5200,d),hi=ridge(wx/4300,wz/4300,7);
   return floor-lake+up*(120+hi*hi*2850)+smooth(900,2600,d)*(200*Math.max(0,fbm(wx/1300,wz/1300,4)+.25))}},
 {id:'islands',name:'Coral islands',note:'A sleeping volcano, green hills and shallow reefs',elev:0,start:{x:0,z:0},
  runway:{x:0,z:600,y:9,len:2300,w:45},tree:'palm',
  isles:[[0,300,2900,95,0],[-5200,-2600,3400,1050,1],[4300,-4200,2100,330,0],[5400,2500,1900,240,0],[-3700,4600,1700,300,0],[1400,-7600,1800,420,0],[1500,6300,1300,150,0],[8800,-1200,1500,380,0],[-8600,2900,1500,260,0]],
  h(x,z){const wx=x+420*fbm(x/1500,z/1500,3),wz=z+420*fbm(x/1500+9,z/1500+5,3);let v=-60;
   for(const[ix,iz,r,p,volcano]of this.isles){const d=Math.hypot(wx-ix,wz-iz)/r;if(d>1.5)continue;
    const body=smooth(1.02,.62,d),shelf=smooth(1.5,.96,d)*56-60;let h=shelf;
    if(d<1.02){const hills=ridge(wx/1500+ix,wz/1500,6);h=Math.max(h,-4+smooth(1.02,.9,d)*12);
     if(volcano){h+=body*(90+190*hills)+Math.pow(clamp(1-d/.8,0,1),1.5)*p*1.1*(1+.13*hills);const cr=smooth(.15,.055,d);h-=cr*260}
     else h+=body*body*p*(.12+1.25*hills*hills)}
    if(h>v)v=h}
   return v}},
 {id:'canyon',name:'Red canyon',note:'A river canyon three hundred metres deep, below open desert',elev:900,start:{x:0,z:0},
  runway:{x:3600,z:900,y:322,len:2600,w:45},tree:'none',
  h(x,z){const c=canyonX(z),s=canyonSlope(z),wob=70*fbm(x/420,z/420,4),d=Math.abs(x-c)/Math.sqrt(1+s*s)+wob;
   // side canyons bite into the rim
   const side=smooth(.16,0,Math.abs(noise(x/2100+3,z/2100)))*smooth(2600,500,d)*.8;
   let t=clamp((d-95-side*0)/330,0,1);t=Math.max(0,t-side*.85*smooth(0,.3,t));
   // hard and soft layers of rock make steps
   const n=5,k=t*n,i=Math.floor(k),f=k-i,step=(i+smooth(.12,.62,f))/n;
   let h=-5+smooth(20,95,d)*14+(t>0?lerp(t,step,.86)*308:0);
   const plain=smooth(700,1700,d)*smooth(1700,3000,Math.hypot(x-3600,(z-900)*.8));
   const m=fbm(x/2300+8,z/2300+3,4),mesa=smooth(.1,.17,m)*.55+smooth(.24,.3,m)*.45;
   h+=plain*mesa*250+smooth(300,900,d)*(10*fbm(x/700,z/700,4)+4)+plain*(1-mesa)*34*Math.max(0,fbm(x/900+5,z/900,4)+.2);
   return h+smooth(9000,15000,Math.hypot(x,z))*ridge(x/5200,z/5200,6)*700}},
 {id:'harbour',name:'Harbour city',note:'Towers, a river with two bridges, and hills behind',elev:0,start:{x:0,z:0},
  runway:{x:4700,z:2300,y:8,len:2700,w:45},tree:'leaf',
  h(x,z){const coast=-3600+420*fbm(z/2600,3.3,3)*2+120*noise(z/500,1),inland=x-coast,rz=Math.abs(z-riverZ(x));
   let h=smooth(-700,0,inland)*30-28+smooth(0,260,inland)*5;
   const hill=smooth(6300,12500,Math.hypot((x-2000)*.95,(z-500)*1.05)+500*fbm(x/2000,z/2000,3));
   h+=smooth(200,1600,inland)*(2+hill*(60+780*Math.pow(ridge(x/3800+2,z/3800,6),1.6)));
   const wide=lerp(150,330,smooth(3000,-3600,x));
   if(inland>-900)h=lerp(-14,h,smooth(wide,wide+70+hill*500,rz));
   return h}}
];
export const landById=id=>LANDS.find(l=>l.id===id)||LANDS[0];

// distance outside the runway's flat apron, metres
const apron=(r,x,z)=>Math.hypot(Math.max(0,Math.abs(x-r.x-55)-190),Math.max(0,Math.abs(z-r.z)-r.len/2-160));

export class Land{
 constructor(def){Object.assign(this,{def,rw:def.runway,elev:def.elev,N:1537,D:16});this.half=(this.N-1)*this.D/2;this.H=new Float32Array(this.N*this.N);this.boxes=new Map;this.city=null;if(def.id==='harbour')this.buildCity()}
 raw(x,z){const r=this.rw,a=apron(r,x,z);let h=this.def.h(x,z);
  // keep the ground low under both approaches
  const k=smooth(2900,900,Math.abs(x-r.x))*smooth(r.len/2+5200,r.len/2+3600,Math.abs(z-r.z));if(k>0&&h>r.y+12)h=lerp(h,r.y+12+(h-r.y-12)*.04,k);if(a>900)return h;return lerp(r.y,h,smooth(30,900,a))}
 // fills the height grid a few rows at a time so the page can show progress
 *fill(rows=48){const{N,D,half,H}=this;for(let j=0;j<N;j++){const z=j*D-half;for(let i=0;i<N;i++)H[j*N+i]=this.raw(i*D-half,z);if(j%rows===rows-1)yield j/N}}
 fillNow(){for(const _ of this.fill(1e9));return this}
 height(x,z){const{N,D,half,H}=this,u=(x+half)/D,v=(z+half)/D;if(!(u>=0&&v>=0&&u<N-1&&v<N-1))return this.raw(x,z);
  const i=u|0,j=v|0,f=u-i,g=v-j,k=j*N+i,a=H[k],b=H[k+1],c=H[k+N],d=H[k+N+1];
  // same two triangles that are drawn
  return f+g<1?a+(b-a)*f+(c-a)*g:d+(c-d)*(1-f)+(b-d)*(1-g)}
 // ground or water, whichever is higher
 surface(x,z){return Math.max(0,this.height(x,z))}
 normal(x,z,o){const e=8,a=this.height(x-e,z)-this.height(x+e,z),b=this.height(x,z-e)-this.height(x,z+e),l=Math.hypot(a,2*e,b);o[0]=a/l;o[1]=2*e/l;o[2]=b/l;return o}
 onRunway(x,z,m=0){const r=this.rw;return Math.abs(x-r.x)<r.w/2+m&&Math.abs(z-r.z)<r.len/2+m}
 // ---- buildings: boxes kept in 200 m squares for quick checks
 addBox(x,z,y0,y1,hx,hz,extra){const b={x,z,y0,y1,hx,hz,...extra};for(let i=Math.floor((x-hx)/200);i<=Math.floor((x+hx)/200);i++)for(let j=Math.floor((z-hz)/200);j<=Math.floor((z+hz)/200);j++){const k=i+','+j;(this.boxes.get(k)||this.boxes.set(k,[]).get(k)).push(b)}return b}
 hitBox(x,y,z,m=0){const l=this.boxes.get(Math.floor(x/200)+','+Math.floor(z/200));return l&&l.find(b=>Math.abs(x-b.x)<b.hx+m&&Math.abs(z-b.z)<b.hz+m&&y>b.y0&&y<b.y1+m)}
 buildCity(){const towers=[],houses=[],G=90,cx=-1500;
  for(let i=-24;i<=62;i++)for(let j=-48;j<=48;j++){const x=cx+i*G,z=j*G-700,r1=hash(i,j,1),r2=hash(i,j,2),r3=hash(i,j,3),rz=Math.abs(z-riverZ(x));
   if(Math.abs(z-riverZ(x))<330+40||this.raw(x,z)<3||this.raw(x,z)>40||apron(this.rw,x,z)<350||Math.abs(x-(cx+4*G))<50||Math.abs(x-(cx+20*G))<50)continue;
   const d=Math.min(Math.hypot(x+1500,(z+2000)*1.1),Math.hypot(x+1300,(z-600)*1.1)*1.25)/1500,y=this.raw(x,z)-3;
   if(d<1&&r1>.1){const tall=Math.pow(1-d,1.3)*(.35+r2*r2*1.1),h=26+tall*235,w=22+r3*12,l=22+hash(i,j,4)*12;towers.push(this.addBox(x,z,y,y+h,w,l,{tone:hash(i,j,5),kind:h>95?1:0}));
    if(h>130&&r3>.4)towers.push(this.addBox(x,z,y+h,y+h*1.22,w*.62,l*.62,{tone:hash(i,j,5),kind:1}))}
   else if(d<3.1&&r1<1.05-d*.2)for(let q=0;q<4;q++){const a=hash(i*4+q,j,6);if(a<.25)continue;const hh=6+a*7+(d<1.5?r2*16:0);houses.push(this.addBox(x+(q%2?21:-21),z+(q>1?21:-21),y,y+3+hh,9+a*4,8+r3*5,{tone:hash(i*4+q,j,7),kind:2}))}}
  // two suspension bridges with a clear span over the river
  this.city={towers,houses,cx,G};this.bridges=[[cx+4*G,62],[cx+20*G,46]].map(([x,deck])=>{const zc=riverZ(x),span=420,B={x,zc,deck,span,top:deck+92};
   this.addBox(x,zc,deck-4,deck+1.5,11,span+330,{bridge:1});for(const s of[-1,1])this.addBox(x,zc+s*span*.52,-20,B.top,12,5,{bridge:1});return B})}
}
