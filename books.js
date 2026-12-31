'use strict';
function cleanBooks(books,items){
 const allowed=new Set(items.map(x=>x.id)),seen=new Set();
 if(!Array.isArray(books)||books.length>100)throw Error('Можно хранить до 100 стратбуков.');
 return books.map(({id,title,note='',ids})=>{
  if(typeof id!=='string'||!/^[a-f0-9-]{36}$/.test(id)||seen.has(id)||typeof title!=='string'||!title.trim()||title.length>64||typeof note!=='string'||note.length>1000)throw Error('Проверь название и описание стратбука.');
  if(!Array.isArray(ids)||ids.length>300||new Set(ids).size!==ids.length||ids.some(k=>!allowed.has(k)))throw Error('В стратбуке есть недоступные материалы.');
  seen.add(id);
  return {id,title:title.trim(),note:note.trim(),ids:[...ids]};
 });
}
function remapBooks(books,before,after){
 const ids=new Map(before.map((x,i)=>[x.id,after[i].id]));
 return books.map(b=>({...b,ids:b.ids.map(k=>ids.get(k))}));
}
function bookCards(book){
 return book.ids.map(id=>personalEntries.find(e=>e.id===id));
}
// A single table for the whole selection keeps repeated grenades shared.
// Private copies are reused only when adding to the local library.
function collectCards(selected,sharing){
 const copies=new Map(),items=[];
 function visit(e){
  if(!e)throw Error('Не найдена связанная граната. Проверь тактику.');
  if(copies.has(e.id))return copies.get(e.id);
  if(!sharing&&e.custom)return e.id;
  const copy=cloneCard(e);
  if(copy.links)copy.links=copy.links.map(k=>visit(entries.find(n=>n.tab==='nades'&&n.map===e.map&&n.team===e.team&&(n.ref||n.id)===k)));
  if(!sharing){
   copy.sourceId=e.id;
   const same=changes.find(({folder,tags,draft,...x})=>x.sourceId===e.id&&JSON.stringify({...x,id:copy.id})===JSON.stringify(copy));
   if(same){copies.set(e.id,same.id);return same.id}
  }
  copies.set(e.id,copy.id);
  items.push(copy);
  return copy.id;
 }
 const ids=[...new Set(selected.map(visit))];
 return {ids,items};
}
function makeBook(book){
 const {ids,items}=collectCards(bookCards(book),true);
 return {format:'roundbook-book-1',title:book.title,note:book.note,ids,items};
}
function readBook(data){
 if(data.format!=='roundbook-book-1'||!Array.isArray(data.items)||!data.items.length||data.items.length>300)throw Error();
 const items=data.items.map(cleanItem);
 const [book]=cleanBooks([{id:crypto.randomUUID(),title:data.title,note:data.note,ids:data.ids}],items);
 const byId=new Map(items.map(e=>[e.id,e])),used=new Set(book.ids);
 if(byId.size!==items.length||items.some(x=>!x.id.includes('/local-')))throw Error();
 const copies=items.map(cloneCard),ids=new Map(items.map((e,i)=>[e.id,copies[i].id]));
 for(const [i,e] of items.entries()){
  if(data.items[i].links!==undefined&&JSON.stringify(e.links)!==JSON.stringify(data.items[i].links))throw Error();
  if(e.links)copies[i].links=e.links.map(k=>{
   const n=byId.get(k);
   if(n?.tab!=='nades'||n.team!==e.team||n.map!==e.map)throw Error();
   used.add(k);
   return ids.get(k);
  });
 }
 if(used.size!==items.length)throw Error();
 return {book:{...book,ids:book.ids.map(k=>ids.get(k))},items:copies};
}
async function saveBook(book,items=[]){
 if(managing||cloud)throw Error('Стратбуки доступны в локальной библиотеке.');
 const books=personal.books.filter(b=>b.id!==book.id);
 await persist([...changes,...items],[book,...books]);
 render();
}
function bookSummary(book){
 const cards=bookCards(book),areas=[...new Set(cards.map(e=>maps[e.map].name))];
 return `<small>${areas.join(' · ')||'Пока пусто'}</small><strong>${esc(book.title)}</strong><span>Тактики ${cards.filter(x=>x.tab==='calls').length} · Гранаты ${cards.filter(x=>x.tab==='nades').length} · Всего ${cards.length}</span>`;
}
function bookModal(title,content){
 modal(title,`<div class="books">${content}<div id="bookError" role="alert"></div></div>`);
}
function bindBook(selector,fn){
 const el=$(selector);
 if(el)el.onclick=async ev=>{
  ev.preventDefault();
  if(el.disabled)return;
  el.disabled=true;
  try{await fn(ev)}catch(err){if($('#bookError'))$('#bookError').textContent=err.message;else notice(err.message)}
  finally{el.disabled=false}
 };
}
function bookGrid(list){
 return `<div class="bookGrid">${list.map(b=>`<button data-book="${b.id}">${bookSummary(b)}</button>`).join('')}</div>`;
}
function libraryGroups(mine,view){
 const counts=new Map();
 for(const e of mine){
  const names=view==='folders'?[e.folder]:e.tags?.length?e.tags:[null];
  for(const name of names)counts.set(name||'',(counts.get(name||'')||0)+1);
 }
 return [...counts].sort(([a],[b])=>a&&b?a.localeCompare(b,'ru'):Number(!a)-Number(!b));
}
function groupTitle(view,name){
 return view==='folders'?name||'Без папки':name?'#'+name:'Без тегов';
}
function sectionHeader(view,mine,groups,group){
 const folders=view==='folders',drafts=view==='drafts';
 const action=folders?'Создать папку':drafts?'В черновики':'Добавить тег';
 const hint=folders?'У каждого материала может быть одна папка. Чтобы переместить его, нажми на метки под карточкой.':drafts?'Чтобы завершить работу над черновиком, нажми на метки под карточкой и выбери «Готово».':'Назначь теги личным материалам. У одной карточки может быть несколько тегов.';
 if(!mine.length)return `<div class="bookEmpty"><h3>${folders?'Папок пока нет':drafts?'Черновиков пока нет':'Тегов пока нет'}</h3><p>Сначала создай материал или добавь копию из общей библиотеки. Затем вернись сюда, чтобы ${folders?'создать папку':drafts?'перенести материал в черновики':'назначить тег'}.</p><button id="toItems" class="primary">Перейти к материалам</button></div>`;
 const bar=`<div class="bookBar"><button class="primary" id="assignGroup">${icon('plus')} ${action}</button><button id="toItems">Все материалы</button></div>`;
 if(drafts)return (mine.every(e=>e.draft)?'':bar)+`<p class="note">${hint}</p>`;
 if(group!==undefined)return `<div class="bookBar"><button id="backGroups">← ${folders?'Все папки':'Все теги'}</button><strong>${esc(groupTitle(view,group))}</strong></div>`;
 return bar+`<p class="note">${groups.some(([name])=>name)?(folders?"Открой папку, чтобы увидеть материалы.":"Выбери тег, чтобы увидеть материалы.") : hint}</p><div class="groupGrid">${groups.map(([name,count],i)=>`<button data-group="${i}"><span>${esc(groupTitle(view,name))}</span><b>${count}</b></button>`).join('')}</div>`;
}
function assignGroup(view,mine){
 const folders=view==='folders',drafts=view==='drafts';
 const pool=drafts?mine.filter(e=>!e.draft):mine;
 const title=folders?'Создать папку':drafts?'Перенести в черновики':'Добавить тег';
 bookModal(title,`<form id="assignForm">
 ${drafts?'':`<div class="fields"><label>${folders?'Название папки':'Название тега'}<input id="groupName" required maxlength="${folders?48:32}" placeholder="${folders?'Например, Матч в пятницу':'Например, ретейк'}"></label></div>`}
 <p class="note">${folders?'Выбранные материалы переместятся в эту папку. Если папка уже есть, они добавятся в неё.':drafts?'Выбери готовые материалы, которые хочешь доработать.':'Выбери материалы для нового тега. Остальные теги сохранятся.'}</p>
 <div class="groupPick">${pool.map((e,i)=>`<label><input type="checkbox" name="member" value="${i}"><span>${esc(e.title)}<small>${maps[e.map].name} · ${e.team} · ${tabs[e.tab]}${e.folder?' · '+esc(e.folder):''}</small></span></label>`).join('')}</div>
 <div class="bookBar"><button class="primary" type="submit">${drafts?'В черновики':folders?'Сохранить папку':'Добавить тег'}</button><button type="button" id="cancelGroup">Отмена</button></div></form>`);
 bindBook('#cancelGroup',()=>openLibrary(view));
 $('#assignForm').onsubmit=async ev=>{
  ev.preventDefault();
  try{
   const name=drafts?'':$('#groupName').value.trim();
   if(!drafts&&!name)throw Error('Введи название.');
   const ids=new Set(new FormData(ev.currentTarget).getAll('member').map(i=>pool[i].id));
   if(!ids.size)throw Error('Выбери хотя бы один материал.');
   await persist(changes.map(e=>!ids.has(e.id)?e:drafts?{...e,draft:true}:folders?{...e,folder:name}:{...e,tags:[...(e.tags||[]),name]}));
   openLibrary(view);
  }catch(err){$('#bookError').textContent=err.message}
 };
}
function openLibrary(view='books',tab='',filters={},group){

 if(managing)return library();
 const list=personal.books,mine=personalEntries.slice().reverse();
 const folders=libraryGroups(mine,'folders'),tags=libraryGroups(mine,'tags'),drafts=mine.filter(e=>e.draft);
 const sections=[['books','Стратбуки',list.length],['items','Материалы',mine.length],['folders','Папки',folders.filter(([n])=>n).length],['tags','Теги',tags.filter(([n])=>n).length],['drafts','Черновики',drafts.length]];
 const groups=view==='folders'?folders:tags;
 if(group!==undefined&&!groups.some(([name])=>name===group))group=undefined;
 const section=view!=='books'&&view!=='items';
 const pool=view==='drafts'?drafts:group===undefined?mine:mine.filter(e=>view==='folders'?(e.folder||'')===group:group?e.tags?.includes(group):!e.tags?.length);
 const showRows=view==='items'||group!==undefined||view==='drafts'&&drafts.length>0;
 bookModal('Моя библиотека',`
 ${accountBar()}
 <div class="bookTabs libraryTabs">${sections.map(([key,title,count])=>`<button id="${key}Tab" aria-pressed="${view===key}">${title} <span>· ${count}</span></button>`).join('')}</div>
 ${view==='books'?`<div class="bookBar"><button class="primary" id="newBook">${icon('plus')} Создать стратбук</button><button id="pasteRound">Открыть по коду</button><label>Из файла<input type="file" id="bookFile" accept=".json" hidden></label></div>
 ${list.length?bookGrid(list):'<div class="bookEmpty"><h3>Собери план на матч</h3><p>Добавь тактики и гранаты из каталога или своих материалов. Отправь друзьям подборку вместе с ролями и таймингами.</p></div>'}`:
 section?sectionHeader(view,mine,groups,group)+(showRows?searchControls()+'<div id="personalRows"></div>':''):
 `<div class="bookBar"><button class="primary" id="newItem">${icon('plus')} Создать материал</button><button id="catalogPick">Из общей библиотеки</button></div>
 ${searchControls(tab)}${personalFilters(mine)}<div id="personalRows"></div>`}
 <details class="backups"><summary>Резервная копия · ${activeAccount?'данные аккаунта':'данные в этом браузере'}</summary>
 <p class="note">JSON содержит все личные материалы и стратбуки. Чтобы отправить одну подборку, открой её и нажми «Поделиться».</p>
 <div class="bookBar"><button id="backup">Скачать JSON</button><label>Восстановить JSON<input hidden id="restore" type="file" accept=".json"></label></div><div id="importStatus" role="status"></div></details>`);
 backupControls();bindAccount();
 for(const [key] of sections)bindBook('#'+key+'Tab',()=>openLibrary(key));
 if(section){
  bindBook('#toItems',()=>openLibrary('items'));
  bindBook('#assignGroup',()=>assignGroup(view,mine));
  bindBook('#backGroups',()=>openLibrary(view));
  for(const b of dialog.querySelectorAll('[data-group]'))b.onclick=()=>openLibrary(view,'',{},groups[b.dataset.group][0]);
  if(!showRows)return;
 }
 if(showRows){
  bindBook('#newItem',()=>newMaterial(tab));
  bindBook('#catalogPick',()=>pickCards(null,true));
  const fields=['bookQuery','bookMap','bookTeam','bookType'];
  if(!section)fields.push('filterFolder','filterTag','filterStatus');
  const snapshot=()=>Object.fromEntries(fields.map(k=>[k,$('#'+k).value]));
  for(const k of fields)if(filters[k])$('#'+k).value=filters[k];
  wireSearch(pool,filters.bookType||tab,rows=>{
   const {filterFolder:f,filterTag:t,filterStatus:s}=snapshot();
   rows=rows.filter(e=>(!f||f===(e.folder?':'+e.folder:'none'))&&(!t||e.tags?.includes(t.slice(1)))&&(!s||!!e.draft===(s==='draft')));
   $('#personalRows').innerHTML=rows.map(libraryRow).join('')||(mine.length?'<div class="bookBar">Ничего не найдено. <button id="resetMaterials">Сбросить фильтры</button></div>':'<p class="note">Здесь пока нет материалов. Создай свой или добавь копию из общей библиотеки.</p>');
   bindBook('#resetMaterials',()=>openLibrary(view,'',{},group));
   for(const b of dialog.querySelectorAll('[data-organize]'))b.onclick=()=>{
    const saved=snapshot(),scroll=dialog.scrollTop;
    organizeMaterial(mine.find(e=>e.id===b.dataset.organize),()=>{openLibrary(view,'',saved,group);dialog.scrollTop=scroll});
   };
   for(const b of dialog.querySelectorAll('[data-send]'))b.onclick=()=>shareCard(mine.find(e=>e.id===b.dataset.send));
   for(const b of dialog.querySelectorAll('[data-addbook]'))b.onclick=()=>chooseBook(mine.find(e=>e.id===b.dataset.addbook));
  });
  for(const k of fields.slice(4))$('#'+k).onchange=$('#bookQuery').oninput;
  return;
 }
 for(const b of dialog.querySelectorAll('[data-book]'))b.onclick=()=>{
  const book=list.find(x=>x.id===b.dataset.book);
  if(book.ids.length)go(bookCards(book)[0],{book});else showBook(book);
 };
 bindBook('#newBook',()=>editBook());
 bindBook('#pasteRound',()=>{
  bookModal('Открыть по коду','<div class="fields"><label>Ссылка или код стратбука либо карточки<textarea id="code" rows="4" maxlength="33000"></textarea></label></div><button class="primary" id="unpack">Посмотреть</button>');
  bindBook('#unpack',()=>receiveCard($('#code').value.trim().split('#').at(-1)));
 });
 $('#bookFile').onchange=async e=>{
  const f=e.target.files[0];if(!f)return;
  try{if(f.size>8000000)throw Error();previewBook(readBook(JSON.parse(await f.text())))}
  catch{$('#bookError').textContent='Не удалось открыть стратбук. Проверь файл.'}
  e.target.value='';
 };
}
function personalFilters(mine){
 const options=values=>[...new Set(values)].sort((a,b)=>a.localeCompare(b,'ru')).map(x=>`<option value=":${esc(x)}">${esc(x)}</option>`).join('');
 return `<div class="bookSearch personalFilters">
 <select id="filterFolder" aria-label="Папка"><option value="">Все папки</option><option value="none">Без папки</option>${options(mine.map(e=>e.folder).filter(Boolean))}</select>
 <select id="filterTag" aria-label="Тег"><option value="">Все теги</option>${options(mine.flatMap(e=>e.tags||[]))}</select>
 <select id="filterStatus" aria-label="Статус"><option value="">Все статусы</option><option value="draft">Черновики · ${mine.filter(e=>e.draft).length}</option><option value="ready">Готовые</option></select></div>`;
}
function organizeMaterial(e,back){
 bookModal('Папка, теги и статус',`<h3>${esc(e.title)}</h3>
 <form id="organizeForm">${personalFields(e)}
 <p class="note">Выбери папку или введи новое название. Чтобы убрать материал из папки, очисти поле. Папка, теги и статус видны только тебе.</p>
 <div class="bookBar"><button type="submit" class="primary">Сохранить</button><button type="button" id="cancelLabels">Отмена</button></div></form>`);
 bindBook('#cancelLabels',back);
 $('#organizeForm').onsubmit=async ev=>{
  ev.preventDefault();
  try{
   const labels=readPersonalFields(Object.fromEntries(new FormData(ev.currentTarget)));
   await persist(changes.map(item=>{
    if(item.id!==e.id)return item;
    const {folder,tags,draft,...card}=item;
    return {...card,...labels};
   }));
   back();
   notice('Сохранено');
  }catch(err){$('#bookError').textContent=err.message}
 };
}
function libraryRow(e){
 const labels=[e.draft?'<strong>Черновик</strong>':'',e.folder?`<span>${esc(e.folder)}</span>`:'',...(e.tags||[]).map(t=>`<span>#${esc(t)}</span>`)].join('');
 return `<div class="materialRow"><div class="bookRow">${itemHTML(e,true)}<button data-addbook="${e.id}" aria-label="В стратбук" title="В стратбук">${icon('plus')}</button><button data-send="${e.id}" title="Поделиться" aria-label="Поделиться">${icon('link')}</button></div>
 <button class="materialLabels" data-organize="${e.id}" title="Папка, теги и статус">${labels||'<span>Папка, теги и статус</span>'}${icon('edit')}</button></div>`;
}
function bookOptions(dict,key){
 return Object.entries(dict).map(([k,v])=>`<option value="${k}" ${k===key?'selected':''}>${v.name||v}</option>`).join('');
}
function newMaterial(tab){
 bookModal('Создать материал',`<div class="fields"><label>Тип<select id="pickType">${bookOptions(tabs,tab||'calls')}</select></label><div class="pair"><label>Карта<select id="pickMap">${bookOptions(maps,current.map)}</select></label><label>Сторона<select id="pickTeam">${bookOptions({T:'Атака',CT:'Защита'},current.team)}</select></label></div></div>
 <div class="bookBar"><button class="primary" id="startRound">Открыть редактор</button>${current.tab==='calls'?'<button id="forkRound">Взять за основу открытый колл</button>':''}</div>`);
 bindBook('#startRound',()=>editItem(null,{map:$('#pickMap').value,team:$('#pickTeam').value,tab:$('#pickType').value,site:'A'}));
 bindBook('#forkRound',()=>{
  const draft=cloneCard(current);
  editItem({...draft,sourceId:current.custom?current.sourceId:current.id,custom:false,routes:current.routes,title:('Копия · '+draft.title).slice(0,80)});
 });
}
function searchControls(tab=''){
 return `<div class="bookSearch"><input type="search" id="bookQuery" placeholder="Поиск материалов" aria-label="Поиск материалов"><select id="bookMap" aria-label="Карта"><option value="">Все карты</option>${bookOptions(maps)}</select><select id="bookTeam" aria-label="Сторона"><option value="">Сторона</option><option>T</option><option>CT</option></select><select id="bookType" aria-label="Тип"><option value="">Все типы</option>${bookOptions(tabs,tab)}</select></div>`;
}
function wireSearch(pool,tab,paint){
 const q=$('#bookQuery'),m=$('#bookMap'),t=$('#bookTeam'),type=$('#bookType');
 function update(){
  const words=(q.value||'').trim().toLowerCase().split(/\s+/);
  paint(pool.filter(e=>(!m.value||e.map===m.value)&&(!t.value||e.team===t.value)&&(!type.value||e.tab===type.value)&&words.every(w=>[e.title,e.tag,gameTerm(e.tag),e.team,e.site,maps[e.map].name,e.voice,e.folder,...(e.tags||[]),...(e.roles||[])].join(' ').toLowerCase().includes(w))));
 }
 type.value=tab;
 q.oninput=m.onchange=t.onchange=type.onchange=update;
 update();
}
function editBook(book,initial=[]){
 bookModal(book?'Настройки стратбука':'Новый стратбук',`<div class="fields">
 <label>Название<input id="bookTitle" maxlength="64" placeholder="Например, Mirage · атака" value="${esc(book?.title)}"></label>
 <label>Заметка для команды<textarea id="bookNote" maxlength="1000" rows="3" placeholder="Порядок раундов, договорённости и роли">${esc(book?.note)}</textarea></label></div>
 <div class="bookBar"><button class="primary" id="bookSave">${book?'Сохранить':initial.length?'Создать и добавить':'Создать'}</button><button id="bookCancel">Назад</button></div>
 ${book?'<div class="bookBar"><button id="duplicateBook">Дублировать подборку</button><button class="danger" id="deleteBook">Удалить стратбук</button></div><p class="note">Копия использует те же материалы. При удалении подборки карточки остаются в библиотеке.</p>':''}`);
 $('#bookTitle').focus();
 bindBook('#bookCancel',()=>book?showBook(book):openLibrary());
 bindBook('#bookSave',async()=>{
  const next={id:book?.id||crypto.randomUUID(),title:$('#bookTitle').value.trim(),note:$('#bookNote').value.trim(),ids:book?.ids||[]};
  if(!next.title)throw Error('Введи название стратбука.');
  await addToBook(next,initial);
 });
 if(!book)return;
 bindBook('#duplicateBook',()=>addToBook({...book,id:crypto.randomUUID(),title:('Копия · '+book.title).slice(0,64)},[]));
 bindBook('#deleteBook',async ev=>{
  const button=ev.currentTarget;
  if(!button.dataset.confirm){button.dataset.confirm='1';button.textContent='Подтвердить удаление';return}
  await persist(changes,personal.books.filter(b=>b.id!==book.id));render();openLibrary();
 });
}
async function addToBook(book,selected){
 const {ids,items}=collectCards(selected,false);
 if(!book){
  await persist([...changes,...items]);
  render();openLibrary('items');return;
 }
 const next={...book,ids:[...new Set([...book.ids,...ids])]};
 await saveBook(next,items);
 showBook(next);
}
function chooseBook(card){
 if(managing)return;
 bookModal('В стратбук',`<p>${esc(card.title)}</p><div class="bookBar"><button class="primary" id="newBook">${icon('plus')} Новый стратбук</button></div>${bookGrid(personal.books)}`);
 bindBook('#newBook',()=>editBook(null,[card]));
 for(const b of personal.books)bindBook(`[data-book="${b.id}"]`,()=>addToBook(b,[card]));
}
function pickCards(book,shared=false,selected=new Map()){
 const pool=shared?publicEntries:personalEntries;
 bookModal('Добавить материалы',`${book?`<div class="bookTabs"><button id="minePick" aria-pressed="${!shared}">Мои материалы</button><button id="publicPick" aria-pressed="${shared}">Общая библиотека</button></div>`:'<p>Общая библиотека</p>'}
 ${searchControls()}<div id="pickList"></div>
 <p class="note">Из общей библиотеки сохранятся личные копии вместе со связанными гранатами.</p>
 <div class="bookBar"><button id="commitPick" class="primary"></button><button id="cancelPick">Назад</button></div>`);
 if(book){
  bindBook('#minePick',()=>pickCards(book,false,selected));
  bindBook('#publicPick',()=>pickCards(book,true,selected));
 }
 const count=()=>{$('#commitPick').textContent='Добавить · '+selected.size;$('#commitPick').disabled=!selected.size};
 count();
 wireSearch(pool,'',rows=>{
  $('#pickList').innerHTML=rows.map(e=>{
   const added=book?.ids.includes(e.id);
   return `<label><input type="checkbox" value="${e.id}" ${selected.has(e.id)||added?'checked':''} ${added?'disabled':''}><span><b>${esc(e.title)}</b><small>${maps[e.map].name} · ${e.team} · ${tabs[e.tab]} · ${esc(gameTerm(e.tag))}</small></span></label>`;
  }).join('')||'<p>Ничего не найдено. Проверь фильтры или выбери другую библиотеку.</p>';
  for(const input of dialog.querySelectorAll('#pickList input'))input.onchange=()=>{
   if(input.checked)selected.set(input.value,pool.find(e=>e.id===input.value));else selected.delete(input.value);
   count();
  };
 });
 bindBook('#cancelPick',()=>book?showBook(book):openLibrary('items'));
 bindBook('#commitPick',()=>addToBook(book,[...selected.values()]));
}

// Keep the collection in the URL so reload and browser history restore it.
let workspace=null,workspaceType='';
function workspaceCards(book){
 const cards=book?bookCards(book):personalEntries.slice().reverse();
 const ids=new Set(cards.map(e=>e.id)),extra=[];
 const nades=new Map(entries.filter(e=>e.tab==='nades').map(n=>[n.ref||n.id,n]));
 for(const e of cards)for(const k of e.links||[]){
  const n=nades.get(k);
  if(n&&!ids.has(n.id)){extra.push(n);ids.add(n.id)}
 }
 return {book,cards:[...cards,...extra],ids,extra:new Set(extra.map(e=>e.id))};
}
function resolveWorkspace(hash){
 const match=/^book\/([a-f0-9-]{36})\/(.+)$/.exec(hash);
 const id=match?match[2]:hash.replace(/^mine\//,'');
 const item=entries.find(x=>x.id===id);
 const previous=workspace;
 workspace=null;
 if(!managing&&ready&&(item?.custom||match||hash.startsWith('mine/'))){
  const book=match&&personal.books.find(b=>b.id===match[1]);
  const scope=workspaceCards(book);
  if(scope.ids.has(id))workspace=scope;
 }
 if(!workspace||!previous||workspace.book?.id!==previous.book?.id||workspaceType&&item?.tab!==workspaceType)workspaceType='';
 return item;
}
function workspacePreview(e){
 const lower=e.map==='nuke'&&(e.tracks?e.floor==='lower':e.s.lower&&!e.routes);
 const dot=(p,c)=>`<circle cx="${p[0]}" cy="${p[1]}" r="19" fill="${c}" stroke="#101419" stroke-width="6"/>`;
 return `<svg class="mapThumb" viewBox="${lower?'124 100 202 220':'0 0 400 400'}" aria-hidden="true">
 <image href="${lower?'lower':e.map}.png" width="400" height="400"/>
 ${(e.routes||[]).map((r,i)=>`<polyline points="${esc(r)}" fill="none" stroke="${trackColors[i]}" stroke-width="10" stroke-linejoin="round"/>`).join('')}
 ${e.origin?`<line x1="${e.origin[0]}" y1="${e.origin[1]}" x2="${e.zone[0]}" y2="${e.zone[1]}" stroke="white" stroke-width="8"/>${dot(e.origin,blue)}`:''}
 ${e.zone?dot(e.zone,green):''}${(e.marks||[]).map((p,i)=>dot(p,trackColors[i])).join('')}</svg>`;
}
function drawWorkspace(){
 const {book,cards,extra}=workspace;
 visible=cards.filter(e=>!workspaceType||e.tab===workspaceType);
 const i=visible.indexOf(current);
 const filters=[['','Все'],['calls','Тактики'],['nades','Гранаты'],['tips','Фишки'],['positions','Позиции']];
 const cycle=(step,label,arrow)=>`<button data-id="${visible[(i+step+visible.length)%visible.length].id}" aria-label="${label}" ${visible.length<2?'disabled':''}>${arrow}</button>`;
 $('#workspace').innerHTML=`<div class="spaceTitle"><button data-action="${book?'library':'private'}">← ${book?'Стратбуки':'Моя библиотека'}</button>
 <h2>${book?esc(book.title):'Мои материалы'}</h2></div>
 <div class="spaceTools">${book?`<button data-action="backBook">${icon('edit')} Состав</button><button class="accent" data-action="shareBook">${icon('link')} Поделиться</button>`:`<button class="accent" data-action="newMaterial">${icon('plus')} Создать материал</button>`}</div>`;
 $('#side').innerHTML=`<div class="spacePager">${cycle(-1,'Предыдущий материал','‹')}<b>${i+1} / ${visible.length}</b>${cycle(1,'Следующий материал','›')}</div>
 <div class="spaceTypes">${filters.filter(([k])=>!k||cards.some(e=>e.tab===k)).map(([k,t])=>`<button data-kind="${k}" aria-pressed="${workspaceType===k}">${t}</button>`).join('')}</div>
 <div class="list">${visible.map(e=>`<button class="item ${e===current?'active':''}" data-id="${e.id}" aria-pressed="${e===current}">${workspacePreview(e)}
 <span><small>${maps[e.map].name} · ${e.team} · ${e.tab==='calls'?'Тактика':esc(gameTerm(e.tag))}</small><b>${esc(e.title)}</b>${extra.has(e.id)?'<small>К тактике</small>':''}</span></button>`).join('')}</div>`;
}
function showBook(book){
 const cards=bookCards(book);
 bookModal(esc(book.title),`<div class="bookBar"><button id="backBooks">← Стратбуки</button><button id="bookSettings">Настройки</button></div>
 ${book.note?`<p class="bookNote">${esc(book.note)}</p>`:''}
 <div class="bookBar">${cards.length?`<button class="primary" id="viewBook">${icon('map')} На карте</button>`:''}<button id="addCards">${icon('plus')} Добавить материалы</button><button id="shareBook" ${cards.length?'':'disabled'}>${icon('link')} Поделиться</button></div>
 ${cards.length?`<div class="bookTabs">${[['','Все'],['calls','Тактики'],['nades','Гранаты']].map(([key,title])=>`<button data-section="${key}" aria-pressed="${!key}">${title} · ${cards.filter(x=>!key||x.tab===key).length}</button>`).join('')}</div>`:'<p class="bookEmpty">Выбери материалы из своей или общей библиотеки.</p>'}
 <div id="bookContents"></div>`);
 if(cards.length)bindBook('#viewBook',()=>go(cards[0],{book}));
 bindBook('#backBooks',()=>openLibrary());
 bindBook('#bookSettings',()=>editBook(book));
 bindBook('#addCards',()=>pickCards(book,!personalEntries.length));
 bindBook('#shareBook',()=>shareBook(book));
 function paint(key){
  for(const btn of dialog.querySelectorAll('[data-section]'))btn.setAttribute('aria-pressed',String(btn.dataset.section===key));
  $('#bookContents').innerHTML=cards.map((e,i)=>key&&e.tab!==key?'':`<div class="bookRow"><small>${i+1}</small>${itemHTML(e,true)}
  ${key?'':`<button data-move="${i}" data-step="-1" aria-label="Выше" ${i?'':'disabled'}>↑</button><button data-move="${i}" data-step="1" aria-label="Ниже" ${i===cards.length-1?'disabled':''}>↓</button>`}
  <button data-move="${i}" data-step="0" aria-label="Убрать из стратбука" title="Убрать из стратбука">${icon('close')}</button></div>`).join('');
  for(const row of dialog.querySelectorAll('#bookContents [data-id]'))row.onclick=ev=>{ev.stopPropagation();go(cards.find(e=>e.id===row.dataset.id),{book})};
  for(const b of dialog.querySelectorAll('[data-move]')){
   const i=Number(b.dataset.move),d=Number(b.dataset.step);
   bindBook(`[data-move="${i}"][data-step="${d}"]`,async()=>{
    const ids=book.ids.slice(),scroll=dialog.scrollTop;
    ids.splice(i,1);if(d)ids.splice(i+d,0,book.ids[i]);
    await addToBook({...book,ids},[]);dialog.scrollTop=scroll;
   });
  }
 }
 for(const btn of dialog.querySelectorAll('[data-section]'))btn.onclick=()=>paint(btn.dataset.section);
 paint('');
}
function packetSummary(book,items){
 const byId=new Map(items.map(e=>[e.id,e])),attached=items.filter(e=>!book.ids.includes(e.id));
 const row=e=>`<li>${esc(e.title)} <small>${maps[e.map].name} · ${e.team} · ${tabs[e.tab]}</small></li>`;
 return `<h3>${esc(book.title)}</h3>${book.note?`<p class="bookNote">${esc(book.note)}</p>`:''}
 <details open><summary>Материалы · ${book.ids.length}</summary><ol>${book.ids.map(id=>row(byId.get(id))).join('')}</ol></details>
 ${attached.length?`<details><summary>Связанные гранаты · ${attached.length}</summary><ul>${attached.map(row).join('')}</ul></details>`:''}`;
}
async function shareBook(book){
 const packet=makeBook(book),json=JSON.stringify(packet);
 let code='';
 try{code=await encodePacket(packet,'rbk1.')}catch{/* File download remains available. */}
 const url=new URL(location.href);url.search='';url.hash=code;
 const link=/^https?:$/.test(location.protocol)&&url.href.length<=8000;
 bookModal('Поделиться стратбуком',`${packetSummary(packet,packet.items)}
 <p class="note">Любой получатель увидит эту версию с заметкой, ролями, таймингами и ссылками в карточках. Личная библиотека и будущие изменения останутся у тебя.</p>
 ${code?`<div class="fields"><textarea rows="2" readonly id="outgoing" aria-label="Ссылка или код"></textarea></div>`:''}
 <div class="bookBar">${code?`<button class="primary" id="send">${icon('link')} Скопировать ${link?'ссылку':'код'}</button>`:''}<button id="bookDownload">Скачать файл</button><button id="bookReturn">Назад</button></div>
 <p class="note">${link?'Отправь ссылку другу. Если мессенджер её обрежет, отправь файл.':''} Друг может открыть ${code&&!link?'код или ':''}файл в разделе «Моя библиотека» → «Стратбуки».</p>`);
 if(code){
  const out=$('#outgoing');out.value=link?url.href:code;
  bindBook('#send',async()=>{
   try{await navigator.clipboard.writeText(out.value);$('#send').textContent='Скопировано'}
   catch{out.select();$('#send').textContent='Скопируй выделенный текст'}
  });
 }
 bindBook('#bookDownload',()=>{
  const a=document.createElement('a');a.href=URL.createObjectURL(new Blob([json],{type:'application/json'}));a.download='stratbook-'+book.title+'.json';a.click();setTimeout(()=>URL.revokeObjectURL(a.href),1000);
 });
 bindBook('#bookReturn',()=>showBook(book));
}
function previewBook({book,items}){
 if(managing)return notice('Выйди из режима администратора.');
 bookModal('Тебе прислали стратбук',`${packetSummary(book,items)}
 <p class="note">В этом браузере появятся независимые копии. Твои материалы останутся без изменений.</p>
 <div class="bookBar"><button class="primary" id="importBook">Сохранить стратбук</button><button data-action="close">Отмена</button></div>`);
 bindBook('#importBook',async()=>{
  await saveBook(book,items);
  if(location.hash.startsWith('#rbk1.')){history.replaceState(null,'',location.pathname+location.search);render()}
  showBook(book);
 });
}
