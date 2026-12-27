'use strict';
// node tests/plc-replay.cjs · 用 CPython 实际运行 60 个下载文件，按工况和拍号逐行核对。
const assert=require('node:assert/strict');
const {execFileSync}=require('node:child_process');
global.window={};
const {inspect,tasks,exportRows,replayPython}=require('../dist/plc.js');
const configs=[];
for(const a of [0,1,2])for(const b of [1,2,3,4,5]){
 for(const c of [0,1])for(const d of [0,1])configs.push([a,b,c,d]);
}
const src=String.raw`
import csv
import io
import json
import sys
from contextlib import redirect_stdout

for source in json.load(sys.stdin):
    namespace = {"__name__": "__main__"}
    buf = io.StringIO()
    with redirect_stdout(buf):
        exec(compile(source, "sorting_replay.py", "exec"), namespace)
    buf.seek(0)
    reader = csv.reader(buf)
    print(json.dumps(list(reader), ensure_ascii=False))
`;
const out=execFileSync(process.env.FORGELAB_PYTHON || 'python3',['-I','-c',src],{
 input:JSON.stringify(configs.map(replayPython)),encoding:'utf8',timeout:10000
}).trim().split('\n').map(line=>JSON.parse(line));
assert.equal(out.length,configs.length);
let count=0;
for(const [i,config] of configs.entries()){
 const result=inspect(config),csv=exportRows(config,result);
 const [columns,...rows]=out[i];
 assert.equal(columns.length,10);
 assert.equal(rows.length,csv.length);
 let offset=0;
 result.runs.forEach((run,scenario)=>{
  for(const tick of run.rows){
   const logged=csv[offset],actual=rows[offset];
   assert.equal(actual[0],tasks[scenario].name);
   assert.deepEqual(actual.slice(0,4),logged.slice(0,4).map(String));
   assert.equal(actual[4],tasks[scenario].items[tick.pos]||'.');
   assert.deepEqual(actual.slice(5,9),[logged[7],logged[8],logged[9],logged[12]].map(String));
   assert.equal(actual[9],tick.after.map(entry=>entry?.bit?'1':'0').join(' '));
   offset++;count++;
  }
 });
}
assert.equal(count,3048);
console.log('PLC · 60 组配置的 Python 脚本全部运行。'+count+' 拍的输入、移位前后队列和实际输出与网页一致。');
