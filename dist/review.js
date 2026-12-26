
/* Each review executes small deterministic models for the Python examples.
   No user source or text is ever evaluated. */
const reviews={
 embedded:{
  title:'灯光为什么突然跳变？',
  spec:'工作灯每帧最多改变 20 个百分点。输入都在 0 到 100 之间。检查这段建议代码能否同时限制变亮和变暗的速度。',
  head:'def step(now, target):',
  lines:['return min(now + 20, target)','return max(now - 20, target)','return max(now - 20, min(now + 20, target))','return min(now + 20, max(now, target))'],
  run:(k,[n,t])=>[Math.min(n+20,t),Math.max(n-20,t),Math.max(n-20,Math.min(n+20,t)),Math.min(n+20,Math.max(n,t))][k],
  cases:[[[10,90],30],[[75,65],65],[[90,20],70],[[20,20],20],[[100,0],80]],
  desc:'原实现只限制上升速度。从 90% 直接降到 20% 会跳变 70 个百分点。用当前值减 20 和加 20 作为上下界，就能在两个方向上限速。'
 },
 industrial:{
  title:'报警为什么提早消失？',
  spec:'先复查实验里的单次采样逻辑。80 °C 及以上触发，75 °C 及以下解除，两者之间保持原状态。active 表示上次是否告警。',
  head:'def alarm(active, temp):',
  lines:['return temp >= 80','return temp >= 80 or (active and temp > 75)','return temp >= 80 or (active and temp >= 75)','return active or temp >= 80'],
  run:(k,[a,t])=>[t>=80,t>=80||(a&&t>75),t>=80||(a&&t>=75),a||t>=80][k],
  cases:[[[false,79],false],[[true,77],true],[[false,80],true],[[true,75],false],[[true,70],false]],
  desc:'同样是 77 °C，未告警的设备应该保持正常，已经告警的设备则要继续告警。原实现忘了上次的状态。等于 75 °C 时应立即恢复。'
 },
 robot:{
  title:'第二根连杆的方向对吗？',
  spec:'先使用实验中的 120 mm 和 90 mm 连杆。a 为肩角，b 为肘角，输入单位均为度。检查夹爪的水平坐标，结果取整数毫米。',
  head:'from math import cos, radians\n\ndef tip_x(a, b):\n    a, b = radians(a), radians(b)',
  lines:['return round(120*cos(a) + 90*cos(b))','return round(210*cos(a + b))','return round(120*cos(a) + 90*cos(a - b))','return round(120*cos(a) + 90*cos(a + b))'],
  run:(k,[a,b])=>{const cos=d=>Math.cos(d*Math.PI/180);return Math.round([120*cos(a)+90*cos(b),210*cos(a+b),120*cos(a)+90*cos(a-b),120*cos(a)+90*cos(a+b)][k])},
  cases:[[[0,0],210],[[0,90],120],[[90,-90],90],[[90,90],-90],[[-90,0],0]],
  desc:'只测肩角为 0° 的情况，会掩盖相对角与绝对角的区别。肘角相对于第一根杆，投影时应用肩角和肘角之和。'
 },
 iot:{
  title:'温度看板混进了哪些消息？',
  spec:'这次只订阅 plant/+/temp。+ 恰好匹配一层。检查建议的 Python 过滤函数能否排除多层主题和错误的指标名。',
  head:'def matches(topic):\n    p = topic.split("/")',
  lines:['return p[0] == "plant" and p[-1] == "temp"','return len(p) == 3 and p[-1] == "temp"','return len(p) == 3 and p[0] == "plant" and p[2] == "temp"','return len(p) == 3 and p[0] == "plant"'],
  run:(k,[s])=>{const p=s.split('/'),root=p[0]==='plant',end=p[p.length-1]==='temp',three=p.length===3;return [root&&end,three&&end,three&&root&&end,three&&root][k]},
  cases:[[['plant/A/temp'],true],[['plant/A/M1/temp'],false],[['plant/A/speed'],false],[['office/A/temp'],false],[['plant/temp'],false]],
  desc:'只检查首尾会误收中间有两层甚至零层的主题。先校验恰好三层，再比较首尾内容。'
 }
};
function py(v){return typeof v==='boolean'?(v?'True':'False'):JSON.stringify(v)}
function reviewBlock(id){
 const data=reviews[id];
 return `<section class="review"><div class="review-top"><span>${icon('code',17)}审查 AI 代码</span><span id="reviewBadge">${state.review[id]?label('已通过'):''}</span></div>
 <h3>${data.title}</h3><p>${data.spec}</p>${codeBlock(data.head+'\n    '+data.lines[0])}
 <h4>哪组输入能暴露错误？</h4>
 <div class="review-cases">${data.cases.slice(0,3).map(([args],i)=>`<button data-case="${i}"><code>${escapeText(args.map(py).join(', '))}</code></button>`).join('')}</div>
 <div role="status" id="case-feedback"></div>
 <div id="review-patch" hidden><h4>换掉最后一行，跑一遍回归测试</h4>${data.lines.slice(1).map((l,i)=>`<button class="patch-line" data-fix="${i+1}"><span>${'ABC'[i]}</span><code>${escapeText(l)}</code></button>`).join('')}<div role="status" id="test-feedback"></div></div></section>`;
}
function setupReview(id){
 const d=reviews[id];
 const diff=(k,i)=>{
  const [args,expected]=d.cases[i],actual=d.run(k,args);
  return {passed:actual===expected,summary:`输入 (${args.map(py).join(', ')}) 时，预期为 ${py(expected)}，实际为 ${py(actual)}。`};
 };
 for(const btn of $$('.review-cases button'))btn.onclick=()=>{
  const i=+btn.dataset.case,res=diff(0,i);
  for(const other of $$('.review-cases button'))other.classList.toggle('chosen',other===btn);
  $('#case-feedback').innerHTML=`<div class="${res.passed?'retry':'good'}"><b>${res.passed?'这组输入没有暴露缺陷，换一组试试':'找到了反例'}</b><p>${escapeText(res.summary)}</p></div>`;
  $('#review-patch').hidden=res.passed;
 };
 for(const btn of $$('.patch-line'))btn.onclick=()=>{
  const k=+btn.dataset.fix,results=d.cases.map((_,i)=>diff(k,i)),fails=results.filter(r=>!r.passed);
  for(const other of $$('.patch-line'))other.classList.toggle('chosen',other===btn);
  if(!fails.length){state.review[id]=true;persist();$('#reviewBadge').innerHTML=label('已通过')}
  $('#test-feedback').innerHTML=`<div class="${fails.length?'retry':'good'}"><b>${results.length-fails.length} / ${results.length} 项测试通过</b><p>${escapeText(fails.length?fails[0].summary:d.desc)}</p></div>`;
 };
}

