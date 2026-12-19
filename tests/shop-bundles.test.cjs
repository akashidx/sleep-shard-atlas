'use strict';
const {test}=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const vm=require('node:vm');
const path=require('node:path');
const window={};
for(const file of ['calendar-data.js','shop-bundles.js']){
  vm.runInNewContext(fs.readFileSync(path.join(__dirname,'..',file),'utf8'),{window});
}
const {SleepCalendarData:data,AtlasShopBundles:bundles}=window;
const packs=data.rows.filter(row=>row.kind==='pack');
const offers=bundles();
const byId=new Map(offers.map(o=>[o.id,o]));

test('每款礼包只列一次，日历详情、关联活动和每月常驻使用相同编号',()=>{
  const count=packs.reduce((n,r)=>n+r.packs.length,0)+data.monthly.length;
  assert.ok(count>=345);
  assert.equal(offers.length,count);
  assert.equal(byId.size,count);
  assert.equal(offers.filter(o=>o.monthly).length,data.monthly.length);
  const group=(row,list)=>list.forEach((p,i)=>{
    const id=(row.id||'monthly')+'-'+(i+1);
    const entry=byId.get(id);
    assert.deepEqual(bundles.parse(p,row,i),entry);
    assert.equal(entry.name,p.name);
    assert.equal(entry.limit,p.limit);
    assert.equal(entry.eventId,row.id||'monthly');
    assert.equal(entry.source,p.sourceUrl||row.links[0].url);
    assert.match(entry.source,/^https:\/\//);
    assert.equal(entry.items.length,p.items.length);
    entry.items.forEach(({name,qty},j)=>{
      assert.ok(Number.isSafeInteger(qty)&&qty>0,p.items[j]);
      assert.equal(name+' × '+qty,p.items[j].replaceAll(',',''));
    });
    if(p.price==='免费')assert.equal(entry.price,0);
    else if(p.price==='当地商店定价')assert.equal(entry.price,null);
    else assert.equal(entry.price+' '+entry.unit,p.price.replaceAll(',',''));
  });
  packs.forEach(r=>group(r,r.packs));
  group({kind:'monthly'},data.monthly);
  assert.equal(bundles({rows:[packs[0],...data.rows]}).length,count-data.monthly.length);
});

test('保留每档实际售价、北京时间的最后一分钟和专属种子名称',()=>{
  const offer=offers.find(o=>o.name==='佳节2026欢庆包L');
  assert.equal(offer.price,3000);
  assert.equal(offer.unit,'钻石');
  assert.equal(offer.start,'2026-12-21');
  assert.equal(offer.startAt,'2026-12-21 14:00');
  assert.equal(offer.end,'2026-12-29');
  assert.equal(offer.endAt,'2026-12-29 11:59');
  assert.equal(offer.zone,'北京时间');
  assert.equal(offer.parentId,'n474663079292960771');
  assert.equal(offer.items.find(i=>i.name==='超级沙布蕾').qty,12);
  assert.equal(offer.items.find(i=>i.name==='主技能种子').qty,1);
  assert.ok(offers.some(o=>o.items.some(i=>i.name==='主技能种子（雪吞虫）'&&i.qty===1)));
  assert.equal(byId.get('monthly-1').start,'');
  assert.match(byId.get('monthly-1').notes,/重置/);
});

test('免费包、各地区定价的搭售包、睡眠点数与未知价格分别处理',()=>{
  const free=offers.find(o=>o.name==='秋日飨宴包S vol.1');
  assert.equal(free.price,0);
  assert.equal(free.unit,'钻石');
  assert.equal(free.limit,'每日限领 1 次');
  const cash=offers.filter(o=>o.name.startsWith('尝鲜搭售包'));
  assert.ok(cash.length>=6);
  assert.ok(cash.every(o=>o.price===null&&o.unit==='当地商店定价'));
  const sample=price=>bundles.parse({price,name:'示例',items:['宝可沙布蕾 × 1,000','未标明数量']},null,0);
  assert.equal(sample('２，０００ 睡眠点数').price,2000);
  assert.equal(sample('２，０００ 睡眠点数').unit,'睡眠点数');
  assert.equal(sample('1,00 钻石').price,null);
  assert.equal(sample('未标价').price,null);
  assert.equal(sample('免费').items[0].qty,1000);
  assert.equal(sample('免费').items[1].qty,null);
});
