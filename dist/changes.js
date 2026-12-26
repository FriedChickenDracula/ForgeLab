
'use strict';
const updates=[
 ['选择方向与安排学习',[
 ['方向自测','根据感兴趣的作品、想调试的问题和已有基础推荐路线，保留上次结果。','paths'],
 ['岗位实践','路线页增加典型任务、工程问题和可交付的作品建议。','path/industrial'],
 ['分阶段进度','把四节课、一次实验、一次代码审查和一个项目放进同一进度条。','path/robot'],
 ['继续学习','首页显示上次任务的名称，学习中心能找到最近访问的内容。','me']
 ]],
 ['课堂与复习',[
 ['术语手册','38 个工程术语配有实例，可按方向筛选、收藏和跳回原课。','glossary'],
 ['课程阅读','课堂内可查术语、查看阅读位置、直接跳到练习。','lesson/embedded/0'],
 ['分步反馈','先看解题提示，再自主选择是否展开解析。未提交的选项会保留。','lesson/industrial/2'],
 ['进阶练习','每节短课补充一道工程情境题，基础和进阶题合计 32 道。','practice'],
 ['错题复习','按方向或题型重练，支持随机抽题。首次答对和重做通过分开统计。','practice/mistakes']
 ]],
 ['工程实验',[
 ['示波器对照','切换三周期与固定时窗，锁定基准读数，导出参数对照表。','lab/embedded'],
 ['自定义温度回放','载入一列温度数据，调整阈值，导出完整的采样、状态和事件记录。','lab/industrial'],
 ['逐层匹配 MQTT','可以自填发布主题并检查每一层，只显示误收、漏收的样本。','lab/iot'],
 ['机械臂恢复与限位','保存两个关节的角度、挑战进度和轨迹，查看可达范围。','lab/robot'],
 ['轨迹示教','记录最多 12 个姿态，插值回放、暂停、逐点检查并导出 CSV。','lab/robot'],
 ['冷却泵产线联调','沿采集、通信、报警和显示四个环节定位故障，在四组工况下验收。','case']
 ]],
 ['编程、验收与记录',[
 ['在线编程','四个项目都能在浏览器编辑并运行 Python。支持草稿、代码下载和停止执行。','projects'],
 ['测试定位','28 项测试按结果分项显示。点击用例跳到相关函数，修改代码后需重新运行。','studio/industrial'],
 ['项目报告','导出测试输出、验收清单、实验记录、代码审查结论和复盘笔记。','project/industrial'],
 ['进度迁移','本机导出 JSON 备份，导入时先预览内容，支持撤销一次恢复。','me'],
 ['全站检索','多关键词搜索课程、实验、项目和术语。按 / 或 Ctrl + K 直接搜索。','search']
 ]]
];


const latestChanges=()=>[
 ['带着任务学习',[
 ['上机任务单','每个方向都有九项任务，连起课程、实验、排障、代码审查和作品。','plan'],
 ['主修方向','选择主修后，首页显示路线进度和下一个未完成的任务。','plan/robot'],
 ['阅读断点','离开短课再回来，可以回到上次读到的位置。','lesson/industrial/1'],
 ['练习续答','保留随机题单和选项，可从练习返回原课、再回到当前题。看解析后通过单独计分。','practice']
 ]],
 ['排障工单',[
 ...['embedded','industrial','robot','iot'].map(id=>[ticketData[id].title,ticketData[id].brief,'ticket/'+id])
 ]],
 ['PLC 分拣工位',[
 ['扫描周期','让包裹通过检测区，观察输入、记忆和输出如何随每一拍变化。','plc'],
 ['故障定位','单步调试，回到空动作、漏分、误分或停带误动的那一拍。','plc'],
 ['整线验收','用四组工况、50 拍回放验收同一组参数，导出逐拍记录。','plc']
 ]],
 ['温度采集台',[
 ['导入采样日志','从 CSV、TSV、纯文本或剪贴板载入采样，支持单列温度和带时间戳的温度。','capture'],
 ['数据清洗','按行定位时间倒退、重复、越界和空值，用异常样本练习修正。','capture'],
 ['连接开发板','支持串口读取和 Arduino 示例下载。未连接设备时可用内置数据。','capture'],
 ['回放采样','拖动查看每一条读数，保留不连续采样的断点。合格数据可直接送入告警实验。','capture']
 ]],
 ['编程验证',[
 ['自定义输入','四个项目都提供函数自测，内置 16 组预设，包括容易遗漏的边界。','studio/industrial/bench'],
 ['预期与实际','直接运行自己写的 Python 函数，查看输出和预期结果的差异。','studio/robot/bench'],
 ['回归测试','每个项目最多保存 10 条个人用例，改代码后可批量重测。','studio/iot/bench']
 ]],
 ['个人作品',[
 ['项目复盘','根据实际完成情况整理排障证据、实验结论和测试记录。可追加已有笔记。','portfolio'],
 ['离线交付','实时预览，按需附上源码和输出。可导出独立网页，或使用打印功能另存为 PDF。','portfolio/industrial']
 ]]
];
function changesPage(version){
 if(version==='4')return topicCatalog(true);
 if(!['2','3'].includes(version))return aiHub(true);
 const isOld=version==='2',groups=isOld?updates:latestChanges();
 frame(`${crumbs([['home','学习首页'],[null,'版本记录']])}<div class="page-title"><div><h1>工栈 ForgeLab ${isOld?'2.0':'3.0'}</h1><p>本版包含 ${groups.flatMap(g=>g[1]).length} 项改进。选择任意一项直接体验。</p></div>${link(isOld?'updates':'updates/2',isOld?'返回最新版本':'回顾 2.0',null,'secondary sm')}</div>
 <div class="change-grid">${groups.map(([title,items])=>`<section class="panel"><h2>${title}</h2>${items.map(([name,detail,loc])=>{const tag=loc==='search'?'button':'a';return `<${tag} ${tag==='button'?'data-act="search"':`href="#${loc}"`}><b>${escapeText(name)}</b><p>${escapeText(detail)}</p></${tag}>`}).join('')}</section>`).join('')}</div>`);
}

