
'use strict';
const assert = require('node:assert/strict');
global.window = {};
const tracks = {adc:'embedded', pi:'industrial', mes:'industrial', can:'embedded', ik:'robot', modbus:'iot'};

function checkContent(){
  const titles = new Set(), questions = new Set(), urls = new Set();
  const nonempty = (v, label) => assert.ok(typeof v === 'string' && v.trim().length, label);
  const minutes = n => assert.ok(Number.isInteger(n) && n > 0);
  for(const [id, track] of Object.entries(tracks)){
    require(`../dist/topic-${id}.js`);
    const data = window['topic' + id.toUpperCase()];
    assert.equal(data.id, id);
    assert.equal(data.track, track);
    for(const key of ['title','brief','labTitle']) nonempty(data[key], id+'.'+key);
    for(const key of ['clean','mount']) assert.equal(typeof data[key], 'function', id+'.'+key);
    assert.equal(data.clean(null), null);
    minutes(data.minutes);
    assert.ok(data.skills.length >= 2);
    data.skills.forEach(s => nonempty(s, id+'.skills'));
    assert.equal(data.lessons.length, 3);
    assert.ok(data.sources.length >= 3);
    assert.equal(new Set(data.sources.map(s => s.url)).size, data.sources.length);
    for(const {name,url,guide} of data.sources){
      nonempty(name, id+'.source.name');
      nonempty(guide, id+'.source.guide');
      assert.equal(new URL(url).protocol, 'https:');
      urls.add(url);
    }
    const cited = new Set();
    for(const lesson of data.lessons){
      const label = id+' / '+lesson.title;
      nonempty(lesson.title, label);
      assert.ok(!titles.has(lesson.title), label);
      titles.add(lesson.title);
      nonempty(lesson.intro, label);
      minutes(lesson.minutes);
      assert.ok(lesson.sections.length >= 3, label);
      assert.ok(lesson.refs.length > 0, label);
      assert.equal(new Set(lesson.refs).size, lesson.refs.length, label);
      for(const ref of lesson.refs){
        assert.ok(Number.isInteger(ref) && data.sources[ref], label);
        cited.add(ref);
      }
      for(const {heading,text,code} of lesson.sections){
        nonempty(heading, label);
        nonempty(text, label);
        if(code !== undefined) nonempty(code, label);
      }
      assert.equal(lesson.quiz.length, 2, label);
      for(const q of lesson.quiz){
        for(const key of ['question','hint','explain']) nonempty(q[key], label+'.'+key);
        assert.ok(!questions.has(q.question), label);
        questions.add(q.question);
        assert.ok([3,4].includes(q.options.length), label);
        q.options.forEach(v => nonempty(v, label));
        assert.equal(new Set(q.options.map(v => v.trim())).size, q.options.length, label);
        assert.ok(Number.isInteger(q.answer) && q.answer >= 0 && q.answer < q.options.length, label);
      }
    }
    assert.equal(cited.size, data.sources.length, id+' 未引用的资料');
  }
  console.log(`课程结构通过 · ${Object.keys(tracks).length} 个专题，${titles.size} 节课，${questions.size} 道题，${urls.size} 个出处`);
}

function checkPI(){
  const {simulate, clean, challenges} = window.topicPI;
  const near = (actual, expected) => {
    if(!(Math.abs(actual-expected) < 1e-9)) assert.fail(`${actual} 与 ${expected} 的差值过大`);
  };
  // 在最后一个越界的采样点之后才算稳定，即便更早时曾短暂进入误差带。
  function settle(segment){
    let first = 0;
    segment.forEach(({T},i) => { if(T < 69 || T > 71) first = i+1; });
    return first < segment.length ? first : null;
  }
  const off = simulate({kp:0,ki:0,guard:false});
  assert.equal(off.rise, null);
  assert.equal(off.recover, null);
  for(const {t,T} of off.out) near(T, t <= 90 ? 20 : 8 + 12*Math.pow(.9,t-90));
  const baseline = simulate({kp:1,ki:0,guard:false});
  // 无饱和的纯比例闭环满足 T[k+1] = 0.82 T[k] + 7.6，负载加入后常量减 1.2。
  for(const {t,T} of baseline.out.slice(0,91)) near(T, 7.6/.18 + (20-7.6/.18)*Math.pow(.82,t));
  near(baseline.out[91].T, .82*baseline.out[90].T + 6.4);
  const passed=[0,0];
  let count = 0;
  for(const guard of [false,true]) for(let p=0; p<=60; p++) for(let i=0; i<=20; i++){
    const c={kp:p/10,ki:i/20,guard};
    const r=simulate(c);
    count++;
    assert.equal(r.out.length,151);
    assert.equal(r.out[0].T,20);
    assert.equal(r.out[0].I,0);
    r.out.forEach(({t,T,I,err,raw,u,load,freeze},k) => {
      assert.equal(k,t);
      near(err,70-T);
      near(raw,c.kp*err + I);
      near(u,raw < 0 ? 0 : raw > 100 ? 100 : raw);
      assert.equal(load,t < 90 ? 0 : 12);
      const stop = guard && ((u === 100 && T < 70) || (u === 0 && T > 70));
      assert.equal(freeze,stop);
      if(t < 150){
        near(r.out[t+1].I, I + (stop ? 0 : c.ki * err));
        near(r.out[t+1].T, .9*T + 2 + .08*u - load/10);
      }
    });
    const before=r.out.slice(0,90), after=r.out.slice(90);
    const peak=Math.max(0,...before.map(s=>-s.err));
    const offset=Math.abs(70-before[89].T);
    const rise=settle(before), recover=settle(after);
    near(r.peak,peak);
    near(r.offset,offset);
    assert.equal(r.rise,rise);
    assert.equal(r.recover,recover);
    const expect=[offset<=.2 && peak<=2, guard && peak<=1 && (rise??Infinity)<=30 && (recover??Infinity)<=16];
    challenges.forEach((task,n)=>{
      assert.equal(task[3](r,c),expect[n]);
      if(expect[n]) passed[n]++;
    });
  }
  assert.deepEqual(passed,[693,282]);
  const a={kp:.2,ki:.05,guard:false}, b={kp:2.6,ki:.4,guard:true};
  const final=clean({best:[a,b]});
  assert.ok(final.done && final.summary);
  assert.deepEqual(clean(final),final);
  assert.equal(clean({done:true,best:[a,{...b,guard:false}]}).done,false);
  assert.equal(clean({best:[{},b]}).done,false);
  console.log(`PI 通过 · ${count} 组参数 × 151 采样点，挑战可行组合 ${passed.join(' / ')}`);
}

function checkCAN(){
  const {arb,decode,replay,clean} = window.topicCAN;
  let races = 0;
  // 用 XOR 的最高置位确定第一个差异，覆盖所有 11 位 ID 及相同 ID 的情况。
  for(let a=0; a<2048; a++) for(const b of [0,1,0x12c,0x134,2047,a]){
    const bit=31-Math.clz32(a^b);
    const r=arb(a,b);
    races++;
    assert.match(r.A,/^[01]{11}$/);
    assert.match(r.B,/^[01]{11}$/);
    assert.equal(parseInt(r.A,2),a);
    assert.equal(parseInt(r.B,2),b);
    assert.equal(r.bit,bit<0 ? null : bit);
    assert.equal(r.k,bit<0 ? -1 : 10-bit);
    assert.equal(r.winner,a===b ? '' : a>b ? 'B' : 'A');
    if(bit>=0) assert.equal(r[r.winner][r.k],'0');
  }
  const bytes = Buffer.alloc(3);
  for(let raw=0;raw<=65535;raw++){
    bytes.writeUInt16LE(raw);
    bytes[2]=raw%256;
    assert.deepEqual(decode(bytes),[raw/4,raw%256-40]);
  }
  for(const bad of [[],[1],[1,2],[1,2,3,4]]) assert.equal(decode(bad),null);
  const timeline=[
    [0,[100,25],0],[20,[129,27],0],[40,[160,30],0],
    [40,[160,30],20],[40,[160,30],40],[40,[160,30],60],[120,[196,31],0]
  ];
  timeline.forEach(([t,v,age],i)=>{
    assert.deepEqual(replay(i),{last:{t,v},age,status:i===5?'过期':'有效'});
  });
  const good={win:'A',bit:4,sample:1,rpm:'129',temp:'27',target:5,pass:[true,true,true]};
  const final=clean(good);
  assert.ok(final.done && final.summary);
  assert.deepEqual(clean(final),final);
  for(const patch of [{win:'B'},{bit:3},{sample:2},{rpm:'129.25'},{temp:'31'},{target:4},{target:6},{pass:[true,true,false]}]){
    assert.equal(clean({...final,...patch}).done,false);
  }
  console.log(`CAN 通过 · ${races} 次仲裁，65536 个原始转速值，完整日志重放和验收`);
}


async function checkMES(){
  const data=window.topicMES;
  const SQL=await require('../dist/runtime/sql-wasm.js')();
  // 独立手算的答案，防止 SQL 示例和评分逻辑同时引入同一错误。
  const answers=[
    [
      [['A',2],['B',0],['C',1],['D',3],['E',1]],
      [['A','PASS'],['B','PENDING'],['C','PASS'],['D','PASS'],['E','FAIL']],
      [['A','L1'],['B','L1'],['C','L2'],['D','L2']]
    ],[
      [['K',0],['J',3],['M',1],['P',0]],
      [['K','PENDING'],['J','FAIL'],['M','PASS'],['P','PENDING']],
      [['M','M2'],['J','M2']]
    ]
  ];
  assert.equal(data.seeds.length,2);
  assert.equal(data.tasks.length,3);
  const sorted=rows=>[...rows].sort(([a],[b])=>a.localeCompare(b));
  let rejected=0;
  data.seeds.forEach((seed,index)=>{
    const db=new SQL.Database();
    try{
      db.run(data.seedSql(seed));
      const query=sql=>{
        const result=db.exec(sql);
        assert.equal(result.length,1,sql);
        return result[0].values;
      };
      data.tasks.forEach((task,n)=>{
        const key=`数据 ${index+1} / ${task[0]}`;
        const rows=query(task[4]);
        assert.deepEqual(sorted(rows),sorted(answers[index][n]),key);
        assert.equal(data.grade(rows,seed,n),'',key);
        assert.equal(data.grade([...rows].reverse(),seed,n),'',key);
        const reject=(bad,pattern)=>{
          assert.match(data.grade(bad,seed,n),pattern,key);
          rejected++;
        };
        reject(query(task[2]),/./); // 初始 SQL 必须尚未达标
        reject([],/缺少/);
        reject(rows.slice(1),/缺少/);
        reject([...rows,rows[0]],/重复/);
        reject([...rows,['XX',0]],/多余/);
        reject(rows.map(([lot])=>[lot]),/两列/);
        reject(rows.map(([lot,v])=>[lot,v,1]),/两列/);
        reject(rows.map(([lot])=>[lot,null]),/第 2 列/);
        if(n===0){
          reject(query(`SELECT l.lot, COUNT(*) FROM lots l
            LEFT JOIN checks c ON l.lot=c.lot GROUP BY l.lot`),/第 2 列/);
          reject(rows.map(([lot,v])=>[lot,String(v)]),/第 2 列/);
        }else if(n===1){
          // 两批都有同一分钟复检，取较小 test_id 会选错。
          reject(query(task[4].replace(/test_id\s+DESC/i,'test_id ASC')),/第 2 列/);
          reject(query(`SELECT l.lot, COALESCE((SELECT result FROM checks c WHERE c.lot=l.lot
            ORDER BY test_id DESC LIMIT 1),'PENDING') FROM lots l`),/第 2 列/);
        }else{
          reject(query(`SELECT lot,line FROM lots WHERE lot IN
            (SELECT child FROM edges WHERE parent='R7')`),/缺少/);
          reject(query('SELECT lot,line FROM lots'),/多余/);
          if(index===0) reject(query(task[4].replace(/\bUNION\b/i,'UNION ALL')),/重复/);
        }
      });
    }finally{
      db.close();
    }
  });
  const saved=data.clean({queries:data.tasks.map(t=>t[4]),solved:[true,true,true],n:2});
  assert.ok(saved.done && saved.summary);
  assert.deepEqual(data.clean(saved),saved);
  assert.equal(data.clean({...saved,solved:[true,true,false]}).done,false);
  console.log(`MES 通过 · SQLite WASM 运行 3 道参考 SQL × 2 批数据，拒绝 ${rejected} 个错误结果`);
}

checkContent();
checkPI();
checkCAN();
checkMES().catch(err=>{ console.error(err); process.exitCode=1; });

