// Keep estimates separate from the catalog of official events and products.
// A matching announcement replaces its forecast while preserving shared links.
(() => {
 'use strict';
 const moon=window.AtlasMoon, shift=moon.shift;
 const official=window.SleepCalendarData.rows;
 const byId=new Map(official.map(r=>[r.id,r]));
 const rows=[],aliases=new Map();
 const short=d=>Number(d.slice(5,7))+' 月 '+Number(d.slice(8,10))+' 日';
 const precedent=(id,label='往期公告')=>({label,url:byId.get(id).links[0].url});
 const almanac={label:'日本国立天文台月相表',url:'https://eco.mtk.nao.ac.jp/koyomi/yoko/2027/rekiyou273.html'};
 const autumnLink={label:'中秋好眠日先例',url:'https://www.pokemonsleep.net/zh/news/343430323231373034373238333436363337/'};
 for(const m of moon.dates){
   if(m.official)continue;
   const full=m.phase==='full',autumn=m.center==='2027-09-16';
   const note='按日本国立天文台的月相日期和历届规则推算。活动以游戏当地时间为准，等待官方公告。';
   const info=full?[
     '按往期规则，满月前后两晚的睡意之力均为 1.5 倍。',
     '满月当晚周一 4 倍，周二 3 倍，周三 2.5 倍，其余为 2 倍。',
     '如遇其他睡意之力加成，取最高倍率。红利睡眠点数每天只发一次。'
   ]:[
     '以往连续三晚都有机会遇见闪光（异色）宝可梦，具体概率未公布。',
     '往期每天第一次点心时间更不容易吃饱，也有机会遇见达克莱伊。',
     '新月日自身没有好眠日的睡意之力倍率。'
   ];
   if(autumn)info.push('9 月 15 日是中秋节。往年中秋好眠日曾提高皮宝宝、皮皮和皮可西的异色相遇机会。');
   const links=[precedent(full?'n471800165536104450':'n469934265631506446','往期活动规则'),almanac];
   if(autumn)links.push(autumnLink);
   rows.push({id:'moon-'+m.center,kind:'event',title:(full?'好眠日':'新月日')+(autumn?' · 中秋':''),
     start:m.days[0]+' 04:00',end:shift(m.center,2)+' 03:59',zone:'当地时间',forecast:'月相推算',
     center:m.center,bonuses:{shiny:!full||autumn,mini:false},note,links,
     details:[{title:short(m.center)+(full?'满月 · 睡意之力 ×'+m.rate:'新月'),items:info}]});
 }
 // Always link to the earlier edition. No new packages, prices, or prizes are inferred.
 function season(key,title,start,days,match,source,info,bonus,extra){
   const iso='2027-'+start,id='plan27-'+key;
   const replace=official.find(r=>r.start.startsWith('2027-')&&match.test(r.title)&&
     (days>1?r.kind==='event':['event','gift','extra'].includes(r.kind)));
   if(replace){aliases.set(id,replace.id);return}
   const links=[precedent(source,source==='gift15'?'往年记录':'往年公告')];
   if(extra)links.push(extra);
   const fixed=days===1;
   rows.push({id,kind:'event',title,start:iso+(fixed?'':' 04:00'),
     end:fixed?iso:shift(iso,days)+' 03:59',zone:'当地时间',forecast:fixed?'纪念日提醒':'节庆预估',
     links,bonuses:{shiny:bonus==='shiny',mini:bonus==='mini',...(key==='anniversary'?{miniStart:'2027-07-19'}:{})},
     note:fixed?'仅标记纪念日。是否有游戏活动或赠礼，尚待官方公布。':'按往年活动估计，档期和加成可能调整。正式内容以官方公告为准。',
     details:[{title:fixed?'往年回顾':'推算依据',items:info}]});
 }
 season('half','3.5 周年纪念','01-23',1,/3\.5\s*周年/,'n358690037522497538',
   ['2024 至 2026 年均在 1 月 23 日发布半周年纪念礼物。']);
 season('valentine','情人节周','02-08',7,/情人节/,'n360542889916235782',
   ['2 月 14 日是周日。过去三届都在情人节所在周举行。','往年主打点心和饮料，部分宝可梦的异色相遇机会提高。'],'shiny');
 season('pokemon','Pokémon Day · 宝可梦日','02-27',1,/Pokémon Day|宝可梦日/i,'n371408590843412485',
   ['2 月 27 日是 Pokémon Day。过去三年都有直播纪念礼物，2026 年另有纪念企划。']);
 season('sleep','世界睡眠日','03-19',1,/世界睡眠日/,'n372836425780953090',
   ['2027 年世界睡眠日为 3 月 19 日。往年游戏内曾有就寝约定奖励集章翻倍。'],null,
   {label:'世界睡眠日官网',url:'https://worldsleepday.org/press'});
 season('april','愚人节','04-01',1,/愚人节/,'gift15',
   ['2024 年愚人节推出过睡眠冠军锦标赛企划和纪念礼物，可留意当天的官方消息。']);
 season('spring','春日嘉年华','04-26',7,/春日嘉年华|花之嘉年华/,'n388087410774245377',
   ['往年曾在 4 月下旬到 5 月上旬举行。此处以 2026 年的相近周次作参考。']);
 season('summer','夏日嘉年华','06-21',7,/夏日嘉年华/,'n423998192799973385',
   ['2024 和 2025 年都在 6 月下旬，2026 年改到 8 月。暂以 6 月下旬的一周作提醒，日期不确定。','过去三届都曾提供异色相遇加成。'],'shiny',
   precedent('n276852104063090689','2025 年公告'));
 season('preview','4 周年抢先庆','07-05',7,/周年.*抢先庆/,'n416369968284696583',
   ['2025、2026 年均在周年嘉年华前一周开放抢先庆企划。']);
 season('anniversary','4 周年纪念嘉年华','07-12',14,/周年.*嘉年华/,'n418862259897368580',
   ['7 月 20 日是上线四周年纪念日。前三届均为横跨 7 月 20 日的两周活动。','前三届都在第二周开放迷你糖果增强。预计从 7 月 19 日开始，具体安排待公布。'],'mini');
 season('birthday','开服 4 周年','07-20',1,/4\s*周年纪念礼物/,'n421452518489325569',
   ['游戏于 2023 年 7 月 20 日上线。前三年的这一天都有周年纪念礼物。']);
 season('halloween','万圣节周','10-25',7,/万圣节/,'n443864434218106884',
   ['10 月 31 日是周日。历届活动都覆盖万圣节，常有糖果奖励及节日造型宝可梦。','研究获得的糖果增加与培养时使用的迷你糖果增强是两种效果。']);
 season('eevee','伊布日','11-21',1,/伊布日|伊布周/,'n458083470321647623',
   ['11 月 21 日是伊布日。2023、2024 年曾举办伊布周，2025、2026 年为纪念赠礼。']);
 season('holiday','圣诞周 · 佳节','12-20',7,/佳节|圣诞/,'n474663079292960771',
   ['12 月 25 日是周六。以往佳节活动通常在圣诞节前后的周一开始。','历届都曾有异色相遇和梦之碎片加成，开放的是普通糖果增强。'],'shiny');
 season('newyear','跨年周 · 新年 2028','12-27',14,/新年\s*2028/,'n472178653577347077',
   ['过去三届新年企划均从跨年周的周一开始，持续两周。这里标出 2027 年末开始的预计档期。']);
 const day=r=>r.start.slice(0,10);
 for(const r of official){
   if(r.kind==='event'&&/好眠日|新月日/.test(r.title)&&day(r).startsWith('2027')){
     const center=shift(day(r),1);
     for(let i=-7;i<=7;i++)aliases.set('moon-'+shift(center,i),r.id);
   }
 }
 const enriched=[...official,...rows].map(r=>{
   const lunar=r.kind==='event'&&/好眠日|新月日/.test(r.title);
   const center=lunar?shift(day(r),1):null;
   const bonuses=window.AtlasEventBonuses(r);
   const extra=[r.forecast,r.forecast?'预测 预计':'',bonuses.shiny?'闪光 异色 色违':'',bonuses.mini?'迷你糖果增强':'',
     /佳节/.test(r.title)?'圣诞':'',center?center.slice(0,4)+' '+(r.title.includes('好眠日')?'满月':'新月'):''].join(' ');
   return {...r,center,flags:bonuses,keywords:extra};
 });
 window.AtlasCalendarPlan={rows:enriched.sort((a,b)=>a.start.localeCompare(b.start)),aliases};
})();
