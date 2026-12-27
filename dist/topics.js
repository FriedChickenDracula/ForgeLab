
'use strict';
function topicList(){return [...(typeof aiTopics==='function'?aiTopics():[]),window.topicMES,window.topicCAN,window.topicPI,window.topicADC,window.topicIK,window.topicMODBUS]}
function topicOf(id){return topicList().find(t=>t.id===id)}
function moduleLessons(id){return topicOf(id)?.lessons||courses[id]}
function moduleName(id){return topicOf(id)?.title||routes[id].name}
function readPath(id,n){return (topicOf(id)?'study/':'lesson/')+id+'/'+n}
function firstLesson(t){return Math.max(0,t.lessons.findIndex((c,i)=>!state.done[t.id+'/'+i]))}
function topicHistorical(t){return !!state.topicPass[t.id]&&t.currentPass?.(state.topicDraft[t.id])===false}
function topicNext(t){return progress(t.id)<t.lessons.length?readPath(t.id,firstLesson(t)):state.topicPass[t.id]&&!topicHistorical(t)?'practice/'+t.id:'workshop/'+t.id}
function topicInfo(t){
 const read=t.lessons.reduce((n,c)=>n+c.minutes,0),p=progress(t.id);
 return [read,p,!!state.topicPass[t.id],p===3?'复习课程':p?'继续学习':'开始学习'];
}
function topicTint(t){return ({aicoach:'#c8f66f',aiml:'#7de4cb',mes:'#9ec2ff',pi:'#ffb671',can:'#c2f76d',adc:'#65dfc9',ik:'#bca6fc',modbus:'#7acfff'})[t.id]}
function scopeDrawing(t){
 if(['aicoach','aiml'].includes(t.id))return aiArt(t.id);
 const dot=(x,y,r=3)=>`<circle cx="${x}" cy="${y}" r="${r}" fill="currentColor" stroke="none"/>`;
 const rect=(x,y,w,h,fill=false)=>`<rect x="${x}" y="${y}" width="${w}" height="${h}" rx="3" fill="currentColor" fill-opacity="${fill?.26:.05}"/>`;
 const art={
 mes:`<path d="M47 50H74M74 24V76M74 24H99M74 76H99M141 24H165V50H191M141 76H165V50"/>${[[7,39],[98,13],[98,65],[191,39]].map(([x,y],i)=>rect(x,y,42,22,i===3)+dot(x+9,y+11)+`<path d="M${x+17} ${y+9}h17m-17 5h12" opacity=".6"/>`).join('')}`,
 can:`<g stroke-dasharray="3 5" opacity=".45"><path d="M98 7V94M123 7V94"/></g><rect x="98" y="6" width="25" height="88" fill="currentColor" fill-opacity=".14" stroke="none"/><path d="M5 34H23V13H72V34H123V13H199V34H235M5 78H23V57H72V78H98V57H148V78H172V57H235"/>${dot(98,34,4)}${dot(98,57,4)}`,
 pi:`<path d="M4 34H236M161 8V92" stroke-dasharray="5 5" opacity=".58"/><path d="M4 90Q54 83 77 63T161 49C164 63 192 63 236 55" opacity=".45"/><path d="M4 90C27 90 35 10 68 17S96 41 117 35S136 34 161 34C168 68 180 43 189 38S210 34 236 34" stroke-width="2.5"/>${dot(68,17,4)}${dot(161,34)}`,
 adc:`<path opacity=".55" d="M0 50 Q30 -24 60 50 T120 50T180 50T240 50"/>${Array.from({length:17},(_,j)=>{const x=15*j,y=Math.round(50-37*Math.sin(j*Math.PI/4));return `<path d="M${x} 50V${y}" opacity=".55"/>`+dot(x,y)}).join('')}<path d="M0 50H240" stroke-dasharray="2 4"/>`,
 ik:`<path d="M21 85H201M49 94V5M185 12V85M49 13H185" stroke-dasharray="3 6" opacity=".55"/><path d="M49 85Q51 54 76 54M49 85L139 83L185 13" opacity=".5"/><path d="M49 85L106 16L185 13" stroke-width="6"/>${[[49,85],[106,16],[139,83],[185,13]].map(([x,y])=>`<circle cx="${x}" cy="${y}" r="7" fill="#181b21"/>`+dot(x,y)).join('')}<path d="M175 13H195M185 3V23"/>`,
 modbus:`${[0,1,2,3].map((i)=>rect(6+i*59,11,50,27,i<2)+rect(6+i*59,65,50,24,i>=2)+`<text x="${31+i*59}" y="30" font-size="15" text-anchor="middle" font-family="monospace" fill="currentColor" stroke="none">${['01','F4','00','03'][i]}</text>`).join('')}<path d="M60 38C60 53 180 49 180 65M180 38C180 53 60 49 60 65M54 59L60 65L66 59M174 59L180 65L186 59"/>`
 }[t.id];
 return `<svg class="scope-draw" viewBox="-5 0 250 100" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linejoin="round" stroke-linecap="round" aria-hidden="true">${art}</svg>`;
}
function topicLinks(list=topicList(),lab=false){
 const aside=`<div class="home-tools"><a class="link" href="#library">${icon('book',16)}资料库</a><a class="link" href="#topics">全部专题 ${icon('chev',15)}</a></div>`;
 return heading(lab?'专题实验':'工程专题',aside,lab?'flask':'chart')+`<div class="module-strip">${list.map(t=>{
  const [,p,passed]=topicInfo(t);
  return `<a href="#${lab?'workshop/'+t.id:readPath(t.id,firstLesson(t))}" class="panel" style="--tone:${topicTint(t)}">${scopeDrawing(t)}<div><b>${lab?t.labTitle:t.title}</b><small>${lab?t.minutes+' 分钟':p+'/3 节课'}　·　${passed?(topicHistorical(t)?'曾通过 · 待重验':'实验已通过'):state.topicDraft[t.id]?'实验进行中':lab?'开始实验':'配套实验'}</small></div>${icon('chev',16)}</a>`
 }).join('')}</div>`;
}
function topicCatalog(changes=false){
 const papers=readingCatalog();
 frame(`${changes?crumbs([['home','学习首页'],[null,'版本记录']]):''}<div class="page-title"><div><h1>${changes?'工栈 ForgeLab 4.0':'工程专题课'}</h1><p>${changes?'新增 18 节课、36 道题、6 个实验、6 道 Python 纠错题和可收藏的资料库。旧版备份可以继续导入。':'从一个工程问题出发，学完三节短课，在浏览器里做实验、修代码。每门课都可以独立学习。'}</p></div>
 <div class="actions">${changes?link('updates/3','回顾 3.0',null,'secondary sm'):''}${link('library','资料库','book','secondary')}</div></div>
 <div class="module-cards">${topicList().filter(t=>!changes||!['aicoach','aiml'].includes(t.id)).map(t=>{
  const [read,p,done,start]=topicInfo(t),id=t.id,go=readPath(id,firstLesson(t));
  return `<section class="panel unit" style="--tone:${topicTint(t)}"><a class="unit-art" href="#${go}" aria-label="${t.title}">${scopeDrawing(t)}</a>
  <div class="unit-body"><div class="unit-over"><a href="#path/${t.track}">${routes[t.track].name}</a><span>课程 ${read} 分钟　·　实验 ${t.minutes} 分钟</span></div>
  <h2><a href="#${go}">${t.title}</a></h2><p>${t.brief}</p>
  <div class="unit-skills">${t.skills.map(s=>`<span>${s}</span>`).join('')}</div>
  <div class="unit-status"><span>课程 ${p}/3</span>${progressBar(p,3)}<a href="#library/${id}">${papers.filter(s=>s.id===id).length} 份资料 ${icon('chev',14)}</a></div>
  <div class="unit-go">${link(go,start,'book','secondary sm')}${link('workshop/'+id,done?(topicHistorical(t)?'重新验收':'回看实验'):state.topicDraft[id]?'继续实验':'进入实验',done?'check':'flask','primary sm')}</div><a class="unit-fix" href="#fix/${id}">${icon(state.repairs[id]?.passed?'check':'code',16)}${state.repairs[id]?.passed?'纠错通过':'Python 纠错'} · ${repairCase(id).title} ${icon('chev',15)}</a></div></section>`
 }).join('')}</div>`,'topic-page');
}
function workshop(id){
 const t=topicOf(id),status=()=>state.topicPass[id]?(topicHistorical(t)?'<span class="tag">历史已通过 · 当前待验收</span>':label('已通过验收')):'';
 track('workshop/'+id);
 frame(`${crumbs([['labs','虚拟实验室'],['topics','专题课'],[null,t.title]])}<div class="page-title"><div><h1>${t.labTitle}</h1><p>${t.brief}</p></div>
 <div class="actions"><span id="labStamp">${status()}</span>${repairButton(id)}${link(readPath(id,firstLesson(t)),'配套课程','book','secondary sm')}</div></div>
 ${askStrip(3)}<div class="instrument"></div><div class="unit-recap panel"><div><b>实验记录</b><p id="experimentNote">${escapeText(state.topicPass[id]||'完成全部挑战后，验收结果将保存在本浏览器，计入「我的学习」。')}</p></div><div class="actions">${link('portfolio/'+t.track+'/route','整理作品','note','secondary sm')}${link('practice/'+id,'专题练习','aim','secondary sm')}</div></div>
 ${heading('回看知识点',`<a class="link" href="#library/${id}">查阅资料 ${icon('chev',16)}</a>`)}<div class="panel workshop-list">${lessonList(id)}</div>`,'workshop-page');
 cleanup=t.mount($('.instrument',app),state.topicDraft[id]||null,d=>{
  state.topicDraft[id]=d;
  const first=!state.topicPass[id];
  if(d.done&&d.summary){
   state.topicPass[id]=d.summary;
   $('#experimentNote').textContent=d.summary;
  }
  $('#labStamp').innerHTML=status();
  const saved=persist();
  if(first&&d.done&&d.summary)toast(saved&&!memoryOnly?'专题实验已通过，结果已保存':'专题实验已通过，仅当前页有效，请导出备份');
 })||null;
}
function topicReport(track){
 return topicList().filter(t=>t.track===track).map(t=>`\n\n## ${t.title}\n\n`+t.lessons.map((c,i)=>{
  const key=t.id+'/'+i;
  return `- [${state.done[key]?'x':' '}] ${c.title}${state.advanced[key]?' · 进阶通过':''}${state.lessonNotes[key]?'\n\n'+state.lessonNotes[key]+'\n':''}`
 }).join('\n')+`\n\n${t.labTitle} · ${topicHistorical(t)?'历史通过记录，当前配置待验收。':''}${state.topicPass[t.id]||'待验收'}\n\nPython 纠错 · ${repairCase(t.id).title} · ${state.repairs[t.id]?.passed?'已通过 4 组测试':state.repairs[t.id]?.needsRetest?'旧版通过，待复测':'待测试'}`).join('');
}


function readingList(){
 const notes={
  embedded:['找到 setup 和 loop，追踪点亮、熄灭的指令。对照课程的常亮版本，标出循环里去掉的操作。','比较 currentMillis 和 previousMillis 的差值，想想为什么等待时仍然可以读取按键。','对照占空比不同的矩形波，找出每个周期内为高电平的时间。','读 Parameters，核对 value 的默认范围。引脚另查对应板卡的引脚表，频率需要单独确认。'],
  industrial:['查找质量码和画面覆盖层，思考传感器失联时应怎样显示上一次的读数。','对照报警的条件与状态，区分一次报警事件和连续越限的多个采样点。','查 Deadband 和 Inclusive，比较边界与恢复条件。实验单次达标即切换，项目另加连续两次命中。','查阅事件时间和筛选配置，把实验日志对应到历史报警记录。'],
  robot:['从第 2 页的平面机械臂图开始，标出基座、肘部、末端，把两段位移相加。','','进阶选读。先找零位图和关节角，观察转动近端关节时远端如何跟随。矩阵指数推导可留到学过线性代数后再看。','看工作空间和任务空间的示意图，区分位置可达与指定姿态可达。'],
  iot:['读 Topics and Subscriptions，先区分发布端和订阅端，再分别用三层和四层主题验证通配符。','读 §4.7.1 的分隔符与通配符，试试相邻斜杠产生的空层。再读 §4.7.2，检查以 $ 开头的主题。','','']
 };
 const entries=topicList().flatMap(t=>t.sources.map((s,i)=>({...s,id:t.id,key:t.id+'/'+i,track:t.track,related:t.lessons.flatMap((c,n)=>c.refs.includes(i)?[n]:[])})));
 for(const id of ids)courses[id].forEach((c,n)=>{
  const existing=entries.find(s=>s.url===c.source.url&&s.id===id);
  if(existing)existing.related.push(n);
  else entries.push({...c.source,id,track:id,guide:notes[id][n],key:id+'/'+n,related:[n]});
 });
 return entries;
}
function topicSearch(){
 return [['topics','工程专题课','专题课','车载 追溯 采样 控制'],['library','工程资料库','资料','手册 文档 收藏 教材'],
 ...topicList().flatMap(t=>[[`fix/${t.id}`,repairCase(t.id).title,'Python 纠错',t.title+' '+repairCase(t.id).task],[`workshop/${t.id}`,t.labTitle,'专题实验',t.title+' '+t.skills.join(' ')+' '+t.brief],...t.lessons.map((c,n)=>[readPath(t.id,n),c.title,t.title,c.intro+' '+c.sections.map(s=>s.heading+' '+s.text+' '+(s.code||'')).join(' ')])]),
 ...readingCatalog().map(s=>['library/'+s.key,s.name,'资料',readingDesk.keywords(s)])];
}
function pinMarkup(s){
 const pinned=state.readingPins.includes(s.key);
 return `<button type="button" class="bookmark ${pinned?'on':''}" aria-pressed="${pinned}" aria-label="收藏资料 ${escapeText(s.name)}" title="${pinned?'取消收藏':'收藏资料'}" data-act="sourcepin" data-id="${s.key}">${icon('bookmark',17)}</button>`
}
function sourceBlock(s,full=true){
 const desk=readingDesk,[href,lab]=desk.destination(s);
 const check=s.check||desk.checks[s.key];
 return `<section class="paper ${full?'panel':''}">${full?`<div class="paper-origin">${desk.label(s)}　/　${new URL(s.url).host.replace(/^www\./,'')}</div>`:''}
 <div class="paper-top"><a target="_blank" rel="noopener noreferrer" href="${escapeText(s.url)}">${escapeText(s.name)} <span aria-hidden="true">↗</span></a>${pinMarkup(s)}</div>
 ${full&&s.first?`<a class="link reading-prerequisite" href="#library/${s.first.key}">先读 · ${escapeText(s.first.name)} ${icon('chev',14)}</a>`:''}
 <p>${escapeText(s.guide)}</p>
 ${check?`<details class="reading-task"><summary>试一试 · ${escapeText(check[0])}</summary><div>${escapeText(check[1])}</div></details>`:''}
 ${full?`<div class="paper-lessons">${s.related.map(n=>`<a class="link" href="#${readPath(s.id,n)}">${icon('book',15)}${moduleLessons(s.id)[n].title}</a>`).join('')}
 <a class="link" href="#${href}">${icon(s.id==='docs'?'note':'flask',15)}${lab}</a></div>`:''}</section>`
}
function guidedRefs(t,n){
 const base=ids.includes(t.id),rows=readingCatalog();
 const entries=rows.filter(s=>s.id===t.id&&s.related.includes(n));
 const refs=entries.filter(s=>base||s.key.startsWith(t.id+'/'));
 const extra=entries.filter(s=>!refs.includes(s));
 // Two course handbooks also serve as prerequisites on the foundation tracks.
 const first=entries.find(s=>s.first)?.first;
 const prep=first?rows.find(s=>s.key===first.key):null;
 return `<details class="guide-box"><summary>${icon('book',17)}原文导读 · ${refs.length+(prep?1:0)} 份资料</summary>
 ${prep?`<p class="reading-first">${first.text}</p>${sourceBlock(prep,false)}`:''}
 ${refs.map(s=>sourceBlock(s,false)).join('')}
 ${extra.map(s=>`<a class="link reading-more" href="#library/${s.key}">延伸阅读 · ${escapeText(s.name)} ${icon('chev',15)}</a>`).join('')}
 <a class="link" href="#library/${t.id}">${base?'本方向基础资料':'本专题全部资料'} ${icon('chev',15)}</a></details>`
}
function toggleSource(b,id){
 const s=readingCatalog().find(x=>x.key===id);
 if(!s)return;
 const remove=state.readingPins.includes(id);
 if(remove)state.readingPins=state.readingPins.filter(x=>x!==id);else state.readingPins.push(id);
 persist();b.outerHTML=pinMarkup(s);
 const saved=$('[data-papers="saved"]');
 if(saved){
  saved.textContent='已收藏 · '+state.readingPins.length;
  if(remove&&saved.getAttribute('aria-pressed')==='true'){
   $('#readerSearch').dispatchEvent(new Event('input'));
   saved.focus({preventScroll:true});
   toast('已取消收藏');return;
  }
 }
 $('[data-act="sourcepin"][data-id="'+id+'"]')?.focus({preventScroll:true});
 toast(remove?'已取消收藏':'已收藏到资料库');
}
function readingRoom(start,number){
 const all=readingCatalog(),desk=readingDesk;
 const groups=[['all','全部'],['basic','基础路线'],['topics','专题课'],['work','实训与文档'],['saved','已收藏']];
 const hit=all.find(s=>s.key===start+'/'+number);
 const initial=hit||all.find(s=>s.id===start);
 let exact=hit?.key,group=initial?desk.section(initial):groups.some(([key])=>key===start)?start:'all';
 frame(`<div class="page-title"><div><h1>工程资料库</h1><p>${all.length} 份原文与中文导读。点标题查原文，想好答案后展开「试一试」核对。</p></div><div class="actions">${link('guide','现场问答','help','secondary')}${link('topics','浏览专题','layers','secondary')}</div></div>
 <div class="reader-filters">
 <div class="reader-inputs"><div class="searchbox">${icon('search',20)}<input id="readerSearch" type="search" maxlength="100" placeholder="搜索关键词或机构，如「复检」「UCLA」" aria-label="搜索资料"></div>
 <select id="readerGroup" aria-label="按课程或用途筛选"></select></div>
 <div class="presets" role="group" aria-label="资料分类">${groups.map(([key,name])=>`<button type="button" data-papers="${key}">${name}</button>`).join('')}</div></div>
 <div class="reader-summary"><span id="readerCount" role="status"></span><button class="link" id="readerReset" type="button">清除筛选</button></div><div id="readerResults"></div>`,'library-page');
 const input=$('#readerSearch'),select=$('#readerGroup'),reset=$('#readerReset');
 function options(id=''){
  const items=new Map();
  for(const s of all)if(group==='all'||group==='saved'||group===desk.section(s))items.set(s.id,desk.label(s));
  select.innerHTML='<option value="">全部课程与用途</option>'+Array.from(items,([key,label])=>`<option value="${key}">${escapeText(label)}</option>`).join('');
  select.value=id;
 }
 function show(){
  $$('[data-papers]').forEach(b=>{
   b.setAttribute('aria-pressed',group===b.dataset.papers);
   if(b.dataset.papers==='saved')b.textContent='已收藏 · '+state.readingPins.length;
  });
  const results=desk.find(all,group,select.value,input.value,state.readingPins,exact);
  $('#readerCount').textContent=exact?'已定位到 1 份资料':results.length+' 份资料';
  reset.hidden=!(exact||group!=='all'||select.value||input.value);
  $('#readerResults').innerHTML=results.map(s=>sourceBlock(s)).join('')||`<p class="muted">${group==='saved'&&!state.readingPins.length?'点击资料标题旁的书签，就能在这里找回它。':'没有匹配的资料。试试缩短关键词，或清除筛选。'}</p>`;
 }
 input.oninput=()=>{if(exact){group='all';options()}exact=null;show()};
 select.onchange=()=>{exact=null;show()};
 $$('[data-papers]').forEach(b=>b.onclick=()=>{exact=null;group=b.dataset.papers;options();show()});
 reset.onclick=()=>{group='all';exact=null;input.value='';options();show();input.focus()};
 options(initial?.id);show();
}
