'use strict';
// node tests/process-labs.cjs
// 控制器与 SQL 都走页面事件；SQL 使用站内 Worker 脚本和 SQLite WASM。
const fs=require('node:fs'),vm=require('node:vm'),assert=require('node:assert/strict');
const {execFileSync}=require('node:child_process');
global.window={};
global.escapeText=String;
global.codeBlock=String;
let csv,file;
global.csvFile=(name,columns,rows)=>{csv={name,columns,rows}};
global.download=(name,content)=>{file={name,content}};
class Element{
 constructor(){
  this.items=new Map();this.children=[];
  this.classList={toggle:(k,v)=>this[k]=v};
 }
 querySelector(s){
  if(!this.items.has(s))this.items.set(s,new Element());
  return this.items.get(s);
 }
 querySelectorAll(s){return Array.from({length:s==='[data-pickpi]'?2:3},(_,i)=>this.querySelector(s+i))}
 setAttribute(k,v){this[k]=v}
 append(v){this.children.push(v)}
}
global.document={createElement:()=>new Element()};
require('../dist/topic-pi.js');require('../dist/topic-mes.js');
const pi=window.topicPI,mes=window.topicMES;
const clone=x=>JSON.parse(JSON.stringify(x));

function testPI(){
 let n=0;
 for(const guard of [false,true])for(let kp=0;kp<=60;kp++)for(let ki=0;ki<=20;ki++){
  const p={kp:kp/10,ki:ki/20,guard},r=pi.simulate(p);
  pi.challenges.forEach((test,i)=>{
   const issues=pi.issues(i,p,r);
   assert.equal(issues.length===0,test[3](r,p));
   for(const {at} of issues){
    if(at==null){assert.ok(i===1&&!p.guard);continue}
    const row=r.out[at];
    assert.ok(row);
    assert.ok(Math.abs(row.err)>(i?1:.2));
   }
   n++;
  });
 }
 const first={kp:1,ki:.1,guard:false},second={kp:4.7,ki:.95,guard:true};
 const root=new Element(),q=s=>root.querySelector(s);
 const pick=i=>root.querySelectorAll('[data-pickpi]')[i].onclick();
 const set=p=>{
  q('#piP').value=p.kp;q('#piI').value=p.ki;q('#piGuard').checked=p.guard;q('#piP').oninput();
 };
 const check=()=>q('#piTest').onclick();
 let saved;
 pi.mount(root,null,d=>saved=clone(d));
 assert.equal(q('#piDelta').hidden,true);
 pick(1);set(second);check();
 assert.equal(saved.done,false);
 assert.deepEqual(saved.best,[null,second]);
 pick(0);set(first);check();
 assert.equal(saved.done,true);assert.equal(pi.currentPass(saved),true);
 assert.match(q('#piMsg').textContent,/消除静差.*Kp = 1，Ki = 0.1/);
 assert.doesNotMatch(q('#piMsg').textContent,/应对扰动|4\.7/);
 assert.match(saved.summary,/消除静差.*Kp = 1.*应对扰动.*Kp = 4\.7/);
 const restored=pi.clean({...saved,summary:'旧版只写了第二关'});
 assert.deepEqual(restored,saved);
 assert.equal(pi.restorePass(restored),saved.summary);
 for(const bad of [{...first,kp:'1'},{...first,ki:.1001},{kp:1,ki:.1},{},null]){
  const damaged=pi.clean({best:[bad,second],done:true});
  assert.equal(damaged.done,false);
  assert.equal(pi.restorePass(damaged),'');
 }
 q('#piPin').onclick();q('#piReset').onclick();check();
 assert.equal(saved.done,true);assert.equal(pi.currentPass(saved),false);
 assert.equal(q('#piDelta').hidden,false);
 assert.match(q('#piDelta').innerHTML,/本次未稳定.*本次未恢复/);
 assert.match(q('#piValues').textContent,/温度较基准/);
 assert.match(q('#piMsg').textContent,/89 秒/);
 q('#piLocate').onclick();assert.equal(q('#piTime').value,89);
 q('#piCsv').onclick();
 assert.equal(csv.rows.length,151);
 assert.ok(csv.rows.every(r=>r.length===csv.columns.length&&r[13]==='当前试调'&&r[15]===.1));
 q('#piRecordCsv').onclick();
 assert.equal(csv.rows.length,302);
 for(const [i,p] of [first,second].entries()){
  const reference=pi.simulate(p);
  for(let t=0;t<=150;t++){
   const row=csv.rows[t+i*151];
   assert.deepEqual(row.slice(9,14),[pi.challenges[i][0],p.kp,p.ki,Number(p.guard),'已验收']);
   assert.equal(row[1],reference.out[t].T);
   assert.equal(row.length,csv.columns.length);
  }
 }
 q('#piRecall1').onclick();assert.equal(pi.currentPass(saved),true);
 assert.equal(saved.idx,1);check();assert.match(q('#piMsg').textContent,/应对扰动/);
 q('#piRemove').onclick();assert.equal(q('#piDelta').hidden,true);
 q('#piCompare0').onclick();
 assert.equal(pi.currentPass(saved),true);assert.equal(saved.idx,1);
 assert.equal(saved.kp,second.kp);assert.deepEqual(saved.ref,first);
 assert.match(q('#piDelta').innerHTML,/\+0\.29 °C.*-0\.030 °C.*-33 s.*-35 s/);
 q('#piTime').oninput({target:{value:'0'}});
 assert.match(q('#piValues').textContent,/温度较基准 0\.00 °C/);
 assert.doesNotMatch(q('#piValues').textContent,/-0\.00/);
 q('#piCsv').onclick();
 assert.ok(csv.rows.every(row=>row[8]===pi.simulate(first).out[row[0]].T));
 q('#piCompare1').onclick();
 assert.match(q('#piDelta').innerHTML,/0\.00 °C.*0\.000 °C.*0 s.*0 s/);
 assert.doesNotMatch(q('#piDelta').innerHTML,/[-+]/);
 // 从页面的下载按钮取得脚本，包含不同基准、零增益、饱和、刚到上界和负载跃变。
 const samples=[[0,0,0],[1,0,0],[1,.1,0],[2,.2,0],[2,.2,1],[4.7,.95,1],[6,1,0],[6,1,1]];
 for(const [i,[kp,ki,guard]] of samples.entries()){
  if(i%3===0)q('#piRemove').onclick();else q('#piPin').onclick();
  pick(i%2);set({kp,ki,guard:!!guard});
  q('#piCsv').onclick();q('#piReplay').onclick();
  assert.equal(file.name,'pi_replay.py');
  const [head,...records]=execFileSync(process.env.FORGELAB_PYTHON || 'python3',['-I','-c',file.content],{
   encoding:'utf8',timeout:4000
  }).trimEnd().split(/\r?\n/).map(line=>line.split(','));
  assert.deepEqual(head,csv.columns);
  assert.equal(records.length,151);
  records.forEach((row,t)=>{
   assert.equal(row.length,head.length);
   row.forEach((v,j)=>{
    const expected=csv.rows[t][j];
    if(j===13)assert.equal(v,'Python 复核');
    else if(typeof expected==='number'){
     assert.notEqual(v,'');assert.ok(Math.abs(Number(v)-expected)<1e-10);
    }else assert.equal(v,expected);
   });
  });
 }
 console.log('PI · '+n+' 项验收与定位一致，两关反序、参数载入、损坏记录、302 行曲线与 '+(samples.length*151)+' 行 Python 回放通过。');
}

async function testMES(){
 const SQL=await require('../dist/runtime/sql-wasm.js')();
 const workerScript=new vm.Script(fs.readFileSync('dist/runtime/mes-worker.js','utf8'),{filename:'mes-worker.js'});
 let worker,saved;
 global.Worker=class Worker{
  constructor(url){assert.equal(url,'runtime/mes-worker.js');worker=this}
  terminate(){this.stopped=true}
  postMessage(data){
   this.request=clone(data);
   const scope=vm.createContext({
    self:{},importScripts(){},initSqlJs:()=>Promise.resolve(SQL),
    postMessage:message=>this.response=clone(message)
   });
   workerScript.runInContext(scope);
   this.ready=scope.self.onmessage({data:this.request});
  }
  async deliver(){
   await this.ready;
   this.onmessage({data:this.response});
   return this.response.res;
  }
 };
 const root=new Element(),q=s=>root.querySelector(s);
 const click=dataset=>root.onclick({target:{closest:()=>({dataset})}});
 const set=text=>{const box=q('#mesQuery');box.value=text;box.oninput()};
 const action=actmes=>click({actmes});
 const run=async text=>{set(text);action('run');return worker.deliver()};
 const task=i=>click({task:String(i)});
 const ref=mes.tasks.map(t=>t[4]),all=[true,true,true];
 const countSql='SELECT l.lot,(SELECT COUNT(*) FROM checks c WHERE c.lot=l.lot) FROM lots l';
 const short=`WITH affected AS (
  SELECT child FROM edges WHERE parent='R7'
  UNION SELECT b.child FROM edges a JOIN edges b ON a.child=b.parent WHERE a.parent='R7'
  UNION SELECT c.child FROM edges a JOIN edges b ON a.child=b.parent JOIN edges c ON b.child=c.parent WHERE a.parent='R7'
 ) SELECT l.lot,l.line FROM lots l JOIN affected a ON l.lot=a.child`;
 const damaged=mes.clean({queries:['',' ','\n'],solved:all});
 assert.equal(damaged.done,false);assert.equal(mes.restorePass(damaged),'');
 const legacy={queries:[countSql,ref[1],short],solved:all,n:2};
 const cleanup=mes.mount(root,legacy,d=>saved=clone(d));
 assert.deepEqual(saved.solved,[false,true,false]);
 assert.deepEqual(saved.needsRetest,[true,false,true]);
 assert.equal(saved.done,false);
 assert.equal(q('#mesQuery').value,short);
 // 走两条公开支路，不展示全量答案；切到 B 后归回根节点。
 const go=nextlot=>click({nextlot});
 assert.equal(q('#mesTrace').hidden,false);
 assert.match(q('#mesBranches').innerHTML,/前往 A.*前往 B/);
 assert.doesNotMatch(q('#mesBranches').innerHTML,/前往 [CD]|T1/);
 go('D');assert.doesNotMatch(q('#mesPath').innerHTML,/→/);
 go('A');go('C');
 assert.match(q('#mesPath').innerHTML,/R7 → A → C.*多条投料/);
 go('D');assert.match(q('#mesPath').innerHTML,/终点/);
 assert.equal(q('#mesBranches').innerHTML,'');
 action('back');assert.match(q('#mesPath').innerHTML,/已走 2 跳/);
 action('restart');go('B');go('C');
 assert.match(q('#mesPath').innerHTML,/R7 → B → C/);
 action('toggle');
 assert.match(q('#mesPath').innerHTML,/样本 B · 已走 0 跳/);
 assert.match(q('#mesBranches').innerHTML,/前往 M/);
 assert.doesNotMatch(q('#mesBranches').innerHTML,/前往 [AB]/);
 click({tbl:'lots'});assert.equal(q('#mesTrace').hidden,true);
 click({tbl:'edges'});action('toggle');
 assert.equal(saved.solved[2],false);
 const shortResult=await run(short);
 assert.equal(shortResult.length,4);
 for(const i of [0,1])assert.equal(mes.grade(shortResult[i].values,mes.seeds[i],2),'');
 assert.equal(saved.solved[2],false);
 assert.match(q('#mesFeedback').textContent,/长链.*固定/);
 assert.doesNotMatch(q('#mesFeedback').textContent,/T[1-6]|W[1-9]|SELECT/);
 const sorted=rows=>[...rows].sort(([a],[b])=>a.localeCompare(b));
 const deep=[['T1','W1'],['T2','W1'],['T3','W3'],['T4','W2'],['T5','W3'],['T6','W3'],['X1','W2']];
 const genealogy=await run(ref[2]);
 assert.deepEqual(sorted(genealogy[2].values),deep);
 assert.deepEqual(genealogy[3].values,[]);
 assert.equal(saved.solved[2],true);
 assert.equal(saved.done,false);
 action('toggle');action('csv');
 assert.deepEqual(csv.rows,genealogy[1].values);
 action('replay');
 const db=new SQL.Database();
 try{assert.deepEqual(db.exec(file.content).at(-1).values,genealogy[1].values)}
 finally{db.close()}
 task(1);
 await run(mes.tasks[1][2]);
 const labels=selector=>q(selector).innerHTML.match(/data-flagged/g)?.length||0;
 assert.match(q('#mesFeedback').textContent,/批次 A 重复 2 次/);
 assert.equal(labels('#mesData'),2);assert.equal(labels('#mesResult'),2);
 action('toggle');
 assert.match(q('#mesResult').innerHTML,/缺少批次 K/);
 assert.match(q('#mesData').innerHTML,/没有批次 K/);
 click({tbl:'lots'});
 assert.equal(labels('#mesData'),1);assert.equal(labels('#mesResult'),0);
 set('SELECT 1');
 assert.equal(labels('#mesData'),0);assert.equal(q('#mesResult').innerHTML,'');
 const weighted=ref[1].replace('minute DESC, test_id DESC','minute * 100 + test_id DESC');
 const wrongOrder=await run(weighted);
 for(const i of [0,1])assert.equal(mes.grade(wrongOrder[i].values,mes.seeds[i],1),'');
 assert.equal(saved.solved[1],false);
 assert.equal(labels('#mesData'),0);assert.equal(labels('#mesResult'),0);
 const latest=await run(ref[1]);
 assert.deepEqual(sorted(latest[2].values),['T1','T2','T3','T4','T5','T6','X1','X2','Z0'].map(lot=>
  [lot,({T2:'PASS',T3:'FAIL',T5:'PASS'})[lot]||'PENDING']));
 assert.deepEqual(sorted(latest[3].values),['F3','F4','S2'].map(lot=>[lot,'PENDING']));
 task(0);
 await run(mes.tasks[0][2]);
 assert.match(q('#mesFeedback').textContent,/缺少批次 B/);
 assert.equal(labels('#mesData'),1);assert.equal(labels('#mesResult'),0);
 const empty=await run(countSql+' WHERE EXISTS (SELECT 1 FROM checks)');
 assert.equal(empty[3].values.length,0);assert.equal(saved.solved[0],false);
 assert.match(q('#mesFeedback').textContent,/空表/);
 const counts=await run(countSql);
 assert.deepEqual(sorted(counts[2].values),['T1','T2','T3','T4','T5','T6','X1','X2','Z0'].map(lot=>
  [lot,({T2:4,T3:3,T5:2})[lot]||0]));
 assert.equal(saved.done,true);
 const valid=clone(saved);
 assert.deepEqual(mes.clean(valid),valid);assert.equal(mes.currentPass(valid),true);
 assert.ok(valid.proofs.every(p=>p.samples.length===2));
 assert.doesNotMatch(JSON.stringify(valid.proofs),/"T[1-6]"|"W[1-9]"|"F[34]"/);
 // 从记录重开只读上次公开结果，不自动运行文件中的 SQL。
 const cachedRoot=new Element(),lastWorker=worker;
 const closeCached=mes.mount(cachedRoot,clone(valid),()=>{});
 assert.equal(worker,lastWorker);
 assert.match(cachedRoot.querySelector('#mesResult').innerHTML,/上次验收结果 · 样本 A/);
 cachedRoot.onclick({target:{closest:()=>({dataset:{actmes:'toggle'}})}});
 cachedRoot.onclick({target:{closest:()=>({dataset:{actmes:'csv'}})}});
 assert.deepEqual(csv.rows,counts[1].values);
 closeCached();
 for(const breakRecord of [
  p=>p.samples[0].values[0][1]=9999,p=>p.samples.pop(),p=>delete p.samples,
  p=>p.samples[1].columns[0]=null,p=>p.task=1,p=>p.counts='5/4'
 ]){
  const damaged=clone(valid);breakRecord(damaged.proofs[0]);
  const restored=mes.clean(damaged);
  assert.equal(restored.done,false);assert.equal(restored.needsRetest[0],true);
  assert.equal(restored.queries[0],countSql);
  assert.equal(mes.restorePass(restored),'');
 }
 set('');
 const prevWorker=worker;
 action('run');assert.equal(worker,prevWorker);
 assert.equal(saved.done,false);assert.equal(mes.currentPass(saved),false);
 assert.equal(mes.restorePass(saved),valid.summary);
 assert.equal(q('[data-actmes=csv]').disabled,true);
 action('recall');assert.equal(q('#mesQuery').value,countSql);
 await run(countSql);
 assert.equal(saved.done,true);
 // 旧 Worker 的迟到结果不能覆盖新草稿，即使它返回通过的完整答案。
 action('run');
 const late=worker;
 set('SELECT 1');
 await late.deliver();assert.ok(late.stopped);
 assert.equal(saved.queries[0],'SELECT 1');assert.equal(saved.done,false);
 action('run');worker.onmessage({data:{res:counts.slice(0,2)}});
 assert.match(q('#mesFeedback').textContent,/未收到/);assert.equal(saved.done,false);
 await run('SELECT unknown_column FROM lots');
 assert.match(q('#mesFeedback').textContent,/请检查 SQL/);assert.equal(saved.done,false);
 cleanup();assert.equal(root.onclick,null);
 console.log('MES · SQLite Worker 四组数据，长链、空表、补录、反例定位、导出重放、结果恢复和旧请求隔离通过。');
}
testPI();
testMES().catch(error=>{console.error(error);process.exitCode=1});
