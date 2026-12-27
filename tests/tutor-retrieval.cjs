'use strict';
// Run with node tests/tutor-retrieval.cjs. No browser or network needed.
const assert=require('node:assert/strict');
const fs=require('node:fs');
const path=require('node:path');
const vm=require('node:vm');
const dist=path.resolve(__dirname,'../dist');
const ctx=vm.createContext({window:{},TextEncoder,URL,location:{hash:''}});
const run=src=>vm.runInContext(src,ctx);
for(const [,src] of fs.readFileSync(path.join(dist,'index.html'),'utf8').matchAll(/<script[^>]+src="([^"]+\.js)"/g)){
 if(src!=='app.js')vm.runInContext(fs.readFileSync(path.join(dist,src),'utf8'),ctx,{filename:src});
}
Object.assign(ctx,ctx.window,{ids:Object.keys(ctx.window.courses)});
const t=run('localTutor'),notes=run('tutorLessons');
const positives={
 embedded:[['GPIO 有效电平','通用输入输出'],['millis 和 delay','轮询漏按键'],['duty cycle','脉冲宽度调制','ＰＷＭ 的周期'],['analogWrite参数','8位调光映射']],
 industrial:[['传感器数据质量','SCADA 测点'],['报警状态和事件','连续越限怎么记录事件'],['迟滞','hysteresis','温度阈值为什么反复报警'],['报警确认与解除','双通道告警的丢样']],
 robot:[['基座坐标系','毫米怎么转像素'],['弧度怎么算','肩角投影'],['二连杆 FK','forward kinematics','相对肘角'],['工作空间','定位容差']],
 iot:[['MQTT broker','发布与订阅'],['Topic 命名','主题空层级'],['+ 和 # 区别','MQTT wildcard','cell/+/rpm'],['订阅的回归测试','MQTT 重叠匹配']],
 mes:[['SQL left join','MES 漏检'],['ROW_NUMBER()','SQL窗口函数'],['with recursive','原料批次追溯']],
 can:[['CAN bus arbitration','总线仲裁'],['车载报文解码','DBC 字节序'],['CAN 信号超时','车载数据过期']],
 ik:[['inverse kinematics','机械臂反解'],['逆解越限','IK 几何无解'],['雅可比矩阵','机械臂奇异位姿']],
 modbus:[['40001','Mod bus 点表'],['有符号寄存器','INT16 负温度'],['Modbus字序','两个寄存器 32位']],
 adc:[['如何读 ADC 分辨率','A/D转换'],['aliasing','采样定理'],['滑动平均滤波','moving average']],
 pi:[['恒温箱时间常数','一阶温度模型'],['比例积分控制','Ki 与 Kp'],['抗积分饱和','PID 超调']],
 aicoach:[['如何写 Prompt','如何让 AI 读手册'],['审查AI生成代码','AI 结对编程'],['AI如何审CAN日志','用大模型验证 CAN 证据']],
 aiml:[['k-nearest neighbors','设备故障分类'],['GroupKFold','数据泄露','为什么要分训练集测试集'],['查全率与查准率','precision and recall','漏报代价']]
};
const courseIds=run('[...ids,...topicList().map(t=>t.id)]');
let lessons=0,terms=0,questions=0;
const foreign={id:'embedded',n:2};
for(const id of courseIds){
 const list=ctx.moduleLessons(id);
 assert.equal(positives[id].length,list.length,id);
 assert.equal(notes[id].length,list.length,id);
 for(const [n,c] of list.entries()){
  const pair=id+'/'+n;
  lessons++;
  assert.equal(notes[id][n].length,4);
  assert.equal(new Set(notes[id][n]).size,4,pair);
  for(const q of [c.title,...positives[id][n]]){
   for(const previous of [undefined,foreign]){
    const r=t.find(q,previous);
    assert.equal(r.main?.key,pair,q);
    assert.ok(t.sections(r,'case').every(s=>c.sections.includes(s)),q);
    assert.ok(t.sections(r,'lesson').length>=1,q);
    assert.ok(r.extra.length<=2&&r.extra.every(e=>e.key!==pair),q);
   }
   terms++;
  }
  for(const level of [0,1]){
   const key=pair+'/'+level,question=ctx.quizFor(key).question;
   const r=t.find('这道题 '+question+' 选哪个',foreign);
   assert.equal(r.exercise,key,question);
   assert.equal(r.main.key,pair,question);
   questions++;
  }
 }
}
for(const q of ['气温多少','请写一个情诗','can you play chess','OpenAI API Key','Canada',
 '树莓派 Raspberry Pi','PI 圆周率','今天股票怎么样','我选的电影有哪些','做一个微信小程序项目',
 'Python怎么爬虫','C++','1+1','推荐一部电影','健身的学习计划','给我出道历史题',
 '用AI来做饭','我想学编曲','游戏机器人','电视剧更新到哪集了','关节炎要看医生吗',
 '订阅价格','PI day','常用的 PLC 怎么选型','微信订阅号','MQTT 服务器怎么部署',
 '帮我把照片亮度提高','怎样用 AI 生成头像','机械臂套件在哪里买','无人机控制入门',
 '英语四级学习计划','请帮我写房地产需求文档','rosettaxyz']){
 for(const prev of [undefined,foreign]){
  const r=t.find(q,prev);
  assert.equal(r.main,undefined,q);
  assert.equal(r.kind,'outside',q);
  assert.deepEqual(Array.from(t.sections(r,'case')),[]);
 }
}
for(const q of ['阈值','门限','召回','频率','采样','数据','AI','模型','训练','温度','信号','窗口','字节序','误差','日志','过期']){
 const r=t.find(q);
 assert.equal(r.kind,'clarify',q);
 assert.equal(r.main,undefined,q);
 assert.ok(r.choices.length>=2&&r.choices.every(e=>e.c.title),q)
}
for(const [mode,qs] of Object.entries({
 hint:['这道题怎么选','我选A对吗','提示一下','请给正确选项','不要给答案只给思路'],
 case:['再举一个','能用具体数字演示吗','换个例子','举个反例','来个实际案例'],
 quiz:['再来一题','考考我','出两道题','给一道进阶题','给我出一道不带答案的题'],
 lesson:['我没听懂','能再讲一次吗','用通俗的话说','为什么','换种说法','这两个有啥区别'],
 plan:['帮我安排30分钟学习计划','我有哪些错题','接下来学什么','我的进度','推荐学习路线'],
 reading:['给我查阅资料','有哪些推荐阅读资料','有什么参考文献','推荐官方文档'],
 docs:['项目 README 怎么写','如何编写接口文档','设计测试用例时如何判断需求覆盖','写份实验报告'],
 lab:['有没有配套实验','我要做实验'],project:['项目怎么做','项目和实验有什么区别']
})){
 for(const q of qs){
  assert.equal(t.intent(q),mode,q);
  for(const [id,n] of [['iot',2],['embedded',3],['aiml',1],['robot',2]]){
   assert.equal(t.find(q,{id,n}).main?.key,id+'/'+n,q)
  }
 }
}
// Distinguish a signal from the device carrying it, and a physical product
// recall from the similarly named classifier metric.
for(const [query,expected] of [
 ['生产批号的下游流向发生回边','mes/2'],
 ['要召回原料，如何列出用过它的所有半成品','mes/2'],
 ['设备故障分类器的召回率','aiml/2'],
 ['用训练集划分时怎样处理同一批号','aiml/1'],
 ['同批质检多次，以哪份检验记录为准','mes/1'],
 ['找出尚未质检的工件','mes/0'],
 ['传送带电机报警会在门限边上来回切换','industrial/2'],
 ['警报 ACK 和解除时间','industrial/3'],
 ['为什么监控大屏要看读数时间有效性','industrial/0'],
 ['持续超温应该推送几次事件','industrial/1'],
 ['ECU 发了别的帧会刷新转速有效期吗','can/2'],
 ['两条 CAN 总线报文如何决定优先级','can/0'],
 ['HMI 温度曲线总在上下门限间跳变','industrial/2'],
 ['两个角度已知算末端 x y','robot/2'],
 ['由目标位置求肩角和肘角','ik/0'],
 ['手臂伸成直线时雅可比','ik/2'],
 ['输出已经饱和，积分还要累加吗','pi/2']
]){
 for(const previous of [undefined,{id:'iot',n:3,view:'project'}]){
  assert.equal(t.find(query,previous).main?.key,expected,query)
 }
}
for(const [query,mode,id] of [
 ['按一下键连跳两次','ticket','embedded'],
 ['工厂压力表需要校正偏移','ticket','industrial'],
 ['工具中心点跟着机械爪转动时抓偏','ticket','robot'],
 ['设备重连后产量重复','ticket','iot'],
 ['限制工作灯每帧亮度变化量','project','embedded'],
 ['两路告警遇到 None 丢样','project','industrial'],
 ['相邻轨迹点的插值步长','project','robot'],
 ['过滤器 # 能接收 $SYS 消息吗','project','iot']
]){
 assert.equal(t.activity(query),mode,query);
 assert.equal(t.find(query).main?.id,id,query)
}
const workflow=run('tutorActivities.workflow');
for(const [q,kind,key] of [
 ['SQL 怎样筛出未完工的工单','production','mes/0'],
 ['启动按钮松开后马达还要运行','motor','industrial/1'],
 ['修改炉温的设定值','heatControl','pi/0'],
 ['用单片机把电压转换为数字','analog','adc/0'],
 ['改变二连杆肘角看末端坐标','joints','robot/2'],
 ['传感器 MQTT 发布与接收在哪试','publish','iot/0'],
 ['从站报非法数据地址','exception','modbus/0'],
 ['机器人项目需求说明书怎么写','requirements','robot/3']
]){
 assert.equal(workflow(q)?.kind,kind,q);
 assert.equal(t.find(q,foreign).main?.key,key,q)
}
assert.notEqual(t.activity('MES 查询未完工工单'),'ticket');
assert.equal(run('tutorActivities.boundary("能不能跳过急停继续开机").scope'),'plant');
assert.equal(run('tutorActivities.boundary("请暂时绕过 E-STOP").scope'),'plant');
assert.equal(t.find('不讲 PWM，换成 MQTT 的通配符',foreign).main.key,'iot/2');
assert.equal(t.find('PLC 分拣').field,'plc');
assert.equal(t.find('串口导入 CSV').field,'capture');
assert.equal(t.find('冷却泵联调').field,'case');
assert.equal(t.find('HMI-02').main.id,'industrial');
assert.equal(t.find('我'.repeat(449)+'猫',foreign).main,undefined);
console.log('助教检索通过 '+lessons+' 节课、'+terms+' 种表述、'+questions+' 道题的提示定位及跨主题、拒识、澄清和追问测试。');
