'use strict';
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const test = require('node:test');
const dir = path.resolve(process.env.REVIEW_DIST || path.join(__dirname, '..'));
const code = file => fs.readFileSync(path.join(dir, file + '.js'), 'utf8');
const read = (host, file) => new Function('window', code(file))(host);
const live = {};
for (const file of ['style-data', 'research-data', 'research-engine']) read(live, file);
const R = live.AtlasResearch;
const UNIT = 38000;
const near = (a, b, eps = 1e-9) => assert.ok(Number.isFinite(a) && Math.abs(a - b) < eps,
  '实际 ' + a + '，期望 ' + b + '，允许误差 ' + eps);
const sum = list => list.reduce((s, v) => s + v, 0);

function invariant(r) {
  near(sum(r.stars), r.count);
  assert.equal(r.slotRewards.length, r.count);
  assert.ok(r.chance >= 0 && r.chance <= 1);
  assert.ok(r.chance <= r.targetCount + 1e-10 && r.targetCount <= r.count + 1e-10);
  assert.ok(r.used <= r.power + 1e-5 && r.usage >= 0 && r.usage <= 1);
  for (const [i, field] of ['shards', 'exp', 'candy', 'targetCount', 'targetCandy'].entries()) {
    near(sum(r.slotRewards.map(s => s[i])), r[field]);
  }
}

function fixture() {
  const rows = [
    // id, star, cost in SPO, flags, restricted, serial, weight
    [1, 1, 1, 0, 0, 2, 1],
    [2, 4, 2, 1, 0, 3, 2],
    [3, 2, 4, 2, 1, 1, 1],
    [1, 2, 2, 0, 0, 6, 1],
    [4, 3, 3, 0, 1, 4, 1.5]
  ].map(([id, star, cost, mask, rare, serial, weight], i) =>
    ({ id, star, cost, mask, rare, serial, weight, shards: 10 + i, exp: 5 + i, candy: 2 + i }));
  const all = rows.map((_, i) => i);
  const levels = [['普通1', 0, all]];
  const islands = { 1: { levels }, 10001: { levels }, 10002: { levels } };
  const starts = [0, 1e6, 2e6, 3e6, 4e6, 5e6];
  const host = {
    AtlasStyles: {
      islands,
      styles: rows.map(r => [r.id, '睡', r.star, r.shards, r.exp, r.candy]),
      pokemon: { 1: ['甲', '浅浅入眠'], 2: ['乙', '安然入眠'], 3: ['丙', '深深入眠'], 4: ['丁', '安然入眠'] }
    },
    AtlasResearchData: {
      islands: { 1: { starts }, 10001: { starts }, 10002: { starts } },
      styles: rows.map(r => [r.cost, r.cost * 2, r.serial, r.mask, r.rare, 0, 1, 0]),
      released: { 1: '2025-12-31' },
      regular: [1], green: [5], cyan: [7],
      rewards: { 10001: [[100, 200, 9]], 10002: [[444, 333, 10]] },
      items: { 0: [{ 93: 5 }, { 93: 8 }], 10002: [{ 93: 7 }] }
    }
  };
  read(host, 'research-engine');
  return { rows, X: host.AtlasResearch };
}

// A small independent textbook enumeration: keep every path, including all
// repeated species, instead of sharing partial histories or cost buckets.
function enumerate(rows, budget, camp) {
  let total = 0, chance = 0, count = 0, candy = 0, shards = 0, exp = 0, used = 0;
  const path = [];
  function walk(left, flags, p) {
    if (path.length === 3 + Number(camp)) {
      total += p;
      if (path.some(r => r.id === 1)) chance += p;
      for (const r of path) {
        if (r.id === 1) count += p;
        candy += p * r.candy;
        shards += p * r.shards;
        exp += p * r.exp;
      }
      used += p * (budget - left) * UNIT;
      return;
    }
    const extra = path.length === 3;
    const allowed = rows.filter(r => !(flags & r.mask));
    const afford = allowed.filter(r => r.cost <= (extra ? budget : left));
    function choose(r, prob) {
      path.push(r);
      walk(extra || !afford.length ? left : left - r.cost, flags | r.mask, p * prob);
      path.pop();
    }
    if (!afford.length) {
      for (const r of allowed) choose(r, 1 / allowed.length);
    } else if (path.length === 2) {
      afford.sort((a, b) => b.cost - a.cost || a.serial - b.serial);
      choose(afford[0], 0.2);
      choose(afford.find(r => !r.rare) || afford[0], 0.8);
    } else {
      const weight = sum(afford.map(r => r.weight));
      for (const r of afford) choose(r, r.weight / weight);
    }
  }
  walk(budget, 0, 1);
  near(total, 1);
  return { chance, targetCount: count, candy, shards, exp, used };
}

test('研究引擎 · 两种树与逐路径枚举一致（重复命中、露营券、低能量、肚皮及特殊名额）', () => {
  const { rows, X } = fixture();
  for (const camp of [false, true]) {
    for (let budget = 0; budget <= 16; budget++) {
      const expected = enumerate(rows, budget, camp);
      for (const model of ['set', 'exact']) {
        const r = X.evaluate({ model, strength: budget * 380, score: 100, target: 1, camp,
          boosts: { 2: 2, 4: 1.5 }, asOf: '2026-12-25' });
        invariant(r);
        for (const [k, v] of Object.entries(expected)) near(r[k], v, 1e-7);
      }
    }
  }
});

test('研究引擎 · 参考图的零能量保底、露营券与不同营地费用', () => {
  const pichu = { profile: 'reference', strength: 0, sleep: '深深入眠', target: 172, camp: true };
  for (const map of [1, 10001]) {
    const a = R.evaluate({ ...pichu, map, model: 'exact' });
    near(a.chance, 0.3439);
    near(a.targetCount, 0.4);
    near(a.targetCandy, 1.6);
    near(a.usage, 0);
    near(R.evaluate({ ...pichu, map, camp: false }).chance, 0.271);
  }
  const c = R.evaluate({ ...pichu, map: 7, target: 390, sleep: '安然入眠' });
  near(c.chance, 1 - (7 / 8) ** 4);
  near(c.targetCount, 0.5);
  const ex = R.evaluate({ ...pichu, map: 10001, strength: 30000 });
  near(ex.chance, 0.4049, 0.0001);
  near(ex.targetCandy, 1.94, 0.005);
  const low = R.evaluate({ ...pichu, map: 10002, target: 742, sleep: '安然入眠', strength: 60000 });
  near(low.chance, 1 - (6 / 7) ** 4);
  const zero = R.draw({ profile: 'rice', sleep: '无特征', map: 1, strength: 0 });
  assert.ok(zero.rows.every(r => r.id === 19 && r.star === 1 && r.fallback));
  const rice = { profile: 'rice', sleep: '深深入眠', map: 1, strength: 0, target: 172 };
  near(R.evaluate({ ...rice, mixed: true }).targetCount, 1);
  near(R.evaluate({ ...rice, mixed: true, target: 19 }).targetCount, 2);
  near(R.evaluate(rice).targetCount, 3);
  const cyan = R.draw({ profile: 'rice', sleep: '深深入眠', map: 10002, strength: 10000 });
  assert.ok(cyan.rows.every(r => r.id === 174 && r.star === 1 && r.cost === 2052000));
});

test('研究引擎 · 九岛数量门槛按睡意之力，等级按卡比兽能量', () => {
  const maps = Object.keys(live.AtlasResearchData.islands);
  assert.equal(maps.length, 9);
  for (const map of maps) {
    const { starts } = live.AtlasResearchData.islands[map];
    assert.equal(starts.length, 6);
    for (let i = 1; i < starts.length; i++) {
      for (const delta of [-1, 0]) {
        const strength = starts[i] + delta;
        const q = R.pool({ map, strength, score: 1 });
        assert.equal(q.slots, i + (delta < 0 ? 2 : 3));
        assert.equal(q.power, strength);
      }
    }
    const a = R.pool({ map, strength: 456789, score: 63, multiplier: 1.5 });
    const b = R.pool({ map, strength: 456789, score: 100, multiplier: 4 });
    assert.equal(a.rank, b.rank);
    assert.equal(a.power, Math.floor(456789 * 63 * 1.5));
    assert.equal(a.rows.filter(r => r.enabled).length, b.rows.filter(r => r.enabled).length);
    assert.ok(a.rows.every(r => r.cost > 0 && Number.isInteger(r.cost / UNIT)));
  }
});

test('研究引擎 · EX 参数分层，活动物品按指定宝可梦、活动、星级依次取数', () => {
  const { X } = fixture();
  const row = (map, profile, opts = {}) => X.pool({ map, profile, ...opts }).rows[0];
  const base = { itemId: 93, itemRates: [3, 7, 8, 13] };
  assert.equal(row(10001, 'atlas').cost, 5 * UNIT);
  assert.equal(row(10002, 'atlas').cost, 7 * UNIT);
  assert.equal(row(10002, 'reference').cost, 7 * UNIT);
  assert.equal(row(10002, 'rice').cost, 2 * UNIT);
  assert.equal(row(10001, 'atlas').exp, 200);
  assert.equal(row(10002, 'atlas').candy, 10);
  assert.equal(row(10002, 'rice').exp, 5);
  assert.equal(row(10002, 'reference').shards, 10);
  assert.equal(row(10002, 'atlas', base).items, 7);
  assert.equal(row(10001, 'atlas', base).items, 0);
  assert.equal(row(1, 'atlas', base).items, 5);
  assert.equal(row(1, 'atlas', { ...base, itemId: 111 }).items, 0);
  assert.equal(row(1, 'atlas', { ...base, itemId: 0 }).items, 3);
  assert.equal(row(1, 'atlas', { ...base, itemOverrides: { 1: [11, 12, 13, 14] } }).items, 11);
  assert.equal(row(1, 'atlas', { ...base, itemOverrides: { 1: 0 } }).items, 0);
});

test('研究引擎 · 正式费表和奖励表按睡姿索引逐行对齐，EX 物品不跨岛借用', () => {
  const data = live.AtlasResearchData, styles = live.AtlasStyles.styles;
  for (const key of ['regular', 'green', 'cyan']) assert.equal(data[key].length, styles.length);
  for (const map of Object.keys(data.islands).map(Number)) {
    const group = map >= 10000 ? map : 0;
    const costs = map === 10001 ? data.green : map === 10002 ? data.cyan : data.regular;
    const rows = R.pool({ map, strength: 1e9, itemId: 107 }).rows;
    assert.equal(new Set(rows.map(r => r.index)).size, rows.length);
    for (const row of rows) {
      const i = row.index, base = styles[i], rates = data.items[group][i];
      assert.equal(row.id, base[0]);
      assert.equal(row.star, base[2]);
      assert.equal(row.items, rates[107] ?? 0);
      assert.deepEqual([row.shards, row.exp, row.candy],
        group ? data.rewards[group][i] : base.slice(3, 6));
      if (costs[i]) assert.equal(row.cost, costs[i] * UNIT);
      else assert.ok(Number.isSafeInteger(row.cost) && row.cost > 0);
    }
    if (group) {
      const old = R.pool({ map, strength: 1e9, itemId: 36, profile: 'reference' }).rows;
      old.forEach((r, i) => {
        assert.equal(r.cost, rows[i].cost);
        assert.deepEqual([r.shards, r.exp, r.candy], styles[r.index].slice(3, 6));
        assert.equal(r.items, 0);
      });
    }
  }
});

test('研究引擎 · 限定池、物种与睡姿筛选不污染下一次查询', () => {
  const opts = { map: 1, strength: 7e6, sleep: '深深入眠', target: 9009 };
  const find = o => R.pool(o).rows.filter(r => r.id === o.target && r.extra);
  assert.ok(find(opts).length);
  assert.ok(find(opts).every(r => !r.enabled));
  const active = { ...opts, include: [9009], boosts: { 9009: 6 } };
  assert.ok(find(active).every(r => r.enabled && r.weight === 6));
  assert.ok(find({ ...active, asOf: '2026-12-11' }).every(r => !r.enabled));
  assert.ok(find({ ...active, sleep: '浅浅入眠' }).every(r => !r.enabled));
  assert.ok(find({ ...active, sleep: '浅浅入眠', mixed: true }).every(r => r.enabled));
  const full = R.evaluate(active);
  const some = R.evaluate({ ...active, targetStar: 1 });
  assert.ok(full.targetCount > some.targetCount && some.targetCount > 0);
  assert.equal(R.evaluate(opts).chance, 0);
  assert.equal(R.evaluate({ ...active, exclude: [9009] }).chance, 0);
});

test('研究引擎 · 逐只余额、一次肚皮、特殊熏香预占且额外抽取不扣能量', () => {
  for (let seed = 0; seed < 80; seed++) {
    const r = R.draw({ map: 10001, sleep: '深深入眠', mixed: true,
      strength: 8e6, score: 95, multiplier: 3, camp: true, incense: 244, target: 244, seed });
    invariant(r);
    assert.equal(r.rows.length, r.slots + 2);
    assert.ok(r.rows.filter(row => row.mask & 1).length <= 1);
    assert.equal(r.rows.filter(row => row.mask & 2).length, 1);
    assert.equal(r.rows.at(-1).id, 244);
    assert.equal(r.rows.at(-1).kind, 'incense');
    assert.equal(r.rows.at(-2).kind, 'camp');
    assert.equal(r.rows.at(-3).kind, 'last');
    assert.equal(r.targetCount, 1);
    assert.equal(r.rows[0].before, r.power);
    for (let j = 0; j < r.rows.length; j++) {
      const row = r.rows[j];
      if (j < Math.floor(r.slots * 0.3)) assert.equal(row.sleep, '深深入眠');
      if (j) assert.equal(row.before, r.rows[j - 1].after);
      assert.equal(row.before - row.after, j >= r.slots || row.fallback ? 0 : row.cost);
      assert.ok(row.after >= 0);
    }
    assert.equal(r.rows.at(-1).after + r.used, r.power);
  }
});

test('研究引擎 · 4000 次分类统计口径及大样本蒙特卡洛交叉验证', () => {
  const o = { target: 1, map: 5, strength: 980000, sleep: '浅浅入眠',
    boosts: { 1: 4 }, seed: 17, asOf: '2026-12-25', camp: true };
  const detail = R.evaluate({ ...o, details: true, model: 'mc', samples: 4000 });
  invariant(detail);
  for (const entries of [detail.byStyle, detail.byPokemon]) {
    near(sum(entries.map(r => r.count)), detail.count);
    for (const k of ['shards', 'exp', 'candy', 'items']) near(sum(entries.map(r => r[k])), detail[k], 1e-6);
    assert.ok(entries.every(r => r.chance > 0 && r.chance <= 1 && r.chance <= r.count));
  }
  const mon = detail.byPokemon.find(r => r.id === 1);
  near(mon.candy, detail.targetCandy);
  near(mon.chance, detail.chance);
  const sampled = R.evaluate({ ...o, model: 'mc', samples: 100000 });
  const exact = R.evaluate({ ...o, model: 'exact' });
  const fast = R.evaluate({ ...o, model: 'set' });
  for (const a of [sampled, fast]) {
    invariant(a);
    near(a.chance, exact.chance, 0.009);
    near(a.targetCount, exact.targetCount, 0.02);
    near(a.shards / exact.shards, 1, 0.01);
    near(a.candy / exact.candy, 1, 0.01);
  }
  assert.deepEqual(R.draw(o), R.draw(o));
});

test('研究引擎 · 分睡按位置扣减奖励，保留原始次序、命中率与期望只数', () => {
  const o = { map: 6, strength: 1e7, score: 50, sleep: '深深入眠', target: 172,
    itemRates: [1, 2, 3, 4] };
  const a = R.evaluate({ ...o, camp: true }), b = R.evaluate(o);
  const snapshot = JSON.stringify([a, b]);
  const r = R.combine(a, b);
  invariant(r);
  assert.ok(b.items > 0);
  near(r.items, a.items);
  assert.equal(r.reduced, 7);
  near(r.chance, 1 - (1 - a.chance) * (1 - b.chance));
  near(r.targetCount, a.targetCount + b.targetCount);
  const rest = b.slotRewards.slice(1);
  near(r.targetCandy, a.targetCandy + b.slotRewards[0][4] + sum(rest.map(s => s[3])));
  near(r.shards, a.shards + b.slotRewards[0][0] + sum(rest.map(s => s[0])) / 2);
  near(r.exp, a.exp + b.slotRewards[0][1] + sum(rest.map(s => s[1])) / 2);
  near(r.candy, a.candy + b.slotRewards[0][2] + 7);
  assert.equal(JSON.stringify([a, b]), snapshot);
});

test('研究引擎 · 极大预算、主动取消、错误后的再次计算', () => {
  const opts = { map: 10001, target: 1, sleep: '无特征', strength: 1e9, multiplier: 4 };
  const exact = R.evaluate({ ...opts, model: 'exact' });
  invariant(exact);
  near(R.evaluate(opts).shards, exact.shards);
  for (const model of ['set', 'exact', 'mc']) {
    const normal = { ...opts, model, strength: 310000, multiplier: 1, seed: 33 };
    const first = R.evaluate(normal);
    let n = 0;
    assert.throws(() => R.evaluate({ ...normal, cancelled: () => ++n > 1 }), { name: 'AbortError' });
    assert.deepEqual(first, R.evaluate(normal));
  }
  for (const invalid of [{ score: 0 }, { map: 8 }, { multiplier: NaN }, { sleep: '幽灵' },
      { model: 'bad' }, { model: 'mc', samples: -1 }, { incense: 987654321 }]) {
    assert.throws(() => R.evaluate(invalid));
  }
});

test('研究引擎 · 熏香目录按发放记录和营地筛选，试算项不会被活动开关误解锁', () => {
  const expected = new Set(live.AtlasStyles.styles.map(s => s[0]));
  const asOf = '2026-12-25';
  const first = R.incenses({ map: 1, asOf });
  assert.deepEqual(new Set(first.map(r => r.id)), expected);
  assert.equal(first.length, expected.size);
  assert.equal(first.filter(r => r.status !== 'unknown').length, 107);
  assert.equal(first.find(r => r.id === 25).available, true);
  assert.equal(first.find(r => r.id === 26).status, 'unknown');
  assert.equal(first.find(r => r.id === 26).available, false);
  assert.equal(first.find(r => r.id === 371).status, 'event');
  assert.equal(first.find(r => r.id === 371).available, false);
  assert.equal(first.find(r => r.id === 872).available, true);
  assert.equal(first.find(r => r.id === 873).available, false);
  assert.equal(first.find(r => r.id === 245).status, 'regular');
  const su = first.find(r => r.id === 245);
  assert.deepEqual(su.maps, [1, 2, 5, 10001, 10002]);
  su.maps.length = 0;
  su.name = '修改外部副本';
  const another = R.incenses({ map: 4, include: [245], asOf }).find(r => r.id === 245);
  assert.deepEqual(another.maps, [1, 2, 5, 10001, 10002]);
  assert.equal(another.name, '水君');
  assert.equal(another.status, 'other');
  assert.equal(another.available, false);
  assert.throws(() => R.incenses({ map: 987 }));
  assert.throws(() => R.incenses({ asOf: 'invalid' }));
  assert.throws(() => R.draw({ incense: [1, 2] }));
  assert.throws(() => R.evaluate({ incense: '无效编号' }));
  assert.throws(() => R.evaluate({ incense: 0.1 }));
});

test('研究引擎 · 熏香按本地时钟处理活动岛屿开放、结束和常驻地区', () => {
  const allowed = (id, map, asOf) => R.incenses({ map, asOf, include: [id] }).find(r => r.id === id).available;
  for (const map of [1, 10001]) {
    assert.equal(allowed(9009, map, '2026-12-21T14:59'), false);
    assert.equal(allowed(9009, map, '2026-12-21T15:00'), true);
    assert.equal(allowed(9009, map, '2027-01-04T03:59'), true);
    assert.equal(allowed(9009, map, '2027-01-04T04:00'), false);
    assert.equal(allowed(9009, map, '2027-01-05'), false);
    assert.equal(allowed(371, map, '2026-06-28'), true);
    assert.equal(allowed(371, map, '2026-06-29'), false);
    assert.equal(allowed(759, map, '2026-11-22'), true);
    assert.equal(allowed(759, map, '2026-11-23'), false);
  }
  assert.equal(allowed(7006, 1, '2026-12-21T03:59'), false);
  assert.equal(allowed(7006, 1, '2026-12-21T04:00'), true);
  assert.equal(allowed(7006, 1, '2027-01-04T04:00'), false);
  assert.equal(allowed(7006, 4, '2027-01-04T04:00'), true);
  assert.equal(allowed(7006, 10001, '2027-01-04T04:00'), true);
  assert.equal(allowed(9007, 2, '2026-08-23'), true);
  assert.equal(allowed(9007, 2, '2026-09-01'), false);
  assert.equal(allowed(9007, 1, '2026-09-01'), true);
  assert.equal(allowed(92, 10001, '2026-11-08'), true);
  assert.equal(allowed(92, 10001, '2026-11-09'), false);
  assert.equal(allowed(243, 3, '2025-09-15'), true);
  assert.equal(allowed(243, 3, '2025-09-23'), false);
});

test('研究引擎 · 九岛每种已知可用熏香在零睡意之力都保底一星，露营先于熏香', () => {
  const asOf = '2026-12-25';
  for (const map of Object.keys(live.AtlasStyles.islands).map(Number)) {
    const options = R.incenses({ map, asOf });
    for (const { id, available, maps } of options) {
      assert.equal(available, maps.includes(map));
      if (!available) continue;
      const o = { map, asOf, incense: id, target: id, strength: 0, camp: true, seed: id };
      const r = R.draw(o), incense = r.rows.at(-1);
      assert.equal(r.count, 5);
      assert.equal(r.rows.at(-2).kind, 'camp');
      assert.equal(incense.kind, 'incense');
      assert.equal(incense.id, id);
      assert.equal(incense.star, 1);
      assert.equal(incense.after, 0);
      assert.equal(incense.fallback, true);
      assert.equal(r.chance, 1);
      for (const model of ['set', 'exact']) {
        const theory = R.evaluate({ ...o, model });
        assert.equal(theory.chance, 1);
        near(theory.slotRewards.at(-1)[3], 1);
        near(theory.slotRewards.at(-1)[4], incense.candy);
      }
    }
  }
});

test('研究引擎 · 熏香仅按起始睡意之力判定星级，营地自然池、睡眠类型与加权不影响它', () => {
  const o = { map: 1, score: 100, camp: true, sleep: '深深入眠', target: 1, incense: 1,
    targetStar: 3, boosts: { 1: 100 }, exclude: [1], strength: 99180 };
  assert.ok(!R.pool({ ...o, sleep: '无特征' }).rows.some(r => r.id === 1 && r.star === 3));
  for (const model of ['set', 'exact', 'mc']) {
    const opts = { ...o, model, seed: 77, samples: 30000 };
    const v = R.evaluate(opts);
    near(v.chance, 1 / 3, model === 'mc' ? 0.01 : 1e-9);
    near(v.chance, v.targetCount);
    near(v.targetCandy, 9 * v.chance);
    near(v.used, R.evaluate({ ...opts, incense: 0 }).used, model === 'mc' ? 20000 : 1e-6);
    near(R.evaluate({ ...opts, strength: 99179 }).chance, 0);
    const raikou = { ...opts, target: 243, targetStar: 2, incense: 243, strength: 1159760 };
    near(R.evaluate(raikou).chance, 0.5, model === 'mc' ? 0.01 : 1e-9);
    near(R.evaluate({ ...raikou, strength: 1159759 }).chance, 0);
  }
});

test('研究引擎 · 二睡熏香使用对应 EX 奖励并纳入第 11 只起扣减，不再掉落活动道具', () => {
  for (const [map, shards, exp, candy] of [[1, 4844, 1054, 11], [10001, 12242, 2664, 13],
      [10002, 12393, 2697, 13]]) {
    const o = { map, score: 50, strength: 0, target: 245, sleep: '安然入眠', itemRates: [1, 2, 3, 4] };
    const first = R.evaluate({ ...o, strength: 100000000, camp: true });
    const second = R.evaluate({ ...o, incense: 245 });
    assert.equal(first.count, 9);
    const slot = second.slotRewards.at(-1);
    for (const [i, v] of [shards, exp, candy, 1, candy].entries()) near(slot[i], v);
    const total = R.combine(first, second);
    assert.equal(total.reduced, 3);
    near(total.items, first.items);
    near(total.chance, 1);
    near(total.targetCandy, 1);
    near(total.slotRewards.at(-1)[0], shards / 2);
    near(total.slotRewards.at(-1)[1], exp / 2);
    near(total.slotRewards.at(-1)[2], 1);
  }
});

test('研究引擎 · 百变怪在 EX 熏香位可以跨岛变形，四星变形与大肚上睡分开处理', () => {
  for (const map of [10001, 10002]) {
    const options = { map, incense: 132, target: 132, strength: 100000000, camp: true };
    const found = new Map();
    let bellyAndTransform = false;
    for (let seed = 0; seed < 300; seed++) {
      const v = R.draw({ ...options, seed });
      const extra = v.rows.at(-1);
      assert.equal(extra.kind, 'incense');
      found.set(extra.serial, [extra.shards, extra.exp, extra.candy]);
      const belly = v.rows.filter(r => r.mask & 1);
      assert.ok(belly.length <= 1);
      if (belly.length && extra.star === 4 && !extra.mask) bellyAndTransform = true;
    }
    assert.equal(found.size, 12);
    assert.ok(bellyAndTransform);
    assert.deepEqual(found.get(623), found.get(858));
    for (const serial of [322, 324, 325, 326, 327]) assert.deepEqual(found.get(serial), found.get(371));
    if (map === 10002) assert.deepEqual(found.get(213), [9120, 5092, 14]);
  }
});
