'use strict';
// Run offline with node tests/reading.cjs. Exercise the actual data, router
// parameters, search index and migration path using a small DOM substitute.
const assert=require('node:assert/strict');
const fs=require('node:fs'),path=require('node:path'),vm=require('node:vm');
const read=f=>fs.readFileSync(path.resolve(__dirname,'../dist',f),'utf8');
const ctx=vm.createContext({URL,TextDecoder,TextEncoder,Event});
ctx.window=ctx;
const run=js=>vm.runInContext(js,ctx);
for(const [,name] of read('index.html').matchAll(/<script defer src="([^"]+)"/g)){
 if(name==='app.js')run(read(name).split('const ids=Object.keys(routes)')[0]);
 else vm.runInContext(read(name),ctx,{filename:name});
}
const node=key=>({dataset:{papers:key},value:'',setAttribute(n,v){this[n]=String(v)},getAttribute(n){return this[n]},
 dispatchEvent(e){this['on'+e.type]()},focus(){this.focused=true}});
let buttons,ui;
Object.assign(ctx,{
 ids:Object.keys(ctx.courses),state:ctx.emptyProgress(),toast(){},persist(){},link:p=>p,
 frame(html){
  buttons=Object.fromEntries([...html.matchAll(/data-papers="([^"]+)"/g)].map(([,key])=>[key,node(key)]));
  ui=Object.fromEntries([...html.matchAll(/id="(reader\w+)"/g)].map(([,id])=>[id,node()]));
 },
 query(s){return s==='[data-papers="saved"]'?buttons.saved:ui[s.slice(1)]||null}
});
// The original helpers are lexical globals, so back them with the same selectors.
ctx.document={querySelector:ctx.query,querySelectorAll:s=>s==='[data-papers]'?Object.values(buttons):[]};
const api=run('readingDesk'),search=run('catalogSearch');
const all=Array.from(ctx.readingCatalog()),old=Array.from(ctx.readingList()),keys=all.map(s=>s.key);
assert.equal(old.length,53);assert.equal(all.length,75);
for(const prop of ['key','url','name'])assert.equal(new Set(all.map(s=>s[prop])).size,all.length,prop);
assert.equal(new Set(all.map(s=>s.check[0])).size,all.length);
const oldKeys=new Map(old.map(s=>[s.key,s.url]));
const get=key=>all.find(s=>s.key===key);
for(const [key,url] of oldKeys)assert.equal(get(key).url,url);
for(const s of all){
 const url=new URL(s.url);
 assert.equal(url.protocol,'https:');
 assert.ok(url.hostname.includes('.')&&!url.hostname.includes('invalid')&&!url.username&&!url.password);
 assert.match(s.key,/^[a-z]+\/\d+$/);
 assert.ok(s.guide.length>=15&&s.check.length===2&&s.check.every(t=>t.length>=10),s.key);
 assert.ok(s.related.length||api.shelves[s.id],s.key);
 if(s.first)assert.equal(get(s.first.key).name,s.first.name);
 for(const n of s.related)assert.ok(ctx.moduleLessons(s.id)[n]?.title);
 const html=ctx.sourceBlock(s);
 assert.ok(html.includes('rel="noopener noreferrer"')&&html.includes('class="reading-task"'));
 assert.ok(html.includes('href="#'+api.destination(s)[0]+'"'),s.key);
 ctx.readingRoom(...s.key.split('/'));
 assert.equal(ui.readerCount.textContent,'已定位到 1 份资料');
 assert.equal(ui.readerResults.innerHTML,html,s.key);
}
const count=()=>Array.from(ui.readerResults.innerHTML.matchAll(/class="paper panel"/g)).length;
ctx.readingRoom();
assert.equal(count(),all.length);
for(const [shelf,amount] of [['basic',18],['topics',47],['work',10]]){
 buttons[shelf].onclick();
 assert.equal(count(),amount);
}
for(const id of [...ctx.ids,...ctx.topicList().map(t=>t.id),'plc','docs']){
 ctx.readingRoom(id);
 assert.equal(ui.readerGroup.value,id);
 assert.equal(count(),all.filter(s=>s.id===id).length);
 if(api.shelves[id])continue;
 for(const [n] of ctx.moduleLessons(id).entries()){
  const html=ctx.guidedRefs({id},n);
  assert.ok(html.includes('class="reading-task"')&&html.includes('href="#library/'+id+'"'),id+'/'+n);
  for(const s of all.filter(s=>s.id===id&&s.related.includes(n))){
   assert.ok(html.includes('data-id="'+s.key+'"')||html.includes('href="#library/'+s.key+'"'),s.key);
  }
 }
}
assert.ok(ctx.guidedRefs({id:'robot'},2).indexOf(get('ik/0').name)<ctx.guidedRefs({id:'robot'},2).indexOf(get('robot/2').name));
const index=search.build(ctx.topicSearch());
for(const [q,key] of [['NASA 追溯','docs/5'],['UCLA 混叠','adc/2'],['接通延时','plc/1'],['Wokwi 按键','pins/1'],['二进制解包','binary/0'],['单调时钟','clock/0'],['CSV 文件读写','log/0']]){
 assert.ok(search.match(index,q,'资料').some(m=>m.href==='library/'+key),q);
 assert.ok(api.find(all,'all','',q,[]).some(s=>s.key===key),q);
}
ctx.readingRoom('robot','0');
ui.readerSearch.value='TON 接通延时';ui.readerSearch.oninput();
assert.equal(count(),1);
assert.equal(ui.readerResults.innerHTML,ctx.sourceBlock(get('plc/1')));
ui.readerReset.onclick();assert.equal(count(),all.length);
ui.readerGroup.value='docs';ui.readerGroup.onchange();assert.equal(count(),8);
ui.readerSearch.value='<script>';ui.readerSearch.oninput();assert.equal(count(),0);assert.doesNotMatch(ui.readerResults.innerHTML,/<script>/);
const restore=(version,pins)=>Array.from(ctx.parseBackup(JSON.stringify({application:'ForgeLab',version,data:{...ctx.emptyProgress(),readingPins:pins}})).readingPins);
assert.deepEqual(restore(4,[...oldKeys.keys()]),[...oldKeys.keys()]);
assert.deepEqual(restore(5,[...keys,keys[0],null,'robot/1','docs/999','__proto__']),keys);
ctx.readingRoom('docs');
ctx.toggleSource({},'docs/5');ctx.toggleSource({},'iot/1');
ctx.readingRoom('saved');assert.equal(count(),2);
ctx.toggleSource({},'iot/1');assert.equal(count(),1);
ctx.toggleSource({},'docs/5');assert.equal(count(),0);
assert.equal(buttons.saved.textContent,'已收藏 · 0');
// Compare representative exercises to the actual labs.
assert.equal(ctx.mqttMatch('line/+/temp','line//temp'),true);
assert.equal(ctx.mqttMatch('line/+/temp','line/A/temp/raw'),false);
assert.equal(ctx.mqttMatch('#','$SYS/status'),false);
assert.equal(ctx.mqttMatch('$SYS/#','$SYS/status'),true);
assert.equal(ctx.AIReview.scenario[0].expected([800,5]),63);
assert.equal(ctx.topicPI.simulate({kp:4,ki:.2,guard:true}).out[1].I,0);
assert.equal(ctx.topicPI.simulate({kp:4,ki:.2,guard:false}).out[1].I,10);
assert.equal(ctx.topicCAN.replay(4).age,40);
assert.deepEqual(Array.from(ctx.topicCAN.decode([0x90,1,0x41])),[100,25]);
assert.equal(new Set(ctx.topicADC.model(0,[16,10,1]).rows.map(r=>r.raw)).size,1);
assert.equal(ctx.topicIK.model.solve(120,90).branches.length,2);
assert.equal(ctx.topicMODBUS.model.decode([2,1],[10,2,1,0]).reading,65538);
assert.equal(ctx.topicMODBUS.model.decode([2,1],[10,2,0,0]).reading,131073);
assert.equal(ctx.topicMES.seeds[0].checks.filter(c=>c[1]==='B').length,0);
console.log('Reading OK · 75 original links and exercises · 40 lessons · 53 legacy keys · search, filters, bookmarks and lab checks');
