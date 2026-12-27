
'use strict';
const workSkills={
 embedded:['把一次开关指令变成可重复的输出','从布尔状态写到引脚电平，用定时任务同时响应按键和指示灯。','调光命令从 90% 跳到 10%，如何限制每一帧的变化，又保证最终能到达 10%？','拿两条相反的输入序列做实验。画出请求与下发值，把最慢响应时间和取整误差写进 README。'],
 industrial:['从监控日志还原生产现场','从设备端读取数据，为每个测点保留时间与质量信息，区分告警触发、确认和恢复。','监控画面连续十秒没有变化，怎样区分设备稳定和采集断流？','把一次告警的输入序列、状态迁移、时间线放在一起，标出丢样或抖动时系统的行为。'],
 robot:['验证一段运动轨迹','把角度换成坐标，再把连续运动拆成一组可检查的采样点。','机械臂的起点和终点都在目标圆外，能否保证途中也在圆外？','对比 10° 和 20° 的采样结果，保留轨迹图、命中编号和遗漏中间点的解释。'],
 iot:['把设备消息送到正确的业务','约定主题层级，选择订阅范围，验证新设备接入、空层和多条规则重叠的情况。','为什么温度看板会多出原始数据？相同读数连续两次到达时，应该合并吗？','用一张表列出输入消息、命中规则、目标消费端与实际投递次数，把误收和漏收分别统计。']
};
const fitSteps=[
 ['你最想动手做什么？','三题依次计 3、2、1 分。同分时优先第 1 题的实践意向。',['让电路板响应按键、控制灯光','给生产线开发设备监控系统','让机械臂精准抵达指定位置','把一批设备接入消息平台']],
 ['哪类问题你更愿意花时间调试？','选一种你想深入研究的现象。',['灯的亮度合适，按键却不灵敏','一个告警在几秒内反复出现','机械臂转动后偏离目标','仪表盘有时多收或漏收数据']],
 ['你目前最顺手的是哪项基础？','用已有知识决定从哪里切入。',['C 语言、循环和定时器','状态机、测试和数据处理','线性代数、向量和三角函数','网络协议、字符串和回调']]
];
function rankedDirections(answers){
 const scores=ids.map((id,i)=>({id,score:answers.reduce((a,v,n)=>a+(v===i?[3,2,1][n]:0),0)}));
 const preferred=ids[answers[0]];
 return scores.filter(r=>r.score>0).sort((a,b)=>b.score-a.score||Number(b.id===preferred)-Number(a.id===preferred));
}
function suggestions(answers){return rankedDirections(answers).map(r=>r.id)}
function focusLearningStep(node){
 if(!node?.focus)return;
 node.tabIndex=-1;
 node.focus({preventScroll:true});
}
function assessment(answers=[]){
 if(answers.length===3){
  const [first,second]=rankedDirections(answers),id=first.id,alt=second?.id,r=routes[id];
  const reason=first.score===second?.score
   ?`两条路线各得 ${first.score} 分。按第 1 题的意向，优先体验「${fitSteps[0][2][answers[0]]}」。`
   :`你最想「${fitSteps[0][2][answers[0]]}」。本方向得 ${first.score} 分，满分 6 分。`;
  state.plan=answers;persist();
  const related=alt||({embedded:'robot',industrial:'iot',robot:'embedded',iot:'industrial'})[id];
  dialog(`推荐先学${r.name}`,`<p>${reason}</p><div class="fit-facts"><b>${r.job}</b><p>${workSkills[id][1]}</p><p>第一项实践 · ${r.lab}，约 ${r.time} 分钟</p><p>结课作品 · ${projects[id].title}</p></div>
  <a class="other-fit" href="#path/${related}">${icon('layers',16)}${alt?'也符合你的选择':'可搭配学习'} · ${routes[related].name}</a>
  <div class="actions">${link('path/'+id,'查看推荐路线','book')}${action('choose','重新选择')}</div>`);
  focusLearningStep($('.modal-title h2',modal));return;
 }
 const [title,note,opts]=fitSteps[answers.length];
 dialog(title,`<div class="fit-info"><span>方向自测 · ${answers.length+1} / 3</span>${progressBar(answers.length+1,3)}</div><p>${note}</p>
 <div class="choices">${opts.map((t,i)=>`<button data-pick="${i}" style="--tone:${routes[ids[i]].color}">${icon(routes[ids[i]].icon,22)}<span>${t}</span>${icon('chev',17)}</button>`).join('')}</div>
 <div class="actions">${answers.length?'<button class="link" id="fitBack">上一步</button>':''}<a class="link" href="#paths">直接浏览路线</a></div>`);
 $$('[data-pick]',modal).forEach(b=>b.onclick=()=>assessment(answers.concat(+b.dataset.pick)));
 if(answers.length)$('#fitBack').onclick=()=>assessment(answers.slice(0,-1));
 focusLearningStep($('.modal-title h2',modal));
}
function pathTools(id){
 const r=routes[id],c=workSkills[id];
 return `<div class="path-tools"><section><h3>${icon('wrench')} ${c[0]}</h3><p>${c[1]}</p></section>
 <section><h3>${icon('help')} 工程问题</h3><p>${c[2]}</p></section><section><h3>${icon('cube')} 作品建议</h3><p>${c[3]}</p></section></div>
 <div class="path-stages panel"><div class="section-row"><b>核心进度 · ${countStage(id)}/7</b><span>4 节短课 · 1 个实验 · 1 次审查 · 1 个项目</span></div><div class="ticks">${stages(id).map((s,i)=>`<a href="#${s.loc}${i===5?'/review':''}" title="${s.title}" class="${s.done?'complete':''}">${s.done?icon('check',16):''}${i<4?'课 '+(i+1):['实验','审查','项目'][i-4]}</a>`).join('')}</div>
 <small><a class="link" href="#plan/${id}">上机任务单</a>包括这 7 项核心任务、排障工单和作品，共 9 项。项目通过在线测试或完成四步手动自测均可计入进度，两类结果分别记录。进阶题可选。</small></div>`;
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
function reviewQuizKeys(){
 return [...new Set([...Object.keys(state.missed),...Object.keys(state.assisted)])];
}
function markAnswer(key,correct,option){
 const [id,idx,level]=key.split('/'),qid=id+'/'+idx;
 const at=state.attempts[key]??=[0,0];at[0]++;
 if(correct){
  (level==='0'?state.done:state.advanced)[qid]=true;
  for(const field of ['missed','quizDrafts','wrongOptions','assisted'])delete state[field][key];
 }else{
  at[1]++;state.missed[key]=true;
  if(Number.isInteger(option))state.wrongOptions[key]=option;
 }
}
function noteSession(key,correct,seen=false){
 const s=state.session;if(!s||s.batch[s.index]!==key)return;
 if(!(key in s.answered))s.answered[key]=correct&&!seen;
 if(correct&&!s.solved.includes(key))s.solved.push(key);
}
function questionView(el,key,onResult,advance,rotation){
 const q=quizFor(key),[id,n,lv]=key.split('/'),done=(lv==='1'?state.advanced:state.done)[id+'/'+n];
 const seen=!!state.assisted[key],offset=rotation??(Number(state.assisted[key])||0);
 const order=q.options.map((_,i)=>(i+offset)%q.options.length);
 const pending=state.missed[key]||seen;
 const badge=pending?(done?'曾答对 · 待复习':'待重做'):(done?label('已通过'):'');
 const linked=!advance&&state.session?.batch[state.session.index]===key&&!state.session.solved.includes(key);
 el.innerHTML=`<div class="section-row"><h2 aria-describedby="${el.id}-prompt">${lv==='0'?'随堂练习':'进阶练习'}</h2><span class="passmark">${badge}</span></div><p id="${el.id}-prompt">${escapeText(q.question)}</p>
 ${linked?'<small>这也是上次练习中的当前题。本次作答会同步到练习记录。</small>':''}
 <form>${order.map((k,i)=>`<label><input type="radio" name="option" required value="${k}" ${state.quizDrafts[key]===k?'checked':''}><span>${'ABCD'[i]}.</span> ${escapeText(q.options[k])}</label>`).join('')}
 <div class="response" role="status"></div><div class="actions"><button class="btn primary sm" type="submit">提交答案</button><button type="button" class="link hint">${icon('help',16)}思路提示</button><button type="button" class="link reveal">查看解析</button></div></form>`;
 const form=$('form',el),feedback=$('.response',el),submit=$('button[type=submit]',el);
 const why=()=>`<b>答案 ${'ABCD'[order.indexOf(q.answer)]}</b><p>${escapeText(q.explain)}</p>`;
 const advice=()=>`<p>${escapeText(q.hint)}</p>`;
 let first=true,showing=false;
 function explain(){
  if(showing)return;
  showing=true;
  const reviewOnly=done&&!pending&&first&&!advance&&!state.missed[key];
  const shift=offset%q.options.length+1;
  if(!reviewOnly){
   if(!done||state.missed[key])state.assisted[key]=shift;
   delete state.quizDrafts[key];delete state.wrongOptions[key];
   noteSession(key,false);persist();
  }
  const text=reviewOnly?'本题曾答对，回看解析不会加入错题本。':'查看解析不计通过。收起后，选项会换个顺序，请独立作答。';
  feedback.innerHTML=`<div class="retry">${why()}<p>${text}</p><button type="button" class="btn secondary sm retry-quiz">${reviewOnly?'收起解析':'收起解析，换序重做'}</button></div>`;
  $$('input',form).forEach(input=>input.disabled=true);
  submit.disabled=true;submit.hidden=true;
  $('.hint',el).hidden=$('.reveal',el).hidden=true;
  $('.retry-quiz',el).onclick=()=>{
   questionView(el,key,onResult,advance,reviewOnly?offset:shift);
   $('input',el).focus?.();
  };
  advance?.(false,true);
  focusLearningStep(feedback);
  feedback.scrollIntoView?.({block:'nearest'});
 }
 function showWrong(restored){
  $('.passmark',el).textContent=done?'曾答对 · 待复习':'待重做';
  feedback.innerHTML=`<div class="retry"><b>${restored?'上次未答对，请换一个选项':'已加入错题本，换个思路试试'}</b>${advice()}</div>`;
  submit.disabled=true;submit.textContent='重新选择后提交';
 }
 $('.hint',el).onclick=()=>{feedback.innerHTML=`<div class="retry"><b>解题思路</b>${advice()}</div>`};
 $('.reveal',el).onclick=explain;
 const selection=()=>{
  const v=new FormData(form).get('option');
  return v===null?-1:Number(v);
 };
 form.onchange=()=>{
  if(showing)return;
  const choice=selection();if(!order.includes(choice))return;
  state.quizDrafts[key]=choice;persist();
  if(choice===state.wrongOptions[key])return showWrong(true);
  feedback.innerHTML='';submit.disabled=false;submit.textContent='提交答案';
 };
 form.onsubmit=e=>{
  e.preventDefault();if(showing||submit.disabled)return;
  const answer=selection();if(!order.includes(answer))return;
  const correct=answer===q.answer;
  markAnswer(key,correct,answer);noteSession(key,correct,seen);
  onResult?.(correct,first&&!seen);persist();
  if(correct){
   $('.passmark',el).innerHTML=label('已通过');
   feedback.innerHTML=`<div class="good"><b>${seen?'重做正确':'回答正确'}</b><p>${escapeText(q.explain)}</p></div>`;
   $$('input,button',form).forEach(b=>b.disabled=true);
   $('.hint',el).hidden=$('.reveal',el).hidden=true;
   submit.disabled=true;submit.textContent='已通过';
  }else showWrong(false);
  first=false;
  advance?.(correct,false);
  if(correct){
   focusLearningStep(feedback);
   feedback.scrollIntoView?.({block:'nearest'});
  }else $(`input[value="${answer}"]`,form)?.focus?.();
 };
 if(Number.isInteger(state.wrongOptions[key])&&state.quizDrafts[key]===state.wrongOptions[key])showWrong(true);
 else if(seen)feedback.textContent='上次看过解析，选项顺序已调整。独立答对后会移出待复习列表。';
}
function attachLesson(id,n){
 const q=id+'/'+n,box=$('#basicQuiz'),advanced=$('#advancedQuiz');
 questionView(box,q+'/0',correct=>{
  if(!correct)return;
  const lessons=moduleLessons(id),t=topicOf(id);
  const next=lessons.findIndex((_,i)=>i>n&&!state.done[id+'/'+i]);
  const stage=t?null:nextStage(id);
  state.last=t?topicNext(t):next>=0?'lesson/'+id+'/'+next:stage.loc+(stage.loc==='project/'+id?'/review':'');
  if(stage?.done)state.last='path/'+id;
  $('#outline').innerHTML=lessonList(id,n);$('#learnProgress').innerHTML=progressBar(progress(id),lessons.length);$('#learnCount').textContent=progress(id)+'/'+lessons.length;
 });
 if(state.missed[q+'/1'])$('#extraMark').textContent='待复习';
 questionView(advanced,q+'/1',correct=>{$('#extraMark').textContent=correct?'已通过':'待复习'});
 $('#jumptoq').onclick=()=>{
  focusLearningStep($('h2',box));
  box.scrollIntoView({block:'start'});
 };
 const article=$('.article'),meter=$('#readingbar');
 const sidebar=$('.with-aside .sticky'),narrow=window.matchMedia?.('(max-width: 940px)');
 // Keep the outline in the same reading and tab order as the stacked layout.
 const arrange=()=>{
  if(!sidebar||!narrow||sidebar.parentElement.firstElementChild===(narrow.matches?article:sidebar))return;
  const active=document.activeElement;
  if(narrow.matches)article.after(sidebar);else article.before(sidebar);
  if(sidebar.contains(active))active.focus({preventScroll:true});
 };
 arrange();narrow?.addEventListener?.('change',arrange);
 const scroll=()=>{const rect=article.getBoundingClientRect();const portion=Math.min(1,Math.max(0,(window.innerHeight-rect.top)/Math.max(1,rect.height)));meter.style.width=(portion*100)+'%'};
 window.addEventListener('scroll',scroll,{passive:true});scroll();
 cleanup=()=>{window.removeEventListener('scroll',scroll);narrow?.removeEventListener?.('change',arrange)};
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
 $('#termList').onclick=e=>{
  const button=e.target.closest('[data-pin]'),pin=button?.dataset.pin;
  if(!pin)return;
  const index=$$('#termList [data-pin]').indexOf(button);
  state.pins=state.pins.includes(pin)?state.pins.filter(t=>t!==pin):state.pins.concat(pin);
  persist();display();
  const pins=$$('#termList [data-pin]');
  (pins[index]||pins.at(-1)||$('[data-filter="pinned"]')).focus();
 };
 display();
}
function practice(start,mode){
 const isWrong=start==='mistakes';
 const returnTo=state.last==='practice/resume'?state.session?.returnTo:state.last;
 const dirs=ids.concat(topicList().map(t=>t.id));
 const all=dirs.flatMap(id=>moduleLessons(id).flatMap((_,n)=>[id+'/'+n+'/0',id+'/'+n+'/1']));
 let direction=dirs.includes(start)?start:'all',kind=isWrong?'wrong':mode==='advanced'?'advanced':'both',batch=[],index=0,answered={},solved=[];
 const options=[['both','全部练习'],['basic','基础题'],['advanced','进阶题'],['wrong','错题与待复习']];
 function setup(){
  const pending=reviewQuizKeys();
  frame(`${crumbs([['me','我的学习'],[null,'专项练习']])}<div class="page-title"><div><h1>专项练习</h1><p>按路线练习，也可以只重做错题。提交后先给思路提示，解析由你决定何时展开。</p></div>${link('transfer','换题复测','aim','secondary sm')}</div>
  ${sessionCard(true)}<section class="panel drill-settings"><h3>学习方向</h3><div class="presets">${['all',...dirs].map(id=>`<button data-dir="${id}">${id==='all'?'全部方向':moduleName(id)}</button>`).join('')}</div>
  <h3>题目范围</h3><div class="presets">${options.map(([k,t])=>`<button data-kind="${k}">${t}</button>`).join('')}</div>
  <div class="drill-start"><span id="drill-summary" role="status"></span><div class="actions"><button class="btn secondary" id="mix">随机抽 5 题</button><button class="btn primary" id="begin">开始练习</button></div></div></section><div id="wrongList"></div>`,'practice-page');
  function change(){
   $$('[data-dir]').forEach(b=>b.setAttribute('aria-pressed',b.dataset.dir===direction));$$('[data-kind]').forEach(b=>b.setAttribute('aria-pressed',b.dataset.kind===kind));
   const inDirection=q=>direction==='all'||q.startsWith(direction+'/');
   $('[data-kind="wrong"]').textContent='错题与待复习 · '+pending.filter(inDirection).length;
   batch=all.filter(q=>inDirection(q)&&(kind==='both'||(kind==='wrong'?(state.missed[q]||state.assisted[q]):q.endsWith(kind==='basic'?'/0':'/1'))));
   $('#drill-summary').textContent=batch.length?`共 ${batch.length} 题，已通过 ${batch.filter(q=>{const [i,n,k]=q.split('/');return !state.missed[q]&&!state.assisted[q]&&(k==='0'?state.done:state.advanced)[i+'/'+n]}).length} 题`:'当前范围没有待复习的题目。';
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
   startBatch(batch);
  }
  $('#begin').onclick=()=>startSession();
  $('#mix').onclick=()=>startSession(true);
  change();window.scrollTo(0,0);
 }
 function resume(){({batch,index,answered,solved,kind,direction}=state.session);ask()}
 function checkpoint(){
  state.session={batch,index,answered,solved,direction,kind};
  if(returnTo)state.session.returnTo=returnTo;
  const track='practice/'+batch[index].split('/')[0];
  state.last='practice/resume';
  if(state.history[0]!==track)state.history=[track,...state.history.filter(loc=>loc!==track)].slice(0,12);
  persist();
 }
 function startBatch(list){
  batch=list;index=0;answered={};solved=[];
  // Resume retains the submitted option and hint. A fresh attempt should
  // not reveal which option was wrong in a previous round.
  for(const q of batch){
   if(Number.isInteger(state.wrongOptions[q])&&state.quizDrafts[q]===state.wrongOptions[q])delete state.quizDrafts[q];
   delete state.wrongOptions[q];
  }
  ask();
 }
 function end(){
  state.session=null;
  if(state.last==='practice/resume')state.last=returnTo||(direction==='all'?'practice':'practice/'+direction);
  persist();
  const attempted=Object.keys(answered),correct=Object.values(answered).filter(Boolean).length;
  const left=attempted.filter(q=>!solved.includes(q)),fixed=attempted.filter(q=>!answered[q]&&solved.includes(q)).length;
  const remaining=batch.filter(q=>!(q in answered));
  const recap=left.map(q=>{
   const [id,n]=q.split('/');
   return `<p class="recap">${escapeText(quizFor(q).question)} <a class="link" href="#${readPath(id,n)}">回看原课</a></p>`;
  }).join('');
  frame(`<section class="panel drill-settings"><h1>本次练习</h1>
  <p>共 ${batch.length} 题，已作答或查看解析 ${attempted.length} 题。首次答对 ${correct} 题，重做通过 ${fixed} 题，待复习 ${left.length} 题。${remaining.length?'另有 '+remaining.length+' 题未作答。':''}</p>
  ${progressBar(correct+fixed,batch.length)}${recap}
  <div class="actions">
   ${left.length?'<button class="btn primary" id="retry">重做待复习题</button>':''}
   ${remaining.length?`<button class="btn ${left.length?'secondary':'primary'}" id="continueLeft">继续未答的 ${remaining.length} 题</button>`:''}
   <button class="btn secondary" id="restart">重新选题</button>${link('me','查看进度','chart','secondary')}
  </div></section>`,'practice-page');
  $('#restart').onclick=()=>{setup();focusLearningStep($('.practice-page h1'))};
  if(left.length)$('#retry').onclick=()=>startBatch(left);
  if(remaining.length)$('#continueLeft').onclick=()=>startBatch(remaining);
  focusLearningStep($('.practice-page h1'));
  window.scrollTo(0,0);
 }
 function ask(){
  const q=batch[index],[id,n]=q.split('/');
  checkpoint();
  const correctCount=()=>Object.values(answered).filter(Boolean).length;
  frame(`<div class="page-title"><div><h1>${moduleName(id)}</h1><p>${moduleLessons(id)[n].title}</p></div>
   <div class="actions"><a href="#${readPath(id,n)}" class="link">回看原课</a><a href="#me" class="link">暂停练习</a><button class="link" id="finish">结束练习</button></div>
  </div>
  <section class="panel drill-settings">
   <div class="fit-info"><span>第 ${index+1} / ${batch.length} 题</span>${progressBar(index+1,batch.length)}</div>
   <section class="quiz" id="drillQuestion"></section>
   <div class="advance"><small>本轮首次答对 ${correctCount()} 题</small>
    <div class="actions"><button id="skipQ" class="link">先跳过</button><button id="nextQ" class="btn secondary" disabled>${index+1===batch.length?'查看结果':'下一题'}</button></div>
   </div>
  </section>`,'practice-page');
  function answeredNow(){
   $('.advance small').textContent='本轮首次答对 '+correctCount()+' 题';
   $('#skipQ').hidden=true;$('#nextQ').disabled=false;
  }
  questionView($('#drillQuestion'),q,null,()=>{checkpoint();answeredNow()});
  if(q in answered){
   answeredNow();
   if(solved.includes(q)){
    $('#drillQuestion .response').innerHTML=`<div class="good"><b>本题已通过，可继续下一题。</b><p>${escapeText(quizFor(q).explain)}</p></div>`;
    $$('#drillQuestion input,#drillQuestion button').forEach(x=>x.disabled=true);
   }
  }
  function next(){if(++index<batch.length)ask();else end()}
  $('#skipQ').onclick=()=>{if(!(q in answered))next()};
  $('#nextQ').onclick=()=>{if(q in answered)next()};
  $('#finish').onclick=end;
  window.scrollTo(0,0);
  const heading=$('#drillQuestion h2');
  focusLearningStep(heading);
  heading.scrollIntoView?.({block:'nearest'});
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

