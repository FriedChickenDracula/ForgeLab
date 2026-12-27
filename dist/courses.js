window.courses = {
  embedded: [
    {
      title: "用一个布尔值点亮 LED",
      minutes: 6,
      intro: "给设备加一盏运行指示灯。业务逻辑只知道设备是否运行，谁来决定具体哪个引脚输出高电平？",
      sections: [
        {
          heading: "从函数调用到引脚电平",
          text: "GPIO 是通用输入输出引脚。把引脚配置为输出后，程序就能写入 HIGH 或 LOW。假设开发板的板载灯在高电平时亮，setup 在启动时执行一次，loop 随后反复执行。下面的代码让灯在启动后保持常亮。",
          code: "// Arduino C++\nvoid setLamp(bool on) {\n  digitalWrite(LED_BUILTIN, on ? HIGH : LOW);\n}\nvoid setup() {\n  pinMode(LED_BUILTIN, OUTPUT);\n  setLamp(true);\n}\nvoid loop() {}"
        },
        {
          heading: "换块板子，灯的行为反了",
          text: "有的板载灯在低电平时亮。把 setLamp 里 HIGH 和 LOW 的位置对调，调用方仍然只表达开和关。这个函数把具体的硬件差异封装起来。移植到另一块板时，先核对板载灯的引脚名称和有效电平，再修改这一层。"
        },
        {
          heading: "不接开发板也能测试",
          text: "可以让假的 digitalWrite 记录最后一次写入，分别给 setLamp 传入 true 和 false。高电平有效的灯应依次收到 HIGH 和 LOW。再用低电平有效的配置跑一遍，检查输出是否完全反转。这样能在上板前发现布尔含义写反的问题。"
        }
      ],
      quiz: {
        question: "换成低电平点亮的板载灯，调用 setLamp(false) 要让灯灭。此时应输出什么？",
        options: ["LOW", "HIGH", "将引脚改成输入"],
        answer: 1,
        explain: "低电平对应亮，高电平对应灭。false 表示关灯，驱动函数需要将它转换成 HIGH。"
      },
      source: { name: "Arduino · Blink", url: "https://docs.arduino.cc/built-in-examples/basics/Blink" }
    },
    {
      title: "让闪灯和按键同时工作",
      minutes: 8,
      intro: "灯每半秒切换一次，用户却发现短按按钮经常没反应。先把这两个任务放在同一条时间线上。",
      sections: [
        {
          heading: "找出被跳过的时间",
          text: "假设主循环读一次按钮、翻转灯，再调用 delay(500)。按钮在第 100 毫秒按下，第 180 毫秒已经松开。下一次循环在第 500 毫秒才读取按钮，两次都看到了松开。这里的关键指标是两次读取之间最长隔了多久。"
        },
        {
          heading: "到点再执行，没到点就返回",
          text: "沿用上一课的 setLamp 和输出配置，启动时先关灯，用 millis 读取启动后的毫秒计数。每轮先读按钮，再判断距离上次翻转是否够 500 毫秒。下方的 pollButton 代表你自己的按键读取函数，它本身也要尽快返回。",
          code: "// Arduino C++，主循环片段\nunsigned long last = 0;\nbool lit = false;\nvoid loop() {\n  pollButton();\n  unsigned long now = millis();\n  if (now - last >= 500UL) {\n    last = now;\n    lit = !lit;\n    setLamp(lit);\n  }\n}"
        },
        {
          heading: "翻转间隔和闪烁周期",
          text: "指示灯亮半秒再灭半秒，完整周期约为 1 秒。把间隔缩短到 250 毫秒，完整周期就约为 0.5 秒。主循环如果偶尔被其他任务拖慢，翻转也会迟到。想让高速脉冲更稳定，可以把重复翻转交给硬件定时器。"
        }
      ],
      quiz: {
        question: "忽略循环开销，上次翻转在第 500 毫秒，当前是第 820 毫秒。间隔仍为 500 毫秒，这一轮怎么做？",
        options: ["原地等待 180 毫秒再读按键", "立即翻转并重置时间", "读取按键，保持灯的状态"],
        answer: 2,
        explain: "只过了 320 毫秒。每轮照常读取按键，等某一轮达到翻转条件时再切换灯。"
      },
      source: { name: "Arduino · Blink Without Delay", url: "https://docs.arduino.cc/built-in-examples/digital/BlinkWithoutDelay/" }
    },
    {
      title: "从方波读懂 PWM 调光",
      minutes: 8,
      intro: "只有高、低两种输出，怎么让灯看起来有多档亮度？在一个周期里安排不同长度的点亮时间。",
      sections: [
        {
          heading: "先看周期，再看高电平宽度",
          text: "脉宽调制简称 PWM。频率 f 表示每秒重复几次，周期 T 等于 1/f。占空比 D 是一个周期内高电平所占的比例。令频率为 500 Hz，占空比为 25%，可以算出每次灯亮和熄灭的时间。",
          code: "波形计算 · 高电平有效\nT = 1000 / 500 = 2 ms\n亮灯时间 = 2 × 0.25 = 0.5 ms\n熄灯时间 = 2 − 0.5 = 1.5 ms"
        },
        {
          heading: "把波形和平均值分开",
          text: "若理想输出在 0 V 和 3.3 V 之间切换，25% 占空比对应的周期平均电压为 0.825 V。用足够快的示波器仍能看到两个电平。若亮灯期间电流恒定，平均电流约为亮灯电流的四分之一。人眼感受到的亮度还受视觉响应影响，不能直接按这个比例换算。"
        },
        {
          heading: "只改变一个变量",
          text: "在实验中先固定占空比，把频率从 10 Hz 调到 1000 Hz。比较每个周期的亮灯时间，再比较整秒累计亮灯时间。频率越高，每次脉冲越短，脉冲次数也越多。判断高速信号时以波形读数为准，屏幕刷新率会限制动画表现。"
        }
      ],
      quiz: {
        question: "频率由 500 Hz 增至 1000 Hz，占空比保持 25%。单个高电平脉冲多宽？",
        options: ["0.25 ms", "0.5 ms", "1 ms"],
        answer: 0,
        explain: "新周期是 1 ms，取四分之一得到 0.25 ms。整秒累计的高电平时间仍为 250 ms。"
      },
      source: { name: "Arduino · Basics of PWM", url: "https://docs.arduino.cc/learn/microcontrollers/analog-output/" }
    },
    {
      title: "把调光滑块接到驱动接口",
      minutes: 9,
      intro: "界面传来 0 到 100 的整数百分比，驱动接口接收 8 位整数。写一个可以单独测试的转换函数，再检查端点和舍入。",
      sections: [
        {
          heading: "把输入映射到 256 个档位",
          text: "8 位无符号数可取 0 到 255。先把输入限制在约定范围，再乘以 255 并除以 100。整数除法会截掉小数，加 50 再除以 100，可对非负结果四舍五入。如果先算 pct / 100，所有小于 100 的合法整数都会被截成 0。",
          code: "// Arduino C++，百分比转换\nint duty8(int pct) {\n  if (pct < 0) pct = 0;\n  if (pct > 100) pct = 100;\n  return (pct * 255 + 50) / 100;\n}\n// 在支持 PWM 的引脚上调用\n// analogWrite(pwmPin, duty8(50));"
        },
        {
          heading: "从需求写出测试",
          text: "先选范围外、端点和中点，再检查相邻输入的输出是否单调。这样既可以抓住越界，也可以发现先除后乘造成的大段零值。50% 对应的理想编码是 127.5，函数给出 128，存在一个很小的量化误差。",
          code: "测试向量 · 输入百分比与预期编码\n输入    -1    0   25   50   100   101\n输出     0    0   64  128   255   255"
        },
        {
          heading: "把实验参数带回开发板",
          text: "在实验中固定频率，记录 25%、50% 和 75% 三档的高电平宽度。移植时确认开发板的 PWM 引脚、默认分辨率和定时器频率。这里的 analogWrite 调用调整占空比，单靠这个参数无法指定脉冲频率。"
        }
      ],
      quiz: {
        question: "驱动希望 75% 的占空比。上面的 duty8(75) 返回哪个整数？",
        options: ["192", "191", "75"],
        answer: 1,
        explain: "75 × 255 / 100 等于 191.25，四舍五入得到 191。256 是可用档位总数，最大编码为 255。"
      },
      source: { name: "Arduino · analogWrite()", url: "https://docs.arduino.cc/language-reference/en/functions/analog-io/analogWrite/" }
    }
  ],
  industrial: [
    {
      title: "把传感器读数变成测点",
      minutes: 7,
      intro: "同样显示 72.4 ℃，一个数是刚采到的，另一个数来自十分钟前已经断线的设备。监控画面怎样才能让人看出区别？",
      sections: [
        {
          heading: "先定义一条数据的含义",
          text: "在工业监控软件中，可以用一个测点标识设备上的一个变量。为电机绕组温度指定稳定的测点名，把数值、单位、采样时间和质量标记放在一起。这样趋势图、告警和历史记录都能引用同一个数据源。",
          code: "// JavaScript，网关上报样例\nconst sample = {\n  tag: 'line1.motor1.windingTemp',\n  value: 72.4, unit: '°C',\n  sampledAt: '2026-01-01T08:00:00Z',\n  quality: 'good'\n};"
        },
        {
          heading: "过期和测量失败是两种问题",
          text: "假设传感器每秒应上报一次，且两端时钟已同步。课程示例规定，距采样过去 3 秒以上就标记为过期。即使刚收到消息，也要核对采样时间，网络恢复后可能集中补发旧记录。质量异常则说明这次测量本身存疑，即使刚测过也要单独标注。试着给两种故障分别设计一条面向操作员的提示。"
        },
        {
          heading: "给无效读数留一个位置",
          text: "传感器断线时如果强行写入 0，趋势图会出现虚假的骤降，高温报警还可能误解除。可以保留最后一个有效读数并标记其时间，同时显示数据中断。在本课模型中，无效样本暂停温度判定，并单独记录数据故障。"
        }
      ],
      quiz: {
        question: "当前为 08:00:10，刚收到采样于 08:00:04、质量为 good 的读数。按示例规则，监控画面怎么处理？",
        options: ["直接作为实时温度", "改写为 0 ℃", "标注过期，保留原采样时间"],
        answer: 2,
        explain: "样本已过去 6 秒，超过 3 秒限制。收到数据的时刻无法替代采样时刻，质量正常也无法保证数据足够新。"
      },
      source: { name: "Ignition · Quality Codes and Overlays", url: "https://docs.inductiveautomation.com/docs/8.3/platform/tags/quality-codes-and-overlays" }
    },
    {
      title: "从采样流中提取报警事件",
      minutes: 7,
      intro: "温度每秒更新一次，高温持续一分钟。若每条超限数据都触发一条新通知，操作员很快就会看到几十条意思相同的消息。",
      sections: [
        {
          heading: "区分状态和事件",
          text: "先从单一阈值开始。温度达到 80 ℃ 就进入报警状态，低于 80 ℃ 就回到正常状态。每次更新都要计算当前状态，只有状态发生变化才生成一条事件。下方示例只接收质量合格、时间有效的温度。阈值为教学设定。",
          code: "// JavaScript，按时间顺序处理一个测点\nlet active = false;\nfunction ingest(temp) {\n  const next = temp >= 80;\n  if (next === active) return;\n  active = next;\n  console.log(active ? '触发' : '解除');\n}"
        },
        {
          heading: "手动跟踪一次输入",
          text: "从正常开始，按顺序输入 77、80、83、82、79 ℃。第 2 次采样触发报警，接下来两次仍然处于高温状态。直到第 5 次采样才产生解除事件。五个采样点应完整保留在趋势图上，事件表只增加两行。"
        },
        {
          heading: "保留能复盘的字段",
          text: "每条事件记录测点、时间、当时温度、旧状态和新状态。接入第二台电机时，为每个测点单独保存 active。若两台电机共用一个变量，第二台电机的正常温度就可能解除第一台电机的高温报警。可以用测点名作为映射表的键，分别存储状态。"
        }
      ],
      quiz: {
        question: "单阈值为 80 ℃，初始正常。输入 81、82、78、77、80 ℃ 后，事件表按顺序增加什么？",
        options: ["触发、解除、触发", "触发、触发、解除、解除、触发", "触发、解除"],
        answer: 0,
        explain: "第 1、3、5 个点发生状态变化。第 5 个点正好达到 80 ℃，按本课的包含等号规则重新触发。"
      },
      source: { name: "Ignition · Configuring Alarms", url: "https://docs.inductiveautomation.com/docs/8.3/platform/alarming/configuring-alarms" }
    },
    {
      title: "用滞回抑制阈值抖动",
      minutes: 8,
      intro: "测量值在 79.9 ℃ 和 80.1 ℃ 之间交替，报警仍然来回切换。给进入和退出报警状态各设一个条件，观察变化。",
      sections: [
        {
          heading: "同一个温度可以有两种状态",
          text: "本课设定温度达到 80 ℃ 时触发，回落到 75 ℃ 或更低时才解除。两个阈值之间相差 5 ℃，这就是这里的滞回宽度。若当前温度为 78 ℃，从 72 ℃ 升上来时保持正常，从 83 ℃ 降下来时则保持报警。结果取决于此前的状态。"
        },
        {
          heading: "把状态转移写成纯函数",
          text: "调用方传入旧状态和新温度，函数返回新状态。已经报警时只检查解除条件，正常时只检查触发条件。写成下面的形式，两个等号对应的行为都能直接读出来，也方便在没有设备时单独测试。",
          code: "// JavaScript，温度单位为摄氏度\nfunction step(active, temp) {\n  if (temp >= 80) return true;\n  if (temp <= 75) return false;\n  return active;\n}"
        },
        {
          heading: "用相同的输入比较两套规则",
          text: "从正常状态回放 79、81、79、80、76、75 ℃。单阈值规则会触发两次、解除两次。采用滞回后，只在 81 ℃ 触发一次，在 75 ℃ 解除一次。继续增大滞回宽度会让解除所需的降温幅度变大，复盘时还要看报警持续了多久。"
        }
      ],
      quiz: {
        question: "初始正常，依次输入 78、80、77、75、78 ℃。按双阈值规则，每次采样后是什么状态？",
        options: ["正常、报警、正常、正常、正常", "正常、报警、报警、正常、正常", "正常、报警、报警、报警、报警"],
        answer: 1,
        explain: "达到 80 ℃ 触发，在 77 ℃ 保持报警，到 75 ℃ 解除。最后回到 78 ℃ 时仍为正常。"
      },
      source: { name: "Ignition 8.1 · Tag Alarm Properties", url: "https://docs.inductiveautomation.com/docs/8.1/platform/tags/tag-properties/tag-alarm-properties" }
    },
    {
      title: "回放日志，验证报警逻辑",
      minutes: 9,
      intro: "一次修改让报警更少了。要知道它消除了抖动，还是漏掉了真正的越限，需要能重放同一批样本并核对每个关键时刻。",
      sections: [
        {
          heading: "为上下边界分别设计测试",
          text: "沿用上一课的 step 函数。先用 79.9、80 和 80.1 ℃ 测试触发边界，再让状态从报警开始，用 75.1、75 和 74.9 ℃ 测试解除边界。额外加入两次 78 ℃，分别放在触发前和触发后，确认程序能记住旧状态。",
          code: "// JavaScript，和上一课的 step 一起运行\nlet active = false;\nconst input = [78, 80, 78, 75.1, 75, 78];\nconst want = [false, true, true, true, false, false];\ninput.forEach((t, i) => {\n  active = step(active, t);\n  console.assert(active === want[i], i, t);\n});"
        },
        {
          heading: "核对确认和解除的时间",
          text: "事件表中，确认表示操作员已经看到报警，解除表示测量值满足恢复条件。08:00 触发，08:02 被确认，08:05 才解除。这个案例中，确认耗时 2 分钟，高温报警持续 5 分钟。若用确认时间替代解除时间，统计就会少算 3 分钟。"
        },
        {
          heading: "留下可重复的验收记录",
          text: "去实验里分别尝试窄滞回和宽滞回。记录阈值、初始状态、样本顺序、预期与实际触发点。若两次事件总数相同，还要看各自的触发和解除时刻。仅比较总数，可能漏掉提前一拍解除的错误。"
        }
      ],
      quiz: {
        question: "08:00 在 81 ℃ 触发，08:01 操作员确认，08:03 为 76 ℃，08:06 为 75 ℃。期间没有其他采样，报警持续多久？",
        options: ["1 分钟", "3 分钟", "6 分钟"],
        answer: 2,
        explain: "确认只记录响应动作。76 ℃ 仍处于滞回区，直到 08:06 测到 75 ℃ 才满足解除条件。"
      },
      source: { name: "Ignition · Alarm Journal Table", url: "https://docs.inductiveautomation.com/docs/8.3/appendix/components/perspective-components/perspective-display-palette/perspective-alarm-journal-table" }
    }
  ],
  robot: [
    {
      title: "给机械臂建立坐标系",
      minutes: 6,
      intro: "仿真图上，机械臂明明抬起来了，程序里的 y 却在变小。先把机械臂所在的平面和屏幕上的像素坐标分开。",
      sections: [
        {
          heading: "把肩关节放在原点",
          text: "实验中的机械臂由两根刚性杆组成。肩关节固定在原点，第一根杆长 120 mm，连接肩与肘。第二根杆长 90 mm，连接肘与末端。约定向右为 x 正方向，向上为 y 正方向，逆时针旋转为正。两杆沿正 x 轴伸直时，末端在 (210, 0) mm。"
        },
        {
          heading: "从毫米换算为像素",
          text: "假设画布原点在左上角，屏幕向下时像素纵坐标增大。将肩关节画在像素点 (300, 250)，比例为每毫米 1.2 像素。横向偏移加到肩部横坐标上，纵向偏移则要从肩部纵坐标中减去。",
          code: "// JavaScript，输入单位为 mm\nfunction toPixel(x, y) {\n  return [300 + 1.2 * x, 250 - 1.2 * y];\n}\n// toPixel(50, 100) 得到 [360, 130]"
        },
        {
          heading: "用三个点验证映射",
          text: "依次画出原点、正 x 轴上的点和正 y 轴上的点。它们应该分别出现在肩部、肩部右方和肩部上方。以后缩放或平移画布，只修改显示函数。计算连杆位置和目标误差时始终使用毫米，避免窗口大小影响实验成绩。"
        }
      ],
      quiz: {
        question: "采用上面的像素映射，物理位置 (−50, 50) mm 落在哪个像素点？",
        options: ["(240, 190)", "(240, 310)", "(360, 190)"],
        answer: 0,
        explain: "向左 50 mm 对应横坐标减 60，向上 50 mm 对应屏幕纵坐标也减 60，因此得到 (240, 190)。"
      },
      source: { name: "华盛顿大学 · 平面机械臂坐标与运动学（PDF）", url: "https://faculty.washington.edu/chx/teaching/robotics/8-Jacobean-And-Manipulator-Velocity.pdf#page=2" }
    },
    {
      title: "从肩角算出肘关节位置",
      minutes: 7,
      intro: "先忽略第二根杆。已知肩关节转过的角度，第一根杆的末端会沿一条半径为 120 mm 的圆弧移动。",
      sections: [
        {
          heading: "把一根杆分成两个投影",
          text: "肩角 θ₁ 从正 x 轴算起。将第一根杆在两条坐标轴上做投影，横向位移是 120 乘以余弦，纵向位移是 120 乘以正弦。把肩角设为 30°，得到肘关节坐标约 (103.92, 60) mm。若肩角改成 −30°，横坐标不变，纵坐标变号。"
        },
        {
          heading: "让角度单位出现在函数接口中",
          text: "滑块通常显示角度值，JavaScript 的正弦和余弦函数接收弧度。180° 对应 π 弧度，所以把角度乘以 π/180 再进入三角函数。让变量名带上 Deg 或 Rad，有助于发现遗漏转换和重复转换。",
          code: "// JavaScript，角度输入，毫米输出\nfunction elbow(shoulderDeg) {\n  const aRad = shoulderDeg * Math.PI / 180;\n  return [120 * Math.cos(aRad),\n          120 * Math.sin(aRad)];\n}"
        },
        {
          heading: "用两个条件互相补充",
          text: "无论肩部如何旋转，肘部到原点的距离都应接近 120 mm。只验证长度还查不出角度单位错误，因为任何角度都满足这个条件。再补一个方向明确的测试，肩角 90° 时应接近 (0, 120)，比较时允许微小的浮点误差。"
        }
      ],
      quiz: {
        question: "肩角为 −90°，理论上肘关节在什么位置？",
        options: ["(0, 120) mm", "(−120, 0) mm", "(0, −120) mm"],
        answer: 2,
        explain: "从向右开始顺时针旋转四分之一圈，杆指向正下方。此时余弦为 0，正弦为 −1。"
      },
      source: { name: "华盛顿大学 · 平面二连杆模型", url: "https://faculty.washington.edu/chx/teaching/robotics/8-Jacobean-And-Manipulator-Velocity.pdf#page=2" }
    },
    {
      title: "写出二连杆正运动学",
      minutes: 9,
      intro: "只转肩关节时，第二根杆也会跟着转。要从两个关节角算出末端坐标，先弄清肘角是相对谁测量的。",
      sections: [
        {
          heading: "算出第二根杆的绝对方向",
          text: "实验把肘角 θ₂ 定义为从第一根杆的向前延长线开始旋转的角度。第一根杆已经相对正 x 轴偏转 θ₁，因此第二根杆相对正 x 轴的方向为 θ₁ + θ₂。若肩角为 60°、肘角为 −60°，第二根杆就水平向右。"
        },
        {
          heading: "先求肘部，再叠加位移",
          text: "第一根杆的投影给出肘关节位置，第二根杆的投影给出从肘关节到末端的位移。把横向分量相加，再把纵向分量相加，就得到了末端在基座坐标系中的位置。已知关节角求末端位置的过程叫作正运动学。",
          code: "// JavaScript，输入为角度，输出为 mm\nfunction forward(q1Deg, q2Deg) {\n  const rad = Math.PI / 180;\n  const a = q1Deg * rad;\n  const b = (q1Deg + q2Deg) * rad;\n  return [120 * Math.cos(a) + 90 * Math.cos(b),\n          120 * Math.sin(a) + 90 * Math.sin(b)];\n}"
        },
        {
          heading: "挑一个能暴露错误的姿态",
          text: "取肩角 60°、肘角 −60°，肘部约在 (60, 103.92)，末端约在 (150, 103.92)。如果计算第二根杆的位移时直接用肘角求投影，就会错误地指向右下方。测试时若只用肩角 0°，这两种写法碰巧相同，错误会被漏掉。"
        }
      ],
      quiz: {
        question: "当肩角为 90°、肘角为 −90° 时，末端坐标是多少？",
        options: ["(0, 30) mm", "(90, 120) mm", "(−90, 120) mm"],
        answer: 1,
        explain: "第一根杆向上 120 mm，第二根杆的绝对角度为 0°，从肘部向右再走 90 mm。"
      },
      source: { name: "Modern Robotics §4.1.1 · 空间坐标系下的指数积公式", url: "https://modernrobotics.northwestern.edu/nu-gm-book-resource/4-1-1-product-of-exponentials-formula-in-the-space-frame/" }
    },
    {
      title: "判断目标能否到达",
      minutes: 9,
      intro: "在屏幕上标一个目标点，反复调节两个关节也碰不到。先检查机械臂的可达范围，再决定如何调整。",
      sections: [
        {
          heading: "关节限制改变了可达区域",
          text: "两杆伸直时，末端距离肩部最远，为 210 mm。如果能完全折回，最近距离是 30 mm。但实验把肘角限制为 −150° 到 150°，折不到 180°。用两个连杆向量相加后求长度，得到下面的关系。肩角只改变整体朝向。把肩部从 −180° 转到 180°，可达位置就围成了圆环。",
          code: "几何推导 · r 为末端到肩部的距离\nr² = 120² + 90² + 2 × 120 × 90 × cos(θ₂)\nθ₂ = 0° 时，r = 210 mm\nθ₂ = ±150° 时，r ≈ 61.59 mm"
        },
        {
          heading: "把调姿态拆成两步",
          text: "目标在可达区域内时，先调肘角大小，让末端与目标到原点的距离接近。然后保持肘角，调肩角把末端转向目标。这里肩部能覆盖整圈，模型忽略障碍物。若将来进一步限制肩角或加入障碍，还要核对运动路径。"
        },
        {
          heading: "用距离判定是否命中",
          text: "用末端和目标的横纵坐标差计算直线距离，再与实验的 2 mm 容差比较。横纵各差 1.5 mm 时，实际误差约 2.12 mm。若把两条轴分别判断，很容易把这类目标误判为达标。",
          code: "// JavaScript，所有坐标以 mm 计\nfunction errorMm(x, y, tx, ty) {\n  return Math.hypot(x - tx, y - ty);\n}"
        }
      ],
      quiz: {
        question: "在本实验的连续角度模型中，只考虑关节范围，以下哪个目标可以精确到达？",
        options: ["(40, 0) mm", "(160, 160) mm", "(60, 80) mm"],
        answer: 2,
        explain: "三个目标离原点分别为 40、约 226.27 和 100 mm。只有 100 mm 在约 61.59 到 210 mm 之间。"
      },
      source: { name: "Modern Robotics · 任务空间与工作空间", url: "https://modernrobotics.northwestern.edu/nu-gm-book-resource/2-5-task-space-and-workspace/" }
    }
  ],
  iot: [
    {
      title: "跟踪一条 MQTT 消息",
      minutes: 6,
      intro: "一台电机每秒上报温度。监控大屏要显示最新值，历史服务要存档，后来又多了一个报警服务。电机端需要逐个调用三个接口吗？",
      sections: [
        {
          heading: "把消息交给代理",
          text: "MQTT 使用发布与订阅模型。传感器客户端把消息发布给消息代理，也叫 Broker。大屏和历史服务各自连接代理，订阅感兴趣的主题。代理根据订阅规则转发消息。新增报警服务时，只要它也订阅相应主题，电机端就能沿用原有发布逻辑。"
        },
        {
          heading: "区分消息的去向和内容",
          text: "主题名用于匹配订阅，载荷承载测量结果。以下用 JSON 表达温度和序号。MQTT 可以传递不同格式的字节数据，发送方和接收方要另外约定编码、字段和单位。同一个温度主题下，72.4 ℃ 和 85.0 ℃ 都会被转发给匹配该主题的订阅者。",
          code: '消息样例 · 载荷为 JSON\n主题    factory/line1/motor1/temp\n载荷    {"value":72.4,"unit":"°C","seq":41}'
        },
        {
          heading: "把阈值判断留给接收方",
          text: "如果大屏要显示全部温度，报警服务只关心达到 80 ℃ 的读数，两者可以订阅同一个主题。报警服务收到数据后再解析数值。诊断漏报时先检查消息有没有被路由过来，再检查接收方有没有正确解析和判断。"
        }
      ],
      quiz: {
        question: "大屏与历史服务均已在线并成功订阅同一温度主题。代理收到一条匹配消息，在普通独立订阅下会向谁转发？",
        options: ["只向最先订阅的服务", "向两个订阅者分别转发", "根据温度数值二选一"],
        answer: 1,
        explain: "独立订阅可以一对多分发。主题匹配决定转发的对象，业务服务根据载荷执行自己的处理。"
      },
      source: { name: "Eclipse Mosquitto · MQTT 发布与订阅", url: "https://mosquitto.org/man/mqtt-7.html" }
    },
    {
      title: "给车间设计主题层级",
      minutes: 7,
      intro: "产线增加到两条，每条都有多台电机。你希望能单独查看某台电机，也能一次选出某条产线的全部温度。",
      sections: [
        {
          heading: "从查询需求反推命名",
          text: "用斜杠把主题划成层级。本例约定每个主题依次记录工厂、产线、设备和指标。把会变化的数值放在载荷中，让主题保持稳定。给新设备分配标识后，订阅者只需要知道它遵守同一套层级约定，就能按产线或设备选择数据。",
          code: "主题样例 · 每条四层\nfactory/line1/motor1/temp\nfactory/line1/motor1/speed\nfactory/line1/motor2/temp\nfactory/line2/motor2/speed"
        },
        {
          heading: "精确订阅要逐字符一致",
          text: "先只订阅第一条主题，预期只得到一号线一号电机的温度。把 temp 改成 Temp，或者在末尾多打一个斜杠，就会得到另一个主题。MQTT 区分大小写，末尾的斜杠还会额外引入一个空层级。调试时可以把主题拆成数组逐层比较。",
          code: "// JavaScript，保留空层级\n'factory/line1/motor1/temp/'.split('/')\n// ['factory', 'line1', 'motor1', 'temp', '']"
        },
        {
          heading: "区分协议规则和团队约定",
          text: "团队可以要求指标名全部小写、层级完整且非空。在发布端做校验，发现错误就记录原始主题。订阅端若自行删掉空层级或统一转成小写，排查时就很难重现代理实际匹配的结果。可以用包含大写字母和空层级的输入给发布端各写一条单元测试。"
        }
      ],
      quiz: {
        question: "精确订阅 factory/line1/motor1/temp，以下哪条发布能匹配？",
        options: ["factory/line1/motor1/temp", "factory/line1/motor1/Temp", "factory/line1/motor1/temp/"],
        answer: 0,
        explain: "第一条完全相同。第二条改变了大小写，第三条多了一个空层级。"
      },
      source: { name: "OASIS · MQTT 3.1.1 第 4.7 节", url: "https://docs.oasis-open.org/mqtt/mqtt/v3.1.1/os/mqtt-v3.1.1-os.html" }
    },
    {
      title: "用 + 和 # 精准订阅",
      minutes: 8,
      intro: "订阅一号线全部电机的温度，同时排除速度和其他产线。写规则前，先把要固定的层级和允许变化的层级标出来。",
      sections: [
        {
          heading: "只让一个层级变化",
          text: "单层通配符 + 恰好匹配一个层级，而且必须独占这一层。将设备名换成 +，其余三层固定，就能接收一号线任意设备的 temp 消息。它不检查设备名是否以 motor 开头，因此如果同一层还有风机，风机温度也会命中。",
          code: "订阅    factory/line1/+/temp\n命中    factory/line1/motor2/temp\n命中    factory/line1/fan1/temp\n排除    factory/line1/motor2/speed"
        },
        {
          heading: "保留前缀，接收整棵子树",
          text: "多层通配符 # 匹配零个或更多后续层级，必须单独占据最后一层。factory/line1/# 能匹配一号线下的各项指标，也能匹配 factory/line1 本身。需要固定指标名时，不能在 # 后面继续追加 /temp。"
        },
        {
          heading: "先检查表达式能不能用",
          text: "发布消息要给出具体主题名，通配符用于订阅过滤器。motor+ 这样的局部通配写法无效。若确实只想选电机，可以把设备类型独立成一层，例如 factory/line1/motor/+/temp，或者在订阅者中再按设备清单筛选。"
        }
      ],
      quiz: {
        question: "在约定的四层主题中，要接收所有产线、所有设备的 speed 指标，同时排除 temp。哪个过滤器合适？",
        options: ["factory/#/speed", "factory/+/speed", "factory/+/+/speed"],
        answer: 2,
        explain: "产线和设备各占一层，需要两个 +。第一项中 # 后还有内容，第二项则只给产线和设备合计留了一层。"
      },
      source: { name: "Eclipse Mosquitto · Topics and Subscriptions", url: "https://mosquitto.org/man/mqtt-7.html" }
    },
    {
      title: "给订阅规则写回归测试",
      minutes: 9,
      intro: "新规则终于收到了目标温度，但也把二号线的数据混进了看板。如何证明确实只收到了想要的那批消息？",
      sections: [
        {
          heading: "先写正例和反例",
          text: "为一号线温度看板准备两条目标消息，再做两条只改动一个层级的干扰消息。按编号记录预期命中集合。比对集合能发现漏收和误收恰好相抵的情况，单看接收总数则会漏掉这类错误。",
          code: "输入样本 · 预期命中 A、B\nA  factory/line1/motor1/temp\nB  factory/line1/motor2/temp\nC  factory/line2/motor2/temp\nD  factory/line1/motor2/speed"
        },
        {
          heading: "实现一个限定范围的匹配器",
          text: "下面的函数处理已通过语法检查、只包含字面量和 + 的普通工厂主题。先检查层数相同，再逐层比较。保持空层级能与 MQTT 的单层匹配规则一致。如果团队要求设备名非空，应在主题校验环节另外检查。",
          code: "// JavaScript，仅用于上述工厂主题和 +\nfunction matches(filter, topic) {\n  const f = filter.split('/');\n  const t = topic.split('/');\n  return f.length === t.length &&\n    f.every((v, i) => v === '+' || v === t[i]);\n}"
        },
        {
          heading: "用反例定位错误",
          text: "如果 C 混入，优先检查产线这一层是否放宽了。如果 D 混入，检查末尾是否错用了 + 或 #。最后再加一条嵌套更深的主题，验证固定层数的规则不会误收。去实验中更换过滤器，先预测结果，再逐条核对。每修正一处规则，都把原来的输入完整跑一遍，确保新修改没有影响先前已经通过的样本。"
        }
      ],
      quiz: {
        question: "预期命中 A、B，实际命中 A、C。按照这组测试样本，应如何描述结果？",
        options: ["漏收 B，误收 C", "命中总数相同，测试通过", "只漏收 B，C 不影响结果"],
        answer: 0,
        explain: "预期集合减去实际集合得到漏收的 B，实际集合减去预期集合得到误收的 C。二者都为空才表示这组样本通过。"
      },
      source: { name: "OASIS · MQTT 3.1.1 主题匹配规则", url: "https://docs.oasis-open.org/mqtt/mqtt/v3.1.1/os/mqtt-v3.1.1-os.html" }
    }
  ]
};
