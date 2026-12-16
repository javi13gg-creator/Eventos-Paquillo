/* Escaleta compartida, premios y final de gala · 2026 */
window.NavidadFinale=(()=>{
'use strict';
const E=(t,x,c)=>{const n=document.createElement(t);if(x!=null)n.textContent=x;if(c)n.className=c;return n};
const ck=r=>{if(r.error)throw Error(r.error.message);return r.data};
const table='nav_finale_items', start='2026-12-19T19:00:00Z', title='✦ PAQUILLO WRAPPED 2026 ✦';
const defaults=[
 ['intro','Bienvenida e intro','20:00','home'],['teams','Sorteo de equipos','','teams'],['games','Juegos y pruebas','','official'],['dinner','Cena','','cue'],['toast','Brindis de los Jefes','','cue'],['music','Juegos musicales','','official'],['gala','Gala de premios','','gala'],['wrapped','Paquillo Wrapped · gran final','','wrapped']
].map(([id,name,time,action])=>({id,name,time,action,status:'pending'}));
const awardDefaults=[['cook','Mejor cocinero de la cena'],['fun','Persona más animada de la cena'],['mvp','MVP de la noche']].map(([id,name])=>({id:'draft-'+id,name,options:[],seconds:45}));
const clone=x=>JSON.parse(JSON.stringify(x));
function btn(t,fn,notify,c){const b=E('button',t,c);b.type='button';b.onclick=async()=>{if(b.disabled)return;b.disabled=true;try{await fn()}catch(e){notify(e.message||String(e))}finally{b.disabled=false}};return b}
function field(t,n){const l=E('label',t);l.append(n);return l}
function input(v='',type='text'){const n=E('input');n.type=type;n.value=v;return n}
function select(items,value){const s=E('select');for(const [v,t] of items)s.append(new Option(t,v));s.value=value;return s}
async function read(client,room,key){return ck(await client.from(table).select('data,updated_at').eq('room',room).eq('item_key',key).maybeSingle())}
async function save(client,room,key,data,previous){
 const now=new Date().toISOString();
 if(previous){const rows=ck(await client.from(table).update({data,updated_at:now}).eq('room',room).eq('item_key',key).eq('updated_at',previous.updated_at).select('updated_at'));if(rows.length!==1)throw Error('Otro Jefe ha cambiado esta sección. Actualiza antes de guardar.');return {data,updated_at:rows[0].updated_at}}
 const r=await client.from(table).insert({room,item_key:key,data,updated_at:now}).select('updated_at').single();
 if(r.error?.code==='23505')throw Error('Otro Jefe ha guardado esta sección. Actualiza antes de continuar.');
 return {data,updated_at:ck(r).updated_at};
}
async function launchRound(ctx,payload){
 const state=ctx.getState?.();if(state?.phase==='open'||(state?.jj_show&&state.jj_show.type!=='team_draw'))throw Error('Finaliza primero la prueba activa.');
 const ok=await ctx.control('launch',payload);if(ok!==true)throw Error('No se pudo lanzar. Comprueba el estado de la TV.');
}
function schedule(ctx){
 const {client,room,pane,notify,go,games}=ctx,root=E('section',null,'stack');pane.append(root);
 let row=null,items=[],busy=false;
 const actions=[['cue','Solo recordatorio'],['home','Mando / intro'],['teams','Equipos'],['official','Juegos oficiales'],['gala','Gala'],['wrapped','Wrapped'],...games.filter(g=>!g.gala).map(g=>['game:'+g.id,'Lanzar: '+g.title])];
 async function reload(){row=await read(client,room,'schedule');items=clone(row?.data?.items||defaults);draw()}
 async function commit(next){if(busy)throw Error('Guardado en curso');busy=true;try{row=await save(client,room,'schedule',{items:next},row);items=clone(next);draw();notify('✓ Escaleta sincronizada')}finally{busy=false}}
 const update=(id,patch)=>commit(items.map(x=>x.id===id?{...x,...patch}:x));
 function draw(){
  root.replaceChildren(E('h3','🎬 Escaleta de la noche'),E('p','Guion compartido. Horas orientativas; no se dispara nada automáticamente. Podéis cambiar el orden y marcar cada paso al terminar.','muted'),btn('↻ Actualizar',reload,notify));
  const pending=items.filter(x=>x.status==='pending').length;root.append(E('strong',pending+' pendientes · '+items.filter(x=>x.status==='done').length+' realizados'));
  for(const [i,x] of items.entries()){
   const c=E('div',null,'central-item'),name=input(x.name),time=input(x.time,'time'),action=select(actions,x.action);
   if(!action.value)action.value='cue';
   c.append(E('strong',(x.status==='done'?'✓ ':x.status==='skipped'?'↷ ':'○ ')+x.name),field('Actividad',name),field('Hora orientativa (opcional)',time),field('Acción',action));
   const b=E('div',null,'buttons');
   b.append(btn('Guardar',()=>{if(!name.value.trim())throw Error('Escribe una actividad');return update(x.id,{name:name.value.trim().slice(0,120),time:time.value,action:action.value})},notify),btn('↑',()=>{if(i>0){const next=clone(items);[next[i-1],next[i]]=[next[i],next[i-1]];return commit(next)}},notify),btn('↓',()=>{if(i<items.length-1){const next=clone(items);[next[i+1],next[i]]=[next[i],next[i+1]];return commit(next)}},notify));
   if(x.status==='pending'){
    b.append(btn(x.action==='cue'?'🥂 '+(x.id==='toast'?'Brindis realizado':'Marcar realizado'):'Abrir / lanzar',async()=>{
     if(x.action==='cue')return update(x.id,{status:'done'});
     if(x.action.startsWith('game:')){const g=games.find(z=>'game:'+z.id===x.action);if(!g)throw Error('La prueba ya no está en la biblioteca');if(confirm('¿Lanzar '+g.title+'?'))await launchRound(ctx,{...g,game_id:g.id});return}
     go(x.action)
    },notify,'primary'),btn('✓ Hecho',()=>update(x.id,{status:'done'}),notify),btn('Saltar',()=>update(x.id,{status:'skipped'}),notify));
   }else b.append(btn('Volver a pendiente',()=>update(x.id,{status:'pending'}),notify));
   b.append(btn('Quitar',()=>{if(confirm('¿Quitar esta actividad de la escaleta?'))return commit(items.filter(y=>y.id!==x.id))},notify,'danger'));
   c.append(b);root.append(c)
  }
  root.append(btn('+ Añadir actividad',()=>commit([...items,{id:crypto.randomUUID(),name:'Nueva actividad',time:'',action:'cue',status:'pending'}]),notify,'primary'));
 }
 root.append(E('p','Cargando escaleta…'));void reload().catch(e=>{root.textContent=e.message;notify(e.message)});
}
function winners(h){if(!Array.isArray(h?.results)||!Array.isArray(h?.options)||!h.options.length)return [];const counts=h.results.map(Number);if(counts.some(x=>!Number.isFinite(x)))return [];const max=Math.max(0,...counts);return max>0?h.options.filter((_,i)=>counts[i]===max):[]}
function drafts(ctx){
 const {client,room,pane,notify,people,teams,history}=ctx,root=E('section',null,'central-item');pane.append(root);
 let row=null,items=[],busy=false;
 async function reload(){row=await read(client,room,'drafts');items=clone(row?.data?.items||awardDefaults);draw()}
 async function commit(next){if(busy)throw Error('Guardado en curso');busy=true;try{row=await save(client,room,'drafts',{items:next},row);items=clone(next);draw();notify('✓ Premios sincronizados')}finally{busy=false}}
 function draw(){
  root.replaceChildren(E('h3','🏅 Premios preparados'),E('p','Guarda categorías sin nominados. Cuando llegue el momento, completa los nombres y abre la votación. Cuentacopas y las clasificaciones tienen su propio control.','muted'),btn('↻ Actualizar',reload,notify));
  for(const x of items){
   const c=E('div',null,'central-item'),name=input(x.name),seconds=input(String(x.seconds),'number'),opts=E('textarea');opts.value=x.options.join('\n');opts.placeholder='Un nominado por línea';
   const candidates=select([['','Añadir nominado'],...people.filter(p=>p.active!==false).map(p=>[p.name,p.name]),...teams.map(t=>[t.name,'Equipo: '+t.name])],'');
   candidates.onchange=()=>{if(candidates.value)opts.value=[...new Set([...opts.value.split('\n').map(s=>s.trim()).filter(Boolean),candidates.value])].join('\n');candidates.value=''};
   const edited=()=>{const options=[...new Set(opts.value.split('\n').map(s=>s.trim()).filter(Boolean))],n=Number(seconds.value);if(!name.value.trim()||name.value.length>200||options.length>12||options.some(s=>s.length>120)||!Number.isInteger(n)||n<0||n>900)throw Error('Revisa el nombre, las opciones y la duración');return {...x,name:name.value.trim(),options,seconds:n}};
   const store=y=>commit(items.map(z=>z.id===x.id?y:z));
   const h=history.find(z=>z.game_id===x.id&&z.closed_at),w=winners(h),delivered=!!h&&x.deliveredRound===h.id;
   c.append(E('strong',x.name),E('p',h?(w.length?(delivered?'✓ Entregado: ':'Votado: ')+w.join(' · '):'Votación cerrada sin votos'):x.options.length>=2?'Lista para lanzar':'Pendiente de nominados','muted'),field('Premio',name),candidates,field('Nominados',opts),field('Segundos',seconds),btn('Guardar borrador',()=>store(edited()),notify));
   c.append(btn('Abrir votación',async()=>{const y=edited();if(y.options.length<2)throw Error('Añade al menos dos nominados');if(!confirm('¿Abrir la votación de '+y.name+'?'))return;await store(y);await launchRound(ctx,{kind:'vote',title:y.name,body:'Gala de los Jefes · vota por tu nominado favorito',options:y.options,seconds:y.seconds,points:0,game_id:y.id});ctx.go('direct')},notify,'primary'));
   if(w.length)c.append(btn(delivered?'📺 Volver a proclamar':'📺 Proclamar resultado',async()=>{if(!confirm('¿Mostrar el premio en televisión?'))return;await launchRound(ctx,{kind:'announcement',title:'🏆 '+h.title,body:(w.length>1?'EMPATE · ':'GANADOR · ')+w.join(' · '),points:0,seconds:0});await store({...x,deliveredRound:h.id})},notify));
   c.append(btn('Quitar borrador',()=>{if(confirm('¿Quitar este borrador? El historial de votos se conserva.'))return commit(items.filter(z=>z.id!==x.id))},notify,'danger'));root.append(c)
  }
  root.append(btn('+ Preparar otro premio',()=>commit([...items,{id:'draft-'+crypto.randomUUID(),name:'Nuevo premio',options:[],seconds:45}]),notify,'primary'))
 }
 root.append(E('p','Cargando premios…'));void reload().catch(e=>{root.textContent=e.message;notify(e.message)});
}
async function all(make){const out=[];for(let i=0;;i+=500){const batch=ck(await make().range(i,i+499));out.push(...batch);if(batch.length<500)return out}}
function topLinks(links,names){const map=new Map();for(const id of new Set(links.map(l=>l.member_id))){const n=new Set(links.filter(l=>l.member_id===id).map(l=>l.event_id)).size;if(n&&names.has(id))map.set(id,n)}const max=Math.max(0,...map.values());return {n:max,names:[...map].filter(([,n])=>n===max).map(([id])=>names.get(id)).sort((a,b)=>a.localeCompare(b,'es'))}}
async function build(ctx){
 const {client,room}=ctx;
 const [events,org,att,members,cards,rounds,cup,workspace,official,catalog,draftRow,libRow]=await Promise.all([
 all(()=>client.from('group_events').select('id,title,event_date,status,poster_url,category,description').gte('event_date','2026-01-01').lte('event_date','2026-12-31').in('status',['planned','confirmed','completed']).order('event_date').order('id')),
 all(()=>client.from('event_organizers').select('event_id,member_id').order('event_id').order('member_id')),
 all(()=>client.from('event_attendance').select('event_id,member_id,status').eq('status','yes').order('event_id').order('member_id')),
 all(()=>client.from('group_members').select('id,display_name,auth_user_id').order('id')),
 all(()=>client.from('paqui_christmas').select('id,user_id,image_path,caption').eq('year',2026).order('created_at').order('id')),
 all(()=>client.from('nav2_rounds').select('id,title,kind,options,results,correct,game_id,started_at,closed_at,body').eq('room',room).gte('started_at',start).not('closed_at','is',null).in('kind',['vote','quiz','challenge','text','buzzer','draw']).order('started_at').order('id')),
 client.rpc('nav_cuentacopas_gala',{p_close:false}).then(ck),
 client.from('nav2_workspace').select('data').eq('room',room).single().then(ck),
 client.from('nav6_session').select('completed').eq('room',room).maybeSingle().then(ck),
 all(()=>client.from('nav6_catalog').select('id,title').order('id')),
 read(client,room,'drafts'),
 client.from('nav2_workspace').select('data').eq('room','library').single().then(ck)
 ]);
 const slides=[],media=[],results=[],awards=[],add=(arr,k,headline,body,quip,extra={})=>arr.push({k,headline,body,quip,...extra});
 const names=new Map(members.map(m=>[m.id,m.display_name])),users=new Map(members.map(m=>[m.auth_user_id,m.display_name]));
 const ids=new Set(events.map(e=>e.id)),finished=events.filter(e=>e.status==='completed'),trips=events.filter(e=>e.category==='trip');
 add(slides,'opening','Paquillo Wrapped 2026','Un año de planes, risas y decisiones de dudosa puntualidad.','El grupo de WhatsApp no estaba preparado.');
 add(slides,'stat',String(events.length)+' planes registrados',finished.length+' marcados como realizados · '+trips.length+' de categoría viaje','La agenda pidió vacaciones.');
 const o=topLinks(org.filter(l=>ids.has(l.event_id)),names),a=topLinks(att.filter(l=>ids.has(l.event_id)),names);
 if(o.n)add(awards,'award','👑 Motor de Paquillo 2026',o.names.join(' · ')+' · '+o.n+' planes organizados','Crear el plan es fácil. Conseguir que todos contesten, no.');
 if(a.n)add(awards,'award','🙋 Siempre se apunta',a.names.join(' · ')+' · '+a.n+' confirmaciones «Voy»','Confirmar no es teletransportarse: son respuestas registradas.');
 for(const e of events.filter(e=>e.poster_url)){const raw=String(e.poster_url);let src='';try{const u=new URL(raw,new URL('../',location.href));if(['http:','https:'].includes(u.protocol))src=u.href}catch(_){}if(src)add(media,'image',e.title,e.event_date,String(e.description||'').trim(),{src})}
 for(const c of cards)add(media,'christmas','🎄 Christmas de '+(users.get(c.user_id)||'Paquillo'),String(c.caption||''),'Nivel de espíritu navideño: oficialmente documentado.',{path:c.image_path});
 const awardIds=new Set([...(draftRow?.data?.items||awardDefaults).map(x=>x.id),...(libRow.data?.games||[]).filter(g=>g.gala).map(g=>g.id)]);
 const awarded=new Set();
 for(const h of [...rounds].reverse()){
  if(h.kind==='vote'&&(awardIds.has(h.game_id)||String(h.game_id||'').startsWith('draft-'))){
   if(awarded.has(h.game_id))continue;awarded.add(h.game_id);const w=winners(h);add(awards,'award','🏆 '+h.title,w.length?w.join(' · '):'Sin ganador registrado','La democracia paquillera ha hablado.');continue;
  }
  let body='Prueba finalizada';
  if(h.kind==='vote'){const w=winners(h);body=w.length?'Opción más votada: '+w.join(' · '):'Sin votos registrados'}
  else if(h.kind==='quiz'){const correct=h.options?.[h.correct];body=correct!=null?'Respuesta correcta: '+correct:'Quiz finalizado'}
  else if(h.kind==='challenge')body='Prueba presencial completada';
  else if(h.kind==='buzzer')body=Array.isArray(h.results)&&h.results[0]?'Resultado: '+String(h.results[0]):'Pulsador finalizado';
  else if(h.kind==='draw')body='Sorteo realizado';
  add(results,'result',h.title,body,'Lo importante era participar. Eso dijeron los que perdieron.');
 }
 if(cup?.closed){const medal=['','🥇','🥈','🥉'];const podium=[1,2,3].map(n=>{const p=cup.results.filter(x=>x.rank===n);return p.length?medal[n]+' '+p.map(x=>x.name).join(' · '):''}).filter(Boolean);if(podium.length)add(awards,'award','🍻 Cuentacopas · resumen de la cena',podium.join('\n'),'Un recuerdo del recuento registrado. ¡Lo importante es cuidarnos!')}
 const data=workspace.data||{},ledger=(data.ledger||[]);
 for(const [kind,group,label] of [['person',(data.participants||[]).filter(p=>p.active!==false),'👑 Ganador individual'],['team',data.teams||[],'🏆 Equipo ganador']]){
  const sorted=group.map(x=>({name:x.name,n:ledger.reduce((n,e)=>n+(((e.target===kind&&e.target_id===x.id)||(kind==='team'&&e.target==='person'&&e.team_id===x.id))?Number(e.delta)||0:0),0)})).sort((a,b)=>b.n-a.n);
  if(sorted.length&&sorted.some(x=>x.n!==0))add(awards,'award',label,sorted.filter(x=>x.n===sorted[0].n).map(x=>x.name).join(' · ')+' · '+sorted[0].n+' puntos','Los puntos son reales. Las excusas también.');
 }
 if(official?.completed?.length){const labels=official.completed.map(id=>catalog.find(c=>c.id===id)?.title||id);add(results,'result','🎮 Juegos oficiales completados',labels.join(' · '),'El comité de competición sigue estudiando las reclamaciones.')}
 // Interleave posters, Christmas cards, results and awards rather than four isolated blocks.
 for(let i=0;i<Math.max(media.length,results.length,awards.length);i++){if(media[i])slides.push(media[i]);if(results[i])slides.push(results[i]);if(awards[i])slides.push(awards[i])}
 add(slides,'end','¡Gracias, Paquillos!','Por otro año de planes, viajes y momentos juntos.','2027: el grupo vuelve a estar en línea.');
 return slides;
}
const demoTitle='✦ PAQUILLO WRAPPED 2026 · ENSAYO ✦';
const duration=s=>['image','christmas'].includes(s.k)?7000:6000;
function position(data,now=Date.now()){
 const slides=data.slides||[],p=data.playback||{index:0,paused:false,at:data.created_at};
 let i=Math.max(0,Math.min(slides.length-1,Number(p.index)||0)),elapsed=p.paused?0:Math.max(0,now-(Date.parse(p.at)||now));
 while(i<slides.length-1&&elapsed>=duration(slides[i])){elapsed-=duration(slides[i]);i++}
 return i;
}
async function demoBuild(ctx){
 const demo=[
 {k:'opening',headline:'Paquillo Wrapped 2026 · ENSAYO',body:'Datos ficticios para probar la gala. No cuentan como resultados reales.',quip:'Hasta para improvisar tenemos un entorno de pruebas.'},
 {k:'stat',headline:'42 planes imaginarios',body:'7 viajes · 18 planes realizados · 0 excusas válidas',quip:'El calendario ha solicitado una excedencia.'},
 {k:'result',headline:'Juego del folio · ejemplo',body:'Equipo Reno: 100 puntos ficticios',quip:'La estrategia era no tener estrategia.'},
 {k:'award',headline:'🏆 Mejor cocinero · ejemplo',body:'Paquillo A',quip:'La crítica gastronómica ha hablado.'},
 {k:'award',headline:'🏆 Persona más animada · ejemplo',body:'Paquillo B',quip:'El entusiasmo no cotiza en bolsa, todavía.'},
 {k:'award',headline:'👑 Gran final · ejemplo',body:'Paquillo C · 250 puntos ficticios',quip:'El VAR ha confirmado el resultado.'},
 {k:'end',headline:'¡Gracias, Paquillos!',body:'Fin del ensayo. Ningún premio ni punto real ha cambiado.',quip:'Nos vemos en producción.'}
 ];
 try{
  const {client}=ctx;
  const [events,cards]=await Promise.all([
   all(()=>client.from('group_events').select('title,event_date,poster_url,description').gte('event_date','2026-01-01').lte('event_date','2026-12-31').in('status',['planned','confirmed','completed']).not('poster_url','is',null).order('event_date')),
   all(()=>client.from('paqui_christmas').select('image_path,caption').eq('year',2026).order('created_at'))
  ]);
  let i=2;
  for(const e of events.slice(0,2)){try{const u=new URL(e.poster_url,new URL('../',location.href));if(['http:','https:'].includes(u.protocol))demo.splice(i++,0,{k:'image',headline:e.title,body:'Cartel real · ensayo visual',quip:String(e.description||'').trim(),src:u.href})}catch(_){}}
  for(const card of cards.slice(0,2))demo.splice(Math.min(i+1,demo.length-1),0,{k:'christmas',headline:'🎄 Christmas · prueba visual',body:card.caption||'Felicitación real · ensayo visual',quip:'El espíritu navideño no necesita filtros.',path:card.image_path});
 }catch(e){ctx.notify('Ensayo disponible sin imágenes: '+e.message)}
 return demo;
}
function wrapped(ctx){
 const {client,room,pane,notify}=ctx,root=E('section',null,'central-item');pane.append(root);
 let slides=null,isDemo=false,activeKey=null,busy=false;
 const status=E('p','Aún no se ha generado el resumen.','muted'),preview=E('div',null,'stack'),list=E('details'),summary=E('summary','Ver contenido del resumen'),remote=E('div',null,'stack'),remoteStatus=E('p','Sin Wrapped en TV.','muted');
 list.append(summary,preview);
 const launch=btn('📺 Lanzar Wrapped en TV',async()=>{
  if(!slides?.length)throw Error('Genera primero la vista previa');if(!confirm(isDemo?'¿Lanzar ENSAYO en la televisión? No se alterarán puntos ni premios.':'¿Lanzar ahora el final de gala?'))return;
  const key='wrapped:'+crypto.randomUUID(),now=new Date().toISOString();
  await save(client,room,key,{slides,demo:isDemo,created_at:now,playback:{index:0,paused:true,at:now}},null);
  await launchRound(ctx,{kind:'announcement',title:isDemo?demoTitle:title,body:key,seconds:0,points:0});
  activeKey=key;
  const r=await read(client,room,key);await save(client,room,key,{...r.data,playback:{index:0,paused:false,at:new Date().toISOString()}},r);
  notify('✓ '+(isDemo?'Ensayo':'Wrapped')+' enviado a televisión');await refreshRemote();
 },notify,'primary');launch.disabled=true;
 async function generate(demo){
  launch.disabled=true;slides=null;status.textContent=demo?'Preparando ensayo…':'Recopilando datos de Paquillo…';
  try{const next=demo?await demoBuild(ctx):await build(ctx);slides=next;isDemo=demo;preview.replaceChildren();
   for(const s of slides){const b=E('div',null,'central-item');b.append(E('strong',s.headline),E('p',s.body,'muted'));if(s.quip)b.append(E('p',s.quip,'muted'));if(['image','christmas'].includes(s.k))b.append(E('small','📷 Imagen incluida en TV'));preview.append(b)}
   status.textContent=(demo?'🧪 ENSAYO · premios y puntos ficticios. ':'✅ REAL · ')+slides.length+' escenas · '+slides.filter(s=>['image','christmas'].includes(s.k)).length+' imágenes · '+slides.filter(s=>s.k==='award').length+' premios';launch.disabled=false;list.open=true;
  }catch(e){status.textContent='No se pudo generar: '+e.message;throw e}
 }
 function keyFromState(){const s=ctx.getState?.();return s?.phase==='open'&&[title,demoTitle].includes(s.title)&&/^wrapped:[a-f0-9-]+$/.test(String(s.body))?s.body:null}
 async function refreshRemote(){
  activeKey=keyFromState();if(!activeKey){remoteStatus.textContent='Sin Wrapped en TV.';for(const b of controls)b.disabled=true;return}
  const r=await read(client,room,activeKey);if(!r?.data?.slides?.length)throw Error('Resumen no disponible');
  const d=r.data,i=position(d);remoteStatus.textContent=(d.demo?'🧪 ENSAYO · ':'')+(d.playback?.paused?'En pausa':'Reproduciendo')+' · '+(i+1)+' / '+d.slides.length+' · '+d.slides[i].headline;
  for(const b of controls)b.disabled=false;
 }
 async function move(action){
  if(busy)return;busy=true;
  try{const key=keyFromState();if(!key)throw Error('No hay Wrapped activo');const r=await read(client,room,key),d=r?.data;if(!d?.slides?.length)throw Error('Resumen no disponible');
   if(action==='finish'){if(!confirm('¿Finalizar el Wrapped y volver a espera?'))return;const ok=await ctx.control('close');if(ok!==true)throw Error('No se pudo cerrar');await ctx.control('idle');await refreshRemote();return}
   let index=position(d),paused=!!d.playback?.paused;if(action==='prev')index=Math.max(0,index-1);if(action==='next')index=Math.min(d.slides.length-1,index+1);if(action==='pause')paused=true;if(action==='resume')paused=false;
   await save(client,room,key,{...d,playback:{index,paused,at:new Date().toISOString()}},r);await refreshRemote();
  }finally{busy=false}
 }
 const controls=[['⏮ Anterior','prev'],['⏸ Pausar','pause'],['▶ Continuar','resume'],['⏭ Siguiente','next'],['■ Finalizar','finish']].map(([label,action])=>btn(label,()=>move(action),notify,action==='finish'?'danger':undefined));
 controls.forEach(b=>b.disabled=true);const bar=E('div',null,'buttons');bar.append(...controls);remote.append(E('h4','Control de presentación'),remoteStatus,bar,btn('↻ Actualizar control',refreshRemote,notify));
 root.append(E('h3','✨ Paquillo Wrapped 2026'),E('p','Final de gala con estadísticas reales, carteles, Christmas, pruebas y premios. El ensayo usa resultados ficticios, con algunas imágenes reales para probar la TV. No incluye presentaciones privadas ni anuncios.','muted'),status,btn('🧪 Generar Wrapped de ensayo',()=>generate(true),notify),btn('Generar Wrapped real',()=>generate(false),notify,'primary'),launch,list,remote);
 let polling=false;const tick=async()=>{if(!root.isConnected){clearInterval(timer);return}if(polling||busy||document.hidden)return;polling=true;try{await refreshRemote()}catch(e){remoteStatus.textContent=e.message}finally{polling=false}};const timer=setInterval(tick,2000);void tick();
}
function tv({client,room,stage,state}){
 const key=String(state.body||'');if(![title,demoTitle].includes(state.title)||!/^wrapped:[a-f0-9-]+$/.test(key)||state.phase!=='open')return false;
 const wrap=E('div',null,'paqui-wrapped-tv');Object.assign(wrap.style,{width:'100%',height:'100%',minHeight:'0',display:'flex',flexDirection:'column',alignItems:'center',justifyContent:'center',gap:'1vh',overflow:'hidden',textAlign:'center',color:'#fff1d2'});
 stage.append(wrap);wrap.append(E('p','Preparando Paquillo Wrapped…'));let blobUrl='',slideToken=0,last=-1,busy=false,row=null,lastRead=0;
 const observer=new MutationObserver(()=>{if(!wrap.isConnected){clearInterval(timer);if(blobUrl)URL.revokeObjectURL(blobUrl);observer.disconnect()}});observer.observe(stage,{childList:true});
 async function show(s,i,n,demo){
  const token=++slideToken;if(blobUrl){URL.revokeObjectURL(blobUrl);blobUrl=''}wrap.replaceChildren();
  const kicker=E('small',demo?'✦ PAQUILLO WRAPPED · ENSAYO ✦':'✦ PAQUILLO WRAPPED · 2026 ✦');kicker.style.cssText='color:#e8c981;font-size:clamp(12px,1.8vw,25px);letter-spacing:.18em';
  const h=E('h2',s.headline);h.style.cssText='color:#ffe1a0;font-size:clamp(24px,4.2vw,68px);line-height:1.05;margin:0;max-width:95%;overflow-wrap:anywhere';wrap.append(kicker,h);
  if(['image','christmas'].includes(s.k)){const img=E('img');img.alt=s.headline;img.style.cssText='display:block;width:auto;max-width:90%;height:auto;max-height:46vh;min-height:0;object-fit:contain';img.onerror=()=>{img.replaceWith(E('small','Imagen no disponible'))};wrap.append(img);
   if(s.k==='image')img.src=s.src;else{try{const blob=ck(await client.storage.from('paquillo-christmas').download(s.path));if(!wrap.isConnected||token!==slideToken)return;blobUrl=URL.createObjectURL(blob);img.src=blobUrl}catch(_){if(img.isConnected)img.replaceWith(E('small','Christmas no disponible'))}}
  }
  if(!wrap.isConnected||token!==slideToken)return;const body=E('p',s.body);body.style.cssText='white-space:pre-line;font-size:clamp(18px,2.6vw,43px);max-width:95%;margin:0;overflow-wrap:anywhere';const q=E('p',s.quip);q.style.cssText='font-size:clamp(13px,1.65vw,27px);color:#e8c981;margin:0;font-style:italic;max-width:95%;white-space:pre-line;overflow-wrap:anywhere';wrap.append(body);if(s.quip)wrap.append(q);wrap.append(E('small',(i+1)+' / '+n));
 }
 async function tick(){
  if(!wrap.isConnected||busy)return;busy=true;
  try{if(!row||Date.now()-lastRead>1200){row=await read(client,room,key);lastRead=Date.now()}const d=row?.data;if(!d?.slides?.length)throw Error('Resumen no disponible');const i=position(d);if(i!==last){last=i;await show(d.slides[i],i,d.slides.length,d.demo)}}catch(e){if(wrap.isConnected&&!row)wrap.textContent='No se pudo mostrar Wrapped: '+e.message}finally{busy=false}
 }
 const timer=setInterval(tick,400);void tick();return true;
}
return {schedule,drafts,wrapped,tv};
})();