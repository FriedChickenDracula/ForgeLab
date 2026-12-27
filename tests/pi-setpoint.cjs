'use strict';
// Run with node tests/pi-setpoint.cjs, no extra dependencies.
const assert=require('node:assert/strict');
const {execFileSync}=require('node:child_process');
global.window={};
require('../dist/topic-pi.js');
const pi=window.topicPI;
const one={kp:1,ki:.1,guard:false},two={kp:4.7,ki:.95,guard:true};
const close=(a,b)=>assert.ok(Math.abs(a-b)<1e-9,a+' differs from '+b);
const settle=rows=>{
 const end=rows.findLastIndex(o=>Math.abs(o.err)>1);
 return end===rows.length-1?null:end+1;
};
let samples=0;
for(let target=55;target<=85;target++){
 for(const cfg of [{kp:1,ki:0,guard:false},one,two,{kp:6,ki:1,guard:false},{kp:6,ki:1,guard:true}]){
  const settings={...cfg,target};
  const run=pi.simulate(settings);
  assert.equal(run.target,target);
  assert.equal(run.out.length,151);
  run.out.forEach((row,index)=>{
   const {t,T,err,I,raw,u,freeze}=row;
   samples++;
   assert.equal(index,t);
   close(err,target-T);
   close(raw,err*cfg.kp+I);
   close(u,Math.max(0,Math.min(100,raw)));
   assert.equal(freeze,cfg.guard&&((u===0&&err<0)||(u===100&&err>0)));
   if(!t){close(T,20);close(I,0)}
   else{
    const p=run.out[t-1];
    close(T,.9*p.T+2+.08*p.u-(t>90?1.2:0));
    close(I,p.I+(p.freeze?0:cfg.ki*p.err));
   }
  });
  const first=run.out.slice(0,90);
  close(run.peak,Math.max(0,...first.map(r=>r.T-target)));
  close(run.offset,Math.abs(target-first[89].T));
  assert.equal(run.rise,settle(first));
  assert.equal(run.recover,settle(run.out.slice(90)));
  if(target!==70)for(const [i,task] of pi.challenges.entries()){
   assert.equal(task[3](run,settings),false);
   assert.match(pi.issues(i,settings,run)[0].note,/自由试验/);
  }
 }
}
const accepted=pi.clean({...one,best:[one,two]});
assert.equal(accepted.done,true);
assert.equal(pi.currentPass(accepted),true);
assert.deepEqual(accepted.best,[one,two]);
for(const invalid of [null,'70',71,55,85,86,54,54.9,70.1,Infinity,NaN]){
 assert.equal(pi.clean({best:[{...one,target:invalid},two]}).done,false);
 assert.equal(pi.clean({best:[one,{...two,target:invalid}]}).done,false);
}
assert.equal(pi.clean({...accepted,target:70}).done,true);
assert.equal(pi.currentPass(pi.clean({...accepted,target:75})),false);

class Element{
 constructor(){this.classList={toggle(){}};this.items=new Map()}
 querySelector(selector){
  if(!this.items.has(selector))this.items.set(selector,new Element());
  return this.items.get(selector);
 }
 querySelectorAll(selector){return [0,1].map(n=>this.querySelector(selector+n))}
 setAttribute(k,v){this[k]=v}
}
const root=new Element(),q=s=>root.querySelector(s);
let saved,script,csv;
global.csvFile=(name,columns,rows)=>csv={name,columns,rows};
global.download=(name,text)=>script=text;
function mount(d){pi.mount(root,d,state=>saved=JSON.parse(JSON.stringify(state)))}
function setTarget(n){q('#piTarget').value=String(n);q('#piTarget').oninput()}
function replay(target,base){
 q('#piCsv').onclick();q('#piReplay').onclick();
 const [header,...table]=execFileSync(process.env.FORGELAB_PYTHON||'python3',['-I','-c',script],{encoding:'utf8',timeout:4000}).trimEnd().split(/\r?\n/).map(s=>s.split(','));
 assert.deepEqual(header,csv.columns);
 assert.deepEqual(header.slice(-2),['目标温度_C','基准目标温度_C']);
 assert.equal(table.length,151);
 for(const [t,row] of table.entries()){
  assert.equal(row.length,header.length);
  const expected=csv.rows[t];
  assert.deepEqual(expected.slice(-2),[target,base]);
  if(target!==70)assert.equal(expected[13],'自由试验');
  for(const [k,v] of expected.entries()){
   if(k===13)assert.equal(row[k],'Python 复核');
   else if(typeof v==='number'){assert.notEqual(row[k],'');close(Number(row[k]),v)}
   else assert.equal(row[k],v);
  }
 }
}
mount(one);
assert.equal(q('#piTarget').value,70);
assert.equal(q('#piTest').disabled,false);
setTarget(85);
assert.equal(q('#piTest').disabled,true);
assert.match(q('#piPlot').innerHTML,/目标 85 摄氏度/);
assert.match(q('#piMode').textContent,/自由试验/);
q('#piTest').onclick();
assert.deepEqual(saved.best,[null,null]);
replay(85,'');
q('#piPin').onclick();setTarget(55);
mount(saved);
assert.equal(saved.target,55);assert.equal(saved.ref.target,85);
assert.match(q('#piDelta').innerHTML,/对齐目标/);
replay(55,85);
q('#piStandard').onclick();
assert.equal(q('#piTarget').value,70);
assert.equal(q('#piTest').disabled,false);
assert.equal(saved.ki,one.ki);
replay(70,85);
q('#piTest').onclick();assert.deepEqual(saved.best[0],one);
mount(accepted);setTarget(60);
assert.equal(pi.currentPass(saved),false);
assert.equal(saved.done,true);
q('#piRecordCsv').onclick();
assert.equal(csv.rows.length,302);
assert.ok(csv.rows.every(row=>row[17]===70&&row[18]===''));
q('#piRecall1').onclick();assert.equal(q('#piTarget').value,70);
assert.equal(pi.currentPass(saved),true);
setTarget(80);q('#piReset').onclick();
assert.equal(q('#piTarget').value,70);
assert.equal(saved.ki,0);
assert.equal(pi.currentPass(saved),false);
console.log('PI · 31 个目标，'+samples+' 个采样点，挑战保护、跨目标对照、旧记录与 453 行 Python 复核通过。');
