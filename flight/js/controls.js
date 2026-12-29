// Keyboard, touch and gamepad, turned into one stick.
import {clamp} from './terrain.js';
export class Controls{
 constructor(els,opt,act){Object.assign(this,{els,opt,act,k:{},roll:0,pitch:0,yaw:0,tx:0,ty:0,ped:0,brk:false,touch:false,on:false,pads:{}});
  const once={KeyF:'flapDown',KeyV:'flapUp',KeyG:'gear',KeyC:'camera',KeyP:'pause',Escape:'pause',KeyR:'restart',KeyH:'assist',Slash:'help',KeyI:'lean',KeyL:'lamps',KeyX:'smoke',KeyM:'mute',BracketLeft:'trimDown',BracketRight:'trimUp'};
  addEventListener('keydown',e=>{if(e.metaKey||e.ctrlKey||e.altKey)return;if(this.on&&/^(Arrow|Space)/.test(e.code))e.preventDefault();if(!this.k[e.code]&&once[e.code])act(once[e.code]);this.k[e.code]=1});
  addEventListener('keyup',e=>{this.k[e.code]=0});addEventListener('blur',()=>{this.k={}});
  // thumb stick: centred wherever the thumb lands inside the pad
  const pad=els.stick,knob=els.knob;let id=null,ox=0,oy=0;const R=()=>pad.clientWidth*.34,move=e=>{const r=R();let x=(e.clientX-ox)/r,y=(e.clientY-oy)/r;const l=Math.hypot(x,y);if(l>1){x/=l;y/=l}this.tx=x;this.ty=y;knob.style.transform=`translate(${x*r}px,${y*r}px)`};
  pad.addEventListener('pointerdown',e=>{if(id!==null)return;id=e.pointerId;pad.setPointerCapture(id);const b=pad.getBoundingClientRect();ox=b.left+b.width/2;oy=b.top+b.height/2;this.touch=true;move(e);e.preventDefault()});pad.addEventListener('pointermove',e=>{if(e.pointerId===id)move(e)});
  for(const n of['pointerup','pointercancel'])pad.addEventListener(n,e=>{if(e.pointerId===id){id=null;this.tx=this.ty=0;knob.style.transform=''}});
  // power lever
  const t=els.throttle;let tid=null;const lever=e=>{const b=t.getBoundingClientRect();this.lever=clamp(1-(e.clientY-b.top-16)/(b.height-32),0,1)};t.addEventListener('pointerdown',e=>{tid=e.pointerId;t.setPointerCapture(tid);lever(e);e.preventDefault()});t.addEventListener('pointermove',e=>{if(e.pointerId===tid)lever(e)});for(const n of['pointerup','pointercancel'])t.addEventListener(n,()=>{tid=null});
  const hold=(el,f)=>{el.addEventListener('pointerdown',e=>{f(1);el.classList.add('on');el.setPointerCapture(e.pointerId);e.preventDefault()});for(const n of['pointerup','pointercancel'])el.addEventListener(n,()=>{f(0);el.classList.remove('on')})};
  hold(els.brake,v=>{this.brk=!!v});hold(els.rudL,v=>{this.ped=v?-1:0});hold(els.rudR,v=>{this.ped=v?1:0});
  for(const q of[pad,t,els.brake,els.rudL,els.rudR])for(const n of['touchstart','touchmove','contextmenu'])q.addEventListener(n,e=>e.preventDefault(),{passive:false})}
 reset(){this.roll=this.pitch=this.yaw=this.tx=this.ty=this.ped=0;this.brk=false;this.lever=undefined}
 // keys ease in like a hand on the stick, faster coming back
 read(dt,P){const k=this.k,s=this.opt.sense,inv=this.opt.invert?-1:1,go=(v,w,u=2.6,d=5.5)=>v+clamp(w-v,-dt*(w===0||Math.sign(w)!==Math.sign(v)?d:u*s),dt*(w===0||Math.sign(w)!==Math.sign(v)?d:u*s)),K=(a,b)=>(k[a]?1:0)-(k[b]?1:0);
  this.roll=go(this.roll,K('ArrowRight','ArrowLeft'));this.pitch=go(this.pitch,K('ArrowDown','ArrowUp')*inv,2.1);this.yaw=go(this.yaw,K('KeyD','KeyA'),3);
  let roll=this.roll,pitch=this.pitch,yaw=this.yaw||this.ped,brake=k.KeyB||k.Space||this.brk?1:0,th=(K('KeyW','KeyS')+K('ShiftLeft','ControlLeft')*0)*.55;
  if(this.tx||this.ty){const c=v=>Math.sign(v)*Math.abs(v)**1.35;roll=clamp(c(this.tx)*s,-1,1);pitch=clamp(c(this.ty)*inv*s,-1,1)}
  let g=null;try{g=[...(navigator.getGamepads?.()||[])].find(p=>p&&p.connected&&p.axes.length>=2)}catch{}
  if(g){const d=(v,z=.12)=>Math.abs(v)<z?0:(Math.abs(v)-z)/(1-z)*Math.sign(v),x=d(g.axes[0]),y=d(g.axes[1]);if(x||y){roll=x*Math.abs(x)**.4;pitch=y*inv*Math.abs(y)**.4}if(g.axes[2]&&d(g.axes[2]))yaw=d(g.axes[2]);const b=i=>g.buttons[i]?.value||0;th+=(b(7)-b(6))*.6;if(b(1))brake=1;
   for(const[i,n]of[[0,'gear'],[2,'flapUp'],[3,'flapDown'],[5,'camera'],[9,'pause']]){if(b(i)>.5&&!this.pads[i])this.act(n);this.pads[i]=b(i)>.5}}
  if(this.lever!==undefined){P.throttle+=clamp(this.lever-P.throttle,-dt*2,dt*2);if(Math.abs(P.throttle-this.lever)<.01)this.lever=undefined}P.throttle=clamp(P.throttle+th*dt,0,1);
  P.set({roll,pitch,yaw,brake})}
}
