'use strict';
// Offline handler checks, with an element substitute that records explicit focus calls.
const assert=require('node:assert/strict');
const fs=require('node:fs'),path=require('node:path'),vm=require('node:vm');
const source=file=>fs.readFileSync(path.join(__dirname,'../dist',file),'utf8');
let active;
function element(){
 return {dataset:{},style:{},classList:{toggle(){}},lastElementChild:{},
  focus(){active=this},scrollIntoView(){this.scrolled=true},
  getBoundingClientRect:()=>({top:0,height:500}),
  setAttribute(k,v){this[k]=String(v)},addEventListener(k,fn){this['on'+k]=fn},removeEventListener(k){delete this['on'+k]}};
}
function fixture(){
 const root=element(),nodes=new Map(),bits=Array.from({length:11},element);
 const q=root.querySelector=s=>{
  if(s==='[data-w=step]'&&!root.innerHTML?.includes('data-w="step"'))return null;
  if(!nodes.has(s))nodes.set(s,element());
  return nodes.get(s);
 };
 q('.can-cols').querySelectorAll=()=>bits;
 root.querySelectorAll=s=>s==='[data-bit]'?bits:[];
 const click=dataset=>root.onclick({target:{closest:()=>({dataset})}});
 return {root,q,click,bits};
}
const ctx=vm.createContext({window:{},TextEncoder,TextDecoder,setTimeout:()=>0,clearTimeout(){},escapeText:String});
for(const [,file] of source('index.html').matchAll(/<script defer src="([^"]+)"/g)){
 if(file!=='app.js')vm.runInContext(source(file),ctx,{filename:file});
}
{
 const {root,q,click,bits}=fixture(),can=ctx.window.topicCAN;
 let saved;
 can.mount(root,null,d=>saved=d);
 const next=q('[data-w=step]');next.focus();
 for(let i=0;i<11;i++){
  click({w:'step'});
  assert.match(bits[i]['aria-label'],/总线为 [01]/);
  if(i<10)assert.equal(active,next);
 }
 assert.ok(next.disabled);
 assert.equal(active,q('[data-w=back]'));
 // A completed arbitration used to dereference the missing step button on other tabs.
 click({can:'1'});assert.equal(active,q('[data-can="1"]'));
 click({sample:'1'});
 for(const [inp,value] of [['rpm','129'],['temp','27']])root.oninput({target:{dataset:{inp},value}});
 click({w:'check'});assert.equal(saved.pass[1],true);
 click({can:'2'});click({sample:'5'});click({w:'check'});assert.equal(saved.pass[2],true);
 click({can:'0'});click({w:'back'});assert.equal(q('[data-w=step]').disabled,false);
 click({bit:'4'});click({win:'A'});click({w:'check'});assert.equal(saved.done,true);
}
{
 const {root,q,click}=fixture();
 ctx.window.topicIK.mount(root,null,()=>{});
 click({index:'1'});assert.equal(active,q('[data-index="1"]'));
 click({taskid:'1'});assert.equal(active,q('[data-taskid="1"]'));
}
{
 const {root,q,click}=fixture();
 let worker;
 ctx.Worker=class{constructor(){worker=this}postMessage(){} terminate(){}};
 ctx.window.topicMES.mount(root,null,()=>{});
 click({task:'1'});assert.equal(active,q('[data-task="1"]'));
 click({actmes:'run'});
 worker.onmessage({data:{res:Array.from({length:4},()=>({columns:['lot','result'],values:[]}))}});
 for(const [id,label] of [['#mesData','原始数据'],['#mesResult','查询结果']]){
  const html=q(id).innerHTML;
  assert.match(html,/tabindex="0" role="region"/);
  assert.match(html,new RegExp('aria-label="[^"]*'+label+'"'));
  assert.match(html,/<th scope="col">/);
 }
}
{
 const {q}=fixture();
 Object.assign(ctx,ctx.window,{state:ctx.emptyProgress(),ids:Object.keys(ctx.window.courses),$:q,$$:()=>[],icon:()=>'',label:String,
  crumbs:()=>'',link:()=>'',progressBar:()=>'',persist(){},frame(){},dialog(){},modal:{},cleanup:null});
 ctx.routes=Object.fromEntries(ctx.ids.map(id=>[id,{name:id}]));
 Object.assign(ctx.window,{scrollTo(){},addEventListener(){},removeEventListener(){},innerHeight:720});
 ctx.attachLesson('industrial',0);q('#jumptoq').onclick();
 assert.ok(q('#basicQuiz').scrolled);
 assert.equal(active,q('h2'));assert.equal(active.tabIndex,-1);
 ctx.practice('industrial');q('#begin').onclick();
 assert.equal(active,q('#drillQuestion h2'));
 active=null;q('#skipQ').onclick();assert.equal(active,q('#drillQuestion h2'));
 q('#finish').onclick();assert.equal(active,q('.practice-page h1'));
 ctx.assessment([]);assert.equal(active,q('.modal-title h2'));
}
console.log('通过 · 练习和方向自测焦点、CAN 11 位回放后切换并完成三项、逆解切换、MES 原始表及结果表键盘访问');
