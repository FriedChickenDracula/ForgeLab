'use strict';

window.WheelLab=(()=>{
 const guides=[
  {
   slug:'wheel-turn',unit:'robot/0',title:'两轮差速小车怎样原地转向？',
   terms:['两轮差速','原地转向','角速度','原地旋转','原地转弯','原地左转','原地右转','原地掉头','原地转圈','差速小车','差速车','小车转向','小车转弯','两轮小车','双轮小车','差速转向','差速驱动','差速底盘','差速机器人','轮距','左右轮','左轮','右轮','左轮后退','右轮前进','左轮前进','右轮后退','轮速','一正一反','一前一后','等速反向'],
   body:'俯视小车，按车头方向分左右，轮子向前滚为正，车头逆时针左转为正。假设两轮在平地上匀速滚动且不打滑。想原地左转，就让左轮后退、右轮前进，速度大小相等且非零。两轮沿同一个圆走过等长的弧，圆心就在车轴中点，半径是轮距的一半。中点速度 v = (左轮速 + 右轮速) ÷ 2，车身角速度 ω = (右轮速 − 左轮速) ÷ 轮距。交换两轮速度就会原地右转。',
   examples:[
    '左轮 −10、右轮 +10 cm/s，轮距 20 cm。中点速度为零，车头每秒左转 1 弧度。转过直角需要 π/2 秒，约 1.57 秒。两轮各走了约 15.7 cm，中点仍留在起点。',
    '左轮停住，右轮以 20 cm/s 前进，轮距 20 cm。车头也每秒左转 1 弧度，但这次圆心落在左轮上。中点以 10 cm/s 前进，沿半径 10 cm 的圆弧移动。'
   ],
   tryIt:'在下方保留默认结果作对照，只把轮距从 20 改为 40 cm。再试着交换左右轮速度。每次先预测车头会朝哪边转、转多少，再看箭头。',
   question:'左右轮分别为 −10 和 +10 cm/s，轮距增至 40 cm 后，1 秒内中点走了多远，车头转过几度？',
   answer:'中点走了 0 cm。两轮速度仍然互相抵消。角速度为 (10 − (−10)) ÷ 40 = 0.5 rad/s，1 秒转过 0.5 弧度，乘 180/π 得到约 28.65°，方向向左。',
   source:'ROS 2 Control · 差速机器人的正运动学',url:'https://control.ros.org/jazzy/doc/ros2_controllers/doc/mobile_robot_kinematics.html#differential-drive-robot'
  },
  {
   slug:'line-follow',unit:'robot/0',title:'模拟小车巡线时左右摆动，怎样判断调小 P 有没有用？',
   terms:['小车巡线','比例控制','左右摆动','巡线小车','巡线','寻迹','循迹','循线','寻线','小车寻迹','小车循迹','小车循线','小车寻线','小车走蛇形','小车摇摆','小车左右晃','小车抖动','反复压线','巡线振荡','巡线调参','摆来摆去','左右摇摆','左右晃动','左右抖动','左右摆','调小P','调小Kp','比例增益','巡线PID'],
   body:'把巡线写成循环，每拍读偏差、算纠偏量、更新左右轮。约定线在车头左侧时偏差 e 为正，比例控制取 u = Kp × e。把 u 限制在允许范围内，左轮用基准值减 u，右轮用基准值加 u。若车头反复越过线，可能每次纠偏过大，也可能采样太慢。先看纠偏方向和采样间隔，再固定路线、起点、基准速度、采样周期和限幅，只调小比例增益 Kp 重跑。以下只用虚拟刻度做纸上推演。',
   examples:[
    '模拟线在左边，e = +3。设纠偏上限为 2、下限为 −2。Kp 从 2 降到 1，算出的 u 从 6 变成 3，限幅后却都是 2。记录限幅前后的值，才能看出为什么这一步转向没变。',
    '模拟器每拍记录的偏差是 +2、−2、+2、−2。若日志只记奇数拍，你只会看到 +2、+2。先把每拍的时间和偏差记全，区分日志漏掉摆动和控制循环本身采样太慢。'
   ],
   tryIt:'在同一段模拟直线上，每拍记录一次偏差。原组记为 +4、−3、+2、−1，只调小 Kp 后记为 +4、+2、−1、−1。分别把偏差取绝对值后求平均，再数相邻两拍变号的次数。',
   question:'哪组更贴近中心线？只看偏差的正负平均值，可能得出什么错误结论？',
   answer:'原组平均绝对偏差为 10 ÷ 4 = 2.5，变号 3 次。调小后为 8 ÷ 4 = 2，变号 1 次。这四拍更贴线。带符号的均值却从 0.5 升到 1，因为摆动时正负抵消。还要换弯道复测，检查是否丢线、持续偏向一侧或频繁达到限幅。',
   source:'Pololu 3pi 用户指南 §7.c · 巡线误差与转向控制',url:'https://www.pololu.com/docs/0J21/7.c',dest:'workshop/pi'
  }
 ];

 const fields=[
  ['左轮速','cm/s',-50,50],['右轮速','cm/s',-50,50],['轮距','cm',5,60],['时长','s',0,6]
 ];
 const defaults=[-10,10,20,1];
 const presets=[['原地左转',-10,10],['原地右转',10,-10],['直行',10,10],['绕左轮转',0,20],['弧线前进',6,18]];
 const valid=(n,i)=>Number.isFinite(n)&&n>=fields[i][2]&&n<=fields[i][3];
 const fmt=(x,places=2)=>String(+(x.toFixed(places))||0).replace('-','−');
 const signed=x=>(x>0?'+':'')+fmt(x,3);

 // The start pose points up the page. In local coordinates x is forward and y is left.
 function solve(left,right,track,seconds){
  if(![left,right,track,seconds].every(valid))throw new RangeError('输入超出模拟范围');
  const v=(left+right)/2,omega=(right-left)/track;
  const theta=omega*seconds,degrees=theta*180/Math.PI;
  const turn=omega>0?'左转':'右转';
  const motion=!seconds?'起始位置':!omega?(v===0?'静止':v>0?'直行前进':'直线后退'):
   !v?'原地'+turn:!left?'绕左轮转':!right?'绕右轮转':(v>0?'前进':'后退')+' · 车头'+turn;
  const result={left,right,track,seconds,v,omega,theta,degrees,motion,distance:Math.abs(v)*seconds};
  return {...result,...pose(result,1)};
 }
 function pose(m,fraction){
  // Integrate in the half-angle form so nearly equal wheel speeds stay well conditioned.
  const a=m.theta*fraction/2;
  const chord=m.v*m.seconds*fraction*(a===0?1:Math.sin(a)/a);
  return {x:chord*Math.cos(a),y:chord*Math.sin(a)};
 }

 function plot(m){
  const radius=m.track/2;
  // A full turn retraces the same circles. Keep the unwrapped angle for the readout.
  const fraction=Math.abs(m.theta)>2*Math.PI?2*Math.PI/Math.abs(m.theta):1;
  const steps=Math.max(1,Math.ceil(Math.abs(m.theta*fraction)*28));
  const left=[],right=[],middle=[];
  for(let i=0;i<=steps;i++){
   const f=fraction*i/steps,{x,y}=pose(m,f);
   const dx=radius*Math.cos(m.theta*f),dy=radius*Math.sin(m.theta*f);
   middle.push([-y,-x]);
   left.push([-y-dx,-x+dy]);
   right.push([-y+dx,-x-dy]);
  }
  const bounds=[...left,...right,[-radius,-radius],[radius,radius],[-m.y-radius,-m.x-radius],[-m.y+radius,-m.x+radius]];
  const xs=bounds.map(p=>p[0]),ys=bounds.map(p=>p[1]);
  const w=Math.max(...xs)-Math.min(...xs),h=Math.max(...ys)-Math.min(...ys);
  const scale=Math.min(328/w,204/h);
  const sx=x=>+(192+(x-Math.min(...xs)-w/2)*scale).toFixed(2);
  const sy=y=>+(132+(y-Math.min(...ys)-h/2)*scale).toFixed(2);
  const line=(points,cls)=>`<polyline class="wl-${cls}" points="${points.map(([x,y])=>sx(x)+','+sy(y)).join(' ')}"/>`;
  const r=radius*scale,arrow=Math.max(24,r*.84),size=Math.max(2,Math.min(8,r*.12));
  const wheel=(x,cls,speed)=>`<g transform="translate(${x} 0) scale(${size})">
   <rect x="-1" y="-2.4" width="2" height="4.8" rx=".65" class="wl-${cls}"/>
   <path d="${speed?'M0 1.55V-1.55 M-.62-.68L0-1.55.62-.68':'M-.65 0H.65'}" transform="scale(1 ${speed<0?-1:1})" fill="none" stroke="#10161d" stroke-width=".38"/>
  </g>`;
  const desc=`俯视图，初始车头向上。${m.motion}，累计转角 ${fmt(m.degrees)}°，中点路程 ${fmt(m.distance)} cm。`;
  return `<svg role="img" aria-label="${desc}" class="wl-plot" viewBox="0 0 384 264">
   <g fill="none" stroke-linecap="round" stroke-linejoin="round" stroke-width="3">
    ${line(right,'right')}${line(left,'left')}${line(middle,'center')}
    <g transform="translate(${sx(0)} ${sy(0)})" stroke="#c7ced8" stroke-width="2">
     <path d="M${-r} 0H${r} M0 0V${-arrow}" stroke-dasharray="4 5"/>
     <path d="M-5 ${8-arrow}L0 ${-arrow}L5 ${8-arrow}"/><circle r="4" fill="#1a2229"/>
    </g>
   </g>
   <g transform="translate(${sx(-m.y)} ${sy(-m.x)}) rotate(${-m.degrees})">
    <path d="M${-r} 0H${r}" stroke="#9aa7b3" stroke-width="5"/>
    ${wheel(-r,'left',m.left)}${wheel(r,'right',m.right)}
    <path class="wl-center" d="M-3 0V${12-arrow}H-10L0 ${-arrow}L10 ${12-arrow}H3V0Z"/>
    <circle r="6" fill="#13181e" stroke="var(--accent)" stroke-width="3"/>
   </g>
  </svg>`;
 }

 function card(slug){
  if(slug!=='wheel-turn')return '';
  return `<section class="gl-tool panel wl-lab" aria-label="两轮差速小车试算">
   <h2>两轮差速小车</h2>
   <p>先选动作，再改数字。轮速指轮子沿地面的线速度，负数表示后退。轮距是左右轮中心之间的距离。</p>
   <div class="presets" role="group" aria-label="切换左右轮速">${presets.map(([label],i)=>`<button type="button" data-wl-preset="${i}">${label}</button>`).join('')}</div>
   <div class="gl-inputs">${fields.map(([name,unit,min,max],i)=>`<label>${name} (${unit})<input type="number" required min="${min}" max="${max}" step="any" value="${defaults[i]}" aria-describedby="wl-issue"></label>`).join('')}</div>
   <div class="actions">
    <button type="button" class="btn primary sm" data-wl-pin>保留作对照</button>
    <button type="button" class="btn secondary sm" data-wl-reset>重置</button>
   </div>
   <div id="wl-issue" class="gl-invalid" role="alert"></div>
   <div class="wl-display">
    <div class="wl-stage">
     <div class="wl-image"></div>
     <div class="wl-readout" role="status" aria-atomic="true"></div>
    </div>
    <div class="wl-key"><span>左轮轨迹</span><span>右轮轨迹</span><span>中点轨迹</span></div>
    <label class="wl-play">时长<input type="range" min="0" max="6" step="0.01" aria-label="推演时长（秒）"><span></span></label>
    <p>俯视图随轨迹缩放。起始车头朝上，绿色箭头指向当前车头方向，轮上的小箭头表示前进或后退。</p>
    <div class="wl-why"></div>
   </div>
   <div class="wl-compare" role="status"></div>
  </section>`;
 }
 function attach(slug){
  if(slug!=='wheel-turn'||typeof document==='undefined')return '';
  const root=document.querySelector('.wl-lab');
  if(!root)return '';
  const get=selector=>root.querySelector(selector);
  const inputs=Array.from(root.querySelectorAll('input[type=number]'));
  const buttons=Array.from(root.querySelectorAll('[data-wl-preset]'));
  const range=get('input[type=range]'),pin=get('[data-wl-pin]');
  let baseline=null;
  function refresh(save=false){
   const values=inputs.map(el=>String(el.value).trim()===''?NaN:Number(el.value));
   let error='';
   inputs.forEach((el,i)=>{
    const [label,unit,min,max]=fields[i],ok=valid(values[i],i);
    el.setAttribute('aria-invalid',String(!ok));
    if(!ok&&!error)error=`请填写${label}，范围为 ${fmt(min)} 至 ${max} ${unit}。`;
   });
   buttons.forEach((b,i)=>b.setAttribute('aria-pressed',String(presets[i][1]===values[0]&&presets[i][2]===values[1])));
   get('#wl-issue').textContent=error;
   pin.disabled=get('.wl-display').hidden=!!error;
   get('.wl-compare').textContent='';
   if(error)return;
   const m=solve(...values);
   if(save)baseline=m;
   pin.textContent=baseline?'更新对照':'保留作对照';
   range.value=m.seconds;
   get('.wl-play span').textContent=fmt(m.seconds,4)+' s';
   get('.wl-image').innerHTML=plot(m);
   get('.wl-readout').innerHTML=`<strong>${m.motion}</strong>
    <div>累计转角<b>${fmt(m.degrees)}°</b></div>
    <div>角速度<b>${fmt(m.omega,4)} rad/s</b></div>
    <div>中点速度<b>${fmt(m.v,3)} cm/s</b></div>
    <div>中点路程<b>${fmt(m.distance,3)} cm</b></div>`;
   const why=m.seconds===0?'时长为零，车身还在起点。':!m.omega?(m.v?'两轮同速，车头方向不变。':'两轮都不动，车头方向不变。'):
    m.v===0?'两轮速度相加为零，中点不动。':`中点绕圆心走弧线，半径约为 ${fmt(Math.abs(m.v/m.omega))} cm。`;
   get('.wl-why').textContent=why+` 角速度 = [${fmt(m.right,4)} − (${fmt(m.left,4)})] ÷ ${fmt(m.track,4)} ≈ ${fmt(m.omega,4)} rad/s。乘以时长得到弧度，再乘 180/π 换成度。`;
   if(baseline){
    const b=baseline;
    get('.wl-compare').innerHTML=`<b>对照 · ${b.motion}</b>　左右轮 ${fmt(b.left,4)}、${fmt(b.right,4)} cm/s，轮距 ${fmt(b.track,4)} cm，时长 ${fmt(b.seconds,4)} s。转角 ${fmt(b.degrees)}°，中点路程 ${fmt(b.distance,3)} cm。
     <p>${values.every((n,i)=>n===[b.left,b.right,b.track,b.seconds][i])?'已保留这次结果。改一项输入，查看差值。':`当前减去对照　转角 ${signed(m.degrees-b.degrees)}°，中点路程 ${signed(m.distance-b.distance)} cm。`}</p>`;
   }
  }
  buttons.forEach((b,i)=>b.onclick=()=>{
   inputs[0].value=presets[i][1];inputs[1].value=presets[i][2];refresh();
  });
  pin.onclick=()=>refresh(true);
  get('[data-wl-reset]').onclick=()=>{
   baseline=null;
   inputs.forEach((el,i)=>el.value=defaults[i]);refresh();
  };
  inputs.forEach(el=>el.oninput=()=>refresh());
  range.oninput=()=>{inputs[3].value=range.value;refresh()};
  refresh();
 }
 return {guides,card,attach,solve};
})();
