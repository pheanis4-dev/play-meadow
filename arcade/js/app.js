// The vending machine: shelves, search, categories, saved games and opening a game.
{
const $=id=>document.getElementById(id),{store,games}=Snack;
// The two bigger games in this repository. They sit beside this folder on the web, so they are left out anywhere else.
const neighbours=/\/arcade\/(index\.html)?$/.test(location.pathname)?[
 {id:'sunrise-gt',name:'Sunrise GT',kind:'Action',href:'../racer/',words:'racing car 3d drive',pack:['#1f7a8c','#ffd9a0'],art:'<circle cx="60" cy="52" r="26" fill="#ff8a3d"/><path d="M0 78h120v32H0z" fill="#3a3f47"/><path d="M57 82h6v8h-6zm0 14h6v10h-6z" fill="#fff"/><path d="M22 84q4-14 20-15l8-11h24l12 12q14 1 14 14v8H22z" fill="#e8352e"/><path d="m53 69 5-8h13l8 8z" fill="#cfeef5"/><circle cx="40" cy="92" r="8" fill="#1b1d21"/><circle cx="84" cy="92" r="8" fill="#1b1d21"/>'},
 {id:'play-meadow',name:'Play meadow',kind:'Kids',href:'../',words:'kids children dress up makeup bubbles pairs bear paint',pack:['#ff9fd0','#fff'],art:'<path d="M0 80q60-34 120 0v30H0z" fill="#6dbb45"/><path d="M36 78V46l12-14 12 14 12-14 12 14v32z" fill="#fff"/><path d="M34 46 48 24l14 22zm24 0 14-22 14 22z" fill="#e5383b"/><path d="M54 78V66a6 6 0 0 1 12 0v12z" fill="#8a4a7a"/>'}]:[];
const all=[...games,...neighbours],kinds=['All','Action','Puzzle','Skill','2 players','Saved'];
let kind='All',busy=false;
const saved=()=>store.get('saved',[]);
// A foil packet: crimped ends, a name band and the game's own picture
const crimp=(y,d)=>{let s=`M6 ${y}`;for(let i=0;i<12;i++)s+=`l4.5 ${d}l4.5 ${-d}`;return s};
const pack=g=>{const[a,b]=g.pack,fs=Math.min(19,142/g.name.length);return`<svg viewBox="0 0 120 150" aria-hidden="true"><defs><clipPath id="k-${g.id}"><path d="M8 14h104v122H8z"/></clipPath></defs>
<path d="${crimp(10,-5)}V140${crimp(140,5).replace('M6 140','M6 140')}M6 10h108v130H6z" fill="${a}"/><path d="M6 10h108v8H6zm0 122h108v8H6z" fill="#0002"/>
<g clip-path="url(#k-${g.id})"><g transform="translate(0 30)">${g.art}</g></g>
<path d="M6 18h108v29q-54 9-108 0z" fill="${b}"/><text x="60" y="${34+fs*.32}" text-anchor="middle" font-family="Titan One,sans-serif" font-size="${fs}" fill="#2b1608">${g.name}</text>
<path d="M12 20q5 55 0 110" stroke="#fff" stroke-width="4" opacity=".45" fill="none" stroke-linecap="round"/><path d="M108 18v114h6V18z" fill="#0002"/></svg>`};
const note=g=>{const b=store.get('best-'+g.id,null);return b==null?(g.href?'Full game':g.kind):`Best ${b}`};
function draw(){const q=$('find').value.trim().toLowerCase(),s=saved(),list=all.filter(g=>(kind==='All'||(kind==='Saved'?s.includes(g.id):kind==='2 players'?g.two:g.kind===kind))&&(!q||(g.name+' '+g.kind+' '+(g.words||'')).toLowerCase().includes(q)));
 $('shelves').innerHTML=list.map(g=>`<a class="snack" href="${g.href||'#'+g.id}" data-id="${g.id}" aria-label="Play ${g.name}"><span class="pack">${pack(g)}</span><span class="lip">${note(g)}</span></a>`).join('');
 $('none').hidden=!!list.length;$('none').firstChild.textContent=kind==='Saved'&&!q?'No saved games yet. Tap the heart inside a game to keep it here. ':'Nothing on this shelf. ';
 $('kinds').innerHTML=kinds.map(k=>`<button data-k="${k}" aria-pressed="${k===kind}">${k}</button>`).join('')}
function vend(id){if(busy)return;const g=all.find(x=>x.id===id),el=document.querySelector(`[data-id="${id}"]`),go=()=>{busy=false;if(g.href)location.href=g.href;else location.hash=id};
 Snack.wake();Snack.sfx('whoosh');$('ticker').textContent=`Here comes ${g.name}`;
 if(!el||matchMedia('(prefers-reduced-motion:reduce)').matches)return go();
 busy=true;el.classList.add('drop');setTimeout(()=>{Snack.sfx('hit');document.querySelector('.tray').classList.add('hit')},430);setTimeout(go,620)}
function route(){const g=games.find(x=>x.id===location.hash.slice(1));busy=false;document.querySelector('.tray').classList.remove('hit');
 if(g){$('home').hidden=true;$('save').setAttribute('aria-pressed',saved().includes(g.id));Snack.start(g)}
 else{Snack.stop();$('home').hidden=false;$('ticker').textContent='Pick a snack. Play in seconds.';draw()}}
$('shelves').onclick=e=>{const a=e.target.closest('.snack');if(!a||e.ctrlKey||e.metaKey)return;e.preventDefault();vend(a.dataset.id)};
$('kinds').onclick=e=>{const b=e.target.closest('button');if(b){kind=b.dataset.k;draw()}};
$('find').oninput=draw;$('find').onkeydown=e=>{if(e.key==='Enter')e.target.blur()};
$('clear').onclick=()=>{kind='All';$('find').value='';draw()};
$('lucky').onclick=()=>{const last=store.get('last'),l=games.filter(g=>g.id!==last),g=l[Math.random()*l.length|0];store.set('last',g.id);kind='All';$('find').value='';draw();document.querySelector(`[data-id="${g.id}"]`).scrollIntoView({block:'center'});vend(g.id)};
$('back').onclick=()=>{location.hash=''};
$('save').onclick=()=>{const id=Snack.current.id,s=saved(),on=!s.includes(id);store.set('saved',on?[...s,id]:s.filter(x=>x!==id));$('save').setAttribute('aria-pressed',on);$('save').blur()};
const sound=()=>$('mute').setAttribute('aria-pressed',!Snack.muted);
$('mute').onclick=()=>{Snack.muted=!Snack.muted;Snack.wake();sound();$('mute').blur()};sound();
let up=null;Snack.onEnd(g=>{up=games[(games.indexOf(g)+1)%games.length];$('next').textContent=`Try ${up.name}`});
$('again').onclick=()=>{$('again').blur();Snack.again()};$('next').onclick=()=>{location.hash=up.id};
addEventListener('hashchange',route);route();
if('serviceWorker'in navigator&&neighbours.length)navigator.serviceWorker.register('sw.js').catch(()=>{});
}
