'use strict'
const fs=require('fs'),vm=require('vm'),assert=require('node:assert/strict'),{execFileSync}=require('node:child_process')
const c=vm.createContext({window:{},TextEncoder,URL})
for(let f of fs.readdirSync('dist').filter(f=>f.endsWith('.js')&&f!=='app.js'))vm.runInContext(fs.readFileSync('dist/'+f,'utf8'),c)
Object.assign(c,c.window,{ids:Object.keys(c.window.courses)})
const tutor=vm.runInContext('localTutor',c)
const test=[['PWM 占空比怎么算','embedded',2],['CAN 怎么判断过期','can',2],['精确率和召回率','aiml',2],['为什么要按批次划分训练集？','aiml',1],['机械臂逆运动学','ik',0],['怎么写提示词','aicoach',0],['如何读寄存器','modbus',0],['为什么采样会混叠','adc',1],['SQL漏检批次','mes',0],['为什么温度反复报警','industrial',2],['MQTT 的通配符怎么用','iot',2],['PID 积分饱和','pi',2]]
for(const [s,id,n] of test){const r=tutor.find(s);assert.equal(r.main?.id,id,s);assert.equal(r.main.n,n,s);assert(tutor.sections(r,'case')[0].text)}
for(const [s,i] of [['我想做题','quiz'],['考考我','quiz'],['这节课讲什么','lesson'],['只给思路提示','hint'],['举个例子','case'],['帮我安排学习计划','plan']])assert.equal(tutor.intent(s),i,s)
assert.equal(tutor.find('rosettaxyz').main,undefined)
assert.equal(tutor.find('给我提示',{id:'industrial',n:2}).main.n,2)
const r=c.AIReview,copy=obj=>JSON.parse(JSON.stringify(obj))
const run=src=>execFileSync(process.env.FORGELAB_PYTHON || 'python3',['-I','-c',src],{encoding:'utf8',timeout:3500})
const mutations=[
 'def on_time(f, duty):\n    return round(10000*duty/f+0.01)',
 'def decode(data):\n    if len(data)!=3: return None\n    return int.from_bytes(bytes(data[:2]),"little",signed=True)/4'
]
for(const [idx,s] of r.scenario.entries()){
 for(const variant of ['code','fixed','mutated']){
  const raw=run(r.script(s,variant==='mutated'?mutations[idx]:s[variant]))
  const rows=r.parse(s,raw)
  assert.equal(rows.length,12)
  assert(rows.every(Boolean))
  assert.equal(rows.every(x=>x.ok),variant==='fixed')
  if(variant==='mutated'){
   assert(rows.slice(0,6).every(x=>x.ok),'The original six probes miss the regression')
   assert(rows.slice(6).some(x=>!x.ok),'New tests must catch the regression')
  }
 }
 const malformed=r.parse(s,'FORGE_10 [true,"1"]\nFORGE_10 [true,"1"]\nFORGE_11 []')
 assert(malformed.every(x=>x===null))
}
const legacy=r.clean({idx:1,list:r.scenario.map(x=>({code:x.fixed,fail:3,actual:'81',signed:true,note:'已核对边界并修正错误实现'}))})
assert(!legacy.done)
assert(legacy.list.every(x=>x.legacy&&!x.run&&!x.signed&&!x.before&&x.actual==='81'))
assert.match(c.labSnapshot('aicoach',legacy),/旧版确认/)
const escaped=v=>String(v).replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;')
Object.assign(c,{icon:()=>'',escapeText:escaped,codeBlock:escaped,toast:()=>{}})
let saved,download,job
c.runPython=(source,filename,onProgress,done)=>{
 const current=job={source,done}
 return ()=>{current.cancelled=true}
}
c.download=(name,text)=>{download={name,text}}
const nodes={},root={querySelector:k=>(nodes[k]??={})}
const click=(op,step)=>root.onclick({target:{closest:()=>({dataset:{op,step}})}})
const type=(id,val)=>{
 const el=nodes['#'+id]??={}
 el.value=val;el.id=id;root.oninput({target:el})
}
const runCurrent=()=>{click('run');job.done({output:run(job.source)})}
const mount=()=>r.mount(root,saved,next=>{saved=copy(next)})
let dispose=mount()
for(const [idx,s] of r.scenario.entries()){
 click(null,idx)
 type('auditCode',s.code)
 runCurrent()
 const fail=saved.list[idx].fail
 assert(fail>=0)
 assert.equal(saved.list[idx].before,s.code)
 type('auditNote','先从反例手算并确认输入和单位')
 click('confirm')
 assert(!saved.list[idx].signed,'A disabled button cannot sign a failure')
 type('auditCode',mutations[idx])
 runCurrent()
 assert.equal(nodes['[data-op=confirm]'].disabled,true)
 assert.equal(nodes['#auditExtra'].open,true)
 assert.equal(saved.list[idx].fail,fail)
 assert.equal(saved.list[idx].before,s.code)
 type('auditCode','\x60\x60\x60python\n'+s.fixed+'\n\x60\x60\x60')
 runCurrent()
 assert.equal(saved.list[idx].code,s.fixed)
 assert(saved.list[idx].run.rows.every(x=>x.ok))
 assert(!saved.list[idx].signed)
 click(null,1-idx);click(null,idx)
 assert.equal(nodes['[data-op=confirm]'].disabled,false)
 dispose();dispose=mount()
 assert.equal(nodes['[data-op=confirm]'].disabled,false)
 assert.equal(nodes['#result0'].textContent,saved.list[idx].run.rows[0].v)
 type('auditNote','<script>不应成为 Markdown 脚本</script>\n\n已手算边界')
 click('confirm')
 assert(saved.list[idx].signed)
}
const review=copy(saved)
assert(review.done)
assert.match(review.summary,/24 组/)
assert.equal(review.list[1].run.rows[0].v,'0.0')
click('download')
assert.equal(download.name,'AI代码审查.md')
for(const s of r.scenario){
 for(const variant of ['code','fixed'])assert(download.text.includes(s[variant].replace(/^/gm,'    ')))
}
assert.match(download.text,/实际 0\.0/)
assert.match(download.text,/实际 None/)
assert.doesNotMatch(download.text,/^<script>/m)
dispose();dispose=mount()
assert.equal(nodes['#result0'].textContent,'0.0','Stored actual values must not be replaced with expected values')
click('run')
const old=job
type('auditCode',mutations[1])
assert(old.cancelled)
old.done({output:run(old.source)})
assert(!saved.done&&!saved.list[1].signed&&!saved.list[1].run)
click('run')
const pending=job
click(null,0)
assert(pending.cancelled)
pending.done({output:run(pending.source)})
assert.deepEqual(saved.list[0],review.list[0])
dispose()
for(const edit of [
 item=>item.run.rows.pop(),item=>item.run.rows[0].v='not the observation',
 item=>item.run.code+=' ',item=>item.run.suite='old',item=>item.run.error='failed'
]){
 const stale=copy(review);edit(stale.list[0]);assert.equal(r.clean(stale).done,false)
}
const all=c.emptyProgress()
for(const t of c.topicList()){
 let d=t.clean(t.id==='ik'?{x:120,y:90}:t.id==='aicoach'?review:{})
 assert(d,t.id)
 assert.equal(typeof c.labSnapshot(t.id,d),'string')
 all.topicDraft[t.id]=d
}
all.docs.industrial=c.AIDocs.clean({})
all.last='docs/industrial'
for (const version of [4,5,6]){
 const got=c.parseBackup(JSON.stringify({application:'ForgeLab',version,data:all}))
 assert.deepEqual(JSON.parse(JSON.stringify(got)),JSON.parse(JSON.stringify(all)))
}
console.log('Teacher retrieval and intent tests passed, 72 candidate/reference probes plus revision lifecycle, four directions, eight workshops and backup OK.')
Object.assign(c,{state:all,codeBlock:s=>s})
for(const id of c.ids){
 const guide=c.projectGuide(id), sig=guide.match(/def .*?:/)[0]
 assert(c.projects[id].starter.includes(sig),id)
 assert(c.readmeDraft(id).includes('python '+c.projects[id].filename))
}
assert.equal(tutor.intent('设计测试用例时如何判断需求覆盖'),'docs')
assert.equal(tutor.intent('如何训练模型'),'lesson')
assert.equal(tutor.find('如何使用AI来学习').main.id,'aicoach')
console.log('README commands and function signatures verified.')

async function runtimeParity(){
 const {loadPyodide}=require('../dist/runtime/pyodide.js')
 const indexURL=require('node:path').resolve(__dirname,'../dist/runtime')+'/'
 const lines=[],engine=await loadPyodide({indexURL,stdout:v=>lines.push(v),stderr:v=>lines.push(v)})
 let count=0
 for(const [i,s] of r.scenario.entries()){
  for(const code of [s.code,s.fixed,mutations[i]]){
   const source=r.script(s,code)
   const globals=engine.toPy({__name__:'__main__'})
   lines.length=0
   try{
    engine.runPython(source,{globals,filename:s.fn+'.py'})
    engine.runPython('import sys\nsys.stdout.flush()\nsys.stderr.flush()')
   }finally{globals.destroy()}
   const output=lines.join('\n')
   assert(output.length<16000)
   assert.deepEqual(copy(r.parse(s,output)),copy(r.parse(s,run(source))))
   count+=s.examples.length
  }
 }
 console.log('内置 Python '+engine.runPython('import platform; platform.python_version()')+' 和本机 Python 的 '+count+' 项审查结果逐条相同。')
}
if(process.argv.includes('--runtime'))runtimeParity().catch(error=>{console.error(error);process.exitCode=1})
