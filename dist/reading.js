'use strict';

// Keys are stored in backups. Course keys come from readingList(), other keys
// below are permanent and do not depend on the display order of a shelf.
const readingDesk=(()=>{
 // Exercises are local examples. Even a reader who cannot open an external site
 // can work through the question and compare their reasoning with the check.
 const checks={
  'embedded/0':['灯为低电平点亮。调用开、关、开，记录三次引脚电平。','依次为 LOW、HIGH、LOW。切换板卡时，先核对引脚名和有效电平。'],
  'embedded/1':['从 0 ms 开始每隔 50 ms 读键，按键在第 110 到 180 ms 之间按下。哪次读取能看到它？','第 150 ms。若改成每隔 100 ms 一读，100 和 200 ms 都会错过。'],
  'embedded/2':['在波形里固定 40%，把 200 Hz 改成 400 Hz。单个脉冲和一秒总导通时间各怎样变？','高电平从 2 ms 缩到 1 ms。脉冲数翻倍，一秒内仍有 400 ms 为高电平。'],
  'embedded/3':['用课程的 8 位映射算 35% 的写入值。这个数能证明频率为 500 Hz 吗？','35 × 255 / 100 = 89.25，写入 89。频率还要核对板卡与定时器配置，实测需观察周期。'],
  'industrial/0':['按时间读到 76 °C、断连、78 °C。断连时看板若保留 76，还应显示什么？','标出数据失效与最后一次有效时间。若看不到质量和时间，值班员可能把旧值当作当前温度。'],
  'industrial/1':['从正常状态回放 79、80、81、82 °C，单次达到 80 即报警。统计越限样本和新报警。','3 个越限样本，只有从 79 到 80 的那一次状态变化产生新报警。'],
  'industrial/2':['从正常开始，80 °C 触发、75 °C 恢复。对比输入 78、80、78、75 中两次 78 的状态。','第一次正常，第二次仍在报警。78 落在两个阈值之间，需要读取前一状态。'],
  'industrial/3':['10:01 触发，10:05 确认，10:08 解除。计算确认耗时和报警持续时间。','确认耗时 4 分钟，持续时间 7 分钟。两次计算都从触发时间起算。'],
  'robot/0':['第一杆长 120 mm，肩角 90°。在数学坐标里标出肘点。如果画布向下为正，屏幕纵坐标向哪边变？','肘点 (0, 120) mm，位于基座上方。画到屏幕上时，纵坐标要减小。'],
  'robot/2':['实验两杆长 120 和 90 mm。取肩角 30°、肘角 −30°，求第二杆的方向和末端坐标。','第二杆沿正 x 轴。末端为 (120 cos 30° + 90, 120 sin 30°)，约 (193.92, 60) mm。'],
  'robot/3':['暂时忽略关节限位，杆长 120 和 90 mm。目标离基座 20 mm 时，有机会够到吗？','两杆完全折叠的半径仍有 30 mm。20 mm 在内圈以内，加上限位只会进一步缩小范围。'],
  'iot/0':['过滤器 bay/+/temp 会收到 bay/A/temp/raw 吗？用实验里的自定义主题核对。','多了 raw 这一层，无法匹配。如果希望连同下级一起收，可改成 bay/+/temp/#。'],
  'iot/1':['在实验里用 # 和 $SYS/# 分别测试 $SYS/status。分别会匹配吗？','过滤器首层是通配符时，不会命中以 $ 开头的主题。明确写出 $SYS 后，第二条可以匹配。'],

  'aicoach/0':['把“帮我调光”改成一个可以逐项核验的请求。至少写出目标板、目标值和证据要求。','例如，请查 UNO R3 的 D9 是否支持 PWM，计算 35% 的默认写入码，列出依据和仍需实测的参数。'],
  'aicoach/1':['有人把 analogWrite(9, 35) 解释成 35%。在默认 8 位映射下，它对应多少？','按 35 / 255 估算约 13.7%。引脚可输出 PWM 并不意味着接口按百分比接收参数。'],
  'aicoach/2':['AI 只用 0% 和 100% 验证 PWM 转换。补哪一个输入可以检查半格的取整方向？','8 位映射用 30%，理想结果是 76.5。半格向上取 77，取最近偶数会得到 76。'],
  'aicoach/3':['只收到 01 02 两个字节。能否据此确定转速？写出两种不同的无符号原始值。','小端是 513，大端是 258。还需信号的起始位、长度、符号、比例与偏置才能恢复工程量。'],
  'aicoach/4':['审查台要求半微秒向上取整。800 Hz、5% 的脉宽与 Python round 的结果差多少？','脉宽是 62.5 μs。按题意取 63，round(62.5) 取 62，两者相差 1 μs。'],

  'aiml/0':['要预测设备是否故障，可否把检修后才确定的故障类型一起输入？','会泄漏答案。先问预测当时能否获得该列，再决定能否作为特征。公开数据集和站内实验各用一套合成样本。'],
  'aiml/1':['三个近邻的标签依次为 1、0、1。等权投票时，故障分数会是多少？','2 / 3。这个分数是邻居中故障标签所占比例，不能直接解释为设备的剩余寿命。'],
  'aiml/2':['训练列只有 2 和 4。用总体标准差对验证值 5 做标准化，结果是多少？','训练均值 3、标准差 1，所以得到 2。若把 5 也放进均值计算，验证就提前影响了训练。'],
  'aiml/3':['两台设备各有三个采样窗口。按设备分两折，其中一折验证设备 A，训练集还能有 A 的窗口吗？','不能。设备 A 的三个窗口必须在同一侧，另一折再交换 A、B 的角色。'],
  'aiml/4':['先用全部样本做标准化，再分组交叉验证。分类器未见验证标签，结果仍可能偏乐观吗？','可能。验证样本已经改变了均值和尺度。每折都要在当前训练部分重新拟合标准化和分类器。'],
  'aiml/5':['某次新增两条告警，一条命中故障，一条误报。原来 4 条告警均命中，实际故障共 8 个。指标怎么变？','精确率从 4/4 降为 5/6，召回率从 4/8 升为 5/8。两个指标的分母不同。'],
  'aiml/6':['阈值 60%，5 个近邻中有 3 张故障票。正好到线的样本会报警吗？','会。3/5 恰好等于阈值，实验把等号归入告警一侧。'],

  'mes/0':['样本 A 中，批次 B 没有检验。把右表条件从 ON 移到 WHERE，会丢掉哪一类行？','右表为空的占位行会被 WHERE 的相等条件过滤，待检批次 B 因此消失。'],
  'mes/1':['用样本 A 左连接两张表，比较批次 B 的 COUNT(*) 和 COUNT(c.test_id)。','分别为 1 和 0。左连接补出了一行，但那一行没有检验编号。'],
  'mes/2':['样本 A 的 D 批次在第 40 分钟有两条记录，又补录了一条第 25 分钟的数据。按最新规则应选哪次？','先按分钟降序，再按编号降序。第 40 分钟的编号 5 排在首位，结果为 PASS。'],
  'mes/3':['样本 B 的 J 批次编号 13 最大。它为何不会排第一？','编号 13 的时间是第 6 分钟。第 9 分钟有编号 7 和 10，按时间优先、同分钟再比编号，得到 10。'],
  'mes/4':['纸上追踪 A→B→A。递归表加上“深度”一列后，UNION 还能单独保证停止吗？','不能。A 在深度 0 和 2 是两行。只查受影响批次时，可只保留批次号来去重。'],
  'mes/5':['样本 A 中，批次 C 同时使用了 A 和 B。用两条投料边表达时，丢了哪些加工信息？','A→C 和 B→C 只保存关联。无法仅凭这两条边确定投入数量、发生时间或两次投料是否属于同一事件。'],

  'can/0':['两条同时发送的标准数据帧 ID 为 0x100 和 0x101。第一次分歧在哪一位？','最低位 b0。前十位相同，0x100 发显性 0，0x101 发隐性 1 后退出本轮。'],
  'can/1':['对照图 4，若某节点发送 1 却读到 0，为什么不能立即断定出现硬件故障？','若正在仲裁，另一节点可能同时发送了显性 0。当前节点会退出仲裁，等待下一次机会。'],
  'can/2':['教学日志首帧为 90 01 41。按小端、0.25 rpm 每格、温度偏置 −40 还原两个读数。','0x0190 为 400，转速 100 rpm。0x41 为 65，温度 25 °C。'],
  'can/3':['回放到 80 ms，上一条有效目标帧的时间是多少？这时能否刷新温度？','40 ms。60 ms 缺字节，80 ms 是别的 ID。温度已经过去 40 ms，尚未达到实验的 60 ms 过期线。'],

  'pi/0':['实验模型从 20 °C 开始，无额外负载。固定输出 25%，平衡温度和第一秒温度是多少？','平衡点为 20 + 0.8 × 25 = 40 °C。第一秒走完差距的十分之一，到 22 °C。'],
  'pi/1':['Kp = 1、Ki = 0.2，首拍误差 50 °C，旧积分为 0，步长 1 秒。首拍输出 60% 说明哪里变了？','实验先用旧积分，首拍应是 50%。若先把 10 个百分点加到积分里再求输出，就会得到 60%。'],
  'pi/2':['目标 70 °C、实测 60 °C，Kp = 2、Ki = 0。只把测量值提高 2 °C，输出怎样变化？','误差由 10 降到 8 °C，比例输出从 20% 降到 16%。这里没有偏置和积分项。'],
  'pi/3':['从 20 °C 升到 70 °C，设 Kp = 4、Ki = 0.2。开关条件积分时，首秒实际输出和下一拍积分有何不同？','初始请求都为 200%，实际只能给 100%。关闭保护时积分增加 10 个百分点，开启后保持 0。'],

  'adc/0':['10 位硬件返回 512，若只在末尾补两个零变成 12 位格式，多出了多少测量信息？','数值变为 2048，新增两位恒为零。传感器和转换器都没有分辨出更细的差异。'],
  'adc/1':['量程 0 到 3.3 V，按实验的理想等宽格模型从 10 位升到 12 位，码宽缩小几倍？','格数从 1024 增至 4096。码宽从约 3.223 mV 缩至约 0.806 mV，为原来的四分之一。'],
  'adc/2':['用 16 Hz 采 8 Hz 零相位正弦，再换 40 Hz。哪一组即使输入在振动也可能看似一条直线？','16 Hz 每次采在零交叉，正弦项为 sin(nπ) = 0。临界点与初相有关，40 Hz 每周期有 5 个点。'],
  'adc/3':['窗口已满，最近三次读数为 1、2、6。再读到 4 后，三点平均是多少？','移出最早的 1，加入 4，结果是 (2 + 6 + 4) / 3 = 4。'],
  'adc/4':['均匀采样 40 Hz，取最近 5 点平均。窗口时间中心落在当前时刻之前多久？','5 个样本跨 4 个间隔，共 100 ms。中心早 50 ms，这和阶跃第一次达到 90% 的时间是两个指标。'],

  'ik/0':['实验的肩角和肘角为 90°、−90°。第二杆指向哪里？若误把肘角当绝对角，会得到什么错误落点？','第二杆沿正 x 轴，末端 (90, 120) mm。误用绝对角会让它向下，算成 (0, 30) mm。'],
  'ik/1':['两杆长 120 和 90 mm，目标 (120, 90) mm。两支解的肘角为何互为相反数？','目标半径为 150 mm，三边构成直角三角形。两种折叠方向都满足同一个余弦值，肘角为 ±90°。'],
  'ik/2':['对照平面 2R 算法，目标从 (120, 90) 转到 (−90, 120) mm。沿同一分支，哪一个关节的角度可以保持？','半径相同，肘角可以保持。肩角转过 90° 即可。若有实际关节限位，还要另行检查。'],
  'ik/3':['机械臂沿正 x 轴完全伸直。只在这一瞬间，两个关节的微小转动能产生哪个方向的末端速度？','两杆的瞬时切向都沿 y 轴，沿 x 轴的瞬时速度为零。之后弯起关节，末端仍然可以向内移动。'],
  'ik/4':['比较肘角 30° 和 90° 的 |sin b|。哪个姿态的速度椭圆面积更小？','分别为 0.5 和 1。相同杆长下，30° 时的椭圆面积只有 90° 时的一半。'],

  'modbus/0':['按实验点表，从 40001 起算，40012 的协议偏移是多少？一个字 12 34 应合成多少？','偏移为 11。单字高字节在前，0x1234 = 4660。跨两个字的顺序还要查设备手册。'],
  'modbus/1':['按 Digi 的五位编号示例，保持寄存器物理地址 4002 应写成哪个逻辑编号？','先算 4002 + 1 = 4003，再加表前缀 4，合成 44003。移植时先确认驱动要求的是哪种地址。'],
  'modbus/2':['在自填数据里输入 0002 0001，选 UINT32、倍率 1。交换字序会出现哪两个结果？','低字在前是 1 × 65536 + 2 = 65538，高字在前是 2 × 65536 + 1 = 131073。每个字内部的顺序保持不变。'],
  'modbus/3':['同一组大端字节 FF FB，分别按有符号和无符号解释，差多少个计数？','有符号为 −5，无符号为 65531，相差 65536。按 0.1 °C 每格，前者表示 −0.5 °C。']
 };
 const books=[
  ['pins/0','embedded',[0,3],'Wokwi · UNO 引脚与板载灯','https://docs.wokwi.com/parts/wokwi-arduino-uno',
   '先看 Digital pins，再找 On board LEDs 的 L 行。分别记录板载灯接在哪一脚、哪些引脚支持硬件 PWM。',
   '在这块虚拟 UNO 上，控制板载灯的引脚支持硬件 PWM 吗？','板载 L 灯接 D13。该板硬件 PWM 列表中有 D9，没有 D13。换板时需重新查表。'],
  ['pins/1','embedded',[1],'Wokwi · 按键上拉与触点抖动','https://docs.wokwi.com/parts/wokwi-pushbutton',
   '查 INPUT_PULLUP 下按键按下时的电平，再查 bounce。把按键接地、上拉输入的约定写进测试。',
   '松开时读 HIGH，按下时读 LOW。日志 HIGH、LOW、HIGH、LOW、LOW 能证明按了两次吗？','只能看出两次下降沿。一次按下时的触点抖动也能产生这个序列，需结合采样间隔和消抖规则判断。'],
  ['math/0','robot',[1,2],'Python 中文文档 · 角度与三角函数','https://docs.python.org/zh-cn/3/library/math.html',
   '先查 radians 和 degrees，再读 sin、cos 的输入单位。做逆解时还要留意 atan2 的参数顺序。',
   '要算 120 mm 杆在 60° 时的水平投影，能直接写 120 * cos(60) 吗？','不能。cos 接受弧度，写 120 * cos(radians(60))，结果约为 60 mm。'],
  ['mqtt/0','iot',[0,1,2,3],'EMQX 中文指南 · MQTT 主题与通配符','https://www.emqx.com/zh/blog/advanced-features-of-mqtt-topics',
   '初读只看单层、多层通配符和以 $ 开头的主题。实验采用 MQTT 3.1.1，边界以 OASIS 第 4.7 节为准。',
   '已订阅 line/+/temp。现有 line//temp 和 line/A/temp/raw 两条消息，哪些匹配？','前一条匹配，空字符串也占一层。后一条多了 raw，层数不符。设备名非空需要单独校验。'],
  ['clock/0','can',[2],'Python 中文文档 · 单调时钟','https://docs.python.org/zh-cn/3/library/time.html',
   '查 time.monotonic 的返回单位和参考点。区分实时程序测量接收间隔与站内日志回放的两条时间轴。',
   '把回放暂停一分钟，再从日志 40 ms 走到 60 ms。距上个有效样本的间隔会增加一分钟吗？','回放只增加 20 ms。实时程序可用同一单调时钟的读数差来计时，不能混入录制文件的时间戳。'],
  ['binary/0','modbus',[1,2],'Python 中文文档 · struct 二进制解包','https://docs.python.org/zh-cn/3/library/struct.html',
   '查字节顺序表中的 >，再找格式字符 h 和 H。先限定两个字节，单独验证符号位。',
   '对字节 80 00，格式 >h 和 >H 解出的数分别是多少？','>h 为 −32768，>H 为 32768。前者是有符号短整数，后者是无符号短整数，二者均按大端读取。'],
  ['log/0','industrial',[0,3],'Python 中文文档 · CSV 文件读写','https://docs.python.org/zh-cn/3/library/csv.html',
   '下载温度采集台的有效数据，按 DictReader 的示例读取 time_s 和 temp_c，留意默认字段类型。',
   '导出的温度是字符串。为何不能直接用字符串比较 9 和 80 的大小？','字符串逐字符比较时，9 排在 8 后。先校验并转成数值，再判断阈值。时间列也要检查是否严格递增。'],
  ['plc/0','plc',[],'CODESYS · R_TRIG 上升沿检测','https://content.helpme-codesys.com/en/libs/Standard/Current/Trigger/R_TRIG.html',
   '查输入 CLK 和输出 Q，再看分拣工位的连续来料。分清每拍都有新件与信号刚刚变高。',
   '送料连续进行，橙标依次为 0、1、1、0。只在橙标上升沿记一次，会漏几件橙件？','会漏一件。两次相邻的 1 代表两件货，却只产生一个上升沿。每次实际送料都要读入标记。'],
  ['plc/1','plc',[],'CODESYS · TON 接通延时','https://content.helpme-codesys.com/en/libs/Standard/Current/Timer/TON.html',
   '读 IN、PT、ET、Q 四项，再比较停带重启时的送料格数。这里用定时器作对照，分拣实验按位置移位。',
   '设 PT 为 3 秒，IN 保持 2 秒后变为假，再连续为真 1 秒。Q 会变真吗？','不会。IN 变假时延时复位，第二段只计了 1 秒。若任务要求跟踪三格距离，应按实际送料次数计。'],
  ['docs/3','docs',[],'Python 中文文档 · unittest 单元测试','https://docs.python.org/zh-cn/3/library/unittest.html',
   '先看 assertEqual，再找 subTest。给每个边界样本附上输入，这样一次运行就能定位多个失败点。',
   '调光器的半格规则若被改成取最近偶数，25% 和 50% 哪一个能更快暴露问题？','25% 对应 62.5 格，向上取 63 格为 252 μs，取偶数会得到 248 μs。50% 恰为 125 格。'],
  ['docs/4','docs',[],'GitHub 中文文档 · README 指南','https://docs.github.com/zh/repositories/managing-your-repositorys-settings-and-features/customizing-your-repository/about-readmes',
   '读“关于 README 文件”，找一位第一次拿到项目的同学，看他能否独立复现一次运行。',
   '文档只写了“测试通过”。要让别人复核，至少还应交付哪些信息？','给出代码版本、运行环境与命令、输入样本、预期结果和实际输出。尚未执行的用例写成待验证。'],
  ['docs/5','docs',[],'NASA · 需求验证矩阵','https://www.nasa.gov/reference/appendix-d-requirements-verification-matrix/',
   '查附录 D 的需求编号与来源，建立追溯关系。挑一条项目要求，从需求走到测试，再从测试反向找回依据。',
   '需求 R2 由测试 T2 验证，T2 失败后只保留了一张无编号截图。怎样补齐记录？','在截图或记录中标明 T2、对应 R2 的版本与出处，保留输入、预期和实际差异，便于重测。'],
  ['docs/6','docs',[],'Python PEP 257 · 文档字符串','https://peps.python.org/pep-0257/',
   '先读 One-line Docstrings，再看多行形式。把调用者需要知道的单位、约束和返回值放在一起。',
   '给 pulse_us 写一句说明，让别人不打开实现也能知道输入单位和返回值。','例如，按整数占空比百分数计算高电平时长，返回以微秒为单位的整数。多行说明再补计数精度和舍入规则。'],
  ['docs/7','docs',[],'Python PEP 8 · 代码风格','https://peps.python.org/pep-0008/',
   '查 Function and Variable Names 以及 Indentation。在项目里挑一个难懂的内部变量，保留对外接口。',
   '回放程序中 t1、t2 分别保存当前时间和末次有效时间，两者都是毫秒。怎样改名能让相减的含义更清楚？','例如 age_ms = now_ms - last_valid_ms。名称同时说明了方向和单位，仍要用边界样本检查结果。']
 ];
 const modelChecks=[
  ['如果两个近邻距离相差很大，在实验的等权投票中哪个权重更大？','进入前 k 个近邻后，每行一票。距离影响谁入选，默认等权投票不再按远近加权。'],
  ['开发集有 48 批，均分为 4 折，每批 8 个窗口。一次按批验证会用到多少个验证窗口？','12 批共 96 个窗口。剩余 36 批参与这一折的训练，独立盲测批次另行保留。'],
  ['已知一条验证数据大幅偏离训练均值，可否重新计算全体数据的标准差以缩小差异？','不能用验证值重新拟合预处理。保留训练折的尺度，再检查异常读数的单位和来源。'],
  ['真实故障 12 个，报警 10 个，其中 9 个为真。写出精确率、召回率和漏检数量。','精确率 9/10 = 90%，召回率 9/12 = 75%，漏检 3 个。'],
  ['故障票固定为 2/5，阈值从 50% 降为 40%。哪项结果变化，哪项不变？','该窗口从不报警变为报警。近邻与票数保持不变。选择阈值用验证集，盲测只复核最终决策。']
 ];
 const docChecks=[
  ['把“升温时应及时报警”改写为一条能验收的项目要求。','例如，初始正常，每秒采样一次，连续两次达到或超过 80 °C 后，在第二次采样时触发报警。'],
  ['下限写为 minimum = 0 和 exclusiveMinimum = 0，输入 0 的结果分别是什么？','按数值形式的约束，minimum 包含端点，0 合格。exclusiveMinimum 排除端点，0 不合格。'],
  ['两位同学用同一条 78 °C 输入得到了不同告警结果。应先比对哪项前置条件？','核对初始告警状态、连续计数和阈值。78 °C 落在两条阈值之间，旧状态可能改变结果。']
 ];
 const prerequisites={
  'robot/2':['ik/0','先读平面二连杆公式，再选读多关节矩阵推导。'],
  'embedded/3':['aicoach/1','先查 UNO R3 的 PWM 引脚与默认写入范围。']
 };
 const shelves={plc:['PLC 分拣','plc','传送带分拣工位'],docs:['工程文档','docs','工程文档工作台']};
 function catalog(){
  const entries=readingList().map(s=>({...s,check:checks[s.key]}));
  for(const [key,id,related,name,url,guide,q,a] of books){
   const track=topicOf(id)?.track||(ids.includes(id)?id:id==='plc'?'industrial':null);
   entries.push({key,id,track,related,name,url,guide,check:[q,a]});
  }
  window.AIModel.sources.forEach((s,i)=>entries.push({...s,key:'model/'+i,id:'aiml',track:'industrial',related:[[0],[1],[1],[2],[2]][i],check:modelChecks[i]}));
  // The Chinese version of the AI review guide is already a course resource.
  window.AIDocs.sources.slice(0,3).forEach((s,i)=>entries.push({...s,key:'docs/'+i,id:'docs',track:null,related:[],check:docChecks[i]}));
  for(const [key,[other,text]] of Object.entries(prerequisites)){
   const row=entries.find(s=>s.key===key),target=entries.find(s=>s.key===other);
   row.first={key:other,text,name:target.name};
  }
  const modules=[...ids,...topicList().map(t=>t.id),...Object.keys(shelves)];
  return entries.sort((a,b)=>modules.indexOf(a.id)-modules.indexOf(b.id)||a.key.localeCompare(b.key,'en',{numeric:true}));
 }
 function label(s){return shelves[s.id]?.[0]||moduleName(s.id)}
 function section(s){return shelves[s.id]?'work':ids.includes(s.id)?'basic':'topics'}
 function destination(s){
  if(shelves[s.id])return shelves[s.id].slice(1);
  if(s.key==='log/0')return ['capture','温度采集台'];
  if(s.key==='pins/1')return ['ticket/embedded','按键排障工单'];
  const t=topicOf(s.id);
  return t?['workshop/'+s.id,t.labTitle]:['lab/'+s.id,routes[s.id].lab];
 }
 function keywords(s){
  return [s.name,s.guide,s.url,label(s),s.track?routes[s.track].name:'',destination(s)[1],
   s.first?.name,s.first?.text,...(topicOf(s.id)?.skills||[]),...s.related.map(n=>moduleLessons(s.id)[n].title),s.check?.[0]].join(' ');
 }
 function find(rows,group,id,query,pins,exact){
  const norm=x=>catalogSearch.normalize(x)||x.trim().normalize('NFKC').toLowerCase();
  const words=norm(query).trim().split(/\s+/).filter(Boolean);
  return rows.filter(s=>{
   if(exact&&s.key!==exact)return false;
   if(id&&s.id!==id)return false;
   if(group==='saved'?!pins.includes(s.key):group!=='all'&&section(s)!==group)return false;
   if(!words.length)return true;
   const text=norm(keywords(s));
   return words.every(w=>text.includes(w));
  });
 }
 return {catalog,checks,label,section,destination,keywords,find,shelves};
})();
function readingCatalog(){return readingDesk.catalog()}
