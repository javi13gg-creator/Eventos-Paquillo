/* One server-drawn sequence; every TV reveals the same assignments. */
window.NavidadTeamDraw=(()=>{
'use strict';
const cadence=760, flightMs=515;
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
 headline.append(E('div','🎲 LOS JEFES · SORTEO EN DIRECTO','eyebrow'),E('h2','Sorteo de equipos'));
 const drawTray=E('div',null,'team-draw-tray');top.append(headline,drawTray,detail);
 const grid=E('div',null,'team-draw-grid');
 const boxes=teams.map((t,i)=>{
  const box=E('section',null,'team-draw-team'),label=String(t?.name||'Equipo '+(i+1));
  if(/^#[a-f\d]{6}$/i.test(t?.color||''))box.style.setProperty('--team-color',t.color);
  const title=E('h3',label),roster=E('div',null,'team-draw-roster');box.append(title,roster);grid.append(box);
  return {label,roster};
 });
 const entries=picks.map(p=>{
  const card=E('div',null,'team-draw-person');card.style.visibility='hidden';
  const face=avatar(p);card.append(face,E('span',String(p.name||''),'team-draw-name'));
  boxes[p.team].roster.append(card);return {p,card,face};
 });
 root.append(top,grid);stage.replaceChildren(root);
 const start=Math.min(Date.now()+2500,Date.parse(draw.at)||Date.now()),reduced=matchMedia('(prefers-reduced-motion: reduce)').matches;
 let current=-1,shown=0,flight=null;
 const reveal=to=>{while(shown<Math.min(to,entries.length)){entries[shown].card.style.visibility='visible';shown++}};
 function fly(entry,duration){
  const copy=entry.face.cloneNode(true),layer=E('div',null,'team-draw-flight');layer.append(copy);root.append(layer);
  const r=root.getBoundingClientRect(),a=drawTray.getBoundingClientRect(),b=entry.face.getBoundingClientRect();
  const scale=r.width/Math.max(1,root.offsetWidth),x=(a.left+a.width/2-r.left)/scale,y=(a.top+a.height/2-r.top)/scale;
  const dx=(b.left+b.width/2-a.left-a.width/2)/scale,dy=(b.top+b.height/2-a.top-a.height/2)/scale;
  layer.style.left=x+'px';layer.style.top=y+'px';
  if(typeof layer.animate!=='function'){layer.remove();return}
  layer.animate([{transform:'translate(-50%,-50%) scale(1.13)'},{transform:'translate(calc(-50% + '+dx*.49+'px),calc(-50% + '+(dy*.37-24)+'px)) scale(1.26)'},{transform:'translate(calc(-50% + '+dx+'px),calc(-50% + '+dy+'px)) scale(.86)'}],{duration:Math.max(100,duration),easing:'cubic-bezier(.15,.55,.31,1)',fill:'forwards'});
  return layer;
 }
 function tick(){
  if(!root.isConnected)return;
  const elapsed=Date.now()-start;
  if(elapsed<0){setTimeout(tick,Math.min(-elapsed,150));return}
  const index=Math.floor(elapsed/cadence);
  if(index>=entries.length){
   reveal(entries.length);flight?.remove();drawTray.replaceChildren(E('span','✓','team-draw-check'));detail.textContent=entries.length+' asistentes · Equipos listos';root.dataset.finished='1';return;
  }
  if(index!==current){
   reveal(index);current=index;flight?.remove();
   const entry=entries[index],passed=elapsed%cadence;
   drawTray.replaceChildren(entry.face.cloneNode(true));
   detail.textContent=String(entry.p.name||'')+' → '+boxes[entry.p.team].label;
   if(!reduced&&passed<flightMs-110){flight=fly(entry,flightMs-passed);if(flight){const actor=flight;setTimeout(()=>{if(actor===flight){actor.remove();flight=null;reveal(index+1)}},flightMs-passed);}}
   else reveal(index+1);
  }
  setTimeout(tick,Math.max(25,cadence-elapsed%cadence+5));
 }
 requestAnimationFrame(()=>requestAnimationFrame(tick));return true;
}
function config({parent,client,getWorkspace,getState,notify,after}){
 const section=E('details',null,'central-fold team-draw-config'),form=E('form',null,'stack');
 const label=E('label','Número de equipos'),select=E('select');select.name='team-count';label.append(select);
 const note=E('p',null,'muted'),send=E('button','🎲 Sortear y mostrar en TV','primary'),feedback=E('p',null,'muted');
 feedback.setAttribute('role','status');send.type='submit';let working=false;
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
  if(getState?.()?.phase!=='idle'){feedback.textContent='Deja la TV en espera antes de sortear.';return}
  if(!confirm('¿Repartir los asistentes presentes en '+count+' equipos y proyectar el sorteo? Se conservan los puntos ya registrados.'))return;
  working=true;send.disabled=true;feedback.textContent='';
  try{
   const {data,error}=await client.rpc('nav76_team_draw',{p_count:count});if(error)throw error;
   if(!data?.round)throw Error('No se confirmó el sorteo.');
   feedback.textContent='✓ '+data.people+' asistentes repartidos en '+data.teams+' equipos.';notify?.(feedback.textContent);
   await after?.();
  }catch(e){feedback.textContent=e.message||String(e);notify?.(feedback.textContent)}
  finally{working=false;update()}
 };
 form.append(note,label,send,feedback);
 section.append(E('summary','🎲 Sorteo de equipos en TV'),form);parent.append(section);
 section.addEventListener('toggle',()=>{if(section.open)update()});update();return section;
}
return Object.freeze({render,config});
})();
