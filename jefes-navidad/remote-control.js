/* Mando de la cena. Las acciones de sala se validan en una única transacción. */
window.NavidadRemote=(()=>{
 'use strict';
 const E=(tag,text,cls)=>{const n=document.createElement(tag);if(text!=null)n.textContent=text;if(cls)n.className=cls;return n};
 const btn=(label,fn,cls)=>{const b=E('button',label,cls);b.type='button';b.onclick=fn;return b};
 const link=(text,url)=>{const a=E('a',text,'action');a.href=url;a.target='_blank';a.rel='noopener';return a};
 const field=(title,n)=>{const l=E('label',title);l.append(n);return l};
 const select=items=>{const s=E('select');for(const [v,t] of items)s.add(new Option(t,v));return s};
 const row=(...items)=>{const r=E('div',null,'remote-row');r.append(...items);return r};
 const checked=r=>{if(r.error)throw Error(r.error.message);return r.data};
 const fmt=sec=>{const n=Math.max(0,Math.ceil(sec));return Math.floor(n/60)+':'+String(n%60).padStart(2,'0')};
 const paths={
  games:'M8 6h8c3 0 4 2 5 7l1 5a2 2 0 0 1-3.5 1.5L15 16H9l-3.5 3.5A2 2 0 0 1 2 18l1-5c1-5 2-7 5-7ZM6 11h4m-2-2v4m7-1h.1m2-2h.1',
  toast:'M4 5l5-2 2 6a3 3 0 0 1-5.7 2ZM5 8l5-2m-1 7 2 6m-3 1 5-2M20 5l-5-2-2 6a3 3 0 0 0 5.7 2ZM19 8l-5-2m2 7-2 6m-2-1 5 2',
  intro:'M3 9h18v10a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2ZM3 9 2 5l18-3 1 4Zm3-5 4 4m3-5 4 4m-7 5v6l5-3Z',
  private:'M6 10h12a2 2 0 0 1 2 2v7a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2v-7a2 2 0 0 1 2-2Zm1 0V7a5 5 0 0 1 10 0v3m-5 4v3',
  live:'M9 12a3 3 0 1 0 6 0 3 3 0 1 0-6 0ZM7 7a7 7 0 0 0 0 10M17 7a7 7 0 0 1 0 10M4 4a11 11 0 0 0 0 16M20 4a11 11 0 0 1 0 16',
  teams:'M7 11a4 4 0 1 0 0-8 4 4 0 1 0 0 8Zm-6 9v-1a6 5 0 0 1 12 0v1M15 4a4 4 0 0 1 0 7m2 3a6 5 0 0 1 5 5v1',
  award:'M6 3h12v6a6 6 0 0 1-12 0Zm0 2H2v2a5 5 0 0 0 5 5M18 5h4v2a5 5 0 0 1-5 5m-5 3v6m-4 0h8',
  music:'M9 18V5l12-2v13M9 9l12-2M9 18a3.5 3 0 1 1-7 0 3.5 3 0 1 1 7 0Zm12-2a3.5 3 0 1 1-7 0 3.5 3 0 1 1 7 0Z',
  timer:'M12 6a8 8 0 1 0 0 16 8 8 0 1 0 0-16Zm0 4v4l3 2M9 2h6m-3 0v4m6 2 2-2'
 };
 function icon(id){
  const ns='http://www.w3.org/2000/svg',svg=document.createElementNS(ns,'svg'),path=document.createElementNS(ns,'path');
  svg.setAttribute('viewBox','0 0 24 24');svg.setAttribute('aria-hidden','true');svg.classList.add('remote-icon');path.setAttribute('d',paths[id]);svg.append(path);return svg;
 }
 const voting=d=>['open','paused'].includes(d.live.phase);
 const available=d=>!d.occupied&&!d.expected.projected&&!d.expected.private&&!d.media&&!voting(d)&&d.expected.phase==='idle'&&d.expected.timer!=='playing';
 function screen(d){
  const e=d.expected,live=d.live;
  if(d.occupied)return ['TV reservada','Control desde la cuenta de origen'];
  if(e.private)return ['Presentación privada','Solo en tu TV'];
  if(e.projected||voting(d))return [live.question||'Paquillo Live',(!e.projected?'Fuera de TV · ':'Live · ')+({open:'Votación abierta',paused:'En pausa',closed:'Cerrada',revealed:'Resultados'}[live.phase]||'En pantalla')];
  if(d.show==='team_draw')return ['Sorteo de equipos','Reparto en TV'];
  if(e.timer==='playing')return [d.title||window.NavidadCatalog.entries[d.active],d.media?'Juego · Vídeo en TV':'Juego en curso'];
  if(d.media)return [d.media.intro?'Intro de los Jefes':d.media.title||'Multimedia',d.media.poster?'Cartel final':'En televisión'];
  if(e.phase==='open')return [d.title||'Prueba en curso',['quiz','vote','buzzer','text'].includes(d.kind)?d.votes+' respuestas':'En directo'];
  if(e.phase!=='idle')return [d.title||'Resultados',e.phase==='ranking'?'Clasificación':'Resultados en TV'];
  if(e.timer==='running')return ['Próxima orden','Cuenta atrás'];
  return ['En espera',e.timer==='paused'?'Cuenta atrás pausada':d.timer.armed?'Agenda automática activa':'TV libre'];
 }
 function mount({parent,client,room,phase6,phase7,notify,getState,go,privatePresentation,getWorkspace,refreshWorkspace,refreshLive,sync,mutate,finaleContext,unifiedReady}){
  let data=null,busy=false,polling=false,ticket=0,lastSync=0,offset=0,error='',opened='',gameKey='',panelRound='',actionKey='';
  const root=E('section',null,'central-remote');parent.append(root);
  const title=E('h1','Mando'),tv=link('Abrir TV ↗','?mode=tv'),connection=E('span','Conectando…','remote-online');
  const top=E('div',null,'remote-top');top.append(title,connection,tv);
  const state=E('section',null,'remote-screen'),name=E('strong','Conectando…'),sub=E('small'),info=E('div',null,'remote-current');
  info.setAttribute('role','status');info.append(sub,name);
  const contextual=E('div',null,'remote-row remote-context');
  const valid=()=>data&&!error&&Date.now()-lastSync<9000;
  const rpc=async(fn,params,limit=8000)=>{
   const c=new AbortController(),t=setTimeout(()=>c.abort(),limit);
   try{return checked(await client.rpc(fn,params).abortSignal(c.signal))}finally{clearTimeout(t)}
  };
  function accept(snapshot){
   if(!snapshot?.expected)throw Error('No se pudo leer la sala.');
   data=snapshot;offset=Date.parse(snapshot.server_time)-Date.now();lastSync=Date.now();error='';
  }
  async function poll(){
   if(polling||busy||!root.isConnected)return;
   polling=true;const id=++ticket;
   try{const d=await rpc('nav_remote',{p_action:'status'},5500);if(id===ticket)accept(d)}
   catch(e){if(id===ticket)error=e.message||'Sin conexión'}
   finally{polling=false;paint()}
  }
  async function run(fn){
   if(busy||!valid())throw Error('Espera a que se sincronice el mando.');
   ++ticket;busy=true;paint();
   try{const message=await fn();if(message)notify(message);return true}
   finally{busy=false;paint();void poll()}
  }
  async function send(action,params={}){
   const next=await rpc('nav_remote',{p_action:action,p_payload:{...params,expected:data.expected}});
   accept(next);
   if(action==='close'){choose('');root.querySelectorAll('details.remote-fold[open]').forEach(x=>x.open=false)}
   paint();void refreshLive?.();void sync?.();
   if(['gate','close','results','game','manual','toast'].includes(action))void refreshWorkspace();
  }
  const action=(label,fn,cls,enable=()=>true)=>{
   const b=btn(label,()=>{if(!b.disabled)void run(fn).catch(e=>notify(e.message||'No se pudo enviar la orden.'))},cls);
   b.canRun=enable;b.dataset.remoteAction='';return b;
  };
  const launch=(label,key,payload,enable=available)=>action(label,async()=>{
   const p=payload?.()||{};await send(key,p);if(key!=='game')choose('');
  },'primary',enable);
  const stop=action('Cerrar todo',async()=>{
   const e=data.expected;
   if((voting(data)||e.timer==='playing'||(e.phase==='open'&&['text','vote','quiz','buzzer'].includes(data.kind)))&&
     !confirm('¿Cerrar la actividad y volver a espera? Se guardan los resultados y se detiene la cuenta atrás.'))return;
   await send('close');root.scrollIntoView({block:'start'});return 'TV en espera · Música y acceso sin cambios';
  },'remote-stop',d=>!d.occupied);
  stop.title='Cierra la actividad y las proyecciones. Mantiene el acceso y la música de fondo.';
  state.append(info,stop);
  const people=btn('',()=>go('people'),'remote-people');
  const gate=action('Acceso',async()=>{
   const open=data.expected.gate;
   if(!confirm(open?'¿Cerrar el acceso al grupo?':'¿Abrir ahora el acceso a todos los participantes?'))return;
   await send('gate');return open?'Acceso cerrado al grupo':'Acceso abierto al grupo';
  },'remote-gate',d=>unifiedReady&&(d.expected.gate||available(d)));
  const access=row(people,gate);access.classList.add('remote-access');
  const err=E('p',null,'remote-error');err.hidden=true;
  const occupied=E('p','Pulsa «Cerrar todo» antes de lanzar otra actividad.','remote-hint');occupied.hidden=true;
  const tiles=E('div',null,'remote-tiles'),drawer=E('div',null,'remote-drawer');
  root.append(top,state,err,contextual,access,tiles,occupied,drawer);
  const panes=new Map();
  function updateHint(){
   occupied.hidden=!opened||!data||available(data)||(opened==='games'&&data.expected.timer==='playing');
  }
  function choose(id){
   opened=id;
   if(id)for(const f of root.querySelectorAll('details.remote-fold[open]'))f.open=false;
   for(const [key,{b,box}] of panes){box.hidden=key!==id;b.setAttribute('aria-expanded',String(key===id))}
   drawer.hidden=!id;
   updateHint();
  }
  function tile(id,label){
   const b=btn('',()=>choose(opened===id?'':id),'remote-tile'),box=E('section',null,'remote-body');
   box.id='remote-'+id;b.setAttribute('aria-controls',box.id);b.append(icon(id),E('span',label));
   tiles.append(b);drawer.append(box);panes.set(id,{b,box});return box;
  }
  const games=tile('games','Juegos'),toast=tile('toast','Brindis'),intro=phase7?tile('intro','Intro'):null,priv=privatePresentation?tile('private','Privada'):null;
  choose('');
  const choices=E('div',null,'remote-games'),activePanel=E('div',null,'remote-active');
  const count=E('strong'),random=launch('Al azar','game',null,d=>available(d)&&options(d).length>0);
  const library=btn('Todos los juegos',()=>go('official'));
  const opts=row(count,random);games.append(opts,choices,activePanel,library);
  function options(d){return d.order.filter(id=>window.NavidadCatalog.includes(id)&&!d.excluded.includes(id))}
  function jj(pane,section){
   window.NavidadJJ.mount({client,room,pane,getWorkspace,mutate,notify,getState,go,section,phase7});
  }
  function paintGames(d){
   const playing=d.expected.timer==='playing',ids=options(d),k=JSON.stringify([ids,d.completed,phase6]);
   opts.hidden=choices.hidden=playing;activePanel.hidden=!playing;
   panes.get('games').b.lastChild.textContent=playing?'En juego':'Juegos';
   if(k!==gameKey){
    gameKey=k;choices.replaceChildren();
    count.textContent=ids.filter(id=>!d.completed.includes(id)).length+' pendientes';
    if(!phase6||!ids.length)choices.append(E('p','Sin juegos disponibles.'));
    else for(const id of ids){
     const done=d.completed.includes(id),b=launch(window.NavidadCatalog.entries[id],'game',()=>({id}));
     b.className='remote-game';b.append(E('small',done?'Repetir':'▶'));choices.append(b);
    }
   }
   const key=playing?d.expected.round:'';
   if(key!==panelRound){
    panelRound=key;activePanel.replaceChildren();
    if(playing&&phase6){jj(activePanel,'active');if(!opened||opened==='games')choose('games')}
   }
  }
  const words=E('textarea');words.maxLength=180;words.rows=2;words.value='¡Arriba esas copas! Por los Paquillos y por otro año juntos. ¡Salud!';
  toast.append(field('Texto del brindis',words),launch('Lanzar brindis','toast',()=>({message:words.value.trim()})));
  if(intro)intro.append(launch('Lanzar intro','intro',null,d=>available(d)&&d.intro),btn('Vídeo y cartel de la intro',()=>go('introfiles')));
  function lazy(parent,label,init){
   const f=E('details',null,'central-fold'),content=E('div',null,'remote-body');
   f.append(E('summary',label),content);parent.append(f);
   f.ontoggle=()=>{if(f.open&&!content.childElementCount)init(content)};return f;
  }
  const privateNote=E('p',null,'muted');
  if(priv){
   priv.append(privateNote,action('Lanzar la privada',async()=>{
    if(!confirm('¿Lanzar la presentación privada guardada en tu TV?'))return;
    await send('private');choose('');
   },'primary',d=>available(d)&&d.owner_tv));
   lazy(priv,'Vista previa y edición',p=>privatePresentation(p,true));
  }
  const folds=E('div',null,'remote-folds');root.append(folds);
  function fold(id,label,existing){
   const f=existing||E('details'),s=existing?.querySelector('summary')||E('summary'),note=E('small'),box=E('div',null,'remote-body');
   f.name='jj-remote';f.classList.add('remote-fold');s.replaceChildren(icon(id),E('strong',label),note);
   if(!existing)f.append(s,box);folds.append(f);
   f.addEventListener('toggle',()=>{if(f.open){choose('');for(const other of folds.querySelectorAll('details.remote-fold[open]'))if(other!==f)other.open=false}});
   return {f,box,note};
  }
  const live=fold('live','Paquillo Live');
  const question=E('input');question.placeholder='¿Quién se lleva el premio?';question.maxLength=300;
  const kind=select([['award','Votar entre los presentes'],['poll','Elegir una opción'],['text','Respuesta libre']]);
  const seconds=select([15,30,45,60,90,120].map(n=>[n,n+' s']));seconds.value='45';
  const lines=E('textarea');lines.placeholder='Una opción por línea';lines.hidden=true;lines.setAttribute('aria-label','Opciones');
  kind.onchange=()=>lines.hidden=kind.value!=='poll';
  const ask=action('Lanzar pregunta',async()=>{
   const title=question.value.trim(),type=kind.value;
   if(!title)throw Error('Escribe la pregunta.');
   const options=type==='award'?getWorkspace().participants.filter(p=>p.active!==false).map(p=>({member_id:p.member_id||p.id,label:p.name})):
     type==='poll'?lines.value.split(/\r?\n/).map(x=>x.trim()).filter(Boolean).map(label=>({label})):[];
   if(type!=='text'&&options.length<2)throw Error('Indica al menos dos opciones.');
   await send('question',{config:{kind:type,title,seconds:Number(seconds.value),options,secret:true,no_self:type==='award'}});
   question.value='';lines.value='';live.f.open=false;state.scrollIntoView({block:'start'});
  },'primary',d=>available(d)&&!!d.expected.live);
  const recall=action('Volver a mostrar la última pregunta',()=>send('live',{op:'show_tv'}),'',d=>available(d)&&!!d.expected.question);
  const qHint=E('small',null,'muted');
  live.box.append(field('Pregunta rápida',question),row(field('Votación',kind),field('Tiempo',seconds)),lines,qHint,ask,recall,link('Banco de preguntas y trivial ↗','../paquillo-live/?mode=host'));
  const draw=window.NavidadTeamDraw?.config({parent:folds,client,getWorkspace,getState,notify,canProject:()=>valid()&&!busy&&available(data),after:async()=>{await Promise.all([refreshWorkspace(),sync(),poll()]);if(draw)draw.open=false}});
  const teams=draw?fold('teams','Sorteo de equipos',draw):null;
  const awards=fold('award','Puntos y gala');
  function projectRank(type){
   return action(type==='person'?'Individual':'Por equipos',async()=>{
    const ranking=finaleContext().scores(type).map(({name,points})=>({name,points}));
    if(!ranking.length)throw Error('No hay participantes o equipos.');
    await send('ranking',{ranking});awards.f.open=false;
   },'',d=>available(d)&&(type==='person'||getWorkspace().teams.length));
  }
  if(phase6)lazy(awards.box,'Repartir puntos',p=>jj(p,'quick'));
  awards.box.append(E('span','Clasificación en TV'),row(projectRank('person'),projectRank('team')));
  function context(pane){
   const ctx=finaleContext();
   return {...ctx,pane,compact:true,control:async(a,game)=>{
    if(a==='idle')return true;
    if(a==='close')return run(()=>send('close'));
    if(a==='launch')return run(()=>send('manual',{game}));
    return ctx.control(a,game);
   }};
  }
  if(window.NavidadFinale){
   lazy(awards.box,'Gala de premios',p=>window.NavidadFinale.galaResults(context(p)));
   lazy(awards.box,'Cuentacopas',p=>window.NavidadPhase4.cupGala(context(p)));
   lazy(awards.box,'Paquillo Wrapped',p=>window.NavidadFinale.wrapped(context(p)));
  }
  awards.box.append(row(btn('Votar premios',()=>go('gala')),btn('Ajustar puntos',()=>go('score'))));
  const music=fold('music','Música y vídeos');
  const play=action('Reanudar',async()=>{
   await rpc('nav71_dj_set',{p_room:room,p_action:data.spotify.enabled?'pause':'play',p_value:''});
  },'primary',d=>d.spotify.enabled!=null);
  const skip=action('Siguiente',async()=>{
   if(!await rpc('nav74_spotify_skip',{p_room:room}))throw Error('Ya hay un cambio pendiente.');
  },'',d=>d.spotify.enabled&&d.spotify.skip&&!d.expected.projected);
  const effect=(label,tone)=>action(label,()=>rpc('nav7_command',{p_room:room,p_action:tone?'sound':'stop_sound',p_value:tone}).then(()=>null),'',d=>!d.expected.private&&!d.occupied);
  music.box.append(row(play,skip),row(effect('Alerta','classic'),effect('Aplausos','success'),effect('Silenciar aviso','')));
  lazy(music.box,'Reproducir un vídeo o audio',async p=>{
   const media=select([['','Elige un archivo']]);media.setAttribute('aria-label','Multimedia');
   p.append(media,launch('Reproducir en TV','media',()=>({id:media.value}),d=>available(d)&&!!media.value));media.onchange=paint;
   try{for(const a of checked(await client.from('nav7_assets').select('id,title').order('title')))media.add(new Option(a.title,a.id))}
   catch(e){notify(e.message)}paint();
  });
  music.box.append(row(link('Spotify ↗','https://open.spotify.com/'),btn('Mesa de sonido',()=>go('sounddesk'))));
  music.f.hidden=!phase7;
  const timing=fold('timer','Tiempo y más');
  const timer=action('Iniciar cuenta atrás',()=>send('timer'),'',available);
  timing.box.append(timer,row(btn('Ajustar tiempo',()=>go('timer')),btn('Escaleta',()=>go('escaleta'))),
   row(btn('Ruletas',()=>go('surprise')),btn('Misiones',()=>go('missions'))),row(btn('Penalizaciones',()=>go('penalties')),btn('Biblioteca',()=>go('manualtests'))),
   row(btn('Asistencia',()=>go('people')),link('Vista móvil ↗','?mode=play')));
  const monitor=btn('Ver monitor y respuestas',()=>document.getElementById('stage').scrollIntoView({block:'start'}));
  timing.box.append(monitor);
  function paintContext(d){
   const e=d.expected,l=d.live,key=JSON.stringify([e,l.phase,l.view,l.can_expand,d.kind]);
   if(key===actionKey)return;actionKey=key;contextual.replaceChildren();
   const add=(label,op,cls)=>contextual.append(action(label,()=>send('live',{op}),cls));
   if(e.projected||voting(d)){
    if(voting(d)){
     add('Cerrar votación','close','primary');
     if(l.phase==='open'){add('+10 s','extend');add('Pausar','pause')}else add('Reanudar','resume');
    }
    if(l.phase==='closed')add('Revelar resultado','reveal','primary');
    if(l.phase==='revealed'&&l.can_expand){add('Top 3','show_top3',l.view==='top3'?'primary':'');add('Todos','show_all',l.view==='all'?'primary':'')}
    if(!e.projected)add('Mostrar en TV','show_tv');else add('Retirar de TV','hide_tv');
   }else if(e.timer==='playing'){
    contextual.append(btn('Controles del juego',()=>{choose('games');drawer.scrollIntoView({block:'start'})},'primary'));
    if(d.media)contextual.append(action('Quitar vídeo',()=>send('remove_media')));
   }else if(e.phase==='open'&&['quiz','vote','text','buzzer'].includes(d.kind)){
    contextual.append(action('Cerrar y mostrar resultados',()=>send('results'),'primary'));
   }
  }
  function paint(){
   if(!root.isConnected)return;
   const d=data,ready=valid();
   err.hidden=!error;err.textContent=error?'Sin sincronizar · '+error:'';
   root.setAttribute('aria-busy',String(busy));
   connection.textContent=!ready?'Conectando…':d.tv?'TV conectada':'TV sin confirmar';
   connection.classList.toggle('online',!!ready&&d.tv);
   if(d){
    const e=d.expected,workspace=getWorkspace(),n=workspace.participants.filter(p=>p.active!==false).length;
    const [label,detail]=screen(d);
    const time=e.timer==='running'?fmt((Date.parse(d.timer.deadline)-Date.now()-offset)/1000):e.timer==='paused'?fmt(d.timer.remaining):'';
    const left=d.live.phase==='open'&&d.live.ends?' · '+fmt((Date.parse(d.live.ends)-Date.now()-offset)/1000):'';
    if(name.textContent!==label)name.textContent=label;
    const caption=(busy?'Enviando…':detail+left+(time?' · '+time:''));
    if(sub.textContent!==caption)sub.textContent=caption;
    state.classList.toggle('on-air',!available(d)||!!time);
    people.textContent=n+' presentes ›';gate.textContent=e.gate?'Cerrar acceso':'Abrir acceso';
    gate.classList.toggle('is-open',e.gate);gate.title=e.gate?'El grupo puede entrar':'Acceso cerrado al grupo';
    paintContext(d);paintGames(d);
    updateHint();
    privateNote.textContent=d.owner_tv?'Tu TV está conectada. Se usará la versión guardada.':'Abre la TV con tu cuenta para lanzar la presentación.';
    live.note.textContent=voting(d)?'En curso':d.live.title||'Sin sesión';recall.hidden=!e.question||!!e.projected||voting(d);
    qHint.textContent=e.live?'Voto secreto. En los premios no se puede votar a uno mismo.':'Inicia una sesión en el banco de preguntas.';
    if(teams)teams.note.textContent=workspace.teams.length?workspace.teams.length+' equipos':n+' personas';
    music.note.textContent=({playing:'Sonando',paused:'Pausa',error:'Revisar TV',loading:'Cargando'})[d.spotify.status]||(d.spotify.enabled?'Spotify':'En pausa');
    play.textContent=d.spotify.enabled?'Pausar':'Reanudar';
    timing.note.textContent=time||((d.timer.min===d.timer.max?d.timer.min/60:d.timer.min/60+'–'+d.timer.max/60)+' min');
    timer.textContent=e.timer==='running'?'Pausar cuenta atrás':e.timer==='paused'?'Reanudar cuenta atrás':'Iniciar cuenta atrás';
   }
   for(const b of root.querySelectorAll('[data-remote-action]'))b.disabled=busy||!ready||!b.canRun(d);
  }
  const events=new AbortController();
  const wake=()=>{if(!document.hidden){paint();void poll()}};
  document.addEventListener('visibilitychange',wake,{signal:events.signal});
  window.addEventListener('online',wake,{signal:events.signal});
  const interval=setInterval(()=>{
   if(!root.isConnected){events.abort();clearInterval(interval);return}
   if(!document.hidden){paint();void poll()}
  },1700);
  paint();void poll();
 }
 return Object.freeze({mount,screen});
})();
