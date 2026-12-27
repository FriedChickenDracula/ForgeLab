
'use strict';
const sampleStream=[72,73,75.2,76.6,78,79,80,79,80.5,81.2,82,83.8,82,80,79.9,80,78,76,75,74.5,74,77,78,81,80,78,79,74.2,72,73];
function streamExample(){return ['time_s,temp_c',...sampleStream.map((v,i)=>i+','+v)].join('\n')}
function sensorSketch(){return `// ForgeLab temperature replay. This sketch emits simulated data only.
// Set the monitor to 9600 baud. One line per second.
const float samples[] = {${sampleStream.join(', ')}};
unsigned long tick = 0;
void setup() {
  Serial.begin(9600);
}
void loop() {
  Serial.print(tick);
  Serial.print(',');
  Serial.println(samples[tick % (sizeof(samples) / sizeof(samples[0]))], 2);
  ++tick;
  delay(1000);
}
`}
// The input contract is deliberately small. Never reorder or interpolate samples.
function parseCapture(input){
 const lines=input.replace(/^\uFEFF/,'').split(/\r\n?|\n/),rows=[],problems=[];
 let cols=0,col=0,timeIndex=-1,firstData=-1,gaps=0,firstTime=null;
 const issue=(line,msg)=>problems.push({line,msg});
 let end=lines.length;
 while(end&&!lines[end-1].trim())end--;
 for(let i=0;i<end;i++){
  const text=lines[i];
  if(!text.trim()){
   if(firstData>=0&&cols===1)issue(i+1,'单列数据中间的空行按丢样处理。请核对原始记录。');
   continue;
  }
  const cells=text.split(/[,，;\t]/).map(s=>s.trim().replace(/^"(.*)"$/,'$1').trim());
  if(firstData<0){
   firstData=i;
   const names=cells.map(v=>v.toLowerCase().replace(/[\s_°()（）]/g,''));
   const h=names.findIndex(s=>['温度','温度c','温度℃','tempc','temperature','temperaturec','temp','celsius'].includes(s));
   if(h>=0){
    col=h;timeIndex=names.findIndex(s=>['时间s','times','time','时间','sec','秒','t','s','second'].includes(s));cols=cells.length;
    if(cols>1&&timeIndex<0){issue(i+1,'表头缺少秒数列，请将时间列命名为 time_s。');break}
    firstData=i+1;
    continue;
   }
   if(cells.length<=2){cols=cells.length;col=cols-1;timeIndex=cols===2?0:-1}
  }
  if(rows.length>=600){issue(i+1,'最多分析 600 条，请截取一段数据。');break}
  if(!cols||cells.length!==cols){issue(i+1,'列数不一致。可选单列温度，或用“秒数,温度”两列。');continue}
  // 单列每一行占一秒。按原始行号而非有效行数计时，坏行不能把前后读数拼接成连续命中。
  const val=cells[col],t=timeIndex<0?i-firstData:Number(cells[timeIndex]);
  if(timeIndex>=0&&(!/^\d+(?:\.\d+)?$/.test(cells[timeIndex])||t>1e9)){issue(i+1,'时间应为非负秒数。');continue}
  if(!/^-?\d+(?:\.\d+)?$/.test(val)||+val< -50||+val>150){issue(i+1,'温度需在 −50 至 150 °C 之间，请去掉单位或补全空值。');continue}
  const last=rows.at(-1);
  if(last&&t<=last.t){issue(i+1,t===last.t?'时间戳重复，请核对该行。':'时间倒退，请按采样顺序整理。');continue}
  const gap=last&&Math.abs(t-last.t-1)>.000001;
  if(gap){gaps++;firstTime??=i+1}
  rows.push({t,v:+val,line:i+1,gap:!!gap});
 }
 const vals=rows.map(r=>r.v);
 return {rows,problems,gaps,firstTime,assumed:timeIndex<0,min:Math.min(...vals),max:Math.max(...vals),avg:vals.reduce((s,v)=>s+v,0)/(rows.length||1)}
}
function captureTransfer(data){
 const rows=data.rows.slice(-60);
 if(data.problems.length)return {error:'先按行号修正数据，再送入实验。'};
 if(rows.length<4)return {error:'至少需要 4 条有效读数。'};
 if(rows.slice(1).some(r=>r.gap))return {error:'实验按每秒一次回放，请选取连续采样的片段。'};
 if(rows.some(r=>r.v<70||r.v>85||Number(r.v.toFixed(2))!==r.v))return {error:'实验温区为 70 至 85 °C，最多两位小数。其余数据可在此查看、导出。'};
 return {series:rows.map(r=>r.v)};
}
function temperaturePlot(data,pos){
 const a=data.rows,hi=Math.ceil(data.max)+1,lo=Math.floor(data.min)-1;
 const x=i=>55+(a[i].t-a[0].t)/(a.at(-1).t-a[0].t||1)*550,y=v=>205-175*(v-lo)/(hi-lo);
 const line=a.map((row,i)=>(i&&!row.gap?'L':'M')+x(i).toFixed(2)+' '+y(row.v).toFixed(2)).join(' ');
 return `<svg viewBox="0 0 636 250" role="img" aria-label="温度曲线，横轴为秒，纵轴为摄氏度。共 ${a.length} 条，最高 ${data.max}，最低 ${data.min}"><g font-size="15" fill="#a7b3bf">
 ${[0,1,2,3,4].map(i=>{const v=lo+(hi-lo)*i/4;return `<path d="M55 ${y(v)}H605" stroke="#343a40"/><text x="48" text-anchor="end" y="${y(v)+5}">${+v.toFixed(1)}</text>`}).join('')}
 <text x="55" y="235">${a[0].t} s</text>${a.length>1?`<text x="605" y="235" text-anchor="end">${a.at(-1).t} s</text>`:''}</g>
 <path d="${line}" stroke="#bcf751" fill="none" stroke-linejoin="round" stroke-width="2.8"/>
 ${a.map((v,i)=>v.gap||a.length<65||a[i+1]?.gap?`<circle cx="${x(i)}" cy="${y(v.v)}" r="3" fill="${v.gap?'#ffab70':'#bcf751'}"/>`:'').join('')}
 <path d="M${x(pos)} 18V210" stroke="#d6eaed" stroke-dasharray="5 4"/><circle cx="${x(pos)}" cy="${y(a[pos].v)}" r="6" stroke="#fff" fill="#548ac0" stroke-width="2"/></svg>`;
}
let captureBuffer=null;
async function serialSession(port,baud,job,feed){
 let reader,opened=false;
 try{
  if(job.stopped)return;
  await port.open({baudRate:baud});opened=true;
  if(job.stopped)return;
  reader=port.readable.getReader();job.cancel=()=>reader.cancel().catch(()=>{});
  const decoder=new TextDecoder();let rest='';
  while(!job.stopped){
   const {value,done}=await reader.read();if(done)break;
   rest+=decoder.decode(value,{stream:true});
   if(rest.length>65536)throw Error('Data overflow');
   const lines=rest.split(/\r?\n/);rest=lines.pop();
   if(lines.length&&!job.stopped)feed(lines);
  }
 }finally{
  job.cancel=null;
  if(reader){try{await reader.cancel()}catch{}reader.releaseLock()}
  if(opened)await port.close();
 }
}
function capturePage(){
 track('capture');
 frame(`${crumbs([['floor','实训中心'],[null,'温度采集台']])}<div class="page-title"><div><h1>温度采集台</h1><p>先用示例看曲线，再换成设备日志。采样原文仅在本页会话中保留，送入实验的数值会存到本机。</p></div><button class="btn secondary sm" id="saveCsv">${icon('download')}导出有效数据</button></div>
 <div class="capture-grid">
 <section class="panel"><h2>采样输入</h2><div class="actions"><label class="btn secondary sm" for="openCsv">选择文件<input type="file" class="sr-only" id="openCsv" accept=".csv,.tsv,.txt"></label><button id="sampleOK" class="link">示例数据</button><button id="sampleBad" class="link">异常日志</button></div>
 <p>可粘贴单列温度，每行按一秒计，中间的空行或坏行会留下时间缺口。也可用逗号或制表符分隔秒数和温度。支持 UTF-8 文件，最多 600 条。</p>
 <textarea rows="10" aria-label="采样原文" id="rawSamples" spellcheck="false" maxlength="65536"></textarea>
 <div class="section-row"><small id="originLabel"></small><button class="link" id="clearData">清空</button></div><p id="fileNote" role="status"></p>
 <details id="boardIntro"><summary>从开发板串口读取</summary>
 <p>仅接收按行输出的文本，不下发控制指令。请选自己的教学开发板，关闭占用串口的监视器。采集时每秒一行，最多保留最近 600 行。</p>
 <div class="actions"><div class="presets"><button data-speed="9600" aria-pressed="true">9600</button><button data-speed="115200" aria-pressed="false">115200</button></div><button id="connectPort" class="btn secondary sm">选择串口</button></div><p role="status" id="portNote"></p>
 <p>下面的 Arduino 示例每秒发送一组模拟读数，不需要外接温度计。在开发板上运行示例后，选择 9600 波特率。</p><button class="link" id="boardDownload">${icon('download',16)}下载 Arduino 示例</button>${codeBlock(sensorSketch())}
 </details></section>
 <section class="panel capture-display"><div class="section-row"><h2>温度趋势</h2><small>°C</small></div>
 <div id="sampleTotals"></div><div id="samplePlot"></div>
 <input id="captureCursor" type="range" min="0" max="0" aria-label="逐点查看采样值"><div id="captureRead"></div>
 <div id="cleanStatus" role="status"></div><div class="actions"><button id="sendData" class="btn primary sm">${icon('flask',17)}送入告警实验</button>${link('lab/industrial','打开实验','book','secondary sm')}</div><p id="transferTip"></p>
 </section></div>`,'capture-page');
 const raw=$('#rawSamples'),cursor=$('#captureCursor'),send=$('#sendData'),portButton=$('#connectPort'),note=$('#portNote'),choose=$('#openCsv');
 let data,transfer,mode= captureBuffer?.label||'示例数据',job=null,baud=9600,live=true,serialRows=[],revision=0,timer;
 raw.value=captureBuffer?.raw??streamExample();
 function plot(){
  const n=+cursor.value,r=data.rows[n];
  $('#samplePlot').innerHTML=r?temperaturePlot(data,n):'<p>还没有有效读数。载入示例，或在输入区粘贴数据。</p>';
  $('#captureRead').textContent=r?`第 ${r.line} 行　${r.t} s　${r.v} °C`:'';
 }
 function refresh(){
  if(!live)return;revision++;
  captureBuffer={label:mode,raw:raw.value};$('#originLabel').textContent=mode;
  data=parseCapture(raw.value);transfer=captureTransfer(data);
  const total=data.rows.length,bad=data.problems.length;
  $('#sampleTotals').innerHTML=[['读数',total],['最低',data.min],['最高',data.max],['均值',+data.avg.toFixed(2)]].map(([k,v])=>`<span>${k}<b>${total?v:'—'}</b></span>`).join('');
  cursor.max=Math.max(0,total-1);cursor.value=cursor.max;cursor.disabled=total<2;plot();
  const gap=data.gaps?`有 ${data.gaps} 处间隔不等于 1 秒，首处在第 ${data.firstTime} 行，曲线在此断开。`:'';
  const errors=bad?`有 ${bad} 处格式错误。点击下方行号定位。${total?'导出会跳过错误行，保留原秒数。':''}`:'';
  const message=total&&data.assumed?'单列按每秒一次解释。':'';
  $('#cleanStatus').innerHTML=`<p>${message}${gap}${errors}${total&&!bad&&!data.gaps?'数据检查通过。':''}</p>`
   +data.problems.slice(0,5).map(v=>`<button data-line="${v.line}">第 ${v.line} 行 · ${v.msg}</button>`).join('');
  $('#transferTip').textContent=transfer.error||`将最后 ${transfer.series.length} 条读数从第 0 秒开始回放，沿用现有阈值。`;
  send.disabled=!!transfer.error||!!job;$('#saveCsv').disabled=!total;
 }
 function load(s,label){raw.value=s;mode=label;$('#fileNote').textContent='';refresh()}
 cursor.oninput=plot;
 raw.oninput=()=>loadTyped();
 function loadTyped(){mode='手动编辑';$('#fileNote').textContent='';refresh()}
 $('#clearData').onclick=()=>{load('','手动输入');raw.focus()};
 $('#sampleOK').onclick=()=>load(streamExample(),'示例数据');
 $('#sampleBad').onclick=()=>load('time_s,temp_c\n0,78\n1,79\n1,81\n3,ERR\n4,82\n5,83\n6,74','异常日志');
 $('#cleanStatus').onclick=e=>{const n=+e.target.dataset.line;if(!n)return;const lines=raw.value.split('\n'),i=lines.slice(0,n-1).join('\n').length+(n>1?1:0);raw.focus();raw.setSelectionRange(i,i+lines[n-1].length);raw.scrollTop=(n-2)*parseFloat(getComputedStyle(raw).lineHeight)};
 choose.onchange=async()=>{const f=choose.files[0];if(!f)return;choose.value='';const token=++revision;
  try{if(f.size>65536)throw Error();const s=new TextDecoder('utf-8',{fatal:true}).decode(await f.arrayBuffer());if(token!==revision||job||!live)return;load(s,f.name)}
  catch{if(live&&token===revision)$('#fileNote').textContent='未能读取，请选用 64 KB 以内的 UTF-8 纯文本文件。'}
 };
 $('#saveCsv').onclick=()=>csvFile('温度采样.csv',['time_s','temp_c'],data.rows.map(r=>[r.t,r.v]));
 send.onclick=()=>{
  if(transfer.error||job)return;const series=transfer.series;const prev=state.drafts.industrial||{};
  const apply=()=>{state.drafts.industrial={hi:prev.hi||80,lo:prev.lo||79,series,t:series.length-1};persist();location.hash='lab/industrial'};
  if(!prev.series)return apply();
  dialog('替换自定义温度序列？',`<p>实验中已有 ${prev.series.length} 条自定义读数。替换后会保留阈值和之前的验收记录。</p><div class="actions">${action('close','取消')}<button class="btn primary" id="replaceSeries">确认替换</button></div>`);
  $('#replaceSeries').onclick=apply;
 };
 $('#boardDownload').onclick=()=>download('ForgeLabTemperature.ino',sensorSketch());
 for(const b of $$('[data-speed]'))b.onclick=()=>{baud=Number(b.dataset.speed);for(const c of $$('[data-speed]'))c.setAttribute('aria-pressed',c===b)};
 function lock(b){
  raw.readOnly=b;for(const c of $$('[data-speed],#sampleOK,#sampleBad,#openCsv,#clearData'))c.disabled=b;
  portButton.textContent=b?'停止采集':'选择串口';send.disabled=b||!!transfer.error;
 }
 const stop=()=>{if(job){job.stopped=true;job.cancel?.()}};
 if(!navigator.serial?.requestPort){portButton.disabled=true;note.textContent='当前环境无法访问串口。可从串口监视器复制数据到上方，或导入 CSV。'}
 else note.textContent='连接后第一批数据将替换当前输入。仅在你选择端口后开始读取。';
 portButton.onclick=async()=>{
  if(job){stop();note.textContent='正在结束采集…';return}
  const active=job={stopped:false};serialRows=[];lock(true);note.textContent='等待选择端口…';
  try{
   const port=await navigator.serial.requestPort();
   if(!live||active.stopped)return;
   note.textContent='等待数据，请检查波特率和换行符。';
   await serialSession(port,baud,active,lines=>{
    // 保留空行的位置，让手动输入、文件与串口共用相同的丢样判据。
    serialRows.push(...lines.map(v=>v.length>100?'行长超过 100 字符':v));serialRows=serialRows.slice(-600);
    if(!timer)timer=setTimeout(()=>{timer=null;if(live&&serialRows.length)load(serialRows.join('\n'),'串口采集')},150);
    note.textContent='接收中，停止采集后可将数据送入实验。';
   });
   if(live)note.textContent='采集已结束。';
  }catch(e){if(live)note.textContent=e.name==='NotFoundError'?'已取消选择。':'未能读取端口。检查连接、访问权限和端口占用，也可以导入日志。'}
  finally{clearTimeout(timer);timer=null;job=null;if(live){if(serialRows.length)load(serialRows.join('\n'),'串口采集');lock(false)}}
 };
 refresh();window.addEventListener('pagehide',stop);cleanup=()=>{live=false;clearTimeout(timer);window.removeEventListener('pagehide',stop);stop()};
}

