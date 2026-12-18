/* One server-drawn sequence; every TV reveals the same assignments. */
window.NavidadTeamDraw=(()=>{
'use strict';
const spinMs=2400,waveMs=510,glideMs=980,turnMs=2750;
const TAU=Math.PI*2;
const mix=(from,to,t)=>from+(to-from)*t;
const cubic=(a,b,c,d,t)=>mix(mix(mix(a,b,t),mix(b,c,t),t),mix(mix(b,c,t),mix(c,d,t),t),t);
function orbitSlot(index,count){
 // Put more photos on the longer outside lanes. Every slot starts moving together.
 const lanes=count<=10?[1]:count<=24?[.64,1]:[.46,.73,1];
 let offset=0;
 for(let lane=0;lane<lanes.length;lane++){
  const end=lane===lanes.length-1?count:Math.round(count*lanes.slice(0,lane+1).reduce((a,b)=>a+b,0)/lanes.reduce((a,b)=>a+b,0));
  if(index<end)return {radius:lanes[lane],angle:TAU*(index-offset)/(end-offset)+lane*.45,direction:lane%2?-1:1};
  offset=end;
 }
}
const E=(tag,text,cls)=>{const n=document.createElement(tag);if(text!=null)n.textContent=text;if(cls)n.className=cls;return n};
const normalize=s=>String(s||'').normalize('NFD').replace(/[\u0300-\u036f]/g,'').trim().toLowerCase();
const oldPhotos=Object.fromEntries(['adri','alba','carla','david','diego','ines','ivan','javi','jb','joaquin','jorge-r','julia','laura','leti','maria','mireia','richy','rodri','roman','sandra','santi','sara','sofia'].map(n=>[n,'cumples-'+n+'.jpg']));
Object.assign(oldPhotos,{andres:'cumples-andres.webp',lydia:'cumples-lydia.webp',lidia:'cumples-lydia.webp',mariag:'cumples-mariag.webp','maria-g':'cumples-mariag.webp'});
function avatar(p){
 const face=E('span',null,'team-draw-face');
 const name=String(p.name||'').trim();
 face.append(E('span',name.split(/\s+/).slice(0,2).map(s=>s[0]||'').join('').toUpperCase()||'JJ'));
 const local=oldPhotos[normalize(name).replace(/\s+/g,'-')];
 const urls=[];
 if(typeof p.avatar==='string'&&/^https:\/\//i.test(p.avatar)&&p.avatar.length<=1200)urls.push(p.avatar);
 if(local)urls.push('../'+local);
 if(urls.length){
  const img=E('img');img.alt='';img.decoding='async';img.referrerPolicy='no-referrer';
  let i=0;img.onerror=()=>{if(++i<urls.length)img.src=urls[i];else img.remove()};
  img.src=urls[0];face.append(img);
 }
 return face;
}
function render(stage,draw){
 if(!draw?.id||!Array.isArray(draw.teams)||!Array.isArray(draw.picks))return false;
 if(stage.firstElementChild?.dataset.teamDraw===draw.id)return true;
 const teams=draw.teams.slice(0,12),picks=draw.picks.slice(0,60).filter(p=>p&&Number.isInteger(p.team)&&p.team>=0&&p.team<teams.length);
 if(teams.length<2||picks.length<2)return false;
 const root=E('div',null,'team-draw-stage');root.dataset.teamDraw=draw.id;root.dataset.dense=picks.length>32?'1':'0';
 root.style.setProperty('--team-columns',Math.min(teams.length,teams.length===5||teams.length===6?3:4));
 const top=E('div',null,'team-draw-head'),headline=E('div'),detail=E('span','Preparando el bombo…','team-draw-detail');
 headline.append(E('div',draw.saved?'🎲 LOS JEFES · REPARTO GUARDADO':'🎲 LOS JEFES · SORTEO EN DIRECTO','eyebrow'),E('h2',draw.saved?'Equipos de la gala':'Sorteo de equipos'));
 const drawTray=E('div',null,'team-draw-tray');top.append(headline,drawTray,detail);
 const grid=E('div',null,'team-draw-grid'),orbit=E('div',null,'team-draw-orbit');
 orbit.setAttribute('aria-hidden','true');
 const boxes=teams.map((t,i)=>{
  const box=E('section',null,'team-draw-team'),label=String(t?.name||'Equipo '+(i+1));
  if(/^#[a-f\d]{6}$/i.test(t?.color||''))box.style.setProperty('--team-color',t.color);
  const title=E('h3',label),roster=E('div',null,'team-draw-roster');box.append(title,roster);grid.append(box);
  return {box,roster};
 });
 const entries=picks.map((p,i)=>{
  const card=E('div',null,'team-draw-person');card.style.visibility='hidden';
  const face=avatar(p);card.append(face,E('span',String(p.name||''),'team-draw-name'));
  boxes[p.team].roster.append(card);
  return {p,card,face,slot:orbitSlot(i,picks.length)};
 });
 root.append(top,grid);stage.replaceChildren(root);
 const start=Math.min(Date.now()+2500,Date.parse(draw.at)||Date.now()),motion=matchMedia('(prefers-reduced-motion: reduce)');
 const waveSize=Math.max(2,Math.ceil(entries.length/5)),lastLand=spinMs+Math.floor((entries.length-1)/waveSize)*waveMs+glideMs;
 let shown=0,geometry,observer,frame,phase;
 const reveal=entry=>{
  if(entry.landed)return;
  entry.landed=true;entry.actor?.remove();entry.card.style.visibility='visible';shown++;
  if(!draw.saved&&!motion.matches&&Date.now()-start<lastLand&&entry.card.animate)entry.card.animate([
   {transform:'scale(.96)',filter:'brightness(1.45)'},{transform:'scale(1.07)',offset:.42},{transform:'scale(1)',filter:'none'}
  ],{duration:420,easing:'ease-out'});
 };
 function finish(){
  observer?.disconnect();orbit.remove();entries.forEach(reveal);
  drawTray.replaceChildren(E('span','✓','team-draw-check'));detail.textContent=entries.length+' asistentes · Equipos listos';root.dataset.finished='1';root.dataset.drawPhase='done';
 }
 if(draw.saved||motion.matches||Date.now()-start>=lastLand){finish();return true}
 orbit.style.setProperty('--orbit-size',picks.length>32?'.66':picks.length>14?'.79':'.95');
 grid.insertAdjacentElement('afterend',orbit);
 for(const entry of entries){
  entry.actor=E('div',null,'team-draw-flight');entry.actor.append(avatar(entry.p));orbit.append(entry.actor);
 }
 function measure(){
  const o=orbit.getBoundingClientRect(),width=orbit.clientWidth,height=orbit.clientHeight;
  const sx=o.width/(width||1)||1,sy=o.height/(height||1)||1,size=entries[0].actor.offsetWidth||geometry?.size||24;
  geometry={width,height,size,rx:Math.max(1,(width-size)*.48),ry:Math.max(1,(height-size)*.48)};
  for(const entry of entries){
   if(entry.landed)continue;
   const dest=entry.face.getBoundingClientRect();
   entry.target={x:(dest.left+dest.width/2-o.left)/sx,y:(dest.top+dest.height/2-o.top)/sy,scale:dest.width/sx/size};
  }
 }
 function position(slot,time){
  const angle=slot.angle+slot.direction*TAU*time/turnMs;
  return {x:geometry.width/2+Math.cos(angle)*geometry.rx*slot.radius,y:geometry.height/2+Math.sin(angle)*geometry.ry*slot.radius};
 }
 function tick(){
  if(!root.isConnected){observer?.disconnect();return}
  const elapsed=Date.now()-start;
  if(motion.matches||elapsed>=lastLand){finish();return}
  if(!geometry)measure();
  const next=elapsed<0?'ready':elapsed<spinMs?'spinning':'landing';
  if(next!==phase){
   root.dataset.drawPhase=phase=next;
   drawTray.replaceChildren(E('span','✦','team-draw-spark'));
  }
  for(const [i,entry] of entries.entries()){
   if(entry.landed)continue;
   const release=spinMs+Math.floor(i/waveSize)*waveMs,progress=(elapsed-release)/glideMs;
   if(progress>=1){reveal(entry);continue}
   let point=position(entry.slot,Math.max(0,Math.min(elapsed,release))),scale=1;
   if(progress>0){
    const from=point,lead=position(entry.slot,release+130),target=entry.target;
    const t=1-(1-progress)**1.5;
    point={
     x:cubic(from.x,lead.x,mix(from.x,target.x,.83),target.x,t),
     y:cubic(from.y,lead.y,mix(from.y,target.y,.83)-Math.min(18,geometry.height*.06),target.y,t)
    };
    scale=mix(1,target.scale,t);
   }
   entry.actor.style.transform='translate3d('+point.x.toFixed(2)+'px,'+point.y.toFixed(2)+'px,0) translate(-50%,-50%) scale('+scale.toFixed(3)+')';
  }
  const status=phase==='ready'?'Preparando el bombo…':phase==='spinning'?'¡Girando el bombo!':shown+' de '+entries.length+' asignados';
  if(detail.textContent!==status)detail.textContent=status;
  frame=requestAnimationFrame(tick);
 }
 if(typeof ResizeObserver==='function'){
  observer=new ResizeObserver(()=>{if(root.isConnected)measure();else {observer.disconnect();cancelAnimationFrame(frame)}});
  observer.observe(grid);observer.observe(root);
 }
 frame=requestAnimationFrame(tick);return true;
}

function config({parent,client,getWorkspace,getState,notify,after,canProject=()=>true}){
 const section=E('details',null,'central-fold team-draw-config'),form=E('form',null,'stack');
 const label=E('label','Número de equipos'),select=E('select');select.name='team-count';label.append(select);
 const note=E('p',null,'muted'),send=E('button','🎲 Sortear y mostrar en TV','primary'),feedback=E('p',null,'muted');
 const saved=E('section',null,'team-draw-saved'),list=E('div',null,'stack');
 saved.append(E('h4','Repartos guardados'),list);
 const when=new Intl.DateTimeFormat('es-ES',{dateStyle:'short',timeStyle:'short',timeZone:'Europe/Madrid'});
 const btn=(label,action)=>{const b=E('button',label,'small');b.type='button';b.onclick=action;return b};
 feedback.setAttribute('role','status');send.type='submit';let working=false,loading=false;
 const rpc=async(action,id)=>{const {data,error}=await client.rpc('nav76_manage_draws',{p_action:action,...(id?{p_draw:id}:{})});if(error)throw error;return data};
 function report(text){feedback.textContent=text;notify?.(text)}
 async function loadSaved(){
  if(loading)return;loading=true;
  list.replaceChildren(E('p','Cargando repartos…','muted'));
  try{
   const data=await rpc('list');
   list.replaceChildren();
   if(!data?.length){list.append(E('p','Aún no hay repartos guardados. Se guardarán al sortear.','muted'));return}
   for(const v of data){
    const row=E('div',null,'team-draw-saved-row');
    const date=new Date(v.at);
    const label=E('strong',v.teams+' equipos · '+v.people+' asistentes');
    const meta=E('span',Number.isFinite(date.getTime())?when.format(date):'','muted');
    const actions=E('div',null,'buttons');
    actions.append(btn('📺 Mostrar en TV',()=>manage('show',v.id)),btn('Borrar guardado',()=>manage('remove',v.id)));
    row.append(label,meta,actions);list.append(row);
   }
  }catch(e){list.replaceChildren(E('p',e.message||'No se pudieron cargar los repartos.','muted'),btn('Reintentar',loadSaved))}
  finally{loading=false}
 }
 async function manage(action,id){
  if(working||loading)return;
  if(action==='show'&&(!canProject()||getState?.()?.phase!=='idle')){feedback.textContent='Deja la TV en espera antes de mostrar los equipos.';return}
  if(action==='remove'&&!confirm('¿Borrar este reparto guardado? No cambiarán los equipos actuales ni sus puntos.'))return;
  working=true;update();for(const b of list.querySelectorAll('button'))b.disabled=true;
  try{
   await rpc(action,id);
   report(action==='show'?'✓ Reparto mostrado en la TV sin volver a sortear.':'✓ Reparto borrado de la lista.');
   if(action==='show')await after?.();else await loadSaved();
  }catch(e){report(e.message||String(e))}
  finally{working=false;update();for(const b of list.querySelectorAll('button'))b.disabled=false}
 }
 function update(){
  const data=getWorkspace?.(),present=data?.participants?.filter(p=>p.active!==false).length||0,max=Math.min(12,present);
  const previous=Number(select.value)||Math.min(max,Math.max(2,data?.teams?.length||4));
  select.replaceChildren(...Array.from({length:Math.max(max-1,0)},(_,i)=>new Option(String(i+2),i+2)));
  if(previous>=2&&previous<=max)select.value=String(previous);
  note.textContent=present<2?'Marca al menos dos asistentes presentes.':present+' presentes. Solo entran quienes figuran como presentes en la Central.';
  send.disabled=working||present<2;
 }
 form.onsubmit=async e=>{
  e.preventDefault();if(working)return;
  const count=Number(select.value);if(!count)return;
  if(!canProject()||getState?.()?.phase!=='idle'){feedback.textContent='Deja la TV en espera antes de sortear.';return}
  if(!confirm('¿Repartir los asistentes presentes en '+count+' equipos y proyectar el sorteo? Se conservan los puntos ya registrados.'))return;
  working=true;send.disabled=true;feedback.textContent='';
  try{
   const {data,error}=await client.rpc('nav76_team_draw',{p_count:count});if(error)throw error;
   if(!data?.round)throw Error('No se confirmó el sorteo.');
   report('✓ '+data.people+' asistentes repartidos en '+data.teams+' equipos. Reparto guardado.');
   await loadSaved();
   await after?.();
  }catch(e){feedback.textContent=e.message||String(e);notify?.(feedback.textContent)}
  finally{working=false;update()}
 };
 form.append(note,label,send,feedback);
 section.append(E('summary','🎲 Sorteo de equipos en TV'),form,saved);parent.append(section);
 section.addEventListener('toggle',()=>{if(section.open){update();loadSaved()}});update();return section;
}
return Object.freeze({render,config});
})();
