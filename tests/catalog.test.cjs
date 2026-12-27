const fs=require('node:fs'),vm=require('node:vm'),assert=require('node:assert/strict');
const context={document:{querySelector(){return null},addEventListener(){}},URL};
const src=['maps.js','anubis.js','editor.js','app.js'].map(file=>fs.readFileSync(file,'utf8').split('const green=')[0]).join('\n');
vm.runInNewContext(src+';this.result={maps,entries,cleanItem,lanesAU}',context);
const {entries,maps,lanesAU,cleanItem}=context.result;
assert.equal(new Set(entries.map(e=>e.id)).size,entries.length);
for(const e of entries){
 assert(e.voice&&e.title&&e.steps.every(Boolean)&&e.legend.every(Boolean));
 assert(e.zone||e.marks||e.routes);
 if(e.ref)assert(e.url.startsWith('https://csnades.gg/anubis/')&&e.origin&&/^setpos [-0-9. ]+;setang [-0-9. ]+$/.test(e.cmd));
 if(e.routes&&e.counts){assert.equal(e.routes.length,e.counts.length);assert.equal(e.counts.reduce((p,n)=>p+n,0),5)}
 if(e.links)for(let k of e.links)assert(entries.some(n=>n.ref===k&&n.team===e.team));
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
