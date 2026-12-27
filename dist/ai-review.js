
'use strict';
window.AIReview=(()=>{
 // The first six indexes are stable. Older notes store the index of a counterexample.
 const basic=6,suite='2026-b';
 const scenario=[
 {name:'PWM 的高电平时间',fn:'on_time',spec:'频率 f 是 10 到 1000 Hz 的整数，占空比 duty 是 0 到 100 的整数。返回每周期高电平的整微秒数，恰好半微秒时向上舍入。只在最后一步取整，返回 int。',unit:'μs',header:'def on_time(f, duty):',examples:[[500,35],[50,100],[200,0],[800,5],[800,7],[600,50],[10,100],[1000,1],[51,19],[999,50],[320,10],[320,6]],expected:([f,d])=>Math.floor((20000*d+f)/(2*f)),
 code:`def on_time(f, duty):
    period = 1000000 / f
    return round(period * duty / 100)`,
 fixed:`def on_time(f, duty):
    return (20000 * duty + f) // (2 * f)`,
 hint:'在 800 Hz、5% 时手算脉宽，检查 Python round 恰好遇到 .5 时选择哪一边。可以先把分子放大两倍再做整数除法。',source:'https://docs.python.org/zh-cn/3/library/functions.html#round',sourceName:'Python · round 的取整规则',why:'有的半值恰好会被舍到偶数。加入两个整数部分奇偶性不同的半值，才能区分两种取整规则。再检查 51 Hz、19% 的 3725.490… μs。如果固定加 0.01 再取整，略小于半值的输入也会被进位。'},
 {name:'CAN 转速解码',fn:'decode',spec:'输入是原始 CAN 数据区的整数列表，每个字节在 0–255。长度恰为 3 时，按无符号小端序合并前两字节，乘 0.25 得到转速。其余长度返回 None。',unit:'rpm',header:'def decode(data):',examples:[[[0,0,40]],[[1,1,90]],[[4,2,67]],[[1,0,0]],[[144,1]],[[1,2,3,4]],[[0,128,42]],[[255,127,42]],[[255,255,0]],[[4,2,255]],[[]],[[9]]],expected:([x])=>x.length===3?(x[0]+256*x[1])/4:null,
 code:`def decode(data):
    if len(data) < 3:
        return None
    return ((data[0] << 8) | data[1]) * 0.25`,
 fixed:`def decode(data):
    if len(data) != 3:
        return None
    return (data[0] | (data[1] << 8)) * 0.25`,
 hint:'用两个不相等的字节判断哪个需要左移，再分别传入过短和过长的列表。把第二字节从 127 改成 128，转速会出现负值吗？',source:'https://docs.python.org/zh-cn/3/library/stdtypes.html#int.from_bytes',sourceName:'Python · 字节序',why:'两个相等的字节会掩盖字序问题。协议规定了精确长度时，少一个和多一个都要测试。再跨过 0x7FFF 到 0x8000 的分界，检查最高位是否被误当成符号位。最后只改变第三字节，观察结果是否保持。'}
 ];
 const fmt=v=>v===null?'None':JSON.stringify(v);
 const label=(s,row)=>s.fn+'('+row.map(fmt).join(', ')+')';
 function script(s,src){
  return src+`\n\n# 课程测试。仅用于本机练习。\nimport json as _json\n`+s.examples.map((x,i)=>`
try:
    _y = ${label(s,x)}
    _actual = repr(_y)[:120]
    _expected = ${fmt(s.expected(x))}
    _ok = (_y is None if _expected is None else
           type(_y) ${s.fn==='on_time'?'is int':'in (int, float)'} and _y == _expected)
    print("FORGE_${i}", _json.dumps([_ok, _actual]))
except Exception as _err:
    print("FORGE_${i}", _json.dumps([False, type(_err).__name__ + ": " + str(_err)[:110]]))`).join('\n')+'\n'
 }
 function parse(s,out){
  const lines=out.split(/\r?\n/);
  return s.examples.map((x,i)=>{
   const prefix='FORGE_'+i+' ',match=lines.filter(l=>l.startsWith(prefix));
   if(match.length!==1)return null;
   try{
    const [ok,v]=JSON.parse(match[0].slice(prefix.length));
    return typeof ok==='boolean'&&typeof v==='string'?{ok,v:v.slice(0,160)}:null;
   }catch{return null}
  })
 }
 const text=(s,n)=>typeof s==='string'?s.slice(0,n):'';
 const passed=r=>!!r.run&&!r.run.error&&r.run.rows.every(row=>row?.ok);
 const ready=(s,r)=>r.fail>=0&&passed(r)&&r.note.trim().length>=8&&r.code!==r.before&&r.code!==s.code&&r.code.includes('def '+s.fn+'(');
 function cleanRun(run,code,s){
  // Persist actual Python reprs, including None and 0.0. Never reconstruct rows from the answer key.
  if(!run||run.suite!==suite||run.code!==code||!Array.isArray(run.rows)||run.rows.length!==s.examples.length)return null;
  const rows=run.rows.map((row,i)=>{
   if(typeof row?.ok!=='boolean'||typeof row.v!=='string')return null;
   const v=text(row.v,160),expected=s.expected(s.examples[i]);
   const consistent=expected===null?v==='None':s.fn==='on_time'?v===String(expected):
     /^-?\d+(\.\d+)?(e[+-]?\d+)?$/i.test(v)&&Number(v)===expected;
   return {ok:row.ok&&consistent,v}
  });
  return {suite,code,rows,error:typeof run.error==='string'?run.error.slice(-2400):''};
 }
 function clean(raw){
  if(!raw||typeof raw!=='object'||Array.isArray(raw))return null;
  const idx=raw.idx===1?1:0;
  const list=scenario.map((s,i)=>{
   const r=raw.list?.[i],code=typeof r?.code==='string'?r.code.slice(0,8000):s.code;
   const run=cleanRun(r?.run,code,s);
   const fail=Number.isInteger(r?.fail)&&r.fail>=0&&r.fail<s.examples.length&&text(r.actual,160)?r.fail:-1;
   const item={code,note:text(r?.note,450),fail,actual:fail<0?'':text(r.actual,160),
    before:fail<0?'':text(r.before,8000),run};
   item.legacy=!run&&(r?.legacy===true||(!r?.run&&r?.signed===true&&fail>=0));
   item.signed=r?.signed===true&&ready(s,item);
   return item;
  });
  const done=list.every(r=>r.signed),count=scenario.reduce((n,s)=>n+s.examples.length,0);
  const summary=done?`完成 PWM 与 CAN 的 AI 代码审查，修订后通过 ${count} 组测试。`+
   list.map((r,i)=>scenario[i].fn+' 的反例 '+label(scenario[i],scenario[i].examples[r.fail])+'。').join(''):'';
  return {idx,list,done,summary};
 }
 function describe(s,r){
  const total=s.examples.length,n=r.run?.rows.filter(x=>x?.ok).length;
  return r.legacy?'旧版确认记录已保留，请重跑新增的边界测试。':!r.run?'当前代码待测试。':
   r.run.error?'运行中断，请检查错误。':`${n} / ${total} 通过。`+(r.signed?'已确认修订。':
   passed(r)?'对照接口说明，再写下修订依据。':'对比预期与实际值，找出遗漏的条件。');
 }
 function counterexample(s,r){
  if(r.fail<0)return '';
  const x=s.examples[r.fail];
  return `${label(s,x)} 得到 ${r.actual}，预期 ${fmt(s.expected(x))}。`
 }
 function markdown(d){
  const indent=value=>value.replace(/\r\n?/g,'\n').split('\n').map(l=>'    '+l).join('\n');
  const out=['# AI 代码审查','','在 Python 3 中分别运行改前与当前函数，用下表的输入复测。测试仅覆盖所列情形。'];
  scenario.forEach((s,i)=>{
   const r=d.list[i];
   out.push('','## '+s.name,'',s.spec,'','### 改前代码与反例','',
    r.before?indent(r.before):r.fail<0?'还未保留失败样本。':'旧版仅保留反例，改前代码未保存。');
   if(r.fail>=0)out.push('',indent(counterexample(s,r)));
   out.push('','### 当前代码与复测','',r.signed?'已确认修订':'待确认','',describe(s,r),'',indent(r.code||'（空白）'),'',
    '单位为 '+s.unit+'。前 '+basic+' 项为基础输入，其余为扩展边界。','');
   s.examples.forEach((x,n)=>{
    const row=r.run?.rows[n];
    out.push(indent(`${label(s,x)}  预期 ${fmt(s.expected(x))}  ${row?'实际 '+row.v+'  '+(row.ok?'通过':'未通过'):'待测试'}`));
   });
   out.push('','### 人工审查意见','',indent(r.note.trim()||'待填写'));
  });
  return out.join('\n');
 }
 function mount(root,prev,save){
  let d=clean(prev)||clean({}),job=null,old=null,active=true;
  const q=sel=>root.querySelector(sel);
  function commit(){d=clean(d);save(clean(d))}
  function promptFor(s){return `请扮演嵌入式软件结对开发者。严格按下方教学接口实现一个纯 Python 3 函数。\n${s.header}\n${s.spec}\n只输出一个函数定义，保留四空格缩进。不要访问系统、文件、网络或硬件。不要写测试，我会独立验收。`}
  function draw(){
   const s=scenario[d.idx],r=d.list[d.idx];old=null;
   const grid=(start,end)=>`<div class="audit-data"><div><b>输入</b><b>预期</b><b>实际</b></div>${s.examples.slice(start,end).map((x,i)=>`<div><code>${label(s,x)}</code><code>${fmt(s.expected(x))}</code><code id="result${start+i}">—</code></div>`).join('')}</div>`;
   root.innerHTML=`<div class="presets audit-steps">${scenario.map((v,i)=>`<button data-step="${i}" aria-pressed="${d.idx===i}">${d.list[i].signed?'✓ ':''}${v.name}</button>`).join('')}</div>
   <div class="audit-layout"><section class="panel"><div class="section-row"><h3>审查候选代码</h3><button class="link" data-op="prompt">${icon('spark',16)}准备提问</button></div>
   <p>${s.spec} 计量单位为 ${s.unit}。</p>
   <label>Python 3 · 模拟 AI 建议，也可粘贴自己的候选函数<textarea aria-label="候选函数" id="auditCode" spellcheck="false" maxlength="8000" rows="6" autocapitalize="off"></textarea></label>
   <div class="actions"><button class="btn primary sm" data-op="run">运行 ${s.examples.length} 组测试</button><button class="link" data-op="reset">恢复示例</button><button class="link" data-op="undo" hidden>撤销</button></div>
   <p class="smallprint">先检查代码，再点击运行。候选代码、首个反例和复测结果保留在本机。请勿粘贴密钥或机密代码。</p>
   <details><summary>思路提示</summary><p>${s.hint}</p><a href="${s.source}" target="_blank" rel="noreferrer">${s.sourceName}</a></details>
   <details><summary>对照参考实现</summary><p>${s.why}</p>${codeBlock(s.fixed)}<button class="link" data-op="reference">载入参考实现</button></details></section>
   <section class="panel"><h3>先找反例，再验证修订</h3><p id="auditStatus" role="status"></p>
   ${grid(0,basic)}
   <details id="auditExtra"><summary>扩展边界 · ${s.fn==='on_time'?'频率端点与半值两侧':'最高位、长度与第三字节'} <span id="auditExtraMark"></span></summary>${grid(basic)}</details>
   <pre id="auditError" hidden></pre><div id="auditFail"></div>
   <details id="auditOriginal" hidden><summary>查看保留反例时的代码</summary><pre></pre></details>
   <label>审查意见 · 记下错误原因和修订依据<textarea id="auditNote" maxlength="450" rows="3" placeholder="哪个输入推翻了原实现？修改依据是什么？还有哪些情况没测到？"></textarea></label>
   <small id="auditReady"></small>
   <div class="actions"><button class="btn primary sm" data-op="confirm">确认本项修订</button><button class="link" data-op="download">下载审查记录</button></div>
   <small>下载内容包括两题的改前代码、当前草稿、测试输出与意见。分享前请脱敏。</small></section></div>`;
   q('#auditCode').value=r.code;
   q('#auditNote').value=r.note;
   showRun();refresh();
  }
  function showRun(){
   const r=d.list[d.idx],s=scenario[d.idx],rows=r.run?.rows;
   q('#auditStatus').textContent=!r.run&&!r.legacy&&r.fail<0?'先运行示例，找出一组能推翻候选实现的输入。':describe(s,r);
   q('#auditError').hidden=!r.run?.error;
   q('#auditError').textContent=r.run?.error||'';
   s.examples.forEach((_,i)=>{
    const el=q('#result'+i),row=rows?.[i];
    el.textContent=row?(row.ok?'':'未通过 · ')+row.v:rows?'未运行':'—';
    el.className=row?(row.ok?'oktext':'warntext'):'';
    el.setAttribute?.('aria-label',row?(row.ok?'通过，实际 ':'未通过，实际 ')+row.v:'未运行');
   });
   const extra=rows?.slice(basic);
   q('#auditExtraMark').textContent=extra?`${extra.filter(x=>x?.ok).length} / ${extra.length}`:'';
   if(extra?.some(x=>x&&!x.ok))q('#auditExtra').open=true;
   const retest=rows?.[r.fail];
   const comparison=retest&&r.code!==r.before?` 当前返回 ${retest.v}，${retest.ok?'本项已通过':'仍需检查'}。`:'';
   q('#auditFail').textContent=r.fail<0?'':'改前反例　'+counterexample(s,r)+(r.before?'':'旧版未保存改前代码。')+comparison;
   q('#auditOriginal').hidden=!r.before;
   q('#auditOriginal pre').textContent=r.before;
  }
  function refresh(){
   const r=d.list[d.idx];
   q('[data-op=confirm]').disabled=!!job||!ready(scenario[d.idx],r)||r.signed;
   q('#auditReady').textContent=r.signed?d.done?'两项均已确认。':'本项已确认。切换上方标签继续审查。':
    r.fail<0&&passed(r)?'当前候选已全过。可先恢复示例并运行以收集反例，再点撤销带回当前候选复测。':
    r.fail<0?'请先运行有缺陷的候选代码，保留一组反例。':
    !passed(r)?'修订后的代码需要通过全部基础与扩展测试。':
    r.code===r.before?'请检查同一份代码为何前后结果不同。':
    r.note.trim().length<8?'至少写下 8 个字，解释反例与修改依据。':'检查记录后确认修订。通过所列测试仍可能存在未覆盖的输入。';
   q('[data-step="'+d.idx+'"]').textContent=(r.signed?'✓ ':'')+scenario[d.idx].name;
  }
  function stop(){
   const task=job;job=null;task?.cancel?.();
   q('[data-op=run]').textContent=`运行 ${scenario[d.idx].examples.length} 组测试`;
  }
  function change(){
   stop();old=null;q('[data-op=undo]').hidden=true;
   const r=d.list[d.idx];
   r.code=q('#auditCode').value;r.run=null;r.signed=false;r.legacy=false;
   commit();showRun();refresh();
  }
  function execute(){
   if(job){stop();showRun();refresh();q('#auditStatus').textContent='已停止。保留上一次完成的测试。';return}
   const s=scenario[d.idx];let r=d.list[d.idx];
   const v=r.code.trim();
   if(!v)return toast('请先填写候选函数');
   const block=v.match(/^\x60{3}(?:python|py)?\s*\n([\s\S]*?)\n\x60{3}$/i);
   if(block){q('#auditCode').value=block[1];change();r=d.list[d.idx]}
   if(!r.code.includes('def '+s.fn+'('))return toast('请使用指定的函数名 '+s.fn);
   q('#auditError').hidden=true;q('[data-op=run]').textContent='停止';
   const current=job={};refresh();
   current.cancel=runPython(script(s,r.code),s.fn+'.py',msg=>{
    if(active&&job===current)q('#auditStatus').textContent=msg;
   },({output='',error=''})=>{
    if(!active||job!==current)return;
    stop();
    const rows=parse(s,output),curr=d.list[d.idx];
    curr.run={suite,code:r.code,rows,error};
    if(!passed(curr))curr.signed=false;
    const fail=rows.findIndex(x=>x&&!x.ok);
    if(fail>=0&&curr.fail<0){
     curr.fail=fail;curr.actual=rows[fail].v;curr.before=r.code;
    }
    commit();showRun();refresh();
   })
  }
  root.oninput=e=>{
   if(e.target.id==='auditCode')change();
   if(e.target.id==='auditNote'){
    const r=d.list[d.idx];r.note=e.target.value;r.signed=false;
    commit();refresh();if(!job)q('#auditStatus').textContent=describe(scenario[d.idx],d.list[d.idx]);
   }
  };
  root.onclick=e=>{
   const b=e.target.closest('button');if(!b)return;
   const {step,op}=b.dataset,s=scenario[d.idx],r=d.list[d.idx];
   if(step!==undefined){stop();d.idx=+step;commit();draw();return}
   if(op==='prompt')return modelBrief(promptFor(s));
   if(op==='run')return execute();
   if(op==='confirm'&&ready(s,r)&&!job){
    r.signed=true;commit();showRun();refresh();toast('审查意见已确认');
   }
   if(['reset','undo','reference'].includes(op)){
    const v=q('#auditCode').value;
    q('#auditCode').value=op==='reset'?s.code:op==='undo'?old:s.fixed;change();old=v;q('[data-op=undo]').hidden=false;
   }
   if(op==='download')download('AI代码审查.md',markdown(d),'text/markdown')
  };
  draw();return ()=>{active=false;const task=job;job=null;task?.cancel?.();root.onclick=root.oninput=null}
 }
 return {clean,mount,script,parse,scenario,describe,counterexample}
})();
