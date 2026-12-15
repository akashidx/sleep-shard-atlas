(() => {
 'use strict';
 const root=document.getElementById('calendar'), $=id=>document.getElementById('cal-'+id);
 const {rows,monthly}=window.SleepCalendarData;
 const byID=new Map(rows.map(r=>[r.id,r]));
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
 const today=now();
 const esc=x=>String(x??'').replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;').replaceAll('"','&quot;');
 const normalize=x=>x.toLowerCase().normalize('NFKC').replace(/[\s·.！「」：\-（）、()]/g,'').replace(/薰/g,'熏').replace(/机率/g,'概率');
 const symbols={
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
 const last=rows.map(r=>r.end.slice(0,7)).sort().pop(), min='2023-07', max=last>today.slice(0,7)?last:today.slice(0,7);
 const state={month:today.slice(0,7),filter:'all',selected:'',q:''};
 const allMonths=()=>{let out=[];for(let m=min;m<=max;m=monthShift(m,1))out.push(m);return out};
 const months=allMonths(),years=Array.from(new Set(months.map(m=>m.slice(0,4))));
 const research=new Map();
 for(const r of rows) {
   r.begin=r.start.slice(0,10);
   r.finish=r.kind==='event'&&r.end.endsWith(' 03:59')&&r.end.slice(0,10)>r.begin?shift(r.end,-1):r.end.slice(0,10);
   r.long=r.kind!=='event'&&diff(r.finish,r.begin)>=28;
   research.set(r.id,normalize([r.title,r.start.slice(0,4),r.details?.map(s=>s.items.join(' ')).join(' '),r.packs?.map(s=>s.name+' '+s.items.join(' ')).join(' ')].join(' ')));
 }
 const artNames=[['好眠日','35'],['新月日','491'],['佳节2026','447'],['佳节','471'],['技能周vol.4','58'],['伊布','133'],['万圣','94'],['情人节','700'],['研究！追寻超梦','150'],['发电厂','81'],['宝蓝湖畔','147'],['新年','25'],['春日','152'],['夏日','7'],['周年','151'],['快快长大','172'],['料理周','143'],['树果周','25']];
 const dex=[...window.AtlasDex].sort((a,b)=>b.name.length-a.name.length);
 function portrait(r){
   const species=artNames.find(([phrase])=>r.title.includes(phrase))?.[1]||dex.find(p=>r.title.includes(p.name))?.id;
   const src=window.AtlasArt.pokemon[species];
   return src&&r.kind!=='pack'?'<img alt="" src="'+src+'">':icon(type(r));
 }
 const inPeriod=(r,a,b)=>r.begin<=b&&r.finish>=a;
 const selectedRows=()=>rows.filter(r=>(state.filter==='all'||r.kind===state.filter)&&(!state.q||research.get(r.id).includes(state.q)));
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
 function row(r) {
   const from=(state.q?r.begin.slice(0,4)+'.':'')+short(r.begin);
   const to=r.begin===r.finish?'':' – '+(r.finish.slice(0,4)!==r.begin.slice(0,4)?r.finish.slice(0,4)+'.':'')+short(r.finish);
   const tag=r.kind==='pack'?r.packs.length+' 款礼包':names[r.kind];
   return button('data-open="'+r.id+'" data-tone="'+type(r)+'"', '<span class="ca-icon">'+portrait(r)+'</span><span class="ca-desc"><small>'+from+to+'<i>'+tag+'</i></small><b>'+esc(lunarTitle(r.title))+'</b></span><svg viewBox="0 0 24 24"><path d="m9 5 7 7-7 7"/></svg>','ca-item');
 }
 function renderAgenda(list,first,end){
   const {selected,q}=state;
   let result=list.filter(r=>q||inPeriod(r,selected||first,selected||end));
   const label=selected?short(selected)+' 周'+days[(date(selected).getUTCDay()+6)%7]:q?'全部月份':Number(state.month.slice(5))+' 月日程';
   $('view').innerHTML=label+'<small>'+result.length+'</small>';
   $('reset').hidden=!selected&&!q;
   const liveMonth=!q&&!selected&&first<=today&&today<=end;
   if(q)result.sort((a,b)=>Number(normalize(b.title).includes(q))-Number(normalize(a.title).includes(q))||b.start.localeCompare(a.start));
   else if(liveMonth)result.sort((a,b)=>period(a)-period(b)||(period(a)===3?b.end.localeCompare(a.end):a.start.localeCompare(b.start)));
   else result.sort((a,b)=>Number(a.long)-Number(b.long)||(selected?order.indexOf(a.kind)-order.indexOf(b.kind):a.start.localeCompare(b.start)));
   const box=$('list');
   let prev='';
   box.innerHTML=result.map(r=>{
     let group='';
     if(!q&&!selected){
       group=liveMonth?['进行中','即将开始','长期开放','已结束'][period(r)]:(r.long?'长期开放':'');
     }
     const head=group&&prev!==group?'<h3>'+group+'</h3>':'';
     prev=group;
     return head+row(r);
   }).join('')||'<div class="ca-empty">'+(q?'没有匹配的活动或礼包，试试更短的关键词。':selected?'当天没有收录的日程。':'这个月暂无相符的日程。')+'</div>';
   box.scrollTop=0;
 }
 function render(){
   const {filter,month,selected,q}=state;
   const first=month+'-01',end=shift(monthShift(month,1)+'-01',-1);
   const start=shift(first,-((date(first).getUTCDay()+6)%7));
   const list=selectedRows();
   $('year').value=month.slice(0,4);
   $('month').innerHTML=months.filter(m=>m.startsWith(month.slice(0,4))).map(m=>'<option value="'+m+'">'+Number(m.slice(5))+' 月</option>').join('');
   $('month').value=month;
   root.querySelector('[data-step="-1"]').disabled=month<=min;
   root.querySelector('[data-step="1"]').disabled=month>=max;
   root.querySelectorAll('[data-kind]').forEach(el=>el.setAttribute('aria-pressed',String(el.dataset.kind===filter)));
   root.classList.toggle('ca-results',!!q);
   let grid='';
   const small=isSmall();
   if(!q)for(let week=start;week<=end;week=shift(week,7)){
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
       const attrs='data-open="'+r.id+'" title="'+esc(r.title)+'" aria-label="'+esc(r.title+' '+range(r))+'" data-tone="'+type(r)+'" style="grid-column:'+(l+1)+' / '+(right+2)+';grid-row:'+(2+y)+'"';
       const text=narrow?(l===right?'':compact(r.title).slice(0,3)):right-l>=5?r.title.replace(/vol\./i,' · '):compact(r.title);
       bars+=button(attrs,icon(type(r))+(text?'<span>'+esc(text)+'</span>':''),'ca-bar'+(r.begin<week?' ca-before':'')+(r.finish>finish?' ca-after':'')+(!text?' ca-solo':''));
     }
     for(let i=0;i<7;i++){
       const d=shift(week,i),other=d.slice(0,7)!==month;
       const count=list.filter(r=>inPeriod(r,d,d)).length;
       const cls='ca-cell'+(other?' ca-dim':'')+(d===selected?' ca-pick':'')+(d===today?' ca-today':'');
       const disabled=d.slice(0,7)<min||d.slice(0,7)>max;
       cells+='<div class="'+cls+'" style="grid-column:'+(i+1)+';grid-row:1/-1">'+button('data-day="'+d+'" aria-pressed="'+(d===selected)+'" aria-label="'+d+'，'+count+'项"'+(disabled?' disabled':''),'<span>'+Number(d.slice(8))+'</span>'+(overflow[i]?'<i>+'+overflow[i]+'</i>':''),'ca-date')+'</div>';
     }
     grid+='<div class="ca-week" style="--lanes:'+Math.max(1,lanes.filter(l=>l>=0).length)+'">'+cells+bars+'</div>';
   }
   $('grid').innerHTML=grid;
   renderAgenda(list,first,end);
 }
 const links=arr=>'<div class="ca-sources">'+arr.map(l=>'<a target="_blank" rel="noopener noreferrer" href="'+esc(l.url)+'">'+esc(l.label)+' <svg viewBox="0 0 24 24"><path d="M6 18 18 6M7 6h11v11"/></svg></a>').join('')+'</div>';
 const note=t=>t?'<p class="ca-note">'+esc(t)+'</p>':'';
 const cards=a=>a.map(p=>'<div class="ca-pack"><div><h4>'+esc(p.name)+'</h4><strong>'+esc(p.price)+'</strong></div><small>'+esc(p.limit)+'</small><ul>'+p.items.map(item=>'<li>'+esc(item)+'</li>').join('')+'</ul></div>').join('');
 function packGroup(r,child){
   return '<div class="ca-bundle">'+(child?'<h3>'+esc(r.title)+'</h3><p>'+esc(range(r))+'</p>':'')+cards(r.packs)+note(r.note)+links(r.links)+'</div>';
 }
 const dialog=$('dialog');
 let current;
 function detailTab(tab){
   const r=current;
   $('tabs').querySelectorAll('button').forEach(b=>b.setAttribute('aria-pressed',String(b.dataset.tab===tab)));
   let html='';
   if(r.kind==='monthly'){
     html=note(monthly[0].notes.join(' '))+cards(monthly)+links([{label:monthly[0].sourceLabel,url:monthly[0].sourceUrl},{label:'日文攻略 Wiki',url:monthly[0].secondaryUrl}]);
   }else if(r.kind==='pack'){
     html=(r.parent?button('data-open="'+r.parent+'"',icon('event')+esc(byID.get(r.parent).title)+' · 查看活动','ca-related'):'')+packGroup(r,false);
   }else if(tab==='packs'){
     html=r.bundles.map(k=>packGroup(byID.get(k),true)).join('');
   }else{
     html=links(r.links)+note(r.note)+(r.kind==='event'&&!r.bundles?.length?note('截至资料更新日，暂未查到这场活动的专属礼包公告。'):'')+r.details.map(s=>{
       const text='<ul>'+s.items.map(x=>'<li>'+esc(x)+'</li>').join('')+'</ul>';
       return '<div class="ca-section"><h3>'+esc(s.title)+'</h3>'+text+'</div>';
     }).join('');
   }
   $('content').innerHTML=html;
   $('content').scrollTop=0;
 }
 function openItem(id){
   const r=id==='monthly'?{kind:'monthly',title:'每月限购礼包'}:byID.get(id);
   if(!r)return;
   current=r;
   dialog.dataset.tone=type(r);
   $('category').textContent=r.kind==='monthly'?'商店':(names[r.kind]+'  /  '+r.begin.slice(0,4));
   $('detail-title').textContent=r.title;
   $('time').textContent=r.kind==='monthly'?'每月 1 日 12:00 重置 · 北京时间':range(r);
   const n=r.bundles?.reduce((sum,k)=>sum+byID.get(k).packs.length,0);
   $('tabs').hidden=!n;
   $('tabs').innerHTML=n?button('data-tab="rules"','活动详情')+button('data-tab="packs"',icon('pack')+'相关礼包 · '+n):'';
   detailTab('rules');
   if(!dialog.open)dialog.showModal();
   $('close').focus({preventScroll:true});
 }
 function chooseMonth(m){
   if(m<min||m>max)return;
   state.month=m;state.selected='';render();
 }
 function jump(id){
   const r=byID.get(id);if(!r)return;
   state.filter='all';$('query').value=state.q='';chooseMonth(r.begin.slice(0,7));openItem(id);
 }
 window.openSleepEvent=jump;
 $('filters').innerHTML=Object.keys(names).map(k=>button('data-kind="'+k+'" data-tone="'+k+'"', (k!=='all'?'<i></i>':'')+names[k])).join('');
 $('year').innerHTML=years.map(y=>'<option value="'+y+'">'+y+' 年</option>').join('');
 $('year').onchange=()=>{
   const opts=months.filter(m=>m.startsWith($('year').value)),m=$('year').value+state.month.slice(4);
   chooseMonth(opts.includes(m)?m:m<opts[0]?opts[0]:opts.at(-1));
 };
 $('month').onchange=e=>chooseMonth(e.target.value);
 $('query').oninput=e=>{state.q=normalize(e.target.value);state.selected='';render()};
 root.addEventListener('click',event=>{
   const b=event.target.closest('button')||event.target.closest('.ca-cell')?.querySelector('button');
   if(!b||b.disabled)return;
   const d=b.dataset;
   if(d.step)chooseMonth(monthShift(state.month,Number(d.step)));
   if(d.kind){state.filter=d.kind;state.selected='';render()}
   if(d.day){
     state.month=d.day.slice(0,7);state.selected=state.selected===d.day?'':d.day;render();
     if(matchMedia('(max-width:850px)').matches&&state.selected)$('view').closest('aside').scrollIntoView({block:'start'});
   }
   if(b.id==='cal-now'){
     state.filter='all';state.month=now().slice(0,7);state.selected=now();render();
   }
   if(b.id==='cal-reset'){
     $('query').value=state.q=state.selected='';render();
     if(matchMedia('(max-width:850px)').matches)root.querySelector('.cal-month').scrollIntoView({block:'start'});
   }
   if(b.id==='cal-regular'||b.id==='cal-monthly')openItem('monthly');
   if(d.open)openItem(d.open);
   if(d.tab)detailTab(d.tab);
   if(b.id==='cal-close')dialog.close();
 });
 dialog.addEventListener('click',e=>{
   if(e.target!==dialog)return;
   const b=dialog.getBoundingClientRect();
   if(e.clientX<b.left||e.clientX>b.right||e.clientY<b.top||e.clientY>b.bottom)dialog.close();
 });
 const featured=rows.find(r=>r.kind==='event'&&r.finish>=today);
 $('next').innerHTML=featured?button('data-open="'+featured.id+'"',(featured.begin<=today?'进行中':'下一场')+'　'+short(featured.begin)+'　'+esc(compact(featured.title))+' <svg viewBox="0 0 24 24"><path d="m9 5 7 7-7 7"/></svg>'):'从开服到现在，查活动与限定礼包';
 matchMedia('(max-width:650px)').addEventListener('change',render);
 render();
})();
