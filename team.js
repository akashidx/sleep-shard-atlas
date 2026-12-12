(() => {
'use strict';
const tm=id=>document.getElementById('tm-'+id), root=document.getElementById('team');
const E=AtlasEval, M=TeamMeals, dex=new Map(AtlasDex.map(p=>[p.id,p])), art=AtlasArt;
const esc=v=>String(v??'').replace(/[&<>'"]/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;',"'":'&#39;','"':'&quot;'}[c]));
const f=(n,d=0)=>Number.isFinite(n)?n.toLocaleString('zh-CN',{maximumFractionDigits:d}):'—';
const clamp=(v,l,h,fallback)=>Number.isFinite(+v)?Math.max(l,Math.min(+v,h)):fallback;
const btn=(a,t,i='',cls='')=>`<button type="button" class="${cls}" data-tm="${a}" data-i="${esc(i)}">${t}</button>`;
const opt=(v,t,a)=>`<option value="${esc(v)}"${String(v)===String(a)?' selected':''}>${esc(t)}</option>`;
const options=(dict,v)=>Object.entries(dict).map(([k,l])=>opt(k,l,v)).join('');
const img=(id,n=48,type='pokemon')=>art[type]?.[id]?`<img src="${art[type][id]}" width="${n}" height="${n}" alt="">`:'';
const tint=['#496be0','#24a08d','#d98a32','#9971dc','#dc668d','#509bbc','#b16a54','#76883c','#cb54b5','#3f7b87'];
const clone=v=>JSON.parse(JSON.stringify(v)), key='atlas-squads-v1';
const fields=['map','favTypes','exFood','exBerry','skillBoost','bonus','camp','sleepHours','energy','checkHours','pityMode'];
function env(c={}){
 const a=E.normalize(dex.get('25'),{...c,map:c.map??1});
 return {...Object.fromEntries(fields.map(k=>[k,a[k]])),pity:a.pityMode,
 foodBonus:Math.round(clamp(c.foodBonus,0,10,0)),berryBonus:Math.round(clamp(c.berryBonus,0,10,0)),
 unlockedFoods:M.keys.map(Number).filter(i=>!Array.isArray(c.unlockedFoods)||!c.unlockedFoods.length||c.unlockedFoods.includes(i)),
 inventory:['full','infinite'].includes(c.inventory)?c.inventory:'normal',dynamicEnergy:c.dynamicEnergy!==false,startEnergy:clamp(c.startEnergy,0,150,100),wake:clamp(c.wake,0,23.99,7),meals:[.5,5.5,11.5].map((v,i)=>clamp(c.meals?.[i],0,23.99,v)).sort((a,b)=>a-b)};
}
const newMember=(id,c,uid,name)=>{
 const p=dex.get(String(id));if(!p)throw Error('无效的宝可梦');
 return {id:p.id,config:E.normalize(p,{...(c||E.defaultConfig(p)),hours:24}),uid:typeof uid==='string'?uid.slice(0,80):undefined,name:String(name||p.name).slice(0,30)};
};
function squad(a={}){
 const members=(a.members||[]).slice(0,10).map(r=>newMember(r.id,r.config,r.uid,r.name));
 const sessions=(a.sessions||[]).slice(0,6).map(x=>({at:clamp(x.at,0,23.75,0),idx:[...new Set(x.idx.filter(i=>Number.isInteger(i)&&!!members[i]))].slice(0,5)})).sort((a,b)=>a.at-b.at).filter((x,i,all)=>!i||x.at>all[i-1].at);
 if(!sessions.length)sessions.push({at:0,idx:members.slice(0,5).map((_,i)=>i)});
 sessions[0].at=0;
 return {name:String(a.name||'我的队伍').slice(0,28),members,sessions,env:env(a.env),cook:M.normalize(a.cook),demo:!!a.demo,cooked:!!a.cooked};
}
function sample(){
 return squad({name:'示例队伍',demo:true,env:{map:1,favTypes:['电','火','水']},members:['25','6','9','3','700'].map(id=>newMember(id))});
}
let teams=[],index=0,slot=0,tab='report',period=7,prior,toastTimer,report,plan,drag;
try{const p=JSON.parse(localStorage.getItem(key));teams=p.teams.map(squad);index=teams[p.index]?+p.index:0}catch{}
if(!teams.length)teams=[sample()];
const team=()=>teams[index], line=()=>team().sessions[slot]||team().sessions[0];
const clock=(hr,s=team().env)=>{const minutes=Math.round(((hr+s.wake+24)%24)*60)%1440;return String(Math.floor(minutes/60)).padStart(2,'0')+':'+String(minutes%60).padStart(2,'0')};
const sessions=t=>t.sessions.map((x,i)=>({start:x.at,end:t.sessions[i+1]?.at??24,indices:x.idx}));
const sim=(t=team())=>AtlasTeam.analyze(t.members,{...t.env,sessions:sessions(t)});
function toast(text,undo=false,jump=false){
 clearTimeout(toastTimer);const n=tm('toast');
 n.hidden=false;n.textContent=text+' ';
 if(undo){const b=document.createElement('button');b.textContent='撤销';b.onclick=()=>{if(prior){({teams,index,slot}=prior);prior=null;persist();show()}n.hidden=true};n.append(b)}
 if(jump){const a=document.createElement('a');a.href='#team';a.textContent='查看队伍';a.onclick=()=>n.hidden=true;n.append(a)}
 toastTimer=setTimeout(()=>n.hidden=true,5400);
}
new MutationObserver(()=>{if(root.hidden)tm('toast').hidden=true}).observe(root,{attributes:true,attributeFilter:['hidden']});
function persist(){
 try{localStorage.setItem(key,JSON.stringify({teams,index}));return true}catch{toast('保存失败，请导出阵容备份。');return false}
}
function edit(fn,msg,jump=false){
 prior=clone({teams,index,slot});fn(team());slot=Math.min(slot,team().sessions.length-1);
 if(team().demo&&JSON.stringify(prior.teams[prior.index])!==JSON.stringify(team())&&prior.index===index){team().demo=false;if(team().name==='示例队伍')team().name='我的队伍'}
 const ok=persist();show();if(ok&&msg)toast(msg,true,jump);
}
function select(i){if(!teams[i])return;index=i;slot=0;persist();show()}
function create(a,msg){edit(()=>{teams.push(squad(a));index=teams.length-1;slot=0},msg)}
function discard(t,i){
 t.members.splice(i,1);for(const s of t.sessions)s.idx=s.idx.filter(v=>v!==i).map(v=>v>i?v-1:v);
}
function add(m,replace=-1,bench=false,jump=false){
 const demo=jump&&team().demo;
 if(!demo&&replace<0&&((!bench&&line().idx.length>=5)||team().members.length>=10)){
   toast('当前阵容已满，可在队伍中替换成员。',false,true);return false;
 }
 edit(t=>{
   if(demo){t=squad({env:env(m.config)});teams.push(t);index=teams.length-1;slot=0}
   if(replace>=0)t.members[replace]=m;
   else {t.members.push(m);if(!bench)line().idx.push(t.members.length-1)}
 },m.name+(replace>=0?' 已替换':bench?' 已加入候补':' 已加入'+teamName(demo)),jump);
 return true;
}
const teamName=demo=>demo?'我的队伍':team().name;
window.addTeamMember=(id,c,uid)=>add(newMember(id,c,uid,getAtlasHelpers().find(h=>h.uid===uid)?.name),-1,false,true);
function modal(name,html){
 tm('dialog-title').textContent=name;tm('content').innerHTML=html;
 if(!tm('modal').open)tm('modal').showModal();tm('modal').scrollTop=0;tm('content').scrollTop=0;
}
function close(){tm('modal').close()}
const actions={close};
function rank(power,map=team().env.map){
 const list=AtlasStyles.islands[map]?.levels||[];
 const next=list.find(x=>x[1]>power),i=next?list.indexOf(next)-1:list.length-1;
 return {name:list[i]?.[0]||'未选岛屿',next:next?.[0],remaining:next?next[1]-power:null};
}
function total(r=report,m=plan,t=team(),n=period){
 const b=r.totals;
 return (b.berryEnergy+b.skillEnergy)*n+(t.cooked?m.mean*n/7:b.foodEnergy*n);
}
const stats=(label,value,sub='')=>`<div class="tm-stat"><span>${label}</span><b>${value}</b>${sub?`<small>${sub}</small>`:''}</div>`;
const stack=(values,colors=['#7d9bff','#4fd0b4','#ffc16b'])=>{
 const sum=values.reduce((a,b)=>a+b,0);
 return '<div class="tm-stack">'+values.map((v,i)=>`<i style="width:${sum?100*v/sum:0}%;background:${colors[i]}"></i>`).join('')+'</div>';
};
const foodList=items=>Object.entries(items||{}).filter(([,n])=>n>.001).sort((a,b)=>b[1]-a[1]).map(([k,n])=>`<span class="tm-food" title="${KitchenData.foods[k]}">${img(k,24,'food')}${KitchenData.foods[k]} <b>${f(n,1)}</b></span>`).join('');
const tabs=(key,values,active)=>`<div class="tm-switch">${Object.entries(values).map(([v,t])=>`<button data-tm="${key}" data-i="${v}" aria-pressed="${String(active)===v}">${t}</button>`).join('')}</div>`;
function summary(){
 const t=team(),a=report.totals,n=period,p=total(),r=rank(p),v=[a.berryEnergy*n,t.cooked?plan.mean*n/7:a.foodEnergy*n,a.skillEnergy*n], labels=['树果',t.cooked?'料理':'食材','技能'];
 tm('summary').innerHTML=`<div class="tm-hero">
 <div class="tm-power"><div class="tm-opts">${tabs('period',{1:'日均',7:'一周'},n)}<button data-tm="basis" title="切换食材与料理统计方式">${t.cooked?'按料理排程':'按食材原料'} ⇄</button>${actions.night?btn('night','今晚能遇见谁 →'):''}</div>
 <div class="tm-powerline"><b>${f(p)}</b><span>预计总能量</span></div>
 <div>${E.maps[t.env.map]?.name||'自选喜好'} · ${r.name}${r.next?'　距'+r.next+' 还差 '+f(r.remaining):''}</div></div>
 <div class="tm-break">${stack(v)}<div>${v.map((val,i)=>stats(labels[i],f(val),f(p?100*val/p:0,1)+'%')).join('')}</div></div>
 </div>`;
}
function lineup(){
 const t=team(),s=t.env,group=line(),m=E.maps[s.map];
 tm('select').innerHTML=teams.map((a,i)=>opt(i,a.name,index)).join('');
 tm('caption').textContent='出场伙伴 · '+group.idx.length+'/5';
 tm('sessions').innerHTML=t.sessions.length>1?tabs('session',Object.fromEntries(sessions(t).map((x,i)=>[i,clock(x.start)+'–'+clock(x.end)])),slot):'';
 tm('cards').innerHTML=Array.from({length:5},(_,j)=>{
   const i=group.idx[j],h=t.members[i],r=report.members[i];
   if(!h||!r)return `<button class="tm-vacant" data-tm="pick"><b>＋</b><span>添加伙伴</span></button>`;
   return `<button data-tm="member" data-i="${i}" class="tm-card" style="--accent:${tint[i]}" draggable="true" title="编辑 ${esc(h.name)}">
   <span class="tm-lv">Lv.${h.config.level}${h.config.shiny?' ✦':''}</span>
   ${img(h.id,70)}<strong>${esc(h.name)}</strong><small>${r.p.specialty}专长 · ${f(r.total*period)}</small>
   <i style="width:${report.totals.total?Math.min(100,r.total/report.totals.total*100):0}%"></i></button>`;
 }).join('');
 tm('environment').innerHTML=`<button data-tm="settings">${m?.name||'自选喜好'} · 场地 +${s.bonus}%　${s.camp?'好露营券 · ':''}每 ${f(s.checkHours,2)} 小时收取 · 睡眠 ${s.sleepHours} 小时</button>${t.demo?'<span>编辑后自动保存</span>':t.members.length>group.idx.length?btn('roster','候补 '+(t.members.length-group.idx.length)):'<span>自动保存</span>'}`;
 tm('warnings').innerHTML=[...new Set(report.warnings||[])].map(x=>'<p>'+esc(x)+'</p>').join('');
}
function paint(){
 for(const b of tm('tabs').children)b.setAttribute('aria-pressed',String(tab===b.dataset.pane));
 const render=api.views[tab];
 if(render)render();
}
function show(){
 report=sim();plan=M.plan(report,team().env,team().cook);
 summary();lineup();paint();
}
function go(v){tab=v;paint()}
Object.assign(actions,{
 period:i=>{period=+i;summary();lineup();paint()},
 basis:()=>edit(t=>t.cooked=!t.cooked),session:i=>{slot=+i;lineup();paint()},
 new:()=>create({name:'队伍 '+(teams.length+1),env:team().env},'已新建空队伍'),
 sync:()=>{
   const box=getAtlasHelpers(),list=team().members.map(h=>box.find(a=>a.uid===h.uid));
   if(!list.some(Boolean))return toast('没有已关联的盒中个体。可在成员编辑中存入盒子。');
   edit(t=>{list.forEach((h,i)=>{if(h)t.members[i]=newMember(h.id,h.config,h.uid,h.name)})},'已同步 '+list.filter(Boolean).length+' 只盒中伙伴');
 }
});
tm('select').onchange=e=>select(+e.target.value);
tm('modal').addEventListener('click',e=>{if(e.target===tm('modal')&&((r)=>e.clientX<r.left||e.clientX>r.right||e.clientY<r.top||e.clientY>r.bottom)(tm('modal').getBoundingClientRect()))close()});
root.addEventListener('click',e=>{
 const b=e.target.closest('button');if(!b)return;
 if(b.dataset.pane){go(b.dataset.pane);return}
 if(b.dataset.tm&&Object.hasOwn(actions,b.dataset.tm))actions[b.dataset.tm](b.dataset.i,b);
});
tm('cards').ondragstart=e=>{const n=e.target.closest('.tm-card');if(n){drag=+n.dataset.i;e.dataTransfer.setData('text/plain',String(drag))}};
tm('cards').ondragover=e=>e.preventDefault();
tm('cards').ondrop=e=>{e.preventDefault();const n=e.target.closest('.tm-card');if(n&&drag!=null)edit(()=>{const a=line().idx,b=a.indexOf(+n.dataset.i);a.splice(a.indexOf(drag),1);a.splice(b,0,drag)});drag=null};
tm('cards').ondragend=()=>drag=null;
const api=window.TeamUI={tm,root,E,M,dex,art,esc,f,clamp,btn,opt,options,img,tint,clone,env,newMember,squad,sample,team,line,clock,sessions,sim,toast,edit,select,create,discard,add,modal,close,actions,rank,total,stats,stack,foodList,tabs,paint,show,go,views:{},get teams(){return teams},get index(){return index},get slot(){return slot},get data(){return report},get plan(){return plan},get period(){return period},get tab(){return tab},
 removeTeam:()=>edit(()=>{teams.splice(index,1);if(!teams.length)teams.push(squad());index=slot=0},'已移除队伍'),
 importTeams:items=>{const list=items.map(squad);edit(()=>{index=teams.length;teams.push(...list);slot=0},'已导入 '+list.length+' 支队伍')},
 setSlot:v=>slot=v,fields};
document.addEventListener('DOMContentLoaded',()=>{show();api.handleLink?.()});
})();
