// The circuit as plain numbers (no graphics). Everything is sampled every couple of metres round the lap.
// lat = metres to the RIGHT of the centre line. Curvature k is positive in right-hand corners.
// Each course: pts = the shape in metres (always starts up a straight), hills = [size, waves per lap, offset],
// run = grass between road and barrier, look = scenery style used by world.js.
export const COURSES=[
 {id:'meadow',name:'Meadow Ring',note:'Smooth and flowing',look:'meadow',hills:[[9,2,-1.1],[5.5,3,.6],[3,5,0]],run:17,pts:[[0,0],[0,170],[0,340],[0,500],[-28,592],[-100,632],[-172,590],[-196,490],[-232,400],[-318,352],[-410,392],[-478,474],[-572,520],[-676,488],[-728,392],[-704,284],[-640,196],[-628,96],[-676,4],[-672,-96],[-590,-150],[-490,-128],[-380,-76],[-280,-92],[-208,-176],[-122,-232],[-36,-196],[0,-104]]},
 {id:'pine',name:'Pine Pass',note:'Twisty mountain road',look:'pine',hills:[[19,1,-1.6],[8,3,.4],[3.5,6,1]],run:7,pts:[[0,0],[0,170],[0,340],[0,490],[-45,580],[-130,590],[-185,520],[-190,420],[-240,340],[-330,330],[-400,400],[-420,500],[-490,580],[-590,580],[-650,500],[-640,400],[-570,320],[-540,230],[-590,140],[-680,90],[-710,-10],[-650,-100],[-550,-110],[-470,-40],[-380,0],[-290,-40],[-250,-130],[-170,-200],[-60,-190],[0,-104]]},
 {id:'canyon',name:'Canyon Speedway',note:'Long, wide and very fast',look:'canyon',hills:[[8,2,.8],[5,3,2]],run:20,pts:[[0,0],[0,170],[0,340],[0,520],[0,690],[-60,820],[-200,870],[-340,810],[-420,680],[-540,600],[-690,560],[-780,440],[-770,280],[-700,120],[-690,-60],[-640,-210],[-500,-280],[-340,-260],[-180,-290],[-50,-250],[0,-120]]},
 {id:'harbour',name:'Harbour Night',note:'City streets, close walls',look:'night',hills:[[2.2,2,.5]],run:4.2,paved:true,pts:[[0,0],[0,170],[0,340],[0,470],[-30,550],[-110,570],[-210,565],[-270,510],[-275,420],[-280,330],[-340,280],[-440,280],[-500,330],[-510,430],[-560,490],[-650,480],[-690,410],[-690,300],[-690,180],[-650,100],[-560,80],[-460,75],[-410,20],[-405,-70],[-350,-140],[-250,-155],[-130,-190],[-40,-170],[0,-96]]}];
export const HALF=6.5, CURB=1.1;
export const wrap=(i,n)=>((i%n)+n)%n, clamp=(v,a,b)=>v<a?a:v>b?b:v, lerp=(a,b,t)=>a+(b-a)*t;
export const smooth=(a,b,v)=>{v=clamp((v-a)/(b-a),0,1);return v*v*(3-2*v)};

function blur(a,r,times=1){const n=a.length;for(;times--;){const o=a.slice();let s=0;for(let i=-r;i<=r;i++)s+=o[wrap(i,n)];for(let i=0;i<n;i++){a[i]=s/(2*r+1);s+=o[wrap(i+r+1,n)]-o[wrap(i-r,n)]}}return a}

export function buildTrack(course=COURSES[0]){
 // spline -> dense points -> even spacing
 const P=course.pts,m=P.length,D=[];
 for(let i=0;i<m;i++){const[a,b,c,d]=[-1,0,1,2].map(k=>P[wrap(i+k,m)]);
  for(let j=0;j<80;j++){const t=j/80,f=k=>.5*(2*b[k]+(c[k]-a[k])*t+(2*a[k]-5*b[k]+4*c[k]-d[k])*t*t+(3*b[k]-a[k]-3*c[k]+d[k])*t*t*t);D.push([f(0),f(1)])}}
 const resample=(D,n)=>{const c=[0];for(let i=1;i<=D.length;i++){const a=D[i-1],b=D[i%D.length];c.push(c[i-1]+Math.hypot(b[0]-a[0],b[1]-a[1]))}
  const L=c[D.length],o=[];let j=0;for(let i=0;i<n;i++){const s=i*L/n;while(c[j+1]<s)j++;const t=(s-c[j])/(c[j+1]-c[j]),a=D[j],b=D[(j+1)%D.length];o.push([lerp(a[0],b[0],t),lerp(a[1],b[1],t)])}return[o,L]};
 let[Q,L]=resample(D,1500);
 const X=blur(Q.map(p=>p[0]),6,3),Z=blur(Q.map(p=>p[1]),6,3);
 const N=Math.round(L/2);[Q,L]=resample(X.map((x,i)=>[x,Z[i]]),N);
 const ds=L/N,F=()=>new Float32Array(N),T={N,L,ds,course,paved:!!course.paved,x:F(),y:F(),z:F(),tx:F(),tz:F(),k:F(),bank:F(),wallL:F(),wallR:F(),line:F(),v:F(),gravel:F(),curbL:F(),curbR:F()};
 for(let i=0;i<N;i++){T.x[i]=Q[i][0];T.z[i]=Q[i][1];const a=Q[wrap(i-1,N)],b=Q[(i+1)%N],l=Math.hypot(b[0]-a[0],b[1]-a[1]);T.tx[i]=(b[0]-a[0])/l;T.tz[i]=(b[1]-a[1])/l}
 for(let i=0;i<N;i++){const a=wrap(i-2,N),b=(i+2)%N;T.k[i]=(T.tz[a]*T.tx[b]-T.tx[a]*T.tz[b])*-1/(4*ds)}
 blur(T.k,3,2);
 // hills: level along the start straight, rolling elsewhere
 for(let i=0;i<N;i++){const u=i/N*Math.PI*2;T.y[i]=course.hills.reduce((a,[h,w,o])=>a+h*Math.sin(u*w+o),0)*smooth(520,900,Math.min(i*ds,L-i*ds+380))}
 blur(T.y,25,3);
 for(let i=0;i<N;i++)T.bank[i]=clamp(T.k[i]*7,-.085,.085);blur(T.bank,10,2);
 // grass and gravel run-off, then the barrier
 for(let i=0;i<N;i++){let kp=0,kn=0;for(let j=-14;j<=30;j++){const k=T.k[wrap(i-j,N)];kp=Math.max(kp,k);kn=Math.max(kn,-k)}
  const s=i*ds,near=s<430||s>L-110;const R0=course.run===17?17:HALF+course.run,ext=course.paved?0:course.id==='pine'?8:11;const inn=k=>k>.004?Math.min(R0,.62/k):R0;
  T.wallL[i]=near?12.5:Math.min(R0+(kp>.009?ext:0),inn(kn));T.wallR[i]=near?12.5:Math.min(R0+(kn>.009?ext:0),inn(kp));
  T.gravel[i]=course.paved?0:kp>.009?-1:kn>.009?1:0}
 blur(T.wallL,9,3);blur(T.wallR,9,3);blur(T.gravel,5,2);
 for(let i=0;i<N;i++){let ap=0,out=0;for(let j=-9;j<=9;j++){const k=T.k[wrap(i+j,N)];if(Math.abs(k)>Math.abs(ap))ap=k}
  for(let j=8;j<=34;j++){const k=T.k[wrap(i-j,N)];if(Math.abs(k)>Math.abs(out))out=k}
  if(ap>.0062||out<-.0085)T.curbR[i]=1;if(ap<-.0062||out>.0085)T.curbL[i]=1}
 // racing line: relax the path until it is as straight as the road allows
 const lim=HALF-1.35,e=T.line;
 for(const st of[40,28,20,14,10,7,5,3])for(let it=0;it<260;it++)for(let i=0;i<N;i++){const a=wrap(i-st,N),b=(i+st)%N;
  const ax=T.x[a]-T.tz[a]*e[a],az=T.z[a]+T.tx[a]*e[a],bx=T.x[b]-T.tz[b]*e[b],bz=T.z[b]+T.tx[b]*e[b];
  const w=(-(T.tz[i])*((ax+bx)/2-T.x[i])+T.tx[i]*((az+bz)/2-T.z[i]));e[i]=clamp(lerp(e[i],w,.6),-lim,lim)}
 blur(e,4,2);
 // how fast each point can be taken
 const lx=i=>T.x[i]-T.tz[i]*e[i],lz=i=>T.z[i]+T.tx[i]*e[i],K=[];
 for(let i=0;i<N;i++){const a=wrap(i-3,N),b=(i+3)%N,x1=lx(i)-lx(a),z1=lz(i)-lz(a),x2=lx(b)-lx(i),z2=lz(b)-lz(i);K.push(Math.abs(Math.atan2(x1*z2-z1*x2,x1*x2+z1*z2))/((Math.hypot(x1,z1)+Math.hypot(x2,z2))/2))}
 blur(K,4,2);T.lineK=K;
 for(let i=0;i<N;i++)T.v[i]=Math.min(82,Math.sqrt(12.4/Math.max(K[i]-.0011,.0004)));
 for(let p=0;p<2;p++)for(let i=N-1;i>=0;i--){const j=(i+1)%N;T.v[i]=Math.min(T.v[i],Math.sqrt(T.v[j]**2+2*10.5*ds))}
 return T}

// Finds where a world position sits on the lap. hint = last known index.
export function locate(T,x,z,hint,o={}){
 let best=1e9,bi=hint;const R=hint<0?T.N:14,h=Math.max(hint,0);
 for(let j=-R;j<=R;j++){const i=wrap(h+j,T.N),d=(x-T.x[i])**2+(z-T.z[i])**2;if(d<best)best=d,bi=i}
 const dx=x-T.x[bi],dz=z-T.z[bi],f=(dx*T.tx[bi]+dz*T.tz[bi])/T.ds,i0=f<0?wrap(bi-1,T.N):bi,t=clamp(f<0?1+f:f,0,1),i1=(i0+1)%T.N;
 const cx=lerp(T.x[i0],T.x[i1],t),cz=lerp(T.z[i0],T.z[i1],t);let tx=lerp(T.tx[i0],T.tx[i1],t),tz=lerp(T.tz[i0],T.tz[i1],t);const l=Math.hypot(tx,tz);tx/=l;tz/=l;
 o.i=bi;o.i0=i0;o.t=t;o.s=(i0+t)*T.ds;o.lat=-(x-cx)*tz+(z-cz)*tx;o.tx=tx;o.tz=tz;return o}
export const at=(T,a,s)=>{const f=wrap(s/T.ds,T.N),i=Math.floor(f)%T.N;return lerp(a[i],a[(i+1)%T.N],f-Math.floor(f))};
// Ground height at a sample and sideways offset
export function groundY(T,i,lat){const b=clamp(lat,-HALF-2,HALF+2),o=Math.abs(lat)-HALF;let y=T.y[i]-b*T.bank[i];
 if(o>0)y-=.05*smooth(0,1.5,o)+.02*Math.max(0,o-1.5);
 return y}
export function pointAt(T,s,lat=0){const f=wrap(s/T.ds,T.N),i=Math.floor(f)%T.N,j=(i+1)%T.N,t=f-Math.floor(f);const tx=lerp(T.tx[i],T.tx[j],t),tz=lerp(T.tz[i],T.tz[j],t);
 return{x:lerp(T.x[i],T.x[j],t)-tz*lat,z:lerp(T.z[i],T.z[j],t)+tx*lat,y:lerp(groundY(T,i,lat),groundY(T,j,lat),t),h:Math.atan2(tx,tz),tx,tz}}
