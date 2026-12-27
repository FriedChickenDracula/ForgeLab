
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
 const workQueryStart="SELECT id, target, completed\nFROM works\nWHERE id = 'WO-101';";
 const lessons=[
 {title:'查出没有检验记录的批次',minutes:9,intro:'车间主任要看每一批产品做过几次检验。质检表里找不到批次 C，是因为还没检验，还是因为写 SQL 的人把它漏掉了？',refs:[0,1],sections:[
 {heading:'先写下一行数据代表什么',text:'制造执行系统（MES）跟踪工单、物料和生产结果。统计检验次数只需要两张表。lots 的一行是一个批次，lot 唯一。checks 的一行是一次检验，同一批次能有多次。报表要一批一行，所以最终应以批次分组，行数应等于批次表行数。'},
 {heading:'把没有匹配的行也留下来',text:'假设批次 A 有两次检验，B 没有。内连接只给两行 A。以批次表为左表做左连接，还能得到一行 B，这行的检验字段全是 NULL。先执行下面这个明细查询，观察 B 的检验编号。',code:`SELECT l.lot, c.test_id, c.result
FROM lots AS l
LEFT JOIN checks AS c ON c.lot = l.lot
ORDER BY l.lot, c.test_id;`},
 {heading:'为什么零次会被算成一次',text:'COUNT(*) 统计分组里的行，B 有一行占位。COUNT(c.test_id) 只数非空的检验编号，B 得到 0。对 A 而言两者都是 2。同一个连接也会把 A 的批量复制两次，因此不能直接在明细上对批量求和。'},
 {heading:'把条件放在正确的阶段',text:'只统计不合格次数，同时保留全部批次，可把 c.result = \'FAIL\' 放到 ON 条件中。若放到 WHERE 中，B 的 NULL 不满足筛选，B 又消失了。动手时先检查是否有零次记录，再核对总次数。'},
 {heading:'生产工单怎样记录进度',text:'车间按生产工单安排任务，再把每次报工的件数累加。在配套实验中选择「生产工单 · 选练」。works 的一行是一张工单，id 为工单号，target 为计划件数，completed 为累计完工件数。试着查 WO-101，切换两个时刻的快照，看它还差几件。本练习按数量判断完工，检验通过并不代表整单做完。示例没有提供工单和批次的对应表。',code:workQueryStart}],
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
 // 只有 works 表描述同一批工单的两个时点。原有批次与质检样本仍是独立数据。
 const workTimes=['08:00','10:00'];
 seeds[0].works=[['WO-101',10,6],['WO-102',20,0],['WO-103',16,16],['WO-104',8,7]];
 seeds[1].works=[['WO-101',10,10],['WO-102',20,12],['WO-103',16,17],['WO-104',8,7]];
 const workTask=['查未完工的生产工单','先运行起步查询，切换快照看 WO-101 的进度。再从 works(id, target, completed) 中仅列出未完工的工单号和剩余件数。计划件数为 target，累计完工件数为 completed。',
  workQueryStart,
  'SELECT 指定结果列，FROM 指定表，WHERE 逐行筛选。把按单号查询改成比较两列件数。完成量为零的也保留，刚好完成和超出计划的都排除。用减法计算缺口。',
  'SELECT id, target - completed AS remaining\nFROM works\nWHERE completed < target;'];
 function checkWork(result,seed){
  const wanted=seed.works.filter(([,plan,made])=>made<plan);
  if(result.columns.length!==2)return '请返回两列，依次为工单号、剩余件数。';
  for(const [id,plan,made] of wanted){
   const rows=result.values.filter(row=>row[0]===id);
   if(!rows.length)return '少了 '+id+'。累计完工为零的工单也要保留。';
   if(rows.length>1)return id+' 重复了，每张工单只列一次。';
   if(rows[0][1]!==plan-made)return id+' 的剩余件数应为计划件数减去累计完工件数，按整数返回。';
  }
  return result.values.length===wanted.length?'':'多出了工单。检查是否把达到或超过计划数量的工单也列进来了。';
 }
 // A、B 为可单独重放的公开样本。两组固定的扩展工况只用于验收，界面不显示答案。
 const fixtures=[...seeds,{
  lots:[['T1','W1',36],['T2','W1',32],['T3','W3',11],['T4','W2',9],['T5','W3',7],
        ['T6','W3',5],['X1','W2',31],['X2','W9',34],['Z0','W8',11]],
  checks:[[4,'T2',40,'PASS'],[6,'T2',50,'FAIL'],[8,'T2',50,'PASS'],[150,'T2',49,'FAIL'],
          [5,'T3',7,'FAIL'],[7,'T3',7,'PASS'],[13,'T3',7,'FAIL'],[16,'T5',0,'FAIL'],[19,'T5',1,'PASS']],
  edges:[['T5','T6'],['T4','T5'],['T3','T4'],['T2','T3'],['T1','T2'],['X1','T2'],
         ['R7','T1'],['R7','X1'],['R70','X2'],['X2','Z0']]
 },{
  lots:[['F3','H2',22],['F4','H5',18],['S2','H5',18]],checks:[],
  edges:[['R70','F3'],['F3','F4'],['R8','S2']]
 }];
 function seedSql(s){
  return ['CREATE TABLE lots(lot TEXT PRIMARY KEY,line TEXT,qty INTEGER);','CREATE TABLE checks(test_id INTEGER PRIMARY KEY,lot TEXT,minute INTEGER,result TEXT);','CREATE TABLE edges(parent TEXT,child TEXT);',
  'CREATE TABLE works(id TEXT PRIMARY KEY NOT NULL,target INTEGER NOT NULL CHECK(target>0),completed INTEGER NOT NULL CHECK(completed>=0));',
  ...Object.keys(s).filter(k=>s[k].length).map(k=>'INSERT INTO '+k+' VALUES '+s[k].map(row=>'('+row.map(v=>typeof v==='number'?v:"'"+v.replace(/'/g,"''")+"'").join(',')+')').join(',')+';')].join('\n')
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
  // Set 迭代会继续访问新加入的批次。一批只访问一次，边的输入顺序不影响可达性。
  if(n===2)for(const parent of touched){
   for(const [a,b] of s.edges)if(parent===a)touched.add(b);
  }
  touched.delete('R7');
  return s.lots.filter(([id])=>n!==2||touched.has(id)).map(([id,line])=>{
   const rows=s.checks.filter(r=>r[1]===id).sort((a,b)=>b[2]-a[2]||b[0]-a[0]);
   return [id,n===0?rows.length:n===1?(rows[0]?.[3]||'PENDING'):line]
  })
 }
 function diagnose(rows,s,n){
  const want=expected(s,n);
  const issue=(reason,lot='')=>({reason,lot});
  if(!Array.isArray(rows)||rows.some(r=>!Array.isArray(r)||r.length!==2))return issue('期望两列，请按任务中的列顺序返回。');
  for(const [lot,value] of want){
   const got=rows.filter(r=>r[0]===lot);
   if(!got.length)return issue(`缺少批次 ${lot}。检查参与连接的批次范围。`,lot);
   if(got.length>1)return issue(`批次 ${lot} 重复 ${got.length} 次。需要每个批次一行。`,lot);
   if(got[0][1]!==value)return issue(`批次 ${lot} 的第 2 列不符合要求。`+[
    '用数值返回实际检验次数，检查左连接补出的空行。',
    '留意同一分钟的编号顺序、补录的旧记录和待检状态。',
    '确认产线来自下游批次本身。'
   ][n],lot);
  }
  if(rows.length===want.length)return issue('');
  const extra=s.lots.find(([lot])=>rows.some(r=>r[0]===lot)&&!want.some(r=>r[0]===lot));
  return issue(`结果有多余的批次。需要 ${want.length} 行，实际 ${rows.length} 行。`,extra?.[0]);
 }
 function grade(rows,s,n){return diagnose(rows,s,n).reason}
 const summary='MES 生产追溯 · 统计检验次数、判断复检状态、追踪原料批次。三条查询均通过 A、B 及两组扩展工况。';
 const validSql=q=>typeof q==='string'&&q.length<=5000&&/^\s*(?:select|with)\b/i.test(q);
 const counts=tasks.map((t,i)=>fixtures.map(s=>expected(s,i).length).join('/'));
 function proof(i,sql,samples){
  const record={rule:2,task:i,sql,counts:counts[i]};
  // 仅保存 A、B 的实际返回行，保留当时的排序和列名。扩展工况的行不写进备份。
  if(samples)record.samples=samples.map(r=>({columns:r.columns.slice(),values:r.values.map(row=>row.slice())}));
  return record;
 }
 function validProof(p,i){
  if(p?.rule!==2||p.task!==i||!validSql(p.sql)||p.counts!==counts[i]||p.sql===tasks[i][2])return false;
  if(p.samples===undefined)return p.sql===tasks[i][4];
  return Array.isArray(p.samples)&&p.samples.length===seeds.length&&seeds.every((s,j)=>{
   const r=p.samples[j];
   return Array.isArray(r?.columns)&&r.columns.length===2&&[0,1].every(k=>
    typeof r.columns[k]==='string'&&r.columns[k].length<=5000
   )&&Array.isArray(r.values)&&r.values.length<=s.lots.length&&grade(r.values,s,i)==='';
  });
 }
 function currentPass(d){return d?.done===true}
 function restorePass(d){
  return tasks.every((t,i)=>validProof(d?.proofs?.[i],i))?summary:'';
 }
 function clean(raw){
  if(!raw||typeof raw!=='object'||Array.isArray(raw))return null;
  const n=[0,1,2].includes(raw.n)?raw.n:0;
  const queries=tasks.map((t,i)=>typeof raw.queries?.[i]==='string'?raw.queries[i].slice(0,5000):t[2]);
  // 保留上次通过的 SQL 与当前草稿。旧版仅有通过标记，只有逐字一致的已验证参考查询可直接迁移。
  const proofs=tasks.map((t,i)=>{
   const p=raw.proofs?.[i];
   if(validProof(p,i))return proof(i,p.sql,p.samples);
   if(!raw.proofs&&raw.solved?.[i]===true&&raw.queries?.[i]===t[4])return proof(i,t[4]);
   return null;
  });
  const solved=tasks.map((t,i)=>raw.solved?.[i]===true&&!!proofs[i]&&proofs[i].sql===raw.queries?.[i]);
  const needsRetest=tasks.map((t,i)=>!solved[i]&&!proofs[i]&&validSql(queries[i])&&
   (raw.needsRetest?.[i]===true||raw.solved?.[i]===true));
  const done=solved.every(Boolean);
  return {n,queries,solved,proofs,needsRetest,done,summary:done?summary:''};
 }
 function dbTable(label,head,rows,lot='',indexes=[0]){
  const header=head.map(x=>`<th scope="col">${escapeText(x)}</th>`).join('');
  const body=rows.map(row=>{
   const mark=lot&&indexes.some(i=>row[i]===lot);
   const cells=row.map(x=>`<td>${escapeText(x??'NULL')}</td>`).join('');
   return `<tr${mark?' data-flagged="true"':''}>${cells}</tr>`;
  }).join('');
  return `<div class="mes-over" tabindex="0" role="region" aria-label="${escapeText(label)}"><table><thead><tr>${header}</tr></thead><tbody>${body}</tbody></table></div>`;
 }
 function mount(root,previous,save){
  let d=clean(previous)||clean({}),worker=null,timer,active=true,idx=0,source=0,results=null,flagged=[],cached=false;
  const el=q=>root.querySelector(q);
  const tables=['lots','checks','edges','works'],heads=[['lot','line','qty'],['test_id','lot','minute','result'],['parent','child'],['id','target','completed']];
  // 工单选练只用当前页面的草稿，不占用三条验收查询或其备份。
  let workMode=false,workQuery=workQueryStart,mainSource=0,workSource=0;
  const activeTask=()=>workMode?workTask:tasks[d.n];
  const activeSql=()=>workMode?workQuery:d.queries[d.n];
  const labels=['样本 A','样本 B','长链与补录','空表与无下游'];
  const trail=['R7'];
  const hints=[
   ['多次检验和同一分钟的多条记录都要计入。检查是否意外去重。','检验表没有任何行时，批次表仍有记录。'],
   ['既有同一分钟的复检，也有后补的历史检验。检验编号只能用于打破时间平局。','没有检验记录时，也要保留每一批。'],
   ['投料链比样本更深，且两条路径可通往同一批次。检查是否固定了连接次数或重复扩展。','不同原料编号可能共享前缀。目标原料没有下游时，不应返回无关批次。']
  ];
  function persistDraft(){
   d=clean(d);
   save({...d,queries:d.queries.slice(),solved:d.solved.slice(),proofs:d.proofs.slice(),needsRetest:d.needsRetest.slice()});
  }
  function dispose(){worker?.terminate();worker=null;clearTimeout(timer)}
  function draw(){
   const t=activeTask();idx=workMode?3:d.n;trail.length=1;flagged=[];
   root.innerHTML=`<div class="mes-lab"><div class="presets">${tasks.map(([title],i)=>`<button data-task="${i}" aria-pressed="${!workMode&&d.n===i}">${d.solved[i]?'✓ ':''}${title}</button>`).join('')}<button data-actmes="work" aria-pressed="${workMode}">生产工单 · 选练</button></div>
   <div class="mes-grid"><section class="panel"><h3>${workMode?'工单进度 · works':'车间数据'}</h3>
   ${workMode?`<p>制造执行系统（MES）记录生产任务和报工进度。works 每行代表一张生产工单。id 是工单号，target 是计划件数，completed 是累计完工件数。</p>
   <p>本练习把完成量达到或超过计划量视为完工。批次记录物料，检验记录质量，两者都不能代替工单进度。排障工单另用于跟踪故障处理。</p>`:
   `<p>在本地 SQLite 中查询。切换 A、B 查看原始记录，每次验收还会用两组扩展工况复核同一条 SQL。另可选「生产工单」练习 works 表。</p>
   <div class="presets">${tables.slice(0,3).map(name=>`<button data-tbl="${name}">${name}</button>`).join('')}</div>`}
   <div id="mesData"></div><div class="actions"><button class="link" data-actmes="toggle">切换数据</button><button class="link" data-actmes="sql">下载建表脚本</button></div>
   <details id="mesTrace" hidden><summary>从 R7 逐跳追踪投料</summary>
    <p>选择一个直接下游，沿一条支路前进。遇到多路汇合时，退回去找另一条路径。两条路径能否到达同一批次？</p>
    <div id="mesPath" aria-live="polite"></div>
    <div id="mesBranches" class="presets"></div>
    <div class="actions"><button class="link" data-actmes="back">退回一层</button><button class="link" data-actmes="restart">从 R7 重走</button></div>
   </details>
   <details><summary>如何复现一次查询？</summary><p>执行后切换样本，可逐一查看 A 和 B 的结果。下载复核脚本，在空白 SQLite 库中运行，可看到当前样本和同一条查询的效果。${workMode?'只有 works 展示同一组工单的先后快照。这里没有工单与批次的关联表。':'扩展工况另外检查长链汇流、历史补录，以及没有检验或没有下游的情况。'}</p></details></section>
   <section class="panel"><h3>${t[0]}</h3>${workMode?'<p>起步查询用 SELECT 选择列，FROM 指定工单表，WHERE 只保留指定工单号的行。</p>':''}<p>${t[1]}</p><small>${workMode?'选练不计分，离开本页后清空选练草稿。':''}列名和行序不限。可修改起步查询，用 Ctrl 或 ⌘ + Enter 执行。</small>
   <textarea id="mesQuery" data-work-order="${workMode}" aria-label="SQL 查询" rows="8" spellcheck="false" maxlength="5000"></textarea>
   <div class="actions"><button class="btn primary sm" data-actmes="run">执行并验收</button><button class="link" data-actmes="init">恢复起步查询</button><button class="link" data-actmes="recall" hidden>载入上次通过的查询</button></div>
   <ul id="mesChecks" aria-label="${workMode?'两张工单快照核对结果':'四组数据验收状态'}"></ul>
   <div id="mesFeedback" role="status"></div><div id="mesResult"></div>
   <div class="actions" id="mesFiles" hidden><button class="link" data-actmes="csv">导出结果</button><button class="link" data-actmes="replay">下载复核脚本</button></div>
   <details><summary>思路提示</summary><p>${t[3]}</p></details>
   <details id="mesShowAnswer"><summary>查看参考查询</summary><div id="mesReference"></div></details></section></div></div>`;
   const box=el('#mesQuery');
   box.value=activeSql();
   box.oninput=()=>{
    dispose();
    if(workMode){workQuery=box.value;clear();return}
    d.queries[d.n]=box.value;
    d.solved[d.n]=false;
    d.needsRetest[d.n]=false;
    persistDraft();clear();
   };
   box.onkeydown=ev=>{if(ev.key==='Enter'&&(ev.ctrlKey||ev.metaKey)){ev.preventDefault();run()}};
   const reference=el('#mesReference');
   el('#mesShowAnswer').ontoggle=e=>{reference.innerHTML=e.target.open?codeBlock(t[4]):''};
   table();clear(true);if(!workMode)persistDraft();
  }
  function table(){
   root.querySelectorAll('[data-tbl]').forEach((b,j)=>b.setAttribute('aria-pressed',j===idx));
   const lot=flagged[source],rows=seeds[source][tables[idx]],indexes=[[0],[1],[0,1],[0]][idx];
   let note='',progress='';
   if(workMode){
    const [id,target,completed]=rows[0];
    const state=completed>=target?'已完工':completed===0?'尚无完工报数':'生产中';
    note=` · ${workTimes[source]}`;
    progress=`<p role="status">${escapeText(id)} · ${completed} / ${target} 件 · ${state}</p>`;
   }
   if(lot){
    const missing=!rows.some(row=>indexes.some(i=>row[i]===lot));
    note=missing?` · 本表没有批次 ${lot} 的记录`:` · 已标出批次 ${lot} 的相关记录`;
   }
   el('#mesData').innerHTML=`<small>${labels[source]} · ${['批次、产线、数量','检验号、批次、分钟、结果','投入批次、产出批次','工单号、计划件数、累计完工件数'][idx]}${note}</small>${progress}`+dbTable(labels[source]+' · '+tables[idx]+' 原始数据',heads[idx],rows,lot,indexes);
   el('[data-actmes=toggle]').textContent='切到'+labels[1-source];
   el('#mesTrace').hidden=idx!==2;
   if(idx===2)trace();
  }
  function branches(){
   return seeds[source].edges.filter(([from,to])=>from===trail.at(-1)&&!trail.includes(to)).map(([,to])=>to);
  }
  function trace(focus=false){
   const last=trail.at(-1),next=branches();
   const junction=seeds[source].edges.filter(([,to])=>to===last).length>1;
   const hint=junction?'这里有多条投料记录。留意查询结果里的重复批次。':!next.length?'本条路径已走到终点。':'';
   el('#mesPath').innerHTML=`<small>${labels[source]} · 已走 ${trail.length-1} 跳</small><strong>${trail.map(escapeText).join(' → ')}</strong>${hint?`<small>${hint}</small>`:''}`;
   el('#mesBranches').innerHTML=next.map(to=>`<button data-nextlot="${escapeText(to)}">前往 ${escapeText(to)}</button>`).join('');
   el('[data-actmes=back]').disabled=trail.length===1;
   el('[data-actmes=restart]').disabled=trail.length===1;
   if(focus)(el('[data-nextlot]')||el('[data-actmes=back]')).focus?.();
  }
  function showResults(){
   const r=results?.[source];
   const lot=flagged[source];
   const note=lot?(r.values.some(row=>row[0]===lot)?` · 复核批次 ${lot}`:` · 缺少批次 ${lot}`):'';
   el('#mesResult').innerHTML=r?`<small>${cached?'上次验收结果':'查询结果'} · ${labels[source]} · ${r.values.length} 行${note}</small>`+dbTable(labels[source]+' · 查询结果',r.columns,r.values,lot):'';
   el('#mesFiles').hidden=!r;
   el('[data-actmes=csv]').disabled=!r;
   el('[data-actmes=replay]').disabled=!r;
  }
  function status(issues=null,example=false){
   if(workMode){
    el('[data-actmes=run]').textContent=worker?'停止':'执行并核对';
    el('[data-actmes=recall]').hidden=true;
    el('#mesChecks').innerHTML=seeds.map((s,j)=>{
     const mark=worker?'运行中':example?'已查询':!issues?'待执行':issues[j]?'待调整':'符合';
     return `<li><span>${labels[j]} · ${workTimes[j]}</span><b>${mark}</b></li>`;
    }).join('');
    return;
   }
   const i=d.n,solved=d.solved[i];
   el(`[data-task="${i}"]`).textContent=(solved?'✓ ':'')+tasks[i][0];
   el('[data-actmes=run]').textContent=worker?'停止':'执行并验收';
   el('[data-actmes=recall]').hidden=!d.proofs[i]||d.proofs[i].sql===d.queries[i];
   el('#mesChecks').innerHTML=labels.map((label,j)=>{
    const mark=worker?'运行中':issues?issues[j]?'需检查':'通过':solved?'通过':'待验收';
    return `<li><span>${label}</span><b class="${mark==='通过'?'oktext':mark==='需检查'?'warntext':''}">${mark}</b></li>`;
   }).join('');
  }
  function notify(text,ok=false){
   const msg=el('#mesFeedback');
   msg.classList.toggle('oktext',ok);
   msg.textContent=text;
  }
  function clear(recall=false){
   if(flagged.length){flagged=[];table()}
   const i=d.n;
   results=!workMode&&recall&&d.solved[i]?d.proofs[i]?.samples:null;
   cached=!!results;
   showResults();status();
   if(workMode)return notify('只核对两张工单快照，不改变三项验收记录。');
   if(cached)return notify('已载入上次通过验收时的结果。可切换 A、B 核对，或再次执行复测。',true);
   if(d.solved[i])return notify('这条查询上次已通过四组数据。再次执行可查看结果。',true);
   if(d.needsRetest[i])return notify('旧版查询已保留。请重新执行，复核新增的两组工况。');
   notify(d.proofs[i]?'当前草稿待验收，已保留上次通过的查询。':'');
  }
  function run(){
   if(worker){dispose();clear(true);notify('已停止本次查询。');return}
   clear();
   const n=d.n,query=activeSql(),dataSets=workMode?seeds:fixtures;
   if(!validSql(query)){notify('请填写一条以 SELECT 或 WITH 开头的查询。');return}
   let pending;
   try{pending=new Worker('runtime/mes-worker.js')}
   catch{notify('无法打开本地数据库，可下载建表脚本在 SQLite 中运行。');return}
   worker=pending;status();notify(workMode?'正在查询两张工单快照…':'正在复核两组公开样本和两组扩展工况…');
   const current=()=>active&&worker===pending&&d.n===n&&activeSql()===query;
   const fail=message=>{
    if(!current())return;
    dispose();
    if(!workMode){d.solved[n]=false;persistDraft()}
    clear();notify(message);
   };
   timer=setTimeout(()=>fail('查询超时。检查连接条件和递归终止条件。'),8000);
   pending.onerror=()=>fail('未能加载 SQLite。请刷新页面后重试。');
   pending.onmessage=({data})=>{
    if(!current())return;
    if(data?.error)return fail('请检查 SQL。'+String(data.error).slice(0,300));
    const responses=data?.res;
    if(!Array.isArray(responses)||responses.length!==dataSets.length||
       !dataSets.every((_,i)=>Array.isArray(responses[i]?.columns)&&responses[i].columns.every(c=>typeof c==='string'&&c.length<=5000)&&Array.isArray(responses[i]?.values)&&
        responses[i].values.every(row=>Array.isArray(row)&&row.length===responses[i].columns.length))){
     return fail(workMode?'未收到两张工单快照的完整结果。请重新执行。':'未收到全部四组有效结果。请重新执行。');
    }
    if(workMode){
     dispose();
     results=responses;
     const checks=responses.map((r,i)=>checkWork(r,seeds[i]));
     const starter=query.trim()===workQueryStart;
     const missed=checks.findIndex(Boolean);
     if(!starter&&missed>=0)source=missed;
     table();showResults();status(checks,starter);
     if(starter)return notify('已查到 WO-101。切换 A、B，对照累计件数。下一步把按编号筛选改成按完成量筛选。');
     if(missed>=0)return notify('SQL 已执行。选练目标仍需调整。'+labels[missed]+' · '+checks[missed]);
     return notify('两张快照的未完工清单都正确。选练不计入三项验收。',true);
    }
    const findings=responses.map((r,i)=>r.columns.length===2?diagnose(r.values,fixtures[i],n):{reason:'期望两列，请按任务中的列顺序返回。'});
    const issues=findings.map(x=>x.reason);
    // 只提示公开样本中的首个问题批次，扩展工况只给排查方向。
    flagged=findings.slice(0,seeds.length).map(x=>x.lot||'');
    const which=issues.findIndex(Boolean),passed=which<0;
    dispose();
    d.solved[n]=passed;d.needsRetest[n]=false;
    if(passed)d.proofs[n]=proof(n,query,responses.slice(0,seeds.length));
    persistDraft();status(issues);
    results=responses.slice(0,seeds.length);
    if(!passed&&which<seeds.length&&source!==which){source=which;trail.length=1}
    table();showResults();
    if(passed)return notify(d.done?'三条查询均已通过四组数据。':'这条查询已通过四组数据。可切换样本核对输出。',true);
    const reason=which<seeds.length?issues[which]:hints[n][which-seeds.length];
    notify(labels[which]+'未通过。'+reason);
   };
   try{pending.postMessage({query,seeds:dataSets.map(seedSql)})}
   catch{fail('无法发送查询，请重试。')}
  }
  function replace(next){
   const box=el('#mesQuery'),old=box.value;
   if(typeof next!=='string'||next===old)return;
   box.value=next;box.oninput();
   const undo=document.createElement('button');
   undo.className='link';undo.textContent='撤销替换';
   undo.onclick=()=>{box.value=old;box.oninput();box.focus?.()};
   el('#mesFeedback').append(undo);
  }
  root.onclick=ev=>{
   const b=ev.target.closest('button');if(!b||b.disabled)return;
   const a=b.dataset.actmes;
   if(a==='work'){
    if(workMode)return;
    dispose();mainSource=source;source=workSource;workMode=true;draw();
    el('[data-actmes=work]').focus?.({preventScroll:true});return;
   }
   if(b.dataset.task!==undefined){
    dispose();
    if(workMode){workSource=source;source=mainSource;workMode=false}
    d.n=+b.dataset.task;draw();
    el(`[data-task="${d.n}"]`).focus?.({preventScroll:true});return;
   }
   if(b.dataset.tbl){idx=tables.indexOf(b.dataset.tbl);table();return}
   if(a==='toggle'){source=1-source;trail.length=1;table();showResults()}
   if(b.dataset.nextlot&&branches().includes(b.dataset.nextlot)){
    trail.push(b.dataset.nextlot);trace(true);return;
   }
   if(a==='back'&&trail.length>1){trail.pop();trace(true);return}
   if(a==='restart'){trail.length=1;trace(true);return}
   if(a==='sql')download('制造追溯_'+(source?'B':'A')+'.sql',seedSql(seeds[source]));
   if(a==='run')run();
   if(a==='init')replace(activeTask()[2]);
   if(a==='recall'&&!workMode)replace(d.proofs[d.n]?.sql);
   const r=results?.[source];
   const file='制造追溯_'+activeTask()[0]+'_'+(source?'B':'A');
   if(a==='csv'&&r)csvFile(file+'.csv',r.columns,r.values);
   if(a==='replay'&&r)download(file+'.sql','-- 在空白 SQLite 数据库中执行\n'+seedSql(seeds[source])+'\nPRAGMA query_only=ON;\n'+activeSql().trim()+'\n;\n');
  };
  draw();return ()=>{active=false;dispose();root.onclick=null};
 }
 return {id:'mes',track:'industrial',title:'MES 生产批次追溯',brief:'用 SQL 找出漏检批次、确定复检结果，再沿投料关系追踪问题原料。还可选练生产工单，查出未完工的任务。',labTitle:'车间 SQL 查询台',minutes:24,skills:['SQLite','窗口函数','递归查询'],sources,lessons,mount,clean,seeds,seedSql,tasks,workTask,grade,currentPass,restorePass};
})();

