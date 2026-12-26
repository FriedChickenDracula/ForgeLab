import fs from 'node:fs';
import vm from 'node:vm';
import {execFileSync} from 'node:child_process';
import assert from 'node:assert/strict';
const ctx=vm.createContext({window:{}});
for(const f of ['topics','repair','records','ai','ai-lessons',...['adc','pi','can','mes','ik','modbus'].map(n=>'topic-'+n)])vm.runInContext(fs.readFileSync('dist/'+f+'.js','utf8'),ctx);
const state=ctx.emptyProgress();
for(const t of ctx.topicList()){
 const id=t.id,c=ctx.repairCase(id);
 assert(t.lessons[c.unit]);assert.equal(c.checks.length,4);
 const tests=ctx.repairTests(id);
 const run=src=>execFileSync(process.env.FORGELAB_PYTHON || 'python3',['-c',src+tests],{encoding:'utf8',timeout:4000}).trim().split('\n');
 const draft=run(c.starter),answer=run(c.solution);
 assert.equal(draft.length,4);assert(draft.some(s=>s.includes(' FAIL ')));
 assert.equal(answer.length,4);assert(answer.every((s,i)=>s.startsWith('FG'+i+' OK ')));
 state.repairs[id]={code:c.solution,passed:true};state.last='fix/'+id;
 const restored=ctx.parseBackup(JSON.stringify({application:'ForgeLab',data:state,version:4}));
 assert.equal(restored.repairs[id].code,c.solution);assert.equal(restored.last,state.last);
 console.log(id,draft.filter(s=>s.includes(' FAIL ')).length+' issues found; solution 4/4');
}
