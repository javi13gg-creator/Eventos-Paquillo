/* Central privada de los Jefes · fase 2 */
window.NavidadCentral=async function({client,room,sync,control,notify,getState,unifiedReady=false,phase3=false,phase4=false,phase6=false,phase6Reason='',phase7=false,phase7Reason='',privatePresentation=null}){
 const root=document.getElementById('controls'), $=id=>document.getElementById(id);
 const node=(tag,text,cls)=>{let n=document.createElement(tag);if(text!=null)n.textContent=text;if(cls)n.className=cls;return n};
 const btn=(text,fn,cls)=>{let b=node('button',text,cls);b.type='button';b.onclick=async()=>{if(b.disabled)return;b.disabled=true;try{await fn()}catch(e){notify(e.message||String(e))}finally{b.disabled=false}};return b};
 const uid=()=>crypto.randomUUID(), copy=x=>JSON.parse(JSON.stringify(x));
 let w=null,l=null,history=[],gate=false,tab=new URLSearchParams(location.search).get('section');if(!['official','settings','introfiles','sounddesk','manualtests'].includes(tab))tab='home';
 let editing=null,loading=false,saving=false,signature='',gameFilter='',gameSearch='';
 root.hidden=false;root.replaceChildren();
 const style=node('style');style.textContent='.central-tabs{display:grid;grid-template-columns:repeat(auto-fit,minmax(120px,1fr));gap:.5rem}.central-tabs button.active{background:#e8c981;color:#20170c}.central-list{display:grid;gap:.55rem}.central-item{padding:.8rem;border:1px solid #b897574d;border-radius:12px;background:#102219;display:grid;gap:.55rem}.central-item .buttons>*{min-width:0}.central-item img{width:42px;height:42px;border-radius:50%;object-fit:cover}.central-row{display:flex;align-items:center;gap:.7rem;flex-wrap:wrap}.central-row strong{flex:1}.central-number{font-variant-numeric:tabular-nums;color:#ffdf92;font-weight:900}.central-form{display:grid;gap:.7rem}.central-form label{display:grid;gap:.25rem}.central-note{border-left:3px solid #e8c981;padding:.65rem;background:#25382b}.central-scroll{max-height:420px;overflow:auto}.central-metrics{display:grid;grid-template-columns:repeat(3,1fr);gap:.5rem}.central-metrics div{background:#102219;padding:.7rem;border-radius:10px;text-align:center}.central-metrics strong{display:block;color:#ffdf92;font-size:1.5rem}.central-section h3{margin:.5rem 0}.central-section hr{border:0;border-top:1px solid #b897574d;margin:1rem 0}';
 root.append(style,node('div','CENTRAL DE OPERACIONES · SESIÓN ÚNICA','eyebrow'),node('h2','👑 Central de los Jefes'));
 const metrics=node('div',null,'central-metrics'), gateBox=node('div',null,'central-note'), tabs=node('div',null,'central-tabs'), pane=node('div',null,'central-section stack'), actions=node('div',null,'buttons');
 root.append(metrics,gateBox,tabs,actions,pane);actions.classList.add('central-live-actions');
 // Shared Paquillo Live projection control stays visible in every Central section.
 const liveProjectionBox=node('section',null,'central-item central-live-projection');
 liveProjectionBox.style.borderColor='#e8c981';
 const liveProjectionTitle=node('strong','🔴 Paquillo Live · Control TV'),liveProjectionStatus=node('p','Consultando televisión…','muted'),liveProjectionFeedback=node('p','','muted');
 liveProjectionFeedback.setAttribute('role','status');
 const liveProjectionButtons=node('div',null,'buttons');
 let liveProjection=null,liveReading=false,liveAgain=false,liveHiding=false,liveKnown=false;
 const liveHide=node('button','↩ Retirar Live de TV / volver a juegos','primary');liveHide.type='button';liveHide.disabled=true;
 liveProjectionButtons.append(liveHide);
 liveProjectionBox.append(liveProjectionTitle,liveProjectionStatus,liveProjectionButtons,liveProjectionFeedback);
 tabs.before(liveProjectionBox);
 function paintLiveProjection(){
  const projected=!!liveProjection?.projected_round;
  const phase=liveProjection?.round?.phase;
  liveProjectionBox.style.borderColor=projected?'#e8c981':'#b897574d';
  liveProjectionStatus.textContent=!liveKnown?'Estado de TV no disponible. Reintentando…':projected?'🔴 En TV · '+(liveProjection?.round?.config?.title||'Paquillo Live')+(phase?' · '+({open:'Abierta',paused:'Pausada',closed:'Cerrada',revealed:'Resultado revelado'}[phase]||phase):''):'🟢 Live fuera de TV · puedes continuar con los juegos';
  liveHide.disabled=liveHiding||!liveKnown||!projected||!liveProjection?.session?.id;
 }
 async function refreshLiveProjection(){
  if(liveReading){liveAgain=true;return}liveReading=true;
  try{
   const {data,error}=await client.rpc('paqui_live_state',{p_session:null,p_host:false});
   if(error)throw error;
   liveProjection=data;liveKnown=!!data&&!data.locked;
  }catch(e){liveKnown=false;console.warn('Central Live:',e.message)}
  finally{liveReading=false;paintLiveProjection();if(liveAgain){liveAgain=false;void refreshLiveProjection()}}
 }
 liveHide.onclick=async()=>{
  if(liveHide.disabled)return;
  liveHiding=true;paintLiveProjection();liveProjectionFeedback.textContent='';
  try{
   // Read fresh state before acting so another host's changes are reflected.
   const {data,error}=await client.rpc('paqui_live_state',{p_session:null,p_host:false});if(error)throw error;
   if(data?.projected_round){
    if(!data.session?.id)throw Error('No se encuentra la sesión de Live');
    const r=await client.rpc('paqui_live_act',{p_action:'hide_tv',p_payload:{session:data.session.id}});if(r.error)throw r.error;
   }
   liveProjectionFeedback.textContent='✓ Proyección retirada. La pregunta y sus respuestas se conservan.';
   notify('✓ Paquillo Live retirado de la televisión');
  }catch(e){liveProjectionFeedback.textContent=e.message||String(e);notify(liveProjectionFeedback.textContent)}
  finally{liveHiding=false;await refreshLiveProjection()}
 };
 const nav=m=>'?mode='+m;
 function anchor(label,href){let a=node('a',label,'action');a.href=href;return a}
 const a=anchor('📺 Abrir televisión',nav('tv',room));a.target='_blank';a.rel='noopener';
 const mobile=anchor('📱 Probar móvil',nav('play',room));mobile.target='_blank';mobile.rel='noopener';
 const closeRound=btn('Cerrar / revelar',()=>control('close'),'danger'),idleRound=btn('Pantalla de espera',()=>control('idle'));
 const monitor=node('div',null,'central-live-monitor');actions.append(monitor,a,mobile,closeRound,idleRound);
 function liveStatus(){let s=getState();let label=s?.phase==='open'?'🔴 Prueba activa':s?.phase==='closed'?'Resultados':s?.phase==='ranking'?'Clasificación':'En espera';monitor.textContent=label+(s?.title?' · '+s.title:'');const official=phase6&&!!s?.jj_show&&s.jj_show.type!=='team_draw';closeRound.disabled=s?.phase!=='open'||official;idleRound.disabled=!s||s.phase==='idle'||s.phase==='open'||official}
 const groups=[
 {id:'direct',icon:'📺',title:'En directo',desc:'Control del espectáculo y lanzamiento rápido',items:[['direct','Control TV'],['official','Juegos oficiales JJ'],...(phase6?[['timer','Temporizador']]:[]),['surprise','Ruletas y sorpresas'],...(window.NavidadFinale?[['escaleta','Escaleta de la noche']]:[]),...(phase3?[['missions','Misiones secretas']]:[])]},
 {id:'results',icon:'🏆',title:'Puntos y premios',desc:'Clasificación, retos y gala',items:[...(phase6?[['quickjj','Repartir puntos rápidos']]:[]),['score','Puntos y clasificación'],['penalties','Penalizaciones independientes'],...(phase4?[['gala','Gala y gran final'],...(window.NavidadFinale?[['wrapped','Paquillo Wrapped']]:[])]:[])]},
 {id:'admin',icon:'⚙️',title:'Configuración',desc:'Sala, archivos y pruebas manuales',items:[['settings','Sala'],['introfiles','Archivos de la intro'],['sounddesk','Vídeo y sonido manual'],['manualtests','Pruebas manuales'],['history','Historial y registros']],subgroups:[
  {title:'Participantes',items:[['people','Asistencia'],['teams','Equipos']]},
  {title:'Preparar juegos',items:[['preparejj','Preparar juegos JJ'],['soundlibrary','Sonidos y multimedia'],['games','Biblioteca de pruebas'],...(phase4?[['agenda','Agenda automática']]:[])]}
 ]}
 ];
 function go(id){if(id===tab)return;if(pane.querySelector('form[data-dirty="1"]')&&!confirm('Hay cambios sin guardar. ¿Salir de esta sección?'))return;tab=id;editing=null;draw();root.scrollIntoView({block:'start',behavior:'smooth'})}
 function navButton(id,title){const b=btn(title,()=>go(id));b.dataset.tab=id;b.setAttribute('aria-current',tab===id?'page':'false');return b}
 const homeBtn=navButton('home','🎛️ Mando');tabs.append(homeBtn);
 const liveTab=anchor('🔴 Paquillo Live','../paquillo-live/?mode=host');liveTab.classList.add('remote-live-menu');liveTab.style.cssText='background:#762938;border-color:#e8c981;color:#fff4d8;display:grid;place-items:center;min-height:44px';tabs.append(liveTab);
 for(const g of groups){const b=navButton(g.items[0][0],g.icon+' '+g.title);b.dataset.group=g.id;tabs.append(b)}
 const subnav=node('div',null,'central-subnav');tabs.after(subnav);
 function msg(t){return node('p',t,'muted')}
 function field(label,element){const n=node('label',label);n.append(element);return n}
 function input(type,value='',placeholder=''){let i=node('input');i.type=type;i.value=value;i.placeholder=placeholder;return i}
 function select(items,val=''){let s=node('select');for(const [v,t] of items){let o=node('option',t);o.value=v;s.append(o)}s.value=val||items[0]?.[0]||'';return s}
 function check(text,checked=true){let i=input('checkbox');i.checked=checked;i.style.width='auto';let l=node('label',null,'central-row');l.append(i,node('span',text));return [l,i]}
 function card(parent){let n=node('div',null,'central-item');parent.append(n);return n}
 function fold(parent,title,open=false){const box=node('details',null,'central-fold');box.open=open;const content=node('div',null,'stack');box.append(node('summary',title),content);parent.append(box);return content}
 function personName(id){return w?.data.participants.find(p=>p.id===id)?.name||'Participante retirado'}
 function teamName(id){return w?.data.teams.find(t=>t.id===id)?.name||'Sin equipo'}
 function scores(kind){let list=kind==='person'?w.data.participants.filter(p=>p.active!==false):w.data.teams;return list.map(x=>({id:x.id,name:x.name,points:w.data.ledger.reduce((n,e)=>n+((e.target===kind&&e.target_id===x.id)||(kind==='team'&&e.target==='person'&&e.team_id===x.id)?Number(e.delta):0),0)})).sort((a,b)=>b.points-a.points||a.name.localeCompare(b.name))}
 async function refresh(force=false){
  if(loading||saving)return;loading=true;
  try{
   const [wr,hr,gr]=await Promise.all([client.from('nav2_workspace').select('*').in('room',[room,'library']),client.from('nav2_rounds').select('id,kind,title,started_at,closed_at,results,game_id,options').eq('room',room).order('started_at',{ascending:false}),client.from('nav2_gate').select('is_live').eq('id',1).single()]);
   if(wr.error||hr.error||gr.error)throw wr.error||hr.error||gr.error;
   const nw=wr.data.find(x=>x.room===room),nl=wr.data.find(x=>x.room==='library');if(!nw||!nl)throw Error('Falta la migración fase 2');
   const sig=JSON.stringify([nw.revision,nl.revision,hr.data.map(x=>[x.id,x.closed_at,x.results]),gr.data.is_live]);
   w=nw;l=nl;history=hr.data;gate=gr.data.is_live;
   if(force||sig!==signature){signature=sig;summary();if(force||(!pane.contains(document.activeElement)&&!pane.querySelector('form[data-dirty="1"]')))draw();else notify('Hay cambios de otro Jefe. Pulsa Actualizar para verlos.')}
  }catch(e){notify(e.message)}finally{loading=false}
 }
 async function mutate(which,fn){
  if(saving||!w||!l)throw Error('Espera a que termine la operación anterior');saving=true;
  let row=which==='library'?l:w, data=copy(row.data);
  try{fn(data);const r=await client.rpc('nav2_save',{p_room:row.room,p_revision:row.revision,p_data:data});if(r.error)throw r.error;row.data=data;row.revision=r.data;notify('✓ Guardado y sincronizado');summary();draw()}
  finally{saving=false;await refresh(true)}
 }
 function accessButton(){const b=btn(gate?'🔒 Cerrar acceso a participantes':'🔓 Abrir evento a participantes',async()=>{if(!unifiedReady)throw Error('Ejecuta single-session.sql en Supabase y recarga');if(!confirm(gate?'¿Cerrar el acceso de todos los participantes?':'¿Abrir ahora el evento a todos los Paquillos?'))return;await control(gate?'disable':'enable');await refresh(true)},gate?'danger':'primary');b.disabled=!unifiedReady;return b;}
 function summary(){
  metrics.replaceChildren();for(const [v,t] of [[w.data.participants.filter(p=>p.active!==false).length,'Asistentes'],[w.data.teams.length,'Equipos'],[l.data.games.length,'Pruebas']]){let n=node('div');n.append(node('strong',v),node('span',t));metrics.append(n)}
  gateBox.replaceChildren(node('strong',unifiedReady?(gate?'🔴 Evento abierto al grupo':'🔒 Evento cerrado al grupo'):'🔒 Apertura pendiente de activar en Supabase'),msg('Los Jefes pueden preparar y probar todo en esta misma sesión. Los demás solo entran al abrir el acceso.'),accessButton());
  
 }
 function draw(){
  if(!w||!l)return;
  const current=items=>items.find(([id])=>id===tab);
  const g=groups.find(g=>current(g.items)||g.subgroups?.some(sub=>current(sub.items)));
  const nested=g?.subgroups?.find(sub=>current(sub.items));
  tabs.querySelectorAll('button').forEach(b=>{const active=b.dataset.tab===tab||b.dataset.group===g?.id;b.classList.toggle('active',active);b.setAttribute('aria-current',active?'page':'false')});
  subnav.replaceChildren();subnav.hidden=!g;
  if(g){
   for(const [id,title] of g.items){const b=navButton(id,title);b.classList.toggle('active',id===tab);subnav.append(b)}
   for(const sub of g.subgroups||[]){
    const b=navButton(sub.items[0][0],sub.title);b.classList.toggle('active',sub===nested);
    b.setAttribute('aria-expanded',sub===nested?'true':'false');b.setAttribute('aria-controls','central-config-submenu');subnav.append(b);
   }
   if(g.subgroups){
    const children=node('div',null,'central-subnav central-config-submenu');children.id='central-config-submenu';children.hidden=!nested;
    if(nested)for(const [id,title] of nested.items){const b=navButton(id,title);b.classList.toggle('active',id===tab);children.append(b)}
    subnav.append(children);
   }
  }
  document.body.classList.toggle('remote-mode',tab==='home');
  metrics.hidden=gateBox.hidden=liveProjectionBox.hidden=liveTab.hidden=tab==='home';
  actions.hidden=tab!=='direct';liveStatus();
  if(tab==='home'&&pane.querySelector('.central-remote'))return;
  pane.replaceChildren();
  if(tab!=='home'){const head=node('div',null,'central-panehead');head.append(node('span',[g?.title,nested?.title,current(nested?.items||g?.items||[])?.[1]].filter(Boolean).join(' / '),'muted'),btn('↻ Actualizar',()=>{if(!pane.querySelector('form[data-dirty="1"]')||confirm('¿Descartar cambios sin guardar y actualizar?'))return refresh(true)}));pane.append(head)}
  ({home:home,direct:direct,games:games,people:people,teams:teams,score:score,penalties:penalties,surprise:surprise,history:hist,settings:settings,introfiles:introFiles,manualtests:manualTests,missions:missions,agenda:agenda,gala:gala,escaleta:()=>window.NavidadFinale.schedule(finaleContext()),wrapped:()=>window.NavidadFinale.wrapped(finaleContext()),official:()=>jj('official'),timer:()=>jj('timer'),preparejj:()=>jj('prepare'),quickjj:()=>jj('quick'),sounddesk:()=>soundDesk('desk'),soundlibrary:()=>soundDesk('library')}[tab])();
  if(tab==='home')return;
  pane.querySelectorAll('form').forEach(f=>{f.addEventListener('input',()=>{f.dataset.dirty='1'})});
 }

 function soundDesk(section){
  if(phase7&&window.NavidadPhase7){window.NavidadPhase7.mount({client,room,pane,notify,section,openLibrary:()=>go('soundlibrary')});return}
  const box=card(pane);box.append(node('h3','🔊 Mesa de sonido y vídeo'),msg(phase7Reason||'Ejecuta phase7.sql para activar los efectos y la biblioteca multimedia.'));
  const migration=anchor('📄 Abrir phase7.sql','https://raw.githubusercontent.com/javi13gg-creator/Eventos-Paquillo/28ca9e01c39a79f38f69cd5cb16d45ec46d2b7ab/jefes-navidad/phase7.sql');migration.target='_blank';migration.rel='noopener';box.append(migration,btn('↻ Comprobar activación',()=>location.reload(),'primary'));
 }
 function jj(section){
  if(phase6&&window.NavidadJJ){window.NavidadJJ.mount({client,room,pane,getWorkspace:()=>w.data,mutate,notify,getState,go,section,phase7});return}
  pane.append(node('h3','🎮 Catálogo de juegos oficiales'),node('p','El catálogo está disponible para consultar. El lanzamiento, la preparación y la ruleta requieren la fase 6 activa.','central-note'));
  const box=card(pane);box.append(node('strong','⚠️ Fase 6 aún no disponible'),msg(phase6Reason||'Comprueba que has ejecutado phase6.sql en Supabase y recarga la página.'));
  const migration=anchor('📄 Abrir phase6.sql (versión exacta)','https://raw.githubusercontent.com/javi13gg-creator/Eventos-Paquillo/22cce71198ec3c83d95f481cf8091674b2eae897/jefes-navidad/phase6.sql');migration.target='_blank';migration.rel='noopener';
  box.append(migration,msg('En Supabase SQL Editor: SELECT public.nav6_ready(); debe devolver true.'),btn('↻ Comprobar de nuevo',()=>location.reload(),'primary'));
  const grid=node('div',null,'jj-catalog');for(const title of Object.values(window.NavidadCatalog.entries)){const c=card(grid);c.append(node('strong',title),msg('Pendiente de activar · solo consulta'));}pane.append(grid)
 }
 function home(){
  if(window.NavidadRemote){
   window.NavidadRemote.mount({parent:pane,client,room,phase6,phase7,unifiedReady,sync,mutate,finaleContext,getState,
    refreshLive:refreshLiveProjection,notify,go,privatePresentation,getWorkspace:()=>w?.data,refreshWorkspace:()=>refresh(true)});
   return;
  }
  pane.append(node('h3','Mando en directo'),msg('No se pudo cargar el mando. Recarga la página o abre Control TV.'),btn('Control TV',()=>go('direct')));
  if(privatePresentation)privatePresentation(pane);
 }
 function introFiles(){
  if(phase7&&window.NavidadIntro){window.NavidadIntro.mount({client,room,parent:pane,notify});return}
  pane.append(node('h3','Archivos de la intro'),msg(phase7Reason||'La configuración de la intro no está disponible. Recarga la página.'));
 }
 function direct(){
  pane.append(node('h3','Control del directo'),msg('Usa los mandos de arriba para cerrar pruebas de biblioteca. Los juegos oficiales se controlan desde su propia pantalla. El monitor privado está debajo de la central.'),btn('👑 Juegos oficiales / ruleta',()=>go('official'),'primary'));
  if(phase6)pane.append(btn('⏱ Temporizador JJ',()=>go('timer')));
  pane.append(btn('Ver monitor y respuestas ↓',()=>document.getElementById('stage').scrollIntoView({behavior:'smooth',block:'start'})));
 }
 function manualTests(){
  pane.append(node('h3','Pruebas manuales de biblioteca'),msg('Se lanzan en la sesión real y aparecen en la TV. Los juegos oficiales siguen en Mando.'),btn('Editar biblioteca',()=>go('games')));
  if(!l.data.games.length){pane.append(msg('No hay pruebas en la biblioteca.'));return}
  const played=new Set(history.map(h=>h.game_id)),list=node('div',null,'central-list');pane.append(list);
  for(const g of [...l.data.games].sort((a,b)=>Number(played.has(a.id))-Number(played.has(b.id)))){
   const c=card(list);c.append(node('strong',g.title),msg(played.has(g.id)?'Ya lanzada en esta sala':'Pendiente'),btn('⚡ '+(played.has(g.id)?'Repetir':'Lanzar')+' en TV',()=>launch(g),'primary'));
  }
 }
 function penalties(){
  pane.append(node('h3','Penalizaciones independientes'),msg('Registra retos o sanciones sin modificar la clasificación. Los Jefes deciden si se proyectan y cuándo se completan.'));
  const kind=select([['person','Persona'],['team','Equipo']]),target=select([]),reason=node('textarea');reason.placeholder='Reto o motivo de la penalización';reason.maxLength=500;
  function targets(){target.replaceChildren();for(const p of (kind.value==='person'?w.data.participants.filter(x=>x.active!==false):w.data.teams)){target.append(new Option(p.name,p.id))}}kind.onchange=targets;targets();
  pane.append(field('Destinatario',kind),target,field('Penalización',reason),btn('Registrar penalización',()=>{const p=(kind.value==='person'?w.data.participants:w.data.teams).find(x=>x.id===target.value),text=reason.value.trim();if(!p||!text||text.length>500)throw Error('Indica destinatario y penalización');return mutate(room,d=>{d.penalties??=[];d.penalties.push({id:uid(),target:kind.value,target_id:p.id,name:p.name,reason:text,status:'pending',at:new Date().toISOString()})})},'primary'));
  const list=w.data.penalties||[];pane.append(node('h3','Registro de penalizaciones'));
  if(!list.length)pane.append(msg('Todavía no hay penalizaciones.'));
  for(const p of [...list].reverse()){const c=card(pane);c.append(node('strong',p.name),node('p',p.reason),msg(({pending:'Pendiente',completed:'Cumplida',cancelled:'Cancelada'})[p.status]||p.status));
   if(p.status==='pending'){c.append(btn('📺 Anunciar en TV',()=>{if(confirm('¿Mostrar esta penalización a todo el grupo?'))return control('launch',{kind:'announcement',title:'Orden de los Jefes · '+p.name,body:p.reason,seconds:0,points:0})}),btn('Marcar cumplida',()=>mutate(room,d=>d.penalties.find(x=>x.id===p.id).status='completed')),btn('Cancelar',()=>mutate(room,d=>d.penalties.find(x=>x.id===p.id).status='cancelled'),'danger'))}}
 }
 function games(){
  pane.append(node('h3','Biblioteca compartida'),msg('Preparad aquí las pruebas sin publicarlas. Se comparten entre JB y Javi y pueden usarse en cualquiera de las dos salas. Las pruebas escritas y pulsadores se puntúan manualmente.'));
  let form=node('form',null,'central-form'), d=editing?l.data.games.find(x=>x.id===editing):null;
  if(editing&&!d)editing=null;
  let kind=select([['vote','Votación'],['quiz','Quiz (respuesta correcta)'],['challenge','Prueba presencial'],['announcement','Aviso sorpresa'],...(phase3?[['text','Respuesta escrita'],['buzzer','Pulsador competitivo']]:[])],d?.kind),title=input('text',d?.title||'','Nombre de la prueba'),body=node('textarea'),opts=node('textarea'),secs=input('number',d?.seconds??60),pts=input('number',d?.points??100),correct=input('number',(d?.correct??0)+1);
  title.required=true;title.maxLength=200;body.value=d?.body||'';body.maxLength=2000;opts.value=(d?.options||[]).join('\n');opts.placeholder='Una opción por línea';secs.min=0;secs.max=900;pts.min=0;pts.max=10000;correct.min=1;correct.max=12;
  let [rl,rand]=check('Incluir en ruleta de sorpresas',d?.random!==false);
  let of=field('Opciones (2–12)',opts),cf=field('Número de la opción correcta',correct),pf=field('Puntos por acierto (quiz)',pts);
  function toggle(){of.hidden=!['vote','quiz'].includes(kind.value);cf.hidden=pf.hidden=kind.value!=='quiz'}kind.onchange=toggle;toggle();
  form.append(field('Tipo',kind),field('Título',title),field('Instrucciones',body),of,cf,pf,field('Segundos (0 = sin límite)',secs),rl);
  const media=phase4?window.NavidadPhase4.editMedia({client,game:d,notify}):null;if(media)form.append(media.element);
  const editorRevision=l.revision;
  const submit=node('button',d?'Guardar cambios':'Guardar nueva prueba','primary');submit.type='submit';form.append(submit);
  if(d)form.append(btn('Cancelar edición',()=>{editing=null;draw()}));
  form.onsubmit=async e=>{e.preventDefault();if(submit.disabled)return;submit.disabled=true;try{if(l.revision!==editorRevision)throw Error('Otro Jefe ha cambiado la biblioteca. Actualiza antes de guardar.');const o=opts.value.split(/\r?\n/).map(x=>x.trim()).filter(Boolean),k=kind.value;
   if(!title.value.trim()||title.value.length>200||body.value.length>2000||(['vote','quiz'].includes(k)&&(o.length<2||o.length>12||o.some(x=>x.length>120))))throw Error('Revisa título y opciones');
   const v={...d,id:d?.id||uid(),kind:k,title:title.value.trim(),body:body.value.trim(),options:o,seconds:Number(secs.value),points:k==='quiz'?Number(pts.value):0,correct:Number(correct.value)-1,random:rand.checked};
   if(k==='quiz'&&(v.correct<0||v.correct>=o.length||!Number.isInteger(v.correct)))throw Error('Respuesta correcta inválida');
   if(!Number.isInteger(v.seconds)||v.seconds<0||v.seconds>900||!Number.isInteger(v.points)||v.points<0||v.points>10000)throw Error('Tiempo o puntos inválidos');
   if(media){delete v.media_path;delete v.media_kind;delete v.media_name;Object.assign(v,await media.save());}
   await mutate('library',data=>{data.games=data.games.filter(x=>x.id!==v.id);data.games.push(v)});editing=null;draw()
  }catch(e){notify(e.message)}finally{submit.disabled=false}};
  const editor=node('details',null,'central-fold');editor.open=!!d;editor.append(node('summary',d?'✎ Editar prueba · '+d.title:'＋ Crear una nueva prueba'),form);pane.append(editor,node('hr'));
  const filters=node('div',null,'central-library-filter');const search=input('search',gameSearch,'Buscar por nombre…');const typeFilter=select([['','Todos los tipos'],['vote','Votación'],['quiz','Quiz'],['challenge','Presencial'],['announcement','Aviso'],['text','Escrita'],['buzzer','Pulsador']]);typeFilter.value=gameFilter;filters.append(search,typeFilter);pane.append(filters);const list=node('div',null,'central-list');pane.append(list);
  function filterList(){const term=gameSearch.toLocaleLowerCase('es');let visible=0;for(const c of list.children){const show=(!gameFilter||c.dataset.kind===gameFilter)&&(!term||c.dataset.title.includes(term));c.hidden=!show;if(show)visible++}empty.hidden=visible!==0}
  for(const g of l.data.games){let c=card(list), used=history.some(h=>h.game_id===g.id);c.dataset.kind=g.kind;c.dataset.title=g.title.toLocaleLowerCase('es');c.append(node('strong',g.title),msg(g.kind+' · '+g.seconds+' s · '+(used?'Ya lanzada en esta sala':'Pendiente')+(g.random?' · Ruleta':'')+(g.media_path?' · 🎬 Multimedia':'')+(g.gala?' · 🏆 Gala':'')));
   let b=node('div',null,'buttons');b.append(btn('Editar',()=>{editing=g.id;draw();pane.scrollIntoView({block:'start'})}),btn('Eliminar',()=>{if(confirm('¿Eliminar esta prueba de la biblioteca?'))return mutate('library',data=>data.games=data.games.filter(x=>x.id!==g.id))},'danger'));c.append(b)}
  const empty=msg('No hay pruebas que coincidan.');pane.append(empty);search.oninput=()=>{gameSearch=search.value;filterList()};typeFilter.onchange=()=>{gameFilter=typeFilter.value;filterList()};filterList();
 }
 async function launch(g){if(getState()?.phase==='open')throw Error('Cierra primero la prueba actual');if(confirm('¿Lanzar '+g.title+' en la sesión de Navidad?')){const ok=await control('launch',{...g,game_id:g.id});await refresh(true);if(ok&&tab!=='direct'){tab='direct';editing=null;draw();root.scrollIntoView({block:'start',behavior:'smooth'})}}}
 function people(){
  pane.append(node('h3','Asistentes de esta sala'),msg('Importa el directorio real de Paquillo, ajusta asistencia y añade invitados. Los invitados manuales no tienen acceso móvil propio.'));
  pane.append(btn('Importar directorio Paquillo',async()=>{const r=await client.from('group_members').select('id,display_name,avatar_url,auth_user_id').eq('is_active',true).order('display_name');if(r.error)throw r.error;await mutate(room,data=>{for(const p of r.data){if(!data.participants.some(x=>x.member_id===String(p.id)||(p.auth_user_id&&x.auth_user_id===p.auth_user_id)))data.participants.push({id:uid(),member_id:String(p.id),auth_user_id:p.auth_user_id||null,name:p.display_name,avatar:p.avatar_url||null,active:true,team_id:null})}})}));
  let i=input('text','','Nombre de invitado'), b=node('div',null,'buttons');b.append(i,btn('Añadir invitado',()=>{let name=i.value.trim();if(!name||name.length>100)throw Error('Nombre inválido');return mutate(room,data=>data.participants.push({id:uid(),name,active:true,team_id:null}))}));pane.append(b);
  const searchPeople=input('search','','Buscar participante…');pane.append(searchPeople);const peopleList=node('div',null,'central-list');pane.append(peopleList);searchPeople.oninput=()=>{const q=searchPeople.value.toLocaleLowerCase('es');for(const c of peopleList.children)c.hidden=!c.dataset.name.includes(q)};
  for(const p of w.data.participants){let c=card(peopleList),r=node('div',null,'central-row');c.dataset.name=p.name.toLocaleLowerCase('es');if(p.avatar&&/^https:\/\//.test(p.avatar)){let img=node('img');img.src=p.avatar;img.alt='';r.append(img)}r.append(node('strong',p.name),node('span',p.active===false?'Ausente':'Presente','muted'));c.append(r,msg((p.auth_user_id?'Cuenta vinculada':'Sin cuenta vinculada')+' · '+teamName(p.team_id)));
   let ts=select([['','Sin equipo'],...w.data.teams.map(t=>[t.id,t.name])],p.team_id||'');ts.value=p.team_id||'';ts.onchange=()=>mutate(room,d=>d.participants.find(x=>x.id===p.id).team_id=ts.value||null).catch(e=>notify(e.message));
   c.append(ts,btn('Editar nombre',()=>{let n=prompt('Nombre para el concurso',p.name);if(n?.trim()&&n.trim().length<=100)return mutate(room,d=>d.participants.find(x=>x.id===p.id).name=n.trim())}),btn(p.active===false?'Marcar presente':'Marcar ausente',()=>mutate(room,d=>d.participants.find(x=>x.id===p.id).active=p.active===false)))}
 }
 function teams(){
  pane.append(node('h3','Equipos'),msg('El sorteo reparte a los presentes de forma equilibrada. Los puntos individuales se atribuyen al equipo que tenían al recibirlos.'));
  let name=input('text','','Nombre del equipo'),color=input('color','#c9a34b'),line=node('div',null,'buttons');line.append(name,color,btn('Crear equipo',()=>{let n=name.value.trim();if(!n||n.length>80)throw Error('Nombre inválido');return mutate(room,d=>d.teams.push({id:uid(),name:n,color:color.value}))}));pane.append(line);
  window.NavidadTeamDraw?.config({parent:pane,client,getWorkspace:()=>w.data,getState,notify,after:()=>refresh(true)});
  for(const t of w.data.teams){let c=card(pane),n=node('strong',t.name);n.style.color=/^#[0-9a-f]{6}$/i.test(t.color)?t.color:'#ffdf92';c.append(n,msg(w.data.participants.filter(p=>p.team_id===t.id&&p.active!==false).map(p=>p.name).join(' · ')||'Sin integrantes'),btn('Cambiar nombre',()=>{let v=prompt('Nombre del equipo',t.name);if(v?.trim()&&v.length<=80)return mutate(room,d=>d.teams.find(x=>x.id===t.id).name=v.trim())}),btn('Eliminar equipo',()=>{if(w.data.ledger.some(e=>e.team_id===t.id||e.target==='team'&&e.target_id===t.id))throw Error('No se puede eliminar un equipo con historial de puntos');if(confirm('¿Eliminar equipo?'))return mutate(room,d=>{d.teams=d.teams.filter(x=>x.id!==t.id);d.participants.forEach(p=>{if(p.team_id===t.id)p.team_id=null})})},'danger'))}
 }
 function score(){
  pane.append(node('h3','Puntuaciones'),msg('Bonificaciones y ajustes de puntos quedan registrados. Para retos o sanciones sin efecto en la clasificación utiliza Penalizaciones independientes. El quiz premia automáticamente a los asistentes vinculados que aciertan.'));
  let kind=select([['person','Persona'],['team','Equipo']]),target=select([]),delta=input('number',100),reason=input('text','','Motivo obligatorio');delta.min=-10000;delta.max=10000;
  function targets(){target.replaceChildren();let arr=kind.value==='person'?w.data.participants:w.data.teams;for(let p of arr){let o=node('option',p.name);o.value=p.id;target.append(o)}}kind.onchange=targets;targets();
  const movement=fold(pane,'＋ Registrar movimiento de puntos',false);
  movement.append(field('Tipo de destinatario',kind),field('Destinatario',target),field('Puntos (+ o -)',delta),field('Motivo',reason),btn('Registrar movimiento',()=>{let n=Number(delta.value),id=target.value,r=reason.value.trim();if(!id||!r||!Number.isInteger(n)||!n||Math.abs(n)>10000||r.length>200)throw Error('Completa destinatario, puntos y motivo');return mutate(room,d=>{let p=d.participants.find(x=>x.id===id);d.ledger.push({id:uid(),target:kind.value,target_id:id,team_id:kind.value==='person'?p?.team_id||null:null,delta:n,reason:r,at:new Date().toISOString()})})},'primary'));
  for(const [k,label] of [['person','Individual'],['team','Por equipos']]){const rankBox=fold(pane,'🏆 Clasificación '+label,k==='person');let ranking=scores(k);for(const p of ranking){let c=card(rankBox),r=node('div',null,'central-row');r.append(node('strong',(ranking.findIndex(x=>x.points===p.points)+1)+'. '+p.name),node('span',p.points+' pts','central-number'));c.append(r)}
    rankBox.append(btn('📺 Mostrar '+label+' en televisión',()=>{if(confirm('¿Publicar esta clasificación?'))return control('ranking',{ranking:ranking.map(({name,points})=>({name,points}))})}))}
 }
 function surprise(){
  pane.append(node('h3','Ruleta y retos sorpresa'),msg('Extrae una prueba pendiente de la biblioteca o selecciona al azar participantes / equipos.'));
  let eligible=l.data.games.filter(g=>g.random!==false&&!history.some(h=>h.game_id===g.id));pane.append(msg(eligible.length+' pruebas pendientes en la ruleta'),btn('🎁 Lanzar prueba aleatoria',()=>{if(!eligible.length)throw Error('No quedan pruebas en la ruleta');return launch(eligible[Math.floor(Math.random()*eligible.length)])},'primary'));
  let kind=select([['person','Personas'],['team','Equipos']]),count=input('number',1),title=input('text','El elegido de los Jefes');count.min=1;count.max=100;
  pane.append(field('Sortear',kind),field('Número de seleccionados',count),field('Título del sorteo',title),btn('🎲 Sortear y revelar',async()=>{let arr=kind.value==='person'?w.data.participants.filter(p=>p.active!==false):w.data.teams;let n=Number(count.value);if(!Number.isInteger(n)||n<1||n>arr.length||!title.value.trim())throw Error('Revisa el número de seleccionados');arr=copy(arr);for(let i=arr.length-1;i>0;i--){let j=Math.floor(Math.random()*(i+1));[arr[i],arr[j]]=[arr[j],arr[i]]}if(confirm('¿Mostrar el resultado en televisión?'))await control('launch',{kind:'draw',title:title.value.trim(),body:arr.slice(0,n).map(x=>x.name).join(' · '),seconds:0,points:0})}));
 }
 function agenda(){window.NavidadPhase4.schedule({client,room,pane,games:l.data.games,notify});}
 function finaleContext(){return {client,room,pane,people:w.data.participants,teams:w.data.teams,games:l.data.games,history,mutate,launch,control,scores,notify,getState,go};}
 function gala(){window.NavidadFinale?.galaResults?.(finaleContext());if(window.NavidadFinale)window.NavidadFinale.drafts(finaleContext());window.NavidadPhase4.gala(finaleContext());}
 function missions(){if(window.NavidadPhase3)window.NavidadPhase3.hostMissions({client,room,pane,people:w.data.participants,notify});}
 function hist(){pane.append(node('h3','Historial y registros'),msg('Historial de la sesión única.'));const roundLog=fold(pane,'📜 Pruebas realizadas · '+history.length,true);for(const h of history){let c=card(roundLog);c.append(node('strong',h.title),msg(new Date(h.started_at).toLocaleString('es-ES')+' · '+(h.closed_at?'Finalizada':'Abierta')),msg(h.results?(h.kind==='vote'||h.kind==='quiz'?'Votos por opción: ':'Resultado: ')+h.results.join(' · '):''))}
 const pointsLog=fold(pane,'🏆 Registro de puntos · '+w.data.ledger.length);for(const e of [...w.data.ledger].reverse()){let c=card(pointsLog);c.append(node('strong',(e.delta>0?'+':'')+e.delta+' · '+(e.target==='person'?personName(e.target_id):teamName(e.target_id))),msg(e.reason+' · '+new Date(e.at).toLocaleString('es-ES')));c.append(btn('Compensar movimiento',()=>{if(!confirm('¿Añadir un movimiento de compensación?'))return;return mutate(room,d=>{if(d.ledger.some(x=>x.reversal_of===e.id))throw Error('Este movimiento ya fue compensado');d.ledger.push({...e,id:uid(),delta:-e.delta,reason:'Compensación: '+e.reason,at:new Date().toISOString(),reversal_of:e.id})})}))}}
 function settings(){pane.append(node('h3','Configuración de la noche'),msg('Una sola sesión para preparar y celebrar el evento. El acceso de participantes se controla por separado.'),accessButton());if(!unifiedReady){const migration=anchor('📄 Activar sesión única en Supabase','https://github.com/javi13gg-creator/Eventos-Paquillo/blob/main/jefes-navidad/single-session.sql');migration.target='_blank';migration.rel='noopener';pane.append(migration,msg('Ejecuta el SQL completo y recarga la central.'));}pane.append(btn('Exportar datos de la sesión (JSON)',()=>{let blob=new Blob([JSON.stringify({room,workspace:w.data,history},null,2)],{type:'application/json'}),a=node('a');a.href=URL.createObjectURL(blob);a.download='jefes-navidad.json';a.click();setTimeout(()=>URL.revokeObjectURL(a.href),1000)}))}
 await refresh(true);
 void refreshLiveProjection();
 client.channel('paqui_live_central_'+room).on('postgres_changes',{event:'UPDATE',schema:'public',table:'paqui_live_signal',filter:'scope=eq.navidad'},()=>refreshLiveProjection()).subscribe(()=>refreshLiveProjection());
 setInterval(()=>{if(!document.hidden)refreshLiveProjection()},3000);window.addEventListener('focus',refreshLiveProjection);window.addEventListener('online',refreshLiveProjection);
 client.channel('nav2_central_'+room).on('postgres_changes',{event:'UPDATE',schema:'public',table:'nav2_workspace'},()=>refresh()).on('postgres_changes',{event:'UPDATE',schema:'public',table:'nav2_gate'},()=>refresh()).on('postgres_changes',{event:'UPDATE',schema:'public',table:'nav2_state',filter:'room=eq.'+room},()=>refresh()).subscribe();
 setInterval(()=>{if(!document.hidden)refresh()},7000);setInterval(()=>{if(!document.hidden&&tab==='direct')liveStatus()},700);
};