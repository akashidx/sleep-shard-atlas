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
 const {schedule}=w.AtlasTodayData;
 const pins=w.AtlasPins;
 const root=document.getElementById('today');
 const t=s=>w.AtlasLocale.t(s,'today');
 const word=w.AtlasRail.text;
 const lang=()=>w.AtlasLocale.lang;
 const fmt=(d,opts)=>new Intl.DateTimeFormat(lang(),opts).format(d);
 const date=d=>fmt(d,{weekday:'long',month:'long',day:'numeric'});
 const esc=s=>String(s).replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('"','&quot;');
 const icons={
   feedback:'M5 4h14a2 2 0 0 1 2 2v9a2 2 0 0 1-2 2h-8l-5.5 4v-4H5a2 2 0 0 1-2-2V6a2 2 0 0 1 2-2Zm2.5 5h9m-9 4H13',
   scan:'M8 3H5a2 2 0 0 0-2 2v3m13-5h3a2 2 0 0 1 2 2v3M3 16v3a2 2 0 0 0 2 2h3m8 0h3a2 2 0 0 0 2-2v-3M3 12h18M8 9h8M8 15h8',
   sun:'M12 2v2m0 16v2M2 12h2m16 0h2M5 5l1.4 1.4m11.2 11.2L19 19M5 19l1.4-1.4M17.6 6.4 19 5M17 12a5 5 0 1 1-10 0 5 5 0 1 1 10 0',
   arrow:'M5 12h14m-6-6 6 6-6 6',
   book:'M12 6C8 3 5 4 2 4v15c4-1 7-1 10 1 3-2 6-2 10-1V4c-3 0-6-1-10 2Zm0 0v14',
   box:'M3 9h18v11H3zM3 9l3-5h12l3 5M9 13h6',
   pot:'M4 10h16v4a6 6 0 0 1-6 6h-4a6 6 0 0 1-6-6ZM2 12h2m16 0h2M3 7h18M10 4h4',
   moon:'M20 15.4A9 9 0 0 1 8.6 4 9 9 0 1 0 20 15.4ZM16 3v6m-3-3h6m2 4v3m-1.5-1.5h3',
   chevron:'m9 5 7 7-7 7',search:'M18 10.5a7.5 7.5 0 1 1-15 0 7.5 7.5 0 0 1 15 0Zm-2 5.5 5 5',
   pen:'M4 16 17 3l4 4L8 20l-5 1Zm10-10 4 4',
   calendar:'M7 3v4m10-4v4M3 10h18M5 5h14a2 2 0 0 1 2 2v12a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V7a2 2 0 0 1 2-2Z',
   pin:'m15 3 6 6m-1-1-7 7-1 5-8-8 5-1 7-7M8 16l-5 5',
   check:'m5 12 4 4L19 6',
   grid:'M3 3h7v7H3zM14 3h7v7h-7zM3 14h7v7H3zM14 14h7v7h-7z'
 };
 const icon=k=>'<svg viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"><path d="'+icons[k]+'"/></svg>';
 const $=id=>root.querySelector('#tc-'+id);
 const defaults=['rating','box','tm-builder','spawn','meal-journal','xp-budget'];
 const brief={'tm-builder':'自动组队',spawn:'出现率'};
 let offset=0,edit=false,current='',mounted='',temporary=false;
 function quick(){
   const list=pins.list(),picked=shortcuts(list,defaults);
   $('shortcuts').innerHTML=picked.map(id=>{
     const img=w.AtlasFolio.src(id);
     return '<a href="#'+id+'" data-art="'+id+'"><i><img src="'+esc(img)+'" alt="" width="112" height="84" decoding="async"></i><span>'+esc(t(brief[id]||pins.labels[id]))+'</span></a>';
   }).join('');
   $('edit').setAttribute('aria-expanded',String(edit));
   $('edit').innerHTML=icon('pen')+word('edit');
   $('edit').setAttribute('aria-label',word('customize'));
   if(!edit)return;
   $('note-pins').textContent=t(temporary?'置顶更改只能在本页保留。':'置顶工具优先显示，空位会自动补齐。');
   $('chosen').textContent=word('pinned')+' '+list.length;
   for(const b of $('picker').querySelectorAll('button[data-pin]')){
     const selected=list.includes(b.dataset.pin);
     b.setAttribute('aria-pressed',String(selected));
     b.lastElementChild.innerHTML=selected?icon('check'):'';
   }
 }
 function filterTools(){
   const normalize=value=>value.toLocaleLowerCase().normalize('NFKC').replace(/\s/g,'');
   const q=normalize($('filter').value);
   let count=0;
   for(const group of $('picker').children){
     let visible=0;
     for(const b of group.querySelectorAll('button[data-pin]')){
       b.hidden=!!q&&!normalize(b.textContent+' '+t(brief[b.dataset.pin]||'')+' '+group.firstElementChild.textContent).includes(q);
       if(!b.hidden)visible++;
     }
     group.hidden=!visible;
     count+=visible;
   }
   $('no-match').hidden=count!==0;
   $('picker').scrollTop=0;
 }
 function openEditor(){
   const d=$('editor');
   if(!d.childElementCount){
     d.innerHTML='<header><h2 id="tc-customize">'+word('customize')+'</h2><button type="button" id="tc-finish">'+word('done')+'</button></header>'+
       '<label>'+icon('search')+'<input id="tc-filter" type="search" autocomplete="off" placeholder="'+word('findTool')+'" aria-label="'+word('findTool')+'"></label>'+
       '<div class="tc-pin-status"><p id="tc-note-pins"></p><strong id="tc-chosen" aria-live="polite"></strong></div>'+
       '<div id="tc-picker">'+groups.map(([name,,ids])=>'<section><h3>'+t(name)+'</h3><div>'+ids.split(' ').map(id=>
         '<button type="button" data-pin="'+id+'"><span>'+esc(t(pins.labels[id]))+'</span><i aria-hidden="true"></i></button>').join('')+'</div></section>').join('')+'</div>'+
       '<p id="tc-no-match" role="status" hidden>'+word('none')+'</p>';
     d.addEventListener('close',()=>{edit=false;$('edit')?.setAttribute('aria-expanded','false')});
     $('filter').addEventListener('input',filterTools);
     $('finish').addEventListener('click',()=>d.close());
     d.addEventListener('click',event=>{
       if(event.target!==d)return;
       const box=d.getBoundingClientRect();
       if(event.clientX<box.left||event.clientX>box.right||event.clientY<box.top||event.clientY>box.bottom)d.close();
     });
   }
   edit=true;
   $('filter').value='';
   quick();filterTools();
   d.showModal();
   if(w.matchMedia('(hover:hover) and (pointer:fine)').matches)$('filter').focus({preventScroll:true});
 }
 let minuteTimer;
 function meal(){
   clearTimeout(minuteTimer);
   if(root.hidden||document.hidden)return;
   let entry;
   const {daily,meal:i}=camp.dates();
   try{entry=JSON.parse(localStorage.getItem('sleep-atlas.meal-journal.v1'))?.entries?.[daily+'/'+i]}catch{}
   const now=new Date(),h=now.getHours(),start=camp.shift(daily,0),end=camp.shift(daily,i===2?1:0);
   start.setHours([4,12,18][i],0,0,0);end.setHours([12,18,4][i],0,0,0);
   const left=Math.max(0,Math.ceil((end-now)/60000)),progress=Math.max(0,Math.min(1,(now-start)/(end-start)));
   const title=word(i===2?(h<4?'welcomeLate':'welcomeNight'):i===0?'welcomeAM':h<14?'welcomeNoon':'welcomePM');
   if($('hello').textContent!==title)$('hello').textContent=title;
   $('sky').innerHTML=icon(i===2?'moon':'sun');
   const action=entry?.mode==='planned'?t('已计划'):entry?.id?t('已记餐'):word('mealLog');
   const hour=Math.floor(left/60),mins=left%60;
   const remaining={
     en: (hour?hour+'h ':'')+mins+'m left',
     ja: '残り'+(hour?hour+'時間':'')+mins+'分',
     ko: (hour?hour+'시간 ':'')+mins+'분 남음',
     'zh-Hant':'剩餘'+(hour?hour+'小時':'')+mins+'分',
     'zh-Hans':'剩余'+(hour?hour+'小时':'')+mins+'分'
   }[lang()];
   const phase=word(['breakfast','lunch','dinner'][i]),clock=['04:00','12:00','18:00','04:00'];
   const angle=progress*Math.PI,x=140-106*Math.cos(angle),y=132-106*Math.sin(angle);
   const dial=$('meal');
   if(dial.dataset.meal!==String(i)||dial.dataset.locale!==lang()){
     dial.dataset.locale=lang();
     dial.dataset.meal=String(i);
     const ticks=Array.from({length:41},(_,n)=>{
       const degrees=4.5*n-90,long=n%5===0;
       return '<path d="M140 14v'+(long?6:2.5)+'" stroke-width="'+(long?1.5:1)+'" transform="rotate('+degrees+' 140 132)"/>';
     }).join('');
     dial.innerHTML='<span class="tc-watch" aria-hidden="true">'+
      '<svg viewBox="0 0 280 158" fill="none"><g stroke="currentColor" stroke-linecap="round">'+ticks+'</g>'+
      '<path class="tc-track" d="M34 132A106 106 0 0 1 246 132" stroke-width="5" stroke-linecap="round"/>'+
      '<path class="tc-track-value" id="tc-active" d="M34 132A106 106 0 0 1 246 132" stroke-width="5" pathLength="100" stroke-linecap="round"/>'+
      '<g id="tc-moment"><circle r="9" fill="var(--canvas)"/><circle r="5.8" fill="currentColor"/></g>'+
      '<text x="34" y="153">'+clock[i]+'</text><text x="246" y="153">'+clock[i+1]+'</text></svg>'+
      '<img width="140" height="140" decoding="async" fetchpriority="high" alt="" src="'+esc(w.AtlasFolio.src('camp'))+'"></span>'+
      '<span class="tc-meal-copy"><b>'+phase+'</b><time id="tc-left"></time><span id="tc-action"></span></span>';
   }
   $('active').setAttribute('stroke-dasharray',(progress*100).toFixed(2)+' 101');
   $('moment').setAttribute('transform','translate('+x.toFixed(2)+' '+y.toFixed(2)+')');
   $('left').textContent=remaining;$('left').dateTime='PT'+left+'M';
   $('action').innerHTML='<span>'+action+'</span>'+icon('chevron');
   dial.setAttribute('aria-label',[phase,clock[i]+' – '+clock[i+1],remaining,action].join(' '));
   minuteTimer=setTimeout(meal,Math.max(1000,60040-now.getSeconds()*1000-now.getMilliseconds()));
 }
 document.addEventListener('visibilitychange',()=>{if(mounted)meal()});
 w.addEventListener('pageshow',()=>{if(mounted)meal()});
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
 function mount(){
   if(root.hidden)return;
   if(mounted!==lang()){
     edit=false;
     mounted=lang();
     root.innerHTML='<header class="tc-hero" aria-labelledby="today-title">'+
       '<div class="tc-intro"><p><i id="tc-sky"></i><time id="tc-date"></time></p>'+
       '<h1 id="today-title"><span class="tc-visually">'+word('day')+' · </span><span id="tc-hello"></span></h1></div>'+
       '<a id="tc-meal" href="#meal-journal"></a>'+
       '<div class="tc-start"><a class="tc-search" href="#site-search" aria-haspopup="dialog">'+icon('search')+'<span>'+t('搜宝可梦、食谱或工具')+'</span><kbd class="key-hint">'+(w.AtlasRail.mac?'⌘ K':'Ctrl K')+'</kbd></a>'+
       '<div class="tc-actions"><a href="#rt-scan">'+icon('scan')+word('scan')+'</a><a href="#learn?topic=start">'+icon('book')+word('start')+'</a><a href="#feedback">'+icon('feedback')+word('feedback')+'</a></div></div></header>'+
       '<section class="tc-quick"><div class="tc-heading"><h2>'+word('tools')+'</h2><button type="button" aria-controls="tc-editor" aria-haspopup="dialog" id="tc-edit"></button></div>'+
       '<dialog id="tc-editor" aria-labelledby="tc-customize"></dialog><div id="tc-shortcuts"></div></section>'+
       '<section class="tc-schedule"><div class="tc-heading"><h2>'+word('calendar')+'</h2><a href="#calendar">'+t('完整日历')+icon('chevron')+'</a></div>'+
       '<div class="tc-agenda"><div class="tc-dates"><div id="tc-days" role="group" aria-label="'+t('研究日')+'"></div><div id="tc-view" class="tc-visually"></div><div id="tc-season"></div></div><div id="tc-events" aria-live="polite" aria-labelledby="tc-view"></div></div></section>'+
       '<section class="tc-library"><div class="tc-heading"><h2>'+word('directory')+'</h2></div>'+
       '<div class="tc-directory">'+groups.map(([name,key,ids],i)=>'<section class="tc-group"><h3>'+icon(key)+t(name)+'</h3>'+
         '<div>'+ids.split(' ').map(id=>'<a href="#'+id+'">'+esc(t(pins.labels[id]))+icon('chevron')+'</a>').join('')+'</div></section>').join('')+'</div>'+
       '<details id="today-notes"><summary>'+t('关于今日营地')+'</summary><p>'+t('日期和餐次按设备时间计算，每个研究日从凌晨 4 点开始。日程不含礼包，推算日期以游戏公告为准。')+'</p><p>'+t('常用工具的置顶顺序只保存在当前浏览器。')+'</p></details></section>';
   }
   quick();meal();agenda();
 }
 root.addEventListener('click',e=>{
   // Open the native file chooser in the user gesture; loading the editor can wait.
   const action=e.target.closest('.tc-actions a[href="#rt-scan"]')
   if(action&&!e.ctrlKey&&!e.shiftKey&&!e.altKey&&!e.metaKey&&document.getElementById('rt-image')){
     e.preventDefault();
     const source=document.createElement('input'),target=document.getElementById('rt-image');
     source.type='file';source.accept=target.accept;
     source.addEventListener('change',async()=>{
       if(!source.files?.length||root.hidden)return;
       const link=document.createElement('a');
       link.href=action.href;link.hidden=true;root.append(link);link.click();link.remove();
       try{
         await w.AtlasBoot.need('tools');
         if(document.body.dataset.tool!=='rating'||!source.files.length)return;
         target.files=source.files;
         target.dispatchEvent(new Event('change',{bubbles:true}));
       }catch{document.getElementById('rt-scan')?.focus()}
     },{once:true});
     source.click();return;
   }
   if(e.target.closest('#tc-meal')&&!e.ctrlKey&&!e.shiftKey&&!e.altKey&&!e.metaKey){
     // A cold journal starts at this meal. A warm one may still show a different week.
     document.dispatchEvent(new Event('atlas:meal-current'));
   }
   const b=e.target.closest('button');
   if(!b)return;
   if(b.id==='tc-edit')openEditor();
   if(b.dataset.pin)pins.toggle(b.dataset.pin);
   if(b.dataset.offset){offset=+b.dataset.offset;agenda()}
 });
 document.addEventListener('atlas:translated',mount);
 document.addEventListener('atlas:pins',()=>{temporary=!document.getElementById('pin-note').hidden;if(!root.hidden)quick()});
 document.addEventListener('atlas:meal-journal',()=>{if(!root.hidden)meal()});
 w.addEventListener('atlas:camp-clock',()=>{if(mounted&&!root.hidden){if(current!==camp.dates().daily)agenda();meal()}});
 w.addEventListener('storage',e=>{if(!root.hidden){
   if(!e.key||e.key==='sleep-atlas.meal-journal.v1')meal();
 }});
 w.AtlasToday={mount};
})(typeof window==='undefined'?null:window);
