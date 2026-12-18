// Only user-created records are portable. Preferences and visit settings stay in this browser.
(() => {
 'use strict';
 const el=id=>document.getElementById('lib-'+id);
 const dialog=el('dialog');
 const keys={helpers:'sleep-atlas.helpers.v1',teams:'atlas-squads-v1',styles:'sleep-atlas.styles.collected.v1',favorites:'sleep-atlas.encounter.favorites'};
 const names={helpers:'盒中伙伴',teams:'队伍',styles:'已收集睡姿',favorites:'相遇收藏'};
 const kinds=Object.keys(keys);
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
   const a=build('a');a.href=url;a.download=title+'-'+new Date().toISOString().slice(0,10)+'.json';
   document.body.append(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(url),30000);
 }
 let plan=null;
 function describe(items,mode){
   const list=el('counts');
   list.replaceChildren();
   for(const k of kinds){
     const line=build('li'), n=items[k];
     line.append(build('span',names[k]),build('strong',n==null?'暂不可读':(mode==='add'?'＋':'')+fmt(n)));
     list.append(line);
   }
 }
 function reset(){
   plan=null;el('file').value='';
   el('confirm').hidden=true;el('save').hidden=false;el('cancel').hidden=true;
   el('heading').textContent='本机已保存';
   const nums={};
   for(const k of kinds){try{nums[k]=read(k).rows.length}catch{nums[k]=null}}
   describe(nums);
   el('save').disabled=!Object.values(nums).some(Boolean);
   note(Object.values(nums).includes(null)?'暂不可读的分类不会导出或被更改。请检查存档或浏览器存储权限。':'仅在本机处理。备份含伙伴昵称和队名，请自行保管。',Object.values(nums).includes(null));
 }
 function open(){
   reset();
   dialog.showModal();
   dialog.scrollTop=0;
 }
 document.querySelectorAll('[data-open-library]').forEach(b=>b.addEventListener('click',open));
 el('close').onclick=()=>dialog.close();
 el('cancel').onclick=reset;
 dialog.addEventListener('close',()=>{plan=null;el('file').value=''});
 el('save').onclick=()=>{
   const data={},skipped=[];
   for(const k of kinds){
     try{
       const {rows}=read(k);
       if(rows.length)data[k]=rows;
     }catch{skipped.push(names[k])}
   }
   if(!Object.keys(data).length)return note('暂无可导出的记录。',true);
   download(JSON.stringify({app:'sleep-atlas',version:1,created:new Date().toISOString(),data},null,2),'眠岛手记-收藏与队伍');
   note(skipped.length?'已请求下载。未包含 '+skipped.join('、'):'已请求下载，请核对文件后再更换设备。',skipped.length>0);
 };
 // A helper edited independently on both devices gets a separate stable id.
 function alternate(uid,signature){
   let h=2166136261;
   for(let i=0;i<signature.length;i++)h=Math.imul(h^signature.charCodeAt(i),16777619);
   return uid.slice(0,52)+'-'+(h>>>0).toString(36);
 }
 function prepare(archive){
   check(archive?.app==='sleep-atlas'&&archive.version===1&&isRecord(archive.data));
   const entries=Object.keys(archive.data);
   check(entries.length&&entries.every(k=>kinds.includes(k)));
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
           const uid=alternate(record.uid,identity(record));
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
   return {changes,nums};
 }
 el('pick').onclick=()=>el('file').click();
 let version=0;
 dialog.addEventListener('close',()=>{version++});
 el('file').onchange=async()=>{
   const file=el('file').files[0];
   if(!file)return;
   const id=++version;
   reset();
   try{
     check(file.size>0&&file.size<=12*1024*1024);
     const value=await file.text();
     if(id!==version||!dialog.open)return;
     const archive=JSON.parse(value,(k,v)=>{
       check(!['__proto__','constructor','prototype'].includes(k));
       return v;
     });
     const preview=prepare(archive);
     if(!preview.changes.length)return note('记录已在本机，无需重复导入。');
     plan=preview.changes;
     el('heading').textContent='将要新增';
     describe(preview.nums,'add');
     el('save').hidden=true;el('confirm').hidden=false;el('cancel').hidden=false;
     note('只新增记录，保留本机数据。确认后将重新载入页面，请先保存正在编辑的内容。');
   }catch{
     if(id===version)note('未导入。请检查本机存档，选择从这里导出的 JSON 备份（不超过 12 MB）。单独的盒子文件请在「我的盒子」中导入。',true);
   }
 };
 el('confirm').onclick=()=>{
   if(!plan)return;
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
