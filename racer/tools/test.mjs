// Headless checks of the driving and the race rules:  node racer/tools/test.mjs
import {buildTrack,COURSES} from '../js/track.js';import {Race,autopilot} from '../js/race.js';import {Car} from '../js/car.js';
// one course per run, so they can be tested side by side:  node test.mjs pine
const T=buildTrack(COURSES.find(c=>c.id===(process.argv[2]||'meadow'))),dt=1/120;let bad=0;const ok=(c,m)=>{console.log(c?'ok  ':'FAIL',m);if(!c)bad++};
const kmax=Math.max(...T.k.map(Math.abs));console.log(T.course.name,'lap',T.L.toFixed(0),'m, tightest radius',(1/kmax).toFixed(0),'m, climb',(Math.max(...T.y)-Math.min(...T.y)).toFixed(1),'m');
let gap=1e9;for(let i=0;i<T.N;i+=3)for(let j=i+90;j<T.N-90+i&&j<T.N;j+=3)gap=Math.min(gap,Math.hypot(T.x[i]-T.x[j],T.z[i]-T.z[j]));ok(gap>62,'road never comes near itself: '+gap.toFixed(0)+' m');
{const c=new Car(T);c.reset(0,0);let t=0,t100=0,v=0;while(t<30){const a=autopilot(T,c,3);c.step(dt,{steer:a.steer,gas:1,brake:0});t+=dt;if(!t100&&c.vx>27.8)t100=t;if(c.loc.s>420)break}ok(t100>2.4&&t100<4.5,'0-100 km/h '+t100.toFixed(2)+' s; '+(c.vx*3.6|0)+' km/h after 420 m');
 c.reset(60,0);c.vx=30;c.gear=3;let d=0;while(c.vx>27.8&&d<500){c.step(dt,{steer:0,gas:0,brake:1});d+=c.vx*dt}let d2=0;while(c.vx>.5&&d2<500){c.step(dt,{steer:0,gas:0,brake:1});d2+=c.vx*dt}ok(d2>22&&d2<42,'100-0 braking '+d2.toFixed(1)+' m')}
const drive={ // pretend players
 perfect:(r)=>autopilot(T,r.me,.95),
 gasOnly:()=>({steer:0,gas:1,brake:0}),
 kid:(r)=>{const a=autopilot(T,r.me,1.02);return{steer:Math.max(-1,Math.min(1,a.steer*1.25+.35*Math.sin(r.time*2.1))),gas:a.target<r.me.vx-6?0:1,brake:a.target<r.me.vx-6?1:0}},
 clumsy:(r)=>{const m=r.me,a=autopilot(T,m,1),q=(m.q??=[]);q.push(a.steer);const old=q.length>36?q.shift():0;return{steer:Math.max(-1,Math.min(1,Math.abs(old)<.12?0:old*1.5+.3*Math.sin(r.time*1.3))),gas:1,brake:0}},
 idle:()=>({steer:0,gas:0,brake:0})};
for(const[lv,who,secs]of[['rookie','kid',400],['rookie','gasOnly',400],['rookie','clumsy',400],['racer','perfect',400],['pro','perfect',400],['racer','kid',400],['pro','idle',330]]){
 const r=new Race(T,{level:lv,laps:3});r.go();let resc=0,offs=0,n=0,nan=false;
 while(r.time<secs&&!r.cars.every(c=>c.done)){r.step(dt,drive[who](r));n++;resc+=r.events.filter(e=>e.type==='rescue').length;r.events.length=0;for(const c of r.cars){if(!isFinite(c.x+c.vx+c.r))nan=true;if(Math.abs(c.loc.lat)>7.6&&!c.me)offs++}if(nan)break}
 console.log(lv,who,'| you P'+r.me.pos,'lap',r.me.lap,'best',r.me.best?.toFixed(1),'finish',r.me.done?.toFixed(1),'rescues',resc,'| rivals best',r.cars.slice(1).map(c=>c.best?.toFixed(1)).join(' '),'finish',r.cars.slice(1).map(c=>c.done?.toFixed(0)).join(' '),'off%',(offs/n/5*100).toFixed(2));
 ok(!nan,'numbers stay sane');ok(r.cars.slice(1).every(c=>c.done),'all rivals finish')}
process.exit(bad?1:0)
