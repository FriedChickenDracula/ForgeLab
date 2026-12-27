
/* Each review executes small deterministic models for the Python examples.
   No user source or text is ever evaluated. */
const reviews={
 embedded:{
  title:'灯光为什么突然跳变？',
  spec:'工作灯每帧向目标亮度靠近 20 个百分点。相差不超过 20 个百分点时直接到达目标。当前亮度 now 和目标亮度 target 都在 0 到 100 之间。',
  hint:'先算出目标与当前亮度的差，再比较代码给出的变化量。变亮和变暗两个方向都要检查。',
  next:'项目还允许请求值超出 0 到 100。用一个越界请求检查实际下发值和相邻两帧的差。',
  head:'def step(now, target):',
  lines:['return min(now + 20, target)','return max(now - 20, target)','return max(now - 20, min(now + 20, target))','return min(now + 20, max(now, target))'],
  run:(k,[n,t])=>[Math.min(n+20,t),Math.max(n-20,t),Math.max(n-20,Math.min(n+20,t)),Math.min(n+20,Math.max(n,t))][k],
  cases:[[[10,90],30],[[75,65],65],[[90,20],70],[[20,20],20],[[100,0],80]],
  desc:'原实现只限制上升速度。从 90% 直接降到 20% 会跳变 70 个百分点。用当前值减 20 和加 20 作为上下界，就能在两个方向上限速。'
 },
 industrial:{
  title:'报警为什么提早消失？',
  spec:'先复查实验里的单次采样逻辑。80 °C 及以上触发，75 °C 及以下解除，两者之间保持原状态。active 表示上次是否告警。',
  hint:'对每组输入先写出原来的状态，再判断本次温度落在哪个区间。对照代码的返回值，看是否一致。',
  next:'项目要求同一通道连续两次达标。试着在两次高温之间插入一次丢样，预测还能不能触发。',
  head:'def alarm(active, temp):',
  lines:['return temp >= 80','return temp >= 80 or (active and temp > 75)','return temp >= 80 or (active and temp >= 75)','return active or temp >= 80'],
  run:(k,[a,t])=>[t>=80,t>=80||(a&&t>75),t>=80||(a&&t>=75),a||t>=80][k],
  cases:[[[false,79],false],[[true,77],true],[[false,80],true],[[true,75],false],[[true,70],false]],
  desc:'同样是 77 °C，未告警的设备应该保持正常，已经告警的设备则要继续告警。原实现忘了上次的状态。等于 75 °C 时应立即恢复。'
 },
 robot:{
  title:'第二根连杆的方向对吗？',
  spec:'先使用实验中的 120 mm 和 90 mm 连杆。a 是肩角，b 是肘部相对第一杆的转角，单位均为度。检查夹爪的水平坐标，结果取整数毫米。',
  hint:'画出两根杆相对水平轴的方向，再分别检查它们在水平方向上的投影。尝试不同的肩角。',
  next:'编程项目把第二杆改成 80 mm。取肩角 0°、肘角 90°，预测末端的 x 和 y 坐标各会变化多少。',
  head:'from math import cos, radians\n\ndef tip_x(a, b):\n    a, b = radians(a), radians(b)',
  lines:['return round(120*cos(a) + 90*cos(b))','return round(210*cos(a + b))','return round(120*cos(a) + 90*cos(a - b))','return round(120*cos(a) + 90*cos(a + b))'],
  run:(k,[a,b])=>{const cos=d=>Math.cos(d*Math.PI/180);return Math.round([120*cos(a)+90*cos(b),210*cos(a+b),120*cos(a)+90*cos(a-b),120*cos(a)+90*cos(a+b)][k])},
  cases:[[[0,0],210],[[0,90],120],[[90,-90],90],[[90,90],-90],[[-90,0],0]],
  desc:'只测肩角为 0° 的情况，会掩盖相对角与绝对角的区别。肘角相对于第一根杆，投影时应用肩角和肘角之和。'
 },
 iot:{
  title:'温度看板混进了哪些消息？',
  spec:'这次只订阅 plant/+/temp。+ 恰好匹配一层。检查建议的 Python 过滤函数能否排除层数不符、首层不符或指标名错误的主题。',
  hint:'用斜杠切开订阅规则和每条消息的主题。比较层数和每层的内容，再手算代码的返回值。',
  next:'项目允许多条规则重叠。试着构造一条能命中同一业务两条规则的消息，预测该业务会收到几次。',
  head:'def matches(topic):\n    p = topic.split("/")',
  lines:['return p[0] == "plant" and p[-1] == "temp"','return len(p) == 3 and p[-1] == "temp"','return len(p) == 3 and p[0] == "plant" and p[2] == "temp"','return len(p) == 3 and p[0] == "plant"'],
  run:(k,[s])=>{const p=s.split('/'),root=p[0]==='plant',end=p[p.length-1]==='temp',three=p.length===3;return [root&&end,three&&end,three&&root&&end,three&&root][k]},
  cases:[[['plant/A/temp'],true],[['plant/A/M1/temp'],false],[['plant/A/speed'],false],[['office/A/temp'],false],[['plant/temp'],false]],
  desc:'只检查首尾会误收中间有两层甚至零层的主题。先校验恰好三层，再比较首尾内容。'
 }
};
function py(v){return typeof v==='boolean'?(v?'True':'False'):JSON.stringify(v)}
// state.review records a completed review. The selected evidence and the
// latest regression result belong only to this visit, including on retries.
function reviewBlock(id){
 const data=reviews[id];
 return `<section class="review"><div class="review-top"><span>${icon('code',17)}审查 AI 代码</span><span id="reviewBadge" role="status">${state.review[id]?label('历史已通过'):''}</span></div>
 <h3>${data.title}</h3><p>${data.spec}</p>${codeBlock(data.head+'\n    '+data.lines[0])}
 <h4 id="case-title">哪组输入能暴露错误？</h4>
 <div class="review-cases" role="group" aria-labelledby="case-title">${data.cases.slice(0,3).map(([args],i)=>`<button type="button" data-case="${i}" aria-pressed="false"><code>${escapeText(args.map(py).join(', '))}</code></button>`).join('')}</div>
 <details><summary>怎样找反例？</summary><p>${data.hint}</p></details>
 <div role="status" id="case-feedback"></div>
 <div id="review-patch" hidden><h4 id="patch-title">换掉最后一行，跑一遍回归测试</h4>
 <div role="group" aria-labelledby="patch-title">${data.lines.slice(1).map((l,i)=>`<button type="button" class="patch-line" data-fix="${i+1}" aria-pressed="false"><span>${'ABC'[i]}</span><code>${escapeText(l)}</code></button>`).join('')}</div>
 <div role="status" id="test-feedback"></div></div></section>`;
}
function setupReview(id){
 const d=reviews[id],badge=$('#reviewBadge'),patch=$('#review-patch'),feedback=$('#test-feedback');
 const cases=$$('.review-cases button'),fixes=$$('.patch-line');
 const select=(list,selected)=>list.forEach(b=>{
  b.classList.toggle('chosen',b===selected);
  b.setAttribute('aria-pressed',String(b===selected));
 });
 const status=(text,failed=false)=>{
  badge.innerHTML=`<span class="tag ${failed?'invalid':'muted'}">${state.review[id]?'历史已通过 · ':''}${text}</span>`;
 };
 const diff=(k,i)=>{
  const [args,expected]=d.cases[i],actual=d.run(k,args);
  return {passed:actual===expected,summary:`输入 (${args.map(py).join(', ')}) 时，预期为 ${py(expected)}，实际为 ${py(actual)}。`};
 };
 for(const btn of cases)btn.onclick=()=>{
  if(btn.getAttribute('aria-pressed')==='true')return;
  const res=diff(0,+btn.dataset.case);
  select(cases,btn);
  select(fixes,null);
  feedback.innerHTML='';
  patch.hidden=res.passed;
  status(res.passed?'待找反例':'待验证修改');
  $('#case-feedback').innerHTML=`<div class="${res.passed?'retry':'good'}"><b>${res.passed?'这组输入没有暴露缺陷，换一组试试':'找到了反例'}</b><p>${escapeText(res.summary)}</p></div>`;
 };
 for(const btn of fixes)btn.onclick=()=>{
  if(patch.hidden)return;
  const k=+btn.dataset.fix,results=d.cases.map((_,i)=>diff(k,i)),fails=results.filter(r=>!r.passed);
  select(fixes,btn);
  const score=`${results.length-fails.length} / ${results.length} 项测试通过`;
  if(fails.length){
   status('本次未通过',true);
   feedback.innerHTML=`<div class="retry"><b>${score}</b><p>${escapeText(fails[0].summary)}</p><p>把这组输入代入选中的代码，找出结果不同的原因，再试另一种修改。</p></div>`;
   return;
  }
  if(!state.review[id]){state.review[id]=true;persist()}
  badge.innerHTML=label('本次已通过');
  feedback.innerHTML=`<div class="good"><b>${score}</b><p>${escapeText(d.desc)}</p>
   <details><summary>核对每组输入和输出</summary>${results.map(r=>`<p>${escapeText(r.summary)}</p>`).join('')}</details>
   <p><strong>试着用到项目里</strong>　${escapeText(d.next)}</p>
   <a class="link" href="#studio/${id}">进入在线编程 ${icon('chev',15)}</a></div>`;
 };
}
