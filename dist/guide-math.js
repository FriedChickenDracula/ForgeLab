'use strict';
// Scratch values stay on this page. No grades, notes or records are written.
window.GuideLab=(()=>{
 const number=(name,value,min,max,whole=false)=>({name,value,min,max,whole});
 const hex=(name,value,max=255)=>({name,value,max,hex:true});
 const fmt=(x,n=6)=>String(Number(x.toFixed(n)));
 const bits=(x,n)=>x.toString(2).padStart(n,'0');
 const pin=(x,y,color='#b7f456')=>`<circle cx="${x}" cy="${y}" r="4.5" fill="${color}" stroke="#15191e" stroke-width="1.7"/>`;
 function plot(label,shapes){
  return `<svg class="gl-plot" viewBox="0 0 392 116" role="img" aria-label="${label}">${shapes}</svg>`;
 }
 const tools={};
 tools.pulse={
  title:'脉冲与扫描时刻',intro:'第一次在 0 ms 读取。脉冲开始时刻算高，结束时刻算低。试着只改脉冲开始时间。',
  fields:[number('扫描间隔 (ms)',10,1,100,true),number('开始 (ms)',3,0,100,true),number('脉宽 (ms)',5,1,100,true)],
  run:([dt,start,width])=>{
   const end=start+width,hit=Math.ceil(start/dt)*dt;
   const seen=hit<end, count=seen?Math.ceil((end-hit)/dt):0;
   const limit=(Math.ceil(end/dt)+1)*dt,pos=t=>20+352*t/limit;
   const ticks=Array.from({length:Math.floor(limit/dt)+1},(_,i)=>i*dt);
   const out=seen?`捕获 ${count} 次，首次在 ${hit} ms`:'这次扫描漏掉了脉冲';
   const image=plot('采样轨迹。'+out,`<path d="M20 75 H${pos(start)} V27 H${pos(end)} V75 H372" stroke="#91c7ff" stroke-width="2.5" fill="none"/>`+
    ticks.map(t=>pin(pos(t),t>=start&&t<end?27:75,t>=start&&t<end?'#b7f456':'#8c9bad')).join('')+
    `<text x="20" y="102">0 ms</text><text x="372" y="102" text-anchor="end">${limit} ms</text>`);
   return {out,detail:`高电平区间为 [${start}, ${end}) ms。开始之后或同时的第一次扫描在 ${hit} ms。圆点代表采样时刻。`,image,count};
  }
 };
 tools.adc={
  title:'从 ADC 码反推电压区间',intro:'假设单极性理想 ADC 将 0 到参考电压均分。检查原始码的上下边界和中点。',
  fields:[number('位数 N',12,1,20,true),number('参考电压 (V)',3.3,0.01,100),number('原始码',1250,0,1048575,true)],
  run:([n,v,c])=>{
   const size=2**n;
   if(c>=size)throw Error(`${n} 位的最大码是 ${size-1}。请减小原始码。`);
   const step=v/size,lo=c*step,hi=(c+1)*step;
   return {out:`${fmt(lo,9)} ≤ 电压 ${c===size-1?'≤':'<'} ${fmt(hi,9)} V`,detail:`一格 = ${v} ÷ ${size} V，约 ${fmt(step*1000,7)} mV。取区间中点估计约 ${fmt((lo+hi)/2,9)} V。仅讨论量程内的理想输入。`,lo,hi};
  }
 };
 tools.pwm={
  title:'方波脉宽与平均电压',intro:'低电平取 0 V。固定占空比，改变频率，看看哪些读数会变。该模型不计上升沿、压降或负载。',
  fields:[number('高电平 (V)',3.3,0.1,24),number('占空比 (%)',30,0,100),number('频率 (Hz)',200,1,100000)],
  run:([v,d,f])=>{
   const period=1000/f,width=period*d/100,avg=v*d/100;
   const wave=[0,1,2].map(i=>{
    const x=22+i*116;
    return `M${x} 83 V24 H${x+116*d/100} V83 H${x+116}`;
   }).join(' ');
   const a=83-59*d/100;
   const out=`平均 ${fmt(avg)} V，每周期高电平 ${fmt(width,8)} ms`;
   const image=plot('三个周期的方波。'+out,`<path d="${d===0?'M22 83H370':d===100?'M22 24H370':wave}" fill="none" stroke="#93caff" stroke-width="2.5"/>
    <path stroke="#bbf653" stroke-width="2" stroke-dasharray="6 4" d="M22 ${a}H370"/><text x="22" y="106">0 ms</text><text x="370" y="106" text-anchor="end">${fmt(3*period)} ms</text>`);
   return {out,detail:`周期 = 1000 ÷ ${f} ≈ ${fmt(period,7)} ms。蓝线表示瞬时电压，绿色虚线表示平均值。图中始终显示三个周期，注意横轴时长。`,avg,width,image};
  }
 };
 tools.reach={
  title:'两段杆能否够到目标',intro:'两根杆、目标距离须用同一长度单位。暂不限制转角和姿态，只判断末端位置的几何可达性。',
  fields:[number('第一杆长',120,0.1,10000),number('第二杆长',90,0.1,10000),number('目标距离',55,0,20000)],
  run:([a,b,r])=>{
   const lo=Math.abs(a-b),hi=a+b;
   const code=r<lo-1e-9?'inner':r>hi+1e-9?'outer':Math.abs(r-lo)<1e-9||Math.abs(r-hi)<1e-9?'edge':'inside';
   const out=({inner:'目标在内圈中，太近',outer:'超过伸直距离，太远',edge:'目标正好在边界上',inside:'几何上可到达，通常有两支解'})[code];
   const pos=x=>20+352*x/Math.max(r,hi);
   const note=r===0&&a===b?'两杆等长，折回基座时肩角不唯一。':'实际实验还要检查肘角限位。';
   const image=plot('可达半径示意。'+out,`<path stroke="#47515e" stroke-width="4" d="M20 56H372"/><path stroke="#a4dd53" stroke-width="12" d="M${pos(lo)} 56H${pos(hi)}"/>
     ${pin(pos(r),56,'#ffe1ba')}<text x="20" y="26">可达区间 ${fmt(lo)} – ${fmt(hi)}</text><text x="20" y="96">目标 ${fmt(r)}</text>`);
   return {out,detail:`最小距离 |${a} − ${b}| = ${fmt(lo)}，最大距离 ${a} + ${b} = ${fmt(hi)}。${note}`,image,code};
  }
 };
 tools.speed={
  title:'轨迹片段速度核对',intro:'输入两帧之间的位置差和时间差，算出末端平均速度的大小。假定同一坐标系，时间从早到晚。',
  fields:[number('横向 Δx (mm)',6,-10000,10000),number('纵向 Δy (mm)',8,-10000,10000),number('时差 (ms)',100,0.01,60000),number('上限 (mm/s)',120,0.01,100000)],
  run:([x,y,ms,limit])=>{
   const distance=Math.hypot(x,y),speed=1000*distance/ms;
   const exceeds=speed-limit>1e-9;
   return {out:`${fmt(speed)} mm/s · ${exceeds?'已超过上限':'这段均值未超限'}`,detail:`${fmt(distance)} mm ÷ ${fmt(ms/1000,8)} s。${exceeds?'即使只看端点，已经能发现异常。':'段内可能存在速度峰值，不能据此保证全程合格。'}`,speed,exceeds};
  }
 };
 tools.scale={
  title:'报文字节的物理量',intro:'输入一字节十六进制数。按无符号解释，再乘系数并加偏移。系数和偏移须来自对应版本的信号表。',
  fields:[hex('原始值 (hex)','0x5A'),number('系数',0.5,-10000,10000),number('偏移',-40,-10000,10000)],
  run:([v,a,b])=>({out:`换算结果 ${fmt(v*a+b)}`,detail:`二进制 ${bits(v,8)} → 十进制 ${v}。${v} × ${a} + (${b}) = ${fmt(v*a+b)}，单位沿用信号表。`,value:v*a+b})
 };
 tools.order={
  title:'同一对字节，两种解释',intro:'按接收顺序输入两个十六进制字节。以下示例只比较字节对齐的 16 位无符号整数，不含符号扩展、缩放或偏移。',
  fields:[hex('先收到 (hex)','04'),hex('后收到 (hex)','02')],
  run:([a,b])=>({out:`大端 ${256*a+b} · 小端 ${256*b+a}`,detail:`大端把第一个字节放在高位，${a} × 256 + ${b}。小端把第二个字节放在高位，${b} × 256 + ${a}。按信号定义选择。`,big:256*a+b,little:256*b+a})
 };
 tools.vote={
  title:'谁赢得标识符仲裁',intro:'只比较两个同时发送的标准 CAN 数据帧。ID 为 11 位，按十六进制输入。位号从高位 10 递减到 0。',
  fields:[hex('标识符 A','0x132',2047),hex('标识符 B','0x126',2047)],
  run:([a,b])=>{
   const x=bits(a,11),y=bits(b,11),i=Array.from(x).findIndex((v,j)=>v!==y[j]);
   const out=i<0?'标识符相同，无法靠这 11 位分出先后':`${a<b?'A':'B'} 获得优先权 · 首个差异在第 ${10-i} 位`;
   const image=plot('按位比较。'+out,[x,y].map((v,n)=>`<text x="16" y="${44+43*n}">${n?'B':'A'}</text>`+Array.from(v,(bit,j)=>`<rect width="26" height="30" rx="5" fill="${j===i?'#526c2c':'#26303b'}" x="${41+31*j}" y="${23+43*n}"/><text x="${54+31*j}" text-anchor="middle" y="${44+43*n}">${bit}</text>`).join('')).join(''));
   return {out,image,detail:`A 为 ${x}，B 为 ${y}。${i<0?'相同 ID 不意味着后续数据也相同。':'在第一个差异处，发送 1 却读到显性 0 的节点退出仲裁。图中给出两份待发 ID，退出后不再发送剩余位。'}`,bit:i<0?null:10-i};
  }
 };
 tools.matrix={
  title:'少数故障与分类指标',intro:'以故障为正类。请先在纸上填出混淆矩阵，再比较全判正常和发现部分故障时的结果。',
  fields:[number('记录总数',200,1,1000000,true),number('实际故障',8,0,1000000,true),number('故障被检出',0,0,1000000,true),number('误报',0,0,1000000,true)],
  run:([n,bad,tp,fp])=>{
   if(bad>n||tp>bad||fp>n-bad)throw Error('实际故障不能比总数多。检出数不能超过故障数，误报数不能超过正常数。');
   const tn=n-bad-fp,fn=bad-tp;
   const pct=(x,y)=>y===0?'未定义':fmt(100*x/y,2)+'%';
   const out=`准确率 ${pct(tp+tn,n)} · 召回率 ${pct(tp,bad)} · 精确率 ${pct(tp,tp+fp)}`;
   return {out,detail:`正确放行 ${tn}，误报 ${fp}，漏检 ${fn}，检出 ${tp}。准确率看全部记录，召回率看实际故障，精确率只看发出的告警。分母为 0 时显示未定义。`,tp,tn,fp,fn};
  }
 };
 const index={
  'pulse-phase':'pulse','adc-volts':'adc','adc-codes':'adc','pwm-average':'pwm','pwm-flicker':'pwm',
  'arm-inner':'reach','arm-directions':'reach','arm-speed':'speed','can-scale':'scale','can-endian':'order',
  'can-format':'vote','can-dominant':'vote','rare-events':'matrix'
 };
 function evaluate(id,values){
  const tool=tools[id];
  if(!Object.hasOwn(tools,id)||!Array.isArray(values)||values.length!==tool.fields.length)throw Error('输入项不完整。');
  const nums=tool.fields.map((f,i)=>{
   const v=String(values[i]).trim();
   if(f.hex){
    const clean=v.replace(/^0x/i,'');
    if(!/^[\da-f]{1,3}$/i.test(clean)||parseInt(clean,16)>f.max)throw Error(`${f.name} 请填写 0 至 0x${f.max.toString(16).toUpperCase()} 的十六进制数。`);
    return parseInt(clean,16);
   }
   const x=Number(v);
   if(!/^-?(?:\d+(?:\.\d*)?|\.\d+)$/.test(v)||!Number.isFinite(x)||x<f.min||x>f.max||f.whole&&!Number.isInteger(x))
    throw Error(`${f.name} 请输入 ${f.min} 至 ${f.max} 的${f.whole?'整数':'十进制数'}。`);
   return x;
  });
  return tool.run(nums);
 }
 function card(slug){
  const t=tools[index[slug]];if(!t)return '';
  return `<form class="gl-tool panel" novalidate autocomplete="off" aria-label="${t.title}"><h2>改参数试算 · ${t.title}</h2><p>${t.intro}</p>
   <div class="gl-inputs">${t.fields.map(f=>`<label>${f.name}<input ${f.hex?'type="text" spellcheck="false" maxlength="5"':`type="number" min="${f.min}" max="${f.max}" step="${f.whole?'1':'any'}"`} value="${f.value}" required></label>`).join('')}</div>
   <div class="actions"><button class="btn primary sm" type="submit">核对计算</button><button type="button" class="link" data-gl-reset>恢复示例</button></div>
   <div class="gl-result" role="status" aria-live="polite" aria-atomic="true">先预测，再核对。试算不计入成绩。</div></form>`;
 }
 function attach(slug){
  if(!index[slug]||typeof document==='undefined')return;
  const form=document.querySelector('.gl-tool');if(!form)return;
  const fields=[...form.querySelectorAll('input')],id=index[slug],t=tools[id];
  const result=form.querySelector('.gl-result');
  let previous=null;
  const clear=message=>{result.classList.remove('gl-invalid');result.textContent=message};
  form.oninput=()=>clear('输入已变动，请重新核对。');
  form.querySelector('[data-gl-reset]').onclick=()=>{
   fields.forEach((el,i)=>el.value=t.fields[i].value);previous=null;
   clear('已恢复示例。先预测，再核对。');fields[0].focus();
  };
  form.onsubmit=e=>{
   e.preventDefault();
   const values=fields.map(el=>el.value);
   try{
    const r=evaluate(id,values);
    const compare=previous&&values.some((v,i)=>v!==previous.values[i]);
    result.classList.remove('gl-invalid');
    result.innerHTML=`<strong>${escapeText(r.out)}</strong>${r.image||''}<p>${escapeText(r.detail)}</p>`+
     (compare?`<small>上次结果　${escapeText(previous.out)}<br>${escapeText(previous.values.map((v,i)=>t.fields[i].name+' '+v).join(' · '))}</small>`:'');
    previous={values,out:r.out};
   }catch(err){result.classList.add('gl-invalid');result.textContent=err.message}
  };
 }
 // Parse only narrowly specified textbook problems. The assistant never
 // guesses missing units, signedness or a nonstandard arbitration format.
 function example(slug,question){
  const q=String(question||'').normalize('NFKC').toLowerCase().replace(/−/g,'-');
  if((!index[slug]&&!/^pwm-/.test(slug))||/试题|作业|考试|不.{0,2}答案|只.{0,2}提示|不要|不剧透|不直接|有符号|补码|实际设备|真机/.test(q))return;
  const id=index[slug]||'pwm',params=q.match(/0x[\da-f]+|-?\d+(?:\.\d+)?/g)||[];
  const scenario=(values,model)=>{
   try{return {id,values,model,r:evaluate(id,values)}}catch{return undefined}
  };
  if(id==='pwm'&&params.length===2&&!/低有效|反相|负脉冲|低电平时间|平均电压|负极性|倒相/.test(q)){
   const freq=q.match(/(\d+(?:\.\d+)?)\s*(khz|千赫兹?|hz|赫兹?)(?![a-z])/);
   const duty=q.match(/(\d+(?:\.\d+)?)\s*%/);
   if(!freq||!duty||params.some(v=>v.startsWith('-'))||!/占空|脉宽|高电平/.test(q))return;
   const hz=Number(freq[1])*(/^(k|千)/.test(freq[2])?1000:1),d=Number(duty[1]);
   if(!Number.isFinite(hz)||hz<1||hz>100000||d>100||d>0&&d<0.001)return;
   const ms=1000/hz*d/100;
   return {id,values:[hz,d],given:'频率 = '+fmt(hz,6)+' Hz · 占空比 = '+d+'%',model:'按高电平所占的时间比例定义占空比。先把频率统一成 Hz，用 1000 除以频率得到毫秒数，再乘占空比的小数值。',r:{
    out:'每周期的高电平时间约为 '+fmt(ms,10)+' ms（'+fmt(1000*ms,7)+' μs）',
    detail:'周期约为 '+fmt(1000/hz,8)+' ms。用高电平时间除以周期，再检查是否得到 '+d+'%。'
   }};
  }
  if(id==='adc'&&params.length===3&&!/差分|双极|交流|负压|正负|±|基准偏移/.test(q)){
   const n=q.match(/(\d+)\s*(?:位|bit)/),v=q.match(/(\d+(?:\.\d+)?)\s*(?:v(?![a-z])|伏)/);
   if(!n||!v||!/参考|基准|vref|量程/.test(q))return;
   const rest=q.replace(n[0],' ').replace(v[0],' ').match(/-?\d+(?:\.\d+)?/g);
   if(!rest||rest.length!==1)return;
   return scenario([n[1],v[1],rest[0]],'暂按理想单极性 ADC，从 0 V 到参考电压均分为 2ᴺ 格。先算每格有多宽。');
  }
  if(id==='vote'&&params.length===2&&params.every(v=>/^0x[\da-f]{1,3}$/.test(v))&&
    /标准|数据帧|仲裁/.test(q)&&!/扩展|远程|can fd/.test(q)){
   return scenario(params,'假设同时开始发送两个标准数据帧，按 11 位 ID 从高位往低位找第一次不同。');
  }
  if(id==='scale'&&params.length===3){
   const raw=q.match(/0x[\da-f]{1,2}(?![\da-f])/);
   const a=q.match(/(?:系数|比例因子|比例|factor|scale)\s*(?:为|是|等于|=|:)?\s*(-?\d+(?:\.\d+)?)/);
   const b=q.match(/(?:偏移量?|偏置|offset)\s*(?:为|是|等于|=|:)?\s*(-?\d+(?:\.\d+)?)/);
   if(raw&&a&&b)return scenario([raw[0],a[1],b[1]],'假设原始量为单字节无符号整数。先换算十进制，再乘系数并加偏移。');
  }
  if(id==='reach'&&params.length===3&&!/角度|限位|度数|坐标|°|[−-]/.test(q)){
   const pair=q.match(/(?:杆长|臂长|杆长度|杆.{0,4}长|连杆)\s*(?:分别)?(?:是|为)?\s*(\d+(?:\.\d+)?)\s*(毫米|厘米|mm|cm|米|m)?\s*(?:、|和|与|,|及)\s*(\d+(?:\.\d+)?)\s*(毫米|厘米|mm|cm|米|m)/);
   const radius=q.match(/(?:距(?:离)?|目标|半径|离基座|离底座)[^\d]{0,9}(\d+(?:\.\d+)?)\s*(毫米|厘米|mm|cm|米|m)/);
   if(!pair||!radius||pair[2]&&pair[2]!==pair[4]||pair[4]!==radius[2])return;
   return scenario([pair[1],pair[3],radius[1]],'假设长度单位都是 '+pair[4]+'，只检查平面几何可达性。先写出两杆长度差的绝对值与长度之和。');
  }
 }
 function prompt(slug,question){
  const calc=example(slug,question);if(!calc)return '';
  const {id,values,model,r}=calc;
  const given=calc.given||tools[id].fields.map((f,i)=>`${f.name} = ${values[i]}`).join(' · ');
  return `<section class="gl-hint"><b>用你的数字核对</b><p>${escapeText(model)}</p><small>${escapeText(given)}</small>
   <details><summary>我算好了，核对结果</summary><strong>${escapeText(r.out)}</strong>${r.image||''}<p>${escapeText(r.detail)}</p></details></section>`;
 }
 return {tools,index,evaluate,card,attach,example,prompt};
})();
