const assert = require('node:assert/strict');
let downloads=[],count=0;
class Element {
  constructor(){ this.events={};this.attributes={};this.style={setProperty(k,v){this[k]=v}}; this.classList={toggle:()=>{}, add:()=>{},remove:()=>{}};this.nodes={}; this.hidden=false;this.value='';this.html=''; }
  set innerHTML(x){this.html=x}
  get innerHTML(){return this.html}
  get valueAsNumber(){return this.value===''?NaN:Number(this.value)}
  querySelector(s){
    let node=this.nodes[s]; if(!node){let has=false;if(s.startsWith('[data-'))has=this.html.includes(s.split(']')[0].slice(1).split('=')[0]);else if(s.startsWith('.'))has=this.html.includes(s.slice(1));if(!has)throw Error(s+' did not match element');node=this.nodes[s]= new Element()}return node;
  }
  querySelectorAll(s){if(s==="[data-speed]")return [1,2,4].map(n=>{const b=this.querySelector(s+" "+n);b.dataset={speed:n};return b});if(s==="[data-select]")return [];let n=({ '[data-slide]':2,'[data-grab]':2,'[data-num]':2 })[s];if(!n)throw Error(s);return Array.from({length:n},(_,i)=>this.querySelector(s+' '+i))}
  addEventListener(k,f){this.events[k]=f}
  setAttribute(k,v){this.attributes[k]=String(v)}
  getAttribute(k){return this.attributes[k]}
  click(){if(this.download)downloads.push(this);if(!this.disabled)this.onclick?.({target:this})}
  remove(){this.removed=true}
  append(){}
  focus(){}
  replaceChildren(c){this.child=c}
}
global.window=globalThis;global.addEventListener=global.removeEventListener=()=>{};
global.document={createElement:()=>new Element(),body:new Element(),addEventListener(){},removeEventListener(){}};
let draft,saved,cleanup,app,root,get,response;
function boot(restore,d=()=>{},save=()=>{}){
  app=new Element();cleanup=window.robotLab(app,m=>{saved=m;save(m)},saved,restore,value=>{draft=JSON.parse(JSON.stringify(value));d(draft)});root=app.child;
  get=s=>root.querySelector('[data-'+s+']');
}
const angle=(i,v)=>{let input=root.querySelectorAll('[data-slide]')[i];input.value=v;input.events.input()};
const setPair=(a,b)=>{angle(0,a);angle(1,b)};
const num=(i,v)=>{let input=root.querySelectorAll('[data-num]')[i];input.value=v;input.events.input();return input};
const click=s=>get(s).click();
require('../dist/robot.js');
boot({});
assert.equal(get('stage').textContent,'1 / 2');click('verify');assert(get('result').textContent.startsWith('还差'));
click('zone');assert(get('reach').textContent.includes('61.59'));click('trail');
angle(0,180);assert(get('limits').textContent.includes('限位'));
let field=num(1,220);assert.equal(field.attributes['aria-invalid'],'true');field.events.blur();assert.equal(draft.a[1],150);
for(let v=-180;v<=180;v++)angle(0,v);assert.equal(draft.trail.length,180);
setPair(0,90);click('verify');assert.equal(draft.hits.length,1);let before=JSON.stringify(draft);let path=get('path').attributes.points;
cleanup();boot(JSON.parse(before));assert.equal(get('stage').textContent,'2 / 2');assert.equal(get('path').attributes.points,path);
setPair(120,-30);click('verify');assert(saved.includes('0.08 mm'));assert.equal(draft.hits.length,2);
cleanup();boot(draft);assert.equal(get('stage').textContent,'已通过');click('verify');assert.equal(draft.hits.length,0);
cleanup();boot({hits:[[30,0],[0,0]],trail:[['<',3]],a:[180,'999'],showZone:[1],track:true,poses:[['1',2]],interval:0});click('zone');assert.deepEqual(draft.a,[35,-80]);assert.equal(draft.hits.length,0);assert.equal(draft.interval,2000);assert.equal(draft.poses.length,0);
console.log('Round 1 OK: two targets, radius, limit feedback, 180-point persistence, restart, invalid draft handling.');
let now=80,pending=null,blob=null;
Object.defineProperty(global,'performance',{value:{now:()=>now}});
global.setInterval=fn=>{pending=fn;return 1};
global.clearInterval=()=>{pending=null};
global.URL.createObjectURL=b=>{blob=b;return 'blob:trajectory'};
global.URL.revokeObjectURL=()=>{};
cleanup();boot({});click('mode-teach');assert(draft.teach);assert(get('play').disabled);assert(get('csv').disabled);assert(!get('player').hidden);
setPair(0,90);click('add');click('add');assert.equal(draft.poses.length,1);assert(get('arm-note').textContent.includes('相同'));
setPair(120,-30);click('add');assert.equal(draft.poses.length,2);assert(!get('csv').disabled);assert.equal(draft.cursor,50);
click('play');assert(pending);assert.equal(get('clock').textContent,'0.00 / 2.00 s');now+=1000;pending();click('play');assert.equal(pending,null);
assert.deepEqual(draft.a,[60,30]);assert.equal(draft.cursor,25);
const restore2=JSON.parse(JSON.stringify(draft));cleanup();boot(restore2);assert.equal(get('clock').textContent,'1.00 / 2.00 s');assert.equal(get('play').textContent,'继续回放');click('play');now+=1000;pending();assert.equal(pending,null);assert.deepEqual(draft.a,[120,-30]);click('csv');assert.equal(downloads[0].download,'ForgeLab_机械臂轨迹.csv');
const savedBlob=blob;
setPair(90,0);click('add');assert.equal(draft.poses.length,3);
const select=dataset=>get('program').onclick({target:{closest:()=>({dataset})}});
select({select:'1'});assert.deepEqual(draft.a,[120,-30]);select({drop:'1'});assert.equal(draft.poses.length,2);assert.deepEqual(draft.poses[1],[90,0]);
root.querySelectorAll('[data-speed]')[0].click();assert.equal(draft.interval,1000);assert(get('metrics').textContent.includes('26 个采样点'));
get('time').oninput({target:{value:12}});assert.deepEqual(draft.a,[43,47]);
click('play');now+=40;pending();cleanup();assert.equal(draft.cursor,13);assert.equal(pending,null);
boot({a:[120,-30],hits:[[0,90],[120,-30]],teach:true,poses:[],cursor:150});
click('import');assert.equal(draft.poses.length,2);assert.deepEqual(draft.a,[0,90]);click('mode-goal');assert.equal(get('stage').textContent,'已通过');click('mode-teach');assert.equal(draft.poses.length,2);
for(let i=0;i<10;i++){setPair(-i,i);click('add')};assert.equal(draft.poses.length,12);assert(get('add').disabled);
root.querySelectorAll('[data-speed]')[2].click();assert.equal(draft.interval,4000);assert(get('metrics').textContent.includes('1101 个采样点'));click('play');now+=44000;pending();assert.equal(draft.cursor,1100);assert.deepEqual(draft.a,[-9,9]);
click('csv');Promise.all([savedBlob.text(),blob.text()]).then(([a,b])=>{
const csv=a.trim().split('\r\n');assert.equal(csv.length,52);assert.equal(csv[1],'0,0,90,120.000,90.000,0.000,P01');assert(csv[26].startsWith('1000,60,30,60.000,193.923,'));assert(csv[51].startsWith('2000,120,-30,-60.000,193.923,'));assert(csv[51].endsWith(',P02'));
assert.equal(b.trim().split('\r\n').length,1102);
console.log('Round 2 OK: record, duplicate guard, pause, resume, scrub, import/remove, trajectory 51/1101 points, CSV positions and elapsed times, cleanup.');
});
