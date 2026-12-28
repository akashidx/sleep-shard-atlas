// The camp never loads the simulator, a personal box or the event archive.
((w)=>{
 'use strict';
 const camp=w?w.AtlasCamp:require('./camp-time.js');
 const at=camp.eventTime;
 // Day-specific highlights are attached only to the official rows linked
 // below. They never change the player's calculator or team settings.
 function highlights(id,day){
   if(id==='n474663079292960771'&&day>='2026-12-21'&&day<='2026-12-27'){
     return [day==='2026-12-25'||day==='2026-12-27'?'萌绿两岛 · 研究碎片 ×3':'萌绿两岛 · 研究碎片 ×2'];
   }
   const bonus=camp.season.at(day);
   if(id==='n472178653577347077'&&bonus.week){
     if(bonus.week===2)return ['料理能量 ×1.25 · 研究碎片 ×1.5'];
     const tips=['主技能等级 +1、概率 ×1.25 · 首次研究糖果 ×1.5'];
     if(bonus.power===3)tips.unshift('睡意之力 ×3 · 伙伴睡眠经验 ×2');
     else if(bonus.power===1.5)tips.unshift('睡意之力、伙伴睡眠经验 ×1.5');
     return tips;
   }
   if(id==='n472189004586942465'&&bonus.newMoon)return ['首次研究有机会遇见达克莱伊'];
   return [];
 }
 function onDay(rows,day,next){
   return rows.filter(([,kind,,s,e,b])=>at(s,b,false)<next&&at(e,b,true)>day)
     .sort((a,b)=>Number(a[6])-Number(b[6])||Number(b[1]==='event')-Number(a[1]==='event')||at(a[4],a[5],true)-at(b[4],b[5],true));
 }
 function shortcuts(pins,defaults){
   return [...new Set([...pins,...defaults])].slice(0,Math.max(6,pins.length));
 }
 const {groups}=camp;
 if(!w){module.exports={onDay,at,shortcuts,groups,highlights};return}
 const {routines,practice,schedule}=w.AtlasTodayData;
 const pins=w.AtlasPins;
 const root=document.getElementById('today');
 const t=s=>w.AtlasLocale.t(s,'today');
 const lang=()=>w.AtlasLocale.lang;
 const fmt=(d,opts)=>new Intl.DateTimeFormat(lang(),opts).format(d);
 const date=d=>fmt(d,{weekday:'long',month:'long',day:'numeric'});
 const esc=s=>String(s).replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('"','&quot;');
 const icons={
   book:'M12 6C8 3 5 4 2 4v15c4-1 7-1 10 1 3-2 6-2 10-1V4c-3 0-6-1-10 2Zm0 0v14',
   box:'M3 9h18v11H3zM3 9l3-5h12l3 5M9 13h6',
   pot:'M4 10h16v4a6 6 0 0 1-6 6h-4a6 6 0 0 1-6-6ZM2 12h2m16 0h2M3 7h18M10 4h4',
   moon:'M20 15.4A9 9 0 0 1 8.6 4 9 9 0 1 0 20 15.4ZM16 3v6m-3-3h6m2 4v3m-1.5-1.5h3',
   chevron:'m9 5 7 7-7 7',search:'M18 10.5a7.5 7.5 0 1 1-15 0 7.5 7.5 0 0 1 15 0Zm-2 5.5 5 5',
   pen:'M4 16 17 3l4 4L8 20l-5 1Zm10-10 4 4',
   tasks:'M3 6l2 2 4-5m3 3h9M3 15l2 2 4-5m3 3h9',
   calendar:'M7 3v4m10-4v4M3 10h18M5 5h14a2 2 0 0 1 2 2v12a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V7a2 2 0 0 1 2-2Z',
   pin:'m15 3 6 6m-1-1-7 7-1 5-8-8 5-1 7-7M8 16l-5 5',
   check:'m5 12 4 4L19 6',
   grid:'M3 3h7v7H3zM14 3h7v7h-7zM3 14h7v7H3zM14 14h7v7h-7z'
 };
 const icon=k=>'<svg viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"><path d="'+icons[k]+'"/></svg>';
 const $=id=>root.querySelector('#tc-'+id);
 const defaults=['rating','box','tm-builder','spawn','meal-journal','xp-budget'];
 const brief={'tm-builder':'自动组队',spawn:'出现率'};
 const art={rating:25,box:133,'tm-builder':149,spawn:54,'meal-journal':1,'recipe-level':143,'xp-budget':155,'sb-goals':39,dex:151,team:282,kitchen:4,learn:175,calendar:35,experience:7,encounter:150,shop:52};
 let period='daily',offset=0,edit=false,current='',mounted='',temporary=false;
 function quick(){
   const list=pins.list(),picked=shortcuts(list,defaults);
   $('shortcuts').innerHTML=picked.map((id,i)=>{
     const img=w.AtlasArt.pokemon[art[id]]||w.AtlasArt.ui.snorlax;
     return '<a href="#'+id+'" class="tc-tint-'+i%6+'"><img src="'+esc(img)+'" alt="" width="56" height="56"><span>'+esc(t(brief[id]||pins.labels[id]))+'</span></a>';
   }).join('');
   $('edit').setAttribute('aria-expanded',String(edit));
   $('edit').innerHTML=icon(edit?'check':'pen')+t(edit?'收起选择':'自选工具');
   $('picker').hidden=!edit;
   if(edit){
     const active=document.activeElement?.dataset.pin;
     $('picker').innerHTML='<p>'+t(temporary?'置顶更改只能在本页保留。':'置顶工具优先显示，空位会自动补齐。')+'</p>'+
       groups.map(([name,,ids])=>'<div><b>'+t(name)+'</b><div>'+ids.split(' ').map(id=>
         '<button type="button" data-pin="'+id+'" aria-pressed="'+list.includes(id)+'">'+icon(list.includes(id)?'check':'pin')+esc(t(pins.labels[id]))+'</button>').join('')+'</div></div>').join('');
     if(active)$('picker').querySelector('[data-pin="'+active+'"]')?.focus({preventScroll:true});
   }
 }
 function meal(){
   let entry;
   const {daily,meal:i}=camp.dates();
   try{entry=JSON.parse(localStorage.getItem('sleep-atlas.meal-journal.v1'))?.entries?.[daily+'/'+i]}catch{}
   const action=entry?.mode==='planned'?'已计划':entry?.id?'已记餐':'记录这餐';
   $('meal').innerHTML='<b>'+t(['早餐','午餐','晚餐'][i])+'</b><time>'+['04:00 – 12:00','12:00 – 18:00','18:00 – 04:00'][i]+'</time><span>'+t(action)+icon('chevron')+'</span>';
 }
 let agendaTimer;
 function refreshAgenda(){
   if(mounted&&!root.hidden&&!document.hidden)agenda();
 }
 document.addEventListener('visibilitychange',refreshAgenda);
 w.addEventListener('pageshow',refreshAgenda);
 function agenda(){
   const today=camp.dates().daily;
   if(today!==current)offset=0;
   current=today;
   $('date').textContent=date(camp.shift(today,0));
   const days=Array.from({length:7},(_,i)=>{
     const [start,next]=camp.researchWindow(camp.iso(camp.shift(today,i)));
     return {day:new Date(start),rows:onDay(schedule,start,next)};
   });
   const focused=document.activeElement?.dataset.offset;
   $('days').innerHTML=days.map(({day,rows},i)=>'<button type="button" data-offset="'+i+'" aria-label="'+esc(date(day))+'" aria-pressed="'+(offset===i)+'"><span>'+fmt(day,{weekday:'short'})+'</span><b>'+day.getDate()+'</b><i class="'+(rows.length?'tc-dot':'')+'"></i></button>').join('');
   if(focused)$('days').children[+focused]?.focus({preventScroll:true});
   const selected=days[offset],now=Date.now(),active=document.activeElement?.closest('#tc-events a')?.hash;
   $('view').textContent=fmt(selected.day,{weekday:'long',year:'numeric',month:'long',day:'numeric'});
   const {week,exchange,newMoon}=camp.season.at(camp.iso(selected.day));
   const links=week?['weekly','encounter',week===1?'rating':'kitchen',newMoon?'spawn':'team',week===1?'experience':'sh-cram','sh-dream']:['sh-dream'];
   const label=week===1?'新年 2027 · 第 1 周':week===2?'新年 2027 · 第 2 周':'新年 2027 · 兑换期';
   const bar=$('season'),jump=bar.contains(document.activeElement)&&document.activeElement.hash;
   bar.hidden=!exchange;
   bar.innerHTML=exchange?'<strong>'+icon('moon')+esc(t(label))+'</strong><div>'+links.map(id=>
     '<a href="#'+id+'">'+esc(t(camp.season.shortcuts[id]))+'</a>').join('')+'</div>':'';
   if(jump)Array.from(bar.querySelectorAll('a')).find(a=>a.hash===jump)?.focus({preventScroll:true});
   let boundary=Infinity;
   $('events').innerHTML=selected.rows.map(([id,kind,title,s,e,b,forecast,row])=>{
     const begin=at(s,b,false),until=at(e,b,true);
     const stamp=(n,exact)=>fmt(new Date(n),{month:'numeric',day:'numeric',...(exact?{hour:'2-digit',minute:'2-digit',hourCycle:'h23'}:{})});
     const start=stamp(begin,false),end=stamp(until-1,false);
     const name=row?.[['en','ja','ko'].indexOf(lang())]||t(title);
     const label=t(forecast?'推算':kind==='gift'?'赠礼':kind==='debut'?'新登场':kind==='extra'?'特别提醒':'活动');
     let timing=start+(start===end?'':' – '+end),state='';
     if(!forecast&&e.length===16&&(s.length===16||now>=at(s,b,true))){
       const upcoming=now<begin&&selected.day<=begin;
       state=until<=now?'past':upcoming?'soon':until<=camp.shift(current,1).setHours(4)?'ending':'live';
       timing=t(state==='past'?'已结束':upcoming?'开始时间':'截止时间')+' '+stamp(upcoming?begin:until-1,true);
       if(state!=='past')boundary=Math.min(boundary,now<begin?begin:until);
     }
     const tips=forecast||state==='past'?'':highlights(id,camp.iso(selected.day)).map(k=>'<em>'+esc(t(k))+'</em>').join('');
     return '<a href="#calendar/'+id+'" data-phase="'+state+'"><span><b>'+esc(name)+'</b>'+tips+
       '<small>'+esc(label)+' · '+esc(timing)+'</small></span>'+icon('chevron')+'</a>';
   }).join('')||'<p>'+t('这天暂无活动记录')+'</p>';
   if(active)Array.from($('events').children).find(a=>a.hash===active)?.focus({preventScroll:true});
   clearTimeout(agendaTimer);
   const wait=boundary-now;
   if(wait>0&&wait<86400000)agendaTimer=setTimeout(refreshAgenda,wait+50);
 }
 function checks(){
   let ids;
   try{ids=JSON.parse(camp.read(period))}catch{}
   return new Set(Array.isArray(ids)?ids.filter(v=>typeof v==='string'&&Object.hasOwn(routines[period],v)):[]);
 }
 function list(){
   const copy=practice[lang()]||practice['zh-Hans'];
   const txt=k=>esc(t(copy[k]));
   const done=checks();
   const keys=Object.keys(routines[period]);
   $('progress').textContent=done.size+' / '+keys.length;
   for(const b of $('tabs').children)b.setAttribute('aria-pressed',String(b.dataset.period===period));
   const active=document.activeElement?.dataset.task;
   $('tasks').innerHTML=keys.map(key=>'<li><label><input type="checkbox" data-task="'+key+'" '+(done.has(key)?'checked':'')+'><span>'+txt(key)+'</span></label><a aria-label="'+t('查看攻略')+' · '+txt(key)+'" href="#learn?topic='+routines[period][key]+'">'+icon('book')+'</a></li>').join('');
   $('note').textContent=camp.temporary(period)?t(copy.localOff):t(period==='daily'?'每日 04:00 更新':'周一 04:00 更新');
   if(active)$('tasks').querySelector('[data-task="'+active+'"]')?.focus({preventScroll:true});
   return done;
 }
 function mount(){
   if(root.hidden)return;
   if(mounted!==lang()){
     mounted=lang();
     root.innerHTML='<header class="tc-hero"><div class="tc-hero-top"><span id="tc-date"></span><a id="tc-meal" href="#meal-journal"></a></div>'+
       '<h1 id="today-title">'+t('今日营地')+'</h1>'+
       '<div class="tc-start"><a href="#site-search">'+icon('search')+t('搜宝可梦、食谱或工具')+'<kbd>Ctrl K</kbd></a>'+
       '<a href="#learn?topic=start">'+icon('book')+t('新手第一周')+icon('chevron')+'</a></div></header>'+
       '<section class="tc-quick"><div class="tc-heading"><h2>'+t('常用工具')+'</h2><button type="button" aria-controls="tc-picker" id="tc-edit"></button></div>'+
       '<div id="tc-picker" hidden></div><div id="tc-shortcuts"></div></section>'+
       '<div class="tc-columns"><div class="tc-left"><div class="tc-heading"><h2>'+t('工具目录')+'</h2></div>'+
       '<div class="tc-directory">'+groups.map(([name,key,ids],i)=>'<section class="tc-group tc-tint-'+i+'"><h3><i>'+icon(key)+'</i>'+t(name)+'</h3>'+
         '<div>'+ids.split(' ').map(id=>'<a href="#'+id+'">'+esc(t(pins.labels[id]))+icon('chevron')+'</a>').join('')+'</div></section>').join('')+'</div>'+
       '<details id="today-notes"><summary>'+t('关于今日营地')+'</summary><p>'+t('日期和餐次按设备时间计算，每个研究日从凌晨 4 点开始。日程不含礼包，推算日期以游戏公告为准。')+'</p><p>'+t('置顶和清单只保存在本机浏览器。清单与新手百科共用，料理记录单独保存。')+'</p></details></div>'+
       '<aside class="tc-side"><section class="tc-schedule"><div class="tc-heading"><h2>'+icon('calendar')+t('日程速览')+'</h2><a href="#calendar">'+t('完整日历')+icon('chevron')+'</a></div>'+
       '<div id="tc-days" role="group" aria-label="'+t('研究日')+'"></div><div id="tc-view"></div><div id="tc-season"></div><div id="tc-events" aria-live="polite"></div></section>'+
       '<section class="tc-routine"><div class="tc-heading"><h2>'+icon('tasks')+t('本地清单')+'</h2><output id="tc-progress"></output></div>'+
       '<div id="tc-tabs"><button type="button" data-period="daily">'+t('每日')+'</button><button type="button" data-period="weekly">'+t('每周')+'</button></div>'+
       '<ul id="tc-tasks"></ul><p id="tc-note"></p></section></aside></div>';
   }
   quick();meal();agenda();list();
 }
 root.addEventListener('click',e=>{
   if(e.target.closest('#tc-meal')&&!e.ctrlKey&&!e.shiftKey&&!e.altKey&&!e.metaKey){
     // A cold journal starts at this meal. A warm one may still show a different week.
     document.dispatchEvent(new Event('atlas:meal-current'));
   }
   const b=e.target.closest('button');
   if(!b)return;
   if(b.id==='tc-edit'){edit=!edit;quick()}
   if(b.dataset.pin)pins.toggle(b.dataset.pin);
   if(b.dataset.period){period=b.dataset.period;list()}
   if(b.dataset.offset){offset=+b.dataset.offset;agenda()}
 });
 root.addEventListener('change',e=>{
   const key=e.target.dataset.task;
   if(!Object.hasOwn(routines[period],key))return;
   const checked=e.target.checked;
   const done=checks();
   if(checked)done.add(key);else done.delete(key);
   camp.save(period,done);
 });
 document.addEventListener('atlas:translated',mount);
 document.addEventListener('atlas:pins',()=>{temporary=!document.getElementById('pin-note').hidden;if(!root.hidden)quick()});
 document.addEventListener('atlas:meal-journal',()=>{if(!root.hidden)meal()});
 w.addEventListener('atlas:practice',()=>{if(mounted&&!root.hidden){list();if(current!==camp.dates().daily)agenda();meal()}});
 w.addEventListener('storage',e=>{if(!root.hidden){
   if(!e.key||e.key.startsWith('atlas.learn.practice.'))list();
   if(!e.key||e.key==='sleep-atlas.meal-journal.v1')meal();
 }});
 w.AtlasToday={mount};
})(typeof window==='undefined'?null:window);
