
'use strict';
const workFields=[['finding','现象与判断'],['proof','修改与验证'],['next','遗留问题']];
function reflectionText(id){
 const rec=state.portfolios[id]?.project||{};
 return workFields.filter(([k])=>rec[k]).map(([k,t])=>'## '+t+'\n\n'+rec[k]).join('\n\n')
}
function folioTitle(id,opts={}){return opts.project?projects[id].title:routes[id].name+' · 工程实践报告'}
function portfolioView(id,opts={}){
 const p=projects[id],r=routes[id],s=studioRecord(id),profile=state.portfolios[id]||{},f=opts.project?(profile.project||{}):profile,rec=state.ide[id],e=escapeText;
 const text=s?(s.all?'测试通过':rec.run.error?'运行出错':'部分用例未通过'):rec?.run?'有改动，待重测':checked(id)===4?'本地自测完成':'开发中';
 const list=projectSource(id).names,details=[
 ['配套实验',state.labs[id]],['工程文档',state.docs?.[id]?.done?state.docs[id].summary:''],...topicList().filter(t=>t.track===id).map(t=>[t.labTitle,state.topicPass[t.id]]),['排障工单',state.finished[id]],['代码审查',state.review[id]?reviews[id].desc:''],
 ['分拣工位',['industrial','embedded'].includes(id)&&state.plcPass],['冷却泵联调',['industrial','iot'].includes(id)&&state.casePass]
 ].filter(([name,v])=>!!v&&(!opts.project||name==='代码审查'));
 const bench=window.benchReport?.(id),section=(title,body)=>`<section><h3>${e(title)}</h3>${body}</section>`,para=x=>`<p>${e(x)}</p>`;
 const fields=workFields.filter(([k])=>f[k]?.trim());
 return `<div class="folio"><div class="f-top"><b>工栈　ForgeLab</b><span>${e(r.name)}　/　${e(new Date().toLocaleDateString('zh-CN'))}</span></div>
 <h2>${e(folioTitle(id,opts))}</h2><div class="f-credit">${e(profile.by?.trim()||'工栈学员')}　·　Python　·　${e(p.tags.join(' / '))}</div>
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
 track('portfolio/'+id);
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
 <p id="exportNote"></p>
 <div class="actions"><button class="btn primary sm" id="saveFolio">${icon('download',16)}导出作品网页</button><button class="btn secondary sm" id="printFolio">打印 / PDF</button></div>
 <div class="folio-links">${[['lab','配套实验',state.labs[id]],['ticket','排障工单',state.finished[id]],['studio','在线测试',result?.all],['project','本地自测',checked(id)===4]].map(([loc,s,complete])=>`<a href="#${loc}/${id}">${s}<span>${complete?'已完成':'去完成'}</span></a>`).join('')}</div>
 </div><div id="folioPreview"></div></div><style>${portfolioStyle()}</style>`,'portfolio-page');
 $('#scopeProject').onclick=()=>location.hash='portfolio/'+id+'/project';
 $('#scopeRoute').onclick=()=>location.hash='portfolio/'+id+'/route';
 persist();
 const opts=()=>({project,code:$('#withSrc').checked,output:$('#withLog').checked});
 const refresh=()=>{
  const evidence=!!(state.review[id]||checked(id)||result||workFields.some(([k])=>f[k]?.trim())||window.benchReport?.(id)||(!project&&(state.docs?.[id]?.done||topicList().some(t=>t.track===id&&state.topicPass[t.id])||state.labs[id]||state.finished[id]||(['industrial','iot'].includes(id)&&state.casePass)||(['industrial','embedded'].includes(id)&&state.plcPass))));
  $('#saveFolio').disabled=$('#printFolio').disabled=!evidence;
  $('#exportNote').textContent=evidence?'只导出预览中的内容。请检查署名、测试数据和代码。':project?'先写一段复盘或进行项目测试，即可导出。':'先写一段复盘，或完成一次实验、工单或测试，即可导出。';
  $('#folioPreview').innerHTML=portfolioView(id,opts());
 };
 $$('[data-entry]').forEach(el=>el.oninput=()=>{(el.dataset.entry==='by'?profile:f)[el.dataset.entry]=el.value;persist();refresh()});
 for(const el of [$('#withSrc'),$('#withLog')])el.onchange=refresh;
 if($('#reuseNote'))$('#reuseNote').onclick=()=>{const next=[f.proof,state.notes[id]].filter(Boolean).join('\n');if(next.length>1500)return toast('追加后超出 1500 字，请摘录笔记中的关键结果。');const el=$('[data-entry=proof]');el.value=next;el.oninput();el.focus();$('#reuseNote').disabled=true};
 $('#saveFolio').onclick=()=>{download(folioTitle(id,opts())+'_作品.html',portablePage(id,opts()),'text/html');profile.exported=true;persist();if(!memoryOnly)toast('作品已生成，请查看浏览器下载列表')};
 $('#printFolio').onclick=()=>window.print();
 refresh();
}

