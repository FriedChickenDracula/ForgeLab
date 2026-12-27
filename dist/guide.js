'use strict';
window.GuideDesk=(()=>{
 const sklearn='https://scikit-learn.org/stable/';
 const matrix='https://www.nasa.gov/reference/appendix-d-requirements-verification-matrix/';
 const practice=[
  {
   slug:'labels',unit:'aiml/0',title:'手里只有振动记录，能直接训练故障分类器吗？',
   terms:['监督学习','无监督','监督训练','标签','聚类','标注','没标签','分类与聚类'],
   body:'先查表里有没有可信的目标标签。监督学习用样本特征和已知目标学习映射。工栈的近邻分类器需要知道训练窗口是否故障。无监督学习可在没有故障标签时，按特征相似性聚类。某一簇可能只是转速相近的一批设备，要与检修记录核对后才能解释为故障。',
   tryIt:'在设备诊断的「识别泄漏」里查看 B23-1 最近的 3 个邻居，遮住检修标签，比较哪些步骤依然能做、哪一步会停下来。',
   question:'能算出邻居距离，是否就能计算故障票占比？',answer:'不能。距离由特征决定，计算故障票还要读出邻居的目标标签。未知标签不能直接当作正常。',
   source:'scikit-learn · 输入特征与目标值',url:sklearn+'getting_started.html'
  },
  {
   slug:'generalization',unit:'aiml/1',title:'训练分数很高，换一批设备为什么就失准了？',
   terms:['泛化','过拟合','欠拟合','训练准确率','训练误差','训练分数','换设备','换一台设备','测试集','验证集'],
   body:'训练得分高、独立验证得分低是过拟合的信号，也可能来自数据泄漏、工况变化或标注口径不同。先检查训练和验证是否来自同一批设备，再看各批故障比例，最后只用训练与验证数据选择特征和参数。反复依据封存测试结果改模型，会失去独立评估的依据。',
   tryIt:'在「识别泄漏」中比较逐行与整批划分的漏检和误报次数。完成判断后进入「训练与调参」，保持按批划分，只改 k 再训练一次，记录两次变化。',
   question:'两种划分的分数不同，能否仅凭这一点断言模型过拟合？',answer:'不能。划分方法同时改变了训练与验证样本之间的相似程度。还需在一致划分下比较训练和验证分数，并检查异常批次。',
   source:'scikit-learn · 验证曲线与学习曲线',url:sklearn+'modules/learning_curve.html'
  },
  {
   slug:'train-only',unit:'aiml/1',title:'归一化应该放在拆分数据之前还是之后？',
   terms:['全体数据','归一化','标准化','预处理','均值','泄漏','数据泄露','划分','训练集','测试集'],
   body:'凡是要从数据估计的量，都应在拆分以后仅用训练样本计算。以标准化为例，只用训练样本求均值和标准差，再用同一对参数变换验证集与测试集。交叉验证时每折重新估计。即使不看标签，使用全部数据计算统计量也会让留出的样本参与训练准备。',
   tryIt:'取训练样本 2、4 和验证样本 30，先只减训练均值，再试三者一起算均值。观察验证值是否改变了两个训练输入。',
   question:'训练样本和全体样本的均值各是多少？',answer:'训练均值为 3，全体均值为 12。若提前用 12 做中心化，训练样本会从 −1、1 变成 −10、−8。',
   source:'scikit-learn · 数据泄漏与预处理',url:sklearn+'common_pitfalls.html'
  },
  {
   slug:'rare-events',unit:'aiml/2',title:'故障很少时，99% 准确率意味着什么？',
   terms:['99%','类别不平衡','类不平衡','样本不平衡','全猜','全部正常','全判正常','故障率','准确率','召回率','少数类'],
   body:'100 条记录里有 1 条故障。模型全判正常，准确率仍有 99%，但它一次故障都没找到。以故障为正类，召回率是检出的故障数除以实际故障总数，此时为 0。没有任何阳性预测时，精确率分母为零，应说明处理约定。评估还应看误报与漏报各自的代价。',
   tryIt:'在「训练与调参」中训练一次，展开 17 个阈值的对照表。先算一遍每次漏检损失 4 点、每次误报损失 1 点时的总损失，再点「4 点」核对。',
   question:'模型漏掉 2 次故障，检出 8 次，另有 4 次误报。故障召回率是多少？',answer:'8 ÷ (8 + 2) = 80%。误报不计入召回率的分母，但会影响精确率和总代价。',
   source:'scikit-learn · 分类指标',url:sklearn+'modules/model_evaluation.html'
  }
 ];
 practice.push(
  {slug:'readme',unit:'aicoach/1',title:'换一台电脑，别人如何复跑我的 Python 项目？',terms:['readme','依赖','安装环境','复现步骤','跑不起来','运行命令','操作系统版本','解压','复跑'],
   body:'README 先写项目目标和边界，再写目录、运行环境与版本、依赖、启动命令、最小输入、预期输出以及常见失败。工栈交付包解压后，在包含 verify.py 的目录运行 python verify.py。请先检查源码，只运行可信文件。若加过第三方模块，还要标明依赖与安装方法。',
   tryIt:'进入工业项目的「在线编程」，打开「自测」，将一条用例加入用例集。在「项目交付包」勾选自测材料，解压到空目录，按 README 运行并核对输出。',question:'改过函数后，导出时的 results.json 能证明新代码通过吗？',
   answer:'不能。它仅表示导出时的浏览器记录，应该重新运行当前代码，并记录新的版本、输入与结果。',
   source:'GitHub Docs · README 中应该写些什么',url:'https://docs.github.com/en/repositories/managing-your-repositorys-settings-and-features/customizing-your-repository/about-readmes',dest:'docs/industrial',exercise:'studio/industrial/bench'},
  {slug:'experiment-notes',unit:'aicoach/2',title:'实验报告除了截图，还要交付哪些证据？',
   terms:['实验报告','交付文档','工程文档','实验记录','截图','验收依据','测试记录','证据链','需求追溯'],
   body:'建议从实验目标和条件写起。给需求编号，记下程序版本、参数、输入来源，再列出复现步骤、预期、实测结果与差异分析。每个结论都要能回到某条输出。工栈的工程文档工作台提供两条需求和三种用例，便于按编号复核。',
   tryIt:'用连续两次过温的告警项目做一条边界用例，另写一条丢样用例。运行程序后分别记录输入序列、状态变化、事件秒数和通过依据。',
   question:'报告只有一张“通过”的截图，复核人还缺什么？',answer:'至少缺版本、复现步骤、输入、独立推导的预期和可核对的实际输出。截图可以辅助说明界面状态。',
   source:'NASA · 需求验证矩阵示例',url:matrix,dest:'docs/industrial'},
  {slug:'ai-disagreement',unit:'aicoach/2',title:'两个模型给出相反结论，报告里该写哪一个？',
   terms:['相反','冲突','两个模型','两个答案','不同模型','两个大模型','两个AI','两个助手','说法相反','结论相反','大模型','意见不一','不一致','人工复核','相信','核查原文'],
   body:'先写出两种说法各自依赖的假设。查证原始手册的适用版本、单位与边界，再选一个让两种说法产生不同预测的输入。独立推导、运行、保存日志，对照后写明采纳理由。证据不足时保留分歧和缺失条件，不能用投票替代验证。',
   tryIt:'在 CAN 实验的「过期边界」中依次查看 40、60、80 ms 的记录。核对各行 ID 和长度，对比“收到任何帧就刷新时间”与“收到完整目标帧才刷新时间”的预测。',
   question:'两份答案对同一条日志都能解释，下一步应该做什么？',answer:'明确两种假设在哪种输入下会分歧。加入能区分它们的记录，保持其他条件一致，再对照手册和运行输出。',
   source:'NASA · 用可验证条件组织需求与证据',url:matrix,dest:'workshop/can'},
  {slug:'counterexample',unit:'aicoach/1',title:'怎样验证 AI 写的程序真的满足需求？',
   terms:['ai写','ai帮忙写','ai帮我写','大模型写','ai编程结果','ai生成的','验证ai','生成代码','写的程序','代码能不能用','代码真能用','验证代码','反例','单元测试','审查代码','验证程序'],
   body:'先独立写清函数接收什么、返回什么、单位和边界如何处理。再试正常输入、刚好到界的输入、刚越界的输入。对每例先写预期，再执行并保存实际结果。构造反例时优先选能区分两种实现的值。通过有限样本只说明这些用例符合预期。',
   tryIt:'到 AI 代码审查实验，用不整除的占空比和频率测试 PWM 换算，修订后重跑全部样本，保留至少一条原程序失败的证据。',
   question:'只用端点 0% 和 100% 能证明所有舍入规则都正确吗？',answer:'不能。追加一个需要取整的中间值，尤其是半格附近，再比较两侧结果。',
   source:'NASA · 需求与验证方法',url:matrix,dest:'workshop/aicoach'}
 );
 const illinois='https://motion.cs.illinois.edu/RoboticSystems/';
 const modern='https://modernrobotics.northwestern.edu/nu-gm-book-resource/';
 const math='https://docs.python.org/zh-cn/3/library/math.html';
 practice.push(
  {slug:'arm-angles',unit:'robot/1',title:'机械臂转了 90 度，为什么 Python 算出的方向不对？',
   terms:['度和弧度','角度制','弧度制','弧度','radians','sin(90)','cos(90)','90度','机械臂','三角函数'],
   body:'工栈的输入框用度，Python 的 sin、cos 接收弧度。把 90 直接传进去，函数会按 90 弧度算。把接口单位写进变量名，在输入处用 math.radians 转一次，在内部统一用弧度，最后用 math.degrees 把角度输出给人看。',
   tryIt:'让两杆伸直，肩角依次设为 0°、90°、−90°。先在纸上标出三个落点，再用实验台核对正负号。',
   question:'肩角为 −90°，肘角为 0°，总长 210 mm。末端的 y 是多少？',
   answer:'−210 mm。−90° 对应 −π/2 弧度，正弦为 −1。屏幕绘制时纵轴再翻转，不改变物理坐标。',
   source:'Python · 角度转换与三角函数',url:math+'#math.radians'},
  {slug:'arm-relative',unit:'robot/2',title:'只改肩角，第二根杆的方向为什么跟着变？',
   terms:['相对角','绝对角','第二杆','第二根杆','肩角','肘角','坐标叠加','前向运动学','正运动学'],
   body:'肘关节测得的是第二杆相对第一杆的转角。肩角为 a、肘角为 b 时，第二杆对固定水平轴的方向是 a + b。把两段位移向量相加得到末端位置。只把 b 代入三角函数，会把肘部误当成一套方向不变的基座。',
   tryIt:'先把两个角都置零，保持肘角不动，肩角转 60°。接着只把肘角改成 −60°，比较两次第二杆和水平线的夹角。',
   question:'最后一个姿态里，末端比肘部向右多出多少毫米？',
   answer:'90 mm。第二杆的绝对角度为 0°，整段长度都投影在水平轴上。',
   source:'Illinois · 平面二连杆的正运动学',url:illinois+'Kinematics.html'},
  {slug:'arm-inner',unit:'robot/3',title:'目标离基座很近，机械臂反而够不到？',
   terms:['可达范围','够不到','不可达','内圈','到原点','末端到原点','能到原点','末端能到','最小半径','最大半径','内半径','外半径','二连杆','工作空间','关节限位','越限','折叠','基座','最近距离'],
   body:'杆长 120 和 90 mm。完全伸直时半径为 210 mm，理想的完全折叠半径为 30 mm。教学模型的肘角只能到 ±150°，因此最小半径变成 √(22500 + 21600 cos 150°)，约 61.59 mm。先判断三角形是否存在，再判断关节角能否执行。',
   tryIt:'进入逆解实验，令 y 为 0，分别代入 x = 25、55、100 mm。观察求解状态和肘角的变化。',
   question:'若只把允许的肘角范围放宽到 ±180°，上述哪一个原先失败的点将变得可达？',
   answer:'55 mm。25 mm 小于两杆长度之差，放开限位也无解。100 mm 在原限位下已可达。',
   source:'Modern Robotics §6.1 · 平面二连杆逆运动学',url:modern+'inverse-kinematics-of-open-chains/',dest:'workshop/ik'},
  {slug:'arm-quadrants',unit:'ik/0',title:'同一条直线上的相反方向，怎么防止算错象限？',
   terms:['atan2','atan','象限','反正切','方向角','x为0','除以零','负半轴','反算角度'],
   body:'把 y 除以 x 会丢掉两个分量各自的符号，x 为零时还会除零。用 math.atan2(y, x) 直接保留符号，求相对正 x 轴的方向角。目标方向还要扣除第二杆带来的偏转，才能得到肩角。如果两个分量都是零，先判断这个目标在模型里是否可达。',
   tryIt:'在逆解实验依次输入 (60, 80) 和 (−60, −80) mm，始终选择同一肘角分支。比较半径和两次肩角。',
   question:'两点 y/x 的值相同，目标方向相差多少？',
   answer:'180°。两向量长度相同、方向相反，同一肘角分支的偏转相同。肩角按整圈归一化后也相差 180°。',
   source:'Python · math.atan2 的参数和象限',url:math+'#math.atan2'},
  {slug:'arm-residual',unit:'ik/1',title:'逆解算出来再正算，为什么落点仍有偏差？',
   terms:['取整误差','取整','整度','四舍五入','量化误差','正算','逆解','残差','落点','位置误差'],
   body:'分别记录浮点角和发送给控制器的角度。先用浮点角正算，检查公式、单位与分支。再把取整后的角度代回相同公式，用两个落点到目标的距离判断误差来自哪里。两次都偏得很远，要先排查公式或坐标系。只有第二次偏差明显，再看角度分辨率。',
   tryIt:'输入 (110, 90) mm，切换两种肘姿，比较连续角与整度角对应的落点误差。再换成 (120, 90) mm，观察是否有一支能精确落点。',
   question:'验收要求落点误差不超过 1 mm。浮点解误差接近 0，实际下发指令对应误差为 1.3 mm，合格吗？',
   answer:'不合格。验收要核对最终可执行的指令。可以换分支或检查附近整度组合，并对每组重新判定限位和落点。',
   source:'Illinois · 逆运动学的候选解与约束',url:illinois+'InverseKinematics.html'},
  {slug:'arm-singularity',unit:'ik/2',title:'手臂完全伸直能到达目标，为什么还要提示奇异？',
   terms:['奇异点','奇异性','奇异','伸直','雅可比','jacobian','速度椭圆','丢失方向','瞬时速度','降秩'],
   body:'让两根杆沿水平轴完全伸直。此时肩和肘做很小的转动，两者给末端带来的瞬时速度都沿竖直方向。雅可比矩阵的两列共线，失去了独立控制水平速度的能力。落点可达和能在该点沿任意方向产生瞬时速度是两个不同的条件。',
   tryIt:'让 y 保持为 0，把 x 从 195 mm 增至 210 mm。观察肘角和实验中的指标 m = |sin b|。对照两支解怎样逐渐合并。',
   question:'此时关节继续活动，末端能否在一段时间之后回到离基座更近的位置？',
   answer:'可以。奇异描述的是当前姿态的一阶速度约束。关节弯曲后姿态变化，末端就能向内移动。',
   source:'Modern Robotics §5.3 · 奇异位形',url:modern+'5-3-singularities/'}
 );
 practice.push(
  {slug:'mqtt-exact',unit:'iot/0',dest:'lab/iot',title:'同一车间的多台设备发温度，怎样只收指定设备？',
   terms:['精确订阅','单设备','只订阅','指定设备','设备编号','只收一台','设备主题','订阅主题','主题设计','温度主题','只看一台','MQTT','一台设备'],
   body:'给每台设备一个固定的主题层级。两台设备分别向 shop/1/temp 和 shop/2/temp 发布读数。看板只订阅 shop/2/temp 时，第一台的消息不会匹配。若设备编号只写在消息体里，普通主题过滤器无法按编号选择。约定好大小写和分隔符。',
   tryIt:'到消息实验的「逐层检查一条主题」，将过滤器设为 shop/2/temp。依次输入 shop/1/temp 和 shop/2/temp，找到两次结果开始不同的层。再把过滤器的设备层换成 +。这里只验证匹配规则，不会发出消息。',
   examples:['设备 P 和 Q 发布 yard/P/rpm 与 yard/Q/rpm。只收 P 时用完整名称 yard/P/rpm，不使用通配符。','line/A/temp 与 line/a/temp 的第二层大小写不同。先在纸上画出三层，圈出两条路径分开的地方。'],
   question:'如果只订阅 shop/+/temp，shop/2/motor/temp 能匹配吗？',answer:'不能。+ 只替代一个层级，发布主题多了一层 motor。将过滤器换成 shop/2/+/temp 后才与这个四层主题匹配。',
   source:'OASIS · MQTT 3.1.1 主题名与过滤器，第 4.7 节',url:'https://docs.oasis-open.org/mqtt/mqtt/v3.1.1/os/mqtt-v3.1.1-os.html'},
  {slug:'log-minimum',unit:'aicoach/2',dest:'ai',title:'请 AI 看报错前，如何只保留必要线索？',
   terms:['日志脱敏','最小复现','脱敏日志','打码','隐私','报错日志','日志给模型','匿名化','日志能发吗','外发','日志清理','给AI看日志'],
   body:'先确认单位是否允许外发、使用哪种工具和哪些字段。没有明确授权就改用虚构样本。删除口令、令牌和密钥，移除个人信息、内部地址与客户内容。设备名可换成稳定代号，时间改为相对间隔，只保留复现必需的版本、错误码、事件顺序与单位。识别规则可能漏掉敏感内容，发送前仍要人工复核。',
   tryIt:'只处理这段虚构记录。第 0 ms，设备 A 开始读数。第 300 ms，A 超时 E07。第 500 ms，A 重试成功。写一条提问，要求模型给出两种解释和一项能区分它们的本机测试。不要加入真实数据。',
   examples:['两条事件来自同一台设备时，保持同一个虚构代号，方便还原先后关系。','只需说明两次读数相差 50 ms 时，时间轴可以从 0 ms 开始，不写具体班次和日期。'],
   question:'直接把设备名换成星号，再贴出原始请求头，是否足够？',answer:'不够。请求头可能携带令牌或标识。应先核对授权和必要性，删除整段无关请求头，再用合成数据复现。',
   source:'OWASP · 日志记录指南，排除不宜记录的数据',url:'https://cheatsheetseries.owasp.org/cheatsheets/Logging_Cheat_Sheet.html#data-to-exclude'}
 );
 const all=()=>[...(window.FieldGuides||[]),...(window.PracticalGuides||[]),...practice,...(window.CodeGuides||[]),...(window.SoftwareGuides||[]),...(window.ProfessionalGuides||[]),...(window.WheelLab?.guides||[])];
 const keyOf=v=>v.unit.split('/')[0];
 const groupOf=v=>['aiml','aicoach'].includes(keyOf(v))?'ai':topicOf(keyOf(v))?.track||keyOf(v);
 const normalize=text=>String(text||'').slice(0,220).normalize('NFKC').toLowerCase()
   .replace(/数据泄露/g,'数据泄漏').replace(/归一化|标准化/g,'归一化')
   .replace(/硬件手册|芯片手册/g,'手册').replace(/测温探头|温度探头/g,'传感器')
   .replace(/终结电阻|匹配电阻|终端电阻/g,'终端电阻').replace(/计时周期|采样间隔/g,'采样周期')
   .replace(/按纽|按钮|键帽/g,'按键').replace(/指示灯|小灯|发光二极管/g,'led')
   .replace(/脉宽调制/g,'pwm').replace(/去抖(动)?|防抖/g,'消抖').replace(/机器手臂|机械手臂/g,'机械臂')
   .replace(/站址|从站地址/g,'站号').replace(/站点|站内/g,'站内')
   .replace(/[\s、：，。？:,.!?（）()]/g,'');
 // Route requests for a specific activity before ambiguous words like
 // "speed", "timer", or "controller" can select a different experiment.
 function focus(query){
  const q=normalize(query);
  if(!q||/代写|正确选项|标准答案|给出答案|交作业|绕过|真机|安全保护/.test(q))return;
  if(/mqtt|订阅|主题|消息/.test(q)&&/一台|两台|多台|设备|[0-9一二两]号/.test(q)&&/主题设计|谁能|只.*收|只.*看|只.*订|只.*匹配|具体哪台|按设备|指定|区分/.test(q)&&!/qos|延迟|断网|重发|保留|通配|重连/.test(q))return 'mqtt-exact';
  if(/日志|报错|记录/.test(q)&&/脱敏|打码|去标识|外发|匿名|隐私|发给ai|贴给|给模型|在线ai|传给ai|能不能发/.test(q))return 'log-minimum';
  if(/小车|差速|两轮|左右轮|左轮|右轮|轮式|移动底盘|巡线|循迹|循线/.test(q)&&!/机械臂|夹爪|二连杆/.test(q)){
   if(/巡线|循迹|循线|跟线|沿线|寻迹|循黑线/.test(q))return 'line-follow';
   if(/差速|两轮|轮距|轮速|原地转|原地旋转|左转|右转|转弯|转向|弧线|左右轮|左轮|右轮/.test(q))return 'wheel-turn';
  }
  if(/bug|缺陷|偶发|偶现|间歇|有时才/.test(q)&&/复现|重现|缺陷单|提单|报告|怎么写|上报|反馈|报错记录|问题单|提issue/.test(q))return 'bug-report';
  if(/响应|页面快|加载|耗时|延迟|速度|快一点|打开要快|性能需求/.test(q)&&/验收|需求|指标|测试标准|响应时间要求|可测|可验证|怎么写|怎么量化|怎么定义|量化|不明确/.test(q)&&!/plc|恒温|机械臂|阈值|温控|电机|加速|超调/.test(q))return 'response-time';
  if(/未声明|隐式声明|找不到函数|没有声明|没声明|函数不存在|未定义引用|undefinedreference|implicitdeclaration|undeclared|少引.{0,4}头文件|头文件.{0,9}(?:编译|缺失)/.test(q)&&/c语言|ai|大模型|sdk|编译|链接器|头文件|include|api|函数|库版本|gcc|main\.c/.test(q)&&!/python|javascript|java语言/.test(q))return 'sdk-symbol';
  if(/^(?:uart|串口)(?:解析|接收|数据解析)$/.test(q))return 'serial-contract';
  if(/串口|uart|串行/.test(q)&&/解[析码]|分包|拆包|分片|粘包|行尾|收发函数|数据帧|接收函数/.test(q)&&/ai|模型|契约|需求|明确|函数|c语言|接口|提示词|边界|测试用例/.test(q))return 'serial-contract';
  if(/按键|开关|按了|点了一下/.test(q)&&/多[记计次加]|只按.{0,5}(?:两|几|多|计数|累加)|重复[记计]|连加|多次触发|跳[了出]?好几|计数器.{0,6}(?:加|多)|连[击跳]|误触/.test(q)&&!/中断|阻塞|闪灯|同时亮/.test(q))return 'key-debounce';
 }
 const toolFor=slug=>!!(window.GuideLab?.index[slug]||(slug==='wheel-turn'&&window.WheelLab));
 function find(query,home){
  const q=normalize(query);
  const pick=focus(q);
  if(pick)return all().find(row=>row.slug===pick);
  if(!q||q.length<2||/提示词|正确选项|标准答案|给出答案|代写|交作业/.test(q))return null;
  const common=/^(?:机械臂|二连杆|控制器|gpio|can|pi|plc|mes|mqtt|pwm|adc|modbus|ai|led|输入|输出|按键|电平|标签|温度|手册|引脚|原理|开关|变化|状态|目标|频率|灯光|电阻|程序|代码|传感器|大模型|验证|实验|故障|数据|电压|接线|调节|计数|编号|标准|采样|训练集|测试集|超调|准确率|判断|信号|比例|积分)$/;
  const items=all();
  const exact=items.find(g=>normalize(g.title)===q);
  if(exact)return exact;
  // Combine the subsystem with a symptom. Delay and error alone are ambiguous.
  const by=slug=>items.find(g=>g.slug===slug);
  if(/plc|可编程控制器|输出映像/.test(q)&&/按钮|按键|输入|电机|信号|输出/.test(q)&&
     /慢|马上|没反应|立即|延后|延时|立刻|延迟|多久|晚一|反应时间|响应时间/.test(q)&&!/短脉冲|漏采|定时|计时|堵塞|堵料|互锁|去抖|消抖/.test(q))return by('plc-scan');
  if(/水温|炉温|温控|温度|加热|恒温|关断|余热/.test(q)&&/往上冲|还在升|继续上|冲过|过冲|超调|惯性|还会升|继续升|超过目标|还往上/.test(q)&&!/积分|kp|ki|\bpi\b/.test(q))return by('heat-lag');
  if(/训练|拟合/.test(q)&&/新工况|新的工况|换.{0,6}(?:设备|数据|机器|环境)|测试集|验证集|另一.{1,4}批|验证数据/.test(q)&&
     /失准|全错|失灵|很差|过拟合|全对|拟合不|不准|下降|跌|99%|100%|都对|准确率很低/.test(q))return by('generalization');
  if(/二连杆|连杆|臂长|两段臂|机械臂|机器人手臂/.test(q)&&/够得着|太近|够不|够到|半径|能到|可达|能否到|到得了|能碰|碰不|工作空间|范围|能摸|原点/.test(q)&&
     !/两种|两套|肘上|肘下|分支|取整|奇异|角度范围|关节范围/.test(q))return by('arm-inner');
  const table=items.map(g=>{
   const unique=[...new Set(g.terms.map(normalize))].filter(Boolean).sort((a,b)=>b.length-a.length);
   const hits=[];
   let score=0;
   for(const term of unique){
    if(!q.includes(term)||hits.some(t=>t.includes(term)))continue;
    if(/^[a-z]+$/.test(term)&&!new RegExp('(?:^|[^a-z])'+term+'(?:[^a-z]|$)').test(q))continue;
    hits.push(term);
    score+=common.test(term)?0.75:term.length>=4?4.5:term.length>=3?3:2;
   }
   if(hits.length&&keyOf(g)===home?.id)score+=.35;
   if(hits.length===1&&common.test(hits[0]))score=0;
   return {g,score,hits};
  }).sort((a,b)=>b.score-a.score);
  const top=table[0];
  if(!top||top.score<3||top.score<=table[1]?.score)return null;
  return top.g;
 }
 const groups={
  robot:'机器人 机械臂 二连杆 正运动学',ik:'机器人 机械臂 二连杆 逆解 逆运动学',
  embedded:'嵌入式 单片机',iot:'物联网 消息订阅',industrial:'工业软件',
  aiml:'机器学习 分类 设备诊断 模型训练 k近邻 knn',aicoach:'ai 助教 文档 代码审查',
  pi:'工业温控 比例积分 调参',mes:'生产追溯',can:'车载总线 报文 日志',adc:'模数转换 电压 采样',modbus:'寄存器 rtu'
 };
 function catalogMatch(g,input){
  const text=normalize(input);
  if(!text||g.terms.some(v=>normalize(v)===text))return true;
  const key=keyOf(g);
  const fields=[key,groups[key],g.title,...g.terms,g.body,g.tryIt,g.source].map(normalize);
  const words=String(input).normalize('NFKC').toLowerCase().split(/[\s，。？！,?！!]+/).filter(Boolean)
    .flatMap(piece=>normalize(piece).split(/([a-z]+[0-9]*)/)).filter(Boolean);
  return !words.length?false:words.every(token=>{
   if(/^[a-z]+\d*$/.test(token)){
    const re=new RegExp('(?:^|[^a-z])'+token+'(?![a-z])');
    return fields.some(field=>re.test(field));
   }
   if(fields.some(field=>field.includes(token)))return true;
   const name=/^(机械臂|二连杆|机器人|物联网|嵌入式|工业软件|机器学习|单片机|设备诊断|温控|总线|车载|传感器)(.+)$/.exec(token);
   return name&&name.slice(1).every(term=>fields.some(field=>field.includes(term)));
  });
 }
 const trackName=g=>groupOf(g)==='ai'?'AI 与文档':routes[groupOf(g)]?.name||'综合';
 function destinations(g){
  const [id,i]=g.unit.split('/');
  return {lesson:readPath(id,+i),title:moduleLessons(id)[i].title,work:g.exercise||g.dest||(g.slug==='uart-text'?'capture':null)||(/^(plc)/.test(g.slug)?'plc':topicOf(id)?'workshop/'+id:'lab/'+id)};
 }
 function tile(g){
  return `<a href="#guide/${g.slug}" class="gd-card panel"><small>${escapeText(trackName(g))} · ${escapeText(g.terms.slice(0,2).join(' / '))}</small><strong>${escapeText(g.title)}</strong><span>${toolFor(g.slug)?'改参数试算':'读解答，做推演'} ${icon('chev',16)}</span></a>`;
 }
 function preview(unit){
  const nearby=all().filter(v=>v.unit===unit);
  if(!nearby.length)return '';
  return `<details class="gd-near"><summary>${icon('help',17)}现场问答 · ${nearby.length} 个问题</summary><div>${nearby.map(g=>`<a href="#guide/${g.slug}">${escapeText(g.title)}</a>`).join('')}</div></details>`;
 }
 function show(key){
  const pages=all(),g=pages.find(g=>g.slug===key);
  if(!g){
   const filters=[['all','全部'],['tools','可试算'],...ids.map(id=>[id,routes[id].name]),['ai','AI 与文档']];
   frame(`${crumbs([['library','资料库'],[null,'现场问答']])}<div class="page-title"><div><h1>现场问答</h1>
    <p>${pages.length} 个调试问题。每篇附上依据和推演方法，先做一次判断，再打开核对。</p></div>
    ${action('coach','问助教','spark','secondary sm')}</div>
    <div class="gd-filters"><label class="searchbox">${icon('search',18)}<input aria-label="搜索现场问答" id="gdSearch" type="search" maxlength="100" placeholder="比如 过拟合、按键、终端电阻"></label>
    <div class="presets" role="group" aria-label="按方向筛选">${filters.map(([id,label])=>`<button type="button" data-gd="${id}">${label}</button>`).join('')}</div></div>
    <p class="gd-count" role="status"></p><div class="gd-grid"></div>`,'gd-page');
   const buttons=$$('[data-gd]',app),input=$('#gdSearch'),root=$('.gd-grid',app);
   let group=filters.find(([v])=>v===key)?.[0]||'all';
   const update=()=>{
    const list=pages.filter(g=>(group==='all'||groupOf(g)===group||group==='tools'&&toolFor(g.slug))&&catalogMatch(g,input.value));
    buttons.forEach(b=>b.setAttribute('aria-pressed',String(group===b.dataset.gd)));
    $('.gd-count',app).textContent=list.length?`${list.length} 个问题`:'没有匹配的问答，试试更短的术语或全站搜索。';
    root.innerHTML=list.length?list.map(tile).join(''):action('search','站内搜索','search','secondary sm');
   };
   input.oninput=update;
   buttons.forEach(b=>b.onclick=()=>{group=b.dataset.gd;update()});
   update();return;
  }
  const {lesson,title,work}=destinations(g),esc=escapeText;
  const more=pages.filter(p=>p!==g&&groupOf(p)===groupOf(g)).sort((a,b)=>Number(keyOf(b)===keyOf(g))-Number(keyOf(a)===keyOf(g))).slice(0,3);
  frame(`${crumbs([['library','资料库'],['guide','现场问答'],[null,trackName(g)]])}
   <div class="gd-layout"><article>
   <div class="kicker">${esc(g.terms.slice(0,3).join(' · '))}</div>
   <h1>${esc(g.title)}</h1><p>${esc(g.body)}</p>
   <section class="gd-try panel"><h2>${icon('flask',20)} 动手推演</h2><p>${esc(g.tryIt)}</p>
   <h3>${esc(g.question)}</h3>
   <details><summary>想好后核对</summary><p>${esc(g.answer)}</p></details></section>
   ${window.GuideLab?.card(g.slug)||window.WheelLab?.card(g.slug)||''}
   ${g.examples?.length?`<details class="gd-try panel"><summary>再看两组不同的例子</summary>${g.examples.map(v=>'<p>'+esc(v)+'</p>').join('')}</details>`:''}
   <div class="actions">${link(work,work.startsWith('docs/')?'打开工程文档':work.startsWith('studio/')?'进入项目自测':work.startsWith('ticket/')?'打开排障工单':work.startsWith('project/')?'打开编程项目':work==='capture'?'打开采集台':work==='ai'?'进入 AI 工坊':'进入相关练习','play')}${g.exercise&&g.dest?link(g.dest,'打开工程文档','note','secondary'):''}${link(lesson,'回到课程','book','secondary')}</div>
   ${!g.exercise&&!g.dest&&/^(lab|workshop)\//.test(work)?`<p class="gd-source">相关练习取自「${esc(title)}」所在课程。请在上方完成本题推演，练习中的设备和参数可能不同。</p>`:''}
   <p class="gd-source">参考原文　<a href="${esc(g.url)}" rel="noopener noreferrer" target="_blank">${esc(g.source)} ↗</a>${g.extraRef?`　<a href="${esc(g.extraRef[1])}" rel="noopener noreferrer" target="_blank">${esc(g.extraRef[0])} ↗</a>`:''}</p>
   <p class="gd-source">配套课程　<a href="#${lesson}">${esc(title)}</a></p>
   </article><aside>
    <h2>相关问题</h2>${more.map(tile).join('')}
    <a class="link" href="#guide">查看全部现场问答 ${icon('chev',16)}</a>
   </aside></div>`,'gd-page');
  window.GuideLab?.attach(g.slug);
  window.WheelLab?.attach(g.slug);
 }
 function searchRows(){
  return [['guide','现场问答','资料','常见问题 现场 答疑 资料 手册'],['guide/tools','改参数试算','现场问答','计算器 换参数 试算 算一算 试算台'], ...all().map(g=>['guide/'+g.slug,g.title,'现场问答',g.terms.join(' ')+' '+(toolFor(g.slug)?'试算 计算器 ':'')+g.body+' '+g.source])];
 }
 return {all,focus,toolFor,find,show,preview,searchRows,destinations,catalogMatch};
})();
