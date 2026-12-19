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
