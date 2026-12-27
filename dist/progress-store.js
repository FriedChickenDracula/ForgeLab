'use strict';

// Keep the snapshot a mounted editor actually saw. Replacing its object behind
// the editor's back would let an old input handler overwrite a newer draft.
window.ForgeProgress=(()=>{
 const json=JSON.stringify;
 const equal=(a,b)=>a===b||json(a)===json(b);
 const union=(...lists)=>[...new Set(lists.flat())];
 const changedKeys=(a,b)=>union(Object.keys(a),Object.keys(b)).filter(k=>!equal(a[k],b[k]));
 const stamp=()=>Date.now().toString(36)+'-'+Math.random().toString(36).slice(2);
 const lists=['saved','pins','readingPins'];
 const rows=['warmups','docs','repairs','topicDraft','topicPass','labs','checks','notes','lessonNotes','review',
  'ide','drafts','orders','finished','portfolios','bench','positions','reviewSchedule'];
 const quiz=['attempts','missed','quizDrafts','wrongOptions','assisted'];
 function mergeList(base,mine,other){
  const removed=base.filter(x=>!mine.includes(x));
  return union(other.filter(x=>!removed.includes(x)),mine.filter(x=>!base.includes(x)));
 }
 // Quiz flags, attempt counts and the last submitted option form one record.
 // A document, a run and a simulator draft are also indivisible within a unit.
 // result contains the local choice on conflicts. Only an explicit resolution
 // can use that candidate, with the previous localStorage value retained.
 function questions(data){
  const out={};
  for(const field of quiz)for(const [key,value] of Object.entries(data[field]||{}))(out[key]??={})[field]=value;
  for(const [level,field] of ['done','advanced'].entries()){
   for(const key of Object.keys(data[field]||{}))(out[key+'/'+level]??={})[field]=true;
  }
  return out;
 }
 function merge(base,mine,other){
  const result={...other},conflicts=[];
  const mineQuestions=questions(mine),oldQuestions=questions(base),otherQuestions=questions(other);
  for(const key of changedKeys(oldQuestions,mineQuestions)){
   const row=mineQuestions[key];
   if(!equal(otherQuestions[key],oldQuestions[key])&&!equal(row,otherQuestions[key])){
    conflicts.push('quiz');
   }
   const passed=key.endsWith('/0')?'done':'advanced';
   for(const k of [...quiz,passed]){
    const id=k===passed?key.slice(0,-2):key;
    result[k]={...result[k]};
    if(row?.[k]===undefined)delete result[k][id];else result[k][id]=row[k];
   }
  }
  for(const key of changedKeys(base,mine)){
   if(quiz.includes(key)||['done','advanced'].includes(key))continue;
   const a=base[key],m=mine[key],b=other[key];
   if(equal(a,b)||equal(m,b)||key==='last'){result[key]=m;continue}
   if(key==='history'){
    result.history=union(m.slice(0,1),m.filter(x=>!a.includes(x)),b,m).slice(0,12);
   }else if(lists.includes(key)){
    result[key]=mergeList(a,m,b);
   }else if(rows.includes(key)&&a&&m&&b){
    result[key]={...b};
    for(const id of changedKeys(a,m)){
     if(key==='checks'){
      result[key][id]=mergeList(a[id]||[],m[id]||[],b[id]||[]).sort();
      continue;
     }
     if(!equal(a[id],b[id])&&!equal(m[id],b[id])&&key!=='positions')conflicts.push(key);
     if(m[id]===undefined)delete result[key][id];else result[key][id]=m[id];
    }
   }else{conflicts.push(key);result[key]=m}
  }
  // An edit in the other tab must also invalidate a custom test that
  // finished here against the previous code. Keep the user's test inputs.
  for(const [id,bench] of Object.entries(result.bench||{})){
   if(!bench.runs?.length)continue;
   const sameSource=[mine,other].some(side=>result.ide[id]?.code===side.ide[id]?.code&&equal(bench,side.bench[id]));
   if(!sameSource)result.bench={...result.bench,[id]:{...bench,runs:[]}};
  }
  return {result,conflicts};
 }
 function create(storage,key,clean,empty){
  const undo=key+'.undo',writer=stamp();
  let known=null,base='',remoteChanges=false,epoch='',head='',lock='',conflict='',lastWrite;
  function read(raw){
   if(raw===null)return {data:empty(),epoch:'',id:''};
   const parsed=JSON.parse(raw);
   if(!parsed||typeof parsed!=='object'||Array.isArray(parsed))throw Error('invalid state');
   const sync=parsed._sync;
   return {data:clean(parsed),epoch:typeof sync?.epoch==='string'?sync.epoch:'',id:typeof sync?.id==='string'?sync.id:''};
  }
  function accept(raw,next){
   known=raw;head=next.id;epoch=next.epoch;base=json(next.data);remoteChanges=false;lock='';conflict='';lastWrite=null;
   return next.data;
  }
  function load(){
   let raw;
   try{raw=storage.getItem(key)}catch{lock='storage';return empty()}
   try{return accept(raw,read(raw))}catch{lock='broken';return empty()}
  }
  function token(){return {current:storage.getItem(key),previous:storage.getItem(undo)}}
  function dirty(data){return base?json(data)!==base:!equal(data,empty())}
  function fail(code,field=''){lock=code;conflict=field;return false}
  function status(){return {code:lock||(remoteChanges?'newer':''),field:conflict}}
  function encode(next,era,parent,serialized){
   const sync={id:stamp(),epoch:era,parent,writer};
   // Reuse the exact JSON snapshot already taken for dirty checking. Keep the
   // synchronization stamp outside the logical state and all downloaded files.
   const body=serialized||json(next);
   const raw=body.slice(0,-1)+(body.length>2?',':'')+'"_sync":'+json(sync)+'}';
   return {raw,id:sync.id};
  }
  function observe(event){
   if(event.key!==null&&event.key!==key)return;
   try{
    // Detect a writer racing the last comparison + setItem across processes.
    // Never silently accept a concurrent sibling revision as our descendant.
    const current=storage.getItem(key);
    if(event.newValue&&current!==known&&!lock){
     const after=JSON.parse(event.newValue)?._sync;
     if(lastWrite?.base&&after?.epoch===epoch&&after.parent===lastWrite.parent&&after.id!==head){
      // The two tabs may each have seen an empty key before their first
      // write. Replay our delta against the winner, including that case.
      const mine=JSON.parse(base);
      base=lastWrite.base;lastWrite=null;
      return save(mine);
     }
     const before=event.oldValue&&JSON.parse(event.oldValue)?._sync;
     if(before?.writer===writer&&after?.epoch===epoch&&after?.parent!==before.id)return fail('conflict');
    }
    remoteChanges=remoteChanges||current!==known;
   }catch{fail('storage')}
  }
  function save(data){
   if(lock&&lock!=='storage')return false;
   const local=json(data);
   try{
    const raw=storage.getItem(key);
    let next=data,parent=head;
    if(raw!==known||remoteChanges){
     let latest;
     try{latest=read(raw)}catch{return fail('broken')}
     if(latest.epoch!==epoch||(raw===null&&known!==null))return fail('replaced');
     if(!base)return fail('storage');
     const merged=merge(JSON.parse(base),data,latest.data);
     if(merged.conflicts.length)return fail('conflict',merged.conflicts[0]);
     next=clean(merged.result);parent=latest.id;
    }
    if(local===base){remoteChanges=remoteChanges||raw!==known;lock='';return true}
    const write=encode(next,epoch,parent,next===data?local:null);
    if(storage.getItem(key)!==raw)return fail('conflict');
    storage.setItem(key,write.raw);
    if(storage.getItem(key)!==write.raw)return fail('conflict');
    lastWrite={parent,base};
    known=write.raw;head=write.id;base=local;remoteChanges=next!==data&&!equal(next,data);
    lock='';conflict='';return true;
   }catch{return fail('storage')}
  }
  // Only replace objects between views, or on explicit user confirmation.
  function refresh(data,force=false){
   if(!force&&(lock||dirty(data)))return data;
   let raw;
   try{raw=storage.getItem(key)}catch{fail('storage');return data}
   if(!force&&known===raw&&!remoteChanges)return data;
   try{return accept(raw,read(raw))}catch{fail('broken');return data}
  }
  function snapshot(data){
   if(lock||dirty(data))return data;
   try{return read(storage.getItem(key)).data}catch{return data}
  }
  function hasUndo(){
   try{
    const raw=storage.getItem(undo);
    if(!raw)return false;
    const saved=JSON.parse(raw);
    return !saved._damaged&&(!saved._restoreFor||saved._restoreFor===epoch);
   }catch{return false}
  }
  function damaged(){
   try{
    const saved=JSON.parse(storage.getItem(undo));
    return saved?._restoreFor===epoch&&typeof saved._damaged==='string'?saved._damaged:'';
   }catch{return ''}
  }
  function previous(point){
   if(!point.previous)return null;
   const saved=JSON.parse(point.previous);
   if(saved._restoreFor&&saved._restoreFor!==epoch)return null;
   return clean(saved,true);
  }
  // The confirmation covers a particular destination AND its undo checkpoint.
  // A failed main write must not destroy an earlier, still usable checkpoint.
  function replace(data,incoming,point,undoing=false,resolving=false){
   let saved;
   const fresh=()=>storage.getItem(key)===point.current;
   try{
    if(!point||!fresh()||storage.getItem(undo)!==point.previous)return false;
    const broken=lock==='broken'&&!undoing;
    if(!broken&&!resolving&&(lock||dirty(data)))return false;
    let current;
    try{current=read(point.current)}catch{if(!broken)return false}
    if(broken&&current)return false;
    const nextEpoch=stamp();
    const next=encode(incoming,nextEpoch,current?.id||'');
    if(!undoing){
     saved=broken?json({_damaged:point.current,_restoreFor:nextEpoch}):json({...current.data,_restoreFor:nextEpoch});
     storage.setItem(undo,saved);
    }
    if(!fresh()||storage.getItem(undo)!==(undoing?point.previous:saved))throw Error('stale');
    storage.setItem(key,next.raw);
    if(storage.getItem(key)!==next.raw)return fail('conflict');
    accept(next.raw,{data:incoming,epoch:nextEpoch,id:next.id});
    if(undoing)try{if(storage.getItem(undo)===point.previous)storage.removeItem(undo)}catch{}
    return true;
   }catch{
    try{
     if(saved&&storage.getItem(undo)===saved){
      if(point.previous===null)storage.removeItem(undo);else storage.setItem(undo,point.previous);
     }
    }catch{}
    return false;
   }
  }
  function resolve(data,point){
   if(lock!=='conflict'||!conflict||!point||!base)return null;
   try{
    const latest=read(point.current);
    if(latest.epoch!==epoch||(point.current===null&&known!==null))return null;
    const merged=clean(merge(JSON.parse(base),data,latest.data).result);
    return replace(data,merged,point,false,true)?merged:null;
   }catch{return null}
  }
  return {load,save,dirty,observe,status,refresh,snapshot,token,replace,previous,hasUndo,damaged,resolve};
 }
 return {create,merge};
})();

function setupProgressStore(key){
 const storage={getItem:k=>localStorage.getItem(k),setItem:(k,v)=>localStorage.setItem(k,v),removeItem:k=>localStorage.removeItem(k)};
 const store=window.ForgeProgress.create(storage,key,sanitizeState,emptyProgress);
 state=store.load();
 const fields={reviewSchedule:'换题复测',notes:'项目笔记',lessonNotes:'课程笔记',quiz:'练习题',session:'练习题单',ide:'项目代码',repairs:'纠错代码',docs:'工程文档',portfolios:'作品',topicDraft:'专题实验',drafts:'实验',bench:'自测'};
 let notice,lastMessage;
 function show(){
  const {code,field}=store.status();
  memoryOnly=!!code&&code!=='newer';
  const message={
   storage:'无法写入本机。请在关闭前导出本页备份，检查存储权限或剩余空间。',
   broken:'本机记录无法读取，已暂停写入。请先下载原始记录和本页备份。',
   conflict:'两个标签页同时修改了'+(fields[field]||'同一份记录')+'。本机已保留另一版，请先导出本页改动。',
   replaced:'另一页已恢复或清除了记录。为保留两份进度，本页暂停写入。请先导出本页改动。',
   newer:'其他标签页有新进度。切换页面时会同步，当前编辑内容保留。'
  }[code];
  if(lastMessage===message)return;
  lastMessage=message;
  document.querySelectorAll?.('[data-note-status]').forEach(el=>{
   el.textContent=memoryOnly?'仅本页，关闭前请备份':'自动保存到本机';
  });
  if(memoryOnly)window.addEventListener('beforeunload',confirmLeave);
  else window.removeEventListener('beforeunload',confirmLeave);
  notice?.remove();
  if(!message)return;
  notice=document.createElement('aside');
  notice.className='progress-notice'+(memoryOnly?' blocked':'');
  notice.setAttribute('role',memoryOnly?'alert':'status');
  const text=document.createElement('span');text.textContent=message;notice.append(text);
  function button(title,fn){
   const b=document.createElement('button');b.type='button';b.className='link';b.textContent=title;b.onclick=fn;notice.append(b);
  }
  if(code==='broken')button('下载原始记录',()=>download('ForgeLab_原始记录.txt',storage.getItem(key)||''));
  if(memoryOnly)button('导出本页备份',()=>outputBackup());
  const reload=()=>{state=store.refresh(state,true);show();if(!memoryOnly)render()};
  if(code!=='broken')button(code==='conflict'&&field?'处理冲突':memoryOnly?'载入本机进度':'立即同步',()=>{
   if(!memoryOnly&&!store.dirty(state))return reload();
   let point;
   if(code==='conflict'&&field)try{point=store.token()}catch{}
   const choices=point?'<p>合并会保留两页修改的不同项目。对改动了两次的同一项，保留本页这一版。合并前的本机记录会保留为新的撤销副本。</p>':'';
   const keep=point?'<button id="syncMine" class="btn primary">合并并保留本页版本</button>':'';
   dialog(point?'处理两页的改动':'载入本机进度？',choices+'<p>直接载入会放弃本页尚未同步的改动。可先导出本页备份。</p><div class="actions">'+action('backup','导出本页备份')+action('close','取消')+keep+'<button id="syncLatest" class="btn secondary">放弃本页改动并载入</button></div><p role="status" id="syncStatus"></p>');
   if(point)$('#syncMine').onclick=()=>{
    const merged=store.resolve(state,point);
    if(!merged){$('#syncStatus').textContent='暂时不能合并。请检查本机空间，关闭对话框后重试。';return}
    state=merged;modal.close();show();render();toast('已合并，可在「我的学习」撤销');
   };
   $('#syncLatest').onclick=()=>{modal.close();reload()};
  });
  $('#header').after(notice);
 }
 show();
 window.addEventListener('storage',event=>{store.observe(event);show()});
 window.addEventListener('hashchange',()=>{
  // Some editors create a starter draft after the visit was recorded.
  if(!memoryOnly&&store.dirty(state))store.save(state);
  state=store.refresh(state);show();
 });
 function confirmLeave(event){
  if(memoryOnly&&(store.dirty(state)||store.status().code==='conflict')){event.preventDefault();event.returnValue=''}
 }
 return {
  ...store,show,
  persist(){const ok=store.save(state);show();return ok},
  sync(){state=store.refresh(state);show()}
 };
}
