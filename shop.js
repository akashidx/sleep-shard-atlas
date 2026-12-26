(() => {
 'use strict';
 // Never treat a cash equivalent as a purchase payable in diamonds.
 function budgetBalance(pack,status,amount){
   if(!Number.isSafeInteger(amount)||amount<0||pack.unit!=='钻石'||
      !Number.isSafeInteger(pack.price)||pack.price<0||
      !['live','monthly','permanent','later'].includes(status))return null;
   return amount-pack.price;
 }
 function byDeadline(a,b){
   const group={live:0,later:1,monthly:2,permanent:2,past:3};
   return group[a.s]-group[b.s]||(a.s==='past'?b.p.endAt.localeCompare(a.p.endAt):a.p.endAt.localeCompare(b.p.endAt));
 }
 // Search is forgiving about accents and kana. Pricing still uses the exact catalog key.
 function searchKey(value){
   return String(value??'').normalize('NFKD').toLowerCase()
    .replace(/([a-z])[\u0300-\u036f]+/gu,'$1').normalize('NFC')
    .replace(/[ァ-ヶ]/gu,c=>String.fromCharCode(c.charCodeAt(0)-96))
    .replaceAll('薰','熏').replace(/[\s·.,!「」:、/－‘’'‐‑–—-]/gu,'');
 }
 function searchRows(rows,query,index){
   const full=searchKey(query);
   if(!full)return rows;
   const tokens=query.trim().split(/\s+/).map(searchKey).filter(Boolean);
   const item=tokens.filter(token=>!/^20\d\d$/.test(token)).join('');
   const matches=[],exact=[],items=[];
   let namedItem=false;
   for(const row of rows){
     const {titles,text,names}=index(row);
     if(titles.includes(full))exact.push(row);
     const isItem=item&&names?.includes(item);
     if(isItem)namedItem=true;
     if(!tokens.every(token=>text.includes(token)))continue;
     matches.push(row);
     if(isItem)items.push(row);
   }
   // A full title identifies its size. "Poké Biscuit" should not match
   // "Pokémon" in a title and "Great Biscuit" elsewhere in the same card.
   return exact.length?exact:namedItem?items:matches;
 }
 function pointBalance(item,amount){
   return Number.isSafeInteger(amount)&&amount>=0&&Number.isSafeInteger(item.price)&&item.price>0
    ?amount-item.price:null;
 }
 if(typeof document==='undefined'&&typeof module==='object'){module.exports={budgetBalance,byDeadline,pointBalance,searchKey,searchRows};return;}
 const M=window.AtlasShopMath,C=window.AtlasShopCatalog,E=window.AtlasShopExchange;
 const prices=M.unitPrices(C.items),bundles=window.AtlasShopBundles(),byId=new Map(bundles.map(p=>[p.id,p]));
 const root=document.getElementById('shop'), $=id=>document.getElementById('sh-'+id);
 const esc=s=>String(s??'').replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;').replaceAll('"','&quot;');
 const n=x=>x==null?'—':x.toLocaleString('zh-CN',x>0&&x<.01?{maximumSignificantDigits:2}:{maximumFractionDigits:2});
 const discount=M.discount;
 const source=(url,title)=>'<a class="sh-source" href="'+esc(url)+'" target="_blank" rel="noopener noreferrer">'+esc(title)+' ↗</a>';
 const options={exclusive:false,cash:null},assess=p=>M.value(p,prices,options);
 const itemNames=new Set(bundles.flatMap(p=>p.items.map(i=>M.key(i.name))));
 const state={page:'packs',filter:'all',sort:'default',q:'',limit:12};
 const modeNames={live:'在售',monthly:'每月限购',later:'预告',past:'已结束',permanent:'常驻'};
 function icon(name,cls='sh-icon'){
   const layers=window.AtlasShopArt[name];
   if(!layers)return '';
   return '<span class="'+cls+(layers.length===2?' sh-paired':'')+'" aria-hidden="true">'+layers.map(src=>
     '<img src="'+esc(src)+'" alt="" loading="lazy" decoding="async">').join('')+'</span>';
 }
 const gem=icon('钻石','sh-gem'),points=icon('睡眠点数','sh-gem');
 const itemLabel=l=>icon(l.name)+'<span class="sh-unit">'+esc(l.name)+' <b>× '+n(l.qty)+'</b></span>';
 function contents(v){
   const group=priced=>v.lines.filter(l=>(l.subtotal!==null)===priced).map(l=>
     '<li>'+itemLabel(l)+'</li>').join('');
   const listed=group(true),extras=group(false);
   return '<div class="sh-items">'+(listed?'<ul aria-label="计入原价">'+listed+'</ul>':'')+
     (extras?'<div class="sh-extra">未计入原价</div><ul aria-label="未计入原价">'+extras+'</ul>':'')+'</div>';
 }
 function delta(v){
   return v.saved===null?'暂无可比价':Math.abs(v.saved)<1e-7?'与单买同价':(v.saved>0?'省 ':'多付 ')+n(Math.abs(v.saved))+' 钻';
 }
 const tone=v=>v.saved===null||Math.abs(v.saved)<1e-7?'same':v.saved<0?'over':'good';
 const displayPrice=(p,v)=>v.cash?(v.reference?'日区参考':'自定换算')+' ≈ '+n(v.paid)+' 钻':v.paid===0?'免费':v.paid===null?esc(p.unit):n(v.paid)+' 钻';
 const formula=v=>v.ratio===null?'暂无可比价':v.paid===0?'免费领取':n(v.paid)+' ÷ '+n(v.total)+' × 10 ≈ '+discount(v.ratio);
 const cashNote=v=>v.reference?'按日区 300 日元折合 150 钻估算。':'按本页输入的当地价格换算。';
 function lines(v){
   return '<div class="sh-lines">'+v.lines.map(l=>'<div class="'+(l.subtotal===null?'sh-none':'')+'"><span class="sh-line-name">'+itemLabel(l)+'</span><span>'+(l.subtotal===null?'不计价':n(l.unit)+' × '+n(l.qty)+' = '+n(l.subtotal)+' 钻')+'</span></div>').join('')+'</div>'+
    (v.lines.some(l=>l.exclusive)?'<p>专属种子'+(options.exclusive?'按 900 钻估价。':'没有单独售价，默认不计。')+'</p>':'')+
    (v.cash?'<p>'+cashNote(v)+'赠送和付费钻石均不属于商店道具，不计入原价。</p>':'');
 }
 // Calendar detail and the price comparison use the same rules and item list.
 function calendarValue(p){
   const v=assess(p);
   return '<details class="sh-inline" data-offer="'+esc(p.id)+'"><summary><b>性价比 '+discount(v.ratio)+'</b><span>'+delta(v)+(v.cash?(v.reference?' · 日区估算':' · 自定'):'')+'　明细</span></summary><div><b>'+formula(v)+'</b>'+lines(v)+'<a href="#shop" data-compare="'+esc(p.id)+'">前往礼包比价 →</a></div></details>';
 }
 function dates(p,s){
   if(s==='monthly')return '每月 1 日 12:00 重置';
   if(s==='permanent')return '常驻商品';
   return s==='live'?'至 '+p.endAt:s==='later'?p.startAt+' 开售':p.start+' 至 '+p.end.slice(p.end.slice(0,4)===p.start.slice(0,4)?5:0);
 }
 function packCard({p,v,s,balance}){
  return '<article class="sh-pack '+tone(v)+'" data-row="'+esc(p.id)+'">'+
   '<div class="sh-dates"><span data-status="'+s+'">'+modeNames[s]+'</span>'+esc(dates(p,s))+'</div>'+
   '<h3>'+esc(p.name)+'</h3>'+
   '<div class="sh-ratio"><div><span>性价比</span><strong>'+discount(v.ratio)+'</strong></div><b>'+delta(v)+'</b></div>'+
   '<div class="sh-values"><span>'+gem+displayPrice(p,v)+'</span><span>原价 '+n(v.total)+' 钻</span></div>'+
  (balance===null?'':'<div class="sh-balance'+(balance<0?' sh-short':'')+'">'+(balance<0?'预算还差':'预算结余')+' <b>'+n(Math.abs(balance))+' 钻</b></div>')+
   contents(v)+
   '<details><summary><span>'+esc(p.limit)+'</span><b>计价明细</b></summary><div class="sh-breakdown"><strong>'+formula(v)+'</strong>'+lines(v)+
    '<p>'+(p.monthly?'每月限购':esc(p.startAt+' 至 '+p.endAt+' · '+p.zone))+'</p>'+
    '<div class="sh-links">'+source(p.source,p.sourceLabel||'查看来源')+'<a href="#calendar/'+esc(p.eventId)+'">日历详情 →</a>'+(v.cash?'<a href="#sh-notes">换算当地价格</a>':'')+'</div></div></details></article>';
 }

 const sets={
   packs:{all:'全部礼包',live:'正在售卖',later:'即将开售',monthly:'每月限购',past:'已结束',cash:'现金搭售',seed:'含技能种子'},
   store:{all:'全部商品',items:'常驻道具',upgrades:'容量扩充',limit:'每月限购',estimate:'仅供估价'},
   exchange:{all:'全部兑换处',regular:'一般兑换处',premium:'进阶兑换处'}
 };
 const sels=opts=>Object.entries(opts).map(([k,v])=>'<option value="'+k+'">'+v+'</option>').join('');
 root.querySelector('.sh-toolbar').insertAdjacentHTML('afterend',
   '<div id="sh-budget"><label for="sh-diamonds">'+gem+'钻石预算</label>'+
   '<input type="number" inputmode="numeric" min="0" step="1" id="sh-diamonds" placeholder="选填" aria-describedby="sh-budget-note">'+
   '<label class="sh-toggle"><input id="sh-within" type="checkbox" disabled>只看预算内</label>'+
   '<p id="sh-budget-note" role="status" hidden></p></div>');
 $('budget').insertAdjacentHTML('afterend',
   '<div id="sh-pt-budget" hidden><label for="sh-points">'+points+'点数预算</label>'+
   '<input type="number" inputmode="numeric" min="0" step="1" id="sh-points" placeholder="选填" aria-describedby="sh-pt-note">'+
   '<label class="sh-toggle"><input id="sh-pt-within" type="checkbox" disabled>只看预算内</label>'+
   '<p id="sh-pt-note" role="status" hidden></p></div>');
 const budgetInput=$('diamonds'),within=$('within'),pointInput=$('points'),pointWithin=$('pt-within');
 function readBudget(exchange=false){
   const budgetInput=exchange?pointInput:$('diamonds'),within=exchange?pointWithin:$('within');
   const note=$(exchange?'pt-note':'budget-note');
   const paused=!exchange&&['past','cash'].includes(state.filter);
   const amount=budgetInput.valueAsNumber;
   const empty=budgetInput.value===''&&!budgetInput.validity.badInput;
   const valid=budgetInput.validity.valid&&Number.isSafeInteger(amount)&&amount>=0;
   budgetInput.setAttribute('aria-invalid',String(!valid&&!empty));
   within.disabled=!valid||paused;
   if(empty)within.checked=false;
   note.hidden=empty;
   note.textContent=empty?'':valid?
     paused?'该分类不使用钻石预算，返回钻石礼包时恢复筛选。':
     exchange?'每项按兑换一次单独试算，请另行确认会员资格、剩余额度和持有上限。':
     '每款按一份单独试算。只比较在售、每月限购和预告的钻石礼包，现金搭售与已结束礼包不计入。':
     '请输入非负整数，预算筛选已暂停。';
   return valid&&!paused?amount:null;
 }
 function setup(){
   const page=state.page;
   $('budget').hidden=page!=='packs';
   $('pt-budget').hidden=page!=='exchange';
   for(const a of root.querySelectorAll('[data-page]'))a.setAttribute('aria-pressed',String(a.dataset.page===page));
   $('filter').innerHTML=sels(sets[page]);
   $('sort').innerHTML=sels(page==='packs'?{default:'在售优先',deadline:'即将下架优先',ratio:'性价比优先',saved:'省钻最多',price:'价格从低到高',date:'最新开售'}:{default:'默认排序',price:'价格从低到高',high:'价格从高到低'});
   $('query').value=state.q;$('filter').value=state.filter;$('sort').value=state.sort;
   $('query').placeholder=page==='packs'?'搜礼包、道具或年份':'搜索道具名称';
 }
 const translated=s=>window.AtlasLocale?.t(s,'events')||s;
 // Keep terms from a previous language searchable after switching languages.
 const records=new WeakMap();
 function index(row){
   const lang=window.AtlasLocale?.lang||'zh-Hans';
   let entry=records.get(row);
   if(!entry){
     const words=row.items?[row.name,...row.items.map(i=>i.name)]:[row.name,...(row.aliases||[]),row.effect,row.notes].filter(Boolean);
     entry={words,langs:new Set(['zh-Hans']),titles:[searchKey(row.name)],names:row.items?words.slice(1).map(searchKey):null,
       text:words.concat(row.start,row.end).map(searchKey).join(' ')};
     records.set(row,entry);
   }
   if(!entry.langs.has(lang)){
     const localized=entry.words.map(word=>searchKey(translated(word)));
     entry.langs.add(lang);
     entry.titles.push(localized[0]);
     if(entry.names)entry.names.push(...localized.slice(1));
     entry.text+=' '+localized.join(' ');
   }
   return entry;
 }
 function cards(){
   const {filter,sort}=state,now=Date.now(),amount=readBudget();
   const ranks={live:0,monthly:1,permanent:1,later:2,past:3};
   const data=searchRows(bundles,state.q,index)
    .map(p=>{const s=M.status(p,now);return {p,v:assess(p),s,balance:budgetBalance(p,s,amount)}})
    .filter(({balance})=>amount===null||!within.checked||(balance!==null&&balance>=0))
    .filter(({p,s,v})=>filter==='all'||s===filter||
      filter==='live'&&['monthly','permanent'].includes(s)||filter==='cash'&&v.cash||filter==='seed'&&p.items.some(i=>i.name.includes('技能种子')));
   const order=(a,b)=>{
     if(sort==='price')return (a.v.paid??Infinity)-(b.v.paid??Infinity);
     if(sort==='ratio')return (a.v.ratio??Infinity)-(b.v.ratio??Infinity);
     if(sort==='saved')return (b.v.saved??-Infinity)-(a.v.saved??-Infinity);
     if(sort==='date')return b.p.startAt.localeCompare(a.p.startAt);
     if(sort==='deadline')return byDeadline(a,b);
     return ranks[a.s]-ranks[b.s]||(a.s==='later'?a.p.startAt.localeCompare(b.p.startAt):b.p.startAt.localeCompare(a.p.startAt));
   };
   data.sort((a,b)=>order(a,b)||ranks[a.s]-ranks[b.s]||b.p.startAt.localeCompare(a.p.startAt));
   const count=data.length,remain=count-state.limit;
   $('count').textContent='共 '+count+' 款礼包 · 北京时间'+(options.exclusive?' · 专属种子计价':'');
   $('more').hidden=remain<=0;
   $('more').textContent='再看 '+Math.min(24,Math.max(0,remain))+' 款（剩余 '+Math.max(0,remain)+' 款）';
   return count?'<div class="sh-cards">'+data.slice(0,state.limit).map(packCard).join('')+'</div>':'';
 }
 function listing(){
   const exchange=state.page==='exchange';
   const amount=exchange?readBudget(true):null;
   const groups=exchange?[['一般兑换处','regular',E.items.filter(x=>x.section==='普通兑换')],['进阶兑换处','premium',E.items.filter(x=>x.section==='高级兑换')]]:
    [['常驻道具','items',C.items.filter(x=>!x.override)],['容量扩充','upgrades',C.upgrades],['仅供礼包估价','estimate',C.items.filter(x=>x.override)]];
   $('more').hidden=true;
   let count=0;
   const html=groups.map(([title,id,items])=>{
     const rows=searchRows(items,state.q,index)
      .filter(i=>(['all',id].includes(state.filter)||state.filter==='limit'&&i.monthlyLimit)
       &&(amount===null||!pointWithin.checked||(pointBalance(i,amount)??-1)>=0));
     if(!rows.length)return '';
     count+=rows.length;
     if(state.sort!=='default')rows.sort((a,b)=>(a.price-b.price)*(state.sort==='high'?-1:1));
     return '<div class="sh-group"><h3>'+title+' <small>'+rows.length+'</small></h3><div class="sh-list">'+rows.map(i=>{
       const unit=i.qty>1&&id==='items'?'每件 '+n(i.price/i.qty)+' 钻':'';
       const desc=i.notes||i.effect||'';
       const related=[i.name,...(i.aliases||[])].find(name=>itemNames.has(M.key(name)));
       const detail=exchange?'':(i.qty>1?' × '+i.qty:'');
       const balance=exchange?pointBalance(i,amount):null;
       return '<div class="sh-item'+(balance===null?'':' sh-budgeted')+'">'+icon(i.name)+'<div><b>'+esc(i.name)+detail+'</b>'+(desc?'<p>'+esc(desc)+'</p>':'')+
         (!exchange&&related?'<button type="button" class="sh-related" data-related="'+esc(related)+'">查相关礼包 →</button>':'')+
         '</div><div class="sh-cost"><b>'+(exchange?points:gem)+n(i.price)+(exchange?' 点':' 钻')+'</b><span>'+esc(unit||i.limit)+'</span>'+(unit?'<span>'+esc(i.limit)+'</span>':'')+'</div>'+
         (balance===null?'':'<div class="sh-balance'+(balance<0?' sh-short':'')+'">'+(balance<0?'预算还差':'预算结余')+' <b>'+n(Math.abs(balance))+' 点</b></div>')+'</div>';
     }).join('')+'</div></div>';
   }).join('');
   $('count').textContent=exchange?'共 '+count+' 条兑换记录':'共 '+count+' 条商品及估价记录';
   if(!count)return '';
   return '<p class="sh-context">'+(exchange?esc(E.access+' '+E.reset):'礼包按单件价计入。扩容和点数兑换不参与折算。')+'</p>'+html;
 }
 function render(){
   const body=state.page==='packs'?cards():listing();
   $('offers').innerHTML=body||'<div class="sh-empty">没有匹配的商品。<button type="button" data-clear>清除筛选</button></div>';
 }
 function refreshCards(){
   const open=new Set(Array.from(root.querySelectorAll('.sh-pack details[open]'),d=>d.closest('article').dataset.row));
   render();
   for(const el of root.querySelectorAll('.sh-pack'))if(open.has(el.dataset.row))el.querySelector('details').open=true;
 }
 budgetInput.addEventListener('input',refreshCards);
 pointInput.addEventListener('input',refreshCards);
 pointWithin.addEventListener('change',refreshCards);
 within.addEventListener('change',()=>{state.limit=12;refreshCards();});
 function show(page='packs',q='',filter='all'){
   Object.assign(state,{page,q,filter,sort:'default',limit:12});
   setup();render();
 }
 function rules(){
   const refs=new Map([...C.sources,...E.sources,
    {name:'官方说明 · 尝鲜搭售包按地区定价',url:'https://www.pokemonsleep.net/zh/news/333730373435313035363132353337383539/'},
    {name:'日区搭售包与钻石标价',url:'https://wikiwiki.jp/poke_sleep/%E3%83%80%E3%82%A4%E3%83%A4'},
    {name:'Game8 · 日区搭售包参考价',url:'https://game8.jp/pokemonsleep/595775'}
   ].map(s=>[s.url,s.name]));
   $('rules').innerHTML='<h3>礼包怎么算？</h3><p>折数 = 实际售价 ÷ 计价道具原价合计 × 10。8 折表示按原价的八成购买，10 折与单买同价。免费礼包单独标明。折数最多显示两位小数，排序使用未舍入的数值。</p>'+
    '<p>只采用综合商店「道具」的常规钻石单价。成组商品先除以每组数量，主技能种子与副技能种子都按 900 钻计。其他道具、赠送和付费钻石只展示数量。历史礼包统一按这份价目表重算。</p>'+
    '<label class="sh-toggle"><input type="checkbox" id="sh-exclusive">专属主技能种子也按 900 钻计入</label><p>专属种子只能用于指定宝可梦，商店没有单独标价，默认不计。</p>'+
    '<h3>现金搭售包</h3><p>尝鲜搭售包各期均以日区 300 日元为参考，按 300 日元购入 150 钻折算。可填写相同币种的当地价格，系统会按「礼包售价 × 购钻数量 ÷ 购钻花费」换算成钻石。此处设置同步到活动日历，仅在当前页面生效。</p>'+
    '<form id="sh-convert"><label>礼包售价<input type="number" required inputmode="decimal" min="0.01" max="100000000" step="0.01" name="cost" value="300"></label><label>购钻花费<input type="number" required inputmode="decimal" min="0.01" max="100000000" step="0.01" name="base" value="300"></label><label>购钻数量<input type="number" required min="1" max="100000000" inputmode="numeric" name="diamonds" value="150"></label><button type="submit">应用换算</button><button type="reset">恢复参考价</button></form><p id="sh-result" role="status"></p>'+
    '<h3>价格与限额</h3><p>商品资料核对至 '+esc(C.asOf)+'，礼包取自站内活动日历，日期按公布的售卖期显示。实际库存、限额与当地售价请以游戏为准。</p><div class="sh-links">'+Array.from(refs,([url,title])=>source(url,title)).join('')+'</div><p class="sh-credit">游戏图标来自 Pokémon Sleep，版权归原权利人所有。专属熏香、种子和活动材料搭配对应宝可梦头像显示。<a href="./shop-image-sources.md" target="_blank" rel="noopener noreferrer">查看图源 ↗</a></p><a class="sh-top" href="#shop">回到商店 ↑</a>';
   $('exclusive').onchange=e=>{options.exclusive=e.target.checked;refresh()};
   const convert=$('convert');
   convert.addEventListener('invalid',()=>{$('result').textContent='礼包售价、购钻花费和购钻数量均需填写有效正数。'},true);
   convert.onsubmit=e=>{
     e.preventDefault();
     const quote=Object.fromEntries(Array.from(new FormData(convert),([k,v])=>[k,Number(v)]));
     if(!M.equivalent(quote))return;
     options.cash=quote;refresh();
   };
   convert.onreset=()=>{options.cash=null;refresh()};
   function refresh(){
     $('result').textContent=(options.cash?'自定价格':'日区参考价')+'折合 '+n(M.equivalent(options.cash||M.cashRef))+' 钻，'+(options.exclusive?'已计入':'未计入')+'专属种子。';
     refreshCards();
     for(const el of document.querySelectorAll('#calendar .sh-inline')){const p=byId.get(el.dataset.offer);if(p)el.outerHTML=calendarValue(p)}
   }
 }
 function toTop(){
   // The clicked result is replaced. Give keyboard users a stable next tab stop.
   root.querySelector('.sh-nav [aria-pressed="true"]')?.focus({preventScroll:true});
   root.querySelector('.sh-nav').scrollIntoView({block:'start',behavior:'instant'});
 }
 root.addEventListener('click',e=>{
   const b=e.target.closest('button');if(!b)return;
   if(b.dataset.page)show(b.dataset.page);
   if(b.id==='sh-reset'||b.hasAttribute('data-clear')){
     if(state.page==='packs'){within.checked=false;budgetInput.value='';}
     if(state.page==='exchange'){pointWithin.checked=false;pointInput.value='';}
     show(state.page);
     if(b.hasAttribute('data-clear'))toTop();
   }
   if(b.id==='sh-more'){
     const old=state.limit;
     const open=[...root.querySelectorAll('.sh-pack details')].map(d=>d.open);
     state.limit+=24;render();
     root.querySelectorAll('.sh-pack details').forEach((d,i)=>{d.open=!!open[i]});
     const row=$('offers').querySelectorAll('article')[old];
     if(row){row.tabIndex=-1;row.focus({preventScroll:true});row.scrollIntoView({block:'start',behavior:'instant'})}
   }
   if(b.dataset.related){
     within.checked=false;show('packs',translated(b.dataset.related));
     toTop();
   }
 });
 for(const key of ['filter','sort'])$(key).onchange=e=>{state[key]=e.target.value;state.limit=12;render()};
 $('query').oninput=e=>{state.q=e.target.value;state.limit=12;render()};
 document.addEventListener('click',e=>{
   const a=e.target.closest('[data-compare]');
   if(!a||e.ctrlKey||e.metaKey||e.shiftKey||e.altKey)return;
   const pack=byId.get(a.dataset.compare);
   if(pack){within.checked=false;show('packs',translated(pack.name));}
 });
 window.AtlasShop={show,calendarValue,icon};
 rules();show();
 let last=Date.now();
 function updateTime(){
   const now=Date.now();
   if(state.page==='packs'&&bundles.some(p=>M.status(p,now)!==M.status(p,last)))refreshCards();
   last=now;
 }
 window.addEventListener('pageshow',updateTime);
 document.addEventListener('atlas:translated',()=>{if(state.q)refreshCards()});
 document.addEventListener('visibilitychange',()=>{if(!document.hidden)updateTime()});
 setInterval(()=>{if(!document.hidden&&!root.hidden)updateTime()},60000);
})();
