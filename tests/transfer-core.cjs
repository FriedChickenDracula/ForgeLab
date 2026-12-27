'use strict';
const assert=require('node:assert/strict');
global.window={};
require('../dist/transfer-core.js');
const generators=window.TransferCore;
const numbers=s=>(s.match(/-?\d+(?:\.\d+)?/g)||[]).map(Number);
const same=(a,b)=>Math.abs(a-b)<1e-7;
// Compute each reference from the student-visible facts. Do not reuse the generator math helpers.
function expected(key,{scene,code,question}){
 const n=numbers(scene);
 switch(key){
   case 'embedded/0':{
     const low=scene.includes('低电平点亮');
     return code.match(/[01]/g).map(v=>+v^Number(low)).join('');
   }
   case 'embedded/1':return n[0]-(n[2]-n[1]);
   case 'embedded/2':return 10000*n[1]/n[0];
   case 'embedded/3':return Math.round(Math.min(255,Math.max(0,n[0]*2.55))+1e-10);
   case 'industrial/0':return n.at(-1)-n[5];
   case 'industrial/1':{
     const s='0'+numbers(code).map(x=>Number(x>=n[0])).join('');
     return (s.match(/01/g)||[]).length;
   }
   case 'industrial/2':{
     let flag=false;
     return numbers(code).map(x=>{if(x<=n[1])flag=false;if(x>=n[0])flag=true;return +flag}).join('');
   }
   case 'industrial/3':{
      const times=code.split('\n').map(s=>{const [h,m]=numbers(s);return h*60+m});
      assert.ok(times[0]<times[1]&&times[1]<times[2]);
      return times[2]-times[1];
   }
   case 'robot/0':return n[0]-n[2]*n[1];
   case 'robot/1':return n[0]*(question.includes(' x ')?Math.cos:Math.sin)(n[1]/180*Math.PI);
   case 'robot/2':{
      const [l,m,s,e]=n,a=s*Math.PI/180,b=e*Math.PI/180;
      const x=l+m*Math.cos(b),y=m*Math.sin(b);
      return question.includes(' x ')?x*Math.cos(a)-y*Math.sin(a):x*Math.sin(a)+y*Math.cos(a);
   }
   case 'robot/3':return Math.hypot(n[0]-n[2],n[1]-n[3]);
   case 'iot/0':return n[3]*(n[0]-n[2])+n[3]*n[1];
   case 'iot/1':{
     const matches=code.split('\n').filter(s=>scene.includes(s.trim().split(/\s+/)[1]+'，'));
     assert.equal(matches.length,1);return +matches[0][0];
   }
   case 'iot/2':{
      const f=scene.match(/mill[^。]+/)[0].split('/');
      return code.split('\n').map(s=>{
        const p=s.split('/');
        for(let j=0;j<f.length;j++){
          if(f[j]==='#')return '1';
          if(p[j]===undefined||f[j]!=='+'&&f[j]!==p[j])return '0';
        }
        return +(f.length===p.length);
      }).join('');
   }
   case 'iot/3':{
      const [a,b]=code.split('\n').map(s=>s.match(/[A-Z]/g));
      const all=new Set(a.concat(b));
      return [...all].filter(v=>a.includes(v)!==b.includes(v)).length;
   }
   default:throw Error(key);
 }
}
assert.equal(Object.keys(generators).length,16);
for(const [key,make] of Object.entries(generators)){
 const variants=new Set();
 for(let i=0;i<12;i++){
   const item=make(i),want=expected(key,item),got=item.answer;
   variants.add([item.scene,item.code,item.question].join());
   assert.ok(typeof got==='number'?same(want,got):want===got,`${key} ${i} ${want} / ${got}`);
   assert.notEqual(got,make(i+1).answer,`${key} adj ${i}`);
   assert.deepEqual(make(i+12),item);
 }
 assert.equal(variants.size,12,key);
}
console.log('Core transfer OK • 192 variants computed independently from visible questions');
