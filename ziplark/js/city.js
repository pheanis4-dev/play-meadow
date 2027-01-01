// Port Marigold: where every street, building and park is. No graphics here.
export const N=7,BLOCK=64,ROAD=20,P=BLOCK+ROAD,EDGE=N*P/2+ROAD/2,SHORE=EDGE+9,KERB=.18,SEA=-3;
export const clamp=(v,a,b)=>v<a?a:v>b?b:v,lerp=(a,b,t)=>a+(b-a)*t;
export const turn=a=>Math.atan2(Math.sin(a),Math.cos(a));
export const random=seed=>()=>{seed=seed*16807%2147483647;return seed/2147483647};
export const mid=i=>(i-(N-1)/2)*P;       // middle of block i
export const road=i=>(i-N/2)*P;          // centre line of road i, 0 to N
const PARKS=['1,4','5,1','0,0','4,6'],PLAZA='3,3',DOCKS=['6,5','6,4'];
// wall styles: 0 brick, 1 pale stone, 2 painted plaster, 3 office concrete, 4 blue glass, 5 bronze glass
const TINT=[[0xd8cfc8,0xb9a89c,0xa8908a,0xcdb8a2],[0xf2eee6,0xe2d6c2,0xd0cdc8],[0xd9c8a8,0xc4a394,0xb4bdb2,0xe0d8c6,0xa9b3b8],[0xf0eee9,0xd9d3c8,0xbfc4c8],[0xffffff,0xd6f0ff,0xc8e8dc],[0xffffff,0xffe2c4]];

export class City{
 constructor(seed=4217){const r=this.r=random(seed),pick=a=>a[r()*a.length|0];this.blocks=[];this.boxes=[];
  for(let j=0;j<N;j++)for(let i=0;i<N;i++){const k=i+','+j,x=mid(i),z=mid(j),b={i,j,x,z,boxes:[],kind:k===PLAZA?'plaza':PARKS.includes(k)?'park':DOCKS.includes(k)?'docks':'lots'};this.blocks.push(b);
   const add=(dx,dz,w,d,y0,y1,style,o={})=>{const q={x0:x+dx-w/2,x1:x+dx+w/2,z0:z+dz-d/2,z1:z+dz+d/2,y0,y1,style,tint:o.tint??pick(TINT[style]??[0xffffff]),b,...o};b.boxes.push(q);this.boxes.push(q);return q};
   if(b.kind==='plaza'){add(0,0,7,7,0,1.1,-1,{prop:'fountain'});continue}
   if(b.kind==='park')continue;
   if(b.kind==='docks'){for(const s of[-1,1])for(const t of[-1,1])add(s*14,t*14.5,25,24,0,9+r()*5,3,{shed:1,tint:pick([0x9c6a4c,0x6d8480,0xa89c7c,0x8b979e])});continue}
   const far=Math.hypot(i-3,j-3),c=r();
   if(far<2.3&&c<.62||far<3.2&&c<.28){ // a tower standing on a wide base
    const st=pick([4,4,5,3,1]),h=lerp(118,58,far/3.2)+r()*26,t=pick(TINT[st]),p=10+(r()*3|0)*4;add(0,0,54,54,0,p,pick([1,3,1]),{shops:1});const w=30+r()*10,d=30+r()*10;
    add(0,0,w,d,p,h*.68,st,{tint:t});add(0,0,w*.74,d*.74,h*.68,h,st,{tint:t,top:1})}
   else if(c<.72||far<2.5){for(const s of[-1,1])for(const t of[-1,1]){const st=pick([0,0,1,2,3,4]),h=Math.round((lerp(46,18,far/4.3)+r()*18)/4)*4+1;add(s*14.6,t*14.6,25,25,0,h,st,{shops:1,top:1})}}
   else for(const t of[-1,1])for(let s=-1;s<=1;s++){const st=pick([0,2,2,1]),h=(3+(r()*4|0))*4+1;add(s*18.2,t*15.5,17.6,23,0,h,st,{shops:1,top:1})}
  }
 }
 // every solid box within r of a point
 near(x,z,r,out=[]){out.length=0;const a=v=>clamp(Math.floor((v+N*P/2)/P),0,N-1);for(let j=a(z-r);j<=a(z+r);j++)for(let i=a(x-r);i<=a(x+r);i++)for(const b of this.blocks[j*N+i].boxes)if(b.x0<x+r&&b.x1>x-r&&b.z0<z+r&&b.z1>z-r)out.push(b);return out}
 base(x,z){if(Math.abs(x)>SHORE||Math.abs(z)>SHORE)return SEA-4;if(Math.abs(x)>EDGE||Math.abs(z)>EDGE)return KERB;const f=v=>Math.abs(((v+N*P/2)%P+P)%P-P/2)<BLOCK/2;return f(x)&&f(z)?KERB:0}
 // height of whatever is underfoot, looking down from y
 floor(x,z,y,r=.3){let h=this.base(x,z);for(const b of this.near(x,z,r,this.t1??=[]))if(b.y1<=y+.6&&b.y1>h)h=b.y1;return h}
 // does a straight line hit a building? returns how far along, 0 to 1
 ray(a,b,pad=0){let best=1;const x=(a.x+b.x)/2,z=(a.z+b.z)/2,r=Math.max(Math.abs(a.x-b.x),Math.abs(a.z-b.z))/2+1;for(const q of this.near(x,z,r,this.t2??=[])){let t0=0,t1=best;
   for(const[k,lo,hi]of[['x',q.x0-pad,q.x1+pad],['y',q.y0-pad,q.y1+pad],['z',q.z0-pad,q.z1+pad]]){const d=b[k]-a[k];if(Math.abs(d)<1e-6){if(a[k]<lo||a[k]>hi){t0=2;break}continue}let u=(lo-a[k])/d,v=(hi-a[k])/d;if(u>v)[u,v]=[v,u];t0=Math.max(t0,u);t1=Math.min(t1,v)}
   if(t0<t1&&t0<best)best=t0}return best}
 // push an upright body out of walls; returns the wall it touched
 push(p,rad,tall){let hit=null;for(const b of this.near(p.x,p.z,rad,this.t3??=[])){if(p.y>=b.y1-.45||p.y+tall<=b.y0)continue;const l=p.x-(b.x0-rad),r=b.x1+rad-p.x,n=p.z-(b.z0-rad),f=b.z1+rad-p.z,m=Math.min(l,r,n,f);if(m<0)continue;
   hit={b,x:0,z:0};if(m===l){p.x-=l;hit.x=-1}else if(m===r){p.x+=r;hit.x=1}else if(m===n){p.z-=n;hit.z=-1}else{p.z+=f;hit.z=1}}return hit}
}
