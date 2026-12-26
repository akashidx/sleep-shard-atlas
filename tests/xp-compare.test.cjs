const test = require('node:test');
const assert = require('node:assert/strict');
const X = require('../xp-core.js');
const {compareCandy} = require('../xp-ui.js');

const first = {start:X.create('normal',1), goal:30, nature:'normal'};

test('简易对比按整颗糖结算，预设和自定义都以普通糖果为基准', () => {
  const request = Object.freeze({...first, mode:Object.freeze({xp:1.4,shards:2})});
  const rows = compareCandy(X, request);
  assert.deepEqual(rows.map(row=>[row.key,row.count,row.cost,row.deltaCandy,row.deltaShards]), [
    ['normal',312,24072,0,0], ['mini',156,48064,-156,23992],
    ['boost',156,60080,-156,36008], ['custom',223,34390,-89,10318]
  ]);
  assert.ok(rows.every(row=>!row.missingCandy && !row.missingShards));
  assert.equal(compareCandy(X, {...first,mode:'boost'}).length,3);
});

test('培养计划从最后一步的剩余 EXP 补到目标，缺口计入已有花费', () => {
  const nap = X.applyExp(first.start,1050);
  const done = X.candy(nap,10);
  const request = {...first,start:done.state,used:done.used,shards:done.shards,stock:270,wallet:50000};
  assert.equal(done.state.remaining,110);
  const rows = compareCandy(X,request);
  assert.deepEqual(rows.map(r=>[r.count,r.cost,r.missingCandy,r.missingShards]), [
    [276,22839,16,0], [138,45624,0,0], [138,57030,0,7490]
  ]);
  const fit = rows.filter(r=>!r.missingCandy&&!r.missingShards);
  assert.equal(fit.length,1);
  assert.equal(fit[0].key,'mini');
  const next = X.candy(done.state,fit[0].count,request.nature,fit[0].key);
  assert.equal(next.state.level,30);
  assert.equal(next.shards+done.shards,46084);
  assert.equal(next.used+done.used,148);
});

test('区分留空、正好够用、库存为零、非法输入和已达目标', () => {
  const offer = a=>compareCandy(X,{...first,...a});
  assert.equal(offer({stock:312})[0].missingCandy,0);
  assert.equal(offer({wallet:24072})[0].missingShards,0);
  assert.equal(offer({wallet:0})[0].missingShards,24072);
  assert.equal(offer({stock:0,used:2})[0].missingCandy,314);
  for (const data of [{stock:null},{wallet:null},{goal:1},{start:null},{start:X.create('normal',X.cap)}]) {
    assert.deepEqual(offer(data),[]);
  }
});

test('四条经验曲线、性格与等级门槛下，每项追加数量都是达标所需的最小整数', () => {
  for (const group of ['normal','slow','legendary','mythical']) {
    for (const nature of ['normal','down','up']) {
      for (const [level,goal] of [[1,2],[24,30],[29,60],[30,70],[69,70]]) {
        const start = X.create(group,level,1);
        const rows = compareCandy(X, {start,goal,nature});
        assert.equal(rows.length,3);
        for (const {count,cost,key} of rows) {
          const after = X.candy(start,count,nature,key);
          assert.ok(after.state.level>=goal);
          assert.equal(after.shards,cost);
          assert.ok(X.candy(start,count-1,nature,key).state.level<goal);
        }
      }
    }
  }
});
