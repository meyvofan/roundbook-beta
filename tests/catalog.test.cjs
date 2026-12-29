const fs=require('node:fs'),vm=require('node:vm'),assert=require('node:assert/strict');
const context={document:{querySelector(){return null},addEventListener(){}},URL};
const src=['maps.js','lineups.js','ancient.js','anubis.js','navigation-data.js','navigation.js','timing.js','plays.js','tactics.js','editor.js','admin.js','app.js'].map(file=>fs.readFileSync(file,'utf8').split('const green=')[0]).join('\n');
vm.runInNewContext(src+';this.result={maps,entries,cleanItem,lanesAU,compileTracks}',context);
const {entries,maps,lanesAU,cleanItem}=context.result;
assert.equal(new Set(entries.map(e=>e.id)).size,entries.length);
for(const e of entries){
 assert(e.voice&&e.title&&e.steps.every(Boolean)&&e.legend.every(Boolean));
 assert(e.zone||e.marks||e.routes);
 if(e.ref)assert(e.url.startsWith('https://csnades.gg/anubis/')&&e.origin&&/^setpos [-0-9. ]+;setang [-0-9. ]+$/.test(e.cmd));
 if(e.routes&&e.counts){assert.equal(e.routes.length,e.counts.length);assert.equal(e.counts.reduce((p,n)=>p+n,0),e.id==='anubis/calls/CT/retake'?3:5)}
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
 assert.equal(cards.length,15);
 assert.equal(cards.filter(e=>e.team==='CT').length,6);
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
 const cards=entries.filter(e=>e.map==='ancient'&&e.tab==='nades'&&e.origin);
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
  const pool=entries.filter(e=>e.map===map&&e.tab==='nades'&&e.origin);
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
