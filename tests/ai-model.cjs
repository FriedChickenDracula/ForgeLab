
'use strict';
const assert=require('node:assert/strict');
global.window={};
require('../dist/ai-model.js');
const {model,clean,mount,sources}=window.AIModel;
const {generate,features,defaults,leakage,fit,validate,blind,meets,samples}=model;
const config={ids:['vib','rise','amps'],k:7,cut:40};
const close=(a,b)=>assert.ok(Math.abs(a-b)<1e-10,`${a} 与 ${b} 不一致`);
assert.equal(sources.length,5);
for(const s of sources)assert.ok(s.name && s.guide && new URL(s.url).protocol==='https:');
const data=generate();
assert.deepEqual(data,generate());
assert.notDeepEqual(data,generate(824));
assert.equal(data.length,480);
assert.equal(new Set(data.map(s=>s.id)).size,480);
assert.equal(new Set(data.map(s=>s.batch)).size,60);
for(const d of data)for(const f of features)assert.ok(d[f.id]>=f.min && d[f.id]<=f.max);
for(let i=0;i<=4;i++){
 const rows=data.filter(r=>r.fold===i);
 assert.equal(rows.length,96);
 assert.equal(rows.reduce((s,r)=>s+r.y,0),32);
 for(const batch of new Set(rows.map(r=>r.batch))){
  const same=rows.filter(r=>r.batch===batch);
  assert.equal(same.length,8);
  assert.equal(new Set(same.map(r=>r.y)).size,1);
  assert.ok(new Set(same.map(r=>r.vib)).size>1);
  for(let k=0;k<4;k++)assert.equal(same.filter(s=>s.rowFold===k).length,2);
 }
}
const dev=data.filter(r=>r.fold<4),test=data.filter(r=>r.fold===4);
// 小数据手算，包括常数列、等距离样本、阈值恰好相等。
const toy=[{a:0,b:1,y:1},{a:2,b:1,y:0},{a:4,b:1,y:1},{a:6,b:1,y:0}];
const exact=fit(toy,{ids:['a','b'],k:2,cut:50});
close(exact.stats[0].mean,3);
close(exact.stats[0].sd,Math.sqrt(5));
close(exact.stats[1].sd,1);
const pred=exact.predict({a:1,b:1});
assert.deepEqual(pred.neighbors.map(n=>n.row.a),[0,2]);
close(pred.neighbors[0].distance,1/Math.sqrt(5));
assert.equal(pred.alarm,1);
assert.equal(fit(toy,{ids:['a','b'],k:2,cut:55}).predict({a:1,b:1}).alarm,0);
const matrix=m=>[m.tp,m.fn,m.fp,m.tn];
const row=validate(leakage,'row'), group=validate(leakage), tuned=validate(config), unseen=blind(config);
assert.deepEqual(matrix(row),[127,1,0,256]);
assert.deepEqual(matrix(group),[16,112,94,162]);
assert.deepEqual(matrix(tuned),[122,6,10,246]);
assert.deepEqual(matrix(unseen),[27,5,1,63]);
assert.ok(!meets(validate(defaults)) && meets(tuned));
assert.ok(meets({fn:8,fp:14}) && !meets({fn:9,fp:14}) && !meets({fn:8,fp:15}));
assert.ok(row.rows.find(r=>r.row.id==='B23-1').neighbors.every(n=>n.row.batch==='B23'));
assert.ok(group.rows.find(r=>r.row.id==='B23-1').neighbors.every(n=>n.row.batch==='B35'));
// 以未经转换的原始值和独立算出的训练折方差穷举邻居，核查不存在验证数据泄漏。
for(const [m,c,key] of [[row,leakage,'rowFold'],[group,leakage,'fold'],[tuned,config,'fold'],[unseen,config,'hold']]){
 const expected=key==='hold'?test:dev;
 assert.deepEqual(new Set(m.rows.map(r=>r.row.id)),new Set(expected.map(r=>r.id)));
 assert.equal(m.rows.length,expected.length);
 close(m.precision,m.tp/(m.tp+m.fp));
 close(m.recall,m.tp/(m.tp+m.fn));
 close(m.accuracy,(m.tp+m.tn)/expected.length);
 const variance=new Map();
 for(const r of m.rows){
  const pool=key==='hold'?dev:dev.filter(x=>x[key]!==r.row[key]);
  assert.equal(pool.length,key==='hold'?384:288);
  assert.equal(r.neighbors.length,c.k);
  if(!variance.has(r.row[key]))variance.set(r.row[key],c.ids.map(id=>{
   const mean=pool.reduce((s,x)=>s+x[id],0)/pool.length;
   return pool.reduce((s,x)=>s+Math.pow(x[id]-mean,2),0)/pool.length;
  }));
  const varTrain=variance.get(r.row[key]);
  const distances=pool.map(x=>Math.sqrt(c.ids.reduce((s,id,i)=>s+(x[id]-r.row[id])**2/varTrain[i],0))).sort((a,b)=>a-b);
  r.neighbors.forEach(({row:x,distance},i)=>{
   assert.ok(pool.some(v=>v.id===x.id));
   assert.notEqual(r.row.id,x.id);
   if(key!=='rowFold')assert.notEqual(x.batch,r.row.batch);
   close(distance,distances[i]);
  });
  assert.equal(r.votes,r.neighbors.filter(n=>n.row.y).length);
  assert.equal(r.alarm,Number(r.votes>=Math.ceil(c.k*c.cut/100)));
 }
}
assert.equal(clean(null),null);
assert.equal(clean({done:true,sealed:true,stage:2}).done,false);
assert.deepEqual(clean({setup:{ids:['y','batch'],k:3,cut:50}}).setup,defaults);
const good={compared:true,mode:'group',choice:1,stage:2,trained:config,errorId:'B24-6',direction:'down',input:samples[1],ran:true,decision:1,sealed:true};
const final=clean(good);
assert.ok(final.done && final.summary.includes('84.4%'));
assert.deepEqual(clean(final),final);
for(const patch of [{choice:0},{compared:false},{trained:defaults},{errorId:'B50-1'},{direction:'up'},{input:{...samples[1],rise:NaN}},{ran:false},{decision:0},{sealed:false}]){
 assert.equal(clean({...good,...patch}).done,false);
}

// 驱动与页面相同的事件处理器，确认重载、CSV 及锁定行为。
let saved,csv;
global.csvFile=(file,columns,rows)=>{csv={file,columns,rows}};
const events={};
const element={};
const fields=[];
const root={
 addEventListener:(name,listener)=>{events[name]=listener},
 removeEventListener:(name,listener)=>{assert.equal(events[name],listener);delete events[name]},
 querySelector:()=>element,
 querySelectorAll:key=>key==='[data-ai-field]'?fields:[]
};
const click=aim=>events.click({target:{closest:()=>({dataset:{aim}})}});
const select=(aiSelect,value)=>events.change({target:{dataset:{aiSelect},value}});
const tick=aiId=>events.change({target:{dataset:{aiId},checked:true}});
const save=d=>{saved=JSON.parse(JSON.stringify(d))};
const dispose=mount(root,null,save);
assert.match(root.innerHTML,/99\.7%/);
click('mode-group');click('answer-0');assert.equal(saved.choice,null);
click('answer-1');click('step-1');click('run');assert.equal(saved.passed,false);
tick('rise');tick('amps');select('k',7);select('cut',40);
click('run');click('export-dev');
assert.equal(csv.rows.length,384);
assert.ok(csv.rows.every(row=>row.length===csv.columns.length && Number(row[3].slice(1))<=48));
click('cell-fn');click('dir-up');assert.equal(saved.passed,false);
click('dir-down');assert.ok(saved.passed);
click('step-2');click('sample-1');click('predict');click('vote-0');assert.equal(saved.ready,false);
click('vote-1');assert.ok(saved.ready && !saved.done);
fields.push({dataset:{aiField:'vib'},value:'3.52',checkValidity:()=>true});
events.input({target:fields[0]});
assert.ok(!saved.ready && !saved.ran);
fields.length=0;
click('sample-1');click('predict');click('vote-1');click('seal');
assert.ok(saved.done);
click('export-report');assert.deepEqual(csv.rows[1].slice(2,7),[96,27,5,1,63]);
const frozen=JSON.stringify(saved);
click('sample-0');click('predict');select('k',3);
assert.equal(JSON.stringify(saved),frozen);
dispose();assert.equal(Object.keys(events).length,0);
const restore=mount(root,saved,save);
assert.match(root.innerHTML,/盲测完成/);
restore();
console.log('AI 诊断通过 · 480 窗口，4 组完整邻居校验，3 项挑战，CSV、盲测锁定及草稿回放');

