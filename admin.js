'use strict';
// GitHub Pages serves the public snapshot. Only the authenticated GitHub
// Contents API may update it. No token, personal collection or draft in storage.
const publisher=(()=>{
 const owner='meyvofan',repo='roundbook-beta',base='/repos/'+owner+'/'+repo;
 const file=base+'/contents/catalog.json';
 let session=null;
 function available(){
  return !cloud&&location.origin==='https://meyvofan.github.io'&&location.pathname.startsWith('/roundbook-beta/')&&window.top===window;
 }
 function parse(value){
  if(!Number.isSafeInteger(value?.revision)||value.revision<0||!Array.isArray(value.items)||value.items.length>300)throw Error('Неверный формат общего каталога.');
  const items=value.items.map(cleanItem);
  if(new Set(items.map(x=>x.id)).size!==items.length)throw Error('Повторяются карточки каталога.');
  return {revision:value.revision,items};
 }
 async function publicCatalog(){
  if(!/^https?:$/.test(location.protocol)||typeof fetch!=='function')return {revision:0,items:[]};
  const response=await fetch('./catalog.json',{cache:'no-store',signal:AbortSignal.timeout(10000)});
  if(!response.ok)throw Error('Каталог недоступен.');
  return parse(await response.json());
 }
 async function api(token,path,body){
  const res=await fetch('https://api.github.com'+path,{
   method:body?'PUT':'GET',headers:{Authorization:'Bearer '+token,Accept:'application/vnd.github+json',
    ...(body?{'Content-Type':'application/json'}:{})},
   body:body?JSON.stringify(body):undefined,credentials:'omit',cache:'no-store',redirect:'error',referrerPolicy:'no-referrer',signal:AbortSignal.timeout(25000)
  });
  if(res.status===409||res.status===422)throw Error('Версия каталога изменилась или запись отклонена. Проверь изменения перед повторной публикацией.');
  if(res.status===401||res.status===403)throw Error('GitHub отклонил запрос. Проверь срок действия токена и доступ Contents: Read and write.');
  if(!res.ok)throw Error('GitHub не принял запрос ('+res.status+'). Проверь доступ к roundbook-beta.');
  return res.json();
 }
 async function readRemote(token){
  const f=await api(token,file+'?ref=main');
  if(f.encoding!=='base64'||!f.sha)throw Error('GitHub не вернул содержимое каталога.');
  const json=new TextDecoder().decode(Uint8Array.from(atob(f.content),c=>c.charCodeAt(0)));
  return {sha:f.sha,original:parse(JSON.parse(json))};
 }
 async function connect(token){
  if(!available()||!ready||busy||session)throw Error('Вход доступен на основном сайте Roundbook.');
  if(!token.startsWith('github_pat_'))throw Error('Используй fine-grained token GitHub.');
  const user=await api(token,'/user');
  if(user.login?.toLowerCase()!==owner)throw Error('Только владелец репозитория может открыть панель.');
  const info=await api(token,base);
  if(!info.permissions?.push)throw Error('Нужны права записи в roundbook-beta.');
  return {token,...await readRemote(token)};
 }
 function delta(){
  if(!session)return [];
  const before=new Map(session.original.items.map(x=>[x.id,x]));
  const edits=[];
  for(const item of catalog.items){
   if(JSON.stringify(item)!==JSON.stringify(before.get(item.id)))edits.push({item,action:before.has(item.id)||defaults.some(x=>x.id===item.id)?'Изменить':'Добавить'});
   before.delete(item.id);
  }
  for(const item of before.values())edits.push({item,action:defaults.some(x=>x.id===item.id)?'Восстановить':'Удалить'});
  return edits;
 }
 function checkLinks(items){
  const refs=new Set([...defaults,...items].filter(x=>x.tab==='nades').map(n=>n.ref||n.id));
  for(const item of items)if(item.links?.some(k=>!refs.has(k)))throw Error('В «'+item.title+'» есть неопубликованная граната. Добавь её в пакет или убери привязку.');
 }
 async function publish(){
  if(!available()||!session||!managing||busy||!delta().length)throw Error('Нет изменений для публикации.');
  busy=true;
  try{
   const next=parse({revision:session.original.revision+1,items:catalog.items});
   checkLinks(next.items);
   const bytes=new TextEncoder().encode(JSON.stringify(next,null,2)+'\n');
   if(bytes.length>950000)throw Error('Размер каталога превышает 950 КБ. Уменьши пакет.');
   let binary='';
   for(let i=0;i<bytes.length;i+=8192)binary+=String.fromCharCode(...bytes.subarray(i,i+8192));
   const remote=await readRemote(session.token);
   if(remote.sha!==session.sha){
    // Concurrent edits are never overwritten, even if a previous PUT timed out.
    if(JSON.stringify(remote.original)===JSON.stringify(next)){
     Object.assign(session,remote);catalog=remote.original;rebuild();return;
    }
    throw Error('Каталог изменён в другой вкладке. Черновики здесь сохранены до закрытия страницы. Сверь изменения в новой вкладке.');
   }
   const result=await api(session.token,file,{branch:'main',sha:session.sha,content:btoa(binary),message:'Publish Roundbook catalog revision '+next.revision});
   if(!result.content?.sha)throw Error('GitHub не подтвердил запись. Проверь историю коммитов.');
   session.sha=result.content.sha;session.original=next;catalog=next;rebuild();
  }finally{busy=false}
 }
 function stage(items){
  if(!session||!managing||busy)throw Error('Сначала войди в панель.');
  catalog=parse({revision:session.original.revision,items});
  rebuild();filterBy='';
 }
 function leave(){
  if(!session||busy)return;
  catalog=session.original;session=null;managing=false;role='offline';filterBy='';
  dialog.close();rebuild();render();notice('Режим личных материалов');
 }
 function login(){
  if(activeAccount)return notice('Сначала выйди из личного аккаунта.');
  if(!available()||!ready||busy)return;
  if(session)return panel();
  modal('Вход администратора',`
    <p>Публиковать в общий каталог может владелец <b>meyvofan/roundbook-beta</b>.</p>
    <p><a class="source" href="https://github.com/settings/personal-access-tokens/new?name=Roundbook&target_name=meyvofan&contents=write" target="_blank" rel="noopener noreferrer">Создать токен GitHub ↗</a></p>
    <p class="note">Выбери Only select repositories → roundbook-beta. В Repository permissions укажи Contents → Read and write. Выбери короткий срок действия.</p>
    <div class="fields"><label>Fine-grained token<input id="adminKey" type="password" autocomplete="off" spellcheck="false" placeholder="github_pat_…" /></label></div>
    <p class="note">Токен даёт запись в репозиторий. Он передаётся только GitHub и остаётся в памяти вкладки до выхода или обновления страницы.</p>
    <p id="adminError" role="alert"></p><button class="new" id="adminEnter">Войти через GitHub</button>`);
  const input=$('#adminKey'),button=$('#adminEnter'),status=$('#adminError');
  input.onkeydown=e=>{if(e.key==='Enter')button.click()};
  dialog.addEventListener('close',()=>{input.value=''},{once:true});
  button.onclick=async()=>{
   button.disabled=true;status.textContent='Проверяем права…';
   const request=connect(input.value.trim());input.value='';
   try{
    const auth=await request;
    if(!dialog.open||!button.isConnected||session)return;
    session=auth;catalog=auth.original;role='admin';managing=true;filterBy='';
    rebuild();dialog.close();render();panel();
   }catch(e){status.textContent=e.message;button.disabled=false}
  };
 }
 function panel(){
  if(!session||busy)return;
  const edits=delta();
  const row=({item,action},k)=>`<div class="adminRow"><span><small>${action} · ${esc(maps[item.map].name)} · ${item.team}</small>${esc(item.title)}</span><button class="boxText" data-revert="${k}">Отменить</button></div>`;
  modal('Общий каталог',`
   <p class="note">GitHub · meyvofan · версия ${session.original.revision}</p>
   <p>Открой тактику на сайте и нажми карандаш. Черновики хранятся до выхода или перезагрузки вкладки. Личные версии скрыты.</p>
   <button class="new" data-action="close">К редактированию</button>
   <h3>К публикации · ${edits.length}</h3>
   ${edits.length?edits.map(row).join('')+'<p class="note">Один коммит в main. После сборки GitHub Pages изменения увидят все посетители.</p><button id="adminPublish" class="new">Опубликовать для всех · '+edits.length+'</button>':'<p class="note">Нет неопубликованных изменений.</p>'}
   <p id="adminError" role="alert"></p>
   <details><summary>Из личных материалов · ${personal.items.length}</summary>
    <p class="note">Добавь нужные карточки в пакет. Для замены общей версии выбери личную правку той же карточки. Включи связанные личные гранаты отдельно.</p>
    ${personal.items.map((item,k)=>`<div class="adminRow"><span><small>${esc(maps[item.map].name)} · ${item.team} · ${tabs[item.tab]}</small>${esc(item.title)}</span><button class="boxText" data-stage="${k}">В пакет</button></div>`).join('')}
   </details>
   <details><summary>Опубликованные правки · ${session.original.items.length}</summary>
    ${session.original.items.map(v=>entries.find(e=>e.id===v.id)).filter(Boolean).map(e=>itemHTML(e,true)).join('')}
   </details>
   <div class="refs"><button id="adminLeave">Выйти из панели</button></div>`);
  const status=$('#adminError');
  function replace(id,item){
   try{
    const list=catalog.items.filter(e=>e.id!==id);
    if(item)list.push(item);
    stage(list);render();panel();
   }catch(e){status.textContent=e.message}
  }
  for(const b of dialog.querySelectorAll('[data-stage]'))b.onclick=()=>{
   const item=personal.items[Number(b.dataset.stage)];
   replace(item.id,item);
  };
  for(const b of dialog.querySelectorAll('[data-revert]'))b.onclick=()=>{
   const id=edits[Number(b.dataset.revert)].item.id;
   replace(id,session.original.items.find(e=>e.id===id));
  };
  $('#adminLeave').onclick=e=>{
   if(edits.length&&!e.target.dataset.sure){e.target.dataset.sure='1';e.target.textContent='Удалить черновики и выйти';return}
   leave();
  };
  const submit=$('#adminPublish');
  if(submit)submit.onclick=async()=>{
   submit.disabled=true;status.textContent='Отправляем изменения в GitHub…';
   try{
    await publish();render();
    modal('Изменения отправлены в GitHub','<p>Версия '+catalog.revision+' сохранена. После сборки GitHub Pages посетители увидят изменения при обновлении страницы.</p><p><a class="source" target="_blank" rel="noopener noreferrer" href="https://github.com/meyvofan/roundbook-beta/actions">Статус публикации ↗</a></p><button class="new" data-action="close">Готово</button>');
   }catch(e){status.textContent=e.message;submit.disabled=false;if(!dialog.open)notice(e.message)}
  };
 }
 function init(){
  const link=$('#adminLink');
  if(!available()||!link.hidden)return;
  link.hidden=false;
  window.addEventListener('beforeunload',e=>{if(session&&(busy||delta().length)){e.preventDefault();e.returnValue=''}});
  window.addEventListener('pagehide',()=>{if(session&&!busy)leave()});
  if(new URL(location.href).searchParams.get('admin')==='1'&&!location.hash.startsWith('#rb1.'))login();
 }
 return {init,login,panel,stage,publicCatalog,count:()=>delta().length};
})();
