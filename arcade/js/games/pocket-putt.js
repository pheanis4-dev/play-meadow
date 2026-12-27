// Nine small holes. Drag back and let go. Fewest shots wins.
// A hole: t tee, h cup, w walls [x,y,w,h] or a list of corners, b bumpers [x,y,r], s sand, p ponds, m moving walls [x,y,w,h,travel x,travel y,seconds]
const PUTT=[
 {par:2,t:[180,480],h:[180,100]},
 {par:3,t:[90,480],h:[90,110],w:[[20,270,220,28]]},
 {par:3,t:[180,480],h:[180,80],b:[[180,270,30],[95,190,24],[265,190,24]]},
 {par:3,t:[180,480],h:[180,100],p:[[95,200,170,130]]},
 {par:4,t:[270,480],h:[80,95],w:[[20,170,210,24],[130,340,210,24]]},
 {par:2,t:[180,480],h:[180,95],w:[[20,250,110,24],[230,250,110,24]],m:[[155,250,50,24,36,0,2.6]]},
 {par:3,t:[90,480],h:[270,480],w:[[168,170,24,370],[[20,20],[150,20],[20,150]],[[340,20],[340,150],[210,20]]]},
 {par:3,t:[180,490],h:[180,90],s:[[70,160,220,110]],p:[[20,320,110,60],[230,320,110,60]],b:[[180,215,20]]},
 {par:4,t:[180,500],h:[180,205],w:[[90,130,180,20],[90,150,20,130],[250,150,20,130]],m:[[145,330,70,20,75,0,3.2]],b:[[50,250,16],[310,250,16]]}];
Snack.add({id:'pocket-putt',name:'Pocket Putt',kind:'Skill',low:true,unit:'Shots',words:'golf mini ball aim physics',ground:'#8a4b22',pack:['#3fae5a','#ffd0dc'],
 how:'Drag back anywhere, then let go to putt.',
 art:'<path d="M0 84q60-22 120 0v30H0z" fill="#2b8a45"/><ellipse cx="78" cy="88" rx="15" ry="5" fill="#123c1e"/><path d="M76 30h4v58h-4z" fill="#fff"/><path d="m80 30 28 11-28 11z" fill="#e8352e"/><circle cx="36" cy="88" r="11" fill="#fff"/><path d="M29 96q8 5 15-1" stroke="#b9c7bd" stroke-width="3" fill="none"/>',
 start(a){const{W,H}=a,k=Math.min(1,(H-50)/560),oX=(W-W*k)/2,oY=44+(H-44-560*k)/2,r=8;let n=0,b,shots=0,total=0,drag=null,time=0,state='aim',wait=0,safe,card=[];
  const load=()=>{const q=PUTT[n];b={x:q.t[0],y:q.t[1],vx:0,vy:0,s:1};safe=[...q.t];shots=0;state='aim'};load();
  const poly=w=>Array.isArray(w[0])?w:[[w[0],w[1]],[w[0]+w[2],w[1]],[w[0]+w[2],w[1]+w[3]],[w[0],w[1]+w[3]]],shift=m=>{const s=Math.sin(time*Math.PI*2/m[6]);return[m[0]+m[4]*s,m[1]+m[5]*s,m[2],m[3]]},inside=(l,x,y)=>l?.some(q=>x>q[0]&&y>q[1]&&x<q[0]+q[2]&&y<q[1]+q[3]);
  const push=(nx,ny,d,e=.78)=>{b.x+=nx*d;b.y+=ny*d;const v=b.vx*nx+b.vy*ny;if(v<0){b.vx-=(1+e)*v*nx;b.vy-=(1+e)*v*ny;if(v<-40)a.sfx('hit',1+Math.min(1,-v/500))}};
  const edges=p=>{let bd=1e9,bx=0,by=0,ins=true;for(let i=0;i<p.length;i++){const[x1,y1]=p[i],[x2,y2]=p[(i+1)%p.length],dx=x2-x1,dy=y2-y1,t=Math.max(0,Math.min(1,((b.x-x1)*dx+(b.y-y1)*dy)/(dx*dx+dy*dy))),x=x1+dx*t,y=y1+dy*t,d=Math.hypot(b.x-x,b.y-y);if(dx*(b.y-y1)-dy*(b.x-x1)<0)ins=false;if(d<bd){bd=d;bx=x;by=y}}const nx=(b.x-bx)/(bd||1),ny=(b.y-by)/(bd||1);if(ins)push(-nx,-ny,bd+r);else if(bd<r)push(nx,ny,r-bd)};
  const putt=(vx,vy)=>{if(state!=='aim')return;safe=[b.x,b.y];b.vx=vx;b.vy=vy;shots++;total++;a.score=total;state='roll';a.sfx('drop',1.6)};
  const shot=()=>{const dx=drag.a.x-drag.b.x,dy=drag.a.y-drag.b.y,d=Math.hypot(dx,dy),p=Math.min(130,d);return d<12?null:{x:dx/d,y:dy/d,p}};
  const after=()=>{card.push(shots);n++;if(n<PUTT.length)load();else{const par=PUTT.reduce((s,q)=>s+q.par,0),d=total-par;a.sfx('win');n=PUTT.length-1;state='end';a.end({title:'Round done',sub:`${total} shots, ${d===0?'level with par':Math.abs(d)+(d<0?' under par':' over par')}`,delay:.3})}};
  return{putt,get putt3(){return{q:PUTT[n],n,b,k,oX,oY,time,poly,shift}},get hole(){return n},set hole(v){n=v;load()},get ball(){return b},get state(){return state},down(p){if(state==='aim')drag={a:p,b:p}},move(p){if(drag)drag.b=p},cancel(){drag=null},up(){if(!drag)return;const s=shot();drag=null;if(s)putt(s.x*s.p*5,s.y*s.p*5)},
   update(dt){time+=dt;const q=PUTT[n];if(state==='in'||state==='wet'){wait-=dt;b.s=Math.max(0,b.s-dt*4);if(wait<=0){if(state==='in')after();else{b.x=safe[0];b.y=safe[1];b.s=1;b.vx=b.vy=0;state='aim';limit()}}return}
    b.x+=b.vx*dt;b.y+=b.vy*dt;if(b.x<20+r)push(1,0,20+r-b.x);if(b.x>340-r)push(-1,0,b.x-340+r);if(b.y<20+r)push(0,1,20+r-b.y);if(b.y>540-r)push(0,-1,b.y-540+r);
    q.w?.forEach(w=>edges(poly(w)));q.m?.forEach(m=>edges(poly(shift(m))));q.b?.forEach(([x,y,R])=>{const d=Math.hypot(b.x-x,b.y-y);if(d<R+r)push((b.x-x)/(d||1),(b.y-y)/(d||1),R+r-d,1.05)});
    let v=Math.hypot(b.vx,b.vy);const hx=q.h[0]-b.x,hy=q.h[1]-b.y,hd=Math.hypot(hx,hy);
    if(hd<12&&v<360){state='in';wait=.9;b.x=q.h[0];b.y=q.h[1];a.sfx('great');a.burst(oX+b.x*k,oY+b.y*k,'#fff',16);const d=shots-q.par;a.say(shots===1?'Hole in one!':d<0?`${-d} under par`:d===0?'Par':`${d} over par`,W/2,oY+Math.max(60,(b.y-40)*k));return}
    if(inside(q.p,b.x,b.y)){state='wet';wait=.7;a.sfx('bad');a.burst(oX+b.x*k,oY+b.y*k,'#bfe9ff',14);total++;shots++;a.score=total;a.say('Splash! +1 shot',W/2,oY+(b.y-30)*k);return}
    if(state==='roll'){const f=(70+.6*v)*(inside(q.s,b.x,b.y)?6:1)*dt;if(v<=f||v<5){b.vx=b.vy=0;state='aim';limit()}else{b.vx*=1-f/v;b.vy*=1-f/v}}
    else if(v>0)b.vx=b.vy=0},
   draw(c){const q=PUTT[n],flat=!a.three;if(flat){c.fillStyle='#8a4b22';c.fillRect(-9,-9,W+18,H+18)}else box(c,8,4,W-16,34,8,'#10201acc');label(c,`Hole ${n+1} of 9`,W/2-66,22,20,'#fff');label(c,`Par ${q.par}, shot ${shots+(state==='aim')}`,W/2+76,22,18,'#ffd9b0');c.save();c.translate(oX,oY);c.scale(k,k);
    if(flat){box(c,8,12,344,544,18,'#4f2810');box(c,8,8,344,544,18,'#c9803f');box(c,20,20,320,520,6,'#3fae5a');c.save();box(c,20,20,320,520,6);c.clip();c.fillStyle='#49bb64';for(let i=0;i<14;i+=2)c.fillRect(20,20+i*40,320,40);
    q.s?.forEach(([x,y,w,h])=>box(c,x,y,w,h,30,'#f2d58a'));q.p?.forEach(([x,y,w,h])=>{box(c,x-4,y-4,w+8,h+8,26,'#2f8f49');box(c,x,y,w,h,22,'#3aa7e0');for(let i=0;i<3;i++)box(c,x+18+i*(w/3.4),y+18+((time*9+i*40)%Math.max(10,h-36)),20,3,2,'#a6defa')});
    const solid=(p,f,g)=>{for(const[d,col]of[[6,'#0003'],[3,g],[0,f]]){c.fillStyle=col;c.beginPath();p.forEach(([x,y])=>c.lineTo(x,y+d));c.fill()}};
    q.w?.forEach(w=>solid(poly(w),'#c9803f','#8a4b22'));
    dot(c,q.h[0],q.h[1],12,'#123c1e');c.restore();
    q.m?.forEach(m=>solid(poly(shift(m)),'#e8352e','#a01c17'));q.b?.forEach(([x,y,R])=>{dot(c,x,y+4,R,'#0003');dot(c,x,y,R,'#ff8fb0');dot(c,x,y,R*.62,'#fff')})}
    if(drag){const s=shot();if(s){c.fillStyle='#fff';for(let i=1;i<=9;i++)if(i*14<s.p*1.1+14)dot(c,b.x+s.x*i*15,b.y+s.y*i*15,4.500-i*.25,s.p>100?'#ffd84a':'#fff')}}
    if(!flat){c.restore();return}
    if(b.s){dot(c,b.x+2,b.y+4,r*b.s,'#0004');dot(c,b.x,b.y,r*b.s,'#fff');dot(c,b.x-2,b.y-2,2.500*b.s,'#dfe8e2')}
    c.fillStyle='#fff';c.fillRect(q.h[0]-1.500,q.h[1]-46,3,46);c.fillStyle='#e8352e';c.beginPath();c.moveTo(q.h[0]+1,q.h[1]-46);c.lineTo(q.h[0]+24,q.h[1]-38+Math.sin(time*4)*1.500);c.lineTo(q.h[0]+1,q.h[1]-29);c.fill();c.restore()}};
  function limit(){if(shots>=8){a.say('Moving on',W/2,H/2);after()}}}});
