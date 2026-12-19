'use strict';
const {test}=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const path=require('node:path');
const vm=require('node:vm');
const shop=require('../shop-value.js');
const window={};
for(const file of ['calendar-data','shop-bundles','shop-catalog','shop-exchange','shop-value']){
  vm.runInNewContext(fs.readFileSync(path.join(__dirname,'..',file+'.js'),'utf8'),{window});
}
const catalog=window.AtlasShopCatalog.items;
const exchange=window.AtlasShopExchange.items;
const prices=shop.unitPrices(catalog);
const offers=window.AtlasShopBundles();
const byName=name=>offers.find(p=>p.name===name);
const assess=(pack,options)=>shop.value(pack,prices,options);
const sample=(price,items,unit='钻石')=>({name:'测试包',price,unit,items});

// Independent per-item prices, without deriving our expected totals from the
// implementation's aliases, quantity conversion or matching rules.
const expected=new Map(Object.entries({
  宝可沙布蕾:60,超级沙布蕾:200,高级沙布蕾:400,专注熏香:150,幸运熏香:150,
  成长熏香:200,友好熏香:150,好露营券:500,活力枕头:60,活力枕:60,
  帮手哨子:200,帮手哨:200,营地移动券:150,午睡放松券:700,主技能种子:900,副技能种子:900
}));

test('全部限时和月常驻礼包按每件通常价核算，逐项与日历原文核对',()=>{
  const data=window.SleepCalendarData;
  const source=[...data.rows.filter(r=>r.kind==='pack').flatMap(r=>r.packs),...data.monthly];
  assert.ok(source.length>=345);
  assert.equal(offers.length,source.length);
  for(const [i,p] of offers.entries()){
    const raw=source[i];
    const result=assess(p);
    assert.equal(raw.name,p.name);
    const paid=raw.price==='免费'?0:raw.price==='当地商店定价'?150:Number(raw.price.replace(/[,\s钻石]/g,''));
    let total=0;
    assert.equal(result.lines.length,raw.items.length);
    raw.items.forEach((text,j)=>{
      const [name,qty]=text.split(' × ');
      const line=result.lines[j];
      const unit=expected.get(name)??null;
      const subtotal=unit===null?null:unit*Number(qty.replaceAll(',',''));
      assert.equal(line.name,name,p.name);
      assert.equal(line.unit,unit,p.name+' / '+name);
      assert.equal(line.subtotal,subtotal,p.name+' / '+name);
      total+=subtotal??0;
    });
    assert.equal(result.paid,paid,p.name);
    assert.equal(result.total,total,p.name);
    assert.ok(total>0,p.name);
    assert.equal(result.ratio,paid/total,p.name);
    assert.equal(result.saved,total-paid,p.name);
    assert.equal(window.AtlasShopMath.value(p,prices).ratio,result.ratio,p.name);
  }
});

test('综合商店整组折算为单价，曾用名等价，商品与睡眠点数的价格互不覆盖',()=>{
  for(const item of catalog){
    assert.ok(expected.has(item.name),item.name);
    assert.equal(item.price/item.qty,expected.get(item.name),item.name);
    for(const name of [item.name,...item.aliases]){
      assert.equal(prices.get(shop.key(name)),expected.get(item.name),name);
    }
  }
  assert.equal(prices.get(shop.key(' 友 好 薰 香 ')),150);
  assert.equal(prices.get('宝可沙布蕾'),60);
  assert.equal(prices.get('超级沙布蕾'),200);
  assert.equal(catalog.find(i=>i.name==='高级沙布蕾').monthlyLimit,5);
  assert.equal(catalog.find(i=>i.name==='副技能种子').override,true);
  const points=(name,section)=>exchange.find(i=>i.name===name&&i.section===section);
  for(const [name,regular,premium] of [['宝可沙布蕾',150,100],['主技能种子',3600,1800],['EX券',200,100]]){
    assert.equal(points(name,'普通兑换').price,regular);
    assert.equal(points(name,'高级兑换').price,premium);
  }
  assert.equal(points('副技能种子','高级兑换').price,1400);
  for(const i of exchange){
    assert.ok(i.price>0&&i.qty>0&&i.monthlyLimit>0,i.name);
    const result=assess(sample(i.price,[{name:i.name,qty:i.qty}],'睡眠点数'));
    assert.equal(result.lines[0].unit,expected.get(i.name)??null,i.name);
    assert.equal(result.paid,null);
    assert.equal(result.ratio,null);
    assert.equal(result.saved,null);
  }
});

test('主、副技能种子各按 900 钻，专属种子须明确选择才计入',()=>{
  const pack=sample(1800,[{name:'主技能种子',qty:1},{name:'副技能种子',qty:2}]);
  const fixed=shop.value(pack,shop.unitPrices([{name:'主技能种子',price:1,qty:1}]));
  assert.equal(fixed.total,2700);
  assert.equal(fixed.ratio,2/3);
  const species=offers.filter(p=>p.items.some(i=>i.name.startsWith('主技能种子（')));
  assert.ok(species.length>=8);
  for(const p of species){
    const normal=assess(p);
    const included=assess(p,{exclusive:true});
    assert.equal(normal.lines.find(l=>l.exclusive).unit,null);
    assert.equal(included.lines.find(l=>l.exclusive).unit,900);
    assert.equal(included.total-normal.total,900);
    assert.equal(included.ratio,p.price/included.total);
    assert.equal(assess(p).ratio,normal.ratio);
  }
  assert.ok(shop.special('主技能种子 ( 雪吞虫 )'));
  assert.ok(!shop.special('主技能种子'));
  assert.ok(!shop.special('雪吞虫的糖果'));
});

test('比值按实售除以通常价，保留原价、溢价、免费与零分母的区别',()=>{
  const one=[{name:'宝可沙布蕾',qty:5},{name:'万能糖果S',qty:99}];
  for(const price of [0,150,300,450]){
    const result=assess(sample(price,one));
    assert.equal(result.total,300);
    assert.equal(result.ratio,price/300);
    assert.equal(result.saved,300-price);
  }
  const free=assess(byName('秋日飨宴包S vol.1'));
  assert.equal(free.paid,0);
  assert.equal(free.ratio,0);
  assert.equal(free.saved,120);
  for(const p of [
    sample(0,[]),sample(100,[{name:'未知道具',qty:10}]),
    sample(100,[...one,{name:'超级沙布蕾',qty:null}]),
    sample(100,[{name:'宝可沙布蕾',qty:0.5}]),
    sample(-1,one),sample(null,one),sample(NaN,one),sample(Infinity,one)
  ]){
    assert.equal(assess(p).ratio,null);
    assert.equal(assess(p).saved,null);
  }
});

test('现金搭售按参考价或用户的同币种报价换算，不将附赠钻石当作商店道具',()=>{
  const quote={cost:45,base:90,diamonds:500};
  for(let i=1;i<=6;i++){
    const pack=byName('尝鲜搭售包 vol.'+i);
    const ref=assess(pack),local=assess(pack,{cash:quote});
    assert.ok(ref.cash&&ref.reference);
    assert.equal(ref.paid,150);
    assert.equal(ref.total,1100);
    assert.equal(ref.ratio,150/1100);
    assert.ok(local.cash&&!local.reference);
    assert.equal(local.paid,250);
    assert.equal(local.ratio,250/1100);
    assert.equal(local.saved,850);
    assert.equal(pack.price,null);
  }
  const other={...byName('尝鲜搭售包 vol.6'),name:'未定价现金包'};
  assert.equal(assess(other).ratio,null);
  assert.equal(assess(other,{cash:quote}).paid,250);
  assert.equal(assess(byName('卡比兽培育包'),{cash:quote}).paid,600);
  for(const bad of [null,{},...['base','cost','diamonds'].flatMap(k=>[0,-1,NaN,Infinity,1e9].map(n=>({...quote,[k]:n})))]){
    assert.equal(shop.equivalent(bad),null);
    if(bad)assert.equal(assess(byName('尝鲜搭售包 vol.6'),{cash:bad}).ratio,null);
  }
});

test('北京时间按开始秒开售、截止分钟完整计入，月常驻独立于限时礼包',()=>{
  const offer=byName('佳节2026欢庆包S');
  const start=Date.parse('2026-12-21T06:00:00Z');
  const end=Date.parse('2026-12-29T04:00:00Z');
  assert.equal(shop.status(offer,start-1),'later');
  assert.equal(shop.status(offer,start),'live');
  assert.equal(shop.status(offer,end-1),'live');
  assert.equal(shop.status(offer,end),'past');
  const day={zone:'北京时间',startAt:'2026-12-31',endAt:'2026-12-31'};
  assert.equal(shop.status(day,Date.parse('2026-12-30T16:00:00Z')),'live');
  assert.equal(shop.status(day,Date.parse('2026-12-31T15:59:59Z')),'live');
  assert.equal(shop.status(day,Date.parse('2026-12-31T16:00:00Z')),'past');
  assert.equal(shop.status(byName('睡眠研究包'),end),'monthly');
  assert.equal(shop.status({},end),'permanent');
});
