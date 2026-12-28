'use strict';
/* Música chiptune original. Opcional: audio/{title,bracket,battle,finals,victory}.mp3 */
const AudioManager=(()=>{
let cfg={vol:.5,mute:false,sfx:true};
try{Object.assign(cfg,JSON.parse(localStorage.getItem('br1-audio')))}catch{}
let ac, master, noise, state='', current, victoryTimer;
const files={};
['title','bracket','battle','finals','victory'].forEach(n=>{
  const a=new Audio(`audio/${n}.mp3`); a.preload='auto'; a.loop=n!=='victory';
  a.addEventListener('canplaythrough',()=>files[n]=a,{once:true});
});
/* Notas: semitonos sobre La; "." es silencio. 16 pasos por línea */
const P=s=>s.trim().split(/\s+/).map(x=>x==='.'?null:+x);
const TRACKS={
  title:{bpm:96,lead:P('3 . 7 . 10 . 7 . 8 . 12 . 10 . . . 5 . 8 . 12 . 8 . 10 . 7 . 3 . . .'),bass:P('-21 . -14 . -21 . -14 . -16 . -9 . -16 . -9 . -19 . -12 . -19 . -12 . -14 . -7 . -21 . -14 .'),drum:'h...h...h...h...'},
  bracket:{bpm:112,lead:P('0 . . 3 . . 7 . 5 . . 3 . . 2 . -2 . . 2 . . 5 . 3 . 2 . 0 . . .'),bass:P('-24 . -12 . -24 . -12 . -28 . -16 . -28 . -16 . -26 . -14 . -26 . -14 . -29 . -17 . -24 . -12 .'),drum:'k.h.s.h.k.h.s.hh'},
  battle:{bpm:160,lead:P('0 0 12 . 10 7 8 . 7 5 3 5 7 . 0 . 1 1 13 . 12 8 10 . 8 7 5 7 8 10 11 .'),bass:P('-24 -12 -24 -12 -24 -12 -24 -12 -28 -16 -28 -16 -26 -14 -26 -14 -23 -11 -23 -11 -23 -11 -23 -11 -28 -16 -28 -16 -29 -17 -25 -13'),drum:'k.hhs.hkk.hhs.hh'},
  victory:{bpm:150,lead:P('3 3 3 . 3 . -1 . 1 . 3 . 1 3 . .'),bass:P('-21 . -21 . -21 . -25 . -23 . -21 . -23 -21 . .'),drum:'k.k.k...k.k.kk..'}
};
const b=TRACKS.battle;
TRACKS.finals={bpm:184,lead:b.lead.map(n=>n===null?null:n+2),bass:b.bass.map(n=>n+2),drum:'khkhshkhkhkhshss'};

const level=()=>cfg.mute?0:cfg.vol;
function tone(type,freq,t,dur,vol,out,end){
  const o=ac.createOscillator(), g=ac.createGain();
  o.type=type; o.frequency.setValueAtTime(freq,t);
  if(end) o.frequency.exponentialRampToValueAtTime(end,t+dur);
  g.gain.setValueAtTime(vol,t); g.gain.exponentialRampToValueAtTime(.001,t+dur);
  o.connect(g).connect(out); o.start(t); o.stop(t+dur);
}
function hiss(t,dur,vol,out,hz){
  const s=ac.createBufferSource(), f=ac.createBiquadFilter(), g=ac.createGain();
  s.buffer=noise; f.type='highpass'; f.frequency.value=hz;
  g.gain.setValueAtTime(vol,t); g.gain.exponentialRampToValueAtTime(.001,t+dur);
  s.connect(f).connect(g).connect(out); s.start(t); s.stop(t+dur);
}
function synth(name){
  const tr=TRACKS[name], out=ac.createGain(), len=60/tr.bpm/2, hz=n=>440*2**(n/12);
  out.gain.setValueAtTime(0,ac.currentTime); out.gain.linearRampToValueAtTime(1,ac.currentTime+.4); out.connect(master);
  let i=0, next=ac.currentTime+.05;
  const id=setInterval(()=>{
    if(next<ac.currentTime) next=ac.currentTime;
    while(next<ac.currentTime+.15){
      if(name==='victory'&&i>=tr.lead.length) return clearInterval(id);
      const l=tr.lead[i%tr.lead.length], bs=tr.bass[i%tr.bass.length], d=tr.drum[i%tr.drum.length];
      if(l!==null) tone('square',hz(l),next,len*.9,.09,out);
      if(bs!==null) tone('triangle',hz(bs),next,len*.95,.22,out);
      if(d==='k') tone('triangle',150,next,.12,.3,out,40);
      if(d==='s') hiss(next,.12,.12,out,1500);
      if(d==='h') hiss(next,.04,.05,out,6000);
      next+=len; i++;
    }
  },25);
  return {volume(){},stop(){out.gain.cancelScheduledValues(ac.currentTime);out.gain.setValueAtTime(out.gain.value,ac.currentTime);out.gain.linearRampToValueAtTime(0,ac.currentTime+.4);setTimeout(()=>{clearInterval(id);out.disconnect()},450)}};
}
function file(a){
  let k=0, id;
  const fade=(to,then)=>{clearInterval(id);id=setInterval(()=>{k=to?Math.min(1,k+.1):Math.max(0,k-.1);a.volume=k*level();if(k===to){clearInterval(id);then?.()}},40)};
  a.currentTime=0; a.volume=0; a.play().catch(()=>{}); fade(1);
  return {volume(){a.volume=k*level()},stop(){fade(0,()=>a.pause())}};
}
function set(name){
  if(!ac||name===state) return;
  state=name; current?.stop();
  current=files[name]?file(files[name]):synth(name);
}
function victory(){
  if(!ac) return;
  set('victory'); clearTimeout(victoryTimer);
  victoryTimer=setTimeout(()=>{victoryTimer=0;set('bracket')},3800);
}
function sfx(kind){
  if(!ac||!cfg.sfx) return;
  const t=ac.currentTime;
  if(kind==='hit'){hiss(t,.12,.35,master,800);tone('square',220,t,.1,.2,master,80)}
  if(kind==='super'){hiss(t,.25,.5,master,400);tone('square',600,t,.25,.3,master,90)}
  if(kind==='steal')[0,4,7,12].forEach((n,i)=>tone('square',660*2**(n/12),t+i*.08,.15,.2,master));
  if(kind==='blip')tone('square',1560,t,.09,.18,master);
  if(kind==='faint')tone('square',500,t,.6,.3,master,50);
}
function unlock(){
  if(!ac){
    ac=new AudioContext(); master=ac.createGain(); master.gain.value=level(); master.connect(ac.destination);
    noise=ac.createBuffer(1,ac.sampleRate,ac.sampleRate);
    const d=noise.getChannelData(0); for(let i=0;i<d.length;i++) d[i]=Math.random()*2-1;
  }
  ac.resume();
}
function update(k,v){
  cfg[k]=v; try{localStorage.setItem('br1-audio',JSON.stringify(cfg))}catch{}
  if(master) master.gain.value=level();
  current?.volume();
}
function playCry(p,{rate=1}={}){
  if(cfg.mute||!p?.cry) return;
  try{const a=new Audio(p.cry); a.volume=cfg.vol; a.preservesPitch=false; a.playbackRate=rate; a.play().catch(()=>{})}catch{}
}
return {playCry,cfg,unlock,set,victory,sfx,update,busy:()=>!!victoryTimer,cancel(){clearTimeout(victoryTimer);victoryTimer=0}};
})();

/* Conexión con el torneo, sin modificar su código */
(()=>{
const A=AudioManager, box=document.createElement('div');
box.id='audio';
box.innerHTML=`<button id="mute" aria-label="Silenciar o activar el sonido"></button><input id="vol" type="range" min="0" max="1" step=".05" value="${A.cfg.vol}" aria-label="Volumen"><button id="fx"></button>`;
document.body.append(box);
const paint=()=>{$('#mute').textContent=A.cfg.mute?'🔇':'🔊';$('#fx').textContent=A.cfg.sfx?'FX sí':'FX no'};
paint();
box.addEventListener('click',e=>{
  if(e.target.id==='mute') A.update('mute',!A.cfg.mute);
  if(e.target.id==='fx') A.update('sfx',!A.cfg.sfx);
  paint();
});
$('#vol').addEventListener('input',e=>A.update('vol',+e.target.value));
['pointerdown','keydown'].forEach(n=>addEventListener(n,A.unlock,true));

let crowned=false;
setInterval(()=>{
  if(!$('#inicio').hidden) return A.set('title');
  const name=T.rounds.at(-1).name;
  if(playing){A.cancel();return A.set(name==='Final'||name==='Semifinales'?'finals':'battle')}
  if(done()&&!crowned){crowned=true;return A.victory()}
  if(!A.busy()) A.set('bracket');
},200);

const original=result;
result=m=>{
  original(m); A.victory();
  if(done()) crowned=true;
};
new MutationObserver(list=>list.forEach(r=>r.addedNodes.forEach(n=>{
  if(!n.classList?.contains('dmg')) return;
  A.sfx($('#msg').dataset.raw?.includes('muy eficaz')?'super':'hit');
  if($('#hp'+n.parentElement.id.slice(3)).style.width==='0%') {const p=current()[+n.parentElement.id.slice(3)?'b':'a'];setTimeout(()=>{A.sfx('faint');A.playCry(p,{rate:.72})},250)}
}))).observe($('#view'),{childList:true,subtree:true});
})();
