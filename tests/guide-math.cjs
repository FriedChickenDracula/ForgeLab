'use strict';
const assert=require('node:assert/strict');
global.window={};
global.escapeText=text=>String(text).replace(/&/g,'&amp;').replace(/</g,'&lt;');
require('../dist/guide-math.js');
const {tools,index,evaluate:run,example,prompt,card}=window.GuideLab;
assert.equal(Object.keys(tools).length,9);
for(const [slug,id] of Object.entries(index)){
 const t=tools[id],v=t.fields.map(f=>f.value);
 const r=run(id,v);
 assert.ok(card(slug).includes(t.title)&&!card(slug).includes(r.out));
 for(const x of ['',' ','NaN','Infinity','1aZ','<script>','0x1234']){
   assert.throws(()=>run(id,[x,...v.slice(1)]));
 }
}
let trials=0;
for(let dt=1;dt<=20;dt++)for(let width=1;width<=20;width++)for(let start=0;start<=30;start++){
 let observed=0;
 for(let t=0;t<start+width;t+=dt)if(t>=start)observed++;
 assert.equal(run('pulse',[dt,start,width]).count,observed);
 trials++;
}
for(let n=1;n<=13;n++){
 const size=2**n;
 let last=0;
 for(let v=0;v<size;v++){
   const bin=run('adc',[n,3.3,v]);
   assert.equal(bin.lo,last);
   assert.ok(bin.hi>last);
   last=bin.hi;
   trials++;
 }
 assert.equal(last,3.3);
 assert.throws(()=>run('adc',[n,3.3,size]));
}
for(let a=0;a<2048;a+=17)for(let b=0;b<2048;b+=31){
 const {bit}=run('vote',[a.toString(16),b.toString(16)]);
 assert.equal(bit,a===b?null:Math.floor(Math.log2(a^b)));
 trials++;
}
for(const d of [0,1,30,50,75.5,100])for(const f of [1,10,1000,50000]){
 const r=run('pwm',[5,d,f]);
 assert.ok(Math.abs(r.width*f-10*d)<1e-9);
 assert.ok(Math.abs(r.avg-.05*d)<1e-9);
}
for(const [d,c] of [[0,'inner'],[10,'edge'],[23,'inside'],[50,'edge'],[52,'outer']]){
 assert.equal(run('reach',[20,30,d]).code,c);
 assert.equal(run('reach',[30,20,d]).code,c);
}
assert.equal(run('speed',[-3,4,50,100]).exceeds,false);
assert.equal(run('speed',[3,-4,50,99]).exceeds,true);
assert.throws(()=>run('speed',[1,1,0,7]));
assert.equal(run('order',['0xff','12']).little,0x12ff);
assert.equal(run('order',['0xff','12']).big,0xff12);
assert.equal(run('scale',['80',.5,-50]).value,14);
assert.equal(run('matrix',[100,1,0,0]).fn,1);
assert.match(run('matrix',[100,1,0,0]).out,/精确率 未定义/);
assert.throws(()=>run('matrix',[100,90,8,11]));
for(const [slug,q,value] of [
 ['adc-volts','10 位 ADC，基准 2.5 V，读出 256','0.625'],
 ['arm-inner','两根杆长 50 和 30 mm，目标距离为 70 mm，能碰到吗','可到达'],
 ['can-dominant','CAN 标准数据帧 0x401 和 0x291 仲裁','B 获得'],
 ['pwm-flicker','PWM 设成 1 kHz、25% 占空比，高电平持续多久？','250 μs'],
 ['pwm-average','占空比 10%，频率 200Hz 的脉宽','0.5 ms'],
 ['pwm-counter','2.5 千赫兹的 PWM，脉宽是几毫秒，占空比 30%','0.12 ms'],
 ['can-scale','无符号 0x72，系数 0.25，偏移 -2.5','26']
]){
 const r=example(slug,q);
 assert.ok(r?.r.out.includes(value),q);
 const html=prompt(slug,q);
 assert.ok(html.includes('<details>')&&!html.split('<details>')[0].includes(value+' V'));
 assert.ok(html.split('</summary>')[1].includes(value));
 assert.equal(prompt(slug,'考试只要提示。'+q),'');
}
for(const [slug,q] of [
 ['pwm-counter','PWM 占空比 5% 1 MHz 反相脉宽？'],
 ['pwm-counter','PWM 占空比 -5% 1 kHz 脉宽？'],
 ['pwm-average','PWM 占空比 10% 200Hz 平均电压'],
 ['pwm-counter','PWM 占空比 200% 1 kHz 脉宽？'],
 ['can-scale','有符号数 0xFF 系数 2 偏移 1'],
 ['arm-inner','两根杆长 20 和 15 厘米，距离 9 mm'],
 ['adc-codes','12位 ADC 读出 1530'],
 ['can-format','标准帧 0x102 和扩展帧 0x100 仲裁'],
 ['can-format','标准帧 0x800 和 0x200 仲裁']
])assert.equal(prompt(slug,q),'');
console.log(`Guide labs OK · 9 tools · ${trials} sweep cases · rounding, bounds and selective calculation prompts`);
