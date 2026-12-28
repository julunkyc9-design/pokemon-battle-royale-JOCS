'use strict';
/* Sprites unificados: resolución de URLs, recorte y dibujado */
function resolveSprites(data){
  const s=data?.sprites||{}, o=s.other||{}, v=s.versions||{}, show=o.showdown||{};
  /* Perfil retro: solo el estadio de inicio */
  const iconList=[
    [v['generation-vii']?.icons?.front_default,true],
    [v['generation-viii']?.icons?.front_default,true],
    [s.front_default,true],
    [o.home?.front_default,false]
  ].filter(x=>x[0]).map(([url,px])=>({url,px}));
  /* Perfil moderno: torneo. [frente, espalda, pixelado, espejo] */
  const chain=[
    [o.home?.front_default,o.home?.front_default,false,true],
    [o['official-artwork']?.front_default,o['official-artwork']?.front_default,false,true],
    [show.front_default,show.back_default,false,false],
    [s.front_default,s.back_default,true,false]
  ].filter(x=>x[0]);
  const front=chain.map(([url,,px])=>({url,px,flip:false}));
  // si una fuente no tiene espalda, se usa su frente en espejo
  const back=chain.map(([f,b,px,m])=>({url:b||f,px,flip:m||!b}));
  return {icon:iconList[0]?.url||'', iconPixelated:iconList[0]?.px??true,
    battleFront:front[0]?.url||'', battleBack:back[0]?.url||'', battlePixelated:front[0]?.px??false,
    mirrorBack:back[0]?.flip??false, iconList, front, back, ...combatSprites(data,show)};
}

/* Solo combate activo: GIF animados. Showdown de PokeAPI y, si falla, play.pokemonshowdown.com */
function showdownSlug(d){
  const name=d?.name||'', clean=t=>t.replace(/[^a-z0-9]/g,'');
  let base=d?.species?.name, suffix=name.match(/-(mega-[xyz]|mega|gmax|alola|galar|hisui|paldea)(?=-|$)/)?.[1];
  if(!base) return clean(name);
  if(!suffix) return clean(base);
  suffix=clean(suffix);
  if(name.includes('rapid-strike')) suffix='rapidstrike'+suffix;
  if(base==='tauros') suffix+=name.match(/-(combat|blaze|aqua)/)?.[1]||'';
  return clean(base)+'-'+suffix;
}
function combatSprites(d,show){
  const slug=showdownSlug(d), web='https://play.pokemonshowdown.com/sprites/';
  const chain=(api,dir)=>[api,slug&&web+dir+'/'+slug+'.gif'].filter(Boolean);
  const animFront=chain(show.front_default,'ani'), animBack=chain(show.back_default,'ani-back');
  return {combatAnimFront:animFront[0]||'', combatAnimBack:animBack[0]||'', animFront, animBack};
}

const Sprites=(()=>{
  const BLANK="data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='1' height='1'/%3E";
  const cache=new Map();
  const load=url=>new Promise((ok,no)=>{const i=new Image(); i.crossOrigin='anonymous'; i.onload=()=>ok(i); i.onerror=no; i.src=url});
  const smooth=(c,px)=>{c.imageSmoothingEnabled=!px; if(!px) c.imageSmoothingQuality='high'};
  /* Caja visible (sin margen transparente) */
  function bounds(i){
    const c=document.createElement('canvas'), w=c.width=i.naturalWidth, h=c.height=i.naturalHeight;
    const x=c.getContext('2d',{willReadFrequently:true}); x.drawImage(i,0,0);
    const d=x.getImageData(0,0,w,h).data;
    let l=w,t=h,r=-1,b=-1;
    for(let j=0;j<h;j++) for(let k=0;k<w;k++) if(d[(j*w+k)*4+3]>12){l=Math.min(l,k);r=Math.max(r,k);t=Math.min(t,j);b=j}
    return r<0?[0,0,w,h]:[l,t,r-l+1,b-t+1];
  }
  /* Canvas cuadrado de tamaño fijo, altura visible normalizada y pies abajo */
  function render({url,px,flip},size){
    const key=[url,size,flip].join('|');
    if(!cache.has(key)) cache.set(key,load(url).then(i=>{
      const [x,y,w,h]=bounds(i), targetHeight=size*.9, k=Math.min(targetHeight/h,size*.98/w);
      const c=document.createElement('canvas'); c.width=c.height=size;
      const g=c.getContext('2d'); smooth(g,px);
      if(flip){g.translate(size,0); g.scale(-1,1)}
      g.drawImage(i,x,y,w,h,(size-w*k)/2,size*.97-h*k,w*k,h*k);
      return c;
    }).catch(e=>{cache.delete(key);throw e}));
    return cache.get(key);
  }
  const urls=new WeakMap(); // canvas -> blob URL
  const toURL=c=>{if(!urls.has(c)) urls.set(c,new Promise(r=>c.toBlob(b=>r(URL.createObjectURL(b))))); return urls.get(c)};
  async function paint(el,list,size,i){
    if(!list[i]) return;
    try{el.src=await toURL(await render(list[i],size))}catch{onError(el,list,size,i)}
  }
  /* Salta al siguiente respaldo cuando una URL falla */
  function onError(el,list,size,i){paint(el,list,size,i+1)}
  function hydrate(el){
    const d=el.dataset.sp; if(!d) return; delete el.dataset.sp;
    const {list,size}=JSON.parse(decodeURIComponent(d));
    paint(el,list,size,0);
  }
  new MutationObserver(ms=>ms.forEach(m=>m.addedNodes.forEach(n=>{
    if(n.nodeType!==1) return;
    if(n.matches('img[data-sp]')) hydrate(n);
    n.querySelectorAll('img[data-sp]').forEach(hydrate);
  }))).observe(document.body,{childList:true,subtree:true});
  const tag=(list,size)=>`<img src="${BLANK}" data-sp="${encodeURIComponent(JSON.stringify({list,size})).replace(/'/g,'%27')}" alt="">`;
  /* URLs del repositorio por id, para pantallas sin datos de la API todavía */
  const ROOT='https://raw.githubusercontent.com/PokeAPI/sprites/master/sprites/pokemon/';
  const fake=id=>{
    const f=p=>({front_default:ROOT+p+id+'.png'});
    return resolveSprites({sprites:{...f(''),
      versions:{'generation-vii':{icons:f('versions/generation-vii/icons/')},'generation-viii':{icons:f('versions/generation-viii/icons/')}},
      other:{home:f('other/home/')}}});
  };
  const modern=id=>[{url:ROOT+'other/home/'+id+'.png',px:false}];
  /* Estadio: icono retro sin recortar; el respaldo HOME sí se recorta */
  async function stadium(id){
    for(const s of fake(id).iconList) try{
      return {img:s.px?await load(s.url):await render(s,128), iconPixelated:s.px};
    }catch{}
  }
  /* <img> sin pasar por canvas, para que el GIF se anime */
  function combat(p,back){
    const [first,...rest]=(back?p.s.animBack:p.s.animFront)||[];
    return `<img class="combat" src="${first||BLANK}" data-next="${rest.join('|')}" data-back="${back?1:''}" data-p="" alt="" onerror="Sprites.next(this)">`
      .replace('data-p=""',`data-still="${encodeURIComponent(JSON.stringify(back?p.s.back:p.s.front)).replace(/'/g,'%27')}"`);
  }
  /* Siguiente GIF; si no queda ninguno, battleFront / battleBack estáticos */
  function next(el){
    const rest=el.dataset.next.split('|').filter(Boolean);
    if(rest.length){el.src=rest.shift(); el.dataset.next=rest.join('|'); return}
    el.onerror=null; el.classList.remove('combat');
    const list=JSON.parse(decodeURIComponent(el.dataset.still));
    // el espejo lo aplica anim.js con scaleX(-1), solo en este respaldo sin vista trasera
    el.dataset.mirror=el.dataset.back&&list[0]?.flip?'1':'';
    paint(el,list.map(x=>({...x,flip:false})),384,0);
  }
  return {tag,stadium,modern,combat,next};
})();
