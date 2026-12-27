'use strict';
// Twelve reproducible situations per lesson.
window.TransferCore=(()=>{
 const run=(n,fn)=>Array.from({length:n},(_,i)=>fn(i));
 const hhmm=minutes=>[Math.floor(minutes/60),minutes%60].map(v=>String(v).padStart(2,'0')).join(':');
 const core={
  'embedded/0'(i){
    const active=i%2,commands=active?(5+i*7)%16:15-(5+i*7)%16;
    const bits=commands.toString(2).padStart(4,'0');
    const output=[...bits].map(v=>+v?active:1-active).join('');
    return {title:'移植灯板的输出自测',scene:`新板的 LED 在${active?'高':'低'}电平点亮。依次调用四次 setLamp，逻辑输入 1 表示要亮，0 表示要灭。测量仪把高电平记为 1，低电平记为 0。`,
      code:'逻辑输入　'+bits.split('').join('  '),question:'测量仪按顺序应记录哪四个电平？',answer:output,unit:'',format:'连续输入四位 0 或 1，保留开头的 0。',
      hint:'先写出要亮时的引脚电平，再写出要灭时的电平。逐个替换逻辑输入。',
      explain:`要亮输出 ${active}，要灭输出 ${1-active}。把 ${bits} 逐位${active?'照写':'取反'}，得到 ${output}。`};
  },
  'embedded/1'(i){
    const interval=[120,200,250,300][i%4],start=700+i*25;
    const left=21+i*7,now=start+interval-left;
    return {title:'算出下一次翻转时间',scene:`闪灯程序每过 ${interval} ms 翻转一次电平。上次翻转发生在 ${start} ms，当前时钟为 ${now} ms。假设循环足够快，时间戳不会回绕。`,
      question:'保持轮询，距离下一次翻转还要等多少毫秒？',answer:left,unit:'ms',
      hint:'翻转间隔是相邻两次电平变化之间的时间。用当前时间减去上次翻转时间。',
      explain:`到期时刻为 ${start} + ${interval} = ${start+interval} ms，距当前还差 ${start+interval} − ${now} = ${left} ms。无需让按键处理一起等待。`};
  },
  'embedded/2'(i){
    const us=[2000,1000,500,400][i%4],pct=[10,40,30,70,60,90,50,20,80,30,40,60][i];
    const high=us*pct/100;
    return {title:'核对逻辑分析仪的脉宽',scene:`示波器显示稳定的 PWM 波形，频率 ${1e6/us} Hz，高电平占空比 ${pct}%。分析仪以微秒为单位显示脉宽。`,
      question:'一个周期的高电平持续多少微秒？',answer:high,unit:'μs',
      hint:'一秒有 1 000 000 微秒。先求完整周期，再只取高电平的部分。',
      explain:`周期为 1 000 000 ÷ ${1e6/us} = ${us} μs。高电平占 ${pct}%，所以脉宽是 ${us} × ${pct}% = ${high} μs。`};
  },
  'embedded/3'(i){
    const pct=[30,46,93,50,62,117,10,78,0,83,-5,9][i];
    const bounded=Math.max(0,Math.min(100,pct)),answer=Math.floor((bounded*255+50)/100);
    return {title:'验收八位调光驱动',scene:`上游送来整数 ${pct}，单位是百分比。驱动先把输入限制到 0 至 100，再线性映射到 0 至 255，离散结果按四舍五入取整。`,
      question:'应向八位寄存器写入哪个十进制整数？',answer,unit:'',format:'填 0 至 255 的整数。',
      hint:'先确定限制后的输入。输入满刻度应输出 255。小数部分恰好是 0.5 时向上取整。',
      explain:`限幅后是 ${bounded}%。用 ${bounded} × 255 ÷ 100 得到 ${bounded*255/100}，取整结果为 ${answer}。`};
  },
  'industrial/0'(i){
   const now=35+i,age=4+(7*i)%12,seen=now-1;
   return {title:'判断补发数据有多旧',scene:`监控屏在 08:05:${seen} 收到一条质量正常的温度数据，原始采样时刻是 08:05:${now-age}。两端时钟已同步，当前时刻为 08:05:${now}。`,
      question:'屏幕此刻显示的读数距采样已经过了几秒？',answer:age,unit:'秒',
      hint:'读数描述的是采样时刻的设备。把原始采样时刻和接收时刻分开写。',
      explain:`当前秒数 ${now} 减去采样秒数 ${now-age}，读数年龄为 ${age} 秒。消息到达后只过了 1 秒，仍然可能是过期样本。`};
 },
  'industrial/1'(i){
   const limit=65+i,mask=[110,85,51,14,19,69,112,93,12,42,34,86][i];
   const values=run(7,k=>limit+((mask>>k)&1? k%2: -1-k%3));
   const edges=values.map((v,k)=>v>=limit&&(k===0||values[k-1]<limit)?k+1:null).filter(Boolean);
   return {title:'从一段采样流提取事件',scene:`设备初始正常。温度达到 ${limit} °C 就报警，低于此温度就解除。状态从正常变成报警时，事件表新增一条触发记录。`,
     code:'温度（°C）\n'+values.join('   '),question:'依次回放以上读数，会新增几条触发记录？',answer:edges.length,unit:'条',
     hint:'把温度序列改写成 0 和 1。连续处于报警状态时不要重复计数。',
     explain:`逐次状态为 ${values.map(v=>v>=limit?1:0).join('、')}，1 表示报警。第 ${edges.join('、')} 个读数触发，共 ${edges.length} 条。`};
 },
  'industrial/2'(i){
   const high=76+i,low=high-4-(i%3);
   const pattern=['120332','012301','231120','103320','301202','110231','120310','012203','121033','132100','301201','110213'][i];
   const values=[...pattern].map(k=>[low,high,high-1,low+1][+k]);
   let on=false;
   const states=values.map(x=>Number(on=x>=high||(on&&x>low))).join('');
   return {title:'回放滞回区内外的读数',scene:`开始时正常。达到 ${high} °C 触发报警，降至 ${low} °C 或更低时解除。两条线之间维持之前的状态。`,
     code:'温度（°C）\n'+values.join('   '),question:'每次采样后的状态串是什么？正常写 0，报警写 1。',answer:states,unit:'',format:'写连续六位，保留开头的 0。',
     hint:'先标出达到上限和碰到下限的位置。用最近一次确定的状态补全中间空位。',
     explain:`${values.map((v,k)=>`${v} °C → ${states[k]}`).join('，')}。连起来就是 ${states}。区间内的温度不会让状态翻转。`};
 },
  'industrial/3'(i){
   const start=8*60+47+i,ack=start+1+i%4,delay=2+(i*5)%12,end=ack+delay;
   return {title:'核算交接班记录的偏差',scene:'同一条高温报警，值班员看到后点击确认，几分钟后温度才恢复。简报误把确认当成了解除。以下是同一天的事件。',
      code:`${hhmm(start)}  触发\n${hhmm(ack)}  确认\n${hhmm(end)}  解除`,
      question:'简报比实际报警持续时间少算了几分钟？',answer:delay,unit:'分钟',
      hint:'用同一个开始时刻，分别算到确认、到解除的时长。注意整点进位。',
      explain:`持续时间为 ${end-start} 分钟，确认耗时 ${ack-start} 分钟。少算了 ${end-start} − ${ack-start} = ${delay} 分钟。`};
 },
  'robot/0'(i){
    const y=[25,-30,45,-20,60,-50,20,-40,15,-25,70,-15][i],base=200+i*4,scale=2+i%2;
    return {title:'核对画布上的目标点',scene:`机械臂以基座为原点，物理 y 轴正向朝上。屏幕像素纵坐标向下增加，基座的像素纵坐标是 ${base}。每毫米对应 ${scale} 像素。目标点物理纵坐标为 ${y} mm。`,
       question:'目标点在画布上的像素纵坐标是多少？',answer:base-y*scale,unit:'px',
       hint:'想象目标在基座上方，像素纵坐标应该变大还是变小？再把毫米换成像素。',
       explain:`朝上对应像素纵坐标减小。用 ${base} − (${y}) × ${scale}，得到 ${base-scale*y} px。`};
 },
  'robot/1'(i){
   const axis=i%2,angle=[30,60,-30,120,90,180,-90,0,150,-120,-150,-60][i];
   const length=[120,80,160,110,130,150,90,140,100,180,70,60][i];
   const trig=axis?'cos':'sin',answer=Math.round(length*Math[trig](angle*Math.PI/180));
   return {title:'从关节角反算轴向位移',scene:`更换连杆后，第一杆长度为 ${length} mm。肩角从水平向右的方向量起，逆时针为正。角度传感器显示 ${angle}°。坐标原点位于肩关节，y 轴向上。`,
      question:`肘关节的 ${axis?'x':'y'} 坐标是多少毫米？`,answer,unit:'mm',format:'填有正负号含义的整数，正数可省略加号。',
      hint:`${axis?'横向':'纵向'}投影用${axis?'余弦':'正弦'}。先判断落在哪个方向，再计算长度。`,
      explain:`${trig}(${angle}°) = ${answer/length}，所以位移为 ${length} × (${answer/length}) = ${answer} mm。`};
 },
  'robot/2'(i){
   const a=[0,90,180,-90,0,90,180,-90,0,90,180,-90][i],b=[90,-90,0,-90,0,90,-90,0,-90,0,90,90][i];
   const first=120,second=80+i*2;
   const axis=[0,0,0,0,0,0,1,1,1,1,0,0][i],trig=axis?'sin':'cos';
   const offset=(length,deg)=>Math.round(length*Math[trig](deg*Math.PI/180));
   const v1=offset(first,a),v2=offset(second,a+b);
   return {title:'检查两根杆的叠加方向',scene:`测试夹具的第一杆长 ${first} mm，第二杆长 ${second} mm。肩角为 ${a}°，相对肘角为 ${b}°。基座在原点，x 轴向右，y 轴向上，角度从 x 正方向逆时针计算。只做几何计算，忽略限位。`,
      question:`末端的 ${axis?'y':'x'} 坐标是多少毫米？`,answer:v1+v2,unit:'mm',
      hint:'第二根杆的绝对方向角等于两关节角之和。可以只画两条带箭头的水平或竖直线段。',
      explain:`第二杆的绝对方向角是 ${a}° + (${b}°) = ${a+b}°。两杆在 ${axis?'y':'x'} 轴的投影分别为 ${v1} 和 ${v2} mm，相加为 ${v1+v2} mm。`};
 },
  'robot/3'(i){
   const x=101+i*2,y=64-i,dx=(i%2?-3:3)*(1+i%6),dy=(i%3?4:-4)*(1+i%6),div=i<6?1:10;
   const endpoint=[(x*div+dx)/div,(y*div+dy)/div],answer=5*(1+i%6)/div;
   return {title:'计算夹爪的直线误差',scene:`目标在 (${x}, ${y}) mm，实测末端在 (${endpoint.join(', ')}) mm。验收要求平面直线距离不超过 2 mm。`,
      question:'用于验收的直线距离是多少毫米？',answer,unit:'mm',
      hint:'分别计算两个坐标差。用勾股定理合成一段直线距离，注意小数点。',
      explain:`坐标差是 ${dx/div} 和 ${dy/div} mm。平方和为 ${+(answer*answer).toFixed(2)}，开方得到 ${answer} mm，${answer<=2?'满足':'超过'}本次验收容差。`};
 },
  'iot/0'(i){
    const displays=2+i%4,services=1+i%3,offline=1+i%2,events=1+((i===9?1:2*i)%5);
    const count=displays+services-offline;
    return {title:'核算代理的一次转发量',scene:`${displays} 块看板和 ${services} 个历史服务分别使用独立客户端订阅同一温度主题。发布前有 ${offline} 块看板离线，其余客户端一直在线。代理收到 ${events} 条该主题的新消息。假定在线端每条收到一次，离线端不补发。`,
       question:'所有在线订阅端累计收到几条消息？',answer:events*count,unit:'条',
       hint:'先算在线且命中主题的订阅端数量。每条新消息会分别转发到所有这些端。',
       explain:`在线端有 ${displays} + ${services} − ${offline} = ${count} 个。${events} 条消息各转发 ${count} 份，累计 ${count*events} 条。`};
 },
  'iot/1'(i){
   const topic=`factory/line${i+1}/pump${1+i%4}/temp`,pos=(i*3+1)%5;
   const messages=[topic.toUpperCase(),topic+'/',topic.replace('/pump','//pump'),topic.replace('temp','Temp')];
   messages.splice(pos,0,topic);
   return {title:'定位一条精确订阅',scene:`网关精确订阅 ${topic}，没有任何通配符。五个发布主题都合法。`,
      code:messages.map((m,k)=>`${k+1}  ${m}`).join('\n'),question:'哪一行可以匹配该订阅？',answer:pos+1,unit:'',format:'填行号 1 至 5。',
      hint:'逐个字符比较。区分大小写，连续斜杠和末尾的斜杠也会产生层级。',
      explain:`只有第 ${pos+1} 行与 ${topic} 完全一致。多一个斜杠或更换一个字母的大小写，都会得到不同的主题。`};
 },
  'iot/2'(i){
    const prefix='mill'+(i+1),filter=[prefix+'/+/temp',prefix+'/A/#',prefix+'/+/+',prefix+'/B/#'][i%4];
    const source=['A/temp','A/temp/raw','B/temp','B/rpm','A','B','/temp'];
    const topics=run(5,k=>prefix+'/'+source[(k+3*i+(i===7?1:0))%source.length]);
    const parts=filter.split('/');
    const truth=topics.map(t=>{
       const levels=t.split('/');
       return Number(parts[2]==='#'?levels[1]===parts[1]:levels.length===3&&(parts[2]==='+'||levels[2]===parts[2]));
    }).join('');
    return {title:'手算五条消息的路由',scene:`大屏订阅 ${filter}。符号 + 匹配恰好一层，末尾的 # 匹配零层或多层。只判断订阅匹配。`,
       code:topics.join('\n'),question:'按给出的次序，收到写 1，未收到写 0，最终记录是什么？',answer:truth,unit:'',format:'连续写五位，保留开头的 0。',
       hint:'先按斜杠分层。两个斜杠之间也有一个空层，再逐层应用过滤条件。',
       explain:`${topics.map((t,k)=>t+' '+(+truth[k]?'收到':'忽略')).join('，')}。记录为 ${truth}。`};
 },
  'iot/3'(i){
   const missed=(1+i*3)%5,wrong=(2+i*5+(i===6?1:0))%4,both=2+i%4;
   const labels='ABCDEFGHIJKLMN';
   const shared=labels.slice(0,both),drop=labels.slice(both,both+missed),extra=labels.slice(both+missed,both+missed+wrong);
   const list=s=>[...s].sort((a,b)=>(a.charCodeAt(0)*7+i)%13-(b.charCodeAt(0)*7+i)%13).join(' ');
   return {title:'判读订阅器的回归结果',scene:'每个字母代表一条不同的测试消息。预期集合由需求给出，实际集合来自程序运行。一次误收或一次漏收各计一个失败样本。',
     code:`预期收到　${list(shared+drop)}\n实际收到　${list(shared+extra)}`,
     question:'这轮回归共有几个失败样本？',answer:missed+wrong,unit:'个',
     hint:'在两行都出现的字母表示正确接收。划掉这些字母，再数两行中各剩几个。',
     explain:`漏收 ${missed} 条${drop?`（${drop}）`:''}，误收 ${wrong} 条${extra?`（${extra}）`:''}。合计 ${missed+wrong} 条。`};
 },
 };
 return Object.fromEntries(Object.entries(core).map(([key,fn])=>[key,i=>fn(i%12)]));
})();
