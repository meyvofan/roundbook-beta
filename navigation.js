'use strict';
// A single floor per track. NAV links are directed, including drops.
const navMeshes=new Map(),legCache=new Map();
const distance=(a,b)=>Math.hypot(a[0]-b[0],a[1]-b[1]);
// Adjacent centers can cut a corner. Cross via the nearest points of the
// linked edges instead, including short NAV gaps at stairs.
function portal(a,b){
 let best=Infinity,pair;
 function project(src,dst,reverse){
  for(const p of src.edges)for(const e of dst.edges){
   if(!e.len)continue;
   const f=Math.max(0,Math.min(1,((p.a-e.a)*e.dx+(p.b-e.b)*e.dy)/e.len));
   const x=e.a+f*e.dx,y=e.b+f*e.dy,d=(p.a-x)**2+(p.b-y)**2;
   if(d>=best)continue;
   best=d;
   pair=[[p.a,p.b,src.id],[x,y,dst.id]];
   if(reverse)pair.reverse();
  }
 }
 project(a,b,false);project(b,a,true);
 return best<=3.5**2?pair:null;
}
function navMesh(floor){
 if(navMeshes.has(floor))return navMeshes.get(floor);
 const map=floor==='lower'?'nuke':floor;
 const mesh=navData[map].map(([z,xy,links],id)=>{
  const p=[];
  let x=0,y=0;
  for(let k=0;k<xy.length;k+=2){
   p.push([xy[k]/100,xy[k+1]/100]);x+=xy[k]/100;y+=xy[k+1]/100;
  }
  const center=[x/p.length,y/p.length,id];
  const edges=p.map(([a,b],k)=>{
   const [u,v]=p[(k+1)%p.length],dx=u-a,dy=v-b;
   const sign=Math.sign((center[0]-a)*dy-(center[1]-b)*dx);
   return {a,b,dx,dy,nx:dy*sign,ny:-dx*sign,len:dx*dx+dy*dy};
  });
  // Zero-area faces can acquire nonzero normals from floating-point rounding (Dust II).
  const area2=edges.reduce((sum,e)=>sum+(e.a-p[0][0])*e.dy-(e.b-p[0][1])*e.dx,0);
  const enabled=Math.abs(area2)>1e-8&&(map!=='nuke'||(floor==='lower')===(z< -550));
  const xs=p.map(q=>q[0]),ys=p.map(q=>q[1]);
  return {id,z,center,edges,links,enabled,minX:Math.min(...xs),maxX:Math.max(...xs),minY:Math.min(...ys),maxY:Math.max(...ys)};
 });
 for(const a of mesh)a.next=a.links.map(k=>mesh[k]).filter(b=>b.enabled&&portal(a,b));
 navMeshes.set(floor,mesh);
 return mesh;
}
// Closest walkable point. Keep stacked polygons distinct at bridges.
function navChoices(floor,[x,y]){
 const choices=[];
 let best=Infinity;
 for(const a of navMesh(floor)){
  if(!a.enabled)continue;
  // Skip polygons that cannot be nearer than the best projection already found.
  const bx=Math.max(0,a.minX-x,x-a.maxX),by=Math.max(0,a.minY-y,y-a.maxY);
  if(bx*bx+by*by>best+.001)continue;
  let inside=true,d=Infinity,u=x,v=y;
  for(const e of a.edges){
   const dx=x-e.a,dy=y-e.b;
   if(dx*e.nx+dy*e.ny< -1e-7)inside=false;
   if(!e.len)continue;
   const f=Math.max(0,Math.min(1,(dx*e.dx+dy*e.dy)/e.len));
   const dd=(dx-f*e.dx)**2+(dy-f*e.dy)**2;
   if(dd<d){d=dd;u=e.a+f*e.dx;v=e.b+f*e.dy}
  }
  if(inside){d=0;u=x;v=y}
  if(d>best+0.001)continue;
  best=Math.min(best,d);
  choices.push({d,id:a.id,z:a.z,x:u,y:v});
 }
 return choices.filter(c=>c.d<=best+.001).sort((a,b)=>a.d-b.d||b.z-a.z);
}
function snapNav(floor,p,prev){
 const saved=Number.isInteger(p[4])&&navMesh(floor)[p[4]];
 if(saved?.enabled&&saved.edges.every(e=>(p[0]-e.a)*e.nx+(p[1]-e.b)*e.ny>=-1e-7))return p.slice(0,5);
 const choices=navChoices(floor,p);
 const prior=prev&&navMesh(floor)[prev[4]];
 const hit=choices.find(c=>c.id===p[4])||(prior?choices.sort((a,b)=>Math.abs(a.z-prior.z)-Math.abs(b.z-prior.z))[0]:choices[0]);
 if(!hit||hit.d>144)return null;
 return [hit.x,hit.y,p[2],p[3],hit.id];
}
function navChain(mesh,a,b){
 const start=mesh[a[2]],goal=mesh[b[2]];
 if(start===goal)return [a,b];
 const open=new Set([start]),cost=new Map([[start,0]]),rank=new Map([[start,0]]),parent=new Map();
 while(open.size){
  let node;
  for(const item of open)if(!node||rank.get(item)<rank.get(node))node=item;
  if(node===goal){
   const path=[b];
   while(node!==start){path.push(node.center);node=parent.get(node)}
   path.push(start.center,a);
   return path.reverse();
  }
  open.delete(node);
  for(const next of node.next){
   const dz=Math.abs(next.z-node.z);
   const score=cost.get(node)+distance(node.center,next.center)+dz*.04+Math.max(0,dz-34)*.2;
   if(score>=(cost.get(next)??Infinity))continue;
   parent.set(next,node);cost.set(next,score);
   rank.set(next,score+distance(next.center,goal.center));open.add(next);
  }
 }
 return null;
}
// Clip a candidate shortcut against successive convex polygons, never jumping
// between layers merely because both cover the same pixel on the radar.
function navTrace(mesh,a,b){
 if(!distance(a,b)&&mesh[a[2]].links.includes(b[2]))return b[2];
 const queue=[a[2]],seen=new Set(queue),length=distance(a,b),hits=[];
 for(const id of queue){
  const area=mesh[id];
  let lo=0,hi=1;
  for(const e of area.edges){
   const f=(a[0]-e.a)*e.nx+(a[1]-e.b)*e.ny;
   const g=(b[0]-e.a)*e.nx+(b[1]-e.b)*e.ny;
   if(f< -1e-7&&g< -1e-7){hi=-1;break}
   if(f< -1e-7)lo=Math.max(lo,f/(f-g));
   if(g< -1e-7)hi=Math.min(hi,f/(f-g));
  }
  if(hi<lo-1e-7)continue;
  const before=hits[id];
  if(id!==a[2]&&(lo<before-1e-6||(lo-before)*length>3.5))continue;
  if(hi>=1-1e-7&&(b[2]===undefined||id===b[2]))return id;
  for(const next of area.next){
   if(!seen.has(next.id)){
    seen.add(next.id);hits[next.id]=hi;queue.push(next.id);
   }
  }
 }
 return -1;
}
function smoothNav(mesh,path){
 // Remove intermediate centers only when the straight chord is traversable.
 const simple=[path[0]];
 for(let i=0;i<path.length-1;){
  let k=Math.min(path.length-1,i+55);
  while(k>i+1&&navTrace(mesh,path[i],path[k])<0)k--;
  if(k===i+1&&navTrace(mesh,path[i],path[k])<0){
   const crossing=portal(mesh[path[i][2]],mesh[path[k][2]]);
   if(!crossing)return null;
   simple.push(...crossing);
  }
  simple.push(path[k]);i=k;
 }
 const result=[simple[0]];
 for(let i=1;i<simple.length-1;i++){
  const a=simple[i-1],b=simple[i],c=simple[i+1];
  let curve;
  for(let r=Math.min(6,distance(a,b)*.4,distance(b,c)*.4);r>.25;r/=2){
   const toward=p=>[0,1].map(k=>b[k]+(p[k]-b[k])*r/distance(p,b));
   const u=toward(a),v=toward(c),trial=[];
   let last=result.at(-1);
   for(let j=0;j<=5;j++){
    const t=j/5,pt=[0,1].map(k=>(1-t)**2*u[k]+2*(1-t)*t*b[k]+t*t*v[k]);
    const id=navTrace(mesh,last,pt);
    if(id<0)break;
    pt.push(id);trial.push(pt);last=pt;
   }
   if(trial.length===6&&navTrace(mesh,last,c)>=0){curve=trial;break}
  }
  result.push(...(curve||[b]));
 }
 result.push(simple.at(-1));
 return result;
}
function navLeg(floor,a,b){
 const key=[floor,a[0],a[1],a[4],b[0],b[1],b[4]].join('/');
 if(legCache.has(key))return legCache.get(key);
 const mesh=navMesh(floor);
 const path=navChain(mesh,[a[0],a[1],a[4]],[b[0],b[1],b[4]]);
 if(!path)return null;
 const line=smoothNav(mesh,path);
 if(legCache.size>=600)legCache.delete(legCache.keys().next().value);
 legCache.set(key,line);
 return line;
}
function routeShape(track){
 const points=[],anchors=[];
 track.points.forEach((p,k)=>{
  if(k&&track.nav){
   const prev=track.points[k-1],leg=navLeg(track.nav,prev,p);
   if(!leg)throw Error('Нет прохода. Переставь точку или выбери другой уровень.');
   for(let n=1;n<leg.length-1;n++)points.push([leg[n][0],leg[n][1],prev[2],0]);
  }
  anchors.push(points.length);points.push(p);
 });
 return {points,anchors};
}

// One centered arrowhead per long stretch. Leave turns and handles clear.
function directionMarks(line,color,handles=[]){
 const pts=line.trim().split(/\s+/).map(s=>s.split(',').map(Number));
 const marks=[],spacing=88,step=4;
 let traveled=0,next=42;
 for(let i=1;i<pts.length;i++){
  const a=pts[i-1],b=pts[i],len=distance(a,b);
  const start=traveled;
  traveled+=len;
  if(len<18||traveled-9<next)continue;
  const u=(b[0]-a[0])/len,v=(b[1]-a[1])/len;
  for(let offset=Math.max(9,next-start);offset<=len-9;offset+=step){
   const x=a[0]+offset*u,y=a[1]+offset*v;
   if(handles.some(p=>distance(p,[x,y])<13)||marks.some(p=>distance(p,[x,y])<30))continue;
   marks.push([x,y,u,v]);
   next=start+offset+spacing;
   offset+=spacing-step;
  }
 }
 const d=marks.map(([x,y,u,v])=>{
  const xy=(along,side)=>(x+along*u-side*v).toFixed(2)+' '+(y+along*v+side*u).toFixed(2);
  return 'M'+xy(3.5,0)+'L'+xy(-2.5,2.7)+'L'+xy(-2.5,-2.7)+'Z';
 }).join('');
 return d?'<path d="'+d+'" fill="'+color+'" stroke="'+color+'" stroke-width=".45" stroke-linejoin="round" pointer-events="none"/>':'';
}
