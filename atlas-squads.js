/* team-meals.js */
(() => {
 'use strict';
 const {foods,recipes}=KitchenData,raw=AtlasEval.foodBase, keys=Object.keys(foods), menu=new Map(recipes.map(r=>[r.id,r]));
 const bonuses=[0,0,2,4,6,8,9,11,13,16,18,19,21,23,24,26,28,30,31,33,35,37,40,42,45,47,50,52,55,58,61,64,67,70,74,77,81,84,88,92,96,100,104,108,113,117,122,127,132,137,142,148,153,159,165,171,177,183,190,197,203,209,215,221,227,234,239,243,248,252,258];
 const times=['早','午','晚'],days=['一','二','三','四','五','六','日'];
 const bound=(x,a,b,f)=>Number.isFinite(+x)?Math.max(a,Math.min(+x,b)):f;
 const num=(x,a,b,f)=>Math.round(bound(x,a,b,f));
 const modeLabels={normal:'只用现有食材',always:'缺口另行补齐',full:'补食材至满锅',fill:'只放散装食材',skip:'不计算料理'};
 function normalize(c={}){
   return {cap:num(c.cap,1,999,69),bottomless:!!c.bottomless,level:num(c.level,1,70,30),mode:Object.hasOwn(modeLabels,c.mode)?c.mode:'normal',type:num(c.type,0,3,1),potMult:bound(c.potMult,.1,5,1),mult:bound(c.mult,.1,5,1),extra:bound(c.extra,0,70,0),baseRate:bound(c.baseRate,0,100,10),sunRate:bound(c.sunRate,0,100,30),fill:!!c.fill,
     levels:Object.fromEntries(recipes.filter(r=>+c.levels?.[r.id]>0).map(r=>[r.id,num(c.levels[r.id],1,70,1)])),
     inventory:Object.fromEntries(keys.map(k=>[k,num(c.inventory?.[k],0,99999,0)])),
     choices:Array.from({length:21},(_,i)=>{const id=+c.choices?.[i];return menu.has(id)||id===-1?id:0})};
 }
 function plan(data,s,c,limit=14){
   const rows=recipes.filter(r=>!c.type||r.type===c.type), t=data.totals;
   // Event applies to permanent capacity. Sunday doubles that, then add
   // the mean skill bonus per meal; Good Camp multiplies the entire pot.
   // https://wiki.pokesleep.com/en/pot
   const cap=i=>c.bottomless?1e6:Math.round((Math.round(c.cap*c.potMult)*(i>=18?2:1)+t.pot/3)*(s.camp?1.5:1));
   const room=keys.map(k=>(t.ingredients[k]||0)/3),stock=keys.map(k=>c.inventory[k]);
   const area=1+s.bonus/100;
   const energy=r=>Math.round(r.energy*(1+bonuses[c.levels[r.id]||c.level]/100));
   const affordable=(r,bag,reserve)=>r.ingredients.every(([k,n])=>bag[k-1]+1e-8>=n+(reserve?.[k-1]||0));
   const add=bag=>bag.map((n,i)=>n+room[i]);
   const unlimited=c.mode==='always'||c.mode==='full';
   const population=rows.map(r=>({...r,base:energy(r)})).sort((a,b)=>b.base-a.base);
   const coverage=population.map(r=>{
     const missing=r.ingredients.map(([k,n])=>[k,Math.max(0,n*21-Math.floor(c.inventory[k]+(t.ingredients[k]||0)*7+1e-8))]).filter(([,n])=>n);
     const servings=Math.min(cap(0)>=r.size?21:cap(18)>=r.size?3:0,...r.ingredients.map(([k,n])=>Math.floor((c.inventory[k]+7*(t.ingredients[k]||0)+1e-8)/n)));
     return {...r,missing,servings};
   }).sort((a,b)=>b.servings-a.servings||b.base-a.base);
   // A future locked recipe takes precedence over all automatic picks.
   // Process locks chronologically so an impossible one never ties up stock.
   // The reverse pass subtracts production between consecutive meals.
   function reservations(ids){
     const need=Array.from({length:21},()=>keys.map(()=>0));
     for(let i=19;i>=0;i--){
       const req=need[i+1].slice();
       for(const [k,n]of menu.get(ids[i+1])?.ingredients||[])req[k-1]+=n;
       need[i]=req.map((q,j)=>Math.max(0,q-room[j]));
     }
     return need;
   }
   const disabled=c.mode==='skip'||c.mode==='fill';
   let available=stock.slice();
   const locks=c.choices.map((id,i)=>{
     available=add(available);
     const r=menu.get(id);
     if(disabled||!r||(c.type&&r.type!==c.type)||r.size>cap(i)||(!unlimited&&!affordable(r,available)))return 0;
     for(const [k,n] of r.ingredients)available[k-1]-=n;
     return id;
   });
   const future=reservations(locks);
   // Deterministic beam search. Preserve a no-meal branch to save food for the next slot.
   let beam=[{bag:stock,score:0,m:[]}];
   for(let i=0;i<21;i++){
     const opts=[], seen=new Map();
     const override=c.choices[i];
     const locked=locks[i]?population.find(r=>r.id===locks[i]):null;
     const pool=locked?[locked]:override!==0||disabled?[]:population;
     for(const state of beam){
       const bag=add(state.bag);
       function push(r){
         const next=bag.slice();
         if(r)for(const [k,n] of r.ingredients)next[k-1]-=n;
         const score=state.score+(r?.base||0)*(i<18?1+c.baseRate*.01:1+c.sunRate*.02);
         const tag=next.map(v=>Math.round(v)).join(',');
         if((seen.get(tag)??-1)>=score)return;
         seen.set(tag,score);
         opts.push({bag:next,score,m:[...state.m,r?.id||0],tag});
       }
       let valid=false;
       for(const r of pool)if(r.size<=cap(i)&&(unlimited||affordable(r,bag,future[i]))){
         push(r);valid=true;
         if(unlimited)break;
       }
       if(!valid||!locked&&!unlimited)push(null);
     }
     beam=opts.filter(x=>seen.get(x.tag)===x.score).sort((a,b)=>b.score-a.score).slice(0,limit);
   }
   const ids=beam[0].m, used=keys.map(()=>0),needs=reservations(ids);
   const sorted=keys.slice().sort((a,b)=>raw[b]-raw[a]);
   let bag=stock.slice(),mean=0,base=0,rawSpent=0,mealCount=0,extraStock=0;
   const slots=[],short=keys.map(()=>0);
   let states=new Map([[c.extra,1]]);
   for(let i=0;i<21;i++){
     const r=menu.get(ids[i]);bag=add(bag);
     let filler=0,spare=cap(i)-(r?.size||0),filled=0,spent=0;
     const missing=[],items=[];
     for(const [k,n]of r?.ingredients||[]){
       const deficit=Math.max(0,n-Math.floor(bag[k-1]+1e-8));
       if(deficit){missing.push([k,deficit]);short[k-1]+=deficit;bag[k-1]+=deficit}
       used[k-1]+=n;bag[k-1]-=n;spent+=n*raw[k];items.push([k,n]);
     }
     if((c.mode==='fill'||c.mode==='full'||c.fill&&c.mode==='normal')&&c.choices[i]!==-1&&(c.choices[i]===0||r||c.mode==='fill')){
       for(const k of sorted){
         const n=Math.max(0,Math.min(spare,Math.floor(bag[k-1]-needs[i][k-1]+1e-8)));
         if(!n)continue;
         bag[k-1]-=n;used[k-1]+=n;filled+=n;spare-=n;filler+=n*raw[k];items.push([k,n]);
       }
       if(spare>0&&c.mode==='full'&&!c.bottomless){
         // External filler is explicitly itemized as apples.
         short[4]+=spare;missing.push([5,spare]);extraStock+=spare;items.push([5,spare]);used[4]+=spare;filler+=raw[5]*spare;filled+=spare;
       }
     }
     const plain=Math.floor(((r?energy(r):0)+filler)*area*c.mult+1e-8), rate=i>=18?c.sunRate:c.baseRate, mult=i>=18?3:2;
     let chance=0,next=new Map();
     for(const [prev,prob]of states){
       const bonus=Math.min(70,prev+t.crit/3);
       const hit=plain?Math.min(1,(rate+bonus)/100):0;
       chance+=prob*hit;
       next.set(bonus,(next.get(bonus)||0)+prob*(1-hit));
       if(hit>0)next.set(0,(next.get(0)||0)+prob*hit);
     }
     states=next;
     const expected=plain*(1+chance*(mult-1));
     mean+=expected;base+=plain;rawSpent+=spent+filler;
     if(plain)mealCount++;
     const selected=menu.get(c.choices[i]);
     const reason=selected&&!r?(disabled?'当前模式不使用食谱':c.type&&selected.type!==c.type?'非本周类别':selected.size>cap(i)?'锅容量不足':'食材不足'):'';
     const slot={i,r,items,missing,plain,chance,expected,mult,rate,filled,reason,capacity:cap(i),title:'周'+days[Math.floor(i/3)]+' · '+times[i%3]};
     // A skipped lock has spent nothing. Show its deficit at this meal only.
     // Do not charge it to the weekly external supplies of cooked dishes.
     if(reason==='食材不足')slot.unmet=selected.ingredients.map(([k,n])=>
       [k,n-Math.floor(bag[k-1]+1e-8)]).filter(([,n])=>n>0);
     slots.push(slot);
   }
   return {slots,coverage,mean,base,mealCount,used,short,extraStock,left:bag,room,stock,rawSpent,cap,area};
 }
 function distribution(plan,t,start=0){
   let seed=618027;const rand=()=>{seed^=seed<<13;seed^=seed>>>17;seed^=seed<<5;return(seed>>>0)/4294967296};
   const samples=new Float64Array(4096);
   for(let i=0;i<samples.length;i++){
     let bonus=start;
     for(const slot of plan.slots){
       bonus=Math.min(70,bonus+t.crit/3);
       if(!slot.plain)continue;
       const success=rand()*100<slot.rate+bonus;
       samples[i]+=slot.plain*(success?slot.mult:1);
       if(success)bonus=0;
     }
   }
   return samples.sort();
 }
 function lockSchedule(c,plan){
   // Keep explicit selections, including a temporarily unavailable recipe.
   return plan.slots.map(x=>c.choices[x.i]||x.r?.id||(x.filled?0:-1));
 }
 window.TeamMeals={plan,normalize,bonuses,modeLabels,distribution,menu,keys,days,times,lockSchedule};
})();

;
/* team-engine.js */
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
    const c={...row.config,...env,fullBag:false,instant:false,exChance:false,hours:24,energy:0,hb:0};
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
    for(const k of ['camp','favorite','map','favTypes','exFood','exBerry','bonus','skillBoost','newYearSkills'])if(opts[k]!=null)env[k]=opts[k];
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
        const external=b.hb-(h.v.active.includes('helperBonus')?1:0);
        h.interval=E.withTeammates(h.v,external);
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

;
/* team.js */
(() => {
'use strict';
const tm=id=>document.getElementById('tm-'+id), root=document.getElementById('team');
const E=AtlasEval, M=TeamMeals, dex=new Map(AtlasDex.map(p=>[p.id,p])), art=AtlasArt;
const esc=v=>String(v??'').replace(/[&<>'"]/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;',"'":'&#39;','"':'&quot;'}[c]));
const f=(n,d=0)=>Number.isFinite(n)?n.toLocaleString('zh-CN',{maximumFractionDigits:d}):'—';
const clamp=(v,l,h,fallback)=>Number.isFinite(+v)?Math.max(l,Math.min(+v,h)):fallback;
const btn=(a,t,i='',cls='')=>`<button type="button" class="${cls}" data-tm="${a}" data-i="${esc(i)}">${t}</button>`;
const opt=(v,t,a,attr='')=>`<option value="${esc(v)}"${String(v)===String(a)?' selected':''}${attr}>${esc(t)}</option>`;
// User names are verbatim. Only generated labels and species names have
// translations. Keep the choice value independent of the visible label.
const nameLock=entry=>{
 const {name,id}=entry;
 if(id!=null)return (entry.originalName??name)===dex.get(String(id))?.name?'':' data-no-translate';
 const generated=/^(示例队伍|我的队伍|队伍 \d+)$/.test(name)||entry.members?.some(h=>h.name===dex.get(h.id)?.name&&name===h.name+' 的队伍');
 return generated?'':' data-no-translate';
};
const nameHtml=(entry,tag='span')=>'<'+tag+nameLock(entry)+'>'+esc(entry.name)+'</'+tag+'>';
const nameOpt=(v,entry,selected,prefix='')=>{
 const lock=nameLock(entry);
 // Native options cannot contain nested markup. A language-neutral swap
 // sign keeps the custom part separate from translatable interface words.
 return opt(v,(lock&&prefix?prefix.replace('替换','⇄'):prefix)+entry.name,selected,lock);
};
const options=(dict,v)=>Object.entries(dict).map(([k,l])=>opt(k,l,v)).join('');
const img=(id,n=48,type='pokemon')=>art[type]?.[id]?`<img loading="lazy" decoding="async" src="${art[type][id]}" width="${n}" height="${n}" alt="">`:'';
const tint=['#496be0','#24a08d','#d98a32','#9971dc','#dc668d','#509bbc','#b16a54','#76883c','#cb54b5','#3f7b87'];
const clone=v=>JSON.parse(JSON.stringify(v)), key='atlas-squads-v1';
const fields=['map','favTypes','exFood','exBerry','skillBoost','bonus','camp','sleepHours','energy','checkHours','pityMode'];
function env(c={}){
 const a=E.normalize(dex.get('25'),{...c,map:c.map??1});
 const startEnergy=clamp(c.startEnergy??(c.dynamicEnergy===false?c.energy:undefined),0,150,100);
 return {...Object.fromEntries(fields.map(k=>[k,a[k]])),pity:a.pityMode,
 foodBonus:Math.round(clamp(c.foodBonus,0,10,0)),berryBonus:Math.round(clamp(c.berryBonus,0,10,0)),
 unlockedFoods:M.keys.map(Number).filter(i=>!Array.isArray(c.unlockedFoods)||!c.unlockedFoods.length||c.unlockedFoods.includes(i)),
 inventory:['full','infinite'].includes(c.inventory)?c.inventory:'normal',dynamicEnergy:c.dynamicEnergy!==false,startEnergy,energy:startEnergy,wake:clamp(c.wake,0,23.99,7),meals:[.5,5.5,11.5].map((v,i)=>clamp(c.meals?.[i],0,23.99,v)).sort((a,b)=>a-b)};
}
const inventoryModes={normal:'正常收取',full:'始终满包',infinite:'无上限'};
const inventoryOptions=(value,mode=team().env.inventory)=>options({'':'跟随队伍 · '+inventoryModes[mode],...inventoryModes},value||'');
const levelOptions=Array.from({length:100},(_,i)=>opt(i+1,'Lv.'+(i+1))).join('');
const shortMode={normal:'正常',full:'满包',infinite:'无限'};
function adjustments(h,i,s){
 const mode=h.inventory||s.inventory,name=esc(h.name),level=h.config.level;
 const custom=!!nameLock(h),id='tm-helper-name-'+i;
 const label=(key,suffix)=>custom?'aria-labelledby="'+id+' '+id+'-'+key+'"':'aria-label="'+name+suffix+'"';
 const inventory=(h.inventory?'单独设置':'跟随队伍')+' · '+inventoryModes[mode];
 return `<div class="tm-adjust">
  <label title="${custom?'':name+' · '}更改等级">
   ${custom?'<span hidden id="'+id+'-level">更改等级</span>':''}
   <span aria-hidden="true">Lv.${level}</span>
   <select data-adjust="level" data-i="${i}" ${label('level','的等级')}>${levelOptions.replace('value="'+level+'"','value="'+level+'" selected')}</select>
  </label>
  <label title="${custom?'':name+' · '}${inventory}" class="tm-bag tm-bag-${mode}${h.inventory?' tm-own-bag':''}">
   ${custom?'<span hidden id="'+id+'-bag">个人背包模式</span>':''}
   <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M9 6V4a3 3 0 0 1 6 0v2M5 21a2 2 0 0 1-2-2v-8a6 6 0 0 1 6-6h6a6 6 0 0 1 6 6v8a2 2 0 0 1-2 2H5ZM7 21v-6a2 2 0 0 1 2-2h6a2 2 0 0 1 2 2v6M11 9h2"/></svg>
   <span aria-hidden="true">${shortMode[mode]}</span>
   <select data-adjust="inventory" data-i="${i}" ${label('bag','的背包模式')}>${inventoryOptions(h.inventory,s.inventory)}</select>
  </label>
 </div>`;
}
tm('cards').addEventListener('change',e=>{
 const control=e.target.closest('select[data-adjust]');
 if(!control)return;
 const {adjust,i}=control.dataset,h=team().members[i];
 if(!h||!line().idx.includes(+i))return;
 if(adjust==='level'){
  const value=+control.value;
  if(!Number.isInteger(value)||value<1||value>100||value===h.config.level)return;
  edit(()=>{h.config.level=value},[h,' 已调至 Lv.'+value]);
 }else if(adjust==='inventory'){
  const value=control.value||undefined;
  if(value===h.inventory||value&&!Object.hasOwn(inventoryModes,value))return;
  edit(()=>{h.inventory=value},[h,' · '+(inventoryModes[value]||'跟随队伍')]);
 }
 tm('cards').querySelector(`select[data-adjust="${adjust}"][data-i="${i}"]`)?.focus({preventScroll:true});
});
// The Box nickname field allows 32 UTF-16 code units. Keep the same limit
// across team previews, editing and sharing, including older saved helpers.
const memberNameLimit=32;
const newMember=(id,c,uid,name,inventory,startEnergy)=>{
 const p=dex.get(String(id));if(!p)throw Error('无效的宝可梦');
 const nickname=String(name||p.name).slice(0,memberNameLimit).replace(/[\uD800-\uDBFF]$/,'');
 return {id:p.id,config:E.normalize(p,{...(c||E.defaultConfig(p)),hours:24,fullBag:false}),uid:typeof uid==='string'?uid.slice(0,80):undefined,name:nickname||p.name,
 startEnergy:Number.isFinite(startEnergy)?clamp(startEnergy,0,150,undefined):undefined,
 inventory:Object.hasOwn(inventoryModes,inventory)?inventory:(c?.fullBag===true&&c.hours!==3&&E.canFullBag(p)?'full':undefined)};
};
function squad(a={}){
 const members=(a.members||[]).slice(0,10).map(r=>newMember(r.id,r.config,r.uid,r.name,r.inventory,r.startEnergy));
 const sessions=(a.sessions||[]).slice(0,6).map(x=>({at:clamp(x.at,0,23.75,0),idx:[...new Set(x.idx.filter(i=>Number.isInteger(i)&&!!members[i]))].slice(0,5)})).sort((a,b)=>a.at-b.at).filter((x,i,all)=>!i||x.at>all[i-1].at);
 if(!sessions.length)sessions.push({at:0,idx:members.slice(0,5).map((_,i)=>i)});
 sessions[0].at=0;
 return {name:String(a.name||'我的队伍').slice(0,28),members,sessions,env:env(a.env),cook:M.normalize(a.cook),demo:!!a.demo,cooked:!!a.cooked,sundayCooked:a.sundayCooked!==false};
}
function sample(){
 return squad({name:'示例队伍',demo:true,env:{map:1,favTypes:['电','火','水']},members:['25','6','9','3','700'].map(id=>newMember(id))});
}
let teams=[],index=0,slot=0,tab='report',period=7,prior,toastTimer,report,plan,drag;
let savedRoster,otherWindow=false;
let rescue='',recovered=false,saveFailed=false,readBlocked=false;
const saveWarning=document.createElement('div');
saveWarning.id='tm-savewarning';
saveWarning.setAttribute('role','status');
tm('environment').after(saveWarning);
const rescueKey=key+':recovery';
try{
 const raw=savedRoster=localStorage.getItem(key);
 if(raw!==null){
   try{
     const p=JSON.parse(raw);
     if(!Array.isArray(p?.teams))throw Error('队伍格式无效');
     for(const [i,row] of p.teams.entries()){
       try{
         const t=squad(row);
         if(+p.index===i)index=teams.length;
         teams.push(t);
       }catch{rescue=raw}
     }
   }catch{rescue=raw}
 }
 recovered=!!rescue;
 if(!rescue)rescue=localStorage.getItem(rescueKey)||'';
}catch{readBlocked=saveFailed=true}
if(!teams.length)teams=[sample()];
const team=()=>teams[index], line=()=>team().sessions[slot]||team().sessions[0];
const clock=(hr,s=team().env)=>{const minutes=Math.round(((hr+s.wake+24)%24)*60)%1440;return String(Math.floor(minutes/60)).padStart(2,'0')+':'+String(minutes%60).padStart(2,'0')};
const sessions=t=>t.sessions.map((x,i)=>({start:x.at,end:t.sessions[i+1]?.at??24,indices:x.idx}));
function sim(t=team(),fast=false){
 const rows=t.env.dynamicEnergy?t.members:t.members.map(m=>({...m,startEnergy:undefined}));
 return (fast?AtlasTeam.analyze:AtlasTeam.analyzeDay)(rows,{...t.env,newYearSkills:!!window.AtlasProductionEvent?.skills,sessions:sessions(t)});
}
function duration(hours){
 const minutes=Math.round(hours*60), h=Math.floor(minutes/60), m=minutes%60;
 return (h?h+' 小时':'')+(m||!h?m+' 分钟':'');
}
function toast(text,undo=false,jump=false){
 clearTimeout(toastTimer);const n=tm('toast');
 n.hidden=false;
 if(Array.isArray(text))n.innerHTML=text.map(part=>typeof part==='string'?esc(part):nameHtml(part)).join('')+' ';
 else n.textContent=text+' ';
 if(undo){const b=document.createElement('button');b.textContent='撤销';b.onclick=()=>{if(prior){({teams,index,slot}=prior);prior=null;persist();show()}n.hidden=true};n.append(b)}
 if(jump){const a=document.createElement('a');a.href='#team';a.textContent='查看队伍';a.onclick=()=>n.hidden=true;n.append(a)}
 toastTimer=setTimeout(()=>n.hidden=true,5400);
}
new MutationObserver(()=>{if(root.hidden)tm('toast').hidden=true}).observe(root,{attributes:true,attributeFilter:['hidden']});
function persist(){
 try{
   if(readBlocked)throw Error('本地存储不可读');
   otherWindow=localStorage.getItem(key)!==savedRoster;
   if(otherWindow){
     saveFailed=true;toast('另一窗口有更新，已保留本次编辑。请先导出再刷新。');return false;
   }
   if(rescue&&localStorage.getItem(rescueKey)!==rescue){
     if(localStorage.getItem(rescueKey))throw Error('请先备份原存档');
     localStorage.setItem(rescueKey,rescue);
   }
   const text=JSON.stringify({teams,index});
   localStorage.setItem(key,text);savedRoster=text;saveFailed=false;return true;
 }catch{saveFailed=true;toast('本地保存失败，请导出队伍备份。');return false}
}
function edit(fn,msg,jump=false){
 if(!msg)tm('toast').hidden=true;
 prior=clone({teams,index,slot});fn(team());slot=Math.min(slot,team().sessions.length-1);
 if(team().demo&&JSON.stringify(prior.teams[prior.index])!==JSON.stringify(team())&&prior.index===index){team().demo=false;if(team().name==='示例队伍')team().name='我的队伍'}
 const ok=persist();show();if(ok&&msg)toast(msg,true,jump);
}
function select(i,preserveSlot=false){if(!teams[i])return;index=i;slot=preserveSlot&&team().sessions[slot]?slot:0;persist();show()}
function create(a,msg){edit(()=>{teams.push(squad(a));index=teams.length-1;slot=0},msg)}
function discard(t,i){
 t.members.splice(i,1);for(const s of t.sessions)s.idx=s.idx.filter(v=>v!==i).map(v=>v>i?v-1:v);
}
function add(m,replace=-1,bench=false,jump=false){
 const demo=jump&&team().demo;
 if(!demo&&replace<0&&((!bench&&line().idx.length>=5)||team().members.length>=10)){
   toast('当前阵容已满，可在队伍中替换成员。',false,true);return false;
 }
 edit(t=>{
   if(demo){t=squad({env:env(m.config)});teams.push(t);index=teams.length-1;slot=0}
   if(replace>=0)t.members[replace]=m;
   else {t.members.push(m);if(!bench)line().idx.push(t.members.length-1)}
 },replace>=0||bench?[m,replace>=0?' 已替换':' 已加入候补']:[m,' 已加入 ',demo?{name:'我的队伍'}:team()],jump);
 return true;
}
window.addTeamMember=(id,c,uid)=>add(newMember(id,c,uid,getAtlasHelpers().find(h=>h.uid===uid)?.name),-1,false,true);
function modal(name,html){
 tm('dialog-title').textContent=name;tm('content').innerHTML=html;
 if(!tm('modal').open)tm('modal').showModal();tm('modal').scrollTop=0;tm('content').scrollTop=0;
}
function close(){tm('modal').close()}
const actions={close};
function rank(power,map=team().env.map){
 const list=AtlasStyles.islands[map]?.levels||[];
 const next=list.find(x=>x[1]>power),i=next?list.indexOf(next)-1:list.length-1;
 return {name:list[i]?.[0]||'未选岛屿',next:next?.[0],remaining:next?next[1]-power:null};
}
// Daily simulations and the 21-meal plan remain the source of truth for
// editors. Every display (including the downloadable card) uses this projection.
const periodNames={day:'单日',week:'一周',sunday:'周日',whistle:'帮手哨'};
let periodId='week',periodView;
function whistleReport(t,raw,which){
 const active=new Set((t.sessions[which]||t.sessions[0]).idx);
 const hb=raw.members.filter((m,i)=>active.has(i)&&m.active.includes('helperBonus')).length;
 const numeric=Object.keys(raw.totals.awake).filter(k=>typeof raw.totals.awake[k]==='number');
 const empty=()=>({...Object.fromEntries(numeric.map(k=>[k,0])),ingredients:{},berries:{},berryEnergies:{}});
 const timeline=(row,enabled)=>Array.from({length:4},(_,hour)=>({
   hour,energy:enabled?100:0,active:enabled,ready:0,skills:0,skillEnergy:0,
   total:row.total*hour/3,berryEnergy:row.berryEnergy*hour/3,foodEnergy:row.foodEnergy*hour/3,helps:row.helps*hour/3
 }));
 const sums=empty();
 const members=raw.members.map((m,i)=>{
   const awake=empty(),asleep=empty(),present=active.has(i);
   const external=hb-Number(m.active.includes('helperBonus'));
   const v=E.evaluate(m.p,{...t.members[i].config,...t.env,hb:Math.max(0,external),energy:100,hours:3});
   const rows=E.foodLevels.filter(l=>l<=v.config.level).map((lv,j)=>m.p.ingredients[lv][v.config.slots[j]]);
   if(present){
     for(const k of ['berryCount','berryEnergy','foodCount','foodEnergy','total','helps','interval'])awake[k]=v[k];
     Object.assign(awake,{activeHours:3,normalHelps:v.helps,foodHelps:v.foodRolls,berryHelps:v.helps-v.foodRolls,
       berries:{[m.p.fruit]:v.berryCount},berryEnergies:{[m.p.fruit]:v.berryEnergy},ingredients:v.ingredients});
     for(const k of numeric)sums[k]+=awake[k];
     for(const type of ['berries','ingredients','berryEnergies'])for(const [key,value] of Object.entries(awake[type]))sums[type][key]=(sums[type][key]||0)+value;
   }
   const distribution=[{kind:'berry',id:m.p.fruit,qty:v.berryQty,probability:100-v.foodRate,helps:awake.berryHelps},
     ...rows.map(([id,qty])=>({kind:'food',id,qty,probability:v.foodRate/rows.length,helps:awake.foodHelps/rows.length}))];
   return {...m,...awake,awake,asleep,config:v.config,inventory:'infinite',hourly:timeline(awake,present),
     startEnergy:100,endEnergy:100,energyAvg:100,energyMultiplier:1/.45,skillRate:0,effectiveSkillRate:0,
     wakeReady:0,timeToFull:null,berryQty:v.berryQty,unitBerry:v.unitBerry,distribution};
 });
 sums.interval=sums.helps?sums.activeHours*3600/sums.helps:0;
 return {members,totals:{...sums,awake:sums,asleep:empty()},hourly:timeline(sums,!!active.size),
   bonuses:{hb},warnings:active.size?[]:['本时段没有上场伙伴，请先添加伙伴。']};
}
function project(t,raw,planned,id=periodId,which=slot){
 const whistle=id==='whistle',sunday=id==='sunday',week=id==='week';
 const data=whistle?whistleReport(t,raw,which):raw;
 const n=week?7:1,hours=whistle?3:24*n,cooked=!whistle&&(sunday?t.sundayCooked!==false:t.cooked);
 const a=data.totals;
 const meals=[];
 if(cooked){
   planned=planned||M.plan(raw,t.env,mealSettings(t));
   if(id==='day'){
     for(let i=0;i<3;i++){
       const expected=planned.slots.filter(x=>x.i%3===i).reduce((s,x)=>s+x.expected,0)/7;
       meals.push({at:t.env.meals[i],expected});
     }
   }else{
     for(const x of planned.slots.slice(sunday?18:0)){
       meals.push({...x,at:(sunday?0:24*Math.floor(x.i/3))+t.env.meals[x.i%3]});
     }
   }
 }
 const meal=meals.reduce((s,x)=>s+x.expected,0);
 const parts=[a.berryEnergy*n,cooked?meal:a.foodEnergy*n,a.skillEnergy*n];
 const total=parts[0]+parts[1]+parts[2];
 const foodFactor=cooked?(a.foodEnergy?meal/a.foodEnergy:0):n;
 const score=x=>(x.berryEnergy+x.skillEnergy)*n+x.foodEnergy*foodFactor;
 const scores=data.members.map(score);
 const mealCount=!cooked?0:id==='day'?planned.mealCount/7:meals.filter(x=>x.plain>0).length;
 return {id,label:periodNames[id],hours,n,data,cooked,parts,total,scores,score,meal,meals,mealCount,foodFactor,
   unassigned:cooked&&!a.foodEnergy?meal:0};
}
function refreshPeriod(){
 periodView=project(team(),report,plan);
 period=periodView.n;
 summary();lineup();paint();
}
function total(r=report,m=plan,t=team(),n=period){
 if(!arguments.length&&periodView)return periodView.total;
 const b=r.totals;
 return (b.berryEnergy+b.skillEnergy)*n+(t.cooked?m.mean*n/7:b.foodEnergy*n);
}
const stats=(label,value,sub='')=>`<div class="tm-stat"><span>${label}</span><b>${value}</b>${sub?`<small>${sub}</small>`:''}</div>`;
const stack=(values,colors=['#7d9bff','#4fd0b4','#ffc16b'])=>{
 const sum=values.reduce((a,b)=>a+b,0);
 return '<div class="tm-stack">'+values.map((v,i)=>`<i style="width:${sum?100*v/sum:0}%;background:${colors[i]}"></i>`).join('')+'</div>';
};
const foodList=items=>Object.entries(items||{}).filter(([,n])=>n>.001).sort((a,b)=>b[1]-a[1]).map(([k,n])=>`<span class="tm-food" title="${KitchenData.foods[k]}">${img(k,24,'food')}${KitchenData.foods[k]} <b>${f(n,1)}</b></span>`).join('');
const tabs=(key,values,active)=>`<div class="tm-switch">${Object.entries(values).map(([v,t])=>`<button data-tm="${key}" data-i="${v}" aria-pressed="${String(active)===v}">${t}</button>`).join('')}</div>`;
function summary(){
 const t=team(),{id,total:p,cooked,parts:v}=periodView,r=rank(p);
 const labels=['树果',cooked?'料理':'食材','技能'];
 const tips=id==='whistle'?'仅当前上场伙伴 · 满活力 3 小时 · 不发动技能':
   id==='sunday'&&cooked?'周日三餐 · '+(t.cook.bottomless?'不限锅量':'每餐 '+f(plan.cap(18))+' 格')+' · 基础大成功率 '+f(t.cook.sunRate,1)+'% · 大成功 ×3':
   id==='day'&&cooked?'按整周排程取日均料理能量':id==='week'&&cooked?'本周 '+plan.mealCount+' 餐 · 含周日大成功加成':
   id==='sunday'?'按原料价值统计 · 切换料理查看周日加成':'';
 tm('summary').innerHTML=`<div class="tm-hero tp-hero" data-period="${id}">
 <div class="tp-controls">
 ${tabs('period',periodNames,id)}
 <div class="tm-opts">${id==='whistle'?'':btn('basis',(cooked?'按料理排程':'按食材原料')+' ⇄')}${actions.night?btn('night','今晚相遇'):''}${btn('tsPicture','<svg aria-hidden="true" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M8 10H4v11h16V10h-4M12 15V3m-4 4 4-4 4 4"/></svg>队伍分享图')}</div>
 </div>
 <div class="tm-power" aria-live="polite">
 <div class="tm-powerline"><b>${f(p)}</b><span>${periodView.label}预计能量</span></div>
 <div>${E.maps[t.env.map]?.name||'自选喜好'} · ${r.name}${r.next?'　距'+r.next+' 还差 '+f(r.remaining):''}</div>
 ${tips?'<div class="tp-tips">'+tips+'</div>':''}</div>
 <div class="tm-break">${stack(v)}<div>${v.map((val,i)=>stats(labels[i],f(val),f(p?100*val/p:0,1)+'%')).join('')}</div></div>
 </div>`;
}
function lineup(){
 const t=team(),s=t.env,group=line(),m=E.maps[s.map];
 tm('select').innerHTML=teams.map((a,i)=>nameOpt(i,a,index)).join('');
 tm('caption').textContent='出场伙伴 · '+group.idx.length+'/5';
 tm('sessions').innerHTML=t.sessions.length>1?tabs('session',Object.fromEntries(sessions(t).map((x,i)=>[i,clock(x.start)+'–'+clock(x.end)])),slot):'';
 tm('cards').innerHTML=Array.from({length:5},(_,j)=>{
   const i=group.idx[j],h=t.members[i],r=report.members[i];
   if(!h||!r)return `<button class="tm-vacant" data-tm="pick"><b>＋</b><span>添加伙伴</span></button>`;
  return `<div class="tm-partner" data-i="${i}" style="--accent:${tint[i]}">
   <button type="button" data-tm="member" data-i="${i}" class="tm-card" draggable="true" title="${nameLock(h)?'编辑伙伴':'编辑 '+esc(h.name)}">
   ${h.config.shiny?'<span class="tm-shiny" aria-label="闪光">✦</span>':''}
   ${img(h.id,70)}<strong id="tm-helper-name-${i}"${nameLock(h)}>${esc(h.name)}</strong><small>${r.p.specialty}专长 · ${f(periodView.scores[i])}</small>
   <i style="width:${periodView.total?Math.min(100,periodView.scores[i]/periodView.total*100):0}%"></i></button>
   ${adjustments(h,i,s)}</div>`;
 }).join('');
 const conditions=periodView.id==='whistle'?'不受背包上限与露营券影响':(s.camp?'好露营券 · ':'')+'每 '+duration(s.checkHours)+'收取 · 睡眠 '+duration(s.sleepHours);
 tm('environment').innerHTML=`<button data-tm="settings">${m?.name||'自选喜好'} · 场地 +${s.bonus}%　${conditions}</button>${t.demo?'<span>编辑后自动保存</span>':t.members.length>group.idx.length?btn('roster','候补 '+(t.members.length-group.idx.length)):saveFailed?'<span>未保存</span>':'<span>自动保存</span>'}`;
 saveWarning.hidden=!saveFailed&&!recovered;
 saveWarning.innerHTML=(recovered?'<p>有队伍存档无法完整读取，已保留原文件。'+btn('tsRecovery','导出原存档')+'</p>':'')+
   (saveFailed?'<p>'+(otherWindow?'另一窗口已更新队伍。为避免覆盖，本次编辑仅在此页保留，请导出后再刷新。':'当前更改未保存到本机。')+btn('tsExport','导出当前队伍备份')+'</p>':'');
 if(api.checkup)tm('environment').insertAdjacentHTML('beforeend',api.checkup());
 tm('warnings').innerHTML=[...new Set(periodView.data.warnings||[])].map(x=>'<p>'+esc(x)+'</p>').join('');
}
function paint(){
 api.vitality?.();
 for(const b of tm('tabs').children)b.setAttribute('aria-pressed',String(tab===b.dataset.pane));
 const render=api.views[tab];
 if(render)render();
}
function mealSettings(t){return window.AtlasProductionEvent?.meals(t.cook)||t.cook}
function show(){
 report=sim();plan=M.plan(report,team().env,mealSettings(team()));
 refreshPeriod();
}
function go(v){tab=v;paint()}
Object.assign(actions,{
 period:i=>{
   const next=({1:'day',7:'week'})[i]||i;
   if(!Object.hasOwn(periodNames,next))return;
   periodId=next;
   refreshPeriod();
   tm('summary').querySelector('[data-tm="period"][data-i="'+next+'"]')?.focus({preventScroll:true});
 },
 basis:()=>{
   if(periodId==='sunday')edit(t=>t.sundayCooked=!t.sundayCooked);
   else if(periodId!=='whistle')edit(t=>t.cooked=!t.cooked);
 },session:i=>{slot=+i;refreshPeriod()},
 new:()=>create({name:'队伍 '+(teams.length+1),env:team().env},'已新建空队伍'),
 sync:()=>{
   const box=getAtlasHelpers(),list=team().members.map(h=>box.find(a=>a.uid===h.uid));
   if(!list.some(Boolean))return toast('没有已关联的盒中个体。可在成员编辑中存入盒子。');
 edit(t=>{list.forEach((h,i)=>{if(h)t.members[i]=newMember(h.id,{...h.config,fullBag:false},h.uid,h.name,t.members[i].inventory,t.members[i].startEnergy)})},'已同步 '+list.filter(Boolean).length+' 只盒中伙伴');
 }
});
tm('select').onchange=e=>select(+e.target.value);
tm('modal').addEventListener('click',e=>{if(e.target===tm('modal')&&((r)=>e.clientX<r.left||e.clientX>r.right||e.clientY<r.top||e.clientY>r.bottom)(tm('modal').getBoundingClientRect()))close()});
root.addEventListener('click',e=>{
 const b=e.target.closest('button');if(!b)return;
 if(b.dataset.pane){go(b.dataset.pane);return}
 if(b.dataset.tm&&Object.hasOwn(actions,b.dataset.tm))actions[b.dataset.tm](b.dataset.i,b);
});
tm('cards').ondragstart=e=>{const n=e.target.closest('.tm-card');if(n){drag=+n.dataset.i;e.dataTransfer.setData('text/plain',String(drag))}};
tm('cards').ondragover=e=>e.preventDefault();
tm('cards').ondrop=e=>{e.preventDefault();const n=e.target.closest('.tm-partner');if(n&&drag!=null)edit(()=>{const a=line().idx,b=a.indexOf(+n.dataset.i);a.splice(a.indexOf(drag),1);a.splice(b,0,drag)});drag=null};
tm('cards').ondragend=()=>drag=null;
const api=window.TeamUI={tm,root,E,M,dex,art,esc,f,clamp,btn,opt,options,img,tint,clone,env,newMember,memberNameLimit,squad,sample,team,line,clock,sessions,sim,toast,edit,select,create,discard,add,modal,close,actions,rank,total,stats,stack,foodList,tabs,paint,show,go,views:{},get recovery(){return rescue},get teams(){return teams},get index(){return index},get slot(){return slot},get data(){return report},get plan(){return plan},get period(){return period},project,get periodView(){return periodView},get tab(){return tab},
 removeTeam:()=>edit(()=>{teams.splice(index,1);if(!teams.length)teams.push(squad());index=slot=0},'已移除队伍'),
 importTeams:items=>{const list=items.map(squad);edit(()=>{index=teams.length;teams.push(...list);slot=0},'已导入 '+list.length+' 支队伍')},
 setSlot:v=>slot=v,fields,inventoryModes,inventoryOptions,nameLock,nameHtml,nameOpt};
// Team extensions install their actions later in this same bundle.
const startTeam=()=>{
  document.addEventListener('atlas:production-season',()=>{if(report)show()});
  // Loading the dex or opening search should not simulate 512 full days.
  const watch=new MutationObserver(reveal);
  function reveal(){
    if(root.closest('[hidden]'))return;
    watch.disconnect();
    if(!report)show();
  }
  for(const panel of [root,root.closest('[data-atlas-view]')]){
    watch.observe(panel,{attributes:true,attributeFilter:['hidden']});
  }
  reveal();
  api.handleLink?.();
};
if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',startTeam,{once:true});
else queueMicrotask(startTeam);
})();

;
/* team-edit.js */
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

;
/* team-report.js */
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

;
/* team-kitchen.js */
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

;
/* team-compare.js */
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

;
/* team-share.js */
(() => {
'use strict';
const A=window.TeamUI;
const {team,tm,btn,opt,esc,f,img,dex,E,modal,close}=A;
const el=k=>document.getElementById('ts-'+k);
const own=v=>v!==null&&typeof v==='object'&&!Array.isArray(v);
const ok=test=>{if(!test)throw Error('格式或数据有误')};
const words=(v,n)=>{ok(typeof v==='string'&&v.length<=n);return v.replace(/[\u0000-\u001f\u007f\u202a-\u202e\u2066-\u2069]/g,' ').trim()};
const localMember=m=>({id:m.id,name:m.name,inventory:m.inventory,startEnergy:m.startEnergy,config:m.config});
const localTeam=t=>({name:t.name,members:t.members.map(localMember),env:t.env,cook:t.cook,sessions:t.sessions,cooked:t.cooked,sundayCooked:t.sundayCooked});
const same=(a,b)=>JSON.stringify(a)===JSON.stringify(b);
const diff=(a,b)=>Object.fromEntries(Object.entries(a).filter(([k,v])=>!same(v,b[k])));
// Keep URLs short without any remote shortener. The backup format retains every field.
function pack(m) {
 const p=dex.get(m.id);
 return {...localMember(m),name:m.name===p.name?undefined:m.name,config:diff(m.config,E.defaultConfig(p))};
}
function encode(t,m) {
 const data=m?{v:1,member:pack(m)}:{v:1,team:{...localTeam(t),members:t.members.map(pack),env:diff(t.env,A.env()),cook:diff(t.cook,A.M.normalize())}};
 const bytes=new TextEncoder().encode(JSON.stringify(data));
 let s='';for(const b of bytes)s+=String.fromCharCode(b);
 return 'AS1.'+btoa(s).replace(/\+/g,'-').replace(/\//g,'_').replace(/=+$/,'');
}
function urlOf(code) {
 const u=new URL(location.href);
 u.search='';u.searchParams.set('squad',code);u.hash='team';return u.href;
}
function json(s){
 return JSON.parse(s,(k,v)=>{
   ok(!['__proto__','prototype','constructor'].includes(k));
   ok(typeof v!=='number'||Number.isFinite(v));
   return v;
 });
}
function read(s) {
 s=s.trim();ok(s.length>0&&s.length<=8*1024*1024);
 if(s.startsWith('{'))return json(s);
 if(/^(https?:|file:|\?)/i.test(s))s=new URL(s,location.href).searchParams.get('squad')||'';
 s=s.replace(/\s/g,'');
 ok(/^AS1\.[\w-]+$/.test(s)&&s.length<=65536);
 const raw=atob(s.slice(4).replace(/-/g,'+').replace(/_/g,'/'));
 return json(new TextDecoder('utf-8',{fatal:true}).decode(Uint8Array.from(raw,c=>c.charCodeAt(0))));
}
// Reject invalid shapes before normalization; accept only explicitly known player settings.
function optionsFor(value,defaults){
 ok(own(value));
 for(const [k,x] of Object.entries(value)){
   ok(Object.hasOwn(defaults,k));
   const baseline=defaults[k];
   if(Array.isArray(baseline)){
     const n=['favTypes','exFood','exBerry'].includes(k)?3:baseline.length;
     ok(Array.isArray(x)&&x.length<=n&&x.every(v=>typeof v===(typeof baseline[0]==='number'?'number':'string')));
   }else if(own(baseline)){
     ok(own(x)&&Object.entries(x).every(([id,v])=>/^\d{1,10}$/.test(id)&&typeof v==='number'&&Number.isInteger(v)));
   }else ok(typeof x===typeof baseline);
 }
}
function member(m) {
 ok(own(m)&&typeof m.id==='string'&&dex.has(m.id));
 const p=dex.get(m.id),cfg=E.defaultConfig(p);
 optionsFor(m.config,cfg);
 ok(m.inventory===undefined||['normal','full','infinite'].includes(m.inventory));
 ok(m.startEnergy===undefined||(Number.isFinite(m.startEnergy)&&m.startEnergy>=0&&m.startEnergy<=150));
 const a=A.newMember(p.id,{...cfg,...m.config},undefined,m.name==null?p.name:words(m.name,A.memberNameLimit),m.inventory,m.startEnergy);
 ok(E.evaluate(p,a.config));
 for(const k of Object.keys(m.config))ok(same(m.config[k],a.config[k]));
 return a;
}
function unpack(t){
 ok(own(t)&&Array.isArray(t.members)&&t.members.length<=10);
 const members=t.members.map(member);
 const defaults=A.env(),cooking=A.M.normalize();
 optionsFor(t.env,defaults);optionsFor(t.cook,cooking);
 const sessions=t.sessions;
 ok(Array.isArray(sessions)&&sessions.length>0&&sessions.length<=6);
 sessions.forEach((x,i)=>{
   ok(own(x)&&typeof x.at==='number'&&x.at<=23.75&&(i?x.at>sessions[i-1].at:x.at===0));
   ok(Array.isArray(x.idx)&&x.idx.length<=5&&new Set(x.idx).size===x.idx.length&&x.idx.every(j=>Number.isInteger(j)&&j>=0&&j<members.length));
 });
 ok(typeof t.cooked==='boolean'&&(t.sundayCooked===undefined||typeof t.sundayCooked==='boolean'));
 // Older AS1 exports kept the rating energy separately, even for dynamic teams.
 const env={...defaults,...t.env};
 ok(env.energy>=0&&env.energy<=150);
 if(!env.dynamicEnergy&&t.env.startEnergy===undefined)env.startEnergy=env.energy;
 const normalized=A.squad({members,name:words(t.name,28),sessions,env,cook:{...cooking,...t.cook},cooked:t.cooked,sundayCooked:t.sundayCooked});
 for(const key of ['env','cook'])for(const k of Object.keys(t[key])){
   if(key!=='env'||k!=='energy')ok(same(t[key][k],normalized[key][k]));
 }
 return normalized;
}
function parse(text){
 const o=read(text);
 ok(own(o)&&o.v===1&&['member','team','teams'].filter(k=>Object.hasOwn(o,k)).length===1);
 if(o.member)return {m:member(o.member)};
 const teams=o.team?[o.team]:o.teams;
 ok(Array.isArray(teams)&&teams.length>0);
 return {teams:teams.map(unpack)};
}
const card=m=>'<div class="ts-member">'+img(m.id,44)+'<div>'+A.nameHtml(m,'b')+'<small>Lv.'+m.config.level+' · '+esc(dex.get(m.id).name)+' · '+esc(E.natures.find(x=>x.id===m.config.nature)?.name)+(m.startEnergy==null?'':' · 起始活力 '+m.startEnergy+'%')+'</small></div></div>';
const row=t=>'<div class="ts-team"><div>'+A.nameHtml(t,'b')+'<small>'+esc(E.maps[t.env.map]?.name||'自选喜好')+' · '+t.members.length+' 只 · '+t.sessions.length+' 个时段</small></div><div>'+t.members.map(m=>img(m.id,36)).join('')+'</div></div>';
const action=(id,label,primary)=>btn('ts'+id,label,'',primary?'tm-primary':'');
const alert='<p id="ts-alert" class="ts-alert" role="status"></p>';
function dialog(title,html){modal(title,'<div class="ts-wrap">'+html+alert+'</div>')}
function notify(msg,n=el('alert')){if(n)n.textContent=msg}
const importForm='<div class="ts-block"><label for="ts-code">导入队伍或伙伴</label><textarea id="ts-code" rows="3" placeholder="粘贴分享码、链接或备份内容" spellcheck="false"></textarea>'+
 '<div class="tm-opts">'+action('Preview','预览导入',true)+action('File','打开 JSON 文件')+'<input id="ts-file" type="file" hidden accept=".json,application/json"></div></div>';
function manage(message=''){
 dialog('队伍管理','<form id="ts-rename"><label for="ts-name">当前队名</label><div class="ts-line"><input id="ts-name" required maxlength="28" autocomplete="off" value="'+esc(team().name)+'"><button type="submit">保存名称</button></div></form>'+
  '<div class="tm-opts">'+action('Duplicate','复制队伍')+action('Demo','添加示例')+action('Ask','删除当前队伍')+'</div>'+
  importForm+'<div class="ts-block">'+(A.recovery?action('Recovery','导出原存档'):'')+action('Export','备份全部 '+A.teams.length+' 支队伍 · JSON')+'<small>导入会新增队伍，保留已有阵容。备份不含盒子关联。</small></div>');
 el('rename').onsubmit=e=>{
   e.preventDefault();const name=el('name').value.trim();
   if(!name){notify('请输入队名');el('name').focus();return}
   close();A.edit(t=>t.name=name,'已更改队名');
 };
 el('file').onchange=async e=>{
   const file=e.target.files[0];if(!file)return;
   e.target.value='';
   const target=el('alert');
   if(file.size>8*1024*1024){notify('文件超过 8 MB，请分批导入。');return}
   try{const content=await file.text();if(target===el('alert')&&tm('modal').open)preview(content)}
   catch{notify('无法读取文件，请确认是本站导出的 JSON。',target)}
 };
 if(message)notify(message);
}
function preview(s){
 let data;
 try{data=parse(s)}catch{
   if(!el('code')||!tm('modal').open)manage();
   notify('无法识别，请检查分享码、链接或 JSON 文件是否完整。');return;
 }
 if(data.m){
   const m=data.m,t=team(),free=t.members.length<10,now=free&&A.line().idx.length<5;
   const active=m.config.subskills.map(id=>id&&E.subskills.find(x=>x.id===id)?.name).filter(Boolean);
   dialog('导入伙伴',card(m)+'<p>'+esc(active.join(' · ')||'未选择副技能')+'</p><div class="ts-block"><label for="ts-target">加入「'+A.nameHtml(t)+'」</label>'+
   '<select id="ts-target" aria-describedby="ts-replaced">'+(now?opt('on','加入当前时段','on'):'')+(free?opt('bench','加入候补',now?'on':'bench'):'')+opt('new','新建队伍并加入',free?'':'new')+
   t.members.map((h,i)=>A.nameOpt(i,h,'','替换 '+(i+1)+' · ')).join('')+'</select><div id="ts-replaced" role="status" hidden></div></div><div class="tm-opts tm-foot">'+action('Return','返回')+'<button id="ts-add" class="tm-primary">确认加入</button></div>');
   const target=el('target'),outgoing=el('replaced');
   const showReplacement=()=>{
     const i=target.value,old=/^\d+$/.test(i)&&t.members[+i];
     outgoing.hidden=!old;
     outgoing.innerHTML=old?'<strong>替换 '+(+i+1)+'</strong>'+card(old):'';
   };
   target.onchange=showReplacement;showReplacement();
   el('add').onclick=()=>{
     const value=el('target').value;
     if(value==='new'){close();A.create({name:m.name+' 的队伍',env:t.env,members:[m]},'已加入新队伍');return}
     if(A.add(m,/^\d+$/.test(value)?+value:-1,value==='bench'))close();
     else notify('阵容已满，请选择候补或替换。');
   };
 }else{
   const list=data.teams;
   dialog('导入预览','<p>将新增 '+list.length+' 支队伍，已有队伍不会被覆盖。</p><div class="ts-preview">'+list.slice(0,12).map(row).join('')+(list.length>12?'<small>另有 '+(list.length-12)+' 支队伍</small>':'')+'</div>'+
    '<div class="tm-opts tm-foot">'+action('Return','返回')+'<button id="ts-apply" class="tm-primary">确认导入</button></div>');
   el('apply').onclick=()=>{close();A.importTeams(list)};
 }
}
function download(blob,name){
 const a=document.createElement('a');a.href=URL.createObjectURL(blob);
 a.download=(window.AtlasLocale?.filename?.(name)||name).replace(/[<>:"/\\|?*\u0000-\u001f]/g,'_');
 document.body.append(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(a.href),60000);
}
function share(m){
 const t=team(),code=encode(t,m);
 dialog(m?'分享伙伴':'分享队伍',(m?card(m):row(t))+
  '<label for="ts-out">'+(m?'伙伴':'队伍')+'分享码</label><textarea id="ts-out" rows="3" readonly spellcheck="false"></textarea>'+
  '<div class="tm-opts">'+action('Copy','复制分享码',true)+action('Link','复制链接')+(m?'':action('Picture','预览高清分享图'))+action('Return','导入其他分享')+'</div>'+
  '<small>分享内容包含昵称与配置，不含盒子关联。导入后可独立编辑。</small>');
 el('out').value=code;el('out').onclick=e=>e.target.select();
 el('out').dataset.code=code;
}
async function copy(link){
 const out=el('out'),target=el('alert');
 out.value=link?urlOf(out.dataset.code):out.dataset.code;
 let done=false;
 try{await navigator.clipboard.writeText(out.value);done=true}
 catch{if(!out.isConnected)return;out.focus();out.select();try{done=document.execCommand('copy')}catch{}}
 notify(done?(link?'已复制链接':'已复制分享码'):'请长按或使用 Ctrl / ⌘ + C 复制选中内容。',target);
}
function picture(){
  AtlasGradeArt.team(team(),A.periodView);
}
Object.assign(A.actions,{
 manage:()=>manage(),share:()=>share(),
 tsDuplicate:()=>{const t=team();close();A.create({...A.clone(t),demo:false,name:t.name.slice(0,25)+' 副本'},'已复制队伍')},
 tsDemo:()=>{close();A.create(A.sample(),'已加入示例队伍')},
 tsAsk:()=>dialog('删除队伍',row(team())+'<p>将删除这支队伍及其排程，盒子中的伙伴会保留。</p><div class="tm-opts tm-foot">'+action('Return','取消')+action('Remove','确认删除')+'</div>'),
 tsRemove:()=>{close();A.removeTeam()},
 tsRecovery:()=>{if(A.recovery)download(new Blob([A.recovery],{type:'application/json'}),'队伍原存档.json')},
 tsExport:()=>download(new Blob([JSON.stringify({v:1,teams:A.teams.map(localTeam)},null,2)],{type:'application/json'}),'队伍备份-'+new Date().toISOString().slice(0,10)+'.json'),
 tsFile:()=>el('file').click(),tsPreview:()=>preview(el('code').value),tsReturn:()=>manage(),
 tsCopy:()=>copy(false),tsLink:()=>copy(true),
 tsPicture:async(_,b)=>{b.disabled=true;try{await picture()}catch{notify('分析图生成失败，请重新尝试。')}finally{b.disabled=false}}
});
A.shareMember=(i,m=team().members[i])=>{if(m)share(m)};
A.handleLink=()=>{
 const url=new URL(location.href);
 if(!url.searchParams.has('squad'))return;
 const s=url.searchParams.get('squad');
 url.searchParams.delete('squad');
 try{history.replaceState(history.state,'',url.href)}catch{}
 preview(s);
};
})();

;
/* team-night.js */
(() => {
'use strict';
const A=TeamUI,{f,esc,opt,dex}=A;
const get=id=>document.getElementById(id);
const at=k=>get('tn-'+k),finder=k=>get('finder-'+k);

const source=o=>window.AtlasLocale?.source?.(o)??o.textContent;
const maps=A.E.maps;
const integer=s=>{
 const v=String(s).normalize('NFKC').trim();
 if(!/^(?:\d+|\d{1,3}(?:,\d{3})+)$/.test(v))return NaN;
 const n=Number(v.replaceAll(',',''));return Number.isSafeInteger(n)?n:NaN;
};
const tidy=s=>String(s??'').normalize('NFKC').toLowerCase().replace(/[\s#·.()・-]/g,'');
const species=ENCOUNTER_CATALOG.map(p=>{
 const h=dex.get(String(p.id));
 const num=p.dexNumber||p.dex||h?.number||p.id;
 return {p,num,keys:[p.name,h?.name,h?.traditional,h?.english,...(h?.aliases||[])].map(tidy)};
});
function matchSpecies(x,query){
 const number=query.replace(/^no(?=\d)/,'');
 if(/^\d+$/.test(number))return Number(number)===Number(x.num)||Number(number)===Number(x.p.id);
 // The language may change after this module was loaded.
 return x.keys.some(k=>k.includes(query))||tidy(window.AtlasLocale?.t(x.p.name)).includes(query);
}
// Match the night finder: each row uses the power corresponding to a score of 100.
// Outside its own range a series has no estimate, even if others continue.
function nearest(rows,power){
 if(!rows?.length||power<rows[0][0]*100||power>rows.at(-1)[0]*100)return null;
 let i=0,j=rows.length-1;
 while(i<j){const k=(i+j)>>1;if(rows[k][0]*100>=power)j=k;else i=k+1}
 return i&&power-rows[i-1][0]*100<=rows[i][0]*100-power?rows[i-1]:rows[i];
}
function field(id,label,value,attrs=''){
 return '<label>'+label+'<input id="tn-'+id+'" inputmode="numeric" autocomplete="off" value="'+esc(value)+'" '+attrs+'></label>';
}
const metric=(label,val)=>'<div><span>'+label+'</span><b>'+val+'</b></div>';
function open(){
 const sets={balanced:{shards:DATA,research:RESEARCH,combined:COMBINED},dozing:DOZING,snoozing:SNOOZING,slumbering:SLUMBERING};
 const base=Math.round(A.total()),home=A.team().env.map;
 const selected=maps[home]?home:+finder('island').value===8?10001:+finder('island').value;
 const type=finder('type').value,score=integer(finder('score').value);
 const options=Object.entries(maps).map(([k,v])=>opt(k,v.name,selected)).join('');
 const types=[...finder('type').options].map(o=>opt(o.value,source(o),type==='balanced'?'dozing':type)).join('');
 A.modal('今晚能遇见谁','<div class="tn-wrap"><div class="tn-form">'+
 '<label>研究岛屿<select id="tn-map">'+options+'</select></label><label>睡眠类型<select id="tn-type">'+types+'</select></label>'+
 field('energy','卡比兽能量',f(base),'placeholder="当前或目标能量"')+field('score','睡眠分数',score>0&&score<=100?score:100,'placeholder="1–100"')+
 '</div><div class="tn-baseline"><button id="tn-reset" type="button">用队伍'+A.periodView.label+'预估 '+f(base)+'</button><small id="tn-rank"></small></div>'+
 '<div id="tn-info" aria-live="polite"></div><div id="tn-links"><small id="tn-basis"></small><div><a href="#styles" id="tn-styles">本岛睡姿</a><a href="#finder" id="tn-finder">详细收益</a></div></div>'+
 '<div id="tn-filters"><input id="tn-search" type="search" placeholder="搜索名字或编号" aria-label="筛选相遇宝可梦" autocomplete="off"><select id="tn-source" aria-label="相遇数据来源"><option value="">全部来源</option><option value="rx">RaenonX 原表</option><option value="sim">本站模拟</option></select></div>'+
 '<small id="tn-results" role="status"></small><div id="tn-list"></div><button id="tn-more" type="button" hidden>展开全部</button></div>');
 let state=null,list=[],limit=8;
 function draw(){
   const query=tidy(at('search').value),source=at('source').value;
   const filtered=list.filter(x=>(!source||x.src===source)&&(query?matchSpecies(x,query):x.row?.[1]>0));
   const note=at('results');
   note.textContent=!state?'':state.type==='balanced'?'选择具体的睡眠类型，即可查看相遇概率。':
    !filtered.length?(query?'本岛和当前睡眠类型下没有匹配记录。':'暂无非零相遇记录，可更换睡眠类型或能量。'):
    filtered.length+' 种 · 概率按最近采样点显示，点选可查看曲线';
   const items=filtered.slice(0,limit);
   at('list').innerHTML=items.map(({p,num,row,src},i)=>{
     const art=A.art.pokemon[p.id]||p.portrait||A.art.pokemon[num];
     const icon=art?'<img loading="lazy" decoding="async" alt="" width="38" height="38" src="'+esc(art)+'">':'<i></i>';
     const tag='<small class="tn-'+src+'">'+(src==='rx'?'RaenonX 原表':'本站模拟')+'</small>';
     const body=icon+'<div><b>'+esc(p.name)+'</b>'+tag+'</div>';
     return row?'<a href="#enc-analysis" title="采样睡意之力 '+f(row[0]*100)+'" data-tn="'+i+'">'+body+'<strong>'+row[1].toFixed(2)+'%</strong></a>':
     '<div>'+body+'<small>超出范围</small></div>';
   }).join('');
   at('list').onclick=e=>{
     const link=e.target.closest('[data-tn]');if(!link||e.ctrlKey||e.metaKey||e.shiftKey||e.altKey)return;
     const {p}=items[link.dataset.tn];
     for(const [id,value] of [['species',p.id],['island',state.island],['unit','power'],['value',f(state.power)]]){
       const node=get('enc-'+id);node.value=value;node.dispatchEvent(new Event(id==='value'?'input':'change',{bubbles:true}));
     }
     A.close();
   };
   at('more').hidden=filtered.length<=limit;
   at('more').textContent='查看全部 '+filtered.length+' 种';
 }
 function render(){
   const energy=integer(at('energy').value),score=integer(at('score').value),map=+at('map').value;
   const island=maps[map].name,power=energy*score,type=at('type').value,sleep=source(at('type').selectedOptions[0]);
   const column=[...finder('island').options].find(o=>source(o)===island)?.value;
   const scoreOk=score>=1&&score<=100,valid=Number.isSafeInteger(power)&&scoreOk;
   at('score').setAttribute('aria-invalid',String(!scoreOk));at('energy').setAttribute('aria-invalid',String(!Number.isFinite(energy)||scoreOk&&!valid));
   state=valid?{energy,score,island,power,map,type,column}:null;
   at('links').hidden=!valid;at('filters').hidden=!valid||type==='balanced';
   at('rank').textContent=valid?A.rank(energy,map).name:'';
   limit=8;list=[];
   if(!valid){at('info').textContent=!scoreOk?'睡眠分数应为 1 至 100 的整数。':'请输入有效的非负整数能量。';draw();return}
   const bonus={event:+finder('event').value,incense:finder('incense').value};
   let shards='—',research='—',basis='该岛暂无收益采样';
   if(column)try{
     const r=WEEK_ENGINE.night(sets,type,+column,power,bonus);
     shards=r.shards.toLocaleString('zh-CN');research=r.research.toLocaleString('zh-CN');
     basis=[r.interpolated?'收益为插值估算':'收益取自采样点',bonus.incense==='none'?'':source(finder('incense').selectedOptions[0]),bonus.event===1?'':'碎片 ×'+bonus.event].filter(Boolean).join(' · ');
   }catch(e){basis=e.message}
   at('info').innerHTML=metric('睡意之力',f(power))+metric('梦之碎片',shards)+metric('研究 EXP',research);
   at('basis').textContent=basis;at('finder').hidden=!column;
   for(const x of species){
     if(x.p.sleep!==sleep)continue;
     const c=x.p.series.find(s=>s.island===island);
     if(c)list.push({...x,src:c.simulated?'sim':'rx',row:nearest(c.rows,power)});
   }
   list.sort((a,b)=>(b.row?.[1]??-1)-(a.row?.[1]??-1)||a.num-b.num);
   draw();
 }
 at('filters').oninput=()=>{limit=8;draw()};
 at('more').onclick=()=>{limit=Infinity;draw()};
 at('reset').onclick=()=>{at('energy').value=f(base);at('map').value=selected;render()};
 at('energy').onblur=()=>{const n=integer(at('energy').value);if(Number.isFinite(n))at('energy').value=f(n)};
 for(const k of ['map','type','energy','score'])at(k).oninput=render;
 at('styles').onclick=()=>{if(state){setStyleSearch(state.map,state.energy);A.close()}};
 at('finder').onclick=()=>{
   if(!state?.column)return;
   const {energy,score,column,type}=state;
   finder('island').value=column;finder('type').value=type;finder('strength').value=f(energy);finder('score').value=score;
   finder('strength').dispatchEvent(new Event('input',{bubbles:true}));
   A.close();
 };
 render();
}
A.actions.night=()=>AtlasBoot.run('night',open,'正在加载睡眠收益与相遇曲线…');
})();

;
/* team-vitality.js */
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

;
/* local-archive.js */
// Portable companion logs are opt-in and local only. Validate with the
// owner module, then merge only disjoint records. Never add balances together.
((w)=>{
 'use strict';
 const labels={goals:'目标睡姿',pantry:'厨房与备餐',meals:'料理记录',budget:'养成预算',friends:'友情手账',ledger:'资源收支'};
 const keys={goals:'sleep-atlas.styles.goals.v1',pantry:'sleep-atlas.kitchen.v1',meals:'sleep-atlas.meal-journal.v1',
   budget:'sleep-atlas.training-batch.v1',friends:'sleep-atlas.friendship.v1',ledger:'sleep-atlas.resource-ledger.v1'};
 const sources={meals:'catalog',friends:'friendship',ledger:'ledger',budget:'xp'};
 const object=v=>v&&typeof v==='object'&&!Array.isArray(v);
 const valid=v=>Number.isSafeInteger(v)&&v>=0;
 const size=v=>Object.keys(v).length;
 const guard=ok=>{if(!ok)throw new Error('invalid record')};
 function inspect(kind,value,env=w){
   if(kind==='goals'){
     const ids=new Set(env.AtlasStyles.styles.map(([id,pose,grade])=>id+':'+grade+':'+pose));
     guard(Array.isArray(value)&&value.every(row=>ids.has(row)));
     const unique=Array.from(new Set(value));
     return {value:unique,n:unique.length};
   }
   guard(object(value));
   const raw=JSON.stringify(value);
   if(kind==='pantry'){
     const {foods,recipes}=env.KitchenData;
     const {inventory,plan,capacity}=value;
     guard(object(inventory)&&Array.isArray(plan)&&(capacity===null||valid(capacity)&&capacity>0));
     for(const [key,qty] of Object.entries(inventory))guard(Object.hasOwn(foods,key)&&valid(qty));
     const seen=new Set();
     for(const row of plan){
       guard(Array.isArray(row)&&row.length===2);
       const [id,qty]=row,r=recipes.find(x=>x.id===id);
       guard(r&&!seen.has(id)&&valid(qty)&&qty>0&&valid(qty*r.energy));
       seen.add(id);
     }
     return {value:{inventory,plan,capacity},n:Number(!!(size(inventory)||plan.length||capacity))};
   }
   guard(value.version===1);
   if(kind==='meals'){
     const api=env.AtlasMealJournal;
     const recipes=new Map([...env.KitchenData.recipes,...api.mixed].map(r=>[r.id,r]));
     const {entries,levels}=api.decode(raw,recipes);
     return {value:{version:1,entries,levels},n:size(entries)+size(levels)};
   }
   if(kind==='friends'){
     const {entries}=env.AtlasFriendship.read({getItem:()=>raw});
     const ids=new Set(env.AtlasDex.map(p=>String(p.id)));
     guard(Object.entries(entries).every(([id,rows])=>ids.has(id)&&rows.length));
     return {value:{version:1,entries},n:size(entries)};
   }
   if(kind==='ledger'){
     const api=env.AtlasLedger;
     api.calculate(value,api.families(env.AtlasDex));
     const {entries,goals}=value;
     return {value:{version:1,entries,goals},n:Number(!!(entries.length||size(goals)))};
   }
   if(kind==='budget'){
     const api=env.AtlasXPBudget;
     const plan=JSON.parse(api.snapshot(env.SleepXP,api.families(env.AtlasDex,env.AtlasEval),value));
     return {value:plan,n:Number(!!plan.rows.length)};
   }
   throw new Error('invalid category');
 }
 function combine(kind,local,incoming){
   if(!local?.n)return incoming;
   const before=local.value,source=incoming.value;
   if(kind==='goals'){
     const value=[...new Set([...before,...source])];
     return {value,n:value.length-before.length};
   }
   if(kind==='meals'||kind==='friends'){
     const value={...before};
     let n=0;
     for(const field of kind==='meals'?['entries','levels']:['entries']){
       value[field]={...source[field],...before[field]};
       n+=size(value[field])-size(before[field]);
     }
     return {value,n};
   }
   return {value:before,n:0};
 }
 async function load(names){
   await Promise.all([...new Set(names.map(k=>sources[k]).filter(Boolean))].map(k=>w.AtlasBoot.need(k)));
 }
 const api={labels,keys,inspect,combine,load};
 if(w)w.AtlasLocalArchive=api;
 else module.exports=api;
})(typeof window==='undefined'?null:window);

;
/* library.js */
// Only user-created records are portable. Preferences and visit settings stay in this browser.
(() => {
 'use strict';
 const el=id=>document.getElementById('lib-'+id);
 const dialog=el('dialog');
 const keys={helpers:'sleep-atlas.helpers.v1',teams:'atlas-squads-v1',styles:'sleep-atlas.styles.collected.v1',favorites:'sleep-atlas.encounter.favorites'};
 const names={helpers:'盒中伙伴',teams:'队伍',styles:'已收集睡姿',favorites:'相遇收藏'};
 const kinds=Object.keys(keys);
 const logs=window.AtlasLocalArchive,extraKinds=Object.keys(logs.keys);
 Object.assign(names,logs.labels);
 const extra=el('extra'),choice=el('extra-choice');
 const readLog=k=>{
   const raw=localStorage.getItem(logs.keys[k]);
   if(raw===null)return {raw,n:0};
   return {raw,...logs.inspect(k,JSON.parse(raw))};
 };
 const activeLogs=()=>extraKinds.filter(k=>localStorage.getItem(logs.keys[k])!==null);
 const fmt=n=>n.toLocaleString('zh-CN');
 const build=(tag,value)=>{const e=document.createElement(tag);if(value!=null)e.textContent=value;return e};
 const check=(test)=>{if(!test)throw TypeError('格式无效')};
 const isRecord=x=>x&&typeof x==='object'&&!Array.isArray(x);
 const validUid=s=>typeof s==='string'&&/^[a-z0-9-]{6,64}$/i.test(s);
 const isConfig=r=>isRecord(r)&&typeof r.name==='string'&&isRecord(r.config)&&Number.isInteger(r.config.level);
 function normalized(k,v){
   check(Array.isArray(v));
   if(k==='helpers'){
     check(v.every(r=>isConfig(r)&&validUid(r.uid)));
     return window.AtlasReadHelpers(v);
   }
   if(k==='teams'){
     return v.map(t=>{
       check(isRecord(t)&&typeof t.name==='string'&&Array.isArray(t.members)&&t.members.length<=10&&t.members.every(isConfig));
       check(Array.isArray(t.sessions)&&t.sessions.length>=1&&t.sessions.length<=6&&t.sessions.every(s=>Array.isArray(s.idx)&&s.idx.every(i=>Number.isInteger(i)&&t.members[i])));
       return TeamUI.squad(t);
     });
   }
   const valid=k==='styles'?new Set(AtlasStyles.styles.map(([id,pose,grade])=>id+':'+grade+':'+pose)):new Set(ENCOUNTER_CATALOG.map(p=>String(p.id)));
   check(v.every(s=>valid.has(s)));
   return Array.from(new Set(v));
 }
 function read(k){
   const raw=localStorage.getItem(keys[k]);
   const data=raw===null?null:JSON.parse(raw);
   const list=raw===null?[]:k==='teams'?data.teams:data;
   const rows=normalized(k,list);
   return {raw,rows,index:k==='teams'&&rows[data?.index]?data.index:0};
 }
 function note(text,err=false){
   el('note').textContent=text;el('note').classList.toggle('lib-warn',err);
 }
 function download(value,title){
   const url=URL.createObjectURL(new Blob([value],{type:'application/json'}));
   const a=build('a');a.href=url;a.download=(window.AtlasLocale?.filename?.(title)||title)+'-'+new Date().toISOString().slice(0,10)+'.json';
   document.body.append(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(url),30000);
 }
 let plan=null;
 function describe(items,mode){
   const list=el('counts');
   list.replaceChildren();
   for(const k of [...kinds,...extraKinds.filter(k=>Object.hasOwn(items,k))]){
     const line=build('li'), n=items[k];
     line.append(build('span',names[k]),build('strong',n==null?'暂不可读':(mode==='add'?'＋':'')+fmt(n)));
     list.append(line);
   }
 }
 function ready(value){
   extra.disabled=el('pick').disabled=!value;
   if(!value)el('save').disabled=true;
 }
 function reset(){
   ready(true);
   choice.hidden=false;
   plan=null;el('file').value='';el('confirm').disabled=false;
   el('confirm').hidden=true;el('save').hidden=false;el('cancel').hidden=true;
   el('heading').textContent='本机已保存';
   const nums={};
   for(const k of kinds){try{nums[k]=read(k).rows.length}catch{nums[k]=null}}
   if(extra.checked)for(const k of extraKinds){try{nums[k]=readLog(k).n}catch{nums[k]=null}}
   describe(nums);
   el('save').disabled=!Object.values(nums).some(Boolean);
   note(Object.values(nums).includes(null)?'暂不可读的分类不会导出或被更改。请检查存档或浏览器存储权限。':'仅在本机处理。备份含伙伴昵称和队名，请自行保管。',Object.values(nums).includes(null));
 }
 extra.onchange=async()=>{
   if(!extra.checked)return reset();
   const current=++version;
   ready(false);
   try{
     await logs.load(activeLogs());
     if(dialog.open&&current===version)reset();
   }catch{
     if(!dialog.open||current!==version)return;
     extra.checked=false;reset();
     note('本机记录暂时无法读取，请检查网络和存储权限后重试。',true);
   }
 };
 function open(){
   extra.checked=false;reset();
   dialog.showModal();
   dialog.scrollTop=0;
 }
 document.querySelectorAll('[data-open-library]').forEach(b=>b.addEventListener('click',open));
 el('close').onclick=()=>dialog.close();
 el('cancel').onclick=()=>{extra.checked=false;reset()};
 dialog.addEventListener('close',()=>{plan=null;el('file').value=''});
 el('save').onclick=()=>{
   const data={},skipped=[];
   for(const k of kinds){
     try{
       const {rows}=read(k);
       if(rows.length)data[k]=rows;
     }catch{skipped.push(names[k])}
   }
   if(extra.checked)for(const k of extraKinds){
     try{
       const info=readLog(k);
       if(info.n)data[k]=info.value;
     }catch{skipped.push(names[k])}
   }
   if(!Object.keys(data).length)return note('暂无可导出的记录。',true);
   const payload=JSON.stringify({app:'sleep-atlas',version:extra.checked?2:1,created:new Date().toISOString(),data},null,2);
   if(new Blob([payload]).size>12*1024*1024)return note('备份超过 12 MB，请取消附加记录后重试。',true);
   download(payload,'眠岛手记-收藏与队伍');
   note(skipped.length?'已请求下载。未包含 '+skipped.join('、'):'已请求下载，请核对文件后再更换设备。',skipped.length>0);
 };
 function prepare(archive){
   check(archive?.app==='sleep-atlas'&&[1,2].includes(archive.version)&&isRecord(archive.data));
   const entries=Object.keys(archive.data);
   check(entries.length&&entries.every(k=>kinds.includes(k)||(archive.version===2&&extraKinds.includes(k))));
   const changes=[],nums={},mapping=new Map();
   for(const k of kinds){
     nums[k]=0;
     if(!Object.hasOwn(archive.data,k))continue;
     const incoming=normalized(k,archive.data[k]);
     if(!incoming.length)continue;
     const {raw,rows,index}=read(k),size=rows.length;
     if(k==='helpers'){
       const byId=new Map(rows.map(h=>[h.uid,h]));
       const identity=h=>JSON.stringify([h.id,h.name,h.config]);
       for(const record of incoming){
         const before=byId.get(record.uid);
         if(before){
           if(identity(before)===identity(record))continue;
           const uid=window.AtlasAlternateHelperId(record.uid,identity(record));
           mapping.set(record.uid,uid);record.uid=uid;
           if(byId.has(uid)){check(identity(byId.get(uid))===identity(record));continue}
         }
         rows.push(record);byId.set(record.uid,record);
       }
     }else if(k==='teams'){
       const present=new Set(rows.map(t=>JSON.stringify(t)));
       for(const t of incoming){
         for(const m of t.members)if(mapping.has(m.uid))m.uid=mapping.get(m.uid);
         const identity=JSON.stringify(t);
         if(present.has(identity))continue;
         present.add(identity);rows.push(t);
       }
     }else{
       const present=new Set(rows);
       for(const s of incoming)if(!present.has(s))rows.push(s);
     }
     const n=nums[k]=rows.length-size;
     if(n)changes.push({key:keys[k],before:raw,after:JSON.stringify(k==='teams'?{teams:rows,index}:rows)});
   }
   let retained=false;
   for(const k of extraKinds){
     if(!Object.hasOwn(archive.data,k))continue;
     const incoming=logs.inspect(k,archive.data[k]);
     const local=readLog(k),merged=logs.combine(k,local,incoming);
     nums[k]=merged.n;
     if(merged.n<incoming.n)retained=true;
     if(merged.n)changes.push({key:logs.keys[k],before:local.raw,after:JSON.stringify(merged.value)});
   }
   return {changes,nums,retained};
 }
 el('pick').onclick=()=>el('file').click();
 let version=0;
 dialog.addEventListener('close',()=>{version++});
 el('file').onchange=async()=>{
   const file=el('file').files[0];
   if(!file)return;
   const id=++version;
   extra.checked=false;reset();
   const restoreDisabled=el('save').disabled;
   ready(false);
   try{
     check(file.size>0&&file.size<=12*1024*1024);
     const value=await file.text();
     if(id!==version||!dialog.open)return;
     const archive=JSON.parse(value,(k,v)=>{
       check(!['__proto__','constructor','prototype'].includes(k));
       return v;
     });
     if(archive?.app==='sleep-atlas'&&archive.version===2&&isRecord(archive.data)){
       await logs.load(extraKinds.filter(k=>Object.hasOwn(archive.data,k)));
       if(id!==version||!dialog.open)return;
     }
     const preview=prepare(archive);
     if(!preview.changes.length&&preview.retained)return note('没有可新增的记录。相同餐次、等级、物种手账和已有计划或账本均保留本机版本。');
     if(!preview.changes.length)return note('记录已在本机，无需重复导入。');
     plan=preview.changes;
     choice.hidden=true;
     el('heading').textContent='将要新增';
     describe(preview.nums,'add');
     el('save').hidden=true;el('confirm').hidden=false;el('cancel').hidden=false;
     note(preview.retained?'同餐次、已存食谱等级、已有物种手账和已有的厨房、预算或账本均保留本机版本。确认后页面将刷新。':'只新增记录，保留本机数据。确认后将重新载入页面，请先保存正在编辑的内容。');
   }catch{
     if(id===version)note('未导入。请检查本机存档，选择从这里导出的 JSON 备份（不超过 12 MB）。单独的盒子文件请在「我的盒子」中导入。',true);
   }finally{
     if(dialog.open&&id===version){
       ready(true);
       if(!plan)el('save').disabled=restoreDisabled;
     }
   }
 };
 el('confirm').onclick=()=>{
   if(!plan)return;
   if(window.AtlasAccount?.pending){
     note('云端盒子仍有未同步的修改，请先解决同步问题，再导入本机备份。',true);
     return;
   }
   const done=[];
   try{
     for(const c of plan)if(localStorage.getItem(c.key)!==c.before){
       reset();note('预览后本机记录有变化，请重新选择文件核对。',true);return;
     }
     for(const c of plan){localStorage.setItem(c.key,c.after);done.push(c)}
   }catch{
     let reverted=true;
     for(const c of done.reverse()){
       try{
         if(localStorage.getItem(c.key)!==c.after){reverted=false;continue}
         if(c.before==null)localStorage.removeItem(c.key);else localStorage.setItem(c.key,c.before);
       }catch{reverted=false}
     }
     reset();note(reverted?'写入失败，未更改记录。请检查存储权限与剩余空间。':'部分写入失败，请刷新后核对各分类。',true);
     return;
   }
   plan=null;el('confirm').disabled=true;
   note('导入完成，正在重新载入。');location.reload();
 };
})();
