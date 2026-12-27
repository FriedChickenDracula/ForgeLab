(() => {
  // 自测、在线验收和下载脚本共用返回类型。Python 的 True == 1，故不能只比值。
  const contracts = {
    embedded: {
      fn:'step', require:'0 至 100 的整数 int，不接受浮点数或布尔值',
      test:'type(value) is int and 0 <= value <= 100',
      other:'pulse_us 返回整数微秒数。replay 返回列表，每项为两个整数构成的元组。'
    },
    industrial: {
      fn:'update', require:'元组 (bool, int)，计数只能为 0 或 1，例如 (True, 0)',
      test:'type(value) is tuple and len(value) == 2 and type(value[0]) is bool and type(value[1]) is int and value[1] in (0, 1)',
      other:'replay 返回事件列表，每条事件为 (整数秒数, 通道名, 事件名)。'
    },
    robot: {
      fn:'tip', require:'两个有限数值组成的元组或列表，坐标不能用布尔值',
      test:'type(value) in (tuple, list) and len(value) == 2 and all(type(x) in (int, float) and math.isfinite(x) for x in value)',
      tolerance:1e-6,
      other:'末端距离误差需小于 0.000001 mm。sample 返回角度元组列表，原路径点须保留，插值误差需小于 0.000001°。inspect 返回整数编号列表。'
    },
    iot: {
      fn:'match', require:'布尔值 True 或 False',
      test:'type(value) is bool',
      other:'valid 也返回布尔值。route 返回字典，键为业务名，值为记录编号列表。'
    }
  };
  // 校验标记随原有输出保存，改动验收语义时递增版本。
  for (const c of Object.values(contracts)) c.stamp = `工栈验收 · ${c.fn} · 规则 2`;

  function checker(c) {
    const points = c.tolerance ? `
    import math

    def near(value, expected):
        return (${c.test}
                and math.hypot(value[0] - expected[0], value[1] - expected[1]) < ${c.tolerance})
` : '';
    const compare = c.tolerance ? `
        if fn is tip:
            return near(value, expected)
        if fn is sample:
            return (type(value) is list and len(value) == len(expected)
                    and all(type(p) is tuple and near(p, q) and (q not in args[0] or p == q)
                            for p, q in zip(value, expected)))` : '';
    return `${points}
    def exact(value, expected):
        if type(value) is not type(expected):
            return False
        if type(value) in (list, tuple):
            return (len(value) == len(expected)
                    and all(exact(v, e) for v, e in zip(value, expected)))
        if type(value) is dict:
            return (value.keys() == expected.keys()
                    and all(exact(value[k], v) for k, v in expected.items()))
        return value == expected

    def matches(fn, args, value, expected):${compare}
        return exact(value, expected)

    results = []
    for name, cases in tests:
        for fn, args, expected in cases:
            call = getattr(fn, "__name__", "函数") + "(" + ", ".join(map(repr, args)) + ")"
            try:
                value = fn(*args)
                if fn is ${c.fn} and not (${c.test}):
                    reason = "应返回${c.require}，实际 " + repr(value)[:140]
                elif matches(fn, args, value, expected):
                    continue
                else:
                    reason = "期望 " + repr(expected)[:180] + "，实际 " + repr(value)[:180]
            except Exception as exc:
                reason = type(exc).__name__ + " · " + " ".join(str(exc).splitlines())[:160]
            print("核对", name, call[:180], reason)
            results.append((name, False))
            break
        else:
            results.append((name, True))
    print("${c.stamp}")
    for name, ok in results:
        print("通过" if ok else "待完成", name)
`;
  }

  // 两个版本共用输入与验收条件。替换的仅是需要补全的函数体。
  const build = (contract, template, parts) => {
    function render(which) {
      return template.trim().replace(/^[ ]*@@(\w+)$/gm, (_, key) =>
        parts[key][which].trim().split('\n').map(s => s ? '    ' + s : '').join('\n')
      ) + '\n';
    }
    return {starter: render(0), solution: render(1), contract};
  };

  const pwm = build(contracts.embedded, `
"""运行 python dimmer.py，观察每帧的 PWM 高电平时长。"""

PERIOD = 250          # 每个载波周期 250 个计数
TICK_US = 4           # 一个计数 4 微秒
FRAME_MS = 20         # 每 20 毫秒更新一次指令
LIMIT = 20            # 每帧最多改变 20 个百分点
INPUT = [0, 65, 110, 100, 100, 100, 10, 10, 10, -5, -5]


def step(last, request):
    """输入、输出均为整数百分比。先限幅到 0～100，再限制单帧变化量。"""
    @@step


def pulse_us(percent):
    """将有效百分比换算为最接近的计数，恰好半格向上取整，返回整数微秒数。"""
    @@pulse


def replay(requests):
    """从 0 开始，返回 (下发百分比, 单周期高电平微秒数) 整数元组的列表。"""
    @@replay


def main():
    try:
        rows = replay(INPUT)
        print("时间/ms   请求/%   下发/%   高电平/μs")
        for i, (p, width) in enumerate(rows):
            print(f"{i * FRAME_MS:7} {INPUT[i]:8} {p:8} {width:12}")
    except Exception as exc:
        print("回放失败", exc)
    # 每项依次核对 (函数, 输入元组, 期望值)，遇到错误时给出反例。
    tests = [
        ("上下限", [(step, (95, 120), 100), (step, (3, -8), 0)]),
        ("双向斜坡", [(step, (10, 90), 30), (step, (85, 3), 65)]),
        ("就近到达", [(step, (50, 57), 57), (step, (60, 55), 55), (step, (0, 0), 0)]),
        ("计数取整", [(pulse_us, (p,), width) for p, width in
                    [(0, 0), (1, 12), (2, 20), (25, 252), (100, 1000)]]),
        ("整段回放", [(replay, (INPUT,), [(0, 0), (20, 200), (40, 400), (60, 600), (80, 800),
                   (100, 1000), (80, 800), (60, 600), (40, 400), (20, 200), (0, 0)])]),
        ("独立回放", [(replay, ([],), []), (replay, ([3, 60, 45],), [(3, 32), (23, 232), (43, 432)])]),
    ]
${checker(contracts.embedded)}


if __name__ == "__main__":
    main()
`, {
    step: [
      `# TODO 先得到合法目标值，再从 last 向它靠近。
return last`,
      `target = max(0, min(100, request))
change = max(-LIMIT, min(LIMIT, target - last))
return last + change`
    ],
    pulse: [
      `# TODO 先求高电平计数，再换算成微秒。
return 0`,
      `counts = (percent * PERIOD + 50) // 100
return counts * TICK_US`
    ],
    replay: [
      `# TODO 保存上一帧的下发值，调用 step 和 pulse_us。
return [(0, 0) for _ in requests]`,
      `last = 0
rows = []
for request in requests:
    last = step(last, request)
    rows.append((last, pulse_us(last)))
return rows`
    ]
  });

  const alarm = build(contracts.industrial, `
"""运行 python alarms.py，回放两台设备的温度采样。"""

HIGH, LOW = 80, 75
REQUIRED = 2
# 每秒采一次。None 表示该秒丢样。各通道在同一时间有固定处理顺序。
STREAMS = {
    "A": [77, 80, 81, 79, 80, 75, 76, 75, 74, 82],
    "B": [85, None, 80, 80, 81, None, 75, 75, 70, 71],
}


def update(active, count, value):
    """返回元组 (新告警状态 bool, 连续命中次数 int)。状态翻转时次数归零。"""
    @@update


def replay(streams):
    """输入为等长序列。按秒和通道顺序，返回状态变化的 (秒, 通道, 事件) 元组列表。"""
    @@replay


def main():
    try:
        events = replay(STREAMS)
        print("事件总数", len(events))
        for t, sensor, event in events:
            print(f"t={t}s  设备 {sensor}  {event}")
    except Exception as exc:
        print("回放失败", exc)
    # 每项依次核对 (函数, 输入元组, 期望值)，遇到错误时给出反例。
    tests = [
        ("上限含等号", [(update, (False, 1, 80), (True, 0)), (update, (False, 0, 80), (False, 1))]),
        ("下限含等号", [(update, (True, 1, 75), (False, 0)), (update, (True, 0, 75), (True, 1))]),
        ("滞回区清计数", [(update, (True, 1, 78), (True, 0)), (update, (False, 1, 78), (False, 0)),
                       (update, (False, 1, 79.99), (False, 0)), (update, (True, 1, 75.01), (True, 0))]),
        ("丢样时保持状态", [(update, (True, 1, None), (True, 0)), (update, (False, 1, None), (False, 0))]),
        ("瞬时越界", [(replay, ({"C": [71, 85, 72, 81, None, 84]},), []),
                   (replay, ({"A": [80, 80, 75, None, 74, 75]},), [(1, "A", "触发"), (5, "A", "恢复")])]),
        ("双通道回放", [(replay, (STREAMS,), [(2, "A", "触发"), (3, "B", "触发"),
                                            (7, "B", "恢复"), (8, "A", "恢复")])]),
        ("同秒事件", [(replay, ({"C": [81, 81], "D": [82, 82]},), [(1, "C", "触发"), (1, "D", "触发")]),
                   (replay, ({"D": [81, 81], "C": [82, 82]},), [(1, "D", "触发"), (1, "C", "触发")])]),
    ]
${checker(contracts.industrial)}


if __name__ == "__main__":
    main()
`, {
    update: [
      `# TODO 按当前状态选阈值，连续两次命中才翻转。丢样打断连续性。
return active, count`,
      `if value is None:
    return active, 0
hit = value <= LOW if active else value >= HIGH
count = count + 1 if hit else 0
if count >= REQUIRED:
    return not active, 0
return active, count`
    ],
    replay: [
      `# TODO 为每个通道保存独立状态。初始均为 (False, 0)。
return []`,
      `states = {sensor: (False, 0) for sensor in streams}
events = []
length = len(next(iter(streams.values()), []))
for t in range(length):
    for sensor, data in streams.items():
        active, count = states[sensor]
        states[sensor] = update(active, count, data[t])
        now, _ = states[sensor]
        if active != now:
            events.append((t, sensor, "触发" if now else "恢复"))
return events`
    ]
  });

  const robot = build(contracts.robot, `
"""运行 python path_check.py，比较两条关节路径的末端采样点。"""
from math import ceil, cos, hypot, radians, sin

L1, L2 = 120, 80           # 毫米
CENTER = (160.0, 69.28)    # 圆心，毫米
RADIUS = 8.0               # 半径，毫米
MAX_STEP = 10              # 相邻样本的单关节角差上限，度
DIRECT = [(-30, 60), (30, 60)]
VIA = [(-30, 60), (0, 90), (30, 60)]


def tip(a, b):
    """a 从正 x 轴逆时针量起，b 为相对角。返回两个有限数值构成的元组或列表。"""
    @@tip


def sample(points):
    """用满足步长限制的最少段数逐段等分，返回角度元组列表。接点只保留一次。"""
    @@sample


def inspect(points):
    """按顺序返回落在圆内或圆周上的末端采样点整数编号列表，从 0 开始。"""
    @@inspect


def main():
    try:
        for name, points in (("直达", DIRECT), ("途经", VIA)):
            hits = inspect(points)
            print(name, "命中编号", hits)
            for i, (a, b) in enumerate(sample(points)):
                x, y = tip(a, b)
                print(f"{i:2}  关节 ({a:6.1f}, {b:6.1f})°  末端 ({x:7.2f}, {y:7.2f}) mm")
    except Exception as exc:
        print("回放失败", exc)
    expected = [(0, 0), (5/3, 22/3), (10/3, 44/3), (5, 22)]
    # 每项依次核对 (函数, 输入元组, 期望值)，遇到错误时给出反例。
    tests = [
        ("水平伸直", [(tip, (0, 0), (200, 0))]),
        ("相对关节角", [(tip, (90, -90), (80, 120)), (tip, (-90, 90), (80, -120))]),
        ("步长与插值", [(sample, ([(0, 0), (5, 22)],), expected),
                    (sample, ([(25, 5), (0, 5)],), [(25, 5), (50/3, 5), (25/3, 5), (0, 5)])]),
        ("空路径和重复点", [(sample, ([],), []), (sample, ([(0, 0)] * 2,), [(0, 0)]),
                        (sample, ([(1, -1)],), [(1, -1)])]),
        ("接点去重", [(sample, (VIA,), [(-30, 60), (-20, 70), (-10, 80), (0, 90),
                                     (10, 80), (20, 70), (30, 60)])]),
        ("直达路径", [(inspect, (DIRECT,), [3]), (inspect, ([(0, 60)],), [0])]),
        ("途经路径", [(inspect, (VIA,), []), (inspect, ([],), []),
                   (inspect, ([(-30, 60), (0, 60), (30, 60)],), [3])]),
    ]
${checker(contracts.robot)}


if __name__ == "__main__":
    main()
`, {
    tip: [
      `# TODO 转弧度后，分别累加两段连杆的 x、y 投影。
return 0.0, 0.0`,
      `u, v = radians(a), radians(a + b)
return L1 * cos(u) + L2 * cos(v), L1 * sin(u) + L2 * sin(v)`
    ],
    sample: [
      `# TODO 求每段角差绝对值的最大值，再决定插值次数。
return list(points)`,
      `out = list(points[:1])
for (a, b), (c, d) in zip(points, points[1:]):
    da, db = c - a, d - b
    n = ceil(max(abs(da), abs(db)) / MAX_STEP)
    for i in range(1, n + 1):
        out.append((a + da * i / n, b + db * i / n))
return out`
    ],
    inspect: [
      `# TODO 先采样，再求末端坐标和到圆心的距离。不要提前四舍五入。
return []`,
      `hits = []
for i, (a, b) in enumerate(sample(points)):
    x, y = tip(a, b)
    if hypot(x - CENTER[0], y - CENTER[1]) <= RADIUS:
        hits.append(i)
return hits`
    ]
  });

  const iot = build(contracts.iot, `
"""运行 python router.py，离线回放已记录的 MQTT 主题。"""
# 本练习使用非空、短 ASCII 主题名，输入不含空字符。只验证通配符语法。
RULES = {
    "温度看板": ["plant/+/temp", "plant/A/temp"],
    "A 线归档": ["plant/A/#"],
    "运维": ["$SYS/#"],
}
MESSAGES = [
    ("m1", "plant/A/temp", "67"),
    ("m2", "plant/B/temp", "78"),
    ("m3", "plant/A", "online"),
    ("m4", "plant/A/temp/raw", "670"),
    ("m5", "$SYS/clients", "6"),
    ("m6", "plant//temp", "69"),
    ("m7", "plant/B/humidity", "32"),
]


def valid(pattern):
    """判断订阅过滤器是否非空且通配符位置合法，返回布尔值。"""
    @@valid


def match(pattern, topic):
    """匹配一个合法发布主题，返回布尔值。过滤器语法有误时返回 False。"""
    @@match


def route(rules, messages):
    """返回 {业务名: [命中的记录编号]}。同一行对同一业务只投递一次。"""
    @@route


def main():
    try:
        result = route(RULES, MESSAGES)
        for name in RULES:
            print(name, result.get(name, []))
    except Exception as exc:
        print("回放失败", exc)
    # 每项依次核对 (函数, 输入元组, 期望值)，遇到错误时给出反例。
    tests = [
        ("过滤器语法", [(valid, (p,), True) for p in ("#", "+", "/", "a/+/#")]
                     + [(valid, (p,), False) for p in ("", "a+", "a/#/b", "a/b#")]),
        ("单层和空层", [(match, ("a/+", "a/"), True), (match, ("a/+", "a"), False),
                    (match, ("a/+", "a/b/c"), False), (match, ("+/+/temp", "line0/unit/temp"), True)]),
        ("父层匹配", [(match, ("a/#", "a"), True), (match, ("a/#", "a/b/c"), True)]),
        ("系统主题", [(match, ("$SYS/#", "$SYS/count"), True), (match, ("#", "$SYS/count"), False),
                   (match, ("+/count", "$SYS/count"), False)]),
        ("非法过滤器", [(match, ("a/#/c", "a/b/c"), False), (match, ("", "a"), False),
                    (match, ("a/+/c", "a/b/c"), True)]),
        ("区分大小写", [(match, ("A/+", "a/b"), False), (match, ("A/+", "A/b"), True)]),
        ("重叠订阅", [(route, (RULES, MESSAGES), {"温度看板": ["m1", "m2", "m6"],
                         "A 线归档": ["m1", "m3", "m4"], "运维": ["m5"]})]),
        ("保留独立记录", [(route, ({"归档": ["#", "a/+"], "其他": []},
                         [("1", "a/b", "7"), ("2", "a/b", "7")]), {"归档": ["1", "2"], "其他": []})]),
    ]
${checker(contracts.iot)}


if __name__ == "__main__":
    main()
`, {
    valid: [
      `# TODO + 独占一层，# 只能单独出现在最后一层。
return False`,
      `if not pattern:
    return False
parts = pattern.split("/")
for i, part in enumerate(parts):
    if "+" in part and part != "+":
        return False
    if "#" in part and (part != "#" or i != len(parts) - 1):
        return False
return True`
    ],
    match: [
      `# TODO 按层匹配，处理空层、# 匹配零层及以 $ 开头的主题。
return False`,
      `if not valid(pattern):
    return False
levels = pattern.split("/")
if topic.startswith("$") and levels[0] in ("#", "+"):
    return False
parts = topic.split("/")
for i, token in enumerate(levels):
    if token == "#":
        return True
    if i >= len(parts) or token not in ("+", parts[i]):
        return False
return len(levels) == len(parts)`
    ],
    route: [
      `# TODO 对一项业务的多个过滤器做逻辑或，保留消息顺序。
return {name: [] for name in rules}`,
      `out = {name: [] for name in rules}
for record, topic, payload in messages:
    for name, patterns in rules.items():
        if any(match(p, topic) for p in patterns):
            out[name].append(record)
return out`
    ]
  });

  window.projects = {
    embedded: {
      title: '工作台渐变调光器',
      brief: '把突变的亮度指令变成平滑的 PWM 序列，检查每一帧的高电平时长。',
      goal: '模拟一盏高电平点亮的工作灯。上位机每 20 ms 下发一次整数占空比，灯具每帧最多改变 20 个百分点。把限幅、渐变和定时器计数拆成可独立测试的函数。',
      hours: 2, tags: ['PWM', '斜率限制', '定时器'], filename: 'dimmer.py', ...pwm,
      steps: [
        {title:'看懂两种时间尺度', text:'在终端运行 python dimmer.py，观察原始指令和初始全零输出。定时器每 4 μs 计一次，满 250 次开始下一周期。先算出每帧包含几个周期。', check:'一个 PWM 周期为 1 ms，每帧包含 20 个周期。'},
        {title:'拦截越界和突变', text:'补全 step。把请求夹到 0～100，再限制它与上一帧实际下发值之间的差。目标很近时直接到达，避免来回越过目标。', check:'从 10 请求 90 得到 30，从 95 请求 120 得到 100，从 60 请求 55 得到 55。'},
        {title:'把占空比换成计数', text:'补全 pulse_us。先算 250 个计数中有多少个保持高电平，取最近整数，遇到半格向上取整，最后乘以 4 μs。', check:'1% 对应 3 个计数即 12 μs，25% 对应 252 μs，100% 对应 1000 μs。'},
        {title:'回放整段指令', text:'补全 replay，每次回放从 0 开始。用脚本自带的 11 帧指令跑测试，再设计一组频繁反向变化的输入，把请求和下发值画在同一张折线图上。', check:'6 项测试通过。样例在 100 ms 达到 100%，200 ms 回到 0%。'}
      ],
      deliverables: ['补全的调光脚本和 6 项测试输出', '样例与自定义指令的两组对比曲线', '半格取整时的误差说明'],
      reflection: '若把更新间隔从 20 ms 缩短到 10 ms，怎样保持相同的最大变化速度？'
    },
    industrial: {
      title: '双通道温度告警回放器',
      brief: '从两路带噪声和丢样的温度记录中，提取真正需要关注的告警事件。',
      goal: '为模拟车间写一个离线事件提取器。每台设备连续两次采到至少 80 °C 才触发，连续两次采到至多 75 °C 才恢复。两条通道独立处理，日志只写入状态变化。',
      hours: 3, tags: ['状态机', '滞回', '事件日志'], filename: 'alarms.py', ...alarm,
      steps: [
        {title:'手标事件时间线', text:'运行 python alarms.py。按 STREAMS 中的下标从 0 秒开始，给两台设备各画一列。先圈出相邻两次越过同一阈值的位置，None 代表丢样。', check:'A 在第 2 秒首次触发。B 的第 1 秒丢样，首次触发推迟到第 3 秒。'},
        {title:'写出单通道状态机', text:'补全 update。正常状态只累计达到上限的样本，告警状态只累计达到下限的样本。命中两次就翻转状态并清零计数。', check:'80、80 可以触发，75、75 可以恢复。在 78 °C 时两种原状态都保持不变。'},
        {title:'让丢样打断计数', text:'先单独处理 None。保留当前告警状态并清零计数。当前样本不符合转换条件时也清零，再用瞬时尖峰测试。', check:'正常状态输入 81、None、84 不触发。告警状态输入 74、76、74 不恢复。'},
        {title:'合并两条事件流', text:'补全 replay。用字典保存每个通道的状态和计数。外层按秒递增，内层按输入的通道次序处理，比较新旧状态后决定是否记一条日志。', check:'7 项测试通过。样例只输出 4 条事件，依次为 A 触发、B 触发、B 恢复、A 恢复。'}
      ],
      deliverables: ['双通道回放脚本和测试输出', '带秒数的 4 条事件记录', '一组能暴露通道共享计数错误的输入'],
      reflection: '如果采样间隔会变化，连续两个样本与持续两秒的条件会在哪些情况下给出不同结论？'
    },
    robot: {
      title: '机械臂轨迹采样检查器',
      brief: '起点和终点都在圆外，途中会怎样？比较直达和增加途经点的两条路径。',
      goal: '对平面二连杆的关节角进行插值，找出末端落入指定圆形区域的采样点。两杆长 120 mm 和 80 mm，圆心为 (160, 69.28) mm，半径为 8 mm。模型只检查离散末端点，不覆盖连杆和采样间隙。',
      hours: 3, tags: ['正运动学', '线性插值', '几何检测'], filename: 'path_check.py', ...robot,
      steps: [
        {title:'校准关节坐标', text:'运行 python path_check.py。补全 tip，将角度换成弧度。第一杆的绝对角是 a，第二杆的绝对角是 a + b。把两杆在 x 和 y 轴上的投影分别相加。', check:'关节角 (0°, 0°) 对应 (200, 0) mm，(90°, −90°) 对应 (80, 120) mm。'},
        {title:'在关节空间补点', text:'补全 sample。取两个关节变化量绝对值的最大值，除以 10° 后向上取整，得到等分段数。保留首点，再追加各段的插值点。跳过完全重复的相邻点。', check:'直达和途经路径各有 7 个采样点，途经点 (0°, 90°) 只出现一次。'},
        {title:'标出命中的点', text:'补全 inspect。按顺序求末端坐标，用 hypot 计算到圆心的距离。距离小于或等于半径就记录从 0 开始的编号。仅在打印时保留两位小数。', check:'直达路径仅命中编号 3，对应关节角 (0°, 60°)。'},
        {title:'比较两种走法', text:'把两组坐标画在同一张图上，标出目标圆和途经点。记录默认测试结果，再把 MAX_STEP 临时改成 20，观察直达路径。比较后恢复默认步长。', check:'默认设置下 7 项测试通过，途经路径无命中。改成 20° 后直达路径漏掉中点，原测试会提示变化。'}
      ],
      deliverables: ['轨迹检查脚本和默认测试结果', '两条路径与圆形区域的叠加图', '10° 与 20° 两种采样间隔的对比记录'],
      reflection: '两次采样都在圆外，怎样构造一个中间经过圆内的例子？要继续缩小漏检范围，还可以检查哪些位置？'
    },
    iot: {
      title: '车间消息分流器',
      brief: '让一份 MQTT 消息日志同时服务温度看板、产线归档和运维监控。',
      goal: '为三个消费端编写离线分流逻辑，支持单层和多层通配符。每条输入记录对同一业务只分发一次，哪怕多条规则同时命中。保留原始顺序，全程使用内置样本，无需连接服务器。',
      hours: 3, tags: ['MQTT', '主题过滤', '消息路由'], filename: 'router.py', ...iot,
      steps: [
        {title:'拆解订阅规则', text:'运行 python router.py，查看 RULES 与 MESSAGES。按斜杠拆出每一层，保留空层。补全 valid，过滤器不能为空，+ 独占一层，# 仅能单独出现在末层。', check:'a/+/# 和 / 合法，a+、a/#/b 和空字符串均不合法。'},
        {title:'逐层匹配主题', text:'补全 match。普通层区分大小写，+ 恰好消耗一层，# 可匹配零层或更多层。先判断 # 再检查主题层数，最后确认没有多余层。', check:'a/+ 匹配 a/，不匹配 a。a/# 同时匹配 a 与 a/b/c。'},
        {title:'隔离系统主题', text:'遇到以 $ 开头的主题，如果过滤器第一层是 + 或 # 就直接拒绝。用显式的 $SYS/# 规则单独接收运维消息。', check:'$SYS/clients 只交给运维端，# 和 +/clients 都无法匹配它。'},
        {title:'处理重叠订阅', text:'补全 route。逐条查看消息，对每个业务用 any 合并过滤规则。两个内容相同但编号不同的记录仍需分别保留。', check:'8 项测试通过。温度看板收到 m1、m2、m6，A 线归档收到 m1、m3、m4，运维收到 m5。'}
      ],
      deliverables: ['分流脚本和 8 项测试结果', '三个消费端各自收到的消息编号', '一组含空层和重叠规则的扩展用例'],
      reflection: '如果用消息正文去重，同一台设备连续两次上报相同温度时，统计曲线会丢掉什么信息？'
    }
  };
})();
