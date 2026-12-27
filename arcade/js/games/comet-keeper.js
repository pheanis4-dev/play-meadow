// Turn the shield to stop rocks, and open it to let the stars land.
Snack.add({id:'comet-keeper',name:'Comet Keeper',wait:true,kind:'Action',words:'space planet shield defend star rock',ground:'#0b2a4a',pack:['#0d4f8b','#ff9d5c'],
 how:'Drag around the planet to turn the shield. Block rocks, let stars in.',
 art:'<circle cx="60" cy="70" r="22" fill="#5fd3a6"/><path d="M44 60q12-8 20 2t16 0q3 10-6 12t-14 8-16-6z" fill="#2b9a78"/><path d="M30 52a36 36 0 0 1 60 0" fill="none" stroke="#ff9d5c" stroke-width="8" stroke-linecap="round"/><path d="m96 24-14 14" stroke="#fff" stroke-width="4" stroke-linecap="round" opacity=".5"/><circle cx="80" cy="38" r="8" fill="#a88b80"/><path d="m18 82 3 6 6 .8-4.500 4.300 1.200 6.400-5.700-3-5.700 3 1.200-6.400L9 88.800l6-.8z" fill="#ffe14a"/>',
 start(a){const{W,H,rnd}=a,X=W/2,Y=H*.5,R=78,ARC=.72;let sh=-Math.PI/2,want=sh,hp=3,things=[],t=0,wait=1,streak=0,glow=0,hurt=0;const stars=Array.from({length:70},()=>[rnd(W),rnd(H),rnd(.5,1.8)]);
  const diff=(p,q)=>Math.atan2(Math.sin(p-q),Math.cos(p-q)),aim=p=>{if(Math.hypot(p.x-X,p.y-Y)>14)want=Math.atan2(p.y-Y,p.x-X)};
  let lastA=0;
  const add=()=>{const lv=Math.min(1,t/90),good=rnd()<.32;let q=lastA+rnd(-1,1)*(1.2+lv*1.6);lastA=q;things.push({q,d:Math.hypot(W/2,H/2)+20,v:(105+95*lv)*rnd(.9,1.15)*(good?.9:1),good,spin:rnd(6),r:good?12:rnd(11,16)});wait=Math.max(.42,1.25-lv*.85)*rnd(.85,1.15)};
  return{down:aim,move:aim,key(k){want+=k==='ArrowLeft'?-.6:k==='ArrowRight'?.6:0},
   update(dt){t+=dt;glow=Math.max(0,glow-dt*4);hurt=Math.max(0,hurt-dt*3);sh+=diff(want,sh)*Math.min(1,dt*22);wait-=dt;if(wait<=0)add();
    for(const o of things){const was=o.d;o.d-=o.v*dt;o.spin+=dt*3;const x=X+Math.cos(o.q)*o.d,y=Y+Math.sin(o.q)*o.d;
     if(was>R-8&&o.d<=R+o.r&&o.d>R-12&&Math.abs(diff(o.q,sh))<ARC+.06){o.gone=true;glow=1;if(o.good){streak=0;a.sfx('hit');a.burst(x,y,'#ffe14a',8);a.say('Lost a star',x,y-14,'#ffe9a0')}else{streak++;a.score++;a.sfx('pop',1+Math.min(.8,streak*.03));a.burst(x,y,'#c9ada2',10)}}
     else if(o.d<42){o.gone=true;if(o.good){a.score+=3;streak++;a.sfx('great');a.burst(x,y,'#ffe14a',14);a.say('+3',x,y-18,'#ffe14a')}else{hp--;hurt=1;streak=0;a.sfx('bad');a.shake(12);a.burst(x,y,'#ff7a4d',22);if(hp<=0){a.burst(X,Y,'#5fd3a6',40,240);a.end({title:'Planet down',sub:`You kept it safe for ${t|0} seconds`})}}}}
    things=things.filter(o=>!o.gone)},
   draw(c){c.fillStyle='#0b2a4a';c.fillRect(-9,-9,W+18,H+18);for(const[x,y,r]of stars)dot(c,x,y,r,'#7fa6cc');dot(c,X,Y,R+34,'#0f355c');dot(c,X,Y,R-6,'#134070');
    for(const o of things){const x=X+Math.cos(o.q)*o.d,y=Y+Math.sin(o.q)*o.d;c.strokeStyle=o.good?'#ffe14a55':'#ff9d5c55';c.lineWidth=o.r*1.1;c.lineCap='round';c.beginPath();c.moveTo(x,y);c.lineTo(X+Math.cos(o.q)*(o.d+38),Y+Math.sin(o.q)*(o.d+38));c.stroke();c.save();c.translate(x,y);c.rotate(o.spin);c.beginPath();const n=o.good?10:8;for(let i=0;i<n;i++){const r=o.good?(i%2?6:14):o.r*(i%3?1:.8),q=i*Math.PI*2/n;c.lineTo(Math.cos(q)*r,Math.sin(q)*r)}c.fillStyle=o.good?'#ffe14a':'#a88b80';c.fill();if(!o.good)dot(c,-3,-2,o.r*.28,'#7d645b');c.restore()}
    if(hp>0){dot(c,X,Y,36,hurt?'#ff9a7a':'#5fd3a6');c.save();dot(c,X,Y,36);c.clip();c.fillStyle='#2b9a78';for(const[x,y,w,h]of[[-14,-14,18,10],[14,8,16,12],[-16,20,14,8]]){c.beginPath();c.ellipse(X+x,Y+y,w,h,.4,0,7);c.fill()}c.fillStyle='#0b2a4a44';c.beginPath();c.arc(X,Y,36,-.6,2.2);c.arc(X-12,Y-10,38,1.9,-.3,true);c.fill();c.restore();
     dot(c,X-9,Y-3,3.5,'#0b2a4a');dot(c,X+9,Y-3,3.5,'#0b2a4a');c.strokeStyle='#0b2a4a';c.lineWidth=3;c.beginPath();if(hp>1)c.arc(X,Y+4,6,.3,2.8);else c.arc(X,Y+12,6,3.5,5.9);c.stroke()}
    c.lineCap='round';c.lineWidth=13;c.strokeStyle='#c2622a';c.beginPath();c.arc(X,Y+3,R,sh-ARC,sh+ARC);c.stroke();c.strokeStyle=glow?'#ffd9bd':'#ff9d5c';c.beginPath();c.arc(X,Y,R,sh-ARC,sh+ARC);c.stroke();
    for(let i=0;i<3;i++)dot(c,X-26+i*26,24,8,i<hp?'#5fd3a6':'#1d4a78')}}}});
