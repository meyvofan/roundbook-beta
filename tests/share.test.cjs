const vm=require('node:vm'),fs=require('node:fs'),assert=require('node:assert/strict');
const context={document:{querySelector(){return null},addEventListener(){}},window:{addEventListener(){}},location:{hash:''},crypto,URL,CompressionStream,DecompressionStream,Blob,Response,btoa,atob,TextEncoder,TextDecoder,console};
const src=['maps.js','lineups.js','ancient.js','anubis.js','navigation-data.js','navigation.js','timing.js','setplays.js','plays.js','tactics.js','editor.js','admin.js','review.js','app.js','rounds.js'].map(file=>fs.readFileSync(file,'utf8').split('const green=')[0]).join('\n');
vm.runInNewContext(src+`;this.result={defaults,cloneCard,makePacket,readPacket,decodePacket,encodePacket,cleanItem,refresh(items){personal.items=items;rebuild();return entries.slice(defaults.length)}}`,context);
const {defaults,cloneCard,makePacket,readPacket,encodePacket,decodePacket,cleanItem,refresh}=context.result;
(async()=>{
 let max=0;
 for(const e of defaults){
  const payload=await encodePacket(makePacket(e,defaults));
  max=Math.max(max,payload.length);
  const items=await decodePacket(payload);
  const [copy]=refresh(items);
  assert.notEqual(copy.id,e.id);
  assert.equal(copy.title,e.title);
  assert.equal(copy.voice,e.voice);
  if(e.routes)assert.equal(JSON.stringify(copy.routes),JSON.stringify(e.routes));
  if(e.links)assert.equal(String(e.links),String(copy.links));
  assert.equal(cleanItem(copy).title,e.title);
 }
 const n=cloneCard(defaults.find(e=>e.map==='anubis'&&e.tab==='nades'&&e.team==='T'));
 const c=cloneCard(defaults.find(e=>e.map==='anubis'&&e.tab==='calls'&&e.team==='T'));
 c.links=[n.id];n.title='Свой дым';c.title='Тест';
 const p=makePacket(c,[n,c]);
 const code=await encodePacket(p),a=await decodePacket(code),b=await decodePacket(code);
 assert.equal(a.length,2);
 assert.equal(a[0].links[0],a[1].id);
 assert.notEqual(a[0].id,b[0].id);
 assert.notEqual(a[1].id,n.id);
 assert.equal(a[1].title,n.title);
 assert.throws(()=>readPacket({...p,attachments:[]}));
 assert.throws(()=>readPacket({...p,card:{...p.card,title:[],id:'not valid'}}));
 await assert.rejects(decodePacket('rb1.weird'));
 await assert.rejects(decodePacket('rb1.'+'a'.repeat(35000)));
 console.log('Round-trip successful for',defaults.length,'cards, longest code',max,'chars. Attachments, new IDs, malformed data checks OK.');
})().catch(err=>{console.error(err);process.exitCode=1});
