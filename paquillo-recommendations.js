/* Paquillo Events — tablones independientes de recetas y cine/series. */
(()=>{
'use strict';
const esc=value=>String(value??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const safeUrl=value=>{try{const u=new URL(String(value||''));return ['https:','http:'].includes(u.protocol)?u.href:'';}catch{return '';}};
const normalize=value=>String(value||'').normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase();
const context=()=>window.PaquilloWorldContext?.();
const date=value=>new Date(value).toLocaleDateString('es-ES',{day:'numeric',month:'short',year:'numeric'});
const configs=[
 {tab:'recetas',kind:'recipe',title:'Recetas',icon:'🍳',description:'Comparte tus platos favoritos con los Paquillos.',singular:'receta',add:'Añadir receta',categories:['Entrante','Principal','Postre','Desayuno','Bebida','Otra'],empty:'¿Qué receta merece la pena compartir?',placeholder:'Ej. Tarta de queso de la abuela'},
 {tab:'pelis',kind:'screen',title:'Pelis y series',icon:'🍿',description:'Descubre qué están viendo y recomendando los Paquillos.',singular:'recomendación',add:'Recomendar peli o serie',categories:['Película','Serie','Documental'],empty:'¿Qué peli o serie nos recomiendas?',placeholder:'Ej. El último título que te ha enganchado'}
];
const options=values=>values.map(v=>'<option>'+esc(v)+'</option>').join('');
const rooms=new Map();
const PHOTO_BUCKET='paquillo-recommendations';
const PHOTO_MAX=2*1024*1024;
for(const cfg of configs){
 const root=document.querySelector('#p-'+cfg.tab+' .paqui-sharing');
 if(!root)continue;
 const recipe=cfg.kind==='recipe';
 root.dataset.kind=cfg.kind;
 root.innerHTML=`
 <header class="share-hero"><div><h2>${cfg.icon} ${cfg.title}</h2><p>${cfg.description}</p></div><button type="button" class="share-primary" data-action="new">+ ${cfg.add}</button></header>
 <form class="share-form" hidden>
  <h3 data-form-title>${cfg.add}</h3>
  <label>Título<input name="title" required maxlength="140" placeholder="${cfg.placeholder}"></label>
  <div class="share-fields"><label>${recipe?'Categoría':'Tipo'}<select name="category">${options(cfg.categories)}</select></label>
  ${recipe?'<label>Tiempo (minutos)<input name="minutes" type="number" min="1" max="1440" placeholder="Opcional"></label><label>Raciones<input name="servings" type="number" min="1" max="1000" placeholder="Opcional"></label>':'<label>Plataforma<input name="platform" maxlength="100" placeholder="Netflix, Prime Video…"></label><label>Estado<select name="viewing_status"><option>Viendo</option><option>Terminada</option></select></label>'}</div>
  ${recipe?'<label>Ingredientes<textarea name="ingredients" rows="4" maxlength="4000" placeholder="Una línea por ingrediente"></textarea></label>':''}
  <label>${recipe?'Preparación':'¿Por qué la recomiendas?'}<textarea name="description" rows="4" maxlength="4000" ${recipe?'':'required'} placeholder="${recipe?'Escribe los pasos de la receta o añade el enlace de origen.':'Cuéntanos qué te ha gustado, sin spoilers.'}"></textarea></label>
  <label>Enlace ${recipe?'a la receta':'de referencia'} (opcional)<input name="link_url" type="url" maxlength="2000" placeholder="https://…"></label>
  <fieldset class="share-photo">
   <legend>${recipe?'Foto del plato':'Imagen o cartel'} (opcional)</legend>
   <div class="share-photo-choices">
    <button type="button" class="share-secondary" data-action="pick-photo">🖼️ Elegir foto</button>
    <button type="button" class="share-secondary" data-action="camera-photo">📷 Hacer foto</button>
   </div>
   <input type="file" accept="image/*" data-photo-gallery hidden aria-label="Elegir foto de la galería">
   <input type="file" accept="image/*" capture="environment" data-photo-camera hidden aria-label="Hacer foto con la cámara trasera">
   <div class="share-photo-preview" data-photo-preview hidden><img alt="Vista previa de la foto" data-photo-image><button class="share-secondary" type="button" data-action="remove-photo">Quitar foto</button></div>
   <p class="share-photo-note" data-photo-status role="status">La imagen se optimizará automáticamente al publicarla.</p>
  </fieldset>
  <div class="share-form-actions"><button type="submit" class="share-primary">Publicar</button><button type="button" class="share-secondary" data-action="cancel">Cancelar</button></div>
  <p class="share-status" data-form-status role="status"></p>
 </form>
 <div class="share-tools">
  <label class="sr" for="share-search-${cfg.kind}">Buscar</label><input id="share-search-${cfg.kind}" type="search" data-search placeholder="${recipe?'Buscar recetas, ingredientes…':'Buscar título, plataforma…'}">
  <label class="sr" for="share-category-${cfg.kind}">Filtrar por tipo</label><select id="share-category-${cfg.kind}" data-filter><option value="">${recipe?'Todas las categorías':'Todos los tipos'}</option>${options(cfg.categories)}</select>
  <label class="sr" for="share-order-${cfg.kind}">Ordenar</label><select id="share-order-${cfg.kind}" data-order><option value="recent">Más recientes</option><option value="liked">Más me gusta</option><option value="mine">Mis publicaciones</option></select>
  <button type="button" class="share-secondary share-refresh" data-action="refresh" aria-label="Actualizar listado" title="Actualizar listado">↻</button>
 </div>
 <div class="share-list-head"><span data-count></span><span data-status role="status"></span></div>
 <div class="share-list" data-list><div class="share-empty">Cargando…</div></div>`;
 const room={cfg,root,recipe,form:root.querySelector('form'),list:root.querySelector('[data-list]'),status:root.querySelector('[data-status]'),formStatus:root.querySelector('[data-form-status]'),rows:[],member:null,uid:null,editing:null,loading:false,mutating:false,epoch:0,photoFile:null,photoObjectUrl:'',photoRemoved:false,photoOriginal:null};
 rooms.set(cfg.tab,room);
 for(const input of root.querySelectorAll('[data-search],[data-filter],[data-order]'))input.addEventListener(input.matches('[data-search]')?'input':'change',()=>paint(room));
 root.addEventListener('click',e=>handleClick(room,e));
 room.form.addEventListener('submit',e=>{e.preventDefault();save(room);});
 for(const input of room.form.querySelectorAll('[data-photo-gallery],[data-photo-camera]')){
  input.addEventListener('change',()=>{const file=input.files?.[0];if(file)choosePhoto(room,file);input.value='';});
 }
 room.form.querySelector('[data-photo-image]').addEventListener('error',()=>{room.form.querySelector('[data-photo-image]').hidden=true;room.form.querySelector('[data-photo-status]').textContent='Foto seleccionada. Se intentará preparar al publicar.';});
 root.querySelector('[data-action="new"]').disabled=true;
}
function totals(post,member){
 const votes=post.paqui_recommendation_votes||[];
 return {up:votes.filter(v=>v.vote===1).length,down:votes.filter(v=>v.vote===-1).length,mine:votes.find(v=>v.member_id===member)?.vote||0};
}
function author(post){
 const person=post.group_members||{};
 const name=person.display_name||'Paquillo';
 const url=safeUrl(person.avatar_url);
 return '<div class="share-author">'+(url?'<img src="'+esc(url)+'" alt="" loading="lazy" referrerpolicy="no-referrer">':'<span class="share-avatar">'+esc(name[0].toUpperCase())+'</span>')+'<div><strong>'+esc(name)+'</strong><small>'+esc(date(post.created_at))+'</small></div></div>';
}
function article(room,p,expanded){
 const {up,down,mine}=totals(p,room.member);
 const image=safeUrl(p.image_path?p.signedPhotoUrl:p.image_url), link=safeUrl(p.link_url), own=p.author_member_id===room.member;
 const meta=[p.category,room.recipe?(p.minutes?p.minutes+' min':''):(p.platform||''),room.recipe?(p.servings?p.servings+' raciones':''):p.viewing_status].filter(Boolean);
 const body=room.recipe?
  (p.ingredients?'<h4>Ingredientes</h4><p>'+esc(p.ingredients)+'</p>':'')+(p.description?'<h4>Preparación</h4><p>'+esc(p.description)+'</p>':''):
  '<p>'+esc(p.description)+'</p>';
 const reactions=(p.paqui_recommendation_votes||[]).filter(v=>v.vote===1||v.vote===-1);
 const names=v=>reactions.filter(x=>x.vote===v).map(x=>x.group_members?.display_name||'Paquillo').join(', ');
 return `<article class="share-card" data-post="${esc(p.id)}">
 ${image?'<img class="share-image" src="'+esc(image)+'" alt="" loading="lazy" referrerpolicy="no-referrer">':''}
 <div class="share-card-inner"><div class="share-meta">${meta.map(m=>'<span>'+esc(m)+'</span>').join('')}</div>
 <h3>${esc(p.title)}</h3>${author(p)}
 <details ${expanded?'open':''}><summary>${room.recipe?'Ver receta':'Ver recomendación'}</summary><div class="share-detail">${body}${link?'<a class="share-link" href="'+esc(link)+'" target="_blank" rel="noopener noreferrer">'+(room.recipe?'Abrir receta original ↗':'Abrir enlace ↗')+'</a>':''}</div></details>
 <div class="share-actions"><button type="button" data-action="vote" data-vote="1" class="share-vote yes" aria-pressed="${mine===1}" aria-label="Me gusta: ${up}" ${room.mutating||!room.member?'disabled':''}>👍 <span>Me gusta</span> <b>${up}</b></button>
 <button type="button" data-action="vote" data-vote="-1" class="share-vote no" aria-pressed="${mine===-1}" aria-label="No me gusta: ${down}" ${room.mutating||!room.member?'disabled':''}>👎 <span>No me gusta</span> <b>${down}</b></button></div>
 ${reactions.length?'<details class="share-voters"><summary>Ver quién ha votado</summary><p>'+esc(names(1)?'👍 '+names(1):'')+'</p><p>'+esc(names(-1)?'👎 '+names(-1):'')+'</p></details>':''}
 ${own?'<div class="share-own"><button type="button" data-action="edit">Editar</button><button type="button" data-action="delete">Eliminar</button></div>':''}</div></article>`;
}
function paint(room){
 if(room.loading&&!room.rows.length)return;
 const q=normalize(room.root.querySelector('[data-search]').value).trim();
 const category=room.root.querySelector('[data-filter]').value;
 const order=room.root.querySelector('[data-order]').value;
 let rows=room.rows.filter(p=>(!category||p.category===category)&&(order!=='mine'||p.author_member_id===room.member)&&(!q||normalize([p.title,p.category,p.description,p.ingredients,p.platform,p.viewing_status,p.group_members?.display_name].join(' ')).includes(q)));
 if(order==='liked')rows=rows.slice().sort((a,b)=>totals(b,room.member).up-totals(a,room.member).up||totals(a,room.member).down-totals(b,room.member).down||new Date(b.created_at)-new Date(a.created_at));
 const open=new Set([...room.list.querySelectorAll('.share-card > .share-card-inner > details:not(.share-voters)[open]')].map(e=>e.closest('[data-post]').dataset.post));
 room.root.querySelector('[data-count]').textContent=rows.length+' '+(rows.length===1?'publicación':'publicaciones');
 room.list.innerHTML=rows.length?rows.map(p=>article(room,p,open.has(p.id))).join(''):'<div class="share-empty"><span>'+room.cfg.icon+'</span><strong>'+(room.rows.length?'No hay resultados':room.cfg.empty)+'</strong><p>'+(room.rows.length?'Prueba con otros filtros.':'Sé el primero en publicar.')+'</p></div>';
}
function resetForUser(room,uid){
 if(room.uid===uid)return;
 room.epoch++;room.uid=uid;room.member=null;room.rows=[];room.loading=false;room.mutating=false;
 closeForm(room);room.form.querySelector('[type="submit"]').disabled=false;room.root.querySelector('[data-action="cancel"]').disabled=false;room.root.querySelectorAll('.share-photo button').forEach(b=>b.disabled=false);room.root.querySelector('[data-action="new"]').disabled=true;
 room.root.querySelector('[data-count]').textContent='';room.list.innerHTML='<div class="share-empty">Cargando…</div>';
}
async function load(room){
 const ctx=context(),uid=ctx?.currentAuthUser?.id;
 if(!ctx?.client||!uid||ctx.authBootstrapping)return;
 resetForUser(room,uid);
 if(room.loading||room.mutating)return;
 room.loading=true;const epoch=++room.epoch;room.status.textContent='Actualizando…';
 room.root.querySelector('[data-action="refresh"]').disabled=true;
 try{
  const {data:member,error:memberError}=await ctx.client.from('group_members').select('id').eq('auth_user_id',uid).eq('is_active',true).maybeSingle();
  if(memberError)throw memberError;
  if(epoch!==room.epoch||context()?.currentAuthUser?.id!==uid)return;
  room.member=member?.id||null;
  room.root.querySelector('[data-action="new"]').disabled=!room.member;
  if(!room.member){room.rows=[];room.list.innerHTML='<div class="share-empty">Solo los miembros activos pueden acceder a esta sección.</div>';return;}
  const rows=[];
  for(let offset=0;;offset+=100){
   const {data,error}=await ctx.client.from('paqui_recommendations')
    .select('*,group_members:group_members!paqui_recommendations_author_member_id_fkey(display_name,avatar_url),paqui_recommendation_votes:paqui_recommendation_votes!paqui_recommendation_votes_recommendation_id_fkey(member_id,vote,group_members:group_members!paqui_recommendation_votes_member_id_fkey(display_name))')
    .eq('kind',room.cfg.kind).order('created_at',{ascending:false}).order('id',{ascending:false}).range(offset,offset+99);
   if(error)throw error;
   if(epoch!==room.epoch||context()?.currentAuthUser?.id!==uid)return;
   rows.push(...(data||[]));if(!data||data.length<100)break;
  }
  const paths=[...new Set(rows.map(p=>p.image_path).filter(Boolean))];
  const signed=new Map();
  let photoError=false;
  for(let i=0;i<paths.length;i+=100){
   try{
    const {data,error}=await ctx.client.storage.from(PHOTO_BUCKET).createSignedUrls(paths.slice(i,i+100),1800);
    if(error)throw error;
    for(const entry of data||[]){if(entry.signedUrl)signed.set(entry.path,entry.signedUrl);else photoError=true;}
   }catch(err){console.warn('Fotos de recomendaciones:',err);photoError=true;}
   if(epoch!==room.epoch||context()?.currentAuthUser?.id!==uid)return;
  }
  for(const p of rows)p.signedPhotoUrl=signed.get(p.image_path)||'';
  room.rows=rows;room.status.textContent=photoError?'Alguna foto no está disponible. Pulsa ↻ para reintentar.':'';room.loading=false;paint(room);return true;
 }catch(e){
  if(epoch!==room.epoch)return;
  console.warn('Paquillo recomendaciones:',e);
  const code=typeof e?.code==='string'&&/^[A-Z0-9]+$/.test(e.code)?' ('+e.code+')':'';
  room.status.textContent='No se ha podido cargar el listado'+code+'. Pulsa ↻ para reintentar.';
  if(!room.rows.length)room.list.innerHTML='<div class="share-empty">No se han podido cargar las publicaciones.</div>';
  return false;
 }finally{if(epoch===room.epoch){room.loading=false;room.root.querySelector('[data-action="refresh"]').disabled=false;if(room.status.textContent==='Actualizando…')room.status.textContent='';}}
}
function releasePreview(room){
 if(room.photoObjectUrl)URL.revokeObjectURL(room.photoObjectUrl);
 room.photoObjectUrl='';
}
function paintPhoto(room,message='La imagen se optimizará automáticamente al publicarla.'){
 const img=room.form.querySelector('[data-photo-image]'),preview=room.form.querySelector('[data-photo-preview]');
 const original=room.photoOriginal;
 const url=room.photoObjectUrl||(!room.photoRemoved&&original?safeUrl(original.image_path?original.signedPhotoUrl:original.image_url):'');
 const hasPhoto=!!(room.photoFile||(!room.photoRemoved&&original&&(original.image_path||original.image_url)));
 preview.hidden=!hasPhoto;img.hidden=!url;
 if(url)img.src=url;else img.removeAttribute('src');
 room.form.querySelector('[data-photo-status]').textContent=message;
}
function resetPhoto(room,original=null){
 releasePreview(room);room.photoFile=null;room.photoRemoved=false;room.photoOriginal=original;
 paintPhoto(room);
}
function choosePhoto(room,file){
 if(room.mutating)return;
 if((file.type&&!file.type.startsWith('image/'))||file.size>35*1024*1024||!file.size){
  paintPhoto(room,'Selecciona una imagen válida de hasta 35 MB.');return;
 }
 releasePreview(room);room.photoFile=file;room.photoRemoved=false;
 room.photoObjectUrl=URL.createObjectURL(file);
 paintPhoto(room,'Foto seleccionada. Se comprimirá al publicar.');
}
function removePhoto(room){
 if(room.mutating)return;
 releasePreview(room);room.photoFile=null;room.photoRemoved=true;
 paintPhoto(room,'No se adjuntará ninguna foto.');
}
async function preparePhoto(file){
 if(file.size>35*1024*1024)throw new Error('Selecciona una foto de hasta 35 MB.');
 const url=URL.createObjectURL(file);
 try{
  const image=new Image();image.src=url;
  try{await image.decode();}catch{throw new Error('No se puede leer esta imagen. Prueba con una foto JPEG, PNG o WebP.');}
  const canvas=document.createElement('canvas'),ctx=canvas.getContext('2d');
  if(!ctx||!image.naturalWidth||!image.naturalHeight)throw new Error('No se puede preparar esta imagen.');
  for(const [max,quality] of [[1800,.87],[1600,.80],[1200,.75],[900,.68]]){
   const ratio=Math.min(1,max/Math.max(image.naturalWidth,image.naturalHeight));
   canvas.width=Math.max(1,Math.round(image.naturalWidth*ratio));
   canvas.height=Math.max(1,Math.round(image.naturalHeight*ratio));
   ctx.fillStyle='#fff';ctx.fillRect(0,0,canvas.width,canvas.height);ctx.drawImage(image,0,0,canvas.width,canvas.height);
   const blob=await new Promise(resolve=>canvas.toBlob(resolve,'image/jpeg',quality));
   if(blob?.type==='image/jpeg'&&blob.size>0&&blob.size<=PHOTO_MAX)return blob;
  }
  throw new Error('No se ha podido reducir la foto a 2 MB. Prueba con otra.');
 }finally{URL.revokeObjectURL(url);}
}
async function removeStoredPhoto(db,path){
 if(!path)return;
 try{const {error}=await db.storage.from(PHOTO_BUCKET).remove([path]);if(error)throw error;}
 catch(e){console.warn('No se ha podido limpiar la foto antigua:',e);}
}
function openForm(room,post){
 room.editing=post?.id||null;room.form.reset();
 if(post)for(const el of room.form.elements){if(el.name&&el.type!=='file'&&post[el.name]!=null)el.value=post[el.name];}
 resetPhoto(room,post||null);
 room.form.querySelector('[data-form-title]').textContent=post?'Editar '+room.cfg.singular:room.cfg.add;
 room.form.querySelector('[type="submit"]').textContent=post?'Guardar cambios':'Publicar';
 room.formStatus.textContent='';room.form.hidden=false;room.form.scrollIntoView({behavior:'smooth',block:'start'});room.form.elements.title.focus({preventScroll:true});
}
function closeForm(room){room.editing=null;room.form.reset();resetPhoto(room);room.form.hidden=true;room.formStatus.textContent='';}
function begin(room){
 if(room.mutating||room.loading||!room.member||room.uid!==context()?.currentAuthUser?.id)return false;
 room.mutating=true;room.form.querySelector('[type="submit"]').disabled=true;room.root.querySelector('[data-action="new"]').disabled=true;
 room.root.querySelectorAll('.share-card button, [data-action="refresh"],[data-action="cancel"],.share-photo button').forEach(b=>b.disabled=true);
 return true;
}
function end(room,uid){
 if(room.uid!==uid)return false;
 room.mutating=false;room.form.querySelector('[type="submit"]').disabled=false;
 room.root.querySelector('[data-action="new"]').disabled=!room.member;
 room.root.querySelectorAll('.share-card button,[data-action="refresh"],[data-action="cancel"],.share-photo button').forEach(b=>b.disabled=false);return true;
}
async function save(room){
 const values=new FormData(room.form),v=k=>String(values.get(k)||'').trim();
 const payload={title:v('title'),category:v('category'),description:v('description'),ingredients:room.recipe?v('ingredients'):'',minutes:room.recipe&&v('minutes')?Number(v('minutes')):null,servings:room.recipe&&v('servings')?Number(v('servings')):null,platform:room.recipe?'':v('platform'),viewing_status:room.recipe?'':v('viewing_status'),link_url:v('link_url')};
 if(!payload.title||(!payload.description&&(!room.recipe||!payload.link_url))){room.formStatus.textContent='Escribe un título y '+(room.recipe?'la preparación o un enlace.':'el motivo de tu recomendación.');return;}
 if(payload.link_url&&!safeUrl(payload.link_url)){room.formStatus.textContent='Los enlaces deben empezar por https:// o http://.';return;}
 if(!begin(room))return;
 const uid=room.uid,db=context().client,editing=room.editing,member=room.member;
 const file=room.photoFile,oldPath=room.photoOriginal?.image_path||'',removed=room.photoRemoved;
 let success=false,uploadedPath='',committed=false,photoMessage='';
 try{
  if(file){
   room.formStatus.textContent='Preparando foto…';
   let blob;
   try{blob=await preparePhoto(file);}catch(e){photoMessage=e.message;throw e;}
   if(room.uid!==uid||context()?.currentAuthUser?.id!==uid)return;
   const path=uid+'/'+crypto.randomUUID()+'.jpg';
   room.formStatus.textContent='Subiendo foto…';
   const {error}=await db.storage.from(PHOTO_BUCKET).upload(path,blob,{contentType:'image/jpeg',cacheControl:'3600',upsert:false});
   if(error){photoMessage='No se ha podido subir la foto. Comprueba tu conexión e inténtalo otra vez.';throw error;}
   uploadedPath=path;payload.image_path=path;payload.image_url='';
  }else if(removed){payload.image_path=null;payload.image_url='';}
  if(room.uid!==uid||context()?.currentAuthUser?.id!==uid)return;
  room.formStatus.textContent='Guardando publicación…';
  const query=editing?db.from('paqui_recommendations').update({...payload,updated_at:new Date().toISOString()}).eq('id',editing).eq('author_member_id',member):db.from('paqui_recommendations').insert({...payload,kind:room.cfg.kind,author_member_id:member});
  const {error}=await query.select('id').single();if(error)throw error;
  committed=true;
  if(oldPath&&(uploadedPath||removed))await removeStoredPhoto(db,oldPath);
  if(room.uid!==uid)return;
  closeForm(room);room.root.querySelector('[data-search]').value='';room.root.querySelector('[data-filter]').value='';room.root.querySelector('[data-order]').value='recent';success=true;
 }catch(e){if(room.uid===uid){console.warn(e);room.formStatus.textContent=photoMessage||'No se ha podido guardar. Inténtalo otra vez.';}}
 finally{
  if(uploadedPath&&!committed)await removeStoredPhoto(db,uploadedPath);
  if(end(room,uid)&&success){
   const loaded=await load(room);
   if(room.uid===uid){const message=editing?'Cambios guardados.':'Publicación guardada.';room.status.textContent=loaded?message+(room.status.textContent?' '+room.status.textContent:''):message+' No se ha podido actualizar el listado; no hace falta volver a publicarla.';}
  }
 }
}
async function handleClick(room,e){
 const b=e.target.closest('button[data-action]');if(!b)return;
 const action=b.dataset.action,post=room.rows.find(p=>p.id===b.closest('[data-post]')?.dataset.post);
 if(action==='new'){if(!room.mutating)openForm(room,null);return;}
 if(action==='cancel'){if(!room.mutating)closeForm(room);return;}
 if(action==='refresh'){load(room);return;}
 if(action==='pick-photo'||action==='camera-photo'){if(!room.mutating)room.form.querySelector(action==='pick-photo'?'[data-photo-gallery]':'[data-photo-camera]').click();return;}
 if(action==='remove-photo'){removePhoto(room);return;}
 if(!post||!room.member)return;
 if(action==='edit'){if(!room.mutating&&post.author_member_id===room.member)openForm(room,post);return;}
 if(!['vote','delete'].includes(action))return;
 if(action==='delete'&&(post.author_member_id!==room.member||!confirm('¿Eliminar esta publicación y sus votos?')))return;
 if(!begin(room))return;
 const uid=room.uid,db=context().client;let failed=false;
 try{
  if(action==='delete'){
   const {error}=await db.from('paqui_recommendations').delete().eq('id',post.id).eq('author_member_id',room.member).select('id').single();if(error)throw error;
   await removeStoredPhoto(db,post.image_path);
   if(room.editing===post.id)closeForm(room);
  }else{
   const vote=Number(b.dataset.vote),mine=totals(post,room.member).mine,keys={recommendation_id:post.id,member_id:room.member};
   const table=db.from('paqui_recommendation_votes');
   const query=mine===vote?table.delete().match(keys):mine?table.update({vote}).match(keys):table.insert({...keys,vote});
   const {error}=await query;if(error)throw error;
  }
 }catch(e){console.warn(e);failed=true;}
 finally{if(end(room,uid)){await load(room);if(failed)room.status.textContent='No se ha podido completar la acción. Inténtalo otra vez.';}}
}
function activate(tab=location.hash.slice(1)){
 const room=rooms.get(tab);if(room)load(room);
}
window.PaquilloRecommendations={activate};
window.addEventListener('paqui-world-ready',()=>{for(const r of rooms.values())resetForUser(r,context()?.currentAuthUser?.id||null);activate();});
window.addEventListener('focus',()=>activate());
for(const room of rooms.values())room.list.addEventListener('error',e=>{if(e.target instanceof HTMLImageElement){if(e.target.classList.contains('share-image'))e.target.hidden=true;else{const name=e.target.nextElementSibling?.querySelector('strong')?.textContent||'P';const avatar=document.createElement('span');avatar.className='share-avatar';avatar.textContent=name[0].toUpperCase();e.target.replaceWith(avatar);}}},true);
activate();
})();
