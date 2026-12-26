
'use strict';
const assert=require('node:assert/strict');
global.window={};
require('../dist/topic-modbus.js');
const {model:{decode,evaluate,frames},mount,clean,lessons,sources}=window.topicMODBUS;
assert.equal(lessons.length,3);
for(const l of lessons){
 assert.ok(l.sections.length>=3&&l.quiz.length===2);
 assert.ok(l.refs.every(i=>sources[i].url.startsWith('https://')));
 for(const q of l.quiz)assert.ok(q.hint&&q.explain&&q.options[q.answer]);
}
const target=[[11,0,0,0],[12,1,0,1],[13,2,1,0]];
let total=0;
for(let id=0;id<3;id++){
 const valid=[];
 for(let start=10;start<=15;start++)for(let t=0;t<4;t++)for(let o=0;o<=(t>1?1:0);o++)for(let f=0;f<=2;f++){
  const params=[start,t,o,f],result=evaluate(id,params);total++;
  if(result.passed===3)valid.push(params);
  for(const [i,{r}] of result.rows.entries()){
   const data=frames[i].slice(start-10,start-10+(t>1?2:1));
   if(t>1&&start===15){assert.equal(r,null);continue}
   if(o)data.reverse();
   const buf=Buffer.alloc(data.length*2);data.forEach((w,j)=>buf.writeUInt16BE(w,j*2));
   const value=t%2?buf.readIntBE(0,buf.length):buf.readUIntBE(0,buf.length);
   assert.equal(r.reading,value/10**f);
  }
 }
 assert.deepEqual(valid,[target[id]]);
}
assert.equal(total,324);
for(const [raw,want] of [[0,0],[32767,32767],[32768,-32768],[65535,-1]])assert.equal(decode([raw],[10,1,0,0]).number,want);
assert.equal(decode([65535,65535],[10,2,0,0]).number,4294967295);
assert.equal(decode([65535,65535],[10,3,1,0]).number,-1);
assert.equal(decode([0,32768],[10,3,1,0]).number,-2147483648);
assert.equal(clean(null),null);
assert.equal(clean({approved:[true,true,true],done:true}).done,false);
assert.deepEqual(clean({configs:[[{},-1,1,'2']],custom:'<img>'}),clean({}));
let draft,csv,events={},els={};
global.csvFile=(file,header,rows)=>{csv={file,header,rows}};
const root={
 querySelector(s){return els[s]??={focus(){}}},
 addEventListener(evt,fn){events[evt]=fn},
 removeEventListener(evt,fn){assert.equal(events[evt],fn);delete events[evt]}
};
const start=()=>mount(root,draft,d=>draft=structuredClone(d));
const click=(...names)=>names.forEach(mb=>events.click({target:{closest:()=>({dataset:{mb}})}}));
let dispose=start();
click('check');assert.ok(root.innerHTML.includes('查看差异'));
click('0:1','check');assert.ok(draft.approved[0]);
click('tab:1','0:2','1:1','3:1','check');assert.ok(draft.approved[1]);
click('tab:2','0:5','1:2');assert.match(els['.mb-result'].innerHTML,/缺少第二个寄存器/);
click('0:3','2:1','check');assert.ok(draft.done);assert.deepEqual(draft.configs.slice(0,3),target);
click('csv');assert.deepEqual(csv.rows.map(r=>r[8]),[65535,65536,2147483650]);
dispose();assert.deepEqual(events,{});
dispose=start();assert.match(root.innerHTML,/全部通过/);
click('tab:3');
const type=value=>events.input({target:{value,matches:()=>true}});
type('bad');assert.ok(els['[data-mb="csv"]'].disabled);
type('FFff FFFF');click('1:3','csv');assert.equal(csv.rows[0][8],-1);assert.ok(draft.done);
click('tab:2','reset');assert.equal(draft.done,false);
dispose();
console.log(`Modbus: ${total} configurations, ${total*3} sample comparisons, 3 unique challenges, byte order, signed boundaries, free input, CSV, cleanup and restore passed.`);

