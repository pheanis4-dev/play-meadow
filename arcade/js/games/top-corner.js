// Top Corner: free kicks. Metres and seconds; the goal is at z=0 and the ball starts out at +z.
Snack.add({id:'top-corner',name:'Top Corner',kind:'Skill',words:'soccer football free kick goal shoot penalty sport 3d',ground:'#10241a',ink:'#fff',unit:'Goals',how:'Swipe from the ball to the spot you want to hit. Curve your swipe to bend it.',
start(a){
const GW=3.660,GH=2.440,R=.11,G=9.800,FOV=33*Math.PI/180;let n=0,lives=3,t=0,k=null,streak=0;
// The camera, shared with the 3D view, so a swipe can be turned into a spot on the goal
const eye=()=>{const l=Math.hypot(k.x,k.z),u=(l+7.200)/l;return{x:k.x*u,y:1.900,z:k.z*u}},look={x:0,y:1.250,z:0};
const basis=()=>{const e=eye(),f=[look.x-e.x,look.y-e.y,look.z-e.z],l=Math.hypot(...f);f.forEach((v,i)=>f[i]=v/l);const rl=Math.hypot(f[0],f[2]),r=[-f[2]/rl,0,f[0]/rl],u=[r[1]*f[2]-r[2]*f[1],r[2]*f[0]-r[0]*f[2],r[0]*f[1]-r[1]*f[0]];return{e,f,r,u}},VY=.5,tan=Math.tan(FOV/2);
const spot=(x,y)=>{const{e,f,r,u}=basis(),X=(x-180)/(a.H/2)*tan,Y=(a.H*VY-y)/(a.H/2)*tan,d=[0,1,2].map(i=>f[i]+r[i]*X+u[i]*Y),s=-e.z/d[2];return{x:e.x+d[0]*s,y:e.y+d[1]*s}},
 put=(x,y,z)=>{const{e,f,r,u}=basis(),v=[x-e.x,y-e.y,z-e.z],D=q=>v[0]*q[0]+v[1]*q[1]+v[2]*q[2],d=D(f);return{x:180+D(r)/d/tan*a.H/2,y:a.H*VY-D(u)/d/tan*a.H/2}};
function set(){const h=Math.min(1,n/18),z=17+Math.random()*(3+h*7),x=(Math.random()-.5)*(6+h*14),m=n<1?0:Math.min(5,2+(n/3|0)),l=Math.hypot(x,z),D=9.150,wx=x*(1-D/l),wz=z*(1-D/l);
 // the wall covers the near side of the goal, the keeper guards the rest
 const side=x>0?1:-1,aim=side*GW*.45,ux=(aim-x),uz=-z,ul=Math.hypot(ux,uz),cx=x+ux/ul*D,cz=z+uz/ul*D;
 k={x,z,y:R,s:'aim',b:{x,y:R,z,vx:0,vy:0,vz:0,ax:0,spin:0,hit:false},wall:Array.from({length:m},(_,i)=>({x:cx+(i-(m-1)/2)*.62*(-uz/ul),z:cz+(i-(m-1)/2)*.62*(ux/ul),f:0})),wa:Math.atan2(ux,-uz),jump:h>.3?.35:0,
  g:{x:-side*Math.min(.7,.3+h*.4),y:0,want:0,wy:1,v:2.500+h*2.700,re:.36-h*.14,dive:0,dir:0},time:0,net:0,ring:n%3===2?{x:(Math.random()<.5?-1:1)*(GW-.55),y:GH-.55}:null}}
set();let path=null;
const over=(txt,col,good)=>{k.s=good?'in':'out';k.time=0;a.say(txt,180,a.H*.3,col)};
function shoot(tx,ty,speed,bend){const b=k.b,D=Math.hypot(tx-b.x,b.z),tt=D/speed;b.T=tt;b.ax=bend;b.vz=-b.z/tt;b.vx=(tx-b.x)/tt-bend*tt/2;b.vy=(ty-R+.5*G*tt*tt)/tt;b.spin=bend;k.s='fly';k.time=0;a.sfx('kick',1.600);a.sfx('hit',.8)}
function miss(txt){streak=0;lives--;over(txt,'#ffb0a0',false);a.sfx('bad')}
return{after:true,get s(){return{k,GW,GH,R,eye,look,FOV,lives,t,path,basis}},shoot,put,
 down(q){if(k.s==='aim')path=[{x:q.x,y:q.y,t}]},move(q){if(path&&k.s==='aim'){path.push({x:q.x,y:q.y,t});if(path.length>200)path.shift()}},cancel(){path=null},
 up(q){if(!path||k.s!=='aim'){path=null;return}const s=path[0],e={x:q.x,y:q.y},L=Math.hypot(e.x-s.x,e.y-s.y),time=Math.max(.05,t-s.t);if(L<50||e.y>s.y-30){path=null;return}
  // the bulge of the swipe away from a straight line becomes the bend
  let m=0;for(const p of path){const d=((p.x-s.x)*(e.y-s.y)-(p.y-s.y)*(e.x-s.x))/L;if(Math.abs(d)>Math.abs(m))m=d}const o=spot(e.x,e.y),sp=Math.max(19,Math.min(29,17+L/time*.007));shoot(o.x,Math.max(.12,o.y),sp,Math.abs(m)<7?0:Math.max(-13,Math.min(13,m*.27)));path=null},
 update(dt,dead){t+=dt;k.time+=dt;const b=k.b,g=k.g;
  if(k.s==='aim'){g.x+=(Math.sin(t*1.100)*.25-(k.x>0?1:-1)*.45-g.x)*dt*1.500;return}
  if(k.s==='fly'||k.s==='in'||k.s==='out'){const oz=b.z,ox=b.x,oy=b.y;b.vy-=G*dt;if(k.s==='fly')b.vx+=b.ax*dt;b.x+=b.vx*dt;b.y+=b.vy*dt;b.z+=b.vz*dt;if(b.y<R){b.y=R;b.vy*=-.5;b.vx*=.93;b.vz*=.93}
   if(k.s==='fly'){// wall
    if(k.jump&&k.time>.12)for(const w of k.wall)w.f=Math.max(0,Math.sin(Math.min(1,(k.time-.12)/.6)*Math.PI))*k.jump;
    for(const w of k.wall)if((w.z-oz)*(w.z-b.z)<=0&&oz>w.z-.2){const u=(w.z-oz)/(b.z-oz||-1),x=ox+(b.x-ox)*u,y=oy+(b.y-oy)*u;if(Math.abs(x-w.x)<.33+R&&y<1.880+w.f&&y>w.f-.05){b.vz*=-.32;b.vx=(b.vx-b.ax*.2)*.4+(Math.random()-.5)*4;b.vy*=.4;miss('Into the wall');break}}}
   // the keeper reads the straight line, so a bend can fool it
   if(k.s==='fly'&&k.time>g.re){const left=Math.max(0,b.z/-b.vz),px=b.x+b.vx*left,py=Math.max(0,b.y+b.vy*left-.5*G*left*left);g.want=Math.max(-GW,Math.min(GW,px));g.wy=py;const d=g.want-g.x,mv=Math.sign(d)*Math.min(Math.abs(d),g.v*dt);g.x+=mv;if(Math.abs(d)>.7&&!g.dir&&left<.5)g.dir=Math.sign(d);if(g.dir)g.dive=Math.min(1,g.dive+dt*3)}else if(g.dir)g.dive=Math.min(1,g.dive+dt*3);
   if(k.s==='fly'&&b.z<=.35&&b.y<2.500){const dx=b.x-g.x,arm=g.dir?.95:.62,h=g.dir?Math.max(.9,Math.min(2.100,g.wy+.5)):2.250;if((g.dir?dx*g.dir>-.45&&dx*g.dir<arm+.25:Math.abs(dx)<arm)&&b.y<h&&b.z>0){b.vz=6+Math.random()*3;b.vx+=(Math.random()-.5)*7;b.vy=2+Math.random()*3;miss('Saved');a.sfx('hit')}}
   if(k.s==='fly'&&b.z<=0){const px=Math.abs(Math.abs(b.x)-GW),py=Math.abs(b.y-GH);if((px<.13&&b.y<GH+.1)||(py<.13&&Math.abs(b.x)<GW+.1)){b.vz*=-.5;b.vx*=px<.13?-.6:1;if(py<.13)b.vy*=-.6;b.z=.05;a.sfx('pop',.5);a.shake(6);miss('Off the post')}
    else if(Math.abs(b.x)<GW&&b.y<GH){const top=Math.abs(b.x)>GW-1&&b.y>GH-.95,ring=k.ring&&Math.hypot(b.x-k.ring.x,b.y-k.ring.y)<.6;streak++;const p=1+(top?1:0)+(ring?2:0);a.score+=p;n++;over(ring?'Bullseye! +'+p:top?'Top corner! +2':'Goal!',top||ring?'#ffd76a':'#fff',true);k.net=1;k.nx=b.x;k.ny=b.y;a.sfx('win')}
    else miss(b.y>GH?'Over the bar':'Wide')}
   if(k.s==='in'&&b.z<-1.700){b.z=-1.700;b.vz*=-.12;b.vx*=.3}if(k.s==='in'){b.vx*=1-dt*1.500;b.vz*=1-dt*1.500;if(Math.abs(b.x)>GW-.15){b.x=Math.sign(b.x)*(GW-.15);b.vx*=-.2}}k.net=Math.max(0,k.net-dt*.9);
   if(k.s!=='fly'&&k.time>1.500&&!dead){if(lives<=0)a.end({title:'Full time',sub:`${n} goal${n===1?'':'s'} from ${n+3} kicks`,delay:.2});else set()}}},
 draw(c){if(!a.three)return no3d(c,a);for(let i=0;i<3;i++){c.globalAlpha=i<lives?1:.25;dot(c,24+i*26,28,9,'#f2f4f5');c.fillStyle='#15191d';c.beginPath();for(let j=0;j<5;j++)c.lineTo(24+i*26+Math.cos(j*1.257-1.570)*4,28+Math.sin(j*1.257-1.570)*4);c.fill()}c.globalAlpha=1;
  pill(c,248,12,100,32);label(c,Math.round(Math.hypot(k.x,k.z))+' metres',298,29,15,'#fff');
  if(path&&path.length>1){c.lineCap=c.lineJoin='round';for(const[w,s]of[[11,'#ffffff33'],[4,'#ffffffdd']]){c.lineWidth=w;c.strokeStyle=s;c.beginPath();for(const p of path)c.lineTo(p.x,p.y);c.stroke()}}
  else if(k.s==='aim'&&n<2&&!lives<3){const b=put(k.x,.1,k.z),e=put(k.x>0?-2.500:2.500,1.700,0),u=(t*.7)%1.4;if(u<1){c.globalAlpha=.7*(1-u);dot(c,b.x+(e.x-b.x)*u+Math.sin(u*3.14)*30,b.y+(e.y-b.y)*u,11,'#ffffff');c.globalAlpha=1}}}}}});
