'use strict';
const {test}=require('node:test');
const assert=require('node:assert/strict');
const {pointBalance,searchKey,searchRows}=require('../shop.js');
const {key}=require('../shop-value.js');

test('搜索容忍重音、假名和标点差异，保留浊音，独立于计价键',()=>{
  for(const [a,b] of [['Poké Biscuit','POKE　BISCUIT'],['ﾎﾟｹｻﾌﾞﾚ','ぽけさぶれ'],
    ['回復薰香','回復熏香'],['Good Camp’s','good-camps'],['２００６/０５','2006-05']]){
    assert.equal(searchKey(a),searchKey(b));
  }
  assert.notEqual(searchKey('ポケ'),searchKey('ホケ'));
  assert.notEqual(key('Poké Biscuit'),key('Poke Biscuit'));
});

test('粘贴完整礼包名只选对应规格，部分查询允许跨字段、跨语言组合',()=>{
  const rows=['S','M','L'].map(size=>{
    const titles=['技能周礼包'+size+' vol.4','Skill Week Bundle '+size+' vol.4'].map(searchKey);
    return {titles,text:titles.concat('20261207',searchKey(size==='L'?'Great Biscuit':'Poké Biscuit')).join(' ')};
  });
  const select=q=>searchRows(rows,q,row=>row);
  assert.deepEqual(select('Skill Week Bundle S vol.4'),[rows[0]]);
  assert.deepEqual(select('技能周礼包 Ｍ vol.4'),[rows[1]]);
  assert.deepEqual(select('2026 Poke Biscuit'),rows.slice(0,2));
  assert.deepEqual(select('2026-12 Great'),[rows[2]]);
  assert.deepEqual(select('2025'),[]);
  assert.deepEqual(select('  '),rows);
});

test('完整道具名优先于分词命中，年份可以与道具组合',()=>{
  const rows=['Poké Biscuit','Great Biscuit'].map(s=>({
    titles:['pokemon'],text:'pokemon 2026 '+searchKey(s),names:[searchKey(s)]
  }));
  for(const q of ['Poke Biscuit','2026 Poké Biscuit','Poké Biscuit 2026']){
    assert.deepEqual(searchRows(rows,q,row=>row),[rows[0]]);
  }
  assert.deepEqual(searchRows(rows,'Biscuit',row=>row),rows);
  rows[1].text+=' 2025';
  assert.deepEqual(searchRows(rows,'2025 Poke Biscuit',row=>row),[]);
});

test('点数按一次兑换计算，零余额有效，不推算月库存或购买资格',()=>{
  const item=Object.freeze({name:'宝可沙布蕾',price:150,monthlyLimit:30});
  assert.equal(pointBalance(item,0),-150);
  assert.equal(pointBalance(item,149),-1);
  assert.equal(pointBalance(item,150),0);
  assert.equal(pointBalance({...item,price:100},150),50);
  for(const x of [null,undefined,'100',NaN,Infinity,-1,.25,Number.MAX_SAFE_INTEGER+1]){
    assert.equal(pointBalance(item,x),null);
    assert.equal(pointBalance({...item,price:x},100),null);
  }
});
