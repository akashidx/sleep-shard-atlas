(() => {
 'use strict';
 const A=window.TeamUI;
 const {team,tm,btn,esc,edit,f,img,sim,tabs,clock,sessions,clone,M,toast,modal,close,tint}=A;
 const pane=tm('pane'), minutes=x=>Math.round(x*60);
 const onDuty=(t,i)=>t.sessions.flatMap(s=>s.idx).includes(i);
 const period=()=>A.periodView.label;
 const basis=()=>A.periodView.cooked?'料理':'食材';
 const delta=(v,d=0)=>Math.abs(v)<.5*10**(-d)?'持平':(v>0?'+':'−')+f(Math.abs(v),d);
 const ratio=(v,base)=>base&&Math.abs(v/base)>=.0005?' ('+delta(v/base*100,1)+'%)':'';
 const slots=(t=team())=>t.sessions.map((s,i)=>({from:minutes(s.at),to:minutes(t.sessions[i+1]?.at??24)}));
 const duration=v=>[(v>=60?Math.floor(v/60)+' 小时':''),(v%60?v%60+' 分':'')].filter(Boolean).join(' ');
 const avatars=(t,ids,size=26)=>ids.map(i=>'<span'+A.nameLock(t.members[i])+' title="'+esc(t.members[i].name)+'">'+(img(t.members[i].id,size)||esc(t.members[i].name.slice(0,1)))+'</span>').join('');
 function timeField(v){
   return `<label class="tc-at">开始时间<input required type="time" id="tc-time" value="${clock(v)}"></label>`;
 }
 function split(i){
   const ranges=slots(),t=team(),start=minutes(24-t.env.sleepHours);
   if(i<0&&ranges.length>=6)return toast('每天最多安排 6 个时段。');
   const active=ranges[A.slot];
   const preferred=active.to-active.from>=30?active:ranges.find(r=>r.to-r.from>=30);
   const time=i<0?(preferred.from+15<=start&&start<=preferred.to-15?start:Math.round((preferred.from+preferred.to)/2)):ranges[i].from;
   modal(i<0?'添加时段':'调整时段',`<form id="tc-form">
     <div class="tm-opts">${timeField(time/60)}<button type="submit" class="tm-primary">${i<0?'确认添加':'保存时间'}</button></div>
     <p>${clock(0)} 起床，${clock(start/60)} 就寝。${i<0?'新时段沿用前一时段的成员。':'前一时段自动延长或缩短。'}每段至少 15 分钟。</p>
     <div class="tc-guide">${ranges.map(({from,to},j)=>`<span>${clock(from/60)}–${clock(to/60)}　${t.sessions[j].idx.length} 只伙伴</span>`).join('')}</div>
   </form>`);
   const form=document.getElementById('tc-form'),input=document.getElementById('tc-time');
   input.oninput=()=>input.setCustomValidity('');
   form.onsubmit=e=>{
     e.preventDefault();
     const [h,m]=input.value.split(':').map(Number);
     const v=(h*60+m-minutes(t.env.wake)+1440)%1440;
     const j=i<0?ranges.findIndex(r=>r.from+15<=v&&v<=r.to-15):i-1;
     if(j<0||(i>0&&(v<ranges[i-1].from+15||v>ranges[i].to-15))){
       input.setCustomValidity(i<0?'需与已有分界相隔至少 15 分钟。':'请选择 '+clock((ranges[i-1].from+15)/60)+' 至 '+clock((ranges[i].to-15)/60)+'。');
       input.reportValidity();return;
     }
     close();
     edit(x=>{
       if(i<0)x.sessions.splice(j+1,0,{at:v/60,idx:x.sessions[j].idx.slice()});
       else x.sessions[i].at=v/60;
       A.setSlot(j+1);
     },i<0?'已添加时段':'已调整时间');
   };
 }
 function shift(){
   const t=team(),s=A.line(),n=s.idx.length,pool=t.members.length;
   const segments=sessions(t),locked=pool<=5&&t.sessions.every(g=>g.idx.length===pool);
   pane.innerHTML=`<div class="tm-row"><h3>全天轮换 <small>${segments.length} / 6 段</small></h3>
     <div class="tm-opts">${segments.length<6?btn('tcSplit','＋ 添加时段'):''}${!pool?btn('pick','添加伙伴','','tm-primary'):locked?btn('bench','添加候补','','tm-primary'):btn('tcOptimize','优化轮换','','tm-primary')}</div></div>
     <div class="tc-line" aria-hidden="true">${segments.map(({start,end},j)=>`<span style="flex:${end-start};background:${tint[j]}"></span>`).join('')}</div>
     <div class="tc-segments">${segments.map(({start,end,indices},j)=>`<button type="button" data-tm="session" data-i="${j}" aria-pressed="${A.slot===j}" style="--tc-color:${tint[j]}">
       <b>${clock(start)}–${clock(end)}</b><small>${duration(minutes(end-start))}</small>
       <span class="tc-icons">${avatars(t,indices)||'尚未安排'}</span>
     </button>`).join('')}</div>
     <div class="tm-row"><h4>${clock(s.at)} 出场　${n}/5</h4><div class="tm-opts">
       ${A.slot?btn('tcMove','改时间')+btn('tcDrop','删除此段','','tm-red'):btn('settings','调整起床时间')}
       ${pool<10&&!locked?btn('bench','＋ 候补'):''}
     </div></div>
     <p>${!pool?'添加伙伴后即可安排出场。':locked?'伙伴已全部上场。添加候补后，可以试算更高能量的轮换方案。':n===5?'本段已满，点选上场伙伴即可换下，再选候补。':'点选伙伴可上场或换下。不同时间段可以使用同一只伙伴。'}</p>
     <div class="tc-roster">${t.members.map((m,i)=>{
       const active=s.idx.includes(i);
       const mins=segments.reduce((a,g)=>a+(g.indices.includes(i)?minutes(g.end-g.start):0),0);
       return `<button data-tm="tcPick" type="button" data-i="${i}" aria-pressed="${active}" title="${mins?'每日出场 '+duration(mins):'全天候补'}">
         ${img(m.id,42)}<span>${A.nameHtml(m,'b')}<small>Lv.${m.config.level} · ${active?'上场':'候补'}</small></span><i aria-hidden="true">${active?'✓':'＋'}</i>
       </button>`;
     }).join('')}</div>`;
 }
 function pick(i){
   const x=A.line().idx;
   if(x.length>=5&&!x.includes(i))return toast('请先点选一只已上场的伙伴换下。');
   edit(()=>{
     if(x.includes(i))x.splice(x.indexOf(i),1);
     else x.push(i);
   });
   pane.querySelector('[data-tm="tcPick"][data-i="'+i+'"]')?.focus({preventScroll:true});
 }
 function power(t,b=sim(t)){
   return A.project(t,b).total/A.period;
 }
 function swaps(ids,count){
   const options=[];
   for(let h=0;h<count;h++)if(!ids.includes(h)){
     if(ids.length<5)options.push([...ids,h]);
     else for(let j=0;j<5;j++)options.push(ids.map((a,k)=>k===j?h:a));
   }
   return options;
 }
 // Evaluate one substitution across the whole day, including team buffs and carryover.
 // For cooked scores shortlist by raw output, then rerun the full meal planner.
 let generation=0;
 async function optimize(){
   const original=team(),t=clone(original),g=++generation,n=t.members.length;
   t.cooked=A.periodView.cooked;
   if(!n)return toast('先添加伙伴，再优化轮换。');
   if(n<=5&&t.sessions.every(s=>s.idx.length===n))return toast('全部伙伴已全天上场。请先添加候补来尝试换班。');
   modal('轮换建议','<p role="status" id="tc-progress">正在比较各时段的阵容…</p>');
   const canceled=()=>g!==generation||!tm('modal').open||!document.getElementById('tc-progress')||original!==team();
   const before=power(t,A.data),base=clone(t.sessions);
   let best=before,selected=base,tests=0,last=performance.now();
   const rest=()=>new Promise(resolve=>setTimeout(resolve,0));
   await rest();
   const alternatives=[base];
   const night=24-t.env.sleepHours;
   if(base.length===1&&night>=.25&&night<=23.75&&n>5)alternatives.push([base[0],{at:night,idx:base[0].idx}]);
   for(const start of alternatives){
     t.sessions=clone(start);
     let candidate=power(t);
     for(let j=0;j<t.sessions.length;j++){
       const s=t.sessions[j];
       // Fill vacancies greedily, then attempt a single swap per segment.
       for(let steps=0;steps<=5;steps++){
         const was=s.idx, list=[];
         for(const ids of swaps(was,n)){
           s.idx=ids;
           const b=sim(t,true);
           list.push({ids,b,score:A.periodView.id==='whistle'?power(t,b):b.totals.total});tests++;
           if(performance.now()-last>18){
             if(canceled())return;
             document.getElementById('tc-progress').textContent='已试算 '+tests+' 组搭配…';
             await rest();last=performance.now();
           }
         }
         s.idx=was;
         list.sort((x,y)=>y.score-x.score);
         if(!list.length)break;
         let winner=was;
         for(const r of list.slice(0,t.cooked?4:1)){
           s.idx=r.ids;
           const score=power(t);
           if(score>candidate+.01){candidate=score;winner=r.ids}
           if(performance.now()-last>18){await rest();last=performance.now();if(canceled())return}
         }
         s.idx=winner;
         if(winner===was||was.length===5)break;
       }
       if(candidate>best+.01){best=candidate;selected=clone(t.sessions)}
     }
   }
   if(canceled())return;
   const gain=(best-before)*A.period,found=gain>.5;
   const parts=selected.map(({at,idx},j)=>{
     const old=base[j]?.idx||base[0].idx;
     const enter=idx.filter(i=>!old.includes(i)),exit=old.filter(i=>!idx.includes(i));
     const names=ids=>ids.map(i=>A.nameHtml(t.members[i])).join('、');
     return `<div><b>${clock(at)}–${clock(selected[j+1]?.at??24)}</b><div class="tc-icons">${avatars(t,idx)}</div>
        <small>${[exit.length?'换下 '+names(exit):'',enter.length?'上场 '+names(enter):''].filter(Boolean).join('，')||'保持阵容'}</small></div>`;
   }).join('');
   modal('轮换建议',`<div class="tm-metrics">${A.stats(period()+'当前',f(before*A.period))}${A.stats('建议阵容',f(best*A.period))}${A.stats('能量变化',delta(gain),ratio(gain,before*A.period))}</div>
     ${found?'<div class="tc-proposal">'+parts+'</div><button class="tm-primary" type="button" id="tc-apply">应用建议轮换</button>':'<p>本轮没有找到能量更高的组合。可以调整时段或补充候补。</p>'}
     <p>试算了 ${tests} 组搭配。逐段填空和换位${alternatives.length>1?'，并尝试在就寝时换班':''}。${t.cooked?'按原料能量筛选后，用料理排程复核。':''}结果仅代表本轮搜索。</p>`);
   if(found)document.getElementById('tc-apply').onclick=()=>{
     close();edit(x=>{x.sessions=selected;if(A.periodView.id!=='whistle')A.setSlot(0)},'已应用轮换建议');
   };
 }

 let common=true,lv=0,sort='all';
 function measure(src,i){
   const t={...src};
   if(common){t.env=team().env;t.cook=team().cook}
   if(lv)t.members=src.members.map(m=>({...m,config:{...m.config,level:lv}}));
   t.cooked=team().cooked;t.sundayCooked=team().sundayCooked;
   const self=i===A.index,v=self&&!lv?A.periodView:A.project(t,sim(t));
   const n=v.n,values=v.parts,r=v.data.totals;
   return {i,t,self,values,r,all:v.total,berry:values[0],food:values[1],skill:values[2],skills:r.skills*n,foodCount:r.foodCount*n};
 }
 function duel(){
   const labels={all:'总能量',berry:'树果能量',food:basis()+'能量',...(A.periodView.id==='whistle'?{}:{skill:'技能能量',skills:'技能次数'}),foodCount:'食材份数'};
   if(!labels[sort])sort='all';
   const title=labels[sort],d=['foodCount','skills'].includes(sort)?1:0;
   const list=A.teams.map(measure),base=list[A.index];
   list.sort((a,b)=>b[sort]-a[sort]||+b.self-+a.self);
   const best=list[0],second=list[1],winner=best.self?second:best;
   const names=i=>A.nameHtml(A.teams[i])+(A.teams.some((v,j)=>i!==j&&v.name===A.teams[i].name)?' #'+(i+1):'');
   const intro=`<div class="tm-opts tc-controls">${tabs('tcEnv',{same:'统一环境',own:'各自环境'},common?'same':'own')}
     <select id="tc-level" aria-label="对照等级">${[0,25,30,50,60,65,70,75,80,100].map(v=>A.opt(v,v?'统一 Lv.'+v:'实际等级',lv)).join('')}</select>
     <select id="tc-axis" aria-label="对照指标">${A.options(labels,sort)}</select>${btn('tcCopy','复制本队试改')}</div>`;
   if(!second){
     pane.innerHTML=`<div class="tm-row"><div><h3>比较不同搭配</h3><p>复制当前队伍后，试着替换伙伴或调整轮换，这里会显示两队差距。</p></div>${btn('tcCopy','复制本队试改','','tm-primary')}</div>`;
     return;
   }
   const diff=winner[sort]-base[sort],lead=Math.abs(diff)<.5*10**(-d)?'与本队持平':diff>0?'高于本队 '+f(diff,d):'低于本队 '+f(-diff,d);
   const gaps=winner.values.map((v,i)=>v-base.values[i]);
   const top=gaps.reduce((k,v,i)=>Math.abs(v)>Math.abs(gaps[k])?i:k,0);
   const hint=sort==='all'&&Math.abs(gaps[top])>=.5?'。最大差距来自'+['树果',basis(),'技能'][top]+'能量 '+delta(gaps[top]):'';
   const rows=list.map((q,i)=>{
     const t=q.t,ids=A.periodView.id==='whistle'?(t.sessions[A.slot]||t.sessions[0]).idx:t.members.map((_,j)=>j).filter(j=>onDuty(t,j)),v=q[sort],gain=v-base[sort],w=best[sort]?v/best[sort]*100:0;
     const main=sort==='all'?A.stack(q.values):A.stack([v],['#5172db']);
     const summary=`<div class="tc-teamtitle"><span>${i+1}　${names(q.i)}</span>${q.self?'<small>本队</small>':''}</div>`;
     const info=Object.entries(labels).map(([k,l])=>{
       const count=['foodCount','skills'].includes(k);
       return `<div><small>${l}</small><b>${f(q[k],count?1:0)}</b>${q.self?'':'<small>'+delta(q[k]-base[k],count?1:0)+'</small>'}</div>`;
     }).join('');
     return `<article class="tc-team${q.self?' tc-active':''}">
       <div class="tc-teamrow"><div>${summary}<div class="tc-icons">${avatars(t,ids,25)}</div></div>
       <div class="tc-plot"><div class="tm-row"><b>${f(v,d)}</b><span class="${gain>.01?'tc-positive':gain<-.01?'tc-negative':''}">${q.self?'基准':delta(gain,d)+ratio(gain,base[sort])}</span></div>
       <div class="tc-track"><div style="width:${w}%">${main}</div></div></div>
       ${q.self?'':btn('tcUse','切换',q.i)}</div>
       <details><summary>${esc(A.E.maps[t.env.map]?.name||'自选喜好')} · 区域 +${t.env.bonus}% · ${t.sessions.length} 段轮换</summary>
       <div class="tc-diff">${info}</div><div class="tc-names">${ids.map(j=>'<span>'+A.nameHtml(t.members[j])+' Lv.'+t.members[j].config.level+'</span>').join('')}</div></details>
     </article>`;
   }).join('');
   pane.innerHTML=intro+`<p>${A.periodView.id==='whistle'?'只比较各队当前时段的上场伙伴，没有对应时段时使用首发阵容':common?'沿用本队的岛屿、作息和料理条件，保留各队起床后的轮换间隔':'使用各队自己的岛屿、作息和料理条件'}。按${A.periodView.cooked?'料理排程':'原料能量'}计算，预览不改存档。</p>
     <div class="tc-insight"><b>${period()}${title}</b>　${names(winner.i)} ${lead}${hint}。</div>
     <div class="tc-teams">${rows}</div>`;
   document.getElementById('tc-level').onchange=e=>{lv=+e.target.value;duel();document.getElementById('tc-level').focus({preventScroll:true})};
   document.getElementById('tc-axis').onchange=e=>{sort=e.target.value;duel();document.getElementById('tc-axis').focus({preventScroll:true})};
 }
 Object.assign(A.views,{shift,duel});
 Object.assign(A.actions,{
   tcSplit:()=>split(-1),tcMove:()=>split(A.slot),
   tcDrop:()=>{if(A.slot>0)edit(t=>{t.sessions.splice(A.slot,1);A.setSlot(A.slot-1)},'已并入前一时段')},
   tcPick:i=>pick(+i),tcOptimize:optimize,tcEnv:i=>{common=i==='same';duel()},tcUse:i=>A.select(+i,A.periodView.id==='whistle'),
   tcCopy:()=>{
     const t=clone(team());t.name=t.name.slice(0,21)+' · 方案 '+(A.teams.length+1);t.demo=false;
     A.create(t,'已复制。可在上方调整伙伴或设定');
   }
 });
})();
