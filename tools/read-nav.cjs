// Awpy 2000955 NAV v36, trusted local build input only.
module.exports=function readNav(buf,left,top,scale){
if(buf.readUInt32LE(4)!==36)throw Error('Expected NAV 36');
let off=16;
function u(){const v=buf.readUInt32LE(off);off+=4;return v}
function f(){const v=buf.readFloatLE(off);off+=4;return v}
function kv(){off=Math.ceil(off/8)*8;if(buf[off]!==5)throw Error('bad signature');off+=120+buf.readUInt32LE(off+48)}
function arr(n,fn){if(n>80000)throw Error('length '+n);return Array.from({length:n},fn)}
kv();
const corners=arr(u(),()=>[(f()-left)/scale,(top-f())/scale,f()]);
const polys=arr(u(),()=>{let cs=arr(buf[off++],()=>corners[u()]);off+=4;return cs});
off+=4;arr(u(),()=>{off=buf.indexOf(0,off)+49});
kv();
const areas={};
arr(u(),()=>{
 const id=u();off+=9;const p=polys[u()];off+=4;
 const next=p.flatMap(()=>arr(u(),()=>{const t=u();u();return t}));
 off+=5;const a=u();off+=4*a;const b=u();off+=4*b;
 let center=[0,1,2].map(k=>p.reduce((v,c)=>v+c[k],0)/p.length);
 areas[id]={id,p,next,center};
});
return areas;
};
