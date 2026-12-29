// A simple pilot. It flies the plane behind the menu, and the tests use it to prove every course can be flown.
import {clamp} from './terrain.js';
export const turnTo=(a,b)=>Math.atan2(Math.sin(a-b),Math.cos(a-b));
// stick position that gives this load factor with flight help on
export function stickFor(P,n){const d=P.def,V=P.speed,m=d.mass*9.81,q=.6*V*V*d.S,cb=Math.cos(P.bank),over=Math.abs(P.bank)>1.35,base=Math.cos(P.pitch)*(over?cb:1/Math.max(cb,.35)),fl=P.lerpT(d.flap,P.flapPos),top=Math.min(d.gMax,(d.CL0+fl+d.CLa*d.stall*.88)*q/m),bot=d.gMin*.8,k=d.gMax>5?.85:1;
 return n>base?clamp((n-base)/Math.max(top-base,.1)/k,0,1)**(1/1.4):-(clamp((base-n)/(base-bot),0,1)**(1/1.4))}
const flight=P=>Math.atan2(P.v.y,Math.hypot(P.v.x,P.v.z));
export const rollTo=(P,bank)=>{const r=clamp((bank-P.bank)*2.2/P.def.pmax+P.w[2]*.15,-1,1);return Math.abs(r)<.052?.052*Math.sign(r):r};
// bend the path towards a climb angle
export const pathTo=(P,want,k=1)=>stickFor(P,Math.cos(P.pitch)/Math.max(Math.cos(P.bank),.35)+(want-flight(P))*P.speed*.1*(P.def.gMax<3?.6:1.3)*k);
// point the flight path at a target; uses the same stick a player has, with flight help on
export function steer(P,tx,ty,tz,{speed,maxBank=1.05,g=1}={}){const p=P.p,dx=tx-p.x,dy=ty-p.y,dz=tz-p.z,flat=Math.hypot(dx,dz),V=Math.max(P.speed,10);
 const off=turnTo(Math.atan2(dx,-dz),Math.atan2(P.v.x,-P.v.z)),bank=clamp(off*clamp(V/28,1.4,4)*g,-maxBank,maxBank),want=clamp(Math.atan2(dy,flat),-.45,.45);
 P.set({roll:rollTo(P,bank),pitch:pathTo(P,want)});
 if(speed)P.stick.brake=P.speed>speed*1.3?1:0;
 if(speed)P.throttle=clamp(P.throttle+(clamp((speed-P.speed)*.08+.45+want*1.4,0,1)-P.throttle)*.05,0,1)}
// final approach along the runway heading north; aims for a point, flares and brakes. With no engine it holds speed with the nose
export function land(P,x,z,{glide=.055,speed=0}={}){const p=P.p,d=P.def,y0=P.land.rw.y,h=p.y-d.gear.h-y0,dist=p.z-z;P.gearDown=true;
 const course=Math.atan2(P.v.x,-P.v.z),V=Math.max(P.speed,10);
 if(P.ground){P.throttle=0;P.set({roll:clamp((x-p.x)*.02-course*1.5+P.w[1]*.4,-1,1),pitch:-.05,brake:1,yaw:0});return}
 const flare=Math.max(V*.085,-P.v.y*(d.gMax<3?3.3:1.6))+d.gear.h*.5,path=speed?clamp((V-speed)*.02-(d.engine==='none'?.03:d.gMax<3?.055:.09),-.3,.03):clamp(-glide+(dist*glide-h)*.006,-.17,.03),want=h<flare?-Math.max(.35,h*.32)/V:path,head=clamp((x-p.x)*.0035,-.5,.5),bank=clamp(turnTo(head,course)*2.4,-.5,.5)*(h<20?.4:1);
 P.set({roll:rollTo(P,bank),pitch:pathTo(P,want,h<flare?1.8:1),brake:0});
 P.throttle=h<flare?0:clamp((d.app*1.12-P.speed)*.09+.4,0,1)}
// follow a vertical circle
export function loopTo(P,R){const V=P.speed,gm=Math.atan2(P.v.y,-P.v.z),dy=R.y-P.p.y,dz=R.z-P.p.z,dist=Math.max(Math.hypot(dy,dz),15),a=Math.atan2(dy,-dz);
 P.set({pitch:stickFor(P,2*Math.sin(turnTo(a,gm))*V*V/dist/9.81+Math.cos(gm)),roll:0})}
