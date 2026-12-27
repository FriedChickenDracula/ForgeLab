'use strict';
const assert=require('node:assert/strict');
const fs=require('node:fs');
const path=require('node:path');
const vm=require('node:vm');
const ctx=vm.createContext({window:{},TextEncoder,escapeText:String});
for(const file of ['labs.js','starter.js']){
  vm.runInContext(fs.readFileSync(path.join(__dirname,'..','dist',file),'utf8'),ctx,{filename:file});
}
const api=ctx.window.FirstLab;
const answers={industrial:[1,76,0],embedded:[2,15,1],robot:[0,-90,2],iot:[1,'bay/+/temp',0]};
const backup=value=>JSON.parse(JSON.stringify(value));
let settings=0;
for(const [id,correct] of Object.entries(answers)){
  const c=api.cases[id], [min,max,step]=c.range||[];
  const options=c.choicesOfRule||Array.from({length:1+(max-min)/step},(_,i)=>min+i*step);
  for(const v of options){
    assert.equal(c.test(v).pass,v===correct[1],id+' '+v);
    settings++;
  }
  let d=api.clean(id,null);
  const act=(op,value)=>{d=api.update(id,d,op,value);d=api.restore(backup({[id]:d}))[id]};
  for(let stage=0;stage<3;stage++){
    assert.equal(d.stage,stage);
    assert.equal(api.report(id,d),'');
    assert.ok(!api.qualified(id,d));
    assert.ok(!ctx.firstLabFigure(id,d).includes('NaN'));
    act('next');assert.equal(d.stage,stage);
    const put=stage===1?'tune':'choose';
    if(stage!==1){act('check');assert.ok(!d.checked)}
    act(put,'<img>');assert.equal(d.checked,false);
    const mistake=stage===1?c.initial:(correct[stage]+1)%3;
    act(put,mistake);act('check');act('check');act('next');
    assert.equal(d.stage,stage);
    assert.equal(d.tries[stage],1);
    assert.equal(d.first[stage],mistake);
    assert.equal(api.result(id,d).pass,false);
    act(put,correct[stage]);
    assert.ok(!d.checked);
    act('next');assert.equal(d.stage,stage);
    act('check');assert.equal(api.result(id,d).pass,true);
    assert.equal(d.tries[stage],2);
    act('next');assert.equal(d.stage,stage+1);
  }
  assert.ok(api.qualified(id,d));
  assert.ok(api.report(id,d).includes(c.evidence));
  assert.ok(api.report(id,d).includes(c.options[d.first[2]]));
  assert.equal(api.qualified(id,{...d,v:c.initial}),false);
  assert.equal(api.qualified(id,{...d,tries:[1,1,1]}),false);
  assert.equal(api.qualified(id,{...d,last:[null,d.v,c.key]}),false);
  assert.equal(api.qualified(id,{...d,last:[c.right,d.v,(c.key+1)%3]}),false);
  assert.equal(api.qualified(id,{stage:3}),false);
  act('reset');assert.equal(d.stage,0);
}
assert.deepEqual(backup(api.cases.industrial.test(79).tr),[2,4]);
assert.deepEqual(backup(api.cases.industrial.test(76).values),[false,false,true,true,true,true,true,false,false]);
assert.deepEqual(backup(ctx.alarmModel([78,80,77,76,79],80,76).states.slice(-3)),[true,false,false]);
assert.deepEqual(backup(api.rise(15,70,[42,42])),[70,55,42]);
assert.equal(api.pose(api.position(0,-90)),'(120, −90) mm');
assert.equal(ctx.mqttMatch('bay/+/temp','bay//temp'),true);
assert.equal(ctx.mqttMatch('bay/+/temp','bay/A/temp/raw'),false);
assert.equal(ctx.mqttMatch('bay/+/temp/#','bay/A/temp/raw'),true);
console.log('Starter labs OK • 4 tracks • '+settings+' parameter choices • 12 steps • retry, resume, tamper and transfer');
