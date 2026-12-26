'use strict';
window.topicAICoach = {
 id:'aicoach',track:'embedded',title:'用 AI 学工程与审代码',
 brief:'让 AI 帮你查 PWM 手册，拿已知波形和 CAN 日志检验回答，交付一份别人能复现的审查记录。',
 skills:['手册查证','提问设计','边界测试'],labTitle:'AI 代码审查台',minutes:15,
 sources:[
  {name:'GitHub 中文文档 · Copilot 提示工程',url:'https://docs.github.com/zh/copilot/concepts/prompting-and-context/prompt-engineering',guide:'查找“具体化”和“示例”。把笼统的需求改写成带有目标板、输入样本、输出格式和待确认项的提问。'},
  {name:'Arduino 帮助中心 · Use PWM output with Arduino',url:'https://support.arduino.cc/hc/en-us/articles/9350537961500-Use-PWM-output-with-Arduino',guide:'在 Change the PWM resolution 查默认位数，在 Recommended PWM pins 的 UNO R3 行核对 D9。顺便找找这两处有没有给出实测频率。'},
  {name:'GitHub 中文文档 · 查看 AI 生成的代码',url:'https://docs.github.com/zh/copilot/tutorials/review-ai-generated-code',guide:'依次看功能检查、验证上下文和意向、发现特定于 AI 的陷阱。对每项写出一条自己能执行的检查。'},
  {name:'cantools · CAN 信号定义源码',url:'https://cantools.readthedocs.io/en/latest/_modules/cantools/database/can/signal.html',guide:'查看 Signal 的位布局示意和构造参数 byte_order、is_signed、conversion。想一想，哪些信息必须从项目的信号定义里取得？'},
  {name:'Python 中文文档 · round 的舍入规则',url:'https://docs.python.org/zh-cn/3.12/library/functions.html#round',guide:'读 round 在两个整数之间等距时如何选择。拿 12.5 和 13.5 试算，再与审查台规定的半微秒向上取整比较。'}
 ],
 lessons:[
  {
   title:'让 AI 带你读懂一页 PWM 手册',minutes:8,refs:[0,1],
   intro:'你要把站内 PWM 实验搬到 Arduino UNO R3 上。AI 建议在 D9 写入 35，称这样就能得到 500 Hz、35% 的方波。先用一页官方资料查清这句话里的三个判断。',
   sections:[
    {heading:'把一条建议拆成三个问题',text:'D9 能输出 PWM 吗？analogWrite 接受百分数还是整数码？频率由谁决定？分别在纸上留出“结论、出处、未确认项”三列。这样，即使 AI 找对了引脚表，你仍然会继续追问后两个问题。先选好板卡型号和资料版本，再把相关小节交给 AI，避免它混用不同板卡的说明。'},
    {heading:'给出能核查的提问',text:'把资料范围、项目目标和输出要求一起写明。下面这段可直接配合本课的 Arduino 帮助页使用。如果工具无法打开链接，复制相关段落和表头，保留页名及行名。遇到缺项，请它指出下一步应查的资料。',code:`我在复习 UNO R3 的 PWM，目标是 D9 输出 35% 占空比。
请只依据我提供的 Arduino 帮助页，分三行回答。
1. 从 UNO R3 所在行核实 D9 能否用作 PWM 输出。
2. 说明默认位数、合法码范围，算出最接近 35% 的码。
3. 这页能否证明引脚频率是 500 Hz？
每行给出小节名，分开列出原文事实和你的计算。
未提供的参数标记为待查，先不要生成驱动程序。`},
    {heading:'回到原文核对数字',text:'打开 Arduino 帮助页。推荐引脚表的 UNO R3 行包含 9，分辨率一节给出的默认值为 8 位，即从 0 到 255 共 256 个码。按本课的端点线性映射，35% × 255 = 89.25，取最近整数 89。直接写 35 只相当于约 13.73%。把 89 换算回去是约 34.90%，两次计算还能帮你发现百分数与整数码混用。'},
    {heading:'区分仿真目标和上板结果',text:'站内理想方波从 0 V 跳到 3.3 V。设为 500 Hz、35% 时，一个周期是 1000 / 500 = 2 ms，高电平持续 2 × 0.35 = 0.7 ms，平均电压是 3.3 × 0.35 = 1.155 V。把这三项写进仿真记录。帮助页的引脚表和分辨率说明没有保证 D9 恰好输出 500 Hz。实际频率要核对板卡核心和定时器设置，再用波形测量确认。'}
   ],
   quiz:[
    {question:'AI 给出“UNO R3 的 D9 可做 PWM，调用 analogWrite(9, 89) 就能保证 500 Hz”。只看本课的 Arduino 帮助页，哪条评语最准确？',options:['89 在 8 位范围内，频率也随之确定','D9 和码范围有据可查，500 Hz 尚待核实','表中写的是 9，因此默认分辨率为 9 位'],answer:1,hint:'将引脚编号、分辨率和每秒重复次数分别找出处。',explain:'引脚表支持 D9，分辨率一节支持默认 8 位。89 是占空比对应的码，无法推出定时器的周期。'},
    {question:'把站内理想 PWM 改成 400 Hz、30%。按 0 到 255 线性映射且恰好半格时向上取整，哪组高电平时间和整数码正确？',options:['0.75 ms，30','1.20 ms，77','0.75 ms，77','0.75 ms，76'],answer:2,hint:'先把 1 秒换成 1000 毫秒。时间乘 30%，最大码也乘 30%。',explain:'周期是 1000 / 400 = 2.5 ms，高电平占 0.75 ms。255 × 0.30 = 76.5，按题意取 77。'}
   ]
  },
  {
   title:'用反例审查 AI 生成的换算函数',minutes:9,refs:[0,1,2,4],
   intro:'同学提交了一行 Python，附带两个通过的测试。0% 时得到 0，100% 时得到 255。拖动亮度滑块到中间，灯却一直不亮。怎样用一个输入定位错误？',
   sections:[
    {heading:'先独立写下验收条件',text:'本题只接受整数百分数。输入小于 0 时按 0 处理，大于 100 时按 100 处理。再缩放到 0 至 255，最近整数遇半向上。先用纸笔算出 50% 对应 127.5，期望为 128。这样就算 AI 把同一个错误复制到实现和测试里，你仍有独立的判断依据。'},
    {heading:'复现错误，再请 AI 解释',text:'这段候选代码会先执行整除。50 // 100 直接变成 0，之后再乘 255 已经无法恢复丢掉的小数。两个端点恰好整除，所以原来的测试全通过。向 AI 提问时附上 50、期望 128、实际 0，要求它逐步列出中间值并找出最早出现偏差的运算。',code:`# Python 3 · 待审查版本
def candidate(pct):
    return (pct // 100) * 255

assert candidate(0) == 0
assert candidate(100) == 255
print(candidate(50))  # 实际为 0`},
    {heading:'做最小修正并重新跑测试',text:'先限幅，让后续运算只处理非负数。把乘法提前，加上分母的一半 50，再整除 100，就能做到余数从 50 起进一。用 30% 专门测半格，用 35% 测向下取整，用 −1 和 101 测两侧越界。下面是可以单独运行的 Python 版本。',code:`# Python 3 · 参考实现
def duty8(pct):
    p = max(0, min(100, pct))
    return (p * 255 + 50) // 100

cases = [(-1, 0), (0, 0), (30, 77), (35, 89),
         (50, 128), (100, 255), (101, 255)]
for pct, expected in cases:
    assert duty8(pct) == expected, pct
print("通过", len(cases), "个样例")`},
    {heading:'请 AI 找到测试还漏掉的情况',text:'试着问“如果有人删掉 +50，哪一行会最先失败？请用算式解释。”30% 会从 77 变成 76，35% 仍是 89，所以只测 35% 不够。再检查从 0 到 100 的所有相邻整数，保证输出始终在范围内且不会随输入上升而下降。移植到 C++ 时还要确认类型能容纳最大的中间值 100 × 255 + 50 = 25550。'},
    {heading:'换成微秒，还能用同一种舍入吗？',text:'审查台的另一个需求是把高电平时长换成整微秒，恰好半微秒时向上取整。Python 内置 round 在整数间等距时选偶数，所以 round(12.5) 得到 12，round(13.5) 得到 14。后一个例子碰巧符合需求。请 AI 分别构造这两类半值测试，先写下手算预期，再运行候选程序。'}
   ],
   quiz:[
    {question:'两个版本都先限幅。甲返回 (p * 255) // 100，乙返回 (p * 255 + 50) // 100。下面哪个输入能揭露它们的差别？',options:['10%','20%','40%','100%'],answer:0,hint:'比较乘积除以 100 的余数，找到余数达到 50 的样本。',explain:'10 × 255 = 2550，甲得到 25，乙得到 26。其余三个输入都能整除，两个版本的输出一致。'},
    {question:'AI 将候选函数的原表达式复制到测试里计算 expected。所有测试都通过，下一步哪项最能检验需求？',options:['在同一表达式上多跑一万个随机输入','改用另一种变量名再比一遍','从接口约定手算期望值，并验证半格、越界和中间值'],answer:2,hint:'思考实现和期望值能否同时犯同一个错误。',explain:'关键是让期望值独立于候选代码。若实现和测试都先整除，增加样本数量也无法发现这个错误。'}
   ]
  },
  {
   title:'用 CAN 日志写一份可复查的结论',minutes:10,refs:[2,3],
   intro:'AI 解码器把 0x184 的一条记录读成 256.5 rpm。同事说应该是 129 rpm。把争议缩小到两个字节，再留下一份同学能独立重放的记录。',
   sections:[
    {heading:'向 AI 提供信号表和失败样本',text:'沿用站内 CAN 教学台架的虚构协议。标准数据帧 ID 为 0x184，载荷恰好 3 字节。B0 是低字节，B1 是高字节，组成无符号转速原始值，每格 0.25 rpm。B2 为无符号温度码，物理值等于 B2 减 40 °C。请 AI 按字段解释它用了哪些假设。cantools 的 Signal 源码展示了这些属性如何表达，具体倍率要由本项目给出。'},
    {heading:'构造一个能区分字节序的实验',text:'样本 04 02 43 中，转速原始值为 4 + 2 × 256 = 516，乘 0.25 得 129 rpm。若把高低位对调，算出的恰是 (4 × 256 + 2) × 0.25 = 256.5 rpm。温度 0x43 等于十进制 67，减去 40 得 27 °C。再用 01 00 28 和 00 01 28 做成对测试，正确转速从 0.25 变到 64 rpm。'},
    {heading:'检查拒收路径和时间边界',text:'要求 AI 同时提供异常输入。审查台的简化函数只收数据列表、只返回转速。这里扩展到包含 ID 和时间的离线记录，同时还原温度。这里假设日志已筛出标准数据帧，时间单调递增。错误 ID 或长度不符都返回 None，调用方只在收到有效读数时刷新时间。最后一次有效帧在 40 ms，60 ms 是截短帧，80 ms 是其他 ID。按本台架满 60 ms 即过期的约定，99 ms 仍可用，100 ms 必须过期。',code:`# Python 3 · 离线回放
def decode(frame_id, data):
    if frame_id != 0x184 or len(data) != 3:
        return None
    raw = int.from_bytes(data[:2], "little")
    return raw * 0.25, data[2] - 40

log = [(40, 0x184, "04 02 43"),
       (60, 0x184, "86 02"),
       (80, 0x242, "00 00 01")]
last = None
for ms, frame_id, payload in log:
    value = decode(frame_id, bytes.fromhex(payload))
    if value is not None:
        last = ms
        print(ms, value)
assert decode(0x184, bytes.fromhex("04 02 43")) == (129, 27)
assert last == 40
assert 99 - last < 60 <= 100 - last`},
    {heading:'记录结论能覆盖的范围',text:'把信号表版本、候选代码版本、原始输入、独立预期、实际输出和修正结果放进审查文档。下方是记录样例。交付时替换成自己的真实运行结果，并附上脚本或测试命令。模型的口头保证不能充当运行记录。未测的扩展帧、总线异常和实机时序要单独列出。',code:`对象    教学信号表 v1，0x184，长度 3，小端
复现    Python 3，输入 04 02 43
预期    129 rpm，27 °C
旧版    256.5 rpm，27 °C，转速字节序错误
修正    小端解码，复测得到 129 rpm，27 °C
边界    40 ms 后两条无效，100 ms 时过期
范围    离线样本，未做实机验证`}
   ],
   quiz:[
    {question:'项目定义小端、每格 0.25 rpm。哪个样本最适合检验 AI 是否把两个速度字节读反了？',options:['00 00 28，预期 0 rpm','00 02 28，预期 128 rpm','01 01 28，预期 64.25 rpm'],answer:1,hint:'交换 B0 和 B1，哪组数据会发生变化？',explain:'00 02 按小端是 512，得到 128 rpm。反过来只得到 0.5 rpm。两个字节相同的样本无法暴露这个错误。'},
    {question:'最后一条完整目标帧在 70 ms，110 ms 收到少一个字节的目标帧，125 ms 收到其他 ID。满 60 ms 即过期。哪条记录能验收边界？',options:['129 ms 有效，130 ms 过期，最后有效时刻保持 70 ms','130 ms 有效，170 ms 过期，最后有效时刻改为 110 ms','130 ms 有效，185 ms 过期，跟随总线最新消息'],answer:0,hint:'检查什么样的记录有资格刷新时间戳。',explain:'后两条消息都不能更新时间戳。129 − 70 = 59，130 − 70 = 60，恰好在相邻两个时刻跨过边界。'}
   ]
  }
 ]
};

window.topicAIML = {
 id:'aiml',track:'industrial',title:'设备故障的机器学习诊断',
 brief:'用振动、温升和电流给设备做故障分类，比较两种验证方式，再按误报和漏报代价选择告警阈值。',
 skills:['kNN 分类','分组验证','告警阈值'],labTitle:'AI 设备故障诊断',minutes:20,
 sources:[
  {name:'UCI · AI4I 2020 预测性维护数据集',url:'https://archive.ics.uci.edu/dataset/601/ai4i+2020+predictive+maintenance+dataset',guide:'阅读 Dataset Information 和 Variables Table。区分 ID、Feature 与 Target，特别留意故障类型列的角色。这里提供的是公开合成数据。'},
  {name:'scikit-learn · KNeighborsClassifier',url:'https://scikit-learn.org/stable/modules/generated/sklearn.neighbors.KNeighborsClassifier.html',guide:'对照 n_neighbors、weights 和 p 参数。查找 kneighbors 与 predict_proba，分别理解近邻距离和类别票数。'},
  {name:'scikit-learn · StandardScaler',url:'https://scikit-learn.org/stable/modules/generated/sklearn.preprocessing.StandardScaler.html',guide:'从标准分数公式读到 mean_ 与 scale_，找出哪些统计量要在训练数据中估计，再看常量特征如何处理。'},
  {name:'scikit-learn · GroupKFold',url:'https://scikit-learn.org/stable/modules/generated/sklearn.model_selection.GroupKFold.html',guide:'手动跟踪 Examples 中每折的组号。检查训练组和验证组是否有交集，以及每组作为验证对象的次数。'},
  {name:'scikit-learn · Pipeline',url:'https://scikit-learn.org/stable/modules/generated/sklearn.pipeline.Pipeline.html',guide:'读开头和 Examples，观察预处理与分类器如何一起拟合。在每一折重新拟合整条流水线，避免验证样本参与标准化。'},
  {name:'scikit-learn · Precision-Recall 图解',url:'https://scikit-learn.org/stable/auto_examples/model_selection/plot_precision_recall.html',guide:'对照开头两条公式，把正类换成故障窗口。再看阶梯状曲线，理解增加告警数量时两项指标为什么会有不同变化。'},
  {name:'scikit-learn · precision_recall_curve',url:'https://scikit-learn.org/stable/modules/generated/sklearn.metrics.precision_recall_curve.html',guide:'在 Returns 中确认分数恰好等于阈值时如何分类。查看 Examples，核对阈值数组与两个指标数组的长度差异。'}
 ],
 lessons:[
  {
   title:'从巡检记录到 k 个近邻',minutes:11,refs:[0,1,2],
   intro:'新一批设备的振动增大了。维修员想先看看过去读数最相似的几批设备，检修时有多少确实出现了故障。这个查找过程就能做成一个分类器。',
   sections:[
    {heading:'定义一行样本和它的答案',text:'把一小段连续测量称为一个窗口。每个窗口提取振动均方根（RMS，mm/s）、轴承温升（°C）、电流（A）等特征，组成数值向量 X。检修后给所属批次贴上故障 1 或正常 0 的标签 y。利用带标签的历史记录学习分类规则，称为监督学习。这里判断窗口所属批次的状态，没有预测设备还能运行几天。'},
    {heading:'先让不同量纲可以比较',text:'直接计算距离时，转速相差 100 rpm 的平方是 10000，振动相差 1 mm/s 的平方只有 1。改用训练数据的均值 μ 和总体标准差 σ，将每列换成 z = (x − μ) / σ。举例来说，振动的均值为 2、标准差为 0.5，温升的均值为 15、标准差为 5。新读数 (2.5, 20) 就变成 (1, 1)，表示两列都高出均值一个标准差。实验中常量列的缩放分母取 1，避免除零。'},
    {heading:'亲手做一次近邻投票',text:'k 近邻分类器（kNN）保存训练样本，收到新窗口才查找距离最近的 k 行。下方列出大样本库中四个候选近邻的标准化坐标，最后一列是检修标签。欧氏距离等于各列差值的平方和再开根号。例如第一个点与 (1, 1) 的距离为 0.2。四个点从近到远的距离分别为 0.2、0.3、0.4、1.5。',code:`# Python 3 · 已标准化的坐标
from math import dist

query = (1, 1)
rows = [(1.2, 1, 1), (1, 0.7, 0),
        (0.6, 1, 1), (1, 2.5, 0)]
near = sorted(rows, key=lambda r: dist(query, r[:2]))
k = 3
votes = sum(r[2] for r in near[:k])
print(votes, k, votes / k)
assert votes == 2`},
    {heading:'怎样解释两票故障',text:'k = 3 且每行权重相同时，最近三行给出 1、0、1，故障得分为 2 / 3，约 66.7%。若得分达到 50% 就报警，这一窗会进入复核队列。两票来自相似记录，不能直接解读成设备有 66.7% 的真实故障概率。还应检查最近邻离得多远、是否集中在同一批，以及结果对 k 的选择是否敏感。'},
    {heading:'换一张公开数据表练习选列',text:'打开 UCI 的 AI4I 2020 数据页。它列出 10000 行合成样本，与站内自建的批次实验相互独立。若目标是识别 Machine failure，可先考虑转速、扭矩和刀具磨损。TWF 等故障类型本身就是目标信息，把这类列当作输入会把答案提前交给模型。逐列追问一句，设备发出告警的那一刻，这项信息拿得到吗？'}
   ],
   quiz:[
    {question:'振动为 3 mm/s，训练均值 2、标准差 0.5。温升为 10 °C，训练均值 15、标准差 5。按振动、温升的顺序，标准化后的坐标是多少？',options:['(1, −5)','(2, 1)','(2, −1)','(0.5, −1)'],answer:2,hint:'每一列都先减去它自己的训练均值，再除以对应的标准差。',explain:'振动偏差为 1，除以 0.5 得 2。温升偏差为 −5，除以 5 得 −1。负号表示低于训练均值。'},
    {question:'按距离从近到远，五个邻居的标签为 0、1、1、0、0。采用等权投票，得分达到 50% 报警。k 从 3 变为 5 后会怎样？',options:['从报警变为不报警','从不报警变为报警','两次都报警','两次都不报警'],answer:0,hint:'分别统计前三个和前五个邻居中的故障票数，注意分母变了。',explain:'前三个有两张故障票，2 / 3 超过 50%。新增两行都是正常，故障票数不变，2 / 5 降到 40%。'}
   ]
  },
  {
   title:'把同批窗口放在同一折',minutes:11,refs:[2,3,4],
   intro:'只用转速和环境温度，模型居然也能在验证集里表现得很好。先别急着安装新传感器。检查一下，验证窗口旁边那几秒的记录是否已经进了训练集。',
   sections:[
    {heading:'从生产问题决定怎么切分',text:'站内实验模拟 60 批设备，每批连续采 8 个窗口，同一批的窗口共享一个检修标签。60 批中有 20 批故障，40 批正常。目标是判断未见过的新批次。先保留 12 批共 96 行作为独立测试集，其余 48 批共 384 行用来选择特征、k 和阈值。保留批次的标签不参与这些选择。'},
    {heading:'用两种划分方法识别数据泄漏',text:'固定转速、环境温度、k = 3、阈值 50%。逐行划分时，每折每批有 6 行训练、2 行验证。同批窗口的工况极为接近，模型可能靠工况认出这批设备，再沿用相同标签。对“新批次”这个任务，验证批次的线索提前进入了训练集，这就叫数据泄漏。按批划分则每折用 36 批训练、12 批验证。两种方法每折都是 288 行训练、96 行验证，变化的是验证批次是否见过。'},
    {heading:'把隔离条件写成能失败的断言',text:'在下面的简化例子中，每个整数代表一个批次，共出现 8 次。按组四折验证时，一批的 8 行会一起进入某一折的验证集。检查每折两边的批次交集为空，再确认每一行恰好验证一次。正式实验预先安排了各折的批次和故障数，示例只演示怎样检查分组。',code:`# Python 3 · 只检查分组，不训练模型
batch = [i // 8 for i in range(384)]
checked = []
for fold in range(4):
    train = {b for b in batch if b // 12 != fold}
    valid = [i for i, b in enumerate(batch) if b // 12 == fold]
    assert train.isdisjoint(batch[i] for i in valid)
    assert len(train) == 36 and len(valid) == 96
    checked.extend(valid)
assert sorted(checked) == list(range(384))`},
    {heading:'把标准化放进每一折',text:'即使没有批次重叠，先拿全部数据计算均值也会让验证信息提前进入模型。假设训练读数为 1、3，验证读数为 8。正确的训练均值为 2，总体标准差为 1，验证读数转换后是 6。若把 8 提前混进来，均值已经变成 4。下方是本地 Python 配合 scikit-learn 的小例子，每折都重新拟合整个流程。',code:`# Python 3 · 本地环境需安装 scikit-learn
from sklearn.model_selection import GroupKFold
from sklearn.neighbors import KNeighborsClassifier
from sklearn.pipeline import make_pipeline
from sklearn.preprocessing import StandardScaler

X = [[1.0], [1.1], [3.0], [3.2],
     [1.5], [1.6], [4.0], [4.1]]
y = [0, 0, 1, 1, 0, 0, 1, 1]
groups = ["A", "A", "B", "B", "C", "C", "D", "D"]
for tr, va in GroupKFold(4).split(X, y, groups):
    pipe = make_pipeline(StandardScaler(),
                         KNeighborsClassifier(3))
    pipe.fit([X[i] for i in tr], [y[i] for i in tr])
    print(groups[va[0]], pipe.predict([X[i] for i in va]))`},
    {heading:'合并折外结果后再选择方案',text:'每个窗口都由没见过该批次的模型预测一次，这种结果叫折外预测。把四折共 384 行预测合在一起计算指标，记录不同特征和 k 的比较结果。选定方案后才用全部 48 批重新拟合，最后在保留的 12 批上做一次盲测。若要回答“下个月能否继续用”，还应按时间留出未来数据，按批隔离本身没有保证时间顺序。'}
   ],
   quiz:[
    {question:'某工厂有 32 批开发样本，每批 5 行，分成批次数相等的四折，保持批次完整。每轮训练和验证分别有多少行？',options:['128 和 32','120 和 40','120 和 40，但每批至少有 1 行进入验证','160 和 40'],answer:1,hint:'先算每折保留多少整批，再乘每批的窗口数。',explain:'每轮验证 32 / 4 = 8 批，即 40 行。剩下 24 批训练，共 120 行。按组划分的关键是整批隔离。'},
    {question:'新批次不能提前参与训练。下面哪一个流程能给出独立的最终评估？',options:['先用所有批次估计均值，再按批切分','用测试集反复改阈值，保留最高分','同批不同窗口分别用于训练和测试','每折只用训练批拟合标准化和模型，锁定方案后再测保留批'],answer:3,hint:'除了模型参数，均值、特征选择和阈值也可能利用了评估数据。',explain:'开发集内部完成预处理和模型选择，最终保留集仅用于评估。若盲测后据此改方案，原来的保留集已经影响决策，需要新的独立数据验证。'}
   ]
  },
  {
   title:'用漏报代价选择告警阈值',minutes:10,refs:[5,6],
   intro:'值班人员说告警太多，维修负责人担心漏掉故障。先把两种损失写在同一张记录里，再看调高阈值省下了什么，又错过了什么。',
   sections:[
    {heading:'四种结果，三个不同分母',text:'本课把故障定为正类。发出告警且确有故障记为 TP，告警但正常为误报 FP，故障却没告警为漏报 FN，正常且没告警为 TN。把四个数量按真实类别和预测类别排成两行两列，就是混淆矩阵。精确率 TP / (TP + FP) 回答告警中有多少是真的。召回率 TP / (TP + FN) 回答真实故障找到了多少。准确率 (TP + TN) / 总数统计所有判对的窗口。某项分母为零时，实验以横线表示无法计算。'},
    {heading:'逐行复算两个阈值',text:'看一个独立的 100 窗口算例，其中 10 个故障。固定 k = 5，得分达到阈值即报警。阈值 80% 需要至少 4 票，得到 TP = 6、FP = 2、FN = 4、TN = 88。精确率为 6 / 8 = 75%，召回率为 6 / 10 = 60%，准确率为 94%。无论输入如何都报正常也能得到 90% 准确率，却一个故障都找不到。',code:`# Python 3 · 每个元素是五个邻居中的故障票数
fault = [4] * 6 + [3] * 3 + [2]
normal = [4] * 2 + [3] * 9 + [1] * 79

def report(cut):
    tp = sum(100 * v >= cut * 5 for v in fault)
    fp = sum(100 * v >= cut * 5 for v in normal)
    fn, tn = len(fault) - tp, len(normal) - fp
    return tp, fp, fn, tn

print(report(80))  # 6, 2, 4, 88
print(report(60))  # 9, 11, 1, 79`},
    {heading:'多复核 12 个窗口能换来什么',text:'阈值降到 60% 后，3 票的窗口也报警。多找到 3 个故障，同时多了 9 个误报。现在有 20 个告警，精确率 9 / 20 = 45%，召回率 9 / 10 = 90%。假设一次误报成本 1 点，一次漏报成本 5 点。原方案损失 2 + 4 × 5 = 22 点，新方案损失 11 + 1 × 5 = 16 点。如果每班只能复核 12 个告警，新方案就超出了人手上限。'},
    {heading:'把窗口指标翻译成值班工作量',text:'阈值改变的是告警判定，固定模型的邻居与票数保持不变。k = 5 时得分只会以 20 个百分点跳变，阈值从 75% 改到 80% 仍然需要 4 票。到实验里记录同一模型两种阈值下的混淆矩阵，再写明推荐理由。实际工单可按同批合并，8 个连续窗口报警可能只需要一次检修。交付前应按真实派单规则重新计算批次漏报和每天的工单量。'}
   ],
   quiz:[
    {question:'验证集中实际有 25 个故障窗口。模型报警 20 次，其中 15 次确有故障。精确率和召回率分别是多少？',options:['60% 和 75%','75% 和 60%','80% 和 75%','75% 和 80%'],answer:1,hint:'精确率的分母是告警数，召回率的分母是实际故障数。',explain:'TP = 15、FP = 5、FN = 10。精确率 15 / 20 = 75%，召回率 15 / 25 = 60%。'},
    {question:'同一验证集上，甲误报 3 次、漏报 4 次，乙误报 12 次、漏报 1 次。每次误报损失 1 点，漏报损失 4 点，复核量不限。应选择哪项？',options:['甲，少损失 9 点','两者代价相同','乙，少损失 3 点','甲，少损失 3 点'],answer:2,hint:'分别算出误报数 + 4 × 漏报数。',explain:'甲损失 3 + 4 × 4 = 19 点。乙损失 12 + 4 × 1 = 16 点。多出的 9 次误报换来 3 次漏报减少，净省 3 点。'}
   ]
  }
 ]
};
