// Right thumb = gas, left thumb = brake. Steer by tilting the phone, or by sliding a thumb. Keyboard on a computer.
const cl=(v,a,b)=>v<a?a:v>b?b:v;
export class Controls{
 constructor(stage,gasEl,brakeEl,opt){this.opt=opt;this.gas=this.brake=0;this.tilt=0;this.slide=0;this.keys={};this.kSteer=0;this.tiltSeen=false;this.turned=()=>stage.classList.contains('turned');this.touch=new Map;
  const bind=(el,k)=>{el.addEventListener('pointerdown',e=>{e.preventDefault();try{el.setPointerCapture(e.pointerId)}catch{}this.touch.set(e.pointerId,{k,at:this.pos(e),x:this.pos(e)});this.sum()});
   el.addEventListener('pointermove',e=>{const t=this.touch.get(e.pointerId);if(!t)return;t.x=this.pos(e);const lim=this.reach();if(t.x-t.at>lim)t.at=t.x-lim;if(t.at-t.x>lim)t.at=t.x+lim;this.sum()});
   for(const n of['pointerup','pointercancel','lostpointercapture'])el.addEventListener(n,e=>{this.touch.delete(e.pointerId);this.sum()});
   for(const n of['touchstart','touchmove','touchend','contextmenu'])el.addEventListener(n,e=>e.preventDefault(),{passive:false})};
  bind(gasEl,'gas');bind(brakeEl,'brake');this.els={gas:gasEl,brake:brakeEl};
  addEventListener('keydown',e=>{this.keys[e.code]=1;if(/Arrow|Space/.test(e.code)&&!/BUTTON|INPUT/.test(document.activeElement?.tagName))e.preventDefault()});addEventListener('keyup',e=>{this.keys[e.code]=0});addEventListener('blur',()=>{this.keys={};this.touch.clear();this.sum()});
  this.onTilt=e=>{if(e.beta==null)return;this.tiltSeen=true;
   // how far the long edge of the phone leans, whatever angle it is held at
   const lean=Math.asin(cl(Math.sin(e.beta*Math.PI/180),-1,1))*180/Math.PI,o=window.orientation??screen.orientation?.angle??90;this.tilt=(o===-90||o===270)?-lean:lean}}
 async findHost(){try{const h=await window.claude?.use?.('permissions');if(h){this.hostState=await h.state('motion');this.host=h}}catch{}}
 pos(e){return this.turned()?e.clientY:e.clientX}
 reach(){return 78/this.opt.sense}
 sum(){let g=0,b=0,s=0;for(const t of this.touch.values()){if(t.k==='gas')g=1;else b=1;const d=(t.x-t.at)/this.reach();if(Math.abs(d)>Math.abs(s))s=d}this.gas=g;this.brake=b;this.slide=s;this.els.gas.classList.toggle('on',!!g);this.els.brake.classList.toggle('on',!!b)}
 // iPhones ask permission for tilt; must be called from a tap
 async askTilt(){const D=window.DeviceOrientationEvent;if(!D)return false;
  // inside a claude.ai preview the page itself needs leave first; saying yes reloads it
  if(this.host&&this.hostState!=='granted'){try{await this.host.request(['motion']);this.hostState=await this.host.state('motion')}catch{}}
  try{if(D.requestPermission&&await D.requestPermission()!=='granted')return false}catch{return false}
  removeEventListener('deviceorientation',this.onTilt);addEventListener('deviceorientation',this.onTilt);for(let i=0;i<20&&!this.tiltSeen;i++)await new Promise(r=>setTimeout(r,60));return this.tiltSeen}
 read(dt){const k=this.keys,l=k.ArrowLeft||k.KeyA,r=k.ArrowRight||k.KeyD,w=(r?1:0)-(l?1:0);this.kSteer+=cl(w-this.kSteer,-dt*(w?3.2:6),dt*(w?3.2:6));
  let s;if(this.opt.steer==='tilt'&&this.tiltSeen){let t=this.tilt*(this.opt.flip?-1:1);t=Math.sign(t)*Math.max(0,Math.abs(t)-1.2);s=t/(27/this.opt.sense)}else s=this.slide;
  s=cl(s,-1,1);s=Math.sign(s)*Math.abs(s)**1.25;if(Math.abs(this.kSteer)>.01)s=this.kSteer;
  return{steer:s,gas:Math.max(this.gas,k.ArrowUp||k.KeyW?1:0),brake:Math.max(this.brake,k.ArrowDown||k.KeyS||k.Space?1:0)}}
}
