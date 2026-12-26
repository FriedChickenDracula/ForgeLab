
'use strict';
const courseIds=['embedded','industrial','robot','iot'];
function emptyProgress(){
 return {docs:{},repairs:{},topicDraft:{},topicPass:{},readingPins:[],done:{},saved:[],labs:{},checks:{},notes:{},last:'',lessonNotes:{},review:{},ide:{},drafts:{},attempts:{},advanced:{},casework:null,casePass:'',history:[],focus:'',missed:{},plan:[],pins:[],quizDrafts:{},positions:{},orders:{},finished:{},portfolios:{},bench:{},plc:null,plcPass:'',session:null};
}
function sanitizeState(raw,strict=false){
 const data=emptyProgress(),plain=o=>o&&typeof o==='object'&&!Array.isArray(o);
 function check(test){if(!test&&strict)throw new Error('无效的进度数据');return test}
 if(!check(plain(raw)))return data;
 const text=(v,max=20000)=>typeof v==='string'&&check(v.length<=max)?v:'';
 const units=topicList(),allowed=new Set(),questionIds=new Set();
 for(const t of units){
  allowed.add('workshop/'+t.id);allowed.add('fix/'+t.id);
  t.lessons.forEach((c,i)=>allowed.add('study/'+t.id+'/'+i));
 }
 const loc=v=>allowed.has(v)||['case','plc','capture'].includes(v)||courseIds.some(id=>v==='docs/'+id)||/^(?:lesson\/(?:embedded|industrial|robot|iot)\/[0-3]|(?:lab|project|studio|path|ticket|portfolio)\/(?:embedded|industrial|robot|iot))$/.test(v);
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
    if(raw.missed?.[q]===true)data.missed[q]=true;
    const draft=raw.quizDrafts?.[q];if(Number.isInteger(draft)&&draft>=0&&draft<=3)data.quizDrafts[q]=draft;
   }
  }
 }
 for(const t of units){
  const id=t.id;
  readUnit(id,t.lessons.length);
  const entry=raw.repairs?.[id];
  if(plain(entry)&&typeof entry.code==='string')data.repairs[id]={code:text(entry.code,120000),passed:entry.passed===true&&entry.code.length<=120000};
  if(plain(raw.topicDraft?.[id])){
   const copy=t.clean(raw.topicDraft[id]);
   if(copy)data.topicDraft[id]=copy;
  }
  const summary=text(raw.topicPass?.[id],4000);
  if(summary)data.topicPass[id]=summary;
 }
 if(Array.isArray(raw.readingPins)&&raw.readingPins.length){
  const validPins=new Set(readingList().map(s=>s.key));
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
   data.portfolios[id]={by:text(row.by,60),...fields(row),projectOnly:row.projectOnly===true,project:plain(row.project)?fields(row.project):{},exported:row.exported===true};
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
  }
 }
 const c=raw.casework;
 if(plain(c)&&Array.isArray(c.values)&&c.values.length===4&&c.values.every(v=>[0,1,2].includes(v)))data.casework={values:c.values.slice(),done:c.done===true&&c.values.join()==='1,2,1,2',summary:text(c.summary,1500)};
 data.casePass=text(raw.casePass,1500);
 return data;
}
function parseBackup(raw){
 const parsed=JSON.parse(raw);
 if(parsed?.application!=='ForgeLab'||![2,3,4,5].includes(parsed?.version)||!parsed?.data)throw Error('不支持的版本');
 return sanitizeState(parsed.data,true);
}
function outputBackup(){
 download('ForgeLab_学习备份_'+new Date().toISOString().slice(0,10)+'.json',JSON.stringify({application:'ForgeLab',version:5,created:new Date().toISOString(),data:state},null,2),'application/json');
}
function importProgress(){
 dialog('恢复学习备份',`<p>选择从工栈导出的 JSON 文件。检查内容后再决定是否恢复，原记录会保留一份用于撤销。</p><label class="import-box">选取本机备份<input id="uploadBackup" type="file" accept="application/json,.json"></label><div id="backupStatus" role="status"></div>`);
 const target=$('#backupStatus'),input=$('#uploadBackup');
 input.onchange=async()=>{
  const file=input.files[0];target.innerHTML='';if(!file)return;
  try{
   if(file.size>4*1024*1024)throw Error();
   const incoming=parseBackup(await file.text());
   if(file!==input.files[0])return;
   target.innerHTML=`<div class="good"><b>备份可用</b><p>${Object.keys(incoming.done).length} 节课 · ${Object.keys(incoming.labs).length+Object.keys(incoming.topicPass).length+(incoming.casePass?1:0)+(incoming.plcPass?1:0)} 个实验 · ${Object.keys(incoming.finished).length} 张工单 · ${Object.keys(incoming.ide).length} 份代码草稿</p></div><p>确认恢复将替换本机的学习记录。导入的代码只在你点击运行时执行。</p><div class="actions">${action('close','取消')}<button class="btn primary" id="restoreNow">确认恢复</button></div>`;
   $('#restoreNow').onclick=()=>{
    try{localStorage.setItem(key+'.undo',JSON.stringify(state));localStorage.setItem(key,JSON.stringify(incoming))}
    catch{target.textContent='本机存储空间不足，已保留当前记录。请先导出备份。';return}
    state=incoming;memoryOnly=false;modal.close();me();toast('已恢复，可在「我的学习」撤销');
   };
  }catch{target.innerHTML='<p class="warntext">无法读取，请使用工栈导出的 JSON 备份，大小不超过 4 MB。本机数据未变动。</p>'}
 };
}
function undoAvailable(){try{return !!localStorage.getItem(key+'.undo')}catch{return false}}
function undoRestore(){
 dialog('撤销上次恢复？',`<p>将回到导入备份前的进度。此后在本机所做的改动将被替换。</p><div class="actions">${action('close','取消')}<button class="btn primary" id="undoYes">确认撤销</button></div>`);
 $('#undoYes').onclick=()=>{
  try{const prior=sanitizeState(JSON.parse(localStorage.getItem(key+'.undo')),true);localStorage.setItem(key,JSON.stringify(prior));state=prior;localStorage.removeItem(key+'.undo');modal.close();me();toast('已撤销恢复')}
  catch{toast('无法读取之前的进度')}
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
 state.last=loc;
 state.history=[loc,...state.history.filter(l=>l!==loc)].slice(0,12);
 persist();
}
function detailReport(id){
 const s=studioRecord(id),rec=state.ide[id],n=extraCount(id);
 const output=s?`\n\n运行记录\n\n${(rec.run.output+rec.run.error).split('\n').map(s=>'    '+s).join('\n')}`:'';
 const logs=courses[id].map((c,j)=>`- [${state.done[id+'/'+j]?'x':' '}] ${c.title}${state.advanced[id+'/'+j]?' · 进阶已通过':''}`).join('\n');
 return `\n\n## 进度与测试\n\n${logs}\n\n进阶练习 ${n}/4\n\n浏览器测试 · ${s?s.passed+'/'+s.count:rec?.run?'代码已改动，待重新运行':'尚未运行'}${output}\n\n${state.review[id]?`## 审查结论\n\n${reviews[id].desc}\n\n`:''}`;
}
function statsLink(id){
 const res=studioRecord(id);
 return `<a class="testsummary" href="#studio/${id}">${icon('code',18)}在线测试 <b class="${res?.all?'oktext':''}">${res?res.passed+'/'+res.count:state.ide[id]?'继续编程':'去编程'}</b></a>`;
}
function dashboard(){
 const sums=[['节课已通过',Object.keys(state.done).length,16+topicList().reduce((n,t)=>n+t.lessons.length,0),'book'],['个实验已完成',Object.keys(state.labs).length+Number(!!state.casePass)+Number(!!state.plcPass)+Object.keys(state.topicPass).length,6+topicList().length,'flask'],['项在线测试已通过',ids.reduce((n,id)=>n+(studioRecord(id)?.passed||0),0),28,'code']];
 const missed=Object.keys(state.missed).length;
 const old=state.history.filter(l=>l!==state.last);
 frame(`<div class="page-title"><div><h1>我的学习</h1><p>${memoryOnly?'当前浏览器无法写入，请在关闭前导出备份。':'记录保存在本浏览器，换设备时可以导入学习备份。'}</p></div>${state.last?link(state.last,'继续学习','play'):chooseLink}</div>
 <div class="stats">${sums.map(([t,n,total,ic])=>`<div class="panel"><div>${icon(ic,23)}<strong>${n}</strong><span>/ ${total} ${t}</span></div>${progressBar(n,total)}</div>`).join('')}</div>
 <div class="study-nav">${link('topics','专题纠错 · '+Object.values(state.repairs).filter(r=>r.passed).length+'/'+topicList().length,'code','secondary sm')}${link('docs/'+aiDirection(),'工程文档','note','secondary sm')}${link('plan','任务单','route','secondary sm')}${link('portfolio','我的作品','note','secondary sm')}${link('practice','专项练习','aim','secondary sm')}${link('practice/mistakes','错题本 · '+missed,'reset','secondary sm')}${link('glossary','术语手册','book','secondary sm')}${link('library/saved','收藏资料 · '+state.readingPins.length,'bookmark','secondary sm')}${action('backup','导出学习备份','save','secondary sm')}${action('restore','导入备份','download','secondary sm')}${undoAvailable()?action('undo','撤销上次恢复','reset','secondary sm'):''}</div>
 ${focusPlanCard()}${sessionCard()}
 ${heading('学习记录',action('export','导出全部记录','download','secondary sm'))}
 <div class="lab-grid">${ids.map(id=>{const r=routes[id],ns=nextStage(id);
 return `<section class="panel learn-record" style="--tone:${r.color}"><div class="section-row"><h3><a href="#path/${id}">${icon(r.icon,20)} ${r.name}</a></h3><small>${countStage(id)} / 7 项</small></div>${progressBar(countStage(id),7)}
 <a class="nextlesson" href="#${ns.loc}${ns.title==='审查 AI 代码'?'/review':''}">${icon('play',16)}${ns.done?'复习':'下一步'} · ${ns.title}</a>
 <div class="record-links"><a href="#path/${id}">课程 ${progress(id)}/4</a><a href="#lab/${id}">${state.labs[id]?'实验已通过':state.drafts[id]?'继续实验':'进入实验'}</a><a href="#project/${id}">自测 ${checked(id)}/4</a><a href="#practice/${id}/advanced">进阶 ${extraCount(id)}/4</a><a href="#ticket/${id}">${state.finished[id]?'已结单':'排障工单'}</a><a href="#portfolio/${id}">整理作品</a></div>${statsLink(id)}
 ${(state.labs[id]||state.notes[id]||courses[id].some((_,i)=>state.lessonNotes[id+'/'+i]))?`<details><summary>查看实验记录与笔记</summary><p>${escapeText(state.labs[id])}</p>${courses[id].map((c,i)=>state.lessonNotes[id+'/'+i]?`<a class="savednote" href="#lesson/${id}/${i}">${icon('note',16)}${escapeText(state.lessonNotes[id+'/'+i])}</a>`:'').join('')}${state.notes[id]?`<a class="savednote" href="#project/${id}">${icon('cube',16)}${escapeText(state.notes[id])}</a>`:''}</details>`:''}</section>`}).join('')}</div>
 ${topicLinks()}
 ${heading('实训中心',`<a class="link" href="#floor">已结单 ${Object.keys(state.finished).length}/4</a>`)}<div class="floor-pair">${caseCard()}<a class="case-card" href="#plc"><div><h3>传送带分拣工位</h3><p>${escapeText(state.plcPass||'调试 PLC 检测、移位和输出')}</p></div><span class="btn secondary sm">${state.plcPass?'已通过':state.plc?'继续调试':'进入工位'}</span></a></div>${state.casePass?`<details class="panel recent"><summary>上次联调验收记录</summary><p>${escapeText(state.casePass)}</p><a class="link" href="#studio/industrial">用 Python 实现告警逻辑 ${icon('chev',16)}</a></details>`:''}${old.length?`<details class="recent panel"><summary>最近访问</summary>${old.slice(0,6).map(l=>`<a class="savednote" href="#${l}">${icon('clock',16)}${describeLoc(l)}</a>`).join('')}</details>`:''}
 ${heading('收藏路线')}${state.saved.length?`<div class="cards">${state.saved.map(pathCard).join('')}</div>`:`<p class="notice">${icon('bookmark',20)}点击路线上的收藏图标，就可以在这里找到它。<a href="#paths">浏览路线</a></p>`}`,'me-page');
}

