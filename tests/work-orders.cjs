'use strict';
// node tests/work-orders.cjs
// Use the bundled SQLite engine, the page's query controls and the shipped worker.
const fs=require('node:fs');
const path=require('node:path');
const vm=require('node:vm');
const assert=require('node:assert/strict');

const clone=value=>JSON.parse(JSON.stringify(value));
global.window={};
global.escapeText=String;
global.codeBlock=String;
let csv,file,focus;
global.csvFile=(name,columns,rows)=>{csv={name,columns,rows}};
global.download=(name,content)=>{file={name,content}};
class Element{
 constructor(){this.classList={toggle(){}};this.items=new Map()}
 querySelector(key){
  if(!this.items.has(key))this.items.set(key,new Element());
  return this.items.get(key);
 }
 querySelectorAll(){return []}
 focus(){focus=this}
 append(child){this.lastChild=child}
}
global.document={createElement:()=>new Element()};
require('../dist/topic-mes.js');
const mes=window.topicMES;
const workerScript=new vm.Script(fs.readFileSync(path.join(__dirname,'../dist/runtime/mes-worker.js'),'utf8'));

async function main(){
 const SQL=await require('../dist/runtime/sql-wasm.js')();
 const fromBlank=sql=>{
  const db=new SQL.Database();
  try{return db.exec(sql).at(-1)?.values}finally{db.close()}
 };
 let worker;
 global.Worker=class{
  constructor(url){assert.equal(url,'runtime/mes-worker.js');worker=this}
  terminate(){this.stopped=true}
  postMessage(data){
   this.data=clone(data);
   const context=vm.createContext({
    self:{},importScripts(){},initSqlJs:()=>Promise.resolve(SQL),
    postMessage:x=>{this.reply=clone(x)}
   });
   workerScript.runInContext(context);
   this.ready=context.self.onmessage({data:this.data});
  }
  async deliver(){
   await this.ready;
   this.onmessage({data:this.reply});
   return this.reply.res;
  }
 };

 const expected=[
  [['WO-101',4],['WO-102',20],['WO-104',1]],
  [['WO-102',8],['WO-104',1]]
 ];
 const example=mes.lessons[0].sections.find(s=>s.code?.includes('FROM works')).code;
 assert.equal(mes.workTask[2],example);
 const solutions=mes.tasks.map(t=>t[4]);
 assert.equal(solutions.length,3);
 for(const [i,seed] of mes.seeds.entries()){
  const ddl=mes.seedSql(seed);
  assert.deepEqual(fromBlank(ddl+example),[['WO-101',10,i===0?6:10]]);
  assert.deepEqual(fromBlank(ddl+'SELECT id,target,completed FROM works ORDER BY id;'),seed.works);
  const legacy=clone(seed);delete legacy.works;
  for(const sql of solutions){
   assert.deepEqual(fromBlank(ddl+sql),fromBlank(mes.seedSql(legacy)+sql));
  }
 }
 let saved,writes=0;
 const root=new Element(),q=s=>root.querySelector(s);
 const click=dataset=>root.onclick({target:{closest:()=>({dataset})}});
 const action=actmes=>click({actmes});
 const set=sql=>{const box=q('#mesQuery');box.value=sql;box.oninput()};
 const run=async sql=>{
  if(sql!==undefined)set(sql);
  action('run');
  return worker.deliver();
 };
 const feedback=()=>q('#mesFeedback').textContent;
 const close=mes.mount(root,null,state=>{saved=clone(state);writes++});
 assert.equal(saved.done,false);
 const ungraded=clone(saved),initialWrites=writes;
 action('toggle'); // The graded task stays on B even if we open the new task on A.
 action('work');
 assert.equal(focus,q('[data-actmes=work]'));
 assert.match(root.innerHTML,/生产工单 · 选练/);
 assert.match(root.innerHTML,/id="mesQuery" data-work-order="true"/);
 assert.match(root.innerHTML,/累计完工件数/);
 assert.match(root.innerHTML,/选练不计分/);
 assert.ok(!root.innerHTML.includes('completed < target'));
 assert.equal(q('#mesQuery').value,example);
 assert.match(q('#mesData').innerHTML,/08:00.*WO-101.*6 \/ 10.*生产中/);
 const first=await run();
 assert.deepEqual(first.map(x=>x.values),[[['WO-101',10,6]],[['WO-101',10,10]]]);
 assert.equal(worker.data.seeds.length,2);
 assert.match(feedback(),/已查到 WO-101/);
 assert.match(q('#mesChecks').innerHTML,/已查询/);
 action('toggle');
 assert.match(q('#mesData').innerHTML,/10:00.*WO-101.*10 \/ 10.*已完工/);
 assert.match(q('#mesResult').innerHTML,/样本 B/);
 action('sql');
 assert.deepEqual(fromBlank(file.content+example),first[1].values);
 action('toggle');

 const reveal=q('#mesShowAnswer');
 reveal.ontoggle({target:{open:true}});
 const answer=q('#mesReference').innerHTML;
 reveal.ontoggle({target:{open:false}});
 assert.equal(q('#mesReference').innerHTML,'');
 const data=await run(answer);
 assert.deepEqual(data.map(r=>r.values),expected);
 assert.match(feedback(),/未完工清单都正确/);
 for(let i=0;i<2;i++){
  action('csv');
  assert.deepEqual(csv.columns,['id','remaining']);
  assert.deepEqual(csv.rows,expected[i]);
  action('replay');
  assert.deepEqual(fromBlank(file.content),expected[i]);
  action('toggle');
 }
 // Matching is by ID, independent of column labels or ordering.
 await run('WITH w AS (SELECT id,target-completed AS left_qty FROM works) SELECT * FROM w WHERE left_qty>0 ORDER BY id DESC');
 assert.match(feedback(),/未完工清单都正确/);
 // Both the untouched order and the overproduced one matter.
 const wrong=[
  ['SELECT id,target-completed FROM works WHERE target<>completed','样本 B'],
  ['SELECT id,target-completed FROM works WHERE completed>0 AND completed<target','WO-102'],
  ['SELECT id,target-completed FROM works WHERE completed<=target','多出了工单'],
  ['SELECT id,completed FROM works WHERE completed<target','剩余件数'],
  ['SELECT id FROM works WHERE completed<target','两列'],
  ['SELECT id,target-completed FROM works UNION ALL SELECT id,target-completed FROM works','重复']
 ];
 for(const [sql,issue] of wrong){
  await run(sql);
  assert.ok(feedback().includes(issue),feedback());
  assert.equal(q('#mesFiles').hidden,false);
 }
 const previous=worker;
 set('');action('run');assert.equal(previous,worker);
 assert.match(feedback(),/SELECT/);
 assert.equal(q('#mesFiles').hidden,true);
 await run('SELECT wrong_column FROM works');
 assert.match(feedback(),/请检查 SQL/);
 await run('SELECT id FROM works; SELECT * FROM works');
 assert.match(feedback(),/请检查 SQL/);
 set(answer);action('init');assert.equal(q('#mesQuery').value,example);
 q('#mesFeedback').lastChild.onclick();
 assert.equal(q('#mesQuery').value,answer);
 action('run');
 const stopped=worker;action('run');
 await stopped.deliver();
 assert.ok(stopped.stopped);assert.match(feedback(),/已停止/);
 assert.equal(writes,initialWrites);
 assert.deepEqual(saved,ungraded);

 // A work-order query still running during the switch must not change any saved proof.
 action('run');
 const late=worker;
 click({task:'0'});
 assert.ok(late.stopped);
 assert.match(root.innerHTML,/id="mesQuery" data-work-order="false"/);
 assert.match(q('#mesData').innerHTML,/样本 B/);
 assert.equal(q('#mesQuery').value,ungraded.queries[0]);
 await late.deliver();
 assert.deepEqual(saved,ungraded);
 assert.equal(q('#mesResult').innerHTML,'');
 for(let i=0;i<3;i++){
  click({task:String(i)});
  const checks=await run(solutions[i]);
  assert.equal(checks.length,4);
  assert.equal(saved.done,i===2);
 }
 const certified=clone(saved),gradedWrites=writes;
 action('work');
 assert.equal(q('#mesQuery').value,answer);
 await run();
 await run('SELECT not_a_column FROM works');
 assert.equal(writes,gradedWrites);
 assert.deepEqual(saved,certified);
 assert.deepEqual(mes.clean(saved),certified);
 assert.equal(mes.restorePass(saved),certified.summary);
 click({task:'2'});
 assert.equal(q('#mesQuery').value,solutions[2]);
 assert.match(q('#mesResult').innerHTML,/上次验收结果/);
 assert.deepEqual(saved,certified);
 close();
 console.log('MES 生产工单 · 两张进度快照、独立核对、边界反例、CSV 与 SQLite 复跑、非计分隔离和旧版三题验收通过。');
}
main().catch(error=>{console.error(error);process.exitCode=1});
