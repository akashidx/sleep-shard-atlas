(() => {
'use strict';
const A=TeamUI,{tm,E,M,dex,esc,f,btn,opt,options,img,clone,env,newMember,team,line,sim,toast,edit,discard,add,modal,close,actions,tabs}=A;
const by=id=>document.getElementById('te-'+id), props=(obj,keys)=>Object.fromEntries(keys.map(k=>[k,obj[k]]));
const field=(label,key,html)=>'<label>'+label+'<select id="te-'+key+'">'+html+'</select></label>';
const number=(label,key,val,min,max,step=1)=>`<label>${label}<input id="te-${key}" type="number" step="${step}" min="${min}" max="${max}" value="${val}" required></label>`;
const bool=(label,key,v)=>`<label class="tm-check"><input type="checkbox" id="te-${key}" ${v?'checked':''}>${label}</label>`;
const small=(n,unit='')=>'<b>'+f(n,1)+unit+'</b>';
const time=v=>A.clock(0,{wake:v});
const hours=v=>Number(v.toFixed(4));
const parse=value=>{const [h,m]=value.split(':').map(Number);return h+m/60};
const unique=v=>[...new Set(v.filter(Boolean))];
const footer=(text='应用设置')=>`<div class="tm-opts tm-foot"><button type="button" data-tm="close">取消</button><button class="tm-primary" type="submit">${text}</button></div>`;
const handoff=document.getElementById('rt-teamlink');
let revision;
function updateLink(){
 const current=revision&&team()===revision.t&&team().members[revision.i]===revision.row;
 if(!current){handoff.hidden=true;return}
 const selected=getRating();
 handoff.hidden=selected.id!==revision.id;
 if(handoff.hidden)return;
 const copy=clone(team());
 copy.members[revision.i]=newMember(selected.id,{...selected.config,fullBag:false},revision.uid,revision.name,revision.inventory,revision.startEnergy);
 const v=A.project(copy,sim(copy)),delta=v.total-A.periodView.total;
 handoff.firstElementChild.innerHTML=A.nameHtml(revision)+' · <span>单体估算</span> · <span>全队相较原方案</span> '+v.label+' '+(delta>0?'+':'')+f(delta);
}
document.addEventListener('atlas:rating',updateLink);
const navigationObserver=new MutationObserver(()=>{
 if(document.getElementById('rating').hidden||document.getElementById('lab').hidden){revision=null;handoff.hidden=true}
});
for(const id of ['lab','rating'])navigationObserver.observe(document.getElementById(id),{attributes:true,attributeFilter:['hidden']});
document.getElementById('rt-tosquad').onclick=()=>{
 updateLink();if(handoff.hidden)return;
 const selected=getRating(),v=revision;
 document.querySelector('#lab-nav [href="#team"]').click();
 edit(t=>t.members[v.i]=newMember(selected.id,{...selected.config,fullBag:false},v.uid,v.name,v.inventory,v.startEnergy),['已更新 ',v,' 的队伍配置']);
 revision=null;handoff.hidden=true;
};
let mode='dex',matches=[],replace=-1,reserve=false,query='',editing,draft,active;
function picker(i,bench){
 replace=i;reserve=bench;query='';mode=getAtlasHelpers().length?'box':'dex';
 modal(bench?'添加候补':i>=0?'选择替换伙伴':'添加出场伙伴',`<div class="tm-row"><div id="te-src"></div>${btn('rated','使用正在评级的个体')}</div><input type="search" id="te-query" placeholder="昵称、宝可梦、编号或主技能" aria-label="搜索伙伴"><div id="te-choices"></div>`);
 by('query').oninput=e=>{query=e.target.value.trim().toLowerCase();list()};list();
 if(innerWidth>=760)by('query').focus();
}
function list(){
 by('src').innerHTML=tabs('origin',{dex:'图鉴',box:'盒子',roster:'队内候补'},mode);
 if(mode==='box'&&window.atlasBoxNotice?.()){
   matches=[];by('choices').textContent=window.atlasBoxNotice();return;
 }
 let l=mode==='box'?getAtlasHelpers():mode==='roster'?team().members.map((h,i)=>({...h,idx:i})).filter(h=>!line().idx.includes(h.idx)):AtlasDex;
 const norm=s=>String(s).normalize('NFKC').toLowerCase().replace(/[\s#·()]/g,'');
 const q=norm(query).replace(/^0+(?=\d)/,''),priority=new Map();
 matches=l.filter(h=>{
   if(!q)return true;
   const p=dex.get(h.id),tr=window.AtlasLocale?.t;
   const names=[h.name,p.name,p.traditional,p.english,tr?.(p.name),p.id,p.number,...(p.aliases||[])].filter(Boolean).map(norm);
   const order=names.includes(q)?0:names.some(s=>s.startsWith(q))?1:names.some(s=>s.includes(q))?2:3;
   if(order===3&&![p.skill,tr?.(p.skill),p.specialty,tr?.(p.specialty)].some(s=>s&&norm(s).includes(q)))return false;
   priority.set(h,order);return true;
 });
 if(q)matches.sort((a,b)=>priority.get(a)-priority.get(b));
 by('choices').innerHTML=matches.map((h,i)=>`<button data-tm="choose" data-i="${i}">${img(h.id,48)}${A.nameHtml(h,'b')}<small>${h.config?'Lv.'+h.config.level+' · ':''}${dex.get(h.id).specialty}</small></button>`).join('')||'<p>没有匹配的伙伴。可以从图鉴选择。</p>';
}
function start(i){
 active=+i;editing=clone(team().members[i]);member();
}
function editedMember(uid){
 return newMember(editing.id,editing.config,uid,editing.name,editing.inventory,editing.startEnergy);
}
function member(){
 const settings=team().env;
 const p=dex.get(editing.id),c=editing.config, available=(p.previous?[p.previous]:[]).concat(p.next||[]);
 modal('编辑伙伴',`<form id="te-member">
 <div class="tm-row"><div class="tm-opts">${img(p.id,58)}<div><h3>${p.name}</h3><small>${p.type} · ${p.specialty}专长</small></div></div>
 <div class="tm-opts">${btn('switch','替换')}${btn('inspect','查看单体评级')}</div></div>
 <div class="tm-live" id="te-diff"></div>
 <h4>个体配置</h4><div class="tm-fields">
 <label>昵称<input id="te-name" maxlength="${A.memberNameLimit}" placeholder="${esc(p.name)}" value="${editing.name===p.name?'':esc(editing.name)}"></label>
 ${number('等级','level',c.level,1,100)}
 ${field('个人背包模式','bag',A.inventoryOptions(editing.inventory))}
 ${field('性格','nature',E.naturesFor(p).map(n=>opt(n.id,n.up?n.name+' '+n.description:n.name,c.nature)).join(''))}
 <label>个人起始活力 %<input id="te-member-energy" type="number" inputmode="decimal" min="0" max="150" step="any" placeholder="${settings.startEnergy}%" value="${editing.startEnergy??''}" ${settings.dynamicEnergy?'':'disabled'}></label>
 ${number('主技能等级','skillLevel',c.skillLevel,1,8)}
 ${field('实际进化次数','evolutions',Array.from({length:E.defaultConfig(p).evolutions+1},(_,i)=>opt(i,i,c.evolutions)).join(''))}
 ${p.id==='151'?field('主技能','skillId',E.mew.map(x=>opt(x.id,x.name,c.skillId)).join('')):''}
 ${field('睡眠缎带','ribbon',E.ribbonHours.map(v=>opt(v,v?v+' 小时':'无',c.ribbon)).join(''))}
 ${number('基础持有上限 · 0 自动','carryBase',c.carryBase,0,150)}
 </div>
 <p>${settings.dynamicEnergy?'个人起始活力可填 0–150，留空跟随队伍。':'全队固定活力 '+settings.startEnergy+'%，切回动态模式后恢复个人设置。'}</p>
 <h4 class="te-food-title">食材组合</h4><div class="tm-fields">
 ${[1,30,60].map((v,i)=>field('Lv.'+v+' 食材','food'+i,p.ingredients[v].map(([k,n],j)=>opt(j,KitchenData.foods[k]+' ×'+n,c.slots[i])).join(''))).join('')}</div>
 <h4 class="te-skill-title">副技能</h4><div class="tm-fields">${E.levels.map((v,i)=>field('Lv.'+v,'sub'+i,E.subskills.map(l=>opt(l.id,l.name,c.subskills[i])).join(''))).join('')}</div>
 ${available.length?'<div class="tm-opts">切换形态 '+available.filter(id=>dex.has(id)).map(id=>btn('form',dex.get(id).name,id)).join('')+'</div>':''}
 <details><summary>更多操作</summary><div class="tm-opts">${btn('left','前移')}${btn('right','后移')}${btn('double','复制')}${btn('savebox',editing.uid?'另存入盒子':'存入盒子')}${btn('shareone','分享个体')}${btn('remove','移除成员','','tm-red')}</div></details>
 ${footer('保存到队伍')}</form>`);
 function preview(){
   for(const k of ['level','nature','evolutions','carryBase','skillLevel','skillId','ribbon'])if(by(k))c[k]=by(k).value;
   c.slots=[0,1,2].map(i=>+by('food'+i).value);
   c.subskills=E.levels.map((v,i)=>by('sub'+i).value);
   E.levels.forEach((v,i)=>{for(const x of by('sub'+i).options)x.disabled=!!x.value&&c.subskills.some((q,j)=>i!==j&&q===x.value)});
   editing.name=by('name').value.trim()||p.name;
   editing.inventory=by('bag').value||undefined;
   const energy=by('member-energy');
   if(!energy.disabled && energy.validity.valid)editing.startEnergy=energy.value===''?undefined:energy.valueAsNumber;
   const temp=clone(team());temp.members[active]=editedMember(editing.uid);
   const v=A.project(temp,sim(temp)),diff=v.total-A.periodView.total;
   by('diff').innerHTML='<span><span>队内贡献</span> · '+v.label+' '+small(v.scores[active])+'</span>'+
     '<span>全队变化 <b>'+(diff>0?'+':'')+f(diff)+'</b></span>'+
     (v.id==='whistle'?'':'<span>技能触发 '+small(v.data.members[active].skills*v.n,' 次')+'</span>');
 }
 by('member').oninput=preview;
 by('member').onsubmit=e=>{e.preventDefault();preview();close();edit(t=>t.members[active]=editedMember(editing.uid),'伙伴配置已更新')};
 preview();
}
const types=Object.keys(E.berryBase),favorites=Object.fromEntries(AtlasDex.map(p=>[p.type,p.fruit]));
function environment(a){
 draft=clone(a);
 const d=draft;
 modal('队伍计算设定',`<form id="te-env"><div class="tm-row"><strong>仅应用于当前队伍</strong><div class="tm-opts">${btn('pull','沿用评级参数')}${btn('push','同步到评级')}${btn('default','重置')}</div></div>
 <h4>岛屿与加成</h4><div class="tm-fields">
 ${field('研究岛屿','map',opt(0,'按个体喜好',d.map)+Object.entries(E.maps).map(([k,x])=>opt(k,x.name,d.map)).join(''))}
 ${number('场地加成 %','bonus',d.bonus,0,100)}
 ${field('技能发动率','skillBoost',[1,1.25,1.5].map(v=>opt(v,'× '+v,d.skillBoost)).join(''))}
 ${bool('好露营券','camp',d.camp)}</div><div id="te-fruit"></div>
 <h4>活力与收取</h4><div class="tm-fields">
 <label>起床时间<input type="time" id="te-wake" value="${time(d.wake)}" required></label>
 ${number('睡眠时长 · 小时','sleepHours',hours(d.sleepHours),0,24,'any')}
 ${number('清醒时收取间隔 · 小时','checkHours',hours(d.checkHours),.25,24,'any')}
 ${field('默认背包模式','inventory',options(A.inventoryModes,d.inventory))}
 ${field('活力模式','dynamicEnergy',options({1:'按时间与回复变化',0:'固定活力'},+d.dynamicEnergy))}
 ${number('起始或固定活力 %','startEnergy',d.startEnergy,0,150,'any')}
 ${bool('技能计入保底','pityMode',d.pityMode)}</div>
 <p>收取间隔最短 15 分钟（0.25 小时）。动态模式支持在伙伴详情中单独指定起始活力。固定模式全队使用同一数值。</p>
 <p>始终满包时，常规帮忙只收树果，不采食材、不触发技能。无上限时忽略容量。</p>
 ${team().members.some(h=>h.inventory)?bool('将单独设置的 '+team().members.filter(h=>h.inventory).length+' 只伙伴也改为跟随队伍','reset-bags',false):''}
 <details><summary>活动加成与已解锁食材</summary>
 <div class="tm-fields">${number('每次树果额外数量','berryBonus',d.berryBonus,0,10)}${number('每次食材额外数量','foodBonus',d.foodBonus,0,10)}</div>
 <div class="tm-row">随机获取的食材范围 ${btn('foods-all','全选')}</div>
 <div id="te-unlocked" class="tm-fields">${M.keys.map(k=>bool(img(k,22,'food')+KitchenData.foods[k],'unlock'+k,d.unlockedFoods.includes(+k))).join('')}</div>
 <p>仅影响随机获取食材的技能。至少保留一种食材。</p></details>
 <details><summary>三餐时间</summary><div class="tm-fields">${d.meals.map((v,i)=>number(['早餐','午餐','晚餐'][i]+' · 起床后小时','meal'+i,v,0,23.75,.25)).join('')}</div></details>
 ${footer()}</form>`);
 function fruit(){
   const map=E.maps[+by('map').value],fixed=map?.types.length,fav=fixed?map.types:d.favTypes;
   by('fruit').innerHTML=!map?'<p>采用每个成员在个体评级中的喜好设置。</p>':fixed?'<p>喜好属性　'+fav.join('、')+'</p>':
    '<div class="tm-fields">'+[0,1,2].map(i=>field(['首选树果','喜好树果 2','喜好树果 3'][i],'fav'+i,opt('','未指定',fav[i])+types.map(t=>opt(t,t+' · '+favorites[t],fav[i])).join(''))).join('')+'</div>'+
    (map.boost?'<p>首选属性提速 '+map.boost+'%，非喜好属性间隔增加 '+map.penalty+'%。</p><div id="te-ex"></div>':'');
   if(by('ex')){
     const ex=()=>{
       const current=unique([0,1,2].map(i=>by('fav'+i).value));
       by('ex').innerHTML=current.map(t=>'<div class="tm-row"><b>'+t+' · '+favorites[t]+'</b><div class="tm-opts">'+bool('食材 +1','exFood'+t,d.exFood.includes(t))+bool('树果 ×2.4','exBerry'+t,d.exBerry.includes(t))+'</div></div>').join('');
     };
     by('ex').onchange=()=>{for(const k of ['exFood','exBerry'])d[k]=types.filter(t=>by(k+t)?.checked)};
     for(const i of [0,1,2])by('fav'+i).onchange=ex;
     ex();
   }
 }
 by('map').onchange=fruit;fruit();
 if(window.AtlasProductionEvent?.skills){
   by('skillBoost').value='1.25';
   by('skillBoost').disabled=true;
 }
 by('env').onsubmit=e=>{e.preventDefault();if(!collect())return;const reset=by('reset-bags')?.checked;close();edit(t=>{
   t.env=env(draft);
   if(reset)t.members.forEach(h=>{h.inventory=undefined});
 },'队伍设定已应用')};
}
function collect(){
 if(!by('env').reportValidity())return false;
 draft.unlockedFoods=M.keys.filter(k=>by('unlock'+k).checked).map(Number);
 if(!draft.unlockedFoods.length){by('unlocked').closest('details').open=true;by('unlock1').focus();by('unlock1').setCustomValidity('请至少选择一种食材');by('unlock1').reportValidity();by('unlocked').onchange=()=>by('unlock1').setCustomValidity('');return false}
 for(const k of ['map','bonus','berryBonus','foodBonus','startEnergy','skillBoost'])if(!by(k).disabled)draft[k]=+by(k).value;
 // Preserve exact minute fractions unless the duration itself has changed.
 for(const k of ['sleepHours','checkHours'])if(hours(draft[k])!==+by(k).value)draft[k]=+by(k).value;
 draft.dynamicEnergy=!!+by('dynamicEnergy').value;draft.energy=draft.startEnergy;
 draft.camp=by('camp').checked;draft.pityMode=by('pityMode').checked;draft.inventory=by('inventory').value;
 draft.wake=parse(by('wake').value);draft.meals=[0,1,2].map(i=>+by('meal'+i).value);
 if(by('fav0'))draft.favTypes=unique([0,1,2].map(i=>by('fav'+i).value));
 for(const k of ['exFood','exBerry'])draft[k]=draft.favTypes.filter(t=>by(k+t)?.checked);
 return true;
}
function move(step){
 const ids=line().idx,j=ids.indexOf(active);
 if(j<0||j+step<0||j+step>=ids.length)return;
 close();edit(()=>{[ids[j],ids[j+step]]=[ids[j+step],ids[j]]});
}
// The box builder only reads its inputs. Only the final, explicit save action
// goes through the same create/undo path as a manually assembled team.
const buildGoals={energy:'总能量',berry:'树果能量',food:'指定食材产量',skills:'技能发动次数',meal:'料理能量'};
function builderGoals(t,id){
 const goals={...buildGoals};
 if(id==='whistle')delete goals.skills;
 if(id==='whistle'||t.cook.mode==='skip')delete goals.meal;
 return goals;
}
function boxEntries(box){
 const seen=new Set();
 return box.filter(h=>{
  if(!h?.uid||typeof h.uid!=='string'||!dex.has(String(h.id))||seen.has(h.uid))return false;
  seen.add(h.uid);return true;
 });
}
async function buildBoxTeams(box,source,{goal='energy',food,period=A.periodView?.id||'week',slot=A.slot,locks=[],cancelled=()=>false,progress=()=>{}}={}){
 const entries=boxEntries(box),pinned=new Set(locks),base=clone(source);
 if(!entries.length||pinned.size>5||!['day','week','sunday','whistle'].includes(period)||
    !Object.hasOwn(builderGoals(base,period),goal)||(goal==='food'&&!M.keys.includes(String(food))))throw RangeError('Invalid builder settings');
 // Both sides of a cooking comparison must use the same pantry and plan.
 if(goal==='meal')base[period==='sunday'?'sundayCooked':'cooked']=true;
 const fixed=[],others=[];
 for(const h of entries)(pinned.has(h.uid)?fixed:others).push(h);
 if(fixed.length!==pinned.size)throw RangeError('Unknown box member');
 const size=Math.min(5-fixed.length,others.length);
 // Maximum number of candidates with C(n, size) <= 252.
 const limit=[0,252,22,12,10,10][size];
 const member=h=>newMember(h.id,{...h.config,fullBag:false},h.uid,h.name);
 const lineup=members=>({...base,demo:false,members,sessions:[{at:0,idx:members.map((_,i)=>i)}]});
 const measure=v=>{
  const t=v.data.totals;
  const values={energy:v.total,berry:v.parts[0],skills:t.skills*v.n,food:(t.ingredients[food]||0)*v.n,meal:v.meal};
  return {...values,score:values[goal],meals:v.mealCount};
 };
 const test=(t,fast,which=0)=>measure(A.project(t,sim(t,fast),undefined,period,which));
 const order=(a,b)=>b.score-a.score||b.energy-a.energy;
 async function batch(stage,items,visit){
  let done=0;
  while(done<items.length){
   if(cancelled())return false;
   progress(stage,done,items.length);
   await new Promise(resolve=>setTimeout(resolve,0));
   if(cancelled())return false;
   const end=performance.now()+12;
   do{visit(items[done++])}while(done<items.length&&performance.now()<end);
  }
  progress(stage,done,items.length);
  return !cancelled();
 }
 const selected=fixed.map(member);
 let shortlist=[];
 if(size&&others.length>limit){
  // Make space for helpers whose contribution isn't visible in a solo score.
  const pool=[],whistle=period==='whistle';
  if(!await batch('screen',others,h=>{
   const m=member(h),t=lineup([m]),raw=sim(t,true),r=raw.totals;
   const score=whistle?measure(A.project(t,raw,undefined,period,0)).score:
    ({energy:r.total,berry:r.berryEnergy,food:r.ingredients[food]||0,skills:r.skills,meal:r.foodEnergy})[goal];
   pool.push({m,score,energy:r.total,bonus:raw.members[0].active.includes('helperBonus'),healing:r.healing,pot:r.pot,crit:r.crit});
  }))return null;
  pool.sort(order);
  const kept=new Set(pool.slice(0,Math.ceil(limit*.6)));
  const support=['bonus'];
  if(!whistle&&base.env.dynamicEnergy)support.push('healing');
  if(goal==='meal'||goal==='energy'&&!whistle&&(period==='sunday'?base.sundayCooked:base.cooked))support.push('pot','crit');
  for(const key of support){
   const best=pool.reduce((a,b)=>b[key]>a[key]?b:a);
   if(best[key])kept.add(best);
  }
  for(const row of pool){if(kept.size>=limit)break;kept.add(row)}
  shortlist=[...kept].map(x=>x.m);
 }else if(size)shortlist=others.map(member);
 const trials=[];
 function choose(start){
  if(selected.length===fixed.length+size){trials.push({team:lineup([...selected])});return}
  const remaining=fixed.length+size-selected.length;
  for(let i=start;i<=shortlist.length-remaining;i++){
   selected.push(shortlist[i]);choose(i+1);selected.pop();
  }
 }
 choose(0);
 if(!await batch('compare',trials,row=>Object.assign(row,test(row.team,true))))return null;
 const finalists=trials.sort(order).slice(0,12);
 let current;
 if(!await batch('verify',[null,...finalists],row=>{
  if(row)Object.assign(row,test(row.team,false));
  else current=test(base,false,slot);
 }))return null;
 return {current,results:finalists.sort(order).slice(0,3),available:entries.length,considered:fixed.length+shortlist.length,
  compared:trials.length,verified:finalists.length};
}
A.buildBoxTeams=buildBoxTeams;
function builder(subset){
 const source=team(),period=A.periodView.id,slot=A.slot,box=getAtlasHelpers(),locks=new Set();
 const entries=boxEntries(subset?box.filter(h=>subset.has(h.uid)):box);
 const title='盒子自动组队',goals=builderGoals(source,period),snap=JSON.stringify([box,source]);
 let goal='energy',food=M.keys[0],query='',limit=20,expanded=false;
 if(!entries.length){
  modal(title,'<p>先在个体评级里保存伙伴，或在盒子中导入备份。</p><div class="tm-opts"><a href="#rating">个体评级</a><a href="#box">我的盒子</a></div>');
  for(const link of tm('content').querySelectorAll('a'))link.onclick=close;
  return;
 }
 const active=new Set(line().idx.map(i=>source.members[i]?.uid));
 const online=entries.filter(h=>active.has(h.uid));
 const metrics={...buildGoals,food:KitchenData.foods[food]};
 const ordinal=new Map(entries.map((h,i)=>[h.uid,i+1]));
 const head=()=>`<div class="tb-head"><b>${A.periodView.label}</b>${subset?`<span><b>仅限筛选结果</b> ${entries.length} / ${box.length}</span>`:''}<span>${esc(E.maps[source.env.map]?.name||'自选喜好')}</span>
  <span>${period==='whistle'?'满活力 3 小时':A.inventoryModes[source.env.inventory]}</span>
  ${period==='whistle'?'':`<span>${goal==='meal'||A.periodView.cooked?'按料理排程':'按食材原料'}</span>`}</div>`;
 const note=()=>{
  if(period==='whistle')return '帮手哨按当前时段出场伙伴比较，不发动技能。';
  if(goal!=='meal'&&!A.periodView.cooked)return '';
  if(['always','full'].includes(source.cook.mode))return '本次料理允许额外补充食材，未必能靠队伍自给。';
  return '料理沿用本队的库存、锅量和菜单，单日按整周日均计算。';
 };
 function configure(){
  modal(title,`<div class="tb-panel">
   <div id="te-basis"></div>
   <p>沿用队伍环境和盒子等级。新队全程固定出场，不继承轮换或个人背包设置。</p>
   <div class="tm-fields">
    ${field('优化目标','goal',options(goals,goal))}
    ${field('目标食材','food',options(KitchenData.foods,food))}
   </div>
   <div id="te-basis-note"></div>
   <details id="te-lock-panel" ${expanded?'open':''}>
   <summary>锁定伙伴 <span id="te-count"></span></summary>
   <div class="tm-opts">
    ${online.length?'<button type="button" id="te-lock-active">锁定出场伙伴</button>':''}
    <button type="button" id="te-unlock">清空锁定</button></div>
   <div id="te-pins"></div>
   <input type="search" id="te-lock-query" placeholder="搜索要锁定的伙伴" aria-label="搜索要锁定的伙伴" value="${esc(query)}">
   <div id="te-pool"></div>
   </details>
   <p>${subset?(entries.length<5?'筛选结果不足五只，将预览未满员的队伍。':'只在筛选结果中选择伙伴，锁定的伙伴一定入队。'):(entries.length<5?'盒子不足五只，将预览未满员的队伍。':'锁定的伙伴一定入队，其他位置从整个盒子中挑选。')}</p>
   <button type="button" class="tm-primary" id="te-build">预览推荐阵容</button>
   <small>先快速比较最多 252 套，再按完整模型复核前 12 套。</small>
  </div>`);
  function basis(){
   goal=by('goal').value;food=by('food').value;metrics.food=KitchenData.foods[food];
   by('food').parentElement.hidden=goal!=='food';
   by('basis').innerHTML=head();
   by('basis-note').innerHTML=(goal==='meal'&&!A.periodView.cooked?'<p>比较时双方都计入料理，新队也将按料理排程显示。</p>':'')+
    (note()?`<p>${note()}</p>`:'')+
    (goal==='meal'||A.periodView.cooked?`<small>${M.modeLabels[source.cook.mode]}</small>`:'');
  }
  function show(){
   by('count').textContent=locks.size+'/5';
   by('unlock').disabled=!locks.size;
   by('pins').innerHTML=entries.map((h,i)=>locks.has(h.uid)?`<button type="button" data-lock="${i}">#${i+1} ${A.nameHtml(h)} ×</button>`:'').join('');
   const norm=s=>String(s||'').normalize('NFKC').toLowerCase().replace(/[\s#·()]/g,'');
   const q=norm(query).replace(/^0+(?=\d)/,'');
   const filtered=entries.filter(h=>{
    if(!q)return true;
    const p=dex.get(String(h.id));
    return [h.name,p.name,p.english,p.traditional,p.number,p.id,window.AtlasLocale?.t?.(p.name),...(p.aliases||[])].some(v=>norm(v).includes(q));
   });
   by('pool').innerHTML=filtered.slice(0,limit).map(h=>{
    const checked=locks.has(h.uid),i=ordinal.get(h.uid);
    return `<button type="button" data-lock="${i-1}" aria-pressed="${checked}" ${!checked&&locks.size>=5?'disabled':''}>
     ${img(h.id,34)}<span>${A.nameHtml(h,'b')}<small>${checked?'✓ ':''}#${i} · Lv.${h.config.level}</small></span></button>`;
   }).join('')+(filtered.length>limit?`<button type="button" id="te-more">显示更多伙伴 ${limit}/${filtered.length}</button>`:'')||
    '<small>没有匹配的伙伴</small>';
  }
  function toggle(e){
   const b=e.target.closest('button');
   if(!b)return;
   if(b.id==='te-more'){limit+=20;show();by('pool').querySelectorAll('button')[limit-20]?.focus();return}
   const h=entries[b.dataset.lock];
   if(!h)return;
   if(locks.has(h.uid))locks.delete(h.uid);else if(locks.size<5)locks.add(h.uid);
   show();by('pool').querySelector(`[data-lock="${b.dataset.lock}"]`)?.focus({preventScroll:true});
  }
  by('pool').onclick=by('pins').onclick=toggle;
  by('lock-panel').ontoggle=e=>expanded=e.target.open;
  by('lock-query').oninput=e=>{query=e.target.value;limit=20;by('pool').scrollTop=0;show()};
  if(online.length)by('lock-active').onclick=()=>{locks.clear();for(const h of online)locks.add(h.uid);show()};
  by('unlock').onclick=()=>{locks.clear();show()};
  by('goal').onchange=by('food').onchange=basis;
  by('build').onclick=run;
  basis();show();
 }
 function compare(out){
  const {current,results,available,considered,compared,verified}=out;
  const digits=goal==='food'||goal==='skills'?2:0;
  const diff=v=>Math.abs(v)<.5*10**-digits?f(0):((v>0?'+':'')+f(v,digits));
  const pair=(label,value)=>`<div><small>${esc(label)}</small><b>${value}</b></div>`;
  const row=(r,i)=>`<article class="tb-result">
   <div class="tm-row"><div class="tm-opts"><b class="tb-place">#${i+1}</b><strong>${f(r.score,digits)}</strong></div>
    <span class="tb-delta" data-up="${r.score>=current.score}"><span>较当前队伍</span> ${diff(r.score-current.score)}</span></div>
   <div class="tb-roster">${r.team.members.map(h=>`<div>
    ${img(h.id,46)}${A.nameHtml(h,'b')}<small>${locks.has(h.uid)?'✓ ':''}#${ordinal.get(h.uid)} · Lv.${h.config.level}</small>
   </div>`).join('')}</div>
   <div class="tm-row tb-details">
    ${pair(goal==='energy'?'树果能量':'总能量',f(goal==='energy'?r.berry:r.energy))}
    ${i?pair('较首选阵容',diff(r.score-results[0].score)):''}
    <button type="button" data-create="${i}" class="${i?'':'tm-primary'}">另存为新队伍</button>
   </div>
  </article>`;
  modal(title,`<div class="tb-panel">${head()}
   <div class="tm-row tb-headline"><h4>${goal==='food'?img(food,24,'food'):''}${esc(metrics[goal])}</h4>
    <button type="button" id="te-again">调整条件</button></div>
   <div class="tb-counts">${pair('当前队伍',f(current.score,digits))}${pair('入选伙伴',considered+'/'+available)}${pair('快速比较',compared)}${pair('完整复核',verified)}</div>
   ${results[0].score<=0?'<p>本次候选的目标产出为零。请检查目标和队伍设置。</p>':''}
   <p>仅列出本次复核中领先的阵容。另存后切换到新队，原队保留。</p>
   <div id="te-results">${results.map(row).join('')}</div>
   ${note()?`<p>${note()}</p>`:''}
   ${considered<available&&locks.size<5?'<p>大盒子优先筛选单只产出，兼顾辅助技能。锁定伙伴可让其他组合参与试算。</p>':''}
   <button type="button" id="te-retry">调整条件</button></div>`);
  by('again').onclick=by('retry').onclick=configure;
  by('results').onclick=e=>{
   const row=results[e.target.closest('button')?.dataset.create];
   if(!row)return;
   if(snap!==JSON.stringify([getAtlasHelpers(),team()])){
    modal(title,`<p>盒子或队伍已更新，请重新试算。</p>${btn('builder','调整条件')}`);return;
   }
   close();A.create({...row.team,name:'队伍 '+(A.teams.length+1)},'已另存为新队伍');
  };
 }
 async function run(){
  modal(title,`<div class="tb-panel"><div class="tm-row" role="status"><b id="te-stage"></b><span id="te-work"></span></div>
   <progress id="te-progress" aria-labelledby="te-stage"></progress><button type="button" id="te-stop">取消试算</button></div>`);
  const meter=by('progress'),labels={screen:'筛选盒子伙伴',compare:'快速比较',verify:'复核候选及当前队伍'};
  const cancelled=()=>!meter.isConnected||!tm('modal').open;
  by('stop').onclick=configure;by('stop').focus();
  let phase;
  const progress=(stage,n,max)=>{
   if(stage!==phase){phase=stage;by('stage').textContent=labels[stage]}
   meter.max=max;meter.value=n;by('work').textContent=n+'/'+max;
  };
  try{
   const out=await buildBoxTeams(entries,source,{goal,food,period,slot,locks,progress,cancelled});
   if(out&&!cancelled())compare(out);
  }catch{
   if(!cancelled())modal(title,`<p>试算未完成，请检查盒子和队伍设置。</p>${btn('builder','调整条件')}`);
  }
 }
 configure();
}
async function openBuilder(subset){
 if(window.AtlasAccount?.reading){
  modal('盒子自动组队','<p role="status" id="te-wait">正在读取盒子…</p>');
  const node=by('wait');
  await window.AtlasAccount.whenReady();
  if(!node.isConnected||!tm('modal').open)return;
 }
 if(window.atlasBoxNotice?.()){
  modal('盒子自动组队','<p>读取失败，请重新尝试。</p><div class="tm-opts"><a href="#box">我的盒子</a></div>');
  tm('content').querySelector('a').onclick=close;
  return;
 }
 if(subset){
   const available=new Set(getAtlasHelpers().map(h=>h.uid));
   if(!subset.size||[...subset].some(id=>!available.has(id))){
     modal('盒子自动组队','<p>盒子或队伍已更新，请重新试算。</p><a href="#box">我的盒子</a>');
     tm('content').querySelector('a').onclick=close;
     return;
   }
 }
 builder(subset);
}
actions.builder=()=>openBuilder();
A.buildSelection=openBuilder;
function updateBoxChoices(){
 if(!tm('modal').open)return;
 if(by('choices')&&mode==='box')list();
 if(by('list')&&by('source')?.value==='box')by('source').onchange();
}
document.addEventListener('atlas:box-state',updateBoxChoices);
document.addEventListener('atlas:box',()=>{
 if(!tm('modal').open)return;
 if(tm('content').querySelector('.tb-panel')){
   modal('盒子自动组队','<p>盒子或队伍已更新，请重新试算。</p>'+btn('builder','调整条件'));
 }else updateBoxChoices();
});
A.root.querySelector?.('[data-tm="draft"]')?.insertAdjacentHTML('beforebegin',btn('builder','盒子自动组队'));
function recommend(){
 modal('智能补位',`<p>按快速估算比较候选加入前后的原料日能量，选用后按全天活力重新计算。满员时试算替换，轮换中的同一成员会一并更新。</p>
 <div class="tm-fields">${field('候选来源','source',options({box:'我的盒子',dex:'图鉴 · 中性 Lv.60'},getAtlasHelpers().length?'box':'dex'))}
 ${field('目标位置','target',(line().idx.length<5&&team().members.length<10?opt(-1,'空位',-1):'')+line().idx.map(i=>A.nameOpt(i,team().members[i],undefined,'替换 ')).join(''))}</div><div id="te-list"></div>`);
 function run(){
   replace=+by('target').value;
   if(!by('target').options.length){by('list').textContent='已达 10 只上限，请从候补中选择。';return}
   if(by('source').value==='box'&&window.atlasBoxNotice?.()){
     matches=[];by('list').textContent=window.atlasBoxNotice();return;
   }
   const current=team(),deck=by('source').value==='box'?getAtlasHelpers().filter(h=>!current.members.some(r=>r.uid===h.uid)):AtlasDex;
   const base=sim(current,true).totals.total;
   matches=deck.map(h=>{
     const alt=clone(current), m=newMember(h.id,h.config,h.uid,h.name);
     if(replace<0)alt.sessions[A.slot].idx.push(alt.members.push(m)-1);else alt.members[replace]=m;
     const r=sim(alt,true);
     return {...m,delta:r.totals.total-base};
   }).sort((a,b)=>b.delta-a.delta).slice(0,6);
   by('list').innerHTML=matches.map((h,i)=>`<div class="tm-row tm-candidate"><div class="tm-opts">${img(h.id,38)}${A.nameHtml(h)}</div><div class="tm-opts"><b>${h.delta>0?'+':''}${f(h.delta)}</b>${btn('choose','选用',i)}</div></div>`).join('')||'<p>盒子中暂无可用候选，可切换到图鉴。</p>';
 }
 reserve=false;by('source').onchange=by('target').onchange=run;run();
}
Object.assign(actions,{
 roster:()=>{picker(-1,true);mode='roster';list()},pick:()=>picker(-1,false),bench:()=>picker(-1,true),member:start,origin:i=>{mode=i;list()},switch:()=>picker(active,false),
 choose:i=>{
   const h=matches[i];if(h.idx!=null){
     if(reserve||replace>=0&&!line().idx.includes(replace)||replace<0&&line().idx.length>=5){start(h.idx);return}
     close();edit(()=>{if(replace<0)line().idx.push(h.idx);else line().idx[line().idx.indexOf(replace)]=h.idx},'阵容已更新');return
   }
   if(add(newMember(h.id,h.config,h.uid,h.name,h.inventory,h.startEnergy),replace,reserve))close();
 },
 rated:()=>{const {id,config}=getRating();if(add(newMember(id,config),replace,reserve))close()},
 remove:()=>{close();edit(t=>discard(t,active),'已从所有时段移除该伙伴')},
 double:()=>{if(by('member').reportValidity()&&add(editedMember(),-1,line().idx.length===5))close()},
 left:()=>move(-1),right:()=>move(1),shareone:()=>{if(by('member').reportValidity())A.shareMember(active,editedMember())},
 inspect:()=>{
   if(!by('member').reportValidity())return;
   const t=team(),v=A.periodView;
   const party=(line().idx.includes(active)?line():t.sessions.find(s=>s.idx.includes(active)))?.idx||[];
   const hb=party.filter(i=>i!==active&&A.data.members[i].active.includes('helperBonus')).length;
   const fullBag=(editing.inventory||t.env.inventory)==='full'&&E.canFullBag(dex.get(editing.id));
   close();revision={t,row:t.members[active],i:active,id:editing.id,name:editing.name,inventory:editing.inventory,uid:editing.uid,startEnergy:editing.startEnergy};
   const energy=t.env.dynamicEnergy?editing.startEnergy??t.env.startEnergy:t.env.startEnergy;
   visitRating(editing.id,{...editing.config,...props(t.env,A.fields),energy,hb,fullBag,hours:v.hours},editing.uid)
 },
 form:id=>{
   if(!by('member').reportValidity())return;
   const before=dex.get(editing.id),p=dex.get(id),c=editing.config;
   const diff=E.defaultConfig(p).evolutions-E.defaultConfig(before).evolutions;
   editing=newMember(id,{...c,evolutions:+c.evolutions+diff,skillLevel:+c.skillLevel+diff},undefined,editing.name===before.name?p.name:editing.name,editing.inventory,editing.startEnergy);member();
 },
 savebox:()=>{if(!by('member').reportValidity())return;const uid=saveAtlasHelper(editing.id,editing.config,undefined,editing.name);if(uid){close();edit(t=>t.members[active]=editedMember(uid),'已关联新存档')}},
 'foods-all':()=>{M.keys.forEach(k=>by('unlock'+k).checked=true);by('unlock1').setCustomValidity('')},
 settings:()=>environment(team().env),pull:()=>{const cfg=getRating().config;environment(env({...team().env,...props(cfg,A.fields),startEnergy:cfg.energy}))},
 push:()=>{if(!collect())return;const cur=getRating();openRating(cur.id,{...cur.config,...props(env(draft),A.fields)});close();edit(t=>t.env=env(draft),'已同步到个体评级')},
 default:()=>environment(env()),draft:recommend
});
})();
