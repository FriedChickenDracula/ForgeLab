
'use strict';
// A fresh opaque-origin iframe and worker are used for each run. Only the
// editable project module, its tests and the packaged Python VM cross over.
function pythonWorker(){
 self.onmessage=async({data:{assets,src,filename}})=>{
  try{
   let output='';
   const add=s=>{if(output.length<16000)output+=String(s).slice(0,16000)+'\n'};
   self.fetch=async url=>{
    const file=String(url).split('/').pop();
    if(!Object.hasOwn(assets,file))throw new Error('Runtime resource unavailable');
    return new Response(assets[file],{headers:{'Content-Type':file.endsWith('.wasm')?'application/wasm':file.endsWith('.json')?'application/json':'application/octet-stream'}});
   };
   const runtime=await loadPyodide({indexURL:'https://runtime.invalid/',stdout:add,stderr:add});
   postMessage({phase:'started'});
   let error='';
   try{runtime.runPython(src,{filename});runtime.runPython('import sys\nsys.stdout.flush()\nsys.stderr.flush()')}
   catch(e){error=String(e).slice(-4400)}
   postMessage({phase:'finished',output:output.slice(0,16000),error});
  }catch(e){postMessage({phase:'failure',error:String(e).slice(-600)})}
 };
}
function frameBootstrap(){
 const relay=data=>parent.postMessage(data,'*');
 addEventListener('message',event=>{
  if(event.source!==parent)return;
  const {assets,workerText,src,filename}=event.data;
  const script=new Blob([assets['pyodide.asm.js'],'\n;',assets['pyodide.js'],'\n;',workerText],{type:'text/javascript'});
  const worker=new Worker(URL.createObjectURL(script));
  worker.onmessage=msg=>{relay(msg.data);if(msg.data?.phase==='finished'||msg.data?.phase==='failure')worker.terminate()};
  worker.onerror=e=>{relay({phase:'failure',error:String(e.message)});worker.terminate()};
  worker.postMessage({assets,src,filename});
 },{once:true});
 relay({phase:'ready'});
}
let runtimePromise;
function runtimeBytes(){
 const names=['pyodide.js','pyodide.asm.js','pyodide.asm.wasm','python_stdlib.zip','pyodide-lock.json'];
 return runtimePromise??=Promise.all(names.map(async n=>{
  const res=await fetch('runtime/'+n);
  if(!res.ok)throw new Error(n);
  return [n,await res.arrayBuffer()];
 })).then(parts=>Object.fromEntries(parts)).catch(e=>{runtimePromise=null;throw e});
}
function runPython(src,filename,phase,finish){
 let frame,timer,stopped=false;
 function cancel(){stopped=true;clearTimeout(timer);window.removeEventListener('message',receive);frame?.remove()}
 function end(r){if(!stopped){cancel();finish(r)}}
 const timeout=(ms,msg)=>{clearTimeout(timer);timer=setTimeout(()=>end({error:msg}),ms)};
 phase('正在加载 Python 环境');
 timeout(60000,'环境加载超时。可重试或下载代码到本机运行。');
 async function receive(e){
  if(stopped||e.source!==frame.contentWindow||e.origin!=='null')return;
  const m=e.data;
  if(m?.phase==='ready'){
   try{
    const assets=await runtimeBytes();if(stopped)return;
    phase('正在初始化解释器');
    frame.contentWindow.postMessage({assets,workerText:`(${pythonWorker.toString()})();`,src,filename},'*');
   }catch{end({error:'未能加载本站的 Python 运行环境。请重试或下载当前代码。'})}
  }
  if(m?.phase==='started'){phase('正在执行测试');timeout(9000,'执行超过 9 秒，已停止。请检查循环的退出条件，缩小输入后重试。')}
  if(m?.phase==='finished')end({output:String(m.output||'').slice(0,16000),error:String(m.error||'').slice(-4400)});
  if(m?.phase==='failure')end({error:'当前环境无法启动解释器。可以下载当前代码后在本机运行。\n'+String(m.error||'').slice(0,600)});
 }
 frame=document.createElement('iframe');frame.hidden=true;frame.title='Python 运行环境';
 frame.setAttribute('sandbox','allow-scripts');
 frame.srcdoc=`<!doctype html><meta http-equiv="Content-Security-Policy" content="default-src 'none'; script-src 'unsafe-inline' 'wasm-unsafe-eval' blob:; worker-src blob:; connect-src 'none';"><script>(${frameBootstrap.toString()})();<\/script>`;
 window.addEventListener('message',receive);document.body.append(frame);
 return cancel;
}
const studioTips={
 embedded:[['step','先限制请求范围，再限制相邻帧的变化。'],['step','上升和下降都不能超过 20 个百分点。'],['step','距离目标不足 20 时要停在目标。'],['pulse_us','计数遇到半格要向上取，可用整数运算。'],['replay','下一帧要沿用上一次实际输出。'],['replay','每次回放应从 0 开始，返回成对数据。']],
 industrial:[['update','80 °C 也计为达到上限。'],['update','恢复下限包含 75 °C。'],['update','滞回区保留状态，清空连续次数。'],['update','收到 None 时中断计数，不改变告警状态。'],['replay','单个过热样本不能触发。'],['replay','不同设备的计数器要彼此独立。'],['replay','先遍历时间，再按设备输入顺序处理。']],
 robot:[['tip','用弧度计算，两根杆在本项目中共长 200 mm。'],['tip','第二根杆的绝对角是两角之和。'],['sample','先取两关节最大角差，除以步长后向上取整。'],['sample','单独处理空路径和相邻重复点。'],['sample','段与段之间的接点只输出一次。'],['inspect','先插值，再遍历末端点与圆心的距离。'],['inspect','判断距离前不要四舍五入。']],
 iot:[['valid','+ 只能占整层，# 只能占最后一层。'],['match','空层也算一层。'],['match','a/# 应能匹配 a。'],['match','开头的通配符不能直接匹配系统主题。'],['match','进入匹配前先调用 valid。'],['match','不要把大小写统一。'],['route','对一个业务的多条规则使用 any。'],['route','去重的单位是单条记录和单个业务。']]
};
function projectSource(id){
 const p=projects[id],i=p.starter.indexOf('def main():');
 const portion=s=>s.slice(0,s.indexOf('def main():')).trimEnd()+'\n';
 const harness=p.starter.slice(i);
 const names=Array.from(harness.matchAll(/^        \("([^"]+)", \[/gm),m=>m[1]);
 return {starter:portion(p.starter),solution:portion(p.solution),harness,names};
}
function parseOutput(id,output){
 const {names}=projectSource(id);
 const lines=output.trim().split(/\r?\n/).slice(-names.length-1);
 if(lines.shift()!==projects[id].contract.stamp)return names.map(()=>null);
 return names.map((name,i)=>lines[i]==='通过 '+name?true:lines[i]==='待完成 '+name?false:null);
}
// 旧版输出仍可查阅。必须由学生主动重新运行后，才能按新规则计分。
function studioNeedsRetest(id){
 const record=state.ide[id];
 return !!(record?.run&&record.run.code===record.code&&!record.run.error&&parseOutput(id,record.run.output).includes(null));
}
function studioRecord(id){
 const record=state.ide[id],count=projectSource(id).names.length;
 if(!count||!record?.run||record.run.code!==record.code)return null;
 const flags=parseOutput(id,record.run.output);
 if(!record.run.error&&flags.includes(null))return null;
 const passed=record.run.error?0:flags.filter(Boolean).length;
 return {passed,count,all:passed===count,flags};
}
function studio(id){
 const p=projects[id],r=routes[id],part=projectSource(id);
 track('studio/'+id);
 const saved=state.ide[id]??={code:part.starter};
 frame(`${crumbs([['projects','项目工坊'],['project/'+id,p.title],[null,'在线编程']])}
 <div class="lab-head"><h1>${p.title}</h1><button class="btn secondary sm" id="studioDownload">${icon('download')}下载当前代码</button></div>
 <div class="ai-learn-buttons">${askStrip(1)}${link('replay/'+id,'场景联调','play','secondary sm')}${link('docs/'+id,'工程文档','note','secondary sm')}${action('bundle','项目交付包','download','secondary sm',`data-id="${id}"`)}</div>
 <div class="work-split">
 <section class="program panel"><div class="studio-bar"><span>${icon('code',18)}${p.filename}</span><span id="saveStatus"></span>
 <button id="jumpTodo" class="subtle">定位 TODO</button><button id="resetCode" title="恢复起步代码" aria-label="恢复起步代码">${icon('reset')}</button></div>
 <div id="codeArea"><textarea id="plainCode" maxlength="120000" aria-label="项目代码编辑器" spellcheck="false"></textarea></div>
 <div class="run-buttons"><span>Python 3.12 <small>· Ctrl / ⌘ + Enter</small></span>
 <button class="btn secondary sm" id="stopCode" hidden>停止</button><button class="btn primary sm" id="runCode">${icon('play',15)}运行测试</button></div></section>
 <section class="panel console"><div class="run-tabs"><button data-console="guide">任务</button><button data-console="tests">测试 <span id="passedCount"></span></button><button data-console="bench">自测</button><button data-console="log">输出</button></div>
 <div id="runStatus" role="status"></div>
 <section id="guide"><p>${p.goal}</p><p class="muted">补全编辑区的函数后运行测试。首次运行会按需加载约 14 MB 的 Python 环境，代码在本浏览器内执行。</p>
 <p><b>返回值要求</b>　${p.contract.fn}() 应返回${p.contract.require}。${p.contract.other}</p>
 ${p.steps.map((s,n)=>`<details><summary>${n+1}. ${s.title}</summary><p>${s.text}</p><p>${s.check}</p></details>`).join('')}
 <details><summary>查看只读测试代码</summary>${codeBlock(part.harness)}</details></section>
 <section id="tests" hidden></section><section id="bench" hidden></section><section id="log" hidden></section>
 </section></div>
 <div class="studio-foot"><div>草稿保存在当前浏览器。运行时有单独的时间限制，按 Esc 再按 Tab 可离开编辑区。</div><a href="runtime/NOTICES.txt" target="_blank" rel="noopener">开源组件</a></div>
 <div class="advance">${link('project/'+id,'项目说明与参考实现','book','secondary')}${action('report','导出记录','download','secondary',`data-id="${id}"`)}</div>`,'studio-page');
 let active=true,editor,abort,tab='',snapshot,previous;
 const area=$('#codeArea'),run=$('#runCode'),status=$('#runStatus'),plain=$('#plainCode'),stop=$('#stopCode');
 plain.value=saved.code;
 function syncDoc(){
  if(state.docs?.[id]&&window.AIDocs?.sync)state.docs[id]=window.AIDocs.sync(state.docs[id],saved)||state.docs[id];
 }
 function saveIndicator(){$('#saveStatus').textContent=memoryOnly?'仅当前页有效':'本机已保存'}
 const bench=mountBench($('#bench'),id,tryBench,jumpFunction);
 function show(t){
  tab=t;
  for(const b of $$('[data-console]')){const selected=b.dataset.console===t;b.classList.toggle('selected',selected);b.setAttribute('aria-pressed',selected);$('#'+b.dataset.console).hidden=!selected}
  if(!abort)refreshStatus();
 }
 function refreshStatus(){
  const res=studioRecord(id);
  const old=saved.run&&saved.run.code!==saved.code;
  if(tab==='bench')status.textContent=bench.summary();
  else if(studioNeedsRetest(id))status.textContent='待复测 · 点击「运行测试」按新规则验收';
  else if(!res)status.textContent=old?'代码已更新，请重新运行':'就绪 · '+part.names.length+' 项测试';
  else if(saved.run.error)status.textContent='运行未完成，请查看输出';
  else status.textContent=res.all?'全部通过 · 结果已记入项目记录':`通过 ${res.passed} 项，点击用例定位代码`;
  status.classList.toggle('allpassed',tab!=='bench'&&!!res?.all&&!abort);
 }
 function jumpFunction(fn){
  const n=saved.code.split('\n').findIndex(v=>new RegExp('^def\\s+'+fn+'\\s*\\(').test(v));
  if(n<0)return toast('找不到函数 '+fn+'，请检查函数名');
  locate(n+1);
 }
 function locate(n){
  if(editor)return editor.go(n);
  const pos=plain.value.split('\n').slice(0,n-1).reduce((s,l)=>s+l.length+1,0);
  plain.focus();plain.setSelectionRange(pos,pos);plain.scrollTop=(n-1)*23;
 }
 function refresh(){
  const res=studioRecord(id);
  $('#passedCount').textContent=res?`${res.passed}/${res.count}`:'';
  const flags=res&&!saved.run.error?res.flags:[];
  const old=saved.run&&saved.run.code!==saved.code;
  const pending=studioNeedsRetest(id);
  const note=old?'代码已修改，运行后查看新结果。':pending?'上次输出缺少当前验收标记。代码和旧输出均已保留，重新运行后才能确认返回类型及边界行为。':'';
  const lines=flags.length?saved.run.output.split(/\r?\n/).reverse():[];
  $('#tests').innerHTML=(note?`<p class="muted">${note}</p>`:'')+part.names.map((name,i)=>{
   const flag=flags[i],tip=studioTips[id][i];
   const prefix=`核对 ${name} `,detail=lines.find(l=>l.startsWith(prefix))?.slice(prefix.length,prefix.length+560);
   const hint=flag===false?`<small>${tip[1]}</small>${detail?`<small style="overflow-wrap:anywhere">${escapeText(detail)}</small>`:''}`:'';
   return `<button class="testcase ${flag===true?'pass':flag===false?'fail':''}" data-fn="${tip[0]}">${icon(flag===true?'check':flag===false?'close':'code',18)}<span>${name}${hint}</span><code>${tip[0]}()</code></button>`;
  }).join('')+'<small>点击用例定位相关函数</small>';
  const log=$('#log');log.innerHTML='';
  if(saved.run){
   const err=saved.run.error;
   const ln=err?.match(/File "[^"]+\.py", line (\d+)/g)?.pop()?.match(/(\d+)$/)?.[1];
   if(ln&&Number(ln)<=saved.code.split('\n').length)log.innerHTML=`<button class="link" id="lineJump">定位第 ${ln} 行</button>`;
   const pre=document.createElement('pre');pre.textContent=(note?note+'\n\n':'')+([saved.run.output,err].filter(Boolean).join('\n')||'无输出');log.append(pre);
   if($('#lineJump'))$('#lineJump').onclick=()=>locate(+ln);
  }else log.innerHTML='<p>运行后在这里查看程序输出和报错。</p>';
  if(!abort)refreshStatus();
 }
 function edit(value){
  if(saved.code===value)return;
  const wasCurrent=saved.run?.code===saved.code;
  saved.code=value;bench.changed();syncDoc();persist();saveIndicator();
  if(wasCurrent||saved.run?.code===value)refresh();else if(tab==='bench'&&!abort)refreshStatus();
 }
 function replace(text){if(editor)editor.replace(text);else{plain.value=text;edit(text)}}
 plain.oninput=()=>edit(plain.value);
 plain.onkeydown=e=>{if(e.key==='Enter'&&(e.metaKey||e.ctrlKey)){e.preventDefault();execute()}};
 import('./runtime/editor.mjs').then(m=>{
  if(!active)return;
  const mounted=m.mount(area,saved.code,edit,execute,()=>toast('草稿最多保留 12 万字符，请精简后再粘贴'));plain.remove();editor=mounted;
 }).catch(()=>{if(active)plain.hidden=false});
 function tryBench(harness,complete){
  if(abort||!active)return;
  if(saved.code.length>80000){toast('当前练习最多支持 8 万字符，请精简代码');return}
  const code=saved.code;
  busy(true);status.classList.remove('allpassed');
  abort=runPython(code+'\n\n'+harness,p.filename,x=>{status.textContent='自测 · '+x},result=>{
   if(!active)return;
   abort=null;busy(false);complete(result,saved.code!==code);saveIndicator();refreshStatus();
   if(tab!=='bench')toast('自测结束，请在「自测」查看结果');
  });
 }
 function busy(b){bench.busy(b);run.disabled=b;stop.hidden=!b;$('#resetCode').disabled=b}
 function execute(){
  if(abort||!active)return;
  if(saved.code.length>80000){toast('当前练习最多支持 8 万字符，请精简代码');return}
  snapshot=saved.code;
  busy(true);show('tests');status.classList.remove('allpassed');
  abort=runPython(snapshot+'\n\n'+part.harness,p.filename,x=>{status.textContent=x},result=>{
   if(!active)return;abort=null;busy(false);
   saved.run={code:snapshot,output:result.output||'',error:result.error||''};
   if(!saved.run.error&&parseOutput(id,saved.run.output).includes(null)){
    saved.run.error='未读到完整的测试结论。请减少调试输出，确认代码能执行到最后，再运行测试。';
   }
   syncDoc();persist();refresh();saveIndicator();show(saved.run.error?'log':'tests');
   if(snapshot!==saved.code)status.textContent='运行期间代码有变动，请重新测试';
   if(!memoryOnly&&studioRecord(id)?.all){toast('全部用例通过，测试结果已保存')}
  });
 }
 run.onclick=execute;
 stop.onclick=()=>{abort?.();abort=null;busy(false);refresh();status.textContent='已停止 · 保留上次结果'};
 $('#resetCode').onclick=()=>{
  if(previous!==undefined){replace(previous);previous=undefined;$('#resetCode').title='恢复起步代码';$('#resetCode').setAttribute('aria-label','恢复起步代码');$('#resetCode').innerHTML=icon('reset');return}
  if(saved.code===part.starter){toast('当前已经是起步代码');return}
  dialog('恢复起步代码？',`<p>当前编辑区会恢复为起步版本。本页可撤销一次，也可以先下载保存。</p><div class="actions">${action('close','取消',null)}<button class="btn primary" id="confirmReset">恢复起步代码</button></div>`);
  $('#confirmReset').onclick=()=>{previous=saved.code;replace(part.starter);$('#resetCode').textContent='撤销恢复';$('#resetCode').title='撤销恢复';$('#resetCode').setAttribute('aria-label','撤销恢复');modal.close()};
 };
 let nextLine=0;
 $('#jumpTodo').onclick=()=>{const lines=saved.code.split('\n');let i=lines.findIndex((v,j)=>j>=nextLine&&v.includes('TODO'));if(i<0)i=lines.findIndex(v=>v.includes('TODO'));if(i<0)return toast('未找到 TODO 标记');nextLine=i+1;locate(i+1)};
 $('#tests').onclick=e=>{const b=e.target.closest('button[data-fn]');if(b)jumpFunction(b.dataset.fn)};
 $('#studioDownload').onclick=()=>download(p.filename,saved.code+'\n\n'+part.harness);
 $$('[data-console]').forEach(b=>b.onclick=()=>show(b.dataset.console));
 const initial=studioNeedsRetest(id)||studioRecord(id)?(saved.run.error?'log':'tests'):'guide';
 refresh();show(location.hash.endsWith('/bench')?'bench':initial);saveIndicator();
 cleanup=()=>{active=false;abort?.();editor?.destroy()};
}

