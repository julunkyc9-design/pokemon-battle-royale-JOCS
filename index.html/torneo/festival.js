'use strict';
/* Modo "Festival de Mecánicas": filtro, Mega, Dinamax/Gigamax y Movimiento Z */
const Festival=(()=>{
  const RX=/-(mega(-[xyz])?|gmax)$/;
  const boxes=()=>[...document.querySelectorAll('#mechs input')];
  const SOLO={mega:'mega',zmove:'z',dynamax:'dmax',tera:'tera'}, PLAIN=['std','leyendas','caos'];
  let saved=boxes().map(b=>b.checked), prev='std';
  $('#modes').addEventListener('change',()=>{
    const now=mode();
    if(PLAIN.includes(prev)&&!PLAIN.includes(now)) saved=boxes().map(b=>b.checked);
    boxes().forEach((b,i)=>{
      b.disabled=!!SOLO[now];
      b.checked=SOLO[now]?b.value===SOLO[now]:now==='festival'?true:saved[i];
    });
    $('#gmaxbox').hidden=now!=='dynamax';
    prev=now;
  });
  const config=()=>mode()==='festival'||SOLO[mode()]?{mode:mode(),...Object.fromEntries(boxes().map(b=>[b.value,b.checked]))}:null;
  /* Participantes por modo; null = reglas originales */
  function pick(sp,gens,m){
    if(m==='festival') return filter(sp,gens,RX);
    if(m==='mega') return filter(sp,gens,/-mega(-[xyz])?$/);
    if(m==='dynamax'&&$('#gmaxonly').checked) return filter(sp,gens,/-gmax$/,false);
    return SOLO[m]?finalists(sp,gens,'caos'):null;
  }

  /* Especies con Mega o Gigamax, con sus formas regionales */
  function filter(sp,gens,rx,regional=true){
    const out=[];
    for(const [k,s] of Object.entries(sp)){
      const n=+k; if(!s.vars.some(v=>rx.test(v[0]))) continue;
      const add=(id,g)=>gens.includes(g)&&out.push({id,g,sp:n});
      add(n,GENS.findIndex(([a,b])=>n>=a&&n<=b));
      for(const [name,id] of regional?s.vars:[]){
        const r=name.match(/-(alola|galar|hisui|paldea)/);
        if(r&&!RX.test(name)&&!/-cap$|totem|-zen/.test(name)) add(id,REGION[r[1]]);
      }
    }
    return out;
  }
  async function load(sp,list,mons){
    const speciesOf=x=>x.sp||(x.id<=1025?x.id:Object.keys(sp).find(k=>sp[k].vars.some(v=>v[1]===x.id)));
    const forms=list.map(x=>sp[speciesOf(x)].vars.filter(v=>RX.test(v[0])));
    const data=await cached('forms-v2',[...new Set(forms.flat().map(v=>v[1]))],'pokemon',slimMon,'Formas Mega y Gigamax');
    mons.forEach((m,i)=>{
      const get=re=>forms[i].filter(v=>re.test(v[0])).map(v=>data[v[1]]);
      const gmax=get(/-gmax$/);
      m.fest={megas:get(/-mega(-[xyz])?$/), gmax:gmax.find(g=>g.name.startsWith(m.name))||gmax[0]||null};
    });
  }

  const phys=x=>x.stats[1]>=x.stats[3];
  function zMove(x){
    const top=[...x.set].sort((a,b)=>value(x,b)-value(x,a))[0];
    const cat=top.c, k=cat==='physical'?1:3, t=top.t==='none'?x.types[0]:top.t;
    // Solo Z: según la potencia del movimiento base; Festival: según el ataque
    const scale=T.mech.mode==='zmove'?(top.p-40)/110:(x.stats[k]-50)/130;
    const p=Math.round(100+100*Math.min(1,Math.max(0,scale)));
    return {n:`Z ${TC[t][0]}`,t,p,a:100,c:cat,pr:0,h:1,d:0,f:0,sc:0,z:true};
  }
  const maxPower=p=>p<=40?90:p<=50?100:p<=60?110:p<=70?120:p<=100?130:p<=140?140:150;
  const toMax=(x,m)=>m.t==='none'?m:{...m,n:`${x.fx.gmax?'Gigamax':'Maxi'} ${TC[m.t][0]}`,p:maxPower(m.p),a:100,pr:0,h:1,d:0,f:0};

  /* Se llama dentro de fight(): primero un lado y enseguida el otro */
  function setup(f,say){
    const M=T.mech;
    f.forEach(x=>x.fx={});
    f.forEach(x=>{
      const {megas=[],gmax}=x.fest||{};
      if(M.mega&&megas.length){
        const score=g=>Math.max(...x.set.map(m=>value({types:g.types,stats:g.stats.map((v,i)=>x.statLineage[KEYS[i]].length>1?Math.max(v,x.stats[i]):v)},m)));
        const g=[...megas].sort((a,b)=>score(b)-score(a))[0];
        // las estadísticas robadas se conservan si superan a las de la forma Mega
        x.stats=g.stats.map((v,i)=>x.statLineage[KEYS[i]].length>1?Math.max(v,x.stats[i]):v);
        x.types=g.types; x.abil=g.abil.find(a=>ABIL[a])||g.abil[0]||x.abil;
        x.fx.mega=g;
        say(`¡${x.name} megaevoluciona!`);
      }
      if(M.dmax){
        x.max*=2; x.hp*=2; x.fx.dmax=3; x.fx.gmax=gmax;
        say(`¡${x.name} ${gmax?'Gigamaxiza':'Dinamaxiza'}!`);
      }
      if(M.z){x.z=zMove(x); x.fx.z=x.z.t; say(`${x.name} carga su Cristal Z ${TC[x.z.t][0]}.`)}
      if(M.tera&&M.mode==='tera') crystal(x,say);
    });
  }
  /* Teracristalización */
  function teraType(p){
    const main=p.types[0], cover=[...new Set(p.set.map(m=>m.t))].filter(t=>t!=='none'&&!p.types.includes(t));
    return Math.random()<.5||!cover.length?main:cover[Math.random()*cover.length|0];
  }
  function crystal(x,say){
    x.orig=x.types; x.types=[x.tera]; x.fx.tera=x.tera;
    say(`¡${x.name} se teracristalizó al tipo ${TC[x.tera][0]}!`);
  }
  /* En Festival se activa al quedar por debajo de la mitad de los PS */
  function low(f,say){
    if(T.mech.tera) f.forEach(x=>{if(!x.fx.tera&&x.hp>0&&x.hp<x.max/2) crystal(x,say)});
  }
  function stab(a,m){
    if(!a.fx?.tera) return a.types.includes(m.t)?(a.abil==='adaptability'?2:1.5):1;
    if(m.t===a.fx.tera) return a.orig.includes(m.t)?2:1.5;
    return a.orig.includes(m.t)?1.5:1;
  }
  function move(x,y,m){
    const base=x.fx.dmax?toMax(x,m):m;
    return x.z&&damage(x,y,x.z)>0 ? x.z : base; // si el rival es inmune, se guarda
  }
  function used(x){x.z=null; x.fx.z=null}
  function endTurn(f,turn,say){
    if(turn!==3) return;
    f.forEach(x=>{
      if(!x.fx.dmax) return;
      x.max/=2; x.hp=Math.ceil(x.hp/2); x.fx.dmax=0;
      if(x.hp>0) say(`${x.name} vuelve a su tamaño.`);
    });
  }

  /* Pantalla: sprite, aura, tipos e insignias. Devuelve el multiplicador de PS */
  function show(i,fx){
    const box=document.querySelector('.gb.g'+i), mon=$('#mon'+i);
    if(!fx||!box||!mon) return 1;
    const p=[current().a,current().b][i];
    const form=(fx.dmax&&fx.gmax)||fx.mega||p, key=String(form.id);
    if((mon.dataset.form||String(p.id))!==key){
      mon.querySelector('img').remove();
      mon.insertAdjacentHTML('afterbegin',Sprites.combat(form.s?.front?.length?form:p,!i));
      mon.dataset.form=key;
    }
    mon.classList.toggle('dmax',!!fx.dmax);
    let tags=box.querySelector('.fest');
    if(!tags){tags=document.createElement('div'); tags.className='fest'; box.append(tags)}
    const html=(fx.mega?'<span>MEGA</span>':'')+(fx.dmax?`<span>${fx.gmax?'GMAX':'DMAX'} ${fx.dmax}T</span>`:'')+(fx.z?`<span>Z ${TC[fx.z][0]}</span>`:'')+(fx.tera?`<span style="background:${col(fx.tera)}">TERA ${TC[fx.tera][0].toUpperCase()}</span>`:'');
    if(tags.innerHTML!==html) tags.innerHTML=html;
    mon.dataset.tera=fx.tera||'';
    const types=fx.tera?[fx.tera]:fx.mega?.types;
    if(types){
      box.querySelectorAll('.tags .type').forEach(e=>e.remove());
      box.querySelector('.tags').insertAdjacentHTML('afterbegin',types.map(tag).join(''));
    }
    return fx.dmax?2:1;
  }
  return {config,pick,load,teraType,low,stab,setup,move,used,endTurn,show};
})();
