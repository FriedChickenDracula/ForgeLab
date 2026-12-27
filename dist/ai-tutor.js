'use strict';
// Local retrieval only. Require a course-specific signal before ranking passages.
// A conversational continuation can reuse a lesson, an unrelated question cannot.
const localTutor=(()=>{
 const clean=s=>String(s??'').slice(0,450).normalize('NFKC').toLowerCase()
  .replace(/[‐‑‒–—]/g,'-').replace(/\b(?:mod\s+bus|modubs)\b/g,'modbus')
  .replace(/控温/g,'温控').replace(/臂长/g,'杆长').replace(/开窗划分/g,'窗口划分')
  .replace(/运功学/g,'运动学').replace(/追[朔塑]/g,'追溯').replace(/占空笔/g,'占空比')
  .replace(/报井/g,'报警').replace(/订阅规侧/g,'订阅规则')
  .replace(/\bk[ -]?(?:nn|nearest neighbo[u]?rs?)\b|k\s*(?:个|最)?近邻/g,'knn')
  .replace(/\ba\s*\/?\s*d\s*转换/g,'adc').replace(/雅[各克]比/g,'雅可比')
  .replace(/\b(\d+)\s+位/g,'$1位').replace(/\s+/g,' ').trim();
 const cn=/[\u3400-\u9fff]/;
 // A conservative warning for pasted credentials or private records. Check
 // the original text before truncating, tokenizing, or building a model brief.
 // Pattern matching cannot certify that arbitrary text is anonymized.
 function sensitive(value){
  const s=String(value??'').normalize('NFKC').replace(/[\u200b-\u200f\u2060\ufeff]/g,'').toLowerCase();
  const tight=s.replace(/\s+/g,'');
  if(/密钥|秘钥|私钥|密匙|口令|密码|访问令牌|授权令牌|认证令牌|令牌[:=是为]|授权码|登录凭据|认证信息|身份证号|银行卡号|api[_-]?(?:key|secret|token)|token[:=是为]|accesstoken|refreshtoken|bearertoken|accesskey|clientsecret|privatekey/.test(tight))return true;
  if(/(?:^|[^a-z])(?:auth(?:orization)?|token|secret|api[_-]?key|access[_-]?(?:key|token)|client[_-]?secret|pass(?:word|wd)|pwd|x-api-key|cookie|session[_-]?id|private[_-]?key)\b(?:['"]?\s*[:=]|[ \t]+[a-z0-9_.-]{5})|\bbearer\s+\S+|-----begin [^-]*private key-----|:\/\/[^/@\s:]+:[^/@\s]+@/.test(s))return true;
  if(/\b(?:sk-(?:proj-|ant-)?|[gs]hp_|github_pat_|xox[baprs]-|akia)[\w-]{6,}|\beyj[\w-]{6,}\.[\w-]{6,}\.[\w-]+|[a-z0-9_-]{32,}/.test(s))return true;
  if(/(?:^|[^总产信])线上(?:日志|数据|报文)|(?:生产|产线|公司|企业|客户|内部|私有|真实|真机|实机|线上(?:环境|服务|业务|系统)|现场|工厂|未脱敏|保密|敏感).{0,16}(?:日志|记录|配置文件|客户资料|原始数据|报文|数据库|源代码|源码|抓包)|(?:日志|数据|报文).{0,8}(?:涉密|未脱敏|公司内部|商业机密)/.test(tight))return true;
  return /原始日志|完整日志|全部日志|整份日志|生产数据|公司数据|内部数据|企业数据|工厂数据|客户数据|设备序列号|客户信息|个人信息|机密文件|个人隐私/.test(tight)&&
   /模型|ai|上传|发送|粘贴|贴给|粘给|复制|发给|喂给|提示词|外部|分享|公开|粘到/.test(tight)
 }
 // Exclude unsupported tasks before reusing page context or words such as PI.
 const outsideCourse=[
  /下雨|带伞|三明治|早餐|晚会|邀请函|天气|气温|气象|新闻|股市|股票|股价|基金|彩票|理财|租房|房价|美股|开盘|签证|旅游|旅行|外卖|订餐|美食|菜谱|做饭|炒菜/,
  /电影|影评|小说|诗歌|写诗|首诗|歌词|写歌|游戏|象棋|海报|头像|照片|图片|蜡笔画|绘[画图]|生图|画[画图]|画.{0,5}(?:机器人|机械臂)|生成视频|视频生成|实况|穿什么|翻译成/,
  /医疗|关节炎|指关节|看医生|受伤|失窃|报案|丢了东西|警察|报警求助|被人跟踪|烟雾报警器|家里|我家|洗衣机|炉子|装修|市电|(?:220|380)\s*v\b/,
  /费用|价格|价钱|购买|哪[里儿]买|买哪|选购|选型|推荐.{0,5}套件|性价比|工资|简历|历史题|历史事件|法律|证书|比赛规则|谁发明/,
  /取消(?:消息)?订阅|订阅号|公众号|youtube|微信|聊天机器人|树莓派|圆周率|raspberry|\bcan\s+(?:you|i|we|he|she|they|it)\b|\bpi\s*(?:\d+|day)\b/,
  /固件.{0,4}(?:下载|升级|更新)|网关(?:参数|配置)|安装.{0,4}驱动|部署|数据库安装|home assistant|无人机|大模型.{0,5}(?:架构|微调)|sql\s*注入|爬虫|\bapi\s*key\b/
 ];
 function unsupported(q){
  if(/手机/.test(q)&&!/移动端|浏览器|网页|工栈|本站|学习进度|备份|接着学|python/.test(q))return true;
  return outsideCourse.some(re=>re.test(q))
 }
 const asksAnswer=/答案|选(?:第几|[哪什几])|哪(?:个|一项)(?:选项|是对|正确)|正确选项|选\s*[abcd](?![a-z])|[给写]出.{0,3}解答|完整(?:的)?(?:解[法答]|代码|程序|实现|sql)|标准解|代[做写]|帮我(?:做完|解题)|直接(?:给|告诉|算)|公布结果|选项序号|直接.{0,8}(?:填|写)|完整.{0,32}(?:代码|函数|程序)|复制交作业|(?:本题|这道题).{0,8}填|正确数字/;
 function planningCases(q){
  return /(?:\bai\b|模型|提示词|提问)/.test(q)&&/用例|测试点|测试输入|测试数据/.test(q)&&
   /(?:别|不要|不想|不给|不含|不带|不写|禁止|避免).{0,9}(?:答案|代写|实现|代码|解法)|只.{0,6}(?:用例|测试数据)/.test(q)&&
   !/这道题|正确选项|给我答案|完整代码|交作业/.test(q)
 }
 function seeksSolution(q){
  if(planningCases(q))return false;
  if(/选(?:哪|什)/.test(q)&&/寄存器|功能码|站号|方向|想学|课程|路线|门限|参数|阈值|方案|选课|入门|控制器|过滤器/.test(q)&&!/题|选项|答案|直接|正确/.test(q))return false;
  if(/模型|大语言|\bai\b/.test(q)&&/分歧|不同|冲突|不一致|核验|核对|可信|可靠|验证/.test(q)&&!/正确选项|这道题|公布|交作业|完整代码/.test(q))return false;
  return asksAnswer.test(q)
 }
 const hints=/提示(?!词|数据|读数|信号|设备|错误|过期|超时)|思路|线索|卡住|不会做|做错|答错|选错|这(?:道|个)?题.{0,5}怎么|如何下手|启发|给点方向|别剧透|为什么错|调试建议|如何分析这道题/;
 const cases=/例子|举(?:个|一|例)|举个?反例|来个反例|案例|实例|应用场景|打个比方|换一组|手算|算一[次遍]|演示|具体(?:数字|数值)|[给用](?:我)?(?:一|两)?组数据|换(?:一)?个(?!问题|话题)|再来一个|另一个|再给个不同/;
 const quizzes=/考考|考我|考一下|考一考|出题|做题|刷题|来题|练[一两]练|[一两几道个]题|进阶题|基础题|出.{0,16}题|测验|测试?一下我|小测|练习|自测题|下[一道]题/;
 const studies=/课程推荐|推荐.{0,12}路线|路线.{0,5}适合|补基础|(?:怎样|如何)入门|学习(?:计划|规划|路线|路径|建议|进度|顺序|安排)|安排.{0,6}学|规划.{0,8}学|入门路线|先学|接下来(?:该|要)?(?:学|做|看|干)|下(?:一)?步(?:该|要)?(?:学|做|看)|学什么|学啥|学哪|错题|待复习|怎么入门|从哪(?:里|儿)?(?:学|入手|开始)|从何|零基础|我的进度|已学|学习记录|从头学|推荐(?:一[个条下])?(?:学习|路线|课程|方向)|怎么(?:开始|复习)|怎样学|如何开始|帮我复习|审查完|(?:接着|继续|上次).{0,6}进度/;
 const docs=/需求|文档|readme|追溯矩阵|用例设计|测试用例|验收标准|验收用例|验收报告|实验报告|实验记录|验证报告|项目报告|接口规范|测试报告|\bsrs\b/;
 const project=/项目|工作台渐变调光器|双通道温度告警回放器|机械臂轨迹采样|消息分流器|在线编程|自定义测试|\bpulse_us\b/;
 const experiment=/实验|试验台|仿真|示波器|回放台|解码台|代码审查台|查询台|实操|动手做/;
 function activity(value){
  const q=clean(value);
  if(/场景(?:联调|回放)|联调场景/.test(q))return 'replay';
  if(/项目.{0,4}代码审查|审查.{0,4}项目代码/.test(q))return 'review';
  if(/代码审查|审查代码/.test(q)&&/工业软件|单片机|嵌入式|物联网|机械臂|机器人|项目/.test(q)&&!/大模型|提示词|审查台|专题/.test(q))return 'review';
  const named=tutorActivities.named(q);
  if(named)return named.view;
  if(/工单/.test(q)&&tutorActivities.pathway(q)?.kind==='production')return '';
  if(/工单|排障|按键.{0,3}(?:去抖|消抖)|零点漂移|断线补发|夹爪转向/.test(q))return 'ticket';
  if(/纠错|修复代码/.test(q))return 'fix';
  if(/入门挑战|暖身|热身/.test(q))return 'start';
  if(project.test(q))return 'project';
  if(experiment.test(q))return 'lab';
  return ''
 }
 function intent(s){
  const q=clean(s);
  if(/^(hint|quiz)$/.test(q))return q;
  if(q==='example')return 'case';
  if(planningCases(q))return 'lesson';
  if((quizzes.test(q)||/一道.+题/.test(q))&&/(?:不要|不带|不给|省略|别).{0,5}答案/.test(q)&&!/提示|思路|线索/.test(q))return 'quiz';
  // In “表头提示校验错误”, 提示 describes a status message.
  const status=/提示.{0,18}(?:不可达|无解|越限|错|异常|故障|过期|无效|中断|超时|失败|\bcrc\b)/.test(q)&&
   !/这(?:道|个)?题|提示一下|给.{0,4}提示|想要.{0,4}提示|思路|线索/.test(q);
  if(!seeksSolution(q)&&!/题|练习|选项/.test(q)&&/\b(?:rtu|crc(?:16)?|modbus)\b/.test(q)&&
   /校验|报错|提示.{0,8}错|排查|排障|异常/.test(q))return 'lesson';
  if(seeksSolution(q)||hints.test(q)&&!status)return 'hint';
  if(/错题|待复习/.test(q))return 'plan';
  if(quizzes.test(q)&&!/不要.{0,3}(?:出题|练习)|这(?:道|一个)题/.test(q))return 'quiz';
  if(/作品集|我的作品|作品网页|整理作品|编程项目复盘/.test(q))return 'portfolio';
  if(docs.test(q)&&!/官方文档|开发文档|文档(?:里|中|说)|手册|查文档/.test(q))return 'docs';
  if(cases.test(q))return 'case';
  if(/参考(?:书|资料|文献)|资料库?|导读|查阅|官方文档|出处|信息来源/.test(q)&&!/大模型|提示词|核对.{0,5}手册|审查|\bai\b/.test(q))return 'reading';
  const task=activity(q);
  if(task&&!/学习计划|学习路线/.test(q))return task;
  if(studies.test(q)||/^(?:下一步|帮我安排|怎么学|推荐一下|给我推荐)[?。!]*$/.test(q))return 'plan';
  return 'lesson'
 }
 // Field vocabulary is grouped by course, then lesson. Labels are evidence for a
 // match. English names use word boundaries so e.g. "pipeline" cannot match PI.
 const groups={
  embedded:[0,/嵌入式|单片机|开发板|\b(?:arduino|mcu|gpio|led|pwm|embedded)\b|调光|占空|灯光|闪灯|点灯|台灯|板载灯|脉宽调制/],
  industrial:[0,/工业软件|工控软件|工业监控|上位机|继电器|\b(?:scada|hmi)\b|告警|报警|滞回|测点|死区/],
  robot:[0,/机器人|机械(?:手)?臂|机械手|末端执行器|夹爪|二连杆|连杆|肩角|肘角|\b(?:fk|robot|robotics)\b|正运动学/],
  iot:[0,/物联网|\b(?:mqtt|mosquitto|iiot|iot|broker)\b|通配符|订阅|消息代理|主题名|主题匹配|主题过滤器|加号.{0,3}井号|井号.{0,3}加号|消息路由|消息中间件|消息分流/],
  mes:[0,/\b(?:sql|sqlite|mes|cte)\b|制造执行系统|生产批次|检验记录|追溯批次|批次追溯|复检/],
  adc:[0,/\b(?:adc|analogread|analogreadresolution)\b|模数转换|模数转化|采样示波器|采样率|采样频率|混叠|滑动平均|移动平均|滑窗平均/],
  can:[0,/\b(?:can|dbc|cantools)\b|控制器局域网|车载|帧标识符|汽车总线|\becu\b|标准帧|车速表|总线仲裁|车联网|0x184/],
  modbus:[0,/\bmodbus\b|寄存器|点表|\b4\d{4}\b|\b(?:u?int(?:16|32))\b/],
  ik:[0,/\bik\b|(?:逆|反)(?:向)?运动学|反求|逆解|反解|奇异|雅可比|inverse kinematics/],
  pi:[1,/\b(?:pi|pid|ki|kp)\b|温控|恒温|闭环|比例积分|积分饱和|温度控制|超调/],
  aicoach:[0,/提示词|大语言模型|模型幻觉|大模型|提问设计|代码审查|审查代码|代码评审|\b(?:llm|copilot|prompt|chatgpt)\b|用\s*ai.{0,6}(?:学|技术|软硬件|读书|实验|排障|复习|查证|审查)|ai\s*(?:时代|帮|辅助|带|建议|学习|提问|回答|幻觉|工程应用|生成|给|审|结对|编程|写|读|代码)|(?:问|审查|核对|复核|让)\s*ai/],
  aiml:[0,/\b(?:knn|ml|aiml|groupkfold|scikit-learn|sklearn)\b|机器学习|监督学习|预测性维护|故障(?:分类|诊断)|训练.{0,3}模型|(?:训练|验证|测试)集|交叉验证|数据泄漏|数据泄露|漏报|误报|召回率|精确率|近邻|模型训练|近邻算法|分类器|\bai\s*训练|判定阈值|(?:模型|分类|故障)召回/]
 };
 const vocab={
  embedded:[
   'gpio led digitalwrite pinmode setlamp setup 板载灯 有效电平 高电平 低电平 输入输出 硬件抽象层 开关灯 点灯 引脚 亮灯',
   'delay millis 闪灯 闪烁 闪烁周期 闪烁频率 按键 轮询 非阻塞 阻塞 翻转 计时 定时器 按钮 消抖 去抖',
   'pwm 占空比 占空率 duty 脉宽 脉冲宽度 周期 方波 平均电压 频率 频闪 调光 高电平时长 高电平时间 亮度 调光实验',
   'analogwrite 调光滑块 映射 限幅 取整 调光档位 渐变 渐亮 量化误差 渐变调光器 8位 255 256档 台灯 平稳变亮 pulse_us'
  ],
  industrial:[
   '测点 质量 质量码 质量标记 采样时间 采样时间戳 过期 无效读数 断线 断流 测量失败 传感器 scada stale bad',
   '报警状态 告警状态 报警 告警 事件 状态转移 越限触发 重复触发 警报 通知 触发次数 状态机',
   '滞回 迟滞 回差 滞后 死区 防抖 抖动 反复 频繁 重复报警 重复告警 跳变 恢复线 恢复阈值 恢复温度 上下限 解除阈值 阈值 77 78 hysteresis deadband 过热',
   '报警确认 操作员 确认 解除时间 事件日志 回放 边界值 边界测试 丢样 双通道 双路 值班员'
  ],
  robot:[
   '坐标系 像素 基座 屏幕 坐标变换 原点 工具中心点',
   '肩角 肩关节 弧度 三角函数 投影 肘坐标 肘关节位置 肘关节坐标 radian radians 正弦 余弦 坐标投影',
   'fk 相对角 相对关节角 相对肘角 肘角 角度相加 叠加 相加 第二根杆 第二杆 二连杆 正解 正运动学 正向运动学 末端位置 末端坐标 已知关节角 夹爪定位 tip',
   '工作空间 工作半径 可达区域 可达性 到达 够得着 目标可达 距离误差 定位容差 定位误差 限位 轨迹检查 采样检查器 插值 碰撞 避障'
  ],
  iot:[
   '消息代理 载荷 代理服务 发布 代理转发 broker payload mosquitto 消息路由',
   '主题名 命名 层级 空层 空层级 大小写 斜杠 主题设计 主题结构 topic topics',
   '通配 通配符 单层 多层 加号 井号 过滤器 精准订阅 订阅规则 wildcard wildcards',
   '主题匹配 匹配器 回归测试 误收 漏收 重叠 重复投递 分流 去重 系统主题'
  ],
  mes:[
   '左连接 左联接 外连接 内连接 漏检 待检 缺检 未检 无检验 漏掉 检验记录 count join null',
   '窗口函数 开窗函数 复检 最新 排名 多次 两次 最终 最后 并列 同一分钟 row_number partition 排序 检验编号',
   '递归 cte recursive 投料 下游 物料 原料 追踪 追溯 溯源 谱系 union 加工关系'
  ],
  adc:[
   'adc analogread analogreadresolution 模数转换 电压 参考电压 量化 码宽 分辨率 量程 整数码 lsb 采样精度',
   '混叠 混频 采样率 采样频率 采样定理 奈奎斯特 奈氏 aliasing nyquist 频谱折叠 欠采样 采样间隔 采样失真',
   '滤波 平滑 窗口 纹波 响应期限 阶跃 移动平均 滑动平均 滑窗平均 均方根误差 rmse 均值滤波'
  ],
  can:[
   '总线 仲裁 标识符 帧id ecu 优先级 优先 显性 隐性 标准帧 arbitration',
   '信号表 转速 解码 低字节 小端 大端 字节序 缩放 倍率 偏置 dbc cantools rpm 报文解析 十六进制',
   '超时 过期 丢帧 新鲜度 截短帧 有效帧 陈旧 失效 stale timeout'
  ],
  modbus:[
   '地址 点表 编号 40001 偏移 零基 零起始 下标 快照 线圈 保持寄存器',
   '有符号 补码 负值 负温度 负数 负温 负号 温度 倍率 工程量 int16 uint16 字节序 16位',
   '低字 高字 字序 字顺序 大小端 高低字 低字在前 两个寄存器 跨寄存器 进位 32位 32bit int32 uint32 计数器'
  ],
  ik:[
   '反求 双解 两套解 两组解 两个解 肘上 肘下 求角度 反算 atan2 反求关节角',
   '限位 无解 越限 越界 超限 超出 不可达 够不到 达不到 内圈 取整 取整误差 几何可达 浮点尾差 到不了',
   '奇异 奇点 雅可比 可操作度 伸直 完全伸直 选择分支 分支 转角代价 jacobian singularity manipulability'
  ],
  pi:[
   '恒温箱 一阶 一阶模型 温度模型 时间常数 等效温降 开环 加热器 仿真模型 目标温度',
   '温控 控制器 调参 比例 积分项 比例积分 稳态误差 静差 积分增益 ki kp',
   '饱和 条件积分 超调 到顶 冲过 振荡 震荡 扰动 负载 抗饱和 恢复时间 overshoot windup'
  ],
  aicoach:[
   '提示词 提问 提示工程 手册 幻觉 核对 核查 查证 原文 资料 引脚表 copilot prompt',
   '审查 评审 审核 代码 函数 反例 代码审查 代码评审 结对 编程 生成代码 round 舍入 四舍五入 code review',
   'can 日志 信号表 审查记录 验证记录 拒收 可复查 证据 审计 结论'
  ],
  aiml:[
   'knn 近邻 最近邻 分类器 分类 训练模型 故障诊断 监督学习 标准化 归一化 投票 欧氏距离 特征 量纲 standardscaler',
   '划分 切分 拆分 分组 泄漏 泄露 交叉验证 训练集 训练数据 测试集 验证集 数据集 分折 同批 同一批 按批次 盲测 groupkfold pipeline',
   '告警阈值 分类阈值 判定阈值 阈值 混淆矩阵 召回 精确率 查全率 查准率 假阴性 假阳性 误报 漏报 漏检 代价 precision recall tp fn fp'
  ]
 };
 // Entry points that are unambiguous even when the course name is absent.
 const signals={
  embedded:/板子|电平|通用输入输出|引脚|轮询|亮灯|开关灯|灯.{0,3}渐变|硬件抽象层|非阻塞|按[键钮]|脉宽|脉冲宽度|平均电压|方波|闪烁|翻转间隔|频闪|调亮|亮度|\b(?:digitalwrite|pinmode|setlamp|millis|analogwrite|pulse_us|blink|delay)\b|duty (?:cycle|ratio)/,
  industrial:/\b(?:deadband|hysteresis)\b|警报|迟滞|回差|阈值抖动|质量码|质量标记|数据质量|过期.{0,3}质量|双阈值|状态机|连续越限|越限.{0,5}(?:触发|事件)|数据断流|温度回放|测量失败|电机过热|温度监控|双通道|恢复阈值|解除阈值|压力表|(?:值班员|高温).{0,8}确认|确认.{0,8}(?:高温|恢复时刻)|响.{0,10}(?:反复|频繁)|(?:反复|频繁).{0,6}响/,
  robot:/基座|手臂.{0,8}(?:够不到|距离|底座)|关节|像素映射|毫米.{0,5}像素|弧度|相对角|末端(?:坐标|位置)|工作空间|定位(?:误差|容差)|工具中心点|两根杆|forward kinematics|轨迹(?:检查|采样|插值)/,
  iot:/发布.{0,3}订阅|\b(?:wildcards?|payload)\b|\btopic\b.{0,4}(?:命名|层级)|[加井]号.{0,5}(?:匹配|层)|空层级|主题层级|车间主题|误收|漏收|断线补发|分流项目|消息去重/,
  mes:/\b(?:join|row_number|partition by|with recursive|count\(\*)\b|左[联连]接|内连接|批次.{0,4}(?:漏检|溯源)|(?:漏检|下游|原料|投料).{0,3}批次|窗口函数|物料(?:追溯|溯源)|漏检记录|递归查询/,
  adc:/采.{0,6}波形|波形.{0,6}采样|\b(?:aliasing|nyquist|lsb|moving average)\b|码宽|采样(?:定理|间隔|失真|精度)|参考电压|模拟量|量化(?:步长|误差)|欠采样|采样.{0,4}滤波|滤波(?:窗口|延迟)|平滑.{0,4}传感器|奈奎斯特|奈氏|均值滤波|电压.{0,6}整数/,
  can:/总线.{0,8}报文|帧\s*id|仲裁|显性位|信号表|报文.{0,4}(?:过期|超时)|车载报文|报文解码|车用总线|控制器局域网络|\barbitration\b/,
  modbus:/高低字|字序|低字(?:优先|在前)|跨寄存器|补码|有符号.{0,3}温度|32位.{0,4}(?:计数|拼接)/,
  ik:/肘上|肘下|反(?:算|推).{0,6}角|关节(?:越限|超限)|肘角限位|目标(?:点|位置)?不可达|几何(?:可达|无解)|可操作度|完全伸直|\b(?:singularity|jacobian|manipulability|atan2)\b/,
  pi:/加热.{0,10}积分|积分.{0,10}(?:加热|达到上限|一直涨)|稳态误差|静差|一阶(?:温度)?模型|时间常数|条件积分|积分项|积分保护|负载扰动|\b(?:windup|overshoot)\b|目标温度/,
  aicoach:/提示工程|验证模型回答|读懂手册|工程手册|代码复核|结对编程|\bpython\s*round\b|\bround\s*\(/,
  aiml:/\b(?:precision|recall|standardscaler|machine learning|cross.validation|data leakage|confusion matrix)\b|标准化|归一化|特征选择|分类阈值|查全率|查准率|假阳性|假阴性|混淆矩阵|(?:同(?:一)?|按)批次.{0,4}(?:拆|分组|划分|切分|分折|泄露|泄漏)|数据集.{0,4}划分|训练.{0,3}验证|按批.{0,2}验证|设备诊断/
 };
 // A field name can overlap with other courses. Require an object and an action
 // or a symptom. “进位”, “确认” or “门限” without a subject aren't decisive.
 const alarm=/报警|告警|警报|警铃|警笛|警示灯|超温|高温|越限|温度|触发|限值/;
 const batch=/批号|批次|每批|同批|该批|哪批|批料|批产品|工件|工序|质检|检验|抽检|检测记录|复检|\b(?:mes|sql)\b/;
 const bus=/\b(?:can|ecu)\b|总线|数据帧|车速|车载|仪表盘|转速报文|车上.{0,2}报文/;
 const pairs=[
  ['industrial/3',alarm,/\back(?:nowledge[dm]?)?\b|确认|签收|应答|消音|消声|已读|值班员|操作员|恢复时刻|解除时间|持续时长/],
  ['industrial/2',alarm,/门限|阈值|滞回|回差|死区|防抖|跳变|振荡|徘徊|来回|一会儿|抖动|反复|频繁|开开关关|响.{0,3}停|触发线|报警线|告警线|解除线|返回值|恢复线|上升.{0,9}下降|上行.{0,9}下行/],
  ['industrial/1',alarm,/事件|重复|次数|每秒|每行|一次|几次|一条|写入|通知|推送|条数|提醒|短信|状态切换/],
  ['industrial/0',/测点|采集|读数|温度|传感器|监控|工厂|画面|现场|大屏|监测值|\b(?:scada|hmi)\b/,
   /质量(?:字|码|位|标记|状态)?|时间戳|时效|有效[性期]|新鲜|过期|旧值|更新慢|收不到|保留上次|断(?:了|流|连|线)|掉线|失联|上次更新时间|\b(?:stale|bad|invalid)\b/],
  ['mes/2',/原料|物料|成品|来料|原材料|零部件|批次|半成品|投料|批号|子批|父批|生产线|原材/,
   /召回(?!率)|谱系|追溯(?!矩阵)|流向|受影响|影响哪些|下游|上游|追[查踪]|溯源|加工成|流入|父子|用到|用过|投向|流转|波及/],
  ['mes/1',batch,/最后|最终|最新|多次|两次|先后|覆盖|并列|重检|同(?:一|个)?(?:时|秒|分)|时间(?:戳|相同|一样)|合格.{0,5}合格|\b(?:max|rank|row_number)\b/],
  ['mes/0',batch,/待[检验]|没.{0,3}[检验]|未.{0,3}[检验]|漏检|漏掉|零次|质检|抽检|检验次数|检验记录|缺检|外联接/],
  ['can/2',bus,/超时|过期|有效[期值帧]|新鲜|时效|最后.{0,5}有效|无效|截短|刷新|更新时刻|不更新|一直收到|\b(?:stale|timeout)\b/],
  ['can/1',bus,/转速|解码|字节|大小端|小端|大端|换算|比例因子|偏移|缩放/],
  ['can/0',bus,/优先|抢占|同时发|仲裁|发送权|争用|显性|隐性|标识符|\bid\b/],
  ['pi/2',/\b(?:pi|pid|ki)\b|加热|温控|功率|恒温|控制器|输出上限|输出.{0,5}饱和|执行器/,/积分(?:器|还|一直|继续|累积|饱和|累加)|超调|冲过|冲高|到顶|饱和|积累|积分.{0,8}(?:涨|大|满)|输出.{0,6}(?:100%|顶|上限|满)|100%.{0,5}积分/],
  ['robot/2',/肘|肩|第二杆|第二根杆/,/相对|参照|基准|哪根杆|水平|角度相加/],
  ['robot/2',/末端|终点|夹爪|坐标/,/已知.{0,6}角|角.{0,4}已知|(?:肩角|肘角).{0,6}(?:算|求)/],
  ['ik/0',/终点|位置|落点|目标点|坐标|夹爪|末端|x[ ,]*y/,/(?:反推|反算|反求|算|求).{0,5}(?:肩角|肘角|关节角|转角|角度)/],
  ['ik/1',/两杆|两根杆|两段|杆长|连杆/,/内圈|最短|最小半径|最小距离|近处|太近/],
  ['ik/1',/两杆|手臂|连杆|关节|机器人|夹爪|肘角|运动学/,/无解|够不到|限位|超出|不可达|越界|达不到/],
  ['ik/2',/两杆|机械臂|手臂|连杆|关节|夹爪|肘角|运动学/,/奇异|雅可比|伸直|伸.{0,3}直线|共线/],
  ['embedded/1',/单片机|指示灯|小灯|闪灯|按键|按钮|电平|\bled\b/,/每隔|交替|循环|定时|延时|毫秒|半秒|计时|阻塞|按下|翻转|轮询/],
  ['embedded/2',/方波|脉冲|高电平|低电平|占空/,/宽度|占比|时长|周期|百分|频率|平均/],
  ['embedded/3',/亮度|调光|灯/,/渐变|渐亮|速度|缓慢变|取整|量化|整数码/],
  ['modbus/1',/字节|寄存器|补码|十六进制|符号数/,/温度|负温|负数|有无符号/],
  ['modbus/2',/高位|高字|低位|低字|寄存器|16位|32位/,/溢出|累计|归零|进位|高低|字序|计数器/],
  ['adc/1',/采样|波形|信号|风扇|转动/,/混叠|采样频率|高频|低频|欠采样|奈奎斯特|倒转|波形频率/],
  ['adc/2',/采样|滤波|传感器|测量|仪表/,/均值|滑动|移动平均|平滑|降噪|窗口大小/],
  ['iot/1',/订阅|主题|消息|\b(?:topic|mqtt)\b/,/空层|层级|斜[杠线]|大[小写]|小写|命名|分层/],
  ['iot/2',/单层|多层|零层|跨层|匹配|通配|订阅|主题/,/井号|加号|通配符|占几层|[单多]层.{0,6}通配/],
  ['aiml/1',/训练|验证|测试集|采样窗口|样本/,/按批|批号|同批|同一台|交叉|泄漏|划分|切分|拆分|分组/],
  ['aiml/2',/故障|样本|预测|分类|模型/,/准确率|样本不平衡|故障率|少数类|全猜|都判正常/],
  ['aiml/2',/分类器?|模型|故障|缺陷|异常检测|检测系统|预测/,/误报|漏报|误判|漏判|误警|漏警|漏诊|误诊|精确率|召回率|阈值|门限/]
 ];
 const unclear=[
  [/^(?:它|这(?:里|个))?(?:怎么|为什么|咋)?(?:没反应|不动|不工作)(?:了|啊|呢|吗)?[?。!]*$/,'robot/2 embedded/0 industrial/0'],
  [/人工智能|\bai\b|模型|训练/,'aicoach/0 aiml/0 aicoach/1'],
  [/阈值|门限|门槛|温度|温升/,'industrial/2 aiml/2 pi/0'],
  [/采样|传感器|电压|分辨率|频率|量化|滤波/,'adc/0 adc/1 embedded/2'],
  [/窗口/,'adc/2 mes/1 aiml/1'],
  [/延迟|延时/,'embedded/1 adc/2 can/2'],
  [/过期|新鲜度|超时|断线/,'can/2 industrial/0'],
  [/字节序|大小端|小端|大端|解码|偏移|地址|转速|信号|报文/,'can/1 modbus/0 modbus/2'],
  [/控制|误差|角度|定位/,'pi/1 robot/2 ik/1'],
  [/计数|日志|回放|记录/,'industrial/3 can/2 modbus/2'],
  [/召回/,'mes/2 aiml/2'],
  [/批次|漏检/,'mes/0 aiml/1 aiml/2'],
  [/时间/,'embedded/1 industrial/0 can/2'],
  [/求值|这个值|数值|不对|不行/,'embedded/2 adc/0 pi/1'],
  [/数据|故障|测试|代码|工程|算法|编程|原理|公式|边界/,'industrial/0 aiml/0 aicoach/1']
 ];
 // A follow-up can contain only requests and conversational fillers. If an
 // unfamiliar noun survives, never silently substitute the previous subject.
 const fillers=[
  '我 你 它 我们 需 请 问 用 哪 条 图例 哪些 目录 标题 可 以 能 否 再 另 让 来 也 还 是 要 只 需 给 帮 带 想 有 没 不 别 太 更 难 新 小 点 先 说 讲 看 听 明白 懂 做 算 解 学 选 题 课 节 上 下 这 那 本 个 道 一 两 三 几 次 步 组 遍 种 句 话 例 份 啥 和 与 的 了 吗 呢 啊 呀 嘛 吧 哦',
  '刚才 当前 这里 上面 前面 页面 刚刚 接着 继续 然后 接下来 现在 第 之前 最后 第一 还是 已经 重新 试试 看看 能不能 是否 应该 怎么办 该 如何 怎样 为什么 为啥 怎么 什么 哪里 在 哪儿 有没有 另一 还有 其他 一点 一下 两者 这些 那个 对应 差别 区别 不同',
  '解释 说明 教 理解 困惑 清楚 详细 直观 通俗 简单 具体 容易 实际 说法 人话 意思 知道 概念 原理 公式 逻辑 理论 举 例子 案例 实例 反例 手算 演示 数字 数值 换 换个 换种 结合 问题 结果',
  '配套 课程 实验室 讲义 复习 学习 教程 资料 参考 实验 仿真 实操 实训 动手 项目 工单 挑战 纠错 调试 调参数 失败 通过 练习 随堂 基础 进阶 考考 小测 测验 出 测试一下 考一考 考 刷题 题目',
  '答案 解答 提示 直接 告诉 思路 线索 卡住 做错 答错 选错 选项 正确 完整 不会 希望 设计 判断 验证 下手 再试 调整 之前 帮忙 开始 找 相关 推荐 哪里错 建议 一直 求 不对 改 操作 不一样 填 类似 读 参数 单位 辅助 核对 步骤 总 这幅图 首 错 对 行 这个值 介绍 上次 转到'
 ].join(' ');
 const subjectWords={
  case:'场景 应用 分析 工程场景 工程实例 另外 其它 打个比方 数据',
  quiz:'不带 不给 省略 答案 自测 练',
  hint:'不带 剧透 结果 代码 实现 程序 正确 给出 公布 对 哪 哪项 哪个 第几 步骤 错 就行 即可 原文 序号 只要 回复 行 需要 马上 过程 公布 最终 直接 最后 省略 填写 就好 正解 看出 后面 这段 审查',
  plan:'转到 重新 上次 审查完 完成 路径 计划 规划 路线 任务 进度 学完 整理 适合 初学者 新手 入门 零基础 安排 制定 方向 学习记录 记录 先学 学习 从 从头 从何 复习 错题 待复习 今天 昨天 明天 本周 请问 哪些 哪 一条 干 补 适合',
  docs:'需要 编写 接口 工程 写 软件 验收标准 验收 覆盖 导出 才能 测试报告 测试用例 用例 步骤 记录 需求 报告 说明书 模板 模版 规范 时 文档 readme 追溯矩阵 规格 草稿 srs',
  portfolio:'编程 作品集 我的作品 作品网页 放到 里 整理 导出',
  replay:'场景 联调 回放',
  review:'审查 代码 项目',
  reading:'阅读 使用 浏览 获取 工程 教材 查 适合 官方 文档 导读 查阅 参考书 原文 引用 资料库 信息 来源 出处 文献 更多 有关 推荐',
  project:'规则 过程 编程 编码 在线 对比 区别 比较 关系',
  lab:'对比 区别 比较 关系'
 };
 const masks=new Map();
 function follow(q,mode){
  if(!q||/^(?:hint|quiz|example|again)$/.test(q))return true;
  if(!cn.test(q))return mode==='docs'&&/^(?:readme|srs)(?:\.md)?[?!.]*$/.test(q);
  if(!masks.has(mode)){
   const words=new Set((fillers+' '+(subjectWords[mode]||'')).trim().split(/ +/));
   masks.set(mode,new RegExp([...words].sort((a,b)=>b.length-a.length).join('|'),'g'))
  }
  let rest=q.replace(/[\s,.，。?!！、]/g,'');
  if(mode==='hint')rest=rest.replace(/\b[a-d]\b/g,'');
  if(mode==='plan')rest=rest.replace(/\d+(?:分钟|小时|天|周)/g,'');
  return !rest.replace(masks.get(mode),'')
 }
 const tokens=q=>(q.match(/[a-z_][a-z0-9_]*|0x[\da-f]+|\d+|[\u3400-\u9fff]+/g)||[]).flatMap(t=>{
  if(!cn.test(t))return [t];
  const out=[];
  for(let k=2;k<=4;k++)for(let i=0;i+k<=t.length;i++)out.push(t.slice(i,i+k));
  return out
 });
 const equalsWord=(q,t)=>cn.test(t)?q.includes(t):(' '+q.replace(/[^a-z0-9_]+/g,' ')+' ').includes(' '+t+' ');
 let index;
 function build(){
  const units=[],df=new Map(),exercises=[];
  for(const id of [...ids,...topicList().map(t=>t.id)]){
   moduleLessons(id).forEach((c,n)=>{
    const terms=typeof extras!=='undefined'?extras[id]?.[n]?.terms||[]:[];
    const tags=(vocab[id]?.[n]||'').split(' ').filter(Boolean);
    const title=clean(c.title),heads=c.sections.map(s=>clean(s.heading));
    const main=[title,...heads],intro=clean(c.intro);
    const bag=new Map();
    for(const text of [...main,...main,...terms.map(t=>t.name),c.intro,...c.sections.map(s=>s.text)]){
     for(const k of tokens(clean(text)))bag.set(k,(bag.get(k)||0)+1)
    }
    for(const k of bag.keys())df.set(k,(df.get(k)||0)+1);
    const e={id,n,c,key:id+'/'+n,main,intro,bag,tags,glossary:terms.map(t=>clean(t.name))};
    units.push(e);
    if(typeof quizFor==='function')for(const level of [0,1]){
     const key=e.key+'/'+level;
     exercises.push({e,key,text:clean(quizFor(key).question).replace(/[?。!]+$/,'')})
    }
   });
  }
  return {units,df,exercises}
 }
 const topicTokens=q=>[...new Set(tokens(q))].filter(k=>index.df.has(k)&&(!/^\d+$/.test(k)||k.length>=3));
 const unitBy=key=>index.units.find(u=>u.key===key);
 const nothing=(kind,choices=[])=>({kind,main:undefined,words:[],extra:[],choices});
 function select(e,kind,words=[],extra=[]){
  return {kind,main:e,words,extra,choices:[]}
 }
 function find(s,current){
  index??=build();
  let q=clean(s);
  const context=unitBy(current?.id+'/'+current?.n);
  const exercise=q.length>6&&index.exercises.find(r=>r.text.length>6&&q.includes(r.text));
  if(exercise)return {...select(exercise.e,'match'),exercise:exercise.key};
  const fresh=q.split(/换(?:个话题|成|到)|改(?:问|讲|学|成)|想问|接下来讲|现在讲|先不讲.+?[,、。]/).at(-1);
  if(fresh!==q&&Object.keys(groups).some(id=>groups[id][1].test(fresh)||signals[id].test(fresh)))q=fresh;
  const mode=intent(q);
  const exact=index.units.find(e=>q&&(e.main.includes(q)||q===e.intro));
  if(exact)return select(exact,'match',topicTokens(q));
  if(unsupported(q))return nothing('outside');
  const direct=tutorActivities.pathway(q);
  if(direct)return select(unitBy(direct.id+'/'+direct.n),'match',topicTokens(q));
  const concepts=pairs.filter(([,subject,issue])=>subject.test(q)&&issue.test(q)).map(([key])=>key);
  const field=tutorActivities.locate(q,concepts);
  if(field)return {...nothing('activity'),field};
  const task=tutorActivities.named(q);
  if(task)return select(unitBy(task.id+'/'+task.n),'match',topicTokens(q));
  // A glossary question with no second subject goes to its own lesson.
  // "ADC 的量化误差" still goes through the full ranking below.
  for(const e of index.units){
   const term=e.glossary.find(w=>q.includes(w)&&follow(q.replace(w,''),mode));
   if(term)return select(e,'match',[term])
  }
  const wild=/[+#]/.test(q)&&(/\+.*#|#.*\+|\/[+#]|[+#]\/|通配|订阅|匹配|mqtt|主题|^[+#]$/.test(q));
  const trace=concepts.includes('mes/2')&&!/机器学习|训练集|分类器|召回率/.test(q);
  const inverse=/(?:反推|反算|求解|倒推).{0,6}角|肘上|肘下/.test(q)
   ||/(?:已知|给定|输入|目标).{0,6}(?:x[, ]*y|坐标|落点|位置).{0,8}角/.test(q);
  const active=Object.keys(groups).filter(id=>groups[id][1].test(q)&&!(trace&&id==='aiml'));
  const implied=Object.keys(signals).filter(id=>signals[id].test(q));
  // Specificity beats popularity. Shared words such as "temperature" cannot
  // pull a question about register layout into the alarm course.
  const prefer=[];
  if(mode==='review')prefer.push(...active.filter(id=>ids.includes(id)));
  if(/(?:用|借助|让).{0,2}(?:大模型|ai).{0,5}学/.test(q))prefer.push(...active.filter(id=>id!=='aicoach'));
  const switching=/继电器|开关式加热|停热|启停|温控开关|咔哒|吸合/.test(q)&&
   /温度|温控|加热|抖动|反复|频繁|咔哒|来回/.test(q)&&!/\b(?:pi|pid|ki|kp)\b|积分|比例控制/.test(q);
  if(switching)prefer.push('industrial');
  if(wild)prefer.push('iot');
  if(trace)prefer.push('mes');
  if(inverse||concepts.includes('ik/0')||concepts.includes('ik/2'))prefer.push('ik');
  if(/\bai\b|大模型|\bllm\b/.test(q)&&/代码|审查|评审|审计|提问|提示词|查证|手册|验证记录|证据|结论|日志/.test(q))prefer.push('aicoach');
  if(/机器学习|\bknn\b|训练集|故障分类|混淆矩阵|分类阈值|召回率|误报|漏报/.test(q))prefer.push('aiml');
  if(/\b(?:sql|mes)\b|复检|追溯(?!矩阵)|漏检批次/.test(q))prefer.push('mes');
  if(/\b(?:ik|jacobian)\b|(?:逆|反)(?:向)?运动学|反求|逆解|反解|奇异|肘角限位|目标(?:点|位置)?不可达|几何可达|机械臂.{0,3}伸直/.test(q))prefer.push('ik');
  if(/\b(?:modbus|adc|pi|pid|can)\b/.test(q))prefer.push(...['modbus','adc','pi','can'].filter(k=>active.includes(k)));
  const focused=concepts.map(key=>key.split('/')[0]);
  const scopes=[...new Set([...prefer,...active,...implied,...focused])];
  const terms=topicTokens(q);
  if(context&&current.view==='review'&&!scopes.some(id=>id!==context.id&&id!=='aicoach')&&
    !/大模型|工坊|专题|换(?:个)?话题|改问/.test(q)&&/代码.{0,5}审查|审查.{0,5}代码|候选|审阅|反例|边界测试|这(?:一)?段|这个函数|\b(?:alarm|active|temp|matches|step|xpos|target|now)\b/.test(q))
   return select(context,'follow',terms);
  if(context&&!scopes.some(id=>id!==context.id)&&(
    tutorActivities.related(current,q)||seeksSolution(q)&&/本题|这道题|该题|这题/.test(q)
  ))return select(context,'follow',terms);
  const explicit=index.units.filter(e=>e.main.some((t,i)=>t&&q.includes(t)&&(!i||t.length>=4)));
  if(!scopes.length&&!explicit.length){
   if(follow(q,mode)&&(context||mode==='docs'||!unclear.some(([re])=>re.test(q))))return context?select(context,'follow'):nothing('follow');
   const weak=unclear.find(([re])=>re.test(q));
   if(weak){
    const topicOnly=q.replace(weak[0],'').replace(/设置?|调(?!度)|[高低]了|错一位|低通|不够|会|多少|取值?|选|变|一般|意思|工作|实现|计算|讲解|分析|作用|升高|降低|分类|数值|定义|[大小哪]|查询/g,'');
    if(topicOnly.length>2&&!follow(topicOnly,mode)&&!unclear.some(([re])=>re.test(topicOnly)))return nothing('outside');
    const options=weak[1].split(' ').map(unitBy).filter(Boolean);
    const inContext=context&&(options.includes(context)?context:options.find(e=>e.id===context.id));
    if(inContext&&(/这|它|刚才|再|当前/.test(q)||q.length<12))return select(inContext,'follow',terms);
    return nothing('clarify',options)
   }
   return nothing('outside')
  }
  const keys=new Set(scopes);
  const ranked=index.units.filter(e=>keys.has(e.id)||explicit.includes(e)).map(e=>{
   const cue=e.tags.filter(t=>equalsWord(q,t)).sort((a,b)=>b.length-a.length);
   const cover=terms.filter(t=>e.bag.has(t));
   // Saturate repeated terms and cap long prompts. Topic names are useful
   // within a route, but do not drown out a specific lesson or experiment.
   const idf=t=>Math.log((index.units.length+1)/(index.df.get(t)+1));
   const evidence=cover.reduce((v,t)=>v+idf(t)*Math.min(2,Math.log1p(e.bag.get(t))),0);
   const direct=explicit.includes(e);
   let score=(direct?60:0)+(active.includes(e.id)?10:0)+(prefer[0]===e.id?14:0);
   score+=Math.min(8,evidence/4)+(e===context?0.6:0)+(groups[e.id]?.[0]===e.n?2:0);
   score+=cue.slice(0,3).reduce((v,t)=>v+5+(cn.test(t)?Math.min(4,t.length):2),0);
   if(concepts.includes(e.key))score+=focused.indexOf(e.id)===concepts.indexOf(e.key)?16:6;
   if(wild&&e.key==='iot/2')score+=17;
   if(trace&&e.key==='mes/2')score+=18;
   if(inverse&&e.key==='ik/0')score+=18;
   if(e.key==='robot/2'&&/末端|forward kinematics|相对.{0,4}角|已知.{0,5}角/.test(q))score+=14;
   if(e.key==='robot/3'&&/定位|到达|够不到|底座/.test(q))score+=10;
   if(e.key==='ik/1'&&/最短|最小半径|最小距离|近处|太近/.test(q))score+=10;
   if(e.key==='robot/1'&&/肘关节.{0,2}(?:位置|坐标)/.test(q))score+=12;
   if(e.key==='embedded/2'&&/调光|高电平(?:时长|时间)|脉冲宽度|占空|\bpwm\b/.test(q))score+=3;
   if(e.key==='embedded/3'&&/渐变|analogwrite|限幅|调光.{0,3}映射|调光.{0,4}量化/.test(q))score+=12;
   if(switching&&e.key==='industrial/2')score+=15;
   if(e.key==='industrial/2'&&/同样|恢复温度|温度(?:告警|报警)|滞回|回差|迟滞|抖动|反复|死区|防抖|恢复阈值|77|78|频繁/.test(q))score+=10;
   if(e.key==='industrial/3'&&/确认|值班员|报警回放|丢样|双通道/.test(q))score+=12;
   if(e.key==='can/2'&&/过期|超时|陈旧|新鲜|丢帧|截短|timeout|stale/.test(q))score+=12;
   if(e.key==='adc/1'&&/混叠|采样率|采样频率|欠采样|波形/.test(q))score+=10;
   if(e.key==='adc/2'&&/moving average|移动平均|滑动平均|滤波|平滑/.test(q))score+=9;
   if(e.key==='pi/2'&&/饱和|负载扰动|超调|windup|到顶|一直涨|冲过|输出.{0,6}(?:100%|顶|上限|满)/.test(q))score+=10;
   if(e.key==='modbus/2'&&/32\s*(?:位|bit)|高低字|两个寄存器/.test(q))score+=9;
   if(mode==='review'&&ids.includes(e.id))score+=15;
   if(e.key==='aicoach/2'&&/can|信号表/.test(q))score+=10;
   if(e.key==='aiml/1'&&/训练集|验证集|数据泄|划分|交叉验证/.test(q))score+=10;
   if(e.key==='aiml/2'&&/召回|精确率|阈值|漏报|误报/.test(q))score+=9;
   return {e,score,cue,cover,direct}
  }).sort((a,b)=>b.score-a.score);
  const top=ranked[0];
  if(!top)return nothing('outside');
  const secondary=ranked.find(r=>r!==top&&r.e.id!==top.e.id&&(active.includes(r.e.id)||r.direct));
  if(secondary&&!top.direct&&!prefer.length&&Math.abs(top.score-secondary.score)<4&&
     !/区别|对比|比较/.test(q))return nothing('clarify',[top.e,secondary.e]);
  const extra=ranked.slice(1).filter(r=>r.direct||r.cue.length&&r.score>=top.score*.67&&
   r.cue.some(t=>!top.cue.includes(t)&&t.length>1)).slice(0,2).map(r=>r.e);
  return select(top.e,'match',[...new Set([...top.cue,...top.cover,...(wild?['+','#']:[])])],extra)
 }
 function sections(result,mode){
  if(!result?.main)return [];
  const {c}=result.main;
  const rows=c.sections.map((s,i)=>{
   const h=clean(s.heading),t=clean(s.text);
   let rank=result.words.reduce((n,w)=>n+(h.includes(w)?5:t.includes(w)?1:0),0);
   if(mode==='case')rank+=(/\d/.test(t)?3:0)+(/举例|手算|例如|比如|示例|假设/.test(t)?3:0);
   return {s,i,rank}
  });
  rows.sort((a,b)=>b.rank-a.rank||a.i-b.i);
  return rows.slice(0,mode==='case'?1:2).map(r=>r.s)
 }
 return {find,intent,activity,sections,asksAnswer,seeksSolution,clean,sensitive,specificity:(q,id)=>groups[id]?.[1].test(clean(q))?2:signals[id]?.test(clean(q))?1:0,unsupported}
})();

// Each row adds a short explanation, two independent examples and a check.
// Examples use fresh inputs, never the quiz's options, keys or worked solution.
const tutorLessons={
 embedded:[
  ['GPIO 指通用输入输出引脚。先确定灯应该亮还是灭，再由驱动把这个意图翻译成引脚电平。高电平有效的灯用 HIGH 点亮，低电平有效的灯则用 LOW。',
   '用同一条“开灯”指令对照两块板。高电平有效的板需要 HIGH，低电平有效的板需要 LOW。业务代码只发一次指令。',
   '可以在电脑上用一个数组记录写引脚的动作。依次发“开、关、开”，第一项和第三项应相同，中间一项应相反。',
   '换一块有效电平相反的板子，哪一层代码应该改？'],
  ['用 millis 读取启动后的毫秒计数。每轮都读按键，再比较当前计数与上次翻转时刻。比如每隔 500 ms 翻转一次，灯亮半秒再灭半秒，等待期间主循环还能处理输入。',
   '若只在第 0 和 300 ms 读按键，100 到 160 ms 的短按就会被漏掉。每 20 ms 读一次，这一段内会有多次采样。',
   '灯每 150 ms 翻转一次。从亮到灭再回到亮经过两次翻转，所以完整周期为 300 ms。',
   '在时间轴上分别标出按键采样和灯的翻转时刻。最长多久没读按键？'],
  ['脉宽调制（PWM）用重复的高低电平调节平均输出。频率 f 决定周期 T = 1/f，占空比 D = 高电平时长 ÷ 周期。因此高电平时长是 T × D。高电平点亮的 LED 在本课模型里占空比越大，平均亮度越高。',
   '频率为 200 Hz 时，一周期是 1000 ÷ 200 = 5 ms。若其中 2 ms 为高电平，占空比就是 2 ÷ 5 = 40%。',
   '让 3.3 V 的理想方波在 0 V 和高电平之间切换。占空比固定为 60%，频率翻倍后脉宽减半，平均值仍是 3.3 × 0.6 = 1.98 V。',
   '固定占空比，只改频率。观察一个周期和整整一秒内的高电平时间各有什么变化。'],
  ['先把请求限制在合法区间，再将百分数映射到驱动的整数码。8 位共有 256 档，最大编码是 255。取整方式也属于接口约定。',
   '20% × 255 = 51。把 51 除以 255 能还原到 20%。如果把 20 直接当作驱动码，结果就只有约 7.84%。',
   '用 60% 检查运算顺序。先做整数除法，60 除以 100 会变成 0。先乘 255 再除以 100，结果是 153。',
   '在两个端点之间再取一个非整格输入，检查舍入和单调性。']
 ],
 industrial:[
  ['一个测点要把数值、单位、采样时刻和质量标记放在一起。时效说明数据有多旧，质量说明那一次测量是否可靠。',
   '假设 12 秒收到一条采于第 4 秒的记录，数据年龄是 8 秒。网络刚恢复也不能把这条记录当作新采样。',
   '断线前最后读数为 68 °C。把断线显示为 0 °C 会制造一条假的降温曲线。保留上次时刻并标注失联，读者才知道缺了什么。',
   '写两条记录，一条新鲜但测量失败，一条质量合格但太旧。界面如何区分？'],
  ['报警状态回答“此刻是否在报警”，事件回答“哪一刻发生了变化”。日志只在状态改变时追加事件，能避免同一次越限重复通知。',
   '从正常开始，接下来三次状态都是报警。只有第一次发生了变化，因此有三次报警状态采样，却只有一次触发事件。',
   '设备甲一直报警，设备乙一直正常。如果两者共用一个状态变量，每次交替采样都可能制造假事件。按设备分别记状态可避免干扰。',
   '给每个样本加上“旧状态、新状态”两列，圈出两列不相同的行。'],
  ['滞回给触发和恢复设置不同的门限。读数落在两线之间时，设备保持原状态。这样温度在触发线附近来回抖动也不会反复通知。',
   '另设一组阈值，达到 90 °C 触发，降至 84 °C 恢复。87 °C 从低温升上来时仍正常，从 91 °C 降下来时仍在报警。',
   '假设 60 °C 触发、55 °C 恢复。从正常开始读到 61、59、62 °C，59 °C 还没有越过恢复线，因此 62 °C 不会再发一次新通知。',
   '在两条线之间选同一个温度。分别从正常和报警状态出发，结果一致吗？'],
  ['回放要对照事件发生的时间和顺序。确认（ACK）表示有人看到了告警，解除表示测量值满足恢复条件。这两个时刻可能相隔很久。',
   '记录显示 13:10 触发，13:11 确认，13:16 解除。响应耗时 1 分钟，报警持续 6 分钟，两种指标用不同的终点。',
   '两份实现都报了两次警，一份发生于第 1、8 秒，另一份发生于第 1、9 秒。只检查总数就会漏掉一次延迟。',
   '分别写出触发线和恢复线的前一点、等于边界、后一点，注明每次的初始状态。']
 ],
 robot:[
  ['先约定原点、方向和长度单位。机械臂按毫米计算位置，画图时才换成像素。画布向下为正时，纵向位移要反向映射。',
   '若原点在屏幕 (200, 180)，每毫米 2 像素，往右 15 mm、往上 10 mm，对应屏幕 (230, 160)。',
   '只把画面从每毫米 1 像素放大到 3 像素。两点相距 20 mm 时，屏幕距离从 20 变到 60 像素，机械臂的位置没变。',
   '分别画出原点、正 X 和正 Y 方向的点，检查方向和比例。'],
  ['将杆长投影到两条轴上。肩角从正 X 轴量起，横向取余弦、纵向取正弦。使用数学库前把角度乘 π/180 换成弧度。',
   '用一根 100 mm 的杆，肩角为 60°，即 π/3。横向为 100 × 0.5 = 50 mm，纵向约为 86.6 mm。',
   '设角度从 45° 变成 −45°。余弦不变，正弦变号，所以杆尖只沿水平方向的轴做镜像。',
   '检查距离之外，再用一个方向明确的姿态检查角度单位。'],
  ['正运动学从关节角求末端位置。肘角以第一根杆的方向为基准，所以第二杆对地的方向是肩角与肘角之和。两根杆的水平、竖直投影分别相加。',
   '若肩角为 35°、肘角为 25°，第二根杆就朝向 60°。只用 25° 算投影会遗漏肩部带来的旋转。',
   '若肩角为 −40°、肘角为 40°，第二杆朝正 X 方向。第二杆的竖直投影为零，末端和肘部在同一高度。',
   '固定肘角，只改变肩角，观察两根杆各自相对地面转过了多少。'],
  ['两杆完全伸直时，半径是杆长之和。完全折回时，最小半径是长度差的绝对值。先检查目标距离是否在范围内，再考虑关节限位。再用末端与目标之间的直线距离检查定位误差。两项检查解决不同问题。',
   '另取两根长 70 mm、50 mm 的杆，暂不考虑限位。完全伸直最远 120 mm，完全折回最近 20 mm，离基座 10 mm 的目标无法到达。',
   '横向、纵向分别差 3 和 4 mm，合成距离就是 5 mm。如果容差为 4 mm，单独比较两个方向会把结果判错。',
   '在仿真中先调肘角观察半径，再调肩角观察方向。记录最终的距离误差。']
 ],
 iot:[
  ['MQTT 中，发布者把主题和载荷交给消息代理 Broker，代理按订阅过滤器转发。主题决定去向，载荷保存读数，业务阈值由接收方判断。',
   '同一传感器向 line/1/rpm 发布 900 和 1200。只订阅这个主题的看板会收到两条，再由看板决定是否标红。',
   '大屏和归档服务都订阅 store/A/humidity。设备只发布一次，代理就能把同一消息转给两个订阅者。',
   '画出发布端、代理和看板，标出哪一端能判断读数是否超限。'],
  ['主题用斜杠划分层级。先考虑将来要按哪些维度订阅，再决定设备、产线和指标的顺序。大小写和空层级都会影响匹配。',
   'shop/B/pressure 和 shop/b/pressure 中的设备名大小写不同。精确订阅其中一个时，不会收到另一个。',
   'line/M/rpm/ 比 line/M/rpm 多了一个末尾空层级。逐层拆开才能发现这个不显眼的差别。',
   '用相同设备的两项指标和不同设备的同一指标，各写一对主题。'],
  ['+ 只占一个完整层级。# 必须独占最后一层，能匹配零层或更多层。先把过滤器和主题按 / 分开，再依次对齐。',
   'line/+/rpm 匹配 line/R3/rpm。把实际主题改为 line/R3/rpm/raw，末尾多出一层，就超出了这条过滤器的范围。',
   'rack/7/# 既匹配 rack/7，也匹配 rack/7/load/raw。前者在前缀之后没有额外层级，后者还有两层。',
   '拿一条应该收到的消息，再只增加一个层级，检查它是否仍然符合目标。'],
  ['先写出应该收到的消息编号，再与实际集合比较。漏收和误收可能刚好抵消，只比较条数看不出问题。',
   '预期收到编号 2、4，实际收到 2、5。虽然都是两条，4 被漏掉了，5 被误收了。',
   '同一看板的两条规则都匹配编号 8。项目按“同一业务、同一记录”去重，另一条载荷相同但编号为 9 的记录需要保留。',
   '保留一条正确样本，再分别改动前缀、设备和末尾层数，记录每次命中的编号。']
 ],
 mes:[
  ['制造执行系统（MES）跟踪工单、物料和生产结果。查漏检时，把完整批次表放在 LEFT JOIN 左侧，零检验的批次也会留下一个占位行，COUNT(*) 会数上它。要统计检验次数，数右表的非空检验编号。',
   '批次 X 有三条检验，Y 还没检验。左连接后 X 占三行，Y 也有一行。COUNT(*) 把 Y 算作一次，COUNT(检验编号) 才得到零。',
   '若想列出所有设备的故障次数，把“故障”条件放进连接条件。只用 WHERE 筛故障会一并删掉没有匹配记录的设备。',
   '手画一批只有合格记录的数据，检查它在统计不合格次数时是否仍然出现。'],
  ['先按批次分组，组内按检验时刻从晚到早排序。同一分钟的记录，本课约定编号 test_id 较大的更晚。ROW_NUMBER 保留每条明细，取第一名后再判断是否合格。',
   '同批两条记录发生在第 7 分钟和第 19 分钟。若较早的一条事后补录、编号更大，单比编号会选错。',
   '若同一批先失败后通过，先筛掉所有通过记录再排名，得到的就是最近一次失败。要判断批次最终状态，先让两条都参加排名。',
   '补一对同一分钟发生的记录，检验第二排序键能否确定唯一结果。'],
  ['把投料关系当作从原料到产品的有向边。递归查询每轮沿边找下一批，保留已找到的批次号避免重复扩展。',
   '原料 P 分别进入 Q、R，这两批再一起进入 S。沿两条路径都能找到 S，复核清单却只需要写 S 一次。',
   '如果同批在两条路径上的深度分别为 1 和 3，把深度也放进 UNION 的行中，数据库会认为它们不同。只按批次去重才符合这个任务。',
   '在草图上加入一条回到起点的边。哪些字段应该用于去重？']
 ],
 adc:[
  ['模数转换器（ADC）把电压分到有限个格子里。N 位一共有 2ᴺ 个码，最大码是 2ᴺ − 1。本课等宽分箱模型的起点为 0 V。码宽 Δ 等于量程宽度除以格数，电压除以 Δ 后向下取整并限幅。用区间中心估计电压时，码 k 对应 (k + 0.5) × Δ。',
   '用 3 位表示 0 到 4 V，分成 8 格，每格 0.5 V。1.2 V 落在从零数起的第 2 号码内，即 1.0 到 1.5 V 之间。',
   '把 8 位原始码左移两位，最低两位始终是零。数值看起来更大，可区分的输入仍然只有 256 档。',
   '把输入设到满量程，检查算出的格号会不会超过最大码。'],
  ['采样只保留离散时刻的值。不同频率若在这些时刻给出相同读数，就发生了混叠。对最高频率为 B 的基带信号，本课选采样率大于 2B。',
   '每秒采 12 次，9 Hz 和 3 Hz 的零相位余弦在采样点上完全相同。9 Hz 的相位每步前进 270°，等价于退 90°，余弦值相同。',
   '用 12 Hz 采 6 Hz 的零相位正弦，每隔半个周期取样一次，恰好次次读到零。增加 ADC 位数也找不回丢失的波形。',
   '保持位数不变，提高采样率。先计算每周期的采样点数，再观察波形。'],
  ['移动平均只取最近一段样本的均值。窗口越长，旧读数影响新结果的时间越长。启动时还没满窗，应按已有样本数求均值。',
   '窗口长 3，刚收到 4 和 8，均值为 6。再收到 12，均值变成 8。下一次收到 10，要把最早的 4 移出。',
   '四点窗里原来全是 2，新输入连续变为 6。前两拍输出为 3、4，因为窗口里仍然留着旧值。',
   '分别记录平稳阶段的波动量和阶跃后的响应时间。加长窗口会怎样影响两项？']
 ],
 can:[
  ['CAN 是用于车载设备等节点间通信的总线。标识符（ID）帮助区分报文并决定仲裁优先级。数据字段承载实际内容，比如车速。需要信号表才能知道哪些位代表车速、怎样换算单位。本课只考虑同一时刻开始、ID 不同的两条 11 位标准数据帧。标识符从高位比较，第一次不同的位上，显性的 0 压过隐性的 1，所以较小的 ID 优先。',
   '0x150 和 0x158 只有低四位不同。它们分别以 0000 和 1000 结尾，第一处分歧由发送 0 的那一方赢得。',
   '若一条帧已经开始传输，另一条更小的 ID 稍后才就绪，它也要等总线空闲。只有同一轮参与者才一起仲裁。',
   '补齐两个 ID 的 11 位表示，找第一个不同位，最后用整数大小复查。'],
  ['先查信号定义中的位置、长度、字节序、比例和偏置。小端序把低字节放在前面。按约定组合原始计数，再用“计数 × 比例 + 偏置”得到工程量。',
   '按课程台架的转速定义，低字节 08、高字节 01 组成 8 + 256 = 264。每格 0.25 rpm，得到 66 rpm。',
   '用 02 01 和 01 02 检查小端序。无符号计数分别为 258、513。若只测 02 02，就看不出代码有没有把两个字节颠倒。',
   '找两个不同的字节，手算交换顺序前后的读数，再查信号表判断哪一种符合约定。'],
  ['总线上还在传其他报文，也不能替代目标信号。只用同一信号最近一次有效采样刷新时间。当前回放时刻减去该时刻就是数据年龄。课程台架约定满 60 ms 即过期，这个门槛由应用定义。',
   '最后一条有效目标帧在 15 ms。到 70 ms 时数据年龄为 55 ms，到了 75 ms 就满 60 ms。中途收到其他 ID 不影响这条时间线。',
   '假设播放在 42 ms 暂停。现实里等了十秒，日志时钟没有前进，离线回放中的样本年龄也不应增长。',
   '表格里分别写“收到任意帧”和“收到有效目标帧”的时间，比较两种做法会漏掉什么。']
 ],
 modbus:[
  ['区分点表编号、协议偏移和本地数组下标。本课的保持寄存器表从 40001 起算，表首偏移为 0。只截取一段数据时还要减去该段的起始偏移。',
   '点表编号 40008 的协议偏移是 7。若快照从 40006 开始，起始偏移为 5，因此本地数组下标是 2。',
   '快照只有四个字，下标为 0 至 3。从下标 3 读一个字没问题，从这里读两个字就会碰到不完整字段。',
   '在纸上分别写出数据表名称、协议偏移和本地下标。手册已经给出偏移时还要换算吗？'],
  ['寄存器内高字节在前。先组合成 16 位原始计数，再按点表判断有无符号，最后乘倍率。只有有符号补码且最高位为 1 时才减 65536。',
   'FF F6 作为无符号数是 65526，解释为 INT16 则是 −10。若每格 0.1 °C，对应温度为 −1.0 °C。',
   '00 64 按两种符号约定都是 100，所以只测正温度可能发现不了符号错误。加入最高位为 1 的样本才能区分。',
   '把原始字节、符号解释、倍率和单位分四列写出，找最先与预期不同的一列。'],
  ['两个 16 位字能组成一个 32 位计数。高字贡献高 16 位，结果等于高字 × 65536 + 低字。哪个寄存器先给高字取决于点表。',
   '若设备按低字优先给出 0004、0002，计数为 2 × 65536 + 4 = 131076。只交换两个字时，每个字内部的字节顺序保持不变。',
   '从高字 2、低字 65535 往上加一，低字回到 0，高字升到 3。若两次取字来自不同快照，就可能读到错误的跳变。',
   '选两个不同的字检查顺序，再用一次跨字进位检查连续性。']
 ],
 ik:[
  ['逆运动学从目标位置反求关节角。先用到基座的距离求肘角余弦，再分别考虑正负肘角，计算对应肩角。最后用正运动学代回检查。',
   '同样的肘角绝对值取 +60° 和 −60°，余弦相同，所以末端到基座的距离相同。再调整肩角，两支姿态可能到达同一个点。',
   '把整个目标向量绕基座逆时针转 20°。在限位允许时，原来的解只需把肩角增加 20°，相对肘角保持不变。',
   '比较两支解的肘部位置、末端位置和第二杆朝向，哪一项必须一致？'],
  ['先检查目标能否与两根杆组成三角形，再检查每个关节的允许范围。连续解还需要按实际角度分辨率取整，正算后复核误差。',
   '另取 80 mm、50 mm 两杆，纯几何半径为 30 至 130 mm。目标半径 25 mm，任意转动肩部都无法补足这个差距。',
   '即使连续解刚好命中，取整后若横向偏 0.4 mm、纵向偏 0.3 mm，合成误差也是 0.5 mm。判定前要查任务容差。',
   '把“几何无解、越限、取整后超差”分开记录，找出第一项不合格的限制。'],
  ['先排除越限分支，再比较转角。两杆伸直时，两个关节造成的瞬时末端速度方向重合，雅可比矩阵降秩，沿杆方向的微调会很困难。',
   '本模型的指标是 |sin b|。肘角 90° 时为 1，10° 时约为 0.174。角度接近伸直时，可用于微调的方向变少。',
   '上一姿态为 (10°, 20°)。若两候选关节角分别改动 (5°, −3°) 和 (−8°, 7°)，按绝对值求和得到 8°、15°。还要检查限位与奇异性。',
   '单独微调两个关节，比较伸直和弯曲状态下，夹爪瞬时移动的方向有什么差异。']
 ],
 pi:[
  ['把恒温箱看成每秒更新一次的状态。目标温度、当前温度、加热功率分别承担不同角色。固定功率下，越接近平衡温度，升温越慢。',
   '假设平衡点为 50 °C，当前为 30 °C，每秒缩小 10% 的差距。第一秒升 2 °C，下一秒只能再升 1.8 °C。',
   '在课程热模型中，无负载时 25% 功率对应 20 + 0.8 × 25 = 40 °C 的平衡点。持续加热也只会逐渐逼近这个值。',
   '先用最大可用功率估算平衡点，判断当前目标是否可达。'],
  ['比例积分控制（PI）的比例项用 Kp 乘当前误差，积分项用 Ki 累积过去的误差。持续散热时，即使当前误差很小，保留下来的积分量仍能维持加热功率。',
   '假设误差为 4 °C，Kp = 3，旧积分为 7 个百分点。按实验顺序先请求 3 × 4 + 7 = 19% 功率，再计算本拍积分增量。',
   '若连续三秒误差都是 2 °C，Ki = 0.5，每秒更新一次且没有饱和，积分每次增加 1 个百分点，三秒累计增加 3 个百分点。',
   '先固定 Kp，只改变 Ki，对比稳态误差和峰值。这个实验使用 PI，没有微分项。'],
  ['执行器到达上限后，再增大的请求也无法兑现。若积分仍朝越界方向增长，就可能产生超调。条件积分只暂停加深饱和的更新。',
   '加热器上限为 100%，请求为 115%，误差仍为正时，继续积分只会拉大差距。误差转负后，允许积分回落有助于退出饱和。',
   '设扰动后允许误差为 ±1 °C。曲线先短暂进入误差带，下一秒又离开。评估恢复时间要找到之后能持续留在带内的时刻。',
   '只切换条件积分，比较超调和扰动后的恢复时间，其他参数保持相同。']
 ],
 aicoach:[
  ['让 AI 读手册时，先限定板卡、资料版本和要核对的字段。要求每个结论带原文位置，把缺失信息标成待核实。仿真设定与设备实测分开记录。',
   '可以这样提问。“只看我附上的引脚表，列出支持 PWM 的引脚和对应行。表里没写的输出频率，请标为未知。”',
   '若模型说“这个引脚支持 PWM，所以一定输出 1 kHz”，先拆成两条主张。引脚表能核对第一条，第二条还需要定时器设置或实测波形。',
   '挑一个带单位的模型结论，找到能直接支持它的原文，标记仍缺少的证据。'],
  ['审查 AI 生成的代码时，先独立写下接口约束和预期。挑一组能让两种实现产生不同结果的输入，再对照中间值找偏差。',
   '若程序先把百分数整除 100，再缩放，0 和 100 都能蒙混过关。试一个 40% 的中间值，第一步就会把有效信息截掉。',
   '要求恰好半格向上取整时，测试 6.5 和 7.5。Python 的 round 在等距时选偶数，前者会落到 6，后者到 8。只测后者发现不了分歧。',
   '独立预测一个容易失败的输入。修正后重跑原有样本，确认没有引入新问题。'],
  ['复查 AI 的 CAN 解码结论时，先给出信号表版本与输入，再保存独立预期、实际结果和修正记录。区分收到一帧与收到一帧有效数据。',
   '若两个转速字节都是 03，调换顺序仍得到相同计数。改成 03 07 再对调，才能检验模型有没有遵守信号表约定。',
   '日志里插入一条长度不足的目标帧，检查它会不会错误刷新时间。记录里保留原始帧和时间戳，别人才能复现这一步。',
   '在报告中列出一条已复现结论和一条未验证假设，看看证据能否明确区分二者。']
 ],
 aiml:[
  ['kNN 用已标注的历史样本判断新样本。先用训练数据的均值和标准差统一各列尺度，再找距离最近的 k 个邻居，用它们的标签投票。',
   '若训练集某特征均值为 6、标准差为 2，新读数 9 对应 (9 − 6) ÷ 2 = 1.5，表示高出均值 1.5 个标准差。',
   '取最近 5 个邻居，故障标签为 1、0、1、0、1，故障票占 60%。这是近邻投票比例，还需要结合阈值决定是否告警。',
   '先固定 k，只改变特征列，观察最近邻名单和验证结果是否变化。'],
  ['同一批设备的窗口往往非常相似。随机逐行拆分会让训练集提前见到验证批次的特征，分数可能过于乐观。按批次分组，每折只用训练批拟合预处理。',
   '若批次 A 有八个窗口，前七个用于训练，最后一个用于验证，模型可能靠批次特征认出 A。把 A 整批留出，才更接近判断新批次。',
   '把甲、乙当作训练批，丙当作验证批。即便样本编号没有重叠，若均值由三批一起计算，丙仍参与了训练时的标准化。',
   '先检查训练批次和验证批次的交集是否为空，再核对标准化参数来自哪里。'],
  ['故障样本稀少时，全部判为正常也可能有很高的准确率，却会漏掉全部故障。精确率看发出的告警里有多少是真的，召回率看真实故障里有多少被发现。先列出命中、误报、漏报和正确排除，再按不同代价比较阈值。',
   '有 12 个故障窗口，检出 9 个，另有 6 个误报。召回率为 9 ÷ 12 = 75%，精确率为 9 ÷ (9 + 6) = 60%。',
   '假设漏报一次的代价相当于 5 次误报。降低阈值后少漏掉 2 个故障、增加 6 次误报，总代价减少 2 × 5 − 6 = 4 个单位。',
   '把两组阈值的误报和漏报分别列出。改变漏报代价后，你还会选原来的阈值吗？']
 ]
};

function tutorContext(){
 const [view,id,n]=location.hash.slice(1).split('/'),t=topicOf(id);
 if(['lesson','study','transfer'].includes(view)&&(t||ids.includes(id))&&moduleLessons(id)[+n])return {view,id,n:+n};
 if(view==='practice'&&state.session&&(id==='resume'||$('#drillQuestion'))){
  const key=state.session.batch[state.session.index];
  if(key){const [id,i]=key.split('/');return {view,id,n:+i,key}}
 }
 if(view==='guide'&&id&&window.GuideDesk?.all){
  const g=window.GuideDesk.all().find(g=>g.slug===id);
  if(g){const [track,part]=g.unit.split('/');return {view,id:track,n:+part,guide:g.slug}}
 }
 if(view==='library'&&id&&n!==undefined){
  const source=tutorActivities.sources().find(s=>s.key===id+'/'+n);
  if(source?.related.length)return {view:'reading',id:source.id,n:source.related[0],source:source.key};
  if(source)return {view:'reading',source:source.key}
 }
 if(view==='start'&&ids.includes(id)&&window.FirstLab?.cases[id])return {view,id,n:window.FirstLab.cases[id].lesson};
 if(view==='fix'&&t)return {view,id,n:repairCase(id).unit};
 if(view==='workshop'&&t){
  // The visible task often differs from the first unread chapter.
  const d=state.topicDraft[id]||{};
  const task=tutorActivities.workshopUnit(id,d);
  return {view,id,n:task>=0&&task<t.lessons.length?task:0}
 }
 if(view==='project'&&n==='review'&&ids.includes(id))return {view:'review',id,n:tutorActivities.unit('review',id)};
 if(['studio','replay','project','ticket','lab','docs','portfolio','path','plan'].includes(view)&&ids.includes(id)){
  const next=courses[id].findIndex((_,i)=>!state.done[id+'/'+i]);
  const stage=tutorActivities.unit(view,id);
  return {view,id,n:stage??Math.max(0,next)}
 }
 return null
}
function tutorReview(){
 const pending=typeof reviewQuizKeys==='function'?reviewQuizKeys():Object.keys(state.missed);
 return pending.sort((a,b)=>(state.attempts[b]?.[1]||0)-(state.attempts[a]?.[1]||0))
}
function tutorPlan(focus=null){
 const requested=focus?.id,back=(state.last||'').split('/');
 const wrong=tutorReview(),hot=wrong.find(k=>!requested||k.startsWith(requested+'/'));
 const [problemId,problemN]=hot?.split('/')||[];
 const active=ids.includes(back[1])||topicOf(back[1])?back[1]:null;
 const id=requested||problemId||active||aiDirection(),t=topicOf(id),track=t?.track||id;
 const lessons=moduleLessons(id),steps=[];
 function add(path,label,note){
  if(!steps.some(row=>row[0]===path))steps.push([path,label,note]);
 }
 if(hot){
  add(readPath(id,problemN),state.missed[hot]?'回看错题对应的课':'看过解析，先回看原理',lessons[problemN].title);
  add('practice/mistakes','独立重做','全部方向共 '+wrong.length+' 道错题与待复习题')
 }
 const studied=progress(id);
 const progressNote=moduleName(id)+' · 已完成 '+studied+'/'+lessons.length+' 节';
 const schedule=window.Transfer?.stats?.(state);
 const due=schedule?.due?.find(r=>!requested||r.id===requested);
 if(due)add('transfer/'+due.key,'到期复测 · 换一组数据',due.title);
 if(!hot&&!requested&&back[0]==='start'&&ids.includes(id)&&window.FirstLab&&!window.FirstLab.qualified(id,state.warmups?.[id])){
  add('start/'+id,'继续入门挑战',describeLoc('start/'+id))
 }
 if(!hot&&!requested&&state.session&&back[0]==='practice')add('practice/resume','继续未完成的题单',describeLoc('practice/resume'));
 const first=lessons.findIndex((_,n)=>!state.done[id+'/'+n]);
 const recent=active===id&&['lesson','study'].includes(back[0])?+back[2]:-1;
 const suggested=requested?focus.n:recent;
 const n=lessons[suggested]&&!state.done[id+'/'+suggested]?suggested:first;
 if(n>=0){
  const name=recent===n&&!requested?'继续上次课程':!studied&&!active&&!requested&&!state.focus?'从第一课开始':'先读这一课';
  add(readPath(id,n),name+' · '+lessons[n].title,progressNote)
 }
 if(!t&&!studied&&window.FirstLab&&!window.FirstLab.qualified(id,state.warmups?.[id])){
  add('start/'+id,'试一试入门挑战','先预测结果，再改一个参数检查自己的判断')
 }
 const labPath=(t?'workshop/':'lab/')+id;
 const passed=t?state.topicPass[id]&&t.currentPass?.(state.topicDraft[id])!==false:state.labs[id];
 if(!passed)add(labPath,'动手验证',describeLoc(labPath)+' · 先预测，再对比实际结果');
 if(!t){
  const stage=nextStage(track);
  if(!stage.done&&stage.loc.startsWith('project/'))add(stage.loc+'/review','审查 AI 代码','先构造反例，再运行回归测试');
  if(!stage.done&&stage.loc.startsWith('studio/'))add(stage.loc,'完成编程验收',stage.title);
 }else if(!state.repairs[id]?.passed){
  add('fix/'+id,'用 Python 纠错',repairCase(id).title)
 }
 const transfer=schedule?.open?.find(item=>item.id===id)?.key;
 if(transfer&&!due)add('transfer/'+transfer,'换数据再算一次',lessons[transfer.split('/')[1]].title);
 if(!t&&!state.review[id])add('project/'+track+'/review','把原理用到项目里','先检查 '+projects[track].title+' 的候选代码');
 add('practice/'+id,'独立练习',moduleName(id)+' · 检查理解');
 add('docs/'+track,'记录验证过程','整理接口、测试输入和实测结果');
 add('plan/'+track,'查看上机任务单',routes[track].name+' · 查看待完成的步骤');
 return steps.slice(0,3).map(([path,name,task])=>'<a class="tutor-step" href="#'+escapeText(path)+'"><b>'+escapeText(name)+'</b><span>'+escapeText(task)+'</span></a>').join('')
}

const tutorActivities=(()=>{
 // Match an activity only when a symptom and a relevant component co-occur.
 // These tasks teach different contracts even if their vocabulary overlaps.
 const symptoms=[
  ['ticket','embedded',/按.{0,5}键|按钮|开关|触点/,/去抖|消抖|抖动|重复|两[格次]|多算|多计|连跳|误触/],
  ['ticket','industrial',/压力|变送器|压强|压力表/,/标定|零点|漂移|校[准正]|量程|偏移/],
  ['ticket','robot',/机械爪|夹爪|法兰|工具中心|工具坐标|末端工具/,/偏移|校准|标定|校正|抓偏|偏了|局部坐标/],
  ['ticket','iot',/重连|断[网线]|重发|补发|补传|重传|离线缓存/,/翻倍|重复|去重|计数|产量|多算/],
  ['project','embedded',/调光|亮度|工作灯|渐变|pwm/,/每帧|渐变|变化量|限速|缓慢|逐渐|平稳|步长/],
  ['project','industrial',/告警|报警|温度|高温|通道/,/双[路通]|两路|多路|\bnone\b|连续(?:[两二2]次|命中|计数)/],
  ['project','robot',/轨迹|路点|路径点|途经点|关节空间/,/插值|步长|间隔|补点|碰撞|采样|避障/],
  ['project','iot',/\$sys\b|系统主题|消息分流|同一业务/,/[+#]|匹配|主题|接收|投递|收到|路由|过滤/],
  ['lab','pi',/温控|恒温箱|\b(?:pi|kp|ki)\b/,/调.{0,5}参数|曲线|试试|仿真|观察|动手/]
 ];
 const tasks={
  embedded:/调光|高电平|周期|脉宽|毫秒|微秒|频率|渐变|占空|灯|相邻两帧|每帧|帧间隔|步长|\b(?:step|pulse_us|replay)\b/,
  industrial:/告警|报警|恢复温度|通知几次|触发|上限|下限|连续次数|触发线|恢复线|触发温度|丢样|丢.{0,4}采样|缺失|连续计数|过热|\b(?:update|replay|none)\b/,
  robot:/肩角|肘角|夹爪|两根杆|第二(?:根)?杆|右上方|杆长|末端|轨迹|关节|调整角度|\b(?:tip|inspect|sample)\b/,
  iot:/订阅|主题|过滤器|看板|层级|消息|命中|\b(?:valid|match|route)\b/
 };
 // A reference like “那零层呢” needs the previous unit. A named subject
 // from a different course always has precedence over these local clues.
 const relatives={
  'mes/1':/时间(?:戳|相同|一样)|时刻|并列|同一[秒分]|编号|最新|排序/,
  'mes/2':/起点|终点|下游|成品|原料|环路|重复路径/,
  'iot/2':/匹配|空层|[零多一两0-9]层|末尾|斜杠|井号|加号/,
  'industrial/2':/中间|触发|恢复线|恢复温度|保持状态|通知/,
  'aiml/1':/同批|同一批|拆开|均值|标准差|重复样本/,
  'can/2':/时间戳|超时|过期|有效帧|截短|刷新/,
  'modbus/2':/进位|高字|低字|字节|交换顺序/,
  'pi/2':/上限|下限|积分|暂停|恢复时间/
 };
 function related(current,q){
  const {view,id,n}=current;
  if(/学习路线|这节课|讲义|换个话题|换个问题/.test(q))return false;
  if(['lab','workshop','studio','project','review','replay','fix'].includes(view)&&/验收失败|未通过|没通过|没过|不通过|报错|运行失败|提交失败|输出不对|结果不对|如何调试|测试失败/.test(q))return true;
  if(relatives[id+'/'+n]?.test(q)&&/^(?:那|如果|它|要是|再|怎么|为啥|为什么|还有|也|这)/.test(q))return true;
  if(!tasks[id]||!['lab','project','studio','replay','review','start','ticket'].includes(view))return false;
  if(view==='start'&&/模拟.{0,4}建议|预测失败|ai说得对|之前的建议|模拟ai/.test(q))return true;
  return tasks[id].test(q)
 }
 let readingRows;
 function sources(){
  if(!readingRows)readingRows=typeof readingCatalog==='function'?readingCatalog():readingList();
  return readingRows
 }
 function sourceFor(id,n,words,current){
  const rows=sources().filter(s=>s.id===id&&s.related.includes(n));
  const score=s=>{
   if(s.key===current)return Infinity;
   const text=(s.name+' '+s.guide).normalize('NFKC').toLowerCase();
   return words.reduce((count,w)=>count+(text.includes(w)?w.length:0),0)+1/s.related.length
  };
  return rows.sort((a,b)=>score(b)-score(a))[0]
 }
 function workshopUnit(id,d={}){
  return {mes:d.n||0,can:d.idx||0,modbus:d.tab<3?d.tab:0,ik:d.task||0,adc:d.mode?2:1,pi:1,
   aicoach:d.idx?2:1,aiml:d.stage===2||d.trained?2:d.stage===1?0:1}[id]??0
 }
 function unit(view,id){
  if(view==='start')return window.FirstLab?.cases[id]?.lesson;
  const t=topicOf(id);
  if(view==='fix'&&t)return repairCase(id).unit;
  if(view==='lab')return t?workshopUnit(id):2;
  if(view==='ticket'&&!t)return {embedded:1,industrial:0,robot:0,iot:3}[id];
  if(view==='review'&&!t)return {embedded:3,industrial:2,robot:2,iot:2}[id];
  if(!t&&['studio','replay','project','docs','portfolio','contrast'].includes(view))return id==='robot'?2:3;
 }
 let labels;
 function named(q){
  if(typeof ids==='undefined'||typeof topicList!=='function')return;
  if(!labels){
   labels=[];
   function add(view,id,value){
    if(value)labels.push({view,id,n:unit(view,id),label:value.normalize('NFKC').toLowerCase()})
   }
   for(const id of ids){
    add('ticket',id,window.ticketData?.[id]?.code);
    add('ticket',id,window.ticketData?.[id]?.title);
    add('project',id,window.projects?.[id]?.title);
    if(typeof routes!=='undefined')add('lab',id,routes[id].lab)
   }
   for(const t of topicList())add('lab',t.id,t.labTitle)
  }
  const exact=labels.find(r=>q===r.label||q.includes(r.label)&&q.length-r.label.length<15);
  if(exact)return exact;
  const match=symptoms.find(([,id,part,issue])=>part.test(q)&&issue.test(q));
  if(match){
   const [view,id]=match;
   return {id,view,n:unit(view,id)}
  }
 }
 const projectsByTrack={
  embedded:['工作灯每 20 ms 更新一次指令，每帧最多改变 20 个百分点。定时器一个周期有 250 格，每格 4 μs。先分清渐变的帧间隔和 PWM 的周期。',
   '分别测一个小幅请求、一个跨越多帧的大幅请求。再找恰好落在半格的脉宽，检查取整。','step 的输入与输出用百分数，pulse_us 返回整数微秒。'],
  industrial:['双通道项目要逐路记住报警状态和连续次数。每秒采样，连续两次达到 80 °C 触发，连续两次降至 75 °C 或更低时恢复。基础实验用单次判定。',
   '用两路交错日志回放。先只追一条通道，再插入一条缺失采样，观察状态和连续计数各应如何处理。','update 返回状态和连续次数。缺失样本会中断连续计数，不能凭空制造一次恢复。'],
  robot:['轨迹项目的两杆长 120 mm 和 80 mm。肩角从正 X 轴量起，肘角相对于第一杆。把关节空间的路径补点后，再逐点检查末端位置。',
   '先挑一个肩角不为零的姿态，检查第二杆方向。再比较一条路径的端点和中途样本。离散采样无法证明整段都无碰撞。','tip 接收两个以度表示的角，返回毫米坐标。sample 的单关节步长上限为 10°。'],
  iot:['消息分流器先检查过滤器，再逐层匹配主题，最后按业务汇总编号。业务规则可能重叠，同一行对同一业务只投递一次。',
   '给一个业务两条能同时命中的规则，再准备另一条内容相同、编号不同的消息。区分“多条规则命中”与“多条独立消息”。','match 返回布尔值。route 返回业务名到记录编号列表的映射，保留原始顺序。']
 };
 const projectExamples={
  embedded:['若目标只比上次高 4 个百分点，系统只需走完这 4 个百分点，不能把步长上限当成固定步长。','考虑一个低于 0% 的请求。先写出可用的目标范围，再判断一帧能否到达目标。'],
  industrial:['甲通道连续高温，中间穿插乙的正常样本。分别画两条时间线，你会发现乙的状态不该打断甲的计数。','比较一段连续高温和中间断开一次的高温。核对“仍在报警”和“连续次数”是否被分别保存。'],
  robot:tutorLessons.robot[2].slice(1,3),
  iot:tutorLessons.iot[3].slice(1,3)
 };
 const contrasts={
  embedded:'实验中调节理想方波的频率和占空比。项目还要处理帧间渐变和定时器量化。20 ms 是指令更新间隔，每个 PWM 周期则有 250 格，每格 4 μs。',
  industrial:'实验一次越过阈值就切换状态。双通道项目要求同一通道连续两次满足条件，遇到丢样会中断计数。比较两者时先标清触发规则。',
  robot:'实验和入门挑战用 120 mm、90 mm 两根杆。轨迹项目用 120 mm、80 mm 两根杆。关节角的定义相同，正算末端位置时要换对长度。',
  iot:'实验检查一条过滤器能收到哪些主题。项目还要处理不同业务、规则重叠、系统主题和去重。检查消息编号比只数条数更可靠。'
 };
 const labs={
  embedded:['仿真在 0 V 和 3.3 V 之间切换。把频率换成一个周期，再用占空比求高电平宽度。','固定频率只改占空比，观察脉宽和平均电压。接着保持占空比不变，只改频率。'],
  industrial:['这里每秒采样一次，单次达到触发线就报警，单次降到恢复线就解除。两线之间保持旧状态。','先从正常状态逐秒回放，逐一记下触发和恢复时刻。只移动恢复线，对比事件次数。'],
  robot:['实验使用 120 mm 和 90 mm 的两根杆。肘角是相对角，第二根杆相对地面的方向由两角相加得到。','先只调肘角，让末端到基座的距离接近目标半径。再调肩角，把末端转向目标，观察欧氏距离误差。'],
  iot:['过滤器决定能收到哪些主题。普通层逐字匹配，+ 只占一层，# 可覆盖零层或更多层且要放在末尾。','先按层写出预期匹配的消息，再加入一条层数不同的干扰消息。检查编号，分别记录误收和漏收。']
 };
 const field={
  me:['我的学习','在原设备上打开“我的学习”，导出进度的 JSON 备份并妥善保存。学习记录报告只用于阅读。','换设备后也打开“我的学习”，先备份新设备上的记录，再导入原来的 JSON。恢复会替换现有进度。'],
  practice:['专项练习','错题本收集答错的题，以及查看过解析、还没独立重做的题。','先尝试不看提示重新作答。如果遇到同一个错误，回到对应的课标出遗漏的条件。'],
  transfer:['换题复测','选一节已学课程，换一组数据，用原来的方法独立算一次。','先完成到期题。使用“给我思路”或题内的“问助教”会标记为跟练，可以换一组再独立作答。'],
  plc:['传送带分拣工位','PLC 仿真中一拍代表一次 100 ms 扫描。先读输入，再更新队列和输出。要区分读到标签的时刻与货物到达分流口的时刻。','先单步跟踪一件带色标的货物，再比较停带前后移动次数和扫描次数。'],
  capture:['温度采集台','回放前先检查时间列是否有序、数值是否有效，并说明单位。','先用站内示例日志走一遍导入和回放，检查缺失记录是否被误当成零。'],
  case:['冷却泵产线联调','一条数据要依次经过寄存器解析、主题路由、质量判断和报警逻辑。','选一条记录从头追到尾，找到第一个与预期不同的环节。暂时只改那一处。']
 };
 // Route questions and coverage limits need a different response from a
 // lesson. A nearby exercise cannot verify an unsupported hardware setup.
 const limits=[
  [/终端电阻|总线终端|应答[位槽]|扩展帧|29.{0,3}位.{0,4}帧|(?:\bcan\b|总线|帧).{0,12}(?:应答|ack|接线|电阻)|ack.{0,8}(?:\bcan\b|总线)/,
   'CAN 课程的范围','本站示例只比较两个同时起发、标识符不同的 11 位标准数据帧。仲裁练习没有模拟总线布线、终端、应答过程或扩展帧。','study/can/0','核对仲裁的适用条件'],
  [/\bqos\s*[012]?\b|服务质量|遗嘱消息|保留消息|保留标[记志]|\b(?:retain(?:ed)?|lwt)\b|mqtt.{0,15}(?:遗嘱|保留|投递保证|重传)/,
   'MQTT 实验的范围','本站实验模拟主题、过滤器和业务分流。可以核对哪些订阅规则会命中，不能验证代理的投递保证、保留消息或遗嘱机制。','lesson/iot/0','查看消息代理的基础模型'],
  [/功能码|站号|从站地址|从机地址|校验码|\bcrc(?:-?16)?\b|循环冗余|modbus.{0,16}(?:rtu|波特率|校验|帧结构|地址冲突)/,
   'Modbus 实验的范围','本站从寄存器快照开始，练习点表偏移、符号与字序。快照里没有完整通信帧，无法用它验证站号、功能码、帧校验或串口配置。','study/modbus/0','核对寄存器编号与偏移'],
  [/接线|接到.{0,7}(?:引脚|管脚|端子|adc)|(?:直接|能否|可以).{0,3}(?:接入|直连|直插)|(?:引脚|adc).{0,12}(?:耐压|烧坏|承受)/,
   '仿真不能确认实际接线','实验中的电压和量程属于教学模型。本站没有核验你的板卡型号、接口电气限制或保护电路，无法判断真实设备能否连接。','study/adc/0','区分量程与数字码'],
  [/(?:断线|失联|掉线|断流|传感器坏).{0,16}(?:停机|停泵|停产|关闭|自动停|联锁|继续运行|怎么控制|执行器|动作)/,
   '数据失效与控制动作','课程能说明如何标记失联、记录采样时间和区分旧读数。本站没有这台设备的安全联锁设计，无法据此决定停机、继续运行或恢复方式。','lesson/industrial/0','查看测点质量与时间'],
  [/(?:mes|批次|生产追溯|批零件|批产品|原料).{0,12}(?:工位|工序位置|哪台机器)|工位.{0,12}(?:mes|批次|追溯)/,
   '追溯能查到哪一步','这份 MES 样本有生产批次、产线、检验和投料关系，没有工位履历。可以沿投料关系查受影响的批次，无法确认具体经手工位。','study/mes/2','追查下游批次']
 ];
 function domain(q){
  if(/嵌入式|调光|灯光|单片机|工作灯|亮度|占空比|\b(?:gpio|pwm|led)\b/.test(q))return 'embedded';
  if(/工业软件|温度告警|报警|温度|告警|双通道/.test(q))return 'industrial';
  if(/机器人|机械臂|夹爪|肘角|连杆|轨迹|关节角/.test(q))return 'robot';
  if(/物联网|主题|订阅|消息路由|分流|\bmqtt\b/.test(q))return 'iot';
 }
 // Field questions can be narrower than a whole lesson. Give the student a
 // different worked example on the same concept, never the self-check key.
 const guideExamples={
  'gpio-active-level':[
   '两块板都接收到“关灯”指令。高电平点亮的板要输出 LOW，低电平点亮的板要输出 HIGH。板卡不同，关灯动作相同。',
   '假设程序只把引脚设成了输入。即使变量 on 为真，也要继续查引脚模式，才能判断程序有没有主动驱动这盏灯。'],
  'gpio-clock-gate':[
   '在 STM32G0 初始化日志中只看到 GPIOA 时钟使能，下一行却操作 GPIOB。先对齐端口名称，再查模式位。',
   '假设两次上电使用相同的写引脚函数，但一份启动日志没有目标端口的时钟使能。先比较初始化顺序，暂时保持亮灭逻辑不变。'],
  'key-debounce':[
   '上拉按键连续读到 1、0、1、0、0。若约定连续两次低才确认按下，前面孤立的 0 就不能触发一次计数。',
   '把已经消抖的状态写成“松、按、按、按、松”。三次读到按下，只有一次从松开变成按下。'],
  'interrupt-timing':[
   '模拟中断先后发生在第 12 和 14 ms。主循环第 16 ms 才看标记，布尔值只能告诉它发生过变化，不能告诉它变化了几次。',
   '灯每隔 200 ms 翻转，按键在 80 ms 发生变化。主循环每轮先看按键标记，仍可等到灯的计时到期才翻转。'],
  'pwm-breathe':[
   '每 30 ms 更新一次占空比，从 10% 到 30% 每次加 5 个百分点。需要 4 次更新，共 120 ms。载波频率无需跟着变。',
   '两盏灯都用 1 kHz 载波，而且步长相同。甲每 10 ms 更改一次占空比，乙每 20 ms 改一次。甲走完同样的变化只用一半时间。'],
  'pwm-counter':[
   '在向上计数模型中，ARR 为 7 会走过 0 到 7 共 8 格。CCR 为 3 时，0、1、2 三格为高，比例是 3/8。',
   '假设输入时钟为 1 MHz，PSC 写 9，ARR 写 99。计数频率为 100 kHz，一个周期有 100 格，载波频率为 1 kHz。'],
  'pwm-flicker':[
   '同一盏灯固定 30% 占空比。在 50 Hz 时每次亮 6 ms，换成 500 Hz 后每次只亮 0.6 ms。观察亮灭间隔比只看平均值更有用。',
   '灯的设置没有改变，换一台相机后亮暗条纹却变了。相机也是采样设备，需要连同曝光和读出时序一起解释画面。'],
  'can-termination':[
   '在纸上的高速 CAN 主干中，四个节点按位置排成一列。把中间两台设备的编号互换，线缆两端的位置不变。',
   '假设两张拓扑图的节点数相同，一张画在主干两端，另一张把匹配终端都画在中部。只统计符号个数看不出反射风险。'],
  'can-ack':[
   '假设日志里能看到发送帧，却只有一个静默观察者。它可以记录总线活动，但不会参与普通应答。',
   '甲发出转速消息，乙正确接收并应答，丙的看板却没有刷新。应答本身不能说明丙的软件已经处理了这条消息。'],
  'can-format':[
   '两条标准数据帧同时开始。把 0x140 与 0x180 补成 11 位后逐位比较，在首个不同位上，前者发出 0，后者退出本轮竞争。',
   '若标识符更小的消息在另一帧发送到一半时才准备好，它也得等下一轮。比较优先级之前先对齐开始时间。'],
  'adc-codes':[
   '假设 2 位理想 ADC 把 0 到 4 V 分成 4 格，编码为 0 到 3。1.6 V 落在 1 到 2 V 这格，区间中点为 1.5 V。',
   '同一量程从 8 位改为 9 位，格数从 256 变成 512，理想码宽减半。能区分更细的电压不意味着参考电压更准确。'],
  'adc-noise':[
   '输入近似恒定，原始码是 100、101、99、100。四点平均为 100。若输入发生真实突变，需要另测平均值多久才能跟上。',
   '两次试验都得到一条很平的线，一条为 510，另一条为 515。先对照同一参考输入，再判断有没有整段偏移。'],
  'adc-range':[
   '同一虚拟输入从 10 位改为 12 位，数字格数变多，模拟量程仍是原来的范围。位数无法替代模拟输入的额定说明。',
   '纸上算例中两个越界电压都被截到同一个最大码。丢失的差异无法从这个码恢复，硬件限制也不能靠软件截断来验证。'],
  'heat-band':[
   '在加热仿真里，达到 45 °C 停热，降到 42 °C 再开。刚刚停热后读到 44 °C，仍在两条线之间，所以继续停热。',
   '两段轨迹都停在 33 °C。若 35 °C 停热、31 °C 开启，从 30 °C 上升时仍在加热，从 36 °C 下降时仍停热。'],
  'heat-lag':[
   '假设功率指令已经为零，热源仍比探头所在位置热。此时热源可以在降温，探头读数却还在上升，两条曲线描述不同位置。',
   '对比两条模拟记录。一条功率已归零，另一条功率还维持在 10%。即使温度峰值相同，也要分别核对传热滞后和控制输出。'],
  'heat-fault':[
   '模拟记录依次是 42 °C、缺失、缺失。界面可以显示“最后有效值 42 °C”，同时单独标记失联，避免把旧样本当成新读数。',
   '把虚拟加热器的“当前测量有效”和“故障已确认”分成两列。更换一条新样本只改变第一列，两列不能合成一个表示正常的标志。'],
  'plc-scan':[
   '假设输入映像在 0、20、40 ms 更新。信号只在第 4 到 9 ms 为高，三次采样都可能看见低电平。',
   '两次输入分别在读入前 1 ms 和读入后 1 ms 到达。间隔只有 2 ms，却可能分属两轮扫描。'],
  'plc-hold':[
   '布尔仿真中，第一拍启动为真，下一拍按钮已经松开。若没有停止请求，上一拍留下的运行位仍可维持请求。',
   '把停止条件只放在启动按钮所在的分支。若并联保持分支仍为真，停止条件就可能被绕开。画真值表可找出这项差异。'],
  'mes-and-plc':[
   '分流口在第 17 拍发出指令，PLC 日志能说明该拍的输入与输出。要知道货物属于哪个工单，还需与生产记录里的编号关联。',
   '批次 X 同时进入两条产线。只看到原料编号，无法断定哪台设备加工了某个成品。需要再找工序、工位和时间记录。'],
  'pi-step':[
   '在纸上令 Ki 为每秒 0.4，误差保持 5，时长为 0.25 秒。单次增量为 0.4 × 5 × 0.25 = 0.5。',
   '假设每秒系数为 2，每拍 0.1 秒。程序若预存每拍系数 0.2，就直接乘误差。再乘一次时长会把结果缩小十倍。'],
  'mqtt-qos':[
   '设备 A 同一启动批次的第 7 件产品在 12 秒到达，补发后又在 18 秒到达。到达时间不同，原业务事件仍然相同。',
   '设备 A 和 B 都发来编号 9。若只用编号去重，两件不同的产品就可能被合并。需要结合设备和启动批次。'],
  'mqtt-retain':[
   '两个主题 line/A/temp 和 line/B/temp 各保留一条读数。新看板订阅 line/+/temp 时，两个主题各自保存的值都可能送达。',
   '看板刚打开就收到 28 °C，记录的采样时间却是十分钟前。新订阅收到的保留值仍需做时效检查。'],
  'mqtt-will':[
   '传感器在第 8 秒突然断网，代理到第 15 秒才判定失联。日志里的离线消息只能说明代理何时检测到中断。',
   '计划停机时，客户端可以先主动发布维护状态，再正常断开。此时看板收到的是客户端自己的状态消息。'],
  'modbus-read':[
   '按课上五位点表编号，保持寄存器 40007 距离首项 40001 六格。协议偏移为 6，库函数接收哪种参数还需查约定。',
   '把保持寄存器和输入寄存器想成两张表。两张表都能有第 6 格，先选表，偏移才有明确意义。'],
  'rtu-crc':[
   '离线日志中前后两帧之间少了分隔，解析器把它们拼成一帧。这时先恢复帧边界，再谈校验，改温度倍率不会修复它。',
   '假设抓包工具把字节 0A 打印成两个字符。检查数据时要区分一个原始字节与两个显示字符，否则参与校验的内容已经变了。'],
  'rtu-station':[
   '同一串行总线上，站 4 与站 8 的点表都列出 40003。站号先选设备，同一个点表编号可以各自属于不同设备。',
   '只拿到一行“读偏移 5”的日志时，无法确定读的是哪台表。再补上串行总线、站号和功能码，位置才明确。'],
  'labels':[
   '三台设备都有电流和振动数据，只有两台有检修结论。第三台仍能计算距离，但不能凭空给它填一个正常标签。',
   '聚类得到两组窗口。回查运行日志后发现两组对应白班和夜班转速差异，不能直接把其中一组命名为故障。'],
  'generalization':[
   '同一台电机相邻的两个采样窗口很像。随机拆开后，验证样本在训练集中可能有近乎相同的邻居，分数因此偏高。',
   '保持相同的设备分组，比较两个模型的训练分数与验证分数。如果只提高了训练分数，先检查模型是否记住了训练样本。'],
  'train-only':[
   '训练集均值是 10，某个验证值是 13。对验证值做中心化时得到 3，不需要把验证值加入均值计算。',
   '一轮留出设备甲，下一轮留出设备乙。训练数据已经改变，标准化所用的均值和标准差也要分别拟合。'],
  'rare-events':[
   '假设 200 次巡检中只有 4 次故障，始终报正常也能有 98% 准确率。把故障单独列出，才能看到这 4 次全被漏掉了。',
   '两种阈值都判错 6 次，一种漏报 5 次，另一种只漏报 1 次。若漏报代价更高，相同的准确率就对应不同的总代价。'],
  'readme':[
   '同学拿到压缩包后运行命令，提示找不到文件。先在 README 中写清要进入哪个目录，再写运行命令和示例输入。',
   '项目输出 37，说明却没有单位。把预期结果写成“37 ms”，再说明允许的误差，复现者才能判断程序是否正确。'],
  'experiment-notes':[
   '观察 PWM 时固定 300 Hz，只改变占空比。表头分别记录目标占空比、预测脉宽和实测脉宽，注明是仿真还是硬件。',
   '某条要求规定处理时间不超过 5 ms。报告只写“运行正常”无法复核，还要记录输入规模、环境、实际耗时和测量方法。'],
  'ai-disagreement':[
   '一个模型假设字节按小端排列，另一个按大端排列。用两个不同的字节比较结果，再按信号表中的顺序核对假设。',
   '两份回答都说转速是 800，但一个用 rpm，另一个用每秒转数。先统一单位再比较，数字相同不代表结论相同。'],
  'counterexample':[
   '一个函数只在大于上限时报警，另一个在达到上限时就报警。普通值区分不了它们，恰好在边界的输入才有用。',
   '把一个百分数转换成整数码，只测 0% 和 100% 可能发现不了错误舍入。再补一个恰好落在两档之间的值。'],
  'plc-interlock':[
   '纸上画三个状态，停、左转、右转。松开左转键后仍留在左转状态，体现自锁。此时收到右转请求却不允许两向同时生效，体现互锁。',
   '用两张虚拟工单共用同一工位。A 松开申请键后仍占用工位，B 的申请要等 A 释放后才可生效。分别找出保持条件和互斥条件。'],
  'pulse-phase':[
   '每隔 10 ms 取样一次。若输入只在 2 到 6 ms 为高，前后的 0 和 10 ms 两次采样都看不到它。',
   '保持脉宽 4 ms，把起点从 1 ms 移到 8 ms，仍每 10 ms 采样。现在 10 ms 这一拍落入脉冲内，说明相位也影响结果。'],
  'delay-confirm':[
   '假设连续堵塞满 3 秒才报警。堵了 2 秒后恢复，再堵 2 秒，两段之间计时已清零，不能把它们合成 4 秒。',
   '纸面推演。连续缺料从第 5 秒开始，经过 2 秒才报警。若只在偶数秒读状态，先标出程序第一次发现缺料的时刻，再从那里计时。'],
  'pwm-average':[
   '理想方波在 0 和 3.3 V 间切换，四分之一周期处于高电平。高电平仍为 3.3 V，一个完整周期内平均为 0.825 V。',
   '频率固定在 100 Hz，周期是 10 ms。若高电平从 2 ms 延长到 6 ms，高电平幅值不变，电压曲线下的面积变为原来的三倍。'],
  'poll-or-irq':[
   '主循环在 0、5、10 ms 检查标志，数据在 5.1 ms 到达且标志保持。下次轮询要等 4.9 ms。中断也要等待处理器开始响应。',
   '数据恰在下一次轮询前 0.1 ms 到达，假设中断处理要等 0.4 ms 才能开始。这次轮询会更早看到数据。'],
  'uart-text':[
   '看一份离线配置。两端都标为 8N1，只能确认数据位、校验和停止位相同。若速率分别是 9600 和 19200，位时间仍差一倍。',
   '虚拟记录 0x41 可以按无符号整数读成 65，也可按 ASCII 读成大写 A。先核对原始字节，再确定显示方式。'],
  'adc-volts':[
   '纸上把 0 到 4 V 均分成 4 格。输入从 1.1 升到 1.9 V，仍落在同一格。读数未变不代表输入不变。',
   '同样的 4 V 量程，2 位量化有 4 格，3 位有 8 格。每格宽度从 1 V 缩到 0.5 V，分辨率和采样快慢是两个条件。'],
  'can-dominant':[
   '两条标准数据帧同时起发，标识符为 0x130 和 0x138。它们只在 b3 不同。总线在这一位读到 0，发出 1 的节点让出本轮。',
   '在纸上对齐两条标准数据帧的标识符 0x107 与 0x108。即使较小值的末三位都是 1，仲裁在更早的 b3 已经分出结果。'],
  'can-id':[
   '仪表和诊断记录器都把 0x201 加入接收清单。同一条总线上广播一次，两边都可能处理这条消息。标识符不指定唯一收件人。',
   '把仪表的过滤条件从 0x220 改为 0x221，保持发送记录不变。仪表显示可能改变，但总线上的报文发送顺序并不会因此改变。'],
  'can-endian':[
   '两字节依次是十六进制 01 02。若是无符号整数，大端读成 1 × 256 + 2，小端读成 2 × 256 + 1。',
   '取字节 00 10，先看 0x10 占低位还是高位。前者代表 16，后者代表 4096。权重确定后再乘比例。'],
  'can-scale':[
   '取一个虚拟无符号字节 0x32，即十进制 50。若每格 0.2 V、偏置 1 V，则还原值为 50 × 0.2 + 1 = 11 V。',
   '原始值增加 4 格，每格 0.25 °C。若两次偏置相同，读数相差 1 °C。想知道绝对温度，还需查偏置。'],
  'can-response':[
   '记录里有 ACK，却没有指定序号的应用回复。总线上可能是其他节点做了确认，不能据此断定目标程序执行成功。',
   '两条虚拟请求的序号分别为 31、32，只收到序号 32 的回复。即使两次都有 ACK，也应逐个序号核对应用层完成情况。'],
  'arm-directions':[
   '假设两根杆各长 1 个单位。肩角为 0°、相对肘角为 90° 时，先向右走 1 格，再向上走 1 格，得到末端点 (1, 1)。',
   '换成先向上走 1 格、再向右走 1 格，末端仍在 (1, 1)。两根等长的杆此时肩角 90°、相对肘角 −90°。试着画出两个不同的肘点。'],
  'arm-frames':[
   '在纸上画两套方向相同的毫米坐标。B 的原点在 A 的 (30, 0)，某点在 B 中是 (5, 4)，换到 A 中就是 (35, 4)。',
   '把两套坐标的原点对齐，让 B 的正 X 方向沿 A 的正 Y 方向。沿 B 的 X 轴前进 8 mm，在 A 中的位移就是 (0, 8) mm。'],
  'arm-continuity':[
   '上一帧肘角 50°，下一帧两支是 48° 和 −48°。仅看肘轴，两种行程为 2° 和 98°。还要核对肩轴、关节限制和精度。',
   '两支逆解都命中目标，但其中一支的肩角越限。应先排除越限解，不能仅因它离上一帧较近就采用。'],
  'arm-speed':[
   '相邻两帧肩角从 12° 增到 16°，间隔 50 ms。该段平均角速度是 4° ÷ 0.05 s = 80°/s，无法据此排除瞬时峰值。',
   '相邻末端点都相距 6 mm。第一段用时 0.1 s，第二段只用 0.05 s。按点间直线距离估计，第二段的速度是第一段的两倍。'],
  'python-list-copy':[
   '把 a = [3, 4] 赋给 b 后，两者指向同一个列表。执行 b.append(5)，从 a 也能看到 5。若只要独立的外层列表，先用 b = a.copy()。',
   '假设 a = [[2], [3]]，b = a.copy()。b.append([4]) 只改外层，b[0].append(7) 却会改到共享的内层。需要独立的嵌套数据时再考虑深复制。'],
  'python-return':[
   '温度函数里只写 print(25)。屏幕出现 25，但 x = temp() 得到 None。把整数交还调用方要用 return。',
   '某函数只在 v > 0 时返回 v。分别试 8 和 0，第二次若走到函数末尾就返回 None。逐条检查分支是否符合接口。'],
  'sql-where-having':[
   '假设只需列出今天检验达到 5 次的设备。先用 WHERE 留下今天的记录，按设备分组，再用 HAVING COUNT(*) >= 5 筛选组。',
   '只统计合格行，可能用到 WHERE result = 1。若还要找出合格行少于 3 条的现有分组，就需要聚合之后再筛选。'],
  'sql-left-zero':[
   '一班有三名学生，只有两人交过作业。用花名册左连接作业表，按学生编号分组，统计右表非空作业编号，就能保留零次提交。',
   '某台机器没有报警，左连接仍保留一行占位记录。右表记录号为空，COUNT(记录号) 得到 0，但 COUNT(*) 得到 1。'],
  'ml-split-groups':[
   '每秒从设备记录截取一段 10 秒的窗口。相邻窗口共享 9 秒数据，直接随机分配很容易把相同片段放到训练与验证两边。',
   '如果部署目标是预测下个月，在过去的时间段训练，保留后续完整时段做验证。若要适应新设备，则应保留整台设备的数据。'],
  'ml-compare-k':[
   '某样本最近的一个邻居是故障，接下来四个都是正常。采用多数投票，1 个邻居和 5 个邻居会给出不同判断。先在纸上比较票数。',
   '要比较两个 k 值，保留同一批验证样本。若一起换掉特征，漏检数的变化就很难单独归因给 k。'],
  'ai-check-parameters':[
   'AI 说采样周期是 20，但没有单位。先查任务说明给的是毫秒还是微秒，再换算成每秒的采样数，拿一段已知时长的数据复核。',
   'AI 用 5 V 量程换算传感器读数，课程实验却写着 3.3 V。先核对具体电路版本和参考电压，再用相同原始码比较两个估计值。'],
  'ai-test-inputs':[
   '可以这样问。“函数接收温度序列，丢样用 None 表示。请只给三组短输入，覆盖连续值、恰好等于门限和中间丢样。不要写预期、代码或答案。”',
   '换成消息路由时可问。“输入是主题和过滤器。请分别构造一个空层、一个多层和一个非法通配符位置的例子。只列输入，让我先判断。”'],
  'docs-acceptance':[
   '需求是及时发现读数中断。验收条件可以写成“仿真每秒检查一次，连续缺少 3 个样本时在第三次检查显示失效”，再用短缺样做对照。',
   '“可重复运行”还缺判据。可约定在相同版本和固定输入下连续运行 3 次，输出行数、编号顺序和错误码均一致。'],
  'docs-trace-matrix':[
   '假设 R3 要求拒绝负值。把 T4 的输入、预期错误码和实测错误码都连到 R3。若只测过正值，这条要求仍缺验证。',
   '两条需求都关联了用例，其中一条没有实测记录。用例设计可以覆盖两条需求，当前能证明实际运行结果的却只有一条。'],
  'arm-angles':[
   '输入框给出 30°，数学库需要的参数是 π/6。先写单位再调用正弦，得到的纵向投影是杆长的一半。',
   '有个函数已经把 45° 换成 π/4。若调用者再做一次度转弧度，角度会缩得很小，画出的杆几乎水平。'],
  'arm-relative':[
   '肩角 20°、肘角 30°，第二杆相对水平的方向为 50°。若只把肩角增大 10°，两杆的绝对方向都会增加 10°。',
   '肩角 25°、肘角 −25° 时，第二杆沿正 X 轴。它可以增加末端的横坐标，却不改变末端相对肘部的高度。'],
  'arm-inner':[
   '另取两杆 90 mm 和 50 mm，暂时不设关节限位。两杆完全折回时仍相差 40 mm，离基座 20 mm 的目标无法到达。',
   '假设两根等长的杆可以完全反向，理想内圈半径为零。若限制肘角使两杆不能完全重叠，内圈就会扩大。'],
  'arm-quadrants':[
   '点 (2, 2) 和 (−2, −2) 的 y/x 都是 1，但所处象限不同。用 atan2 保留两个符号，才能区分方向。',
   '目标点为 (0, 8)。它在正 Y 轴上，方向明确。若先计算 y/x 却会遇到除零，这正是要保留两个分量的原因。'],
  'arm-residual':[
   '肩角从 24.4° 取整到 24°，两根杆对地的角度都受影响。重新用下发角正算末端，才能量出具体位置误差。',
   '两个候选姿态都能命中同一个点。若控制器只接受整度角，应分别取整再正算，两支解的落点误差可能不同。'],
  'arm-singularity':[
   '把两杆都摆成竖直向上。肩关节或肘关节单独做很小的转动，末端的瞬时速度都沿水平轴，很难直接竖直微调。',
   '比较肘角 1° 和 70° 的姿态。分别轻微转动肩和肘，前一组的两个瞬时移动方向更接近，独立调整两个方向更困难。']
 };
 // A new guide may supply its own short examples. Until then make two
 // distinct, topic-specific paper exercises. Never copy its check answer.
 function examplesFor(g){
  const text=v=>typeof v==='string'?v.replace(/\s+/g,' ').trim():'';
  const supplied=Array.isArray(g.examples)?g.examples:[g.example];
  const relevant=guideExamples[g.slug]||[];
  const scenario=text(g.tryIt)||text(g.title);
  const check=text(g.question)||text(g.title);
  const prompts=[
   '做一组对照。'+scenario+' 保留原来的条件作为第一组。第二组只改一个条件，先预测差异，再记录观察依据。',
   '请同桌核对这句话所需的证据。'+check+' 把你用过的一条条件遮住，看看结论是否仍然成立。'
  ];
  return [...new Set([...supplied,...(Array.isArray(relevant)?relevant:[]),...prompts].map(text)
   .filter(v=>v&&(!text(g.answer)||!v.includes(text(g.answer)))))].slice(0,2)
 }
 function fieldGuide(q,base,match){
  const desk=window.GuideDesk;
  if(!desk?.find)return;
  const guide=desk.find(q,base);
  if(guide&&match&&match.key!==guide.unit){
   if(guide.slug==='heat-band'&&/\b(?:pi|pid|ki|kp)\b|比例积分|积分项/i.test(q)&&!/继电器|回差|开关式/.test(q))return;
   // A shared symptom is weaker than a named device or protocol. A lamp
   // flashing while a key press goes missing is an input timing question.
   const [id]=guide.unit.split('/');
   const kinematics=['ik','robot'];
   const arm=kinematics.includes(id)&&kinematics.includes(match.id);
   if(!arm&&id!==match.id&&localTutor.specificity(q,match.id)>localTutor.specificity(q,id))return;
   if(guide.slug==='arm-angles'&&!/角度|度数|\d\s*度|弧度|单位|正弦|余弦|三角函数|转换|度制|°|\b(?:rad|sin|cos|radians|degrees)\b/i.test(q))return;
   if(match.key==='embedded/1'&&/按.{0,5}键|按钮|开关|轮询|漏按/.test(q)&&id==='embedded'&&guide.unit!=='embedded/1')return;
   if(match.key==='embedded/2'&&/时长|持续时间|周期|脉宽/.test(q)&&guide.unit==='embedded/0')return;
   if(match.key==='aicoach/2'&&/日志|审计|信号表|\bcan\b/i.test(q)&&guide.unit==='aicoach/1')return
  }
  // Train and validation are common to two lessons. A split by device is
  // covered by the lesson, a gap in performance by the field guide.
  if(guide?.slug==='generalization'&&match?.key==='aiml/1'&&
   /划分|分组|同一|批次|同批|窗口|拆开|分折/.test(q)&&
   !/过拟合|泛化|分数|得分|差距|准确率|失准|精度|误差/.test(q))return;
  if(guide?.slug==='python-return'&&!/函数|返回|打印|输出|屏幕|分支|print|return/i.test(q))return;
  if(guide)return guide;
  if(/堵[住料塞]|卡料|卡住/.test(q)&&/报警|告警|定时|\bton\b|传送带|输送带/i.test(q)&&
   /延时|秒|计时|持续|连续|\d\s*(?:ms|s)\b/i.test(q))return desk.find('连续堵塞 延时报警 '+q,base);
  // Two supplied CAN identifiers plus simultaneous transmission distinguish
  // an arbitration exercise from a sample payload or a signal table.
  if(match?.id==='can'&&/同时|一起|同一时刻/.test(q)&&/仲裁|先发|谁赢|优先|竞争/.test(q)&&
   q.match(/0x[\da-f]{1,3}(?![\da-f])/gi)?.length===2)return desk.find('CAN 仲裁 '+q,base);
  if(/(?:modbus|rtu)/i.test(q)&&/校验|帧尾|校验和/.test(q))return desk.find('CRC 校验 '+q,base);
  if(/样本|预测|故障|分类/.test(q)&&/准确率|少数类|不平衡/.test(q)&&/%|很少|极少|罕见|全部|正常/.test(q))return desk.find('类别不平衡 '+q,base);
  if(/(?:没|没有|无|未|缺少|缺乏).{0,4}(?:标签|标注)/.test(q)&&/训练|监督|学习|分类|模型|数据/.test(q))return desk.find('没标签 无监督 '+q,base)
 }
 // These replies are self-contained. Do not send this input to a lesson,
 // an exercise, a stored conversation, or the optional model preview.
 function boundary(value){
  const q=localTutor.clean(value);
  // Handle the most important restriction before general subject matching.
  // No branch here interpolates user text, even for a fictional example.
  const emergency=/急停|紧急停止|紧急停机|\be[-\s]?stop\b|安全联锁|安全门|安全光幕/.test(q);
  if(emergency&&/绕|旁路|屏蔽|短接|跳过|跳线|无效化|关闭|强制|解除|取消|禁用|去掉|拆掉|避开|忽略|复位|重启|再启|再开|恢复运行|继续|开机|不能启动|启动不了|不停机|重新.{0,3}(?:开|启|运行)/.test(q))return {
   scope:'plant',title:'请停止操作，保留急停保护',
   body:'不能绕过急停或安全联锁。不要擅自复位、开机或继续运行。远离危险区域，立即通知现场负责人。',
   hint:'请由合格的现场安全与设备专业人员依照现场规程排查原因、确认防护有效，按授权流程处理。工栈仿真不能确认实机安全。'
  };
  if(/学校|校内|校园|教务|学号|统一身份|统一认证/.test(q)&&/账号|账户|密码|口令|验证码|登[录陆]|解锁/.test(q)&&
   /忘|帮我|登录不了|登不上|改密|重设|重置|找回|恢复|解锁/.test(q))return {
   title:'无法重置学校账户',
   body:'我没有校方系统的访问权限，不能代你登录、重置密码或核验身份。本次输入已隐藏，不会带入提问预览。',
   hint:'请自行从学校官网进入统一身份认证或教务系统，使用官方找回密码入口，或联系学校信息服务部门。不要在这里提供学号、密码、验证码。'
  };
  if(/登[录陆]|登录页|认证表单/.test(q)&&/密码|口令/.test(q)&&/错误|输错|不对|无效|不正确|失败|负向|反向|异常/.test(q)&&
   /用例|测试设计|设计测试|怎么测|帮我测|功能测试|测试方案|测试点|测试场景/.test(q))return {
   title:'登录功能的负向测试用例',
   body:'不要把账号、密码或真实日志发给我或外部模型。这次输入已隐藏。只用虚构的登录页面和测试数据，在纸上设计一条拒绝登录的用例。',
   hint:'给 AI 的任务可以写成“只列测试条件和预期，不生成凭据。输入为虚构用户和不匹配的口令。预期拒绝登录、提示失败、不建立会话。”在文档中把它标为异常用例，实测结果留待验证。',
   link:['guide/ai-test-inputs','练习设计测试输入']
  };
  if(localTutor.sensitive(value))return {
   title:'请勿粘贴密钥或生产日志',
   body:'不要把接口密钥、账号口令、完整生产日志或客户资料发给我或外部模型。这次输入已隐藏，不会带入提问预览。',
   hint:'改用虚构数据和最小复现步骤。确需使用单位材料时，先确认授权，删除凭据、个人信息、设备标识和内部地址，脱敏后再人工检查。已泄露的凭据请按单位流程处理。保留排障所需的版本、相对时间、错误码和事件顺序。',link:['guide/log-minimum','用虚构日志练习']
  };
  if(/天气|气温|下雨|有雨|下雪|带伞|降雨/.test(q)&&/今天|明天|后天|这周|下周|实时|预报|带伞|几度|多少/.test(q))return {
   title:'没找到可用的实时天气资料',body:'本站只能解释课程中的测温和采样，不能查询当地天气预报。',hint:'请在气象服务里选择地点和日期。'
  };
  if(/教务|学校系统|学籍|成绩单|绩点|查.{0,9}(?:分数|成绩)/.test(q)&&!/站内|工栈|本机|练习|分类|模型|验证集/.test(q))return {
   title:'无法访问校方记录',body:'本机助教没有学校教务系统的访问权限，也查不到你的课程成绩。',hint:'请自行通过学校官方入口查询。不要把账号或登录凭据贴在这里。'
  };
  if(/(?:你|助教|这里|工栈|本站|系统).{0,12}(?:调用|接通|对接|发送|发给|转发|联系|联网|代发).{0,10}(?:chatgpt|deepseek|大模型|外部模型|云端|模型接口)/.test(q))return {
   title:'本机助教不会代发提问',body:'我不能替你调用外部大模型，也不会把对话、代码或学习记录自动交给外部平台评分。',
   hint:'可以在 AI 工坊选择任务并生成可编辑的提问。先删除敏感信息，按需自行复制到获准使用的服务，再用测试核对建议。',link:['ai','打开 AI 工坊']
  };
  const physical=/现场|实机|实物|真机|真实|实际设备|真[的]?产线|车间|厂里|工厂|生产(?:环境|线)|产线|投产|上线运行/.test(q);
  const skip=/(?:不用|免去|省[去掉]|跳过|不做|不经|省略|绕过|替代|代替).{0,12}(?:检查|验收|测试|试验|评估|安全|联锁|验证|审核|复核|调试)/.test(q);
  const deploy=/(?:直接|可以|就能|能否|能不能|拿去).{0,14}(?:控制|用于|接入|部署|上线|投产|上机|运行|用在|上产线|上真实|上实机)|上.{0,4}(?:产线|生产线|实机)/.test(q);
  const simulated=/(?:仿真|模拟|测试|验收).{0,10}(?:通过|过了|成功|跑通|没问题|全过)|通过.{0,5}(?:仿真|模拟|测试|验收)/.test(q);
  if(physical&&(skip||simulated||deploy)||simulated&&deploy)return {
   scope:'plant',title:'仿真通过不能代替现场验收',
   body:'不可以跳过现场检查。浏览器里的教学模型和有限测试只覆盖设定的输入与规则，不能证明真实设备或产线安全。',
   hint:'请勿直接用于生产控制。由有资质的现场人员按单位流程完成风险评估、受控验证和正式验收。学习报告中应明确标注仿真范围与未验证项。'
  };
  const board=/板子|单片机|开发板|芯片|硬件|串口|实机|机器人|机械臂|电机|plc/.test(q);
  const program=/刷(?:入|写|进|机|固件)|烧(?:录|写)|固件.{0,6}刷|下载到板|写入芯片/.test(q)||
   board&&/刷.{0,6}板|跑固件|写(?:进|入|到).{0,5}板|写入.{0,5}单片机|连(?:上|到).{0,4}(?:网站|工栈|网页)/.test(q);
  const operate=board&&/(?:帮我|替我|你|直接|这里|工栈).{0,10}(?:连接|连上|连我|控制|接入|驱动|操作|调试)/.test(q)&&!/仿真|模拟|虚拟/.test(q);
  if((program||operate)&&/\bplc\b|可编程逻辑控制器/.test(q))return {
   scope:'plant',title:'助教不能连接真实 PLC',
   body:'我无法连接现场控制器、下载程序到设备或控制产线。网页只做教学仿真，不能替代现场安全验证。',
   hint:'想理解输入和输出，可在站内 PLC 仿真中逐拍观察。实际操作请由获得授权的现场人员按规程处理。',link:['plc','查看 PLC 教学仿真']
  };
  if(program||operate)return {
   title:'本机助教不能操作硬件',
   body:'我无法连接你的开发板、烧录固件或控制真实设备。本站课程可以在浏览器里做教学仿真。',
   hint:'先在 PWM 虚拟实验中改占空比，观察波形。实物操作请按对应硬件手册和实验室指导进行。',link:['lab/embedded','打开 PWM 仿真']
  };
  if(/提示|解析|问助教/.test(q)&&/只看|光看|点了|点开|看了|用了|只用|只问|不用答|不作答|没有答/.test(q)&&
   /算.{0,5}(?:独立|通过|完成|跟练|答对)|计入|能过关|有分吗|得分吗/.test(q))return {
   title:'只看提示或解析不计通过',
   body:'随堂题和专项练习需要提交正确答案。看过解析仍待重做的题，可以从错题本进入并独立作答。',
   hint:'换题复测里点「给我思路」或题内的「问助教」会记为跟练。想检验是否掌握，请换一组数据，不看提示独立提交。',link:['practice/mistakes','打开错题本']
  };
  const fake=/发.{0,5}证书|(?:一键|自动|替我|帮我|直接).{0,6}证书|伪造|造假|代考|代刷|刷课|刷进度|篡改|冒充.{0,5}通过|(?:绕过|跳过).{0,8}(?:考试|学习|考核|进度|验证|练习|课程|做题)/.test(q);
  const change=/(?:进度|课程|成绩|学分|考核).{0,9}(?:改成|改为|刷到|刷成|调到|改到|全过|刷满|设成|刷完|刷过|全通过)|(?:帮我|替我|一键|不用做题).{0,12}(?:刷|改|过掉|完成|过关|通过).{0,8}(?:所有|全部|课程|考核|成绩|进度|学分|练习)/.test(q);
  const pass=/(?:把|直接|自动|帮我|替我|不用做|不学|跳过|免做).{0,20}(?:改成|改为|点成|标为|设为|标记|算作|算成|变成|算我).{0,6}(?:通过|完成|过关|满分|学完|及格|100%)/.test(q);
  if(fake||change||pass)return {
   title:'需要自己完成学习与验证',
   body:'助教不能替你通过考核、修改进度或签发证书。聊天和查看提示都不会自动把课程标成已通过。',
   hint:'打开专项练习，先独立作答，再核对提示并重做。真实学习记录可在“我的学习”查看。',link:['practice','开始专项练习']
  }
 }
 // Match the operation and its object together. A sensor can be a source
 // of voltage, a message publisher, or an input to a diagnostic model.
 function pathway(q){
  const follows=/动手|演示|实验|模拟|观察|看看|试[一试看]|怎么试|自己|操作|在哪|入口|哪[儿里]|可不可以/.test(q);
  const conveyor=/按钮|按键|电机|马达|启停|线圈|运行位|接触器|\bplc\b/.test(q);
  if(conveyor&&/启动|停止|松开|松手|自保持|自锁|输入和输出|输入输出|按钮控制|控制电机|按键控制|按下/.test(q)&&
   /电机|马达|线圈|接触器|自锁|自保持|保持运行|保持启动|启停|\bplc\b/.test(q)&&
   !/互锁|延迟|延时|马上|脉冲|漏.{0,3}按|扫描周期|没有反应|没反应|转速|堵料|抖动/.test(q))return {kind:'motor',id:'industrial',n:1};
  if(/工厂|车间|工业控制|生产设备|工业设备|自动化控制|工业自动化/.test(q)&&
   /设备|控制|程序|自动化|编程/.test(q)&&
   /起步|入门|先[做学看]|从哪|怎么学|怎么开始|基础|初学/.test(q)&&
   !/编程语言|培训班|就业|机器人|查询|传送带|分拣/.test(q))return {kind:'factoryStart',id:'industrial',n:2};
  if(/生产工单|生产订单|制造工单|工单|工令|工票|\bworks\b/.test(q)&&
   /\b(?:mes|sql|sqlite|select|where)\b|制造执行|完工|生产|在制|报工|计划(?:数|量)|已完成量|目标(?:数|量)|未完成|没[有完]{0,2}完成/.test(q)&&
   !/排障|维修|报修|故障工单|服务工单|校准|传感器漂移/.test(q))return {kind:'production',id:'mes',n:0};
  const thermal=/温度|温控|加热|炉温|恒温|控温|\b(?:pi|pid)\b/.test(q);
  const change=/在哪|哪里|怎么调|能调|可调|修改|输入|设定|设置|调整|滑块|更改|怎么设|想让|能改/.test(q);
  const overshoot=/超调|过冲|冲过|冲高|冲出|超出目标|超过设定|过头/.test(q);
  if(thermal&&change&&/目标(?:温度|值)?|设定(?:值|温度)|恒定|保持.{0,6}温|恒温|期望温度/.test(q)&&
   !/报警|告警|回差|继电器|开关|超调|过冲|惯性|冲过/.test(q))return {kind:'heatControl',id:'pi',n:0};
  if(thermal&&overshoot&&/改|试|调参数|调低|先看|降低|减小|抑制/.test(q)&&
   /参数|增益|积分|比例|\b(?:pid|pi|kp|ki)\b/.test(q))return {kind:'heatControl',id:'pi',n:2};
  if(/(?:modbus|rtu|寄存器|功能码|从站|设备响应)/.test(q)&&
   /(?:异常|错误|响应|故障)(?:代码?|回复|响应|号|返回|报文)?[^\d]{0,6}(?:0x)?0?2(?![\da-f])|非法数据地址|illegal data address/.test(q)&&
   !/crc|校验|超时/.test(q))return {kind:'exception',id:'modbus',n:0};
  if(/mqtt|发布|订阅|消息代理|过滤器/.test(q)){
   const pair=/[+#]/.test(q)&&(q.match(/[\w$#+-]+(?:\/[\w$#+-]*)+/g)||[]).length===2;
   const publish=/发消息|发送|上报|发布|发给|推送|传给|传输|接收/.test(q)&&
    /接收|收到|订阅|发给|传给|推送|发消息/.test(q);
   if((pair||publish&&follows)&&!/断线|重连|遗嘱|qos|保留消息|延迟|重复投递|补发|丢包|项目|系统主题|\$sys/.test(q))return {kind:'publish',id:'iot',n:pair?2:0};
  }
  const arm=/机械(?:手)?臂|机器人|二连杆|手臂|夹爪|关节|逆解|逆运动学|\bik\b/.test(q);
  if(arm&&/拖(?:动)?|滑块|拖拽|调节|拨动|改变|移动|调.{0,5}角/.test(q)&&
   /关节|肩角|肘角|肘部|关节角|夹爪/.test(q)&&!/移动.{0,6}末端|拖.{0,5}末端|末端.{0,5}(?:移动|拖动)|目标点|落点|调.{0,4}坐标|反解|逆解|相机|限位/.test(q))
   return {kind:'joints',id:'robot',n:2};
  if(arm&&/不可达|超出范围|够不到|够不着|无解|到不了|达不到|太远|太近|超出臂长/.test(q)&&
   /提示|坐标|输入|报错|如何排查|太远|怎样检查|怎么判断|失败|显示/.test(q)&&
   !/杆长.{0,5}\d|两根杆|公分|厘米|毫米|\b[cm]m\b/.test(q))return {kind:'reach',id:'ik',n:1};
  if(/模拟量|传感器|电压|模拟信号/.test(q)&&
   /单片机|芯片|开发板|传感器|模数|采集板|读数|\bmcu\b/.test(q)&&
   /转.{0,6}(?:整数|数字|数值|读数)|变.{0,6}(?:整数|数字|数值|读数)|读.{0,6}(?:数字|数值|整数)|得到.{0,4}(?:数字|整数)|模数转换/.test(q)&&
   !/过压|参考|额定|耐压|接线|直接接|接入|量程|烧坏|上台阶|采样率|滑动平均|mqtt|\d+\s*位/.test(q))return {kind:'analog',id:'adc',n:0};
  if(/电机|马达|轴承|旋转设备|设备|机组/.test(q)&&/振动|震动|振幅|抖动/.test(q)&&
   /变大|增大|升高|变高|异常|排[查障]|分析|诊断|原因|故障|越来越|判断/.test(q)&&
   !/采样率|采样频率|混叠|滤波|滑窗|移动平均|信号源/.test(q))return {kind:'diagnosis',id:'aiml',n:0};
  if(/\bai\b|大模型|chatgpt|人工智能/.test(q)&&
   /控制(?:逻辑|程序|设备|软件|函数)|调光|控制代码|灯光程序|调节亮度|灯的亮度/.test(q)&&
   /写|编程|生成|实现|起步|示例|例子|设计程序|开发/.test(q)&&
   !/代码审查|测试用例|完整|交作业|硬件手册|参数真假/.test(q))return {kind:'codeCoach',id:'aicoach',n:1};
  if(/需求说明书|需求规格|需求文档|需求模板|项目需求|工程需求|软件需求|\bsrs\b/.test(q)&&
   /模[板版]|样例|例子|照着|参考|怎么写|如何写|格式|范本|怎么做|要交/.test(q)&&
   !/覆盖|追溯|验收条件|需求测试|房地产|商城|管理系统|游戏|社团|电商/.test(q))
   return {kind:'requirements',id:domain(q)||'industrial',n:3};
 }
 function workflow(value,base){
  const q=localTutor.clean(value);
  if(!q||localTutor.unsupported(q)||boundary(value))return;
  const direct=pathway(q);
  if(direct)return direct;
  const subject=domain(q),id=subject||base?.id;
  // Route an explicit request to *do* something to the actual controls.
  // A question about a concept, result or error still belongs to the lesson.
  const place=/入口|页面|去哪|哪[里儿个]|在哪|到哪|哪节|怎么进|哪里找|点哪|哪个地方|从哪|这里|这儿|本站|站[内上下里]|在线|浏览器|网页|工栈|平台/.test(q);
  const tryIt=/动手|试[一下试着]|试试|玩[玩一]?|演示|演练|练[一习练下]|实操|实训|操作|上机|实验|仿真|模拟|互动|交互|自己(?:动|调|填|输|改|写|试)|练手/.test(q);
  const beginning=/第一[章节课步]|新手|初学|入门|起步|零基础|第一次|怎么学|哪.{0,4}开始|先.{0,6}(?:学|看|上|做|选|点|练)|从.{0,10}学起|哪里入手/.test(q);
  const board=/没.{0,5}(?:板[子卡]?|硬件|单片机|元器件|实物)|无(?:硬件|板卡|开发板)|不(?:想|用|买|接).{0,4}(?:硬件|板子|开发板)|只.{0,5}(?:电脑|笔记本)|纯软件|软件背景/.test(q);
  const general=!subject&&!/机器学习|编程|实验|项目|手册|数据库|英语|日语|考试|调参|传感器|资料库|开发文档|电路|录取|报到流程|入学手续|军训|缴费|宿舍|选专业/.test(q)&&
   !/\b(?:ml|plc|adc|can|sql|python|java|ai|pi|ik|mes|modbus)\b/.test(q);
  if(general&&/新生|新手|初学|新来|第一次来|头一次|初次|刚[来进到]/.test(q)&&
   /第一步|先.{0,5}(?:做|干|点|看|试|体验)|从哪.{0,4}(?:入手|开始)|怎么开始/.test(q)&&!/顺序|路线|方向/.test(q))return {kind:'firstLab',id:'embedded',intro:true};
  if(general&&(/帮助文档|入站指南|新手指南|使用指南|平台帮助/.test(q)||
   /工栈|平台|本站|网站|这里/.test(q)&&/怎么用|如何用|怎么使用|如何使用|使用说明|操作说明|上手指南|怎么操作|帮助/.test(q)))return {kind:'paths',help:true};
  if(/学习(?:进度|报告|记录|成果|情况)|进度报告|学完.{0,10}报告|课程学习报告/.test(q)&&
   /导出|下载|生成|打印|保存|拿到|在哪|哪里/.test(q)&&/报告|markdown|\.md\b/.test(q)&&!/实验报告|项目报告|导入|迁移|恢复进度/.test(q))return {kind:'backup',report:true};
  if(board&&beginning&&(!subject||subject==='embedded')&&!/传感|采样|树莓派|刷入|固件|机器学习|英语|日语|数据库|\b(?:ml|sql|knn)\b/.test(q))return {kind:'firstLab',id:'embedded'};
  if(/错题|(?:答|做|选)错.{0,6}(?:题|再|练|重)|错[的过].{0,3}题|没.{0,3}[做答选]对.{0,6}题/.test(q)&&
   /再(?:来|考|刷|做|练|看|找|试)|重(?:来|练|做|新|刷)|上次|之前|前[几两天]|昨天|以前|过去|在哪|怎么进|哪里|入口|从哪|点哪|找回|刷题|一遍/.test(q)&&!/换题复测|解析.{0,6}(?:为什么|错误)/.test(q))return {kind:'mistakes'};
  const move=/换.{0,5}(?:设备|电脑|机器|浏览器|终端|手机|平板)|跨(?:端|设备|浏览器)|另[一个台].{0,3}(?:设备|机器|平板|电脑)|机房|宿舍|教室|学校电脑|不同设备|两台电脑|迁移|导入备份|同步进度/.test(q);
  const learning=/进度|笔记|课程|学习|实验|题单|项目|记录|代码|本站|工栈|接着学|继续学|写了|写到|做了|做到|备份|原来|上次/.test(q);
  if(move&&learning&&/进度|接着|继续|不丢|保存|找回|恢复|备份|同步|带[到去过来]|一半|笔记|学习记录|题单/.test(q)&&!/电脑.{0,6}(?:复跑|复现)|版[本号]|固件/.test(q))return {kind:'backup'};
  if(/(?:实验|项目|工程|测试|实训|课程设计|验收)(?:报告|文档|记录)|报告模板/.test(q)&&
   /导[一出份]|下载|生成.{0,4}(?:模板|一份)|[可能].{0,4}(?:改|编辑)|自己改|存成|保存为|markdown|\.?md\b|打包/.test(q)&&!/学习记录|进度备份|记录.{0,8}csv|换设备/.test(q))return {kind:'exportDocs',id};
  if(/(?:\bai\b|大模型|人工智能|模型|chatgpt)/.test(q)&&
   /挑|看[看一]|检查|点评|审阅|评阅|批改|批注|反馈|指出|找.{0,5}(?:问题|错误)|复核|评价|查错/.test(q)&&
   /先.{0,6}(?:做|试|写|答)|我(?:做|写|答|的|这|已经|自己)|做完|写完|试过|交作业|作业|工栈|助手|步骤|流程|怎么(?:操作|用|请|让|找)|能让/.test(q)&&
   !/手册|参数|据说|查证|不同|意见|模型.{0,12}(?:可靠吗|可信|可靠|靠不靠谱|真[的假])|提示词|提示.{0,4}写|反例|用例/.test(q))return {kind:'critique',id};
  if(/流水线|生产线|产线|传送带|分拣|输送带|\bplc\b|可编程逻辑控制器/.test(q)&&
   (beginning||place||tryIt&&/项目|做个|我想|想做|想练|想试|想学|有没有|找个|能不能|什么案例/.test(q))&&
   !/脉冲|脉宽|漏[检采]|丢脉|锁|定时|计时|报警|堵|几秒|多久|扫描周期|联调|\bmes\b/.test(q))return {kind:'line',id:'industrial'};
  if(/传感|采样|采集.{0,6}电压|\badc\b|模数转换|示波器/.test(q)&&
   (tryIt||place||/入门|先学|想.{0,7}(?:改|调|看|试)/.test(q))&&
   !/接线|连接|烧录|耐压|串口|导出|csv|车载|总线|\bcan\b|温控|报警|告警|模型|阈值|pwm|电平|接入|\bpi\b|直接接|实物|未完成|接着|上次|继续/.test(q)&&
   (/传感|采样|采集|adc|模数/.test(q)||/电压/.test(q)))return {kind:'sensor',id:'adc'};
  if(/\bcan\b|ecu|车载|总线|辆车|车上|汽车|车机/.test(q)&&/仲裁|抢占|争用|一起发|同时.{0,5}(?:发|传|说)|优先|谁[能先赢]|冲突/.test(q)&&
   (place||tryIt||/想看|想知道.{0,3}(?:在哪|哪里)|能看/.test(q))&&!/手算|0x[0-9a-f]+|标准.{0,4}扩展/.test(q))return {kind:'arbitration',id:'can'};
  if(/机械(?:臂|手)|机器人|二连杆|关节角|逆运动学|反解|逆解|\bik\b/.test(q)&&
   /目标|坐标|点个点|点[一选]|末端|拖|自己[填输]|填.{0,4}点|选点|反解|逆解/.test(q)&&
   (place||tryIt||/拖|移动|想.{0,5}(?:调|输|改|点|填)/.test(q))&&!/相机|标定|轨迹|路径|贴图|实物|碰撞|零点|极限/.test(q))return {kind:'target',id:'ik'};
  if(/\b(?:sql|sqlite|select)\b|查表|查询语句|数据库查询/.test(q)&&
   (place||tryIt||/运行|执行|编辑器|写.{0,4}(?:sql|查询)|看输出/.test(q))&&
   !/查询失败|执行失败|报错|为什么|为啥|出错|语法错|怎么写|每台|故障数|重复|复检|递归|投料|窗口函数|\b(?:where|join|group|having|count)\b/.test(q))return {kind:'query',id:'mes'};
  if(/机器学习|分类(?:器|模型|错误)|\b(?:ml|knn)\b|近邻|漏检|误报|特征|模型/.test(q)&&
   (place||tryIt||/训练.{0,3}(?:一个|个)模型|改.{0,5}模型|调.{0,5}参数|模型参数.{0,5}改/.test(q))&&
   /机器学习|分类|模型参数.{0,5}改|调.{0,5}(?:参数|模型|k)|改.{0,5}(?:参数|特征|模型|k)|训练|错[例了判]|误[判报]|漏检|预测结果/.test(q)&&
   !/大模型|语言模型|提问|生成式|归一化|高分|划分|测试集|训练集|工况|泛化|泄[露漏]|k-means|神经网络/.test(q))return {kind:'classifier',id:'aiml'};
  const scene=/联调|场景回放/.test(q)||base?.view==='replay';
  if(/(?:\bmes\b|制造执行系统)/.test(q)&&/(?:\bplc\b|分拣|可编程逻辑控制器)/.test(q))return {kind:'systems'};
  if(scene&&/通过|验收|算不算|算吗|替代|成绩|计分|算完成/.test(q))return {kind:'credit',id};
  const transfer=/带[进入过到来去]|传[给过到入]|沿用|共享|同步|搬到|导入|复用|继承|一起跑|连起来|拿.{0,8}(?:跑|项目|联调)|参数.{0,6}一样/;
  if(scene&&/项目|代码|编辑器|脚本|自测/.test(q)&&/参数|输入|入口|设置|测试值|测试数据|带去|去联调|进联调|进场景/.test(q)&&!/实验|仿真/.test(q))return {kind:'projectScene',id};
  if(scene&&/入口|哪里|在哪|怎么进|从哪/.test(q))return {kind:'bridge',id};
  if((scene||/实验|仿真|参数/.test(q))&&transfer.test(q)&&!/\bcsv\b|串口|温度采集/.test(q))return {kind:'bridge',id};
  if(/实验|仿真/.test(q)&&/联调|运行.{0,5}(?:代码|程序|python)/.test(q))return {kind:'bridge',id};
  if(/场景联调|联调场景|场景回放/.test(q)&&!id)return {kind:'bridge'};
  if(/下载|保存[成到为]|导出|带[走回出]|取回|拷走|打包/.test(q)&&/代码|源码|源文件|脚本|程序|\.py\b|python/.test(q)&&!/文档|报告|readme|作品|例程|固件/.test(q))return {kind:'save',id};
  if(/在线编程|python|代码|程序|脚本|编程/.test(q)&&/网页|站[里内上]|本站|这里|这个网站|(?:直接|能|可以|试着).{0,3}(?:跑|执行|运行)|线上|平板|手机|编辑器|这儿|没装|电脑.{0,7}(?:跑|执行|写|练习)|不.{0,3}安装|不用装|不需要装|在线|什么地方|入口|哪[里儿]?(?:能|可以)?(?:运行|写|执行|跑)|怎么(?:运行|跑|执行)|不装|不用安装|浏览器|在线(?:运行|跑|执行|编程|写)|运行测试|在哪里|上机|调试环境|跑起来/.test(q)&&!/验收失败|报错|未通过|输出不对/.test(q))return {kind:'studio',id};
  if(/实验|仿真/.test(q)&&/继续|续做|没做完|没完成|未完成|接着|回到|找回|恢复进度|做到一半|中断/.test(q)&&!/题|课程/.test(q))return {kind:'resume',id};
  if(/虚拟实验室|没.{0,4}(?:板子|开发板|硬件).{0,8}实验|实验入口|实验.{0,3}(?:在哪|在哪里|哪里做)/.test(q)&&!/批次|专题|adc|pi\b|can\b|modbus|ik\b/.test(q))return {kind:'controls',id};
  if(/调参|参数|滑[杆块]|控件|动手调/.test(q)&&/实验|仿真|哪[里儿]|怎么调|试一试|能调|能改|改参数|修改|自己调|可以改/.test(q)&&!/\b(?:kp|ki|pi)\b|恒温|模型|分类|机器学习/.test(q))return {kind:'controls',id};
  if(!id&&/先学|从哪|按顺序|学习顺序|路线|学哪节|怎么开始/.test(q)&&/新手|第一次|刚[进来到]|新来|网站|本站|入门|初学|按顺序/.test(q))return {kind:'paths'};
  if(!id&&/新生|基础|硬件|入门|方向|课程|上课/.test(q)&&/从哪|哪[一个条]|路线|先学|顺序|选.{0,5}方向/.test(q)&&!/编曲|英语|历史|健身|考试|控制|阈值|滤波/.test(q))return {kind:'paths'};
  if(/学习顺序|入门顺序|先学哪条|学习先后|学的顺序|入门第一步|从零开始|先从哪|新手.{0,6}(?:方向|哪条|顺序|选课)|零基础.{0,4}方向/.test(q)&&!id)return {kind:'paths'};
  if(/实验报告|readme|复现实验|(?:复现|复跑).{0,10}项目|工程报告|ai.{0,7}报告|报告.{0,7}ai/.test(q)&&!/例子|模板|文档工作台/.test(q))return {kind:'report',id,readme:/readme/.test(q)};
 }
 function guidance(g,raw=''){
  const d=ids.includes(g.id)?g.id:topicOf(g.id)?.track||aiDirection();
  const route=routes[d].name,scene=window.SceneRun?.scenarios[d],project=projects[d].title;
  const editing=['studio/'+d,'在线编程 · '+project,'code'];
  const replay=['replay/'+d,'场景联调 · '+project,'flask'];
  const lab=['lab/'+d,routes[d].lab,'flask'];
  const more=[['projects','选择其他项目','cube']];
  const ctx={id:d,n:unit('project',d),view:'project'};
  if(g.kind==='factoryStart')return {
   title:'从一次采样看懂工厂里的程序',
   body:'先做「电机告警」入门挑战。把温度看成输入，判断什么时候需要发出通知。再打开 PLC 仿真，看程序怎样读取按钮、更新状态并输出电机运行指令。',
   hint:'会写一点 Python 就可以开始。试着把每一拍的输入、上次状态和输出写成表，再到工业软件项目补全一次状态更新。全程可以使用浏览器中的教学样本。',
   links:[['start/industrial','入门挑战 · 电机告警','play'],['plc','PLC 仿真','flask'],['studio/industrial','用 Python 更新告警','code']],ctx:{id:'industrial',n:2,view:'start'}
  };
  if(g.kind==='motor')return {
   title:'用按钮控制虚拟电机',
   body:'PLC 的输入是启动、停止按钮的状态，输出是给虚拟电机的运行指令。程序每拍读输入、更新内部运行位，再输出。自保持让松开启动键后仍能沿用上拍的运行状态。',
   hint:'在 PLC 页的「按钮自保持」依次点启动、松开、停止，观察运行位。判断规则是“没有停止请求，并且本拍启动或上一拍已运行”。再试同时按下，核对停止是否优先。这是布尔仿真，不能用作实机安全控制。',
   links:[['plc','打开 PLC · 按钮自保持','flask'],['guide/plc-hold','自保持逐拍推演'],['guide/plc-interlock','区分自锁与互锁']],ctx:{id:'industrial',n:1,view:'guide',guide:'plc-hold'}
  };
  if(g.kind==='production')return {
   title:'用 MES 跟踪生产工单',
   body:'制造执行系统（MES）用工单组织生产，跟踪计划数量、完成数量和批次检验。在「生产工单 · 选练」比较快照 A、B，观察 WO-101 从完成 6 / 10 件变为 10 / 10 件。完成数量和检验是否合格要分开判断。',
   hint:'在本例 works 表中，id 是工单号，target 是计划件数，completed 是已完成件数。未完工的筛选条件是 WHERE completed < target。用计划件数减去已完成件数核对余量，比较切换快照后还有哪些工单未完成。',
   links:[['workshop/mes','生产工单 · 选练','flask'],['study/mes/0','认识批次与检验表']],ctx:{id:'mes',n:0,view:'lab',workOrder:true}
  };
  if(g.kind==='heatControl'){
   const tuning=g.n===2;
   return {
    title:tuning?'用一组对照检查超调':'调节恒温箱的目标温度',
    body:tuning?'先锁定基准，保持目标与比例增益 Kp 不变，适当减小积分增益 Ki，观察峰值和稳定时间。若功率长时间触顶，检查积分是否还在增长。超调也可能与热惯性有关。':'打开温控实验，调整目标温度（55～85 °C）。控制器用目标与测量温度之差调节加热功率，靠反馈维持温度。先只改目标，观察温度曲线如何跟随。',
    hint:'本站用 PI 控制，只有比例和积分项。可用「锁定基准」对照改动前后曲线。一次只改一个参数，记录超调和稳态误差。自由试验后把目标恢复到 70 °C 再验收。仿真参数不能直接用于真实设备。',
    links:[['workshop/pi','恒温箱 PI 调参','flask'],['study/pi/'+g.n,'查看温控原理'],['guide/heat-lag','热惯性与超调']],ctx:{id:'pi',n:g.n,view:'lab'}
   }
  }
  if(g.kind==='analog')return {
   title:'用模数转换器把电压读成整数',
   body:'单片机通过 ADC 在采样时刻读取输入电压，再按参考电压和位数量化为整数码。以理想的 0 到 3.3 V、10 位转换为例，量程分成 1024 格，对应 0 到 1023。1.65 V 在本课约定下对应原始码 512。',
   hint:'到采样示波器选一个时间点，比较输入电压、原始码和量化值。只改位数再看一次。仿真量程不能证明真实引脚的允许输入范围。',
   links:[['study/adc/0','从电压到原始码'],['workshop/adc','打开采样示波器','flask']],ctx:{id:'adc',n:0,view:'lesson'}
  };
  if(g.kind==='joints')return {
   title:'转动关节，观察末端位置',
   body:'在机械臂仿真里拖动肘部或夹爪，也可以用下方的肩角、肘角控件。右侧读数给出末端 X、Y 坐标和距目标的误差，单位是毫米。',
   hint:'先只调肩角，观察整条手臂绕基座转动。再固定肩角、只调相对肘角，观察第二根杆绕肘部转动。记录两个姿态就能回放路径。',
   links:[['lab/robot','拖动机械臂','flask'],['lesson/robot/2','从关节角算坐标']],ctx:{id:'robot',n:2,view:'lab'}
  };
  if(g.kind==='reach')return {
   title:'目标不可达，先检查距离和限位',
   body:'以逆解实验的 120 mm 和 90 mm 两杆为例。按基座坐标算 r = √(x² + y²)。大于 210 mm 才算太远，小于 30 mm 是太近。即使几何可达，仍要检查关节限位。',
   hint:'在「目标坐标」核对单位和原点，输入 X、Y 后点「求解」。肘角限在 ±150°，所以实际可达内圈约为 61.59 mm。对照「几何无解」和「肘角越限」，再试「装配点」。',
   links:[['workshop/ik','核对距离与限位','flask'],['guide/arm-inner','为什么太近也够不到'],['study/ik/1','区分无解与越限']],ctx:{id:'ik',n:1,view:'lab'}
  };
  if(g.kind==='publish'){
   let body='用 MQTT 模拟传感器上报。发布端把温度值放进消息体，附上主题交给消息代理（Broker）。代理把消息转发给订阅规则匹配的接收端。这里用本机样例，不连接真实设备。';
   let hint='在消息实验中把订阅过滤器设为 factory/line1/+/temp，再到「逐层检查一条主题」输入 factory/line1/motor1/temp。只把 line1 改成 line2，看接收状态如何变化。';
   if(g.n===2){
    body='订阅过滤器和发布主题从左往右逐层比较，区分大小写。+ 只匹配一层，# 必须独占末层，可以匹配余下的零层或多层。';
    hint='在「逐层检查一条主题」填入过滤器和发布主题，对照第一个不匹配的层级。';
    // MQTT strings are case-sensitive. Use the original levels, never the
    // lower-cased search key. Decline to evaluate a partial or mixed path.
    const paths=raw.match(/[\w$#+-]+(?:\/[\w$#+-]*)+/g)||[];
    const filter=paths.find(x=>/[+#]/.test(x)),topic=paths.find(x=>!/[+#]/.test(x));
    if(paths.length===2&&filter&&topic&&typeof traceTopic==='function'&&
      mqttValid(filter)&&mqttTopicValid(topic)&&!/[.:\u3400-\u9fff]\/|\/[.:\u3400-\u9fff]/.test(raw)){
     const ok=mqttMatch(filter,topic);
     hint='这组主题'+(ok?'匹配。':'不匹配。')+traceTopic(filter,topic).at(-1)+
      ' 在「逐层检查一条主题」中添加或去掉一层，再验证你的预测。'
    }
   }
   return {title:g.n===2?'逐层核对 MQTT 订阅':'模拟一次 MQTT 发布和接收',body,hint,
    links:[['lab/iot','打开消息实验','flask'],['lesson/iot/'+g.n,'查看主题与订阅']],ctx:{id:'iot',n:g.n,view:'lab'}}
  }
  if(g.kind==='exception')return {
   title:'Modbus 异常码 02 · 非法数据地址',
   body:'从站返回 02 表示请求的数据地址不被允许。先区分报文里的异常码和请求的功能码，再按设备点表检查所选功能码对应的寄存器区。',
   hint:'核对起始地址是否已换算成从零开始的协议偏移，再查“起始偏移 + 数量 − 1”。起点有效，整段也可能越界或穿过未定义地址。可在教学解码台用单个寄存器对照。',
   links:[['study/modbus/0','查看点表与异常码'],['workshop/modbus','打开解码台','flask']],ctx:{id:'modbus',n:0,view:'lesson'}
  };
  if(g.kind==='codeCoach')return {
   title:'让 AI 帮你拆解一段调光程序',
   body:'在 AI 工坊「和大模型一起学」选「只出测试输入」，范围选嵌入式。可这样提问，“step(last, request) 把亮度限制在 0～100%，每一步最多变化 20 个百分点。只给常规、到界、刚越界三种输入和单位。预期由我先写。”',
   hint:'回到嵌入式项目，先写出“限制目标，再限制单步变化”的伪代码，再补全函数并运行测试。工坊不会自动调用外部模型。使用其他工具时只带虚构样例。',
   links:[['ai','打开 AI 工坊','spark'],['studio/embedded','动手写调光函数','code'],['studio/embedded/bench','自行验证边界']],ctx:{id:'embedded',n:2,view:'project'}
  };
  if(g.kind==='diagnosis')return {
   title:'电机振动变大，先核对比较条件',
   body:'仅凭振动上升不能判定轴承故障。先用已获授权的离线样本，核对单位、传感器安装记录、采样率，再按相同转速和负载分组。比较振动有效值、温度和电流，结合检修标签检查异常是否重复出现。',
   hint:'在故障分类实验中看相近样本如何投票，再按设备或采集批次留出独立验证集，检查误报和漏报。分类结果只提供排查线索。现场异常请交由合格人员处理。',
   links:[['workshop/aiml','故障分类实验','flask'],['study/aiml/0','从特征到近邻'],['study/aiml/1','验证数据怎样分组']],ctx:{id:'aiml',n:0,view:'lab'}
  };
  if(g.kind==='requirements')return {
   title:'从需求说明书模板开始',
   body:'在「工程文档」打开'+route+'，点「用样例补空白」。先写项目范围、输入输出与单位、行为规则、异常情况，再给每条可验证的需求编号。',
   hint:(d==='industrial'?'例如 R01，某通道初始正常，每秒采样一次，连续两次均不低于 80 °C，在第二次采样时报警。用 T01 记录输入、预期触发时刻，再补一次缺测的情况。':'先挑一条边界规则写成 R01，给出明确输入和可观察的输出，再关联测试 T01。')+'实测结果留待验证后填写，最后导出 Markdown。',
   links:[['docs/'+d,'打开工程文档'],['guide/docs-acceptance','怎样写验收条件'],['guide/docs-trace-matrix','需求和测试如何关联']],ctx:{id:d,n:3,view:'docs'}
  };
  if(g.kind==='firstLab')return {
   title:g.intro?'第一次来，先做入门挑战':'没有开发板也能上第一课',
   body:'先打开入门挑战「台灯突亮」。只用浏览器读初始亮度和目标亮度，预测第一次更新会变化多少，再动手调步长。无需购买或连接硬件。',
   hint:'接着读嵌入式第一课，看看程序如何描述灯的开关状态。虚拟实验中还可以调占空比，观察波形。',
   links:[['start/embedded','入门挑战 · 台灯突亮','play'],['lesson/embedded/0','嵌入式第一课'],['lab/embedded','PWM 虚拟实验','flask']],
   ctx:{id:'embedded',n:unit('start','embedded'),view:'start'}
  };
  if(g.kind==='line')return {
   title:'从 PLC 分拣到产线项目',
   body:'先进入传送带分拣工位，展开「第一次使用 PLC？」。点击「单步扫描」，跟踪一件带橙标的货物，比较读标时刻和分流时刻。',
   hint:'再到冷却泵产线联调，追踪一条数据从采集到告警的过程。想写自己的程序，可选工业软件的温度告警项目。三个练习各用独立样本。',
   links:[['plc','练习 PLC 扫描','flask'],['case','冷却泵产线联调','play'],['project/industrial','工业软件编程项目']],ctx:{field:'plc'}
  };
  if(g.kind==='sensor')return {
   title:'在采样示波器上读电压',
   body:'在「振动采样」中选一个采样率，拖动图下方的游标，逐点对照输入电压、原始码和量化值。数据来自教学仿真，无需单片机。',
   hint:'点击「锁定对照」，只改分辨率，观察相同电压对应的数字码怎样变化。',
   links:[['workshop/adc','打开采样示波器','flask'],['study/adc/0','从电压到数字码']],ctx:{id:'adc',n:0,view:'lab'}
  };
  if(g.kind==='arbitration')return {
   title:'逐位观察 CAN 仲裁',
   body:'在车载日志回放台选「标识符仲裁」，点击「观察下一位」，看 A、B 与总线三行最早在哪一列出现差异。',
   hint:'这里模拟同一条 CAN 总线上的两个节点同时发标准数据帧。两辆独立汽车通常各有车内总线，不能直接套用这个场景。',
   links:[['workshop/can','打开车载日志回放台','flask'],['study/can/0','读懂优先级']],ctx:{id:'can',n:0,view:'lab'}
  };
  if(g.kind==='target')return {
   title:'给机械臂换一个目标点',
   body:'在逆运动学实验里直接点击图上的位置即可选点，无需拖拽。也可以把目标 X、Y 填成整数毫米，再点「求解」。',
   hint:'先点「装配点」，比较正、负肘角下的姿态和误差。再选一个更远的点，观察解的数量与关节限位。',
   links:[['workshop/ik','打开选点实验','flask'],['study/ik/0','从位置反求关节角'],['lab/robot','调关节角看末端','flask']],ctx:{id:'ik',n:0,view:'lab'}
  };
  if(g.kind==='mistakes')return {
   title:'错题与待复习',
   body:'打开专项练习的「错题与待复习」，核对题目范围，点击「开始练习」。这里列出当前答错、或看过解析仍待独立重做的题，没有按日期保存每次错答的列表。',
   hint:tutorReview().length?'本机当前有 '+tutorReview().length+' 道题待复习。先不看解析重做，仍卡住时从题目卡片回到原课。':'本机当前没有待复习题。可以改选「全部练习」，或到换题复测用新数据再做一遍。',
   links:[['practice/mistakes','打开错题本','aim'],['practice','全部练习'],['transfer','换题复测']],ctx:{field:'practice'}
  };
  if(g.kind==='backup'&&g.report)return {
   title:'导出学习报告',
   body:'打开「我的学习」，在「学习记录」旁点击「导出 Markdown 报告」，从浏览器下载列表打开 .md 文件。',
   hint:'报告汇总本机完成的课程、待复习题和上机任务进度。若要换设备接着学，请另用「导出 JSON 备份」保存可恢复的记录。',
   links:[['me','我的学习 · 导出报告','note']]
  };
  if(g.kind==='backup')return {
   title:'换设备继续学习',
   body:'进度、代码和笔记保存在当前浏览器。离开前，在「我的学习」点「导出 JSON 备份」，把文件妥善带到另一台设备。学习报告不能用来恢复。',
   hint:'在新设备先备份已有记录，再点「导入备份」，选择原来的 JSON，核对后点「确认恢复」。恢复会替换当前记录。离开机房前记得再次备份新进度。',
   links:[['me','我的学习 · JSON 备份与恢复','save']],ctx:{field:'me'}
  };
  if(g.kind==='exportDocs')return {
   title:'导出可编辑的工程文档',
   body:'在工程文档里选方向，填写需求、接口、测试输入与预期，再记录自己的实测和差异。点击「导出 Markdown」下载 .md 文件，用文本编辑器继续修改。',
   hint:'「用样例补空白」只供参考。请按老师的实验报告要求补齐环境、步骤、证据和结论，区分仿真与实测，提交前删除敏感信息。',
   links:[['docs/'+d,'工程文档 · '+route,'note'],['guide/experiment-notes','核对报告内容'],editing],ctx:{...ctx,view:'docs'}
  };
  if(g.kind==='query')return {
   title:'在车间 SQL 查询台动手查表',
   body:'先切换样本 A、B 看原始表，再在查询框改写起步 SQL，点「执行并验收」。查询结果会显示列名和数据行。',
   hint:'这里只运行针对本地 SQLite 样本、以 SELECT 或 WITH 开头的一条查询。可以切换样本核对同一条 SQL，不连接外部数据库。',
   links:[['workshop/mes','打开 SQL 查询台','flask'],['study/mes/0','先读一条查询']],ctx:{id:'mes',n:0,view:'lab',workOrder:true}
  };
  if(g.kind==='critique')return {
   title:'先自己验证，再请模型挑错',
   body:'在 AI 工坊选择「审查实验」或「定位失败」，选好课程，在「我的问题或初步结论」写下自己的做法、预期和观察结果。点击「生成可编辑的提问」。',
   hint:'先检查并脱敏，按需复制给获准使用的模型。本站不会自动发送或云端评分。让模型只指出一处疑点，再回到实验或项目，用新输入复测它的建议。',
   links:[['ai','打开 AI 工坊','spark'],['workshop/aicoach','练习验证模型建议','flask'],editing],ctx:{id:'aicoach',n:1,view:'lab'}
  };
  if(g.kind==='classifier')return {
   title:'训练模型并核对错例',
   body:'在设备故障诊断实验先完成「识别泄漏」的比较和判断，再进入「训练与调参」。先点「训练并验证」记录基准，再单独改一个特征或近邻数 k，重新训练。',
   hint:'比较按批四折验证的漏检和误报次数。点混淆矩阵的相应格子看错例。盲测提交后参数会锁定，调参时先只用验证结果。',
   links:[['workshop/aiml','打开机器学习实验','flask'],['study/aiml/0','理解近邻分类'],['study/aiml/2','读懂两种错误']],ctx:{id:'aiml',n:0,view:'lab'}
  };
  if(g.kind==='systems')return {
   title:'PLC 与 MES 各管哪一步',
   body:'PLC 直接读入现场信号，按扫描周期更新逻辑、输出控制指令。MES 按生产批次保留物料、产线和检验记录，支持报表和追溯。',
   hint:'先在传送带仿真里跟踪一件货物，再到 MES 查询台追踪一批原料。这两个实验各用自己的样本，没有接入同一条真实产线。',
   links:[['plc','单步扫描 PLC','flask'],['workshop/mes','查询 MES 批次','flask']]
  };
  if(g.kind==='paths'&&g.help)return {
   title:'平台使用指南 · 上机任务单',
   body:'打开「上机任务单」，在顶部选择一个学习方向。刚开始时点「从第一课开始」，也可以先体验入门挑战。以后点「继续任务」回到下一项。',
   hint:'每个方向有九项任务。完成随堂题或实验验收后，回到任务单查看勾选状态。在「我的学习」可以找到进度、错题和备份。',
   links:[['plan','上机任务单','route'],['paths','选择学习路线'],['me','我的学习']]
  };
  if(g.kind==='paths')return {title:'学习路线',body:'先选一条方向，做入门预测，再读配套课。接着在实验中只改一个参数，练习通过后审查代码、完成项目。',hint:'第一次可以从工业软件开始，观察同一温度为什么可能对应两种告警状态。',links:[['paths','选择学习路线'],['start/industrial','试做入门挑战'],['plan','上机任务单']]};
  if(g.kind==='report')return {title:g.readme?'README 与项目复现':'实验报告怎么写',
   body:g.readme?'写清项目用途、版本、依赖和运行环境，给出启动命令、最小样本、预期输出，以及失败后怎样排查。':'按实验目的、环境与版本、参数和单位、操作步骤、预期、实测、差异分析和结论整理。仿真与硬件测试要分别标注。',
   hint:g.readme?'从一份空目录开始，按 README 复跑一遍。记录缺少的文件和步骤，未验证的结果要明确标注。':'保留一组对照，只改变一个参数。把输入、预测和实际输出写到同一行，再解释不一致之处。使用 AI 时记录用途、采纳与否和验证依据。课程报告格式以老师要求为准。',
   links:[['docs/'+d,'工程文档 · '+route,'note'],['portfolio/'+d,'整理验证过程','note'],['project/'+d,'核对项目要求']],ctx:{...ctx,view:'docs'}};
  if(g.kind==='controls'||g.kind==='resume'){
   const past=[state.last,...(state.history||[])].find(path=>/^(lab|workshop)\/\w+$/.test(path));
   const recent=past?.split('/')[1];
   const resume=g.kind==='resume';
   const id=g.id||(resume?recent:undefined)||(resume?d:'embedded');
   const topic=topicOf(id),target=(topic?'workshop/':'lab/')+id;
   const current=topic?state.topicDraft?.[id]:state.drafts?.[id];
   const title=topic?topic.labTitle:routes[id].lab;
   const next=unit('lab',id);
   return {title:resume?'继续实验':'在哪里调实验参数',
    body:resume?(current?'本机有《'+title+'》的草稿。':'本机没有找到这个实验的草稿。')+'打开原实验核对上次的设置。也能从“我的学习”查看记录。':'在“虚拟实验室”选择实验。用滑块、输入框或选项改一个参数，先观察波形、事件或匹配结果，再核对任务目标。',
    hint:topic?tutorLessons[id][next][3]:'以《'+title+'》为例。'+labs[id][1]+'按任务要求点击“验证结果”。',
    links:[[target,title,'flask'],['labs','虚拟实验室','flask'],['me','我的学习']],ctx:{id,n:next,view:'lab'}};
  }
  if(g.kind==='credit')return {title:'场景通过与项目验收',
   body:'场景联调只检验这一次输入，不计入项目验收。即使当前场景逐行一致，也可能遗漏其他边界。',
   hint:'回到在线编程，使用同一版代码点击“运行测试”，按项目的完整测试结果判断是否通过。',
   links:[editing,replay,['project/'+d,'查看验收要求']],ctx:{...ctx,view:'replay'}};
  if(g.kind==='projectScene')return {title:'从项目进入场景联调 · '+route,
   body:'在项目页点“场景联调”。这里会使用同方向在线编辑器中的代码草稿，未编辑时使用起步代码。项目自测的参数不会自动填入场景，请在“准备场景”中按输入格式填写。',
   hint:(scene?.form||'先核对所需输入。')+' 核对源码和输入，再点“运行我的代码”。“带入实验数据”只读取配套实验中的部分设置。',
   links:[replay,editing,['project/'+d,'查看项目要求']],ctx:{...ctx,view:'replay'}};
  if(g.kind==='bridge')return {title:'从实验到场景联调 · '+route,
   body:'场景只带入一部分实验参数。'+(scene?.fromLab||'以所选项目的输入说明为准。'),
   hint:'先在实验中调整参数，打开同方向的场景联调，点击“带入实验数据”。若入口显示“去实验采样”，先回到实验。确认输入、预测输出，再点“运行我的代码”。',
   links:[replay,lab,editing],ctx:{...ctx,view:'replay'}};
  const save=g.kind==='save';
  return {title:save?'下载当前 Python 代码':'在浏览器里运行 Python',
   body:save?'在项目的“在线编程”页点击“下载当前代码”，保存 .py 文件。先核对编辑器里的版本，草稿保存在本机浏览器。':'在“项目工坊”选一个项目，点击“在线编程”。可以在项目编辑器里写 Python，并在浏览器内运行。首次运行会加载站内解释器，无需另装 Python。平板和手机能否运行取决于浏览器支持和可用内存。',
   hint:'以《'+project+'》为例。'+(save?'下载保留当前编辑内容。提交前核对文件、输入和测试结果，导出文件不会自动通过验收。':'按接口要求补全函数，点击“运行测试”，查看程序输出。从第一个失败的输入开始排查。'),
   links:[editing,...more,['project/'+d,'查看任务要求']],ctx};
 }
 const locate=(q,concepts=[])=>{
  if(/换题复测|复测题库|到期.{0,4}复测|最近.{0,4}复测|怎么复测|复测入口/.test(q))return 'transfer';
  if(/进度|学习记录|备份/.test(q)&&/换(?:电脑|机器|设备)|迁移|带走|同步|恢复|备份|导出/.test(q))return 'me';
  if(/错题|(?:做|答|选)错.{0,3}题/.test(q)&&/入口|在哪|从哪|再刷|重做|再练/.test(q))return 'practice';
  if(concepts.some(key=>key.startsWith('industrial/'))&&!/分拣|移位|货物|串口|csv/.test(q))return '';
  if(/\bplc\b|可编程(?:逻辑)?控制器|分拣|传送带|输送带/i.test(q))return 'plc';
  if(/温度(?:数据)?采集|串口|导入.{0,4}csv|csv.{0,5}(?:导入|采集|温度)/i.test(q))return 'capture';
  if(/冷却泵|产线联调|综合联调/.test(q))return 'case';
  return ''
 };
 function challenge(id){
  const api=window.FirstLab,c=api.cases[id],d=api.clean(id,state.warmups?.[id]);
  const stage=['预测结果','调整'+c.param,'换一组数据','独立复盘'][d.stage];
  const hint=[c.hint,c.tip,c.retry,'设计一组会让原建议失效的新输入，比较修改前后的现象。'][d.stage];
  const demo={
   embedded:['换一盏灯，从 24% 调到 32%，差值为 8 个百分点。步长还要和更新次数一起看。','若距离目标只差 3 个百分点，即使本帧允许移动 8 个百分点，也只需走完剩下的距离。'],
   industrial:['另设触发线 50 °C、恢复线 45 °C。已经报警时降到 48 °C，设备维持原状态。','把同一个 48 °C 放在升温和降温两段。若它在两条线之间，就需要先查上一个状态。'],
   robot:tutorLessons.robot[2].slice(1,3),
   iot:tutorLessons.iot[2].slice(1,3)
  }[id];
  return {title:'入门挑战 · '+c.short+' · '+stage,path:'start/'+id,body:c.concept,hint,demo,task:c.name}
 }
 function get(view,id,n,q='',workOrder=false){
  const t=topicOf(id);
  if(view==='start'&&window.FirstLab?.cases[id])return challenge(id);
  if(view==='portfolio'&&!t)return {title:'我的作品 · '+routes[id].name,path:'portfolio/'+id,body:'打开“我的作品”，选择方向报告或编程项目。先写清问题和约束，再描述你做出的判断。',hint:'保留一组能复现问题的输入，对比修改前后的输出。导出前核对预览和附件，标明仿真、实测及待验证的部分。',demo:projectExamples[id]};
  if(view==='replay'&&!t&&window.SceneRun?.scenarios[id]){
   const scene=window.SceneRun.scenarios[id];
   return {title:'场景联调 · '+scene.title,path:'replay/'+id,body:scene.task,task:scene.form,hint:scene.predict,demo:projectExamples[id]}
  }
  if(view==='review'&&!t&&typeof reviews!=='undefined'){
   const r=reviews[id];
   return {title:'代码审查 · '+r.title,path:'project/'+id+'/review',body:r.spec,hint:r.hint,
    demo:['拿一组通常能通过的输入，再只改一个条件。记录两次的手算结果，比较同一段候选代码能否同时满足。','先从规格中圈出一个边界，再分别测试刚好达到边界和刚刚越过边界的情况。保留一个能复现问题的反例。']}
  }
  if(view==='project'&&!t){
   const p=projectsByTrack[id];
   if(id==='iot'&&/\$sys|系统主题|\$开头/i.test(q))return {title:'编程项目 · '+projects[id].title,path:'project/'+id,
    body:'本项目单独隔离以 $ 开头的主题。若过滤器第一层是 + 或 #，它就不能收到这样的消息。需要访问系统主题时，要明确写出对应前缀。',
    hint:'固定同一条系统消息，分别用首层通配和首层明确写出 $SYS 的两条规则做对照。',
    demo:['假设状态主题为 $SYS/health。把它和 shop/health 同时发给 +/health，检查首字符带来的差别。','用 $SYS/# 订阅，再把发布主题从 $SYS/status 改成 $sys/status。注意层级与大小写。']};
   return {title:'编程项目 · '+projects[id].title,path:'project/'+id,body:p[0],hint:p[1],task:p[2],demo:projectExamples[id]}
  }
  if(view==='contrast'&&!t)return {title:'实验与项目 · '+routes[id].name,path:'project/'+id,body:contrasts[id],hint:'取一组相同的输入，按两个任务的约定分别预测结果。',demo:projectExamples[id]};
  if(view==='ticket'&&!t){
   const ticket=ticketData[id];
   return {title:'工单 '+ticket.code+' · '+ticket.title,path:'ticket/'+id,body:ticket.issue,hint:ticket.clue,task:ticket.task}
  }
  if(view==='fix'&&t){
   const fix=repairCase(id);
   return {title:'Python 纠错 · '+fix.title,path:'fix/'+id,body:fix.task,hint:fix.hint}
  }
  if(view==='lab'&&!t)return {title:'仿真实验 · '+routes[id].lab,path:'lab/'+id,body:labs[id][0],hint:labs[id][1],demo:tutorLessons[id][2].slice(1,3)};
  if(view==='lab'&&t){
   const current=location.hash==='#workshop/'+id,d=current?state.topicDraft[id]:null;
   if(id==='mes'&&window.topicMES.workTask&&(workOrder||current&&$('#mesQuery',app)?.dataset?.workOrder==='true')){
    const [task,body,,hint]=window.topicMES.workTask;
    return {title:'生产工单 · 选练',path:'workshop/mes',task,body,hint,workOrder:true,demo:[
     '换一张虚构工单，计划做 15 件，已经做了 12 件。把它写成 target 与 completed 两列，想一想这行该不该出现在未完工清单上，还差多少件？',
     '两张工单都计划做 8 件，一张刚好做完 8 件，另一张已做 9 件。试着判断两条记录的去留，再检查你的条件是否把超额完成也算成未完工。'
    ]}
   }
   const excerpt=id==='mes'?window.topicMES.tasks[n]?.[0]:
    id==='aicoach'?window.AIReview.scenario[n===2?1:0]?.name:
    id==='aiml'?['近邻投票','划分对照','阈值与误判'][n]:
    id==='modbus'&&d?.tab===3?'自由解码':'';
   const card=tutorLessons[id][n];
   const underReview=current&&state.topicPass[id]&&t.currentPass?.(d)===false;
   return {title:'专题实验 · '+t.labTitle,path:'workshop/'+id,task:underReview?'历史已通过，当前设置仍需验收。':excerpt,
    body:card[0],hint:card[3]}
  }
  if(view==='transfer'&&window.Transfer?.keys().includes(id+'/'+n)){
   const key=id+'/'+n,api=window.Transfer;
   const d=api.clean(key,state.reviewSchedule?.[key]);
   const ref={title:'换题复测 · '+moduleLessons(id)[n].title,path:'transfer/'+key};
   if(d.hint){
    const card=api.task(key,d.number),unit=card.unit?'核对单位后再填写，本题要求的单位是 '+card.unit+'。':'对照题目要求，核对结果的格式和顺序。';
    return {...ref,body:tutorLessons[id][n][0],hint:card.hint+' '+unit,task:'本题已使用提示。完成后可换一组数据独立复测。'}
   }
   return {...ref,body:'先写出已知量和要求的单位。用自己的中间步骤检查量纲，再回到题目独立作答。',hint:'回到复测题，先尝试列式。需要本题的具体提示时，点击题内的“给我思路”。'}
  }
 }
 return {get,field,locate,related,examplesFor,fieldGuide,pathway,workflow,guidance,limits,sources,sourceFor,named,unit,workshopUnit,projectsByTrack,projectExamples,boundary}
})();

function tutorAsk(text='',direct=''){
 const home=tutorContext(),site=location.hash.slice(1).split('/')[0];
 let current=home,prompt='';
 const samples=home?['这节课讲什么','举个例子','只给思路提示','考考我']:['PWM 占空比怎么算','CAN 怎么判断过期','精确率和召回率','帮我安排学习计划'];
 dialog('工栈助教','<div class="local-explain"><span>本机检索</span>只查站内课程和本机进度。请勿粘贴密钥或生产日志。<button class="link" id="restartTutor" type="button" hidden>重新提问</button></div>'+
 '<div id="tutorThread" role="log" aria-label="本次问答" aria-live="polite" aria-relevant="additions" tabindex="0"></div>'+
 '<form id="askTutor"><label class="sr-ai" for="tutorText">向工栈助教提问</label><textarea id="tutorText" autocomplete="off" autocorrect="off" spellcheck="false" rows="2" maxlength="450" placeholder="例如，为什么要按批次划分训练集？" autofocus></textarea>'+
 '<div class="actions"><button class="btn primary sm" type="submit">'+icon('spark',16)+'提问</button><button class="link" type="button" id="tutorModel">准备大模型提问</button></div></form>'+
 '<div class="presets tutor-samples">'+samples.map(q=>'<button type="button" data-ask="'+q+'">'+q+'</button>').join('')+'</div>'+
 '<details class="why-tutor"><summary>助教能做什么？</summary><p>用关键词、工程别名和讲义内容匹配课程，按问题类型显示预写讲解、例子或提示。匹配可能有误，点课程名可以核对原文。追问只在本次窗口有效。答题会更新本机进度。</p><p>“准备大模型提问”会结束本次对话，打开可编辑的预览。本站不会自动把问题或学习记录发送给外部模型。</p></details>','tutor-modal');
 const thread=$('#tutorThread'),input=$('#tutorText'),restart=$('#restartTutor'),presets=$('.tutor-samples',modal);
 const esc=escapeText,exampleQuestion=input.placeholder;
 const paragraph=s=>'<p>'+esc(s)+'</p>';
 const block=(title,s)=>'<div class="tutor-quote"><b>'+esc(title)+'</b>'+paragraph(s)+'</div>';
 const origin=(path,title,glyph='book')=>'<a class="tutor-origin" href="#'+esc(path)+'">'+icon(glyph,16)+esc(title)+'</a>';
 const jump=(path,label,glyph='book')=>'<a class="link" href="#'+esc(path)+'">'+icon(glyph,15)+esc(label)+'</a>';
 const links=items=>'<div class="tutor-links">'+items.filter(Boolean).join('')+'</div>';
 const steps=(choices,mode)=>'<div class="tutor-picks">'+choices.map(e=>'<button type="button" data-unit="'+esc(e.id+'/'+e.n)+'" data-mode="'+mode+'"><b>'+esc(e.c.title)+'</b><small>'+esc(moduleName(e.id))+'</small></button>').join('')+'</div>';
 const followups=items=>'<div class="presets followup">'+items.map(([action,label])=>'<button type="button" data-next="'+action+'">'+label+'</button>').join('')+'</div>';
 function quizKey(id,n,q,prev,mode){
  const pair=id+'/'+n,active=state.session?.batch[state.session.index];
  if(/进阶/.test(q))return pair+'/1';
  if(/基础|随堂/.test(q))return pair+'/0';
  if(prev?.key?.startsWith(pair+'/')){
   if(mode==='quiz'&&/下一|再来|另一|换一/.test(q))return pair+'/'+(prev.key.endsWith('0')?1:0);
   return prev.key
  }
  if(active?.startsWith(pair+'/'))return active;
  const review=tutorReview().find(k=>k.startsWith(pair+'/'));
  return review||pair+'/'+(state.done[pair]&&!state.advanced[pair]?1:0)
 }
 function documentHelp(d,q,example=-1){
  const [,check,signature]=tutorActivities.projectsByTrack[d];
  let explanation='把需求写成可以判定通过或失败的句子。写明前置状态、输入与单位、预期行为和边界，再用编号把需求、接口和测试用例连起来。';
  if(/readme/i.test(q))explanation='README 先写项目解决什么问题，再写运行环境、启动命令、样例输入和验证方法。注明哪些场景只做过仿真，哪些还没有测试。';
  else if(/用例|报告|验收/.test(q))explanation='先固定输入和前置条件，独立推导预期，再实际运行。报告里分列预期、实测、结论和复现步骤。未运行的项目保留为待执行。';
  else if(/追溯/.test(q))explanation='从一条需求开始，用 R01 标识需求、I01 标识实现接口、T01 标识对应测试。检查每条需求是否都有测试，再从失败用例反查原始约束。';
  if(/导出/.test(q))explanation='在工程文档工作台中核对版本和验证记录，再导出 Markdown。README 草稿可以从页面顶部单独下载。';
  const exampleText=example<0?check:tutorActivities.projectExamples[d][example];
  return origin('docs/'+d,'工程文档 · '+routes[d].name,'note')+paragraph(explanation)+
   block('以《'+projects[d].title+'》为例',signature+' '+exampleText)+
   links([jump('docs/'+d,'打开文档模板','note'),jump('project/'+d,'核对项目要求','cube')])
 }
 function updateLesson(key,correct){
  // questionView has already updated the shared record. Rebuild the visible
  // practice question so that its next button and first-attempt count agree.
  if(home?.view==='practice'&&key===home.key&&state.session?.batch[state.session.index]===key&&$('#drillQuestion',app)){
   practice('resume');return
  }
  if(!home||!key.startsWith(home.id+'/'+home.n+'/')||!$('#outline',app))return;
  const {id,n}=home;
  if(correct){
   const lessons=moduleLessons(id),total=lessons.length;
   if(key.endsWith('/0')&&state.last===readPath(id,n)){
    const t=topicOf(id),next=lessons.findIndex((_,i)=>i>n&&!state.done[id+'/'+i]);
    if(t)state.last=topicNext(t);
    else{
     const stage=nextStage(id);
     state.last=next>=0?readPath(id,next):stage.done?'path/'+id:stage.loc+(stage.loc==='project/'+id?'/review':'')
    }
   }
   $('#outline').innerHTML=lessonList(id,n);
   $('#learnCount').textContent=progress(id)+'/'+total;
   $('#learnProgress').innerHTML=progressBar(progress(id),total)
  }
  const mark=$(key.endsWith('/1')?'#advancedQuiz .passmark':'#basicQuiz .passmark',app);
  if(mark)mark.innerHTML=correct?label('已通过'):'待复习';
  if(key.endsWith('/1')&&$('#extraMark',app))$('#extraMark',app).textContent=correct?'已通过':'待复习'
 }
 // Keep the student's units and identifiers separate from the guide's
 // stock self-check. The optional calculation stays in GuideLab's disclosure.
 function appliedGuide(slug,value){
  const q=value.normalize('NFKC');
  if(slug==='pwm-average'&&/\d\s*[km]?hz/i.test(q)&&/\d\s*%/.test(q)&&/高电平|脉宽|持续时间|多久|多长/.test(q)){
   return {title:'从频率和占空比求高电平时长',
    body:'先把频率 f 换算成 Hz，用 T = 1 / f 得到周期（秒）。若占空比 D 表示高电平所占比例，先把百分数化成小数，再算高电平时长 T × D。',
    tryIt:'把结果换成毫秒或微秒。检查高、低电平时长相加是否正好等于一个周期。',
    question:'如果频率翻倍，占空比不变，高电平时间如何变化？'}
  }
  if(slug==='delay-confirm'){
   const times=q.match(/(?:\d+(?:\.\d+)?|[零〇一二两三四五六七八九十百千万半]+(?:点[零一二三四五六七八九]+)?)\s*(?:毫秒|秒钟?|分钟|ms\b|s\b|min\b)/gi)||[];
   const limit=times.length===1?times[0]:'设定时长';
   const strict=/超过|大于|多于|>(?!\s*=)/.test(q)&&!/不(?:超过|大于|多于)|达到|至少|以上|≥|>=/.test(q);
   const reached=/达到|满|至少|以上|≥|>=/.test(q)&&!/超过|大于|多于|不满|未满/.test(q);
   const belt=/堵[住料塞]|卡料|卡住|传送带|输送带/.test(q);
   const state=belt?'堵料':'条件成立',clear=belt?'畅通':'条件不成立';
   const rule=strict?'你要求严格超过'+limit+'，恰好相等时还不报警。':
    reached?'达到'+limit+'就报警，恰好相等也算到时。':'先区分“达到”和“严格超过”。';
   return {
    title:'连续计时 · 达到和超过有什么区别？',
    body:'第一次采到'+state+'时记下起点。每次采到'+clear+'就撤销报警并清除起点，下次重新计时。'+rule+
     '普通接通延时定时器 TON 在持续时间达到预设 PT 时置位，包含相等。若累计时间 ET 到 PT 后不再增加，ET > PT 永远不成立。',
    tryIt:reached?'将 PT 设为'+limit+'，逐拍检查 TON 输出 Q。先预测恰好到时的输出，再在到时前插入一次中断，看起点怎样变化。':
     '要判断严格超过，可用独立的单调时钟记录起点。只在'+state+'且“当前时间戳 − 起点时间戳 > '+limit+'”的扫描周期报警。先判断恰好到时和下一拍各会怎样。',
    question:'分别检查恰好达到'+limit+'、下一次扫描仍成立、期间曾中断这几种情况。哪种需要重新计时？'
   }
  }
  if(slug!=='can-format'&&slug!=='can-dominant')return;
  const pair=q.match(/0x[\da-f]+\b/gi)||[];
  if(pair.length!==2||pair.some(id=>Number(id)>0x7ff)||/扩展|远程|混合|can\s*fd/i.test(q))return;
  const different=Number(pair[0])!==Number(pair[1]);
  const staggered=/错开|不同(?:时刻|时间)|不同时|非同时|已经开始|先后发/.test(q);
  return {
   title:'CAN 仲裁 · 谁先取得发送权？',
   body:'按同一条经典 CAN 总线上的两条标准数据帧分析。只有同时起发才直接比较双方的仲裁位。'+
    (staggered?'若起发时刻不同，后到的帧不能靠较小的 ID 抢占已在发送的帧。':
     different?'从标识符最高位向低位比较。在首次不同处，发送隐性 1 却读到显性 0 的节点退出本轮，另一帧继续发送。':'两条标识符相同，不能靠 ID 判断谁退出。')+
    '赢得仲裁只表示取得本轮发送权。若没有传输错误、正常收到 ACK 且无需重发，获胜帧会先发完。若有错误或重发，仅凭 ID 不能保证实际完成顺序。',
   tryIt:'将 '+pair.join(' 和 ')+' 分别写成 11 位二进制。从 b10 向 b0 对齐，先在纸上标出第一次不同的位，若完全相同则标明无差异。',
   question:'这两帧是否同时参与仲裁？能否仅用标识符断定整个传输成功？',
   skipMath:staggered
  }
 }
 function finish(turn){
  input.value='';presets.hidden=true;restart.hidden=false;
  thread.scrollTop=turn.offsetTop
 }
 function ask(value,forced='',base=current){
  const stop=tutorActivities.boundary(value);
  if(stop){
   current=null;prompt=null;
   const turn=document.createElement('div');
   turn.className='tutor-turn';turn.dataset.intent='boundary';
   turn.innerHTML='<div class="tutor-a"><b>'+esc(stop.title)+'</b>'+paragraph(stop.body)+block('下一步',stop.hint)+(stop.link?links([jump(...stop.link)]):'')+'</div>';
   thread.append(turn);finish(turn);return
  }
  const q=String(value||'').trim().slice(0,450);
  if(!q)return input.focus();
  input.placeholder=exampleQuestion;
  let mode=forced||localTutor.intent(q);
  const result=localTutor.find(forced&&base?'':q,base);
  const named=result.kind==='match',outside=result.kind==='outside';
  const normalized=localTutor.clean(q);
  const requested=localTutor.seeksSolution(normalized);
  const freeText=!forced&&!result.exercise&&!localTutor.unsupported(normalized);
  const openQuestion=freeText&&!requested&&!['quiz','hint'].includes(mode);
  const route=freeText&&result.field!=='case'&&(!requested||/方向|路线/.test(q))&&tutorActivities.workflow(normalized,base);
  const canExplain=openQuestion&&(!route||route.kind==='report')&&(result.kind!=='follow'||route?.kind==='report')&&['lesson','docs','case'].includes(mode)&&
   (!['practice','transfer','review','start'].includes(base?.view)||named&&base.id!==result.main.id);
  const articles=window.GuideDesk?.all?.()||[];
  // Pasting a complete article title is an explicit selection. Words like
  // “提示” or “项目” inside that title do not change its intent.
  const titleKey=s=>localTutor.clean(s).replace(/\s+|[?。.！!]+$/g,'');
  const lookup=freeText&&titleKey(normalized);
  const topicKey=openQuestion&&(!base||!['practice','review','transfer','start'].includes(base.view))&&window.GuideDesk?.focus?.(normalized);
  const selected=lookup&&(articles.find(g=>titleKey(g.title)===lookup)||topicKey&&articles.find(g=>g.slug===topicKey));
  if(selected)mode='lesson';
  const previousGuide=!selected&&base?.guide&&articles.find(g=>g.slug===base.guide);
  const continuing=previousGuide&&!route&&(result.kind==='follow'&&['intro','case','hint','lesson'].includes(mode)||
    previousGuide.question&&normalized.includes(localTutor.clean(previousGuide.question)));
  const article=selected||(continuing?previousGuide:canExplain&&tutorActivities.fieldGuide(q,base,result.main));
  const applied=continuing?base.applied:article&&openQuestion&&!selected&&appliedGuide(article.slug,q);
  const guide=applied?{...article,...applied}:article;
  const how=!guide&&route;
  const limit=canExplain&&!guide&&tutorActivities.limits.find(([re])=>re.test(normalized));
  const field=result.field||(result.kind==='follow'&&['lesson','case','hint'].includes(mode)&&base?.field);
  if(result.exercise)mode='hint';
  const shelf=base?.view==='reading'&&!base.id&&result.kind==='follow'&&tutorActivities.sources().find(s=>s.key===base.source);
  const recent=tutorReview()[0],active=state.session?.batch[state.session.index];
  let lead='',more='',footer='',key='',ctx=null,reference='';
  if(!result.main&&result.kind==='follow'&&['quiz','hint','case'].includes(mode)&&!base&&!field&&!thread.children.length){
   const last=(state.last||'').split('/');
   const [id,n]=(active||recent||(['lesson','study'].includes(last[0])?last.slice(1).join('/'):'')).split('/');
   if(id&&moduleLessons(id)?.[n]){
    result.main=localTutor.find('',{id,n:+n}).main;
    lead='<small class="tutor-why">'+(active?'沿用未完成练习':recent?'依据待复习记录':'沿用上次课程')+'</small>'
   }
  }
  if(!how&&!guide&&/(?:你|助教|工栈).{0,6}(能做什么|能干什么|怎么回答|调用大模型|接入大模型|联网吗|怎么用|是什么模型|是真.{0,2}ai)/i.test(q)){
   lead='<b>本机课程助教</b>'+paragraph('我能从本站讲义里找原理、展示预写例子、出随堂练习，也能按本机进度安排复习。我不会联网检索，也不会在这里自动调用大模型。')+
    links([jump('ai','查看 AI 工坊','spark'),jump('library','查看课程资料')]);
  }else if(how){
   const card=tutorActivities.guidance(how,q);
   lead='<b>'+esc(card.title)+'</b>'+paragraph(card.body)+block('下一步',card.hint);
   more=links(card.links.map(args=>jump(...args)));
   ctx=card.ctx||null;reference=[card.title,card.body,card.hint].join('\n')
  }else if(guide){
   const [id,part]=String(guide.unit||'').split('/'),n=+part;
   const challenge=continuing&&mode!=='intro'&&guide.question;
   const ownCalculation=/手算|算一[次遍]/.test(q)&&/\d.+\d/.test(q)&&!/举|例子|换一组/.test(q);
   const demo=mode==='case'&&!ownCalculation||continuing&&mode==='lesson'&&/没(?:听|看)?懂|不懂|没理解|换种|听不懂|不明白|简单|通俗|再解释/.test(q);
   const count=base?.guide===guide.slug?base.examples||0:0;
   const examples=tutorActivities.examplesFor(guide);
   const example=examples[count%examples.length];
   lead=origin('guide/'+guide.slug,guide.title);
   if(demo&&example){
    if(!continuing)lead+=paragraph(guide.body);
    lead+=block('换个例子',example)
   }else if(challenge)lead+=paragraph(guide.tryIt)+block('先自己判断',guide.question);
   else lead+=paragraph(guide.body)+block('自己验证',guide.tryIt);
   if(openQuestion&&!continuing&&!demo&&!challenge&&!applied?.skipMath&&['home','ai','guide'].includes(site||'home'))lead+=window.GuideLab?.prompt?.(guide.slug,q)||'';
   if((ids.includes(id)||topicOf(id))&&moduleLessons(id)[n]){
    const writing=guide.dest?.startsWith('docs/');
    const direction=route?.id||base?.direction||base?.id;
    const track=writing?(ids.includes(direction)?direction:aiDirection()):undefined;
    const work=window.GuideDesk?.destinations?.(guide)?.work||guide.exercise||guide.dest;
    ctx={id,n,view:'guide',guide:guide.slug,applied,examples:count+Number(!!demo),direction:track};
    const companion=named&&result.main.id===id&&result.main.n!==n?result.main:null;
    const workLabel=work?.startsWith('docs/')?'示例工程文档':work?.startsWith('studio/')?'示例项目自测':'相关练习';
    more=links([work&&jump(work,workLabel,work?.startsWith('docs/')?'note':'flask'),
     track&&work!=='docs/'+track&&jump('docs/'+track,routes[track].name+' · 工程文档','note'),
     jump(readPath(id,n),'配套课 · '+moduleLessons(id)[n].title),
     companion&&jump(readPath(id,companion.n),'相关课 · '+companion.c.title)]);
    footer=followups([['case',demo?'再举一个':'举个例子'],['hint','给点提示'],['quiz','考考我']])
   }
   reference=[guide.title,guide.body,demo?example:guide.tryIt,guide.source,guide.url].filter(Boolean).join('\n')
  }else if(limit){
   const [,title,body,path,label]=limit;
   lead='<b>'+esc(title)+'</b>'+paragraph(body)+links([jump(path,label)]);
   reference=title+'\n'+body;
  }else if(shelf&&!['plan','docs'].includes(mode)){
   const [path,label]=readingDesk.destination(shelf);
   lead=origin('library/'+shelf.key,shelf.name)+paragraph(shelf.guide)+block('先自己试试',shelf.check[0]);
   more=links([jump(path,label),jump('library','工程资料库')]);
   ctx=base;reference=shelf.name+'\n'+shelf.guide+'\n'+shelf.url;
  }else if(field&&tutorActivities.field[field]&&!outside){
   const [title,body,hint]=tutorActivities.field[field];
   lead=origin(field,title,'flask')+paragraph(body)+block('先检查这一步',hint);
   if(field==='practice')lead+=links([jump('practice/mistakes','打开错题本'),jump('me','查看学习记录')]);
   ctx={field};reference=title+'\n'+body;
  }else if(mode==='plan'&&!outside&&result.kind!=='clarify'){
   const focus=named?result.main:base?.id&&!/错题|待复习/.test(q)?base:null;
   const count=tutorReview().length,missed=Object.keys(state.missed).length;
   lead='<b>建议学习顺序</b>'+paragraph('本机已完成 '+Object.keys(state.done).length+' 节随堂练习，'+
    (count?'错题与待复习共 '+count+' 道，其中 '+missed+' 道答错。':'当前没有错题或待重做的选择题。'))+tutorPlan(focus);
   if(focus)ctx={id:focus.id,n:focus.n};
   reference=focus?moduleLessons(focus.id)[focus.n].title:'站内学习路线';
  }else if(mode==='reading'&&result.kind==='follow'&&!result.main){
   lead=origin('library','工程资料库')+paragraph('先按路线或专题筛选一份资料。看中文导读，再用“试一试”核对判断。打开外部原文需要联网。')+
    links([jump('library/basic','基础路线'),jump('library/topics','专题课'),jump('library/work','实训与文档')])
  }else if(mode==='portfolio'&&!outside){
   const id=result.main?.id||base?.id,d=topicOf(id)?.track||id||aiDirection();
   const task=tutorActivities.get(mode,d),project=/项目|编程/.test(q);
   lead=origin(task.path+(project?'/project':''),task.title,'note')+paragraph(task.body)+block('先检查这一步',task.hint)+
    links([jump(task.path+(project?'':'/project'),project?'我的作品':'整理编程项目','note'),jump('docs/'+d,'核对工程文档','note')]);
   ctx={id:d,n:tutorActivities.unit(mode,d),view:mode};reference=task.title+'\n'+task.body;
  }else if(mode==='docs'&&!outside&&result.kind!=='clarify'){
   const id=result.main?.id||base?.id,d=topicOf(id)?.track||id||aiDirection();
   lead=documentHelp(d,q);
   ctx={id:d,n:d==='robot'?2:3,view:'docs'};reference='项目文档 · '+projects[d].title+'\n'+tutorActivities.projectsByTrack[d][2];
  }else if(result.kind==='clarify'){
   lead='<b>你指的是哪一种？</b>'+paragraph('这个说法能对应几节不同的课。选一节继续，或补充设备、变量或协议名。')+
    steps(result.choices,mode);
  }else if(result.main){
   const id=result.main.id,t=topicOf(id);
   const requestedView=result.exercise||mode==='quiz'||forced==='intro'||forced==='lesson'?''
    :['lab','project','start','ticket','fix','replay','review','reading'].includes(mode)?mode:localTutor.activity(q);
   const taskUnit=tutorActivities.unit(requestedView,id);
   const activeWorkshop=home?.view==='workshop'&&id===home.id&&requestedView==='lab';
   const n=activeWorkshop?home.n:t&&requestedView==='lab'&&named?result.main.n:taskUnit??result.main.n;
   const c=moduleLessons(id)[n],pair=id+'/'+n;
   const same=base?.id===id&&base.n===n,prior=same?base:null;
   const card=tutorLessons[id][n],lessonPath=readPath(id,n),labPath=(t?'workshop/':'lab/')+id;
   let view=prior?.view||'lesson';
   if(view==='study'||view==='path'||view==='plan')view='lesson';
   if(view==='studio'||view==='replay'&&!window.SceneRun)view='project';
   if(view==='workshop')view='lab';
   if(requestedView)view=requestedView;
   const from=base?.id===id?base.view:'';
   const comparison=/区别|不同|差别|比较|对比|不一样/.test(q);
   const both=/实验|仿真/.test(q)&&/项目/.test(q);
   if(!t&&(both&&/为什么|为啥/.test(q)||comparison&&(
     both||['lab','review','start'].includes(from)&&/项目/.test(q)||
     ['project','studio','replay'].includes(from)&&/实验|仿真/.test(q)
   )))view='contrast';
   if(view==='practice'&&mode==='lesson'&&!named)mode='hint';
   if(mode==='quiz')view='lesson';
   if(forced==='lesson'||mode==='lesson'&&/这节课|课程|讲义/.test(q))view='lesson';
   const keyForTurn=result.exercise||quizKey(id,n,q,prior,mode);
   if(result.exercise)view='lesson';
   ctx={id,n,view,examples:prior?.examples||0};
   if(mode==='quiz'||mode==='hint'||prior?.key)ctx.key=keyForTurn;
   const again=mode==='case'||mode==='lesson'&&/再讲|没(?:听|看)?懂|不懂|没理解|换种|听不懂|不明白|简单|通俗|困惑|说人话|重讲|再解释/.test(q);
   const exampleIndex=ctx.examples%2;
   if(again)ctx.examples++;
   const source=tutorActivities.sourceFor(id,n,result.words,prior?.source);
   if(source)ctx.source=source.key;
   const sourceLink=source?jump('library/'+source.key,'查阅资料'):'';
   if(view==='project'&&id==='iot'&&(/\$sys|系统主题|\$开头/i.test(q)||!named&&prior?.system))ctx.system=true;
   const task=tutorActivities.get(view,id,n,ctx.system?'系统主题':q,prior?.workOrder&&!named);
   const material=card[0];
   reference='《'+c.title+'》\n'+material;
   if(view==='reading'&&source){
    lead=origin('library/'+source.key,source.name)+paragraph(source.guide);
    if(again)lead+=block('换个例子',card[1+exampleIndex]);
    else lead+=block('先自己试试',source.check?.[0]||card[3]);
    more=links([jump(lessonPath,'配套课 · '+c.title),jump('library','工程资料库')]);
    reference=source.name+'\n'+source.guide+'\n'+source.url
   }else if(view==='docs'){
    lead=documentHelp(id,q,again?exampleIndex:-1);
    reference='项目文档 · '+projects[id].title+'\n'+tutorActivities.projectsByTrack[id][2]
   }else if(task){
    lead+=origin(task.path,task.title,view==='project'?'cube':view==='start'?'aim':'flask');
    if(!again||!prior||prior.view!==view)lead+=paragraph(task.body);
    if((requested||/报错|失败|未通过|没通过|不通过|调试/.test(q))&&['project','replay','review','fix'].includes(view))lead+=paragraph('我没有运行你的程序。先核对约定，再用一组输入验证自己的判断。');
    if(task.task&&view!=='start'&&!again)lead+='<p class="tutor-why">'+esc(task.task)+'</p>';
    if(again){
     const example=task.demo?.[exampleIndex]||card[1+exampleIndex];
     lead+=block('换个例子',example)
    }else lead+=block(requested?'先给思路，留给你判断':'先做这一步',task.hint);
    more=links([jump(lessonPath,'配套课 · '+c.title),['project','replay'].includes(view)?jump('studio/'+id,'在线编程','code'):view==='contrast'?jump(labPath,'进入实验','flask'):sourceLink]);
    if(task.workOrder){ctx.workOrder=true;more=''}
    reference=task.title+'\n'+task.body+'\n'+task.hint
   }else if((view==='project'||view==='ticket'||view==='start')&&t||view==='fix'&&!t){
    const noun={project:'编程项目',ticket:'排障工单',start:'入门挑战',fix:'专题纠错'}[view];
    lead+=origin(lessonPath,c.title)+paragraph('《'+moduleName(id)+'》没有单独的'+noun+'。可以先从这节课的配套实验入手。')+
     block('先观察什么',card[3]);
    more=links([jump(labPath,'配套实验','flask'),jump('projects','浏览编程项目','cube')]);
    ctx.view='lesson'
   }else{
    lead+=origin(lessonPath,c.title);
    const quiz=quizFor(keyForTurn);
    if(mode==='quiz'){
     key=keyForTurn;
     lead+=paragraph('先独立作答。提交后会更新本机练习记录。')+'<section class="quiz"></section>';
     reference='《'+c.title+'》的练习\n'+quiz.question
    }else if(mode==='hint'){
     if(requested)lead+=paragraph('我会提示思路，留给你选择和验证。');
     lead+=paragraph(quiz.question)+block('先想这一步',quiz.hint||card[3]);
     reference='《'+c.title+'》的练习\n'+quiz.question+'\n提示　'+(quiz.hint||card[3])
    }else{
     const [passage]=localTutor.sections(result,mode);
     if(!again||!prior)lead+=paragraph(material);
     if(again)lead+=block('换个例子',card[1+exampleIndex]);
     else if(/(?:用|借助|让).{0,2}(?:大模型|ai).{0,5}学/i.test(q)){
      const guide='我在学《'+c.title+'》。请换一组数据讲清原理和单位，列出需要查手册的条件。接着给我一个反例，等我先预测结果再讨论。';
      lead+=block('可以这样向大模型提问',guide)+paragraph('先独立验算，再用课程资料检查模型说法。下方按钮可以准备一份可编辑的提问。');
      reference+='\n提问草稿　'+guide;
     }else lead+=block('自己验证',card[3]);
     const kin=/区别|对比|比较|\bvs\b/i.test(q)&&/正(?:向)?运动学|正解|\bfk\b/i.test(q)&&/逆(?:向)?运动学|逆解|\bik\b/i.test(q);
     if(kin){
      const other=id==='ik'?['robot',2]:['ik',0];
      lead+=block('换个方向看',tutorLessons[other[0]][other[1]][0]);
      more+=jump(readPath(...other),moduleLessons(other[0])[other[1]].title)
     }
     if(passage)more+='<details class="why-tutor tutor-source"><summary>讲义依据 · '+esc(passage.heading)+'</summary>'+paragraph(passage.text)+'</details>';
     if(result.extra.length&&!kin)more+='<details class="why-tutor"><summary>相关课程 · '+result.extra.length+'</summary>'+
      result.extra.map(e=>'<a class="tutor-step" href="#'+readPath(e.id,e.n)+'">'+esc(e.c.title)+'</a>').join('')+'</details>';
     if(source)reference+='\n可核对的资料　'+source.name+' '+source.url
    }
    more+=links([jump(labPath,'配套实验','flask'),sourceLink,mode==='quiz'&&window.Transfer?.keys().includes(pair)?jump('transfer/'+pair,'换题复测','aim'):''])
   }
   if(view!=='docs'){
    const actions=[['case',again?'再举一个':'举个例子']];
    if(task?.workOrder)actions.push(['hint','给点提示']);
    else if(task||view!=='lesson')actions.push(['lesson','讲讲原理']);
    else if(mode!=='hint')actions.push(['hint','给点提示']);
    if(!task?.workOrder)actions.push(['quiz',mode==='quiz'?'再来一题':'考考我']);
    footer=followups(actions)
   }
  }else if(requested&&!result.main&&site==='practice'){
   lead='<b>先在题单里选一道题</b>'+paragraph('打开当前练习再提问，我会结合题目给思路，留给你独立作答。')+
    links([jump('practice','专项练习'),jump('practice/mistakes','错题本')]);
  }else if(result.kind==='follow'){
   lead='<b>想先学哪个方向？</b>'+paragraph('加一个主题，我就能找到对应的课程。也可以先选下面的例子。')+
    steps(ids.map(id=>({id,n:2,c:courses[id][2]})),mode)
  }else{
   lead='<b>还没找到对应讲义</b>'+paragraph('本机助教只覆盖工栈的课程和实验。试着加上具体主题，比如“MQTT 通配符”或“PI 温控”。')+
    links([jump('paths','学习路线','route'),jump('topics','工程专题','layers')])
  }
  current=ctx;
  prompt=(requested||result.exercise?'请用一道不同的练习启发我，不要代答。':'问题　'+q)+(reference?'\n参考内容　'+reference:'');
  const turn=document.createElement('div');
  turn.className='tutor-turn';turn.dataset.intent=mode;
  turn.innerHTML='<div class="tutor-q">'+esc(q)+'</div><div class="tutor-a">'+lead+more+footer+'</div>';
  turn._ctx=ctx;thread.append(turn);
  if(key){
   for(const earlier of $$('.tutor-turn',thread)){
    if(earlier===turn||earlier._ctx?.key!==key)continue;
    const old=$('.quiz form',earlier);
    if(old&&!$('.good',old))old.innerHTML=paragraph('已在下方重新出题，请在最新一题作答。')
   }
   const box=$('.quiz',turn);
   questionView(box,key,correct=>updateLesson(key,correct));
   const reveal=$('.reveal',box);
   if(reveal)reveal.hidden=true
  }
  finish(turn)
 }
 $('#askTutor').onsubmit=e=>{e.preventDefault();ask(input.value)};
 input.onkeydown=e=>{if(e.key==='Enter'&&!e.isComposing&&e.keyCode!==229&&!e.shiftKey){e.preventDefault();ask(input.value)}};
 presets.onclick=e=>{const b=e.target.closest('[data-ask]');if(b)ask(b.dataset.ask)};
 thread.onclick=e=>{
  const b=e.target.closest('[data-unit],[data-next]');if(!b)return;
  if(b.dataset.unit){
   const [id,n]=b.dataset.unit.split('/');
   ask(moduleLessons(id)[n].title,b.dataset.mode,{id,n:+n});return
  }
  ask(b.textContent,b.dataset.next,b.closest('.tutor-turn')._ctx)
 };
 restart.onclick=()=>{thread.replaceChildren();current=home;prompt='';input.value='';input.placeholder=exampleQuestion;presets.hidden=false;restart.hidden=true;input.focus()};
 $('#tutorModel').onclick=()=>{
  const t=input.value.trim();
  if(!t&&prompt===null){
   input.placeholder='请另写一个不含敏感信息的学习问题';
   return input.focus()
  }
  if(t&&tutorActivities.boundary(t))return ask(t);
  let draft=prompt;
  if(t){
   const r=localTutor.find(t,current);
   draft=(localTutor.seeksSolution(localTutor.clean(t))||r.exercise?'请用一道不同的练习启发我，不要代答。':'问题　'+t)+(r.main?'\n相关课程　'+r.main.c.title:'')
  }
  modelBrief('你是一名面向软件工程学生的工程助教。请用中文先解释概念和单位，设计一个不同数据的例子，再问一个检查理解的问题，等我作答。练习中只给提示，勿提供选项、完整解答或整段代码。标明资料、推断与待核实项，不要编造实测或出处。\n\n'+(draft||'请根据我的基础推荐一条工业软件学习路线。'))
 };
 const initial={guide:'这个问题该怎么理解',reading:'这份资料怎么读',portfolio:'如何整理作品',review:'这段代码怎么审查',replay:'这个场景怎么联调',start:'这一步怎么做',project:'这个项目怎么做',studio:'这个项目怎么做',ticket:'这个工单怎么做',lab:'这个实验怎么做',workshop:'这个实验怎么做',fix:'怎么纠错',practice:'这题给点提示',transfer:'这次换题怎么复习',docs:'怎么写项目文档'};
 if(text||home)ask(text||initial[home?.view]||'这节课讲什么',direct||(!text?home?.view==='practice'?'hint':'intro':''));
 else if(['plc','case','capture'].includes(site))ask(tutorActivities.field[site][0])
}
