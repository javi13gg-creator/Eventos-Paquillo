/* Los Jefes: Spotify Connect is the default TV mode; OAuth still requires consent.
 * OAuth and speaker selection are scoped to this tab, never sent to Supabase. */
window.NavidadSpotifyConnect = (() => {
 'use strict';
 const KEY='jj:spotify-connect:v1:', ACC='https://accounts.spotify.com', API='https://api.spotify.com/v1';
 const DEFAULT_CLIENT_ID='a9dc3fde43f34a11ac687043dbea9fc5'; // Public OAuth app identifier, not a secret.
 const path=()=>new URL('./spotify-connect-callback.html',location.href).href;
 const get=k=>{try{return JSON.parse(sessionStorage.getItem(KEY+k))}catch{return null}};
 const put=(k,v)=>sessionStorage.setItem(KEY+k,JSON.stringify(v));
 const del=k=>sessionStorage.removeItem(KEY+k);
 const encode=bytes=>btoa(String.fromCharCode(...new Uint8Array(bytes))).replace(/\+/g,'-').replace(/\//g,'_').replace(/=+$/g,'');
 const rand=()=>encode(crypto.getRandomValues(new Uint8Array(32)));
 const track=(p,id)=>p?.device?.id===id&&!p.device.is_restricted?p:null;
 const matches=(p,id)=>Boolean(track(p,id));
 // Pause only the chosen output. Resume only playback this tab paused or an explicit start by JJ.
 const action=(wanted,p,id,resume,explicit)=>!matches(p,id)?null:!wanted&&p.is_playing?'pause':wanted&&!p.is_playing&&(resume||explicit)?'play':null;

 async function connect(clientId,room){
  clientId=clientId.trim();
  if(!/^[a-f0-9]{32}$/i.test(clientId))throw Error('Introduce el Client ID de tu app de Spotify.');
  const verifier=rand(), state=rand(), returnTo=location.pathname+location.search+location.hash, redirect=path();
  const challenge=encode(await crypto.subtle.digest('SHA-256',new TextEncoder().encode(verifier)));
  put('mode','connect');
  put('pending',{clientId,verifier,state,returnTo,redirect,room,at:Date.now()});
  const args=new URLSearchParams({client_id:clientId,response_type:'code',redirect_uri:redirect,
   scope:'user-read-playback-state user-modify-playback-state',code_challenge_method:'S256',code_challenge:challenge,state,show_dialog:'true'});
  location.assign(ACC+'/authorize?'+args);
 }
 async function exchange(values){
  const res=await fetch(ACC+'/api/token',{method:'POST',headers:{'Content-Type':'application/x-www-form-urlencoded'},body:new URLSearchParams(values),signal:AbortSignal.timeout(8000)});
  if(!res.ok)throw Error('Spotify no aceptó la autorización. Comprueba el Client ID, la URL de retorno y la cuenta.');
  return res.json();
 }
 async function callback(){
  const q=new URLSearchParams(location.search),pending=get('pending');
  history.replaceState(null,'',location.pathname);
  if(!pending||pending.state!==q.get('state')||pending.redirect!==path()||Date.now()-pending.at>600000)throw Error('La autorización ha caducado o no pertenece a esta pestaña. Vuelve al modo TV e inténtalo de nuevo.');
  del('pending');
  try{
   if(q.has('error')||!q.get('code'))throw Error('Spotify no autorizó el acceso.');
   const t=await exchange({grant_type:'authorization_code',code:q.get('code'),redirect_uri:pending.redirect,client_id:pending.clientId,code_verifier:pending.verifier});
   if(!t.access_token||!t.refresh_token)throw Error('Spotify no devolvió una autorización renovable.');
   put('auth',{clientId:pending.clientId,room:pending.room,access:t.access_token,refresh:t.refresh_token,until:Date.now()+1000*t.expires_in});
   put('mode','connect');del('device');del('resume');
  }catch(e){put('notice',e.message||'No se pudo conectar Spotify.')}
  const dest=new URL(pending.returnTo,location.origin);
  if(dest.origin!==location.origin||!dest.pathname.startsWith(new URL('.',location.href).pathname)||dest.pathname===location.pathname)throw Error('No se pudo volver al modo TV.');
  location.replace(dest.href);
 }
 const forRoom=room=>get('auth')?.room===room;
 const preferConnect=()=>get('mode')!=='playlist';
 const usePlaylist=()=>{put('mode','playlist');location.reload()};
 let apiAfter=0,refreshInFlight=null;
 async function token(){
  const a=get('auth');
  if(!a)throw Error('Conecta Spotify en esta pestaña.');
  if(Date.now()+30000<a.until)return a.access;
  if(!refreshInFlight)refreshInFlight=(async()=>{
   try {
    const t=await exchange({grant_type:'refresh_token',client_id:a.clientId,refresh_token:a.refresh});
    if(!t.access_token)throw Error('Vuelve a conectar Spotify.');
    const current=get('auth');if(current?.refresh!==a.refresh||current?.room!==a.room)throw Error('Se cerró la conexión de Spotify.');
    put('auth',{...a,access:t.access_token,refresh:t.refresh_token||a.refresh,until:Date.now()+1000*t.expires_in});return t.access_token;
   } finally {refreshInFlight=null;}
  })();
  return refreshInFlight;
 }
 async function request(url,method='GET',retry=true){
  if(Date.now()<apiAfter)throw Error('Spotify ha limitado temporalmente las órdenes.');
  const access=await token();
  const r=await fetch(API+url,{method,headers:{Authorization:'Bearer '+access},cache:'no-store',signal:AbortSignal.timeout(6000)});
  if(r.status===401&&retry){const a=get('auth');if(a?.access===access)put('auth',{...a,until:0});return request(url,method,false)}
  if(r.status===429){apiAfter=Date.now()+Math.max(3,Number(r.headers.get('Retry-After'))||10)*1000;throw Error('Spotify está recibiendo demasiadas órdenes. Espera unos segundos.')}
  if(r.status===403)throw Error('Spotify no permite controlar esa salida. Comprueba que la cuenta tiene Premium y tiene acceso a la app.');
  if(!r.ok)throw Error(r.status===404?'Abre Spotify en la salida de la tele y empieza a escuchar para activarla.':'Spotify no pudo aplicar la orden ('+r.status+').');
  return r.status===204?null:r.json();
 }
 const command=(name,id)=>request('/me/player/'+name+'?device_id='+encodeURIComponent(id),'PUT');

 function enable(box,room,report){
  const launch=document.createElement('button'),dialog=document.createElement('dialog'),form=document.createElement('form');
  const heading=document.createElement('h2'),label=document.createElement('label'),input=document.createElement('input');
  const button=document.createElement('button'),cancel=document.createElement('button'),error=document.createElement('p'),desc=document.createElement('p');
  launch.type='button';launch.textContent='Conectar Spotify (Premium)';
  launch.style.flex='0 0 auto';launch.style.whiteSpace='normal';
  heading.textContent='Spotify Connect (Premium)';
  dialog.style.cssText='width:min(92vw,38rem);max-height:88vh;overflow:auto;background:#102219;color:#fff4d8;border:2px solid #d5b66e;border-radius:14px;padding:1.2rem';
  form.style.cssText='display:grid;gap:.8rem;text-align:left';
  desc.style.overflowWrap='anywhere';desc.textContent='URL de retorno en Spotify for Developers: '+path();
  label.textContent='Client ID de la app de Spotify ';input.type='text';input.autocomplete='off';input.required=true;input.value=forRoom(room)?get('auth')?.clientId||DEFAULT_CLIENT_ID:DEFAULT_CLIENT_ID;
  input.style.cssText='display:block;width:100%;margin-top:.4rem';label.append(input);
  cancel.type='button';cancel.textContent='Cancelar';cancel.onclick=()=>dialog.close();
  button.type='submit';button.textContent='Conectar Spotify en esta pestaña';
  form.onsubmit=async e=>{e.preventDefault();button.disabled=true;error.textContent='';try{await connect(input.value,room)}catch(e){error.textContent=e.message;report(e.message);button.disabled=false}};
  error.setAttribute('role','status');
  form.append(heading,label,button,cancel,desc,error);dialog.append(form);document.body.append(dialog);
  launch.onclick=()=>{if(!dialog.open){dialog.showModal();input.focus()}};
  box.append(launch);
  const notice=get('notice');if(notice){error.textContent=notice;del('notice');dialog.showModal()}
 }

 function setup({room,notify}){
  const box=document.createElement('section');box.className='panel jj-dj-tv jj-spotify-display jj-spotify-setup-card';
  const content=document.createElement('div');content.className='jj-spotify-card-content';
  const title=document.createElement('strong');title.textContent='🎧 Spotify Connect';
  const help=document.createElement('p');help.className='muted';help.textContent='Autoriza Spotify en esta pestaña y elige la salida de la TV.';
  const fallback=document.createElement('button');fallback.type='button';fallback.textContent='Usar la playlist integrada';
  fallback.onclick=()=>{try{usePlaylist()}catch(e){notify(e.message)}};
  content.append(title,help);
  const target=document.getElementById('tv-dj-slot');if(target)target.append(box);else document.getElementById('stage').after(box);
  enable(content,room,notify);content.append(fallback);box.append(content);
  return {activity(){},poll(){},reconcile(){},status:()=>({dj_can_skip:false}),stop:()=>box.remove()};
 }

 const spotifyLink=item=>{
  const url=item?.external_urls?.spotify;
  return typeof url==='string'&&/^https:\/\/open\.spotify\.com\/(track|episode)\/[a-zA-Z0-9]+(?:[?#].*)?$/.test(url)?url:'';
 };
 const coverUrl=item=>{
  const images=item?.album?.images??item?.images;
  return Array.isArray(images)?(images.find(im=>typeof im?.url==='string'&&/^https:\/\/(?:[a-z0-9-]+\.)*(?:scdn\.co|spotifycdn\.com)\//i.test(im.url))?.url??''):'';
 };
 const itemKey=item=>item?.uri||item?.id||'';
 const artistNames=item=>Array.isArray(item?.artists)?item.artists.map(a=>a?.name).filter(Boolean).join(', '):item?.show?.name||'';
 function mount({client,room,getState,notify,read,set,decision}){
  const make=(tag,label)=>{const x=document.createElement(tag);if(label)x.textContent=label;return x};
  const box=make('section');box.className='panel jj-dj-tv jj-spotify-display';
  const target=document.getElementById('tv-dj-slot');if(target)target.append(box);else document.getElementById('stage').after(box);
  const el=(tag,cls,label)=>{const a=make(tag,label);a.className=cls;return a};
  const text=(node,value)=>{if(node.textContent!==value)node.textContent=value};
  const brand=el('img','jj-spotify-brand');brand.src='./spotify-full-logo-white.svg';brand.alt='Spotify';
  const header=el('div','jj-spotify-head'),stateLabel=el('span','jj-spotify-kicker','Música de fondo');header.append(brand,stateLabel);
  const songLabel=el('span','jj-spotify-kicker jj-spotify-song-label','Sonando ahora');
  const art=el('img','jj-spotify-cover');art.alt='';art.hidden=true;art.decoding='async';art.onerror=()=>{art.hidden=true};
  const main=el('div','jj-spotify-current');
  const currentTitle=el('a','jj-spotify-title'),currentArtist=el('p','jj-spotify-artist');
  const currentText=el('div','jj-spotify-current-text');currentText.setAttribute('aria-live','polite');currentText.append(songLabel,currentTitle,currentArtist);
  main.append(art,currentText);
  const upcoming=el('div','jj-spotify-upcoming');upcoming.hidden=true;
  const upcomingTitle=el('a','jj-spotify-next-title'),upcomingArtist=el('p','jj-spotify-next-artist');
  const upcomingText=el('div','jj-spotify-next-text');upcomingText.append(el('div','jj-spotify-kicker','A continuación'),upcomingTitle,upcomingArtist);
  upcoming.append(el('span','jj-spotify-index','02'),upcomingText);
  const status=el('p','jj-spotify-status');
  const devices=make('select');devices.setAttribute('aria-label','Salida de Spotify para la TV');
  const btn=(name,fn)=>{const b=make('button',name);b.type='button';b.onclick=async()=>{if(b.disabled)return;b.disabled=true;try{await fn()}catch(e){settingsNote.textContent=e.message;notify(e.message)}finally{b.disabled=false}};return b};
  const settings=el('div','jj-spotify-settings'),settingsNote=make('p');
  let setupMode=new URL(location.href).searchParams.get('spotify_setup')==='1';
  const done=btn('Dejar solo la pantalla de música',()=>{
   const page=new URL(location.href);page.searchParams.delete('spotify_setup');history.replaceState(null,'',page.href);setupMode=false;show();
  });
  const putLink=(node,item,label)=>{
   const href=spotifyLink(item);if(href){if(node.getAttribute('href')!==href)node.setAttribute('href',href);node.target='_blank';node.rel='noopener noreferrer'}
   else if(node.hasAttribute('href'))node.removeAttribute('href');
   text(node,label);node.title=label;
  };
  let shownArt='';
  function putCover(item){
   const url=coverUrl(item);if(url===shownArt)return;shownArt=url;
   art.hidden=!url;
   if(url)art.src=url;else art.removeAttribute('src');
  }
  let pendingQueue=false,queueAfter=0,queueFor='',attemptedKey='',queuedTrack=null;
  let device=get('device')||'',resume=Boolean(device&&get('resume')===device);
  let explicit=false,conf=null,confAt=0,p=null,pAt=0,busy=false,closed=false,recheck=false,confBusy=false,media=false,legacyMedia=false,privateMedia=false,soundUntil=0,alertUntil=0,blockedUntil=0,error='',lastTransportAt=0,pausePending=false,playPending=false;
  let liveMedia=false, lastSkipToken=null;
  const desired=()=>decision(conf,getState(),media||legacyMedia||privateMedia,Math.max(soundUntil,alertUntil),Date.now(),Date.now()-confAt<12000);
  const canSkip=()=>!!(device&&matches(p,device)&&p.is_playing&&Date.now()-pAt<6500&&!liveMedia&&!error&&desired().play);
  const saveResume=(v)=>{resume=v;if(v&&device)put('resume',device);else del('resume')};
  function show(){
   const out=track(p,device),item=out?.item,itemName=item?.name||'';
   const hint=error||(!device?'Selecciona la salida de Spotify.':!out?'Reproduce desde Spotify en la salida elegida.':!itemName?'Spotify no indica el título de esta pista.':'');
   text(stateLabel,itemName?(out.is_playing?'Sonando ahora':'En pausa'):'Música de fondo');
   putLink(currentTitle,item,itemName||'Spotify');
   text(currentArtist,artistNames(item));putCover(item);
   text(status,hint);status.hidden=!hint;
   settings.hidden=!(setupMode||!device);
   done.hidden=!setupMode||!device;
   const classes='panel jj-dj-tv jj-spotify-display jj-spotify-illustrated'+(settings.hidden?'':' jj-spotify-adjusting');if(box.className!==classes)box.className=classes;
   songLabel.hidden=!settings.hidden||!itemName;
   text(songLabel,out?.is_playing?'Sonando ahora':'En pausa');
   const next=out&&itemKey(item)&&queueFor===itemKey(item)?queuedTrack:null;
   upcoming.hidden=!next?.name;
   putLink(upcomingTitle,next,next?.name||'');
   text(upcomingArtist,artistNames(next));
  }
  async function updateQueue(out,id){
   const key=itemKey(out?.item),now=Date.now();
   if(!key)return;
   if(pendingQueue||now<queueAfter||closed)return;
   pendingQueue=true;attemptedKey=key;queueAfter=now+4000;
   try{
    const q=await request('/me/player/queue');
    if(closed||device!==id||itemKey(track(p,id)?.item)!==key)return;
    const valid=itemKey(q?.currently_playing)===key;
    queueFor=valid?key:'';
    queuedTrack=valid&&Array.isArray(q?.queue)?q.queue[0]??null:null;
    queueAfter=Date.now()+(valid?12000:5000);
   }catch{
    if(device===id&&!closed){queueFor='';queuedTrack=null;queueAfter=Date.now()+60000}
   }finally{pendingQueue=false;if(!closed)show()}
  }
  async function refreshDevices(){
   const d=(await request('/me/player/devices'))?.devices||[];
   devices.replaceChildren(new Option('Selecciona la salida de la TV',''));
   for(const x of d){if(x.id&&!x.is_restricted)devices.append(new Option(x.name+(x.is_active?' · activa':''),x.id))}
   devices.value=device;
   if(!devices.value&&device){devices.append(new Option('Salida guardada, no disponible',device));devices.value=device}
  }
  devices.onchange=()=>{
   const nextDevice=devices.value;
   if(nextDevice===device)return;
   if(busy){devices.value=device;notify('Hay una consulta u orden en curso. Vuelve a elegir la salida en un instante.');return}
   device=nextDevice;
   if(device)put('device',device);else del('device');
   saveResume(false);explicit=false;p=null;pAt=0;blockedUntil=0;error='';lastTransportAt=0;pausePending=false;playPending=false;
   queueFor='';queuedTrack=null;attemptedKey='';queueAfter=0;
   show();void tick(true);
  };
  async function perform(name,id){
   await command(name,id);
   if(device!==id||closed)return;
   lastTransportAt=Date.now();pAt=0;
  }
  async function tick(now=false){
   if(closed||!device)return;
   if(busy){if(now)recheck=true;return}
   if(Date.now()<blockedUntil)return;
   const refresh=Date.now()-pAt>2200||!pAt;
   if(!refresh&&!now){show();return}
   busy=true;
   const id=device;
   try{
    if(refresh){const snapshot=await request('/me/player');if(id!==device||closed)return;p=snapshot;pAt=Date.now()}
    const want=desired().play,matched=matches(p,id),elapsed=Date.now()-lastTransportAt;
    const token=conf?.skip_token,age=token?Date.now()-Date.parse(conf?.skip_at):Infinity;
    if(token&&token!==lastSkipToken&&age>=-1000&&age<8000&&canSkip()){
     lastSkipToken=token;
     const claim=await client.rpc('nav74_spotify_skip',{p_room:room,p_token:token});
     if(claim.error)throw Error(claim.error.message);
     if(claim.data===true&&device===id&&!closed&&canSkip()){
      await request('/me/player/next?device_id='+encodeURIComponent(id),'POST');
      lastTransportAt=Date.now();pAt=0;queueAfter=0;queueFor='';queuedTrack=null;
      return;
     }
    }
     if(matched&&!p.is_playing)pausePending=false;
     if(want&&matched&&p.is_playing&&refresh&&!pausePending){
      if(!playPending||elapsed>=1200){saveResume(false);explicit=false;playPending=false}
     }
     // Keep the resume token until a fresh snapshot confirms actual playback.
     if(elapsed>=1500||!lastTransportAt){
      let cmd=action(want,p,id,resume,explicit);
      if(want&&pausePending&&resume&&matched&&elapsed>=2200)cmd='play';
      if(want&&!p&&resume&&elapsed>=2200)cmd='play';
      if(cmd==='pause'){
       saveResume(true);pausePending=true;playPending=false;
       await perform('pause',id);
       if(desired().play)recheck=true;
      }else if(cmd==='play'){
       await perform('play',id);
       pausePending=false;playPending=true;
       if(!desired().play)recheck=true;
      }
     }
    error='';
   }catch(e){error=e.message;blockedUntil=Date.now()+3000}
   finally{busy=false;show();if(recheck){recheck=false;void tick(true)}
    const out=track(p,id),key=itemKey(out?.item);
    if(key&&key!==attemptedKey&&queueAfter-Date.now()<12000)queueAfter=Math.min(queueAfter,Date.now()+1000);
    if(device===id&&!error&&Date.now()>=queueAfter)void updateQueue(out,id);
   }
  }
  async function poll(){
   if(closed||confBusy)return;confBusy=true;
   try{
    const previous=conf;conf=await read(client,room);confAt=Date.now();
    if(previous&&previous.enabled!==conf?.enabled){explicit=Boolean(conf?.enabled);if(!conf?.enabled){playPending=false;}}
    await tick(true);
   }catch(e){error='DJ: '+e.message;void tick(true)}
   finally{confBusy=false}
  }
  async function fallback(manuallyPaused=false){
   if(busy)throw Error('Hay una orden en curso. Prueba en un instante.');
   busy=true;
   try{
    if(device&&!manuallyPaused){
     const current=await request('/me/player');
     if(matches(current,device)&&current.is_playing)await command('pause',device);
    }
    await set(client,room,'pause'); // Do not start a second audio source on reload.
    closed=true;del('auth');del('device');del('resume');usePlaylist();
   }finally{busy=false}
  }
  const recovery=make('details');recovery.append(make('summary','Si Spotify Connect deja de responder'),make('p','Pausa la música directamente en Spotify antes de salir de este modo.'),btn('Ya he pausado Spotify: volver al reproductor integrado',()=>fallback(true)));
  settings.append(devices,btn('Actualizar salidas',refreshDevices),done,btn('Volver a la playlist integrada',fallback),recovery,settingsNote);
  const tracks=el('div','jj-spotify-tracks');tracks.append(main,upcoming,status,el('strong','jj-spotify-dj-heading','DJ Paquillero'));
  box.append(header,tracks,settings);
  enable(recovery,room,t=>{settingsNote.textContent=t;notify(t)});
  show();
  void refreshDevices().catch(e=>{settingsNote.textContent=e.message});void poll();
  const t=setInterval(poll,1800), w=setInterval(()=>tick(),500);
  function activity(a){
   if(typeof a.media==='boolean')media=a.media;if(typeof a.legacyMedia==='boolean')legacyMedia=a.legacyMedia;if(typeof a.privateMedia==='boolean')privateMedia=a.privateMedia;if(typeof a.liveMedia==='boolean')liveMedia=a.liveMedia;
   if(typeof a.soundMs==='number')soundUntil=a.soundMs>0?Date.now()+a.soundMs:0;if(a.alertMs)alertUntil=Math.max(alertUntil,Date.now()+a.alertMs);
   void tick(true);
  }
  return {activity,poll,reconcile:()=>tick(true),status:()=>Date.now()-confAt>10000?{}:{playlist_id:conf?.playlist_id,revision:conf?.revision??null,dj_can_skip:canSkip(),dj:error?'error':!device?'loading':!matches(p,device)?'unconfirmed':p.is_playing?'playing':'paused'},stop:()=>{closed=true;clearInterval(t);clearInterval(w);box.remove()}};
 }
 // also allows deterministic local tests of the pure routing predicate
 return Object.freeze({enable,mount,setup,forRoom,preferConnect,callback,action});
})();
