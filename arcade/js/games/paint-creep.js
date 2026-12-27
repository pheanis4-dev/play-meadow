// Spread paint from the corner until one colour covers the floor.
Snack.add({id:'paint-creep',name:'Paint Creep',kind:'Puzzle',level:true,unit:'Level',words:'colour color flood fill floor brain',ground:'#33302e',pack:['#f4ede2','#ff7a3d'],
 how:'Pick a colour. Your puddle in the corner spreads into it.',
 art:'<path d="M0 20h120v90H0z" fill="#2f86e0"/><path d="M0 20h66q12 14-4 22t8 20-20 16-14 20-36 12z" fill="#ff4f6d"/><path d="M120 60q-30-4-28 18t-26 32h54z" fill="#ffd02e"/><circle cx="22" cy="58" r="5" fill="#2b1608"/><circle cx="42" cy="58" r="5" fill="#2b1608"/><path d="M24 70q8 8 16 0" stroke="#2b1608" stroke-width="4" fill="none" stroke-linecap="round"/>',
 start(a){const{W,H}=a,lv=a.level,R=seeded(lv*7919),N=Math.min(12,6+(lv/3|0)),K=Math.min(6,4+(lv>4)+(lv>14)),C=['#d4283f','#1f6fd0','#f0b414','#1f9a62','#7a45d0','#ef7a1a'];
  const s=Math.min(328/N,(H-210)/N),ox=(W-s*N)/2,oy=74,nb=i=>[i%N?i-1:-1,i%N<N-1?i+1:-1,i-N,i+N].filter(j=>j>=0&&j<N*N);
  let g,moves,used=0,own,pulse=new Map(),t=0;
  const pool=b=>{const seen=new Set([0]),q=[0];for(const i of q)for(const j of nb(i))if(!seen.has(j)&&b[j]===b[0]){seen.add(j);q.push(j)}return seen},
   fill=(b,k)=>{const o=pool(b),n=[...b];for(const i of o)n[i]=k;return n},
   done=b=>b.every(v=>v<0||v===b[0]);
  const stones=lv<4?0:Math.min(N,2+(lv/3|0));
  do{g=Array.from({length:N*N},()=>R()*K|0);for(let k=0;k<stones;k++)g[1+(R()*(N*N-1)|0)]=-1}while(pool(g.map(v=>v<0?-1:0)).size!==g.filter(v=>v>=0).length||done(g));
  // A simple player that always takes the colour gaining most sets the limit, so every level can be done
  let b=g,n=0;while(!done(b)){let best=0,pick=0;for(let k=0;k<K;k++)if(k!==b[0]){const z=pool(fill(b,k)).size;if(z>best){best=z;pick=k}}b=fill(b,pick);n++}
  moves=n+(lv<4?3:lv<10?2:lv<20?1:0);own=pool(g);
  const bw=Math.min(54,(W-24)/K-6),by=oy+s*N+(H-oy-s*N)/2-8,bx=k=>W/2+(k-(K-1)/2)*(bw+6);
  const mark=(c,k,x,y,r)=>{c.strokeStyle='#0000003d';c.fillStyle='#0000003d';c.lineWidth=r*.3;c.lineCap='round';c.beginPath();if(k===0)c.arc(x,y,r*.5,0,7);else if(k===1){c.moveTo(x-r*.5,y);c.lineTo(x+r*.5,y)}else if(k===2){c.moveTo(x,y-r*.5);c.lineTo(x,y+r*.5)}else if(k===3){c.moveTo(x-r*.4,y-r*.4);c.lineTo(x+r*.4,y+r*.4);c.moveTo(x+r*.4,y-r*.4);c.lineTo(x-r*.4,y+r*.4)}else if(k===4){c.moveTo(x,y-r*.5);c.lineTo(x+r*.5,y+r*.4);c.lineTo(x-r*.5,y+r*.4);c.closePath()}else c.rect(x-r*.4,y-r*.4,r*.8,r*.8);c.stroke()};
  const pick=k=>{if(k<0||k===g[0])return;const old=own;g=fill(g,k);own=pool(g);for(const i of own)if(!old.has(i))pulse.set(i,t);used++;a.sfx('pop',.7+own.size/g.length);
   if(done(g)){a.score=lv;a.level=lv+1;a.sfx('win');for(let i=0;i<6;i++)a.burst(ox+a.rnd(s*N),oy+a.rnd(s*N),C[i],12);a.end({title:'All covered',sub:`Level ${lv} done with ${moves-used} to spare`,again:'Next level'})}
   else if(used>=moves){a.sfx('bad');a.shake();a.end({title:'Out of paint',sub:`${g.filter(v=>v>=0).length-own.size} tiles left`,again:'Try again',record:false})}};
  return{colours:K,pick,down(p){if(p.y>by-bw/2-12){for(let k=0;k<K;k++)if(Math.abs(p.x-bx(k))<bw/2+3)pick(k)}else{const x=Math.floor((p.x-ox)/s),y=Math.floor((p.y-oy)/s);if(x>=0&&y>=0&&x<N&&y<N)pick(g[y*N+x])}},
   update(dt){t+=dt},
   draw(c){a.back((g,w,h)=>{g.fillStyle='#24282e';g.fillRect(0,0,w,h);const r=seeded(3);for(let i=0;i<60;i++){const x=r()*w,y=r()*h,s=2+r()*16;g.fillStyle=C[i%6]+(i%3?'30':'50');g.beginPath();g.arc(x,y,s,0,7);g.fill();for(let q=0;q<5;q++){g.beginPath();g.arc(x+(r()-.5)*s*5,y+(r()-.5)*s*5,s*.18,0,7);g.fill()}}});const left=moves-used;label(c,left===1?'1 move left':`${left} moves left`,W/2,38,26,left<3?'#ff8f6b':'#fff');box(c,ox-7,oy-7,s*N+14,s*N+14,12,'#1d1b1a');
    g.forEach((v,i)=>{const x=ox+i%N*s,y=oy+(i/N|0)*s;if(v<0){box(c,x+2,y+2,s-4,s-4,s*.3,'#77706b');box(c,x+s*.2,y+s*.18,s*.4,s*.16,s*.08,'#a29a94');return}const p=pulse.has(i)?Math.max(0,1-(t-pulse.get(i))*4):0;if(own.has(i)){c.fillStyle=C[v];c.fillRect(x-.3,y-.3,s+.6,s+.6);c.fillStyle='#ffffff1c';c.beginPath();c.ellipse(x+s*.4,y+s*.35,s*.3,s*.16,-.5,0,7);c.fill()}else box(c,x+.6,y+.6,s-1.200,s-1.200,s*.14,C[v]);if(p){c.globalAlpha=p;box(c,x,y,s,s,0,'#fff');c.globalAlpha=1}if(!own.has(i))mark(c,v,x+s/2,y+s/2,s*.42)});
    {const x=ox+s/2,y=oy+s/2;c.strokeStyle='#ffffffcc';c.lineWidth=3;c.beginPath();c.arc(x,y,s*(.24+.05*Math.sin(t*4)),0,7);c.stroke()}
    for(let k=0;k<K;k++){const on=k===g[0];box(c,bx(k)-bw/2,by-bw/2+4,bw,bw,bw/2,'#0006');box(c,bx(k)-bw/2,by-bw/2+(on?4:0),bw,bw,bw/2,C[k]);mark(c,k,bx(k),by+(on?4:0),bw*.4);if(on){c.lineWidth=4;c.strokeStyle='#fff';c.beginPath();c.arc(bx(k),by+4,bw/2,0,7);c.stroke()}}}}}});
