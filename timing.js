'use strict';
// World units per radar unit = overview scale × 1024 / 400.
// Weapon limits and Shift multiplier: https://docs.pureskill.gg/datascience/adx/cs2/csds/enums/
const radarScale={anubis:5.22,mirage:5,dust2:4.4,inferno:4.9,ancient:5,nuke:7,lower:7,cache:5.5};
const weapons={knife:['Нож / C4',250],nade:['Граната',245],pistol:['Glock / USP-S',240],ak:['AK-47',215],m4:['M4',225],awp:['AWP',200]};
const paces=Object.fromEntries(Object.entries(weapons).flatMap(([key,[name,speed]])=>[
 [key,[name,speed]],['walk-'+key,['Шаг · '+name,speed*.52]]
]));
function radarSpeed(rate,map){
 if(typeof rate==='number')return 18*rate; // legacy multiplier
 return paces[rate][1]/(radarScale[map]*2.56);
}
function paceOptions(rate){
 const list=Object.entries(paces).map(([k,[name,v]])=>[k,name+' · '+Math.round(v)+' ед/с']);
 if(typeof rate==='number')list.unshift([rate,'Прежняя · '+rate+'×']);
 return list;
}
// Resolve arrival, throw, detonation and departure as a dependency graph.
// An anchored throw holds its owner at the selected point until release.
function scheduleTracks(tracks){
 const events=new Map(),resolving=new Set(),memo=new Map();
 const shapes=tracks.map((t,i)=>{
  const shape=routeShape(t);
  const elapsed=[0],bound=new Map();
  for(let k=1;k<shape.points.length;k++){
   const prev=shape.points[k-1];
   elapsed.push(elapsed[k-1]+distance(prev,shape.points[k])/radarSpeed(prev[2],t.nav||t.radar));
  }
  t.throws.forEach(s=>{
   if(s.id){
    if(events.has(s.id))throw Error('Повторяется идентификатор броска.');
    events.set(s.id,{s,i});
   }
   if(s.anchor!=null){
    if(!t.points[s.anchor])throw Error('Не найдена точка броска.');
    if(!bound.has(s.anchor))bound.set(s.anchor,[]);
    bound.get(s.anchor).push(s);
   }
  });
  return {...shape,elapsed,bound};
 });
 function resolve(key,fn){
  if(memo.has(key))return memo.get(key);
  if(resolving.has(key))throw Error('Цикл ожидания. Бросок зависит от самого себя.');
  resolving.add(key);
  const value=fn();
  resolving.delete(key);memo.set(key,value);
  return value;
 }
 function trigger(id){
  if(!id)return 0;
  const event=events.get(id);
  if(!event)throw Error('Не найден связанный бросок.');
  return release(event.s,event.i)+event.s.flight;
 }
 function release(s,i){
  return resolve(s,()=>Math.max(s.anchor==null?0:arrival(i,s.anchor),trigger(s.after))+s.at);
 }
 function arrival(i,j){
  if(!j)return 0;
  const {elapsed,anchors}=shapes[i];
  return departure(i,j-1)+(elapsed[anchors[j]]-elapsed[anchors[j-1]]);
 }
 function departure(i,j){
  return resolve(i+':'+j,()=>{
   const p=tracks[i].points[j],shots=shapes[i].bound.get(j)||[];
   return Math.max(Math.max(arrival(i,j),trigger(p[5]))+p[3],...shots.map(s=>release(s,i)+(s.recover||0)));
  });
 }
 for(const [i,t] of tracks.entries()){
  const {anchors}=shapes[i];
  const waits=new Map();
  for(let j=0;j<t.points.length;j++)waits.set(anchors[j],departure(i,j)-arrival(i,j));
  shapes[i].waits=waits;
  for(const s of t.throws)release(s,i);
 }
 return {shapes,release};
}
