'use strict';
// Interactive warm-ups are independent of graded full labs.
function firstLabCases(){
 const keys=['industrial','embedded','robot','iot'];
 const heat=[74,79,81,79,82,78,77,76,75];
 const messages=['bay/A/temp','bay/A/temp/raw','bay/B/temp','bay/B/rpm','bay/temp','yard/A/temp'];
 const targetMessages=[true,false,true,false,false,false];
 const rules=['bay/+/temp/#','bay/A/temp','bay/+/temp','bay/#','+/+/temp'];
 const signs=n=>String(n).replace('-','−');
 const position=(shoulder,elbow)=>{
    const angle=deg=>deg*Math.PI/180;
    const x1=120*Math.cos(angle(shoulder)),y1=120*Math.sin(angle(shoulder));
    const x=x1+90*Math.cos(angle(shoulder+elbow)),y=y1+90*Math.sin(angle(shoulder+elbow));
    return {x,y,x1,y1,angle:shoulder+elbow};
 };
 const pose=t=>`(${signs(+t.x.toFixed(1))}, ${signs(+t.y.toFixed(1))}) mm`;
 const rise=(limit,initial=10,orders=[70,70,70,70])=>{
    const values=[initial];
    for(const req of orders) {
      const last=values.at(-1),delta=Math.max(-limit,Math.min(limit,req-last));
      values.push(last+delta);
    }
    return values;
 };
 const cases={};
 cases.industrial={
short:'电机告警',label:'工业软件',name:'电机过热，要发几次通知？',lesson:2,
    scene:'电机每秒上报一次温度。生产线希望一次连续过热只通知值班员一次。',
    concept:'从正常变成告警才算一次新报警。温度回落后，要等到明确恢复，下一次过热才会再次通知。',
    proposal:'从正常开始。达到 80 °C 就报警，降到 79 °C 或更低就恢复。',
    observe:'按这条规则回放温度记录，值班员会收到几次新报警？',
    choices:['1 次','2 次','3 次'],right:1,
    hint:'依次看 81、79、82 °C。先判断中间的读数是否让告警恢复。',
    explain:'第 2 秒达到 81 °C，触发第一次。第 3 秒降到 79 °C 就恢复，第 4 秒又达到 82 °C，触发第二次。',
    spec:'保持触发温度 80 °C。降到 77 °C 时告警应保持，到 76 °C 时应立即恢复。整段只通知一次。',
    tip:'恢复条件用 ≤。观察第 6 秒和第 7 秒，哪一次应当恢复？',
    param:'恢复温度',unit:' °C',range:[72,79,1],initial:79,
    rule:v=>`温度 ≥ 80 °C 时触发，温度 ≤ ${v} °C 时恢复。中间区域沿用上一秒的状态。`,
    test:v=>{
      const m=alarmModel(heat,80,v),tr=m.events.filter(e=>e.active).map(e=>e.s);
      const points=[tr.length===1,m.states[6],!m.states[7]];
      return {pass:points.every(Boolean),score:points.filter(Boolean).length+'/3',tr,values:m.states,
        feedback:!points[0]?`第 ${tr.join('、')} 秒都触发了通知。恢复温度离触发温度太近。`:!points[1]?'降到 77 °C 之前或当时就恢复了，继续降低恢复温度。':!points[2]?'降到 76 °C 后告警仍保持，恢复温度太低。':'第 2 秒触发，第 7 秒恢复。79 °C 的短暂回落没有让设备重复报警。'};
    },
    transfer:'同样的规则，下一台设备从正常开始。温度按 78、80、77、76、79 °C 变化，最后三次分别是什么状态？',
    options:['告警、正常、正常','正常、正常、正常','告警、告警、正常'],key:0,
    retry:'先从 80 °C 那一步开始记住状态，再依次核对 77 和 76 °C。',
    takeaway:'77 °C 仍处于告警，76 °C 时恢复。最后的 79 °C 不会重新触发。同一温度的判断取决于之前的状态。',
    evidence:'80 °C 触发，76 °C 恢复。样本中的触发次数从 2 减少到 1。',
    ref:'Ignition · 告警死区',url:'https://docs.inductiveautomation.com/docs/8.1/platform/tags/tag-properties/tag-alarm-properties'
 };
 cases.embedded={
short:'台灯突亮',label:'嵌入式',name:'怎样让台灯平稳变亮？',lesson:3,
    scene:'控制器每 20 ms 更新一次台灯亮度指令。PWM 占空比表示一个周期里保持高电平的时间比例。本次从 10% 调到 70%。',
    concept:'相邻两帧的占空比相减，就是这一步的变化量。例如从 10% 变到 30%，增加了 20 个百分点。',
    proposal:'每一帧都直接写入目标占空比 70%。',
    observe:'第一次更新时，输出一下子增加了多少个百分点？',
    choices:['10 个','70 个','60 个'],right:2,
    hint:'先找第一帧输出和初始值，计算它们的差。',
    explain:'从 10% 跳到 70%，一次增加 60 个百分点。后续三帧没有变化。',
    spec:'每次变化最多 15 个百分点，第 4 帧结束时必须达到 70%。快到目标时只走剩余的差值。',
    tip:'把需要改变的总量分到 4 次更新里。步长同时影响平滑度和到达时间。',
    param:'每帧最大变化',unit:' 个百分点',range:[5,60,5],initial:60,
    rule:v=>`每 20 ms 向目标移动最多 ${v} 个百分点，最后一步不超过目标。`,
    test:v=>{
      const values=rise(v),peak=Math.max(...values.slice(1).map((x,i)=>x-values[i]));
      const smooth=peak<=15,fast=values[4]===70;
      return {values,pass:smooth&&fast,score:(Number(smooth)+Number(fast))+'/2',
        feedback:!smooth?`第一帧跳了 ${peak} 个百分点，超过了 15。试着收小每次的变化量。`:!fast?`80 ms 时只到了 ${values[4]}%，再增大一点步长。`:'每帧增加 15 个百分点，80 ms 到达目标。两项要求都满足。'};
    },
    transfer:'沿用通过验收的设置。灯现在是 70%，目标变成 42%。接下来的两帧输出依次是多少？',
    options:['55%、40%','55%、42%','42%、42%'],key:1,
    retry:'向下调光也要限速。如果剩余的差值比步长小，只移动剩余的部分。',
    takeaway:'先下降 15 个百分点到 55%，只剩 13 个百分点，第二帧直接到 42%。向下调光同样不能越过目标。',
    evidence:'最大变化从 60 降到 15 个百分点，4 帧到达 70%，回落到 42% 时无过冲。',
    ref:'Arduino · 渐变调光',url:'https://docs.arduino.cc/built-in-examples/basics/Fade/'
 };
 cases.robot={
short:'夹爪定位',label:'机器人',name:'怎样把夹爪送到指定位置？',lesson:2,
    scene:'桌面机械臂有两根杆，长度分别是 120 和 90 mm。底座在原点，向右是 X 正向，向上是 Y 正向，逆时针角度为正。',
    concept:'肩角从 X 正向量起。肘角从第一根杆的延长方向量起。第二根杆相对地面的方向角是肩角与肘角之和。',
    proposal:'肩角设为 90°，肘角设为 0°，夹爪就会在底座右上方的 (90, 120) mm。',
    observe:'实际执行这组角度，夹爪会到哪里？',
    choices:['(0, 210) mm','(90, 120) mm','(120, 90) mm'],right:0,
    hint:'肘角为 0° 表示两根杆在同一条直线上。先求第一根杆的方向。',
    explain:'两根杆的方向都是 90°，末端沿 Y 正向伸出 120 + 90 = 210 mm。模型把肘角错当成了相对地面的角度。',
    spec:'保持肩角 90°，只调整肘角，让夹爪到达 (90, 120) mm。允许位置误差为 1 mm。',
    tip:'从肘关节 (0, 120) 看向目标，第二杆应该水平向右。如何抵消肩角？',
    param:'肘角',unit:'°',range:[-150,150,15],initial:0,
    rule:v=>`第二杆方向角 = 90° ${v<0?'−':'+'} ${Math.abs(v)}° = ${signs(90+v)}°。`,
    test:v=>{
      const p=position(90,v),distance=Math.hypot(p.x-90,p.y-120);
      return {values:p,pass:distance<=1,score:distance.toFixed(1)+' mm',
        feedback:distance<=1?'第二杆水平指向右侧，夹爪落在目标圆内。':`末端在 ${pose(p)}，偏差 ${distance.toFixed(1)} mm。${v<-90?'让第二杆逆时针回转一点。':'试着减小肘角，朝水平方向靠近。'}`};
    },
    transfer:'保留刚才调好的肘角，把肩角改为 0°。此时夹爪在哪里？',
    options:['(210, 0) mm','(120, 90) mm','(120, −90) mm'],key:2,
    retry:'先让第一杆指向右方，保留第二杆相对第一杆的有符号角度。',
    takeaway:'第一根杆向右 120 mm，第二根杆顺时针转 90°，向下 90 mm。关节之间的相对角度沿用刚才的设置。',
    evidence:'保持肩角 90°，把肘角从 0° 调到 −90°，末端从 (0, 210) 移动到 (90, 120) mm。',
    ref:'Robotic Systems · 连杆运动学',url:'https://motion.cs.illinois.edu/RoboticSystems/Kinematics.html'
 };
 cases.iot={
short:'看板订阅',label:'工业物联网',name:'怎样让看板只收到温度读数？',lesson:2,
    scene:'设备用 MQTT 发布消息。主题按 / 分层，例如 bay/A/temp 表示车间 bay 里设备 A 的温度。',
    concept:'订阅时，+ 匹配恰好一层，末尾的 # 可匹配零层或更多层。订阅规则只能筛选主题，不会检查消息内容。',
    proposal:'订阅 bay/+/temp/#，就能只收到设备的温度读数。',
    observe:'这条规则会收到 bay/A/temp/raw 吗？',
    choices:['不会，最后一层不是 temp','会，末尾的 # 可以覆盖 raw','不会，+ 需要匹配多层'],right:1,
    hint:'把主题按 / 拆开，与规则逐层对齐。最后的 # 能覆盖几层？',
    explain:'+ 匹配 A，temp 与第三层相同，# 匹配 raw。它也可以匹配零层，所以原规则两种数据都会收。',
    spec:'只接收恰好三层的 bay / 任一层 / temp。检查六条消息，应仅收到 A 和 B 两条温度读数。',
    tip:'保留表示设备的一层通配符。订阅规则在哪一层结束，温度主题就应在哪一层结束。',
    param:'订阅规则',choicesOfRule:rules,initial:rules[0],
    rule:v=>`订阅 ${v} 后，每条消息都按层匹配一次。`,
    test:v=>{
      const values=messages.map(m=>mqttMatch(v,m));
      const wrong=messages.filter((m,i)=>values[i]!==targetMessages[i]);
      const i=messages.indexOf(wrong[0]);
      return {values,pass:!wrong.length,score:(6-wrong.length)+'/6',
        feedback:wrong.length?`${values[i]?'误收':'漏收'}了 ${wrong[0]}。${values[i]?'再检查车间前缀与层数。':'检查设备这一层是否限制得太窄。'}`:'六条消息都符合预期。只收到两条温度读数，额外的 raw 层被排除。'};
    },
    transfer:'换一台网关，它发出了 bay//temp。刚通过的订阅规则会匹配吗？',
    options:['会，两条斜杠之间仍有一层','不会，+ 只匹配非空文字','不会，连续斜杠自动合并'],key:0,
    retry:'把 bay//temp 按 / 拆成数组，数一数包括空字符串在内有多少项。这里遵循 MQTT 3.1.1 第 4.7 节。',
    takeaway:'连续的分隔符之间存在长度为零的一层，+ 也能匹配。若业务要求设备名非空，还应在应用层校验。',
    evidence:'去掉末端的多层通配符，bay/+/temp 正确处理六条测试消息。空设备名仍需业务校验。',
    ref:'OASIS · MQTT 3.1.1 § 4.7',url:'https://docs.oasis-open.org/mqtt/mqtt/v3.1.1/os/mqtt-v3.1.1-os.html'
 };
 return {cases,keys,heat,messages,targetMessages,rules,signs,position,pose,rise};
}
function firstLabModel(bank) {
 const {keys,cases}=bank;
 // Keep the minimal evidence. Never restore an old pass flag without checking the inputs.
 function allowed(c,v){
   if(c.choicesOfRule)return c.choicesOfRule.includes(v);
   const [min,max,step]=c.range;
   return Number.isInteger(v)&&v>=min&&v<=max&&(v-min)%step===0;
 }
 const blank=c=>({stage:0,pick:-1,v:c.initial,checked:false,tries:[0,0,0],first:[null,null,null],last:[null,null,null]});
 function clean(id,raw){
   const c=cases[id],d=blank(c);
   if(!raw||typeof raw!=='object')return d;
   const stage=[0,1,2,3].includes(raw.stage)?raw.stage:0;
   const validFirst=(i,x)=>i===1?allowed(c,x):Number.isInteger(x)&&x>=0&&x<3;
   for(let i=0;i<=Math.min(2,stage);i++){
     const n=raw.tries?.[i],f=raw.first?.[i],l=raw.last?.[i];
     if(Number.isInteger(n)&&n>0&&n<=999&&validFirst(i,f)&&validFirst(i,l)&&(n!==1||l===f)){
       if(i<stage&&l!==[c.right,raw.v,c.key][i])return blank(c);
       d.last[i]=l;
       d.tries[i]=n;d.first[i]=f;
     }else if(i<stage)return blank(c);
   }
   if(stage>0&&allowed(c,raw.v))d.v=raw.v;
   if(stage>=2&&(!allowed(c,raw.v)||!c.test(d.v).pass))return blank(c);
   d.stage=stage;
   if(stage===0||stage===2)d.pick=validFirst(0,raw.pick)?raw.pick:-1;
   d.checked=!!(stage<3&&d.tries[stage]&&raw.checked===true&&d.last[stage]===(stage===1?d.v:d.pick));
   return d;
 }
 function restore(raw){
   const result={};
   for(const id of keys)if(raw?.[id]&&typeof raw[id]==='object')result[id]=clean(id,raw[id]);
   return result;
 }
 function result(id,d){
   const c=cases[id];
   if(d.stage===3)return {pass:true,feedback:c.takeaway};
   if(d.stage===1)return c.test(d.v);
   const first=d.stage===0,pass=d.pick===(first?c.right:c.key);
   return {pass,feedback:first?(pass?c.explain:c.hint):(pass?c.takeaway:c.retry)};
 }
 function update(id,raw,action,value){
   const c=cases[id];
   if(action==='reset')return blank(c);
   const d=clean(id,raw);
   const step=d.stage;
   if(step===3)return d;
   if(action==='tune'&&step===1&&allowed(c,value)&&value!==d.v){
     d.v=value;d.checked=false;
   }else if(action==='choose'&&step!==1&&Number.isInteger(value)&&value>=0&&value<3&&d.pick!==value){
     d.pick=value;d.checked=false;
   }else if(action==='check'&&!d.checked&&(step===1||d.pick!==-1)){
     d.checked=true;
     d.last[step]=step===1?d.v:d.pick;
     if(d.tries[step]===0)d.first[step]=d.last[step];
     d.tries[step]=Math.min(999,d.tries[step]+1);
   }else if(action==='next'&&d.checked&&result(id,d).pass){
     d.stage++;d.checked=false;d.pick=-1;
   }
   return d;
 }
 function qualified(id,d){return keys.includes(id)&&clean(id,d).stage===3}
 function report(id,raw){
   if(!qualified(id,raw))return '';
   const d=clean(id,raw),c=cases[id];
   return [`# ${c.name}`,'工栈 · 入门挑战 · 教学模拟',`## 需求\n\n${c.scene}\n\n${c.spec}`,
    `## 审查模拟 AI 建议\n\n${c.proposal}\n\n${c.observe}\n\n首答　${c.choices[d.first[0]]}\n\n核对　${c.explain}`,
    `## 修改与验收\n\n首次提交　${c.param} ${d.first[1]}${c.unit||''}\n\n最终设置　${c.rule(d.v)}\n\n${c.evidence}`,
    `## 换样复测\n\n${c.transfer}\n\n首答　${c.options[d.first[2]]}\n\n复核　${c.takeaway}`,
    `各步提交次数　判断 ${d.tries[0]} 次、调试 ${d.tries[1]} 次、复测 ${d.tries[2]} 次。`,
    `[延伸阅读 · ${c.ref}](${c.url})`].join('\n\n')+'\n';
 }
 return {...bank,clean,restore,result,update,qualified,report};
}
window.FirstLab=firstLabModel(firstLabCases());
// Keep the readouts in the prediction view independent of the expected answer.
function firstLabFigure(id,d){
 const {cases,heat,messages,rise,pose}=window.FirstLab,c=cases[id];
 const shown=d.stage>0||(d.checked&&d.pick===c.right);
 const v=d.stage?d.v:c.initial,out=c.test(v);
 const svg=(body,title,height=236)=>`<svg viewBox="0 0 464 ${height}" role="img" aria-label="${escapeText(title)}">
  <defs><pattern id="warmGrid" width="22" height="22" patternUnits="userSpaceOnUse"><path d="M22 0H0V22" fill="none" stroke="#a1b3cb" stroke-opacity=".09"/></pattern></defs>
  <rect width="100%" height="100%" fill="url(#warmGrid)"/>${body}</svg>`;
 const text=(x,y,str,fill='#cdd4de',anchor='middle')=>`<text x="${x}" y="${y}" fill="${fill}" text-anchor="${anchor}">${str}</text>`;
 const line=(x,y,l,t,stroke='#505760',dash='')=>`<path d="M${x} ${y}L${l} ${t}" fill="none" stroke="${stroke}" stroke-width="1.5"${dash?` stroke-dasharray="${dash}"`:''}/>`;
 const dot=(x,y,r,color)=>`<circle cx="${x}" cy="${y}" r="${r}" fill="${color}" stroke="#14181b" stroke-width="2"/>`;
 const top=(name,val)=>`<div class="wu-meters"><strong>${name}</strong><small>${val}</small></div>`;
 const foot=(a,b)=>`<div class="wu-values"><span>${a}</span><b>${b}</b></div>`;
 if(id==='industrial'){
    const x=i=>36+49*i,y=temp=>161-(temp-72)*11;
    const axis=d.stage?line(24,y(v),447,y(v),'#b2a3fa','5 4'):'';
    const curve=`M${heat.map((h,i)=>`${x(i)} ${y(h)}`).join(' L')}`;
    const graph=svg(`
      ${line(24,167,447,167)}
      ${line(24,y(80),447,y(80),'#fcb381','5 4')}${axis}
      <path d="${curve}V167H36Z" fill="var(--tone)" opacity=".06"/>
      <path d="${curve}" stroke="var(--tone)" stroke-width="3" stroke-linecap="round" stroke-linejoin="round" fill="none"/>
      ${heat.map((h,i)=>`${dot(x(i),y(h),5.5,'var(--tone)')}${text(x(i),y(h)-12,h,'#ecf1ff')}${text(x(i),189,i+'s','#a4b2c4')}
       ${shown?`<rect x="${x(i)-21}" y="198" width="42" height="28" rx="5" fill="${out.values[i]?'#f8aa6f':'#a3b4c9'}" fill-opacity="${out.values[i]?'.2':'.07'}"/>${text(x(i),218,out.values[i]?'报警':'正常',out.values[i]?'#ffb982':'#a3b4c9')}`:''}`).join('')}`,
       `从 0 秒起的摄氏度读数 ${heat.join('，')}${shown?'。每秒状态 '+out.values.map(v=>v?'报警':'正常').join('，'):''}`,shown?238:205);
    return top('电机温度 · °C','每秒采样 1 次')+graph+foot('触发线 80 °C',shown?`恢复线 ${v} °C · 通知 ${out.tr.length} 次`:'观察 9 个采样点');
 }
 if(id==='embedded'){
    const values=out.values,base=rise(c.initial),x=i=>52+i*90,y=n=>184-n*2;
    return top('占空比 · %','每帧 20 ms')+svg(`
      ${line(24,184,440,184)}
      ${d.stage?`<path d="M${base.map((value,i)=>`${x(i)} ${y(value)}`).join(' L')}" fill="none" stroke="#aab6c5" stroke-width="2" stroke-dasharray="4 5"/>`:''}
      ${values.map((n,i)=>`<rect x="${x(i)-22}" y="${y(n)}" width="44" height="${n*2}" rx="4" fill="var(--tone)" fill-opacity="${.2+n*.009}"/>
         ${text(x(i),y(n)-10,n+'%','#eef7dc')}${text(x(i),213,i*20+' ms','#b4beca')}`).join('')}`,
     `输出占空比 ${values.join('%，')}%`)+foot(d.stage?'虚线 · 原建议':'初始占空比 10%',`第 4 帧 · ${values[4]}%`);
 }
 if(id==='robot'){
    const p=out.values,ox=218,oy=238,ex=ox+p.x1,ey=oy-p.y1,tx=ox+p.x,ty=oy-p.y;
    const rod=(x,y,a,b,stroke)=>`<path d="M${x} ${y}L${a} ${b}" fill="none" stroke="${stroke}" stroke-width="19" stroke-linecap="round"/><path d="M${x} ${y}L${a} ${b}" fill="none" stroke="#16191c" opacity=".32" stroke-width="5" stroke-linecap="round"/>`;
    return top('机械臂 · 俯视图','单位 mm')+svg(`
       ${line(36,oy,430,oy)}${line(ox,9,ox,255)}${text(435,oy-8,'X')}${text(ox-19,19,'Y')}${text(ox-20,oy+22,'0')}
       <circle cx="${ex}" cy="${ey}" r="90" fill="none" stroke="#66727b" stroke-width="1.3" stroke-dasharray="5 5"/>
       ${rod(ox,oy,ex,ey,'#9fabbd')}${rod(ex,ey,tx,ty,'var(--tone)')}
       ${dot(ox,oy,13,'#b2bccb')}${dot(ex,ey,12,'#b2bccb')}${dot(ex,ey,5,'#1b1f24')}${dot(tx,ty,8,'#f9fafb')}
       <circle cx="308" cy="118" r="16" stroke="#bcf751" stroke-width="2" fill="#bcf75118"/>${line(300,118,316,118,'#bcf751')}${line(308,110,308,126,'#bcf751')}
       ${text(335,104,'目标','#bcf751','start')}${text(335,129,'(90, 120)','#d6edaf','start')}${text(25,217,'肩角 90°','#ccd7e5','start')}${text(25,241,'肘角 '+v+'°','var(--tone)','start')}`,
       `肩角 90°，肘角 ${v}°。${shown?`末端在 ${pose(p)}`:'第一杆 120 mm，第二杆 90 mm。'}`,270)+foot('绿色十字 · 目标',shown?`末端 ${pose(p)}`:'判断末端位置');
 }
 return top('接收窗口','6 条主题')+`<div class="wu-messages">${messages.map((s,i)=>`<div><code>${s}</code><span class="${shown&&out.values[i]?'wu-in':''}">${shown?out.values[i]?'收到':'忽略':'待判断'}</span></div>`).join('')}</div>`+foot('当前订阅',v);
}
function firstLabControls(c,d){
 if(d.stage!==1){
   return `<div class="wu-choices" role="group" aria-labelledby="wu-question">${(d.stage===0?c.choices:c.options).map((label,i)=>`
     <button type="button" data-predict="${i}" aria-pressed="${d.pick===i}"><span aria-hidden="true">${'ABC'[i]}</span>${label}</button>`).join('')}</div>`;
 }
 if(c.choicesOfRule){
   return `<div class="wu-rules" role="group" aria-label="${c.param}">${c.choicesOfRule.map((s,i)=>`<button type="button" data-rule="${i}" aria-pressed="${s===d.v}"><code>${s}</code></button>`).join('')}</div>`;
 }
 const [lo,hi,step]=c.range;
 return `<div class="wu-tuner"><div><label for="wu-param">${c.param}</label><output id="wu-output" for="wu-param">${d.v}${c.unit}</output></div>
  <div class="wu-range"><button type="button" data-nudge="-1" aria-label="减少${c.param}">−</button>
  <input type="range" id="wu-param" min="${lo}" max="${hi}" step="${step}" value="${d.v}" aria-valuetext="${d.v}${c.unit}">
  <button type="button" data-nudge="1" aria-label="增加${c.param}">+</button></div>
  <div class="wu-bounds"><span>${lo}${c.unit}</span><span>${hi}${c.unit}</span></div></div>`;
}
function firstLabSummary(id,c,d){
 const task=window.FirstLab,other=task.keys.find(k=>k!==id&&!task.qualified(k,state.warmups?.[k]));
 return `<div class="wu-wrapup" tabindex="-1" id="wu-question">
   <div class="wu-done">${icon('check',22)}入门挑战已通过</div>
   <h2>${c.short} · 复测记录</h2>
   <p>${c.evidence}</p>
   <div class="wu-log">${['初次判断','修改方案','换样复测'].map((label,i)=>{
     const s=d.first[i],first=i===1?String(s)+(c.unit||''):(i===0?c.choices:c.options)[s];
     return `<div><small>${label} · 首次提交</small><span>${escapeText(first)}</span><b>${d.tries[i]===1?'一次通过':d.tries[i]+' 次通过'}</b></div>`
   }).join('')}</div>
   <p>这次记录会保留在入门挑战中。接下来可以读配套课或进入正式实验。</p>
   <div class="actions">${link('lesson/'+id+'/'+c.lesson,'读配套课','book','primary sm')}${link('lab/'+id,'进入正式实验','flask','secondary sm')}</div>
   <div class="wu-links"><button type="button" class="link" id="wu-save">${icon('download',16)}导出记录</button>
   ${other?`<a href="#start/${other}" class="link">另试一题 · ${task.cases[other].short}</a>`:''}</div>
 </div>`;
}
function firstLabPage(id){
 const api=window.FirstLab,c=api.cases[id];
 state.warmups??={};
 let d=api.clean(id,state.warmups[id]);
 track('start/'+id);
 const save=(op,value)=>{
    d=api.update(id,d,op,value);
    state.warmups[id]=d;persist();
 };
 const steps=['判断建议','动手修改','换样复测'];
 function display(move=false){
   const stage=d.stage;
   frame(`${crumbs([['home','学习首页'],[null,'入门挑战']])}
    <div class="wu-main" style="--tone:${routes[id].color}">
     <nav class="wu-nav" aria-label="四个入门挑战">${api.keys.map(k=>`<a href="#start/${k}" ${k===id?'aria-current="page"':''} style="--tone:${routes[k].color}">${icon(routes[k].icon,19)}<span><small>${api.cases[k].label}</small><b>${api.cases[k].short}</b></span>${api.qualified(k,state.warmups[k])?`<span aria-label="已完成">${icon('check',18)}</span>`:''}</a>`).join('')}</nav>
     <div class="wu-title"><h1>${c.name}</h1><small>约 3 分钟 · 教学模拟</small></div>
     <ol class="wu-steps">${steps.map((s,i)=>`<li ${stage===i?'aria-current="step"':''} class="${stage>i?'wu-cleared':''}"><span>${stage>i?icon('check',16):i+1}</span>${s}</li>`).join('')}</ol>
     <div class="wu-grid">
       <section class="wu-analyzer panel">
         <div id="wu-chart">${firstLabFigure(id,d)}</div>
         <div class="wu-brief"><p>${c.scene}</p><p>${c.concept}</p></div>
       </section>
       <section class="wu-actions panel">
         ${stage===3?firstLabSummary(id,c,d):`<div class="wu-banner"><b>${icon(stage===0?'spark':stage===1?'aim':'flask',19)}${['模拟 AI 建议 · 请核查','修改目标','已经验证的设置'][stage]}</b><p>${[c.proposal,c.spec,c.rule(d.v)][stage]}</p></div>
           <h2 id="wu-question" tabindex="-1">${[c.observe,'调整'+c.param,c.transfer][stage]}</h2>
           ${firstLabControls(c,d)}
           ${stage===1?`<p id="wu-rule">${c.rule(d.v)}</p>`:''}
           <div class="wu-notice" id="wu-notice" role="status" aria-live="polite" tabindex="-1"></div>
           <div class="actions"><button type="button" class="btn primary" id="wu-check">验证</button><button type="button" class="link" id="wu-hint" aria-expanded="false" aria-controls="wu-reveal">${icon('help',17)}一点提示</button></div>
           <p id="wu-reveal" hidden>${[c.hint,c.tip,c.retry][stage]}</p>`}
       </section>
     </div>
     <div class="wu-aside"><a class="link" href="${c.url}" target="_blank" rel="noreferrer noopener">${icon('book',16)}${c.ref}</a>
       <button class="link" type="button" data-act="coach">${icon('spark',16)}问助教</button>
       <button class="link" type="button" id="wu-reset">${icon('reset',16)}重做本题</button>
     </div>
    </div>`,'wu-page');
   const q=s=>$(s,app),all=s=>$$(s,app);
   q('#wu-reset').onclick=()=>{
      dialog('重新开始这道挑战？',`<p>将清空「${c.short}」的三步作答。其他题和正式实验进度不变。</p>
      <div class="actions"><button type="button" class="btn primary" id="wu-confirm">重新开始</button>${action('close','保留记录')}</div>`);
      $('#wu-confirm',modal).onclick=()=>{modal.close();save('reset');display(true)};
   };
   if(move)q('#wu-question').focus({preventScroll:true});
   if(stage===3){
     q('#wu-save').onclick=()=>download('工栈_'+c.short+'_入门复测.md',api.report(id,d),'text/markdown');
     return;
   }
   const verify=q('#wu-check'),notice=q('#wu-notice'),hint=q('#wu-hint');
   const refresh=()=>{
      const r=d.checked?api.result(id,d):null;
      verify.textContent=r?.pass?['调整方案','换一组数据','查看记录'][stage]:stage===1?'运行验收':'提交判断';
      verify.disabled=d.checked?!r.pass:stage!==1&&d.pick===-1;
      notice.hidden=!r;
      notice.classList.toggle('wu-success',!!r?.pass);
      notice.textContent=r?(r.pass?'通过。':'再试一次。')+r.feedback:'';
      hint.hidden=!!r;
      if(r){q('#wu-reveal').hidden=true;hint.setAttribute('aria-expanded','false')}
      if(stage===1){
        const range=q('#wu-param');
        if(range){
          range.value=d.v;range.setAttribute('aria-valuetext',d.v+c.unit);
          q('#wu-output').textContent=d.v+c.unit;
          all('[data-nudge]').forEach(b=>b.disabled=d.v===(+b.dataset.nudge<0?c.range[0]:c.range[1]));
        }else all('[data-rule]').forEach(b=>b.setAttribute('aria-pressed',String(c.choicesOfRule[+b.dataset.rule]===d.v)));
        q('#wu-rule').textContent=c.rule(d.v);
      }else all('[data-predict]').forEach(b=>b.setAttribute('aria-pressed',String(+b.dataset.predict===d.pick)));
      q('#wu-chart').innerHTML=firstLabFigure(id,d);
   };
   hint.onclick=()=>{const h=q('#wu-reveal');h.hidden=!h.hidden;hint.setAttribute('aria-expanded',String(!h.hidden))};
   all('[data-predict]').forEach(b=>b.onclick=()=>{save('choose',+b.dataset.predict);refresh()});
   all('[data-rule]').forEach(b=>b.onclick=()=>{save('tune',c.choicesOfRule[+b.dataset.rule]);refresh()});
   all('[data-nudge]').forEach(b=>b.onclick=()=>{save('tune',d.v+(+b.dataset.nudge*c.range[2]));refresh()});
   if(q('#wu-param'))q('#wu-param').oninput=e=>{save('tune',+e.target.value);refresh()};
   verify.onclick=()=>{
      if(d.checked&&api.result(id,d).pass){
         save('next');display(true);
         $('.wu-grid',app).scrollIntoView({block:'start'});
      }else{
         save('check');refresh();
         notice.focus({preventScroll:true});
         notice.scrollIntoView({block:'nearest'});
      }
   };
   refresh();
 }
 display();
}
