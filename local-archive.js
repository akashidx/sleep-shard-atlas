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
