'use strict';
const {test}=require('node:test');
const assert=require('node:assert/strict');
const {season:{at}}=require('../camp-time.js');
const {goods,budget}=require('../seasonal-shop.js');
const {highlights}=require('../today.js');

test('New Year uses local 04:00, including the week change and exchange-only period',()=>{
  for(const [month,day,from,to] of [[11,28,0,1],[0,4,1,2],[0,11,2,0]]){
    const year=month?2026:2027;
    assert.equal(at(new Date(year,month,day,3,59,59)).week,from);
    assert.equal(at(new Date(year,month,day,4)).week,to);
  }
  assert.equal(at(new Date(2027,0,15,3,59)).exchange,true);
  assert.equal(at(new Date(2027,0,15,4)).exchange,false);
  assert.equal(at('2026-12-27').exchange,false);
  assert.equal(at('2027-01-11').exchange,true);
});
test('no carryover across weekly effects, new year nights and the New Moon',()=>{
  for(let i=-4;i<=15;i++){
    const b=at(new Date(2027,0,i,12));
    assert.equal(b.skillRate,i>=-3&&i<=3?1.25:1);
    assert.equal(b.skillLevel,i>=-3&&i<=3?1:0);
    assert.equal(b.candy,i>=-3&&i<=3?1.5:1);
    assert.equal(b.dish,i>=4&&i<=10?1.25:1);
    assert.equal(b.shards,i>=4&&i<=10?1.5:1);
    assert.equal(b.power,i===1?3:[2,3].includes(i)?1.5:1);
    assert.equal(b.sleepExp,i===1?2:[2,3].includes(i)?1.5:1);
    assert.equal(b.newMoon,i>=7&&i<=9);
    assert.equal(highlights('n472189004586942465',b.day).length,Number(b.newMoon));
  }
});
test('Dream Coins use regular caps and optional additional stock, cheapest first',()=>{
  const n=[1,7,5];
  assert.equal(budget(740,n,false).left,0);
  const plan=budget(700,n,true);
  assert.equal(plan.cost,725);
  assert.equal(plan.left,-25);
  assert.equal(plan.saved,15);
  assert.equal(plan.amounts.length,goods.length);
  assert.deepEqual(n,[1,7,5]);
  assert.equal(budget(0,[1,999],false).cost,440);
  assert.equal(budget(0,[1,999],true).cost,485);
  assert.equal(budget(0,[-1,NaN,0,5.8],true).cost,50);
  assert.equal(budget(0,[],false).cost,0);
});
test('Cram-o-matic fills cheaper uses first, respects daily limits and already used turns',()=>{
  const {cram}=require('../seasonal-shop.js');
  assert.deepEqual(cram(560,42000),{total:14,uses:Array(7).fill(2),spend:42000,candy:560});
  assert.deepEqual(cram(40,1000,9,1),{total:1,uses:[0,1],spend:1000,candy:40});
  assert.equal(cram(40,4999,10,1).total,0);
  assert.equal(cram(39,99999).total,0);
  assert.equal(cram(1000,100000,10,4).total,0);
  assert.equal(cram(9999,999999).spend,427000);
  assert.equal(cram(9999,999999).total,28);
});