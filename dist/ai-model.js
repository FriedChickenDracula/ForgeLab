'use strict';
window.AIModel=(()=>{
 const sources=[
  {name:'scikit-learn · 最近邻分类',url:'https://scikit-learn.org/stable/modules/neighbors.html#nearest-neighbors-classification',guide:'读第 1.6.2 节，理解为什么 kNN 训练时存储样本，预测时才比较距离和投票。'},
  {name:'scikit-learn · 分组交叉验证',url:'https://scikit-learn.org/stable/modules/cross_validation.html#group-k-fold',guide:'看 Group K-fold 示意图，把示例中的同一对象换成同一批设备读数。'},
  {name:'scikit-learn · 数据泄漏',url:'https://scikit-learn.org/stable/common_pitfalls.html#data-leakage',guide:'对照预处理示例，检查每一折的均值、标准差从哪部分数据计算。'},
  {name:'Google 机器学习速成课 · 分类指标',url:'https://developers.google.com/machine-learning/crash-course/classification/accuracy-precision-recall?hl=zh-cn',guide:'分别计算召回率与精确率，看看错报和漏检影响的是哪个分母。'},
  {name:'scikit-learn · 调整分类阈值',url:'https://scikit-learn.org/stable/modules/classification_threshold.html',guide:'读第 3.3 节的阈值示例，理解为什么固定邻居后仍能改变报警决策。'}
 ];
 const features=[
  {id:'vib',name:'振动 RMS',unit:'mm/s',min:0,max:12,step:.01},
  {id:'rise',name:'轴承温升',unit:'°C',min:0,max:80,step:.1},
  {id:'amps',name:'电流',unit:'A',min:0,max:25,step:.1},
  {id:'rpm',name:'转速',unit:'rpm',min:0,max:3000,step:1},
  {id:'air',name:'环境温度',unit:'°C',min:0,max:60,step:.1}
 ];
 const ids=features.map(f=>f.id), ks=[3,5,7,9,11,15], seed=202612;
 const pct=v=>v==null?'—':(100*v).toFixed(1)+'%';
 const names=c=>features.filter(f=>c.ids.includes(f.id)).map(f=>f.name).join('、');
 const describe=c=>`${names(c)} · k = ${c.k} · 阈值 ${c.cut}%`;
 const leakage={ids:['rpm','air'],k:3,cut:50};
 const defaults={ids:['vib'],k:5,cut:50};
 const samples=[
  {vib:1.92,rise:14.3,amps:5.2,rpm:1340,air:23.4},
  {vib:4.12,rise:27.5,amps:6.9,rpm:1610,air:28.5},
  {vib:3.18,rise:19.4,amps:8.7,rpm:1830,air:25.6}
 ];
 // 每折验证 12 批，每批连续采 8 个窗口。盲测批次独立留出。
 function generate(seedValue=seed){
  let state=seedValue>>>0;
  const rand=()=>((state=(Math.imul(1664525,state)+1013904223)>>>0)/4294967296);
  const noise=()=>rand()+rand()+rand()+rand()+rand()+rand()-3;
  const round=(v,d=1)=>Number(v.toFixed(d));
  function shuffle(a){
   for(let i=a.length-1;i>0;i--){
    const j=Math.floor(rand()*(i+1));
    [a[i],a[j]]=[a[j],a[i]];
   }
   return a;
  }
  const out=[];
  for(let fold=0;fold<5;fold++){
   const labels=shuffle([1,1,1,1,0,0,0,0,0,0,0,0]);
   for(let i=0;i<12;i++){
    const batch='B'+String(12*fold+i+1).padStart(2,'0');
    const y=labels[i], speed=rand()*2-1, load=.7*noise()+.4*speed;
    const rpm=1520+420*speed, air=26+rand()*12-6;
    const vibration=2.2+.58*load+1.21*y+.52*noise();
    const heat=16+3.4*load+7.6*y+3.45*noise();
    const amps=6.2+1.65*load+.35*y+.53*noise();
    const rowFolds=shuffle([0,0,1,1,2,2,3,3]);
    for(let j=0;j<8;j++){
     out.push({id:`${batch}-${j+1}`,batch,fold,rowFold:rowFolds[j],y,
      vib:round(vibration+.44*noise(),2),rise:round(heat+2.5*noise()),amps:round(amps+.45*noise()),
      rpm:round(rpm+5*noise(),0),air:round(air+.22*noise())});
    }
   }
  }
  return out;
 }
 const resolution=Object.fromEntries(features.map(f=>[f.id,Math.round(1/f.step)]));
 // Convert only values on the displayed measurement grid. Do not round arbitrary probe inputs.
 function ticks(x,scale){
   const raw=x*scale,n=Math.round(raw);
   return Math.abs(raw-n)<=Number.EPSILON*Math.max(1,Math.abs(raw))*2?n:raw;
 }
 const data=generate(), dev=data.filter(d=>d.fold!==4), hold=data.filter(d=>d.fold===4);
 // 标准化仅拟合当前训练折。常量列的尺度回退到 1。
 function fit(train,c){
  const stats=c.ids.map(id=>{
   const mean=train.reduce((s,r)=>s+r[id],0)/train.length;
   const sd=Math.sqrt(train.reduce((s,r)=>s+(r[id]-mean)**2,0)/train.length)||1;
   return {id,mean,sd};
  });
  // 用仪表最小单位作差，保证 2.92 左右的 2.91 和 2.93 在浮点运算中仍然等距。
  const scales=stats.map(({id})=>resolution[id]||1);
  const transform=r=>stats.map(({id},j)=>ticks(r[id],scales[j]));
  const vectors=train.map(transform);
  function predict(row){
   const x=transform(row), neighbors=[];
   for(let i=0;i<train.length;i++){
    let d=0;
    for(let j=0;j<x.length;j++) d+=((x[j]-vectors[i][j])/scales[j]/stats[j].sd)**2;
    if(neighbors.length===c.k && neighbors[c.k-1].d2<=d)continue;
    let p=neighbors.length;
    while(p>0 && neighbors[p-1].d2>d)p--;
    neighbors.splice(p,0,{row:train[i],d2:d,distance:Math.sqrt(d)});
    if(neighbors.length>c.k)neighbors.pop();
   }
   const votes=neighbors.reduce((s,n)=>s+n.row.y,0);
   return {row,votes,alarm:Number(100*votes>=c.cut*neighbors.length),neighbors};
  }
  return {stats,predict};
 }
 function summarize(rows){
  const m={tn:0,fp:0,fn:0,tp:0};
  for(const r of rows)m[cell(r)]++;
  return {...m,rows,accuracy:(m.tp+m.tn)/rows.length,
   precision:m.tp+m.fp?m.tp/(m.tp+m.fp):null,
   recall:m.tp+m.fn?m.tp/(m.tp+m.fn):null};
 }
 const cell=({row,alarm})=>row.y?(alarm?'tp':'fn'):(alarm?'fp':'tn');
 function validate(c,mode='group'){
  const key=mode==='row'?'rowFold':'fold', rows=[];
  for(let i=0;i<4;i++){
   const model=fit(dev.filter(r=>r[key]!==i),c);
   for(const r of dev)if(r[key]===i)rows.push(model.predict(r));
  }
  return summarize(rows);
 }
 function blind(c){
  const model=fit(dev,c);
  return summarize(hold.map(model.predict));
 }


 const cache=new Map();
 function result(c,mode='group'){
  const key=JSON.stringify([mode,c.ids,c.k,c.cut]);
  if(!cache.has(key)){
   if(cache.size>=6)cache.delete(cache.keys().next().value);
   cache.set(key,mode==='blind'?blind(c):validate(c,mode));
  }
  return cache.get(key);
 }
 const cuts=Array.from({length:17},(_,i)=>10+5*i);
 // Re-score only the validation votes. This preview never reads labels from the holdout.
 function sweep(m,k){
  const buckets=[];
  for(const cut of cuts){
   const needed=Math.ceil(k*cut/100);
   if(buckets.at(-1)?.needed===needed){buckets.at(-1).end=cut;continue}
   let fp=0,fn=0;
   for(const {row,votes} of m.rows){
    if(votes>=needed){if(!row.y)fp++}else if(row.y)fn++;
   }
   buckets.push({cut,end:cut,needed,fp,fn});
  }
  return buckets;
 }
 // Compare validation outcomes only. Costs never override the two acceptance limits.
 function compareCosts(rows,weight){
   if(![1,4,10].includes(weight))throw new RangeError('unknown miss cost');
   const costs=rows.map(r=>r.fp+r.fn*weight);
   const min=Math.min(...costs);
   return rows.map((r,i)=>({...r,loss:costs[i],best:costs[i]===min}));
 }
 function correction(r,k){
   const fixes=cuts.filter(cut=>Number(100*r.votes>=cut*k)===r.row.y);
   if(!fixes.length)return {direction:'model',cut:null};
   return r.row.y?{direction:'down',cut:fixes.at(-1)}:{direction:'up',cut:fixes[0]};
 }
 const meets=m=>m.fn<=8 && m.fp<=14;
 const same=(a,b)=>a && b && a.k===b.k && a.cut===b.cut && a.ids.join()===b.ids.join();
 function config(c){
  const selected=Array.isArray(c?.ids)?ids.filter(id=>c.ids.includes(id)):[];
  return selected.length && ks.includes(c.k) && Number.isInteger(c.cut) && c.cut>=10 && c.cut<=90 && c.cut%5===0 ? {ids:selected,k:c.k,cut:c.cut}:null;
 }
 function validInput(input){
  return features.every(f=>Number.isFinite(input?.[f.id]) && input[f.id]>=f.min && input[f.id]<=f.max);
 }
 function clean(raw){
  if(!raw || typeof raw!=='object' || Array.isArray(raw))return null;
  const mode=raw.mode==='group'?'group':'row';
  const understood=raw.compared===true && raw.choice===1;
  const trained=understood?config(raw.trained):null;
  const setup=config(raw.setup)||trained||config(defaults);
  const active=trained && same(setup,trained);
  const checked=active && typeof raw.errorId==='string'?result(trained).rows.find(r=>r.row.id===raw.errorId && r.row.y!==r.alarm):null;
  const errorId=checked?.row.id||'';
  const direction=checked && ['down','up','model'].includes(raw.direction)?raw.direction:'';
  const passed=!!(checked && meets(result(trained)) && direction===correction(checked,trained.k).direction);
  const valid=validInput(raw.input);
  const input=valid?Object.fromEntries(ids.map(id=>[id,raw.input[id]])):{...samples[2]};
  const ran=passed && valid && raw.ran===true;
  const decision=ran && [0,1].includes(raw.decision)?raw.decision:null;
  const ready=ran && decision===fit(dev,trained).predict(input).alarm;
  const done=ready && raw.sealed===true;
  const stage=raw.stage===2 && passed ? 2 : understood && [1,2].includes(raw.stage)?1:0;
  let summary='';
  if(done){
   const v=result(trained),m=result(trained,'blind');
   summary=`kNN 设备诊断 · ${describe(trained)}。按批四折验证漏检 ${v.fn}、误报 ${v.fp}。独立测试 12 批 96 个窗口，召回率 ${pct(m.recall)}，漏检 ${m.fn}、误报 ${m.fp}。`;
  }
  return {stage,mode,compared:mode==='group'||raw.compared===true,choice:understood?1:null,
   trained,setup,prior:trained?config(raw.prior):null,errorId,direction,input,ran,decision,
   passed,ready,sealed:done,done,summary};
 }
 // Include only synthetic rows from the lesson. Holdout batches stay hidden before the final test.
 function reproduce(settings,sealed=false){
  const c=config(settings);
  if(!c)throw new Error('缺少有效模型参数');
  const counts=m=>[m.tp,m.fn,m.fp,m.tn];
  const rows=(sealed?data:dev).map(r=>[r.id,r.batch,r.fold,r.y,...ids.map(id=>r[id])]);
  return `# -*- coding: utf-8 -*-
"""工栈 ForgeLab | kNN 电机故障诊断 | ${sealed?'按批验证与盲测复核':'按批验证'}

直接使用 Python 3.10+ 运行本文件，无需下载数据或安装依赖。
全部是教学合成样本，生成种子为 ${seed}。
第 1 步，核对输出的四项计数。顺序为 TP、FN、FP、TN。
第 2 步，保留原始文件，复制一份，尝试改变特征或者 k。
第 3 步，用开发集的邻居票数解释一项漏检或误报。
${sealed?'最后 12 批已经看过结果，请勿再用来挑参数。':'此文件只有前 48 批开发数据，不含留出的 12 批。'}
"""

from math import ceil, sqrt
from typing import NamedTuple


class Sample(NamedTuple):
    name: str
    batch: str
    fold: int
    y: int  # 检修标签，1 表示故障
    vib: float
    rise: float
    amps: float
    rpm: float
    air: float


# 仅使用传感器列。批号、验证折、真实标签不参与距离计算。
RESOLUTION = ${JSON.stringify(resolution)}
COLUMNS = ${JSON.stringify(c.ids)}
K = ${c.k}
THRESHOLD = ${c.cut}


def train(pool, columns, k):
    """只在当前训练折求总体标准差，常量列用尺度 1 处理。"""
    n = len(pool)
    if not 1 <= k <= n or not columns or any(f not in RESOLUTION for f in columns):
        raise ValueError("检查特征名和 k")
    scales = []
    for f in columns:
        values = [getattr(r, f) for r in pool]
        mean = sum(values) / n
        sd = sqrt(sum((x - mean) ** 2 for x in values) / n) or 1
        scales.append(sd)

    def ticks(r):
        return [round(getattr(r, f) * RESOLUTION[f]) for f in columns]

    vectors = [ticks(r) for r in pool]

    def predict(row, cut):
        here = ticks(row)

        def distance_squared(i):
            # 先按仪表最小刻度作差，均值在两个 z 分数相减时抵消。
            total = 0.0
            for j, f in enumerate(columns):
                delta = (here[j] - vectors[i][j]) / RESOLUTION[f]
                total += (delta / scales[j]) ** 2
            return total

        # 稳定排序在距离相同时保留训练表原顺序。
        order = sorted(range(n), key=distance_squared)[:k]
        votes = sum(pool[i].y for i in order)
        alarm = int(100 * votes >= cut * k)
        return alarm, votes, [pool[i].name for i in order]

    return predict


def evaluate(pool, targets):
    if {r.batch for r in pool} & {r.batch for r in targets}:
        raise ValueError("同一批次同时出现在训练和评估数据中")
    predict = train(pool, COLUMNS, K)
    return [(r, *predict(r, THRESHOLD)) for r in targets]


def describe(name, results, expected):
    counts = [0, 0, 0, 0]
    for row, alarm, _, _ in results:
        counts[2 * (1 - row.y) + (1 - alarm)] += 1
    print(name, "TP、FN、FP、TN", counts)
    print("与原始实验一致" if counts == expected else f"原始记录为 {expected}，检查修改项")
    tp, fn, fp, tn = counts
    print(f"召回率 {tp / (tp + fn):.1%}  准确率 {(tp + tn) / len(results):.1%}")
    print("精确率", f"{tp / (tp + fp):.1%}" if tp + fp else "无报警")
    for row, alarm, votes, neighbors in results:
        if row.y != alarm:
            print("首个错例", row.name, "故障票", votes, "真实标签", row.y, "邻居", neighbors)
            break


def main():
    dev = [r for r in SAMPLES if r.fold < 4]
    print("特征", COLUMNS, "k", K, "阈值", THRESHOLD, "最低故障票", ceil(K * THRESHOLD / 100))
    results = []
    for fold in range(4):
        train_rows = [r for r in dev if r.fold != fold]
        validation = [r for r in dev if r.fold == fold]
        results.extend(evaluate(train_rows, validation))
    describe("按批四折", results, ${JSON.stringify(counts(result(c)))})
${sealed?`    test = [r for r in SAMPLES if r.fold == 4]
    if (COLUMNS, K, THRESHOLD) == (${JSON.stringify(c.ids)}, ${c.k}, ${c.cut}):
        describe("盲测复核", evaluate(dev, test), ${JSON.stringify(counts(result(c,'blind')))})
    else:
        print("参数已修改，仅汇报开发集结果。")
`:''}

# 样本、批次、验证折、标签、振动、温升、电流、转速、环境温度。
SAMPLES = [
${rows.map(r=>'    Sample('+JSON.stringify(r).slice(1,-1)+'),').join('\n')}
]


if __name__ == "__main__":
    main()
`;
 }
 const label=y=>y?'故障':'正常';
 const action=y=>y?'报警':'不报警';
 const format=v=>v.toFixed(3);
 const inputsHeader=features.map(f=>`${f.name} (${f.unit})`);
 function exportRows(c,mode){
  const m=result(c,mode);
  const columns=['划分方式','验证折','样本','批次',...inputsHeader,'实际','模型判定','故障票','k','阈值 (%)','特征','邻居编号'];
  const rows=m.rows.map(r=>[mode==='group'?'按批':'逐行',1+r.row[mode==='group'?'fold':'rowFold'],r.row.id,r.row.batch,
   ...ids.map(id=>r.row[id]),label(r.row.y),action(r.alarm),r.votes,c.k,c.cut,names(c),r.neighbors.map(n=>n.row.id).join(' ')]);
  csvFile(`设备诊断_${mode==='group'?'按批':'逐行'}验证.csv`,columns,rows);
 }

 function mount(root,draft,save){

  let weight=null;
  let d=clean(draft)||clean({}), filter='', note='', hint='';
  const q=s=>root.querySelector(s);
  const btn=(key,title,active=false,extra='')=>`<button type="button" data-aim="${key}" class="aim-choice" aria-pressed="${active}" ${extra}>${title}</button>`;
  const primary=(key,title,disabled=false)=>`<button type="button" class="btn primary sm" data-aim="${key}" ${disabled?'disabled':''}>${title}</button>`;
  const exp=(key,title='导出验证 CSV')=>`<button type="button" data-aim="${key}" class="aim-link">${title}</button>`;
  const help=(title,content)=>`<details><summary>${title}</summary><p>${content}</p></details>`;
  const status=()=>`<div class="aim-notice${hint?' aim-warn':''}" role="status">${hint||note}</div>`;
  const stat=(title,value)=>`<div><small>${title}</small><strong>${value}</strong></div>`;
  function metrics(m){
   return `<div class="aim-stats">${stat('召回率',pct(m.recall))}${stat('精确率',pct(m.precision))}${stat('准确率',pct(m.accuracy))}</div>`;
  }
  function nearby(r,c){
   const fs=features.filter(f=>c.ids.includes(f.id));
   function row(n,s,dist){
    return `<tr><td>${n}</td><td>${dist}</td>${fs.map(f=>`<td>${s[f.id]}</td>`).join('')}<td class="${s.y?'aim-orange':'aim-blue'}">${s.y==null?'未知':label(s.y)}</td></tr>`;
   }
   return `<div class="aim-scroll" role="region" tabindex="0" aria-label="邻居距离和读数表"><table><thead><tr><th>样本</th><th>距离</th>${fs.map(f=>`<th>${f.name}<br><small>${f.unit}</small></th>`).join('')}<th>检修</th></tr></thead><tbody>
    ${row(r.row.id||'新样本',r.row,'—')}
    ${r.neighbors.map(n=>row(n.row.id,n.row,format(n.distance))).join('')}</tbody></table></div>`;
  }
  function split(){
   const row=result(leakage,'row'),group=result(leakage), isRow=d.mode==='row';
   const r=(isRow?row:group).rows.find(r=>r.row.id==='B23-1');
   const key=isRow?'rowFold':'fold';
   const groups=['B23','B35','B15'];
   const board=groups.map(b=>`<div class="aim-batch"><b>${b}</b>${dev.filter(s=>s.batch===b).map(s=>{
    const train=s[key]!==r.row[key], nearby=r.neighbors.some(n=>n.row.id===s.id);
    return `<i title="${s.id} · ${train?'训练':'验证'}" class="${train?'train':'val'}${nearby?' near':''}${s.id===r.row.id?' aim-target':''}">${s.id.slice(-1)}</i>`;
   }).join('')}</div>`).join('');
   const score=(mode,m,title)=>`<button type="button" data-aim="mode-${mode}" class="aim-method" aria-pressed="${d.mode===mode}"><span>${title}</span><strong>${pct(m.accuracy)}</strong><small>准确率 · ${m.tp+m.tn} / 384</small><small>漏检 ${m.fn}　误报 ${m.fp}</small></button>`;
   return `<div class="aim-grid">
    <section><h3>为什么换一批设备，分数就变了？</h3>
    <p>用转速和环境温度找 3 个近邻，至少 2 票故障就报警。切换划分方式，追踪同一个故障窗口 <b>B23-1</b>。</p>
    <div class="aim-methods">${score('row',row,'逐行划分')}${score('group',group,'整批划分')}</div>
    <div class="aim-head"><h4>第 ${r.row[key]+1} 折 · 部分批次</h4><small>每格 1 个窗口</small></div>
    <div class="aim-batches">${board}</div>
    <div class="aim-legend"><span>训练</span><span>验证</span><span>当前样本</span><span>最近邻</span></div>
    <p>${isRow?'每批 6 个训练、2 个验证。B23-1 的三个邻居都来自 B23。':'同一批的 8 个窗口一起验证。训练集中没有 B23，最近邻来自 B35。'}</p>
    <div class="aim-head"><h4>${r.votes} / 3 票故障 · ${action(r.alarm)}</h4>${exp('export-split')}</div>
    ${nearby(r,leakage)}
    </section>
    <section><h3>先判断哪种分数可信</h3><p>模拟电机检修。每批连续采 8 个窗口，检修标签相同，传感器有噪声。目标是识别<b>从没见过的新批次</b>。</p>
    <div class="aim-strip"><span>开发 · 48 批</span><span>留测 · 12 批</span></div>
    <p>开发集分成四折，轮流用 288 个窗口训练、96 个验证，每个窗口只被验证一次。最后 12 批封存到盲测。</p>
    <h4>逐行划分的高分最可能来自哪里？</h4>
    <div class="aim-options">${['转速能单独确定所有轴承故障','同一批的数据同时进入训练与验证','逐行划分用了更多训练样本'].map((text,i)=>btn('answer-'+i,text,d.choice===i,d.compared?'':'disabled')).join('')}</div>
    ${!d.compared?'<p class="aim-tip">先点「整批划分」，比较邻居的批次号。</p>':''}
    ${help('提示 · 观察批内相似性','同一批窗口相隔很短，转速和环境温度相近。把同一批的相邻窗口放到训练集里，模型就能借用这一批的检修标签。')}
    ${d.choice===1?'<p class="aim-ok">判断正确。逐行验证测到了同批复现能力，下一步按整批评估。</p>':''}
    ${status()}${d.choice===1?primary('step-1','进入训练与调参'):''}
    </section>
   </div>`;
  }


  const cells={tn:'正确放行',fp:'误报',fn:'漏检',tp:'正确检出'};
  function matrix(m,interactive){
   const box=k=>{
    const contents=`<strong>${m[k]}</strong><span>${cells[k]}</span>`;
    const css=`class="aim-square ${k==='fn'||k==='fp'?'aim-bad':'aim-good'}"`;
    return interactive?`<button type="button" ${css} data-aim="cell-${k}" aria-pressed="${filter===k}">${contents}</button>`:`<div ${css}>${contents}</div>`;
   };
   return `<div class="aim-matrix"><span>检修 ↓</span><span>不报警</span><span>报警</span><span>正常</span>${box('tn')}${box('fp')}<span>故障</span>${box('fn')}${box('tp')}</div>`;
  }
  function auditFeedback(r,k){
    const fix=correction(r,k),ok=d.direction===fix.direction;
    const reason=fix.direction==='model'
      ?`本例故障票占比是 ${pct(r.votes/k)}。10% 到 90% 的所有可选阈值都会保留这次${cells[cell(r)]}。要改变判定，需要改变邻居构成，例如检查特征或 k。`
      :`当前投票是 ${r.votes}/${k}，占 ${pct(r.votes/k)}。把阈值${fix.direction==='up'?'上调':'下调'}到 ${fix.cut}% 就能改变这个窗口的判定。再看开发集的其他窗口，检查另一种错误有没有增加。`;
    return `<p class="${ok?'aim-ok':'aim-orange'}">${ok?'判断正确。'+reason:'再想想。报警需要达到阈值。先用最低的 10% 和最高的 90% 各判断一次，再想哪种变化能纠正这个窗口。'}</p>`;
  }
  function sweepView(m,c){
    const rows=sweep(m,c.k);
    const ranked=weight===null?null:compareCosts(rows,weight);
    const compare=`<div class="aim-weight"><h4>漏检一次，值得多处理多少误报？</h4>
     <p>假定误报一次损失 1 点。先预测损失最低的是哪一行，再选每次漏检的损失，比较不同情景。</p>
     <div role="group" aria-label="一次漏检的损失">${[1,4,10].map(n=>btn('loss-'+n,n+' 点',weight===n)).join('')}</div>
     <p role="status">${ranked?`总损失 = 漏检数 × ${weight} + 误报数。最低 ${ranked.find(x=>x.best).loss} 点，共 ${ranked.filter(x=>x.best).length} 种投票规则。`: '当前只显示错误次数。'}</p></div>`;
    return `<details class="aim-sweep">
      <summary>保持邻居不变，比较 17 个报警阈值</summary>
      <p>用同一批验证结果重新数票。每 5 个百分点一档，相同最低票数的档位合并展示。带回一个阈值后，点「训练并验证」更新本轮记录。</p>
      ${compare}
      <div class="aim-scroll" role="region" tabindex="0" aria-label="不同阈值对应的漏检和误报数及模拟损失">
      <table><thead><tr><th>报警阈值</th><th>最低票数</th><th>漏检</th><th>误报</th>${ranked?'<th>总损失</th>':''}<th>操作</th></tr></thead>
      <tbody>${(ranked||rows).map(r=>{
        const active=c.cut>=r.cut&&c.cut<=r.end,next=c.cut<r.cut?r.cut:r.end;
        return `<tr class="${active?'aim-used':''}"><td>${r.end===r.cut?r.cut:r.cut+'–'+r.end}%</td><td>${r.needed} / ${c.k}</td><td class="${r.fn>8?'aim-orange':'aim-ok'}">${r.fn}</td><td class="${r.fp>14?'aim-orange':'aim-ok'}">${r.fp}</td>${ranked?`<td>${r.loss}${r.best?' <b class="aim-blue">最低</b>':''}</td>`:''}<td>${active?'本轮':d.done?'已锁定':exp('adopt-'+next,`试 ${next}%`)}</td></tr>`;
      }).join('')}</tbody></table></div>
      <p>损失仅用于比较按批四折验证的 384 个窗口。最低损失的方案仍需分别满足漏检和误报限制。切换损失不修改训练记录或盲测结果。</p>
    </details>`;
  }
  function audit(m){
   const r0=m.rows.find(r=>r.row.id===d.errorId);
   if(!filter && r0)filter=cell(r0);
   if(!filter)return '<p class="aim-tip">点击混淆矩阵中的「漏检」或「误报」，查看错例并回答问题。</p>';
   const rows=m.rows.filter(r=>cell(r)===filter);
   const r=rows.find(s=>s===r0)||rows[0];
   if(!r)return `<p>当前没有${cells[filter]}样本。</p>`;
   const wrong=r.row.y!==r.alarm;
   const selected=r===r0;
   return `<div class="aim-head"><h4>${cells[filter]} · ${rows.length} 个窗口</h4>
    <select aria-label="查看验证样本" data-ai-select="error">${rows.map(s=>`<option value="${s.row.id}" ${r===s?'selected':''}>${s.row.id} · ${s.votes} 票故障</option>`).join('')}</select></div>
    <p>第 ${r.row.fold+1} 折 · 实际${label(r.row.y)}，${r.votes}/${d.trained.k} 票故障，模型${action(r.alarm)}。</p>
    ${nearby(r,d.trained)}
    ${wrong?`<h4>固定邻居，怎样纠正这一个${cells[filter]}窗口？阈值可选 10% 到 90%。</h4>
    <div class="aim-options aim-inline">${btn('dir-up','上调阈值',selected && d.direction==='up')}${btn('dir-down','下调阈值',selected && d.direction==='down')}${btn('dir-model','仅靠阈值无法纠正',selected && d.direction==='model')}</div>
    ${selected && d.direction?auditFeedback(r,d.trained.k):''}`:'<p>这是一次正确判断。选择漏检或误报，继续分析。</p>'}`;
  }
  function threshold(c){
   return `故障票占比 ≥ ${c.cut}% 就报警，即 ${c.k} 票中至少 ${Math.ceil(c.k*c.cut/100)} 票故障。`;
  }
  function train(){
   const c=d.setup, m=d.trained && result(d.trained);
   const active=same(c,d.trained);
   const old=d.prior && result(d.prior);
   const delta=v=>v>0?'+'+v:String(v);
   return `<div class="aim-grid aim-fit">
    <section><h3>训练 k 近邻分类器</h3>
    <p>振动和温升都会随负载变化。电流能部分反映负载。试试哪些读数组合能分辨重载和故障。</p>
    <h4>选择传感器特征</h4>
    <div class="aim-features">${features.map(f=>`<label><input type="checkbox" data-ai-id="${f.id}" ${c.ids.includes(f.id)?'checked':''} ${d.done?'disabled':''}><span>${f.name}</span><small>${f.unit}</small></label>`).join('')}</div>
    <div class="aim-controls">
     <label>邻居数 k<select data-ai-select="k" ${d.done?'disabled':''}>${ks.map(k=>`<option ${k===c.k?'selected':''}>${k}</option>`).join('')}</select></label>
     <label>报警阈值<select data-ai-select="cut" ${d.done?'disabled':''}>${Array.from({length:17},(_,i)=>10+i*5).map(v=>`<option value="${v}" ${v===c.cut?'selected':''}>${v}%</option>`).join('')}</select></label>
    </div>
    <p>${threshold(c)}</p>
    <div class="aim-head">${primary('run',d.done?'参数已锁定':'训练并验证',d.done)}${!d.done?exp('reset','初始参数'):''}</div>
    ${help('训练时，程序做了什么？','kNN 把带标签的数据存在本机内存。每折只用 36 批训练数据计算各列均值 μ 和总体标准差 σ，以 z = (读数 − μ) / σ 同步转换训练和验证数据。计算每列 z 值之差的平方和，再开方得到欧氏距离。最近的 k 个窗口每个投一票，同距按训练集原顺序取。比较前先把测量值换成仪表最小刻度，例如 2.91、2.92、2.93 转成 291、292、293，避免舍入影响等距排序。')}
    ${help('提示 1 · 先固定阈值','先以振动为基准，再增加温升和电流。比较漏检、误报变化。无关特征同样会进入距离计算。')}
    ${help('提示 2 · 调整最低票数','漏检过多时尝试降低阈值。k 较小时，多个阈值可能对应相同的最低票数。试着将 k 调到 7，再让 3 张故障票就能触发报警。')}
    </section>
    <section><div class="aim-head"><h3>按批四折验证</h3>${active?exp('export-dev'):''}</div>
    <p class="aim-targets">384 个窗口 · <b>漏检 ≤ 8</b>，<b>误报 ≤ 14</b></p>
    ${!active?`<p class="aim-tip">${m?'配置已修改，请重新训练以查看本轮结果。':'先点「训练并验证」，记录单特征基准，再逐个改变条件。'}</p>
     <div class="aim-lesson"><h4>为什么要同时约束两种错误？</h4><p>128 个故障窗口中，漏检 8 个意味着至少检出 120 个，召回率至少 93.75%。若一律报警，虽能抓到全部故障，却会制造 256 次误报。</p></div>`:`
     ${metrics(m)}${matrix(m,!d.done)}
     <details><summary>用 Python 复现这次验证</summary>
     <p>下载一个包含 384 个开发样本、四折划分和本轮参数的脚本。用 Python 3.10 或更新版本直接运行，检查漏检和误报数是否一致。无需安装第三方库。</p>
     ${exp('export-python','下载开发集与复现脚本 .py')}</details>
     ${sweepView(m,c)}
     <p class="${meets(m)?'aim-ok':'aim-orange'}">${meets(m)?'两项指标都已达标。':`${m.fn>8?'漏检需再少 '+(m.fn-8)+' 个。':''}${m.fp>14?'误报需再少 '+(m.fp-14)+' 个。':''}`}</p>
     ${old?`<p>对比上轮（${describe(d.prior)}），漏检 ${delta(m.fn-old.fn)}，误报 ${delta(m.fp-old.fp)}。</p>`:''}
     ${help('指标怎么算？',`召回率 = 检出 / 实际故障 = ${m.tp} / ${m.tp+m.fn}。精确率 = 检出 / 总报警 = ${m.tp} / ${m.tp+m.fp}（无报警时记作 —）。准确率 = 正确判断 / 全部 = ${m.tn+m.tp} / 384。`)}
     ${!d.done?audit(m):'<p>已经完成盲测。本轮参数和结果保留用于复核。</p>'}`}
    ${status()}${d.passed?primary('step-2',d.done?'查看盲测结果':'进入试判与盲测'):''}</section></div>`;
  }


  function report(){
   const m=result(d.trained,'blind'),v=result(d.trained);
   const gap=(m.recall-v.recall)*100;
   return `<section><div class="aim-head"><h3>盲测完成 · 12 批</h3>${exp('export-report','导出报告 CSV')}</div>
    ${metrics(m)}${matrix(m,false)}
    <p>共 ${m.tp+m.fn} 个故障窗口，检出 ${m.tp} 个。相比四折验证，召回率${gap===0?'没有变化':(gap>0?'上升':'下降')+' '+Math.abs(gap).toFixed(1)+' 个百分点'}。</p>
    <p>同批窗口彼此相关，96 个窗口只代表 12 批。保留本次结果，若要继续调参并独立评估，还需另采新批次。</p>
    <div class="aim-head">${exp('export-full','下载完整复现脚本 .py')}</div><p>脚本包含 480 个模拟窗口、训练参数、验证折和盲测结果，使用 Python 3.10+ 直接运行。修改模型参数后，只报告开发集指标。</p>
    <p class="aim-ok">已完成三个挑战 · ${describe(d.trained)}</p>
    </section>`;
  }
  function infer(){
   const c=d.trained, model=fit(dev,c);
   const sample=probe||d.input, r=model.predict(sample);
   const active=d.done?probeRan:d.ran;
   const ranges=model.stats.map(({id,mean,sd})=>({id,mean,sd,lo:Math.min(...dev.map(s=>s[id])),hi:Math.max(...dev.map(s=>s[id]))}));
   const outside=ranges.some(({id,lo,hi})=>sample[id]<lo || sample[id]>hi);
   return `<div class="aim-grid aim-fit">
    <section><h3>给新窗口做一次推理</h3><p>${describe(c)}。用全部 48 批开发数据重新拟合。${threshold(c)}</p>
    <div class="aim-options aim-inline">${['A','B','C'].map((x,i)=>btn('sample-'+i,'样本 '+x,ids.every(id=>sample[id]===samples[i][id]))).join('')}</div>
    <div class="aim-probe">${features.filter(f=>c.ids.includes(f.id)).map(f=>`<label>${f.name} <small>(${f.unit})</small><input type="number" required data-ai-field="${f.id}" min="${f.min}" max="${f.max}" step="${f.step}" value="${sample[f.id]}"></label>`).join('')}</div>
    ${primary('predict','运行推理')}
    ${help('提示 · 核对故障票数','在邻居表的检修列数出故障票。票数除以 k 得到投票占比。达到阈值时报警，这个占比不能直接当作真实故障概率。')}
    ${status()}
    <div class="aim-output" ${!active?'hidden':''}>
     <h4>故障 ${r.votes} 票 · 正常 ${c.k-r.votes} 票</h4>
     <div class="aim-votes">${r.neighbors.map(n=>`<i class="${n.row.y?'bad':''}" title="${n.row.id} · ${label(n.row.y)}"></i>`).join('')}</div>
     ${outside?'<p class="aim-orange">有读数超出训练范围。模型仍会给出近邻，请谨慎解读。</p>':''}
     ${d.done?`<p>模型${action(r.alarm)}。试判不改变已锁定的盲测结果。</p>`:`<p>按当前阈值，该样本应如何判定？</p>
      <div class="aim-options aim-inline">${btn('vote-1','报警',d.decision===1)}${btn('vote-0','不报警',d.decision===0)}</div>
      ${d.decision!=null?`<p class="${d.ready?'aim-ok':'aim-orange'}">${d.ready?'判断正确。':'再算一次。'}故障票比例为 ${r.votes} / ${c.k} = ${pct(r.votes/c.k)}，阈值 ${c.cut}%。</p>`:''}`}
     ${nearby(r,c)}
     <details><summary>核查标准化和距离</summary>${ranges.map(({id,mean,sd,lo,hi})=>`<p>${features.find(f=>f.id===id).name} · 训练范围 ${lo} ～ ${hi}。均值 ${format(mean)}，标准差 ${format(sd)}，当前标准分 ${format((sample[id]-mean)/sd)}。</p>`).join('')}</details>
    </div></section>
    ${d.done?report():`<section><h3>最后一步 · 独立盲测</h3>
     <p>这 12 批共 96 个窗口从未参与特征选择、标准化或调参。提交后本轮参数锁定，只保留一次独立评估。</p>
     <div class="aim-lesson"><h4>提交前的四折验证</h4>${metrics(result(c))}<p>${describe(c)}</p></div>
     <div class="aim-submit">${primary('seal','锁定参数并盲测',!d.ready)}
     ${!d.ready?'<p>先运行推理并判断是否报警。</p>':'<p class="aim-ok">可提交盲测，或返回上一步调整。</p>'}</div>
     ${exp('step-1','返回训练与调参')}</section>`}
    </div>`;
  }
  function draw(){
   const focus=root.ownerDocument?.activeElement;
   const key=['data-aim','data-ai-select','data-ai-id'].find(k=>focus && root.contains?.(focus) && focus.hasAttribute(k));
   const focused=key && focus.getAttribute(key);
   const open=new Set(Array.from(root.querySelectorAll?.('details[open] summary')||[],s=>s.textContent));
   root.innerHTML=`<div class="aim-lab"><div class="aim-nav">${['识别泄漏','训练与调参','试判与盲测'].map((title,i)=>{
    const pass=[d.choice===1,d.passed,d.done][i];
    return `<button type="button" data-aim="step-${i}" ${d.stage===i?'aria-current="step"':''} ${i===1 && d.choice!==1||i===2 && !d.passed?'disabled':''}><span>${pass?'✓':'0'+(i+1)}</span>${title}</button>`;
   }).join('')}</div>
   ${[split,train,infer][d.stage]()}
   <details class="aim-reading"><summary>数据说明与延伸阅读 · 5 份资料</summary>
    <p>本实验只使用本地合成数据，种子 ${seed}。每 12 批中随机取 4 批标为轴承故障。转速与环境温度在批内相对稳定，负载共同影响电流、振动和温升。故障会增大振动与温升。各窗口再加入测量噪声。批号和检修标签不进入距离计算。仅供教学，不能用于真实设备维护决策。</p>
    ${sources.map(s=>`<a href="${s.url}" target="_blank" rel="noopener noreferrer"><strong>${s.name} ↗</strong><span>${s.guide}</span></a>`).join('')}</details></div>`;
   root.querySelectorAll?.('details').forEach(x=>{if(open.has(x.querySelector('summary').textContent))x.open=true});
   if(focused)q(`[${key}="${focused}"]`)?.focus({preventScroll:true});
  }
  let probe=null,probeRan=false;
  function update(patch){
   d=clean({...d,...patch});
   save(d);
   draw();
  }
  function readProbe(){
   const input={...(probe||d.input)};
   for(const el of root.querySelectorAll('[data-ai-field]')){
    if(!el.checkValidity()){el.reportValidity();return null}
    input[el.dataset.aiField]=Number(el.value);
   }
   return input;
  }
  function resetSample(input,ran){
   if(d.done){
    probe=input;probeRan=ran;draw();
   }else update({input,ran,decision:null});
  }
  function onInput(e){
   if(!e.target.dataset.aiField)return;
   q('.aim-output').hidden=true;
   const submit=q('[data-aim="seal"]');
   if(submit)submit.disabled=true;
   const notice=q('.aim-submit p');
   if(notice)notice.textContent='输入已修改，请重新运行推理。';
   if(!d.done){
    const input={...d.input};
    for(const el of root.querySelectorAll('[data-ai-field]'))if(el.checkValidity())input[el.dataset.aiField]=Number(el.value);
    d=clean({...d,input,ran:false,decision:null});
    save(d);
   }
  }
  function onChange(e){
   const {aiId:id,aiSelect:key}=e.target.dataset;
   if(d.done || (!id && !key))return;
   hint=note='';
   if(key==='error')return update({errorId:e.target.value,direction:''});
   filter='';
   const setup={...d.setup};
   if(id){
    setup.ids=e.target.checked?[...setup.ids,id]:setup.ids.filter(k=>k!==id);
    if(!setup.ids.length){
     e.target.checked=true;hint='至少保留一列传感器读数。';draw();return;
    }
   }else setup[key]=Number(e.target.value);
   update({setup,errorId:'',direction:''});
  }


  function onClick(e){
   const button=e.target.closest('[data-aim]');
   if(!button || button.disabled)return;
   const key=button.dataset.aim;
   const [op,arg]=key.split('-');
   hint=note='';
   if(op==='loss'&&['1','4','10'].includes(arg)){
    weight=Number(arg);draw();return;
   }
   if(op==='export'){
    if(arg==='python'||arg==='full'){
     const full=arg==='full';
     if(!d.trained||!same(d.setup,d.trained)||(full&&!d.done))return;
     return download('ForgeLab_kNN_'+(full?'full':'dev')+'.py',reproduce(d.trained,full),'text/x-python');
    }
    if(arg==='report'){
     if(!d.done)return;
     const rows=['group','blind'].map(mode=>{
      const m=result(d.trained,mode);
      return [mode==='group'?'按批四折':'独立测试',describe(d.trained),m.rows.length,m.tp,m.fn,m.fp,m.tn,pct(m.recall),pct(m.precision),pct(m.accuracy)];
     });
     return csvFile('设备诊断_盲测报告.csv',['评估方式','模型','窗口','检出','漏检','误报','正确放行','召回率','精确率','准确率'],rows);
    }
    return arg==='split'?exportRows(leakage,d.mode):exportRows(d.trained,'group');
   }
   if(op==='step'){
    filter='';update({stage:Number(arg)});
    if(q('.aim-nav').getBoundingClientRect?.().top<-20)q('.aim-nav').scrollIntoView?.({block:'start'});
    return;
   }
   if(op==='mode')return update({mode:arg});
   if(op==='answer'){
    if(arg==='1' && d.compared)return update({choice:1});
    hint=arg==='0'?'比较整批验证分数。转速相近也可能有不同的检修结果。':'两种方式每折都用 288 个训练窗口。再看批号。';
    return draw();
   }
   if(op==='sample')return resetSample({...samples[Number(arg)]},false);
   if(op==='predict'){
    const input=readProbe();
    if(input)resetSample(input,true);
    return;
   }
   if(d.done)return;
   if(op==='adopt' && cuts.includes(Number(arg))){
    filter='';note='已带回 '+arg+'% 的阈值，点击「训练并验证」计算本轮指标。';
    update({setup:{...d.setup,cut:Number(arg)},errorId:'',direction:''});
    q('[data-aim="run"]')?.focus?.();
    return;
   }
   if(op==='reset'){filter='';return update({setup:defaults,errorId:'',direction:''})}
   if(op==='run'){
    filter='';
    update({trained:d.setup,prior:same(d.trained,d.setup)?d.prior:d.trained,errorId:'',direction:''});
    const matrix=q('.aim-targets');
    if(matrix && matrix.getBoundingClientRect?.().top>root.ownerDocument?.defaultView?.innerHeight-150)
     matrix.scrollIntoView?.({block:'start'});
    return;
   }
   if(op==='cell'){
    filter=arg;
    const r=result(d.trained).rows.find(row=>cell(row)===arg);
    if(r && r.row.y!==r.alarm)return update({errorId:r.row.id,direction:''});
    return draw();
   }
   if(op==='dir')return update({direction:arg});
   if(op==='vote')return update({decision:Number(arg)});
   if(op==='seal' && d.ready){
    probeRan=true;update({sealed:true});
    q('.aim-fit section:last-child')?.scrollIntoView?.({block:'nearest'});
   }
  }
  root.addEventListener('click',onClick);
  root.addEventListener('input',onInput);
  root.addEventListener('change',onChange);
  draw();
  return ()=>{
   root.removeEventListener('click',onClick);
   root.removeEventListener('input',onInput);
   root.removeEventListener('change',onChange);
  };

 }
 return {title:'AI 设备故障诊断',brief:'用电机传感器数据训练 kNN，识别批次泄漏，核查错例，再对新批次做一次独立盲测。',sources,clean,mount,
  model:{features,samples,generate,fit,validate,blind,meets,leakage,defaults,config,sweep,compareCosts,correction,reproduce}};
})();
