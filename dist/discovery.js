'use strict';
// The visitor's notes are indexed only on the explicitly selected notes tab.
const catalogSearch=(()=>{
 const aliases=[
  ['占空比','duty cycle','duty ratio','占空率','占空笔','占空币'],['pwm','脉宽调制','脉冲宽度调制'],
  ['gpio','通用输入输出'],['led','点亮小灯','发光二极管','小灯','点灯','板载灯','指示灯'],['调光','渐亮','渐暗','灯光亮度','调节亮度','调亮','调暗'],
  ['滞回','hysteresis','回差','迟滞'],['告警','警报','报警','报井','报敬'],['消抖','去抖动','去抖'],
  ['机械臂','机械手臂','手臂','机器臂','机器人手臂'],['逆运动学','逆运功学','逆向运动学','反向运动学','inverse kinematics','逆解','反解'],
  ['正运动学','正向运动学','forward kinematics','正解'],['限位','关节越限','角度越界'],
  ['mqtt','消息队列遥测传输','mq tt','mqqt','mqut'],['主题','topic'],['双通道','双路'],['姿态','位姿'],['通配符','wildcard','通配规则'],['物联网','industrial iot','iiot'],
  ['plc','可编程逻辑控制器','可编程控制器'],['传送带','输送带','皮带机'],['过早','太早','提前动作'],
  ['采集','采集数据','数据获取'],['温控','温度控制','恒温控制'],['超调','overshoot'],['振荡','震荡'],
  ['pi','比例积分控制','比例积分控制器'],['分拣','分选'],['can','控制器局域网'],['解码','解析报文','译码'],
  ['modbus','mod bus','modubs','modbux','modubus'],['adc','ad 转换器','ad转换器','模数转换器','模数转换','ad转换','a/d转换'],
  ['移动平均','滑动平均','滑动均值'],['混叠','aliasing','频谱折叠'],['采样率','采样频率'],
  ['批次','批号'],['追溯','追朔','溯源','追踪来源','谱系'],['检验','质检','检测记录'],
  ['sql','结构化查询语言'],['mes','制造执行系统'],['左连接','left join','左联接'],
  ['knn','k最近邻','k近邻','k个近邻','k-nearest neighbors','nearest neighbors','近邻分类'],
  ['召回率','recall','查全率'],['精确率','precision','查准率'],['数据泄漏','数据泄露'],
  ['漏检','漏报','假阴性'],['误报','假阳性'],['混淆矩阵','confusion matrix'],
  ['ai','人工智能'],['审查','评审','review','审阅'],['提示词','prompt'],['反例','反向用例'],
  ['工程文档','技术文档','需求文档','规格说明','需求规格','需求说明书','srs'],
  ['练习','刷题','测试题','习题','考题'],['资料','参考书','参考文献'],
  ['实验','试验','仿真'],['入门','小白','新生','零基础','初学','新手'],['路线','路径','方向推荐'],
  ['自测','自定义测试'],['作品','作品集','项目报告'],['笔记','摘录'],['错题','做错的题','答错的题','错的题'],
  ['按键','按钮','按扭','键钮'],['夹爪','机械爪','机械夹爪'],['基座','底座'],['漏检','漏诊'],
  ['双通道','两路','两个通道'],['反求','反推','倒推'],['插值','插补'],['标定','校准','校正'],
  ['传感器','测温探头','探头'],['阈值','门限'],['原料','来料','物料'],['丢样','缺样','断采','采样丢失','采样缺失'],['超调','过冲'],['通配符','井号','加号'],['规则','规侧']
 ];
 const replacements=aliases.flatMap(group=>group.slice(1).map(alias=>[alias,group[0]])).sort((a,b)=>b[0].length-a[0].length);
 const canonical=new Map(replacements);
 const fromAlias=new RegExp(replacements.map(([a])=>/^[a-z]/.test(a)?'(?<![a-z])'+a+'(?![a-z])':a).join('|'),'gu');
 function normalize(value){
    return String(value||'').normalize('NFKC').toLowerCase()
      .replace(/\bk\s+nn\b/g,'knn').replace(/\bk\s+(?=(?:个|最)?近邻)/g,'k')
      .replace(/\bad\s*采样/g,'adc采样').replace(/\b(16|32)\s+位/g,'$1位')
      .replace(fromAlias,key=>canonical.get(key)).replace(/[\s，。、（()）？?!：:；;,·/]+/g,' ').trim();
 }
 const subject={
    embedded:'led pwm gpio 按键 时序 调光 单片机 嵌入式',
    industrial:'工业软件 工业控制 电机 传感器 温度 告警 滞回 监控',
    robot:'机械臂 控制 机器人 位置 关节 坐标 正运动学',
    iot:'物联网 mqtt 工业物联网 消息 主题 订阅 通配符',
    adc:'adc 采样 混叠 滤波 移动平均 电压 量化 波形',
    can:'can 总线 车载 报文 解析 解码 位序 仲裁 汽车 日志',
    aicoach:'ai 代码审查 手册 提示词 反例 验证',
    aiml:'ai 机器学习 knn 设备故障 诊断 批次 数据泄漏 召回率 精确率 分类阈值 混淆矩阵 振动',
    mes:'sql mes 生产追溯 批次 查询 漏检 复检 数据库 递归查询',
    pi:'pi 温控 闭环 控制器 超调 振荡 积分饱和 扰动 反馈',
    ik:'机械臂 逆运动学 ik 限位 双解 奇异 关节',
    modbus:'modbus 解码 点表 寄存器 字节序 字序 地址 32位'
 };
 // Keywords describe lesson objectives. The index excludes quiz answers.
 const skills={
  embedded:['GPIO 输入 输出 读写 模式 pinMode digitalWrite 电平 高电平 低电平 有效 单片机 点亮 熄灭 板子 LED','LED 按键 轮询 响应 延迟 阻塞 扫描 非阻塞 delay millis 轮询 并发 闪灯 闪烁 按键 漏按 没反应 闪一闪','PWM 占空比 方波 周期 平均电压 频率 LED 亮度','PWM 驱动 接口 百分比 映射 analogWrite 数值量化'],
  industrial:['信号 传感器 采样 上报 新鲜度 数据时效 过期 质量 有效性 电机 温度 读数 现场 数据质量 SCADA 质量码 采集点 测点 单位 时间戳','告警 状态 事件 状态机 当前状态 边沿 触发 超标 持续 每秒 高温 报警次数','滞回 温度 保持 继续 消警 报警状态 触发 阈值 抖动 重复 反复 恢复 告警 八十 报响 临界 频繁','记录 日志 告警 确认 恢复 解除 回放 验证 边界 值班员 时刻 ACK 高温 结束'],
  robot:['机械臂 基座 原点 坐标系 像素 换算 屏幕 坐标轴 数学 y轴 方向','肩角 肘点 三角函数 sin cos 角度 弧度 换算','正运动学 FK 二连杆 角度 坐标 末端 机械臂','机械臂 内圈 太近 太远 可达 工作空间 可达半径 盲区 关节限制 够不到 基座 半径 最近'],
  iot:['MQTT 消息 发布 订阅 Broker 代理 解耦 发送 接收','主题 车间 层级 设计 命名 规则 设备','订阅 通配符 + # 单层 多层 几层 层数 任意 中间 车间 空层级 MQTT 跨层 通配符 井号 加号 零层','订阅 匹配器 过滤器 边界 回归测试 SYS 系统主题'],
  adc:['ADC 分辨率 量化 电压 采样 编码 原始码 数字量 满量程','时间戳 频率 混叠 奈奎斯特 欠采样 风扇 波形 频率','窗口 移动平均 滤波 延迟 响应 变慢 平滑'],
  can:['CAN 总线 仲裁 帧 标识符 优先级 ECU ID 标准帧 同时 发送 总线冲突','CAN 总线 DBC 报文 小端 解码 十六进制 转速 物理量','CAN 报文 仪表 消息 周期 超时 过期 车速 心跳 周期 监控 数据过期 失效 有效性 新鲜度'],
  mes:['SQL 检验 漏检 缺失 左连接 外连接 NULL count 数量 计数','SQL 窗口函数 复检 检验 排序 时间 并列 时间戳 最终 同一秒 row_number','SQL CTE 递归 查询 追溯 批次 上游 下游 召回 原料 成品 装配 影响 受影响 关系 关联 批号'],
  pi:['温控 模型 时间常数 稳定 温度响应','PI 比例积分控制器 误差 增益 比例项 积分项 稳态 偏差 Kp Ki','PI 积分 抗饱和 负载 扰动 windup 加热 功率 到顶 持续 积分项 执行器'],
  ik:['IK 逆运动学 双解 两组解 肘上 肘下 反求 机械臂 两个角度 反算 求角度 二连杆 坐标','IK 逆运动学 限位 越界 可达性 解 取整 误差','IK 雅可比 奇异 位姿 姿态 分支 奇异点'],
  modbus:['Modbus 点表 地址 寄存器 40001 偏移 编号','Modbus 16位 补码 温度 有符号 大端 小端','Modbus 32位 计数 累计 件数 计数器 65535 归零 字序 高低字 字节序'],
  aicoach:['AI 提示词 使用手册 提问 规范 需求 上下文 核实 手册 参数 PWM','AI 代码 审查 换算 函数 反例 单测 回归 边界','AI CAN 日志 审查 证据 可追溯 验证'],
  aiml:['KNN 机器学习 数据 标准化 归一化 距离 投票 设备故障','批次 分组 窗口 同批 电机 数据泄漏 验证集 训练集 GroupKFold','分类 阈值 成本 代价 损失 分类器 召回率 精确率 漏报 误报 混淆矩阵']
 };
 function lessonTermsForIndex(id,n){
   const c=moduleLessons(id)[n];
   const terms=termIndex().filter(t=>t.id===id&&t.n===n);
   const names=terms.map(t=>t.name).join(' ');
   const details=terms.map(t=>t.meaning+' '+t.example).join(' ');
   const code=c.sections.map(s=>s.code||'').join(' ');
   return [names+' '+(skills[id]?.[n]||''),details+' '+(c.source?.name||'')+' '+code];
 }
 const fixed={
   case:'冷却泵 产线 联调 故障排查 实训',
   'ticket/embedded':'按键 消抖 重复计数 按一次 多次 重复跳变 硬件抖动 连跳', 'ticket/industrial':'零点 标定 电流 量程 压力表 压力变送器 漂移 HMI', 'ticket/robot':'TCP 坐标偏移 抓偏 夹爪 工具中心 工具中心点 标定','ticket/iot':'补发 重发 重连 计件 断线 断网 去重 产量 翻倍 重复消息 记录编号',
   'project/industrial':'双通道 温度 告警 回放 同时 顺序 通道 传感器 事件 时间 顺序处理 连续 计数 连续命中 丢样 None update replay Python 程序', 'project/embedded':'渐变 驱动 调光器 每帧 变化 限制 限幅 限速 渐变 程序 step pulse_us', 'project/robot':'轨迹 插值 采样 关节角差 路点 相邻 碰撞 检查 轨迹采样 步长 inspect','project/iot':'消息 分流 匹配 订阅 SYS 系统主题 route match',
   plc:'plc 分拣 输送带 扫描 过早 太晚 延迟 时序 计时器 工位',
   docs:'工程文档 接口 测试 需求 规范 编写 验收标准 追溯矩阵',
   ai:'ai 助教 问答 提示词 代码审查 大模型',
   me:'个人 学习进度 学习记录 电脑 备份 恢复 导出 导入 笔记 收藏 换电脑 换设备 转移 迁移 同步',
   plan:'学习路线 预习 主修 上机任务 任务单 学习计划',
   capture:'采集 arduino 串口 csv 温度 读取 日志 导入 曲线',
   'practice/mistakes':'错题 复习 重做 错误',
   'workshop/pi':'恒温箱 参数 加热 仿真 设定 调参 运行 曲线',
   'workshop/aiml':'故障诊断实验 knn 训练 Python 复现'
 };
 const filters={
   课程:/^(study|lesson|path)\//,实验:/^(start\/|replay\/|fix\/|workshop\/|lab\/|case$|plc$|capture$)/,
   实训:/^(floor$|ticket\/|case$|plc$|capture$)/,项目:/^(replay|project|portfolio|studio)\/|^docs$/,
   术语:/^glossary\//,资料:/^(library|guide)/
 };
 function build(entries){
   return entries.map(([href,title,category,text])=>{
      const [view,id,n]=href.split('/');
      const [goals,content]=['study','lesson'].includes(view)?lessonTermsForIndex(id,+n):['',''];
      const common=view==='portfolio'?routes[id].name:['path','workshop','lab','ticket','start','project','studio','replay'].includes(view)?subject[id]||'':'';
      const terms=[goals,view==='ticket'?ticketData[id].code:'',common,fixed[href]||'',view==='start'?'模拟 AI 建议 入门 实验 新手':view==='ticket'?'实训 工单 排障':view==='studio'?'项目 自测 编程':view==='lab'?'实验 验证 模拟器':''].join(' ');
      return {href,title,category,text,view,fields:[title,category,terms,text+' '+content].map(normalize)};
   });
 }
 // Build a small vocabulary from course titles and learning objectives. Only
 // whole Latin words and multi-character Chinese terms can anchor a match.
 // The less frequent a term is across objectives, the more it discriminates.
 const vocabulary=new WeakMap();
 const filler=/^(?:还是|为什么|同时|主要|其中|问题|使用|这个|两个|每个|接收|怎么|的话|可以|直接|不能|这里|这次|一直|进行|给定|一个|当前|第二|实际|知道|哪里|用于|什么|怎样|同一|通过|有效|程序|讲解|大于|小于|不同|变化|发生|模型|输出|查看|实验|输入|案例|查询|项目|配置|不到|以后|之前|之后|再看|前后|后面|入手|制作|是否|方式|操作|过程|故事|常用|需要|多少|位置|学习|温度值|样本|方面|不变|上面|下面|大小|里面|训练|维护|比较|字段|给出|出现|数字|只有|数据|结果|设置|运行|验证|检查|时刻|第一|最后|编程|资料|实训|常见|代码|练习|时间|英语|控制|功能|增加|设备|记录|今天|端口|任务|方向|方法|要求|课程|在哪|设定|步骤|实现|实验室|例子|工具|数值|状态|文档|初始|注意|技术|知识|软件|服务|标准|api)$/;
 function vocabularyFor(entries){
   if(vocabulary.has(entries))return vocabulary.get(entries);
   const index=new Map();
   for(const [row,e] of entries.entries()){
     const seen=new Set();
     for(const f of [2,0,1]){
       for(const word of e.fields[f].match(/[a-z]+[a-z_0-9]*|[\u3400-\u9fff]+|[0-9]{4,}/g)||[]){
         function add(key){
            if(seen.has(key)||filler.test(key)||key.length<2)return;
            if(!index.has(key))index.set(key,[]);
            index.get(key).push([row,f]);seen.add(key);
         }
         if(/^[a-z0-9]/.test(word))add(word);
         else{
           // Keep only whole terms as visible reasons, never pieces of a sentence.
           if(word.length<=6)add(word);
         }
       }
     }
   }
   vocabulary.set(entries,index);
   return index;
 }
 function conceptMatch(entries,all,category){
   const index=vocabularyFor(entries),scores=new Map(),used=new Set();
   let evidence=0,hasSpecific=false;
   const parts=all.replace(/(?:怎样|怎么|如何|为什么|为啥|一直|我要|有没有|能不能|我想|帮我|可以|这个|那个)/g,' ').match(/[a-z][a-z_0-9]*|[\u3400-\u9fff]+|\d{4,}/g)||[];
   function vote(key){
     if(used.has(key))return;
     const hits=index.get(key);
     if(!hits||!hits.length)return;
     used.add(key);
     const weight=Math.log(1+entries.length/(hits.length+2))*(key.length===2?1:1.36);
     if(!/^(ai|pi|id|led|板子|一个|图像|图片|消息|按键|语法|平均|标定|驱动|控制器|机器|电机|程序|实验|亮度|重复|窗口|课程|生产|温度|地址|平台|工业|机器人|采集|代码|python|ai|安装|写入|曲线|原理|任务|项目|计算|数学|选择|更新|模式|错误)$/.test(key))hasSpecific=true;
     evidence+=weight;
     for(const [row,f] of hits){
       const r=scores.get(row)||{total:0,keys:[]};
       r.total+=weight*([1.35,.66,1.57][f]);r.keys.push(key);scores.set(row,r);
     }
   }
   for(const part of parts){
     if(/^[a-z0-9]/.test(part)){vote(part);continue}
     for(let i=0;i<part.length-1;){
       let n=Math.min(6,part.length-i);
       while(n>1&&!index.has(part.slice(i,i+n)))n--;
       if(n>1)vote(part.slice(i,i+n));
       i+=n;
     }
   }
   if(!evidence||!hasSpecific&&used.size<2)return [];
   if(used.size===1&&[...used][0].length===2&&!/错题|备份|作品|进度|题库|资料|导出|复习|助教|消抖|滞回|混叠|逆解|丢样|复检/.test(all))return [];
   const suggestions=[];
   for(const [row,{total,keys}] of scores){
      const e=entries[row];
      if(filters[category]&&!filters[category].test(e.href))continue;
      if(total<.40*evidence||!keys.length)continue;
      const prefer=/验证|实验|动手|运行|调参|仿真器|模拟器|曲线|参数|实操/.test(all);
      let weight=1;
      if(['lesson','study'].includes(e.view))weight=prefer?1:1.24;
      if(prefer&&filters.实验.test(e.href))weight*=1.52;
      if(/写|编程|程序|项目|python/.test(all)&&filters.项目.test(e.href))weight*=1.46;
      if(/资料|教材|手册|原文/.test(all)&&filters.资料.test(e.href))weight*=1.36;
      if(/入门|第一节|开始|基础/.test(all)&&['start','path'].includes(e.view))weight*=1.68;
      if(/作品/.test(all)&&e.view==='portfolio')weight*=2;
      suggestions.push({entry:e,score:total*weight,keys});
   }
   suggestions.sort((a,b)=>b.score-a.score);
   return suggestions.filter(t=>t.score>=.48*suggestions[0].score).slice(0,12).map(t=>({...t.entry,related:t.keys}));
 }
 function destinationsFor(q,raw){
  const dest=[];
  const compact=q.replace(/\s+/g,'');
  if(/(?:按顺序学|学习先后|学习顺序|入门路线|路线规划|先学哪|起步课|零基础从哪|方向选择)/.test(compact)&&!/英语|日语|高考|健身|考试|简历|考试大纲/.test(compact))dest.push('plan');
  if(/(?:^|[^a-z])pi(?![a-z])|比例控制|控温|调温|恒温/.test(compact)&&/稳态|静差|差[一二几两三四五六七八九\d]|够不[到上]|低于|高于|误差|消除偏差|偏低|偏高|目标值|调[pi]/.test(compact))dest.push('study/pi/1','workshop/pi');
  if(/间隔复测|复习日历|到期复习|换题复测|复测安排|复习计划/.test(compact))dest.push('transfer');
  if(/学习报告|学习进度报告|学习总结|报告.{0,8}学习进度/.test(compact))dest.push('me');
  if(/^(?:我想知道)?(?:平台|工栈|网站|这个平台|这个网站)?(?:怎么用|如何使用|使用说明|使用指南|新手指引|帮助文档)(?:$|有|帮助|能|从|平台|工栈|新手|？|吗)/.test(compact))dest.push('plan');
  if(/错题|做错|答错|做过的题/.test(compact))dest.push('practice/mistakes');
  if(/备份|恢复进度|进度.{0,5}(导出|记录|带走)|本机记录|学习记录|迁移进度/.test(compact))dest.push('me');
  if(/打包|项目包|交付包/.test(compact)&&!/课件|压缩软件/.test(compact))dest.push('studio/'+currentDirection());
  if(typeof tutorActivities!=='undefined'){
   // Keep topic separators for MQTT and avoid reflecting private strings.
   const boundary=tutorActivities.boundary(raw);
   if(boundary?.link?.[0]==='guide/ai-test-inputs')dest.unshift('guide/ai-test-inputs','ai');
   const intent=boundary?null:(tutorActivities.workflow(raw,null)||tutorActivities.workflow(q,null));
   if(intent){
    const id=ids.includes(intent.id)?intent.id:currentDirection();
    const flows=new Map([
     ['firstLab',['start/'+(ids.includes(intent.id)?id:'embedded'),'plan']],['line',['plc','plan/industrial']],
     ['factoryStart',['start/industrial','plc','plan/industrial']],['motor',['plc','guide/plc-hold']],
     ['heatControl',['workshop/pi','study/pi/0']],['production',['workshop/mes','study/mes/0']],
     ['analog',['study/adc/0','workshop/adc']],['joints',['lab/robot','lesson/robot/0']],
     ['reach',['workshop/ik','guide/arm-inner']],['publish',['lab/iot','lesson/iot/0']],
     ['exception',['study/modbus/0','guide/modbus-read']],['codeCoach',['ai','studio/embedded']],
     ['diagnosis',['workshop/aiml','study/aiml/0']],['requirements',['docs/'+(ids.includes(intent.id)?id:'industrial'),'docs']],
     ['sensor',['workshop/adc','study/adc/0']],['arbitration',['workshop/can','study/can/0']],
     ['target',['workshop/ik','lab/robot']],['mistakes',['practice/mistakes']],['backup',['me']],
     ['exportDocs',['docs/'+id,'docs']],['query',['workshop/mes','study/mes/0']],
     ['critique',['ai','workshop/aicoach']],['classifier',['workshop/aiml','study/aiml/2']]
    ]);
    if(flows.has(intent.kind))dest.push(...flows.get(intent.kind));
    if(['save','studio'].includes(intent.kind))dest.push('studio/'+id);
    if(['credit','bridge','projectScene'].includes(intent.kind))dest.push('replay/'+id,'studio/'+id);
    if(intent.kind==='resume')dest.push('me','lab/'+id);
    if(intent.kind==='paths')dest.push('plan',...(intent.id?['path/'+id]:[]));
    if(intent.kind==='controls')dest.push('lab/'+id,'start/'+id);
    if(intent.kind==='report')dest.push('docs');
   }
  }
  const guide=window.GuideDesk?.find(raw)||window.GuideDesk?.find(q);
  if(guide){
   if(window.GuideDesk?.focus?.(raw)===guide.slug)dest.unshift('guide/'+guide.slug);
   else dest.push('guide/'+guide.slug);
  }
  return [...new Set(dest)];
 }
 function prioritize(data,routes,found){
  const pinned=[...new Set(routes)].map(path=>data.find(e=>e.href===path)).filter(Boolean);
  return pinned.concat(found.filter(item=>!pinned.some(r=>r.href===item.href)));
 }
 function match(entries,query,category='全部'){
   const candidates=entries.filter(e=>!filters[category]||filters[category].test(e.href));
   const all=normalize(query).slice(0,100);
   if(!all&&String(query||'').trim())return [];
   if(!all)return category==='全部'?candidates.filter(e=>e.view==='path'):candidates;
   const groups=all.replace(/(?:(?:我想要?|我要|帮我|请帮我|想要)(?:找一下|找|看看|查看|搜一下|看|学|查询一下)?|请问|怎么给|有(?=两|多|几)|写(?=提示词)|区别|防止|预防|查(?=漏检)|怎么让|怎么样|怎么办|如何|应该|什么是|怎么|关于|想学|哪里有|在哪儿|为啥|为什么|是否|这个|一下|的|与|和|呢|吗)/g,' ').match(/[a-z]+\d*|\d+|[\u3400-\u9fff]+|[+#]/g)||[];
   const words=groups.map(group=>{
      if(!/^[\u3400-\u9fff]/.test(group))return {group,re:new RegExp('(?:^|[^a-z0-9])'+(group==='+'?'\\+':group)+'(?=$|[^a-z0-9])')};
      return {group};
   });
   if(!words.length)return [];
   const found=[];
   for(const e of candidates){
      const at=term=>e.fields.findIndex(s=>s.includes(term));
      const weights=[10,6,7,3];
      const whole=at(all);
      let score=whole<0?0:[60,26,22,10][whole];
      if(all===e.fields[0])score+=55;
      let count=0,hits=0,missing=false;
      for(const {group:g,re} of words){
         if(re){
            const idx=e.fields.findIndex(s=>re.test(s));
            if(idx<0){missing=true;break}
            score+=weights[idx]*2;
            hits+=2;count+=2;
            continue;
         }
         count+=g.length;
         const full=at(g);
         if(full>=0){score+=weights[full]*g.length;hits+=g.length;continue}
         let matched=0;
         for(let j=0;j+1<g.length;){
            let n=Math.min(8,g.length-j),idx=-1;
            while(n>1){idx=at(g.slice(j,j+n));if(idx>=0)break;n--}
            if(idx<0){j++;continue}
            matched+=n;hits+=n;score+=weights[idx]*n;j+=n;
         }
         if(!matched&&g.length>=2){missing=true;break}
      }
      if(missing||!hits||hits/count<.73)continue;
      if(/实验|验证|动手|运行/.test(all)&&filters.实验.test(e.href))score+=18;
      if(/实训|排障|工单/.test(all)&&filters.实训.test(e.href))score+=20;
      if(/资料|手册/.test(all)&&filters.资料.test(e.href))score+=14;
      if(/概念|什么是|定义|术语/.test(all)&&filters.术语.test(e.href))score+=15;
      if(/怎么|如何|讲解|原理/.test(all)&&filters.课程.test(e.href))score+=10;
      if(/项目|编程/.test(all)&&filters.项目.test(e.href))score+=16;
      if(e.view==='workshop')score+=3;
      if(e.view==='study'&&e.fields[2].startsWith(all+' '))score+=6;
      if(e.view==='library'&&!/资料|参考|手册|阅读|规范|讲义|原文|标准|文档|教程|入口/.test(all))score*=.72;
      if(['lesson','study'].includes(e.view)&&!/实验|实训|项目|资料|术语|文档|自测|验证/.test(all))score+=13;
      if(e.view==='project'&&/项目/.test(all))score+=29;
      if(e.view==='start'&&!/入门|建议|模拟|新手/.test(all))score-=3;
      found.push({e,score:score*hits/count});
   }
   const hits=found.sort((a,b)=>b.score-a.score).map(t=>t.e);
   if(category==='我的笔记')return hits;
   const preferred=destinationsFor(all,String(query||"").slice(0,100));
   if(preferred.some(k=>k.startsWith('guide/'))&&hits.length&&!/faq|现场|问答|为什么|怎么|这样|什么原因|为何|哪种|对不对|不行|情况/.test(all)&&all.length<=12){
     const first=hits[0];
     if(/^(lesson|workshop|study|lab|studio|glossary|ticket)\//.test(first.href))preferred.unshift(first.href);
   }
   if(!hits.length||hits.length<3&&all.length>=7){
     const related=conceptMatch(entries,all,category);
     return prioritize(candidates,preferred,hits.concat(related.filter(x=>!hits.some(t=>t.href===x.href))));
   }
   return prioritize(candidates,preferred,hits);
 }
 function notes(){
   const entries=[];
   for(const [key,text] of Object.entries(state.lessonNotes)){
     if(!text.trim())continue;
     const [id,n]=key.split('/'),lesson=moduleLessons(id)[+n];
     entries.push([readPath(id,n),lesson.title,'课堂笔记',text]);
   }
   for(const id of ids){
     if(state.notes[id]?.trim())entries.push(['project/'+id,projects[id].title,'项目笔记',state.notes[id]]);
     for(const [type,label] of [['route','方向复盘'],['project','项目复盘']]){
        const p=state.portfolios[id],f=type==='project'?p?.project:p;
        const text=[f?.finding,f?.proof,f?.next].filter(Boolean).join(' ');
        if(text.trim())entries.push([`portfolio/${id}/${type}`,routes[id].name+' · '+label,label,text]);
     }
   }
   return build(entries);
 }
 function advisory(term){
   if(!term||typeof tutorActivities==='undefined')return '';
   if(localTutor.sensitive(term))return '搜索只在本机进行。请勿提交密钥或完整生产日志，改用脱敏的术语或虚构数据。';
   return tutorActivities.boundary(term)?.scope==='plant'
     ?'以下内容仅用于学习。仿真结果不能代替现场检查与正式验收，请勿直接用于生产控制。':'';
 }
 return {normalize,build,match,filters,notes,advisory};
})();
function openCatalogSearch(index){
 const api=catalogSearch;
 const records=api.build(index),tabs=['全部',...Object.keys(api.filters),'我的笔记'];
 const glyph={guide:'help',ai:'spark',docs:'note',fix:'code',study:'book',library:'book',topics:'layers',workshop:'flask',lesson:'book',path:'layers',lab:'flask',project:'cube',glossary:'book',case:'pulse',studio:'code',practice:'aim',floor:'factory',plc:'factory',capture:'pulse',portfolio:'note',plan:'route',ticket:'wrench',me:'bookmark',start:'play'};
 dialog('站内搜索',`<div class="searchbox">${icon('search',21)}<input type="search" maxlength="100" placeholder="试试“机械臂逆解”或“SQL 实验”" aria-label="搜索课程、实验或项目" autocomplete="off" role="combobox" aria-autocomplete="list" aria-expanded="true" aria-controls="matches" autofocus></div>
 <div class="presets search-choices" role="group" aria-label="筛选结果">${tabs.map(x=>`<button data-category="${x}">${x}</button>`).join('')}</div>
 <div id="searchCount" role="status"></div><div id="searchAdvice" role="status"></div><div id="matches" role="listbox" aria-label="搜索结果"></div>
 <div class="search-shortcuts"><span>↑ ↓ 选择</span><span>回车 打开</span><span>Esc 关闭</span></div>`,'search-dialog');
 const input=$('input',modal),box=$('#matches'),count=$('#searchCount');
 let pos=0,cat='全部',privateNotes,results=[];
 const choices=$$('[data-category]',modal);
 choices.forEach(b=>b.onclick=()=>{cat=b.dataset.category;show();input.focus()});
 function select(i,scroll=false){
   if(!results.length)return input.removeAttribute('aria-activedescendant');
   results[pos]?.classList.remove('selected');
   results[pos]?.setAttribute('aria-selected','false');
   pos=(i+results.length)%results.length;
   const active=results[pos];
   active.classList.add('selected');
   active.setAttribute('aria-selected','true');
   input.setAttribute('aria-activedescendant',active.id);
   if(scroll)active.scrollIntoView({block:'nearest'});
 }
 function show(){
   const term=input.value.trim(),isNotes=cat==='我的笔记';
   for(const b of choices)b.setAttribute('aria-pressed',String(b.dataset.category===cat));
   const list=api.match(isNotes?(privateNotes??=api.notes()):records,term,cat);
   count.textContent=(!term&&cat==='全部'?'选择学习路线':(list[0]?.related?'按相关概念推荐 ':'找到 ')+list.length+' 项')+(isNotes?' · 只在本机搜索笔记和复盘':'');
   const advice=$('#searchAdvice');
   if(advice)advice.textContent=api.advisory(term);
   box.innerHTML=list.map(({href,title,category,view,text,related},i)=>{
      const snippet=related?`<em>匹配　${escapeText(related.slice(0,4).join(' · '))}</em>`:isNotes?`<em>${escapeText(text.slice(0,90))}${text.length>90?'…':''}</em>`:'';
      return `<a id="catalog-hit-${i}" href="#${href}" role="option" tabindex="-1" aria-selected="false">${icon(glyph[view]||'book')}<span>${escapeText(title)}${snippet}</span><small>${escapeText(category)}</small></a>`;
   }).join('');
   if(!list.length)box.innerHTML=`<p class="search-empty">${isNotes&&!privateNotes.length?'在课后写一条笔记，之后可以通过关键词找回。':cat==='全部'?'换个关键词试试，例如“采样”“车载总线”或“告警”。':'没有匹配项。可以切到「全部」或减少关键词。'}</p>`;
   results=$$('a',box);
   select(0);box.scrollTop=0;
 }
 input.oninput=show;
 input.onkeydown=e=>{
    if(e.isComposing||e.keyCode===229||!results.length)return;
    if(e.key==='Enter'){e.preventDefault();results[pos].click()}
    if(e.key==='ArrowDown'||e.key==='ArrowUp'){e.preventDefault();select(pos+(e.key==='ArrowDown'?1:-1),true)}
 };
 input.focus();show();
}
