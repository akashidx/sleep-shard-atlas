const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const core = fs.existsSync(path.join(__dirname, 'xp-core.js')) ? './xp-core.js' : '../xp-core.js';
const X = require(core);
const example = {group:'normal', level:1, goal:30};

test('简易计算在浏览器和 CommonJS 中均可使用，所需经验不含最后一颗糖多出的经验', () => {
  const host = {window:{}};
  vm.runInNewContext(fs.readFileSync(require.resolve(core), 'utf8'), host);
  assert.equal(host.window.SleepXP.quick(example).required, 11992);
  const {required, nap, ...fed} = X.quick(example);
  assert.equal(required, 11992);
  assert.deepEqual(fed, {state:X.create('normal',30,716), used:312, shards:24072,
    exp:12005, unused:0, overflow:0});
  assert.deepEqual(nap, {normalDays:11992/150, boostDays:11992/600, tickets:11992/600/7,
    normalRate:150, boostRate:600});
  const truncate = value => Math.floor(value * 100) / 100;
  assert.deepEqual([nap.normalDays,nap.boostDays,nap.tickets].map(truncate), [79.94,19.98,2.85]);
});

test('剩余经验为零代表刚升级，填正数从本级已有进度起算', () => {
  const basic = X.quick(example);
  assert.deepEqual(basic, X.quick({...example, remaining:0}));
  assert.deepEqual(basic, X.quick({...example, remaining:54}));
  assert.throws(() => X.create('normal',1,0)); // 计划器原接口仍要求正数。
  const partial = X.quick({...example, remaining:1, goal:3});
  assert.equal(partial.required, 1 + 71);
  assert.equal(partial.exp, 80);
  assert.equal(partial.shards, 14 + 18);
  assert.equal(partial.used, 2);
  assert.deepEqual(partial.state, X.create('normal',3,100));
});

test('午睡岛按整日速率折算，下降性格不减速，糖果倍率不影响用时', () => {
  for (const [nature, normalRate, boostRate] of [['normal',150,600], ['down',150,600], ['up',177,708]]) {
    const base = {group:'normal', level:30, goal:31, nature};
    const {nap} = X.quick({...base, remaining:normalRate, mode:'boost'});
    assert.deepEqual(nap, {normalDays:1, boostDays:0.25, tickets:0.25/7, normalRate, boostRate});
    const boosted = X.quick({...base, remaining:boostRate, mode:{xp:9.9,shards:2.1}});
    assert.deepEqual(boosted.nap, {normalDays:4, boostDays:1, tickets:1/7, normalRate, boostRate});
    assert.equal(X.quick({...base, remaining:1}).nap.normalDays, 1/normalRate);
  }
  const week = X.quick({group:'normal', level:3, remaining:3, goal:17});
  assert.equal(week.required, 4200);
  assert.equal(week.nap.tickets, 1);
});

test('自定义经验和碎片倍率独立生效，先逐颗四舍五入再合计', () => {
  // 使用整数倍数规避 25 * 2.3 和 95 * 2.3 在二进制浮点数中的舍入误差。
  const start = X.create('normal',30,116);
  const result = X.target(start,31,'normal',{xp:2.3,shards:1});
  assert.deepEqual(result, {state:X.create('normal',31), used:2, exp:116,
    shards:244, unused:0, overflow:0});
  const mid = X.candy(X.create('normal',25),2,'normal',{xp:1,shards:2.3});
  assert.equal(mid.exp, 70);
  assert.equal(mid.shards, 2 * 219);
  const cross = X.candy(X.create('normal',24,1),2,'normal',{xp:1.1,shards:2.3});
  assert.equal(cross.exp, 44 + 39);
  assert.equal(cross.shards, 212 + 219);
  assert.deepEqual(cross.state, X.create('normal',25,540));
});

test('一颗糖跨多级按起始等级消费，达到上限时只记录有效经验', () => {
  const mode = {xp:10,shards:10};
  const skip = X.quick({...example, goal:2, nature:'up', mode});
  assert.deepEqual(skip.state, X.create('normal',5,55));
  assert.deepEqual([skip.required,skip.used,skip.exp,skip.shards], [54,1,470,140]);
  const end = X.quick({group:'mythical', level:69, remaining:1, goal:70, nature:'down', mode});
  assert.deepEqual(end.state, X.create('mythical',70));
  assert.deepEqual([end.required,end.used,end.exp,end.shards,end.overflow], [1,1,1,12720,209]);
});

test('三种预设与相同自定义值结果一致，四种经验曲线均按最少糖果数计算', () => {
  for (const group of ['normal','slow','legendary','mythical']) {
    for (const nature of ['normal','up','down']) {
      const input = {group, level:23, remaining:41, goal:70, nature};
      const start = X.create(group,input.level,input.remaining);
      for (const [name,mode] of Object.entries(X.modes))
        assert.deepEqual(X.quick({...input,mode}), X.quick({...input,mode:name}));
      const mode = Object.freeze({xp:1.7,shards:4.6});
      const {required,nap,...result} = X.quick({...input,mode});
      assert.equal(required, X.create(group,70).total - start.total);
      assert.deepEqual(nap, X.quick(input).nap);
      assert.deepEqual(result, X.candy(start,result.used,nature,mode));
      assert.ok(X.candy(start,result.used-1,nature,mode).state.level < 70);
    }
  }
});

test('倍率只接受 1 到 10 之间以 0.1 为步长的数字，拒绝不完整对象和未知模式', () => {
  const start = X.create('normal',30);
  for (let i=10; i<=100; i++) {
    const mode = {xp:i/10, shards:(110-i)/10};
    const result = X.candy(start,1,'normal',mode);
    assert.equal(result.exp, Math.floor((25*i+5)/10));
    assert.equal(result.shards, Math.floor((122*(110-i)+5)/10));
  }
  const invalid = [null,false,0,{},[],['boost'],'custom','constructor','__proto__',{xp:1},{shards:2}];
  for (const value of [undefined,null,false,'2',NaN,Infinity,0.9,10.1,1.01,1.25,1.7000000000000002])
    invalid.push({xp:value,shards:1},{xp:1,shards:value});
  for (const mode of invalid) {
    assert.throws(() => X.candy(start,0,'normal',mode));
    assert.throws(() => X.target(start,31,'normal',mode));
    assert.throws(() => X.quick({...example,mode}));
  }
});

test('拒绝越界、非整数、目标不高于当前等级和无效类型', () => {
  assert.throws(() => X.quick());
  for (const patch of [{level:0},{level:70,goal:71},{level:3.5},{level:'1'},{goal:71},{goal:1},
    {level:25,goal:24},{level:25,goal:25},{goal:2.5},{goal:'2'},{goal:undefined},{remaining:55},
    {remaining:-1},{remaining:null},{remaining:'0'},{remaining:0.1},{remaining:NaN},{remaining:Infinity},
    {group:'__proto__'},{group:['normal']},{nature:'other'},{nature:['up']}])
    assert.throws(() => X.quick({...example,...patch}));
});
