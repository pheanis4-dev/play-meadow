// Powder Line: ride a snowboard down an endless mountain. Metres and seconds; z runs downhill.
Snack.add({id:'powder-line',name:'Powder Line',kind:'Action',words:'snowboard snow ski mountain tricks jump race 3d',ground:'#1c2b47',ink:'#fff',how:'Slide left or right to carve through the gates. Off a jump, tap to spin.',wait:true,multi:true,
start(a){
const G=17,line=z=>9*Math.sin(z*.011)+5*Math.sin(z*.027+1)-5*Math.sin(1),GAP=48,rows=new Map(),seed=Math.random()*1e6|0;
// Everything on the hill comes from its row number, so it can be made as you reach it
const row=i=>{if(rows.has(i))return rows.get(i);const r=seeded(seed+i*7919),z=i*12,c=line(z),o={trees:[],rocks:[]};r();for(const s of[-1,1])for(let k=0;k<4;k++){const d=9.500+r()*r()*34+k*2;o.trees.push([c+s*d,z+r()*12,4.500+r()*5.500,r()*6])}
 const g=Math.round(z/GAP)*GAP;if(i>12&&Math.abs(z-g)>13&&r()<.3+Math.min(.45,i/600)){const s=r()<.5?-1:1;o.rocks.push([c+s*(2.800+r()*4),z+r()*4,.8+r()*.7,r()*6])}rows.set(i,o);if(rows.size>90)rows.delete(Math.min(...rows.keys()));return o},
gate=n=>{const z=n*GAP;return{n,z,x:line(z)+(n%2?1:-1)*Math.min(3.500,1+n*.06),w:n>40?2.200:2.800}},
jump=n=>n>0&&n%3===0?{z:n*GAP+22,x:line(n*GAP+22),w:2.600,l:6,h:1.700}:null,
hill=(x,z)=>-.3*z+.8*Math.sin(z*.05+x*.06)+.45*Math.sin(x*.13-z*.03)+Math.max(0,Math.abs(x-line(z))-13)**2*.018,
kick=(x,z)=>{const j=jump(Math.floor(z/GAP));if(!j)return 0;const u=(z-j.z)/j.l;return u>0&&u<1&&Math.abs(x-j.x)<j.w?j.h*u**1.6:0},
ground=(x,z)=>hill(x,z)+kick(x,z);
const p={x:0,z:0,y:ground(0,0),v:9,vx:0,vy:0,s:0,air:false,spin:0,turns:0,yaw:0,at:0,down:0,lean:0};let grip=null,combo=0,next=1,t=0,puff=0;
const crash=why=>{p.down=.01;a.sfx('hit');a.shake(14);a.end({title:'Wipeout',sub:`${why}. ${Math.round(p.z)} metres down`,delay:1.300})};
const trick=()=>{if(p.air&&p.spin<=0&&p.at>.08){p.spin=.52;a.sfx('whoosh')}};
return{after:true,get s(){return{p,row,gate,jump,line,hill,ground,next,combo,t}},steer(v){p.s=v},trick,
 down(q){if(p.air)trick();if(!grip)grip={id:q.id,x:q.x}},move(q){if(grip&&grip.id===q.id){p.s=Math.max(-1,Math.min(1,(q.x-grip.x)/62));if(Math.abs(q.x-grip.x)>76)grip.x=q.x-Math.sign(q.x-grip.x)*76}},up(q){if(grip&&grip.id===q.id){grip=null;p.s=0}},
 key(k){if(k===' '||k==='ArrowUp')trick()},
 update(dt,dead){t+=dt;if(dead){p.down+=dt;p.v*=1-dt*2;p.z+=p.v*dt;p.y=Math.max(ground(p.x,p.z),p.y-6*dt);return}
  let s=p.s;if(a.keys.has('ArrowLeft'))s=-1;if(a.keys.has('ArrowRight'))s=1;const top=19+Math.min(13,p.z/220);p.v+=(top*(1-.16*Math.abs(s))-p.v)*dt*.7;p.lean+=(s-p.lean)*Math.min(1,dt*9);if(!p.air)p.vx+=(s*p.v*.6-p.vx)*Math.min(1,dt*6);else p.vx+=s*4*dt;
  const oz=p.z;p.x+=p.vx*dt;p.z+=p.v*dt;const g=ground(p.x,p.z);
  if(p.air){p.at+=dt;p.vy-=G*dt;p.y+=p.vy*dt;if(p.spin>0){p.spin-=dt;p.yaw+=dt/.52*Math.PI*2;if(p.spin<=0){p.yaw=0;p.turns++;a.score+=50*p.turns;a.say(['360','720','1080','1440'][Math.min(3,p.turns-1)],180,a.H*.3,'#ffd76a');a.sfx('great')}}
   if(p.y<=g){p.y=g;p.air=false;p.vy=-.3*p.v;if(p.spin>.1){crash('Landed halfway round');return}p.yaw=0;p.spin=0;if(p.at>.6){a.sfx('drop');a.shake(5)}p.turns=0}}
  else{const y=p.y+(p.vy-G*dt)*dt;if(y>g+.015&&p.vy>-.3*p.v+3){p.air=true;p.at=0;p.y=y;p.vy-=G*dt;a.sfx('whoosh')}else{p.vy+=((g-p.y)/dt-p.vy)*Math.min(1,dt*50);p.y=g}a.hum(70+p.v*3+Math.abs(p.lean)*60,.006+Math.abs(p.lean)*.014)}
  const q=gate(next);if(p.z>=q.z){const u=(q.z-oz)/(p.z-oz||1),x=p.x-p.vx*dt*(1-u);if(Math.abs(x-q.x)<q.w){combo++;const n=10*Math.min(5,combo);a.score+=n;a.say('+'+n,180,a.H*.36,q.n%2?'#8fc4ff':'#ff9a8a');a.sfx('good',1+Math.min(5,combo)*.08)}else{combo=0;a.sfx('bad')}next++}
  if(p.y-hill(p.x,p.z)<2)for(let i=Math.floor(p.z/12)-1;i<=Math.floor(p.z/12)+1;i++){if(i<0)continue;const r=row(i);if(r.trees.some(o=>Math.hypot(o[0]-p.x,o[1]-p.z)<.75)){crash('You found a tree');return}if(p.y-hill(p.x,p.z)<.8&&r.rocks.some(o=>Math.hypot(o[0]-p.x,o[1]-p.z)<o[2]+.35)){crash('You hit a rock');return}}},
 draw(c){if(!a.three)return no3d(c,a);pill(c,12,12,104,34);label(c,Math.round(p.v*3.6)+' km/h',64,30,16,'#fff');if(combo>1){pill(c,244,12,104,34);label(c,'Gates ×'+Math.min(5,combo),296,30,16,'#ffd76a')}if(p.air&&!p.down&&p.at>.05&&p.spin<=0)label(c,'Tap to spin',180,a.H*.42,20,'#fff')}}}});
