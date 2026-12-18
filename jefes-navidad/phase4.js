/* Fase 4 · multimedia privada, agenda de sorpresas y gala */
window.NavidadPhase4=(()=>{
 const el=(tag,txt,cls)=>{const n=document.createElement(tag);if(txt!=null)n.textContent=txt;if(cls)n.className=cls;return n};
 const check=r=>{if(r.error)throw r.error;return r.data};
 const btn=(txt,fn,notify,cls)=>{const b=el('button',txt,cls);b.type='button';b.onclick=async()=>{if(b.disabled)return;b.disabled=true;try{await fn()}catch(e){notify(e.message||String(e))}finally{b.disabled=false}};return b};
 const field=(title,control)=>{const n=el('label',title);n.append(control);return n};
 const choice=(items)=>{let n=el('select');for(const [v,t] of items)n.append(new Option(t,v));return n};
 const mime={'image/jpeg':'jpg','image/png':'png','image/webp':'webp','image/gif':'gif','audio/mpeg':'mp3','audio/mp4':'m4a','audio/wav':'wav','audio/x-wav':'wav','audio/ogg':'ogg','audio/webm':'webm','video/mp4':'mp4','video/webm':'webm'};
 function editMedia({client,game,notify}){
  let current=game?.media_path?{media_path:game.media_path,media_kind:game.media_kind,media_name:game.media_name||'Archivo adjunto'}:{};
  const wrap=el('div',null,'stack media-editor'), file=el('input');file.type='file';file.accept=Object.keys(mime).join(',');
  const status=el('p',current.media_path?'Archivo guardado: '+current.media_name:'Sin archivo adjunto','muted');
  wrap.append(el('strong','📷 Multimedia de la prueba'),el('p','Foto, audio o vídeo privado · máximo 25 MiB. Se proyecta únicamente en la TV (también hay vista previa de los Jefes).','muted'),file,status);
  file.onchange=()=>{status.textContent=file.files[0]?'Archivo seleccionado: '+file.files[0].name:current.media_path?'Archivo guardado: '+current.media_name:'Sin archivo adjunto'};
  wrap.append(btn('Quitar adjunto',()=>{current={};file.value='';status.textContent='Sin archivo adjunto'},notify));
  return {element:wrap,save:async()=>{
   let f=file.files[0];if(!f)return current;
   if(!mime[f.type])throw Error('Formato no admitido. Usa JPEG, PNG, WebP, GIF, MP3, WAV, M4A, OGG, MP4 o WebM.');
   if(!f.size||f.size>26214400)throw Error('El archivo supera el límite de 25 MiB o está vacío.');
   let path=crypto.randomUUID()+'.'+mime[f.type], kind=f.type.split('/')[0];
   status.textContent='Subiendo archivo privado…';
   check(await client.storage.from('navidad-media').upload(path,f,{contentType:f.type,upsert:false}));
   current={media_path:path,media_kind:kind,media_name:f.name.slice(0,200)};
   file.value='';status.textContent='Archivo guardado: '+current.media_name;return current;
  }};
 }
 function mediaScreen({client,mode,notify,onActivity=()=>{},isAlertVisible=()=>false}){
  if(!['tv','host'].includes(mode))return ()=>{};
  const stage=document.getElementById('stage'),box=el('section',null,'panel media-screen stack');box.hidden=true;const slot=mode==='tv'&&document.getElementById('tv-legacy-viewport');if(slot)slot.append(box);else stage.after(box);
  let desired=null,loaded=null,seq=0,player=null,loading=false,phase='idle';
  function reset(){seq++;loading=false;onActivity({legacyMedia:false});if(player&&typeof player.pause==='function'){player.pause();player.removeAttribute('src');player.load()}player=null;box.replaceChildren();box.hidden=true;document.body.classList.remove('media-active');loaded=null;}
  async function update(state){
   let id=state?.phase!=='idle'&&state?.phase!=='ranking'?state?.round_id||null:null;
   if(phase==='open'&&state?.phase==='closed'&&player&&typeof player.pause==='function')player.pause();phase=state?.phase||'idle';
   if(id!==desired){desired=id;reset()}
   if(!id||loaded===id||loading)return;
   loading=true;const token=seq;
   try{
    const data=check(await client.from('nav4_round_media').select('object_path,media_kind').eq('round_id',id).maybeSingle());
    if(token!==seq)return;
    if(!data){loaded=id;onActivity({legacyMedia:false});return}
    if(mode==='tv'&&data.media_kind!=='image'&&state.phase==='open')onActivity({legacyMedia:true});
    const signed=check(await client.storage.from('navidad-media').createSignedUrl(data.object_path,1800));
    if(token!==seq)return;
    let kind=data.media_kind;player=el(kind==='image'?'img':kind,null,'media-player');player.src=signed.signedUrl;
    if(kind==='image'){player.alt='Imagen de la prueba';player.decoding='async'}else{player.controls=true;player.preload='auto';if(kind==='video')player.playsInline=true;}
    player.addEventListener('error',()=>{if(token!==seq)return;notify('No se pudo reproducir el archivo. Prueba recargar el multimedia.');});
    box.replaceChildren(el('div',mode==='tv'?'MATERIAL DE LA PRUEBA':'VISTA PREVIA · SOLO JEFES','eyebrow'),player);
    if(kind!=='image'){
     if(mode==='tv'){const active=()=>{if(token===seq)onActivity({legacyMedia:true})},inactive=()=>{if(token===seq)onActivity({legacyMedia:false})};player.addEventListener('play',active);player.addEventListener('playing',active);player.addEventListener('pause',inactive);player.addEventListener('ended',inactive);player.addEventListener('error',inactive);}
     const hint=el('p','Pulsa reproducir en este dispositivo si el navegador bloquea el audio.','muted');
     box.append(btn('▶ Reproducir / repetir',async()=>{player.currentTime=0;await player.play()},notify),hint);
     if(mode==='tv'&&state.phase==='open'){
       const target=player;
       const autoplay=()=>{if(token!==seq||player!==target||phase!=='open')return;if(isAlertVisible()){setTimeout(autoplay,150);return}target.play().then(()=>{hint.hidden=true}).catch(()=>{hint.hidden=false})};setTimeout(autoplay,4500);
     }
    }
    box.append(btn('Recargar multimedia',()=>{const currentPhase=phase;reset();update({...state,phase:currentPhase})},notify));
    loaded=id;box.hidden=false;if(mode==='tv')document.body.classList.add('media-active');
   }catch(e){if(token===seq){onActivity({legacyMedia:false});notify('Multimedia: '+e.message)}}finally{if(token===seq)loading=false}
  }
  return update;
 }
 function runner({client,room,onLaunch,notify}){
  let running=false;
  async function tick(){if(running||document.hidden)return;running=true;try{const r=await client.rpc('nav4_tick',{p_room:room});if(r.error)throw r.error;if(r.data)await onLaunch()}catch(e){notify('Agenda: '+e.message)}finally{running=false}}
  const timer=setInterval(tick,4000);document.addEventListener('visibilitychange',()=>{if(!document.hidden)tick()});return timer;
 }
 function schedule({client,room,pane,games,notify}){
  const root=el('section',null,'stack'),list=el('div',null,'central-list'),status=el('p','Consultando estado…','central-note');pane.append(root);
  root.append(el('h3','⏰ Agenda de sorpresas'),el('p','Programa una prueba de la biblioteca. Solo se ejecutará si la agenda está armada, la TV o la central de esa sala está abierta y visible, y la pantalla está en espera. Si hay una prueba o resultados en pantalla, queda pendiente.','muted'),status);
  let armed=false;
  const toggle=btn('Activar agenda automática',async()=>{if(confirm(armed?'¿Desactivar los lanzamientos automáticos?':'¿Armar la agenda de esta sala? Las pruebas vencidas se lanzarán al volver a espera.')){check(await client.rpc('nav4_arm',{p_room:room,p_enabled:!armed}));await reload()}},notify,'primary');root.append(toggle);
  const game=choice([['','Selecciona una prueba'],...games.map(g=>[g.id,g.title])]),time=el('input');time.type='datetime-local';
  root.append(field('Prueba guardada',game),field('Fecha y hora local de este dispositivo',time),el('p','Zona horaria: '+Intl.DateTimeFormat().resolvedOptions().timeZone,'muted'),btn('Programar sorpresa',async()=>{
   const g=games.find(x=>x.id===game.value),d=new Date(time.value);
   if(!g||!time.value||!Number.isFinite(d.getTime())||d<=new Date())throw Error('Selecciona una prueba y una fecha futura');
   check(await client.rpc('nav4_schedule_add',{p_room:room,p_due:d.toISOString(),p_payload:{...g,game_id:g.id}}));notify('✓ Sorpresa programada');await reload()
  },notify,'primary'),btn('Actualizar agenda',()=>reload(),notify),list);
  let busy=false;
  async function reload(){if(busy)return;busy=true;try{
   const [ar,sr]=await Promise.all([client.from('nav4_armed').select('armed').eq('room',room).single(),client.from('nav4_schedule').select('id,due_at,payload,status,launched_at,error_message').eq('room',room).order('due_at')]);
   armed=check(ar).armed;const rows=check(sr);status.textContent=armed?'🟢 Agenda armada':'🔒 Agenda desarmada · no se lanzará nada automáticamente';toggle.textContent=armed?'Desactivar agenda automática':'Activar agenda automática';
   list.replaceChildren();if(!rows.length)list.append(el('p','No hay sorpresas programadas.','muted'));
   for(const q of rows){let c=el('div',null,'central-item');c.append(el('strong',q.payload.title),el('p',new Date(q.due_at).toLocaleString('es-ES')+' · '+({pending:'Pendiente',launched:'Lanzada',cancelled:'Cancelada',error:'Error'}[q.status]),'muted'));if(q.error_message)c.append(el('p',q.error_message,'muted'));if(q.status==='pending')c.append(btn('Cancelar',async()=>{if(confirm('¿Cancelar esta sorpresa?')){check(await client.rpc('nav4_schedule_cancel',{p_room:room,p_id:q.id}));await reload()}},notify,'danger'));list.append(c)}
  }catch(e){notify(e.message)}finally{busy=false}}
  reload();let timer=setInterval(()=>{if(!root.isConnected){clearInterval(timer);return}if(!document.hidden)reload()},5000);
 }
 function cupLink(client){
  // Otro plan puede coincidir con la cena. Evita abrir el primero de ese día.
  const link=el('a','Abrir Cuentacopas de la cena ↗','action');
  link.target='_blank';link.rel='noopener';link.hidden=true;
  client.from('group_events').select('id').eq('event_date','2026-12-19').eq('title','🎄 Cena de Navidad 2026').maybeSingle()
   .then(({data,error})=>{if(!error&&data?.id){link.href='../cuentacopas.html?event='+encodeURIComponent(data.id);link.hidden=false}})
   .catch(()=>{link.hidden=true});
  return link;
 }
 function cupGala({client,room,pane,control,notify,getState}){
  const box=el('section',null,'central-item'),status=el('p','Consultando el recuento…','muted'),list=el('div',null,'stack');
  box.append(el('strong','🍻 Cuentacopas · Resumen de la cena'),el('p','Cena de Navidad 2026. Cierre manual e independiente de los juegos. Los registros «Sin alcohol» no computan. La sesión de Cuentacopas sigue disponible tras el cierre.','muted'),status,list);
  box.append(cupLink(client));
  let snapshot=null,pending=false;
  async function load(close=false){
   const data=check(await client.rpc('nav_cuentacopas_gala',{p_close:close}));
   if(!data||typeof data.closed!=='boolean')throw Error('No se pudo consultar el recuento');
   snapshot=data;paint();
   return data;
  }
  async function act(fn){if(pending)return;pending=true;paint();try{await fn()}catch(e){status.textContent=e.message||String(e);notify(status.textContent)}finally{pending=false;buttons()}}
  const refresh=el('button','↻ Actualizar'),close=el('button','🔒 Cerrar recuento','danger'),project=el('button','📺 Lanzar resultados en TV','primary');
  for(const b of [refresh,close,project])b.type='button';
  refresh.onclick=()=>act(()=>load());
  close.onclick=()=>act(async()=>{if(!confirm('¿Cerrar definitivamente el recuento para la gala? Los cambios posteriores no modificarán esta copia.'))return;await load(true);notify('✓ Recuento cerrado y guardado');});
  project.onclick=()=>act(async()=>{
   const data=await load();if(!data.closed||!data.results?.length)throw Error('Cierra primero el recuento');
   if(getState?.()?.phase==='open')throw Error('Cierra primero la prueba actual');
   const medal=['','🥇','🥈','🥉'];
   const lines=[1,2,3].map(rank=>{const names=data.results.filter(x=>Number(x.rank)===rank).map(x=>x.name);return names.length?medal[rank]+' '+names.join(' · '):''}).filter(Boolean);
   if(!lines.length)throw Error('No hay resultados guardados');
   if(!confirm('¿Mostrar ahora el resumen de Cuentacopas en televisión?'))return;
   if(window.NavidadFinale?.showAward){await window.NavidadFinale.showAward({client,room,control,notify,getState},'🍻 Cuentacopas · resumen de la cena',window.NavidadFinale.rankRows(data.results.map(x=>({name:x.name,n:Number(x.count)}))),'registros');return;}
   const ok=await control('launch',{kind:'announcement',title:'🏆 Cuentacopas · Resumen de la cena',body:lines.join('\n'),seconds:0,points:0});
   if(ok===false)throw Error('No se ha podido proyectar. Revisa la prueba actual.');
   notify('✓ Resultados enviados a TV');
  });
  function buttons(){refresh.disabled=pending;close.disabled=pending||!snapshot?.session_exists||!!snapshot?.closed;project.disabled=pending||!snapshot?.closed;}
  function paint(){
   list.replaceChildren();if(snapshot?.closed){
    status.textContent='🔒 Cerrado · '+new Date(snapshot.closed_at).toLocaleString('es-ES',{timeZone:'Europe/Madrid',dateStyle:'short',timeStyle:'short'});
    for(const x of snapshot.results||[])list.append(el('p',x.rank+'. '+x.name+' · '+x.count+' registros','muted'));
   }else if(snapshot)status.textContent=snapshot.session_exists?'🟢 Sesión disponible · sin cerrar':'El recuento de la cena empieza con el primer registro.';
   buttons();
  }
  box.append(refresh,close,project);pane.append(box);paint();void act(()=>load());
 }
 function gala({client,room,pane,people,teams,games,history,mutate,launch,control,scores,notify,getState}){
  pane.append(el('h3','🏆 Gala de los Jefes'),el('p','Cread categorías, nominad candidatos, votad desde los móviles y anunciad el ganador. Las votaciones y los puntos son independientes. No se asignan premios automáticamente.','muted'));
  cupGala({client,room,pane,control,notify,getState});
  let name=el('input');name.placeholder='Ej. Premio al más impuntual';name.maxLength=200;
  let nominees=el('textarea');nominees.placeholder='Un nominado por línea (2–12)';let seconds=el('input');seconds.type='number';seconds.min=0;seconds.max=900;seconds.value='60';
  const selector=choice([['','Añadir nominado'],...people.filter(x=>x.active!==false).map(p=>[p.name,p.name]),...teams.map(t=>[t.name,'Equipo: '+t.name])]);
  selector.onchange=()=>{if(selector.value){let current=nominees.value.split('\n').map(x=>x.trim()).filter(Boolean);if(!current.includes(selector.value))nominees.value=[...current,selector.value].join('\n');selector.value=''}};
  pane.append(field('Nombre del premio',name),selector,field('Nominaciones',nominees),field('Duración de la votación (segundos)',seconds),btn('Guardar categoría',async()=>{let options=[...new Set(nominees.value.split(/\r?\n/).map(x=>x.trim()).filter(Boolean))],n=Number(seconds.value);if(!name.value.trim()||name.value.length>200||options.length<2||options.length>12||options.some(x=>x.length>120)||!Number.isInteger(n)||n<0||n>900)throw Error('Revisa el nombre, las nominaciones y el tiempo');
    let g={id:crypto.randomUUID(),kind:'vote',title:name.value.trim(),body:'Gala de los Jefes · vota por tu nominado favorito',options,seconds:n,points:0,correct:0,random:false,gala:true};
    await mutate('library',d=>d.games.push(g));
  },notify,'primary'));
  for(const g of games.filter(g=>g.gala)){
   let c=el('div',null,'central-item');c.append(el('strong',g.title),el('p',g.options.join(' · '),'muted'),btn('Abrir votación de gala',()=>launch(g),notify,'primary'));
   let h=history.find(x=>x.game_id===g.id&&x.closed_at&&Array.isArray(x.results)&&Array.isArray(x.options));
   if(h){let counts=h.results.map(Number),max=Math.max(0,...counts);let winners=max? h.options.filter((_,i)=>counts[i]===max):[];
    c.append(el('p',winners.length?(winners.length>1?'Empate: ':'Ganador: ')+winners.join(' · ')+' · '+max+' votos':'Sin votos registrados','muted'));
    if(winners.length)c.append(btn('📺 Proclamar resultado',async()=>{if(confirm('¿Mostrar el premio en televisión?')){if(window.NavidadFinale?.showAward)await window.NavidadFinale.showAward({client,room,control,notify,getState},'🏆 '+h.title,window.NavidadFinale.voteRanking(h),'votos');else await control('launch',{kind:'announcement',title:'🏆 '+h.title,body:(winners.length>1?'EMPATE · ':'GANADOR · ')+winners.join(' · '),seconds:0,points:0})}},notify))
   }pane.append(c);
  }
  pane.append(el('h3','👑 Gran final'),el('p','Revela el resultado de la clasificación real de esta sala. Si hay empate, se anuncia a todos los primeros.','muted'));
  for(const [k,label] of [['person','individual'],['team','por equipos']]){
   const ranking=scores(k);
   pane.append(btn('Proclamar ganador '+label,async()=>{if(!ranking.length||!ranking.some(x=>x.points!==0))throw Error('No hay puntuaciones para proclamar todavía');const top=ranking.filter(x=>x.points===ranking[0].points);if(confirm('¿Proclamar ganador '+label+' en televisión?')){if(window.NavidadFinale?.showAward)await window.NavidadFinale.showAward({client,room,control,notify,getState},k==='person'?'👑 Ganador individual':'🏆 Equipo ganador',window.NavidadFinale.rankRows(ranking.map(p=>({name:p.name,n:p.points}))),'puntos');else await control('launch',{kind:'announcement',title:'👑 GRAN FINAL · '+label.toUpperCase(),body:top.map(p=>p.name+' · '+p.points+' pts').join(' / '),seconds:0,points:0})}},notify,'primary'));
  }
 }
 return {editMedia,mediaScreen,runner,schedule,gala,cupGala,cupLink};
})();