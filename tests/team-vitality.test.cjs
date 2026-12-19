'use strict';
const {test} = require('node:test');
const assert = require('node:assert/strict');
const path = require('node:path');
const dist = process.env.ATLAS_DIST || path.resolve(__dirname, '..');
global.window = global;
for (const name of ['dex-data', 'eval-engine', 'team-engine']) require(path.join(dist, name + '.js'));

const make = (id, startEnergy = 100, nature = 'neutral', inventory = 'infinite') => ({
  id: String(id), startEnergy, inventory, config: {level: 70, nature, skillLevel: 7}
});
const full = (id, start, nature) => make(id, start, nature, 'full');
const day = (members, opts = {}) => AtlasTeam.analyzeDay(members, {meals: [], ...opts});
const point = (r, kind, t) => r.vitality.points.find(p => p.kind === kind && (t == null || p.t === t));
const sum = list => list.reduce((a, b) => a + b, 0);
const near = (n, expected, tolerance = 1e-7) =>
  assert.ok(Math.abs(n - expected) <= tolerance, n + ' ≠ ' + expected + ' ± ' + tolerance);

test('按分钟设置作息，睡前补收一次，整夜无定时收取，次晨先睡眠回复再结算技能', () => {
  const r = day([make(199)], {wake: 9, checkHours: 75 / 60, sleepHours: 497 / 60});
  const v = r.vitality;
  assert.equal(v.awake, 943);
  assert.deepEqual(v.visits.map(x => x.t), [...Array.from({length: 12}, (_, i) => (i + 1) * 75), 943, 1440]);
  assert.equal(point(r, 'bed').t, 943);
  const morning = v.points.filter(p => p.t === 1440);
  assert.deepEqual(morning.map(p => p.kind), ['preWake', 'wake', 'morning']);
  near(r.members[0].endEnergy, morning[0].values[0]);
  assert.ok(morning[0].values[0] < morning[1].values[0] && morning[1].values[0] < morning[2].values[0]);
  near(r.members[0].asleep.skills, v.visits.at(-1).singles);
  assert.equal(r.hourly.length, 25);
});

// Leave enough time for charges. At the one daytime collection every target
// has room for both heals, so each change in mean energy gives a hit count.
function cheer(id, tied = false) {
  const members = [make(id), ...[1, 2, 3, 4].map(i => full(25, 100 + (tied ? 0 : 5 * i)))];
  const r = day(members, {sleepHours: 8, checkHours: 16, skillBoost: 1.5});
  const before = point(r, 'before', 960), after = point(r, 'bed');
  const hits = members.map((_, i) => (after.values[i] - before.values[i]) / 44);
  const first = r.members[0].hourly[16].ready / 100;
  const count = r.members[0].awake.skills;
  near(sum(hits), count);
  near(r.vitality.visits[0].singles, count);
  return {hits, first, second: count - first};
}

test('五人单奶可选中自己，偏向唯一最低者，全队同活力时公平分配', () => {
  const {hits, first, second} = cheer(37);
  near(second, 0);
  assert.ok(first > 0.4);
  near(hits[0] / first, 0.7, 0.1);
  for (const n of hits.slice(1)) near(n / first, 0.075, 0.065);
  const tied = cheer(37, true);
  for (const n of tied.hits) near(n / tied.first, 0.2, 0.1);
});

test('双蓄积单奶按第一发回复后的新最低者重选，不能沿用同一个活力快照', () => {
  const {hits, first, second} = cheer(199);
  assert.ok(second > 0.6);
  // If the first heal landed on the lowest, the original second-lowest
  // takes its place. Otherwise the original lowest still has priority.
  near(hits[0], first * 0.7 + second * (0.7 * 0.075 + 0.3 * 0.7), 0.13);
  near(hits[1], first * 0.075 + second * (0.7 * 0.7 + 0.3 * 0.075), 0.13);
  assert.ok(hits[1] > Math.max(...hits.slice(2)));
});

test('单奶按受疗者性格加减，实际回复和溢出相加等于每次应回复量', () => {
  const r = day([make(199, 150), full(25, 150, 'Bold'), full(26, 150, 'Lonely')], {checkHours: 1});
  const {single, points, visits} = r.vitality;
  single.forEach((row, i) => {
    assert.ok(row.hits > 0 && row.received > 0 && row.missed >= 0 && row.missed <= 1);
    near(row.received + row.waste, [44, 52.8, 38.7][i] * row.hits);
  });
  assert.ok(sum(single.map(x => x.waste)) > 0);
  near(sum(single.map(x => x.hits)), sum(visits.map(v => v.singles)));
  for (const p of points) for (const trial of p.trials) assert.ok(trial.every(x => x >= 0 && x <= 150));
});

test('蹭蹭脸颊的奖励由被奶者获得，额外发动不重复叠加', () => {
  const r = day([make(777), full(19)], {skillBoost: 1.5, checkHours: 1.5});
  const ally = r.members[1];
  assert.ok(ally.bonusSkills > 0);
  near(ally.skills, ally.bonusSkills);
  assert.ok(ally.bonusSkills <= r.vitality.single[1].hits);
  for (const visit of r.vitality.visits) for (const log of visit.logs) {
    const bonus = log.filter(event => event.from === 1);
    assert.ok(bonus.length <= 1);
    if (bonus.length) assert.ok(log.some(event => event.from === 0 && event.to === 1 && event.single));
  }
});

test('始终满包不触发技能，吃饭重置十分钟衰减计时，料理不乘性格', () => {
  const r = day([full(199, 10, 'Bold'), full(25, 10, 'Lonely')], {meals: [5 / 60], checkHours: 0.25});
  near(r.totals.skills, 0);
  near(r.totals.foodCount, 0);
  assert.ok(r.totals.berryCount > 0);
  assert.deepEqual(point(r, 'meal').values, [19, 19, 19]);
  assert.deepEqual(point(r, 'tick', 10).values, [19, 19, 19]);
  assert.deepEqual(point(r, 'before', 15).values, [18, 18, 18]);
});

test('睡眠回复奖励提高全队回复，只有持有者上限提升到 105', () => {
  const holder = full(25);
  holder.config.subskills = ['energy'];
  const r = day([holder, full(37, 100, 'Lonely')], {sleepHours: 8.5});
  assert.deepEqual(point(r, 'preWake').values, [0, 0, 0]);
  assert.deepEqual(point(r, 'wake').values, [105, 100, 102.5]);
  const control = day([full(37, 100, 'Lonely')], {sleepHours: 8.5});
  near(point(control, 'wake').values[0], 88);
});

test('夜间轮换只切换在场队员，候补不计入平均活力，不产生额外收取', () => {
  const r = day([full(25), full(26, 80), full(37), full(19, 50)], {
    checkHours: 4, sleepHours: 8.5, sessions: [
      {start: 0, end: 4, indices: [0, 1]}, {start: 4, end: 20, indices: [1, 2]},
      {start: 20, end: 24, indices: [1, 3]}
    ]
  });
  assert.deepEqual(r.vitality.visits.map(v => v.t), [240, 480, 720, 930, 1440]);
  assert.deepEqual(point(r, 'shift', 240).values, [null, 56, 100, null, 78]);
  assert.deepEqual(point(r, 'shift', 1200).values, [null, 0, null, 50, 25]);
  r.members.forEach((m, i) => near(m.activeHours, [4, 24, 16, 4][i]));
});

test('固定模式统一使用队伍活力，仍估算技能产出，保留个人配置', () => {
  const input = [make(199, 12), make(25, 90)];
  const r = day(input, {dynamicEnergy: false, startEnergy: 51, meals: [1, 5, 10]});
  assert.ok(r.totals.skills > 0);
  for (const p of r.vitality.points) assert.deepEqual(p.values, [51, 51, 51]);
  assert.deepEqual(input.map(m => m.startEnergy), [12, 90]);
});

test('相同设定可复现，调换队伍位置不改变各自的模拟结果', () => {
  const input = [make(199, 36), make(777, 64), make(19), make(700, 78), make(25)];
  const opts = {meals: [0.5, 5.5, 11.5], checkHours: 2.25};
  const r = day(input, opts), other = day([...input].reverse(), opts);
  assert.deepEqual(r.vitality, day(input, opts).vitality);
  near(r.totals.total, other.totals.total);
  assert.deepEqual(r.vitality.single, [...other.vitality.single].reverse());
  for (const [i, p] of r.vitality.points.entries()) {
    const reverse = other.vitality.points[i].values;
    assert.deepEqual(p.values.slice(0, -1), reverse.slice(0, -1).reverse());
    near(p.values.at(-1), reverse.at(-1));
  }
});

test('睡眠时交换另一名成员，留队伙伴的蓄积和整点就绪率不中断', () => {
  const a=day([make(199),full(25),full(26)],{sessions:[
    {start:0,end:20,indices:[0,1]},{start:20,end:24,indices:[0,2]}
  ]});
  const r=a.members[0].hourly;
  assert.ok(r[19].ready>0 && r[20].ready>=r[19].ready && r[21].ready>=r[20].ready);
  assert.ok(!a.vitality.visits.some(v=>v.t===1200));
});

test('全天候补不改变其余队员的模拟，起床即用餐保留餐前状态',()=>{
  const env={meals:[0],sessions:[{start:0,end:24,indices:[0,1]}]};
  const team=[make(199,50),make(700,70)];
  const a=day(team,env),b=day([...team,make(1)],env);
  near(a.totals.total,b.totals.total);
  near(point(a,'start').values[0],50);
  near(point(a,'meal').values[0],55);
});

test('双满包暴飞龙队中，拉帝亚斯每发治愈波动计两名不同受疗者，排除沙奈朵群疗', () => {
  const team = [373, 282, 373, 381, 380].map(id => ({
    ...make(id, 100, 'neutral', id === 373 ? 'full' : 'normal'),
    config: {level: 80, nature: 'neutral', skillLevel: 6}
  }));
  const r = day(team, {wake: 7, sleepHours: 8.5, checkHours: 1, camp: true, bonus: 95, meals: [.5, 5.5, 11.5]});
  const {single, visits} = r.vitality, casts = r.members[4].skills;
  assert.ok(casts > 0 && r.members[1].healing > 0);
  near(sum(visits.map(v => v.singles)), 0);
  near(sum(visits.map(v => v.pulses)), casts);
  near(sum(visits.map(v => v.pulseHits)), 2 * casts);
  near(sum(single.map(x => x.hits)), 2 * casts);
  for (const x of single) near(x.received + x.waste, 22 * x.hits);
  let checked = 0;
  for (const {logs} of visits) for (const log of logs) {
    const pairs = new Map();
    for (const a of log.filter(a => a.pulse > 0)) {
      assert.equal(a.from, 4);
      assert.equal(a.single, false);
      if (!pairs.has(a.pulse)) pairs.set(a.pulse, []);
      pairs.get(a.pulse).push(a.to);
    }
    for (const pair of pairs.values()) {
      assert.equal(pair.length, 2);
      assert.notEqual(pair[0], pair[1]);
      checked++;
    }
  }
  assert.ok(checked > 0);
});

test('拉帝亚斯单独上场每发只回复自身一次，溢出单独记账', () => {
  const r = day([make(380, 150)], {checkHours: 1});
  const {single: [row], visits} = r.vitality;
  assert.ok(row.received > 0 && row.waste > 0);
  near(row.hits, r.members[0].skills);
  near(sum(visits.map(v => v.pulseHits)), row.hits);
  near(row.received + row.waste, 22 * row.hits);
});

test('治愈波动与普通单奶同时上场，发动次数分开，受疗人次合计', () => {
  const r = day([make(380), make(199)]);
  const {single, visits} = r.vitality, [latias, slowking] = r.members;
  assert.ok(latias.skills > 0 && slowking.skills > 0);
  near(sum(visits.map(v => v.pulses)), latias.skills);
  near(sum(visits.map(v => v.singles)), slowking.skills);
  near(sum(single.map(x => x.hits)), 2 * latias.skills + slowking.skills);
  near(sum(single.map(x => x.received + x.waste)), latias.healing + slowking.healing);
});

test('拉帝亚斯满包未发动时，群疗和自疗不产生单奶记录', () => {
  const r = day([full(380), make(282), make(19)]);
  assert.ok(r.members[1].healing > 0 && r.members[2].healing > 0);
  for (const v of r.vitality.visits) near(v.singles + v.pulses + v.pulseHits, 0);
  for (const row of r.vitality.single) {
    near(row.hits + row.received + row.waste, 0);
    near(row.missed, 1);
  }
});
