/* Optional full historical comparison, approximately 36k points per model.
   PowerShell: $env:RESEARCH_CHECK='set'; node --test tests/research-engine-reference.test.cjs
   Use 'exact' to run the slower DP, or 'both' to measure compact-tree error. */
'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const path = require('node:path');
const fs = require('node:fs');
const root = path.resolve(process.env.REVIEW_DIST || path.join(__dirname, '..'));
const host = {};
const load = name => new Function('window', fs.readFileSync(path.join(root, name + '.js'), 'utf8'))(host);
for (const f of ['style-data', 'research-data', 'research-engine']) load(f);
const api = host.AtlasResearch;

test('旧图口径 · 天青沙滩 EX 水君的解锁、回落与最高档', () => {
  function point(strength) {
    return api.evaluate({ profile: 'reference', map: 10002, sleep: '深深入眠',
      score: 100, target: 245, strength, camp: true, asOf: '2026-12-11' });
  }
  assert.equal(point(1400000).chance, 0);
  assert.ok(point(1470000).chance > 0.1);
  assert.ok(point(3500000).chance - point(3430000).chance > 0.15);
  assert.ok(point(3850000).chance - point(3920000).chance > 0.1);
  assert.ok(point(6720000).chance - point(6650000).chance > 0.15);
  const top = point(13860000);
  assert.ok(Math.abs(top.chance - 0.4261) < 0.005);
  assert.ok(Math.abs(top.targetCandy - 6.08) < 0.03);
});

function summarize(values) {
  values.sort((a, b) => a - b);
  const at = fraction => values[Math.ceil(fraction * values.length) - 1];
  return { mean: values.reduce((a, b) => a + b, 0) / values.length,
    median: at(0.50), p95: at(0.95), p99: at(0.99), max: at(1) };
}

const sweep = process.env.RESEARCH_CHECK;
test('可选全量回测 · 仅比较有来源图片的历史常驻曲线', {
  skip: !sweep && '设置 RESEARCH_CHECK 为 set、exact 或 both 运行长测'
}, t => {
  assert.ok(['set', 'exact', 'both'].includes(sweep));
  load('encounter-rows');
  const maps = new Map(Object.entries(host.AtlasStyles.islands).map(([id, r]) => [r.name, Number(id)]));
  const models = sweep === 'both' ? ['set', 'exact'] : [sweep];
  const diffs = [];
  for (const model of models) {
    const chance = [], count = [], candy = [];
    let curves = 0, worst = { error: -1 }, invalid = 0;
    for (const p of host.ENCOUNTER_CATALOG) for (const s of p.series) {
      const stamp = /^pks-raenonx-cc-(\d{4})(\d{2})(\d{2})-/.exec(s.source);
      if (!stamp || s.simulated) continue;
      const map = maps.get(s.island);
      assert.ok(map, s.island);
      const asOf = stamp.slice(1, 4).join('-');
      curves++;
      for (const [strength, pct, average, expectedCandy] of s.rows) {
        const o = { map, strength, model, asOf, camp: true, profile: 'reference',
          sleep: p.sleep, target: p.id, score: 100 };
        const v = api.evaluate(o);
        const error = Math.abs(100 * v.chance - pct);
        assert.ok(v.chance >= 0 && v.chance <= 1 && v.chance <= v.targetCount + 1e-8);
        if (pct / 100 > average + 0.00505) invalid++;
        if (error > worst.error) worst = { error, map, target: p.id, strength, pct, predicted: 100 * v.chance };
        count.push(Math.abs(v.targetCount - average));
        candy.push(Math.abs(v.targetCandy - expectedCandy));
        if (models.length === 2) {
          if (model === 'set') diffs.push(100 * v.chance);
          else diffs[chance.length] = Math.abs(diffs[chance.length] - 100 * v.chance);
        }
        chance.push(error);
      }
    }
    const stats = { model, curves, n: chance.length, invalid, worst, pp: summarize(chance),
      count: summarize(count), candy: summarize(candy) };
    t.diagnostic(JSON.stringify(stats));
    assert.ok(curves >= 180 && stats.n >= 36000);
    assert.ok(stats.pp.mean < 1.2 && stats.count.mean < 0.02 && stats.candy.mean < 0.10);
  }
  if (diffs.length) t.diagnostic(JSON.stringify({ betweenModelsPp: summarize(diffs) }));
});
