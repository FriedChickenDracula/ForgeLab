/* Planar 2R arm. Geometry is in millimetres; invert y only for SVG drawing. */
window.robotLab = function robotLab(el, save, previous, restore, onDraft) {
  const targets = [
    { x: 120, y: 90, hint: '先让第一杆沿 X 轴向右伸出 120 mm，再把第二杆转到竖直向上。', solution: '一种解法是将肩角调到 0°，肘角调到 90°。' },
    { x: -60, y: 194, hint: '把肘部移到左上方约 (−60, 104) mm 处。第二杆竖直向上时，两个角的和是 90°。', solution: '试试肩角 120°、肘角 −30°。此时第二杆相对 X 轴的角度为 90°。' }
  ];
  const root = document.createElement('div');
  root.className = 'robot-lab';
  const uid = 'r2-' + Math.random().toString(36).slice(2, 10);
  const rad = Math.PI / 180;
  const d = (n, digits = 2) => (Math.abs(n) < .5 * 10 ** (-digits) ? 0 : n).toFixed(digits).replace('-', '−');
  const pos = (a, b) => {
    const ex = 120 * Math.cos(a * rad), ey = 120 * Math.sin(a * rad);
    return { ex, ey, x: ex + 90 * Math.cos((a + b) * rad), y: ey + 90 * Math.sin((a + b) * rad) };
  };
  const marker = '<path d="M12 2v4m0 12v4M2 12h4m12 0h4"/><circle cx="12" cy="12" r="7"/><circle cx="12" cy="12" r="2"/>';
  const icon = path => '<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-linecap="round" stroke-linejoin="round" stroke-width="1.8" aria-hidden="true">' + path + '</svg>';
  const bolts = (r, n) => Array.from({ length: n }, (_, i) => `<g transform="rotate(${i * 360 / n}) translate(${r} 0)"><circle r="1.8" fill="#15191b" stroke="#657074" stroke-width=".6"/><path d="M-1 0H1" stroke="#9aa1a4" stroke-width=".6"/></g>`).join('');
  const disk = (r, color) => `<circle r="${r}" fill="url(#${uid}-rim)" stroke="#07090a" stroke-width="1.8"/><circle r="${r - 3}" stroke="#a1a8aa" stroke-width=".8" fill="#24272b"/>${bolts(r - 5.5, 6)}<circle r="${r - 9}" fill="url(#${uid}-rim)" stroke="#050608"/><circle r="${r - 12}" fill="${color}" stroke="#131718"/><path d="M-3 0H3M0 -3V3" stroke="#202527" stroke-width="1.35"/>`;
  const ticks = [-200,-150,-100,-50,50,100,150,200].map(t => `<path d="M${t} -4v8M-4 ${t}h8" stroke="#71797e"/>${t % 100 === 0 ? `<text x="${t}" y="19" text-anchor="middle">${t}</text><text x="-9" y="${-t + 5}" text-anchor="end">${t}</text>` : ''}`).join('');
  const ranges = [180, 150];
  const innerRadius = Math.hypot(pos(0, 150).x, pos(0, 150).y);
  const inputs = ['肩角 θ₁', '肘角 θ₂'].map((label, i) => `
    <div class="rl-control">
      <div class="rl-line">
        <label for="${uid}-n${i}">${label}</label>
        <div class="rl-unit"><input id="${uid}-n${i}" data-num="${i}" type="number" step="1" min="-${ranges[i]}" max="${ranges[i]}" aria-label="${label}，单位度"><span>°</span></div>
      </div>
      <input data-slide="${i}" aria-label="拖动调节${label}" type="range" min="-${ranges[i]}" max="${ranges[i]}" step="1">
      <div class="rl-line rl-ticks"><span>−${ranges[i]}°</span><span>0°</span><span>${ranges[i]}°</span></div>
    </div>`).join('');
  root.innerHTML = `
    <style>
      .robot-lab{--rl-acc:#bcf751;--rl-edge:#303338;--rl-dim:#aab0b8;--rl-ink:#f4f5f6;--rl-mono:ui-monospace,"Cascadia Mono",Consolas,monospace; font-size:16px;line-height:1.55;color:var(--rl-ink);font-variant-numeric:tabular-nums}
      .robot-lab *{box-sizing:border-box}
      .robot-lab [hidden]{display:none!important}
      .robot-lab .rl-grid{display:grid;grid-template-columns:minmax(0,1.7fr) minmax(348px,1fr);gap:20px;align-items:stretch}
      .robot-lab .rl-panel{border-radius:14px;border:1px solid var(--rl-edge);background:#191b1f;overflow:hidden;min-width:0}
      .robot-lab .rl-line,.robot-lab .rl-title,.robot-lab .rl-actions,.robot-lab .rl-bulb{display:flex;align-items:center;gap:9px}
      .robot-lab .rl-line{justify-content:space-between}
      .robot-lab .rl-title{font-weight:650;font-size:17px}
      .robot-lab .rl-title svg,.robot-lab .rl-bulb{color:var(--rl-acc)}
      .robot-lab button,.robot-lab input{font:inherit;color:inherit;margin:0;border:0;background:none;border-radius:0;padding:0;width:auto;min-width:0}
      .robot-lab button,.robot-lab input[type=range],.robot-lab summary{cursor:pointer}
      .robot-lab button:focus-visible,.robot-lab input:focus-visible,.robot-lab summary:focus-visible{outline:2px solid var(--rl-acc);outline-offset:3px}
      .robot-lab .rl-board{display:flex;flex-direction:column}
      .robot-lab .rl-head{padding:15px 20px;border-bottom:1px solid var(--rl-edge)}
      .robot-lab .rl-trail{display:flex;align-items:center;gap:8px;color:var(--rl-dim);font-size:14px}
      .robot-lab .rl-switch{background:#3b4046;display:block;width:32px;height:18px;border-radius:12px;padding:3px}
      .robot-lab .rl-switch:after{content:"";display:block;width:12px;height:12px;background:#f7f8fa;border-radius:50%;transition:transform .12s}
      .robot-lab .rl-trail[aria-checked=true] .rl-switch{background:var(--rl-acc)}
      .robot-lab .rl-trail[aria-checked=true] .rl-switch:after{transform:translateX(14px);background:#191b1f}
      .robot-lab .rl-view{position:relative;overflow:hidden;background:radial-gradient(ellipse at 50% 45%,#21262a,#121518 72%);flex:1 1 auto;min-height:clamp(345px,38vw,444px)}
      .robot-lab .rl-scope{position:absolute;inset:0;display:block;width:100%;height:100%;max-width:none;overflow:visible;user-select:none;-webkit-user-select:none}
      .robot-lab .rl-scope text{font:15px var(--rl-mono);fill:#9ba1a9}
      .robot-lab .rl-scope .rl-tag{font:600 16px system-ui,sans-serif;fill:currentColor}
      .robot-lab [data-grab]{touch-action:none;cursor:grab}
      .robot-lab [data-grab]:hover{stroke:var(--rl-acc);stroke-width:1;stroke-dasharray:3 4}
      .robot-lab .rl-scope.rl-drag,.robot-lab .rl-scope.rl-drag *{cursor:grabbing}
      .robot-lab .rl-readings{display:grid;grid-template-columns:repeat(3,1fr);gap:0;padding:15px 0;border-top:1px solid var(--rl-edge)}
      .robot-lab .rl-readings>div{display:grid;padding:0 clamp(10px,1.8vw,23px);gap:2px}
      .robot-lab .rl-readings>div+div{border-left:1px solid var(--rl-edge)}
      .robot-lab .rl-readings span,.robot-lab .rl-sub,.robot-lab .rl-ticks,.robot-lab .rl-hint{font-size:14px;color:var(--rl-dim)}
      .robot-lab .rl-readings strong{font:600 clamp(18px,1.65vw,24px)/1.4 var(--rl-mono);white-space:nowrap}
      .robot-lab .rl-readings strong:after{content:" mm";font:13px var(--rl-mono);color:var(--rl-dim)}
      .robot-lab .rl-readings [data-error]{color:#ffb465}
      .robot-lab .rl-readings [data-error].rl-hit{color:var(--rl-acc)}
      .robot-lab .rl-config{padding:22px;display:flex;flex-direction:column;gap:14px}
      .robot-lab .rl-stage{display:flex;align-items:center;gap:8px;color:var(--rl-acc);font:600 15px var(--rl-mono)}
      .robot-lab .rl-target{padding-bottom:15px;border-bottom:1px solid var(--rl-edge)}
      .robot-lab .rl-target strong{color:#ffbd70;font:600 17px var(--rl-mono)}
      .robot-lab .rl-sub{margin-top:5px}
      .robot-lab .rl-control label{font-weight:600}
      .robot-lab .rl-unit{display:flex;align-items:center;gap:5px;font:500 17px var(--rl-mono);border-radius:7px;padding:4px 10px 4px 6px;border:1px solid #373b42;background:#101215}
      .robot-lab .rl-unit input{width:53px;text-align:right;-moz-appearance:textfield;appearance:textfield}
      .robot-lab .rl-unit input:focus{outline:none}
      .robot-lab .rl-unit:focus-within{border-color:var(--rl-acc)}
      .robot-lab .rl-unit span{color:var(--rl-dim)}
      .robot-lab input[type=number]::-webkit-outer-spin-button,.robot-lab input[type=number]::-webkit-inner-spin-button{-webkit-appearance:none;margin:0}
      .robot-lab input[type=range]{appearance:none;display:block;position:relative;margin:6px 0 0;width:100%;height:25px;touch-action:pan-y;background:linear-gradient(to right,var(--rl-acc) 0 var(--rl-fill),#3a3e43 var(--rl-fill) 100%) center/100% 4px no-repeat}
      .robot-lab input[type=range]::-webkit-slider-thumb{appearance:none;width:16px;height:16px;border-radius:50%;background:var(--rl-acc);box-shadow:0 0 0 3px #22271abe;border:1px solid #d2ff8e}
      .robot-lab input[type=range]::-moz-range-thumb{width:16px;height:16px;border-radius:50%;background:var(--rl-acc);box-shadow:0 0 0 3px #22271abe;border:1px solid #d2ff8e}
      .robot-lab .rl-ticks{font:13px var(--rl-mono)}
      .robot-lab .rl-hint{border-top:1px solid var(--rl-edge);padding-top:13px;margin-top:2px;line-height:1.65}
      .robot-lab .rl-bulb{font-size:14px;gap:6px;white-space:nowrap}
      .robot-lab .rl-hint [data-advice]{margin-top:8px}
      .robot-lab .rl-hint [data-example]{color:var(--rl-acc);text-decoration:underline;text-underline-offset:3px}
      .robot-lab .rl-result{color:#f3c383;font-size:14px}
      .robot-lab .rl-result.rl-good{color:var(--rl-acc)}
      .robot-lab .rl-tools{display:flex;align-items:center;gap:15px}
      .robot-lab .rl-tools button{min-height:30px;gap:6px}
      .robot-lab .rl-limits{font-size:14px;color:var(--rl-dim);line-height:1.5}
      .robot-lab .rl-limits.rl-near,.robot-lab .rl-control:has([aria-invalid=true]) .rl-unit{color:#ffbe78;border-color:#db9d50}
      .robot-lab [data-zonegraphic]{pointer-events:none}
      .robot-lab .rl-inline{font-size:14px;color:#a9d7fc;min-height:32px}
      .robot-lab .rl-inline:hover{text-decoration:underline}
      .robot-lab .rl-meta{display:flex;align-items:center;justify-content:space-between;flex-wrap:wrap;gap:8px;border-top:1px solid var(--rl-edge);padding:7px 18px;font-size:14px;color:var(--rl-dim)}
      .robot-lab .rl-limits{display:flex;gap:6px;align-items:center;flex-wrap:wrap}
      .robot-lab .rl-modes{display:flex;align-items:center;gap:4px;padding:3px;background:#101215;border:1px solid var(--rl-edge);border-radius:9px}
      .robot-lab .rl-modes button{display:inline-flex;align-items:center;justify-content:center;gap:7px;border-radius:6px;padding:7px 12px;white-space:nowrap;font-weight:600;font-size:15px;color:var(--rl-dim)}
      .robot-lab .rl-modes button[aria-pressed=true]{background:#30353a;color:var(--rl-acc)}
      .robot-lab .rl-modes button:hover{color:var(--rl-acc)}
      .robot-lab .rl-modes button svg{width:17px;height:17px}
      .robot-lab .rl-player,.robot-lab .rl-teach{display:grid;gap:10px}
      .robot-lab .rl-teach{font-size:14px;border-top:1px solid var(--rl-edge);padding-top:10px}
      .robot-lab .rl-program{border:1px solid var(--rl-edge);border-radius:8px;max-height:132px;overflow:auto;background:#111417;scrollbar-color:#424950 #111417}
      .robot-lab .rl-listline{display:flex;align-items:center}
      .robot-lab .rl-listline+.rl-listline{border-top:1px solid var(--rl-edge)}
      .robot-lab .rl-listline button{min-height:42px;padding:8px 11px;outline-offset:-3px}
      .robot-lab .rl-pose{flex:1;display:flex;justify-content:space-between;align-items:center;gap:8px;text-align:left;font:14px var(--rl-mono);color:#d5dae0}
      .robot-lab .rl-listline button:hover{background:#282b2f}
      .robot-lab .rl-listline .rl-pose[aria-current=true]{color:var(--rl-acc);background:#bcf7510a}
      .robot-lab .rl-listline .rl-drop{font-size:14px;color:#c6cbd2}
      .robot-lab .rl-listline .rl-drop:hover{color:#ffbc77}
      .robot-lab .rl-program p{margin:0;padding:14px;font-size:14px;color:var(--rl-dim);line-height:1.7}
      .robot-lab .rl-player{padding:16px 20px;border-top:1px solid var(--rl-edge)}
      .robot-lab .rl-player .rl-line{flex-wrap:wrap;font-size:14px;color:var(--rl-dim)}
      .robot-lab .rl-player .rl-modes button{padding:5px 10px;font-size:14px}
      .robot-lab .rl-player input[type=range]{margin:0}
      .robot-lab .rl-player .rl-clock{font:14px var(--rl-mono);color:var(--rl-acc)}
      .robot-lab .rl-readings [data-error].rl-radius{color:var(--rl-ink)}
      .robot-lab .rl-feedback{color:#cad9a8;overflow-wrap:anywhere}
      .robot-lab button:disabled,.robot-lab input:disabled,.robot-lab .rl-actions button:disabled{opacity:.48;cursor:default}
      .robot-lab .rl-caption{font-size:14px;line-height:1.65;color:var(--rl-dim)}
      .robot-lab .rl-hide{display:none}
      .robot-lab .rl-teach .rl-actions{margin-top:0}
      .robot-lab .rl-actions button{min-width:0;white-space:nowrap}
      @media(max-width:520px){
        .robot-lab .rl-player{padding:12px}
        .robot-lab .rl-modes button{padding:7px 10px}
        .robot-lab .rl-listline button{min-height:44px}
        .robot-lab .rl-player .rl-line{gap:5px}
        .robot-lab .rl-player .rl-modes button{padding:7px}
      }
      @media(max-width:407px){
        .robot-lab .rl-modes button svg{display:none}
        .robot-lab .rl-modes button{font-size:14px;padding:7px 8px}
        .robot-lab .rl-stage{font-size:14px}
        .robot-lab .rl-actions{gap:8px}
        .robot-lab .rl-actions button{font-size:14px}
      }
      .robot-lab .rl-actions{margin-top:auto;gap:12px}
      .robot-lab .rl-actions button{height:46px;display:inline-flex;align-items:center;justify-content:center;border-radius:8px;gap:6px;font-weight:600;transition:background .12s}
      .robot-lab .rl-actions .rl-primary{background:var(--rl-acc);color:#111508;flex:1}
      .robot-lab .rl-actions .rl-primary:hover{background:#d0ff7a}
      .robot-lab .rl-actions .rl-reset{border:1px solid #3b4045;background:#202327;padding:0 16px}
      .robot-lab .rl-actions .rl-reset:hover{background:#2a2e34}
      .robot-lab .rl-math{margin-top:20px;padding:20px 23px}
      .robot-lab .rl-math p{margin:9px 0 12px;color:#c4c9cf;font-size:15px;line-height:1.7}
      .robot-lab .rl-formulas{display:grid;grid-template-columns:1fr 1fr;gap:12px}
      .robot-lab .rl-formulas div{min-width:0;border-radius:8px;background:#111417;padding:12px 14px;color:var(--rl-dim);font:14px/1.7 var(--rl-mono);overflow-wrap:anywhere}
      .robot-lab .rl-formulas b{display:block;font-weight:500;color:#eef0f1}
      .robot-lab .rl-math details{border-top:1px solid var(--rl-edge);margin-top:16px;padding-top:14px;font-size:14px;color:var(--rl-dim)}
      .robot-lab .rl-math details p{margin-bottom:0}
      @media(max-width:875px){
        .robot-lab .rl-grid{grid-template-columns:1fr;gap:14px}
        .robot-lab .rl-view{min-height:clamp(285px,80vw,420px)}
        .robot-lab .rl-config{gap:13px;padding:18px}
        .robot-lab .rl-formulas{grid-template-columns:1fr}
        .robot-lab .rl-math{margin-top:14px;padding:17px}
        .robot-lab .rl-readings>div{padding-left:6vw}
      }
      @media(max-width:520px){
        .robot-lab .rl-tools{gap:10px}
        .robot-lab .rl-tools button{font-size:13px}
        .robot-lab .rl-tools .rl-switch{width:28px;height:16px}
        .robot-lab .rl-tools .rl-switch:after{width:10px;height:10px}
        .robot-lab .rl-tools .rl-trail[aria-checked=true] .rl-switch:after{transform:translateX(12px)}
        .robot-lab .rl-meta{font-size:13px;padding:7px 12px}
        .robot-lab .rl-readings>div{padding:0 8px}
        .robot-lab .rl-readings strong{font-size:16px}
        .robot-lab .rl-readings strong:after{font-size:11px}
        .robot-lab .rl-head{padding:12px 15px}
        .robot-lab .rl-readings{padding:12px 0}
        .robot-lab .rl-readings span{font-size:13px}
        .robot-lab .rl-scope text{font-size:18px}
        .robot-lab .rl-scope .rl-tag{font-size:19px}
        .robot-lab .rl-config{padding:15px}
      }
      @media(max-width:370px){
        .robot-lab .rl-readings strong:after{content:""}
        .robot-lab .rl-readings span:after{content:" · mm";font-size:11px}
      }
    </style>
    <div class="rl-grid">
      <div class="rl-panel rl-board">
        <div class="rl-line rl-head">
          <div class="rl-title">${icon('<path d="M3 8V4a1 1 0 0 1 1-1h4M16 3h4a1 1 0 0 1 1 1v4M21 16v4a1 1 0 0 1-1 1h-4M8 21H4a1 1 0 0 1-1-1v-4M6 12h12M12 6v12"/>')}运动视图</div>
          <div class="rl-tools">
            <button type="button" class="rl-trail" role="switch" aria-checked="false" data-zone>可达区<span class="rl-switch"></span></button>
            <button type="button" class="rl-trail" role="switch" aria-checked="false" data-trail>轨迹<span class="rl-switch"></span></button>
          </div>
        </div>
        <div class="rl-view">
          <svg class="rl-scope" viewBox="-246 -244 492 488" role="img" aria-label="机械臂俯视图，原点为肩关节，向右为 X 轴正向，向上为 Y 轴正向，网格间距 25 毫米。">
            <defs>
              <pattern id="${uid}-grid" patternUnits="userSpaceOnUse" width="100" height="100"><path d="M0 25H100M0 50H100M0 75H100M25 0V100M50 0V100M75 0V100" fill="none" stroke="#a6b2bc" opacity=".09" stroke-width=".9"/><path d="M0 100V0H100" fill="none" stroke="#adb5bf" opacity=".19" stroke-width="1.5"/></pattern>
              <linearGradient id="${uid}-steel" x2="0" y2="1"><stop stop-color="#f7faf9"/><stop offset=".12" stop-color="#9ea7ae"/><stop offset=".34" stop-color="#ecf0f1"/><stop offset=".64" stop-color="#c7cfd2"/><stop offset=".84" stop-color="#858e94"/><stop offset="1" stop-color="#41494f"/></linearGradient>
              <linearGradient id="${uid}-rim" x1=".15" y1="0" x2=".87" y2="1"><stop stop-color="#f6f8f9"/><stop offset=".32" stop-color="#889198"/><stop offset=".64" stop-color="#c4c9cc"/><stop offset="1" stop-color="#41484f"/></linearGradient>
              <linearGradient id="${uid}-lime" x2="0" y2="1"><stop stop-color="#e9ffab"/><stop offset=".32" stop-color="#bcf751"/><stop offset=".72" stop-color="#a0d342"/><stop offset="1" stop-color="#5c8227"/></linearGradient>
              <filter id="${uid}-shade" x="-40%" y="-40%" width="180%" height="180%"><feDropShadow dx="2" dy="5" stdDeviation="4" flood-color="#000" flood-opacity=".65"/></filter>
            </defs>
            <rect x="-800" y="-800" width="1600" height="1600" fill="url(#${uid}-grid)"/>
            <circle r="210" fill="#bdf751" fill-opacity=".018" stroke="#bdcdbe" stroke-opacity=".28" stroke-width="1" stroke-dasharray="3 6"/>
            <g data-zonegraphic display="none">
              <circle r="${(210 + innerRadius) / 2}" fill="none" stroke="#bcf751" stroke-opacity=".065" stroke-width="${210-innerRadius}"/>
              <circle r="${innerRadius}" fill="#f3a65a" fill-opacity=".04" stroke="#efaa64" stroke-opacity=".8" stroke-dasharray="3 4"/>
              <circle r="210" fill="none" stroke="#bcf751" stroke-opacity=".65"/>
            </g>
            <path d="M-800 0H800M0 -800V800" stroke="#7c848a" stroke-opacity=".52" stroke-width="1"/>
            <path d="m218 -4 9 4-9 4m-4 0M-4 -218l4 -9 4 9" fill="#989ea5"/>
            <text x="225" y="-10">X</text><text x="9" y="-219">Y</text>
            ${ticks}
            <g data-route display="none" pointer-events="none">
              <polyline data-curve fill="none" stroke="#84b7ff" stroke-width="2.4" stroke-dasharray="5 4" stroke-linejoin="round"/>
              <polyline data-played fill="none" stroke="#bcf751" stroke-width="2.8" stroke-linejoin="round"/>
              <g data-stops></g>
            </g>
            <polyline data-path fill="none" stroke="#7edbff" stroke-width="2" stroke-opacity=".8" stroke-linejoin="round" stroke-linecap="round"/>
            <g fill="none" stroke="#bff963" stroke-width="1.4">
              <path data-arc1/><path data-arc2/>
            </g>
            <g filter="url(#${uid}-shade)">
              <rect x="-31" y="-31" width="62" height="62" rx="10" fill="url(#${uid}-rim)" stroke="#0e1215" stroke-width="2"/>
              <rect x="-28" y="-28" width="56" height="56" rx="8" fill="#30373e" stroke="#697077"/>
              <g transform="rotate(45)">${bolts(31,4)}</g>
              <g data-first>
                <path d="M5 -17L45 -17 114 -13 114 13 45 17 5 17Z" fill="url(#${uid}-steel)" stroke="#101518" stroke-width="1.6"/>
                <path d="M39 -11H48L44 11H35ZM53 -11H57L53 11H49Z" fill="#495257"/>
                <rect x="63" y="-6" width="31" height="12" rx="4" fill="#21262a" stroke="#515b62"/>
                <rect x="66" y="-3" width="24" height="6" rx="2" fill="url(#${uid}-lime)"/>
                <g>${disk(25, 'url(#'+uid+'-lime)')}</g>
                <path d="M138 0H182" stroke="#d6dddf" stroke-width="1.2" stroke-dasharray="4 4" opacity=".9"/>
              </g>
              <g data-second>
                <path d="M0 -13H21L54 -10 60 -7V7L54 10 21 13H0Z" fill="url(#${uid}-lime)" stroke="#151918" stroke-width="1.6"/>
                <path d="M22 -7H27L24 7H19ZM31 -7H34L31 7H28Z" fill="#4c642d"/>
                <rect x="50" y="-11" width="15" height="22" rx="3" fill="url(#${uid}-steel)" stroke="#171c20" stroke-width="1.5"/>
                <path d="M57 -10H61V10H57Z" fill="#3c454d"/>
                <path d="M64 -9 73 -16H96L100 -12 96 -8H91V-10H78L68 -2H64ZM64 9 73 16H96L100 12 96 8H91V10H78L68 2H64Z" fill="url(#${uid}-steel)" stroke="#111518" stroke-width="1.5" stroke-linejoin="round"/>
                <path d="M87 -11H97M87 11H97" stroke="#bcf751" stroke-width="3"/>
                <circle cx="90" cy="0" r="4.3" fill="#bcf751" stroke="#172013" stroke-width="1.3"/>
                ${disk(19,'url(#'+uid+'-lime)')}
              </g>
            </g>
            <g data-goal style="color:#ffb466" stroke="currentColor" stroke-width="1.8" fill="none" pointer-events="none">
              <circle r="16" stroke-dasharray="4 3" fill="currentColor" fill-opacity=".10"/>
              <circle r="6" stroke-width="1.5"/>
              <path d="M-22 0H-10M22 0H10M0 -22V-10M0 22V10"/>
              <path data-leader stroke-width="1.1"/>
              <text data-caption class="rl-tag" stroke="none" text-anchor="middle">目标</text>
            </g>
            <circle data-grab="0" r="26" fill="transparent" aria-hidden="true"/>
            <circle data-grab="1" r="25" fill="transparent" aria-hidden="true"/>
          </svg>
        </div>
        <div class="rl-readings">
          <div><span>末端 X</span><strong data-x></strong></div><div><span>末端 Y</span><strong data-y></strong></div><div><span data-distance>距目标</span><strong data-error></strong></div>
        </div>
        <div class="rl-meta" data-extra hidden>
          <span data-reach></span><button type="button" class="rl-inline" data-clear hidden>清除轨迹</button>
        </div>
        <div class="rl-player" data-player hidden>
          <div class="rl-line">
            <span>每段时长</span>
            <div class="rl-modes" role="group" aria-label="每段时长">
              ${[1,2,4].map(n => `<button type="button" data-speed="${n}" aria-pressed="false">${n} 秒</button>`).join('')}
            </div>
            <span class="rl-clock" data-clock></span>
          </div>
          <input data-time type="range" value="0" min="0" max="1" step="1" aria-label="拖动查看轨迹采样点">
          <div class="rl-actions">
            <button type="button" data-play class="rl-primary">回放轨迹</button>
            <button type="button" data-csv class="rl-reset">导出 CSV</button>
          </div>
          <div class="rl-caption" data-metrics></div>
        </div>
      </div>
      <div class="rl-panel rl-config">
        <div class="rl-line">
          <div class="rl-modes" role="group" aria-label="机械臂实验模式">
            <button type="button" aria-pressed="true" data-mode-goal>${icon(marker)}定位挑战</button>
            <button type="button" aria-pressed="false" data-mode-teach>${icon('<circle cx="5" cy="17" r="3"/><circle cx="19" cy="7" r="3"/><path d="M8 17h9a2.5 2.5 0 1 0 0-5H7A2.5 2.5 0 0 1 7 7h9"/>')}轨迹示教</button>
          </div>
          <span class="rl-stage" data-stage></span>
        </div>
        <div class="rl-target" data-task>
          <div>将夹爪中心移至 <strong data-desired></strong></div>
          <div class="rl-sub">误差需在 2 mm 以内。拖动图中的肘部或夹爪，或在下方调节角度。</div>
        </div>
        <div class="rl-caption" data-intro hidden>调节角度，记录两个或更多姿态。蓝色虚线预览夹爪路径，回放时可暂停或拖动时间轴。</div>
        ${inputs}
        <div class="rl-limits" data-limits aria-live="polite" hidden></div>
        <div class="rl-hint" data-hints>
          <div class="rl-line">
            <span>逆时针为正，肘角相对第一杆。</span>
            <button type="button" data-help class="rl-bulb" aria-expanded="false">${icon('<path d="M9 18v-1c0-3-4-3.8-4-8a7 7 0 1 1 14 0c0 4.2-4 5-4 8v1zM10 22h4M9 10l3 3 3-3M12 13v5"/>')}<span>提示</span></button>
          </div>
          <div data-advice hidden><span data-tip></span> <button type="button" data-example>查看一组解</button></div>
        </div>
        <div class="rl-result" data-result hidden role="status"></div>
        <div class="rl-actions" data-goal-actions>
          <button type="button" class="rl-reset" data-reset>${icon('<path d="M3 4v6h6M4 9a8.5 8.5 0 1 1 .4 7"/>')}重置</button>
          <button type="button" class="rl-primary" data-verify>验证位置</button>
        </div>
        <div class="rl-teach" data-lesson hidden>
          <div class="rl-line"><b>姿态序列</b><button type="button" class="rl-inline" data-import hidden>导入已通过的目标</button></div>
          <div class="rl-program" data-program></div>
          <div class="rl-feedback" data-arm-note role="status" hidden></div>
          <div class="rl-actions">
            <button type="button" data-add class="rl-primary">记录当前姿态</button>
            <button type="button" data-return class="rl-reset">回到起点</button>
          </div>
          <div class="rl-caption">点选姿态可回到该位置。关节角按时间线性插值，每 40 ms 取一次整度指令。每段的终点同时作为下一段的起点。</div>
        </div>
      </div>
    </div>
    <div class="rl-panel rl-math">
      <div class="rl-title">${icon('<path d="m7 6-5 6 5 6m10-12 5 6-5 6m-3-15-4 18"/>')}实时坐标推演</div>
      <p>第一杆长 120 mm，第二杆长 90 mm，网格每小格为 25 mm。将两根杆分别投影到 X、Y 轴，再把同一轴上的分量相加。第二杆相对 X 轴的方向角是 θ₁ + θ₂，当前为 <b data-sum></b>。</p>
      <div class="rl-formulas">
        <div>X = 120 cos θ₁ + 90 cos(θ₁ + θ₂)<b data-fx></b></div>
        <div>Y = 120 sin θ₁ + 90 sin(θ₁ + θ₂)<b data-fy></b></div>
      </div>
      <details><summary>为什么夹爪靠不到原点？</summary><p>夹爪到肩部的距离 r 满足 r² = 120² + 90² + 2 × 120 × 90 × cos θ₂。肘角最多弯到 150°，此时两杆仍有夹角，所以最近只能到 ${d(innerRadius)} mm。伸直时最远为 210 mm。图中绿色圆环表示连续角度下可达到的范围，实际调节以 1° 为一档。</p></details>
      <details data-record hidden><summary>上次完成记录</summary><p data-saved></p></details>
    </div>
  `;
  el.replaceChildren(root);
  const $ = s => root.querySelector(s);
  const svg = $('.rl-scope');
  const sliders = [...root.querySelectorAll('[data-slide]')];
  const nums = [...root.querySelectorAll('[data-num]')];
  const grabs = [...root.querySelectorAll('[data-grab]')];
  const attr = (selector, name, value) => $(selector).setAttribute(name, value);
  const put = (selector, text) => { $(selector).textContent = text; };
  const start = [35, -80];
  // Store angles, not SVG text; revalidate each hit against the current kinematic model.
  const r = restore && typeof restore === 'object' && !Array.isArray(restore) ? restore : {};
  const validPair = p => Array.isArray(p) && p.length === 2 && ranges.every((max, i) => Number.isInteger(p[i]) && Math.abs(p[i]) <= max);
  const readPairs = (arr, max) => Array.isArray(arr) && arr.length <= max && arr.every(validPair) ? arr.map(p => [...p]) : [];
  const within = (p,t) => Math.hypot(p.x-t.x,p.y-t.y);
  let a = validPair(r.a) ? [...r.a] : [...start], track = r.track === true, showZone = r.showZone === true;
  let trail = track ? readPairs(r.trail, 180) : [], drag = null, history = [];
  for (const pair of readPairs(r.hits, 2)) {
    if (within(pos(...pair), targets[history.length]) > 2) break;
    history.push(pair);
  }
  let step = Math.min(history.length, 1), done = history.length === 2;
  let poses = readPairs(r.poses, 12), interval = [1000,2000,4000].includes(r.interval) ? r.interval : 2000;
  let teach = r.teach === true, cursor = teach && Number.isInteger(r.cursor) && r.cursor >= 0 && r.cursor <= 1100 ? r.cursor : -1;
  let samples = [], sampleXY = [], timer = null;
  const tickMs = 40;
  function snapshot() {
    if (typeof onDraft === 'function') onDraft({
      a: [...a], hits: history.map(p => [...p]), track, trail: trail.map(p => [...p]),
      poses: poses.map(p => [...p]), interval, showZone, teach, cursor
    });
  }
  const formatHit = (pair,i) => {
    const t=targets[i], dist=within(pos(...pair),t);
    return `目标 ${i+1}（${t.x}, ${t.y}）mm，肩角 ${pair[0]}°、肘角 ${pair[1]}°，定位误差 ${d(dist)} mm`;
  };
  if (done) put('[data-verify]', '再练一次');
  if (previous) {
    $('[data-record]').hidden = false;
    put('[data-saved]', previous);
  }
  const wrap = value => ((value + 540) % 360) - 180;
  const clamp = (i, value) => Math.min(ranges[i], Math.max(-ranges[i], Math.round(value)));
  const error = p => within(p, targets[step]);
  const same = (pair, other) => pair && pair[0] === other[0] && pair[1] === other[1];
  const xy = pair => { const p = pos(...pair); return p.x.toFixed(2) + ',' + (-p.y).toFixed(2); };
  function limitNotice(message='') {
    const names = ['肩角','肘角'];
    const limits = a.map((v,i)=>Math.abs(v)===ranges[i] ? names[i]+'已到 '+d(v,0)+'° 限位' : '').filter(Boolean);
    const text = message || limits.join('，');
    put('[data-limits]', text);
    $('[data-limits]').hidden = !text;
    $('[data-limits]').classList.toggle('rl-near', !!text);
  }
  function arc(x, y, startAngle, turn, radius) {
    const point = v => (x + radius * Math.cos(v * rad)) + ' ' + (-y - radius * Math.sin(v * rad));
    return turn ? 'M' + point(startAngle) + ' A' + radius + ' ' + radius + ' 0 0 ' + (turn > 0 ? 0 : 1) + ' ' + point(startAngle + turn) : '';
  }
  function draw(skip = -1) {
    const [one, two] = a, total = one + two;
    const p = pos(one,two), t = targets[step], distance = error(p), hit = distance <= 2;
    a.forEach((v, i) => {
      if (i !== skip) nums[i].value = v;
      nums[i].setAttribute('aria-invalid','false');
      sliders[i].value = v;
      sliders[i].style.setProperty('--rl-fill', (50 + 50 * v / ranges[i]) + '%');
      sliders[i].setAttribute('aria-valuetext', v + ' 度');
    });
    attr('[data-first]', 'transform', `rotate(${-one})`);
    attr('[data-second]', 'transform', `translate(${p.ex} ${-p.ey}) rotate(${-total})`);
    attr('[data-arc1]', 'd', arc(0,0,0,one,49));
    attr('[data-arc2]', 'd', arc(p.ex,p.ey,one,two,37));
    grabs[0].setAttribute('transform', `translate(${p.ex} ${-p.ey})`);
    grabs[1].setAttribute('transform', `translate(${p.x} ${-p.y})`);
    attr('[data-goal]', 'transform', `translate(${t.x} ${-t.y})`);
    $('[data-goal]').style.color = hit ? '#bcf751' : '#ffb466';
    const dir = t.x < 0 ? -1 : 1;
    attr('[data-leader]', 'd', `M${dir * 13} -13l${dir * 12} -12h${dir * 14}`);
    attr('[data-caption]', 'x', dir * 64);
    attr('[data-caption]', 'y', -19);
    put('[data-caption]', hit ? '到位' : '目标');
    put('[data-x]', d(p.x)); put('[data-y]', d(p.y)); put('[data-error]', d(teach ? Math.hypot(p.x,p.y) : distance));
    $('[data-error]').classList.toggle('rl-hit', !teach && hit);
    $('[data-error]').classList.toggle('rl-radius', teach);
    put('[data-stage]', teach ? poses.length+' / 12' : done ? '已通过' : (step+1) + ' / 2');
    put('[data-desired]', `(${d(t.x,0)}, ${d(t.y,0)}) mm`);
    put('[data-sum]', d(total,0) + '°');
    const formula = (fn,n) => `= 120 ${fn}(${d(one,0)}°) + 90 ${fn}(${d(total,0)}°) ≈ ${d(n)} mm`;
    put('[data-fx]', formula('cos',p.x));
    put('[data-fy]', formula('sin',p.y));
    if (!teach && track && !same(trail[trail.length-1], a)) {
      trail.push([...a]);
      if (trail.length > 180) trail.shift();
    }
    attr('[data-trail]', 'aria-checked', String(track));
    attr('[data-zone]', 'aria-checked', String(showZone));
    attr('[data-zonegraphic]', 'display', showZone ? 'inline' : 'none');
    attr('[data-path]', 'points', teach ? '' : trail.map(xy).join(' '));
    $('[data-extra]').hidden = !showZone && (teach || !track);
    $('[data-clear]').hidden = !track || teach;
    put('[data-reach]', showZone ? `可达半径 ${d(innerRadius)} – 210 mm · 当前 ${d(Math.hypot(p.x,p.y))} mm` : '最近 '+trail.length+' 个位置');
    limitNotice();
    if (teach) renderPlayer();
  }
  function result(message = '', success = false) {
    put('[data-result]', message);
    $('[data-result]').hidden = !message;
    $('[data-result]').classList.toggle('rl-good', success);
  }
  function move(i, value, manual = false) {
    if (!Number.isFinite(value)) return;
    if (teach && a[i] !== clamp(i,value)) { stopPlayback(); cursor=-1; note(); }
    a[i] = clamp(i, value);
    if (!done) result();
    draw(manual ? i : -1);
    snapshot();
  }
  function showHelp(on) {
    $('[data-advice]').hidden = !on;
    attr('[data-help]', 'aria-expanded', String(on));
    put('[data-help] span', on ? '收起' : '提示');
    put('[data-tip]', targets[step].hint);
    $('[data-example]').hidden = false;
  }
  function restart(all = false) {
    if (all || done) {
      step = 0; history = []; done = false;
      put('[data-verify]', '验证位置');
    }
    a = [...start]; trail = [];
    showHelp(false); result(); draw(); snapshot();
  }
  sliders.forEach((slider, i) => {
    slider.addEventListener('input', () => move(i, +slider.value));
    const field = nums[i];
    field.addEventListener('input', () => {
      const v = field.valueAsNumber;
      if (Number.isInteger(v) && Math.abs(v) <= ranges[i]) move(i, v, true);
      else {
        field.setAttribute('aria-invalid','true');
        limitNotice(`请输入 −${ranges[i]}° 至 ${ranges[i]}° 之间的整数角度。`);
      }
    });
    field.addEventListener('blur', () => {
      const entered = field.valueAsNumber;
      move(i, Number.isFinite(entered) ? entered : a[i]);
      if (entered !== a[i]) limitNotice('输入超出范围或不是整数，已调整为 '+d(a[i],0)+'°。');
    });
    field.addEventListener('keydown', e => { if (e.key === 'Enter') field.blur(); });
  });
  $('[data-help]').onclick = () => showHelp($('[data-advice]').hidden);
  $('[data-example]').onclick = () => {
    put('[data-tip]', targets[step].hint + targets[step].solution);
    $('[data-example]').hidden = true;
  };
  $('[data-trail]').onclick = () => {
    track = !track; trail = [];
    draw(); snapshot();
  };
  $('[data-zone]').onclick = () => { showZone = !showZone; draw(); snapshot(); };
  $('[data-clear]').onclick = () => { trail = []; draw(); snapshot(); };
  $('[data-reset]').onclick = () => restart(false);
  $('[data-verify]').onclick = () => {
    if (done) return restart(true);
    const p = pos(...a), dist = error(p), t = targets[step];
    if (dist > 2) {
      const delta = (v, plus, minus) => Math.abs(v) < 0.01 ? '' : '向' + (v > 0 ? plus : minus) + '移动 ' + d(Math.abs(v)) + ' mm';
      const advice = [delta(t.x - p.x,'右','左'),delta(t.y - p.y,'上','下')].filter(Boolean).join('、');
      result('还差 ' + d(dist) + ' mm。夹爪中心需要' + advice + '。');
      return;
    }
    history.push([...a]);
    if (step === 0) {
      step = 1; showHelp(false); draw();
      result('第一处定位成功。请把夹爪移到左上方的新目标。', true);
    } else {
      done = true; showHelp(false); draw();
      const report = history.map(formatHit).join('。') + '。两处误差均在 2 mm 以内。';
      result('两个目标均已到达。你可以继续调试或再练一次。', true);
      put('[data-verify]', '再练一次');
      put('[data-saved]', report); $('[data-record]').hidden = false;
      save(report);
    }
    snapshot();
  };
  grabs.forEach((handle, i) => handle.addEventListener('pointerdown', e => {
    if (drag || e.button !== 0) return;
    if (teach) pause();
    e.preventDefault(); svg.setPointerCapture(e.pointerId);
    drag = { i, id:e.pointerId }; svg.classList.add('rl-drag');
  }));
  svg.addEventListener('pointermove', e => {
    if (!drag || e.pointerId !== drag.id) return;
    const matrix = svg.getScreenCTM();
    if (!matrix) return;
    const point = svg.createSVGPoint(); point.x = e.clientX; point.y = e.clientY;
    const m = point.matrixTransform(matrix.inverse()), p = pos(...a), i = drag.i;
    const x = m.x - (i ? p.ex : 0), y = -m.y - (i ? p.ey : 0);
    if (Math.hypot(x,y) < 8) return;
    const angle = Math.atan2(y,x) / rad;
    move(i, i ? wrap(angle - a[0]) : angle);
  });
  function end(e) {
    if (!drag || e.pointerId !== drag.id) return;
    drag = null; svg.classList.remove('rl-drag');
  }
  ['pointerup','pointercancel','lostpointercapture'].forEach(type => svg.addEventListener(type, end));
  /* The chart, timeline, statistics and CSV all use this same quantised 25 Hz stream. */
  function note(message='') {
    put('[data-arm-note]',message);
    $('[data-arm-note]').hidden=!message;
  }
  function buildProgram() {
    const frames=interval/tickMs;
    samples=poses.length ? [[...poses[0]]] : [];
    for (let i=1;i<poses.length;i++) {
      const prev=poses[i-1], to=poses[i];
      for (let n=1;n<=frames;n++) {
        samples.push(prev.map((v,j)=>Math.round(v+(to[j]-v)*n/frames)));
      }
    }
    if (!same(samples[cursor],a)) cursor=-1;
    sampleXY=samples.map(xy);
    attr('[data-curve]','points',sampleXY.join(' '));
    $('[data-stops]').innerHTML=poses.map((pair,i)=>{
      const p=pos(...pair);
      return `<g transform="translate(${p.x} ${-p.y})"><circle r="5" fill="#87baff" stroke="#101215"/><text x="${p.x>178?-22:10}" y="${p.y>185?20:-10}" style="fill:#b5d5ff">${i+1}</text></g>`;
    }).join('');
    let length=0, peak=0;
    for (let i=1;i<samples.length;i++) {
      const prev=pos(...samples[i-1]), p=pos(...samples[i]);
      const delta=Math.hypot(prev.x-p.x,prev.y-p.y);
      length+=delta;peak=Math.max(peak,delta);
    }
    const ready=poses.length>=2;
    put('[data-metrics]',ready ? `${samples.length} 个采样点 · 末端折线长 ${d(length,1)} mm · 相邻点最大间距 ${d(peak,1)} mm` : '至少记录两个不同姿态即可回放。');
    $('[data-time]').max=String(Math.max(1,samples.length-1));
    for (const s of ['[data-csv]','[data-play]','[data-time]']) $(s).disabled=!ready;
    $('[data-return]').disabled=poses.length===0;
    $('[data-add]').disabled=poses.length>=12;
    $('[data-import]').hidden=!history.length || poses.length>0;
    for (const b of speeds) b.setAttribute('aria-pressed',String(+b.dataset.speed*1000===interval));
    $('[data-program]').innerHTML=poses.length ? poses.map(([one,two],i)=>
      `<div class="rl-listline"><button type="button" data-select="${i}" class="rl-pose" aria-label="定位到第 ${i+1} 个姿态，肩角 ${one} 度，肘角 ${two} 度"><span>P${String(i+1).padStart(2,'0')}</span><span>${one}°　${two}°</span></button><button type="button" class="rl-drop" data-drop="${i}" aria-label="移除第 ${i+1} 个姿态">移除</button></div>`).join('') :
      '<p>先记录当前姿态，然后调节肩角或肘角，记录下一处位置。</p>';
  }
  function renderPlayer() {
    const total=Math.max(0,samples.length-1);
    const t=Math.max(0,cursor);
    const clock=(t*tickMs/1000).toFixed(2);
    const scrub=$('[data-time]');
    scrub.value=t;
    scrub.style.setProperty('--rl-fill', (total?100*t/total:0)+'%');
    scrub.setAttribute('aria-valuetext',clock+' 秒');
    put('[data-clock]',clock+' / '+(total*tickMs/1000).toFixed(2)+' s');
    attr('[data-played]','points',cursor<0?'':sampleXY.slice(0,cursor+1).join(' '));
    put('[data-play]',timer!==null?'暂停':cursor>0 && cursor<total?'继续回放':cursor===total && total>0?'再次回放':'回放轨迹');
    for (const b of root.querySelectorAll('[data-select]')) {
      b.setAttribute('aria-current',String(cursor===Number(b.dataset.select)*interval/tickMs));
    }
  }
  function stopPlayback() {
    if (timer!==null) clearInterval(timer);
    timer=null;
  }
  function pause() {
    if (timer===null) return;
    stopPlayback();renderPlayer();snapshot();
  }
  function seek(index) {
    if (!samples[index]) return;
    cursor=index; a=[...samples[index]];draw();
  }
  function play() {
    if (timer!==null) {pause();return}
    if (poses.length<2) return;
    note();
    if (cursor<0 || cursor===samples.length-1) seek(0);
    const startIndex=cursor, startAt=performance.now();
    timer=setInterval(()=>{
      const now=Math.min(samples.length-1,startIndex+Math.floor((performance.now()-startAt)/tickMs));
      if (now!==cursor) seek(now);
      if (cursor===samples.length-1) {
        pause(); note('回放结束。拖动时间轴可逐点检查夹爪位置。');
      }
    },tickMs);
    renderPlayer();
  }
  function setMode(on,initial=false) {
    if (!initial && on===teach) return;
    stopPlayback();
    teach=on;
    $('[data-mode-goal]').setAttribute('aria-pressed',String(!teach));
    $('[data-mode-teach]').setAttribute('aria-pressed',String(teach));
    for (const s of ['[data-task]','[data-hints]','[data-goal-actions]','[data-trail]']) $(s).hidden=teach;
    for (const s of ['[data-intro]','[data-player]','[data-lesson]']) $(s).hidden=!teach;
    attr('[data-goal]','display',teach?'none':'inline');
    attr('[data-route]','display',teach?'inline':'none');
    put('[data-distance]',teach?'当前半径':'距目标');
    result();note();
    if (teach) buildProgram();
    else cursor=-1;
    draw();
    if (!initial) snapshot();
  }
  function rebuild(index=-1) {
    stopPlayback();note();cursor=-1;
    buildProgram();
    if (poses[index]) seek(index*interval/tickMs); else draw();
    snapshot();
  }
  function exportCSV() {
    if (poses.length<2) return;
    const lines=['time_ms,shoulder_deg,elbow_deg,tip_x_mm,tip_y_mm,step_distance_mm,pose_id'];
    let prev;
    samples.forEach((pair,i)=>{
      const p=pos(...pair);
      const delta=prev ? Math.hypot(prev.x-p.x,prev.y-p.y) : 0;
      const pose=i*tickMs%interval===0 ? 'P'+String(1+i*tickMs/interval).padStart(2,'0') : '';
      lines.push([i*tickMs,...pair,p.x.toFixed(3),p.y.toFixed(3),delta.toFixed(3),pose].join(','));
      prev=p;
    });
    const url=URL.createObjectURL(new Blob([lines.join('\r\n')+'\r\n'],{type:'text/csv;charset=utf-8'}));
    const file=document.createElement('a');
    file.href=url;file.download='ForgeLab_机械臂轨迹.csv';root.append(file);file.click();file.remove();
    setTimeout(()=>URL.revokeObjectURL(url),1000);
  }
  const speeds=[...root.querySelectorAll('[data-speed]')];
  $('[data-mode-goal]').onclick=()=>setMode(false);
  $('[data-mode-teach]').onclick=()=>setMode(true);
  $('[data-add]').onclick=()=>{
    pause();
    if (poses.length>=12) return;
    if (same(poses[poses.length-1],a)) return note('该姿态与上一处相同，请先调节一个关节。');
    poses.push([...a]);rebuild(poses.length-1);
    const list=$('[data-program]');list.scrollTop=list.scrollHeight;
    note(poses.length===1?'已记下起点。调节角度后再记一处。':poses.length===12?'已存满 12 个姿态，移除一个后可继续记录。':'已记录第 '+poses.length+' 个姿态，可回放或继续记录。');
  };
  $('[data-import]').onclick=()=>{
    if (!history.length || poses.length) return;
    poses=history.map(p=>[...p]);rebuild(0);
    note('已导入 '+poses.length+' 个定位姿态。');
  };
  $('[data-program]').onclick=e=>{
    const b=e.target.closest('button');
    if (!b) return;
    const i=Number(b.dataset.select ?? b.dataset.drop);
    if (!Number.isInteger(i) || !poses[i]) return;
    if (b.dataset.select!==undefined) {
      pause();note();seek(i*interval/tickMs);snapshot();
    } else {
      poses.splice(i,1);rebuild();note('已移除第 '+(i+1)+' 个姿态。');
    }
  };
  $('[data-play]').onclick=play;
  $('[data-return]').onclick=()=>{pause();note();seek(0);snapshot()};
  $('[data-time]').oninput=e=>{pause();note();seek(+e.target.value);snapshot()};
  $('[data-csv]').onclick=exportCSV;
  speeds.forEach(b=>b.onclick=()=>{
    interval=+b.dataset.speed*1000;rebuild();
  });
  const visibility=()=>{ if(document.hidden)pause(); };
  document.addEventListener('visibilitychange',visibility);
  window.addEventListener('pagehide',pause);
  setMode(teach,true);
  return () => {
    pause();
    document.removeEventListener('visibilitychange',visibility);
    window.removeEventListener('pagehide',pause);
    if (drag && svg.hasPointerCapture(drag.id)) svg.releasePointerCapture(drag.id);
    root.remove();
  };
};
