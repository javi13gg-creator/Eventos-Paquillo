/* Escaleta compartida, premios y final de gala · 2026 */
window.NavidadFinale=(()=>{
'use strict';
const E=(t,x,c)=>{const n=document.createElement(t);if(x!=null)n.textContent=x;if(c)n.className=c;return n};
const ck=r=>{if(r.error)throw Error(r.error.message);return r.data};
const table='nav_finale_items', start='2026-12-19T19:00:00Z', title='✦ PAQUILLO WRAPPED 2026 ✦', galaTitle='✦ GALA DE LOS JEFES 2026 ✦';
const defaults=[
 ['intro','Bienvenida e intro','20:00','home'],['teams','Sorteo de equipos','','teams'],['games','Juegos y pruebas','','official'],['dinner','Cena','','cue'],['toast','Brindis de los Jefes','','toast'],['music','Juegos musicales','','official'],['gala','Gala de premios','','gala'],['wrapped','Paquillo Wrapped · gran final','','wrapped']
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
 const actions=[['cue','Solo recordatorio'],['home','Mando / intro'],['toast','Lanzar brindis'],['teams','Equipos'],['official','Juegos oficiales'],['gala','Gala'],['wrapped','Wrapped'],...games.filter(g=>!g.gala).map(g=>['game:'+g.id,'Lanzar: '+g.title])];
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
     if(x.action==='toast'){go('home');document.querySelector('[aria-controls="remote-toast"]')?.click();return}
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
   if(w.length)c.append(btn(delivered?'📺 Volver a proclamar':'📺 Proclamar resultado',async()=>{if(!confirm('¿Mostrar el premio en televisión?'))return;await showAward(ctx,'🏆 '+h.title,voteRanking(h),'votos');await store({...x,deliveredRound:h.id})},notify));
   c.append(btn('Quitar borrador',()=>{if(confirm('¿Quitar este borrador? El historial de votos se conserva.'))return commit(items.filter(z=>z.id!==x.id))},notify,'danger'));root.append(c)
  }
  root.append(btn('+ Preparar otro premio',()=>commit([...items,{id:'draft-'+crypto.randomUUID(),name:'Nuevo premio',options:[],seconds:45}]),notify,'primary'))
 }
 root.append(E('p','Cargando premios…'));void reload().catch(e=>{root.textContent=e.message;notify(e.message)});
}
async function all(make){const out=[];for(let i=0;;i+=500){const batch=ck(await make().range(i,i+499));out.push(...batch);if(batch.length<500)return out}}
// Dense ranking: ties share a podium step, with no gaps in the next positions.
function rankRows(rows){
 const sorted=rows.filter(x=>x.name&&Number.isFinite(x.n)).sort((a,b)=>b.n-a.n||a.name.localeCompare(b.name,'es'));
 let rank=0,last;return sorted.map(x=>{if(rank===0||x.n!==last){rank++;last=x.n}return {...x,rank}}).filter(x=>x.rank<=5);
}
function rankLinks(links,names){
 const grouped=new Map();for(const l of links){if(!names.has(l.member_id))continue;if(!grouped.has(l.member_id))grouped.set(l.member_id,new Set());grouped.get(l.member_id).add(l.event_id)}
 return rankRows([...grouped].map(([id,v])=>({name:names.get(id),n:v.size})));
}
function voteRanking(h){
 if(!h?.closed_at||!Array.isArray(h.options)||!Array.isArray(h.results)||h.options.length!==h.results.length)return [];
 const values=h.results.map(Number);if(values.some(n=>!Number.isFinite(n)||n<0)||!values.some(n=>n>0))return [];
 return rankRows(h.options.map((name,i)=>({name:String(name),n:values[i]})));
}
function podiumSlide(headline,rows,unit,pending='Pendiente de resultado'){
 const top=rows.filter(x=>x.rank<=5);
 return {k:'podium',headline,rows:top,unit,body:top.length?'':pending,quip:''};
}
function podiumView(slide){
 const root=E('div',null,'jj-podium-view');
 if(!slide.rows?.length){root.append(E('div','⏳','jj-podium-pending-icon'),E('strong',slide.body||'Pendiente de resultado','jj-podium-pending'));return root}
 const podium=E('div',null,'jj-podium-top'),lower=E('div',null,'jj-podium-lower');
 for(const rank of [2,1,3]){
  const group=slide.rows.filter(x=>x.rank===rank),card=E('div',null,'jj-podium-place rank-'+rank);
  card.append(E('div',['','🥇','🥈','🥉'][rank],'jj-podium-medal'));const names=E('strong',null,'jj-podium-name');if(group.length){for(const x of group)names.append(E('span',x.name));}else names.textContent='—';if(group.length>1)names.classList.add('jj-podium-tied');card.append(names);
  if(group.length)card.append(E('div',group[0].n+' '+slide.unit,'jj-podium-value'));
  card.append(E('div',rank+'º','jj-podium-step'));podium.append(card);
 }
 for(const rank of [4,5]){const group=slide.rows.filter(x=>x.rank===rank);if(group.length){const line=E('div',null,'jj-podium-small');line.append(E('b',rank+'º'),E('span',group.map(x=>x.name).join(' · ')),E('small',group[0].n+' '+slide.unit));lower.append(line)}}
 root.append(podium);if(lower.children.length)root.append(lower);return root;
}
async function yearPlans(client){
 return all(()=>client.from('group_events').select('id,title,event_date,status,poster_url,category,description').gte('event_date','2026-01-01').lte('event_date','2026-12-31').in('status',['planned','confirmed','completed']).order('event_date').order('id'));
}
function planSlide(e){
 let src='';if(e.poster_url){try{const u=new URL(String(e.poster_url),new URL('../',location.href));if(['http:','https:'].includes(u.protocol))src=u.href}catch(_){}}
 return {k:src?'image':'plan',headline:e.title,body:e.event_date||'',quip:String(e.description||'').trim(),...(src?{src}:{})};
}
async function build(ctx){
 const events=await yearPlans(ctx.client);
 return [
  {k:'opening',headline:'Paquillo Wrapped 2026',body:events.length+' planes registrados durante el año',quip:'Un año de planes, viajes y momentos juntos.'},
  ...events.map(planSlide),
  {k:'end',headline:'¡Gracias, Paquillos!',body:'Por otro año de planes, viajes y momentos juntos.',quip:'¡A por 2027!'}
 ];
}
async function buildGala(ctx){
 const {client,room}=ctx;
 const sources=await Promise.allSettled([
 all(()=>client.from('group_events').select('id,title').gte('event_date','2026-01-01').lte('event_date','2026-12-31').in('status',['planned','confirmed','completed']).order('event_date').order('id')),
 all(()=>client.from('event_organizers').select('event_id,member_id').order('event_id').order('member_id')),
 all(()=>client.from('event_attendance').select('event_id,member_id,status').eq('status','yes').order('event_id').order('member_id')),
 all(()=>client.from('group_members').select('id,display_name').order('id')),
 all(()=>{let q=client.from('nav2_rounds').select('id,title,kind,options,results,correct,game_id,started_at,closed_at,body').eq('room',room);if(room==='live')q=q.gte('started_at',start);return q.not('closed_at','is',null).in('kind',['vote','quiz','challenge','text','buzzer']).order('started_at').order('id')}),
 client.rpc('nav_cuentacopas_gala',{p_close:false}).then(ck),
 client.from('nav2_workspace').select('data').eq('room',room).maybeSingle().then(ck),
 client.from('nav6_session').select('completed').eq('room',room).maybeSingle().then(ck),
 all(()=>client.from('nav6_catalog').select('id,title').order('id')),
 read(client,room,'drafts'),
 client.from('nav2_workspace').select('data').eq('room','library').maybeSingle().then(ck)
 ]);
 const labels=['planes','organizadores','asistencia','miembros','votaciones y juegos','Cuentacopas','puntuaciones','juegos oficiales','catálogo','premios preparados','biblioteca'];
 const failed=sources.map((x,i)=>x.status==='rejected'?labels[i]:null).filter(Boolean);
 const value=(i,fallback)=>sources[i].status==='fulfilled'?(sources[i].value??fallback):fallback;
 const [events,org,att,members,rounds,cup,workspace,official,catalog,draftRow,libRow]=[value(0,[]),value(1,[]),value(2,[]),value(3,[]),value(4,[]),value(5,null),value(6,{}),value(7,null),value(8,[]),value(9,null),value(10,null)];
 const unavailable=(...indices)=>indices.some(i=>sources[i].status==='rejected');
 const results=[],awards=[],add=(arr,k,headline,body,quip,extra={})=>arr.push({k,headline,body,quip,...extra});
 const names=new Map(members.map(m=>[m.id,m.display_name]));
 const ids=new Set(events.map(e=>e.id));
 awards.push(podiumSlide('👑 Motor de Paquillo 2026',unavailable(0,1,3)?[]:rankLinks(org.filter(l=>ids.has(l.event_id)),names),'planes',unavailable(0,1,3)?'Datos no disponibles · actualiza los resultados':'Sin planes organizados registrados'),podiumSlide('🙋 Siempre se apunta',unavailable(0,2,3)?[]:rankLinks(att.filter(l=>ids.has(l.event_id)),names),'confirmaciones',unavailable(0,2,3)?'Datos no disponibles · actualiza los resultados':'Sin confirmaciones registradas'));
 const categories=new Map([...(draftRow?.data?.items||awardDefaults).map(x=>[x.id,x.name]),...(libRow?.data?.games||[]).filter(g=>g.gala).map(g=>[g.id,g.title])]);
 for(const h of rounds)if(h.kind==='vote'&&String(h.game_id||'').startsWith('draft-')&&!categories.has(h.game_id))categories.set(h.game_id,h.title);
 const awardIds=new Set(categories.keys());
 for(const [id,label] of categories){const h=[...rounds].reverse().find(x=>x.kind==='vote'&&x.game_id===id);awards.push(podiumSlide('🏆 '+label,voteRanking(h),'votos',unavailable(4)?'Votación no disponible · actualiza los resultados':h?'Votación cerrada sin votos':'Pendiente de votación'));}
 for(const h of [...rounds].reverse()){
  if(h.kind==='draw')continue;
  if(h.kind==='vote'&&(awardIds.has(h.game_id)||String(h.game_id||'').startsWith('draft-'))){
   continue;
  }
  let body='';
  if(h.kind==='vote'){const w=winners(h);if(w.length)body='Opción más votada: '+w.join(' · ')}
  else if(h.kind==='quiz'){const correct=h.options?.[h.correct];if(correct!=null&&Array.isArray(h.results)&&h.results.some(x=>Number(x)>0))body='Respuesta correcta: '+correct}
  else if(h.kind==='buzzer'&&Array.isArray(h.results)&&h.results[0])body='Resultado: '+String(h.results[0]);
  if(body)add(results,'result',h.title,body,'');
 }
 awards.push(podiumSlide('🍻 Cuentacopas · resumen de la cena',cup?.closed?rankRows((cup.results||[]).map(x=>({name:x.name,n:Number(x.count)}))):[],'registros',unavailable(5)?'Recuento no disponible · actualiza los resultados':cup?.closed?'Sin registros':'Pendiente de cierre del recuento'));
 const data=workspace.data||{},ledger=(data.ledger||[]);
 for(const [kind,group,label] of [['person',(data.participants||[]).filter(p=>p.active!==false),'👑 Ganador individual'],['team',data.teams||[],'🏆 Equipo ganador']]){
  const sorted=group.map(x=>({name:x.name,n:ledger.reduce((n,e)=>n+(((e.target===kind&&e.target_id===x.id)||(kind==='team'&&e.target==='person'&&e.team_id===x.id))?Number(e.delta)||0:0),0)})).sort((a,b)=>b.n-a.n);
  awards.push(podiumSlide(label,sorted.some(x=>x.n!==0)?rankRows(sorted):[],'puntos',unavailable(6)?'Puntuaciones no disponibles · actualiza los resultados':'Pendiente de puntuaciones de la noche'));
 }
 const slides=[...awards,...results];if(failed.length)slides.unavailable=failed;
 if(!unavailable(0,1,3)){const linked=new Set(org.filter(l=>ids.has(l.event_id)&&names.has(l.member_id)).map(l=>l.event_id));slides.organizerAudit={total:events.length,assigned:linked.size,missing:events.filter(e=>!linked.has(e.id)).map(e=>e.title||e.id)};}
 return slides;
}
function galaKey(state){return state?.phase==='open'&&state.title===galaTitle&&/^gala:[a-f0-9-]+$/.test(String(state.body))?state.body:null}
async function launchGala(ctx,slides){
 const key='gala:'+crypto.randomUUID(),now=new Date().toISOString();
 await save(ctx.client,ctx.room,key,{slides,demo:false,gala:true,created_at:now,playback:{index:0,paused:true,at:now}},null);
 await launchRound(ctx,{kind:'announcement',title:galaTitle,body:key,seconds:0,points:0});
 ctx.notify('✓ Gala enviada a televisión');
}
async function showAward(ctx,headline,rows,unit){
 await launchGala(ctx,[podiumSlide(headline,rows,unit)]);
}
function galaResults(ctx){
 const {client,room,pane,notify}=ctx,root=E('section',null,'central-item');pane.append(root);
 const status=E('p','Puedes lanzar la gala aunque queden votaciones pendientes.','muted'),list=E('div',null,'stack'),remote=E('div',null,'stack'),remoteStatus=E('p','Sin gala en TV.','muted');
 let busy=false;
 async function load(){
  status.textContent='Recopilando resultados…';
  try{
   const slides=await buildGala(ctx);list.replaceChildren();
   const pending=slides.filter(s=>s.k==='podium'&&!s.rows.length).length;
   status.textContent=slides.length+' escenas · '+pending+' premios pendientes.'+(slides.unavailable?.length?' Fuentes no disponibles: '+slides.unavailable.join(', ')+'. Puedes lanzar los resultados disponibles.':'');
   if(slides.organizerAudit){const a=slides.organizerAudit;list.append(E('p','Organizadores 2026: '+a.assigned+' de '+a.total+' planes con organizador asignado.'+(a.missing.length?' Sin asignar: '+a.missing.join(' · ')+'.':''),'muted'));}
   for(const s of slides){
    const c=E('div',null,'central-item');
    c.append(E('strong',s.headline));if(s.k==='podium')c.append(podiumView(s));else c.append(E('p',s.body,'muted'));
    c.append(btn('📺 Mostrar en TV',async()=>{if(confirm('¿Mostrar «'+s.headline+'» en televisión?'))await launchGala(ctx,[s]);await refreshRemote()},notify,'primary'));list.append(c);
   }
   return slides;
  }catch(e){status.textContent='No se pudieron cargar los resultados: '+e.message;throw e}
 }
 async function refreshRemote(){
  const key=galaKey(ctx.getState?.());if(!key){remoteStatus.textContent='Sin gala en TV.';controls.forEach(b=>b.disabled=true);return}
  const d=(await read(client,room,key))?.data;if(!d?.slides?.length)return;
  const i=position(d);remoteStatus.textContent=(i+1)+' / '+d.slides.length+' · '+d.slides[i].headline;controls.forEach(b=>b.disabled=false);
 }
 async function move(action){
  if(busy)return;busy=true;
  try{
   const key=galaKey(ctx.getState?.());if(!key)throw Error('No hay gala activa');
   const row=await read(client,room,key),d=row?.data;if(!d?.slides?.length)throw Error('Gala no disponible');
   if(action==='finish'){if(!confirm('¿Cerrar la gala para continuar con los juegos o votaciones?'))return;const ok=await ctx.control('close');if(ok!==true)throw Error('No se pudo cerrar');await ctx.control('idle');return}
   let index=position(d),slides=d.slides;
   if(action==='prev')index=Math.max(0,index-1);
   if(action==='next')index=Math.min(slides.length-1,index+1);
   if(action==='refresh'){const next=await buildGala(ctx);const current=slides[index];if(slides.length===1){const updated=next.find(s=>s.headline===current.headline);slides=updated?[updated]:slides;index=0}else{slides=next;index=Math.max(0,slides.findIndex(s=>s.headline===current.headline))}}
   await save(client,room,key,{...d,slides,playback:{index,paused:true,at:new Date().toISOString()}},row);
  }finally{busy=false;await refreshRemote()}
 }
 const controls=[['⏮ Anterior','prev'],['⏭ Siguiente','next'],['↻ Actualizar resultados en TV','refresh'],['■ Cerrar gala / votar','finish']].map(([label,action])=>btn(label,()=>move(action),notify,action==='finish'?'danger':undefined));
 controls.forEach(b=>b.disabled=true);const bar=E('div',null,'buttons');bar.append(...controls);remote.append(E('h4','Control de gala'),remoteStatus,bar);
 root.append(E('h3','📊 Resultados y rankings de la gala'),E('p','Podios con las cinco primeras posiciones; los empates comparten escalón y no dejan huecos. Los sorteos no aparecen. Los premios sin votación cerrada se muestran como pendientes. Avanza manualmente desde el móvil. Para votar, cierra la gala y vuelve a lanzarla con los resultados actualizados.','muted'),status,btn('📺 Lanzar gala completa',async()=>{if(!confirm('¿Lanzar la gala con los resultados disponibles?'))return;await launchGala(ctx,await load());await refreshRemote()},notify,'primary'),btn('↻ Cargar resultados y rankings reales',load,notify),remote,list);
 let polling=false;const timer=setInterval(async()=>{if(!root.isConnected){clearInterval(timer);return}if(busy||polling||document.hidden)return;polling=true;try{await refreshRemote()}catch(e){remoteStatus.textContent=e.message}finally{polling=false}},1500);void refreshRemote().catch(e=>{remoteStatus.textContent=e.message});
}
const demoTitle='✦ PAQUILLO WRAPPED 2026 · ENSAYO ✦';
const duration=s=>['image','christmas','plan'].includes(s.k)?7000:6000;
function position(data,now=Date.now()){
 const slides=data.slides||[],p=data.playback||{index:0,paused:false,at:data.created_at};
 let i=Math.max(0,Math.min(slides.length-1,Number(p.index)||0)),elapsed=p.paused?0:Math.max(0,now-(Date.parse(p.at)||now));
 while(i<slides.length-1&&elapsed>=duration(slides[i])){elapsed-=duration(slides[i]);i++}
 return i;
}
async function demoBuild(ctx){
 const demo=[{k:'opening',headline:'Paquillo Wrapped 2026 · ENSAYO',body:'Vista previa de recuerdos del año.',quip:'No modifica resultados ni puntos.'}];
 try{const events=await yearPlans(ctx.client);demo.push(...events.slice(0,3).map(planSlide))}catch(e){ctx.notify('Ensayo disponible sin planes: '+e.message)}
 demo.push({k:'end',headline:'¡Gracias, Paquillos!',body:'Fin del ensayo.',quip:'¡A por 2027!'});
 return demo;
}
function wrapped(ctx){
 const {client,room,pane,notify}=ctx,root=E('section',null,'central-item');pane.append(root);
 let slides=null,isDemo=false,activeKey=null,busy=false;
 const status=E('p','Aún no se ha generado el resumen.','muted'),preview=E('div',null,'stack'),list=E('details'),summary=E('summary','Ver contenido del resumen'),remote=E('div',null,'stack'),remoteStatus=E('p','Sin Wrapped en TV.','muted');
 list.append(summary,preview);
 const launch=btn('📺 Lanzar Wrapped en TV',async()=>{
  if(!slides?.length)throw Error('Genera primero la vista previa');if(!confirm(isDemo?'¿Lanzar ENSAYO en la televisión? No se alterarán puntos ni premios.':'¿Lanzar ahora el resumen de planes de 2026?'))return;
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
   status.textContent=(demo?'🧪 ENSAYO · ':'✅ REAL · ')+slides.filter(s=>['image','plan'].includes(s.k)).length+' planes · '+slides.filter(s=>s.k==='image').length+' imágenes · '+slides.length+' escenas';launch.disabled=false;list.open=!ctx.compact;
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
 root.append(E('h3','✨ Paquillo Wrapped 2026'),E('p','Recorrido cronológico por los planes y viajes de 2026: fecha, foto y descripción. Los juegos, premios y rankings están en la gala. El ensayo muestra hasta tres planes reales.','muted'),status,...(ctx.compact?[]:[btn('🧪 Generar Wrapped de ensayo',()=>generate(true),notify)]),btn('Generar Wrapped real',()=>generate(false),notify,'primary'),launch,remote,list);
 let polling=false;const tick=async()=>{if(!root.isConnected){clearInterval(timer);return}if(polling||busy||document.hidden)return;polling=true;try{await refreshRemote()}catch(e){remoteStatus.textContent=e.message}finally{polling=false}};const timer=setInterval(tick,2000);void tick();
}
function tv({client,room,stage,state}){
 const key=String(state.body||''),isGala=!!galaKey(state);if(!isGala&&(![title,demoTitle].includes(state.title)||!/^wrapped:[a-f0-9-]+$/.test(key)||state.phase!=='open'))return false;
 const wrap=E('div',null,'paqui-wrapped-tv');Object.assign(wrap.style,{width:'100%',height:'100%',minHeight:'0',display:'flex',flexDirection:'column',alignItems:'center',justifyContent:'center',gap:'1vh',overflow:'hidden',textAlign:'center',color:'#fff1d2'});
 stage.append(wrap);wrap.append(E('p',isGala?'Preparando la gala…':'Preparando Paquillo Wrapped…'));let blobUrl='',slideToken=0,last=-1,busy=false,row=null,lastRead=0;
 const observer=new MutationObserver(()=>{if(!wrap.isConnected){clearInterval(timer);if(blobUrl)URL.revokeObjectURL(blobUrl);observer.disconnect()}});observer.observe(stage,{childList:true});
 async function show(s,i,n,demo){
  const token=++slideToken;if(blobUrl){URL.revokeObjectURL(blobUrl);blobUrl=''}wrap.replaceChildren();
  const kicker=E('small',isGala?'✦ GALA DE LOS JEFES · 2026 ✦':demo?'✦ PAQUILLO WRAPPED · ENSAYO ✦':'✦ PAQUILLO WRAPPED · 2026 ✦');kicker.style.cssText='color:#e8c981;font-size:clamp(12px,1.8vw,25px);letter-spacing:.18em';
  const h=E('h2',s.headline);h.style.cssText='color:#ffe1a0;font-size:clamp(24px,4.2vw,68px);line-height:1.05;margin:0;max-width:95%;overflow-wrap:anywhere';wrap.append(kicker,h);
  if(s.k==='podium'){wrap.append(podiumView(s),E('small',(i+1)+' / '+n));return}
  if(['image','christmas'].includes(s.k)){const img=E('img');img.alt=s.headline;img.style.cssText='display:block;width:auto;max-width:90%;height:auto;max-height:46vh;min-height:0;object-fit:contain';img.onerror=()=>{img.replaceWith(E('small','Imagen no disponible'))};wrap.append(img);
   if(s.k==='image')img.src=s.src;else{try{const blob=ck(await client.storage.from('paquillo-christmas').download(s.path));if(!wrap.isConnected||token!==slideToken)return;blobUrl=URL.createObjectURL(blob);img.src=blobUrl}catch(_){if(img.isConnected)img.replaceWith(E('small','Christmas no disponible'))}}
  }
  if(!wrap.isConnected||token!==slideToken)return;const body=E('p',s.body);body.style.cssText='white-space:pre-line;font-size:clamp(18px,2.6vw,43px);max-width:95%;margin:0;overflow-wrap:anywhere';const q=E('p',s.quip);q.style.cssText='font-size:clamp(13px,1.65vw,27px);color:#e8c981;margin:0;font-style:italic;max-width:95%;white-space:pre-line;overflow-wrap:anywhere';wrap.append(body);if(s.quip)wrap.append(q);wrap.append(E('small',(i+1)+' / '+n));
 }
 async function tick(){
  if(!wrap.isConnected||busy)return;busy=true;
  try{if(!row||Date.now()-lastRead>1200){row=await read(client,room,key);lastRead=Date.now()}const d=row?.data;if(!d?.slides?.length)throw Error('Resumen no disponible');const i=position(d);const signature=i+':'+JSON.stringify(d.slides[i]);if(signature!==last){last=signature;await show(d.slides[i],i,d.slides.length,d.demo)}}catch(e){if(wrap.isConnected&&!row)wrap.textContent='No se pudo mostrar Wrapped: '+e.message}finally{busy=false}
 }
 const timer=setInterval(tick,400);void tick();return true;
}
return {schedule,drafts,galaResults,wrapped,tv,showAward,rankRows,voteRanking};
})();