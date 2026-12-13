/* Pokémon Sleep / helper EXP. Values and event dates are documented in xp-sources.md. */
(function (root, factory) {
  const api = factory();
  if (typeof module === "object" && module.exports) module.exports = api;
  if (root) root.SleepXP = api;
})(typeof window === "object" ? window : null, function () {
  "use strict";
  const cap = 70;
  // Index = current level. Entry at 1 is zero because captured progress starts at Lv. 1.
  const baseTotal = [0,
    0,54,125,233,361,525,727,971,1245,1560,
    1905,2281,2688,3107,3536,3976,4430,4899,5382,5879,
    6394,6931,7489,8068,8668,9290,9933,10598,11284,11992,
    12721,13469,14235,15020,15823,16644,17483,18340,19215,20108,
    21018,21946,22891,23854,24834,25831,26846,27878,28927,29993,
    31355,32917,34664,36610,38805,41084,43488,46021,48687,51493,
    54358,57280,60257,63286,66363,69458,72574,75718,78907,82162
  ];
  // Dream Shards spent on one candy, using the level before it is fed.
  const price = [0,
    14,18,22,27,30,34,39,44,48,50,
    52,53,56,59,62,66,68,71,74,78,
    81,85,88,92,95,100,105,111,117,122,
    126,130,136,143,151,160,167,174,184,192,
    201,211,221,227,236,250,264,279,295,309,
    323,338,356,372,391,437,486,538,593,651,
    698,750,804,866,932,1004,1084,1173,1272
  ];
  const curves = Object.fromEntries(Object.entries({ normal:10, slow:15, legendary:18, mythical:22 })
    .map(([key, tenths]) => [key, baseTotal.map(x => Math.floor((x * tenths + 5) / 10))]));
  const modes = Object.freeze({
    normal:Object.freeze({xp:1,shards:1}),
    boost:Object.freeze({xp:2,shards:5}),
    mini:Object.freeze({xp:2,shards:4})
  });
  const natureValues = { normal:[40,35,25], up:[47,41,30], down:[33,29,21] };
  function integer(n, low, high, label) {
    if (!Number.isSafeInteger(n) || n < low || n > high)
      throw new RangeError(label + (high === Number.MAX_SAFE_INTEGER ? "须为非负整数。" : "须为 " + low + " 至 " + high + " 的整数。"));
    return n;
  }
  function choose(map, key, label) {
    if (!Object.prototype.hasOwnProperty.call(map, key)) throw new TypeError("请选择有效的" + label + "。");
    return map[key];
  }
  function need(group, level) {
    const curve = choose(curves, group, "经验类型");
    integer(level, 1, cap, "等级");
    return level === cap ? 0 : curve[level + 1] - curve[level];
  }
  function create(group, level, remaining) {
    const span = need(group, level);
    if (remaining === undefined) remaining = span;
    integer(remaining, level === cap ? 0 : 1, span, "距下一级的经验");
    return Object.freeze({ group, level, remaining, total:curves[group][level] + span - remaining });
  }
  function fromTotal(group, total) {
    const curve = curves[group];
    let low = 1, high = cap;
    while (low < high) {
      const mid = Math.ceil((low + high) / 2);
      if (curve[mid] <= total) low = mid;
      else high = mid - 1;
    }
    return create(group, low, low === cap ? 0 : curve[low + 1] - total);
  }
  function checkedState(input) {
    if (!input || typeof input !== "object") throw new TypeError("请填写起始等级和经验。");
    return create(input.group, input.level, input.remaining);
  }
  function applyExp(input, exp) {
    const state = checkedState(input);
    integer(exp, 0, Number.MAX_SAFE_INTEGER, "获得经验");
    const ceiling = curves[state.group][cap];
    return fromTotal(state.group, state.total + Math.min(ceiling - state.total, exp));
  }
  function feed(input, qty, to, nature, mode) {
    const start = checkedState(input);
    const event = choose(modes, mode, "糖果模式");
    const values = choose(natureValues, nature, "经验性格");
    let state = start, used = 0, shards = 0, awarded = 0;
    while (used < qty && state.level < to) {
      const each = values[state.level < 25 ? 0 : state.level < 30 ? 1 : 2] * event.xp;
      const take = Math.min(qty - used, Math.ceil(state.remaining / each));
      const amount = take * each;
      used += take;
      shards += take * price[state.level] * event.shards;
      awarded += amount;
      state = fromTotal(state.group, Math.min(curves[state.group][cap], state.total + amount));
    }
    const exp = state.total - start.total;
    return {state, used, shards, exp, unused:Number.isFinite(qty) ? qty - used : 0, overflow:awarded - exp};
  }
  function candy(input, qty, nature = "normal", mode = "normal") {
    integer(qty, 0, Number.MAX_SAFE_INTEGER, "糖果数量");
    return feed(input, qty, cap, nature, mode);
  }
  function target(input, level, nature = "normal", mode = "normal") {
    integer(level, 1, cap, "目标等级");
    return feed(input, Infinity, level, nature, mode);
  }
  return Object.freeze({cap, modes, need, create, applyExp, candy, target});
});
