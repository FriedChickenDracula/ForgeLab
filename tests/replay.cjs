'use strict';
const fs=require('node:fs'),vm=require('node:vm'),assert=require('node:assert/strict');
const {execFileSync}=require('node:child_process');
const ctx=vm.createContext({TextEncoder,TextDecoder});
ctx.window=ctx;
for(const name of ['projects','labs','studio','field','bench','replay']){
 const js=fs.readFileSync('dist/'+name+'.js','utf8');
 vm.runInContext(js,ctx,{filename:name+'.js'});
}
const api=ctx.SceneRun;
const reject={
 embedded:['','20.5','20,,1','20, ,1','1001',',1','1,',Array(61).fill('1').join(',')],
 industrial:['? ,','80\n80 80','80\n\n80','80,,81','79.999','NaN','501'],
 robot:['180,151','0\n2','0.5 30','1,2,3','0,90\n'.repeat(13)],
 iot:['a/+','a#\nx','a/#\na/+','a/#\n','工厂/#\na/x','a/#\na\n\nb','+\n'+'a'.repeat(161)]
};
const lab={
 embedded:{d:35,f:500},
 industrial:{series:[73,76,80,80,75,75]},
 robot:{poses:[[-180,-150],[180,150],[-170,120]]},
 iot:{filter:'factory/+/+/temp',topic:'factory/line1/motor1/temp'}
};
const extra={
 embedded:['−2 1 99 1',Array.from({length:60},(_,i)=>i*15-100).join(' ')],
 industrial:['? None -2.00 0.99 80 80','80,80,75,75\n80,80,75,75'],
 robot:['0,60',Array.from({length:12},(_,i)=>i%2?'180 -150':'-180 150').join('\n')],
 iot:['#\nTEST/"/\\\\\nA/B\n$SYS\n$SYS/alarms','plant/#\nplant/A/temp\nplant/A/temp\nplant']
};
const badTypes={
 embedded:'def replay(req): return [(False,False)]',
 industrial:'def replay(x): return [(False,"A","触发")]',
 robot:'def inspect(pts): return [True]',
 iot:'def route(a,b): return {"看板":[False],"归档":[]}'
};
assert.throws(()=>api.parse('iot',''),/输入过滤器/);
assert.equal(api.parse('iot',' \n ').messages[0][1],' ');
const emptyTopic=api.labInput('iot',{filter:'factory/#',topic:''});
assert.throws(()=>api.parse('iot',emptyTopic),/第 2 行/);
assert.equal(api.parse('iot',' \n ').messages[0][1],' ');
const cases=[];
for(const [id,s] of Object.entries(api.scenarios)){
 for(const raw of reject[id])assert.throws(()=>api.parse(id,raw),{name:'Error'});
 const part=ctx.projectSource(id);
 const inputs=[...s.demos.map(x=>x[1]),api.labInput(id,lab[id]),...extra[id]];
 for(const text of inputs){
  const data=api.parse(id,text);
  cases.push({id,data,src:part.solution+api.harness(id,data)});
 }
 const data=api.parse(id,inputs[0]);
 cases.push({id,data,bad:true,src:part.starter+api.harness(id,data)});
 cases.push({id,data,err:true,src:badTypes[id]+api.harness(id,data)});
}
const program=`samples = ${JSON.stringify(cases.map(c=>c.src))}
for src in samples:
    try:
        exec(src,{})
    except TypeError as exc:
        print('__SCENE_V1__"type rejected"')
`;
function verify(output){
 const replies=output.split(/\r?\n/).filter(l=>l.startsWith('__SCENE_V1__'));
 assert.equal(replies.length,cases.length);
 let rows=0;
 for(const [i,{id,data,bad,err}] of cases.entries()){
  const actual=api.unpack({output:replies[i]});
  if(err){assert.equal(actual,'type rejected');continue}
  const result=api.judge(id,data,actual);
  assert.equal(result.ok,!bad,id+' '+JSON.stringify(data));
  if(!bad){
   assert.equal(result.count,result.rows.length);
   rows+=result.count;
  }
 }
 console.log(`Verified ${rows} rows in 24 scenarios, 4 incomplete programs and 4 return type errors.`);
}
verify(execFileSync(process.env.FORGELAB_PYTHON||'python3',['-X','utf8','-'],{input:program,encoding:'utf8'}));
const outOfOrder={
 industrial:['80 80\n80 80',[[1,'B','触发'],[1,'A','触发']]],
 embedded:['0',[[0,0],[0,0]]],
 robot:['0 60',[0,0]],
 iot:['#\na\nb',{看板:['m2','m1'],归档:[]}]
};
for(const [id,[raw,actual]] of Object.entries(outOfOrder))assert.equal(api.judge(id,api.parse(id,raw),actual).ok,false);
assert.throws(()=>api.unpack({output:'__SCENE_V1__['}));
assert.throws(()=>api.unpack({error:'异常',output:'__SCENE_V1__[]'}));
async function runtime(){
 const {loadPyodide}=require('../dist/runtime/pyodide.js');
 const indexURL=require('node:path').resolve('dist/runtime')+'/';
 const lines=[],py=await loadPyodide({indexURL,stdout:s=>lines.push(s)});
 py.runPython(program);
 verify(lines.join('\n'));
}
if(process.argv.includes('--runtime'))runtime().catch(e=>{console.error(e);process.exitCode=1});
