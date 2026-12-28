'use strict';
/* Paneles de vida estilo consola portátil */
const HUD=(()=>{
let fighters=[], frames=[];
const ms=()=>Math.max(160,Math.min(450,1800/speed));
function box(p,i){
  fighters[i]={name:p.name,status:''};
  return `<div class="gb g${i}"><div class="row"><b>${p.name.toUpperCase()}</b><span>Nv.50</span></div>
  <div class="row"><em>PS</em><div class="track"><i id="hp${i}" style="width:100%"></i></div></div>
  ${i===0?`<div class="num" id="ps${i}"></div>`:''}
  <div class="row tags">${p.types.map(tag).join('')}<span class="st" id="st${i}" hidden></span><span class="item" id="item${i}">${ITEMS[p.build.item]}</span>
  ${p.steals?`<span class="star" tabindex="0">★${p.steals}<div>${lineage(p)}</div></span>`:''}</div></div>`;
}
function update(i,h,max){
  const bar=$('#hp'+i);
  bar.style.transitionDuration=ms()+'ms';
  bar.style.width=h*100+'%';
  bar.className=h>.5?'':h>=.2?'mid':'low';
  const num=$('#ps'+i); if(!num) return;
  const to=Math.ceil(h*max), from=+(num.dataset.v??to), dur=ms();
  cancelAnimationFrame(frames[i]);
  let t0;
  const step=t=>{
    t0??=t; const k=Math.min(1,(t-t0)/dur), v=Math.round(from+(to-from)*k);
    num.dataset.v=v; num.textContent=`${v} / ${max}`;
    if(k<1&&num.isConnected) frames[i]=requestAnimationFrame(step);
  };
  frames[i]=requestAnimationFrame(step);
}
/* Lee estados y objetos gastados del registro, sin tocar el combate */
function note(text){
  fighters.forEach((f,i)=>{
    if(!text.startsWith(f.name+' ')) return;
    const rest=text.slice(f.name.length+1);
    if(rest.startsWith('queda ')) f.status={'paralizado.':'PAR','congelado.':'CON','quemado.':'QUE'}[rest.slice(6)]||f.status;
    else if(f.status==='CON'&&/^(usa|falla) /.test(rest)) f.status='';
    if(rest.includes('Baya Zidra')||rest.includes('Banda Focus')) $('#item'+i)?.remove();
    const s=$('#st'+i); if(s){s.hidden=!f.status;s.textContent=f.status;s.className='st '+f.status}
  });
}
/* Parpadeo del defensor y sacudida de cámara */
function impact(i){
  const msg=$('#msg'), strong=msg.dataset.raw?.includes('muy eficaz')||msg.dataset.crit;
  $('#mon'+i+' img')?.animate({opacity:[0,0,1,1],offset:[0,.5,.5,1]},{duration:130,iterations:3});
  const a=strong?5:3, r=()=>(Math.random()<.5?-a:a)+'px';
  $('.arena')?.animate({translate:['0 0',`${r()} ${r()}`,`${r()} ${r()}`,`${r()} ${r()}`,'0 0']},{duration:180});
}
return {box,update,note,ms,impact};
})();
