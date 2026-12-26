// One meal, using the same rounding and bonus order as the 21-meal planner.
// No dependency on a team, DOM or storage. The trial never consumes the caller's stock.
(function (host) {
  'use strict';
  const bonuses=Object.freeze([0,0,2,4,6,8,9,11,13,16,18,19,21,23,24,26,28,30,31,33,35,37,40,42,45,47,50,52,55,58,61,64,67,70,74,77,81,84,88,92,96,100,104,108,113,117,122,127,132,137,142,148,153,159,165,171,177,183,190,197,203,209,215,221,227,234,239,243,248,252,258]);
  function check(value,min,max,whole=false) {
    if (!Number.isFinite(value)||value<min||value>max||(whole&&!Number.isSafeInteger(value))) {
      throw new RangeError('Meal trial value out of range');
    }
    return value;
  }
  // Release at most one planned portion before taking the positive part.
  // Releasing it afterwards would create stock when the plan is already short.
  function available(inventory,needed={},release) {
    const returned=Object.fromEntries(release?.ingredients||[]);
    return Object.fromEntries(Object.entries(inventory).map(([key,n])=>{
      const reserved=Math.max(0,(needed[key]||0)-(returned[key]||0));
      return [key,Math.max(0,check(n,0,Number.MAX_SAFE_INTEGER,true)-reserved)];
    }));
  }
  function conditions({
    cap=69, sunday=false, camp=false, potMult=1, pot=0,
    bonus=0, mult=1, rate=sunday?30:10, extra=0
  }={}) {
    const base=Math.round(check(cap,1,999,true)*check(potMult,.1,5));
    const capacity=Math.round((base*(sunday?2:1)+check(pot,0,999,true))*(camp?1.5:1));
    const chance=Math.min(100,check(rate,0,100)+check(extra,0,70))/100;
    return {capacity,chance,critical:sunday?3:2,area:1+check(bonus,0,100)/100,mult:check(mult,.1,5)};
  }
  function strength(recipe,level) {
    return Math.round(recipe.energy*(1+bonuses[check(level,1,70,true)]/100));
  }
  function estimate(recipe,options={},stock={},foodBase) {
    const {capacity,chance,critical,area,mult}=conditions(options);
    const level=options.level??1;
    const base=strength(recipe,level);
    const missing={},added={},bag={...stock};
    let shortage=0,filler=0,filled=0;
    for (const [id,n] of recipe.ingredients) {
      const left=check(bag[id]??0,0,Number.MAX_SAFE_INTEGER,true)-n;
      if (left<0) {missing[id]=-left;shortage-=left;}
      bag[id]=Math.max(0,left);
    }
    const potGap=Math.max(0,recipe.size-capacity);
    if (options.fill && capacity>recipe.size) {
      const ids=Object.keys(bag).filter(k=>foodBase[k]>0).sort((a,b)=>foodBase[b]-foodBase[a]);
      for (const k of ids) {
        const n=Math.min(capacity-recipe.size-filled,check(bag[k],0,Number.MAX_SAFE_INTEGER,true));
        if (!n) continue;
        added[k]=n;
        filler+=n*foodBase[k];
        filled+=n;
        if (recipe.size+filled===capacity) break;
      }
    }
    const plain=Math.floor((base+filler)*area*mult+1e-8);
    const potential=plain*(1+chance*(critical-1));
    const ready=!potGap&&!shortage;
    return {level,capacity,chance,base,filled,filler,added,missing,potGap,shortage,ready,
      plain,extraTasty:plain*critical,potential,expected:ready?potential:null};
  }
  const api=Object.freeze({bonuses,available,conditions,strength,estimate});
  if (typeof module==='object'&&module.exports) module.exports=api;
  if (host) host.AtlasMealTrial=api;
})(typeof window!=='undefined' ? window : null);
