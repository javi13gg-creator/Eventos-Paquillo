/* JJ: control inmediato desde Inicio, sin depender de navegar a otros apartados. */
window.NavidadQuick=(()=>{
'use strict';
const E=(t,x,c)=>{const n=document.createElement(t);if(x!=null)n.textContent=x;if(c)n.className=c;return n};
const ck=r=>{if(r.error)throw Error(r.error.message);return r.data};
const tones=[['classic','🔔 Señal clásica'],['fanfare','👑 Fanfarria'],['bells','🎄 Campanillas'],['alarm','🚨 Alarma'],['drum','🥁 Redoble'],['mystery','🕵️ Misterio'],['success','🏆 Victoria']];
const labels={idle:'En espera',playing:'▶ Reproduciendo',paused:'⏸ Pausado',ended:'Finalizado',loading:'Cargando',blocked:'⚠️ Bloqueado: pulsa Play en TV',error:'⚠️ Error de reproducción',unconfirmed:'Abierto · reproducción sin confirmar'};
const fmt=n=>{n=Math.max(0,Math.ceil(n||0));return Math.floor(n/60)+':'+String(n%60).padStart(2,'0')};
function confirmed(report,id,type){if(!report||!id||report[type+'_id']!==id)return null;return report[type]||null}
function mount({client,room,parent,control,getState,go,notify,phase6,phase7}){
 const root=E('section',null,'jj-quick-home stack');parent.append(root);
 const head=E('div',null,'jj-quick-head'),status=E('p','Conectando con la sala…','muted');head.append(E('h3','🎛️ Control rápido en directo'),E('span',room==='live'?'SESIÓN REAL':'ENSAYO','tag'));root.append(head,status);
 const grid=E('div',null,'jj-quick-grid');root.append(grid);
 let session=null,output=null,dj=null,report=null,assets=[],haveDJ=false,haveReport=false,loading=false,working=false,initial=false,lastRead=0,stopped=false,pollId=null,paintId=null,initError='';
 const err=E('p','','central-note');err.hidden=true;root.append(err);
 function note(t,bad=false){err.textContent=t;err.hidden=!t;err.classList.toggle('jj-media-error',bad);notify(t)}
 const run=async(fn)=>{if(working)return;working=true;paint();try{await fn();note('✓ Orden enviada');}catch(e){note(e.message||String(e),true)}finally{working=false;await poll();paint()}};
 function button(t,fn,cls){const b=E('button',t,cls);b.type='button';b.onclick=()=>run(fn);return b}
 function card(title){const box=E('div',null,'central-item jj-quick-card'),value=E('strong','Consultando…','jj-quick-value'),detail=E('p','','muted'),buttons=E('div',null,'buttons jj-quick-actions');box.append(E('h4',title),value,detail,buttons);grid.append(box);return {box,value,detail,buttons}}
 const select=()=>E('select');
 function options(s,items){const old=s.value,key=JSON.stringify(items);if(s.dataset.options===key)return;s.dataset.options=key;s.replaceChildren(...items.map(([v,t])=>new Option(t,v)));if(items.some(([v])=>v===old))s.value=old}
 const rpc6=async(a,p={})=>{const ok=ck(await client.rpc('nav6_control',{p_room:room,p_action:a,p}));if(ok!==true)throw Error('La orden no se ha aplicado; actualiza el estado')};
 const rpc7=async(a,v='')=>ck(await client.rpc('nav7_command',{p_room:room,p_action:a,p_value:v}));
 const rpc71=async(a)=>ck(await client.rpc('nav71_dj_set',{p_room:room,p_action:a,p_value:''}));
 const action=async(a)=>{if(!await control(a))throw Error('No se pudo aplicar la orden a la prueba. Revisa el estado.')};
 const tv=card('📺 Pantalla y prueba activa');
 const finish=button('⏹ Finalizar y quitar de TV',async()=>{
  const s=getState();if(!s)throw Error('La pantalla no está sincronizada');
  if(phase6&&session?.status==='playing'){if(session.active_round!==s.round_id)throw Error('La ronda oficial ha cambiado; revisa Juegos oficiales');await rpc6('finish');return}
  if(s.phase==='open')await action('close');
  if(s.phase!=='idle')await action('idle');
 },'danger');
 const close=button('Cerrar / revelar',()=>action('close'));const repeat=button('🔔 Repetir aviso',()=>action('repeat_alert'));const openGame=E('button','Ver juegos oficiales');openGame.type='button';openGame.onclick=()=>go('official');
 tv.buttons.append(finish,close,repeat,openGame);
 const timer=phase6?card('⏱ Cuenta atrás'):null;
 let timerStart,timerPause,timerStop,timerLaunch;
 if(timer){timerStart=button('▶ Iniciar',()=>rpc6('start'),'primary');timerPause=button('⏸ Pausar',()=>rpc6('pause'));timerStop=button('⏹ Detener',()=>rpc6('stop'),'danger');timerLaunch=button('🎰 Lanzar ahora',()=>rpc6('launch'),'primary');timer.buttons.append(timerStart,timerPause,timerStop,timerLaunch)}
 const music=phase7?card('🎧 Spotify de fondo'):null;
 let djPlay,djPause;
 if(music){djPlay=button('▶ Reproducir',()=>rpc71('play'),'primary');djPause=button('⏸ Pausar',()=>rpc71('pause'));music.buttons.append(djPlay,djPause)}
 const media=phase7?card('🎬 Vídeo / canción especial'):null;
 let mediaPick,mediaPlay,mediaStop,mediaReplay;
 if(media){mediaPick=select();media.box.insertBefore(mediaPick,media.buttons);mediaPlay=button('▶ Lanzar',()=>{if(!mediaPick.value)throw Error('Selecciona multimedia');return rpc7('play',mediaPick.value)},'primary');mediaStop=button('⏹ Quitar de TV',()=>rpc7('stop'),'danger');mediaReplay=button('↻ Repetir',()=>{if(!output?.media?.id)throw Error('No hay archivo para repetir');return rpc7('play',output.media.id)});media.buttons.append(mediaPlay,mediaStop,mediaReplay);mediaPick.onchange=paint}
 const sound=phase7?card('🔊 Avisos y sonidos'):null;
 let soundPick,soundPlay,soundStop;
 if(sound){soundPick=select();sound.box.insertBefore(soundPick,sound.buttons);soundPlay=button('🔊 Lanzar',()=>rpc7('sound',soundPick.value),'primary');soundStop=button('🔇 Silenciar',()=>rpc7('stop_sound'),'danger');sound.buttons.append(soundPlay,soundStop)}
 const emergency=button('⏸ Pausar celebración y quitar multimedia',async()=>{
  // Pausa el temporizador y Spotify primero; no cierra un juego ni adjudica puntos.
  const tasks=[];if(phase6&&session?.status==='running')tasks.push(['Temporizador',()=>rpc6('pause')]);if(haveDJ)tasks.push(['Spotify',()=>rpc71('pause')]);if(phase7)tasks.push(['Multimedia',()=>rpc7('stop')],['Avisos',()=>rpc7('stop_sound')]);const results=await Promise.allSettled(tasks.map(([,f])=>f()));const failures=results.flatMap((r,i)=>r.status==='rejected'?[tasks[i][0]+': '+(r.reason.message||r.reason)]:[]);if(failures.length)throw Error('Algunas órdenes no se aplicaron: '+failures.join(' · '));
 },'danger jj-quick-emergency');root.append(emergency,E('p','Pausar celebración no finaliza la prueba activa ni modifica puntos. Finalizar una prueba usa su cierre normal (los quizzes pueden adjudicar puntos).','muted'));
 const fresh=()=>report&&Date.now()-Date.parse(report.updated_at)<10000&&Date.now()-Date.parse(report.updated_at)>-10000;
 const enable=(b,ok)=>{if(b)b.disabled=working||!ok};
 function paint(){
  if(!root.isConnected)return;
  const s=getState(),active=s?.phase==='open',official=phase6&&session?.status==='playing';
  status.textContent=(fresh()?'🟢 TV conectada y confirmando estados':haveReport?'⚠️ TV sin confirmación reciente':'● Estado de órdenes · sin confirmación de TV')+(lastRead?' · '+new Date(lastRead).toLocaleTimeString('es-ES'):'')+(initError?' · '+initError:'');
  tv.value.textContent=!s?'Sin estado':s.phase==='idle'?'En espera':(active?'🔴 En ejecución · ':s.phase==='ranking'?'🏆 ':'Resultados · ')+(s.title||'Prueba');
  tv.detail.textContent=official?'Juego oficial JJ':s?.phase==='open'?(s.kind==='draw'?'Ruleta / sorteo':'Prueba en directo'):'Estado de la sala';
  enable(finish,s&&s.phase!=='idle'||official);enable(close,active&&!official);enable(repeat,active);openGame.disabled=working;
  if(timer){const st=session?.status;timer.value.textContent=st==='running'||st==='paused'?fmt(st==='running'?(Date.parse(session.deadline)-Date.now())/1000:session.remaining):st==='playing'?'Juego en curso':st==='finished'?'Detenida':st==='stopped'?'Sin iniciar':'Consultando…';timer.detail.textContent=st==='running'?'🟢 Cuenta atrás en marcha':st==='paused'?'⏸ Cuenta atrás pausada':st==='playing'?'Finaliza el juego para continuar':'Temporizador de los JJ';timerStart.textContent=st==='paused'?'▶ Reanudar':'▶ Iniciar';timerStart.onclick=()=>run(()=>rpc6(st==='paused'?'resume':'start'));enable(timerStart,!!session&&((st==='paused')||(['stopped','finished'].includes(st)&&!active)));enable(timerPause,st==='running');enable(timerStop,['running','paused'].includes(st));enable(timerLaunch,!!session&&!active&&st!=='playing'&&(room==='rehearsal'||['running','paused'].includes(st)))}
  const out=output||{},actual=fresh()?report.status:null;
  if(music){let v=actual&&actual.playlist_id===dj?.playlist_id&&actual.revision===dj?.revision?actual.dj:null;music.value.textContent=!haveDJ?'DJ no activado':!dj?'Consultando…':v?labels[v]||v:dj.enabled?'▶ Reproducción habilitada':'⏸ Pausa solicitada';music.detail.textContent=dj?.playlist_id==='64TQSQoedKLkFK7GzkTiWu'?'LosReyesDeLaNavidad':dj?'Playlist configurada':'Instala fase 7.1';if(dj?.enabled&&dj.auto_pause&&active)music.detail.textContent+=' · pausa automática durante el juego';if(haveDJ&&!v)music.detail.textContent+=' · sin confirmar';enable(djPlay,!!dj&&(!dj.enabled||v!=='playing'));enable(djPause,!!dj&&dj.enabled)}
  if(media){const v=confirmed(actual,out.media_id,'media');media.value.textContent=out.media?out.media.title||'Multimedia':'Sin multimedia especial';media.detail.textContent=out.media?(v?labels[v]||v:'Orden de reproducción enviada · sin confirmar'):'Puedes lanzar un archivo sin cerrar la prueba';options(mediaPick,[['','Seleccionar vídeo o canción'],...assets.map(x=>[x.id,(x.kind==='video'?'🎬 ':'🎵 ')+x.title])]);enable(mediaPlay,!!mediaPick.value);enable(mediaStop,!!out.media);enable(mediaReplay,!!out.media?.id)}
  if(sound){let recent=out.sound_at&&Date.now()-Date.parse(out.sound_at)<(out.sound?.tone?2300:22000),v=confirmed(actual,out.sound_id,'sound');sound.value.textContent=out.sound?.tone==='silence'||!out.sound?'Sin aviso':v?labels[v]||v:recent?'Aviso enviado · sin confirmar':'Último aviso enviado';sound.detail.textContent=out.sound?.title||tones.find(x=>x[0]===out.sound?.tone)?.[1]||'Efectos de los JJ';options(soundPick,[...tones,...assets.filter(a=>a.kind==='audio'&&['storage','direct'].includes(a.source)).map(a=>['asset:'+a.id,'🎵 '+a.title])]);enable(soundPlay,!!output);enable(soundStop,!!output)}
  enable(emergency,!!session&&phase6||phase7&&!!output||haveDJ&&!!dj);
 }
 async function poll(){
  if(loading||stopped||!root.isConnected)return;loading=true;
  const tasks=[];const q=(key,query)=>tasks.push([key,query]);
  if(phase6)q('session',client.from('nav6_session').select('status,deadline,remaining,active_round,active_game').eq('room',room).single());
  if(phase7){q('output',client.from('nav7_output').select('*').eq('room',room).single());if(!initial)q('assets',client.from('nav7_assets').select('id,title,kind,source').order('title'))}
  if(haveDJ)q('dj',client.from('nav71_dj').select('*').eq('room',room).single());
  if(haveReport)q('report',client.from('nav72_tv_status').select('status,updated_at').eq('room',room).maybeSingle());
  try{const results=await Promise.allSettled(tasks.map(([,p])=>p));let errors=[];for(let i=0;i<results.length;i++){const key=tasks[i][0],r=results[i];if(r.status==='rejected'||r.value.error){errors.push(key);if(key==='report')report=null;continue}const d=r.value.data;if(key==='session')session=d;if(key==='output')output=d;if(key==='assets')assets=d||[];if(key==='dj')dj=d;if(key==='report')report=d}initError=errors.length?'Sin actualizar: '+errors.join(', '):'';if(!errors.length){lastRead=Date.now();initial=true}}finally{loading=false;paint()}
 }
 (async()=>{try{if(phase7){const [a,b]=await Promise.all([client.rpc('nav71_ready'),client.rpc('nav72_ready')]);haveDJ=!a.error&&a.data===true;haveReport=!b.error&&b.data===true}await poll()}catch(e){note(e.message,true)}})();
 pollId=setInterval(()=>{if(!root.isConnected){stopped=true;clearInterval(pollId);clearInterval(paintId);return}if(!document.hidden)poll()},1800);paintId=setInterval(paint,500);
}
return {mount,confirmed};
})();