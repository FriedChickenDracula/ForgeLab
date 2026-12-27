'use strict';
const fs=require('node:fs');
const path=require('node:path');
const vm=require('node:vm');
const assert=require('node:assert/strict');
const root=path.resolve(__dirname,'../dist');
const read=n=>fs.readFileSync(path.join(root,n),'utf8');
const ctx=vm.createContext({TextDecoder,TextEncoder});
ctx.window=ctx;
for(const [,src] of read('index.html').matchAll(/<script defer src="([^"]+)"/g)){
 let js=read(src);
 if(src==='app.js')js=js.split('const ids=Object.keys(routes)')[0];
 vm.runInContext(js,ctx,{filename:src});
}
ctx.ids=Object.keys(ctx.courses);ctx.state=ctx.emptyProgress();
const api=ctx.GuideDesk,all=api.all();
assert.ok(all.length>=40);
assert.equal(new Set(all.map(x=>x.slug)).size,all.length);
assert.equal(new Set(all.map(x=>x.title)).size,all.length);
const rows=api.searchRows();
assert.equal(rows.length,all.length+2);
for(const g of all){
 assert.match(g.slug,/^[a-z][a-z0-9-]*$/);
 assert.ok(g.terms.length>=2);
 for(const key of ['title','body','tryIt','source','question','answer'])assert.ok(g[key].trim(),g.slug+' · '+key);
 const u=new URL(g.url);
 assert.equal(u.protocol,'https:');
 assert.equal(u.username+u.password,'');
 const {lesson,title,work}=api.destinations(g);
 assert.match(lesson,/^(study|lesson)\/\w+\/\d+$/);
 assert.ok(title);
 assert.match(work,/^(?:plc|capture|ai|studio\/\w+\/bench|(?:workshop|lab|docs|ticket|project|studio)\/\w+)$/);
 assert.equal(api.find(g.title)?.slug,g.slug);
 assert.ok(rows.some(row=>row[0]==='guide/'+g.slug&&row[1]===g.title));
 assert.ok(!rows.find(row=>row[0]==='guide/'+g.slug).join(' ').includes(g.answer));
}
for(const [q,slug] of [
 ['没有标签可以做监督学习吗','labels'],['换设备之后过拟合','generalization'],
 ['标准化会发生数据泄露吗','train-only'],['全判正常却有99%准确率','rare-events'],
 ['我怎么组织 README','readme'],['实验报告里放验收依据','experiment-notes'],
 ['两个大模型说法相反怎么办','ai-disagreement'],['给AI生成代码设计反例','counterexample'],
 ['90度要转弧度吗','arm-angles'],['肩角与第二根杆相对角','arm-relative'],
 ['工作空间的内圈','arm-inner'],['atan2象限','arm-quadrants'],['整度的取整误差','arm-residual'],['雅可比矩阵降秩','arm-singularity']
])assert.equal(api.find(q)?.slug,slug,q);
for(const q of ['天气预报','电影','pi','温度','标准答案，帮我代写实验报告','__proto__'])assert.equal(api.find(q),null,q);
for(const [q,expected] of [
 ['按键去抖','key-debounce'],['机械臂够不到','arm-inner'],['机械臂逆解','arm-residual'],
 ['机器学习','rare-events'],['CAN日志','ai-disagreement'],['ADC 电压','adc-range'],['PI','pi-step']
])assert.ok(all.some(g=>g.slug===expected&&api.catalogMatch(g,q)),q);
assert.ok(!all.some(g=>g.slug.startsWith('gpio')&&api.catalogMatch(g,'PI')));
console.log(`Guide desk OK · ${all.length} references, course links, exact titles, concept and filter probes`);
