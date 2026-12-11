const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const vm = require('node:vm');
const xp = require('../xp-core.js');

test('browser and CommonJS exports', () => {
  const host = {window:{}};
  vm.runInNewContext(fs.readFileSync(require.resolve('../xp-core.js'), 'utf8'), host);
  assert.equal(host.window.SleepXP.need('normal', 1), 54);
  assert.equal(xp.cap, 70);
});
test('four cumulative EXP curves and half-up rounding across levels', () => {
  const groups = ['normal', 'slow', 'legendary', 'mythical'];
  assert.deepEqual(groups.map(g=>xp.need(g, 24)), [600,900,1080,1320]);
  assert.deepEqual(groups.map(g=>xp.need(g, 1)), [54,81,97,119]);
  assert.deepEqual(groups.map(g=>xp.need(g, 2)), [71,107,128,156]);
  assert.equal(xp.need('slow', 9), 472);
  assert.deepEqual(groups.map(g=>xp.create(g, 70).total), [82162,123243,147892,180756]);
  assert.equal(xp.create('normal', 60).total, 51493);
  assert.equal(xp.create('normal', 65).total, 66363);
  for (const group of groups) {
    for (let l=1; l<xp.cap; l++) {
      assert.deepEqual(xp.applyExp(xp.create(group,l), xp.need(group,l)), xp.create(group,l+1));
    }
  }
});
test('partial starting progress, candy crossing levels and shards at the pre-feed level', () => {
  const start = xp.create('normal',1,1);
  const two = xp.candy(start,2);
  assert.deepEqual(two,{state:xp.create('normal',3,100),used:2,shards:32,exp:80,unused:0,overflow:0});
  assert.equal(start.total,53);
  assert.equal(xp.candy(start, 0).exp,0);
});
test('each candy uses its starting level band and integer nature amount', () => {
  for (const [nature, low, mid, high] of [['normal',40,35,25],['up',47,41,30],['down',33,29,21]]) {
    const a=xp.candy(xp.create('normal',24,1),2,nature);
    assert.equal(a.exp, low+mid);
    assert.equal(a.shards,92+95);
    assert.equal(a.state.remaining,622-(low+mid-1));
    const b=xp.candy(xp.create('normal',29,1),2,nature);
    assert.equal(b.exp, mid+high);
    assert.equal(b.shards,117+122);
  }
});
test('standard, event and mini event from a partial level', () => {
  const start=xp.create('normal',30,50);
  assert.deepEqual(xp.target(start,31),{state:xp.create('normal',31), used:2, shards:244, exp:50, unused:0, overflow:0});
  for (const [mode, shards] of [['boost',610], ['mini',488]]) {
    const a=xp.target(start,31,'normal',mode);
    assert.equal(a.used,1); assert.equal(a.shards,shards); assert.equal(a.exp,50);
    assert.equal(xp.candy(start,1,'up',mode).exp,60);
    assert.equal(xp.candy(start,1,'down',mode).exp,42);
  }
});
test('boost and mini accept large single and repeated feeds and unrestricted reverse', () => {
  for (const mode of ['boost','mini']){
    const s=xp.create('mythical',1);
    const a=xp.candy(s,1001,'down',mode), b=xp.candy(a.state,600,'down',mode);
    const one=xp.candy(s,1601,'down',mode);
    assert.equal(a.used,1001);
    assert.equal(b.used,600);
    assert.deepEqual(b.state,one.state);
    assert.equal(a.shards+b.shards,one.shards);
    assert.equal(a.exp+b.exp,one.exp);
    const reverse=xp.target(s,70,'down',mode);
    assert.ok(reverse.used>1601);
    assert.deepEqual(reverse,xp.candy(s,reverse.used,'down',mode));
  }
});
test('cap and unused candy never incur shards', () => {
  const initial=xp.create('mythical',69,1);
  const out=xp.candy(initial,Number.MAX_SAFE_INTEGER,'up','boost');
  assert.equal(out.used,1); assert.equal(out.unused, Number.MAX_SAFE_INTEGER-1);
  assert.equal(out.shards,1272*5); assert.equal(out.exp,1); assert.equal(out.overflow,59);
  assert.deepEqual(out.state,xp.create('mythical',70));
  assert.deepEqual(xp.applyExp(initial,Number.MAX_SAFE_INTEGER),out.state);
  assert.equal(xp.candy(out.state,100,'normal','normal').used,0);
  assert.equal(xp.target(out.state,15).used,0);
});
test('independent full-range reference case and reverse minima for all 36 combinations', () => {
  // Public PokeSleep Super Wiki default calculator: ordinary L10 → L30.
  const example=xp.target(xp.create('normal',10),30);
  assert.equal(example.used,273);
  assert.equal(example.shards,22688);
  assert.equal(example.state.total-xp.create('normal',30).total,13);
  for(const group of ['normal','slow','legendary','mythical'])
    for(const nature of ['up','normal','down']) for(const mode of ['normal','boost','mini'])
      for(const [current,remain,goal] of [[1,2,15],[19,400,26],[23,191,31],[55,354,63],[63,1,70]]) {
        const start=xp.create(group,current,remain);
        const forecast=xp.target(start,goal,nature,mode);
        assert.deepEqual(forecast,xp.candy(start,forecast.used,nature,mode));
        assert.ok(forecast.state.level>=goal);
        assert.ok(xp.candy(start,forecast.used-1,nature,mode).state.level<goal);
      }
});
test('bad inputs and hostile keys fail cleanly', () => {
  for(const args of [['x',3,1],['normal',0],['normal',71],['normal',3.5],['normal',20,null],
                     ['normal',1,55],['normal',1,0],['normal',70,1],['__proto__',20]]) {
    assert.throws(()=>xp.create(...args));
  }
  const s=xp.create('normal',5);
  for(const n of [-1,NaN,Infinity,2.5,null,'2']) {
    assert.throws(()=>xp.candy(s,n)); assert.throws(()=>xp.applyExp(s,n));
  }
  assert.throws(()=>xp.target(s,71)); assert.throws(()=>xp.candy(s,1,'constructor'));
  assert.throws(()=>xp.candy(s,1,'up','__proto__'));
});
