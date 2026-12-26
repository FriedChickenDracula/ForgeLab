
'use strict';
// 按专题提供的可编辑故障代码。预期值和输入独立于浏览器实验的运行状态。
function repairCase(id){
 const cases={
 aicoach:['检查 PWM 舍入边界',1,'高电平时间以微秒表示，输入为非负数。返回最接近的整数，若恰好在两数中间，则选择较大者。','试试 2.5 与 3.5，分别观察四舍五入和 Python 默认取整。','def rounded(t):\n    return round(t)','round(t)','int(t + 0.5)',[
 ['恰好一半','rounded(2.5)',3],['普通输入','rounded(3.1)',3],['零脉宽','rounded(0)',0],['第二个半值','rounded(3.5)',4]]],
 aiml:['混淆矩阵的分母',2,'tp 是检出的故障数，fp 是误报数，fn 是漏检数。返回故障召回率。没有真正故障时按本接口约定返回 None。','在分母里数真正发生的全部故障，包括漏掉的故障。','def recall(tp, fp, fn):\n    total = tp + fp\n    return tp / total if total else None','tp + fp','tp + fn',[
 ['漏检一次','recall(3, 0, 1)',0.75],['没有正例','recall(0, 3, 0)',null],['全部漏掉','recall(0, 0, 2)',0],['误报和漏检相同','recall(2, 2, 2)',0.5]]],

 mes:['复检记录的先后顺序',1,'同一批次有若干 (分钟, 检验编号, 结果) 记录。优先采用时间最晚的一条，同一分钟取编号最大者。空列表返回 PENDING。','想一想补录历史数据时，检验编号和检验时间是否还会同步增加。Python 可以按元组逐项比较。',
`def latest(records):
    if not records:
        return "PENDING"
    row = max(records, key=lambda r: r[1])
    return row[2]`,'r[1]','(r[0], r[1])',[
 ['没有检验记录','latest([])','PENDING'],['先失败再通过',`latest([(3, 1, "FAIL"), (8, 2, "PASS")])`,'PASS'],['同一分钟出现两次',`latest([(6, 4, "PASS"), (6, 3, "FAIL")])`,'PASS'],['事后补录旧结果',`latest([(7, 8, "PASS"), (2, 9, "FAIL")])`,'PASS']]],
 can:['检查车载信号是否过期',2,'now 和 last 的单位都是毫秒，前者不早于后者。没有有效样本时 last 是 None，返回 MISSING。相隔满 60 毫秒返回 STALE，其余返回 OK。','注意信号可能恰好在系统启动的第 0 毫秒到达。另外，恰好 60 毫秒属于哪一区间？',
`def quality(now, last):
    if not last:
        return "MISSING"
    if now - last > 60:
        return "STALE"
    return "OK"`,'not last:\n        return "MISSING"\n    if now - last >','last is None:\n        return "MISSING"\n    if now - last >=',[
 ['无样本','quality(10, None)','MISSING'],['启动就收到','quality(5, 0)','OK'],['临界点前','quality(99, 40)','OK'],['临界点','quality(100, 40)','STALE']]],
 pi:['修复条件积分的方向判断',2,'请求功率 raw 的上限为 100，下限为 0。只有在输出到达或超过边界且误差 error 会推动它继续越界时，才返回 True 暂停积分。积分增益为正。','越过上限而误差为负时，让积分减小有助于恢复。下限的情形方向相反。',
`def freeze(raw, error):
    return raw >= 100 or raw <= 0`,'raw >= 100 or raw <= 0','(raw >= 100 and error > 0) or (raw <= 0 and error < 0)',[
 ['触及上限','freeze(100, 4)',true],['反向恢复','freeze(108, -2)',false],['低端回升','freeze(-5, 1)',false],['下限继续下降','freeze(0, -1)',true]]],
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
 ['靠近原点','reachable(0, 10)',false],['折叠边界','reachable(18, 24)',true],['伸直边界','reachable(0, -210)',true],['超出外圈','reachable(210, 1)',false]]],
 modbus:['按低字优先重组计数器',2,'每个寄存器已按字节顺序解成 0 到 65535 的整数。设备先给出低字 low，随后给出高字 high。请返回完整的 32 位无符号计数。','单个寄存器有 16 位。将高字放到高 16 位，试着让计数从 65535 增加到 65536。',
`def total(low, high):
    return (low << 16) | high`,'(low << 16) | high','(high << 16) | low',[
 ['全零','total(0, 0)',0],['刚好占满低字','total(65535, 0)',65535],['进位','total(0, 1)',65536],['最高位置位','total(2, 32768)',2147483650]]]
 };
 const [title,unit,task,hint,starter,bug,fix,checks]=cases[id];
 return {title,unit,task,hint,starter,solution:starter.replace(bug,fix),checks};
}
function repairTests(id){
 return '\n\n# 自测用例\n'+repairCase(id).checks.map(([name,expr,want],i)=>`
try:
    _v = ${expr}
    _expected = ${want===null?'None':typeof want==='boolean'?want?'True':'False':JSON.stringify(want)}
    _ok = _v == _expected and (isinstance(_v, bool) == isinstance(_expected, bool))
    print("FG${i}", "OK" if _ok else "FAIL", ${JSON.stringify(name)}, "预期", repr(_expected), "实际", repr(_v)[:160])
except Exception as exc:
    print("FG${i} FAIL", ${JSON.stringify(name)}, str(exc)[:160])`).join('\n')+'\n';
}
function repairButton(id){
 const saved=state.repairs[id];
 return link('fix/'+id,saved?.passed?'代码已通过':saved?'继续修代码':'修一段代码','code','secondary sm')
}
function repairPage(id){
 const t=topicOf(id),c=repairCase(id),saved=state.repairs[id]??={code:c.starter,passed:false};
 track('fix/'+id);
 frame(`${crumbs([['topics','专题课'],[readPath(id,c.unit),t.title],[null,'Python 纠错']])}
 <div class="page-title"><div><h1>${c.title}</h1><p>先读输入和预期值，预测哪组会失败。运行后修改代码，再用同一组用例验证。</p></div>${link('workshop/'+id,'配套实验','flask','secondary sm')}</div>
 ${askStrip(1)}<div class="fix-grid"><div class="panel"><div class="section-row"><h3>Python 纠错</h3><button id="fixFile" class="link">${icon('download',16)}下载代码与测试</button></div>
 <p>${escapeText(c.task)}</p>
 <div id="fixEditor"><textarea spellcheck="false" autocapitalize="off" maxlength="120000" aria-label="Python 代码">${escapeText(saved.code)}</textarea></div>
 <div class="actions"><button class="btn primary sm" id="fixRun">${icon('play',16)}运行测试</button><button class="link" id="fixReset">恢复起步代码</button><button class="link" id="fixUndo" hidden>撤销恢复</button></div>
 <p class="muted">草稿在本浏览器自动保存。按 Ctrl 或 ⌘ + Enter 运行。</p>
 <details><summary>思路提示</summary><p>${escapeText(c.hint)}</p></details><details><summary>查看参考实现</summary>${codeBlock(c.solution)}</details></div>
 <div class="panel"><div class="section-row"><h3>回归测试</h3>${link(readPath(id,c.unit),'回看原课','book','secondary sm')}</div>
 <p id="fixStatus" role="status">${saved.passed?'上次运行通过 4 / 4 组测试':'等待运行 · 4 组测试'}</p>
 ${c.checks.map(([n,expr,want],i)=>`<section class="fix-case"><div class="section-row"><b>${n}</b><span id="fixCheck${i}"></span></div><code>${escapeText(expr)}</code><div>预期 ${escapeText(typeof want==='boolean'?want?'True':'False':JSON.stringify(want))}</div></section>`).join('')}
 <pre id="fixLog" hidden></pre></div></div>`,'repair-page');
 const box=$('#fixEditor'),plain=$('textarea',box),status=$('#fixStatus'),run=$('#fixRun'),reset=$('#fixReset'),undo=$('#fixUndo'),log=$('#fixLog');
 let editor=null,stop=null,active=true,old;
 function clear(message){
  status.textContent=message;status.classList.remove('oktext');
  for(let i=0;i<4;i++)$('#fixCheck'+i).textContent='';
  log.hidden=true
 }
 function cancel(){if(stop)stop();stop=null;run.innerHTML=icon('play',16)+'运行测试';reset.disabled=false}
 function edit(v){
  if(v===saved.code)return;
  cancel();undo.hidden=true;saved.code=v;saved.passed=false;clear('代码已更改，请重新运行');persist();
 }
 function change(v){if(editor)editor.replace(v);else{plain.value=v;edit(v)}}
 function execute(){
  if(stop){cancel();clear('已停止');return}
  if(!saved.code.trim())return toast('请先填写函数');
  clear('准备运行');reset.disabled=true;run.textContent='停止';undo.hidden=true;
  stop=runPython(saved.code+repairTests(id),id+'_check.py',s=>status.textContent=s,({output='',error=''})=>{
   cancel();
   const lines=output.split('\n'),count=c.checks.reduce((n,row,i)=>{
    const match=lines.find(s=>s.startsWith('FG'+i+' ')),pass=match?.startsWith('FG'+i+' OK ');
    const tag=$('#fixCheck'+i);tag.className=pass?'oktext':'warntext';tag.textContent=pass?'通过':match?'未通过':'未运行';return n+Number(!!pass)
   },0);
   saved.passed=count===4&&!error;persist();
   status.classList.toggle('oktext',saved.passed);status.textContent=saved.passed?'全部通过 · 4 / 4':error?'运行中断，请查看下方信息':`通过 ${count} / 4 组测试，比较预期与实际输出。`;
   log.textContent=(output+'\n'+error).trim().replace(/^FG\d (OK|FAIL) /gm,'');log.hidden=false;
  });
 }
 run.onclick=execute;plain.oninput=()=>edit(plain.value);
 plain.onkeydown=e=>{if((e.ctrlKey||e.metaKey)&&e.key==='Enter'){e.preventDefault();execute()}};
 reset.onclick=()=>{if(c.starter===saved.code)return;old=saved.code;change(c.starter);undo.hidden=false};
 undo.onclick=()=>{change(old);undo.hidden=true};
 $('#fixFile').onclick=()=>download(id+'_check.py',saved.code+repairTests(id));
 import('./runtime/editor.mjs').then(m=>{
  if(!active)return;
  editor=m.mount(box,saved.code,edit,execute,()=>toast('请将代码控制在 12 万字符以内'));plain.remove();
 }).catch(()=>{});
 cleanup=()=>{active=false;stop?.();editor?.destroy()};
}

