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
   const siblings=monthly?(window.AtlasOfferData||window.SleepCalendarData)?.monthly:row.packs;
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
 function bundles(data=window.AtlasOfferData||window.SleepCalendarData){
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
 // Ratios stay unrounded until display. In Chinese, paying 80% is 8 折.
 function discount(ratio){
   if(!Number.isFinite(ratio)||ratio<0)return '待换算';
   if(ratio===0)return '免费';
   if(ratio<.0005)return '低于 0.01 折';
   const units=Math.round((ratio+Number.EPSILON)*1000)/100;
   return units.toLocaleString('zh-CN',{maximumFractionDigits:2})+' 折';
 }
 const api={key,special,unitPrices,cashRef,equivalent,value,status,discount};
 if(typeof module!=='undefined'&&module.exports)module.exports=api;
 else window.AtlasShopMath=api;
})();

;
/* shop-art.js */
// Pokemon Sleep item images. Second layers are species portraits from the dex.
// See shop-image-sources.md for the asset index.
window.AtlasShopArt={
  "EX券":["./assets/shop/item-104.webp"],
  "万能糖果L":["./assets/shop/item-14.webp"],
  "万能糖果M":["./assets/shop/item-13.webp"],
  "万能糖果S":["./assets/shop/item-12.webp"],
  "专注熏香":["./assets/shop/item-1.webp"],
  "专用主技能种子":["./assets/shop/item-115.webp"],
  "主技能种子":["./assets/shop/item-32.webp"],
  "主技能种子（卡蒂狗）":["./assets/shop/item-115.webp","./assets/e2/e2d7956e7369d4263a4e.webp"],
  "主技能种子（哎呀球菇）":["./assets/shop/item-115.webp","./assets/f4/f4d05c8acbc4adfbfcdd.webp"],
  "主技能种子（小锻匠）":["./assets/shop/item-115.webp","./assets/f3/f3d396968464f1347abd.webp"],
  "主技能种子（摔角鹰人）":["./assets/shop/item-115.webp","./assets/51/51e1c2ed6f782991d806.webp"],
  "主技能种子（木棉球）":["./assets/shop/item-115.webp","./assets/6e/6ec0b2d8e95d36538fe3.webp"],
  "主技能种子（梦妖）":["./assets/shop/item-115.webp","./assets/e7/e76d24bea8f4565703ae.webp"],
  "主技能种子（超梦）":["./assets/shop/item-115.webp","./assets/31/31d08e812226f664a9dc.webp"],
  "主技能种子（雪吞虫）":["./assets/shop/item-115.webp","./assets/shop/head-872.png"],
  "乌波的熏香":["./assets/shop/vessel-water.png","./assets/dd/dddd484f7df94680222c.webp"],
  "乌波（帕底亚的样子）的熏香":["./assets/shop/vessel-poison.png","./assets/15/15adc0e22cfbd8870751.webp"],
  "付费钻石":["./assets/shop/diamond.png"],
  "伊布的熏香":["./assets/shop/vessel-normal.png","./assets/eb/eb2fa6d86c5ea0fe2d5d.webp"],
  "伊布的糖果":["./assets/shop/eeveecandy.png"],
  "伊布（佳节）的熏香":["./assets/shop/vessel-normal.png","./assets/01/01ca9436bd90c1cf32c1.webp"],
  "光之石":["./assets/shop/item-28.webp"],
  "克雷色利亚的糖果":["./assets/shop/cresseliacandy.png"],
  "克雷色利亚的羽绒":["./assets/shop/item-100.webp","./assets/db/db15f32b9cb30787ba63.webp"],
  "六尾的熏香":["./assets/shop/vessel-fire.png","./assets/1b/1b1f8ec5c7f54acb848a.webp"],
  "六尾（阿罗拉的样子）的熏香":["./assets/shop/vessel-ice.png","./assets/72/726b7021f9b8a114c03e.webp"],
  "冰之石":["./assets/shop/item-26.webp"],
  "凯罗斯的熏香":["./assets/shop/vessel-bug.png","./assets/bf/bf8bf215858f6eaee2c1.webp"],
  "利欧路（佳节）的熏香":["./assets/shop/vessel-fighting.png","./assets/shop/head-447-holiday.png"],
  "副技能种子":["./assets/shop/item-33.webp"],
  "午睡放松券":["./assets/shop/item-114.webp"],
  "南瓜精的熏香":["./assets/shop/vessel-ghost.png","./assets/54/5454e1e578c8016ac850.webp"],
  "南瓜精的糖果":["./assets/shop/pumpkaboocandy.png"],
  "卡蒂狗的熏香":["./assets/shop/vessel-fire.png","./assets/e2/e2d7956e7369d4263a4e.webp"],
  "卡蒂狗的糖果":["./assets/shop/growlithecandy.png"],
  "卡蒂狗（洗翠的样子）的熏香":["./assets/shop/vessel-rock.png","./assets/4b/4bffcc3fb68c7de3dded.webp"],
  "友好熏香":["./assets/shop/item-34.webp"],
  "古月鸟的熏香":["./assets/shop/vessel-flying.png","./assets/7a/7ac0962ea35ee3fefbfc.webp"],
  "可可多拉的熏香":["./assets/shop/vessel-steel.png","./assets/29/29266e680d00d015612f.webp"],
  "可可多拉的糖果":["./assets/shop/aroncandy.png"],
  "叶之石":["./assets/shop/item-25.webp"],
  "吉利蛋的糖果":["./assets/shop/chanseycandy.png"],
  "呆呆兽的熏香":["./assets/shop/vessel-water.png","./assets/04/0400be48d131cd160ecf.webp"],
  "呆火鳄的熏香":["./assets/shop/vessel-fire.png","./assets/54/54c5db39ab6a1cd6c308.webp"],
  "呆火鳄的糖果":["./assets/shop/fuecococandy.png"],
  "咚咚鼠的熏香":["./assets/shop/vessel-electric.png","./assets/58/58c201142faac47350c4.webp"],
  "咩利羊的熏香":["./assets/shop/vessel-electric.png","./assets/fb/fb66634d12f113466c8b.webp"],
  "哎呀球菇的熏香":["./assets/shop/vessel-poison.png","./assets/f4/f4d05c8acbc4adfbfcdd.webp"],
  "哎呀球菇的糖果":["./assets/shop/foonguscandy.png"],
  "嗡蝠的熏香":["./assets/shop/vessel-dragon.png","./assets/f5/f51ccc6990c4ce5b4947.webp"],
  "嗡蝠的糖果":["./assets/shop/noibatcandy.png"],
  "回复熏香":["./assets/shop/item-4.webp"],
  "回复薰香":["./assets/shop/item-4.webp"],
  "壶壶的熏香":["./assets/shop/vessel-bug.png","./assets/60/60b4f70b0d7ce7f5eb23.webp"],
  "壶壶的糖果":["./assets/shop/shucklecandy.png"],
  "大嘴娃的熏香":["./assets/shop/vessel-steel.png","./assets/a1/a1165357a3e378010422.webp"],
  "大嘴娃的糖果":["./assets/shop/mawilecandy.png"],
  "大师沙布蕾":["./assets/shop/item-11.webp"],
  "大葱鸭的熏香":["./assets/shop/vessel-flying.png","./assets/84/84a7be1baecc1db80f56.webp"],
  "大葱鸭的糖果":["./assets/shop/farfetchd-candy.png"],
  "大颚蚁的熏香":["./assets/shop/vessel-ground.png","./assets/fd/fd0f246beedba1fabde7.webp"],
  "大颚蚁的糖果":["./assets/shop/trapinchcandy.png"],
  "天然雀的熏香":["./assets/shop/vessel-psychic.png","./assets/17/17e4427800a570a844a0.webp"],
  "天然雀的糖果":["./assets/shop/natucandy.png"],
  "奖励钻石":["./assets/shop/diamond.png"],
  "好露营券":["./assets/shop/item-8.webp"],
  "妙蛙种子的熏香":["./assets/shop/vessel-grass.png","./assets/1f/1fb38e5fcc3abff3b02a.webp"],
  "宝可梦的掉落物":["./assets/shop/item-105.webp"],
  "宝可梦盒":["./assets/shop/box.png"],
  "宝可沙布蕾":["./assets/shop/item-9.webp"],
  "宝宝暴龙的熏香":["./assets/shop/vessel-rock.png","./assets/01/0112445490408120d37d.webp"],
  "宝宝暴龙的糖果":["./assets/shop/tyruntcandy.png"],
  "宝贝龙的熏香":["./assets/shop/vessel-dragon.png","./assets/98/98894681874eab62c908.webp"],
  "宝贝龙的糖果":["./assets/shop/bagoncandy.png"],
  "小果然的熏香":["./assets/shop/vessel-psychic.png","./assets/ee/eebd6ae8fd7c61e88cb2.webp"],
  "小火焰猴的熏香":["./assets/shop/vessel-fire.png","./assets/8d/8d8899776f3ff5058612.webp"],
  "小火焰猴的糖果":["./assets/shop/chimcharcandy.png"],
  "小火龙的熏香":["./assets/shop/vessel-fire.png","./assets/34/344d556aba237159e3f9.webp"],
  "小猫怪的熏香":["./assets/shop/vessel-electric.png","./assets/56/569fdc8411bdaa2d965f.webp"],
  "小猫怪的糖果":["./assets/shop/shinxcandy.png"],
  "小福蛋的熏香":["./assets/shop/vessel-normal.png","./assets/d0/d096b0e1c9e489e73949.webp"],
  "小锯鳄的熏香":["./assets/shop/vessel-water.png","./assets/b1/b1880e0deb82c28c7d20.webp"],
  "小锻匠的熏香":["./assets/shop/vessel-fairy.png","./assets/f3/f3d396968464f1347abd.webp"],
  "小锻匠的糖果":["./assets/shop/tinkatinkcandy.png"],
  "布拨的熏香":["./assets/shop/vessel-electric.png","./assets/85/8507e48391576b414360.webp"],
  "帮手哨":["./assets/shop/item-6.webp"],
  "帮手哨子":["./assets/shop/item-6.webp"],
  "幸运熏香":["./assets/shop/item-2.webp"],
  "幽灵属性的糖果M":["./assets/shop/item-69.webp"],
  "幽灵属性的糖果S":["./assets/shop/item-51.webp"],
  "强颚鸡母虫的熏香":["./assets/shop/vessel-bug.png","./assets/13/13f88f3b424877d5d5c4.webp"],
  "强颚鸡母虫的糖果":["./assets/shop/grubbincandy.png"],
  "怨影娃娃的熏香":["./assets/shop/vessel-ghost.png","./assets/c4/c47ba857be93c4dc95ee.webp"],
  "成长熏香":["./assets/shop/item-3.webp"],
  "托戈德玛尔的熏香":["./assets/shop/vessel-steel.png","./assets/30/304ceb63efc581e62627.webp"],
  "拉帝亚斯的糖果":["./assets/shop/latiascandy.png"],
  "拉帝亚斯的羽绒":["./assets/shop/item-111.webp","./assets/38/38c930e2e2f3d598d8d6.webp"],
  "拉帝欧斯的糖果":["./assets/shop/latioscandy.png"],
  "拉帝欧斯的羽绒":["./assets/shop/item-113.webp","./assets/b4/b4ff0790ab2fda8bf858.webp"],
  "拉鲁拉丝的熏香":["./assets/shop/vessel-psychic.png","./assets/a2/a2394471d2f32025c4ae.webp"],
  "拉鲁拉丝的糖果":["./assets/shop/raltscandy.png"],
  "摔角鹰人的熏香":["./assets/shop/vessel-flying.png","./assets/51/51e1c2ed6f782991d806.webp"],
  "摔角鹰人的糖果":["./assets/shop/hawluchacandy.png"],
  "新叶喵的熏香":["./assets/shop/vessel-grass.png","./assets/47/47885709ce847dbe22e2.webp"],
  "新叶喵的糖果":["./assets/shop/sprigatitocandy.png"],
  "日之石":["./assets/shop/sun-stone.png"],
  "暗之石":["./assets/shop/item-102.webp"],
  "月之石":["./assets/shop/item-27.webp"],
  "木守宫的熏香":["./assets/shop/vessel-grass.png","./assets/dd/dd2cd1821b7033af51d8.webp"],
  "木守宫的糖果":["./assets/shop/treeckocandy.png"],
  "木棉球的熏香":["./assets/shop/vessel-fairy.png","./assets/6e/6ec0b2d8e95d36538fe3.webp"],
  "木棉球的糖果":["./assets/shop/cottoneecandy.png"],
  "杰尼龟的熏香":["./assets/shop/vessel-water.png","./assets/27/27e504015a322a51e0f6.webp"],
  "梦之块L":["./assets/shop/item-20.webp"],
  "梦之块M":["./assets/shop/item-19.webp"],
  "梦之块S":["./assets/shop/item-18.webp"],
  "梦妖的熏香":["./assets/shop/vessel-ghost.png","./assets/e7/e76d24bea8f4565703ae.webp"],
  "梦妖的糖果":["./assets/shop/misdreavuscandy.png"],
  "梦幻的糖果":["./assets/shop/mewcandy.png"],
  "正电拍拍的熏香":["./assets/shop/vessel-electric.png","./assets/5d/5dc66f218df6faa8be9d.webp"],
  "正电拍拍的糖果":["./assets/shop/pluslecandy.png"],
  "毒电婴的熏香":["./assets/shop/vessel-poison.png","./assets/c3/c38d58454a6e1db43038.webp"],
  "毒电婴的糖果":["./assets/shop/toxelcandy.png"],
  "毛头小鹰的熏香":["./assets/shop/vessel-flying.png","./assets/62/62c7bdc1b737b29dc0ac.webp"],
  "水之石":["./assets/shop/item-23.webp"],
  "水君的糖果":["./assets/shop/suicunecandy.png"],
  "水君的鬃毛":["./assets/shop/item-96.webp","./assets/c3/c3585d8153e0abce2048.webp"],
  "水属性的糖果M":["./assets/shop/item-58.webp"],
  "水属性的糖果S":["./assets/shop/item-40.webp"],
  "水跃鱼的熏香":["./assets/shop/vessel-water.png","./assets/18/18d183ce6a81934ec015.webp"],
  "水跃鱼的糖果":["./assets/shop/mudkipcandy.png"],
  "波加曼的熏香":["./assets/shop/vessel-water.png","./assets/e3/e399dd11d8e98077f6e7.webp"],
  "波加曼的糖果":["./assets/shop/piplupcandy.png"],
  "活力枕":["./assets/shop/item-5.webp"],
  "活力枕头":["./assets/shop/item-5.webp"],
  "浑圆之石":["./assets/shop/item-30.webp"],
  "海豹球（佳节）的熏香":["./assets/shop/vessel-ice.png","./assets/73/73916e86b39a0c643315.webp"],
  "润水鸭的熏香":["./assets/shop/vessel-water.png","./assets/12/12cda656a01d0b6fa7f3.webp"],
  "润水鸭的糖果":["./assets/shop/quaxlycandy.png"],
  "火之石":["./assets/shop/item-22.webp"],
  "火属性的糖果M":["./assets/shop/item-57.webp"],
  "火属性的糖果S":["./assets/shop/item-39.webp"],
  "火球鼠的熏香":["./assets/shop/vessel-fire.png","./assets/24/2447cb228b696244204e.webp"],
  "火稚鸡的熏香":["./assets/shop/vessel-fire.png","./assets/b3/b35b5f3535f07c4809a3.webp"],
  "火稚鸡的糖果":["./assets/shop/torchiccandy.png"],
  "炎帝的糖果":["./assets/shop/enteicandy.png"],
  "炎帝的鬃毛":["./assets/shop/item-93.webp","./assets/c3/c33a5fef16258bea786f.webp"],
  "狃拉的熏香":["./assets/shop/vessel-dark.png","./assets/97/9708958dc8ef8c310d5c.webp"],
  "狃拉的糖果":["./assets/shop/sneaselcandy.png"],
  "王者之证":["./assets/shop/item-31.webp"],
  "电属性的糖果M":["./assets/shop/item-59.webp"],
  "百变怪的熏香":["./assets/shop/vessel-normal.png","./assets/1e/1e7dcd55feb9ceac3547.webp"],
  "皮丘的熏香":["./assets/shop/vessel-electric.png","./assets/e1/e1e2a3c87e8ba0af0b0b.webp"],
  "皮卡丘（佳节）的熏香":["./assets/shop/vessel-electric.png","./assets/08/083b7cb220d7fa332616.webp"],
  "皮卡丘（船长）的熏香":["./assets/shop/vessel-electric.png","./assets/75/7512c7b915e80de55bc2.webp"],
  "睡眠点数":["./assets/shop/sleep-points.png"],
  "石居蟹的熏香":["./assets/shop/vessel-bug.png","./assets/33/3312c03933cba4e04a81.webp"],
  "石居蟹的糖果":["./assets/shop/dwebblecandy.png"],
  "穿山鼠的熏香":["./assets/shop/vessel-ground.png","./assets/6d/6dc524c1581c48edbf32.webp"],
  "穿山鼠的糖果":["./assets/shop/sandshrewcandy.png"],
  "童偶熊的熏香":["./assets/shop/vessel-fighting.png","./assets/e0/e05efb2d1035e44267d3.webp"],
  "童偶熊的糖果":["./assets/shop/stuffulcandy.png"],
  "老翁龙的熏香":["./assets/shop/vessel-dragon.png","./assets/b8/b8ab62f1ae122396c3aa.webp"],
  "老翁龙的糖果":["./assets/shop/drampacandy.png"],
  "联系绳":["./assets/shop/item-21.webp"],
  "胖丁的熏香":["./assets/shop/vessel-fairy.png","./assets/32/325a5e6653d189db02f0.webp"],
  "花岩怪的熏香":["./assets/shop/vessel-dark.png","./assets/1f/1f1d4f047eb5e857376c.webp"],
  "花岩怪的糖果":["./assets/shop/spiritombcandy.png"],
  "花疗环环的熏香":["./assets/shop/vessel-fairy.png","./assets/f0/f0a6e4a599cb795f8330.webp"],
  "花疗环环的糖果":["./assets/shop/comfeycandy.png"],
  "草苗龟的熏香":["./assets/shop/vessel-grass.png","./assets/43/43407397a3174d83967c.webp"],
  "草苗龟的糖果":["./assets/shop/turtwigcandy.png"],
  "菊草叶的熏香":["./assets/shop/vessel-grass.png","./assets/07/07d892be3f86716ee77e.webp"],
  "萌虻的熏香":["./assets/shop/vessel-fairy.png","./assets/15/1543f9bd304785dd32c1.webp"],
  "萌虻的糖果":["./assets/shop/cutieflycandy.png"],
  "营地移动券":["./assets/shop/item-7.webp"],
  "虫属性的糖果M":["./assets/shop/item-67.webp"],
  "觉醒之石":["./assets/shop/item-35.webp"],
  "谜拟Q的熏香":["./assets/shop/vessel-ghost.png","./assets/66/66fd6772eabd3705edb5.webp"],
  "负电拍拍的熏香":["./assets/shop/vessel-electric.png","./assets/2a/2ae462dd159cf72bd599.webp"],
  "负电拍拍的糖果":["./assets/shop/minuncandy.png"],
  "赫拉克罗斯的熏香":["./assets/shop/vessel-bug.png","./assets/85/85e2bebcc5d7469995a4.webp"],
  "走鲸的熏香":["./assets/shop/vessel-ice.png","./assets/db/dbf1a3524f61820ab02e.webp"],
  "超梦的基因":["./assets/shop/item-118.webp","./assets/31/31d08e812226f664a9dc.webp"],
  "超梦的糖果":["./assets/shop/mewtwocandy.png"],
  "超级沙布蕾":["./assets/shop/item-10.webp"],
  "超能力属性的糖果M":["./assets/shop/item-66.webp"],
  "超能力属性的糖果S":["./assets/shop/item-48.webp"],
  "迷你龙的熏香":["./assets/shop/vessel-dragon.png","./assets/f4/f42c2cab7a7d11728599.webp"],
  "迷你龙的糖果":["./assets/shop/dratinicandy.png"],
  "道具包包":["./assets/shop/item-bag.png"],
  "金属膜":["./assets/shop/item-29.webp"],
  "钻石":["./assets/shop/diamond.png"],
  "锐利之爪":["./assets/shop/item-97.webp"],
  "阿勃梭鲁的熏香":["./assets/shop/vessel-dark.png","./assets/fd/fd6f13b5d09bb02693ad.webp"],
  "雪吞虫的熏香":["./assets/shop/vessel-ice.png","./assets/shop/head-872.png"],
  "雪吞虫的糖果":["./assets/shop/snomcandy.png"],
  "雷之石":["./assets/shop/item-24.webp"],
  "雷公的糖果":["./assets/shop/raikoucandy.png"],
  "雷公的鬃毛":["./assets/shop/item-36.webp","./assets/14/142a98e0828850caef25.webp"],
  "飘飘球的熏香":["./assets/shop/vessel-ghost.png","./assets/a6/a6848ab41851a6b0ad18.webp"],
  "飘飘球的糖果":["./assets/shop/driflooncandy.png"],
  "飞行属性的糖果M":["./assets/shop/item-65.webp"],
  "飞行属性的糖果S":["./assets/shop/item-47.webp"],
  "食材券L":["./assets/shop/item-17.webp"],
  "食材券M":["./assets/shop/item-16.webp"],
  "食材券S":["./assets/shop/item-15.webp"],
  "食材包包":["./assets/shop/food-bag.png"],
  "食梦梦的熏香":["./assets/shop/vessel-psychic.png","./assets/1d/1d680e094ab218adba93.webp"],
  "高级沙布蕾":["./assets/shop/item-94.webp"],
  "鬼斯的熏香":["./assets/shop/vessel-ghost.png","./assets/e3/e36b0027fb50f5054db2.webp"],
  "魔尼尼的熏香":["./assets/shop/vessel-psychic.png","./assets/ac/acc2fcafdfb157418adb.webp"],
  "黑暗鸦的熏香":["./assets/shop/vessel-dark.png","./assets/09/0966a04d4df2f1449f72.webp"],
  "黑暗鸦的糖果":["./assets/shop/murkrowcandy.png"],
  "龙属性的糖果M":["./assets/shop/item-70.webp"],
  "龙属性的糖果S":["./assets/shop/item-52.webp"]
};

;
/* shop.js */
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

;
/* seasonal-shop.js */
// Dream Coins are a separate currency. Never enter them in the diamond ledger.
// Public price reference: https://www.serebii.net/pokemonsleep/events/newyears2027.shtml
((w)=>{
 'use strict';
 // [item, coins per item, regular stock, promotional price, extra stock from Jan 4]
 const goods=[
   ['主技能种子',300,1],['宝可沙布蕾',20,7,15,3],['超级沙布蕾',60,5],
   ['万能糖果S',12,10,10,5],['友好熏香',45,3,35,1],['成长熏香',60,3,50,1],
   ['专注熏香',45,3,35,1],['梦之块S',10,5],['食材券S',15,5],
   ['草苗龟的糖果',5,999],['小火焰猴的糖果',5,999],['波加曼的糖果',5,999]
 ];
 const qty=(n,max)=>Math.min(max,Math.max(0,Math.floor(Number(n)||0)));
 const limit=(row,promo)=>row[2]+(promo&&row[4]||0);
 function budget(coins,counts,promo){
   let cost=0,saved=0;
   const amounts=goods.map((row,i)=>{
     const n=qty(counts[i],limit(row,promo)),deal=promo?Math.min(row[4]||0,n):0;
     cost+=n*row[1];
     if(deal)saved+=deal*(row[1]-row[3]);
     return n;
   });
   cost-=saved;
   return {amounts,cost,saved,left:qty(coins,999999)-cost};
 }
 // Marginal shard costs rise each day. Fill every day's first use before any second use.
 // Historical costs: https://game8.jp/pokemonsleep/614009
 const costs=[1000,5000,15000,40000];
 function cram(candy,shards,first=4,used=0){
   const from=Math.max(4,qty(first,10)),skip=qty(used,4);
   const uses=Array(11-from).fill(0);
   let spend=0,total=0;
   for(let i=0;i<costs.length;i++){
     for(let d=0;d<uses.length;d++){
       if(!d&&i<skip)continue;
       if((total+1)*40>qty(candy,999999)||spend+costs[i]>qty(shards,99999999))break;
       spend+=costs[i];uses[d]++;total++;
     }
   }
   return {uses,spend,total,candy:total*40};
 }
 if(!w){module.exports={goods,budget,cram};return}
 const root=document.getElementById('sh-dream-body');
 if(!root)return;
 const t=k=>w.AtlasLocale.t(k,'events'),find=k=>root.querySelector('[data-coin="'+k+'"]');
 let phase=w.AtlasSeason.at(),promo=phase.day>='2027-01-04',coins=0,counts=[],manual=false;
 const machine=document.getElementById('sh-cram-body');
 const plan={candy:560,shards:42000,used:0};
 const firstDay=()=>phase.week===2?Number(phase.day.slice(-2)):4;
 function estimate(){
   const from=firstDay(),v=cram(plan.candy,plan.shards,from,plan.used);
   const el=machine.querySelector('output');
   el.innerHTML='<span>'+t('可扭次数')+'<b>'+v.total+'</b></span><span>'+t('消耗糖果')+'<b>'+v.candy+'</b></span><span>'+t('消耗碎片')+'<b>'+v.spend.toLocaleString(w.AtlasLocale.lang)+'</b></span>';
   machine.querySelector('.cram-days').innerHTML=v.uses.map((n,i)=>'<span>1/'+(i+from)+'<b>× '+n+'</b></span>').join('');
 }
 function drawCram(){
   if(!machine)return;
   const field=(key,name,max)=>'<label>'+t(name)+'<input data-cram="'+key+'" type="number" inputmode="numeric" min="0" max="'+max+'" value="'+plan[key]+'"></label>';
   const title=phase.week===2?'第 2 周':phase.day<'2027-01-04'?'尚未开始':'已结束';
   machine.innerHTML='<div class="coin-top"><b>'+t(title)+'</b><span>2027/1/4 04:00 – 1/11 03:59</span><a href="#calendar/n472178653577347077">'+t('活动规则')+' ↗</a></div>'+
     '<p>'+t('每次投入 40 颗糖果，随机得到 1 颗属性糖果 M，漂亮成功时为 2 颗。每天最多 4 次，凌晨 4 点重置。')+'</p>'+
     '<div class="cram-inputs">'+field('candy','可用糖果',999999)+field('shards','碎片预算',99999999)+field('used',phase.week===2?'今天已扭次数':'首日已扭次数',4)+'</div>'+
     '<output aria-live="polite"></output><div class="cram-days"></div>'+
     '<p>'+t('优先安排每天消耗较少的次数。按往期每次消耗 1,000 / 5,000 / 15,000 / 40,000 碎片估算，以游戏内为准。')+' <a href="https://game8.jp/pokemonsleep/614009" target="_blank" rel="noopener noreferrer">Game8 ↗</a></p>';
   estimate();
 }
 machine?.addEventListener('input',e=>{
   const el=e.target,key=el.dataset.cram;
   if(!Object.hasOwn(plan,key))return;
   plan[key]=qty(el.value,Number(el.max));
   if(el.value!==''&&el.value!==String(plan[key]))el.value=plan[key];
   estimate();
 });
 function update(){
   const plan=budget(coins,counts,promo),short=plan.left<0;
   find('cost').textContent=plan.cost;
   find('label').textContent=t(short?'还差美梦币':'剩余美梦币');
   find('left').textContent=Math.abs(plan.left);
   find('left').classList.toggle('coin-short',short);
   find('saved').textContent=plan.saved;
 }
 function draw(){
   const state=phase.week===1?'第 1 周':phase.week===2?'第 2 周':phase.exchange?'仅可兑换':phase.day<'2026-12-28'?'尚未开始':'已结束';
   const amounts=budget(coins,counts,promo).amounts;
   root.innerHTML='<div class="coin-top"><b>'+t(state)+'</b><span>'+t('兑换截止')+' · 2027/1/15 03:59</span><a href="#calendar/n472178653577347077">'+t('活动规则')+' ↗</a></div>'+
     '<div class="coin-overview"><label>'+t('持有美梦币')+'<input data-coin="funds" type="number" inputmode="numeric" min="0" max="999999" placeholder="0" value="'+(coins||'')+'"></label>'+
     '<div role="status"><span>'+t('预计花费')+'<b data-coin="cost"></b></span><span><span data-coin="label"></span><b data-coin="left"></b></span><span>'+t('优惠节省')+'<b data-coin="saved"></b></span></div></div>'+
     '<div class="coin-mode"><label><input data-coin="promo" type="checkbox" '+(promo?'checked':'')+'>'+t('计入 1/4 新增优惠，优先按优惠价兑换')+'</label><button type="button" data-clear-plan>'+t('清空数量')+'</button></div>'+
     '<div class="coin-grid">'+goods.map((row,i)=>{
       const [name,price,stock,deal,extra]=row;
       return '<label>'+w.AtlasShop.icon(name)+'<span>'+t(name)+'<small>'+(promo&&extra?'<b>'+deal+' × '+extra+'</b> + ':'')+price+' × '+stock+'</small></span>'+
         '<input data-item="'+i+'" aria-label="'+t(name)+'" type="number" inputmode="numeric" min="0" max="'+limit(row,promo)+'" value="'+(amounts[i]||'')+'" placeholder="0"></label>';
     }).join('')+'</div><p>'+t('单价 × 可兑换数量。按未兑换时的库存试算，以游戏内为准。')+' <a href="https://www.serebii.net/pokemonsleep/events/newyears2027.shtml" target="_blank" rel="noopener noreferrer">Serebii ↗</a></p>';
   update();
 }
 root.addEventListener('input',e=>{
   const el=e.target;
   if(el.dataset.coin==='promo'){
     manual=true;
     promo=el.checked;
     draw();find('promo').focus({preventScroll:true});return;
   }
   if(el.type!=='number')return;
   const n=qty(el.value,Number(el.max));
   if(el.value!==''&&el.value!==String(n))el.value=n;
   if(el.dataset.coin==='funds')coins=n;
   else counts[+el.dataset.item]=n;
   update();
 });
 root.addEventListener('click',e=>{
   if(!e.target.closest('[data-clear-plan]'))return;
   counts=[];
   root.querySelectorAll('[data-item]').forEach(el=>el.value='');
   update();
 });
 function render(){draw();drawCram()}
 document.addEventListener('atlas:camp-day',()=>{
   const before=phase;
   phase=w.AtlasSeason.at();
   if(phase.week===2&&before.week!==2&&!manual)promo=true;
   if(before.week===2)plan.used=0;
   render();
 });
 document.addEventListener('atlas:translated',render);
 render();
})(typeof window==='object'?window:null);
