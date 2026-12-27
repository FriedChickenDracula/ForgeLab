'use strict';
// node tests/field-guides.cjs — all checks use local lessons and models.
const fs=require('node:fs'),path=require('node:path'),vm=require('node:vm');
const assert=require('node:assert/strict');
const read=f=>fs.readFileSync(path.resolve(__dirname,'../dist',f),'utf8');
const isolated={};
vm.runInNewContext(read('field-guides.js'),{window:isolated});
assert.deepEqual(Object.keys(isolated),['FieldGuides']);
const ctx=vm.createContext({TextEncoder,TextDecoder,URL});
ctx.window=ctx;
const run=src=>vm.runInContext(src,ctx);
let html='';
for(const [,file] of read('index.html').matchAll(/<script defer src="([^"]+)"/g)){
 if(file==='app.js'){
  run(read(file).split('const ids=Object.keys(routes)')[0]);
  ctx.ids=Object.keys(ctx.courses);
  ctx.state=ctx.emptyProgress();
  break;
 }
 vm.runInContext(read(file),ctx,{filename:file});
}
Object.assign(ctx,{crumbs:()=>'',frame:s=>{html=s},link:p=>'<a href="#'+p+'"></a>'});
const rows=Array.from(ctx.FieldGuides);
assert.equal(rows.length,26);
assert.equal(JSON.stringify(rows),JSON.stringify(isolated.FieldGuides));
const bySlug=Object.fromEntries(rows.map(r=>[r.slug,r]));
const visible=Array.from(ctx.GuideDesk.all());
for(const field of ['slug','title','question'])assert.equal(new Set(visible.map(r=>r[field])).size,visible.length,field);
const searchPaths=new Set(ctx.GuideDesk.searchRows().map(([href])=>href));
const normalize=x=>x.normalize('NFKC').replace(/[\s，。、？?!]/g,'').toLowerCase();
const existingChecks=new Set(ctx.readingCatalog().map(r=>normalize(r.check[0])));
const required=['slug','unit','title','terms','body','tryIt','question','answer','source','url'];
const expectUnits=new Set(['embedded','can','adc','industrial','pi','mes','iot','modbus']);
for(const row of rows){
 const {slug,unit,title,terms,body,tryIt,question,answer,source,url}=row;
 for(const k of required)assert.ok(Object.hasOwn(row,k),slug+' · '+k);
 assert.match(slug,/^[a-z]+(?:-[a-z0-9]+)+$/);
 assert.match(unit,/^[a-z]+\/[0-3]$/);
 const [module,n]=unit.split('/');
 assert.ok(expectUnits.has(module)&&ctx.moduleLessons(module)[+n]?.title,unit);
 assert.match(title,/？$/);
 assert.match(question,/？$/);
 assert.ok(Array.isArray(terms)&&terms.length>=3&&terms.every(s=>typeof s==='string'&&s.trim()));
 assert.equal(new Set(terms).size,terms.length,slug+' unique terms');
 assert.ok(body.length<=220&&(body.match(/[\u3400-\u9fff]/g)||[]).length>=120,slug+' body');
 assert.ok(tryIt.length>=30&&question.length>=12&&answer.length>=20&&source.length>=8,slug+' prompt');
 assert.ok(!existingChecks.has(normalize(question)),slug+' unique question');
 assert.doesNotMatch([title,body,tryIt,answer,question].join(' '),/<\/?\w+\b|TODO|FIXME/);
 const target=new URL(url);
 assert.equal(target.protocol,'https:');
 assert.ok(target.pathname.length>1&&!target.username&&!target.password&&!target.host.endsWith('.invalid'));
 assert.equal(ctx.GuideDesk.find(title)?.slug,slug,slug+' title lookup');
 assert.ok(searchPaths.has('guide/'+slug));
 assert.ok(ctx.GuideDesk.preview(unit).includes('#guide/'+slug));
 ctx.GuideDesk.show(slug);
 const esc=run('escapeText'),detail=html.match(/<details><summary>[^<]+<\/summary>([\s\S]*?)<\/details>/);
 assert.ok(detail?.[1].includes(esc(answer)),slug+' answer must require disclosure');
 assert.ok(!html.replace(detail[0],'').includes(esc(answer)),slug+' answer leaked');
 for(const s of [body,tryIt,question,source,url])assert.ok(html.includes(esc(s)),slug+' missing '+s);
 const dest=ctx.GuideDesk.destinations(row);
 assert.ok(html.includes('href="#'+ctx.readPath(module,+n)+'"')&&html.includes('href="#'+dest.work+'"'),slug);
}
assert.deepEqual(new Set(rows.map(r=>r.unit.split('/')[0])),expectUnits);
// Verify independent examples against the same site models used by students.
function has(slug,...values){
 for(const value of values)assert.ok(bySlug[slug].answer.includes(String(value)),slug+' expected '+value);
}
const levels=[1,0,1,0,0,0,0,1,1,1];
const pressed=levels.map(v=>1-v).join('');
assert.equal(ctx.ticketData.embedded.run([3],pressed),'25 ms');
has('key-debounce','25 ms','45 ms');
has('interrupt-timing','500 ms',490+20+' ms');
const pwmHz=8000000/((7+1)*(999+1));
assert.equal(pwmHz,1000);
const onCount=Array.from({length:1000},(_,i)=>i).filter(i=>i<250).length;
assert.equal(onCount/1000,.25);
has('pwm-counter',onCount,'1 kHz');
has('pwm-breathe',2*(80-20)/5*50/1000+' 秒',500*.05+' 个周期');
has('pwm-flicker',300/20+' ms',300/500+' ms');
const arb=ctx.topicCAN.arb(0x150,0x170);
assert.equal(arb.winner,'A');
has('can-format','b'+arb.bit,'0x170');
const sample=ctx.topicADC.model(0,[40,12,1]).rows[0];
assert.equal(sample.raw,2048);
has('adc-codes',((sample.v-sample.input)*1000).toFixed(3)+' mV','1.650806 V');
assert.ok(ctx.topicADC.model(1,[40,12,4]).rms<ctx.topicADC.model(1,[40,12,1]).rms);
assert.match(bySlug['adc-range'].body,/禁止直连/);
const trace=[59.8,60.1,59.9,60.2,58,59].map(t=>t+20);
const events=ctx.alarmModel(trace,80,78).events;
assert.deepEqual(Array.from(events,e=>e.s),[1,4]);
has('heat-band',events.length+' 次','4 次');
let probe=60;
for(const source of [68,66]){
 probe+=(source-probe)/4;
 has('heat-lag',probe+' °C');
}
assert.match(bySlug['heat-fault'].answer,/故障仍锁存/);
assert.match(bySlug['plc-hold'].body,/布尔仿真/);
const latch=(run,start,stop)=>Number(!stop&&(start||run));
const steps=[];
for(const [start,stop] of [[1,0],[0,0],[1,1],[0,0]])steps.push(latch(steps.at(-1)||0,start,stop));
has('plc-hold',steps.join('、'));
assert.equal(latch(1,1,1),0);
const seed=ctx.topicMES.seeds[0];
assert.deepEqual(Array.from(seed.edges.filter(e=>e[1]==='C'),e=>e[0]),['A','B']);
has('mes-and-plc',seed.lots.find(r=>r[0]==='C')[1],'A、B');
const integral=dt=>2/dt*.5*4*dt;
assert.equal(integral(1),integral(.5));
has('pi-step',integral(.5)+' 个百分点','8 个百分点');
const first=ctx.topicPI.simulate({kp:1,ki:.5,guard:false}).out;
assert.equal(first[1].I-first[0].I,.5*first[0].err);
const ledger=[['A',3,8,0],['A',3,8,1],['B',3,8,2],['A',4,8,3]];
const counts=[[1,1,1,0],[0,0,1,0],[1,1,1,1]].map(cfg=>ctx.ticketData.iot.run(cfg,ledger));
assert.deepEqual(counts,[3,1,4]);
has('mqtt-qos',...counts.map(n=>n+' 件'));
has('mqtt-will',1.5*20+' 秒');
has('mqtt-retain','23 °C');
const address=40012-40001;
assert.equal(ctx.topicMODBUS.model.decode(ctx.topicMODBUS.model.frames[0],[address,0,0,0]).reading,1450);
has('modbus-read',address,'03','04');
const crcField=Buffer.alloc(2);
crcField.writeUInt16LE(0x3A72);
assert.equal(crcField.toString('hex'),'723a');
assert.ok(bySlug['rtu-crc'].tryIt.includes('72 3A')&&bySlug['rtu-crc'].answer.includes('甲正确'));
assert.ok(bySlug['rtu-station'].body.includes('1 到 247'));
console.log('现场问答通过 · '+rows.length+' 篇、'+expectUnits.size+' 组课程 · 关键词、来源、默认折叠、课程入口及模拟算例');
