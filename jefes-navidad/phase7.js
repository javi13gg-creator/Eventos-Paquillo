/* JJ · Mesa de sonido y vídeo, privada y separada de las rondas. */
window.NavidadPhase7=(()=>{
'use strict';
const E=(t,x,c)=>{const n=document.createElement(t);if(x!=null)n.textContent=x;if(c)n.className=c;return n};
const ck=r=>{if(r.error)throw Error(r.error.message);return r.data};
const tones=[['classic','🚨 Alerta de inicio'],['success','👏 Aplausos']];
const allowed={'audio/mpeg':'mp3','audio/mp4':'m4a','audio/wav':'wav','audio/x-wav':'wav','audio/ogg':'ogg','audio/webm':'webm','video/mp4':'mp4','video/webm':'webm'};
const field=(s,x)=>{const n=E('label',s);n.append(x);return n};
const sel=(a,v)=>{const n=E('select');for(const [id,t] of a)n.append(new Option(t,id));if(v!=null)n.value=v;return n};
const inp=(type,placeholder='')=>{let n=E('input');n.type=type;n.placeholder=placeholder;return n};
const button=(t,fn,report,c)=>{let b=E('button',t,c);b.type='button';b.onclick=async()=>{if(b.disabled)return;b.disabled=true;try{await fn()}catch(e){report(e.message||String(e),true)}finally{b.disabled=false}};return b};
function normalize(source,value){
 const u=new URL(String(value).trim());if(u.protocol!=='https:'||u.username||u.password)throw Error('Usa un enlace HTTPS válido sin credenciales');
 if(source==='direct')return u.href;
 if(source==='youtube'){let id='';if(u.hostname==='youtu.be')id=u.pathname.split('/')[1];else if(['youtube.com','www.youtube.com','m.youtube.com','www.youtube-nocookie.com'].includes(u.hostname)){id=u.searchParams.get('v')||u.pathname.match(/^\/(?:embed|shorts|live)\/([\w-]+)/)?.[1]||''}if(!/^[A-Za-z0-9_-]{11}$/.test(id))throw Error('Enlace de vídeo YouTube no reconocido');return id}
 if(source==='spotify'){if(u.hostname!=='open.spotify.com')throw Error('Usa un enlace de open.spotify.com');const m=u.pathname.match(/^\/(?:intl-[a-zA-Z-]+\/)?(?:embed\/)?(track|album|playlist|episode)\/([A-Za-z0-9]{22})\/?$/);if(!m)throw Error('Enlace Spotify no reconocido');return m[1]+'/'+m[2]}
 throw Error('Origen inválido');
}
const cmd=async(client,room,action,value='')=>ck(await client.rpc('nav7_command',{p_room:room,p_action:action,p_value:value}));
function mount({client,room,pane,notify,section='desk',openLibrary}){
 const root=E('section',null,'stack jj-section');pane.append(root);let assets=[];
 const status=E('p','Cargando mesa de sonido…','central-note');root.append(status);
 const report=(t,error=false)=>{status.textContent=t;status.classList.toggle('jj-media-error',error);notify(t)};
 const B=(t,f,c)=>button(t,f,report,c);
 const soundOptions=()=>tones;
 const send=async(a,v)=>{await cmd(client,room,a,v);report('✓ Orden enviada a TV · '+'SESIÓN ÚNICA'+'.')};
 async function load(){assets=ck(await client.from('nav7_assets').select('*').order('title'))||[]}
 function draw(){
  root.replaceChildren(E('h3',section==='desk'?'🔊 Vídeo y sonido manual':'🎬 Biblioteca de sonidos y multimedia'),status);
  if(section==='desk'){
   const settings=E('details',null,'central-fold'),content=E('div',null,'stack');
   settings.append(E('summary','Ajustes de Spotify y avisos automáticos'),content);root.append(settings);
   settings.addEventListener('toggle',()=>{if(!settings.open||content.childNodes.length)return;
    window.NavidadAlert?.settings({client,parent:content,notify});
    window.NavidadAlert?.settings({client,parent:content,notify,kind:'finish'});
    window.NavidadDJ?.host({client,room,parent:content,notify,settingsOnly:true});
   });
   root.append(E('p','Envía efectos o multimedia a la TV de esta sala sin cerrar ni cambiar la prueba activa.','muted'));
   const sound=sel(soundOptions(),'classic');root.append(field('Tono / audio breve',sound));
   const b=E('div',null,'buttons');b.append(B('🔊 Lanzar sonido a la TV',()=>send('sound',sound.value),'primary'),B('🔇 Detener sonido',()=>send('stop_sound')));root.append(b);
   const pads=E('div',null,'jj-sound-pads');for(const [v,t] of tones.filter(x=>x[0]!=='silence'))pads.append(B(t,()=>send('sound',v)));root.append(pads);
   root.append(E('h3','🎬 Lanzar vídeo o canción'));
   {
    const test=E('div',null,'central-item');
    test.append(E('strong','🧪 Vídeo y canción de prueba'),E('p','Acceso rápido al enlace elegido por JJ. Se guarda en la biblioteca si aún no existe y se envía al PC de la televisión.','muted'));
    test.append(B('▶ Lanzar canción de prueba a TV',async()=>{
     const locator='track/6Pp2WnsJXifHKj0k2ea8T5';
     const found=ck(await client.from('nav7_assets').select('id').eq('source','spotify').eq('locator',locator).limit(1));
     const id=found?.[0]?.id||ck(await client.rpc('nav7_asset_add',{p_title:'Canción de prueba · Spotify',p_kind:'audio',p_source:'spotify',p_locator:locator}));
     await send('play',id);await load();draw();
    },'primary'));
    test.append(B('🎬 Lanzar vídeo de prueba a TV',async()=>{
     const locator='tFFTVMovEc0';
     const found=ck(await client.from('nav7_assets').select('id').eq('source','youtube').eq('locator',locator).limit(1));
     const id=found?.[0]?.id||ck(await client.rpc('nav7_asset_add',{p_title:'Vídeo de prueba · YouTube',p_kind:'video',p_source:'youtube',p_locator:locator}));
     await send('play',id);await load();draw();
    },'primary'));
    root.append(test);
   }

   const media=sel([['','Selecciona un archivo o enlace'],...assets.map(a=>[a.id,(a.kind==='video'?'🎬 ':'🎵 ')+a.title])]);
   root.append(media,B('▶ Reproducir en TV',()=>{if(!media.value)throw Error('Selecciona multimedia');return send('play',media.value)},'primary'),B('⏹ Detener / cerrar reproductor',()=>send('stop'),'danger'));
   if(openLibrary)root.append(B('Abrir biblioteca para añadir archivos',openLibrary));
   root.append(E('p','En YouTube y Spotify puede ser necesario pulsar reproducir en el PC. MP3/MP4 propios son la opción recomendada.','muted'),B('↻ Actualizar biblioteca',async()=>{await load();draw();report('✓ Biblioteca actualizada')}));
   return;
  }
  root.append(E('p','Los archivos subidos a Supabase son privados. Los enlaces externos conservan los permisos de su proveedor. Biblioteca común. Para asignar un vídeo de presentación, abre el juego desde Preparar juegos oficiales.','muted'));
   const box=E('div',null,'central-item'),title=inp('text','Ej. Canción oficial de JJ'),kind=sel([['audio','Audio / canción'],['video','Vídeo']]),source=sel([['storage','Subir archivo privado'],['direct','URL directa HTTPS (MP3, MP4…)'],['youtube','Vídeo YouTube'],['spotify','Spotify (reproductor integrado)']]),file=inp('file'),url=inp('url','https://…');title.maxLength=120;file.accept=Object.keys(allowed).join(',');
  const f=field('Archivo (máximo 25 MiB)',file),u=field('Enlace',url);
  const adjust=()=>{f.hidden=source.value!=='storage';u.hidden=source.value==='storage';if(source.value==='youtube')kind.value='video';if(source.value==='spotify')kind.value='audio';kind.disabled=['youtube','spotify'].includes(source.value)};source.onchange=adjust;adjust();
  box.append(E('strong','➕ Añadir a la biblioteca'),field('Nombre',title),field('Tipo',kind),field('Origen',source),f,u,B('Guardar multimedia',async()=>{
   const t=title.value.trim();if(!t)throw Error('Introduce un nombre');let locator;
   if(source.value==='storage'){const x=file.files[0];if(!x||!allowed[x.type]||!x.size||x.size>26214400||x.type.split('/')[0]!==kind.value)throw Error('Selecciona un archivo del tipo indicado de hasta 25 MiB');locator=crypto.randomUUID()+'.'+allowed[x.type];report('Subiendo archivo privado…');ck(await client.storage.from('navidad-media').upload(locator,x,{contentType:x.type,upsert:false}))}else locator=normalize(source.value,url.value);
   ck(await client.rpc('nav7_asset_add',{p_title:t,p_kind:kind.value,p_source:source.value,p_locator:locator}));await load();draw();report('✓ Multimedia guardada');
  },'primary'));root.append(box);
  const lib=E('details',null,'central-fold');lib.append(E('summary','Biblioteca · '+assets.length+' archivos'));for(const a of assets){let c=E('div',null,'central-item');c.append(E('strong',(a.kind==='video'?'🎬 ':'🎵 ')+a.title),E('small',({storage:'Archivo privado',direct:'Enlace directo',youtube:'YouTube',spotify:'Spotify'})[a.source],'muted'));lib.append(c)}root.append(lib);

 }
 load().then(()=>{if(!root.isConnected)return;status.textContent='Biblioteca disponible · '+'SESIÓN ÚNICA';draw()}).catch(e=>{report(e.message,true);root.append(B('Reintentar',async()=>{await load();draw()}))});
}

function presentationEditor({client,room,parent,game,notify}){
 if(!window.NavidadCatalog.includes(game.id))return;
 const key='jj-'+game.id,box=E('section',null,'central-item stack'),file=inp('file');
 file.accept='video/mp4,video/webm,.mp4,.webm';
 const status=E('p','Buscando el vídeo asignado…','muted');status.setAttribute('role','status');
 const report=(text,error=false)=>{status.textContent=text;status.classList.toggle('jj-media-error',error);notify(text)};
 const submit=button('🎬 Subir vídeo de presentación',async()=>{
  const x=file.files[0],type=x?.type||(/\.mp4$/i.test(x?.name||'')?'video/mp4':/\.webm$/i.test(x?.name||'')?'video/webm':'');
  if(!x||!['video/mp4','video/webm'].includes(type)||!x.size||x.size>26214400)throw Error('Selecciona un MP4 o WebM de hasta 25 MiB');
  const locator=crypto.randomUUID()+'.'+allowed[type];
  report('Subiendo vídeo privado…');
  ck(await client.storage.from('navidad-media').upload(locator,x,{contentType:type,upsert:false}));
  const title=game.title+' · Vídeo de presentación';
  const id=ck(await client.rpc('nav7_asset_add',{p_title:title,p_kind:'video',p_source:'storage',p_locator:locator}));
  ck(await client.rpc('nav7_rule',{p_room:room,p_key:key,p_tone:'classic',p_media:id}));
  file.value='';report('✓ Vídeo guardado para '+game.title);submit.textContent='🎬 Sustituir vídeo de presentación';
 },report,'primary');
 submit.disabled=true;
 box.append(E('h3','Vídeo de presentación'),E('p','Se reproduce en la TV tras el aviso y, al terminar, queda fijo el último fotograma hasta que muestres otra cosa o cierres el juego. Sin vídeo se ven las instrucciones de siempre.','muted'),status,field('Archivo privado MP4 o WebM (hasta 25 MiB)',file),submit);
 parent.append(box);
 (async()=>{
  try{
   const rule=ck(await client.from('nav7_rules').select('media_id').eq('room',room).eq('game_key',key).maybeSingle());
   const asset=rule?.media_id?ck(await client.from('nav7_assets').select('title,kind,source').eq('id',rule.media_id).maybeSingle()):null;
   const assigned=asset?.kind==='video'&&['storage','direct'].includes(asset.source);
   if(box.isConnected){status.textContent=assigned?'Vídeo asignado: '+asset.title:'No hay vídeo de presentación asignado.';if(assigned)submit.textContent='🎬 Sustituir vídeo de presentación';}
  }catch(e){if(box.isConnected)report('No se pudo consultar el vídeo actual: '+e.message,true)}
  finally{submit.disabled=false}
 })();
}

let ytApi=null;
function getYoutubeApi(){if(window.YT?.Player)return Promise.resolve(window.YT);if(ytApi)return ytApi;ytApi=new Promise((resolve,reject)=>{const script=E('script');script.src='https://www.youtube.com/iframe_api';script.async=true;let done=false;const finish=()=>{if(done)return;done=true;clearTimeout(timeout);resolve(window.YT)};const timeout=setTimeout(()=>{if(!done){done=true;reject(Error('YouTube no ha inicializado su API'))}},18000);window.onYouTubeIframeAPIReady=finish;script.onerror=()=>{if(!done){done=true;clearTimeout(timeout);reject(Error('No se pudo cargar YouTube'))}};document.head.append(script)});return ytApi}
function output({client,room,alertAudio,finishAudio,notify,onActivity=()=>{},soundEnabled=()=>true,isInitialAlert=()=>false,isAlertVisible=()=>false,startIntroAlert=()=>null,onStopAlerts=()=>{}}){
 const box=E('section',null,'panel stack jj-media-output');box.hidden=true;const target=document.getElementById('tv-special-viewport');if(target)target.append(box);else document.getElementById('stage').after(box);
 const stage=document.getElementById('stage');
  const css=E('style');css.textContent='.tv-fixed #stage.jj-folio-video-round[data-phase="open"]>.question{display:none}.tv-fixed #tv-special-viewport>.jj-folio-presentation{padding:0!important;height:100%!important;max-height:100%!important;transform:translate(-50%,-50%)!important;gap:0;align-content:stretch;grid-template-rows:minmax(0,1fr);background:#000}.tv-fixed #tv-special-viewport .jj-folio-presentation .jj-media-player{width:100%;height:100%;max-height:100%;max-width:100%;object-fit:contain;display:block}.jj-folio-presentation .jj-folio-hint{position:absolute;bottom:1rem;left:1rem;right:1rem;background:#000c;padding:.5rem;border-radius:.5rem}.jj-folio-presentation .jj-folio-hint[hidden]{display:none!important}';document.head.append(css);
  let soundId=null,mediaId=null,initialized=false,busy=false,seq=0,soundSeq=0,player=null,youtubeController=null,mediaTimer=null,soundTimer=null,manualSound=null,mediaStatus='idle',soundStatus='idle',soundUntil=0,lastOutputRead=0,heldPresentation=null,introRun=null;
 function stopTone(){
  ++soundSeq;clearTimeout(soundTimer);
  manualSound?.stop();manualSound=null;
  soundStatus='idle';soundUntil=0;onActivity({soundMs:0});
 }
 async function urlFor(a){if(a.source==='storage')return ck(await client.storage.from('navidad-media').createSignedUrl(a.locator,3600)).signedUrl;if(a.source==='direct')return normalize('direct',a.locator);throw Error('Origen no reproducible directamente')}
 async function tone(d){
  stopTone();
  const service=d?.tone==='classic'?alertAudio:d?.tone==='success'?finishAudio:null;
  if(!service)return;
  if(!soundEnabled()){soundStatus='muted';return}
  onStopAlerts();
  const ticket=soundSeq;
  manualSound=service;soundStatus='loading';
  const result=await service.playReady({beforePlay:ms=>onActivity({soundMs:ms+200})});
  if(ticket!==soundSeq)return;
  soundStatus=result.status==='cancelled'?'idle':result.status;
  if(result.status==='playing'){
   soundUntil=Date.now()+result.ms;
   soundTimer=setTimeout(()=>{if(ticket===soundSeq)stopTone()},result.ms);
  }else onActivity({soundMs:0});
 }
 function discardIntroPreload(run){
  const v=run?.loadingVideo;if(!v)return;run.loadingVideo=null;
  v.removeAttribute('src');v.load();
 }
 function stopMedia(resetActivity=true){introRun?.alert?.cancel?.();discardIntroPreload(introRun);introRun=null;heldPresentation=null;mediaStatus='idle';if(resetActivity)onActivity({media:false});seq++;clearTimeout(mediaTimer);if(youtubeController){try{youtubeController.destroy()}catch(_){}youtubeController=null}if(player){if(typeof player.pause==='function'){player.pause();player.removeAttribute('src');player.load()}else player.remove()}player=null;box.classList.remove('jj-folio-presentation');box.replaceChildren();box.hidden=true;document.body.classList.remove('jj-media-playing')}
 async function introPoster(run,finished=false){
  if(introRun!==run||run.done)return;run.done=true;run.alert?.cancel?.();discardIntroPreload(run);
  clearTimeout(mediaTimer);
  if(player){player.pause();player.removeAttribute('src');player.load();player=null}
  mediaStatus='ended';onActivity({media:false});
  const image=E('img',null,'jj-media-player');image.alt='Foto final de la intro';
  const fallback=()=>{if(introRun===run){image.src='jj-logo.svg';image.onerror=null}};
  image.onerror=fallback;
  box.dataset.kind='image';box.classList.add('jj-folio-presentation');box.replaceChildren(image);box.hidden=false;
  if(finished)void client.rpc('nav_intro_command',{p_room:room,p_action:'finish',p_token:run.id}).then(ck).catch(e=>notify('No se pudo guardar la foto en la TV: '+e.message));
  const photo=await run.photo;if(introRun!==run)return;
  if(photo)image.src=photo;else fallback();
 }
 function startIntro(a,id,at){
  const run={id,done:false,alert:null,photo:urlFor({source:'storage',locator:a.photo}).catch(()=>null)};
  introRun=run;
  if(a.intro_poster){void introPoster(run);return}
  onActivity({media:true});mediaStatus='loading';
  run.video=urlFor(a).then(url=>{
   if(introRun!==run||run.done)return {};
   const video=E('video',null,'jj-media-player');run.loadingVideo=video;
   video.preload='auto';video.playsInline=true;video.src=url;video.load();return {video};
  }).catch(error=>({error}));
  const fresh=Date.now()-Date.parse(at)<15000;
  run.alert=fresh?startIntroAlert():null;
  const token=seq;
  const start=()=>{if(introRun!==run||run.done)return;if(isAlertVisible()){mediaTimer=setTimeout(start,100);return}void show(a,token,false,null,run)};
  if(run.alert?.done)void run.alert.done.then(start);
  else start();
 }
 async function show(a,token,presentation=false,round=null,intro=null){try{
  if(token!==seq||intro?.done)return;mediaStatus='loading';
  const title=E('h2',a.title),hint=E('p','','muted');const cleanVideo=a.kind==='video'&&['storage','direct'].includes(a.source);let p;
  if(['youtube','spotify'].includes(a.source)){p=E('iframe',null,'jj-media-frame');p.title=a.title;p.allow='autoplay; encrypted-media; fullscreen; picture-in-picture';p.allowFullscreen=true;p.referrerPolicy='strict-origin-when-cross-origin';if(a.source==='youtube'){if(!/^[A-Za-z0-9_-]{11}$/.test(a.locator))throw Error('Vídeo inválido');p.src='https://www.youtube-nocookie.com/embed/'+a.locator+'?autoplay=1&playsinline=1&enablejsapi=1&origin='+encodeURIComponent(location.origin)}else{if(!/^(track|album|playlist|episode)\/[A-Za-z0-9]{22}$/.test(a.locator))throw Error('Spotify inválido');p.src='https://open.spotify.com/embed/'+a.locator;p.classList.add('jj-spotify-frame')}hint.textContent='Si no comienza solo, pulsa reproducir en el reproductor. El proveedor puede limitar la reproducción.'}
  else{
   if(intro){
    const prepared=await intro.video;if(token!==seq||intro.done)return;
    if(prepared.error)throw prepared.error;
    p=prepared.video;if(!p||p.error)throw Error('El vídeo de intro no se pudo precargar');
    intro.loadingVideo=null;
   }else{
    const u=await urlFor(a);if(token!==seq)return;
    p=E(a.kind==='video'?'video':'audio',null,'jj-media-player');p.controls=true;p.preload='auto';p.src=u;if(a.kind==='video')p.playsInline=true;
   }
   p.addEventListener('error',()=>{if(token===seq){mediaStatus='error';hint.textContent='No se puede cargar el archivo. Comprueba el formato, enlace y permisos.'}});p.addEventListener('playing',()=>{if(token===seq)mediaStatus='playing'});p.addEventListener('pause',()=>{if(token===seq&&!p.ended)mediaStatus='paused'});p.addEventListener('ended',()=>{if(token!==seq)return;if(intro){void introPoster(intro,true);return}if(presentation){heldPresentation={round};p.controls=false;hint.hidden=true;mediaStatus='ended';onActivity({media:false});}else{stopMedia();mediaStatus='ended'}});hint.textContent='Reproducción solicitada desde JJ.'}
  if(token!==seq)return;player=p;if(a.source==='spotify'||a.source==='youtube')mediaStatus='unconfirmed';box.dataset.kind=a.kind;const close=E('button','⏹ Cerrar reproductor en este PC');close.type='button';close.onclick=()=>stopMedia();if(cleanVideo){p.controls=false;hint.classList.add('jj-folio-hint');hint.hidden=true;box.classList.add('jj-folio-presentation');box.replaceChildren(p,hint);p.addEventListener('error',()=>{if(token===seq){stage?.classList.remove('jj-folio-video-round');if(intro){void introPoster(intro,true);notify('No se pudo reproducir la intro; se muestra la foto final.');return}stopMedia();mediaStatus='error';notify('No se pudo reproducir el vídeo de presentación; se muestra la diapositiva original.')}});p.addEventListener('playing',()=>{if(token===seq){hint.hidden=true;p.controls=false}})}else box.replaceChildren(E('div','🎬 MULTIMEDIA DE JJ','eyebrow'),title,p,hint,close);box.hidden=false;document.body.classList.add('jj-media-playing');
  if(a.source==='youtube'){getYoutubeApi().then(YT=>{if(token!==seq||!p.isConnected)return;youtubeController=new YT.Player(p,{events:{onStateChange:e=>{if(token===seq){if(e.data===0){stopMedia();mediaStatus='ended'}else if(e.data===1)mediaStatus='playing';else if(e.data===2)mediaStatus='paused';else if(e.data===3)mediaStatus='loading'}},onError:()=>{if(token===seq){mediaStatus='error';hint.textContent='YouTube no permite reproducir este vídeo aquí. Prueba otro o ciérralo.'}},onAutoplayBlocked:()=>{if(token===seq){mediaStatus='blocked';hint.textContent='Pulsa ▶ en el vídeo para comenzar.'}}}})}).catch(()=>{if(token===seq)hint.textContent='Cierra el vídeo manualmente al terminar para reanudar la música.'})}
  if(typeof p.play==='function'){try{await p.play();if(token===seq&&!intro?.done){mediaStatus='playing';hint.textContent='Reproduciendo desde la TV.'}}catch(e){if(token===seq&&!intro?.done){mediaStatus='blocked';hint.textContent='Pulsa ▶ en el reproductor de la TV: el navegador ha bloqueado la reproducción automática.';if(cleanVideo){hint.hidden=false;p.controls=true}}}}
 }catch(e){if(token===seq){mediaStatus='error';if(intro){void introPoster(intro,true);notify('No se pudo cargar el vídeo de intro: '+e.message);return}if(presentation){stage?.classList.remove('jj-folio-video-round');stopMedia();mediaStatus='error';notify('No se pudo cargar el vídeo de presentación: '+e.message);return}box.dataset.kind='audio';const close=E('button','Cerrar aviso');close.onclick=()=>stopMedia();box.replaceChildren(E('h2','Multimedia no disponible'),E('p',e.message,'muted'),close);box.hidden=false;notify(e.message)}}}
 async function poll(){if(busy)return;busy=true;const c=new AbortController(),timeout=setTimeout(()=>c.abort(),6500);try{const d=ck(await client.from('nav7_output').select('*,nav2_state(alert_id,phase,updated_at,jj_show,title,round_id)').eq('room',room).abortSignal(c.signal).single());lastOutputRead=Date.now();const rel=Array.isArray(d.nav2_state)?d.nav2_state[0]:d.nav2_state;const automatic=!!d.sound_id&&(d.sound_id===rel?.alert_id||isInitialAlert(d.sound_id));const dispatch=()=>{
   if(automatic)return;
   // An official finish clears alert_id before this poll can see the launch.
   if(d.sound?.tone!=='silence'&&!rel?.alert_id&&['idle','ranking'].includes(rel?.phase)&&Date.parse(d.sound_at)<=Date.parse(rel.updated_at))return;
   if(d.sound?.tone==='silence')onStopAlerts();
   void tone(d.sound);
  };
  if(!initialized){initialized=true;soundId=d.sound_id}
  else if(d.sound_id!==soundId){
   soundId=d.sound_id;
   if(d.sound?.tone==='silence'||Date.now()-Date.parse(d.sound_at)<15000)dispatch();
  }
   if(heldPresentation?.round&&(rel?.phase!=='open'||rel.round_id!==heldPresentation.round||rel.jj_show?.type&&rel.jj_show.type!=='official')){stopMedia();stage?.classList.remove('jj-folio-video-round');}
   if(introRun&&d.media_id===mediaId&&d.media?.intro_poster&&!introRun.done)void introPoster(introRun);
   if(d.media_id!==mediaId){mediaId=d.media_id;stopMedia(false);stage?.classList.remove('jj-folio-video-round');
    if(d.media?.jj_intro){startIntro(d.media,mediaId,d.media_at);return}
    onActivity({media:!!d.media});if(d.media){
    const isDirectVideo=d.media.kind==='video'&&['storage','direct'].includes(d.media.source);
    const legacyFolio=isDirectVideo&&!d.media.jj_game_presentation&&((rel?.phase==='open'&&(rel.jj_show?.id==='01'||/sopla o fracasa/i.test(rel.title||'')))||/sopla o fracasa/i.test(d.media.title||''));
    const marked=isDirectVideo&&d.media.jj_game_presentation===true;
    const matchesRound=rel?.phase==='open'&&!!d.auto_round&&rel.round_id===d.auto_round;
    if(marked&&!matchesRound){stopMedia();return}
    const presentation=(marked&&matchesRound)||legacyFolio;
    if(presentation)stage?.classList.add('jj-folio-video-round');
    mediaStatus='loading';const token=seq;
    const delay=d.auto_round?Math.max(0,(presentation?1500:9500)-(Date.now()-Date.parse(d.media_at))):0;
    const start=()=>{if(token!==seq)return;if(d.auto_round&&(isAlertVisible()||(presentation&&stage?.querySelector('.jj-wheel-box')))){mediaTimer=setTimeout(start,150);return}show(d.media,token,presentation,presentation&&rel?.phase==='open'?rel.round_id:null)};mediaTimer=setTimeout(start,delay);
   }}
 }catch(e){notify('Mesa de sonido: '+e.message)}finally{clearTimeout(timeout);busy=false}}
 const timer=setInterval(poll,1000);window.addEventListener('online',poll);document.addEventListener('visibilitychange',()=>{if(!document.hidden)poll()});poll();return {poll,muteAlerts:()=>stopTone(),status:()=>Date.now()-lastOutputRead>8000?{}:({media_id:mediaId,media:mediaStatus,sound_id:soundId,sound:soundStatus==='playing'&&soundUntil&&Date.now()>=soundUntil?'idle':soundStatus}),stop:()=>{clearInterval(timer);stopMedia();stopTone()}};
}
return {mount,presentationEditor,output,normalize};
})();
