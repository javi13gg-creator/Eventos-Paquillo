/* Intro de JJ: ajustes y lanzamiento, solo para Jefes. */
window.NavidadIntro=(()=>{
'use strict';
const kinds={video:{'video/mp4':'mp4','video/webm':'webm'},photo:{'image/jpeg':'jpg','image/png':'png','image/webp':'webp'}};
const limit=25*1024*1024;
const el=(tag,label,cls)=>{const n=document.createElement(tag);if(label)n.textContent=label;if(cls)n.className=cls;return n};
const ck=r=>{if(r.error)throw Error(r.error.message);return r.data};
function mount({client,room,parent,notify}){
 const root=el('section','','central-item jj-intro-host');parent.append(root);
 const status=el('p','Cargando configuración…','muted'),note=el('p','','central-note');
 const form=el('form','','stack');form.addEventListener('submit',e=>e.preventDefault());
 note.setAttribute('role','status');
 const fields={};let data=null,busy=false;
 for(const [key,title] of [['video','Vídeo de intro'],['photo','Foto fija al terminar']]){
  const label=el('label',title),input=el('input');input.type='file';input.accept=Object.keys(kinds[key]).join(',');label.append(input);form.append(label);fields[key]=input;
 }
 form.append(el('p','Archivos privados. Usa MP4 o WebM y una imagen JPG, PNG o WebP. Máximo 25 MiB por archivo.','muted'));
 const report=t=>{note.textContent=t;notify?.(t)};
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
  form.dataset.dirty='0';
  report('✓ Vídeo y foto guardados');
 },'primary');
 function button(label,fn,cls){const b=el('button',label,cls);b.type='button';b.onclick=async()=>{if(busy)return;busy=true;paint();try{await fn()}catch(e){report(e.message)}finally{busy=false;paint()}};return b;}
 function paint(){
  const ready=!!data?.video&&!!data?.photo;
  save.disabled=!data||busy;
  for(const input of Object.values(fields))input.disabled=!data||busy;
  if(data)status.textContent=busy?'Aplicando…':ready?'Vídeo y cartel final listos. Puedes lanzar la intro desde Mando.':'Sube el vídeo y el cartel final para habilitar el lanzamiento.';
 }
 form.append(save);root.append(el('h3','🎬 Archivos de la intro'),status,form,note);paint();
 client.rpc('nav_intro_configure').then(r=>{if(!root.isConnected)return;data=ck(r)||{};paint()}).catch(e=>{status.textContent='No se pudo consultar la intro: '+e.message});
}
return {mount};
})();