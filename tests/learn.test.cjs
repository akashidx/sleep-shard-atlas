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
  assert.ok(articles.length >= 36);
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
      assert.ok(page.includes('href="#' + tool + '"'), 'missing tool route ' + tool);
      if (exercise) assert.equal(copy.exercises[exercise].length, exercise === 'stock' ? 5 : 4);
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
    ['ja', 'いいキャンプチケット', 'camp'], ['ko', '수면 스코어', 'bedtime']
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
