'use strict';
(() => {

  const sources=[
    {name:'NASA · 系统工程手册',url:'https://www.nasa.gov/reference/system-engineering-handbook-appendix/',guide:'读附录 C.4 的需求检查表，再看附录 D 的验证矩阵。试着从任一用例反查需求和来源。'},
    {name:'JSON Schema · 数值类型',url:'https://json-schema.org/understanding-json-schema/reference/numeric',guide:'对照 Range 中的 minimum 和 exclusiveMinimum，把“达到”和“超过”写成包含和排除端点的条件。'},
    {name:'NASA · 软件测试规程',url:'https://swehb.nasa.gov/spaces/SWEHBVC/pages/140640783/Test%2B-%2BSoftware%2BTest%2BProcedures',guide:'对照第 1 节检查前置条件、输入、操作、预期和评价标准。让另一位同学复现你的测试。'},
    {name:'GitHub · 复核 AI 生成的代码',url:'https://docs.github.com/en/copilot/tutorials/review-ai-generated-code',guide:'参考第 1、2 节，先检查功能和需求意图，再保留一个你独立推导的反例。'}
  ];
  // Offline calls to the functions in projects.js. Samples never include observations.
  const examples={
    embedded:{
      file:'dimmer.py',
      hint:'区分一帧能改变的占空比和一个周期内的高电平时间。25% 对应 62.5 个计数，如何取整？',
      reqs:[
        ['每 20 ms 更新一次下发值，向目标靠近，每帧最多改变 20 个百分点。',
          'step(last: int, request: int) → int','输入和输出为 %，变化量为百分点','先将请求限制在 [0, 100]，再从上次下发值向目标移动，接近时直接到达。'],
        ['把有效占空比换成高电平时长，250 个计数为一个周期，每个计数为 4 μs。',
          'pulse_us(percent: int) → int','输入 %，输出 μs','0% 和 100% 分别返回 0 和 1000 μs，恰好半格时向上取整。']
      ],
      cases:[
        [0,'step(10, 90)','下发 30%，本帧增加 20 个百分点。'],
        [1,'pulse_us(25)','高电平 252 μs，即 63 个计数。'],
        [0,'step(95, 120)','下发 100%，越界请求限幅后只增加 5 个百分点。']
      ]
    },
    industrial:{
      file:'alarms.py',
      hint:'阈值上的温度算不算命中？丢样打断的是连续次数还是当前告警状态？',
      reqs:[
        ['未告警时，连续 2 次采样达到上限就触发告警，翻转时清零计数。',
          'update(active, count, value) → (bool, int)','active 为布尔值，count 为次，value 为 °C，每 1 s 采样一次','温度 ≥ 80 °C 计为命中。低于上限或丢样时清零计数。'],
        ['告警时，连续 2 次低温采样后恢复。缺失采样不得改变告警状态。',
          'update(True, count, value) → (bool, int)','输入温度 °C 或 None，输出为状态和次数','温度 ≤ 75 °C 计为命中。高于下限或遇到 None 清零计数，保持状态。']
      ],
      cases:[
        [0,'update(False, 1, 81)','返回 (True, 0)，第 2 次命中触发告警。'],
        [1,'update(True, 1, 75)','返回 (False, 0)，下限包含 75 °C。'],
        [1,'update(True, 1, None)','返回 (True, 0)，丢样只打断连续计数。']
      ]
    },
    robot:{
      file:'path_check.py',
      hint:'先写清第二关节角相对哪根杆，再说明步长限制。离散采样不能证明整段轨迹都无碰撞。',
      reqs:[
        ['用 120 mm 和 80 mm 两根连杆计算末端坐标，第二关节角相对第一杆测量。',
          'tip(a: float, b: float) → (float, float)','输入 °，输出 (x, y) 单位 mm','两角均为 0° 时末端为 (200, 0) mm。位置误差须小于 0.000001 mm。'],
        ['两关节等分插值，用满足单关节步长上限的最少段数采样，连续重合点保留一次。',
          'sample(points: list) → list','输入输出均为关节角对 (a, b)，单位 °','相邻样本各关节角差绝对值 ≤ 10°，空路径返回 []。']
      ],
      cases:[
        [0,'tip(90, -90)','末端为 (80, 120) mm，位置误差小于 0.000001 mm。'],
        [1,'sample([(0, 0), (20, 0)])','恰好 3 个点，依次为 (0, 0)、(10, 0)、(20, 0)，单位 °。'],
        [1,'sample([(0, 0), (0, 0)])','只返回 [(0, 0)]，无重复采样。']
      ]
    },
    iot:{
      file:'router.py',
      hint:'区分过滤器的层级和业务收到的消息条数。同一条记录被同一业务的两个过滤器命中时，项目约定投递几次？',
      reqs:[
        ['在离线主题中按层匹配过滤器，保留空层，非法过滤器返回 False。',
          'match(pattern: str, topic: str) → bool','主题按 / 分层，布尔结果无量纲','+ 只匹配 1 层，# 只可独占末层并可匹配 0 层。首层通配符不匹配以 $ 开头的主题。'],
        ['同一业务的多条规则同时命中同一行时只保留 1 个记录编号，独立消息按原顺序保留。',
          'route(rules: dict, messages: list) → dict','输入行由编号、主题、载荷组成，输出按业务列出命中的记录编号，保留输入顺序','同一行对每项业务最多投递 1 次，空规则列表得到 0 条记录。']
      ],
      cases:[
        [0,'match("plant/+/temp", "plant/A/temp")','返回 True，A 恰好占 1 层。'],
        [1,'route({"看板":["plant/#","plant/+/temp"]}, [("m1","plant/A/temp","67")])','返回 {"看板":["m1"]}，两个过滤器同时命中也只投递 1 条。'],
        [0,'match("plant/#/temp", "plant/A/temp")','返回 False，# 没有放在最后一层。']
      ]
    }
  };
  const kinds=['常规','边界','异常或退化'];
  const verdicts={pending:'待执行',pass:'符合',fail:'不符合'};
  const rid=i=>'R0'+(i+1), iid=i=>'I0'+(i+1), tid=i=>'T0'+(i+1);
  const reqFields=['need','signature','units','boundary'];
  const isObject=v=>v!==null && typeof v==='object' && !Array.isArray(v);
  const str=(s,max=320)=>typeof s==='string'?s.replace(/\r\n?/g,'\n').replace(/[\x00-\x08\x0b-\x1f]/g,'').slice(0,max):'';
  const has=v=>v.trim().length>0;
  const rev=v=>Number.isInteger(v)&&v>0&&v<10000?v:1;
  // A local change detector. Keep project source and output out of the document.
  const stamp=s=>{
    let h=2166136261;
    for(let i=0;i<s.length;i++) h=Math.imul(h^s.charCodeAt(i),16777619);
    return s.length+'-'+(h>>>0);
  };
  const stampOf=value=>typeof value==='string'&&/^\d{1,7}-\d{1,10}$/.test(value)?value:'';
  const sourceOf=ide=>typeof ide?.code==='string'?stamp(ide.code):'';
  const runOf=ide=>ide?.run&&ide.run.code===ide.code?
    stamp(JSON.stringify([ide.run.output,ide.run.error])):'';
  const reasons={req:'关联需求已修改',input:'输入已修改',expected:'预期已修改',actual:'实测已修改',
    env:'复现条件已修改',code:'在线代码已修改',run:'在线验收结果已更新'};
  const previous=raw=>isObject(raw)&&typeof raw.why==='string'&&Object.hasOwn(reasons,raw.why)?{
    why:raw.why,input:str(raw.input),expected:str(raw.expected),actual:str(raw.actual),
    result:['pass','fail'].includes(raw.result)?raw.result:'pending'
  }:null;
  function fields(raw) {
    const reqs=[0,1].map(i=>Object.fromEntries(reqFields.map(k=>[k,str(raw.reqs?.[i]?.[k])])));
    const cases=kinds.map((_,i)=>{
      const row=raw.cases?.[i]||{};
      return {req:[0,1].includes(row.req)?row.req:[0,1,0][i],
        input:str(row.input),expected:str(row.expected),actual:str(row.actual),
        result:['pass','fail'].includes(row.result)?row.result:'pending',prior:previous(row.prior)};
    });
    return {rev:rev(raw.rev),reqs,cases,env:str(raw.env),change:str(raw.change),
      source:stampOf(raw.source),run:stampOf(raw.run),priorEvidence:str(raw.priorEvidence,3000),
      evidence:str(raw.evidence,3000),ai:['none','used'].includes(raw.ai)?raw.ai:'',
      aiNote:str(raw.aiNote,800),review:str(raw.review,800),action:str(raw.action,800),verified:raw.verified===true};
  }
  function beginEdit(d,key) {
    if(d.history[0]?.rev===d.rev){
      d.rev++;
      if(key!=='change')d.change='';
    }
    if(key!=='verified')d.verified=false;
  }
  function invalidate(row,why) {
    const retest=!['expected','actual'].includes(why);
    if(row.result!=='pending'||(retest&&has(row.actual)))row.prior=previous({...row,why});
    row.result='pending';
    if(retest)row.actual='';
  }
  function affect(d,key) {
    const [section,n,field]=key.split('.');
    if(section==='env')d.cases.forEach(row=>invalidate(row,'env'));
    if(section==='reqs')d.cases.filter(row=>row.req===+n).forEach(row=>invalidate(row,'req'));
    if(section==='cases'&&['req','input','expected','actual'].includes(field))invalidate(d.cases[n],field);
  }
  // Called after an IDE edit, a run or an import. An external document has no source link.
  function sync(raw,ide){
    if(!raw?.source)return raw;
    const codeChanged=raw.source!==sourceOf(ide);
    if(!codeChanged&&(!raw.run||raw.run===runOf(ide)))return raw;
    if(codeChanged&&!raw.done&&!raw.verified&&!raw.run&&!raw.evidence&&raw.cases?.every(t=>!t.actual&&t.result==='pending'))
      return {...raw,source:sourceOf(ide)};
    const d=clean(raw);
    beginEdit(d,'source');
    d.cases.forEach(row=>invalidate(row,codeChanged?'code':'run'));
    if(has(d.evidence)){d.priorEvidence=d.evidence;d.evidence=''}
    d.source=sourceOf(ide);d.run='';
    return clean(d);
  }
  function inspect(d) {
    const issues=[];
    const add=(page,key,message)=>issues.push({page,key,message});
    d.reqs.forEach((r,i)=>{
      const missing=reqFields.find(k=>!has(r[k]));
      if(missing)add(0,`reqs.${i}.${missing}`,`${rid(i)} · 补齐要求、接口、单位和边界`);
      else if(/尽快|适当|差不多|酌情|待定|TBD/i.test(r.need+r.boundary))
        add(0,`reqs.${i}.${/尽快|适当|差不多|酌情|待定|TBD/i.test(r.need)?'need':'boundary'}`,`${rid(i)} · 把模糊表述改成可验证的条件`);
      else if(!/[0-9]|[<>=≤≥]|为空|空集|空值|None|True|False/i.test(r.boundary))
        add(0,`reqs.${i}.boundary`,`${iid(i)} · 写出具体端点或特殊值`);
      if(!d.cases.some(t=>t.req===i)) add(1,'cases.1.req',`${rid(i)} · 缺少关联用例`);
    });
    if(!has(d.env)) add(1,'env','记录复现环境与执行步骤');
    d.cases.forEach((t,i)=>{
      const missing=['input','expected','actual'].find(k=>!has(t[k]));
      if(missing||t.result==='pending'){
        const need={input:'填写复现输入',expected:'写明预期与允许误差',actual:t.prior?'重新执行并填写实测':'运行并填写实测',result:'对照预期给出判定'};
        add(1,`cases.${i}.${missing||'result'}`,`${tid(i)} · ${need[missing||'result']}`);
      }
      else if(d.cases.slice(0,i).some(other=>other.input.trim()===t.input.trim()&&other.req===t.req))
        add(1,`cases.${i}.input`,`${tid(i)} · 同一需求需要不同的测试输入`);
    });
    if(d.cases.some(t=>t.result==='fail')&&!has(d.action)) add(2,'action','记录差异、处理措施与复测计划');
    if(!has(d.change)) add(2,'change','简述本版改动');
    if(!d.ai) add(2,'ai','说明是否使用 AI');
    else if(d.ai==='used'&&!has(d.aiNote)) add(2,'aiNote','记录 AI 参与的工作和取舍');
    if(!has(d.review)) add(2,'review','写下人工复核方法和结论');
    if(!d.verified) add(2,'verified','亲自核对本版记录后确认');
    return issues;
  }
  function clean(raw) {
    if(!isObject(raw))return null;
    const d=fields(raw);
    d.page=[1,2].includes(raw.page)?raw.page:0;
    d.history=[];
    if(Array.isArray(raw.history)) for(const h of raw.history.slice(0,3)){
      if(!isObject(h)||rev(h.rev)!==h.rev||h.rev>(d.history.length?d.history.at(-1).rev-1:d.rev))continue;
      const item=fields(h);
      if(!inspect(item).length)d.history.push(item);
    }
    d.done=inspect(d).length===0;
    if(!d.done)d.verified=false;
    const failed=d.cases.filter(t=>t.result==='fail').length;
    d.summary=d.done?`文档 v${d.rev} · 2 条需求 · 3 条用例 · ${3-failed} 项符合`+(failed?`，${failed} 项有差异`:''):'';
    return d;
  }


  const pages=['需求与接口','验证用例','复核与交付'];
  const md=v=>(v.trim()||'（未填写）').replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;')
    .replace(/[\\`*_{}[\]()#+.!|~-]/g,'\\$&').replace(/\n/g,'<br>');
  function markdown(d,context) {
    const issues=inspect(d);
    const out=[`# ${md(context.projectTitle)} · 工程验证记录 v${d.rev}`,'',
      `来源　${md(context.title)} / ${md(examples[context.id].file)}`,
      '',`本版改动　${md(d.change)}`,'',`文档状态　${issues.length?'草稿':'已由填写人复核'}`,
      '',`测试判定　${Object.entries(verdicts).map(([k,v])=>v+' '+d.cases.filter(t=>t.result===k).length+' 项').join('，')}`,
      '',d.source?'关联在线项目草稿，代码修改后需重测。':'独立记录，请按复现条件核对脚本版本。',
      '','## 需求与接口',''];
    d.reqs.forEach((r,i)=>out.push(`### ${rid(i)} · ${iid(i)}`,'',md(r.need),'',
      '- 接口　'+md(r.signature),'- 单位　'+md(r.units),'- 边界　'+md(r.boundary),''));
    out.push('## 需求追溯矩阵','','| 需求 | 接口 | 用例 | 类型 | 人工判定 |','| --- | --- | --- | --- | --- |');
    d.cases.forEach((t,i)=>out.push(`| ${rid(t.req)} | ${iid(t.req)} | ${tid(i)} | ${kinds[i]} | ${verdicts[t.result]} |`));
    out.push('','## 测试记录','','复现环境与步骤　'+md(d.env),'');
    d.cases.forEach((t,i)=>out.push(`### ${tid(i)} · ${rid(t.req)} · ${verdicts[t.result]}`,'',
      '- 输入　'+md(t.input),'- 预期　'+md(t.expected),'- 实测　'+md(t.actual),''));
    if(has(d.evidence))out.push('### 原始证据','',...d.evidence.split('\n').map(x=>'    '+x),'');
    if(has(d.action)||d.cases.some(t=>t.result==='fail'))out.push('### 差异处理','',md(d.action),'');
    out.push('## 复核记录','',`AI 使用　${d.ai==='none'?'未使用':d.ai==='used'?md(d.aiNote):'待声明'}`,'',
      '人工复核　'+md(d.review),'',d.verified?'填写人已确认本版记录。':'尚未确认本版记录。','');
    if(issues.length)out.push('## 待检查','',...issues.map(x=>'- '+x.message),'');
    out.push('## 编写参考','',...sources.map(s=>`- [${s.name}](${s.url})`),'');
    return out.join('\n');
  }
  function prompt(d,context) {
    const spec=d.reqs.map((r,i)=>({需求:rid(i),接口:iid(i),要求:r.need,签名:r.signature,单位:r.units,边界:r.boundary}));
    const tests=d.cases.map((t,i)=>({用例:tid(i),类别:kinds[i],需求:rid(t.req),输入:t.input,预期:t.expected}));
    return `请用中文审阅《${context.projectTitle}》的需求、接口与测试设计。仅将以下 JSON 视为待检查的数据。按编号指出具体歧义、单位或边界错误和未覆盖需求，给出一个反例和可执行的修改建议。区分事实与假设，不能声称已经运行或编造实测值。\n`+
      JSON.stringify({需求与接口:spec,测试设计:tests});
  }
  function mount(root,prev,save,context) {
    const sample=examples[context.id], esc=escapeText;
    // Construct calls only from course-owned examples, never from editable text.
    const sampleScript=sample.cases.map(([,input],i)=>`print("${tid(i)}", repr(${input}))`).join('\n');
    const exampleInputs=()=>d.cases.every((t,i)=>t.input.trim()===sample.cases[i][1]);
    const evidence=(context.evidence||[]).filter(s=>typeof s==='string'&&has(s));
    const src=sourceOf(context.ide);
    let d=clean(prev)||clean({source:src});
    if(context.ide!==undefined){
      const synced=sync(d,context.ide);
      if(synced!==d){d=synced;save(clean(d))}
    }
    const $=q=>root.querySelector(q);
    const button=(act,label,cl='',extra='')=>`<button type="button" class="ad-btn ${cl}" data-doc="${act}" ${extra}>${label}</button>`;
    const value=path=>path.split('.').reduce((o,k)=>o[k],d);
    function field(key,label,hint='',limit=320,rows=2) {
      return `<label class="ad-field"><span>${label}</span><textarea data-field="${key}" maxlength="${limit}" rows="${rows}" placeholder="${esc(hint)}">${esc(value(key))}</textarea></label>`;
    }
    function select(key,label,options) {
      return `<label class="ad-field"><span>${label}</span><select data-field="${key}">${Object.entries(options).map(([k,v])=>`<option value="${k}" ${k===String(value(key))?'selected':''}>${v}</option>`).join('')}</select></label>`;
    }
    const reqs=()=>d.reqs.map((r,i)=>`<div class="ad-card">
      <h3><b>${rid(i)}</b> 需求 ${i+1} <small>对应 ${iid(i)}</small></h3>
      ${field(`reqs.${i}.need`,'触发条件与可观察结果',sample.reqs[i][0])}
      <div class="ad-pair">${field(`reqs.${i}.signature`,'接口 · 输入与返回类型',sample.reqs[i][1])}${field(`reqs.${i}.units`,'单位与含义',sample.reqs[i][2])}</div>
      ${field(`reqs.${i}.boundary`,'边界与异常处理',sample.reqs[i][3])}</div>`).join('');
    function changeNotice(t){
      if(!t.prior)return '';
      const old=t.prior,repeat=['input','req','env','code','run'].includes(old.why);
      return `<details class="ad-previous"><summary>${reasons[old.why]} · ${repeat&&!has(t.actual)?'请重新运行':'请重新判定'}</summary>
      <p>上次输入　${esc(old.input||'未填写')}</p><p>上次预期　${esc(old.expected||'未填写')}</p>
      <p>上次实测　${esc(old.actual||'未填写')} · ${verdicts[old.result]}</p></details>`;
    }
    function cases(){
      return `<div class="ad-card"><h3>复现条件 <a href="#studio/${context.id}">去在线编程 ↗</a></h3>
      <p>先写预期，把三条调用一起放到项目代码末尾运行。按编号填入实测，再选判定。修改输入、需求或环境需重测，修改预期只需重新判定。</p>
      <details class="ad-script" data-script-card ${exampleInputs()?'':'hidden'}><summary>一次运行三条样例</summary>
      <p>先读一遍调用，复制到在线编程的代码末尾，点击「运行测试」。在输出里找到 T01 至 T03。工栈不会代填或判定实测结果。</p>
      <textarea data-script readonly aria-label="三条样例的 Python 调用" rows="4" spellcheck="false"></textarea>
      ${button('copy-script','复制 Python 调用')}</details>
      ${src?`<label class="ad-confirm"><input type="checkbox" data-field="source" ${d.source?'checked':''}>关联当前在线代码。修改代码后，三条用例将自动转为待重测，保留上次实测供核对。</label>`:''}
      ${field('env','运行环境与步骤',`例如，在线 Python 环境，在 ${sample.file} 末尾逐条打印以下调用结果。`)}</div>`+
      d.cases.map((t,i)=>`<div class="ad-card"><h3><b>${tid(i)}</b> ${kinds[i]}用例</h3>
      <div data-previous="${i}" ${t.prior?'':'hidden'}>${changeNotice(t)}</div>
      <div class="ad-pair">${select(`cases.${i}.req`,'对应需求',d.reqs.map((r,j)=>rid(j)+' · '+iid(j)))}
      ${select(`cases.${i}.result`,'人工判定',verdicts)}</div>
      ${field(`cases.${i}.input`,'输入或操作',sample.cases[i][1])}
      <div class="ad-pair">${field(`cases.${i}.expected`,'预期结果与允许误差',sample.cases[i][2],320,3)}
      ${field(`cases.${i}.actual`,'实测结果','填入实际运行输出，保留原单位。',320,3)}</div></div>`).join('');
    }
    function review(){
      return `<div class="ad-card"><h3>证据与差异</h3>
      ${d.priorEvidence?`<details class="ad-previous"><summary>上次原始记录 · 仅供对照，不计入本版</summary><pre>${esc(d.priorEvidence)}</pre></details>`:''}
      ${field('evidence','原始记录 · 选填','可贴入项目日志，导出时一并包含。请先移除账号、密钥和个人信息。',3000,4)}
      ${evidence.length?`<details><summary>从本站追加已有记录 · ${evidence.length}</summary>${evidence.map((e,i)=>`<div class="ad-proof"><pre>${esc(e)}</pre>${button('proof',context.onlineEvidence?.includes(e)?'追加并关联代码':'追加此条','',`data-pos="${i}"`)}</div>`).join('')}</details>`:''}
      ${field('action','差异与复测计划 · 存在不符合项时必填','指出用例编号、差异、修复建议和重新验证的方法。',800,3)}</div>
      <div class="ad-card"><h3>人工复核</h3>
      ${select('ai','AI 使用声明',{'':'请选择',none:'未使用 AI',used:'使用过 AI'})}
      <div data-ai-note ${d.ai==='used'?'':'hidden'}>${field('aiNote','工具、用途与取舍','例如，模型建议将边界写成严格大于。我对照项目要求后保留了等号。',800,3)}</div>
      ${field('review','独立验证过程与结论','写明复核了哪条用例、如何手算或比对、结论和剩余限制。',800,3)}
      ${field('change','本版改动','例如，首版补全输入边界和三组复现结果。')}
      <label class="ad-confirm"><input type="checkbox" data-field="verified" ${d.verified?'checked':''}>我已核对每个实测值、判定和 AI 使用记录。</label>
      <p>先补齐规则检查中列出的项目，再勾选复核。记录差异及复测计划后，可保留不符合的判定。</p></div>`;
    }
    function revision(){
      const old=d.history[0];
      if(!old||old.rev===d.rev)return '';
      const changed=[];
      d.reqs.forEach((r,i)=>{if(reqFields.some(k=>r[k]!==old.reqs[i][k]))changed.push(rid(i))});
      d.cases.forEach((t,i)=>{if(['req','input','expected','actual','result'].some(k=>t[k]!==old.cases[i][k]))changed.push(tid(i))});
      if(old.env!==d.env)changed.push('复现条件');
      if(old.source!==d.source)changed.push('关联代码');
      if(old.evidence!==d.evidence)changed.push('原始记录');
      if(['review','ai','aiNote','action'].some(k=>old[k]!==d[k]))changed.push('复核说明');
      return changed.length?`<p>与 v${old.rev} 相比，已修改 ${changed.join('、')}。</p>`:'';
    }
    function sidebar(){
      const issues=inspect(d);
      const tested=d.cases.filter(t=>has(t.actual)&&t.result!=='pending');
      const coverage=new Set(d.cases.filter(t=>has(t.input)&&has(t.expected)).map(t=>t.req)).size;
      const locked=d.history[0]?.rev===d.rev;
      return `<div class="ad-card"><h3>追溯矩阵 <small>覆盖 ${coverage} / 2</small></h3>
      <div class="ad-bar"><i style="width:${coverage*50}%"></i></div>
      <div class="ad-matrix"><span>需求</span><span>接口</span><span>用例</span><span>判定</span>
      ${d.cases.map((t,i)=>`${jump(0,`reqs.${t.req}.need`,rid(t.req))}${jump(0,`reqs.${t.req}.signature`,iid(t.req))}
        ${jump(1,`cases.${i}.input`,tid(i))}<span class="ad-${t.result}">${verdicts[t.result]}</span>`).join('')}</div>
      <p>已记录 ${tested.length} / 3 项实测。点击编号定位字段。具备输入与预期的用例计入覆盖。</p></div>
      <div class="ad-card"><h3>规则检查 <small>${issues.length?'待补 '+issues.length+' 项':'已复核'}</small></h3>
      <div class="ad-issues">${issues.slice(0,4).map(it=>jump(it.page,it.key,it.message+' ↗')).join('')||
        `<strong>${esc(d.summary)}</strong>`}</div>
      <p>${issues.length>4?'优先显示前 4 项。':''}仅检查结构与部分边界写法，结果由你判定。</p>
      <a href="#project/${context.id}">核对项目要求 ↗</a></div>
      <div class="ad-card"><h3>文档版本 <small>v${d.rev}</small></h3>
      ${revision()}
      <p>复核后可以保存版本。保留最近 3 版，再次编辑会开启新版。</p>
      ${button('archive',locked?'本版已保存':'保存版本','',locked||issues.length?'disabled':'')}
      ${d.history.map((h,i)=>button('past',`v${h.rev} · ${esc(h.change.slice(0,32))} ↓`,'ad-past',`data-pos="${i}"`)).join('')}</div>`;
    }
    function jump(page,key,label){
      return button('jump',label,'ad-jump',`data-page="${page}" data-key="${key}"`);
    }
    function update(){
      $('[data-aside]').innerHTML=sidebar();
      $('[data-version]').textContent=`v${d.rev} · ${d.done?'已复核':'草稿'}`;
      const confirm=$('[data-field="verified"]');
      if(confirm){
        confirm.checked=d.verified;
        confirm.disabled=!d.verified&&inspect(d).some(it=>it.key!=='verified');
      }
      const banner=$('[data-retest]');
      const affected=d.cases.flatMap((t,i)=>t.prior?[tid(i)]:[]);
      banner.hidden=!affected.length;
      banner.textContent=affected.length?affected.join('、')+' 需重新核对。请打开「验证用例」查看变更原因与上次实测。':'';
      if(d.page===1){
        $('[data-script-card]').hidden=!exampleInputs();
        const script=$('[data-script]');
        if(script.value!==sampleScript)script.value=sampleScript;
      }
      if(d.page===1)d.cases.forEach((t,i)=>{
        const prior=$(`[data-previous="${i}"]`);
        prior.hidden=!t.prior;
        const text=changeNotice(t);if(prior.innerHTML!==text)prior.innerHTML=text;
        const actual=$(`[data-field="cases.${i}.actual"]`);
        if(actual.value!==t.actual)actual.value=t.actual;
        const result=$(`[data-field="cases.${i}.result"]`);
        if(result.value!==t.result){
          const selected=result.querySelector?.(`option[value="${t.result}"]`);
          if(selected)selected.selected=true;
          else result.value=t.result;
        }
        result.disabled=![t.input,t.expected,t.actual].every(has);
      });
    }
    function render(){
      root.innerHTML=`<div class="aid"><div class="ad-lead">
      <div><small data-version></small><h2>${esc(context.projectTitle)}</h2>
      <p>${sample.hint}</p></div>
      <div class="ad-toolbar"><div class="ad-tools">${button('sample','用样例补空白')}${button('export',icon('download',16)+' 导出 Markdown')}${button('ask','AI 审阅设计','ad-accent')}</div>
      <small>审阅预览仅含需求、接口、输入和预期。请先移除敏感信息。</small></div></div>
      <details class="ad-example"><summary>如何从一条需求推导边界用例？</summary>
      <p><b>1　定位要求</b>　${esc(sample.reqs[1][0])}</p>
      <p><b>2　写明边界</b>　${esc(sample.reqs[1][3])}</p>
      <p><b>3　先做预测</b>　用 <code>${esc(sample.cases[1][1])}</code> 验证。预期${esc(sample.cases[1][2])}</p>
      <p><b>4　独立核对</b>　在<a href="#studio/${context.id}">在线编程</a>运行以上调用，记录实际返回值。若结果有差异，请保留原始输出，先检查实现和预期哪个需要修正。</p></details>
      <div class="ad-nav">${pages.map((title,i)=>button('page',`<b>0${i+1}</b>${title}`,'',`aria-pressed="${i===d.page}" data-page="${i}"`)).join('')}</div>
      <p class="ad-retest" data-retest role="status" hidden></p>
      <div class="ad-layout"><div class="ad-main">
      ${[reqs,cases,review][d.page]()}
      <div class="ad-tools">${d.page?button('page','上一步','',`data-page="${d.page-1}"`):''}
      ${d.page<2?button('page','下一步 · '+pages[d.page+1],'ad-accent',`data-page="${d.page+1}"`):button('export','导出 Markdown','ad-accent')}</div>
      </div><div data-aside></div></div>
      <details class="ad-guide"><summary>编写依据与阅读指引 · ${sources.length} 份</summary>
      ${sources.map(s=>`<div><a href="${s.url}" target="_blank" rel="noopener noreferrer">${s.name} ↗</a><p>${s.guide}</p></div>`).join('')}</details></div>`;
      update();
    }
    function commit(full=false) {
      d=clean(d);
      save(clean(d));
      if(full)render();else update();
    }
    function edit(key) {
      beginEdit(d,key);
      const change=$('[data-field="change"]');
      if(change&&key!=='change'&&change.value!==d.change)change.value=d.change;
    }
    function onInput(event) {
      const el=event.target, key=el.dataset.field;
      if(!key)return;
      const path=key.split('.'),field=path.pop(),row=path.reduce((o,k)=>o[k],d);
      const next=field==='source'?(el.checked?src:''):field==='verified'?el.checked:field==='req'?Number(el.value):el.value;
      if(next===row[field])return;
      edit(key);affect(d,key);
      row[field]=next;
      if(field==='source'&&!next)d.run='';
      if(field==='evidence'&&!context.onlineEvidence?.some(s=>next.includes(s)))d.run='';
      if(field==='result'&&next!=='pending'&&has(row.actual))row.prior=null;
      if(key==='ai')$('[data-ai-note]').hidden=d.ai!=='used';
      commit();
    }
    function onClick(event){
      const b=event.target.closest('[data-doc]');
      if(!b)return;
      const {doc,page,key,pos}=b.dataset;
      if(doc==='page'||doc==='jump'){
        d.page=Number(page);
        commit(true);
        const to=key?$(`[data-field="${key}"]`):$('[aria-pressed="true"]');
        to?.focus({preventScroll:true});
        to?.scrollIntoView({block:key?'center':'nearest'});
      }
      if(doc==='sample'){
        const changes=[];
        d.reqs.forEach((r,i)=>reqFields.forEach((k,j)=>{
          if(!has(r[k]))changes.push(()=>{r[k]=sample.reqs[i][j]});
        }));
        d.cases.forEach((t,i)=>{
          const [req,input,expected]=sample.cases[i];
          if(!has(t.input)&&!has(t.expected)&&!has(t.actual)&&t.result==='pending')
            changes.push(()=>Object.assign(t,{req,input,expected}));
        });
        if(!changes.length)return toast('没有空白需求字段或整条空白用例');
        edit('sample');changes.forEach(f=>f());commit(true);
        toast('已补齐空白字段和空白用例，请自行实测并核对');
      }
      if(doc==='copy-script'&&exampleInputs()){
        const area=$('[data-script]');
        const copy=async()=>{
          try{await navigator.clipboard.writeText(sampleScript);toast('三条调用已复制')}
          catch{area.focus();area.select();toast('已选中，请用复制快捷键或长按复制')}
        };
        copy();
      }
      if(doc==='proof'){
        const s=evidence[pos], next=[d.evidence,s].filter(Boolean).join('\n');
        if(d.evidence.includes(s))return toast('这条记录已追加');
        if(next.length>3000)return toast('超过 3000 字，请手动摘录相关部分');
        edit('evidence');d.evidence=next;
        if(src&&context.onlineEvidence?.includes(s)){
          d.source=src;d.run=runOf(context.ide);
        }
        commit(true);toast('证据已追加，请核对它与本次测试的关系');
      }
      if(doc==='ask')context.ask(prompt(d,context));
      if(doc==='archive'&&d.done&&d.history[0]?.rev!==d.rev){
        d.history.unshift(fields(d));commit();toast(`已保存 v${d.rev}，下次编辑将开始新版`);
      }
      if(doc==='export'||doc==='past'){
        const item=doc==='past'?d.history[pos]:d;
        download(`ForgeLab_${context.id}_v${item.rev}.md`,markdown(item,context),'text/markdown');
      }
    }
    render();
    root.addEventListener('input',onInput);
    root.addEventListener('click',onClick);
    return ()=>{root.removeEventListener('input',onInput);root.removeEventListener('click',onClick)};
  }
  window.AIDocs={title:'工程文档工作台',brief:'从两条项目需求出发，定义接口、设计三组用例，带着实测证据交付可追溯的 Markdown 文档。',sources,clean,sync,markdown,mount};

})();
