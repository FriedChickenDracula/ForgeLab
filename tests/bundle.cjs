'use strict';
const assert=require('node:assert/strict');
const path=require('node:path');
const fs=require('node:fs');
const os=require('node:os');
const {spawnSync}=require('node:child_process');
const vm=require('node:vm');

const root=path.join(__dirname,'..','dist');
const read=file=>fs.readFileSync(path.join(root,file),'utf8');
const ctx=vm.createContext({TextEncoder,TextDecoder});
ctx.window=ctx;
for(const [,name] of read('index.html').matchAll(/<script defer src="([^"]+)"/g)){
 const js=read(name);
 vm.runInContext(name==='app.js'?js.split('const ids=Object.keys(routes)')[0]:js,ctx,{filename:name});
}
const {snapshot,build,zip}=ctx.ProjectBundle;
const additions=['custom-tests.json','ENGINEERING.md','run.log','reflection.txt'];
const custom={
 embedded:[['95','120'],['0','-1000']],
 industrial:[['0','1','80'],['1','0','']],
 robot:[['12.3','31.07'],['90','-90']],
 iot:[['+/lamp','lab/lamp'],['a/#',`a/'"print(12)`]]
};
const python=process.env.FORGELAB_PYTHON||'python3';
function run(files,expect,verifyExtra=false){
 const out=fs.mkdtempSync(path.join(os.tmpdir(),'forge-'));
 try{
  const invoke=args=>{
   const r=spawnSync(python,['-X','utf8',...args],{cwd:out,encoding:'utf8',timeout:8000});
   if(r.error)throw r.error;
   return r;
  };
  const data=zip(files);
  assert.deepEqual(data,zip(files));
  fs.writeFileSync(path.join(out,'project.zip'),data);
  const opened=invoke(['-c',`import zipfile
with zipfile.ZipFile("project.zip") as z:
    assert z.testzip() is None
    assert all("/" not in f and "\\\\" not in f for f in z.namelist())
    z.extractall()
`]);
  assert.equal(opened.status,0,opened.stderr);
  for(const [key,source] of Object.entries(files))assert.equal(fs.readFileSync(path.join(out,key),'utf8'),source);
  const checked=invoke(['verify.py']);
  assert.equal(checked.status,expect,checked.stdout+checked.stderr);
  if(verifyExtra)assert.equal(checked.stdout.match(/^自测 /gm)?.length,2);
  return checked.stdout;
 }finally{fs.rmSync(out,{recursive:true,force:true})}
}

assert.throws(()=>zip({'../evil.py':'print(42)'}));
assert.throws(()=>zip({}));
assert.throws(()=>snapshot('__proto__'));
let passed=0;
for(const [id,cases] of Object.entries(custom)){
 const state=ctx.state=ctx.emptyProgress();
 const {starter,solution,names}=ctx.projectSource(id);
 const p=ctx.projects[id];
 const blank=build(snapshot(id),additions);
 assert.equal(Object.keys(blank).length,6);
 assert.equal(blank[p.filename],starter);
 assert.ok(!JSON.stringify(blank).includes(solution));
 const out=run(blank,1);
 assert.ok(out.includes('待完成 '));
 assert.ok(!out.includes('通过 '));
 const code=solution+'\n# 五分钟改动 🧭\n';
 const output=['private-log',p.contract.stamp,...names.map(n=>'通过 '+n),''].join('\n');
 state.ide[id]={code,run:{code,output}};
 state.bench[id]={cases:[...cases,cases[0],['wrong']]};
 state.docs[id]={change:'private-doc',history:[],evidence:'private-evidence'};
 state.portfolios[id]={by:'NOT_SHARED_NAME',finding:'NOT_SHARED_ROUTE',project:{proof:'private-reflection'}};
 state.lessonNotes[id+'/0']='NOT_SHARED_NOTE';
 state.notes[id]='NOT_SHARED_NOTE';
 const s=snapshot(id),minimal=build(s);
 assert.equal(Object.keys(minimal).length,6);
 assert.equal(minimal[p.filename],code);
 assert.ok(!JSON.stringify(minimal).match(/NOT_SHARED|private-/));
 const summary=JSON.parse(minimal['results.json']);
 assert.equal(summary.cases.length,names.length);
 assert.ok(summary.cases.every(x=>x.passed===true));
 const full=build(s,additions);
 assert.ok(!JSON.stringify(full).includes('NOT_SHARED'));
 assert.ok(full['ENGINEERING.md'].includes('private-evidence'));
 assert.ok(full['reflection.txt'].includes('private-reflection'));
 assert.ok(full['run.log'].includes('private-log'));
 assert.equal(JSON.parse(full['custom-tests.json']).length,2);
 const text=run(full,0,true);
 assert.equal(text.match(/^通过 /gm)?.length,names.length);
 passed+=names.length;
 assert.ok(run(minimal,0).includes(p.contract.stamp));
 const changed=JSON.parse(full['custom-tests.json']);
 changed[0].expected=({robot:[0,0],industrial:[false,0],iot:false,embedded:0})[id];
 assert.ok(run({...full,'custom-tests.json':JSON.stringify(changed)},1,true).includes('自测 1 待完成'));
 state.ide[id].code+='# modified\n';
 const stale=build(snapshot(id),additions);
 assert.ok(!stale['run.log']);
 assert.ok(JSON.parse(stale['results.json']).cases.every(x=>x.passed===null));
 assert.ok(stale['README.md'].includes('需重新运行'));
 assert.equal(build(s)[p.filename],code);
}
console.log(`Four deterministic ZIP archives, ${passed} fixed + 8 custom checks, four rejected incomplete projects, four unexpected results and private-field exclusion verified.`);
