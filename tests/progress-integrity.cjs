'use strict';
// Run with node tests/progress-integrity.cjs. Uses only the Node standard library.
const assert=require('node:assert/strict');
const vm=require('node:vm');
const fs=require('node:fs');
const path=require('node:path');
const dist=path.resolve(__dirname,'../dist');
const source=file=>fs.readFileSync(path.join(dist,file),'utf8');
const scripts=[...source('index.html').matchAll(/<script\b[^>]*\bsrc="([^"]+\.js)"/g)].map(m=>m[1]);
assert.ok(scripts.includes('app.js'));
for(const name of ['progress-store.js','records.js','learn.js','starter.js']){
 assert.ok(scripts.includes(name)&&scripts.indexOf(name)<scripts.indexOf('app.js'),name);
}
const ctx=vm.createContext({window:{scrollTo(){}},TextDecoder,TextEncoder,URL});
for(const name of scripts.slice(0,scripts.indexOf('app.js'))){
 new vm.Script(source(name),{filename:name}).runInContext(ctx);
}
const ids=Object.keys(ctx.window.courses);
const routes=Object.fromEntries(ids.map(id=>[id,{name:id,lab:id+' 实验'}]));
let elements={},download,screen;
const element=selector=>elements[selector]??={};
Object.assign(ctx,ctx.window,{
 ids,routes,state:ctx.emptyProgress(),escapeText:x=>String(x).replaceAll('<','&lt;'),label:String,
 icon:()=>'',link:l=>l,progressBar:()=>'',crumbs:()=>'',persist(){},toast(){},
 $:element,$$:()=>[],frame(html){elements={};screen=html},
 FormData:class {constructor(f){this.form=f}get(){return this.form.option}},
 download(name,text,type){download={name,text,type}}
});
const copy=x=>JSON.parse(JSON.stringify(x));
const key='forgelab.1';
function memory(){
 const map=new Map();
 return {
  getItem:k=>map.get(k)??null,
  setItem:(k,v)=>map.set(k,v),
  removeItem:k=>map.delete(k)
 };
}
function open(storage){
 const db=ctx.ForgeProgress.create(storage,key,ctx.sanitizeState,ctx.emptyProgress);
 return {db,data:db.load()};
}
function backup(input){
 ctx.state=input;
 ctx.outputBackup();
 assert.equal(download.type,'application/json');
 assert.equal(JSON.parse(download.text).version,6);
 assert.ok(!Object.hasOwn(JSON.parse(download.text).data,'_sync'));
 return ctx.parseBackup(download.text);
}
const fresh=()=>ctx.emptyProgress();
const value=(storage,field)=>open(storage).data[field];

{
 const store=memory();
 const a=open(store),b=open(store);
 const note='industrial/0';
 a.data.lessonNotes[note]='先核对时间戳。';
 a.data.attempts[note+'/0']=[1,0];
 a.data.done[note]=true;
 a.data.history=[a.data.last='lesson/'+note];
 assert.ok(a.db.save(a.data));
 // No storage event has arrived. A plain navigation in B used to erase A.
 b.data.history=[b.data.last='study/adc/0'];
 assert.ok(b.db.save(b.data));
 assert.equal(value(store,'lessonNotes')[note],'先核对时间戳。');
 assert.equal(value(store,'done')[note],true);
 assert.deepEqual(copy(value(store,'history')),['study/adc/0','lesson/'+note]);
 // Interleave writes and a deliberate deletion, preserving contributions on both sides.
 b.data.lessonNotes['adc/0']='ADC 示例';
 b.data.saved=['robot'];b.data.checks.robot=[0];
 assert.ok(b.db.save(b.data));
 a.data.lessonNotes[note]='检查采样时刻。';
 a.data.saved=['iot'];a.data.checks.robot=[2];
 assert.ok(a.db.save(a.data));
 assert.deepEqual(copy(value(store,'checks').robot),[0,2]);
 assert.deepEqual(copy(value(store,'saved')).sort(),['iot','robot']);
 assert.equal(b.db.snapshot(b.data).lessonNotes[note],'检查采样时刻。');
 delete b.data.lessonNotes['adc/0'];
 assert.ok(b.db.save(b.data));
 assert.deepEqual(copy(value(store,'lessonNotes')),{[note]:'检查采样时刻。'});
 const refreshed=a.db.refresh(a.data);
 assert.equal(refreshed.last,'study/adc/0');
 assert.deepEqual(copy(refreshed),copy(open(store).data));
}
{
 const store=memory();
 const a=open(store),b=open(store);
 a.data.notes.iot='A 版';a.data.lessonNotes['ik/1']='机械臂记录';
 assert.ok(a.db.save(a.data));
 b.data.notes.iot='B 版';b.data.lessonNotes['adc/1']='采集记录';
 assert.equal(b.db.save(b.data),false);
 assert.equal(b.db.status().code,'conflict');
 assert.equal(value(store,'notes').iot,'A 版');
 assert.equal(b.db.snapshot(b.data).notes.iot,'B 版');
 const stale=b.db.token();
 a.data.notes.iot+=' 更新';
 assert.ok(a.db.save(a.data));
 assert.equal(b.db.resolve(b.data,stale),null,'confirmation cannot overwrite a newer edit');
 const merged=b.db.resolve(b.data,b.db.token());
 assert.equal(merged.notes.iot,'B 版');
 assert.deepEqual(copy(merged.lessonNotes),{'ik/1':'机械臂记录','adc/1':'采集记录'});
 assert.equal(b.db.previous(b.db.token()).notes.iot,'A 版 更新');
 assert.ok(b.db.hasUndo());
 const point=b.db.token(),prior=b.db.previous(point);
 assert.ok(b.db.replace(merged,prior,point,true));
 assert.equal(value(store,'notes').iot,'A 版 更新');
 assert.equal(b.db.hasUndo(),false);
}
// Simulate separate renderer caches. Both writers read the empty key before
// either storage event is delivered. Only the winning write reaches the store.
for(const sameRow of [false,true]){
 const store=memory(),other=memory();
 const a=open(store),b=open(other);
 a.data.notes.robot='机器人';
 b.data.notes[sameRow?'robot':'iot']='另一页';
 assert.ok(a.db.save(a.data));assert.ok(b.db.save(b.data));
 const winner=other.getItem(key);
 store.setItem(key,winner);
 a.db.observe({key,oldValue:null,newValue:winner});
 if(sameRow){
  assert.equal(a.db.status().code,'conflict');
  assert.equal(value(store,'notes').robot,'另一页');
  assert.equal(a.db.snapshot(a.data).notes.robot,'机器人');
 }else{
  assert.deepEqual(copy(value(store,'notes')),{robot:'机器人',iot:'另一页'});
 }
}
{
 const store=memory();
 const a=open(store),b=open(store),q='adc/1/0';
 a.data.attempts[q]=[1,1];a.data.missed[q]=true;a.data.wrongOptions[q]=0;
 b.data.attempts[q]=[1,0];b.data.done['adc/1']=true;
 assert.ok(a.db.save(a.data));
 assert.equal(b.db.save(b.data),false);
 assert.equal(b.db.status().field,'quiz');
 const merged=b.db.resolve(b.data,b.db.token());
 assert.ok(merged.done['adc/1']);
 assert.ok(!merged.missed[q]&&!Object.hasOwn(merged.wrongOptions,q));
}
{
 const store=memory();
 const a=open(store),b=open(store);
 a.data.notes.robot='实验草稿';assert.ok(a.db.save(a.data));
 const point=a.db.token();
 const first=fresh();first.notes.robot='恢复结果';
 assert.ok(a.db.replace(a.data,first,point));
 b.data.notes.industrial='尚未同步';
 assert.equal(b.db.save(b.data),false);
 assert.equal(b.db.status().code,'replaced');
 assert.equal(b.db.resolve(b.data,b.db.token()),null);
 assert.deepEqual(copy(value(store,'notes')),{robot:'恢复结果'});
 const stale=open(store);
 const before=[store.getItem(key),store.getItem(key+'.undo')];
 const write=store.setItem;
 store.setItem=(k,v)=>{if(k===key)throw Error('quota');write(k,v)};
 assert.equal(a.db.replace(first,fresh(),a.db.token()),false);
 assert.deepEqual([store.getItem(key),store.getItem(key+'.undo')],before);
 store.setItem=write;
 const undo=a.db.token();
 assert.ok(a.db.replace(first,a.db.previous(undo),undo,true));
 stale.data.last='study/ik/0';
 assert.equal(stale.db.save(stale.data),false);
 assert.equal(value(store,'notes').robot,'实验草稿');
}
{
 const store=memory();
 store.setItem(key,'{broken prior record');
 const {db,data}=open(store);
 assert.equal(db.status().code,'broken');
 data.notes.robot='仅本页';assert.equal(db.save(data),false);
 assert.equal(store.getItem(key),'{broken prior record');
 assert.ok(db.replace(data,fresh(),db.token()));
 assert.equal(db.damaged(),'{broken prior record');
 assert.equal(db.hasUndo(),false);
}
{
 const store=memory();
 const {db,data}=open(store);
 const put=store.setItem;
 store.setItem=()=>{throw Error('permission')};
 data.notes.embedded='仍可导出';
 assert.equal(db.save(data),false);
 assert.equal(db.status().code,'storage');
 assert.equal(db.snapshot(data).notes.embedded,'仍可导出');
 store.setItem=put;
 assert.ok(db.save(data));
 assert.equal(db.status().code,'');
 const b=open(store);
 store.removeItem(key);
 b.data.last='study/ik/2';
 assert.equal(b.db.save(b.data),false);
 assert.equal(store.getItem(key),null);
}
{
 const base=fresh();
 base.ide.robot={code:'x=1'};
 base.bench.robot={fields:['90','0'],runs:[]};
 const mine=copy(base),other=copy(base);
 mine.bench.robot.runs.push({pass:true});
 other.ide.robot.code='x=2';
 for(const [left,right] of [[mine,other],[other,mine]]){
  const {result}=ctx.ForgeProgress.merge(base,left,right);
  assert.equal(result.ide.robot.code,'x=2');
  assert.deepEqual(copy(result.bench.robot),copy(base.bench.robot));
 }
}
console.log('通过 · 跨页合并、冲突确认、自测失效、恢复与撤销隔离、容量不足回滚、损坏记录保护');

{
 let tied=0;
 for(let i=0;i<4;i++)for(let j=0;j<4;j++)for(let k=0;k<4;k++){
  const answers=[i,j,k],ranked=ctx.rankedDirections(answers);
  assert.equal(ctx.suggestions(answers)[0],ids[i]);
  assert.equal(ranked.reduce((n,t)=>n+t.score,0),6);
  if(ranked[0].score===ranked[1]?.score){
   assert.equal(ranked[1].id,ids[j]);tied++;
  }
 }
 assert.equal(tied,12);
 let html='';
 Object.assign(ctx,{dialog:(title,text)=>{html=text},action:()=>'',modal:{},checked:()=>0});
 ctx.assessment([3,0,0]);
 assert.match(html,/各得 3 分/);
 assert.match(html,/第 1 题/);
 assert.match(ctx.pathTools('iot'),/7 项核心任务.*共 9 项/);
}
const topics=Array.from(ctx.topicList());
const units=[...ids,...topics.map(t=>t.id)];
{
 const legacy=fresh();
 delete legacy.assisted;delete legacy.wrongOptions;
 legacy.done['robot/0']=true;
 legacy.attempts['robot/0/0']=[1,0];
 legacy.attempts['robot/1/0']=[1,1];
 legacy.missed={'robot/0/0':true,'robot/1/0':true,'robot/2/0':true};
 const migrated=backup(legacy);
 assert.deepEqual(copy(migrated.missed),{'robot/1/0':true});
 assert.deepEqual(copy(migrated.assisted),{'robot/2/0':1});
 assert.deepEqual(copy(backup(migrated)),copy(migrated));
}
{
 const d=fresh();
 const model=ctx.FirstLab;
 for(const id of ids){
  const c=model.cases[id],loc='start/'+id;
  let attempt;
  const act=(action,v)=>{attempt=model.update(id,attempt,action,v)};
  act('choose',c.right);act('check');act('next');
  const params=c.choicesOfRule||Array.from({length:1+(c.range[1]-c.range[0])/c.range[2]},(_,i)=>c.range[0]+i*c.range[2]);
  act('tune',params.find(v=>c.test(v).pass));act('check');act('next');
  act('choose',c.key);act('check');act('next');
  d.warmups[id]=attempt;d.last=loc;
  assert.ok(model.qualified(id,backup(d).warmups[id]));
  assert.equal(backup(d).last,loc);
  assert.equal(ctx.describeLoc(loc),c.name);
  assert.equal(ctx.sanitizeState({last:'start/fake'}).last,'');
  assert.equal(model.qualified(id,ctx.sanitizeState({warmups:{[id]:{stage:3}}}).warmups[id]),false);
 }
 assert.match(ctx.warmupProgress(),/4 \/ 4/);
 for(const t of topics){
  d.lessonNotes[t.id+'/0']='课堂手记 <示例>';
  d.last='practice/'+t.id;
  assert.equal(backup(d).last,d.last);
  assert.ok(ctx.describeLoc(d.last).includes(t.title));
  assert.ok(ctx.directionNotes(t.track).includes('#study/'+t.id+'/0'));
  assert.ok(ctx.directionNotes(t.track).includes('&lt;示例>'));
 }
 d.portfolios.robot={stamp:'draft-version',exported:true};
 assert.equal(backup(d).portfolios.robot.stamp,'draft-version');
 for(const bad of ['practice/unknown','start/robot/2','study/adc/3','studio/iot/wrong','practice/__proto__','project/constructor/review']){
  assert.equal(ctx.sanitizeState({last:bad}).last,'');
 }
}
{
 const data=fresh();
 for(const id of units)ctx.moduleLessons(id).forEach((_,n)=>data.lessonNotes[id+'/'+n]='测'.repeat(20000));
 for(const t of topics)data.repairs[t.id]={code:'#'+'试'.repeat(119999),passed:false};
 const round=backup(data);
 assert.deepEqual(copy(round.lessonNotes),copy(data.lessonNotes));
 const bytes=Buffer.byteLength(download.text);
 assert.ok(bytes>4*1024*1024&&bytes<=vm.runInContext('backupFileLimit',ctx));
 assert.equal(round.repairs.adc.code.length,120000);
}
console.log('通过 · 4 条入门记录、专题笔记和复习路由、超 4 MB 中文备份');

let total=0;
function present(key){
 elements={};
 const root=element('root');
 ctx.questionView(root,key);
 return root;
}
function answer(choice){
 const form=element('form');
 form.option=choice;form.onchange();form.onsubmit({preventDefault(){}});
}
for(const id of units)ctx.moduleLessons(id).forEach((_,n)=>{
 for(const level of [0,1]){
  const lesson=id+'/'+n,key=lesson+'/'+level;
  const q=ctx.quizFor(key),passed=level?'advanced':'done';
  ctx.state=fresh();present(key);
  element('.reveal').onclick();answer(q.answer);
  assert.ok(!ctx.state[passed][lesson]&&!ctx.state.attempts[key]&&!ctx.state.missed[key]);
  assert.ok(ctx.reviewQuizKeys().includes(key));
  ctx.state=backup(ctx.state);
  const root=present(key);
  const order=[...root.innerHTML.matchAll(/type="radio"[^>]*value="(\d+)"/g)].map(m=>Number(m[1]));
  assert.equal(order.length,q.options.length);assert.notEqual(order[0],0);
  element('.reveal').onclick();
  assert.ok(element('.response').innerHTML.includes('答案 '+'ABCD'[order.indexOf(q.answer)]));
  element('.retry-quiz').onclick();
  elements={};present(key);answer(q.answer);
  assert.ok(ctx.state[passed][lesson]&&!ctx.state.assisted[key]);
  assert.ok(!ctx.reviewQuizKeys().includes(key));
  present(key);element('.reveal').onclick();
  assert.ok(!ctx.state.missed[key]&&!ctx.state.assisted[key]);
  const wrong=(q.answer+1)%q.options.length;
  present(key);answer(wrong);
  assert.equal(ctx.state.wrongOptions[key],wrong);
  ctx.state=backup(ctx.state);present(key);
  assert.equal(element('button[type=submit]').disabled,true);
  assert.match(element('.response').innerHTML,/上次未答对/);
  answer(wrong);
  assert.deepEqual(copy(ctx.state.attempts[key]),[2,1]);
  answer(q.answer);
  assert.deepEqual(copy(ctx.state.attempts[key]),[3,1]);
  assert.ok(!Object.hasOwn(ctx.state.wrongOptions,key)&&!ctx.state.missed[key]);
  total++;
 }
});
ctx.state=fresh();ctx.state.last='lesson/industrial/2';
ctx.practice('industrial');element('#begin').onclick();
assert.equal(ctx.state.last,'practice/resume');
assert.equal(ctx.state.history[0],'practice/industrial');
element('.reveal').onclick();
ctx.state=backup(ctx.state);ctx.practice('resume');
answer(ctx.quizFor('industrial/0/0').answer);
element('#finish').onclick();
assert.equal(ctx.state.last,'lesson/industrial/2');
assert.match(screen,/首次答对 0 题，重做通过 1 题/);
assert.match(screen,/另有 7 题未作答/);
element('#continueLeft').onclick();
assert.equal(ctx.state.session.batch.length,7);
const skipped=ctx.state.session.batch[0];
element('#skipQ').onclick();
ctx.state=backup(ctx.state);ctx.practice('resume');
assert.equal(ctx.state.session.index,1);
assert.ok(!(skipped in ctx.state.session.answered));
assert.ok(!ctx.state.missed[skipped]&&!ctx.state.assisted[skipped]);
element('#finish').onclick();
element('#continueLeft').onclick();
assert.equal(ctx.state.session.batch[0],skipped);
console.log('通过 · '+total+' 道题的解析、换序重做、刷新后错误反馈、错题移除与首答计分');
