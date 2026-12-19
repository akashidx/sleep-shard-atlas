/* shop-catalog.js */
// The General Store lists whole packs. The comparison price per item is price / qty.
(() => {
  'use strict';
  const catalog = 'https://wiki.pokesleep.com/zhs/shop';
  const prices = 'https://wikiwiki.jp/poke_sleep/%E3%82%B7%E3%83%A7%E3%83%83%E3%83%97%E9%96%A2%E9%80%A3';
  const ultra = 'https://www.pokemonsleep.net/zh/news/343431343030363832353337323837363832/';
  const seed = 'https://www.pokemonsleep.net/zh/news/323835323031353733393535353032303831/';
  const nap = 'https://www.pokemonsleep.net/zh/news/343231333934393334303030353137313236/';
  const sources = [
    {name:'官方公告 · 高级沙布蕾每月上限调至 5 个', url:ultra},
    {name:'官方公告 · 综合商店新增主技能种子', url:seed},
    {name:'官方说明 · 午睡放松券与放松组合', url:nap},
    {name:'日文攻略 Wiki · 综合商店标价与组合规格', url:prices},
    {name:'宝睡超级资料站 · 常驻道具与扩容价格', url:catalog}
  ];
  function item(name, price, effect, {qty=1, aliases=[], monthlyLimit=null, source=catalog}={}) {
    return {
      name, price, qty, effect, aliases, source, monthlyLimit,
      limit:monthlyLimit ? `每月 ${monthlyLimit} 个` : '无月限购'
    };
  }
  const items = [
    item('宝可沙布蕾', 180, '友情点数 +1。', {qty:3, aliases:['寶可沙布蕾']}),
    item('超级沙布蕾', 600, '友情点数 +3。', {qty:3, aliases:['超級沙布蕾']}),
    // Ver. 3.8.0 raised the monthly purchase limit from three to five.
    item('高级沙布蕾', 400, '友情点数 +5。', {monthlyLimit:5, source:ultra, aliases:['高級沙布蕾']}),
    item('专注熏香', 150, '下次睡眠研究的研究 EXP 翻倍。', {aliases:['专注薰香','專注薰香']}),
    item('幸运熏香', 150, '下次睡眠研究的梦之碎片翻倍。', {aliases:['幸运薰香','幸運薰香']}),
    item('成长熏香', 200, '下次睡眠研究中，帮手获得的睡眠 EXP 翻倍。', {aliases:['成长薰香','成長薰香']}),
    item('友好熏香', 150, '下次点心时间至少有 1 只宝可梦处于贪吃状态。', {aliases:['友好薰香']}),
    item('好露营券', 500, '租用 7 天好露营组合，提升帮忙速度和锅子容量，额外吸引 1 只贪吃的宝可梦。', {aliases:['好露營券']}),
    item('活力枕头', 60, '为 1 只帮手回复 50 点活力。', {aliases:['活力枕','活力枕頭']}),
    item('帮手哨子', 200, '立即收取全队 3 小时的树果和食材，不发动主技能。', {aliases:['帮手哨','幫手哨子']}),
    item('营地移动券', 150, '移动到另一个已解锁的研究营地。', {aliases:['營地移動券']}),
    item('主技能种子', 900, '使 1 只宝可梦的主技能提升 1 级。', {monthlyLimit:1, source:seed, aliases:['主技能種子']}),
    item('午睡放松券', 700, '在午睡岛租用 7 天放松组合，寄放期间每天额外获得 450 EXP。', {source:nap, aliases:['午睡放鬆券']}),
    // Only the generic seeds have a comparison price. Species-specific seeds
    // have no separate General Store listing, so never match them by prefix.
    {
      name:'副技能种子', price:900, qty:1, override:true, aliases:['副技能種子'],
      effect:'随机强化 1 项已解锁且可以强化的副技能。',
      limit:'仅作估价', notes:'按主技能种子等值估算，综合商店无单独售价。', source:catalog
    }
  ];
  const upgrades = ['宝可梦盒','食材包包','道具包包'].map(name => ({
    name, price:120, qty:20, limit:'可扩至容量上限', source:catalog, aliases:[],
    effect:'永久增加 20 格。'
  }));
  // SleepCalendarData.monthly and .rows own the recurring and dated offers.
  window.AtlasShopCatalog = {asOf:'2026-12-19', items, upgrades, bundles:[], sources};
})();

;
/* shop-exchange.js */
// Only recurring Sleep Point Exchanges. Event currencies have separate inventories.
(() => {
  'use strict';
  const catalog = 'https://wiki.pokesleep.com/zhs/shop';
  const changes = 'https://www.pokemonsleep.net/zh/news/333038303535383239373833373733313835/';
  const expert = 'https://www.pokemonsleep.net/zh/news/323932383238313138343932363433333239/';
  const sources = [
    {name:'官方公告 · 万能糖果与梦之块调价', url:changes},
    {name:'官方说明 · EX券价格与持有上限', url:expert},
    {name:'官方公告 · 一般兑换处新增主技能种子', url:'https://www.pokemonsleep.net/zh/news/323133343236393330383131313432313435/'},
    {name:'宝睡超级资料站 · 商店与每月限购', url:catalog},
    {name:'ポケモンスリープ研究所 · 睡眠点数兑换表', url:'https://pokemon-sleep-lab.com/sleep-point/'}
  ];

  const exchange = section => (name, price, monthlyLimit, source = catalog, notes = '') => ({
    name, price, qty:1, monthlyLimit, limit:`每月 ${monthlyLimit} 次`, section, source, notes
  });
  const regular = exchange('普通兑换');
  const premium = exchange('高级兑换');
  const exNote = '道具包内最多同时持有 2 张。';
  const evolutionItems = [
    '火之石', '水之石', '雷之石', '叶之石', '冰之石', '月之石', '光之石', '暗之石',
    '王者之证', '联系绳', '金属膜', '觉醒之石', '锐利之爪', '浑圆之石'
  ];
  const items = [
    regular('大师沙布蕾', 4000, 1),
    regular('宝可沙布蕾', 150, 30),
    regular('主技能种子', 3600, 1),
    regular('回复薰香', 400, 3),
    regular('活力枕头', 240, 3),
    regular('帮手哨子', 800, 3),
    regular('食材券S', 200, 5),
    regular('食材券M', 600, 3),
    regular('万能糖果S', 140, 15, changes),
    regular('营地移动券', 100, 1),
    regular('EX券', 200, 3, expert, exNote),
    ...evolutionItems.map(name => regular(name, 1400, 5)),
    premium('宝可沙布蕾', 100, 10),
    premium('超级沙布蕾', 400, 5),
    premium('万能糖果M', 500, 3),
    premium('食材券M', 300, 3),
    premium('梦之块M', 600, 1, changes),
    premium('副技能种子', 1400, 1),
    premium('主技能种子', 1800, 1),
    premium('EX券', 100, 1, expert, exNote)
  ];
  window.AtlasShopExchange = {
    asOf:'2026-12-19', items, sources,
    reset:'每月 1 日 09:00 重置，两处限额分开计算。',
    access:'一般兑换处向所有玩家开放。进阶兑换处须持有效的进阶票证。'
  };
})();

;
/* shop-bundles.js */
(() => {
 'use strict';
 // Calendar pack rows are the single source of truth. Other events link back
 // to them via .bundles and must not introduce another copy of the offer.
 function amount(text){
   if(!/^(?:\d+|\d{1,3}(?:,\d{3})+)$/.test(text))return null;
   const n=Number(text.replaceAll(',',''));
   return Number.isSafeInteger(n)?n:null;
 }
 function item(text){
   const match=text.match(/^(.+?)\s*[×xX]\s*([\d,，]+)$/u);
   const qty=match&&amount(match[2].replaceAll('，',','));
   // Retain unfamiliar lines verbatim instead of assuming a quantity of one.
   return qty?{name:match[1],qty}:{name:text,qty:null};
 }
 function parse(pack,row,index){
   const monthly=!row||row.kind==='monthly';
   const eventId=monthly?'monthly':row.id;
   const siblings=monthly?window.SleepCalendarData?.monthly:row.packs;
   const position=index??Math.max(0,siblings?.indexOf(pack)??0);
   const startAt=monthly?'':row.start,endAt=monthly?'':row.end;
   const raw=pack.price?.trim()||'';
   const match=raw.normalize('NFKC').match(/^([\d,]+)\s*(钻石|睡眠点数)$/);
   const price=raw==='免费'?0:match?amount(match[1]):null;
   const unit=raw==='免费'?'钻石':match?match[2]:raw;
   const link=row?.links?.[0];
   return {
     id:eventId+'-'+(position+1),eventId,parentId:row?.parent||'',monthly,
     name:pack.name,start:startAt.slice(0,10),end:endAt.slice(0,10),
     startAt,endAt,zone:monthly?'北京时间':row.zone,
     price,unit,items:pack.items.map(item),limit:pack.limit,
     source:pack.sourceUrl||link?.url||'',sourceLabel:pack.sourceLabel||link?.label||'',
     notes:pack.notes?.join(' ')||row?.note||''
   };
 }
 function bundles(data=window.SleepCalendarData){
   const out=[],seen=new Set();
   for(const row of data?.rows||[]){
     if(row.kind!=='pack'||seen.has(row.id))continue;
     seen.add(row.id);
     row.packs.forEach((pack,i)=>out.push(parse(pack,row,i)));
   }
   data?.monthly?.forEach((pack,i)=>out.push(parse(pack,null,i)));
   return out;
 }
 bundles.parse=parse;
 window.AtlasShopBundles=bundles;
})();

;
/* shop-value.js */
// Normal prices are for the whole listed lot. Never value an exchange-only item in points.
(() => {
 'use strict';
 const key = value => String(value??'').normalize('NFKC').toLowerCase().replaceAll('薰','熏').replace(/[\s·.,!「」:、/－-]/g,'');
 const special = s => /^主技能种子\([^)]+\)$/.test(key(s));
 function unitPrices(items){
   const prices=new Map();
   for(const item of items){
     if(!(Number.isFinite(item.price)&&item.price>0&&Number.isSafeInteger(item.qty)&&item.qty>0))continue;
     for(const name of [item.name,...(item.aliases||[])])prices.set(key(name),item.price/item.qty);
   }
   for(const name of ['主技能种子','副技能种子'])prices.set(name,900);
   return prices;
 }
 // The six regional starter bundles have the same Japanese reference price.
 // The package does not cost diamonds. Never present the equivalent as its actual price.
 const cashRef={cost:300,base:300,diamonds:150};
 function equivalent(quote){
   if(!quote||![quote.cost,quote.base,quote.diamonds].every(n=>Number.isFinite(n)&&n>0&&n<=1e8))return null;
   return quote.cost*quote.diamonds/quote.base;
 }
 function value(pack,prices,options={}){
   const cash=pack.unit==='当地商店定价';
   const reference=cash&&/^尝鲜搭售包\s*vol\.[1-6]$/i.test(pack.name);
   const quote=options.cash??(reference?cashRef:null);
   const paid=cash?equivalent(quote):pack.unit==='钻石'&&Number.isFinite(pack.price)&&pack.price>=0?pack.price:null;
   const lines=pack.items.map(({name,qty})=>{
     const exclusive=special(name);
     const unit=exclusive&&options.exclusive?900:prices.get(key(name))??null;
     return {name,qty,unit,exclusive,subtotal:unit!==null&&Number.isSafeInteger(qty)&&qty>0?unit*qty:null};
   });
   const total=lines.reduce((n,l)=>n+(l.subtotal??0),0);
   const ok=total>0&&paid!==null&&!lines.some(l=>l.unit!==null&&l.subtotal===null);
   return {paid,total,ratio:ok?paid/total:null,saved:ok?total-paid:null,lines,cash,reference:!!(reference&&!options.cash)};
 }
 function status(pack,now=Date.now()){
   if(pack.monthly)return 'monthly';
   if(!pack.startAt||!pack.endAt)return 'permanent';
   const toMs=(s,last)=>Date.parse(s.slice(0,10)+'T'+(s.slice(11,16)||(last?'23:59':'00:00'))+':00'+(pack.zone==='北京时间'?'+08:00':''));
   if(now<toMs(pack.startAt,false))return 'later';
   return now>=toMs(pack.endAt,true)+60000?'past':'live';
 }
 const api={key,special,unitPrices,cashRef,equivalent,value,status};
 if(typeof module!=='undefined'&&module.exports)module.exports=api;
 else window.AtlasShopMath=api;
})();

;
/* shop.js */
(() => {
 'use strict';
 const M=window.AtlasShopMath,C=window.AtlasShopCatalog,E=window.AtlasShopExchange;
 const prices=M.unitPrices(C.items),bundles=window.AtlasShopBundles(),byId=new Map(bundles.map(p=>[p.id,p]));
 const root=document.getElementById('shop'), $=id=>document.getElementById('sh-'+id);
 const esc=s=>String(s??'').replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;').replaceAll('"','&quot;');
 const n=x=>x==null?'—':x.toLocaleString('zh-CN',{maximumFractionDigits:2});
 const pct=x=>x===null?'待换算':x===0?'0%':x<0.0005?'＜0.1%':n(Math.round(1000*x)/10)+'%';
 const source=(url,title)=>'<a class="sh-source" href="'+esc(url)+'" target="_blank" rel="noopener noreferrer">'+esc(title)+' ↗</a>';
 const options={exclusive:false,cash:null},assess=p=>M.value(p,prices,options);
 const itemNames=new Set(bundles.flatMap(p=>p.items.map(i=>M.key(i.name))));
 const state={page:'packs',filter:'all',sort:'default',q:'',limit:12};
 const modeNames={live:'在售',monthly:'每月限购',later:'预告',past:'已结束',permanent:'常驻'};
 const gem='<svg class="sh-gem" aria-hidden="true" viewBox="0 0 26 22"><path fill="#3676e7" d="M0 7 6 0h14l6 7-13 15Z"/><path fill="#86eaff" d="M0 7 6 0h14l6 7Z"/><path fill="#c1faff" d="M8 7 13 0l5 7Z"/><path fill="#59caff" d="M8 7h10l-5 15Z"/></svg>';
 const points='<svg class="sh-gem" aria-hidden="true" viewBox="0 0 26 26"><circle cx="13" cy="13" r="12" fill="#3b6acc"/><path fill="#f4faff" d="M16 3a10 10 0 1 0 6 14A10 10 0 0 1 16 3"/><path fill="#ffed96" d="m18 4 1.4 4 4 1.4-4 1.4-1.4 4-1.4-4-4-1.4 4-1.4Z"/></svg>';
 const designs={
  pillow:'<path fill="#98a4eb" d="M3 10q-1-7 6-4l18 1q7-3 6 4l-1 14q3 7-5 5l-18-1q-9 3-6-5Z"/><path fill="#dadffe" d="M5 11q-1-4 5-3l16 1q6-2 5 3l-2 11q1 5-4 3L9 25q-5 2-4-3Z"/><path fill="#fff" d="M19 11A6 6 0 1 0 24 21Q16 21 19 11"/>',
  whistle:'<path fill="#538db7" d="M6 15 30 5l3 9-9 4a11 11 0 1 1-18-3"/><path fill="#7edce0" d="M6 13 30 3l3 8-10 4A10.5 10.5 0 1 1 6 13"/><circle cx="13" cy="21" r="6" fill="#4b9bad"/><path d="m18 10 6-3" stroke="#365a7a" stroke-width="3"/>',
  gift:'<path fill="#fb927a" d="M5 16h26v16H5z"/><rect x="3" y="11" width="30" height="8" rx="2" fill="#f87569"/><path fill="#ffeb97" d="M15 11h6v21h-6z"/><path stroke="#f5ae39" stroke-width="3.4" fill="none" d="M18 11C.5 13 9-5 18 11c17 2 9-16 0 0Z"/>',
  cookie:'<circle cx="18" cy="19" r="14.5" fill="#bc783e"/><circle cx="18" cy="17" r="14" fill="#f4c574"/><path fill="var(--t)" d="M5 16h26a13 13 0 0 0-26 0"/><path d="M5 17h26" stroke="#844c35" stroke-width="3"/><circle cx="18" cy="17" r="5" fill="#fff6cd" stroke="#95543b" stroke-width="2.2"/>',
  seed:'<path d="M16 15C3 12 5 4 5 4q14-2 13 10Q19 2 32 3q0 10-12 12v4h-4Z" fill="#46b584"/><path d="M18 11Q2 12 6 25q5 11 17 7Q34 28 28 16Q25 11 18 11" fill="var(--t)"/><path d="M10 21q0-4 5-5" stroke="#fff6dc" stroke-width="3" stroke-linecap="round"/>',
  ticket:'<g transform="rotate(-18 18 18)"><path d="M2 8h32v7q-5 3 0 6v7H2v-7q5-3 0-6Z" fill="var(--t)"/><path d="m15 10 2 5 6 1-4 4 1 5-5-3-5 3 1-5-4-4 6-1Z" fill="#fff9d7"/><path d="M26 8v20" stroke="white" stroke-width="1.8" stroke-dasharray="3 2"/></g>',
  incense:'<path d="M14 11Q8 5 15 2M21 11q-4-4 2-7" stroke="#93aed4" stroke-width="2.8" fill="none" stroke-linecap="round"/><rect x="3" y="16" width="30" height="14" rx="7" fill="var(--t)"/><path d="M5 18Q18 5 31 18M10 31h16" stroke="#efb450" stroke-width="3" stroke-linecap="round" fill="#fce0a4"/><circle cx="18" cy="23" r="3" fill="white"/>',
  shard:'<path d="m3 11 11-9 13 4 6 13-9 14-16-3Z" fill="var(--t)"/><path fill="white" opacity=".5" d="m3 11 11-9 13 4-8 9-9 3Z"/>'
 };
 function icon(name,pack=false){
  const shape=pack||/包包|宝可梦盒/.test(name)?'gift':/枕/.test(name)?'pillow':/帮手哨/.test(name)?'whistle':/种子/.test(name)?'seed':/沙布蕾/.test(name)?'cookie':/[薰熏]香/.test(name)?'incense':/券/.test(name)?'ticket':'shard';
  const tone=/副技能|专注|万能|月之|大师/.test(name)?'#9a88e5':/主技能|幸运|雷之/.test(name)?'#ffba35':/高级|成长|叶之|露营/.test(name)?'#38b394':/宝可沙|友好|火之/.test(name)?'#fa7866':'#629bec';
  return '<svg class="sh-icon" aria-hidden="true" viewBox="0 0 36 36" style="--t:'+tone+'">'+designs[shape]+'</svg>';
 }
 function delta(v){
   return v.saved===null?'暂无可比价':Math.abs(v.saved)<1e-7?'与单买同价':(v.saved>0?'省 ':'多付 ')+n(Math.abs(v.saved))+' 钻';
 }
 const tone=v=>v.saved===null||Math.abs(v.saved)<1e-7?'same':v.saved<0?'over':'good';
 const displayPrice=(p,v)=>v.cash?(v.reference?'日区参考':'自定换算')+' ≈ '+n(v.paid)+' 钻':v.paid===0?'免费':v.paid===null?esc(p.unit):n(v.paid)+' 钻';
 const formula=v=>v.ratio===null?'暂无可比价':n(v.paid)+' ÷ '+n(v.total)+' = '+pct(v.ratio);
 const cashNote=v=>v.reference?'按日区 300 日元折合 150 钻估算。':'按本页输入的当地价格换算。';
 function lines(v){
   return '<div class="sh-lines">'+v.lines.map(l=>'<div class="'+(l.subtotal===null?'sh-none':'')+'"><span>'+esc(l.name)+' × '+n(l.qty)+'</span><span>'+(l.subtotal===null?'不计价':n(l.unit)+' × '+n(l.qty)+' = '+n(l.subtotal)+' 钻')+'</span></div>').join('')+'</div>'+
    (v.lines.some(l=>l.exclusive)?'<p>专属种子'+(options.exclusive?'按 900 钻估价。':'没有单独售价，默认不计。')+'</p>':'')+
    (v.cash?'<p>'+cashNote(v)+'赠送和付费钻石均不属于商店道具，不计入原价。</p>':'');
 }
 // Calendar detail and the price comparison use the same rules and item list.
 function calendarValue(p){
   const v=assess(p);
   return '<details class="sh-inline" data-offer="'+esc(p.id)+'"><summary><b>性价比 '+pct(v.ratio)+'</b><span>'+delta(v)+(v.cash?(v.reference?' · 日区估算':' · 自定'):'')+'　明细</span></summary><div><b>'+formula(v)+'</b>'+lines(v)+'<a href="#shop" data-compare="'+esc(p.id)+'">前往礼包比价 →</a></div></details>';
 }
 function dates(p,s){
   if(s==='monthly')return '每月 1 日 12:00 重置';
   if(s==='permanent')return '常驻商品';
   return s==='live'?'至 '+p.endAt:s==='later'?p.startAt+' 开售':p.start+' 至 '+p.end.slice(p.end.slice(0,4)===p.start.slice(0,4)?5:0);
 }
 function packCard({p,v,s}){
  const more=v.lines.filter(x=>x.subtotal===null).length;
  return '<article class="sh-pack '+tone(v)+'" data-row="'+esc(p.id)+'">'+
   '<div class="sh-dates"><span data-status="'+s+'">'+modeNames[s]+'</span>'+esc(dates(p,s))+'</div>'+
   '<h3>'+esc(p.name)+'</h3>'+
   '<div class="sh-ratio"><div><span>性价比</span><strong>'+pct(v.ratio)+'</strong></div><b>'+delta(v)+'</b></div>'+
   '<div class="sh-values"><span>'+gem+displayPrice(p,v)+'</span><span>原价 '+n(v.total)+' 钻</span></div>'+
   '<div class="sh-items">'+v.lines.filter(x=>x.subtotal!==null).map(x=>'<span>'+icon(x.name)+esc(x.name)+' × '+n(x.qty)+'</span>').join('')+(more?'<em>另 '+more+' 项未计价</em>':'')+'</div>'+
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
 function setup(){
   const page=state.page;
   for(const a of root.querySelectorAll('[data-page]'))a.setAttribute('aria-pressed',String(a.dataset.page===page));
   $('filter').innerHTML=sels(sets[page]);
   $('sort').innerHTML=sels(page==='packs'?{default:'在售优先',ratio:'性价比优先',saved:'省钻最多',price:'价格从低到高',date:'最新开售'}:{default:'默认排序',price:'价格从低到高',high:'价格从高到低'});
   $('query').value=state.q;$('filter').value=state.filter;$('sort').value=state.sort;
   $('query').placeholder=page==='packs'?'搜礼包、道具或年份':'搜索道具名称';
 }
 function match(row){
   const text=M.key(row);
   return state.q.trim().split(/\s+/).every(q=>text.includes(M.key(q)));
 }
 function cards(){
   const {filter,sort}=state,now=Date.now();
   const ranks={live:0,monthly:1,permanent:1,later:2,past:3};
   const data=bundles.filter(p=>!state.q||match([p.name,p.start,p.end,...p.items.map(i=>i.name)].join(' ')))
    .map(p=>({p,v:assess(p),s:M.status(p,now)})).filter(({p,s,v})=>filter==='all'||s===filter||
      filter==='live'&&['monthly','permanent'].includes(s)||filter==='cash'&&v.cash||filter==='seed'&&p.items.some(i=>i.name.includes('技能种子')));
   const order=(a,b)=>{
     if(sort==='price')return (a.v.paid??Infinity)-(b.v.paid??Infinity);
     if(sort==='ratio')return (a.v.ratio??Infinity)-(b.v.ratio??Infinity);
     if(sort==='saved')return (b.v.saved??-Infinity)-(a.v.saved??-Infinity);
     if(sort==='date')return b.p.startAt.localeCompare(a.p.startAt);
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
   const groups=exchange?[['一般兑换处','regular',E.items.filter(x=>x.section==='普通兑换')],['进阶兑换处','premium',E.items.filter(x=>x.section==='高级兑换')]]:
    [['常驻道具','items',C.items.filter(x=>!x.override)],['容量扩充','upgrades',C.upgrades],['仅供礼包估价','estimate',C.items.filter(x=>x.override)]];
   $('more').hidden=true;
   let count=0;
   const html=groups.map(([title,id,items])=>{
     const rows=items.filter(i=>(['all',id].includes(state.filter)||state.filter==='limit'&&i.monthlyLimit)&&match([i.name,...(i.aliases||[]),i.effect].join(' ')));
     if(!rows.length)return '';
     count+=rows.length;
     if(state.sort!=='default')rows.sort((a,b)=>(a.price-b.price)*(state.sort==='high'?-1:1));
     return '<div class="sh-group"><h3>'+title+' <small>'+rows.length+'</small></h3><div class="sh-list">'+rows.map(i=>{
       const unit=i.qty>1&&id==='items'?'每件 '+n(i.price/i.qty)+' 钻':'';
       const desc=i.notes||i.effect||'';
       const related=[i.name,...(i.aliases||[])].find(name=>itemNames.has(M.key(name)));
       const detail=exchange?'':(i.qty>1?' × '+i.qty:'');
       return '<div class="sh-item">'+icon(i.name)+'<div><b>'+esc(i.name)+detail+'</b>'+(desc?'<p>'+esc(desc)+'</p>':'')+
         (!exchange&&related?'<button type="button" class="sh-related" data-related="'+esc(related)+'">查相关礼包 →</button>':'')+
         '</div><div class="sh-cost"><b>'+(exchange?points:gem)+n(i.price)+(exchange?' 点':' 钻')+'</b><span>'+esc(unit||i.limit)+'</span>'+(unit?'<span>'+esc(i.limit)+'</span>':'')+'</div></div>';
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
   $('rules').innerHTML='<h3>礼包怎么算？</h3><p>用实际售价除以实用道具的原价之和。80% 表示花原价的八成，超过 100% 表示比单买贵。免费礼包记为 0%。比值按未舍入的数值排序。</p>'+
    '<p>只采用综合商店「道具」的常规钻石单价。成组商品先除以每组数量，主技能种子与副技能种子都按 900 钻计。其他道具、赠送和付费钻石只展示数量。历史礼包统一按这份价目表重算。</p>'+
    '<label class="sh-toggle"><input type="checkbox" id="sh-exclusive">专属主技能种子也按 900 钻计入</label><p>专属种子只能用于指定宝可梦，商店没有单独标价，默认不计。</p>'+
    '<h3>现金搭售包</h3><p>尝鲜搭售包各期均以日区 300 日元为参考，按 300 日元购入 150 钻折算。可填写相同币种的当地价格，系统会按「礼包售价 × 购钻数量 ÷ 购钻花费」换算成钻石。此处设置同步到活动日历，仅在当前页面生效。</p>'+
    '<form id="sh-convert"><label>礼包售价<input type="number" required inputmode="decimal" min="0.01" max="100000000" step="0.01" name="cost" value="300"></label><label>购钻花费<input type="number" required inputmode="decimal" min="0.01" max="100000000" step="0.01" name="base" value="300"></label><label>购钻数量<input type="number" required min="1" max="100000000" inputmode="numeric" name="diamonds" value="150"></label><button type="submit">应用换算</button><button type="reset">恢复参考价</button></form><p id="sh-result" role="status"></p>'+
    '<h3>价格与限额</h3><p>商品资料核对至 '+esc(C.asOf)+'，礼包取自站内活动日历，日期按公布的售卖期显示。实际库存、限额与当地售价请以游戏为准。</p><div class="sh-links">'+Array.from(refs,([url,title])=>source(url,title)).join('')+'</div><a class="sh-top" href="#shop">回到商店 ↑</a>';
   $('exclusive').onchange=e=>{options.exclusive=e.target.checked;refresh()};
   const convert=$('convert');
   convert.onsubmit=e=>{
     e.preventDefault();
     const quote=Object.fromEntries(Array.from(new FormData(convert),([k,v])=>[k,Number(v)]));
     if(!M.equivalent(quote))return;
     options.cash=quote;refresh();
   };
   convert.onreset=()=>{options.cash=null;refresh()};
   function refresh(){
     $('result').textContent=(options.cash?'自定价格':'日区参考价')+'折合 '+n(M.equivalent(options.cash||M.cashRef))+' 钻，'+(options.exclusive?'已计入':'未计入')+'专属种子。';
     const open=Array.from(root.querySelectorAll('.sh-pack details[open]'),d=>d.closest('article').dataset.row);
     render();
     for(const el of root.querySelectorAll('.sh-pack'))if(open.includes(el.dataset.row))el.querySelector('details').open=true;
     for(const el of document.querySelectorAll('#calendar .sh-inline')){const p=byId.get(el.dataset.offer);if(p)el.outerHTML=calendarValue(p)}
   }
 }
 function toTop(){root.querySelector('.sh-nav').scrollIntoView({block:'start',behavior:'instant'})}
 root.addEventListener('click',e=>{
   const b=e.target.closest('button');if(!b)return;
   if(b.dataset.page)show(b.dataset.page);
   if(b.id==='sh-reset'||b.hasAttribute('data-clear'))show(state.page);
   if(b.id==='sh-more'){
     const old=state.limit;
     const open=[...root.querySelectorAll('.sh-pack details')].map(d=>d.open);
     state.limit+=24;render();
     root.querySelectorAll('.sh-pack details').forEach((d,i)=>{d.open=!!open[i]});
     const row=$('offers').querySelectorAll('article')[old];
     if(row){row.tabIndex=-1;row.focus({preventScroll:true});row.scrollIntoView({block:'start',behavior:'instant'})}
   }
   if(b.dataset.related){
     show('packs',b.dataset.related);
     toTop();
   }
 });
 for(const key of ['filter','sort'])$(key).onchange=e=>{state[key]=e.target.value;state.limit=12;render()};
 $('query').oninput=e=>{state.q=e.target.value;state.limit=12;render()};
 document.addEventListener('click',e=>{
   const a=e.target.closest('[data-compare]');
   if(!a||e.ctrlKey||e.metaKey||e.shiftKey||e.altKey)return;
   const pack=byId.get(a.dataset.compare);
   if(pack)show('packs',pack.name);
 });
 window.AtlasShop={show,calendarValue};
 rules();show();
 let last=Date.now();
 function updateTime(){
   const now=Date.now();
   if(state.page==='packs'&&bundles.some(p=>M.status(p,now)!==M.status(p,last)))render();
   last=now;
 }
 window.addEventListener('pageshow',updateTime);
 document.addEventListener('visibilitychange',()=>{if(!document.hidden)updateTime()});
 setInterval(()=>{if(!document.hidden&&!root.hidden)updateTime()},60000);
})();
