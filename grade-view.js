// Same-species output distribution and training recommendation use separate baselines.
(()=>{
  'use strict';
  const E=AtlasEval;
  const kindNames={fruit:'树果型',food:'食材型',skill:'功能型',energy:'能量型'};
  const basisNames={fruit:'树果效率',food:'食材效率',skill:'发动效率',energy:'总能量加成'};
  const labels={total:'总能量',berryEnergy:'树果能量',foodEnergy:'食材能量',skills:'发动次数',skillEnergy:'技能能量',skillRate:'技能发动率',foodRate:'食材发现率',foodCount:'食材数量',berryCount:'树果数量',effectiveSkillRate:'含保底发动率',helps:'帮忙次数',carry:'携带上限'};
  const digits={total:0,berryEnergy:0,foodEnergy:0,skillEnergy:0,skills:2,skillRate:2,foodRate:2,effectiveSkillRate:2,carry:0};
  const num=(v,n=0)=>Number.isFinite(v)?v.toLocaleString('zh-CN',{maximumFractionDigits:n}):'—';
  const metric=(k,v)=>num(v,digits[k]??1)+(k.endsWith('Rate')?'%':'');
  const delta=(n,d=1)=>!Number.isFinite(n)?'—':(n>0.0001?'+':'')+num(n,d)+'%';
  const boost=r=>r==null?'—':delta((r-1)*100,2);
  const star='<svg aria-hidden="true" viewBox="0 0 52 52" width="52" height="52"><circle cx="26" cy="26" r="23" fill="#fff2" stroke="#ffeda4" stroke-width="1.4" stroke-dasharray="2 3"/><path fill="#ffdb83" stroke="#fff7ca" stroke-width="1.1" d="M26 8q3 14 16 17-13 3-16 18-4-15-17-18 13-3 17-17Z"/><path fill="#fff8d6" d="m36 8 1.6 4.4L42 14l-4.4 1.6L36 20l-1.6-4.4L30 14l4.4-1.6Z"/></svg>';
  const api={mode:'rank',expanded:false,labels,num,metric,delta,boost,render,shareData};
  const emptySkills=()=>['','','','',''];
  // The export is a separate, reproducible field scenario. Neither the editor
  // nor the team's island or inventory settings are written back here.
  // Only offer metrics that are meaningful for this share preview. Trigger
  // count is a separate unlimited-inventory projection, even in full-bag mode.
  function shareRanking(kind,c,selection){
    const options=['total','skills','berryEnergy','foodEnergy','skillEnergy','berryCount',
      'foodCount','helps','foodRate','carry'].filter(k=>k==='skills'?c.hours!==3:E.metricAvailable(k,c));
    const defaults=['total',kind==='food'?'foodEnergy':kind==='skill'?'skills':''];
    const slots=[0,1].map(i=>(selection||defaults)[i]);
    for(let i=0;i<2;i++)if(!options.includes(slots[i])||slots.indexOf(slots[i])!==i)slots[i]='';
    if(!slots.some(Boolean))slots[0]='total';
    return {options,slots};
  }
  function shareData(view,selection){
    const {p}=view;
    const map=Number(Object.keys(E.maps).find(id=>E.maps[id].types.includes(p.type)));
    const c=E.normalize(p,{...view.c,map:map||0,favorite:true,bonus:95,favTypes:[],exBerry:[],exFood:[]});
    const r=E.evaluate(p,c);
    const neutral={hb:0,subskills:emptySkills(),nature:'neutral'};
    const baseline=E.evaluate(p,{...c,...neutral});
    const normal=r.fullBag?E.evaluate(p,{...c,fullBag:false}):null;
    // Only the exported trigger projection ignores inventory and stored-skill caps.
    // Compare the same scenario for the individual, neutral reference and cohort.
    const projected=r.instant||c.hours===3?r:E.evaluate(p,{...c,instant:true,fullBag:false});
    const reference=projected===r?baseline:E.evaluate(p,{...projected.config,...neutral});
    const ranking=shareRanking(view.g.kind,c,selection);
    const ranks={};
    for(const key of ranking.slots){
      if(!key)continue;
      const config=key==='skills'?projected.config:c;
      ranks[key]=E.ranks(p,config,[key])[key];
    }
    const bonuses=abilityBonuses(r,baseline,{count:projected.skills,base:reference.skills});
    return {...view,c,r,ranks,ranking,normal,bonuses,skillCount:projected.skills,island:E.maps[c.map]?.name||'本系喜好岛'};
  }
  function abilityBonuses(r,base,projection){
    const gain=key=>base[key]?delta(100*(r[key]/base[key]-1)):'—';
    return [['总能量',gain('total')],['帮忙速度',delta((base.interval/r.interval-1)*100)],['树果能量',gain('berryEnergy')],['食材能量',gain('foodEnergy')],
      projection?['技能发动数',projection.base?delta(100*(projection.count/projection.base-1)):'—']:['技能发动率',gain('skillRate')],
      ['食材发现率',gain('foodRate')],projection?['单次树果数',gain('berryQty')]:['技能次数',gain('skills')],['携带上限',gain('carry')]];
  }
  function render(p,c,r){
    const g=r.graduation||AtlasGraduation.evaluate(p,c);
    const kind=kindNames[g.kind],criterion=basisNames[g.kind];
    const ranks=E.ranks(p,c);
    const ref=E.evaluate(p,{...c,subskills:['','','','',''],nature:'neutral'});
    const k=r.metricKey, row=ranks[k], tier=api.mode==='tier';
    const rankOf=x=>tier?x.denseRank:x.rank;
    const sizeOf=x=>tier?x.distinct:x.samples;
    const effect=key=>ref[key]?100*(r[key]/ref[key]-1):null;
    const bonuses=abilityBonuses(r,ref);
    const nature=E.natures.find(n=>n.id===c.nature)||E.natures[0];
    const skills=c.subskills.map(id=>E.subskills.find(s=>s.id===id)||E.subskills[0]);
    const missing=c.subskills.slice(0,g.slotCount).filter(s=>!s).length;
    const partial=!!missing||c.nature==='neutral';
    const provisional=partial&&!g.pending;
    const title=g.grade+(provisional?' · 试算':'');
    const period=c.hours===3?'帮手哨':c.hours===168?'每周':'每日';
    api.current={p,c,r,g,tier,kind,criterion,ranks,bonuses,nature,skills,partial,provisional,period};
    const header=star+`<span class="gv-title"><small>${p.name} · Lv.${c.level} · ${kind}</small><b>${title}</b></span>`;
    const byGroup=g.gold?'含帮手奖励':'无帮手奖励';
    const reason=g.kind==='energy'
      ?'按树果和技能的总能量增幅判断。用已选副技能折算为 Lv.50 的效率，与同组能量档比较。'
      :g.kind==='fruit'?'看树果数量与帮忙速度。通用版将部分相邻效率档合并显示。'
      :g.kind==='skill'?'按技能发动概率与帮忙速度计算发动效率。'
      :'按食材概率与帮忙速度计算，再检查食材组合和食谱覆盖率。';
    const lines=g.thresholds.filter((t,i,a)=>!i||t.grade!==a[i-1].grade).map(t=>`<li class="${g.gradeRatio!=null&&g.gradeRatio>=t.ratio-1e-12?'gv-met':''}"><span>${t.grade.replace(/^金帮/,'')}</span>${t.rank?'<small>第 '+t.rank+' 档</small>':''}<b>${boost(t.ratio)}</b></li>`).join('');
    const info=g.notes.filter(Boolean).map(n=>`<p>${n}</p>`).join('');
    const projection=g.basis!==p.name&&g.thresholds.length?'按'+g.basis+'推演 · ':'';
    const prompt=(g.pending&&g.warning)||[missing?'还差 '+missing+' 个副技能':'',c.nature==='neutral'?'性格按无修正计算':''].filter(Boolean).join('，');
    const step=g.thresholds.find(t=>t.grade!==g.grade&&t.ratio>g.gradeRatio+1e-12);
    const foodHint=g.decisionCoverage?'<p>食材组合 '+g.pattern+' · '+g.decisionCoverage.name+'覆盖率 '+num(g.decisionCoverage.ratio*100,1)+'%</p>':'';
    const gradeBlock=`<div class="gv-why">
        <div><h3>${kind} <small>${p.specialty}专长</small></h3>
        <span>${projection}Lv.${g.level} · 前 ${g.slotCount} 槽</span></div>
        <div class="gv-gain"><b>${g.gradeRatio==null?'—':boost(g.gradeRatio)}</b><span>${criterion}${g.kind==='energy'?' · Lv.50':''}</span></div>
      </div>
      ${prompt?'<p class="gv-prompt">'+prompt+'</p>':''}
      ${!g.pending&&step&&!g.warning&&!g.decisionCoverage&&!g.notes.some(n=>n.includes('上调'))?'<p class="gv-next">'+step.grade+'的基础线为 '+boost(step.ratio)+'，还差 '+num((step.ratio-g.gradeRatio)*100,2)+' 个百分点。</p>':''}
      <details class="rt-how gv-rules"><summary>毕业标准与判定依据</summary>
      <p>${g.thresholds.length?byGroup+' · '+reason:g.warning}</p>
      ${g.thresholds.length?'<ul>'+lines+'</ul>':''}
      ${g.rank?'<p>Lv.'+g.level+' 效率 '+boost(g.ratio)+'，在本组 '+num(g.total)+' 个效率档中排第 '+num(g.rank)+'。</p>':''}
      ${foodHint}${info}
      <p>采用 <a href="https://iqdooh.top/" target="_blank" rel="noopener noreferrer">土王智商高</a> 的通用版规则。切换排名维度不改变毕业结论。</p>
      </details>`;
    const rankText=row.rank==null?'全部并列':(row.estimated?'约':'')+'第 '+num(rankOf(row))+' / '+num(sizeOf(row));
    const f=key=>delta(effect(key));
    const list=Object.keys(labels).map((key,i)=>{
      const x=ranks[key],value=metric(key,x.value),rank=rankOf(x);
      const mute=!E.metricAvailable(key,c);
      return `<button type="button" class="gv-row" data-sort="${key}" ${i>=6&&!api.expanded&&key!==k?'hidden':''} ${mute?'disabled':''} aria-pressed="${key===k}">
        <span>${labels[key]}</span><span>${mute?'—':value}</span><span class="${effect(key)>0?'gv-up':effect(key)<0?'gv-down':''}">${mute?'—':f(key)}</span>
        <b>${mute?(key.startsWith('food')?'不采集':'不发动'):rank==null?'并列':(x.estimated?'≈':'')+num(rank)}</b></button>`;
    }).join('');
    const details=`<div class="rt-row"><h3>同种排名</h3><div class="gv-switch" role="group" aria-label="名次算法">
      <button type="button" data-rank-mode="rank" aria-pressed="${!tier}">组合名次</button><button type="button" data-rank-mode="tier" aria-pressed="${tier}">效率档位</button></div></div>
      <div class="gv-summary">
        <div><span>${labels[k]} · ${tier?'效率档位':'组合名次'}</span><strong>${rankText}</strong></div>
        <div><span>同种百分位</span><strong>${row.percentile==null?'—':num(row.percentile,2)+'%'}</strong></div>
        <div class="gv-track"><i style="width:${row.percentile??0}%"></i></div>
        <small>${p.name} · ${period}${r.fullBag?'满包':r.instant?'随产随收':c.hours===3?'':'按时收取'} · 中位 ${metric(k,row.reference)} · 最高 ${metric(k,row.best)}</small>
      </div>
      ${r.pending?'<p class="gv-trial">当前有 '+r.pending+' 个已解锁槽留空，排名按无加成试算。</p>':''}
      <div class="gv-row gv-cols"><span>选择维度</span><span>当前</span><span>加成</span><span>${tier?'档位':'名次'}</span></div>
      ${list}
      <button id="sr-open-matrix" type="button" aria-expanded="${api.expanded}">${api.expanded?'收起部分指标 ︿':'展开全部 12 项  ˅'}</button>
      <details class="rt-how"><summary>排名和加成怎么算</summary>
      <p>当前排名使用${c.hours===3?'帮手哨的 3 小时产出':r.fullBag?'全天满包的树果产出':r.instant?'随产随收的理论产出':'每 '+c.checkHours+' 小时收取、睡眠 '+c.sleepHours+' 小时的估算产出'}。</p>
      <p>只比较 Lv.${c.level} 的${p.name}，固定食材和计算环境。25 种性格 × ${num(row.samples/25)} 组不重复的已解锁副技能${c.goldLocks?'（前 '+c.goldLocks+' 槽锁金）':''}。副技能顺序不影响当前产出。</p>
      <p>${num(row.better)} 组更高，${num(row.ties)} 组同分，${num(row.lower)} 组更低。组合名次按更高的组数加一计算，效率档位模式每种数值只占一个档位。百分位计入一半同分组合。</p>
      <p>加成与同环境下无性格修正、无副技能的同种个体比较。≈ 表示当前数值在可选组合中没有精确匹配。排名使用实际技能，不含种子推演。</p></details>`;
    return {header,html:`<section class="rt-card gv-verdict">${gradeBlock}</section><section id="sr-matrix" class="rt-card rt-verdict">${details}`};
  }
  window.AtlasGradeView=api;
})();
