
'use strict';
window.AIReview=(()=>{
 const scenario=[
 {name:'PWM 的高电平时间',fn:'on_time',spec:'频率 f 是 10 到 1000 Hz 的整数，占空比 duty 是 0 到 100 的整数。返回每周期高电平的整微秒数，恰好半微秒时向上舍入。',unit:'μs',header:'def on_time(f, duty):',examples:[[500,35],[50,100],[200,0],[800,5],[800,7],[600,50]],expected:([f,d])=>Math.floor((20000*d+f)/(2*f)),
 code:`def on_time(f, duty):
    period = 1000000 / f
    return round(period * duty / 100)`,
 fixed:`def on_time(f, duty):
    return (20000 * duty + f) // (2 * f)`,
 hint:'在 800 Hz、5% 时手算脉宽，检查 Python round 恰好遇到 .5 时选择哪一边。可以先把分子放大两倍再做整数除法。',source:'https://docs.python.org/zh-cn/3/library/functions.html#round',sourceName:'Python · round 的取整规则',why:'有的半值恰好会被舍到偶数。加入两个整数部分奇偶性不同的半值，才能区分两种取整规则。'},
 {name:'CAN 转速解码',fn:'decode',spec:'输入是原始 CAN 数据区的整数列表，每个字节在 0–255。长度恰为 3 时，按无符号小端序合并前两字节，乘 0.25 得到转速。其余长度返回 None。',unit:'rpm',header:'def decode(data):',examples:[[[0,0,40]],[[1,1,90]],[[4,2,67]],[[1,0,0]],[[144,1]],[[1,2,3,4]]],expected:([x])=>x.length===3?(x[0]+256*x[1])/4:null,
 code:`def decode(data):
    if len(data) < 3:
        return None
    return ((data[0] << 8) | data[1]) * 0.25`,
 fixed:`def decode(data):
    if len(data) != 3:
        return None
    return (data[0] | (data[1] << 8)) * 0.25`,
 hint:'用两个不相等的字节判断哪个需要左移，再分别传入过短和过长的列表。',source:'https://docs.python.org/zh-cn/3/library/stdtypes.html#int.from_bytes',sourceName:'Python · 字节序',why:'两个相等的字节会掩盖字序问题。协议规定了精确长度时，少一个和多一个都要测试。'}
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
   const match=lines.filter(l=>l.startsWith('FORGE_'+i+' '));
   if(match.length!==1)return null;
   try{let [ok,v]=JSON.parse(match[0].slice(8));return typeof ok==='boolean'&&typeof v==='string'?{ok,v:v.slice(0,160)}:null}catch{return null}
  })
 }
 function clean(raw){
  if(!raw||typeof raw!=='object')return null;
  const idx=raw.idx===1?1:0;
  const list=scenario.map((s,i)=>{
   const r=raw.list?.[i],code=typeof r?.code==='string'?r.code.slice(0,8000):s.code;
   const note=typeof r?.note==='string'?r.note.slice(0,450):'';
   const fail=Number.isInteger(r?.fail)&&r.fail>=0&&r.fail<s.examples.length?r.fail:-1;
   const actual=typeof r?.actual==='string'?r.actual.slice(0,160):'';
   const signed=fail>=0&&r?.signed===true&&note.trim().length>=8&&code!==s.code;
   return {code,note,fail,actual,signed}
  });
  const done=list.every(r=>r.signed),summary=done?'完成 PWM 与 CAN 的 AI 代码审查，修订后通过 12 组测试。'+list.map((r,i)=>scenario[i].fn+' 的反例 '+label(scenario[i],scenario[i].examples[r.fail])+'。').join(''):'';
  return {idx,list,done,summary};
 }
 function mount(root,prev,save){
  let d=clean(prev||{}),cancel=null,valid=false,old=null,active=true;
  const q=s=>root.querySelector(s);
  function commit(){d=clean(d);save(d)}
  function promptFor(s){return `请扮演嵌入式软件结对开发者。严格按下方教学接口实现一个纯 Python 3 函数。\n${s.header}\n${s.spec}\n只输出一个函数定义，保留四空格缩进。不要访问系统、文件、网络或硬件。不要写测试，我会独立验收。`}
  function draw(){
   const s=scenario[d.idx],r=d.list[d.idx];valid=r.signed;old=null;
   root.innerHTML=`<div class="presets audit-steps">${scenario.map((v,i)=>`<button data-step="${i}" aria-pressed="${d.idx===i}">${d.list[i].signed?'✓ ':''}${v.name}</button>`).join('')}</div>
   <div class="audit-layout"><section class="panel"><div class="section-row"><h3>审查候选代码</h3><button class="link" data-op="prompt">${icon('spark',16)}准备提问</button></div>
   <p>${s.spec} 计量单位为 ${s.unit}。</p>
   <label>Python 3 · 模拟 AI 建议，也可粘贴自己的候选函数<textarea aria-label="候选函数" id="auditCode" spellcheck="false" maxlength="8000" rows="6" autocapitalize="off">${escapeText(r.code)}</textarea></label>
   <div class="actions"><button class="btn primary sm" data-op="run">运行 6 组测试</button><button class="link" data-op="reset">恢复示例</button><button class="link" data-op="undo" hidden>撤销</button></div>
   <p class="smallprint">先检查代码。只在点击运行后执行，限本站浏览器练习。请勿粘贴密钥或机密代码。</p>
   <details><summary>思路提示</summary><p>${s.hint}</p><a href="${s.source}" target="_blank" rel="noreferrer" class="link">${s.sourceName}</a></details>
   <details><summary>对照参考实现</summary><p>${s.why}</p>${codeBlock(s.fixed)}<button class="link" data-op="reference">载入参考实现</button></details></section>
   <section class="panel"><h3>先找反例，再验证修订</h3><p id="auditStatus" role="status">${r.signed?'已确认修订 · 6 / 6':r.fail>=0?'已找到反例。修改后重新运行。':'先运行示例，找出至少一个会让模型建议失效的输入。'}</p>
   <div class="audit-data"><div><b>输入</b><b>预期</b><b>实际</b></div>${s.examples.map((x,i)=>`<div><code>${label(s,x)}</code><code>${fmt(s.expected(x))}</code><code id="result${i}">${r.signed?fmt(s.expected(x)):'—'}</code></div>`).join('')}</div>
   <pre id="auditError" hidden></pre><div id="auditFail"></div>
   <label>审查意见 · 记下错误原因和修订依据<textarea id="auditNote" maxlength="450" rows="3" placeholder="原实现漏掉了哪种输入？我依据什么修改？">${escapeText(r.note)}</textarea></label>
   <div class="actions"><button class="btn secondary sm" data-op="confirm">确认本项修订</button><button class="link" data-op="download">下载审查记录</button></div><small id="auditReady"></small></section></div>`;
   refresh()
  }
  function refresh(){
   const r=d.list[d.idx],s=scenario[d.idx],pass=r.fail>=0&&valid&&r.note.trim().length>=8;
   q('#auditFail').textContent=r.fail>=0?`已存反例　${label(s,s.examples[r.fail])} 得到 ${r.actual}，预期 ${fmt(s.expected(s.examples[r.fail]))}。`:'';
   q('[data-op=confirm]').disabled=!pass||r.signed;
   q('#auditReady').textContent=r.signed?d.done?'两项均已确认，记录已保存。':'本项已确认。切换上方标签继续审查。':r.fail<0?'先运行有缺陷的示例，保留一组反例。':!valid?'修订后的代码需要通过 6 组测试。':!pass?'请写下至少 8 个字的审查意见。':'请核对记录后确认修订。';
   q('[data-step="'+d.idx+'"]').textContent=(r.signed?'✓ ':'')+s.name;
  }
  function stop(){cancel?.();cancel=null;q('[data-op=run]').textContent='运行 6 组测试'}
  function change(){
   stop();valid=false;old=null;q('[data-op=undo]').hidden=true;
   let r=d.list[d.idx];r.code=q('#auditCode').value;r.signed=false;commit();
   for(let i=0;i<6;i++)q('#result'+i).textContent='—';
   q('#auditError').hidden=true;q('#auditStatus').textContent='代码已修改，请重新运行';refresh()
  }
  function execute(){
   if(cancel){stop();q('#auditStatus').textContent='已停止';return}
   let s=scenario[d.idx],r=d.list[d.idx],v=r.code.trim();
   if(!v)return toast('请先填写候选函数');
   const block=v.match(/^```(?:python|py)?\s*\n([\s\S]*?)\n```$/i);
   if(block){q('#auditCode').value=block[1];change();r=d.list[d.idx]}
   if(!r.code.includes('def '+s.fn+'('))return toast('请使用指定的函数名 '+s.fn);
   const status=q('#auditStatus');q('#auditError').hidden=true;q('[data-op=run]').textContent='停止';
   cancel=runPython(script(s,r.code),s.fn+'.py',msg=>status.textContent=msg,({output='',error=''})=>{
    if(!active)return;
    stop();
    const rows=parse(s,output),n=rows.filter(x=>x?.ok).length;
    valid=n===6&&!error;
    const curr=d.list[d.idx];
    if(!valid)curr.signed=false;
    const fail=rows.findIndex(x=>x&&!x.ok);
    if(fail>=0&&curr.fail===-1){curr.fail=fail;curr.actual=rows[fail].v}
    for(const [i,x] of rows.entries()){const e=q('#result'+i);e.textContent=x?.v??'未运行';e.className=x?.ok?'oktext':'warntext'}
    status.textContent=valid?'6 / 6 通过。检查接口说明，补充审查意见。':error?'运行中断，请检查下方错误。':`${n} / 6 通过。对比输入和预期，找出遗漏的条件。`;
    if(error){q('#auditError').hidden=false;q('#auditError').textContent=error}
    commit();refresh()
   })
  }
  root.oninput=e=>{
   if(e.target.id==='auditCode')change();
   if(e.target.id==='auditNote'){let r=d.list[d.idx];r.note=e.target.value;r.signed=false;commit();refresh()}
  };
  root.onclick=e=>{
   const b=e.target.closest('button');if(!b)return;
   const {step,op}=b.dataset,s=scenario[d.idx];
   if(step!==undefined){stop();d.idx=+step;commit();draw();return}
   if(op==='prompt')return modelBrief(promptFor(s));
   if(op==='run')return execute();
   if(op==='confirm'){d.list[d.idx].signed=true;commit();refresh();toast('已保存审查意见')}
   if(['reset','undo','reference'].includes(op)){
    const v=q('#auditCode').value;
    q('#auditCode').value=op==='reset'?s.code:op==='undo'?old:s.fixed;change();old=v;q('[data-op=undo]').hidden=false;
   }
   if(op==='download')download('AI代码审查.md','# AI 代码审查\n\n'+scenario.map((t,i)=>{
    const r=d.list[i];
    return `## ${t.name}\n\n${t.spec}\n\n${r.signed?'6/6 已确认':'待确认'}\n\n${r.fail<0?'未记录反例':label(t,t.examples[r.fail])+' 实际 '+r.actual+'，预期 '+fmt(t.expected(t.examples[r.fail]))}\n\n${r.note}\n\n`+r.code.split('\n').map(l=>'    '+l).join('\n')
   }).join('\n\n'),'text/markdown')
  };
  draw();return ()=>{active=false;cancel?.();root.onclick=root.oninput=null}
 }
 return {clean,mount,script,parse,scenario}
})();

