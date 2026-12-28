(() => {
'use strict';
const tm=id=>document.getElementById('tm-'+id), root=document.getElementById('team');
const E=AtlasEval, M=TeamMeals, dex=new Map(AtlasDex.map(p=>[p.id,p])), art=AtlasArt;
const esc=v=>String(v??'').replace(/[&<>'"]/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;',"'":'&#39;','"':'&quot;'}[c]));
const f=(n,d=0)=>Number.isFinite(n)?n.toLocaleString('zh-CN',{maximumFractionDigits:d}):'—';
const clamp=(v,l,h,fallback)=>Number.isFinite(+v)?Math.max(l,Math.min(+v,h)):fallback;
const btn=(a,t,i='',cls='')=>`<button type="button" class="${cls}" data-tm="${a}" data-i="${esc(i)}">${t}</button>`;
const opt=(v,t,a,attr='')=>`<option value="${esc(v)}"${String(v)===String(a)?' selected':''}${attr}>${esc(t)}</option>`;
// User names are verbatim. Only generated labels and species names have
// translations. Keep the choice value independent of the visible label.
const nameLock=entry=>{
 const {name,id}=entry;
 if(id!=null)return (entry.originalName??name)===dex.get(String(id))?.name?'':' data-no-translate';
 const generated=/^(示例队伍|我的队伍|队伍 \d+)$/.test(name)||entry.members?.some(h=>h.name===dex.get(h.id)?.name&&name===h.name+' 的队伍');
 return generated?'':' data-no-translate';
};
const nameHtml=(entry,tag='span')=>'<'+tag+nameLock(entry)+'>'+esc(entry.name)+'</'+tag+'>';
const nameOpt=(v,entry,selected,prefix='')=>{
 const lock=nameLock(entry);
 // Native options cannot contain nested markup. A language-neutral swap
 // sign keeps the custom part separate from translatable interface words.
 return opt(v,(lock&&prefix?prefix.replace('替换','⇄'):prefix)+entry.name,selected,lock);
};
const options=(dict,v)=>Object.entries(dict).map(([k,l])=>opt(k,l,v)).join('');
const img=(id,n=48,type='pokemon')=>art[type]?.[id]?`<img loading="lazy" decoding="async" src="${art[type][id]}" width="${n}" height="${n}" alt="">`:'';
const tint=['#496be0','#24a08d','#d98a32','#9971dc','#dc668d','#509bbc','#b16a54','#76883c','#cb54b5','#3f7b87'];
const clone=v=>JSON.parse(JSON.stringify(v)), key='atlas-squads-v1';
const fields=['map','favTypes','exFood','exBerry','skillBoost','bonus','camp','sleepHours','energy','checkHours','pityMode'];
function env(c={}){
 const a=E.normalize(dex.get('25'),{...c,map:c.map??1});
 const startEnergy=clamp(c.startEnergy??(c.dynamicEnergy===false?c.energy:undefined),0,150,100);
 return {...Object.fromEntries(fields.map(k=>[k,a[k]])),pity:a.pityMode,
 foodBonus:Math.round(clamp(c.foodBonus,0,10,0)),berryBonus:Math.round(clamp(c.berryBonus,0,10,0)),
 unlockedFoods:M.keys.map(Number).filter(i=>!Array.isArray(c.unlockedFoods)||!c.unlockedFoods.length||c.unlockedFoods.includes(i)),
 inventory:['full','infinite'].includes(c.inventory)?c.inventory:'normal',dynamicEnergy:c.dynamicEnergy!==false,startEnergy,energy:startEnergy,wake:clamp(c.wake,0,23.99,7),meals:[.5,5.5,11.5].map((v,i)=>clamp(c.meals?.[i],0,23.99,v)).sort((a,b)=>a-b)};
}
const inventoryModes={normal:'正常收取',full:'始终满包',infinite:'无上限'};
const inventoryOptions=(value,mode=team().env.inventory)=>options({'':'跟随队伍 · '+inventoryModes[mode],...inventoryModes},value||'');
const levelOptions=Array.from({length:100},(_,i)=>opt(i+1,'Lv.'+(i+1))).join('');
const shortMode={normal:'正常',full:'满包',infinite:'无限'};
function adjustments(h,i,s){
 const mode=h.inventory||s.inventory,name=esc(h.name),level=h.config.level;
 const custom=!!nameLock(h),id='tm-helper-name-'+i;
 const label=(key,suffix)=>custom?'aria-labelledby="'+id+' '+id+'-'+key+'"':'aria-label="'+name+suffix+'"';
 const inventory=(h.inventory?'单独设置':'跟随队伍')+' · '+inventoryModes[mode];
 return `<div class="tm-adjust">
  <label title="${custom?'':name+' · '}更改等级">
   ${custom?'<span hidden id="'+id+'-level">更改等级</span>':''}
   <span aria-hidden="true">Lv.${level}</span>
   <select data-adjust="level" data-i="${i}" ${label('level','的等级')}>${levelOptions.replace('value="'+level+'"','value="'+level+'" selected')}</select>
  </label>
  <label title="${custom?'':name+' · '}${inventory}" class="tm-bag tm-bag-${mode}${h.inventory?' tm-own-bag':''}">
   ${custom?'<span hidden id="'+id+'-bag">个人背包模式</span>':''}
   <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M9 6V4a3 3 0 0 1 6 0v2M5 21a2 2 0 0 1-2-2v-8a6 6 0 0 1 6-6h6a6 6 0 0 1 6 6v8a2 2 0 0 1-2 2H5ZM7 21v-6a2 2 0 0 1 2-2h6a2 2 0 0 1 2 2v6M11 9h2"/></svg>
   <span aria-hidden="true">${shortMode[mode]}</span>
   <select data-adjust="inventory" data-i="${i}" ${label('bag','的背包模式')}>${inventoryOptions(h.inventory,s.inventory)}</select>
  </label>
 </div>`;
}
tm('cards').addEventListener('change',e=>{
 const control=e.target.closest('select[data-adjust]');
 if(!control)return;
 const {adjust,i}=control.dataset,h=team().members[i];
 if(!h||!line().idx.includes(+i))return;
 if(adjust==='level'){
  const value=+control.value;
  if(!Number.isInteger(value)||value<1||value>100||value===h.config.level)return;
  edit(()=>{h.config.level=value},[h,' 已调至 Lv.'+value]);
 }else if(adjust==='inventory'){
  const value=control.value||undefined;
  if(value===h.inventory||value&&!Object.hasOwn(inventoryModes,value))return;
  edit(()=>{h.inventory=value},[h,' · '+(inventoryModes[value]||'跟随队伍')]);
 }
 tm('cards').querySelector(`select[data-adjust="${adjust}"][data-i="${i}"]`)?.focus({preventScroll:true});
});
// The Box nickname field allows 32 UTF-16 code units. Keep the same limit
// across team previews, editing and sharing, including older saved helpers.
const memberNameLimit=32;
const newMember=(id,c,uid,name,inventory,startEnergy)=>{
 const p=dex.get(String(id));if(!p)throw Error('无效的宝可梦');
 const nickname=String(name||p.name).slice(0,memberNameLimit).replace(/[\uD800-\uDBFF]$/,'');
 return {id:p.id,config:E.normalize(p,{...(c||E.defaultConfig(p)),hours:24,fullBag:false}),uid:typeof uid==='string'?uid.slice(0,80):undefined,name:nickname||p.name,
 startEnergy:Number.isFinite(startEnergy)?clamp(startEnergy,0,150,undefined):undefined,
 inventory:Object.hasOwn(inventoryModes,inventory)?inventory:(c?.fullBag===true&&c.hours!==3&&E.canFullBag(p)?'full':undefined)};
};
function squad(a={}){
 const members=(a.members||[]).slice(0,10).map(r=>newMember(r.id,r.config,r.uid,r.name,r.inventory,r.startEnergy));
 const sessions=(a.sessions||[]).slice(0,6).map(x=>({at:clamp(x.at,0,23.75,0),idx:[...new Set(x.idx.filter(i=>Number.isInteger(i)&&!!members[i]))].slice(0,5)})).sort((a,b)=>a.at-b.at).filter((x,i,all)=>!i||x.at>all[i-1].at);
 if(!sessions.length)sessions.push({at:0,idx:members.slice(0,5).map((_,i)=>i)});
 sessions[0].at=0;
 return {name:String(a.name||'我的队伍').slice(0,28),members,sessions,env:env(a.env),cook:M.normalize(a.cook),demo:!!a.demo,cooked:!!a.cooked,sundayCooked:a.sundayCooked!==false};
}
function sample(){
 return squad({name:'示例队伍',demo:true,env:{map:1,favTypes:['电','火','水']},members:['25','6','9','3','700'].map(id=>newMember(id))});
}
let teams=[],index=0,slot=0,tab='report',period=7,prior,toastTimer,report,plan,drag;
let savedRoster,otherWindow=false;
let rescue='',recovered=false,saveFailed=false,readBlocked=false;
const saveWarning=document.createElement('div');
saveWarning.id='tm-savewarning';
saveWarning.setAttribute('role','status');
tm('environment').after(saveWarning);
const rescueKey=key+':recovery';
try{
 const raw=savedRoster=localStorage.getItem(key);
 if(raw!==null){
   try{
     const p=JSON.parse(raw);
     if(!Array.isArray(p?.teams))throw Error('队伍格式无效');
     for(const [i,row] of p.teams.entries()){
       try{
         const t=squad(row);
         if(+p.index===i)index=teams.length;
         teams.push(t);
       }catch{rescue=raw}
     }
   }catch{rescue=raw}
 }
 recovered=!!rescue;
 if(!rescue)rescue=localStorage.getItem(rescueKey)||'';
}catch{readBlocked=saveFailed=true}
if(!teams.length)teams=[sample()];
const team=()=>teams[index], line=()=>team().sessions[slot]||team().sessions[0];
const clock=(hr,s=team().env)=>{const minutes=Math.round(((hr+s.wake+24)%24)*60)%1440;return String(Math.floor(minutes/60)).padStart(2,'0')+':'+String(minutes%60).padStart(2,'0')};
const sessions=t=>t.sessions.map((x,i)=>({start:x.at,end:t.sessions[i+1]?.at??24,indices:x.idx}));
function sim(t=team(),fast=false){
 const rows=t.env.dynamicEnergy?t.members:t.members.map(m=>({...m,startEnergy:undefined}));
 return (fast?AtlasTeam.analyze:AtlasTeam.analyzeDay)(rows,{...t.env,newYearSkills:!!window.AtlasProductionEvent?.skills,sessions:sessions(t)});
}
function duration(hours){
 const minutes=Math.round(hours*60), h=Math.floor(minutes/60), m=minutes%60;
 return (h?h+' 小时':'')+(m||!h?m+' 分钟':'');
}
function toast(text,undo=false,jump=false){
 clearTimeout(toastTimer);const n=tm('toast');
 n.hidden=false;
 if(Array.isArray(text))n.innerHTML=text.map(part=>typeof part==='string'?esc(part):nameHtml(part)).join('')+' ';
 else n.textContent=text+' ';
 if(undo){const b=document.createElement('button');b.textContent='撤销';b.onclick=()=>{if(prior){({teams,index,slot}=prior);prior=null;persist();show()}n.hidden=true};n.append(b)}
 if(jump){const a=document.createElement('a');a.href='#team';a.textContent='查看队伍';a.onclick=()=>n.hidden=true;n.append(a)}
 toastTimer=setTimeout(()=>n.hidden=true,5400);
}
new MutationObserver(()=>{if(root.hidden)tm('toast').hidden=true}).observe(root,{attributes:true,attributeFilter:['hidden']});
function persist(){
 try{
   if(readBlocked)throw Error('本地存储不可读');
   otherWindow=localStorage.getItem(key)!==savedRoster;
   if(otherWindow){
     saveFailed=true;toast('另一窗口有更新，已保留本次编辑。请先导出再刷新。');return false;
   }
   if(rescue&&localStorage.getItem(rescueKey)!==rescue){
     if(localStorage.getItem(rescueKey))throw Error('请先备份原存档');
     localStorage.setItem(rescueKey,rescue);
   }
   const text=JSON.stringify({teams,index});
   localStorage.setItem(key,text);savedRoster=text;saveFailed=false;return true;
 }catch{saveFailed=true;toast('本地保存失败，请导出队伍备份。');return false}
}
function edit(fn,msg,jump=false){
 if(!msg)tm('toast').hidden=true;
 prior=clone({teams,index,slot});fn(team());slot=Math.min(slot,team().sessions.length-1);
 if(team().demo&&JSON.stringify(prior.teams[prior.index])!==JSON.stringify(team())&&prior.index===index){team().demo=false;if(team().name==='示例队伍')team().name='我的队伍'}
 const ok=persist();show();if(ok&&msg)toast(msg,true,jump);
}
function select(i,preserveSlot=false){if(!teams[i])return;index=i;slot=preserveSlot&&team().sessions[slot]?slot:0;persist();show()}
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
 },replace>=0||bench?[m,replace>=0?' 已替换':' 已加入候补']:[m,' 已加入 ',demo?{name:'我的队伍'}:team()],jump);
 return true;
}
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
// Daily simulations and the 21-meal plan remain the source of truth for
// editors. Every display (including the downloadable card) uses this projection.
const periodNames={day:'单日',week:'一周',sunday:'周日',whistle:'帮手哨'};
let periodId='week',periodView;
function whistleReport(t,raw,which){
 const active=new Set((t.sessions[which]||t.sessions[0]).idx);
 const hb=raw.members.filter((m,i)=>active.has(i)&&m.active.includes('helperBonus')).length;
 const numeric=Object.keys(raw.totals.awake).filter(k=>typeof raw.totals.awake[k]==='number');
 const empty=()=>({...Object.fromEntries(numeric.map(k=>[k,0])),ingredients:{},berries:{},berryEnergies:{}});
 const timeline=(row,enabled)=>Array.from({length:4},(_,hour)=>({
   hour,energy:enabled?100:0,active:enabled,ready:0,skills:0,skillEnergy:0,
   total:row.total*hour/3,berryEnergy:row.berryEnergy*hour/3,foodEnergy:row.foodEnergy*hour/3,helps:row.helps*hour/3
 }));
 const sums=empty();
 const members=raw.members.map((m,i)=>{
   const awake=empty(),asleep=empty(),present=active.has(i);
   const external=hb-Number(m.active.includes('helperBonus'));
   const v=E.evaluate(m.p,{...t.members[i].config,...t.env,hb:Math.max(0,external),energy:100,hours:3});
   const rows=E.foodLevels.filter(l=>l<=v.config.level).map((lv,j)=>m.p.ingredients[lv][v.config.slots[j]]);
   if(present){
     for(const k of ['berryCount','berryEnergy','foodCount','foodEnergy','total','helps','interval'])awake[k]=v[k];
     Object.assign(awake,{activeHours:3,normalHelps:v.helps,foodHelps:v.foodRolls,berryHelps:v.helps-v.foodRolls,
       berries:{[m.p.fruit]:v.berryCount},berryEnergies:{[m.p.fruit]:v.berryEnergy},ingredients:v.ingredients});
     for(const k of numeric)sums[k]+=awake[k];
     for(const type of ['berries','ingredients','berryEnergies'])for(const [key,value] of Object.entries(awake[type]))sums[type][key]=(sums[type][key]||0)+value;
   }
   const distribution=[{kind:'berry',id:m.p.fruit,qty:v.berryQty,probability:100-v.foodRate,helps:awake.berryHelps},
     ...rows.map(([id,qty])=>({kind:'food',id,qty,probability:v.foodRate/rows.length,helps:awake.foodHelps/rows.length}))];
   return {...m,...awake,awake,asleep,config:v.config,inventory:'infinite',hourly:timeline(awake,present),
     startEnergy:100,endEnergy:100,energyAvg:100,energyMultiplier:1/.45,skillRate:0,effectiveSkillRate:0,
     wakeReady:0,timeToFull:null,berryQty:v.berryQty,unitBerry:v.unitBerry,distribution};
 });
 sums.interval=sums.helps?sums.activeHours*3600/sums.helps:0;
 return {members,totals:{...sums,awake:sums,asleep:empty()},hourly:timeline(sums,!!active.size),
   bonuses:{hb},warnings:active.size?[]:['本时段没有上场伙伴，请先添加伙伴。']};
}
function project(t,raw,planned,id=periodId,which=slot){
 const whistle=id==='whistle',sunday=id==='sunday',week=id==='week';
 const data=whistle?whistleReport(t,raw,which):raw;
 const n=week?7:1,hours=whistle?3:24*n,cooked=!whistle&&(sunday?t.sundayCooked!==false:t.cooked);
 const a=data.totals;
 const meals=[];
 if(cooked){
   planned=planned||M.plan(raw,t.env,mealSettings(t));
   if(id==='day'){
     for(let i=0;i<3;i++){
       const expected=planned.slots.filter(x=>x.i%3===i).reduce((s,x)=>s+x.expected,0)/7;
       meals.push({at:t.env.meals[i],expected});
     }
   }else{
     for(const x of planned.slots.slice(sunday?18:0)){
       meals.push({...x,at:(sunday?0:24*Math.floor(x.i/3))+t.env.meals[x.i%3]});
     }
   }
 }
 const meal=meals.reduce((s,x)=>s+x.expected,0);
 const parts=[a.berryEnergy*n,cooked?meal:a.foodEnergy*n,a.skillEnergy*n];
 const total=parts[0]+parts[1]+parts[2];
 const foodFactor=cooked?(a.foodEnergy?meal/a.foodEnergy:0):n;
 const score=x=>(x.berryEnergy+x.skillEnergy)*n+x.foodEnergy*foodFactor;
 const scores=data.members.map(score);
 const mealCount=!cooked?0:id==='day'?planned.mealCount/7:meals.filter(x=>x.plain>0).length;
 return {id,label:periodNames[id],hours,n,data,cooked,parts,total,scores,score,meal,meals,mealCount,foodFactor,
   unassigned:cooked&&!a.foodEnergy?meal:0};
}
function refreshPeriod(){
 periodView=project(team(),report,plan);
 period=periodView.n;
 summary();lineup();paint();
}
function total(r=report,m=plan,t=team(),n=period){
 if(!arguments.length&&periodView)return periodView.total;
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
 const t=team(),{id,total:p,cooked,parts:v}=periodView,r=rank(p);
 const labels=['树果',cooked?'料理':'食材','技能'];
 const tips=id==='whistle'?'仅当前上场伙伴 · 满活力 3 小时 · 不发动技能':
   id==='sunday'&&cooked?'周日三餐 · '+(t.cook.bottomless?'不限锅量':'每餐 '+f(plan.cap(18))+' 格')+' · 基础大成功率 '+f(t.cook.sunRate,1)+'% · 大成功 ×3':
   id==='day'&&cooked?'按整周排程取日均料理能量':id==='week'&&cooked?'本周 '+plan.mealCount+' 餐 · 含周日大成功加成':
   id==='sunday'?'按原料价值统计 · 切换料理查看周日加成':'';
 tm('summary').innerHTML=`<div class="tm-hero tp-hero" data-period="${id}">
 <div class="tp-controls">
 ${tabs('period',periodNames,id)}
 <div class="tm-opts">${id==='whistle'?'':btn('basis',(cooked?'按料理排程':'按食材原料')+' ⇄')}${actions.night?btn('night','今晚相遇'):''}${btn('tsPicture','<svg aria-hidden="true" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M8 10H4v11h16V10h-4M12 15V3m-4 4 4-4 4 4"/></svg>队伍分享图')}</div>
 </div>
 <div class="tm-power" aria-live="polite">
 <div class="tm-powerline"><b>${f(p)}</b><span>${periodView.label}预计能量</span></div>
 <div>${E.maps[t.env.map]?.name||'自选喜好'} · ${r.name}${r.next?'　距'+r.next+' 还差 '+f(r.remaining):''}</div>
 ${tips?'<div class="tp-tips">'+tips+'</div>':''}</div>
 <div class="tm-break">${stack(v)}<div>${v.map((val,i)=>stats(labels[i],f(val),f(p?100*val/p:0,1)+'%')).join('')}</div></div>
 </div>`;
}
function lineup(){
 const t=team(),s=t.env,group=line(),m=E.maps[s.map];
 tm('select').innerHTML=teams.map((a,i)=>nameOpt(i,a,index)).join('');
 tm('caption').textContent='出场伙伴 · '+group.idx.length+'/5';
 tm('sessions').innerHTML=t.sessions.length>1?tabs('session',Object.fromEntries(sessions(t).map((x,i)=>[i,clock(x.start)+'–'+clock(x.end)])),slot):'';
 tm('cards').innerHTML=Array.from({length:5},(_,j)=>{
   const i=group.idx[j],h=t.members[i],r=report.members[i];
   if(!h||!r)return `<button class="tm-vacant" data-tm="pick"><b>＋</b><span>添加伙伴</span></button>`;
  return `<div class="tm-partner" data-i="${i}" style="--accent:${tint[i]}">
   <button type="button" data-tm="member" data-i="${i}" class="tm-card" draggable="true" title="${nameLock(h)?'编辑伙伴':'编辑 '+esc(h.name)}">
   ${h.config.shiny?'<span class="tm-shiny" aria-label="闪光">✦</span>':''}
   ${img(h.id,70)}<strong id="tm-helper-name-${i}"${nameLock(h)}>${esc(h.name)}</strong><small>${r.p.specialty}专长 · ${f(periodView.scores[i])}</small>
   <i style="width:${periodView.total?Math.min(100,periodView.scores[i]/periodView.total*100):0}%"></i></button>
   ${adjustments(h,i,s)}</div>`;
 }).join('');
 const conditions=periodView.id==='whistle'?'不受背包上限与露营券影响':(s.camp?'好露营券 · ':'')+'每 '+duration(s.checkHours)+'收取 · 睡眠 '+duration(s.sleepHours);
 tm('environment').innerHTML=`<button data-tm="settings">${m?.name||'自选喜好'} · 场地 +${s.bonus}%　${conditions}</button>${t.demo?'<span>编辑后自动保存</span>':t.members.length>group.idx.length?btn('roster','候补 '+(t.members.length-group.idx.length)):saveFailed?'<span>未保存</span>':'<span>自动保存</span>'}`;
 saveWarning.hidden=!saveFailed&&!recovered;
 saveWarning.innerHTML=(recovered?'<p>有队伍存档无法完整读取，已保留原文件。'+btn('tsRecovery','导出原存档')+'</p>':'')+
   (saveFailed?'<p>'+(otherWindow?'另一窗口已更新队伍。为避免覆盖，本次编辑仅在此页保留，请导出后再刷新。':'当前更改未保存到本机。')+btn('tsExport','导出当前队伍备份')+'</p>':'');
 if(api.checkup)tm('environment').insertAdjacentHTML('beforeend',api.checkup());
 tm('warnings').innerHTML=[...new Set(periodView.data.warnings||[])].map(x=>'<p>'+esc(x)+'</p>').join('');
}
function paint(){
 api.vitality?.();
 for(const b of tm('tabs').children)b.setAttribute('aria-pressed',String(tab===b.dataset.pane));
 const render=api.views[tab];
 if(render)render();
}
function mealSettings(t){return window.AtlasProductionEvent?.meals(t.cook)||t.cook}
function show(){
 report=sim();plan=M.plan(report,team().env,mealSettings(team()));
 refreshPeriod();
}
function go(v){tab=v;paint()}
Object.assign(actions,{
 period:i=>{
   const next=({1:'day',7:'week'})[i]||i;
   if(!Object.hasOwn(periodNames,next))return;
   periodId=next;
   refreshPeriod();
   tm('summary').querySelector('[data-tm="period"][data-i="'+next+'"]')?.focus({preventScroll:true});
 },
 basis:()=>{
   if(periodId==='sunday')edit(t=>t.sundayCooked=!t.sundayCooked);
   else if(periodId!=='whistle')edit(t=>t.cooked=!t.cooked);
 },session:i=>{slot=+i;refreshPeriod()},
 new:()=>create({name:'队伍 '+(teams.length+1),env:team().env},'已新建空队伍'),
 sync:()=>{
   const box=getAtlasHelpers(),list=team().members.map(h=>box.find(a=>a.uid===h.uid));
   if(!list.some(Boolean))return toast('没有已关联的盒中个体。可在成员编辑中存入盒子。');
 edit(t=>{list.forEach((h,i)=>{if(h)t.members[i]=newMember(h.id,{...h.config,fullBag:false},h.uid,h.name,t.members[i].inventory,t.members[i].startEnergy)})},'已同步 '+list.filter(Boolean).length+' 只盒中伙伴');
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
tm('cards').ondrop=e=>{e.preventDefault();const n=e.target.closest('.tm-partner');if(n&&drag!=null)edit(()=>{const a=line().idx,b=a.indexOf(+n.dataset.i);a.splice(a.indexOf(drag),1);a.splice(b,0,drag)});drag=null};
tm('cards').ondragend=()=>drag=null;
const api=window.TeamUI={tm,root,E,M,dex,art,esc,f,clamp,btn,opt,options,img,tint,clone,env,newMember,memberNameLimit,squad,sample,team,line,clock,sessions,sim,toast,edit,select,create,discard,add,modal,close,actions,rank,total,stats,stack,foodList,tabs,paint,show,go,views:{},get recovery(){return rescue},get teams(){return teams},get index(){return index},get slot(){return slot},get data(){return report},get plan(){return plan},get period(){return period},project,get periodView(){return periodView},get tab(){return tab},
 removeTeam:()=>edit(()=>{teams.splice(index,1);if(!teams.length)teams.push(squad());index=slot=0},'已移除队伍'),
 importTeams:items=>{const list=items.map(squad);edit(()=>{index=teams.length;teams.push(...list);slot=0},'已导入 '+list.length+' 支队伍')},
 setSlot:v=>slot=v,fields,inventoryModes,inventoryOptions,nameLock,nameHtml,nameOpt};
// Team extensions install their actions later in this same bundle.
const startTeam=()=>{
  document.addEventListener('atlas:production-season',()=>{if(report)show()});
  // Loading the dex or opening search should not simulate 512 full days.
  const watch=new MutationObserver(reveal);
  function reveal(){
    if(root.closest('[hidden]'))return;
    watch.disconnect();
    if(!report)show();
  }
  for(const panel of [root,root.closest('[data-atlas-view]')]){
    watch.observe(panel,{attributes:true,attributeFilter:['hidden']});
  }
  reveal();
  api.handleLink?.();
};
if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',startTeam,{once:true});
else queueMicrotask(startTeam);
})();
