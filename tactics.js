'use strict';
// Stored types are also used by shared cards and the simulator.
function gameTerm(type){return type==='Огонь'?'Молотов':type}
// A point stores radar x/y, outgoing speed multiplier and wait before departure.
const trackColors=['#beff3c','#4bdfff','#ffb454','#d2a4ff','#ff899e'];
const effects={
 'Дым':['#bccada',18,22],'Флеш':['#fff495',0.6,18],'Огонь':['#ff903e',7,19],
 'HE':['#ff6262',0.8,16],'Ложная':['#d0a6ff',12,10]
};
function cleanTracks(tracks,point,floor,roster=5){
 const check=(ok,message)=>{if(!ok)throw Error(message)};
 const valid=(n,min,max)=>Number.isFinite(n)&&n>=min&&n<=max;
 check(Array.isArray(tracks)&&tracks.length>=1&&tracks.length<=5,'Нужно от одной до пяти линий.');
 const token=id=>{check(typeof id==='string'&&/^[a-zA-Z0-9_-]{1,60}$/.test(id),'Проверь событие.');return id};
 let total=0;
 const result=tracks.map(({count,points,throws,nav},i)=>{
  check(Number.isInteger(count)&&count>0&&count<=5,'Проверь состав группы.');
  total+=count;
  check(Array.isArray(points)&&points.length>=1&&points.length<=80,'Линия '+(i+1)+' требует от 1 до 80 точек.');
  check(Array.isArray(throws)&&throws.length<=count*4,'Допустимо до четырёх бросков на игрока.');
  const used=new Map();
  check(nav===undefined||nav===floor,'Проверь карту маршрута.');
  let previous;
  return {count,...(nav?{nav}:{}),...(points.some(p=>typeof p[2]==='string')?{radar:floor}:{}),points:points.map(([x,y,rate,wait,area,sync])=>{
   check((valid(rate,0.25,2)||typeof rate==='string'&&Object.hasOwn(paces,rate))&&valid(wait,0,120),'Проверь скорость и остановки.');
   const p=[...point([x,y]),rate,wait];
   if(sync!=null)p[5]=token(sync);
   if(!nav)return p;
   const hit=snapNav(nav,[p[0],p[1],rate,wait,area],previous);
   check(hit&&(!previous||navLeg(nav,previous,hit)),'Нет прохода на линии '+(i+1)+'. Переставь точку.');
   if(sync!=null)hit[5]=p[5];
   previous=hit;
   return hit;
  }),throws:throws.map(({player,at,kind,flight,target,id,anchor,after,recover})=>{
   check(Number.isInteger(player)&&valid(player,1,count)&&typeof kind==='string'&&Object.hasOwn(effects,kind),'Проверь игрока и тип гранаты.');
   check(valid(at,0,600)&&valid(flight,0.1,15),'Проверь время броска и полёта.');
   used.set(player,(used.get(player)||0)+1);
   check(used.get(player)<=4,'У игрока может быть до четырёх гранат.');
   if(anchor!=null)check(Number.isInteger(anchor)&&valid(anchor,0,points.length-1),'Проверь точку броска.');
   if(recover!=null)check(valid(recover,0,10),'Проверь время смены оружия.');
   return {player,at,kind,flight,target:point(target),...(recover?{recover}:{}),...(id!=null?{id:token(id)}:{}),...(after!=null?{after:token(after)}:{}),...(anchor!=null?{anchor}:{})};
  })};
 });
 check(total===roster,'Распредели всех игроков по линиям.');
 if(result.some(t=>t.throws.some(s=>s.after||s.id||s.anchor!=null)||t.points.some(p=>p[5])))scheduleTracks(result);
 return result;
}
function groupName(tracks,i){
 const n=1+tracks.slice(0,i).reduce((s,t)=>s+t.count,0);
 return tracks[i].count===1?String(n):n+'–'+(n+tracks[i].count-1);
}
function trackLine(t){return routeShape(t).points.map(([x,y])=>Number(x.toFixed(3))+','+Number(y.toFixed(3))).join(' ')}
function compileTracks(tracks){
 let duration=1;
 const shots=[],{shapes,release}=scheduleTracks(tracks);
 const paths=tracks.map((track,i)=>{
  let end=0;
  const {points,anchors,elapsed,waits}=shapes[i];
  const nodes=points.map(([x,y,rate,wait],j)=>{
   if(j)end+=elapsed[j]-elapsed[j-1];
   const arrive=end;
   end+=waits.get(j)||0;
   return {x,y,arrive,leave:end};
  });
  const position=time=>{
   for(let j=0;j<nodes.length;j++){
    const a=nodes[j],b=nodes[j+1];
    if(!b||time<a.leave)return [a.x,a.y];
    if(time<b.arrive){
     const f=(time-a.leave)/(b.arrive-a.leave);
     return [a.x+(b.x-a.x)*f,a.y+(b.y-a.y)*f];
    }
   }
  };
  duration=Math.max(duration,end);
  for(const s of track.throws){
   const at=release(s,i),land=at+s.flight,until=land+effects[s.kind][1];
   const number=tracks.slice(0,i).reduce((n,t)=>n+t.count,s.player);
   shots.push({...s,at,number,i,origin:position(at),land,until});
   duration=Math.max(duration,until);
  }
  return {nodes:anchors.map(k=>nodes[k]),position,end};
 });
 for(const s of shots){
  s.exits=[];
  if(!s.id)continue;
  tracks.forEach((track,k)=>track.points.forEach((p,j)=>{
   if(p[5]===s.id&&j+1<track.points.length)s.exits.push('№'+groupName(tracks,k)+' в '+Number(paths[k].nodes[j].leave.toFixed(2))+' с');
  }));
 }
 return {paths,shots:shots.sort((a,b)=>a.at-b.at),duration:Math.ceil(duration*10)/10};
}
function timeLabel(t){return Math.floor(t/60)+':'+String(Math.floor(t%60)).padStart(2,'0')}
function shotSVG(s,time,guide=false){
 if(!guide&&(time<s.at||time>=s.until))return '';
 const [x,y]=s.origin,[u,v]=s.target,[color,,radius]=effects[s.kind];
 const f=Math.max(0,Math.min(1,(time-s.at)/s.flight)),a=x+(u-x)*f,b=y+(v-y)*f;
 const label=!guide&&time-s.at<Math.min(.65,s.flight*.35)
  ?'<text class="label" text-anchor="middle" x="'+Math.max(24,Math.min(376,x))+'" y="'+(y<25?y+24:y-15)+'">'+gameTerm(s.kind)+'</text>':'';
 if(guide||time<s.land)return '<line x1="'+x+'" y1="'+y+'" x2="'+u+'" y2="'+v+'" stroke="'+color+'" stroke-width="2" stroke-dasharray="4 3"/><circle cx="'+u+'" cy="'+v+'" r="7" stroke="'+color+'" stroke-width="2" fill="none"/><circle cx="'+a+'" cy="'+b+'" r="4" fill="'+color+'" stroke="#111"/>'+label;
 return '<circle cx="'+u+'" cy="'+v+'" r="'+radius+'" fill="'+color+'" fill-opacity=".42" stroke="'+color+'" stroke-width="1.6" stroke-dasharray="4 2"/>';
}
function trackFrame(plan,tracks,time){
 const seen=[];
 const dots=plan.paths.map(({position},i)=>{
  const [x,y]=position(time),color=trackColors[i];
  let px,py;
  for(const [dx,dy] of [[0,0],[16,0],[-16,0],[0,16],[0,-16],[16,16],[-16,-16],[16,-16],[-16,16],[32,0],[-32,0],[0,32],[0,-32]]){
   px=Math.max(8,Math.min(392,x+dx));py=Math.max(8,Math.min(392,y+dy));
   if(seen.every(([a,b])=>Math.hypot(a-px,b-py)>=16))break;
  }
  seen.push([px,py]);
  return '<line x1="'+x+'" y1="'+y+'" x2="'+px+'" y2="'+py+'" stroke="'+color+'" stroke-width="1.5"/><g transform="translate('+px+','+py+')"><circle r="7.5" stroke="#10151b" stroke-width="1.25" fill="'+color+'"/><text y="2.4" font-size="7" font-weight="850" text-anchor="middle" fill="#10151b">'+groupName(tracks,i)+'</text></g>';
 });
 return plan.shots.map(s=>shotSVG(s,time)).join('')+dots.join('');
}
function shotList(plan,seek=false){
 if(!plan.shots.length)return '';
 const rows=plan.shots.map((s,k)=>{
  const label=`<span>${k+1}.</span> ${gameTerm(s.kind)} <b style="color:${trackColors[s.i]}">№${s.number}</b>`;
  return seek?`<button type="button" class="shotRow" data-action="seekShot" data-shot="${k}">${label}</button>`:`<div class="shotRow">${label}</div>`;
 });
 return '<h3>Последовательность гранат</h3>'+rows.join('');
}

function routePoints(line){return line.trim().split(/\s+/).map(p=>[...p.split(',').map(Number),1,0])}
function startTracks(old,map,team,site){
 if(old?.tracks)return structuredClone(old.tracks);
 if(old?.routes)return old.routes.map((line,i)=>({
  count:old.counts?.[i]??(old.routes.length===1?5:i?2:3),points:routePoints(line),throws:[]
 }));
 if(old?.marks?.length)return old.marks.map(([x,y],i)=>({count:i?1:6-old.marks.length,points:[[x,y,team==='CT'?'m4':'ak',0]],throws:[]}));
 return [{count:5,points:[],throws:[]}];
}
function setupTactics(root,old,map,team,site){
 let tracks=startTracks(old,map,team,site),i=0,j=0,mode='route',shot=-1,time=0,playId=0;
 const history=[],roster=old?.roster||5,defaultPace=team==='T'?'ak':'m4';
 for(const track of tracks){
  track.radar=map;
  for(const s of track.throws)if(!s.id)s.id=crypto.randomUUID();
 }
 const remaining=()=>roster-tracks.reduce((n,t)=>n+t.count,0);
 const minimum=t=>Math.max(1,...t.throws.map(s=>s.player));
 const playerCount=n=>n+(n===1?' игрок':n===5?' игроков':' игрока');
 const donor=()=>[tracks[i],...tracks].find(t=>t.count>minimum(t));
 const button=(key,title,on=false)=>'<button type="button" data-tool="'+key+'" class="'+(on?'selected':'')+'">'+title+'</button>';
 const options=(pairs,val)=>pairs.map(([k,label])=>'<option value="'+k+'" '+(String(val)===String(k)?'selected':'')+'>'+label+'</option>').join('');
 const number=(key,label,value,max,min=0)=>'<label>'+label+'<input type="number" step="any" min="'+min+'" max="'+max+'" required data-field="'+key+'" value="'+value+'"></label>';
 const record=()=>{history.push(structuredClone({tracks,i,j,shot,mode,time}));if(history.length>60)history.shift()};
 const active=()=>tracks[i];
 const plan=()=>compileTracks(tracks);
 const floor=map==='nuke'&&(old?.floor==='lower'||(!old?.routes&&!old?.tracks&&site==='B'))?'lower':map;
 if(!old)tracks[0].nav=floor;
 const q=selector=>root.querySelector(selector);
 const stop=()=>{cancelAnimationFrame(playId);playId=0};
 const reset=()=>{stop();mode='route';j=0;shot=-1;time=0};
 function diagram(){
  const p=plan(),t=active();
  let svg='<image href="'+floor+'.png" width="400" height="400"/>'+labels(floor);
  for(const k of [...tracks.keys()].filter(k=>k!==i).concat(i)){
   const line=tracks[k];
   if(!line.points.length)continue;
   const shape=trackLine(line);
   svg+='<polyline stroke="'+trackColors[k]+'" opacity="'+(i===k||mode==='preview'?1:.45)+'" stroke-width="1.5" fill="none" stroke-linejoin="round" points="'+shape+'"/>';
   if(k===i||mode==='preview')svg+=directionMarks(shape,trackColors[k],line.points);
  }
  if(mode==='preview')svg+='<g class="tkFrame"></g>';
  else if(mode==='route'){
   svg+=t.points.map(([x,y,,wait],index)=>'<circle data-index="'+index+'" cx="'+x+'" cy="'+y+'" r="'+(index===j?6:3.6)+'" fill="'+(index===j?'#fff':trackColors[i])+'" stroke="#10151b" stroke-width="1.5"/>'+(wait?'<text pointer-events="none" class="label" x="'+(x+6)+'" y="'+(y-6)+'">'+wait+'с</text>':'')).join('');
  }else{
   const s=t.throws[shot];
   const [x,y]=p.paths[i].position(mode==='aim'?time:p.shots.find(a=>a.id===s?.id)?.at??time);
   svg+=p.shots.filter(a=>a.i===i&&(!s||a.target===s.target)).map(a=>shotSVG(a,a.at,true)).join('');
   if(x!=null)svg+='<circle cx="'+x+'" cy="'+y+'" r="6" fill="'+trackColors[i]+'" stroke="#111"/>';
  }
  q('svg').innerHTML=svg;
 }
 function render(){
  const t=active(),node=t.points[j],p=plan(),path=p.paths[i],s=t.throws[shot];
  const base=1+tracks.slice(0,i).reduce((a,b)=>a+b.count,0);
  const eventOptions=exclude=>p.shots.filter(a=>a.id!==exclude).map(a=>[a.id,gameTerm(a.kind)+' · №'+a.number+' · '+a.land.toFixed(1)+' с']);
  const actual=a=>p.shots.find(x=>x.id===a.id).at.toFixed(1);
  const preset=map==='anubis'&&team==='T'?'<label>Взять готовый путь<select data-field="lane">'+options([['','Выбери маршрут'],...Object.entries(lanesAU).map(([k,v])=>[k,v[0]])],'')+'</select></label>':'';
  const pointControls=node?`
   <div class="tkRow">${button('prev','←')}<select aria-label="Точка" data-field="point">${options(t.points.map((_,k)=>[k,'Точка '+(k+1)+' · '+path.nodes[k].arrive.toFixed(1)+' с']),j)}</select>${button('next','→')}</div>
   <div class="tkPair" style="grid-template-columns:minmax(0,1.65fr) minmax(0,1fr)"><label>Скорость<select data-field="rate">${options(paceOptions(node[2]),node[2])}</select></label>
   ${number('wait',node[5]?'Пауза, с':j?'Пауза, с':'Задержка, с',node[3],120)}</div>
   <label>Ждать в точке до события<select data-field="sync">${options([['','Без ожидания'],...eventOptions()],node[5]||'')}</select></label>
   <small><span class="depart">Выход в ${path.nodes[j].leave.toFixed(1)} с.</span> Скорость до следующей точки. Событие — срабатывание гранаты. Задержка отсчитывается после прибытия и события.</small>
   <div class="tkRow">${button('all','Скорость на весь путь')}${button('delete','Удалить точку')}</div>`:'';
  const layers=t.nav&&node?navChoices(floor,node):[];
  const low=layers.reduce((a,b)=>a.z<b.z?a:b,layers[0]),high=layers.reduce((a,b)=>a.z>b.z?a:b,layers[0]);
  const level=low&&high.z-low.z>60?'<label>Уровень точки<select data-field="layer">'+options([[high.id,'Верхний'],[low.id,'Нижний']],node[4])+'</select></label>':'';
  const back=t.points.length>1&&t.points.length<80?'<label>Обратный путь<select data-field="back">'+options([['','Вернуться к точке…'],...t.points.slice(0,-1).map((_,k)=>[k,'Точка '+(k+1)])],'')+'</select></label>':'';
  const route=`<label>Прокладка пути<select data-field="routing">${options([['auto','По геометрии карты'],['manual','Вручную']],t.nav?'auto':'manual')}</select></label>
   ${preset}${pointControls}${level}${back}
   <div class="tkRow">${button('clear','Нарисовать заново')}${node&&j<t.points.length-1?button('insert','Вставить точку'):''}</div>
   <small>${t.nav?'Отметь старт и цель. Добавь промежуточную точку, чтобы пройти через нужный коридор.':'Ручной путь соединяет точки напрямую.'} Точки можно перетаскивать.</small>`;
  const grenades=`<div class="tkRow">${button('addShot','＋ Бросок')}${s?button('removeShot','Удалить'):''}</div>
   ${t.throws.map((a,k)=>button('event'+k,'№'+(base+a.player-1)+' · '+gameTerm(a.kind)+' · '+actual(a)+' с',k===shot)).join('')}
   ${s?`<div class="tkPair"><label>Игрок<select data-field="player">${options(Array.from({length:t.count},(_,k)=>[k+1,'№'+(base+k)]),s.player)}</select></label><label>Граната<select data-field="kind">${options(Object.keys(effects).map(k=>[k,gameTerm(k)]),s.kind)}</select></label></div>
   <label>Откуда бросить<select data-field="anchor">${options([['','На ходу по времени'],...t.points.map((_,k)=>[k,'Точка '+(k+1)])],s.anchor??'')}</select></label>
   <label>После срабатывания<select data-field="after">${options([['','Без привязки'],...eventOptions(s.id)],s.after||'')}</select></label>
   <div class="tkPair">${number('at',s.after||s.anchor!=null?'Задержка, с':'Бросок, с',s.at,600)}${number('flight','Полёт, с',s.flight,15,.1)}</div>
   <small>Нажми на радар, чтобы изменить цель. При выборе точки игрок ждёт там до броска. Событие и прибытие учитываются вместе. Пунктир показывает направление, зоны приблизительные.</small>`:'<small>Выбрано '+time.toFixed(1)+' с. Добавь бросок и укажи цель на радаре.</small>'}`;
  const free=remaining(),max=roster-tracks.reduce((n,line)=>n+(line===t?0:minimum(line)),0);
  const lines=tracks.map((line,k)=>'<button type="button" aria-pressed="'+(k===i)+'" data-tool="group'+k+'" style="--ink:'+trackColors[k]+'" class="tkGroup '+(k===i?'selected':'')+'">Линия '+(k+1)+' · '+playerCount(line.count)+'</button>');
  root.innerHTML=`<div class="tkTop"><div class="tkRow">${lines.join('')}
   ${tracks.length<roster?button('addLine','＋ Добавить линию'):''}</div>${button('undo','↶ Отменить')}</div>
   <div class="tkCounts"><label>Игроков на линии ${i+1} <select data-field="count">${options(Array.from({length:max-minimum(t)+1},(_,n)=>[n+minimum(t),playerCount(n+minimum(t))]),t.count)}</select></label>
   <span>${free?'Свободно · '+playerCount(free):'Все '+roster+' на линиях'}</span>
   ${tracks.length>1?button('removeLine','Удалить линию'):''}</div>
   <div class="tkLayout"><div><svg viewBox="0 0 400 400" aria-label="Редактор маршрутов"></svg></div>
   <div class="fields"><div class="tkRow">${button('route','Путь',mode==='route'||mode==='insert')}${button('shot','Гранаты',mode==='shot')}${button('preview','Просмотр',mode==='preview')}</div>
   <strong style="color:${trackColors[i]}">${t.count===1?'Игрок':'Игроки'} ${groupName(tracks,i)} · ${path.end.toFixed(1)} с</strong>
   ${mode==='preview'?`<div class="tkRow">${button('run','▶ Пуск')}<output></output></div><input type="range" min="0" max="${p.duration}" step="0.01" value="${time}" aria-label="Время раунда"><small>Передвинь ползунок и перейди в «Гранаты», чтобы добавить бросок в этот момент.</small>${shotList(p)}`:mode==='aim'?'<strong>Укажи цель броска на радаре</strong><small>Затем выбери гранату, игрока и время.</small>':mode==='shot'?grenades:mode==='insert'?'<small>Нажми на карту, чтобы вставить точку после выбранной.</small>':route}
   <small role="status"></small></div></div>`;
  diagram();
  if(mode==='preview')sync(p);
 }
 function sync(p=plan()){
  q('output').textContent=time.toFixed(1)+' / '+p.duration.toFixed(1)+' с';
  q('input[type=range]').value=time;
  q('.tkFrame').innerHTML=trackFrame(p,tracks,time);
 }
 function warn(msg){q('[role=status]').textContent=msg}
 // Reject the whole edit when either adjacent leg is unreachable.
 function fit(points,nav){
  if(!nav)return points.map(p=>{const out=p.slice(0,4);if(p[5])out[5]=p[5];return out});
  const result=[];
  for(const p of points){
   const prev=result.at(-1),hit=snapNav(nav,p,prev);
   if(!hit||prev&&!navLeg(nav,prev,hit))return null;
   if(p[5])hit[5]=p[5];
   result.push(hit);
  }
  return result;
 }
 function rejectPoint(){
  render();warn('Нет прохода. Поставь точку ближе к проходу или выбери другой уровень.');
 }
 root.onclick=ev=>{
  const key=ev.target.closest('button')?.dataset.tool;
  if(!key)return;
  if(key!=='undo'&&q('input:invalid')){q('input:invalid').reportValidity();return}
  const t=active();
  if(key==='run'){
   if(playId){stop();ev.target.textContent='▶ Пуск';return}
   const preview=plan(),end=preview.duration;
   if(time>=end)time=0;
   let last=performance.now();
   ev.target.textContent='Ⅱ Пауза';
   function step(now){
    if(!root.isConnected||!root.closest('dialog').open){stop();return}
    time=Math.min(end,time+(now-last)/1000);last=now;sync(preview);
    if(time<end)playId=requestAnimationFrame(step);
    else{stop();ev.target.textContent='▶ Пуск'}
   }
   playId=requestAnimationFrame(step);return;
  }
  stop();
  if(key==='undo'){
   if(!history.length)return warn('Пока нет изменений.');
   ({tracks,i,j,shot,mode,time}=history.pop());
   if(mode==='insert')mode='route';
  }else if(key==='addLine'){
   const source=donor();
   if(tracks.length>=roster)return;
   if(!remaining()&&!source)return warn('Освободи игрока без бросков на одной из линий.');
   record();
   if(!remaining())source.count--;
   tracks.push({count:1,points:[],throws:[],nav:floor,radar:map});
   i=tracks.length-1;reset();
  }else if(key==='removeLine'){
   if(tracks.length===1)return;
   if(t.throws.length&&!ev.target.dataset.confirm){
    ev.target.dataset.confirm='1';ev.target.textContent='Удалить вместе с бросками?';return;
   }
   const ids=new Set(t.throws.map(s=>s.id));
   if(tracks.some(a=>a!==t&&(a.throws.some(s=>ids.has(s.after))||a.points.some(p=>ids.has(p[5])))))return warn('Сначала сними ожидание бросков этой линии.');
   record();tracks.splice(i,1);i=Math.max(0,i-1);reset();
  }else if(key.startsWith('group')){i=Number(key.slice(5));reset()}
  else if(key==='preview'){
   if(tracks.some(a=>!a.points.length))return warn('Поставь старт каждой группы.');
   mode=key;time=Math.min(time,plan().duration);
  }else if(key==='shot'){
   if(!t.points.length)return warn('Сначала поставь старт.');
   if(mode==='route')time=plan().paths[i].nodes[j].arrive;
   mode=key;shot=t.throws.length?0:-1;
  }else if(key==='route'||key==='insert')mode=key;
  else if(key==='prev'||key==='next')j=Math.min(t.points.length-1,Math.max(0,j+(key==='next'?1:-1)));
  else if(key.startsWith('event'))shot=Number(key.slice(5));
  else if(key==='addShot'){
   if(t.throws.length>=4*t.count)return warn('У каждого игрока максимум четыре гранаты.');
   mode='aim';render();return;
  }else{
   if(key==='clear'&&t.throws.length)return warn('Перед очисткой удали броски или выбери готовый путь.');
   if(key==='delete'&&t.points.length===1&&t.throws.length)return warn('Нужна точка старта для бросков.');
   if(key==='delete'&&t.throws.some(s=>s.anchor===j))return warn('Сначала перенеси бросок из этой точки.');
   if(key==='removeShot'){
    const id=t.throws[shot].id;
    if(tracks.some(a=>a.throws.some(s=>s.after===id)||a.points.some(p=>p[5]===id)))return warn('Сначала сними ожидание этой гранаты.');
   }
   record();
   if(key==='all')t.points.forEach(a=>a[2]=t.points[j][2]);
   if(key==='clear'){t.points=[];t.nav=floor;j=0}
   if(key==='delete'){
    const next=fit(t.points.filter((_,k)=>k!==j),t.nav);
    if(!next){history.pop();rejectPoint();return}
    for(const s of t.throws)if(s.anchor>j)s.anchor--;
    t.points=next;j=Math.max(0,j-1);
   }
   if(key==='removeShot'){t.throws.splice(shot,1);shot=t.throws.length-1}
  }
  render();
 };
 root.oninput=ev=>{
  if(ev.target.type==='range'){stop();q('[data-tool=run]').textContent='▶ Пуск';time=Number(ev.target.value);sync()}
 };
 root.onchange=ev=>{
  ev.stopPropagation();
  const el=ev.target,key=el.dataset.field,val=el.value;
  if(!key||!el.checkValidity())return;
  const t=active();
  if(key==='point'){j=Number(val);render();return}
  stop();record();
  if(key==='back'&&val!==''){
   const prior=t.points[Number(val)],dest=prior.slice();
   dest[2]=t.points.at(-1)[2];dest[3]=0;dest.length=Math.min(5,dest.length);
   if(t.nav&&!navLeg(t.nav,t.points.at(-1),dest)){history.pop();rejectPoint();return}
   t.points.push(dest);j=t.points.length-1;render();return;
  }
  if(key==='count'){
   t.count=Number(val);
   for(const line of tracks){
    if(remaining()>=0)break;
    if(line!==t)line.count-=Math.min(-remaining(),line.count-minimum(line));
   }
   reset();render();return;
  }
  if(['sync','anchor','after'].includes(key)){
   if(key==='sync'){
    if(val)t.points[j][5]=val;else t.points[j].length=Math.min(t.points[j].length,5);
   }else{
    const s=t.throws[shot];
    if(val==='')delete s[key];else s[key]=key==='anchor'?Number(val):val;
    s.at=0;
   }
   try{plan()}catch(error){
    ({tracks,i,j,shot,mode,time}=history.pop());render();warn(error.message);return;
   }
   render();return;
  }
  if(key==='lane'&&val&&(t.throws.some(s=>s.anchor!=null)||t.points.some(p=>p[5]))){
   history.pop();render();warn('Сначала отвяжи события от точек маршрута.');return;
  }
  if(key==='routing'||key==='layer'||key==='lane'&&val){
   const nav=key==='routing'?(val==='auto'?floor:null):key==='lane'?null:t.nav;
   const points=key==='lane'?routePoints(lanesAU[val][1]).map(([x,y])=>[x,y,defaultPace,0]):structuredClone(t.points);
   if(key==='layer')points[j][4]=Number(val);
   const next=fit(points,nav);
   if(!next){history.pop();rejectPoint();return}
   if(nav)t.nav=nav;else delete t.nav;
   t.points=next;if(key==='lane')j=0;
  }
  if(key==='rate'||key==='wait')t.points[j][key==='rate'?2:3]=Object.hasOwn(paces,val)?val:Number(val);
  if(['player','at','flight','kind'].includes(key))t.throws[shot][key]=key==='kind'?val:Number(val);
  if(el.type==='number'){
   q('strong').textContent=(t.count===1?'Игрок ':'Игроки ')+groupName(tracks,i)+' · '+plan().paths[i].end.toFixed(1)+' с';
   if(mode==='shot'){
    const updated=plan().shots;
    t.throws.forEach((s,k)=>{
     const x=updated.find(a=>a.id===s.id);
     q('[data-tool="event'+k+'"]').textContent='№'+x.number+' · '+gameTerm(s.kind)+' · '+x.at.toFixed(1)+' с';
    });
   }
   else q('[data-field=point]').innerHTML=options(plan().paths[i].nodes.map((a,k)=>[k,'Точка '+(k+1)+' · '+a.arrive.toFixed(1)+' с']),j);
   if(q('.depart'))q('.depart').textContent='Выход в '+plan().paths[i].nodes[j].leave.toFixed(1)+' с.';
   diagram();return;
  }
  render();
 };
 let drag=null;
 function coords(ev){
  const box=q('svg').getBoundingClientRect();
  return [(ev.clientX-box.left)/box.width,(ev.clientY-box.top)/box.height].map(x=>Math.max(0,Math.min(400,Math.round(x*400))));
 }
 root.onpointerdown=ev=>{
  if(q('input:invalid'))return;
  if(!ev.target.closest('svg')||mode==='preview'||ev.button!==0)return;
  ev.preventDefault();
  const t=active(),xy=coords(ev),k=ev.target.dataset.index;
  if(mode==='aim'){
   mode='shot';record();
   let player=1;
   while(t.throws.filter(a=>a.player===player).length>=4)player++;
   t.throws.push({id:crypto.randomUUID(),player,kind:'Дым',at:Math.min(600,Number(time.toFixed(1))),flight:2,target:xy});
   shot=t.throws.length-1;
  }else if(mode==='shot'){
   if(shot<0)return warn('Сначала нажми «＋ Бросок».');
   record();t.throws[shot].target=xy;
  }else if(k!==undefined){
   j=Number(k);drag={id:ev.pointerId,moved:false};root.setPointerCapture(ev.pointerId);diagram();return;
  }else{
   if(t.points.length>=80)return warn('Максимум 80 точек на линию.');
   const index=mode==='insert'?j+1:t.points.length;
   const points=t.points.slice();
   points.splice(index,0,[...xy,points[index-1]?.[2]||defaultPace,0]);
   const next=fit(points,t.nav);
   if(!next){rejectPoint();return}
   record();for(const s of t.throws)if(s.anchor>=index)s.anchor++;j=index;t.points=next;mode='route';
  }
  render();
 };
 root.onpointermove=ev=>{
  if(!drag||drag.id!==ev.pointerId)return;
  if(!drag.moved){record();drag.moved=true}
  const t=active(),old=t.points[j],prev=t.points[j-1],next=t.points[j+1];
  const p=[...coords(ev),old[2],old[3]];
  const hit=t.nav?snapNav(t.nav,p,old):p;
  if(!hit||t.nav&&((prev&&!navLeg(t.nav,prev,hit))||(next&&!navLeg(t.nav,hit,next)))){
   warn('Точка за пределами прохода.');return;
  }
  if(old[5])hit[5]=old[5];
  warn('');t.points[j]=hit;diagram();
 };
 root.onpointerup=root.onpointercancel=ev=>{
  if(drag?.id===ev.pointerId){drag=null;render()}
 };
 render();
 return ()=>({tracks,floor,roster});
}
