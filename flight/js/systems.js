// The parts of the plane behind the panel: battery, fuel, engine start, mixture, landing guidance and autopilot.
// No graphics. step() runs once a frame, before the flight model.
import {clamp,lerp} from './terrain.js';
import {turnTo,rollTo,pathTo} from './autopilot.js';
const G=9.81,FT=3.281;
// fuel in kg, burn in kg a second flat out. The jet with a burner drinks far more with it lit
const TANK={wren:[144,.0125],jester:[100,.02],kestrel:[290,.11],meridian:[8000,2],talon:[2800,.95,3.4],heron:[0,0]};
export class Systems{
 constructor(P,{cold=false}={}){const d=P.def;this.P=P;this.kind=d.engine==='prop'?'piston':d.engine;const[cap,burn,ab]=TANK[d.id];Object.assign(this,{cap,burn,ab,fuel:cap*.75,full:cap*.75,msgs:[],broken:P.failed,bat:!cold,fuelOn:!cold,mags:!cold,mix:cold?0:1,run:!cold&&!P.failed&&d.engine!=='none',crank:0});P.park=cold;P.sys=this;
  this.hasAP=['wren','meridian','talon'].includes(d.id);this.hasMix=this.kind==='piston';this.hasILS=this.hasAP;this.auto=this.kind==='jet'&&this.hasAP;
  this.ap={on:false,app:false,hdg:Math.round(P.heading*57.2958)%360,alt:Math.round((P.p.y+P.land.elev)*FT/100)*100,spd:Math.round(d.cruise*1.944/5)*5,caught:false};if(P.ground)this.ap.alt=Math.ceil((P.land.rw.y+P.land.elev)*FT/500)*500+1500;this.nav={ok:false,loc:0,gs:0,dme:0};this.sync()}
 say(t){this.msgs.push(t)}
 sync(){const P=this.P;if(this.kind!=='none')P.failed=!this.run;P.crank=this.crank>0?1:0}
 // best mixture gets leaner as the air thins
 get best(){return clamp(this.P.rho(this.P.p.y)/1.225*.92+.02,.3,.95)}
 why(){if(this.broken)return'The engine has failed';if(this.fuel<=0)return'Out of fuel';if(!this.fuelOn)return'No fuel: turn the fuel on';if(this.hasMix&&this.mix<.15)return'Mixture is cut off: push it to rich';return''}
 start(){if(this.run||this.kind==='none')return;if(!this.bat){this.say('Nothing happens: the battery is off');return}this.mags=true;if(!this.crank)this.crank=.001}
 stop(t){if(this.run){this.run=false;this.sync();this.say(t)}}
 // everything needed to get going, for one key
 autoStart(){if(this.kind==='none'){this.bat=true;return}if(this.run){this.mags=this.fuelOn=false;this.stop('Engine shut down');return}this.bat=this.fuelOn=true;this.mix=1;if(this.P.ground)this.P.throttle=Math.min(this.P.throttle,.1);this.start()}
 do(a){const P=this.P;if(a==='bat'){this.bat=!this.bat;if(!this.bat)this.ap.on=false}else if(a==='fuel')this.fuelOn=!this.fuelOn;else if(a==='start'){if(this.run&&this.kind==='piston'){this.mags=false;this.stop('Engine shut down')}else if(!this.run)this.start()}else if(a==='mags'){this.mags=!this.mags;if(!this.mags)this.stop('Magnetos off')}else if(a==='rich')this.mix=1;else if(a==='park'){P.park=!P.park;this.say(P.park?'Parking brake set':'Parking brake off')}else if(a==='auto')this.autoStart();else if(a==='ap')this.setAP(!this.ap.on);else if(a==='app'){if(!this.hasILS)return;this.ap.app=!this.ap.app;this.ap.caught=false;this.say(this.ap.app?'Approach mode: follows the landing beam':'Approach mode off')}}
 setAP(on){const P=this.P,A=this.ap;if(!this.hasAP){this.say('This plane has no autopilot');return}if(on&&(P.ground||!this.bat)){this.say(P.ground?'Autopilot needs to be in the air':'The battery is off');return}A.on=on;A.caught=false;if(on){this.throttleHold=this.auto;if(!this.touched){A.hdg=Math.round(P.heading*57.2958)%360;A.alt=Math.round((P.p.y+P.land.elev)*FT/100)*100;A.spd=Math.round(P.ias*1.944)}}this.off=!on;this.say(on?'Autopilot on':'Autopilot off. You have control')}
 turn(k,d){const A=this.ap,P=this.P;if(k==='thr'){P.throttle=clamp(P.throttle+d*.006,0,1);this.throttleHold=false}else if(k==='mix')this.mix=clamp(this.mix+d*.006,0,1);else if(k==='wheel')P.trim=clamp(P.trim-d*.0006,-.1,P.def.stall*.8);else{this.touched=true;if(k==='hdg')A.hdg=(A.hdg+d*.4+360)%360;else if(k==='alt')A.alt=clamp(A.alt+d*20,0,45000);else if(k==='spd')A.spd=clamp(A.spd+d*.4,40,700)}}
 step(dt){const P=this.P,d=P.def,real=P.real&&!P.assist;
  if(!real){if(!this.broken&&this.kind!=='none'&&!this.run){this.run=this.bat=this.fuelOn=this.mags=true;this.mix=1;P.park=false}P.power=1;P.mass=d.mass}
  else{if(this.crank){this.crank+=dt;const need=this.kind==='jet'?6:1.7;if(!this.bat)this.crank=0;else if(this.crank>need){const w=this.why();if(w){if(this.crank>need+1.5){this.say(w);this.crank=0}}else{this.crank=0;this.run=true;P.rpm=0;this.say('Engine running')}}}
   const w=this.run?this.why():'';if(w)this.stop(w.split(':')[0]);
   if(this.run){const ab=this.ab&&P.rpm>.9;this.fuel=Math.max(0,this.fuel-dt*(ab?this.ab:this.burn*(.1+.9*P.rpm**1.3)*(this.hasMix?.55+.5*this.mix:1)))}
   P.power=this.hasMix?clamp(1-1.6*(this.mix-this.best)**2-(this.mix<.5?(.5-this.mix)*1.2:0),0,1):1;P.mass=d.mass-(this.full-this.fuel)}
  this.sync();this.beam();if(this.ap.on)this.fly(dt)}
 // the landing beam for runway 36: sideways error, height error and distance to run
 beam(){const P=this.P,r=P.land.rw,N=this.nav,aim=r.z+r.len/2-330,far=r.z-r.len/2-200,dz=P.p.z-aim,dx=P.p.x-r.x,L=Math.atan2(dx,P.p.z-far)*57.2958;N.dme=Math.hypot(dx,dz)/1852;N.ok=this.hasILS&&this.bat&&P.p.z>far&&Math.abs(L)<35&&N.dme<12;N.loc=L;N.gsOk=N.ok&&dz>50;N.gs=N.gsOk?Math.atan2(P.p.y-P.def.gear.h-r.y,Math.hypot(dx,dz))*57.2958-3:0;N.x=dx;N.h=P.p.y-P.def.gear.h-r.y}
 // ---- the autopilot moves the same controls the pilot has
 fly(dt){const P=this.P,A=this.ap,N=this.nav,V=Math.max(P.speed,20),s=P.stick;if(P.dead||P.ground||!this.bat){A.on=false;this.off=true;return}if(P.stalled>.4||this.hand>.55){A.on=false;this.off=true;this.say('Autopilot off. You have control');return}
  let hd=A.hdg/57.2958,want;const altErr=A.alt/FT-P.land.elev-P.p.y;want=clamp(altErr*.012*(60/V)**.5,-.09,P.def.gMax<3?.09:.12);
  if(A.app&&N.ok&&Math.abs(N.x)<Math.max(1500,V*14)){const X=clamp(-N.x*.0022*(45/V)**.4,-.6,.6);hd=X;if(!A.caught&&N.gsOk&&N.gs>-.15&&Math.abs(N.loc)<4)A.caught=true;if(A.caught)want=clamp(-.0524-N.gs*.045,-.11,0);if(A.caught&&N.h<45){A.on=A.app=false;this.off=true;this.say('Autopilot off. Land it yourself');return}}
  const track=Math.atan2(P.v.x,-P.v.z),lim=P.def.gMax<3?.45:.5,bank=clamp(turnTo(hd,track)*1.5,-lim,lim);s.roll=rollTo(P,bank)*(P.assist?1:.7);
  if(P.assist)s.pitch=pathTo(P,want);else{s.pitch=0;P.trim=this.alphaFor(want,dt);s.yaw=clamp(P.beta*3-P.rtrim,-.6,.6)}
  if(this.auto&&this.throttleHold){const e=A.spd/1.944-P.ias;this.i=clamp((this.i??P.throttle)+e*dt*.012,0,1);P.throttle=clamp(this.i+e*.06,0,P.def.burner?.89:1)}else this.i=undefined}
 // trim that bends the path to a climb angle
 alphaFor(want,dt,k=1.1){const P=this.P,d=P.def,q=.5*P.rho(P.p.y)*Math.max(P.speed,15)**2*d.S,g=Math.atan2(P.v.y,Math.hypot(P.v.x,P.v.z)),n=Math.cos(g)/Math.max(Math.cos(P.bank),.5)+clamp((want-g)*P.speed*.1*k,-.5,.5),damp=(d.engine==='jet'?20:16)*P.w[0]*d.c/(2*Math.max(P.speed,15))/.95,a=clamp((n*P.mass*G/q-d.CL0-P.lerpT(d.flap,P.flapPos))/d.CLa+damp-clamp(P.w[0]-(n-Math.cos(P.bank))*G/P.speed,-.1,.1)*.35,-.1,d.stall*.82);return P.trim+clamp(a-P.trim,-dt*.2,dt*.2)}
}
// ---- checklists: each line knows when it is done, and can do itself
const c=(t,ok,act)=>({t,ok,act});
export function checklists(S){const P=S.P,d=P.def,jet=S.kind==='jet',gl=S.kind==='none',L=[];const flapN=d.flap.length>1&&!d.airbrake,kt=v=>Math.round(v*1.944)+' knots';
 if(!gl){L.push({n:'Start the engine',when:()=>P.ground&&!S.run,i:[c('Parking brake: set',()=>P.park,'park'),c('Battery: on',()=>S.bat,'bat'),c(jet?'Fuel pumps: on':'Fuel: on',()=>S.fuelOn,'fuel'),...(S.hasMix?[c('Mixture: rich',()=>S.mix>.85||S.run,'rich')]:[]),c('Power: nearly closed',()=>P.throttle<.2,'idle'),c('Starter',()=>S.run||S.crank>0,'start')]});
  L.push({n:'Before take-off',when:()=>P.ground&&S.run&&!S.flown,i:[...(flapN?[c('Flaps: first notch',()=>P.flap>=1,'flap1')]:[]),c('Trim: set for take-off',()=>Math.abs(P.trim-S.toTrim())<.03,'trimTO'),c('Controls: free and correct',()=>S.freed,null),c('Parking brake: off',()=>!P.park,'park')]});
  L.push({n:'After take-off',when:()=>!P.ground&&S.phase==='climb',i:[c('Climbing',()=>P.vs>1),...(d.fixed?[]:[c('Gear: up',()=>!P.gearDown,'gear')]),...(flapN?[c('Flaps: up',()=>P.flap===0,'flapsUp')]:[]),c('Trim: until the stick feels light',()=>Math.abs(P.stick.pitch)<.05)]})}
 L.push({n:'Cruise',when:()=>!P.ground&&S.phase==='cruise',i:gl?[c('Speed near '+kt(d.cruise),()=>Math.abs(P.ias-d.cruise)<6),c('Air brakes: in',()=>P.flap===0,'flapsUp')]:[...(S.hasMix?[c('Mixture: lean for this height',()=>Math.abs(S.mix-S.best)<.1,'lean')]:[]),...(d.fixed?[]:[c('Gear: up',()=>!P.gearDown,'gear')]),c('Fuel: enough to get home',()=>S.fuel>S.cap*.12),c('Trimmed',()=>S.ap.on||Math.abs(P.stick.pitch)<.05)]});
 L.push({n:'Landing',when:()=>!P.ground&&S.phase==='land',i:[...(S.hasMix?[c('Mixture: rich',()=>S.mix>.85,'rich')]:[]),...(d.fixed?[]:[c('Gear: down',()=>P.gearPos>.98,'gearDown')]),...(flapN?[c('Flaps: full, below '+kt(P.vfe),()=>P.flap===d.flap.length-1,'flapNext')]:[]),c('Speed: '+kt(d.app),()=>Math.abs(P.ias-d.app)<d.app*.12),c('Two white lamps, two red',()=>P.land.rw&&Math.abs(S.slope())<.4)]});
 L.push({n:gl?'After landing':'Shut down',when:()=>P.ground&&(gl||S.run&&S.flown),i:gl?[c('Stopped',()=>P.speed<1),c('Battery: off',()=>!S.bat,'bat')]:[c('Stopped',()=>Math.hypot(P.v.x,P.v.z)<.5),c('Parking brake: set',()=>P.park,'park'),...(flapN?[c('Flaps: up',()=>P.flap===0,'flapsUp')]:[]),c(jet?'Fuel pumps: off':'Mixture: cut off',()=>!S.run,jet?'fuel':'cut')]});
 return L}
Object.assign(Systems.prototype,{
 toTrim(){const P=this.P;return clamp(P.trimAlpha(P.def.vr*1.45),0,.12)},
 slope(){const P=this.P,r=P.land.rw,dz=P.p.z-(r.z+r.len/2-330);return dz>50?Math.atan2(P.p.y-r.y,dz)*57.3-3:9},
 // where in the flight we are, so the right list is showing
 track(dt){const P=this.P,d=P.def,h=P.p.y-P.land.rw.y,near=Math.hypot(P.p.x-P.land.rw.x,P.p.z-P.land.rw.z);if(Math.abs(P.stick.roll)>.7)this.f1=1;if(Math.abs(P.stick.pitch)>.7)this.f2=1;this.freed=this.f1&&this.f2;if(!P.ground&&P.air>4&&h>15)this.flown=true;if(P.ground){this.phase='ground';this.high=0;return}this.high=Math.max(this.high||0,h);if(this.phase==='ground'||!this.phase)this.phase=this.t0?'climb':h>200?'cruise':'climb';this.t0=1;if(this.phase==='climb'&&h>280)this.phase='cruise';if(this.phase!=='land'&&near<9000&&h<this.high-60&&h<420&&P.vs<1&&P.ias<d.app*2.3)this.phase='land';if(this.phase==='land'&&(P.vs>3&&P.throttle>.8))this.phase='climb'},
 item(a){const P=this.P;if(a==='idle')P.throttle=.08;else if(a==='flap1')P.flap=1;else if(a==='flapsUp')P.flap=0;else if(a==='flapNext')P.flap=Math.min(P.flap+1,P.def.flap.length-1);else if(a==='trimTO')P.trim=this.toTrim();else if(a==='gear')P.gearDown=false;else if(a==='gearDown')P.gearDown=true;else if(a==='lean')this.mix=this.best;else if(a==='cut')this.mix=0;else this.do(a)}});
// lined up a little to one side of the runway, as far out as the hills allow
export function finalStart(P){const d=P.def,L=P.land,r=L.rw,z0=r.z+r.len/2-330;let f=3000;while(f<7000&&[0,200].every(x=>L.surface(r.x+x,z0+f+300)<r.y+(f+300)*.0524-90))f+=250;
 P.reset({x:r.x+(d.engine==='jet'?250:150),z:z0+f,y:r.y+d.gear.h+f*.0524+(d.engine==='none'?60:-15),h:0,speed:d.app*1.35,throttle:d.engine==='none'?0:.42,flap:d.airbrake||d.flap.length<2?0:1});P.gearDown=true;P.gearPos=1;return f}
