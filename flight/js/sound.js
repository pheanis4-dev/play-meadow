// All sound is made in code: engines, wind, tyres, warnings and chimes.
import {clamp,smooth} from './terrain.js';
export class Sound{
 constructor(){this.on=true}
 start(kind){const X=window.AudioContext||window.webkitAudioContext;if(!X)return;if(!this.x)this.build(new X);this.x.resume?.();this.kind=kind}
 build(x){this.x=x;const out=this.out=x.createGain();out.gain.value=this.on?.7:0;const comp=x.createDynamicsCompressor();out.connect(comp);comp.connect(x.destination);const sr=x.sampleRate,mk=(s,f)=>{const b=x.createBuffer(1,sr*s|0,sr);f(b.getChannelData(0));return b};
  this.noise=mk(2,d=>{for(let i=0;i<d.length;i++)d[i]=Math.random()*2-1});
  // six uneven thumps per cycle: a flat-six at 2000 rpm
  const eng=mk(.3,d=>{const n=d.length,A=[1,.8,.95,.75,1.05,.85];for(let k=0;k<6;k++){const t0=(k+[0,.03,-.02,.04,0,-.03][k])/6*n|0;for(let j=0;j<n*.5;j++){const t=j/sr;d[(t0+j+n)%n]+=A[k]*(Math.exp(-t*70)*Math.sin(6.283*72*t)+.5*Math.exp(-t*120)*Math.sin(6.283*190*t)+.22*Math.exp(-t*260)*Math.sin(6.283*520*t)+.05*Math.exp(-t*300)*(Math.random()*2-1))}}let m=0;for(const v of d)m=Math.max(m,Math.abs(v));for(let i=0;i<n;i++)d[i]/=m});
  const loop=b=>{const s=x.createBufferSource();s.buffer=b;s.loop=true;s.start();return s},G=v=>{const g=x.createGain();g.gain.value=v;return g},F=(t,f,q=.7)=>{const b=x.createBiquadFilter();b.type=t;b.frequency.value=f;b.Q.value=q;return b},chain=(...a)=>{a.reduce((p,q)=>(p.connect(q),q));return a[0]};
  this.eng={s:loop(eng),f:F('lowpass',700),g:G(0)};chain(this.eng.s,this.eng.f,this.eng.g,out);this.prop={s:loop(this.noise),f:F('bandpass',240,1.2),g:G(0)};chain(this.prop.s,this.prop.f,this.prop.g,out);
  this.jet={s:loop(this.noise),f:F('lowpass',500),g:G(0)};chain(this.jet.s,this.jet.f,this.jet.g,out);const w=x.createOscillator();w.type='sawtooth';w.start();this.whine={s:w,f:F('bandpass',2000,3),g:G(0)};chain(w,this.whine.f,this.whine.g,out);
  this.wind={s:loop(this.noise),f:F('bandpass',500,.5),g:G(0)};chain(this.wind.s,this.wind.f,this.wind.g,out);this.roll={s:loop(this.noise),f:F('lowpass',130),g:G(0)};chain(this.roll.s,this.roll.f,this.roll.g,out);
  const h=x.createOscillator();h.type='square';h.frequency.value=720;h.start();this.horn={s:h,f:F('lowpass',1800),g:G(0)};chain(h,this.horn.f,this.horn.g,out)}
 set(p,v,t=.06){p.setTargetAtTime(v,this.x.currentTime,t)}
 mute(m){this.on=!m;if(this.x)this.set(this.out.gain,m?0:.7)}
 quiet(){if(this.x)for(const k of['eng','prop','jet','whine','wind','roll','horn'])this.set(this[k].g.gain,0,.1)}
 update(P,{inside,dist=0}){if(!this.x)return;const d=P.def,r=P.failed?0:P.rpm,far=1/(1+dist/90),big=d.mass>2000,v=P.speed;const prop=d.engine==='prop',jet=d.engine==='jet';
  this.set(this.eng.g.gain,prop&&(!P.failed||P.crank)?(P.crank?.16:.2+r*.36)*far*(inside?.75:1):0);this.set(this.eng.s.playbackRate,P.crank?.3:(big?.62:.5)+r*(big?1.05:.8));this.set(this.eng.f.frequency,(inside?320:480)+r*(big?2600:1500));this.set(this.prop.g.gain,prop?r*.13*far:0);this.set(this.prop.f.frequency,160+r*220);
  const ab=d.burner?smooth(.9,.96,r):0;this.set(this.jet.g.gain,jet&&!P.failed?(.08+r*.3+ab*.55)*far*(inside?.5:1):0);this.set(this.jet.f.frequency,220+r*900+ab*500);this.set(this.whine.g.gain,jet&&(!P.failed||P.crank)?.035*(.4+r)*far*(1-ab*.6):0);this.set(this.whine.s.frequency,900+r*2100);this.set(this.whine.f.frequency,1300+r*2300);
  this.set(this.wind.g.gain,clamp((v/90)**1.6*.16,0,.34)*(inside?1:.7)*(d.engine==='none'?2.2:1));this.set(this.wind.f.frequency,260+v*6);this.set(this.roll.g.gain,P.ground?clamp(Math.hypot(P.v.x,P.v.z)/35,0,1)*.7:0);this.set(this.horn.g.gain,P.stalled>.12&&!P.ground&&!P.dead?.07:0,.02)}
 tone(f,len=.2,v=.2,type='triangle',at=0){if(!this.x)return;const x=this.x,o=x.createOscillator(),g=x.createGain(),t=x.currentTime+at;o.type=type;o.frequency.value=f;g.gain.setValueAtTime(0,t);g.gain.linearRampToValueAtTime(v,t+.01);g.gain.exponentialRampToValueAtTime(.001,t+len);o.connect(g);g.connect(this.out);o.start(t);o.stop(t+len)}
 hit(v,f=300,len=.4){if(!this.x)return;const x=this.x,s=x.createBufferSource(),q=x.createBiquadFilter(),g=x.createGain(),t=x.currentTime;s.buffer=this.noise;q.type='lowpass';q.frequency.setValueAtTime(f,t);q.frequency.exponentialRampToValueAtTime(60,t+len);g.gain.setValueAtTime(v,t);g.gain.exponentialRampToValueAtTime(.001,t+len);s.connect(q);q.connect(g);g.connect(this.out);s.start(t,Math.random());s.stop(t+len)}
 ring(i=0){const b=523*2**([0,2,4,7,9,12,14,16][i%8]/12);this.tone(b,.5,.2);this.tone(b*1.5,.6,.12,'sine',.05)}
 miss(){this.tone(220,.25,.16,'square');this.tone(165,.35,.16,'square',.14)}
 win(){[523,659,784,1047].forEach((f,i)=>this.tone(f,.6,.17,'triangle',i*.13))}
 disc(){for(let i=0;i<3;i++){this.tone(880,.12,.13,'square',i*.26);this.tone(660,.12,.13,'square',i*.26+.13)}}
 click(){this.hit(.25,900,.07)}
 crash(){this.hit(1.2,1400,1.6);this.hit(1,260,2.2)}
}
