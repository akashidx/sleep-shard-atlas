'use strict';
const {test}=require('node:test');
const assert=require('node:assert/strict');
const {budgetBalance,byDeadline}=require('../shop.js');
const {status}=require('../shop-value.js');

const diamonds=Object.freeze({price:1500,unit:'钻石',startAt:'2026-12-22 12:00',endAt:'2026-12-27 11:59',zone:'北京时间'});

test('预算按单份真实钻石售价计算，在售、预告、月限购与免费商品均支持零值',()=>{
  for(const phase of ['monthly','later','live','permanent']){
    assert.equal(budgetBalance(diamonds,phase,0),-1500);
    assert.equal(budgetBalance(diamonds,phase,1500),0);
    assert.equal(budgetBalance(diamonds,phase,1750),250);
    assert.equal(budgetBalance({...diamonds,price:0},phase,0),0);
  }
});

test('真实现金、点数、无效定价、结束和缺失预算不推断为买得起',()=>{
  for(const x of [null,undefined,-1,.1,Number.MAX_SAFE_INTEGER+1,Infinity,NaN]){
    assert.equal(budgetBalance(diamonds,'live',x),null);
    assert.equal(budgetBalance({...diamonds,price:x},'live',2000),null);
  }
  for(const unit of ['当地商店定价','睡眠点数',''])assert.equal(budgetBalance({...diamonds,unit},'live',10000),null);
  assert.equal(budgetBalance(diamonds,'past',10000),null);
  const cut=Date.parse('2026-12-27T04:00:00Z');
  assert.equal(budgetBalance(diamonds,status(diamonds,cut-1),2000),500);
  assert.equal(budgetBalance(diamonds,status(diamonds,cut),2000),null);
});

test('下架排序优先显示最早结束的在售包，分开预告、常驻和已结束时段',()=>{
  const row=(s,date)=>({s,p:{endAt:date}});
  const data=[row('past','2025-12'),row('live','2027-01'),row('monthly',''),
    row('later','2027-02'),row('live','2026-12'),row('past','2026-09')];
  assert.deepEqual(data.sort(byDeadline).map(x=>x.p.endAt),
    ['2026-12','2027-01','2027-02','','2026-09','2025-12']);
});
