'use strict';
/* Cuadro de diálogo estilo consola portátil */
const Dialog=(()=>{
let token=0, id;
const hist=document.createElement('aside'); hist.id='hist'; hist.hidden=true;
hist.innerHTML='<button id="histclose">Cerrar</button><div></div>';
document.body.append(hist);
const list=hist.lastChild;
const note=t=>{const d=document.createElement('div');d.textContent=t;list.append(d);list.scrollTop=list.scrollHeight};
const stop=()=>{token++;clearTimeout(id)};
/* Escribe letra por letra y llama a then tras una pausa */
function type(text,then,blip){
  stop();
  const mine=token, box=$('#msg'); if(!box) return;
  box.classList.remove('ready'); box.textContent='';
  if(blip) AudioManager.sfx('blip');
  const ms=Math.max(8,Math.min(40,88/speed)); let n=0;
  const tick=()=>{
    if(mine!==token) return;
    box.textContent=text.slice(0,++n);
    if(n<text.length) id=setTimeout(tick,ms);
    else {box.classList.add('ready'); if(then) id=setTimeout(then,5000/speed)}
  };
  tick();
}
const chain=(items,end)=>{
  const [x,...rest]=items; if(!x) return end();
  x.before?.();
  if(x.text) type(x.text,()=>chain(rest,end),x.blip); else if(x.before) id=setTimeout(()=>chain(rest,end),HUD.ms()); else chain(rest,end);
};
/* Convierte el registro del combate en mensajes cortos */
function script(m,paint){
  const names=[m.a.name,m.b.name], out=[], prev=[1,1];
  let held=[], crit=false;
  for(const e of m.r.log){
    if(e.t==='Golpe crítico.'){crit=true;continue}
    if(e.t.includes(' aguanta con ')){held.push({text:'¡'+e.t.replace(/\.$/,'!'),before:()=>HUD.note(e.t)});continue}
    const use=e.t.match(/^(.+?) usa (.+): (\d+) PS de daño(.*)\.$/), miss=e.t.match(/^(.+?) falla (.+)\.$/);
    const c=crit, hit=()=>{$('#msg').dataset.crit=c?1:'';$('#msg').dataset.raw=e.t;paint(e.hp);HUD.note(e.t);note(e.t)};
    if(use){
      const [,who,move,,extra]=use, foe=names[who===names[0]?1:0];
      out.push({text:`¡${who} usó ${move}!`},{before:hit});
      if(extra.includes('muy eficaz')) out.push({text:'¡Es supereficaz!',blip:true});
      else if(extra.includes('poco eficaz')) out.push({text:'No es muy eficaz...'});
      else if(extra.includes('no afecta')) out.push({text:`No afecta a ${foe}...`});
      if(crit) out.push({text:'¡Un golpe crítico!',blip:true});
      out.push(...held); held=[]; crit=false;
    } else if(miss) out.push({before:hit,text:`¡${miss[1]} usó ${miss[2]}!`},{text:'¡Pero falló!'});
    else if(/^(Turno|Gana)/.test(e.t)) out.push({before:hit});
    else out.push({before:hit,text:e.t});
    e.hp.forEach((h,i)=>{if(h<=0&&prev[i]>0) out.push({text:`¡${names[i]} se debilitó!`});prev[i]=h});
  }
  return out;
}
function play(m,paint,end){
  list.textContent='';
  chain(script(m,paint),end);
}
function ending(m,end){
  const w=m.w.name, out=[];
  if(m.stat) out.push({text:`¡${w} robó ${STATS[m.stat[0]]} (${m.stat[2]}) de ${m.l.name}!`});
  if(m.gain) out.push({text:`¡${w} aprendió ${m.gain.n} de ${m.l.name}!`});
  if(!out.length) out.push({text:`¡${w} gana, pero no robó nada!`});
  out.forEach(x=>note(x.text));
  chain(out,end);
}
/* Botón de historial dentro del estadio */
const base=arena;
arena=()=>base().replace('<div class="arena">','<div class="arena"><button id="histbtn">Ver historial</button>');
addEventListener('click',e=>{
  if(e.target.id==='histbtn') hist.hidden=!hist.hidden;
  if(e.target.id==='histclose') hist.hidden=true;
});
return {type,play,ending,stop};
})();
