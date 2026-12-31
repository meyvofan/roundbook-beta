const vm=require('node:vm'),fs=require('node:fs'),assert=require('node:assert/strict');
const src=['maps.js','lineups.js','ancient.js','anubis.js','navigation-data.js','navigation.js','timing.js','setplays.js','plays.js','tactics.js','editor.js','admin.js','books.js','accounts.js','review.js','app.js','rounds.js'].map(file=>fs.readFileSync(file,'utf8')).join('\n');
function app(){
 const nodes={},store=new Map();
 function find(k){if(k.startsWith('meta'))return null;return nodes[k]??={innerHTML:'',classList:{toggle(){},contains(){return false}},style:{setProperty(){}},querySelector(){return null},querySelectorAll(){return []},showModal(){this.open=true},close(){this.open=false},setAttribute(){}}}
 const context={window:{addEventListener(){}},document:{body:find('body'),querySelector:find,querySelectorAll:()=>[],addEventListener(){}},location:{href:'https://example.test/roundbook-beta/',protocol:'https:',hash:''},localStorage:{getItem:k=>store.get(k),setItem:(k,v)=>store.set(k,v)},crypto,URL,CompressionStream,DecompressionStream,Blob,Response,btoa,atob,TextEncoder,TextDecoder,console,structuredClone,cancelAnimationFrame(){},clearTimeout(){},setTimeout(fn,delay){context.timer={fn,delay}}};
 vm.runInNewContext(src+`;this.result={showMaps,myRounds,shareCard,receiveCard,cloneCard,persist,render,loadCards,current,all:()=>entries,mine:()=>changes}`,context);
 return {...context.result,find,context,store};
}
(async()=>{
 const a=app(),b=app();
 assert.match(a.find('#tools').innerHTML,/Моя библиотека/);
 assert.equal(a.find('#home').hidden,false);
 assert.match(a.find('#featured').innerHTML,/#anubis\/calls\/T\/B/);
 const slides=new Set(),sketches=new Set();
 for(let i=0;i<7;i++){
  const html=a.find('#featured').innerHTML;
  const id=html.match(/href="#([^"]+)"/)[1];
  assert.ok(a.all().some(e=>e.id===id),id);
  slides.add(id.split('/')[0]);
  sketches.add(html.split('</svg>')[0]);
  assert.equal(a.context.timer.delay,5000);
  a.context.timer.fn();
 }
 assert.equal(slides.size,7);
 assert.equal(sketches.size,7);
 assert.match(a.find('#featured').innerHTML,/#anubis\/calls\/T\/B/);
 for(const tab of ['calls','nades','positions','tips']){
  assert.ok(a.find('#category').innerHTML.includes('data-category="'+tab+'"'));
  a.showMaps(tab);
  const links=[...a.find('#mapCards').innerHTML.matchAll(/href="#([^"]+)"/g)];
  assert.equal(links.length,7);
  for(const [,id] of links)assert.ok(a.all().some(e=>e.id===id&&e.tab===tab),id);
 }
 a.myRounds();
 const x=a.cloneCard(a.current);
 x.title='Выход B, наш вариант';
 await a.persist([x]);a.myRounds();
 assert.ok(a.find('#personalRows').innerHTML.includes(x.title));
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
 assert.ok(b.find('#personalRows').innerHTML.includes(x.title));
 for(const item of a.all()){
  a.context.location.hash='#'+item.id;
  a.render();
  assert.equal(a.find('#home').hidden,true);
  const board=a.find('#board').innerHTML;
  if(item.tab==='nades'){
   assert.match(board,/id="flightFrame"/,item.id);
   assert.match(board,/data-action="play"/,item.id);
   assert.ok(a.find('#detail').innerHTML.includes(item.from),item.id);
   const slider=a.find('.controls input');
   for(const t of [0,.5,1]){
    slider.oninput({target:{value:t*1000}});
    const [x,y]=item.origin.map((v,i)=>v+(item.zone[i]-v)*t);
    assert.ok(a.find('#flightFrame').innerHTML.includes('translate('+x+' '+y+')'),item.id);
   }
  }
  assert.doesNotMatch(board,/fill="undefined"|background:undefined/,item.id);
  if(item.id==='dust2/calls/T/A'){
   for(const name of ['Т-спавн','КТ-спавн','Головы','Окно','Тоннель','Темное','Нишка','Пески','Титаник','Мид','Бокс','Пальма','Суицид','Банка','Такси','Яма','Шорт','Длина','Кар','Гендальф','Гусь'])
    assert.ok(board.includes('>'+name+'</text>'),name);
   assert.doesNotMatch(board,/>КТ<\/text>/);
  }
  if(item.id==='inferno/calls/T/B'){
   for(const name of ['Т-спавн','КТ-спавн','Гробы','Церковь','Тройка','Банан','Старт','Мид','Арка','Лонг','Библиотека','Кухня','Секонд','Бойлер','Шорт','Палас','Большие','Единица','Цемент'])
    assert.ok(board.includes('>'+name+'</text>'),name);
   assert.doesNotMatch(board,/>(Яма|КТ|Ковры)<\/text>/);
  }
  if(item.id==='ancient/calls/T/B'){
   for(const name of ['КТ-спавн','Т-спавн','Темпл','Фаер','Штаны','Пончик','Мид','Старт','Девятка','Редрум','Темное','Светлое','Кейв','Рампа'])
    assert.ok(board.includes('>'+name+'</text>'),name);
   assert.doesNotMatch(board,/>(Мейн|Красная|Пещера)<\/text>/);
  }
  if(item.id==='mirage/calls/T/B'){
   for(const name of ['КТ-спавн','Т-спавн','Дом Б','Форест','Джангл','Андер','Пит','Тикет'])assert.ok(board.includes('>'+name+'</text>'),name);
   assert.doesNotMatch(board,/>(Апсы|Рампа|Билет)<\/text>/);
  }
  if(!item.marks)continue;
  const pins=[...board.matchAll(/class="player".*?r="8" fill="(#[0-9a-f]{6})".*?>([1-5])<\/text>/gi)];
  assert.equal(pins.length,item.marks.length,item.id);
  assert.equal(new Set(pins.map(m=>m[1])).size,pins.length,item.id);
  pins.forEach((p,i)=>assert.equal(+p[2],i+1,item.id));
 }
 console.log('2 isolated stores: link, preview, confirmation, reload and render OK');
})().catch(err=>{console.error(err);process.exitCode=1});

{
 const {context,find}=app();
 const input=find('dialog input');
 input.focus=()=>{};
 input.value='камера';
 vm.runInNewContext('browse(false)',context);
 const results=find('#results').innerHTML;
 assert.match(results,/Камера у A/);
 input.value='дорожка';
 input.oninput();
 assert.equal(find('#results').innerHTML,results);
 const labels=vm.runInNewContext("labels('anubis')",context);
 for(const name of ['Мейн B','Мейн А','Хевен','Вода','Стеирс','Темпл','Т Спавн','КТ Спавн','Окно','Рукав']){
  assert.equal(labels.split('>'+name+'</text>').length,2,name);
 }
 for(const [name,alias] of [['Мейн B','Ворота'],['Мейн А','A-мейн'],['Хевен','Heaven'],['Вода','Лодки'],['Стеирс','T-лестница'],['Темпл','Храм'],['Темпл','Дворец']]){
  input.value='anubis '+alias;
  input.oninput();
  const hits=find('#results').innerHTML;
  assert.match(hits,/<button/);
  input.value='anubis '+name;
  input.oninput();
  if(name.startsWith('Мейн'))assert(hits.includes(name),alias);
  else assert.equal(find('#results').innerHTML,hits,alias);
 }
}

const test=require('node:test');
test('Просмотр на карте · состав стратбука, связанные гранаты и личная библиотека',async()=>{
 const a=app(),ctx=a.context;
 const call=a.all().find(e=>e.tracks&&e.links?.some(k=>a.all().some(n=>(n.ref||n.id)===k&&n.origin)));
 const {ids,items}=ctx.collectCards([call],false);
 const outside=a.cloneCard(a.current);
 outside.title='Вне подборки';
 const book={id:crypto.randomUUID(),title:'Тест <A>',ids};
 await ctx.saveBook(book,[outside,...items]);
 ctx.location.hash='#book/'+book.id+'/'+ids[0];
 a.render();
 assert.match(a.find('#workspace').innerHTML,/Тест &lt;A&gt;/);
 assert.doesNotMatch(a.find('#side').innerHTML,/Вне подборки/);
 assert.match(a.find('#side').innerHTML,/К тактике/);
 assert.match(a.find('#board').innerHTML,/id="path0"/);
 const nade=items.find(n=>n.origin);
 ctx.location.hash='#book/'+book.id+'/'+nade.id;
 await a.loadCards();
 assert.match(a.find('#board').innerHTML,/<line x1=/);
 assert.equal(a.find('#workspace').hidden,false);
 ctx.location.hash='#'+outside.id;
 a.render();
 assert.match(a.find('#workspace').innerHTML,/Мои материалы/);
 assert.match(a.find('#side').innerHTML,/Вне подборки/);
 ctx.location.hash='#'+call.id;
 a.render();
 assert.equal(a.find('#workspace').hidden,true);
 assert.doesNotMatch(a.find('#side').innerHTML,/Вне подборки/);
});
test('Стратбук · порядок, общая граната, обмен, восстановление и отказ от битых вложений',async()=>{
 const a=app(),b=app(),ctx=a.context;
 const call=a.all().find(x=>x.tab==='calls'&&x.links?.length&&x.tracks);
 const grenade=a.all().find(x=>(x.ref||x.id)===call.links[0]);
 const two={...call,id:call.id+'-other',title:'Второй раунд'};
 const {ids,items}=ctx.collectCards([call,grenade,two],false);
 const book={id:crypto.randomUUID(),title:'Команда',note:'Порядок важен',ids};
 await ctx.saveBook(book,items);
 await a.loadCards();
 const pack=ctx.makeBook(book);
 assert.equal(pack.items.length,2+call.links.length);
 const code=await ctx.encodePacket(pack,'rbk1.');
 await b.receiveCard(code);
 assert.equal(b.mine().length,0);
 assert.match(b.find('#dialog').innerHTML,/Команда/);
 await b.find('#importBook').onclick({preventDefault(){}});
 await b.loadCards();
 const imported=JSON.parse(b.store.get('roundbook-personal-2')).books[0];
 assert.notEqual(imported.id,book.id);
 assert.equal(imported.note,book.note);
 const [first,nade,last]=b.context.bookCards(imported);
 assert.equal(first.links[0],nade.id);
 assert.equal(last.links[0],nade.id);
 assert.equal(last.title,two.title);
 assert.equal(JSON.stringify(first.tracks),JSON.stringify(call.tracks));
 assert.equal(JSON.stringify(first.roles),JSON.stringify(call.roles||[]));
 assert.ok(imported.ids.every(k=>!ids.includes(k)));
 await assert.rejects(b.persist(b.mine().filter(x=>x.id!==nade.id)),/недоступные/);
 assert.throws(()=>ctx.readBook({...pack,items:pack.items.filter(x=>x.tab!=='nades')}));
 assert.throws(()=>ctx.readBook({...pack,ids:[pack.ids[1]]}));
 assert.throws(()=>ctx.readBook({...pack,items:[...pack.items,pack.items[0]]}));
 const restored=app();
 restored.context.library();
 const json=JSON.stringify({format:'roundbook-2',items:a.mine(),books:[book]});
 await restored.find('#restore').onchange({target:{files:[{size:json.length,text:async()=>json}]}});
 await restored.find('#merge').onclick();
 assert.deepEqual(JSON.parse(restored.store.get('roundbook-personal-2')).books[0].ids,Array.from(ids));
});
test('Личные версии · при нехватке места доступен экспорт, исходник сохранён',async()=>{
 const a=app(),key='roundbook-personal-2',storage=a.context.localStorage;
 const raw=JSON.stringify({revision:1,items:[a.context.cleanItem(a.current)]});
 a.store.set(key,raw);
 const write=storage.setItem;
 storage.setItem=()=>{throw Error('quota')};
 await a.loadCards();
 assert.equal(a.store.get(key),raw);
 assert.equal(a.context.canEdit(),true);
 assert.equal(a.mine()[0].sourceId,a.current.id);
 await assert.rejects(a.persist(a.mine()),/quota/);
 storage.setItem=write;
 await a.persist(a.mine());
 assert.equal(a.store.get(key+'-before-split'),raw);
 assert.equal(JSON.parse(a.store.get(key)).revision,2);
});
test('Личные версии · перенос всех типов, связи, повторная загрузка и резервная копия',async()=>{
 const a=app(),originals=a.all().slice(),key='roundbook-personal-2';
 const legacy=originals.map(e=>a.context.cleanItem({...e,counts:e.counts||(e.routes?.length===1?[5]:[3,2])}));
 const raw=JSON.stringify({revision:7,items:legacy});
 a.store.set(key,raw);
 a.store.set('roundbook-saved',JSON.stringify([originals[0].id]));
 await a.loadCards();
 assert.equal(a.store.get(key+'-before-split'),raw);
 const saved=a.store.get(key);
 assert.equal(JSON.parse(saved).revision,8);
 assert.equal(new Set(a.all().map(x=>x.id)).size,2*originals.length);
 const copies=new Map(a.all().filter(x=>x.custom).map(x=>[x.sourceId,x]));
 const refs=new Map(originals.filter(e=>e.tab==='nades').map(e=>[e.ref||e.id,e.id]));
 for(const e of originals){
  const c=copies.get(e.id);
  assert.ok(c,e.id);
  assert.notEqual(c.id,e.id);
  assert.equal(c.title,e.title);
  if(e.routes)assert.equal(JSON.stringify(c.routes),JSON.stringify(e.routes),e.id);
  for(const [i,k] of (e.links||[]).entries())assert.equal(c.links[i],copies.get(refs.get(k)).id);
 }
 await a.loadCards();
 assert.equal(a.store.get(key),saved);
 assert.equal(a.store.get('roundbook-saved'),JSON.stringify([originals[0].id]));
 assert.deepEqual(Array.from(a.context.separatePersonal(legacy,a.mine()),x=>x.id),Array.from(a.mine(),x=>x.id));
});
test('Личные версии · редактирование, удаление и восстановление JSON в другом браузере',async()=>{
 const a=app(),b=app(),base=a.current;
 await a.persist([{...base,title:'Моя версия'}]);
 const copy=a.mine()[0];
 assert.equal(copy.sourceId,base.id);
 assert.equal(a.all().find(x=>x.id===base.id).title,base.title);
 assert.equal(b.all().find(x=>x.id===base.id).title,base.title);
 await a.persist([{...copy,title:'Правка'}]);
 const json=JSON.stringify({format:'roundbook-2',items:a.mine()});
 b.context.library();
 await b.find('#restore').onchange({target:{files:[{size:json.length,text:async()=>json}]}});
 await b.find('#merge').onclick();
 await a.persist([]);
 assert.equal(a.all().some(e=>e.id===copy.id),false);
 assert.equal(b.all().find(e=>e.id===copy.id).title,'Правка');
 assert.equal(b.mine()[0].sourceId,base.id);
 assert.equal(a.all().find(e=>e.id===base.id).title,base.title);
});
const track=(count,y)=>({count,points:[[0,y,1,1],[36,y,.5,3],[54,y,1,0]],throws:[]});
const flash={player:1,kind:'Флеш',at:4,flight:2,target:[120,150]};
test('Разный темп, паузы и перемотка через бросок',()=>{
 const {context}=app(),tracks=[track(3,10),track(2,50)];
 tracks[0].throws.push(flash);
 tracks[1].points=[[0,50,2,0],[360,50,1,0]];
 const plan=context.compileTracks(tracks),[a,b]=plan.paths;
 assert.equal(a.position(.5)[0],0);
 assert.equal(a.position(2)[0],18);
 assert.equal(a.position(4)[0],36);
 assert.equal(b.position(4)[0],144);
 assert.equal(a.position(7)[0],45);
 assert.equal(a.position(10)[0],54);
 assert.equal(plan.duration,10);
 assert.equal(plan.shots[0].origin[0],36);
 const frame=time=>context.trackFrame(plan,tracks,time);
 const flight=frame(5);
 assert.match(frame(4.1),/>Флеш<\/text>/);
 assert.doesNotMatch(flight,/Флеш/);
 assert.doesNotMatch(frame(6),/Флеш/);
 assert.match(flight,/cx="78" cy="80"/);
 assert.match(frame(6),/fill-opacity/);
 assert.doesNotMatch(frame(7),/Флеш/);
 assert.doesNotMatch(frame(3.9),/Флеш/);
 assert.equal(frame(5),flight);
});
for(const counts of [[2,2,1],[3,1,1],[1,1,1,1,1]]){
 test('Сохранение, обмен и повторное открытие '+counts.join('+'),async()=>{
  const a=app(),b=app(),card=a.cloneCard(a.current);
  card.tracks=counts.map((n,k)=>track(n,30*k));
  card.tracks.at(-1).throws.push({...flash,kind:'Дым'});
  await a.persist([card]);
  await a.loadCards();
  const saved=a.all().find(e=>e.id===card.id);
  assert.equal(saved.routes.length,counts.length);
  assert.equal(saved.lanes,undefined);
  await a.shareCard(saved);
  await b.receiveCard(a.find('#outgoing').value.split('#')[1]);
  assert.match(b.find('#dialog').innerHTML,/№5/);
  assert.equal(b.mine().length,0);
  await b.find('#addRound').onclick({currentTarget:{}});
  await b.loadCards();
  const copy=b.mine()[0];
  assert.notEqual(copy.id,card.id);
  assert.deepEqual(structuredClone(copy.tracks),card.tracks);
  b.context.location.hash='#'+copy.id;b.render();
  assert.equal((b.find('#board').innerHTML.match(/id="path/g)||[]).length,counts.length);
  assert.equal(b.find('.controls output').textContent,'0:00 / 0:24');
  assert.match(b.find('#detail').innerHTML,/№5/);
  const list=a.context.shotList(a.context.compileTracks(card.tracks),true);
  assert.match(list,/Последовательность гранат/);
  assert.match(list,/1\.<\/span> Дым/);
  assert.doesNotMatch(list,/полёт|\d с[ <]/);
 });
}
test('Проверка состава, точек, скорости и бросков при импорте',()=>{
 const a=app(),card=a.cloneCard(a.current);
 const check=tracks=>a.context.cleanItem({...card,tracks});
 for(const bad of [{count:4},{points:[]},{points:[[401,4,1,0]]},{points:[[0,0,0,1]]},{points:[[0,0,1,-1]]}]){
  assert.throws(()=>check([{...track(5,2),...bad}]));
 }
 for(const bad of [{kind:'unknown'},{player:6},{at:-1},{flight:0},{target:[1,Infinity]}]){
  assert.throws(()=>check([{...track(5,2),throws:[{...flash,...bad}]}]));
 }
 assert.throws(()=>check([{...track(5,2),throws:Array(5).fill(flash)}]));
});
test('Старые коллы можно преобразовать без изменения оригинала',()=>{
 const a=app();
 for(const old of a.all().filter(e=>e.tab==='calls')){
  const tracks=a.context.startTracks(old,old.map,old.team,old.site);
  const c=a.context.cleanItem({...old,tracks});
  const copy=a.cloneCard({...old,...c});
  assert.equal(copy.tracks.reduce((sum,t)=>sum+t.count,0),old.roster||5);
  if(old.tracks)assert.notEqual(tracks,old.tracks);
 }
});

test('Панель · права, личные данные, конфликт версий и общий каталог',async()=>{
 const a=app(),b=app(),ctx=a.context;
 const secret=['github','pat','test'].join('_');
 const draft={...a.cloneCard(a.current),title:'Версия владельца'};
 await a.persist([draft]);
 const personal=a.store.get('roundbook-personal-2');
 const home='https://meyvofan.github.io/roundbook-beta/';
 Object.assign(ctx.location,{origin:new URL(home).origin,href:home,pathname:'/roundbook-beta/'});
 ctx.window.top=ctx.window;ctx.AbortSignal=AbortSignal;
 a.find('#dialog').addEventListener=()=>{};
 a.find('#adminEnter').isConnected=true;
 let sha='one',owner=false,write=false,puts=0;
 let snapshot={revision:0,items:[]};
 ctx.fetch=async(url,opt)=>{
  assert.equal(new URL(url).origin,'https://api.github.com');
  assert.equal(opt.headers.Authorization,'Bearer '+secret);
  assert(!url.includes(secret));
  if(url.endsWith('/user'))return Response.json({login:owner?'meyvofan':'visitor'});
  if(url.endsWith('/roundbook-beta'))return Response.json({permissions:{push:write}});
  if(opt.method==='PUT'){
   assert.equal(url,'https://api.github.com/repos/meyvofan/roundbook-beta/contents/catalog.json');
   const body=JSON.parse(opt.body);
   assert.equal(body.branch,'main');assert.equal(body.sha,sha);
   snapshot=JSON.parse(Buffer.from(body.content,'base64').toString('utf8'));
   assert(!JSON.stringify(snapshot).includes(secret));
   puts++;
   return Response.json({content:{sha:'two'}});
  }
  return Response.json({sha,encoding:'base64',content:Buffer.from(JSON.stringify(snapshot)).toString('base64')});
 };
 const admin=vm.runInNewContext('publisher',ctx);
 admin.login();
 const login=async()=>{a.find('#adminKey').value=secret;await a.find('#adminEnter').onclick()};
 await login();assert.match(a.find('#adminError').textContent,/владелец/);
 owner=true;await login();assert.match(a.find('#adminError').textContent,/прав/);
 write=true;await login();
 assert.equal(vm.runInNewContext('managing',ctx),true);
 assert.equal(a.mine().length,0);
 assert.equal(a.find('#adminKey').value,'');
 const edited={...a.current,title:'Новая общая тактика'};
 await a.persist([edited]);
 assert.equal(puts,0);assert.equal(admin.count(),1);
 admin.panel();sha='changed';
 await a.find('#adminPublish').onclick();
 assert.equal(puts,0);assert.equal(admin.count(),1);
 assert.match(a.find('#adminError').textContent,/другой вкладке/);
 sha='one';await a.find('#adminPublish').onclick();
 assert.equal(puts,1);assert.equal(admin.count(),0);
 assert.equal(snapshot.items.length,1);assert.equal(snapshot.revision,1);
 assert.equal(a.store.get('roundbook-personal-2'),personal);
 admin.panel();
 a.find('#adminLeave').onclick({target:{dataset:{}}});
 assert.equal(a.mine()[0].title,draft.title);
 assert.throws(()=>admin.stage([]));
 b.context.AbortSignal=AbortSignal;
 b.context.fetch=async(url,opt)=>{
  assert.equal(url,'./catalog.json');assert.equal(opt.headers,undefined);
  return Response.json(snapshot);
 };
 await b.loadCards();
 assert.equal(b.all().find(e=>e.id===edited.id).title,edited.title);
 assert.equal(b.mine().length,0);
});

test('Личные папки, теги и черновики · фильтры, JSON и приватность при обмене',async()=>{
 const a=app(),ctx=a.context;
 const x=a.cloneCard(a.current),y=a.cloneCard(a.current);
 x.title='Первый';y.title='Второй';
 Object.assign(x,ctx.readPersonalFields({folder:'  Матч <1> ',tags:'Ретейк, ретейк, , тест',status:'draft'}));
 await a.persist([x,y]);
 await a.loadCards();a.myRounds();
 const html=()=>a.find('#personalRows').innerHTML;
 assert.match(html(),/Матч &lt;1&gt;/);
 assert.match(html(),/Черновик/);
 for(const [k,v] of [['filterFolder',':Матч <1>'],['filterTag',':ретейк'],['filterStatus','draft']]){
  const el=a.find('#'+k);
  el.value=v;el.onchange();
  assert.match(html(),/Первый/);assert.doesNotMatch(html(),/Второй/);
  el.value='';
 }
 a.find('#bookQuery').value='ретейк';a.find('#bookQuery').oninput();
 assert.doesNotMatch(html(),/Второй/);
 const restored=app();restored.context.library();
 const json=JSON.stringify({format:'roundbook-2',items:a.mine()});
 await restored.find('#restore').onchange({target:{files:[{size:json.length,text:async()=>json}]}});
 await restored.find('#merge').onclick();
 const item=restored.mine()[0];
 assert.equal(item.folder,'Матч <1>');assert.equal(item.draft,true);
 assert.deepEqual(Array.from(item.tags),['ретейк','тест']);
 for(const shared of [ctx.makePacket(x,a.all()),ctx.makeBook({title:'Игра',note:'',ids:[x.id]})]){
  assert.doesNotMatch(JSON.stringify(shared),/"(folder|tags|draft)":/);
 }
 assert.throws(()=>ctx.personalLabels({tags:['a'.repeat(33)]}),/тег/);
 assert.equal(JSON.stringify(ctx.readPersonalFields({folder:' ',tags:'',status:'ready'})),'{}');
});

test('Разделы библиотеки · счётчики, группы без меток и черновики',async()=>{
 const a=app(),ctx=a.context,dialog=()=>a.find('#dialog').innerHTML;
 ctx.openLibrary();
 for(const name of ['Папки','Теги','Черновики'])assert.ok(dialog().includes(name));
 const x={...a.cloneCard(a.current),title:'Идея',folder:'<Матч>',tags:['команда','игра'],draft:true};
 const y={...a.cloneCard(a.current),title:'Готовый'};
 await a.persist([x,y]);
 ctx.openLibrary('folders');
 assert.match(dialog(),/&lt;Матч&gt;/);assert.match(dialog(),/Без папки/);
 ctx.openLibrary('tags');
 assert.match(dialog(),/#игра/);assert.match(dialog(),/Без тегов/);
 for(const [view,group] of [['folders','<Матч>'],['tags','команда'],['drafts',undefined]]){
  ctx.openLibrary(view,'',{},group);
  assert.match(a.find('#personalRows').innerHTML,/Идея/);
  assert.doesNotMatch(a.find('#personalRows').innerHTML,/Готовый/);
 }
 ctx.openLibrary('folders','',{},'');
 assert.match(a.find('#personalRows').innerHTML,/Готовый/);
 assert.doesNotMatch(a.find('#personalRows').innerHTML,/Идея/);
});

test('Supabase · вход, перенос только с согласием, две версии и выход',async()=>{
 const a=app(),card={...a.cloneCard(a.current),folder:'Матч',tags:['эко'],draft:true};
 const book={id:crypto.randomUUID(),title:'Игры',note:'',ids:[card.id]};
 await a.persist([card],[book]);
 vm.runInContext('fav.add(personal.items[0].id)',a.context);
 const before=JSON.stringify([...a.store]);
 let row=null,codeSent=false;
 const client={
  auth:{
   async signInWithOtp({email,options}){codeSent=email==='me@example.org'&&options.emailRedirectTo==='https://example.test/';return {}},
   async exchangeCodeForSession(code){return codeSent&&code==='valid'?{data:{user:{id:'me',email:'me@example.org'}}}:{error:true}},
   async signOut({scope}){assert.equal(scope,'local');return {}}
  },
  from(table){
   assert.equal(table,'roundbook_libraries');
   let insert,update;
   const filters={};
   return {
    select(){return this},eq(k,v){filters[k]=v;return this},
    insert(value){insert=value;return this},update(value){update=value;return this},
    async maybeSingle(){
     if(insert){
      assert.equal(insert.owner_id,'me');
      if(row)return {error:{code:'23505'}};
      row={...insert,revision:1};
     }else{
      assert.equal(filters.owner_id,'me');
      if(update){
       if(filters.revision!==row.revision)return {data:null};
       row={...row,...update};
      }
     }
     return {data:structuredClone(row)};
    }
   };
  }
 };
 const first=a.context.roundbookAccount(client),second=a.context.roundbookAccount(client);
 await assert.rejects(first.load(),/войди/);
 await first.requestLink('me@example.org','https://example.test/');
 await assert.rejects(first.exchangeLink('expired'),/ссылку/);
 for(const account of [first,second]){
  assert.equal(await account.exchangeLink('valid'),'me@example.org');
  assert.equal(await account.load(),null);
 }
 await assert.rejects(first.importGuest(),/Подтверди/);
 assert.equal(row,null);
 await first.importGuest({confirmed:true});
 await assert.rejects(second.importGuest({confirmed:true}),/другом устройстве/);
 const {library,revision}=await second.load();
 assert.equal(library.books[0].ids[0],card.id);
 assert.equal(library.items[0].draft,true);
 assert.equal(library.items[0].tags[0],'эко');
 assert.equal(library.favorites[0],card.id);
 await assert.rejects(second.importGuest({confirmed:true}),/пустой аккаунт/);
 library.items[0].folder='Новая';
 await second.save(library,revision);
 await assert.rejects(first.save(library,1),/другом устройстве/);
 assert.equal((await first.load()).library.items[0].folder,'Новая');
 await first.signOut();
 await assert.rejects(first.load(),/войди/);
 assert.equal(JSON.stringify([...a.store]),before);
});

test('Аккаунт · сохранение материалов и избранного не меняет гостевое хранилище',async()=>{
 const a=app(),local=a.cloneCard(a.current),remote=a.cloneCard(a.current);
 await a.persist([local]);
 const guest=a.store.get('roundbook-personal-2');
 const saved=[];
 const account={email:'test@example.org',api:{save:async(data,rev)=>{saved.push({data,rev});return rev+1}}};
 a.context.showAccountLibrary(account,{revision:5,library:{items:[remote],books:[],favorites:[remote.id]}});
 assert.equal(a.mine()[0].id,remote.id);
 assert.match(a.find('#dialog').innerHTML,/test@example.org/);
 await a.persist([{...remote,folder:'Планы'}]);
 assert.equal(saved[0].rev,5);
 assert.equal(saved[0].data.items[0].folder,'Планы');
 assert.equal(saved[0].data.favorites[0],remote.id);
 account.api.save=async()=>{throw Error('Конфликт версий')};
 await assert.rejects(a.persist([]),/Конфликт/);
 assert.equal(a.mine().length,1);
 assert.equal(a.store.get('roundbook-personal-2'),guest);
});

test('Supabase SDK · переход из письма в другую вкладку, сеанс остаётся в памяти',async()=>{
 const sdk=vm.runInThisContext('(function(){'+fs.readFileSync('vendor/supabase-2.121.0.js','utf8')+';return supabase})()');
 const a=app(),storage=a.context.localStorage;
 storage.removeItem=k=>a.store.delete(k);
 const pending=[];
 async function fakeFetch(url,options){
  pending.push(new URL(url).pathname);
  const body=JSON.parse(options.body);
  if(url.includes('/otp')){
   assert.ok(body.code_challenge);
   assert.equal(new URL(url).searchParams.get('redirect_to').split('?')[0],'https://example.test/');
   return Response.json({});
  }
  assert.ok(url.includes('/token?grant_type=pkce'));
  assert.ok(body.code_verifier);
  assert.equal(body.auth_code,'test-link');
  return Response.json({access_token:'test-session',refresh_token:'test-refresh',expires_in:3600,token_type:'bearer',user:{id:'me',email:'me@example.org'}});
 }
 function tab(){
  const client=sdk.createClient('https://example.supabase.co','test',{global:{fetch:fakeFetch},auth:{
   flowType:'pkce',storageKey:'roundbook-auth-31',storage:a.context.accountStorage(storage),
   autoRefreshToken:false,detectSessionInUrl:false,persistSession:true
  }});
  return a.context.roundbookAccount(client);
 }
 await tab().requestLink('me@example.org','https://example.test/');
 assert.equal(await tab().exchangeLink('test-link'),'me@example.org');
 assert.deepEqual(pending,['/auth/v1/otp','/auth/v1/token']);
 assert.doesNotMatch(JSON.stringify([...a.store]),/test-session|test-refresh/);
});

test('Личный кабинет · никнейм, дата регистрации, проверка владельца и выход',async()=>{
 const a=app(),ctx=a.context;
 const user={id:'owner',email:'player@example.org',created_at:'2026-04-15T10:00:00Z',user_metadata:{nickname:'<invalid>'}};
 let writes=0,logout=false;
 const api=ctx.roundbookAccount({auth:{
  async exchangeCodeForSession(){return {data:{user}}},
  async updateUser({data}){writes++;user.user_metadata=data;return {data:{user}}},
  async signOut({scope}){logout=scope==='local';return {}}
 }});
 await assert.rejects(api.rename('Test'),/в аккаунт/);
 await api.exchangeLink('link');
 assert.equal(api.profile().nickname,'');
 assert.match(api.profile().joined,/2026/);
 for(const invalid of [' ', 'X','<b>Игрок','a'.repeat(25)])await assert.rejects(api.rename(invalid),/Никнейм/);
 assert.equal(writes,0);
 const updated=await api.rename('  Игрок_7  ');
 assert.equal(updated.nickname,'Игрок_7');
 assert.equal(writes,1);
 ctx.showAccountLibrary({api,email:user.email,...updated},{revision:1,library:{items:[],books:[],favorites:[]}});
 ctx.openProfile();
 for(const label of ['Игрок_7',user.email,'2026','Выйти из аккаунта','Стратбуки','Черновики'])assert.ok(a.find('#dialog').innerHTML.includes(label),label);
 assert.match(a.find('#tools').innerHTML,/Игрок_7/);
 await api.signOut();
 assert.equal(logout,true);
 await assert.rejects(api.rename('Other'),/в аккаунт/);
 assert.equal(api.profile().nickname,undefined);
});

test('Сеанс · F5 открывает проверенный аккаунт, выход возвращает гостевые данные',async()=>{
 const a=app(),ctx=a.context,values=new Map();
 const tab={getItem:k=>values.get(k)??null,setItem:(k,v)=>values.set(k,v),removeItem:k=>values.delete(k)};
 ctx.sessionStorage=ctx.window.sessionStorage=tab;
 const storage=ctx.accountStorage(ctx.localStorage,tab);
 storage.setItem('roundbook-auth-31','session-test');
 assert.equal(ctx.accountStorage(ctx.localStorage,tab).getItem('roundbook-auth-31'),'session-test');
 assert.equal(ctx.hasAccountSession(),false);
 const local=a.cloneCard(a.current),remote=a.cloneCard(a.current);
 await a.persist([local]);
 const before=a.store.get('roundbook-personal-2');
 const owner={id:'me',email:'me@example.org',user_metadata:{nickname:'Player_17'}};
 ctx.window.supabase={createClient:()=>({
  auth:{getUser:async()=>({data:{user:owner}})},
  from:()=>({select(){return this},eq(k,v){assert.equal(v,'me');return this},maybeSingle:async()=>({data:{revision:7,library:{format:'roundbook-account-1',items:[remote],books:[],favorites:[remote.id]}}})})
 })};
 tab.setItem('roundbook-auth-31-accepted','yes');
 await a.loadCards();
 assert.equal(a.mine()[0].id,remote.id);
 assert.match(a.find('#tools').innerHTML,/Player_17/);
 assert.equal(a.store.get('roundbook-personal-2'),before);
 assert.equal(a.store.has('roundbook-auth-31'),false);
 ctx.forgetAccount();
 assert.equal(ctx.hasAccountSession(),false);
 assert.equal(values.size,0);
 const b=app();b.context.sessionStorage=tab;b.store.set('roundbook-personal-2',before);
 await b.loadCards();
 assert.equal(b.mine()[0].id,local.id);
});
test('Вход · отдельные подсказки для лимита писем, частых запросов и недоступного адреса',async()=>{
 const a=app();
 for(const [code,re] of [['over_email_send_rate_limit',/через час/],['over_request_rate_limit',/минуту/],['email_address_not_authorized',/участникам/]]){
  const api=a.context.roundbookAccount({auth:{signInWithOtp:async()=>({error:{code}})}});
  await assert.rejects(api.requestLink('me@example.org'),re);
 }
});
