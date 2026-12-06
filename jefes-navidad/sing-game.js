/* Private runner for ¡Canta la frase! Only manually chosen text is sent to TV. */
window.NavidadSing=(()=>{
 const E=(tag,text,cls)=>{const n=document.createElement(tag);if(text!=null)n.textContent=text;if(cls)n.className=cls;return n};
 const list=data=>Array.isArray(data?.songBank)?data.songBank:[];
 const quantities=(kind,hint)=>kind==='title'?{verb:'Repartís',count:hint?5:10}:kind==='melody'?{verb:'Repartís',count:hint?2.5:5}:kind==='miss'?{verb:'Recibís',count:hint?7:5}:null;
 const fmt=n=>n.toLocaleString('es-ES');
 const resultText=r=>r? r.verb+' '+fmt(r.count)+' (tragos opcionales o puntos)':'Sin puntuación';
 function yt(song){
  if(!/^[A-Za-z0-9_-]{11}$/.test(song.video))return E('span');
  const a=E('a','▶ Escuchar en YouTube','action');a.href='https://www.youtube.com/watch?v='+song.video;a.target='_blank';a.rel='noopener noreferrer';return a;
 }
 function prepare(p,data){
  const bank=list(data);const d=E('details',null,'central-fold');
  d.append(E('summary','🔒 Banco privado · '+bank.length+' canciones'));
  const box=E('div',null,'stack');
  for(const s of bank){const c=E('div',null,'central-item stack');c.append(E('strong',s.title+' · '+s.artist),E('p','Frase: '+s.phrase),E('p','Pista: '+s.hint,'muted'),yt(s));box.append(c)}
  d.append(box);p.append(d);
 }
 function run({parent,data,round,B,runSave,project}){
  const bank=list(data),state=round.sing||{},log=state.log||[],used=new Set(log.map(r=>r.id));
  const song=bank.find(x=>x.id===state.current),done=song&&log.find(x=>x.id===song.id);
  const box=E('section',null,'central-item stack');parent.append(box);
  box.append(E('h3','🎤 Mesa de ¡Canta la frase!'),E('p','Leed la frase sin entonar ni poner música. El grupo tiene que cantarla con su melodía. Acertar también el título da 10 en vez de 5; pedir pista reduce el premio a la mitad. Fallar son 5 sin pista o 7 con ella. Podéis usar puntos o fichas y jugar sin alcohol.','muted'));
  if(!bank.length){box.append(E('p','No hay canciones cargadas.','central-note'));return}
  box.append(E('p',log.length+' de '+bank.length+' canciones usadas · Solo Jefes','muted'));
  const available=bank.filter(x=>!used.has(x.id)&&x.id!==song?.id);
  const pick=E('select');pick.setAttribute('aria-label','Elegir canción');pick.append(new Option('Elegir canción sin usar',''));
  for(const x of available)pick.append(new Option(x.title+' · '+x.artist,x.id));
  const update=change=>runSave(r=>{r.sing??={log:[],current:null,hint:false};if((r.sing.current??null)!==(state.current??null))throw Error('La canción ha cambiado en otro móvil; actualiza.');change(r.sing)});
  async function start(id){if(!available.some(x=>x.id===id))throw Error('Selecciona una canción disponible');await update(s=>{if(s.log.some(x=>x.id===id))throw Error('Esa canción ya salió');if(s.current&&!s.log.some(x=>x.id===s.current))s.log.push({id:s.current,kind:'skip',hint:s.hint});s.current=id;s.hint=false});if(song)await project({type:'text',title:'🎤 ¡Canta la frase!',body:'Escuchad la siguiente frase de los Jefes.'})}
  const actions=E('div',null,'buttons');
  if(available.length)actions.append(B(song?'🎲 Siguiente al azar':'🎲 Sacar al azar',()=>start(available[Math.floor(Math.random()*available.length)].id),'primary'),B('Usar canción elegida',()=>start(pick.value)));
  if(available.length)box.append(pick,actions);
  if(!song)return;
  box.append(E('h3','Frase para leer'),E('p',song.phrase,'question'));
  box.append(B('📺 Mostrar frase',()=>project({type:'text',title:'🎤 ¡Canta la frase!',body:song.phrase})));
  if(!done&&!state.hint)box.append(B('💡 Usar pista extra',()=>update(s=>{if(s.log.some(x=>x.id===s.current))throw Error('Ya se ha registrado el resultado');s.hint=true})));
  if(state.hint){box.append(E('strong','Pista extra · premio al 50 %'),E('p',song.hint,'question'));box.append(B('📺 Mostrar pista',()=>project({type:'text',title:'💡 Pista extra',body:song.hint})))}
  const answer=E('details',null,'central-fold');answer.open=!!done;
  answer.append(E('summary','🔒 Solución y enlace (solo JJ)'),E('p',song.title+' · '+song.artist),yt(song));
  box.append(answer);
  if(!done){
   const choices=E('div',null,'buttons');
   for(const [kind,label] of [['melody','🎵 Melodía correcta'],['title','🏆 Melodía y título'],['miss','✗ Fallo']]){
    const result=resultText(quantities(kind,state.hint));
    choices.append(B(label+' · '+result.split(' (')[0],()=>update(s=>{
     if(s.log.some(x=>x.id===s.current)||!!s.hint!==!!state.hint)throw Error('La pista o el resultado han cambiado; actualiza.');
     s.log.push({id:s.current,kind,hint:s.hint});
    })));
   }
   box.append(choices);
  }else{
   const result=resultText(quantities(done.kind,done.hint));
   box.append(E('strong','Resultado: '+result),B('📺 Revelar solución',()=>project({type:'text',title:song.title,body:song.artist+' · '+result}),'primary'));
  }
  if(log.length){
   const history=E('details',null,'central-fold');history.append(E('summary','Resultados de esta partida'));
   for(const r of [...log].reverse()){const x=bank.find(x=>x.id===r.id);if(x)history.append(E('p',x.title+' · '+(r.kind==='skip'?'Pasada':resultText(quantities(r.kind,r.hint))),'muted'))}
   box.append(history);
  }
 }
 return {prepare,run,quantities};
})();
