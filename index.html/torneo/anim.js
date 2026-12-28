'use strict';
/* Animación continua de los combatientes y estadio vivo */
(()=>{
const calm=matchMedia('(prefers-reduced-motion: reduce)');
let arena, bg, fx, clock=0, last=0, crowd=0, beam=0, hp=[1,1], acts=[], parts=[];
const rnd=(a,b)=>a+Math.random()*(b-a), ease=k=>(1-Math.cos(Math.PI*k))/2;
const fighters=()=>[current().a,current().b];
function typeColor(name){
  const z=name.match(/^(Z|Maxi|Gigamax) (.+)$/);
  const t=z?Object.keys(TC).find(k=>TC[k][0]===z[2]):fighters().flatMap(p=>p.set).find(m=>m.n===name)?.t;
  return TC[t||'none'][1];
}
/* Ganchos sobre el HUD (hud.js no cambia) */
const {update,impact,note}=HUD;
HUD.update=(i,h,max)=>{hp[i]=h;update(i,h,max)};
HUD.impact=i=>setTimeout(()=>{
  if(calm.matches) $('#mon'+i+' img')?.animate({opacity:[1,.6,1]},{duration:200});
  else impact(i);
},140); // coincide con el final de la embestida
HUD.note=text=>{
  note(text);
  const m=text.match(/^(.+?) (?:usa (.+): (\d+) PS|falla )/); if(!m) return;
  const i=fighters().findIndex(p=>p.name===m[1]); if(i<0) return;
  acts.push({i,t:clock,hit:+m[3]>0,color:m[2]&&typeColor(m[2])});
};

function layer(z){
  const c=document.createElement('canvas');
  c.style.cssText=`position:absolute;inset:0;width:100%;height:100%;pointer-events:none;z-index:${z}`;
  return c;
}
function size(c){
  const w=arena.clientWidth, h=arena.clientHeight, d=Math.min(2,devicePixelRatio||1);
  if(c.width!==Math.round(w*d)||c.height!==Math.round(h*d)){c.width=Math.round(w*d);c.height=Math.round(h*d)}
  const g=c.getContext('2d'); g.setTransform(d,0,0,d,0,0); g.clearRect(0,0,w,h); return [g,w,h];
}
function background(hot,dt){
  const [g,w,h]=size(bg), still=calm.matches;
  if(!still){beam+=dt*.35; crowd+=dt*(hot?11:5)}
  for(let i=0;i<4;i++){
    const x=w*(i+.5)/4+Math.sin(beam+i*1.7)*w*.14, lean=(i%2?-1:1)*w*.18;
    g.fillStyle=`rgba(255,245,190,${hot?.2:.09})`;
    g.beginPath(); g.moveTo(x-8,0); g.lineTo(x+8,0); g.lineTo(x+lean+55,h); g.lineTo(x+lean-55,h); g.fill();
  }
  g.fillStyle='#141a36cc';
  for(let x=8,n=0;x<w;x+=22,n++){
    const y=h*.45-(still?0:Math.max(0,Math.sin(crowd+n*2.3))*(hot?8:4));
    g.beginPath(); g.arc(x,y-13,6,0,7); g.fill(); g.fillRect(x-8,y-8,16,14);
  }
  g.fillStyle='#fff8';
  for(let n=0;n<28;n++){
    const x=(n*97.3+(still?0:Math.sin(clock*.6+n)*12))%w, y=h-((n*53.7+(still?0:clock*(6+n%5*2)))%h);
    g.fillRect(x,y,2,2);
  }
}
/* Respiración, embestida, retroceso y aura; el espejo ya viene en la imagen (mirrorBack) */
function pose(i,w,h){
  const mon=$('#mon'+i), img=mon?.querySelector('img'); if(!img) return;
  const p=fighters()[i], still=calm.matches;
  const mega=p.fest?.megas.find(f=>String(f.id)===mon.dataset.form);
  const types=mon.dataset.tera?[mon.dataset.tera]:mega?mega.types:p.types;
  const floats=types.includes('flying')||(mega?mega.abil:[p.build?.abil]).includes('levitate');
  const s=still?0:Math.sin(clock*2.4+i*2.1);
  let x=0, y=floats&&!still?Math.sin(clock*2+i*2.1)*4:0, rot=0;
  const dir=i?-1:1, up=i?1:-1; // hacia el centro: el jugador sube a la derecha
  for(const a of acts){
    const t=clock-a.t;
    if(a.i===i&&t<.32){
      const k=t<.14?ease(t/.14):1-ease((t-.14)/.18), dist=still?4:Math.min(80,w*.1);
      x+=dir*dist*k; y+=up*dist*.45*k;
    }
    if(a.i!==i&&a.hit&&t>=.14&&t<.4){
      const k=Math.sin((t-.14)/.26*Math.PI);
      x+=dir*-1*(still?2:8)*k; rot=still?0:-dir*4*k;
    }
  }
  const dmax=mon.classList.contains('dmax'), big=dmax?1.35:1;
  img.style.transformOrigin='50% 100%';
  img.style.transform=`translate(${x}px,${y}px) rotate(${rot}deg) scale(${(1-.015*s)*big*(img.dataset.mirror?-1:1)},${(1+.025*s)*big})`;
  const pulse=still?.5:(1+Math.sin(clock*2))/2;
  img.style.filter=dmax?`drop-shadow(0 0 ${6+pulse*10}px #ff2bbd) drop-shadow(0 0 ${12+pulse*16}px #e3353d)`:'';
}
/* Altura visible del sprite (0 a 1 desde arriba), calculada una vez por imagen */
const tops=new Map();
function topOf(img){
  if(!tops.has(img.src)){
    if(!img.complete||img.naturalWidth<8) return .1;
    let top=.1;
    try{
      const c=document.createElement('canvas'); c.width=c.height=64;
      const g=c.getContext('2d'); g.drawImage(img,0,0,64,64);
      const d=g.getImageData(0,0,64,64).data, n=d.findIndex((v,i)=>i%4===3&&v>12);
      if(n>=0) top=Math.floor(n/256)/64;
    }catch{}
    tops.set(img.src,top);
  }
  return tops.get(img.src);
}
function tera(g,i){
  const mon=$('#mon'+i), img=mon?.querySelector('img'); if(!img||!mon.dataset.tera) return;
  const r=img.getBoundingClientRect(), o=arena.getBoundingClientRect(), side=Math.min(r.width,r.height);
  const x=r.x-o.x+r.width/2, bottom=r.bottom-o.y, color=col(mon.dataset.tera);
  const spin=calm.matches?0:clock*.4, cy=bottom-side*.48;
  g.save(); g.strokeStyle=g.fillStyle=color; g.lineWidth=2;
  g.beginPath();
  for(let n=0;n<8;n++){const a=spin+n*Math.PI/4, k=side*(n%2?.5:.57); g.lineTo(x+Math.cos(a)*k,cy+Math.sin(a)*k)}
  g.closePath(); g.globalAlpha=.16; g.fill(); g.globalAlpha=.7; g.stroke();
  // corona: tres cristales sobre la parte superior
  // los GIF vienen recortados: su parte superior es la de la propia imagen
  const tall=img.classList.contains('combat')?Math.min(r.height,r.width*img.naturalHeight/(img.naturalWidth||1)):side*(1-topOf(img));
  const y=Math.max(30,bottom-tall-4), u=Math.max(7,side*.055);
  for(const [dx,s] of [[-1.7,.65],[1.7,.65],[0,1]]){
    const cx=x+dx*u, k=u*s;
    g.globalAlpha=.9; g.beginPath(); g.moveTo(cx,y-k*2.6); g.lineTo(cx+k,y-k*1.3); g.lineTo(cx,y); g.lineTo(cx-k,y-k*1.3); g.closePath(); g.fill();
    g.strokeStyle='#fff'; g.stroke();
  }
  g.restore();
}
function sparks(dt){
  const [g,w,h]=size(fx);
  tera(g,0); tera(g,1);
  for(const a of acts) if(a.hit&&!a.done&&clock-a.t>=.14){
    a.done=true; if(calm.matches) continue;
    const r=$('#mon'+(1-a.i))?.getBoundingClientRect(), o=arena.getBoundingClientRect(); if(!r) continue;
    for(let n=10+(Math.random()*7|0);n--;) parts.push({x:r.x-o.x+r.width/2,y:r.y-o.y+r.height*.55,vx:rnd(-150,150),vy:rnd(-170,60),age:0,color:a.color});
  }
  parts=parts.filter(p=>(p.age+=dt)<.45);
  for(const p of parts){
    p.vy+=300*dt; p.x+=p.vx*dt; p.y+=p.vy*dt;
    g.globalAlpha=1-p.age/.45; g.fillStyle=p.color; g.fillRect(p.x-3,p.y-3,6,6);
  }
  g.globalAlpha=1;
}
function frame(ms){
  requestAnimationFrame(frame);
  const dt=Math.min(.05,(ms-last)/1000||0); last=ms; clock+=dt;
  const el=document.querySelector('.arena'); if(!el||!el.clientWidth) return;
  if(el!==arena){
    arena=el; acts=[]; parts=[]; hp=[1,1];
    bg=layer(0); fx=layer(3); el.prepend(bg); el.append(fx);
  }
  const hot=Math.min(...hp)<.3||['Semifinales','Final'].includes(T.rounds.at(-1).name)||T.mech?.mode==='festival';
  acts=acts.filter(a=>clock-a.t<.5);
  background(hot,dt);
  pose(0,el.clientWidth,el.clientHeight); pose(1,el.clientWidth,el.clientHeight);
  sparks(dt);
}
requestAnimationFrame(frame);
})();
