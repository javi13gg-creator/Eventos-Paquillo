/* Generic private presentation. All content and permissions are resolved server-side. */
window.NavidadPrivate=(()=>{
'use strict';
const E=(t,x,c)=>{const n=document.createElement(t);if(x!=null)n.textContent=x;if(c)n.className=c;return n};
const ck=r=>{if(r.error)throw Error(r.error.message);return r.data};
const bucket='nav-private-assets';
const read=async(client,room,screen=false)=>{const c=new AbortController(),t=setTimeout(()=>c.abort(),4500);try{return ck(await client.rpc('nav73_read',{p_room:room,p_screen:screen}).abortSignal(c.signal))}finally{clearTimeout(t)}};
const command=(client,room,a)=>client.rpc('nav73_command',{p_room:room,p_action:a}).then(ck);
const valid=(s)=>typeof s==='string'?s:'';
const blank=()=>({intro:'',slides:[''],headline:'',names:'',date:'',time:'',place:'',footer:'',audio:'',video:'',photo:''});
async function signed(client,path){if(!path)return '';return ck(await client.storage.from(bucket).createSignedUrl(path,1800)).signedUrl}
function button(t,fn,report,c){const b=E('button',t,c);b.type='button';b.onclick=async()=>{if(b.disabled)return;b.disabled=true;try{await fn()}catch(e){report(e.message||String(e))}finally{b.disabled=false}};return b}
function presentation({client,data,preview=false,onClose=()=>{},onFinished=()=>{},onActivity=()=>{},getAudio=()=>null,soundEnabled=()=>true,alertAudio=null}){
 const shell=E('div',null,'nav-presentation');shell.dataset.preview=String(preview);const canvas=E('div',null,'nav-presentation-canvas');shell.append(canvas);document.body.append(shell);
 let dead=false,timeout=null,audio=null,stage=0,photo='',audioUrl='',fitStory=null,musicEnded=false,finalShown=false;
 const resizeStory=()=>fitStory?.();window.addEventListener('resize',resizeStory);
 const slides=Array.isArray(data.slides)?data.slides.filter(x=>typeof x==='string').slice(0,8):[];
 function later(fn,ms){clearTimeout(timeout);timeout=setTimeout(()=>{if(!dead)fn()},ms)}
 function close(){if(dead)return;dead=true;clearTimeout(timeout);window.removeEventListener('resize',resizeStory);fitStory=null;alertAudio?.stop();for(const p of [audio])if(p){p.pause();p.removeAttribute('src');p.load()}shell.remove();onActivity(false);onClose()}
 function reset(cls){fitStory=null;canvas.removeAttribute('style');canvas.className='nav-presentation-canvas '+cls;canvas.replaceChildren()}
 function showIntro(){reset('nav-presentation-intro');canvas.append(E('img',null,'nav-presentation-logo'),E('div','¡ATENCIÓN, PAQUILLOS!','nav-presentation-alert-title'),E('p',valid(data.intro)||'Nueva orden de los Jefes'));const logo=canvas.querySelector('img');logo.src='jj-logo.svg';logo.width=112;logo.height=112;Object.assign(logo.style,{width:'min(18vw,21vh,200px)',height:'min(18vw,21vh,200px)',objectFit:'contain',maxWidth:'100%',flexShrink:'0'});
  const fallback=()=>{const ac=getAudio();if(ac?.state==='running'&&soundEnabled()){ [523,659,784,1047].forEach((f,i)=>{const o=ac.createOscillator(),g=ac.createGain(),t=ac.currentTime+i*.14;o.type='triangle';o.frequency.value=f;g.gain.setValueAtTime(.001,t);g.gain.exponentialRampToValueAtTime(.18,t+.025);g.gain.exponentialRampToValueAtTime(.001,t+.22);o.connect(g);g.connect(ac.destination);o.start(t);o.stop(t+.24)})}};
  const ms=alertAudio?alertAudio.play({enabled:soundEnabled(),fallback}):(fallback(),window.NavidadAlert?.defaultMs||7776);
  later(()=>{startMusic();next()},ms);
 }
 function finishPresentation(){if(dead)return;close();onFinished()}
 function startMusic(){if(!audioUrl||dead)return;audio=E('audio');audio.addEventListener('ended',()=>{if(dead)return;musicEnded=true;if(finalShown)finishPresentation()},{once:true});audio.src=audioUrl;audio.preload='auto';audio.volume=.85;shell.append(audio);audio.play().catch(()=>{if(dead)return;const b=button('▶ Activar música',async()=>{await audio.play();b.remove()},()=>{},'nav-presentation-audio');shell.append(b)})}
 function next(){
  if(stage>=slides.length){final();return}
  reset('nav-presentation-slide nav-presentation-story');
  const index=stage++,card=E('div',null,'nav-slide-card');
  canvas.dataset.story=index===0?'opening':'reveal';
  // Explicit viewport geometry keeps an SVG without intrinsic dimensions from expanding.
  Object.assign(canvas.style,{display:'grid',gridTemplateColumns:'minmax(0,1fr)',gridTemplateRows:'minmax(0,1fr)',placeItems:'stretch',placeContent:'stretch',padding:'6vh 7vw',gap:'0'});
  Object.assign(card.style,{display:'grid',gridTemplateRows:'auto minmax(0,1fr) auto',gridTemplateColumns:'minmax(0,1fr)',alignContent:'stretch',justifyItems:'stretch',width:'100%',height:'100%',maxWidth:'none',minHeight:'0',gap:'clamp(8px,2vh,28px)'});
  const header=E('div',null,'nav-story-header');
  Object.assign(header.style,{display:'flex',justifyContent:'center',alignItems:'center',gap:'clamp(10px,1.5vw,25px)'});
  const mark=E('img',null,'nav-slide-mark');mark.src='jj-logo.svg';mark.alt='';mark.width=64;mark.height=64;
  Object.assign(mark.style,{width:'clamp(32px,6vh,72px)',height:'clamp(32px,6vh,72px)',maxWidth:'72px',maxHeight:'72px',objectFit:'contain',flex:'0 0 auto',display:'block',aspectRatio:'1 / 1'});
  const top=E('div',null,'nav-slide-kicker');top.textContent='✦  Atención, Paquillos  ✦';header.append(mark,top);
  const slot=E('div',null,'nav-story-text-slot');
  Object.assign(slot.style,{display:'flex',alignItems:'center',justifyContent:'center',minHeight:'0',minWidth:'0',width:'100%',overflow:'hidden'});
  const line=E('div',slides[index],'nav-presentation-line');
  Object.assign(line.style,{width:'100%',maxWidth:'100%',padding:'0',fontFamily:'Georgia,serif',fontWeight:'600',lineHeight:'1.15',letterSpacing:'-.025em',color:'#fff1d2',textAlign:'center',whiteSpace:'normal',overflowWrap:'anywhere',textShadow:'0 3px 20px #0007',animation:'none'});
  slot.append(line);
  const foot=E('div',null,'nav-story-footer'),ornament=E('div',null,'nav-slide-ornament');ornament.append(E('span','◆'));
  const dots=E('div',null,'nav-slide-progress');dots.setAttribute('aria-hidden','true');
  for(let i=0;i<slides.length;i++){const dot=E('span');dot.className=i===index?'current':i<index?'past':'';dots.append(dot)}
  foot.append(ornament,dots);card.append(header,slot,foot);
  const corners=E('div',null,'nav-slide-corners');corners.setAttribute('aria-hidden','true');
  for(let i=0;i<4;i++)corners.append(E('span'));
  canvas.append(corners,card);
  fitStory=()=>{
   if(!slot.isConnected)return;
   const w=slot.clientWidth,h=slot.clientHeight;if(!w||!h)return;
   // Use real available space and only reduce the font if the full phrase would overflow.
   let size=Math.floor(Math.min(w*.085,h*.42,innerHeight*.15,160));
   size=Math.max(16,size);line.style.fontSize=size+'px';
   while(size>12&&(line.scrollHeight>h||line.scrollWidth>w)){size=Math.max(12,Math.floor(size*.94));line.style.fontSize=size+'px'}
  };
  fitStory();requestAnimationFrame(()=>fitStory?.());
  later(next,4200);
 }
 function final(){if(dead)return;clearTimeout(timeout);finalShown=true;if(musicEnded)later(finishPresentation,4200);reset('nav-presentation-final');if(photo){reset('nav-presentation-full-image');Object.assign(canvas.style,{display:'grid',gridTemplateColumns:'minmax(0,1fr)',gridTemplateRows:'minmax(0,1fr)',placeItems:'center',placeContent:'stretch',padding:'5vh 5vw',gap:'0',boxSizing:'border-box',background:'#091710'});const img=E('img',null,'nav-presentation-poster');Object.assign(img.style,{display:'block',width:'100%',height:'100%',maxWidth:'90vw',maxHeight:'90vh',minWidth:'0',minHeight:'0',objectFit:'contain',objectPosition:'center'});img.alt='Imagen final de la presentación';img.addEventListener('error',()=>{photo='';final()},{once:true});img.src=photo;canvas.append(img);return}const text=E('div',null,'nav-presentation-final-text');text.append(E('div',valid(data.headline),'nav-presentation-headline'),E('div',valid(data.names),'nav-presentation-names'),E('div',valid(data.date),'nav-presentation-date'));if(data.time)text.append(E('div',valid(data.time),'nav-presentation-time'));if(data.place)text.append(E('div',valid(data.place),'nav-presentation-place'));if(data.footer)text.append(E('p',valid(data.footer),'nav-presentation-footer'));canvas.append(text)}
 if(preview)shell.append(button('✕ Cerrar vista previa',close,()=>{},'nav-presentation-exit'));
 onActivity(true);reset('nav-presentation-slide');canvas.append(E('p','Preparando presentación…'));
 Promise.all([signed(client,data.audio),signed(client,data.photo)]).then(([a,p])=>{if(dead)return;audioUrl=a;photo=p;showIntro()}).catch(e=>{if(dead)return;reset('nav-presentation-slide');canvas.append(E('p','No se pudieron cargar los recursos. '+e.message));if(preview)shell.append(button('Cerrar',close,()=>{}))});
 return {close};
}
function host({client,room,user,parent,notify,getState=()=>null,phase6=false,alertAudio=null}){
 const root=E('section',null,'central-item nav-private-host');parent.append(root);
 let current=blank(),view=null,loaded=false,busy=false,dirty=false,stopped=false,polling=false,roundActive=false;
 const status=E('p','Cargando…','muted'),note=E('p','','central-note');note.hidden=true;const form=E('div',null,'stack');
 const report=t=>{note.hidden=!t;note.textContent=t};root.append(E('h3','🔒 Presentación privada'),E('p','Solo tu cuenta puede consultar, editar y lanzar este contenido. La TV debe usar tu sesión.','muted'),status,note);
 const fields={};
 for(const [key,label] of [['intro','Texto de la alerta inicial'],['slides','Escenas (una línea por escena · 4,2 s)'],['headline','Titular final'],['names','Nombres / subtítulo'],['date','Fecha'],['time','Hora'],['place','Lugar'],['footer','Mensaje final']]){
  const el=E(key==='slides'?'textarea':'input');if(key!=='slides')el.type='text';el.maxLength=key==='slides'?1760:220;el.oninput=()=>dirty=true;fields[key]=el;const l=E('label',label);l.append(el);form.append(l);
 }
 const fileFields={};
 for(const [key,label,accept] of [['audio','Música (archivo de audio)','audio/mpeg,audio/mp4,audio/wav'],['photo','Imagen o cartel final (opcional)','image/jpeg,image/png,image/webp']]){
  const box=E('div',null,'central-item'),info=E('p','Pendiente','muted'),input=E('input');input.type='file';input.accept=accept;input.onchange=()=>dirty=true;
  const remove=button('Quitar archivo de la presentación',()=>{current[key]='';input.value='';info.textContent='Pendiente';dirty=true},report);
  box.append(E('strong',label),info,input);if(key==='photo')box.append(E('p','Si guardas una imagen, sustituirá todo el texto de la diapositiva final.','muted'));box.append(remove);form.append(box);fileFields[key]={input,info};
 }
 function fill(data){current={...blank(),...data};for(const [k,el] of Object.entries(fields))el.value=k==='slides'?(current.slides||[]).join('\n'):valid(current[k]);for(const [k,f] of Object.entries(fileFields)){f.info.textContent=current[k]?'Archivo privado guardado':'Pendiente';f.input.value=''}dirty=false}
 async function upload(key,file){if(!file)return current[key]||'';if(file.size>50*1024*1024)throw Error('Máximo 50 MB por archivo (o el límite de tu proyecto)');const ext={'audio/mpeg':'mp3','audio/mp4':'m4a','audio/wav':'wav','audio/x-wav':'wav','video/mp4':'mp4','video/webm':'webm','image/jpeg':'jpg','image/png':'png','image/webp':'webp'}[file.type];if(!ext)throw Error('Formato de archivo no admitido');const path=user.id+'/'+crypto.randomUUID()+'.'+ext;ck(await client.storage.from(bucket).upload(path,file,{contentType:file.type,upsert:false}));return path}
 async function save(){
  if(!loaded||busy)throw Error('Espera a que termine la operación');busy=true;try{
   const next={...current,photo_full:true,video:''};for(const [k,el] of Object.entries(fields))next[k]=k==='slides'?el.value.split('\n').map(x=>x.trim()).filter(Boolean):el.value.trim();
   if(next.slides.length<1||next.slides.length>8||next.slides.some(x=>x.length>220))throw Error('Usa de una a ocho escenas de máximo 220 caracteres.');
   for(const [k,f] of Object.entries(fileFields))next[k]=await upload(k,f.input.files[0]);
   ck(await client.rpc('nav73_save',{p_data:next}));fill(next);report('✓ Guardado de forma privada');
  }finally{busy=false}
 }
 const saveButton=button('Guardar presentación privada',save,report,'primary');
 const preview=button('👁 Vista previa SOLO en este dispositivo',async()=>{alertAudio?.unlock();if(dirty)await save();view?.close();view=presentation({client,data:current,preview:true,alertAudio})},report);
 const launch=button('▶ Lanzar a TV de esta sala',async()=>{if(roundActive||getState()?.phase==='open')throw Error('Finaliza primero la prueba activa desde Control rápido.');if(dirty)await save();if(!confirm(room==='live'?'¿Lanzar ahora en la televisión de la sesión real?':'¿Lanzar en la televisión de ENSAYO?'))return;await command(client,room,'play');report('✓ Lanzamiento enviado a tu televisión');await poll()},report,'primary');
 const stop=button('⏹ Retirar de TV',async()=>{await command(client,room,'stop');report('✓ Retirada solicitada');await poll()},report,'danger');
 const finishLink=E('button','↓ Ir a finalizar la prueba activa');finishLink.type='button';finishLink.hidden=true;finishLink.onclick=()=>parent.querySelector('.jj-quick-home')?.scrollIntoView({behavior:'smooth',block:'start'});const editor=E('details',null,'central-fold');editor.append(E('summary','✎ Editar textos y archivos privados'),form,saveButton);root.append(preview,launch,finishLink,stop,editor);
 form.hidden=true;for(const b of [saveButton,preview,launch,stop])b.disabled=true;
 async function poll(){if(stopped||polling||!root.isConnected)return;polling=true;try{const d=await read(client,room);if(!d){view?.close();root.remove();stopped=true;return}if(!loaded){fill(d.draft||blank());loaded=true;form.hidden=false;saveButton.disabled=false;preview.disabled=false}const fresh=d.tv_seen&&Date.now()-Date.parse(d.tv_seen)<10000;let official=false;if(phase6){const result=await client.from('nav6_session').select('status').eq('room',room).maybeSingle();if(result.error)throw result.error;official=result.data?.status==='playing'}roundActive=getState()?.phase==='open'||official;status.textContent=(fresh?'🟢 TV de tu cuenta conectada':'⚠️ Abre la TV de esta sala con tu cuenta')+' · '+(d.token?'Presentación lanzada':'Sin publicar')+' · '+(room==='live'?'SESIÓN REAL':'ENSAYO')+(roundActive?' · ⚠️ Finaliza primero la prueba activa':'');launch.disabled=!fresh||busy||roundActive;finishLink.hidden=!roundActive;stop.disabled=!d.token}catch(e){status.textContent='No se pudo consultar la presentación: '+e.message;launch.disabled=true}finally{polling=false}}
 const timer=setInterval(()=>{if(!root.isConnected){root.dispatchEvent(new Event('nav-private-dispose'));return}poll()},2000);const authSub=client.auth.onAuthStateChange((event,session)=>{if(event==='SIGNED_OUT'||(session?.user&&session.user.id!==user.id)){stopped=true;view?.close();root.remove();clearInterval(timer)}});root.addEventListener('nav-private-dispose',()=>{stopped=true;view?.close();clearInterval(timer);authSub.data.subscription.unsubscribe()},{once:true});poll();
}
function tv({client,room,user,onActivity,getAudio,soundEnabled,alertAudio}){
 let token=null,view=null,busy=false,revoked=false,last=Date.now();
 async function poll(){if(busy||revoked)return;busy=true;try{const d=await read(client,room,true);if(revoked)return;last=Date.now();if(!d||!d.token){view?.close();view=null;token=null;return}if(d.token!==token){view?.close();token=d.token;const launchedToken=token;view=presentation({client,data:d.data||blank(),onActivity,getAudio,soundEnabled,alertAudio,onFinished:async()=>{if(revoked||token!==launchedToken)return;try{const current=await read(client,room);if(!revoked&&token===launchedToken&&current?.token===launchedToken)await command(client,room,'stop')}catch(e){console.warn('No se pudo confirmar el cierre automático de la presentación privada',e?.message||e)}}})}}catch(_){if(Date.now()-last>10000){view?.close();view=null;token=null}}finally{busy=false}}
 setInterval(poll,1200);setInterval(()=>{if(view&&Date.now()-last>10000){view.close();view=null;token=null}},1000);client.auth.onAuthStateChange((event,session)=>{if(event==='SIGNED_OUT'||(session?.user&&session.user.id!==user.id)){revoked=true;view?.close();view=null;token=null}});poll();return {poll};
}
return {host,tv};
})();