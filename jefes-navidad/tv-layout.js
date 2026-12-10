/* Realización TV fija. Conserva los nodos y reproductores al cambiar de ronda. */
window.NavidadTVLayout=(()=>{
'use strict';
function mount(stage){
 if(!document.body.classList.contains('tv')||document.getElementById('tv-content'))return;
 const main=document.querySelector('main'),hero=document.getElementById('hero'),connection=document.getElementById('connection'),message=document.getElementById('message');
 const make=(tag,id,parent)=>{const el=document.createElement(tag);el.id=id;if(parent)parent.append(el);return el};
 const content=make('div','tv-content');main.prepend(content);main.prepend(hero);
 const stageViewport=make('div','tv-stage-viewport',content);stageViewport.dataset.tvFit='';stageViewport.append(stage);
 const decor=make('img','tv-waiting-decor',stageViewport);decor.alt='';decor.setAttribute('aria-hidden','true');decor.decoding='async';decor.src='tv-waiting-decor.webp?v=10.8';
 const legacy=make('div','tv-legacy-viewport',content);legacy.dataset.tvFit='';
 const special=make('div','tv-special-viewport',content);special.dataset.tvFit='';
 const side=make('aside','tv-side',main);
 const inner=make('div','tv-side-inner',side);
 make('div','tv-countdown-slot',inner);make('div','tv-dj-slot',inner);
 const foot=document.getElementById('jj-release-footer')||make('footer','tv-footer');foot.id='tv-footer';main.append(foot);foot.prepend(connection,message);
 const signoff=make('p','tv-jj-signoff',foot);foot.insertBefore(signoff,document.getElementById('jj-release'));window.NavidadTVLines?.signoff(signoff);
 document.body.classList.add('tv-fixed');
 const viewports=[stageViewport,legacy,special],observed=new Set();let frame=0;
 function schedule(){if(!frame)frame=requestAnimationFrame(fit)}
 const ro=window.ResizeObserver?new ResizeObserver(schedule):null;
 function fit(){
  frame=0;
  for(const viewport of viewports){
   const item=viewport.firstElementChild;
   if(!item||item.hidden||!viewport.clientWidth||!viewport.clientHeight)continue;
   if(!observed.has(item)){observed.add(item);ro?.observe(item)}
   const width=item.offsetWidth,height=item.offsetHeight;
   const scale=Math.min(1,viewport.clientWidth/Math.max(1,width),viewport.clientHeight/Math.max(1,height));
   const value=String(Math.max(.01,Math.floor(scale*1000)/1000));
   if(item.style.getPropertyValue('--tv-scale')!==value)item.style.setProperty('--tv-scale',value);
  }
  for(const item of observed)if(!item.isConnected){ro?.unobserve(item);observed.delete(item)}
 }
 for(const v of viewports)ro?.observe(v);
 const mo=new MutationObserver(schedule);mo.observe(main,{childList:true,subtree:true,attributes:true,attributeFilter:['hidden','class']});mo.observe(document.body,{attributes:true,attributeFilter:['class']});
 window.addEventListener('resize',schedule);document.addEventListener('fullscreenchange',schedule);document.fonts?.ready.then(schedule);schedule();
 return {fit:schedule};
}
return {mount};
})();