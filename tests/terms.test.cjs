'use strict';
const {test} = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const root = process.env.ATLAS_DIST || path.resolve(__dirname, '..');
const read = file => fs.readFileSync(path.join(root, file), 'utf8');
const terms = JSON.parse(read('locales/terms.json'));
const window = {};
for (const name of ['dex-data', 'skill-data', 'eval-engine', 'kitchen-data', 'style-data', 'shop-art']) {
  vm.runInNewContext(read(name + '.js'), {window});
}
const {AtlasDex: dex, AtlasEval: engine, AtlasStyles: styles, KitchenData: kitchen} = window;
const missing = names => Array.from(new Set(names)).filter(key => !Object.hasOwn(terms, key));

test('简中词条依次提供繁中、英语、日语和韩语，不遗留空值或中英文混排', () => {
  for (const [key, row] of Object.entries(terms)) {
    assert.ok(key && key === key.trim(), key);
    assert.ok(Array.isArray(row) && row.length === 4, key);
    for (const text of row) {
      assert.ok(typeof text === 'string' && text.length && text.trim() === text, key);
      assert.doesNotMatch(text, /[<>\r\n\uFFFD]/u, key);
    }
    assert.match(row[0], /\p{Script=Han}/u, key);
    assert.doesNotMatch(row[1], /[\p{Script=Han}\p{Script=Hangul}\p{Script=Hiragana}\p{Script=Katakana}]/u, key);
    assert.match(row[2], /[\p{Script=Han}\p{Script=Hiragana}\p{Script=Katakana}]/u, key);
    assert.match(row[3], /\p{Script=Hangul}/u, key);
  }
});

test('全部图鉴条目沿用现有中英文名，地区、节日、大小及其他形态均可区分', () => {
  assert.ok(dex.length >= 260);
  for (const p of dex) {
    const row = terms[p.name];
    assert.ok(row, p.name);
    assert.equal(row[0], p.traditional, p.name);
    assert.equal(row[1], p.english, p.name);
    assert.deepEqual(missing([p.type, p.fruit, p.specialty, p.sleep, p.skill]), [], p.name);
  }
  for (let column = 0; column < 4; column++) {
    assert.equal(new Set(dex.map(p => terms[p.name][column])).size, dex.length);
  }
  assert.match(terms['卡蒂狗（洗翠的样子）'][2], /ヒスイ/);
  assert.match(terms['六尾（阿罗拉的样子）'][3], /알로라/);
  assert.match(terms['乌波（帕底亚的样子）'][1], /Paldean/);
  assert.deepEqual(terms['利欧路（佳节）'], ['利歐路（佳節）', 'Riolu (Holiday)', 'リオル（ホリデー）', '리오르(홀리데이)']);
  assert.deepEqual(terms['雪吞虫'], ['雪吞蟲', 'Snom', 'ユキハミ', '누니머기']);
  assert.equal(terms['雪绒蛾'][3], '모스노우');
});

test('评级和技能资料中的所有主技能、副技能、性格与岛屿均有对应译名', () => {
  for (const rows of [engine.natures, engine.subskills.filter(x => x.id), window.SleepSkills.table, Object.values(engine.maps)]) {
    assert.ok(rows.length);
    assert.deepEqual(missing(rows.map(x => x.name)), []);
  }
  assert.equal(terms['宝蓝湖畔'][1], 'Lapis Lakeside');
  assert.equal(terms['帮手照应S'][1], 'Skillful Help S');
  assert.equal(terms['帮手支援S'][1], 'Extra Helpful S');
  assert.notDeepEqual(terms['能量填充S(X)'], terms['能量填充S(X~Y)']);
});

test('食材、料理及全部商店道具均有对应译名', () => {
  assert.deepEqual(missing(Object.values(kitchen.foods)), []);
  assert.deepEqual(missing(kitchen.recipes.map(x => x.name)), []);
  assert.deepEqual(missing(Object.keys(window.AtlasShopArt)), []);
  assert.equal(terms['一口坚果'][1], 'Snackable Nuts');
  assert.equal(terms['卡蒂狗（洗翠的样子）的熏香'][3], '가디(히스이의 모습)의향로');
});

test('睡姿库的名称、旧名、岛屿及卡比兽等级均可翻译', () => {
  assert.deepEqual(missing(styles.styles.map(x => x[1])), []);
  assert.deepEqual(missing(Object.values(styles.pokemon).flat()), []);
  for (const island of Object.values(styles.islands)) {
    assert.deepEqual(missing([island.name, ...island.levels.map(row => row[0])]), []);
  }
});

test('图鉴、料理和技能面板词条按英日韩排列，完整说明和数值无缺漏', () => {
  const labels = JSON.parse(read('locales/dex.json'));
  for (const [key, row] of Object.entries(labels)) {
    assert.ok(Array.isArray(row) && row.length === 3, key);
    for (const text of row) {
      assert.ok(typeof text === 'string' && text.length && text.trim() === text, key);
      assert.doesNotMatch(text, /[<>\r\n\uFFFD]/u, key);
    }
    assert.doesNotMatch(row[0], /[\p{Script=Han}\p{Script=Hangul}\p{Script=Hiragana}\p{Script=Katakana}]/u, key);
    assert.doesNotMatch(row[2], /[\p{Script=Han}\p{Script=Hiragana}\p{Script=Katakana}]/u, key);
  }
  for (const title of ['图鉴筛选', '宝可梦详情', '食材背包', '备餐清单', '锅容量', '已设置的技能']) {
    assert.ok(labels[title], title);
  }
  const numbers = text => (text.match(/\d+(?:,\d{3})*(?:\.\d+)?/g) || []).sort();
  for (const {name, summary, levels} of window.SleepSkills.table) {
    assert.ok(labels[summary], name);
    for (const level of levels) {
      // A number-only row or a localized label followed by a number is composable.
      if (!/\p{Script=Han}/u.test(level) || /^(能量|梦之碎片) \+[\d,～]+$/u.test(level)) continue;
      if (/^(新月祈祷|流星群)/u.test(name)) continue; // Combination rows are rendered per team below.
      assert.ok(labels[level], name + ' ' + level);
      for (const translated of labels[level]) assert.deepEqual(numbers(translated), numbers(level), level);
    }
  }
});

test('主技能详情面板实际渲染的条件组合和动态说明均可翻译', () => {
  const labels = JSON.parse(read('locales/dex.json'));
  const panelWindow = {...window};
  const document = {getElementById: () => ({addEventListener() {}})};
  vm.runInNewContext(read('skill-view.js'), {window: panelWindow, document});
  const {lookup, table} = window.SleepSkills;
  for (const p of dex) {
    if (lookup[p.id] == null) continue;
    const skill = table[lookup[p.id]];
    const panel = panelWindow.AtlasSkillPanel(p);
    const summary = panel.match(/<p>([^<]+)<\/p>/)?.[1];
    assert.ok(labels[summary], p.name + ' ' + summary);
    if (!/^(新月祈祷|流星群)/u.test(skill.name)) continue;
    for (const line of skill.levels) {
      const bonus = line.match(/再 \+(\d+)/);
      const pairs = [...line.matchAll(/(\d+)\+(\d+)/g)];
      assert.equal(pairs.length, 5);
      for (const [idx, [, self, other]] of pairs.entries()) {
        const text = (bonus ? '' : line.split('，')[0] + '，') +
          '自身 ' + self + ' 颗，其他每只 ' + other + ' 颗' +
          (bonus && idx >= 1 ? '，拉帝亚斯在队时自身再 +' + bonus[1] : '');
        assert.ok(labels[text], text);
        if (idx === 0) assert.ok(panel.includes(text), text);
      }
    }
  }
});
