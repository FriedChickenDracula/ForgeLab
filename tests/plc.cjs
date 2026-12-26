
'use strict';
const assert=require('node:assert/strict');
global.window={};
const {inspect,normalize,diagnose,exportRows,columns,tasks}=require('../dist/plc.js');
const oracle=['00010000010','0000110100','00000010001010','000000010001000'];
const solution=[1,3,1,1],winners=[],kinds=new Set();
let total=0;
for(let a=0;a<3;a++)for(let b=1;b<=5;b++)for(let c=0;c<2;c++)for(let d=0;d<2;d++){
 const config=[a,b,c,d],result=inspect(config);
 total++;
 if(result.all)winners.push(config);
 result.runs.forEach(({rows,pass,failed,count},i)=>{
  assert.equal(rows.length,oracle[i].length);
  assert.equal(rows.map(r=>Number(r.expect)).join(''),oracle[i]);
  assert.equal(rows.filter(r=>r.gate&&r.feed).length,count);
  assert.equal(pass,failed.length===0);
  if(pass)assert.equal(rows.at(-1).ok,count);
  rows.forEach((r,t)=>{
   assert.equal(r.queue.length,b);
   assert.equal(r.t,t);
   assert.equal(r.feed,!tasks[i].stop.includes(t));
   if(t)assert.equal(r.pos,rows[t-1].pos+Number(rows[t-1].feed));
   if(t&&c&&!rows[t-1].feed)assert.deepEqual(rows[t-1].queue,r.queue);
   if(r.failure){kinds.add(r.failure);assert.match(diagnose(r),/检查|核对/)}
  });
 });
 const lines=exportRows(config,result);
 assert.equal(lines.length,50);
 assert.ok(lines.every(l=>l.length===columns.length));
}
assert.equal(total,60);assert.deepEqual(winners,[solution]);
assert.equal(kinds.size,4);
for(const raw of [null,{},[],{config:[1,0,1,1]},{config:[1,3,1,'1']},{config:[-1,3,1,1]},{config:[0,3,1,1,1]},{config:Array(4)}])assert.equal(normalize(raw),null);
assert.equal(normalize({config:solution,done:true}).done,false);
const bad=normalize({config:[1,3,1,0],scene:30,tick:999,verified:true,done:true,summary:'<script>'});
assert.equal(bad.done,false);assert.ok(!bad.summary.includes('<'));assert.equal(bad.tick,10);assert.equal(bad.scene,0);
assert.equal(inspect(bad.config).runs[3].failed[0].t,6);
const good=normalize({config:solution,scene:3,tick:7,verified:true});assert.ok(good.done);assert.deepEqual(normalize(good),good);
class Mock{
 constructor(){this.map={};this.style={};this.classList={toggle:()=>{}}}
 querySelector(k){return this.map[k]??=new Mock()}
 querySelectorAll(){return []}
 setAttribute(k,v){this[k]=v}
 scrollIntoView(){}
}
const host=new Mock(),history=[];
let tick=null,csv;
global.setInterval=cb=>{tick=cb;return 3};global.clearInterval=()=>{tick=null};
global.csvFile=(name,fields,rows)=>{csv=rows};
const cleanup=window.sortingLab(host,null,s=>history.push(s));
const click=dataset=>host.onclick({target:{closest:()=>({dataset})}});
const latest=()=>history.at(-1);
host.querySelector('[data-auto]').checked=true;
click({play:''});tick();tick();assert.equal(latest().tick,2);assert.equal(tick,null);
click({run:''});assert.equal(latest().done,false);
click({step:''});assert.equal(latest().tick,3);
solution.forEach((value,field)=>click({field,value}));
assert.equal(latest().verified,false);click({run:''});assert.equal(latest().done,true);
click({open:3});assert.equal(latest().scene,3);
click({csv:''});assert.equal(csv.length,50);
click({play:''});assert.ok(tick);cleanup();assert.equal(tick,null);assert.equal(host.onclick,null);
console.log('PLC OK: 60 configs, 4 fixtures, 50 scans, 4 failure types, one solution, trace CSV, auto pause, cleanup and restore.');

