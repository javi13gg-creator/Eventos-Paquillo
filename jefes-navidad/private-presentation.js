/* Generic private presentation. All content and permissions are resolved server-side. */
window.NavidadPrivate=(()=>{
'use strict';
const E=(t,x,c)=>{const n=document.createElement(t);if(x!=null)n.textContent=x;if(c)n.className=c;return n};
const ck=r=>{if(r.error)throw Error(r.error.message);return r.data};
const bucket='nav-private-assets';
const read=async(client,room,screen=false)=>{const c=new AbortController(),t=setTimeout(()=>c.abort(),4500);try{return ck(await client.rpc('nav73_read',{p_room:room,p_screen:screen}).abortSignal(c.signal))}finally{clearTimeout(t)}};
const command=(client,room,a)=>client.rpc('nav73_command',{p_room:room,p_action:a}).then(ck);
const valid=(s)=>typeof s==='string'?s:'';
const blank=()=>({intro:'',slides:[''],headline:'',names:'',date:'',time:'',place:'',footer:'',audio:'',video:'',photo:'',photo_full:false});
async function signed(client,path){if(!path)return '';return ck(await client.storage.from(bucket).createSignedUrl(path,1800)).signedUrl}
function button(t,fn,report,c){const b=E('button',t,c);b.type='button';b.onclick=async()=>{if(b.disabled)return;b.disabled=true;try{await fn()}catch(e){report(e.message||String(e))}finally{b.disabled=false}};return b}
function presentation({client,data,preview=false,onClose=()=>{},onActivity=()=>{},getAudio=()=>null,soundEnabled=()=>true}){
 const shell=E('div',null,'nav-presentation');shell.dataset.preview=String(preview);const canvas=E('div',null,'nav-presentation-canvas');shell.append(canvas);document.body.append(shell);
 let dead=false,timeout=null,video=null,audio=null,stage=0,photo='',videoUrl='',audioUrl='';
 const slides=Array.isArray(data.slides)?data.slides.filter(x=>typeof x==='string').slice(0,8):[];
 function later(fn,ms){clearTimeout(timeout);timeout=setTimeout(()=>{if(!dead)fn()},ms)}
 function close(){if(dead)return;dead=true;clearTimeout(timeout);for(const p of [audio,video])if(p){p.pause();p.removeAttribute('src');p.load()}shell.remove();onActivity(false);onClose()}
 function reset(cls){canvas.className='nav-presentation-canvas '+cls;canvas.replaceChildren()}
 function showIntro(){reset('nav-presentation-intro');canvas.append(E('img',null,'nav-presentation-logo'),E('div','¡ATENCIÓN, PAQUILLOS!','nav-presentation-alert-title'),E('p',valid(data.intro)||'Nueva orden de los Jefes'));canvas.querySelector('img').src='jj-logo.svg';
  const ac=getAudio();if(ac?.state==='running'&&soundEnabled()){[523,659,784,1047].forEach((f,i)=>{const o=ac.createOscillator(),g=ac.createGain(),t=ac.currentTime+i*.14;o.type='triangle';o.frequency.value=f;g.gain.setValueAtTime(.001,t);g.gain.exponentialRampToValueAtTime(.18,t+.025);g.gain.exponentialRampToValueAtTime(.001,t+.22);o.connect(g);g.connect(ac.destination);o.start(t);o.stop(t+.24)})}
  later(()=>{startMusic();next()},2100);
 }
 function startMusic(){if(!audioUrl||dead)return;audio=E('audio');audio.src=audioUrl;audio.preload='auto';audio.volume=.85;shell.append(audio);audio.play().catch(()=>{if(dead)return;const b=button('▶ Activar música',async()=>{await audio.play();b.remove()},()=>{},'nav-presentation-audio');shell.append(b)})}
 function next(){if(stage<slides.length){reset('nav-presentation-slide');canvas.append(E('div',slides[stage++],'nav-presentation-line'));later(next,3200);return}if(videoUrl){playVideo();return}if(preview){reset('nav-presentation-slide');canvas.append(E('div','[Espacio reservado para el vídeo]','nav-presentation-line'));later(final,3200);return}final()}
 function playVideo(){
  reset('nav-presentation-video');video=E('video');video.src=videoUrl;video.playsInline=true;video.preload='auto';video.controls=true;video.muted=!!audioUrl;canvas.append(video);
  const skip=button('Saltar vídeo',()=>final(),()=>{},'nav-presentation-skip');canvas.append(skip);
  video.addEventListener('ended',final,{once:true});video.addEventListener('error',final,{once:true});video.play().catch(()=>{if(dead)return;video.controls=true;const tip=E('p','Pulsa ▶ para comenzar el vídeo','nav-presentation-tip');canvas.append(tip);video.addEventListener('playing',()=>tip.remove(),{once:true})});
 }
 function final(){if(dead)return;clearTimeout(timeout);if(video){video.pause();video.removeAttribute('src');video.load();video=null}reset('nav-presentation-final');if(photo&&data.photo_full===true){reset('nav-presentation-full-image');const img=E('img',null,'nav-presentation-poster');img.alt='Imagen final de la presentación';img.addEventListener('error',()=>{photo='';final()},{once:true});img.src=photo;canvas.append(img);return}if(photo){const img=E('img',null,'nav-presentation-photo');img.src=photo;canvas.append(img)}const text=E('div',null,'nav-presentation-final-text');text.append(E('div',valid(data.headline),'nav-presentation-headline'),E('div',valid(data.names),'nav-presentation-names'),E('div',valid(data.date),'nav-presentation-date'));if(data.time)text.append(E('div',valid(data.time),'nav-presentation-time'));if(data.place)text.append(E('div',valid(data.place),'nav-presentation-place'));if(data.footer)text.append(E('p',valid(data.footer),'nav-presentation-footer'));canvas.append(text)}
 if(preview)shell.append(button('✕ Cerrar vista previa',close,()=>{},'nav-presentation-exit'));
 onActivity(true);reset('nav-presentation-slide');canvas.append(E('p','Preparando presentación…'));
 Promise.all([signed(client,data.audio),signed(client,data.video),signed(client,data.photo)]).then(([a,v,p])=>{if(dead)return;audioUrl=a;videoUrl=v;photo=p;showIntro()}).catch(e=>{if(dead)return;reset('nav-presentation-slide');canvas.append(E('p','No se pudieron cargar los recursos. '+e.message));if(preview)shell.append(button('Cerrar',close,()=>{}))});
 return {close};
}
function host({client,room,user,parent,notify,getState=()=>null,phase6=false}){
 const root=E('section',null,'central-item nav-private-host');parent.append(root);
 let current=blank(),view=null,loaded=false,busy=false,dirty=false,stopped=false,polling=false,roundActive=false;
 const status=E('p','Cargando…','muted'),note=E('p','','central-note');note.hidden=true;const form=E('div',null,'stack');
 const report=t=>{note.hidden=!t;note.textContent=t};root.append(E('h3','🔒 Presentación privada'),E('p','Solo tu cuenta puede consultar, editar y lanzar este contenido. La TV debe usar tu sesión.','muted'),status,note);
 const fields={};
 for(const [key,label] of [['intro','Texto de la alerta inicial'],['slides','Escenas rápidas (una línea por escena · 3,2 s)'],['headline','Titular final'],['names','Nombres / subtítulo'],['date','Fecha'],['time','Hora'],['place','Lugar'],['footer','Mensaje final']]){
  const el=E(key==='slides'?'textarea':'input');if(key!=='slides')el.type='text';el.maxLength=key==='slides'?1760:220;el.oninput=()=>dirty=true;fields[key]=el;const l=E('label',label);l.append(el);form.append(l);
 }
 const fileFields={};const fullPhoto=E('input');fullPhoto.type='checkbox';fullPhoto.style.width='auto';fullPhoto.onchange=()=>dirty=true;const fullLabel=E('label','Usar imagen final a pantalla completa (sin texto superpuesto)');fullLabel.style.display='flex';fullLabel.style.alignItems='center';fullLabel.prepend(fullPhoto);
 for(const [key,label,accept] of [['audio','Música (archivo de audio)','audio/mpeg,audio/mp4,audio/wav'],['video','Minivídeo','video/mp4,video/webm'],['photo','Imagen o cartel final (opcional)','image/jpeg,image/png,image/webp']]){
  const box=E('div',null,'central-item'),info=E('p','Pendiente','muted'),input=E('input');input.type='file';input.accept=accept;input.onchange=()=>dirty=true;
  const remove=button('Quitar archivo de la presentación',()=>{current[key]='';input.value='';info.textContent='Pendiente';dirty=true},report);
  box.append(E('strong',label),info,input);if(key==='photo'){box.append(fullLabel);input.addEventListener('change',()=>{if(input.files[0]){fullPhoto.checked=true;dirty=true}})}box.append(remove);form.append(box);fileFields[key]={input,info};
 }
 function fill(data){current={...blank(),...data};fullPhoto.checked=current.photo_full===true;for(const [k,el] of Object.entries(fields))el.value=k==='slides'?(current.slides||[]).join('\n'):valid(current[k]);for(const [k,f] of Object.entries(fileFields)){f.info.textContent=current[k]?'Archivo privado guardado':'Pendiente';f.input.value=''}dirty=false}
 async function upload(key,file){if(!file)return current[key]||'';if(file.size>50*1024*1024)throw Error('Máximo 50 MB por archivo (o el límite de tu proyecto)');const ext={'audio/mpeg':'mp3','audio/mp4':'m4a','audio/wav':'wav','audio/x-wav':'wav','video/mp4':'mp4','video/webm':'webm','image/jpeg':'jpg','image/png':'png','image/webp':'webp'}[file.type];if(!ext)throw Error('Formato de archivo no admitido');const path=user.id+'/'+crypto.randomUUID()+'.'+ext;ck(await client.storage.from(bucket).upload(path,file,{contentType:file.type,upsert:false}));return path}
 async function save(){
  if(!loaded||busy)throw Error('Espera a que termine la operación');busy=true;try{
   const next={...current,photo_full:fullPhoto.checked};for(const [k,el] of Object.entries(fields))next[k]=k==='slides'?el.value.split('\n').map(x=>x.trim()).filter(Boolean):el.value.trim();
   if(next.slides.length<1||next.slides.length>8||next.slides.some(x=>x.length>220))throw Error('Usa de una a ocho escenas de máximo 220 caracteres.');
   for(const [k,f] of Object.entries(fileFields))next[k]=await upload(k,f.input.files[0]);
   ck(await client.rpc('nav73_save',{p_data:next}));fill(next);report('✓ Guardado de forma privada');
  }finally{busy=false}
 }
 const saveButton=button('Guardar presentación privada',save,report,'primary');
 const preview=button('👁 Vista previa SOLO en este dispositivo',async()=>{if(dirty)await save();view?.close();view=presentation({client,data:current,preview:true})},report);
 const launch=button('▶ Lanzar a TV de esta sala',async()=>{if(roundActive||getState()?.phase==='open')throw Error('Finaliza primero la prueba activa desde Control rápido.');if(dirty)await save();if(!confirm(room==='live'?'¿Lanzar ahora en la televisión de la sesión real?':'¿Lanzar en la televisión de ENSAYO?'))return;await command(client,room,'play');report('✓ Lanzamiento enviado a tu televisión');await poll()},report,'primary');
 const stop=button('⏹ Retirar de TV',async()=>{await command(client,room,'stop');report('✓ Retirada solicitada');await poll()},report,'danger');
 const finishLink=E('button','↓ Ir a finalizar la prueba activa');finishLink.type='button';finishLink.hidden=true;finishLink.onclick=()=>parent.querySelector('.jj-quick-home')?.scrollIntoView({behavior:'smooth',block:'start'});const editor=E('details',null,'central-fold');editor.append(E('summary','✎ Editar textos y archivos privados'),form,saveButton);root.append(preview,launch,finishLink,stop,editor);
 form.hidden=true;for(const b of [saveButton,preview,launch,stop])b.disabled=true;
 async function poll(){if(stopped||polling||!root.isConnected)return;polling=true;try{const d=await read(client,room);if(!d){view?.close();root.remove();stopped=true;return}if(!loaded){fill(d.draft||blank());loaded=true;form.hidden=false;saveButton.disabled=false;preview.disabled=false}const fresh=d.tv_seen&&Date.now()-Date.parse(d.tv_seen)<10000;let official=false;if(phase6){const result=await client.from('nav6_session').select('status').eq('room',room).maybeSingle();if(result.error)throw result.error;official=result.data?.status==='playing'}roundActive=getState()?.phase==='open'||official;status.textContent=(fresh?'🟢 TV de tu cuenta conectada':'⚠️ Abre la TV de esta sala con tu cuenta')+' · '+(d.token?'Presentación lanzada':'Sin publicar')+' · '+(room==='live'?'SESIÓN REAL':'ENSAYO')+(roundActive?' · ⚠️ Finaliza primero la prueba activa':'');launch.disabled=!fresh||busy||roundActive;finishLink.hidden=!roundActive;stop.disabled=!d.token}catch(e){status.textContent='No se pudo consultar la presentación: '+e.message;launch.disabled=true}finally{polling=false}}
 const timer=setInterval(()=>{if(!root.isConnected){root.dispatchEvent(new Event('nav-private-dispose'));return}poll()},2000);const authSub=client.auth.onAuthStateChange((event,session)=>{if(event==='SIGNED_OUT'||(session?.user&&session.user.id!==user.id)){stopped=true;view?.close();root.remove();clearInterval(timer)}});root.addEventListener('nav-private-dispose',()=>{stopped=true;view?.close();clearInterval(timer);authSub.data.subscription.unsubscribe()},{once:true});poll();
}
function tv({client,room,user,onActivity,getAudio,soundEnabled}){
 let token=null,view=null,busy=false,revoked=false,last=Date.now();
 async function poll(){if(busy||revoked)return;busy=true;try{const d=await read(client,room,true);if(revoked)return;last=Date.now();if(!d||!d.token){view?.close();view=null;token=null;return}if(d.token!==token){view?.close();token=d.token;view=presentation({client,data:d.data||blank(),onActivity,getAudio,soundEnabled})}}catch(_){if(Date.now()-last>10000){view?.close();view=null;token=null}}finally{busy=false}}
 setInterval(poll,1200);setInterval(()=>{if(view&&Date.now()-last>10000){view.close();view=null;token=null}},1000);client.auth.onAuthStateChange((event,session)=>{if(event==='SIGNED_OUT'||(session?.user&&session.user.id!==user.id)){revoked=true;view?.close();view=null;token=null}});poll();return {poll};
}
return {host,tv};
})();