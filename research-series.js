// One grid cell per island, strength and score plan. The worker and the
// cooperative fallback share the same sequence, random seeds and aggregation.
((host)=>{
  'use strict';
  function strengths(min,max,steps){
    if(![min,max,steps].every(Number.isSafeInteger)||min<0||max<min||max>1e9||steps<1||steps>200)
      throw Error('请检查能量区间和精细度。');
    if(min===max)return [min];
    const n=Math.min(steps,max-min);
    return Array.from({length:n+1},(_,i)=>min+Math.round((max-min)*i/n));
  }
  function plans({mode,score=100,second=0,interval=10}){
    if(![score,second,interval].every(Number.isInteger)||score<1||score>100||second<0||interval<1||interval>100)
      throw Error('请检查睡眠分数与间隔。');
    if(mode==='single')return [[score,0]];
    if(mode==='dual'){
      if(second<1||score+second>100)throw Error('两次睡眠的分数之和不能超过 100。');
      return [[score,second]];
    }
    if(!['singleStep','dualStep','dualAll'].includes(mode))throw Error('请选择睡眠分割模式。');
    const rows=[];
    if(mode==='singleStep'){
      for(let i=interval;i<100;i+=interval)rows.push([i,0]);
      rows.push([100,0]);
    }else{
      const step=mode==='dualAll'?1:interval;
      for(let i=step;i<100;i+=step)rows.push([i,100-i]);
      if(!rows.length)throw Error('二睡间隔须小于 100 分。');
    }
    return rows;
  }
  function grid(q){
    const energies=strengths(q.min,q.max,q.steps);
    const scores=plans(q);
    if(!q.maps?.length)throw Error('请至少选择一张地图。');
    const cells=q.maps.length*energies.length*scores.length;
    const sessions=q.maps.length*energies.length*scores.reduce((n,p)=>n+(p[1]?2:1),0)*(q.weekly?7:1);
    return {energies,scores,cells,sessions};
  }
  const keys=['shards','exp','candy','items','used','power','count','targetCandy','targetCount'];
  const holidayMap=id=>[1,10001].includes(Number(id));
  // Shared by the research controls and the independent Draw simulator.
  function seasonPreset(today=host.AtlasSeason?.at()){
    return !today?.week?0:today.week===2?14:today.power===3?12:today.power===1.5?13:11;
  }
  function seasonSettings(code,map,profile){
    if(![11,12,13,14].includes(code))return null;
    const q={newYear:code,opts:{}};
    const ids=host.AtlasSeasonEncounter?.ids(code===14?2:1,map)||[];
    return {itemId:107,power:dayMultiplier(q,1),shards:shardRate(q,map,1),candy:code===14?1:1.5,
      boosts:Object.fromEntries(ids.map(id=>[id,profile==='rice'?4:3]))};
  }
  function dayMultiplier(q,d){
    // Bonuses of the same kind use the larger factor. A shard event never
    // clears an independent Drowsy Power setting. Use the actual calendar
    // for the two weekly presets, including Good Sleep Day #42.
    const requested=q.opts.multiplier??1;
    // Zero means no event multiplier that day. In particular, do not round a
    // custom setting below 100% up to 100% on an ordinary weekday.
    const event=q.weekly?
      q.holiday?[0,0,1.5,2,1.5,0,0][d-1]:
      q.newYear&&q.newYear!==14?(d===5?3:d>=6?1.5:0):0:
      q.newYear===12?3:q.newYear===13?1.5:0;
    return Math.max(requested,event||0);
  }
  function shardRate(q,map,d){
    if(q.newYear===14)return Math.max(q.shardBonus??1,1.5);
    if(!q.holiday)return q.shardBonus??1;
    if(!holidayMap(map))return 1;
    return q.weekly?([5,7].includes(d)?3:2):q.holiday;
  }
  function incenseAt(q,d,second){
    const plan=q.incenses?.[Number(second)];
    const active=plan&&(!q.weekly||!plan.days||plan.days.includes(d));
    return {incense:active?plan.incense||0:0,luck:!!(active&&plan.luck),focus:!!(active&&plan.focus)};
  }
  function sessionRates(q,map,d,second){
    const slots=incenseAt(q,d,second);
    return {...slots,dp:dayMultiplier(q,d),shards:shardRate(q,map,d)*(slots.luck?2:1),
      exp:(q.expBonus??1)*(slots.focus?2:1)};
  }
  function drawOptions(q,row,second){
    const {map,energy,first}=row;
    const active=!q.holiday||holidayMap(map);
    const opts={...q.opts,...incenseAt(q,7,false),map,strength:energy,multiplier:dayMultiplier(q,7),score:first};
    if(!active)Object.assign(opts,{include:[],boosts:{},mixed:false});
    const previousCount=second?host.AtlasResearch.pool(opts).count:0;
    if(second)Object.assign(opts,incenseAt(q,7,true),{score:row.second,sleep:q.sleep2||opts.sleep,camp:false,
      itemId:0,itemRates:[0,0,0,0],itemOverrides:{}});
    return {...opts,previousCount,shardMultiplier:shardRate(q,map,7),expMultiplier:q.expBonus??1,
      candyMultiplier:(q.candyBonus??1)*(!second&&q.newYear&&q.newYear!==14?1.5:1)};
  }
  function makeCell(q,map,energy,pair,session,progress){
    const weekly=q.weekly,active=!q.holiday||holidayMap(map);
    const opts={...q.opts,map};
    if(!active)Object.assign(opts,{include:[],boosts:{},mixed:false});
    const out={map,energy,first:pair[0],second:pair[1],chance:0,reduced:0,stars:[0,0,0,0]};
    for(const k of keys)out[k]=0;
    let sumUsage=0,n=0;
    for(let d=1;d<=(weekly?7:1);d++){
      const strength=weekly?Math.round(energy*d/7):energy;
      opts.multiplier=dayMultiplier(q,d);
      const rates=[sessionRates(q,map,d,false),sessionRates(q,map,d,true)];
      const run=(score,second)=>{
        // Use the same seed for the same session even when the grid is reordered.
        const seed=((q.seed??0x7350a)+Math.imul(strength,7919)+map*27691+score*131+(second?42043:0)+d*13)>>>0;
        const r=session({...opts,strength,score,incense:rates[Number(second)].incense,camp:!second&&opts.camp,
          sleep:second&&q.sleep2?q.sleep2:opts.sleep,seed,progress});
        progress?.(1,true);
        return r;
      };
      const a=run(pair[0],false),b=pair[1]?run(pair[1],true):null;
      const r=b?host.AtlasResearch.combine(a,b):a;
      out.reduced+=r.reduced||0;
      out.chance=1-(1-out.chance)*(1-r.chance);
      for(const k of keys){
        let v=r[k];
        // First-session rewards never cross the daily cap. Take the second
        // share after the position-specific reduction, then apply its incense.
        if(k==='shards'||k==='exp')v=a[k]*rates[0][k]+Math.max(0,v-a[k])*rates[1][k];
        if(k==='candy'||k==='targetCandy'){
          if(q.newYear&&q.newYear!==14)v+=0.5*a[k];
          v*=q.candyBonus??1;
        }
        out[k]+=v;
      }
      for(let j=0;j<4;j++)out.stars[j]+=r.stars[j];
      sumUsage+=a.usage+(b?.usage||0);
      n+=b?2:1;
    }
    out.total=out.shards+out.exp;
    out.usage=sumUsage/n;
    return out;
  }
  function* run(q,progress){
    const {energies,scores}=grid(q);
    let done=0;
    const report=(pct,finished)=>{if(finished)done++;progress?.(done+(finished?0:pct))};
    const evaluate=host.AtlasResearch.evaluate;
    for(const energy of energies){
      for(const map of q.maps){
        for(const pair of scores)yield makeCell(q,map,energy,pair,evaluate,report);
      }
    }
  }
  host.AtlasSeries={grid,plans,strengths,run,makeCell,drawOptions,dayMultiplier,sessionRates,incenseAt,seasonPreset,seasonSettings};
})(typeof window==='undefined'?self:window);
