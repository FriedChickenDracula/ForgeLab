'use strict';
// Run with Node alone or add FORGELAB_DOM_RUNNER for a second, full-page pass.
const fs=require('node:fs');
const path=require('node:path');
const assert=require('node:assert/strict');
const vm=require('node:vm');

function isolated(){
 const node=dataset=>({
  dataset,hidden:false,innerHTML:'',attrs:{'aria-pressed':'false'},
  setAttribute(k,v){this.attrs[k]=v},
  getAttribute(k){return this.attrs[k]},
  classList:{toggle(k,value){this[k]=value}}
 });
 let elements={},lists={},writes=0;
 const $=s=>elements[s],$$=s=>lists[s];
 const ctx=vm.createContext({
  $, $$,state:{review:{}},persist(){writes++},icon:()=>'',label:String,codeBlock:String,escapeText:String
 });
 const run=s=>vm.runInContext(s,ctx);
 run(fs.readFileSync(path.join(__dirname,'../dist/review.js'),'utf8'));
 function go(route){
  const id=route.split('/')[1],markup=ctx.reviewBlock(id);
  assert.match(markup,/id="review-patch" hidden/);
  assert.equal((markup.match(/aria-pressed="false"/g)||[]).length,6);
  assert.ok(!markup.includes(run('reviews.'+id+'.desc')));
  assert.ok(!markup.includes(run('reviews.'+id+'.next')));
  elements={};
  for(const name of ['reviewBadge','review-patch','test-feedback','case-feedback'])elements['#'+name]=node({});
  $('#review-patch').hidden=true;
  $('#reviewBadge').innerHTML=markup.includes('历史已通过')?'历史已通过':'';
  lists={};
  for(const [query,key] of [['.review-cases button','case'],['.patch-line','fix']]){
   lists[query]=[...markup.matchAll(new RegExp('data-'+key+'="([0-9])"','g'))].map(m=>node({[key]:m[1]}));
  }
  ctx.setupReview(id);
 }
 return {go,run,$,$$,writes:()=>writes};
}

function check(site){
 const {go,run,$,$$}=site;
 const selected=buttons=>buttons.filter(b=>b.getAttribute('aria-pressed')==='true');
 for(const [id,d] of Object.entries(run('reviews'))){
  const route='project/'+id+'/review';
  go(route);
  const passed=()=>run('state.review.'+id);
  const badge=()=>$('#reviewBadge').innerHTML,feedback=()=>$('#test-feedback').innerHTML;
  const cases=$$('.review-cases button'),fixes=$$('.patch-line');
  assert.equal(cases.length,3);
  assert.equal(fixes.length,3);
  const hit=cases[d.cases.slice(0,3).findIndex(([args,expected])=>d.run(0,args)!==expected)];
  const miss=cases.find(b=>b!==hit);
  const good=fixes.find(b=>d.cases.every(([args,expected])=>d.run(+b.dataset.fix,args)===expected));
  const bad=fixes.filter(b=>b!==good);
  const noSolution=()=>{
   assert.ok(!feedback().includes(d.desc));
   assert.ok(!feedback().includes(d.next));
   assert.doesNotMatch(feedback(),/正确选项|答案为|本次已通过|#studio\//);
  };
  assert.ok(good&&hit&&miss);
  assert.ok(d.hint&&d.next);
  assert.ok(!d.hint.includes(d.desc));
  assert.ok(d.lines.every(line=>!d.hint.includes(line)));
  assert.ok(!passed());
  assert.ok($('#review-patch').hidden);
  good.onclick(); // a hidden control cannot record a pass
  assert.ok(!passed());
  miss.onclick();
  assert.ok($('#review-patch').hidden);
  assert.match($('#case-feedback').innerHTML,/没有暴露缺陷/);
  hit.onclick();
  assert.equal(selected(cases)[0],hit);
  assert.ok(!$('#review-patch').hidden);
  assert.match($('#case-feedback').innerHTML,/找到了反例/);
  assert.match(badge(),/待验证修改/);
  assert.doesNotMatch(badge(),/历史已通过/);
  for(const b of bad){
   b.onclick();
   assert.match(feedback(),/预期为.*实际为/);
   assert.match(badge(),/本次未通过/);
   assert.doesNotMatch(badge(),/历史已通过/);
   assert.ok(!passed());
   noSolution();
  }
  good.onclick();
  assert.equal(passed(),true);
  assert.match(badge(),/本次已通过/);
  assert.match(feedback(),/5 \/ 5/);
  assert.ok(feedback().includes(d.desc)&&feedback().includes(d.next));
  assert.ok(feedback().includes('#studio/'+id+'"'));
  assert.equal((feedback().match(/预期为/g)||[]).length,d.cases.length);
  assert.equal(selected(fixes).length,1);
  assert.equal(selected(fixes)[0],good);
  const previous=feedback();
  hit.onclick();
  assert.equal(feedback(),previous);
  for(const b of bad){
   b.onclick();
   assert.equal(passed(),true);
   assert.equal(selected(fixes)[0],b);
   assert.match(badge(),/历史已通过 · 本次未通过/);
   assert.doesNotMatch(feedback(),/5 \/ 5/);
   noSolution();
  }
  good.onclick();
  assert.match(badge(),/本次已通过/);
  miss.onclick();
  assert.ok($('#review-patch').hidden);
  assert.match(badge(),/历史已通过 · 待找反例/);
  assert.equal(selected(fixes).length,0);
  assert.equal(feedback(),'');
  hit.onclick();
  assert.match(badge(),/历史已通过 · 待验证修改/);
  assert.equal(feedback(),'');
  assert.equal(selected(fixes).length,0);
  go(route);
  assert.equal(passed(),true);
  assert.match(badge(),/历史已通过/);
  assert.doesNotMatch(badge(),/本次已通过/);
  assert.ok($('#review-patch').hidden);
  noSolution();
 }
 if(site.writes)assert.equal(site.writes(),4);
}
check(isolated());
if(process.env.FORGELAB_DOM_RUNNER)check(require(path.resolve(process.env.FORGELAB_DOM_RUNNER)).make());
console.log('Project review feedback verified across four tracks.');
