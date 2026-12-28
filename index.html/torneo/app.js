'use strict';
const $ = s => document.querySelector(s), API = 'https://pokeapi.co/api/v2/';
const GENS = [[1,151],[152,251],[252,386],[387,493],[494,649],[650,721],[722,809],[810,905],[906,1025]];
const PARADOX = [984,985,986,987,988,989,990,991,992,993,994,995,1005,1006,1009,1010,1020,1021,1022,1023];
const REGIONAL_ONLY = [83,122,211,222,264,550], REGION = {alola:6,galar:7,hisui:7,paldea:8};
const ULTRA = [772,773,793,794,795,796,797,798,799,803,804,805,806];
const STATS = ['PS','Ataque','Defensa','At. Esp.','Def. Esp.','Velocidad'];
const KEYS = ['hp','atk','def','spa','spd','spe'];
const ITEMS = {sash:'Banda Focus',specs:'Gafas Elegidas',scarf:'Pañuelo Elección',band:'Cinta Elección',sitrus:'Baya Zidra'};
const ABIL = {sturdy:'Robustez',intimidate:'Intimidación',levitate:'Levitación','water-absorb':'Absorbe Agua','volt-absorb':'Absorbe Electricidad','flash-fire':'Absorbe Fuego','huge-power':'Potencia','pure-power':'Energía Pura',adaptability:'Adaptable','thick-fat':'Sebo',multiscale:'Multiescamas',technician:'Experto','inner-focus':'Foco Interno'};
const BAN = new Set('self-destruct explosion focus-punch last-resort dream-eater snore synchronoise belch future-sight doom-desire hyper-beam giga-impact frenzy-plant blast-burn hydro-cannon rock-wrecker roar-of-time solar-beam solar-blade sky-attack skull-bash razor-wind fly dig dive bounce fake-out first-impression spit-up natural-gift fling'.split(' '));
const CHART = Object.fromEntries('nor::roc ste:gho|fir:gra ice bug ste:fir wat roc dra|wat:fir gro roc:wat gra dra|ele:wat fly:ele gra dra:gro|gra:wat gro roc:fir gra poi fly bug dra ste|ice:gra gro fly dra:fir wat ice ste|fig:nor ice roc dar ste:poi fly psy bug fai:gho|poi:gra fai:poi gro roc gho:ste|gro:fir ele poi roc ste:gra bug:fly|fly:gra fig bug:ele roc ste|psy:fig poi:psy ste:dar|bug:gra psy dar:fir fig poi fly gho ste fai|roc:fir ice fly bug:fig gro ste|gho:psy gho:dar:nor|dra:dra:ste:fai|dar:psy gho:fig dar fai|ste:ice roc fai:fir wat ele ste|fai:fig dra dar:fir poi ste'.split('|').map(r=>{const [t,...v]=r.split(':');return [t,v]}));
const nice = s => s.split('-').map(w=>w[0].toUpperCase()+w.slice(1)).join(' ');
const shuffle = a => {for(let i=a.length-1;i>0;i--){const j=Math.random()*(i+1)|0;[a[i],a[j]]=[a[j],a[i]]}return a};
const bst = p => p.stats.reduce((a,b)=>a+b);
let moves = {}, T = null, timer;

/* Datos y caché */
const load = k => {try{return JSON.parse(localStorage.getItem('br1-'+k))||{}}catch{return{}}};
const save = (k,v) => {try{localStorage.setItem('br1-'+k,JSON.stringify(v))}catch{}};
async function cached(key, ids, path, slim, label){
  const store = load(key), todo = ids.filter(i=>!(i in store));
  let done = 0, next = 0;
  $('#bar').hidden = false;
  const worker = async()=>{while(next<todo.length){
    const id = todo[next++];
    let r;
    for(let t=0;t<3&&!r?.ok;t++) r = await fetch(API+path+'/'+id).catch(()=>null);
    if(!r?.ok) throw Error('No se pudo descargar '+path+'/'+id);
    store[id] = slim(await r.json());
    $('#bar').value = ++done/todo.length;
    $('#status').textContent = `${label}: ${done} de ${todo.length}`;
  }};
  try{await Promise.all(Array.from({length:12},worker))} finally{save(key,store)}
  return store;
}
let spP;
const species = () => spP ||= (async()=>{
  const all={};
  for(const [g,[a,b]] of GENS.entries()) Object.assign(all, await cached('sp-g'+(g+1), Array.from({length:b-a+1},(_,i)=>a+i), 'pokemon-species',
    s=>({from:+s.evolves_from_species?.url.split('/').at(-2)||0, leg:s.is_legendary||s.is_mythical, vars:s.varieties.filter(v=>!v.is_default).map(v=>[v.pokemon.name,+v.pokemon.url.split('/').at(-2)])}), 'Especies Gen '+(g+1)));
  return all;
})().catch(e=>{spP=null;throw e});
function finalists(sp,gens,mode){
  const special=Festival.pick(sp,gens,mode); if(special) return special;
  const parents=new Set(Object.values(sp).map(s=>s.from)), out=[];
  for(const [k,s] of Object.entries(sp)){
    const n=+k, special=s.leg||ULTRA.includes(n)||PARADOX.includes(n);
    if(mode!=='caos'&&special!==(mode==='leyendas')) continue;
    if(parents.has(n)&&!REGIONAL_ONLY.includes(n)) continue;
    const add=(id,g)=>gens.includes(g)&&out.push({id,g});
    add(n,GENS.findIndex(([a,b])=>n>=a&&n<=b));
    for(const [name,id] of s.vars){
      const r=name.match(/-(alola|galar|hisui|paldea)/);
      if(r&&!/-cap$|totem|-zen|^(linoone|corsola|farfetchd|mr-mime)-galar|^qwilfish-hisui/.test(name)) add(id,REGION[r[1]]);
    }
  }
  return out;
}
const picked = () => [...document.querySelectorAll('#gens input:checked')].map(c=>+c.value);
const mode = () => $('[name=mode]:checked').value;
const slimMon = p => {return {id:p.id, name:nice(p.is_default?p.species.name:p.name.replace('-breed','')), types:p.types.map(t=>t.type.name), stats:p.stats.map(x=>x.base_stat), abil:p.abilities.map(a=>a.ability.name), moves:p.moves.map(m=>m.move.name), cry:p.cries?.latest||p.cries?.legacy||'',
  s:resolveSprites(p)}};
try{['br1-species','br1-mons','br1-mons2',...GENS.map((_,i)=>'br1-mon-g'+(i+1)),...GENS.map((_,i)=>'br1-mon-v2-modern-sprites-g'+(i+1)),...GENS.map((_,i)=>'br1-mon-v3-hybrid-sprites-g'+(i+1)),'br1-forms-v1'].forEach(k=>localStorage.removeItem(k))}catch{}
async function start(){
  const gens=picked();
  if(!gens.length) return $('#status').textContent='Activa al menos una generación.';
  $('#start').disabled = true;
  try{
    const list=finalists(await species(),gens,mode()), mons=[];
    if(list.length<2) throw Error('Con ese filtro no hay suficientes participantes');
    for(let g=0;g<9;g++){
      const ids=list.filter(x=>x.g===g).map(x=>x.id); if(!ids.length) continue;
      const c=await cached('mon-v4-combat-anim-g'+(g+1),ids,'pokemon',slimMon,'Pokémon Gen '+(g+1));
      mons.push(...ids.map(i=>c[i]));
    }
    if(['festival','mega','dynamax'].includes(mode())) await Festival.load(await species(),list.slice().sort((a,b)=>a.g-b.g),mons);
    moves = await cached('moves',[...new Set(mons.flatMap(m=>m.moves))],'move',m=>({n:m.names.find(x=>x.language.name==='es')?.name||nice(m.name),t:m.type.name,p:m.pp>1&&!BAN.has(m.name)?m.power||0:0,a:m.accuracy||100,c:m.damage_class.name,pr:m.priority,h:m.meta?.min_hits?(m.meta.min_hits+m.meta.max_hits)/2:1,d:m.meta?.drain||0,f:m.meta?.flinch_chance||0,s:m.meta?.ailment.name,sc:m.meta?.ailment_chance||0}),'Movimientos');
    createTournament(mons.map(makeMon));
  }catch(e){$('#status').textContent=e.message+'. Puedes volver a intentarlo; lo descargado se conserva.'}
  $('#start').disabled = false;
}

/* Repertorio */
const eff = (t,types) => types.reduce((m,d)=>{const [s,w,n='']=CHART[t.slice(0,3)]||['',''],k=d.slice(0,3);return m*(n.includes(k)?0:s.includes(k)?2:w.includes(k)?.5:1)},1);
const value = (p,m) => m.p*m.a/100*m.h*(p.types.includes(m.t)?1.5:1)*p.stats[m.c==='physical'?1:3]/100;
const coverage = (p,set) => Object.keys(CHART).reduce((sum,k)=>sum+Math.max(...set.map(m=>value(p,m)*eff(m.t,[k]))),0);
function makeMon(d){
  const p = {...d,stats:[...d.stats],statLineage:Object.fromEntries(KEYS.map(k=>[k,[d.name]])),steals:0,loot:0,history:[]};
  const pool = d.moves.map(n=>moves[n]).filter(m=>m&&m.p>=30&&m.c!=='status');
  p.set = [];
  while(p.set.length<4&&pool.length){
    const score = m => value(p,m)*(p.set.some(x=>x.t===m.t)?.4:1);
    pool.sort((a,b)=>score(b)-score(a));
    p.set.push(pool.shift());
  }
  if(!p.set.length) p.set=[{n:'Forcejeo',t:'none',p:50,a:100,c:'physical',pr:0,h:1,d:-25,f:0,sc:0}];
  return p;
}

/* Combate (nivel 50) */
const calc = (b,i) => i ? Math.floor((2*b+31)/2)+5 : Math.floor((2*b+31)/2)+60;
function damage(a,d,m,roll=.925,crit=false){
  const ph = m.c==='physical', A=a.abil, D=d.abil;
  if(D==='levitate'&&m.t==='ground'||D==='water-absorb'&&m.t==='water'||D==='volt-absorb'&&m.t==='electric'||D==='flash-fire'&&m.t==='fire') return 0;
  const e = eff(m.t,d.types); if(!e) return 0;
  let atk = calc(a.stats[ph?1:3],1)*(ph?a.stage:1), pow=m.p;
  if(ph&&(A==='huge-power'||A==='pure-power')) atk*=2;
  if(a.item===(ph?'band':'specs')) atk*=1.5;
  if(A==='technician'&&pow<=60) pow*=1.5;
  let x = Math.floor(Math.floor(22*pow*atk/calc(d.stats[ph?2:4],1))/50)+2;
  x *= roll*e*Festival.stab(a,m)*(crit?1.5:1);
  if(ph&&a.status==='burn') x*=.5;
  if(D==='thick-fat'&&(m.t==='fire'||m.t==='ice')) x*=.5;
  if(D==='multiscale'&&d.hp===d.max) x*=.5;
  return Math.max(1,Math.floor(x));
}
const fresh = p => ({...p,max:calc(p.stats[0],0),hp:calc(p.stats[0],0),stage:1,status:'',item:'',abil:''});
const best = (a,d) => a.set.reduce((x,m)=>damage(a,d,m)*m.a*m.h>damage(a,d,x)*x.a*x.h?m:x);
function prepare(p,o){
  const physical = o.stats[1]>o.stats[3];
  p.build = {abil:(physical&&p.abil.includes('intimidate'))?'intimidate':p.abil.find(a=>ABIL[a]&&a!=='intimidate')||p.abil.find(a=>ABIL[a])||p.abil[0]};
  const me={...fresh(p),abil:p.build.abil}, foe=fresh(o);
  const threat = damage(foe,me,best(foe,me))/me.max, m=best(me,foe);
  const s=p.stats[5], os=o.stats[5];
  p.build.item = threat>=.8&&s<=os&&p.build.abil!=='sturdy' ? 'sash' : s<os&&calc(s,5)*1.5>calc(os,5) ? 'scarf' : threat<.45 ? (m.c==='physical'?'band':'specs') : 'sitrus';
  if(T?.mech?.tera) p.build.tera=Festival.teraType(p);
}
function fight(pa,pb,record){
  const f=[pa,pb].map(p=>({...fresh(p),...p.build})), log=[]; let hit;
  const say = t => {if(!record) return; const hp=f.map(x=>Math.max(0,x.hp/x.max)); if(T?.mech) hp.fx=f.map(x=>({...x.fx})); log.push({t,hp})};
  if(T?.mech) Festival.setup(f,say);
  f.forEach((x,i)=>{if(x.abil==='intimidate'&&f[1-i].abil!=='inner-focus'){f[1-i].stage=2/3;say(`Intimidación de ${x.name} baja el Ataque de ${f[1-i].name}.`)}});
  const speed = x => calc(x.stats[5],5)*(x.item==='scarf'?1.5:1)*(x.status==='paralysis'?.5:1);
  for(let turn=1;turn<=100&&f[0].hp>0&&f[1].hp>0;turn++){
    say(`Turno ${turn}`);
    const acts = f.map((x,i)=>{const m=x.lock||best(x,f[1-i]);if(['band','specs','scarf'].includes(x.item))x.lock=m;const use=T?.mech?Festival.move(x,f[1-i],m):m;return {x,y:f[1-i],m:use,k:use.pr*1e5+speed(x)+Math.random()}}).sort((a,b)=>b.k-a.k);
    let flinch=null;
    for(const {x,y,m} of acts){
      if(x.hp<=0||y.hp<=0) continue;
      if(x===flinch){say(`${x.name} retrocede y no ataca.`);continue}
      if(x.status==='freeze'){if(Math.random()>.2){say(`${x.name} está congelado.`);continue}x.status=''}
      if(x.status==='paralysis'&&Math.random()<.25){say(`${x.name} está paralizado y no se mueve.`);continue}
      if(Math.random()*100>=m.a){say(`${x.name} falla ${m.n}.`);continue}
      if(m.z) Festival.used(x);
      let total=0;
      for(let h=0;h<Math.round(m.h)&&y.hp>0;h++){
        const crit=Math.random()<1/24;
        let n=damage(x,y,m,.85+Math.random()*.15,crit);
        if(n>=y.hp&&y.hp===y.max&&(y.abil==='sturdy'||y.item==='sash')){n=y.hp-1;say(`${y.name} aguanta con ${y.abil==='sturdy'?'Robustez':'Banda Focus'}.`);if(y.abil!=='sturdy')y.item=''}
        n=Math.min(n,y.hp);if(n>(hit?.n||0))hit={n,x:x.name,y:y.name,m:m.n};y.hp-=n;total+=n;
        if(crit&&n)say('Golpe crítico.');
      }
      const e=eff(m.t,y.types);
      say(`${x.name} usa ${m.n}: ${total} PS de daño${!total?' (no afecta)':e>1?' (muy eficaz)':e<1?' (poco eficaz)':''}.`);
      if(!total) continue;
      if(T?.mech) Festival.low(f,say);
      if(m.d){x.hp=Math.min(x.max,x.hp+Math.trunc(total*m.d/100));say(`${x.name} ${m.d<0?'sufre retroceso':'recupera PS'}.`)}
      if(y.hp>0){
        if(!y.status&&['paralysis','freeze','burn'].includes(m.s)&&Math.random()*100<m.sc){y.status=m.s;say(`${y.name} queda ${{paralysis:'paralizado',freeze:'congelado',burn:'quemado'}[m.s]}.`)}
        if(y.abil!=='inner-focus'&&Math.random()*100<m.f) flinch=y;
        if(y.item==='sitrus'&&y.hp<=y.max/2){y.hp+=Math.floor(y.max/4);y.item='';say(`${y.name} come su Baya Zidra.`)}
      }
    }
    f.forEach(x=>{if(x.status==='burn'&&x.hp>0&&f.every(z=>z.hp>0)){x.hp-=Math.floor(x.max/16);say(`${x.name} sufre por la quemadura.`)}});
    if(T?.mech) {Festival.endTurn(f,turn,say); Festival.low(f,say);}
  }
  const win = f[0].hp/f[0].max>=f[1].hp/f[1].max?0:1;
  say(`Gana ${f[win].name}.`);
  return {win,log,hit};
}

/* Robo */
function steal(w,l){
  const out=[], i=l.stats.indexOf(Math.max(...l.stats));
  if(l.stats[i]>w.stats[i]){
    out.push(`${w.name} roba ${STATS[i]} a ${l.name}: ${w.stats[i]} → ${l.stats[i]}.`);
    w.stats[i]=l.stats[i]; w.statLineage[KEYS[i]]=[...l.statLineage[KEYS[i]],w.name]; w.steals++; w.loot++;
  } else out.push(`Sin robo de estadística: ${STATS[i]} de ${l.name} (${l.stats[i]}) no supera a ${w.name} (${w.stats[i]}).`);
  let top={score:coverage(w,w.set)*1.01};
  for(const m of l.set) if(!w.set.some(x=>x.n===m.n)&&m.n!=='Forcejeo') w.set.forEach((old,j)=>{
    const set=w.set.with(j,m), score=coverage(w,set);
    if(score>top.score) top={score,set,old,m};
  });
  if(top.set){w.set=top.set;w.loot++;out.push(`Cambia ${top.old.n} por ${top.m.n} (de ${l.name}).`)}
  w.history.push(...out);
  return out;
}

/* Torneo */
function createTournament(mons){
  const size=2**Math.floor(Math.log2(mons.length)), extra=mons.length-size;
  mons.sort((a,b)=>bst(a)-bst(b));
  const low=shuffle(mons.slice(0,extra*2));
  T={size,all:[...mons],direct:mons.slice(extra*2),mech:Festival.config(),rounds:[],i:0};
  if(extra) addRound('Preliminar',low); else addRound(null,shuffle(T.direct));
  $('#inicio').hidden=true; $('#app').hidden=false; render();
}
function addRound(name,list){
  const matches=[];
  for(let i=0;i<list.length;i+=2) matches.push({a:list[i],b:list[i+1]});
  name ||= {2:'Final',4:'Semifinales',8:'Cuartos',16:'Octavos'}[list.length]||`Ronda de ${list.length}`;
  T.rounds.push({name,matches}); T.i=0;
}
const current = () => T.rounds.at(-1).matches[T.i];
function finish(win){
  const m=current(); if(m.w) return;
  m.w=win?m.b:m.a; m.notes=steal(m.w,win?m.a:m.b);
}
function advance(){
  clearTimeout(timer);
  const r=T.rounds.at(-1);
  if(++T.i<r.matches.length) return render();
  const winners=r.matches.map(m=>m.w);
  if(r.name==='Preliminar') addRound(null,shuffle([...T.direct,...winners]));
  else if(winners.length>1) addRound(null,winners);
  else T.i--;
  render();
}

/* Interfaz */
const TC = {normal:['Normal','#9a9a8a'],fire:['Fuego','#e8622c'],water:['Agua','#2f86d6'],electric:['Eléctrico','#e0b514'],grass:['Planta','#4c9e3f'],ice:['Hielo','#4fc3c9'],fighting:['Lucha','#b8433a'],poison:['Veneno','#8e47a3'],ground:['Tierra','#b08446'],flying:['Volador','#7d93d6'],psychic:['Psíquico','#e0527a'],bug:['Bicho','#8a9e22'],rock:['Roca','#9c8a52'],ghost:['Fantasma','#63559c'],dragon:['Dragón','#5b4fd0'],dark:['Siniestro','#5d5049'],steel:['Acero','#6c8b9e'],fairy:['Hada','#d678b0'],none:['—','#777']};
let V='lista', playing=false, from=0, early=false, speed=4;
const col = t => TC[t][1], tag = t => `<span class="type" style="background:${col(t)}">${TC[t][0]}</span>`;
const abil = a => ABIL[a]||nice(a);
const img = (p,back) => Sprites.tag(back?p.s.back:p.s.front,384);
const icon = p => Sprites.tag(p.s.front,128);
const chip = p => p ? `<button class="chip" data-p="${T.all.indexOf(p)}" style="border-color:${col(p.types[0])}">${icon(p)}${p.name}</button>` : '<div class="chip empty"></div>';
const odds = (m,i) => m.odds&&(early||m.w) ? m.odds[i]+'%' : '?';

function ready(){
  const m=current();
  if(m.w||m.odds) return;
  prepare(m.a,m.b);prepare(m.b,m.a);
  let n=0; for(let i=0;i<200;i++) n+=!fight(m.a,m.b).win;
  m.odds=[n/2,100-n/2];
}
function commit(){
  const m=current(); if(m.w) return;
  ready();
  m.r ||= fight(m.a,m.b,true);
  const {win,log}=m.r, w=win?m.b:m.a, l=win?m.a:m.b, stats=[...w.stats], set=w.set;
  const hit=log.findLast(e=>e.t.startsWith(w.name+' usa'));
  finish(win);
  const i=stats.findIndex((s,k)=>s!==w.stats[k]);
  Object.assign(m,{l, pct:m.odds[win], stat:i<0?null:[i,stats[i],w.stats[i]], gain:w.set.find(x=>!set.includes(x)), lost:set.find(x=>!w.set.includes(x)),
    how:`${hit?hit.t+' ':''}Terminó con ${Math.ceil(log.at(-1).hp[win]*calc(stats[0],0))} PS.`});
}
const done = () => T.rounds.at(-1).name==='Final'&&current().w;

function side(){
  const r=T.rounds.at(-1), m=current();
  if(V==='combate'){
    const f=[m.a,m.b], hide=!m.w;
    return `<div class="pair">${f.map(p=>`<div data-p="${T.all.indexOf(p)}" style="background:${col(p.types[0])}"><b>${p.name}</b><br>Hab. ${abil(p.build.abil)}<br>Obj. ${ITEMS[p.build.item]}</div>`).join('')}</div>
    <small>Probabilidad de ganar</small><div class="pair">${[0,1].map(i=>`<div class="box big">${odds(m,i)}<small>${hide&&!early?'por revelar':''}</small></div>`).join('')}</div>
    <div class="stats">${STATS.map((s,i)=>`<div><small>${s}</small><br><b>${m.a.stats[i]}</b> · <b>${m.b.stats[i]}</b></div>`).join('')}</div>
    <div class="pair">${f.map(p=>`<div class="moves">${p.set.map(x=>`<div class="box" style="border-left:4px solid ${col(x.t)}">${x.n} <b>${x.p}</b><small>${x.d<0?'retroceso':x.d>0?'drena PS':x.f?x.f+'% amedrentar':x.sc&&x.s!=='none'?x.sc+'% estado':'sin efectos'}</small></div>`).join('')}</div>`).join('')}</div>`;
  }
  const all=T.rounds.flatMap(x=>x.matches), played=all.filter(x=>x.w), last=played.at(-1);
  const head=`<div class="alive"><strong>${T.all.length-played.length}</strong><span>Quedan en pie<br><small>${r.name}, combate ${T.i+1} de ${r.matches.length}</small></span></div>`;
  if(!last) return head+`<div class="box"><h3>Arranca el torneo</h3>El que gana se lleva la mejor estadística del rival (si supera la suya) y un ataque de cobertura.</div>`;
  const w=last.w;
  return head+`<div class="box"><div class="who" data-p="${T.all.indexOf(w)}">${img(w)}<span><b>${done()?'Campeón: ':''}${w.name}</b><br><small>le ganó a ${last.l.name}</small></span></div>
  <div class="prob"><strong>${last.pct}%</strong> probabilidad de ganar antes del combate</div>
  <div class="pair"><div class="box gold"><small>Stat robada</small><br>${last.stat?`${STATS[last.stat[0]]}<br><b class="big">${last.stat[1]} → ${last.stat[2]}</b><br><small>Origen: ${w.statLineage[KEYS[last.stat[0]]].slice(0,-1).join(' → ')}</small>`:'Ninguna'}</div>
  <div class="box gold"><small>Ataque robado</small><br>${last.gain?`<b>${last.gain.n}</b><br><small>reemplaza a ${last.lost.n}</small>`:'Ninguno'}</div></div>
  <div class="box"><small>Cómo ganó</small><br>${last.how}</div></div>`;
}

function list(){
  return `<div class="grid">${T.rounds.at(-1).matches.map((m,j)=>`<div class="duel ${j===T.i?'now':''}">
  <div class="vsrow" style="background:linear-gradient(90deg,${col(m.a.types[0])}88,#18233f,${col(m.b.types[0])}88)">${chip(m.a)}<b>VS</b>${chip(m.b)}</div>
  <small>${m.w?'Ganó '+m.w.name:j===T.i?'Próximo combate':'Pendiente de jugarse'}</small></div>`).join('')}</div>`;
}
function cuadro(){
  const main=T.rounds.filter(r=>r.name!=='Preliminar'), size=T.size;
  const start=from&&from<=size?from:Math.min(64,size/2**Math.max(0,main.length-1));
  const cols=[];
  for(let n=start;n>=2;n/=2){
    const r=main[Math.log2(size/n)];
    cols.push(r?r.matches.flatMap(m=>[m.a,m.b]):Array(n).fill());
  }
  const half=(c,h)=>`<div class="col">${c.slice(h*c.length/2,(h+1)*c.length/2).map(chip).join('')}</div>`;
  return `<p class="sizes">Ver desde: ${[0,64,32,16,8].filter(n=>n<=size).map(n=>`<button data-from="${n}" class="${from===n?'on':''}">${n||'Automático'}</button>`).join('')}</p>
  <div class="tree">${cols.map(c=>half(c,0)).join('')}<div class="col cup">🏆${done()?chip(current().w):''}</div>${cols.map(c=>half(c,1)).reverse().join('')}</div>`;
}
function versus(){
  const m=current();
  return `<div class="versus">${[m.a,m.b].map((p,i)=>`<div style="background:${col(p.types[0])}"><small>Probabilidad de ganar</small><span class="big">${odds(m,i)}</span>${img(p)}<h2>${p.name}</h2><p>${p.types.map(tag).join(' ')}</p><div class="box">Habilidad: <b>${abil(p.build.abil)}</b><br>Objeto: <b>${ITEMS[p.build.item]}</b></div></div>`).join('')}<b class="vs">VS</b></div>`;
}
function arena(){
  const m=current();
  return `<div class="arena"><div class="ticker"><span>${`◆ ${m.a.name} VS ${m.b.name} ◆ UN SOLO COMBATE ◆ MUNDIAL POKÉMON `.repeat(8)}</span></div>${[m.a,m.b].map((p,i)=>`${HUD.box(p,i)}<div class="mon m${i}" id="mon${i}">${Sprites.combat(p,!i)}</div>`).join('')}</div><div id="msg">¡Empieza el combate!</div>`;
}
function result(m){
  const s=m.stat;
  $('#ficha').innerHTML=`<div class="loot">${img(m.w)}<h2>¡Gana ${m.w.name}!</h2></div>
  <div class="box gold"><small>Estadística robada a ${m.l.name}</small><b>${s?`${STATS[s[0]]}: ${s[1]} → ${s[2]} (+${s[2]-s[1]})`:'No se robó ninguna estadística'}</b></div>
  <div class="box gold"><small>Ataque robado a ${m.l.name}</small><b>${m.gain?`${m.gain.n}, reemplaza a ${m.lost.n}`:'No se robó ningún ataque'}</b></div>
  <form method="dialog"><button class="main">Continuar</button></form>`;
  if(!$('#ficha').open) $('#ficha').showModal();
}
function watch(){
  const m=current(); m.r=fight(m.a,m.b,true);
  playing=true; V='combate'; render();
  const max=[m.a,m.b].map(p=>calc(p.stats[0],0)), prev=[1,1], r=T.rounds.at(-1);
  const later=(f,ms)=>timer=setTimeout(f,ms);
  const wipe=()=>document.body.insertAdjacentHTML('beforeend','<div class="wipe" onanimationend="this.remove()"></div>');
  let k=0;
  const paint=hp=>hp.forEach((h,i)=>{
    const top=max[i]*(T.mech?Festival.show(i,hp.fx?.[i]):1);
    HUD.update(i,h,top);
    if(h<prev[i]) HUD.impact(i);
    if(h<prev[i]) $('#mon'+i).insertAdjacentHTML('beforeend',`<span class="dmg">${Math.round((prev[i]-h)*top)}</span>`);
    prev[i]=h;
  });
  const step=()=>Dialog.play(m,paint,()=>{
    commit();
    Dialog.ending(m,()=>{playing=false;chrome();result(m)});
  });
  const enter=()=>{
    $('#view').innerHTML=arena(); paint([1,1]); AudioManager.playCry(m.a);
    $('#mon1').style.visibility='hidden';
    Dialog.type(`¡${m.a.name} salta al campo!`);
    later(()=>{$('#mon1').style.visibility='';AudioManager.playCry(m.b);$('#mon1').style.animation='none';$('#mon1').offsetWidth;$('#mon1').style.animation='';Dialog.type(`¡Y enfrente, ${m.b.name}!`);later(step,2200)},1800);
  };
  $('#view').innerHTML=`<div class="next"><h2>Siguiente combate</h2><small>${r.name}, ${T.i+1} de ${r.matches.length}</small><div><figure>${img(m.a)}${m.a.name}</figure><b>VS</b><figure>${img(m.b)}${m.b.name}</figure></div></div>`;
  later(()=>{wipe();later(()=>{$('#view').innerHTML=versus();later(()=>{wipe();later(enter,500)},3000)},500)},2600);
}
function chrome(){
  const names=T.rounds[0].name==='Preliminar'?['Previa']:[];
  const count=names.map(()=>T.rounds[0].matches.length);
  for(let n=T.size;n>=2;n/=2){names.push({64:'32avos',32:'16avos',16:'Octavos',8:'Cuartos',4:'Semis',2:'Final'}[n]||`Ronda de ${n}`);count.push(n/2)}
  $('#stages').innerHTML=names.map((s,i)=>`<div class="${i===T.rounds.length-1?'on':''}">${s}<small>${T.rounds[i]?.matches.filter(m=>m.w).length||0} de ${count[i]}</small></div>`).join('');
  $('#side').innerHTML=side();
  const m=current();
  $('#bottom').innerHTML=`${[['lista','Enfrentamientos'],['cuadro','Cuadro'],['combate','Combate'],['estadio','Estadio']].map(([k,t])=>`<button data-v="${k}" class="${V===k?'on':''}" ${playing?'disabled':''}>${t}</button>`).join('')}
  <span>${m.a.name} vs ${m.b.name}</span>
  <button id="instant" ${m.w?'disabled':''}>Simular</button>
  <button id="go" class="main" ${playing||done()?'disabled':''}>${playing?'En combate':done()?'Torneo terminado':m.w?'Siguiente combate':'Ver combate'}</button>
  <details><summary>Más</summary><div class="box"><button id="all" ${playing||done()?'disabled':''}>Simular ronda</button><button id="early">${early?'Ocultar':'Mostrar'} % antes</button><label>Velocidad <input id="speed" type="range" min="1" max="10" value="${speed}"></label><button id="new">Nuevo torneo</button></div></details>`;
}
function render(){
  clearTimeout(timer); Dialog.stop(); ready();
  $('#view').innerHTML=V==='lista'?list():V==='cuadro'?cuadro():V==='estadio'?'':versus();
  if(V==='estadio') $('#view').append($('#cv')||stadiumCanvas);
  chrome();
}
function sheet(p){
  $('#ficha').innerHTML=`<h2>${p.name}</h2>${lineage(p)}
<p>Ataques: ${p.set.map(m=>m.n).join(', ')}</p>${p.history.map(h=>`<p>${h}</p>`).join('')}<form method="dialog"><button>Cerrar</button></form>`;
  $('#ficha').showModal();
}
$('#gens').innerHTML=[6,160,257,445,503,658,724,815,908].map((id,i)=>`<label>${Sprites.tag(Sprites.modern(id),192)}<input type="checkbox" value="${i}" checked> Gen ${i+1}</label>`).join('');
document.addEventListener('input',e=>{if(e.target.id==='speed')speed=+e.target.value});
document.addEventListener('click',e=>{
  const b=e.target.closest('button,[data-p]'); if(!b) return;
  const d=b.dataset;
  if(b.id==='start') start();
  else if(d.p) sheet(T.all[d.p]);
  else if(d.v){V=d.v;render()}
  else if(d.from){from=+d.from;render()}
  else if(b.id==='instant'){clearTimeout(timer);const m=current();playing=false;commit();render();result(m)}
  else if(b.id==='go'){current().w?advance():watch()}
  else if(b.id==='all'){
    const r=T.rounds.at(-1);
    for(T.i=0;T.i<r.matches.length;T.i++) commit();
    T.i=r.matches.length-1; V='cuadro';
    done()?render():advance();
  }
  else if(b.id==='early'){early=!early;render()}
  else if(b.id==='new') location.reload();
});
