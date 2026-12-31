const fs=require('node:fs'),vm=require('node:vm'),assert=require('node:assert/strict');
const context={document:{querySelector(){return null},addEventListener(){}},URL};
const src=['maps.js','lineups.js','ancient.js','anubis.js','navigation-data.js','navigation.js','timing.js','setplays.js','plays.js','tactics.js','editor.js','admin.js','review.js','app.js'].map(file=>fs.readFileSync(file,'utf8').split('const green=')[0]).join('\n');
vm.runInNewContext(src+';this.result={maps,entries,cleanItem,lanesAU,compileTracks,navMesh,navLeg,distance}',context);
const {entries,maps,lanesAU,cleanItem}=context.result;
assert.equal(new Set(entries.map(e=>e.id)).size,entries.length);
assert.equal(context.gameTerm('Огонь'),'Молотов');
for(const e of entries){
 const copy=[e.title,e.voice,e.heading,e.plan,e.src?.fact,...e.steps,...e.legend,...(e.roles||[])].join(' ');
 assert.doesNotMatch(copy,/(?<![а-яё])(?:свет|света|светом|свете|огонь|двойка|вспышк[аиуе])(?![а-яё])/iu,e.id);
 if(e.tab==='calls')assert(!e.voice.includes('№'),e.id);
 assert(e.voice&&e.title&&e.steps.every(Boolean)&&e.legend.every(Boolean));
 assert(e.zone||e.marks||e.routes);
 if(e.ref)assert(e.url.startsWith('https://csnades.gg/anubis/')&&e.origin&&/^setpos [-0-9. ]+;setang [-0-9. ]+$/.test(e.cmd));
 if(e.routes&&e.counts){assert.equal(e.routes.length,e.counts.length);assert.equal(e.counts.reduce((p,n)=>p+n,0),e.roster||5)}
 if(e.links)for(let k of e.links)assert(entries.some(n=>(n.ref||n.id)===k&&n.tab==="nades"&&n.map===e.map&&n.team===e.team));
 const c=cleanItem({...e,counts:e.counts||(e.routes?.length===1?[5]:[3,2])});
 assert.equal(c.id,e.id);
}
const water=lanesAU.con[1].split(' ').map(p=>p.split(',').map(Number));
const cross=water.findIndex(([x])=>x<210);
assert(water.slice(0,cross).some(([x,y])=>x>=260&&y>250&&y<275));
assert(water.slice(0,cross).some(([x,y])=>x>=240&&y>=228&&y<=237));
assert(water[cross][1]>=227&&water[cross][1]<=237);
assert(!water.some(([x,y])=>x<212&&x>190&&y>245));
const au=entries.filter(e=>e.map==='anubis');
assert.equal(au.filter(x=>x.ref).length,28);
console.log('Total',entries.length,'Anubis',au.length,'pro',au.filter(e=>e.src).length);
for(const k of ['T','CT'])console.log(k,...['calls','nades','positions','tips'].map(t=>t+': '+au.filter(e=>e.team===k&&e.tab===t).length));

// Anubis, Awpy 2000955. Keep the NAV-checked turns when simplifying polylines.
const test=require('node:test');
for(const [key,[,line]] of Object.entries(lanesAU)){
 test('Anubis '+key+' starts in TSpawn',()=>{
  const [a,b]=line.split(' ').map(p=>p.split(',').map(Number));
  for(const distance of [0,8]){
   const t=distance/Math.hypot(b[0]-a[0],b[1]-a[1]);
   const [x,y]=a.map((v,i)=>v+(b[i]-v)*t);
   const X=x*13.3632-2796,Y=3328-y*13.3632;
   assert(X>=-864&&X<=800&&Y>=-1872&&Y<=-976);
  }
 });
}
for(const [keys,segment] of [
 [['gate','ruins'],'137,289 125,261 120,252'],
 [['con','boats','water'],'245,314 254,294 270,293 275,281 273,270 268,257'],
 [['con'],'224,233 198,233 186,234 177,240 156,236 152,225'],
 [['water'],'268,237 256,233 226,233'],
 [['boats'],'278,221 292,215 295,186'],
 [['boats'],'312,185 319.63,179.47 336.29,148.09 331,135'],
 [['bridge','walk','palace'],'245,314 244,295 215,276 200,260 200,220'],
 [['walk'],'200,220 231,194 226,161'],
 [['palace'],'200,220 231,194 226,134'],
 [['walk'],'290,135 279.43,117.14']
]){
 test('Anubis '+keys.join('/')+' via '+segment,()=>{
  for(const key of keys)assert((' '+lanesAU[key][1]+' ').includes(' '+segment+' '),key);
 });
}

test('Anubis · все коллы имеют броски и синхронные выходы',()=>{
 const cards=au.filter(e=>e.tab==='calls');
 assert.equal(cards.length,30);
 assert.equal(cards.filter(e=>e.team==='CT').length,13);
 for(const e of cards){
  const plan=context.result.compileTracks(e.tracks);
  assert(plan.shots.length>0&&plan.shots.some(s=>s.exits.length),e.id);
  for(const s of plan.shots){
   assert(Number.isFinite(s.at)&&s.land>s.at&&s.until<=plan.duration);
   const p=e.tracks[s.i].points[s.anchor];
   assert(Math.hypot(s.origin[0]-p[0],s.origin[1]-p[1])<.001,e.id);
  }
  e.tracks.forEach((t,i)=>t.points.forEach((p,k)=>{
   assert.equal(typeof p[2],'string');
   if(!p[5])return;
   const event=plan.shots.find(s=>s.id===p[5]);
   const node=plan.paths[i].nodes[k];
   assert(event.land>=node.arrive-.001,e.id+' · '+p[5]);
   assert(node.leave>=event.land+p[3]-.001,e.id);
  }));
 }
});

test('Ancient — обе стороны, источники и позиции для тренировки',()=>{
 const cards=entries.filter(e=>e.map==='ancient'&&e.tab==='nades'&&e.origin&&!e.guide&&!e.schematic);
 assert.equal(new Set(cards.map(e=>e.url)).size,cards.length);
 for(const [team,min] of [['T',44],['CT',48]]){
  const pool=cards.filter(e=>e.team===team);
  assert(pool.length>=min);
  for(const tag of ['Дым','Флеш','Огонь','HE'])assert(pool.some(e=>e.tag===tag));
 }
 for(const e of cards){
  assert.match(e.url,/^https:\/\/csnades\.gg\/ancient\//);
  assert.match(e.cmd,/^setpos [-0-9. ]+;setang [-0-9. ]+$/);
  const [,x,y]=e.cmd.split(' ');
  assert.equal(e.origin[0],Math.round((Number(x)+2953)/12.8));
  assert.equal(e.origin[1],Math.round((2164-y)/12.8));
  assert(e.date&&e.aim&&Number(e.flight)>0&&!e.technique.includes('undefined'));
 }
 for(const e of entries.filter(e=>e.map==='ancient'&&e.tab==='calls'))assert(e.links?.length);
});

test('Новые раскидки четырёх карт — стороны, источники и команды тренировки',()=>{
 const urls=new Set();
 for(const [map,t,ct] of [['mirage',84,33],['dust2',64,25],['inferno',52,30],['anubis',52,4]]){
  const pool=entries.filter(e=>e.map===map&&e.tab==='nades'&&e.origin&&!e.guide&&!e.schematic);
  for(const [team,min] of [['T',t],['CT',ct]])assert(pool.filter(e=>!e.ref&&e.team===team).length>=min);
  for(const e of pool){
   assert(!urls.has(e.url),e.url);
   urls.add(e.url);
   assert(e.url.startsWith('https://csnades.gg/'+map+'/'));
   assert(e.aim&&e.date&&Number(e.flight)>0&&!e.technique.includes('undefined'));
   assert(['T','CT'].includes(e.team)&&['A','B','M'].includes(e.site));
   if(e.cmd)assert.match(e.cmd,/^setpos [-0-9. ]+;setang [-0-9. ]+$/);
   else assert(e.steps.some(s=>s.includes('Старт и цель примерные')));
  }
  for(const e of entries.filter(e=>e.map===map&&e.tab==='calls'))assert(e.links?.length,e.id);
 }
});

test('Все гранаты · источник, старт, цель и сохранение при копировании',()=>{
 const pool=entries.filter(e=>e.tab==='nades');
 assert.equal(pool.length,488);
 assert.equal(pool.filter(e=>e.guide).length,10);
 assert.equal(pool.filter(e=>e.schematic).length,14);
 assert.equal(pool.filter(e=>!e.guide&&!e.schematic).length,464);
 for(const n of pool){
  assert(n.from?.trim()&&n.origin&&n.zone,n.id);
  assert(context.result.distance(n.origin,n.zone)>1,n.id);
  assert.equal(cleanItem(n).from,n.from);
  if(n.guide){
   const src=pool.find(x=>x.id===n.guide);
   for(const k of ['map','team','tag','from','origin','zone','technique','url','flight','cmd'])assert.deepEqual(n[k],src[k],n.id+' '+k);
  }
  if(n.schematic){
   assert(!n.cmd&&!n.url&&n.steps[0].includes('Примерный старт'),n.id);
   assert(cleanItem(n).schematic);
   if(['cache','nuke'].includes(n.map)){
    const c=entries.find(x=>x.id===n.id.replace('/nades/','/calls/'));
    const [shot]=context.result.compileTracks(c.tracks).shots;
    assert.equal(context.result.distance(shot.origin,n.origin),0,n.id);
    assert.equal(shot.flight,Number(n.flight),n.id);
   }
  }else assert(n.url&&Number(n.flight)>0,n.id);
 }
});
test('Все тактики · индивидуальный старт, прикрытие, интервалы и условия выхода',()=>{
 const calls=entries.filter(x=>x.tab==='calls');
 assert.equal(calls.length,136);
 assert.equal(new Set(calls.map(x=>x.steps[0])).size,calls.length);
 for(const c of calls){
  const {shots,paths}=context.result.compileTracks(c.tracks);
  for(let player=1;player<=(c.roster||5);player++){
   const kit=shots.filter(s=>s.number===player).map(s=>s.kind);
   assert(kit.length<=4&&kit.filter(x=>x==='Флеш').length<=2,c.id);
   for(const kind of ['Дым','Огонь','HE'])assert(kit.filter(x=>x===kind).length<=1,c.id);
  }
  if(c.map==='nuke'&&c.team==='T'&&c.site==='B'){
   const smoke=shots.find(s=>s.kind==='Дым');
   for(const path of paths)for(let t=smoke.land;t<smoke.until;t+=.05){
    assert(context.result.distance(path.position(t),smoke.target)>=22,c.id+' · маршрут уходит в дым у дверей');
   }
  }
  if(c.id.includes('/set-')||c.id.includes('/pro-'))assert(c.roles.join(' ').includes('№5'),c.id);
  if(!shots.some(s=>s.kind==='Флеш'))assert(c.steps.some(t=>t.includes('Без флешки')),c.id);
  if(!shots.some(s=>s.kind==='Дым')&&shots.some(s=>s.kind==='Флеш'))assert(c.steps.some(t=>t.includes('Дыма нет')),c.id);
  for(const [i,s] of shots.entries()){
   for(const b of shots.slice(0,i))if(s.i===b.i&&s.player===b.player)assert(Math.abs(s.at-b.at)>=1.09,c.id);
  }
 }
});
test('Dust II · вырожденный треугольник не перехватывает точки мида',()=>{
 const mesh=context.result.navMesh('dust2');
 assert.equal(mesh[487].enabled,false);
});

for(const map of ['ancient','mirage','dust2','inferno','anubis']){
 test(map+' · привязка гранат, проходимость и время выхода',()=>{
  const {distance,navLeg,navMesh,compileTracks}=context.result;
  const sets=entries.filter(e=>e.map===map&&e.id.includes('/calls/')&&(e.id.includes('/set-')||e.id.includes('/pro-')||e.legacy));
  for(const team of ['T','CT']){
   const side=sets.filter(e=>e.team===team);
   assert(side.length>=7);
   for(const site of ['A','B','M'])assert(side.some(e=>e.site===site));
  }
  for(const e of sets){
   const {tracks,id,links}=e, {paths,shots}=compileTracks(tracks);
   assert.equal(shots.length,2,id);
   assert.equal(new Set(links).size,shots.length,id);
   const go=shots.find(s=>s.id==='go').land;
   const smoke=shots.find(s=>s.kind==='Дым');
   const other=shots.find(s=>s.kind==='Огонь'||s.kind==='Флеш');
   if(smoke&&other)assert(distance(smoke.target,other.target)>=36,id+' · дым перекрывает огонь или вспышку');
   for(const shot of shots){
    const n=entries.find(x=>(x.ref||x.id)===links[shot.i]);
    assert(n.cmd&&/места/i.test(n.technique),id);
    assert.equal(shot.kind,n.tag,id);
    assert.equal(shot.flight,Number(n.flight),id);
    assert.deepEqual(shot.target,n.zone,id);
    assert(distance(shot.origin,n.origin)<2,id);
    const eye=Number(n.cmd.split(';')[0].split(' ')[3]);
    const floor=navMesh(map)[tracks[shot.i].points[0][4]].z;
    assert(Math.abs(eye-floor-62)<30,id);
    const doubleFlash=shots.every(s=>s.kind==='Флеш');
    assert(shot.at>=1.2&&shot.land<=go&&(shot.until>go||doubleFlash&&go-shot.land<=.81),id);
    assert(paths[shot.i].nodes[0].leave>=shot.at+1,id);
   }
   for(const [i,t] of tracks.entries()){
    assert.equal(t.nav,map,id);
    if(i>1){
     const dt=paths[i].nodes[0].leave-go;
     assert(dt>=.14&&dt<=.36&&paths[i].end-go<8,id);
    }
    for(const other of tracks.slice(0,i))assert(distance(other.points[0],t.points[0])>=4,id);
    for(let k=1;k<t.points.length;k++){
     const a=t.points[k-1],b=t.points[k],leg=navLeg(map,a,b);
     assert(leg,id);
     const length=leg.slice(1).reduce((sum,p,j)=>sum+distance(leg[j],p),0);
     assert(length>=1&&length<=distance(a,b)*1.6+5,id+' · обход');
    }
    for(const s of shots.filter(s=>s.kind==='Огонь'||s.kind==='HE')){
     for(let time=s.land;time<s.until;time+=.05){
      assert(distance(paths[i].position(time),s.target)>=(s.kind==='Огонь'?19:16),id+' · свой урон');
     }
    }
   }
  }
 });
}

test('Все раунды · движение после броска, зоны действия и выход по сигналу',()=>{
 const {compileTracks,distance,navLeg}=context.result;
 for(const e of entries.filter(e=>e.tab==='calls')){
  const {id,tracks}=e;
  assert(tracks?.length,id);
  const {paths,shots}=compileTracks(tracks);
  assert(shots.length,id);
  const nades=e.links.map(k=>entries.find(n=>(n.ref||n.id)===k));
  for(const n of nades){
   const match=shots.filter(s=>s.kind===n.tag&&distance(s.target,n.zone)<.01);
   assert(match.length,id+' · нет броска '+n.title);
   if(n.origin&&!n.schematic)for(const s of match){
    assert(distance(s.origin,n.origin)<2,id+' · старт '+n.title);
    assert.equal(s.flight,Number(n.flight),id);
    const floor=context.result.navMesh(e.map)[tracks[s.i].points[s.anchor][4]].z;
    assert(Math.abs(Number(n.cmd.split(';')[0].split(' ')[3])-floor-62)<30,id+' · высота');
   }
  }
  for(const t of [...tracks,...(e.approach||[])]){
   assert(t.points.length>=2,id);
   for(let j=1;j<t.points.length;j++){
    const a=t.points[j-1],b=t.points[j],leg=navLeg(t.nav,a,b);
    const length=leg.slice(1).reduce((sum,p,k)=>sum+distance(leg[k],p),0);
    assert(length>=1&&length<=distance(a,b)*1.8+6,id+' · обход '+j);
   }
  }
  for(const [i,t] of tracks.entries()){
   const path=paths[i];
   if(e.approach){
    assert.equal(e.approach[i].count,t.count);
    assert(distance(e.approach[i].points.at(-1),t.points[0])<5,id);
   }
   for(const [j,p] of t.points.entries()){
    if(!p[5])continue;
    const event=shots.find(s=>s.id===p[5]),node=path.nodes[j];
    assert(node.arrive<=event.land+.001&&node.leave>=event.land+p[3]-.001,id);
   }
   for(const s of shots.filter(s=>s.i===i)){
    const node=path.nodes[s.anchor];
    assert(node.arrive<=s.at+.001&&node.leave>=s.at+1-.001,id);
    assert(s.anchor<t.points.length-1&&distance(path.position(path.end),s.origin)>=5,id+' · нет движения после '+s.id);
   }
   for(const s of shots.filter(s=>s.kind==='Огонь'||s.kind==='HE')){
    for(let time=s.land;time<s.until;time+=.05){
     assert(distance(path.position(time),s.target)>=(s.kind==='Огонь'?19:16),id+' · свой урон');
    }
   }
  }
  for(const smoke of shots.filter(s=>s.kind==='Дым')){
   for(const s of shots.filter(s=>s.kind!=='Дым'&&s.land<smoke.until&&s.until>smoke.land)){
    assert(distance(smoke.target,s.target)>=36,id+' · дым перекрывает '+s.id);
   }
  }
 }
});

test('Старые версии и шаблоны сохраняют исходные линии и позиции',()=>{
 for(const card of entries.filter(c=>c.legacy)){
  const old=card.legacy;
  const counts=old.routes?.length===1?[5]:[3,2];
  const saved=cleanItem({...old,counts});
  assert(!saved.tracks,old.id);
  if(old.routes){
   const copy=cleanItem({...old,id:old.id.replace(/[^/]+$/,'local-aaaaaaaabbbb'),counts,template:old.id});
   assert.equal(copy.template,old.id);
  }else assert.deepEqual(saved.marks,old.marks);
 }
});
