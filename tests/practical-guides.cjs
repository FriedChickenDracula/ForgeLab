'use strict';
// Offline only. Test published script order, exercise destinations and numerical examples.
const assert=require('node:assert/strict');
const fs=require('node:fs'),path=require('node:path'),vm=require('node:vm');
const read=file=>fs.readFileSync(path.resolve(__dirname,'../dist',file),'utf8');
const isolated={};
vm.runInNewContext(read('practical-guides.js'),{window:isolated});
assert.deepEqual(Object.keys(isolated),['PracticalGuides']);
const ctx=vm.createContext({TextDecoder,TextEncoder,URL});
ctx.window=ctx;
for(const [,src] of read('index.html').matchAll(/<script defer src="([^"]+)"/g)){
 const code=read(src);
 vm.runInContext(src==='app.js'?code.split('const ids=Object.keys(routes)')[0]:code,ctx,{filename:src});
}
ctx.ids=Object.keys(ctx.courses);
ctx.state=ctx.emptyProgress();
const api=ctx.GuideDesk,all=Array.from(api.all()),data=Array.from(ctx.PracticalGuides);
assert.equal(JSON.stringify(data),JSON.stringify(isolated.PracticalGuides));
const probes={
 'plc-interlock':'正反转互锁','pulse-phase':'采样相位与短脉冲','delay-confirm':'连续计时的延时报警',
 'pwm-average':'PWM 的平均电压','poll-or-irq':'轮询中断响应','uart-text':'串口输出乱码',
 'adc-volts':'ADC 码值转电压','can-dominant':'差分电压怎样决定显性位','can-id':'CAN 报文的节点地址',
 'can-endian':'车速大小端','can-scale':'抓包中物理值换算','can-response':'CAN 链路应答与应用响应'
};
assert.deepEqual(data.map(x=>x.slug).sort(),Object.keys(probes).sort());
const bySlug=Object.fromEntries(data.map(r=>[r.slug,r]));
const normalize=s=>s.normalize('NFKC').toLowerCase().replace(/[\s。!，,.?]/g,'');
const fields=['slug','unit','title','terms','body','tryIt','question','answer','source','url'].sort();
const search=Array.from(api.searchRows());
const escape=vm.runInContext('escapeText',ctx);
let html='';
Object.assign(ctx,{frame:s=>{html=s},link:p=>'<a href="#'+p+'"></a>',crumbs:()=>''});
for(const row of data){
 const {slug,unit,title,terms,body,tryIt,question,answer,source,url}=row;
 assert.deepEqual(Object.keys(row).sort(),fields);
 assert.match(slug,/^[a-z]+(?:-[a-z0-9]+)+$/);
 assert.match(unit,/^(industrial|embedded|adc|can)\/[0-3]$/);
 const [course,index]=unit.split('/');
 assert.ok(ctx.moduleLessons(course)[index]?.title,slug+' lesson');
 assert.match(title,/？$/);assert.match(question,/？$/);
 assert.ok(Array.isArray(terms)&&terms.length>=3&&terms.every(s=>typeof s==='string'&&s.trim()));
 assert.equal(new Set(terms.map(normalize)).size,terms.length,slug+' terms');
 assert.ok(body.length<=220&&(body.match(/[\u3400-\u9fff]/g)||[]).length>=120,slug+' body');
 assert.ok(tryIt.length>=30&&question.length>=12&&answer.length>=20&&source.length>=8,slug+' practice');
 for(const key of ['slug','title','question'])assert.equal(all.filter(g=>normalize(g[key])===normalize(row[key])).length,1,slug+' unique '+key);
 const target=new URL(url);
 assert.ok(target.protocol==='https:'&&target.pathname.length>1&&!target.username&&!target.password);
 assert.equal(api.find(title)?.slug,slug);
 assert.equal(api.find(probes[slug])?.slug,slug,probes[slug]);
 const href='guide/'+slug,result=search.find(x=>x[0]===href);
 assert.ok(result&&!result.join(' ').includes(answer),slug+' search');
 assert.ok(api.preview(unit).includes('#'+href),slug+' lesson guide');
 api.show(slug);
 const disclosure=html.match(/<details><summary>[^<]+<\/summary>([\s\S]*?)<\/details>/);
 assert.ok(disclosure?.[1].includes(escape(answer))&&!html.replace(disclosure[0],'').includes(escape(answer)),slug+' hidden answer');
 for(const s of [body,tryIt,question,source,url])assert.ok(html.includes(escape(s)),slug+' visible '+s);
 const {lesson,work}=api.destinations(row);
 assert.ok(html.includes('href="#'+lesson+'"')&&html.includes('href="#'+work+'"'),slug+' routes');
}
assert.equal(api.destinations(bySlug['uart-text']).work,'capture');
function answerHas(slug,...parts){
 for(const part of parts)assert.ok(bySlug[slug].answer.includes(String(part)),slug+' expected '+part);
}
// One active state, stop priority and no simultaneous start from rest.
let state='停止';
const transitions=['正向',null,'反向','停止','双向','反向'].map(request=>{
 if(request==='停止')state='停止';
 else if(state==='停止'&&['正向','反向'].includes(request))state=request;
 return state;
});
answerHas('plc-interlock',transitions.join('、'));
assert.match(bySlug['plc-interlock'].body,/虚拟指示灯/);
const samples=(dt,t)=>Array.from({length:5},(_,k)=>k*dt).filter(s=>s>=t&&s<t+5);
assert.deepEqual([samples(12,3),samples(12,9),samples(6,3),samples(6,9),samples(6,.5)],[[],[12],[6],[12],[]]);
answerHas('pulse-phase','甲漏掉','乙在 12 ms','甲在 6 ms','0.5 到 5.5 ms');
function countAlarms(dt,t){
 const hits=samples(dt,t);
 const trace=Array.from({length:5},(_,k)=>hits.includes(k*dt)?82:74);
 return ctx.alarmModel(trace,81,76).events.filter(e=>e.active).length;
}
assert.deepEqual([countAlarms(12,3),countAlarms(12,9),countAlarms(6,3),countAlarms(6,9)],[0,1,1,1]);
answerHas('pulse-phase','各触发一次告警');
function timer(strict){
 let start=null,active=false,changes=[];
 [1,1,0,1,1,1,1,1,0].forEach((x,i)=>{
  const t=i/2;
  start=x?(start??t):null;
  const next=start!==null&&(strict?t-start>1.5:t-start>=1.5);
  if(active!==next)changes.push(t);
  active=next;
 });
 return changes;
}
assert.deepEqual(timer(false),[3,4]);assert.deepEqual(timer(true),[3.5,4]);
answerHas('delay-confirm','3 秒首次报警','4 秒解除','3.5 秒');
// Replay both settings using the actual PWM readouts.
const nodes={};
Object.assign(ctx,{
 document:{querySelector:s=>nodes[s]??={style:{setProperty(){}}}},takeLabDraft(){},renderBench(){},graphFrame(){},readout(){},rangeControl(){}
});
ctx.embeddedLab({},()=>{},null,{f:250,d:37});
for(const d of [37,62]){
 nodes['#duty'].value=d;
 nodes['#duty'].oninput();
 const pulse=4*d/100;
 assert.equal(nodes['#high'].textContent,pulse.toFixed(2)+' ms');
 assert.equal(nodes['#voltage'].textContent,(3.3*d/100).toFixed(3)+' V');
 answerHas('pwm-average',nodes['#high'].textContent,nodes['#voltage'].textContent,(1.8<pulse?3.3:0)+' V');
}
for(const t of [13.5,15.7])answerHas('poll-or-irq',Math.ceil(t/4)*4+' ms',(t+.8).toFixed(1)+' ms');
const bytes=Buffer.from('37360a37380a','hex');
assert.ok(bySlug['uart-text'].tryIt.includes(bytes.toString('hex').match(/../g).join(' ').toUpperCase()));
const readings=Array.from(ctx.parseCapture(bytes.toString('ascii')).rows,r=>r.v);
assert.deepEqual(readings,[76,78]);
answerHas('uart-text',readings.join(' 和 '),'8 和 7','偶校验');
for(const bits of [10,4]){
 const sample=ctx.topicADC.model(0,[80,bits,1]).rows[1];
 assert.equal(sample.t,.0125);
 assert.equal(sample.raw,bits===10?652:10);
 answerHas('adc-volts',sample.input.toFixed(4)+' V',sample.v.toFixed(4)+' V');
}
const race=ctx.topicCAN.arb(0x2c1,0x2a7);
assert.equal(race.winner,'B');
answerHas('can-dominant',race.A,race.B,'b'+race.bit,'甲退出');
const stream=[0x2f4,0x2f2,0x2f4];
for(const ids of [[0x2f2],[0x2f2,0x2f4]])answerHas('can-id',stream.filter(x=>ids.includes(x)).length+' 帧');
const payload=Buffer.from([0x28,0x03]);
for(const n of [payload.readUInt16LE(),payload.readUInt16BE()])answerHas('can-endian',n,n*.125+' km/h');
answerHas('can-scale',0xd2,0xd2*.2-25+' °C','0xFF');
const replies=[{t:112,seq:5},{t:138,seq:6}],elapsed=replies.find(e=>e.seq===6).t-100;
answerHas('can-response',elapsed+' ms','晚了 '+(elapsed-30)+' ms','没有应答槽记录');
console.log('实践问答通过 · '+data.length+' 篇 · 课程入口、来源、检索、答案折叠、时序和数值核算');
