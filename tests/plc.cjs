
'use strict';
const assert=require('node:assert/strict');
global.window={};
const {inspect,normalize,diagnose,exportRows,columns,tasks,scanExample,scanPython,replayPython}=require('../dist/plc.js');
const oracle=['00010000010','0000110100','00000010001010','000000010001000'];
const solution=[1,3,1,1],winners=[],kinds=new Set();
let total=0,lateFaults=0;
for(let a=0;a<3;a++)for(let b=1;b<=5;b++)for(let c=0;c<2;c++)for(let d=0;d<2;d++){
 const config=[a,b,c,d],result=inspect(config);
 total++;
 if(result.all)winners.push(config);
 result.runs.forEach(({rows,pass,failed,count},i)=>{
  const expected=oracle[i]+(b===5?'0':'');
  assert.equal(rows.length,expected.length);
  assert.equal(rows.map(r=>Number(r.expect)).join(''),expected);
  assert.equal(rows.at(-1).flushing,true);
  if(b===5&&rows.at(-1).failure){
   lateFaults++;
   assert.equal(rows.at(-1).failure,'空动作');
  }
  assert.equal(rows.filter(r=>r.gate&&r.feed).length,count);
  assert.equal(pass,failed.length===0);
  if(pass)assert.equal(rows.at(-1).ok,count);
  rows.forEach((r,t)=>{
   assert.equal(r.queue.length,b);
   if(rows[t+1])assert.deepEqual(r.after,rows[t+1].queue);
   assert.equal(r.t,t);
   assert.equal(r.feed,!tasks[i].stop.includes(t));
   if(t)assert.equal(r.pos,rows[t-1].pos+Number(rows[t-1].feed));
   if(t&&c&&!rows[t-1].feed)assert.deepEqual(rows[t-1].queue,r.queue);
   // 根据历史上发生移位的拍号独立倒查来源，不读取仿真的队列内容。
   const history=rows.slice(0,t).filter(z=>!c||z.feed),source=history.at(-b);
   const key=source&&tasks[i].items[source.pos];
   const marked=key!==undefined&&key!=='.'&&(a===0||key===(a===1?'O':'B'));
   assert.equal(r.src?.t,source?.t);
   assert.equal(r.scans,source?t-source.t:null);
   assert.equal(r.travel,source?r.pos-source.pos:null);
   assert.equal(r.actual,marked&&(!d||r.feed));
   if(r.failure){kinds.add(r.failure);assert.match(diagnose(r),/检查|核对/)}
  });
 });
 const lines=exportRows(config,result);
 assert.equal(lines.length,b===5?54:50);
 assert.ok(lines.every(l=>l.length===columns.length));
}
assert.equal(total,60);assert.deepEqual(winners,[solution]);
assert.equal(lateFaults,24);
const tailRun=inspect([1,5,1,1]).runs[0],last=tailRun.rows.at(-1);
assert.deepEqual([last.t+1,last.src.t+1,last.travel,last.scans,last.failure],[12,7,5,5,'空动作']);
assert.match(diagnose(last),/尾部空动作/);
assert.equal(normalize({config:[1,5,1,1],tick:10,scene:0,verified:true}).tick,10);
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
let tick=null,csv,file;
global.download=(name,src)=>file={name,src};
global.codeBlock=String;
global.setInterval=cb=>{tick=cb;return 3};global.clearInterval=()=>{tick=null};
global.csvFile=(name,fields,rows)=>{csv=rows};
const cleanup=window.sortingLab(host,null,s=>history.push(s));
const click=dataset=>host.onclick({target:{closest:()=>({dataset})}});
const latest=()=>history.at(-1);
const beforePanel=history.length;
for(const [motor,direct,held] of [['10',1,1],['00',0,1],['11',0,0],['00',0,0],['10',1,1],['01',0,0],['00',0,0]]){
 click({motor});
 assert.equal(host.querySelector('[data-lamp="direct"]').textContent,direct?'● 亮':'○ 灭');
 assert.equal(host.querySelector('[data-lamp="latched"]').textContent,held?'● 亮':'○ 灭');
}
assert.equal(host.querySelector('[data-motor-log]').innerHTML.match(/<tr>/g).length,6);
click({motor:'reset'});
assert.equal(host.querySelector('[data-motor-log]').innerHTML,'');
assert.equal(history.length,beforePanel);
const {latchStep}=require('../dist/plc.js');
for(const a of [true,false])for(const s of [true,false])for(const r of [true,false]){
 const out=latchStep(a,s,r);
 assert.equal(out.after,r?false:s?true:a);
 assert.equal(out.direct,r?false:s);
}
host.querySelector('[data-auto]').checked=true;
click({play:''});tick();tick();assert.equal(latest().tick,2);assert.equal(tick,null);
click({run:''});assert.equal(latest().done,false);
click({step:''});assert.equal(latest().tick,3);
solution.forEach((value,field)=>click({field,value}));
assert.equal(latest().verified,false);click({run:''});assert.equal(latest().done,true);
click({open:3});assert.equal(latest().scene,3);
click({csv:''});assert.equal(csv.length,50);
click({scene:0});click({field:1,value:5});click({run:''});
const details=host.querySelector('[data-python]');details.open=true;details.ontoggle();
const call=host.querySelector('[data-scan-call]'),code=host.querySelector('[data-scan-code]');
assert.equal(code.innerHTML,scanPython([1,5,1,1]));
click({jump:11});assert.equal(latest().tick,11);
assert.equal(call.textContent,scanExample(last));
click({pythonFile:''});
assert.equal(file.name,'sorting_replay.py');
assert.equal(file.src,replayPython([1,5,1,1]));
click({sourceJump:''});assert.equal(latest().tick,6);
assert.equal(call.textContent,scanExample(tailRun.rows[6]));
click({sourceJump:''});assert.equal(latest().tick,11);
click({nextFailure:''});assert.equal(latest().tick,tailRun.failed[0].t);
click({csv:''});assert.equal(csv.length,54);
assert.deepEqual(csv[11].slice(-3),[5,5,'队尾核对']);
click({jump:11});click({field:1,value:3});
assert.equal(code.innerHTML,scanPython(solution));
assert.equal(latest().tick,10);assert.equal(latest().verified,false);
click({play:''});assert.ok(tick);cleanup();assert.equal(tick,null);assert.equal(host.onclick,null);
console.log('PLC OK: 60 configs, 4 fixtures, 50 / 54 scans, 24 tail faults, one solution, source trace, CSV, cleanup and restore.');

