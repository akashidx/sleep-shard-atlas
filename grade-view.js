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
  function shareData(view,selection,useEditor=false){
    const {p}=view;
    const map=Number(Object.keys(E.maps).find(id=>E.maps[id].types.includes(p.type)));
    const c=E.normalize(p,useEditor?view.c:{...view.c,map:map||0,favorite:true,bonus:95,favTypes:[],exBerry:[],exFood:[]});
    const r=E.evaluate(p,c);
    const neutral={hb:0,subskills:emptySkills(),nature:'neutral'};
    const baseline=E.evaluate(p,{...c,...neutral});
    const normal=r.fullBag?E.evaluate(p,{...c,fullBag:false}):null;
    // Only the exported trigger projection ignores inventory and stored-skill caps.
    // Compare the same scenario for the individual, neutral reference and cohort.
    const projected=r.instant||c.hours===3?r:E.evaluate(p,{...c,instant:true,fullBag:false});
    const reference=projected===r?baseline:E.evaluate(p,{...projected.config,...neutral});
    const ranking=shareRanking(view.g.kind,c,selection);
    const rankFor=key=>E.ranks(p,key==='skills'?projected.config:c,[key])[key];
    const ranks={};
    for(const key of ranking.slots)if(key)ranks[key]=rankFor(key);
    // Hidden columns still count. Keep the editor's result and the exported columns untouched.
    let g=view.g;
    if(g.kind==='skill'&&g.strongest){
      const skillRanks={total:ranks.total??rankFor('total'),skills:ranks.skills??rankFor('skills')};
      g=AtlasGraduation.evaluate(p,c,{skillRanks});
    }
    const bonuses=abilityBonuses(r,baseline,{count:projected.skills,base:reference.skills});
    return {...view,c,r,g,ranks,ranking,normal,bonuses,skillCount:projected.skills,useEditor,island:E.maps[c.map]?.name||(useEditor?'自定岛屿':'本系喜好岛')};
  }
  function abilityBonuses(r,base,projection){
    const gain=key=>base[key]?delta(100*(r[key]/base[key]-1)):'—';
    return [['总能量',gain('total')],['帮忙速度',delta((base.interval/r.interval-1)*100)],['树果能量',gain('berryEnergy')],['食材能量',gain('foodEnergy')],
      projection?['技能发动数',projection.base?delta(100*(projection.count/projection.base-1)):'—']:['技能发动率',gain('skillRate')],
      ['食材发现率',gain('foodRate')],projection?['单次树果数',gain('berryQty')]:['技能次数',gain('skills')],['携带上限',gain('carry')]];
  }
  // Show the actual combination ranks even if the reader switches to distinct tiers.
  function combinationText({rank,samples,estimated},limits){
    if(!rank||!samples)return {position:'无可比名次',share:'—'};
    const position=(estimated?'约 ':'')+num(rank)+' / '+num(samples);
    // Avoid rounding a near miss down to a qualifying boundary.
    const pct=rank*100/samples,rounded=Math.round(pct*100)/100;
    const display=limits.includes(rounded)&&pct>rounded?rounded+.01:rounded;
    return {position,share:'前 '+num(display,2)+'%'};
  }
  const strongestName=row=>row.fullBag?'全天满包总能量':row.key==='skills'?'技能发动数':row.key==='berryEnergy'?'当前树果能量':'总能量';
  function strongestRanks(g,level){
    if(!g.strongest?.length)return '';
    const requirement={fruit:'以下任一项',energy:'总能量',skill:'总能量和技能发动数都'}[g.kind];
    const rows=g.strongest.map(row=>{
      const {position,share}=combinationText(row,[0,.5]);
      return `<div${row.hit?' class="gv-qualified"':''}>
        <dt>${strongestName(row)}<span>${row.hit?'已达标':row.rank?'未达标':'无法比较'}</span></dt>
        <dd><b>${position}</b><span>${share}</span></dd>
      </div>`;
    }).join('');
    return `<section class="gv-strongest" aria-label="地上最強判定">
      <b>地上最強 · Lv.${level} 同种组合排名</b>
      <p>${requirement}进入<b>前 0.5%</b>，优先获得「地上最強」。${g.kind==='fruit'?'自动按 24 小时满包试算总能量，不改变当前设置。':''}</p>
      <dl>${rows}</dl>
      ${g.kind==='skill'?'<p>评级按当前配置判定。分享图按本系喜好计算总能量，按无限持有计算技能发动数，再用这两项排名判定。</p>':''}
      <p>按实际名次 ÷ 组合总数判定，并列取相同名次。下表展示基础档。</p>
    </section>`;
  }
  function ingredientRanks(g,level){
    if(!g.energyRanks)return '';
    const rows=g.energyRanks.map(row=>{
      const {key,hit}=row,{position,share}=combinationText(row,[0,1,5]);
      return `<li${hit?' class="gv-qualified"':''}><span>${labels[key]}</span><b>${position}</b><span>${share}</span></li>`;
    }).join('');
    return `<section class="gv-ingredient-rank" aria-label="食材型专属称号">
      <b>食材型专属判定 · Lv.${level} 同种组合排名</b>
      <p>自身帮手奖励${g.activeHelper?'已生效':'未生效'}。按当前配置的名次 ÷ 组合总数判断，并列取相同名次。</p>
      <ul>${rows}</ul>
      <p><b>究极邪修</b>　自身帮手奖励生效，总能量进入前 1%，食材能量和树果能量各进入前 5%。</p>
      <p><b>邪修</b>　总能量或食材能量任一项进入前 1%。自身帮手奖励生效时为「金帮邪修」。</p>
    </section>`;
  }
  function graduationGuide(p,c,g,kind,criterion,missing,provisional){
    const met=t=>!g.pending&&g.gradeRatio!=null&&g.gradeRatio>=t.ratio-1e-12;
    const rows=g.thresholds;
    const current=rows.filter(met).at(-1),next=rows.find(t=>!met(t));
    const base=current?.grade||((g.gold?'金帮':'')+'不合格');
    const adjusted=!g.pending&&base!==g.grade;
    const projection=g.basis!==p.name&&rows.length?'按'+g.basis+'推演 · ':'';
    const prompt=(g.pending&&g.warning)||[missing?'还差 '+missing+' 个副技能，空槽按无加成计算':'',c.nature==='neutral'&&!E.neutralOnly(p)?'性格按无修正计算':''].filter(Boolean).join('。');
    const condition=g.kind==='food'&&g.decisionCoverage;
    const gap=next&&!g.pending?(next.ratio-g.gradeRatio)*100:0;
    const target=next?next.grade+'（'+boost(next.ratio)+'）':'';
    const hits=g.energyRanks?.filter(row=>row.hit);
    const strongest=g.strongest?.filter(row=>row.hit);
    const remaining=g.kind==='skill'&&strongest?.length===1?g.strongest.find(row=>!row.hit):null;
    const progress=remaining?strongestName(strongest[0])+'已达标，'+strongestName(remaining)+(remaining.rank?'还需进入同种组合前 0.5%。':'暂无可比名次。')
      :strongest?.length?strongest.map(strongestName).join('和')+(strongest.length>1?'均':'')+'进入同种组合前 0.5%。'
      :g.grade==='究极邪修'?'自身帮手奖励生效，总能量前 1%，食材和树果能量均在前 5%。'
      :hits?.length?hits.map(r=>labels[r.key]).join('和')+'进入同种组合前 1%'+(g.activeHelper?'，自身帮手奖励已生效。':'。')
      :adjusted?'基础档为'+base+'，'+(condition?'食谱覆盖率':'特殊规则')+'调整了结论。'
      :!next?'已达到本组最高效率门槛。'
      :'距'+target+(gap<.005?'还差不到 0.01':'还差 '+num(gap,2))+' 个百分点。';
    const lines=rows.map(t=>{
      const here=current===t;
      const state=g.pending?'待评估':here?(adjusted?'基础档':'当前档'):met(t)?'已达标':'未达标';
      return `<tr class="${here?'gv-current':met(t)?'gv-met':''}">
        <th scope="row">${t.grade}</th><td>${boost(t.ratio)}${t.rank?'<small>前 '+t.rank+' 档</small>':''}</td><td><span>${state}</span></td>
      </tr>`;
    }).join('');
    const group=(c.level<g.level?'推演至 Lv.'+g.level+' 时，':'')+(g.gold?'自身「帮手奖励」生效，使用金帮组门槛。':'自身未计入「帮手奖励」，使用普通组门槛。');
    const quantity={fruit:'树果数量',skill:'技能发动率',food:'食材发现率',energy:'单次帮忙能量'}[g.kind];
    const rule={
      fruit:'树果数量 S 使每次树果产量增加 50%。树果效率达到基准的 2 倍（+100%）时基础档为超级毕业，含帮手奖励时为金帮超级毕业。',
      skill:'发动效率取决于技能发动率和帮忙速度，主技能等级不影响这项效率。',
      energy:'各档门槛取同组 Lv.50 前 3 槽的树果和技能总能量增幅。',
      food:hits?.length?'已获得食材型专属称号，下表仅展示基础档。':'未获得专属称号时，按食材效率定基础档，再检查食材组合与食谱覆盖率。'
    }[g.kind];
    const factors=g.factors;
    const explain=(ids,nature)=>{
      const parts=ids.filter(id=>factors.active.includes(id)).map(id=>{
        const skill=E.subskills.find(item=>item.id===id);
        return skill.name+' '+skill.description.split(' ').at(-1);
      });
      if(nature!==1)parts.push('性格 ×'+num(nature,3));
      return parts.length?parts.join('、'):'无额外修正';
    };
    const source=factors&&g.kind!=='energy'?`<dl class="gv-sources">
      <div><dt>${quantity}</dt><dd>${g.kind==='fruit'?(factors.active.includes('fruitS')?'树果数量S +50%':'无额外修正'):explain(g.kind==='food'?['ingM','ingS']:['skillM','skillS'],factors.outputNature)}</dd></div>
      <div><dt>帮忙间隔</dt><dd>${explain(['helperBonus','speedM','speedS'],factors.paceNature)}</dd></div>
    </dl>`:'';
    const math=!g.pending&&factors?`<div class="gv-equation">
        <span>${quantity}<b>×${num(factors.output,4)}</b></span>
        <span>帮忙间隔<b>×${num(factors.interval,5)}</b></span>
        <span>${criterion}<b>${boost(g.gradeRatio)}</b></span>
      </div>
      <p>以无副技能、性格无修正的同种个体为基准。<span class="gv-formula">${num(factors.output,4)} ÷ ${num(factors.interval,5)} − 1 ≈ ${boost(g.gradeRatio)}</span></p>`:'';
    const food=condition?`<p>${g.pattern} 组合按 Lv.${Math.max(60,g.level)} 的${condition.name}判断，预计日产覆盖食谱需求的 <b>${num(condition.ratio*100,1)}%</b>。覆盖不足 100% 时不合格，达到 100% 但不足 105% 时最高为和解。基础档为和解时，达到 120% 可升为毕业。</p>`:'';
    const notes=g.notes.filter(Boolean).map(note=>'<p>'+note+'</p>').join('');
    return `<div class="gv-why">
        <div><h3>${kind} <small>${p.specialty}专长</small></h3>
        <span>${projection}Lv.${g.level}${c.level<g.level?' 推演':''} · 前 ${g.slotCount} 个副技能</span></div>
        <div class="gv-gain"><b>${g.pending?'—':boost(g.gradeRatio)}</b><span>${criterion}${g.kind==='energy'?' · Lv.50':''}</span></div>
      </div>
      ${prompt?'<p class="gv-prompt">'+prompt+'</p>':''}
      ${g.pending?'':`<div class="gv-next"><strong>${g.grade}${provisional?' · 试算':''}</strong><span>${progress}</span></div>`}
      <details class="rt-how gv-rules"><summary>毕业标准与判定依据</summary>
        <div class="gv-guide">
          ${strongestRanks(g,c.level)}
          ${ingredientRanks(g,c.level)}
          ${hits?.length?'<p>'+rule+'</p>':''}
          <p>${group}队友的帮手奖励不计入${g.kind==='food'||g.strongest?'基础档':'毕业判定'}。</p>
          <table aria-label="毕业基础门槛"><thead><tr><th scope="col">基础档位</th><th scope="col">${g.kind==='energy'?'能量增幅':criterion}门槛</th><th scope="col">进度</th></tr></thead><tbody>${lines}</tbody></table>
          ${hits?.length?'':'<p>'+rule+'</p>'}
          ${food}${notes}${source}${math}
          <div class="gv-context">
            ${g.rank?'<p>Lv.'+g.level+' 增幅 '+boost(g.ratio)+'，在本组 '+num(g.total)+' 个效率档中排第 '+num(g.rank)+'。相同效率只算一档。</p>':''}
            <p>${g.kind==='fruit'?'树果型采用本站四档标准。':(g.kind==='food'?'食材效率基础档参考':'采用 ')+'<a href="https://iqdooh.top/" target="_blank" rel="noopener noreferrer">土王智商高</a> 的毕业标准。'}切换同种排名维度不改变毕业结论。</p>
          </div>
        </div>
      </details>`;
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
    const fixed=E.neutralOnly(p),nature=E.natureFor(p,c.nature);
    const skills=c.subskills.map(id=>E.subskills.find(s=>s.id===id)||E.subskills[0]);
    const missing=c.subskills.slice(0,g.slotCount).filter(s=>!s).length;
    const partial=!!missing||(!fixed&&nature.id==='neutral');
    const provisional=partial&&!g.pending;
    const title=g.grade+(provisional?' · 试算':'');
    const period=c.hours===3?'帮手哨':c.hours===168?'每周':'每日';
    api.current={p,c,r,g,tier,kind,criterion,ranks,bonuses,nature,skills,partial,provisional,period};
    const header=star+`<span class="gv-title"><small>${p.name} · Lv.${c.level} · ${kind}</small><b>${title}</b></span>`;
    const gradeBlock=graduationGuide(p,c,g,kind,criterion,missing,provisional);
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
      <p>只比较 Lv.${c.level} 的${p.name}，固定食材和计算环境。${fixed?'性格无加减，每组副技能只计一次。共 '+num(row.samples):'25 种性格 × '+num(row.samples/25)} 组不重复的已解锁副技能${c.goldLocks?'（前 '+c.goldLocks+' 槽锁金）':''}。副技能顺序不影响当前产出。</p>
      <p>${num(row.better)} 组更高，${num(row.ties)} 组同分，${num(row.lower)} 组更低。组合名次按更高的组数加一计算，效率档位模式每种数值只占一个档位。百分位计入一半同分组合。</p>
      <p>加成与同环境下无性格修正、无副技能的同种个体比较。≈ 表示当前数值在可选组合中没有精确匹配。排名使用实际技能，不含种子推演。</p></details>`;
    return {header,html:`<section class="rt-card gv-verdict">${gradeBlock}</section><section id="sr-matrix" class="rt-card rt-verdict">${details}`};
  }
  window.AtlasGradeView=api;
})();
