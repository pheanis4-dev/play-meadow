// Drop each floor onto the tower. Overhang is sliced off, and a tall tower sways.
Snack.add({id:'pudding-pile',name:'Skyline Stack',wait:true,kind:'Skill',words:'stack tower building crane city skyscraper tap timing',ground:'#1b2338',pack:['#ff6f8c','#fff1c9'],
 how:'Tap to drop the next floor. Line it up or lose the edges.',
 art:'<path d="M14 94h92v8H14z" fill="#fff"/><path d="M26 78h68v16H26z" fill="#8a4a2a"/><path d="M30 62h62v16H30z" fill="#ffe9a8"/><path d="M32 46h54v16H32z" fill="#d9f0b0"/><path d="M38 30h46v16H38z" fill="#c9356a"/><circle cx="62" cy="24" r="7" fill="#e8352e"/>',
 start(a){const{W,H}=a,h=30,base=H-70,cols=['#8a4a2a','#fff0b8','#c9356a','#d6efa6','#f2a24a','#fff','#7a5bd0','#ffd0dc'];let pile=[{x:W/2,w:170,s:0}],cur,cuts=[],cam=0,t=0,run=0,sq=0;
  const sway=k=>pile.length<9?0:Math.sin(t*1.1)*Math.min(16,(pile.length-8)*.9)*(k/Math.max(1,pile.length));
  const next=()=>{const p=pile[pile.length-1];cur={w:p.w,ph:pile.length%2?-Math.PI/2:Math.PI/2,x:0}};next();
  return{after:true,get tower(){return{pile,cur,cuts,cam,t,sq,sway,base,h}},update(dt,dead){t+=dt;sq=Math.max(0,sq-dt*5);cam+=(Math.max(0,(pile.length+5)*h-base+40)-cam)*Math.min(1,dt*5);for(const q of cuts){q.vy+=900*dt;q.y+=q.vy*dt;q.x+=q.vx*dt;q.r+=q.vx*dt*.02}cuts=cuts.filter(q=>q.y<H+200+cam);if(!dead){cur.ph+=dt*(1.7+Math.min(1.9,pile.length*.05));cur.x=W/2+Math.sin(cur.ph)*130}},
   down(){const p=pile[pile.length-1],k=pile.length,px=p.x+sway(k-1),y=base-k*h,dx=cur.x-px;
    if(Math.abs(dx)>=cur.w-3){cuts.push({x:cur.x,y,w:cur.w,k,vx:dx>0?60:-60,vy:0,r:0});a.sfx('bad');a.shake();cur.w=0;a.end({title:'Missed the tower',sub:`${a.score} floor${a.score===1?"":"s"} high`});return}
    sq=1;a.score++;
    if(Math.abs(dx)<6){run++;const w=Math.min(170,p.w+(run>2?8:0));pile.push({x:p.x,w});a.sfx('great',1+Math.min(1,run*.08));a.burst(px,y-cam*-1,'#fff',12);a.say(run>1?`Perfect ×${run}`:'Perfect',W/2,Math.max(70,y+cam-50),'#fff')}
    else{run=0;const w=cur.w-Math.abs(dx),x=p.x+dx/2;pile.push({x,w});cuts.push({x:px+dx/2+Math.sign(dx)*(w+Math.abs(dx))/2,y,w:Math.abs(dx),k,vx:Math.sign(dx)*70,vy:-60,r:0});a.sfx('drop',1+a.score*.01)}next()},
   draw(c){if(a.three)return;c.fillStyle='#ffb3c0';c.fillRect(-9,-9,W+18,H+18);c.fillStyle='#ffa3b4';for(let x=0;x<W;x+=60)c.fillRect(x,-9,30,H+18);
    c.save();c.translate(0,cam);c.fillStyle='#4aa3a0';c.fillRect(-9,base+h+12,W+18,400);c.fillStyle='#fff';c.beginPath();c.ellipse(W/2,base+h+4,128,13,0,0,7);c.fill();c.fillStyle='#d5e6ea';c.beginPath();c.ellipse(W/2,base+h+9,90,9,0,0,Math.PI);c.fill();
    const layer=(x,y,w,k,hh=h)=>{if(w<=0)return;const f=cols[k%cols.length];box(c,x-w/2,y,w,hh,Math.min(8,w/2),f);box(c,x-w/2,y+hh-8,w,8,Math.min(7,w/2),'#0000001c');if(w>16)box(c,x-w/2+6,y+5,Math.max(4,w*.3),4,2,'#ffffff88')};
    pile.forEach((p,k)=>{const y=base-k*h;if(y+cam<-40||y+cam>H+40)return;const s=k===pile.length-1?sq*6:0;layer(p.x+sway(k),y+s,p.w+s,k,h-s)});
    const k=pile.length;layer(cur.x,base-k*h-10,cur.w,k);if(cur.w){dot(c,cur.x,base-k*h-15,7,'#e8352e');c.strokeStyle='#2f7a35';c.lineWidth=2;c.beginPath();c.moveTo(cur.x,base-k*h-21);c.quadraticCurveTo(cur.x+2,base-k*h-30,cur.x+9,base-k*h-32);c.stroke()}
    for(const q of cuts){c.save();c.translate(q.x,q.y+h/2);c.rotate(q.r);layer(0,-h/2,q.w,q.k);c.restore()}c.restore()}}}});
