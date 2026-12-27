'use strict';
const assert=require('node:assert/strict');
const {execFileSync}=require('node:child_process');
global.window={};
require('../dist/ai-model.js');
const {model,clean}=window.AIModel;
const {validate,features,generate,sweep,correction,reproduce}=model;
const dev=generate().filter(r=>r.fold<4);
for(const f of features){
  const scale=Math.round(1/f.step),tick=r=>Math.round(r[f.id]*scale);
  const order=new Map(dev.map(r=>[r.id,dev.filter(s=>s.fold!==r.fold).sort((a,b)=>Math.abs(tick(a)-tick(r))-Math.abs(tick(b)-tick(r))).slice(0,15)]));
  for(const k of [3,5,7,9,11,15]){
    const c={ids:[f.id],k,cut:50},m=validate(c);
    for(const t of m.rows){
       const expect=order.get(t.row.id).slice(0,k);
       assert.deepEqual(t.neighbors.map(n=>n.row.id),expect.map(r=>r.id));
       assert.equal(t.votes,expect.reduce((a,r)=>a+r.y,0));
    }
    const table=sweep(m,k);
    const ranked=[1,4,10].map(weight=>[weight,model.compareCosts(table,weight)]);
    for(const [,scored] of ranked){
      assert.notStrictEqual(scored,table);
      assert.deepEqual(scored.filter(r=>r.best).map(r=>r.needed),
        scored.filter(r=>scored.every(other=>other.loss>=r.loss)).map(r=>r.needed));
    }
    for(let cut=10;cut<=90;cut+=5){
      const bucket=table.filter(b=>b.cut<=cut&&cut<=b.end);
      assert.equal(bucket.length,1);
      const errors=m.rows.filter(r=>Number(100*r.votes>=k*cut)!==r.row.y);
      assert.equal(bucket[0].fn,errors.filter(r=>r.row.y).length);
      assert.equal(bucket[0].fp,errors.filter(r=>!r.row.y).length);
      for(const [weight,scored] of ranked){
        const loss=errors.reduce((acc,r)=>acc+(r.row.y?weight:1),0);
        assert.equal(scored.find(r=>r.cut<=cut&&cut<=r.end).loss,loss);
      }
    }
  }
}
assert.throws(()=>model.compareCosts([],0),RangeError);
const tie=Object.freeze([Object.freeze({fp:4,fn:0}),Object.freeze({fp:0,fn:1})]);
assert.deepEqual(model.compareCosts(tie,4).map(r=>r.best),[true,true]);
assert.deepEqual(model.compareCosts(tie,10).map(r=>r.best),[true,false]);
assert.deepEqual(model.compareCosts(tie,1).map(r=>r.best),[false,true]);
const config={ids:['vib','rise','amps'],k:7,cut:40},m=validate(config);
for(const r of m.rows.filter(r=>r.row.y!==r.alarm)){
  const fix=correction(r,config.k);
  const available=[];
  for(let cut=10;cut<=90;cut+=5)if(Number(100*r.votes>=config.k*cut)===r.row.y)available.push(cut);
  if(fix.direction==='model')assert.deepEqual(available,[]);
  else assert.ok(available.includes(fix.cut));
}
const input={trained:config,setup:config,stage:1,mode:'group',choice:1,compared:true};
for(const errorId of ['B31-6','B40-4','B42-4']){
  for(const direction of ['up','down','model'])
    assert.equal(clean({...input,errorId,direction}).passed,direction==='model');
}
const py=process.env.FORGELAB_PYTHON||'python3';
for(const [cfg,full] of [[config,true],[{ids:['vib'],k:3,cut:50},false]]){
  const code=reproduce(cfg,full);
  assert.equal((code.match(/    Sample\(/g)||[]).length,full?480:384);
  if(!full)assert.doesNotMatch(code,/B49-|B6[0-9]-/);
  const output=execFileSync(py,['-'],{input:code,encoding:'utf8',env:{...process.env,PYTHONUTF8:'1'}});
  assert.equal((output.match(/与原始实验一致/g)||[]).length,full?2:1,output);
  if(full)assert.match(output,/27, 5, 1, 63/);
  else assert.match(output,/98, 30, 28, 228/);
}
console.log('kNN reproduction OK • 11,520 nearest-neighbor lists • 510 thresholds × 3 cost scenarios • 3 unfixable by threshold • Python dev/full');
