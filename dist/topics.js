
'use strict';
function topicList(){return [...(typeof aiTopics==='function'?aiTopics():[]),window.topicMES,window.topicCAN,window.topicPI,window.topicADC,window.topicIK,window.topicMODBUS]}
function topicOf(id){return topicList().find(t=>t.id===id)}
function moduleLessons(id){return topicOf(id)?.lessons||courses[id]}
function moduleName(id){return topicOf(id)?.title||routes[id].name}
function readPath(id,n){return (topicOf(id)?'study/':'lesson/')+id+'/'+n}
function firstLesson(t){return Math.max(0,t.lessons.findIndex((c,i)=>!state.done[t.id+'/'+i]))}
function topicNext(t){return progress(t.id)<t.lessons.length?readPath(t.id,firstLesson(t)):state.topicPass[t.id]?'practice/'+t.id:'workshop/'+t.id}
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
  return `<a href="#${lab?'workshop/'+t.id:readPath(t.id,firstLesson(t))}" class="panel" style="--tone:${topicTint(t)}">${scopeDrawing(t)}<div><b>${lab?t.labTitle:t.title}</b><small>${lab?t.minutes+' 分钟':p+'/3 节课'}　·　${passed?'实验已通过':state.topicDraft[t.id]?'实验进行中':lab?'开始实验':'配套实验'}</small></div>${icon('chev',16)}</a>`
 }).join('')}</div>`;
}
function topicCatalog(changes=false){
 frame(`${changes?crumbs([['home','学习首页'],[null,'版本记录']]):''}<div class="page-title"><div><h1>${changes?'工栈 ForgeLab 4.0':'工程专题课'}</h1><p>${changes?'新增 18 节课、36 道题、6 个实验、6 道 Python 纠错题和可收藏的资料库。旧版备份可以继续导入。':'从一个工程问题出发，学完三节短课，在浏览器里做实验、修代码。每门课都可以独立学习。'}</p></div>
 <div class="actions">${changes?link('updates/3','回顾 3.0',null,'secondary sm'):''}${link('library','资料库','book','secondary')}</div></div>
 <div class="module-cards">${topicList().filter(t=>!changes||!['aicoach','aiml'].includes(t.id)).map(t=>{
  const [read,p,done,start]=topicInfo(t),id=t.id,go=readPath(id,firstLesson(t));
  return `<section class="panel unit" style="--tone:${topicTint(t)}"><a class="unit-art" href="#${go}" aria-label="${t.title}">${scopeDrawing(t)}</a>
  <div class="unit-body"><div class="unit-over"><a href="#path/${t.track}">${routes[t.track].name}</a><span>课程 ${read} 分钟　·　实验 ${t.minutes} 分钟</span></div>
  <h2><a href="#${go}">${t.title}</a></h2><p>${t.brief}</p>
  <div class="unit-skills">${t.skills.map(s=>`<span>${s}</span>`).join('')}</div>
  <div class="unit-status"><span>课程 ${p}/3</span>${progressBar(p,3)}<a href="#library/${id}">${t.sources.length} 份资料 ${icon('chev',14)}</a></div>
  <div class="unit-go">${link(go,start,'book','secondary sm')}${link('workshop/'+id,done?'回看实验':state.topicDraft[id]?'继续实验':'进入实验',done?'check':'flask','primary sm')}</div><a class="unit-fix" href="#fix/${id}">${icon(state.repairs[id]?.passed?'check':'code',16)}${state.repairs[id]?.passed?'纠错通过':'Python 纠错'} · ${repairCase(id).title} ${icon('chev',15)}</a></div></section>`
 }).join('')}</div>`,'topic-page');
}
function workshop(id){
 const t=topicOf(id),status=()=>state.topicPass[id]?label('已通过验收'):'';
 track('workshop/'+id);
 frame(`${crumbs([['labs','虚拟实验室'],['topics','专题课'],[null,t.title]])}<div class="page-title"><div><h1>${t.labTitle}</h1><p>${t.brief}</p></div>
 <div class="actions"><span id="labStamp">${status()}</span>${repairButton(id)}${link(readPath(id,firstLesson(t)),'配套课程','book','secondary sm')}</div></div>
 ${askStrip(3)}<div class="instrument"></div><div class="unit-recap panel"><div><b>实验记录</b><p id="experimentNote">${escapeText(state.topicPass[id]||'完成全部挑战后，验收结果将保存在本浏览器，计入「我的学习」。')}</p></div><div class="actions">${link('portfolio/'+t.track,'整理作品','note','secondary sm')}${link('practice/'+id,'专题练习','aim','secondary sm')}</div></div>
 ${heading('回看知识点',`<a class="link" href="#library/${id}">查阅资料 ${icon('chev',16)}</a>`)}<div class="panel workshop-list">${lessonList(id)}</div>`,'workshop-page');
 cleanup=t.mount($('.instrument',app),state.topicDraft[id]||null,d=>{
  state.topicDraft[id]=d;
  if(d.done&&d.summary){
   const first=!state.topicPass[id];
   state.topicPass[id]=d.summary;
   $('#labStamp').innerHTML=status();$('#experimentNote').textContent=d.summary;
   if(first)toast('专题实验已通过，结果已保存');
  }
  persist();
 })||null;
}
function topicReport(track){
 return topicList().filter(t=>t.track===track).map(t=>`\n\n## ${t.title}\n\n`+t.lessons.map((c,i)=>{
  const key=t.id+'/'+i;
  return `- [${state.done[key]?'x':' '}] ${c.title}${state.advanced[key]?' · 进阶通过':''}${state.lessonNotes[key]?'\n\n'+state.lessonNotes[key]+'\n':''}`
 }).join('\n')+`\n\n${t.labTitle} · ${state.topicPass[t.id]||'待验收'}\n\nPython 纠错 · ${repairCase(t.id).title} · ${state.repairs[t.id]?.passed?'已通过 4 组测试':'待测试'}`).join('');
}


function readingList(){
 const notes={
  embedded:['找到 setup 和 loop，追踪第一次点亮与熄灭各经过了哪条指令。','比较 currentMillis 和 previousMillis 的差值，想想为什么等待时仍然可以读取按键。','对照占空比不同的矩形波，找出每个周期内为高电平的时间。','读 Parameters，确认写入值的范围和支持 PWM 的引脚。'],
  industrial:['查找质量码和画面覆盖层，思考传感器失联时应怎样显示上一次的读数。','对照报警的条件与状态，区分一次报警事件和连续越限的多个采样点。','查找 Deadband，比较设定点附近的波动在有无死区时会触发多少次报警。','查阅事件时间和筛选配置，把实验日志对应到历史报警记录。'],
  robot:['从第 2 页的平面机械臂图开始，标出基座、肘部、末端，把两段位移相加。','','先看零位和关节变量的定义，再比较多关节变换与课程中平面二连杆的写法。','看工作空间和任务空间的示意图，区分位置可达与指定姿态可达。'],
  iot:['读 Topics and Subscriptions，用课程里的三层主题逐一验证发布、订阅和通配符的关系。','定位 §4.7，检查单层、多层通配符及系统主题的特殊匹配规则。','','']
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
 ...readingList().map(s=>['library/'+s.key,s.name,'资料',s.guide+' '+moduleName(s.id)])];
}
function pinMarkup(s){
 const pinned=state.readingPins.includes(s.key);
 return `<button type="button" class="bookmark ${pinned?'on':''}" aria-pressed="${pinned}" aria-label="收藏资料 ${escapeText(s.name)}" title="${pinned?'取消收藏':'收藏资料'}" data-act="sourcepin" data-id="${s.key}">${icon('bookmark',17)}</button>`
}
function sourceBlock(s,full=true){
 const t=topicOf(s.id);
 return `<section class="paper ${full?'panel':''}">${full?`<div class="paper-origin">${moduleName(s.id)}　/　${new URL(s.url).host.replace(/^www\./,'')}</div>`:''}
 <div class="paper-top"><a target="_blank" rel="noopener noreferrer" href="${escapeText(s.url)}">${escapeText(s.name)} <span aria-hidden="true">↗</span></a>${pinMarkup(s)}</div>
 <p>${escapeText(s.guide)}</p>
 ${full?`<div class="paper-lessons">${s.related.map(n=>`<a class="link" href="#${readPath(s.id,n)}">${icon('book',15)}${moduleLessons(s.id)[n].title}</a>`).join('')}
 <a class="link" href="#${t?'workshop':'lab'}/${s.id}">${icon('flask',15)}${t?t.labTitle:routes[s.id].lab}</a></div>`:''}</section>`
}
function guidedRefs(t,n){
 const entries=readingList().filter(s=>s.id===t.id&&s.related.includes(n));
 return `<details class="guide-box"><summary>${icon('book',17)}原文导读 · ${entries.length} 份资料</summary>${entries.map(s=>sourceBlock(s,false)).join('')}<a class="link" href="#library/${t.id}">本专题全部资料 ${icon('chev',15)}</a></details>`
}
function toggleSource(b,id){
 const s=readingList().find(x=>x.key===id);
 if(!s)return;
 const remove=state.readingPins.includes(id);
 if(remove)state.readingPins=state.readingPins.filter(x=>x!==id);else state.readingPins.push(id);
 persist();b.outerHTML=pinMarkup(s);
 if($('#readerResults'))$('#readerSearch').dispatchEvent(new Event('input'));
 else $('[data-act="sourcepin"][data-id="'+id+'"]')?.focus({preventScroll:true});
 toast(remove?'已取消收藏':'已收藏到资料库');
}
function readingRoom(start,number){
 const all=readingList(),topics=topicList();
 const opts=[['all','全部资料'],['basic','基础路线'],...topics.map(t=>[t.id,t.title]),['saved','已收藏']];
 let filter=opts.some(o=>o[0]===start)?start:'all';
 const hit=all.find(s=>s.key===start+'/'+number);
 frame(`<div class="page-title"><div><h1>工程资料库</h1><p>共 ${all.length} 份资料。点标题打开原文，按导读找到相关段落，或回到课内做实验。</p></div>${link('topics','浏览专题','layers','secondary')}</div>
 <div class="reader-filters"><div class="searchbox">${icon('search',20)}<input id="readerSearch" type="search" placeholder="搜索关键词、机构或实验，如「复检」「UCLA」" aria-label="搜索资料"></div>
 <div class="presets">${opts.map(([f,name])=>`<button data-papers="${f}">${name}</button>`).join('')}</div></div>
 <div id="readerCount" role="status"></div><div id="readerResults"></div>`,'library-page');
 const input=$('#readerSearch');
 if(hit)input.value=hit.name;
 function show(){
  const words=input.value.trim().toLowerCase().split(/\s+/);
  $$('[data-papers]').forEach(b=>{
   b.setAttribute('aria-pressed',filter===b.dataset.papers);
   if(b.dataset.papers==='saved')b.textContent='已收藏 · '+state.readingPins.length;
  });
  const results=all.filter(s=>{
   if(filter==='saved'?!state.readingPins.includes(s.key):filter==='basic'?!ids.includes(s.id):filter!=='all'&&s.id!==filter)return false;
   const t=topicOf(s.id);
   const hay=[s.name,s.guide,s.url,moduleName(s.id),routes[s.track].name,t?.labTitle||routes[s.track].lab,...(t?.skills||[]),...s.related.map(i=>moduleLessons(s.id)[i].title)].join(' ').toLowerCase();
   return words.every(k=>hay.includes(k));
  });
  $('#readerCount').textContent=`${results.length} 份资料`;
  $('#readerResults').innerHTML=results.map(s=>sourceBlock(s)).join('')||`<p class="muted">${filter==='saved'&&!state.readingPins.length?'点击资料标题旁的书签，就能在这里找回它。':'没有匹配的资料，试试缩短关键词。'}</p>`;
  if(input.value||filter!=='all'){
   const clear=document.createElement('button');clear.className='link';clear.textContent='清除筛选';clear.onclick=()=>{filter='all';input.value='';show();input.focus()};$('#readerCount').append(clear);
  }
 }
 input.oninput=show;
 $$('[data-papers]').forEach(b=>b.onclick=()=>{filter=b.dataset.papers;if(hit&&input.value===hit.name)input.value='';show()});show();
}

