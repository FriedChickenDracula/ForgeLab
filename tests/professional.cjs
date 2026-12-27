'use strict';
// Run offline against the site's actual guide search and tutor example selection.
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const read = name => fs.readFileSync(path.resolve(__dirname, '../dist', name), 'utf8');
const isolated = {};
vm.runInNewContext(read('professional.js'), {window: isolated});
assert.deepEqual(Object.keys(isolated), ['ProfessionalGuides']);
const ctx = vm.createContext({TextDecoder, TextEncoder, URL});
ctx.window = ctx;
for (const [,src] of read('index.html').matchAll(/<script defer src="([^"]+)"/g)) {
  const code = read(src);
  vm.runInContext(src === 'app.js' ? code.split('const ids=Object.keys(routes)')[0] : code, ctx, {filename: src});
}
ctx.ids = Object.keys(ctx.courses);
ctx.state = ctx.emptyProgress();
assert.equal(JSON.stringify(ctx.ProfessionalGuides), JSON.stringify(isolated.ProfessionalGuides));
const guides = ctx.GuideDesk;
const escape = vm.runInContext('escapeText', ctx);
const tutorExamples = vm.runInContext('tutorActivities.examplesFor', ctx);
const pairs = {
  'bug-report': ['docs/industrial', 'bugzilla.mozilla.org', '偶现问题的缺陷单怎么写', '缺陷报告'],
  'response-time': ['docs/industrial', 'sre.google', '界面要快怎么改成可测的性能需求', '响应时间要求'],
  'serial-contract': ['ai', 'docs.zephyrproject.org', '让 AI 写 C 串口解析函数要讲哪些边界', 'UART 解析'],
  'sdk-symbol': ['ai', 'gcc.gnu.org', 'AI 写的 C 函数未声明', 'undefined reference']
};
const data = Array.from(ctx.ProfessionalGuides);
assert.deepEqual(data.map(g => g.slug).sort(), Object.keys(pairs).sort());
const rows = guides.searchRows();
let html;
Object.assign(ctx, {frame: s => {html = s}, crumbs: () => '', link: route => '<a href="#'+route+'"></a>'});
for (const g of data) {
  const {slug, unit, terms, title, body, tryIt, question, answer, examples, source, url} = g;
  const [dest, host, query, alias] = pairs[slug];
  assert.equal(guides.all().filter(v => v.slug === slug).length, 1);
  assert.equal(guides.destinations(g).work, dest);
  assert.ok(guides.preview(unit).includes('#guide/'+slug));
  assert.equal(new URL(url).origin, 'https://'+host);
  for (const q of [title, query, alias]) assert.equal(guides.find(q)?.slug, slug, q);
  for (const term of terms) assert.ok(guides.catalogMatch(g, term), term);
  assert.ok(Array.isArray(terms) && terms.length > 2 && terms.every(t => t.trim()));
  assert.equal(new Set(terms.map(t => t.toLowerCase().replace(/\s/g, ''))).size, terms.length);
  assert.ok(body.length <= 220 && tryIt.length > 30 && answer.length > 20);
  assert.ok([title, question].every(v => v.endsWith('？')));
  assert.equal(examples.length, 2);
  assert.equal(new Set(examples).size, 2);
  assert.deepEqual(Array.from(tutorExamples(g)), Array.from(examples));
  assert.ok(examples.every(s => s.length > 25 && !s.includes(answer) && !s.includes(tryIt)));
  const search = rows.find(r => r[0] === 'guide/'+slug);
  assert.ok(search && !search.join(' ').includes(answer));
  guides.show(slug);
  const folded = html.match(/<details><summary>[^<]+<\/summary>([\s\S]*?)<\/details>/);
  assert.ok(folded?.[1].includes(escape(answer)), slug+' missing disclosure');
  const visible = html.replace(folded[0], '');
  assert.ok(!visible.includes(escape(answer)));
  assert.ok(visible.includes('href="#'+dest+'"'));
  for (const s of [body, tryIt, question, source, url, ...examples, ...(g.extraRef || [])]) {
    assert.ok(visible.includes(escape(s)), slug+' missing '+s);
  }
}
const bySlug = Object.fromEntries(data.map(g => [g.slug, g]));
const bug = bySlug['bug-report'];
const counts = bug.tryIt.match(/\d(?:、\d){5}/)[0].split('、').map(Number);
const misses = counts.flatMap((n, i) => n === 2 ? [] : [i+1]);
assert.ok(bug.answer.includes('第 '+misses.join('、')+' 轮'));
assert.ok(bug.answer.includes(misses.length+'/'+counts.length) && bug.answer.includes('0/6'));
const speed = bySlug['response-time'];
for (const slow of [420, 280]) {
  const trials = [...Array(17).fill(240), 300, slow, null];
  const good = trials.filter(t => t !== null && t <= 300).length;
  assert.ok(speed.answer.includes(good+'/'+trials.length+' = '+(100*good/trials.length)+'%'));
}
// Independent line oracle. A callback may end anywhere, including inside CRLF.
const serial = bySlug['serial-contract'];
const chunksOf = s => Array.from(s.matchAll(/「([^」]+)」/g), m => m[1].replaceAll('\\r', '\r').replaceAll('\\n', '\n'));
function events(chunks) {
  let pending = '';
  return chunks.map(chunk => {
    const lines = (pending + chunk).split('\n');
    pending = lines.pop();
    return lines.map(line => line.replace(/\r$/, '')).filter(Boolean)
      .map(line => /^\d{1,4}$/.test(line) ? '输出 '+line : '报错一次');
  });
}
const pieces = chunksOf(serial.tryIt);
const expected = [[], ['输出 1234'], ['报错一次'], ['输出 0']];
assert.deepEqual(events(pieces), expected);
assert.ok(serial.answer.includes(expected.flat().join('、')));
assert.deepEqual(events(chunksOf(serial.examples[0])), [[], ['输出 07', '输出 8']]);
assert.deepEqual(events(chunksOf(serial.examples[1])), [['报错一次', '输出 9']]);
const stream = pieces.join('');
for (let i = 0; i <= stream.length; i++) {
  assert.deepEqual(events([stream.slice(0,i), '', stream.slice(i)]).flat(), expected.flat());
}
const sdk = bySlug['sdk-symbol'];
assert.match(sdk.tryIt, /implicit declaration.*编译通过.*undefined reference/);
assert.match(sdk.answer, /不能断言编造.*sample\.h.*重新编译.*sample\.o.*加入链接/);
console.log('Professional guides OK · 4 articles, 8 examples, search, sources, routes, disclosures and exercises');
