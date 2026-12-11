/* Galería privada de felicitaciones · Paquillo Events */
(()=>{
'use strict';
const panel=document.getElementById('p-christmas');
if(!panel)return;
const bucket='paquillo-christmas',table='paqui_christmas',size=12;
const yearNow=Number(new Intl.DateTimeFormat('es-ES',{year:'numeric',timeZone:'Europe/Madrid'}).format(new Date()));
const style=document.createElement('style');
style.textContent=`
#p-christmas .christmas-hero,#paquiChristmasHome{background:linear-gradient(130deg,#103c32,#215846 65%,#843b42);color:#fff7e2;border:1px solid #d6b66e;border-radius:20px;padding:1.15rem;margin:1rem 0;box-shadow:0 6px 20px #0002}
#p-christmas .christmas-hero h2,#paquiChristmasHome h2{color:#ffe3a3;margin:.35rem 0;font-size:clamp(1.35rem,4vw,2rem)}
#p-christmas .christmas-hero p,#paquiChristmasHome p{margin:.5rem 0;line-height:1.45}
#paquiChristmasHome button,#p-christmas .christmas-primary{background:#ffdf91;color:#302316;border:0;border-radius:12px;padding:.7rem 1rem;font-weight:850;cursor:pointer}
#p-christmas .christmas-form,#p-christmas .christmas-toolbar{display:grid;gap:.7rem;margin:1rem 0;padding:1rem;border:1px solid var(--ln,#ddd);border-radius:16px;background:var(--card,#fff)}
#p-christmas label{display:grid;gap:.35rem;font-weight:700}
#p-christmas input,#p-christmas textarea,#p-christmas select{max-width:100%;width:100%;box-sizing:border-box;font:inherit}
#p-christmas .christmas-toolbar{display:flex;flex-wrap:wrap;justify-content:space-between;align-items:end}
#p-christmas .christmas-toolbar label{min-width:110px}
#p-christmas .christmas-grid{display:grid;grid-template-columns:repeat(auto-fit,minmax(min(100%,240px),1fr));gap:1rem}
#p-christmas .christmas-card{overflow:hidden;border:1px solid var(--ln,#ddd);border-radius:16px;background:var(--card,#fff);box-shadow:0 3px 12px #0001}
#p-christmas .christmas-picture{display:block;width:100%;border:0;padding:0;background:#16382d;cursor:zoom-in;aspect-ratio:4/3;overflow:hidden}
#p-christmas .christmas-picture img{width:100%;height:100%;object-fit:contain;display:block}
#p-christmas .christmas-card-body{padding:.8rem;overflow-wrap:anywhere}
#p-christmas .christmas-card-body p{white-space:pre-wrap;margin:.5rem 0}
#p-christmas .christmas-card-body small{display:block;opacity:.8}
#p-christmas .christmas-actions{display:flex;flex-wrap:wrap;gap:.45rem;margin-top:.7rem}
#p-christmas .christmas-actions button,#p-christmas .christmas-actions a{font-size:.85rem}
#p-christmas dialog{padding:1rem;max-width:min(95vw,1000px);max-height:92dvh;border:0;border-radius:16px;background:#102e26;color:white;text-align:center}
#p-christmas dialog::backdrop{background:#000c}
#p-christmas dialog img{display:block;max-width:100%;max-height:75dvh;margin:.7rem auto;object-fit:contain}
#p-christmas [hidden]{display:none!important}
`;
document.head.append(style);
panel.innerHTML=`
<header class="christmas-hero"><small>🎄 NAVIDAD PAQUILLERA</small><h2>Christmas de los Paquillos</h2><p>¡Felices fiestas, familia! Comparte tu postal navideña y guarda las felicitaciones de todos para el recuerdo.</p></header>
<form class="christmas-form" id="christmasForm">
<h3>📸 Sube tu christmas</h3>
<label>Imagen <input type="file" id="christmasFile" accept="image/jpeg,image/png,image/webp,image/heic,image/heif" required></label>
<label>Dedicatoria (opcional)<textarea id="christmasCaption" rows="2" maxlength="300" placeholder="¡Felices fiestas, Paquillos!"></textarea></label>
<small>La foto se optimiza antes de subirla. Solo los miembros del grupo pueden acceder.</small>
<button class="christmas-primary" type="submit">🎁 Publicar felicitación</button>
<p id="christmasUploadStatus" role="status" aria-live="polite"></p>
</form>
<div class="christmas-toolbar"><label>Navidad de <select id="christmasYear"></select></label><button class="btn secondary" type="button" id="christmasRefresh">↻ Actualizar</button></div>
<p id="christmasStatus" role="status" aria-live="polite"></p>
<div class="christmas-grid" id="christmasGrid"></div>
<button class="btn secondary" type="button" id="christmasMore" hidden style="margin:1rem auto">Ver más felicitaciones</button>
<dialog id="christmasDialog"><button class="btn secondary" type="button" id="christmasClose">✕ Cerrar</button><img id="christmasFull" alt="Felicitación navideña ampliada"></dialog>`;
const $=id=>document.getElementById(id);
const form=$('christmasForm'),grid=$('christmasGrid'),status=$('christmasStatus'),uploadStatus=$('christmasUploadStatus'),year=$('christmasYear'),more=$('christmasMore'),dialog=$('christmasDialog');
for(let y=yearNow;y>=2026;y--){const o=document.createElement('option');o.value=y;o.textContent=y;year.append(o);}
let offset=0, generation=0, urls=[],busy=false;
const context=()=>window.PaquilloWorldContext?.()||{};
function clearImages(){if(dialog.open)dialog.close();$('christmasFull').removeAttribute('src');urls.forEach(URL.revokeObjectURL);urls=[];grid.replaceChildren();}
function button(label,fn){const b=document.createElement('button');b.type='button';b.className='btn secondary';b.textContent=label;b.onclick=fn;return b;}
function errorMessage(e){return e?.message||String(e);}
async function show(reset=true){
 if(panel.hidden)return;
 const {client,currentAuthUser:user,authBootstrapping}=context();
 if(!client||!user||authBootstrapping){status.textContent='Inicia sesión para ver las felicitaciones.';return;}
 const token=++generation;
 if(reset){offset=0;clearImages();}
 more.hidden=true;status.textContent='Cargando felicitaciones…';
 try{
 const [posts,members,profile]=await Promise.all([
 client.from(table).select('id,user_id,image_path,caption,created_at').eq('year',Number(year.value)).order('created_at',{ascending:false}).order('id',{ascending:false}).range(offset,offset+size-1),
 client.from('group_members').select('auth_user_id,display_name'),
 client.from('user_profiles').select('role').eq('user_id',user.id).maybeSingle()
 ]);
 if(posts.error)throw posts.error;
 if(token!==generation||panel.hidden)return;
 const names=new Map((members.data||[]).map(m=>[m.auth_user_id,m.display_name]));
 const admin=profile.data?.role==='admin';
 const rows=posts.data||[];
 offset+=rows.length;
 status.textContent=offset?offset+(offset===1?' felicitación':' felicitaciones')+' · '+year.value:'Todavía no hay christmas de este año. ¡Sé el primero!';
 await Promise.all(rows.map(async row=>{
 const card=document.createElement('article');card.className='christmas-card';
 const picture=button('Cargando imagen…',()=>{});picture.className='christmas-picture';picture.disabled=true;
 const body=document.createElement('div');body.className='christmas-card-body';
 const author=document.createElement('strong');author.textContent=names.get(row.user_id)||'Paquillo';
 const date=document.createElement('small');date.textContent=new Date(row.created_at).toLocaleDateString('es-ES',{day:'numeric',month:'long',year:'numeric'});
 body.append(author,date);
 if(row.caption){const p=document.createElement('p');p.textContent=row.caption;body.append(p);}
 const actions=document.createElement('div');actions.className='christmas-actions';body.append(actions);
 card.append(picture,body);grid.append(card);
 if(row.user_id===user.id||admin)actions.append(button('🗑 Eliminar',async()=>{
 if(!confirm('¿Eliminar esta felicitación?'))return;
 const del=await client.storage.from(bucket).remove([row.image_path]);
 if(del.error){alert('No se pudo eliminar la imagen: '+errorMessage(del.error));return;}
 const res=await client.from(table).delete().eq('id',row.id).select('id');
 if(res.error||!res.data?.length){alert('No se pudo quitar la publicación. Vuelve a intentarlo.');return;}
 show();
 }));
 try{
 const result=await client.storage.from(bucket).download(row.image_path);
 if(result.error)throw result.error;
 if(token!==generation||panel.hidden)return;
 const url=URL.createObjectURL(result.data);urls.push(url);
 const img=document.createElement('img');img.src=url;img.alt='Christmas de '+author.textContent;img.decoding='async';picture.replaceChildren(img);picture.disabled=false;
 picture.onclick=()=>{$('christmasFull').src=url;if(dialog.showModal)dialog.showModal();else dialog.setAttribute('open','');};
 const link=document.createElement('a');link.className='btn secondary';link.href=url;link.download='christmas-'+row.id+'.jpg';link.textContent='⬇ Descargar';actions.prepend(link);
 }catch(e){if(token===generation)picture.textContent='Imagen no disponible';}
 }));
 if(token===generation&&!panel.hidden)more.hidden=rows.length<size;
 }catch(e){if(token===generation)status.textContent='No se pudo cargar la galería: '+errorMessage(e);}
}
async function optimize(file){
 if(file.size>35*1024*1024)throw new Error('Elige una imagen de menos de 35 MB.');
 const url=URL.createObjectURL(file);
 try{
 const img=new Image();img.src=url;await img.decode();
 const canvas=document.createElement('canvas'),ctx=canvas.getContext('2d');
 if(!ctx||!img.naturalWidth||!img.naturalHeight)throw new Error('Imagen no válida.');
 for(const [max,quality] of [[1800,.88],[1600,.80],[1200,.75],[900,.70]]){
 const ratio=Math.min(1,max/Math.max(img.naturalWidth,img.naturalHeight));
 canvas.width=Math.max(1,Math.round(img.naturalWidth*ratio));canvas.height=Math.max(1,Math.round(img.naturalHeight*ratio));
 ctx.fillStyle='#fff';ctx.fillRect(0,0,canvas.width,canvas.height);ctx.drawImage(img,0,0,canvas.width,canvas.height);
 const blob=await new Promise(resolve=>canvas.toBlob(resolve,'image/jpeg',quality));
 if(blob&&blob.size<=2*1024*1024)return blob;
 }
 throw new Error('La imagen sigue siendo demasiado grande.');
 }finally{URL.revokeObjectURL(url);}
}
form.addEventListener('submit',async e=>{
 e.preventDefault();if(busy)return;
 const {client,currentAuthUser:user,authBootstrapping}=context();
 if(!client||!user||authBootstrapping){uploadStatus.textContent='Inicia sesión antes de publicar.';return;}
 const file=$('christmasFile').files[0];if(!file)return;
 busy=true;const submit=form.querySelector('button[type=submit]');submit.disabled=true;
 let path='',uploaded=false,published=false;
 try{
 uploadStatus.textContent='Preparando imagen…';
 let blob;try{blob=await optimize(file);}catch(err){throw new Error('No se pudo preparar la imagen. Prueba con JPG, PNG o WebP. '+errorMessage(err));}
 path=user.id+'/'+crypto.randomUUID()+'.jpg';
 uploadStatus.textContent='Subiendo felicitación…';
 const up=await client.storage.from(bucket).upload(path,blob,{contentType:'image/jpeg',upsert:false});if(up.error)throw up.error;uploaded=true;
 const res=await client.from(table).insert({image_path:path,caption:$('christmasCaption').value.trim()});if(res.error)throw res.error;published=true;
 form.reset();year.value=String(yearNow);uploadStatus.textContent='🎉 ¡Felicitación publicada!';await show();
 }catch(err){
 if(uploaded&&!published)await client.storage.from(bucket).remove([path]).catch(()=>{});
 uploadStatus.textContent='No se pudo publicar: '+errorMessage(err);
 }finally{busy=false;submit.disabled=false;}
});
$('christmasClose').onclick=()=>{if(dialog.close)dialog.close();else dialog.removeAttribute('open');};
dialog.addEventListener('click',e=>{if(e.target===dialog)dialog.close();});
year.onchange=()=>show();$('christmasRefresh').onclick=()=>show();more.onclick=()=>show(false);
$('paquiChristmasHomeButton')?.addEventListener('click',()=>document.querySelector('#tabs [data-t="christmas"]')?.click());
window.PaquilloChristmas={refresh:()=>show()};
window.addEventListener('paqui-world-ready',()=>{if(!panel.hidden)show();});
if(!panel.hidden)show();
})();
