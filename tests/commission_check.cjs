'use strict';
const assert=require('node:assert/strict');
const path=require('node:path');
global.window={};
let root,dl;
class Node {
  constructor(dataset={}){this.dataset=dataset;this.width=1248;this.map=new Map()}
  setAttribute(k,v){this[k]=v}
  getBoundingClientRect(){return {width:this.width,top:0,left:0}}
  appendChild(x){return x}
  click(){return this.onclick?.()}
  remove(){this.removed=true}
  querySelector(s){if(!this.map.has(s))this.map.set(s,new Node);return this.map.get(s)}
  querySelectorAll(s){
    if(!this.map.has(s+'all'))this.map.set(s+'all',
      s==='[data-set]'?Array.from({length:12},(_,i)=>new Node({set:String(Math.floor(i/3)),choice:String(i%3)})):
      Array.from({length:4},(_,i)=>new Node({scene:String(i),inspect:String(i)})));
    return this.map.get(s+'all');
  }
}
global.document={createElement:t=>t==='div'?(root=new Node):new Node};
global.URL.createObjectURL=b=>{dl=b;return 'blob:demo'};
global.setTimeout=()=>{};
let tick;
global.setInterval=(cb)=>{tick=cb;return 1};
global.clearInterval=()=>{tick=null};
require(path.resolve(process.argv[2]||'./dist/commission.js'));
const stages=[];
const panel=new Node;
const q=s=>root.querySelector('[data-'+s+']'),qa=s=>root.querySelectorAll('[data-'+s+']');
let cleanup=window.commission(panel,{done:true,values:[1,'2',1,2],summary:'<script>'},v=>stages.push(v));
q('test').click();assert.equal(stages.at(-1).done,false);
assert.deepEqual(stages.at(-1).values,[0,0,0,0]);
assert.ok(!root.innerHTML.includes('<script>'));
q('play').click();while(tick)tick();assert.equal(q('time').textContent,'12 s');
q('plot').onclick({clientX:1});assert.equal(q('time').textContent,'0 s');
const set=(i,k)=>qa('set')[i*3+k].click();
let valid=[];
for(let i=0;i<81;i++){
  let v=[0,1,2,3].map(n=>Math.floor(i/(3**n))%3);v.forEach((k,n)=>set(n,k));
  q('test').click();
  const x=stages.at(-1);assert.deepEqual(x.values,v);
  if(x.done)valid.push(x.values);
}
assert.deepEqual(valid,[[1,2,1,2]]);
valid[0].forEach((k,n)=>set(n,k));q('test').click();
const prev=stages.at(-1);
assert.ok(prev.done);
assert.ok(q('report').innerHTML.includes('43 / 43'));
qa('inspect')[3].click();
const step=q('step');step.value='3';step.oninput();
assert.ok(q('flow').innerHTML.includes('过期'));
assert.ok(q('read').innerHTML.includes('告警 · 过期'));
step.value='5';step.oninput();
assert.ok(!q('flow').innerHTML.includes('过期'));
q('csv').click();
(async()=>{
  const lines=(await dl.text()).trim().split('\r\n');
  assert.equal(lines.length,44);
  const samples=lines.slice(1).map(l=>l.split(','));
  assert.ok(samples.every(v=>v.length===17&&v[16]==='无'));
  assert.deepEqual(samples.filter(v=>v[0]==='波动回放'&&v[15]).map(v=>v[1]+v[15]),['4触发','7恢复','10触发','12恢复']);
  assert.deepEqual(samples.filter(v=>v[13]==='1').map(v=>v[1]),['3','4']);
  q('reset').click();assert.ok(!stages.at(-1).done);
  cleanup();assert.ok(root.removed);
  cleanup=window.commission(panel,prev,v=>stages.push(v));
  assert.equal(q('status').textContent,'已通过');
  q('play').click();cleanup();assert.equal(tick,null);
  console.log('Commissioning: 81 combinations checked, only [1,2,1,2] passes. 43 frames / 4 fixtures, 4 temperature events, 2 stale frames, CSV structure, invalid input, reset, restore and playback verified.');
})().catch(e=>{console.error(e);process.exitCode=1});
