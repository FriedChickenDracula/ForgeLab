'use strict';
window.ProjectBundle=(()=>{
 const license="MIT License\n\nCopyright (c) 2026 ForgeLab contributors\n\nPermission is hereby granted, free of charge, to any person obtaining a copy\nof this software and associated documentation files (the \"Software\"), to deal\nin the Software without restriction, including without limitation the rights\nto use, copy, modify, merge, publish, distribute, sublicense, and/or sell\ncopies of the Software, and to permit persons to whom the Software is\nfurnished to do so, subject to the following conditions:\n\nThe above copyright notice and this permission notice shall be included in\nall copies or substantial portions of the Software.\n\nTHE SOFTWARE IS PROVIDED \"AS IS\", WITHOUT WARRANTY OF ANY KIND, EXPRESS OR\nIMPLIED, INCLUDING BUT NOT LIMITED TO THE WARRANTIES OF MERCHANTABILITY,\nFITNESS FOR A PARTICULAR PURPOSE AND NONINFRINGEMENT. IN NO EVENT SHALL THE\nAUTHORS OR COPYRIGHT HOLDERS BE LIABLE FOR ANY CLAIM, DAMAGES OR OTHER\nLIABILITY, WHETHER IN AN ACTION OF CONTRACT, TORT OR OTHERWISE, ARISING FROM,\nOUT OF OR IN CONNECTION WITH THE SOFTWARE OR THE USE OR OTHER DEALINGS IN\nTHE SOFTWARE.\n";

// Each archive is a single project snapshot. Only these module names and fixed
// attachment names are emitted. No progress backup or historical code is read.
 const modules={
  embedded:['dimmer','step, pulse_us, replay, INPUT, FRAME_MS'],
  industrial:['alarms','update, replay, STREAMS'],
  robot:['path_check','tip, sample, inspect, DIRECT, VIA'],
  iot:['router','match, valid, route, RULES, MESSAGES']
 };
 // ZIP with STORE entries and a fixed DOS date. Repeat exports of the same
 // snapshot have identical bytes. There is no external service or dependency.
 function zip(files){
  const codec=new TextEncoder();
  const table=Uint32Array.from({length:256},(_,x)=>{
   for(let i=0;i<8;i++)x=(x>>>1)^((x&1)?0xedb88320:0);
   return x>>>0;
  });
  const entries=Object.entries(files).map(([key,str])=>{
   if(!/^[A-Za-z0-9_][\w-]*\.[A-Za-z0-9]+$/.test(key)||key.length>128||typeof str!=='string')throw Error('文件清单无效');
   const name=codec.encode(key),body=codec.encode(str);
   let crc=0xffffffff;
   for(const b of body)crc=(crc>>>8)^table[(crc^b)&255];
   return {name,body,crc:~crc};
  });
  const total=entries.reduce((n,e)=>n+76+2*e.name.length+e.body.length,22);
  if(!entries.length||entries.length>32||total>16*1024*1024)throw Error('打包内容超出限制');
  const data=new Uint8Array(total),view=new DataView(data.buffer);
  let pos=0;
  const word=x=>{view.setUint16(pos,x,true);pos+=2};
  const long=x=>{view.setUint32(pos,x,true);pos+=4};
  const put=b=>{data.set(b,pos);pos+=b.length};
  function header(e){
   word(20);word(0x0800);word(0);word(0);word(33);
   long(e.crc);long(e.body.length);long(e.body.length);word(e.name.length);word(0);
  }
  for(const e of entries){
   e.at=pos;long(0x04034b50);header(e);put(e.name);put(e.body);
  }
  const start=pos;
  for(const e of entries){
   long(0x02014b50);word(20);header(e);
   word(0);word(0);word(0);long(0);long(e.at);put(e.name);
  }
  const length=pos-start;
  long(0x06054b50);word(0);word(0);word(entries.length);word(entries.length);
  long(length);long(start);word(0);
  return data;
 }
 function tester(id,extra){
  const [module,names]=modules[id],{fn,test,tolerance}=projects[id].contract;
  const check=projectSource(id).harness;
  const marker='\nif __name__ == "__main__":';
  if(!check.includes(marker)||!check.includes('in results:'))throw Error('未识别的项目测试格式');
  const core=check.slice(0,check.lastIndexOf(marker)).trimEnd();
  return `"""工栈 · ${projects[id].title} · 先检查源码，再在项目目录运行 python verify.py"""
import math
${extra?'import json\nfrom pathlib import Path\n':''}from ${module} import ${names}


${core}
    return all(ok for _, ok in results)
${extra?`

def check_extras():
    """自测输入以 JSON 读取，保持函数返回类型和平台误差判据。"""
    data = json.loads(Path(__file__).with_name("custom-tests.json").read_text(encoding="utf-8"))
    passed = bool(data)
    for i, row in enumerate(data, 1):
        try:
            value = ${fn}(*row["args"])
            target = row["expected"]
            good = (${test}) and (${id==='industrial'?'list(value) == target':id==='robot'?`math.hypot(value[0] - target[0], value[1] - target[1]) < ${tolerance}`:'value == target'})
            print("自测", i, "通过" if good else "待完成", "实测", repr(value), "预期", target)
        except Exception as exc:
            print("自测", i, "执行错误", exc)
            good = False
        passed = passed and good
    return passed
`:''}

if __name__ == "__main__":
    base_ok = main()
${extra?'    extras_ok = check_extras()\n':''}    raise SystemExit(0 if base_ok${extra?' and extras_ok':''} else 1)
`;
 }
 const pretty=v=>JSON.stringify(v,null,2)+'\n';
 function snapshot(id){
  if(!Object.hasOwn(modules,id))throw Error('未知的编程项目');
  const p=projects[id],ide=state.ide[id],part=projectSource(id),run=studioRecord(id);
  const hasCode=typeof ide?.code==='string',code=hasCode?ide.code:part.starter;
  const origin=(!hasCode||code===part.starter)?'起步代码':'编辑器当前代码';
  const result=run?(ide.run.error?'执行出错':`浏览器验收 ${run.passed}/${run.count} 项通过`):
   ide?.run?'代码或规则已变，需重新运行':'尚未运行';
  const tests={project:id,file:p.filename,rule:p.contract.stamp,status:result,
   cases:part.names.map((name,i)=>({name,passed:run&&!ide.run.error?run.flags[i]:null}))};
  const rows=window.benchDraft(id,state.bench[id])?.cases.map(f=>{
   const {args,expected}=forgeBench.parse(id,f);
   return {args,expected};
  })||[];
  const doc=window.AIDocs.sync(window.AIDocs.clean(state.docs[id]),ide);
  const reflection=workFields.filter(([k])=>state.portfolios[id]?.project?.[k]?.trim())
   .map(([k,label])=>label+'\n'+state.portfolios[id].project[k]).join('\n\n');
  const options=[
   ['custom-tests.json','自测台已保存的用例'+(rows.length?`（${rows.length} 条，可运行）`:''),rows.length?pretty(rows):''],
   ['ENGINEERING.md','工程文档与手填证据',doc?window.AIDocs.markdown(doc,{id,projectTitle:p.title,title:routes[id].name}):''],
   ['run.log','当前版本的运行输出',run?[ide.run.output,ide.run.error].filter(Boolean).join('\n'):''],
   ['reflection.txt','编程项目复盘（不含署名栏）',reflection]
  ];
  return {id,p,code,origin,result,options,tests};
 }
 function build(s,choices=[]){
  const {id,p,code,origin,result,options,tests}=s,c=p.contract;
  const files=Object.fromEntries(options.filter(([name,_,content])=>content&&choices.includes(name)).map(([name,_,content])=>[name,content]));
  const extra=!!files['custom-tests.json'];
  const attachments=options.filter(([name])=>files[name]).map(([name,label])=>`- ${name}　${label}`).join('\n');
  const readme=`# ${p.title}

${p.goal}

## 在本机复现

1. 解压到空目录，先检查 ${p.filename} 和 verify.py 的内容。运行其他人提供的 Python 文件会执行其中的代码，请只运行你信任的版本。
2. 在该目录打开终端，使用 Python 3.12 运行 \`python verify.py\`（也可使用 \`python3 verify.py\`）。平台模板只用标准库，自行添加的依赖请另行说明。
3. 查看每项的“通过”与“待完成”。全部通过时退出码为 0，测试失败时为非零。${extra?'脚本会先验收固定场景，再执行 custom-tests.json 中的自测。':''}

## 导出时的快照

- ${p.filename}　${origin}
- verify.py　${c.stamp}，内置 ${tests.cases.length} 组测试
- results.json　${result}。null 表示缺少本版的有效判定
- REVIEW.md　互评任务与 AI 提示词
${attachments?attachments+'\n':''}
导出不会执行代码。网页记录可编辑，修改脚本后该记录不会自动更新。评阅时请以重新运行的输出为准。

## 接口与验收

${c.fn} 应返回${c.require}。${c.other}

${tests.cases.map(x=>'- '+x.name).join('\n')}

## 建议补全的交付材料

${p.deliverables.map(v=>'- [ ] '+v).join('\n')}

本项目用于教学仿真，测试只覆盖列出的样本。涉及实物或生产环境时须另行验证。LICENSE.txt 适用于工栈提供的模板和测试工具。自行编写的代码、文档和数据由各自作者决定如何授权。
`;
  const review=`# ${p.title} · 同伴复核

先自己预测一次，再请同伴复跑。复核人应能从输入、预期、实际输出和差异四项还原你的判断。

1. 任选一项验收，写下对应函数、单位和一个容易写错的条件。
2. 运行 verify.py。若有失败，抄录最小失败输入，标明预期来自哪条项目规则。
3. 只改一个条件，换一个原验收之外的输入，独立推导结果。记录修复前后差异与尚未覆盖的范围。

## 让 AI 帮忙找反例

先检查文本和日志，删去个人信息、密钥、内部地址与未经允许的业务数据。只粘贴此次需要核对的片段。

> 我在验证“${p.title}”。${p.goal} 请只检查 ${c.fn} 的边界行为。返回约束为${c.require}。先问我预期结果，再给出两个不同类别的候选反例、选取理由和验证步骤。不要替我改代码，不要声称已运行。对于缺少的规格请标注假设。

## 人工结论

- 我的预测和理由
- AI 的建议与待验证的假设
- 我实际运行的输入、输出和版本
- 采纳或否决的依据
`;
  return {'README.md':readme,[p.filename]:code,'verify.py':tester(id,extra),
   'results.json':pretty(tests),'REVIEW.md':review,'LICENSE.txt':license,...files};
 }
 function open(id){
  const s=snapshot(id);
  dialog('导出项目交付包',`<h3>${escapeText(s.p.title)}</h3>
   <p>${s.origin} · ${s.result}</p>
   <p>默认包含 <strong>${s.p.filename}</strong>、验收脚本、结果摘要、复核提纲、运行说明和模板许可。解压后用 <code>python verify.py</code> 复测。</p>
   <fieldset><legend>附加材料</legend>
   ${s.options.map(([name,label,content])=>`<label><input type="checkbox" data-file="${name}" ${content?'':'disabled'}><span>${label}${content?'':' · 暂无'}</span></label>`).join('')}
   </fieldset>
   <details><summary id="bundleInfo"></summary><div id="bundleFiles"></div></details>
   <p>只在本机打包。分享前请检查源码和附件，尤其是个人信息、访问密钥和原始日志。</p>
   <div class="actions"><button type="button" id="saveBundle" class="btn primary">${icon('download',18)}下载 ZIP</button>${action('close','取消',null)}</div>
   <div id="bundleError" role="alert"></div>`,'bundle-dialog');
  const list=()=>build(s,$$('[data-file]:checked',modal).map(el=>el.dataset.file));
  const preview=()=>{
   const files=list();
   $('#bundleInfo').textContent=`查看包内 ${Object.keys(files).length} 个文件`;
   $('#bundleFiles').innerHTML=Object.entries(files).map(([name,body])=>`<details><summary>${name}</summary><pre>${escapeText(body)}</pre></details>`).join('');
  };
  $$('[data-file]',modal).forEach(el=>el.onchange=preview);
  preview();
  $('#saveBundle').onclick=()=>{
   try{
    download('ForgeLab_'+id+'.zip',zip(list()),'application/zip');
    modal.close();toast('已生成项目交付包，解压后可在本地复测');
   }catch{$('#bundleError').textContent='生成失败。请减少附件后再试，或单独下载代码与工程文档。'}
  };
 }
 return {zip,snapshot,build,open};
})();
