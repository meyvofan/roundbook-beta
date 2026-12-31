'use strict';
function cloneCard(item){
 const card={...item,id:[item.map,item.tab,item.team,'local-'+crypto.randomUUID()].join('/')};
 if(!item.tracks&&item.routes&&item.map!=='anubis'){
  card.template=item.template||item.id;
  card.counts=item.counts||(item.routes.length===1?[5]:[3,2]);
 }
 return cleanItem(card);
}
function makePacket(item,all){
 const card=cloneCard(item),attachments=[];
 if(card.links)card.links=card.links.map(k=>{
  const n=all.find(e=>e.tab==='nades'&&(e.ref||e.id)===k);
  if(!n)throw Error('Граната удалена. Обнови список гранат в редакторе.');
  if(!n.custom&&defaults.some(d=>(d.ref||d.id)===k))return k;
  const attached=cloneCard(n);
  attachments.push(attached);
  return attached.id;
 });
 return {card,attachments};
}
function readPacket(data){
 const card=cloneCard(cleanItem(data.card));
 if(!Array.isArray(data.attachments)||data.attachments.length>40)throw Error();
 const extra=data.attachments.map(cleanItem),items=[card];
 for(const [i,k] of (card.links||[]).entries()){
  if(defaults.some(n=>n.tab==='nades'&&(n.ref||n.id)===k))continue;
  const n=extra.find(e=>e.id===k&&e.map===card.map&&e.team===card.team&&e.tab==='nades');
  if(!n)throw Error();
  const attached=cloneCard(n);
  card.links[i]=attached.id;
  items.push(attached);
 }
 if(items.length!==extra.length+1)throw Error();
 return items;
}
async function encodePacket(packet,prefix="rb1."){
 const bytes=new TextEncoder().encode(JSON.stringify(packet));
 if(bytes.length>100000)throw Error('Слишком много данных. Используй экспорт JSON в «Моей библиотеке».');
 const pipe=new Blob([bytes]).stream().pipeThrough(new CompressionStream('deflate'));
 const zip=new Uint8Array(await new Response(pipe).arrayBuffer());
 if(zip.length>24000)throw Error('Слишком много данных. Используй экспорт JSON в «Моей библиотеке».');
 return prefix+btoa(String.fromCharCode(...zip)).replaceAll('+','-').replaceAll('/','_').replace(/=+$/,'');
}
async function decodePacket(code,book=false){
 if(code.length>32004||!/^rb1\.[a-zA-Z0-9_-]+$/.test(code))throw Error();
 const bytes=Uint8Array.from(atob(code.slice(4).replaceAll('-','+').replaceAll('_','/')),c=>c.charCodeAt(0));
 const pipe=new Blob([bytes]).stream().pipeThrough(new DecompressionStream('deflate'));
 const output=new Uint8Array(100000);
 let size=0;
 const reader=pipe.getReader();
 while(true){
  const {done,value}=await reader.read();
  if(done)break;
  if(size+value.length>output.length){await reader.cancel();throw Error()}
  output.set(value,size);size+=value.length;
 }
 const data=JSON.parse(new TextDecoder('utf-8',{fatal:true}).decode(output.subarray(0,size)));
 return book?readBook(data):readPacket(data);
}
function myRounds(){openLibrary('items','calls')}
async function shareCard(item){
 const address=new URL(location.href);address.searchParams.delete('admin');address.hash='';
 const base=address.href;
 const online=/^https?:$/.test(location.protocol);
 if(online&&!item.custom)return copy(base+'#'+item.id);
 try{
  const packet=makePacket(item,entries),code=await encodePacket(packet);
  const url=base+'#'+code,link=online&&url.length<=8000;
  modal('Поделиться',`<p><b>${esc(item.title)}</b></p>
  <p>Получатель увидит копию карточки${packet.attachments.length?' и прикреплённые личные гранаты ('+packet.attachments.length+')':''}. Дальнейшие правки останутся у тебя.</p>
  <p class="note">${link?'Копию откроет любой, у кого есть ссылка. Если мессенджер обрезает её, передай часть после # как код.':'Отправь код другу. В той же версии Roundbook он сможет выбрать «Моя библиотека» → «Открыть по коду».'}</p>
  <div class="fields"><textarea rows="3" readonly aria-label="Код или ссылка" id="outgoing"></textarea></div>
  <button class="new" id="send">${icon('link')} Скопировать ${link?'ссылку':'код'}</button>`);
  $('#outgoing').value=link?url:code;
  $('#send').onclick=async()=>{
   try{await navigator.clipboard.writeText($('#outgoing').value);$('#send').textContent='Скопировано'}
   catch{$('#outgoing').select();$('#send').textContent='Скопируй выделенный текст'}
  };
 }catch(e){modal('Не удалось поделиться','<p>'+esc(e.message)+'</p>')}
}
async function receiveCard(code,fromURL=false){
 try{
  if(code.startsWith('rbk1.')){
   const pack=await decodePacket('rb1.'+code.slice(5),true);
   if(!fromURL||location.hash==='#'+code)previewBook(pack);
   return;
  }
  const items=await decodePacket(code),[card]=items;
  if(fromURL&&location.hash!=='#'+code)return;
  if(managing)return notice('Выйди из режима администратора для импорта в личные материалы.');
  const {map,team,site,tab,title,voice,steps,plan,roles,links}=card;
  const highlights=links?.map(k=>[...items,...defaults].find(n=>(n.ref||n.id)===k).title)||[];
  const template=defaults.find(d=>d.id===card.template);
  const routes=card.tracks?.map(trackLine)||card.lanes?.map(k=>lanesAU[k][1])||(template?.legacy||template)?.routes||[];
  const pins=card.marks||[card.origin,card.zone].filter(Boolean);
  modal('Тебе прислали материал',`
   <p class="note">${maps[map].name} · ${team} · ${site} · ${tabs[tab]}</p>
   <h3>${esc(title)}</h3><p>${esc(voice)}</p>
   <svg class="roundPreview" viewBox="0 0 400 400" aria-label="Превью тактики">
   <image href="${map==='nuke'&&(card.floor==='lower'||site==='B'&&!routes.length)?'lower':map}.png" width="400" height="400"/>
   ${routes.map((r,i)=>'<polyline points="'+r+'" stroke="'+trackColors[i]+'" stroke-width="1.5" fill="none"/>').join('')}
   ${card.tracks?trackFrame(compileTracks(card.tracks),card.tracks,0):''}
   ${pins.map(([x,y],i)=>'<circle cx="'+x+'" cy="'+y+'" r="9" stroke="#111" stroke-width="2" fill="'+(i?blue:green)+'"/>').join('')}</svg>
   ${card.tracks?shotList(compileTracks(card.tracks)):''}
   <ol>${steps.map(t=>'<li>'+esc(t)+'</li>').join('')}</ol>
   ${roles.length?'<h3>Роли</h3>'+roles.map(r=>'<p>'+esc(r)+'</p>').join(''):''}
   ${highlights.length?'<h3>Гранаты</h3><p>'+esc(highlights.join(' · '))+'</p>':''}
   ${plan?'<h3>План Б</h3><p>'+esc(plan)+'</p>':''}
   <p class="note">В браузере сохранится отдельная копия. Существующие записи останутся без изменений.</p>
   <p id="receiveError" role="alert"></p><button class="new" id="addRound">Сохранить в мою библиотеку</button>`);
  $('#addRound').onclick=async ev=>{
   const button=ev.currentTarget;button.disabled=true;
   try{await persist([...changes,...items]);go(entries.find(e=>e.id===card.id));notice('Копия сохранена')}
   catch(e){button.disabled=false;$('#receiveError').textContent=e.message}
  };
 }catch{modal('Код не распознан','<p>Проверь, что ссылка или код скопированы полностью. Твои материалы не изменились.</p>')}
}
function checkIncoming(){
 if(/^#rbk?1\./.test(location.hash))receiveCard(location.hash.slice(1),true);
}
window.addEventListener('hashchange',checkIncoming);
checkIncoming();
