
'use strict';
// 按专题提供的可编辑故障代码。预期值和输入独立于浏览器实验的运行状态。
function repairCase(id){
 const cases={
 aicoach:['检查 PWM 舍入边界',1,'高电平时间以微秒表示，输入为非负数。返回最接近的整数，若恰好在两数中间，则选择较大者。','试试 2.5 与 3.5，分别观察四舍五入和 Python 默认取整。','def rounded(t):\n    return round(t)','round(t)','int(t + 0.5)',[
 ['恰好一半','rounded(2.5)',3],['普通输入','rounded(3.1)',3],['零与不足半格','rounded(0)',0],['第二个半值','rounded(3.5)',4]]],
 aiml:['混淆矩阵的分母',2,'tp 是检出的故障数，fp 是误报数，fn 是漏检数。返回故障召回率。没有真正故障时按本接口约定返回 None。','在分母里数真正发生的全部故障，包括漏掉的故障。','def recall(tp, fp, fn):\n    total = tp + fp\n    return tp / total if total else None','tp + fp','tp + fn',[
 ['存在漏检','recall(3, 0, 1)',0.75],['没有正例','recall(0, 3, 0)',null],['全部漏掉','recall(0, 0, 2)',0],['误报与漏检分别计数','recall(2, 2, 2)',0.5]]],

 mes:['复检记录的先后顺序',1,'同一批次有若干 (分钟, 检验编号, 结果) 记录。优先采用时间最晚的一条，同一分钟取编号最大者。空列表返回 PENDING。','想一想补录历史数据时，检验编号和检验时间是否还会同步增加。Python 可以按元组逐项比较。',
`def latest(records):
    if not records:
        return "PENDING"
    row = max(records, key=lambda r: r[1])
    return row[2]`,'r[1]','(r[0], r[1])',[
 ['零条或一条检验','latest([])','PENDING'],['复检改变结论',`latest([(3, 1, "FAIL"), (8, 2, "PASS")])`,'PASS'],['同一分钟出现两次',`latest([(6, 4, "PASS"), (6, 3, "FAIL")])`,'PASS'],['事后补录旧结果',`latest([(7, 8, "PASS"), (2, 9, "FAIL")])`,'PASS']]],
 can:['检查车载信号是否过期',2,'now 和 last 的单位都是毫秒，前者不早于后者。没有有效样本时 last 是 None，返回 MISSING。相隔满 60 毫秒返回 STALE，其余返回 OK。','注意信号可能恰好在系统启动的第 0 毫秒到达。另外，恰好 60 毫秒属于哪一区间？',
`def quality(now, last):
    if not last:
        return "MISSING"
    if now - last > 60:
        return "STALE"
    return "OK"`,'not last:\n        return "MISSING"\n    if now - last >','last is None:\n        return "MISSING"\n    if now - last >=',[
 ['无样本','quality(10, None)','MISSING'],['启动就收到','quality(5, 0)','OK'],['尚未过期','quality(99, 40)','OK'],['刚过期与长时间断流','quality(100, 40)','STALE']]],
 pi:['修复条件积分的方向判断',2,'请求功率 raw 的上限为 100，下限为 0。只有在输出到达或超过边界且误差 error 会推动它继续越界时，才返回 True 暂停积分。积分增益为正。','越过上限而误差为负时，让积分减小有助于恢复。下限的情形方向相反。',
`def freeze(raw, error):
    return raw >= 100 or raw <= 0`,'raw >= 100 or raw <= 0','(raw >= 100 and error > 0) or (raw <= 0 and error < 0)',[
 ['正误差与上限','freeze(100, 4)',true],['上限回调与零误差','freeze(108, -2)',false],['下限回升与零误差','freeze(-5, 1)',false],['负误差与下限','freeze(0, -1)',true]]],
 adc:['窗口尚未填满',2,'给定非空采样数组 xs 和正整数 width，返回最近 width 个点的平均值。刚开机时，只对已有的样本求平均。','看一下窗口切片的实际长度。假设数组中现在只有一个值，输出应该是多少？',
`def smooth(xs, width):
    window = xs[-width:]
    return sum(window) / width`,'/ width','/ len(window)',[
 ['第一个点','smooth([12], 4)',12],['启动第二拍','smooth([7, 9], 4)',8],['移出旧值','smooth([10, 16, 13, 25], 3)',18],['只取当前','smooth([5, 2], 1)',2]]],
 ik:['检查内外工作半径',1,'两杆长 120 和 90 毫米。仅考虑几何可达性，忽略关节限位。坐标 (x, y) 位于可达圆环或其边界时返回 True。','完全伸直能达到最远位置。两根杆子朝相反方向时，末端与原点之间还有多少距离？',
`from math import hypot

def reachable(x, y):
    radius = hypot(x, y)
    return radius <= 120 + 90`,'radius <= 120 + 90','abs(120 - 90) <= radius <= 120 + 90',[
 ['原点附近','reachable(0, 10)',false],['折叠边界及内侧','reachable(18, 24)',true],['伸直边界及可达区','reachable(0, -210)',true],['超出外圈','reachable(210, 1)',false]]],
 modbus:['按低字优先重组计数器',2,'每个寄存器已按字节顺序解成 0 到 65535 的整数。设备先给出低字 low，随后给出高字 high。请返回完整的 32 位无符号计数。','单个寄存器有 16 位。将高字放到高 16 位，试着让计数从 65535 增加到 65536。',
`def total(low, high):
    return (low << 16) | high`,'(low << 16) | high','(high << 16) | low',[
 ['双字合并','total(0, 0)',0],['低字全为 1','total(65535, 0)',65535],['进位','total(0, 1)',65536],['最高位置位','total(2, 32768)',2147483650]]]
 };
 const [title,unit,task,hint,starter,bug,fix,checks]=cases[id];
 // 每个公开例子至少配一项额外检查。重点覆盖相反结论、边界与类型。
 const probes={
  aicoach:[
   [['rounded(0.5)',1]],[['rounded(3.6)',4]],[['rounded(0.49)',0]],[['rounded(4.5)',5]]
  ],
  aiml:[
   [['recall(1, 7, 2)',1/3]],[['recall(0, 0, 0)',null]],[['recall(0, 9, 2)',0]],[['recall(5, 12, 0)',1]]
  ],
  mes:[
   [[`latest([(9, 1, "FAIL")])`,'FAIL']],
   [[`latest([(3, 4, "PASS"), (8, 2, "FAIL")])`,'FAIL']],
   [[`latest([(6, 2, "PASS"), (6, 4, "FAIL")])`,'FAIL']],
   [[`latest([(7, 8, "FAIL"), (2, 9, "PASS"), (7, 5, "PASS")])`,'FAIL']]
  ],
  can:[
   [['quality(0, None)','MISSING']],[['quality(60, 0)','STALE']],
   [['quality(65, 65)','OK']],[['quality(401, 50)','STALE']]
  ],
  pi:[
   [['freeze(108, 4)',true],['freeze(76, 4)',false]],
   [['freeze(100, 0)',false],['freeze(100, -1)',false]],
   [['freeze(0, 0)',false],['freeze(0, 1)',false]],
   [['freeze(-5, -1)',true],['freeze(4, -1)',false]]
  ],
  adc:[
   [['smooth([3], 1)',3]],[['smooth([2, 5], 7)',3.5]],
   [['smooth([7, 2, 5, 1], 3)',8/3]],[['smooth([3, 4], 1)',4]]
  ],
  ik:[
   [['reachable(0, 0)',false]],[['reachable(29, 0)',false]],
   [['reachable(100, 100)',true]],[['reachable(211, 0)',false]]
  ],
  modbus:[
   [['total(2, 1)',65538]],[['total(65535, 65535)',4294967295]],
   [['total(0, 2)',131072]],[['total(5, 32769)',2147549189]]
  ]
 }[id];
 const count=probes.reduce((n,group)=>n+group.length,checks.length);
 return {title,unit,task,hint,starter,solution:starter.replace(bug,fix),checks,probes,count};
}
function repairLiteral(value){
 if(value===null)return 'None';
 if(typeof value==='boolean')return value?'True':'False';
 return JSON.stringify(value);
}
function repairTests(id){
 const c=repairCase(id);
 const groups=c.checks.map(([name,expr,want],i)=>{
  const rows=[[expr,want],...c.probes[i]].map(([call,v])=>
   `            (${JSON.stringify(call)}, lambda: ${call}, ${repairLiteral(v)})`);
  return `        (${JSON.stringify(name)}, [\n${rows.join(',\n')}\n        ])`;
 });
 const numeric=['adc','aiml'].includes(id);
 const sameType=numeric
  ?'value is None if expected is None else type(value) in (float, int)'
  :'type(value) is type(expected)';
 const equalValue=numeric?'(expected is None or abs(value - expected) <= 1e-9)':'value == expected';
 return `

# 每组先测公开例子，再核对边界。异常只中止当前组，其他组继续执行。
def _forge_check():
    groups = [
${groups.join(',\n')}
    ]
    lines = []
    for i, (name, cases) in enumerate(groups):
        for j, (call, run, expected) in enumerate(cases):
            try:
                value = run()
                same_type = ${sameType}
                if same_type and ${equalValue}:
                    continue
                detail = "实际 " + repr(value)[:140]
                if not same_type:
                    detail += "，检查返回类型"
                if not j:
                    detail += "，预期 " + repr(expected)
            except Exception as exc:
                detail = type(exc).__name__ + " · " + " ".join(str(exc).splitlines())[:140]
            source = "扩展输入" if j else "公开输入"
            lines.append(f"FG{i} FAIL {name} · {source} {call} · {detail}")
            break
        else:
            lines.append(f"FG{i} OK {name} · {len(cases)} 个输入均通过")
    print("\\n" + "\\n".join(lines))

_forge_check()
`;
}
function repairOutcome(id,output){
 const c=repairCase(id),lines=output.trimEnd().split(/\r?\n/).slice(-c.checks.length);
 return c.checks.map(([name],i)=>{
  const line=lines[i]||'';
  if(line===`FG${i} OK ${name} · ${1+c.probes[i].length} 个输入均通过`)return true;
  return line.startsWith(`FG${i} FAIL ${name} · `)?false:null;
 });
}
// 原代码与通过时的代码一致，才能承认当前成绩。旧版自写答案主动复测，不自动运行。
function repairRecord(id,entry){
 const c=repairCase(id),p=entry?.proof;
 const input=typeof entry?.code==='string'?entry.code:'',code=input.slice(0,120000);
 const current=p?.rule===2&&p.id===id&&p.code===code;
 if(entry?.passed===true&&input===code&&code.trim()&&code!==c.starter&&(current||(!p&&code===c.solution))){
  return {code,passed:true,proof:{rule:2,id,code}};
 }
 const pending=!!code.trim()&&(entry?.passed===true||entry?.needsRetest===true);
 return pending?{code,passed:false,needsRetest:true}:{code,passed:false};
}
window.repairRecord=repairRecord;
function repairButton(id){
 const saved=state.repairs[id];
 return link('fix/'+id,saved?.passed?'代码已通过':saved?.needsRetest?'纠错待复测':saved?'继续修代码':'修一段代码','code','secondary sm')
}
function repairPage(id){
 const t=topicOf(id),c=repairCase(id);
 const saved=state.repairs[id]=repairRecord(id,state.repairs[id]||{code:c.starter});
 const types={aicoach:'脉宽返回 int。',modbus:'计数返回 int。',pi:'使用布尔值 True 或 False。',ik:'使用布尔值 True 或 False。',adc:'数值允许的绝对误差不超过 1e-9。',aiml:'数值允许的绝对误差不超过 1e-9。'};
 const initial=()=>saved.passed?`上次通过全部 4 组，共 ${c.count} 个输入。`:saved.needsRetest?'旧代码已保留，请重新运行，核对新增的扩展输入。':'等待运行 · 4 组测试';
 track('fix/'+id);
 frame(`${crumbs([['topics','专题课'],[readPath(id,c.unit),t.title],[null,'Python 纠错']])}
 <div class="page-title"><div><h1>${c.title}</h1><p>先读输入和预期值，预测哪组会失败。运行后修改代码，再用同一组用例验证。</p></div>${link('workshop/'+id,'配套实验','flask','secondary sm')}</div>
 ${askStrip(1)}<div class="fix-grid"><div class="panel"><div class="section-row"><h3>Python 纠错</h3><button id="fixFile" class="link">${icon('download',16)}下载代码与测试</button></div>
 <p>${escapeText(c.task)}${types[id]||''}</p>
 <p class="muted" id="fixKeys">按 Ctrl 或 ⌘ + Enter 运行。按 Esc 再按 Tab 离开编辑区。</p>
 <div id="fixEditor"><textarea spellcheck="false" autocapitalize="off" maxlength="120000" aria-label="Python 代码" aria-describedby="fixKeys"></textarea></div>
 <div class="actions"><button class="btn primary sm" id="fixRun">${icon('play',16)}运行测试</button><button class="link" id="fixReset">恢复起步代码</button><button class="link" id="fixUndo" hidden>撤销恢复</button></div>
 <p class="muted">草稿自动保存在当前浏览器。若提示无法保存，请在关闭前导出备份。</p>
 <details><summary>思路提示</summary><p>${escapeText(c.hint)}</p></details><details id="fixShow"><summary>查看参考实现</summary><div id="fixReference"></div></details></div>
 <div class="panel"><div class="section-row"><h3>回归测试</h3>${link(readPath(id,c.unit),'回看原课','book','secondary sm')}</div>
 <p class="muted">共 ${c.count} 个输入。每组先核对公开示例，再检查边界或相反情形。失败时显示这一组最先出错的输入。</p>
 <p id="fixStatus" role="status">${initial()}</p>
 ${c.checks.map(([n,expr,want],i)=>`<section class="fix-case"><div class="section-row"><b>${n}</b><span id="fixCheck${i}"></span></div><code>${escapeText(expr)}</code><div>预期 ${escapeText(repairLiteral(want))}</div><small id="fixReason${i}" class="fix-reason warntext"></small></section>`).join('')}
 <pre id="fixLog" hidden></pre></div></div>`,'repair-page');
 const box=$('#fixEditor'),plain=$('textarea',box),status=$('#fixStatus'),run=$('#fixRun'),reset=$('#fixReset'),undo=$('#fixUndo'),log=$('#fixLog');
 plain.value=saved.code;
 const reference=$('#fixReference');
 $('#fixShow').ontoggle=e=>{reference.innerHTML=e.target.open?codeBlock(c.solution):''};
 let editor=null,stop=null,active=true,old,revision=0;
 function clear(message){
  status.textContent=message;status.classList.remove('oktext');
  for(let i=0;i<4;i++){$('#fixCheck'+i).textContent='';$('#fixReason'+i).textContent=''}
  log.textContent='';log.hidden=true
 }
 function cancel(){revision++;if(stop)stop();stop=null;run.innerHTML=icon('play',16)+'运行测试';reset.disabled=false}
 function edit(v){
  if(v===saved.code)return;
  cancel();undo.hidden=true;saved.code=v;saved.passed=false;delete saved.proof;delete saved.needsRetest;
  clear('代码已更改，请重新运行');persist();
 }
 function change(v){if(editor)editor.replace(v);else{plain.value=v;edit(v)}}
 function execute(){
  if(stop){cancel();clear('已停止');return}
  if(!saved.code.trim())return toast('请先填写函数');
  clear('准备运行');reset.disabled=true;run.textContent='停止';undo.hidden=true;
  const ticket=++revision,code=saved.code;
  const current=()=>active&&revision===ticket&&code===saved.code;
  const abort=runPython(code+repairTests(id),id+'_check.py',s=>{if(current())status.textContent=s},({output='',error=''})=>{
   if(!current())return;
   cancel();
   const flags=repairOutcome(id,output),lines=output.trimEnd().split(/\r?\n/).slice(-4);
   const count=flags.filter(Boolean).length;
   flags.forEach((pass,i)=>{
    const tag=$('#fixCheck'+i);
    tag.className=pass?'oktext':'warntext';
    tag.textContent=pass?'通过':pass===false?'未通过':'未运行';
    if(pass===false)$('#fixReason'+i).textContent=lines[i].slice(('FG'+i+' FAIL '+c.checks[i][0]+' · ').length);
   });
   saved.passed=count===4&&!error;
   delete saved.needsRetest;
   if(saved.passed)saved.proof={rule:2,id,code};else delete saved.proof;
   persist();
   status.classList.toggle('oktext',saved.passed);
   if(saved.passed)status.textContent=`全部通过 · 4 / 4 组，共 ${c.count} 个输入。`;
   else if(error)status.textContent='运行中断，请查看下方信息。';
   else if(flags.includes(null))status.textContent='未收到完整的验收输出。请减少调试打印，再运行测试。';
   else status.textContent=`通过 ${count} / 4 组。请对照失败输入，先手算，再修改函数。`;
   log.textContent=(output+'\n'+error).trim().replace(/^FG\d (OK|FAIL) /gm,'');log.hidden=false;
  });
  if(current())stop=abort;
 }
 run.onclick=execute;plain.oninput=()=>edit(plain.value);
 plain.onkeydown=e=>{if((e.ctrlKey||e.metaKey)&&e.key==='Enter'){e.preventDefault();execute()}};
 reset.onclick=()=>{if(c.starter===saved.code)return;old={...saved};change(c.starter);undo.hidden=false};
 undo.onclick=()=>{if(!old)return;change(old.code);Object.assign(saved,old);old=null;undo.hidden=true;clear(initial());persist()};
 $('#fixFile').onclick=()=>download(id+'_check.py',saved.code+repairTests(id));
 import('./runtime/editor.mjs').then(m=>{
  if(!active)return;
  const restoreFocus=box.ownerDocument?.activeElement===plain;
  editor=m.mount(box,saved.code,edit,execute,()=>toast('请将代码控制在 12 万字符以内'));plain.remove();
  const input=box.querySelector('.cm-content');
  input?.setAttribute('aria-describedby','fixKeys');
  if(restoreFocus)input?.focus({preventScroll:true});
 }).catch(()=>{});
 cleanup=()=>{active=false;stop?.();editor?.destroy()};
}

