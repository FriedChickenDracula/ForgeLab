
'use strict';
const assert=require('node:assert/strict');
global.window={innerHeight:900};
let report,checks=0;
global.download=(name,text,kind)=>{report={name,text,kind}};
require('../dist/orders.js');
const {ticketData,ticketLab,ticketDraft}=window;
const expected={
 embedded:[[1,3],[3],35],
 industrial:[[0,1],[10,-40],95],
 robot:[[1,3],[1,18],80],
 iot:[[0,3],[1,1,1,0],4]
};
function mount(id,prior){
 let els={},handlers={},state=prior;
 const root={
  set innerHTML(v){this.view=v;els={}},
  querySelector(s){return els[s]??={focus(){},getBoundingClientRect(){return {top:0}},setAttribute(){}}},
  querySelectorAll(){return []},
  contains(){return true},
  addEventListener(k,f){handlers[k]=f},
  removeEventListener(k,f){assert.equal(handlers[k],f);delete handlers[k]},
 };
 const cleanup=ticketLab(root,id,prior,s=>state=s);
 return {
  el:s=>root.querySelector(s),
  click:k=>handlers.click({target:{closest:()=>({dataset:typeof k==='number'?{row:String(k)}:{ot:k}})}}),
  param:(j,n)=>handlers.change({target:{dataset:{idx:String(j)},checked:!!n,type:id==='iot'?'checkbox':'select',value:String(n)}}),
  submit:answer=>{Object.assign(root.querySelector('form input'),{value:answer,tagName:'INPUT'});handlers.submit({preventDefault(){}})},
  get:()=>state,view:()=>root.view,close:()=>{cleanup();assert.deepEqual(handlers,{})}
 };
}
assert.equal(ticketDraft('__proto__',{}),null);
for(const id of Object.keys(expected)){
 const t=ticketData[id], [picks,params,target]=expected[id];
 assert.deepEqual(t.picks,picks);assert.equal(t.target,target);assert.equal(t.predict(params),target);
 const choices=t.fields.reduce((xs,[,,vs])=>xs.flatMap(xs1=>vs.map(v=>xs1.concat(v))),[[]]);
 assert.deepEqual(choices.filter(ps=>t.tests.every(([,inputs,want])=>{checks++;return t.run(ps,inputs)===want})),[params]);
 assert.deepEqual(ticketDraft(id,{done:true,stage:3,picks:[9,10],params,answer:'x'}).stage,0);
 assert.equal(ticketDraft(id,{done:true,stage:3,picks,params:['0','@bad'],answer:String(target)}).stage,1);
 assert.equal(ticketDraft(id,{done:true,stage:3,picks,params,answer:'<script>'}).stage,2);
 assert.equal(ticketDraft(id,{done:true,stage:3,picks,params,answer:String(target+1)}).done,false);
 const first=mount(id,null);first.click('check');assert.match(first.el('.ot-msg').textContent,/两条/);
 const wrong=t.rows.findIndex((_,i)=>!picks.includes(i));
 first.click(wrong);first.click(picks[1]);first.click('check');assert.equal(first.get().stage,0);
 first.click(wrong);first.click(picks[0]);first.click('check');assert.equal(first.get().stage,1);
 first.click('test');assert.match(first.el('.ot-run').innerHTML,/未通过/);
 params.forEach((v,i)=>first.param(i,v));first.click('test');assert.equal(first.get().stage,2);
 first.submit('');assert.match(first.el('.ot-msg').textContent,/填写/);
 first.submit('0');assert.equal(first.get().done,false);
 const saved=JSON.parse(JSON.stringify(first.get()));first.close();
 const second=mount(id,saved);assert.match(second.view(),/独立复测/);
 second.submit([...String(target)].map(c=>String.fromCharCode(c.charCodeAt(0)+65248)).join(''));assert.equal(second.get().done,true);
 assert.deepEqual(ticketDraft(id,second.get()),second.get());
 second.click('report');assert.ok(report.name.includes(t.code)&&report.text.includes(t.title)&&report.text.includes(t.conclusion)&&report.text.includes(String(target)));
 second.click('reset');second.click('stay');second.click('clear');assert.ok(second.get().done);
 second.click('reset');second.click('clear');assert.equal(second.get().stage,0);second.close();
 console.log(`${id} · ${choices.length} parameter sets, ${t.tests.length} regression cases, one solution`);
}
console.log('Orders verified · evidence, repair, replay, hydration, validation, fullwidth digits, report, redo and teardown.');

