
'use strict';
function forgeADCTopic(){
 const sources=[
  {name:'Arduino · analogReadResolution()',url:'https://docs.arduino.cc/language-reference/en/functions/analog-io/analogReadResolution',guide:'读 Description 和 Parameters，查 10 位、12 位的返回范围，以及设置值超过硬件能力时会发生什么。'},
  {name:'Analog Devices · An Inside Look at High Speed Analog-to-Digital Converter Accuracy',url:'https://www.analog.com/en/resources/technical-articles/an-inside-look-at-high-speed-analog-to-digital-converter-accuracy-part-one.html',guide:'从第一幅转换曲线读到 12 位算例，核对满量程、码宽和理想量化误差。继续读偏移误差与增益误差的区别。'},
  {name:'UCLA DSP Lab · Sampling and Aliasing Overview',url:'https://www.seas.ucla.edu/dsplab/sa/over.html',guide:'对比中间三幅采样图，尤其留意采样率恰好为最高频率两倍的情况。阅读图下对频谱重叠的解释。'},
  {name:'Arduino · Smoothing Readings From an Analog Input',url:'https://docs.arduino.cc/built-in-examples/analog/Smoothing/',guide:'查看 Code 中的读数数组和 numReadings。试着解释每次新读数到达后窗口里哪一项会被替换。'},
  {name:'Steven W. Smith · Moving Average Filters（PDF）',url:'https://www.analog.com/media/en/technical-documentation/dsp-book/dsp_book_ch15.pdf',guide:'读第 15 章公式 15-1、图 15-1 及递推实现。比较窗口加长后的平台噪声、脉冲边缘和输出时移。'}
 ];
 const lessons=[
  {
   title:'把传感器电压换成整数',minutes:9,refs:[0,1],
   intro:'仓库里的称重传感器输出电压，后端只收到一个整数 512。要判断这一帧表示空载还是半载，得先拿到采集端的量程和转换规则。',
   sections:[
    {heading:'先给数据定义单位',text:'模数转换器（ADC）在某一时刻读入电压，并返回整数码。假设采集板只有一个通道，输入范围 0 到 3.3 V，输出无符号的 N 位整数。N 位有 2ᴺ 种编码，从 0 开始编号，所以 10 位有 1024 个码，最大码是 1023。这里给定的 3.3 V 是教学量程，开发板的参考电压和有效位数要从板卡资料中查。'},
    {heading:'每个码代表一小段电压',text:'本专题把量程等分成 2ᴺ 个格子，码宽 Δ = 3.3 / 2ᴺ V，也叫 1 LSB。先算 x / Δ，再向下取整，最后把结果限制在合法码范围。10 位时每格约 3.223 mV。精确输入 1.65 V 正好落在第 512 号码的左边界。输入等于 3.3 V 时计算结果是 1024，还要截到 1023。',code:'def encode(x, n):\n    levels = 1 << n\n    raw = int(max(0, x) * levels / 3.3)\n    return min(levels - 1, raw)\n\nassert encode(1.65, 10) == 512\nassert encode(3.30, 10) == 1023'},
    {heading:'从一个码恢复估计值',text:'在这个等宽分箱模型里，码 512 对应 [1.650000, 1.653223) V。取区间中心作为估计，得到约 1.651611 V。只要输入没有越界，中心估计偏差最多半格，约 1.611 mV。教材里还会见到用最大码 1023 做分母的端点标定法，那种约定把两个极端码映射到两个端点。比较测试结果前，先统一解码约定。',code:'def estimate(code, n):\n    return (code + 0.5) * 3.3 / (1 << n)'},
    {heading:'把分辨率写进接口契约',text:'采集程序应同时传递时间、通道、原始码、参考电压、位数和转换约定。即使驱动把 10 位读数左移并填零，原始电路也只能区分原来的 1024 个码。检查一个称重误差，先用已知空载和标准负载核对零点与斜率，再看细小变化能否跨越一个码。实验忽略器件偏移、非线性和参考电压漂移。'}
   ],
   quiz:[
    {question:'本课模型使用 3.3 V 量程、8 位 ADC。输入正好为 3.3 V。原始码和一个码的宽度分别是多少？',options:['256，约 12.89 mV','255，约 12.89 mV','255，约 3.22 mV','256，约 3.22 mV'],answer:1,hint:'码宽用格子的数量计算。最大合法编号要从 0 开始数。',explain:'8 位产生 256 个格子，3.3 / 256 ≈ 0.01289 V。输入达到右端点时，原始码限幅到 255。'},
    {question:'一块开发板内部只做 10 位转换，驱动将结果左移两位，按 12 位发送。原始码 513 会变成什么？能区分的电压等级有多少？',options:['513，4096 级','2052，4096 级','2052，1024 级'],answer:2,hint:'想想左移后新增的两个低位能否独立变化。',explain:'513 × 4 = 2052。输出始终是 4 的倍数，仍然只有 1024 种可能。提高返回类型的位数并未增加物理分辨率。'}
   ]
  },
  {
   title:'从时间戳识别采样混叠',minutes:10,refs:[2],
   intro:'振动台以每秒 8 个周期运动，监控画面却只剩每秒 2 个周期。把电压精度从 8 位调到 12 位，频率依旧不对。先把相邻时间戳相减。',
   sections:[
    {heading:'把读数编号还原成时间',text:'等间隔采样时，采样率 Fₛ 的单位是每秒采样次数，采样间隔为 1 / Fₛ 秒。第 n 个样本的时间是 n / Fₛ，编号从 0 开始。用 40 Hz 采一条 8 Hz 正弦波，每周期有 40 / 8 = 5 个样本。示波器绘制 0 到 1 秒，含左右端点，因而总共显示 41 个点，只有 40 个间隔。'},
    {heading:'两个完全不同的输入留下同一份日志',text:'先减掉固定偏置。用 10 Hz 采样 8 Hz 正弦波，得到 sin(2π × 8n / 10)。把相位减去 2πn，结果等于 −sin(2π × 2n / 10)。也就是说，一条反相的 2 Hz 正弦波能逐点解释这份数据。这叫混叠。量化发生前两个序列就已经相同，继续加位数无法区分。',code:'from math import sin, pi\nfor n in range(11):\n    t = n / 10\n    high = sin(2*pi*8*t)\n    low = -sin(2*pi*2*t)\n    assert abs(high - low) < 1e-12'},
    {heading:'临界采样要检查相位',text:'对于最高频率为 B 的基带信号，本课选 Fₛ > 2B，给临界点留出余量。把示波器中的采样率改成 16 Hz，输入正弦从零相位起步，采样点恰好落在每个半周期的零交叉处，去掉直流偏置后全是零。换个初相位会得到另一组数，这就是为什么要给带宽留余量。'},
    {heading:'同时算采样裕量与传输成本',text:'若任务要求每周期至少采 5 个点，8 Hz 信号就需要至少 40 Hz。每个原始码 10 位并紧密打包时，净载荷为每秒 400 位。实际日志若用 16 位字段，单是原始码就占每秒 640 位，还没算时间戳和帧头。真实设备还要限制采样前的模拟带宽，记录实际时间戳，检查丢帧和采样抖动。这里假设时钟均匀、单通道、无丢帧。'}
   ],
   quiz:[
    {question:'设备均匀采集一条 13 Hz 的正弦信号，采样率 20 Hz。与这组样本重合的低频正弦波频率是多少？允许调整相位。',options:['7 Hz','10 Hz','13 Hz','33 Hz'],answer:0,hint:'在每个采样点，给相位减去整圈的整数倍，结果不变。',explain:'13 − 20 = −7 Hz，负号可以通过改变正弦相位吸收。低于采样率一半的混叠频率为 7 Hz。'},
    {question:'要记录 6 Hz 信号，每周期至少 5 个样本。每点原始码占 12 位，按位连续打包，预算 400 bit/s。下列哪个方案合格？',options:['24 Hz','30 Hz','36 Hz','40 Hz'],answer:1,hint:'分别求出采样率的下界和传输预算允许的上界。',explain:'每周期至少 5 点要求 Fₛ ≥ 30 Hz。400 / 12 ≈ 33.3，只有 30 Hz 同时满足两项要求，消耗 360 bit/s。'}
   ]
  },
  {
   title:'给移动平均设定响应期限',minutes:12,refs:[3,4],
   intro:'称台空载时读数来回跳，放上工件后又要求在 80 ms 内报出接近新重量的值。我们用同一组样本测两件事，平台有多稳，边缘跟得多快。',
   sections:[
    {heading:'先写一份能核对的实现',text:'因果移动平均只用当前和过去的样本。窗口长度 M 为 4 时，每次取最近四个数的平均值。刚启动时只除以已经收到的样本数，这样第一个值 0.85 V 直接输出 0.85 V。若数组初始全为零却从第一拍起就除以 4，启动瞬间会低估。',code:'def reference(xs, m):\n    assert m >= 1\n    out = []\n    for i in range(len(xs)):\n        w = xs[max(0, i-m+1):i+1]\n        out.append(sum(w) / len(w))\n    return out'},
    {heading:'一进一出，每拍做固定次数的加减法',text:'逐次重新求和需要 O(M) 次操作。维护队列和窗口总和，窗口已满时先减去最旧的一项，再加新值，每次更新的算术代价为 O(1)，存储占用仍为 O(M)。若输入为 12 位整数、窗口为 16，最大和为 4095 × 16 = 65520。无符号 16 位能容纳最终总和，先加后减则可能使中间值超界。',code:'from collections import deque\n\ndef moving_average(xs, m):\n    assert m >= 1\n    q, total = deque(), 0\n    for x in xs:\n        if len(q) == m:\n            total -= q.popleft()\n        q.append(x)\n        total += x\n        yield total / len(q)'},
    {heading:'窗口多长才能抵消周期扰动',text:'假设信号由恒定平台和 10 Hz 正弦纹波组成，以 40 Hz 均匀采样，每个纹波周期正好有 4 个点。零相位时一个周期的干扰为 0、+0.18、0、−0.18 V，四项相加为零。四点平均可以压下这个固定频率，经过量化还会留下小偏差。频率漂移、丢样和其他频段的扰动都会影响效果。'},
    {heading:'用阶跃测量响应，而非只看平滑程度',text:'满窗时，最近 M 个样本的时间中心比当前时刻早 (M−1) / (2Fₛ) 秒。四点窗、40 Hz 的中心滞后是 37.5 ms。还有另一项指标。输入从 0.85 V 跳到 2.45 V 后，达到变化量 90% 的门槛是 2.29 V。无纹波时新平台要占满四个位置才达标，若第一份新样本在跳变当拍取得，实际要等 3 × 25 = 75 ms。实验用带纹波的真实输出逐点找首次越线时刻。'},
    {heading:'把验收条件写清楚',text:'采样示波器把跳变前、窗口已满的样本用于稳态验收。逐点计算滤波值减去 0.85 V，平方后取平均，再开平方得到均方根误差（RMSE）。它会同时计入偏置和波动。另一项验收检查跳变后多久首次达到 2.29 V。拉长窗口可能降低第一项误差，也可能错过第二项期限。'}
   ],
   quiz:[
    {question:'窗口为 3，输入依次为 10、16、13、25。启动时按已有样本数取平均。第四次输出是多少？',options:['16','13','18','21'],answer:2,hint:'第一个数在加入 25 之前已经出窗。',explain:'第四个窗口是 16、13、25，和为 54，平均值为 18。四次输出依次为 10、13、13、18。'},
    {question:'5 点平均，采样率 50 Hz。信号恰在采样时从 0 跳到 1 并保持，之前全为 0。忽略量化和噪声，从跳变到输出首次达到 0.9 需要多久？',options:['40 ms','60 ms','80 ms','100 ms'],answer:2,hint:'跳变当拍已经能读到第一个 1。先列出各拍平均值，再数间隔。',explain:'当拍输出 0.2，之后为 0.4、0.6、0.8、1.0。跨过 0.9 用了 4 个间隔，每个 20 ms，共 80 ms。40 ms 是满窗的时间中心滞后。'}
   ]
  }
 ];


 const rates=[10,16,20,32,40,80,160],bits=[4,6,8,10,12],defaults=[[10,8,1],[40,8,1]];
 const tasks=[
  ['振动采样','保留 8 Hz 振动，每周期至少 5 点。码宽不超过 4 mV，净载荷不超过 450 bit/s，输出相对输入的均方根误差不超过 3 mV。','先用每周期点数和码宽确定采样率及位数下限，再检查乘积。若振动波形出现时移，缩短平均窗口。'],
  ['抑制纹波','电压在 500 ms 突升，叠加 10 Hz 纹波。采样率要高于 20 Hz 且不超过 80 Hz。用至少 8 个满窗点测稳态误差，要求不超过 5 mV。输出须在 80 ms 内首次达到 2.29 V。','纹波每 100 ms 重复一次。算一算这段时间包含几个采样点，尝试用一整个周期做平均。若抖动很小却有固定偏差，检查量化步长。']
 ];
 const valid=a=>Array.isArray(a)&&a.length===3&&rates.includes(a[0])&&bits.includes(a[1])&&Number.isInteger(a[2])&&a[2]>0&&a[2]<=16;
 const voltage=(mode,t)=>(mode?(t<.5?.85:2.45):1.65)+(mode?.18:.77)*Math.sin(2*Math.PI*(mode?10:8)*t);
 function model(mode,cfg){
  const [fs,n,w]=cfg,lsb=3.3/2**n,rows=[];
  let total=0;
  for(let i=0;i<=fs;i++){
   const t=i/fs,input=voltage(mode,t);
   // Avoid floating-point drift at exact bin boundaries, e.g. sin(k*pi).
   const raw=Math.min(2**n-1,Math.max(0,Math.floor(input/lsb+1e-10))),v=(raw+.5)*lsb;
   if(i>=w)total-=rows[i-w].v;
   total+=v;
   rows.push({i,t,input,raw,v,out:total/Math.min(w,i+1)});
  }
  const used=mode?rows.filter(r=>r.i>=w-1&&r.t<.5):rows;
  const rms=used.length?1000*Math.sqrt(used.reduce((s,r)=>s+(r.out-(mode?.85:r.input))**2,0)/used.length):null;
  const crossing=rows.find(r=>r.t>=.5&&r.out>=2.29);
  const t90=crossing?1000*(crossing.i-fs/2)/fs:null;
  const checks=mode?[
   [fs>20&&fs<=80,`采样率 ${fs} Hz`,'高于 20 且不超过 80 Hz'],
   [used.length>=8,`${used.length} 个稳态点`,'至少 8 点'],
   [rms!==null&&rms<=5,rms===null?'暂无满窗数据':`稳态误差 ${rms.toFixed(2)} mV`,'不超过 5 mV'],
   [t90!==null&&t90<=80,t90===null?'尚未越线':`响应 ${+t90.toFixed(2)} ms`,'不超过 80 ms']
  ]:[
   [fs>=40,`每周期 ${fs/8} 点`,'至少 5 点'],
   [lsb<=.004,`码宽 ${(lsb*1000).toFixed(3)} mV`,'不超过 4 mV'],
   [fs*n<=450,`净载荷 ${fs*n} bit/s`,'不超过 450 bit/s'],
   [rms<=3,`输出误差 ${rms.toFixed(2)} mV`,'不超过 3 mV']
  ];
  return {fs,n,w,lsb,rows,rms,t90,checks,passed:checks.every(x=>x[0])};
 }
 function clean(d){
  if(!d||typeof d!=='object'||Array.isArray(d))return null;
  const mode=+(d.mode===1);
  const configs=defaults.map((a,i)=>valid(d.configs?.[i])?d.configs[i].slice():a.slice());
  const marks=defaults.map((_,i)=>valid(d.marks?.[i])&&model(i,d.marks[i]).passed?d.marks[i].slice():null);
  const pins=defaults.map((_,i)=>valid(d.pins?.[i])?d.pins[i].slice():null);
  const done=marks.every(Boolean);
  const summary=marks.map((a,i)=>{if(!a)return tasks[i][0]+'未验收';const m=model(i,a);return `${tasks[i][0]} ${m.fs} Hz、${m.n} 位、${m.w} 点窗，误差 ${m.rms.toFixed(2)} mV`+(i?`，响应 ${m.t90} ms`:'')}).join('。');
  return {mode,configs,marks,pins,done,summary};
 }
 function chart(mode,m,pos){
  const xx=t=>+(52+580*t).toFixed(2),yy=v=>+(235-66*v).toFixed(2);
  const row=m.rows[pos];
  const reference=Array.from({length:801},(_,i)=>[i/800,voltage(mode,i/800)]);
  if(mode)reference.splice(400,0,[.5,.85]);
  const line=(list,key,stroke,weight=2)=>`<polyline fill="none" stroke-linejoin="round" stroke="${stroke}" stroke-width="${weight}" points="${list.map(r=>[xx(key?r.t:r[0]),yy(key?r[key]:r[1])].join(',')).join(' ')}"/>`;
  return `<svg viewBox="0 0 660 272" role="img" aria-label="${tasks[mode][0]}，0 至 1 秒，原始电压和 ${m.fs+1} 个采样点。第 ${pos} 号输出 ${row.out.toFixed(4)} 伏。">
  <g fill="#afb9c3" font-size="15" font-family="monospace">
  ${[0,1,2,3].map(v=>`<path stroke="#323a40" d="M52 ${yy(v)}H632"/><text text-anchor="end" x="42" y="${yy(v)+4}">${v}V</text>`).join('')}
  ${[0,.2,.4,.6,.8,1].map(t=>`<path stroke="#323a40" d="M${xx(t)} 15V235"/><text x="${xx(t)}" y="260" text-anchor="middle">${+t.toFixed(1)}s</text>`).join('')}</g>
  ${mode?`<path d="M342 15V235M342 ${yy(2.29)}H632" stroke="#ffad74" fill="none" stroke-dasharray="4 4"/><text x="345" y="28" font-size="15" fill="#ffb585">2.29 V</text>`:''}
  <rect x="${xx(Math.max(0,pos-m.w+1)/m.fs)}" y="15" width="${Math.max(1,580*Math.min(pos,m.w-1)/m.fs)}" height="220" fill="#bcf75114"/>
  ${line(reference,'','#8997a7',1.9)}${line(m.rows,'out','#bcf751',2.7)}
  ${m.rows.map(r=>`<circle cx="${xx(r.t)}" cy="${yy(r.v)}" r="${m.fs>80?1.9:3.2}" fill="#6ab4ff"/>`).join('')}
  <path d="M${xx(row.t)} 15V235" stroke="#d6dfe5" stroke-dasharray="3 4"/><circle cx="${xx(row.t)}" cy="${yy(row.out)}" r="5" fill="#bcf751" stroke="#161e0e" stroke-width="1.5"/></svg>`;
 }


 function mount(root,previous,save){
  let d=clean(previous)||clean({}),m,cursor=Math.round(d.configs[d.mode][0]*.575);
  const q=s=>root.querySelector(s),qa=s=>Array.from(root.querySelectorAll(s));
  root.innerHTML=`<div class="adc-scope">
  <div class="adc-row adc-switch">${tasks.map((t,i)=>`<button type="button" data-task="${i}">${t[0]}</button>`).join('')}<span data-status></span></div>
  <p class="adc-goal" data-goal></p>
  <div class="adc-panels">
  <div class="adc-screen">
  <div class="adc-row adc-key"><span>模拟输入</span><span>量化值</span><span>平均输出</span></div>
  <div data-graph></div><input type="range" min="0" step="1" aria-label="选择采样点" data-cursor>
  <div data-inspect class="adc-inspect"></div>
  <p data-caption></p>
  <div class="adc-row adc-tools"><button type="button" data-cmd="pin">锁定对照</button><button type="button" data-cmd="export">导出采样 CSV</button></div>
  <div data-compare></div>
  </div>
  <div class="adc-controls">
  ${[rates,bits].map((a,i)=>`<div role="group" aria-label="${i?'分辨率，位':'采样率，赫兹'}"><b>${i?'分辨率 · 位':'采样率 · Hz'}</b><div class="adc-btns">${a.map(v=>`<button type="button" data-idx="${i}" data-pick="${v}">${v}</button>`).join('')}</div></div>`).join('')}
  <label>平均窗口 <output data-k></output><input type="range" min="1" max="16" step="1" data-window aria-label="平均窗口点数"></label>
  <div data-metrics></div>
  <div class="adc-row"><button type="button" data-cmd="verify">验收本项</button><button type="button" data-cmd="reset">重置参数</button></div>
  <div class="adc-feedback" data-result role="status"></div>
  <details data-help><summary>调参提示</summary><p></p></details>
  </div></div>
  <details><summary>信号与计算约定</summary><p>单通道、理想时钟，输入范围 0 至 3.3 V。每格宽度为 3.3 / 2ᴺ V，取格子中心估计电压。窗口未满时只平均已收到的值。图中连线用来观察趋势，采样点之间的电压无法由折线直接确定。浅绿区域表示当前计算用到的采样范围。</p><p>振动输入为 1.65 + 0.77 sin(2π × 8t) V。输出误差按所有采样时刻的滤波值与模拟输入计算均方根。净载荷按每个码紧密打包计算，不含帧头。</p><p>阶跃从 0.85 V 跳至 2.45 V，叠加 0.18 sin(2π × 10t) V。稳态误差比较跳变前所有满窗输出与 0.85 V。响应时间从 500 ms 算到首次达到 2.29 V。</p></details></div>`;
  const stamp=a=>`${a[0]} Hz · ${a[1]} 位 · ${a[2]} 点窗`;
  function inspect(){
   const r=m.rows[cursor];q('[data-graph]').innerHTML=chart(d.mode,m,cursor);q('[data-cursor]').value=cursor;
   q('[data-inspect]').innerHTML=[['时间',`${+(1000*r.t).toFixed(2)} ms`],['输入',`${r.input.toFixed(4)} V`],['原始码',r.raw],['量化值',`${r.v.toFixed(4)} V`],['平均输出',`${r.out.toFixed(4)} V`]].map(([s,v])=>`<span>${s}<b>${v}</b></span>`).join('');
  }
  function render(){
   const mode=d.mode,c=d.configs[mode];m=model(mode,c);cursor=Math.min(cursor,m.fs);
   qa('.adc-switch [data-task]').forEach((b,i)=>{b.setAttribute('aria-pressed',mode===i);b.textContent=tasks[i][0]+(d.marks[i]?' ✓':'')});
   q('[data-status]').textContent=`通过 ${d.marks.filter(Boolean).length} / 2`;
   q('[data-goal]').textContent=tasks[mode][1];q('[data-help] p').textContent=tasks[mode][2];
   q('[data-window]').value=m.w;q('[data-k]').textContent=m.w+' 点';
   qa('[data-pick]').forEach(b=>b.setAttribute('aria-pressed',c[+b.dataset.idx]===+b.dataset.pick));
   q('[data-cursor]').max=m.fs;
   inspect();
   const delay=500*(m.w-1)/m.fs;
   const tip=mode?(m.fs<=20?'采样率过低，无法可靠区分 10 Hz 纹波。':`每个纹波周期 ${m.fs/10} 点。`):(m.fs<16?'当前采样把 8 Hz 振动折叠到了 2 Hz。':m.fs===16?'临界采样使所有点恰好落在 1.65 V 附近。':`每个振动周期 ${m.fs/8} 点。`);
   q('[data-caption]').textContent=tip+`满窗时间中心滞后 ${+delay.toFixed(3)} ms。拖动游标查看原始码。`;
   q('[data-metrics]').innerHTML=m.checks.map(([ok,title,target])=>`<div class="${ok?'adc-hit':''}"><span>${ok?'✓':'○'} ${title}</span><small>${target}</small></div>`).join('');
   const pin=d.pins[mode],metric=x=>`${x.rms===null?'无满窗数据':x.rms.toFixed(2)+' mV'}${mode?'，响应 '+(x.t90===null?'未达标':x.t90+' ms'):''}`;
   q('[data-compare]').innerHTML=pin?`<p>对照 · ${stamp(pin)}<br>${metric(model(mode,pin))}</p><p>当前 · ${stamp(c)}<br>${metric(m)}</p>`:'';
   q('[data-cmd=pin]').textContent=pin?'取消对照':'锁定对照';
   q('[data-result]').textContent=d.marks[mode]?'已通过的配置 · '+stamp(d.marks[mode]):'';
   d=clean(d);save(JSON.parse(JSON.stringify(d)));
  }
  function click(e){
   const b=e.target.closest('button');if(!b)return;
   const i=d.mode,config=d.configs[i];
   if(b.dataset.task!==undefined){d.mode=+b.dataset.task;q('[data-help]').open=false;cursor=Math.round(d.configs[d.mode][0]*.575)}
   else if(b.dataset.pick!==undefined){config[+b.dataset.idx]=+b.dataset.pick;cursor=Math.round(cursor*config[0]/m.fs)}
   else if(b.dataset.cmd==='reset'){d.configs[i]=defaults[i].slice();cursor=Math.round(defaults[i][0]*.575)}
   else if(b.dataset.cmd==='pin'){d.pins[i]=d.pins[i]?null:config.slice()}
   else if(b.dataset.cmd==='verify'){
    if(!m.passed){q('[data-result]').textContent='还需调整 · '+m.checks.filter(t=>!t[0]).map(t=>t[1]+'，'+t[2]).join('。');return}
    d.marks[i]=config.slice();render();
    q('[data-result]').innerHTML=d.done?'两项均已通过。可导出本项采样数据。':`本项通过。 <button type="button" data-task="${1-i}">继续${tasks[1-i][0]}</button>`;return
   }
   else if(b.dataset.cmd==='export'){
    csvFile(`传感器_${tasks[i][0]}_${m.fs}Hz_${m.n}bit_${m.w}点.csv`,['序号','时间_s','输入_V','原始码','量化_V','输出_V','采样率_Hz','位数','窗口长度'],m.rows.map(r=>[r.i,r.t,+r.input.toFixed(8),r.raw,+r.v.toFixed(8),+r.out.toFixed(8),m.fs,m.n,m.w]));return
   }else return;
   render();
  }
  const ctr=q('.adc-scope');ctr.addEventListener('click',click);
  const walk=q('[data-cursor]'),win=q('[data-window]');
  walk.oninput=()=>{cursor=+walk.value;inspect()};win.oninput=()=>{d.configs[d.mode][2]=+win.value;render()};
  render();
  return ()=>{ctr.removeEventListener('click',click);walk.oninput=win.oninput=null};
 }
 return {id:'adc',track:'embedded',title:'传感器采样与滤波',brief:'让软件读懂电压。找出振动频率失真的原因，再把称台读数稳定在规定的误差和响应时间内。',labTitle:'采样示波器',minutes:15,skills:['ADC','混叠','移动平均'],sources,lessons,clean,mount,model};

}
window.topicADC=forgeADCTopic();
