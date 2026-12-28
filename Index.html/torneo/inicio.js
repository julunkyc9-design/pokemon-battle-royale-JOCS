'use strict';
/* Volver a la pantalla de inicio sin recargar la página */
function returnToTitleScreen(){
  // 1) Fuegos artificiales y temporizadores pendientes
  Champion.close();
  clearTimeout(timer); Dialog.stop();
  // 2) Las fichas, llaves y resultados viven en T: al descartarlo, el próximo
  //    torneo crea fichas nuevas desde los datos base (makeMon)
  T=null; V='lista'; playing=false; from=0;
  // 3) Overlays y vistas del torneo
  document.querySelectorAll('dialog[open]').forEach(d=>d.close());
  document.querySelectorAll('.fx,.wipe').forEach(e=>e.remove());
  ['#view','#side','#bottom','#stages','#ficha','#podium'].forEach(s=>$(s).innerHTML='');
  $('#hist').hidden=true; $('#hist').lastChild.innerHTML=''; $('#tip').hidden=true;
  $('#app').hidden=true; $('#inicio').hidden=false;
  $('#inicio').prepend(stadiumCanvas); // pudo quedar en la vista "Estadio"
  $('#inicio').dispatchEvent(new Event('change')); // intro.js recrea a los caminantes, sin gradas
  $('#inicio').scrollTop=0; scrollTo(0,0);
  $('#bar').hidden=true; $('#status').textContent='';
  // 4) Música: modo, generaciones y volumen se conservan tal como están
  AudioManager.cancel(); // evita que la victoria cambie luego a "bracket"
  AudioManager.set('title');
}
addEventListener('click',e=>{if(e.target.closest('[data-home]')) returnToTitleScreen()});
