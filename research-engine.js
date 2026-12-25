// 眠岛手记 · 睡眠研究。规则、数据出处和未公开参数见 research-model.md。
// All three models use the same ranked pools, masks, thresholds and ticket rules.
// One evaluate() call = one research session. combine() applies the daily reward cap.
((host) => {
  'use strict';

  const UNIT = 38000;
  const ALL = '无特征';
  const TYPES = ['浅浅入眠', '安然入眠', '深深入眠', ALL];
  const boosts = Object.freeze({ small: 3, medium: 6, large: 12 });
  const riceBoosts = Object.freeze({ small: 4, medium: 6, large: 9 });
  const cache = new Map();
  let styles, data, incenseIndex;
  function init() {
    if (styles && styles === host.AtlasStyles && data === host.AtlasResearchData) return;
    cache.clear();
    incenseIndex = null;
    styles = host.AtlasStyles;
    data = host.AtlasResearchData;
    if (!styles?.islands || !data?.islands || !styles.styles?.length ||
        styles.styles.length !== data.styles?.length) {
      styles = data = null;
      throw new Error('睡姿和研究数据未加载或版本不符，请刷新后重试。');
    }
  }
  function number(x, min, max, name, whole = false) {
    const v = Number(x);
    if (!Number.isFinite(v) || v < min || v > max || (whole && !Number.isInteger(v))) {
      throw new RangeError(name + '超出范围');
    }
    return v;
  }
  function today() {
    const d = new Date();
    return Date.UTC(d.getFullYear(), d.getMonth(), d.getDate());
  }
  function dateKey(asOf) {
    if (!asOf) return today();
    const t = Date.parse(asOf);
    if (!Number.isFinite(t)) throw new RangeError('研究日期无效');
    return t;
  }
  function slotCount(starts, power) {
    let n = 3;
    while (n - 2 < starts.length && power >= starts[n - 2]) n++;
    return n;
  }
  function upperBound(list, x) {
    let l = 0, r = list.length;
    while (l < r) {
      const i = (l + r) >>> 1;
      if (list[i] > x) r = i;
      else l = i + 1;
    }
    return l;
  }
  function sortRows(a, b) {
    return a.cost - b.cost || a.unlock - b.unlock || a.serial - b.serial || a.index - b.index;
  }

  // Previously issued incense only. Having sleep styles on an island does not
  // by itself establish that an incense item exists. See research-model.md.
  const issued = new Set([
    1, 4, 7, 11, 19, 20, 25, 27, 35, 37, 39, 54, 58, 75, 79, 83, 92, 95, 127, 132,
    133, 147, 150, 152, 155, 158, 172, 177, 179, 194, 198, 200, 213, 214, 215, 225,
    243, 244, 245, 246, 252, 255, 258, 280, 287, 303, 304, 311, 312, 328, 333, 353,
    359, 360, 371, 380, 381, 387, 390, 393, 403, 425, 438, 439, 440, 442, 447, 453,
    459, 488, 517, 546, 557, 590, 627, 696, 700, 701, 702, 710, 714, 736, 742, 759,
    764, 777, 778, 780, 845, 848, 872, 906, 909, 912, 921, 957, 974, 7006, 7045,
    7054, 9001, 9002, 9004, 9005, 9006, 9007, 9009
  ]);
  // In-game local time. Store end times exclusive: 03:59 is still eligible.
  // Enabling a seasonal pool or species boost must not extend an incense window.
  const windows = [
    { ids: [243, 244, 245], maps: [1, 2, 3, 6, 10001], label: '雷公、炎帝与水君研究',
      from: '2025-09-08T04:00', until: '2025-09-22T04:00' },
    { ids: [92], maps: [10001], label: '万圣节',
      from: '2025-10-27T04:00', until: '2025-11-10T04:00' },
    { ids: [7006], maps: [1], label: '佳节',
      from: '2025-12-22T04:00', until: '2026-01-05T04:00' },
    { ids: [147, 371], maps: [1, 10001], label: '龙属性周与拉帝欧斯研究',
      from: '2026-05-25T04:00', until: '2026-06-29T04:00' },
    { ids: [9007], maps: [2, 3, 4, 5, 6, 7, 10001, 10002], label: '动画合作周',
      from: '2026-08-17T15:00', until: '2026-08-31T04:00' },
    { ids: [92], maps: [10001], label: '万圣节',
      from: '2026-10-26T04:00', until: '2026-11-09T04:00' },
    { ids: [328, 403, 439, 459, 557, 759], maps: [1, 10001], label: '备料周',
      from: '2026-11-09T04:00', until: '2026-11-23T04:00' },
    { ids: [7006, 459], maps: [1], label: '佳节',
      from: '2026-12-21T04:00', until: '2027-01-04T04:00' },
    { ids: [9002, 9004, 9006], maps: [1, 10001], label: '佳节',
      from: '2026-12-21T04:00', until: '2027-01-04T04:00' },
    { ids: [9009], maps: [1, 10001], label: '佳节',
      from: '2026-12-21T15:00', until: '2027-01-04T04:00' }
  ].map(w => ({ ...w, start: Date.parse(w.from + 'Z'), end: Date.parse(w.until + 'Z') }));
  function incenseCatalog() {
    if (incenseIndex) return incenseIndex;
    const index = new Map();
    for (const [id] of styles.styles) {
      if (!index.has(id)) index.set(id, { id, name: styles.pokemon[id][0], maps: [] });
    }
    for (const [key, area] of Object.entries(styles.islands)) {
      const map = Number(key);
      for (const [, , indices] of area.levels) for (const i of indices) {
        const id = styles.styles[i][0], row = index.get(id);
        if (issued.has(id) && !row.maps.includes(map)) row.maps.push(map);
      }
    }
    // Halloween costumes are absent from the regular sleep-style pool but the
    // Pokédex lists both Greengrass sites for their dedicated incense.
    for (const id of [9001, 9005]) if (index.has(id)) index.get(id).maps = [1, 10001];
    for (const entry of index.values()) {
      entry.events = windows.filter(w => w.ids.includes(entry.id));
    }
    return incenseIndex = [...index.values()].sort((a, b) => a.id - b.id);
  }
  function localTime(asOf) {
    // A date without a time represents the afternoon, after new arrivals.
    const time = asOf && /^\d{4}-\d{2}-\d{2}$/.test(asOf) ? asOf + 'T15:00' : asOf;
    const d = time ? new Date(time) : new Date();
    if (!Number.isFinite(d.getTime())) throw new RangeError('研究日期无效');
    return Date.UTC(d.getFullYear(), d.getMonth(), d.getDate(), d.getHours(), d.getMinutes());
  }
  function incenses(o = {}) {
    init();
    const map = Number(o.map ?? 1), now = localTime(o.asOf);
    if (!styles.islands[map]) throw new RangeError('没有这个岛屿的研究数据');
    return incenseCatalog().map(({ id, name, maps: base, events }) => {
      const maps = base.slice();
      const release = data.released?.[id];
      const early = release && now < Date.parse(release + 'T15:00Z');
      let event;
      for (const w of events) {
        if (now >= w.start && now < w.end) {
          for (const k of w.maps) if (!maps.includes(k)) maps.push(k);
        }
        if (!base.includes(map) && w.maps.includes(map) && (!event || now >= w.start)) event = w;
      }
      maps.sort((a, b) => a - b);
      if (early) maps.length = 0;
      const available = maps.includes(map);
      let status, note;
      if (!issued.has(id)) {
        status = 'unknown';
        note = '未核实此物种有专属熏香，仅供试算';
      } else if (early) {
        status = 'event';
        note = release + ' 15:00 起开放，当前仅供试算';
      } else if (event) {
        status = 'event';
        note = event.label + '限定，' + event.from.replace('T', ' ') + ' 至 ' +
          event.until.slice(0, 10) + ' 03:59' + (available ? '' : '，当前仅供试算');
      } else if (!available) {
        status = 'other';
        note = '本岛未列为适用营地，仅供试算';
      } else if (id >= 9000) {
        status = 'event';
        note = '活动曾发放，需持有对应造型的熏香';
      } else {
        status = 'regular';
        note = '本岛可用，须已持有熏香';
      }
      return { id, name, maps, available, status, note };
    });
  }
  // Ditto incense can draw transformations missing from the site's regular
  // island pool. Prefer direct rewards above these estimates. Equal-tier
  // transformations share their payout with Ditto's belly/Mew style.
  function dittoReward(map, serial) {
    if (map === 10001) {
      if (serial === 327) return [11175, 6237, 16];
      if (serial === 623) return [19849, 12496, 18];
    }
    if (map === 10002) {
      if ([322, 324, 325, 326].includes(serial)) return [11310, 6312, 16];
      if (serial === 623) return [20150, 12685, 18];
      // Pikachu sleep: published Cyan EX multipliers, Greengrass EX candy.
      if (serial === 213) return [9120, 5092, 14];
    }
    return null;
  }
  function prepare(o) {
    init();
    const map = Number(o.map ?? 1), area = styles.islands[map], meta = data.islands[map];
    if (!area || !meta) throw new RangeError('没有这个岛屿的研究数据');
    const strength = number(o.strength ?? 0, 0, 1e9, '卡比兽能量', true);
    const score = number(o.score ?? 100, 1, 100, '睡眠分数', true);
    const multiplier = number(o.multiplier ?? 1, 0.01, 100, '睡意之力倍率');
    const power = Math.floor(strength * score * multiplier + 1e-6);
    const starts = meta.starts;
    const slots = slotCount(starts, power);
    const sleep = ['没有特征', '平衡型', '无特征', '沒有特徵'].includes(o.sleep) ? ALL : (o.sleep || ALL);
    if (!TYPES.includes(sleep)) throw new RangeError('没有这个睡眠类型');
    const mixed = sleep !== ALL && !!o.mixed;
    // The two references round different quantities: the same-type quota
    // (RaenonX) versus the mixed quota (SDRice, including 1+2 at three slots).
    const fixed = o.profile === 'rice' ? slots - Math.floor(slots * 0.7) : Math.floor(slots * 0.3);
    const prescribed = sleep === ALL ? 0 : mixed ? fixed : slots;
    const { levels } = area;
    let level = 0;
    while (levels[level + 1]?.[1] <= strength) level++;
    const rice = o.profile === 'rice', reference = o.profile === 'reference';
    const profile = rice ? 'rice' : reference ? 'reference' : 'atlas';
    const date = dateKey(o.asOf);
    const newDays = rice ? 100 : reference ? 270 : 196;
    const target = Number(o.target || 0), targetStar = Number(o.targetStar || 0);
    if (Array.isArray(o.incense)) throw new RangeError('一次睡眠最多选择一种宝可梦熏香');
    const incense = number(o.incense ?? 0, 0, 1e6, '宝可梦熏香', true);
    const key = JSON.stringify([map, level, sleep, mixed, target, targetStar, profile, date, !!o.asOf,
      o.boosts, o.include, o.exclude, incense, o.itemId, o.itemRates, o.itemOverrides]);
    let compiled = cache.get(key);
    if (!compiled) {
      const include = new Set((o.include || []).map(Number));
      const exclude = new Set((o.exclude || []).map(Number));
      const rows = [], perfume = [];
      function add(index, rankIndex, extra, isIncense = false) {
        const [id, style, star, baseShards, baseExp, baseCandy] = styles.styles[index];
        const [normal, ex, serial, mask, rare, recent, tier, recent100] = data.styles[index];
        const rewards = profile === 'atlas' && (data.rewards?.[map]?.[index] ||
          (isIncense && id === 132 && dittoReward(map, serial)));
        const [shards, exp, candy] = rewards || [baseShards, baseExp, baseCandy];
        const [name, type] = styles.pokemon[id];
        const field = map === 10001 ? data.green : map === 10002 ? data.cyan : data.regular;
        // Lowest published Cyan EX cost is 112 SPO. High-tier costs there
        // are much closer to regular fields than to Greengrass EX costs.
        const fallback = map === 10001 || (rice && map === 10002) ? ex || normal :
          map === 10002 ? Math.max(112, normal) : normal;
        const units = rice ? fallback : field?.[index] || fallback;
        const cost = units * UNIT;
        const [rank, unlock] = levels[rankIndex];
        const release = data.released?.[id];
        const isNew = release ? date - Date.parse(release) < newDays * 86400000
                              : (rice ? recent100 : recent);
        const enabled = isIncense || (rankIndex <= level && !exclude.has(id) &&
          !(o.asOf && release && date < Date.parse(release)) &&
          (!extra || include.has(id)) && (mixed || sleep === ALL || sleep === type));
        const up = number(o.boosts?.[id] ?? 1, 0.001, 10000, '出现权重');
        const weight = isIncense ? 1 : up;
        const stock = data.items?.[map >= 10000 ? map : 0]?.[index]?.[o.itemId];
        const item = o.itemOverrides?.[id] ?? (o.itemId ? (stock ?? 0) : o.itemRates);
        const items = number((Array.isArray(item) ? item[star - 1] : item) ?? 0, 0, 1e6, '活动道具');
        const match = id === target && (!targetStar || targetStar === star);
        const row = { index, id, name, sleep: type, style, star, shards, exp, candy, items,
          serial, mask, cost, tier, rank, unlock, weight, extra, enabled, match,
          restricted: !!(rare || isNew) };
        (isIncense ? perfume : rows).push(row);
      }
      levels.forEach((v, r) => v[2].forEach(i => add(i, r, false)));
      meta.extras?.forEach(([i, r]) => add(i, r, true));
      if (incense) {
        styles.styles.forEach(([id], i) => { if (id === incense) add(i, 0, false, true); });
        if (!perfume.length) throw new RangeError('找不到这只宝可梦的熏香睡姿');
      }
      const main = rows.filter(r => r.enabled).sort(sortRows);
      const same = mixed ? main.filter(r => r.sleep === sleep) : main;
      perfume.sort(sortRows);
      const max = main.length ? main[main.length - 1].cost / UNIT : 0;
      compiled = { rows, main, same, perfume, max, tables: [],
        reserve: perfume.some(r => r.mask & 2) ? 2 : 0 };
      if (cache.size >= 12) cache.delete(cache.keys().next().value);
      cache.set(key, compiled);
    }
    return {
      map, sleep, mixed, strength, score, multiplier, power, prescribed, slots, starts,
      rank: levels[level][0], target, targetStar, profile, rice, camp: !!o.camp, incense,
      count: slots + Number(!!o.camp) + Number(!!incense),
      budget: Math.floor(power / UNIT), compiled
    };
  }

  function info(c) {
    const { map, sleep, mixed, strength, score, multiplier, power, slots, rank, count,
      camp, incense, target, targetStar } = c;
    return { map, sleep, mixed, strength, score, multiplier, power, slots, rank, count,
      camp, incense, target, targetStar, profile: c.profile };
  }
  function pool(o = {}) {
    const c = prepare(o);
    return { ...info(c), starts: c.starts.slice(), rows: c.compiled.rows.map(r =>
      ({ ...r, affordable: r.cost <= c.power })) };
  }

  // A table has one order for weighted rolls, a deterministic rank/serial tie-break
  // for the last roll, and a separate equal-weight low-power pool. Prefix sums
  // make the sampling path independent of the number of locked styles.
  function compile(rows) {
    if (!rows.length) throw new Error('没有可抽取的睡姿，请检查睡眠类型和筛选条件。');
    const n = rows.length;
    const costs = new Int32Array(n), cumulative = new Float64Array(n + 1);
    const full = new Int32Array(n + 1), limited = new Int32Array(n + 1);
    let f = -1, l = -1;
    for (let i = 0; i < n; i++) {
      const row = rows[i], cost = row.cost / UNIT;
      costs[i] = cost;
      cumulative[i + 1] = cumulative[i] + row.weight;
      if (f === -1 || costs[f] !== cost) f = i;
      if (!row.restricted && (l === -1 || costs[l] !== cost)) l = i;
      full[i + 1] = f;
      limited[i + 1] = l === -1 ? f : l;
    }
    return { rows, costs, cumulative, full, limited, low: Math.min(n, 10) };
  }
  function table(c, mask, pos) {
    const t = c.compiled;
    const isPerfume = pos >= c.slots + Number(c.camp);
    // A special incense reserves the only legendary slot before regular rolls.
    // Only that incense can release the reservation; the belly mask always applies.
    const which = isPerfume ? 2 : pos < c.prescribed ? 1 : 0;
    const key = which * 4 + mask;
    if (t.tables[key]) return t.tables[key];
    const blocked = isPerfume ? mask & ~t.reserve : mask;
    const source = isPerfume ? t.perfume : which ? t.same : t.main;
    const rows = source.filter(r => !(r.mask & blocked));
    return t.tables[key] = compile(rows);
  }
  function kind(c, pos) {
    return pos < c.slots - 1 ? 'normal' : pos === c.slots - 1 ? 'last' :
      pos === c.slots && c.camp ? 'camp' : 'incense';
  }
  function lowCount(c, pos, t) {
    return c.rice || kind(c, pos) === 'incense' ? 1 : t.low;
  }

  function checkpoint(o, fraction) {
    if (o.cancelled?.()) {
      const e = new Error('已取消计算');
      e.name = 'AbortError';
      throw e;
    }
    o.progress?.(fraction);
  }
  function random(seed) {
    if (seed == null) return Math.random;
    let v = Number(seed) >>> 0;
    return function () {
      v = (v + 0x6d2b79f5) | 0;
      let x = Math.imul(v ^ v >>> 15, 1 | v);
      x ^= x + Math.imul(x ^ x >>> 7, 61 | x);
      return ((x ^ x >>> 14) >>> 0) / 4294967296;
    };
  }
  function blank(c, model, samples = 0) {
    return { ...info(c), model, samples, stars: [0, 0, 0, 0], used: 0, usage: 0,
      shards: 0, exp: 0, candy: 0, items: 0, targetCount: 0, targetCandy: 0, chance: 0,
      slotRewards: Array.from({ length: c.count }, () => [0, 0, 0, 0, 0]) };
  }
  function award(out, position, row, mass, spends) {
    const slot = out.slotRewards[position];
    slot[0] += row.shards * mass;
    slot[1] += row.exp * mass;
    slot[2] += row.candy * mass;
    if (row.match) {
      slot[3] += mass;
      slot[4] += row.candy * mass;
    }
    out.items += row.items * mass;
    out.stars[row.star - 1] += mass;
    if (spends) out.used += row.cost * mass;
  }
  function finish(out, divisor = 1) {
    for (const r of out.slotRewards) {
      if (divisor !== 1) for (let i = 0; i < r.length; i++) r[i] /= divisor;
      out.shards += r[0];
      out.exp += r[1];
      out.candy += r[2];
      out.targetCount += r[3];
      out.targetCandy += r[4];
    }
    // A targeted species incense guarantees the species, not a particular star.
    out.chance = out.incense && out.incense === out.target && !out.targetStar ? 1 :
      Math.max(0, Math.min(1, out.chance / divisor));
    out.items /= divisor;
    out.used /= divisor;
    out.usage = out.power ? Math.min(1, out.used / out.power) : 0;
    out.stars = out.stars.map(x => x / divisor);
    return out;
  }

  function detail(list, key, row, turn, style) {
    let entry = list.get(key);
    if (!entry) {
      const { index, id, name, sleep, star, cost, serial } = row;
      entry = { id, name, sleep, count: 0, chance: 0, shards: 0, exp: 0, candy: 0, items: 0, turn: -1 };
      if (style) Object.assign(entry, { index, star, cost, serial, style: row.style });
      list.set(key, entry);
    }
    entry.count++;
    if (entry.turn !== turn) {
      entry.turn = turn;
      entry.chance++;
    }
    entry.shards += row.shards;
    entry.exp += row.exp;
    entry.candy += row.candy;
    entry.items += row.items;
  }
  function averages(list, n) {
    const rows = [...list.values()];
    for (const a of rows) {
      delete a.turn;
      for (const key of ['count', 'chance', 'shards', 'exp', 'candy', 'items']) a[key] /= n;
    }
    return rows.sort((a, b) => b.count - a.count || a.id - b.id || a.star - b.star);
  }

  function sample(c, o, trace) {
    const n = trace ? 1 : number(o.samples ?? 10000, 1, 1e7, '模拟次数', true);
    const rand = random(o.seed), out = blank(c, trace ? 'draw' : 'mc', n);
    const byId = o.details && new Map(), byStyle = o.details && new Map();
    if (trace) out.rows = [];
    for (let i = 0; i < n; i++) {
      if (!(i & 2047)) checkpoint(o, i / n);
      let mask = c.compiled.reserve, left = c.budget, hit = false;
      for (let j = 0; j < c.count; j++) {
        const t = table(c, mask, j), natural = j < c.slots;
        const size = upperBound(t.costs, natural ? left : c.budget);
        let k;
        if (!size) {
          k = Math.floor(rand() * lowCount(c, j, t));
        } else if (j === c.slots - 1) {
          k = (rand() < 0.2 ? t.full : t.limited)[size];
        } else {
          k = Math.min(size - 1, upperBound(t.cumulative, rand() * t.cumulative[size]) - 1);
        }
        const row = t.rows[k], spends = natural && size > 0;
        const before = c.power - (c.budget - left) * UNIT;
        if (spends) left -= t.costs[k];
        mask |= row.mask;
        hit ||= row.match;
        award(out, j, row, 1, spends);
        if (trace) {
          out.rows.push({ ...row, kind: kind(c, j), fallback: !size, poolSize: size ||
            lowCount(c, j, t), before, after: before - (spends ? row.cost : 0) });
        }
        if (byId) {
          detail(byId, row.id, row, i, false);
          detail(byStyle, row.index, row, i, true);
        }
      }
      if (hit) out.chance++;
    }
    if (byId) {
      out.byPokemon = averages(byId, n);
      out.byStyle = averages(byStyle, n);
    }
    checkpoint(o, 1);
    return finish(out, n);
  }

  // Group equal-cost transitions that lead to the same two-bit mask. The second
  // weight excludes the target, so the "not seen yet" branch keeps its exact
  // conditional mass. This avoids an independence approximation for chance.
  function grouped(t) {
    if (t.groups) return t.groups;
    const cost = [], flags = [], weight = [], misses = [];
    const ends = new Int32Array(t.rows.length + 1);
    for (let i = 0; i < t.rows.length; i++) {
      const row = t.rows[i], value = t.costs[i];
      let k = cost.length - 1;
      while (k >= 0 && cost[k] === value && flags[k] !== row.mask) k--;
      if (k < 0 || cost[k] !== value) {
        k = cost.length;
        cost.push(value);
        flags.push(row.mask);
        weight.push(0);
        misses.push(0);
      }
      weight[k] += row.weight;
      if (!row.match) misses[k] += row.weight;
      ends[i + 1] = cost.length;
    }
    return t.groups = { cost, flags, weight, misses, ends };
  }

  // The compact tree interpolates *remaining* budget between two neighboring
  // integer SPO anchors. Keep both sides of every affordability boundary, and
  // never move probability between masks or between target-hit histories.
  // Exact mode bypasses this step and merges identical states only.
  function grid(compiled) {
    if (compiled.grid) return compiled.grid;
    const limit = compiled.max * 8;
    const marked = new Uint8Array(limit + 1);
    for (let i = 0; i < limit; i += Math.max(1, Math.floor(i / 64))) marked[i] = 1;
    for (const row of compiled.main) {
      const value = row.cost / UNIT;
      marked[value] = marked[value - 1] = 1;
    }
    for (let i = 1; i <= 8; i++) marked[i * compiled.max] = 1;
    // Keep the frontiers dense even on mobile. A grid uses a few hundred
    // indices rather than one slot for every possible remaining SPO value.
    const anchors = [];
    const index = new Uint16Array(limit + 1);
    for (let j = 0; j <= limit; j++) {
      if (marked[j]) anchors.push(j);
      index[j] = anchors.length - 1;
    }
    return compiled.grid = { anchors, index };
  }
  function layer(capacity) {
    return { total: new Float64Array(capacity), unseen: new Float64Array(capacity),
      keys: new Int32Array(capacity), n: 0 };
  }
  function insert(a, key, p, q) {
    if (!a.total[key]) a.keys[a.n++] = key;
    a.total[key] += p;
    a.unseen[key] += q;
  }
  function project(next, points, left, mask, p, q) {
    const idx = points ? points.index[left] : left;
    if (points && left !== points.anchors[idx]) {
      const lo = points.anchors[idx];
      const f = (left - lo) / (points.anchors[idx + 1] - lo);
      insert(next, 4 * idx + mask, p * (1 - f), q * (1 - f));
      insert(next, 4 * (idx + 1) + mask, p * f, q * f);
    } else {
      insert(next, 4 * idx + mask, p, q);
    }
  }
  // Reuse two frontiers rather than retaining a full tree for each point.
  // On cancellation or error discard the scratch buffers, even mid-frontier.
  let scratch;
  function frontiers(capacity) {
    const saved = scratch;
    scratch = null;
    if (saved && saved[0].total.length >= capacity) return saved;
    const size = Math.max(8192, Math.ceil(capacity / 8192) * 8192);
    return [layer(size), layer(size)];
  }
  function fixedRoll(out, position, t, i, next, mask, left, p, q, spends) {
    const row = t.rows[i];
    award(out, position, row, p, spends);
    if (row.match) out.chance += q;
    if (next) insert(next, 4 * left + (mask | row.mask), p, row.match ? 0 : q);
  }
  function tree(c, o, compact) {
    const out = blank(c, compact ? 'set' : 'exact');
    // A fully funded gauge can never affect eligibility. Below that limit,
    // each transfer also caps the gauge at the most its children can spend.
    const saturated = c.budget >= c.compiled.max * c.slots;
    const points = compact && !saturated && c.budget > 127 ? grid(c.compiled) : null;
    const initial = saturated ? 0 : c.budget;
    // The input itself is never rounded, even if a low-power fallback carries
    // the entire initial budget to another draw. Reserve a key for that value.
    const startIndex = points ? points.anchors.length : initial;
    const buffers = frontiers(4 * (startIndex + 1));
    let [current, next] = buffers;
    insert(current, 4 * startIndex + c.compiled.reserve, 1, c.target ? 1 : 0);
    for (let j = 0; j < c.count; j++) {
      checkpoint(o, j / c.count);
      const natural = j < c.slots, last = j === c.slots - 1;
      const after = j + 1 < c.count ? next : null;
      const spendsNext = !saturated && j + 1 < c.slots;
      const ceiling = (c.slots - j - 1) * c.compiled.max;
      const tables = [], weights = [];
      for (let v = 0; v < current.n; v++) {
        if ((v & 4095) === 4095) checkpoint(o, (j + v / current.n) / c.count);
        const key = current.keys[v], mask = key & 3, idx = key >>> 2;
        const left = points ? (idx === startIndex ? initial : points.anchors[idx]) : idx;
        const p = current.total[key], q = current.unseen[key];
        current.total[key] = current.unseen[key] = 0;
        const t = tables[mask] || (tables[mask] = table(c, mask, j));
        const size = upperBound(t.costs, natural && !saturated ? left : c.budget);
        if (!size) {
          const k = lowCount(c, j, t);
          for (let i = 0; i < k; i++) fixedRoll(out, j, t, i, after, mask,
            spendsNext ? idx : 0, p / k, q / k, false);
        } else if (last) {
          const f = t.full[size], l = t.limited[size];
          if (f === l) fixedRoll(out, j, t, f, after, mask, 0, p, q, true);
          else {
            fixedRoll(out, j, t, f, after, mask, 0, p * 0.2, q * 0.2, true);
            fixedRoll(out, j, t, l, after, mask, 0, p * 0.8, q * 0.8, true);
          }
        } else {
          const g = grouped(t), end = g.ends[size];
          const mass = p / t.cumulative[size], unseen = q / t.cumulative[size];
          const bins = weights[mask] || (weights[mask] = new Float64Array(t.rows.length + 1));
          bins[size] += mass;
          for (let i = 0; i < end; i++) {
            const w = g.weight[i], m = g.misses[i];
            if (q && w !== m) out.chance += (w - m) * unseen;
            if (after) project(next, points, spendsNext ? Math.min(ceiling, left - g.cost[i]) : 0,
              mask | g.flags[i], mass * w, unseen * m);
          }
        }
      }
      // An eligible prefix of length N contributes the same probability per
      // weight unit to each member. Suffix sums recover slot rewards in O(rows).
      for (let mask = 0; mask < 4; mask++) if (weights[mask]) {
        const rows = tables[mask].rows, bins = weights[mask];
        let sum = 0;
        for (let i = rows.length - 1; i >= 0; i--) {
          sum += bins[i + 1];
          if (sum) award(out, j, rows[i], sum * rows[i].weight, natural);
        }
      }
      current.n = 0;
      const old = current;
      current = next;
      next = old;
    }
    scratch = buffers;
    checkpoint(o, 1);
    return finish(out);
  }

  function evaluate(o = {}) {
    const c = prepare(o);
    switch (o.model ?? 'set') {
      case 'mc': return sample(c, o, false);
      case 'exact': return tree(c, o, false);
      case 'set': return tree(c, o, true);
      default: throw new RangeError('未知研究模型');
    }
  }
  function draw(o = {}) {
    return sample(prepare(o), o, true);
  }
  function combine(first, second, rewardLimit = 10) {
    // The 11th and later Pokémon give 1 candy and half EXP/shards. Apply
    // this after weighting each position; a final roll may be worth much
    // more than an ordinary one. The two sessions have independent rolls.
    const out = {
      map: first.map, sleep: first.sleep, strength: first.strength,
      score: first.score + second.score, power: first.power + second.power,
      slots: first.slots + second.slots, count: first.count + second.count,
      model: first.model, samples: first.samples, target: first.target, targetStar: first.targetStar,
      stars: first.stars.map((v, i) => v + second.stars[i]),
      // Event research items are awarded on the first session of the day only.
      used: first.used + second.used, items: first.items,
      chance: first.chance + (1 - first.chance) * second.chance,
      shards: 0, exp: 0, candy: 0, targetCount: 0, targetCandy: 0,
      reduced: Math.max(0, first.count + second.count - rewardLimit),
      slotRewards: first.slotRewards.concat(second.slotRewards).map((r, i) => i < rewardLimit ?
        r.slice() : [r[0] / 2, r[1] / 2, 1, r[3], r[3]])
    };
    return finish(out);
  }
  const api = Object.freeze({ pool, draw, evaluate, combine, incenses, boosts, riceBoosts });
  host.AtlasResearch = api;
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
})(typeof window !== 'undefined' ? window : globalThis);
