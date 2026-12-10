const test=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const vm=require('node:vm');
test('the TV joke and JJ decks rotate independently without a repeat within a cycle',()=>{
 const timers=new Map();
 const document={hidden:false},window={};
 const js=fs.readFileSync(require.resolve('./tv-lines.js'),'utf8');
 vm.runInNewContext(js,{window,document,setInterval:(fn,ms)=>{timers.set(ms,fn);return ms}});
 const joke={isConnected:true},jj={isConnected:true};
 window.NavidadTVLines.joke(joke);window.NavidadTVLines.signoff(jj);
 const firstJJ=jj.textContent,jokes=[];
 for(let i=0;i<34;i++){jokes.push(joke.textContent);timers.get(18000)()}
 assert.equal(new Set(jokes).size,34);
 assert.ok(jokes.some(x=>x.includes('Claustrofóbico')));
 assert.ok(jokes.every(x=>!x.includes('JJ avisa:')));
 assert.notEqual(jokes.at(-1),joke.textContent);
 assert.equal(jj.textContent,firstJJ);
 const lines=[];
 for(let i=0;i<24;i++){lines.push(jj.textContent);timers.get(27000)()}
 assert.equal(new Set(lines).size,24);
 assert.ok(lines.every(x=>x.startsWith('🎄 JJ avisa: ')));
 assert.notEqual(lines.at(-1),jj.textContent);
 const previous=joke.textContent;joke.isConnected=false;
 timers.get(18000)();assert.equal(joke.textContent,previous);
 const fresh={isConnected:true};window.NavidadTVLines.joke(fresh);
 assert.equal(fresh.textContent,previous);
 document.hidden=true;timers.get(18000)();assert.equal(fresh.textContent,previous);
});
