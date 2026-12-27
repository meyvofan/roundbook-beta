const fs=require('fs'),buf=fs.readFileSync(process.argv[2]);
// Only parse the audited Awpy 2000955 file. Offsets and area IDs are version-specific.
const assert=require('node:assert/strict');
assert.equal(require('node:crypto').createHash('sha256').update(buf).digest('hex'),
 '5d492f867497cc47a6072fc803fb7b0fcf8f1b99030590e3fbff627c9cba7eeb');
const areas=require('./read-nav.cjs')(buf,-2796,3328,13.3632);
// Clip the segment to each convex NAV polygon, tracking directed connections at boundaries.
const all=Object.values(areas);
function clip({p,center},a,b){
 let lo=0,hi=1;
 for(let i=0;i<p.length;i++){
  const [x,y]=p[i],[u,v]=p[(i+1)%p.length];
  const side=([s,t])=>(s-x)*(v-y)-(t-y)*(u-x);
  const sign=Math.sign(side(center)),start=sign*side(a),end=sign*side(b);
  if(start<0&&end<0)return;
  if(start<0)lo=Math.max(lo,start/(start-end));
  if(end<0)hi=Math.min(hi,start/(start-end));
  if(lo>hi)return;
 }
 return [lo,hi];
}
function trace(a,b,from){
 const hits=new Map();
 for(const area of all){
  const range=clip(area,a,b);
  if(range)hits.set(area.id,range);
 }
 const queue=from.filter(id=>hits.get(id)?.[0]===0),seen=new Set(queue);
 const ends=[];
 for(const id of queue){
  const [,exit]=hits.get(id);
  if(exit===1)ends.push(id);
  for(const next of areas[id].next){
   const range=hits.get(next);
   // NAV links can span gaps at steps and drops. Cap the gap at 3.5 radar units.
   if(range&&!seen.has(next)&&range[0]>=exit-1e-6&&(range[0]-exit)*Math.hypot(a[0]-b[0],a[1]-b[1])<=3.5){
    queue.push(next);seen.add(next);
   }
  }
 }
 return ends;
}
const lanes=require('node:vm').runInNewContext(fs.readFileSync('anubis.js','utf8')+';lanesAU');
function at(pt){return all.filter(a=>clip(a,pt,pt)).map(a=>a.id)}
for(const [key,[,line]] of Object.entries(lanes)){
 const pts=line.split(' ').map(p=>p.split(',').map(Number));
 let ids=at(pts[0]);
 const errors=[];
 for(let i=1;i<pts.length;i++){
  const [x,y]=pts[i-1],[u,v]=pts[i];
  const upper=x===200&&u===200&&y>233&&v<233;
  const lower=y===233&&v===233&&x>200&&u<200;
  if(upper||lower){
   const crossing=trace(pts[i-1],[200,233],ids);
   assert.deepEqual(crossing,[upper?23:46],key+' bridge level');
   ids=trace([200,233],pts[i],crossing);
  }else ids=trace(pts[i-1],pts[i],ids);
  if(!ids.length){
   errors.push(pts[i-1]+'->'+pts[i]+(at(pts[i]).length?'':'!'));
   ids=at(pts[i]);process.exitCode=1;
  }
 }
 console.log(key,errors.join(' ')||'OK');
}
