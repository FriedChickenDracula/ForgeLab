
'use strict';
const assert=require('node:assert/strict');
global.window={};
require('../dist/topic-adc.js');
const {model,clean,mount,sources,lessons}=window.topicADC;
assert.equal(lessons.length,3);
assert.equal(sources.length,5);
for(const lesson of lessons){
 assert.ok(lesson.refs.every(i=>sources[i].url.startsWith('https://')));
 assert.ok(lesson.sections.length>=3&&lesson.quiz.length===2);
 for(const q of lesson.quiz)assert.ok(q.options[q.answer]&&q.hint&&q.explain);
}
let checked=0,passed=[0,0];
for(const mode of [0,1]) for(const fs of [10,16,20,32,40,80,160])for(const n of [4,6,8,10,12])for(let w=1;w<=16;w++){
 const m=model(mode,[fs,n,w]);checked++;
 assert.equal(m.rows.length,fs+1);
 const raw=[];
 for(const {t,i,input,v,out,raw:code} of m.rows){
  assert.equal(t,i/fs);
  assert.ok(code>=0&&code<2**n&&Number.isInteger(code));
  assert.ok(Math.abs(input-v)<=3.3/(2**n*2)+1e-11);
  raw.push(v);
  const win=raw.slice(-w),avg=win.reduce((s,x)=>s+x,0)/win.length;
  assert.ok(Math.abs(avg-out)<1e-11);
 }
 if(mode===1){
  const at=m.rows.findIndex(r=>r.t>=.5&&r.out>=2.29);
  assert.equal(m.t90,at<0?null:(at-fs/2)*1000/fs);
  const reference=raw.slice(0,fs/2);
  const sq=[];
  for(let j=w-1;j<reference.length;j++)sq.push((reference.slice(j+1-w,j+1).reduce((a,b)=>a+b,0)/w-.85)**2);
  const rmse=Math.sqrt(sq.reduce((a,b)=>a+b,0)/sq.length)*1000;
  if(!sq.length)assert.equal(m.rms,null);else assert.ok(Math.abs(m.rms-rmse)<1e-8);
  assert.equal(m.passed,fs>20&&fs<=80&&sq.length>=8&&rmse<=5&&at>=0&&m.t90<=80)
 }else{
  const rmse=Math.sqrt(m.rows.reduce((s,r)=>s+(r.input-r.out)**2,0)/(fs+1))*1000;
  assert.equal(m.passed,fs>=40&&n>=10&&fs*n<=450&&rmse<=3)
 }
 passed[mode]+=+m.passed;
}
assert.ok(passed[0]&&passed[1]);
assert.equal(new Set(model(0,[16,12,1]).rows.map(r=>r.raw)).size,1);
assert.equal(model(1,[40,10,4]).t90,75);
assert.equal(clean({mode:3,marks:[[40,10,1],[10,4,4]],done:true}).done,false);
assert.equal(clean({mode:1,marks:[[40,10,1],[40,10,4]],done:false}).done,true);
assert.equal(clean(['bad']),null);
assert.deepEqual(clean({pins:[[20,8,'oops'],0],configs:[['10',8,1]]}).configs,[[10,8,1],[40,8,1]]);
// Mount events, reloading after one pass, calibration pin and export.
let exported,saved;
global.csvFile=(name,columns,rows)=>{exported={name,columns,rows}};
function makeRoot(){
 const nodes={};
 const pick=k=>nodes[k]??={dataset:{},setAttribute(k,v){this[k]=v},addEventListener(k,v){this[k]=v},removeEventListener(k){delete this[k]}};
 return {querySelector:pick,querySelectorAll:()=>[],pick,press:dataset=>pick('.adc-scope').click({target:{closest:()=>({dataset})}})};
}
const root=makeRoot(),update=d=>{saved=d};
let stop=mount(root,null,update);
root.press({cmd:'verify'});
assert.match(root.pick('[data-result]').textContent,/还需/);
root.press({cmd:'pin'});assert.deepEqual(saved.pins[0],[10,8,1]);
root.press({idx:'0',pick:'40'});root.press({idx:'1',pick:'10'});root.press({cmd:'verify'});
assert.deepEqual(saved.marks[0],[40,10,1]);assert.equal(saved.done,false);
stop();
stop=mount(root,saved,update);
root.press({task:'1'});root.press({idx:'1',pick:'10'});
root.pick('[data-window]').value='4';root.pick('[data-window]').oninput();root.press({cmd:'verify'});
assert.ok(saved.done&&saved.summary.includes('75 ms'));
root.press({cmd:'export'});assert.equal(exported.rows.length,41);
assert.equal(exported.columns.length,exported.rows[0].length);assert.equal(exported.rows[20][1],.5);
root.press({cmd:'reset'});assert.ok(saved.done);
stop();
assert.equal(root.pick('.adc-scope').click,undefined);
console.log(`ADC OK: ${checked} parameter sets, accepted ${passed.join('/')}, direct window oracle, aliasing, clean, mount, resume, CSV, cleanup`);

