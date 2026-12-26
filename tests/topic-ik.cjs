
'use strict';
const assert=require('node:assert/strict');
global.window={};require('../dist/topic-ik.js');
const {model:{solve,check,fk,inner},clean,lessons,sources,mount}=window.topicIK;
const close=(x,y,d=1e-7)=>assert.ok(Math.abs(x-y)<d,`${x} = ${y}`);
assert.equal(lessons.length,3);
for(const t of lessons){
 assert.ok(t.sections.length>=3&&t.quiz.length===2&&t.refs.every(i=>sources[i].url.startsWith('https://')));
 for(const q of t.quiz)assert.ok(q.options[q.answer]&&q.hint&&q.explain&&q.options.length>=3);
}
close(inner,61.5942471);
for(const x of [-220,0,29,211,220])assert.equal(solve(x,0).code,'outside');
for(const x of [30,31,45,60,61,inner-.0001])assert.equal(solve(x,0).code,'limit');
for(const x of [inner,62,150,202,203,209])assert.equal(solve(x,0).code,'valid');
for(const x of [-210,210])assert.equal(solve(x,0).code,'singular');
const z=solve(120,90),[P,N]=z.branches;
close(P.a,0);close(N.a,73.73979529);close(P.b,90);close(N.b,-90);
close(P.cost,244);close(N.cost,9.73979529);close(N.errInt,.68121375);close(P.errInt,0);
assert.equal(solve(30,0).branches.length,1);
assert.equal(solve(210,0).branches.length,1);
let n=0;
for(let a=-180;a<=180;a+=3)for(let b=-150;b<=150;b+=3){
 const {x,y}=fk(a,b),t=solve(x,y);
 assert.ok(t.code==='valid'||t.code==='singular');
 for(const q of t.branches){
  close(q.u.x,x);close(q.u.y,y);close(q.error,0);
  assert.ok(Math.abs(q.a)<=180+1e-9&&Math.abs(q.b)<=150+1e-9);
 }
 close(Math.abs(t.branches[0].b),Math.abs(b),3e-6);n++;
}
const pos=(x,y=0,branch=0)=>({x,y,branch});
const win=[pos(120,90,1),pos(45),pos(202)];
for(const [i,p] of win.entries())assert.equal(check(i,p),'');
const wins=Array.from({length:221},(_,x)=>x).filter(x=>!check(2,pos(x)));
assert.deepEqual(wins,[202]);
for(const x of [0,30,45,61,62,120,210,220])assert.equal(!check(1,pos(x)),x>30&&x<inner);
assert.ok(check(0,pos(120,90)));
assert.equal(clean({...pos(0),done:true,passed:[],summary:'bad'}).done,false);
assert.equal(clean({...pos(0),done:false,passed:win}).done,true);
for(const d of [{x:1,y:'0'},null,'',pos(-221),pos(1.5),pos(NaN)])assert.equal(clean(d),null);
class El{
 constructor(){this.dataset={};this.innerHTML='';this.textContent='';this.value=''}
 setAttribute(k,v){this[k]=v}
}
const pool=new Map(),get=s=>{if(!pool.has(s))pool.set(s,new El());return pool.get(s)};
const root={querySelector:get,addEventListener(k,f){this[k]=f},removeEventListener(k){delete this[k]}};
const click=dataset=>root.click({target:{closest(){return {dataset}}}});
const enter=(x,y)=>{get('[data-x]').value=x;get('[data-y]').value=y;get('[data-x]').oninput()};
let draft,table;
global.csvFile=(name,col,rows)=>table=rows;
let dispose=mount(root,null,d=>{draft=d});
click({check:''});assert.match(get('[data-msg]').textContent,/更大/);
click({index:'1'});click({check:''});assert.ok(draft.passed[0]);
click({csv:''});assert.equal(table.length,2);assert.equal(table[1][9],1);
click({check:''});assert.equal(draft.task,1);
enter('bad','0');click({check:''});assert.match(get('[data-msg]').textContent,/整数/);
enter('４５','０');click({check:''});assert.ok(draft.passed[1]);
dispose();assert.equal(root.click,undefined);
dispose=mount(root,draft,d=>{draft=d});
click({check:''});assert.equal(draft.task,2);
enter('203','0');click({check:''});assert.ok(!draft.done);assert.match(get('[data-msg]').textContent,/低于/);
enter('202','0');click({check:''});assert.ok(draft.done);assert.match(draft.summary,/202/);
click({pair:'220,0'});click({csv:''});assert.equal(table[0][3],'outside');
dispose();
console.log(`IK OK · ${n} forward/inverse round trips, boundaries, three challenges, input, CSV, restore and teardown.`);

