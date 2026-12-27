// A small flight trainer: take off, land, crosswind, a full trip and an engine-out glide.
// Units are metres and seconds. The dials show knots and feet, as in a real light aircraft.
Snack.add({id:'sky-school',name:'Sky School',kind:'Skill',multi:true,unit:'Stars',words:'plane airplane flight simulator takeoff landing pilot fly runway practice',ground:'#20303c',pack:['#58b4f0','#ffe14a'],
 how:'Pick a lesson. Your instructor talks you through it.',
 art:'<path d="M0 74h120v38H0z" fill="#5da04a"/><path d="M52 74h16l26 38H26z" fill="#4a5058"/><path d="M58.500 78h3l1 8h-5zm-1.500 13h6l1.500 14h-9z" fill="#fff"/><path d="M10 38h100v8H10z" fill="#e8352e"/><path d="M40 60h40v5H40z" fill="#c22720"/><path d="M57 14h6v24h-6z" fill="#e8352e"/><circle cx="60" cy="48" r="13" fill="#fff"/><path d="M50 45a10 10 0 0 1 20 0z" fill="#26485c"/><circle cx="48" cy="69" r="5" fill="#23272b"/><circle cx="72" cy="69" r="5" fill="#23272b"/>',
 start(a){const{W,H,c:_}=a,S=Snack.store,G=9.81,PH=206,VH=H-PH,F=W*.95,
  LES=[{name:'Take off',note:'Runway to 300 feet',go:{z:25},land:false},
   {name:'Land',note:'Lined up on final approach',go:{z:-1750,y:98,V:34,g:-.052,thr:.36,flap:1},land:0},
   {name:'Crosswind landing',note:'Wind pushes you to the right',go:{z:-1900,y:106,x:-60,V:35,g:-.052,thr:.38,flap:1},land:0,wind:4.5},
   {name:'Whole trip',note:'Take off, fly the rings, land',go:{z:25},land:1,rings:[[0,75,1300],[90,120,2000],[-40,140,2800],[-90,130,3600],[0,120,4500]]},
   {name:'Engine out',note:'No power. Glide it home',go:{z:-2050,y:470,V:42,g:-.17,thr:0,flap:0},land:0,dead:true}],
  RW=[0,6500],RL=900,HW=18;
  let L=null,p,stick={x:0,y:0},grips=new Map(),brake=false,done=false,tip='',time=0,ring=0,tip2=0,down=false,touch=null,stall=0,msg=0;
  const stars=()=>LES.reduce((s,_,i)=>s+S.get('sky-'+i,0),0);a.score=stars();
  const begin=i=>{L=LES[i];L.i=i;p={x:0,y:0,z:0,V:0,g:0,q:0,r:0,h:0,thr:0,flap:1,air:false,...L.go};p.air=p.y>0;p.q=p.air?p.g+.075:0;ring=0;down=false;touch=null;done=false;time=0;brake=false;a.sfx('tap')};
  const finish=(n,title,sub)=>{done=true;const best=Math.max(n,S.get('sky-'+L.i,0));S.set('sky-'+L.i,best);a.score=stars();a.sfx(n?'win':'bad');a.end({title,sub:n?`${'★'.repeat(n)}${'☆'.repeat(3-n)}  ${sub}`:sub,again:'Lessons',record:n>0,delay:n?1:.8})};
  const fail=(t,s)=>{a.shake(16);finish(0,t,s)};
  const onRunway=()=>RW.some(z=>p.z>z-4&&p.z<z+RL+4)&&Math.abs(p.x)<HW+1;
  // ---- flying ----
  function fly(dt){time+=dt;const k=a.keys;let sx=stick.x,sy=stick.y;if(k.has('ArrowLeft'))sx=-1;if(k.has('ArrowRight'))sx=1;if(k.has('ArrowUp'))sy=-1;if(k.has('ArrowDown'))sy=1;if(k.has('w'))p.thr=Math.min(1,p.thr+dt*.7);if(k.has('s'))p.thr=Math.max(0,p.thr-dt*.7);
   if(L.dead)p.thr=0;const V=Math.max(p.V,.01),alpha=p.air?p.q-p.g:p.q,at=.05+alpha+p.flap*.045,cl=at>.31?Math.max(.12,.31-(at-.31)*2):at,lift=.0545*V*V*cl,drag=.0005*V*V*(1+p.flap*.8)+.05*V*V*cl*cl,push=p.thr*4.9*(1-V/115);
   stall=p.air&&at>.27?Math.min(1,stall+dt*4):Math.max(0,stall-dt*3);
   if(p.air){p.q+=(sy*.3-(at>.31?.55:0))*dt;p.q=Math.max(-.4,Math.min(.42,p.q));p.r+=(sx*.62-p.r)*Math.min(1,dt*2.4);p.V+=(push-drag-G*Math.sin(p.g))*dt;p.g+=(lift*Math.cos(p.r)-G*Math.cos(p.g))/V*dt;p.g=Math.max(-.9,Math.min(.6,p.g));p.h+=G*Math.tan(p.r)/V*dt*.9;
    const vz=V*Math.cos(p.g);p.x+=(Math.sin(p.h)*vz+(L.wind||0)*Math.min(1,p.y/12))*dt;p.z+=Math.cos(p.h)*vz*dt;p.y+=V*Math.sin(p.g)*dt;
    if(p.y<=0){p.y=0;const vs=-V*Math.sin(p.g),fpm=Math.round(vs*197);if(!onRunway())return fail('Off the runway','You touched down on the grass');if(vs>4.6)return fail('Too hard',`Hit at ${fpm} feet a minute. Aim for under 300`);if(Math.abs(p.r)>.32)return fail('Wing strike','Level the wings before touchdown');if(p.q<-.05)return fail('Nose first','Raise the nose a little before touchdown');
     if(!touch||vs>touch.vs)touch={vs,fpm,x:p.x,z:p.z,V};a.sfx('hit',.6);a.say(vs<1.1?'Like butter':vs<2.2?'Good touchdown':'A bit firm',W/2,VH*.3);a.shake(vs*2);if(vs>2.6&&p.V>28){p.g=.035;p.y=.05}else{p.air=false;p.g=0;down=true}}
    if(p.y>900)p.g=Math.min(p.g,0)}
   else{const roll=.12+(brake?4.6:0)+(onRunway()?0:2.2);p.V=Math.max(0,p.V+(push-drag-roll)*dt);if(p.V<.4&&p.thr<.08)p.V=0;p.q=Math.max(0,Math.min(.2,p.q+(sy>.05&&p.V>16?sy*.26:-.3)*dt));p.r*=1-Math.min(1,dt*5);p.h+=sx*Math.min(.3,p.V*.05)*Math.min(1,14/Math.max(10,p.V))*dt;p.x+=Math.sin(p.h)*p.V*dt;p.z+=Math.cos(p.h)*p.V*dt;
    if(lift>G*1.02&&p.q>.03){p.air=true;p.g=.012;p.y=.02;a.sfx('whoosh')}
    if(!onRunway()&&p.V>9)return fail('Off the runway','Steer gently and stay between the lights')}
   if(Math.abs(p.x)>1500||p.z<-3200||p.z>9000)return fail('Lost','You flew too far from the airfield');
   if(L.rings&&ring<L.rings.length){const[x,y,z]=L.rings[ring];if(p.z>z){if(Math.hypot(p.x-x,p.y-y)<30){L.hit=(ring?L.hit:0)+1;a.sfx('great',1+ring*.1);a.say('Through!',W/2,VH*.3,'#ffe14a')}else{if(!ring)L.hit=0;a.say('Missed that one',W/2,VH*.3);a.sfx('drop')}ring++}}
   if(L.land===false&&p.y>91)return finish(Math.abs(p.r)<.3&&stall<.1&&Math.abs(p.x)<60?3:2,'You’re flying',`300 feet in ${Math.round(time)} seconds`);
   if(L.land!==false&&down&&p.V===0&&p.z>(L.land?3000:-9)){const aim=RW[L.land]+150;let n=3;if(touch.vs>1.6)n--;if(touch.vs>2.8||Math.abs(touch.x)>10||Math.abs(touch.z-aim)>330)n--;if(L.rings&&L.hit<3)n=Math.max(1,n-1);return finish(Math.max(1,n),'Safely down',`${touch.fpm} feet a minute, ${Math.abs(touch.x).toFixed(0)} m off centre`)}
   const far=RW[L.land||0];if(L.land!==false&&p.air&&p.z>far+RL+150)return fail('Overshot','You passed the runway. Start down sooner');
   if(!p.air&&p.z>RW[p.z>3000?1:0]+RL)return fail('Out of runway',down?'Touch down nearer the start and brake':'Use full throttle from the start')}
  // ---- the instructor ----
  function advice(){const kt=p.V*1.94,ft=p.y*3.28,R=RW[L.land||0],d=R-p.z;
   if(stall>.4)return'Stall! Push the nose down and add power';
   if(!p.air&&!down)return p.thr<.9?'Slide the throttle all the way up':kt<54?'Good. Steer to stay on the centre line':'Now pull the stick down gently to lift the nose';
   if(!p.air)return p.thr>.05?'You’re down. Throttle to zero':'Hold the brakes until you stop';
   if(L.land===false||L.rings&&ring<L.rings.length){if(p.q>.24)return'Nose is high. Ease it down a little';if(kt<62&&p.g>.05)return'Let the speed build. Lower the nose a touch';if(L.rings){const[x,y]=L.rings[ring];if(ft>260&&p.flap)return'Flaps up now for more speed';return p.y<y-14?'Climb towards the ring':p.y>y+14?'A little lower for this ring':p.x<x-14?'Bank right towards the ring':p.x>x+14?'Bank left towards the ring':'Lined up. Hold it there'}return'Hold this climb to 300 feet'}
   if(d<-150&&p.y>14)return'You’re going long. Power off, get it down';
   if(p.y<9&&d<120)return p.thr>.12?'Throttle to zero now':'Hold off. Raise the nose slightly and let it settle';
   const want=L.dead?(d+150)*.2:(d+150)*.0524,e=p.y-want,off=p.x+Math.sin(p.h)*Math.max(0,d)*.25;
   if(Math.abs(off)>16)return off>0?'Drifting right. Bank left a little':'Drifting left. Bank right a little';
   if(!L.dead&&kt<58)return'Too slow. Add some power';if(L.dead&&kt<72)return'Nose down to keep your speed';if(!L.dead&&kt>80&&d<2200)return'Too fast. Ease the throttle back';
   if(!p.flap&&!L.dead)return'Flaps down for landing';
   return e>14?(L.dead?'High. Flaps down to lose height':'You’re high. Less power'):e<-9?(L.dead?'Low. Flaps up and hold 80 knots':'You’re low. Add power'):'On the glide path. Keep it steady'}
  // ---- drawing the world ----
  const cam={};
  function look(){const b=17;cam.h=p.h;cam.q=p.q*.55-.05;cam.r=p.r*.55;cam.x=p.x-Math.sin(p.h)*b;cam.z=p.z-Math.cos(p.h)*b;cam.y=p.y+4.6-Math.sin(p.q)*5;cam.y=Math.max(2.2,cam.y);cam.sh=Math.sin(cam.h);cam.ch=Math.cos(cam.h);cam.sq=Math.sin(cam.q);cam.cq=Math.cos(cam.q)}
  const view=(x,y,z)=>{const dx=x-cam.x,dy=y-cam.y,dz=z-cam.z,X=dx*cam.ch-dz*cam.sh,Z=dx*cam.sh+dz*cam.ch;return[X,dy*cam.cq-Z*cam.sq,Z*cam.cq+dy*cam.sq]},CX=W/2,CY=VH*.46,NEAR=1.2,
   put=v=>[CX+v[0]/v[2]*F,CY-v[1]/v[2]*F];
  function poly(c,pts,f){const v=pts.map(q=>view(q[0],q[1],q[2])),o=[];for(let i=0;i<v.length;i++){const s=v[i],e=v[(i+1)%v.length];if(s[2]>NEAR)o.push(s);if(s[2]>NEAR!==e[2]>NEAR){const t=(NEAR-s[2])/(e[2]-s[2]);o.push([s[0]+(e[0]-s[0])*t,s[1]+(e[1]-s[1])*t,NEAR])}}if(o.length<3)return;c.fillStyle=f;c.beginPath();for(const q of o)c.lineTo(...put(q));c.fill()}
  const flat=(c,x,z,w,l,f)=>poly(c,[[x,0,z],[x+w,0,z],[x+w,0,z+l],[x,0,z+l]],f),hash=(i,j)=>{let n=Math.imul(i,374761393)+Math.imul(j,668265263)|0;n=Math.imul(n^n>>>13,1274126177);return((n^n>>>16)>>>0)/4294967296};
  function world(c){look();const dusk=L.i===4,sky=dusk?['#4a4f9c','#ffb184']:['#3d9be6','#cfecfb'];c.save();c.beginPath();c.rect(-9,-9,W+18,VH+9);c.clip();c.translate(CX,CY);c.rotate(-cam.r);c.translate(-CX,-CY);
   const hz=CY+Math.tan(cam.q)*F,g=c.createLinearGradient(0,hz-VH*.8,0,hz);g.addColorStop(0,sky[0]);g.addColorStop(1,sky[1]);c.fillStyle=g;c.fillRect(-W,hz-VH*3,W*3,VH*3+2);
   for(let i=0;i<9;i++){let q=i*.7-cam.h*1;q=Math.atan2(Math.sin(q),Math.cos(q));if(Math.abs(q)<1){const X=CX+Math.tan(q)*F,Y=hz-60-(i*53%110);c.globalAlpha=.8;for(const[o,r]of[[-20,12],[0,18],[20,13]])dot(c,X+o,Y+(18-r)*.6,r,dusk?'#ffd0b8':'#fff');c.globalAlpha=1}}
   c.fillStyle=dusk?'#6a5a8c':'#8fb6cf';for(let i=0;i<26;i++){let q=i*.2417-cam.h;q=Math.atan2(Math.sin(q),Math.cos(q));if(Math.abs(q)<.95){const X=CX+Math.tan(q)*F,h=14+hash(i,3)*30;c.beginPath();c.moveTo(X-75,hz+1);c.quadraticCurveTo(X-20,hz-h*.7,X,hz-h);c.quadraticCurveTo(X+30,hz-h*.6,X+80,hz+1);c.fill()}}
   c.fillStyle=dusk?'#5b7a4c':'#79b35c';c.fillRect(-W,hz,W*3,VH*3);
   // fields around the plane
   const s=160,ci=Math.floor(p.x/s),cj=Math.floor(p.z/s),cols=dusk?['#4c7040','#5f7a44','#6f7a45','#456a48']:['#5fa348','#74b454','#a5bf5c','#4f9550','#c9c06a'],trees=[];
   for(let j=cj+13;j>=cj-3;j--)for(let i=ci-9;i<=ci+9;i++){const h=hash(i,j);if(view((i+.5)*s,0,(j+.5)*s)[2]<-s)continue;flat(c,i*s+3,j*s+3,s-6,s-6,h>.965&&i&&i!==-1?'#4aa0d8':cols[h*7.7%cols.length|0]);if(j-cj<9)for(let k=0;k<3;k++){const x=(i+hash(i*7+k,j))*s,z=(j+hash(i,j*7+k))*s;if(Math.abs(x)>70&&h<=.965)trees.push([x,z,5+hash(k,i+j)*5])}}
   for(const z of RW){if(Math.abs(z-p.z)>3600)continue;flat(c,-HW-14,z-40,HW*2+28,RL+80,dusk?'#5d7d4a':'#8cc466');flat(c,-HW,z,HW*2,RL,'#4a5058');for(let k=0;k<6;k++){flat(c,-15+k*2.600,z+8,1.500,26,'#fff');flat(c,.6+k*2.600,z+8,1.500,26,'#fff')}for(const o of[-9,6]){flat(c,o,z+130,3,40,'#fff')}for(let k=60;k<RL-20;k+=44)flat(c,-.5,z+k,1,24,'#fff');flat(c,-HW+.6,z,.7,RL,'#fff');flat(c,HW-1.300,z,.7,RL,'#fff');
    // hangars and tower
    for(const[x,q,w,h,l,f,r]of[[62,120,34,13,40,'#d9dee2','#e8352e'],[62,190,34,13,40,'#c9d0d5','#2f86e0'],[64,270,9,30,9,'#fff','#26485c']]){const X=x,Z=z+q;if(view(X,0,Z+l)[2]<2)continue;poly(c,[[X,0,Z],[X,0,Z+l],[X,h,Z+l],[X,h,Z]],'#9aa5ad');poly(c,[[X,0,Z],[X+w,0,Z],[X+w,h,Z],[X,h,Z]],f);poly(c,[[X-1,h,Z],[X+w+1,h,Z],[X+w+1,h+4,Z],[X-1,h+4,Z]],r)}
    for(let k=0;k<=RL;k+=60)for(const x of[-HW-2,HW+2]){const v=view(x,.6,z+k);if(v[2]>2&&v[2]<1600)dot(c,...put(v),Math.max(.9,Math.min(4,190/v[2])),k===RL?'#ff5a4a':k?'#ffeeb0':'#5fe08a')}
    // Four lamps beside the runway: two white and two red means the glide path is right
    const ang=Math.atan2(p.y,Math.max(1,z+150-p.z));for(let k=0;k<4;k++){const v=view(-HW-10-k*5,1,z+150);if(v[2]>3)dot(c,...put(v),Math.max(2.2,Math.min(7,700/v[2])),ang>.0524+(k-1.5)*.009?'#fff':'#ff2f2f')}}
   trees.map(q=>[view(q[0],0,q[1]),q]).filter(([v])=>v[2]>4&&v[2]<1500&&Math.abs(v[0])<v[2]).sort((m,n)=>n[0][2]-m[0][2]).forEach(([v,q])=>{const[X,Y]=put(v),k=F/v[2],h=q[2]*k*1.8;if(h<1.500)return;c.fillStyle='#5a3d22';c.fillRect(X-h*.06,Y-h*.4,h*.12,h*.4);dot(c,X,Y-h*.65,h*.36,dusk?'#2d5238':'#2f7a3c');if(h>8)dot(c,X-h*.08,Y-h*.75,h*.2,dusk?'#3b6343':'#459a4c')});
   if(L.rings)for(let i=L.rings.length-1;i>=ring;i--){const[x,y,z]=L.rings[i];c.strokeStyle=i===ring?'#ffe14a':'#ffffffaa';const v0=view(x,y,z);if(v0[2]<4)continue;c.lineWidth=Math.max(2,Math.min(16,F/v0[2]*3.500));c.beginPath();for(let k=0;k<=20;k++){const v=view(x+Math.cos(k*.31416)*24,y+Math.sin(k*.31416)*24,z);if(v[2]>2)c.lineTo(...put(v))}c.stroke()}
   const sh=view(p.x,.05,p.z);if(sh[2]>2){const[X,Y]=put(sh),k=F/sh[2];c.fillStyle='#0004';c.beginPath();c.ellipse(X,Y,Math.max(3,5*k),Math.max(1,5*k*Math.min(.5,(cam.y)/sh[2])),0,0,7);c.fill()}
   // the plane, seen from behind; nearer parts shift more as the nose moves
   const v=view(p.x,p.y+1.35,p.z),[X,Y]=put(v),k=F/v[2],up=(p.q-cam.q)*k;c.save();c.translate(X,Y);c.rotate(p.r);c.scale(k,k);const n=u=>-(p.q-cam.q)*u,R='#e8352e',Dk='#b3221c';
   c.fillStyle='#23272b';for(const s of[-1,1]){c.strokeStyle='#dfe5e9';c.lineWidth=.14;c.beginPath();c.moveTo(s*.4,.45);c.lineTo(s*1.25,1.050);c.stroke();box(c,s*1.25-.14,.8,.28,.55,.12,'#23272b')}
   if(!L.dead){c.globalAlpha=.25;dot(c,0,n(2.6),1,'#dfe5e9');c.globalAlpha=1}dot(c,0,n(1.500),.62,'#cfd6db');const wy=-.72+n(.4);box(c,-5.2,wy,10.4,.24,.1,R);box(c,-5.2,wy+.17,10.4,.1,.05,Dk);if(p.flap){box(c,-2.6,wy+.2,2,.3,.04,'#fff');box(c,.6,wy+.2,2,.3,.04,'#fff')}c.strokeStyle='#dfe5e9';c.lineWidth=.09;for(const s of[-1,1]){c.beginPath();c.moveTo(s*2.6,wy+.2);c.lineTo(s*.5,.35);c.stroke()}
   dot(c,0,-.02,.7,'#fff');c.fillStyle='#26485c';c.beginPath();c.arc(0,-.12,.6,Math.PI,0);c.fill();const ty=n(-3.4)+.05;dot(c,0,ty,.36,'#e4e9ec');box(c,-1.75,ty-.08,3.5,.17,.08,R);box(c,-.08,ty-1.450,.16,1.450,.05,R);box(c,-.09,ty-1.450,.18,.4,.05,'#fff');c.restore();c.restore()}
  // ---- instruments and controls ----
  const ST={x:74,y:H-68,r:52},TH={x:W-46,y:H-122,h:102},FL={x:142,y:H-116,w:104,h:44},BR={x:142,y:H-64,w:104,h:44};
  function dial(c,x,y,name,val,unit,frac,zone){dot(c,x,y,36,'#0e171d');c.lineWidth=5;c.strokeStyle='#33454f';c.beginPath();c.arc(x,y,31,2.36,7.07);c.stroke();if(zone){c.strokeStyle='#5fe08a';c.beginPath();c.arc(x,y,31,2.36+zone[0]*4.71,2.36+zone[1]*4.71);c.stroke()}const q=2.36+Math.max(0,Math.min(1,frac))*4.71;c.strokeStyle='#ffd84a';c.lineWidth=3.500;c.lineCap='round';c.beginPath();c.moveTo(x+Math.cos(q)*25,y+Math.sin(q)*25);c.lineTo(x+Math.cos(q)*34,y+Math.sin(q)*34);c.stroke();label(c,val,x,y+1,16,'#fff');label(c,unit,x,y+22,11,'#a9bcc7','Rubik')}
  function panel(c){c.fillStyle='#20303c';c.fillRect(-9,VH,W+18,PH+18);c.fillStyle='#2f4553';c.fillRect(-9,VH,W+18,5);const kt=Math.round(p.V*1.94),ft=Math.round(p.y*3.28),vs=p.air?Math.round(p.V*Math.sin(p.g)*197/10)*10:0,y=VH+30;
   dial(c,W/2-88,y+12,'',kt,'knots',kt/130,[60/130,75/130]);dial(c,W/2,y+12,'',ft,'feet',ft/1000);dial(c,W/2+88-10,y+12,'',vs>0?'+'+vs:vs,'ft/min',.5+vs/2400);
   dot(c,ST.x,ST.y,ST.r,'#0e171d');c.strokeStyle='#3e5867';c.lineWidth=2;c.beginPath();c.moveTo(ST.x-36,ST.y);c.lineTo(ST.x+36,ST.y);c.moveTo(ST.x,ST.y-36);c.lineTo(ST.x,ST.y+36);c.stroke();dot(c,ST.x+stick.x*32,ST.y+stick.y*32+3,22,'#0006');dot(c,ST.x+stick.x*32,ST.y+stick.y*32,22,'#e8352e');dot(c,ST.x+stick.x*32-6,ST.y+stick.y*32-6,7,'#ff8a80');
   box(c,FL.x,FL.y,FL.w,FL.h,12,p.flap?'#ffd84a':'#3e5867');label(c,p.flap?'Flaps down':'Flaps up',FL.x+FL.w/2,FL.y+22,15,p.flap?'#2b1608':'#fff');box(c,BR.x,BR.y,BR.w,BR.h,12,brake?'#ff7a5c':'#3e5867');label(c,'Hold brakes',BR.x+BR.w/2,BR.y+22,15,brake?'#2b1608':'#fff');
   box(c,TH.x-9,TH.y-6,18,TH.h+12,9,'#0e171d');box(c,TH.x-6,TH.y+TH.h*(1-p.thr),12,TH.h*p.thr,6,'#5fe08a');const ty=TH.y+TH.h*(1-p.thr);box(c,TH.x-28,ty-12,56,26,9,'#0006');box(c,TH.x-28,ty-15,56,26,9,L.dead?'#6b7a83':'#fff');label(c,L.dead?'Off':Math.round(p.thr*100)+'%',TH.x,ty-1,14,'#2b1608')}
  const rows=LES.map((_,i)=>{const h=Math.min(68,(H*.6-30)/5);return{y:H-22-(5-i)*h,h:h-8}});
  const steer=(g,q)=>{let x=(q.x-g.x)/50,y=(q.y-g.y)/50;const l=Math.hypot(x,y);if(l>1){x/=l;y/=l}const e=v=>Math.sign(v)*v*v*.55+v*.45;stick={x:e(x),y:e(y)}},power=q=>{if(!L.dead)p.thr=Math.max(0,Math.min(1,1-(q.y-TH.y)/TH.h))};
  return{lesson:begin,get sky(){return{p,L,ring,cam,look,stick,VH,F,time}},get p(){return p},stick(x,y){stick={x,y}},brake(v){brake=v},get tip(){return L&&advice()},
   down(q){if(!L){const i=rows.findIndex(r=>q.y>r.y&&q.y<r.y+r.h);if(i>=0)begin(i);return}
    if(q.x>W-92&&q.y>VH+70){grips.set(q.id,{k:'thr'});power(q)}else if(q.x>FL.x&&q.x<FL.x+FL.w&&q.y>VH+80){if(q.y<FL.y+FL.h+3){p.flap=1-p.flap;a.sfx('tap')}else{brake=true;grips.set(q.id,{k:'brake'})}}else{grips.set(q.id,{k:'stick',x:q.x,y:q.y})}},
   move(q){const g=grips.get(q.id);if(!g||!L)return;if(g.k==='stick')steer(g,q);else if(g.k==='thr')power(q)},
   up(q){const g=grips.get(q.id);grips.delete(q.id);if(g?.k==='stick')stick={x:0,y:0};if(g?.k==='brake')brake=false},
   key(k){if(!L){if(k>='1'&&k<='5')begin(k-1);return}if(k==='f')p.flap=1-p.flap;if(k==='b'||k===' ')brake=!brake},
   update(dt){tip2+=dt;if(!L)return;fly(dt);if(done)return;a.hum(L.dead?60+p.V*2:55+p.thr*60+p.V*.5,L.dead?.012:.02+p.thr*.03);if(stall>.4&&(msg-=dt)<0){a.sfx('hit',3);msg=.25}},
   draw(c){if(!L){if(!a.three){c.fillStyle='#24566f';c.fillRect(-9,-9,W+18,H+18)}{const g=c.createLinearGradient(0,H*.3,0,H);g.addColorStop(0,'#0a141c00');g.addColorStop(.4,'#0a141ccc');g.addColorStop(1,'#0a141c');c.fillStyle=g;c.fillRect(-9,H*.3,W+18,H)}label(c,'Flight lessons',W/2,rows[0].y-26,26,'#fff');
     LES.forEach((l,i)=>{const r=rows[i],n=S.get('sky-'+i,0);box(c,16,r.y,W-32,r.h,8,'#1d3442e8');box(c,16,r.y,4,r.h,2,'#e23b2e');c.textAlign='left';c.textBaseline='middle';c.fillStyle='#fff';c.font='19px "Russo One",sans-serif';c.fillText(l.name,34,r.y+r.h*.36);c.font='500 14px Rubik,sans-serif';c.fillStyle='#a9c3d2';c.fillText(l.note,34,r.y+r.h*.7);for(let k=0;k<3;k++){c.beginPath();for(let j=0;j<10;j++){const q=j*Math.PI/5-Math.PI/2,z=j%2?4.500:10;c.lineTo(W-96+k*24+Math.cos(q)*z,r.y+r.h/2+Math.sin(q)*z)}c.fillStyle=k<n?'#ffb400':'#486272';c.fill()}});return}
    if(!a.three)world(c);const t=done?'':advice();if(t){c.font='600 15px Rubik,sans-serif';const w=Math.min(W-20,c.measureText(t).width+28);box(c,W/2-w/2,10,w,34,17,stall>.4?'#e8352e':'#fff');c.textAlign='center';c.textBaseline='middle';c.fillStyle=stall>.4?'#fff':'#2b1608';c.fillText(t,W/2,28,W-40)}
    if(L.wind)label(c,'Wind →',W-48,62,15,'#fff');panel(c)}}}});
