
'use strict';
const workFields=[['finding','现象与判断'],['proof','修改与验证'],['next','遗留问题']];
function reflectionText(id){
 const rec=state.portfolios[id]||{};
 return [[rec,'方向实践复盘'],[rec.project,'编程项目复盘']].map(([f,title])=>{
   const paragraphs=workFields.filter(([k])=>f?.[k]?.trim()).map(([k,t])=>'### '+t+'\n\n'+f[k]);
   return paragraphs.length?'## '+title+'\n\n'+paragraphs.join('\n\n'):'';
 }).filter(Boolean).join('\n\n');
}
function folioDetails(id,project){
 const ai=state.review[id]?reviews[id].desc:'';
 if(project)return ai?[['代码审查',ai]]:[];
 const c=window.FirstLab?.cases[id],d=state.warmups?.[id];
 const topics=topicList().filter(t=>t.track===id);
 return [
    ['入门挑战',c&&window.FirstLab.qualified(id,d)&&`${c.short} · ${c.evidence} 判断、调试、复测分别提交 ${d.tries.join('、')} 次。`],
    [labHistorical(id)?'配套实验 · 历史已通过，当前待验收':'配套实验',state.labs[id]],['工程文档',state.docs?.[id]?.done?state.docs[id].summary:''],
    ...topics.map(t=>[t.labTitle+(topicHistorical(t)?' · 历史已通过，当前待验收':''),state.topicPass[t.id]]),
    ...topics.filter(t=>state.repairs?.[t.id]?.passed).map(t=>['Python 纠错',repairCase(t.id).title+' · 通过 4 组测试']),
    ['排障工单',state.finished[id]],['代码审查',ai],
    [state.plcPass&&!state.plc?.done?'分拣工位 · 历史已通过，当前待验收':'分拣工位',['industrial','embedded'].includes(id)&&state.plcPass],
    [state.casePass&&!state.casework?.done?'冷却泵联调 · 历史已通过，当前待验收':'冷却泵联调',['industrial','iot'].includes(id)&&state.casePass]
 ].filter(([,value])=>!!value);
}
function folioAssessment(id,project){
 const profile=state.portfolios[id]||{},f=project?profile.project||{}:profile;
 const details=folioDetails(id,project),s=studioRecord(id),manual=checked(id);
 const bench=!!window.benchDraft?.(id,state.bench?.[id])?.runs.length;
 const trace=!!(details.length||bench||s);
 const normalize=v=>(v||'').toLowerCase().replace(/[^\p{L}\p{N}]/gu,'');
 const a=normalize(f.finding),b=normalize(f.proof);
 const clear=x=>[...x].length>=8&&new Set(x).size>=4;
 const independent=clear(a)&&clear(b)&&a!==b;
 const ready=independent||((trace||manual===4)&&(clear(a)||clear(b)));
 const available=trace||manual===4||independent;
 const kind=trace?'含平台记录':manual===4?'学习者手动自测':'学习者自述';
 const message=ready?'导出作品网页后，任务单会记录当前版本。':available?'可先下载草稿。补充一条具体判断或验证过程再导出，即可完成作品任务。':'先完成一项实验或测试，也可以分别写下现象和验证过程。';
 return {ready,available,kind,message,trace,manual,details};
}
// A change detector for a local checklist. No credentials or personal content in the version label.
function folioStamp(id,project){
 const p=state.portfolios[id]||{},f=project?p.project:p;
 const rec=state.ide[id],s=studioRecord(id);
 const inputs=[id,p.by||'',...workFields.map(([k])=>f?.[k]||''),folioDetails(id,project),
   [...(state.checks[id]||[])].sort(),rec?.code||'',s?[rec.run.output,rec.run.error]:rec?.run?'stale':'',
   window.benchReport?.(id)||''];
 let n=2166136261,m=5381;
 const raw=JSON.stringify(inputs);
 for(let i=0;i<raw.length;i++){
   const c=raw.charCodeAt(i);n=Math.imul(n^c,16777619);m=Math.imul(m,33)^c;
 }
 return (project?'p':'r')+(n>>>0).toString(36)+'-'+(m>>>0).toString(36);
}
function folioCurrent(id,project){
 const p=state.portfolios[id];
 return !!(p?.exported&&p.stamp?.split('|').includes(folioStamp(id,project))&&folioAssessment(id,project).ready);
}
function completionScope(id){
 if(folioCurrent(id,false))return 'route';
 if(folioCurrent(id,true))return 'project';
 return '';
}
function markFolioExport(id,project){
 const p=state.portfolios[id];
 if(!p||!folioAssessment(id,project).ready)return false;
 const other=(p.stamp||'').split('|').find(x=>x===(project?folioStamp(id,false):folioStamp(id,true)));
 p.exported=true;
 p.stamp=[folioStamp(id,project),other].filter(Boolean).join('|');
 return true;
}
function folioTitle(id,opts={}){return opts.project?projects[id].title:routes[id].name+' · 工程实践报告'}
function portfolioView(id,opts={}){
 const p=projects[id],r=routes[id],s=studioRecord(id),profile=state.portfolios[id]||{},f=opts.project?(profile.project||{}):profile,rec=state.ide[id],e=escapeText;
 const text=s?(s.all?'测试通过':rec.run.error?'运行出错':'部分用例未通过'):studioNeedsRetest(id)?'规则已更新，待复测':rec?.run?'有改动，待重测':checked(id)===4?'本地自测完成':'开发中';
 const status=folioAssessment(id,opts.project),details=status.details,list=projectSource(id).names;
 const bench=window.benchReport?.(id),section=(title,body)=>`<section><h3>${e(title)}</h3>${body}</section>`,para=x=>`<p>${e(x)}</p>`;
 const fields=workFields.filter(([k])=>f[k]?.trim());
 return `<div class="folio"><div class="f-top"><b>工栈　ForgeLab</b><span>${e(r.name)}　/　${e(new Date().toLocaleDateString('zh-CN'))}</span></div>
 <h2>${e(folioTitle(id,opts))}</h2><div class="f-credit">${e(profile.by?.trim()||'工栈学员')}　·　Python　·　${e(p.tags.join(' / '))}</div>
 <div class="f-origin">${status.ready?'作品记录':'草稿 · 待补充复盘'}　/　${status.kind}</div>
 ${fields.map(([k,t])=>section(t,para(f[k]))).join('')}
 ${details.length?section(opts.project?'代码审查':'实验与排障记录',details.map(([k,x])=>opts.project?para(x):`<div class="f-line"><b>${k}</b>${para(x)}</div>`).join('')):''}
 ${!opts.project?`<h3 class="f-project">编程项目 · ${e(p.title)}</h3>`:''}
 ${para(p.goal)}
 <div class="f-metrics"><div><strong>${text}</strong>当前代码</div><div><strong>${s?s.passed:'—'} / ${list.length}</strong>在线测试</div><div><strong>${checked(id)} / 4</strong>手动自测</div></div>
 ${s?section('在线测试明细',`<div class="f-cases">${list.map((title,i)=>`<div><span>${e(title)}</span><b>${rec.run.error||s.flags[i]===null?'未完成':s.flags[i]?'通过':'未通过'}</b></div>`).join('')}</div>`):''}
 ${bench?section('自定义测试',para(bench)):''}
 ${opts.output&&s?section('运行输出',`<pre>${e(rec.run.output+rec.run.error)}</pre>`):''}
 ${opts.code&&rec?section('当前源码 · '+p.filename,`<pre>${e(rec.code+'\n\n'+projectSource(id).harness)}</pre>`):''}
 <div class="f-end">课程项目记录 · 实验采用教学仿真，在线测试与学习者的手动自测分别统计。</div></div>`;
}
function portfolioStyle(){
 return `.folio{--ink:#172322;--soft:#596561;--line:#d7e1d9;text-align:left;color:var(--ink);background:#fbfcfa;color-scheme:light;border-radius:12px;padding:clamp(20px,4vw,50px);max-width:915px;margin:0 auto;font:16px/1.8 system-ui,"Microsoft Yahei",sans-serif;overflow-wrap:anywhere;box-sizing:border-box;min-width:0}
 .folio h2,.folio h3,.folio p{margin:0;text-align:left;color:inherit}
 .folio h2{font-size:clamp(23px,2.3vw,33px);line-height:1.4;margin-top:27px;font-weight:750}
 .folio h3{font-size:18px;line-height:1.5;font-weight:bold;margin-bottom:8px}
 .folio p{white-space:pre-wrap;line-height:1.85;font-size:15px;color:#394841}
 .folio section{padding:19px 0;border-top:1px solid var(--line)}
 .folio .f-top,.folio .f-cases>div{display:flex;gap:12px;align-items:center;justify-content:space-between;flex-wrap:wrap}
 .folio .f-top{border-bottom:2px solid var(--ink);padding-bottom:12px;font-size:14px;line-height:1.4}
 .folio .f-top b,.folio .f-line b,.folio .f-cases b{color:#31684b}
 .folio .f-credit,.folio .f-end{color:var(--soft);font-size:14px;margin:8px 0 20px}
 .folio .f-origin{font-weight:620;color:#355940;background:#eef4ec;padding:9px 12px;font-size:14px;margin-bottom:15px}
 .folio .f-end{margin:0;padding-top:18px;border-top:1px solid var(--line);font-size:13px}
 .folio .f-metrics{display:flex;gap:12px;flex-wrap:wrap;background:#ecf2e6;margin:21px 0;padding:14px 16px;color:var(--soft);font-size:14px}
 .folio .f-metrics>div{flex:1 1 auto}
 .folio .f-metrics strong{display:block;font-size:17px;color:var(--ink)}
 .folio .f-project{border-top:1px solid var(--line);padding-top:19px}
 .folio .f-line{margin-top:12px;font-size:14px}
 .folio .f-cases>div{font-size:14px;padding:5px 0;border-bottom:1px dotted var(--line)}
 .folio pre{background:#f1f3f1;padding:15px;white-space:pre-wrap;word-break:break-word;font:14px/1.65 Consolas,monospace;color:#1a2d27;margin:0;text-align:left}
 @media print{.folio{padding:0;background:white;border-radius:0;max-width:none}.folio h3,.folio h2{break-after:avoid}.f-top,.f-metrics,.f-line,.f-cases>div{break-inside:avoid}.folio pre{font-size:10pt}.folio .f-end{break-before:avoid}}`;
}
function portablePage(id,opts){
 return `<!doctype html><html lang="zh-CN"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta http-equiv="Content-Security-Policy" content="default-src 'none';style-src 'unsafe-inline'"><title>${escapeText(folioTitle(id,opts))} · 工栈</title><style>body{margin:0;padding:3vw;background:#e8ede9}@media print{body{padding:0;background:white}}${portfolioStyle()}</style><body>${portfolioView(id,opts)}</body></html>`;
}
function portfolioPage(id,scope){
 track('portfolio/'+id+(scope==='project'||scope==='route'?'/'+scope:''));
 const profile=state.portfolios[id]??={};
 if(scope==='project'||scope==='route')profile.projectOnly=scope==='project';
 const project=!!profile.projectOnly,f=project?(profile.project??={}):profile,p=projects[id],hasCode=!!state.ide[id],result=studioRecord(id);
 const hints=project?[workSkills[id][2],'写出一组能复现问题的输入。修改前和修改后的输出分别是什么？',p.reflection]:['哪次排障或实验最能体现你的判断依据？','选一条现场记录，说明调整了哪个参数，如何确认故障已经消失。','哪种工况还没有覆盖？下一次怎么检验？'];
 frame(`${crumbs([['projects','项目工坊'],[null,'我的作品']])}
 <div class="page-title"><div><h1>我的作品</h1><p>选择一条路线，整理成可离线打开和打印的项目报告。预览随填写实时更新。</p></div><div class="actions">${link('docs/'+id,'工程文档','note','secondary sm')}${link('studio/'+id,'返回编程','code','secondary sm')}</div></div>
 <nav class="direction-pills" aria-label="选择作品">${ids.map(i=>`<a href="#portfolio/${i}/${project?'project':'route'}" ${i===id?'aria-current="page"':''}>${routes[i].name}</a>`).join('')}</nav>
 <div class="portfolio-grid"><div class="panel folio-edit"><h2>${project?'编程项目复盘':'方向实践复盘'}</h2><div class="presets folio-types"><button id="scopeRoute" aria-pressed="${!project}">方向报告</button><button id="scopeProject" aria-pressed="${project}">编程项目</button></div><p>${project?'仅包含本项目的审查、测试和复盘。':'汇总本方向的实验、工单和编程结果。'}两种复盘分别保存。</p>
 <label>署名 <small>选填</small><input type="text" maxlength="60" id="who" data-entry="by" autocomplete="off" placeholder="姓名或昵称" value="${escapeText(profile.by)}"></label>
 ${workFields.map(([k,t],i)=>`<label>${t}<textarea maxlength="1500" rows="3" data-entry="${k}" placeholder="${escapeText(hints[i])}">${escapeText(f[k])}</textarea></label>`).join('')}
 ${state.notes[id]?'<button class="link" id="reuseNote">将项目笔记追加到修改与验证</button>':''}
 <div class="include"><label><input type="checkbox" id="withSrc" ${hasCode?'':'disabled'}> 附带当前源码</label><label><input type="checkbox" id="withLog" ${result?'':'disabled'}> 附带运行输出</label></div>
 <div id="folioStatus" class="folio-status"></div>
 <p class="folio-require">有平台记录或四项自测时，写具体判断或验证过程即可。线下实践请两项都写，内容各不相同。每项至少 8 个字母、数字或汉字，含 4 个不同字符。</p>
 <p id="exportNote" aria-live="polite"></p>
 <div class="actions"><button class="btn primary sm" id="saveFolio">${icon('download',16)}导出作品网页</button><button class="btn secondary sm" id="printFolio">打印 / PDF</button>${action('bundle','项目交付包','download','secondary sm',`data-id="${id}"`)}</div>
 <div class="folio-links">${[['lab','配套实验',state.labs[id]],['ticket','排障工单',state.finished[id]],['studio','在线测试',result?.all],['project','本地自测',checked(id)===4]].map(([loc,s,complete])=>`<a href="#${loc}/${id}">${s}<span>${loc==='lab'&&labHistorical(id)?'曾通过 · 待重验':complete?'已完成':'去完成'}</span></a>`).join('')}</div>
 </div><div id="folioPreview"></div></div><style>${portfolioStyle()}</style>`,'portfolio-page');
 $('#scopeProject').onclick=()=>location.hash='portfolio/'+id+'/project';
 $('#scopeRoute').onclick=()=>location.hash='portfolio/'+id+'/route';
 persist();
 const opts=()=>({project,code:$('#withSrc').checked,output:$('#withLog').checked});
 const refresh=()=>{
  const a=folioAssessment(id,project),current=folioCurrent(id,project);
  $('#saveFolio').disabled=$('#printFolio').disabled=!a.available;
  $('#saveFolio').innerHTML=icon('download',16)+(a.ready?'导出作品网页':'导出草稿');
  $('#exportNote').textContent=(current?'本版已导出。':(profile.exported&&!completionScope(id)?'已有旧版，内容变化后请重新导出。':'')+a.message)+' 只导出预览中的内容，请先检查署名和数据。';
  $('#folioStatus').innerHTML=[['记录来源',a.kind],['复盘要求',a.ready?'已填写':'待补充'],['任务单',current?'本版已完成':completionScope(id)?'另一份报告已完成':'待导出作品']].map(([t,v])=>`<div><span>${t}</span><b>${v}</b></div>`).join('');
  $('#folioPreview').innerHTML=portfolioView(id,opts());
 };
 $$('[data-entry]').forEach(el=>el.oninput=()=>{(el.dataset.entry==='by'?profile:f)[el.dataset.entry]=el.value;persist();refresh()});
 for(const el of [$('#withSrc'),$('#withLog')])el.onchange=refresh;
 if($('#reuseNote'))$('#reuseNote').onclick=()=>{const next=[f.proof,state.notes[id]].filter(Boolean).join('\n');if(next.length>1500)return toast('追加后超出 1500 字，请摘录笔记中的关键结果。');const el=$('[data-entry=proof]');el.value=next;el.oninput();el.focus();$('#reuseNote').disabled=true};
 $('#saveFolio').onclick=()=>{
   const a=folioAssessment(id,project);
   if(!a.available)return;
   download(folioTitle(id,opts())+(a.ready?'_作品':'_草稿')+'.html',portablePage(id,opts()),'text/html');
   markFolioExport(id,project);persist();refresh();
   if(!memoryOnly)toast(a.ready?'作品已生成，请查看浏览器下载列表':'草稿已生成，完成复盘后可以导出正式作品');
 };
 $('#printFolio').onclick=()=>window.print();
 refresh();
}

