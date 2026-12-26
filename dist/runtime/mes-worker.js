
'use strict';
importScripts('sql-wasm.js');
const SQLReady=initSqlJs({locateFile:f=>f});
self.onmessage=async({data})=>{
 try{
  const SQL=await SQLReady;
  const res=data.seeds.map(seed=>{
   const db=new SQL.Database();
   try{
    db.exec(seed);db.run('PRAGMA query_only=ON');
    const {query}=data;
    if(!/^\s*(?:select|with)\b/i.test(query))throw Error('只运行一条 SELECT 或 WITH 查询。');
    const iter=db.iterateStatements(query);
    const stmt=iter.next().value;
    if(!stmt)throw Error('请先写一条查询。');
    const columns=stmt.getColumnNames(),values=[];
    if(columns.length>10)throw Error('请将输出控制在 10 列以内。');
    while(stmt.step()){
     if(values.length>=100)throw Error('返回超过 100 行。请检查连接条件，或使用 LIMIT。');
     const row=stmt.get();
     if(row.some(x=>typeof x==='object'&&x!==null||String(x).length>500))throw Error('仅支持数值和短文本。');
     values.push(row);
    }
    if(!iter.next().done)throw Error('请每次只提交一条查询。');
    return {columns,values};
   }finally{db.close()}
  });
  postMessage({res});
 }catch(e){postMessage({error:String(e.message||e).slice(0,300)})}
};

