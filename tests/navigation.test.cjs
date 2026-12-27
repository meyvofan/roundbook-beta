const fs=require('node:fs'),vm=require('node:vm'),test=require('node:test');
const assert=require('node:assert/strict');
const api=vm.runInNewContext(['navigation-data.js','navigation.js','timing.js','plays.js','tactics.js']
 .map(f=>fs.readFileSync(f,'utf8')).join('\n')+
 '\n;({navMesh,navTrace,navLeg,snapNav,navChoices,compileTracks,cleanTracks,trackLine})');
const at=(x,y,prev)=>api.snapNav('anubis',[x,y,1,0],prev);
for(const floor of ['anubis','mirage','dust2','inferno','ancient','nuke','lower','cache']){
 test('NAV · '+floor+' · directed path and smoothed segments',()=>{
  const mesh=api.navMesh(floor),areas=mesh.filter(a=>a.enabled&&a.next.length);
  const anchor=a=>[a.center[0],a.center[1],1,0,a.id];
  let checked=0;
  for(let i=0;i<10;i++){
   const a=areas[(719*i+1)%areas.length],b=areas[(391*i+32)%areas.length];
   const leg=api.navLeg(floor,anchor(a),anchor(b));
   if(!leg)continue;
   assert.equal(leg[0][2],a.id);assert.equal(leg.at(-1)[2],b.id);
   for(let j=1;j<leg.length;j++){
    assert.equal(api.navTrace(mesh,leg[j-1],leg[j]),leg[j][2]);
    assert(mesh[leg[j][2]].enabled);
   }
   checked++;
  }
  assert(checked>=5);
 });
}
test('Anubis · no vertical teleport between bridge and canal',()=>{
 const top=at(200,233,at(200,260)),bottom=at(200,233,at(225,233));
 assert.notEqual(top[4],bottom[4]);
 assert(api.navLeg('anubis',bottom,top).length>5);
 assert(api.navLeg('anubis',top,bottom).length>5);
 assert.equal(at(0,0),null);
});
test('Auto route · waypoints, waiting, throw, return and persistence',()=>{
 const a=at(258,345),b=at(225,233,a),c=at(125,211,b);
 b[3]=3;
 const t={nav:'anubis',count:5,points:[a,b,c,a],throws:[]};
 const path=api.compileTracks([t]).paths[0];
 assert.equal(path.nodes.length,4);
 assert(path.nodes[1].arrive>Math.hypot(a[0]-b[0],a[1]-b[1])/18);
 const atTime=path.nodes[1].arrive+1;
 t.throws.push({at:atTime,flight:2,kind:'HE',player:1,target:[110,220]});
 const [saved]=api.cleanTracks([t],p=>p,'anubis');
 assert.equal(api.trackLine(saved),api.trackLine(t));
 assert.deepEqual([...api.compileTracks([saved]).shots[0].origin],[225,233]);
 assert.deepEqual([...path.position(path.end)],[258,345]);
 assert.throws(()=>api.cleanTracks([t],p=>p,'mirage'));
 assert.equal(api.trackLine({...t,nav:undefined}).split(' ').length,4);
});

test('Скорости CS2 и масштаб карты, бег и шаг',()=>{
 for(const [map,scale] of [['anubis',5.22],['mirage',5],['dust2',4.4],['nuke',7]]){
  for(const [rate,units] of [['knife',250],['ak',215],['walk-ak',215*.52],['m4',225],['awp',200],['nade',245],['pistol',240]]){
   const t={count:5,radar:map,points:[[0,0,rate,0],[100,0,rate,0]],throws:[]};
   const p=api.compileTracks([t]).paths[0];
   assert(Math.abs(p.end-100*scale*2.56/units)<1e-8);
  }
 }
});
test('Дым → флеш → две линии через 0,5 с. Пересчёт и защита от цикла',()=>{
 const move={count:2,points:[[0,10,1,.5,null,'pop'],[90,10,1,0]],throws:[]};
 const support={count:1,points:[[0,0,1,0],[18,0,1,0]],throws:[
  {id:'smoke',anchor:1,player:1,at:0,kind:'Дым',target:[70,5],flight:3},
  {id:'pop',player:1,after:'smoke',at:1,kind:'Флеш',target:[90,5],flight:1.5}
 ]};
 const all=[move,support,structuredClone(move)];
 for(const speed of [1,.5]){
  support.points[0][2]=speed;
  const p=api.compileTracks(all);
  const start=1/speed+3+1+1.5+.5;
  for(const i of [0,2]){
   assert.equal(p.paths[i].nodes[0].leave,start);
   assert.equal(p.paths[i].position(start+1)[0],18);
   assert.equal(p.paths[i].position(start-.1)[0],0);
  }
 }
 support.points[0][5]='pop';
 assert.throws(()=>api.compileTracks(all),/Цикл/);
 support.points[0][5]='missing';
 assert.throws(()=>api.compileTracks(all),/связанный/);
});
