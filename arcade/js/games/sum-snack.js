// Drag through neighbouring numbers that add up to the order.
Snack.add({id:'sum-snack',name:'Sum Snack',wait:true,kind:'Puzzle',words:'number maths math add path brain',ground:'#0f3327',pack:['#23a06f','#ffe14a'],
 how:'Drag across touching numbers that add up to the order.',
 art:'<g font-family="Russo One,sans-serif" font-size="22" text-anchor="middle" fill="#2b1608"><path d="M30 44 60 74l30 0" stroke="#ffe14a" stroke-width="12" fill="none" stroke-linecap="round" stroke-linejoin="round"/><g fill="#fff"><circle cx="30" cy="44" r="16"/><circle cx="60" cy="74" r="16"/><circle cx="90" cy="74" r="16"/><circle cx="74" cy="38" r="13" opacity=".5"/><circle cx="26" cy="84" r="13" opacity=".5"/></g><text x="30" y="52">4</text><text x="60" y="82">1</text><text x="90" y="82">5</text></g>',
 start(a){const{W,H,rnd}=a,N=5,M=6,s=Math.min(64,(H-190)/M),ox=(W-s*N)/2,oy=H-s*M-Math.max(18,(H-190-s*M)/2),cols=['','#e6b012','#1f5fc9','#c92a34','#6a3aa8','#e0671a','#1c8a50','#7a2436'];
  let g,path=[],order,hint=[],time=60,idle=0,done=0,wrong=0;const at=(x,y)=>g[y*N+x],mk=()=>({n:1+(rnd(done>8?7:5)|0),dy:0});g=Array.from({length:N*M},mk);
  const near=(p,q)=>p!==q&&Math.abs(p%N-q%N)<2&&Math.abs((p/N|0)-(q/N|0))<2,sum=l=>l.reduce((t,i)=>t+g[i].n,0);
  // The order is always the sum of a real path, so it can be filled
  const ask=()=>{const len=Math.min(5,2+(done>2)+(done>9&&rnd()<.6)+(done>18&&rnd()<.5));let l=[rnd(N*M)|0];while(l.length<len){const o=[...g.keys()].filter(i=>near(i,l[l.length-1])&&!l.includes(i));if(!o.length){l=[rnd(N*M)|0];continue}l.push(o[rnd(o.length)|0])}hint=l;order=sum(l);idle=0};ask();
  const cell=p=>{const x=Math.floor((p.x-ox)/s),y=Math.floor((p.y-oy)/s);if(x<0||y<0||x>=N||y>=M||Math.hypot(p.x-ox-(x+.5)*s,p.y-oy-(y+.5)*s)>s*.44)return-1;return y*N+x},pos=i=>[ox+(i%N+.5)*s,oy+((i/N|0)+.5)*s+g[i].dy];
  return{down(p){const i=cell(p);path=i<0?[]:[i];if(i>=0)a.sfx('tap')},
   move(p){const i=cell(p);if(i<0||!path.length)return;if(i===path[path.length-2]){path.pop();a.sfx('tap',.9)}else if(!path.includes(i)&&near(i,path[path.length-1])){path.push(i);a.sfx('tap',1+path.length*.12)}},
   cancel(){path=[]},
   up(){if(path.length>1&&sum(path)===order){const n=path.length,pts=n*n;a.score+=pts;time=Math.min(60,time+n*1.4);done++;for(const i of path){const[x,y]=pos(i);a.burst(x,y,cols[g[i].n],7)}a.say(`+${pts}`,W/2,oy-14,'#ffe14a');a.sfx('great');
     for(let x=0;x<N;x++){const keep=[];for(let y=M-1;y>=0;y--)if(!path.includes(y*N+x))keep.push([at(x,y),y]);for(let y=M-1,k=0;y>=0;y--,k++){let q;if(k<keep.length){q=keep[k][0];q.dy-=(y-keep[k][1])*s}else{q=mk();q.dy=-(M-keep.length)*s}g[y*N+x]=q}}ask()}
    else if(path.length>1){wrong=1;a.sfx('bad')}path=[]},
   update(dt){time-=dt;idle+=dt;wrong=Math.max(0,wrong-dt*3);for(const q of g)q.dy=Math.min(0,q.dy+dt*620);if(time<=0){time=0;path=[];a.sfx('win');a.end({title:'Kitchen closed',sub:`${done} orders filled`})}},
   draw(c){a.back((g,w,h)=>{g.fillStyle='#174a3a';g.fillRect(0,0,w,h);const k=g.createRadialGradient(w/2,h*.6,40,w/2,h*.6,h*.7);k.addColorStop(0,'#2f7f62');k.addColorStop(1,'#0c2a20');g.fillStyle=k;g.fillRect(0,0,w,h)},30);box(c,20,14,W-40,20,10,'#0f4532');box(c,23,17,Math.max(14,(W-46)*time/60),14,7,time<10?'#ff7a5c':'#ffe14a');
    const cy=(34+oy)/2,now=sum(path);c.save();c.translate(W/2+Math.sin(wrong*20)*wrong*8,cy);box(c,-92,-38,184,76,8,'#fff');label(c,'Order',-46,-14,14,'#6b5a50');label(c,order,-46,12,36,'#2b1608');label(c,'You have',44,-14,14,'#6b5a50');label(c,now||'–',44,12,36,now===order?'#1f9a62':now>order?'#e8352e':'#2b1608');c.restore();
    box(c,ox-14,oy-14,s*N+28,s*M+28,18,'#6b3f1f');box(c,ox-8,oy-8,s*N+16,s*M+16,12,'#0d2c21');c.save();box(c,ox-8,oy-8,s*N+16,s*M+16,20);c.clip();
    if(path.length){c.strokeStyle='#ffe14a';c.lineWidth=s*.42;c.lineCap=c.lineJoin='round';c.beginPath();for(const i of path)c.lineTo(...pos(i));c.stroke()}
    g.forEach((q,i)=>{const[x,y]=pos(i),on=path.includes(i),r=s*.4*(on?1.08:1)*(idle>9&&i===hint[0]?1+.07*Math.sin(idle*8):1);dot(c,x,y+3,r,'#0005');dot(c,x,y,r,cols[q.n]);if(on||idle>9&&i===hint[0]){c.strokeStyle='#ffe14a';c.lineWidth=4;c.stroke()}dot(c,x,y,r*.56,'#f4efe2');label(c,q.n,x,y+1,s*.36,'#15181b')});c.restore()}}}});
