// node --test from tests/ or set ATLAS_DIST to a static checkout
'use strict';
const path = require('node:path');
const assert = require('node:assert/strict');
const {test} = require('node:test');
const X = require(path.resolve(process.env.ATLAS_DIST || path.join(__dirname,'..'),'xp-core.js'));
const groups = ['normal','slow','legendary','mythical'];
const natures = ['up','normal','down'];
const modes = ['normal','mini','boost',{xp:2.3,shards:4.7},{xp:10,shards:10}];

test('库存估算保留完整计划用量，区分未填写、零、刚好够用和满级后剩余的糖果', () => {
  const first = X.create('normal',1);
  const all = X.quick({group:'normal',level:1,goal:30});
  assert.deepEqual([all.used,all.shards],[312,24072]);
  for (const balance of [{}, {stock:312}, {wallet:24072}, {stock:312,wallet:24072}]) {
    assert.deepEqual(X.affordable(first,312,balance),X.candy(first,312));
  }
  for (const balance of [{stock:0},{wallet:0},{wallet:13},{wallet:0,stock:1}]) {
    const r = X.affordable(first,312,balance);
    assert.deepEqual([r.used,r.shards,r.unused,r.state],[0,0,312,first]);
  }
  const partial = X.affordable(first,312,{stock:299,wallet:9800});
  assert.deepEqual([partial.used, partial.unused, partial.state],[169,143,X.create('normal',21,171)]);
  assert.ok(partial.shards <= 9800 && X.candy(first,170).shards > 9800);
  const last = X.create('normal',69,1);
  const max = X.affordable(last,100,{stock:1, wallet:1272});
  assert.deepEqual(max,X.candy(last,100));
  assert.deepEqual([max.used,max.shards,max.unused,max.state.level,max.overflow],[1,1272,99,70,24]);
  assert.deepEqual(X.affordable(max.state,9,{wallet:0}),X.candy(max.state,9));
});

test('逐颗核对预算下可用的糖果，跨 4 种类型、70 级、3 种性格和 5 档倍率', () => {
  for (const group of groups) for (let level=1;level<=70;level++)
    for (const nature of natures) for (const mode of modes) {
      const first=X.create(group,level,level===70?0:1);
      const batch=X.candy(first,12,nature,mode);
      const budget={stock:level%2===0?4:19, wallet:Math.max(0,batch.shards-1)};
      const r=X.affordable(first,20,budget,nature,mode);
      let state=first,shards=0,used=0,overflow=0;
      while (state.level<X.cap && used<Math.min(budget.stock,20)) {
        const one=X.candy(state,1,nature,mode);
        if (shards+one.shards>budget.wallet) break;
        used++;
        shards+=one.shards;
        overflow+=one.overflow;
        state=one.state;
      }
      assert.deepEqual(r,{state,shards,used,exp:state.total-first.total,unused:20-used,overflow});
    }
});

test('不接受负数、小数、非数字或超出精确范围的库存', () => {
  const first=X.create('normal',1);
  for (const v of [null,'',-1,'13',1.5,NaN,Infinity,Number.MAX_SAFE_INTEGER+1]) {
    assert.throws(()=>X.affordable(first,v,{}));
    assert.throws(()=>X.affordable(first,100,{stock:v}));
    assert.throws(()=>X.affordable(first,100,{wallet:v}));
  }
});
