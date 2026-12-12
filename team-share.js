(() => {
'use strict';
const A=window.TeamUI;
const {team,tm,btn,opt,esc,f,img,dex,E,modal,close}=A;
const el=k=>document.getElementById('ts-'+k);
const own=v=>v!==null&&typeof v==='object'&&!Array.isArray(v);
const ok=test=>{if(!test)throw Error('格式或数据有误')};
const words=(v,n)=>{ok(typeof v==='string'&&v.length<=n);return v.replace(/[\u0000-\u001f\u007f\u202a-\u202e\u2066-\u2069]/g,' ').trim()};
const localMember=m=>({id:m.id,name:m.name,config:m.config});
const localTeam=t=>({name:t.name,members:t.members.map(localMember),env:t.env,cook:t.cook,sessions:t.sessions,cooked:t.cooked});
const same=(a,b)=>JSON.stringify(a)===JSON.stringify(b);
const diff=(a,b)=>Object.fromEntries(Object.entries(a).filter(([k,v])=>!same(v,b[k])));
// Keep URLs short without any remote shortener. The backup format retains every field.
function pack(m) {
 const p=dex.get(m.id);
 return {id:m.id,name:m.name===p.name?undefined:m.name,config:diff(m.config,E.defaultConfig(p))};
}
function encode(t,m) {
 const data=m?{v:1,member:pack(m)}:{v:1,team:{...localTeam(t),members:t.members.map(pack),env:diff(t.env,A.env()),cook:diff(t.cook,A.M.normalize())}};
 const bytes=new TextEncoder().encode(JSON.stringify(data));
 let s='';for(const b of bytes)s+=String.fromCharCode(b);
 return 'AS1.'+btoa(s).replace(/\+/g,'-').replace(/\//g,'_').replace(/=+$/,'');
}
function urlOf(code) {
 const u=new URL(location.href);
 u.search='';u.searchParams.set('squad',code);u.hash='team';return u.href;
}
function json(s){
 return JSON.parse(s,(k,v)=>{
   ok(!['__proto__','prototype','constructor'].includes(k));
   ok(typeof v!=='number'||Number.isFinite(v));
   return v;
 });
}
function read(s) {
 s=s.trim();ok(s.length>0&&s.length<=8*1024*1024);
 if(s.startsWith('{'))return json(s);
 if(/^(https?:|file:|\?)/i.test(s))s=new URL(s,location.href).searchParams.get('squad')||'';
 s=s.replace(/\s/g,'');
 ok(/^AS1\.[\w-]+$/.test(s)&&s.length<=65536);
 const raw=atob(s.slice(4).replace(/-/g,'+').replace(/_/g,'/'));
 return json(new TextDecoder('utf-8',{fatal:true}).decode(Uint8Array.from(raw,c=>c.charCodeAt(0))));
}
// Reject invalid shapes before normalization; accept only explicitly known player settings.
function optionsFor(value,defaults){
 ok(own(value));
 for(const [k,x] of Object.entries(value)){
   ok(Object.hasOwn(defaults,k));
   const baseline=defaults[k];
   if(Array.isArray(baseline)){
     const n=['favTypes','exFood','exBerry'].includes(k)?3:baseline.length;
     ok(Array.isArray(x)&&x.length<=n&&x.every(v=>typeof v===(typeof baseline[0]==='number'?'number':'string')));
   }else if(own(baseline)){
     ok(own(x)&&Object.entries(x).every(([id,v])=>/^\d{1,10}$/.test(id)&&typeof v==='number'&&Number.isInteger(v)));
   }else ok(typeof x===typeof baseline);
 }
}
function member(m) {
 ok(own(m)&&typeof m.id==='string'&&dex.has(m.id));
 const p=dex.get(m.id),cfg=E.defaultConfig(p);
 optionsFor(m.config,cfg);
 const a=A.newMember(p.id,{...cfg,...m.config},undefined,m.name==null?p.name:words(m.name,30));
 ok(E.evaluate(p,a.config));
 for(const k of Object.keys(m.config))ok(same(m.config[k],a.config[k]));
 return a;
}
function unpack(t){
 ok(own(t)&&Array.isArray(t.members)&&t.members.length<=10);
 const members=t.members.map(member);
 const defaults=A.env(),cooking=A.M.normalize();
 optionsFor(t.env,defaults);optionsFor(t.cook,cooking);
 const sessions=t.sessions;
 ok(Array.isArray(sessions)&&sessions.length>0&&sessions.length<=6);
 sessions.forEach((x,i)=>{
   ok(own(x)&&typeof x.at==='number'&&x.at<=23.75&&(i?x.at>sessions[i-1].at:x.at===0));
   ok(Array.isArray(x.idx)&&x.idx.length<=5&&new Set(x.idx).size===x.idx.length&&x.idx.every(j=>Number.isInteger(j)&&j>=0&&j<members.length));
 });
 ok(typeof t.cooked==='boolean');
 const normalized=A.squad({members,name:words(t.name,28),sessions,env:{...defaults,...t.env},cook:{...cooking,...t.cook},cooked:t.cooked});
 for(const key of ['env','cook'])for(const k of Object.keys(t[key]))ok(same(t[key][k],normalized[key][k]));
 return normalized;
}
function parse(text){
 const o=read(text);
 ok(own(o)&&o.v===1&&['member','team','teams'].filter(k=>Object.hasOwn(o,k)).length===1);
 if(o.member)return {m:member(o.member)};
 const teams=o.team?[o.team]:o.teams;
 ok(Array.isArray(teams)&&teams.length>0);
 return {teams:teams.map(unpack)};
}
const card=m=>'<div class="ts-member">'+img(m.id,44)+'<div><b>'+esc(m.name)+'</b><small>Lv.'+m.config.level+' · '+esc(dex.get(m.id).name)+' · '+esc(E.natures.find(x=>x.id===m.config.nature)?.name)+'</small></div></div>';
const row=t=>'<div class="ts-team"><div><b>'+esc(t.name)+'</b><small>'+esc(E.maps[t.env.map]?.name||'自选喜好')+' · '+t.members.length+' 只 · '+t.sessions.length+' 个时段</small></div><div>'+t.members.map(m=>img(m.id,36)).join('')+'</div></div>';
const action=(id,label,primary)=>btn('ts'+id,label,'',primary?'tm-primary':'');
const alert='<p id="ts-alert" class="ts-alert" role="status"></p>';
function dialog(title,html){modal(title,'<div class="ts-wrap">'+html+alert+'</div>')}
function notify(msg,n=el('alert')){if(n)n.textContent=msg}
const importForm='<div class="ts-block"><label for="ts-code">导入队伍或伙伴</label><textarea id="ts-code" rows="3" placeholder="粘贴分享码、链接或备份内容" spellcheck="false"></textarea>'+
 '<div class="tm-opts">'+action('Preview','预览导入',true)+action('File','打开 JSON 文件')+'<input id="ts-file" type="file" hidden accept=".json,application/json"></div></div>';
function manage(message=''){
 dialog('队伍管理','<form id="ts-rename"><label for="ts-name">当前队名</label><div class="ts-line"><input id="ts-name" required maxlength="28" autocomplete="off" value="'+esc(team().name)+'"><button type="submit">保存名称</button></div></form>'+
  '<div class="tm-opts">'+action('Duplicate','复制队伍')+action('Demo','添加示例')+action('Ask','删除当前队伍')+'</div>'+
  importForm+'<div class="ts-block">'+action('Export','备份全部 '+A.teams.length+' 支队伍 · JSON')+'<small>导入会新增队伍，保留已有阵容。备份不含盒子关联。</small></div>');
 el('rename').onsubmit=e=>{
   e.preventDefault();const name=el('name').value.trim();
   if(!name){notify('请输入队名');el('name').focus();return}
   close();A.edit(t=>t.name=name,'已更改队名');
 };
 el('file').onchange=async e=>{
   const file=e.target.files[0];if(!file)return;
   e.target.value='';
   const target=el('alert');
   if(file.size>8*1024*1024){notify('文件超过 8 MB，请分批导入。');return}
   try{const content=await file.text();if(target===el('alert')&&tm('modal').open)preview(content)}
   catch{notify('无法读取文件，请确认是本站导出的 JSON。',target)}
 };
 if(message)notify(message);
}
function preview(s){
 let data;
 try{data=parse(s)}catch{
   if(!el('code')||!tm('modal').open)manage();
   notify('无法识别，请检查分享码、链接或 JSON 文件是否完整。');return;
 }
 if(data.m){
   const m=data.m,t=team(),free=t.members.length<10,now=free&&A.line().idx.length<5;
   const active=m.config.subskills.map(id=>id&&E.subskills.find(x=>x.id===id)?.name).filter(Boolean);
   dialog('导入伙伴',card(m)+'<p>'+esc(active.join(' · ')||'未选择副技能')+'</p><div class="ts-block"><label for="ts-target">加入「'+esc(t.name)+'」</label>'+
   '<select id="ts-target">'+(now?opt('on','加入当前时段','on'):'')+(free?opt('bench','加入候补',now?'on':'bench'):'')+opt('new','新建队伍并加入',free?'':'new')+
   t.members.map((h,i)=>opt(i,'替换 '+(i+1)+' · '+h.name,'')).join('')+'</select></div><div class="tm-opts tm-foot">'+action('Return','返回')+'<button id="ts-add" class="tm-primary">确认加入</button></div>');
   el('add').onclick=()=>{
     const value=el('target').value;
     if(value==='new'){close();A.create({name:m.name+' 的队伍',env:t.env,members:[m]},'已加入新队伍');return}
     if(A.add(m,/^\d+$/.test(value)?+value:-1,value==='bench'))close();
     else notify('阵容已满，请选择候补或替换。');
   };
 }else{
   const list=data.teams;
   dialog('导入预览','<p>将新增 '+list.length+' 支队伍，已有队伍不会被覆盖。</p><div class="ts-preview">'+list.slice(0,12).map(row).join('')+(list.length>12?'<small>另有 '+(list.length-12)+' 支队伍</small>':'')+'</div>'+
    '<div class="tm-opts tm-foot">'+action('Return','返回')+'<button id="ts-apply" class="tm-primary">确认导入</button></div>');
   el('apply').onclick=()=>{close();A.importTeams(list)};
 }
}
function download(blob,name){
 const a=document.createElement('a');a.href=URL.createObjectURL(blob);
 a.download=name.replace(/[<>:"/\\|?*\u0000-\u001f]/g,'_');
 document.body.append(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(a.href),60000);
}
function share(m){
 const t=team(),code=encode(t,m);
 dialog(m?'分享伙伴':'分享队伍',(m?card(m):row(t))+
  '<label for="ts-out">'+(m?'伙伴':'队伍')+'分享码</label><textarea id="ts-out" rows="3" readonly spellcheck="false"></textarea>'+
  '<div class="tm-opts">'+action('Copy','复制分享码',true)+action('Link','复制链接')+(m?'':action('Picture','保存分析图'))+action('Return','导入其他分享')+'</div>'+
  '<small>分享内容包含昵称与配置，不含盒子关联。导入后可独立编辑。</small>');
 el('out').value=code;el('out').onclick=e=>e.target.select();
 el('out').dataset.code=code;
}
async function copy(link){
 const out=el('out'),target=el('alert');
 out.value=link?urlOf(out.dataset.code):out.dataset.code;
 let done=false;
 try{await navigator.clipboard.writeText(out.value);done=true}
 catch{if(!out.isConnected)return;out.focus();out.select();try{done=document.execCommand('copy')}catch{}}
 notify(done?(link?'已复制链接':'已复制分享码'):'请长按或使用 Ctrl / ⌘ + C 复制选中内容。',target);
}
async function picture(){
 const squad=team(),n=A.period,b=A.data.totals,tot=A.total(),span=n===7?'一周':'每日',hero=E.maps[squad.env.map]?.name||'自选喜好';
 const rows=A.data.members.map((r,i)=>({r,h:squad.members[i],i})).sort((a,b)=>b.r.total-a.r.total);
 const width=1120,height=434+Math.max(rows.length,1)*100;
 const canvas=document.createElement('canvas');canvas.width=width;canvas.height=height;
 const g=canvas.getContext('2d'),ink='#1b3059',soft='#536a8a';
 function box(x,y,w,h,c,r=0){
   g.fillStyle=c;g.beginPath();
   if(r&&g.roundRect)g.roundRect(x,y,w,h,r);else g.rect(x,y,w,h);
   g.fill();
 }
 function text(s,x,y,size,color=ink,weight=650,align='left',w=1000){
   g.fillStyle=color;g.font=weight+' '+size+'px "Segoe UI","Microsoft YaHei","PingFang SC",sans-serif';
   g.textAlign=align;g.fillText(s,x,y,w);
 }
 const images=await Promise.all(rows.map(async x=>{
   const h=new Image();h.src=A.art.pokemon[x.h.id]||'';
   try{await h.decode();return h}catch{return null}
 }));
 box(0,0,width,height,'#f0f5ff');
 const gradient=g.createLinearGradient(0,0,width,295);gradient.addColorStop(0,'#1b356f');gradient.addColorStop(1,'#385ed3');
 box(24,24,width-48,260,gradient,28);
 text(squad.name,57,87,37,'#fff',770,'left',690);
 text(span+'能量预测',1056,85,25,'#dbe6ff',600,'right');
 text(hero+'    场地 +'+squad.env.bonus+'%    '+squad.sessions.length+' 个时段',58,133,23,'#dbe6ff');
 text(f(tot),1058,153,56,'#fff',800,'right',500);
 const scores=[b.berryEnergy*n,squad.cooked?A.plan.mean*n/7:b.foodEnergy*n,b.skillEnergy*n];
 let left=58;
 scores.forEach((s,i)=>{
   const w=tot?s/tot*1000:0;
   const c=['#98b8ff','#6fe8bc','#ffd591'][i];
   box(left,185,w,13,c);left+=w;
   box(58+i*350,229,15,15,c,5);
   text(['树果',squad.cooked?'料理':'食材','技能'][i]+'   '+f(s),87+i*350,246,24,'white');
 });
 text('伙伴',62,334,21,soft);
 ['食材数','技能触发','原料总能量'].forEach((label,i)=>text(label,[626,811,1054][i],334,21,soft,600,'right'));
 rows.forEach(({r,h,i},k)=>{
   const y=356+100*k;
   box(24,y,width-48,90,'white',17);
   if(images[k])g.drawImage(images[k],48,y+8,74,74);
   text(h.name,151,y+39,27,ink,720,'left',323);
   text('Lv.'+h.config.level+' · '+r.p.name+' · '+r.p.specialty,153,y+69,19,soft,540,'left',323);
   text(f(r.foodCount*n,1),626,y+56,26,ink,590,'right');
   text(f(r.skills*n,1),811,y+56,26,ink,590,'right');
   text(f(r.total*n),1054,y+56,28,'#355ed6',740,'right');
 });
 if(!rows.length)text('还没有上场伙伴',56,422,26,soft);
 text('队伍分析   /   '+span+'预估 · 成员能量按树果、食材原料及直接技能计算',49,height-32,18,soft);
 canvas.toBlob(blob=>{
   if(blob)download(blob,squad.name+'-'+span+'分析.png');else notify('无法生成图片，请换用其他浏览器。');
 },'image/png');
}
Object.assign(A.actions,{
 manage:()=>manage(),share:()=>share(),
 tsDuplicate:()=>{const t=team();close();A.create({...A.clone(t),demo:false,name:t.name.slice(0,25)+' 副本'},'已复制队伍')},
 tsDemo:()=>{close();A.create(A.sample(),'已加入示例队伍')},
 tsAsk:()=>dialog('删除队伍',row(team())+'<p>将删除这支队伍及其排程，盒子中的伙伴会保留。</p><div class="tm-opts tm-foot">'+action('Return','取消')+action('Remove','确认删除')+'</div>'),
 tsRemove:()=>{close();A.removeTeam()},
 tsExport:()=>download(new Blob([JSON.stringify({v:1,teams:A.teams.map(localTeam)},null,2)],{type:'application/json'}),'队伍备份-'+new Date().toISOString().slice(0,10)+'.json'),
 tsFile:()=>el('file').click(),tsPreview:()=>preview(el('code').value),tsReturn:()=>manage(),
 tsCopy:()=>copy(false),tsLink:()=>copy(true),
 tsPicture:async(_,b)=>{b.disabled=true;try{await picture()}catch{notify('分析图生成失败，请重新尝试。')}finally{b.disabled=false}}
});
A.shareMember=i=>{const m=team().members[i];if(m)share(m)};
A.handleLink=()=>{
 const url=new URL(location.href);
 if(!url.searchParams.has('squad'))return;
 const s=url.searchParams.get('squad');
 url.searchParams.delete('squad');
 try{history.replaceState(history.state,'',url.href)}catch{}
 preview(s);
};
})();
