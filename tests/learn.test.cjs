'use strict';
const { test } = require('node:test');
const assert = require('node:assert/strict');
const { readFileSync } = require('node:fs');
const { join } = require('node:path');
const { runInNewContext } = require('node:vm');

const read = file => readFileSync(join(__dirname, '..', file), 'utf8');
const context = { window: {}, URLSearchParams };
function load(file) {
  runInNewContext(read(file), context, { filename: file });
}
load('learn-data.js');
load('learn.js');
const api = context.window.AtlasLearn;
const { sections, sources, editions, routines } = context.window.AtlasLearnData;
const articles = sections.flat();
const ids = articles.map(row => row[0]);
const initialEditions = Object.keys(editions);
for (const lang of ['en', 'ja', 'ko']) load('learn-' + lang + '.js');
context.window.AtlasLocale = { lang: 'zh-Hant', t: s => s.replaceAll('睡眠分数', '睡眠分數') };

test('guide loads independently and picks up lazy language scripts', () => {
  assert.deepEqual(initialEditions, ['zh-Hans']);
  for (const lang of ['en', 'ja', 'ko']) {
    assert.equal(api.edition(lang), editions[lang]);
  }
  const traditional = api.edition('zh-Hant');
  assert.match(traditional.content.score[0], /睡眠分數/);
  assert.match(editions['zh-Hans'].content.score[0], /睡眠分数/);
  assert.equal(traditional.tools['map-rewards'], editions['zh-Hans'].tools['map-rewards']);
});

test('chapters and translations cover every deep link, tool and exercise', () => {
  const page = read('index.html');
  assert.ok(articles.length >= 56);
  assert.equal(new Set(ids).size, ids.length);
  assert.equal(api.topicFromHash('#learn?topic=missing').id, 'start');
  assert.equal(api.topicFromHash('#learn?topic=constructor').id, 'start');
  for (const [lang, copy] of Object.entries(editions)) {
    assert.deepEqual(Object.keys(copy).sort(), Object.keys(editions['zh-Hans']).sort(), lang);
    assert.equal(copy.categories.length, sections.length);
    assert.deepEqual(Object.keys(copy.content).sort(), [...ids].sort());
    for (const [id, tool, references, exercise] of articles) {
      assert.equal(api.topicFromHash('#learn?topic=' + id).id, id);
      assert.equal(copy.content[id].length, 4, lang + ' ' + id);
      assert.ok(copy.content[id].every(text => text.trim().length > 4), lang + ' ' + id);
      assert.ok(copy.tools[tool], lang + ' ' + tool);
      const detailPage = {
        'xp-budget': 'experience', 'xp-q-mix': 'experience', 'xi-load': 'experience',
        'sb-goals': 'styles', 'meal-journal': 'kitchen', 'recipe-level': 'kitchen', 'tm-builder': 'team'
      }[tool];
      if (detailPage) {
        assert.ok(page.includes("'" + tool + "':['" + detailPage + "'"), 'missing detail route ' + tool);
      } else if (tool === 'friendship' || tool === 'ledger') {
        assert.ok(page.includes('id="' + tool + '"') && page.includes(tool + ":'Atlas"), 'missing notebook ' + tool);
      } else {
        assert.ok(page.includes('href="#' + tool + '"'), 'missing tool route ' + tool);
      }
      if (exercise) assert.equal(copy.exercises[exercise].length, ['stock','pace','snack'].includes(exercise) ? 5 : 4);
      assert.ok(references.length);
      for (const key of references) {
        assert.ok(copy.refs[sources[key].kind]);
        const url = new URL(api.sourceURL(key, lang));
        assert.equal(url.protocol, 'https:');
        assert.ok(['www.pokemonsleep.net', 'support.pokemon.com', 'www.serebii.net', 'wikiwiki.jp'].includes(url.host));
        assert.doesNotMatch(url.href, /undefined|[{}]/);
      }
    }
  }
  assert.equal(api.sourceURL('overview', 'ja'), 'https://www.pokemonsleep.net/pokemon/');
  assert.equal(api.sourceURL('overview', 'zh-Hant'), 'https://www.pokemonsleep.net/zh/pokemon/');
  for (const news of Object.keys(sources).filter(key => sources[key].ids)) {
    assert.equal(new Set(Object.values(sources[news].ids)).size, 4, 'localized news ids: ' + news);
    assert.equal(api.sourceURL(news, 'zh-Hant'), api.sourceURL(news, 'zh-Hans'));
    assert.match(api.sourceURL(news, 'zh-Hant'), /\/zh\/news\/\d+\/$/);
    assert.match(api.sourceURL(news, 'ko'), /\/ko\/news\/\d+\/$/);
    assert.match(api.sourceURL(news, 'ja'), /\.net\/news\/\d+\/$/);
    assert.match(api.sourceURL(news, 'en'), /\/en\/news\/\d+\/$/);
  }
});

test('each reference is used, has a distinct label per topic, and resolves in each language', () => {
  assert.deepEqual([...new Set(articles.flatMap(row => row[2]))].sort(), Object.keys(sources).sort());
  for (const lang of ['zh-Hans', 'zh-Hant', 'en', 'ja', 'ko']) {
    const copy = api.edition(lang);
    for (const [id, , refs] of articles) {
      const names = refs.map(key => copy.refs[sources[key].kind]);
      assert.equal(new Set(names).size, refs.length, lang + ' ' + id);
      const targets = refs.map(key => new URL(api.sourceURL(key, lang)).href);
      assert.equal(new Set(targets).size, refs.length, lang + ' ' + id);
    }
  }
});

test('advanced examples lead to their tools and use the same candy costs as the training calculators', () => {
  const X = require('../xp-core.js');
  const { optimise } = require('../xp-mix.js');
  const start = X.create('normal', 1);
  const mixed = optimise(X, { start, goal: 30, stock: 240, limit: 72 });
  assert.deepEqual([mixed.count, mixed.boost, mixed.cost], [240, 72, 31857]);
  const first = X.target(start, 10).used;
  const second = X.target(start, 8).used;
  assert.ok(first + X.target(start, 9).used > 66);
  assert.deepEqual([first, second, 66 - first - second], [39, 25, 2]);
  const route = Object.fromEntries(articles.map(([id, tool]) => [id, tool]));
  assert.equal(route['boost-plan'], 'xp-q-mix');
  assert.equal(route['batch-plan'], 'xp-budget');
  assert.equal(route.friendship, 'friendship');
  assert.equal(route['site-box'], 'box');
  assert.match(api.sourceURL('devices', 'en'), /support\.pokemon\.com.+17264713455508/);
  for (const lang of ['zh-Hans', 'zh-Hant', 'en', 'ja', 'ko']) {
    const { content } = api.edition(lang);
    const example = id => (content[id][3].replaceAll(',', '').match(/\d+/g) || []).map(Number);
    for (const value of [mixed.count, mixed.boost, mixed.cost, 50]) assert.ok(example('boost-plan').includes(value), lang);
    for (const value of [66, first, second, 8, 2]) assert.ok(example('batch-plan').includes(value), lang);
    assert.ok(content['plus-pair'].join(' ').includes('Pokémon GO Plus +'), lang);
    for (const value of ['iOS', 'Android']) assert.ok(content.transfer.join(' ').includes(value), lang + ' ' + value);
    for (const value of ['06:00', '17:59', '18:00', '05:59']) assert.ok(content.branch[2].includes(value), lang);
  }
});

test('ledger and cooking walkthroughs match current calculator results', () => {
  const L = require('../ledger.js');
  const index = L.families([{ number: 1, id: '1' }]);
  const key = index.members.get('1').key;
  const entries = [['count', 120], ['income', 15], ['spend', 5]].map(([type, amount]) =>
    ({ type, amount, key, day: '2026-12-28', reason: 0 }));
  const accounts = L.calculate({ version: 1, entries, goals: { [key]: 80 } }, index);
  assert.equal(L.budget(accounts, index, '1', false).stock, 130);
  assert.equal(L.budget(accounts, index, '1', true).stock, 50);
  const kitchen = { window: {} };
  runInNewContext(read('kitchen-data.js'), kitchen);
  const curry = kitchen.window.KitchenData.recipes.find(dish => dish.id === 1006);
  const week = { byRecipe: new Map([[curry.id, 1]]), pending: new Map([[curry.id, 1]]) };
  const { prep } = require('../meal-journal.js');
  const foods = { 2: 20 };
  const result = prep(week, new Map([[curry.id, 3]]), new Map([[curry.id, curry]]), foods);
  assert.equal(result.servings, 2);
  assert.deepEqual(result.needed, { 2: 28, 4: 18 });
  assert.equal(result.missing[2], 8);
  assert.deepEqual(foods, { 2: 20 });
});

test('starter examples agree with recipe data, the calculator and the rules for each edition', () => {
  const kitchen = { window: {} };
  runInNewContext(read('kitchen-data.js'), kitchen);
  const curry = kitchen.window.KitchenData.recipes.find(dish => dish.id === 1006);
  assert.equal(curry.size, 23);
  assert.equal(curry.ingredients.reduce((sum, [, amount]) => sum + amount, 0), curry.size);
  assert.ok(editions['zh-Hans'].content.pot[3].includes(curry.name));
  for (const lang of ['zh-Hans', 'zh-Hant', 'en', 'ja', 'ko']) {
    const { content } = api.edition(lang);
    const expectNumbers = (id, values) => {
      const numbers = (content[id].join(' ').replaceAll(',', '').match(/\d+(?:\.\d+)?/g) || []).map(Number);
      for (const value of values) assert.ok(numbers.includes(value), lang + ' ' + id + ' ' + value);
    };
    expectNumbers('sleep', [90, 30]);
    expectNumbers('score', [16, 8, 30, 11, 100, 25, 75]);
    expectNumbers('meals', [12]);
    expectNumbers('ribbon', [200, 500, 1000, 2000, 1, 3, 6, 8, 5, 11, 12, 25]);
    expectNumbers('branch', [80, 150, 147, 3]);
    expectNumbers('research-rank', [1, 4, 15, 5, 9, 20]);
    expectNumbers('supplies', [3, 10, 5]);
    expectNumbers('watch-import', [90]);
    expectNumbers('ledger-plan', [120, 80, 15, 5, 130, 50]);
    expectNumbers('meal-plan', [3, 1, 2, 28, 18, 20, 8]);
    expectNumbers('invest-plan', [100, 1000, 50, 750, 15, 10]);
    expectNumbers('build-team', [252, 12, 3, 2]);
    expectNumbers('pot', [21, 35, 1200, curry.size, ...curry.ingredients.map(([, amount]) => amount)]);
    expectNumbers('camp', [168, 1.5, 21, Math.ceil(21 * 1.5)]);
    expectNumbers('subskills', [10, 25, 50, 70, 80, 4]);
    expectNumbers('ingredients', [1, 30, 60]);
    expectNumbers('nap', [150, 450, 150 * 7, (150 + 450) * 7]);
    expectNumbers('ranking', [3, 0.4, 0.5]);
    assert.match(content.preview[3], /\?\?\?/);
    assert.equal(api.calculate('power', [120000, 85]), 10200000);
    expectNumbers('power', [120000, 85, 10200000]);
    expectNumbers('stock', [8, 3, 9, api.calculate('stock', [8, 3, 9])]);
  }
});

test('first-week example links an actual island rank to its sleep style and the next dish level', () => {
  const sandbox = { window: {} };
  load('style-data.js');
  runInNewContext(read('kitchen-data.js'), sandbox);
  const { islands, styles } = context.window.AtlasStyles;
  const great = islands[1].levels.find(([name]) => name === '超级2');
  assert.equal(great[1], 31492);
  const style = great[2].map(i => styles[i]).find(([species, , stars]) => species === 25 && stars === 2);
  assert.ok(style);
  assert.ok(editions['zh-Hans'].content.styles[3].includes(style[1]));
  const dish = sandbox.window.KitchenData.recipes.find(r => r.id === 1001);
  const levels = require('../recipe-level.js').forecast(dish, { level: 1, target: 2 });
  const meals = api.calculate('recipe', [levels.end.min, levels.start.strength]);
  assert.equal(meals, levels.end.most);
  assert.equal(meals, 2);
  const linked = Object.fromEntries(articles.map(([id, tool]) => [id, tool]));
  assert.equal(linked['recipe-xp'], 'recipe-level');
  assert.equal(linked.biscuits, 'friendship');
  for (const lang of ['zh-Hans', 'zh-Hant', 'en', 'ja', 'ko']) {
    const copy = api.edition(lang);
    for (const label of ['follow', 'restoreExample', 'enough', 'rateHint']) assert.ok(copy[label]?.trim(), lang + ' ' + label);
    for (const selector of ['appetite', 'biscuit']) {
      for (const value of [1, 3]) assert.ok(copy.choices[selector][value]?.trim(), lang);
    }
    const assertValues = (id, expected) => {
      const numbers = copy.content[id].join(' ').replaceAll(',', '').match(/\d+/g).map(Number);
      for (const value of expected) assert.ok(numbers.includes(value), lang + ' ' + id + ' ' + value);
    };
    assertValues('styles', [great[1], 2]);
    assertValues('week', [great[1], 19492, 3, api.calculate('pace', [great[1], 19492, 3])]);
    assertValues('energy', [100, 10, 240, api.calculate('stamina', [100, 240])]);
    assertValues('recipe-xp', [70, levels.start.strength, levels.end.strength, levels.end.min,
      levels.end.min - levels.start.strength, meals * levels.start.strength - levels.end.min]);
    assert.ok(api.results(api.indexFor(copy, lang), copy.exercises.recipe[2]).some(row => row.id === 'recipe-xp'));
  }
});

test('practice exercises distinguish targets, independent nights, first biscuits, energy and EXP', () => {
  const calc = api.calculate;
  assert.equal(calc('pace', [8, 3, 2]), 3);
  assert.equal(calc('pace', [3, 9, 7]), 0);
  assert.equal(calc('pace', [3, 3, 1]), 0);
  assert.ok(Math.abs(calc('chance', [20, 3]) - 48.8) < 1e-10);
  assert.equal(calc('chance', [0, 7]), 0);
  assert.equal(calc('chance', [100, 1]), 100);
  assert.equal(calc('chance', [.05, 1]), .05);
  assert.equal(calc('snack', [2, 1, 3]), 0);
  assert.equal(calc('snack', [2, 1, 1]), 1);
  assert.equal(calc('snack', [10, 3, 3]), 1);
  assert.equal(calc('stamina', [100, 9]), 100);
  assert.equal(calc('stamina', [100, 10]), 99);
  assert.equal(calc('stamina', [150, 120]), 138);
  assert.equal(calc('stamina', [2, 999]), 0);
  assert.equal(calc('recipe', [332, 748]), 1);
  assert.equal(calc('recipe', [748, 748]), 1);
  assert.equal(calc('recipe', [749, 748]), 2);
  for (const [name, input] of [['constructor', []], ['chance', [101, 2]], ['chance', [.001, 1]],
    ['chance', [1, 1.2]], ['chance', [50, 8]], ['snack', [1, 2, 3]], ['snack', [4, 3, 2]],
    ['stamina', [151, 3]], ['pace', [1000, 0, 0]], ['recipe', [0, 0]], ['power', null]]) {
    assert.equal(calc(name, input), null);
  }
});

test('daily and weekly practice have separate keys, guides, and localized actions', () => {
  const all = new Set();
  for (const period of ['daily', 'weekly']) {
    const tasks = Object.entries(routines[period]);
    assert.equal(tasks.length, 7);
    for (const [key, id] of tasks) {
      assert.ok(!all.has(key));
      all.add(key);
      assert.ok(ids.includes(id));
      for (const lang of ['zh-Hans', 'zh-Hant', 'en', 'ja', 'ko']) {
        const practice = api.edition(lang).practice;
        for (const label of [key, period, 'title', 'guide', 'confirm', 'cancel', 'ask', 'reset', 'note', 'localOff']) {
          assert.ok(practice[label]?.trim(), lang + ' missing ' + label);
        }
      }
    }
    const id = tasks[0][0];
    const invalid = [null, 'false', 'malformed', '{}', '["__proto__","toString",0,[]]'];
    for (const raw of invalid) assert.equal(api.parseChecks(period, raw).size, 0);
    const raw = JSON.stringify([id, id, 'unknown']);
    assert.deepEqual([...api.parseChecks(period, raw)], [id]);
    assert.equal(api.parseChecks(period === 'daily' ? 'weekly' : 'daily', raw).size, 0);
  }
});

test('guide search indexes article bodies, localized headings and full-width variants', () => {
  for (const [lang, term, id] of [
    ['zh-Hans', '午睡', 'score'], ['zh-Hant', '睡眠分數', 'score'], ['zh-Hant', '睡眠分数', 'score'],
    ['en', 'drowsy POWER', 'power'], ['en', 'ａｂｃ', 'ingredients'], ['ja', 'ねむけパワー', 'power'],
    ['ko', '나무열매', 'berries'], ['zh-Hans', '满包', 'bag'],
    ['zh-Hans', '午睡岛', 'nap'], ['en', 'Dream Shards', 'experience'],
    ['ja', 'いいキャンプチケット', 'camp'], ['ko', '수면 스코어', 'bedtime'],
    ['zh-Hans', '同族', 'batch-plan'], ['zh-Hans', '亲密度', 'closeness'], ['zh-Hans', '云端盒子', 'site-box'],
    ['en', 'Eevee', 'branch'], ['ja', 'おやすみリボン', 'ribbon'], ['ko', '사탕 부스트', 'boost-plan']
  ]) {
    const index = api.indexFor(api.edition(lang), lang);
    assert.ok(api.results(index, term).some(row => row.id === id), term);
    assert.equal(api.results(index, '<script>__no_text__</script>').length, 0);
  }
});

test('interactive examples use base scores, clamped ingredient deficits and unrounded ranks', () => {
  assert.equal(api.calculate('power', [120000, 85]), 10200000);
  assert.equal(api.calculate('power', [12345, 0]), 0);
  assert.equal(api.calculate('power', [12345, 101]), null);
  assert.equal(api.calculate('stock', [8, 3, 9]), 15);
  assert.equal(api.calculate('stock', [8, 3, 30]), 0);
  assert.equal(api.calculate('stock', [8, 1.5, 0]), null);
  assert.equal(api.calculate('stock', [8, 3]), null);
  assert.equal(api.calculate('ranking', [5, 1000]), 0.5);
  assert.ok(api.calculate('ranking', [501, 100000]) > 0.5);
  assert.equal(api.calculate('ranking', [2, 1]), null);
  assert.equal(api.calculate('ranking', [1, 0]), null);
  assert.equal(api.calculate('ranking', [NaN, 2]), null);
});

test('live meal examples reserve every other dish that uses the same ingredient',()=>{
  const {stockExample}=require('../kitchen.js');
  const mock={window:{}};
  runInNewContext(read('kitchen-data.js'),mock);
  const {recipes,foods}=mock.window.KitchenData;
  const byId=new Map(recipes.map(r=>[r.id,r]));
  const stock={5:3};
  const plan=new Map([[1001,3],[2012,1]]);
  const sample=stockExample(plan,byId,stock,foods);
  assert.equal(sample.food,foods[5]);
  assert.equal(sample.name,byId.get(1001).name);
  assert.equal(sample.other,8);
  assert.equal(sample.required,29);
  assert.equal(sample.gap,26);
  assert.equal(api.calculate('stock',[sample.amount,sample.count,sample.stock],sample.other),26);
  assert.equal(api.calculate('stock',[7,2,3],sample.other),19);
  assert.equal(api.calculate('stock',[7,3,100],sample.other),0);
  assert.equal(api.calculate('stock',[7,3,3],-1),null);
  assert.equal(api.calculate('stock',[7,3,3],Number.MAX_SAFE_INTEGER),null);
  assert.equal(stockExample(new Map(),byId,stock,foods),null);
  assert.equal(stockExample(plan,byId,{5:29},foods).gap,0);
  assert.equal(stockExample(new Map([[1007,1]]),byId,{9:10},foods).food,foods[5]);
  assert.deepEqual(stock,{5:3});
  assert.deepEqual([...plan],[[1001,3],[2012,1]]);
});

test('live arithmetic is available in each language and follows the current form limits',()=>{
  for(const [lang,copy] of Object.entries(editions)){
    assert.deepEqual(Object.keys(copy.live),Object.keys(editions['zh-Hans'].live),lang);
    assert.ok(Object.values(copy.live).every(s=>typeof s==='string'&&s.trim()));
  }
  assert.ok(Math.abs(api.calculate('chance',[35.35,3])-72.98)<.005);
  assert.equal(api.calculate('stock',[7,22,0],1),null);
  assert.equal(api.calculate('stock',[7,1,100000]),null);
});
