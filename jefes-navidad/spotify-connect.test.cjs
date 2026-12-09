const {test}=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const vm=require('node:vm');
const ctx={window:{}};
vm.runInNewContext(fs.readFileSync(__dirname+'/spotify-connect.js','utf8'),ctx);
vm.runInNewContext(fs.readFileSync(__dirname+'/phase7-1.js','utf8'),ctx);
const {action}=ctx.window.NavidadSpotifyConnect;
const {decision}=ctx.window.NavidadDJ;
const state={phase:'open'},cfg={enabled:true,auto_pause:true};
const wanted=(config=cfg,media=false,hold=0,fresh=true)=>decision(config,state,media,hold,1000,fresh).play;
const playing=(id='tv',is_playing=true,is_restricted=false)=>({device:{id,is_restricted},is_playing});
test('Connect is the default TV mode; embedded fallback and callback are available',()=>{
 const html=fs.readFileSync(__dirname+'/index.html','utf8');
 assert.match(html,/<script src="spotify-connect\.js\?[^"]+"><\/script>[\s\S]*<script src="phase7-1\.js\?[^"]+"><\/script>/);
 const dj=fs.readFileSync(__dirname+'/phase7-1.js','utf8');
 assert.match(dj,/if\(connect\?\.preferConnect\(\)\)\s*\{[\s\S]*?return connect\.setup\(/);
 assert.match(dj,/I\.createController\(mount/);
 assert.match(fs.readFileSync(__dirname+'/spotify-connect-callback.html','utf8'),/NavidadSpotifyConnect\.callback\(\)/);
});
test('stops only the selected TV during multimedia, alerts, stale session or JJ pause',()=>{
 for (const allow of [wanted(cfg,true),wanted(cfg,false,2000),wanted(cfg,false,0,false),wanted({enabled:false})]){
  assert.equal(allow,false);
  assert.equal(action(allow,playing(),'tv',false,false),'pause');
 }
 assert.equal(action(false,playing('phone'),'tv',true,true),null);
 assert.equal(action(false,playing('tv',true,true),'tv',true,true),null);
});
test('resumes when unblocked only if the app paused it or JJ pressed Play',()=>{
 assert.equal(action(wanted(),playing('tv',false),'tv',true,false),'play');
 assert.equal(action(wanted(),playing('tv',false),'tv',false,true),'play');
 assert.equal(action(wanted(),playing('tv',false),'tv',false,false),null);
 assert.equal(action(wanted(),playing(),'tv',true,true),null);
 assert.equal(action(wanted(),null,'tv',true,true),null);
 assert.equal(action(false,playing('tv',false),'tv',true,true),null);
});
test('unchecking alert pauses still leaves automatic pauses for multimedia',()=>{
 const manual={enabled:true,auto_pause:false};
 assert.equal(wanted(manual,false,2000),true);
 assert.equal(wanted(manual,true,2000),false);
});

test('Connect setup button opens and dismisses a modal outside the clipped panel',()=>{
 const make=()=>({style:{},children:[],append(...c){this.children.push(...c)},setAttribute(){},showModal(){this.open=true},close(){this.open=false},focus(){}});
 const document={body:make(),createElement:make}, sandbox={window:{},document,URL,location:{href:'https://example.test/jefes-navidad/?mode=tv'},sessionStorage:{getItem(){return null}}};
 vm.runInNewContext(fs.readFileSync(__dirname+'/spotify-connect.js','utf8'),sandbox);
 const box=make();sandbox.window.NavidadSpotifyConnect.enable(box,'rehearsal',()=>{});
 assert.equal(box.children[0].textContent,'Conectar Spotify (Premium)');
 box.children[0].onclick();assert.equal(document.body.children[0].open,true);
 assert.equal(document.body.children[0].children[0].children[1].children[0].value,'a9dc3fde43f34a11ac687043dbea9fc5');
 document.body.children[0].children[0].children[3].onclick();assert.equal(document.body.children[0].open,false);
 const dj=fs.readFileSync(__dirname+'/phase7-1.js','utf8');
 assert.ok(dj.indexOf('connect?.enable(content,room,report)')<dj.indexOf('content.append(status,restoreNote,slot'));
 assert.match(dj,/href='\?mode=tv&spotify_setup=1'/);
});

test('fresh TV tab prepares Connect without autoplay; playlist is an explicit choice',()=>{
 const make=()=>({style:{},children:[],append(...c){this.children.push(...c)},setAttribute(){},remove(){}});
 const slot=make(),document={body:make(),createElement:make,getElementById:()=>slot};
 const stored=new Map(),sessionStorage={getItem:k=>stored.get(k),setItem:(k,v)=>stored.set(k,v),removeItem:k=>stored.delete(k)};
 let reloads=0;
 const sandbox={window:{},document,URL,location:{href:'https://example.test/jefes-navidad/?mode=tv',reload(){reloads++}},sessionStorage,
  fetch(){throw Error('Fresh setup must not call Spotify or start an embed')}};
 for(const f of ['spotify-connect.js','phase7-1.js'])vm.runInNewContext(fs.readFileSync(__dirname+'/'+f,'utf8'),sandbox);
 const connect=sandbox.window.NavidadSpotifyConnect;
 const api=sandbox.window.NavidadDJ.tv({room:'rehearsal',notify(){}});
 assert.equal(connect.preferConnect(),true);assert.equal(connect.forRoom('rehearsal'),false);
 const card=slot.children[0];assert.match(card.className,/jj-spotify-setup-card/);
 assert.equal(card.children[0].children[0].textContent,'🎧 Spotify Connect');assert.equal(api.status().dj_can_skip,false);
 card.children[0].children.at(-1).onclick();
 assert.equal(reloads,1);assert.equal(connect.preferConnect(),false);
});
test('TV renders large attributed song and actual queue; follows mobile skips without controls',async()=>{
 const make=(tag)=>({tag,style:{},children:[],textContent:'',value:'',attrs:{},append(...c){this.children.push(...c)},replaceChildren(...c){this.children=c},setAttribute(k,v){this.attrs[k]=v},getAttribute(k){return this.attrs[k]},hasAttribute(k){return Object.hasOwn(this.attrs,k)},removeAttribute(k){delete this.attrs[k];if(k==='src')delete this.src},remove(){}});
 const slot=make('div'),document={body:make('body'),createElement:make,getElementById:()=>slot};
 const stored=new Map([['auth',{room:'test',access:'mock',until:9000000}],['device','chrome']]);
 const sessionStorage={getItem:k=>JSON.stringify(stored.get(k.split(':').pop())??null),setItem:(k,v)=>stored.set(k.split(':').pop(),JSON.parse(v)),removeItem:k=>stored.delete(k.split(':').pop())};
 const selected={id:'chrome',name:'Web Player (Chrome)',is_active:true}, laptop={id:'laptop',name:'Portátil',is_active:true}, calls=[];
 const first={uri:'spotify:track:abc',name:'Tema de prueba',artists:[{name:'Sol'},{name:'Luna'}],external_urls:{spotify:'https://open.spotify.com/track/abc'},album:{images:[{url:'https://i.scdn.co/image/test'}]}};
 const second={uri:'spotify:track:def',name:'Siguiente tema',artists:[{name:'Luna'}]};
 let djConfig=cfg,claims=[],playback={device:selected,is_playing:true,item:first},queue={currently_playing:first,queue:[second]},now=1000,queueStatus=200;
 const sandbox={window:{},document,sessionStorage,URL,location:{href:'https://example.test/jefes-navidad/?mode=tv'},Date:{now:()=>now,parse:Date.parse},AbortSignal,Option:class{},setInterval:()=>0,clearInterval(){},
  fetch:async (url,args)=>{calls.push(args.method);if(url.includes('/next?device_id='))return {ok:true,status:204};const isQueue=url.endsWith('/queue');return {ok:!isQueue||queueStatus===200,status:isQueue?queueStatus:200,json:async()=>url.endsWith('/devices')?{devices:[selected,laptop]}:isQueue?queue:playback}}};
 vm.runInNewContext(fs.readFileSync(__dirname+'/spotify-connect.js','utf8'),sandbox);
 const control=sandbox.window.NavidadSpotifyConnect.mount({client:{rpc:async(fn,args)=>{claims.push([fn,args]);return {data:true}}},room:'test',getState:()=>state,notify(){},read:async()=>djConfig,set(){},decision,preset:'playlist'});
 const box=slot.children[0], [brand,label]=box.children[0].children,[main,upcoming,status]=box.children[1].children,[art,copy]=main.children,[songLabel,title,artist]=copy.children,settings=box.children[2],selector=settings.children[0],nextTitle=upcoming.children[1].children[1];
 await new Promise(setImmediate);
 assert.equal(brand.alt,'Spotify');
 assert.equal(label.textContent,'Sonando ahora');
 assert.equal(songLabel.textContent,'Sonando ahora');assert.match(box.className,/jj-spotify-illustrated/);
 assert.equal(title.textContent,'Tema de prueba');
 assert.equal(title.getAttribute('href'),first.external_urls.spotify);
 assert.equal(artist.textContent,'Sol, Luna');
 assert.equal(art.src,first.album.images[0].url);
 assert.equal(settings.hidden,true);
 assert.equal(upcoming.hidden,false);
 assert.equal(nextTitle.textContent,'Siguiente tema');
 assert.ok(!JSON.stringify(box).includes('Siguiente canción'));
 now+=4000;playback={...playback,item:second};
 await control.reconcile();await new Promise(setImmediate);
 assert.equal(title.textContent,'Siguiente tema');
 assert.equal(art.hidden,true);
 assert.equal(upcoming.hidden,true,'old queue must not be shown for a new song');
 now+=13000;queueStatus=403;
 await control.poll();await new Promise(setImmediate);
 assert.equal(title.textContent,'Siguiente tema','optional queue errors do not hide the current song');
 assert.equal(upcoming.hidden,true);
 now+=3000;playback={...playback,device:{id:'phone'}};
 await control.reconcile();
 assert.match(status.textContent,/salida elegida/);
 stored.set('resume','chrome');
 playback={device:laptop,is_playing:true,item:{name:'Tema del portátil'}};
 selector.value=laptop.id;selector.onchange();
 await new Promise(setImmediate);
 assert.equal(stored.get('device'),'laptop');
 assert.equal(stored.has('resume'),false);
 assert.equal(title.textContent,'Tema del portátil');
 assert.ok(calls.every(m=>m==='GET'),'Switching devices does not transfer or change playback');
 assert.equal(control.status().dj_can_skip,true);
 djConfig={...cfg,skip_token:'test-skip',skip_at:new Date(now).toISOString()};
 await control.poll();await new Promise(setImmediate);
 assert.equal(calls.filter(x=>x==='POST').length,1);
 assert.deepEqual(JSON.parse(JSON.stringify(claims)),[['nav74_spotify_skip',{p_room:'test',p_token:'test-skip'}]]);
 await control.poll();await new Promise(setImmediate);
 assert.equal(calls.filter(x=>x==='POST').length,1,'An already claimed order must never be replayed');
 now+=20000;djConfig={...cfg,skip_token:'expired',skip_at:new Date(now-9000).toISOString()};
 await control.poll();await new Promise(setImmediate);
 assert.equal(claims.length,1,'Only a recent skip request reaches the selected TV');
 selector.value='';selector.onchange();
 assert.equal(stored.has('device'),false);
 assert.equal(settings.hidden,false);
 assert.match(box.className,/jj-spotify-illustrated jj-spotify-adjusting/);
 control.stop();
});
