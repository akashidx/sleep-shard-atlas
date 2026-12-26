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
