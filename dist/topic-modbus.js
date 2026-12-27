
'use strict';
(()=>{
 const sources=[
  {name:'Modbus Organization · Application Protocol V1.1b3',url:'https://www.modbus.org/docs/Modbus_Application_Protocol_V1_1b3.pdf#page=5',guide:'阅读 §4.2 至 §4.4。先看单个寄存器的字节顺序，再对照四类数据表与从零起算的协议地址。'},
  {name:'Digi · Modbus station addresses and locations',url:'https://docs.digi.com/resources/documentation/digidocs/90001469/reference/r_cs_modbus_stations.htm',guide:'对照页面末尾的 Examples，观察厂商如何区分数据表前缀、逻辑编号和实际偏移，并标记两种浮点字序。'},
  {name:'Continental Control Systems · WattNode Modbus V18c',url:'https://ctlsys.com/wp-content/uploads/2016/10/WNC-Modbus-Manual-V18c.pdf#page=33',guide:'查找 Floating Point and Integer Registers 与 Reading and Writing 32 Bit Registers，比较分辨率、低字优先和跨样本拼接风险。'},
  {name:'Python 中文文档 · int.from_bytes',url:'https://docs.python.org/zh-cn/3.12/library/stdtypes.html#int.from_bytes',guide:'同一串字节分别传入 signed=True 和 signed=False，观察最高位为 1 时两种结果的差别。'}
 ];
 const lessons=[
  {title:'从点表编号定位寄存器',minutes:8,intro:'主轴转速刚升到 1 450 rpm，看板却显示 17。打开这台虚构机床的离线记录，先找出程序拿到的是哪一个数据项。',refs:[0,1],
   sections:[
    {heading:'给点表加上数据表这一列',text:'点表是设备数据的索引。Modbus 的数据模型分四类。线圈和离散输入的单个元素是一位，输入寄存器与保持寄存器的单个元素是一个 16 位字。两个表可以同时出现偏移 11，程序要同时记录表名和偏移，才能说明取了哪个数。'},
    {heading:'把编号还原为零基偏移',text:'本课约定保持寄存器从 40001 编起。首位 4 标记数据表，余下 0001 表示这一表的第 1 个元素。协议地址从 0 起算，所以 40012 对应第 12 个元素、偏移 11。厂商手册若已经列出零基偏移 11，直接使用 11。重复减 1 会错取相邻测点。'},
    {heading:'收到异常码 02，先检查哪一段？',text:'Modbus 异常码 02 表示非法数据地址。先核对功能码和寄存器表，再核对编号是否已换成零基偏移，最后算末地址 = 起始偏移 + 读取数量 − 1。起点有效也可能跨出有效区，地址段内部还可能有空洞。例如某张离线点表只允许偏移 0 到 99，从 96 读 4 个正好到 99，读 5 个就越界。异常响应中的 02 与请求功能码 02 含义不同。参考应用协议第 7 节。'},
    {heading:'再把偏移换成数组下标',text:'这份快照只截取了 40011 到 40016，起始偏移为 10。转速的本地下标是 11 − 10 = 1。下标 0 的 17 是工位号。程序读错了数据，数值本身却仍在合法范围内。',code:`# Python · 仅使用本地快照
snapshot = [17, 1450, 0xFFD6, 0xFFFF, 0, 8]
start = 10
address = 40012 - 40001
index = address - start
if not 0 <= index < len(snapshot):
    raise IndexError("偏移超出快照")
print(snapshot[index])  # 1450`},
    {heading:'验证字段是否完整',text:'若一个字段占两个寄存器，除了检查下标非负，还要检查下标加 2 不超过快照长度。例如从下标 5 开始，只剩一个字，不能拼出完整的 32 位值。保留“字段不完整”这个错误，便于定位记录缺口。'}
   ],
   quiz:[
    {question:'沿用本课的编号约定，40015 在这份快照中的协议偏移和本地下标分别是多少？',options:['15 和 5','14 和 4','14 和 5','15 和 4'],answer:1,hint:'分别找出 40001 和 40011 两个起点。',explain:'协议偏移是 40015 − 40001 = 14。快照从偏移 10 开始，因此数组下标为 4。'},
    {question:'另一份点表明确写着“保持寄存器，零基偏移 20，占 2 字”。快照只覆盖偏移 17 至 20。如何处理？',options:['取下标 2 和 3，因为还要减 1','把缺少的另一个字当成 0','报告缺少偏移 21 的数据'],answer:2,hint:'检查从 20 开始的连续两个偏移是否都在快照里。',explain:'字段需要偏移 20 和 21。强行补 0 或把起点移到 19 都会改变字段内容。'}
   ]},
  {title:'把两个字节换算成带单位的读数',minutes:10,intro:'冷却液探头在低温下给出了 FF D6。监控界面显示 6 549.4 °C。用这两个字节就可以定位问题。',refs:[0,2,3],
   sections:[
    {heading:'一个字中有两个字节',text:'每两位十六进制数字表示一个字节。Modbus 在一个 16 位寄存器里先放高字节，再放低字节。高字节要乘 256，因为低字节有 256 种取值。FF D6 按无符号整数计算为 255 × 256 + 214 = 65 494。'},
    {heading:'检查测点是否允许负数',text:'UINT16 用 16 位表示 0 到 65 535。INT16 按二进制补码表示 −32 768 到 32 767。只在采用 INT16 且最高位为 1 时，从无符号数中减去 65 536。这一步把 65 494 还原为 −42。转速也可能让最高位为 1，因此要先看点表约定。',code:`raw = bytes.fromhex("FF D6")
print(int.from_bytes(raw, "big", signed=False))  # 65494
ticks = int.from_bytes(raw, "big", signed=True)
print(ticks)       # -42
print(ticks / 10)  # -4.2`},
    {heading:'把计数转换成工程量',text:'这里的虚构温度测点按每格 0.1 °C 编码，零计数对应 0 °C。解码后的 −42 格就是 −4.2 °C。假如误选 UINT16，哪怕倍率正确，也会读到 6 549.4 °C。不同点表可能给出乘数、除数或零点修正，要逐项核对单位和公式。'},
    {heading:'用正负两侧的样本做测试',text:'在 00 FA 和 00 00 上，INT16 与 UINT16 的结果相同。加入 FF FF 可以检验负数，加入 80 00 可以检验最小负数。若数据字典把某些位型保留为故障码，应先按该字典识别故障。本课把全部位型都视为数值。'}
   ],
   quiz:[
    {question:'一个偏差量使用 INT16，1 格代表 0.01 mm。收到 FF 9C，已知 0xFF9C = 65 436，应显示多少？',options:['−1.00 mm','654.36 mm','−100 mm','1.00 mm'],answer:0,hint:'最高位为 1。先按补码还原计数，然后再乘每格对应的长度。',explain:'65 436 − 65 536 = −100 格，乘 0.01 mm/格得到 −1.00 mm。'},
    {question:'同事把 INT16 的解析改成了 UINT16。已有 00 00 和 7F FF 两条样本，增加哪条最容易发现回归？',options:['00 01','7F FE','80 00'],answer:2,hint:'只有两种解释给出不同值的输入，才能区分这两份实现。',explain:'80 00 的最高位为 1。INT16 得到 −32 768，UINT16 得到 32 768。其余两项最高位均为 0。'}
   ]},
  {title:'跨两个寄存器重组 32 位计数',minutes:11,intro:'生产线累计件数从 65 535 跳回了 0。检查下一格数据，判断是计数器清零，还是程序漏掉了高 16 位。',refs:[0,2,1],
   sections:[
    {heading:'先区分两种顺序',text:'一个 32 位整数需要两个 16 位字。每个字内部仍按高字节在前处理，至于低地址的寄存器存高字还是低字，要核对设备说明书。实验机床约定低字在前。低地址的 00 02 表示低字为 2，紧随其后的 00 01 表示高字为 1。'},
    {heading:'高字每增加 1，计数增加 65 536',text:'把高字乘 2 的 16 次方，再加低字。上例得到 1 × 65 536 + 2 = 65 538。若误配成高字在前，会得到 131 073。将整个四字节串倒序还会把每个字内部的两个字节换位，进一步引入错误。',code:`def unpack_count(data, low_first):
    if len(data) != 4:
        raise ValueError("计数器必须有四字节")
    a = int.from_bytes(data[:2], "big")
    b = int.from_bytes(data[2:], "big")
    high, low = (b, a) if low_first else (a, b)
    return high * 65536 + low

assert unpack_count(bytes.fromhex("00 02 00 01"), True) == 65538`},
    {heading:'追踪一次进位',text:'同一计数器在相邻两次采样中，低字从 FFFF 变成 0000，高字从 0000 变成 0001。完整值从 65 535 增至 65 536。若把旧低字拼上新高字，会得到 131 071。工程中要确认记录是否来自同一快照，以及设备对更新一致性作了什么保证。'},
    {heading:'写出能区分实现的反例',text:'高低字都为 1 的样本无法检查字序。选一对不相等的字，另加一条刚好进位的样本。对无符号计数器，再测高字为 8000 的情况，避免程序把合法的大数解释成负数。若点表写的是浮点数，还应按指定的浮点格式解释重组后的位型。'}
   ],
   quiz:[
    {question:'一台计数器规定低字在前、UINT32、倍率 1。按地址递增得到 0003 和 0002，完整计数是多少？',options:['196 610','131 075','5','3'],answer:1,hint:'第二个字提供高 16 位。',explain:'高字为 2，低字为 3。2 × 65 536 + 3 = 131 075。'},
    {question:'一组测试中的两个寄存器总是相等。为了专门检验“低字在前”的约定，选哪组样本和预期值？',options:['0001、0001，预期 65 537','0000、0000，预期 0','0000、0001，预期 65 536','0000、0001，预期 1'],answer:2,hint:'挑两个不相等的字，再检查把哪个字乘以 65 536。',explain:'低字 0，高字 1，应得到 65 536。若把顺序颠倒会得到 1。前两条即使顺序错误也会通过。'}
   ]}
 ];

 // Row 0 is holding register 40011, PDU offset 10. Samples are independent.
 const frames=[[17,1450,0xFFD6,0xFFFF,0,8],[18,35200,0x00FA,0,1,5],[19,870,0xFFFB,2,0x8000,3]];
 const specs=[
  {label:'主轴转速',unit:'rpm',target:[1450,35200,870],start:[10,0,0,0],task:'手册把转速列在 40012，量程 0 至 60 000 rpm，占一个字，每格 1 rpm。请找出测点，确保高速时读数仍为正。',tip:'从 40001 数起，第 1 个字对应偏移 0。比较 A、B 样本，想想 35 200 是否能用有符号 16 位整数表示。'},
  {label:'冷却液温度',unit:'°C',target:[-4.2,25,-0.5],start:[11,0,0,0],task:'40013 记录冷却液温度，占一个字，每格 0.1 °C，允许负温。请修复结冰时突然跳到数千度的读数。',tip:'FF D6 是最高位为 1 的位型。先按补码把计数还原，再选每格代表的温度。'},
  {label:'累计件数',unit:'件',target:[65535,65536,2147483650],start:[12,0,0,0],task:'40014 和 40015 合记一个非负的 32 位整数，低地址放低 16 位，每格 1 件。请让计数器正确处理进位和大数。',tip:'在样本 B 中，第一个字为 0，第二个为 1。看下方重组过程，乘以 65 536 的应是第二个字。'},
  {label:'自填数据',unit:'',start:[10,2,0,0],task:'用空格分隔两个十六进制字，每字 4 位。输入按地址从低到高排列。切换字序和数值类型，比较重组前后的结果。'}
 ];
 const field=['起始偏移','数值类型','32 位字序','工程量倍率'],names=['UINT16','INT16','UINT32','INT32'];
 const ord=['高字在前','低字在前'],scales=['×1','×0.1','×0.01'];
 const hex=(n,len=4)=>n.toString(16).toUpperCase().padStart(len,'0');
 const index=(v,n)=>Number.isInteger(v)&&v>=0&&v<n?v:0;
 const validHex=s=>typeof s==='string'&&s.length<=16&&/^[0-9a-f]{4} +[0-9a-f]{4}$/i.test(s);
 function decode(words,[offset,type,order,scale]){
  const bits=type>1?32:16,k=offset-10,parts=words.slice(k,k+bits/16);
  if(k<0||parts.length!==bits/16)return null;
  const joined=parts.slice();
  if(order===1)joined.reverse();
  const value=joined.reduce((v,word)=>v*65536+word,0);
  const negative=type%2===1&&value>=2**(bits-1);
  const number=negative?value-2**bits:value;
  return {parts,joined,value,negative,number,reading:number/(10**scale),bits};
 }
 function evaluate(id,cfg){
  const rows=frames.map((frame,i)=>{
   const r=decode(frame,cfg),expected=specs[id].target[i];
   return {r,expected,pass:r?.reading===expected};
  });
  return {rows,passed:rows.filter(v=>v.pass).length};
 }
 function clean(raw){
  if(!raw||typeof raw!=='object'||Array.isArray(raw))return null;
  const tab=index(raw.tab,4),frame=index(raw.frame,3);
  const custom=validHex(raw.custom)?raw.custom.toUpperCase():'0002 0001';
  const configs=specs.map((s,i)=>{
   const a=raw.configs?.[i];
   if(!Array.isArray(a))return s.start.slice();
   return [i===3?10:Number.isInteger(a[0])&&a[0]>=10&&a[0]<=15?a[0]:s.start[0],index(a[1],4),index(a[1],4)>1?index(a[2],2):0,index(a[3],3)];
  });
  const approved=specs.slice(0,3).map((_,i)=>raw.approved?.[i]===true&&evaluate(i,configs[i]).passed===3);
  const done=approved.every(Boolean),n=approved.filter(Boolean).length;
  const summary=done?'虚拟点表解码通过 9 项校验。偏移 11 为无符号转速，偏移 12 的有符号温度每格 0.1 °C，偏移 13 起的累计件数按低字优先拼为 UINT32。':`虚拟点表解码已通过 ${n} / 3 个测点。`;
  return {tab,frame,configs,approved,custom,done,summary};
 }
 function explain(words,cfg,unit){
  const r=decode(words,cfg);
  if(!r)return `<p class="mb-warn">缺少第二个寄存器。快照停在偏移 15，请选择更靠前的起点，或检查字段宽度。</p>`;
  const reverse=r.bits===32&&cfg[2]===1;
  const row=(w,j)=>`<span class="mb-word mb-c${j}"><small>偏移 ${cfg[0]+j}</small><span>${hex(w).slice(0,2)}</span><span>${hex(w).slice(2)}</span></span>`;
  return `<div class="mb-head"><span>工程读数</span><strong>${r.reading} ${unit}</strong></div>
    <div class="mb-signal">
     <div>按地址排列 <small>每格 1 字节</small></div>
     <div class="mb-bytes">${r.parts.map(row).join('')}</div>
     ${r.bits===32?`<svg role="img" aria-label="${reverse?'高低字交换位置':'保留原顺序'}" viewBox="0 0 220 34"><path d="M55 0L${reverse?165:55} 34" stroke="#92c8ff" stroke-width="2"/><path d="M165 0L${reverse?55:165} 34" stroke="#eabd85" stroke-width="2"/></svg>
      <div class="mb-bytes">${r.joined.map((w,i)=>row(w,reverse?1-i:i)).join('')}</div>
      <div class="mb-bytes"><small>高 16 位</small><small>低 16 位</small></div>`:''}
    </div>
    <div class="mb-eq"><div><small>拼合位型</small><code>0x${hex(r.value,r.bits/4)}</code></div>
    <div><small>无符号值</small><code>${r.bits===32?r.joined[0]+' × 65536 + '+r.joined[1]:Math.floor(r.value/256)+' × 256 + '+(r.value%256)} = ${r.value}</code></div>
    <div><small>${names[cfg[1]]}</small><code>${r.negative?r.value+' − '+(2**r.bits)+' = ':''}${r.number}</code></div>
    <div><small>应用倍率</small><code>${r.number} × ${[1,0.1,0.01][cfg[3]]} = ${r.reading} ${unit}</code></div></div>`;
 }

 function mount(root,previous,save){
  let d=clean(previous)||clean({}),tested=false,disposed=false,typed=d.custom;
  const q=s=>root.querySelector(s),cfg=()=>d.configs[d.tab],free=()=>d.tab===3;
  const words=()=>free()?typed.trim().split(/ +/).map(v=>parseInt(v,16)):frames[d.frame];
  function sync(){d=clean(d);save(d)}
  function buttons(k,list,selected,off=false){
   return `<div class="mb-options" role="group" aria-label="${field[k]}">${list.map((v,i)=>`<button type="button" data-mb="${k}:${i}" aria-pressed="${selected===i}" ${off?'disabled':''}>${v}</button>`).join('')}</div>`;
  }
  function redraw(){
   const bad=free()&&!validHex(typed.trim());
   q('[data-mb="csv"]').disabled=bad;
   q('.mb-result').innerHTML=bad?'<p class="mb-warn">请输入两组 4 位十六进制数，中间用空格隔开，例如 FF00 1234。</p>':explain(words(),cfg(),specs[d.tab].unit);
  }
  function render(focus=''){
   const c=cfg(),s=specs[d.tab],result=free()?null:evaluate(d.tab,c);
   const ok=result?.passed===3,n=d.approved.filter(Boolean).length;
   const show=!free()&&(tested||d.approved[d.tab]);
   const hintOpen=q('.mb-hint')?.open&&focus&&!focus.startsWith('tab');
   root.innerHTML=`<div class="mb-course">
   <div class="mb-top"><b>虚构机床 · 离线快照</b><span>已通过 ${n} / 3 个测点</span></div>
   <div class="mb-tabs">${specs.map((v,i)=>`<button type="button" data-mb="tab:${i}" aria-pressed="${d.tab===i}">${d.approved[i]?'✓ ':''}${v.label}</button>`).join('')}</div>
   <p class="mb-task">${s.task}</p>
   <div class="mb-chassis"><div class="mb-side">
    ${free()?`<label class="mb-manual">原始数据 · 偏移 10、11<input aria-label="两个十六进制字" autocomplete="off" spellcheck="false" maxlength="16" value="${d.custom}"></label>`:
    `<div class="mb-head"><b>保持寄存器</b><span class="mb-samples">${frames.map((_,i)=>`<button type="button" data-mb="frame:${i}" aria-pressed="${d.frame===i}">样本 ${'ABC'[i]}</button>`).join('')}</span></div>
     <small>40001 对应偏移 0。选择下方方格设置起始偏移。</small>
     <div class="mb-grid">${words().map((w,i)=>`<button type="button" class="${c[1]>1&&c[0]===i+9?'mb-picked':''}" data-mb="0:${i}" aria-label="寄存器 ${40011+i}，原始字 ${hex(w)}，偏移 ${i+10}" aria-pressed="${c[0]===i+10}"><small>${40011+i}</small><code>${hex(w)}</code><span>偏移 ${10+i}</span></button>`).join('')}</div>
     <p class="mb-ref">样本 ${'ABC'[d.frame]} 的参考读数 <b>${s.target[d.frame]} ${s.unit}</b></p>`}
    <div class="mb-row"><b>数值类型</b>${buttons(1,names,c[1])}</div>
    <div class="mb-row"><b>32 位字序</b>${buttons(2,ord,c[2],c[1]<2)}</div>
    <div class="mb-row"><b>工程量倍率</b>${buttons(3,scales,c[3])}</div>
    ${!free()?`<details class="mb-hint" ${hintOpen?'open':''}><summary>查看解码提示</summary><p>${s.tip}</p></details>`:'<small>16 位模式只使用第一个字。有效输入自动保留。</small>'}
   </div><div class="mb-result" aria-live="polite"></div></div>
   <div class="mb-actions">
    ${free()?'':`<button class="btn primary sm" data-mb="check">验证三组样本</button>`}
    <button class="btn secondary sm" data-mb="csv">导出解码 CSV</button>
    <button class="link" data-mb="reset">重置当前参数</button>
   </div>
   <div role="status">${show?`<p class="${ok?'mb-success':'mb-warn'}">${ok?d.done?'全部通过，三个测点均已验证。':s.label+'验证通过。':`通过 ${result.passed} / 3 组。${c[0]!==11+d.tab?'从 40001 对应偏移 0 开始，再核对字段位置。':d.tab===2?'请核对字段宽度、字序和大数的符号。':'请核对计数范围和每格对应的单位。'}`}</p>
    <div class="mb-summary">${result.rows.map(({r,expected,pass},i)=>`<button type="button" data-mb="review:${i}"><b class="${pass?'mb-success':'mb-warn'}">样本 ${'ABC'[i]} · ${pass?'通过':'查看差异'}</b><span>预期 ${expected}</span><span>实际 ${r?r.reading:'缺字'}</span></button>`).join('')}</div>`:''}</div>
   <p class="mb-foot">A、B、C 是三份独立测试快照。每次修改参数都要重新验收当前测点。自填数据不计入进度。</p>
   </div>`;
   if(free())q('.mb-manual input').value=typed;
   redraw();
   if(focus)q(`[data-mb="${focus}"]`)?.focus({preventScroll:true});
  }
  function exportRows(){
   const c=cfg(),s=specs[d.tab],rows=(free()?[words()]:frames).map((w,i)=>{
    const r=decode(w,c);
    return [s.label,free()?'自填':'ABC'[i],c[0],names[c[1]],c[1]<2?'单字':ord[c[2]],10**(-c[3]),(r?.parts||[]).map(v=>'0x'+hex(v)).join(' '),r?.number??'',r?.reading??'',s.unit,s.target?.[i]??'',free()?'自由实验':!r?'缺字':s.target[i]===r.reading?'一致':'不一致'];
   });
   csvFile('虚拟点表_'+s.label+'.csv',['测点','样本','起始偏移','类型','字序','倍率','原始字','计数','工程读数','单位','参考值','比较'],rows);
  }
  function click(e){
   const btn=e.target.closest('button[data-mb]');if(disposed||!btn||btn.disabled)return;
   const key=btn.dataset.mb,[cmd,iv]=key.split(':'),i=Number(iv);
   if(cmd==='csv'){exportRows();return}
   if(cmd==='frame'||cmd==='review')d.frame=i;
   else if(cmd==='tab'){d.tab=i;tested=false;typed=d.custom}
   else if(cmd==='check'){tested=true;d.approved[d.tab]=evaluate(d.tab,cfg()).passed===3}
   else{
    tested=false;
    if(cmd==='reset'){d.configs[d.tab]=specs[d.tab].start.slice();if(free())typed=d.custom='0002 0001'}
    else cfg()[Number(cmd)]=Number(cmd)===0?i+10:i;
   }
   sync();render(key);
  }
  function input(e){
   if(disposed||!free()||!e.target.matches('.mb-manual input'))return;
   typed=e.target.value;
   if(validHex(typed.trim())){d.custom=typed.trim();sync()}
   redraw();
  }
  render();root.addEventListener('click',click);root.addEventListener('input',input);
  return ()=>{disposed=true;root.removeEventListener('click',click);root.removeEventListener('input',input)};
 }
 window.topicMODBUS={id:'modbus',track:'iot',title:'Modbus 寄存器与数据解析',brief:'读懂设备点表，把离线字节还原为转速、温度和累计件数。',labTitle:'虚拟点表解码台',minutes:15,skills:['地址偏移','补码与倍率','32 位字序'],sources,lessons,clean,mount,model:{decode,evaluate,frames}};

})();
