
'use strict';
// Independent, small input domains. The editor's Python is always run by studio.js.
const forgeBench=(()=>{
 const cap=10;
 const contract=id=>window.projects[id].contract;
 // 直角锚点必须与 Python 验收中的整数坐标一致，避免把舍入噪声带入误差边界。
 function component(deg,axis){
  if(deg%90===0)return [[1,0,-1,0],[0,1,0,-1]][axis][(deg/90%4+4)%4];
  return (axis?Math.sin:Math.cos)(deg*(Math.PI/180));
 }
 const txt=(name,max=96)=>({name,max});
 const num=(name,lo,hi,decimal=false)=>({name,lo,hi,decimal,max:16});
 const select=(name,options)=>({name,options});
 const specs={
  embedded:{
   get fn(){return contract('embedded').fn},fields:[num('上一帧 (%)',0,100),num('请求值 (%)',-1000,1000)],
   presets:[['快速上调','10','90'],['越过上限','95','120'],['负值','3','-8'],['小幅下调','60','55']],
   help:'输入整数。目标在 0 至 100 内，每帧变化最多 20 个百分点。',
   expected:([last,request])=>Math.min(last+20,Math.max(last-20,Math.min(100,Math.max(0,request)))),
   valid:x=>Number.isSafeInteger(x),
   describe:([last,request])=>`目标 ${Math.min(100,Math.max(0,request))}%，本帧允许 ${Math.max(0,last-20)}% 至 ${Math.min(100,last+20)}%。`,
   delta:(x,y)=>`相差 ${Math.abs(x-y)} 个百分点`
  },
  industrial:{
   get fn(){return contract('industrial').fn},fields:[select('原状态',['正常','告警']),select('已连续命中',['0 次','1 次']),num('温度 (°C)',-100,500,true)],
   presets:[['触发边界','0','1','80'],['恢复边界','1','1','75'],['丢样','1','1',''],['滞回区','0','1','78']],
   help:'温度留空代表丢样。两个返回值依次是告警状态和连续命中次数。',
   expected:([active,count,v])=>{
    const hits=v!==null&&(active?v<=75:v>=80)?count+1:0;
    return hits===2?[!active,0]:[active,hits];
   },
   valid:x=>Array.isArray(x)&&x.length===2&&typeof x[0]==='boolean'&&Number.isSafeInteger(x[1]),
   describe:([active,n,v])=>v===null?'丢样打断计数，原状态保持。':`${active?'恢复条件 ≤ 75':'触发条件 ≥ 80'} °C。`+((active?v<=75:v>=80)?n?'第二次命中，翻转后清零。':'首次命中，继续观察。':'本次未命中，清零计数。'),
   delta:(x,y)=>[x[0]!==y[0]?'状态不符':'',x[1]!==y[1]?`计数相差 ${Math.abs(x[1]-y[1])}`:''].filter(Boolean).join('，')
  },
  robot:{
   get fn(){return contract('robot').fn},fields:[num('肩角 a (°)',-360,360,true),num('相对肘角 b (°)',-360,360,true)],
   presets:[['直角','90','-90'],['伸直','0','0'],['折回','15','180'],['斜向','-32.5','60']],
   help:'本项目两杆长 120 和 80 mm。坐标以 mm 计，距离误差需小于 0.000001 mm。',
   expected:([a,b])=>[0,1].map(i=>120*component(a,i)+80*component(a+b,i)),
   valid:x=>Array.isArray(x)&&x.length===2&&x.every(Number.isFinite),
   describe:([a,b])=>`第一杆角度 ${a}°，第二杆绝对角度 ${a+b}°。`,
   delta:(x,y)=>`末端偏差 ${Math.hypot(x[0]-y[0],x[1]-y[1]).toPrecision(4)} mm`
  },
  iot:{
   get fn(){return contract('iot').fn},fields:[txt('订阅过滤器'),txt('发布主题')],
   presets:[['空层','plant/+/temp','plant//temp'],['父层','a/#','a'],['系统主题','#','$SYS/count'],['非法过滤器','a/#/c','a/b/c']],
   help:'限 96 个可打印 ASCII 字符。允许测试非法过滤器，发布主题不能含通配符。',
   expected:args=>mqttMatch(...args),
   valid:x=>typeof x==='boolean',
   describe:args=>traceTopic(...args).at(-1),
   delta:(x,y)=>y?'漏收这条消息':'误收这条消息'
  }
 };
 // 使用与 JSON 传给 Python 的数值相同的有效位。阈值附近不能先四舍五入。
 const format=x=>x===null?'None':typeof x==='boolean'?(x?'True':'False'):typeof x==='string'?JSON.stringify(x):Array.isArray(x)?`(${x.map(format).join(', ')})`:String(x);
 const same=(a,b)=>JSON.stringify(a)===JSON.stringify(b);
 function normalize(s){return s.trim().replace(/[０-９＋－．]/g,c=>String.fromCharCode(c.charCodeAt(0)-65248)).replace(/−/g,'-')}
 function parse(id,fields){
  const spec=Object.hasOwn(specs,id)?specs[id]:null;
  if(!spec||!Array.isArray(fields)||spec.fields.length!==fields.length)return {error:'参数数量不正确'};
  const args=[];
  for(const [i,f] of spec.fields.entries()){
   const raw=fields[i];
   if(typeof raw!=='string'||raw.length>(f.max??1))return {error:`请检查${f.name}的长度`};
   if(f.options){
    if(!['0','1'].includes(raw))return {error:`请选择${f.name}`};
    args.push(i===0?raw==='1':Number(raw));
   }else if(id==='iot'){
    if(/[^\x20-\x7e]/.test(raw))return {error:`${f.name}请使用可打印的 ASCII 字符`};
    if(i===1&&!mqttTopicValid(raw))return {error:'发布主题不能为空或包含通配符'};
    args.push(raw);
   }else{
    const s=normalize(raw);
    if(id==='industrial'&&!s){args.push(null);continue}
    if(!/^[+-]?(?:\d+(?:\.\d*)?|\.\d+)$/.test(s)||+s<f.lo||+s>f.hi||(!f.decimal&&!Number.isInteger(+s)))return {error:`${f.name}应为 ${f.lo} 至 ${f.hi} 的${f.decimal?'数值':'整数'}`};
    args.push(+s);
   }
  }
  return {args,expected:spec.expected(args),call:`${spec.fn}(${args.map(format).join(', ')})`};
 }
 // Always quote twice. Only the hardcoded function name can become Python syntax.
 function harness(id,rows){
  if(!Object.hasOwn(specs,id)||!rows.length||rows.length>cap)throw Error('无有效用例');
  const inputs=rows.map(row=>{const p=parse(id,row);if(p.error)throw Error(p.error);return p.args});
  const {fn,test,require:shape}=contract(id);
  return `
def _forge_test():
    import json, math
    cases = json.loads(${JSON.stringify(JSON.stringify(inputs))})
    results = []
    for args in cases:
        try:
            value = ${fn}(*args)
            if not (${test}):
                results.append({"error": "应返回${shape}，实际 " + repr(value)[:140]})
            else:
                results.append({"actual": value})
        except Exception as e:
            results.append({"error": (type(e).__name__ + ": " + str(e))[:160]})
    print("\\n__FORGE_BENCH__" + json.dumps(results, ensure_ascii=False, allow_nan=False))
_forge_test()
`;
 }
 function read(rows,result){
  if(result.error)throw Error(result.error);
  try{
   const line=result.output.trimEnd().split('\n').pop();
   if(line.startsWith('__FORGE_BENCH__')){
    const results=JSON.parse(line.slice('__FORGE_BENCH__'.length));
    if(Array.isArray(results)&&results.length===rows.length)return results;
   }
  }catch{}
  throw Error('未收到完整的自测输出。请减少调试打印并检查代码能否执行到末尾。');
 }
 function measure(id,fields,value){
  const p=parse(id,fields),spec=specs[id];
  if(p.error||!value)return null;
  if(typeof value.error==='string'&&value.error)return {fields:fields.slice(),error:value.error.slice(0,200),pass:false};
  const x=value.actual,y=p.expected;
  if(!spec.valid(x))return null;
  const pass=id==='robot'?Math.hypot(x[0]-y[0],x[1]-y[1])<contract(id).tolerance:same(x,y);
  return {fields:fields.slice(),actual:x,pass};
 }
 function draft(id,raw){
  if(!Object.hasOwn(specs,id)||!raw||typeof raw!=='object'||Array.isArray(raw))return null;
  const spec=specs[id];
  const validArray=Array.isArray(raw.fields)&&raw.fields.length===spec.fields.length&&spec.fields.every((f,i)=>{
   const v=raw.fields[i];return typeof v==='string'&&v.length<=(f.max??1)&&!(/[\u0000-\u001f]/.test(v))&&(!f.options||v==='0'||v==='1');
  });
  const fields=validArray?raw.fields.slice():spec.presets[0].slice(1);
  const cases=[],runs=[];
  for(const row of Array.isArray(raw.cases)?raw.cases.slice(0,cap):[]){
   const p=parse(id,row);
   if(!p.error&&!cases.some(f=>same(parse(id,f).args,p.args)))cases.push(row.slice());
  }
  for(const r of Array.isArray(raw.runs)?raw.runs.slice(0,cap+1):[]){
   const rec=measure(id,r?.fields,r);
   if(rec&&!runs.some(v=>same(v.fields,r.fields))&&[fields,...cases].some(f=>same(f,r.fields)))runs.push(rec);
  }
  return {fields,cases,runs};
 }
 const verdict=(id,r)=>{
  if(r.error)return r.error;
  const p=parse(id,r.fields);
  const diff=r.pass?'通过':specs[id].delta(r.actual,p.expected);
  return `实际 ${format(r.actual)} · ${diff}`;
 };
 function report(id){
  const d=draft(id,state.bench?.[id]);
  if(!d||!d.cases.length&&!d.runs.length)return '';
  const rows=d.cases.slice();
  if(d.runs.some(r=>same(r.fields,d.fields))&&!rows.some(f=>same(f,d.fields)))rows.push(d.fields);
  const lines=rows.map(f=>{
   const p=parse(id,f),r=d.runs.find(v=>same(v.fields,f));
   return `    ${p.call}  期望 ${format(p.expected)}  ${r?verdict(id,r).replace(/[\r\n]/g,' '):'待测试'}`;
  });
  return `自定义用例 · 通过 ${d.runs.filter(r=>r.pass).length} / ${rows.length}，其中 ${rows.length-d.runs.length} 项待测试\n\n${lines.join('\n')}`;
 }
 return {cap,specs,format,same,parse,harness,read,measure,draft,report,verdict};
})();
window.benchDraft=forgeBench.draft;
window.benchReport=forgeBench.report;


function mountBench(root,id,launch,jump){
 const {cap,specs,format,same,parse,harness,read,measure,draft,verdict}=forgeBench,s=specs[id];
 const bank=state.bench??={},d=bank[id]=draft(id,bank[id]||{});
 const q=sel=>root.querySelector(sel);
 const field=(f,i)=>`<label>${f.name}${f.options?`<select data-input="${i}">${f.options.map((label,j)=>`<option value="${j}">${label}</option>`).join('')}</select>`:`<input data-input="${i}" maxlength="${f.max}" spellcheck="false" autocomplete="off" autocapitalize="none" placeholder="${id==='industrial'?'空白 = 丢样':id==='iot'?'':'如 0'}">`}</label>`;
 root.innerHTML=`<div class="fb-title"><b>函数自测</b><button type="button" id="fbJump" class="link" title="定位函数">${icon('code',16)}${s.fn}()</button></div>
 <p class="fb-desc">${s.help}${s.fn}() 应返回${window.projects[id].contract.require}。</p>
 <div class="fb-presets">${s.presets.map(([label],i)=>`<button data-fill="${i}">${label}</button>`).join('')}</div>
 <form><div class="fb-fields ${id}">${s.fields.map(field).join('')}</div>
 <div class="fb-preview"></div><div class="fb-actions"><button type="submit" class="btn primary sm" id="fbRun">${icon('play',15)}运行当前</button><button type="button" class="btn secondary sm" id="fbAdd">加入用例集</button></div></form>
 <div id="fbMessage" role="status"></div>
 <div class="fb-bar"><b id="fbCount"></b><button class="btn secondary sm" id="fbAll">回归测试</button></div>
 <div class="fb-list"></div><small>自测仅验证 ${s.fn}()。项目验收请点「运行测试」。</small>`;
 const inputs=Array.from(root.querySelectorAll('[data-input]'));
 const message=q('#fbMessage');
 let busy=false,stale=false;
 const resultFor=f=>d.runs.find(r=>same(r.fields,f));
 const indexOf=f=>d.cases.findIndex(other=>same(parse(id,other).args,parse(id,f).args));
 const resultTag=r=>r?`<span class="${r.pass?'oktext':'warntext'}">${escapeText(verdict(id,r))}</span>`:'';
 function redraw(){
  const p=parse(id,d.fields),res=resultFor(d.fields);
  q('.fb-preview').innerHTML=p.error?`<div class="warntext">${escapeText(p.error)}</div>`:
   `<code>${escapeText(p.call)}</code><div>期望 ${escapeText(format(p.expected))}</div>${resultTag(res)}<small>${escapeText(s.describe(p.args))}</small>`;
  const duplicate=!p.error&&indexOf(d.fields)!==-1;
  q('#fbRun').disabled=busy||!!p.error;
  q('#fbAdd').disabled=busy||!!p.error||duplicate||d.cases.length>=cap;
  q('#fbAdd').textContent=duplicate?'已加入':d.cases.length>=cap?'已达上限':'加入用例集';
  for(const btn of root.querySelectorAll('[data-fill]')){
   btn.disabled=busy;btn.setAttribute('aria-pressed',same(d.fields,s.presets[btn.dataset.fill].slice(1)));
  }
  for(const el of inputs)el.disabled=busy;
  q('#fbAll').disabled=busy||!d.cases.length;
  q('#fbCount').textContent=`用例集 ${d.cases.length} / ${cap}`;
  q('.fb-list').innerHTML=d.cases.map((f,i)=>{
   const p=parse(id,f),r=resultFor(f);
   return `<div class="fb-row"><button data-load="${i}" ${busy?'disabled':''} title="将这组输入载入表单"><code>${escapeText(p.call)}</code><small>期望 ${escapeText(format(p.expected))} · ${r?resultTag(r):'待测试'}</small></button><button data-remove="${i}" ${busy?'disabled':''} aria-label="删除用例 ${i+1}">${icon('close',16)}</button></div>`;
  }).join('')||'<p>把容易出错的输入加进来，改完代码后一键复测。</p>';
 }
 function trim(){
  d.runs=d.runs.filter(r=>[d.fields,...d.cases].some(f=>same(f,r.fields)));
 }
 function sync(){
  d.fields=inputs.map(el=>el.value);trim();message.textContent='';redraw();persist();
 }
 function fill(fields){
  inputs.forEach((el,i)=>el.value=fields[i]);
 }
 function choose(fields){
  fill(fields);sync();root.scrollTop=0;
 }
 function run(cases){
  if(busy||!cases.length||cases.some(f=>parse(id,f).error))return;
  const rows=cases.map(f=>f.slice());
  launch(harness(id,rows),(result,codeChanged)=>{
   if(codeChanged){message.textContent='运行中代码已更改，请重新自测。';return}
   stale=false;
   d.runs=d.runs.filter(r=>!rows.some(f=>same(r.fields,f)));
   try{
    const tests=read(rows,result).map((x,i)=>measure(id,rows[i],x));
    if(tests.includes(null))throw Error('返回数据格式错误，请检查函数定义。');
    d.runs.push(...tests);
    const n=tests.filter(r=>r.pass).length;
    message.textContent=`本次通过 ${n} / ${rows.length} 项。`+(n<rows.length?'查看实际值与期望值的差异。':'');
   }catch(e){message.textContent=String(e.message).slice(-900)}
   redraw();persist();
  });
 }
 inputs.forEach(el=>el.oninput=sync);
 q('#fbJump').onclick=()=>jump(s.fn);
 q('form').onsubmit=e=>{e.preventDefault();run([d.fields])};
 q('#fbAll').onclick=()=>run(d.cases);
 q('#fbAdd').onclick=()=>{
  if(busy||d.cases.length>=cap||parse(id,d.fields).error||indexOf(d.fields)!==-1)return;
  d.cases.push(d.fields.slice());message.textContent=`已加入第 ${d.cases.length} 条用例。`;redraw();persist();
 };
 root.onclick=e=>{
  const b=e.target.closest('button');
  if(!b||busy)return;
  if(b.dataset.fill!==undefined)choose(s.presets[b.dataset.fill].slice(1));
  if(b.dataset.load!==undefined)choose(d.cases[b.dataset.load]);
  if(b.dataset.remove!==undefined){
   d.cases.splice(+b.dataset.remove,1);trim();message.textContent='已从用例集移除。';redraw();persist();
  }
 };
 fill(d.fields);redraw();
 return {
  busy(b){busy=b;redraw()},
  changed(){
   if(d.runs.length||!stale){
    d.runs=[];stale=true;message.textContent='代码已修改，旧结果已清除。';redraw();
   }
  },
  summary(){return stale?'代码已修改，请重新自测':`自测 ${s.fn}() · 不计入项目验收`}
 };
}

