// Expected production model, from wake through the next morning. Inputs are never mutated.
// Reference tables: https://wiki.pokesleep.com/en/energy, /en/main-skills, /en/skill-expectation,
// https://wikiwiki.jp/poke_sleep/メインスキル and the in-game skill descriptions.
// Additional activations are counted at collection, not on each individual help.
(() => {
  'use strict';
  const E=window.AtlasEval, dex=new Map(window.AtlasDex.map(p=>[String(p.id),p]));
  const clamp=(v,a,b,d)=>v!==null&&v!==''&&Number.isFinite(+v)?Math.max(a,Math.min(b,+v)):d;
  const perHour=3600, day=86400;
  const keys=['total','berryCount','berryEnergy','foodCount','foodEnergy','skills','skillEnergy','shards','pot','crit',
    'helps','normalHelps','overflowHelps','extraHelps','healing','activeHours','candy','juice','indirect','berryHelps','foodHelps','eventBerries','eventBerryEnergy','skillFoodCount','skillBerryCount','bonusSkills'];
  const zero=Object.fromEntries(keys.map(k=>[k,0]));
  const stats=()=>({...zero,ingredients:{},berries:{},berryEnergies:{},interval:0});
  const add=(obj,key,n)=>{obj[key]=(obj[key]||0)+n};
  function sum(list){
    const r=stats();
    for(const row of list){
      for(const k of keys)r[k]+=row[k];
      for(const k in row.ingredients)add(r.ingredients,k,row.ingredients[k]);
      for(const k in row.berries)add(r.berries,k,row.berries[k]);
      for(const k in row.berryEnergies)add(r.berryEnergies,k,row.berryEnergies[k]);
    }
    r.interval=r.helps>0?r.activeHours*perHour/r.helps:0;
    return r;
  }
  const factor=e=>e>80?.45:e>60?.52:e>40?.58:e>0?.66:1;
  const meal=e=>Math.max(1,9-Math.floor(Math.max(0,e-1)/10));
  const berryGain=(h,zone)=>h.v.unitBerry*(h.p.type==='超能力'?1+zone:1);
  // Successful help rolls accumulate until one (two on Skill/All) is stored.
  // A fractional attempt is the weighted mixture of adjacent integer counts.
  function stock(h,n=h.rolls){
    const r=h.rate;
    if(n<=0||r<=0)return [0,0];
    if(r>=1)return [Math.min(n,1),Math.min(n,h.v.stock)];
    const k=Math.floor(n),f=n-k,q=1-r,z=Math.pow(q,k),one=1-z*(1-r*f);
    const exactlyOne=z*r*(k/q*(1-f*r)+f);
    return [one,h.v.stock===1?one:Math.max(one,2*one-exactlyOne)];
  }
  // Each entry contains own berries/berries per teammate for 1...5 different species.
  const lunarOwn=[[5,7,9,12,14],[9,12,15,16,19],[13,17,18,20,24],[17,19,25,28,29],[21,24,27,28,30],[25,29,30,31,32]];
  const lunarOthers=[[1,1,1,1,2],[1,1,1,2,3],[1,1,2,3,4],[1,2,2,3,5],[1,2,3,5,7],[1,2,4,6,9]];
  const meteorOwn=[[12,14,18,18,20],[21,24,29,30,33],[29,29,35,37,41],[38,39,42,45,50],[43,44,48,52,57],[48,50,55,60,65]];
  const meteorOthers=[[1,1,1,2,2],[1,1,1,2,2],[1,2,2,3,3],[1,2,3,4,4],[2,3,4,5,5],[3,4,5,6,6]];
  const boosts=[[2,2,3,4,6],[3,3,4,5,7],[3,3,5,6,8],[4,4,6,7,9],[4,5,7,8,10],[5,6,8,9,11]];
  const burst=[11,14,21,24,27,30], burstOthers=[1,2,2,3,4,5];
  const rollPool=['能量填充S(X)','能量填充S(X~Y)','能量填充M','蓄力（能量填充S）','树果遽增','波导弹（梦之碎片获取S）','帮手支援S',
    '食材获取S','健美（料理辅助S）','超幸运（食材精选S）','怪力钳（食材精选S）','礼物（食材获取S）','正电（食材获取S）',
    '活力疗愈S','蹭蹭脸颊（活力疗愈S）','活力填充S','活力全体疗愈S','月光（活力填充S）','树果汁（活力全体疗愈S）',
    '料理强化S','料理成功S','负电（料理强化S）','梦之碎片获取S(X)','梦之碎片获取S(X~Y)','帮手加速（属性）','新月祈祷（活力全体疗愈S）','魔法火焰（料理跃进S）','帮手照应S'];
  const typeIndex=(party,t)=>Math.max(0,new Set(party.filter(h=>h.p.type===t).map(h=>h.p.number)).size-1);
  function food(s,id,n,area,skill=false){
    if(!n)return;
    const power=n*E.foodBase[id]*area;
    add(s.ingredients,id,n);
    s.foodCount+=n;s.foodEnergy+=power;s.total+=power;
    if(skill){s.indirect+=power;s.skillFoodCount+=n}
  }
  function berry(s,h,n,zone,skill=false){
    if(!n)return;
    const power=n*berryGain(h,zone);
    add(s.berries,h.p.fruit,n);add(s.berryEnergies,h.p.fruit,power);s.berryCount+=n;s.berryEnergy+=power;s.total+=power;
    if(skill){s.indirect+=power;s.skillBerryCount+=n}
  }
  function production(h,n,overflow,zone,extra=false){
    const s=h.out;
    if(extra)s.extraHelps+=n;
    else{s.normalHelps+=n;s.overflowHelps+=overflow;s.helps+=n+overflow}
    const foodRolls=n*h.v.foodRate/100,berryRolls=n+overflow-foodRolls;
    s.berryHelps+=berryRolls;s.foodHelps+=foodRolls;
    berry(s,h,berryRolls*h.qty,zone,extra);
    if(h.eventBerry){
      const ev=berryRolls*h.eventBerry;
      s.eventBerries+=ev;s.eventBerryEnergy+=ev*berryGain(h,zone);
    }
    for(const [id,count] of h.foods)food(s,id,count*foodRolls/h.foods.length,h.area,extra);
  }
  function prepare(row,index,opts,env){
    const p=dex.get(String(row?.id));
    if(!p)throw new RangeError('未知宝可梦编号 '+row?.id);
    const c={...row.config,...env,fullBag:false,hours:24,energy:0,hb:0};
    const v=E.evaluate(p,c);
    if(!v.valid)throw new RangeError('缺少基础数据 '+p.name);
    const nature=E.natures.find(n=>n.id===v.config.nature);
    const foods=E.foodLevels.filter(lv=>v.config.level>=lv).map((lv,i)=>{
      const [id,count]=p.ingredients[lv][v.config.slots[i]];
      return [id,count+v.foodExtra+clamp(opts.foodBonus,0,10,0)];
    });
    const eventBerry=clamp(opts.berryBonus,0,10,0),qty=v.berryQty+eventBerry;
    const mean=qty+(foods.reduce((a,b)=>a+b[1],0)/foods.length-qty)*v.foodRate/100;
    const startEnergy=clamp(opts.vitality&&opts.dynamicEnergy===false?null:row.startEnergy,0,150,clamp(opts.startEnergy,0,150,100));
    const publicConfig={...v.config,energy:startEnergy};
    const modes=['normal','full','infinite'];
    const inventory=modes.includes(row.inventory)?row.inventory:modes.includes(opts.inventory)?opts.inventory:'normal';
    const result={id:p.id,p,index,inventory,name:row.name||p.name,uid:row.uid,config:publicConfig,skillName:v.skillName,
      active:v.active,carry:v.carry,stock:v.stock,skillRate:v.skillRate,effectiveSkillRate:v.effectiveSkillRate,foodRate:v.foodRate,
      skillLevel:v.skillLevel,unitBerry:v.unitBerry,berryQty:qty,startEnergy,wakeReady:0,awake:stats(),asleep:stats(),hourly:[]};
    return {p,index,v,c,result,foods,qty,mean,eventBerry,room:v.carry/mean,rate:v.effectiveSkillRate/100,
      clock:600,interval:v.interval,energy:startEnergy,area:1+v.config.bonus/100,rolls:0,pending:0,
      healing:nature.up==='V'?1.2:nature.down==='V'?.88:1,inUse:false,energyDelta:0,energyArea:0,multArea:0};
  }
  const bonusNames={hb:'helperBonus',energy:'energy',dream:'dream',expR:'expR',expSleep:'expSleep'};
  function activeBonuses(party){
    return Object.fromEntries(Object.entries(bonusNames).map(([k,id])=>[k,party.filter(h=>h.v.active.includes(id)).length]));
  }
  function buildSchedule(opts,helpers,warn){
    const rows=Array.isArray(opts.sessions)&&opts.sessions.length?opts.sessions:[{start:0,end:24,indices:helpers.map(h=>h.index)}];
    const slots=rows.map(r=>({
      from:Math.round(clamp(r.start,0,24,0)*perHour),to:Math.round(clamp(r.end,0,24,24)*perHour),
      indices:[...new Set((Array.isArray(r.indices)?r.indices:[]).map(Number).filter(k=>helpers[k]))]
    })).filter(r=>r.from<r.to).sort((a,b)=>a.from-b.from);
    const edges=[...new Set([0,day,...slots.flatMap(r=>[r.from,r.to])])].sort((a,b)=>a-b);
    const spans=[];
    for(let i=0;i<edges.length-1;i++){
      const from=edges[i],to=edges[i+1],active=slots.filter(r=>r.from<=from&&r.to>=to);
      if(active.length>1)warn.add('有时段重叠，重叠时间按起点靠后的时段计算。');
      const ids=active.at(-1)?.indices||[];
      if(ids.length>5)warn.add('同一时段最多使用前 5 名成员。');
      if(!ids.length&&helpers.length)warn.add('空白时段未计入任何产出。');
      const party=ids.slice(0,5).map(i=>helpers[i]),last=spans.at(-1);
      if(last&&last.party.length===party.length&&last.party.every(h=>party.includes(h)))last.to=to;
      else spans.push({from,to,party,bonuses:activeBonuses(party)});
    }
    return spans;
  }

  const randomFoods=E.foodBase.map((_,i)=>i).slice(1);
  const complementary=name=>/^(正电|负电)/.test(name);
  // Resource totals and fast-mode approximations. dayModel resolves actual targets.
  // Triggered extra helps never emit skill rolls or consume normal bag capacity.
  const excludedFromCopy=new Set(['梦魇（能量填充M）','治愈波动（活力疗愈S）','流星群（树果遽增）','精神击破（树果领域）']);
  function effect(h,party,ctx,name,times,level,allowBonus=true,source=h){
    if(times<=0)return;
    const s=h.out, pick=a=>a[Math.min(level,a.length)-1];
    const resource=E.resource[name]?pick(E.resource[name][1]):0;
    const direct=E.strength[name]?pick(E.strength[name])*times*h.area:0;
    s.skillEnergy+=direct;s.total+=direct;
    if(name.includes('梦之碎片'))s.shards+=resource*times;
    function heal(target,amount){
      if(ctx.traced&&ctx.dynamic)return;
      const gain=amount*target.healing*times;
      s.healing+=gain;
      if(!ctx.traced&&ctx.dynamic&&gain>0)target.energyDelta+=gain;
    }
    function randomHeal(amount){
      if(ctx.traced&&ctx.dynamic)return;
      // energy is the snapshot at the start of this batch. Tiny differences
      // from summing earlier expected effects should not break a lowest-energy tie.
      const lo=Math.min(...party.map(t=>t.energy));
      const lowest=t=>ctx.dynamic?t.energy-lo<=1e-9:t.energy===lo;
      const ties=party.filter(lowest).length;
      for(const t of party)heal(t,amount*.5*(1/party.length+(lowest(t)?1/ties:0)));
    }
    function ingredients(ids,count){
      for(const id of ids)food(s,id,times*count/ids.length,h.area,true);
    }
    function burstFor(own,others){
      for(const t of party)berry(s,t,times*(h===t?own:others),ctx.batchZone,true);
    }
    function giveRolls(rolls){
      if(!allowBonus||ctx.traced&&ctx.dynamic)return;
      for(const t of party){
        const chance=1-Math.pow(1-t.v.skillRate/100,rolls);
        t.pending=1-(1-t.pending)*Math.pow(1-chance/party.length,times);
      }
    }
    switch(name){
    case '梦魇（能量填充M）':
      if(!ctx.traced&&ctx.dynamic)for(const t of party)if(t.p.type!=='恶')t.energyDelta-=12*times;
      break;
    case '精神击破（树果领域）':
      ctx.zone=Math.min(.24,ctx.zone+pick([.006,.008,.01,.012,.016,.020])*times);
      break;
    case '料理成功S': s.crit+=resource*times;break;
    case '料理强化S': s.pot+=resource*times;break;
    case '魔法火焰（料理跃进S）':
      s.pot+=resource*times;
      s.crit+=times*pick([1,2,2,3,3,4,5]);break;
    case '负电（料理强化S）':
      s.pot+=resource*times;
      if(party.some(t=>t!==h&&complementary(t.v.skillName)))randomHeal(pick([8,10,13,17,23,30,35]));
      break;
    case '正电（食材获取S）':
      if(party.some(t=>t!==h&&complementary(t.v.skillName)))ingredients([h.foods[0][0]],pick([6,7,8,9,10,11,12]));
      ingredients(ctx.foods,resource);break;
    case '食材获取S': ingredients(ctx.foods,resource);break;
    case '健美（料理辅助S）':
      ingredients(ctx.foods,resource);
      s.crit+=times*pick([1,2,2,3,3,4,5]);break;
    case '礼物（食材获取S）':
      ingredients(ctx.foods,resource);s.candy+=times*4/3;break;
    case '食材精选S':
      ingredients(source.p.ingredients[60].map(r=>r[0]),resource);break;
    case '怪力钳（食材精选S）':
      ingredients([4,10,12,16],pick(E.resource['食材精选S'][1])*1.185);break;
    case '超幸运（食材精选S）':
      ingredients([2,7,15,17],pick(E.resource['食材精选S'][1])*.842);
      s.shards+=times*pick([500,720,1030,1440,2000,2800,4000])*(.131+5*.027);break;
    case '活力疗愈S': randomHeal(resource);break;
    case '活力全体疗愈S': for(const t of party)heal(t,ctx.traced?pick([5,7,9,11.4,15,18.1]):resource);break;
    case '活力填充S': heal(h,ctx.traced?pick([12,16.2,21.2,26.6,33.6,43.4]):resource);break;
    case '月光（活力填充S）':
      heal(h,pick([12,16.2,21.2,26.6,33.6,43.4]));
      randomHeal(.45*pick([6.3,7.7,10.1,13,17.2,22.8]));break;
    case '树果汁（活力全体疗愈S）':
      for(const t of party)heal(t,pick([5,7,9,11.4,15,18.1]));
      s.juice+=times*.185;break;
    case '新月祈祷（活力全体疗愈S）': {
      for(const t of party)heal(t,pick([3,4,5,7,9,11]));
      const i=typeIndex(party,'超能力');
      burstFor(pick(lunarOwn)[i],pick(lunarOthers)[i]);break;
    }
    case '流星群（树果遽增）': {
      const i=typeIndex(party,'龙'),plus=party.some(t=>t.p.number===380)?pick([2,3,5,7,9,11]):0;
      burstFor(pick(meteorOwn)[i]+plus,pick(meteorOthers)[i]);break;
    }
    case '树果遽增': burstFor(pick(burst),pick(burstOthers));break;
    case '画皮（树果遽增）': {
      const chance=1-Math.pow(1-.185,times);
      const lucky=(1-(h.lucky||0))*chance;
      h.lucky=(h.lucky||0)+lucky;
      burstFor(pick([8,10,15,17,19,21])*(1+2*lucky/times),pick(burstOthers));break;
    }
    case '帮手支援S':
      for(const t of party)production(t,times*resource/party.length,0,ctx.batchZone,true);
      break;
    case '帮手加速（属性）': {
      const n=pick(boosts)[typeIndex(party,h.p.type)];
      for(const t of party)production(t,times*n,0,ctx.batchZone,true);
      break;
    }
    case '治愈波动（活力疗愈S）': {
      const n=pick([1,2,2,3,4,4])+(party.some(t=>t.p.number===381)?pick([1,1,2,2,2,3]):0);
      const weight=Math.min(1,2/party.length);
      for(const t of party){
        heal(t,pick([6,8,10,13,17,22])*weight);
        production(t,times*n*weight,0,ctx.batchZone,true);
      }
      break;
    }
    case '蹭蹭脸颊（活力疗愈S）':
      randomHeal(pick([9,12,16,20,27,35]));giveRolls(pick([2,3,4,5,6,7]));break;
    case '帮手照应S':
      for(const t of party)production(t,times*pick([3,3,4,4,5,6,7])/party.length,0,ctx.batchZone,true);
      giveRolls(pick([1,2,2,3,4,5,6]));break;
    case '模仿（技能复制）':
    case '变身（技能复制）': {
      const list=party.filter(t=>t!==h&&!excludedFromCopy.has(t.v.skillName));
      const fallback='能量填充S(X)';
      if(!list.length)effect(h,party,ctx,fallback,times,level,allowBonus);
      for(const t of list)effect(h,party,ctx,t.v.skillName.includes('技能复制')?fallback:t.v.skillName,times/list.length,level,allowBonus,t);
      break;
    }
    case '挥指':
      for(const key of rollPool)effect(h,party,ctx,key,times/rollPool.length,level,allowBonus);
      break;
    }
  }
  function activate(h,party,ctx,count,bonus=false){
    if(count<=0)return;
    h.out.skills+=count;
    if(bonus)h.out.bonusSkills+=count;
    if(h.p.id==='151')h.out.candy+=count*E.resource['十项全能'][1][h.v.skillLevel-1];
    effect(h,party,ctx,h.v.skillName,count,h.v.skillLevel,!bonus);
  }
  function progress(h,duration,ctx){
    const s=h.out,scale=1/h.interval;
    let helps=0,remaining=duration;
    while(remaining>0){
      const dt=ctx.dynamic&&h.energy>0?Math.min(remaining,h.clock):remaining;
      const work=dt/factor(h.energy);
      h.energyArea+=dt*h.energy;h.multArea+=work;
      helps+=work*scale;remaining-=dt;
      if(ctx.dynamic&&h.energy>0){
        h.clock-=dt;
        if(h.clock<=0){h.clock=600;h.energy=Math.max(0,h.energy-1)}
      }
    }
    s.activeHours+=duration/perHour;
    // Bag limits apply to this partner's regular rolls. Support from teammates is accounted separately.
    const mode=h.result.inventory;
    const occupied=mode==='full'?0:mode==='infinite'?helps:Math.min(helps,Math.max(0,h.room-h.rolls));
    h.rolls+=occupied;
    production(h,occupied,helps-occupied,ctx.zone);
  }
  function settleActivity(party){
    // One net change per target, bounded once. Nominal healing is still
    // attributed to each caster, before recovery limits or opposing drains.
    for(const h of party)if(h.energyDelta!==0){
      h.energy=Math.min(150,Math.max(0,h.energy+h.energyDelta));
      h.energyDelta=0;
    }
  }
  function collect(party,ctx){
    // A roll granted by an earlier helper must survive the next helper's turn.
    for(const h of party)h.pending=0;
    for(const h of party){
      const [one,expected]=stock(h);
      h.ready=100*one;h.rolls=0;
      activate(h,party,ctx,expected);
    }
    // Extra activations see the completed primary batch.
    if(ctx.dynamic)settleActivity(party);
    ctx.batchZone=ctx.zone;
    for(const h of party)if(h.pending>0)activate(h,party,ctx,h.pending,true);
    if(ctx.dynamic)settleActivity(party);
  }
  function point(hour,energy=0,ready=0){
    return {hour,energy,ready,total:0,berryEnergy:0,foodEnergy:0,skillEnergy:0,skills:0,helps:0};
  }
  const pointKeys=['total','berryEnergy','foodEnergy','skillEnergy','skills','helps'];
  function record(helpers,hour,party,team){
    const pt=point(hour);
    for(const h of helpers){
      const m=h.result,inUse=party.includes(h);
      const a=point(hour,h.energy,inUse?h.ready:0);
      a.active=inUse;
      for(const k of pointKeys){
        a[k]=m.awake[k]+m.asleep[k];
        pt[k]+=a[k];
      }
      m.hourly.push(a);
      if(inUse){pt.energy+=a.energy/party.length;pt.ready+=a.ready/party.length}
    }
    team.push(pt);
  }
  function finish(h){
    const m=h.result;
    for(const s of [m.awake,m.asleep]){
      if(s.helps)s.interval=s.activeHours*perHour/s.helps;
    }
    Object.assign(m,sum([m.awake,m.asleep]));
    const secs=perHour*m.activeHours;
    m.endEnergy=m.hourly.at(-1)?.energy??h.energy;
    m.energyAvg=secs?h.energyArea/secs:m.startEnergy;
    m.energyMultiplier=secs?h.multArea/secs:1;
    m.timeToFull=!secs||m.inventory==='infinite'?null:m.inventory==='full'?0:h.room*(m.awake.interval||m.interval)/perHour;
    m.distribution=[{kind:'berry',id:h.p.fruit,qty:h.qty,probability:100-m.foodRate,helps:m.berryHelps},
      ...h.foods.map(([id,qty])=>({kind:'food',id,qty,probability:m.foodRate/h.foods.length,helps:m.foodHelps/h.foods.length}))];
    return m;
  }
  // Daily mode: individual paths keep each recipient's decay clock, bag and charge
  // count. The production ledger integrates over the same trajectories.
  // Standalone analyze() remains available for cheap bulk lineup searches.
  function dayModel(helpers,awake,ctx,spans){
    const dynamic=ctx.dynamic, size=dynamic?512:1, preview=dynamic?8:1;
    const trace={size,preview,awake:awake/60,points:[],visits:[],single:[],score:day-awake<5400?0:Math.min(100,Math.round((day-awake)/306))};
    const names=helpers.map(h=>[h.p.id,h.result.skillName,h.result.startEnergy,h.result.inventory,h.result.config.level,
      h.result.config.nature,h.v.skillLevel,h.rate,h.v.carry,h.v.interval,h.v.foodRate,h.v.active.join(',')].join('|'));
    const order=(a,b)=>names[a.index]<names[b.index]?-1:names[a.index]>names[b.index]?1:a.index-b.index;
    // Reproducible, separate streams for each trial. Never use team position
    // as a tie breaker for a low-energy target.
    const seeds=Uint32Array.from({length:size},(_,i)=>Math.imul(0x9e3779b1,i+1));
    function draw(i){
      let x=seeds[i];x^=x<<13;x^=x>>>17;x^=x<<5;
      seeds[i]=x;return (x>>>0)/4294967296;
    }
    // Keep a separate stream for skill rolls so opening the app more often
    // does not itself redraw the drought or the fractional progress of a help.
    function wait(h,i,initial=false){
      const a=h.path;
      if(!a.rate)return Infinity;
      if(a.rate>=1)return 1;
      let x=a.stream[i];x^=x<<13;x^=x>>>17;x^=x<<5;
      a.stream[i]=x;
      const u=(x>>>0)/4294967296;
      // A random starting point in a capped geometric renewal process.
      const mass=initial?1-Math.pow(1-a.rate,a.cap):1;
      return Math.min(a.cap,1+Math.floor(Math.log1p(-u*mass)/Math.log1p(-a.rate)));
    }
    let id=0;
    for(const h of helpers.slice().sort(order)){
      const onDuty=spans.some(s=>s.party.includes(h));
      if(onDuty)id++;
      h.path={e:new Float64Array(size).fill(h.energy),clock:new Float64Array(size).fill(600),
        bag:new Float64Array(size),phase:new Float64Array(size),until:new Float64Array(size),
        rate:h.v.skillRate/100,cap:h.v.config.pityMode?h.v.pity:Infinity,stream:new Uint32Array(size),
        charges:new Uint8Array(size),bonus:new Uint8Array(size),
        high:0,low:0,received:0,waste:0,hits:0,miss:new Uint8Array(size).fill(1)};
      if(onDuty)for(let i=0;i<size;i++){
        h.path.phase[i]=draw(i);
        h.path.stream[i]=(Math.imul(id,0x85ebca6b)^Math.imul(i+1,0x9e3779b1))||1;
        h.path.until[i]=wait(h,i,true);
      }
    }
    let active=[],logs=[],singleCount=0,pulseCount=0,pulseHits=0;
    function advance(h,dt){
      const a=h.path,mode=h.result.inventory;
      let work=0,area=0,normal=0,average=0;
      for(let i=0;i<size;i++){
        let e=a.e[i],left=dt,secs=0;
        while(left>0){
          const t=dynamic&&e>0?Math.min(left,a.clock[i]):left;
          area+=e*t;secs+=t/factor(e);
          if(e>80)a.high+=t;
          if(e<=40)a.low+=t;
          if(dynamic&&e>0&&(a.clock[i]-=t)<=0){a.clock[i]=600;e=Math.max(0,e-1)}
          left-=t;
        }
        a.e[i]=e;average+=e;work+=secs;
        const helps=secs/h.interval;
        const regular=mode==='full'?0:mode==='infinite'?helps:Math.min(helps,Math.max(0,h.room-a.bag[i]));
        if(dynamic){
          const available=mode==='full'?0:mode==='normal'?Math.max(0,Math.ceil(h.room)+4-a.bag[i]):Infinity;
          let n=Math.floor(a.phase[i]+Math.min(helps,available));
          a.phase[i]=(a.phase[i]+helps)%1;
          while(n>0&&a.charges[i]<h.v.stock){
            if(n<a.until[i]){a.until[i]-=n;break}
            n-=a.until[i];a.charges[i]++;a.until[i]=wait(h,i);
          }
        }
        a.bag[i]=mode==='full'?0:Math.min(a.bag[i]+helps,mode==='normal'?Math.ceil(h.room)+4:Infinity);normal+=regular;
      }
      h.energy=average/size;h.energyArea+=area/size;h.multArea+=work/size;
      h.out.activeHours+=dt/perHour;
      production(h,normal/size,Math.max(0,work/h.interval-normal)/size,ctx.zone);
    }
    function target(i,prefer){
      if(active.length===1)return active[0];
      // Community estimate: 5 helpers with one lowest -> 70%, 7.5% each.
      // Split the preference among ties; the unbiased portion includes self.
      if(!prefer||draw(i)>=.625)return active[Math.floor(draw(i)*active.length)];
      let low=Infinity,n=0;
      for(const t of active)low=Math.min(low,t.path.e[i]);
      for(const t of active)if(t.path.e[i]-low<1e-8)n++;
      let k=Math.floor(draw(i)*n);
      for(const t of active)if(t.path.e[i]-low<1e-8&&k--===0)return t;
    }
    // Count targeted recipients separately from casts. A single Heal Pulse
    // may yield two independent recoveries, including two separate caps.
    function heal(h,i,t,raw,single=false,pulse=0){
      const a=t.path,amount=Math.floor(raw*t.healing*10+1e-8)/10;
      h.out.healing+=amount/size;
      const fromEnergy=a.e[i],gain=Math.min(150-fromEnergy,amount);
      if(gain>0){a.e[i]+=gain;a.clock[i]=600}
      if(single||pulse){
        a.received+=gain;a.waste+=amount-gain;a.hits++;a.miss[i]=0;
        if(pulse)pulseHits++;else singleCount++;
      }
      if(i<preview&&logs[i])logs[i].push({from:h.index,to:t.index,gain,single,pulse,fromEnergy,waste:amount-gain});
    }
    function apply(h,i,skill,extra=false){
      const level=h.v.skillLevel,pick=arr=>arr[Math.min(level,arr.length)-1];

      if(skill.includes('技能复制')){
        const list=active.filter(t=>t!==h&&!excludedFromCopy.has(t.v.skillName));
        skill=list[Math.floor(draw(i)*list.length)]?.v.skillName||'';
      }
      if(skill==='挥指')skill=rollPool[Math.floor(draw(i)*rollPool.length)];
      function give(t,n){
        if(!extra&&!t.path.bonus[i]&&draw(i)<1-Math.pow(1-t.v.skillRate/100,n))t.path.bonus[i]=1;
      }
      switch(skill){
        case '活力疗愈S':heal(h,i,target(i,true),pick(E.resource[skill][1]),true);break;
        case '活力填充S':heal(h,i,h,pick([12,16.2,21.2,26.6,33.6,43.4]));break;
        case '活力全体疗愈S':
        case '树果汁（活力全体疗愈S）':
          for(const t of active)heal(h,i,t,pick([5,7,9,11.4,15,18.1]));break;
        case '新月祈祷（活力全体疗愈S）':
          for(const t of active)heal(h,i,t,pick([3,4,5,7,9,11]));break;
        case '月光（活力填充S）':
          heal(h,i,h,pick([12,16.2,21.2,26.6,33.6,43.4]));
          if(draw(i)<.45)heal(h,i,target(i,false),pick([6.3,7.7,10.1,13,17.2,22.8]),true);
          break;
        case '负电（料理强化S）':
          if(active.some(t=>t!==h&&complementary(t.v.skillName)))heal(h,i,target(i,false),pick([8,10,13,17,23,30,35]),true);
          break;
        case '蹭蹭脸颊（活力疗愈S）':{
          const t=target(i,false);
          heal(h,i,t,pick([9,12,16,20,27,35]),true);
          give(t,pick([2,3,4,5,6,7]));break;
        }
        case '帮手照应S':give(target(i,false),pick([1,2,2,3,4,5,6]));break;
        case '治愈波动（活力疗愈S）':{
          const first=Math.floor(draw(i)*active.length),amount=pick([6,8,10,13,17,22]);
          const cast=++pulseCount;
          heal(h,i,active[first],amount,false,cast);
          if(active.length>1)heal(h,i,active[(first+1+Math.floor(draw(i)*(active.length-1)))%active.length],amount,false,cast);
          break;
        }
        case '梦魇（能量填充M）':
          for(const t of active)if(t.p.type!=='恶')t.path.e[i]=Math.max(0,t.path.e[i]-12);
          break;
      }
    }
    function refresh(){
      for(const h of active){
        let sum=0;
        for(const v of h.path.e)sum+=v;
        h.energy=sum/size;
      }
    }
    function take(t){
      const before=singleCount,priorPulses=pulseCount,priorHits=pulseHits;
      logs=Array.from({length:preview},()=>[]);
      ctx.batchZone=ctx.zone;
      for(const h of active){
        const a=h.path;
        let pre=0,count=0;
        for(let i=0;i<size;i++){
          if(dynamic){pre+=Number(a.charges[i]>0);count+=a.charges[i]}
          else{const [one,expected]=stock(h,a.bag[i]);pre+=one;count+=expected}
          a.bag[i]=0;a.bonus[i]=0;
        }
        h.ready=100*pre/size;
        activate(h,active,ctx,count/size);
      }
      if(dynamic){
        for(let i=0;i<size;i++){
          // Randomized collection order, with consecutive charges resolved one at a time.
          const queue=active.filter(h=>h.path.charges[i]);
          for(let j=queue.length-1;j>0;j--){
            const k=Math.floor(draw(i)*(j+1));
            [queue[j],queue[k]]=[queue[k],queue[j]];
          }
          for(const h of queue)for(let n=0;n<h.path.charges[i];n++)apply(h,i,h.v.skillName);
          for(const h of active)if(h.path.bonus[i])apply(h,i,h.v.skillName,true);
        }
      }
      ctx.batchZone=ctx.zone;
      for(const h of active){
        const bonus=dynamic?h.path.bonus.reduce((a,b)=>a+b,0)/size:h.pending;
        if(bonus>0)activate(h,active,ctx,bonus,true);
        h.pending=0;h.path.charges.fill(0);
      }
      refresh();
      trace.visits.push({t:t/60,singles:(singleCount-before)/size,
        pulses:(pulseCount-priorPulses)/size,pulseHits:(pulseHits-priorHits)/size,logs});
    }
    function adjust(kind,b){
      if(!dynamic)return;
      for(const h of active){
        const a=h.path,cap=h.v.active.includes('energy')?105:100;
        const sleepGain=trace.score*h.healing*(1+.14*b.energy);
        for(let i=0;i<size;i++){
          const e=a.e[i];
          const gain=kind==='meal'?Math.min(150-e,meal(e)):Math.max(0,Math.min(cap-e,sleepGain));
          if(gain>0){a.e[i]+=gain;a.clock[i]=600}
        }
      }
      refresh();
    }
    function snap(t,kind){
      const values=helpers.map(h=>active.includes(h)?h.energy:null);
      const mean=active.length?active.reduce((s,h)=>s+h.energy,0)/active.length:null;
      const trials=Array.from({length:preview},(_,i)=>{
        const row=helpers.map(h=>active.includes(h)?h.path.e[i]:null);
        row.push(active.length?active.reduce((s,h)=>s+h.path.e[i],0)/active.length:null);
        return row;
      });
      values.push(mean);
      trace.points.push({t:t/60,kind,values,trials});
    }
    function finish(){
      trace.single=helpers.map(({path:a})=>({received:a.received/size,waste:a.waste/size,hits:a.hits/size,
        missed:a.miss.reduce((s,v)=>s+v,0)/size,high:a.high/size/perHour,low:a.low/size/perHour}));
      return trace;
    }
    function ready(h){
      let prob=0;
      if(dynamic){for(const n of h.path.charges)if(n>0)prob++}
      else for(const n of h.path.bag)prob+=stock(h,n)[0];
      return 100*prob/size;
    }
    function setParty(party){
      for(const h of active)if(!party.includes(h)){h.path.bag.fill(0);h.path.charges.fill(0)}
      active=party.slice().sort(order);
    }
    return {advance,take,adjust,snap,finish,setParty,ready};
  }
  function analyze(input=[],opts={}){
    const sleep=clamp(opts.sleepHours,0,24,8.5),awake=Math.round((24-sleep)*perHour);
    const every=Math.round(perHour*clamp(opts.checkHours,.25,24,3)),warnings=new Set();
    const foods=[...new Set((Array.isArray(opts.unlockedFoods)?opts.unlockedFoods:[]).map(Number).filter(i=>E.foodBase[i]))];
    const ctx={foods:foods.length?foods:randomFoods,zone:0,dynamic:opts.dynamicEnergy!==false};
    const env={sleepHours:sleep,checkHours:every/perHour,pityMode:(opts.pity??opts.pityMode)!==false};
    for(const k of ['camp','favorite','map','favTypes','exFood','exBerry','bonus','skillBoost'])if(opts[k]!=null)env[k]=opts[k];
    const helpers=input.map((row,i)=>prepare(row,i,opts,env)),spans=buildSchedule(opts,helpers,warnings);
    ctx.traced=!!opts.vitality;
    const model=ctx.traced?dayModel(helpers,awake,ctx,spans):null;
    const hourly=[],bonuses=activeBonuses([]),collections=new Set([awake,day,...spans.map(s=>s.to)]);
    const meals=new Set((Array.isArray(opts.meals)?opts.meals:[.5,5.5,11.5]).slice(0,3)
      .map(n=>Math.round(Number(n)*perHour)).filter(t=>t>=0&&t<awake));
    for(let t=every;t<awake;t+=every)collections.add(t);
    if(model&&sleep>0&&sleep<1.5)warnings.add('睡眠不足 90 分钟，次晨不计睡眠回复。');
    if(model)for(const t of collections)if(t>awake&&t<day){
      collections.delete(t);warnings.add('睡眠中换班只切换在场成员，不额外上线。离场伙伴未收取的蓄积不带回。');
    }
    const samples=model?Array.from({length:145},(_,i)=>i*600):[];
    const events=[...new Set([...collections,...meals,...samples,...spans.map(s=>s.to),...Array.from({length:25},(_,i)=>i*perHour)])].sort((a,b)=>a-b);
    for(const {from,to,party,bonuses:b} of spans){
      for(const k in b)bonuses[k]=Math.max(bonuses[k],b[k]);
      for(const h of party){
        const external=b.hb-(h.v.active.includes('helperBonus')?1:0),initial=h.v.reduction;
        h.interval=h.v.interval*(100-Math.min(35,initial+5*external))/(100-initial);
        h.result.config.hb=Math.max(h.result.config.hb,external);
        h.ready=0;
      }
      model?.setParty(party);
      if(from>0&&model){
        if(from>awake)for(const h of party)h.ready=model.ready(h);
        model.snap(from,'shift');
        if(from%perHour===0){
          for(const h of helpers)h.result.hourly.pop();
          hourly.pop();record(helpers,from/perHour,party,hourly);
        }
      }
      let prev=from;
      for(const t of events){
        if(t<from||t>to||t===from&&from!==0)continue;
        const state=t<=awake?'awake':'asleep';
        for(const h of party){
          h.out=h.result[state];
          if(t>prev){
            if(model)model.advance(h,t-prev);
            else progress(h,t-prev,ctx);
          }
        }
        if(model){
          const due=collections.has(t)&&t>0, eats=meals.has(t)&&ctx.dynamic;
          if(due||eats)model.snap(t,t===0?'start':t===day?'preWake':'before');
          if(eats){model.adjust('meal',b);model.snap(t,'meal')}
          if(t===day){
            for(const h of helpers)h.beforeWake=h.energy;
            if(sleep>0&&ctx.dynamic){model.adjust('sleep',b);model.snap(t,'wake')}
          }
          if(due)model.take(t);
          else if(t%perHour===0)for(const h of party)h.ready=model.ready(h);
          if(!eats||due)model.snap(t,t===0?'start':t===day?'morning':t===awake?'bed':due?'collect':'tick');
        }else{
          if(ctx.dynamic&&meals.has(t)){
            for(const h of party){h.energy=Math.min(150,h.energy+meal(h.energy));h.clock=600}
          }
          if(t===day)for(const h of helpers)h.beforeWake=h.energy;
          if(t>0&&collections.has(t)){
            // Existing berries are not retroactively boosted by Psystrike.
            // Apply this convention to all berries generated in one skill batch.
            ctx.batchZone=ctx.zone;
            collect(party,ctx);
          }
          else if(t%perHour===0)for(const h of party)h.ready=stock(h)[0]*100;
        }
        if(t===day)for(const h of party){
          h.energy=h.beforeWake;h.result.wakeReady=h.ready;
        }
        if(t%perHour===0)record(helpers,t/perHour,party,hourly);
        prev=t;
      }
    }
    const members=helpers.map(finish);
    const totals=sum(members);
    totals.awake=sum(members.map(m=>m.awake));totals.asleep=sum(members.map(m=>m.asleep));
    if(model&&ctx.dynamic)warnings.add('全天活力按 512 组作息模拟。逐次收取并重选回复对象，夜间蓄积在次晨结算。');
    if(!model&&ctx.dynamic&&totals.healing>0)warnings.add('同次收取按批次开始时的活力判断最低者，合并活力增减后再限制到 0–150。额外触发按下一批估算。');
    const overflow=members.reduce((n,m)=>n+(m.inventory==='normal'?m.overflowHelps:0),0);
    if(ctx.zone>0)warnings.add('树果领域按批次估算。同批技能取得的树果沿用这批开始时的倍率，新增效果从下一批起生效。');
    if(overflow>.01)warnings.add('正常收取的伙伴预计满包后再帮忙 '+overflow.toFixed(1)+' 次，这部分只计树果。');
    if(members.some(m=>m.skillName==='挥指'||m.skillName.includes('技能复制')))warnings.add('挥指与技能复制按可用技能等权估算。');
    if(members.some(m=>/^(超幸运|怪力钳|月光|画皮|树果汁|礼物|蓄力)/.test(m.skillName)))warnings.add('特殊技能的随机加成按长期均值估算。');
    return {members,totals,hourly,bonuses,warnings:[...warnings],...(model?{vitality:model.finish()}:{})};
  }
  window.AtlasTeam={analyze,analyzeDay:(input,opts)=>analyze(input,{...opts,vitality:true})};
})();
