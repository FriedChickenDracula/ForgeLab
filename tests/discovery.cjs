'use strict';
const assert=require('node:assert/strict');
const fs=require('node:fs');
const path=require('node:path');
const vm=require('node:vm');
const root=path.join(__dirname,'..','dist');
const read=f=>fs.readFileSync(path.join(root,f),'utf8');
const ctx=vm.createContext({TextEncoder,TextDecoder});
ctx.window=ctx;
for(const [,name] of read('index.html').matchAll(/<script defer src="([^"]+)"/g)){
 const js=read(name);
 if(name==='app.js'){
    vm.runInContext(js.split('const ids=Object.keys(routes)')[0],ctx);
    ctx.ids=Object.keys(ctx.courses);ctx.state=ctx.emptyProgress();
    vm.runInContext(js.slice(js.indexOf('function search(){'),js.indexOf('function theory(id)')),ctx);
 }else vm.runInContext(js,ctx,{filename:name});
}
const api=vm.runInContext('catalogSearch',ctx);
let index;
ctx.openCatalogSearch=rows=>{index=api.build(rows)};
ctx.search();
assert.ok(index.length>130);
assert.equal(new Set(index.map(e=>e.href)).size,index.length);
assert.equal(api.match(index,'').length,4);
for(const [q,target] of [
 ['ｐＷＭ调光','embedded'],['duty cycle','embedded'],['电机报警实验','industrial'],['sql 查询实验','mes'],
 ['手臂逆解','ik'],['can 总线','can'],['占空率','embedded'],['inverse kinematics','ik'],
 ['工业物联网实训','iot'],['mod bus 字序','modbus'],['控制温度 pi','pi'],['k 近邻','aiml'],
 ['上机任务','plan'],['备份','me'],['工程文档','docs'],['我要找错题','practice/mistakes']
]){
 const result=api.match(index,q);
 assert.ok(result.slice(0,3).some(r=>r.href.includes(target)),q+': '+result.slice(0,3).map(r=>r.href));
}
for(const query of ['candy','pizza','天气预报','周末电影','__proto__','[]()|.*',')))<div>']){
 assert.equal(api.match(index,query).length,0,query);
}
for(const [category,pattern] of Object.entries(api.filters)){
 const entries=api.match(index,'',category);
 assert.ok(entries.length>0);
 assert.ok(entries.every(r=>pattern.test(r.href)));
}
ctx.state.lessonNotes['industrial/1']='复核台架数据 localnotedemo的结果';
assert.equal(api.match(index,'localnotedemo').length,0);
const privateNotes=api.match(api.notes(),'台架数据','我的笔记');
assert.equal(privateNotes.length,1);
assert.equal(privateNotes[0].href,'lesson/industrial/1');
console.log('Local search OK • '+index.length+' destinations • aliases, filtering and private notes');
// Sentences with incidental vocabulary should still point to an actionable
// lesson. For a best-effort related match we show what was actually matched.
const phrases=[
 ['板子上高低电平反过来，如何让板载灯点亮','lesson/embedded/0'],
 ['脉冲宽度调制的亮度怎样才能变化','lesson/embedded/2'],
 ['判断压力变送器的零点漂移，标定值怎么用','ticket/industrial'],
 ['一条温度警报点了 ACK，是不是已经恢复了','lesson/industrial/3'],
 ['报文一直在更新但是仪表信息过期了','study/can/2'],
 ['如何找出用了同一批来料的下游成品','study/mes/2'],
 ['夹爪角度没错，工具中心点有偏移','ticket/robot'],
 ['已知位置怎么反求机械手臂的两组角度','study/ik/0'],
 ['我有三份 CSV 温度记录要导入','capture'],
 ['断网之后补发，导致同一批重复计件','ticket/iot'],
 ['想把旧电脑上的学习记录导到另一台电脑','me']
];
for(const [q,expected] of phrases){
 const result=api.match(index,q);
 assert.ok(result.slice(0,3).some(r=>r.href===expected),q+' '+result.slice(0,3).map(r=>r.href));
}
for(const q of ['找不到灯泡了','帮忙推荐 Java Spring Boot 商城项目','固件升级之后开不了机','给猫起个名字','通知公告','绘制海报','图像风格迁移']){
 assert.deepEqual(api.match(index,q).length,0,q);
}
assert.ok(!api.match(api.notes(),'PWM','我的笔记').some(x=>x.related));
console.log('Sentence queries, unrelated searches and local-note isolation verified.');

assert.match(api.advisory('跳过现场验证，能直接把仿真逻辑部署到产线吗'),/不能代替现场/);
assert.match(api.advisory('完整生产日志可以直接给模型吗'),/脱敏/);
assert.equal(api.advisory('PLC 扫描周期'),'');
assert.equal(api.advisory('如何用测试集验证模型'),'');
assert.equal(api.advisory(''),'');

for(const [term,href] of [
 ['复习日历','transfer'],['到期间隔复测','transfer'],['怎么导出学习报告','me'],['平台怎么用，有帮助文档吗','plan']
])assert.equal(api.match(index,term)[0]?.href,href,term);

for(const [term,first] of [
 ['怎么用 SQL 查未完工的工单','workshop/mes'],
 ['订阅 demo/a/+，能收到 demo/a/b/c 吗','lab/iot'],
 ['测试登录页时输错密码，负向用例怎么写','guide/ai-test-inputs'],
 ['生产工单的计划数量在哪里看','workshop/mes']
])assert.equal(api.match(index,term)[0]?.href,first,term);
