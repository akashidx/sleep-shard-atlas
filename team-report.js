(() => {
 'use strict';
 const A=TeamUI,{tm,tabs,team,esc,f,btn,img,tint,stats,foodList,stack,rank,opt,options,clock,sim,clone}=A;
 const pane=tm('pane');
 let state='all',details=false,source='member',metric='total',who=-1,mark=12,base=0,duration=168,weekday=0;
 const table=(cols,rows)=>`<div class="tm-scroll"><table><thead><tr>${cols.map(x=>'<th>'+x+'</th>').join('')}</tr></thead><tbody>${rows.map(r=>'<tr>'+r.map(x=>'<td>'+x+'</td>').join('')+'</tr>').join('')}</tbody></table></div>`;
 A.table=table;
 const hmin=v=>Number.isFinite(v)?Math.floor(v)+' 时 '+Math.floor(v%1*60)+' 分':'—';
 function breakdown(){
   const b=A.data, grouped={};
   function add(k,n){grouped[k]=(grouped[k]||0)+n}
   for(const [i,m]of b.members.entries()){
     const x=state==='all'?m:m[state];
     if(source==='member')add((i+1)+' · '+m.name,x.total);
     if(source==='skill')add(m.skillName||m.p.skill,x.skillEnergy);
     if(source==='food')for(const [k,n] of Object.entries(x.ingredients))add(KitchenData.foods[k],n*AtlasEval.foodBase[k]*(1+team().env.bonus/100));
     if(source==='berry')add(m.p.fruit,x.berryEnergy);
   }
   const entries=Object.entries(grouped).sort((a,b)=>b[1]-a[1]).filter(([,n])=>n>0);
   const total=entries.reduce((a,b)=>a+b[1],0);
   return '<div class="tm-bars">'+entries.map(([k,n],i)=>`<div><span>${esc(k)}</span><i><em style="background:${tint[i%10]};width:${100*n/entries[0][1]}%"></em></i><strong>${f(n*A.period)}</strong><small>${f(n/total*100,1)}%</small></div>`).join('')+'</div>'+(entries.length?'':'<p>此分类没有直接能量贡献。</p>');
 }
 function report(){
   const b=A.data,a=state==='all'?b.totals:b.totals[state],n=A.period,ms=b.members;
   const cols=['成员','原料能量','树果','食材','技能触发','帮忙次数'];
   if(details)cols.push('树果能量','食材能量','技能能量','协助贡献¹','间隔','活力系数','持有','满包时间','醒来有技能','平均活力','净回复','碎片','活动树果','活动能量','额外帮忙','满包帮忙','技能树果','技能食材','技能率','含保底技能率');
   const rows=ms.map((m,i)=>{
     const x=state==='all'?m:m[state];
     const r=[`<button class="tm-name" data-tm="member" data-i="${i}">${img(m.id,30)}${esc(m.name)}</button>`,f(n*x.total),f(n*x.berryCount,1),f(n*x.foodCount,1),f(n*x.skills,2),f(n*x.helps,1)];
     if(details)r.push(f(n*x.berryEnergy),f(n*x.foodEnergy),f(n*x.skillEnergy),f(n*x.indirect),f(x.interval,1)+' 秒',f(m.energyMultiplier,2),f(m.carry),hmin(m.timeToFull),f(m.wakeReady,1)+'%',f(m.energyAvg,1)+'%',f(n*x.healing,1),f(n*x.shards),f(n*x.eventBerries,1),f(n*x.eventBerryEnergy),f(n*x.extraHelps,1),f(n*x.overflowHelps,1),f(n*x.skillBerryCount,1),f(n*x.skillFoodCount,1),f(m.skillRate,2)+'%',f(m.effectiveSkillRate,2)+'%');
     return r;
   });
   const extras=[['帮手奖励',b.bonuses.hb],['活力回复',b.bonuses.energy],['碎片奖励',b.bonuses.dream],['研究经验',b.bonuses.expR],['睡眠经验',b.bonuses.expSleep]].filter(([,v])=>v).map(([k,v])=>k+' ×'+v);
   pane.innerHTML=`<div class="tm-row">${tabs('state',{all:'全部',awake:'清醒',asleep:'睡眠'},state)}${btn('details',details?'收起细节':'全部指标')}</div>
   <div class="tm-metrics">${stats('树果 · 颗',f(n*a.berryCount,1))}${stats('食材 · 份',f(n*a.foodCount,1))}${stats('技能 · 次',f(n*a.skills,1))}${stats('帮忙 · 次',f(n*a.helps))}</div>
   ${extras.length?'<p>同时生效上限　'+extras.join('　')+'</p>':''}
   ${rows.length?table(cols,rows):'<p>添加伙伴后即可查看产出。</p>'}
   ${details?'<p>¹ 间接帮忙、技能产物与活动增量已计入树果和食材。活力、满包与醒来状态为单日参考。横向滚动可查看全部指标。</p>':''}
   <div class="tm-row tm-gap"><h4>能量贡献</h4>${tabs('group',{member:'成员',berry:'树果',food:'食材',skill:'技能'},source)}</div>
   ${breakdown()}
   <details><summary>食材清单与帮忙概率</summary><div class="tm-opts">${foodList(Object.fromEntries(Object.entries(a.ingredients).map(([k,v])=>[k,n*v])))||'暂无食材'}</div>
   ${ms.map((m,i)=>`<h4>${esc(m.name)} · 食材率 ${f(m.foodRate,2)}% · 技能率 ${f(m.skillRate,2)}%</h4>`+table(['一次帮忙','数量','概率','日均次数'],m.distribution.map(x=>[x.kind==='berry'?x.id:KitchenData.foods[x.id],f(x.qty,2),f(x.probability,2)+'%',f(x.helps,2)]))).join('')}</details>
   <details><summary>技能效果与估算范围</summary>${table(['成员','主技能','日触发','日扩锅','大成功加成','额外帮忙'],ms.map(m=>[esc(m.name),esc(m.skillName||m.p.skill)+' Lv.'+m.skillLevel,f(m.skills,2),f(m.pot,1),f(m.crit,1)+'%',f(m.extraHelps,1)]))}<p>${(b.warnings||[]).map(esc).join('　')}</p></details>`;
 }
 function forecast(){
   const t=team(),b=A.data, days=Math.floor(duration/24),h=duration%24,lo=Math.floor(h),a=b.hourly[lo],c=b.hourly[lo+1];
   const at=k=>days*b.totals[k]+a[k]+(c[k]-a[k])*(h-lo);
   const meals=Array.from({length:Math.ceil(duration/24)},(_,day)=>t.env.meals.reduce((sum,v,i)=>sum+(day*24+v<=duration?A.plan.slots[((weekday+day)%7)*3+i].expected:0),0)).reduce((s,x)=>s+x,0);
   const energy=base+at('berryEnergy')+at('skillEnergy')+(t.cooked?meals:at('foodEnergy'));
   const r=rank(energy);
   tm('projection').innerHTML=`<b>${f(energy)}　${r.name}</b><span>${r.next?'距'+r.next+' 还差 '+f(r.remaining):''}　${t.cooked?'计入排程料理':'按食材原料'} · 起床后 ${f(duration,2)} 小时</span>`;
 }
 const metrics={total:'累计能量',energy:'活力',ready:'技能就绪概率',skills:'累计发动次数',helps:'累计帮忙次数',level:'等级收益'};
 function chart(){
   const b=A.data,t=team(),lv=metric==='level',pct=['energy','ready'].includes(metric);
   if(who>=b.members.length)who=-1;
   const all=who<0,m=all?b:b.members[who];
   const levels=[1,10,20,25,30,40,50,55,60,65,70,80,90,100];
   const vals=lv?levels.map(level=>{
     const copy=clone(t);for(const h of copy.members)h.config.level=level;
     const r=sim(copy);return (all?r.totals:r.members[who]).total;
   }):m.hourly.map(h=>h[metric]);
   const max=Math.max(pct?100:1,...vals)*1.05;
   const points=vals.map((v,i)=>[50+564*i/(vals.length-1),165-v*147/max]);
   const path=points.map(v=>v.join(',')).join(' '),label=i=>lv?'Lv.'+levels[i]:clock(i);
   const ticks=lv?[0,3,6,9,13]:[0,6,12,18,24];
   const svg=`<svg class="tm-curve" viewBox="0 0 642 197" role="img" aria-label="${metrics[metric]}">
     <defs><linearGradient x2="0" y2="1" id="tm-fade"><stop stop-color="#719afd" stop-opacity=".3"/><stop offset="1" stop-color="#719afd" stop-opacity=".02"/></linearGradient></defs>
     ${[0,1,2,3].map(i=>`<path d="M50 ${165-49*i}h564" stroke="#e3eaf6"/><text x="44" y="${169-49*i}" text-anchor="end">${max>9999?f(i/3*max/1000,1)+'k':f(i/3*max,1)}</text>`).join('')}
     ${lv?'':`<rect x="${614-t.env.sleepHours*23.5}" y="18" width="${t.env.sleepHours*23.5}" height="147" fill="#e9edfe"/>`}
     <polygon points="50,165 ${path} 614,165" fill="url(#tm-fade)"/><polyline points="${path}" stroke="#4163d6" stroke-width="3" fill="none" stroke-linejoin="round"/>
     ${ticks.map(i=>`<text x="${points[i][0]}" y="187" text-anchor="middle">${label(i)}</text>`).join('')}
     <line id="tm-cross" y1="17" y2="165" stroke="#5573bf" stroke-dasharray="3,4"/><circle id="tm-dot" fill="#3157d2" stroke="#fff" stroke-width="2" r="5"/></svg>`;
   pane.innerHTML=`<div class="tm-row"><h3>${lv?'全队统一等级 · 日能量':'24 小时趋势'}</h3>
     <div class="tm-opts"><select id="tm-metric" aria-label="报告指标">${options(metrics,metric)}</select>
     <select id="tm-who" aria-label="查看成员">${opt(-1,'全队'+(pct?'平均':''),who)}${b.members.map((v,i)=>opt(i,v.name,who)).join('')}</select></div></div>
     <div class="tm-chart"><strong id="tm-hover"></strong>${svg}<input aria-label="曲线取样点" id="tm-range" type="range" min="0" max="${vals.length-1}" step="1"></div>
     <p>${lv?'横轴按关键等级分段，Lv.70 以上为推演。各级均按原料口径。':'阴影为睡眠时段。累计能量按原料口径，技能就绪率显示收取前状态。'}</p>
     <h3>卡比兽能量预测</h3>
     <div class="tm-fields"><label>起床时已有能量<input id="tm-base" type="number" min="0" max="9999999999" value="${base}"></label><label>起始日<select id="tm-day">${M.days.map((v,i)=>opt(i,'周'+v,weekday)).join('')}</select></label><label>预测时长（小时）<input id="tm-duration" type="number" min="0" step=".25" max="168" value="${duration}"></label></div><div id="tm-projection" class="tm-live"></div>`;
   tm('metric').onchange=e=>{metric=e.target.value;mark=metric==='level'?8:12;chart()};
   tm('who').onchange=e=>{who=+e.target.value;chart()};
   const probe=i=>{
     mark=Math.max(0,Math.min(vals.length-1,i));const [x,y]=points[mark];
     tm('hover').textContent=label(mark)+'　'+metrics[metric]+'　'+f(vals[mark],2)+(pct?'%':'');
     tm('range').value=mark;tm('dot').setAttribute('cx',x);tm('dot').setAttribute('cy',y);
     for(const k of ['x1','x2'])tm('cross').setAttribute(k,x);
   };
   const svgEl=pane.querySelector('.tm-curve');
   svgEl.onpointermove=svgEl.onpointerdown=e=>{const box=svgEl.getBoundingClientRect();probe(Math.round(((e.clientX-box.left)/box.width*642-50)/564*(vals.length-1)))};
   tm('range').oninput=e=>probe(+e.target.value);probe(mark);
   tm('base').oninput=e=>{base=A.clamp(e.target.value,0,9999999999,0);forecast()};
   tm('day').onchange=e=>{weekday=+e.target.value;forecast()};
   tm('duration').oninput=e=>{duration=A.clamp(e.target.value,0,168,0);forecast()};
   forecast();
 }
 const M=A.M;
 Object.assign(A.views,{report,chart});
 Object.assign(A.actions,{state:v=>{state=v;report()},details:()=>{details=!details;report()},group:v=>{source=v;report()}});
})();
