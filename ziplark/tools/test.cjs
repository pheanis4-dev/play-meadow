// Plays all ten calls in a headless browser with a simple player, to check each can be finished.
//   python3 -m http.server 8123        (from the top folder)
//   node ziplark/tools/test.cjs [call number]
const{chromium}=require('playwright'),only=+process.argv[2]||0;
(async()=>{const b=await chromium.launch({args:['--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader']}),p=await(await b.newContext({viewport:{width:800,height:400},serviceWorkers:'block'})).newPage();let bad=0;const ok=(v,m)=>{console.log(v?'ok  ':'FAIL',m);if(!v)bad++};p.on('pageerror',e=>ok(false,e.stack.slice(0,500)));
 await p.goto('http://localhost:8123/ziplark/?quick');await p.waitForFunction(()=>window.Zip?.mode==='menu',null,{timeout:120000});await p.click('#bPlay');
 for(let n=1;n<=10;n++){if(only&&n!==only)continue;const r=await p.evaluate(n=>{const Z=Zip,h=Z.hero,I=Z.inp,m=Z.LIST[n-1];let last='',tries=0,t=0,stuck=0,px=0,pz=0,note='';
  const play=()=>{Z.begin(m,true);t=0;while(Z.run&&t<300){t+=1/60;const g=Z.goal,c=Z.car,f=Math.round(t*60),s=Z.run.s,q=c||h.p;last=`${Z.run.i}/${Z.run.k} ${Object.values(h.p).map(v=>v.toFixed(0))} ${h.mode} for ${g?.map(v=>v.toFixed(0))}`;I.sx=I.sy=0;if(g){const a=Math.atan2(g[0]-q.x,g[2]-q.z),d=Math.hypot(g[0]-q.x,g[2]-q.z);
     if(c){const e=Math.atan2(Math.sin(a-c.h),Math.cos(a-c.h));I.sx=Math.max(-1,Math.min(1,-e*2.5));I.gas=Math.abs(c.v)<(Math.abs(e)>.5?8:22);I.brake=Math.abs(c.v)>(Math.abs(e)>.5?10:25);if(f%60===0){if(Math.hypot(c.x-px,c.z-pz)<1.5)stuck=70;px=c.x;pz=c.z}if(stuck-->0){I.gas=false;I.brake=true;I.sx*=-1}}
     else{Z.set({yaw:a,hold:1});I.sy=d>1.5?-1:0;if(s.do==='car'){if(d<4.5)Z.press.car()}else if(s.do==='fight'){I.rope=d>24&&(f%200<170);if(d<(h.mode==='ground'?11:17)&&f%14===0)Z.press.punch();if(f%40===0&&g[1]-h.p.y>5&&d<16)Z.press.jump();if(Z.foes.alive.some(o=>o.s==='wind'&&o.t<.3&&Math.hypot(o.p.x-q.x,o.p.z-q.z)<9))o=0,Z.foes.alive.some(o=>o.kind==='boss')?Z.press.jump():Z.press.dash();if(f%50===0)Z.press.gust()}
      else{const up=g[1]-h.p.y;if(h.mode==='wall'){I.rope=false;I.sy=-1}else I.rope=s.do==='rings'?h.p.y<g[1]+2:d>20;if(h.mode==='ground'&&up>4&&f%30===0)Z.press.jump()}}}
    Z.tick(1/60)}return !Z.run&&Z.mode==='play'};var o;
  while(tries++<4){if(play())return{ok:true,tries,t,hp:Z.hp};note+=` ${Z.mode}@${t.toFixed(0)}s, last ${last}`+(Z.run?` step ${Z.run.i} k${Z.run.k} at ${Object.values(h.p).map(v=>v.toFixed(0))} ${h.mode}`:'');if(Z.mode!=='play')document.getElementById('xF')?.click()}return{ok:false,tries,note}},n);
  ok(r.ok,`call ${n}: ${r.ok?`done in ${r.t.toFixed(0)} s, try ${r.tries}, health ${r.hp}`:r.note}`)}
 const s=await p.evaluate(()=>JSON.parse(localStorage.ziplark));if(!only)ok(s.done.length===10,`saved ${s.done.length} calls and ${s.coins} marigolds`);
 console.log(bad?bad+' failed':'All good');await b.close();process.exit(bad?1:0)})();
