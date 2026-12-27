// Send each parcel to the door that shows its stamp. The doors keep changing.
Snack.add({id:'post-haste',name:'Post Haste',wait:true,kind:'Action',words:'sort swipe parcel mail fast reaction',ground:'#0f6f78',pack:['#12949c','#fff'],
 how:'Swipe or tap the side with the matching stamp. Leaking parcel? Swipe down.',
 art:'<path d="M0 86h120v24H0z" fill="#0a4a52"/><circle cx="20" cy="96" r="6" fill="#7fd6d6"/><circle cx="60" cy="96" r="6" fill="#7fd6d6"/><circle cx="100" cy="96" r="6" fill="#7fd6d6"/><path d="M30 34h60v52H30z" fill="#e0a45a"/><path d="M54 34h12v52H54z" fill="#f6cf94"/><path d="M66 44h18v20H66z" fill="#fff"/><path d="m75 47 2.500 5 5.500.6-4 3.800 1 5.600-5-2.700-5 2.700 1-5.600-4-3.800 5.500-.6z" fill="#e8352e"/>',
 start(a){const{W,H,rnd}=a,S=['star','heart','moon','leaf','drop','sun'],C={star:'#e8352e',heart:'#e0478c',moon:'#5b46c9',leaf:'#2f9a4a',drop:'#1b7fe0',sun:'#f08a00'};
  let left,right,time=30,cur,gone=[],n=0,streak=0,down=null,belt=0,flash=0;const cy=H*.52;
  const shape=(c,k,x,y,r,f=C[k])=>{c.save();c.translate(x,y);c.scale(r/10,r/10);c.fillStyle=f;c.beginPath();
   if(k==='star')for(let i=0;i<10;i++){const q=i%2?4.4:10,t=i*Math.PI/5-Math.PI/2;c.lineTo(Math.cos(t)*q,Math.sin(t)*q)}
   else if(k==='heart'){c.moveTo(0,9);c.bezierCurveTo(-16,-2,-8,-13,0,-5);c.bezierCurveTo(8,-13,16,-2,0,9)}
   else if(k==='moon'){c.arc(0,0,9.5,.9,5.4);c.arc(5,-1.500,7.500,4.9,1.5,true)}
   else if(k==='leaf'){c.moveTo(-8,8);c.quadraticCurveTo(-10,-8,9,-9);c.quadraticCurveTo(9,9,-8,8)}
   else if(k==='drop'){c.moveTo(0,-10);c.bezierCurveTo(12,4,7,10,0,10);c.bezierCurveTo(-7,10,-12,4,0,-10)}
   else for(let i=0;i<16;i++){const q=i%2?6.5:10,t=i*Math.PI/8;c.lineTo(Math.cos(t)*q,Math.sin(t)*q)}
   c.fill();c.restore()};
  const doors=()=>{const s=[...S].sort(()=>rnd()-.5),k=n<12?1:n<36?2:3;left=s.slice(0,k);right=s.slice(k,k*2);flash=1};
  const next=()=>{const leak=n>7&&rnd()<.16,l=rnd()<.5,q=l?left:right;cur={k:q[rnd(q.length)|0],to:leak?'down':l?'left':'right',leak,t:0}};
  doors();next();
  const send=d=>{if(cur.t<.06)return;const ok=d===cur.to;gone.push({...cur,d,ok,t:0});
   if(ok){n++;streak++;const p=1+Math.min(4,streak/8|0);a.score+=p;time=Math.min(35,time+Math.max(.45,1.05-n*.008));a.sfx('good',1+Math.min(1,streak*.03));if(streak%8===0&&streak<=32)a.say(`Points ×${p}`,W/2,cy-90,'#ffe14a');if(n%12===0){doors();a.say('New doors!',W/2,cy-120);a.sfx('win')}}
   else{streak=0;time-=3;a.sfx('bad');a.shake();a.say('−3 seconds',W/2,cy-90,'#ffd0c8')}next()};
  const parcel=(c,p,x,y,r=0)=>{c.save();c.translate(x,y);c.rotate(r);const s=Math.min(1,.5+p.t*5);c.scale(s,s);box(c,-50,-40,100,86,8,'#0003');box(c,-50,-46,100,86,8,p.leak?'#b9a07a':'#e0a45a');c.fillStyle=p.leak?'#d3c09f':'#f6cf94';c.fillRect(-10,-46,20,86);
   if(p.leak){c.fillStyle='#6fd13c';c.beginPath();c.moveTo(-50,8);c.quadraticCurveTo(-30,-10,-12,6);c.quadraticCurveTo(10,-8,28,8);c.quadraticCurveTo(42,-2,50,8);c.lineTo(50,46);c.quadraticCurveTo(44,64,38,46);c.lineTo(-16,46);c.quadraticCurveTo(-24,72,-32,46);c.lineTo(-50,40);c.fill()}
   else{box(c,-26,-32,52,56,3,'#fff');shape(c,p.k,0,-4,19)}c.restore()};
  return{get cur(){return cur},send,update(dt){time-=dt;cur.t+=dt;belt+=dt*60;flash=Math.max(0,flash-dt*2);gone.forEach(g=>g.t+=dt);gone=gone.filter(g=>g.t<.4);if(time<=0){time=0;a.sfx('win');a.end({title:'Shift over',sub:`${n} parcels delivered`})}},
   down(p){down=p},up(p){if(!down)return;const dx=p.x-down.x,dy=p.y-down.y;down=null;if(Math.hypot(dx,dy)<18)send(p.y>cy+70?'down':p.x<W/2?'left':'right');else if(dy>Math.abs(dx))send('down');else send(dx<0?'left':'right')},cancel(){down=null},
   key(k){const d={ArrowLeft:'left',ArrowRight:'right',ArrowDown:'down'}[k];if(d)send(d)},
   draw(c){a.back((g,w,h)=>{g.fillStyle='#1d3a42';g.fillRect(0,0,w,h);for(let y=0;y<h;y+=90)for(let x=-30;x<w;x+=120){g.fillStyle=slope(g,y,88,'#2a525c',.1,.4);g.fillRect(x+1,y+1,118,88);for(const u of[8,111])for(const v of[8,81])dot(g,x+u,y+v,2.600,'#8fb0b6')}g.fillStyle='#ffc21a';g.fillRect(w/2-78,0,12,h);g.fillRect(w/2+66,0,12,h);g.fillStyle='#16181b';for(let y=-20;y<h;y+=24)for(const x of[w/2-78,w/2+66]){g.beginPath();g.moveTo(x,y+12);g.lineTo(x+12,y);g.lineTo(x+12,y+12);g.lineTo(x,y+24);g.fill()}});
    tile(c,'belt',66,40,(g,w,h)=>{g.fillStyle='#23272c';g.fillRect(0,0,w,h);g.fillStyle='#363c43';g.fillRect(0,4,w,9);g.fillStyle='#4a525a';g.fillRect(0,4,w,1.500);g.fillStyle='#14171a';g.fillRect(0,13,w,3)},W/2-66,0,132,H,W/2-66,belt%40);{const g=c.createLinearGradient(W/2-66,0,W/2+66,0);g.addColorStop(0,'#000a');g.addColorStop(.18,'#0000');g.addColorStop(.82,'#0000');g.addColorStop(1,'#000a');c.fillStyle=g;c.fillRect(W/2-66,0,132,H)}
    box(c,W/2-62,H-104,124,150,14,'#2c3238');box(c,W/2-50,H-92,100,12,6,'#111');label(c,'Leaks',W/2,H-58,20,'#8ee65c');
    for(const[q,x]of[[left,46],[right,W-46]]){const h=q.length*58+26;box(c,x-40,cy-h/2-6,80,h+12,14,flash?'#ffe14a':'#0a4a52');box(c,x-34,cy-h/2,68,h,10,'#fff');q.forEach((k,i)=>shape(c,k,x,cy-(q.length-1)*29+i*58,21))}
    box(c,20,16,W-40,22,11,'#0a4a52');box(c,23,19,Math.max(16,(W-46)*Math.min(1,time/35)),16,8,time<8?'#ff6a4d':'#ffe14a');
    for(const g of gone){const t=g.t/.4,v=g.d==='left'?[-1,0]:g.d==='right'?[1,0]:[0,1];c.globalAlpha=1-t;parcel(c,{...g,t:1},W/2+v[0]*t*190,cy+v[1]*t*240,v[0]*t*.5)}c.globalAlpha=1;parcel(c,cur,W/2,cy)}}}});
