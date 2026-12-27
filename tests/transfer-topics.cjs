'use strict';
const assert=require('node:assert/strict');
const {readFileSync}=require('node:fs');
const {join}=require('node:path');
const {runInNewContext}=require('node:vm');

// No UI, application state or randomness is available to the generators.
const win={};
const src=readFileSync(join(__dirname,'../dist/transfer-topics.js'),'utf8');
runInNewContext('Math.random=()=>{throw Error("unexpected randomness")};\n'+src,{window:win});
assert.deepEqual(Object.keys(win),['TransferTopics']);
const bank=win.TransferTopics;
const units={
 aicoach:['格','格','rpm'],aiml:['%','A','点'],mes:['','','批'],can:['','','ms'],
 pi:['°C','%','个百分点'],adc:['','Hz','ms'],ik:['°','','°'],modbus:['','°C','件']
};
const keys=Object.keys(units).flatMap(id=>[0,1,2].map(n=>id+'/'+n));
assert.deepEqual(Object.keys(bank).sort(),keys.slice().sort());

// Read each exercise as the student sees it. No generator internals or answer snapshots.
const lines=code=>code.trim().split('\n').map(row=>row.trim().split(/\s+/));
const rows=code=>lines(code).slice(1);
const numbers=s=>s.match(/-?\d+(?:\.\d+)?/g).map(Number);
const capture=(s,pattern)=>{
 const result=s.match(pattern);
 assert.ok(result,'未找到题面参数 '+s);
 return result.slice(1);
};
const sum=xs=>xs.reduce((s,x)=>s+x,0);
const mean=xs=>sum(xs)/xs.length;
const round=(x,n)=>Number(x.toFixed(n));
const rad=Math.PI/180;
const fk=([a,b])=>[Math.cos,Math.sin].map(f=>120*f(a*rad)+90*f((a+b)*rad));
const bytes=s=>Buffer.from(s.replace(/\s+/g,''),'hex');

const solve={
 'aicoach/0'({scene,code}){
  const pct=Number(capture(scene,/(\d+)% 占空比/)[0]);
  const current=Number(capture(code,/^analogWrite\(9, (\d+)\)$/)[0]);
  // Search the whole 8-bit domain. A tie goes to the higher code.
  const distance=code=>Math.abs(100*code-255*pct);
  let best=0;
  for(let code=1;code<256;code++)if(distance(code)<=distance(best))best=code;
  assert.ok(best>current);
  return best-current;
 },
 'aicoach/1'({scene,code}){
  assert.match(code,/round\(ticks \/ 2\)/);
  const [start,end]=capture(scene,/ticks 从 (\d+) 逐一增加到 (\d+)/).map(Number);
  const mismatches=[];
  for(let n=start;n<=end;n++){
   const t=n/2;
   const halfEven=Number.isInteger(t)?t:[Math.floor(t),Math.ceil(t)].find(x=>x%2===0);
   if(halfEven!==Math.round(t))mismatches.push(n);
  }
  assert.equal(mismatches.length,1);
  return mismatches[0];
 },
 'aicoach/2'({code}){
  const [sample,expression]=code.split('\n');
  assert.match(expression,/\(B0\*256 \+ B1\)\*0\.25/);
  const buf=bytes(sample.replace(/^0x184 /,''));
  assert.equal(buf.length,3);
  assert.notEqual(buf[0],buf[1]);
  return Math.abs(buf.readUInt16BE(0)-buf.readUInt16LE(0))*0.25;
 },
 'aiml/0'({scene,code,explain}){
  const [v,t,mv,mt,sv,st,positive,k]=numbers(scene);
  const history=rows(code).map(([id,x,y,label])=>({
   id,label:Number(label),dist:Math.hypot((v-mv)/sv-x,(t-mt)/st-y)
  })).sort((a,b)=>a.dist-b.dist);
  assert.equal(new Set(history.map(h=>h.dist)).size,history.length,'近邻不能并列');
  assert.ok(history.length>k);
  for(const h of history)assert.ok(explain.includes(h.id+'('+Math.round(h.dist**2)+')'));
  const selected=history.slice(0,k);
  const first=rows(code).slice(0,k);
  assert.notEqual(sum(first.map(r=>Number(r[3]))),sum(selected.map(h=>h.label)),'直接按表格前五行投票也能算对');
  return selected.filter(h=>h.label===positive).length*100/k;
 },
 'aiml/1'({scene,code}){
  const holdout=capture(scene,/第 (\d+) 折验证/)[0];
  const batches=rows(code).map(([id,fold,n,total])=>({id,fold,n:Number(n),avg:total/n}));
  const dev=batches.filter(b=>b.fold!=='盲测');
  const train=dev.filter(b=>b.fold!==holdout);
  const weighted=batchList=>round(mean(batchList.flatMap(b=>Array(b.n).fill(b.avg))),1);
  const value=weighted(train);
  assert.equal(new Set(train.map(b=>b.fold)).size,2);
  assert.notEqual(value,round(mean(train.map(b=>b.avg)),1),'误把批次等权也能算对');
  assert.notEqual(value,weighted(dev),'混入验证批仍得到相同结果');
  assert.notEqual(value,weighted(batches),'混入全部数据仍得到相同结果');
  return value;
 },
 'aiml/2'({scene,code}){
  const [k,oldCut,newCut,fp,fn]=numbers(scene);
  const counts=rows(code).map(r=>r.map(Number));
  function cost(cut){
   let total=0;
   for(const [votes,abnormal,normal] of counts){
    const alert=100*votes/k>=cut;
    if(alert)total+=normal*fp;
    else total+=abnormal*fn;
   }
   return total;
  }
  assert.ok(newCut<oldCut&&counts.some(([n])=>100*n/k>=oldCut));
  return cost(newCut)-cost(oldCut);
 },

 // Recreate all three reports with the same SQLite engine as the workshop.
 'mes/0'({code},db){
  const [inputs,sql]=code.split('\n\n');
  const [lots,pass,fail]=lines(inputs).map(row=>row.slice(1));
  let id=1;
  for(const [i,lot] of lots.entries()){
   db.run('INSERT INTO lots VALUES (?)',[lot]);
   for(const [count,result] of [[pass[i],'PASS'],[fail[i],'FAIL']])
    for(let j=0;j<count;j++)db.run('INSERT INTO checks VALUES (?,?,?,?)',[lot,1,id++,result]);
  }
  const reported=db.exec(sql)[0].values[0][0];
  const fixed=db.exec(sql.replace('COUNT(*)','COUNT(c.test_id)'))[0].values[0][0];
  assert.equal(fixed,sum(fail.map(Number)));
  assert.ok(reported>fixed&&pass.some((v,i)=>+v>0&&+fail[i]===0));
  return reported;
 },
 'mes/1'({question,code,explain},db){
  const lot=capture(question,/^(L\d+) 批/)[0];
  for(const row of rows(code))db.run('INSERT INTO checks VALUES (?,?,?,?)',row);
  const result=db.exec(`WITH ranking AS (
   SELECT lot, test_id, result,
    ROW_NUMBER() OVER (PARTITION BY lot ORDER BY minute DESC, test_id DESC) AS rank
   FROM checks)
   SELECT test_id, result FROM ranking WHERE lot=? AND rank=1`,[lot])[0].values;
  assert.equal(result.length,1);
  const [[id,status]]=result;
  assert.ok(explain.includes(status));
  assert.notEqual(id,db.exec('SELECT MAX(test_id) FROM checks WHERE lot=?',[lot])[0].values[0][0]);
  return id;
 },
 'mes/2'({scene,code},db){
  const start=capture(scene,/原料 (R\d+)/)[0];
  for(const pair of code.split(/\s+/))db.run('INSERT INTO edges VALUES (?,?)',pair.split('→'));
  const graph=db.exec(`WITH RECURSIVE down(lot) AS (
   SELECT ?
   UNION
   SELECT child FROM edges JOIN down ON parent=lot)
   SELECT lot FROM down WHERE lot<>?`,[start,start]);
  return graph[0].values.length;
 },

 'can/0'({scene,explain}){
  const [a,b]=scene.match(/0x[\dA-F]{3}/g).map(Number);
  assert.ok(a!==b&&a<2048&&b<2048);
  assert.ok(explain.includes((a<b?'A':'B')+' 获胜'));
  return 'b'+(31-Math.clz32(a^b));
 },
 'can/1'({scene,code}){
  const speed=Number(capture(scene,/转速为 ([\d.]+) rpm/)[0]);
  const [unknown,hi,temp]=rows(code)[0];
  const b=Buffer.alloc(2);
  b.writeUInt16LE(speed*4,0);
  assert.equal(unknown,'??');
  assert.equal(b[1],parseInt(hi,16));
  assert.match(temp,/^[0-9A-F]{2}$/);
  return b.toString('hex',0,1).toUpperCase();
 },
 'can/2'({code}){
  const frames=rows(code).map(([ms,id,...data])=>({time:Number(ms),id:Number(id),data}));
  const valid=r=>r.id===0x184&&r.data.length===3;
  assert.ok(valid(frames[0])&&frames.some(f=>f.id!==0x184));
  assert.ok(frames.some(f=>f.id===0x184&&f.data.length!==3));
  for(let time=frames[0].time;time<=frames.at(-1).time+60;time++){
   const recent=frames.some(r=>valid(r)&&r.time<=time&&r.time>time-60);
   if(!recent)return time;
  }
  assert.fail('日志结束后仍未超时');
 },

 'pi/0'({scene}){
  const [start,u,d]=numbers(scene);
  let t=start;
  for(let second=0;second<2;second++)t+=(20+0.8*u-d-t)/10;
  return round(t,2);
 },
 'pi/1'({scene}){
  const [e0,e1,init,kp,ki,dt]=numbers(scene);
  let integral=init,power;
  for(const err of [e0,e1]){
   power=Math.min(100,Math.max(0,kp*err+integral));
   integral+=dt*err*ki;
  }
  return round(power,1);
 },
 'pi/2'({scene,code,explain}){
  let integral=numbers(scene)[0];
  const readings=numbers(code);
  assert.equal(readings.length,3);
  for(const e of readings){
   const requested=2*e+integral;
   const allowed=e>0?requested<100:requested>0;
   if(allowed)integral+=e/2;
   assert.ok(explain.includes('请求 '+requested+'%'));
   assert.ok(explain.includes((allowed?'I 变为 ':'I 保持 ')+integral));
  }
  return integral;
 },

 'adc/0'({scene}){
  const [bits,zero,range]=numbers(scene);
  const input=Number(capture(scene,/输入为 (\d+) mV/)[0]);
  const levels=1<<bits;
  let code=0;
  while(code+1<levels&&(code+1)*(range-zero)<=(input-zero)*levels)code++;
  return code;
 },
 'adc/1'({scene,code}){
  const f=numbers(scene)[0],t=numbers(code);
  const spacing=(t.at(-1)-t[0])/(t.length-1);
  t.forEach((ms,k)=>assert.equal(ms,k*spacing));
  const dt=spacing/1000;
  const sine=(freq,n)=>Math.sin(2*Math.PI*freq*n*dt);
  const same=(low,sign)=>Array.from({length:40},(_,n)=>n)
   .every(n=>Math.abs(sine(f,n)-sign*sine(low,n))<1e-10);
  const matches=[];
  for(let low=1;low<0.5/dt;low++)if(same(low,1)||same(low,-1))matches.push(low);
  assert.equal(matches.length,1,'混叠频率应有唯一正解');
  return matches[0];
 },
 'adc/2'({scene,question}){
  const [baseline,start,step,dt,m]=numbers(scene);
  const pct=Number(capture(question,/(\d+)%/)[0]);
  const samples=Array(m).fill(baseline);
  for(let n=0;n<m;n++){
   samples.shift();
   samples.push(step);
   if((mean(samples)-baseline)*100+1e-9>=(step-baseline)*pct)return start+n*dt;
  }
  assert.fail('满窗后没有达标');
 },

 'ik/0'({scene}){
  const [l1,l2,r,angle]=numbers(scene);
  const dir=angle*rad,sign=scene.includes('取正支')?1:-1;
  const b=sign*Math.acos((r*r-l1*l1-l2*l2)/(2*l1*l2));
  // Invert the planar transform by rotating the target vector back through the elbow offset.
  const x=r*Math.cos(dir),y=r*Math.sin(dir),u=l1+l2*Math.cos(b),v=l2*Math.sin(b);
  const a=round(Math.atan2(y*u-x*v,x*u+y*v)/rad,2);
  const [ax,ay]=fk([a,b/rad]);
  assert.ok(Math.hypot(ax-x,ay-y)<0.014);
  return a;
 },
 'ik/1'({code,explain}){
  const invalid=rows(code).filter(([id,x,y])=>{
   const r2=x*x+y*y;
   assert.ok(explain.includes(id+' 为 '+Math.sqrt(r2)));
   const cos=(r2-120**2-90**2)/(2*120*90);
   return Math.abs(cos)<=1&&Math.acos(cos)>150*rad;
  });
  assert.equal(invalid.length,1);
  return invalid[0][0];
 },
 'ik/2'({scene,code}){
  const pose=s=>capture(s,/\((-?\d+)°, (-?\d+)°\)/).map(Number);
  const initial=pose(scene),choices=code.split('\n').map(pose);
  const [p,q]=choices.map(fk);
  assert.ok(Math.hypot(p[0]-q[0],p[1]-q[1])<0.7);
  for(const [a,b] of [initial,...choices])assert.ok(Math.abs(a)<=180&&Math.abs(b)<=150);
  const distance=target=>sum(target.map((x,i)=>Math.abs(x-initial[i])));
  const costs=choices.map(distance);
  assert.notEqual(costs[0],costs[1]);
  return Math.min(...costs);
 },

 'modbus/0'({scene}){
  const [origin,offset,start,length,index,field]=numbers(scene);
  assert.equal(offset,0);
  assert.equal(index,0);
  const snapshot=Array.from({length},(_,i)=>origin+start+i);
  assert.ok(snapshot.includes(field)&&snapshot.includes(field+1));
  return snapshot.indexOf(field+1);
 },
 'modbus/1'({code}){
  const data=bytes(lines(code)[0].slice(1).join(''));
  assert.equal(data.length,2);
  return data.readInt16BE()/10;
 },
 'modbus/2'({scene,code}){
  const lowFirst=scene.includes('低字在前');
  assert.ok(lowFirst!==scene.includes('高字在前'));
  const [oldValue,newValue]=lines(code).map(([,a,b])=>bytes(lowFirst?b+a:a+b).readUInt32BE());
  assert.ok(newValue>oldValue);
  assert.ok((newValue&65535)<(oldValue&65535),'低字未发生进位');
  return newValue-oldValue;
 }
};

async function check(){
 const SQL=await require('../dist/runtime/sql-wasm.js')();
 const db=new SQL.Database();
 db.run(`CREATE TABLE lots(lot TEXT PRIMARY KEY);
  CREATE TABLE checks(lot TEXT, minute INTEGER, test_id INTEGER PRIMARY KEY, result TEXT);
  CREATE TABLE edges(parent TEXT,child TEXT)`);
 const titles=new Set();
 let total=0;
 try{
  for(const key of keys){
   const inputs=new Set(),answers=new Set(),build=bank[key];
   const title=build(0).title,[id,lesson]=key.split('/');
   assert.ok(!titles.has(title)&&title.length>=8&&title.length<=16);
   titles.add(title);
   for(let i=0;i<12;i++){
    const label=key+' #'+(i+1),q=build(i);
    assert.deepEqual(q,build(i+12),label+' 周期复现');
    assert.deepEqual(q,build(i+1200000),label+' 大编号复现');
    assert.notEqual(q.answer,build(i+1).answer,label+' 相邻编号重复答案');
    assert.equal(q.title,title);
    for(const field of ['title','scene','question','hint','explain']){
     assert.ok(typeof q[field]==='string'&&q[field].trim().length>4,label+' '+field);
    }
    assert.equal(q.unit,units[id][lesson],label+' 单位');
    assert.ok(q.scene.length<=140&&q.hint!==q.explain,label);
    assert.equal(q.question.split('？').length,2,label+' 每题只提一个问题');
    assert.ok(q.explain.includes(String(q.answer)),label+' 解析缺少最终答案');
    for(const text of Object.values(q))if(typeof text==='string'){
     assert.doesNotMatch(text,/[：:;；<>`]|undefined|NaN|Infinity|\*\*|\d+\.\d{7}/,label+' 文本格式');
    }
    if(typeof q.answer==='number'){
     assert.ok(Number.isFinite(q.answer));
     if(!Number.isInteger(q.answer))assert.match(q.question,/[一两]位小数/);
    }else{
     assert.match(q.answer,/^[a-zA-Z0-9]{1,4}$/);
     assert.ok(q.format);
    }
    inputs.add([q.scene,q.code].join('\n'));
    answers.add(q.answer);
    if(key.startsWith('mes/'))db.run('DELETE FROM lots; DELETE FROM checks; DELETE FROM edges');
    try{
     assert.equal(q.answer,solve[key](q,db),label+' 独立复算');
    }catch(error){
     console.error(label,q);
     throw error;
    }
    total++;
   }
   assert.equal(inputs.size,12,key+' 题面参数重复');
   assert.ok(answers.size>=4,key+' 答案种类太少');
  }
 }finally{
  db.close();
 }
 assert.equal(total,288);
 console.log(`专题换题复测通过 · ${keys.length} 节课，${total} 组独立验算，含 36 组 SQLite 实跑`);
}
check().catch(error=>{console.error(error);process.exitCode=1});
