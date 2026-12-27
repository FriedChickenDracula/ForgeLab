import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';

const dist = new URL('../dist/', import.meta.url);
const ctx = vm.createContext({window: {scrollTo() {}}, TextEncoder, TextDecoder, URL});
for (const file of fs.readdirSync(dist).filter(f => f.endsWith('.js') && f !== 'app.js')) {
  new vm.Script(fs.readFileSync(new URL(file, dist), 'utf8'), {filename:file}).runInContext(ctx);
}
const ids = Object.keys(ctx.window.courses);
const routes = Object.fromEntries(ids.map(id => [id, {name:id, lab:id+' 实验'}]));
// Keep the actual question form and practice handlers. Replace only their UI and file I/O.
let screen, elements, backup;
Object.assign(ctx, ctx.window, {
  ids, routes, state:ctx.emptyProgress(), escapeText:String, label:String,
  icon:()=>'', link:loc=>loc, progressBar:()=>'', crumbs:()=>'', persist(){}, toast(){},
  frame(html){ screen=html; elements={}; },
  $(selector){ return elements ? (elements[selector] ??= {}) : null; }, $$:()=>[],
  FormData:class { constructor(form){ this.form=form; } get(){ return this.form.option; } },
  download(name, text){ backup=text; }
});
const copy = x => JSON.parse(JSON.stringify(x));
const restore = (data, version=4) => ctx.parseBackup(JSON.stringify({application:'ForgeLab',version,data}));
function roundTrip() {
  const before = copy(ctx.state);
  backup = null;
  ctx.outputBackup();
  assert.equal(JSON.parse(backup).version, 6);
  ctx.state = ctx.parseBackup(backup);
  assert.deepEqual(copy(ctx.state), before);
}
const topics = Array.from(ctx.topicList());
assert.deepEqual(topics.map(t=>t.id).sort(), ['adc','aicoach','aiml','can','ik','mes','modbus','pi']);
const modules = [...ids,...topics.map(t=>t.id)];
const lessons = modules.flatMap(id => Array.from(ctx.moduleLessons(id), (_,n)=>`${id}/${n}`));
const batch = lessons.flatMap(k=>[k+'/0', k+'/1']);
assert.equal(new Set(batch).size,80);

// Construct legacy fixtures without taking default fields from the latest schema.
const v2 = {
  done:{'iot/0':true}, notes:{iot:'旧路线笔记'}, labs:{iot:'订阅练习'}, saved:['iot'],
  checks:{iot:[1]}, ide:{}, drafts:{}, attempts:{'iot/1/0':[2,1]}, missed:{'iot/1/0':true},
  last:'lesson/iot/1', history:['lesson/iot/1']
};
const v3 = {
  ...v2, lessonNotes:{'iot/1':'旧课笔记'}, positions:{'iot/1':0.45}, finished:{iot:'分拣工单'},
  quizDrafts:{'iot/1/0':1}, session:{batch:['iot/1/0','iot/2/0'], index:1, direction:'iot',
    kind:'basic', answered:{'iot/1/0':false}, solved:[]}
};
for (const [version,data] of [[2,v2],[3,v3],[4,{...v3,topicPass:{can:'既有实验记录'}}],[5,{...v3,topicPass:{can:'既有实验记录'},lessonNotes:{...v3.lessonNotes,'aicoach/2':'保留审查记录'}}]]) {
  ctx.state=restore(data,version);
  for(const [k,v] of Object.entries(data)) assert.deepEqual(copy(ctx.state[k]),v,`V${version} ${k}`);
  for(const k of ['readingPins','topicDraft',...(version<4?['topicPass']:[])]) assert.equal(Object.keys(ctx.state[k]).length,0);
  roundTrip();
}
assert.throws(()=>restore(v2,1));
assert.throws(()=>restore(v3,7));
assert.throws(()=>restore({...v2,attempts:null}));

// Build an independent reverse index from the source URLs in every lesson.
const expected = new Map();
for (const id of modules) {
  const topic = ctx.topicOf(id);
  ctx.moduleLessons(id).forEach((lesson,n)=>{
    const refs = topic ? lesson.refs.map(i=>topic.sources[i]) : [lesson.source];
    assert.ok(refs.length);
    for(const source of refs) {
      assert.ok(source?.url?.startsWith('https://'),`${id}/${n}`);
      if(!expected.has(source.url)) expected.set(source.url,{id,related:[],name:source.name});
      const row=expected.get(source.url);
      assert.equal(row.id,id);
      row.related.push(n);
    }
    if (topic) {
      const html=ctx.guidedRefs(topic,n);
      assert.equal((html.match(/target="_blank"/g)||[]).length, refs.length);
      for (const ref of refs) {
        assert.ok(html.includes(`href="${ref.url}"`) && html.includes(ref.guide));
      }
    }
  });
}
const sources = Array.from(ctx.readingList());
const keys = sources.map(s=>s.key);
assert.equal(new Set(keys).size,sources.length);
assert.equal(new Set(sources.map(s=>s.url)).size,sources.length);
assert.equal(sources.length,expected.size);
assert.equal(sources.length,53);
for(const s of sources) {
  assert.deepEqual({id:s.id,related:copy(s.related),name:s.name},expected.get(s.url));
  assert.ok(s.guide?.trim(),s.key);
  const html=ctx.sourceBlock(s);
  for(const n of s.related) assert.ok(html.includes(`href="#${ctx.readPath(s.id,n)}"`));
  const button={};
  ctx.toggleSource(button,s.key);
  assert.match(button.outerHTML,/aria-pressed="true"/);
}
ctx.toggleSource({},keys.at(-1));
assert.deepEqual(copy(ctx.state.readingPins),keys.slice(0,-1));
ctx.toggleSource({},keys.at(-1));
assert.deepEqual(copy(ctx.state.readingPins),keys);
for (const topic of topics) {
  const {id}=topic;
  topic.lessons.forEach((lesson,n)=>{
    const key=`${id}/${n}`;
    ctx.state.lessonNotes[key]=`${lesson.title}\n记录 ${n} & <示例>`;
    ctx.state.positions[key]=(n+1)/4;
    for (let level=0;level<2;level++) {
      const q=key+'/'+level;
      ctx.markAnswer(q,false);
      ctx.state.quizDrafts[q]=(lesson.quiz[level].answer+1)%lesson.quiz[level].options.length;
    }
    const loc=ctx.readPath(id,n);
    assert.equal(loc,`study/${key}`);
    ctx.recordVisit(loc);
    roundTrip();
    assert.equal(ctx.describeLoc(ctx.state.last),lesson.title);
  });
  if(id==='pi'||id==='mes'){
    // 用可重新计算的两组控制参数和已知正确的三条 SQL 验证跨版本恢复。
    const fixture=id==='pi'
      ?{best:[{kp:.2,ki:.05,guard:false},{kp:2.6,ki:.4,guard:true}]}
      :{queries:topic.tasks.map(t=>t[4]),solved:[true,true,true]};
    const draft=topic.clean(fixture);
    assert.equal(draft.done,true);
    ctx.state.topicDraft[id]=draft;
    ctx.state.topicPass[id]=draft.summary;
    const stale=copy(ctx.state);
    stale.topicDraft[id]=id==='pi'?{best:[{},fixture.best[1]]}:{queries:['','',''],solved:[true,true,true]};
    assert.equal(restore(stale).topicPass[id],undefined);
  }else ctx.state.topicPass[id]=`完成 ${topic.labTitle}`;
  ctx.recordVisit('workshop/'+id);
  ctx.recordVisit('workshop/'+id);
  roundTrip();
  assert.equal(ctx.describeLoc(ctx.state.last),topic.labTitle);
}
assert.equal(ctx.state.history.length,12);
assert.equal(new Set(ctx.state.history).size,12);
assert.equal(Object.keys(ctx.state.missed).length,49);
assert.equal(Object.keys(ctx.state.lessonNotes).length,25);
for (const [k,v] of Object.entries(v3)) {
  if (['history','last'].includes(k)) continue;
  if (Array.isArray(v)) assert.deepEqual(copy(ctx.state[k]),v);
  else for(const [subkey,value] of Object.entries(v)) assert.deepEqual(copy(ctx.state[k][subkey]),value);
}
const mixed = copy(ctx.state);


// Traverse the production quiz sequence, restoring before and after each answer.
ctx.state.session=null;
ctx.practice('mistakes');
assert.match(elements['#drill-summary'].textContent,/共 49 题/);
for (const topic of topics) {
  ctx.practice(topic.id,'advanced');
  elements['#begin'].onclick();
  assert.equal(ctx.state.session.direction,topic.id);
  assert.deepEqual(copy(ctx.state.session.batch),batch.filter(q=>q.startsWith(topic.id+'/')&&q.endsWith('/1')));
  roundTrip();
  ctx.state.session=null;
}
ctx.practice('all');
elements['#begin'].onclick();
assert.deepEqual(copy(ctx.state.session.batch),batch);
function answer(option) {
  const form=elements.form;
  form.option=option;
  form.onchange();
  form.onsubmit({preventDefault(){}});
}
for (const [index,key] of batch.entries()) {
  const [id,n,level] = key.split('/');
  const question=ctx.quizFor(key);
  const lesson=ctx.moduleLessons(id)[n];
  const old=ctx.state.attempts[key]||[0,0];
  roundTrip();
  assert.equal(ctx.state.session.index,index);
  assert.equal(ctx.state.session.batch[index],key);
  assert.ok(ctx.sessionCard(true).includes(lesson.title));
  ctx.practice('resume');
  assert.ok(screen.includes(`第 ${index+1} / 80 题`) && screen.includes(`#${ctx.readPath(id,n)}`));
  assert.ok(elements['#drillQuestion'].innerHTML.includes(question.question));
  const failFirst=index%3===0, skipRetry=index%6===0;
  if(failFirst) {
    answer((question.answer+1)%question.options.length);
    assert.equal(ctx.state.missed[key],true);
    roundTrip();
    ctx.practice('resume');
    assert.match(elements['#drillQuestion'].innerHTML,/checked/);
  }
  if(!skipRetry) {
    answer(question.answer);
    assert.equal(ctx.state[level==='1'?'advanced':'done'][`${id}/${n}`],true);
    assert.ok(!(key in ctx.state.missed) && !(key in ctx.state.quizDrafts));
  }
  roundTrip();
  assert.equal(ctx.state.session.answered[key],!failFirst);
  assert.equal(ctx.state.session.solved.includes(key),!skipRetry);
  assert.deepEqual(copy(ctx.state.attempts[key]),[old[0]+Number(failFirst)+Number(!skipRetry),old[1]+Number(failFirst)]);
  ctx.practice('resume');
  assert.equal(elements['#nextQ'].disabled,false);
  elements['#nextQ'].onclick();
}
assert.equal(ctx.state.session,null);
const left=batch.filter((_,i)=>i%6===0);
assert.deepEqual(Object.keys(ctx.state.missed).sort(),[...left].sort());
elements['#retry'].onclick();
assert.deepEqual(copy(ctx.state.session.batch),left);
roundTrip();

// Reject foreign keys even when they look like a valid topic, course or URL path.
const dirty=copy(mixed);
for(const k of ['unknown/0','iot/4','adc/3','mes/-1','can/01','__proto__/0']) {
  dirty.done[k]=dirty.advanced[k]=true;
  dirty.positions[k]=0.5;
  dirty.lessonNotes[k]='错误的课时键';
  for(const field of ['attempts','missed','quizDrafts']) dirty[field][k+'/0']=({attempts:[1,1],missed:true,quizDrafts:1})[field];
}
dirty.attempts['can/0/2']=[1,0];
dirty.attempts['industrial/2/1']=[2,3];
dirty.quizDrafts['iot/2/1']=8;
dirty.topicPass.unknown='已完成';
dirty.topicDraft.unknown={done:true};
dirty.saved.push('abc','iot');
dirty.history.unshift('lesson/adc/0','study/iot/0','workshop/unknown','study/adc/3');
dirty.last='study/adc/3';
dirty.readingPins.push(keys[0],null,{},'bad/5','adc/8','iot/3','robot/1','ik/00');
const malformed = [
  {batch:[]}, {batch:['can/1/0','can/1/0']}, {batch:['adc/3/0','iot/0/0']},
  {batch:['robot/0/2']}, {index:1.5}, {index:-1}, {index:80}
];
for(const fields of malformed) {
  assert.equal(restore({...mixed,session:{batch,index:0,...fields}}).session,null);
}
const clipped=restore({...mixed,session:{batch,index:1,answered:{[batch[0]]:true,[batch[2]]:true,unknown:true},
  solved:[batch[2],'unknown'],direction:'unknown',kind:'other'}}).session;
assert.deepEqual(copy(clipped),{batch,index:1,answered:{[batch[0]]:true},solved:[batch[0]],direction:'all',kind:'both'});
assert.deepEqual(copy(restore(dirty)),{...mixed,last:''});
console.log(`通过 · V2 / V3 / V4 / V5 → V6 混合备份 · ${topics.length} 个专题 · ${batch.length} 题逐题恢复 · ${sources.length} 份资料去重、导读和收藏 · 无效键过滤`);

