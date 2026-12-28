'use strict';
/* Coronación del campeón: solo lee el estado del torneo, no lo modifica */
const Champion=(()=>{
const calm=matchMedia('(prefers-reduced-motion: reduce)');
const css=document.createElement('style');
css.textContent=`
#champion{width:100vw;height:100vh;height:100dvh;max-width:none;max-height:none;margin:0;padding:0;border:0;border-radius:0;overflow:auto;color:#fff;font-family:'Chakra Petch',sans-serif;background:radial-gradient(ellipse at 50% 110%,#ffc83d55,transparent 60%),#070d24e8}
#champion canvas.ch-sky{position:fixed;inset:0;width:100%;height:100%;pointer-events:none}
.ch-wrap{position:relative;min-height:100%;box-sizing:border-box;display:flex;flex-wrap:wrap;align-items:center;justify-content:center;gap:24px;padding:56px 16px 20px}
.ch-stage{position:relative;width:min(420px,100%);text-align:center}
.ch-stage::before,.ch-stage::after{content:'';position:absolute;top:-56px;bottom:20px;width:55%;pointer-events:none;background:linear-gradient(#fff3b055,#fff3b008);clip-path:polygon(44% 0,56% 0,100% 100%,0 100%);filter:blur(7px);transform-origin:50% 0;animation:ch-sway 5s ease-in-out infinite alternate}
.ch-stage::before{left:0;--a:-24deg}.ch-stage::after{right:0;--a:24deg;animation-delay:-2.5s}
@keyframes ch-sway{from{transform:rotate(var(--a))}to{transform:rotate(calc(var(--a)*.55))}}
.ch-mon{position:relative;z-index:1;height:clamp(170px,36vh,320px);margin-top:56px}
#champion .ch-mon img{position:absolute;left:50%;bottom:0;translate:-50% 0;margin:0;max-width:none;transform:none;animation:none}
#champion .ch-mon img.combat{image-rendering:pixelated}
.ch-crown{position:absolute;left:50%;margin-left:-55px;width:110px;height:80px;z-index:2;pointer-events:none}
.ch-step{position:relative;margin:auto;height:24px;background:linear-gradient(#ffe38a,#c8901c 18%,#4a3510);border-radius:4px 4px 0 0;box-shadow:0 0 18px #ffc83d55}
.ch-step:nth-of-type(2){width:60%}.ch-step:nth-of-type(3){width:80%}.ch-step:nth-of-type(4){width:100%}
.ch-card{position:relative;width:min(520px,100%);box-sizing:border-box;padding:16px;background:#0d142ef2;border:2px solid #ffc83d;border-radius:12px;box-shadow:0 0 30px #ffc83d44}
.ch-card h2{margin:0 0 8px;font:16px/1.5 'Press Start 2P',monospace;color:#ffc83d;text-align:center}
.ch-card p{margin:4px 0;text-align:center}
.ch-stat{display:grid;grid-template-columns:78px 34px 1fr;gap:2px 8px;align-items:center;margin:6px 0;font-size:13px}
.ch-track{height:9px;background:#26345c;border-radius:5px;overflow:hidden}.ch-track i{display:block;height:100%;background:#7fa3e0}
.ch-stat.won{color:#ffd85c}.ch-stat.won i{background:#ffc83d}.ch-stat small{grid-column:1/-1}
.ch-moves{display:grid;grid-template-columns:1fr 1fr;gap:6px;margin:12px 0}.ch-moves span{background:#18233f;border-left:4px solid;border-radius:4px;padding:6px 8px;font-size:13px}
.ch-btns{display:flex;flex-wrap:wrap;gap:8px;justify-content:center}
#champion #audio{position:fixed}
@media(prefers-reduced-motion:reduce){.ch-stage::before,.ch-stage::after{animation:none;transform:rotate(var(--a))}}`;
document.head.append(css);
const dlg=document.createElement('dialog'); dlg.id='champion'; dlg.setAttribute('aria-label','Campeón del torneo');
document.body.append(dlg);

const rnd=(a,b)=>a+Math.random()*(b-a), pick=a=>a[Math.random()*a.length|0];
const NAMES=['PS','ATQ','DEF','ATQ. ESP.','DEF. ESP.','VEL'];
let raf=0, sky, crown, img, podium, last, t, wait, rockets, sparks, colors, top=0;

/* Forma al terminar la final (misma regla que Festival.show) */
function winningForm(m){
  const i=m.w===m.a?0:1, fx=m.r?.log.at(-1).hp.fx?.[i];
  const f=(fx?.dmax&&fx.gmax)||fx?.mega;
  return f&&(f.s?.animFront?.length||f.s?.front?.length)?f:m.w;
}
function chain(c){
  const from=[...c].reverse().slice(1);
  if(from.length>3) from.splice(2,from.length-3,'…');
  return from.map(n=>'← '+n).join(' ');
}
function card(p){
  const wins=T.rounds.flatMap(r=>r.matches).filter(m=>m.w===p).length;
  const mode=$('[name=mode]:checked').parentElement.textContent.trim();
  return `<section class="ch-card"><h2>¡CAMPEÓN DEL TORNEO!</h2>
  <p><b>${p.name}</b></p><p>Modo ${mode}</p><p>Victorias: ${wins}. Robos: ${p.loot} (${p.steals} de estadística, ${p.loot-p.steals} de ataque)</p>
  ${KEYS.map((k,i)=>{const v=p.stats[i], c=p.statLineage[k], won=c.length>1;return `<div class="ch-stat ${won?'won':''}"><span>${NAMES[i]}</span><b>${v}</b><div class="ch-track"><i style="width:${Math.min(100,v/2.55)}%"></i></div>${won?`<small>${NAMES[i]} ${v} ${chain(c)}</small>`:''}</div>`}).join('')}
  <div class="ch-moves">${p.set.map(m=>`<span style="border-color:${col(m.t)}">${m.n} <b>${m.p}</b></span>`).join('')}</div>
  <div class="ch-btns"><button class="main" data-ch="podium">Ver podio y premios</button><button class="main" data-home>Nuevo torneo</button></div></section>`;
}

/* Sprite: ajusta el tamaño y mide dónde empieza lo visible */
function scanTop(el){
  const c=document.createElement('canvas'), w=c.width=el.naturalWidth, h=c.height=el.naturalHeight;
  const g=c.getContext('2d'); g.drawImage(el,0,0);
  const d=g.getImageData(0,0,w,h).data;
  for(let i=3;i<d.length;i+=4) if(d[i]>12) return Math.floor(i/4/w)/h;
  return 0;
}
function fit(){
  const w=img?.naturalWidth, h=img?.naturalHeight; if(!w||w<8) return;
  const box=img.parentElement, k=Math.min(box.clientHeight/h,box.clientWidth*.9/w);
  img.style.width=w*k+'px'; img.style.height=h*k+'px';
}
function measure(){
  fit(); top=0;
  const el=img; if(el.naturalWidth<8) return;
  try{top=scanTop(el)}catch{
    // GIF de otro origen: se mide una copia con CORS; si falla, se usa el borde de la imagen
    const copy=new Image(); copy.crossOrigin='anonymous';
    copy.onload=()=>{try{if(el===img) top=scanTop(copy)}catch{}};
    copy.src=el.src;
  }
}

function drawCrown(){
  const g=crown.getContext('2d');
  g.setTransform(2,0,0,2,0,0); g.clearRect(0,0,110,80);
  g.shadowColor='#ffc83d'; g.shadowBlur=14;
  const gold=g.createLinearGradient(15,10,95,70);
  gold.addColorStop(0,'#fff2a8'); gold.addColorStop(.45,'#ffc83d'); gold.addColorStop(1,'#a86f0c');
  g.fillStyle=gold; g.strokeStyle='#6b4506'; g.lineWidth=2;
  g.beginPath(); [[18,68],[10,22],[34,42],[55,8],[76,42],[100,22],[92,68]].forEach(q=>g.lineTo(...q)); g.closePath(); g.fill(); g.shadowBlur=0; g.stroke();
  const gem=(x,y,r,c)=>{g.fillStyle=c;g.beginPath();g.arc(x,y,r,0,7);g.fill();g.fillStyle='#fff';g.beginPath();g.arc(x-r/3,y-r/3,r/3,0,7);g.fill()};
  gem(55,56,7,'#e3353d'); gem(34,57,5,'#2f86d6'); gem(76,57,5,'#2f86d6');
  gem(10,22,4,'#e3353d'); gem(55,9,4,'#2f86d6'); gem(100,22,4,'#e3353d');
  // destello especular que recorre la corona
  g.globalCompositeOperation='source-atop';
  const x=(t*55)%220-40; g.fillStyle='#ffffff77';
  g.beginPath(); g.moveTo(x,0); g.lineTo(x+12,0); g.lineTo(x-12,80); g.lineTo(x-24,80); g.fill();
  g.globalCompositeOperation='source-over';
}
function placeCrown(){
  const bob=calm.matches?0:Math.sin(t*2.5)*5;
  crown.style.top=img.offsetTop+img.offsetHeight*top-80-6+bob+'px';
  drawCrown();
}

function burst(x,y){
  const n=28+(Math.random()*13|0), c=pick(colors), c2=pick(colors);
  for(let i=0;i<n;i++){
    const a=i/n*Math.PI*2, v=rnd(90,170);
    sparks.push({x,y,vx:Math.cos(a)*v,vy:Math.sin(a)*v,age:0,life:rnd(1,1.6),c:i%3?c:c2});
  }
}
function fireworks(dt){
  const w=sky.clientWidth, h=sky.clientHeight;
  if(sky.width!==w||sky.height!==h){sky.width=w;sky.height=h}
  const g=sky.getContext('2d'); g.clearRect(0,0,w,h);
  if(calm.matches){ // estallidos quietos y tenues
    g.globalAlpha=.5;
    [[.15,.22],[.85,.18],[.72,.72]].forEach(([x,y],j)=>{g.fillStyle=colors[j];for(let i=0;i<32;i++){const a=i/32*7,r=i%2?45:65;g.fillRect(w*x+Math.cos(a)*r,h*y+Math.sin(a)*r,3,3)}});
    return;
  }
  if((wait-=dt)<=0){
    wait=rnd(.45,.9);
    const left=Math.random()<.5, x=w*(left?rnd(.02,.3):rnd(.7,.98)), ty=h*rnd(.1,.45), time=rnd(.8,1.1);
    rockets.push({x,y:h,vx:(left?1:-1)*rnd(10,70),vy:(ty-h)/time,ty});
  }
  g.globalCompositeOperation='lighter'; g.lineCap='round';
  const trail=(p,c,len,size)=>{g.strokeStyle=c;g.lineWidth=size;g.beginPath();g.moveTo(p.x,p.y);g.lineTo(p.x-p.vx*len,p.y-p.vy*len);g.stroke()};
  rockets=rockets.filter(r=>{
    r.x+=r.vx*dt; r.y+=r.vy*dt; trail(r,'#ffe9a0',.06,3);
    if(r.y>r.ty) return true;
    burst(r.x,r.y); return false;
  });
  sparks=sparks.filter(p=>(p.age+=dt)<p.life);
  for(const p of sparks){
    p.vx*=1-dt*.9; p.vy=p.vy*(1-dt*.9)+80*dt; p.x+=p.vx*dt; p.y+=p.vy*dt;
    g.globalAlpha=1-(p.age/p.life)**2; trail(p,p.c,.07,2.5);
  }
  g.globalAlpha=1; g.globalCompositeOperation='source-over';
}
function frame(ms){
  const dt=Math.min(.05,(ms-last)/1000||0); last=ms; if(!calm.matches) t+=dt;
  fireworks(dt); placeCrown();
  raf=requestAnimationFrame(frame);
}

function close(){
  cancelAnimationFrame(raf); raf=0; rockets=[]; sparks=[];
  if($('#audio')) document.body.append($('#audio'));
  if(dlg.open) dlg.close();
  dlg.innerHTML='';
}
function show(openPodium){
  const m=current(), p=m.w, form=winningForm(m);
  podium=openPodium;
  dlg.innerHTML=`<canvas class="ch-sky" aria-hidden="true"></canvas><div class="ch-wrap"><div class="ch-stage"><div class="ch-mon"><canvas class="ch-crown" width="220" height="160" aria-hidden="true"></canvas>${Sprites.combat(form,false)}</div><div class="ch-step"></div><div class="ch-step"></div><div class="ch-step"></div></div>${card(p)}</div>`;
  sky=dlg.querySelector('.ch-sky'); crown=dlg.querySelector('.ch-crown'); img=dlg.querySelector('.ch-mon img');
  img.alt=form.name; img.addEventListener('load',measure);
  if($('#audio')) dlg.append($('#audio')); // el control de sonido sigue accesible
  dlg.showModal(); dlg.scrollTop=0;
  if(img.getAttribute('src').startsWith('data:')) Sprites.next(img); // sin GIF: battleFront
  AudioManager.set('bracket'); AudioManager.victory(); // reinicia el tema
  AudioManager.playCry(form.cry?form:p);
  colors=['#ffc83d','#3df2ff','#ff4fd8',col(form.types[0])];
  rockets=[]; sparks=[]; wait=0; t=0; last=0; top=0;
  cancelAnimationFrame(raf); raf=requestAnimationFrame(frame);
}
dlg.addEventListener('click',e=>{
  const a=e.target.closest('[data-ch]')?.dataset.ch;
  if(a==='podium'){close();podium()}
});
dlg.addEventListener('cancel',e=>{e.preventDefault();close();podium()}); // Esc
addEventListener('resize',()=>{if(dlg.open) fit()});
return {show,close};
})();
window.Champion=Champion;
