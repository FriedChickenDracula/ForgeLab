'use strict';
window.TransferTopics=(()=>{
 const hex=(n,len=2)=>n.toString(16).toUpperCase().padStart(len,'0');
 const sum=values=>values.reduce((a,b)=>a+b,0);
 // Treat wide Chinese labels as two cells in the short monospace tables.
 const table=(head,rows,space='  ')=>{
  const lines=[head,...rows].map(row=>row.map(String));
  const width=s=>s.replace(/[^\x00-\x7F]/g,'xx').length;
  const widths=head.map((_,k)=>Math.max(...lines.map(row=>width(row[k]))));
  return lines.map(row=>row.map((v,k)=>' '.repeat(widths[k]-width(v))+v).join(space)).join('\n');
 };
 const rotate=(values,k)=>values.slice(k).concat(values.slice(0,k));
 const letter=i=>String.fromCharCode(65+i);
 const term=v=>v<0?`(${v})`:String(v);
 // With the elbow at 90°, the shoulder-to-tip vector has this offset from the first link.
 const armOffset=Math.atan2(90,120)*180/Math.PI;
 const angle=deg=>deg>180?deg-360:deg<=-180?deg+360:deg;

 const topics={
  'aicoach/0'(i){
   const pct=[26,42,85,14,65,90,33,76,58,10,55,72][i];
   const raw=pct*255/100,correct=Math.round(raw),answer=correct-pct;
   return {title:'复核调光建议里的写入码',
    scene:`目标是让 UNO R3 的 D9 输出 ${pct}% 占空比。AI 给出了下方调用。手册确认 D9 支持 PWM，默认 8 位。本题把 0% 到 100% 线性映射到零码至最大码，取最近整数，恰好半格向上。`,
    code:`analogWrite(9, ${pct})`,
    question:'要达到最接近目标的占空比，第二个参数应增加多少？',answer,unit:'格',
    hint:'先数出 8 位有多少个码。编号从 0 开始。算出目标写入码后，与 AI 给的第二个参数相减。',
    explain:`最大码为 2⁸ − 1 = 255。${pct}% × 255 = ${raw}，取 ${correct}。AI 直接写入了百分数，须增加 ${correct} − ${pct} = ${answer} 格。仅凭写入码还不能确定引脚频率。`};
  },
  'aicoach/1'(i){
   const even=[26,14,42,38,24,58,30,18,54,46,16,64][i];
   const answer=2*even+1,lo=answer-[3,1,2][i%3];
   const earlier=lo%4===0?'此前只有整微秒。':`此前的半值 ${even-0.5} μs 两种规则都取 ${even}。`;
   return {title:'找出脉宽换算的首个反例',
    scene:`计时器每格 0.5 μs。接口要求取最近的整微秒，遇半进一。AI 使用 Python 的 round，遇半选偶数。测试脚本把整数 ticks 从 ${lo} 逐一增加到 ${lo+4}，含两端。`,
    code:'us = round(ticks / 2)',
    question:'第一次与接口要求不符时，ticks 等于多少？',answer,unit:'格',
    hint:'偶数格对应整微秒。对奇数格，看看相邻两个整微秒中较小的那个是奇数还是偶数。',
    explain:`${earlier}到 ${answer} 格，时长为 ${answer} ÷ 2 = ${even+0.5} μs。需求取 ${even+1}，候选程序却取偶数 ${even}。只测恰好进到偶数的半值会漏掉错误。`};
  },
  'aicoach/2'(i){
   const a=1+i%5,b=a+[7,1,10,5,9,2,12,3,8,11,4,6][i];
   const [lo,hi]=i%2?[a,b]:[b,a],good=(lo+256*hi)/4,bad=(256*lo+hi)/4;
   const answer=Math.abs(bad-good);
   return {title:'复算解码器的转速偏差',
    scene:'在 AI 代码审查单中补上离线复算结果。台架的 CAN 帧 0x184 依次给出 B0、B1、B2，均为十六进制。转速由前两字节按无符号小端组成，每格 0.25 rpm，无偏置。B2 是温度。',
    code:`0x184   ${hex(lo)} ${hex(hi)} ${hex(63+i)}\nAI   (B0*256 + B1)*0.25`,
    question:'候选转速与按信号表算出的转速相差多少？取绝对值，保留两位小数。',answer,unit:'rpm',
    hint:'先遮住候选式。小端规定排在前面的字节权重是 1。再把同一组数代入 AI 的式子。',
    explain:`B0、B1 转为十进制是 ${lo}、${hi}。按表 (${lo} + 256 × ${hi}) ÷ 4 = ${good} rpm。AI 把字节权重对调，得到 (256 × ${lo} + ${hi}) ÷ 4 = ${bad} rpm。绝对差为 ${answer.toFixed(2)} rpm。两个字节相同的样本无法暴露此错。`};
  },

  'aiml/0'(i){
   const x=i%4-1,y=Math.floor(i/4)-1;
   const v=3+x/2,t=20+4*y;
   // The ground truth order has no distance ties. Display candidates in a different order.
   const offsets=[[1,0],[-1,1],[0,-2],[1,2],[-2,-2],[-3,0],[3,-1]];
   const labels=['1100011','1101100','0100011','0011100','0010110','0001011',
                 '0111100','1101001','0010011','0110011','0101100','1011100'][i];
   const order=rotate([3,1,6,0,4,2,5],i%7);
   if(i%2)order.reverse();
   const rows=order.map((j,k)=>{
    const [dx,dy]=offsets[j];
    const zx=x+(i%2?-dx:dx),zy=y+(i%3?dy:-dy);
    return {id:letter(k),zx,zy,label:Number(labels[j]),d:(zx-x)**2+(zy-y)**2};
   });
   const ordered=rows.slice().sort((a,b)=>a.d-b.d);
   const votes=ordered.slice(0,5).map(r=>r.label),faults=sum(votes);
   return {title:'给新窗口做一次近邻投票',
    scene:`新窗的振动（mm/s）和温升（°C）为 (${v}, ${t})，训练均值 (3, 20)，标准差 (0.5, 4)。每列减均值再除标准差。表中是从大型训练集筛出的候选，已标准化，标签 1 表示故障。按欧氏距离取最近 5 行等权投票。`,
    code:table(['窗','z振动','z温升','标签'],rows.map(r=>[r.id,r.zx,r.zy,r.label])),
    question:'故障票占所选近邻的百分之几？',answer:faults*20,unit:'%',
    hint:'只标准化新窗口。每行算两个坐标差的平方和就能排序，不必开根号。',
    explain:`新坐标为 ((${v} − 3) ÷ 0.5, (${t} − 20) ÷ 4) = (${x}, ${y})。按距离平方排序为 ${ordered.map(r=>r.id+'('+r.d+')').join('、')}。前五行标签为 ${votes.join('、')}，故障得分 ${faults} ÷ 5 = ${faults*20}%。这是入选窗口的票数占比，不能直接当作真实故障概率。`};
  },
  'aiml/1'(i){
   const fold=1+i%3,base=[7,11,4,9,14,13,16,3,12,5,10,8][i];
   const size=[[2,3,4],[4,1,3],[3,1,2],[4,2,4]][Math.floor(i/3)];
   const rows=[...size,...size.map(n=>5-n),4].map((n,j)=>({
    id:letter(j),fold:j===6?'盲测':1+j%3,n,total:n*(base+[0,3,5,4,1,2,10][j])+1
   }));
   const train=rows.filter(r=>r.fold!==fold&&r.fold!=='盲测');
   const total=sum(train.map(r=>r.total)),count=sum(train.map(r=>r.n));
   const show=k=>train.map(r=>r[k]).join(' + ');
   return {title:'核对一折训练用的均值',
    scene:`按设备批次做三折验证，本轮用第 ${fold} 折验证，盲测批不参与交叉验证。表中列出整批的窗口数和各窗电流读数之和，单位 A。标准化时每个训练窗口权重相同。`,
    code:table(['批','分组','窗数','电流和'],rows.map(r=>[r.id,r.fold,r.n,r.total])),
    question:'本轮标准化所用的训练电流均值是多少？保留一位小数。',answer:total/count,unit:'A',
    hint:'划掉验证折和盲测批。剩下的批次大小不同，先分别把电流和、窗口数相加。',
    explain:`只用 ${train.map(r=>r.id).join('、')} 批。电流和为 ${show('total')} = ${total} A，共 ${show('n')} = ${count} 窗。训练均值为 ${total} ÷ ${count} = ${(total/count).toFixed(1)} A。直接平均各批均值会使小批次的每窗权重偏高。`};
  },
  'aiml/2'(i){
   const [oldCut,newCut]=[[60,40],[74,60],[58,37],[80,55],[66,48],[56,40],
                         [79,60],[60,29],[51,36],[70,58],[80,75],[54,21]][i];
   const oldVotes=Math.ceil(oldCut/20),newVotes=Math.ceil(newCut/20),low=oldVotes-1;
   const [f,n,fp,fn]=[[3,7,1,4],[1,6,2,5],[4,9,1,5],[2,7,2,4],
    [2,4,1,6],[3,8,2,5],[3,5,2,4],[1,7,1,3],
    [4,7,2,5],[2,11,1,4],[3,4,1,6],[2,9,2,4]][i];
   const rows=[[low+1,6+i%4,1+i%3],[low,f,n],[low-1,1+i%2,9+i]];
   const answer=newVotes===oldVotes?0:n*fp-f*fn;
   return {title:'核算降低告警阈值的代价',
    scene:`每窗取 5 个等权近邻，故障票占比达到阈值就告警。班组拟把阈值从 ${oldCut}% 降至 ${newCut}%。下表按故障票数和实际状态汇总全部窗口。每窗误报损失 ${fp} 点，漏报损失 ${fn} 点，判断正确不扣分。`,
    code:table(['票数','故障窗数','正常窗数'],rows),
    question:'总损失的变化量是多少？用新损失减旧损失，减少填负数。',answer,unit:'点',
    hint:'每票代表 20%。把两个阈值分别换成所需的最低票数，再看哪些窗口改变了判定。',
    explain:newVotes===oldVotes?
     `${low} 票得 ${low*20}%，低于 ${newCut}%。${oldVotes} 票得 ${oldVotes*20}%，达到 ${oldCut}%。两个阈值都要求至少 ${oldVotes} 票，所有判定不变，损失变化为 0 点。降低阈值未必会增加告警。`:
     `每票占 20%。原先至少 ${oldVotes} 票才告警，现在至少 ${newVotes} 票。只有 ${low} 票的窗口改变判定。多了 ${n} 次误报，少了 ${f} 次漏报，损失变化为 ${n} × ${fp} − ${f} × ${fn} = ${answer} 点。在这批窗口上总损失${answer<0?'下降':'增加'} ${Math.abs(answer)} 点。新增告警也包括找回的故障。`};
  },

  'mes/0'(i){
   const counts=['4201','2135','2030','4513','5255','3024','5204','1003','3542','0431','2634','4354'][i];
   const fail=rotate([0,0,...Array.from(counts,Number)],i%6);
   const pass=rotate([0,2,1,0,2,1],i%6);
   const empty=fail.flatMap((v,k)=>v?[]:[letter(k)]),actual=sum(fail);
   const answer=actual+empty.length;
   return {title:'复查检验看板的合计数',
    scene:'lots 每批一行，checks 每次检验一行，编号 test_id 非空。下表按批列出 PASS 与 FAIL 次数。看板本想统计不合格检验总次数，却运行了表下的查询。',
    code:`批次  A  B  C  D  E  F\nPASS  ${pass.join('  ')}\nFAIL  ${fail.join('  ')}\n\nSELECT COUNT(*)\nFROM lots l\nLEFT JOIN checks c\n  ON c.lot = l.lot\n AND c.result = 'FAIL'`,
    question:'这条 SQL 实际返回的数字是多少？',answer,unit:'',
    hint:'先按 ON 条件找每批能匹配的明细。左连接会给没有匹配项的批次各补一行。',
    explain:`实际 FAIL 共 ${actual} 条。${empty.join('、')} 批没有 FAIL，左连接补 ${empty.length} 行。COUNT(*) 连同占位行一起数，得到 ${actual} + ${empty.length} = ${answer}。改用 COUNT(c.test_id) 才会跳过空编号。`};
  },
  'mes/1'(i){
   const lot='L'+(10+i),other='L'+(20+i),minute=27+i*3;
   const answer=[143,102,296,176,214,131,304,183,115,257,228,147][i],peer=answer-2-i%3,lateEntry=answer+5;
   const current=i%2?'FAIL':'PASS',old=i%2?'PASS':'FAIL';
   const rows=rotate([[lot,minute,peer,old],[other,minute+1,answer+(i%3?2:-1),old],
    [lot,minute-6,lateEntry,old],[lot,minute,answer,current],[lot,minute-1,answer-6,current]],i%5);
   return {title:'定位复检看板的来源行',
    scene:`看板每批显示最新一次检验。分钟数 minute 越大越晚，同一分钟以 test_id 较大的为准。系统允许补录，需从下表查出 ${lot} 批的当前记录。`,
    code:table(['lot','minute','test_id','result'],rows,' '),
    question:`${lot} 批当前应显示哪条记录的 test_id？`,answer,unit:'',
    hint:'先按批次分区。把 PASS 和 FAIL 一起按分钟数降序排，再处理同一分钟的并列。',
    explain:`只看 ${lot}，最晚是第 ${minute} 分钟，候选编号为 ${peer} 和 ${answer}。较大的是 ${answer}，结果为 ${current}。编号 ${lateEntry} 虽更大，检验却发生在第 ${minute-6} 分钟。`};
  },
  'mes/2'(i){
   // Each pair is a directed edge. Some imports contain cycles and unrelated parents.
   const raw=['RA RB AC BC DC EF','RA AB AC BD CD DE EA FA','RA BA AC CD CE HC FE IJ',
    'RA RB RC AD BD CE ED FD DG','RA AC CA BA DC EF','RA RB BC AD CA DC ED',
    'RA RB AC BD CE DE EF FD GA','RA AB BC AC DA EF','RA AB AC BD CE DE ED FD',
    'RA RB AD BD CD EA FG','RA AB BC CD DE EF FG BG GA HA','RA RB AC BC CD DA ED FA'][i];
   const root='R'+(11+i);
   const edges=raw.split(' ').map(([u,v])=>[u==='R'?root:u,v]);
   const seen=new Set([root]),levels=[];
   let todo=[root];
   while(todo.length){
    const next=[...new Set(edges.filter(([u,v])=>todo.includes(u)&&!seen.has(v)).map(([,v])=>v))];
    if(next.length)levels.push(next.join('、'));
    next.forEach(x=>seen.add(x));
    todo=next;
   }
   const answer=seen.size-1;
   const [external,shared]=edges.find(([u,v])=>!seen.has(u)&&seen.has(v));
   const pairs=rotate(edges,i%edges.length).map(([u,v])=>u+'→'+v);
   const lines=[];
   for(let k=0;k<pairs.length;k+=3)lines.push(pairs.slice(k,k+3).join('   '));
   return {title:'圈出原料复核的下游批次',
    scene:`原料 ${root} 待复核。箭头由投入批指向产出批，导入记录可能有回边。沿箭头追到所有下游，半成品也算。每批只列一次，排除起点。`,
    code:lines.join('\n'),
    question:'复核清单共需列出多少批？',answer,unit:'批',
    hint:'按轮次记下新发现的批次。遇到已经加入清单的编号就跳过，避免汇合或回边造成重复。',
    explain:`从 ${root} 出发，${levels.map((group,k)=>`第 ${k+1} 轮新增 ${group}`).join('，')}。此后没有新编号，共 ${answer} 批。${external}→${shared} 表示 ${external} 是另一投入批，不能从 ${shared} 倒追到 ${external}。`};
  },

  'can/0'(i){
   const [a,b]=[[0x184,0x1FF],[0x1AB,0x1A0],[0x369,0x1D2],[0x1F9,0x1FA],
    [0x220,0x39B],[0x25C,0x247],[0x26E,0x26F],[0x295,0x22E],
    [0x407,0x2BC],[0x2E3,0x2D8],[0x30A,0x30D],[0x331,0x33A]][i];
   const bits=v=>v.toString(2).padStart(11,'0'),A=bits(a),B=bits(b);
   const k=[...A].findIndex((v,j)=>B[j]!==v),answer='b'+(10-k);
   return {title:'定位总线仲裁的分歧位',
    scene:`台架上 A 与 B 同时发出 CAN 标准数据帧，11 位标识符分别为 0x${hex(a,3)} 和 0x${hex(b,3)}。从 b10 向 b0 比较，0 为显性，发 1 却读到 0 的节点退出本轮。`,
    question:'哪一个标识符位最先决定本轮仲裁结果？',answer,unit:'',format:'填字母 b 和十进制位号。',
    hint:'每个十六进制数字展开为四位二进制。只取低 11 位，补齐前导零，然后从左往右找第一处不同。',
    explain:`A 为 ${A}，B 为 ${B}。${k?`前 ${k} 位相同，`:'从最高位就有分歧，'}到 ${answer} 时 A 发 ${A[k]}，B 发 ${B[k]}，总线为 0，${a<b?'A':'B'} 获胜。位号从右端的 b0 数起，比较则从左端开始。`};
  },
  'can/1'(i){
   const lo=[0x2C,0x07,0xF2,0xAD,0x10,0xB8,0x01,0x3F,0x5A,0x80,0xD4,0x0C][i];
   const hi=2+i%6,rpm=(lo+256*hi)/4;
   return {title:'为转速解码补齐测试帧',
    scene:`准备一条目标转速为 ${rpm} rpm 的离线 CAN 测试帧（ID 为 0x184）。B0、B1 按无符号小端组成转速原始值，每格 0.25 rpm，无偏置。B2 是温度。以下各字节均用十六进制表示。`,
    code:`B0  B1  B2\n??  ${hex(hi)}  ${hex(58+i)}`,
    question:'测试向量中的 B0 应填什么？',answer:hex(lo),unit:'',format:'填两位十六进制，保留前导零，不写 0x。',
    hint:'从物理转速反推计数，先除以每格的转速。B1 是高字节，每增加 1 就多 256 格。',
    explain:`原始值为 ${rpm} ÷ 0.25 = ${lo+256*hi}。扣掉高字节的 ${hi} × 256 = ${256*hi}，低字节为十进制 ${lo}，写成两位十六进制是 ${hex(lo)}。B2 不参与转速换算。`};
  },
  'can/2'(i){
   const [t,pos,...gaps]=[[8,1,10,25,36,50],[31,2,12,19,40,57],[46,3,20,41,75,83],
    [65,3,10,36,59,84],[85,1,9,30,55,87],[126,2,15,44,69,95],
    [13,2,13,39,58,67],[47,3,12,49,90,110],[57,3,20,41,59,72],
    [36,1,25,42,57,63],[101,2,18,27,59,84],[74,2,22,65,80,98]][i];
   const rows=[0,...gaps].map((dt,j)=>{
    if(!j||j===pos)return [t+dt,'0x184',`${hex(16+i+j)} 02 43`];
    return (i+j)%2?[t+dt,'0x184','12 02']:[t+dt,'0x242','00 00 01'];
   });
   const last=rows[pos][0],recovered=last-t>60,answer=(recovered?t:last)+60;
   return {title:'找出转速首次过期的时刻',
    scene:'逐毫秒回放下列 CAN 标准数据帧。两帧之间照常计时，表后继续计时且无新帧。只有 ID 为 0x184 且恰好 3 字节的记录能刷新转速。距最近一次有效更新满 60 ms 即过期。',
    code:table(['时间/ms','ID','数据'],rows),
    question:'从第一条记录开始，转速首次过期的时间戳是多少？',answer,unit:'ms',
    hint:'依次核对 ID 和字节数。只有有效的转速帧才能重新开始 60 ms 的计时。',
    explain:recovered?
     `最初在 ${t} ms 有效，下一次有效更新在 ${last} ms，相隔 ${last-t} ms。中间的记录不能刷新时间。首次过期在 ${t} + 60 = ${answer} ms，后来收到完整帧才恢复。`:
     `有效更新只在 ${t} 和 ${last} ms，两次相隔 ${last-t} ms，期间未过期。其他 ID 或缺字节的帧都不刷新时间。首次过期在 ${last} + 60 = ${answer} ms，达到门槛当刻就算。`};
  },

  'pi/0'(i){
   const [t,u,d]=[[32,50,6],[72,55,4],[43,65,8],[56,40,7],
    [45,75,12],[62,50,8],[36,45,5],[71,60,3],
    [22,30,4],[78,70,12],[65,90,7],[68,45,2]][i];
   const eq=20+0.8*u-d,first=(9*t+eq)/10,answer=(81*t+19*eq)/100;
   return {title:'检查恒温箱第二秒的读数',
    scene:`箱温起始为 ${t} °C。接下来两秒功率固定为 ${u}%，负载 d = ${d} °C。平衡温度 E = 20 + 0.8 × u − d，u 按 0 至 100 取值。每秒箱温向 E 走完当前温差的十分之一。`,
    question:'第二秒结束时箱温是多少？保留两位小数。',answer,unit:'°C',
    hint:'先求平衡温度。每秒的变化量都有正负号，用平衡温度减去该秒起始温度。',
    explain:`E = 20 + 0.8 × ${u} − ${d} = ${eq} °C。第一秒后为 ${t} + (${eq} − ${t}) ÷ 10 = ${first} °C。用新温差更新，第二秒后为 ${first} + (${eq} − ${first}) ÷ 10 = ${answer.toFixed(2)} °C。两秒的变化量不同。`};
  },
  'pi/1'(i){
   const [init,kp,ki,dt,e0,e1]=[[28,2,0.5,1,8,5],[68,3,0.25,2,-6,-8],
    [23,3,0.5,1,7,6],[95,2,1,1,14,-4],[42,2,0.25,1,-6,-4],
    [6,3,0.5,2,-16,3],[39,1,0.5,1,3,-1],[54,2,0.25,2,-8,-3],
    [62,3,0.5,1,10,9],[15,1,0.25,2,5,1],[74,4,0.5,2,-4,-6],
    [48,2,0.5,1,-5,2]][i];
   const integral=init+ki*e0*dt,command=kp*e1+integral,answer=Math.min(100,Math.max(0,command));
   return {title:'复算控制器的第二拍功率',
    scene:`回放两拍误差，依次为 ${e0} 和 ${e1} °C。初始积分 I = ${init}，Kp = ${kp}，Ki = ${ki}，步长 ${dt} 秒。每拍先算请求功率 Kp × 误差 + I，实际输出限于 0% 至 100%，随后 I 累加 Ki × 误差 × 步长，无停积保护。`,
    question:'第二拍的实际输出是百分之几？保留一位小数。',answer,unit:'%',
    hint:'在两拍之间画一条线。线左只更新一次积分，线右先算本拍请求功率，再限幅。',
    explain:`首拍结束时 I = ${init} + ${ki} × ${term(e0)} × ${dt} = ${integral}。第二拍请求 ${kp} × ${term(e1)} + ${term(integral)} = ${command}%，限幅后输出 ${answer.toFixed(1)}%。第二拍的积分增量要等下一拍才参与输出。`};
  },
  'pi/2'(i){
   const [init,...errors]=[[88,6,-2,-4],[8,-4,2,4],[112,4,-4,-10],[-10,-2,4,8],
    [96,-4,4,2],[4,4,-6,-2],[106,-2,-4,6],[-8,2,4,-6],
    [84,8,8,-2],[14,-6,-6,2],[98,2,-8,4],[6,-4,6,-2]][i];
   let integral=init;
   const steps=errors.map((e,k)=>{
    const c=integral+2*e,stop=(c>=100&&e>0)||(c<=0&&e<0);
    const reason=stop?'停积':c>=100||c<=0?'误差有助退出饱和':'允许积分';
    if(!stop)integral+=0.5*e;
    return `第 ${k+1} 拍请求 ${c}%，${reason}，I ${stop?'保持':'变为'} ${integral}`;
   });
   return {title:'跟踪启用保护后的积分值',
    scene:`刚开启条件积分，沿用原积分 I = ${init}。每秒用本拍误差 e 和旧 I 算限幅前的请求功率 c = 2 × e + I。若 c ≥ 100 且 e 为正，或 c ≤ 0 且 e 为负，本拍暂停积分。其他情况给 I 加上 0.5 × e。`,
    code:`三拍误差 / °C\n${errors.join('   ')}`,
    question:'处理完这三拍，积分状态 I 是多少？',answer:integral,unit:'个百分点',
    hint:'每拍先看未限幅的请求，再看误差方向。恰好到边界时也要判断，停积会保留原值。',
    explain:`${steps.join('。')}。保护只拦住会加重饱和的增量，不会把 I 清零。`};
  },

  'adc/0'(i){
   const [bits,mv]=[[8,825],[6,2970],[10,3300],[4,2475],[8,1980],[10,660],
    [6,1650],[4,3300],[12,825],[8,3300],[6,2310],[10,2970]][i];
   const levels=2**bits,quotient=mv*levels/3300,raw=Math.floor(quotient),answer=Math.min(levels-1,raw);
   const note=raw===levels?`恰好到量程上端，还须截到 ${answer}。`:
    Number.isInteger(quotient)?`输入正好是码 ${answer} 对应区间的左端点，归入这一格。`:
    `编号在范围内，返回 ${answer}。此处按格子取值，不能四舍五入。`;
   return {title:'核对称重通道的原始码',
    scene:`称重通道使用 ${bits} 位无符号 ADC。把 0 至 3300 mV 的量程等分为 2ᴺ 格（N 为位数），从 0 编号。将输入电压除以格宽，向下取整并限制到合法码范围。输入为 ${mv} mV。`,
    question:'本次采样应返回哪个十进制整数码？',answer,unit:'',
    hint:'先算格子数。用输入占整个量程的比例乘格子数，最后检查是否超过最大编号。',
    explain:`共 ${levels} 格，最大码 ${levels-1}。${mv} ÷ 3300 × ${levels} = ${quotient}，向下取整为 ${raw}。${note}`};
  },
  'adc/1'(i){
   const [dt,f]=[[25,31],[50,14],[10,77],[20,36],[40,21],[8,101],
    [25,23],[5,161],[20,47],[10,68],[40,17],[50,15]][i];
   const fs=1000/dt,answer=fs-f;
   return {title:'从振动日志反推混叠频率',
    scene:`振动台输入一条 ${f} Hz 的零相位正弦波，采样间隔恒定且无丢样。下方是开始时的采样时间戳。允许另一个等幅正弦波调整初相位，忽略噪声和量化。`,
    code:`时间 / ms\n${[0,1,2,3,4].map(n=>n*dt).join('   ')}`,
    question:'若另一条正弦波能逐点重现样本，且频率大于零、低于采样率的一半，它的频率是多少？',answer,unit:'Hz',
    hint:'先用相邻时间差求采样率。第 n 个采样点的相位减去 n 个整圈后，正弦值不变。',
    explain:`间隔 ${dt} ms，采样率为 1000 ÷ ${dt} = ${fs} Hz。输入频率减去一个采样率得到 ${f} − ${fs} = -${answer} Hz。把负号用反相表示，得到 ${answer} Hz。提高 ADC 位数也无法区分这两组样本。`};
  },
  'adc/2'(i){
   const [m,pct,dt]=[[8,75,25],[6,90,20],[10,90,25],[4,80,10],[12,75,20],[5,80,25],
    [16,90,10],[6,75,30],[10,80,30],[5,75,15],[12,90,25],[14,80,15]][i];
   const needed=m*pct/100,count=Math.ceil(needed),answer=(count-1)*dt;
   return {title:'验收称台滤波的响应时间',
    scene:`称台读数原为 1 V，移动平均窗口已满。0 ms 当拍读到 3 V，之后保持该值。每 ${dt} ms 采一次，每拍平均含当前样本的最近 ${m} 点。忽略噪声和量化。`,
    question:`平均值的增量首次达到或超过总变化量的 ${pct}% 时，距跳变过了多久？`,answer,unit:'ms',
    hint:'满窗中有 k 个新样本，平均值的增量就占总变化量的 k/M，M 是窗口长度。先数样本再数时间间隔。',
    explain:`门槛是 1 + (3 − 1) × ${pct}% = ${1+2*pct/100} V。需要至少 ${m} × ${pct}% = ${needed} 个新样本，向上取整为 ${count} 个。首个在 0 ms，故等待 (${count} − 1) × ${dt} = ${answer} ms。`};
  },

  'ik/0'(i){
   const direction=[55,-60,-160,165,130,-120,25,-15,-170,150,90,-45][i];
   const b=i%2?-90:90,delta=b>0?armOffset:-armOffset;
   const answer=+angle(direction-delta).toFixed(2);
   const raw=+(direction-delta).toFixed(2),offset=+delta.toFixed(2);
   return {title:'按指定肘姿反求肩角',
    scene:`两杆长 120、90 mm。目标到肩轴的距离 r 为 150 mm，方位 ${direction}°。方位和肩角从 x 正向逆时针量起，相对肘角 b 在 ±180° 内，取${b>0?'正':'负'}支。已知 atan2(90, 120) 约为 36.87°。`,
    code:'r² = 22500 + 21600 cos b\nu = 120 + 90 cos b\nv = 90 sin b\n偏转角 = atan2(v, u)',
    question:'肩角应为多少度？归入 (−180°, 180°]，四舍五入到两位小数。',answer,unit:'°',
    hint:'先把半径平方代入，按指定分支选肘角。目标方位等于肩角加偏转角。',
    explain:`150² = 22500，所以 cos b = 0，取 b = ${b}°。偏转角约 ${offset}°，肩角约 ${direction}° − ${term(offset)}° = ${raw}°。${raw!==answer?`为回到指定区间再${raw>0?'减':'加'} 360°，得 ${answer}°。`:'已在指定区间内。直接把目标方位当肩角会漏掉偏转。'}`};
  },
  'ik/1'(i){
   const tooNear=[[12,16],[5,12],[15,20],[0,29]];
   const blocked=[[24,32],[11,60],[18,24],[9,40],[30,40],[36,48],
    [14,48],[21,28],[27,36],[28,45],[15,36],[33,44]][i];
   const allowed=[[0,62],[39,52],[126,168],[60,80]];
   const tooFar=[[132,176],[129,172],[0,211],[135,180]];
   const points=[tooNear[i%4],blocked,allowed[i%4],tooFar[i%4],i%2?tooNear[(i+1)%4]:allowed[(i+1)%4]];
   const rows=rotate(points,[3,0,4,2,1,0,2,3,1,4,0,2][i]).map(([x,y],j)=>({
    id:letter(j),x:(i+j)%2?x:-x,y:(i+j)%3?y:-y,r:Math.sqrt(x*x+y*y)
   }));
   const inner=Math.sqrt(22500+21600*Math.cos(150*Math.PI/180));
   const hit=rows.find(p=>p.r>=30&&p.r<inner);
   return {title:'区分孔位无解与肘角越限',
    scene:'装配台给出五个孔位，肩轴在原点。两杆长 120、90 mm，纯几何可达半径为 30 至 210 mm，含端点。肩角允许整周，肘角限为 ±150° 后内圈半径约 61.594 mm。忽略角度取整。',
    code:table(['孔位','x/mm','y/mm'],rows.map(p=>[p.id,p.x,p.y])),
    question:'哪个孔位有几何解，却因肘角越限无法到达？',answer:hit.id,unit:'',format:'填一个孔位字母。',
    hint:'对每个孔位求到原点的距离。先排除两杆本身无法到达的位置，再检查新的内圈。',
    explain:`用 √(x² + y²) 求各孔位到肩轴的距离，${rows.map(p=>p.id+' 为 '+p.r).join('，')}，单位 mm。只有 ${hit.id} 的 ${hit.r} mm 不小于 30 又小于 61.594，属于肘角越限。小于 30 或大于 210 才是几何无解。`};
  },
  'ik/2'(i){
   // From the two solutions at (120, 90), rotate both shoulders and round to whole degrees.
   const [a,oldA,oldB]=[[174,-173,38],[24,86,-75],[-70,-56,37],[150,168,-54],
    [-126,152,89],[84,-166,-96],[162,-158,12],[-84,9,-56],
    [118,-156,-65],[-156,-126,34],[42,48,50],[96,170,-41]][i];
   const other=Math.round(angle(a+2*armOffset));
   const pos=[Math.abs(a-oldA),Math.abs(90-oldB)],neg=[Math.abs(other-oldA),Math.abs(-90-oldB)];
   const answer=Math.min(sum(pos),sum(neg));
   return {title:'比较两支解的关节行程',
    scene:`装配台上一帧为 (${oldA}°, ${oldB}°)，依次是肩角、肘角。下方两支整度解均通过末端误差检查。肩、肘硬限位分别为 ±180°、±150°，不得越过端点。本步只比较两关节转角绝对值之和，作为切换代价。`,
    code:`甲  (${a}°, 90°)\n乙  (${other}°, -90°)`,
    question:'从上一帧切换到下一帧的最小代价是多少度？',answer,unit:'°',
    hint:'分别算出肩、肘与上一帧相差几度，取绝对值再相加。硬限位两端不能直接穿越。',
    explain:`按肩、肘顺序，甲要转 ${pos.join('° + ')}° = ${sum(pos)}°，乙要转 ${neg.join('° + ')}° = ${sum(neg)}°。选${sum(pos)<sum(neg)?'甲':'乙'}，本步共 ${answer}°。${Math.max(pos[0],neg[0])>180?'肩角差即使超过 180°，也不能穿过硬限位抄近路。':'逐帧选最小行程不能保证整条轨迹最优。'}`};
  },

  'modbus/0'(i){
   const start=12+7*i,index=[4,0,9,5,2,10,7,3,11,1,8,6][i],length=index+2+i%4;
   const field=40001+start+index;
   return {title:'定位累计件数的第二个字',
    scene:`这份点表把保持寄存器 40001 标为零基偏移 0。快照从偏移 ${start} 起，按地址递增保存 ${length} 个连续字，数组下标从 0 开始。累计件数从寄存器 ${field} 起占两个字。`,
    question:'按地址顺序，累计件数的第二个字在快照数组中的下标是多少？',answer:index+1,unit:'',
    hint:'先用点表编号减去 40001 得到首字偏移，再扣除快照的起始偏移。第二个字紧跟在后。',
    explain:`首字偏移 ${field} − 40001 = ${start+index}，首字下标 ${start+index} − ${start} = ${index}。第二个字下标 ${index} + 1 = ${index+1}，在 0 至 ${length-1} 内。不要对已是零基的偏移再减 1。`};
  },
  'modbus/1'(i){
   const raw=[0xFFAD,0x010E,0xFFF5,0x00C8,0xFF90,0x0005,
    0xFEF2,0x00FD,0xFFFF,0x012C,0xFF38,0x00A4][i];
   const hi=raw>>8,lo=raw&255,signed=raw>=32768?raw-65536:raw;
   return {title:'核对冷却液的带符号读数',
    scene:'冷却液探头的温度占一个寄存器，类型 INT16，按 16 位二进制补码解释。十六进制字节按高字节在前排列。每格 0.1 °C，零点无偏置，所有位型都表示数值。',
    code:`原始字节   ${hex(hi)} ${hex(lo)}`,
    question:'看板应显示多少摄氏度？保留一位小数。',answer:signed/10,unit:'°C',
    hint:'先按无符号拼出 16 位值。若最高位为 1，扣掉 65536 后再按倍率换算。',
    explain:`高、低字节分别为 ${hi}、${lo}，合成 ${hi} × 256 + ${lo} = ${raw}。${signed<0?`最高位为 1，按补码得 ${raw} − 65536 = ${signed} 格。`:'最高位为 0，计数保持不变。'}再除以 10，得 ${(signed/10).toFixed(1)} °C。${signed<0?'若按无符号读取会把负温误报为高温。':'仅凭正温样本还无法验证程序会处理负数。'}`};
  },
  'modbus/2'(i){
   const [gap,after]=[[6,8],[1,0],[5,1],[14,6],[2,9],[7,2],
    [12,5],[3,10],[8,8],[4,3],[10,12],[9,1]][i];
   const lowFirst=i%2===0,high=i===11?0x7FFF:i===6?0xFF:32+i,before=65536-gap;
   const pair=(h,l)=>(lowFirst?[l,h]:[h,l]).map(v=>hex(v,4)).join('  ');
   return {title:'在低字进位时核对新增件数',
    scene:`设备用两个寄存器记录 UINT32 累计件数，每格一件，${lowFirst?'低字在前':'高字在前'}。每行是一份完整快照，按地址递增打印两个十六进制字。期间计数器未复位也未回绕。`,
    code:`前次  ${pair(high,before)}\n本次  ${pair(high+1,after)}`,
    question:'两次快照之间新增了多少件？',answer:gap+after,unit:'件',
    hint:'按点表找出高字。高字每加 1 相当于增加 65536 件，可以分别算高字和低字的变化。',
    explain:`第${lowFirst?'二':'一'}个字是高字，从 ${hex(high,4)} 到 ${hex(high+1,4)}，增加 1。低字从十进制 ${before} 变为 ${after}。合计变化 65536 + ${after} − ${before} = ${gap+after} 件。只相减低字会误以为计数下降。`};
  }
 };
 return Object.fromEntries(Object.entries(topics).map(([id,build])=>[id,i=>build(i%12)]));
})();
