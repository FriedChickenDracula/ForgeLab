'use strict';
const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),vm=require('node:vm');
const ctx=vm.createContext({window:{}});
vm.runInContext(fs.readFileSync(path.join(__dirname,'../dist/wheel.js'),'utf8'),ctx);
const {guides,card,attach,solve}=ctx.window.WheelLab;
assert.deepEqual(Object.keys(ctx.window),['WheelLab']);
assert.deepEqual(Array.from(guides,g=>g.slug),['wheel-turn','line-follow']);
for(const g of guides){
 for(const key of ['title','question','answer','tryIt','unit','body','source'])assert.ok(g[key].trim());
 assert.ok(g.terms.length>=3);
 assert.ok(g.examples.length===2&&g.examples.every(e=>e.length>25));
 assert.equal(new Set(g.examples).size,2);
 assert.equal(new URL(g.url).protocol,'https:');
}
for(const slug of ['other','line-follow','__proto__',undefined]){
 assert.equal(card(slug),'');assert.equal(attach(slug),'');
}
const close=(a,b)=>assert.ok(Math.abs(a-b)<1e-9,`${a} vs ${b}`);
const left=solve(-10,10,20,1);
assert.equal(left.motion,'原地左转');
close(left.x,0);close(left.y,0);close(left.distance,0);close(left.omega,1);close(left.degrees,180/Math.PI);
const right=solve(10,-10,20,1);
assert.equal(right.motion,'原地右转');close(right.theta,-left.theta);
close(solve(-10,10,40,1).degrees,90/Math.PI);
const pivot=solve(0,20,20,Math.PI/2);
close(pivot.x,10);close(pivot.y,10);close(pivot.degrees,90);close(pivot.distance,5*Math.PI);
const reverse=solve(-10,-10,30,3);
close(reverse.x,-30);close(reverse.y,0);close(reverse.omega,0);close(reverse.distance,30);
const circle=solve(0,40,20,Math.PI);
close(circle.x,0);close(circle.y,0);close(circle.degrees,360);close(circle.distance,20*Math.PI);
close(solve(12,12+1e-12,20,2).x,24);
close(solve(10,-10,20,0).theta,0);
assert.equal(solve(0,0,20,1).motion,'静止');
for(const bad of [[NaN,10,20,1],[10,Infinity,20,1],[0,10,0,1],[1,1,20,-1],[1,1,20,7],[0,0,61,1],[-51,0,20,1],[1,1,20,'']]){
 assert.throws(()=>solve(...bad),{name:'RangeError'});
}
for(const l of [-50,-1,0,1,50])for(const r of [-50,-1,0,1,50])for(const track of [5,60]){
 const a=solve(l,r,track,6),b=solve(r,l,track,6);
 close(a.v-a.omega*track/2,l);close(a.v+a.omega*track/2,r);
 close(a.x,b.x);close(a.y,-b.y);close(a.degrees,-b.degrees);
 assert.ok(Math.hypot(a.x,a.y)<=a.distance+1e-9);
}

// Exercise the handlers with a minimal, page-local DOM.
const element=value=>({value,setAttribute(k,v){this[k]=v}});
const html=card('wheel-turn');
const fields=Array.from(html.matchAll(/type="number"[^>]* value="([^"]+)"/g),v=>element(+v[1]));
const presets=Array.from(html.matchAll(/data-wl-preset="(\d+)"/g),()=>element());
const nodes=new Map(),get=selector=>{
 if(!nodes.has(selector))nodes.set(selector,element());
 return nodes.get(selector);
};
ctx.document={querySelector:s=>s==='.wl-lab'?{querySelector:get,querySelectorAll:s=>s==='input[type=number]'?fields:presets}:null};
attach('wheel-turn');
const graph=get('.wl-image'),compare=get('.wl-compare'),pin=get('[data-wl-pin]');
assert.match(graph.innerHTML,/<svg role="img"/);
assert.match(graph.innerHTML,/原地左转/);
pin.onclick();
fields[2].value=40;fields[2].oninput();
assert.match(graph.innerHTML,/28.65°/);
assert.match(compare.innerHTML,/当前减去对照/);
fields[2].value='';fields[2].oninput();
assert.ok(get('.wl-display').hidden&&pin.disabled);
assert.match(get('#wl-issue').textContent,/轮距/);
get('[data-wl-reset]').onclick();
assert.equal(compare.textContent,'');
assert.ok(!get('.wl-display').hidden&&!pin.disabled);
assert.deepEqual(fields.map(v=>v.value),[-10,10,20,1]);
const slider=get('input[type=range]');
slider.value=6;slider.oninput();assert.equal(fields[3].value,6);
for(const button of presets){
 button.onclick();assert.doesNotMatch(graph.innerHTML,/NaN|Infinity/);
 assert.equal(button['aria-pressed'],'true');
}
const stats=a=>[a.reduce((s,e)=>s+Math.abs(e),0)/a.length,a.filter((v,i)=>i&&v*a[i-1]<0).length];
assert.deepEqual(stats([4,-3,2,-1]),[2.5,3]);
assert.deepEqual(stats([4,2,-1,-1]),[2,1]);
assert.match(guides[1].answer,/2.5，变号 3 次.*2，变号 1 次/);
console.log('Wheel lab OK · motion, limits, symmetry, SVG, comparison, reset and paper exercise');
