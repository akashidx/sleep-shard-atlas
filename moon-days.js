// Central dates in the Japanese almanac. Use calendar days, never convert the
// instant to the viewer's time zone. The in-game day itself starts at local 04:00.
// https://eco.mtk.nao.ac.jp/koyomi/yoko/2027/rekiyou273.html
// https://www.pokemonsleep.net/zh/news/343731383030313635353336313034343530/
(() => {
 'use strict';
 const full='0122 0221 0322 0421 0520 0619 0719 0817 0916 1015 1114 1214';
 const fresh='0108 0207 0308 0407 0506 0605 0704 0802 0901 0930 1029 1128 1228';
 const time=d=>Date.parse(d+'T00:00:00Z');
 const shift=(d,n)=>new Date(time(d)+n*86400000).toISOString().slice(0,10);
 const peakBonus=d=>[2,4,3,2.5,2,2,2][new Date(time(d)).getUTCDay()];
 const dates=[],byDay=new Map();
 function include(center,phase,official,boost){
   const days=[-1,0,1].map(offset=>shift(center,offset));
   const rate=phase==='full'?(boost||peakBonus(center)):1;
   const row={center,phase,official,days,rate};
   dates.push(row);
   for(const d of days)byDay.set(d,row);
 }
 for(const [d,phase,boost] of window.AtlasMoonRecords)include(d,phase,true,boost);
 for(const [phase,list] of [['full',full],['new',fresh]]){
   for(const day of list.split(' ')){
     const d='2027-'+day.slice(0,2)+'-'+day.slice(2);
     if(!dates.some(r=>r.phase===phase&&Math.abs(time(r.center)-time(d))<=7*86400000))include(d,phase,false);
   }
 }
 const bonus=d=>{
   const event=byDay.get(d);
   return event?.phase==='full'?(event.center===d?event.rate:1.5):1;
 };
 window.AtlasMoon={dates:dates.sort((a,b)=>a.center.localeCompare(b.center)),shift,bonus,peakBonus,at:d=>byDay.get(d)};
})();
