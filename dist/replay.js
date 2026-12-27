'use strict';
window.SceneRun=(()=>{
 const scenarios={
  embedded:{
   title:'调光指令回放',input:'请求序列（%）',fn:'replay',x:'帧',y:'下发与高电平',
   task:'从 0% 开始，每 20 ms 更新一帧。目标限于 0 到 100，每帧最多变化 20 个百分点。一个载波周期有 250 个计数，每个计数 4 μs，半格向上取整。',
   form:'输入 1 至 60 个整数，范围 −1000 到 1000，逗号或空格分隔。',
   predict:'请求突然越过上限，第一帧会直接到 100% 吗？找出第一个需要半格取整的值。',
   explain:'请依次检查限幅、限速与计数取整。下一帧应以上一次实际下发值为起点。',
   fromLab:'只借用实验的目标占空比。这里的载波为 1 kHz，示波器上调过的频率不会带入。',
   demos:[['突升与急停','10, 41, 53, 53, 120, 120, 120, 120, 0, 0, 0, 0, 0'],['半格取整','1, 3, 5, 25, 45, 44, 43'],['越界请求','-20, 121, 999, 99, 99, 99, 99, -4, -4']]
  },
  industrial:{
   title:'双通道告警回放',input:'温度序列（°C）',fn:'replay',x:'秒',y:'状态切换事件',
   task:'各通道从正常状态开始，满两次 ≥ 80 °C 才触发，满两次 ≤ 75 °C 才恢复。丢样或不满足条件会中断计数。秒数从 0 开始，同时切换时先 A 后 B。',
   form:'A、B 各一行，可只填 A。每行 1 至 60 个数，长度相同，逗号或空格分隔。范围 −100 到 500，最多两位小数。丢样填 None 或 ?。',
   predict:'哪一秒会首次切换？如果遇到丢样，上一次命中还能与下一个读数连在一起吗？',
   explain:'从首次分歧前两秒开始，分别写下 A、B 的状态和连续计数。检查丢样、临界值以及同时翻转时的输出顺序。',
   fromLab:'沿用实验的温度样本。基础实验单次达标即翻转，这里要求连续两次命中，阈值固定为 80 和 75 °C。',
   demos:[['双通道','77, 82, 82, 79, 75, 74, 80, 80, 75, 75\n80, 79, 80, 80, 74, 74, 81, 80, 74, 73'],['丢样中断','81, ?, 80, 80, 75, ?, 75, 75\n80, 80, 75, 75, 82, 79, 82, 82'],['临界振荡','79.99, 80, 79.99, 80, 80, 75, 75.01, 75, 75']]
  },
  robot:{
   title:'轨迹采样回放',input:'肩角与相对肘角（°）',fn:'inspect',x:'编号',y:'落入圆内或圆周',
   task:'逐段等分，任一关节相邻采样角差不超过 10°。杆长为 120 和 80 mm，检查末端到 (160, 69.28) mm 的距离是否 ≤ 8 mm。仅验证离散点命中编号。',
   form:'每行一组整数角度，用逗号或空格分隔。肩角 −180 至 180，肘角 −150 至 150，最多 12 个姿态。编号从 0 开始。',
   predict:'两端都在区域外，中间采样点会命中吗？先估计采样数，再检查圆边界附近的点。',
   explain:'核对最大关节角差、向上取整与接点去重。第二杆角度为两关节角之和。先算距离，再显示小数。',
   fromLab:'沿用示教角度，未录制时使用当前姿态。这里的第二杆长 80 mm，基础实验中为 90 mm。图形按项目尺寸重新计算。',
   demos:[['直达','-30, 60\n30, 60'],['绕行','-30, 60\n0, 90\n30, 60'],['重复与反向','23, 60\n0, 60\n0, 60\n-22, 60\n13, 60']]
  },
  iot:{
   title:'消息分流回放',input:'订阅与发布记录',fn:'route',x:'编号',y:'接收业务',
   task:'看板使用第一行的过滤器，归档同时订阅 plant/A/# 和 plant/A/temp。同一消息对同一业务只投递一次，保留消息顺序。',
   form:'首行一个合法过滤器。后续每行一条发布主题，最多 40 条。每行 1 至 160 个可打印 ASCII 字符，保留空格和空层。发布主题不能含 + 或 #。',
   predict:'谁会收到每条消息？先找出同时命中两条归档规则的记录，再检查空层与系统主题。',
   explain:'逐层读过滤器，核对 $ 开头主题与 # 匹配零层。对同一个业务，多个规则都匹配也只能记录一次。',
   fromLab:'沿用过滤器和试验主题，再加入工厂温度、归档与系统消息。项目限定可打印 ASCII 短主题。',
   demos:[['重叠订阅','plant/+/temp\nplant/A/temp\nplant/A\nplant/B/temp\nplant//temp\nplant/A/temp/raw\n$SYS/load'],['系统主题','#\n$SYS/clients\nplant/A\nplant/A/temp\n/room/a\nplant/'],['空层与大小写','+/+/temp\nplant//temp\nplant/A/temp\nplant/A/TEMP\n$SYS//temp\n//temp']]
  }
 };
 function labInput(id,d){
  if(!d)return null;
  switch(id){
   case 'embedded':return Number.isInteger(d.d)?[0,...Array(5).fill(d.d),...Array(5).fill(0)].join(', '):null;
   case 'industrial':return (d.series||industrialSample()).join(', ');
   case 'robot':return (d.poses?.length?d.poses:d.a?[d.a]:[]).map(p=>p.join(', ')).join('\n')||null;
   case 'iot':return d.filter?[d.filter,d.topic??'factory/line1/motor1/temp/raw','factory/line1/motor1/temp','plant/A/temp','$SYS/clients'].join('\n'):null;
   default:return null;
  }
 }
 const fail=message=>{throw Error(message)};
 function parse(id,raw){
  if(!Object.hasOwn(scenarios,id))fail('请选择一个项目');
  if(typeof raw!=='string'||raw.length>7000)fail('输入过长，请减少样本');
  const rows=raw.replace(/\r\n?/g,'\n').replace(/\n$/,'').split('\n');
  if(!raw||id!=='iot'&&!raw.trim())fail(id==='iot'?'请先输入过滤器和至少一条发布主题，每个占一行。':'先输入场景数据');
  if(id==='iot'){
   if(rows.length<2||rows.length>41)fail('第一行写过滤器，再写 1 至 40 条发布主题');
   rows.forEach((s,i)=>{
    if(!/^[ -~]{1,160}$/.test(s))fail(`第 ${i+1} 行应用 1 至 160 个可打印的 ASCII 字符`);
    if(!i&&!mqttValid(s))fail('过滤器中的 + 应独占一层，# 应独占最后一层');
    if(i&&!mqttTopicValid(s))fail(`第 ${i+1} 行的发布主题不能含有通配符`);
   });
   return {rules:{看板:[rows[0]],归档:['plant/A/#','plant/A/temp']},
    messages:rows.slice(1).map((topic,i)=>['m'+(i+1),topic,'sample'])};
  }
  const limits={industrial:2,robot:12,embedded:60};
  if(rows.length>limits[id])fail(`本项目最多支持 ${limits[id]} 行`);
  const data=rows.map((row,i)=>{
   const values=row.trim().replace(/，/g,',').split(/(?:\s*,\s*|\s+)/);
   if(id==='robot'&&values.length!==2)fail(`第 ${i+1} 行需要肩角、肘角两个数`);
   if(values.length>60)fail('每行最多 60 个读数');
   return values.map((v,j)=>{
    if(id==='industrial'&&/^(?:none|\?)$/i.test(v))return null;
    const [lo,hi]=id==='industrial'?[-100,500]:id==='robot'?(j?[-150,150]:[-180,180]):[-1000,1000];
    const n=v.replace(/−/g,'-');
    if(!(id==='industrial'?/^[+-]?\d+(?:\.\d{1,2})?$/:/^[+-]?\d+$/).test(n)||+n<lo||+n>hi)
     fail(`请检查第 ${i+1} 行第 ${j+1} 项，范围 ${lo} 到 ${hi}，${id==='industrial'?'最多两位小数，缺失填 ?':'只收整数'}`);
    return +n;
   });
  });
  if(id==='robot')return data;
  if(id==='embedded'){
   const requests=data.flat();
   if(requests.length>60)fail('调光请求总计不能超过 60 帧');
   return requests;
  }
  if(data[1]&&data[0].length!==data[1].length)fail('两个通道应等长。缺失位置用 ? 补齐');
  return data[1]?{A:data[0],B:data[1]}:{A:data[0]};
 }
 function model(id,d){
  const rows=[];
  if(id==='embedded'){
   let last=0;
   for(const [i,n] of d.entries()){
    last=forgeBench.specs.embedded.expected([last,n]);
    rows.push({key:i,input:`${n}%`,expected:[last,4*Math.floor((5*last+1)/2)]});
   }
   return {rows,expected:rows.map(r=>r.expected)};
  }
  if(id==='industrial'){
   const states={A:[false,0],B:[false,0]},events=[];
   for(const i of d.A.keys()){
    const inputs=[],expected=[];
    for(const sensor of Object.keys(d)){
     const v=d[sensor][i],before=states[sensor];
     const s=states[sensor]=forgeBench.specs.industrial.expected([...before,v]);
     if(s[0]!==before[0]){
      const name=s[0]?'触发':'恢复';
      expected.push(sensor+name);events.push([i,sensor,name]);
     }
     inputs.push(sensor+' '+(v===null?'丢样':v+'°C'));
    }
    const note=Object.keys(d).map(k=>`${k} ${states[k][0]?'告警':'正常'}，连续 ${states[k][1]} 次`).join(' / ');
    rows.push({key:i,input:inputs.join(' / '),expected,note});
   }
   return {rows,expected:events};
  }
  if(id==='robot'){
   const angles=[d[0]],hits=[];
   for(let j=1;j<d.length;j++){
    const [a,b]=d[j-1],u=d[j][0]-a,v=d[j][1]-b,n=Math.ceil(Math.max(Math.abs(u),Math.abs(v))/10);
    for(let k=1;k<=n;k++)angles.push([a+u*k/n,b+v*k/n]);
   }
   for(const [i,ab] of angles.entries()){
    const [x,y]=forgeBench.specs.robot.expected(ab),dist=Math.hypot(x-160,y-69.28),inside=dist<=8;
    if(inside)hits.push(i);
    rows.push({key:i,input:ab.map(n=>+n.toFixed(3)+'°').join(' / '),expected:inside,
      note:`参考末端 (${x.toFixed(2)}, ${y.toFixed(2)}) mm，距圆心 ${dist.toFixed(3)} mm`});
   }
   return {rows,expected:hits};
  }
  const expected={看板:[],归档:[]};
  for(const [key,topic] of d.messages){
   const targets=Object.keys(d.rules).filter(k=>d.rules[k].some(p=>mqttMatch(p,topic)));
   for(const k of targets)expected[k].push(key);
   rows.push({key,input:JSON.stringify(topic),expected:targets});
  }
  return {rows,expected};
 }
 // Only parsed data goes into the worker. No user input becomes Python syntax.
 const calls={
  embedded:['replay(data)','type(value) is list and all(type(x) is tuple and len(x)==2 and all(type(n) is int for n in x) for x in value)','应返回列表，每项是两个整数构成的元组'],
  industrial:['replay(data)','type(value) is list and all(type(x) is tuple and len(x)==3 and type(x[0]) is int and type(x[1]) is str and type(x[2]) is str for x in value)','应返回列表，每项是 (整数秒数, 通道名, 事件名) 元组'],
  robot:['inspect([tuple(z) for z in data])','type(value) is list and all(type(x) is int for x in value)','应返回整数编号列表，不接收浮点数或布尔值'],
  iot:['route(data["rules"], [tuple(z) for z in data["messages"]])','type(value) is dict and set(value)=={"看板","归档"} and all(type(rows) is list and all(type(s) is str for s in rows) for rows in value.values())','应返回字典，看板、归档两项分别对应字符串编号列表']
 };
 function harness(id,data){
  const [expr,check,shape]=calls[id];
  return `

def _forgelab_scene():
    import json
    data = json.loads(${JSON.stringify(JSON.stringify(data))})
    value = ${expr}
    if not (${check}):
        raise TypeError("${shape}。收到 " + repr(value)[:200])
    print("\\n__SCENE_V1__" + json.dumps(value, ensure_ascii=False, separators=(",", ":"), allow_nan=False))


_forgelab_scene()
`;
 }
 function unpack(out){
  if(out.error)fail(out.error);
  const line=(out.output||'').trim().split(/\r?\n/).at(-1);
  if(line.startsWith('__SCENE_V1__')){
   try{return JSON.parse(line.slice('__SCENE_V1__'.length))}catch{}
  }
  fail('未读到完整的回放结果。请减少打印内容，检查返回值和程序退出位置。');
 }
 function assign(id,data,actual,rows,extra){
  const valid=i=>Number.isInteger(i)&&i>=0&&i<rows.length;
  if(id==='embedded'){
   if(!Array.isArray(actual))fail('回放结果应为列表');
   rows.forEach((r,i)=>r.actual=actual[i]??null);
   if(actual.length!==rows.length)extra(`需要 ${rows.length} 帧，收到 ${actual.length} 帧`);
  }else if(id==='industrial'){
   rows.forEach(r=>r.actual=[]);
   let last=-1;
   for(const [n,k,v] of actual){
    if(!valid(n))extra('事件秒数超出场景范围');
    else{
     if(n<last)extra('事件未按时间顺序返回');
     if(!Object.hasOwn(data,k)||!['触发','恢复'].includes(v))extra('事件名或通道名与输入不符');
     rows[n].actual.push(k+v);last=n;
    }
   }
  }else if(id==='robot'){
   rows.forEach(r=>r.actual=false);
   let last=-1;
   for(const n of actual){
    if(!valid(n))extra('命中编号超出参考采样范围');
    else{
     if(rows[n].actual)extra(`编号 ${n} 重复`);
     if(n<last)extra('未按编号顺序返回');
     rows[n].actual=true;last=n;
    }
   }
  }
 }
 function judge(id,data,actual){
  const {rows,expected}=model(id,data);
  const discrepancies=[];
  const same=(a,b)=>JSON.stringify(a)===JSON.stringify(b);
  const extra=t=>{if(discrepancies.length<4&&!discrepancies.includes(t))discrepancies.push(t)};
  let equal=same(expected,actual);
  if(id!=='iot')assign(id,data,actual,rows,extra);
  else{
   if(!actual||Object.keys(actual).length!==2)fail('回放结果需要两个业务字段');
   equal=true;rows.forEach(r=>r.actual=[]);
   for(const k of Object.keys(expected)){
    if(!Array.isArray(actual[k]))fail('缺少对应业务的投递列表');
    if(!same(expected[k],actual[k]))equal=false;
    let last=-1;
    for(const key of actual[k]){
     const i=rows.findIndex(r=>r.key===key);
     if(i<0)extra('返回了场景中不存在的消息编号');
     else{
      if(i<last)extra(k+'未按消息顺序返回');
      if(rows[i].actual.includes(k))extra(`${key} 在${k}中重复投递`);
      rows[i].actual.push(k);last=i;
     }
    }
   }
  }
  rows.forEach(r=>r.ok=same(r.expected,r.actual));
  const count=rows.filter(r=>r.ok).length;
  if(!equal&&count===rows.length&&!discrepancies.length)extra('逐项内容相同，请核对原始返回值的结构和顺序');
  return {rows,expected,actual,count,discrepancies,ok:equal&&!discrepancies.length};
 }
 function format(id,v){
  if(v===null)return '缺帧';
  if(id==='robot')return v?'命中':'未命中';
  if(id==='embedded')return `${v[0]}% · ${v[1]} μs`;
  return v.length?v.join('、'):'无';
 }
 return {scenarios,labInput,parse,model,harness,unpack,judge,format};
})();

// Navigating back from the editor retains inputs until refresh. Importing a
// progress file cannot trigger execution or inject a scenario.
const sceneCache=new Map();
function sceneReport(host,id,data,result,source,prediction){
 const api=window.SceneRun,s=api.scenarios[id],esc=escapeText;
 const {rows,count,discrepancies,ok}=result;
 const desc=x=>api.format(id,x);
 let cursor=Math.max(0,rows.findIndex(r=>!r.ok));
 const first=rows.find(r=>!r.ok);
 const headline=ok?'本组输出一致':first?`首次偏差 · ${s.x} ${first.key}`:'输出顺序或结构有差异';
 const msg=first?`参考为${desc(first.expected)}，程序返回${desc(first.actual)}。`:'';
 const tip=ok?'本组输出一致。尝试只改一个输入，预测哪些行会随之变化。':s.explain;
 const prompt=`请作为代码评审同伴，帮助我检查 ${projects[id].title} 的 ${s.fn} 函数。${s.task}\n${headline}。${msg.slice(0,150)}${discrepancies.length?'涉及顺序、数量或格式，请先确认输出结构。':''}\n先问我对这一步的预测，再让我提出一种可复现的验证方法。只给一个追问和一个最小反例的构造思路，不给完整实现，不假设你运行过我的代码。`;
 host.innerHTML=`<div class="scene-title"><b class="${ok?'good':'warn'}">${esc(headline)}</b><span>${count} / ${rows.length} 行一致</span></div>
 ${discrepancies.length?`<p class="warn">${esc(discrepancies.join('。'))}。</p>`:''}
 <div class="scene-timeline" aria-hidden="true">${rows.map(row=>`<i class="${row.ok?'':'diff'}"></i>`).join('')}</div>
 <div class="scene-inspector"><div class="scene-controls"><button id="scenePrev">上一行</button><input id="sceneRange" type="range" aria-label="选择回放记录" min="0" max="${rows.length-1}" step="1" value="${cursor}"><button id="sceneNext">下一行</button></div>
 <div id="scenePoint" aria-live="polite"></div>
 <div class="scene-controls"><button id="sceneJump" ${first?'':'disabled'}>下一处偏差</button><small>亮绿为一致 · 橙色为偏差</small></div></div>
 <p>${esc(tip)}</p>${prediction.trim()?`<p class="scene-pred">运行时的预测　${esc(prediction)}</p>`:''}
 <details class="scene-log"><summary>展开完整回放与原始输出</summary>
 <div class="scene-grid"><table><thead><tr><th>${s.x}</th><th>输入</th><th>参考</th><th>程序</th></tr></thead><tbody>
 ${rows.map(r=>`<tr class="${r.ok?'':'diff'}"><td>${r.key}</td><td>${esc(r.input)}</td><td>${esc(desc(r.expected))}</td><td>${r.ok?'✓':'×'} ${esc(desc(r.actual))}</td></tr>`).join('')}
 </tbody></table></div><pre>${esc(JSON.stringify(result.actual,null,2))}</pre></details>
 <details class="scene-log"><summary>用 AI 复核这一步</summary>
 <p>这段提问由本地模板生成，不会自动发给模型。检查内容并删除可能涉及隐私的返回值。</p>
 <textarea readonly aria-label="复核提问" rows="6">${esc(prompt)}</textarea>
 <button class="link" id="sceneCopy">复制复核提问</button></details>
 <div class="actions"><button class="btn secondary sm" id="sceneSave">下载对照 CSV</button><button class="btn secondary sm" id="sceneScript">下载我的回放脚本</button>${link('docs/'+id,'去写验证记录','note','secondary sm')}</div>
 <p class="fine">CSV 含本次输入摘要与双侧结果。脚本含完整输入和你的代码，分享前请检查。场景回放不计入项目验收。</p>`;
 function focus(i){
  cursor=Math.min(rows.length-1,Math.max(0,i));
  const r=rows[cursor];
  range.value=cursor;
  $('#scenePrev').disabled=!cursor;
  $('#sceneNext').disabled=cursor===rows.length-1;
  range.setAttribute('aria-valuetext',s.x+' '+r.key);
  $$('.scene-timeline i',host).forEach((n,j)=>n.classList.toggle('on',j===cursor));
  $('#scenePoint').innerHTML=`<div class="scene-sample"><b>${s.x} ${r.key}</b><span>${esc(r.input)}</span><b class="${r.ok?'good':'warn'}">${r.ok?'一致':'偏差'}</b></div>
  <small>${s.y}</small><div class="scene-values"><div><small>规则推导</small><strong>${esc(desc(r.expected))}</strong></div><div><small>程序输出</small><strong>${esc(desc(r.actual))}</strong></div></div>
  ${r.note?`<small>${esc(r.note)}</small>`:''}`;
 }
 const range=$('#sceneRange');
 range.oninput=()=>focus(+range.value);
 $('#scenePrev').onclick=()=>focus(cursor-1);
 $('#sceneNext').onclick=()=>focus(cursor+1);
 $('#sceneJump').onclick=()=>{
  for(let n=1;n<=rows.length;n++){
   const k=(cursor+n)%rows.length;
   if(!rows[k].ok)return focus(k);
  }
 };
 $('#sceneCopy').onclick=async()=>{
  try{await navigator.clipboard.writeText(prompt);toast('已复制提问')}
  catch{$('textarea',host).select();toast('请复制选中的提问')}
 };
 $('#sceneScript').onclick=()=>download(`ForgeLab_${id}_scene.py`,source+api.harness(id,data));
 $('#sceneSave').onclick=()=>csvFile(`ForgeLab_${id}_scene.csv`,[s.x,'输入','参考','实际','逐行判定','参考说明','完整结果判定','额外差异'],
  rows.map((r,i)=>[r.key,r.input,desc(r.expected),desc(r.actual),r.ok?'一致':'偏差',r.note||'',ok?'一致':'有偏差',i?'':discrepancies.join('。')]));
 focus(cursor);
}
function replayPage(id){
 const api=window.SceneRun,s=api.scenarios[id],p=projects[id];
 track('replay/'+id);
 const starter=projectSource(id).starter;
 const getSource=()=>state.ide[id]?.code??starter;
 const source=getSource();
 const draft=sceneCache.get(id)||{raw:s.demos[0][1],prediction:''};
 sceneCache.set(id,draft);
 const fromLab=api.labInput(id,state.drafts[id]);
 frame(`${crumbs([['projects','项目工坊'],['project/'+id,p.title],[null,'场景联调']])}
 <div class="page-title"><div><h1>${s.title}</h1><p>用你写的 Python 程序跑一段连续输入，对照规则找到第一处差异。</p></div><div class="actions">${action('coach','问助教','spark','secondary sm')}${link('studio/'+id,'编辑程序','code','secondary sm')}</div></div>
 <nav class="direction-pills" aria-label="选择回放项目">${ids.map(k=>`<a href="#replay/${k}" ${id===k?'aria-current="page"':''}>${routes[k].name}</a>`).join('')}</nav>
 <div class="scene-split"><section class="panel">
 <h2>1　准备场景</h2><p>${s.task}</p>
 <div class="presets">${s.demos.map(([name],i)=>`<button data-scene="${i}">${name}</button>`).join('')}${fromLab?'<button data-scene="lab">带入实验数据</button>':`<a class="link" href="#lab/${id}">去实验采样</a>`}</div>
 <p class="scene-why" id="sceneWhy" hidden>${s.fromLab}</p>
 <label for="sceneData">${s.input}</label><textarea id="sceneData" aria-describedby="sceneForm" rows="${id==='iot'?7:4}" spellcheck="false" maxlength="7000"></textarea><small id="sceneForm">${s.form}</small>
 <label for="sceneGuess">先猜一猜 <small>选填</small></label><p>${s.predict}</p><input type="text" id="sceneGuess" maxlength="240" placeholder="写一句预测，运行后对照">
 <div class="actions"><button class="btn primary" id="sceneStart">${icon('play',16)}运行我的代码</button><button class="btn secondary" id="sceneCancel" hidden>停止</button></div>
 <p class="fine">仅在此标签页暂存场景，跳到编辑器再返回可继续使用，刷新后清空。只运行你信任的程序。</p>
 </section><section class="panel"><h2>2　核对输出</h2>
 <details class="scene-log"><summary>${p.filename} · ${source===starter?'起步代码':'编辑器草稿'} · 查看源码</summary><pre>${escapeText(source)}</pre></details>
 <p role="status" id="sceneStatus"></p><div id="sceneResult"></div>
 </section></div>`,'scene-page');
 const raw=$('#sceneData'),guess=$('#sceneGuess'),why=$('#sceneWhy'),start=$('#sceneStart'),stop=$('#sceneCancel');
 const status=$('#sceneStatus'),host=$('#sceneResult'),buttons=$$('[data-scene]');
 let abort,serial=0;
 function sync(){
  draft.raw=raw.value;draft.prediction=guess.value;
  why.hidden=!(fromLab&&draft.raw===fromLab);
  buttons.forEach(b=>b.setAttribute('aria-pressed',String(raw.value===(b.dataset.scene==='lab'?fromLab:s.demos[b.dataset.scene][1]))));
  host.innerHTML='';
  status.textContent=source===starter?'可以先运行起步代码，找到尚未实现的行为，再到编辑器修改。':'确认源码后点击运行。结果只检验当前场景。';
 }
 raw.value=draft.raw;guess.value=draft.prediction;sync();
 raw.oninput=sync;
 guess.oninput=()=>{draft.prediction=guess.value};
 for(const b of buttons)b.onclick=()=>{
  const i=b.dataset.scene;
  raw.value=i==='lab'?fromLab:s.demos[i][1];guess.value='';sync();
 };
 function busy(value){
  stop.hidden=!value;
  for(const el of [raw,guess,start,...buttons])el.disabled=value;
 }
 function problem(message){
  status.textContent='回放未完成';
  host.innerHTML=`<pre class="warn">${escapeText(message)}</pre><p>${s.explain}</p>${link('studio/'+id,'检查 '+s.fn,'code','secondary sm')}`;
 }
 function finish(){serial++;abort?.();abort=null;busy(false)}
 stop.onclick=()=>{finish();status.textContent='已停止，可修改输入后重试。'};
 start.onclick=()=>{
  if(start.disabled)return;
  host.innerHTML='';
  let data;
  try{data=api.parse(id,raw.value)}catch(e){
   status.textContent=e.message;raw.focus();return;
  }
  if(source!==getSource())return problem('程序已在其他页面修改，请重新进入场景联调。');
  if(!source.trim()||source.length>80000)return problem('请先在编辑器中保留 1 至 80000 个字符的代码。');
  const token=++serial;
  busy(true);
  try{
   abort=runPython(source+api.harness(id,data),p.filename,
    message=>{if(token===serial)status.textContent=message},out=>{
     if(token!==serial)return;
     abort=null;busy(false);
     if(getSource()!==source)return problem('执行期间程序已变，请重新进入并复测。');
     try{
      const result=api.judge(id,data,api.unpack(out));
      sceneReport(host,id,data,result,source,guess.value);
      status.textContent=result.ok?'执行完成 · 当前场景通过':'执行完成 · 当前场景有偏差';
      if(window.matchMedia?.('(max-width: 780px)').matches)status.scrollIntoView({block:'center'});
     }catch(err){problem(err.message)}
    });
  }catch(e){finish();problem(e.message)}
 };
 cleanup=finish;
}
