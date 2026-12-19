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
