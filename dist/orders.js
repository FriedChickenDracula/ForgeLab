'use strict';
(()=>{

 function presses([n],bits){
  const out=[];let high=0;
  [...bits].forEach((v,i)=>{high=v==='1'?high+1:0;if(high===n)out.push(i*5)});
  return out.length?out.join('、')+' ms':'无事件';
 }
 function tip([local,d],[x,y,angle]){
  const a=local?angle*Math.PI/180:0;
  return [Math.round(x+d*Math.cos(a)),Math.round(y+d*Math.sin(a))];
 }
 function packetCount(config,rows){
  return new Set(rows.map(row=>JSON.stringify(row.filter((v,i)=>config[i])))).size;
 }
 const pack=[['A',1,7,0],['B',1,7,30],['A',1,8,45],['A',1,7,60],['A',2,7,90],['B',1,8,110]];
 const tickets=window.ticketData={
  embedded:{
   title:'一次按键，计数两次',brief:'沿着输入电平找出重复计数，调整按键的确认时间。',code:'EMB-01',minutes:6,
   issue:'装配员只按了一次按钮，计数器却从 12 变为 14。控制器每 5 ms 采样一次，高电平为 1。只要读到 0，下一次按下就可以重新计数。',
   source:'按键采样记录',columns:['时间 / ms','电平','累计件数'],
   rows:[[0,0,12],[5,1,13],[10,0,13],[15,1,14],[20,1,14],[25,1,14],[30,1,14],[35,0,14]],
   picks:[1,3],task:'标出累计件数比上一行增加的两条记录。',clue:'先看末列。按住不放时，即便电平为 1，累计值也可能没变。',
   reason:'5 和 15 ms 各计了一次。两段高电平之间只有一个低电平样本，第一次短暂闭合也被识别成了按键。',
   fix:'连续 3 个高电平才算按下，在第 3 个样本立即计数，持续按住不重复计。调整连续样本数 N。',
   fields:[['连续样本数 N',1,[1,2,3,4,5,6]]],
   patch:([n])=>`streak = high ? streak + 1 : 0\nif streak == ${n} → count += 1`,
   run:presses,
   tests:[['现场回放','01011110','25 ms','第一段很短，需要滤掉。第二段的首个样本在 15 ms。'],
    ['两个高电平','0110','无事件','只有两次高电平，不能上报。'],['持续按住','01111111','15 ms','等太久会错过第 3 个样本。'],['再次按下','01110111','15、35 ms','中间的 0 允许重新计数。']],
   sample:'下面是新的采样，从 0 ms 开始，每 5 ms 一位。首次有效计数发生在第几毫秒？',input:'0 1 1 0 0 1 1 1 0 0',unit:'ms',target:35,
   predict:p=>parseInt(presses(p,'0110011100'),10),
   hint:'最初两次高电平被 0 打断。找到下一串连续的 1，定位第 3 个，再从第 0 位起换算时间。',
   conclusion:'按键连续 3 个样本为高时计一次，回到低电平后重新等待。'
  },
  industrial:{
   title:'压力表的零点漂移',brief:'用标定记录修正压力换算，验证零点、量程和中间值。',code:'HMI-02',minutes:7,
   issue:'标定台把标准压力转换成电流，监控画面再把电流换算成压力。画面在满量程时读数准确，低压时却偏高。该传感器在标定区间内呈线性关系。',
   source:'标定台对照记录',columns:['电流 / mA','标准 / kPa','画面 / kPa'],
   rows:[[4,0,32],[8,40,64],[12,80,96],[16,120,128],[20,160,160]],
   picks:[0,1],task:'比较画面与标准值，标出绝对误差最大的两行。',clue:'逐行用画面值减标准值，比较差的绝对值。压力值越大，误差未必越大。',
   reason:'前两行分别多了 32 和 24 kPa。旧程序直接将电流乘 8，忽略了零压力对应的非零电流。',
   fix:'用 P = k × I + b 换算。斜率 k 等于标准压力之差除以电流之差，再选一行求截距 b。I 的单位是 mA，P 的单位是 kPa。',
   fields:[['斜率 k',8,[6,8,10,12,16]],['截距 b（kPa）',0,[-80,-40,-32,-4,0,4,32,40]]],
   patch:([k,b])=>`pressure_kPa = ${k} × current_mA ${b<0?'−':'+'} ${Math.abs(b)}`,
   run:([k,b],x)=>k*x+b,
   tests:[['零点',4,0,'将 4 mA 代入式子，乘积和截距应抵消。'],['量程中点',12,80,'先用两端的差算斜率，不要用单点比值。'],['满量程',20,160,'4 至 20 mA 相差 16 mA，标准压力相差 160 kPa。'],['小数电流',7.5,35,'换算前保留小数部分。']],
   sample:'控制室又收到一条电流记录。修正后画面应显示多少压力？',input:'I = 13.5 mA',unit:'kPa',target:95,predict:([k,b])=>13.5*k+b,
   hint:'用 12 mA 对应的标准压力作起点。电流多了 1.5 mA，增加的压力等于这个差值乘斜率。',
   conclusion:'按 4～20 mA 对应 0～160 kPa 进行线性换算，斜率为 10，截距为 −40。'
  },
  robot:{
   title:'夹爪转向后坐标偏移',brief:'比对相机和控制器的坐标，用局部坐标修正工具中心点。',code:'ARM-03',minutes:8,
   issue:'相机已对齐工作台，向右为 X 正向，向上为 Y 正向。夹爪尖端沿工具自身的 X 正向伸出。法兰固定在 (100, 50) mm，工具从朝右开始逆时针旋转，控制器始终显示尖端在 (118, 50)。',
   source:'相机实测 · 单位 mm',columns:['角度','尖端 X','尖端 Y'],
   rows:[['0°',118,50],['90°',100,68],['180°',82,50],['270°',100,32],['360°',118,50]],
   picks:[1,3],task:'标出尖端与法兰的水平坐标相同、竖直坐标不同的两行。',clue:'比较每一行的 X 与 100，再比较 Y 与 50。180° 时尖端向左伸出。',
   reason:'90° 时尖端在法兰上方，270° 时在下方。夹爪随工具转动，原程序却一直把伸出量加到工作台的水平轴。',
   fix:'确定伸出量 d 和偏移方向。固定时总是向右。随动时按角度 θ 旋转，水平、竖直偏移分别为 d cos θ 和 d sin θ。',
   fields:[['偏移方向',0,[0,1],['工作台 X 轴 · 固定','工具 X 轴 · 随动']],['伸出量 d（mm）',18,[0,9,15,18,36]]],
   patch:([local,d])=>`a = ${local?'θ × π / 180':'0'}\ntip = flange + ${d} × (cos a, sin a)`,
   run:(p,x)=>tip(p,x).join(', '),
   tests:[['朝右',[100,50,0],'118, 50','用朝右时的 X 坐标差估计伸出量。'],['朝上',[100,50,90],'100, 68','转到 90° 时，水平偏移应为 0。'],['朝左',[100,50,180],'82, 50','向左伸出时要减小 X。'],['平移后朝下',[75,20,270],'75, 2','伸出方向跟着夹爪转，起点跟着法兰移动。']],
   sample:'法兰换到下面的位置，工具转向左侧。求尖端在工作台坐标系中的 X 坐标。',input:'法兰 (98, 24) mm    θ = 180°',unit:'mm',target:80,predict:p=>tip(p,[98,24,180])[0],
   hint:'朝左时 cos 180° 为 −1。把伸出量投影到水平轴后，与新的法兰 X 坐标相加。',
   conclusion:'工具局部偏移 18 mm。先旋转偏移向量，再加法兰在工作台的位置。'
  },
  iot:{
   title:'断线补发后产量对不上',brief:'从到达顺序里找出重发消息，为两台计数器设计去重键。',code:'IOT-04',minutes:7,
   issue:'每生产一件就发一条消息。不同设备可以使用相同序号，同一设备重启后也可复用序号。启动批次在同一设备内不重复，每批内不同事件序号唯一。补发时保留原始业务字段，只有到达时间会变。',
   source:'网关接收记录',columns:['设备','启动批次','序号','到达 / ms'],rows:pack,
   picks:[0,3],task:'标出同一件产品第一次上报和补发的两条记录。',clue:'先按设备分组，再看同一批次里是否出现了相同序号。',
   reason:'A 设备第 1 批的 7 号事件在 0 和 60 ms 各到达一次。按到达时间区分会重复计数，单用序号又会误删其他设备或重启后的新事件。',
   fix:'同一回放内，只统计每个唯一键的第一次出现。选出组成键的字段，既要合并补发记录，也要保留不同的生产事件。',
   fields:['设备','启动批次','序号','到达时间'].map((name,i)=>[name,i===2?1:0,[0,1]]),
   patch:p=>`key = (${['device','boot','seq','arrival_ms'].filter((v,i)=>p[i]).join(', ')||'空键'})\nif new(key) → count += 1`,
   run:packetCount,
   tests:[['现场回放',pack,5,'把补发合并成一件，同时保留跨设备或重启后的新件。'],['同件补发',[pack[0],pack[3]],1,'到达时间会变化，无法用于识别同件。'],['更换设备',[pack[0],pack[1]],2,'两台设备可以使用同一个序号。'],['设备重启',[pack[0],pack[4]],2,'设备重启后，启动批次会改变。'],['同批新件',[pack[0],pack[2]],2,'同一批次也会生产多件产品。']],
   sample:'从空集合开始，依次处理下面的记录。每项依次是设备、启动批次、序号，每条到达时间都不同。最终应该统计几件？',input:'A/2/7   A/2/8   B/2/7\nA/2/7   B/3/7   A/2/8',unit:'件',target:4,
   predict:p=>packetCount(p,[['A',2,7,0],['A',2,8,1],['B',2,7,2],['A',2,7,3],['B',3,7,4],['A',2,8,5]]),
   hint:'按顺序写下唯一键，已经写过的划掉。B 设备重启后，新的启动批次使事件可以再次计数。',
   conclusion:'在本回放窗口按设备、启动批次、序号的组合去重，保留第一次到达的记录。'
  }
 };


 const test=(t,params)=>t.tests.map(([name,x,want,why])=>{const value=t.run(params,x);return {name,x,want,value,why,ok:value===want}});
 const draft=window.ticketDraft=(id,d)=>{
  if(!Object.hasOwn(tickets,id)||!d||typeof d!=='object'||Array.isArray(d))return null;
  const t=tickets[id];
  const picks=t.rows.map((_,i)=>i).filter(i=>Array.isArray(d.picks)&&d.picks.includes(i)).slice(0,2);
  const params=t.fields.map(([,init,values],i)=>values.includes(d.params?.[i])?d.params[i]:init);
  const answer=typeof d.answer==='string'&&/^-?\d{1,7}(\.\d{1,4})?$/.test(d.answer)?d.answer:'';
  let stage=0;
  const desired=Number.isInteger(d.stage)&&d.stage<=3?d.stage:0;
  if(desired>=1&&picks.join()===t.picks.join())stage=1;
  if(stage===1&&desired>=2&&test(t,params).every(r=>r.ok))stage=2;
  if(stage===2&&desired===3&&answer!==''&&Number(answer)===t.predict(params))stage=3;
  const done=stage===3,summary=done?`${t.title} · ${t.conclusion} ${t.tests.length} 项回归通过，复测 ${answer} ${t.unit}。`:`${t.title} · 已通过 ${stage} / 3 步`;
  return {picks,params,answer,stage,done,summary};
 };
 const rowNo=i=>String(i+1).padStart(2,'0');
 const spec={
  'EMB-01':'每位代表 5 ms 采样周期内的一次读数，首样本在 0 ms。输出为触发时刻。',
  'HMI-02':'输入为电流（mA），输出为压力（kPa）。',
  'ARM-03':'依次输入法兰 X、Y（mm）和角度（°），输出尖端 X、Y（mm）。',
  'IOT-04':'每个用例从空集合开始，依次输入设备 / 启动批次 / 序号 / 到达时间（ms），输出为件数。'
 };
 const inputText=x=>Array.isArray(x)?x.map(v=>Array.isArray(v)?v.join('/') : v).join(' · '):x;
 function report(t,d){
  return `# ${t.code} ${t.title}\n\n工栈 · 模拟排障工单\n\n${t.issue}\n\n## 取证\n\n${t.columns.join(' ｜ ')}\n\n${d.picks.map(i=>`- 第 ${i+1} 行　${t.rows[i].join(' ｜ ')}`).join('\n')}\n\n${t.reason}\n\n## 修复方案\n\n${t.conclusion}\n\n    ${t.patch(d.params).replaceAll('\n','\n    ')}\n\n## 回归测试\n\n${spec[t.code]}\n\n${test(t,d.params).map(r=>`- ${r.name}　输入 ${inputText(r.x)}　预期 ${r.want}　实际 ${r.value}　${r.ok?'通过':'未通过'}`).join('\n')}\n\n## 新样本复测\n\n${t.sample}\n\n${t.input}\n\n测算结果 ${d.answer} ${t.unit}\n`;
 }
 window.ticketLab=function(root,id,previous,save){
  const t=tickets[id],message='<div class="ot-msg" role="status"></div>';let d=draft(id,previous)||draft(id,{}),tested=false,reset=false;
  const find=s=>root.querySelector(s);
  const btn=(cmd,name,primary=false)=>`<button type="button" class="btn ${primary?'primary':'secondary'} sm" data-ot="${cmd}">${name}</button>`;
  function store(){d=draft(id,d);save({...d,params:d.params.slice(),picks:d.picks.slice()})}
  function feedback(s){find('.ot-msg').textContent=s}
  function tests(){
   const rows=test(t,d.params),err=rows.find(row=>!row.ok);
   return `<div class="ot-results"><b>${rows.filter(r=>r.ok).length} / ${rows.length} 项通过</b><small>展开可核对输入</small></div><small>${spec[t.code]}</small>
    ${rows.map(r=>`<details class="ot-test"><summary class="${r.ok?'ok':'fail'}"><b>${r.ok?'✓':'×'} ${r.name}</b><span>${r.value}</span></summary><p>输入　${inputText(r.x)}<br>预期　${r.want}　实际　${r.value}</p>${r.ok?'':`<p>${r.why}</p>`}</details>`).join('')}
    ${err?`<p class="ot-alert">${err.name}未通过。${err.why}</p>`:''}`;
  }
  function fields(){
   return `<div class="ot-set">${t.fields.map(([key,,values,names],i)=>id==='iot'?`<label><input type="checkbox" data-idx="${i}" ${d.params[i]?'checked':''}>${key}</label>`:`<label>${key}<select data-idx="${i}">${values.map((v,n)=>`<option value="${v}" ${d.params[i]===v?'selected':''}>${names?names[n]:v}</option>`).join('')}</select></label>`).join('')}</div>`;
  }
  function render(jump=false){
   const step=d.stage;
   root.innerHTML=`<section class="ot-desk">
    <div class="ot-top"><small>${t.code}　·　模拟工单　·　约 ${t.minutes} 分钟</small><div class="ot-rail">${['标记证据','修复验证','新样本复测'].map((v,i)=>`<span class="${step===i?'current':step>i?'passed':''}">${step>i?'✓':i+1} ${v}</span>`).join('')}</div></div>
    <div class="ot-grid">
     <div class="panel ot-evidence">
      <h3>${t.source}</h3><p>${t.issue}</p>
      ${step===0?`<strong>${t.task}</strong>`:''}
      <div class="ot-sheet" style="--cols:${t.columns.length}">
       <div class="ot-line ot-head"><span>行</span>${t.columns.map(v=>`<span>${v}</span>`).join('')}</div>
       ${t.rows.map((r,i)=>`<button type="button" class="ot-line" data-row="${i}" ${step?'disabled':''} aria-pressed="${d.picks.includes(i)}" aria-label="第 ${i+1} 行，${r.map((v,j)=>t.columns[j]+' '+v).join('，')}"><span>${rowNo(i)}</span>${r.map(v=>`<span>${v}</span>`).join('')}</button>`).join('')}
      </div>${step===0?'<small>点击整行选中，再点一次取消。</small>':`<strong>故障定位</strong><p>${t.reason}</p>`}
     </div>
     <div class="panel ot-panel" tabindex="-1">
      <h3>${['核对现场记录','修改程序参数','独立复测','工单已完成'][step]}</h3>
      ${step===0?`<p>先选出两条能说明问题的记录，再根据诊断结果修复程序。</p><div class="ot-mark"></div><details><summary>取证提示</summary><p>${t.clue}</p></details><div class="ot-actions">${btn('check','核对证据',true)}</div>${message}`:''}
      ${step===1?`<p>${t.fix}</p>${fields()}<pre>${t.patch(d.params)}</pre><div class="ot-actions">${btn('test','运行回归测试',true)}${btn('back','重新取证')}</div>${message}<div class="ot-run" aria-live="polite"></div>`:''}
      ${step===2?`<strong class="ot-ok">✓ 已通过 ${t.tests.length} 项回归测试</strong><p>${t.sample}</p><pre>${t.input}</pre>
       <form><label>预计结果 <input type="text" inputmode="decimal" maxlength="12" value="${d.answer}" aria-label="预计结果"> ${t.unit}</label>
       <div class="ot-actions"><button type="submit" class="btn primary sm">验证并结单</button>${btn('back','修改参数')}</div></form>${message}
       <details><summary>复测提示</summary><p>${t.hint}</p></details>
       <pre>${t.patch(d.params)}</pre>${tests()}`:''}
      ${step===3?`<p>${t.conclusion}</p><pre>${t.patch(d.params)}</pre>
       <strong>新样本复测通过　${d.answer} ${t.unit}</strong>
       <div class="ot-actions">${btn('report','导出工单报告',true)}${btn('reset','重新练习')}</div>
       <div class="ot-confirm" hidden><p>重新练习会重置本单的选项，保留已结单记录。可先导出报告。</p><div class="ot-actions">${btn('stay','取消')}${btn('clear','确认重做')}</div></div>${tests()}`:''}
     </div>
    </div>
   </section>`;
   if(!step)marks();
   if(jump){const node=find(step?'.ot-panel':'.ot-evidence');if(step)node.focus({preventScroll:true});if(node.getBoundingClientRect().top<0||node.getBoundingClientRect().top>window.innerHeight*.35)node.scrollIntoView({block:'start'})}
  }
  function marks(){
   root.querySelectorAll('[data-row]').forEach(el=>el.setAttribute('aria-pressed',String(d.picks.includes(+el.dataset.row))));
   find('.ot-mark').innerHTML=`<small>已标记 ${d.picks.length} / 2</small>${d.picks.map(i=>`<div>第 ${rowNo(i)} 行　${t.rows[i].join(' · ')}</div>`).join('')}`;
  }
  function click(e){
   const el=e.target.closest('button');if(!el||!root.contains(el))return;
   const row=el.dataset.row,cmd=el.dataset.ot;
   if(row!==undefined&&d.stage===0){
    if(d.picks.includes(+row))d.picks=d.picks.filter(n=>n!==+row);
    else if(d.picks.length===2){feedback('已选两条记录。请先点击原记录取消选中。');return}
    else d.picks.push(+row);
    feedback('');store();marks();return;
   }
   if(cmd==='check'&&d.stage===0){
    if(d.picks.length!==2)return feedback('请标记两条记录。');
    if(d.picks.join()!==t.picks.join())return feedback(`${d.picks.filter(i=>t.picks.includes(i)).length} / 2 条符合条件。${t.clue}`);
    d.stage=1;store();render(true);
   }else if(cmd==='test'&&d.stage===1){
    if(test(t,d.params).some(r=>!r.ok)){tested=true;find('.ot-run').innerHTML=tests();feedback('请修改参数再测。');return}
    d.stage=2;store();render(true);
   }else if(cmd==='back'&&(d.stage===1||d.stage===2)){
    d.stage--;d.answer='';store();render(true);
   }else if(cmd==='report'&&d.done)download(`工栈_${t.code}_排障报告.md`,report(t,d),'text/markdown');
   else if((cmd==='stay'||cmd==='reset')&&d.done){reset=cmd==='reset';find('.ot-confirm').hidden=!reset}
   else if(cmd==='clear'&&d.done&&reset){d=draft(id,{});reset=false;store();render(true)}
  }
  function change(e){
   const el=e.target;
   if(d.stage!==1||el.dataset.idx===undefined)return;
   d.params[+el.dataset.idx]=el.type==='checkbox'?+el.checked:+el.value;
   store();find('pre').textContent=t.patch(d.params);
   find('.ot-run').textContent='';feedback(tested?'已调整，请重新运行测试。':'');
  }
  function input(e){
   if(d.stage!==2||e.target.tagName!=='INPUT')return;
   d.answer=e.target.value.trim().replace(/[０-９]/g,c=>String.fromCharCode(c.charCodeAt(0)-65248)).replace('．','.');
   store();feedback('');
  }
  function submit(e){
   e.preventDefault();if(d.stage!==2)return;
   input({target:find('form input')});
   if(!d.answer)return feedback(`请只填写数值，单位为 ${t.unit}。`);
   if(+d.answer!==t.predict(d.params))return feedback('结果不符。'+t.hint);
   d.stage=3;store();render(true);
  }
  const handlers={click,change,input,submit};
  for(const [type,fn] of Object.entries(handlers))root.addEventListener(type,fn);
  render();
  return ()=>{for(const [type,fn] of Object.entries(handlers))root.removeEventListener(type,fn)};
 };

})();
