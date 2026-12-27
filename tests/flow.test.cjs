const vm=require('node:vm'),fs=require('node:fs'),assert=require('node:assert/strict');
const src=['maps.js','anubis.js','editor.js','app.js','rounds.js'].map(file=>fs.readFileSync(file,'utf8')).join('\n');
function app(){
 const nodes={},store=new Map();
 function find(k){if(k.startsWith('meta'))return null;return nodes[k]??={innerHTML:'',classList:{toggle(){},contains(){return false}},style:{setProperty(){}},querySelector(){return null},querySelectorAll(){return []},showModal(){this.open=true},close(){this.open=false},setAttribute(){}}}
 const context={window:{addEventListener(){}},document:{body:find('body'),querySelector:find,querySelectorAll:()=>[],addEventListener(){}},location:{href:'https://example.test/roundbook-beta/',protocol:'https:',hash:''},localStorage:{getItem:k=>store.get(k),setItem:(k,v)=>store.set(k,v)},crypto,URL,CompressionStream,DecompressionStream,Blob,Response,btoa,atob,TextEncoder,TextDecoder,console,structuredClone,cancelAnimationFrame(){},clearTimeout(){},setTimeout(){}};
 vm.runInNewContext(src+`;this.result={myRounds,shareCard,receiveCard,cloneCard,persist,render,loadCards,current,all:()=>entries,mine:()=>changes}`,context);
 return {...context.result,find,context,store};
}
(async()=>{
 const a=app(),b=app();
 assert.match(a.find('#tools').innerHTML,/Мои раунды/);
 a.myRounds();
 const x=a.cloneCard(a.current);
 x.title='Выход B, наш вариант';
 await a.persist([x]);a.myRounds();
 assert.ok(a.find('#dialog').innerHTML.includes(x.title));
 await a.shareCard(a.all().find(e=>e.id===x.id));
 const url=a.find('#outgoing').value;
 assert.match(url,/^https:\/\/example.test\/roundbook-beta\/#rb1\./);
 await b.receiveCard(url.split('#')[1]);
 assert.ok(b.find('#dialog').innerHTML.includes(x.title));
 assert.equal(b.mine().length,0);
 await b.find('#addRound').onclick({currentTarget:{}});
 assert.equal(b.mine()[0].title,x.title);
 assert.notEqual(b.mine()[0].id,x.id);
 await b.loadCards();b.myRounds();
 assert.ok(b.find('#dialog').innerHTML.includes(x.title));
 for(const item of a.all()){
  a.context.location.hash='#'+item.id;
  a.render();
  const board=a.find('#board').innerHTML;
  assert.doesNotMatch(board,/fill="undefined"|background:undefined/,item.id);
  if(!item.marks)continue;
  const pins=[...board.matchAll(/class="player".*?r="8" fill="(#[0-9a-f]{6})".*?>([1-5])<\/text>/gi)];
  assert.equal(pins.length,item.marks.length,item.id);
  assert.equal(new Set(pins.map(m=>m[1])).size,pins.length,item.id);
  pins.forEach((p,i)=>assert.equal(+p[2],i+1,item.id));
 }
 console.log('2 isolated stores: link, preview, confirmation, reload and render OK');
})().catch(err=>{console.error(err);process.exitCode=1});
