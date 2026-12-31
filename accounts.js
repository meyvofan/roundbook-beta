'use strict';
// A separate snapshot for the account. Never change guest storage on login.
function accountLibrary(data){
 if(data?.format!=='roundbook-account-1'||!Array.isArray(data.items)||data.items.length>300||
    !Array.isArray(data.favorites)||data.favorites.length>5000||
    data.favorites.some(id=>typeof id!=='string'||!id||id.length>256)){
  throw Error('Проверь формат облачной библиотеки.');
 }
 const items=separatePersonal(data.items);
 const books=remapBooks(cleanBooks(data.books,data.items),data.items,items);
 const ids=new Map(data.items.map((item,i)=>[item.id,items[i].id]));
 const favorites=[...new Set(data.favorites.map(id=>ids.get(id)??id))];
 return {format:data.format,items,books,favorites};
}

// Inject a dedicated supabase-js v2 client. Auth stays separate from publisher.
function roundbookAccount(client){
 const table='roundbook_libraries';
 const conflict=()=>Error('Библиотека изменилась на другом устройстве. Загрузи свежую версию.');
 let owner=null,revision=null,profile=null;
 function requireOwner(){
  if(!owner)throw Error('Сначала войди в аккаунт.');
  return owner;
 }
 async function requestLink(email,emailRedirectTo){
  const {error}=await client.auth.signInWithOtp({email:email.trim(),options:{emailRedirectTo}});
  if(error?.code==='over_email_send_rate_limit')throw Error('Лимит писем для всего сайта исчерпан. Проверь последнее письмо или повтори попытку через час.');
  if(error?.code==='email_address_not_authorized')throw Error('Пока письма доступны только участникам проекта Supabase. Гостевая библиотека работает без входа.');
  if(error?.status===429||error?.code==='over_request_rate_limit')throw Error('Слишком много запросов. Подожди минуту перед повторной отправкой.');
  if(error)throw Error('Не удалось отправить письмо. Проверь адрес и подключение к интернету.');
 }
 async function exchangeLink(code){
  const {data,error}=await client.auth.exchangeCodeForSession(code);
  if(error||!data?.user?.id||!data.user.email)throw Error('Открой последнюю ссылку в том же браузере, где запросил вход.');
  owner=data.user.id;
  profile=profileInfo(data.user);
  revision=null;
  return data.user.email;
 }
 async function resume(){
  const {data,error}=await client.auth.getUser();
  if(error||!data?.user?.id||!data.user.email){
   if(error?.status===401||error?.status===403||error?.name==='AuthSessionMissingError'||!error)return null;
   throw Error('Не удалось проверить сеанс.');
  }
  owner=data.user.id;
  profile=profileInfo(data.user);
  revision=null;
  return data.user.email;
 }
 async function load(){
  const id=requireOwner();
  const {data,error}=await client.from(table).select('revision,library').eq('owner_id',id).maybeSingle();
  if(error||owner!==id)throw Error('Не удалось открыть библиотеку аккаунта.');
  if(!data){revision=0;return null}
  if(!Number.isSafeInteger(data.revision)||data.revision<1)throw Error('Некорректная версия библиотеки.');
  const library=accountLibrary(data.library);
  revision=data.revision;
  return {revision,library};
 }
 async function save(snapshot,expected){
  const id=requireOwner();
  if(revision===null||expected!==revision)throw conflict();
  const library=accountLibrary(snapshot);
  const query=expected===0
   ?client.from(table).insert({owner_id:id,library})
   :client.from(table).update({library,revision:expected+1}).eq('owner_id',id).eq('revision',expected);
  const {data,error}=await query.select('revision').maybeSingle();
  if(owner!==id)throw Error('Аккаунт изменился. Открой библиотеку заново.');
  if(error?.code==='23505'||error?.code==='40001'||(!error&&!data))throw conflict();
  if(error||data.revision!==expected+1)throw Error('Не удалось подтвердить сохранение. Проверь версию на сервере.');
  revision=data.revision;
  return revision;
 }
 async function importGuest({confirmed=false}={}){
  if(confirmed!==true)throw Error('Подтверди перенос личных материалов.');
  if(managing||!ready||busy||pendingBackup)throw Error('Дождись загрузки личной библиотеки.');
  if(revision!==0)throw Error('Перенос доступен только в пустой аккаунт после проверки версии.');
  return save({format:'roundbook-account-1',items:personal.items,books:personal.books,favorites:[...fav]},0);
 }
 async function rename(value){
  const id=requireOwner(),nickname=nicknameValue(value);
  const {data,error}=await client.auth.updateUser({data:{nickname}});
  if(error||owner!==id||data?.user?.id!==id||data.user.user_metadata?.nickname!==nickname)throw Error('Никнейм не сохранён. Проверь подключение и повтори попытку.');
  profile=profileInfo(data.user);
  return {...profile};
 }
 async function signOut(){
  profile=null;
  owner=null;
  revision=null;
  const {error}=await client.auth.signOut({scope:'local'});
  if(error)throw Error('Не удалось завершить сеанс на этом устройстве.');
 }
 return {requestLink,exchangeLink,resume,load,save,importGuest,signOut,rename,profile:()=>({...profile})};
}

// Keep account credentials scoped to this tab, separate from guest materials.
let accountClient;
const sessionKey='roundbook-auth-31';
const acceptedKey=sessionKey+'-accepted';
function forgetAccount(){
 try{
  sessionStorage.removeItem(acceptedKey);
  sessionStorage.removeItem(sessionKey);
  sessionStorage.removeItem(sessionKey+'-user');
 }catch{}
}
function hasAccountSession(){
 try{return !cloud&&!managing&&!pendingBackup&&sessionStorage.getItem(acceptedKey)==='yes'&&!/[?&#](code|error_code)=/.test(location.href)}
 catch{return false}
}
async function resumeAccount(){
 try{
  const api=accountApi(true);
  const email=await api.resume();
  if(!email){forgetAccount();return 'Сеанс истёк. Войди снова.'}
  const data=await api.load();
  if(!data)throw Error();
  showAccountLibrary({api,email,...api.profile()},data,false);
  return '';
 }catch{
  return 'Не удалось загрузить аккаунт. Открыта гостевая библиотека. Обнови страницу для повтора.';
 }
}
function nicknameValue(value){
 const name=typeof value==='string'?value.trim().normalize('NFC'):'';
 if(!/^[\p{L}\p{N}][\p{L}\p{N}_. -]{1,23}$/u.test(name))throw Error('Никнейм должен начинаться с буквы или цифры. Допустимы 2–24 символа, пробел, точка, дефис и подчёркивание.');
 return name;
}
function profileInfo(user){
 let nickname='';
 try{nickname=nicknameValue(user.user_metadata?.nickname)}catch{}
 const date=new Date(user.created_at);
 return {nickname,joined:Number.isFinite(date.getTime())?date.toLocaleDateString('ru-RU',{year:'numeric',month:'long',day:'numeric'}):''};
}
function profileHeader(){
 const label=activeAccount?.nickname||'Профиль';
 return `<button class="profileButton" data-action="profile" aria-label="${activeAccount?'Личный кабинет':'Войти по почте'}" title="${activeAccount?'Личный кабинет':'Войти по почте'}"><svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8"><circle cx="12" cy="8" r="4"/><path d="M4 21v-2a6 6 0 0 1 6-6h4a6 6 0 0 1 6 6v2"/></svg><span>${activeAccount?esc(label):'Войти'}</span></button>`;
}
async function exitProfile(){
 if(busy)throw Error('Дождись сохранения.');
 busy=true;
 try{await activeAccount.api.signOut()}
 finally{forgetAccount();location.reload()}
}
function openProfile(status=''){
 if(!activeAccount)return accountLogin();
 const account=activeAccount;
 const {nickname,email,joined}=account;
 const stats=[['Материалы',personal.items.length],['Стратбуки',personal.books.length],['Черновики',personal.items.filter(e=>e.draft).length],['Избранное',fav.size]];
 bookModal('Личный кабинет',`<section class="profilePanel">
 <div class="profileHero"><span aria-hidden="true">${esc(Array.from(nickname||'R')[0].toUpperCase())}</span><div><h3>${esc(nickname||'Игрок Roundbook')}</h3>
 <div>${esc(email)}</div>${joined?`<small>В Roundbook с ${esc(joined)}</small>`:''}</div></div>
 <form id="nicknameForm" class="fields">
 <label>Никнейм<input id="nickname" value="${esc(nickname)}" placeholder="Например, Clutch_7" autocomplete="nickname" minlength="2" maxlength="24" required></label>
 <small>От 2 до 24 символов. Никнейм можно изменить в любой момент.</small>
 <div class="bookBar"><button class="primary" type="submit">Сохранить никнейм</button><span role="status">${esc(status)}</span></div></form>
 <div class="profileStats">${stats.map(([name,total])=>`<div><strong>${total}</strong><small>${name}</small></div>`).join('')}</div>
 <div class="bookBar"><button id="profileLibrary">Моя библиотека</button><button id="exitAccount" class="danger">Выйти из аккаунта</button></div>
 <small>Изменения хранятся в аккаунте. Вход сохраняется при перезагрузке вкладки. На общем устройстве обязательно выйди из аккаунта.</small></section>`);
 bindBook('#profileLibrary',()=>openLibrary());
 bindBook('#exitAccount',exitProfile);
 const form=$('#nicknameForm');
 form.onsubmit=async ev=>{
  ev.preventDefault();
  if(busy||activeAccount!==account)return;
  busy=true;
  const button=form.querySelector('button');
  button.disabled=true;
  try{
   Object.assign(account,await account.api.rename($('#nickname').value));
   const header=$('[data-action="profile"] span');
   if(header)header.textContent=account.nickname||'Профиль';
   if(dialog.open&&form.isConnected)openProfile('Сохранено');
  }catch(err){
   if(form.isConnected)$('#bookError').textContent=err.message;
  }finally{busy=false;button.disabled=false}
 };
}
function accountBar(){
 if(cloud||managing)return '';
 return `<div class="bookBar accountBar"><span>${activeAccount?'В аккаунте · '+esc(activeAccount.nickname||activeAccount.email):'Гостевой режим · в этом браузере'}</span>
 ${activeAccount?'<button data-action="profile">Личный кабинет</button><button id="refreshAccount">Обновить</button><button id="exitAccount">Выйти</button>':'<button id="signInAccount">Войти по почте</button>'}</div>`;
}
function bindAccount(){
 if(cloud||managing)return;
 if(!activeAccount){bindBook('#signInAccount',accountLogin);return}
 bindBook('#exitAccount',exitProfile);
 bindBook('#refreshAccount',async()=>{
  if(busy)throw Error('Дождись сохранения.');
  const account=activeAccount;
  busy=true;
  try{
   const data=await account.api.load();
   if(!data)throw Error('Не удалось найти сохранённую библиотеку.');
   if($('#refreshAccount')&&activeAccount===account)showAccountLibrary(account,data);
  }finally{busy=false}
 });
}
function showAccountLibrary(account,{library,revision:version},open=true){
 if(managing||pendingBackup)throw Error('Вернись в гостевой режим и обнови страницу.');
 try{sessionStorage.setItem(acceptedKey,'yes')}catch{}
 activeAccount=account;
 personal={revision:version,items:library.items,books:library.books};
 fav=new Set(library.favorites);
 filterBy='';workspace=null;workspaceType='';
 rebuild();
 if(open){render();openLibrary()}
}
// Supabase opens the email link in a new tab. Share only short-lived PKCE
// verifiers between tabs. The library session itself never goes into localStorage.
function accountStorage(storage,tab){
 const memory=new Map();
 return {
  setItem(k,v){
   if(k.endsWith('-code-verifier'))storage.setItem(k,JSON.stringify({value:v,expires:Date.now()+3600000}));
   else{
    memory.set(k,v);
    try{tab?.setItem(k,v)}catch{}
   }
  },
  getItem(k){
   if(!k.endsWith('-code-verifier')){
    if(memory.has(k))return memory.get(k);
    try{return tab?.getItem(k)??null}catch{return null}
   }
   const record=JSON.parse(storage.getItem(k)||'null');
   if(record?.expires>Date.now())return record.value;
   storage.removeItem(k);
   return null;
  },
  removeItem(k){
   if(k.endsWith('-code-verifier'))storage.removeItem(k);
   else{
    memory.delete(k);
    try{tab?.removeItem(k)}catch{}
   }
  }
 };
}
function accountApi(restoring=false){
 if(busy||managing||pendingBackup||(!ready&&!restoring)||activeAccount)throw Error('Обнови страницу и попробуй войти снова.');
 if(!window.supabase?.createClient)throw Error('Не удалось загрузить клиент Supabase.');
 return roundbookAccount(accountClient??=window.supabase.createClient('https://hhbfevpdfqltnarkzwiw.supabase.co','sb_publishable_ZD8mTn9pIx933D6TDhFgdA_CugvtqQO',{
  auth:{flowType:'pkce',storageKey:sessionKey,storage:accountStorage(localStorage,window.sessionStorage),
   persistSession:true,autoRefreshToken:true,detectSessionInUrl:false}
 }));
}
async function accountCallback(){
 const url=new URL(location.href);
 const code=url.searchParams.get('code');
 const expired=new URLSearchParams(url.hash.slice(1)).get('error_code')==='otp_expired'||url.searchParams.get('error_code')==='otp_expired';
 if(!code&&!expired)return;
 let api;
 try{
  if(expired)throw Error('Ссылка устарела. Запроси новое письмо.');
  forgetAccount();
  api=accountApi();
  // Let the SDK read the flow identifier from the URL before clearing it.
  const email=await api.exchangeLink(code);
  if(managing||busy)throw Error('Закрой редактор и войди заново.');
  await accountPreview(api,email);
 }catch(err){
  if(api)await api.signOut().catch(()=>{});
  bookModal('Не удалось войти',`<p>${esc(err.message)}</p><button class="primary" id="retryAccount">Запросить ссылку</button>`);
  bindBook('#retryAccount',accountLogin);
 }finally{
  history.replaceState(null,'',url.pathname);
 }
}
function accountLogin(){
 const api=accountApi();
 bookModal('Вход по почте',`<p class="note">Тестовый вход доступен только участникам проекта Supabase. Всем остальным доступна гостевая библиотека.</p><p>Введи адрес, чтобы получить одноразовую ссылку. При первом входе создаётся аккаунт. Личные материалы останутся в браузере до твоего согласия на перенос.</p>
 <form id="emailForm" class="fields"><label>Электронная почта<input type="email" name="email" autocomplete="email" required maxlength="254"></label>
 <div class="bookBar"><button class="primary" type="submit">Получить ссылку</button><button type="button" id="cancelLogin">Назад</button></div></form>`);
 bindBook('#cancelLogin',()=>openLibrary());
 function submit(selector,run){
  const form=$(selector);
  form.onsubmit=async ev=>{
   ev.preventDefault();
   const button=form.querySelector('button[type=submit]');
   if(button.disabled)return;
   button.disabled=true;
   $('#bookError').textContent='';
   try{await run(new FormData(form),()=>form.isConnected&&dialog.open)}
   catch(error){if(form.isConnected)$('#bookError').textContent=error.message}
   finally{button.disabled=false}
  };
 }
 submit('#emailForm',async(data,visible)=>{
  const email=data.get('email').trim();
  const redirect=new URL(location.href);
  await api.requestLink(email,redirect.origin+redirect.pathname);
  if(!visible())return;
  bookModal('Проверь почту',`<p>Если письмо пришло на ${esc(email)}, открой ссылку на этом устройстве в том же браузере. Никому её не пересылай.</p>
   <p class="note">Во время тестирования письма получают только участники проекта Supabase.</p>
   <div class="bookBar"><button id="anotherEmail">Запросить заново</button><button id="backGuest">Вернуться в библиотеку</button></div>`);
  bindBook('#anotherEmail',accountLogin);
  bindBook('#backGuest',()=>openLibrary());
 });
}
async function accountPreview(api,email){
 const account={api,email,...api.profile()};
 const snapshot=await api.load();
 const summary=snapshot?'В аккаунте уже есть библиотека. Гостевые данные останутся в этом браузере.':'В аккаунте пока нет библиотеки. Можешь перенести копию гостевых данных или начать с пустой библиотеки.';
 const source=snapshot?.library||{...personal,favorites:[...fav]};
 bookModal('Библиотека аккаунта',`<p>${esc(email)} · ${summary}</p>
 <p>${snapshot?'В аккаунте':'На этом устройстве'} · материалов ${source.items.length} · стратбуков ${source.books.length} · избранных ${source.favorites.length}</p>
 <p class="note">Изменения сохраняются в аккаунте через интернет. На другом устройстве нажми «Обновить» в библиотеке. Вход сохранится после перезагрузки этой вкладки.</p>
 <div class="bookBar">${!snapshot&&(source.items.length||source.books.length||source.favorites.length)?'<button id="transferGuest" class="primary">Скопировать в аккаунт</button>':''}
 <button id="enterAccount">${snapshot?'Открыть библиотеку':'Начать с пустой библиотеки'}</button><button id="stayGuest">Остаться гостем</button></div>`);
 const panel=$('#enterAccount');
 let working=false;
 async function enter(transfer){
  if(working||busy||managing)return;
  working=true;
  try{
   if(!snapshot&&transfer)await api.importGuest({confirmed:true});
   if(!snapshot&&!transfer)await api.save({format:'roundbook-account-1',items:[],books:[],favorites:[]},0);
   const data=snapshot||await api.load();
   if(!panel.isConnected||!dialog.open){await api.signOut();return}
   if(!data)throw Error('Проверь подключение и войди заново.');
   showAccountLibrary(account,data);
  }finally{working=false}
 }
 bindBook('#enterAccount',()=>enter(false));
 bindBook('#transferGuest',()=>enter(true));
 bindBook('#stayGuest',async()=>{if(!working){forgetAccount();openLibrary();await api.signOut()}});
}
