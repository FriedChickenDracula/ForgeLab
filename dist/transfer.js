'use strict';
window.Transfer=(()=>{
 const keys=()=>Object.keys({...window.TransferCore,...window.TransferTopics});
 const task=(key,i=0)=>(window.TransferCore?.[key]??window.TransferTopics?.[key])(i);
 const interval=[0,1,3,7],max=999999;
 function day(date=new Date()){
    return Date.UTC(date.getFullYear(),date.getMonth(),date.getDate())/86400000;
 }
 const formatDay=n=>new Date(n*86400000).toISOString().slice(0,10);
 const text=x=>String(x??'').normalize('NFKC').trim().replace(/[−﹣－]/g,'-');
 function grade(card,value){
    const input=text(value);
    if(!input||input.length>90)return {valid:false,help:'请填入你的答案。'};
    if(typeof card.answer==='number'){
      let digits=input;
      const unit=text(card.unit).toLowerCase();
      if(unit&&digits.toLowerCase().endsWith(unit))digits=digits.slice(0,-unit.length).trimEnd();
      if(!/^[+-]?(?:\d+(?:\.\d*)?|\.\d+)$/.test(digits)||!Number.isFinite(Number(digits)))
         return {valid:false,help:'请只输入一个十进制数。单位已标出，无需填写算式。'};
      return {valid:true,pass:Math.abs(Number(digits)-card.answer)<=(card.tolerance??1e-8)+Number.EPSILON*Math.abs(card.answer)};
    }
    const compact=s=>text(s).replace(/\s+/g,'').toUpperCase();
    if(/^[01]{4,6}$/.test(card.answer)&&(!/^[01]+$/.test(compact(input))||compact(input).length!==card.answer.length))
      return {valid:false,help:card.format||'请按题目要求输入状态序列。'};
    return {valid:true,pass:compact(input)===compact(card.answer)};
 }
 const empty=()=>({number:0,level:0,due:0,count:0,solved:0,solo:0,peek:0,mode:'new',input:'',hint:false,misses:0,trail:[]});
 function clean(key,raw){
    const d=empty();
    if(!raw||typeof raw!=='object')return d;
    const nat=(x,hi=max)=>Number.isInteger(x)&&x>=0&&x<=hi?x:0;
    d.number=nat(raw.number,11);d.count=nat(raw.count);
    d.solved=nat(raw.solved,d.count);d.solo=nat(raw.solo,d.solved);
    d.peek=nat(raw.peek);
    d.input=typeof raw.input==='string'?raw.input.slice(0,90):'';
    d.hint=raw.hint===true;
    d.misses=nat(raw.misses,d.count);
    d.trail=(Array.isArray(raw.trail)?raw.trail:[]).slice(-8)
      .filter(v=>v&&nat(v.day,100000)>0&&nat(v.number,11)===v.number&&['solo','help','peek','wrong'].includes(v.result))
      .map(v=>({day:v.day,number:v.number,result:v.result}));
    if(d.solo){
       d.level=nat(raw.level,Math.min(d.solo,3));
       d.due=nat(raw.due,100000);
       if(d.due>day()+8||!d.level){d.level=0;d.due=0}
    }
    const verdict=grade(task(key,d.number),d.input);
    if(raw.mode==='peek'&&d.peek)d.mode='peek';
    else if(raw.mode==='wrong'&&d.misses&&verdict.valid&&!verdict.pass)d.mode='wrong';
    else if(raw.mode==='solved'&&verdict.pass&&d.solved)d.mode='solved';
    return d;
 }
 function restore(raw){
    const schedule={};
    for(const k of keys())if(raw?.[k]&&typeof raw[k]==='object')schedule[k]=clean(k,raw[k]);
    return schedule;
 }
 function update(key,raw,action,value,today=day()){
    const d=clean(key,raw),closed=['solved','peek'].includes(d.mode);
    const inc=k=>{d[k]=Math.min(max,d[k]+1)};
    function log(result){
       d.trail=[...d.trail.slice(-7),{day:today,number:d.number,result}];
    }
    function repeat(){d.due=0;d.level=0}
    if(action==='next'){
       d.number=(d.number+1)%12;
       d.mode='new';d.input='';d.hint=false;d.misses=0;
    }else if(!closed){
       if(action==='type'){
          const v=String(value??'').slice(0,90);
          if(v!==d.input)d.mode='new';
          d.input=v;
       }else if(action==='hint')d.hint=true;
       else if(action==='peek'){
          inc('peek');log('peek');d.mode='peek';repeat();
       }else if(action==='submit'){
          const input=String(value??d.input).slice(0,90);
          const result=grade(task(key,d.number),input);
          if(!result.valid||d.mode==='wrong'&&d.input===input)return d;
          d.input=input;inc('count');
          if(!result.pass){
             d.mode='wrong';inc('misses');log('wrong');repeat();
          }else{
             inc('solved');d.mode='solved';
             if(d.misses||d.hint){
                log('help');repeat();
             }else{
                inc('solo');log('solo');
                if(d.due<=today){
                   d.level=Math.min(3,d.level+1);
                   d.due=today+interval[d.level];
                }
             }
          }
       }
    }
    return d;
 }
 const isClosed=d=>d.mode==='solved'||d.mode==='peek';
 function stats(data=state,today=day()){
    const items=keys().map(key=>{
      const [id,n]=key.split('/'),d=data.reviewSchedule?.[key]||empty();
      const reviewed=d.count>0||d.peek>0||d.hint||!!d.input;
      const covered=!!(reviewed||data.done?.[key]||data.advanced?.[key]);
      const due=!!(reviewed&&d.due<=today);
      const pending=!!(d.input&&!isClosed(d)||d.hint&&!isClosed(d)||d.misses&&!isClosed(d));
      const topic=topicOf(id);
      return {key,id,n:+n,topic,track:topic?.track||id,title:moduleLessons(id)[n].title,d,reviewed,covered,due,pending};
    });
    const eligible=items.filter(r=>r.covered),due=items.filter(r=>r.due);
    const solo=items.filter(r=>r.d.solo).length;
    const open=eligible.filter(r=>!r.reviewed);
    const order=items=>[...items].sort((a,b)=>Number(b.pending)-Number(a.pending)||a.d.due-b.d.due||a.d.count-b.d.count||a.key.localeCompare(b.key));
    const schedule=[...order(due),...open];
    return {items,eligible,open,due,solo,schedule};
 }
 function status(item,today=day()){
    if(item.pending)return '继续作答';
    if(item.due)return item.d.due?'到期复测':'换组再试';
    if(item.d.level)return item.d.due===today+1?'明天复测':formatDay(item.d.due).slice(5)+' 复测';
    return item.covered?'首次复测':'可先读课';
 }
 const target=item=>'transfer/'+item.key;
 function summary(always=false){
    const s=stats();
    if(!always&&!s.due.length)return '';
    const next=s.schedule[0];
    return `<section class="panel tr-card"><div>
     <b>${icon('aim',20)}换题复测</b>
     <p>${s.due.length?`${s.due.length} 节待复测，先看「${next.title}」。`:s.open.length?`已有 ${s.open.length} 节学过的课可以换组数据练一遍。`:s.eligible.length?'今天的复测已完成。可以继续上课，或到题库提前练习。':'学完一课，再用一组新数据验证自己的判断。'}</p>
    </div><div class="actions">${next?link(target(next),next.pending?'继续作答':'做一道','play','primary sm'):''}${link('transfer','复测题库','layers','secondary sm')}</div></section>`;
 }
 function report(){
   const s=stats(),progress=s.items.filter(e=>e.reviewed);
   const title=`## 换题复测\n\n独立答对过 ${s.solo} / ${s.items.length} 节，当前有 ${s.due.length} 节待复测。`;
   if(!progress.length)return title;
   return title+'\n\n'+progress.map(r=>`- ${moduleName(r.id)} · ${r.title} · 提交 ${r.d.count} 次，独立答对 ${r.d.solo} 次，查看解析 ${r.d.peek} 次 · ${status(r)}`).join('\n');
 }
 return {keys,task,grade,empty,day,formatDay,clean,restore,update,stats,target,summary,status,report,isClosed};
})();
function transferShelf(){
 const t=window.Transfer,s=t.stats();
 let scope=s.due.length?'due':s.open.length?'covered':'all',track='all';
 const options=[['due','待复测',s.due.length],['covered','已学与已试',s.eligible.length],['all','全部',s.items.length]];
 const filters=[['all','所有方向'],...ids.map(id=>[id,routes[id].name])];
 const panel=`<div class="tr-menu">
   <div class="presets" role="group" aria-label="复测范围">${options.map(([k,n,v])=>`<button type="button" data-scope="${k}">${n} · ${v}</button>`).join('')}</div>
   <select aria-label="选择方向" id="tr-track">${filters.map(([k,n])=>`<option value="${k}">${n}</option>`).join('')}</select>
 </div>
 <div id="tr-count" role="status"></div><div id="tr-list"></div>`;
 frame(`${crumbs([['me','我的学习'],[null,'换题复测']])}
  <div class="page-title"><div><h1>换题复测</h1><p>换一组数据，自己写出答案。每节课有 12 组，复测不会改动随堂题成绩。</p></div>
  ${link('practice','回到专项练习','book','secondary sm')}</div>
  <div class="panel tr-plan"><div><h2>${s.solo} <small>/ ${s.items.length} 节曾独立答对</small></h2>${progressBar(s.solo,s.items.length)}
  <p>${s.due.length?`今天有 ${s.due.length} 节待复测。`:s.open.length?`有 ${s.open.length} 节课可以首次复测。`:'今天没有到期题。先读一课，或在下方选题。'}</p></div>
  ${s.schedule[0]?link(t.target(s.schedule[0]),s.schedule[0].pending?'继续上题':'开始复测','play','primary sm'):link('plan','查看上机任务','route','secondary sm')}</div>
  <details class="tr-how"><summary>什么时候再练？</summary><p>按本机日历安排。首次或到期后，换一组数据首答正确且没点提示，下次间隔依次是 1 天、3 天、7 天，之后每隔 7 天。提前答对可以练手，日期保持不变。答错、借助提示答对或看解析，都会回到当天待复测。只在本站显示，不发送通知。</p></details>${panel}`,'tr-page');
 const tabs=$$('[data-scope]',app);
 function list(){
    const wanted=r=>track==='all'||track===r.track;
    const rows=(scope==='due'?s.schedule.filter(r=>r.due):scope==='covered'?s.eligible:s.items).filter(wanted);
    tabs.forEach(b=>b.setAttribute('aria-pressed',String(scope===b.dataset.scope)));
    $('#tr-count').textContent=`${rows.length} 节课 · ${rows.filter(r=>r.pending).length} 道未完成`;
    const line=r=>`<div class="tr-row" style="--tone:${routes[r.track].color}">
        <a class="tr-name" href="#${t.target(r)}"><small>${icon(routes[r.track].icon,16)} ${moduleName(r.id)} / 第 ${r.n+1} 课</small><b>${r.title}</b></a>
        <div><span class="${r.due?'tr-attn':''}">${t.status(r)}</span>
        ${r.covered?link(t.target(r),r.pending?'继续':'练一题','play','secondary sm'):link(readPath(r.id,r.n),'读原课','book','secondary sm')}</div></div>`;
    $('#tr-list').innerHTML=rows.length?`<div class="tr-items">${rows.map(line).join('')}</div>`:`<div class="panel tr-empty"><b>${scope==='due'?'这一组没有到期题':'这一组还没有作答记录'}</b><p>可切换到全部，先浏览课程，或直接选一道练习。</p></div>`;
 }
 tabs.forEach(b=>b.onclick=()=>{scope=b.dataset.scope;list()});
 $('#tr-track').onchange=e=>{track=e.target.value;list()};
 list();
}
function transferForm(card,d,next){
 const t=window.Transfer,unit=escapeText(card.unit||''),numeric=typeof card.answer==='number';
 if(t.isClosed(d)){
   const status=d.mode==='solved'?(d.hint||d.misses?'已跟练通过':'独立答对'):'已看解析';
   const branch=d.mode==='peek'?'本组不计通过。换一组，试试能否独立作答。':!d.level?'这组用过提示或重试。换一组数据独立答对后，才会排到下一天。':`下次复测为 ${t.formatDay(d.due)}。今天可以继续练习。`;
   return `<div class="tr-result ${d.mode==='solved'?'tr-ok':''}" role="status" tabindex="-1">
     <b>${status}</b><strong>${escapeText(card.answer)} ${unit}</strong>
     <p>${escapeText(card.explain)}</p><p>${branch}</p></div>
     <div class="actions">${d.level&&next?link(t.target(next),'下一道复测','play','primary sm'):''}
     <button class="btn ${d.level&&next?'secondary':'primary'} sm" type="button" id="tr-next">${icon('reset',17)}换一组数据</button>
     <a class="link" href="#transfer">回题库</a></div>`;
 }
 const field=`<label class="tr-input"><span class="sr-ai">你的答案</span>
      <input type="text" id="tr-input" ${numeric?'inputmode="decimal"':''} autocomplete="off" autocapitalize="off" spellcheck="false" maxlength="90" placeholder="${numeric?'填写数值':'填写答案'}" aria-describedby="tr-format" value="${escapeText(d.input)}">
      ${unit?`<span>${unit}</span>`:''}</label>`;
 return `<form id="tr-answer" novalidate>
     <div class="tr-line">${field}${numeric?'<button type="button" id="tr-sign" aria-label="切换正负号">±</button>':''}<button type="submit" class="btn primary" id="tr-submit">核对答案</button></div>
     <small id="tr-format">${escapeText(card.format||(numeric?'填一个十进制数，单位可以省略。':'按题意填写，忽略大小写与空格。'))}</small>
     <div id="tr-error" role="status" aria-live="polite"></div>
     <div class="tr-help"><button type="button" class="link" id="tr-hint" aria-controls="tr-tip" aria-expanded="${!!(d.hint||d.misses)}">${icon('help',16)}给我思路</button>
      <button type="button" class="link" id="tr-coach">${icon('spark',16)}问助教</button>
      <button type="button" class="link" id="tr-show">查看解析</button></div>
     <small>用提示或问助教后答对会标为跟练，换一组即可独立复测。</small>
     <p id="tr-tip" ${d.hint||d.misses?'':'hidden'}>${escapeText(card.hint)}</p>
   </form>`;
}
function transferLog(d){
 const log=d.trail.slice().reverse().map(item=>`<li><span>${window.Transfer.formatDay(item.day).slice(5)} · 第 ${item.number+1} 组</span><b>${({wrong:'答错',solo:'独立答对',help:'跟练通过',peek:'已看解析'})[item.result]}</b></li>`).join('');
 return `<div class="tr-log"><h3>本课复测</h3><p>累计提交 ${d.count} 次，独立答对 ${d.solo} 次。</p>
   ${log?`<ul>${log}</ul>`:'<p>先自行判断，卡住可以点提示。查看解析后，系统会请你换组重做。</p>'}</div>`;
}
function transferExercise(id,n){
 const t=window.Transfer,key=id+'/'+n,topic=topicOf(id),route=routes[topic?.track||id];
 track('transfer/'+key);
 let d=t.clean(key,state.reviewSchedule[key]);
 function save(action,value){
    d=t.update(key,d,action,value);
    state.reviewSchedule[key]=d;
    persist();
 }
 if(t.isClosed(d)&&d.due<=t.day()&&d.trail.length&&d.trail.at(-1).day<t.day())save('next');
 function display(focus=false){
   const card=t.task(key,d.number);
   const s=t.stats(),next=s.schedule.find(x=>x.key!==key);
   frame(`${crumbs([['me','我的学习'],['transfer','换题复测'],[null,moduleName(id)]])}
     <div class="tr-practice" style="--tone:${route.color}">
     <section class="panel tr-problem">
       <div class="tr-meta"><span>${icon(route.icon,18)}第 ${n+1} 课</span><small>第 ${d.number+1} / 12 组</small></div>
       <h1 tabindex="-1">${escapeText(card.title)}</h1><p>${escapeText(card.scene)}</p>
       ${card.code?`<pre><code>${escapeText(card.code)}</code></pre>`:''}
       <h2>${escapeText(card.question)}</h2>
       ${transferForm(card,d,next)}
     </section>
     <aside class="panel tr-side">
       <small>${state.done[key]?'对应课程':'还没学过？先读这节课'}</small>
       <h2>${escapeText(moduleLessons(id)[n].title)}</h2>
       <div class="actions">${link(readPath(id,n),'查看原课','book','secondary sm')}${link(topic?'workshop/'+id:'lab/'+id,'配套实验','flask','secondary sm')}</div>
       <div id="tr-history">${transferLog(d)}</div>
     </aside></div>`,'tr-page');
   const q=s=>$(s,app);
   if(focus){
     const el=q('.tr-result')||q('h1');
     document.title=q('h1').textContent+' · 工栈 ForgeLab';
     el.focus({preventScroll:true});el.scrollIntoView({block:'nearest'});
   }
   if(t.isClosed(d)){
     q('#tr-next').onclick=()=>{
       save('next');display(true);
       q('.tr-problem').scrollIntoView({block:'start'});
     };
     return;
   }
   const input=q('#tr-input'),error=q('#tr-error'),hint=q('#tr-hint'),tip=q('#tr-tip'),submit=q('#tr-submit');
   const missed=()=>{
      input.setAttribute('aria-invalid','true');
      submit.disabled=true;
      error.textContent='这次结果和验算不一致。看看下面的提示，修改后再试。';
      tip.hidden=false;hint.setAttribute('aria-expanded','true');
   };
   if(d.mode==='wrong')missed();
   input.oninput=()=>{
      save('type',input.value);
      input.removeAttribute('aria-invalid');submit.disabled=false;error.textContent='';
   };
   if(q('#tr-sign'))q('#tr-sign').onclick=()=>{
      const text=input.value.trim();
      input.value=/^[-−]/.test(text)?text.slice(1):'-'+text.replace(/^\+/,'');
      input.oninput();input.focus();
   };
   q('#tr-coach').onclick=()=>{
      if(!d.hint)save('hint');
      tip.hidden=false;hint.setAttribute('aria-expanded','true');
      tutorAsk();
   };
   hint.onclick=()=>{
      if(tip.hidden)save('hint');
      tip.hidden=!tip.hidden;
      hint.setAttribute('aria-expanded',String(!tip.hidden));
   };
   q('#tr-show').onclick=()=>{
     dialog('查看本组解析？',`<p>会显示答案和推导。本组保留为「已看解析」，请换一组数据再独立作答。</p>
       <div class="actions">${action('close','先自己试试','play','primary')}<button class="link" type="button" id="tr-confirm">查看解析</button></div>`);
     $('#tr-confirm',modal).onclick=()=>{modal.close();save('peek');display(true)};
   };
   q('#tr-answer').onsubmit=e=>{
      e.preventDefault();
      if(submit.disabled)return;
      const r=t.grade(card,input.value);
      if(!r.valid){error.textContent=r.help;input.focus();return}
      save('submit',input.value);
      if(r.pass)display(true);
      else {missed();q('#tr-history').innerHTML=transferLog(d);input.focus()}
   };
 }
 display();
}
