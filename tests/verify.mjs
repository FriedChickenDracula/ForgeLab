import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';
import {execFileSync} from 'node:child_process';

const files = fs.readdirSync('dist').filter(f=>f.endsWith('.js'));
const html=fs.readFileSync('dist/index.html','utf8');
const ctx=vm.createContext({window:{},TextEncoder});
for(const file of files){
 const script=new vm.Script(fs.readFileSync('dist/'+file,'utf8'),{filename:file});
 assert.ok(html.includes('src="'+file+'"'));
 if(file!=='app.js')script.runInContext(ctx);
}
for (const m of html.matchAll(/(href|src)="([^"#][^"]*)"/g)){
 if(m[1]==='href'&&m[2]==='https://github.com/FriedChickenDracula/ForgeLab'){
   assert.ok(html.includes('href="'+m[2]+'" target="_blank" rel="noopener noreferrer"'));
 }else assert.ok(fs.existsSync('dist/'+m[2]),m[2]);
}
const {courses,projects}=ctx.window;
const reviews=vm.runInContext('reviews',ctx);
assert.equal(Object.keys(courses).length,4);
for(const [key,lessons] of Object.entries(courses)) {
 assert.equal(lessons.length,4);
 for(const c of lessons){
  assert.ok(c.quiz.options[c.quiz.answer]);
  assert.ok(c.source.url.startsWith('https://'));
  assert.ok(c.sections.length>=2 && c.quiz.explain);
 }
 const p=projects[key];assert.equal(p.steps.length,4);
 for(const [type,src] of Object.entries({starter:p.starter,solution:p.solution})){
  const out=execFileSync(process.env.FORGELAB_PYTHON || 'python3',['-c',src],{encoding:'utf8',timeout:4000});
  console.log(key,type,out.trim().split('\n').slice(-1)[0]);
 }
 const r=reviews[key];
 const scores=r.lines.map((line,k)=>r.cases.filter(([args,want])=>r.run(k,args)===want).length);
 assert.equal(scores.filter(n=>n===5).length,1);
 assert.equal(r.cases.slice(0,3).filter(([args,want])=>r.run(0,args)!==want).length,1);
 // Compare the browser's models against each Python option, including bad fixes.
 const check = r.lines.map((line,k)=>{
  const fn=r.head.match(/def (\w+)/)[1];
  const py=r.head+'\n    '+line+'\nimport json\nprint(json.dumps(['+fn+'(*a) for a in json.loads(input())]))';
  const values=JSON.parse(execFileSync(process.env.FORGELAB_PYTHON || 'python3',['-c',py],{input:JSON.stringify(r.cases.map(([args])=>args)),encoding:'utf8',timeout:3000}));
  assert.equal(JSON.stringify(values),JSON.stringify(r.cases.map(([args])=>r.run(k,args))));
  return values.length;
 });
 console.log(key,'review cases cross-checked:',check.reduce((a,b)=>a+b));
}
const {mqttMatch,mqttValid,alarmModel}=ctx;
for (const f of ['#','a/#','+/b','+/+','a/+/b','/'])assert.ok(mqttValid(f));
for (const f of ['','a+','b#','a/#/c','a/##','\0'])assert.ok(!mqttValid(f));
for(const [f,topic,want] of [['a/#','a',true],['a/+','a/',true],['a/+','a',false],['#','$SYS/test',false],['$SYS/#','$SYS/test',true],['+/b','a/b',true],['a/#','A/b',false],['factory/+/+/temp','factory/line1/motor1/temp/raw',false]]){
 assert.equal(mqttMatch(f,topic),want);
}
assert.equal(JSON.stringify(alarmModel([79,80,79,78,76,75],80,75).states),'[false,true,true,true,true,false]');
console.log('ForgeLab verified');

// V2 validates both downloadable modules and the exact split used in the IDE.
const trackIds=Object.keys(projects);
Object.assign(ctx,ctx.window,{ids:trackIds,state:ctx.emptyProgress()});
const tips=vm.runInContext('studioTips',ctx);
let count=0;
for(const id of trackIds){
 const part=ctx.projectSource(id);
 assert.equal(tips[id].length,part.names.length);
 assert.ok(part.harness.startsWith('def main():'));
 for(const [fn] of tips[id])assert.ok(part.starter.includes('def '+fn+'('));
 count+=part.names.length;
 for(const variant of ['starter','solution']){
  const code=part[variant],output=execFileSync(process.env.FORGELAB_PYTHON || 'python3',['-c',code+'\n\n'+part.harness],{encoding:'utf8',timeout:4000});
  const flags=ctx.parseOutput(id,output);
  assert.ok(flags.every(v=>typeof v==='boolean'));
  ctx.state.ide[id]={code,run:{code,output,error:''}};
  const res=ctx.studioRecord(id);
  assert.equal(res.all,variant==='solution');
  assert.equal(res.passed,flags.filter(Boolean).length);
  console.log('Studio',id,variant,res.passed+'/'+res.count);
  ctx.state.ide[id].code+='\n# stale';
  assert.equal(ctx.studioRecord(id),null);
  ctx.state.ide[id].code=code;
 }
 for(let n=0;n<4;n++){
  for(let lvl=0;lvl<2;lvl++){
   const q=ctx.quizFor([id,n,lvl].join('/'));
   assert.ok(q.hint&&q.explain&&q.options[q.answer]&&new Set(q.options).size===q.options.length);
  }
 }
}
assert.equal(count,28);
assert.equal(ctx.termIndex().length,38);
assert.equal(new Set(ctx.termIndex().map(o=>o.name)).size,38);
assert.ok(ctx.termIndex().every(o=>o.meaning&&o.example));
assert.equal(vm.runInContext('updates.flatMap(row=>row[1]).length',ctx),20);
for(let a=0;a<4;a++)for(let b=0;b<4;b++)for(let c=0;c<4;c++)assert.ok(ctx.suggestions([a,b,c]).includes(trackIds[a]));
assert.equal(ctx.suggestions([2,2,3])[0],trackIds[2]);
for(const s of ['','1 2 3 4','78, 80, 88, 75','78,,80,75,77','77,78,79','80 '.repeat(61),'70,79,79,NaN'])assert.equal(ctx.parseTemps(s),null);
assert.equal(ctx.parseTemps('70.5，81.25\n  85, 74').join(','),'70.5,81.25,85,74');
assert.ok(ctx.traceTopic('a/#','a').at(-1).includes('0 层'));
assert.ok(ctx.traceTopic('#','$SYS/status')[0].includes('系统'));
const qid='robot/0/0';
ctx.markAnswer(qid,false);assert.ok(ctx.state.missed[qid]);
ctx.markAnswer(qid,true);assert.equal(ctx.state.missed[qid],undefined);
assert.ok(ctx.state.done['robot/0']);assert.equal(ctx.state.attempts[qid].join(','),'2,1');
ctx.markAnswer('iot/1/1',true);assert.ok(ctx.state.advanced['iot/1']);
const migrated=ctx.sanitizeState({saved:['embedded','unknown'],done:{'robot/1':true},last:'lesson/embedded/3',labs:{industrial:'已完成'}});
assert.equal(migrated.saved.join(','),'embedded');
assert.ok(migrated.done['robot/1']&&migrated.last==='lesson/embedded/3'&&migrated.labs.industrial);
ctx.state.drafts.robot={poses:[[35,-80],[70,-80]],teach:true,interval:2000};
ctx.state.drafts.industrial={series:[77,78.8,81,79],hi:81,lo:76,t:1};
ctx.state.casework={values:[1,2,1,2],done:true,summary:'通过'};
const pack=data=>JSON.stringify({application:'ForgeLab',version:2,data});
ctx.state=ctx.parseBackup(pack(ctx.state));
assert.ok(ctx.state.casework.done&&ctx.state.drafts.robot.teach);
assert.equal(ctx.state.drafts.robot.poses[1][0],70);
assert.equal(ctx.state.drafts.industrial.series[1],78.8);
for(const id of trackIds)assert.ok(ctx.studioRecord(id).all);
assert.equal(ctx.sanitizeState({last:'javascript:void(0)'}).last,'');
for(const input of [pack({}),pack([]),'{"version":2}','not JSON',pack({...ctx.state,notes:{robot:'a'.repeat(20001)}})])assert.throws(()=>ctx.parseBackup(input));
console.log('V2 OK: 28 tests, 32 questions, 38 terms, 64 assessments, migration, drafts and restore.');

// V3 integrates project, fieldwork, log input and portable reporting.
Object.assign(ctx,{TextDecoder,checked:id=>ctx.state.checks[id]?.length||0});
vm.runInContext(fs.readFileSync('dist/app.js','utf8').split('const ids=Object.keys(routes)')[0],ctx);
assert.equal(vm.runInContext('latestChanges().flatMap(g=>g[1]).length',ctx),20);
for(const id of trackIds){
 const steps=ctx.itinerary(id);
 assert.equal(steps.length,9);assert.ok(steps[5].loc==='ticket/'+id);
 ctx.state.portfolios[id]={finding:'</p><script>alert(1)</script>',by:'<a>me',proof:'复盘',next:'检查',exported:true};
 ctx.state.finished[id]='已完成模拟工单';
 const out=ctx.portablePage(id,{output:true,code:true});
 assert.ok(out.includes('测试通过')&&out.includes('已完成模拟工单')&&out.includes('def main()'));
 assert.ok(out.includes('&lt;script&gt;')&&!out.includes('<script')&&!out.includes('<a>me'));
 assert.ok(!ctx.portablePage(id,{}).includes('def main()'));
 ctx.state.portfolios[id].project={finding:'仅编程项目'};
 const codeOnly=ctx.portablePage(id,{project:true});
 assert.ok(!codeOnly.includes('已完成模拟工单')&&!codeOnly.includes('&lt;script&gt;')&&codeOnly.includes('仅编程项目'));
 assert.ok(!ctx.portablePage(id,{}).includes('仅编程项目'));
}
ctx.state.session={batch:['industrial/3/0','iot/0/0'],index:0,direction:'iot',kind:'basic',answered:{},solved:[]};
ctx.noteSession('industrial/3/0',false);ctx.noteSession('industrial/3/0',true);
const restored=ctx.parseBackup(JSON.stringify({application:'ForgeLab',version:3,data:ctx.state}));
assert.equal(restored.session.answered['industrial/3/0'],false);
assert.equal(restored.session.solved[0],'industrial/3/0');
assert.equal(restored.portfolios.robot.project.finding,'仅编程项目');
assert.ok(restored.portfolios.iot.exported&&restored.finished.embedded);
assert.equal(ctx.sanitizeState({session:{batch:['invalid'],index:0}}).session,null);
assert.equal(Object.keys(ctx.sanitizeState({finished:{iot:{}},labs:{robot:123}}).finished).length,0);
const input=ctx.parseCapture(ctx.streamExample());
assert.equal(input.rows.length,30);assert.equal(input.gaps,0);assert.equal(input.problems.length,0);
assert.equal(ctx.captureTransfer(input).series.length,30);
assert.equal(ctx.parseCapture('时间_s,温度_C,状态\n0,82,ok\n1,80,ok').rows.length,2);
assert.equal(ctx.parseCapture('time_s,temp_c\n0,78\n1,79\n1,81\n3,ERR\n4,82\n5,83\n6,74').problems.map(e=>e.line).join(','),'4,5');
assert.equal(ctx.parseCapture('77.8\n78\n76\n74').assumed,true);
assert.equal(ctx.parseCapture('0,70\n1,71\n3,72\n4,73').gaps,1);
assert.equal(ctx.parseCapture('0\t78.5\r\n1\t79.2').rows[1].v,79.2);
for(const text of ['','36\n37\n38\n39','0,70\n1,71\n3,72\n4,73','79\n80\n81.456\n82','10,80\n11,82\n12,81\n13,90','79\n\n80\n81','72\n'.repeat(601),'0,78\n1,\n2,80\n3,79\n4,72'])assert.ok(ctx.captureTransfer(ctx.parseCapture(text)).error);
const logged=[],fakeJob={stopped:false},chunks=['0,7','8.5\r\n1','0,82.','3\n11,84\n12,'];
const reader={async read(){return chunks.length?{value:new TextEncoder().encode(chunks.shift()),done:false}:{done:true}},async cancel(){logged.push('cancel')},releaseLock(){logged.push('unlock')}};
const port={async open({baudRate}){logged.push(baudRate)},readable:{getReader:()=>reader},async close(){logged.push('close')}};
await ctx.serialSession(port,9600,fakeJob,lines=>logged.push(...lines));
assert.equal(logged.join(':'),'9600:0,78.5:10,82.3:11,84:cancel:unlock:close');
logged.length=0;reader.read=async()=>{throw Error('unplugged')};
await assert.rejects(ctx.serialSession(port,115200,fakeJob,()=>{}),/unplugged/);
assert.equal(logged.join(':'),'115200:cancel:unlock:close');
console.log('V3 OK: plans, safe HTML reports, V3 backup, answer history, import validation, serial chunks and disconnect.');
