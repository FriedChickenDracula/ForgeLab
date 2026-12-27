
'use strict';
window.topicPI=(()=>{
 const sources=[
  {name:'APMonitor · 一阶过程与时间常数',url:'https://apmonitor.com/pdc/index.php/Main/FirstOrderSystems',guide:'阅读 Process Gain 和 Process Time Constant，分清变化的幅度与快慢。实验忽略纯滞后，用一步一秒的欧拉近似。'},
  {name:'APMonitor · PI Control',url:'https://apmonitor.com/pdc/index.php/Main/ProportionalIntegralControl',guide:'看连续形式、离散形式和 Anti-Reset Windup。将文中的 Kc/τI 对应到本课的 Ki。'},
  {name:'MathWorks · PID 控制原理',url:'https://ww2.mathworks.cn/discovery/pid-control.html',guide:'先看反馈回路图，区分目标、控制器、对象和测量。这里先用 P、I 两项。'},
  {name:'MathWorks 中文示例 · 抗积分饱和',url:'https://ww2.mathworks.cn/help/simulink/slref/anti-windup-control-using-a-pid-controller.html',guide:'比较无保护和钳位两节的曲线，重点看控制器输出超出执行器能力后发生了什么。'}
 ];
 const lessons=[
  {title:'把恒温箱写成一个更新函数',minutes:8,intro:'给恒温箱一条 50% 的加热指令。写程序时能立刻改完变量，箱内温度却要过一段时间才跟上。先用一个函数模拟它。',refs:[0,2],sections:[
   {heading:'先区分三个量',text:'目标温度 r 是我们想要的数值，测量温度 T 是传感器刚读到的状态，输出 u 是加热器功率的百分数。u 的范围是 0 到 100。若只按固定时长加热，控制器没有看温度，属于开环。若每次根据 r − T 调节功率，就闭合了反馈回路。'},
   {heading:'一阶模型只记住上一次温度',text:'本课虚构一个箱体。环境为 20 °C，功率每增加 1 个百分点，最终温度上升 0.8 °C。负载 d 代表额外散热造成的等效稳态温降，单位也是 °C。时间常数取 10 秒。每秒更新一次，用当前温度到平衡点的差值乘 0.1 近似这一秒的变化。',code:`def step(T, u, d=0):
    equilibrium = 20 + 0.8 * u - d
    return T + (equilibrium - T) / 10`},
   {heading:'手算两秒，辨认曲线',text:'从 20 °C 开始固定输出 50%，无负载时平衡温度为 60 °C。第一秒升温 (60 − 20)/10 = 4 °C，第二秒升温 (60 − 24)/10 = 3.6 °C。越接近平衡点，每步增加得越少。连续一阶模型一个时间常数约走完 63.2%，此离散近似走完 1 − 0.9¹⁰，约为 65.1%。'},
   {heading:'先检查目标能不能到',text:'无额外负载时要维持 70 °C，需要 (70 − 20)/0.8 = 62.5% 的功率。负载变为 12 °C 后需要 77.5%。假如所需功率超过 100%，任何参数都无法达到目标。这个推算是后面检查程序的独立依据。'}],
   quiz:[{question:'从 20 °C 开始，输入 50%，无负载。按本课模型，第 2 秒的温度是多少？',options:['28 °C','27.6 °C','60 °C'],answer:1,hint:'第二次调用时，需要用第 1 秒的新温度。',explain:'第一秒到 24 °C，剩余 36 °C 的差距，第二秒再升 3.6 °C。'},{question:'若负载 d 增至 32 °C，加热功率上限为 100%，能否维持 70 °C？',options:['能，增大积分即可','能，只需多等一会','不能，最高平衡温度为 68 °C'],answer:2,hint:'把最大功率代回平衡温度。',explain:'20 + 0.8 × 100 − 32 = 68。控制器不能突破执行器能力。'}]},
  {title:'比例越大，误差就能归零吗',minutes:10,intro:'现在每隔一秒读温度，让控制器根据误差分配功率。先写一行比例控制，再看看为什么它会停在目标以下。',refs:[1,2],sections:[
   {heading:'P 项只看眼前的差距',text:'定义 e = r − T。比例项是 Kp × e。若目标是 70 °C、当前温度是 20 °C、Kp = 2 个百分点每摄氏度，第一次请求 100%。当温度接近目标时输出会减小。没有额外偏置时，误差为零对应的比例输出也是零，无法补偿持续散热。'},
   {heading:'推算停在哪里',text:'Kp = 1、无负载时，令温度不再变化，代入 T = 20 + 0.8 × (70 − T)，得 T ≈ 42.22 °C。这也解释了实验里第一条曲线。提高比例能减小这类稳态差，但采样延迟和输出限制会影响动态表现。'},
   {heading:'用一个变量积累过去的误差',text:'积分状态 I 的单位是功率百分点。每次先用旧的 I 算输出，再用误差更新 I。Ki 乘以误差和秒数才得到本次增量。即使后来误差为零，积分也能保留维持目标所需的功率。实验每次从 I = 0 开始。',code:`error = target - T
command = kp * error + I
u = min(100, max(0, command))
I += ki * error * dt
T = step(T, u, load)`},
   {heading:'用第一步检验实现顺序',text:'令 Kp = 1、Ki = 0.2、dt = 1。起始误差为 50 °C，输出应为 50%，积分从 0 增加到 10。下一秒温度为 24 °C，输出变为 46 + 10 = 56%。若首步得到 60%，说明程序先更新了积分。两种离散实现需要区分。'}],
   quiz:[{question:'已知当前误差 4 °C，Kp = 2，I = 25，Ki = 0.5，步长 1 秒。本拍输出多少？',options:['33%','35%','8%'],answer:0,hint:'实验先计算输出，再累加积分。',explain:'输出为 2 × 4 + 25 = 33%，随后积分变成 27。'},{question:'一次采样间隔从 1 秒减为 0.5 秒，Ki 保持原物理单位，误差近似恒定。每次积分增量如何改变？',options:['不变','减半','翻倍'],answer:1,hint:'先写出 Ki × e × dt。',explain:'步长减半，每次增量减半。每秒更新两次，总体作用量保持相近。'}]},
  {title:'抑制积分饱和，检验负载扰动',minutes:11,intro:'温度已经达到目标，加热器却还在持续加热。把程序计算出的请求功率与实际能输出的功率分开记录，就容易找到原因。',refs:[1,3],sections:[
   {heading:'分清请求值与实际值',text:'Kp = 4 时，初始请求功率为 200%，执行器最多输出 100%。如果每拍继续累加正误差，积分项会越来越大。后来即使温度越过目标，控制器也得先消耗这笔累计量，容易出现超调。'},
   {heading:'仅暂停会加重饱和的积分',text:'本实验采用条件积分。上限饱和且误差为正时停积，下限饱和且误差为负时也停积。如果误差改变方向，仍然允许积分把请求值带回可用范围。保护不会把已积累的状态清零。',code:`outward = ((command >= 100 and error > 0)
        or (command <= 0 and error < 0))
if not (protect and outward):
    I += ki * error * dt`},
   {heading:'比较三项验收指标',text:'第 90 秒前计算最高温度超出 70 °C 的部分，以及进入 ±1 °C 并保持到扰动前所需的时间。第 90 秒起，额外散热使平衡温度降低 12 °C。再次进入误差带并保持到 150 秒，才算恢复。短暂穿过目标线不能算稳定。'},
   {heading:'一次只改一个参数',text:'把无保护曲线锁为参照，只打开条件积分，比较两条曲线的最高点。再固定比例系数，逐步提高 Ki，检查恢复是否变快、峰值是否同时上升。这里的规则仅针对本页虚构的热模型。'}],
   quiz:[{question:'请求功率为 108%，误差为 −2 °C，Ki > 0。开启条件积分后该怎么办？',options:['清空积分','冻结积分','允许积分减小'],answer:2,hint:'负误差对过高的请求值有什么作用？',explain:'负误差将减小积分，有助于离开上限，所以允许更新。'},{question:'第 90 秒负载增加。第 96 秒第一次回到误差带，第 98 秒再次超出，第 103 秒起始终在带内。恢复用时是多少？',options:['6 秒','13 秒','103 秒'],answer:1,hint:'计时从扰动开始，判据要求后续始终满足。',explain:'首次满足保持条件的是第 103 秒，因此恢复时间是 13 秒。'}]}
 ];
 // Old drafts and accepted records omit the setpoint, always 70 °C.
 const standard=70;
 const setpoint=p=>Number.isInteger(p?.target)&&p.target>=55&&p.target<=85?p.target:standard;
 const graded=(r,p)=>r.target===standard&&(p?.target===undefined||p.target===standard);
 function simulate(p){
  const {kp,ki,guard}=p,target=setpoint(p);
  const out=[];let T=20,I=0;
  for(let t=0;t<=150;t++){
   const err=target-T,raw=kp*err+I,u=Math.min(100,Math.max(0,raw)),load=t>=90?12:0;
   const freeze=guard&&((raw>=100&&err>0)||(raw<=0&&err<0));
   out.push({t,T,err,I,raw,u,load,freeze});
   if(!freeze)I+=ki*err;
   T+=(20+0.8*u-load-T)/10
  }
  const settle=rows=>{let k=rows.length;while(k>0&&Math.abs(rows[k-1].err)<=1)k--;return k===rows.length?null:k};
  const before=out.slice(0,90),after=out.slice(90);
  const peak=Math.max(0,Math.max(...before.map(r=>r.T))-target),rise=settle(before),recover=settle(after);
  return {out,target,peak,rise,recover,offset:Math.abs(out[89].err)};
 }
 const challenges=[
 ['消除静差','在第 89 秒将绝对误差降到 0.2 °C 以内，升温超调不超过 2 °C。','从 Kp = 1 开始，给 Ki 一个小的正值。注意稳态误差与最高点的区别。',(r,c)=>graded(r,c)&&r.offset<=.2&&r.peak<=2],
 ['应对扰动','打开条件积分。升温超调不超过 1 °C，30 秒内稳定，负载变化后 16 秒内恢复。','尝试先提高 Kp，再小步提高 Ki。如果稳态够快但峰值过高，降低积分增益或增大比例。', (r,c)=>graded(r,c)&&c.guard&&r.peak<=1&&r.rise!==null&&r.rise<=30&&r.recover!==null&&r.recover<=16]
 ];
 const init={kp:1,ki:0,guard:false,target:standard};
 function settings(v){
  const n=(k,max,step)=>Number.isFinite(v?.[k])&&v[k]>=0&&v[k]<=max?Math.round(v[k]*step)/step:init[k];
  const target=setpoint(v);
  return {kp:n('kp',6,10),ki:n('ki',1,20),guard:v?.guard===true,...(target===standard?{}:{target})};
 }
 function same(a,b){return !!a&&!!b&&a.kp===b.kp&&a.ki===b.ki&&a.guard===b.guard&&(a.target===undefined?standard:a.target)===(b.target===undefined?standard:b.target)}
 function currentPass(d){return !!d?.done&&same(d,d.best?.[d.idx])}
 function restorePass(d){return d?.done?d.summary:''}
 function describe(i,p,r){
  const params=`Kp = ${p.kp}，Ki = ${p.ki}，条件积分${p.guard?'开':'关'}`;
  const metrics=i?`${r.rise} 秒稳定，${r.recover} 秒恢复`:`第 89 秒绝对误差 ${r.offset.toFixed(3)} °C`;
  return `${challenges[i][0]} · ${params}。超调 ${r.peak.toFixed(2)} °C，${metrics}。`;
 }
 function clean(v){
  if(!v||typeof v!=='object'||Array.isArray(v))return null;
  const records=[];
  const best=challenges.map((t,i)=>{
   const original=v.best?.[i],s=settings(original);
   // 草稿滑块能回到可选范围，但不能给损坏或缺省的验收参数自动补成一组正确解。
   if(!same(original,s))return null;
   const r=simulate(s);
   if(!t[3](r,s))return null;
   records.push(describe(i,s,r));return s;
  });
  const done=best.every(Boolean);
  return {...settings(v),best,ref:v.ref?settings(v.ref):null,idx:v.idx===1?1:0,done,
   summary:done?'恒温箱 PI · 目标 70 °C · '+records.join(' '):''};
 }
 function issues(i,p,r){
  if(!graded(r,p))return [{note:'自由试验不计入挑战。请将目标温度恢复到 70 °C 再验收。'}];
  const failed=[],limit=i?1:2;
  if(i&&!p.guard)failed.push({note:'本关需要启用条件积分。'});
  if(r.peak>limit){
   const at=r.out.slice(0,90).reduce((a,b)=>a.T>=b.T?a:b).t;
   failed.push({at,note:`第 ${at} 秒超调 ${r.peak.toFixed(3)} °C，超过 ${limit} °C。`});
  }
  if(!i&&r.offset>.2)failed.push({at:89,note:`第 89 秒绝对误差 ${r.offset.toFixed(4)} °C，超过 0.2 °C。`});
  if(i&&(r.rise===null||r.rise>30))failed.push({at:r.rise===null?89:r.rise-1,note:r.rise===null?'第 89 秒仍在误差带外。':`用时 ${r.rise} 秒稳定，超过 30 秒。`});
  if(i&&(r.recover===null||r.recover>16))failed.push({at:r.recover===null?150:r.recover+89,note:r.recover===null?'第 150 秒仍未恢复。':`负载变化后 ${r.recover} 秒恢复，超过 16 秒。`});
  return failed;
 }
 const columns=['时间_s','温度_C','误差_C','请求_%','功率_%','积分','负载_C','暂停积分','基准温度_C','挑战','Kp','Ki','启用条件积分','曲线来源','基准Kp','基准Ki','基准条件积分','目标温度_C','基准目标温度_C'];
 function replayPython(d){
  const gains=p=>p?`(${p.kp}, ${p.ki}, ${p.guard?'True':'False'}, ${setpoint(p)})`:'None';
  return `# 工栈 · 恒温箱虚拟模型。只生成温控记录，不与设备通信。
# 在终端运行 python3 pi_replay.py > trace.csv，与网页导出的数据按秒对照。
import csv
import sys

# 四项依次为 Kp、Ki、是否启用条件积分、目标温度（摄氏度）。可单独调节一个值后再运行。
CURRENT = ${gains(d)}
BASELINE = ${gains(d.ref)}


def simulate(kp, ki, guard, target):
    temp, integral = 20.0, 0.0
    for t in range(151):
        error = target - temp
        command = kp * error + integral
        power = min(100, max(0, command))
        load = 12 if t >= 90 else 0
        outward = ((command >= 100 and error > 0)
                   or (command <= 0 and error < 0))
        pause = guard and outward
        # 本行记录更新前的积分与温度。负载从第 90 秒生效，第 91 秒看到温度变化。
        yield (t, temp, error, command, power, integral, load, int(pause))
        if not pause:
            integral += ki * error
        temp += (20 + 0.8 * power - load - temp) / 10


if __name__ == "__main__":
    writer = csv.writer(sys.stdout, lineterminator="\\n")
    writer.writerow(${JSON.stringify(columns)})
    baseline = list(simulate(*BASELINE)) if BASELINE else None
    ref = (*BASELINE[:2], int(BASELINE[2])) if BASELINE else ("", "", "")
    for row in simulate(*CURRENT):
        ref_temp = baseline[row[0]][1] if baseline else ""
        writer.writerow([*row, ref_temp, "${challenges[d.idx][0]}", *CURRENT[:2],
                         int(CURRENT[2]), "Python 复核", *ref, CURRENT[3],
                         BASELINE[3] if BASELINE else ""])
`;
 }
 function mount(root,prev,save){
  let d=clean(prev)||clean(init),r,cursor=90,baseline;
  root.innerHTML=`<div class="sx-work pi-pane"><div class="panel sx-scope"><div class="section-row"><h3>恒温箱 · <span id="piMode"></span></h3><button class="link" id="piCsv">导出 CSV</button></div><div id="piPlot"></div>
  <div class="sx-key"><span>实际温度 / °C</span><span>加热功率 / %</span><span id="piBase"></span></div>
  <input id="piTime" type="range" min="0" max="150" value="90" aria-label="采样时刻"><div id="piValues"></div>
  <div class="actions"><button id="piPin" class="btn secondary sm">锁定基准</button><button class="link" id="piRemove">移除基准</button><button class="link" id="piReset">初始参数</button></div>
  <div id="piDelta" hidden></div>
  <p>第 90 秒加入负载，温度从下一秒响应。拖动时间轴，观察请求、实际功率和积分的变化。温度在目标值 ±1 °C 内保持到第 89 秒才算稳定，扰动后需保持到第 150 秒才算恢复。</p>
  <details><summary>用 Python 复现温控曲线</summary>
   <p>脚本带上当前参数和锁定的基准。用 Python 3 运行，先核对第 90 秒和第 91 秒的温度与功率，再只修改一个参数，比较恢复时间。</p>
   <button class="link" id="piReplay">下载当前温控脚本 .py</button>
  </details>
  <section id="piHistory" class="pi-history" hidden>
   <div class="section-row"><h4>已验收的参数</h4><button class="link" id="piRecordCsv">导出已通过的曲线</button></div>
   ${challenges.map((t,i)=>`<div id="piSaved${i}" class="pi-saved"><span></span><div class="pi-saved-actions"><button class="link" id="piRecall${i}" aria-label="重新载入${t[0]}的验收参数">载入复测</button><button class="link" id="piCompare${i}" aria-label="将${t[0]}的验收参数设为基准">设为基准</button></div></div>`).join('')}
  </section></div>
  <div class="panel sx-settings"><h3>调节控制器</h3>
  <label>目标温度 <output id="piTargetVal" for="piTarget"></output><input id="piTarget" aria-label="目标温度（摄氏度）" type="range" min="55" max="85" step="1" value="70" aria-describedby="piRange"></label>
  <small id="piRange">55–85 °C · 两关都在 70 °C 验收。每次改参数从 20 °C 重新模拟。</small>
  <button type="button" class="link" id="piStandard" hidden>回到 70 °C，保留增益</button>
  <label>比例增益 Kp <output id="pVal"></output><input id="piP" aria-label="比例增益 Kp" type="range" min="0" max="6" step="0.1"></label>
  <label>积分增益 Ki <output id="iVal"></output><input id="piI" aria-label="积分增益 Ki" type="range" min="0" max="1" step="0.05"></label>
  <label><input id="piGuard" type="checkbox"> 启用条件积分</label><div id="piScore"></div><div class="presets">${challenges.map((a,i)=>`<button data-pickpi="${i}">${a[0]}</button>`).join('')}</div><div id="piGoal"></div>
  <details><summary>先试一个对照</summary>
   <p>这里用 PI，只调比例和积分。PID 还含微分项，本实验没有这个旋钮。</p>
   <p>先锁定基准。只调目标温度，比较第 89 秒的误差；再把目标调回基准值，只改变 Ki，观察超调和恢复时间。每次只改一项，才能判断是哪项起作用。</p>
  </details>
  <div class="actions"><button id="piTest" class="btn primary sm">验收当前挑战</button></div>
  <p id="piMsg" role="status"></p><button class="link" id="piLocate" hidden></button></div></div>`;
  const q=s=>root.querySelector(s),fmt=(t,missing)=>t===null?missing:t+' s';
  function signed(delta,places=0){
   const value=Number(delta.toFixed(places));
   return (value>0?'+':'')+value.toFixed(places);
  }
  function compare(){
   const box=q('#piDelta');
   box.hidden=!baseline;
   if(!baseline){box.innerHTML='';return}
   const time=(key,label)=>{
    if(r[key]===null)return (baseline[key]===null?'均未':'本次未')+label;
    if(baseline[key]===null)return '仅本次'+label;
    return signed(r[key]-baseline[key])+' s';
   };
   const metrics=[
    ['超调',signed(r.peak-baseline.peak,2)+' °C'],
    ['89 s 绝对误差',signed(r.offset-baseline.offset,3)+' °C'],
    ['稳定用时',time('rise','稳定')],
    ['恢复用时',time('recover','恢复')]
   ];
   const note=r.target===baseline.target?'':`本次目标 ${r.target} °C，基准目标 ${baseline.target} °C。指标按各自目标计算，比较增益时请先对齐目标。`;
   box.innerHTML='<small>'+note+'本次减去基准 · 负值表示超调或误差减小，或用时缩短。</small>'+
    `<dl>${metrics.map(([label,value])=>`<div><dt>${label}</dt><dd>${value}</dd></div>`).join('')}</dl>`;
  }
  function draw(){
   const x=t=>42+t*3.7,y=v=>295-v*2.55;
   const line=(rows,key,color,dash='')=>`<polyline fill="none" stroke="${color}" stroke-width="2.4" stroke-dasharray="${dash}" points="${rows.map(o=>x(o.t)+','+y(o[key]).toFixed(2)).join(' ')}"/>`;
   q('#piPlot').innerHTML=`<svg viewBox="0 0 620 330" role="img" aria-label="温度和实际功率曲线，目标 ${r.target} 摄氏度，第 90 秒加入负载">${[0,20,40,60,80,100].map(k=>`<path d="M42 ${y(k)}H597" stroke="#343c42"/><text x="34" y="${y(k)+5}" text-anchor="end">${k}</text>`).join('')}
   <rect x="42" width="555" y="${y(r.target+1)}" height="5.1" fill="#bcf75135"/><path d="M42 ${y(r.target)}H597" stroke="#97b17d" stroke-dasharray="5 4"/><text x="50" y="${y(r.target)-8}">${r.target} °C</text>
   ${[0,30,60,90,120,150].map(t=>`<text x="${x(t)}" y="318" text-anchor="middle">${t}s</text>`).join('')}
   <path d="M375 27V295" stroke="#ea9959" stroke-dasharray="4 4"/><text x="384" y="20">负载 +12 °C</text>
   ${baseline?line(baseline.out,'T','#bbc2cc','6 4'):''}${line(r.out,'u','#68afff')}${line(r.out,'T','#bcf751')}
   <path d="M${x(cursor)} 27V295" stroke="#e1e9ed" opacity=".65"/><circle cx="${x(cursor)}" cy="${y(r.out[cursor].T)}" r="5" fill="#bcf751" stroke="#fff"/></svg>`;
   const p=r.out[cursor];
   q('#piValues').textContent=`${cursor} s　目标 ${r.target} °C　温度 ${p.T.toFixed(2)} °C　误差 ${p.err.toFixed(3)} °C　功率 ${p.u.toFixed(1)}%　请求 ${p.raw.toFixed(1)}%　积分 ${p.I.toFixed(1)}${p.freeze?'（暂停）':''}`;
   if(baseline)q('#piValues').textContent+=`　温度较基准 ${signed(p.T-baseline.out[cursor].T,2)} °C`;
   q('#piTime').value=cursor;
  }
  function refresh(){
   r=simulate(d);baseline=d.ref?simulate(d.ref):null;
   const free=r.target!==standard;
   q('#piMode').textContent=(free?'自由试验':'挑战工况')+' '+r.target+' °C';
   q('#piTarget').value=r.target;
   q('#piTargetVal').textContent=r.target+' °C';
   q('#piStandard').hidden=!free;
   q('#piTest').disabled=free;
   q('#piP').value=d.kp;q('#piI').value=d.ki;q('#piGuard').checked=d.guard;
   q('#pVal').textContent=d.kp.toFixed(1);q('#iVal').textContent=d.ki.toFixed(2);
   q('#piRemove').hidden=!d.ref;
   q('#piBase').textContent=d.ref?`基准曲线 · 目标 ${baseline.target} °C · Kp ${d.ref.kp}，Ki ${d.ref.ki}，条件积分${d.ref.guard?'开':'关'}`:'';
   compare();
   q('#piScore').innerHTML=[['升温超调',r.peak.toFixed(2)+' °C'],['89 s 绝对误差',r.offset.toFixed(3)+' °C'],['稳定用时',fmt(r.rise,'未稳定')],['恢复用时',fmt(r.recover,'未恢复')]].map(([t,v])=>`<div><small>${t}</small><b>${v}</b></div>`).join('');
   draw();q('#piLocate').hidden=true;
   d=clean(d);save(d);
   const chosen=d.best[d.idx],current=same(d,chosen);
   q('#piMsg').classList.toggle('oktext',current);
   q('#piMsg').textContent=free?issues(d.idx,d,r)[0].note:current?'当前参数与本关验收记录一致。':chosen?'本关有历史记录。参数已改变，请验收当前曲线，或载入记录复测。':'';
   q('#piHistory').hidden=!d.best.some(Boolean);
   d.best.forEach((p,i)=>{
    q('#piSaved'+i).hidden=!p;
    if(p)q('#piSaved'+i+' span').textContent=describe(i,p,simulate(p));
   });
   root.querySelectorAll('[data-pickpi]').forEach((b,i)=>{b.setAttribute('aria-pressed',i===d.idx);b.textContent=(d.best[i]?'✓ ':'')+challenges[i][0]});
  }
  function goal(){const t=challenges[d.idx];q('#piGoal').innerHTML=`<p>${t[1]}</p><details><summary>调参提示</summary><p>${t[2]}</p></details>`}
  q('#piTarget').oninput=()=>{d.target=+q('#piTarget').value;refresh()};
  q('#piStandard').onclick=()=>{d.target=standard;refresh();q('#piTarget').focus?.()};
  for(const id of ['#piP','#piI','#piGuard'])q(id).oninput=()=>{d={...d,kp:+q('#piP').value,ki:+q('#piI').value,guard:q('#piGuard').checked};refresh()};
  q('#piTime').oninput=e=>{cursor=+e.target.value;draw()};
  q('#piPin').onclick=()=>{d.ref=settings(d);refresh()};
  q('#piRemove').onclick=()=>{d.ref=null;refresh()};
  q('#piReset').onclick=()=>{d={...d,...init};refresh()};
  root.querySelectorAll('[data-pickpi]').forEach((b,i)=>b.onclick=()=>{d.idx=i;goal();refresh()});
  challenges.forEach((t,i)=>{
   q('#piCompare'+i).onclick=()=>{
    if(!d.best[i])return;
    d.ref=settings(d.best[i]);refresh();
    q('#piDelta').scrollIntoView?.({block:'nearest'});
   };
   q('#piRecall'+i).onclick=()=>{
    if(!d.best[i])return;
    d={...d,...d.best[i],target:standard,idx:i};cursor=i?90:89;
    goal();refresh();
    q('#piMsg').textContent=`已载入「${t[0]}」的验收参数。可重新验收，或锁定为基准后修改参数对比。`;
   };
  });
  q('#piTest').onclick=()=>{
   if(r.target!==standard)return;
   const pass=challenges[d.idx][3](r,d);
   if(pass){
    d.best[d.idx]=settings(d);refresh();
    q('#piMsg').textContent='本关通过。'+describe(d.idx,d,r)+(d.done?'两关记录均已保留。':'切换到另一关继续实验。');
    return;
   }
   const failures=issues(d.idx,d,r),at=failures.find(f=>f.at!=null)?.at;
   q('#piMsg').classList.toggle('oktext',pass);
   const tip=d.ki===0?'积分增益为零。比较打开积分前后的稳态温度。':
    d.idx&&!d.guard?'锁定本次基准，只打开条件积分，比较请求功率和温度。':
    r.peak>(d.idx?1:2)?'锁定当前曲线，单独降低 Ki 比较峰值。':
    !d.idx?'小步调整 Ki，对比第 89 秒的绝对误差和升温超调。':
    r.rise===null||r.rise>30?'单独调整 Kp，比较进入并保持在误差带内的时间。':
    '先锁定基准，再调整 Ki，比较第 90 秒以后两条曲线的恢复时间。';
   q('#piMsg').textContent=failures.map(f=>f.note).join('')+tip;
   q('#piLocate').hidden=at==null;
   q('#piLocate').textContent=at==null?'':`查看第 ${at} 秒的偏差`;
   q('#piLocate').onclick=()=>{if(at!=null){cursor=at;draw();q('#piTime').focus?.({preventScroll:true});q('#piValues').scrollIntoView?.({block:'center'})}};
  };
  q('#piReplay').onclick=()=>download('pi_replay.py',replayPython(d));
  const rows=(i,p,run,source,ref=null)=>run.out.map(o=>[
   o.t,o.T,o.err,o.raw,o.u,o.I,o.load,+o.freeze,ref?baseline.out[o.t].T:'',
   challenges[i][0],p.kp,p.ki,+p.guard,source,ref?.kp??'',ref?.ki??'',ref?+ref.guard:'',run.target,ref?setpoint(ref):''
  ]);
  q('#piCsv').onclick=()=>csvFile('恒温箱PI.csv',columns,rows(d.idx,d,r,r.target!==standard?'自由试验':same(d,d.best[d.idx])?'当前参数与验收一致':'当前试调',d.ref));
  q('#piRecordCsv').onclick=()=>{
   const records=d.best.flatMap((p,i)=>p?rows(i,p,simulate(p),'已验收'):[]);
   if(records.length)csvFile('恒温箱PI_已验收.csv',columns,records);
  };
  goal();refresh();
 }
 return {id:'pi',track:'industrial',title:'工业温控与 PI 调参',brief:'从一行状态更新开始，让恒温箱升到目标温度，扛住突然增加的热负载。',labTitle:'恒温箱闭环控制',minutes:18,skills:['反馈控制','时间常数','抗积分饱和'],sources,lessons,simulate,clean,mount,challenges,issues,currentPass,restorePass};
})();

