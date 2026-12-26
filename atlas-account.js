// Only a signed-in session on the primary site can ever enable network writes.
// No credentials or cloud snapshots are stored in the browser.
(() => {
 'use strict';
 const main='https://sleep-shard-atlas.brainy-coot-5188.chatgpt.site';
 const hosted=location.origin===main || (['localhost','127.0.0.1'].includes(location.hostname)&&new URLSearchParams(location.search).has('previewBox'));
 const $=name=>document.getElementById('account-'+name);
 const t=s=>window.AtlasLocale?.t(s)||s;
 const dialog=$('dialog'), trigger=$('open');
 function link(action){
   const returnTo='/?open=box&lang='+encodeURIComponent(window.AtlasLocale?.lang||'zh-Hans')+'#box';
   return (hosted?'':main)+'/'+action+'-with-chatgpt?return_to='+encodeURIComponent(returnTo);
 }
 // draw() already translates these nodes, including Japanese text that
 // shares characters with shorter Chinese glossary entries.
 for(const key of ['open','heading','status','time','notice','where','privacy','reload','details','alert']){
   $(key).dataset.noTranslate='';
 }
 let mode=hosted?'checking':'local', tag='', rev=0, at=0, store, current=null, baseline=[];
 let signedDevice=false, queued, sending=false, reading=false, warning='', localCount=0, generation=0;
 const errors={
   conflict:'另一台设备已更新盒子。可以保留双方的修改，也可以先导出备份，再读取云端版本。',
   offline:'连接中断，修改尚未同步。请保持页面打开并重试，或先导出备份。',
   read:'暂时无法读取云端盒子。请重试，或切换到本机盒子。',
   expired:'登录已变化。为保护隐私，已关闭原账号的盒子。未同步的修改不会转到其他账号，请刷新页面重新登录。',
   limit:'超出云端容量，请先导出备份，再减少伙伴数量。',
   invalid:'无法同步此版本的盒子。请先导出备份，刷新后核对。'
 };
 let selection=null;
 function clearSelection(){
   if(!selection)return;
   selection=null;
   $('picked').replaceChildren();$('picked').hidden=true;
 }
 const waiters=new Set();
 const loading=()=>mode==='checking'||mode==='cloud'&&(reading||current===null&&!warning);
 let lastState;
 function publishState(){
   const state=loading()?'reading':warning?'error':'ready';
   if(state!=='reading'){
     for(const resolve of waiters)resolve();
     waiters.clear();
   }
   if(lastState!==state){
     lastState=state;
     document.dispatchEvent(new Event('atlas:box-state'));
   }
 }
 function draw(){
   publishState();
   const checking=mode==='checking', signed=mode==='cloud', guest=mode==='local', busy=checking||reading||sending||signed&&!current&&!warning;
   trigger.dataset.state=warning?'warning':signed?'cloud':'local';
   const title=signed?'云端盒子':checking?'正在连接…':guest?'本机盒子':'连接失败';
   const state=errors[warning]||(sending?'正在同步…':reading||signed&&!current?'正在读取…':signed&&at?'已同步':signed?'新云端盒子':checking?'正在检查登录状态…':guest?'仅保存在此浏览器':'请重试');
   $('label').textContent=t(signed||signedDevice?'我的盒子':checking?'账号':'登录');
   trigger.setAttribute('aria-label',t('账号与盒子')+' · '+t(state));
   $('heading').textContent=t(title);
   $('status').textContent=t(state);
   $('notice').textContent=t(state);
   $('bar').dataset.state=trigger.dataset.state;
   $('where').textContent=t(title);
   $('time').textContent=signed&&at?new Date(at).toLocaleString(window.AtlasLocale?.lang||'zh-Hans',{dateStyle:'medium',timeStyle:'short'}):'';
   $('privacy').textContent=t(signed?'当前使用账号专属盒子。保存、改名和移除会同步到云端。截图和本机队伍不会上传。':
     signedDevice?'你已登录。当前仅在本机保存，切回云端后可手动合并。':hosted?'登录后可在不同设备查看自己的伙伴。本机盒子独立保留，只有确认合并后才会上传。':
     '登录会前往主站。本机数据仍留在这里，可先在我的盒子导出，再到主站导入。');
   $('login').href=link('signin');
   $('logout').href=link('signout');
   $('login').hidden=!guest||signedDevice;
   $('logout').hidden=!(signed||signedDevice)||!!queued||sending;
   $('go').hidden=checking;
   if(!signed||warning)clearSelection();
   if(selection){
     $('heading').textContent=t('挑选本机伙伴');
     $('privacy').textContent=t('换页或搜索会保留勾选。确认后才会合并到云端，本机盒子保持原样。');
     $('go').hidden=$('logout').hidden=true;
   }
   const allowMerge=signed&&!busy&&!warning&&localCount>0;
   $('merge').hidden=!allowMerge||!!selection;
   $('count').textContent=String(localCount);
   $('choose').hidden=!selection&&!allowMerge;
   $('choose').dataset.noTranslate='';
   $('choose').textContent=t(selection?'取消挑选':'挑选本机伙伴');
   $('choose').setAttribute('aria-expanded',String(!!selection));
   if(selection)selection.update(!allowMerge);
   $('retry').hidden=!warning||busy||warning==='conflict'||warning==='expired';
   $('resolve').hidden=!signed||busy||warning!=='conflict'||!queued;
   $('refresh').hidden=!!selection||!signed||busy||warning==='expired';
   $('device').hidden=!!selection||!(mode==='failed'||signed&&!queued&&!sending&&!reading);
   $('reload').hidden=warning!=='expired'&&!(guest&&hosted);
   $('reload').textContent=t(signedDevice?'切换到云端盒子':'刷新登录状态');
   $('backup').hidden=!!selection||!store||!signed||!current?.length;
   $('details').textContent=t(warning?'查看详情':guest&&!signedDevice?'登录同步':'管理');
   $('open').title=t(title)+' · '+t(state);
   $('alert').hidden=!warning;
   $('alert').textContent=t(warning==='conflict'?'同步冲突':warning==='expired'?'登录已变化':'未同步');
 }
 async function api(path,payload){
   const controller=new AbortController(),timer=setTimeout(()=>controller.abort(),12000);
   try{
     const headers={'X-Atlas-Client':'box-v1'};
     if(tag)headers['X-Atlas-Session']=tag;
     if(payload)headers['Content-Type']='application/json';
     const r=await fetch('/api/'+path,{credentials:'same-origin',cache:'no-store',redirect:'error',signal:controller.signal,
       headers,method:payload?'PUT':'GET',body:payload?JSON.stringify(payload):undefined});
     if(!r.ok)throw Object.assign(Error('box'),{status:r.status});
     return await r.json();
   }finally{clearTimeout(timer)}
 }
 function local(stillSigned=false){
   signedDevice=stillSigned;
   generation++;
   mode='local';tag='';rev=0;at=0;current=null;baseline=[];queued=null;warning='';reading=false;
   store?.device();draw();
 }
 function apply(data){
   if(!Number.isSafeInteger(data.revision)||!Array.isArray(data.items))throw Error('shape');
   const items=store.parse(data.items);
   current=baseline=items;rev=data.revision;at=data.updatedAt;warning='';
   store.replace(items);
 }
 function expired(){
   generation++;reading=false;signedDevice=false;tag='';warning='expired';
   // A different account must never see a previous user's list.
   queued=null;current=null;baseline=[];at=rev=0;mode='failed';store?.replace([]);draw();
 }
 async function load(force=false){
   if(mode!=='cloud'||!store||sending||reading||!tag||(!force&&queued))return;
   const version=generation;
   const original=current;
   reading=true;draw();
   try{
     const data=await api('box'+(!force&&rev?'?revision='+rev:''));
     if(version!==generation||current!==original||sending)return;
     if(!data.unchanged){apply(data);queued=null}
     warning='';
   }catch(e){
     if(version!==generation||current!==original)return;
     if(e.status===401)expired();
     else warning=queued?'offline':'read';
   }finally{if(version===generation){reading=false;draw()}}
 }
 async function check(){
   if(!hosted)return;
   mode='checking';signedDevice=false;warning='';draw();
   const version=++generation;
   try{
     const result=await api('session');
     if(version!==generation)return;
     if(result.signedIn===false){local();return}
     if(!result.signedIn||!result.tag)throw Error('session');
     tag=result.tag;mode='cloud';draw();
     if(dialog.open&&!store)window.AtlasBoot.run('tools',draw);
     else await load();
   }catch{if(version===generation){mode='failed';warning='read';draw()}}
 }
 async function flush(){
   if(!queued||sending||mode!=='cloud'||!tag||warning==='conflict')return;
   const version=generation;
   sending=true;warning='';draw();
   try{
     while(queued){
       const items=queued;
       const result=await api('box',{items,revision:rev,consent:rev===0});
       if(version!==generation)return;
       if(result.revision!==rev+1)throw Error('revision');
       baseline=items;rev=result.revision;at=result.updatedAt;
       if(queued===items)queued=null;
     }
   }catch(e){
     if(version!==generation)return;
     if(e.status===401)expired();
     else warning=({409:'conflict',413:'limit',400:'invalid'})[e.status]||'offline';
   }finally{sending=false;draw()}
 }
 async function resolve(){
   if(mode!=='cloud'||!queued||warning!=='conflict'||sending||reading)return;
   if(!confirm(t('保留云端的全部伙伴，并加上本页新增或改动的伙伴。同一只的不同版本将分开保留。本页未同步的移除操作不会执行。确认合并？')))return;
   const version=generation;
   let failed=false;
   reading=true;draw();
   try{
     const data=await api('box');
     if(version!==generation)return;
     if(!Number.isSafeInteger(data.revision)||data.revision<1)throw Error('revision');
     const remote=store.parse(data.items);
     const fingerprint=row=>JSON.stringify([row.id,row.name,row.config]);
     const prior=new Map(baseline.map(row=>[row.uid,fingerprint(row)]));
     const updates=queued.filter(row=>prior.get(row.uid)!==fingerprint(row));
     const merged=store.keepBoth(remote,updates);
     baseline=remote;rev=data.revision;at=data.updatedAt;
     warning='';current=merged;queued=merged.length>remote.length?merged:null;
     store.replace(merged);
     if(queued)await flush();
   }catch(e){
     if(version!==generation)return;
     if(e.status===401)expired();
     else failed=true;
   }finally{
     if(version===generation){
       reading=false;draw();
       if(failed)$('status').textContent=t('读取失败，两个版本均未改动。请重试。');
     }
   }
 }
 function open(){
   if(store&&mode==='cloud'){
     try{localCount=store.deviceItems().length}catch{localCount=0}
     draw();
   }
   if(!dialog.open)dialog.showModal();
   if(!store&&mode==='cloud')window.AtlasBoot.run('tools',draw);
 }
 function save(items,consented=false){
   if(mode!=='cloud'||!current||warning==='conflict'||warning==='read'||warning==='expired'){
     open();return false;
   }
   if(!rev&&!queued&&!consented&&!confirm(t('首次保存会把当前伙伴的昵称和配置上传到你的私人云端盒子，以后对云端盒子的更改将自动同步。确认启用？')))return false;
   current=items;queued=items;flush();return true;
 }
 window.AtlasAccount={
   get remote(){return mode!=='local'},
   get pending(){return !!queued||sending},
   // Call after the tools bundle attaches the local/cloud adapter. A failed
   // read also settles the wait, but isn't evidence of an empty collection.
   whenReady(){
     if(!store||!loading())return Promise.resolve();
     return new Promise(resolve=>waiters.add(resolve));
   },
   get reading(){return loading()},
   get available(){return mode==='local'||mode==='cloud'&&current!==null&&!warning&&!reading},
   attach(adapter){
     store=adapter;
     try{localCount=store.deviceItems().length}catch{localCount=0}
     if(mode==='cloud')load();
     draw();
   },save,open
 };
 trigger.onclick=$('details').onclick=open;
 $('close').onclick=()=>dialog.close();
 $('go').onclick=()=>dialog.close();
 $('device').onclick=()=>{if(!queued&&!sending){local(mode==='cloud');dialog.close()}};
 $('backup').onclick=()=>document.getElementById('lb-export').click();
 $('retry').onclick=()=>mode==='failed'?check():queued?flush():load(true);
 $('reload').onclick=()=>location.reload();
 $('resolve').onclick=resolve;
 $('refresh').onclick=()=>{
   if(queued&&!confirm(t('重新读取会放弃本页未同步的修改，建议先导出备份。继续吗？')))return;
   load(true);
 };
 function merge(chosen){
   if(!store||!current||reading||sending||warning||mode!=='cloud')return;
   if(!confirm(t(chosen?'只将勾选伙伴的昵称和配置合并到当前账号？本机原件不变，今后云端盒子的更改将自动同步。':'将本机盒子里的昵称和配置合并到当前账号？同一伙伴的不同版本都会保留。本机原件不变，今后云端盒子的更改将自动同步。')))return;
   try{
     const next=chosen?store.keepBoth(current,chosen):store.combine(current,store.deviceItems());
     if(next.length===current.length){
       $('status').textContent=t(chosen?'所选伙伴都已在云端。':'本机伙伴都已在云端。');return;
     }
     // Check before sending. A large local archive should stay on the
     // device until the user selects a subset within the cloud limits.
     if(next.length>2000||new TextEncoder().encode(JSON.stringify({items:next,revision:rev,consent:rev===0})).length>1500000){
       $('status').textContent=t('合并后超出云端容量，请减少选择数量。尚未上传。');return;
     }
     if(save(next,true)){store.replace(next);dialog.close()}
   }catch{$('status').textContent=t('无法读取本机盒子，请先核对本机备份。')}
 }
 $('merge').onclick=()=>merge();
 $('choose').onclick=()=>{
   if(selection){clearSelection();draw();return}
   if(!store||!current||reading||sending||warning||mode!=='cloud')return;
   try{
     const rows=store.deviceItems();
     localCount=rows.length;
     if(rows.length)selection=store.picker($('picked'),rows,merge);
     draw();dialog.scrollTop=0;
   }catch{$('status').textContent=t('无法读取本机盒子，请先核对本机备份。')}
 };
 dialog.addEventListener?.('close',()=>{if(!dialog.open&&selection){clearSelection();draw()}});
 addEventListener('storage',e=>{
   if(selection&&(e.key===null||e.key==='sleep-atlas.helpers.v1')){
     clearSelection();draw();
     $('status').textContent=t('本机盒子已更新，请重新挑选。');
   }
 });
 addEventListener('beforeunload',e=>{if(queued||sending){e.preventDefault();e.returnValue=true}});
 addEventListener('pageshow',e=>{if(e.persisted&&hosted&&!queued)location.reload()});
 addEventListener('online',()=>{
   if(mode!=='cloud')return;
   if(queued&&warning==='offline')flush();
   else if(!queued&&warning==='read')load(true);
 });
 document.addEventListener('visibilitychange',()=>{
   if(document.hidden||!hosted)return;
   if(mode==='local'){
     // A second tab may have signed in. Keep this tab on-device until the
     // user explicitly opens the account box. Never merge on focus.
     const version=generation;
     api('session').then(result=>{
       if(generation!==version||mode!=='local'||typeof result.signedIn!=='boolean')return;
       signedDevice=result.signedIn;draw();
     }).catch(()=>{});
     return;
   }
   if(mode!=='cloud')return;
   if(!warning&&!queued&&!sending&&store&&!reading){load();return}
   // Never refresh over an unresolved edit. Only re-check the owner.
   const version=generation;
   api('session').then(result=>{
     if(generation===version&&(!result.signedIn||result.tag!==tag))expired();
   }).catch(()=>{});
 });
 document.addEventListener('atlas:translated',draw);
 draw();if(hosted)check();
})();
