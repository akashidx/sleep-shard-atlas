// The 24-hour report stays on its own time scale in week and Sunday views.
(() => {
 'use strict';
 const A=TeamUI,{tm,team,clock,f,esc,img}=A,root=tm('vitality');
 const find=id=>root.querySelector('#tv-'+id);
 const labels={start:'起床',before:'结算前',meal:'用餐后',collect:'收取后',bed:'睡前收取后',shift:'换班后',preWake:'次晨醒前',wake:'睡眠回复后',morning:'次晨收取后',tick:''};
 const icon=path=>`<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.85" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${path}</svg>`;
 const pulse=icon('<path d="M2 12h5l3-9 4 18 3-9h5"/>');
 const sun=icon('<circle cx="12" cy="12" r="4"/><path d="M12 2v2m0 16v2M2 12h2m16 0h2M5 5l1 1m12 12 1 1M5 19l1-1M18 6l1-1"/>');
 const moon=icon('<path d="M20.5 14.5A9 9 0 0 1 9.5 3.4a9 9 0 1 0 11 11.1Z"/><path d="M17 3v6m-3-3h6"/>');
 const colors=['#435cda','#058273','#cf6b16','#8853c4','#ca4770','#228cb6','#a25034','#657927','#ad48a7','#486068'];
 const mins=h=>Math.round(h*60);
 const length=m=>(Math.floor(m/60)?Math.floor(m/60)+' 小时':'')+(m%60?' '+(m%60)+' 分钟':m?'':'0 分钟');
 const pct=x=>x==null?'候补':f(x,1)+'%';
 const minute=s=>{const [h,m]=s.split(':').map(Number);return 60*h+m};
 const color=i=>i<0?'#3055ca':colors[i];
 let previous,current,who=-1,trial=-1,focusTime=null,focusKind=null,lastTeam;
 function display(){
   const data=A.data,t=team(),env=t.env,whistle=A.periodView.id==='whistle';
   root.hidden=whistle;
   if(whistle||data===previous)return;
   previous=data;
   if(lastTeam!==t){who=-1;trial=-1;lastTeam=t;focusTime=null}
   const {vitality:v}=data,order=[...new Set(t.sessions.flatMap(s=>s.idx))];
   const members=data.members.map(m=>{
     if(!data.members.some(x=>x!==m&&x.activeHours>0&&x.name===m.name))return m;
     const slot=order.indexOf(m.index);
     return slot<0?m:{...m,originalName:m.name,name:'①②③④⑤⑥⑦⑧⑨⑩'[slot]+' '+m.name};
   });
   const active=members.filter(m=>m.activeHours>0);
   const hasPulse=active.some(m=>m.skillName==='治愈波动（活力疗愈S）')||v.visits.some(e=>e.pulses>0);
   if(!active.length){root.innerHTML='<h3>全天活力曲线</h3><p>先让至少一位伙伴出场，就能查看从起床到次晨的活力。</p>';return}
   if(!active.some(m=>m.index===who))who=-1;
   if(!env.dynamicEnergy)trial=-1;
   const every=mins(env.checkHours),bed=clock(24-env.sleepHours),wake=clock(0);
   const recipients=v.single.reduce((s,r)=>s+r.hits,0);
   const hasSingle=recipients>0||active.some(m=>/活力疗愈S|负电|月光/.test(m.skillName));
   root.innerHTML=`<div class="tv-head"><h3 id="tv-title">${pulse}全天活力曲线</h3>
    <div id="tv-mode"></div></div>
    <div class="tv-grid">
     <form id="tv-form">
       <div class="tv-times"><label>${sun}起床<input type="time" id="tv-wake" required value="${wake}"></label>
       <label>${moon}入睡<input type="time" id="tv-bed" required value="${bed}"></label></div>
       <div id="tv-length"></div>
       <label for="tv-every">清醒时每隔多久上线收取</label>
       <div class="tv-presets">${[30,60,120,180].map(m=>`<button type="button" data-minutes="${m}">${m===30?'30 分':(m/60)+' 小时'}</button>`).join('')}</div>
       <div class="tv-custom"><label><input id="tv-every" type="number" required inputmode="numeric" min="15" max="1440" step="1" value="${every}">分钟</label><button class="tm-primary" type="submit">更新曲线</button></div>
       <div class="tv-hint" id="tv-plan"></div>
       ${env.dynamicEnergy?'':`<button class="tv-switch" data-tm="tvDynamic" type="button">当前活力固定 · 改用动态模拟</button>`}
     </form>
     <div class="tv-main">
       <div id="tv-roster" class="tv-roster"></div>
       <div id="tv-plot"></div>
       <div id="tv-detail"></div>
     </div>
    </div>
    <div id="tv-stats"></div>
    <div id="tv-range-note"></div><div id="tv-history"></div>
    ${hasSingle&&env.dynamicEnergy?singleReport(active,v,recipients,hasPulse):''}
    <details class="tv-help"><summary>单奶怎么选人？查看活力与收取规则</summary>
      <p><b>单奶选人</b>　普通活力疗愈 S 可以选中自己。<a href="https://www.pokemonsleep.net/zh/news/333233323437383534383636393233353231/" target="_blank" rel="noopener noreferrer">官方说明</a>确认偏向活力最低者。按<a href="https://wikiwiki.jp/poke_sleep/検証/げんきエールの対象" target="_blank" rel="noopener noreferrer">社区待验证假说</a>，五人中唯一最低者约有 70% 机会被选，其他各约 7.5%。模型把 62.5% 分给并列最低者，其余 37.5% 全员均分。每次只回一人，双发时按回复后的活力重选。</p>
      <p><b>特殊技能</b>　蹭蹭脸颊只给受疗者判定额外发动，每名队员在同一批最多获得一次，不继续连锁。月光先自疗，按 45% 估计额外单奶。负电需要另一位正电或负电伙伴。上述额外单奶按均匀随机估算。<a href="https://www.pokemonsleep.net/zh/news/333831353535333734393439343030353833/" target="_blank" rel="noopener noreferrer">拉帝亚斯的治愈波动</a>每次选两位不同伙伴，计 1 次发动、2 人次受疗。具体权重未公开，按不重复的等概率抽取估算。拉帝欧斯的搭档加成影响额外帮忙次数。</p>
      <p><b>活力与效率</b>　动态模式从起床收取后的设定值出发。上场每 10 分钟减 1，睡觉也消耗，实际回复后重新计时。活力超过 80% 时帮忙最快。餐食按当前活力回复 1–9 点，技能受目标性格影响，最高 150%。在伙伴卡片可单独设起始活力。</p>
      <p><b>收取与睡眠</b>　从起床起每隔设定时间收取，睡前、清醒换班时额外收取，重合只算一次。用餐不自动收取。白天换班和三餐沿用起床后偏移，睡着后暂停定时收取。次晨按成人单段睡眠估算 ${v.score} 分，先结算睡眠回复，再发动夜间蓄积。睡眠回复以 100% 为上限，持有活力回复奖励的伙伴本人为 105%，每层按全队回复量 +14% 估算。</p>
      <p><b>蓄积与误差</b>　普通伙伴至多存 1 次，技能与全能专长 2 次。正常背包按平均掉落估算容量，刚满后最多另计 4 次技能判定。始终满包无常规触发。动态模式按技能率和保底设置模拟，初始保底进度抽样，同批收取顺序随机。未公开的日内概率调整无法精确还原。周报沿用同一日程。<a href="https://wikiwiki.jp/poke_sleep/げんき" target="_blank" rel="noopener noreferrer">活力资料</a> · <a href="https://wikiwiki.jp/poke_sleep/メインスキル" target="_blank" rel="noopener noreferrer">主技能资料</a></p>
    </details>`;
   const form=find('form'),period=find('every');
   function duration(){
     const d=(minute(find('wake').value)-minute(find('bed').value)+1440)%1440;
     return d===0&&env.sleepHours===24?1440:d;
   }
   function draft(){
     const n=duration(),valid=Number.isFinite(n);
     find('length').textContent=valid?'睡眠 '+length(n)+'  ·  清醒 '+length(1440-n):'请填写完整作息';
     const changed=bed!==find('bed').value||wake!==find('wake').value||+period.value!==every;
     for(const b of form.querySelectorAll('[data-minutes]'))b.setAttribute('aria-pressed',String(+b.dataset.minutes===+period.value));
     find('plan').textContent=changed?'更新后会保存作息，并重算队伍产出。':'睡前收取，睡眠期间暂停，次晨结算。';
   }
   form.oninput=draft;
   form.onclick=e=>{if(e.target.dataset.minutes){period.value=e.target.dataset.minutes;draft()}};
   form.onsubmit=e=>{
     e.preventDefault();
     const sleep=duration()/60,wakeTime=minute(find('wake').value)/60,check=+period.value/60;
     focusTime=null;
     A.edit(a=>{a.env=A.env({...a.env,wake:wakeTime,sleepHours:sleep,checkHours:check})},'已更新全天活力与队伍产出');
     find('form')?.querySelector('[type=submit]')?.focus({preventScroll:true});
   };
   draft();
   current={members,v,active,env,hasPulse};
   draw();
 }
 const isTargeted=a=>a.single||a.pulse;
 // A pulse can be stored twice in the same collection. Group by activation,
 // never by time, caster, or target name.
 function casts(events){
   const groups=[],byId=new Map();
   for(const a of events){
     if(!isTargeted(a))continue;
     let g=a.pulse&&byId.get(a.pulse);
     if(!g){
       g={from:a.from,pulse:a.pulse,targets:[]};
       groups.push(g);
       if(a.pulse)byId.set(a.pulse,g);
     }
     g.targets.push(a);
   }
   return groups;
 }
 const count=x=>x>0&&x<.005?'&lt;0.01':f(x,2);
 function singleReport(active,v,total,hasPulse){
   const lost=v.single.reduce((n,x)=>n+x.waste,0);
   const singles=v.visits.reduce((n,x)=>n+x.singles,0),pulses=v.visits.reduce((n,x)=>n+x.pulses,0);
   const title=hasPulse?'单奶与治愈波动':'单奶去向';
   const split=hasPulse?`<div class="tv-cast-summary">
     <span>治愈波动 <b>${count(pulses)} 次</b></span>
     ${singles?`<span>单目标回复 <b>${count(singles)} 次</b></span>`:''}
     <span>受疗合计 <b>${count(total)} 人次</b></span>
   </div>`:'';
   return `<details id="tv-single" open><summary>${title} <span>日均发动 ${count(singles+pulses)} 次 · 溢出 ${f(lost,1)} 点</span></summary>
    ${split}
    <div class="tv-targets">${active.map(m=>{
      const r=v.single[m.index];
      return `<div style="--member:${color(m.index)}"><div>${img(m.id,29)}${A.nameHtml(m,'b')}</div>
        <i><i style="width:${total?100*r.hits/total:0}%"></i></i>
        <strong>受疗 ${count(r.hits)} 次</strong><span>实回 ${f(r.received,1)} 点</span><small>没被选中 ${pct(r.missed*100)}</small></div>`;
    }).join('')}</div>
    <div class="tv-hint">${hasPulse?'治愈波动每次选两只不同的伙伴，单独出场时只选一只。':''}按 ${v.size} 次模拟取日均值，含次晨收取。色条表示受疗人次占比，不含全队回复和仅对自身生效的回复。${total?'':'当前配置未触发这类回复。'}</div>
   </details>`;
 }
 function draw(){
   const {members,v,active,env,hasPulse}=current,pts=v.points;
   const j=who===-1?members.length:who,focus=members[who],ink=color(who);
   const value=(pt,k=j)=>pt?(trial<0?pt.values:pt.trials[trial])[k]:null;
   const x=t=>t*100/1440,y=e=>100-e/1.5;
   const position=(t,e)=>x(t).toFixed(3)+' '+y(e).toFixed(3);
   const bed=pts.find(p=>p.kind==='bed')||(v.awake===1440?pts.at(-1):pts[0]);
   const before=pts.find(p=>p.kind==='preWake');
   const end=pts.at(-1);
   const dynamic=env.dynamicEnergy;
   find('mode').innerHTML=dynamic?`<div class="tm-switch"><button type="button" data-trial="-1" aria-pressed="${trial<0}">平均走势</button><button type="button" data-trial="${trial<0?0:(trial+1)%v.preview}" aria-pressed="${trial>=0}">${trial<0?'模拟一天':'换一天 ↻'}</button></div>`:'<small>固定活力</small>';
   const options=[{index:-1,name:'全队'},...active];
   find('roster').innerHTML=options.map(m=>`<button type="button" data-focus="${m.index}" style="--member:${color(m.index)}" aria-pressed="${who===m.index}">${m.index<0?'':img(m.id,25)}${m.index<0?'<span>全队</span>':A.nameHtml(m)}</button>`).join('');
   function path(k){
     let d='',open=false;
     for(const p of pts){
       const e=value(p,k);
       if(e==null){open=false;continue}
       d+=(open?'L':'M')+position(p.t,e);open=true;
     }
     return d;
   }
   const line=path(j);
   const full=pts.every(p=>value(p)!=null);
   const ticks=[0,6,12,18,24];
   const markers=v.visits.filter(p=>p.t<1440);
   const marks=markers;
   find('plot').innerHTML=`<div class="tv-legend" style="--tone:${ink}"><span><i></i>${trial<0?(dynamic?'均值 · '+v.size+' 次':'固定值'):'单日样本 '+(trial+1)}</span><span class="tv-night">${moon}睡眠</span><span class="tv-visit">收取</span><span class="tv-meal">用餐</span></div>
   <div class="tv-graph" style="--tone:${ink}">
     <div class="tv-sleep" style="left:${x(v.awake)}%">${v.awake<1100?moon+' '+length(1440-Math.round(v.awake)):''}</div>
     ${[0,40,80,100,150].map(n=>`<div class="tv-gridline tv-l${n}" style="top:${y(n)}%"><span>${n}%</span></div>`).join('')}
     <svg class="tv-svg" viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden="true">
       <defs><linearGradient id="tv-shade" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="${ink}" stop-opacity=".25"/><stop offset="1" stop-color="${ink}" stop-opacity="0"/></linearGradient></defs>
       ${full?`<path d="${line}L100 100L0 100Z" fill="url(#tv-shade)"/>`:''}
       ${marks.map(p=>`<path d="M${x(p.t)} 0V100" class="tv-dash"/>`).join('')}
       ${who>=0?`<path class="tv-ref" d="${path(members.length)}"/>`:''}
       <path d="${line}" class="tv-line" stroke="${ink}"/>
     </svg>
     ${marks.map(p=>`<i class="tv-vmark" style="left:${x(p.t)}%"></i>`).join('')}
     ${pts.filter(p=>p.kind==='meal').map(p=>`<i class="tv-mmark" style="left:${x(p.t)}%"></i>`).join('')}
     ${ticks.map(h=>`<span class="tv-tick tv-t${h}" style="left:${100*h/24}%">${clock(h)}</span>`).join('')}
     <i id="tv-cursor"><i></i></i>
     <div tabindex="0" id="tv-touch" role="slider" aria-label="查看各时刻活力" aria-valuemin="0" aria-valuemax="${pts.length-1}"></div>
   </div>`;
   const high=focus?v.single[who].high:v.single.reduce((s,r)=>s+r.high,0)/active.length;
   const low=focus?v.single[who].low:v.single.reduce((s,r)=>s+r.low,0)/active.length;
   find('range-note').innerHTML=(focus?A.nameHtml(focus):'出场伙伴人均')+' · 日均高于 80% 共 '+length(mins(high))+'，不高于 40% 共 '+length(mins(low));
   const history=find('history');
   const open=history.querySelector('details')?.open;
   const rows=trial<0?[]:v.visits.flatMap(q=>casts(q.logs[trial]).map(cast=>{
     const n=pts.findIndex(p=>p.t===q.t&&['collect','morning','bed'].includes(p.kind));
     const label=q.t===1440?'次晨 ':q.t===v.awake?'睡前 ':'';
     const source=A.nameHtml(members[cast.from]);
     return `<button type="button" data-probe="${n}"><time>${label}${clock(q.t/60)}</time>
      <span>${source} · ${cast.pulse?'治愈波动':'单奶'}</span>
      <span class="tv-recipients">${cast.targets.map(a=>`<span>→ ${A.nameHtml(members[a.to])} <b>${pct(a.fromEnergy)} → ${pct(a.fromEnergy+a.gain)}${a.waste>0.01?' · 溢出 '+f(a.waste,1):''}</b></span>`).join('')}</span></button>`;
   }));
   history.innerHTML=trial<0||!targetedAvailable(v)?'':`<details ${open?'open':''}><summary>单日样本 ${trial+1} · ${hasPulse?'单奶与治愈波动':'单奶记录'}（${rows.length} 次发动）</summary>
     ${rows.join('')||'<p>本次模拟没有这类回复，试试换一天。</p>'}</details>`;
   history.onclick=e=>{
     const b=e.target.closest('[data-probe]');
     if(b){probe(+b.dataset.probe);target.focus({preventScroll:true});target.scrollIntoView({block:'center',behavior:'instant'})}
   };
   const detail=find('detail');
   detail.innerHTML=`<div class="tv-probe">
    <button id="tv-prev" type="button" aria-label="上个事件">‹</button><div id="tv-read" aria-live="polite"></div>
    <button id="tv-next" type="button" aria-label="下个事件">›</button>
    </div><div id="tv-values"></div><div id="tv-log"></div>`;
   const stats=[['起床',pts[0]],['入睡',bed],['次晨醒前',before],['次晨收取后',end]];
   find('stats').innerHTML=stats.map(([label,p])=>`<button type="button" data-at="${pts.indexOf(p)}"><span>${label}</span><b>${pct(value(p))}</b></button>`).join('');
   const target=find('touch'),cursor=find('cursor');
   let index;
   const eventIdx=pts.flatMap((p,i)=>p.kind==='tick'||p.kind==='before'?[]:[i]);
   function probe(n){
     n=Math.min(pts.length-1,Math.max(0,n));
     if(n===index)return;
     index=n;
     const p=pts[n],e=value(p);
     focusTime=p.t;focusKind=p.kind;
     cursor.style.left=x(p.t)+'%';cursor.firstElementChild.hidden=e==null;
     cursor.firstElementChild.style.top=y(e)+'%';
     const time=clock(p.t/60),label=labels[p.kind];
     target.setAttribute('aria-valuenow',n);
     target.setAttribute('aria-valuetext',time+' '+label+' '+pct(e));
     find('read').innerHTML=`<b>${time}</b> <span>${label||'活力'}</span> <strong style="color:${ink}">${pct(e)}</strong>`;
     find('prev').disabled=!n;find('next').disabled=n===pts.length-1;
     find('values').innerHTML=active.filter(m=>value(p,m.index)!=null).map(m=>`<span${A.nameLock(m)} title="${esc(m.name)}">${img(m.id,23)}${pct(value(p,m.index))}</span>`).join('');
     const event=v.visits.find(q=>q.t===p.t&&['bed','collect','morning'].includes(p.kind));
     let note=focus?'虚线为全队平均活力。':'轻点曲线或用左右箭头查看收取与回复。';
     if(event&&trial>=0){
       const list=casts(event.logs[trial]);
       note=list.length?list.map(c=>`<span>${A.nameHtml(members[c.from])}${c.pulse?' · 治愈波动':''} → ${c.targets.map(a=>`${A.nameHtml(members[a.to])} <b>+${f(a.gain,1)}</b>`).join('、')}</span>`).join('<br>'):'本次收取未触发'+(hasPulse?'单奶或治愈波动':'单奶')+'。';
     }else if(event&&targetedAvailable(v)){
       note=hasPulse?'平均发动 '+count(event.singles+event.pulses)+' 次 · 受疗 '+count(event.singles+event.pulseHits)+' 人次':'平均单奶 '+count(event.singles)+' 次 · 模拟一天查看去向';
     }
     else if(p.kind==='wake')note='睡眠回复已结算，尚未收取夜间技能。';
     else if(p.kind==='preWake')note='还未结算睡眠回复和夜间技能。';
     find('log').innerHTML=note;
   }
   const nearest=time=>{
     let n=0;
     for(let i=1;i<pts.length;i++)if(Math.abs(time-pts[i].t)<=Math.abs(time-pts[n].t))n=i;
     return n;
   };
   const selectTime=e=>{
     const box=target.getBoundingClientRect();
     probe(nearest(1440*(e.clientX-box.left)/Math.max(box.width,1)));
   };
   target.onpointerdown=e=>{target.setPointerCapture?.(e.pointerId);selectTime(e)};
   target.onpointermove=e=>{if(e.buttons||e.pointerType==='mouse')selectTime(e)};
   target.onkeydown=e=>{
     const key={ArrowLeft:index-1,ArrowDown:index-1,ArrowRight:index+1,ArrowUp:index+1,Home:0,End:pts.length-1}[e.key];
     if(Number.isInteger(key)){e.preventDefault();probe(key)}
   };
   find('prev').onclick=()=>probe(eventIdx.filter(i=>i<index).at(-1)??0);
   find('next').onclick=()=>probe(eventIdx.find(i=>i>index)??pts.length-1);
   find('stats').onclick=e=>{const b=e.target.closest('[data-at]');if(b)probe(+b.dataset.at)};
   const same=pts.findIndex(p=>p.t===focusTime&&p.kind===focusKind);
   probe(focusTime==null?pts.indexOf(bed):same>=0?same:nearest(focusTime));
 }
 function targetedAvailable(v){return v.single.some(x=>x.hits>0)}
 root.addEventListener('click',e=>{
   const b=e.target.closest('button');
   if(!b)return;
   if(b.dataset.focus!==undefined){
     who=+b.dataset.focus;draw();
     find('roster').querySelector('[aria-pressed=true]')?.focus({preventScroll:true});
   }else if(b.dataset.trial!==undefined){
     trial=+b.dataset.trial;
     if(trial>=0&&targetedAvailable(current.v)){
       const visit=current.v.visits.find(q=>q.logs[trial].some(isTargeted));
       if(visit){focusTime=visit.t;focusKind=visit.t===1440?'morning':visit.t===current.v.awake?'bed':'collect'}
     }
     draw();find('mode').querySelector('[aria-pressed=true]')?.focus({preventScroll:true});
   }
 });
 A.actions.tvDynamic=()=>A.edit(t=>{t.env.dynamicEnergy=true},'已启用动态活力');
 A.vitality=display;
})();
