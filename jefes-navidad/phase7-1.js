/* JJ · DJ Spotify persistente. Connect por defecto; reproductor integrado de respaldo. */
window.NavidadDJ=(()=>{
'use strict';
const E=(t,x,c)=>{const n=document.createElement(t);if(x!=null)n.textContent=x;if(c)n.className=c;return n};
const ck=r=>{if(r.error)throw Error(r.error.message);return r.data};
const preset='64TQSQoedKLkFK7GzkTiWu';
const B=(t,fn,report,c)=>{const b=E('button',t,c);b.type='button';b.onclick=async()=>{if(b.disabled)return;b.disabled=true;try{await fn()}catch(e){report(e.message||String(e))}finally{b.disabled=false}};return b};
const set=async(client,room,action,value='')=>ck(await client.rpc('nav71_dj_set',{p_room:room,p_action:action,p_value:value}));
const read=async(client,room)=>{const c=new AbortController(),timeout=setTimeout(()=>c.abort(),6000);try{return ck(await client.from('nav71_dj').select('*').eq('room',room).abortSignal(c.signal).single())}finally{clearTimeout(timeout)}};
function playlistId(value){let s=String(value||'').trim();if(/^[A-Za-z0-9]{22}$/.test(s))return s;const u=new URL(s);if(u.protocol!=='https:'||u.hostname!=='open.spotify.com'||u.username||u.password)throw Error('Usa un enlace de playlist Spotify');const m=u.pathname.match(/^\/(?:intl-[a-zA-Z-]+\/)?(?:embed\/)?playlist\/([A-Za-z0-9]{22})\/?$/);if(!m)throw Error('Enlace de playlist no válido');return m[1]}
function decision(config,state,media,holdUntil,now,fresh){
 if(!config?.enabled)return {play:false,reason:'Pausada por JJ'};
 if(!fresh||!state)return {play:false,reason:'Esperando conexión con la sala'};
 if(media)return {play:false,reason:'Pausa por multimedia especial'};
 if(config.auto_pause&&now<holdUntil)return {play:false,reason:'Pausa automática por alerta o sonido'};
 return {play:true,reason:'Música de fondo activada'};
}
function host({client,room,parent,notify,settingsOnly=false}){
 const root=E('section',null,'central-item jj-dj-host');parent.append(root);
 root.append(E('h3','🎧 DJ Paquillero'),E('p','Playlist persistente en la TV: no se reinicia al cambiar de juego. Pausa, reanuda o cambia de canción desde Mando.','muted'));
 const status=E('p','Comprobando fase 7.1…','central-note');root.append(status);const report=t=>{status.textContent=t;notify(t)};
 let row=null,editing=false,loading=false;
 async function refresh(){if(loading||!root.isConnected)return;loading=true;try{row=await read(client,room);paint()}catch(e){status.textContent='DJ: '+e.message}finally{loading=false}}
 let paint=()=>{};
 (async()=>{try{const ready=await client.rpc('nav71_ready');if(ready.error||ready.data!==true){status.textContent='Activa phase7-1.sql para habilitar el DJ de fondo.';const link=E('a','📄 Abrir phase7-1.sql','action');link.href='https://raw.githubusercontent.com/javi13gg-creator/Eventos-Paquillo/b7208b1e443e699ff458d8a29a33c4a4658faa85/jefes-navidad/phase7-1.sql';link.target='_blank';link.rel='noopener';root.append(link);return}
 row=await read(client,room);if(!root.isConnected)return;
 const name=E('strong','LosReyesDeLaNavidad'),link=E('a','Abrir playlist en Spotify','action');link.target='_blank';link.rel='noopener';
 const input=E('input');input.type='url';input.placeholder='https://open.spotify.com/playlist/…';input.oninput=()=>editing=true;
 const auto=E('input');auto.type='checkbox';auto.onchange=async()=>{try{await set(client,room,'auto',String(auto.checked));await refresh()}catch(e){report(e.message);if(row)auto.checked=row.auto_pause}};
 const label=E('label','Pausar automáticamente durante alertas y sonidos ');label.append(auto);
 const send=async(a,v)=>{await set(client,room,a,v);await refresh();report(a==='play'?'✓ Orden de reproducción enviada. Comprueba el reproductor en TV.':a==='pause'?'✓ Playlist pausada por JJ':'✓ Configuración guardada')};
 const buttons=E('div',null,'buttons');buttons.append(B('▶ Activar / reanudar playlist',()=>send('play'),report,'primary'),B('⏸ Pausar playlist',()=>send('pause'),report));
 const tvLink=E('a','📺 Configurar Spotify Connect en la vista TV','action');tvLink.href='?mode=tv&spotify_setup=1';tvLink.target='_blank';tvLink.rel='noopener';
 root.append(name,link,tvLink,...(settingsOnly?[]:[buttons]),label,input,B('Guardar otra playlist',async()=>{await set(client,room,'playlist',playlistId(input.value));editing=false;await refresh();report('✓ Nueva playlist guardada y pausada')},report),E('p','Las pruebas escritas permiten música de fondo tras el aviso. Los vídeos y canciones especiales interrumpen siempre la música. En la TV pulsa Play de Spotify si el navegador bloquea el arranque automático.','muted'));
 paint=()=>{name.textContent=row.playlist_id===preset?'🎵 LosReyesDeLaNavidad':'🎵 Playlist configurada';link.href='https://open.spotify.com/playlist/'+row.playlist_id;if(!editing)input.value=link.href;auto.checked=row.auto_pause;status.textContent=(row.enabled?'🟢 Música habilitada':'⏸ Música pausada')+' · '+(row.auto_pause?'Interrupciones automáticas':'Sin pausa automática en avisos')+' · '+'SESIÓN ÚNICA'};
 paint();const timer=setInterval(()=>{if(!root.isConnected){clearInterval(timer);return}if(!document.hidden)refresh()},2500);
 }catch(e){report('DJ: '+e.message)}})();
}
let apiPromise=null;
function api(){if(apiPromise)return apiPromise;apiPromise=new Promise((resolve,reject)=>{const script=E('script');script.src='https://open.spotify.com/embed/iframe-api/v1';script.async=true;let done=false;const timeout=setTimeout(()=>{if(!done){done=true;reject(Error('Spotify no responde. Recarga la TV para reintentar.'))}},18000);window.onSpotifyIframeApiReady=I=>{if(done)return;done=true;clearTimeout(timeout);resolve(I)};script.onerror=()=>{if(done)return;done=true;clearTimeout(timeout);reject(Error('No se pudo cargar Spotify.'))};document.head.append(script)});return apiPromise}
const trackURI=/^spotify:track:[A-Za-z0-9]{22}$/;
function trackFromLink(value){
 const input=value.trim();
 if(trackURI.test(input))return input;
 let url;
 try{url=new URL(input)}catch(_){throw Error('Pega el enlace de una canción de Spotify.')}
 const match=url.pathname.match(/^\/(?:intl-[a-zA-Z-]+\/)?track\/([A-Za-z0-9]{22})\/?$/);
 if(url.origin!=='https://open.spotify.com'||url.username||url.password||!match)throw Error('Pega el enlace de una canción de Spotify.');
 return 'spotify:track:'+match[1];
}
const resumeKey=(room,id)=>'jj:spotify:'+room+':'+id;
function savedTrack(room,id){
 try{
  const saved=JSON.parse(localStorage.getItem(resumeKey(room,id)));
  if(trackURI.test(saved?.uri)&&Number.isFinite(saved.position)&&saved.position>=0)return {uri:saved.uri,position:Math.floor(saved.position)};
 }catch(_){}
 return null;
}
function tv({client,room,getState,notify}){
 const connect=window.NavidadSpotifyConnect;
 if(connect?.preferConnect()){
  if(connect.forRoom(room))return connect.mount({client,room,getState,notify,read,set,decision,preset});
  return connect.setup({room,notify});
 }
 const box=E('section',null,'panel jj-dj-tv jj-spotify-embed-card'),content=E('div',null,'jj-spotify-card-content');
 content.append(E('div','🎧 DJ PAQUILLERO · MÚSICA DE FONDO','eyebrow'));box.append(content);const target=document.getElementById('tv-dj-slot');if(target)target.append(box);else document.getElementById('stage').after(box);
 const status=E('p','Cargando playlist de Spotify…','muted'),title=E('strong','LosReyesDeLaNavidad'),slot=E('div',null,'jj-dj-embed'),link=E('a','Abrir en Spotify','action');link.target='_blank';link.rel='noopener';
 const report=t=>{status.textContent=t;notify(t)};
 let config=null,lastRead=0,reading=false,controller=null,ready=false,loading=false,playlist=null,version=0,media=false,legacyMedia=false,privateMedia=false,liveMedia=false,soundUntil=0,alertUntil=0,lastWanted=null,lastRev=null,lastCommand=0,paused=null,lastPlayingURI='',checkpoint=null,restoring=false,restorePlaybackPending=false,localStart=false,error='',stopped=false;
 function remember(uri,position){
  const next={uri,position};
  if(checkpoint?.uri===uri&&checkpoint.position===position)return;
  checkpoint=next;
  try{
   localStorage.setItem(resumeKey(room,playlist),JSON.stringify(next));
   resumeStatus.textContent='Pista guardada · '+Math.floor(position/60)+':'+String(position%60).padStart(2,'0');
  }catch(_){resumeStatus.textContent='El navegador no ha permitido guardar la pista.'}
 }
 function start(){
  if(restorePlaybackPending)controller.play();
  else controller.resume();
 }
 const buttons=E('div',null,'buttons');
 const localPlay=B('▶ Activar música en este PC',async()=>{
  if(!config||!controller||!ready)throw Error('Espera a que cargue Spotify');
  // La llamada al reproductor se realiza directamente dentro del gesto del usuario.
  const allowed=decision({...config,enabled:true},getState(),media||legacyMedia||privateMedia||liveMedia,Math.max(soundUntil,alertUntil),Date.now(),Date.now()-lastRead<12000).play;
  const previous=config;if(allowed){config={...config,enabled:true};localStart=true;lastWanted=true;lastCommand=Date.now();start()}
  try{await set(client,room,'play');await poll()}catch(e){config=previous;localStart=false;lastWanted=null;controller.pause();reconcile();throw e}
 },report,'primary');
 buttons.append(localPlay,B('⏸ Pausar música',async()=>{localStart=false;controller?.pause();await set(client,room,'pause');await poll()},report));
 const returnToPlaylist=B('Volver a la lista completa',async()=>{if(playlist)await ensure(playlist,null)},report);
 returnToPlaylist.hidden=true;
 buttons.append(returnToPlaylist);
 const restoreNote=E('p','', 'muted');restoreNote.hidden=true;
 const recovery=E('details'),trackInput=E('input'),trackLabel=E('label','Enlace a la canción de Spotify '),resumeStatus=E('p','','muted');
 trackInput.type='url';trackInput.placeholder='https://open.spotify.com/track/…';trackLabel.append(trackInput);
 recovery.append(E('summary','Recuperar una canción por enlace'),trackLabel,B('Cargar y guardar canción',async()=>{
  if(!playlist)throw Error('Espera a que cargue la lista.');
  const uri=trackFromLink(trackInput.value);
  const position=checkpoint?.uri===uri?checkpoint.position:0;
  remember(uri,position);
  await ensure(playlist,{uri,position});
 },t=>{resumeStatus.textContent=t}));
 content.append(title);
 connect?.enable(content,room,report);
 content.append(status,restoreNote,slot,buttons,link,resumeStatus,recovery);
 function display(d){if(error){status.textContent=error;return}if(!ready){status.textContent='Cargando Spotify…';return}if(!d.play){status.textContent='⏸ '+d.reason;return}if(paused===false){status.textContent='● Reproduciendo Spotify'+(restoring?' · pista guardada':'');return}status.textContent=Date.now()-lastCommand>3500?'▶ Pulsa Play en Spotify si no arranca automáticamente.':'Solicitando reproducción…'}
 function reconcile(){
  if(stopped)return;const d=decision(config,getState(),media||legacyMedia||privateMedia||liveMedia,Math.max(soundUntil,alertUntil),Date.now(),Date.now()-lastRead<12000);
  if(!ready||!controller){display(d);return}
  const changed=lastWanted!==d.play||lastRev!==config?.revision;
  if(changed){lastWanted=d.play;lastRev=config?.revision;lastCommand=Date.now();try{if(d.play){if(!localStart&&paused!==false)start();localStart=false}else{localStart=false;controller.pause()}}catch(e){error='Spotify: '+(e.message||e)}}
  if(d.play&&paused===true&&!changed&&Date.now()-lastCommand>3500){lastCommand=Date.now();try{start()}catch(e){error='Spotify: '+(e.message||e)}}
   // Si alguien pulsa Play en el iframe mientras hay una pausa automática, detenerlo.
  if(!d.play&&paused===false&&Date.now()-lastCommand>1200){lastCommand=Date.now();try{controller.pause()}catch(_){}}
  display(d)
 }
 async function ensure(id,saved=savedTrack(room,id)){
  playlist=id;const token=++version;ready=false;loading=true;error='';lastWanted=null;lastRev=null;paused=null;lastPlayingURI='';
  checkpoint=savedTrack(room,id);
  resumeStatus.textContent=checkpoint?'Hay una pista guardada en este navegador.':'Aún no hay una pista guardada.';
  restoring=!!saved;restorePlaybackPending=restoring;
  returnToPlaylist.hidden=!saved;
  restoreNote.hidden=!saved;
  if(saved)restoreNote.textContent='Pista guardada · minuto '+Math.floor(saved.position/60)+':'+String(saved.position%60).padStart(2,'0')+'. Spotify puede empezar esa pista desde el principio.';
  let waitingForPlayback=!!saved;
  try{if(controller){controller.destroy();controller=null}slot.replaceChildren();const mount=E('div');slot.append(mount);title.textContent=id===preset?'🎵 LosReyesDeLaNavidad':'🎵 Playlist configurada';link.href='https://open.spotify.com/playlist/'+id;
   const I=await api();if(token!==version||stopped)return;
   I.createController(mount,{uri:'spotify:playlist:'+id,width:Math.max(280,Math.round(slot.clientWidth)||500),height:Math.max(152,Math.round(slot.clientHeight)||352)},c=>{
    if(token!==version||stopped){c.destroy();return}controller=c;const connected=()=>{if(token!==version)return;ready=true;loading=false;error='';reconcile()};
    // Load the saved track after the playlist is ready. Spotify ignores
    // loadEntity when the requested URI is already the current entity.
    let loadSaved=!!saved;
    c.addListener('ready',()=>{
     if(token!==version||stopped)return;
     if(!loadSaved){connected();return}
     loadSaved=false;
     try{
      if(typeof c.loadEntity==='function')c.loadEntity(saved.uri,false,saved.position);
      else c.loadUri(saved.uri,false,saved.position);
     }catch(e){error='No se pudo cargar la pista guardada. Puedes volver a la lista completa.';reconcile()}
    });
    c.addListener('playback_update',e=>{
     if(token!==version||stopped||!ready)return;
     const d=e.data||{};
     if(typeof d.isPaused==='boolean')paused=d.isPaused;
     if(paused===false&&!d.isBuffering)restorePlaybackPending=false;
     if(!d.isBuffering&&trackURI.test(d.playingURI)&&Number.isFinite(d.position)&&d.position>=0&&(paused===false||(!waitingForPlayback&&lastPlayingURI===d.playingURI))){
      lastPlayingURI=d.playingURI;
      waitingForPlayback=false;
      remember(d.playingURI,Math.floor(d.position/1000));
     }else if(paused===false&&!d.isBuffering&&!trackURI.test(d.playingURI)&&!restoring){
      resumeStatus.textContent='Spotify indica que está sonando la lista, pero no identifica la canción. Puedes guardarla por enlace.';
     }
     reconcile();
    });
    c.addListener('playback_started',e=>{
     if(token!==version||stopped||!ready)return;
     paused=false;restorePlaybackPending=false;
     const uri=e.data?.playingURI;
     if(trackURI.test(uri)){
      lastPlayingURI=uri;waitingForPlayback=false;
      if(uri!==checkpoint?.uri)remember(uri,0);
     }
     reconcile();
    });
   });
   setTimeout(()=>{if(token===version&&!ready){loading=false;error='Spotify no ha inicializado el reproductor. Comprueba Internet o pulsa Abrir en Spotify.';reconcile()}},20000)
  }catch(e){if(token===version){loading=false;error=e.message;reconcile()}}
 }
 async function poll(){if(reading||stopped)return;reading=true;try{config=await read(client,room);lastRead=Date.now();if(config.playlist_id!==playlist)ensure(config.playlist_id);reconcile()}catch(e){status.textContent='DJ: '+e.message;reconcile()}finally{reading=false}}
 function activity(a){if(typeof a.media==='boolean')media=a.media;if(typeof a.legacyMedia==='boolean')legacyMedia=a.legacyMedia;if(typeof a.privateMedia==='boolean')privateMedia=a.privateMedia;if(typeof a.liveMedia==='boolean')liveMedia=a.liveMedia;if(typeof a.soundMs==='number')soundUntil=a.soundMs>0?Date.now()+a.soundMs:0;if(a.alertMs)alertUntil=Math.max(alertUntil,Date.now()+a.alertMs);reconcile()}
 const t=setInterval(poll,1800),paint=setInterval(reconcile,250);window.addEventListener('online',poll);document.addEventListener('visibilitychange',()=>{if(!document.hidden)poll()});poll();
 return {activity,poll,reconcile,status:()=>Date.now()-lastRead>10000?{}:({playlist_id:playlist,revision:config?.revision??null,dj:error?'error':!ready?'loading':paused===false?'playing':paused===true?'paused':'unconfirmed'}),stop:()=>{stopped=true;clearInterval(t);clearInterval(paint);controller?.pause();controller?.destroy();box.remove()}};
}
return {host,tv,decision,playlistId};
})();

