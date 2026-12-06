const {test}=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const vm=require('node:vm');

function fixture(initial){
 let data=initial, timer=0, box, alertCount=0,cancels=0;
 let alertEnd,preloads=0;
 const alerts=[],rpc=[],activity=[],scheduled=new Map();
 function el(tag){
  const events=new Map(), cls=new Set();
  return {tag,children:[],dataset:{},hidden:false,classList:{add:k=>cls.add(k),remove:k=>cls.delete(k),contains:k=>cls.has(k)},
   append(...a){this.children.push(...a)},replaceChildren(...a){this.children=a},
   querySelector(){return null},after(a){box=a},pause(){},removeAttribute(){},load(){if(this.tag==='video'&&this.src)preloads++},play:async()=>{},
   addEventListener(k,f){(events.get(k)||events.set(k,[]).get(k)).push(f)},
   fire(k){for(const f of events.get(k)||[])f()},remove(){}};
 }
 const stage=el('stage'),client={from:()=>({select(){return this},eq(){return this},abortSignal(){return this},single:async()=>({data})}),
 storage:{from:()=>({createSignedUrl:async path=>({data:{signedUrl:'https://test.invalid/'+path}})})},
 rpc:async(name,args)=>{rpc.push([name,args]);return {data:args.p_token}}};
 const doc={body:el('body'),createElement:el,getElementById:id=>id==='stage'?stage:null,head:el('head'),addEventListener(){}};
 const context={window:{addEventListener(){}},document:doc,AbortController,
  setTimeout:(fn,ms)=>{scheduled.set(++timer,{fn,ms});return timer},clearTimeout:id=>scheduled.delete(id),
  setInterval:()=>0,clearInterval(){}};
 vm.runInNewContext(fs.readFileSync(__dirname+'/phase7.js','utf8'),context);
 const view=context.window.NavidadPhase7.output({client,room:'rehearsal',notify:t=>alerts.push(t),onActivity:x=>activity.push(x),
  startIntroAlert:()=>{alertCount++;const done=new Promise(resolve=>{alertEnd=resolve});return {done,cancel:()=>{cancels++;alertEnd()}}}});
 const idle=()=>new Promise(setImmediate);
 return {idle,view,activity,rpc,alerts,get box(){return box},get alertCount(){return alertCount},get cancels(){return cancels},
  set:x=>{data=x},get preloads(){return preloads},async finishAlert(){assert.ok(alertEnd);alertEnd();await idle()}};
}
const output={media_id:'a',media_at:new Date().toISOString(),media:{jj_intro:true,kind:'video',source:'storage',title:'Intro',locator:'intro/video.mp4',photo:'intro/photo.jpg'}};
test('alerta compartida, vídeo limpio, foto y vuelta de la música',async()=>{
 const x=fixture(output);await x.idle();
 assert.equal(x.alertCount,1);assert.equal(x.activity.at(-1).media,true);
 assert.equal(x.box.hidden,true);
 assert.equal(x.preloads,1,'el vídeo se precarga antes de que termine el audio');
 await x.finishAlert();
 const video=x.box.children[0];assert.equal(video.tag,'video');assert.equal(video.controls,false);
 assert.equal(x.box.hidden,false);
 video.fire('ended');await x.idle();
 assert.equal(x.activity.at(-1).media,false);
 assert.equal(x.box.children[0].tag,'img');
 assert.equal(x.box.children[0].src,'https://test.invalid/intro/photo.jpg');
 assert.equal(x.rpc[0][1].p_token,'a');
 x.set({...output,media_id:'b',media:null});await x.view.poll();
 assert.equal(x.box.hidden,true);
});
test('la foto persistida no relanza la alerta ni pausa la música',async()=>{
 const x=fixture({...output,media:{...output.media,intro_poster:true}});await x.idle();
 assert.equal(x.alertCount,0);assert.equal(x.activity.at(-1).media,false);
 assert.equal(x.box.children[0].tag,'img');assert.equal(x.rpc.length,0);
});
test('la siguiente orden cancela la alerta de una intro aún no proyectada',async()=>{
 const x=fixture(output);await x.idle();assert.equal(x.alertCount,1);
 x.set({...output,media_id:'b',media:null});await x.view.poll();
 assert.equal(x.cancels,1);assert.equal(x.box.hidden,true);assert.equal(x.activity.at(-1).media,false);
});

test('las consultas de la sesión en espera no cortan la alerta de la intro',async()=>{
 const js=fs.readFileSync(__dirname+'/index.html','utf8');
 const body=js.slice(js.indexOf('function stopRoundAlert'),js.indexOf('function expired'));
 let endAudio,stops=0,soundStarts=0;
 const display={hidden:true,querySelector:()=>({})};
 const ctx={mode:'tv',alertRun:null,alertAudio:{duration:()=>7776,playReady:async()=>{soundStarts++;return {status:'playing',ended:new Promise(r=>{endAudio=r})}},play:()=>7776,stop:()=>stops++},
  phase7Output:null,finishAudio:null,dj:null,soundOn:true,phase6:false,window:{},$:()=>display,stage:{classList:{add(){},remove(){}}},setTimeout:()=>123,clearTimeout(){}};
 vm.runInNewContext(body,ctx);
 const intro=ctx.reveal({intro:true});await new Promise(setImmediate);
 assert.equal(soundStarts,1);
 for(const phase of ['idle','idle','ranking'])ctx.stopRoundAlert(phase);
 assert.equal(stops,0);assert.equal(display.hidden,false);
 endAudio();await intro.done;
 assert.equal(stops,0);assert.equal(display.hidden,true);
 const round=ctx.reveal({title:'Prueba'});
 ctx.stopRoundAlert('idle');await round.done;
 assert.equal(stops,1);assert.equal(display.hidden,true);
});
