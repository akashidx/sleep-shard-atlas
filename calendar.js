(() => {
 'use strict';
 // Export only a single interval backed by an official announcement.
 function calendarWindow(r){
   if(r?.forecast||!['event','pack'].includes(r?.kind)||!['当地时间','北京时间'].includes(r.zone))return null;
   if(typeof r.id!=='string'||!/^[a-z0-9_-]{1,80}$/i.test(r.id)||typeof r.title!=='string'||!r.title.trim())return null;
   if(!Array.isArray(r.links)||!r.links.some(l=>/^https:\/\/www\.pokemonsleep\.net\/zh\/news\/[\w-]+\/?$/.test(l?.url)))return null;
   const minute=s=>{
     if(typeof s!=='string'||!/^\d{4}-\d\d-\d\d [0-2]\d:[0-5]\d$/.test(s))return NaN;
     const iso=s.replace(' ','T')+':00.000Z';
     const d=new Date(iso);
     return Number.isFinite(+d)&&d.toISOString()===iso?+d:NaN;
   };
   const start=minute(r.start),end=minute(r.end);
   if(!(start<end))return null;
   // Keep game wall times floating. The shop uses one instant worldwide.
   const fixed=r.zone==='北京时间';
   const stamp=ms=>new Date(ms-(fixed?8*3600000:0)).toISOString().slice(0,19).replace(/[-:]/g,'')+(fixed?'Z':'');
   // The agenda includes the entire final minute. RFC 5545 DTEND is exclusive.
   return {start:stamp(start),end:stamp(end+60000)};
 }
 function calendarFile(r,page,now=new Date()){
   const interval=calendarWindow(r);
   if(!interval)return null;
   const url=new URL(page);
   url.search=url.username=url.password='';
   url.hash='calendar/'+r.id;
   const href=/^https?:$/.test(url.protocol)?url.href:'';
   const locale=globalThis.AtlasLocale;
   const t=s=>locale?.t(s,'events')||s;
   const description=t(r.kind==='pack'?'售卖时段':'活动时段')+(locale?.lang==='en'?' (':'（')+t(r.zone)+(locale?.lang==='en'?')':'）')+'\n'+
     r.start+' '+t('至')+' '+r.end+(href?'\n'+t('眠岛手记 · 查看详情')+'\n'+href:'');
   const escape=s=>s.replace(/[\\,;]/g,'\\$&').replace(/\r\n?|\n|\u2028|\u2029/g,'\\n').replace(/[\x00-\x1f\x7f-\x9f]/g,' ');
   const utf8=new TextEncoder();
   function fold(line){
     let bytes=0,out='';
     for(const char of line){
       const size=utf8.encode(char).length;
       if(bytes+size>75){out+='\r\n ';bytes=1;}
       out+=char;
       bytes+=size;
     }
     return out;
   }
   const text=[
     'BEGIN:VCALENDAR','VERSION:2.0','PRODID:-//Mian Dao Shou Ji//Sleep Atlas//ZH',
     'BEGIN:VEVENT','UID:miandao-shouji.sleep-atlas.'+r.id,
     'DTSTAMP:'+now.toISOString().replace(/[-:]/g,'').replace(/\.\d{3}Z$/,'Z'),
     'DTSTART:'+interval.start,'DTEND:'+interval.end,'TRANSP:TRANSPARENT',
     'SUMMARY:'+escape(t(r.title)),'DESCRIPTION:'+escape(description),
     ...(href?['URL:'+href]:[]),'END:VEVENT','END:VCALENDAR',''
   ].map(fold).join('\r\n');
   const title=t(r.title).replace(/[\x00-\x1f\x7f-\x9f<>:"/\\|?*\u2028-\u202e\u2066-\u2069]/g,' ').replace(/\s+/g,' ').trim();
   return {name:t('眠岛手记')+'-'+r.start.slice(0,10)+'-'+Array.from(title).slice(0,42).join('')+'.ics',text};
 }
 // Sort by the next change, not by the day drawn in the month grid.
 // Local game clocks follow the device zone, including DST. Shop clocks are UTC+8.
 function nearbySchedule(list,now=Date.now()){
   const until=now+7*86400000,changes=[];
   for(const r of list){
     if(!calendarWindow(r))continue;
     const ms=s=>Date.parse(s.replace(' ','T')+':00'+(r.zone==='北京时间'?'+08:00':''));
     const start=ms(r.start),end=ms(r.end)+60000;
     if(!(start<end)||now>=end)continue;
     const opening=now<start,at=opening?start:end;
     if(at<=until)changes.push({r,opening,at});
   }
   return changes.sort((a,b)=>a.at-b.at||Number(a.opening)-Number(b.opening)||a.r.id.localeCompare(b.r.id));
 }
 function watchIds(raw,lookup){
   const data=raw===null?[]:JSON.parse(raw);
   if(!Array.isArray(data)||data.some(id=>typeof id!=='string'||!/^[\w-]{1,100}$/.test(id)))throw Error();
   // Preserve ids not known to this version, including entries from a newer tab.
   return new Set(data.map(id=>lookup.get(id)?.id||id));
 }
 const normalize=x=>x.toLowerCase().normalize('NFKC').replace(/[\s·.！「」：\-（）、()]/g,'').replace(/薰/g,'熏').replace(/机率/g,'概率');
 // Snapshot the matching ids when the query changes. Language switches can then
 // translate the same results, even when the input contains a localized name.
 function calendarSearch(raw,rows,original,localized,labels){
   const words=raw.split(/[\s，,]+/).map(normalize).filter(Boolean);
   if(!words.length)return null;
   const bonuses=new Map(['闪光','闪光加成','异色','色违','閃光','閃光加成','異色','色違'].map(s=>[s,'shiny']));
   bonuses.set('迷你糖果增强','mini');
   bonuses.set('迷你糖果增強','mini');
   for(const [k,name] of Object.entries(labels))bonuses.set(normalize(name),k);
   const terms=[],flags=[];
   // Prefer a complete multi-word label over one of its individual words.
   const max=Math.max(...Array.from(bonuses.keys(),s=>s.length));
   for(let i=0;i<words.length;){
     let phrase='',end=i,flag;
     for(let j=i;j<words.length&&phrase.length<max;j++){
       phrase+=words[j];
       if(bonuses.has(phrase)){flag=bonuses.get(phrase);end=j+1;}
     }
     if(flag){flags.push(flag);i=end;}
     else terms.push(words[i++]);
   }
   const scores=new Map();
   for(const r of rows){
     if(!flags.every(k=>r.flags[k]))continue;
     if(!terms.length){scores.set(r.id,0);continue;}
     const translated=localized(r);
     if(!terms.every(w=>original.get(r.id).includes(w)||translated.all.includes(w)))continue;
     const title=normalize(r.title)+' '+translated.title;
     scores.set(r.id,terms.filter(w=>title.includes(w)).length);
   }
   return scores;
 }
 if(typeof document==='undefined'&&typeof module==='object'){
   module.exports={calendarWindow,calendarFile,nearbySchedule,watchIds,calendarSearch};
   return;
 }

 const root=document.getElementById('calendar'), $=id=>document.getElementById('cal-'+id);
 const {monthly}=window.SleepCalendarData;
 const {rows,aliases}=window.AtlasCalendarPlan;
 const byID=new Map(rows.map(r=>[r.id,r]));
 for(const [alias,id] of aliases)if(!byID.has(alias))byID.set(alias,byID.get(id));
 const days='一二三四五六日';
 const names={all:'全部',event:'活动',pack:'礼包',gift:'赠礼',debut:'登场',extra:'其他'};
 const order=['event','debut','pack','gift','extra'];
 const pad=n=>String(n).padStart(2,'0');
 const date=d=>new Date(d.slice(0,10)+'T00:00Z');
 const shift=(d,n)=>new Date(+date(d)+n*86400000).toISOString().slice(0,10);
 const diff=(a,b)=>Math.round((date(a)-date(b))/86400000);
 const monthShift=(m,n)=>new Date(Date.UTC(+m.slice(0,4),Number(m.slice(5))-1+n,1)).toISOString().slice(0,7);
 const short=d=>Number(d.slice(5,7))+'/'+Number(d.slice(8,10));
 const fmt=d=>d.slice(0,10).replaceAll('-','.')+d.slice(10);
 const toISO=d=>[d.getFullYear(),pad(d.getMonth()+1),pad(d.getDate())].join('-');
 const now=()=>toISO(new Date());
 let today=now();
 const esc=x=>String(x??'').replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;').replaceAll('"','&quot;');
 const symbols={
  watch:'<path d="M6 4q0-1 1-1h10q1 0 1 1v17l-6-4-6 4Z"/>',
  clock:'<circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/>',
  year:'<rect x="3" y="5" width="18" height="16" rx="3"/><path d="M7 3v4m10-4v4M3 10h18M8 15h2m4 0h2"/>',
  shiny:'<path d="M10 3c.8 5.5 2.5 8 8 9-5.5 1-7.2 3.5-8 9-.8-5.5-2.5-8-8-9 5.5-1 7.2-3.5 8-9Z" fill="currentColor"/><path d="M19 2v6m-3-3h6m-3 11v5m-2.5-2.5h5"/>',
  mini:'<g transform="rotate(-34 12 12)"><circle cx="12" cy="12" r="5.8"/><path d="M6.5 11 2 8v8l4.5-3M17.5 11 22 8v8l-4.5-3M10.5 6.5l3 11"/></g>',
  event:'<path d="m12 2 3 6.4 7 .9-5.1 5 .95 7.2L12 18l-6 3.5 1-7.2-5-5 7-.9Z"/>',
  pack:'<rect x="3" y="9" width="18" height="4" rx="1"/><path d="M5 13v8h14v-8M12 9v12m0-12C9-4-2 8 12 9Zm0 0c3-13 14-1 0 0Z"/>',
  gift:'<path d="M12 21 4 13C-2 5 7 0 12 7c5-7 14-2 8 6Z"/>',
  debut:'<circle cx="12" cy="12" r="9"/><circle cx="12" cy="12" r="3"/><path d="M3 12h6m6 0h6"/>',
  extra:'<path d="M3 6h18v12H3zM8 6v12M12 10h5m-5 4h3"/>',
  lunar:'<path d="M20.5 15A9 9 0 0 1 9 3a9.2 9.2 0 1 0 11.5 12Z"/><path d="M17 3v6m-3-3h6"/>'
 };
 const icon=k=>'<svg aria-hidden="true" viewBox="0 0 24 24">'+symbols[k]+'</svg>';
 const type=r=>r.kind==='event'&&/好眠日|新月日/.test(r.title)?'lunar':r.kind;
 const range=r=>fmt(r.start)+(r.end===r.start?'':' – '+fmt(r.end))+' · '+r.zone;
 const last=rows.map(r=>(r.forecast?r.start:r.end).slice(0,7)).sort().pop(), min='2023-07'; let max=last>today.slice(0,7)?last:today.slice(0,7);
 const state={month:today.slice(0,7),filter:'all',selected:'',q:'',bonus:'',annual:false,agenda:''};
 const watchKey='sleep-atlas.calendar.watch.v1';
 let watched=new Set(),temporary=false;
 function loadWatch(){
   try{watched=watchIds(localStorage.getItem(watchKey),byID);temporary=false;}
   catch{temporary=true;}
 }
 loadWatch();
 const allMonths=()=>{let out=[];for(let m=min;m<=max;m=monthShift(m,1))out.push(m);return out};
 const months=allMonths(),years=Array.from(new Set(months.map(m=>m.slice(0,4))));
 const research=new Map(), localized=new Map();
 document.addEventListener('atlas:translated',()=>localized.clear());
 function translated(r){
   if(!localized.has(r.id)){
     const subjects=[r.title,r.keywords,...(r.packs||[]).map(x=>x.name),...(r.details||[]).map(x=>x.title)];
     const texts=subjects.map(s=>window.AtlasLocale?.t(s,'events')||'');
     localized.set(r.id,{title:normalize(texts[0]),all:normalize(texts.join(' '))});
   }
   return localized.get(r.id);
 }
 for(const r of rows) {
   r.begin=r.start.slice(0,10);
   r.finish=r.kind==='event'&&r.end.endsWith(' 03:59')&&r.end.slice(0,10)>r.begin?shift(r.end,-1):r.end.slice(0,10);
   r.long=r.kind!=='event'&&diff(r.finish,r.begin)>=28;
   research.set(r.id,normalize([r.title,r.keywords,r.start.slice(0,4),r.note,r.details?.map(s=>s.title+' '+s.items.join(' ')).join(' '),r.packs?.map(s=>s.name+' '+s.price+' '+s.items.join(' ')).join(' ')].join(' ')));
 }
 const artNames=[['好眠日','35'],['新月日','491'],['佳节2026','447'],['佳节','471'],['技能周vol.4','58'],['伊布','133'],['万圣','94'],['情人节','700'],['研究！追寻超梦','150'],['发电厂','81'],['宝蓝湖畔','147'],['新年','25'],['春日','152'],['夏日','7'],['周年','151'],['快快长大','172'],['料理周','143'],['树果周','25']];
 const dex=[...window.AtlasDex].sort((a,b)=>b.name.length-a.name.length);
 function portrait(r){
   const species=artNames.find(([phrase])=>r.title.includes(phrase))?.[1]||dex.find(p=>r.title.includes(p.name))?.id;
   const src=window.AtlasArt.pokemon[species];
   return src&&r.kind!=='pack'?'<img loading="lazy" decoding="async" alt="" src="'+src+'">':icon(type(r));
 }
 const inPeriod=(r,a,b)=>r.begin<=b&&r.finish>=a;
 const selectedRows=()=>{
   return rows.filter(r=>(!state.bonus||r.flags[state.bonus])&&(state.filter==='all'||r.kind===state.filter)&&(!state.q||state.q.has(r.id)));
 };
 const isSmall=()=>matchMedia('(max-width:650px)').matches;
 const lunarTitle=t=>t.replace(/^第(\d+)次「(.+?)」/,'$2 · $1');
 const compact=t=>lunarTitle(t).replace(/（洗翠的样子）/g,'').replace('强化发动！','').replace(/：.+/,'').replace(/\s*vol\.(\d+)/i,' · $1').replace('宝可梦培育包','培育包').replace('来什么都吃光光！','');
 const moment=r=>{
   const d=new Date();
   if(r.zone==='北京时间')return new Date(+d+28800000).toISOString().slice(0,16).replace('T',' ');
   return toISO(d)+' '+pad(d.getHours())+':'+pad(d.getMinutes());
 };
 function period(r){
   const clock=moment(r);
   if(clock.slice(0,r.start.length)<r.start)return 1;
   if(clock.slice(0,r.end.length)>r.end)return 3;
   return r.long?2:0;
 }
 const button=(attr,content,cls='')=>'<button type="button" class="'+cls+'" '+attr+'>'+content+'</button>';
 const bonusText={shiny:'闪光加成',mini:'迷你糖果增强'};
 const badges=(r,words=false,d='')=>{
   const flags=d?window.AtlasEventBonuses(r,d):r.flags;
   return Object.keys(bonusText).filter(k=>flags[k]).map(k=>{
     const label=(r.forecast?'预计':'')+bonusText[k];
     return '<span class="ca-mark ca-'+k+'" title="'+label+'"'+(words?'':' role="img" aria-label="'+label+'"')+'>'+icon(k)+(words?label:'')+'</span>';
   }).join('');
 };
 const flagText=(r,d)=>Object.entries(d?window.AtlasEventBonuses(r,d):r.flags).filter(([k,v])=>v&&bonusText[k]).map(([k])=>' · '+(r.forecast?'预计':'')+bonusText[k]).join('');
 const moonDate=r=>r.center?window.AtlasMoon.at(r.center):null;
 const moonName=r=>moonDate(r)?.phase==='full'?'好眠日':'新月日';
 function planView(){
   const qualifying=rows.filter(r=>r.kind==='event'&&inPeriod(r,'2027-01-01','2027-12-31')&&(!state.bonus||r.flags[state.bonus]));
   const months=Array.from({length:12},(_,i)=>{
     const m='2027-'+pad(i+1);
     const events=qualifying.filter(r=>((r.center||r.begin)<'2027-01-01'?'2027-01':(r.center||r.begin).slice(0,7))===m);
     if(!events.length&&state.bonus)return '';
     const links=events.map(r=>{
       const lunar=moonDate(r);
       const dateText=lunar?Number(r.center.slice(8))+' 日':short(r.begin)+(r.finish===r.begin?'':' – '+short(r.finish));
       const title=lunar?moonName(r)+(r.title.includes('中秋')?' · 中秋':''):r.title;
       const rate=lunar?.phase==='full'?'<strong>×'+lunar.rate+'</strong>':'';
       const info=r.forecast||'已公告';
       return button('data-open="'+r.id+'" data-tone="'+type(r)+'" aria-label="'+esc(info+' '+title+' '+range(r)+flagText(r))+'"',
         '<span class="ca-when">'+dateText+'</span><span class="ca-plan-name">'+esc(title)+'</span>'+rate+badges(r)+(!r.forecast?'<small>已公告</small>':''),'ca-plan-event');
     }).join('');
     return '<section>'+button('data-month="'+m+'" aria-label="打开 2027 年 '+(i+1)+' 月月历"','<b>'+(i+1)+' 月</b><span>月历</span>','ca-plan-month')+links+'</section>';
   }).join('');
   $('annual').innerHTML='<header><h2>2027 活动一览</h2><p>好眠日和新月日显示月相当天，前后各有一晚活动。倍率指满月当晚的睡意之力。</p><p>除「已公告」外，日期和加成按月相与往年活动预计。点月份看月历，点活动看详情。</p></header><div class="ca-plan-grid">'+(months||'<p class="ca-empty">暂时没有符合条件的活动。</p>')+'</div>';
 }
 function refreshTools(){
   $('annual').hidden=!state.annual;
   root.querySelector('.cal-layout').hidden=state.annual;
   root.querySelector('.cal-strip').hidden=state.annual;
   $('shortcuts').hidden=state.annual;
   $('agenda-tip').hidden=!state.agenda;
   for(const b of $('shortcuts').querySelectorAll('button'))b.setAttribute('aria-pressed',String(b.dataset.agenda===state.agenda));
   updateWatchButtons();
   $('year-view').setAttribute('aria-pressed',String(state.annual));
   $('year-view').innerHTML=icon('year')+(state.annual?'返回月历':'2027 年历');
   root.querySelectorAll('[data-bonus]').forEach(b=>b.setAttribute('aria-pressed',String(b.dataset.bonus===state.bonus)));
 }
 function setMonth(m){
   state.annual=false;state.filter='all';state.bonus=state.agenda='';$('query').value=state.q='';
   chooseMonth(m);
 }
 function viewAnnual(on){
   state.annual=on;state.filter='all';state.bonus=state.agenda='';state.selected='';$('query').value=state.q='';
   render();
 }

 function row(r) {
   const from=(state.q||state.bonus?r.begin.slice(0,4)+'.':'')+short(r.begin);
   const to=r.begin===r.finish?'':' – '+(r.finish.slice(0,4)!==r.begin.slice(0,4)?r.finish.slice(0,4)+'.':'')+short(r.finish);
   const ending=period(r)===0 && r.end.length===16 && r.end.slice(0,10)===moment(r).slice(0,10);
   const tag=r.forecast||(ending && r.start!==r.end ? r.end.slice(11)+' 截止' : r.kind==='pack'?r.packs.length+' 款礼包':names[r.kind]);
   const marks=badges(r,false,state.selected);
   return button('data-open="'+r.id+'" data-tone="'+type(r)+'"', '<span class="ca-icon">'+portrait(r)+'</span><span class="ca-desc"><small>'+from+to+'<i>'+tag+'</i>'+marks+'</small><b>'+esc(lunarTitle(r.title))+'</b></span><svg viewBox="0 0 24 24"><path d="m9 5 7 7-7 7"/></svg>','ca-item');
 }
 function agendaRow({r,opening,at}){
   const planned=r.forecast||'',ended=period(r)===3;
   const stamp=opening?r.start:r.end;
   const status=planned||(ended?'已结束':opening?'即将开始':at?'即将截止':'进行中');
   let converted='';
   if(at && r.zone==='北京时间'){
     const d=new Date(at-(opening?0:60000));
     const local=toISO(d)+' '+pad(d.getHours())+':'+pad(d.getMinutes());
     if(local!==stamp)converted='<small>设备时间 · '+fmt(local)+'</small>';
   }
   const time=at?fmt(stamp)+' · '+r.zone:range(r);
   return button('data-open="'+esc(r.id)+'" data-tone="'+type(r)+'"',
     '<span class="ca-icon">'+portrait(r)+'</span><span class="ca-desc"><small><i>'+esc(status)+'</i> · '+names[r.kind]+'</small>'+
     '<b>'+esc(r.title)+'</b><small>'+esc(time)+'</small>'+converted+'</span><svg aria-hidden="true" viewBox="0 0 24 24"><path d="m9 5 7 7-7 7"/></svg>','ca-item ca-tracked');
 }
 function focusedAgenda(list){
   const near=state.agenda==='near';
   const group=r=>[0,1,0,2][period(r)];
   const result=near?nearbySchedule(list):list.filter(r=>watched.has(r.id))
     .sort((a,b)=>group(a)-group(b)||(group(a)===2?b.end.localeCompare(a.end):a.start.localeCompare(b.start)))
     .map(r=>({r,opening:period(r)===1}));
   $('view').innerHTML=(near?'未来 7 天':'我的关注')+'<small>'+result.length+'</small>';
   $('reset').hidden=false;
   $('reset').textContent='返回月历';
   $('agenda-tip').textContent=near?
     '只列有官方公告和完整时段的活动与礼包。按未来 7 天内最近一次开始或截止排序，点开可查看来源。':
     temporary?'本机存储不可用，关注只在当前页面保留。':'关注仅保存在本机，不会发送提醒。预计日程以正式公告为准。';
   const empty=state.q||state.bonus||state.filter!=='all'?'没有符合筛选条件的日程。':
     near?'已收录的日程中，未来 7 天没有符合条件的开始或截止时间。':'打开日程详情，点「关注日程」即可在这里查看。';
   $('list').innerHTML=result.map(agendaRow).join('')||'<div class="ca-empty">'+empty+'</div>';
   $('list').scrollTop=0;
 }
 function renderAgenda(list,first,end){
   const {selected,q,bonus}=state;
   // Keep the previous game day visible while the last night still qualifies.
   const overnight=r=>r.kind==='event'&&r.finish<today&&period(r)===0;
   let result=list.filter(r=>q||bonus||inPeriod(r,selected||first,selected||end)||
     (selected?selected===today:monthIsToday())&&overnight(r));
   function monthIsToday(){return first<=today&&today<=end;}
   const label=selected?short(selected)+' 周'+days[(date(selected).getUTCDay()+6)%7]:bonus?bonusText[bonus]:q?'全部月份':Number(state.month.slice(5))+' 月日程';
   $('view').innerHTML=label+'<small>'+result.length+'</small>';
   $('reset').hidden=!selected&&!q&&!bonus;
   $('reset').textContent=bonus?'清除筛选':q?'清除搜索':'查看整月';
   const liveMonth=!q&&!bonus&&!selected&&first<=today&&today<=end;
   if(q){
     result.sort((a,b)=>q.get(b.id)-q.get(a.id)||b.start.localeCompare(a.start));
   }
   else if(bonus)result.sort((a,b)=>Number(a.finish<today)-Number(b.finish<today)||(a.finish<today?b.start.localeCompare(a.start):a.start.localeCompare(b.start)));
   else if(liveMonth)result.sort((a,b)=>period(a)-period(b)||(period(a)===3?b.end.localeCompare(a.end):a.start.localeCompare(b.start)));
   else result.sort((a,b)=>Number(a.long)-Number(b.long)||(selected?order.indexOf(a.kind)-order.indexOf(b.kind):a.start.localeCompare(b.start)));
   const box=$('list');
   let prev='';
   box.innerHTML=result.map(r=>{
     let group='';
     if(!q&&!selected){
       group=bonus?(r.finish<today?'往期活动':r.forecast?'预计活动':'已公告'):liveMonth?['进行中','即将开始','长期开放','已结束'][period(r)]:(r.long?'长期开放':'');
     }
     const head=group&&prev!==group?'<h3>'+group+'</h3>':'';
     prev=group;
     return head+row(r);
   }).join('')||'<div class="ca-empty">'+(q?'没有匹配的活动或礼包，试试更短的关键词。':selected?'当天没有收录的日程。':'这个月暂无相符的日程。')+'</div>';
   box.scrollTop=0;
 }
 function render(){
   refreshTools();
   if(state.annual){planView();return}
   const {filter,month,selected,q}=state;
   const first=month+'-01',end=shift(monthShift(month,1)+'-01',-1);
   const start=shift(first,-((date(first).getUTCDay()+6)%7));
   const list=selectedRows();
   $('year').value=month.slice(0,4);
   $('month').innerHTML=months.filter(m=>m.startsWith(month.slice(0,4))).map(m=>'<option value="'+m+'">'+Number(m.slice(5))+' 月</option>').join('');
   $('month').value=month;
   root.querySelector('[data-step="-1"]').disabled=month<=min;
   root.querySelector('[data-step="1"]').disabled=month>=max;
   root.querySelectorAll('[data-kind]').forEach(el=>el.setAttribute('aria-pressed',String(!state.bonus&&el.dataset.kind===filter)));
   root.classList.toggle('ca-results',!!(q||state.bonus||state.agenda));
   if(state.agenda){$('grid').innerHTML='';focusedAgenda(list);return;}
   $('prediction').hidden=!list.some(r=>r.forecast&&inPeriod(r,start,shift(end,(7-date(end).getUTCDay())%7)));
   let grid='';
   const small=isSmall();
   if(!q&&!state.bonus)for(let week=start;week<=end;week=shift(week,7)){
     const finish=shift(week,6);
     const matches=list.filter(r=>inPeriod(r,week,finish)&&(!r.long||filter!=='all'));
     matches.sort((a,b)=>Number(a.long)-Number(b.long)||order.indexOf(a.kind)-order.indexOf(b.kind)||a.begin.localeCompare(b.begin));
     const n=filter!=='all'?4:(small?2:3),lanes=Array(n).fill(-1);
     let bars='',cells='',overflow=Array(7).fill(0);
     for(const r of matches){
       const l=Math.max(0,diff(r.begin,week)),right=Math.min(6,diff(r.finish,week));
       const y=lanes.findIndex(z=>z<l);
       if(y<0){for(let i=l;i<=right;i++)overflow[i]++;continue}
       lanes[y]=right;
       const narrow=small&&(right-l<=1);
       const segment=shift(week,right), markers=badges(r,false,segment);
       const title=(r.forecast?r.forecast+' · ':'')+r.title+flagText(r,segment);
       const attrs='data-open="'+r.id+'" title="'+esc(title)+'" aria-label="'+esc(title+' '+range(r))+'" data-tone="'+type(r)+'" style="grid-column:'+(l+1)+' / '+(right+2)+';grid-row:'+(2+y)+'"';
       const original=!window.AtlasLocale||window.AtlasLocale.lang==='zh-Hans';
       const text=!original?(narrow&&l===right?'':r.title):narrow?(l===right?'':compact(r.title).slice(0,3)):right-l>=5?r.title.replace(/vol\./i,' · '):compact(r.title);
       const glyph=markers||(l===right&&r.kind==='debut'?portrait(r):icon(type(r)));
       bars+=button(attrs,glyph+(text?'<span>'+esc(text)+'</span>':''),'ca-bar'+(r.forecast?' ca-estimate':'')+(l===right?' ca-day-bar':'')+(r.begin<week?' ca-before':'')+(r.finish>finish?' ca-after':'')+(!text?' ca-solo':''));
     }
     for(let i=0;i<7;i++){
       const d=shift(week,i),other=d.slice(0,7)!==month;
       const count=list.filter(r=>inPeriod(r,d,d)||d===today&&r.kind==='event'&&period(r)===0).length;
       const cls='ca-cell'+(other?' ca-dim':'')+(d===selected?' ca-pick':'')+(d===today?' ca-today':'');
       const disabled=d.slice(0,7)<min||d.slice(0,7)>max;
       cells+='<div class="'+cls+'" style="grid-column:'+(i+1)+';grid-row:1/-1">'+button('data-day="'+d+'" aria-pressed="'+(d===selected)+'" aria-label="'+d+'，'+count+'项"'+(disabled?' disabled':''),'<span>'+Number(d.slice(8))+'</span>'+(overflow[i]?'<i>+'+overflow[i]+'</i>':''),'ca-date')+'</div>';
     }
     grid+='<div class="ca-week" style="--lanes:'+Math.max(1,lanes.filter(l=>l>=0).length)+'">'+cells+bars+'</div>';
   }
   $('grid').innerHTML=grid;
   renderAgenda(list,first,end);
 }
 function calendarAction(r){
   if(!calendarWindow(r))return '';
   const label='添加到日历，'+r.title+'，下载 .ics 文件';
   return button('data-ics="'+esc(r.id)+'" aria-label="'+esc(label)+'" title="下载 .ics 日历文件"',
     '<svg aria-hidden="true" viewBox="0 0 24 24"><rect x="3" y="5" width="18" height="16" rx="3"/><path d="M7 3v4m10-4v4M3 10h18m-9 3v5m-2.5-2.5h5"/></svg>添加到日历<small>.ics</small>',
     'ca-ics');
 }
 function saveCalendarFile(b){
   const status=b.parentElement.querySelector('.ca-ics-status');
   try{
     const file=calendarFile(byID.get(b.dataset.ics),location.href);
     if(!file)return;
     const link=document.createElement('a');
     link.download=file.name;
     link.hidden=true;
     link.href=URL.createObjectURL(new Blob([file.text],{type:'text/calendar;charset=utf-8'}));
     try{
       dialog.append(link);
       link.click();
       status.textContent='打开下载的 .ics 文件，在日历中确认添加。';
     }finally{
       link.remove();
       setTimeout(()=>URL.revokeObjectURL(link.href),60000);
     }
   }catch{
     status.textContent='无法下载日历文件，请在系统浏览器中重试。';
   }
 }

 function watchAction(r){
   if(!r?.id)return '';
   const on=watched.has(r.id);
   return button('data-watch="'+esc(r.id)+'" aria-pressed="'+on+'" title="仅保存在本机，不发送提醒"',
     icon('watch')+'<span>'+(on?'已关注':'关注日程')+'</span>','ca-watch')+'<span class="ca-watch-note" role="status"></span>';
 }
 function updateWatchButtons(){
   $('watch-count').textContent=String(rows.filter(r=>watched.has(r.id)).length);
   for(const b of $('content').querySelectorAll('[data-watch]')){
     const on=watched.has(b.dataset.watch);
     if(b.getAttribute('aria-pressed')===String(on))continue;
     b.setAttribute('aria-pressed',String(on));
     b.querySelector('span').textContent=on?'已关注':'关注日程';
     b.nextElementSibling.textContent='';
   }
 }
 function refreshWatch(){
   updateWatchButtons();
   if(state.agenda==='watch')focusedAgenda(selectedRows());
 }
 function toggleWatch(b){
   const id=b.dataset.watch,on=b.getAttribute('aria-pressed')!=='true';
   if(!byID.has(id))return;
   if(!temporary)loadWatch();
   if(on)watched.add(id);else watched.delete(id);
   if(!temporary)try{localStorage.setItem(watchKey,JSON.stringify([...watched]));}catch{temporary=true;}
   refreshWatch();
   b.nextElementSibling.textContent=temporary?'本机存储不可用，关注只在当前页面保留。':
     on?'已加入「我的关注」，仅保存在本机，不发送提醒。':'已取消关注。';
 }
 window.addEventListener('storage',e=>{
   if(!temporary&&(e.key===watchKey||e.key===null)){loadWatch();refreshWatch();}
 });
 const links=(arr,r)=>'<div class="ca-sources">'+watchAction(r)+calendarAction(r)+arr.map(l=>'<a target="_blank" rel="noopener noreferrer" href="'+esc(l.url)+'">'+esc(l.label)+' <svg viewBox="0 0 24 24"><path d="M6 18 18 6M7 6h11v11"/></svg></a>').join('')+'<span class="ca-ics-status" role="status"></span></div>';
 const note=t=>t?'<p class="ca-note">'+esc(t)+'</p>':'';
 const cards=(a,r)=>a.map((p,i)=>{
   const pack=window.AtlasShopBundles.parse(p,r,i);
   const items=pack.items.map((item,j)=>'<li>'+window.AtlasShop.icon(item.name)+'<span>'+esc(p.items[j])+'</span></li>').join('');
   return '<div class="ca-pack"><div><h4>'+esc(p.name)+'</h4><strong>'+esc(p.price)+'</strong></div><small>'+esc(p.limit)+'</small><ul>'+items+'</ul>'+window.AtlasShop.calendarValue(pack)+'</div>';
 }).join('');
 function packGroup(r,child){
   return '<div class="ca-bundle">'+(child?'<h3>'+esc(r.title)+'</h3><p>'+esc(range(r))+'</p>':'')+links(r.links,r)+cards(r.packs,r)+note(r.note)+'</div>';
 }
 function seasonalLinks(id){
   const routes={
     n472178653577347077:['weekly','map-rewards','spawn','draw','encounter','rating','team','kitchen','experience','sh-cram','sh-dream'],
     n472189004586942465:['encounter','friendship','dex','weekly'],
     'holiday-incense-2026':['encounter','dex'],
     'new-year-exchange-2027':['sh-dream']
   }[id];
   if(!routes||!window.AtlasSeason)return '';
   const show=k=>k!=='experience'||window.AtlasSeason.at().week===1;
   return '<div class="ca-tools">'+routes.filter(show).map(k=>'<a href="#'+k+'">'+esc(window.AtlasSeason.shortcuts[k])+'</a>').join('')+'</div>';
 }
 function highlights(r){
   const moon=moonDate(r);
   const flags=badges(r,true);
   let html=flags?'<div class="ca-perks">'+flags+'</div>':'';
   if(r.flags.mini&&window.AtlasEventBonuses(r,r.begin).mini===false){
     const begins=miniStart(r);
     if(begins)html+=note('迷你糖果增强'+(r.forecast?'预计':'')+'仅在第 2 周生效，'+short(begins)+' – '+short(r.finish)+'。');
   }
   if(r.flags.shiny&&!r.forecast&&moon?.phase==='full')html+=note('中秋特别加成适用于皮宝宝、皮皮和皮可西。');
   if(moon){
     const full=moon.phase==='full';
     html+='<div class="ca-nights'+(full?' ca-full':'')+'">'+moon.days.map((d,i)=>{
       const label=Number(d.slice(5,7))+'/'+Number(d.slice(8))+' 周'+days[(date(d).getUTCDay()+6)%7];
       const phase=[full?'满月前夜':'新月前夜',full?'满月':'新月',full?'满月后夜':'新月后夜'][i];
       const number=full?'×'+window.AtlasMoon.bonus(d):phase;
       const content='<span>'+label+'</span><b>'+number+'</b>'+(full?'<small>'+phase+'</small>':'');
       const cls=i===1?'ca-center':'';
       return full?button('data-week="'+d+'" aria-label="'+label+' '+phase+' 睡意之力 '+number+'，查看该周收益"',content,cls):'<div class="'+cls+'">'+content+'</div>';
     }).join('')+'</div>';
     if(full)html+='<p class="ca-go-hint">'+(r.forecast?'预计':'')+'睡意之力倍率 · 点上方日期查看该周收益</p>';
   }
   return html;
 }
 function miniStart(r){
   for(let d=r.begin;d<=r.finish;d=shift(d,1))if(window.AtlasEventBonuses(r,d).mini)return d;
 }
 async function planWeek(b){
   const d=b.dataset.week,entry=current;
   const hint=$('content').querySelector('.ca-go-hint');
   hint.textContent='正在打开一周规划…';
   try{
     await window.AtlasBoot.need('rewards');
     if(!dialog.open||entry!==current||!b.isConnected)return;
     if(!window.AtlasWeek?.goToDate)throw Error();
     dialog.close();
     const link=document.createElement('a');
     link.href='#weekly';document.body.append(link);link.click();link.remove();
     window.AtlasWeek.goToDate(d);
   }catch{
     hint.textContent='一周规划暂时无法加载，点日期重试。';
   }
 }
 const dialog=$('dialog');
 let current;
 function detailTab(tab){
   const r=current;
   $('tabs').querySelectorAll('button').forEach(b=>b.setAttribute('aria-pressed',String(b.dataset.tab===tab)));
   let html='';
   if(r.kind==='monthly'){
     html=note(monthly[0].notes.join(' '))+cards(monthly,r)+links([{label:monthly[0].sourceLabel,url:monthly[0].sourceUrl},{label:'日文攻略 Wiki',url:monthly[0].secondaryUrl}]);
   }else if(r.kind==='pack'){
     html=(r.parent?button('data-open="'+r.parent+'"',icon('event')+esc(byID.get(r.parent).title)+' · 查看活动','ca-related'):'')+packGroup(r,false);
   }else if(tab==='packs'){
     html=r.bundles.map(k=>packGroup(byID.get(k),true)).join('');
   }else{
     html=highlights(r)+seasonalLinks(r.id)+note(r.note)+links(r.links,r)+(r.kind==='event'&&!r.forecast&&!r.bundles?.length?note('截至资料更新日，暂未查到这场活动的专属礼包公告。'):'')+r.details.map(s=>{
       const text='<ul>'+s.items.map(x=>'<li>'+esc(x)+'</li>').join('')+'</ul>';
       return '<div class="ca-section"><h3>'+esc(s.title)+'</h3>'+text+'</div>';
     }).join('');
   }
   $('content').innerHTML=html;
   $('link-fallback').hidden=true;
   $('share').hidden=r.kind==='monthly';
   $('share').textContent='复制链接';
   $('content').scrollTop=0;
 }
 function openItem(id){
   const r=id==='monthly'?{kind:'monthly',title:'每月限购礼包'}:byID.get(id);
   if(!r)return;
   current=r;
   dialog.dataset.tone=type(r);
   $('category').textContent=r.kind==='monthly'?'商店':((r.forecast||names[r.kind])+'  /  '+r.begin.slice(0,4));
   $('detail-title').textContent=r.title;
   $('time').textContent=r.kind==='monthly'?'每月 1 日 12:00 重置 · 北京时间':(r.forecast&&r.start!==r.end?'预计 · ':'')+range(r);
   const n=r.bundles?.reduce((sum,k)=>sum+byID.get(k).packs.length,0);
   $('tabs').hidden=!n;
   $('tabs').innerHTML=n?button('data-tab="rules"','活动详情')+button('data-tab="packs"',icon('pack')+'相关礼包 · '+n):'';
   detailTab('rules');
   if(!dialog.open)dialog.showModal();
   dialog.scrollTop=0;
   $('close').focus({preventScroll:true});
 }
 function chooseMonth(m){
   if(m<min||m>max)return;
   state.month=m;state.selected='';render();
 }
 function jump(id){
   const r=byID.get(id);if(!r)return;
   setMonth((r.center||r.begin).slice(0,7));openItem(id);
 }
 window.openSleepEvent=jump;
 $('bonus-filters').insertAdjacentHTML('afterend','<div class="cal-highlights" id="cal-shortcuts">'+
   button('data-agenda="near" aria-controls="cal-list"',icon('clock')+'未来 7 天')+
   button('data-agenda="watch" aria-controls="cal-list"',icon('watch')+'我的关注<small id="cal-watch-count"></small>')+'</div>');
 $('list').insertAdjacentHTML('beforebegin','<p id="cal-agenda-tip" hidden></p>');
 $('bonus-filters').innerHTML=Object.keys(bonusText).map(k=>button('data-bonus="'+k+'"',icon(k)+bonusText[k],'ca-'+k)).join('');
 $('filters').innerHTML=Object.keys(names).map(k=>button('data-kind="'+k+'" data-tone="'+k+'"', (k!=='all'?'<i></i>':'')+names[k])).join('');
 $('year').innerHTML=years.map(y=>'<option value="'+y+'">'+y+' 年</option>').join('');
 $('year').onchange=()=>{
   const opts=months.filter(m=>m.startsWith($('year').value)),m=$('year').value+state.month.slice(4);
   chooseMonth(opts.includes(m)?m:m<opts[0]?opts[0]:opts.at(-1));
 };
 $('month').onchange=e=>chooseMonth(e.target.value);
 $('query').oninput=e=>{
   const labels=Object.fromEntries(Object.entries(bonusText).map(([k,s])=>[k,window.AtlasLocale?.t(s,'events')||s]));
   state.annual=false;
   state.q=calendarSearch(e.target.value,rows,research,translated,labels);
   state.selected='';render();
 };
 function showDay(day,keyboard){
   render();
   const mobile=matchMedia('(max-width:850px)').matches;
   if(mobile&&state.selected){
     if(keyboard){
       $('view').tabIndex=-1;
       $('view').focus({preventScroll:true});
     }
     $('view').closest('aside').scrollIntoView({block:'start'});
   }else if(keyboard){
     $('grid').querySelector('[data-day="'+day+'"]')?.focus();
   }
 }
 root.addEventListener('click',event=>{
   const b=event.target.closest('button')||event.target.closest('.ca-cell')?.querySelector('button');
   if(!b||b.disabled)return;
   const d=b.dataset;
   if(d.watch){toggleWatch(b);return;}
   if(d.agenda){state.agenda=d.agenda===state.agenda?'':d.agenda;state.selected='';render();return;}
   if(d.step)chooseMonth(monthShift(state.month,Number(d.step)));
   if(d.kind){state.filter=d.kind;state.selected='';state.bonus='';render()}
   if(d.bonus){
     state.bonus=state.bonus===d.bonus?'':d.bonus;
     state.filter='all';state.selected='';$('query').value=state.q='';render();
   }
   if(d.month){setMonth(d.month);root.querySelector('.cal-month').scrollIntoView({block:'start'})}
   if(b.id==='cal-year-view')viewAnnual(!state.annual);
   if(d.week)planWeek(b);
   if(d.day){
     state.month=d.day.slice(0,7);state.selected=state.selected===d.day?'':d.day;
     showDay(d.day,event.detail===0);
   }
   if(b.id==='cal-now'){
     today=now();$('query').value=state.q='';state.filter='all';state.month=today.slice(0,7);state.selected=today;
     showDay(today,event.detail===0);
   }
   if(b.id==='cal-reset'){
     const day=state.selected;
     if(state.agenda)state.filter='all';
     $('query').value=state.q=state.selected=state.bonus=state.agenda='';render();
     const mobile=matchMedia('(max-width:850px)').matches;
     const target=day&&$('grid').querySelector('[data-day="'+day+'"]');
     if(event.detail===0)(target||$('month')).focus();
     if(mobile&&(!target||event.detail!==0))root.querySelector('.cal-month').scrollIntoView({block:'start'});
   }
   if(b.id==='cal-regular'||b.id==='cal-monthly')openItem('monthly');
   if(d.open)openItem(d.open);
   if(d.tab)detailTab(d.tab);
   if(d.ics)saveCalendarFile(b);
   if(b.id==='cal-close')dialog.close();
 });
 dialog.addEventListener('click',e=>{
   if(e.target!==dialog)return;
   const b=dialog.getBoundingClientRect();
   if(e.clientX<b.left||e.clientX>b.right||e.clientY<b.top||e.clientY>b.bottom)dialog.close();
 });
 // Share just the public schedule id, never another tool's URL parameters.
 const shared=()=>location.hash.match(/^#calendar\/([a-z0-9_-]+)(\/packs)?$/i);
 function readShared(){
   const m=shared();
   if(m?.[1]==='2027'){viewAnnual(true);return}
   if(m?.[1]==='monthly'){openItem('monthly');return}
   if(!m||!byID.has(m[1]))return;
   if(dialog.open&&current?.id===m[1]){
     detailTab(m[2]&&current.bundles?.length?'packs':'rules');
     return;
   }
   jump(m[1]);
   if(m[2]&&current.bundles?.length)detailTab('packs');
 }
 window.addEventListener('hashchange',readShared);
 dialog.addEventListener('close',()=>{
   if(!dialog.open&&shared()){
     try{history.replaceState(history.state,'','#calendar')}catch{}
   }
 });
 $('share').onclick=async()=>{
   const entry=current;
   if(!entry?.id)return;
   const url=new URL(location.href);url.search='';
   const packs=$('tabs').querySelector('[data-tab="packs"][aria-pressed="true"]');
   url.hash='calendar/'+entry.id+(packs?'/packs':'');
   try{
     await navigator.clipboard.writeText(url.href);
     if(current===entry&&dialog.open)$('share').textContent='已复制';
   }catch{
     if(current!==entry||!dialog.open)return;
     const input=$('link-fallback');
     input.hidden=false;input.value=url.href;input.focus();input.select();input.setSelectionRange(0,input.value.length);
     $('share').textContent='手动复制';
   }
 };
 function feature(){
 const featured=rows.find(r=>r.kind==='event'&&!r.forecast&&period(r)===0)||rows.find(r=>r.kind==='event'&&period(r)<2);
 $('next').innerHTML=featured?button('data-open="'+featured.id+'"',(featured.forecast?'预计':period(featured)===0?'进行中':'下一场')+'　'+short(featured.begin)+'　'+esc(compact(featured.title))+' <svg viewBox="0 0 24 24"><path d="m9 5 7 7-7 7"/></svg>'):'从开服到现在，查活动与限定礼包';
 }
 function timeKey(){
   const day=now();
   const cn=moment({zone:'北京时间'}).slice(0,10);
   const upcoming=state.agenda==='near'?nearbySchedule(rows).map(x=>x.r.id).join(','):'';
   return day+'|'+cn+'|'+upcoming+'|'+rows.filter(r=>{
       const date=r.zone==='北京时间'?cn:day;
       return r.begin===date||r.end.slice(0,10)===date;
     })
      .map(r=>period(r)).join('');
 }
 let lastKey=timeKey();
 function tick(){
   if(document.hidden||root.hidden)return;
   const key=timeKey();
   if(key===lastKey)return;
   lastKey=key;
   const old=today;today=now();
   if(state.selected===old)state.selected=today;
   if(state.month===old.slice(0,7)&&!state.q&&(!state.selected||state.selected===today)){
     const m=today.slice(0,7);
     if(m>max)appendMonth(m);
     state.month=m;
   }
   const offset=$('list').scrollTop;
   feature();render();$('list').scrollTop=offset;
 }
 function appendMonth(m){
   while(max<m){
     max=monthShift(max,1);
     months.push(max);
     const year=max.slice(0,4);
     if(!years.includes(year)){years.push(year);$('year').add(new Option(year+' 年',year));}
   }
 }
 document.addEventListener('atlas:translated',()=>{
   const offset=$('list').scrollTop;
   feature();render();$('list').scrollTop=offset;
 });
 document.addEventListener('visibilitychange',tick);
 window.addEventListener('pageshow',tick);
 new MutationObserver(tick).observe(root,{attributes:true,attributeFilter:['hidden']});
 setInterval(tick,30000);
 matchMedia('(max-width:650px)').addEventListener('change',render);
 feature();render();readShared();
})();
