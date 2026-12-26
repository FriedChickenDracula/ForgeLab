'use strict';
const assert = require('node:assert/strict');
const {readFileSync} = require('node:fs');
const {join} = require('node:path');
const {runInNewContext} = require('node:vm');
const {spawnSync} = require('node:child_process');

// Exercise the content bundle without loading any UI or lab implementation.
const win = {};
runInNewContext(readFileSync(join(__dirname, '../dist/ai-lessons.js'), 'utf8'), {window:win});
const {topicAICoach:coach,topicAIML:ml} = win;
assert.deepEqual(Object.keys(win).sort(), ['topicAICoach','topicAIML']);
const urls = new Set(), questions = new Set(), names = new Set();
function content(s,min=1){
 assert.equal(typeof s, 'string');
 assert.ok(s.trim().length>=min, s);
}
function unique(set,value){
 assert.ok(!set.has(value), '重复内容 '+value);
 set.add(value);
}
for(const [t,id,track,title,lab,minutes] of [
 [coach,'aicoach','embedded','用 AI 学工程与审代码','AI 代码审查台',15],
 [ml,'aiml','industrial','设备故障的机器学习诊断','AI 设备故障诊断',20]
]){
 assert.deepEqual([t.id,t.track,t.title,t.labTitle,t.minutes],[id,track,title,lab,minutes]);
 content(t.brief,20);
 assert.equal(t.lessons.length,3);
 assert.ok(t.skills.length>=3);
 t.skills.forEach(s=>content(s,2));
 const cited = new Set();
 for(const {name,url,guide} of t.sources){
  content(name,6);content(guide,20);
  const page = new URL(url);
  assert.equal(page.protocol,'https:');
  assert.ok(page.pathname.length>1);
  unique(urls,page.origin+page.pathname);
 }
 for(const lesson of t.lessons){
  unique(names,lesson.title);
  content(lesson.intro,20);
  assert.ok(Number.isInteger(lesson.minutes)&&lesson.minutes>0);
  assert.ok(lesson.refs.length>0);
  assert.equal(new Set(lesson.refs).size,lesson.refs.length);
  for(const ref of lesson.refs){
   assert.ok(Number.isInteger(ref)&&t.sources[ref]);
   cited.add(ref);
  }
  assert.ok(lesson.sections.length>=3);
  assert.ok(lesson.sections.some(s=>s.code));
  for(const s of lesson.sections){
   content(s.heading,4);content(s.text,40);
   if(s.code)content(s.code,30);
  }
  assert.equal(lesson.quiz.length,2);
  for(const q of lesson.quiz){
   unique(questions,q.question);
   content(q.question,15);content(q.hint,10);content(q.explain,20);
   assert.ok([3,4].includes(q.options.length));
   assert.equal(new Set(q.options).size,q.options.length);
   assert.ok(Number.isInteger(q.answer)&&q.options[q.answer]);
  }
 }
 assert.equal(cited.size,t.sources.length);
}
assert.equal(questions.size,12);
assert.equal(urls.size,12);

// Check the selected option, not just the presence of an in-range index.
const answers=t=>Array.from(t.lessons,lesson=>Array.from(lesson.quiz,q=>q.options[q.answer]));
const review=answers(coach), diagnose=answers(ml);
assert.match(review[0][0],/500 Hz 尚待核实/);
assert.equal(review[0][1],`${1000/400*.30} ms，${Math.round(255*.30)}`);
assert.equal(review[1][0],'10%');
assert.match(review[1][1],/手算/);
assert.match(review[2][0],new RegExp(`00 02 28，预期 ${2*256*.25} rpm`));
assert.match(review[2][1],/129 ms 有效，130 ms 过期/);
assert.equal(diagnose[0][0],'(2, −1)');
assert.equal(diagnose[0][1],'从报警变为不报警');
assert.equal(diagnose[1][0],`${24*5} 和 ${8*5}`);
assert.match(diagnose[1][1],/每折只用训练批/);
assert.equal(diagnose[2][0],`${15/20*100}% 和 ${15/25*100}%`);
assert.equal(diagnose[2][1],`乙，少损失 ${3+4*4-(12+4*1)} 点`);

// Execute the actual Python examples in isolated dictionaries. The final
// pipeline check, like the optional local exercise, needs scikit-learn.
const snippets = [coach,ml].flatMap(t=>t.lessons.flatMap(l=>
 l.sections.filter(s=>s.code?.startsWith('# Python 3')).map(s=>s.code)));
assert.equal(snippets.length,7);
const check = String.raw`
import json, sys, importlib.util
from fractions import Fraction

for src in json.load(sys.stdin):
    scope = {}
    if 'from sklearn' in src and importlib.util.find_spec('sklearn') is None:
        compile(src, 'pipeline', 'exec')
        print('未安装 scikit-learn，仅检查流水线示例语法')
        continue
    exec(src, scope)
    if 'candidate' in scope:
        assert scope['candidate'](50) == 0
    if 'duty8' in scope:
        for p in range(-5, 106):
            x = Fraction(255*min(100,max(0,p)), 100)
            assert scope['duty8'](p) == int(x + Fraction(1, 2))
    if 'decode' in scope:
        decode = scope['decode']
        for raw in (0,1,2,256,516,65535):
            data = raw.to_bytes(2,'little') + bytes([40])
            assert decode(0x184,data) == (raw/4,0)
            assert decode(0x242,data) is None
            assert decode(0x184,data[:-1]) is None
            assert decode(0x184,data+b'0') is None
        assert scope['last']==40
    if 'near' in scope:
        assert [row[2] for row in scope['near']] == [1,0,1,0]
    if 'checked' in scope:
        assert len(set(scope['checked'])) == 384
    if 'report' in scope:
        report = scope['report']
        assert report(80) == report(75) == (6,2,4,88)
        assert report(60) == (9,11,1,79)
        assert [report(c)[1] + 5*report(c)[2] for c in (80,60)] == [22,16]
`;
const result = spawnSync(process.env.FORGELAB_PYTHON || 'python3',['-B','-c',check],{
 input:JSON.stringify(snippets),encoding:'utf8',timeout:30000,
 env:{...process.env,OPENBLAS_NUM_THREADS:'1',OMP_NUM_THREADS:'1',PYTHONOPTIMIZE:'0'}
});
if(result.error)throw result.error;
assert.equal(result.status,0,result.stderr);
if(result.stdout.includes('未安装')) console.warn('未安装 scikit-learn，仅检查流水线示例语法');
console.log('AI 双专题通过 · 6 课、12 题、12 份资料、7 段 Python 示例');
