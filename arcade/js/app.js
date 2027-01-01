// The vending machine: shelves, search, categories, saved games and opening a game.
{
const $=id=>document.getElementById(id),{store,games}=Snack;
// Two other games live beside this folder on the web, so they are left out anywhere else.
const beside=/\/arcade\/(index\.html)?$/.test(location.pathname),neighbours=beside?[{id:'sunrise-gt',name:'Sunrise GT',kind:'Action',href:'../racer/',words:'racing car 3d drive',big:1},{id:'ziplark',name:'Ziplark',kind:'Action',href:'../ziplark/',words:'superhero hero swing city open world 3d',big:1}]:[];
$('kids').hidden=!beside;const DEEP=['sky-school','powder-line','top-corner','deep-lantern','ten-down','booster-back','snow-shift','clover-acre','pocket-putt','pudding-pile'],BIG=['sky-school','booster-back','powder-line'];
const big=g=>g.big||BIG.includes(g.id),deep=g=>g.href||DEEP.includes(g.id),all=[...['sky-school','powder-line'],0,...['top-corner','deep-lantern','ten-down','snow-shift','booster-back','clover-acre','pocket-putt','pudding-pile']].flatMap(i=>i?games.filter(g=>g.id===i):neighbours).concat(games.filter(g=>!deep(g))),kinds=['All','3D','Action','Puzzle','Skill','2 players','Saved'];
let kind='All',busy=false;
const saved=()=>store.get('saved',[]);
// A foil packet: the game's own picture, crimped ends and crinkled light on top
const pack=g=>`<span class="pack"><span class="bag"><img src="shots/${g.id}.webp" alt="" loading="lazy" decoding="async" width="${big(g)?720:480}" height="${big(g)?464:480}" style="aspect-ratio:${big(g)?'720/464':1}"><i class="crinkle"></i><i class="foil"></i></span><b>${g.name}</b></span>`;
const note=g=>{const b=store.get('best-'+g.id,null);return b==null?(g.href?'Full game':g.kind):`Best ${b}`};
function draw(){const q=$('find').value.trim().toLowerCase(),s=saved(),list=all.filter(g=>(kind==='All'||(kind==='Saved'?s.includes(g.id):kind==='2 players'?g.two:kind==='3D'?deep(g):g.kind===kind))&&(!q||(g.name+' '+g.kind+' '+(g.words||'')).toLowerCase().includes(q)));
 $('shelves').innerHTML=list.map(g=>`<a class="snack${big(g)?' big':''}" href="${g.href||'#'+g.id}" data-id="${g.id}" aria-label="Play ${g.name}">${pack(g)}<span class="lip">${note(g)}</span></a>`).join('');
 $('none').hidden=!!list.length;$('none').firstChild.textContent=kind==='Saved'&&!q?'No saved games yet. Tap the heart inside a game to keep it here. ':'Nothing on this shelf. ';
 $('kinds').innerHTML=kinds.map(k=>`<button data-k="${k}" aria-pressed="${k===kind}">${k}</button>`).join('')}
function vend(id){if(busy)return;const g=all.find(x=>x.id===id),el=document.querySelector(`[data-id="${id}"]`),go=()=>{busy=false;if(g.href)location.href=g.href;else location.hash=id};
 Snack.wake();Snack.sfx('whoosh');$('ticker').textContent=`Here comes ${g.name}`;
 if(!el||matchMedia('(prefers-reduced-motion:reduce)').matches)return go();
 busy=true;el.classList.add('drop');setTimeout(()=>{Snack.sfx('hit');document.querySelector('.tray').classList.add('hit')},430);setTimeout(go,620)}
function route(){const g=games.find(x=>x.id===location.hash.slice(1));busy=false;document.querySelector('.tray').classList.remove('hit');
 if(g){$('home').hidden=true;$('save').setAttribute('aria-pressed',saved().includes(g.id));Snack.start(g)}
 else{Snack.stop();$('home').hidden=false;$('ticker').textContent='Pick a snack';draw()}}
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
if('serviceWorker'in navigator&&beside)navigator.serviceWorker.register('sw.js').catch(()=>{});
}
