/* Host-only, contextual remote. Existing RPCs still own the show. */
window.NavidadRemote=(()=>{
 const E=(tag,text,cls)=>{const n=document.createElement(tag);if(text!=null)n.textContent=text;if(cls)n.className=cls;return n};
 const checked=r=>{if(r.error)throw Error(r.error.message);return r.data};
 const link=(text,url)=>{const a=E('a',text,'action');a.href=url;return a};
 const read=(client,table,room,columns='*')=>client.from(table).select(columns).eq('room',room).maybeSingle().then(checked);
 function screen({state,session,output,live,known}){
  if(live?.projected_round)return {id:'live',title:'Votación · Paquillo Live',subtitle:(live.round?.config?.title||'Pregunta en TV')+' · '+({open:'Abierta',paused:'Pausada',closed:'Cerrada',revealed:'Resultado revelado'}[live.round?.phase]||'En pantalla')};
  if(output?.media?.jj_intro)return {id:'intro',title:'Intro en TV',subtitle:output.media.intro_poster?'Cartel final':'Aviso o vídeo de introducción'};
  if(!state||!known)return {id:'waiting',title:'Conectando…',subtitle:'Esperando el estado de la sala.'};
  if(state.phase==='open'||session?.status==='playing')return {id:'game',title:'Juego activo',subtitle:state.title||'Prueba de los Jefes'};
  if(output?.media)return {id:'media',title:'Multimedia en TV',subtitle:output.media.title||'Vídeo o audio'};
  if(state.jj_show?.type==='team_draw')return {id:'result',title:'Sorteo de equipos en TV',subtitle:state.body||'Equipos sorteados'};
  if(state.phase!=='idle')return {id:'result',title:'Resultados en TV',subtitle:state.title||'Última prueba'};
  return {id:'idle',title:'En espera',subtitle:'Nada activo en la TV.'};
 }
 function mount({parent,client,room,phase6,phase7,control,getState,getLive,refreshLive,notify,go,privatePresentation,getWorkspace,refreshWorkspace}){
  const root=E('section',null,'central-remote');parent.append(root);
  const title=E('h3','🎛️ Mando en directo'),head=E('div',null,'remote-top'),tvLink=link('↗ Abrir TV','?mode=tv');tvLink.className='remote-open-tv';tvLink.target='_blank';tvLink.rel='noopener';head.append(title,tvLink);
  const status=E('p','','muted remote-online');status.setAttribute('role','status');
  const feedback=E('p','','central-note');feedback.hidden=true;feedback.setAttribute('role','status');
  const main=E('section',null,'remote-screen'),name=E('strong','','remote-state'),sub=E('p','','muted'),row=E('div',null,'remote-controls'),picker=E('div',null,'remote-launch-options');picker.hidden=true;
  main.append(E('span','QUÉ HAY EN LA TV','eyebrow'),name,sub,row,picker);
  let busy=false,polling=false,session=null,output=null,dj=null,report=null,intro=null,checkedAt=0,error='',viewKey='',optsKey='',expanded=false,all=[];
  const announce=(message,bad=false)=>{feedback.textContent=message;feedback.hidden=false;feedback.classList.toggle('jj-media-error',bad);notify?.(message)};
  const rpc=(fn,args)=>client.rpc(fn,args).then(checked);
  const rpc6=(action,p={})=>rpc('nav6_control',{p_room:room,p_action:action,p}).then(ok=>{if(ok!==true)throw Error('La orden no se ha aplicado. Actualiza el estado.')});
  const rpc7=(action,value='')=>rpc('nav7_command',{p_room:room,p_action:action,p_value:value});
  const rpcI=action=>rpc('nav_intro_command',{p_room:room,p_action:action});
  const rpcDJ=action=>rpc('nav71_dj_set',{p_room:room,p_action:action,p_value:''});
  const common=async action=>{if(!await control(action))throw Error('No se pudo aplicar la orden a la prueba.')};
  const get=()=>getLive?.()||{known:false,data:null};
  const freshTV=()=>{const age=Date.now()-Date.parse(report?.updated_at);return age>=-1000&&age<10000};
  const isReady=()=>checkedAt>0&&Date.now()-checkedAt<9000&&!error;
  const remoteState=()=>screen({state:getState(),session,output,live:get().data,known:isReady()});
  const button=(label,fn,cls)=>{const n=E('button',label,cls);n.type='button';n.onclick=()=>fn(n);return n};
  const action=(label,fn,cls)=>button(label,async(n)=>{
   if(n.disabled||busy)return;
   busy=true;feedback.hidden=true;paint();
   try{const msg=await fn();if(msg!==false)announce(typeof msg==='string'?msg:'✓ Orden enviada.')}
   catch(e){announce(e.message||String(e),true)}
   finally{busy=false;await Promise.allSettled([poll(),refreshLive?.()]);paint()}
  },cls);
  const liveLink=link('🔴 Pregunta de Live','../paquillo-live/?mode=host');
  const music=E('section',null,'central-item remote-music'),musicStatus=E('p','','muted'),musicButtons=E('div',null,'remote-controls');
  const play=action('▶ Reanudar',()=>rpcDJ('play'),'primary'),pause=action('⏸ Pausar',()=>rpcDJ('pause'));
  const skip=action('⏭ Siguiente',async()=>{if(!freshTV()||!report?.status?.dj_can_skip)throw Error('Spotify Connect no está listo. Puedes cambiar la canción en Spotify.');if(!await rpc('nav74_spotify_skip',{p_room:room}))throw Error('Ya hay un cambio pendiente.');return '✓ Cambio de canción solicitado.'});
  const spotify=link('Abrir Spotify','https://open.spotify.com/');spotify.target='_blank';spotify.rel='noopener';
  musicButtons.append(play,pause,skip,spotify);music.append(E('strong','🎧 Spotify'),musicStatus,musicButtons);
  async function noLive(){
   const data=await rpc('paqui_live_state',{p_session:null,p_host:false});
   if(!data||data.locked)throw Error('No se puede confirmar el estado de Paquillo Live.');
   if(data.projected_round)throw Error('Retira primero la pregunta de Live de la TV.');
  }
  async function liveAction(type,expected){
   const data=await rpc('paqui_live_state',{p_session:null,p_host:false});
   if(data?.projected_round!==expected||!data?.session?.id)throw Error('La pregunta en TV ha cambiado. Vuelve a pulsar si procede.');
   if(type!=='hide_tv'&&data.round?.id!==expected)throw Error('La pregunta en TV ya no es la activa.');
   if(type==='close'&&!['open','paused'].includes(data.round?.phase))throw Error('La votación ya no está abierta.');
   if(type==='reveal'&&data.round?.phase!=='closed')throw Error('La votación todavía no está cerrada.');
   if(['show_top3','show_all'].includes(type)&&data.round?.phase!=='revealed')throw Error('Todavía no hay resultados revelados.');
   await rpc('paqui_live_act',{p_action:type,p_payload:{session:data.session.id,round:expected}});
   return ({hide_tv:'✓ Live retirado. Se conservan las respuestas.',close:'✓ Votación cerrada, sin revelar.',reveal:'✓ Resultado revelado.',show_top3:'✓ Top 3 en TV.',show_all:'✓ Todos los resultados en TV.'})[type];
  }
  const shortcuts=E('div',null,'remote-links');
  const launchIntro=action('🎬 Lanzar intro',async()=>{await noLive();await rpcI('play')});
  shortcuts.append(liveLink);
  if(phase7)shortcuts.prepend(launchIntro);
  const choice=E('select');choice.setAttribute('aria-label','Elegir juego oficial');
  const launch=async id=>{await noLive();if(getState()?.phase!=='idle')throw Error('Retira lo que hay en la TV antes de lanzar otro juego.');await rpc6('launch',id?{id}:{});expanded=false;return '✓ Juego lanzado.'};
  const random=action('🎲 Al azar',()=>launch(''),'primary'),picked=action('Lanzar elegido',()=>{if(!choice.value)throw Error('Selecciona un juego.');return launch(choice.value)});
  const cancel=button('Cancelar',()=>{expanded=false;paint();row.firstElementChild?.focus()});
  choice.addEventListener('change',()=>paint());picker.append(random,choice,picked,cancel);
  const privateBox=E('details',null,'central-fold remote-extra'),privateContent=E('div',null,'stack');
  if(privatePresentation){privateBox.append(E('summary','🔒 Presentación privada'),privateContent);privateBox.addEventListener('toggle',()=>{if(privateBox.open&&!privateContent.childNodes.length)privatePresentation(privateContent)})}
  root.append(head,main,shortcuts);
  const drawConfig=window.NavidadTeamDraw?.config({parent:root,client,getWorkspace,getState,notify,after:refreshWorkspace});
  if(phase7)root.append(music);
  root.append(status,feedback);
  if(privatePresentation)root.append(privateBox);
  function paint(){
   if(!root.isConnected)return;
   const s=remoteState(),ll=get(),p=ll.data?.projected_round,r=ll.data?.round?.phase,official=phase6&&session?.status==='playing';
   const resultsView=ll.data?.round?.results_view||'top3', liveConfig=ll.data?.round?.config;
   const key=JSON.stringify([s.id,p,r,resultsView,liveConfig?.kind,liveConfig?.winner_only,official,phase6]);
   if(key!==viewKey){
    viewKey=key;expanded=false;row.replaceChildren();
    if(s.id==='idle'&&phase6)row.append(button('▶ Lanzar juego',()=>{expanded=!expanded;paint();if(expanded)random.focus()},'primary'));
    else if(s.id==='game'){
     const open=button('Ver mandos del juego',()=>go(official?'official':'direct'),'primary');
     row.append(open,action('Finalizar juego',async()=>{
      if(!confirm('¿Finalizar el juego activo?'))return false;
      const before=getState();
      if(official){const fresh=await read(client,'nav6_session',room,'status,active_round');if(fresh?.status!=='playing'||fresh.active_round!==before?.round_id)throw Error('El juego activo ha cambiado.');await rpc6('finish')}
      else{if(before?.phase!=='open')throw Error('No hay juego abierto.');await common('close')}
     },'danger'));
    }else if(s.id==='live'){
     if(['open','paused'].includes(r))row.append(action('Cerrar votación',()=>liveAction('close',p),'primary'));
     if(r==='closed')row.append(action('Revelar resultado',()=>liveAction('reveal',p),'primary'));
     if(r==='revealed'&&liveConfig&&liveConfig.kind!=='text'&&!liveConfig.winner_only){
      row.append(action('Mostrar top 3',()=>liveAction('show_top3',p),resultsView==='top3'?'primary':''),
       action('Mostrar todos',()=>liveAction('show_all',p),resultsView==='all'?'primary':''));
     }
     row.append(action('↩ Retirar de TV',()=>liveAction('hide_tv',p),r==='revealed'?'primary':''));
    }else if(s.id==='intro')row.append(action('↩ Retirar intro de TV',()=>rpcI('stop'),'primary'));
    else if(s.id==='media')row.append(action('↩ Retirar multimedia de TV',()=>rpc7('stop'),'primary'));
    else if(s.id==='result')row.append(action('↩ Volver a espera',()=>common('idle'),'primary'));
   }
   name.textContent=s.title;sub.textContent=s.subtitle;
   status.textContent=error?'⚠️ '+error:freshTV()?'● TV conectada y enviando estado':'○ TV sin confirmación reciente';
   const ready=isReady()&&ll.known;
   for(const n of row.querySelectorAll('button'))n.disabled=busy||!ready;
   picker.hidden=!expanded||s.id!=='idle'||!phase6;
   if(drawConfig)drawConfig.hidden=s.id!=='idle'||!ready;
   const options=(session?.game_order||[]).filter(id=>window.NavidadCatalog?.includes(id)&&!session?.excluded?.includes(id));
   const opt=JSON.stringify(options);
   if(optsKey!==opt){optsKey=opt;const old=choice.value;choice.replaceChildren(new Option('Selecciona un juego',''),...options.map(id=>new Option(window.NavidadCatalog.entries[id],id)));if(options.includes(old))choice.value=old}
   random.disabled=busy||!ready||!options.length;picked.disabled=busy||!ready||!choice.value;choice.disabled=busy;
   launchIntro.disabled=busy||!ready||s.id!=='idle'||!intro?.video||!intro?.photo;
   if(phase7){
    const val=freshTV()&&report?.status?.revision===dj?.revision?report?.status?.dj:null;
    const label={playing:'Sonando',paused:'En pausa',loading:'Cargando',error:'Error de reproducción',unconfirmed:'Sin confirmar'}[val];
    musicStatus.textContent=label||(!dj?'Spotify no disponible':dj.enabled?'Reproducción solicitada · sin confirmar':'En pausa');
    play.disabled=busy||!isReady()||!dj||dj.enabled;
    pause.disabled=busy||!isReady()||!dj?.enabled;
    skip.disabled=busy||!isReady()||!dj?.enabled||!!p||!freshTV()||!report?.status?.dj_can_skip;
    skip.title=skip.disabled?'Disponible cuando Spotify Connect está sonando en la salida de la TV.':'Saltar canción en la salida de la TV';
   }
  }
  async function poll(){
   if(polling||!root.isConnected)return;polling=true;
   try{
    const promises=[
     phase6?read(client,'nav6_session',room,'status,active_round,game_order,excluded'):null,
     phase7?read(client,'nav7_output',room,'media'):null,
     phase7?read(client,'nav71_dj',room,'enabled,revision'):null,
     phase7?read(client,'nav72_tv_status',room,'status,updated_at'):null,
     phase7&&!intro?rpc('nav_intro_configure'):intro
    ];
    const [se,ou,djResult,re,inc]=await Promise.allSettled(promises);
    if(se.status==='rejected'||ou.status==='rejected')throw Error('No se pudo actualizar el estado de la TV.');
    session=se.value;output=ou.value;dj=djResult.value;report=re.value;intro=inc.value;checkedAt=Date.now();error='';
   }catch(e){error=e.message||String(e)}
   finally{polling=false;paint()}
  }
  const t=setInterval(()=>{if(!root.isConnected){clearInterval(t);return}if(!document.hidden){paint();void poll()}},1600);
  paint();void poll();
 }
 return Object.freeze({mount,screen});
})();
