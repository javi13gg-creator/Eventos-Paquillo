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
test('embedded DJ defaults are retained; fallback and callback are loaded',()=>{
 const html=fs.readFileSync(__dirname+'/index.html','utf8');
 assert.ok(html.indexOf('spotify-connect.js?v=4')<html.indexOf('phase7-1.js?v=connect-2'));
 const dj=fs.readFileSync(__dirname+'/phase7-1.js','utf8');
 assert.match(dj,/if\(connect\?\.forRoom\(room\)\)return connect\.mount/);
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
 assert.equal(box.children[0].textContent,'Probar Spotify Connect (Premium)');
 box.children[0].onclick();assert.equal(document.body.children[0].open,true);
 document.body.children[0].children[0].children[3].onclick();assert.equal(document.body.children[0].open,false);
 const dj=fs.readFileSync(__dirname+'/phase7-1.js','utf8');
 assert.ok(dj.indexOf('connect?.enable(box,room,report)')<dj.indexOf('box.append(status,restoreNote,slot'));
 assert.match(dj,/href='\?mode=tv'/);
});

test('Connect shows the selected Chrome track and artist above buttons, and explains missing data',async()=>{
 const make=(tag)=>({tag,style:{},children:[],textContent:'',value:'',append(...c){this.children.push(...c)},replaceChildren(...c){this.children=c},setAttribute(){},remove(){}});
 const slot=make('div'),document={body:make('body'),createElement:make,getElementById:()=>slot};
 const stored=new Map([['auth',{room:'test',access:'mock',until:9000000}]]);
 const sessionStorage={getItem:k=>JSON.stringify(stored.get(k.split(':').pop())??null),setItem:(k,v)=>stored.set(k.split(':').pop(),JSON.parse(v)),removeItem:k=>stored.delete(k.split(':').pop())};
 const selected={id:'chrome',name:'Web Player (Chrome)',is_active:true}, laptop={id:'laptop',name:'Portátil',is_active:true}, calls=[];
 let playback={device:selected,is_playing:true,item:{name:'Tema de prueba',artists:[{name:'Sol'},{name:'Luna'}]}},now=1000;
 const sandbox={window:{},document,sessionStorage,URL,location:{href:'https://example.test/jefes-navidad/?mode=tv'},Date:{now:()=>now},AbortSignal,Option:class{},setInterval:()=>0,clearInterval(){},
  fetch:async (url,args)=>{calls.push(args.method);return {ok:true,status:200,json:async()=>url.endsWith('/devices')?{devices:[selected,laptop]}:playback}}};
 vm.runInNewContext(fs.readFileSync(__dirname+'/spotify-connect.js','utf8'),sandbox);
 const control=sandbox.window.NavidadSpotifyConnect.mount({room:'test',getState:()=>state,notify(){},read:async()=>cfg,set(){},decision,preset:'playlist'});
 const box=slot.children[0], note=box.children[1], selector=box.children[3];
 assert.equal(note.textContent,'🎵 Elige una salida de Spotify.');
 await new Promise(setImmediate);
 selector.value='chrome';selector.onchange();
 await new Promise(setImmediate);
 assert.equal(note.textContent,'🎵 Sonando: Tema de prueba · Sol, Luna');
 now+=3000;playback={...playback,item:null};
 await control.reconcile();
 assert.match(note.textContent,/no indica el título/);
 now+=3000;playback={...playback,device:{id:'phone'}};
 await control.reconcile();
 assert.match(note.textContent,/salida elegida/);
 stored.set('resume','chrome');
 playback={device:laptop,is_playing:true,item:{name:'Tema del portátil'}};
 selector.value=laptop.id;selector.onchange();
 await new Promise(setImmediate);
 assert.equal(stored.get('device'),'laptop');
 assert.equal(stored.has('resume'),false);
 assert.equal(note.textContent,'🎵 Sonando: Tema del portátil');
 assert.ok(calls.every(m=>m==='GET'),'Switching devices does not transfer or change playback');
 selector.value='';selector.onchange();
 assert.equal(stored.has('device'),false);
 assert.match(note.textContent,/Elige una salida/);
 control.stop();
});
