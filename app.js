const $=s=>document.querySelector(s);
let labelsOn=true;
const paths={
 arrow:'M4 12h16m-7-7 7 7-7 7',
 edit:'M4 16 16 4l4 4L8 20l-5 1zM14 6l4 4',
 label:'M3 5h18v14H3zM7 9h10M7 14h5',
 calls:'M4 19 18 5m-8 0h8v8M4 5l4 4m-4 0 4-4m8 11 4 4m-4 0 4-4',
 nades:'M7 8h10l2 5v5l-3 3H8l-3-3v-5zM9 8V4h6v4M9 3h8l4 6M6 13h12M6 17h12',
 positions:'M12 2v5m0 10v5M2 12h5m10 0h5M4 12a8 8 0 1 1 16 0 8 8 0 1 1-16 0M11 12h2',
 tips:'M14 2 4 14h7l-1 8 10-13h-7z',
 search:'M3 10a7 7 0 1 1 14 0 7 7 0 0 1-14 0m12 5 6 6',
 save:'M6 3h12v18l-6-4-6 4z',check:'m4 12 5 5L20 6',
 T:'M3 3l14 14m-5 0 5-5m0 5 4 4M3 3l5 1 4 4M21 3 3 21m4-9 5 5M21 3l-5 1-4 4',
 CT:'m12 3 8 3v6q-1 6-8 10-7-4-8-10V6z',
 shuffle:'M3 6h3c5 0 7 12 12 12h3m-3-3 3 3-3 3M3 18h3q2 0 4-3m4-6q2-3 4-3h3m-3-3 3 3-3 3',
 copy:'M9 9h12v12H9zM5 15H3V3h12v2',
 mic:'M9 5a3 3 0 0 1 6 0v7a3 3 0 0 1-6 0zM5 11v1a7 7 0 0 0 14 0v-1m-7 8v3',
 link:'M10 14a4 4 0 0 0 6 0l4-4a4 4 0 0 0-6-6l-2 2m2 4a4 4 0 0 0-6 0l-4 4a4 4 0 0 0 6 6l2-2',
 plus:'M5 12h14M12 5v14',minus:'M5 12h14',big:'M3 9V3h6m6 0h6v6m0 6v6h-6m-6 0H3v-6',
 close:'m5 5 14 14M5 19 19 5',play:'M7 4v16l13-8z',pause:'M7 5h3v14H7zM14 5h3v14h-3z',
 reset:'M4 11a8 8 0 1 1 2 7M4 4v7h7',plan:'M5 21V4m0 1q4-3 8-1t7 0v10q-4 2-8 0t-7 1',
 map:'M3 5l6-2 6 2 6-2v16l-6 2-6-2-6 2zM9 3v16m6 2V5'
};
const icon=k=>'<svg class="icon" aria-hidden="true" viewBox="0 0 24 24" fill="'+(['play','pause'].includes(k)?'currentColor':'none')+'" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="'+paths[k]+'"/></svg>';
const btn=(a,k,title,c='plain')=>'<button class="'+c+'" title="'+title+'" aria-label="'+title+'" data-action="'+a+'">'+icon(k)+'</button>';
const tabs={calls:'Коллы',nades:'Гранаты',positions:'Позиции',tips:'Фишки'};
const defaults=[];
for(const [map,m] of Object.entries(maps)){
 if(map==="anubis")continue;
 for(const [site,s] of Object.entries(m.sites)){
  function add(tab,team,title,tag,voice,heading,steps,plan,extra={}){
   const id=[map,tab,team,site+(extra.fast?'-fast':'')].join('/');
   defaults.push({map,tab,team,site,s,id,title,tag,voice,heading,steps,plan,...extra});
  }
  const [a,b,pair,signal,hold,back]=s.ct;
  add('calls','T',s.title,'Полный закуп',s.voice,'План раунда',s.steps,s.plan,{routes:s.routes,legend:s.lanes});
  add('calls','CT',pair,'Защита '+site,signal,'Как держать '+site,[hold,'Остальные трое держат вторую точку и центр. Назовите число соперников до запроса помощи.',back], 'Если оба входа потеряны, дождитесь перетяжки. Оставьте одну флешку для совместного возврата.',{marks:[a,b],legend:pair.split(' и ')});
  add('calls','T',s.rush[0],s.rush[0].includes('Пистолетка')?'Пистолетный':'Быстрый раунд',s.rush[1],'Порядок выхода',[s.rush[2],'Второй выходит следом за первым, чтобы сразу разменять его. Бомбу несёт третий.','После установки займите два разных угла с обзором бомбы. Договоритесь, кто первым проверит звук разминирования.'],s.plan,{fast:true,routes:s.routes.slice(0,1),legend:s.lanes.slice(0,1)});
  for(const team of ['T','CT']){
   const t=team==='T', [title,kind,point,goal,risk]=t?s.nade:s.stop;
   add('nades',team,title,kind,goal,'Что проверить',[risk,'Проверь, что граната легла куда нужно, и дай инфу своим.'],null,{zone:point,legend:[gameTerm(kind)+' · зона действия']});
   const names=pair.split(' и ');
   add('positions',team,t?s.lanes[0]:names[0],(t?'Вход на ':'Защита ')+site,t?s.rush[2]:hold,'Правила позиции',t?[s.steps[0],s.steps[2]]:[signal,back],null,{marks:[t?s.routes[0].split(' ').at(-2).split(',').map(Number):a],legend:[t?'Зона входа':'Позиция защитника']});
   const [label,idea,follow]=t?s.tip:s.watch;
   add('tips',team,label,'Точка '+site,idea,'Как продолжить',[follow],null,{zone:s.point,legend:['Зона розыгрыша']});
  }
 }
}
defaults.sort((a,b)=>Number(!!a.fast)-Number(!!b.fast));
addAncient(defaults);
addAnubis(e=>defaults.push(e));
addLineups(defaults);
prepareAnubis(defaults);
addSetPlays(defaults);
prepareSiteCalls(defaults);
prepareReview(defaults);
let entries=defaults.slice();
const green='#c2fb55',blue='#53d9ff',dialog=$('#dialog');
let playback;
let current,visible,frame,progress=0,speed=1,last,scale=1,dx=0,dy=0,lower,toastTimer;
let fav=new Set();
try{fav=new Set(JSON.parse(localStorage.getItem('roundbook-saved')||'[]'))}catch{}
function notice(t){clearTimeout(toastTimer);$('#toast').textContent=t;toastTimer=setTimeout(()=>$('#toast').textContent='',2400)}
function go(item,scope=null){
 const prefix=scope?.book?'book/'+scope.book.id+'/':scope&&!item.custom?'mine/':'';
 const path=prefix+item.id;
 if(dialog.open)dialog.close();
 if(location.hash==='#'+path)render();else location.hash=path;
}
function itemHTML(e,meta=false){
 return `<button class="item ${!meta&&e===current?'active':''}" data-id="${e.id}" ${!meta?'aria-pressed="'+(e===current)+'"':''}><span class="site ${e.site}">${e.site}</span><span><b>${esc(e.title)}</b><small>${e.custom?"Моё · ":""}${meta?[maps[e.map].name,e.team,tabs[e.tab]].join(' · '):esc(gameTerm(e.tag))}</small></span></button>`
}
const spotsMirage=[
 [110,277,'КТ-спавн'],[350,148,'Т-спавн'],
 [141,68,'Дом Б',['Дома Б','Доме Б','Апсы','Апартаменты','Апсов','Апсах']],
 [50,108,'Форест'],[96,188,'Кухня'],[203,131,'Шорт'],[174,154,'Андер'],
 [150,182,'Окно'],[239,192,'Мид'],[203,221,'Коннектор'],[162,245,'Джангл'],
 [286,245,'Пит',['Пита','Рампа','Рампы','Рампу','Рампой']],
 [272,301,'Палас'],[168,328,'Тикет',['Билет']]
];
const spotsAncient=[
 [202,51,'КТ-спавн'],[195,348,'Т-спавн'],
 [137,61,'Темпл',['Темпла','Темплу','Храм','Храма','Храму']],
 [87,89,'Фаер'],[54,186,'Штаны',['Штанов','Штанами','Мейн','Мейна','Мейном']],
 [126,166,'Пончик'],[189,211,'Мид'],[154,249,'Старт'],[249,250,'Девятка'],
 [191,118,'Редрум',['Красная','Красную','Красное']],
 [268,127,'Темное',['Тёмное']],[351,124,'Светлое'],
 [246,186,'Кейв',['Кейва','Кейве','Кейву','Пещера','Пещеру','Пещере','Пещеры']],
 [351,214,'Рампа']
];
const spotsInferno=[
 [40,291,'Т-спавн'],[361,140,'КТ-спавн'],
 [148,54,'Единица'],[206,52,'Гробы'],[265,43,'Церковь',['Церкви','Руины']],[155,104,'Тройка'],
 [171,169,'Банан'],[245,174,'Цемент'],[139,229,'Старт'],[222,253,'Мид'],
 [289,199,'Арка'],[307,225,'Лонг'],[374,187,'Библиотека'],
 [151,290,'Кухня'],[208,337,'Секонд'],[256,284,'Бойлер'],
 [300,313,'Шорт'],[301,347,'Палас',['Паласа','Ковры','Ковров']],
 [370,343,'Большие',['Больших','Большими','Яма','Яму','Ямы','Яме']]
];
const spotsDust2=[
 [153,367,'Т-спавн'],[215,94,'КТ-спавн'],
 [29,29,'Головы'],[108,46,'Окно'],[24,146,'Тоннель'],
 [46,202,'Темное',['Тёмное','Тёмка','Тёмке','Тёмки','Тёмку','Темка']],
 [130,149,'Нишка'],[70,268,'Пески'],[95,333,'Титаник'],
 [163,209,'Мид'],[206,176,'Бокс'],[216,244,'Пальма'],[208,311,'Суицид'],
 [297,248,'Банка'],[300,302,'Такси'],[345,257,'Яма'],
 [270,137,'Шорт'],[322,141,'Длина'],[384,112,'Кар'],
 [262,39,'Гендальф'],[326,29,'Гусь']
];
const mapSpots={anubis:spotsAU,mirage:spotsMirage,ancient:spotsAncient,inferno:spotsInferno,dust2:spotsDust2};
const highlights=['anubis/calls/T/B','mirage/calls/T/A','inferno/calls/T/A',
 'dust2/calls/T/A','nuke/calls/T/A','ancient/calls/T/A','cache/calls/T/A'];
// Концы линии и маркеры используют одни координаты. Последний штрих доходит до центра крестика.
function sketchRoute(x,y,curve,endX,endY,dashes=20){
 return `<circle cx="${x}" cy="${y}" r="10"/>
  <path pathLength="${dashes*20}" stroke-dasharray="9 11" stroke-dashoffset="-11" d="M${x} ${y} ${curve} ${endX} ${endY}"/>
  <path transform="translate(${endX} ${endY})" d="M-11-11L11 11M-11 11L11-11"/>`;
}
const sketches={
 anubis:sketchRoute(52,208,'Q205 -46',370,146,21),
 mirage:sketchRoute(48,156,'Q154 40',334,100,15)+sketchRoute(134,224,'Q275 216',334,100,12),
 inferno:sketchRoute(52,194,'H165Q187 194 187 172V125Q187 102 210 102L',365,102),
 dust2:sketchRoute(51,187,'C165 -106 230 356',388,63,23),
 nuke:sketchRoute(70,213,'L180 159V81L',350,50,18)+sketchRoute(193,222,'L290 177L',350,50,12),
 ancient:sketchRoute(42,172,'C148 200 299 174 251 93C197 3 121 154 256 153Q334 154',395,85,29),
 cache:sketchRoute(51,76,'L156 76L270 182L',376,182,18)+sketchRoute(51,182,'L156 182L270 76L',376,76,18)
};
let featuredIndex=0,homeCategory='calls',slideTimer;
let rotating=!window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
function scheduleCall(){
 clearTimeout(slideTimer);
 if(rotating&&!location.hash&&!document.hidden)slideTimer=setTimeout(()=>{
  if(dialog.open||document.activeElement===$('#featured a'))return scheduleCall();
  changeCall(1);
 },5000);
}
function changeCall(delta){
 featuredIndex=(featuredIndex+delta+highlights.length)%highlights.length;
 showCall();
}
function rotationControl(){
 const button=$('#rotation');
 button.innerHTML=icon(rotating?'pause':'play');
 button.title=rotating?'Остановить автосмену':'Включить автосмену';
 button.setAttribute('aria-label',button.title);
 $('#featured').setAttribute('aria-live',rotating?'off':'polite');
 scheduleCall();
}
document.addEventListener('visibilitychange',scheduleCall);
function showCall(){
 const item=entries.find(e=>e.id===highlights[featuredIndex])||current;
 const scenes=$('#scenes');
 if(!scenes.innerHTML)scenes.innerHTML=highlights.map((id,i)=>
  `<img class="scene" src="${id.split('/')[0]}-hero.jpg" alt="" fetchpriority="${i===featuredIndex?'high':'low'}">`).join('');
 scenes.querySelectorAll('.scene').forEach((image,i)=>image.classList.toggle('shown',i===featuredIndex));
 $('#featured').innerHTML=`
  <svg class="sketch" aria-hidden="true" viewBox="0 0 460 260" fill="none" stroke="currentColor" stroke-width="4" stroke-linecap="round" stroke-linejoin="round">
   ${sketches[item.map]}
  </svg>
  <div class="intro">
   <div class="eyebrow">${icon('calls')} Тактика раунда</div>
   <h1>${esc(item.title)}</h1>
   <p>${maps[item.map].name} <span>·</span> ${item.team==='T'?'Атака':'Защита'} <span>·</span> ${esc(gameTerm(item.tag))}</p>
   <a href="#${item.id}">Открыть тактику ${icon('arrow')}</a>
  </div>`;
 rotationControl();
 $('#pages').textContent='0'+(featuredIndex+1)+' / 0'+highlights.length;
}
function showMaps(tab){
 homeCategory=tab;
 $('#category').querySelectorAll('button').forEach(button=>button.setAttribute('aria-pressed',button.dataset.category===tab));
 $('#mapCards').innerHTML=Object.entries(maps).map(([key,m])=>{
  const cards=(ready?publicEntries:defaults).filter(e=>e.map===key&&e.tab===tab);
  const first=cards.find(e=>e.team==='T')||cards[0];
  return `<a class="cover" href="#${first.id}">
   <img src="${key}.jpg" alt="">${icon('arrow')}
   <strong>${m.name}</strong><small>${tabs[tab]} · ${cards.length}</small>
  </a>`;
 }).join('');
}
function selectedNav(){
 const nav=$('#nav'),button=nav.querySelector('.active');
 nav.style.setProperty('--bar-x',(button?.offsetLeft||0)+'px');
 nav.style.setProperty('--bar-width',(button?.offsetWidth||0)+'px');
}
const topNav=$('#nav');
window.addEventListener('resize',selectedNav);
document.fonts?.ready.then(selectedNav);
function render(){
 clearTimeout(slideTimer);
 current=resolveWorkspace(location.hash.slice(1))||entries.find(e=>e.id==="anubis/calls/T/B");
 const home=!location.hash;
 document.body.classList.toggle('landing',home);
 $('#home').hidden=!home;
 document.body.classList.toggle('personalView',!!workspace);
 $('#workspace').hidden=!workspace;
 const {map,tab,team,id,tag,title,voice,steps,heading,plan,s}=current;
 document.title=title+' • '+maps[map].name+' — Roundbook';
 visible=(current.custom?personalEntries:ready?publicEntries:defaults).filter(x=>x.map===map&&x.tab===tab&&x.team===team);
 if(!topNav.innerHTML)topNav.innerHTML=Object.entries(tabs).map(([k,v])=>`<button data-tab="${k}">${icon(k)}${v}</button>`).join('');
 for(const button of topNav.querySelectorAll('button')){
  const active=!home&&!workspace&&button.dataset.tab===tab;
  button.classList.toggle('active',active);
  button.setAttribute('aria-pressed',active);
 }
 selectedNav();
 $('#tools').innerHTML='<button data-action="search" aria-label="Поиск в общей библиотеке" title="Общая библиотека" class="find">'+icon('search')+'<span>Общая библиотека</span><kbd>Ctrl K</kbd></button>'+btn('favorites','save','Избранное','box')+accountTools();
 document.body.classList.toggle('viewOnly',!canEdit());
 document.body.classList.toggle('managing',managing);
 $('#mode').hidden=!managing;
 if(managing&&!cloud)$('#mode').innerHTML='<strong>Администратор</strong><span>Личные версии скрыты</span><button class="auth" data-action="admin">Черновики · '+publisher.count()+' / Публикация и выход</button>';
 if(home){
  pause();
  if($('#board').classList.contains('big'))toggleBig();
  filterBy='';
  document.title='Roundbook • Тактики CS2';
  const category=$('#category');
  if(!category.innerHTML)category.innerHTML=Object.entries(tabs).map(([k,v])=>
   `<button data-category="${k}">${icon(k)}${v}</button>`).join('');
  showMaps(homeCategory);
  showCall();
  return;
 }
 if(workspace)drawWorkspace();
 else{
 $('#maps').innerHTML=Object.entries(maps).map(([k,v])=>`<button data-map="${k}" aria-pressed="${k===map}" class="map ${k===map?'active':''}"><img src="${k}.jpg" alt="">${v.name}${k===map?'<i>'+icon('check')+'</i>':''}</button>`).join('');
 $('#side').innerHTML=`<h2>${tab==='calls'?'Коллы на раунд':tabs[tab]}</h2><div class="teams">${['T','CT'].map(t=>`<button data-team="${t}" class="${t===team?'active':''}" aria-pressed="${t===team}">${icon(t)}${t==='T'?'Атака':'Защита'}</button>`).join('')}</div>
 ${filtersHTML()}<div class="list">${visible.map(e=>itemHTML(e)).join('')}</div>${canEdit()?'<button class="new" aria-label="Добавить" title="Добавить" data-action="create">'+icon("plus")+' Добавить</button>':''}<button class="shuffle" data-action="shuffle" aria-label="Случайный материал">${icon('shuffle')}<span>${tab==='calls'?'Случайный колл':'Другой вариант'}</span></button>`;
 }
 for(const selector of workspace?['.list']:['#maps','.list']){
  const box=$(selector),el=box.querySelector('.active');if(!el)continue;box.scrollLeft=el.offsetLeft-box.offsetLeft-(box.clientWidth-el.clientWidth)/2;if(box.scrollHeight>box.clientHeight)box.scrollTop=el.offsetTop-box.offsetTop-box.clientHeight/2+el.clientHeight/2;
 }
 $('#detail').innerHTML=`<div class="line"><div class="tags"><b class="${team}">${team}</b>${esc(gameTerm(tag))}</div><div class="line">${canEdit()?btn("edit","edit",managing?"Редактировать для всех":"Редактировать"):""}${btn('link','link','Скопировать ссылку')}${btn('save','save',fav.has(id)?'Убрать из избранного':'В избранное','plain '+(fav.has(id)?'saved':''))}</div></div>
 <h1>${esc(title)}</h1>
 ${canEdit()&&!managing?'<div class="bookActions">'+(current.custom?'':'<button data-action="take">Скопировать к себе</button>')+'<button data-action="book">'+icon('plus')+' В стратбук</button></div>':''}${roundInfo(current)}
 <div class="quote"><div class="line"><b>${icon(tab==='calls'?'mic':tab)}${({calls:'В голосовой чат',nades:'Задача гранаты',positions:'Главное правило',tips:'Идея'})[tab]}</b>${btn('copy','copy','Скопировать текст')}</div><p>${esc(voice)}</p></div>
 ${current.tracks?shotList(compileTracks(current.tracks),true):""}${lineupHTML(current)}<div><h3>${esc(heading)}</h3><ol>${steps.map((x,i)=>'<li><i>'+(i+1)+'</i><span>'+esc(x)+'</span></li>').join('')}</ol></div>
 ${plan?'<details><summary>'+icon('plan')+'План Б</summary><p>'+esc(plan)+'</p></details>':''}
 ${extrasHTML(current)}${tab==='nades'&&!current.origin?'<p class="note">Зона показана приблизительно. Прицел и способ броска проверь на тренировочном сервере.</p>':''}`;
 for(const selector of ['#detail','#side'])$(selector).scrollTop=0;
 lower=current.tracks?current.floor==="lower":!!s.lower&&!current.routes;
 draw();
}
function draw(){
 pause();progress=0;scale=1;dx=dy=0;
 const {map,s,routes,legend,marks,zone,tag}=current;
 const m=maps[map],nuke=map==='nuke',other=nuke&&!!s.lower!==lower;
 const approach=!lower&&!current.custom&&!current.shared&&current.approach;
 const routeLines=approach?approach.map(trackLine):current.tracks?(lower===(current.floor==='lower')?routes:null):lower?s.down:routes;
 playback=current.tracks&&routeLines?compileTracks(approach||current.tracks):null;
 // Stop the library preview once everyone has taken position. Smoke can outlast the play.
 if(playback&&!current.custom&&!current.shared){
  const lastAction=Math.max(...playback.paths.map(p=>p.end),...playback.shots.map(s=>s.land));
  playback.duration=Math.min(playback.duration,Math.ceil(lastAction+1));
 }
 const showRoutes=routes&&routeLines;const counts=current.counts||[current.fast?5:3,2];
 const colors=current.tracks?trackColors:[green,blue,'#ffb454','#d2a4ff','#ff899e'];
 let svg='<defs>'+colors.map((c,i)=>`<marker id="arrow${i}" viewBox="0 0 10 10" refX="8" refY="5" markerWidth="5.2" markerHeight="5.2" orient="auto-start-reverse"><path d="M0 0 10 5 0 10 2 5Z" fill="${c}"/></marker>`).join('')+'</defs>';
 svg+='<image href="'+(lower?'lower':map)+'.png" width="400" height="400"/>';
 for(const [key,site] of Object.entries(m.sites)){
  if(nuke&&!!site.lower!==lower)continue;
  const [x,y]=site.point,col=key==='A'?'#ffab62':'#6dcaff';
  svg+=`<g transform="translate(${x},${y})"><rect x="-11" y="-11" width="22" height="22" rx="5" fill="#141820" stroke="${col}" stroke-width="1.5"/><text fill="${col}" font-size="15" font-weight="850" y="5.5" text-anchor="middle">${key}</text></g>`;
 }
 if(labelsOn)svg+=labels(lower?'lower':map);
 if(showRoutes)routes.forEach((_,i)=>{
  const pts=routeLines[i];
  svg+=`<g stroke-linejoin="round" stroke-linecap="round" fill="none"><polyline points="${pts}" stroke="#0a0d11" stroke-width="3" opacity=".68"/><polyline id="path${i}" points="${pts}" stroke="${colors[i]}" stroke-width="1.55" marker-end="url(#arrow${i})"/></g>`;
  svg+=directionMarks(pts,colors[i]);
 });
 const flight=!other&&current.tab==='nades'&&zone&&current.origin;
 if(flight)svg+=throwGraphic(current);
 if(!other&&zone){
  const [x,y]=zone,c=tag==='Огонь'?'#ff9556':tag==='Флеш'?'#ffeb8c':green;
  svg+=`<circle cx="${x}" cy="${y}" r="${current.origin?13:22}" stroke="${c}" stroke-dasharray="4 3" fill="${c}" fill-opacity=".19" stroke-width="2"/>${current.tab==='tips'?'':'<circle cx="'+x+'" cy="'+y+'" r="5" fill="'+c+'" stroke="#12151a" stroke-width="2"/>'}`;
 }
 function dot(x,y,c,text){return `<g class="player" transform="translate(${x},${y})">${showRoutes?'':'<circle r="10.4" fill="'+c+'" opacity=".21"/>'}<circle r="${showRoutes?7:8}" fill="${c}" stroke="#10151b" stroke-width="1.5"/><text y="${showRoutes?2.8:3.3}" text-anchor="middle" fill="#0b1014" font-size="${showRoutes?8:9.5}" font-weight="850">${text}</text></g>`}
 if(flight)svg+='<g id="flightFrame"></g>';
 if(!other&&marks)marks.forEach(([x,y],i)=>svg+=dot(x,y,colors[i],i+1));
 if(playback)svg+='<g id="trackFrame"></g>';
 else if(showRoutes)routes.forEach((_,i)=>svg+=dot(0,0,colors[i],counts[i]));
 const view=nuke?(lower?'124 100 202 220':'5 39 395 326'):map==='mirage'?'10 21 390 355':'-7 -4 414 408';
 const floors=nuke?`<button data-action="upper" class="floor ${lower?'':'active'}">Верх</button><button data-action="lower" class="floor ${lower?'active':''}">Низ</button>`:'';
 $('#board').innerHTML=`<div class="line bar"><b>${icon('map')}${m.name}</b><div class="line">${floors}${btn('labels','label','Подписи позиций',labelsOn?'mini on':'mini')}${btn('minus','minus','Отдалить','mini')}${btn('plus','plus','Приблизить','mini')}${btn('big',$('#board').classList.contains('big')?'close':'big','Развернуть или свернуть','mini')}</div></div>
 <div id="screen"><svg id="radar" viewBox="${view}" role="img" aria-label="${esc(current.title)}. ${esc(legend.join(', '))}">${svg}</svg></div>
 <div class="legend">${(other||current.tracks)&&!showRoutes?'Схема на другом этаже':legend.map((l,i)=>'<span><i style="background:'+(current.origin&&i===0?blue:zone&&tag==='Огонь'?'#ff9556':zone&&tag==='Флеш'?'#ffeb8c':current.origin?green:colors[i])+'"></i>'+(current.tracks?'':routes?(counts[i])+' · ':marks&&marks.length>1?(i+1)+' · ':'')+esc(l)+'</span>').join('')}</div>
 <div class="controls">${showRoutes||flight?btn('play','play',flight?'Показать полёт гранаты':'Воспроизвести схему','play')+btn('reset','reset','В начало')+'<input aria-label="Ход розыгрыша" type="range" min="0" max="1000" value="0"><output></output><button data-action="speed" class="mini">'+speed+'×</button>':'<span class="note">'+(other?'Переключи этаж, чтобы увидеть отметку.':current.origin?'Линия связывает старт с целью. Траекторию смотри в видео.':zone?'Пунктир обозначает примерную зону.':'Цифры отмечают позиции игроков.')+'</span>'}</div>`;
 if(flight)$('#board').insertAdjacentHTML?.('beforeend','<small class="flightNote">Схема от старта до цели · без учёта отскоков</small>');
 if(showRoutes||flight){move();$('.controls input').oninput=e=>{progress=e.target.value/1000;move()}}
 const area=$('#screen');
 area.onpointerdown=e=>{if(scale>1){area.setPointerCapture(e.pointerId);area.start=[e.clientX-dx,e.clientY-dy]}};
 area.onpointermove=e=>{if(area.hasPointerCapture(e.pointerId)){dx=e.clientX-area.start[0];dy=e.clientY-area.start[1];zoom(0)}};
}
function timelineDuration(){
 if(current.tab==='nades')return Number(current.flight)||2;
 return playback?.duration||8;
}
function move(){
 if(current.tab==='nades')$('#flightFrame').innerHTML=flightFrame(current,progress);
 else if(playback)$('#trackFrame').innerHTML=trackFrame(playback,current.tracks,progress*playback.duration);
 else document.querySelectorAll('.player').forEach((el,i)=>{
  const path=$('#path'+i);if(!path)return;
  const len=path.getTotalLength(),p=path.getPointAtLength(8+(len-22)*progress);
  el.setAttribute('transform','translate('+p.x+','+p.y+')');
 });
 $('.controls input').value=progress*1000;
 $('.controls input').style.setProperty('--progress',progress*100+'%');
 const duration=timelineDuration();
 const label=current.tab==='nades'?t=>t.toFixed(1).replace('.',','):timeLabel;
 $('.controls output').textContent=current.tab==='nades'&&!current.flight?Math.round(progress*100)+'%':label(progress*duration)+' / '+label(duration)+(current.tab==='nades'?' с':'');
}
function pause(){
 cancelAnimationFrame(frame);frame=null;
 if($('.play')){$('.play').innerHTML=icon('play');$('.play').title=current.tab==='nades'?'Показать полёт гранаты':'Воспроизвести схему';$('.play').setAttribute('aria-label','Воспроизвести схему')}
}
function tick(time){
 progress=Math.min(1,progress+(time-last)*speed/(1000*timelineDuration()));last=time;move();
 if(progress===1)pause();else frame=requestAnimationFrame(tick);
}
function zoom(d){
 scale=Math.min(3,Math.max(1,scale+d));
 const clip=(v,max)=>Math.min(max,Math.max(-max,v));
 dx=clip(dx,$('#screen').clientWidth*(scale-1)/2);dy=clip(dy,$('#screen').clientHeight*(scale-1)/2);
 $('#radar').style.transform='translate('+dx+'px,'+dy+'px) scale('+scale+')';
 $('#screen').classList.toggle('movable',scale>1);
}

const terms={
 'Колл':'Короткий план для команды. Перед стартом договоритесь, кто несёт бомбу и кто даёт первую гранату.',
 'Сплит':'Одновременный выход на точку с двух направлений. Дождись сигнала второй группы.',
 'Мейн, шорт, мид':'Основной вход на точку, короткий путь и центр карты. У каждой карты свои названия проходов.',
 'Контакт':'Идём тихо, пока нас не заметят. После первого выстрела ускоряемся вместе.',
 'Размен':'Второй игрок сразу атакует соперника, который убил первого. Держи дистанцию в один шаг от угла.',
 'Смок, флеш, молотов':'Смок закрывает обзор, флеш слепит, молотов на несколько секунд перекрывает проход.',
 'Ретейк':'Совместный возврат потерянной точки. Договоритесь, кто обезвреживает бомбу и кто прикрывает.',
 'Под позицию':'Установи бомбу так, чтобы с названной позиции было видно игрока, который её обезвреживает.',
 'Радар':'Число на маршруте показывает размер группы. Длительность анимации условная. На Nuke переключи этаж вручную, чтобы продолжить спуск.'
};
function modal(title,content){
 pause();dialog.innerHTML='<div class="line"><h2 id="modalTitle">'+title+'</h2>'+btn('close','close','Закрыть')+'</div>'+content;dialog.showModal();dialog.scrollTop=0;
}
function browse(saved){
 modal(saved?'Избранное':'Общая библиотека','<input type="search" aria-label="Поиск" placeholder="Например, Mirage или дым"><div id="results"></div>');
 const input=$('dialog input');
 input.oninput=()=>{
  const q=input.value.toLowerCase().trim().split(/\s+/);
  const hits=(saved?entries:ready?publicEntries:defaults).filter(e=>{
   let full=[maps[e.map].name,e.map,e.title,e.site,e.tag,gameTerm(e.tag),tabs[e.tab],e.team,e.team==='T'?'атака':'защита',e.voice,e.src?.label,e.src?.event,e.aim,e.from,...(e.searchAliases||[]),...e.steps].join(' ').toLowerCase();
   if(e.map==='dust2'&&e.site==='A'&&/машин|\bcar\b|кар[ау]?(?:\s|[.,]|$)/.test(full))full+=' кар car машина машины';
   if(mapSpots[e.map]){
    full+=' '+[e.plan,...(e.roles||[]),...(e.legend||[])].join(' ').toLowerCase();
    for(const [,,name,aliases] of mapSpots[e.map]){
     if(!aliases)continue;
     const names=[name,...aliases].map(s=>s.toLowerCase());
     if(names.some(s=>full.includes(s)))full+=' '+names.join(' ');
    }
   }
   return (!saved||fav.has(e.id))&&q.every(w=>full.includes(w));
  });
  $('#results').innerHTML=hits.map(e=>itemHTML(e,true)).join('')||'<p>'+(saved&&!fav.size?'Сохраняй материалы значком закладки рядом с заголовком.':'Ничего не найдено. Попробуй другое название.')+'</p>';
 };
 input.oninput();input.focus();
}
async function copy(value){
 try{await navigator.clipboard.writeText(value);notice('Скопировано')}
 catch{modal('Скопируй вручную','<input readonly aria-label="Текст для копирования">');$('dialog input').value=value;$('dialog input').select()}
}
function toggleBig(){
 const big=$('#board').classList.toggle('big');
 $('[data-action=big]').innerHTML=icon(big?'close':'big');zoom(0);
}
document.addEventListener('click',ev=>{
 const el=ev.target.closest('button');
 if(!el)return;
 const {map,tab,team,id,action,category}=el.dataset;
 if(category)return showMaps(category);
 if(el.dataset.kind!==undefined&&workspace){
  workspaceType=el.dataset.kind;
  const target=!workspaceType||current.tab===workspaceType?current:workspace.cards.find(e=>e.tab===workspaceType);
  if(target===current){
   drawWorkspace();
   $('#side .active')?.scrollIntoView({block:'nearest',inline:'center'});
  }else go(target,workspace);
  return;
 }
 if(id){
  const target=entries.find(e=>e.id===id);
  if(!target)return;
  if(current.team!==target.team||current.tab!==target.tab||current.map!==target.map)filterBy="";
  const inside=workspace?.ids.has(id)&&el.closest('#side,#workspace,#detail');
  go(target,inside?workspace:null);
  if(!inside&&innerWidth<1001)document.getElementById("side").scrollIntoView();
  return;
 }
 if(map||team||tab){filterBy="";
  const pool=(ready?publicEntries:defaults).filter(e=>e.map===(map||current.map)&&e.tab===(tab||current.tab)&&e.team===(team||current.team));
  return go(pool.find(e=>!map&&e.site===current.site)||pool[0]);
 }
 switch(action){
 case 'previousCall':case 'nextCall':
  return changeCall(action==='nextCall'?1:-1);
 case 'rotateCalls':
  rotating=!rotating;
  return rotationControl();
 case 'admin':return publisher.login();
 case 'scope':return changeScope();
 case 'retry':return loadCards();
 case 'create':return editItem();
 case 'edit':return editItem(current);
 case 'library':return library();
 case 'profile':try{return openProfile()}catch(err){notice(err.message);break}
 case 'cmd':return copy(current.cmd);
 case 'search':browse(false);break;
 case 'favorites':browse(true);break;
 case 'close':dialog.close();break;
 case 'help':modal('Словарь игрока',Object.entries(terms).map(([k,v])=>'<p><b>'+k+'</b><br>'+v+'</p>').join(''));break;
 case 'shuffle':{const rest=visible.filter(x=>x!==current);if(!rest.length)return notice("Других вариантов в фильтре нет");go(rest[Math.floor(Math.random()*rest.length)]);break}
 case 'save':{
  if(activeAccount){
   const next=new Set(fav),id=current.id;
   if(next.has(id))next.delete(id);else next.add(id);
   return persist(changes,personal.books,next).then(()=>{
    fav=next;render();notice(next.has(id)?'Добавлено в избранное':'Удалено из избранного');
   }).catch(err=>notice(err.message));
  }
  if(fav.has(current.id))fav.delete(current.id);else fav.add(current.id);
  const on=fav.has(current.id);el.classList.toggle('saved',on);
  el.title=on?'Убрать из избранного':'В избранное';el.setAttribute('aria-label',el.title);
  try{localStorage.setItem('roundbook-saved',JSON.stringify([...fav]));notice(on?'Добавлено в избранное':'Удалено из избранного')}
  catch{notice('Избранное доступно до перезагрузки')}break}
 case 'link':return shareCard(current);
 case 'backBook':return workspace?.book?showBook(workspace.book):openLibrary();
 case 'shareBook':return shareBook(workspace.book).catch(e=>notice(e.message));
 case 'newMaterial':return newMaterial(current.tab);
 case 'take':{
  const {ids,items}=collectCards([current],false);
  return (items.length?persist([...changes,...items]):Promise.resolve()).then(()=>{
   go(personalEntries.find(e=>e.id===ids[0]));notice(items.length?'Копия сохранена':'Уже в твоей библиотеке');
  }).catch(e=>notice(e.message));
 }
 case 'book':return chooseBook(current);
 case 'private':return openLibrary('items');
 case 'rounds':return myRounds();
 case 'copy':copy(current.voice);break;
 case 'big':toggleBig();break;
 case 'upper':case 'lower':lower=action==='lower';draw();break;
 case 'labels':labelsOn=!labelsOn;draw();break;
 case 'minus':zoom(-.5);break;
 case 'plus':zoom(.5);break;
 case 'seekShot':{
  if(current.tracks&&(!playback||lower!==(current.floor==='lower'))){lower=current.floor==='lower';draw()}
  const shot=playback?.shots[Number(el.dataset.shot)];
  if(shot){pause();progress=(shot.at+Math.min(.4,shot.flight*.25))/playback.duration;move();if(innerWidth<1001)$('#board').scrollIntoView()}
  break;
 }
 case 'reset':pause();progress=0;move();break;
 case 'speed':speed=speed===1?1.5:speed===1.5?2:speed===2?.5:1;el.textContent=speed+'×';break;
 case 'play':
  if(frame){pause();break}
  if(progress>=1)progress=0;last=performance.now();el.innerHTML=icon('pause');el.title='Пауза';el.setAttribute('aria-label','Пауза');frame=requestAnimationFrame(tick);break;
 }
});
document.addEventListener('keydown',e=>{
 if(e.key==='Escape'&&!dialog.open&&$('#board').classList.contains('big'))toggleBig();
 if((e.ctrlKey||e.metaKey)&&e.code==='KeyK'){e.preventDefault();if(!dialog.open)browse(false)}
});
window.addEventListener('hashchange',()=>{
 const fromHome=!$('#home').hidden;
 render();
 if(fromHome||!location.hash||workspace)window.scrollTo(0,0);
});
render();
loadCards().then(()=>{if(!cloud&&/[?&#](code|error_code)=/.test(location.href))return accountCallback()});

function labels(map){
 const spots={
  ...mapSpots,
  cache:[[125,159,'Зиг'],[221,107,'Мейн'],[161,189,'Хайвей'],[238,226,'Мид'],[145,274,'Вент'],[233,325,'B-мейн']],
  nuke:[[153,248,'Лобби'],[223,103,'Рампа'],[191,178,'Радио'],[178,277,'Улица'],[263,245,'Мейн']],
  lower:[[224,124,'Рампа'],[269,189,'Двери'],[178,243,'Вент']]
 };
 return spots[map].map(([x,y,name])=>`<text class="label" text-anchor="middle" x="${x}" y="${y}">${name}</text>`).join('');
}
