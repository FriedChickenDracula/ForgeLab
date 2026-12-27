
'use strict';
const courseIds=['embedded','industrial','robot','iot'];
function emptyProgress(){
 return {
  reviewSchedule:{},warmups:{},docs:{},repairs:{},topicDraft:{},topicPass:{},readingPins:[],saved:[],labs:{},checks:{},
  notes:{},lessonNotes:{},review:{},ide:{},drafts:{},done:{},advanced:{},attempts:{},missed:{},
  quizDrafts:{},wrongOptions:{},assisted:{},session:null,
  casework:null,casePass:'',orders:{},finished:{},portfolios:{},bench:{},plc:null,plcPass:'',
  last:'',history:[],focus:'',plan:[],pins:[],positions:{}
 };
}
function sanitizeState(raw,strict=false){
 const data=emptyProgress(),plain=o=>o&&typeof o==='object'&&!Array.isArray(o);
 function check(test){if(!test&&strict)throw new Error('无效的进度数据');return test}
 if(!check(plain(raw)))return data;
 const text=(v,max=20000)=>typeof v==='string'&&check(v.length<=max)?v:'';
 if(window.Transfer?.restore)data.reviewSchedule=window.Transfer.restore(raw.reviewSchedule);
 if(window.FirstLab?.restore)data.warmups=window.FirstLab.restore(raw.warmups);
 const legacyQuiz=plain(raw.quizDrafts)&&plain(raw.attempts)&&!plain(raw.assisted)&&!plain(raw.wrongOptions);
 const units=topicList(),allowed=new Set(['case','plc','capture','practice','practice/mistakes','practice/resume','practice/all']),questionIds=new Set();
 for(const id of courseIds){
  for(const kind of ['start','replay','docs','lab','project','studio','path','plan','ticket','portfolio'])allowed.add(kind+'/'+id);
  for(const loc of ['project/'+id+'/review','studio/'+id+'/bench','portfolio/'+id+'/route','portfolio/'+id+'/project'])allowed.add(loc);
  for(let n=0;n<4;n++)allowed.add('lesson/'+id+'/'+n);
 }
 for(const id of [...courseIds,...units.map(t=>t.id)]){
  allowed.add('practice/'+id);
  allowed.add('practice/'+id+'/advanced');
 }
 for(const t of units){
  allowed.add('workshop/'+t.id);allowed.add('fix/'+t.id);
  t.lessons.forEach((c,i)=>allowed.add('study/'+t.id+'/'+i));
 }
 for(const key of window.Transfer?.keys?.()||[])allowed.add('transfer/'+key);
 const loc=v=>allowed.has(v);
 if(strict)check(['done','checks','notes','labs','ide','drafts','attempts','missed'].every(k=>plain(raw[k]))&&Array.isArray(raw.saved));
 data.saved=Array.isArray(raw.saved)?courseIds.filter(k=>raw.saved.includes(k)):[];
 if(typeof raw.last==='string'&&loc(raw.last))data.last=raw.last;
 data.focus=courseIds.includes(raw.focus)?raw.focus:'';
 if(Array.isArray(raw.history))data.history=[...new Set(raw.history.filter(e=>typeof e==='string'&&loc(e)))].slice(0,12);
 data.plan=Array.isArray(raw.plan)&&raw.plan.length===3&&raw.plan.every(i=>Number.isInteger(i)&&i>=0&&i<=3)?raw.plan.slice():[];
 data.pins=Array.isArray(raw.pins)?Array.from(new Set(raw.pins.filter(t=>typeof t==='string'&&t.length<70))).slice(0,100):[];
 function readUnit(id,length){
  for(let n=0;n<length;n++){
   const qid=id+'/'+n;
   for(const k of ['done','advanced'])if(raw[k]?.[qid]===true)data[k][qid]=true;
   if(raw.lessonNotes?.[qid])data.lessonNotes[qid]=text(raw.lessonNotes[qid]);
   if(Number.isFinite(raw.positions?.[qid]))data.positions[qid]=Math.min(1,Math.max(0,raw.positions[qid]));
   for(let i=0;i<2;i++){
    const q=qid+'/'+i;questionIds.add(q);
    const rec=raw.attempts?.[q];
    if(Array.isArray(rec)&&rec.length===2&&rec.every(v=>Number.isSafeInteger(v)&&v>=0)&&rec[1]<=rec[0])data.attempts[q]=rec.slice();
    if(raw.missed?.[q]===true){
     // Old versions counted opening the explanation as an error.
     if(legacyQuiz&&(!rec||data.attempts[q]?.[1]===0)){
      if(!(i?data.advanced:data.done)[qid])data.assisted[q]=1;
     }else data.missed[q]=true;
    }
    const draft=raw.quizDrafts?.[q],wrong=raw.wrongOptions?.[q];
    const validOption=v=>Number.isInteger(v)&&v>=0&&v<quizFor(q).options.length;
    if(validOption(draft))data.quizDrafts[q]=draft;
    if(data.missed[q]&&validOption(wrong)&&wrong!==quizFor(q).answer)data.wrongOptions[q]=wrong;
    const shift=raw.assisted?.[q];
    if(Number.isInteger(shift)&&shift>0&&shift<=quizFor(q).options.length)data.assisted[q]=shift;
   }
  }
 }
 for(const t of units){
  const id=t.id;
  readUnit(id,t.lessons.length);
  const entry=raw.repairs?.[id];
  if(plain(entry)&&typeof entry.code==='string'){
   const code=text(entry.code,120000);
   data.repairs[id]=window.repairRecord?window.repairRecord(id,{...entry,code}):{code,passed:entry.passed===true&&entry.code.length<=120000};
  }
  if(plain(raw.topicDraft?.[id])){
   const copy=t.clean(raw.topicDraft[id]);
   if(copy)data.topicDraft[id]=copy;
  }
  const summary=text(raw.topicPass?.[id],4000);
  const passed=t.restorePass?t.restorePass(data.topicDraft[id],summary):summary;
  if(passed)data.topicPass[id]=passed;
 }
 if(Array.isArray(raw.readingPins)&&raw.readingPins.length){
  const validPins=new Set((typeof readingCatalog==='function'?readingCatalog():readingList()).map(s=>s.key));
  data.readingPins=Array.from(new Set(raw.readingPins.filter(k=>validPins.has(k))));
 }
 for(const id of courseIds){
  if(plain(raw.docs?.[id])&&window.AIDocs){
   const doc=window.AIDocs.clean(raw.docs[id]);if(doc)data.docs[id]=doc;
  }
  for(const k of ['labs','notes'])if(text(raw[k]?.[id])?.trim())data[k][id]=text(raw[k][id]);
  if(Array.isArray(raw.checks?.[id]))data.checks[id]=[0,1,2,3].filter(i=>raw.checks[id].includes(i));
  if(raw.review?.[id]===true)data.review[id]=true;
  readUnit(id,4);
  if(text(raw.finished?.[id],4000).trim())data.finished[id]=text(raw.finished[id],4000);
  const row=raw.portfolios?.[id];
  if(plain(row)){
   const fields=o=>({finding:text(o.finding,1500),proof:text(o.proof,1500),next:text(o.next,1500)});
   data.portfolios[id]={by:text(row.by,60),...fields(row),projectOnly:row.projectOnly===true,project:plain(row.project)?fields(row.project):{},exported:row.exported===true,stamp:text(row.stamp,50)};
  }
  for(const [field,clean] of [['bench',window.benchDraft],['orders',window.ticketDraft]]){
   if(!plain(raw[field]?.[id])||!clean)continue;
   const v=clean(id,raw[field][id]);if(v)data[field][id]=v;
  }
  const ide=raw.ide?.[id];
  if(plain(ide)&&typeof ide.code==='string'){
   data.ide[id]={code:text(ide.code,120000)};
   if(plain(ide.run)&&['code','output','error'].every(k=>typeof ide.run[k]==='string'))data.ide[id].run={code:text(ide.run.code,90000),output:text(ide.run.output,17000),error:text(ide.run.error,5000)};
  }
  if(data.docs[id]&&window.AIDocs?.sync)data.docs[id]=window.AIDocs.sync(data.docs[id],data.ide[id])||data.docs[id];
  const d=raw.drafts?.[id];
  const int=(v,min,max,def)=>Number.isInteger(v)&&v>=min&&v<=max?v:def;
  if(plain(d)){
   if(id==='robot'){
    const pair=q=>Array.isArray(q)&&q.length===2&&Number.isInteger(q[0])&&Math.abs(q[0])<=180&&Number.isInteger(q[1])&&Math.abs(q[1])<=150;
    const list=(q,n)=>Array.isArray(q)?q.filter(pair).slice(0,n):[];
    data.drafts[id]={a:pair(d.a)?d.a:[35,-80],hits:list(d.hits,2),poses:list(d.poses,12),trail:list(d.trail,180),track:d.track===true,showZone:d.showZone===true,interval:[1000,2000,4000].includes(d.interval)?d.interval:2000,teach:d.teach===true,cursor:int(d.cursor,-1,1100,-1)};
   }
   if(id==='embedded')data.drafts[id]={f:int(d.f,10,1000,200),d:int(d.d,0,100,60),scale:d.scale===true,ref:Array.isArray(d.ref)&&d.ref.length===2&&int(d.ref[0],10,1000,0)&&int(d.ref[1],0,100,-1)>=0?d.ref.slice():null};
   if(id==='industrial')data.drafts[id]={hi:int(d.hi,77,84,80),lo:int(d.lo,72,79,79),t:int(d.t,0,59,22),series:Array.isArray(d.series)&&d.series.length>=4&&d.series.length<=60&&d.series.every(v=>Number.isFinite(v)&&v>=70&&v<=85)?d.series.slice():null};
   if(id==='iot')data.drafts[id]={filter:typeof d.filter==='string'?text(d.filter,120):'factory/#',topic:text(d.topic,160),only:d.only===true};
  }
 }
 if(plain(raw.plc)&&window.sortingDraft)data.plc=window.sortingDraft(raw.plc);
 data.plcPass=text(raw.plcPass,3000);
 const session=raw.session;
 if(plain(session)){
  const b=session.batch;
  if(Array.isArray(b)&&b.length>0&&b.length<=questionIds.size&&new Set(b).size===b.length&&b.every(q=>questionIds.has(q))&&Number.isInteger(session.index)&&session.index>=0&&session.index<b.length){
   const answered={};for(const q of b.slice(0,session.index+1))if(typeof session.answered?.[q]==='boolean')answered[q]=session.answered[q];
   data.session={batch:b.slice(),index:session.index,answered,solved:b.filter(q=>q in answered&&(answered[q]||Array.isArray(session.solved)&&session.solved.includes(q))),direction:courseIds.includes(session.direction)||topicOf(session.direction)?session.direction:'all',kind:['wrong','advanced','basic'].includes(session.kind)?session.kind:'both'};
   if(loc(session.returnTo)&&session.returnTo!=='practice/resume')data.session.returnTo=session.returnTo;
  }
 }
 if(data.last==='practice/resume'&&!data.session)data.last='practice';
 const c=raw.casework;
 if(plain(c)&&Array.isArray(c.values)&&c.values.length===4&&c.values.every(v=>[0,1,2].includes(v)))data.casework={values:c.values.slice(),done:window.commission?.currentPass?window.commission.currentPass(c):c.done===true&&c.values.join()==='1,2,1,2',summary:text(c.summary,1500)};
 data.casePass=text(raw.casePass,1500);
 return data;
}
const backupFileLimit=32*1024*1024;
function parseBackup(raw){
 if(typeof raw!=='string'||raw.length>backupFileLimit)throw Error('文件过大');
 const parsed=JSON.parse(raw);
 if(parsed?.application!=='ForgeLab'||![2,3,4,5,6].includes(parsed?.version)||!parsed?.data)throw Error('不支持的版本');
 return sanitizeState(parsed.data,true);
}
function outputBackup(){
 const data=typeof progressStore==='undefined'?state:progressStore.snapshot(state);
 const created=new Date().toISOString();
 const payload=JSON.stringify({application:'ForgeLab',version:6,created,data});
 download('ForgeLab_学习备份_v6_'+created.slice(0,19).replace(/[T:]/g,'-')+'.json',payload,'application/json');
}
function importProgress(){
 dialog('恢复学习备份',`<p>支持工栈 2 至 6 版 JSON 文件，最大 32 MB。恢复会替换本机记录，并保留一份可撤销的副本。请先关闭其他编辑页面或备份其中的改动。</p><label class="import-box">选取本机备份<input id="uploadBackup" type="file" accept="application/json,.json"></label><div id="backupStatus" role="status"></div>`);
 const target=$('#backupStatus'),input=$('#uploadBackup');
 const broken=progressStore.status().code==='broken';
 input.onchange=async()=>{
  const file=input.files[0];target.innerHTML='';if(!file)return;
  if(file.size>backupFileLimit){target.textContent='所选文件超过 32 MB。本机记录未变动。';return}
  let incoming,point;
  try{incoming=parseBackup(await file.text())}catch{
   if(file===input.files[0])target.textContent='无法读取，请使用工栈导出的 JSON 学习备份。本机记录未变动。';
   return;
  }
  if(file!==input.files[0])return;
  try{point=progressStore.token()}catch{target.textContent='无法访问本机存储，请检查浏览器权限。';return}
  const count=obj=>Object.keys(obj).length;
  const labs=r=>count(r.labs)+count(r.topicPass)+Number(!!r.casePass)+Number(!!r.plcPass);
  const stats=r=>`${count(r.warmups)} 份入门记录 · ${count(r.done)} 节课 · ${labs(r)} 个实验 · ${count(r.finished)} 张工单 · ${count(r.lessonNotes)+count(r.notes)} 份笔记 · ${count(r.ide)+count(r.repairs)} 份代码 · ${count(r.docs)} 份文档`;
  const current=broken?'本机记录损坏。原文件会保留到下次恢复前，可在「我的学习」下载。本次无法一键撤销，请先导出未保存的改动。':'本机现有 '+stats(progressStore.snapshot(state))+'。确认后将替换这些记录。';
  target.innerHTML=`<div class="good"><b>备份可用</b><p>${stats(incoming)}</p></div><p> ${current}导入的代码只在你点击运行时执行。</p><div class="actions">${action('backup','先备份本机记录')}${action('close','取消')}<button class="btn primary" id="restoreNow">确认恢复</button></div>`;
  $('#restoreNow').onclick=()=>{
   if(file!==input.files[0])return;
   if(!progressStore.replace(state,incoming,point)){
    target.textContent='未完成恢复。请同步其他标签页的最新记录，确认存储空间足够后重新选择备份。';
    progressStore.show();return;
   }
   state=incoming;progressStore.show();modal.close();me();toast(broken?'已恢复。原始文件可在「我的学习」下载。':'已恢复，可在「我的学习」撤销');
  };
 };
}
function undoAvailable(){return progressStore.hasUndo()}
function undoRestore(){
 let point,prior;
 try{point=progressStore.token();prior=progressStore.previous(point)}catch{}
 if(!prior)return toast('无法读取之前的进度，请同步本机记录');
 dialog('撤销上次恢复？',`<p>将回到导入备份前的进度。此后在本机所做的改动将被替换。</p><div class="actions">${action('backup','先备份本机记录')}${action('close','取消')}<button class="btn primary" id="undoYes">确认撤销</button></div><p role="status" id="undoStatus"></p>`);
 $('#undoYes').onclick=()=>{
  if(!progressStore.replace(state,prior,point,true)){
   $('#undoStatus').textContent='未完成撤销。请同步最新记录，检查本机存储空间后重试。';progressStore.show();return;
  }
  state=prior;progressStore.show();modal.close();me();toast('已撤销恢复');
 };
}
function stages(id){
 const r=routes[id],s=studioRecord(id);
 return [...courses[id].map((c,i)=>({loc:`lesson/${id}/${i}`,title:c.title,done:!!state.done[`${id}/${i}`]})),{loc:`lab/${id}`,title:r.lab,done:!!state.labs[id]},
 {loc:`project/${id}`,title:'审查 AI 代码',done:!!state.review[id]},
 {loc:`studio/${id}`,title:projects[id].title,done:s?.all||checked(id)===4}];
}
function countStage(id){return stages(id).filter(t=>t.done).length}
function nextStage(id){return stages(id).find(t=>!t.done)||{loc:'practice/'+id,title:'路线复习',done:true}}
function describeLoc(loc){
 const [kind,id,n]=loc.split('/');
 if(kind==='transfer')return '换题复测 · '+moduleLessons(id)[+n].title;
 if(kind==='start')return window.FirstLab?.cases[id]?.name||routes[id].name+' · 首次实验';
 if(kind==='plan')return routes[id].name+' · 上机任务单';
 if(kind==='project'&&n==='review')return routes[id].name+' · 审查 AI 代码';
 if(kind==='studio'&&n==='bench')return routes[id].name+' · 自定义测试';
 if(kind==='practice'){
  if(id==='resume'){
   const s=state.session;
   if(!s)return '专项练习';
   const [unit,index]=s.batch[s.index].split('/');
   return moduleLessons(unit)[index].title+' · 练习 '+(s.index+1)+'/'+s.batch.length;
  }
  if(id==='mistakes')return '错题与待复习';
  if(!id||id==='all')return '专项练习';
  return moduleName(id)+(n==='advanced'?' · 进阶练习':' · 专项练习');
 }
 if(kind==='replay')return routes[id].name+' · 场景联调';
 if(kind==='docs')return routes[id].name+' · 工程文档';
 if(kind==='fix')return 'Python 纠错 · '+repairCase(id).title;
 if(kind==='study')return topicOf(id)?.lessons[n].title;
 if(kind==='workshop')return topicOf(id)?.labTitle;
 if(kind==='plc')return '传送带分拣工位';
 if(kind==='capture')return '温度采集台';
 if(kind==='ticket')return ticketData[id].title;
 if(kind==='portfolio')return projects[id].title+' · 作品';
 if(kind==='case')return '冷却泵产线联调';
 if(!routes[id])return '学习路线';
 return ({lesson:courses[id][Number(n)]?.title,lab:routes[id].lab,project:projects[id].title,studio:projects[id].title+' · 在线编程',path:routes[id].name})[kind]||routes[id].name;
}
function recordVisit(loc){
 if(typeof progressStore!=='undefined')progressStore.sync();
 const current=typeof location==='undefined'?'':location.hash.slice(1);
 if((loc.startsWith('project/')&&current===loc+'/review')||(loc.startsWith('studio/')&&current===loc+'/bench'))loc=current;
 state.last=loc;
 state.history=[loc,...state.history.filter(l=>l!==loc)].slice(0,12);
 persist();
}
function detailReport(id){
 const s=studioRecord(id),rec=state.ide[id],n=extraCount(id);
 const output=s?`\n\n运行记录\n\n${(rec.run.output+rec.run.error).split('\n').map(s=>'    '+s).join('\n')}`:'';
 const pending=new Set(reviewQuizKeys());
 const logs=courses[id].map((c,j)=>{
  const key=id+'/'+j;
  return `- [${state.done[key]?'x':' '}] ${c.title}${state.advanced[key]?' · 进阶已通过':''}${pending.has(key+'/0')?' · 基础待复习':''}${pending.has(key+'/1')?' · 进阶待复习':''}`;
 }).join('\n');
 const tests=s?s.passed+'/'+s.count:studioNeedsRetest(id)?'测试规则已更新，待复测':rec?.run?'代码已改动，待重新运行':'尚未运行';
 return `\n\n## 进度与测试\n\n${logs}\n\n进阶练习 ${n}/4\n\n浏览器测试 · ${tests}${output}\n\n${state.review[id]?`## 审查结论\n\n${reviews[id].desc}\n\n`:''}`;
}
function statsLink(id){
 const res=studioRecord(id),caption=res?res.passed+'/'+res.count:studioNeedsRetest(id)?'待复测':state.ide[id]?'继续编程':'去编程';
 return `<a class="testsummary" href="#studio/${id}">${icon('code',18)}在线测试 <b class="${res?.all?'oktext':''}">${caption}</b></a>`;
}
function directionNotes(id){
 const rows=[];
 function note(loc,title,text){
  if(!text?.trim())return;
  rows.push(`<a class="savednote progress-note" href="#${loc}">${icon('note',16)}<span><strong>${escapeText(title)}</strong><span>${escapeText(text)}</span></span></a>`);
 }
 const units=[id,...topicList().filter(t=>t.track===id).map(t=>t.id)];
 for(const unit of units){
  moduleLessons(unit).forEach((lesson,i)=>note(readPath(unit,i),lesson.title,state.lessonNotes[unit+'/'+i]));
 }
 note('project/'+id,projects[id].title,state.notes[id]);
 if(!rows.length&&!state.labs[id])return '';
 return `<details><summary>${state.labs[id]?'实验记录':''}${rows.length?(state.labs[id]?'与':'')+'学习笔记 · '+rows.length+' 份':''}</summary>${state.labs[id]?`<p>${escapeText(state.labs[id])}</p>`:''}${rows.join('')}</details>`;
}
function warmupProgress(){
 const model=window.FirstLab;
 if(!model||!model.keys.some(id=>state.warmups[id]))return '';
 const finished=id=>model.qualified(id,state.warmups[id]);
 const items=model.keys.map(id=>link('start/'+id,model.cases[id].short+' · '+(finished(id)?'已通过':state.warmups[id]?'继续':'开始'),finished(id)?'check':'play','secondary sm'));
 return `<details class="recent panel"><summary>入门挑战 · ${model.keys.filter(finished).length} / ${model.keys.length} 项通过</summary><div class="study-nav">${items.join('')}</div></details>`;
}
function dashboard(){
 const sums=[['节课已通过',Object.keys(state.done).length,16+topicList().reduce((n,t)=>n+t.lessons.length,0),'book'],['个实验已完成',Object.keys(state.labs).length+Number(!!state.casePass)+Number(!!state.plcPass)+Object.keys(state.topicPass).length,6+topicList().length,'flask'],['项在线测试已通过',ids.reduce((n,id)=>n+(studioRecord(id)?.passed||0),0),ids.reduce((n,id)=>n+projectSource(id).names.length,0),'code']];
 const missed=reviewQuizKeys().length;
 const old=state.history.filter(l=>l!==state.last);
 frame(`<div class="page-title"><div><h1>我的学习</h1><p>${memoryOnly?'当前浏览器无法写入，请在关闭前导出备份。':'记录保存在本浏览器。换设备时请导出 JSON 备份，包含笔记、代码和文档。'}</p></div>${state.last?link(state.last,'继续学习','play'):chooseLink}</div>
 <div class="stats">${sums.map(([t,n,total,ic])=>`<div class="panel"><div>${icon(ic,23)}<strong>${n}</strong><span>/ ${total} ${t}</span></div>${progressBar(n,total)}</div>`).join('')}</div>
 <div class="study-nav">${link('topics','专题纠错 · '+Object.values(state.repairs).filter(r=>r.passed).length+'/'+topicList().length,'code','secondary sm')}${link('docs/'+aiDirection(),'工程文档','note','secondary sm')}${link('plan','任务单','route','secondary sm')}${link('portfolio','我的作品','note','secondary sm')}${link('practice','专项练习','aim','secondary sm')}${link('practice/mistakes','错题与待复习 · '+missed,'reset','secondary sm')}${link('glossary','术语手册','book','secondary sm')}${link('library/saved','收藏资料 · '+state.readingPins.length,'bookmark','secondary sm')}${action('backup','导出 JSON 备份','save','secondary sm')}${action('restore','导入备份','download','secondary sm')}${undoAvailable()?action('undo','撤销上次恢复','reset','secondary sm'):''}</div>
 ${progressStore.damaged()?'<button class="link" id="damagedBackup">下载恢复前的原始记录</button>':''}
 ${focusPlanCard()}${sessionCard()}${window.Transfer.summary(true)}${warmupProgress()}
 ${heading('学习记录',action('export','导出 Markdown 报告','download','secondary sm'))}
 <div class="lab-grid">${ids.map(id=>{const r=routes[id],tasks=itinerary(id),ns=tasks.find(task=>!task.done)||nextStage(id);
 return `<section class="panel learn-record" style="--tone:${r.color}"><div class="section-row"><h3><a href="#path/${id}">${icon(r.icon,20)} ${r.name}</a></h3><small>核心 ${countStage(id)} / 7 项</small></div>${progressBar(countStage(id),7)}
 <a class="nextlesson" href="#${ns.loc}">${icon('play',16)}${ns.done?'复习':'下一步'} · ${ns.title}</a>
 <div class="record-links"><a href="#plan/${id}">任务单 ${tasks.filter(t=>t.done).length}/${tasks.length}</a><a href="#path/${id}">课程 ${progress(id)}/4</a><a href="#lab/${id}">${state.labs[id]?(labHistorical(id)?'实验曾通过 · 待重验':'实验已通过'):state.drafts[id]?'继续实验':'进入实验'}</a><a href="#project/${id}">手动自测 ${checked(id)}/4</a><a href="#practice/${id}/advanced">进阶 ${extraCount(id)}/4</a><a href="#ticket/${id}">${state.finished[id]?'已结单':'排障工单'}</a><a href="#portfolio/${id}/route">整理作品</a></div>${statsLink(id)}
 ${directionNotes(id)}</section>`}).join('')}</div>
 ${topicLinks()}
 ${heading('实训中心',`<a class="link" href="#floor">已结单 ${Object.keys(state.finished).length}/4</a>`)}<div class="floor-pair">${caseCard()}<a class="case-card" href="#plc"><div><h3>传送带分拣工位</h3><p>${escapeText(state.plcPass||'调试 PLC 检测、移位和输出')}</p></div><span class="btn secondary sm">${state.plcPass?'已通过':state.plc?'继续调试':'进入工位'}</span></a></div>${state.casePass?`<details class="panel recent"><summary>上次联调验收记录</summary><p>${escapeText(state.casePass)}</p><a class="link" href="#studio/industrial">用 Python 实现告警逻辑 ${icon('chev',16)}</a></details>`:''}${old.length?`<details class="recent panel"><summary>最近访问</summary>${old.slice(0,6).map(l=>`<a class="savednote" href="#${l}">${icon('clock',16)}${describeLoc(l)}</a>`).join('')}</details>`:''}
 ${heading('收藏路线')}${state.saved.length?`<div class="cards">${state.saved.map(pathCard).join('')}</div>`:`<p class="notice">${icon('bookmark',20)}点击路线上的收藏图标，就可以在这里找到它。<a href="#paths">浏览路线</a></p>`}`,'me-page');
 if($('#damagedBackup'))$('#damagedBackup').onclick=()=>download('ForgeLab_原始记录.txt',progressStore.damaged());
}

