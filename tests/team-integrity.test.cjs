// Run under node --test, from dist/tests or with ATLAS_DIST pointing to the build.
'use strict';
const path = require('node:path');
const assert = require('node:assert/strict');
const {test} = require('node:test');
const dist = process.env.ATLAS_DIST || path.resolve(__dirname, '..');
global.window = global;
for (const f of ['dex-data', 'eval-engine', 'team-engine', 'kitchen-data', 'team-meals']) {
  require(path.resolve(dist, f + '.js'));
}
const {AtlasTeam: T, AtlasEval: E, TeamMeals: M, AtlasDex: all} = global;
const close = (a, b, label = '') => {
  assert.ok(Number.isFinite(a) && Number.isFinite(b) && Math.abs(a - b) <= Math.max(1, Math.abs(b)) * 1e-8,
    label + ' ' + a + ' ≠ ' + b);
};
const sum = obj => Object.values(obj).reduce((n, x) => n + x, 0);
const simulate = (ids, opt = {}) => T.analyze(
  ids.map(id => ({id: String(id), config: {level: 70, skillLevel: 7}})),
  {dynamicEnergy: false, startEnergy: 100, bonus: 0, ...opt}
);
function verifyStats(m, label) {
  close(m.total, m.berryEnergy + m.foodEnergy + m.skillEnergy, label);
  close(m.berryCount, sum(m.berries), label);
  close(m.berryEnergy, sum(m.berryEnergies), label);
  close(m.foodCount, sum(m.ingredients), label);
  close(m.helps, m.normalHelps + m.overflowHelps, label);
  close(m.berryHelps + m.foodHelps, m.helps + m.extraHelps, label);
}

test('队伍中前后交换帮手照应、蹭蹭脸颊和受益者，额外触发和能量相同', () => {
  for (const support of [7045, 7046, 777]) {
    const a = simulate([support, 25]), b = simulate([25, support]);
    for (const k of ['bonusSkills', 'skills', 'skillEnergy', 'total']) {
      close(a.totals[k], b.totals[k], k);
      close(a.members[1][k], b.members[0][k], k);
    }
    assert.ok(a.members[1].bonusSkills > 0);
  }
});

test('时段分割仅调整同一批伙伴顺序时不会凭空增加收取', () => {
  const ids = [25, 7046, 700, 777, 392];
  const env = {checkHours: 9, dynamicEnergy: true};
  const original = simulate(ids, env);
  const split = simulate(ids, {...env, sessions: [
    {start: 0, end: 5, indices: [0, 1, 2, 3, 4]},
    {start: 5, end: 24, indices: [4, 2, 1, 3, 0]}
  ]});
  assert.deepEqual(split, original);
});

test('变身和模仿的不可复制目标、再次抽中复制及无可用目标', () => {
  for (const caster of [132, 122]) {
    for (const companions of [[], [132], [122], [491], [150], [380], [381], [491, 381, 380, 150]]) {
      const m = simulate([caster, ...companions]).members[0];
      assert.ok(m.skills > 0);
      close(m.skillEnergy, E.strength['能量填充S(X)'][m.skillLevel - 1] * m.skills);
      close(m.healing, 0);
    }
  }
  const valid = simulate([132, 701]).members[0];
  const extra = simulate([132, 701, 491, 150]).members[0];
  const mixed = simulate([132, 701, 122]).members[0];
  close(valid.skillFoodCount, extra.skillFoodCount);
  close(valid.skillFoodCount / 2, mixed.skillFoodCount);
  close(mixed.skillEnergy, E.strength['能量填充S(X)'][mixed.skillLevel - 1] * mixed.skills / 2);
});

test('被复制的食材精选按原持有者的食材池分配', () => {
  const [caster, source] = simulate([132, 701]).members;
  const given = E.resource['食材精选S'][1][caster.skillLevel - 1] * caster.skills;
  close(caster.skillFoodCount, given);
  for (const [id] of source.p.ingredients[60]) close(caster.ingredients[id], given / 3, id);
});

test('跨树果技能按真正的树果种类、各自等级和喜好倍率汇总', () => {
  const result = simulate([392, 25], {map: 1, favTypes: ['电'], bonus: 95});
  const [caster, ally] = result.members;
  assert.notEqual(caster.p.fruit, ally.p.fruit);
  assert.ok(caster.berries[ally.p.fruit] > 0);
  for (const x of [caster, result.totals, result.totals.asleep, result.totals.awake]) {
    for (const m of [caster, ally]) close(x.berryEnergies[m.p.fruit], x.berries[m.p.fruit] * m.unitBerry);
  }
});

test('图鉴所有可选成员的产出、逐小时曲线、背包状态和日夜明细守恒', () => {
  assert.ok(all.length >= 250);
  for (const p of all) {
    const input = [{id: p.id, config: {level: 70, skillLevel: 8}}], snapshot = JSON.stringify(input);
    const r = T.analyze(input, {bonus: 95, camp: true, berryBonus: 1, foodBonus: 1});
    assert.equal(JSON.stringify(input), snapshot);
    assert.equal(r.hourly.length, 25);
    for (const row of [r.members[0], r.totals]) {
      for (const x of [row, row.awake, row.asleep]) verifyStats(x, p.id);
      for (const k of ['total', 'berryEnergy', 'foodEnergy', 'skillEnergy', 'helps', 'skills']) {
        close(row[k], row.awake[k] + row.asleep[k], p.id);
        close(row[k], r.hourly.at(-1)[k], p.id);
      }
    }
    const full = T.analyze([{...input[0], inventory: 'full'}]).totals;
    close(full.foodCount, 0);
    close(full.skills, 0);
    const unlimited = T.analyze([{...input[0], inventory: 'infinite'}]).totals;
    close(unlimited.overflowHelps, 0);
  }
});

test('轮换与候补的上场时长和能量分摊守恒', () => {
  const r = simulate([25, 392, 150, 701, 6, 9, 3], {sessions: [
    {start: 0, end: 7.5, indices: [0, 1, 2, 3, 4]},
    {start: 7.5, end: 24, indices: [0, 1, 2, 3, 5]}
  ]});
  assert.deepEqual(r.members.map(m => m.activeHours), [24, 24, 24, 24, 7.5, 16.5, 0]);
  close(r.members.at(-1).total, 0);
  close(r.totals.activeHours, 120);
  verifyStats(r.totals);
  close(r.totals.total, sum(r.members.map(m => m.total)));
});

test('21 餐各模式的原料、外部补给、锅量与食谱能量守恒', () => {
  const env = {bonus: 95, camp: true};
  const team = simulate([6, 9, 3, 25, 701], env);
  for (const mode of Object.keys(M.modeLabels)) {
    for (const bottomless of [false, true]) {
      const c = M.normalize({mode, bottomless, cap: 35, inventory: {1: 25, 5: 50, 10: 73}, fill: true, choices: [-1]});
      const p = M.plan(team, env, c);
      assert.equal(p.slots.length, 21);
      assert.equal(p.slots[0].plain, 0);
      assert.equal(p.mealCount, p.slots.filter(s => s.plain > 0).length);
      close(p.mean, sum(p.slots.map(s => s.expected)));
      for (const x of p.slots) {
        assert.ok(sum(x.items.map(([, n]) => n)) <= x.capacity);
        close(x.expected, x.plain * (1 + x.chance * (x.i >= 18 ? 2 : 1)));
      }
      for (const [i, k] of M.keys.entries()) {
        close(p.left[i], p.stock[i] + p.room[i] * 21 + p.short[i] - p.used[i], k);
        assert.ok(p.left[i] > -1e-7);
      }
      if (mode === 'skip') close(p.mean, 0);
      if (['normal', 'fill', 'skip'].includes(mode)) close(sum(p.short), 0);
    }
  }
});

test('会为周日晚餐保留食材，大成功概率为 100% 时均值和抽样一致', () => {
  const env = {bonus: 0}, r = T.analyze([]);
  const c = M.normalize({fill: true, inventory: {5: 7}, choices: Array(20).fill(0).concat(1001), sunRate: 100});
  const p = M.plan(r, env, c);
  assert.equal(p.mealCount, 1);
  assert.equal(p.slots.at(-1).r.id, 1001);
  close(p.mean, p.base * 3);
  assert.ok(M.distribution(p, r.totals).every(n => n === p.mean));
});
