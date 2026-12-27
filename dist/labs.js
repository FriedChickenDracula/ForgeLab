
'use strict';
function previewArt(id){
 const art={
  embedded:'<path d="M0 72h12V27h26v45h22V27h26v45h22V27h26v45h16"/><path opacity=".45" d="M2 53h146" stroke-dasharray="3 6"/>',
  industrial:'<path opacity=".5" d="M0 33h150M0 61h150" stroke-dasharray="4 4"/><path d="M0 70 15 51 25 58 40 37 51 40 65 20 80 39 96 29 106 48 119 61 133 58 149 72"/><circle cx="65" cy="20" r="5"/>',
  robot:'<path d="M63 88h64M93 86l18-46-38-19-32 25M26 45l1 13 13 6M45 50l4 10-6 10"/><g fill="#181a1d"><circle cx="110" cy="40" r="9"/><circle cx="72" cy="21" r="6"/><circle cx="40" cy="45" r="6"/><circle cx="93" cy="83" r="8"/></g><path d="M15 44Q26 2 70 4" opacity=".6" stroke-dasharray="4 6"/>',
  iot:'<path d="M19 50h112M22 24l53 26 52-26M22 76l53-26 52 26"/><g fill="#181a1d">'+[[22,24],[22,50],[22,76],[128,24],[128,50],[128,76],[75,50]].map(([x,y])=>`<circle cx="${x}" cy="${y}" r="${x===75?14:6}"/>`).join('')+'</g><circle cx="75" cy="50" r="4" fill="currentColor"/>'
 };
 return `<svg viewBox="0 0 150 100" aria-hidden="true" fill="none" stroke="currentColor" stroke-linecap="round" stroke-linejoin="round" stroke-width="2.8">${art[id]}</svg>`;
}
function renderBench(el,goal,operate,view,tip,previous){
 el.innerHTML=`<div class="bench"><section class="panel display-panel">${view}</section><section class="panel control-panel"><h2>${icon('aim',21)}实验任务</h2><p class="task">${goal}</p>${operate}
 <div class="actions"><button class="btn primary" id="verify">${icon('check')}验证结果</button><button class="btn secondary" id="resetLab">${icon('reset')}重置</button></div><div id="outcome" role="status"></div>
 <details><summary>需要提示？</summary><p>${tip}</p></details>
 ${previous?`<details><summary>上次通过记录</summary><p>${escapeText(previous)}</p></details>`:''}</section></div>`;
}
function rangeControl(name,title,value,min,max,step,unit){
 return `<div class="parameter"><span><label for="${name}">${title}</label><output id="${name}Out" for="${name}">${value} ${unit}</output></span><input type="range" id="${name}" value="${value}" min="${min}" max="${max}" step="${step}"></div>`;
}
function readout(label,value,id){
 return `<div><small>${label}</small><strong id="${id}">${value}</strong></div>`;
}
function labConfigPass(id,d){
 if(!d)return false;
 if(id==='embedded')return d.f===500&&d.d===35;
 if(id==='industrial')return !d.series&&d.hi===80&&d.lo===75;
 if(id==='iot')return d.filter===mqttLabFilter;
 if(id==='robot')return d.hits?.length===2;
 return false;
}
function labHistorical(id){return !!state.labs?.[id]&&!labConfigPass(id,state.drafts?.[id])}
function labBadge(id){
 if(!state.labs?.[id])return '';
 if(labHistorical(id))return '<span class="tag">历史已通过 · 当前待验收</span>';
 return label(id==='robot'?'两处目标已完成':'已完成');
}
function resultBox(pass,text,save){
 $('#outcome').innerHTML=`<div class="${pass?'good':'retry'}"><b>${pass?'挑战完成':'再调一调'}</b><p>${escapeText(text)}</p></div>`;
 if(pass)save(text);
}
function graphFrame(title,legend,body){
 return `<div class="instrument-top"><h3>${title}</h3><span>${legend}</span></div><div class="instrument">${body}</div>`;
}
function embeddedLab(el,save,previous,draft={}){
 renderBench(el,'把 PWM 周期调到 2 ms，让每个周期的高电平持续 0.7 ms。观察指示灯和平均电压怎样变化。',
 rangeControl('freq','频率',200,10,1000,10,'Hz')+rangeControl('duty','占空比',60,0,100,1,'%'),
 graphFrame('PWM 示波器','<button id="zoomWave" class="link">切换到三周期</button>','<div id="pwmplot"></div>')+
 `<div class="readouts">${readout('周期','—','period')}${readout('高电平时间','—','high')}${readout('平均电压','—','voltage')}</div>
 <div class="ledView"><div id="ledLight"></div><div><h3 id="ledValue"></h3><p>以平均占空比示意亮度，屏幕不模拟实际闪烁和人眼感知。</p></div></div><div class="study-nav"><button class="btn secondary sm" id="pinWave">锁定当前读数</button><button class="btn secondary sm" id="waveCSV">导出 CSV</button></div><div id="compare"></div>`,
 '频率的单位是 Hz。用 1000 除以频率可得到毫秒表示的周期，高电平时间等于周期乘以占空比。',previous);
 const f=$('#freq'),d=$('#duty');
 let scale=draft.scale||false,ref=draft.ref||null;
 f.value=draft.f??200;d.value=draft.d??60;
 function update(){
  $('#outcome').innerHTML='';
  const freq=+f.value,duty=+d.value/100,T=1000/freq,span=scale?3*T:10,cycle=T*540/span;
  $('#zoomWave').textContent=scale?'切换到 10 ms':'切换到三周期';
  const read=(fr,dc)=>[fr,dc,+(1000/fr).toFixed(3),+(10*dc/fr).toFixed(3),+(3.3*dc/100).toFixed(3)];
  const current=read(freq,+d.value),base=ref?read(...ref):null;
  $('#compare').innerHTML=ref?`<div class="compare-lab"><p>已锁定 ${ref[0]} Hz · ${ref[1]}% · ${base[4]} V</p><p>高电平时间变化 ${(current[3]-base[3]).toFixed(3)} ms，平均电压变化 ${(current[4]-base[4]).toFixed(3)} V。</p></div>`:'';
  $('#pinWave').textContent=ref?'取消对照':'锁定当前读数';
  $('#waveCSV').onclick=()=>csvFile('PWM_读数对照.csv',['状态','频率_Hz','占空比_pct','周期_ms','高电平_ms','平均电压_V'],[...(ref?[['锁定',...base]]:[]),['当前',...current]]);
  takeLabDraft('embedded',{f:freq,d:+d.value,scale,ref});
  $('#freqOut').textContent=freq+' Hz';$('#dutyOut').textContent=d.value+' %';
  $('#period').textContent=T.toFixed(2)+' ms';$('#high').textContent=(T*duty).toFixed(2)+' ms';
  $('#voltage').textContent=(3.3*duty).toFixed(3)+' V';$('#ledValue').textContent='LED · '+d.value+'% 占空比';
  $('#ledLight').style.setProperty('--intensity',duty);
  let path='M50 '+(duty>0?40:204);
  if(!duty||duty===1)path+='H590';
  else for(let i=0;i<Math.ceil(span/T);i++){
   const x=50+cycle*i,mid=x+cycle*duty,end=x+cycle;
   path+=` H${Math.min(590,mid)}`;
   if(mid<590)path+=` V204 H${Math.min(590,end)}`;if(end<589.999)path+=' V40';
  }
  $('#pwmplot').innerHTML=`<svg class="plot" viewBox="0 0 616 256" role="img" aria-label="3.3 伏 PWM 方波，频率 ${freq} 赫兹，占空比 ${d.value}%">
  <g stroke="#30383b">${Array.from({length:11},(_,i)=>`<path d="M${50+i*54} 22V212"/>`).join('')}${[40,81,122,163,204].map(y=>`<path d="M50 ${y}H590"/>`).join('')}</g>
  <g fill="#a6afb6" font-size="15"><text x="8" y="45">3.3V</text><text x="18" y="208">0V</text>${[0,2,4,6,8,10].map(i=>`<text x="${50+i*54}" y="239" text-anchor="middle">${+(i*span/10).toFixed(2)}${i===10?' ms':''}</text>`).join('')}</g>
  <path d="${path}V204H50Z" fill="#bafb5112"/><path d="M50 ${204-duty*164}H590" stroke="#83adff" stroke-width="1.8" stroke-dasharray="5 6"/>
  <path d="${path}" stroke="#bcf751" fill="none" stroke-width="3" stroke-linejoin="round"/></svg>
  <div class="plot-key"><span>输出电平</span><span>平均电压</span></div>`;
 }
 $('#zoomWave').onclick=()=>{scale=!scale;update()};
 $('#pinWave').onclick=()=>{ref=ref?null:[+f.value,+d.value];update()};
 f.oninput=d.oninput=update;
 $('#resetLab').onclick=()=>{f.value=200;d.value=60;ref=null;scale=false;update()};
 $('#verify').onclick=()=>{const pass=labConfigPass('embedded',{f:+f.value,d:+d.value});resultBox(pass,pass?'500 Hz、35% 占空比。每 2 ms 导通 0.7 ms，平均电压为 1.155 V。':+f.value!==500?'当前周期为 '+(1000/f.value).toFixed(2)+' ms。先把周期调到 2 ms，再观察高电平时间。':'周期已正确。再算一下 0.7 ms 占 2 ms 的百分比。',save)};
 update();
}
function alarmModel(data,hi,lo){
 const events=[];let active=false;
 const states=data.map((v,s)=>{
  const prev=active;
  if(!active&&v>=hi)active=true;
  else if(active&&v<=lo)active=false;
  if(prev!==active)events.push({s,v,active});
  return active;
 });
 return {events,states};
}
function industrialSample(){return [72,74,77,79,80,79,81,79,80,83,81,78,76,75,74,78,79,80,79,81,76,75,73]}
function industrialLab(el,save,previous,draft={}){
 const sample=industrialSample();
 let series=draft.series||sample;
 renderBench(el,'本实验单次达标即切换状态。设触发线为 80 °C，恢复线比触发线低 5 °C，让整段回放只产生两次告警和两次恢复。后续编程项目会增加连续两次命中的条件。',
 rangeControl('trigger','触发温度 ≥',80,77,84,1,'°C')+rangeControl('release','恢复温度 ≤',79,72,79,1,'°C'),
 graphFrame('模拟产线 · 电机温度','采样间隔 1 s','<div id="alarmplot"></div>')+
 `<div class="playcontrols"><button id="replay" class="btn secondary sm">回放</button><input type="range" min="0" max="${series.length-1}" step="1" aria-label="采样时间" value="${series.length-1}" id="timepoint"><output id="timeOut"></output></div>
 <div class="readouts">${readout('当前温度','—','current')}${readout('告警次数','—','fire')}${readout('恢复次数','—','recover')}</div><div class="eventlog"><div class="section-row"><h3>事件日志</h3><button class="link" id="exportAlarms">导出采样 CSV</button></div><div id="events"></div></div><details><summary>自定义温度回放</summary><p>按秒输入 4 至 60 个温度值，范围 70 至 85 °C，支持两位小数。可以直接粘贴单列数据，用逗号、空格或换行分隔。</p><textarea id="temps" aria-label="温度序列" rows="3" maxlength="1200"></textarea><div class="actions"><button id="applyTemps" class="btn secondary sm">载入数据</button><button id="sampleTemps" class="btn secondary sm">恢复任务样本</button></div><p id="tempInfo" role="status"></p></details>`,
 '恢复温度应该低于触发温度。在这两条线之间，系统沿用上一次的告警状态。试着把两条线之间的距离扩大。',previous);
 const hi=$('#trigger'),lo=$('#release'),time=$('#timepoint'),play=$('#replay');
 hi.value=draft.hi??80;lo.max=Math.min(79,+hi.value-1);lo.value=draft.lo??79;time.value=draft.t??(series.length-1);
 $('#temps').value=series.join(', ');
 let t;
 function stop(){
  if(t!=null){clearInterval(t);persist()}
  t=null;play.innerHTML=icon('play',16)+'回放';
 }
 function draw(saveNow=true){
  const H=+hi.value,L=+lo.value,s=+time.value;
  if($('#triggerOut').textContent!==H+' °C')$('#triggerOut').textContent=H+' °C';
  if($('#releaseOut').textContent!==L+' °C')$('#releaseOut').textContent=L+' °C';
  $('#timeOut').textContent=s+' s';
  const {events,states}=alarmModel(series.slice(0,s+1),H,L);
  const X=i=>47+528*i/(series.length-1),Y=v=>232-(v-70)*14;
  takeLabDraft('industrial',{hi:H,lo:L,t:s,series:series===sample?null:series},saveNow);
  $('#verify').textContent=series===sample?'验证结果':'恢复任务样本';
  $('.instrument-top span',el).textContent=series===sample?'任务样本 · 1 s':'自定义 · 1 s';
  $('#exportAlarms').onclick=()=>{
   const all=alarmModel(series,H,L);csvFile('产线温度_完整采样.csv',['时间_s','温度_C','触发_C','恢复_C','状态','事件'],series.map((v,i)=>[i,v,H,L,all.states[i]?'告警':'正常',all.events.filter(e=>e.s===i).map(e=>e.active?'触发':'解除').join('')]))
  };
  const coords=series.map((v,i)=>X(i)+','+Y(v));
  $('#alarmplot').innerHTML=`<svg class="plot" viewBox="0 0 620 270" role="img" aria-label="温度曲线，触发温度 ${H} 度，恢复温度 ${L} 度，当前 ${s} 秒">
  ${[72,75,78,81,84].map(v=>`<path d="M47 ${Y(v)}H578" stroke="#30383b"/><text x="12" y="${Y(v)+5}" fill="#9ea8af" font-size="15">${v}°</text>`).join('')}
  ${Array.from(new Set(Array.from({length:6},(_,i)=>Math.round(i*(series.length-1)/5)))).map(i=>`<path d="M${X(i)} 20V235" stroke="#30383b"/><text x="${X(i)}" y="255" fill="#9ea8af" font-size="15" text-anchor="middle">${i}s</text>`).join('')}
  ${[[H,'#ff9d68'],[L,'#76adff']].map(([v,col])=>`<path d="M47 ${Y(v)}H578" stroke="${col}" stroke-width="2" stroke-dasharray="${v===H?'9 5':'3 4'}"/><text x="588" y="${Y(v)+5}" fill="${col}" font-size="15">${v}</text>`).join('')}
  ${states.map((on,i)=>on?`<rect x="${X(i)}" y="21" height="210" width="${i<s?528/(series.length-1):1}" fill="#ff895216"/>`:'').join('')}
  <polyline points="${coords.join(' ')}" fill="none" stroke="#68767c" stroke-width="2.5"/>
  <polyline points="${coords.slice(0,s+1).join(' ')}" fill="none" stroke="#bcf751" stroke-width="2.5"/>
  ${events.map(e=>`<circle cx="${X(e.s)}" cy="${Y(e.v)}" r="5" fill="${e.active?'#ff9d68':'#76adff'}" stroke="#111"/>`).join('')}
  <path d="M${X(s)} 20V232" stroke="#e3e8eb" stroke-dasharray="3 4"/><circle cx="${X(s)}" cy="${Y(series[s])}" r="5" fill="#bcf751" stroke="#fff"/></svg><div class="plot-key"><span>测量值</span><span>恢复线</span><span>触发线</span></div>`;
  $('#current').textContent=series[s]+' °C';$('#fire').textContent=events.filter(e=>e.active).length;$('#recover').textContent=events.filter(e=>!e.active).length;
  $('#events').innerHTML=events.length?events.slice().reverse().map(e=>`<span class="${e.active?'hot':'cold'}">${e.s}s　${e.v} °C　${e.active?'触发':'恢复'}</span>`).join(''):'暂无状态变化';
 }
 hi.oninput=lo.oninput=()=>{lo.max=Math.min(+hi.value-1,79);$('#outcome').innerHTML='';draw()};
 time.oninput=()=>{stop();draw()};
 play.onclick=()=>{if(t){stop();return}if(+time.value>=series.length-1)time.value=0;draw();play.textContent='暂停';t=setInterval(()=>{time.value=Number(time.value)+1;draw(false);if(+time.value>=series.length-1)stop()},370)};
 function changeData(newData){stop();series=newData;time.max=series.length-1;time.value=time.max;$('#temps').value=series.join(', ');$('#outcome').innerHTML='';$('#tempInfo').textContent=series===sample?'已恢复任务样本。':'已载入 '+series.length+' 个采样值。自定义数据用于自由回放。';draw()}
 $('#sampleTemps').onclick=()=>changeData(sample);
 $('#applyTemps').onclick=()=>{const next=parseTemps($('#temps').value);if(!next){$('#tempInfo').textContent='温度序列无效，请检查范围、空值和数量。';return}changeData(next)};
 $('#resetLab').onclick=()=>{changeData(sample);hi.value=80;lo.max=79;lo.value=79;time.value=series.length-1;$('#outcome').innerHTML='';draw()};
 $('#verify').onclick=()=>{if(series!==sample){changeData(sample);return}stop();time.value=series.length-1;draw();const pass=labConfigPass('industrial',{hi:+hi.value,lo:+lo.value});resultBox(pass,pass?'80 °C 触发，75 °C 恢复。两次告警分别发生在第 4、17 秒，恢复发生在第 13、21 秒。':+hi.value!==80?'触发温度应设为 80 °C。':'两条阈值线现在相差 '+(hi.value-lo.value)+' °C，要求相差 5 °C。',save)};
 stop();draw();
 const flush=()=>{if(t!=null)persist()};
 window.addEventListener('pagehide',flush);
 return ()=>{window.removeEventListener('pagehide',flush);stop()};
}
function mqttTextValid(text){
 return typeof text==='string'&&text.length>0&&!/[\u0000\ud800-\udfff]/u.test(text)&&new TextEncoder().encode(text).length<=65535;
}
function mqttTopicValid(topic){return mqttTextValid(topic)&&!/[+#]/.test(topic)}
function mqttValid(filter){
 if(!mqttTextValid(filter))return false;
 const parts=filter.split('/');
 return parts.every((p,i)=>p==='+'||(p==='#'&&i===parts.length-1)||!/[#+]/.test(p));
}
function mqttMatch(filter,topic){
 if(!mqttValid(filter)||!mqttTopicValid(topic))return false;
 const f=filter.split('/'),p=topic.split('/');
 if(topic.startsWith('$')&&(f[0]==='+'||f[0]==='#'))return false;
 for(let i=0;i<f.length;i++){
  if(f[i]==='#')return true;
  if(i>=p.length||(f[i]!=='+'&&f[i]!==p[i]))return false;
 }
 return f.length===p.length;
}
const mqttLabFilter='factory/+/+/temp';
function iotLab(el,save,previous,draft={}){
 const data=[['factory/line1/motor1/temp','62 °C'],['factory/line1/motor1/speed','860 rpm'],['factory/line2/motor2/temp','75 °C'],['factory/line2/motor2/speed','920 rpm'],['factory/line1/motor2/temp','73 °C'],['factory/line2/motor1/status','RUN'],['office/line1/motor1/temp','26 °C'],['factory/line1/motor1/temp/raw','620']];
 const goal=mqttLabFilter;
 renderBench(el,'订阅 factory 下任意产线、任意设备的 temp 消息。只接收四层主题，不接收办公室和下一级的原始数据。',
 `<label class="filter-input">订阅过滤器<input id="filter" type="text" autocomplete="off" spellcheck="false" maxlength="120" value="factory/#"></label><div class="presets"><button data-filter="factory/#">工厂全量</button><button data-filter="factory/line1/+/temp">一号线温度</button><button data-filter="+/+/+/temp">所有温度</button></div><div id="syntax"></div><details><summary>逐层检查一条主题</summary><label class="filter-input">发布主题<input id="traceTopic" maxlength="160" spellcheck="false" autocomplete="off"></label><div id="topicLog"></div></details>`,
 `<div class="instrument-top"><h3>模拟消息代理</h3><span>MQTT · 本地样本</span></div>
 <div class="mqtt-flow">${icon('iot',27)}<span>发布端</span><i></i>${icon('layers',25)}<span>代理</span><i></i>${icon('factory',25)}<span>订阅端</span></div>
 <div class="readouts">${readout('已发布',data.length,'pub')}${readout('接收','—','sub')}${readout('目标命中','—','goal')}</div>
 <div class="messages"><div class="messages-title">主题 / 载荷<button class="link" id="filterMiss">只看误收与漏收</button><span>接收状态</span></div><div id="messages"></div></div>`,
 '固定第一层为 factory，最后一层为 temp。中间两层各需要一个单层通配符 +。# 会连同更深层的消息一起接收。',previous);
 const input=$('#filter'),probe=$('#traceTopic');let only=draft.only||false;
 input.value=draft.filter??'factory/#';probe.value=draft.topic??'factory/line1/motor1/temp/raw';
 function update(){
  const f=input.value;let matched=0,right=0;
  takeLabDraft('iot',{filter:f,topic:probe.value,only});
  $('#filterMiss').textContent=only?'查看全部':'只看误收与漏收';
  const valid=mqttValid(f)&&mqttTopicValid(probe.value);
  $('#topicLog').innerHTML=traceTopic(f,probe.value).map(t=>'<p>'+escapeText(t)+'</p>').join('')+(valid?'<b>'+(mqttMatch(f,probe.value)?'匹配成功':'未匹配')+'</b>':'');
  $('#outcome').innerHTML='';$('#syntax').textContent=mqttValid(f)?'规则有效 · 区分大小写':'规则无效。+ 须独占一层，# 只能独占最后一层。';
  $('#syntax').className=mqttValid(f)?'valid':'invalid';
  $('#messages').innerHTML=data.map(([topic,v])=>{
   const hit=mqttMatch(f,topic),target=mqttMatch(goal,topic);
   matched+=Number(hit);right+=Number(hit&&target);
   if(only&&hit===target)return '';
   return `<div class="msg ${hit===target?'':'off'}"><div><code>${topic}</code><small>${v}${target?'　·　目标':''}</small></div><b>${hit?(target?'接收':'误收'):(target?'漏收':'过滤')}</b></div>`;
  }).join('');
  if(only&&!$('#messages').innerHTML)$('#messages').innerHTML='<p>当前样本无误收或漏收。</p>';
  $('#sub').textContent=matched;$('#goal').textContent=right+' / 3';
 }
 input.oninput=probe.oninput=update;$('#filterMiss').onclick=()=>{only=!only;update()};
 $$('.presets button',el).forEach(b=>b.onclick=()=>{input.value=b.dataset.filter;update();input.focus()});
 $('#resetLab').onclick=()=>{input.value='factory/#';probe.value='factory/line1/motor1/temp/raw';only=false;update()};
 $('#verify').onclick=()=>{const f=input.value,pass=labConfigPass('iot',{filter:f});resultBox(pass,pass?'factory/+/+/temp 精确匹配 3 条温度消息，成功过滤另外 5 条。':!mqttValid(f)?'先检查过滤器中的通配符语法。':f.includes('#')?'试试只匹配一层的通配符。多层通配符可能让原始数据混进来。':'检查漏收和误收的行。需要同时覆盖任意产线和设备，并排除非工厂主题。',save)};
 input.onkeydown=e=>{if(e.key==='Enter')$('#verify').click()};update();
}

