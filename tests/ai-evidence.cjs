'use strict'
// Cross-check the generated prompt, not just the source strings. No browser, model or network required.
const fs=require('node:fs'),path=require('node:path'),vm=require('node:vm')
const {execFileSync}=require('node:child_process')
const assert=require('node:assert/strict')
const dist=path.resolve(__dirname,'../dist')
const c=vm.createContext({window:{},TextEncoder,URL,location:{hash:'#ai'}})
for(const f of fs.readdirSync(dist).filter(x=>x.endsWith('.js')&&x!=='app.js')){
 vm.runInContext(fs.readFileSync(path.join(dist,f),'utf8'),c,{filename:f})
}
const b=vm.runInContext('forgeBench',c)
const ids=Object.keys(c.window.courses)
const routes=Object.fromEntries(ids.map(id=>[id,{name:id,lab:id+'-lab'}]))
const nodes={},$=k=>nodes[k]??={}
let prompt='',dialog=''
Object.assign(c,c.window,{ids,routes,$,app:{},icon:()=>'',escapeText:x=>String(x),action:()=>'',dialog:(name,html)=>{dialog=html},modelBrief:value=>{prompt=value}})
const py=src=>execFileSync(process.env.FORGELAB_PYTHON || 'python3',['-I','-c',src],{encoding:'utf8',timeout:3500})
function choose(route,unit,goal=1,n=3){
 c.location.hash='#'+route
 for(const [k,value] of Object.entries({aiUnit:unit,aiGoal:goal,aiLesson:n,aiConcern:'请根据当前数据解释。'}))$('#'+k).value=value
 c.aiKit(goal)
 for(const key of ['includeFacts','includeCode','includeLog'])assert.equal($('#'+key).checked,false)
}
function prepare(...attach){
 prompt=''
 for(const key of ['includeFacts','includeCode','includeLog']){
  const el=$('#'+key)
  if(attach.includes(key))assert(!el.disabled,key+' should be available')
  el.checked=attach.includes(key)
 }
 $('#briefPrepare').onclick()
 assert(prompt.length>30&&prompt.length<25000)
 return prompt
}
const mistakes={
 embedded:['step','float(value)',['60','55']],
 industrial:['update','(value[0], bool(value[1]))',['1','1','']],
 robot:['tip','(value[0],value[1] or False)',['0','0']],
 iot:['match','value or None',['a/#/c','a/b/c']]
}
for(const [id,[fn,wrong,fields]] of Object.entries(mistakes)){
 c.state=c.emptyProgress()
 const p=c.projectSource(id)
 const draft=p.solution+`\n# private_draft\n_original = ${fn}\ndef ${fn}(*args):\n    value = _original(*args)\n    return ${wrong}\n`
 const output='private_log\n'+py(draft+'\n'+p.harness)
 const ide=c.state.ide[id]={code:draft,run:{code:draft,output,error:''}}
 const results=c.studioRecord(id)
 assert(results&&!results.all,'Formal tests must reject incorrect types in '+id)
 const obs=b.read([fields],{output:py(draft+'\n'+b.harness(id,[fields]))})[0]
 const measured=b.measure(id,fields,obs)
 assert(!measured.pass&&measured.error)
 c.state.bench[id]={fields,cases:[fields],runs:[measured]}
 c.state.labs[id]='earlier_lab'
 c.state.lessonNotes[id+'/3']='private_note'
 choose('studio/'+id+'/bench',id)
 const none=prepare()
 assert(none.includes(c.projects[id].goal))
 assert.doesNotMatch(none,/private_|earlier_lab|自定义用例|当前项目验收/)
 const facts=prepare('includeFacts')
 assert(facts.includes(results.passed+'/'+results.count))
 assert(facts.includes(b.parse(id,fields).call))
 assert(facts.includes(measured.error))
 assert.doesNotMatch(facts,/private_|earlier_lab/)
 assert.match(prepare('includeLog'),/private_log/)
 assert.doesNotMatch(prepare('includeLog'),/private_draft|private_note|自定义用例/)
 assert.match(prepare('includeCode'),/private_draft/)
 assert.doesNotMatch(prepare('includeCode'),/private_log|private_note|自定义用例/)
 const readme=c.readmeDraft(id)
 assert.match(readme,/函数自测单独统计/)
 assert.doesNotMatch(readme,/private_|earlier_lab|请检查返回类型/)
 if(id==='robot'){
  assert.match(facts,/120 mm 和 80 mm/)
  assert.doesNotMatch(facts,/210 mm|90 mm/)
 }
 if(id==='industrial')assert.match(facts,/连续两次/)
 if(id==='embedded')assert.match(facts,/250 格/)
 if(id==='iot')assert.match(facts,/编号列表/)
 $('#aiGoal').value=0;$('#aiGoal').onchange()
 assert($('#includeFacts').disabled&&$('#includeCode').disabled&&$('#includeLog').disabled)
 assert.match(prepare(),/辅导一课/)
 assert(prepare().includes(c.moduleLessons(id)[3].intro))
 // Changed source and older test format are independently invalid.
 ide.code+='\n# new edit'
 c.state.bench[id].runs=[]
 choose('studio/'+id,id)
 assert($('#includeLog').disabled)
 assert.match(prepare('includeFacts'),/待重测/)
 assert.doesNotMatch(prepare('includeFacts'),/private_|请检查返回类型/)
 ide.run={code:ide.code,output:'old_result',error:''}
 assert(!c.studioRecord(id))
 assert.doesNotMatch(c.evidenceFor(id).join('\n'),/待重测|old_result|当前项目验收/,'A stale result cannot be attached as current proof')
 assert.match(c.readmeDraft(id),/待重测/)
 assert.doesNotMatch(prepare('includeFacts'),/old_result/)
}
c.state=c.emptyProgress()
Object.assign(c.state.drafts,{
 industrial:{hi:80,lo:75,t:4,series:[78,80,84,74,74]},
 embedded:{f:500,d:35,ref:[250,35]},
 robot:{a:[0,0],poses:[]},
 iot:{filter:'factory/+/+/temp',topic:'factory/line0/room1/temp'}
})
for(const [id,re] of Object.entries({industrial:/1 s 触发.*3 s 恢复/,embedded:/700 μs.*1400 μs/,robot:/120 mm、90 mm.*210, 0/,iot:/发布 .*room1.*匹配/})){
 c.state.labs[id]='previous_lab_'+id
 c.state.ide[id]={code:'private_code'}
 choose('lab/'+id,id,3,2)
 assert($('#includeCode').disabled)
 assert.doesNotMatch(prepare(),/previous_lab_|private_code|当前仿真快照|room1/)
 assert.match(prepare('includeFacts'),re)
 assert.doesNotMatch(prompt,/previous_lab_|private_code|当前项目验收/)
 c.diagnostic()
 assert.match(dialog,re)
 assert(c.evidenceFor(id).some(x=>x.includes('历史记录 · previous_lab_')))
}
c.state.drafts.industrial.t=1
assert.doesNotMatch(c.currentLab('industrial',c.state.drafts.industrial),/3 s 恢复/)
c.state.drafts.industrial={hi:80,lo:75,t:22,series:null}
assert.match(c.currentLab('industrial',c.state.drafts.industrial),/4 s 触发.*13 s 恢复.*17 s 触发.*21 s 恢复/)
c.state.drafts.iot.topic='factory/\u0000/room1/temp'
assert.match(c.currentLab('iot',c.state.drafts.iot),/输入无效/)
c.state.topicDraft.aicoach=c.AIReview.clean({idx:1})
c.state.repairs.aicoach={code:'private_repair'}
$('#auditCode').value='private_audit'
choose('workshop/aicoach','aicoach',3,1)
assert.match(prepare(),/def decode/)
assert.match(prompt,/rpm/)
assert.doesNotMatch(prompt,/private_/)
assert.match(prepare('includeCode'),/private_audit/)
assert.doesNotMatch(prompt,/private_repair/)
choose('fix/aicoach','aicoach',1,1)
assert.match(prepare('includeCode'),/private_repair/)
assert.doesNotMatch(prompt,/private_audit|def decode/)
for(const t of c.topicList()){
 const draft=t.clean(t.id==='ik'?{x:120,y:90}:t.id==='modbus'?{tab:3,custom:'0002 0001'}:{})
 c.state.topicDraft[t.id]=draft
 choose('workshop/'+t.id,t.id,3,0)
 assert.match(prepare('includeFacts'),/最近实验快照/)
 assert.doesNotMatch(prompt,/undefined|NaN|private_/)
 if(t.id==='modbus')assert.match(prompt,/0002 0001/)
}
// Keep optional work orders independent of the saved inspection exercise.
c.location.hash='#workshop/mes'
Object.assign($('#mesQuery'),{dataset:{workOrder:'true'},value:'SELECT id FROM works;'})
const order=c.aiMaterial('mes',3,0)
assert.match(order.body,/当前任务　查未完工/)
assert.equal(order.details.length,0)
assert.equal(order.src,'SELECT id FROM works;')
$('#mesQuery').dataset.workOrder='false'
assert.ok(c.aiMaterial('mes',3,0).details.length)
assert.match(c.labSnapshot('pi',{target:65,kp:1,ki:0.5,guard:true}),/65 °C（自由试验）/)
assert.match(c.labSnapshot('pi',{kp:1,ki:0.5,guard:true}),/目标温度 70 °C，Kp/)
// Advice must fit the current controls and the selected task, even at an endpoint.
for(const [id,draft,pattern] of [
 ['embedded',{f:1000},/降低 100 Hz/],
 ['robot',{a:[180,145]},/减小 10°/],
 ['industrial',{hi:80,lo:72},/提高 1 °C/],
 ['pi',{ki:1},/降低 0.05/],
 ['adc',{configs:[[40,8,16]],mode:0},/缩短一个点/],
 ['ik',{x:-220},/向内/],
 ['can',{idx:0},/11 位/],
 ['modbus',{tab:3},/只切换字序/],
 ['aicoach',{idx:1},/0x8000/],
 ['aiml',{done:true},/更多独立批次/]
]){
 assert.match(c.experimentAdvice(id,draft),pattern)
}
const decoder=c.topicOf('modbus')
for(const [tab,unit] of [[0,'rpm'],[1,'°C'],[2,'件']])assert(c.labSnapshot('modbus',decoder.clean({tab})).includes(unit))
const can=c.topicOf('can')
assert.match(c.labSnapshot('can',can.clean({idx:1,sample:1})),/04 02 43.*0\.25 rpm/)
c.state.focus='industrial'
for(const id of ids){
 c.location.hash='#start/'+id
 assert.equal(c.aiDirection(),id)
 c.aiKit(1)
 const task=c.FirstLab.cases[id]
 assert(prompt.includes(task.observe))
 assert(!prompt.includes(task.explain)&&!prompt.includes(task.takeaway)&&!prompt.includes(task.evidence))
}
c.location.hash='#study/ik/1'
assert.equal(c.aiDirection(),'robot')
c.location.hash='#ai';c.state.focus='';c.state.last='studio/iot'
assert.equal(c.aiDirection(),'iot')
console.log('AI 提问与四条路线、四项实验、八个专题、自测与验收及入门挑战一致。默认不附加记录、代码和日志。')
for(const id of ids){
 c.state=c.emptyProgress()
 c.state.ide[id]={code:'draft_is_private'}
 c.state.labs[id]='historical_trial'
 choose('studio/'+id,id,5)
 for(const key of ['includeFacts','includeCode','includeLog'])assert.equal($('#'+key).disabled,true)
 const training=prepare()
 assert.match(training,/只出测试输入/)
 assert.match(training,/不要给预期输出/)
 assert.doesNotMatch(training,/draft_is_private|historical_trial|应为 \(200, 0\)|以下是我勾选/)
}
for(const text of ['AUTHORIZATION: Bearer example','password=example','api_key = example','密钥：请勿复用'])assert.equal(c.reviewBriefText(text),'credential')
for(const text of ['用什么数据衡量查全率？','在 0 到 10 秒之间，阈值从 15 到 40。','查看 https://example.org/articles/long-path-for-example-about-python-problems'])assert.equal(c.reviewBriefText(text),'')
const preview=vm.createContext({TextEncoder,URL,window:{},icon:()=>'',dialog:()=>{},modal:{addEventListener(){}},$:k=>nodes[k]??={}})
vm.runInContext(fs.readFileSync(path.join(dist,'ai.js'),'utf8'),preview)
let copied=0,downloaded=0,ran=0
preview.navigator={clipboard:{writeText(){copied++}}}
preview.download=()=>{downloaded++}
preview.window.LanguageModel={create(){ran++}}
$('#briefText').focus=()=>{}
preview.modelBrief('api_key=example')
assert.equal($('#briefRisk').hidden,false)
$('#briefCopy').onclick()
$('#briefSave').onclick()
$('#nativeRun').onclick()
assert.equal(copied+downloaded+ran,0)
$('#briefText').value='请解释传感器数据的单位'
$('#briefText').oninput()
assert.equal($('#briefRisk').hidden,true)
$('#briefSave').onclick()
$('#briefCopy').onclick()
assert.equal(downloaded,1)
assert.equal(copied,1)
console.log('先预测再核对 · 四方向不附记录 · 凭据提醒及复制、下载、模型按钮复核通过')
