
'use strict';
function caseCard(){
 return `<a class="case-card" href="#case"><div class="case-diagram" aria-hidden="true">${['chip','iot','pulse','factory'].map(t=>icon(t,23)).join('<i></i>')}</div><div><div class="kicker">综合实验 · 产线联调</div><h3>冷却泵监控故障排查</h3><p>从传感器读数追到监控画面，修复四处配置错误，再用四组工况验收。</p></div><span class="btn secondary sm">${state.casePass?'再次练习':state.casework?'继续联调':'进入联调'}</span></a>`;
}
function caseBadge(){
 return !state.casePass?'':state.casework?.done?label('已通过'):'<span class="tag">历史已通过 · 当前待验收</span>';
}
function runCommission(){
 track('case');
 frame(`${crumbs([['labs','虚拟实验室'],[null,'综合实验']])}<div class="lab-head"><h1>冷却泵产线联调</h1><span id="caseBadge">${caseBadge()}</span></div>
 <div id="commission"></div><div class="lab-footer"><div><h3>复习相关原理</h3><p>回到课程检查数据质量、告警状态与订阅范围。</p></div><div class="actions">${link('lesson/industrial/0','数据质量','book','secondary sm')}${link('lesson/iot/2','订阅规则','book','secondary sm')}</div></div>`,'lab-page');
 cleanup=window.commission($('#commission'),state.casework,d=>{state.casework=d;if(d.done)state.casePass=d.summary;$('#caseBadge').innerHTML=caseBadge();persist()});
}
function csvFile(filename,columns,rows){
 const cell=v=>{let s=String(v);if(typeof v==='string'&&/^[\s]*[=+@-]/.test(s))s="'"+s;return '"'+s.replace(/"/g,'""')+'"'};
 download(filename,'\ufeff'+[columns,...rows].map(line=>line.map(cell).join(',')).join('\r\n'),'text/csv');
}
function takeLabDraft(id,d,commit=true){
 state.drafts[id]=d;
 if(state.labs?.[id]){
   const node=$('#labStatus');
   if(node)node.innerHTML=labBadge(id);
   if(!labConfigPass(id,d)&&state.last==='project/'+id)state.last='lab/'+id;
 }
 if(commit)persist();
}
function parseTemps(text){
 const str=text.trim().replace(/，/g,',').replace(/\r\n?/g,'\n');
 if(!str||str.length>1200||/(?:^|,)\s*(?:,|$)|\n[ \t]*\n|\t *\t/.test(str))return null;
 const a=str.split(/(?:\s*,\s*|\s+)/);
 if(a.length<4||a.length>60||a.some(s=>!/^\d{2}(?:\.\d{1,2})?$/.test(s)||+s<70||+s>85))return null;
 return a.map(Number);
}
function traceTopic(filter,topic){
 if(!mqttValid(filter))return ['订阅规则无效，请先检查通配符。'];
 if(!mqttTopicValid(topic))return ['发布主题须为 1 至 65 535 字节的有效 UTF-8 文本，不能包含通配符或空字符。'];
 const parts=filter.split('/'),levels=topic.split('/'),log=[];
 if(topic.startsWith('$')&&['+','#'].includes(parts[0]))return ['系统主题需要在首层显式指定以 $ 开头的名称。'];
 for(let i=0;i<parts.length;i++){
  const a=parts[i],b=levels[i],p=`第 ${i+1} 层 · `;
  if(a==='#')return log.concat(p+`# 匹配其余 ${levels.length-i} 层。`);
  if(b===undefined)return log.concat(p+'发布主题缺少这一层。');
  if(a!=='+'&&a!==b)return log.concat(p+`要求 ${a||'空层'}，实际为 ${b||'空层'}。`);
  log.push(p+`${a||'空层'} 匹配 ${b||'空层'}`);
 }
 if(levels.length>parts.length)log.push(`主题还有 ${levels.length-parts.length} 层未被匹配。`);
 return log;
}
function precisionInputs(){
 for(const slider of $$('.parameter input[type=range]')){
  const output=$('#'+slider.id+'Out'),unit=output.textContent.split(' ').pop();
  output.insertAdjacentHTML('afterend',`<span class="exact-input"><input type="number" aria-label="精确输入${slider.labels[0].textContent}" inputmode="numeric"><small>${unit}</small></span>`);
  output.hidden=true;
  const num=output.nextElementSibling.querySelector('input');
  let last;
  function sync(force=false){
   for(const p of ['min','max','step'])if(num[p]!==slider[p])num[p]=slider[p];
   // Do not undo an unfinished number when only the playback cursor moved.
   if(force||last!==slider.value)num.value=last=slider.value;
  }
  num.onchange=()=>{
   if(!num.value||!num.validity.valid){toast(`请输入 ${slider.min} 至 ${slider.max}，步长为 ${slider.step}`);sync(true);return}
   slider.value=num.value;slider.dispatchEvent(new Event('input',{bubbles:true}));
  };
  num.onkeydown=e=>{if(e.key==='Enter')num.blur()};
  sync();new MutationObserver(()=>sync()).observe(output,{childList:true});
 }
}

