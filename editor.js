// Данные владельца хранятся отдельно от базового справочника.
let filterBy='',changes=[],revision=0,ready=false,busy=false;
const cloud=!!document.querySelector('meta[name=roundbook-cloud]');
const storeKey='roundbook-personal-2';
const esc=v=>String(v??'').replace(/[<>&"']/g,x=>({'<':'&lt;','>':'&gt;','&':'&amp;','"':'&quot;',"'":'&#39;'}[x]));
function href(url,label){
 try{if(new URL(url).protocol==='https:')return '<a class="source" target="_blank" rel="noopener noreferrer" href="'+esc(url)+'">'+esc(label)+'</a>'}catch{}
 return '';
}
function roundInfo(e){
 if(!e.src)return '';
 const {label,event,fact,url,match}=e.src;
 return `<details class="pro"><summary>${icon('calls')} ${esc(label)}</summary><small>${esc(event)}</small><p>${esc(fact)}</p><p class="note">Здесь показана адаптация. Роли, маршруты и запасной план предложены Roundbook.</p><div class="refs">${href(url,match||url?.includes('curiosityskins.com/')?'Разбор раунда':'Стратбук nades.ai')}${href(match,'Матч HLTV')}</div></details>`
}
function lineupHTML(e){
 if(e.tab!=='nades'||!e.origin)return '';
 return `<section class="tech"><div class="throwFrom"><b>${e.schematic?'Примерный старт':'Откуда бросать'}</b> ${esc(e.from||'Голубая точка на радаре')}</div><div class="line"><strong>${esc(e.technique)}</strong><span>${e.flight?(e.schematic?'≈ ':'')+esc(e.flight)+' с':''}</span></div><div class="refs">${href(e.url,'Видео броска')}${e.cmd?'<button data-action="cmd" title="Скопировать setpos и setang для тренировочного сервера">'+icon('copy')+'Позиция и прицел</button>':''}</div>
 <small>${e.date?'CSNADES.gg · '+esc(e.date)+' · ':''}${e.custom?'Своя запись':'Проверь на текущей версии карты'}</small></section>`
}
function throwGraphic(e){
 const [x,y]=e.origin,[u,v]=e.zone;
 return `<line x1="${x}" y1="${y}" x2="${u}" y2="${v}" stroke="#cdddee" stroke-width="1.7" stroke-dasharray="4 4"/><circle cx="${x}" cy="${y}" r="8" fill="#53d9ff" stroke="#11161d" stroke-width="2"/><circle cx="${x}" cy="${y}" r="2" fill="#112735"/>`
}
// Top-down interpolation. Size indicates loft, not a measured height or bounce.
function flightFrame(e,t){
 const [x,y]=e.origin,[u,v]=e.zone;
 const px=x+(u-x)*t,py=y+(v-y)*t;
 const color=({'Дым':'#becddd','Огонь':'#ff9645','Флеш':'#ffe77d','HE':'#ff6565'})[e.tag]||green;
 const r=5+12*t*(1-t);
 return `<path d="M${x} ${y} L${px} ${py}" stroke="${color}" stroke-width="2.6" fill="none"/>
 <g transform="translate(${px} ${py})"><circle r="${r}" fill="${color}" stroke="#0a1018" stroke-width="2"/>
 <circle r="2" fill="white"/>${t===1?'<circle r="16" stroke="'+color+'" stroke-width="2" fill="none"/>':''}</g>`;
}
function extrasHTML(e){
 let out='';
 if(e.roles?.length)out+='<details><summary>'+icon('positions')+'Роли игроков</summary>'+e.roles.map(v=>'<p>'+esc(v)+'</p>').join('')+'</details>';
 const refs=(e.links||[]).map(k=>entries.find(n=>(n.ref||n.id)===k)).filter(Boolean);
 if(refs.length)out+='<section class="related"><h3>Гранаты к плану</h3>'+refs.map(n=>'<button data-id="'+n.id+'">'+icon('nades')+esc(n.title)+'<small>'+esc(gameTerm(n.tag))+'</small></button>').join('')+'</section>';
 if(e.tab==="nades"){
  const used=(workspace?workspace.cards:e.custom?personalEntries:publicEntries).filter(n=>n.links?.includes(e.ref||e.id));
  if(used.length)out+='<section class="related"><h3>Где применять</h3>'+used.map(n=>'<button data-id="'+n.id+'">'+esc(n.title)+'</button>').join('')+'</section>';
 }
 if(e.url&&!(e.origin&&e.tab==='nades'))out+=href(e.url,'Мой материал');
 if(managing)out+='<small class="note">Общая база · режим администратора</small>';
 if(e.custom)out+='<small class="note">Личная версия · '+(cloud||activeAccount?'в аккаунте':'в этом браузере')+'</small>';
 return out
}
function filtersHTML(){
 if(current.map!=='anubis'&&visible.length<5){filterBy='';return ''}
 const tags=current.tab==='nades'?['Дым','Флеш','Огонь','HE','Ложная']:['A','B','M',...(current.tab==='calls'?['PRO']:[])];
 const match=(e,k)=>!k||k==='PRO'&&!!e.src||e.site===k||e.tag===k;
 const pool=visible;
 if(!match(current,filterBy))filterBy='';
 visible=pool.filter(x=>match(x,filterBy));
 return '<div class="filters">'+['',...tags].filter(t=>pool.some(x=>match(x,t))).map(t=>'<button data-filter="'+t+'" class="'+(filterBy===t?'chosen':'')+'">'+(t==='M'?'Мид':gameTerm(t)||'Все')+'</button>').join('')+'</div>';
}
document.addEventListener('click',ev=>{
 const btn=ev.target.closest('[data-filter]');
 if(!btn)return;
 filterBy=btn.dataset.filter;
 const next=(current.custom?personalEntries:publicEntries).find(x=>x.map===current.map&&x.team===current.team&&x.tab===current.tab&&(!filterBy||filterBy==='PRO'&&x.src||x.site===filterBy||x.tag===filterBy));
 if(next)go(next);
});
function cleanItem(v){
 if(!v||typeof v!=='object'||typeof v.map!=='string'||typeof v.tab!=='string'||!Object.hasOwn(maps,v.map)||!Object.hasOwn(tabs,v.tab)||!['T','CT'].includes(v.team)||!['A','B','M'].includes(v.site))throw Error('Проверь карту и сторону.');
 const {map,team,site,tab,id}=v;
 const root=defaults.find(x=>x.id===id);
 const original=(!v.tracks&&root?.legacy)||root;
 const base=defaults.find(x=>x.id===v.template);
 const template=base?.legacy||base;
 if(v.template&&(original||!template?.routes||template.map!==map||template.team!==team||template.site!==site||template.tab!==tab||tab!=='calls'||map==='anubis'))throw Error('Проверь схему раунда.');
 if(original&&(map!==original.map||team!==original.team||tab!==original.tab||site!==original.site))throw Error('Изменилась категория.');
 if(!original&&(!(typeof id==='string'&&id.startsWith([map,tab,team,'local-'].join('/')))||!/^local-[a-f0-9-]{10,50}$/.test(id.split('/')[3])||id.split('/').length!==4))throw Error('Ошибка идентификатора.');
 const point=p=>{if(!Array.isArray(p)||p.length!==2||!p.every(x=>Number.isFinite(x)&&x>=0&&x<=400))throw Error('Укажи точки на радаре.');return p};
 const str=(s,max=1200)=>{if(typeof s!=='string'||s.length>max)throw Error('Проверь длину полей.');return s.trim()};
 const lines=a=>{if(!Array.isArray(a)||a.length>20)throw Error('Допустимо до 20 строк.');return a.map(s=>str(s)).filter(Boolean)};
 const e={id,map,team,site,tab,custom:true,title:str(v.title,80),tag:str(v.tag,50),voice:str(v.voice),steps:lines(v.steps),roles:lines(v.roles||[]),plan:str(v.plan||''),url:str(v.url||'',900)};
 if(!e.title||!e.tag||!e.voice||!e.steps.length)throw Error('Заполни название, тип, описание и шаги.');
 if(e.url&&(!/^https:\/\//i.test(e.url)||new URL(e.url).protocol!=='https:'))throw Error('Для ссылки нужен https://');
 if(tab==='nades'){
  if(v.origin)e.origin=point(v.origin);
  if(v.from)e.from=str(v.from,100);
  if(v.schematic===true)e.schematic=true;
  e.technique=str(v.technique||'',120);e.flight=str(v.flight||'',8);
  if(e.flight&&!(Number(e.flight)>0&&Number(e.flight)<100))throw Error('Укажи время полёта в секундах.');
  e.zone=point(v.zone);e.legend=e.origin?['Старт','Цель']:['Цель'];
 }else if(tab==='calls'&&v.tracks!==undefined){
  if(v.roster===3&&team==='CT')e.roster=3;
  e.tracks=cleanTracks(v.tracks,point,map==='nuke'&&v.floor==='lower'?'lower':map,e.roster);
  if(map==='nuke'&&v.floor==='lower')e.floor='lower';
 }else if(tab==='calls'&&team==='T'&&map==='anubis'){
  if(!Array.isArray(v.lanes)||v.lanes.length<1||v.lanes.length>2||!v.lanes.every(k=>typeof k==='string'&&Object.hasOwn(lanesAU,k)))throw Error('Выбери маршруты.');
  if(new Set(v.lanes).size!==v.lanes.length)throw Error('Для одной группы выбери 5 игроков.');
  if(!Array.isArray(v.counts)||v.counts.length!==v.lanes.length||!v.counts.every(n=>Number.isInteger(n)&&n>0)||v.counts.reduce((a,b)=>a+b,0)!==5)throw Error('Нужно распределить пятерых игроков.');
  e.lanes=v.lanes;e.counts=v.counts;
 }else if((original||template)?.routes){
  if(template)e.template=template.id;
  e.counts=v.counts;
  if(!Array.isArray(e.counts)||e.counts.length!==(original||template).routes.length||!e.counts.every(n=>Number.isInteger(n)&&n>0)||e.counts.reduce((a,b)=>a+b,0)!==5)throw Error('Проверь состав групп.');
 }else if(tab==='tips'){e.zone=point(v.zone);e.legend=['Зона приёма']}
 else{
  if(!Array.isArray(v.marks)||v.marks.length<1||v.marks.length>5)throw Error('Отметь от одной до пяти позиций.');
  e.marks=v.marks.map(point);
  e.legend=lines(v.legend||[]).slice(0,e.marks.length);
  if(!e.legend.length)e.legend=e.marks.map((_,i)=>'Точка '+(i+1))
 }
 if((tab==='calls'||tab==='tips')&&Array.isArray(v.links))e.links=[...new Set(v.links.filter(id=>
   defaults.some(n=>n.tab==='nades'&&n.map===map&&n.team===team&&(n.ref||n.id)===id)||
   typeof id==='string'&&id.startsWith(map+'/nades/'+team+'/local-')&&/^local-[0-9a-f-]{10,50}$/.test(id.split('/').at(-1))&&id.split('/').length===4))].slice(0,40);
 return e
}
let activeAccount=null;
let role=cloud?'guest':'offline',managing=false;
let personal={revision:0,items:[],books:[]},catalog={revision:0,items:[]};
function canEdit(){return ready&&role!=='guest'}
function accountTools(){
 if(managing&&!cloud)return '<button class="auth" data-action="admin">Публикация · '+publisher.count()+'</button>';
 if(!ready)return cloud?'<button class="auth" data-action="retry">Обновить</button>':'';
 return '<button class="auth" data-action="library" title="Мои раунды и материалы">Моя библиотека</button>'+(cloud||managing?'':profileHeader());


}
function changeScope(){
 if(!cloud||role!=='admin'||!ready||busy)return;
 managing=!managing;
 filterBy='';rebuild();render();
 notice(managing?'Режим администратора · личные правки скрыты':'Режим личных материалов');
}
function personalLabels(v){
 const result={};
 if(v.folder!=null){
  if(typeof v.folder!=='string'||v.folder.length>48)throw Error('Название папки — до 48 символов.');
  if(v.folder.trim())result.folder=v.folder.trim();
 }
 if(v.tags!=null){
  if(!Array.isArray(v.tags)||v.tags.some(t=>typeof t!=='string'||t.includes(',')||t.trim().length>32))throw Error('Каждый тег — до 32 символов.');
  const tags=[...new Set(v.tags.map(t=>t.trim().toLowerCase()).filter(Boolean))];
  if(tags.length>12)throw Error('Можно указать до 12 тегов.');
  if(tags.length)result.tags=tags;
 }
 if(v.draft===true)result.draft=true;
 return result;
}
function personalFields(e={}){
 const folders=[...new Set(personalEntries.map(x=>x.folder).filter(Boolean))].sort();
 return `<div class="fields personalFields">
 <div class="pair"><label>Папка<input name="folder" list="folderNames" maxlength="48" placeholder="Без папки" value="${esc(e.folder)}" autocomplete="off"></label>
 <label>Статус<select name="status"><option value="ready">Готово</option><option value="draft" ${e.draft?'selected':''}>Черновик</option></select></label></div>
 <datalist id="folderNames">${folders.map(f=>`<option value="${esc(f)}"></option>`).join('')}</datalist>
 <label>Теги через запятую<input name="tags" placeholder="Например, клатч, ретейк" value="${esc(e.tags?.join(', '))}"></label>
 </div>`;
}
function readPersonalFields(data){
 return personalLabels({folder:data.folder,tags:(data.tags||'').split(','),draft:data.status==='draft'});
}
function cleanPersonal(v){
 const item=Object.assign(cleanItem(v),personalLabels(v));
 const source=v.sourceId;
 if(typeof source==='string'&&source!==item.id&&source.startsWith([item.map,item.tab,item.team,''].join('/'))&&
    (defaults.some(x=>x.id===source)||/\/local-[a-f0-9-]{10,50}$/.test(source)&&source.split('/').length===4)){
  item.sourceId=source;
 }
 return item;
}
// Only rewrite references inside the incoming collection. A public link in a
// new edit must stay public even if a private copy already exists.
function separatePersonal(raw,existing=[]){
 const publicById=new Map([...defaults,...catalog.items].map(x=>[x.id,x]));
 const items=raw.map(cleanPersonal);
 const used=new Set(items.map(x=>x.id)),refs=new Map();
 if(used.size!==items.length)throw Error('Повторяются личные карточки.');
 for(const item of items){
  const source=publicById.get(item.id);
  if(!source)continue;
  const oldId=item.id;
  const previous=existing.find(x=>x.sourceId===oldId&&!used.has(x.id));
  item.id=previous?.id||[item.map,item.tab,item.team,'local-'+crypto.randomUUID()].join('/');
  used.add(item.id);
  item.sourceId=oldId;
  const base=defaults.find(x=>x.id===oldId);
  if(item.counts&&!item.tracks&&!item.lanes&&(base?.legacy||base)?.routes)item.template=oldId;
  if(item.tab==='nades'){
   refs.set(oldId,item.id);
   if(base?.ref)refs.set(base.ref,item.id);
  }
  if(!item.links&&source.links)item.links=source.links.slice();
 }
 for(const item of items)if(item.links)item.links=item.links.map(k=>refs.get(k)??k);
 return items.map(cleanPersonal);
}
let pendingBackup=false;
function writePersonal(value,expected){
 const raw=localStorage.getItem(storeKey);
 if((raw?JSON.parse(raw).revision:0)!==expected)throw Error('Список изменился в другой вкладке. Обнови страницу.');
 if(pendingBackup){
  if(!raw)throw Error('Обнови страницу перед переносом.');
  const key=storeKey+'-before-split';
  if(!localStorage.getItem(key))localStorage.setItem(key,raw);
 }
 localStorage.setItem(storeKey,JSON.stringify(value));
 pendingBackup=false;
}
function migratePersonal(){
 if(!personal.items.some(v=>defaults.some(x=>x.id===v.id)||catalog.items.some(x=>x.id===v.id)))return;
 const previous=personal.items,items=separatePersonal(previous);
 personal.items=items;
 if(!cloud&&!activeAccount){
  pendingBackup=true;
  const books=remapBooks(personal.books,previous,items);
  personal.books=books;
  const next={revision:personal.revision+1,items,books};
  try{writePersonal(next,personal.revision);personal=next}
  catch{notice('Перенос не записан. Скачай JSON в разделе «Моя библиотека».')}
 }
}
let publicEntries=[],personalEntries=[];
function rebuild(){
 const byId=new Map(defaults.map(e=>[e.id,e]));
 function overlay(v,shared){
  const previous=byId.get(v.id);
  const orig=(!v.tracks&&previous?.legacy)||previous;
  const e={heading:({calls:'План раунда',tips:'Как сыграть',positions:'Правила позиции',nades:'Как бросить'})[v.tab],...orig,...v,s:maps[v.map].sites[v.site==='M'?'A':v.site],custom:!shared,shared};
  const base=defaults.find(x=>x.id===v.template);
  const template=base?.legacy||base;
  if(template)Object.assign(e,{routes:template.routes,legend:template.legend,fast:template.fast});
  if(!v.tracks&&orig?.tracks){delete e.tracks;delete e.roster;delete e.routes;delete e.counts;delete e.lanes;if(v.lanes)e.lanes=v.lanes;if(v.counts)e.counts=v.counts}
  if(e.tracks){
   e.routes=e.tracks.map(trackLine);e.counts=e.tracks.map(t=>t.count);
   e.legend=e.tracks.map((t,i)=>(t.count===1?'Игрок ':'Игроки ')+groupName(e.tracks,i));
   delete e.marks;delete e.lanes;delete e.template;
  }else if(e.lanes&&e.map==='anubis'&&e.team==='T'&&e.tab==='calls'){
   e.routes=e.lanes.map(k=>lanesAU[k][1]);e.legend=e.lanes.map(k=>lanesAU[k][0]);
  }
  if(e.tab==='nades'&&orig&&(String(e.origin)!==String(orig.origin)||String(e.zone)!==String(orig.zone)||e.url!==orig.url||e.technique!==orig.technique)){e.cmd=null;e.date=null}
  byId.set(e.id,e);
 }
 for(const v of catalog.items)overlay(v,true);
 publicEntries=[...byId.values()];
 byId.clear();
 if(!managing){
  migratePersonal();
  for(const v of personal.items)overlay(v,false);
 }
 personalEntries=[...byId.values()];
 entries=publicEntries.concat(personalEntries);
 const source=managing?catalog:personal;
 changes=source.items;revision=source.revision;
}
async function loadCards(){
 if(activeAccount)return;
 try{
  let data;
  if(cloud){
   const r=await fetch('/api/cards',{cache:'no-store'});
   if(!r.ok)throw Error();
   data=await r.json();
   if(!['guest','player','admin'].includes(data.role))throw Error();
   role=data.role;
   catalog={revision:data.catalog.revision,items:data.catalog.items.map(cleanItem)};
  }else{
   if(managing)return;
   if(typeof fetch==='function'&&/^https?:$/.test(location.protocol)){
    try{catalog=await publisher.publicCatalog()}
    catch{notice('Общий каталог не загрузился. Показаны встроенные материалы.')}
   }
   data=JSON.parse(localStorage.getItem(storeKey)||'{"revision":0,"items":[]}');
  }
  if(!Number.isSafeInteger(data.revision)||data.revision<0)throw Error();
  personal={revision:data.revision,items:data.items.map(cleanPersonal),books:cleanBooks(data.books??[],data.items)};
  pendingBackup=false;
  rebuild();
  const warning=typeof hasAccountSession==='function'&&hasAccountSession()?await resumeAccount():'';
  ready=true;render();
  if(warning)notice(warning);
  if(!cloud)publisher.init();
 }catch{ready=false;render();notice('Не удалось загрузить правки. Обнови страницу.')}
}
async function persist(items,books=personal.books,favorites=fav){
 if(!canEdit()||busy||managing&&role!=='admin')throw Error('Проверь вход в аккаунт и обнови страницу.');
 if(items.length>300)throw Error('В этом разделе можно хранить до 300 правок.');
 if(managing&&!cloud){publisher.stage(items);return}
 busy=true;
 try{
  const next=managing?items.map(cleanItem):separatePersonal(items);
  const value={revision:revision+1,items:next};
  if(!managing)value.books=cleanBooks(books,next);
  if(activeAccount){
   if(managing)throw Error('Сначала выйди из личного аккаунта.');
   await activeAccount.api.save({format:'roundbook-account-1',items:next,books:value.books,favorites:[...favorites]},revision);
  }else if(cloud){
   const r=await fetch(managing?'/api/catalog':'/api/cards',{method:'PUT',headers:{'Content-Type':'application/json','X-Roundbook':'edit'},body:JSON.stringify({revision,items:next})});
   if(r.status===409)throw Error('Есть более свежие правки. Обнови страницу перед сохранением.');
   if(r.status===401||r.status===403)throw Error('Недостаточно прав. Проверь вход в аккаунт.');
   if(r.status===413)throw Error('Размер правок превышает 1 МБ.');
   if(!r.ok)throw Error('Сохранить не удалось. Проверь подключение.');
  }else{
   writePersonal(value,revision);
  }
  if(managing)catalog=value;else personal=value;
  rebuild();filterBy='';
 }finally{busy=false}
}
function library(){
 if(!canEdit())return;
 if(managing&&!cloud)return publisher.panel();
 if(managing){
  modal('Опубликованные правки','<p>Администратор · изменения видны всем. Чтобы изменить карточку, открой её и нажми карандаш.</p><div class="shelf">'+(changes.length?entries.filter(e=>e.shared).map(e=>itemHTML(e,true)).join(''):'<p class="note">Общая база пока совпадает с исходной версией.</p>')+'</div>');
  return;
 }
 openLibrary();
}
function backupControls(){
 $('#backup').onclick=()=>{
  const a=document.createElement('a');a.href=URL.createObjectURL(new Blob([JSON.stringify({format:'roundbook-2',items:changes,books:personal.books},null,2)],{type:'application/json'}));a.download='roundbook-personal.json';a.click();setTimeout(()=>URL.revokeObjectURL(a.href),1000);
 };
 $('#restore').onchange=async e=>{
  const f=e.target.files[0],status=$('#importStatus');if(!f)return;
  try{
   if(f.size>8000000)throw Error();
   const data=JSON.parse(await f.text());if(data.format!=='roundbook-2'||!Array.isArray(data.items)||(!data.items.length&&!data.books?.length))throw Error();
   const added=separatePersonal(data.items,changes);const merged=new Map(changes.map(x=>[x.id,x]));
   added.forEach(x=>merged.set(x.id,x));
   const incoming=remapBooks(cleanBooks(data.books??[],data.items),data.items,added);
   const books=new Map(personal.books.map(b=>[b.id,b]));
   incoming.forEach(b=>books.set(b.id,b));
   status.innerHTML='<p>Записей в файле — '+added.length+'. Стратбуков — '+incoming.length+' (замена — '+(incoming.length+personal.books.length-books.size)+'). При совпадении идентификаторов будет заменено '+(added.length+changes.length-merged.size)+'.</p><button class="new" id="merge">Применить импорт</button>';
   $('#merge').onclick=async()=>{try{await persist([...merged.values()],[...books.values()]);dialog.close();render();notice('Импорт завершён')}catch(e){status.textContent=e.message}};
  }catch{status.textContent='Не удалось прочитать файл Roundbook. Правки сохранены без изменений.'}
 };
}

function editItem(old,context=old||current){
 if(!canEdit())return notice('Загружаю записи. Если ошибка повторится, обнови страницу.');
 const {map,tab,team}=context,site=old?.site||context.site;
 const call=tab==='calls',nade=tab==='nades',tip=tab==='tips';
 const moving=call&&(!old||!!old.routes||!!old.tracks);
 const field=(k,label,val='',req=false,max=1200,type='text')=>`<label>${label}<input name="${k}" type="${type}" value="${esc(val)}" maxlength="${max}" ${req?'required':''}></label>`;
 const block=(k,label,val='',req=false)=>`<label>${label}<textarea name="${k}" rows="${k==='steps'?5:3}" maxlength="${k==='steps'||k==='roles'?8000:1200}" ${req?'required':''}>${esc(val)}</textarea></label>`;
 const select=(name,label,opts,val)=>`<label>${label}<select name="${name}">${opts.map(([k,t])=>'<option value="'+esc(k)+'" '+(k===val?'selected':'')+'>'+esc(t)+'</option>').join('')}</select></label>`;
 const origin=old?.origin?.slice(),pt=old?.zone?.slice();
 let pins=nade?[origin,pt]:tip?[pt]:structuredClone(old?.marks||[]),cursor=0;
 const listField=(key,title,add)=>'<div class="editList" data-list="'+key+'"><b>'+title+'</b><div></div><button type="button" class="addRow">＋ '+add+'</button></div>';
 const label=old?'Редактировать':({calls:'Новая тактика',nades:'Новая граната',positions:'Новая позиция',tips:'Новая фишка'})[tab];
 const predefined=old&&(defaults.some(x=>x.id===old.id)||!managing&&catalog.items.some(x=>x.id===old.id));
 const startingTag=old?.tag||({calls:'Полный закуп',tips:'Приём',positions:'Позиция',nades:'Дым'})[tab];
 const buys=[...new Set(['Полный закуп','Форс-бай','Эко','Полуэко','Пистолетный раунд','Бонусный раунд',startingTag])];
 const area=predefined||old?.template?'<strong>Участок '+site+'</strong>':select('site','Участок',[['A','A'],['B','B'],['M','Мид']],site);
 modal(label,`<form id="editForm">
 <p class="note">${maps[map].name} · ${team} · ${tabs[tab]} · ${managing?(cloud?'Общая база · увидят все посетители':'Черновик общего каталога · публикация отдельной кнопкой'):cloud||activeAccount?'Личная версия · в аккаунте':'На этом устройстве'}</p>
 ${call?'<button type="button" class="new" id="advanced">Маршруты, скорость и гранаты</button><section id="tactics" hidden></section>':''}
 <div class="columns"><div class="fields">
 ${field('title','Название',old?.title,true,80)}
 <div class="pair">${area}${nade?select('tag','Тип гранаты',['Дым','Флеш','Огонь','HE','Ложная'].map(t=>[t,gameTerm(t)]),startingTag):call?select('tag','Закупка',buys.map(k=>[k,k]),startingTag):field('tag','Метка',startingTag,true,50)}</div>
 ${block('voice',call?'Короткий колл':'Когда применять',old?.voice,true)}
 ${listField('steps','Шаги','Добавить шаг')}
 ${call?listField('roles','Роли','Добавить роль')+block('plan','План Б',old?.plan):''}
 ${nade?field('from','Откуда бросать',old?.from,false,100)+field('technique','Техника и движение',old?.technique,true,120)+field('flight','Время полёта в секундах',old?.flight,false,8):''}
 ${managing?'':`<details class="choose"><summary>Папка, теги и статус${old?.draft?' · Черновик':''}</summary>${personalFields(old||{})}</details>`}
 ${field('url','Ссылка на видео или источник · https',old?.url,false,900,'url')}
 </div><div class="fields">
 <div id="legacySketch" class="fields">
 <div id="sketch"></div>
 <small>${nade?'Поставь точку старта и цель на радаре. Метку можно переставить повторным нажатием.':tip?'Нажми на нужную позицию на радаре.':'Ставь точки по порядку. До пяти позиций.'}</small>
 <div class="refs" id="pinBar">${moving?'':(nade?'<button type="button" data-pin="0">Старт</button><button type="button" data-pin="1">Цель</button>':'')+'<button type="button" id="undo">Отменить точку</button>'}</div>
 ${!moving&&!nade&&!tip?field('legend','Подписи точек через запятую',old?.legend?.join(', '),false,200):''}
 </div>
 ${call||tip?'<details class="choose"><summary>Гранаты к плану</summary>'+entries.filter(n=>n.map===map&&n.tab==='nades'&&n.team===team).map(n=>'<label><input type="checkbox" name="links" value="'+(n.ref||n.id)+'" '+(old?.links?.includes(n.ref||n.id)?'checked':'')+'>'+esc(n.title)+' · '+esc(gameTerm(n.tag))+'</label>').join('')+'</details>':''}
 </div></div>
 <div id="warning" role="alert"></div>
 <div class="editActions">${(managing?old?.shared:old?.custom)?'<button type="button" id="remove">'+(predefined?'Восстановить оригинал':'Удалить')+'</button>':''}<button type="button" data-action="close">Отмена</button><button type="submit" class="new">${managing?(cloud?'Опубликовать':'В черновики') :predefined?'Сохранить копию':'Сохранить'}</button></div>
 </form>`);
 const form=$('#editForm'),read=()=>Object.fromEntries(new FormData(form)),history=[];
 for(const list of form.querySelectorAll('.editList')){
  const name=list.dataset.list,steps=name==='steps',rows=list.querySelector('div'),add=list.querySelector('.addRow');
  function numberRows(){
   [...rows.children].forEach((row,i)=>{
    const label=(steps?'Шаг ':'Роль ')+(i+1);
    row.querySelector('span').textContent=i+1;
    row.querySelector('textarea').setAttribute('aria-label',label);
    row.querySelector('button').setAttribute('aria-label','Удалить · '+label);
   });
   add.disabled=rows.children.length>=20;
  }
  function insert(value='',after=null){
   if(rows.children.length>=20)return;
   const row=document.createElement('div');
   row.className='editRow';
   row.innerHTML='<span></span><textarea rows="2" name="'+name+'" maxlength="1200"></textarea><button type="button" title="Удалить">×</button>';
   const input=row.querySelector('textarea');
   input.value=value;input.placeholder=steps?'Опиши действие':'Кто и за что отвечает';
   row.querySelector('button').onclick=()=>{
    if(rows.children.length===1){input.value='';input.focus();return}
    row.remove();numberRows();
   };
   input.onkeydown=ev=>{
    if(ev.key!=='Enter'||ev.shiftKey||ev.isComposing)return;
    ev.preventDefault();insert('',row)?.focus();
   };
   if(after)after.after(row);else rows.append(row);
   numberRows();return input;
  }
  for(const value of old?.[name]?.length?old[name]:[''])insert(value);
  add.onclick=()=>insert()?.focus();
 }
 let readTracks;
 if(call){
  const advanced=()=>{
   $('#legacySketch').hidden=true;$('#advanced').hidden=true;
   const root=$('#tactics');root.hidden=false;
   const source=old&&!moving?{...old,marks:pins}:old;
   readTracks=setupTactics(root,source,map,team,read().site||site);
  };
  $('#advanced').onclick=advanced;
  if(moving)advanced();
 }
 function paint(){
  if(readTracks)return;
  const shape=pins.map((p,i)=>p?`<circle cx="${p[0]}" cy="${p[1]}" r="10" stroke="#111" stroke-width="2" fill="${nade&&!i?blue:green}"/><text x="${p[0]}" y="${p[1]+4}" text-anchor="middle" font-size="12" font-weight="800">${nade?(i?'Ц':'С'):i+1}</text>`:'').join('');
  document.querySelectorAll('[data-pin]').forEach(b=>b.classList.toggle('chosen',Number(b.dataset.pin)===cursor));
  const floor=map==='nuke'&&!moving&&(read().site||site)==='B'?'lower':map;
  $('#sketch').innerHTML=`<svg viewBox="0 0 400 400" aria-label="Схема для редактирования"><image href="${floor}.png" width="400" height="400"/>${shape}</svg>`;
 }
 form.onchange=ev=>{if(ev.target.name==='site')paint()};
 if(!moving){
  $('#sketch').onclick=ev=>{
   const box=$('#sketch svg').getBoundingClientRect();
   const clamp=n=>Math.max(0,Math.min(400,Math.round(n*400)));
   const p=[clamp((ev.clientX-box.left)/box.width),clamp((ev.clientY-box.top)/box.height)];
   history.push({pins:structuredClone(pins),cursor});
   $('#warning').textContent='';
   if(nade||tip){pins[cursor]=p;if(nade&&!cursor)cursor=1}
   else if(pins.length<5)pins.push(p);else $('#warning').textContent='Можно разместить до пяти отметок. Убери последнюю перед добавлением.';
   paint();
  };
  $('#undo').onclick=()=>{if(history.length)({pins,cursor}=history.pop());else if(nade)pins[cursor]=null;else pins.pop();paint()};
  form.querySelectorAll('[data-pin]').forEach(b=>b.onclick=()=>{cursor=Number(b.dataset.pin);paint()});
 }
 paint();
 if($('#remove'))$('#remove').onclick=async ev=>{
  if(!managing){
   const used=[...personal.books.filter(b=>b.ids.includes(old.id)),...changes.filter(e=>e.links?.includes(old.id))];
   if(used.length){$('#warning').textContent='Сначала убери материал из подборок и тактик: '+used.map(x=>x.title).join(', ');return}
  }
  if(!ev.target.dataset.confirm){ev.target.dataset.confirm='1';ev.target.textContent=managing&&cloud?'Подтвердить для всех':'Подтвердить';return}
  try{
   await persist(changes.filter(x=>x.id!==old.id));
   go(entries.find(e=>e.id===old.id)||entries.find(e=>e.map===map&&e.team===team&&e.tab===tab));notice(predefined?'Оригинал восстановлен':'Удалено');
  }catch(e){$('#warning').textContent=e.message}
 };
 form.onsubmit=async ev=>{
  ev.preventDefault();const d=read(),data=new FormData(form);
  const v={map,tab,team,site:d.site||site,id:old?.id||[map,tab,team,'local-'+crypto.randomUUID()].join('/'),title:d.title,voice:d.voice,tag:d.tag,steps:data.getAll('steps'),url:d.url,roles:data.getAll('roles'),plan:d.plan,technique:d.technique,flight:d.flight?.replace(',','.'),links:[...data.getAll('links')].map(k=>Number(k)||k)};
  if(old?.template&&!readTracks)v.template=old.template;
  if(nade){v.from=d.from;v.schematic=old?.schematic;v.origin=pins[0];v.zone=pins[1];if(!v.origin){$('#warning').textContent='Отметь старт броска.';return}}
  else if(tip)v.zone=pins[0];
  else if(readTracks)Object.assign(v,readTracks());
  else{v.marks=pins;v.legend=d.legend.split(',')}
  try{
   if(!managing)Object.assign(v,readPersonalFields(d));
   const next=managing?cleanItem(v):predefined?separatePersonal([v])[0]:cleanPersonal({...v,sourceId:old?.sourceId});
   await persist([...changes.filter(x=>x.id!==next.id),next]);
   go(entries.find(x=>x.id===next.id),workspace?.ids.has(next.id)?workspace:null);notice(managing?(cloud?'Опубликовано для всех':'В черновиках · открой «Публикация»'):'Сохранено');
  }catch(e){$('#warning').textContent=e.message}
 };
}
