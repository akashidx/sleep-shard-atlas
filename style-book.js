(() => {
  'use strict';
  const root = document.getElementById('styles');
  if (!root) return;
  const get = key => document.getElementById('sb-' + key);
  const data = window.AtlasStyles;
  if (!data) {
    get('error').hidden = false;
    get('error').textContent = '睡姿数据尚未加载，请刷新后重试。';
    return;
  }
  const format = value => value.toLocaleString('en-US');
  const clean = value => String(value).normalize('NFKC').toLowerCase().replace(/[\s·()]/g, '');
  const dex = new Map((window.AtlasDex || []).map(p => [String(p.id), p]));
  const island = get('island');
  const energy = get('energy');
  const rank = get('rank');
  const search = get('search');
  const sleep = get('sleep');
  const stars = get('stars');
  const order = get('order');
  const collection = get('collection');
  const storageKey = 'sleep-atlas.styles.collected.v1';
  // Use the global style index in memory, and a stable key on disk so that reordering
  // the table does not reassign checks. Ditto has several different four-star poses.
  const keys = data.styles.map(([id, pose, grade]) => id + ':' + grade + ':' + pose);
  const indices = new Map(keys.map((key, id) => [key, id]));
  let collected = readCollection();
  const states = [...root.querySelectorAll('[data-status]')];
  const pageSize = 12;
  let levels, entries, strength, rankIndex, matches;
  let page = 0;
  let status = 'all';

  function readCollection() {
    try {
      const saved = JSON.parse(localStorage.getItem(storageKey) || '[]');
      if (Array.isArray(saved)) return new Set(saved.map(key => indices.get(key)).filter(Number.isInteger));
    } catch {
      get('save-error').hidden = false;
    }
    return new Set();
  }

  function updateProgress() {
    const count = entries.filter(row => collected.has(row.style)).length;
    get('collected').textContent = '本岛已收集 ' + count + ' / ' + entries.length;
    get('collected-progress').max = entries.length;
    get('collected-progress').value = count;
  }

  function markStyle(event) {
    const input = event.target;
    if (!input.matches('input[data-style-id]')) return;
    const style = Number(input.dataset.styleId);
    if (input.checked) collected.add(style);
    else collected.delete(style);
    try {
      localStorage.setItem(storageKey, JSON.stringify([...collected].map(id => keys[id])));
      get('save-error').hidden = true;
    } catch {
      get('save-error').hidden = false;
    }
    updateProgress();
    if (!collection.value) {
      input.nextElementSibling.textContent = input.checked ? '已收集' : '未收集';
      return;
    }
    const index = [...get('list').querySelectorAll('[data-style-id]')].indexOf(input);
    filter(true);
    const next = get('list').querySelectorAll('[data-style-id]');
    (next[index] || next[next.length - 1] || collection).focus();
  }

  function make(tag, className, text) {
    const node = document.createElement(tag);
    node.className = className;
    if (text !== undefined) node.textContent = text;
    return node;
  }

  function readStrength(value) {
    const text = String(value).normalize('NFKC').trim();
    if (!/^(?:\d+|\d{1,3}(?:,\d{3})+)$/.test(text)) return null;
    const number = Number(text.replace(/,/g, ''));
    return Number.isSafeInteger(number) ? number : null;
  }

  function buildRows() {
    levels = data.islands[island.value].levels;
    rank.replaceChildren();
    entries = [];
    levels.forEach(([title, threshold, styles], index) => {
      rank.add(new Option(title, index));
      for (const style of styles) {
        const [id, pose, grade, shards, exp, candy] = data.styles[style];
        const [fallback, sleepType] = data.pokemon[id];
        const pokemon = dex.get(String(id));
        const name = pokemon?.name || fallback;
        entries.push({
          style, id, pose, grade, shards, exp, candy, title, threshold, sleepType, name,
          key: clean([name, fallback, pokemon?.english, pokemon?.traditional, pose].join('|')),
          number: String(pokemon?.number ?? id)
        });
      }
    });
    updateProgress();
    recalculate();
  }

  function recalculate() {
    strength = readStrength(energy.value);
    const valid = strength !== null;
    energy.setAttribute('aria-invalid', String(!valid));
    get('error').hidden = valid;
    get('error').textContent = valid ? '' : '请填写非负整数能量，例如 1,000,000。';
    get('results').hidden = !valid;
    get('jump').hidden = true;
    rankIndex = valid ? levels.findLastIndex(level => level[1] <= strength) : -1;
    rank.selectedIndex = rankIndex;
    if (valid) {
      const current = levels[rankIndex][1];
      const next = levels[rankIndex + 1];
      get('jump').hidden = !next;
      get('next').textContent = next ? '距' + next[0] + ' 还差 ' + format(next[1] - strength) : '已达本岛最高段位';
      get('progress').value = next ? 100 * (strength - current) / (next[1] - current) : 100;
    } else {
      get('next').textContent = '等待输入能量';
      get('progress').value = 0;
    }
    filter();
  }

  function filter(keepPage = false) {
    for (const tab of states) tab.setAttribute('aria-pressed', String(status === tab.dataset.status));
    get('reset').hidden = !search.value && !stars.value && !sleep.value && !collection.value && status === 'all' && order.value === 'near';
    if (strength === null) {
      for (const key of ['all','open','locked']) get(key).textContent = '—';
      return;
    }
    const term = clean(search.value);
    const number = term.replace(/^(?:#|no\.?|全国图鉴|图鉴|编号)0*/, '').replace(/^0+/, '');
    const candidates = entries.filter(row => {
      if (collection.value && collected.has(row.style) !== (collection.value === 'saved')) return false;
      if (stars.value && row.grade !== Number(stars.value)) return false;
      if (sleep.value && row.sleepType !== sleep.value) return false;
      if (!term) return true;
      if (/^\d+$/.test(number)) return row.number === number || String(row.id) === number;
      return row.key.includes(term);
    });
    const unlocked = candidates.filter(row => row.threshold <= strength);
    const locked = candidates.filter(row => row.threshold > strength);
    get('all').textContent = candidates.length;
    get('open').textContent = unlocked.length;
    get('locked').textContent = locked.length;
    matches = {all: candidates, open: unlocked, locked}[status];
    const choice = order.value;
    matches.sort((a, b) => {
      if (choice === 'near') return Math.abs(a.threshold - strength) - Math.abs(b.threshold - strength);
      if (choice === 'rank') return a.threshold - b.threshold;
      return b[choice] - a[choice] || a.threshold - b.threshold;
    });
    page = keepPage === true ? Math.max(0, Math.min(page, Math.ceil(matches.length / pageSize) - 1)) : 0;
    render();
  }

  function result(row) {
    const item = make('li', 'sb-row');
    const canOpen = dex.has(String(row.id)) && typeof window.openAtlasDex === 'function';
    const who = make(canOpen ? 'button' : 'div', 'sb-who');
    if (canOpen) {
      who.type = 'button';
      who.title = '查看' + row.name + '的图鉴资料';
      who.addEventListener('click', () => window.openAtlasDex(String(row.id)));
    }
    const src = window.AtlasArt?.pokemon?.[row.id];
    if (src) {
      const image = document.createElement('img');
      image.width = image.height = 42;
      image.alt = '';
      image.src = src;
      who.append(image);
    }
    const caption = make('span', 'sb-caption');
    caption.append(make('strong', '', row.name), make('small', '', row.sleepType));
    who.append(caption);
    const pose = make('div', 'sb-pose');
    const rating = make('span', 'sb-grade', '★'.repeat(row.grade));
    rating.setAttribute('aria-label', row.grade + ' 星');
    pose.append(make('b', '', row.pose), rating);
    const unlocked = row.threshold <= strength;
    const unlock = make('div', 'sb-unlock');
    unlock.append(make('strong', '', row.title + ' · ' + format(row.threshold)));
    unlock.append(make('small', unlocked ? 'sb-unlocked' : 'sb-deficit', unlocked ? '已解锁' : '还差 ' + format(row.threshold - strength)));
    item.append(who, pose, unlock);
    for (const [key, label] of [['shards','碎片'], ['exp','研究 EXP'], ['candy','糖果']]) {
      const number = make('span', 'sb-prize');
      number.append(make('small', '', label), make('strong', '', format(row[key])));
      item.append(number);
    }
    const check = make('label', 'sb-check');
    const input = document.createElement('input');
    input.type = 'checkbox';
    input.dataset.styleId = row.style;
    input.checked = collected.has(row.style);
    input.setAttribute('aria-label', '收集' + row.name + '的' + row.grade + '星' + row.pose);
    check.append(input, make('span', '', input.checked ? '已收集' : '未收集'));
    item.append(check);
    return item;
  }

  function render() {
    const start = page * pageSize;
    const count = matches.length;
    get('list').replaceChildren(...matches.slice(start, start + pageSize).map(result));
    get('empty').hidden = !!count;
    root.querySelector('.sb-head').hidden = !count;
    root.querySelector('.sb-pagination').hidden = !count;
    if (!count) {
      get('empty').textContent = Number(get('all').textContent)
        ? '该状态下没有匹配的睡姿，切换至「全部」查看。'
        : '当前岛屿没有匹配的睡姿，可换一座岛或清除筛选。';
      return;
    }
    get('prev').disabled = page === 0;
    get('more').disabled = start + pageSize >= count;
    get('page').textContent = (page + 1) + ' / ' + Math.ceil(count / pageSize);
    get('total').textContent = (start + 1) + '–' + Math.min(start + pageSize, count) + ' 条，共 ' + count + ' 条';
  }

  function turnPage(delta) {
    page += delta;
    render();
    get('results').scrollIntoView({block: 'start',behavior:'instant'});
  }
  function resetFilters() {
    search.value = sleep.value = stars.value = collection.value = '';
    order.value = 'near';
    status = 'all';
  }
  function goToRank(index) {
    if (!levels[index]) return;
    energy.value = format(levels[index][1]);
    recalculate();
  }
  for (const [id, map] of Object.entries(data.islands)) island.add(new Option(map.name,id));
  island.addEventListener('change',buildRows);
  rank.addEventListener('change',() => goToRank(rank.selectedIndex));
  get('jump').addEventListener('click',() => goToRank(rankIndex + 1));
  energy.addEventListener('input',recalculate);
  energy.addEventListener('blur',() => { if (strength !== null) energy.value = format(strength); });
  search.addEventListener('input',filter);
  for (const control of [sleep,stars,order,collection]) control.addEventListener('change',filter);
  get('list').addEventListener('change', markStyle);
  window.addEventListener('storage', event => {
    if (event.key !== storageKey && event.key !== null) return;
    collected = readCollection();
    updateProgress();
    filter(true);
  });
  for (const tab of states) tab.addEventListener('click',() => { status = tab.dataset.status; filter(); });
  get('reset').addEventListener('click',() => { resetFilters(); filter(); });
  get('prev').addEventListener('click',() => turnPage(-1));
  get('more').addEventListener('click',() => turnPage(1));
  window.setStyleSearch = (islandId, value) => {
    const parsed = readStrength(value);
    if (!Object.hasOwn(data.islands, islandId) || parsed === null) return false;
    island.value = String(islandId);
    energy.value = format(parsed);
    resetFilters();
    buildRows();
    return true;
  };
  buildRows();
})();
