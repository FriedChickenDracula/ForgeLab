import fs from 'node:fs';
import vm from 'node:vm';
import {execFileSync} from 'node:child_process';
import assert from 'node:assert/strict';
const ctx=vm.createContext({window:{}});
for(const f of ['topics','repair','records','ai','ai-lessons',...['adc','pi','can','mes','ik','modbus'].map(n=>'topic-'+n)])vm.runInContext(fs.readFileSync('dist/'+f+'.js','utf8'),ctx);
const state=ctx.emptyProgress();
// 这些错误实现在旧版每道题的四个公开例子上都能给出正确结果。
const mutants={
 aicoach:'def rounded(t): return int(t) + int(t-int(t)==0.5)',
 aiml:'def recall(tp, fp, fn): return tp/(tp+fn) if tp+fn else (None if fp else 0)',
 mes:'def latest(records): return "PASS" if records else "PENDING"',
 can:'def quality(now,last): return "MISSING" if last is None else "STALE" if now-last==60 else "OK"',
 pi:'def freeze(raw,error): return raw>=100 and error>=0 or raw<=0 and error<=0',
 adc:'def smooth(xs,width): return round(sum(xs[-width:])/len(xs[-width:]))',
 ik:'from math import hypot\ndef reachable(x,y): return 10 < hypot(x,y) <= 210',
 modbus:'def total(low,high): return low if low==65535 else (high<<16)|low'
};
let inputs=0;
for(const t of ctx.topicList()){
 const id=t.id,c=ctx.repairCase(id);
 assert(t.lessons[c.unit]);assert.equal(c.checks.length,4);
 const tests=ctx.repairTests(id);
 const run=src=>execFileSync(process.env.FORGELAB_PYTHON || 'python3',['-c',src+tests],{encoding:'utf8',timeout:4000}).trim().split('\n');
 const draft=run(c.starter),answer=run(c.solution);
 assert.equal(draft.length,4);assert(draft.some(s=>s.includes(' FAIL ')));
 assert.equal(answer.length,4);assert(answer.every((s,i)=>s.startsWith('FG'+i+' OK ')));
 inputs+=c.count;
 assert.ok(ctx.repairOutcome(id,answer.join('\n')).every(Boolean));
 assert.ok(ctx.repairOutcome(id,answer.slice(1).join('\n')).includes(null));
 const original=c.checks.map(([,call,want])=>'assert '+call+' == '+ctx.repairLiteral(want)).join('\n');
 execFileSync(process.env.FORGELAB_PYTHON || 'python3',['-c',mutants[id]+'\n'+original],{timeout:4000});
 const bad=run(mutants[id]);
 assert.ok(bad.some(line=>line.includes(' FAIL ')&&line.includes('扩展输入')),id);
 // 程序自己的调试行，即使碰巧含 FG 编号，也不能盖过后面的真正验收。
 const prefixed=answer.concat(bad).join('\n');
 assert.ok(ctx.repairOutcome(id,prefixed).includes(false),id);
 const stale=ctx.repairRecord(id,{code:mutants[id],passed:true});
 assert.equal(stale.passed,false);assert.equal(stale.needsRetest,true);
 const code=c.solution+'\n# learner';
 const receipt=ctx.repairRecord(id,{code,passed:true,proof:{rule:2,id,code}});
 assert.equal(receipt.passed,true);
 assert.equal(ctx.repairRecord(id,{...receipt,code:mutants[id]}).passed,false);
 const capped=code.padEnd(120000,' '),tooLong=ctx.repairRecord(id,{code:capped+'X',passed:true,proof:{rule:2,id,code:capped}});
 assert.equal(tooLong.code,capped);assert.equal(tooLong.passed,false);assert.equal(tooLong.needsRetest,true);
 state.repairs[id]={code:c.solution,passed:true};state.last='fix/'+id;
 const restored=ctx.parseBackup(JSON.stringify({application:'ForgeLab',data:state,version:4}));
 assert.equal(restored.repairs[id].code,c.solution);assert.equal(restored.last,state.last);
 assert.equal(restored.repairs[id].passed,true);
 state.repairs[id]={code:mutants[id],passed:true};
 const previous=ctx.parseBackup(JSON.stringify({application:'ForgeLab',data:state,version:5}));
 assert.equal(previous.repairs[id].code,mutants[id]);
 assert.equal(previous.repairs[id].passed,false);assert.equal(previous.repairs[id].needsRetest,true);
 state.repairs[id]=receipt;
 const current=ctx.parseBackup(JSON.stringify({application:'ForgeLab',data:state,version:5}));
 assert.equal(current.repairs[id].passed,true);
 console.log(id,draft.filter(s=>s.includes(' FAIL ')).length+' issues found; solution 4/4');
}
assert.equal(inputs,68);
assert.equal(ctx.repairLiteral(null),'None');
assert.equal(ctx.repairLiteral(false),'False');
assert.equal(ctx.repairLiteral('False'),'"False"');
for(const id of ['aiml','adc']){
 const c=ctx.repairCase(id),fn=c.checks[0][1].split('(')[0];
 for(const [expression,passed] of [['n + 1e-12',true],['n + 1e-6',false],['bool(n)',false],['float("nan")',false]]){
  const src=c.solution+`\n_original = ${fn}\ndef ${fn}(*args):\n    n = _original(*args)\n    return None if n is None else ${expression}`;
  const output=execFileSync(process.env.FORGELAB_PYTHON || 'python3',['-c',src+ctx.repairTests(id)],{encoding:'utf8',timeout:4000});
  assert.equal(ctx.repairOutcome(id,output).every(Boolean),passed,expression);
 }
}
for(const [id,convert] of [
 ['aicoach','float'],['modbus','float'],['ik','int'],['pi','int']
]){
 const c=ctx.repairCase(id),fn=c.checks[0][1].split('(')[0];
 const source=c.solution+`\n_original=${fn}\ndef ${fn}(*args): return ${convert}(_original(*args))`;
 const output=execFileSync(process.env.FORGELAB_PYTHON || 'python3',['-c',source+ctx.repairTests(id)],{encoding:'utf8',timeout:4000});
 assert.ok(ctx.repairOutcome(id,output).every(v=>v===false),id);
}
// 编辑、停止或离开页面后，运行中的旧代码即使返回成功也不能覆盖新草稿。
{
 let screen,job,file;
 const nodes=new Map(),q=s=>{
  if(!nodes.has(s))nodes.set(s,{textContent:'',innerHTML:'',classList:{toggle(){},remove(){}}});
  return nodes.get(s);
 };
 Object.assign(ctx,{
  state:ctx.emptyProgress(),cleanup:null,persist(){},toast(){},track(){},$:q,
  askStrip:()=>'',crumbs:()=>'',icon:()=>'',link:()=>'',codeBlock:String,escapeText:String,
  frame:html=>screen=html,
  runPython:(src,name,phase,finish)=>{
   const r={src,name,phase,finish};job=r;phase('正在运行');
   return ()=>{r.cancelled=true};
  },
  download:(name,src)=>file={name,src}
 });
 const id='aiml',c=ctx.repairCase(id);
 ctx.repairPage(id);
 assert.match(screen,/预期 None/);assert.doesNotMatch(screen,/预期 null/);
 assert.equal(q('#fixReference').innerHTML,'');
 const saved=ctx.state.repairs[id];
 const set=src=>{q('textarea').value=src;q('textarea').oninput()};
 const run=()=>q('#fixRun').onclick();
 const result=src=>({output:execFileSync(process.env.FORGELAB_PYTHON || 'python3',['-c',src],{encoding:'utf8',timeout:4000})});
 set(c.solution);run();
 const success=result(job.src);
 set(mutants[id]);
 assert.ok(job.cancelled);
 job.phase('旧作业');job.finish(success);
 assert.equal(saved.passed,false);assert.match(q('#fixStatus').textContent,/更改/);
 run();job.finish(result(job.src));
 assert.equal(saved.passed,false);
 assert.match(q('#fixReason1').textContent,/扩展输入 recall\(0, 0, 0\)/);
 assert.doesNotMatch(q('#fixReason1').textContent,/预期/);
 set(c.solution);
 assert.equal(q('#fixReason1').textContent,'');
 assert.equal(q('#fixLog').hidden,true);
 run();run();job.finish(success);
 assert.equal(saved.passed,false);
 run();job.finish({...success,error:'已中断'});
 assert.equal(saved.passed,false);
 run();job.finish(success);
 assert.equal(saved.passed,true);
 q('#fixFile').onclick();assert.equal(file.name,'aiml_check.py');
 assert.equal(file.src,job.src);
 q('#fixReset').onclick();
 assert.equal(saved.passed,false);assert.equal(saved.proof,undefined);
 q('#fixUndo').onclick();
 assert.equal(saved.passed,true);assert.equal(saved.proof.code,saved.code);
 assert.equal(q('textarea').value,saved.code);
 set(mutants[id]);run();ctx.cleanup();job.finish(success);
 assert.equal(saved.passed,false);
}
console.log('8 个旧版误判全部拦截，68 个输入、输出类型、精度、代码撤销、旧进度复测与凭据校验通过。');
