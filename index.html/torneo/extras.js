'use strict';
/* Linaje */
function lineage(p){
  const short=['PS','ATK','DEF','SPA','SPD','SPE'];
  return KEYS.map((k,i)=>{const c=p.statLineage[k];return `<div class="${c.length>2?'multi':''}">${short[i]} ${p.stats[i]}${c.length>1?` (${[...c].reverse().join(' &lt;- ')})`:''}</div>`}).join('');
}
(()=>{
const tip=document.createElement('div'); tip.id='tip'; tip.hidden=true;
const podium=document.createElement('dialog'); podium.id='podium';
document.body.append(tip,podium);
addEventListener('mouseover',e=>{
  const c=e.target.closest?.('.tree [data-p]'); tip.hidden=!c; if(!c) return;
  const p=T.all[c.dataset.p], r=c.getBoundingClientRect();
  tip.innerHTML=`<b>${p.name}</b>${lineage(p)}`;
  tip.style.left=Math.max(4,Math.min(r.left,innerWidth-270))+'px'; tip.style.top=Math.min(r.bottom,innerHeight-180)+'px';
});

/* Transferencia y batacazo */
const centre=i=>{const el=$('#mon'+i)||document.querySelectorAll('.versus>div img')[i];if(!el)return;const r=el.getBoundingClientRect();return [r.x+r.width/2,r.y+r.height/2]};
function animate(m){
  const wi=m.w===m.a?0:1, to=centre(wi), from=centre(1-wi), upset=m.pct<25;
  const texts=[];
  if(m.stat) texts.push(`+${['PS','ATK','DEF','SPA','SPD','SPE'][m.stat[0]]} ${m.stat[2]}`);
  if(m.gain) texts.push(m.gain.n);
  const move=to&&from&&texts.length;
  if(!move&&!upset) return Promise.resolve();
  const cv=document.createElement('canvas'); cv.className='fx'; cv.width=innerWidth; cv.height=innerHeight; document.body.append(cv);
  const c=cv.getContext('2d'); c.imageSmoothingEnabled=false; c.textAlign='center';
  const bits=upset?Array.from({length:160},()=>({x:Math.random()*cv.width,y:-Math.random()*cv.height,v:200+Math.random()*350,col:['#ffc83d','#e3353d','#3f86c9','#4caf6a','#fff'][Math.random()*5|0]})):[];
  const text=(s,x,y,size,col)=>{c.font=`${size}px 'Press Start 2P',monospace`;c.lineWidth=6;c.strokeStyle='#000';c.strokeText(s,x,y);c.fillStyle=col;c.fillText(s,x,y)};
  return new Promise(res=>{
    let t0, rang=false; const end=upset?3000:1500;
    const frame=ms=>{
      t0??=ms; const t=ms-t0, k=Math.min(1,t/1200);
      c.clearRect(0,0,cv.width,cv.height);
      for(const b of bits) c.fillStyle=b.col, c.fillRect(b.x|0,(b.y+b.v*t/1000*2)|0,8,8);
      if(move&&k<1){
        const x=from[0]+(to[0]-from[0])*k, y=from[1]+(to[1]-from[1])*k-Math.sin(k*Math.PI)*150;
        c.fillStyle='#ffd83d'; c.fillRect(x-8|0,y-8|0,16,16); c.fillStyle='#fff'; c.fillRect(x-4|0,y-4|0,8,8);
        texts.forEach((s,i)=>text(s,x,y-18-i*22,14,'#ffd83d'));
      }
      if(move&&k===1){
        if(!rang){rang=true;AudioManager.sfx('steal')}
        const f=(t-1200)/300;
        if(f<1){c.globalAlpha=1-f;c.fillStyle='#fff6b0';const s=40+f*180;c.fillRect(to[0]-s/2,to[1]-8,s,16);c.fillRect(to[0]-8,to[1]-s/2,16,s);c.globalAlpha=1}
      }
      if(upset&&(t/250|0)%2===0) text(`¡BATACAZO! ${m.pct}%`,cv.width/2,cv.height*.3,Math.min(30,cv.width/22),'#ff5a5a');
      if(t<end) requestAnimationFrame(frame); else {cv.remove();res()}
    };
    requestAnimationFrame(frame);
  });
}
let busy=false;
const show=result;
result=async m=>{
  busy=true; await animate(m); busy=false; show(m);
  if(m.pct<25) $('#ficha').insertAdjacentHTML('afterbegin',`<div class="upset">¡BATACAZO! ${m.pct}%</div>`);
};

/* Podio */
function awards(){
  const all=T.rounds.flatMap(r=>r.matches), champ=current().w;
  const thief=T.all.reduce((a,b)=>b.loot>a.loot?b:a);
  const up=all.reduce((a,b)=>b.pct<a.pct?b:a);
  const hit=all.map(m=>m.r.hit).filter(Boolean).reduce((a,b)=>b.n>a.n?b:a);
  const card=(t,h)=>`<div class="box gold"><h3>${t}</h3>${h}</div>`;
  podium.innerHTML=`<div class="awards">${card('Campeón',`${img(champ)}<b>${champ.name}</b>${lineage(champ)}`)}
  ${card('Mayor ladrón',`${img(thief)}<b>${thief.name}</b><p>${thief.loot} robos</p>`)}
  ${card('Batacazo del torneo',`${img(up.w)}<b>${up.w.name}</b><p>venció a ${up.l.name} con ${up.pct}%</p>`)}
  ${card('Golpe más fuerte',`<b>${hit.x}</b><p>${hit.m}: ${hit.n} PS a ${hit.y}</p>`)}</div><form method="dialog"><button class="main">Cerrar</button> <button type="button" class="main" data-home>Nuevo torneo</button></form>`;
  if(!podium.open) podium.showModal();
}
function check(){if(T&&done()&&!T.shown&&!busy&&!playing&&!$('#ficha').open){T.shown=true;window.Champion?Champion.show(awards):awards()}}
$('#ficha').addEventListener('close',check);

/* Avance automático */
function auto(){
  for(;;){
    const r=T.rounds.at(-1);
    let m=current();
    if(!m.w){
      ready();
      if((m.odds[0]>=40&&m.odds[0]<=60)||m.a.steals>=3||m.b.steals>=3) return watch();
      commit();
    }
    if(T.i===r.matches.length-1) break;
    T.i++;
  }
  if(done()){V='cuadro';render()} else advance();
}
const draw=chrome;
chrome=()=>{
  draw();
  const b=document.createElement('button');
  b.textContent=done()?'Premios':'Avanzar ronda (auto)'; b.disabled=playing;
  b.onclick=()=>done()?awards():auto();
  $('#go').before(b);
  setTimeout(check,50);
};
})();
