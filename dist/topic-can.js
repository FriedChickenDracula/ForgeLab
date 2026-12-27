
'use strict';
window.topicCAN=(()=>{
 const sources=[
 {name:'CAN in Automation · CAN CC',url:'https://www.can-cia.org/can-knowledge/can-cc',guide:'在 CAN CC 中查找 arbitration，观察竞争者如何退出当前轮次。注意区分基础帧和扩展帧。'},
 {name:'ADI 中文技术文章 · 多节点 CAN 系统',url:'https://www.analog.com/cn/resources/technical-articles/understanding-can-transceiver-how-validate-multinode-can-system-performance.html',guide:'重点看“仲裁方法”的图 4，按位对照两个节点的发送值和总线读数。'},
 {name:'CSS Electronics · CAN DBC File Explained',url:'https://www.csselectronics.com/pages/can-dbc-file-database-intro',guide:'找 Signal Syntax，逐项对照起始位、长度、字节序、正负号、比例与偏置。'},
 {name:'cantools · CAN 数据库 API',url:'https://cantools.readthedocs.io/en/latest/',guide:'搜索 Signal、decode_message 和 cycle_time，看看解析库怎样区分原始字节、信号与消息周期。'}
 ];
 const lessons=[
 {title:'同一时刻的两条车载消息',minutes:8,intro:'试验台上的两块控制器都想占用总线，一个汇报温度，一个汇报转速。它们没有一个中央调度器，先后次序怎么定？',refs:[0,1],sections:[
 {heading:'读一条离线记录',text:'下面是虚构的记录。0.120 是记录时间，0x184 是十六进制标识符，末尾是 3 个数据字节。经典 CAN 数据帧最多带 8 个数据字节。帧里另有控制、校验等字段，这行日志只展示学习所需的部分。标识符帮助区分消息、决定仲裁顺序，不能把它当作唯一设备地址。',code:'时间 / s    ID       长度   数据\n0.120       0x184    3      90 01 41'},
 {heading:'从最高位寻找第一次分歧',text:'只考虑同时开始、ID 不同的两条 11 位标准数据帧。从 b10 到 b0 比较。在本模型中，0 是显性，1 是隐性。同时出现 0 和 1 时，总线读到 0。发 1 却读到 0 的节点退出这一轮。两条帧共有的前缀不影响输赢。',code:'0x184    001 1000 0100\n0x1A4    001 1010 0100\n相同前缀  001 10\n下一位是 b5，分别是 0 和 1。'},
 {heading:'用整数比较做交叉验证',text:'在上述限定下，数值较小的 ID 优先。退出的节点等待下一次总线空闲。若某条消息已经开始传输，后来才就绪的消息不会把它从中间截断。实际系统还涉及扩展帧、远程帧和错误处理，实验暂不引入。'}],
 quiz:[{question:'ID 为 0x120 与 0x128 的两条标准数据帧同时开始，第一处分歧在哪一位？',options:['b3','b7','b0'],answer:0,hint:'只比较最后一个十六进制数字。',explain:'0 和 8 分别是 0000 和 1000，第一次分歧在 b3。'},{question:'0x260 的数据帧已经进入数据段，0x105 这时才就绪。下一步是什么？',options:['立即截断 0x260','等到总线再次可用','把两条消息的数据拼起来'],answer:1,hint:'只有同一轮开始时才进行优先级竞争。',explain:'较小的标识符在同时竞争时有优势，不能中止已经在传输的数据帧。'}]},
 {title:'把十六进制日志还原成读数',minutes:10,intro:'仪表给出 90 01 41 三个字节。把其中两个字节组合起来后，得到的是 400，为什么仪表显示的却是 100？',refs:[2,3],sections:[
 {heading:'先拿到信号定义',text:'帧本身不说明哪个字节是转速。工程里可用 DBC 等文件描述信号。教学台架约定，0x184 的 B0、B1 是无符号小端原始转速，分辨率 0.25 rpm；B2 是无符号温度，分辨率 1 °C，偏置 −40 °C。这些数值只属于本课程示例。'},
 {heading:'先组合，再换算',text:'小端把低有效字节放在前面。0x90 是 144，0x01 对应一个 256，两者合成 400。物理值 = 原始值 × 比例 + 偏置。于是转速为 100 rpm。温度字段 0x41 是 65，减去 40 后为 25 °C。',code:`def decode(data):
    if len(data) != 3:
        raise ValueError("expected 3 bytes")
    rpm = (data[0] | (data[1] << 8)) * 0.25
    return rpm, data[2] - 40`},
 {heading:'选能暴露错误的测试数据',text:'只测 00 00 看不出大小端写反了。用 01 00 和 00 01 这对样本，正确结果分别是 0.25 rpm、64 rpm。再用温度原始值 0x28 验证偏置，预期是 0 °C。遇到长度不足的记录应报告无效，补零可能伪造一个正常的读数。'}],
 quiz:[{question:'按台架约定，B0 B1 是 08 02。转速是多少？',options:['130 rpm','520 rpm','512.5 rpm'],answer:0,hint:'算 8 + 2 × 256，再乘信号比例。',explain:'原始值为 520，乘 0.25 得 130 rpm。'},{question:'温度下降到 −5 °C，B2 应该是哪个十六进制值？',options:['05','2D','23'],answer:2,hint:'先把物理值反推回未减偏置的整数。',explain:'原始值为 −5 + 40 = 35，35 的十六进制写法是 23。'}]},
 {title:'在混合日志里判断读数是否过期',minutes:9,intro:'数据显示 25 °C，右上角却提示总线仍在收消息。怎样判断这一次温度显示是否还值得信任？',refs:[0,3],sections:[
 {heading:'给每类信号维护自己的时间',text:'本台架的 0x184 同时携带转速和温度，另一个 ID 只记录灯光。只用一份全局接收时间，灯光更新会让旧温度一直显得新鲜。正确做法是先选择消息类型、验证数据，再更新时间与读数。'},
 {heading:'把过期规则写成精确条件',text:'下面把 20 ms 作为目标帧的标称周期。实验约定，距最近有效样本达到 60 ms 就标为过期。这是应用层为本题选取的门槛。刚开始还没有有效记录时，状态为“无数据”。',code:`def quality(now, last):
    if last is None:
        return "无数据"
    return "过期" if now - last >= 60 else "有效"`},
 {heading:'使用回放时间，不使用电脑时间',text:'假定一帧在 40 ms 收到，此后 60 ms 的目标记录只有两个字节，80 ms 收到灯光消息。到 100 ms 时最后有效时间仍为 40 ms，读数已过期。若 120 ms 又收到完整目标帧，质量可以恢复。快进或暂停日志都不应改变这条时间线。'}],
 quiz:[{question:'最后一条有效目标记录在 15 ms，其他 ID 一直在更新。第一刻过期时间是？',options:['60 ms','75 ms','76 ms'],answer:1,hint:'按目标信号上次有效时刻计时，达到门槛就算过期。',explain:'15 + 60 = 75 ms，其他消息不会刷新这个时间戳。'},{question:'一条正确 ID 的记录缺少温度字节。这里将两个信号看作同一组，应该怎样处理？',options:['把温度补成 0 °C','沿用旧温度并更新时间','标记异常，保留上次完整样本及其时间'],answer:2,hint:'如果持续收到截短的记录，温度应当能进入过期状态。',explain:'整组长度未通过校验，不能更新最后一次有效时间。'}]}
 ];
 function arb(a,b){
  const bits=v=>v.toString(2).padStart(11,'0');
  const A=bits(a),B=bits(b),k=Array.from(A).findIndex((v,i)=>v!==B[i]);
  return {A,B,k,bit:k<0?null:10-k,winner:a===b?'':a<b?'A':'B'}
 }
 function decode(bytes){return bytes.length===3?[(bytes[0]+256*bytes[1])*.25,bytes[2]-40]:null}
 const log=[[0,'184','90 01 41'],[20,'184','04 02 43'],[40,'184','80 02 46'],[60,'184','86 02'],[80,'242','00 00 01'],[100,'242','01 00 01'],[120,'184','10 03 47']];
 function replay(n){
  let last=null;
  for(const [t,id,data] of log.slice(0,n+1)){
   const v=decode(data.split(' ').map(x=>parseInt(x,16)));if(id==='184'&&v)last={t,v}
  }
  const age=last?log[n][0]-last.t:null;
  return {last,age,status:!last?'无数据':age>=60?'过期':'有效'};
 }
 const tests=[
 ['标识符仲裁','A = 0x12C，B = 0x134，同时开始。谁获得本轮优先权？选出节点，再点选第一处不同位。','比较二进制的公共前缀，先遇到的差异决定本轮优先权。'],
 ['解码读数','在日志中选取 20 ms 的消息。按约定填写转速和温度。','先将低字节和高字节换成十进制。权重分别为 1 和 256。'],
 ['过期边界','依次查看每条消息。选出温度首次过期的那一行。目标为 184，长度必须为 3，满 60 ms 过期。','忽略其他 ID 和不足三个字节的记录。把每行时间与上一条有效记录相减。']
 ];
 const race=arb(0x12c,0x134),row20=replay(1).last.v;
 const checks=[d=>d.win===race.winner&&d.bit===race.bit,d=>d.sample===1&&d.rpm!==''&&d.temp!==''&&+d.rpm===row20[0]&&+d.temp===row20[1],d=>d.target===log.findIndex((_,i)=>replay(i).status==='过期')];
 function clean(v){
  if(!v)return null;
  const int=(x,a,b,def)=>Number.isInteger(x)&&x>=a&&x<=b?x:def;
  const decimal=x=>typeof x==='string'&&/^-?\d{1,6}(?:\.\d{0,3})?$/.test(x)?x:'';
  const d={idx:int(v.idx,0,2,0),bit:int(v.bit,0,10,null),win:['A','B'].includes(v.win)?v.win:'',rpm:decimal(v.rpm),temp:decimal(v.temp),sample:int(v.sample,0,6,0),target:int(v.target,0,6,0)};
  d.pass=checks.map((t,i)=>t(d)&&v.pass?.[i]===true);d.done=d.pass.every(Boolean);
  d.summary=d.done?`离线 CAN 日志 · 节点 ${d.win} 在 b${d.bit} 获胜，20 ms 转速 ${d.rpm} rpm、温度 ${d.temp} °C，${log[d.target][0]} ms 首次过期。`:'';
  return d
 }
 function mount(root,prev,save){
  let d=clean(prev||{}),step=0;
  const q=s=>root.querySelector(s);
  function updateBus(advancing=false){
   const grid=q('.can-cols'),next=q('[data-w=step]');
   if(!grid)return;
   grid.querySelectorAll('[data-bit]').forEach((b,i)=>{
    const bus=i<step?race.A[i]:'·';
    b.lastElementChild.textContent=bus;
    b.classList.toggle('now',i===step-1);
    b.setAttribute('aria-label',`b${10-i}，A 为 ${race.A[i]}，B 为 ${race.B[i]}，总线${bus==='·'?'待回放':'为 '+bus}`);
   });
   const current=q('.can-cols .now');
   if(current&&grid.scrollWidth>grid.clientWidth){
    grid.scrollLeft=current.offsetLeft-(grid.clientWidth-current.offsetWidth)/2;
   }else grid.scrollLeft=0;
   q('[data-bus-note]').textContent=!step?'总线上的 0 为显性，1 为隐性。':
    `b${11-step}，总线为 ${race.A[step-1]}。`+(step<=race.k?'两者在这一位相同。':`b${race.bit} 之后，退出仲裁的节点停止发送。总线行只保留获胜节点的后续位。`);
   next.disabled=step===11;
   if(advancing&&next.disabled)q('[data-w=back]').focus({preventScroll:true});
  }
  function sampleLabel(i){
   const [t,id,bytes]=log[i];
   return `已选 ${t} ms　·　${id!=='184'?'其他消息':bytes.length<8?'记录不完整':'长度符合'}`;
  }
  function sheet(){
   if(d.idx===0)return `<div class="can-board"><div class="section-row"><h3>标准数据帧 · ID</h3><small>高位在左</small></div>
   <p>按列比较 A 与 B，选择第一次出现分歧的位。</p><div class="can-cols">${['位','A','B','总线'].map(t=>`<strong>${t}</strong>`).join('')}
   ${Array.from(race.A,(v,i)=>`<button data-bit="${10-i}" aria-pressed="${10-i===d.bit}"><small>${10-i}</small><b>${v}</b><b>${race.B[i]}</b><b>·</b></button>`).join('')}</div>
   <div class="actions"><button class="btn secondary sm" data-w="step">观察下一位</button><button class="link" data-w="back">从头回放</button></div><p data-bus-note aria-live="polite" aria-atomic="true"></p></div>`;
   const i=d.idx===1?d.sample:d.target;
   return `<h3>离线记录 · 0x184</h3><p>混合日志中的 ID 和字节用十六进制，时间以毫秒计。点击行选择样本。</p>
   <div class="can-log"><div><span>时间</span><span>ID</span><span>长度</span><span>字节</span></div>${log.map(([t,k,v],j)=>`<button data-sample="${j}" aria-pressed="${i===j}"><span>${t} ms</span><span>${k}</span><span>${v.split(' ').length}</span><span>${v}</span></button>`).join('')}</div><p aria-live="polite">${sampleLabel(i)}</p>`;
  }
  function draw(){
   const t=tests[d.idx];
   root.innerHTML=`<div class="presets sx-tabs">${tests.map((row,i)=>`<button data-can="${i}" aria-pressed="${i===d.idx}">${d.pass[i]?'✓ ':''}${row[0]}</button>`).join('')}</div>
   <div class="sx-work"><div class="panel sx-scope">${sheet()}</div><div class="panel sx-settings"><h3>${t[0]}</h3><p>${t[1]}</p>
   ${d.idx===0?`<div class="presets">${['A','B'].map(x=>`<button data-win="${x}" aria-pressed="${d.win===x}">节点 ${x}</button>`).join('')}</div><p>${d.bit===null?'尚未选位':'已选 b'+d.bit}</p>`:d.idx===1?`<p>转速 = (B0 + 256 × B1) × 0.25<br>温度 = B2 − 40</p><label>转速 / rpm<input type="number" step="0.25" data-inp="rpm" value="${d.rpm}"></label><label>温度 / °C<input type="number" data-inp="temp" value="${d.temp}"></label>`:''}
   <div class="actions"><button data-w="check" class="btn primary sm">核对判断</button><button class="link" data-w="csv">导出日志</button></div>
   <p id="canStatus" role="status">${d.pass[d.idx]?'本项已通过':''}</p><details><summary>思路提示</summary><p>${t[2]}</p></details></div></div>`;
   if(d.idx===0)updateBus();
  }
  const store=()=>{d=clean(d);save({...d,pass:d.pass.slice()})};
  root.oninput=e=>{const k=e.target.dataset.inp;if(!k)return;d[k]=e.target.value;d.pass[1]=false;store();q('#canStatus').textContent='';q('[data-can="1"]').textContent=tests[1][0]};
  root.onclick=e=>{
   const b=e.target.closest('button');if(!b)return;
   const o=b.dataset;
   if(o.w==='csv')return csvFile('虚拟CAN日志.csv',['时间_ms','ID_hex','字节_hex'],log);
   if(o.can!==undefined){
    d.idx=+o.can;store();draw();
    q(`[data-can="${d.idx}"]`).focus({preventScroll:true});return;
   }
   if(o.w==='step'||o.w==='back'){
    step=o.w==='step'?Math.min(11,step+1):0;
    updateBus(true);return;
   }
   if(o.bit!==undefined)d.bit=+o.bit;
   if(o.win)d.win=o.win;
   if(o.sample!==undefined)d[d.idx===1?'sample':'target']=+o.sample;
   if(o.w==='check'){
    const pass=checks[d.idx](d);d.pass[d.idx]=pass;store();
    q(`[data-can="${d.idx}"]`).textContent=(pass?'✓ ':'')+tests[d.idx][0];
    q('#canStatus').classList.toggle('oktext',pass);
    q('#canStatus').textContent=pass?(d.done?d.summary:'通过。'+['A 的 0 压过 B 的 1。','原始转速是 516，温度字节为十进制 67。','上次有效数据在 40 ms，120 ms 收到下一条完整记录。'][d.idx]):[d.bit===null?'先点选一位。':d.bit!==race.bit?'检查最高位起的第一个不同位。':'该位发送 0 的节点获胜。',d.sample!==1?'请选择 20 ms 的记录。':+d.rpm!==row20[0]?'转速不符，请先把 B1 左移 8 位。':'请把 B2 从十六进制转成十进制再减 40。',replay(d.target).status==='有效'?'所选时刻仍有未过期的读数。检查最后一条有效记录的时间。':'请定位第一次过期的位置。'][d.idx];
    return
   }
   store();
   const field=o.bit!==undefined?'bit':o.win?'win':'sample';
   root.querySelectorAll(`[data-${field}]`).forEach(button=>button.setAttribute('aria-pressed',button===b));
   if(o.bit!==undefined)q('.sx-settings .presets+p').textContent='已选 b'+d.bit;
   if(o.sample!==undefined)q('.can-log+p').textContent=sampleLabel(+o.sample);
   const passed=d.pass[d.idx];
   q(`[data-can="${d.idx}"]`).textContent=(passed?'✓ ':'')+tests[d.idx][0];
   q('#canStatus').classList.toggle('oktext',passed);
   q('#canStatus').textContent=passed?'本项已通过':'';
  };
  draw();return ()=>{root.onclick=null;root.oninput=null}
 }
 return {id:'can',track:'embedded',title:'车载 CAN 信号解读',brief:'看懂不同消息的优先级，按信号表解码字节，识别仪表里过期的读数。',labTitle:'车载日志回放台',minutes:15,skills:['总线仲裁','DBC','信号时效'],sources,lessons,mount,clean,arb,decode,replay,log,checks};
})();

