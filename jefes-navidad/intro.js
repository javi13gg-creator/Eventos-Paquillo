/* Intro de JJ: ajustes y lanzamiento, solo para Jefes. */
window.NavidadIntro=(()=>{
'use strict';
const kinds={video:{'video/mp4':'mp4','video/webm':'webm'},photo:{'image/jpeg':'jpg','image/png':'png','image/webp':'webp'}};
const limit=25*1024*1024;
const el=(tag,label,cls)=>{const n=document.createElement(tag);if(label)n.textContent=label;if(cls)n.className=cls;return n};
const ck=r=>{if(r.error)throw Error(r.error.message);return r.data};
function mount({client,room,parent,notify,getState}){
 const root=el('section','','central-item jj-intro-host');parent.append(root);
 const status=el('p','Cargando configuración…','muted'),note=el('p','','central-note');
 const form=el('details','','central-fold');
 form.append(el('summary','Configurar vídeo y foto final'));
 const fields={};let data=null,busy=false;
 for(const [key,title] of [['video','Vídeo de intro'],['photo','Foto fija al terminar']]){
  const label=el('label',title),input=el('input');input.type='file';input.accept=Object.keys(kinds[key]).join(',');label.append(input);form.append(label);fields[key]=input;
 }
 form.append(el('p','Archivos privados. Usa MP4 o WebM y una imagen JPG, PNG o WebP. Máximo 25 MiB por archivo.','muted'));
 const report=t=>{note.textContent=t;notify?.(t)};
 const launch=button('▶ Lanzar intro',async()=>{if(getState()?.phase==='open')throw Error('Finaliza primero la prueba activa.');ck(await client.rpc('nav_intro_command',{p_room:room,p_action:'play'}));report('✓ Intro enviada a la TV');},'primary');
 const stop=button('Retirar intro de la TV',async()=>{ck(await client.rpc('nav_intro_command',{p_room:room,p_action:'stop'}));report('✓ Retirada solicitada');});
 const save=button('Guardar vídeo y foto',async()=>{
  const files=Object.fromEntries(Object.entries(fields).map(([k,input])=>[k,input.files[0]]));
  for(const [k,f] of Object.entries(files)){
   if(!f&&!data?.[k])throw Error('Selecciona el vídeo y la foto final.');
   if(f&&(!kinds[k][f.type]||!f.size||f.size>limit))throw Error('Formato no admitido o archivo de más de 25 MiB.');
  }
  if(!files.video&&!files.photo)return report('No has seleccionado archivos nuevos.');
  const args={};
  for(const [k,f] of Object.entries(files))if(f){
   const path='intro/'+crypto.randomUUID()+'.'+kinds[k][f.type];
   ck(await client.storage.from('navidad-media').upload(path,f,{contentType:f.type,upsert:false}));
   args['p_'+k]=path;
  }
  data=ck(await client.rpc('nav_intro_configure',args));
  for(const input of Object.values(fields))input.value='';
  form.open=false;report('✓ Vídeo y foto guardados');
 },'primary');
 function button(label,fn,cls){const b=el('button',label,cls);b.type='button';b.onclick=async()=>{if(busy)return;busy=true;paint();try{await fn()}catch(e){report(e.message)}finally{busy=false;paint()}};return b;}
 function paint(){
  const ready=!!data?.video&&!!data?.photo,open=getState()?.phase==='open';
  launch.disabled=!ready||busy||open;stop.disabled=!data||busy;save.disabled=!data||busy;
  if(data)status.textContent=busy?'Aplicando…':ready?(open?'Intro lista. Finaliza la prueba activa para lanzarla.':'Vídeo y foto listos para proyectar.'):'Sube el vídeo y la foto para habilitar el lanzamiento.';
 }
 form.append(save);root.append(el('h3','🎬 Intro de Los Jefes'),status,launch,stop,form,note);paint();
 client.rpc('nav_intro_configure').then(r=>{if(!root.isConnected)return;data=ck(r)||{};if(!data.video||!data.photo)form.open=true;paint()}).catch(e=>{status.textContent='No se pudo consultar la intro: '+e.message});
 const timer=setInterval(()=>{if(!root.isConnected){clearInterval(timer);return}paint()},1000);
}
return {mount};
})();