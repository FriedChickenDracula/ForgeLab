'use strict';
(() => {

 const sources=[
  {name:'Illinois · Robotic Systems · Kinematics',url:'https://motion.cs.illinois.edu/RoboticSystems/Kinematics.html',guide:'看平面二连杆的坐标系与末端位置公式。将基座平移量设为 0，比较第二根杆的相对角和绝对方向。'},
  {name:'Northwestern · Modern Robotics · 6.1',url:'https://modernrobotics.northwestern.edu/nu-gm-book-resource/inverse-kinematics-of-open-chains/',guide:'看平面 2R 机械臂的动画。暂停在两种肘姿同时出现的画面，辨认三角形内角与关节角。'},
  {name:'Illinois · Robotic Systems · Inverse Kinematics',url:'https://motion.cs.illinois.edu/RoboticSystems/InverseKinematics.html',guide:'在 2R manipulator 一节对照图 2 和求解算法，看肘角如何决定半径、肩角如何调节朝向。'},
  {name:'Northwestern · Modern Robotics · 5.3 Singularities',url:'https://modernrobotics.northwestern.edu/nu-gm-book-resource/5-3-singularities/',guide:'看平面 3R 的伸直例子，追踪雅可比矩阵降秩后丢失的速度方向。本课将同一原理用到 2R。'},
  {name:'Northwestern · Modern Robotics · 5.4 Manipulability',url:'https://modernrobotics.northwestern.edu/nu-gm-book-resource/5-4-manipulability/',guide:'看开头的 2R 速度椭圆。对照关节速度圆和末端速度椭圆，观察肘部趋于伸直时椭圆变扁的方向。'}
 ];
 const lessons=[
  {title:'给定落点，反求两套关节角',minutes:12,refs:[0,1,2],
   intro:'装配台把孔位 (120, 90) mm 发给程序，要求返回肩角和肘角。先手算一遍，再用正运动学把答案送回原来的坐标系核对。',
   sections:[
    {heading:'先写好输入和输出',text:'沿用定位实验的平面二连杆，肩关节在原点，两杆长 120 和 90 mm。肩角 a 从水平向右量起，肘角 b 表示第二杆相对第一杆转了多少，两者均以逆时针为正。2R 中的 R 表示转动关节。先按连续角求解，目标只给夹爪的位置，不约束朝向。',code:'x = 120 cos(a) + 90 cos(a + b)\ny = 120 sin(a) + 90 sin(a + b)'},
    {heading:'把肩角从方程里消掉',text:'将两式分别平方再相加，交叉项用余弦差角公式合并成 2 × 120 × 90 × cos(b)。肩关节带动两杆一起转，末端离原点的距离 r 不变。代入孔位，r² = 120² + 90² = 22500，所以 cos(b) = 0，b 可以是 +90° 或 −90°。',code:'r² = x² + y² = 22500 + 21600 cos(b)\nc = (r² − 22500) / 21600\nb = ±arccos(c)'},
    {heading:'目标方向还要减去一个角',text:'先令肩角为 0，末端是 (120 + 90 cos b, 90 sin b)。这个向量已经偏离水平轴一个角度。用目标向量的方向减去这个偏转，才是肩角。Python 的 atan2 先传 y、再传 x，能区分四个象限。计算时用弧度，显示时再换成度。',code:'from math import atan2, cos, sin, degrees\n\ndef shoulder(x, y, b):\n    offset = atan2(90*sin(b), 120 + 90*cos(b))\n    a = atan2(y, x) - offset\n    return degrees(atan2(sin(a), cos(a)))'},
    {heading:'把两组解代回去',text:'目标方向约为 36.87°。正肘角的偏转同为 36.87°，得到 (0°, 90°)。负肘角的偏转为 −36.87°，得到约 (73.74°, −90°)。两组解正算后，末端都落在 (120, 90) mm，第二杆却分别指向 90° 和约 −16.26°。在实验中切换两支解，观察肘关节的位置。'}
   ],
   quiz:[
    {question:'把目标从 (120, 90) mm 移到 (90, 120) mm。两点都取正肘角分支，肘角如何变化？',options:['增加约 16.26°','仍为 90°','变为 −90°','减小到 0°'],answer:1,hint:'先算两个目标的 x² + y²，再看哪一个关节决定半径。',explain:'两点的半径都是 150 mm，cos(b) 都为 0。指定正分支后 b 都是 90°，变化的是肩角。'},
    {question:'目标在 (−90, 120) mm，取 b = 90°。肩角 a 应为多少？',options:['−90°','126.87°','90°','36.87°'],answer:2,hint:'把最初的 (120, 90) 整体逆时针旋转四分之一圈。',explain:'atan2(120, −90) 约为 126.87°。减去第二杆带来的 36.87° 偏转后，肩角为 90°。第一杆向上 120 mm，第二杆向左 90 mm。'}
   ]},
  {title:'区分几何无解、关节越限和取整误差',minutes:11,refs:[1,2],
   intro:'三个工单都写着“夹爪到不了”。一个点超出杆长，一个被肘关节挡住，另一个只差不到一毫米。让求解器说清原因。',
   sections:[
    {heading:'用半径判断能否组成三角形',text:'两杆伸直时，末端最远到 210 mm。若能完全折叠，最短距离为 120 − 90 = 30 mm，所以纯几何范围是闭区间 [30, 210]。半径严格位于两者之间时有两种姿态。两个边界上，按物理姿态计都只有一种。r = 30 mm 时，+180° 和 −180° 是同一个折叠姿态。'},
    {heading:'把机械限位写进求解器',text:'教学模型允许肩角在 ±180° 内取值，肘角限制为 ±150°。在 0° 到 180° 之间，肘角绝对值越大，半径越小。代入 150° 得到可达内圈半径约 61.594 mm。比如目标 (60, 0) mm 的理论肘角约为 ±151.045°，两支都越限。',code:'r_min = √(22500 + 21600 cos(150°))\n      ≈ 61.594 mm'},
    {heading:'只修正浮点尾差',text:'如果 c 略大于 1，直接求反余弦可能报错。下面用 10⁻¹² 作为无量纲计算容差，只有落在容差内的数才截回合法区间。若一律把 c 夹到 [−1, 1]，坐标 (220, 0) 也会得到伸直解，实际末端离目标还差 10 mm。',code:'from math import acos, degrees\n\ndef elbow_size(x, y):\n    c = (x*x + y*y - 22500) / 21600\n    if abs(c) > 1 + 1e-12:\n        return "几何无解", None\n    b = degrees(acos(max(-1, min(1, c))))\n    return ("肘角越限" if b > 150 + 1e-9 else "有效"), b'},
    {heading:'用下发分辨率重新验算',text:'基础实验按整度下发。目标 (120, 90) 的负肘角解取整后为 (74°, −90°)，正算得到约 (119.59, 90.54) mm，欧氏距离误差约 0.68 mm。若允许误差只有 0.5 mm，这支解不能直接使用。正肘角解恰好是整度，可以通过同一检查。'}
   ],
   quiz:[
    {question:'目标 (40, 0) mm，肩角 ±180°，肘角 ±150°。求解器应报告什么？',options:['两杆长度不可能组成该三角形','有两支可执行解','肩角一定超出 180°','几何有解，但肘角超限'],answer:3,hint:'把 40 mm 与纯几何内圈和带限位内圈分别比较。',explain:'40 大于 30，同时小于 61.594。存在几何解，但两支肘角的绝对值都超过 150°。'},
    {question:'目标为 (220, 0) mm，程序直接把 c 截到 1，返回 (0°, 0°)。哪条检查能发现错误？',options:['检查正算后到目标的距离是否小于 0.5 mm','检查两个关节角是否非负','检查角度是不是整数'],answer:0,hint:'算两个关节都为 0° 时的末端坐标。',explain:'伸直姿态只能到 (210, 0)，与目标相差 10 mm。程序应先拒绝几何无解的目标，再用正算误差兜底。'}
   ]},
  {title:'选择分支，识别接近奇异的姿态',minutes:13,refs:[2,3,4],
   intro:'一条轨迹的相邻目标只差几毫米，肘关节有时却要大幅转动。分别检查求解器是否跳到了另一支解，以及当前姿态是否接近伸直。',
   sections:[
    {heading:'先排除不合格解，再比较转角',text:'上一个姿态是 (68°, −86°)，下一个目标是 (120, 90) mm。忽略整度误差，两个关节转动一度的代价相同。正支代价为 |0 − 68| + |90 + 86| = 244°，负支约为 5.74° + 4° = 9.74°。逐帧选代价较小者是一种局部策略，不能保证整条轨迹最优。',code:'def cost(pose, last):\n    return sum(abs(a - b) for a, b in zip(pose, last))\n\n# valid 已经过限位与误差检查\nchoice = min(valid, key=lambda q: cost(q, last)) if valid else None'},
    {heading:'考虑关节的实际行程',text:'如果有硬限位，从 +179° 到 −179° 直接穿过 +180° 会越限。对本模型的角度指令，应比较在允许区间里的行程，不能把 358° 一律改成 2°。本实验将肩角统一显示在 (−180°, 180°] 内。若设备允许两个端点指令，比较代价时也要考虑 −180° 的等价表示。'},
    {heading:'沿 X 轴伸直后，为什么 X 坐标难以改变',text:'对位置公式求时间导数，得到连接关节角速度与末端速度的矩阵 J，称为雅可比矩阵。每一列表示单独转动一个关节产生的瞬时速度方向和大小。两杆沿 X 轴伸直时，两列都只指向 Y 方向，沿 X 轴的瞬时速度为零。此时矩阵降秩，称为奇异姿态。',code:'角速度用 rad/s，令 u = a + b\nJ = [ −120 sin a − 90 sin u,  −90 sin u ]\n    [  120 cos a + 90 cos u,   90 cos u ]\n[ẋ, ẏ]ᵀ = J [ȧ, ḃ]ᵀ\ndet J = 120 × 90 × sin b'},
    {heading:'给轨迹留出余量',text:'把面积缩放量 |det J| 除以两杆长度之积，得到指标 m = |sin b|。当肘部逐渐伸直，m 趋近 0，速度椭圆变扁。为练习边界测试，设定 m ≥ 0.5。这个阈值只用于本题。判断时用完整精度，最后再格式化。例如 m = 0.49977 即使显示成 0.50 也不能通过。'}
   ],
   quiz:[
    {question:'上个姿态为 (10°, 70°)，下一目标是 (120, 90) mm。两支都满足精度要求。按两关节转角绝对值之和，应该选哪支？',options:['约 (73.74°, −90°)','两支转动代价相同','(0°, 90°)'],answer:2,hint:'分别算两组角与上一姿态的两个差值，再把绝对值相加。',explain:'正支为 10° + 20° = 30°，负支约为 63.74° + 160° = 223.74°。本次选正支。'},
    {question:'机械臂在 (210, 0) mm 处完全伸直。忽略限速，哪种瞬时速度无法由有限的关节角速度产生？',options:['沿 Y 轴正向','沿 X 轴负向','沿 Y 轴负向'],answer:1,hint:'把 a 和 b 都设为 0，观察 J 的第一行。',explain:'第一行全是零，所以 ẋ 必为零。关节弯曲后可以到达更近的点，但从这一姿态出发的瞬时径向速度为零。'}
   ]}
 ];


 const rad=Math.PI/180,inner=Math.sqrt(22500+21600*Math.cos(150*rad));
 const f=(n,k=2)=>(Math.abs(n)<.5/10**k?0:n).toFixed(k);
 const fk=(a,b)=>{const ex=120*Math.cos(a*rad),ey=120*Math.sin(a*rad);return {ex,ey,x:ex+90*Math.cos((a+b)*rad),y:ey+90*Math.sin((a+b)*rad)}};
 function solve(x,y){
  const r=Math.hypot(x,y),c=(x*x+y*y-22500)/21600;
  if(Math.abs(c)>1+1e-12)return {code:'outside',r,c,branches:[]};
  const angle=Math.acos(Math.max(-1,Math.min(1,c)));
  const branches=(angle===0||angle===Math.PI?[angle]:[angle,-angle]).map(v=>{
   const phi=Math.atan2(y,x)-Math.atan2(90*Math.sin(v),120+90*Math.cos(v));
   const p=Math.atan2(Math.sin(phi),Math.cos(phi))/rad;
   const a=Math.abs(p+180)<1e-10?180:p,b=v/rad,u=fk(a,b),rounded=fk(Math.round(a),Math.round(b));
   return {a,b,u,rounded,error:Math.hypot(u.x-x,u.y-y),errInt:Math.hypot(rounded.x-x,rounded.y-y),cost:Math.abs(a-68)+Math.abs(b+86)};
  });
  return {r,c,branches,m:Math.abs(Math.sin(angle)),code:angle/rad>150+1e-9?'limit':angle===0?'singular':'valid'};
 }
 const tasks=[
  ['选支','上一帧为 (68°, −86°)。目标 (120, 90) mm，按连续角选取两关节转动总量较小的一支。','切换正、负肘角，比较两支解到上一帧的转角总和。'],
  ['限位','自己找一个目标。它能组成两种几何姿态，但两支都被肘角限位挡住。','令 Y = 0，在折叠半径和限位半径之间逐步改变 X。'],
  ['边界','令 Y = 0。沿 X 正向，找出满足 m ≥ 0.5 的最远整毫米位置。用未取整的关节角判断。','从伸直点往回试。每次减 1 mm，直到指标刚好回到阈值以上。']
 ];
 function check(n,p){
  const z=solve(p.x,p.y);
  if(n===0){
   if(p.x!==120||p.y!==90)return '请先点击「装配点」，把目标放回 (120, 90)。';
   if(!p.branch)return '这支解的转角总和更大，试试另一支。';
  }else if(n===1){
   if(z.code==='outside')return '当前连三角形都无法组成，请先让半径大于 30 且小于 210 mm。';
   if(z.branches.length<2)return '两个分支已经重合。再试稍大一点的半径。';
   if(z.code!=='limit')return '当前肘角仍在允许范围内，请向中心再靠近一些。';
  }else{
   if(p.y!==0||p.x<=0)return '把 Y 设成 0，X 取正数。';
   if(z.code==='limit'||z.code==='outside')return '该点不可用。试试让两杆接近伸直。';
   if(z.m<.5)return '指标低于 0.5，请往回收一点。';
   if(solve(p.x+1,0).m>=.5)return '此处满足阈值，还可以再多伸出至少 1 mm。';
  }
  return '';
 }
 function point(p){
  return p&&[p.x,p.y].every(v=>Number.isInteger(v)&&Math.abs(v)<=220)?{x:p.x,y:p.y,branch:p.branch===1?1:0}:null;
 }
 function clean(raw){
  const p=point(raw);if(!p)return null;
  const passed=tasks.map((_,i)=>{const a=point(raw.passed?.[i]);return a&&!check(i,a)?a:null});
  const done=passed.every(Boolean),summary=done?`逆运动学三项通过。装配点采用负肘角，转角总和 9.74°。限位样本 (${passed[1].x}, ${passed[1].y}) mm，指标不低于 0.5 时最远整毫米位置为 ${passed[2].x} mm。`:`逆运动学已通过 ${passed.filter(Boolean).length} / 3 项。`;
  return {...p,passed,task:[0,1,2].includes(raw.task)?raw.task:0,done,summary};
 }
 function arm(b,dim,over){
  const color=over?'#ffb478':dim?'#80b3f8':'#bcf751',p=b.u;
  const path=`M0 0L${p.ex} ${-p.ey}L${p.x} ${-p.y}`;
  if(dim)return `<path d="${path}" fill="none" stroke="${color}" stroke-width="5" stroke-dasharray="8 5"/><circle cx="${p.ex}" cy="${-p.ey}" r="8" fill="#1b2936" stroke="${color}" stroke-width="3"/>`;
  return `<g fill="none" stroke-linejoin="round"><path d="${path}" stroke="#0c1114" stroke-width="24"/><path d="${path}" stroke="${color}" stroke-width="19"/><path d="${path}" stroke="#374146" stroke-width="14"/><path d="${path}" stroke="#dbe2ed" stroke-width="4"/></g>
  ${[[p.ex,-p.ey,14],[0,0,18]].map(([x,y,r])=>`<g transform="translate(${x} ${y})"><circle r="${r}" fill="#273033" stroke="${color}" stroke-width="3"/><circle r="${r-6}" stroke="#92a3ac" fill="#0d1417" stroke-width="2"/><circle r="3" fill="${color}"/></g>`).join('')}`;
 }
 function scene(p,z,i){
  const ticks=[-200,-150,-100,-50,0,50,100,150,200];
  const tone=z.code==='outside'||z.code==='limit'?'#ffad7a':'#bcf751';
  return `<rect width="490" height="490" x="-245" y="-245" fill="#101519"/>
  <circle r="210" fill="#1b2a25" stroke="#688b70" stroke-width="1.6"/>
  <circle r="${inner}" fill="#402c22" stroke="#ffa668" stroke-dasharray="5 4"/>
  <circle r="30" fill="#101519" stroke="#735d53"/>
  ${ticks.map(v=>`<path d="M${v} -220v440M-220 ${v}h440" stroke="${v?'#96a8b621':'#879498aa'}" stroke-width="${v?1:1.5}"/>${v%100||!v?'':`<g fill="#a4b4bf" font-size="15"><text x="${v}" y="20" text-anchor="middle">${v}</text><text x="-7" y="${-v+5}" text-anchor="end">${v}</text></g>`}`).join('')}
  <g fill="#bac5c8" font-size="16"><text x="223" y="5">X</text><text x="-5" y="-224">Y</text></g>
  <path d="M0 0L${p.x} ${-p.y}" stroke="#ccd9d7" stroke-dasharray="4 6"/>
  ${z.branches.length===2?arm(z.branches[1-i],true,z.code==='limit'):''}
  ${z.branches.length?arm(z.branches[i],false,z.code==='limit'):'<circle r="6" fill="#cfd7da"/>'}
  <g transform="translate(${p.x} ${-p.y})"><circle r="11" fill="#121819" stroke="${tone}" stroke-width="2"/><path d="M-16 0H16M0-16V16" stroke="${tone}" stroke-width="2"/><circle r="3" fill="white"/></g>`;
 }
 function mount(root,previous,save){
  let state=clean(previous)||clean({x:120,y:90}),dirty=false;
  const get=s=>root.querySelector(s);
  root.innerHTML=`<div class="ik-kit">
  <div class="ik-training"><div class="ik-row"><b>逆解挑战 <span data-count></span></b><div data-tabs></div></div>
   <p data-task></p><details><summary>需要提示</summary><p data-hint></p></details></div>
  <div class="ik-split"><section class="ik-board">
   <div class="ik-row"><b>平面工作空间</b><span>单位 mm · 点选落点</span></div>
   <svg data-map viewBox="-245 -245 490 490" aria-label="平面机械臂逆解" role="img"></svg>
   <div class="ik-key"><span>可达区</span><span>肘角超限区</span><span>另一支解</span></div>
   <p>两杆长 120 和 90 mm。肩角 ±180°，肘角 ±150°。图中只约束位置，橙色杆展示越限的理论姿态。</p>
  </section>
  <section class="ik-console">
   <div class="ik-row"><b>目标坐标</b><span>整毫米 · ±220</span></div>
   <form data-form><label>X <input aria-label="目标 X 坐标" inputmode="text" maxlength="8" data-x></label><label>Y <input aria-label="目标 Y 坐标" inputmode="text" maxlength="8" data-y></label><button type="submit">求解</button></form>
   <div class="ik-presets"><button data-pair="120,90">装配点</button><button data-pair="210,0">完全伸直</button><button data-pair="220,0">超出臂长</button></div>
   <div class="ik-read" data-read role="status"></div>
   <div class="ik-options" data-candidates></div>
   <div data-result></div>
   <div class="ik-row ik-actions"><button data-check>验证当前挑战</button><button data-csv>导出解集 CSV</button></div>
   <div class="ik-reply" role="status" data-msg></div>
  </section></div></div>`;
  const fieldX=get('[data-x]'),fieldY=get('[data-y]'),reply=get('[data-msg]'),map=get('[data-map]');
  function draw(){
   dirty=false;
   const {x,y,passed,task,branch}=state,z=solve(x,y),i=branch&&z.branches.length===2?1:0,a=z.branches[i],over=z.code==='limit';
   const tag={valid:'两支有效解',outside:'几何无解',limit:'肘角越限',singular:'唯一解 · 奇异'}[z.code];
   const note={outside:z.r<30?'半径小于 30 mm，两杆完全折叠也到不了。':'半径超过 210 mm，沿原点方向移近。',limit:`需要弯曲 ${f(Math.abs(a?.b??0))}°，超过 150°。把半径增至至少 ${f(inner,4)} mm。`,valid:'',singular:'两支重合，无法产生径向瞬时速度。'}[z.code];
   fieldX.value=x;fieldY.value=y;map.innerHTML=scene(state,z,i);map.setAttribute('aria-label',`目标 (${x}, ${y}) 毫米，${tag}。${note}`);
   get('[data-read]').innerHTML=`<b class="${over||!a?'ik-warn':''}">${tag}</b><span>半径 ${f(z.r)} mm</span><p>cos b = ${f(z.c,5)}${a?'　m = '+f(z.m,5):''}</p>${note?`<p>${note}</p>`:''}`;
   get('[data-candidates]').innerHTML=z.branches.map((b,k)=>`<button aria-pressed="${i===k}" data-index="${k}"><b>${z.branches.length===1?'合并解':k?'负肘角':'正肘角'}</b><span>肩 ${f(b.a)}°</span><span>肘 ${f(b.b)}°</span></button>`).join('');
   get('[data-result]').innerHTML=!a||over?'<p>没有符合关节限制的姿态，跳过整度复核。</p>':`<div><span>正算误差</span><b>${f(a.error,5)} mm</b></div><div><span>整度指令</span><b>(${Math.round(a.a)}°, ${Math.round(a.b)}°)</b></div><div><span>取整后误差</span><b>${f(a.errInt,3)} mm</b></div><div><span>从 (68°, −86°) 转动</span><b>${f(a.cost)}°</b></div><p>m = |sin b|。计算指标和转角时保留连续角。</p>`;
   get('[data-count]').textContent=`${passed.filter(Boolean).length} / 3`;
   get('[data-tabs]').innerHTML=tasks.map((t,k)=>`<button data-taskid="${k}" aria-pressed="${k===task}">${passed[k]?'✓ ':''}${t[0]}</button>`).join('');
   get('[data-task]').textContent=tasks[task][1];get('[data-hint]').textContent=tasks[task][2];
   get('[data-check]').textContent=passed[task]&&!state.done?'下一项挑战':'验证当前挑战';
   reply.textContent=state.done?'三项挑战均已通过，可继续选点试验。':'';
  }
  function update(changes){state=clean({...state,...changes});draw();save(state)}
  function submit(){
   const num=el=>{const s=el.value.trim().replace(/[０-９－＋]/g,t=>String.fromCharCode(t.charCodeAt(0)-65248)).replace(/−/g,'-');return /^[+-]?\d+$/.test(s)?+s:NaN};
   const x=num(fieldX),y=num(fieldY);
   if(!point({x,y})){reply.textContent='请输入 −220 到 220 之间的整数。当前图保留上一次求解结果。';return false}
   update({x,y});return true;
  }
  get('[data-form]').onsubmit=e=>{e.preventDefault();submit()};
  fieldX.oninput=fieldY.oninput=()=>{dirty=true;reply.textContent='坐标已改动。点「求解」或按回车更新图形。'};
  map.onclick=e=>{
   const mat=map.getScreenCTM();if(!mat)return;
   const pt=map.createSVGPoint();pt.x=e.clientX;pt.y=e.clientY;
   const p=pt.matrixTransform(mat.inverse()),fit=v=>Math.min(220,Math.max(-220,Math.round(v)));
   update({x:fit(p.x),y:fit(-p.y)});
  };
  function click(e){
   const b=e.target.closest('button');if(!b)return;
   const d=b.dataset;
   if(d.pair){const [x,y]=d.pair.split(',').map(Number);update({x,y});return}
   if(d.taskid!=null){
    get('details').open=false;update({task:+d.taskid});
    get(`[data-taskid="${state.task}"]`).focus?.({preventScroll:true});return;
   }
   if(d.index==null&&d.check==null&&d.csv==null)return;
   if(dirty&&!submit())return;
   if(d.index!=null){
    update({branch:+d.index});
    (get(`[data-index="${state.branch}"]`)||get('[data-index]')||fieldX).focus?.({preventScroll:true});return;
   }
   const {x,y,task,passed,branch}=state,z=solve(x,y);
   if(d.check!=null){
    if(!state.done&&passed[task]){
     get('details').open=false;update({task:passed.findIndex(v=>!v)});
     get(`[data-taskid="${state.task}"]`).focus?.();return;
    }
    const fail=check(task,state);if(fail){reply.textContent=fail;return}
    const next=passed.slice();next[task]={x,y,branch};update({passed:next});
    reply.textContent=state.done?state.summary:`${tasks[task][0]}通过。${['负支只需转动 9.74°。','两支解都越过肘角限制。','再多 1 mm 就低于阈值。'][task]}`;return;
   }
   if(d.csv!=null){
    const a=['目标X_mm','目标Y_mm','半径_mm','状态','肩角_deg','肘角_deg','指标m','正算误差_mm','整度误差_mm','选中'];
    const rows=z.branches.map((b,i)=>[x,y,z.r,z.code,b.a,b.b,z.m,b.error,b.errInt,i===(z.branches.length===1?0:branch)?1:0]);
    csvFile('逆运动学_当前解集.csv',a,rows.length?rows:[[x,y,z.r,z.code,'','','','','','']]);
   }
  }
  root.addEventListener('click',click);draw();
  return ()=>{root.removeEventListener('click',click);get('[data-form]').onsubmit=fieldX.oninput=fieldY.oninput=map.onclick=null};
 }
 window.topicIK={id:'ik',track:'robot',title:'机械臂逆运动学',brief:'已知落点，反求肩角与肘角。比较两种姿态，验证越限、取整与奇异性。',labTitle:'双解与关节限位',minutes:15,skills:['逆运动学','关节限位','雅可比矩阵'],sources,lessons,clean,mount,model:{solve,fk,inner,check}};

})();
