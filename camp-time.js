// The research day is a local civil day. Subtracting four elapsed hours
// fails on both sides of a daylight-saving transition.
((w)=>{
 'use strict';
 const two=n=>String(n).padStart(2,'0');
 function iso(d){return [d.getFullYear(),two(d.getMonth()+1),two(d.getDate())].join('-')}
 function shift(day,delta){
   const [y,m,d]=day.split('-').map(Number);
   return new Date(y,m-1,d+delta,12);
 }
 function dates(at=new Date()){
   const d=new Date(at.getFullYear(),at.getMonth(),at.getDate()-(at.getHours()<4?1:0),12);
   const daily=iso(d),weekly=iso(shift(daily,-((d.getDay()+6)%7)));
   const next=shift(daily,1);
   next.setHours(4,0,0,0);
   const h=at.getHours();
   return {daily,weekly,next,meal:h>=4&&h<12?0:h>=12&&h<18?1:2};
 }
 function routineStore(storage,clock=()=>new Date()){
   const session=new Map();
   const key=period=>'atlas.learn.practice.'+period+'.v1';
   function read(period){
     const stamp=dates(clock())[period];
     if(session.has(period)){
       const v=session.get(period);
       return v.stamp===stamp?v.raw:null;
     }
     try{
       const k=key(period), saved=storage().getItem(k+'.start');
       // Keep undated lists from older builds until the first user edit.
       return !saved||saved===stamp?storage().getItem(k):null;
     }catch{session.set(period,{stamp,raw:null});return null}
   }
   function save(period,ids){
     const stamp=dates(clock())[period],raw=JSON.stringify([...ids]);
     try{
       const k=key(period);
       storage().setItem(k,raw);
       storage().setItem(k+'.start',stamp);
       session.delete(period);
     }catch{session.set(period,{stamp,raw})}
     return !session.has(period);
   }
   return {read,save,temporary:period=>session.has(period),key};
 }
 // Civil event times use the viewer's device. A Beijing shop time is a
 // single global instant. The announced closing minute is inclusive.
 function eventTime(value,beijing,end=false){
   const [y,m,d,h=end?23:0,i=end?59:0]=value.split(/[- :T]/).map(Number);
   const time=beijing?Date.UTC(y,m-1,d,h-8,i):+new Date(y,m-1,d,h,i);
   return time+(end?60000:0);
 }
 function researchWindow(day,length=1){
   return [shift(day,0).setHours(4),shift(day,length).setHours(4)];
 }
 const groups=[
   ['睡眠与相遇','moon','finder split-title explore weekly styles sb-goals map-rewards draw encounter spawn enc-multi friendship'],
   ['伙伴与队伍','box','rating rt-scan rt-roadmap rt-mint rt-odds strength team tm-builder box lb-analysis'],
   ['料理与养成','pot','kitchen meal-stock-trial meal-journal recipe-level experience xp-budget xp-plan-panel xi-load xp-q-mix'],
   ['图鉴与活动','book','learn dex base-stats calendar shop ledger']
 ];
 // Research dates, inclusive. Exchange hours continue beyond both research weeks.
 // https://www.pokemonsleep.net/zh/news/343732313738363533353737333437303737/
 // https://www.pokemonsleep.net/zh/news/343732313839303034353836393432343635/
 function seasonAt(input=new Date()){
   const day=typeof input==='string'?input:dates(input).daily;
   const inRange=(a,b)=>day>=a&&day<=b;
   const week=inRange('2026-12-28','2027-01-03')?1:inRange('2027-01-04','2027-01-10')?2:0;
   const first=week===1,second=week===2,jan1=day==='2027-01-01',weekend=inRange('2027-01-02','2027-01-03');
   return {day,week,skillRate:first?1.25:1,skillLevel:first?1:0,candy:first?1.5:1,
     dish:second?1.25:1,shards:second?1.5:1,power:jan1?3:weekend?1.5:1,sleepExp:jan1?2:weekend?1.5:1,
     newMoon:inRange('2027-01-07','2027-01-09'),exchange:inRange('2026-12-28','2027-01-14')};
 }
 // A shortcut is navigation only. Do not silently enable a preview on another page.
 const shortcuts={
   weekly:'分日收益',spawn:'单晚研究',rating:'个体评级',team:'队伍分析',kitchen:'料理规划',
   encounter:'相遇名单',dex:'宝可梦图鉴','sh-dream':'美梦币预算','sh-cram':'扭糖机',experience:'睡眠经验',
   friendship:'友情手账',draw:'抽取睡姿','map-rewards':'地图奖励'
 };
 const season={at:seasonAt,shortcuts};
 const core={groups,iso,shift,dates,routineStore,eventTime,researchWindow,season};
 if(!w){module.exports=core;return}
 w.AtlasSeason=season;
 const store=routineStore(()=>w.localStorage);
 let today=dates(),timer;
 function tick(){
   const now=new Date(),current=dates(now);
   const newDay=current.daily!==today.daily;
   const changed=newDay||current.meal!==today.meal;
   today=current;
   clearTimeout(timer);
   const next=new Date(current.next);
   if(current.meal!==2)next.setTime(new Date(now.getFullYear(),now.getMonth(),now.getDate(),current.meal?18:12).getTime());
   timer=setTimeout(tick,Math.max(250,next-now+80));
   if(newDay)document.dispatchEvent(new CustomEvent('atlas:camp-day',{detail:seasonAt(current.daily)}));
   if(changed)w.dispatchEvent(new Event('atlas:practice'));
 }
 w.AtlasCamp={...core,...store,save(period,ids){
   const ok=store.save(period,ids);
   w.dispatchEvent(new Event('atlas:practice'));
   return ok;
 }};
 w.addEventListener('pageshow',tick);
 w.addEventListener('focus',tick);
 document.addEventListener('visibilitychange',()=>{if(!document.hidden)tick()});
 tick();
})(typeof window==='undefined'?null:window);
