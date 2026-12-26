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
const r=c.AIReview
for(const scenario of r.scenario)for(const variant of ['code','fixed']){
 const raw=execFileSync(process.env.FORGELAB_PYTHON || 'python3',['-c',r.script(scenario,scenario[variant])],{encoding:'utf8'})
 const rows=r.parse(scenario,raw)
 assert.equal(rows.length,6)
 assert(rows.every(Boolean))
 assert.equal(rows.every(x=>x.ok),variant==='fixed')
}
const review=r.clean({idx:1,list:r.scenario.map(x=>({code:x.fixed,fail:3,actual:'81',signed:true,note:'已核对边界并修正错误实现'}))})
assert(review.done)
const all=c.emptyProgress()
for(const t of c.topicList()){
 let d=t.clean(t.id==='ik'?{x:120,y:90}:t.id==='aicoach'?review:{})
 assert(d,t.id)
 assert.equal(typeof c.labSnapshot(t.id,d),'string')
 all.topicDraft[t.id]=d
}
all.docs.industrial=c.AIDocs.clean({})
all.last='docs/industrial'
for (const version of [4,5]){
 const got=c.parseBackup(JSON.stringify({application:'ForgeLab',version,data:all}))
 assert.deepEqual(JSON.parse(JSON.stringify(got)),JSON.parse(JSON.stringify(all)))
}
console.log('Teacher retrieval and intent tests passed, 24 candidate/reference executions, four directions, eight workshops and backup OK.')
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
