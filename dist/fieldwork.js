
'use strict';
function conveyorArt(){
 return `<svg class="belt-art" viewBox="0 0 508 230" aria-hidden="true">
 <defs>
 <pattern id="fgrid" width="23" height="23" patternUnits="userSpaceOnUse"><path d="M0 23V0H23" stroke="#839096" opacity=".17" fill="none"/></pattern>
 <pattern id="fr" width="15" height="20" patternUnits="userSpaceOnUse" patternTransform="skewX(-30)"><path fill="url(#frg)" d="M0 0H13V20H0z"/></pattern>
 <linearGradient id="frg"><stop stop-color="#353b41"/><stop offset=".45" stop-color="#737f87"/><stop offset=".9" stop-color="#41474d"/></linearGradient>
 <linearGradient id="fs" x2="0" y2="1"><stop stop-color="#c1fe5b" stop-opacity=".52"/><stop offset=".9" stop-color="#adff60" stop-opacity=".06"/></linearGradient>
 <g id="fpack"><path fill="currentColor" stroke="#0007" d="M0 0h58l20-31v-48H20L0-48z"/><path fill="#fff4" d="M0-48l20-31h58L58-48Z"/><path fill="#0005" d="M58 0v-48l20-31v48Z"/><path fill="#ffffff75" d="M24-31v-17l20-31h11L35-48v17Z"/><path fill="#fff" opacity=".88" d="M6-19h30v12H6z"/><path stroke="#31353a" stroke-width="2" d="M9-16v6m4-6v6m2-6v6m5-6v6m4-6v6m5-6v6m3-6v6"/></g>
 </defs>
 <path fill="url(#fgrid)" d="M0 0H508V230H0z"/>
 <path fill="#59646b" d="M44 163v49h14v-49m313 0v49h14v-49m64-101v99h10V62z"/>
 <path d="M28 146l46-79h401l-46 79Z" fill="url(#fr)" stroke="#96a1a8" stroke-width="2"/>
 <path d="M28 146h401v26H28Z" fill="#424a50" stroke="#8e99a0"/>
 <path d="M429 146l46-79v25l-46 80Z" fill="#262b2e" stroke="#616a72"/>
 ${[40,98,156,214,272,330,388,417].map(x=>`<circle cx="${x}" cy="159" r="4" stroke="#97a3a9" fill="#23282b"/>`).join('')}
 <path d="M97 149h61m14 0h24m12 0h54" stroke="#d5fc80" stroke-width="3"/>
 <path d="M209 65v-51h20v51m-16-36h29v-9h-29" fill="#6d777c" stroke="#aeb5be"/>
 <use href="#fpack" x="75" y="134" color="#67a5f0"/><use href="#fpack" x="203" y="134" color="#ff9947"/><use href="#fpack" x="329" y="134" color="#67a5f0"/>
 <path d="M174 53h52v92h-52z" fill="url(#fs)"/><path d="M176 54v89m48-89v89" stroke="#c4fa5e" stroke-dasharray="4 4"/>
 <path d="M172 53l23-39h37l-21 39Z" fill="#dde3e7"/><rect x="158" y="41" rx="5" width="58" height="29" stroke="#bac4cc" fill="#394046"/><path d="M167 60h39" stroke="#bcf751" stroke-width="4"/>
 <path d="M139 34h-30L94 19H58m111 164h155" stroke="#8d999e" fill="none" stroke-dasharray="3 3"/>
 <g font-family="monospace" font-size="13" fill="#cbd1d5"><text x="54" y="38">I0.1</text><text x="186" y="207" letter-spacing="2">PLC  /  SORT</text></g></svg>`;
}
function ticketCard(id){
 const t=ticketData[id],r=routes[id];
 return `<a href="#ticket/${id}" class="order-link panel" style="--tone:${r.color}"><div class="section-row"><span class="tiny-path">${icon(r.icon,19)} ${r.name}</span><small>${state.finished[id]?'已结单':state.orders[id]?'继续排查':'待排查'}</small></div><h3>${escapeText(t.title)}</h3><p>${escapeText(t.brief)}</p></a>`;
}
function floorBanner(){
 return `<a class="factory-cover panel" href="#plc"><div><div class="kicker">${icon('factory',17)} PLC 控制实验</div><h2>传送带分拣工位</h2><p>传感器读到了橙色标签，分流口却推走了下一件货。单步运行传送带，找出两个动作之间的时间差。</p><span class="btn primary sm">${icon('play',16)}${state.plcPass?'复盘分拣':state.plc?'继续调试':'进入工位'}</span></div>${conveyorArt()}</a>`;
}
function floor(){
 frame(`<div class="page-title"><div><h1>实训中心</h1><p>第一次来可以从一张排障工单入手。熟悉信号和时序后，再做整套工位的联调。</p></div>${link('plan','上机任务单','route','secondary')}</div>
 ${floorBanner()}<div class="floor-pair">${caseCard()}<a class="case-card edge-card" href="#capture"><div class="case-diagram">${icon('pulse',24)}</div><div><div class="kicker">设备数据 · CSV / 串口</div><h3>温度采集台</h3><p>连上开发板，或用示例日志练习清洗数据、回放告警。</p></div><span class="btn secondary sm">采集数据</span></a></div>
 ${heading('排障工单',`<small>已完成 ${Object.keys(state.finished).length} / 4</small>`,'wrench')}<div class="lab-grid">${ids.map(ticketCard).join('')}</div>`,'floor-page');
}
function ticket(id){
 const t=ticketData[id],r=routes[id];track('ticket/'+id);
 frame(`${crumbs([['floor','实训中心'],[null,'排障工单']])}<div class="lab-head"><h1>${escapeText(t.title)}</h1><span id="ticketBadge">${state.finished[id]?label('已结单'):''}</span></div>
 <div id="orderMount"></div><div class="lab-footer"><div><h3>${r.name}</h3><p>结单后，排障记录会同步到这条路线的作品页。</p></div><div class="actions">${link('portfolio/'+id+'/route','整理作品','note','secondary sm')}${link('plan/'+id,'上机任务单','route','secondary sm')}</div></div>`,'lab-page');
 cleanup=window.ticketLab($('#orderMount'),id,state.orders[id]||null,d=>{
  state.orders[id]=d;if(d?.done){state.finished[id]=d.summary;$('#ticketBadge').innerHTML=label('已结单')}persist();
 });
}
function plcPage(){
 track('plc');
 frame(`${crumbs([['floor','实训中心'],[null,'PLC 控制实验']])}<div class="lab-head"><h1>传送带分拣工位</h1><span id="sortBadge">${state.plcPass?(state.plc?.done?label('已通过'):'<span class="tag">历史已通过 · 当前待验收</span>'):''}</span></div><div id="sortMount"></div>
 <div class="lab-footer"><div><h3>下一项实训</h3><p>试着把同样的时序分析方法用到冷却泵故障排查中。</p></div><div class="actions">${link('case','冷却泵联调','flask','secondary sm')}${link('portfolio/industrial/route','整理作品','note','secondary sm')}</div></div>`,'lab-page');
 cleanup=window.sortingLab($('#sortMount'),state.plc||null,d=>{state.plc=d;if(d?.done)state.plcPass=d.summary;$('#sortBadge').innerHTML=d?.done?label('已通过'):state.plcPass?'<span class="tag">历史已通过 · 当前待验收</span>':'';persist()});
}
function currentDirection(){
 if(ids.includes(state.focus))return state.focus;
 for(const loc of [state.last,...(state.history||[])]){
   const [kind,id]=(loc||'').split('/');
   if(ids.includes(id))return id;
   const t=topicOf(id);
   if(t&&ids.includes(t.track))return t.track;
   if(kind==='capture')return 'embedded';
   if(kind==='case'||kind==='plc')return 'industrial';
 }
 return suggestions(state.plan)[0] || 'industrial';
}
function itinerary(id){
 const data=stages(id);
 const a=data.map((v,i)=>({...v,loc:v.loc+(i===5?'/review':''),type:i<4?'课 '+(i+1):['实验','审查','开发'][i-4],
 time:i<4?courses[id][i].minutes+' 分钟':i===4?routes[id].time+' 分钟':i===5?'10 分钟':projects[id].hours+' 小时'}));
 if(typeof labHistorical==='function'&&labHistorical(id))a[4].historical=true;
 a.splice(5,0,{title:ticketData[id].title,type:'排障',loc:'ticket/'+id,time:ticketData[id].minutes+' 分钟',done:!!state.finished[id]});
 const scope=completionScope(id);
 a.push({title:scope?'查看已导出作品':state.portfolios[id]?.exported?'核对并重新导出作品':'整理复盘并导出作品',type:'作品',time:'10 分钟',loc:'portfolio/'+id+'/'+(scope||'route'),done:!!scope});
 return a;
}
function planPage(id){
 id=id||currentDirection();
 const r=routes[id],steps=itinerary(id),n=steps.filter(s=>s.done).length,next=steps.find(s=>!s.done),enrolled=state.focus===id;
 frame(`${crumbs([['paths','学习路线'],[null,'上机任务单']])}<div class="page-title"><div><h1>上机任务单</h1><p>每次完成一项。短课答对随堂题、实验通过验收后，对应任务会自动打勾。</p></div>${chooseLink}</div>
 <nav aria-label="选择任务方向" class="direction-pills">${ids.map(i=>`<a href="#plan/${i}" ${i===id?'aria-current="page"':''}>${routes[i].name}</a>`).join('')}</nav>
 <div class="plan-map"><section class="panel plan-intro" style="--tone:${r.color}">${hpicture(id)}<div><div class="kicker">${r.job}</div><h2>${projects[id].title}</h2><p>${workSkills[id][3]}</p>
 <div class="section-row"><strong>${Math.round(100*n/steps.length)}%</strong><small>${n} / ${steps.length} 项 · 含排障和作品</small></div>${progressBar(n,steps.length)}
 <div class="actions">${link(next?.loc||steps.at(-1).loc,n?(next?'继续任务':'查看作品'):'从第一课开始','play')}<button class="link" id="focusPlan">${icon(enrolled?'check':'bookmark',16)}${enrolled?'取消主修':'设为主修'}</button></div><a class="link plan-warmup" href="#start/${id}">${icon('aim',17)}${window.FirstLab.qualified(id,state.warmups?.[id])?'查看入门挑战记录':'先体验 3 分钟入门挑战'}</a></div></section>
 <div><div class="panel plan-steps">${steps.map(s=>`<a href="#${s.loc}" class="${s.historical?'history':s.done?'complete':next===s?'current':''}"><span>${s.historical?'曾通过':s.done?icon('check',17):s.type}</span><b>${s.title}${s.historical?'<em class="plan-history">当前配置待验收</em>':''}</b><small>${s.time}</small></a>`).join('')}</div><p class="plan-note">7 项核心任务加上排障和作品，共 9 项。${steps.some(s=>s.historical)?'任务进度保留过去的通过记录。实验参数已变化，请重新验证后再引用结果。':''}编程项目可用在线测试或四项本地自测验收，分别记录。入门挑战与进阶练习选做。</p></div></div>`,'plan-page');
 $('#focusPlan').onclick=()=>{state.focus=enrolled?'':id;persist();planPage(id);if(!memoryOnly)toast(enrolled?'已取消主修，进度保留':'已将'+r.name+'设为主修')};
}
function focusPlanCard(){
 const id=state.focus;if(!id)return '';
 const steps=itinerary(id),n=steps.filter(s=>s.done).length,s=steps.find(s=>!s.done);
 return `<div class="pinned-plan panel"><a href="#plan/${id}"><span>${icon(routes[id].icon,18)} 主修 · ${routes[id].name}</span><b>${n} / 9 项</b></a>${progressBar(n,9)}<a href="#${s?.loc||steps.at(-1).loc}">${s?'下一项 · '+s.title:'已完成 · 查看作品'}</a></div>`;
}

