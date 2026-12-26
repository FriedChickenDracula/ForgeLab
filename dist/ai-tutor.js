
'use strict';
// The subject index is fitted from the current course data. Intent labels use a
// multinomial naive Bayes classifier over hand-written local training examples.
const localTutor=(()=>{
 let idx,models;
 const train={
  lesson:['这节课讲什么','这个是什么意思','为什么这么算','给我解释原理','这两者有什么区别','是什么 能讲一下吗','我没听懂这个概念','从头讲一遍','讲一下这节课'],
  case:['能举个例子吗','换一个例子','算一遍具体数字','给一组数据演示','结合实例分析','举个实际的例子','哪组反例能暴露问题','手算一遍','来个具体案例'],
  hint:['给点提示','给个思路','题目不会做','不要给答案','这题怎么想','给点线索','只提示下一步','我做错了 给我一个提示'],
  quiz:['考考我','来一道题','出道题','出两道题','我想做题','测一下我','来个小测','练习一下','给我出题','练一题','考一下'],
  plan:['接下来学什么','先学哪一个','从哪里开始','帮我安排学习计划','我该学什么','今天学什么','我有哪些错题','帮我复习错题','推荐学习路线','下一步先做什么','给我推荐']
 };
 const features=q=>(q.normalize('NFKC').toLowerCase().match(/[a-z_][a-z0-9_]*|\d+|[\u3400-\u9fff]+|[+#]/g)||[]).flatMap(w=>{
  if(!/^[\u3400-\u9fff]/.test(w))return [w];
  const a=Array.from(w);
  return [...a,...a.slice(1).map((c,i)=>a[i]+c),...a.slice(2).map((c,i)=>a[i]+a[i+1]+c)]
 });
 const counts=a=>{const data=new Map();a.forEach(k=>data.set(k,(data.get(k)||0)+1));return data};
 function intent(s){
  if(/需求|测试用例|文档规范|编写文档|README|追溯矩阵|设计用例|写文档/i.test(s)&&!/考考|给我出题/.test(s))return 'docs';
  if(/提示词|prompt/i.test(s)&&!/出题|举例/.test(s))return 'lesson';
  if(!models){
   const rows=Object.entries(train).map(([k,qs])=>[k,qs.flatMap(features)]);
   const vocab=new Set(rows.flatMap(([,ws])=>ws));
   models={vocab,data:rows.map(([k,ws])=>[k,counts(ws),ws.length+.6*vocab.size])}
  }
  const items=features(s).filter(k=>models.vocab.has(k));
  if(!items.length)return 'lesson';
  const scores=models.data.map(([k,c,n])=>[k,items.reduce((a,w)=>a+Math.log(((c.get(w)||0)+.6)/n),0)]).sort((a,b)=>b[1]-a[1]);
  if(scores[0][0]==='plan'&&!/接下来|安排|计划|先|下一步|错题|学什么|学啥|推荐|从哪|入门|从何/.test(s))return 'lesson';
  if(scores[0][0]==='quiz'&&!/考考|出题|做题|练习|测验|道题|一题|小测|测一|考一|练一/.test(s))return 'lesson';
  if(scores[0][0]==='hint'&&!/题|提示|思路|答案|线索|做错/.test(s))return 'lesson';
  if(scores[0][0]==='case'&&!/例|数值|演示|场景|算一遍|手算/.test(s))return 'lesson';
  return scores[0][0]
 }
 const synonyms={
  embedded:['GPIO 高低电平 LED 闪灯','非阻塞 delay millis 翻转','PWM 占空比 脉宽 频率 周期 亮度','analogWrite 调光 分辨率 取整'],
  industrial:['传感器 质量码 坏数据','报警状态 报警与事件','温度 告警 77 恢复 上下限 报警反复跳变 滞回 死区 防抖','报警回放 丢样'],
  robot:['二维坐标系 机械臂','肩角 弧度 三角函数','机械臂正解 相对角 正运动学','目标可达 工作空间'],
  iot:['消息代理 broker MQTT','MQTT 主题层级','MQTT 加号 井号 通配符 + #','MQTT 测试 空层'],
  mes:['SQL 左连接 漏检 count left join','SQL 复检 最新 row_number 窗口函数','递归 CTE 物料追溯 SQL with recursive'],
  adc:['量化 步长 电压 ADC','采样混叠 奈奎斯特 采样率失真','移动平均 滤波 窗口延迟'],
  pi:['温度模型 时间常数','温控 PI 比例积分 稳态误差 Ki Kp','抗积分饱和 超调 负载扰动'],
  can:['CAN 总线仲裁 标识符 优先级','CAN 解码 小端序 DBC 转速','CAN 数据过期 超时 新鲜度'],
  modbus:['Modbus 地址偏移 40001','寄存器 补码 倍率 负数 温度','低字在前 Modbus 32位 大端 小端 字序'],
  ik:['机械臂 逆运动学 逆解 肘角','机械臂 限位 越界','雅可比 奇异点 奇异姿态'],
  aicoach:['AI 提问 提示词 问模型 大模型 工程手册','AI 生成代码 审查 反例','AI 验证记录 证据 工程文档'],
  aiml:['kNN 机器学习 故障 分类 最近邻','数据泄漏 批次 验证集 训练集','混淆矩阵 召回率 精确率 漏报 漏检 误报 分类阈值']
 };
 function build(){
  const entries=[],df=new Map();
  for(const id of [...ids,...topicList().map(t=>t.id)]){
   moduleLessons(id).forEach((c,n)=>{
    const words=features([c.title,c.intro,...c.sections.map(s=>s.heading+' '+s.text)].join(' ')),focus=features((synonyms[id]?.[n]||'')+' '+c.title);
    const bag=counts(words.concat(focus,focus,focus,focus));
    for(const term of bag.keys())df.set(term,(df.get(term)||0)+1);
    entries.push({id,n,c,bag,boost:new Set(focus)})
   })
  }
  const weight=w=>Math.log((entries.length+1)/(1+(df.get(w)||0)))+.5;
  for(const e of entries){
   let a=0;
   for(const [w,n] of e.bag){const x=(1+Math.log(n))*weight(w)*(e.boost.has(w)?2.5:1);a+=x*x;e.bag.set(w,x)}
   e.norm=Math.sqrt(a)
  }
  return {entries,df,weight}
 }
 function find(s,current){
  idx??=build();
  const stripped=s.replace(/(用\s*ai.*学|ai\s*辅导|用大模型.*学|提示词)/ig,'提问设计 大模型 读手册').replace(/训练模型/g,'kNN 机器学习 分类模型').replace(/(给我|一下|什么|为什么|怎么|讲讲|请问|能不能|帮我|意思|举个|例子|举例|这题|提示|练习|出题|考考我|解释|一个|在哪|这节课|思路|原理|请|这道题|只给|如何|从头|题目|可以|复习|我要|我想|这个|是啥|做题|上次|它的)/g,' ');
  const words=[...new Set(features(stripped))].filter(w=>idx.df.has(w)&&(!/^[\u3400-\u9fff]$/.test(w)||idx.df.get(w)<4));
  const match=words.filter(w=>w.length>1&&!/^\d+$/.test(w)||['+','#'].includes(w));
  const context=idx.entries.find(x=>x.id===current?.id&&x.n===current.n);
  if(!match.length)return {main:context,extra:[],words:[]};
  const scores=idx.entries.map(e=>{
   const cover=match.filter(w=>e.bag.has(w));
   const score=words.reduce((n,w)=>n+idx.weight(w)*(e.bag.get(w)||0),0)/e.norm;
   return {e,cover,score:score*(e===context?1.35:1)}
  }).filter(x=>x.cover.length).sort((a,b)=>b.score-a.score);
  const top=scores[0];
  if(!top)return {main:context,extra:[],words:[]};
  return {main:top.e,extra:scores.slice(1,3).filter(v=>v.score>.34*top.score).map(v=>v.e),words:top.cover}
 }
 function sections(result,mode){
  const {c}=result.main;
  const rows=c.sections.map((s,i)=>({s,i,rank:result.words.reduce((n,w)=>n+(s.heading.toLowerCase().includes(w)?4:s.text.toLowerCase().includes(w)?1:0),0)}));
  if(mode==='case')for(const r of rows)r.rank+=(r.s.code?3:0)+(/\d/.test(r.s.text)?3:0)+(/举例|手算|例如|比如|示例/.test(r.s.text)?2:0);
  rows.sort((a,b)=>b.rank-a.rank||a.i-b.i);
  return rows.slice(0,mode==='case'?1:2).sort((a,b)=>a.i-b.i).map(r=>r.s)
 }
 return {find,intent,sections}
})();
function tutorContext(){
 const [view,id,n]=location.hash.slice(1).split('/');
 if(['study','lesson'].includes(view)&&(topicOf(id)||ids.includes(id))&&moduleLessons(id)[+n])return {id,n:+n};
 if(view==='practice'&&state.session){const [k,i]=state.session.batch[state.session.index].split('/');return {id:k,n:+i}}
 if(view==='fix'&&topicOf(id))return {id,n:repairCase(id).unit};
 if(view==='workshop'&&topicOf(id))return {id,n:firstLesson(topicOf(id))};
 if(['studio','lab','path','project','ticket'].includes(view)&&ids.includes(id))return {id,n:view==='lab'?2:3};
 return null
}
function tutorPlan(){
 const wrong=Object.keys(state.missed).sort((a,b)=>(state.attempts[b]?.[1]||0)-(state.attempts[a]?.[1]||0)),hot=wrong[0]?.split('/');
 const track=ids.includes(state.focus)?state.focus:'industrial';
 const candidate=state.last&&/^(study|fix|lesson|lab|studio|workshop)\//.test(state.last)?state.last:nextStage(track).loc;
 const next=topicList().find(t=>!state.topicPass[t.id]&&progress(t.id)>0)||topicOf('aiml');
 const actions=hot?[[readPath(hot[0],hot[1]),'回看最需要巩固的一课',moduleLessons(hot[0])[hot[1]].title],['practice/mistakes','独立重做',wrong.length+' 道错题']]:[[candidate,'继续上次任务',describeLoc(candidate)],['study/aicoach/0','学习 AI 提问','用手册核对 PWM 结论']];
 actions.push([state.topicPass[next.id]?'docs/'+track:topicNext(next),state.topicPass[next.id]?'整理成果':'动手验证',state.topicPass[next.id]?'把验收证据写进需求文档':next.title]);
 return actions.map(([path,name,task])=>`<a class="tutor-step" href="#${path}"><b>${name}</b><span>${escapeText(task)}</span></a>`).join('')
}
function tutorAsk(text='',direct=''){
 const home=tutorContext();let current=home,previous='',prompt='';
 const samples=home?['这节课讲什么','举个例子','只给思路提示','考考我']:['PWM 占空比怎么算','CAN 怎么判断过期','精确率和召回率','帮我安排学习计划'];
 dialog('工栈助教',`<div class="local-explain"><span>本机检索</span>根据课程原文和学习记录回答</div>
 <div id="tutorThread"></div>
 <form id="askTutor"><label class="sr-ai" for="tutorText">向工栈助教提问</label><textarea id="tutorText" rows="2" maxlength="450" placeholder="试试问「为什么要按批次划分训练集？」" autofocus></textarea><div class="actions"><button class="btn primary sm" type="submit">${icon('spark',16)}提问</button><button class="link" type="button" id="tutorModel">准备大模型提问</button></div></form>
 <div class="presets tutor-samples">${samples.map(n=>`<button data-ask="${n}">${n}</button>`).join('')}</div><details class="why-tutor"><summary>助教怎样回答问题？</summary><p>朴素贝叶斯分类器识别问题类型，TF-IDF 匹配站内讲义。回答摘录自课程，可能匹配不准。需要自由对话时可整理问题交给大模型。输入只在当前窗口使用。</p></details>`,'tutor-modal');
 const thread=$('#tutorThread'),input=$('#tutorText');
 function ask(q,forced){
  q=q.trim();if(!q)return input.focus();
  const mode=forced||localTutor.intent(q),result=localTutor.find(forced&&current?'':q,current);
  let lead='',extra='',footer='',key='',lesson=null;
  if(!result.main&&['quiz','hint','case'].includes(mode)){
   const old=state.last.split('/'); const key=Object.keys(state.missed)[0]?.split('/');
   const id=key?.[0]||(['study','lesson'].includes(old[0])?old[1]:'aicoach');const n=+(key?.[1]??(['study','lesson'].includes(old[0])?old[2]:0));
   result.main={id,n,c:moduleLessons(id)[n]};
  }
  if(mode==='docs'){
   const d=aiDirection();
   lead='<b>先把需求写到可以判定通过或失败</b><p>用“给定什么状态、输入什么值、应该观察到什么”来写。比如工业软件项目中，未告警时已连续命中 1 次，再收到 80 °C，预期应切换为告警并清零计数。把 80 改为 79.9，再看状态和计数是否都符合设计。</p><p>给需求、接口、用例分别编号。项目 README 写清运行方法和限制，验证记录单独保留实测和预期。</p>'+link('docs/'+d,'查看规范和项目模板','note','secondary sm');
   prompt=q+'。请给出一个可以自己复核的文档示例，未运行的用例不得填写实测结果。'
  }else if(mode==='plan'){
   lead=`<b>建议学习顺序</b>${tutorPlan()}`;
   prompt='根据下列学习记录，帮我做一份 30 分钟的工程学习计划，先复习后动手，每一步给出可验证的结果。\n'+Object.keys(state.missed).length+' 道错题，已通过 '+Object.keys(state.done).length+' 节课。'
  }else if(result.main){
   let {id,n,c}=result.main;current={id,n};lesson=c;
   const active=state.session?.batch[state.session.index],pair=id+'/'+n;
   key=active?.startsWith(pair+'/')?active:pair+'/'+(state.missed[pair+'/1']?'1':'0');
   const quiz=quizFor(key);
   lead=`<a class="tutor-origin" href="#${readPath(id,n)}">${icon('book',15)}${escapeText(c.title)}</a>`;
   if(mode==='quiz')lead+=`<p>先独立作答。这道题会计入课程记录。</p><section class="quiz"></section>`;
   else if(mode==='hint')lead+=`<p>${escapeText(quiz.question)}</p><div class="tutor-quote"><b>先想这一步</b><p>${escapeText(quiz.hint)}</p></div>`;
   else lead+=localTutor.sections(result,mode).map(s=>`<div class="tutor-quote"><b>${escapeText(s.heading)}</b><p>${escapeText(s.text)}</p>${s.code?codeBlock(s.code):''}</div>`).join('');
   const source=readingList().find(s=>s.id===id&&s.related.includes(n));
   extra=`<div class="tutor-links"><a class="link" href="#${topicOf(id)?'workshop':'lab'}/${id}">${icon('flask',15)}配套实验</a>${source?`<a href="${escapeText(source.url)}" class="link" target="_blank" rel="noreferrer">${icon('book',15)}核对原文</a>`:''}</div>`;
   footer=`<div class="presets followup">${mode!=='case'?'<button data-next="case">换个例子</button>':''}${mode!=='hint'?'<button data-next="hint">给点提示</button>':''}${mode!=='quiz'?'<button data-next="quiz">考考我</button>':''}</div>`;
   if(result.extra.length)extra+=`<details class="why-tutor"><summary>还有 ${result.extra.length} 节相关课程</summary>${result.extra.map(x=>`<a class="tutor-step" href="#${readPath(x.id,x.n)}">${escapeText(x.c.title)}</a>`).join('')}</details>`;
   prompt=`我学到《${c.title}》。${previous?'上一个问题是「'+previous+'」。':''}\n本次问题为「${q}」。\n${mode==='hint'||mode==='quiz'?'练习题是 '+quiz.question:''}\n参考讲义\n${c.sections.map(s=>s.heading+'　'+s.text).join('\n')}\n${source?'可核对的出处 '+source.url:''}`
  }else{
   lead='<b>还没找到对应讲义</b><p>加一个专业词试试，比如「MQTT 通配符」或「PI 温控」。也可以把问题整理给大模型。</p>';
   prompt=q
  }
  previous=q;
  const turn=document.createElement('div');turn.className='tutor-turn';
  turn.innerHTML=`<div class="tutor-q">${escapeText(q)}</div><div class="tutor-a">${lead}${extra}${footer}</div>`;
  turn._ctx=current;thread.append(turn);
  if(key&&lesson&&mode==='quiz')questionView($('.quiz',turn),key,correct=>{
   if(correct&&home&&readPath(home.id,home.n)===readPath(turn._ctx.id,turn._ctx.n)&&$('#outline',app)){
    const {id,n}=home,total=moduleLessons(id).length;
    $('#outline').innerHTML=lessonList(id,n);$('#learnCount').textContent=progress(id)+'/'+total;$('#learnProgress').innerHTML=progressBar(progress(id),total);
    const mark=$(key.endsWith('/1')?'#advancedQuiz .passmark':'#basicQuiz .passmark',app);if(mark)mark.innerHTML=label('已通过')
   }
  });
  input.value='';thread.scrollTop=turn.offsetTop-thread.offsetTop;
 }
 $('#askTutor').onsubmit=e=>{e.preventDefault();ask(input.value)};
 input.onkeydown=e=>{if(e.key==='Enter'&&!e.isComposing&&!e.shiftKey){e.preventDefault();ask(input.value)}};
 modal.querySelector('.tutor-samples').onclick=e=>{if(e.target.dataset.ask)ask(e.target.dataset.ask)};
 thread.onclick=e=>{const b=e.target.closest('[data-next]');if(!b)return;const turn=b.closest('.tutor-turn');current=turn._ctx||current;ask(b.textContent,b.dataset.next)};
 $('#tutorModel').onclick=()=>{
  const t=input.value.trim();
  const context=current?moduleLessons(current.id)[current.n]:null;
  modelBrief(`你是一名面向软件工程学生的工程助教。用中文讲解，先给直观的解释和一组可以手算的例子，再问一个问题，等我作答后再讲答案。区分给定资料、推断与待核实项，不要编造出处。\n\n${t?(context?'当前课程 '+context.title+'\n':'')+t:prompt||'请根据我的基础推荐一条工业软件学习路线。'}`)
 };
 if(text||home)ask(text||'这节课讲什么',direct||(!text?'lesson':''));
}

