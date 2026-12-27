
'use strict';
const fs = require('node:fs');
const vm = require('node:vm');
const path = require('node:path');
const assert = require('node:assert/strict');
const {execFileSync} = require('node:child_process');
const copy = value=>JSON.parse(JSON.stringify(value));
const ctx=vm.createContext({
  window:{},icon:()=>'',toast:()=>{},
  escapeText:s=>String(s).replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;').replace(/"/g,'&quot;'),
});
for (const file of ['projects.js','ai-docs.js']) {
  vm.runInContext(fs.readFileSync(path.resolve(__dirname,'../dist',file),'utf8'),ctx,{filename:file});
}
const {AIDocs:docs,projects}=ctx.window;
assert.equal(docs.sources.length,4);
assert.ok(docs.sources.every(s=>s.url.startsWith('https://')&&s.guide&&s.name));
assert.equal(docs.clean(null),null);
assert.equal(docs.clean([]),null);
const forged=docs.clean({done:true,verified:'yes',summary:'通过',cases:[{req:55,result:'yes'}],
  history:[null,{rev:1,done:true}],evidence:'x'.repeat(5000),page:9,rev:-1});
assert.equal(forged.done,false);
assert.equal(forged.summary,'');
assert.equal(forged.evidence.length,3000);
assert.equal(forged.history.length,0);
assert.equal(forged.cases[0].req,0);
assert.equal(forged.cases[0].result,'pending');
assert.equal(forged.page,0);

const actual={
  embedded:[30,252,100],
  industrial:[[true,0],[false,0],[true,0]],
  robot:[[80,120],[[0,0],[10,0],[20,0]],[[0,0]]],
  iot:[true,{'看板':['m1']},false]
};
function simulate(id) {
  const project=projects[id];
  let doc,asked,download;
  const events={},nodes={};
  const root={
    addEventListener(k,f){events[k]=f},
    removeEventListener(k,f){if(events[k]===f)delete events[k]},
    querySelector(k){return nodes[k]??={focus(){},scrollIntoView(){}}}
  };
  ctx.download=(name,text,type)=>{download={name,text,type}};
  const context={id,title:id,projectTitle:project.title,evidence:['private\n<script>example</script>'],ask:s=>{asked=s}};
  const mount=()=>docs.mount(root,doc,d=>{doc=copy(d)},context);
  const click=(doc,other={})=>events.click({target:{closest:()=>({dataset:{doc,...other}})}});
  const type=(field,value)=>events.input({target:{dataset:{field},value,checked:value}});
  let stop=mount();
  assert.ok(root.innerHTML.includes(project.title));
  assert.equal(asked,undefined);
  click('sample');
  assert.ok(doc.reqs.every(r=>r.units&&r.boundary&&r.need&&r.signature));
  assert.ok(doc.cases.every(t=>t.input&&t.expected&&!t.actual&&t.result==='pending'));
  assert.equal(doc.done,false);
  click('export');
  assert.ok(download.text.includes('草稿')&&download.text.includes('待检查'));
  const expressions=doc.cases.map(t=>t.input).join(', ');
  const python=`__name__='offline'\n${project.solution}\nimport json\nprint(json.dumps([${expressions}]))`;
  const results=JSON.parse(execFileSync(process.env.FORGELAB_PYTHON || 'python3',['-c',python],{encoding:'utf8',timeout:3500}),(k,v)=>typeof v==='number'?Math.round(v*1e6)/1e6:v);
  assert.deepEqual(results,actual[id]);
  click('jump',{page:1,key:'cases.0.input'});
  assert.ok(root.innerHTML.includes('去在线编程'));
  assert.equal(nodes['[data-script-card]'].hidden,false);
  const calls=nodes['[data-script]'].value;
  const labelled=execFileSync(process.env.FORGELAB_PYTHON || 'python3',['-I','-c',"__name__='offline'\n"+project.solution+'\n'+calls],{encoding:'utf8',timeout:3500});
  assert.deepEqual(labelled.trim().split('\n').map(s=>s.split(' ')[0]),['T01','T02','T03']);
  type('env','private environment');
  results.forEach((v,i)=>{
    type(`cases.${i}.actual`,'observed '+JSON.stringify(v));
    type(`cases.${i}.result`,'pass');
  });
  click('page',{page:2});
  assert.ok(root.innerHTML.includes('&lt;script&gt;'));
  click('proof',{pos:0});
  click('proof',{pos:0});
  assert.equal(doc.evidence,context.evidence[0]);
  type('ai','used');
  type('review','independent calculation');
  type('change','初版 | <tag>');
  type('verified',true);
  assert.equal(doc.done,false);
  type('aiNote','AI 输入建议已经手工核对');
  assert.equal(doc.verified,false);
  type('verified',true);
  assert.equal(doc.done,true);
  click('ask');
  assert.ok(asked.includes(doc.reqs[0].units)&&asked.includes('T03'));
  assert.doesNotMatch(asked,/private|independent calculation|observed|AI 输入建议/);
  assert.ok(asked.length<=18000);
  click('archive');
  click('export');
  assert.equal(download.name,`ForgeLab_${id}_v1.md`);
  assert.equal(download.type,'text/markdown');
  assert.ok(download.text.includes('追溯矩阵')&&download.text.includes('3 项')&&download.text.includes('&lt;tag&gt;'));
  assert.ok(download.text.includes('    private\n    <script>example</script>'));
  const first=download.text,baseline=copy(doc);
  stop();assert.deepEqual(Object.keys(events),[]);
  stop=mount();
  assert.deepEqual(copy(docs.clean(doc)),doc);
  type('change','第二版');
  assert.equal(doc.rev,2);
  assert.equal(doc.done,false);
  type('ai','none');
  click('page',{page:1});
  type('cases.1.result','fail');
  click('page',{page:2});
  type('verified',true);
  assert.equal(doc.done,false);
  type('action','T02 待修复后重测');
  type('verified',true);
  assert.equal(doc.done,true);
  assert.match(doc.summary,/1 项有差异/);
  click('export');
  assert.ok(download.text.includes('T02 待修复后重测')&&!download.text.includes('AI 输入建议'));
  click('past',{pos:0});
  assert.equal(download.text,first);
  for(let rev=2;rev<=4;rev++){
    type('change',`第 ${rev} 版`);
    type('verified',true);
    click('archive');
  }
  assert.deepEqual(doc.history.map(h=>h.rev),[4,3,2]);
  const invalid=copy(doc);
  invalid.cases.forEach(t=>t.req=0);
  assert.equal(docs.clean(invalid).done,false);
  const duplicate=copy(doc);
  duplicate.cases[2].req=duplicate.cases[0].req;
  duplicate.cases[2].input=duplicate.cases[0].input;
  assert.equal(docs.clean(duplicate).done,false);
  click('page',{page:0});
  type('reqs.0.need','请尽快完成');
  type('verified',true);
  assert.equal(doc.done,false);
  click('sample');
  assert.equal(doc.reqs[0].need,'请尽快完成');
  stop();

  // Change exactly one dependency. An archived document must stay reproducible.
  const restore=()=>{doc=copy(baseline);stop=mount();click('page',{page:1})};
  const linked=req=>baseline.cases.flatMap((item,i)=>item.req===req?[i]:[]);
  for(const [field,val,rows,reset] of [
    ['cases.0.input','another_call()', [0],true],
    ['cases.1.req',0,[1],true],
    ['cases.0.expected','新预期',[0],false],
    ['cases.0.actual','新实测',[0],false],
    ['reqs.1.signature','new_call()',linked(1),true],
    ['reqs.0.units','new units',linked(0),true],
    ['env','Python 3.12.9',[0,1,2],true]
  ]){
    restore();
    type(field,val);
    assert.equal(doc.rev,2);
    assert(!doc.done&&!doc.verified);
    assert.equal(doc.change,'');
    doc.cases.forEach((t,i)=>{
      if(!rows.includes(i))return assert.deepEqual(t,baseline.cases[i]);
      assert.equal(t.result,'pending');
      assert.equal(t.prior.actual,baseline.cases[i].actual);
      assert.equal(t.actual,reset?'':field.endsWith('.actual')?val:baseline.cases[i].actual);
      assert.equal(nodes[`[data-field="cases.${i}.actual"]`].value,t.actual);
      assert.equal(nodes[`[data-field="cases.${i}.result"]`].value,'pending');
    });
    type('change','只更改测试条件');type('verified',true);
    assert(!doc.done&&!doc.verified);
    assert.deepEqual(copy(docs.clean(doc)),doc);
    click('export');assert.match(download.text,/待检查/);
    click('past',{pos:0});assert.equal(download.text,first);
    stop();
  }

  if(id==='embedded'){
    restore();
    type('cases.0.input','step(10, 0)');
    assert(nodes['[data-script-card]'].hidden);
    assert(!nodes['[data-script]'].value.includes('step(10, 0)'));
    type('cases.0.expected','降低到 0%');
    assert.equal(doc.cases[0].prior.input,'step(10, 90)');
    assert.equal(doc.cases[0].prior.actual,'observed 30');
    type('cases.0.actual','0');
    type('cases.0.result','pass');
    type('change','增加目标为零的情形');
    type('verified',true);
    assert(doc.done&&!doc.cases[0].prior);
    click('archive');
    assert.deepEqual(doc.history.map(h=>h.rev),[2,1]);
    stop();
  }
  if(id==='iot'){
    assert.match(baseline.reqs[1].units,/记录编号/);
    assert.doesNotMatch(baseline.reqs[1].units,/统计条数/);
  }

  // A locally verified external record is independent until the student attaches online proof.
  const draft='private source for '+id;
  const run={code:draft,output:'private raw output',error:''};
  const ide=context.ide={code:draft,run};
  context.onlineEvidence=['项目自动测试 · 6/6'];
  context.evidence=context.evidence.concat(context.onlineEvidence);
  restore();
  assert.equal(doc.source,'');
  assert.deepEqual(copy(docs.sync(doc,ide)),doc);
  click('proof',{pos:1});
  type('change','加入在线验收摘要');type('verified',true);click('archive');
  assert(doc.done&&doc.source&&doc.run);
  click('export');
  const second=download.text;
  assert.doesNotMatch(second,/private source|private raw output/);
  click('ask');
  assert.doesNotMatch(asked,/private|项目自动测试|observed/);
  stop();
  const same=copy(docs.sync(copy(doc),copy(ide)));
  assert.deepEqual(same,doc);
  const rerun=copy(docs.sync(doc,{code:draft,run:{...run,output:'failed'}}));
  assert(!rerun.done&&rerun.rev===3&&rerun.cases.every(t=>t.result==='pending'&&t.prior.why==='run'));
  assert.equal(rerun.evidence,'');
  assert.match(rerun.priorEvidence,/项目自动测试/);
  const changed=copy(docs.sync(doc,{code:draft+'# edit',run}));
  assert(changed.cases.every(t=>!t.actual&&t.prior.why==='code'));
  assert(!changed.done&&!changed.verified&&changed.rev===3);
  assert.deepEqual(changed.history,doc.history);
  assert.deepEqual(copy(docs.clean(changed)),changed);
  context.ide={code:draft+'# edit',run};
  stop=mount();
  assert(!doc.done&&doc.rev===3);
  click('past',{pos:0});assert.equal(download.text,second);
  click('past',{pos:1});assert.equal(download.text,first);
  stop();

  // New records can opt out when the evidence comes from an independent local script.
  doc=null;stop=mount();click('sample');
  assert(doc.source);
  type('source',false);
  assert.equal(doc.source,'');
  stop();
}
Object.keys(actual).forEach(simulate);
console.log('工程文档 · 四方向 12 个样例与项目实跑一致，追溯、草稿、复核、AI 数据范围、版本和导出通过');

