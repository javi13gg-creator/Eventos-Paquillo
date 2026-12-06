/* Common initial alert, shared by the single session and authorized presentations.
   The recording lives in the existing protected host bucket, never in the repository. */
window.NavidadAlert=(()=>{
'use strict';
const bucket='navidad-media',defaultMs=7776;
const effects={initial:{path:'jj-alerta-inicial-20261204.mp3',ms:defaultMs,title:'🚨 Alerta inicial común de JJ',description:'Una sola grabación para todos los avisos iniciales, en toda la sesión. Los efectos manuales siguen disponibles.',button:'Guardar sonido de alerta inicial',prompt:'Selecciona el MP3 de la alerta inicial (aprox. 7,8 s).'},finish:{path:'jj-aplausos-final-20261204.mp3',ms:7896,title:'👏 Aplausos al finalizar pruebas',description:'Se reproduce una sola vez cuando termina un juego o prueba. No se aplica a la presentación privada.',button:'Guardar sonido de aplausos',prompt:'Selecciona aplausos.mp3 (aprox. 7,9 s).'}};
const ck=r=>{if(r.error)throw Error(r.error.message);return r.data};
const E=(t,x,c)=>{const n=document.createElement(t);if(x!=null)n.textContent=x;if(c)n.className=c;return n};
function create({client,getAudio=()=>null,notify=()=>{},kind='initial'}){
 const {path,ms:expectedMs}=effects[kind]||effects.initial;
 let buffer=null,loading=null,source=null,lastFailure=0,controller=null,generation=0;
 function context(){return getAudio()}
 async function preload(force=false){
  if(buffer)return true;if(loading)return loading;if(!force&&Date.now()-lastFailure<5000)return false;
  loading=(async()=>{try{
   const ac=context();if(!ac)throw Error('Audio no disponible');
   const c=new AbortController();controller=c;const timer=setTimeout(()=>c.abort(),6500);
   try{const signed=ck(await client.storage.from(bucket).createSignedUrl(path,60));const response=await fetch(signed.signedUrl,{signal:c.signal,cache:'no-store'});if(!response.ok)throw Error('No se pudo cargar el aviso');const bytes=await response.arrayBuffer();const decoded=await context().decodeAudioData(bytes);if(!decoded||!Number.isFinite(decoded.duration)||decoded.duration<=0)throw Error('Audio inválido');buffer=decoded;return true}finally{clearTimeout(timer);controller=null}
  }catch(_){lastFailure=Date.now();return false}finally{loading=null}})();return loading;
 }
 function unlock(){try{const ac=context();if(ac?.state==='suspended')ac.resume().catch(()=>{});preload()}catch(_){}}
 function stop(){generation++;if(source){const s=source;source=null;try{s.stop()}catch(_){}try{s.disconnect()}catch(_){}}}
 async function playReady({enabled=true,beforePlay=()=>{}}={}){
  stop();
  const ticket=generation;
  if(!enabled)return {status:'muted'};
  const loaded=buffer||await preload(true);
  if(ticket!==generation)return {status:'cancelled'};
  const name=kind==='finish'?'aplausos':'alerta de inicio';
  if(!loaded){
   notify('No se pudo cargar el MP3 de '+name+'. Comprueba el archivo y el acceso en la mesa de sonido.');
   return {status:'error'};
  }
  const ac=context();
  if(ac.state!=='running'){
   notify('Pulsa Activar audio en esta TV y vuelve a lanzar '+name+'.');
   return {status:'blocked'};
  }
  const ms=Math.round(buffer.duration*1000);
  try{
   const s=ac.createBufferSource(),g=ac.createGain();
   s.buffer=buffer;g.gain.value=.85;s.connect(g);g.connect(ac.destination);
   let finish;const ended=new Promise(resolve=>{finish=resolve});
   s.onended=()=>{if(source===s)source=null;try{s.disconnect();g.disconnect()}finally{finish()}};
   beforePlay(ms);s.start();source=s;
   return {status:'playing',ms,ended};
  }catch(_){
   notify('No se pudo reproducir '+name+'.');
   return {status:'error'};
  }
 }
 function play(options){void playReady(options);return buffer?Math.round(buffer.duration*1000):expectedMs}
 return {preload,unlock,play,playReady,stop,duration:()=>buffer?Math.round(buffer.duration*1000):expectedMs};
}
function settings({client,parent,notify=()=>{},kind='initial'}){
 const config=effects[kind]||effects.initial,path=config.path;
 const box=E('section',null,'central-item'),info=E('p','Comprobando el MP3…','muted'),file=E('input'),button=E('button',config.button,'primary');
 file.type='file';file.accept='audio/mpeg,.mp3';button.type='button';button.disabled=true;
 box.append(E('h3',config.title),E('p',config.description,'muted'),info,file,button);parent.append(box);
 async function exists(){try{const r=await client.storage.from(bucket).createSignedUrl(path,60);if(r.error||!r.data?.signedUrl)return false;const c=new AbortController();const timeout=setTimeout(()=>c.abort(),6500);try{const response=await fetch(r.data.signedUrl,{headers:{Range:'bytes=0-0'},signal:c.signal,cache:'no-store'});const ok=response.ok&&(await response.arrayBuffer()).byteLength>0;return ok}finally{clearTimeout(timeout)}}catch(_){return false}}
 async function update(){const ready=await exists();if(!box.isConnected)return;info.textContent=ready?'✓ MP3 accesible · disponible para probar en TV.':config.prompt+' Archivo ausente o inaccesible.';file.hidden=ready;button.hidden=ready;button.disabled=ready}
 button.onclick=async()=>{if(button.disabled)return;const x=file.files?.[0];if(!x||!x.name.toLowerCase().endsWith('.mp3')||!x.size||x.size>26214400){info.textContent='Selecciona un MP3 válido de hasta 25 MiB.';return}button.disabled=true;try{
  ck(await client.storage.from(bucket).upload(path,x,{contentType:'audio/mpeg',upsert:false}));info.textContent='✓ Guardado. Recarga la TV y el control para probarlo.';notify(info.textContent);await update()
 }catch(e){if(await exists()){await update();return}info.textContent=e.message||String(e);button.disabled=false}};
 update();
}
return {create,settings,defaultMs};
})();