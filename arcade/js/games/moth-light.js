// Circle a lamp, tap to fly off, get caught by the next lamp before yours burns out.
Snack.add({id:'moth-light',name:'Moth Light',wait:true,kind:'Action',words:'orbit fly night timing',ground:'#1c1440',pack:['#4b2fa8','#ffd84a'],
 how:'Tap to let go. Reach the next lamp before yours burns out.',
 art:'<circle cx="60" cy="72" r="36" fill="#ffd84a" opacity=".25"/><circle cx="60" cy="72" r="24" fill="#ffd84a" opacity=".4"/><path d="M50 60h20l5 26H45z" fill="#fff3b8"/><path d="M47 54h26v7H47zm-4 32h34v6H43z" fill="#241650"/><g transform="translate(92 56) rotate(24)"><path d="M0 0Q-16-16-15 2q3 9 15 3Q12 11 15 2 16-16 0 0" fill="#fff"/><path d="M-1.500-4h3V9h-3z" fill="#e8352e"/></g>',
 start(a){const{W,H,rnd}=a;let lamps=[],cam=0,i=0,ang=2,dir=1,R=44,burn=0,m={x:0,y:0,vx:0,vy:0,fly:false,t:0},trail=[],time=0;
  const stars=Array.from({length:50},()=>[rnd(W),rnd(H),rnd(.6,1.8)]);
  const put=()=>{const n=lamps.length,p=lamps[n-1];lamps.push(p?{x:Math.max(66,Math.min(W-66,p.x+rnd(-150,150))),y:p.y-rnd(135,150+Math.min(40,n*2)),r:Math.max(33,56-n*.7)}:{x:W/2,y:H*.68,r:56})};
  for(let k=0;k<8;k++)put();
  const life=()=>Math.max(2.6,7-i*.12);
  return{get m(){return m},get next(){return lamps[i+1]},get spin(){return[ang,dir]},update(dt){time+=dt;const l=lamps[i];
    if(!m.fly){burn+=dt;ang+=dir*(2.5+Math.min(1.8,i*.05))*dt;R+=((l.r-10)-R)*dt*6;m.x=l.x+Math.cos(ang)*R;m.y=l.y+Math.sin(ang)*R;if(burn>life()){l.out=true;a.sfx('bad');a.shake();a.burst(m.x,m.y,'#9d8cff',16);a.end({title:'Lights out',sub:`${a.score} lamps reached`})}}
    else{m.x+=m.vx*dt;m.y+=m.vy*dt;m.t+=dt;if(m.x<8&&m.vx<0||m.x>W-8&&m.vx>0){m.vx*=-1;a.sfx('hit')}
     for(let k=Math.max(0,i-1);k<lamps.length;k++){const q=lamps[k];if(k===i&&m.t<.5)continue;const dx=m.x-q.x,dy=m.y-q.y;if(Math.hypot(dx,dy)<q.r){const got=k-i;ang=Math.atan2(dy,dx);R=Math.hypot(dx,dy);dir=dx*m.vy-dy*m.vx>=0?1:-1;m.fly=false;if(got!==0)burn=0;if(got>0){a.score+=got;a.burst(q.x,q.y,'#ffd84a',14);a.sfx('good',1+Math.min(.8,i*.02));if(got>1)a.say(`Skipped ${got-1}!`,q.x,q.y-50,'#ffd84a')}i=k;while(lamps.length<i+8)put();break}}
     if(m.fly&&(m.y>cam+H+20||m.y<cam-60||m.t>3)){a.sfx('bad');a.shake();a.end({title:'Into the dark',sub:`${a.score} lamps reached`,delay:.35})}}
    cam+=(lamps[i].y-H*.68-cam)*Math.min(1,dt*4);trail.push([m.x,m.y]);if(trail.length>36)trail.shift()},
   down(){if(m.fly)return;const s=430;m.fly=true;m.t=0;m.vx=-Math.sin(ang)*dir*s;m.vy=Math.cos(ang)*dir*s;a.sfx('whoosh')},
   draw(c){a.back((g,w,h)=>{{const k=g.createLinearGradient(0,0,0,h);k.addColorStop(0,'#070a1c');k.addColorStop(0.55,'#141a3a');k.addColorStop(1,'#27305a');g.fillStyle=k;g.fillRect(0,0,w,h);}const m=g.createRadialGradient(w*.76,h*.17,20,w*.76,h*.17,150);m.addColorStop(0,'#cfd8ff55');m.addColorStop(1,'#cfd8ff00');g.fillStyle=m;g.fillRect(0,0,w,h);dot(g,w*.76,h*.17,27,'#dfe3f2');for(const[x,y,r]of[[-8,-5,6],[7,6,8],[9,-9,4],[-5,10,4]])dot(g,w*.76+x,h*.17+y,r,'#b9c0d8aa');const r=seeded(4);for(const[f,y0,s,n]of[['#1b2348',.5,1,15],['#111733',.64,1.500,11],['#080b1c',.82,2.300,8]])for(let i=0;i<n;i++){const x=(i+r()*.7)*w/(n-1)-10,b=h*(y0+.12)+r()*30,t=(110+r()*70)*s;g.fillStyle=f;for(let q=0;q<6;q++){const y=b-t*(q/6),d=(26-q*3.800)*s;g.beginPath();g.moveTo(x-d,y);g.quadraticCurveTo(x-d*.3,y-t*.1,x,y-t*.32);g.quadraticCurveTo(x+d*.3,y-t*.1,x+d,y);g.fill()}g.fillRect(x-60,b-2,120,h)}g.fillStyle='#080b1c';g.fillRect(0,h*.9,w,h)});for(const[x,y,r]of stars)dot(c,x,((y-cam*.3)%H+H)%H,r,'#c9d2ffaa');
    c.save();c.translate(0,-cam);
    lamps.forEach((l,k)=>{if(l.y>cam+H+80||l.y<cam-80)return;const on=k===i&&!m.fly?1-burn/life():k<i?.15:1;
     glow(c,l.x,l.y,l.r*2.500,'#ffb54a',.75*on+.05);glow(c,l.x,l.y,l.r*.9,'#fff0c0',on);c.strokeStyle=`rgba(255,214,130,${.25+.3*on})`;c.lineWidth=1.500;c.setLineDash([3,6]);c.beginPath();c.arc(l.x,l.y,l.r,0,7);c.stroke();c.setLineDash([]);
     if(k===i&&!l.out){c.lineWidth=4;c.strokeStyle=on<.3?'#ff6a4d':'#ffd84a';c.beginPath();c.arc(l.x,l.y,l.r+14,-Math.PI/2,-Math.PI/2+Math.PI*2*Math.max(0,1-burn/life()));c.stroke()}
     c.fillStyle=on>.2?'#ffe9a8':'#39406a';c.beginPath();c.moveTo(l.x-8,l.y-11);c.lineTo(l.x+8,l.y-11);c.lineTo(l.x+11,l.y+10);c.lineTo(l.x-11,l.y+10);c.fill();box(c,l.x-11,l.y-15,22,5,2,'#0d0826');box(c,l.x-14,l.y+10,28,5,2,'#0d0826')});
    trail.forEach(([x,y],k)=>dot(c,x,y,k/12,`rgba(255,255,255,${k/110})`));
    const f=.45+.55*Math.abs(Math.sin(time*16));c.translate(m.x,m.y);c.rotate(m.fly?Math.atan2(m.vy,m.vx)+Math.PI/2:ang+(dir>0?Math.PI:0));c.fillStyle='#e6d2b0';for(const s of[-1,1]){c.beginPath();c.ellipse(s*8*f,-2,9*f,8,s*.5,0,7);c.fill();c.fillStyle='#a8743f';c.beginPath();c.ellipse(s*6*f,5,6*f,5,0,0,7);c.fill();c.fillStyle='#e6d2b0'}box(c,-2.5,-8,5,17,2.5,'#8a5a3a');c.restore()}}}});
