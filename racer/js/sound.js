// All sound is made in code: engine, tyres, wind, bumps and beeps.
export class Sound{
 constructor(){this.on=true}
 start(){if(this.ctx){this.ctx.resume();return}const X=window.AudioContext||window.webkitAudioContext;if(!X)return;const x=this.ctx=new X;const out=this.out=x.createGain();out.gain.value=this.on?.8:0;const comp=x.createDynamicsCompressor();out.connect(comp);comp.connect(x.destination);
  const sr=x.sampleRate,mk=(sec,f)=>{const b=x.createBuffer(1,sec*sr|0,sr),d=b.getChannelData(0);f(d,d.length);return b};
  // eight exhaust pulses per engine cycle, each a little different, recorded at 3000 rpm
  const eng=mk(.32,(d,n)=>{const cyc=n/8;const amp=[1,.82,.95,.7,1.05,.78,.9,.86],off=[0,.012,-.01,.02,0,-.015,.01,-.008];for(let c=0;c<8;c++)for(let k=0;k<8;k++){const t0=(c+(k+off[k])/8)*cyc,A=amp[k]*(.93+Math.random()*.14);for(let j=0;j<cyc*.8;j++){const t=j/sr,i=(((t0+j)|0)%n+n)%n;d[i]+=A*(Math.exp(-t*210)*Math.sin(6.283*165*t)+.55*Math.exp(-t*330)*Math.sin(6.283*410*t)+.3*Math.exp(-t*600)*Math.sin(6.283*980*t)+.1*Math.exp(-t*900)*(Math.random()*2-1))}}let m=0;for(const v of d)m=Math.max(m,Math.abs(v));for(let i=0;i<n;i++)d[i]/=m});
  this.noise=mk(2,(d,n)=>{for(let i=0;i<n;i++)d[i]=Math.random()*2-1});
  const loop=b=>{const s=x.createBufferSource();s.buffer=b;s.loop=true;s.start(0,Math.random()*b.duration);return s},gain=v=>{const g=x.createGain();g.gain.value=v;return g},filt=(t,f,q=.7)=>{const b=x.createBiquadFilter();b.type=t;b.frequency.value=f;b.Q.value=q;return b};
  const shape=x.createWaveShaper(),cv=new Float32Array(512);for(let i=0;i<512;i++){const v=i/256-1;cv[i]=Math.tanh(v*2.6)}shape.curve=cv;
  const E=this.eng={s:loop(eng),s2:loop(eng),f:filt('lowpass',900),g:gain(0),d:gain(.5)};const pre=gain(.8),g2=gain(.35);E.s.connect(pre);E.s2.connect(g2);g2.connect(pre);pre.connect(shape);shape.connect(E.f);E.f.connect(E.g);E.g.connect(out);
  const air=this.air={s:loop(this.noise),f:filt('bandpass',900,.8),g:gain(0)};air.s.connect(air.f);air.f.connect(air.g);air.g.connect(out);
  const W=this.wind={s:loop(this.noise),f:filt('lowpass',500),g:gain(0)};W.s.connect(W.f);W.f.connect(W.g);W.g.connect(out);
  const Q=this.sq={s:loop(this.noise),f:filt('bandpass',980,9),f2:filt('bandpass',1500,11),g:gain(0)};Q.s.connect(Q.f);Q.s.connect(Q.f2);Q.f.connect(Q.g);Q.f2.connect(Q.g);Q.g.connect(out);
  const R=this.rum={s:loop(this.noise),f:filt('lowpass',190,1.5),g:gain(0)};R.s.connect(R.f);R.f.connect(R.g);R.g.connect(out);
  this.riv=[0,1].map(()=>{const r={s:loop(eng),f:filt('lowpass',1500),g:gain(0),p:x.createStereoPanner?x.createStereoPanner():gain(1)};r.s.connect(r.f);r.f.connect(r.g);r.g.connect(r.p);r.p.connect(out);return r})}
 set(p,v,t=.04){p.setTargetAtTime(v,this.ctx.currentTime,t)}
 mute(m){this.on=!m;if(this.ctx)this.set(this.out.gain,m?0:.8)}
 quiet(){if(!this.ctx)return;for(const n of[this.eng,this.air,this.wind,this.sq,this.rum,...this.riv])this.set(n.g.gain,0,.08)}
 update(me,cars,inside){if(!this.ctx)return;const r=me.rpm/3000,g=me.gas*(me.shift>0?.3:1),E=this.eng,v=me.speed;this.set(E.s.playbackRate,r,.02);this.set(E.s2.playbackRate,r*.5,.02);this.set(E.f.frequency,(inside?380:520)+me.rpm*.18+g*(inside?1700:3600),.05);this.set(E.g.gain,.16+.24*g+.06*me.rpm/8000);
  this.set(this.air.f.frequency,500+me.rpm*.22);this.set(this.air.g.gain,.05*g*me.rpm/8000);this.set(this.wind.g.gain,Math.min(.22,v*v*.00005));this.set(this.wind.f.frequency,250+v*14);
  const loose=me.surf==='grass'||me.surf==='gravel',sl=loose?0:Math.max(me.slipR-.12,me.slipF-.145,me.spin?.06:0);this.set(this.sq.g.gain,v>4?Math.min(.85,Math.max(0,sl)*6):0,.06);this.set(this.sq.f.frequency,900+Math.min(sl,.2)*900);
  this.set(this.rum.g.gain,Math.min(1,v/20)*(loose?1.1:me.surf==='curb'?.95:.05));this.set(this.rum.f.frequency,me.surf==='curb'?120+v*2:260);
  const o=cars.filter(c=>c!==me).map(c=>({c,dx:c.x-me.x,dz:c.z-me.z})).map(o=>({...o,d:Math.hypot(o.dx,o.dz)})).sort((a,b)=>a.d-b.d);
  this.riv.forEach((R,i)=>{const q=o[i];if(!q){this.set(R.g.gain,0);return}const c=q.c,wx=(Math.sin(c.h)*c.vx-Math.sin(me.h)*me.vx),wz=(Math.cos(c.h)*c.vx-Math.cos(me.h)*me.vx),away=(wx*q.dx+wz*q.dz)/(q.d||1);this.set(R.s.playbackRate,Math.max(.2,c.rpm/3000*(1.06+i*.05)*(343/(343+away))),.05);this.set(R.g.gain,.42/(1+(q.d/9)**1.6));if(R.p.pan)this.set(R.p.pan,Math.max(-.9,Math.min(.9,(-Math.cos(me.h)*q.dx+Math.sin(me.h)*q.dz)/Math.max(q.d,4))))})}
 tone(f,len=.18,v=.25,type='square'){if(!this.ctx)return;const x=this.ctx,o=x.createOscillator(),g=x.createGain(),t=x.currentTime;o.type=type;o.frequency.value=f;g.gain.setValueAtTime(v,t);g.gain.exponentialRampToValueAtTime(.001,t+len);o.connect(g);g.connect(this.out);o.start(t);o.stop(t+len)}
 thud(v){if(!this.ctx)return;const x=this.ctx,s=x.createBufferSource(),f=x.createBiquadFilter(),g=x.createGain(),t=x.currentTime;s.buffer=this.noise;f.type='lowpass';f.frequency.setValueAtTime(300+v*120,t);f.frequency.exponentialRampToValueAtTime(90,t+.25);g.gain.setValueAtTime(Math.min(1.3,.25+v*.11),t);g.gain.exponentialRampToValueAtTime(.001,t+.35);s.connect(f);f.connect(g);g.connect(this.out);s.start(t,Math.random());s.stop(t+.4)}
 fanfare(win){(win?[523,659,784,1047]:[392,523]).forEach((f,i)=>setTimeout(()=>this.tone(f,.4,.16,'triangle'),i*140))}
}
