// Takes the pictures on the snack packets from the real games.
//   python3 -m http.server 8123   (from the top folder)   then   node arcade/tools/shots.cjs <folder for PNGs> [game ids]
const{chromium}=require('playwright'),out=process.argv[2],only=process.argv.slice(3);
// id: [what to do first, top of the crop, height of the crop], in the 360-wide units the games use
const S={'sky-school':['g.lesson(4);g.stick(0,.2);A.run(3);const p=g.p;p.x=0;p.z=-520;p.y=46;p.h=0;p.r=-.16;p.g=-.06;A.run(.05)',138,232],
'snow-shift':["g.down({x:180,y:300});g.move({x:176,y:244});A.run(5.500);g.up({x:0,y:0})",150,232],
'clover-acre':["const d=g.data;d.lv=5;while(d.plots.length<20)d.plots.push({});const k=['radish','sunflower','corn','berry','pumpkin','carrot'];d.plots.forEach((q,i)=>Object.assign(q,{c:k[(i*5+(i/5|0))%6],g:1,w:.4}));A.run(1)",42,232],
'pocket-putt':["g.hole=8;const b=g.putt3.b;b.x=150;b.y=370;A.run(.6)",190,232],
'pudding-pile':["for(let i=0;i<14;i++){for(let k=0;k<700;k++){A.run(1/120);const t=g.tower,d=Math.abs(t.cur.x-t.pile.at(-1).x-t.sway(t.pile.length-1));if(d<(i%5===4?16:3)&&d>=(i%5===4?9:0))break}g.down({x:1,y:1})}A.run(.62)",150,232],
'powder-line':["for(let i=0;i<4000;i++){const s=g.s;if(s.p.air&&s.p.at>.42)break;const q=s.gate(s.next);g.steer(Math.max(-1,Math.min(1,(q.x-s.p.x)*.5)));if(s.p.air&&s.p.at>.12)g.trick();A.run(1/60);if(i%14==0)A.redraw()}",228,232],
'top-corner':["g.shoot(3.3,2.05,25,-9);for(let i=0;i<33;i++){A.run(1/60);if(i>25)A.redraw()}",215,340],
'deep-lantern':["g.s.p.z=386;g.s.p.x=g.s.cx(386);g.s.p.y=g.s.cy(386);for(let i=0;i<50;i++){A.run(1/60);Stage.draw(1/60)}",190,340],
'booster-back':["const p=g.s.p;p.y=34;p.x=3;p.vy=-13;p.vx=0;p.legs=1;g.control(true,0);for(let i=0;i<70;i++){A.run(1/60);if(i%4===0||i>60)Stage.draw(1/60)}",122,232],
'ten-down':["g.bowl(.1,7.500,-.002,0);for(let i=0;i<140;i++){A.run(1/60);if(i%9===0||i>130)Stage.draw(1/60)}",96,340],
'moth-light':['A.run(1);for(let i=0;i<5;i++){g.down({x:1,y:1});A.run(.5)}',150,360],'post-haste':['A.run(.6)',200,360],'comet-keeper':['A.run(7)',150,360],'gutter-gecko':['g.down({x:300,y:300});A.run(1.900)',300,360],
'crab-shove':['A.run(1.200)',150,360],'soup-rain':['A.run(3.300)',330,340],dandelion:['g.go(...g.answer);A.run(.8)',110,360],'paint-creep':['',60,360],'penguin-post':['',60,360],'sum-snack':['',216,360],
'echo-frogs':['A.run(1)',200,360],'odd-sock':['for(let i=0;i<9;i++){g.down(g.odd);A.run(.4)}',130,360],'toast-drum':['for(let i=0;i<3200;i++){for(const n of g.list)if(!n.hit&&n.t<=g.t)g.hit(n.l);A.run(1/120)}',290,360],'wobble-goat':['A.run(.4)',170,360],'bun-bounce':['g.setLine({a:{x:90,y:470},b:{x:200,y:520}});for(let i=0;i<600&&!(g.list[0]?.y>330&&g.list[0].x>70);i++)A.run(1/120)',200,360]};
(async()=>{const b=await chromium.launch({args:['--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader']}),p=await b.newPage({viewport:{width:360,height:740},deviceScaleFactor:2});p.on('pageerror',e=>console.log('ERR',e.stack.slice(0,300)));
for(const id of only.length?only:Object.keys(S)){const[js,y,h]=S[id];await p.goto('about:blank');await p.goto('http://localhost:8123/arcade/#'+id);await p.waitForFunction(()=>!Snack.test.loading,null,{timeout:60000});
 await p.evaluate(js=>{const A=Snack.test,g=A.game;document.getElementById('how').hidden=true;(0,eval)('(g,A)=>{'+js+'}')(g,A);A.redraw();const s=document.createElement('style');s.textContent='#card{display:none!important}'+(document.getElementById('gl').hidden?'':'#c{visibility:hidden}');document.head.append(s)},js);await p.waitForTimeout(150);
 await p.screenshot({path:`${out}/${id}.png`,clip:{x:0,y:56+y,width:360,height:h}});console.log(id)}
await b.close()})();
