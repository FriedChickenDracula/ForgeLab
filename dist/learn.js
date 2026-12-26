
'use strict';
const workSkills={
 embedded:['把一次开关指令变成可重复的输出','从布尔状态写到引脚电平，用定时任务同时响应按键和指示灯。','调光命令从 90% 跳到 10%，如何限制每一帧的变化，又保证最终能到达 10%？','拿两条相反的输入序列做实验。画出请求与下发值，把最慢响应时间和取整误差写进 README。'],
 industrial:['从监控日志还原生产现场','从设备端读取数据，为每个测点保留时间与质量信息，区分告警触发、确认和恢复。','监控画面连续十秒没有变化，怎样区分设备稳定和采集断流？','把一次告警的输入序列、状态迁移、时间线放在一起，标出丢样或抖动时系统的行为。'],
 robot:['验证一段运动轨迹','把角度换成坐标，再把连续运动拆成一组可检查的采样点。','机械臂的起点和终点都在目标圆外，能否保证途中也在圆外？','对比 10° 和 20° 的采样结果，保留轨迹图、命中编号和遗漏中间点的解释。'],
 iot:['把设备消息送到正确的业务','约定主题层级，选择订阅范围，验证新设备接入、空层和多条规则重叠的情况。','为什么温度看板会多出原始数据？相同读数连续两次到达时，应该合并吗？','用一张表列出输入消息、命中规则、目标消费端与实际投递次数，把误收和漏收分别统计。']
};
const fitSteps=[
 ['你最想动手做什么？','第一步会影响推荐的主要方向。',['让电路板响应按键、控制灯光','给生产线开发设备监控系统','让机械臂精准抵达指定位置','把一批设备接入消息平台']],
 ['哪类问题你更愿意花时间调试？','选一种你想深入研究的现象。',['灯的亮度合适，按键却不灵敏','一个告警在几秒内反复出现','机械臂转动后偏离目标','仪表盘有时多收或漏收数据']],
 ['你目前最顺手的是哪项基础？','用已有知识决定从哪里切入。',['C 语言、循环和定时器','状态机、测试和数据处理','线性代数、向量和三角函数','网络协议、字符串和回调']]
];
function suggestions(answers){
 const scores=ids.map((id,i)=>({id,score:answers.reduce((a,v,n)=>a+(v===i?[3,2,1][n]:0),0)}));
 return scores.sort((a,b)=>b.score-a.score).filter(r=>r.score>0).map(r=>r.id);
}
function assessment(answers=[]){
 if(answers.length===3){
  const [id,alt]=suggestions(answers),r=routes[id];
  state.plan=answers;persist();
  const related=alt||({embedded:'robot',industrial:'iot',robot:'embedded',iot:'industrial'})[id];
  dialog(`推荐先学${r.name}`,`<p>${r.reason}</p><div class="fit-facts"><b>${r.job}</b><p>${workSkills[id][1]}</p><p>第一项实践 · ${r.lab}，约 ${r.time} 分钟</p><p>结课作品 · ${projects[id].title}</p></div>
  <a class="other-fit" href="#path/${related}">${icon('layers',16)}${alt?'也符合你的选择':'可搭配学习'} · ${routes[related].name}</a>
  <div class="actions">${link('path/'+id,'查看推荐路线','book')}${action('choose','重新选择')}</div>`);return;
 }
 const [title,note,opts]=fitSteps[answers.length];
 dialog(title,`<div class="fit-info"><span>方向自测 · ${answers.length+1} / 3</span>${progressBar(answers.length+1,3)}</div><p>${note}</p>
 <div class="choices">${opts.map((t,i)=>`<button data-pick="${i}" style="--tone:${routes[ids[i]].color}">${icon(routes[ids[i]].icon,22)}<span>${t}</span>${icon('chev',17)}</button>`).join('')}</div>
 <div class="actions">${answers.length?'<button class="link" id="fitBack">上一步</button>':''}<a class="link" href="#paths">直接浏览路线</a></div>`);
 $$('[data-pick]',modal).forEach(b=>b.onclick=()=>assessment(answers.concat(+b.dataset.pick)));
 if(answers.length)$('#fitBack').onclick=()=>assessment(answers.slice(0,-1));
}
function pathTools(id){
 const r=routes[id],c=workSkills[id];
 return `<div class="path-tools"><section><h3>${icon('wrench')} ${c[0]}</h3><p>${c[1]}</p></section>
 <section><h3>${icon('help')} 工程问题</h3><p>${c[2]}</p></section><section><h3>${icon('cube')} 作品建议</h3><p>${c[3]}</p></section></div>
 <div class="path-stages panel"><div class="section-row"><b>路线进度 · ${countStage(id)}/7</b><span>4 节短课 · 1 个实验 · 1 次审查 · 1 个项目</span></div><div class="ticks">${stages(id).map((s,i)=>`<a href="#${s.loc}${i===5?'/review':''}" title="${s.title}" class="${s.done?'complete':''}">${s.done?icon('check',16):''}${i<4?'课 '+(i+1):['实验','审查','项目'][i-4]}</a>`).join('')}</div><small>项目通过在线测试或完成四步本地自测均可计入进度。进阶题可选。</small></div>`;
}
function practiceLinks(id){
 return `<div class="study-nav">${link('plan/'+id,'上机任务单','route','secondary sm')}${link('ticket/'+id,'排障工单','wrench','secondary sm')}${link('practice/'+id,'专项练习','aim','secondary sm')}${link('glossary/'+id,'路线术语','book','secondary sm')}${link('studio/'+id,'在线编程','code','secondary sm')}</div>`;
}
function extraCount(id){return courses[id].filter((_,n)=>state.advanced[`${id}/${n}`]).length}
function quizFor(key){
 const [id,n,level]=key.split('/'),t=topicOf(id);
 if(t)return t.lessons[n].quiz[+level];
 const base=courses[id][n],ex=extras[id][n];
 return level==='0'?{...base.quiz,hint:ex.hint}:ex.quiz;
}
function markAnswer(key,correct){
 const [id,idx,level]=key.split('/'),qid=id+'/'+idx;
 const at=state.attempts[key]??=[0,0];at[0]++;
 if(correct){
  (level==='0'?state.done:state.advanced)[qid]=true;
  delete state.missed[key];delete state.quizDrafts[key];
 }else{at[1]++;state.missed[key]=true}
}
function noteSession(key,correct){
 const s=state.session;if(!s||s.batch[s.index]!==key)return;
 if(!(key in s.answered))s.answered[key]=correct;
 if(correct&&!s.solved.includes(key))s.solved.push(key);
}
function questionView(el,key,onResult,advance){
 const q=quizFor(key),[id,n,lv]=key.split('/'),done=(lv==='1'?state.advanced:state.done)[id+'/'+n];
 el.innerHTML=`<div class="section-row"><h2>${lv==='0'?'随堂练习':'进阶练习'}</h2><span class="passmark">${done?label('已通过'):''}</span></div><p>${escapeText(q.question)}</p>
 <form>${q.options.map((v,i)=>`<label><input type="radio" name="option" required value="${i}" ${state.quizDrafts[key]===i?'checked':''}><span>${'ABCD'[i]}.</span> ${escapeText(v)}</label>`).join('')}
 <div class="response" role="status"></div><div class="actions"><button class="btn primary sm" type="submit">提交答案</button><button type="button" class="link hint">${icon('help',16)}思路提示</button><button type="button" class="link reveal">查看解析</button></div></form>`;
 const form=$('form',el),feedback=$('.response',el),submit=$('button[type=submit]',el);
 const why=()=>`<b>答案 ${'ABCD'[q.answer]}</b><p>${escapeText(q.explain)}</p>`;
 const advice=()=>`<p>${escapeText(q.hint)}</p>`;
 let first=true;
 function explain(){
  feedback.innerHTML=`<div class="good">${why()}</div>`;
  if(first){noteSession(key,false);state.missed[key]=true;persist()}
  if(advance)advance(false,true);
 }
 $('.hint',el).onclick=()=>{feedback.innerHTML=`<div class="retry"><b>解题思路</b>${advice()}</div>`};
 $('.reveal',el).onclick=explain;
 form.onchange=()=>{state.quizDrafts[key]=Number(new FormData(form).get('option'));persist();feedback.innerHTML='';submit.disabled=false;submit.textContent='提交答案'};
 form.onsubmit=e=>{
  e.preventDefault();if(submit.disabled)return;
  const answer=Number(new FormData(form).get('option')),correct=answer===q.answer;
  markAnswer(key,correct);noteSession(key,correct);onResult?.(correct,first);persist();
  if(correct){
   $('.passmark',el).innerHTML=label('已通过');
   feedback.innerHTML=`<div class="good"><b>回答正确</b><p>${escapeText(q.explain)}</p></div>`;
   $$('input,button',form).forEach(b=>b.disabled=true);
   $('.hint',el).hidden=$('.reveal',el).hidden=true;
  }else{
   feedback.innerHTML=`<div class="retry"><b>已加入错题本，换个思路试试</b>${advice()}</div>`;
  }
  submit.disabled=true;submit.textContent=correct?'已通过':'重新选择后提交';first=false;
  if(advance)advance(correct,false);
 };
}
function attachLesson(id,n){
 const q=id+'/'+n,box=$('#basicQuiz'),advanced=$('#advancedQuiz');
 questionView(box,q+'/0',correct=>{
  if(!correct)return;
  const lessons=moduleLessons(id),t=topicOf(id);
  const next=lessons.findIndex((_,i)=>i>n&&!state.done[id+'/'+i]);
  state.last=t?topicNext(t):next>=0?'lesson/'+id+'/'+next:nextStage(id).loc;
  if(!t&&nextStage(id).done)state.last='path/'+id;
  $('#outline').innerHTML=lessonList(id,n);$('#learnProgress').innerHTML=progressBar(progress(id),lessons.length);$('#learnCount').textContent=progress(id)+'/'+lessons.length;
 });
 questionView(advanced,q+'/1',correct=>{if(correct)$('#extraMark').textContent='已通过'});
 $('#jumptoq').onclick=()=>box.scrollIntoView({block:'start'});
 const article=$('.article'),meter=$('#readingbar');
 const scroll=()=>{const rect=article.getBoundingClientRect();const portion=Math.min(1,Math.max(0,(window.innerHeight-rect.top)/Math.max(1,rect.height)));meter.style.width=(portion*100)+'%'};
 window.addEventListener('scroll',scroll,{passive:true});scroll();
 cleanup=()=>window.removeEventListener('scroll',scroll);
}
function lessonTerms(id,n){
 return `<div class="inline-terms"><span>本课术语</span>${extras[id][n].terms.map((t,i)=>`<button type="button" data-act="term" data-id="${id}" data-n="${n}" data-t="${i}">${escapeText(t.name)}</button>`).join('')}</div>`;
}
function termDialog(id,n,i){
 const term=extras[id][n].terms[i];
 dialog(escapeText(term.name),`<p>${escapeText(term.meaning)}</p><div class="fit-facts"><b>例子</b><p>${escapeText(term.example)}</p></div><div class="actions">${action('close','继续阅读','book','primary')}${link('glossary/'+id,'术语手册',null,'secondary')}</div>`);
}
function termIndex(){
 return ids.flatMap(id=>extras[id].flatMap((c,n)=>c.terms.map((t,i)=>({...t,id,n,i}))));
}
function glossary(start,termLocation){
 const terms=termIndex();let filter=ids.includes(start)?start:'all';
 frame(`${crumbs([['paths','学习路线'],[null,'术语手册']])}<div class="page-title"><div><h1>术语手册</h1><p>${terms.length} 个工程术语，每个词都配有实例和对应课程。</p></div></div>
 <div class="filter-bar"><div class="searchbox">${icon('search')}<input type="search" id="termSearch" placeholder="查找术语或例子" aria-label="查找术语或例子"></div><div class="presets">${['all',...ids,'pinned'].map(id=>`<button data-filter="${id}">${id==='all'?'全部':id==='pinned'?'已收藏':routes[id].name}</button>`).join('')}</div></div><div id="termList" class="term-grid"></div>`);
 const input=$('#termSearch');
 if(/^[0-3]-[0-2]$/.test(termLocation||'')&&ids.includes(start)){
  const [n,i]=termLocation.split('-');input.value=extras[start][n].terms[i]?.name||'';
 }
 function display(){
  const q=input.value.trim().toLowerCase();
  $$('[data-filter]',app).forEach(b=>b.setAttribute('aria-pressed',b.dataset.filter===filter));
  const matches=terms.filter(t=>(filter==='all'||filter===t.id||(filter==='pinned'&&state.pins.includes(t.name)))&&[t.name,t.meaning,t.example].join(' ').toLowerCase().includes(q));
  $('#termList').innerHTML=matches.map(t=>`<section class="panel term-card"><div class="section-row"><h3>${escapeText(t.name)}</h3><button data-pin="${escapeText(t.name)}" aria-label="收藏术语 ${escapeText(t.name)}" aria-pressed="${state.pins.includes(t.name)}" class="bookmark ${state.pins.includes(t.name)?'on':''}">${icon('bookmark',17)}</button></div><p>${escapeText(t.meaning)}</p><div>${escapeText(t.example)}</div><a href="#lesson/${t.id}/${t.n}">${icon('book',15)} ${courses[t.id][t.n].title}</a></section>`).join('')||'<p>此筛选下暂无术语。试试其他分类或清空搜索。</p>';
 }
 input.oninput=display;$('.filter-bar').onclick=e=>{const b=e.target.closest('[data-filter]');if(b){filter=b.dataset.filter;display()}};
 $('#termList').onclick=e=>{const pin=e.target.closest('button')?.dataset.pin;if(pin){state.pins=state.pins.includes(pin)?state.pins.filter(t=>t!==pin):state.pins.concat(pin);persist();display()}};
 display();
}
function practice(start,mode){
 const isWrong=start==='mistakes';
 const dirs=ids.concat(topicList().map(t=>t.id));
 const all=dirs.flatMap(id=>moduleLessons(id).flatMap((_,n)=>[id+'/'+n+'/0',id+'/'+n+'/1']));
 let direction=dirs.includes(start)?start:'all',kind=isWrong?'wrong':mode==='advanced'?'advanced':'both',batch=[],index=0,answered={},solved=[];
 const options=[['both','全部练习'],['basic','基础题'],['advanced','进阶题'],['wrong','错题本']];
 function setup(){
  const count=Object.keys(state.missed).length;
  frame(`${crumbs([['me','我的学习'],[null,'专项练习']])}<div class="page-title"><div><h1>专项练习</h1><p>按路线练习，也可以只重做错题。提交后先给思路提示，解析由你决定何时展开。</p></div></div>
  ${sessionCard(true)}<section class="panel drill-settings"><h3>学习方向</h3><div class="presets">${['all',...dirs].map(id=>`<button data-dir="${id}">${id==='all'?'全部方向':moduleName(id)}</button>`).join('')}</div>
  <h3>题目范围</h3><div class="presets">${options.map(([k,t])=>`<button data-kind="${k}">${t}${k==='wrong'?' · '+count:''}</button>`).join('')}</div>
  <div class="drill-start"><span id="drill-summary"></span><div class="actions"><button class="btn secondary" id="mix">随机抽 5 题</button><button class="btn primary" id="begin">开始练习</button></div></div></section><div id="wrongList"></div>`,'practice-page');
  function change(){
   $$('[data-dir]').forEach(b=>b.setAttribute('aria-pressed',b.dataset.dir===direction));$$('[data-kind]').forEach(b=>b.setAttribute('aria-pressed',b.dataset.kind===kind));
   batch=all.filter(q=>(direction==='all'||q.startsWith(direction+'/'))&&(kind==='both'||(kind==='wrong'?state.missed[q]:q.endsWith(kind==='basic'?'/0':'/1'))));
   $('#drill-summary').textContent=batch.length?`共 ${batch.length} 题，已通过 ${batch.filter(q=>{const [i,n,k]=q.split('/');return !state.missed[q]&&(k==='0'?state.done:state.advanced)[i+'/'+n]}).length} 题`:'这里还没有待复习的错题。';
   $('#begin').disabled=!batch.length;$('#mix').hidden=batch.length<=5;
   $('#wrongList').innerHTML=kind==='wrong'?batch.map(q=>{const [id,n]=q.split('/');return `<article class="panel miss-card"><a href="#${readPath(id,n)}">${moduleLessons(id)[n].title} · 回到原课</a><p>${escapeText(quizFor(q).question)}</p><small>${state.attempts[q]?.[1]?`累计答错 ${state.attempts[q][1]} 次`:'看过解析，待独立作答'}</small></article>`}).join(''):'';
  }
  $('.drill-settings').onclick=e=>{const b=e.target.closest('button');if(!b)return;
   if(b.dataset.dir)direction=b.dataset.dir;else if(b.dataset.kind)kind=b.dataset.kind;
   else return;change()};
  if($('#resumeQuiz'))$('#resumeQuiz').onclick=resume;
  function startSession(random=false){
   if(state.session){
    dialog('开始新练习？','<p>会替换上次未完成的题单，已通过的题目和错题记录都会保留。</p><div class="actions">'+action('close','取消')+'<button class="btn primary" id="startFresh">开始新练习</button></div>');
    $('#startFresh').onclick=()=>{modal.close();state.session=null;startSession(random)};return;
   }
   if(random){for(let i=batch.length-1;i>0;i--){const j=Math.floor(Math.random()*(i+1));[batch[i],batch[j]]=[batch[j],batch[i]]}batch=batch.slice(0,5)}
   index=0;answered={};solved=[];ask();
  }
  $('#begin').onclick=()=>startSession();
  $('#mix').onclick=()=>startSession(true);
  change();window.scrollTo(0,0);
 }
 function resume(){({batch,index,answered,solved,kind,direction}=state.session);ask()}
 function checkpoint(){state.session={batch,index,answered,solved,direction,kind};persist()}
 function end(){
  state.session=null;persist();
  const attempted=Object.keys(answered),correct=Object.values(answered).filter(Boolean).length,left=attempted.filter(q=>!solved.includes(q)),fixed=attempted.filter(q=>!answered[q]&&solved.includes(q)).length;
  frame(`<section class="panel drill-settings"><h1>本次练习</h1><p>共 ${batch.length} 题，已作答或查看解析 ${Object.keys(answered).length} 题。首次答对 ${correct} 题，重做通过 ${fixed} 题，待复习 ${left.length} 题。</p>${progressBar(correct+fixed,batch.length)}
  ${left.map(q=>`<p class="recap">${escapeText(quizFor(q).question)}</p>`).join('')}<div class="actions">${left.length?'<button class="btn primary" id="retry">重做错题</button>':''}<button class="btn secondary" id="restart">重新选题</button>${link('me','查看进度','chart','secondary')}</div></section>`,'practice-page');
  $('#restart').onclick=setup;if(left.length)$('#retry').onclick=()=>{batch=left;index=0;answered={};solved=[];ask()};window.scrollTo(0,0);
 }
 function ask(){
  const q=batch[index],[id,n]=q.split('/');
  checkpoint();
  frame(`<div class="page-title"><div><h1>${moduleName(id)}</h1><p>${moduleLessons(id)[n].title}</p></div><div class="actions"><a href="#${readPath(id,n)}" class="link">回看原课</a><button class="link" id="finish">结束练习</button></div></div>
  <section class="panel drill-settings"><div class="fit-info"><span>第 ${index+1} / ${batch.length} 题</span>${progressBar(index+1,batch.length)}</div><section class="quiz" id="drillQuestion"></section><div class="advance"><small>首次答对 ${Object.values(answered).filter(Boolean).length} 题</small><button id="nextQ" class="btn secondary" disabled>${index+1===batch.length?'查看结果':'下一题'}</button></div></section>`,'practice-page');
  questionView($('#drillQuestion'),q,(correct,first)=>{if(first&&!(q in answered))answered[q]=correct},(correct,reveal)=>{
   if(reveal&&!(q in answered))answered[q]=false;
   checkpoint();
   $('.advance small').textContent='首次答对 '+Object.values(answered).filter(Boolean).length+' 题';$('#nextQ').disabled=false;
  });
  if(q in answered){
   $('#nextQ').disabled=false;
   if(solved.includes(q)){
    $('#drillQuestion .response').innerHTML='<div class="good">本题已通过，可继续下一题。</div>';
    $$('#drillQuestion input,#drillQuestion button').forEach(x=>x.disabled=true);
   }
  }
  $('#nextQ').onclick=()=>{if(++index<batch.length)ask();else end()};$('#finish').onclick=end;
  window.scrollTo(0,0);
 }
 if(start==='resume'&&state.session)resume();else setup();
}


function sessionCard(btn=false){
 const s=state.session;if(!s)return '';
 const [id,n,lv]=s.batch[s.index].split('/');
 return `<div class="session-resume panel"><div><small>上次练习 · ${lv==='1'?'进阶题':'基础题'} · 第 ${s.index+1} / ${s.batch.length} 题</small><b>${moduleLessons(id)[n].title}</b></div>${btn?'<button class="btn secondary sm" id="resumeQuiz">继续上次练习</button>':link('practice/resume','继续练习','play','secondary sm')}</div>`;
}
function restorePlace(id,n){
 const loc=id+'/'+n,article=$('.article'),place=state.positions[loc];
 const q=state.session?.batch[state.session.index];
 const resume=document.createElement('div');resume.className='place-tools';
 if(q&&q.startsWith(loc+'/'))resume.innerHTML=link('practice/resume','返回练习','reset','secondary sm');
 if(place>.05){
  const b=document.createElement('button');b.className='link';b.textContent='回到上次阅读位置';
  b.onclick=()=>{window.scrollTo(0,Math.max(0,window.scrollY+article.getBoundingClientRect().top+place*article.offsetHeight-35));b.remove()};resume.append(b)
 }
 if(resume.childElementCount)$('h1',article).after(resume);
 let timer,moved=false,lastY=window.scrollY;
 const save=()=>{
  clearTimeout(timer);if(!moved)return;
  const f=Math.min(1,Math.max(0,(35-article.getBoundingClientRect().top)/article.offsetHeight));
  if(f>.05)state.positions[loc]=f;else delete state.positions[loc];moved=false;persist()
 };
 const move=()=>{if(window.scrollY===lastY)return;lastY=window.scrollY;moved=true;clearTimeout(timer);timer=setTimeout(save,300)};
 const prev=cleanup;
 window.addEventListener('scroll',move,{passive:true});window.addEventListener('pagehide',save);
 cleanup=()=>{save();window.removeEventListener('scroll',move);window.removeEventListener('pagehide',save);prev?.()};
}

