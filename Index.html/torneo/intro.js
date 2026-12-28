'use strict';
(()=>{
const cv=window.stadiumCanvas=$('#cv'), ctx=cv.getContext('2d'), H=360, TOP=178;
const rnd=(a,b)=>a+Math.random()*(b-a), pick=a=>a[Math.random()*a.length|0];
const rect=(c,x,y,w,h)=>{ctx.fillStyle=c;ctx.fillRect(x|0,y|0,w,h)};
const oval=(x,y,rx,ry,a=0,b=Math.PI*2)=>{ctx.beginPath();ctx.ellipse(x,y,rx,ry,0,a,b)};
let W=640, stars=[], crowd=[], walkers=[], sp, last=0;
const spot=()=>({x:rnd(24,W-24),y:rnd(TOP+22,H-6)});

function resize(){
  W=Math.round(H*innerWidth/innerHeight);
  const S=Math.max(1,Math.min(3,Math.round(innerHeight*devicePixelRatio/H))); // resolución real de pantalla
  cv.width=W*S; cv.height=H*S; ctx.setTransform(S,0,0,S,0,0);
  stars=Array.from({length:W/9|0},()=>({x:rnd(0,W),y:rnd(0,70),p:rnd(0,6)}));
  crowd=[];
  for(let y=78,row=0;y<148;y+=11,row++) for(let x=(row%2)*5;x<W;x+=10)
    crowd.push({x,y,shirt:pick(['#e3353d','#3f86c9','#ffc83d','#4caf6a','#b56ad0','#eee']),skin:pick(['#f1c9a5','#c98d63','#8d5a3b']),j:0});
  walkers.forEach(w=>Object.assign(w,spot(),{tx:spot().x}));
}
function setWalkers(){
  if(!sp) return;
  walkers=finalists(sp,picked(),mode()).map(({id})=>{
    const t=spot(), w={img:null};
    Sprites.stadium(id).then(r=>r&&Object.assign(w,r));
    return Object.assign(w,{id,...spot(),tx:t.x,ty:t.y,wait:rnd(0,3),speed:rnd(14,30),flip:1,phase:rnd(0,6)});
  });
}
function stage(t){
  ['#070b22','#0a1030','#0e163d','#121d4b','#17245a'].forEach((c,i)=>rect(c,0,i*15,W,15));
  stars.forEach(s=>Math.sin(t*2+s.p)>-.6&&rect('#fff',s.x,s.y,1,1));
  rect('#242c52',0,74,W,80);
  for(const p of crowd){
    if(Math.random()<.004) p.j=t+.25;
    const y=p.y-(p.j>t?3:0);
    rect(p.shirt,p.x,y+4,7,7); rect(p.skin,p.x+1,y,5,4);
  }
  ctx.fillStyle='#ffffff17';
  [.15,.5,.85].forEach((f,i)=>{const x=W*f, to=x+Math.sin(t*.3+i*2)*W*.25;ctx.beginPath();ctx.moveTo(x,0);ctx.lineTo(to-45,H);ctx.lineTo(to+45,H);ctx.fill()});
  rect('#000',0,150,W,24); rect('#444c70',0,150,W,2); rect('#444c70',0,174,W,2);
  ctx.font="10px 'Press Start 2P', monospace"; ctx.fillStyle='#ffd83d'; ctx.textBaseline='middle';
  const msg='BATTLE ROYALE  •  KANTO A PALDEA  •  EL GANADOR ROBA STATS  •  ', len=ctx.measureText(msg).width;
  for(let x=-(t*40%len);x<W;x+=len) ctx.fillText(msg,x|0,163);
  for(let i=0;i*48<W;i++) rect(i%2?'#4f9a41':'#5cab4b',i*48,TOP-2,48,H-TOP+2);
  const cx=W/2, cy=(TOP+H)/2;
  ctx.fillStyle='#e3353d88'; oval(cx,cy,80,48,Math.PI); ctx.fill();
  ctx.fillStyle='#ffffff55'; oval(cx,cy,80,48,0,Math.PI); ctx.fill();
  ctx.strokeStyle='#efffe8'; ctx.lineWidth=3;
  ctx.strokeRect(10,TOP+8,W-20,H-TOP-16);
  ctx.beginPath();ctx.moveTo(cx,TOP+8);ctx.lineTo(cx,H-8);ctx.moveTo(cx-80,cy);ctx.lineTo(cx+80,cy);ctx.stroke();
  oval(cx,cy,80,48); ctx.stroke();
  ctx.fillStyle='#fff'; oval(cx,cy,14,9); ctx.fill(); ctx.stroke();
}
function frame(ms){
  if(!cv.getClientRects().length){requestAnimationFrame(frame);return}
  const t=ms/1000, dt=Math.min(.05,t-last); last=t;
  stage(t);
  const out=new Set((T?.rounds||[]).flatMap(r=>r.matches).filter(m=>m.w).map(m=>(m.w===m.a?m.b:m.a).id));
  for(const w of walkers) if(out.has(w.id)&&!w.seat) w.seat={x:rnd(14,W-14),y:rnd(96,148)};
  walkers.sort((a,b)=>(a.seat||a).y-(b.seat||b).y);
  for(const w of walkers){
    let hop=0;
    const i=w.img;
    // tamaño: icono retro a escala original (máx. 56); respaldo moderno a 44
    const big=i&&w.iconPixelated&&i.naturalWidth>68;
    const s=!i?0:!w.iconPixelated?44:big?56:i.naturalWidth, h=!i?0:!w.iconPixelated?44:big?56:i.naturalHeight;
    if(w.seat){if(i){ctx.imageSmoothingEnabled=!w.iconPixelated;ctx.imageSmoothingQuality='high';ctx.drawImage(i,w.seat.x-16|0,w.seat.y-24-Math.abs(Math.sin(t*5+w.phase))*4|0,32,32*h/s)}continue}
    if(w.wait>0) w.wait-=dt;
    else {
      const dx=w.tx-w.x, dy=w.ty-w.y, d=Math.hypot(dx,dy);
      if(d<2){const n=spot();w.tx=n.x;w.ty=n.y;w.wait=rnd(.4,2.5)}
      else {w.x+=dx/d*w.speed*dt;w.y+=dy/d*w.speed*dt;if(Math.abs(dx)>1)w.flip=dx>0?-1:1;hop=Math.abs(Math.sin(t*9+w.phase))*3}
    }
    ctx.fillStyle='#0005'; oval(w.x,w.y,12,4); ctx.fill();
    if(!i) continue;
    ctx.save(); ctx.translate(Math.round(w.x),Math.round(w.y-hop)); ctx.scale(w.flip,1);
    ctx.imageSmoothingEnabled=!w.iconPixelated; ctx.imageSmoothingQuality='high';
    ctx.drawImage(i,-s/2|0,-h+(big?12:3),s,h); ctx.restore();
  }
  requestAnimationFrame(frame);
}
addEventListener('resize',resize);
$('#inicio').addEventListener('change',setWalkers);
resize(); requestAnimationFrame(frame);
species().then(s=>{sp=s;setWalkers();if(!$('#start').disabled){$('#bar').hidden=true;$('#status').textContent=''}})
  .catch(e=>$('#status').textContent=e.message+'. Pulsa INICIAR TORNEO para reintentar.');
})();
