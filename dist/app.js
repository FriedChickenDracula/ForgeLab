
'use strict';
const $=(s,p=document)=>p.querySelector(s);
const $$=(s,p=document)=>Array.from(p.querySelectorAll(s));
const escapeText=x=>String(x??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const paths={
 spark:'M10 3c.5 5 2.5 8 8 9-5.5 1-7.5 4-8 9-.7-5-2.7-8-8-9 5.3-1 7.3-4 8-9ZM19 2v6m-3-3h6M19 16v5m-2.5-2.5h5',
 search:'M21 21l-5.1-5.1M18 10.5a7.5 7.5 0 1 0-15 0 7.5 7.5 0 0 0 15 0',
 book:'M12 6c-2-2-6-3-10-2v15c4-1 8 0 10 2 2-2 6-3 10-2V4c-4-1-8 0-10 2v15',
 bookmark:'M6 3h12q1 0 1 1v17l-7-4.7L5 21V4q0-1 1-1z',
 flask:'M9 3h6M10 3v7L4 19q-1 2 1.7 2h12.6Q21 21 20 19l-6-9V3M8 14h8',
 compass:'M22 12A10 10 0 1 1 2 12a10 10 0 1 1 20 0M16.5 7.5l-2.9 6.1-6.1 2.9 2.9-6.1z',
 play:'M7 4.5c0-1 1-1.5 2-.9l11 7.5a1.1 1.1 0 0 1 0 1.8L9 20.4c-1 .6-2 .1-2-.9z',
 chip:'M6 5h12a1 1 0 0 1 1 1v12q0 1-1 1H6q-1 0-1-1V6q0-1 1-1M9 9h6v6H9zM9 2v3m6-3v3M9 19v3m6-3v3M2 9h3m-3 6h3M19 9h3m-3 6h3',
 factory:'M3 21V4h4l1 9 6-4v4l7-4v12zM7 17h1m4 0h1m4 0h1',
 robot:'M5 21h14M7 21l2-5h4l2 5M12 6a3 3 0 1 1-6 0 3 3 0 1 1 6 0M7 8l2.5 8M12 7l1 9M12 5h6l2 3-9 1M20 8v3l2 2-2 2m0-4-2 2 1 2',
 iot:'M3 9a13 13 0 0 1 18 0M6 12a9 9 0 0 1 12 0M9 15q3-2.9 6 0M13 19a1 1 0 1 1-2 0 1 1 0 0 1 2 0',
 layers:'m12 3 10 5-10 5L2 8zM2 12l10 5 10-5M2 16l10 5 10-5',
 cube:'m12 2 9 5v10l-9 5-9-5V7zM3 7l9 5 9-5M12 12v10M7.5 4.5l9 5',
 close:'M6 6l12 12M6 18 18 6',check:'m4 12 5 5L20 6',
 clock:'M22 12A10 10 0 1 1 2 12a10 10 0 1 1 20 0M12 6v6l4 2',
 down:'m6 9 6 6 6-6',chev:'m9 6 6 6-6 6',
 bolt:'M14 2 4 14h7l-1 8 10-12h-7z', route:'M3 19a2.5 2.5 0 1 0 5 0 2.5 2.5 0 1 0-5 0M16 5a2.5 2.5 0 1 0 5 0 2.5 2.5 0 1 0-5 0M8 19h9a3.5 3.5 0 1 0 0-7H7a3.5 3.5 0 1 1 0-7h9',
 download:'M3 16v4h18v-4M12 3v12M7 10l5 5 5-5',note:'M5 3h10l4 4v14H5zM8 11h8m-8 4h5M14 3v5h5',
 chart:'M4 20v-7m8 7V4m8 16V9',help:'M22 12A10 10 0 1 1 2 12a10 10 0 1 1 20 0M9 9a3 3 0 1 1 5 2c-1 1-2 1-2 3M12 17h.01',copy:'M9 8h11v13H9zM15 5V3H4v13h2',
 reset:'M4 4v6h6M4 10a8 8 0 1 1 1 7',code:'m7 7-5 5 5 5m10-10 5 5-5 5M14 4l-4 16',
 aim:'M21 12a9 9 0 1 0-18 0 9 9 0 1 0 18 0M12 1v6m0 10v6M1 12h6m10 0h6M13 12a1 1 0 1 1-2 0 1 1 0 1 1 2 0',
 save:'M3 3h14l4 4v14H3zM8 3v6h8V3M7 21v-7h10v7',
 plus:'M12 5v14M5 12h14',pulse:'M2 12h5l3-8 4 16 3-8h5',
 wrench:'M21 6a6 6 0 0 1-7.3 7.4L6 21a2.1 2.1 0 0 1-3-3l7.6-7.6A6 6 0 0 1 18 3l-4 4 3 3z'
};
const icon=(key,size=18)=>`<svg class="ico i-${key}" width="${size}" height="${size}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="${paths[key]}"/></svg>`;
const routes={
 embedded:{name:'嵌入式开发',img:0,color:'#aef45c',icon:'chip',desc:'GPIO 读写与 PWM 调光',intro:'把布尔值、循环和计时器变成看得见的电信号。用一个调光器练习控制时序，学会把业务逻辑与硬件引脚分开。',job:'嵌入式软件工程师',base:'布尔逻辑、函数与循环',lab:'PWM 调光实验',blurb:'调节频率和占空比，观察波形与 LED 亮度。',time:8,match:'想写一段程序，让一块电路板按节奏亮灯',reason:'从熟悉的函数和条件判断开始，试着让一次函数调用变成一次电平变化。',keywords:'Arduino 固件 驱动 单片机 MCU C++ 定时器 GPIO LED PWM'},
 industrial:{name:'工业软件开发',img:1,color:'#70afff',icon:'factory',desc:'设备数据采集与监控告警',intro:'把传感器读数接到监控界面，区分当前状态和历史事件。重放一段波动的温度数据，找出重复告警的原因。',job:'工业软件开发工程师',base:'数据结构、状态机与测试',lab:'产线温度告警',blurb:'回放温度曲线，用两条阈值线消除告警抖动。',time:10,match:'想做一个能发现设备异常的生产监控系统',reason:'你熟悉的数据处理、界面设计和测试都能用上。先从一条会反复触发的告警入手。',keywords:'SCADA MES HMI PLC 组态 工控 工业控制 上位机 温控 滞回'},
 robot:{name:'机器人控制',img:2,color:'#ffad59',icon:'robot',desc:'坐标变换与机械臂定位',intro:'从向量和三角函数出发，把关节角度变成末端位置。在平面机械臂上亲手调试角度，再检查一条运动轨迹。',job:'机器人软件工程师',base:'基础三角函数、向量与坐标',lab:'机械臂精准定位',blurb:'调节两个关节，让机械臂末端抵达目标点。',time:12,match:'想让机械臂按给定的位置精确移动',reason:'这条路线能把向量和三角函数直接映射到机械臂的位置。用几次调试就能看到坐标系的作用。',keywords:'运动学 关节 机器人 机械臂 坐标系 轨迹 控制算法'},
 iot:{name:'工业物联网',img:3,color:'#ba95ff',icon:'iot',desc:'MQTT 通信与设备组网',intro:'从熟悉的发布订阅模式出发，为产线和设备设计主题层级。写一条订阅规则，从多台电机的数据中筛出需要的测点。',job:'物联网平台开发工程师',base:'网络基础、字符串与回调',lab:'MQTT 消息路由',blurb:'编写订阅规则，从多条产线筛出目标消息。',time:10,match:'想把许多台设备接入同一个数据平台',reason:'从网络编程和消息队列迁移到设备通信，试着设计一套能兼容新增设备的主题规则。',keywords:'网关 IIoT 边缘计算 MQTT 订阅 通信 网络 消息'}
};
const ids=Object.keys(routes), app=$('#app'), modal=$('#modal');
const key='forgelab.1';
let state=emptyProgress(),memoryOnly=false;
const progressStore=setupProgressStore(key);
function persist(){return progressStore.persist()}
let timer;
function toast(s){const el=$('#toast');el.textContent=s;el.classList.add('show');clearTimeout(timer);timer=setTimeout(()=>{el.classList.remove('show');el.textContent=''},2500)}
function track(loc){recordVisit(loc)}
function progress(id){return moduleLessons(id).filter((_,i)=>state.done[`${id}/${i}`]).length}
function checked(id){return (state.checks[id]||[]).length}
function link(href,label,ic,cl='primary'){return `<a class="btn ${cl}" href="#${href}">${ic?icon(ic,18):''}${label}</a>`}
function action(act,label,ic,cl='secondary',attrs=''){return `<button type="button" class="btn ${cl}" data-act="${act}" ${attrs}>${ic?icon(ic,18):''}${label}</button>`}
function bookmark(id){const on=state.saved.includes(id);return `<button class="bookmark ${on?'on':''}" data-act="bookmark" data-id="${id}" aria-label="${on?'取消收藏':'收藏'}${routes[id].name}" aria-pressed="${on}" title="${on?'取消收藏':'收藏路线'}">${icon('bookmark',18)}</button>`}
function heading(title,aside='',ic=''){return `<div class="section-head"><h2>${ic?icon(ic,24):''}${title}</h2>${aside}</div>`}
function crumbs(links){return `<nav class="crumb" aria-label="当前位置">${links.map(([route,text])=>route?`<a href="#${route}">${text}</a>`:`<span>${text}</span>`).join(icon('chev',15))}</nav>`}
function frame(html,cls=''){app.innerHTML=`<div class="wrap page ${cls}">${html}</div>`}
function hpicture(id){return `<img class="product" src="assets/route-${routes[id].img}.webp" alt="">`}
const nav={home:'学习首页',paths:'学习路线',topics:'专题课',ai:'AI 工坊',labs:'虚拟实验室',floor:'实训中心',projects:'项目工坊'};
const shortNav={home:'首页',paths:'路线',topics:'专题',ai:'AI 工坊',labs:'实验',floor:'实训',projects:'项目'};
function header(type){
 const current=['aicoach','aiml'].includes(location.hash.split('/')[1])&&['study','workshop','fix'].includes(type)?'ai':({docs:'ai',study:'topics',fix:'topics',library:'topics',guide:'topics',workshop:'labs',path:'paths',start:'paths',lesson:'paths',studio:'projects',replay:'projects',lab:'labs',project:'projects',case:'floor',ticket:'floor',capture:'floor',plc:'floor',portfolio:'projects',plan:'paths',glossary:'paths',practice:'me',transfer:'me'})[type]||type;
 $('#header').innerHTML=`<div class="wrap bar"><a class="brand" href="#home" aria-label="工栈 ForgeLab 首页"><img src="assets/logo.svg" width="36" height="36" alt="">ForgeLab <b>工栈</b></a>
 <nav class="nav" aria-label="主导航">${Object.entries(nav).map(([id,label])=>`<a href="#${id}" aria-label="${label}" data-short="${shortNav[id]}" ${current===id?'aria-current="page"':''}>${id==="ai"?icon("spark",16):""}<span>${label}</span></a>`).join('')}</nav>
 <div class="utilities"><button class="search-trigger" aria-label="搜索课程、实验与项目" data-act="search">${icon('search',18)}<span>搜索课程、实验</span><kbd>/</kbd></button>
 <a class="profile ${current==='me'?'active':''}" aria-label="我的学习" title="我的学习" href="#me"><span class="avatar"><svg width="27" height="27" viewBox="0 0 28 28" fill="#192213" aria-hidden="true"><path d="M13 3h2v4h5v2h3v3h2v7h-2v3h-3v2h-4v-3h-4v3H8v-2H5v-3H3v-7h2V9h3V7h5z"/><path fill="#bafb62" d="M8 12h12v6H8z"/><path d="M10 13h2v4h-2zm6 0h2v4h-2z"/></svg></span><span>我的学习</span></a></div></div>`;
}
function pathCard(id){
 const r=routes[id],p=countStage(id);
 return `<article class="path-card" style="--tone:${r.color}"><a href="#path/${id}" class="path-target">
 <div class="cover">${hpicture(id)}</div><div class="card-info">
 <h3>${icon(r.icon,22)}${r.name}</h3><p>${r.desc}</p>
 <div class="meta">${p?`<span class="progress-line"><i style="width:${100*p/7}%"></i></span><b>核心 ${p}/7</b>`:`<span>${icon('book',16)}4 节课</span><span>${icon('flask',16)}1 个实验</span><span>${icon('cube',16)}1 个项目</span>`}</div>
 </div></a>${bookmark(id)}</article>`;
}
const chooseLink=`<button class="link" data-act="choose">${icon('compass',18)}帮我选方向</button>`;
function hero(){
 const c=!!state.last,atCase=state.last==='case',finished=atCase&&state.casework?.done;
 const primary=finished?(studioRecord('industrial')?.all?link('projects','探索更多项目','code'):link('studio/industrial','编写告警程序','code')):c?link(state.last,atCase?'继续联调':'继续学习','play'):link('start/industrial','3 分钟入门挑战','play');
 const secondary=atCase?link('practice/industrial','专项练习','aim','secondary'):c?link('plan','上机任务单','route','secondary'):link('plan','查看上机任务','route','secondary');
 return `<section class="hero"><div class="gridlines"></div><div class="wrap hero-inner">
 <div class="hero-copy"><div class="eyebrow"><i></i>SOFTWARE <span>×</span> HARDWARE</div>
 <h1>用代码，驱动<em>真实世界</em></h1>
 <p>面向软件工程学生的软硬件实践平台。<br>用 AI 辅助编程，在虚拟产线上验证你的代码。</p>
 <div class="actions">${primary}${secondary}</div>${c?`<span class="last-track">${icon('clock',15)} ${finished?'已通过 · ':''}${describeLoc(state.last)}</span>`:''}</div>
 <div class="arm"><img src="assets/hero.webp" fetchpriority="high" alt="带有夹爪的工业机械臂">
 <svg class="hud" viewBox="0 0 600 400" aria-hidden="true"><g fill="none" stroke="#b9fa51" stroke-width="1"><path opacity=".7" stroke-dasharray="4 5" d="M343 111a66 66 0 0 1 95-92M458 245a77 77 0 0 0 105 84"/><path d="M422 64 499 24h63M97 211l59 48h82" opacity=".75"/><g fill="#b9fa51"><circle cx="422" cy="64" r="3"/><circle cx="97" cy="211" r="3"/></g><circle cx="422" cy="64" r="7"/><circle cx="97" cy="211" r="7"/></g></svg>
 <button class="part part1" data-act="joint" aria-label="了解伺服关节">伺服关节 ${icon('plus',13)}</button><button class="part part2" data-act="grip" aria-label="了解末端执行器">末端执行器 ${icon('plus',13)}</button></div>
 <div class="axes" aria-hidden="true"><svg viewBox="0 0 68 64"><g stroke-width="1.35" stroke="currentColor"><path d="M30 16v26l22 11M30 42 10 53" fill="none"/><circle cx="30" cy="42" r="2"/></g><g fill="currentColor"><text x="26" y="12">Z</text><text x="54" y="60">Y</text><text x="1" y="60">X</text></g></svg></div>
 </div></section>`;
}
function home(){
 app.innerHTML=`${hero()}<div class="wrap home">${aiBanner()}${focusPlanCard()}${sessionCard()}${window.Transfer.summary()}
 ${heading('学习路线',`<div class="home-tools"><a class="link" href="#glossary">${icon('book',17)}术语手册</a><a class="link" href="#practice">${icon('aim',17)}专项练习</a>${chooseLink}</div>`,'layers')}<div class="cards">${ids.map(pathCard).join('')}</div>
 ${topicLinks()}
 ${heading('实训中心','<a class="link" href="#floor">排障工单 · '+Object.keys(state.finished).length+'/4</a>','factory')}${floorBanner()}
 ${heading('虚拟实验室',`<div class="home-tools"><a class="link" href="#guide/tools">${icon('pulse',17)}改参数试算</a><a class="link" href="#labs">全部实验 ${icon('flask',17)}</a></div>`,'flask')}
 ${caseCard()}<div class="lab-grid">${ids.map(labRow).join('')}</div>
 ${heading('项目工坊',`<a class="link" href="#projects">全部项目 ${icon('cube',17)}</a>`,'cube')}
 <div class="lab-grid">${ids.map(id=>projectRow(id)).join('')}</div></div>`;
}
function progressBar(num,total){return `<div class="progress-line"><i style="width:${100*num/total}%"></i></div>`}
function label(text,ic='check'){return `<span class="tag ok">${icon(ic,15)}${text}</span>`}
function labRow(id){const r=routes[id];return `<a class="lab-row" href="#lab/${id}" style="--tone:${r.color}"><div class="signal">${previewArt(id)}</div><div><h3>${r.lab}</h3><p>${r.blurb}</p><div class="details">${state.labs[id]?labBadge(id):`<span>${icon('clock',16)}${r.time} 分钟</span>`}<span>${r.name}</span></div></div></a>`}
function projectRow(id){const p=projects[id],r=routes[id];return `<a href="#project/${id}" class="lab-row project-row" style="--tone:${r.color}"><div class="project-icon">${icon(r.icon,26)}</div><div><h3>${p.title}</h3><p>${p.brief}</p><div class="details"><span>${icon('code',16)}Python</span><span>${p.hours} 小时</span><span>${state.review[id]?"审查已通过":"审查 AI 代码"}</span>${checked(id)?label(`验收 ${checked(id)}/4`):''}</div></div></a>`}
function catalog(type){
 const isPaths=type==='paths',isLabs=type==='labs';
 frame(`<div class="page-title"><div><h1>${nav[type]}</h1><p>${isPaths?'从你熟悉的软件知识切入，每条路线都有短课、实验、代码审查和结课项目。':isLabs?'在浏览器里调整参数、观察变化并验证结果。实验使用教学仿真，可选用自己的温度数据。':'直接在浏览器编写 Python，查看测试结果和失败原因。也可下载完整脚本，在本机继续开发。'}</p></div>${isPaths?chooseLink:isLabs?link('capture','导入设备数据','pulse','secondary'):link('portfolio','我的作品','note','secondary')}</div>
 ${isPaths?`<div class="study-nav">${link('plan','上机任务单','route','secondary sm')}${link('glossary','术语手册','book','secondary sm')}${link('practice','专项练习','aim','secondary sm')}${state.plan.length===3?link('path/'+suggestions(state.plan)[0],'上次推荐 · '+routes[suggestions(state.plan)[0]].name,'compass','secondary sm'):''}</div><div class="paths-list">${ids.map(id=>{const r=routes[id];return `<article style="--tone:${r.color}" class="path-option panel">${hpicture(id)}<div><h2><a href="#path/${id}">${r.name}</a></h2><p>${r.intro}</p><div class="details"><span>${icon('code',17)}${r.base}</span><span>${icon('wrench',17)}${r.job}</span></div></div><div class="option-actions">${link(`path/${id}`,progress(id)?`继续学习 · ${progress(id)}/4`:'查看路线',null,'secondary')}${bookmark(id)}</div></article>`}).join('')}</div>`:
 `${isLabs?`<div class="study-nav">${link('guide/tools','改参数试算','pulse','secondary sm')}${link('guide','现场问答','help','secondary sm')}${link('transfer','换题复测','aim','secondary sm')}</div><div class="floor-pair">${caseCard()}<a class="case-card" href="#plc"><div><div class="kicker">PLC 扫描周期</div><h3>传送带分拣工位</h3><p>逐拍核对标签检测、移位和分流动作。</p></div><span class="btn secondary sm">进入工位</span></a></div>`:''}<div class="lab-grid large">${ids.map(id=>isLabs?labRow(id):`<div class="project-tile">${projectRow(id)}${statsLink(id)}</div>`).join('')}</div>${isLabs?'':`<p class="notice">${icon('code')}在线环境使用 Python 3.12，本地使用 Python 3.7 或更高版本。每个项目都提供模拟输入和验收用例。</p>`}`}`);
 if(isPaths||isLabs)$('.page',app).insertAdjacentHTML('beforeend',topicLinks(topicList(),isLabs));
}
function lessonList(id,n=-1){
 return moduleLessons(id).map((c,i)=>`<a class="lesson-link ${i===n?'current':''}" href="#${readPath(id,i)}"><span class="index ${state.done[`${id}/${i}`]?'done':''}">${state.done[`${id}/${i}`]?icon('check',17):i+1}</span><span>${c.title}<small>${c.minutes} 分钟</small></span></a>`).join('');
}
function learningPath(id){
 const r=routes[id],p=progress(id),i=courses[id].findIndex((c,j)=>!state.done[`${id}/${j}`]);
 frame(`${crumbs([['paths','学习路线'],[null,r.name]])}<section class="path-intro panel" style="--tone:${r.color}">${hpicture(id)}<div>
 <div class="badge-title">${icon(r.icon,19)}${r.job}</div><h1>${r.name}</h1><p>${r.intro}</p><div class="actions">
 ${link(nextStage(id).loc+(nextStage(id).title==='审查 AI 代码'?'/review':''),nextStage(id).done?'复习本路线':i<0?nextStage(id).title==='审查 AI 代码'?'审查 AI 代码':!state.labs[id]?'进入实验':'在线编程':p?'继续学习':'开始第一课','play')}${link('start/'+id,window.FirstLab.qualified(id,state.warmups?.[id])?'查看入门记录':'入门挑战','aim','secondary')}${bookmark(id)}</div></div></section>
 ${pathTools(id)}<div class="split route-outline"><section>${heading('课程目录',`<span class="muted">${p} / 4 节已完成</span>`)}<div class="panel lesson-list">${lessonList(id)}</div></section>
 <section>${heading('动手实践')}${labRow(id)}${projectRow(id)}</section></div>${practiceLinks(id)}${topicLinks(topicList().filter(t=>t.track===id))}`);
}


function codeBlock(code){return `<div class="source-code"><button class="copy" title="复制代码" aria-label="复制代码" data-act="copy">${icon('copy')}</button><pre><code>${escapeText(code)}</code></pre></div>`}
function noteBox(text,noteid,holder){return `<label class="notebox"><span>${icon('note')}${text}<small data-note-status>${memoryOnly?'仅本页，关闭前请备份':'自动保存到本机'}</small></span><textarea rows="4" maxlength="20000" data-note="${noteid}" placeholder="${escapeText(holder)}">${escapeText(noteid.includes('/')?state.lessonNotes[noteid]:state.notes[noteid])}</textarea></label>`}
function lesson(id,n){
 const c=moduleLessons(id)[n],t=topicOf(id),r=routes[t?.track||id],qid=id+'/'+n,total=moduleLessons(id).length;
 const experiment=t?'workshop/'+id:'lab/'+id;
 track(readPath(id,n));
 frame(`${crumbs(t?[['topics','专题课'],['path/'+t.track,r.name],[null,`第 ${n+1} 课`]]:[['paths','学习路线'],['path/'+id,r.name],[null,`第 ${n+1} 课`]])}
 <div id="readingbar"></div><div class="with-aside"><aside class="panel sticky"><div class="side-title"><h3>${t?.title||r.name}</h3><div class="subprogress"><span>课程进度</span><span id="learnCount">${progress(id)}/${total}</span></div><div id="learnProgress">${progressBar(progress(id),total)}</div></div>
 <div id="outline">${lessonList(id,n)}</div>
 <div class="side-foot">${link(experiment,'体验配套实验','flask','secondary')}${t?`<a class="link" href="#practice/${id}">专题练习 · 6 题</a><a class="link" href="#fix/${id}">${icon("code",16)}Python 纠错</a>`:''}</div></aside>
 <article class="panel article"><div class="details"><span>${icon('book',17)}第 ${n+1} 课</span><span>${icon('clock',17)}${c.minutes} 分钟</span></div>
 <h1>${c.title}</h1><p class="lead">${c.intro}</p>${t?'':lessonTerms(id,n)}<div class="ai-learn-buttons"><button class="link" id="jumptoq">${icon("aim",16)}跳到练习</button>${askStrip()}</div>
 ${c.sections.map(s=>`<h2>${s.heading}</h2><p>${escapeText(s.text)}</p>${s.code?codeBlock(s.code):''}`).join('')}
 ${guidedRefs(t||{id},n)}${window.GuideDesk.preview(qid)}
 <section class="quiz" id="basicQuiz"></section><details class="extra-practice"><summary>进阶练习 · 工程情境题 <span class="oktext" id="extraMark">${state.advanced[qid]?'已通过':''}</span></summary><section class="quiz" id="advancedQuiz"></section></details>
 ${window.Transfer.keys().includes(qid)?`<div class="tr-invite"><div><b>换数据，再试一次</b><p>用这节课的方法，自己算出一组新数据的结果。</p></div>${link('transfer/'+qid,'换题复测','aim','secondary sm')}</div>`:''}
 ${noteBox('课堂笔记',qid,'记下你的推导、疑问或测试用例…')}
 <div class="advance">${n?link(readPath(id,n-1),'上一课',null,'secondary'):link(t?'topics':'path/'+id,'课程目录','layers','secondary')}${n<total-1?link(readPath(id,n+1),'下一课',null,'secondary'):link(experiment,'进入配套实验','flask','secondary')}</div>
 </article></div>`,'lesson-page');
 attachLesson(id,n);
}
let cleanup;
function lab(id){
 const r=routes[id];track('lab/'+id);
 frame(`${crumbs([['labs','虚拟实验室'],[null,r.name]])}<div class="lab-head"><h1>${r.lab}</h1><span id="labStatus">${labBadge(id)}</span>
 ${action('theory','实验原理','book','secondary sm',`data-id="${id}"`)}</div>
 ${askStrip(3)}${id==='industrial'?`<div class="source-launch"><a class="link" href="#capture">${icon('pulse',18)} 用 CSV 或串口数据回放</a></div>`:''}<div id="experiment"></div><div class="lab-footer"><div><h3>${projects[id].title}</h3><p>${projects[id].brief}</p></div><div class="actions">${link('project/'+id,'进入配套项目','cube','secondary')}${link('replay/'+id,'用代码回放','play','secondary')}</div></div>
 ${heading('回看知识点',`<a class="link" href="#library/${id}">查阅资料 ${icon('chev',16)}</a>`)}<div class="panel workshop-list">${lessonList(id)}</div>`,'lab-page');
 function save(result){state.labs[id]=result;state.last='project/'+id;persist();$('#labStatus').innerHTML=labBadge(id);if(!memoryOnly)toast('实验通过，结果已保存到「我的学习」')}
 cleanup=({robot:window.robotLab,industrial:industrialLab,embedded:embeddedLab,iot:iotLab})[id]($('#experiment'),save,state.labs[id],state.drafts[id],d=>takeLabDraft(id,d));
 if(id==='industrial'||id==='embedded')precisionInputs();
}
function download(name,content,type='text/plain'){
 const blob=new Blob([content],{type:type==='application/zip'?type:type+';charset=utf-8'}),url=URL.createObjectURL(blob),a=document.createElement('a');
 a.href=url;a.download=name;document.body.append(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(url),30000);
}
function focusReview(){
 const box=$('.review',app);
 if(!box)return;
 box.setAttribute('tabindex','-1');
 box.setAttribute('aria-label','审查 AI 代码');
 box.focus({preventScroll:true});
 box.scrollIntoView({block:'start'});
}
function project(id){
 const p=projects[id],r=routes[id];track('project/'+id);
 frame(`${crumbs([['projects','项目工坊'],[null,r.name]])}<div class="page-title"><div><h1>${p.title}</h1><div class="details"><span>${icon('code')}Python 3.7+</span><span>${icon('clock')}${p.hours} 小时</span>${p.tags.map(t=>`<span>${t}</span>`).join('')}</div></div></div>
 <div class="project-layout"><article class="panel article"><h2>项目任务</h2><p>${escapeText(p.goal)}</p>${id==='robot'?'<p class="muted">这个项目的第二杆长 80 mm，比实验中的连杆短 10 mm，计算时请使用脚本里的参数。</p>':''}
 <div class="actions">${link('studio/'+id,'在线编程','code')}${link('replay/'+id,'场景联调','play','secondary')}${action('starter','下载起步代码','download','secondary',`data-id="${id}"`)}${link('lab/'+id,'先做配套实验','flask','secondary')}</div>
 <details><summary>查看起步代码 · ${p.filename}</summary>${codeBlock(p.starter)}</details>
 ${askStrip(2)}${reviewBlock(id)}<h2>实现与验收</h2><p class="muted">编程测试会自动记录结果。下面的清单用于自测和补充验收，逐项勾选即可。</p>
 ${p.steps.map((s,i)=>`<section class="step"><h3>${i+1}. ${escapeText(s.title)}</h3><p>${escapeText(s.text)}</p>
 <label><input type="checkbox" data-pid="${id}" value="${i}" ${(state.checks[id]||[]).includes(i)?'checked':''}><span>${escapeText(s.check)}</span></label></section>`).join('')}
 <details><summary>查看参考实现</summary><p>可以用相同的样本测试两份代码，比较边界条件与错误输出。</p>${action('solution','下载参考实现','download','secondary sm',`data-id="${id}"`)}${codeBlock(p.solution)}</details>
 ${noteBox('项目复盘',id,p.reflection)}<p class="reflection">${p.reflection}</p></article>
 <aside class="panel sticky project-side">${link('portfolio/'+id+'/project','整理作品','note','secondary sm')}${link('docs/'+id,'工程文档','note','secondary sm')}<h3>项目记录</h3>${statsLink(id)}<div id="checks">${projectProgress(id)}</div><button class="review-jump" data-act="review">${icon("code",17)}审查 AI 代码</button><h3>作品集清单</h3><ul>${p.deliverables.map(d=>`<li>${d}</li>`).join('')}</ul>
 ${action('report','导出项目记录','download','primary',`data-id="${id}"`)}<p>Markdown 格式，包含实验结果、验收进度和复盘笔记。</p></aside></div>`,'project-page');
 setupReview(id);if(location.hash.endsWith("/review"))requestAnimationFrame(focusReview);
}
function projectProgress(id){return `<div class="subprogress"><span>${checked(id)===4?'自测完成':'自测进度'}</span><span>${checked(id)} / 4</span></div>${progressBar(checked(id),4)}`}
function learningDigest(){
 const units=[...ids,...topicList().map(t=>t.id)];
 const total=units.reduce((n,id)=>n+moduleLessons(id).length,0);
 const waiting=new Set(reviewQuizKeys()),assisted=Object.keys(state.assisted).length;
 const table=[],reviews=[];
 for(const unit of units){
    let basic=0,advanced=0,submissions=0,errors=0,left=0;
    moduleLessons(unit).forEach((lesson,n)=>{
      const section=unit+'/'+n;
      basic+=Number(!!state.done[section]);
      advanced+=Number(!!state.advanced[section]);
      for(let i=0;i<2;i++){
        const key=section+'/'+i,[count,wrong]=state.attempts[key]||[0,0];
        submissions+=count;errors+=wrong;
        if(waiting.has(key)){
          left++;
          const label=[state.missed[key]?'曾答错':'',state.assisted[key]?'已看解析，待独立重做':''].filter(Boolean).join(' · ');
          reviews.push(`- [ ] ${moduleName(unit)} · ${lesson.title} · ${i?'进阶':'基础'} · ${label}`);
        }
      }
    });
    const n=moduleLessons(unit).length;
    table.push(`| ${moduleName(unit)} | ${basic}/${n} | ${advanced}/${n} | ${submissions} | ${errors} | ${left} |`);
 }
 const rows=['# 工栈 ForgeLab · 学习记录',`完成 ${Object.keys(state.done).length} / ${total} 节课，进阶题通过 ${Object.keys(state.advanced).length} / ${total}。目前有 ${waiting.size} 道题待复习，其中 ${assisted} 道看过解析。`,
    `| 路线或专题 | 基础 | 进阶 | 提交次数 | 答错次数 | 待复习题数 |\n|---|---:|---:|---:|---:|---:|\n${table.join('\n')}`,
    '答错次数包含重复提交。查看解析会加入待复习清单，不算答错。这里仅记录学习过程，换设备恢复进度请使用 JSON 备份。',
    '## 下次复习',reviews.join('\n')||'暂无待复习题目。','## 上机任务单',
    ids.map(id=>{
       const list=itinerary(id),next=list.find(v=>!v.done);
       return `- ${routes[id].name} · ${list.filter(v=>v.done).length}/${list.length} 项 · ${next?'下一步 '+next.title:'已完成'}${list.some(v=>v.historical)?' · 含历史通过记录，当前实验配置待验收':''}`;
    }).join('\n')];
 rows.push(window.Transfer.report());
 for(const id of window.FirstLab.keys){
   const data=state.warmups[id];
   if(!data)continue;
   rows.push(window.FirstLab.report(id,data)||`## 入门挑战 · ${window.FirstLab.cases[id].short}\n\n完成 ${data.stage} / 3 步，待继续。`);
 }
 return rows.join('\n\n');
}
function report(id){
 const p=projects[id],r=routes[id];
 return `# ${p.title}\n\n工栈 ForgeLab · ${r.name}\n\n## 项目目标\n\n${p.goal}\n\n## 实验记录\n\n${r.lab}\n\n${typeof labHistorical==='function'&&labHistorical(id)?'历史通过记录，当前设置待重验。\n':''}${state.labs[id]||'尚未完成实验'}\n\n## 代码审查\n\n${reviews[id].title} · ${state.review[id]?"已找到反例并通过 5 项测试":"未完成"}\n\n## 项目验收（自测）\n\n${p.steps.map((s,i)=>`- [${(state.checks[id]||[]).includes(i)?'x':' '}] ${s.title} · ${s.check}`).join('\n')}\n\n## 提交物\n\n${p.deliverables.map(t=>`- ${t}`).join('\n')}\n\n## 复盘\n\n${p.reflection}\n\n${state.notes[id]||'尚未填写'}\n\n## 课堂笔记\n\n${courses[id].map((c,i)=>state.lessonNotes[`${id}/${i}`]?`### ${c.title}\n\n${state.lessonNotes[`${id}/${i}`]}\n`:'').filter(Boolean).join('\n')||'暂无笔记'}\n${detailReport(id)}\n\n## 排障工单\n\n${state.finished[id]||'未结单'}\n\n## 自定义测试\n\n${window.benchReport?.(id)||'未记录'}\n\n${reflectionText(id)}${topicReport(id)}\n\n## 工程文档\n\n${state.docs[id]?.summary||'待整理'}`;
}
function me(){dashboard()}
function dialog(title,body,cls=''){
 modal.className=cls;
 modal.innerHTML=`<div class="modal-title"><h2>${title}</h2><button class="close" aria-label="关闭" data-act="close">${icon('close',23)}</button></div>${body}`;
 if(!modal.open)modal.showModal();modal.scrollTop=0;
}
function choose(){assessment()}
function search(){
 const index=ids.flatMap(id=>{const r=routes[id];return [[`path/${id}`,r.name,'学习路线',r.keywords+' '+r.intro],...courses[id].map((c,i)=>[`lesson/${id}/${i}`,c.title,r.name,c.intro+' '+c.sections.map(s=>s.heading+' '+s.text).join(' ')]),[`lab/${id}`,r.lab,'虚拟实验室',r.blurb+' '+r.name],[`project/${id}`,projects[id].title,'项目工坊',projects[id].goal+' '+projects[id].tags.join(' ')+' '+r.name+' 审查 AI 代码']]});
 index.push(['floor','实训中心','实训','生产线 现场 工单'],['plc','传送带分拣工位','PLC 实验','工业软件 自动化 分拣 移位 时序 扫描周期'],['capture','温度采集台','设备数据','Arduino 采集 串口 日志 CSV 温度 开发板'],['plan','上机任务单','路线','新手 任务 入门 第一次 学习计划'],...ids.map(id=>['ticket/'+id,ticketData[id].title,'排障工单',routes[id].name+' '+ticketData[id].brief]),...ids.map(id=>['portfolio/'+id,projects[id].title+' · 作品','作品集',routes[id].name+' 导出 报告 作品集']),...ids.map(id=>['studio/'+id+'/bench',projects[id].title+' · 自测','自测',routes[id].name+' 自定义 回归测试 用例']));
 index.push(['case','冷却泵产线联调','综合实验','寄存器 温度 断流 MQTT 数据质量 告警 报警 监控'],['practice','专项练习','练习','刷题 进阶'],['practice/mistakes','错题本','复习','重做 练习'],...ids.map(id=>['studio/'+id,projects[id].title+' · 在线编程','Python',routes[id].name+' '+projects[id].tags.join(' ')]),...termIndex().map(t=>['glossary/'+t.id+'/'+t.n+'-'+t.i,t.name,'术语',t.meaning+' '+t.example]));
 index.push(...ids.map(id=>['replay/'+id,window.SceneRun.scenarios[id].title,'场景联调',routes[id].name+' Python 场景回放 验证 联调 代码 '+window.SceneRun.scenarios[id].fn]));
 index.push(...window.FirstLab.keys.map(id=>{const c=window.FirstLab.cases[id];return ['start/'+id,c.name,'入门挑战',`${c.short} ${c.label} ${c.scene} ${c.param} 新手 动手 体验 调参`] }));
 index.push(...ids.map(id=>['docs/'+id,routes[id].name+' · 工程文档','工程文档',projects[id].title+' 验收 需求矩阵 用例测试 追溯 导出实验报告']));
 index.push(...window.GuideDesk.searchRows(),...topicSearch(),['ai','AI 工坊','AI','提问 ChatGPT 大模型 学习 助教 代码审查 训练'],['docs','工程文档工作台','文档','规范 需求 测试 追溯矩阵 Markdown 接口 验证报告']);
 index.push(['transfer','换题复测','复习','举一反三 填空 数值 手算 间隔练习 间隔复测 复习日历 复测题库 到期'],['me','我的学习','学习记录','学习进度 错题本 本机 备份 恢复 导入 导出 里程碑 学习报告 Markdown 导出学习报告'],['updates','版本记录','更新','新功能 版本 更新']);
 openCatalogSearch(index);
}
function theory(id){
 const r=routes[id];
 const txt={robot:'第二杆的方向要叠加肩角和肘角。分别把两根杆投影到水平轴和竖直轴，再把投影相加，就得到末端的坐标。',embedded:'PWM 把每个周期分成高电平和低电平两段。占空比是高电平时间占整个周期的比例。在理想的 3.3 V 数字输出中，平均电压等于 3.3 V 乘以占空比。',industrial:'过热时进入告警状态，只有降到更低的恢复阈值才退出。在两条线之间，状态保持不变。同一个温度读数可能对应不同的状态，取决于之前的温度。',iot:'MQTT 的主题用斜杠划分层级。订阅过滤器中的 + 可以匹配任意一层，# 可以匹配零层或更多层，必须独占最后一层。匹配区分大小写。若过滤器首层为 + 或 #，就不会匹配以 $ 开头的主题。例如 +/status 匹配不了 $SYS/status，可改用 $SYS/+。'};
 dialog(r.lab,`<p>${txt[id]}</p><p class="muted">${id==='industrial'?'这里可以回放示例或从采集台导入的读数，告警结果只在本机演示。':'本页使用模拟数据。'}实验不会向真实设备下发控制指令。</p><div class="actions">${action('close','继续实验','play','primary')}${link('lesson/'+id+'/2','阅读配套课程','book','secondary')}</div>`);
}
function part(joint){
 dialog(joint?'伺服关节':'末端执行器',`<p>${joint?'控制器给出目标角度，编码器测出当前角度，两者的差值会反馈给驱动器。你可以先在平面模型中观察关节角度如何改变夹爪的位置。':'夹爪是机械臂末端的工作工具。关节决定夹爪去哪里，夹爪自身负责开合。在定位实验里，你要让末端的标记点落在目标圈内。'}</p><div class="actions">${link('lab/robot','体验机械臂定位','play')}${link('path/robot','学习机器人控制','book','secondary')}</div>`);
}
async function copy(btn){
 const s=$('code',btn.parentElement).textContent;
 try{await navigator.clipboard.writeText(s);toast('代码已复制')}catch{const range=document.createRange();range.selectNodeContents($('code',btn.parentElement));const sel=getSelection();sel.removeAllRanges();sel.addRange(range);toast('代码已选中，按 Ctrl / ⌘ + C 复制')}
}
document.addEventListener('click',e=>{
 if(e.target.closest('a[href^="#"]')&&modal.open)modal.close();
 const b=e.target.closest('[data-act]');if(!b)return;
 const {act,id}=b.dataset;
 switch(act){
  case 'skip':app.focus({preventScroll:true});app.scrollIntoView({block:'start'});break;
  case 'close':modal.close();break;
  case 'search':search();break;
  case 'coach':tutorAsk();break;
  case 'diagnostic':diagnostic();break;
  case 'prepare':aiKit(+id||0);break;
  case 'sourcepin':toggleSource(b,id);break;
  case 'review':focusReview();break;
  case 'choose':choose();break;
  case 'term':termDialog(id,b.dataset.n,b.dataset.t);break;
  case 'backup':outputBackup();break;
  case 'restore':importProgress();break;
  case 'undo':undoRestore();break;
  case 'joint':case 'grip':part(act==='joint');break;
  case 'theory':theory(id);break;
  case 'bookmark':{
   const on=state.saved.includes(id);
   state.saved=on?state.saved.filter(s=>s!==id):state.saved.concat(id);persist();
   if(location.hash==='#me')me();else{const holder=b.parentElement;b.outerHTML=bookmark(id);$('.bookmark',holder).focus({preventScroll:true})}
   toast(on?'已取消收藏':'已添加到「我的学习」');break;
  }
  case 'starter':case 'solution':download((act==='solution'?'solution_':'')+projects[id].filename,projects[id][act]);break;
  case 'bundle':window.ProjectBundle.open(id);break;
  case 'report':download(projects[id].title+'_项目记录.md',report(id),'text/markdown');break;
  case 'export':download('ForgeLab_学习记录.md',learningDigest()+'\n\n---\n\n'+ids.map(report).join('\n\n---\n\n')+'\n\n## 冷却泵产线联调\n\n'+(state.casePass&&!state.casework?.done?'历史已通过，当前待验收。':'')+(state.casePass||state.casework?.summary||'暂无记录')+'\n\n## 传送带分拣工位\n\n'+(state.plcPass&&!state.plc?.done?'历史已通过，当前待验收。':'')+(state.plcPass||'暂无记录')+'\n\n# 课程进度\n\n'+ids.map(i=>`## ${routes[i].name}\n\n`+courses[i].map((c,n)=>`- [${state.done[i+'/'+n]?'x':' '}] ${c.title}`).join('\n')).join('\n\n'),'text/markdown');break;
  case 'copy':copy(b);break;
 }
});
document.addEventListener('input',e=>{
 const note=e.target.dataset.note;
 if(note){(note.includes('/')?state.lessonNotes:state.notes)[note]=e.target.value;persist()}
});
document.addEventListener('change',e=>{
 const id=e.target.dataset.pid;
 if(id){state.checks[id]=$$('input[data-pid]:checked').map(c=>Number(c.value));persist();$('#checks').innerHTML=projectProgress(id);if(checked(id)===4)toast('项目自测完成，可以导出记录了')}
});
document.addEventListener('keydown',e=>{
 if(modal.open||e.isComposing||e.altKey||e.target.isContentEditable||['INPUT','TEXTAREA','SELECT'].includes(e.target.tagName))return;
 if((e.key==='/'&&!e.ctrlKey&&!e.metaKey)||((e.ctrlKey||e.metaKey)&&e.key.toLowerCase()==='k')){e.preventDefault();search()}
});
modal.addEventListener('click',e=>{if(e.target===modal){const r=modal.getBoundingClientRect();if(e.clientX<r.left||e.clientX>r.right||e.clientY<r.top||e.clientY>r.bottom)modal.close()}});
function render(event){
 if(modal.open)modal.close();$('#toast').classList.remove('show');$('#toast').textContent='';if(cleanup){cleanup();cleanup=null}
 let [type,id,n]=location.hash.slice(1).split('/');
 if(!['guide','paths','start','replay','transfer','labs','projects','me','path','project','lab','lesson','studio','case','practice','glossary','updates','ticket','plan','portfolio','capture','plc','floor','topics','study','library','workshop','fix','ai','docs'].includes(type)||(['study','workshop','fix'].includes(type)&&!topicOf(id))||(type==='study'&&!/^[0-2]$/.test(n))||(['start','replay','path','project','lab','lesson','studio','ticket'].includes(type)&&!ids.includes(id))||(type==='lesson'&&!/^[0-3]$/.test(n)))type='home';
 header(type);
 if(type==='home')home();
 else if(type==='start')firstLabPage(id);
 else if(type==='transfer')window.Transfer.keys().includes(id+'/'+n)?transferExercise(id,+n):transferShelf();
 else if(type==='ai')aiHub();
 else if(type==='docs')docsPage(ids.includes(id)?id:aiDirection());
 else if(type==='topics')topicCatalog();
 else if(type==='workshop')workshop(id);
 else if(type==='fix')repairPage(id);
 else if(type==='study')lesson(id,Number(n));
 else if(type==='guide')window.GuideDesk.show(id);
 else if(type==='library')readingRoom(id,n);
 else if(type==='me')me();
 else if(type==='floor')floor();
 else if(type==='capture')capturePage();
 else if(type==='plan')planPage(ids.includes(id)?id:null);
 else if(type==='portfolio')portfolioPage(ids.includes(id)?id:currentDirection(),n);
 else if(type==='ticket')ticket(id);
 else if(type==='plc')plcPage();
 else if(type==='glossary')glossary(id,n);
 else if(type==='practice')practice(id,n);
 else if(type==='case')runCommission();
 else if(type==='updates')changesPage(id);
 else if(type==='path')learningPath(id);
 else if(type==='project')project(id);
 else if(type==='studio')studio(id);
 else if(type==='replay')replayPage(id);
 else if(type==='lab')lab(id);
 else if(type==='lesson')lesson(id,Number(n));
 else catalog(type);
 document.title=(type==='home'?'软硬件协同学习平台':$('h1',app).textContent)+' · 工栈 ForgeLab';
 if(event?.type==='hashchange'&&!modal.open)app.focus({preventScroll:true});
 window.scrollTo(0,0);if(type==='lesson'||type==='study')restorePlace(id,+n);
}
window.addEventListener('hashchange',render);
render();

