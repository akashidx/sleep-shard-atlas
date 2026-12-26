// Only user-created records are portable. Preferences and visit settings stay in this browser.
(() => {
 'use strict';
 const el=id=>document.getElementById('lib-'+id);
 const dialog=el('dialog');
 const keys={helpers:'sleep-atlas.helpers.v1',teams:'atlas-squads-v1',styles:'sleep-atlas.styles.collected.v1',favorites:'sleep-atlas.encounter.favorites'};
 const names={helpers:'盒中伙伴',teams:'队伍',styles:'已收集睡姿',favorites:'相遇收藏'};
 const kinds=Object.keys(keys);
 const logs=window.AtlasLocalArchive,extraKinds=Object.keys(logs.keys);
 Object.assign(names,logs.labels);
 const extra=el('extra'),choice=el('extra-choice');
 const readLog=k=>{
   const raw=localStorage.getItem(logs.keys[k]);
   if(raw===null)return {raw,n:0};
   return {raw,...logs.inspect(k,JSON.parse(raw))};
 };
 const activeLogs=()=>extraKinds.filter(k=>localStorage.getItem(logs.keys[k])!==null);
 const fmt=n=>n.toLocaleString('zh-CN');
 const build=(tag,value)=>{const e=document.createElement(tag);if(value!=null)e.textContent=value;return e};
 const check=(test)=>{if(!test)throw TypeError('格式无效')};
 const isRecord=x=>x&&typeof x==='object'&&!Array.isArray(x);
 const validUid=s=>typeof s==='string'&&/^[a-z0-9-]{6,64}$/i.test(s);
 const isConfig=r=>isRecord(r)&&typeof r.name==='string'&&isRecord(r.config)&&Number.isInteger(r.config.level);
 function normalized(k,v){
   check(Array.isArray(v));
   if(k==='helpers'){
     check(v.every(r=>isConfig(r)&&validUid(r.uid)));
     return window.AtlasReadHelpers(v);
   }
   if(k==='teams'){
     return v.map(t=>{
       check(isRecord(t)&&typeof t.name==='string'&&Array.isArray(t.members)&&t.members.length<=10&&t.members.every(isConfig));
       check(Array.isArray(t.sessions)&&t.sessions.length>=1&&t.sessions.length<=6&&t.sessions.every(s=>Array.isArray(s.idx)&&s.idx.every(i=>Number.isInteger(i)&&t.members[i])));
       return TeamUI.squad(t);
     });
   }
   const valid=k==='styles'?new Set(AtlasStyles.styles.map(([id,pose,grade])=>id+':'+grade+':'+pose)):new Set(ENCOUNTER_CATALOG.map(p=>String(p.id)));
   check(v.every(s=>valid.has(s)));
   return Array.from(new Set(v));
 }
 function read(k){
   const raw=localStorage.getItem(keys[k]);
   const data=raw===null?null:JSON.parse(raw);
   const list=raw===null?[]:k==='teams'?data.teams:data;
   const rows=normalized(k,list);
   return {raw,rows,index:k==='teams'&&rows[data?.index]?data.index:0};
 }
 function note(text,err=false){
   el('note').textContent=text;el('note').classList.toggle('lib-warn',err);
 }
 function download(value,title){
   const url=URL.createObjectURL(new Blob([value],{type:'application/json'}));
   const a=build('a');a.href=url;a.download=(window.AtlasLocale?.filename?.(title)||title)+'-'+new Date().toISOString().slice(0,10)+'.json';
   document.body.append(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(url),30000);
 }
 let plan=null;
 function describe(items,mode){
   const list=el('counts');
   list.replaceChildren();
   for(const k of [...kinds,...extraKinds.filter(k=>Object.hasOwn(items,k))]){
     const line=build('li'), n=items[k];
     line.append(build('span',names[k]),build('strong',n==null?'暂不可读':(mode==='add'?'＋':'')+fmt(n)));
     list.append(line);
   }
 }
 function ready(value){
   extra.disabled=el('pick').disabled=!value;
   if(!value)el('save').disabled=true;
 }
 function reset(){
   ready(true);
   choice.hidden=false;
   plan=null;el('file').value='';el('confirm').disabled=false;
   el('confirm').hidden=true;el('save').hidden=false;el('cancel').hidden=true;
   el('heading').textContent='本机已保存';
   const nums={};
   for(const k of kinds){try{nums[k]=read(k).rows.length}catch{nums[k]=null}}
   if(extra.checked)for(const k of extraKinds){try{nums[k]=readLog(k).n}catch{nums[k]=null}}
   describe(nums);
   el('save').disabled=!Object.values(nums).some(Boolean);
   note(Object.values(nums).includes(null)?'暂不可读的分类不会导出或被更改。请检查存档或浏览器存储权限。':'仅在本机处理。备份含伙伴昵称和队名，请自行保管。',Object.values(nums).includes(null));
 }
 extra.onchange=async()=>{
   if(!extra.checked)return reset();
   const current=++version;
   ready(false);
   try{
     await logs.load(activeLogs());
     if(dialog.open&&current===version)reset();
   }catch{
     if(!dialog.open||current!==version)return;
     extra.checked=false;reset();
     note('本机记录暂时无法读取，请检查网络和存储权限后重试。',true);
   }
 };
 function open(){
   extra.checked=false;reset();
   dialog.showModal();
   dialog.scrollTop=0;
 }
 document.querySelectorAll('[data-open-library]').forEach(b=>b.addEventListener('click',open));
 el('close').onclick=()=>dialog.close();
 el('cancel').onclick=()=>{extra.checked=false;reset()};
 dialog.addEventListener('close',()=>{plan=null;el('file').value=''});
 el('save').onclick=()=>{
   const data={},skipped=[];
   for(const k of kinds){
     try{
       const {rows}=read(k);
       if(rows.length)data[k]=rows;
     }catch{skipped.push(names[k])}
   }
   if(extra.checked)for(const k of extraKinds){
     try{
       const info=readLog(k);
       if(info.n)data[k]=info.value;
     }catch{skipped.push(names[k])}
   }
   if(!Object.keys(data).length)return note('暂无可导出的记录。',true);
   const payload=JSON.stringify({app:'sleep-atlas',version:extra.checked?2:1,created:new Date().toISOString(),data},null,2);
   if(new Blob([payload]).size>12*1024*1024)return note('备份超过 12 MB，请取消附加记录后重试。',true);
   download(payload,'眠岛手记-收藏与队伍');
   note(skipped.length?'已请求下载。未包含 '+skipped.join('、'):'已请求下载，请核对文件后再更换设备。',skipped.length>0);
 };
 function prepare(archive){
   check(archive?.app==='sleep-atlas'&&[1,2].includes(archive.version)&&isRecord(archive.data));
   const entries=Object.keys(archive.data);
   check(entries.length&&entries.every(k=>kinds.includes(k)||(archive.version===2&&extraKinds.includes(k))));
   const changes=[],nums={},mapping=new Map();
   for(const k of kinds){
     nums[k]=0;
     if(!Object.hasOwn(archive.data,k))continue;
     const incoming=normalized(k,archive.data[k]);
     if(!incoming.length)continue;
     const {raw,rows,index}=read(k),size=rows.length;
     if(k==='helpers'){
       const byId=new Map(rows.map(h=>[h.uid,h]));
       const identity=h=>JSON.stringify([h.id,h.name,h.config]);
       for(const record of incoming){
         const before=byId.get(record.uid);
         if(before){
           if(identity(before)===identity(record))continue;
           const uid=window.AtlasAlternateHelperId(record.uid,identity(record));
           mapping.set(record.uid,uid);record.uid=uid;
           if(byId.has(uid)){check(identity(byId.get(uid))===identity(record));continue}
         }
         rows.push(record);byId.set(record.uid,record);
       }
     }else if(k==='teams'){
       const present=new Set(rows.map(t=>JSON.stringify(t)));
       for(const t of incoming){
         for(const m of t.members)if(mapping.has(m.uid))m.uid=mapping.get(m.uid);
         const identity=JSON.stringify(t);
         if(present.has(identity))continue;
         present.add(identity);rows.push(t);
       }
     }else{
       const present=new Set(rows);
       for(const s of incoming)if(!present.has(s))rows.push(s);
     }
     const n=nums[k]=rows.length-size;
     if(n)changes.push({key:keys[k],before:raw,after:JSON.stringify(k==='teams'?{teams:rows,index}:rows)});
   }
   let retained=false;
   for(const k of extraKinds){
     if(!Object.hasOwn(archive.data,k))continue;
     const incoming=logs.inspect(k,archive.data[k]);
     const local=readLog(k),merged=logs.combine(k,local,incoming);
     nums[k]=merged.n;
     if(merged.n<incoming.n)retained=true;
     if(merged.n)changes.push({key:logs.keys[k],before:local.raw,after:JSON.stringify(merged.value)});
   }
   return {changes,nums,retained};
 }
 el('pick').onclick=()=>el('file').click();
 let version=0;
 dialog.addEventListener('close',()=>{version++});
 el('file').onchange=async()=>{
   const file=el('file').files[0];
   if(!file)return;
   const id=++version;
   extra.checked=false;reset();
   const restoreDisabled=el('save').disabled;
   ready(false);
   try{
     check(file.size>0&&file.size<=12*1024*1024);
     const value=await file.text();
     if(id!==version||!dialog.open)return;
     const archive=JSON.parse(value,(k,v)=>{
       check(!['__proto__','constructor','prototype'].includes(k));
       return v;
     });
     if(archive?.app==='sleep-atlas'&&archive.version===2&&isRecord(archive.data)){
       await logs.load(extraKinds.filter(k=>Object.hasOwn(archive.data,k)));
       if(id!==version||!dialog.open)return;
     }
     const preview=prepare(archive);
     if(!preview.changes.length&&preview.retained)return note('没有可新增的记录。相同餐次、等级、物种手账和已有计划或账本均保留本机版本。');
     if(!preview.changes.length)return note('记录已在本机，无需重复导入。');
     plan=preview.changes;
     choice.hidden=true;
     el('heading').textContent='将要新增';
     describe(preview.nums,'add');
     el('save').hidden=true;el('confirm').hidden=false;el('cancel').hidden=false;
     note(preview.retained?'同餐次、已存食谱等级、已有物种手账和已有的厨房、预算或账本均保留本机版本。确认后页面将刷新。':'只新增记录，保留本机数据。确认后将重新载入页面，请先保存正在编辑的内容。');
   }catch{
     if(id===version)note('未导入。请检查本机存档，选择从这里导出的 JSON 备份（不超过 12 MB）。单独的盒子文件请在「我的盒子」中导入。',true);
   }finally{
     if(dialog.open&&id===version){
       ready(true);
       if(!plan)el('save').disabled=restoreDisabled;
     }
   }
 };
 el('confirm').onclick=()=>{
   if(!plan)return;
   if(window.AtlasAccount?.pending){
     note('云端盒子仍有未同步的修改，请先解决同步问题，再导入本机备份。',true);
     return;
   }
   const done=[];
   try{
     for(const c of plan)if(localStorage.getItem(c.key)!==c.before){
       reset();note('预览后本机记录有变化，请重新选择文件核对。',true);return;
     }
     for(const c of plan){localStorage.setItem(c.key,c.after);done.push(c)}
   }catch{
     let reverted=true;
     for(const c of done.reverse()){
       try{
         if(localStorage.getItem(c.key)!==c.after){reverted=false;continue}
         if(c.before==null)localStorage.removeItem(c.key);else localStorage.setItem(c.key,c.before);
       }catch{reverted=false}
     }
     reset();note(reverted?'写入失败，未更改记录。请检查存储权限与剩余空间。':'部分写入失败，请刷新后核对各分类。',true);
     return;
   }
   plan=null;el('confirm').disabled=true;
   note('导入完成，正在重新载入。');location.reload();
 };
})();
