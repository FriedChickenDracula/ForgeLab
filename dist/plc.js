/* Indexed conveyor, decisions act before the next advance. No physical I/O. */
(() => {
'use strict';

const tasks=[
 {name:'稀疏来料',items:'O..B..O',stop:[],note:'三件货相隔较远。对照同一件货经过读标区和分流口的拍号。'},
 {name:'连续来料',items:'BOOBOB',stop:[],note:'连续六件，留意相邻的橙件是否都分到了支路。'},
 {name:'停带重启',items:'OB.OBO',stop:[1,3,4,8],note:'第 2、4、5、9 拍暂停送料。停带时，包裹和它的标记应该一起等待。'},
 {name:'空位穿插',items:'.BO..OB.',stop:[3,6,9],note:'蓝件和空格交替出现。空格到达出口时，闸门不能空动作。'}
];
const fields=[
 ['读入标记',['到件 I0.0','橙标 I0.1','仅蓝件']],
 ['延迟距离',['1 格','2 格','3 格','4 格','5 格']],
 ['移位时机',['每次扫描','仅送料时']],
 ['闸门输出',['跟随标记','停带归零']]
];
const defaults=[0,2,0,0];
const valueAt=(cfg,i)=>fields[i][1][cfg[i]-(i===1?1:0)];
const choices=cfg=>fields.map(([n],i)=>n+' '+valueAt(cfg,i)).join('，');
const itemName=item=>item?item.id+' 号'+(item.orange?'橙':'蓝')+'件':'空位';
const labelAt=t=>'第 '+(t+1)+' 拍';
const toBit=v=>v?1:0;
const describe=q=>q?'分流':'直行';
const queueText=row=>row.queue.map(n=>toBit(n?.bit)).join(' ');
const glossary=['到件','橙标','送料','分流'];
const flags=['I0.0','I0.1','I0.2','Q0.0'];
function evaluate(cfg,task){
 const [mode,delay,clock,reset]=cfg;
 const items=[];let count=0;
 for(const key of task.items)items.push(key==='.'?null:{id:++count,orange:key==='O'});
 let pos=0,ok=0;const queue=Array(delay).fill(null),rows=[],routes={};
 // 最后一格到达分流口后再查一次空动作。延迟超过 4 格时还要等最后的标记出队。
 const distance=3,tail=Math.max(distance+1,delay);
 while(pos<items.length+tail){
  const t=rows.length,feed=!task.stop.includes(t);
  const read=items[pos]||null,gate=items[pos-distance]||null,src=queue[0];
  const input=!!read&&(mode===0||read.orange===(mode===1));
  const actual=!!src?.bit&&(!reset||feed);
  const expect=feed&&!!gate?.orange;
  const failure=actual===expect?'':!feed?'停带误动':!gate?'空动作':expect?'漏分':'误分';
  if(feed&&gate){
   routes[gate.id]=actual;
   if(!failure)ok++;
  }
  const row={t,pos,feed,read,gate,input,src,queue:queue.slice(),actual,expect,failure,ok,
   flushing:pos>=items.length+distance,scans:src?t-src.t:null,travel:src?pos-rows[src.t].pos:null,
   bits:[!!read,!!read?.orange,feed,actual]};
  rows.push(row);
  if(feed||!clock){queue.shift();queue.push({bit:input,read,t})}
  row.after=queue.slice();
  if(feed)pos++;
 }
 const failed=rows.filter(r=>r.failure);
 return {items,rows,routes,count,failed,pass:!failed.length};
}
function inspect(cfg){
 const runs=tasks.map(s=>evaluate(cfg,s));
 const n=runs.reduce((a,s)=>a+s.rows.length,0),passes=runs.filter(s=>s.pass).length;
 return {runs,n,passes,all:passes===runs.length};
}
function normalize(raw){
 if(!raw||!Array.isArray(raw.config)||raw.config.length!==4||
    !fields.every(([,opts],i)=>Number.isInteger(raw.config[i])&&valueAt(raw.config,i)!==undefined))return null;
 const config=raw.config.slice();
 const scene=Number.isInteger(raw.scene)&&tasks[raw.scene]?raw.scene:0;
 const test=inspect(config),last=test.runs[scene].rows.length-1;
 const tick=Number.isInteger(raw.tick)?Math.max(0,Math.min(last,raw.tick)):0;
 const verified=raw.verified===true,done=verified&&test.all;
 const summary=`传送带分拣工位 · ${choices(config)}。`+(verified?`已通过 ${test.passes} / ${tasks.length} 组工况，共检查 ${test.n} 拍。`:'待验收。');
 return {config,scene,tick,verified,done,summary};
}
function sourceMessage(row){
 return row.src?`${labelAt(row.src.t)}的${row.src.read?' ':''}${itemName(row.src.read)}，标记 ${toBit(row.src.bit)}`:'初始空寄存器，标记 0';
}
function diagnose(row){
 const at=itemName(row.gate);
 if(row.failure==='停带误动')return '送料为 0，闸门却伸出。检查停带时是否仍将延迟标记直接送到了 Q0.0。';
 if(row.flushing&&row.failure)return `最后一个包裹已离开分流口，闸门仍伸出。检查尾部空动作，队首来自${sourceMessage(row)}。`;
 if(row.failure){
  const why=row.src?.read?.id!==row.gate?.id?'核对两站间的格数和停带时的移位条件。':'检查读入的信号能否区分橙件和蓝件。';
  return `${at}应${row.expect?'分流':row.gate?'直行':'保持闸门收回'}，实际${describe(row.actual)}。队首来自${sourceMessage(row)}。${why}`;
 }
 if(!row.feed)return '送料暂停，本拍位置不变，闸门已收回。比较下一拍的队列和包裹位置。';
 if(row.flushing)return '正在核对队尾。来料已全部离开分流口，闸门保持收回。';
 return row.gate?`${at}在本拍${describe(row.actual)}，符合要求。`:'分流口没有包裹，闸门保持收回。';
}
function exportRows(cfg,result){
 return result.runs.flatMap(({rows},i)=>rows.map(r=>[
  tasks[i].name,r.t+1,r.t*100,r.pos,itemName(r.read),...r.bits.slice(0,3).map(toBit),toBit(r.input),
  queueText(r),r.src?r.src.t+1:'',itemName(r.gate),toBit(r.actual),toBit(r.expect),r.failure||'符合',r.ok,choices(cfg),
  r.scans??'',r.travel??'',r.flushing?'队尾核对':'分拣'
 ]));
}
const columns=['工况','拍号','仿真时间(ms)','已前进格数','读标区','I0.0 到件','I0.1 橙标','I0.2 送料','读入标记','队列(旧到新)','队首来源拍号','分流口','Q0.0 分流','预期输出','本拍结果','累计正确分拣数','控制配置','队首经历扫描间隔数','队首实际前进格数','阶段'];
// 导出学习者自己选择的逻辑，保留错误配置以便在 Python 里复现。
function scanPython([mode,delay,clock,reset]){
 const match=['read != "."','read == "O"','read == "B"'][mode];
 return `DELAY = ${delay}

def scan(queue, read, feed):
    incoming = int(${match})
    output = queue[0]${reset?' and feed':''}
    after = queue[1:] + [incoming]${clock?' if feed else queue[:]':''}
    return incoming, output, after`;
}
function scanExample(r){
 const bits=queue=>'['+queue.map(n=>toBit(n?.bit)).join(', ')+']';
 return `${labelAt(r.t)}\nscan(${bits(r.queue)}, "${!r.read?'.':r.read.orange?'O':'B'}", ${toBit(r.feed)})\n返回 (${toBit(r.input)}, ${toBit(r.actual)}, ${bits(r.after)})`;
}
function replayPython(cfg){
 const cases=tasks.map(s=>`    ("${s.name}", "${s.items}", ${JSON.stringify(s.stop.map(t=>t+1))}),`).join('\n');
 return `# 工栈 · 分拣仿真。只生成扫描记录，不与设备通信。
# 当前配置为${choices(cfg)}。
# 在终端用 Python 3 运行。添加 > trace.csv 可以将结果保存为 CSV。
import csv
import sys

# 工况名、来料、停带拍号（从 1 起）。O 表示橙件，B 表示蓝件，. 表示空位。
CASES = [
${cases}
]
DISTANCE = 3

${scanPython(cfg)}


def replay(items, stops):
    queue = [0] * DELAY
    pos, tick = 0, 1
    # 尾件离开后继续查一次空动作，并确保最后的标记已出队。
    while pos < len(items) + max(DISTANCE + 1, DELAY):
        feed = int(tick not in stops)
        read = items[pos] if pos < len(items) else "."
        mark, output, after = scan(queue, read, feed)
        yield (tick, (tick - 1) * 100, pos, read, feed, mark,
               " ".join(map(str, queue)), output, " ".join(map(str, after)))
        queue = after
        pos += feed
        tick += 1


if __name__ == "__main__":
    writer = csv.writer(sys.stdout, lineterminator="\\n")
    writer.writerow(["工况", "拍号", "仿真时间(ms)", "已前进格数", "读标区颜色",
                     "I0.2 送料", "读入标记", "队列(旧到新)", "Q0.0 分流", "下一拍队列"])
    for name, items, stops in CASES:
        for row in replay(items, stops):
            writer.writerow([name, *row])
`;
}
// A momentary circuit and a reset-dominant latch share the same sampled input.
// This short simulator has no link to the sorting challenge or a device.
function latchStep(before,start,stop){
 const direct=start&&!stop;
 return {before,start,stop,direct,after:!stop&&(start||before)};
}
function motorPanel($){
 let active=false,t=0,rows=[];
 function lamp(selector,value){
  const el=$(selector);
  el.textContent=value?'● 亮':'○ 灭';el.classList.toggle('lit',value);
 }
 return command=>{
  if(command==='reset'){active=false;t=0;rows=[]}
  else if(!/^[01]{2}$/.test(command))return;
  const row=latchStep(active,command[0]==='1',command[1]==='1');
  if(command!=='reset')rows=rows.slice(-5).concat({...row,t:++t});
  active=row.after;
  lamp('[data-lamp="direct"]',row.direct);
  lamp('[data-lamp="latched"]',active);
  $('[data-motor-log]').innerHTML=rows.map(r=>'<tr><th scope="row">'+r.t+'</th>'+[r.start,r.stop,r.before,r.direct,r.after].map(v=>'<td class="'+(v?'lit':'')+'">'+toBit(v)+'</td>').join('')+'</tr>').join('');
  const why=row.stop?(row.start?'两键同时按下，停止优先，清除记忆。':'停止请求清除了记忆。'):
   row.start?'启动请求点亮两盏灯。松开后还会亮吗？':active?'没有新请求，保持灯沿用了上一拍的状态。试着按停止。':'上一拍未运行，松开也不会启动。';
  $('[data-motor-status]').textContent=t?'第 '+t+' 拍 · 直连 '+toBit(row.direct)+'，保持 '+toBit(active)+'。'+why:'已重置，两盏灯都灭了。';
 };
}
window.sortingDraft=normalize;
if(typeof module!=='undefined'&&module.exports)module.exports={latchStep,inspect,normalize,diagnose,exportRows,columns,tasks,scanPython,scanExample,replayPython};
const repeat=(n,fn)=>Array.from({length:n},(_,i)=>fn(i)).join('');


function drawStation(run){
 return `<svg class="plc-plan" role="img" aria-label="传送带从左向右走，读标区到分流口相隔三格，蓝件直行、橙件向下分流" viewBox="0 0 680 304">
 <defs>
 <pattern id="s-dots" width="16" height="16" patternUnits="userSpaceOnUse"><circle cx="3" cy="3" r=".9" fill="#363f46"/></pattern>
 <linearGradient id="s-bars"><stop stop-color="#333b45"/><stop offset=".5" stop-color="#48515a"/><stop offset="1" stop-color="#252b32"/></linearGradient>
 <linearGradient id="s-steel" x2="0" y2="1"><stop stop-color="#d2d7de"/><stop offset=".28" stop-color="#89959e"/><stop offset=".74" stop-color="#424c58"/><stop offset="1" stop-color="#69737e"/></linearGradient>
 <pattern id="s-tread" width="20" height="100" patternUnits="userSpaceOnUse"><rect width="18" height="100" rx="3" fill="url(#s-bars)"/></pattern>
 <linearGradient id="s-orange" x2=".9" y2="1"><stop stop-color="#ffd097"/><stop offset="1" stop-color="#ea8d3c"/></linearGradient>
 <linearGradient id="s-blue" x2=".9" y2="1"><stop stop-color="#a8d6ff"/><stop offset="1" stop-color="#5899f3"/></linearGradient>
 <clipPath id="s-lane"><rect x="10" y="91" width="582" height="184"/></clipPath>
 </defs>
 <rect width="680" height="304" fill="#101316"/><rect width="680" height="304" fill="url(#s-dots)"/>
 <g text-anchor="middle" font-size="21" font-weight="600">
 <text x="145" y="40" fill="#dce4ed">读标区</text><text x="445" y="40" fill="#dce4ed">分流口</text>
 <path d="M202 33H260M330 33H388M202 27v12m186-12v12" stroke="#76808a" stroke-width="2"/><text x="295" y="40" fill="#aab9c6">3 格</text>
 <text x="634" y="138" fill="#92c7ff">直行</text><text x="445" y="293" fill="#ffb679">分流</text>
 </g>
 <rect x="391" y="162" width="108" height="103" rx="9" fill="#262b34"/>
 ${repeat(5,i=>`<rect x="400" y="${179+i*17}" width="90" height="15" rx="4" fill="url(#s-steel)" opacity=".45"/>`)}
 <path d="M392 183v76m106-76v76" stroke="#87929b" stroke-width="7"/>
 <rect x="12" y="80" width="579" height="107" rx="13" fill="#151b21" stroke="#4b5562" stroke-width="2"/>
 <rect x="19" y="88" width="565" height="90" rx="3" fill="url(#s-tread)"/>
 <g stroke="url(#s-steel)" stroke-width="11" stroke-linecap="round"><path d="M18 81.5H585v1M18 183H392v1M498 183H585v1"/></g>
 ${repeat(6,i=>`<g fill="#262d36"><circle cx="${45+i*100}" cy="82" r="3"/>${i===4?'':`<circle cx="${45+i*100}" cy="183" r="3"/>`}</g>`)}
 <path d="M599 123l9 10-9 10M435 259l10 8 10-8" fill="none" stroke="#e5edf5" stroke-width="3"/>
 <rect x="105" y="89" width="80" height="88" rx="5" fill="#bcf751" fill-opacity=".07" stroke="#bcf751" stroke-width="2" stroke-dasharray="5 4"/>
 <rect x="405" y="89" width="80" height="88" rx="5" stroke="#b9c4cf" fill="none" stroke-width="2" stroke-dasharray="5 4"/>
 <g clip-path="url(#s-lane)">${run.items.map(item=>item?`
 <g data-box="${item.id}" opacity="0">
  <rect x="-31" y="-25" width="63" height="62" rx="6" fill="#000" opacity=".38"/>
  <rect x="-30" y="-25" width="60" height="58" rx="5" fill="${item.orange?'#9a5123':'#305d8a'}"/>
  <rect x="-30" y="-31" width="60" height="58" rx="5" fill="url(#s-${item.orange?'orange':'blue'})" stroke="#fff" stroke-opacity=".5"/>
  <path d="M-22-30v56M-13-30v56" stroke="#fff" stroke-width="3" opacity=".4"/>
  <text x="5" y="7" text-anchor="middle" fill="#17212b" font-size="26" font-weight="700">${item.id}</text>
 </g>`:'').join('')}</g>
 <g fill="url(#s-steel)"><rect x="117" y="57" width="56" height="28" rx="5"/><rect x="414" y="55" width="62" height="24" rx="4"/></g>
 <rect x="123" y="62" width="44" height="16" rx="4" fill="#181f25"/>
 <rect data-lamp x="129" y="67" width="32" height="6" rx="3"/>
 <path d="M105 131H185" stroke="#beff64" stroke-width="2" opacity=".75" data-beam/>
 <g data-ram><rect x="437" y="72" width="16" height="9" fill="#d7dee5"/><rect x="412" y="79" width="66" height="10" rx="3" fill="#99a7b5"/></g>
 <g font-size="20" fill="#c0c9d2"><rect x="40" y="215" width="16" height="16" rx="3" fill="#88c1ff"/><text x="68" y="231">蓝件直行</text>
 <rect x="186" y="215" width="16" height="16" rx="3" fill="#ffaf60"/><text x="214" y="231">橙件分流</text>
 <text x="40" y="270" data-total fill="#dce4ec" font-weight="600"/></g>
 <text x="587" y="237" data-gate text-anchor="middle" font-size="19"/>
 </svg>`;
}


window.sortingLab=function(root,previous,save){
 let {config,scene,tick,verified}=normalize(previous)||normalize({config:defaults});
 let test=inspect(config),timer=null,disposed=false,returnTo=null;
 const $=sel=>root.querySelector(sel),all=sel=>Array.from(root.querySelectorAll(sel));
 const current=()=>test.runs[scene],record=()=>save(normalize({config,scene,tick,verified}));
 root.innerHTML=`<section class="plc">
 <p>让橙件进入支路、蓝件直行。停带和空位时，闸门必须收回。先运行到故障拍，调整控制条件，再验收四组工况。</p>
 <details class="plc-hold">
 <summary>按钮自保持 · 松开启动按钮，电机还转吗？</summary>
 <p>这里用指示灯代替电机。按钮是输入，运行灯是输出。每点一次就读入一拍，1 表示按下，0 表示松开。先试「启动」和「松开」，再看两条逻辑的区别。</p>
 <div class="hold-signals"><div>只看本拍按钮 <b data-lamp="direct">○ 灭</b></div><div>记住上一拍 <b data-lamp="latched">○ 灭</b></div></div>
 <div class="hold-buttons"><button class="btn primary sm" type="button" data-motor="10">启动</button><button class="btn secondary sm" type="button" data-motor="00">松开</button><button class="btn secondary sm" type="button" data-motor="01">停止</button><button class="btn secondary sm" type="button" data-motor="11">同时按下</button><button type="button" class="link" data-motor="reset">重新开始</button></div>
 <p class="hold-live" data-motor-status role="status">两盏灯都从灭开始。预测一下，下一拍哪盏会亮？</p>
 <table><caption>最近 6 拍 · 新记录在下方</caption><thead><tr><th>拍</th><th>启动</th><th>停止</th><th>原状态</th><th>直连</th><th>保持</th></tr></thead>
 <tbody data-motor-log></tbody></table>
 <p>直连 = 没按停止 且 按下启动。保持 = 没按停止 且（按下启动 或 上一拍已亮）。两键同时按下时停止优先。试完后想一想，若下一拍仍按住启动，只松开停止，会发生什么？</p>
 <p>仅演示布尔逻辑，与分拣验收分开，不连接真实设备。真实设备的急停和防重启需独立的安全设计。<a class="link" href="#guide/plc-hold">查看逐拍推演</a></p>
 </details>
 <details><summary>第一次使用 PLC？先看一拍怎么走</summary>
 <p>PLC 是可编程逻辑控制器。这个仿真模型把一次扫描简化为一拍，每拍 100 ms。动画慢放，画面显示这一拍发出指令时的状态。</p>
 <p>① 读输入。I0.0 表示读标区有件，I0.1 表示它有橙标，I0.2 表示本拍结束时送料一格。1 表示是，0 表示否。</p>
 <p>② 取出队列最老的标记。Q0.0 为 1 时分流，为 0 时直行。停带时包裹不移动。</p>
 <p>③ 根据移位时机决定是否弹出队首、将读入标记放到队尾。若每拍都送料，读标区的 1 号件经过三次前进，会在第 4 拍到达分流口。</p>
 <p>④ 尾件离开后继续检查，直到最后的标记也离开队列。延迟设为 5 格时，每组需多查一拍。即使包裹都分对了，空动作也会使工况验收失败。</p></details>
 <div class="plc-layout">
 <section class="plc-panel">
 <div class="plc-picks">${tasks.map((s,i)=>`<button data-scene="${i}">${s.name}</button>`).join('')}</div>
 <p data-note></p><div data-map></div>
 <div class="plc-line"><span data-time></span><input type="range" min="0" aria-label="扫描拍号，从第一拍开始" data-slider><span data-ms></span></div>
 <div class="plc-line plc-actions"><button class="btn primary sm" data-play>运行</button><button class="btn secondary sm" data-step>单步扫描</button><button class="btn secondary sm" data-start>回到首拍</button>
 <label><input type="checkbox" checked data-auto> 遇错暂停</label></div>
 <div class="plc-io">${flags.map((f,i)=>`<div data-bit="${i}"><code>${f}</code> ${glossary[i]} <b></b></div>`).join('')}</div>
 <div data-out role="status"></div>
 <div class="plc-line plc-inspect"><button class="link" data-source-jump>查看队首来源</button>
 <button class="link" data-next-failure>下一处异常</button><span data-phase></span></div>
 </section>
 <section class="plc-panel plc-config">
 <h2>PLC 控制条件</h2>
 ${fields.map(([name,opts],i)=>`<h3>${i+1} · ${name}</h3><div class="plc-picks">${opts.map((choice,k)=>`<button data-field="${i}" data-value="${k+(i===1?1:0)}">${choice}</button>`).join('')}</div>`).join('')}
 <div class="plc-memory"><small>队首 → 队尾 · 移位前</small><div data-queue></div><small data-source></small></div>
 <details><summary>调试提示</summary><p>先比较稀疏来料的第 1、4 拍，再追踪 2 号蓝件。最后切换到停带重启，观察包裹停住时，队列中的标记是否仍在移动。线停时还要单独检查输出。</p></details>
 <button class="btn primary" data-run>验收全部工况</button><span data-status role="status"></span>
 </section></div>
 <div data-results></div>
 <details class="plc-log"><summary>逐拍记录 · 点击拍号定位</summary><div data-trace></div></details>
 <details class="plc-log plc-python" data-python>
 <summary>把当前的控制条件写成 Python</summary>
 <p>这里演示你选的逻辑。先预测本拍会输出什么，再单步扫描，核对代码中的队列变化。O 代表橙件，B 代表蓝件，点号代表空位。送料信号 feed 取 0 或 1。</p>
 <div class="plc-code-grid"><div data-scan-code></div>
 <div><p>本拍如何调用</p><pre data-scan-call></pre><p>返回值依次为读入标记、闸门输出和下一拍的队列。</p></div></div>
 <p>下载的脚本会用当前配置重放四组工况。用 Python 3 运行，按拍号对照 CSV 里的 Q0.0。还可以改动 CASES，增加一组自己的来料和停带拍号。</p>
 <button class="link" data-python-file>下载当前配置与仿真脚本 .py</button>
 </details>
 <button class="btn secondary sm" data-csv>导出四组扫描记录 CSV</button>
 </section>`;
 function code(){
  if(!$('[data-python]').open)return;
  $('[data-scan-code]').innerHTML=codeBlock(scanPython(config));
  $('[data-scan-call]').textContent=scanExample(current().rows[tick]);
 }
 $('[data-python]').ontoggle=code;
 function choose(){
  returnTo=null;
  tick=Math.min(tick,current().rows.length-1);
  all('[data-scene]').forEach(b=>b.setAttribute('aria-pressed',+b.dataset.scene===scene));
  all('[data-field]').forEach(b=>b.setAttribute('aria-pressed',+b.dataset.value===config[+b.dataset.field]));
  $('[data-note]').textContent=tasks[scene].note;
  $('[data-map]').innerHTML=drawStation(current());
  $('[data-trace]').innerHTML=`<table><thead><tr>${['拍号','读标区','送料','读入','队列','分流口','输出','预期','结果'].map(h=>`<th>${h}</th>`).join('')}</tr></thead><tbody>${current().rows.map(r=>`<tr data-row="${r.t}"><td><button data-jump="${r.t}" aria-label="定位到${labelAt(r.t)}">${r.t+1}</button></td>${[itemName(r.read),toBit(r.feed),toBit(r.input),queueText(r),itemName(r.gate),toBit(r.actual),toBit(r.expect),r.failure||'符合'].map(v=>`<td>${v}</td>`).join('')}</tr>`).join('')}</tbody></table>`;
  $('[data-status]').textContent=verified?`${test.passes} / 4 组通过 · ${test.n} 拍已检查`:'等待验收';
  $('[data-results]').innerHTML=verified?test.runs.map((s,i)=>`<button data-open="${i}" class="${s.pass?'pass':'err'}">${tasks[i].name} · ${s.rows.length} 拍<strong>${s.pass?'通过 · '+s.count+' 件正确':s.failed.length+' 拍异常 · 首次在'+labelAt(s.failed[0].t)+' ↗'}</strong></button>`).join(''):'';
  code();show();
 }
 function show(){
  const s=current(),r=s.rows[tick],end=tick===s.rows.length-1;
  if($('[data-python]').open)$('[data-scan-call]').textContent=scanExample(r);
  s.items.forEach((item,k)=>{
   if(!item)return;
   const delta=r.pos-k,box=$(`[data-box="${item.id}"]`);
   const side=delta>=4&&s.routes[item.id];
   const x=side?445:145+Math.max(-2,Math.min(5,delta))*100;
   const y=side?(delta===4?223:310):132;
   box.style.transform=`translate(${x}px,${y}px)`;box.setAttribute('opacity',delta>=-1&&delta<=4?1:0);
  });
  $('[data-lamp]').setAttribute('fill',r.read?.orange?'#ffa34e':r.read?'#70baff':'#53606d');
  $('[data-beam]').setAttribute('opacity',r.read?0.5:0);
  $('[data-ram]').style.transform=`translateY(${r.actual?14:0}px)`;
  $('[data-gate]').textContent=r.actual?'闸门伸出':'闸门收回';
  $('[data-gate]').setAttribute('fill',r.actual?'#bcf751':'#a9b0b9');
  $('[data-total]').textContent=`正确分拣 ${r.ok} / ${s.count} 件`;
  const slider=$('[data-slider]');slider.max=s.rows.length-1;slider.value=tick;slider.setAttribute('aria-valuetext',labelAt(tick));
  $('[data-time]').textContent=`第 ${tick+1} / ${s.rows.length} 拍`;
  $('[data-ms]').textContent=(tick*100)+' ms';
  $('[data-step]').disabled=end;
  $('[data-play]').textContent=timer!==null?'暂停':end?'重播':'运行';
  r.bits.forEach((v,i)=>{const el=$(`[data-bit="${i}"]`);el.classList.toggle('on',v);el.querySelector('b').textContent=toBit(v)});
  $('[data-queue]').innerHTML=r.queue.map(e=>`<b class="${e?.bit?'on':''}">${toBit(e?.bit)}</b>`).join('')+`<span>读入 ${toBit(r.input)}</span>`;
  $('[data-source]').textContent='队首来自'+sourceMessage(r)+(r.src?`。相隔 ${r.scans} 拍，实际前进 ${r.travel} 格。`:'');
  const link=$('[data-source-jump]');
  link.disabled=!r.src&&returnTo===null;
  link.textContent=returnTo!==null?'返回'+labelAt(returnTo):r.src?'查看来源 · '+labelAt(r.src.t):'尚无队首来源';
  const next=$('[data-next-failure]');
  next.disabled=!s.failed.length||s.failed.length===1&&!!r.failure;
  next.textContent=!s.failed.length?'本组无异常':next.disabled?'本组仅此处异常':'下一处异常';
  $('[data-phase]').textContent=r.flushing?'队尾核对':'已前进 '+r.pos+' 格';
  const out=$('[data-out]');
  out.classList.toggle('err',!!r.failure);
  const tally=end?(s.pass?'本组通过':'本组有 '+s.failed.length+' 拍异常'):labelAt(tick)+' · '+(r.failure||'符合');
  out.innerHTML=`<strong>${tally}</strong> ${diagnose(r)}`;
  all('[data-row]').forEach(tr=>tr.classList.toggle('here',+tr.dataset.row===tick));
  record();
 }
 function stop(){if(timer!==null){clearInterval(timer);timer=null}}
 function pick(i,t){stop();scene=i;tick=t;choose()}
 function shift(t,back=null){stop();returnTo=back;tick=t;show()}
 $('[data-slider]').oninput=e=>shift(+e.target.value);
 const motor=motorPanel($);
 root.onclick=e=>{
  if(disposed)return;
  const b=e.target.closest('button');if(!b||b.disabled)return;
  const d=b.dataset;
  if('motor' in d){motor(d.motor);return}
  if('field' in d){
   const i=+d.field;if(config[i]===+d.value)return;
   stop();config[i]=+d.value;verified=false;test=inspect(config);choose();
  }else if('sourceJump' in d){
   const src=current().rows[tick].src;
   if(returnTo!==null)shift(returnTo);else if(src)shift(src.t,tick);
  }else if('nextFailure' in d){
   const failed=current().failed,next=failed.find(r=>r.t>tick)||failed[0];
   if(next)shift(next.t);
  }else if('scene' in d)pick(+d.scene,0);
  else if('play' in d){
   returnTo=null;
   if(timer!==null){stop();show();return}
   if(tick===current().rows.length-1)tick=0;
   timer=setInterval(()=>{
    if(disposed)return;
    const s=current();tick++;
    if(tick===s.rows.length-1||(s.rows[tick].failure&&$('[data-auto]').checked))stop();
    show();
   },750);show();
  }else if('step' in d)shift(tick+1);
  else if('start' in d)shift(0);
  else if('jump' in d){shift(+d.jump);$('[data-map]').scrollIntoView({block:'center'})}
  else if('run' in d||'open' in d){
   const run='run' in d;verified=true;
   const i=run?test.runs.findIndex(s=>!s.pass):+d.open;
   if(i>=0){const s=test.runs[i];pick(i,s.failed[0]?.t??s.rows.length-1)}
   else pick(scene,current().rows.length-1);
   if(!run||i>=0)$('[data-out]').scrollIntoView({block:'center'});
   else $('[data-status]').scrollIntoView({block:'center'});
  }else if('pythonFile' in d)download('sorting_replay.py',replayPython(config));
  else if('csv' in d)csvFile('工栈_分拣扫描记录.csv',columns,exportRows(config,test));
 };
 choose();
 return ()=>{disposed=true;stop();root.onclick=null;const node=$('[data-slider]');if(node)node.oninput=null};
};

})();
