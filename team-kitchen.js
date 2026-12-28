(() => {
 'use strict';
 const A=TeamUI,{tm,team,M,E,stats,tabs,f,edit,btn,opt,options,modal,close,foodList,actions,img}=A;
 const by=k=>document.getElementById('tk-'+k);
 const names={0:'全部类别试算',1:'咖喱与浓汤',2:'沙拉',3:'点心与饮料'};
 let section='schedule',goal=500000,from=0,banked=0,focusDay=0;
 const refocus=selector=>tm('pane').querySelector(selector)?.focus({preventScroll:true});
 function settings(){
   const c=team().cook;
   const field=(label,k,min,max,step=1)=>`<label>${label}<input type="number" name="${k}" value="${c[k]}" min="${min}" max="${max}" step="${step}" required></label>`;
   modal('料理设定',`<form id="tk-options"><div class="tm-fields">
   <label>食材供给<select name="mode">${options(M.modeLabels,c.mode)}</select></label>
   ${field('基础锅容量','cap',1,999)}${field('默认食谱等级','level',1,70)}
   ${field('活动锅容量倍率','potMult',.1,5,.05)}${field('料理能量倍率','mult',.1,5,.05)}
   ${field('初始大成功加成 %','extra',0,70,.1)}${field('平日大成功率 %','baseRate',0,100,.1)}${field('周日大成功率 %','sunRate',0,100,.1)}
   <label class="tm-check"><input type="checkbox" name="bottomless" ${c.bottomless?'checked':''}>锅容量无上限</label>
   <label class="tm-check"><input type="checkbox" name="fill" ${c.fill?'checked':''}>空位填入剩余食材</label></div>
   <details><summary>初始库存</summary>${btn('pull-food','读取料理规划的背包')}<p id="tk-stock-status" role="status"></p><div class="tm-fields">${M.keys.map(k=>`<label>${KitchenData.foods[k]}<input name="food${k}" type="number" min="0" max="99999" value="${c.inventory[k]}" required></label>`).join('')}</div></details>
   <details><summary>指定各食谱等级</summary><p>留空沿用默认等级。本周可用食谱按类别筛选。</p><div class="tm-fields">${KitchenData.recipes.filter(r=>!c.type||r.type===c.type).map(r=>`<label>${r.name}<input name="lv${r.id}" type="number" min="1" max="70" value="${c.levels[r.id]||''}" placeholder="默认等级"></label>`).join('')}</div></details>
   <div class="tm-foot tm-opts">${btn('close','取消')}<button class="tm-primary" type="submit">应用设定</button></div></form>`);
   window.AtlasProductionEvent?.dishField(by('options').elements.mult);
   by('options').addEventListener('invalid',e=>{
     const group=e.target.closest('details');
     if(group)group.open=true;
   },true);
   by('options').onsubmit=e=>{
     e.preventDefault();const vals=Object.fromEntries(new FormData(e.target));
     close();edit(t=>{
       const next={...t.cook,...vals,inventory:{},levels:{...t.cook.levels},bottomless:!!vals.bottomless,fill:!!vals.fill};
       for(const k of M.keys)next.inventory[k]=+vals['food'+k];
       for(const k in vals)if(/^lv\d+$/.test(k))next.levels[k.slice(2)]=+vals[k];
       t.cook=M.normalize(next);
     },'已更新料理设定');
     refocus('[data-tm="meal-settings"]');
   };
 }
 function pullFood(){
   const message=by('stock-status');
   try{
     const stock=JSON.parse(localStorage.getItem('sleep-atlas.kitchen.v1'))?.inventory;
     if(!stock||typeof stock!=='object'||Array.isArray(stock)||!Object.keys(stock).length||
        Object.entries(stock).some(([id,n])=>!M.keys.includes(id)||!Number.isInteger(n)||n<0||n>99999)){
       message.textContent='没有可导入的背包数据，已保留原数量。';return;
     }
     for(const k of M.keys)by('options').elements['food'+k].value=stock[k]??0;
     message.textContent='已读取背包，应用设定后生效。';
   }catch{message.textContent='没有可导入的背包数据，已保留原数量。'}
 }
 function mealNeeds(slot){
   const missing=slot.unmet||slot.missing;
   if(!missing.length)return '';
   const amounts={};
   // Extra filler can use the same ingredient as the recipe itself.
   for(const [food,n] of missing)amounts[food]=(amounts[food]||0)+n;
   const label=slot.unmet?'未做成 · 查看缺口':'已计入 · 查看补货';
   return '<details class="tk-needs"><summary>'+label+'</summary><div>'+foodList(amounts)+'</div>'+
      (slot.unmet?'<small>仅按这餐开始时的可用食材计算。未扣库存，也未计入能量。</small>':'')+'</details>';
 }
 function mealCell(c,choices,x){
   const id=c.choices[x.i],chosen=M.menu.get(id);
   const title=x.r?.name||(x.filled?'散装填充':'未安排');
   const label=chosen?chosen.name+' · '+chosen.size:id===-1?'跳过':'自动 · '+title;
   const unavailable=chosen&&c.type&&chosen.type!==c.type?opt(id,label,id):'';
   const reason=x.reason+(x.reason==='锅容量不足'?' · '+f(x.capacity)+' / '+f(chosen.size):'');
   const outcome=x.plain?f(x.expected)+' 能量 · '+f(x.chance*100,1)+'% 大成功':'';
   const missing=!!x.reason||!!x.missing.length;
   return `<td data-time="${M.times[x.i%3]}餐"${missing?' class="tk-attention"':''}>
     <label class="tk-picker"><span aria-hidden="true">${A.esc(label)}</span>
     <select aria-label="${x.title}餐" data-meal="${x.i}" aria-describedby="tk-result-${x.i}">${opt(0,id?'自动':'自动 · '+title,id)}${opt(-1,'跳过',id)}${unavailable}${choices.map(r=>opt(r.id,r.name+' · '+r.size,id)).join('')}</select></label>
     <small id="tk-result-${x.i}">${[reason,outcome].filter(Boolean).join(' · ')||'—'}</small>${mealNeeds(x)}</td>`;
 }
 function schedule(c,p){
   const choices=[...p.coverage].sort((a,b)=>a.size-b.size);
   return `<div class="tm-row">${btn('autofill','重新推荐')}${btn('freeze','锁定本周菜单')}${btn('pack','送到料理规划')}</div>
   <div id="tk-days">${M.days.map((d,i)=>`<button data-tm="mealDay" aria-label="周${d}" aria-pressed="${i===focusDay}" data-i="${i}">${d}</button>`).join('')}</div>
   <div class="tm-scroll"><table class="tk-table"><thead><tr><th>周</th><th>早餐</th><th>午餐</th><th>晚餐</th></tr></thead><tbody>${M.days.map((d,i)=>'<tr class="'+(focusDay===i?'tk-today':'')+'"><th>'+d+'</th>'+p.slots.slice(i*3,i*3+3).map(x=>mealCell(c,choices,x)).join('')+'</tr>').join('')}</tbody></table></div>
    <p>自动排程会为后续餐次保留食材。手动指定某餐即可锁定，缺食材时可在设定中开启补货。当前食材供给方式为「${M.modeLabels[c.mode]}」。</p>`;
 }
 A.focusMeal=i=>{
   section='schedule';focusDay=Math.floor(i/3);A.go('cook');
   const target=tm('pane').querySelector('[data-meal="'+i+'"]');
   const needs=target?.closest('td').querySelector('.tk-needs');
   if(needs)needs.open=true;
   return target;
 };
 function mealSummary(view,p,c){
   const blocked=['skip','fill'].includes(c.mode)?[]:p.slots.filter(x=>x.reason);
   const label=view.id==='day'?'日均料理能量':view.id==='sunday'?'周日料理能量':'一周料理能量';
   const basis=view.id==='whistle'?'':view.cooked?
     '<span>'+label+' <b>'+f(view.meal)+'</b> · 已计入汇总</span>':'<span>当前汇总按食材原料计算。</span>';
   const warning=blocked.length?
     '<div class="tk-gaps"><span>未做成的指定餐次 <b>'+blocked.length+'</b></span>'+
       btn('mealIssue',blocked[0].title+'餐 · 调整指定餐',blocked[0].i)+'</div>':'';
   return '<div class="tk-status" role="status">'+basis+warning+'</div>';
 }
 function render(){
   const t=team(),c=window.AtlasProductionEvent?.meals(t.cook)||t.cook,p=A.plan,a=A.data.totals,cap=i=>c.bottomless?'不限':f(p.cap(i)), ingredients=p.rawSpent*p.area;
   const shortage=Object.fromEntries(p.short.map((n,i)=>[i+1,n]).filter(([,n])=>n>0));
   let html=`<div class="tm-row"><select id="tk-type" aria-label="料理类型">${options(names,c.type)}</select><div class="tm-opts">${btn('meal-settings','料理设定')}${A.periodView.id==='whistle'?'<small>帮手哨不计料理</small>':btn('basis',A.periodView.cooked?'改用食材原料':'将料理计入汇总','',A.periodView.cooked?'tm-primary':'')}</div></div>
   ${mealSummary(A.periodView,p,c)}
   <div class="tm-metrics">${stats('一周料理能量',f(p.mean))}${stats('安排餐次',p.mealCount+' / 21')}${stats('平日 / 周日锅量',cap(0)+' / '+cap(18))}${stats('原料增值',ingredients?'× '+f(p.mean/ingredients,2):'—')}</div>
   ${Object.keys(shortage).length?'<p>另需补充</p><div class="tm-opts">'+foodList(shortage)+'</div>':''}
   ${tabs('culinary',{schedule:'21 餐',coverage:'食谱覆盖',stock:'食材收支',crit:'大成功与锅量'},section)}<div class="tk-body">`;
   if(section==='schedule')html+=schedule(c,p);
   if(section==='coverage'){
     html+='<p>按一周总库存计算单独连续制作同一道菜的上限，未扣除其他料理用量。</p>';
     html+=A.table(['食谱','最多可做','锅量','等级','单餐能量¹','连续 21 餐缺口'],p.coverage.map(r=>[btn('repeat',r.name,r.id),r.servings+' / 21',r.size,c.levels[r.id]||c.level,f(r.base*p.area*c.mult),r.missing.map(([k,n])=>KitchenData.foods[k]+' '+n).join('，')||'无']));
     html+='<p>¹ 未加填充与大成功。点选食谱可尝试连续排入 21 餐。</p>';
   }
   if(section==='stock'){
     const value={};
     for(const x of p.slots){
       const raw=x.items.reduce((n,[k,q])=>n+q*E.foodBase[k],0);
       if(!raw)continue;
       for(const [k,q] of x.items)value[k]=(value[k]||0)+q*E.foodBase[k]*x.expected/raw;
     }
     html+='<p>按每餐原料能量占比分配预期料理能量。倍率包含食谱、活动与大成功，使用量含背包与补货。</p>'+A.table(['食材','背包','周产出','使用','外部补给','剩余','周产原料能量','投入后的料理能量','投入倍率'],M.keys.map((k,i)=>[`<span class="tm-food">${img(k,22,'food')}${KitchenData.foods[k]}</span>`,p.stock[i],f(p.room[i]*21,1),p.used[i],p.short[i],f(Math.max(0,p.left[i]),1),f(p.room[i]*21*E.foodBase[k]*p.area),f(value[k]||0),p.used[i]?'×'+f(value[k]/(p.used[i]*E.foodBase[k]*p.area),2):'—']));
   }
   if(section==='crit'){
     const slots=p.slots.slice(from),dist=M.distribution({slots},a,c.extra);
     html+=`<div class="tm-fields"><label>下一餐<select id="tk-from">${p.slots.map(x=>opt(x.i,x.title+'餐',from)).join('')}</select></label><label>已有料理能量<input id="tk-banked" type="number" inputmode="numeric" required value="${banked}" min="0"></label><label>本周料理目标能量<input type="number" inputmode="numeric" required id="tk-goal" value="${goal}" min="0"></label></div><div class="tm-live"><b id="tk-chance" role="status"></b><span>剩余餐次 ${slots.length}</span><span>有效餐次 ${slots.filter(x=>x.plain).length}</span></div>`;
     html+=`<p>基础锅 ${c.cap}，活动 ×${c.potMult}，露营 ×${t.env.camp?1.5:1}，技能日增 ${f(a.pot,1)} 格。每周总容量 ${c.bottomless?'不限':f(p.slots.reduce((s,x)=>s+x.capacity,0))}。</p><p>技能预计每天增加 ${f(a.crit,1)} 个百分点。大成功后清空额外加成。按剩余菜单模拟 4,096 次，沿用设定里的起始加成。</p>
       <div class="tm-metrics">${stats('剩余能量 P10',f(dist[409]))}${stats('中位 · P50',f(dist[2048]))}${stats('偏高 · P90',f(dist[3686]))}${stats('平均增益',dist[4095]?'×'+f(dist.reduce((s,x)=>s+x,0)/4096/slots.reduce((s,x)=>s+x.plain,0),2):'—')}</div>
       <h4>整周大成功率</h4><p>${[['全周',p.slots],['平日',p.slots.slice(0,18)],['周日',p.slots.slice(18)]].map(([title,list])=>{const used=list.filter(x=>x.plain);return title+' '+(used.length?f(used.reduce((s,x)=>s+x.chance,0)*100/used.length,1)+'%':'—')}).join('　')}　预计 ${f(p.slots.reduce((s,x)=>s+x.chance,0),2)} 次</p>`;
     html+=A.table(['餐次','能量','大成功率','期望能量','填充'],p.slots.map(x=>[x.title+'餐',f(x.plain),f(x.chance*100,2)+'%',f(x.expected),x.filled]));
     A.distribution=dist;
   }
   tm('pane').innerHTML=html+'</div>';
   by('type').onchange=e=>{edit(t=>{t.cook.type=+e.target.value;t.cook.choices.fill(0)},'已按新类别重新安排');refocus('#tk-type')};
   for(const input of tm('pane').querySelectorAll('[data-meal]'))input.onchange=()=>{
     const wrap=input.closest('.tm-scroll'),{scrollLeft,scrollTop}=wrap,slot=+input.dataset.meal;
     const top=input.getBoundingClientRect().top;
     edit(t=>t.cook.choices[slot]=+input.value);
     const box=tm('pane').querySelector('.tm-scroll');box.scrollLeft=scrollLeft;box.scrollTop=scrollTop;
     const next=tm('pane').querySelector('[data-meal="'+slot+'"]');
     next.focus({preventScroll:true});
     window.scrollBy({top:next.getBoundingClientRect().top-top,behavior:'instant'});
   };
   if(by('goal')){
     by('from').onchange=e=>{from=+e.target.value;render();refocus('#tk-from')};
     const chance=()=>{
       const fields=[by('banked'),by('goal')];
       const valid=fields.map(x=>Number.isSafeInteger(x.valueAsNumber)&&x.valueAsNumber>=0);
       fields.forEach((field,i)=>field.setAttribute('aria-invalid',String(!valid[i])));
       if(!valid.every(Boolean)){by('chance').textContent='请输入有效的非负整数能量。';return}
       [banked,goal]=fields.map(x=>x.valueAsNumber);
       by('chance').textContent='达标概率 '+f(A.distribution.filter(v=>v+banked>=goal).length/40.96,2)+'%';
     };
     by('goal').oninput=by('banked').oninput=chance;chance();
   }
 }
 Object.assign(actions,{
 mealDay:i=>{focusDay=+i;render();refocus('#tk-days [aria-pressed=true]')},
 mealIssue:i=>{
   const input=A.focusMeal(+i);
   input?.focus({preventScroll:true});input?.scrollIntoView({block:'center',inline:'nearest'});
 },
 'meal-settings':settings,culinary:v=>{section=v;render();refocus('[data-tm=culinary][aria-pressed=true]')},
 'pull-food':pullFood,
 repeat:i=>{section='schedule';edit(t=>t.cook.choices.fill(+i),'已指定本周食谱')},autofill:()=>{edit(t=>t.cook.choices.fill(0),'已重新推荐 21 餐');refocus('[data-tm=autofill]')},
 freeze:()=>{edit(t=>t.cook.choices=M.lockSchedule(t.cook,A.plan),'已锁定食谱');refocus('[data-tm=freeze]')},
 pack:()=>{
   const ids=A.plan.slots.filter(x=>x.r).map(x=>x.r.id);
   if(!ids.length)return A.toast('还没有可同步的食谱。');
   modal('同步备餐清单',`<p>用这 ${ids.length} 餐替换「料理规划」原有的备餐清单。保留背包和锅量，不计散装填充。</p><div class="tm-opts">${btn('close','取消')}${btn('yespack','替换清单','','tm-primary')}</div>`);
 },yespack:()=>{close();const ids=A.plan.slots.filter(x=>x.r).map(x=>x.r.id);AtlasBoot.run('catalog',()=>{const saved=window.applyTeamPlan(ids);A.toast(saved?'已送到料理规划。':'清单已在本页更新，本地保存失败。')})}});
 A.views.cook=render;
})();
