
'use strict';
window.topicMES=(()=>{
 const sources=[
  {name:'SQLite · SELECT',url:'https://www.sqlite.org/lang_select.html',guide:'读 2.1 和 2.3，比较 LEFT JOIN 在 ON 筛选后补空行与 WHERE 随后过滤的顺序。'},
  {name:'SQLite · 聚合函数',url:'https://www.sqlite.org/lang_aggfunc.html',guide:'定位 count(X) 和 count(*)，用未检验的批次对照两者。'},
  {name:'SQLite · 窗口函数',url:'https://www.sqlite.org/windowfunctions.html',guide:'查看 2.1 的 PARTITION BY 和第 3 节的 row_number()，思考同一分钟的复检如何排序。'},
  {name:'TiDB 中文文档 · 窗口函数',url:'https://docs.pingcap.com/zh/tidbcloud/window-functions/',guide:'借助中文说明理解窗口、分区和排序。本站的执行环境是 SQLite，语法以 SQLite 文档为准。'},
  {name:'SQLite · 递归公用表表达式',url:'https://www.sqlite.org/lang_with.html',guide:'第 3.3 节用图说明递归查询。重点看 UNION 怎样阻止已访问的节点反复入队。'},
  {name:'GS1 · EPCIS TransformationEvent',url:'https://ref.gs1.org/epcis/TransformationEvent',guide:'查看加工事件的输入与输出字段。实验只保留批次关系，省去了标准中的事件标识和业务上下文。'}
 ];
 const lessons=[
 {title:'查出没有检验记录的批次',minutes:9,intro:'车间主任要看每一批产品做过几次检验。质检表里找不到批次 C，是因为还没检验，还是因为写 SQL 的人把它漏掉了？',refs:[0,1],sections:[
 {heading:'先写下一行数据代表什么',text:'制造执行系统（MES）跟踪工单、物料和生产结果。这里把现场简化为两张表。lots 的一行是一个批次，lot 唯一。checks 的一行是一次检验，同一批次能有多次。报表要一批一行，所以最终应以批次分组，行数应等于批次表行数。'},
 {heading:'把没有匹配的行也留下来',text:'假设批次 A 有两次检验，B 没有。内连接只给两行 A。以批次表为左表做左连接，还能得到一行 B，这行的检验字段全是 NULL。先执行下面这个明细查询，观察 B 的检验编号。',code:`SELECT l.lot, c.test_id, c.result
FROM lots AS l
LEFT JOIN checks AS c ON c.lot = l.lot
ORDER BY l.lot, c.test_id;`},
 {heading:'为什么零次会被算成一次',text:'COUNT(*) 统计分组里的行，B 有一行占位。COUNT(c.test_id) 只数非空的检验编号，B 得到 0。对 A 而言两者都是 2。同一个连接也会把 A 的批量复制两次，因此不能直接在明细上对批量求和。'},
 {heading:'把条件放在正确的阶段',text:'只统计不合格次数，同时保留全部批次，可把 c.result = \'FAIL\' 放到 ON 条件中。若放到 WHERE 中，B 的 NULL 不满足筛选，B 又消失了。动手时先检查是否有零次记录，再核对总次数。'}],
 quiz:[
 {question:'A 有 2 条检验记录，B 没有记录。左连接后，按批次分组，B 的 COUNT(*) 和 COUNT(c.test_id) 分别是多少？',options:['0 和 0','1 和 0','1 和 1'],answer:1,hint:'连接会为 B 补一行，这行的检验编号为空。',explain:'COUNT(*) 计算占位行，COUNT(c.test_id) 忽略 NULL。'},
 {question:'要保留所有批次，统计各自不合格次数，以下哪一种做法符合要求？',options:['连接后用 WHERE 筛出 FAIL','把 FAIL 条件放在左连接的 ON 中，再数检验编号','把 FAIL 条件放在 ON 中，直接 COUNT(*)'],answer:1,hint:'用一个只有 PASS 的批次验证每个选项。',explain:'只有 PASS 的批次也应显示 0。ON 筛后留下空编号，用 COUNT(编号) 得到零。'}]},
 {title:'复检之后，哪条结果有效',minutes:10,intro:'一批零件先被判为不合格，返工后通过复检。如果历史上出现过 FAIL 就一直亮红灯，车间看板会误报。',refs:[2,3],sections:[
 {heading:'明确最新的定义',text:'教学工厂中，minute 是相对开班的分钟数。同一分钟可有多次检验，此时约定较大的 test_id 更晚。只取 MAX(minute) 再连回去，会把并列的两条记录都拿到。仅按编号也可能错误，因为历史数据会补录。'},
 {heading:'让每一批拥有自己的名次',text:'ROW_NUMBER 给每行编号。PARTITION BY lot 把不同批次分开，ORDER BY 后的两个 DESC 依次解决时间与编号的先后问题。做普通聚合会压缩行，窗口函数仍保留行明细。',code:`SELECT lot, minute, test_id, result,
       ROW_NUMBER() OVER (
         PARTITION BY lot
         ORDER BY minute DESC, test_id DESC
       ) AS rn
FROM checks;`},
 {heading:'筛选要等到排序之后',text:'若先 WHERE result = \'FAIL\'，新通过的记录就不能参与排名。应先把全部记录排好，再在外层筛 rn = 1。要同时看待检批次，把排名结果和批次表左连接，rn = 1 写到 ON 中，用 COALESCE(result, \'PENDING\') 补上状态。'},
 {heading:'构造一条容易出错的样本',text:'给 D 先插入第 40 分钟的 FAIL，再插入同一分钟更大编号的 PASS。最后补录一条第 25 分钟的 FAIL。正确结果仍是 PASS。这三行能同时检验有无第二排序键，以及程序是否误用记录编号代替发生时间。'}],quiz:[
 {question:'同一批次有 (minute, test_id, result) 三行，分别是 (18,7,FAIL)、(18,9,PASS)、(15,10,FAIL)。按课程规则最新结果是哪一行？',options:['编号 7','编号 9','编号 10'],answer:1,hint:'先看时间，再在同一时间里比较编号。',explain:'第 18 分钟晚于第 15 分钟。第 18 分钟的两行中编号 9 更大。'},
 {question:'先筛 FAIL，再按批次按时间从新到旧取第一行，得到的是什么？',options:['各批次最近一次失败记录，仅含曾失败的批次','当前仍不合格的批次','每批最新的完整状态'],answer:0,hint:'想象有一条更晚的 PASS，第一步会如何处理它？',explain:'所有 PASS 已经被删掉。之后无法判断最近一次失败是否已被复检覆盖。'}]},
 {title:'从原料批次追到所有下游产品',minutes:12,intro:'供应商通知原料 R7 需要复核。这批原料被拆成两批半成品，之后又合并装配。需要列出哪些生产批次受到影响。',refs:[4,5],sections:[
 {heading:'把加工关系画成有向图',text:'一条 edges(parent, child) 记录表示生产 child 用了 parent。一个输入可以被拆分，多个输入也可以汇入同一个输出。R7 到 A、B，再由 A、B 到 C，存在两条通往 C 的路径，但 C 只能进入复核清单一次。'},
 {heading:'递归查询的第一轮和后续轮',text:'第一轮找 parent 为 R7 的直接子批次。每一轮把上一轮找到的批次接到下一条边的 parent 上。将 pending 想象成数据结构课里待扩展的队列，沿 parent 到 child 的方向反复推进。',code:`WITH RECURSIVE pending(lot) AS (
  SELECT child FROM edges WHERE parent = 'R7'
  UNION
  SELECT e.child FROM edges AS e
  JOIN pending AS p ON e.parent = p.lot
)
SELECT lot FROM pending;`},
 {heading:'为什么只在递归表里放批次号',text:'UNION 按整行去重。若加入深度，(C,2) 和 (C,3) 是两行，不能按批次去重。只保留批次号可以避免汇合时重复扩展。若录入错误构成环，还要在最终结果中排除起点，并另做数据质量检查。'},
 {heading:'区分复核范围与缺陷结论',text:'连到 lots 后可以查出产线和批量。这里每一批下游产品都要复核，包含半成品，不汇总加工链各层的数量。连通性只说明存在投料关系。要判定质量，还需要检验结果。'}],quiz:[
 {question:'R7→A、R7→B、A→C、B→C、C→D。排除 R7，一共有几个不同的下游批次？',options:['2','4','5'],answer:1,hint:'把每次新发现的编号写入一个集合。',explain:'A、B、C、D 共四批。两条路径都到达 C，只保留一次。'},
 {question:'要向上游查成品 D 使用了哪些原料，沿 edges 表应怎样走？',options:['每次由 parent 查 child','只看编号小于 D 的批次','每次由 child 查 parent'],answer:2,hint:'输入是 parent，输出是 child。',explain:'追溯来源要沿加工关系的反向查询。编号排序不代表物料流向。'}]}
 ];
 const seeds=[
  {lots:[['A','L1',35],['B','L1',25],['C','L2',45],['D','L2',18],['E','L3',64]],checks:[[1,'A',8,'FAIL'],[2,'A',14,'PASS'],[3,'C',16,'PASS'],[4,'D',40,'FAIL'],[5,'D',40,'PASS'],[6,'D',25,'FAIL'],[7,'E',52,'FAIL']],edges:[['R7','A'],['R7','B'],['A','C'],['B','C'],['C','D'],['R9','E']]},
  {lots:[['K','M1',10],['J','M2',17],['M','M2',3],['P','M1',2]],checks:[[7,'J',9,'PASS'],[10,'J',9,'FAIL'],[13,'J',6,'PASS'],[14,'M',2,'PASS']],edges:[['R7','M'],['R8','K'],['M','J'],['K','P']]}
 ];
 function seedSql(s){
  return ['CREATE TABLE lots(lot TEXT PRIMARY KEY,line TEXT,qty INTEGER);','CREATE TABLE checks(test_id INTEGER PRIMARY KEY,lot TEXT,minute INTEGER,result TEXT);','CREATE TABLE edges(parent TEXT,child TEXT);',
  ...Object.keys(s).map(k=>'INSERT INTO '+k+' VALUES '+s[k].map(row=>'('+row.map(v=>typeof v==='number'?v:"'"+v+"'").join(',')+')').join(',')+';')].join('\n')
 }
 const tasks=[
  ['检验次数','输出所有批次号、对应的检验次数两列。未检验的批次显示 0。','SELECT lot, COUNT(*) AS n\nFROM checks\nGROUP BY lot;','想一想 B 在哪张表里出现。用 LEFT JOIN 后，数右表中保证非空的编号。',`SELECT l.lot, COUNT(c.test_id) AS n
FROM lots l
LEFT JOIN checks c ON c.lot = l.lot
GROUP BY l.lot;`],
  ['复检看板','输出所有批次号、最新结果两列。先比较 minute，再比较 test_id，数值越大越晚。无记录显示 PENDING。',`SELECT lot, result FROM checks;`,'在 CTE 内用 ROW_NUMBER() 排名。注意只在连接条件里限制 rn = 1。',`WITH ranked AS (
  SELECT lot, result, ROW_NUMBER() OVER (
    PARTITION BY lot ORDER BY minute DESC, test_id DESC
  ) rn FROM checks
)
SELECT l.lot, COALESCE(r.result, 'PENDING')
FROM lots l LEFT JOIN ranked r
ON l.lot = r.lot AND r.rn = 1;`],
  ['原料追踪','找出原料 R7 的所有下游生产批次，输出批次号、产线两列。包括中间批次，每批仅一行。',`SELECT child FROM edges WHERE parent = 'R7';`,'先求所有可达批次的集合，再连接批次表补上产线。',`WITH RECURSIVE affected(lot) AS (
  SELECT child FROM edges WHERE parent = 'R7'
  UNION
  SELECT e.child FROM edges e
  JOIN affected a ON a.lot = e.parent
)
SELECT l.lot, l.line
FROM lots l JOIN affected a ON a.lot = l.lot;`]
 ];
 function expected(s,n){
  const touched=new Set(['R7']);
  for(const k of s.edges)for(const [a,b] of s.edges)if(touched.has(a))touched.add(b);
  return s.lots.filter(([id])=>n!==2||touched.has(id)).map(([id,line])=>{
   const rows=s.checks.filter(r=>r[1]===id).sort((a,b)=>b[2]-a[2]||b[0]-a[0]);
   return [id,n===0?rows.length:n===1?(rows[0]?.[3]||'PENDING'):line]
  })
 }
 function grade(rows,s,n){
  const want=expected(s,n);
  if(rows.some(r=>r.length!==2))return '期望两列，请按任务中的列顺序返回。';
  for(const row of want){
   const got=rows.filter(r=>r[0]===row[0]);
   if(!got.length)return `缺少批次 ${row[0]}。检查参与连接的批次范围。`;
   if(got.length>1)return `批次 ${row[0]} 重复 ${got.length} 次。需要每个批次一行。`;
   if(got[0][1]!==row[1])return `批次 ${row[0]} 的第 2 列应为 ${row[1]}，得到 ${String(got[0][1])}。请检查值和数据类型。`;
  }
  return rows.length===want.length?'':`结果有多余的批次。需要 ${want.length} 行，实际 ${rows.length} 行。`;
 }
 function clean(raw){
  if(!raw||typeof raw!=='object')return null;
  const n=[0,1,2].includes(raw.n)?raw.n:0;
  const queries=tasks.map((t,i)=>typeof raw.queries?.[i]==='string'?raw.queries[i].slice(0,5000):t[2]);
  const solved=tasks.map((t,i)=>raw.solved?.[i]===true);
  const done=solved.every(Boolean);
  return {n,queries,solved,done,summary:done?'用 SQLite 完成无检验批次统计、复检状态判断和原料批次追踪。3 条查询均通过两批数据的验收。':''};
 }
 const dbTable=(head,rows)=>`<div class="mes-over"><table><thead><tr>${head.map(x=>`<th>${escapeText(x)}</th>`).join('')}</tr></thead><tbody>${rows.map(r=>`<tr>${r.map(x=>`<td>${escapeText(x??'NULL')}</td>`).join('')}</tr>`).join('')}</tbody></table></div>`;
 function mount(root,previous,save){
  let d=clean(previous||{}),worker=null,timer,active=true,idx=0,source=0;
  const el=q=>root.querySelector(q),e=escapeText;
  const tables=['lots','checks','edges'],heads=[['lot','line','qty'],['test_id','lot','minute','result'],['parent','child']];
  function persistDraft(){d=clean(d);save({...d,queries:d.queries.slice(),solved:d.solved.slice()})}
  function dispose(){worker?.terminate();worker=null;clearTimeout(timer)}
  function draw(){
   const t=tasks[d.n];idx=0;
   root.innerHTML=`<div class="mes-lab"><div class="presets">${tasks.map(([title],i)=>`<button data-task="${i}" aria-pressed="${d.n===i}">${d.solved[i]?'✓ ':''}${title}</button>`).join('')}</div>
   <div class="mes-grid"><section class="panel"><h3>车间数据</h3><p>教学用 SQLite 内存库，每次执行都会载入相同的原始数据。验收时检查两批数据。</p>
   <div class="presets">${tables.map(name=>`<button data-tbl="${name}">${name}</button>`).join('')}</div>
   <div id="mesData"></div><div class="actions"><button class="link" data-actmes="toggle">切换数据</button><button class="link" data-actmes="sql">下载建表脚本</button></div></section>
   <section class="panel"><h3>${t[0]}</h3><p>${t[1]}</p><small>列名和行序不限。可修改下方有缺陷的起步查询。</small>
   <textarea id="mesQuery" aria-label="SQL 查询" rows="8" spellcheck="false" maxlength="5000">${e(d.queries[d.n])}</textarea>
   <div class="actions"><button class="btn primary sm" data-actmes="run">执行并验收</button><button class="link" data-actmes="init">恢复起步查询</button><button class="link" data-actmes="csv" disabled>导出结果</button></div>
   <div id="mesFeedback" role="status"></div><div id="mesResult"></div>
   <details><summary>思路提示</summary><p>${t[3]}</p></details>
   <details><summary>查看参考查询</summary>${codeBlock(t[4])}</details></section></div></div>`;
   el('#mesQuery').oninput=()=>{
    d.queries[d.n]=el('#mesQuery').value;d.solved[d.n]=false;dispose();persistDraft();clear();el(`[data-task="${d.n}"]`).textContent=t[0]
   };
   el('#mesQuery').onkeydown=ev=>{if(ev.key==='Enter'&&(ev.ctrlKey||ev.metaKey)){ev.preventDefault();run()}};
   table();persistDraft()
  }
  function table(){
   const n=idx;
   root.querySelectorAll('[data-tbl]').forEach((b,j)=>b.setAttribute('aria-pressed',j===n));
   el('#mesData').innerHTML=`<small>数据组 ${source?'B':'A'} · ${['批次、产线、数量','检验号、批次、分钟、结果','投入批次、产出批次'][n]}</small>`+dbTable(heads[n],seeds[source][tables[n]]);
  }
  function clear(){el('#mesFeedback').classList.remove('oktext');el('#mesResult').innerHTML='';el('#mesFeedback').textContent='';el('[data-actmes=csv]').disabled=true;el('[data-actmes=run]').textContent='执行并验收'}
  function run(){
   if(worker){dispose();clear();el('#mesFeedback').textContent='已停止。';return}
   clear();const msg=el('#mesFeedback'),btn=el('[data-actmes=run]'),n=d.n;
   msg.textContent='正在运行两批样本…';btn.textContent='停止';
   const fail=err=>{dispose();if(!active)return;clear();msg.textContent=err};
   try{worker=new Worker('runtime/mes-worker.js')}catch{return fail('无法打开本地数据库，可下载建表脚本在 SQLite 中运行。')}
   timer=setTimeout(()=>fail('查询超时。检查连接条件和递归终止条件。'),8000);
   worker.onerror=()=>fail('未能加载 SQLite。请刷新页面后重试。');
   worker.onmessage=({data})=>{
    dispose();if(!active)return;
    if(data.error)return fail('请检查 SQL。'+data.error);
    btn.textContent='执行并验收';
    const results=data.res,r=results[source];
    el('#mesResult').innerHTML=`<small>查询结果 · 数据组 ${source?'B':'A'} · ${r.values.length} 行</small>`+dbTable(r.columns,r.values);
    const csv=el('[data-actmes=csv]');csv.disabled=false;csv.onclick=()=>csvFile('追溯查询.csv',r.columns,r.values);
    const issues=results.map((v,i)=>grade(v.values,seeds[i],n));
    const which=issues.findIndex(Boolean);
    d.solved[n]=which<0;persistDraft();
    msg.classList.toggle('oktext',which<0);
    msg.textContent=which<0?(d.done?'全部完成，三条查询均通过两批样本。':'两批样本都通过了，试试下一项。'):`数据组 ${which?'B':'A'} 未通过。${issues[which]}`;
    el(`[data-task="${d.n}"]`).textContent=(which<0?'✓ ':'')+tasks[n][0];
   };
   worker.postMessage({query:d.queries[n],seeds:seeds.map(seedSql)});
  }
  root.onclick=ev=>{
   const b=ev.target.closest('button');if(!b)return;
   const a=b.dataset.actmes;
   if(b.dataset.task!==undefined){dispose();d.n=+b.dataset.task;draw()}
   if(b.dataset.tbl){idx=tables.indexOf(b.dataset.tbl);table()}
   if(a==='toggle'){source=1-source;dispose();clear();table()}
   if(a==='sql')download('制造追溯_'+(source?'B':'A')+'.sql',seedSql(seeds[source]));
   if(a==='run')run();
   if(a==='init'){const box=el('#mesQuery');if(box.value!==tasks[d.n][2]){const old=box.value;box.value=tasks[d.n][2];box.oninput();const undo=document.createElement('button');undo.className='link';undo.textContent='撤销恢复';undo.onclick=()=>{box.value=old;box.oninput()};el('#mesFeedback').append(undo)}}
  };
  draw();return ()=>{active=false;dispose();root.onclick=null}
 }
 return {id:'mes',track:'industrial',title:'MES 生产批次追溯',brief:'用 SQL 找出漏检批次、确定复检结果，再沿投料关系追踪问题原料。',labTitle:'车间 SQL 查询台',minutes:24,skills:['SQLite','窗口函数','递归查询'],sources,lessons,mount,clean,seeds,seedSql,tasks,grade};
})();

