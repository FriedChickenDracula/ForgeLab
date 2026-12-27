import fs from 'node:fs';
import assert from 'node:assert/strict';
import vm from 'node:vm';
import {execFileSync} from 'node:child_process';

const ctx=vm.createContext({window:{},TextEncoder,state:{bench:{},ide:{}}});
for(const name of ['projects','labs','field','studio','bench']){
 const src=fs.readFileSync(`dist/${name}.js`,'utf8');
 new vm.Script(src,{filename:name}).runInContext(ctx);
}
Object.assign(ctx,ctx.window);
const b=vm.runInContext('forgeBench',ctx);
const data={
 embedded:[['100','1000'],['0','-1000'],['0','0'],['０','－５'],['55','35'],['85','3']],
 industrial:[['0','0',''],['1','0','500'],['1','1','-100'],['0','0','80'],['1','0','75'],['1','1','75.01']],
 robot:[['-360','360'],['0.5','325.9'],['23','88'],['179.9','-0.1'],['1.5','2.7'],['0','0.003']],
 iot:[['a/+','a/'],['$SYS/#','$SYS/count'],['','test'],['a/"\\+','a/b'],['");print(6);#','a'],['#',"a'b"]]
};
function execute(id,code,rows){
 const harness=b.harness(id,rows);
 const output=execFileSync(process.env.FORGELAB_PYTHON || 'python3',['-c',code+'\n'+harness],{encoding:'utf8',timeout:3000});
 const results=b.read(rows,{output});
 return results.map((x,i)=>b.measure(id,rows[i],x));
}
for(const [id,s] of Object.entries(b.specs)){
 const rows=[...s.presets.map(r=>r.slice(1)),...data[id]];
 const part=ctx.projectSource(id);
 const runs=execute(id,part.solution,rows);
 assert.ok(runs.every(r=>r.pass));
 assert.ok(execute(id,part.starter,rows).some(r=>!r.pass));
 assert.equal(execute(id,`def ${s.fn}(*a): raise ValueError("错误")`,[rows[0]])[0].error,'ValueError: 错误');
 assert.ok(execute(id,`def ${s.fn}(*a): return "NaN"`,[rows[0]])[0].error);
 for(const f of rows){const p=b.parse(id,f);assert.ok(p.call&&s.describe(p.args))}
 const restored=ctx.benchDraft(id,{fields:rows[0],cases:rows,runs});
 ctx.state.bench[id]=restored;
 assert.equal(restored.runs.length,restored.cases.length);
 assert.ok(ctx.benchReport(id).includes('通过'));
 assert.equal(ctx.benchDraft(id,{cases:[{},[],null],'runs':[undefined,null,{}]}).runs.length,0);
 console.log(id,rows.length,'passed vs reference, starter failures and exception reporting checked');
}
for(const [id,f] of [['industrial',['1','2','81']],['iot',['#','bad/+/topic']],['iot',['a','']],['embedded',['10','11.5']],['embedded',['x','8']],['robot',['3.12','-361']],['robot',['','']],['industrial',['1','0','1e300']]]){
 assert.ok(b.parse(id,f).error);
 assert.throws(()=>b.harness(id,[f]));
}
assert.equal(ctx.benchDraft('__proto__',{}),null);
assert.throws(()=>b.harness('bad',[['1']]));
assert.throws(()=>b.read([[1]],{output:'partial'}));
assert.equal(b.measure('robot',['0','0'],{actual:[200.001,0]}).pass,false);
assert.equal(b.measure('industrial',['0','1','80'],{actual:[false,1],pass:true}).pass,false);
// 相邻输入在阈值的两侧，预览、Python 执行及导出必须能区分它们。
const edge=[
 [['0','1','79.999999999'],'update(False, 1, 79.999999999)',[false,0]],
 [['0','1','80'],'update(False, 1, 80)',[true,0]],
 [['1','1','75.000000001'],'update(True, 1, 75.000000001)',[true,0]],
 [['1','1','７５'],'update(True, 1, 75)',[false,0]]
];
const edgeRows=edge.map(row=>row[0]);
const edgeRuns=execute('industrial',ctx.projectSource('industrial').solution,edgeRows);
ctx.state.bench.industrial=b.draft('industrial',{cases:edgeRows,runs:edgeRuns,fields:edgeRows[0]});
for(const [i,[fields,call,expected]] of edge.entries()){
 const result=b.parse('industrial',fields);
 assert.equal(result.call,call);
 assert.deepEqual([...result.expected],expected);
 assert.deepEqual([...edgeRuns[i].actual],expected);
 assert.equal(edgeRuns[i].pass,true);
 assert.ok(ctx.benchReport('industrial').includes(call));
}
assert.equal(b.parse('robot',['0','0.000000001']).call,'tip(0, 1e-9)');
assert.equal(b.format(b.parse('robot',['90','-90']).expected),'(80, 120)');
assert.equal(b.parse('iot',['a/+','a/u0']).expected,true);
assert.ok(b.parse('iot',['#','a/\x00']).error);
assert.equal(b.measure('robot',['0','0'],{actual:[200,1e-6]}).pass,false);
assert.equal(b.measure('robot',['0','0'],{actual:[200,9.999e-7]}).pass,true);
console.log('Bench validation, restore, tolerance and invalid output OK.');

