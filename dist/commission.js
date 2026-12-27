/* Offline, fictional acceptance fixtures. The reference traces are independent
   of the solver. Each frame represents a one-second observation window. */
(() => {
  'use strict';
  const topics = ['factory/line1/pumpA/temp', 'factory/line1/pumpB/temp'];
  const choices = [
    {name:'寄存器换算', options:['× 1','× 0.1','× 0.01'], info:'标定记录中，寄存器 760 对应 76.0 °C。A、B 两台泵采用相同标定。'},
    {name:'MQTT 订阅', options:['pumpB','+','pumpA'], info:'把第三层设备名填入 factory/line1/…/temp。只允许接收 A 泵的消息。'},
    {name:'连续确认', options:['1 次','2 次','3 次'], info:'连续两次 ≥ 80 °C 才触发，连续两次 ≤ 75 °C 才恢复。缺样中断计数，保留当前告警。'},
    {name:'画面过期', options:['不标记','1 秒','2 秒'], info:'沿用最近一次读数。距采样满 2 秒时标记过期，收到新样本后恢复。'}
  ];
  const hints = [
    '把标定温度除以对应的原始数值，得到每个计数代表多少摄氏度。对照标定记录检查小数点。',
    '如果同一秒收到两台设备的消息，后到的 B 泵读数会覆盖 A 泵。检查订阅主题里是否用了通配符。',
    '在边界工况查看第 1、2 秒。两次恰好达到 80 °C，画面只应在第二次进入告警。',
    '在断流工况查看第 2、3 秒。最后一条有效读数来自第 1 秒。过期时间应从这条样本起算。'
  ];
  const fixtures = [
    {name:'波动回放', intro:'A 泵短时升温，随后发生两次持续高温。第 1 秒的尖峰不应触发告警。',raw:[760,800,799,800,815,787,750,749,760,810,800,750,745], active:'0000111000110'},
    {name:'正常运行', intro:'A 泵温度始终低于 80 °C。旁路的 B 泵此时偏热，检查订阅是否串台。',raw:[720,745,751,770,786,795,799,790],active:'00000000'},
    {name:'边界值', intro:'恰好 80 °C 或 75 °C 也算一次命中。中途出现的 75.1 °C 应打断恢复计数。',raw:[799,800,800,750,751,750,750,801,799,800,800],active:'00111100001'},
    {name:'断流重连', intro:'第 2–4 秒和第 7 秒 A 泵没有上报，B 泵继续工作。检查过期提示、告警保持和恢复计数。',raw:[810,820,null,null,null,760,750,null,750,740,799],active:'01111111100',stale:[3,4]}
  ];
  const decimal = v => Number.isFinite(v) ? Number(v.toFixed(2)).toString() : '—';
  const value = v => Number.isFinite(v) ? decimal(v)+' °C' : '—';
  const badge = (a, s) => (a ? '告警' : '正常') + (s ? ' · 过期' : '');
  const filterName = v => 'factory/line1/'+choices[1].options[v[1]]+'/temp';
  const size = fixtures.reduce((n,c)=>n+c.raw.length,0);
  function run(config,fixture){
    const scale=[1,10,100][config[0]], target=filterName(config), required=config[2]+1;
    const ttl=[Infinity,1,2][config[3]];
    let last=null, tLast=-1, tRef=-1, ref=null, on=false, count=0;
    const points=fixture.raw.map((raw,t)=>{
      const other=[823,817,826,830,822,828][t%6];
      const pack=[raw,other].map((n,i)=>({topic:topics[i],raw:n,temp:n===null?null:n/scale,pump:i?'B':'A'}));
      const packets=pack.filter(m=>m.raw!==null && (target===m.topic || config[1]===1));
      const received=packets[packets.length-1];
      const was=on;
      if(received){
        tLast=t;
        last=received.temp;
        count=(on?last<=75:last>=80) ? count+1 : 0;
        if(count>=required){on=!on;count=0}
      }else count=0;
      if(raw!==null){ref=raw/10;tRef=t}
      const age=t-tLast, referenceAge=t-tRef;
      const stale=age>=ttl, expectedStale=(fixture.stale||[]).includes(t);
      const expectedOn=fixture.active[t]==='1';
      const errors=[];
      if(raw!==null && raw/scale!==ref)errors.push(0);
      if(packets.length!==(raw===null?0:1) || (received&&received.pump!=='A'))errors.push(1);
      if(on!==expectedOn)errors.push(2);
      if(stale!==expectedStale || age!==referenceAge || last!==ref)errors.push(3);
      return {t,raw,other,ref,pack,packets,last,count,on,stale,expectedOn,expectedStale,age,errors,action:was===on?'':on?'触发':'恢复'};
    });
    return {points,pass:points.every(p=>!p.errors.length),fail:points.filter(p=>p.errors.length),events:points.filter(p=>p.action)};
  }
  function inspect(config){
    const cases=fixtures.map(c=>run(config,c));
    return {cases, passed:cases.filter(c=>c.pass).length, matches:size-cases.reduce((s,c)=>s+c.fail.length,0)};
  }
  const safe = x=>Array.isArray(x)&&x.length===4&&choices.every((_,i)=>Number.isInteger(x[i])&&x[i]>=0&&x[i]<3);
  const parts=['M10 5a2 2 0 0 1 4 0v8a5 5 0 1 1-4 0zM12 10v7m6-11h2m-2 4h2','M3 7h6m6 0h6M3 17h12m4 0h2M9 4v6h6V4zM15 14v6h4v-6z','M3 8q9-9 18 0M6 12q6-6 12 0M9 16q3-3 6 0M12 20h.01','M2 12h5l3-8 4 16 3-8h5','M3 4h18v13H3zM12 17v3m-5 0h10M6 13l4-4 3 3 5-5'];
  const icon = i=>'<svg width="20" height="20" viewBox="0 0 24 24" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" fill="none" aria-hidden="true"><path d="'+parts[i]+'"/></svg>';
  const css=`
  .fc-pump{--fp-text:#afb7be;--fp-muted:#a3adb7;--fp-warn:#ffb275;--fp-green:#bcf751;--fp-bg:#191b1f;--fp-line:#32363d;color:#f3f6f8;font-size:1rem;line-height:1.5}
  .fc-pump *{box-sizing:border-box}
  .fc-pump h2,.fc-pump h3,.fc-pump p,.fc-pump figure{margin:0}
  .fc-pump h2{font-size:1.17rem;font-weight:650;line-height:1.4}
  .fc-pump p{color:var(--fp-text);line-height:1.7}
  .fc-pump .fc-small,.fc-pump small{font-size:.9rem;line-height:1.55}
  .fc-pump button{color:#e1e6ec;background:#22252b;border:1px solid #41454c;border-radius:8px;padding:8px 13px;cursor:pointer;line-height:1.45;font-size:.93rem;font-family:inherit}
  .fc-pump button:hover{background:#30343b;border-color:#68707a}
  .fc-pump button:focus-visible{outline:2px solid var(--fp-green);outline-offset:2px}
  .fc-pump button[aria-pressed=true]{background:#bcf75112;color:var(--fp-green);border-color:#9bc853a1}
  .fc-pump button.fc-go{background:var(--fp-green);border-color:var(--fp-green);color:#17200f;font-weight:670;flex:1}
  .fc-pump button.fc-go:hover{background:#d0ff7c}
  .fc-pump .fc-yes{color:var(--fp-green)}
  .fc-pump .fc-no{color:var(--fp-warn)}
  .fc-pump .fc-mono{font-family:var(--mono,monospace);font-variant-numeric:tabular-nums}
  .fc-pump .fc-card{background:var(--fp-bg);border:1px solid var(--fp-line);border-radius:14px;padding:21px;min-width:0}
  .fc-pump .fc-flex{display:flex;align-items:center;gap:10px;flex-wrap:wrap}
  .fc-pump .fc-between{justify-content:space-between}
  .fc-pump .fc-intro{margin-bottom:17px;max-width:75ch;color:#c9ced4}
  .fc-pump .fc-main{display:grid;grid-template-columns:minmax(0,1.7fr) minmax(330px,1fr);align-items:start;gap:18px}
  .fc-pump .fc-flow{display:grid;gap:12px;grid-template-columns:repeat(5,minmax(0,1fr));margin:0 0 18px}
  .fc-pump .fc-node{min-width:0;position:relative;border-radius:12px;padding:15px 18px;background:#191d21;border:1px solid var(--fp-line)}
  .fc-pump .fc-node+.fc-node:before{content:"";position:absolute;right:100%;top:50%;height:2px;width:14px;background:#6a737f}
  .fc-pump .fc-node span{display:flex;align-items:center;gap:8px;color:var(--fp-text);font-size:.9rem}
  .fc-pump .fc-node svg{color:#a3b4c6}
  .fc-pump .fc-node strong{display:block;overflow-wrap:anywhere;line-height:1.3;font-size:1.18rem;margin:10px 0 4px;font-weight:610}
  .fc-pump .fc-node small{color:var(--fp-muted)}
  .fc-pump .fc-node.fc-issue{border-color:#a97148;background:linear-gradient(145deg,#29221e,#1d1d21)}
  .fc-pump .fc-node.fc-issue svg,.fc-pump .fc-node.fc-issue strong{color:var(--fp-warn)}
  .fc-pump .fc-tools{margin:15px 0 10px;gap:8px}
  .fc-pump .fc-tools button{flex:auto}
  .fc-pump .fc-waves{position:relative;background:#101316;border:1px solid #31363a;border-radius:10px;padding:14px 8px 10px;margin:13px 0}
  .fc-pump .fc-plot{display:block;width:100%;touch-action:pan-y;cursor:crosshair}
  .fc-pump .fc-key{display:flex;flex-wrap:wrap;font-size:.85rem;color:var(--fp-muted);justify-content:center;gap:7px 18px}
  .fc-pump .fc-key span{display:flex;align-items:center;gap:6px}
  .fc-pump .fc-key span:before{content:'';width:15px;height:3px;background:var(--fp-green)}
  .fc-pump .fc-key span:nth-child(2):before{background:repeating-linear-gradient(90deg,#8db8ff 0 5px,transparent 5px 7px)}
  .fc-pump .fc-key span:last-child:before{background:#fe984465;height:10px}
  .fc-pump .fc-scrub{display:flex;align-items:center;gap:12px;margin:12px 0}
  .fc-pump .fc-scrub input{accent-color:var(--fp-green);min-width:0;flex:1;cursor:pointer}
  .fc-pump .fc-scrub button{min-width:71px}
  .fc-pump .fc-scrub output{min-width:54px;text-align:right;font-family:var(--mono,monospace);color:#e7ecf0}
  .fc-pump .fc-readout{display:grid;grid-template-columns:repeat(2,1fr);gap:10px}
  .fc-pump .fc-readout>div{border:1px solid var(--fp-line);border-radius:9px;padding:11px 15px;background:#131519}
  .fc-pump .fc-readout small{display:block;color:var(--fp-muted);margin-bottom:3px}
  .fc-pump .fc-readout strong{font-size:1rem;font-weight:580}
  .fc-pump .fc-packets{font-size:.9rem;line-height:1.6;margin-top:14px}
  .fc-pump .fc-packets>div,.fc-pump .fc-packets>section>div{display:flex;align-items:center;flex-wrap:wrap;gap:5px 12px;padding:4px 0}
  .fc-pump .fc-packets code{color:#c2c9d1;overflow-wrap:anywhere}
  .fc-pump .fc-packets b{font-weight:520;margin-left:auto}
  .fc-pump .fc-settings{display:flex;flex-direction:column;gap:16px}
  .fc-pump .fc-opts{display:grid;gap:6px;grid-template-columns:repeat(3,1fr);margin:9px 0 6px}
  .fc-pump .fc-opts button{padding:7px 4px}
  .fc-pump .fc-settings h3{font-size:1rem;font-weight:620}
  .fc-pump .fc-settings section{border-top:1px solid var(--fp-line);padding-top:14px}
  .fc-pump .fc-settings p{font-size:.9rem;overflow-wrap:anywhere}
  .fc-pump .fc-footnote{font-size:.875rem;color:var(--fp-muted);margin-top:12px}
  .fc-pump .fc-evidence{margin-top:18px}
  .fc-pump .fc-result{margin-top:13px;border-radius:9px;background:#14161a;padding:13px 16px}
  .fc-pump .fc-result p{margin-top:5px}
  .fc-pump .fc-tests{display:grid;grid-template-columns:repeat(4,minmax(0,1fr));gap:11px;margin-top:14px}
  .fc-pump .fc-tests button{text-align:left;padding:12px 14px}
  .fc-pump .fc-tests small{display:block;color:var(--fp-text);margin-top:4px}
  .fc-pump .fc-log{margin-top:15px;border-top:1px solid var(--fp-line);padding-top:14px}
  .fc-pump .fc-log summary{font-size:.95rem;color:#c2cbd4}
  .fc-pump table{width:100%;border-collapse:collapse;white-space:nowrap;color:#d4dce4;font-size:.9rem}
  .fc-pump th,.fc-pump td{border-bottom:1px solid var(--fp-line);padding:8px 10px;text-align:left}
  .fc-pump th{color:var(--fp-muted);font-weight:550}
  .fc-pump tr.fc-row{background:#bcf7510d}
  .fc-pump .fc-scroll{overflow:auto;max-height:340px}
  .fc-pump .fc-message{margin-top:11px}
  .fc-pump .fc-message:empty{display:none}
  @media(max-width:990px){.fc-pump .fc-main{grid-template-columns:1fr}.fc-pump .fc-settings{display:grid;grid-template-columns:1fr 1fr;gap:15px 20px}.fc-pump .fc-settings>div{grid-column:1/-1}.fc-pump .fc-node{padding:12px 11px}.fc-pump .fc-node strong{font-size:1.05rem}}
  @media(max-width:735px){.fc-pump .fc-flow{grid-template-columns:1fr 1fr;gap:8px}.fc-pump .fc-node+.fc-node:before{display:none}.fc-pump .fc-node:last-child{grid-column:1/-1}.fc-pump .fc-node{padding:10px 12px}.fc-pump .fc-node strong{margin:5px 0 2px}.fc-pump .fc-node:last-child strong{display:inline-block;margin-right:15px}.fc-pump .fc-card{padding:16px}.fc-pump .fc-tests{grid-template-columns:1fr 1fr}.fc-pump .fc-settings{grid-template-columns:1fr}.fc-pump .fc-key{gap:6px 10px}.fc-pump .fc-tools{display:grid;grid-template-columns:1fr 1fr}.fc-pump .fc-readout>div{padding:10px}.fc-pump .fc-readout strong{font-size:.92rem}.fc-pump .fc-waves{padding:8px 3px}.fc-pump .fc-reply{width:100%}.fc-pump .fc-packets code{font-size:.82rem}.fc-pump .fc-tests button{padding:10px}.fc-pump .fc-packets>div,.fc-pump .fc-packets>section>div{gap:5px 8px}}
  `;

  window.commission = function commission(el,previous,save){
    const cfg=safe(previous?.values)?Array.from(previous.values):[0,0,0,0];
    let tests=inspect(cfg),accepted=previous?.done===true && tests.passed===fixtures.length;
    let selected=0,time=4,handle=null,verified=accepted;
    const root=document.createElement('div');
    const q=sel=>root.querySelector(sel),qa=sel=>Array.from(root.querySelectorAll(sel));
    root.className='fc-pump';
    root.innerHTML=`<style>${css}</style>
      <p class="fc-intro">冷却泵 A 的监控画面和现场记录对不上。对照信号链与基准温度，逐项修正联调参数，再用四组工况验收。</p>
      <div class="fc-flow" data-flow></div>
      <div class="fc-main">
        <div class="fc-card">
          <div class="fc-flex fc-between"><h2>泵 A · 信号回放</h2><small>每秒采样 1 次</small></div>
          <div class="fc-flex fc-tools" role="group" aria-label="选择回放工况">${fixtures.map((d,i)=>`<button type="button" data-scene="${i}">${d.name}</button>`).join('')}</div>
          <p class="fc-small" data-context></p>
          <figure class="fc-waves"><div data-plot></div>
            <figcaption class="fc-key"><span>画面读数</span><span>基准温度</span><span>当前配置告警</span></figcaption>
          </figure>
          <div class="fc-scrub"><button type="button" data-play>播放</button><input data-step aria-label="回放采样时刻，单位秒" type="range" min="0" step="1"><output data-time></output></div>
          <div class="fc-readout" data-read></div>
          <div class="fc-packets"><div>网关上报 <small>每秒按 A、B 顺序发布，画面采用最后一条匹配消息。</small></div><section data-packets></section></div>
          <details class="fc-log"><summary>查看逐秒记录</summary><div class="fc-scroll" data-log></div></details>
        </div>
        <div class="fc-card fc-settings">
          <div class="fc-flex fc-between"><h2>联调参数</h2><small data-status></small></div>
          ${choices.map((part,i)=>`<section><h3>${part.name}</h3>
            <div role="group" aria-label="${part.name}" class="fc-opts">${part.options.map((o,j)=>`<button type="button" data-set="${i}" data-choice="${j}" aria-label="${part.name} ${o}">${o}</button>`).join('')}</div>
            <p>${part.info}</p></section>`).join('')}
          <div><div class="fc-flex"><button class="fc-go" type="button" data-test>运行验收</button><button type="button" data-reset>复现故障</button></div>
            <div class="fc-message fc-small" role="status" data-msg></div></div>
        </div>
      </div>
      <div class="fc-card fc-evidence">
        <div class="fc-flex fc-between"><h2>验收记录</h2><button type="button" data-csv>导出逐秒数据 CSV</button></div>
        <div data-report></div>
      </div>
      <p class="fc-footnote">虚拟产线 · 每组工况独立回放，初始不告警。所有样本与验收条件仅用于本次练习。</p>`;
    el.appendChild(root);
    const play=q('[data-play]'),step=q('[data-step]'),plot=q('[data-plot]'),msg=q('[data-msg]');
    const now=()=>tests.cases[selected];
    const optString=()=>choices.map((c,i)=>c.name+' '+c.options[cfg[i]]).join('，');
    const completed=()=>`冷却泵 A 联调通过，四组工况共 ${size} 个采样时刻均符合预期。${optString()}。波动回放第 4、10 秒触发，第 7、12 秒恢复。`;
    const record=()=>save({done:accepted,values:cfg.slice(),summary:accepted?completed():`冷却泵 A · ${optString()}。${verified?'已通过 '+tests.passed+' / 4 组验收。':'参数已保存，待运行验收。'}`});
    function graph(points,p){
      const compact=el.clientWidth>0&&el.clientWidth<650;
      const W=compact?425:680,H=compact?250:258;
      const x0=compact?47:57,x1=W-24,y0=21,y1=H-37;
      const low=Math.min(72,...points.map(r=>r.last)),high=Math.max(84,...points.map(r=>r.last));
      const inc=high-low>150?200:high-low>40?20:5;
      const floor=Math.floor((low-.05)/inc)*inc,ceil=Math.ceil((high+.05)/inc)*inc;
      const X=i=>x0+(x1-x0)*i/(points.length-1),Y=v=>y1-(v-floor)*(y1-y0)/(ceil-floor);
      const coords=k=>points.map(r=>X(r.t)+','+Y(r[k])).join(' ');
      const labels=[];
      for(let n=floor;n<=ceil;n+=inc)labels.push(n);
      const delta=X(1)-X(0);
      const match=points.every(r=>r.ref===r.last);
      plot.innerHTML=`<svg class="fc-plot" viewBox="0 0 ${W} ${H}" role="img" aria-label="第 ${p.t} 秒，基准 ${value(p.ref)}，画面 ${value(p.last)}。${match?'两条曲线重合。':''}">
        <g font-size="${compact?16:15}" font-family="monospace" fill="#a3afb8">
          ${labels.map(n=>`<path d="M${x0} ${Y(n)}H${x1}" stroke="#2b343a"/><text x="${x0-8}" y="${Y(n)+5}" text-anchor="end">${n}°</text>`).join('')}
          ${points.map(r=>`<path d="M${X(r.t)} ${y0}V${y1}" stroke="#283239"/>${!compact||r.t%2===0?`<text x="${X(r.t)}" y="${y1+25}" text-anchor="middle">${r.t}s</text>`:''}`).join('')}
        </g>
        ${points.map(r=>r.on?`<rect x="${X(r.t)-delta*.46}" width="${delta*.92}" y="${y0}" height="${y1-y0}" fill="#f6954929"/>`:'').join('')}
        <polyline fill="none" stroke-width="3.6" stroke="#bcf751" points="${coords('last')}" stroke-linejoin="round"/>
        <polyline fill="none" stroke-width="2.5" stroke="#81b2ff" stroke-dasharray="6 7" points="${coords('ref')}" stroke-linejoin="round"/>
        ${points.map(r=>`<circle cx="${X(r.t)}" cy="${Y(r.last)}" r="3" stroke="#bcf751" stroke-width="1.4" fill="${r.age?'#14181b':'#bcf751'}"/>`).join('')}
        <path d="M${X(p.t)} ${y0-7}V${y1}" stroke="#e6edf1" stroke-dasharray="4 4"/>
        <circle cx="${X(p.t)}" cy="${Y(p.last)}" r="5" stroke="#feffff" stroke-width="2" fill="#bcf751"/>
      </svg>`;
      plot.onclick=e=>{
        const bounds=plot.getBoundingClientRect();
        if(!bounds.width)return;
        const ix=Math.round(((e.clientX-bounds.left)*W/bounds.width-x0)/delta);
        time=Math.max(0,Math.min(points.length-1,ix)); stop();paint();
      };
    }
    function paint(){
      const cs=now(),rows=cs.points,p=rows[time], err=p.errors;
      step.max=rows.length-1;step.value=time;q('[data-time]').textContent=time+' s';
      q('[data-context]').textContent=fixtures[selected].intro;
      qa('[data-scene]').forEach(b=>b.setAttribute('aria-pressed',String(+b.dataset.scene===selected)));
      qa('[data-set]').forEach(b=>b.setAttribute('aria-pressed',String(+b.dataset.choice===cfg[+b.dataset.set])));
      const flow=[
        ['传感器 A',p.raw===null?'缺样':p.raw+' 计数','第 '+time+' 秒'],
        ['网关换算',value(p.pack[0].temp),'系数 '+choices[0].options[cfg[0]]],
        ['MQTT 订阅',p.packets.length?p.packets.map(m=>m.pump).join('、')+' 泵':'无消息',p.packets.length+' 条匹配'],
        ['告警逻辑',p.on?'告警':'正常',p.action?'本秒'+p.action:'已连续命中 '+p.count+' 次'],
        ['监控画面',value(p.last),p.stale?'已过期 · '+p.age+' s 前':p.age?'沿用 '+p.age+' s 前的值':'收到新值']
      ];
      q('[data-flow]').innerHTML=flow.map(([name,v,detail],i)=>`<div class="fc-node ${err.includes(i-1)?'fc-issue':''}"><span>${icon(i)}${name}</span><strong>${v}</strong><small>${detail}</small></div>`).join('');
      graph(rows,p);
      q('[data-read]').innerHTML=`<div><small>第 ${time} 秒 · 基准</small><strong>${value(p.ref)}　${badge(p.expectedOn,p.expectedStale)}</strong></div>
        <div><small>当前配置 · ${err.length?'有偏差':'符合预期'}</small><strong class="${err.length?'fc-no':'fc-yes'}">${value(p.last)}　${badge(p.on,p.stale)}</strong></div>`;
      q('[data-packets]').innerHTML=p.pack.map(m=>`<div><code>${m.topic}</code><span>${m.raw===null?'缺样':value(m.temp)}</span><b class="${p.packets.includes(m)?'fc-yes':''}">${m.raw===null?'未发布':p.packets.includes(m)?'接收':'过滤'}</b></div>`).join('');
      q('[data-log]').innerHTML=`<table><thead><tr>${['秒','寄存器 A','接收源','基准 °C','画面 °C','期望','实际','事件'].map(x=>`<th>${x}</th>`).join('')}</tr></thead><tbody>${rows.map(r=>`<tr class="${r.t===time?'fc-row':''}"><td>${r.t}</td><td>${r.raw??'—'}</td><td>${r.packets.map(m=>m.pump).join('/')||'—'}</td><td>${decimal(r.ref)}</td><td>${decimal(r.last)}</td><td>${badge(r.expectedOn,r.expectedStale)}</td><td class="${r.errors.length?'fc-no':''}">${badge(r.on,r.stale)}</td><td>${r.action||'—'}</td></tr>`).join('')}</tbody></table>`;
    }
    function stop(){
      clearInterval(handle);handle=null;play.textContent=time===now().points.length-1?'重播':'播放';
    }
    function focusScene(id,t){
      selected=id;time=t;stop();paint();
    }
    function report(){
      const panel=q('[data-report]'),s=q('[data-status]');
      s.textContent=accepted?'已通过':verified?'待修正':'待验收';
      s.className=accepted?'fc-yes':verified?'fc-no':'';
      if(!verified){
        panel.innerHTML=`<p class="fc-small" style="margin-top:10px">运行验收将重放全部 ${size} 个采样时刻，逐秒比对温度换算、订阅来源、告警状态和画面时效。更改配置后需重新验收。</p>`;
        return;
      }
      const earliest=tests.cases.find(c=>!c.pass);
      const first=earliest?.fail[0],j=tests.cases.indexOf(earliest);
      const leading=choices.findIndex((_,i)=>tests.cases.some(c=>c.fail.some(p=>p.errors.includes(i))));
      const stage=leading<0?'':choices[leading].name;
      panel.innerHTML=`<div class="fc-result"><b class="${accepted?'fc-yes':'fc-no'}">${tests.passed} / 4 组通过　${tests.matches} / ${size} 个采样时刻符合预期</b>
        <p class="fc-small">${accepted?completed():`「${fixtures[j].name}」第 ${first.t} 秒首次出现偏差。建议先检查${stage}。${hints[leading]}`}</p></div>
        <div class="fc-tests">${tests.cases.map((c,i)=>`<button type="button" data-inspect="${i}"><span class="${c.pass?'fc-yes':'fc-no'}">${fixtures[i].name} · ${c.pass?'通过':'未通过'}</span><small>${c.pass?c.points.length+' 个时刻均符合预期':'定位到第 '+c.fail[0].t+' 秒'}</small></button>`).join('')}</div>`;
      qa('[data-inspect]').forEach(b=>b.onclick=()=>{
        const i=+b.dataset.inspect;focusScene(i,tests.cases[i].fail[0]?.t??tests.cases[i].events[0]?.t??0);
        if(q('[data-flow]').getBoundingClientRect().top<0)q('[data-flow]').scrollIntoView({block:'start'});
      });
    }
    function change(){
      stop();tests=inspect(cfg);accepted=verified=false;
      msg.textContent='参数已更新，运行验收可查看首个偏差。';
      paint();report();record();
    }
    play.onclick=()=>{
      if(handle){stop();return}
      const end=now().points.length-1;
      if(time>=end)time=0;
      paint();play.textContent='暂停';
      handle=setInterval(()=>{time++;paint();if(time>=end)stop()},750);
    };
    step.oninput=()=>{time=Number(step.value);stop();paint()};
    qa('[data-scene]').forEach(b=>b.onclick=()=>focusScene(+b.dataset.scene,0));
    qa('[data-set]').forEach(b=>b.onclick=()=>{
      const i=+b.dataset.set,k=+b.dataset.choice;
      if(cfg[i]!==k){cfg[i]=k;change()}
    });
    q('[data-test]').onclick=()=>{
      stop();tests=inspect(cfg);verified=true;accepted=tests.passed===fixtures.length;
      const i=tests.cases.findIndex(c=>!c.pass);
      if(!accepted)focusScene(i,tests.cases[i].fail[0].t);
      msg.innerHTML=accepted?'<span class="fc-yes">全部通过。下方可导出验收数据。</span>':`<span class="fc-no">${tests.passed} / 4 组通过。已定位到「${fixtures[i].name}」第 ${time} 秒，见下方验收记录。</span>`;
      report();record();
    };
    q('[data-reset]').onclick=()=>{cfg.fill(0);selected=0;time=4;change();msg.textContent='已载入最初的故障配置。'};
    q('[data-csv]').onclick=()=>{
      const csv=[['工况','秒','换算系数','订阅','连续次数','过期秒数','寄存器A','寄存器B','匹配设备','画面温度_C','基准温度_C','画面告警','基准告警','画面过期','基准过期','事件','偏差环节']];
      tests.cases.forEach((c,i)=>c.points.forEach(p=>csv.push([fixtures[i].name,p.t,[1,0.1,0.01][cfg[0]],filterName(cfg),cfg[2]+1,cfg[3]||'不标记',p.raw??'',p.other,p.packets.map(m=>m.pump).join('/'),p.last,p.ref,Number(p.on),Number(p.expectedOn),Number(p.stale),Number(p.expectedStale),p.action,p.errors.map(n=>choices[n].name).join('/')||'无'])));
      const url=URL.createObjectURL(new Blob(['\uFEFF',csv.map(row=>row.join(',')).join('\r\n')],{type:'text/csv;charset=utf-8'}));
      const a=document.createElement('a');a.href=url;a.download='冷却泵A_'+(accepted?'验收通过':'联调数据')+'.csv';root.appendChild(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(url),30000);
    };
    paint();report();
    return ()=>{stop();root.remove()};
  };

  window.commission.currentPass=d=>!!(d?.done&&safe(d.values)&&inspect(d.values).passed===fixtures.length);
})();
