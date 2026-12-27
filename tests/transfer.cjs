'use strict';
const assert=require('node:assert/strict');
global.window={};
require('../dist/transfer-core.js');
require('../dist/transfer-topics.js');
require('../dist/transfer.js');
const t=window.Transfer;
assert.equal(t.keys().length,40);
const copy=x=>JSON.parse(JSON.stringify(x));
const due=t.day()-25;
assert.equal(t.day(new Date(2025,11,31,23,59))+1,t.day(new Date(2026,0,1,0,1)));
assert.equal(t.formatDay(t.day(new Date(2024,1,29,13,0))),'2024-02-29');
for(const k of t.keys()){
 for(let i=0;i<12;i++){
   const a=t.task(k,i);
   assert.equal(t.grade(a,a.answer).pass,true,k);
   assert.equal(t.grade(a,' ').valid,false);
   if(typeof a.answer==='number'){
     assert.equal(t.grade(a,'1+1').valid,false);
     assert.equal(t.grade(a,'0x10').valid,false);
     assert.equal(t.grade(a,'NaN').valid,false);
     assert.equal(t.grade(a,`  ${a.answer} ${a.unit} `).pass,true,k);
     assert.equal(t.grade(a,a.answer+1).pass,false,k);
   }else assert.ok(t.grade(a,a.answer.toUpperCase()).pass);
 }
 let d=t.empty();
 const step=(op,v,date=due)=>{
    const next=t.update(k,d,op,v,date);
    d=t.restore(copy({[k]:next}))[k];
    assert.deepEqual(d,next);
 };
 const correct=(day=due)=>step('submit',String(t.task(k,d.number).answer),day);
 step('type','  ');step('submit','  ');
 assert.equal(d.count,0);
 const v=t.task(k,0).answer;
 const error=typeof v==='number'?v+100:/^[01]{4,6}$/.test(v)?v.replace(/[01]/g,x=>x==='1'?'0':'1'):'zzz';
 step('submit',error);step('submit',error);
 assert.equal(d.count,1);assert.equal(d.mode,'wrong');
 correct();assert.equal(d.mode,'solved');assert.equal(d.solo,0);
 step('next');step('hint');correct();
 assert.equal(d.solo,0);
 step('next');step('peek');correct();
 assert.equal(d.mode,'peek');assert.equal(d.count,3);
 step('next');correct();
 assert.equal(d.level,1);assert.equal(d.due,due+1);
 step('next');correct();
 assert.equal(d.level,1);assert.equal(d.due,due+1);
 step('next');correct(due+1);
 assert.equal(d.level,2);assert.equal(d.due,due+4);
 step('next');correct(due+4);
 assert.equal(d.level,3);assert.equal(d.due,due+11);
 step('next');correct(due+11);
 assert.equal(d.level,3);assert.equal(d.due,due+18);
 step('next');step('peek',undefined,due+18);
 assert.equal(d.level,0);assert.equal(d.due,0);
 assert.equal(d.trail.length,8);
 assert.equal(t.clean(k,{number:99,solved:5,count:1,level:3,due:9999999,mode:'solved'}).mode,'new');
}
assert.equal(t.grade(t.task('industrial/0',0),'４ 秒').pass,true);
assert.equal(t.grade(t.task('robot/1',2),'−80').pass,true);
assert.equal(t.grade(t.task('embedded/0',1),'0').valid,false);
assert.deepEqual(t.restore({constructor:true,bad:{},'abc/100':{}}),{});
console.log('Transfer review OK • 480 sets • hints, retries, saved state, calendar days, annual rollover and leap year');
