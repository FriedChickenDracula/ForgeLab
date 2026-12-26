import {readFileSync, readdirSync} from 'node:fs';
import {createHash} from 'node:crypto';
import {spawnSync} from 'node:child_process';
import {fileURLToPath} from 'node:url';
import assert from 'node:assert/strict';

process.chdir(fileURLToPath(new URL('../', import.meta.url)));
const notices = readFileSync('THIRD_PARTY.md', 'utf8');
const bundled = [...notices.matchAll(/^([a-f0-9]{64})  (dist\/runtime\/[\w.-]+)$/gm)];
assert.equal(bundled.length, 8, '请核对 THIRD_PARTY.md 内的运行文件清单');
for (const [,hash,path] of bundled) {
  assert.equal(createHash('sha256').update(readFileSync(path)).digest('hex'),hash,path);
}
console.log('✓ 8 个运行文件通过 SHA-256 校验');
const python = process.env.FORGELAB_PYTHON || (process.platform === 'win32' ? 'python' : 'python3');
const env = {...process.env, FORGELAB_PYTHON:python, PYTHONUTF8:'1', PYTHONIOENCODING:'utf-8'};
const available = spawnSync(python,['-c','import sys; assert sys.version_info >= (3,10)'],{env});
if(available.status !== 0) {
  console.error('需要 Python 3.10+，也可以通过 FORGELAB_PYTHON 指定解释器的路径。');
  process.exit(1);
}
const files = readdirSync('tests').filter(f=>/\.[cm]js$/.test(f)).sort();
assert.ok(files.length, 'tests 文件夹为空');
const failed = [];
for(const file of files) {
  console.log('\n→ '+file);
  const test = spawnSync(process.execPath,['tests/'+file],{env,stdio:'inherit',timeout:120000});
  if (test.error) console.error(test.error.message);
  if (test.status !== 0) failed.push(file);
}
console.log('\n'+(files.length-failed.length)+'/'+files.length+' 组测试通过');
if(failed.length){console.error('需检查 '+failed.join(', '));process.exitCode=1;}
