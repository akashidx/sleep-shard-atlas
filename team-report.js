(() => {
 'use strict';
 const A=TeamUI,{tm,tabs,team,esc,f,btn,img,tint,stats,foodList,stack,rank,opt,options,clock,sim,clone}=A;
 const pane=tm('pane');
 let state='all',details=false,source='member',metric='total',who=-1,mark=12,base=0,duration=168,weekday=0;
 const table=(cols,rows)=>`<div class="tm-scroll"><table><thead><tr>${cols.map(x=>'<th>'+x+'</th>').join('')}</tr></thead><tbody>${rows.map(r=>'<tr>'+r.map(x=>'<td>'+x+'</td>').join('')+'</tr>').join('')}</tbody></table></div>`;
 A.table=table;
 // Read the existing report only. A whistle uses the visible shift and has
 // neither meals nor a 24-hour collection or Energy forecast.
 A.checkTeam=(t,slot,period,data,plan)=>{
   const checks=[],whistle=period==='whistle';
   const shifts=[slot,...(whistle?[]:t.sessions.map((_,i)=>i).filter(i=>i!==slot))];
   let vacancy,duplicate;
   for(const shift of shifts){
     const {idx}=t.sessions[shift],seen=new Set();
     if(!vacancy&&idx.length<5)vacancy={kind:'vacancy',shift,count:5-idx.length};
     for(const i of idx){
       const uid=t.members[i].uid;
       // Multiple individuals of the same species can be on one team.
       if(!uid)continue;
       if(!duplicate&&seen.has(uid))duplicate={kind:'duplicate',shift,i};
       seen.add(uid);
     }
   }
   if(vacancy)checks.push(vacancy);
   if(duplicate)checks.push(duplicate);
   if(whistle)return checks;
   const active=data.members.filter(m=>m.activeHours>0);
   if(!active.length)return checks;
   // The day period uses the weekly meal average. The Sunday period only
   // includes the last three meals. Skip deliberately disabled recipes.
   if(!['skip','fill'].includes(t.cook.mode)){
     const meals=period==='sunday'?plan.slots.slice(18):plan.slots;
     const locked=meals.find(x=>t.cook.choices[x.i]>0&&x.reason);
     if(locked)checks.push({kind:'locked',i:locked.i,reason:locked.reason});
     else{
       const supplies=new Map();
       for(const meal of meals)for(const [food,count] of meal.missing){
         if(!supplies.has(food))supplies.set(food,{kind:'supply',food,i:meal.i,count:0});
         supplies.get(food).count+=count;
       }
       const top=[...supplies.values()].sort((a,b)=>b.count-a.count)[0];
       if(top?.count>0)checks.push(top);
     }
   }
   // Only awake overflow in normal mode can be addressed by collecting
   // sooner. Never recommend changing sleep or a deliberate full-bag plan.
   const overflow=active.reduce((sum,m)=>sum+(m.inventory==='normal'?m.awake.overflowHelps:0),0);
   if(overflow>=1)checks.push({kind:'overflow',count:overflow});
   if(t.env.dynamicEnergy){
     const lows=active.map(m=>({i:m.index,hours:data.vitality.single[m.index].low})).sort((a,b)=>b.hours-a.hours);
     const peak=lows[0];
     if(peak.hours>=1)checks.push({kind:'energy',i:lows.every(x=>x.hours===peak.hours)?-1:peak.i,hours:peak.hours});
   }
   return checks.slice(0,3);
 };
 let checks=[];
 A.checkup=()=>{
   const t=team(),period=A.periodView.id;
   checks=A.checkTeam(t,A.slot,period,A.data,A.plan);
   if(!checks.length)return '';
   const name=i=>A.nameHtml(t.members[i],'b');
   const row=(item,j)=>{
     const {kind,i,count,shift}=item;
     const time=shift!=null&&t.sessions.length>1?'<time>'+clock(t.sessions[shift].at)+'</time>':'';
     let title,value,action;
     if(kind==='vacancy'){
       title='出场空位';value=time+'<b>'+count+' / 5</b>';action=t.members.length>t.sessions[shift].idx.length?'从候补选择':'添加伙伴';
     }else if(kind==='duplicate'){
       title='同一盒中伙伴重复出场';value=time+name(i);action='核对伙伴';
     }else if(kind==='locked'){
       title=item.reason;value='<b>'+esc(A.plan.slots[i].title)+'餐</b>';action='调整指定餐';
     }else if(kind==='supply'){
       title=period==='sunday'?'周日需补货':'本周需补货';
       value='<b>'+esc(KitchenData.foods[item.food])+'</b><span>×'+f(count)+'</span>';action='查看首餐缺口';
     }else if(kind==='overflow'){
       title='清醒时满包后只收树果';value='<b>≈ '+f(count,1)+'</b><span>次帮忙/日</span>';action='调整收取间隔';
     }else{
       title='每日活力不高于 40%';value=(i<0?'<b>出场伙伴人均</b>':name(i))+'<span>≈ '+f(item.hours,1)+' 小时</span>';action='查看活力曲线';
     }
     return '<button type="button" data-tm="check" data-i="'+j+'" data-check="'+kind+'"><span>'+title+'</span><span class="tm-check-value">'+value+'</span><strong>'+action+'</strong></button>';
   };
   return '<section class="tm-checkup" aria-labelledby="tm-check-title"><h4 id="tm-check-title"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="m3 6 2 2 4-4M3 16l2 2 4-4M13 6h8m-8 10h8"/></svg>队伍检查</h4><div>'+checks.map(row).join('')+'</div></section>';
 };
 A.actions.check=j=>{
   const check=checks[j];
   if(!check)return;
   const {kind,i,shift}=check;
   if(shift!=null&&shift!==A.slot)A.actions.session(shift);
   if(kind==='vacancy'){
     A.actions.pick();
     if(team().members.length>team().sessions[shift].idx.length)A.actions.origin('roster');
     return;
   }
   if(kind==='duplicate')return A.actions.member(i);
   let target;
   if(kind==='locked'||kind==='supply')target=A.focusMeal(i);
   if(kind==='overflow')target=tm('vitality').querySelector('#tv-every');
   if(kind==='energy'){
     const chart=tm('vitality'),selector='[data-focus="'+i+'"]';
     chart.querySelector('[data-trial="-1"][aria-pressed="false"]')?.click();
     chart.querySelector(selector)?.click();
     target=chart.querySelector(selector);
   }
   target?.focus({preventScroll:true});
   target?.scrollIntoView({block:'center',inline:'nearest'});
 };
 const hmin=v=>Number.isFinite(v)?Math.floor(v)+' 时 '+Math.floor(v%1*60)+' 分':'—';
 function breakdown(v,state){
   const grouped={},names=new Map();
   function add(k,n){grouped[k]=(grouped[k]||0)+n}
   for(const [i,m] of v.data.members.entries()){
     const x=state==='all'?m:m[state];
     if(source==='member'){const key=(i+1)+' · '+m.name;add(key,v.score(x));names.set(key,(i+1)+' · '+A.nameHtml(m))}
     if(source==='skill')add(m.skillName||m.p.skill,x.skillEnergy*v.n);
     if(source==='food')for(const [k,n] of Object.entries(x.ingredients))add(KitchenData.foods[k],n*AtlasEval.foodBase[k]*(1+team().env.bonus/100)*v.foodFactor);
     if(source==='berry')for(const [k,n] of Object.entries(x.berryEnergies))add(k,n*v.n);
   }
   if((source==='member'||source==='food')&&state==='all'&&v.unassigned)add('库存料理',v.unassigned);
   const entries=Object.entries(grouped).sort((a,b)=>b[1]-a[1]).filter(([,n])=>n>0);
   const total=entries.reduce((a,b)=>a+b[1],0);
   return '<div class="tm-bars">'+entries.map(([k,n],i)=>`<div><span>${names.get(k)||esc(k)}</span><i><em style="background:${tint[i%10]};width:${100*n/entries[0][1]}%"></em></i><strong>${f(n)}</strong><small>${f(n/total*100,1)}%</small></div>`).join('')+'</div>'+(entries.length?'':'<p>此分类没有直接能量贡献。</p>');
 }
 function report(){
   const v=A.periodView,whistle=v.id==='whistle',s=whistle?'all':state;
   if(whistle&&source==='skill')source='member';
   const b=v.data,a=s==='all'?b.totals:b.totals[s],n=v.n,ms=b.members.filter(m=>!whistle||m.activeHours);
   const cols=['成员',v.cooked?'折算能量':'总能量','树果','食材',...(whistle?[]:['技能触发']),'帮忙次数'];
   if(details)cols.push('树果能量','食材原值','间隔',...(whistle?['食材率']:['技能能量','协助贡献¹','活力系数','持有','满包时间','醒来有技能','平均活力','技能回复量','碎片','活动树果','活动能量','额外帮忙','满包帮忙','技能树果','技能食材','技能率','含保底技能率']));
   const rows=ms.map(m=>{
     const x=s==='all'?m:m[s];
     const r=[`<button class="tm-name" data-tm="member" data-i="${m.index}">${img(m.id,30)}${A.nameHtml(m)}</button>`,f(v.score(x)),f(n*x.berryCount,1),f(n*x.foodCount,1),...(whistle?[]:[f(n*x.skills,2)]),f(n*x.helps,1)];
     if(details){
       r.push(f(n*x.berryEnergy),f(n*x.foodEnergy),x.interval?f(x.interval,1)+' 秒':'—');
       if(whistle)r.push(f(m.foodRate,2)+'%');
       else r.push(f(n*x.skillEnergy),f(n*x.indirect),f(m.energyMultiplier,2),f(m.carry),m.inventory==='full'?'已满':m.inventory==='infinite'?'不限':hmin(m.timeToFull),f(m.wakeReady,1)+'%',f(m.energyAvg,1)+'%',f(n*x.healing,1),f(n*x.shards),f(n*x.eventBerries,1),f(n*x.eventBerryEnergy),f(n*x.extraHelps,1),f(n*x.overflowHelps,1),f(n*x.skillBerryCount,1),f(n*x.skillFoodCount,1),f(m.skillRate,2)+'%',f(m.effectiveSkillRate,2)+'%');
     }
     return r;
   });
   const extras=[['帮手奖励',b.bonuses.hb],['活力回复',b.bonuses.energy],['碎片奖励',b.bonuses.dream],['研究经验',b.bonuses.expR],['睡眠经验',b.bonuses.expSleep]].filter(([,v])=>v).map(([k,v])=>k+' ×'+v);
   const menu=v.id==='sunday'&&v.cooked?`<div class="tp-menu">${v.meals.map((x,i)=>`<div><small>${M.times[i]}餐 · 大成功 ${f(x.chance*100,1)}%</small><strong>${esc(x.r?.name||(x.filled?'散装食材':'未安排'))}</strong><span>${f(x.expected)} 能量</span></div>`).join('')}</div>`:'';
   const groups={member:'成员',berry:'树果',food:'食材'};
   if(!whistle)groups.skill='技能';
   pane.innerHTML=`<div class="tm-row">${whistle?'<h3>一次帮手哨</h3>':tabs('state',{all:'全部',awake:'清醒',asleep:'睡眠'},s)}${btn('details',details?'收起细节':'全部指标')}</div>
   <div class="tm-metrics">${stats('树果 · 颗',f(n*a.berryCount,1))}${stats('食材 · 份',f(n*a.foodCount,1))}${whistle?stats('当前出场',ms.length+' / 5'):stats('技能 · 次',f(n*a.skills,1))}${stats('帮忙 · 次',f(n*a.helps,1))}</div>
   ${whistle?'<p>树果和每档食材分别取整。计入帮手奖励，不计露营、满包、活动增量或主技能。</p>':''}
   ${menu}
   ${extras.length?'<p>同时生效上限　'+extras.join('　')+'</p>':''}
   ${rows.length?table(cols,rows):'<p>添加伙伴后即可查看产出。</p>'}
   ${v.cooked?'<p>料理能量按各成员的原料能量占比分摊。'+(v.unassigned?'当前仅使用库存或额外补给，料理能量不分摊给队员。':'')+'</p>':''}
   ${details&&!whistle?'<p>¹ 间接帮忙、技能产物与活动增量已计入树果和食材。活力、满包与醒来状态为单日参考。</p>':''}
   <div class="tm-row tm-gap"><h4>${v.label}能量贡献</h4>${tabs('group',groups,source)}</div>
   ${breakdown(v,s)}
   <details><summary>食材清单与帮忙概率</summary><div class="tm-opts">${foodList(Object.fromEntries(Object.entries(a.ingredients).map(([k,q])=>[k,n*q])))||'暂无食材'}</div>
   ${ms.map(m=>{
     const x=s==='all'?m:m[s];
     return `<h4>${A.nameHtml(m)} · 食材率 ${f(m.foodRate,2)}%${whistle?'':' · 技能率 '+f(m.skillRate,2)+'%'}</h4>`+table(['一次帮忙','数量','概率',v.label+'次数'],m.distribution.map(d=>[d.kind==='berry'?d.id:KitchenData.foods[d.id],f(d.qty,2),f(d.probability,2)+'%',f(n*(d.kind==='berry'?x.berryHelps:x.foodHelps/(m.distribution.length-1)),2)]));
   }).join('')}</details>
   ${whistle?'':`<details><summary>技能效果与估算范围</summary>${table(['成员','主技能',v.label+'触发',v.label+'扩锅','大成功加成','额外帮忙'],ms.map(m=>{
     const x=s==='all'?m:m[s];
     return [A.nameHtml(m),esc(m.skillName||m.p.skill)+' Lv.'+m.skillLevel,f(n*x.skills,2),f(n*x.pot,1),f(n*x.crit,1)+'%',f(n*x.extraHelps,1)];
   }))}<p>${(b.warnings||[]).map(esc).join('　')}</p></details>`}`;
 }
 // The team engine returns one day. Repeat cumulative counters at daily
 // boundaries while keeping instantaneous energy and skill readiness intact.
 function atHour(v,h,key='total',member=-1,dayOverride=null){
   const a=member<0?v.data:v.data.members[member],raw=member<0?a.totals:a;
   const days=Math.max(0,Math.ceil(h/24)-1),local=h-24*days;
   const lo=Math.floor(local),frac=local-lo;
   const start=a.hourly[lo],end=a.hourly[lo+1]||start;
   const sample=k=>start[k]+(end[k]-start[k])*frac;
   if(key==='energy'||key==='ready')return sample(key);
   const sum=k=>days*raw[k]+sample(k);
   if(key!=='total'||!v.cooked)return sum(key);
   let meal=0;
   if(dayOverride===null){
     for(let from=0;from<=h;from+=v.hours){
       for(const x of v.meals)if(from+x.at<=h&&from<h)meal+=x.expected;
     }
   }else{
     const times=team().env.meals;
     for(let i=0;i<Math.ceil(h/24);i++)for(let j=0;j<3;j++){
       if(24*i+times[j]<=h)meal+=A.plan.slots[((dayOverride+i)%7)*3+j].expected;
     }
   }
   const fraction=member<0?1:v.data.totals.foodEnergy?raw.foodEnergy/v.data.totals.foodEnergy:0;
   return sum('berryEnergy')+sum('skillEnergy')+meal*fraction;
 }
 let chartPeriod='';
 function forecastInputs(start,span){
   const energy=start.valueAsNumber,hours=span?span.valueAsNumber:3;
   const startOK=Number.isInteger(energy)&&energy>=0&&energy<=9999999999;
   const spanOK=Number.isInteger(hours*4)&&hours>=0&&hours<=168;
   start.setAttribute('aria-invalid',String(!startOK));
   span?.setAttribute('aria-invalid',String(!spanOK));
   return {energy,hours,startOK,spanOK};
 }
 function forecast(){
   const v=A.periodView;
   const {energy:initial,hours,startOK,spanOK}=forecastInputs(tm('base'),tm('duration'));
   if(!startOK||!spanOK){
     const name=v.id==='whistle'?'使用前已有能量':'起床时已有能量';
     tm('projection').textContent=!startOK?name+' · 0–9,999,999,999':'预测时长（小时） · 0, 0.25, 0.5, …, 168';
     return;
   }
   base=initial;duration=hours;
   const energy=base+atHour(v,duration,'total',-1,weekday<0?null:weekday);
   const r=rank(energy);
   tm('projection').innerHTML=`<b>${f(energy)}　${r.name}</b><span>${r.next?'距'+r.next+' 还差 '+f(r.remaining):''}　${v.cooked?'计入排程料理':'按食材原料'} · ${v.id==='whistle'?'使用一次帮手哨':'起床后 '+f(duration,2)+' 小时'}</span>`;
 }
 const metrics={total:'累计能量',energy:'活力',ready:'技能就绪概率',skills:'累计发动次数',helps:'累计帮忙次数',level:'等级收益'};
 function chart(){
   const v=A.periodView,b=v.data,t=team(),whistle=v.id==='whistle',week=v.id==='week';
   if(chartPeriod!==v.id){
     chartPeriod=v.id;
     mark=metric==='level'?8:v.hours;
     duration=v.hours;
     weekday=v.id==='day'?-1:v.id==='sunday'?6:0;
   }
   const available=whistle?{total:'累计能量',helps:'累计帮忙次数',level:'等级收益'}:metrics;
   if(!available[metric])metric='total';
   const lv=metric==='level',pct=['energy','ready'].includes(metric);
   if(who>=b.members.length||whistle&&who>=0&&!b.members[who].activeHours)who=-1;
   const all=who<0;
   const levels=[1,10,20,25,30,40,50,55,60,65,70,80,90,100];
   const vals=lv?levels.map(level=>{
     const copy=clone(t);for(const h of copy.members)h.config.level=level;
     const result=A.project(copy,sim(copy));
     return all?result.total:result.scores[who];
   }):Array.from({length:v.hours+1},(_,i)=>atHour(v,i,metric,who));
   const max=Math.max(pct?100:1,...vals)*1.05;
   const points=vals.map((q,i)=>[50+564*i/(vals.length-1),165-q*147/max]);
   const path=points.map(q=>q.join(',')).join(' ');
   const label=(i,short=false)=>lv?'Lv.'+levels[i]:whistle?i+' 小时':week?(i===168?'满 7 天':'周'+M.days[Math.floor(i/24)]+(short?'':' '+clock(i))):clock(i);
   const ticks=lv?[0,3,6,9,13]:week?[0,24,48,72,96,120,144,168]:whistle?[0,1,2,3]:[0,6,12,18,24];
   const sleepWidth=564*t.env.sleepHours/v.hours;
   const shadow=whistle||lv?'':Array.from({length:v.n},(_,i)=>`<rect x="${50+(i+1)*564/v.n-sleepWidth}" y="18" width="${sleepWidth}" height="147" fill="#e9edfe"/>`).join('');
   // Keep labels at a readable font size even when the graph is 220px wide.
   // Side labels and the bottom timeline are HTML so only the data is scaled.
   const sparse=week?[0,72,168]:lv?[0,6,13]:[0,12,24];
   const svg=`<div class="tp-plot">
     ${[0,1,2,3].map(i=>`<span class="tp-y" style="bottom:${i/3*100}%">${i&&max>9999?f(i/3*max/1000,1)+'k':f(i/3*max,1)}</span>`).join('')}
     <svg class="tm-curve" viewBox="50 18 564 147" preserveAspectRatio="none" role="img" aria-label="${metrics[metric]}">
     <defs><linearGradient x2="0" y2="1" id="tm-fade"><stop stop-color="#719afd" stop-opacity=".3"/><stop offset="1" stop-color="#719afd" stop-opacity=".02"/></linearGradient></defs>
     ${[0,1,2,3].map(i=>`<path d="M50 ${165-49*i}h564" stroke="#e3eaf6"/>`).join('')}
     ${shadow}
     <polygon points="50,165 ${path} 614,165" fill="url(#tm-fade)"/><polyline points="${path}" stroke="#4163d6" stroke-width="3" fill="none" stroke-linejoin="round"/>
     <line id="tm-cross" y1="17" y2="165" stroke="#5573bf" stroke-dasharray="3,4"/></svg><i id="tm-dot"></i>
     ${ticks.map(i=>`<span class="tp-x${i===0?' tp-start':i===vals.length-1?' tp-end':!whistle&&!sparse.includes(i)?' tp-minor':''}" style="left:${100*i/(vals.length-1)}%">${label(i,true)}</span>`).join('')}
   </div>`;
   pane.innerHTML=`<div class="tm-row"><h3>${lv?'全队统一等级 · '+v.label+'能量':v.label+'趋势 · '+v.hours+' 小时'}</h3>
     <div class="tm-opts"><select id="tm-metric" aria-label="报告指标">${options(available,metric)}</select>
     <select id="tm-who" aria-label="查看成员">${opt(-1,'全队'+(pct?'平均':''),who)}${b.members.filter(m=>!whistle||m.activeHours).map(m=>A.nameOpt(m.index,m,who)).join('')}</select></div></div>
     <div class="tm-chart"><strong id="tm-hover"></strong>${svg}<input aria-label="曲线取样点" id="tm-range" type="range" min="0" max="${vals.length-1}" step="1"></div>
     <p>${lv?'横轴按关键等级分段，Lv.70 以上为推演。':whistle?'按一次帮手哨的预估产量均匀展开，实际一次性领取。':'阴影为睡眠时段，技能就绪率显示收取前状态。'} ${v.cooked?'计入三餐排程，队员按原料贡献分摊。':'按食材原值计入能量。'}</p>
     <h3>卡比兽能量预测</h3>
     <div class="tm-fields"><label>${whistle?'使用前已有能量':'起床时已有能量'}<input id="tm-base" type="number" inputmode="numeric" required min="0" max="9999999999" value="${base}"></label>
     ${whistle?'':`<label>起始日<select id="tm-day">${v.id==='day'?opt(-1,'单日均值',weekday):''}${M.days.map((x,i)=>opt(i,'周'+x,weekday)).join('')}</select></label>
     <label>预测时长（小时）<input id="tm-duration" type="number" inputmode="decimal" required min="0" step=".25" max="168" value="${duration}"></label>`}</div>
     <div id="tm-projection" class="tm-live" role="status"></div>`;
   tm('metric').onchange=e=>{metric=e.target.value;mark=metric==='level'?8:v.hours;chart();tm('metric').focus({preventScroll:true})};
   tm('who').onchange=e=>{who=+e.target.value;chart();tm('who').focus({preventScroll:true})};
   const probe=i=>{
     mark=Math.max(0,Math.min(vals.length-1,i));const [x,y]=points[mark];
     tm('hover').textContent=label(mark)+'　'+metrics[metric]+'　'+f(vals[mark],2)+(pct?'%':'');
     tm('range').value=mark;
     tm('range').setAttribute('aria-valuetext',tm('hover').textContent);
     tm('dot').style.left=100*mark/(vals.length-1)+'%';tm('dot').style.top=(y-18)/147*100+'%';
     for(const k of ['x1','x2'])tm('cross').setAttribute(k,x);
   };
   const svgEl=pane.querySelector('.tm-curve');
   svgEl.onpointermove=svgEl.onpointerdown=e=>{const box=svgEl.getBoundingClientRect();probe(Math.round((e.clientX-box.left)/Math.max(1,box.width)*(vals.length-1)))};
   tm('range').oninput=e=>probe(+e.target.value);probe(mark);
   tm('base').oninput=forecast;
   if(!whistle)tm('day').onchange=e=>{weekday=+e.target.value;forecast()};
   if(!whistle)tm('duration').oninput=forecast;
   forecast();
 }
 const M=A.M;
 Object.assign(A.views,{report,chart});
 Object.assign(A.actions,{state:v=>{state=v;report()},details:()=>{details=!details;report()},group:v=>{source=v;report()}});
})();
