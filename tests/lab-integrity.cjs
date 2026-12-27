'use strict';
// node tests/lab-integrity.cjs [--runtime]
// 直接执行页面里的 Python 及按钮事件。不连接设备，不依赖网络或浏览器。
const assert=require('node:assert/strict');
const {execFileSync}=require('node:child_process');
const fs=require('node:fs');
const vm=require('node:vm');
const nodes=new Map();
function $(selector){
 if(!nodes.has(selector))nodes.set(selector,{value:'',innerHTML:'',textContent:'',dataset:{}});
 return nodes.get(selector);
}
let csv;
const ctx=vm.createContext({
 window:{addEventListener(){},removeEventListener(){}},
 cleanup:null,state:{bench:{},ide:{},drafts:{}},navigator:{},TextEncoder,TextDecoder,setTimeout,clearTimeout,
 $,$$:()=>[],icon:()=>'',escapeText:String,persist(){},frame(){},crumbs(){},track(){},link(){},codeBlock(){},
 download:(name,text)=>{csv=text}
});
for(const id of ['projects','labs','field','studio','bench','capture']){
 new vm.Script(fs.readFileSync('dist/'+id+'.js','utf8'),{filename:id+'.js'}).runInContext(ctx);
}
Object.assign(ctx,ctx.window);
const bench=vm.runInContext('forgeBench',ctx);
const run=src=>execFileSync(process.env.FORGELAB_PYTHON || 'python3',['-c',src],{encoding:'utf8',timeout:5000});
function verify(id,code){
 const output=run(code+'\n'+ctx.projectSource(id).harness);
 ctx.state.ide[id]={code,run:{code,output,error:''}};
 return {output,...ctx.studioRecord(id)};
}
function selftest(id,code,fields){
 const rows=[fields];
 const output=run(code+'\n'+bench.harness(id,rows));
 return bench.measure(id,fields,bench.read(rows,{output})[0]);
}
let groups=0;
for(const [id,p] of Object.entries(ctx.projects)){
 const part=ctx.projectSource(id);
 groups+=part.names.length;
 assert.ok(part.names.length);
 const good=verify(id,part.solution);
 assert.equal(good.all,true);
 assert.equal(good.output,run(p.solution));
 assert.equal(ctx.studioNeedsRetest(id),false);
 const previous=ctx.state.ide[id];
 // 旧版即使全部通过，也没有核对布尔值与整数等类型，保留原始输出等待重测。
 const old=good.output.replace(p.contract.stamp+'\n','');
 previous.run.output=old;
 assert.equal(ctx.studioNeedsRetest(id),true);
 assert.equal(ctx.studioRecord(id),null);
 assert.equal(previous.run.output,old);
 assert.equal(previous.code,part.solution);
 previous.run.output=good.output.slice(0,-5);
 assert.equal(ctx.studioRecord(id),null);
 previous.run.output=good.output;
 previous.run.error='执行中断';
 assert.equal(ctx.studioRecord(id).passed,0);
 previous.code+='\n# 新草稿';
 assert.equal(ctx.studioNeedsRetest(id),false);
 assert.equal(ctx.studioRecord(id),null);
 assert.equal(verify(id,part.starter).passed,0);
}
assert.equal(groups,28);

const fields={embedded:['10','90'],industrial:['0','1','80'],iot:['a/+','a/'],robot:['0','0']};
const mutations=[
 ['embedded','float(v)'],['embedded','True'],['embedded','v+1'],['embedded','101'],
 ['industrial','(int(v[0]), v[1])'],['industrial','(v[0], bool(v[1]))'],
 ['industrial','(v[0], float(v[1]))'],['industrial','list(v)'],['industrial','(True, 1)'],['industrial','(True, 2)'],
 ['iot','int(v)'],['iot','"True" if v else ""'],
 ['robot','(200, False)'],['robot','(*v, 0)'],['robot','(float("nan"), 0)'],
 ['robot','(float("inf"), 0)'],['robot','(200, 1e-6)'],
 ['robot','(200, 0.9999e-6)',true],['robot','list(v)',true]
];
for(const [id,expr,expected=false] of mutations){
 const {fn}=ctx.projects[id].contract;
 const condition=id==='robot'?' if args == (0, 0) else v':'';
 const src=ctx.projectSource(id).solution+
  '\n_original = '+fn+'\ndef '+fn+'(*args):\n    v = _original(*args)\n    return '+expr+condition+'\n';
 const official=verify(id,src),custom=selftest(id,src,fields[id]);
 assert.equal(custom.pass,expected,id+' 自测 '+expr);
 assert.equal(official.all,expected,id+' 项目 '+expr);
 if(!expected){
  assert.ok(official.output.includes('核对 '),expr);
  if(custom.error)assert.ok(official.output.includes(custom.error),expr);
 }
}
// 主函数之外的返回值同样不能只比较 Python 真值。
const other=[
 ['embedded','return counts * TICK_US','return float(counts * TICK_US)'],
 ['industrial','for sensor, data in streams.items():','for sensor, data in sorted(streams.items()):'],
 ['industrial','events.append((t, sensor,','events.append((float(t), sensor,'],
 ['robot','out = list(points[:1])','if len(points)==1: return []\n    out = list(points[:1])'],
 ['robot','hits.append(i)','hits.append(float(i))'],
 ['robot','return out','return [(x, y + 1e-8) for x, y in out]'],
 ['iot','return True','return 1']
];
for(const [id,from,to] of other){
 const src=ctx.projectSource(id).solution;
 assert.ok(src.includes(from));
 assert.equal(verify(id,src.replace(from,to)).all,false,to);
}
console.log(groups+' 个验收项，'+mutations.length+' 组自测对照，'+other.length+' 个反例及旧输出复测检查通过。');

const filter='factory/+/+/temp';
for(const [topic,want] of [
 ['factory/line0/motor1/temp',true],['factory/unit/motor1/temp',true],['factory/x/u0/temp',true],
 ['factory/车间/🛠️/temp',true],['factory//unit/temp',true],['factory/line0/unit/humidity',false],
 ['factory/line0/motor1/temp/raw',false],['factory/x/y/Temp',false]
]){
 ctx.iotLab({},()=>{},null,{filter,topic});
 assert.equal(ctx.mqttMatch(filter,topic),want);
 assert.ok($('#topicLog').innerHTML.endsWith(want?'<b>匹配成功</b>':'<b>未匹配</b>'));
}
for(const topic of ['','factory/\0/test/temp','factory/+/unit/temp','factory/#/unit/temp','a/\ud800']){
 ctx.iotLab({},()=>{},null,{filter,topic});
 assert.equal(ctx.mqttTopicValid(topic),false);
 assert.equal(ctx.mqttMatch('#',topic),false);
 assert.ok(!$('#topicLog').innerHTML.includes('<b>'));
}
assert.ok(ctx.mqttTopicValid('测'.repeat(21845)));
assert.equal(ctx.mqttTopicValid('测'.repeat(21846)),false);
console.log('MQTT 逐层结论、非法主题、UTF-8 长度边界检查通过。');

function enter(text){
 $('#rawSamples').value=text;
 $('#rawSamples').oninput();
}
function roundTrip(){
 csv=null;
 $('#saveCsv').onclick();
 assert.ok(csv);
 return ctx.parseCapture(csv);
}
async function testCapture(){
 const chunks=['77\r\n80\r','\n\r\n81\r\n75\r\n74\r\n'];
 const reader={
  async read(){return chunks.length?{value:new TextEncoder().encode(chunks.shift())}:{done:true}},
  async cancel(){},releaseLock(){}
 };
 const port={async open(){},async close(){},readable:{getReader:()=>reader}};
 ctx.navigator.serial={requestPort:async()=>port};
 ctx.capturePage();
 await $('#connectPort').onclick();
 assert.equal($('#sendData').disabled,true);
 assert.equal(roundTrip().gaps,1);

 for(const bad of ['ERR','',' \t ','NaN','85,79','152']){
  const raw='\ufefftemp_c\r\n77\r\n80\r\n'+bad+'\r\n81\r\n75\r\n74\r\n';
  const parsed=ctx.parseCapture(raw);
  assert.equal(parsed.problems[0].line,4);
  assert.equal(parsed.firstTime,5);
  assert.equal(parsed.gaps,1);
  assert.ok(ctx.captureTransfer(parsed).error);
  enter(raw);
  assert.equal($('#sendData').disabled,true);
  assert.equal($('#saveCsv').disabled,false);
  const restored=roundTrip();
  assert.equal(restored.rows.map(r=>r.t).join(','),'0,1,3,4,5');
  assert.equal(restored.gaps,1);
  assert.ok(ctx.captureTransfer(restored).error);
 }
 enter('time_s,temp_c\n5,76\n6,ERR\n7,80\n8,78\n9,80');
 assert.equal(roundTrip().rows.map(r=>r.t).join(','),'5,7,8,9');
 enter('\n77\r\n80\r\n81\r\n75\r\n74\r\n');
 assert.equal($('#sendData').disabled,false);
 assert.equal(ctx.captureTransfer(roundTrip()).series.join(','),'77,80,81,75,74');
 assert.equal(ctx.parseTemps('77\r\n80\r\n\r\n81\r\n75\r\n74'),null);
 assert.equal(ctx.parseTemps('77\r\n80\r\n81\r\n75\r\n74').join(','),'77,80,81,75,74');
 assert.equal(ctx.parseTemps('77\t80\t\t81\t75\t74'),null);
 assert.ok(ctx.captureTransfer(ctx.parseCapture('77\n79.9999999999\n81\n75\n74')).error);
 assert.equal(ctx.parseCapture('温度,通道\n77,A\n79,A').rows.length,0);
 ctx.cleanup();
 console.log('串口、单列、显式时间、CSV 导出再读均保留缺口，连续样本可回放。');
}
// 可选检查直接加载网站随附的 WebAssembly 与标准库，避免本机解释器差异漏检。
async function testRuntime(){
 const {loadPyodide}=require('../dist/runtime/pyodide.js');
 const indexURL=require('node:path').resolve('dist/runtime')+'/';
 const lines=[],runtime=await loadPyodide({indexURL,stdout:s=>lines.push(s),stderr:s=>lines.push(s)});
 function execute(code){
  lines.length=0;
  const globals=runtime.toPy({__name__:'__main__'});
  try{runtime.runPython(code,{globals});return lines.join('\n')}
  finally{globals.destroy()}
 }
 let n=0;
 for(const id of Object.keys(ctx.projects)){
  const p=ctx.projectSource(id);
  for(const variant of ['starter','solution']){
   const output=execute(p[variant]+'\n'+p.harness);
   const flags=ctx.parseOutput(id,output);
   assert.ok(flags.every(v=>v===(variant==='solution')),id+' '+variant);
  }
  const rows=bench.specs[id].presets.map(x=>x.slice(1));
  const output=execute(p.solution+'\n'+bench.harness(id,rows));
  const scores=bench.read(rows,{output}).map((x,i)=>bench.measure(id,rows[i],x));
  assert.ok(scores.every(s=>s.pass));
  n+=scores.length;
 }
 console.log('内置 Python '+runtime.runPython('import platform; platform.python_version()')+' · '+groups+' 项验收和 '+n+' 个预设自测通过。');
}
testCapture().then(()=>process.argv.includes('--runtime')?testRuntime():null)
 .catch(e=>{console.error(e);process.exitCode=1});
