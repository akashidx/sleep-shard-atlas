/* xp-core.js */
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
    if (typeof key !== "string" || !Object.prototype.hasOwnProperty.call(map, key))
      throw new TypeError("请选择有效的" + label + "。");
    return map[key];
  }
  function tenths(value, label) {
    if (!Number.isFinite(value) || value < 1 || value > 10 || Math.round(value * 10) / 10 !== value)
      throw new RangeError(label + "须为 1 至 10，最多一位小数。");
    return value * 10;
  }
  function candyRates(mode) {
    const event = typeof mode === "string" ? choose(modes, mode, "糖果模式") : mode;
    if (!event || typeof event !== "object" || Array.isArray(event))
      throw new TypeError("请选择有效的糖果模式。");
    return {xp:tenths(event.xp, "经验倍率"), shards:tenths(event.shards, "碎片倍率")};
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
  function feed(input, qty, to, nature, mode, wallet = Infinity) {
    const start = checkedState(input);
    const rates = candyRates(mode);
    const values = choose(natureValues, nature, "经验性格");
    let state = start, used = 0, shards = 0, awarded = 0;
    while (used < qty && state.level < to) {
      // Round each candy first. Multiplying by integer tenths avoids errors such as 25 × 2.3 < 57.5.
      const base = values[state.level < 25 ? 0 : state.level < 30 ? 1 : 2];
      const each = Math.round(base * rates.xp / 10);
      const cost = Math.round(price[state.level] * rates.shards / 10);
      const take = Math.min(qty - used, Math.ceil(state.remaining / each), Math.floor((wallet - shards) / cost));
      if (!take) break;
      const amount = take * each;
      used += take;
      shards += take * cost;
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
  // Stop before the first unaffordable candy. A missing balance is unconstrained.
  function affordable(input, qty, {stock, wallet} = {}, nature = "normal", mode = "normal") {
    integer(qty, 0, Number.MAX_SAFE_INTEGER, "糖果数量");
    if (stock !== undefined) integer(stock, 0, Number.MAX_SAFE_INTEGER, "现有糖果数量");
    if (wallet !== undefined) integer(wallet, 0, Number.MAX_SAFE_INTEGER, "现有梦之碎片");
    const run = feed(input, Math.min(qty, stock ?? Infinity), cap, nature, mode, wallet);
    return {...run, unused:qty - run.used};
  }
  function target(input, level, nature = "normal", mode = "normal") {
    integer(level, 1, cap, "目标等级");
    return feed(input, Infinity, level, nature, mode);
  }
  function quick({group, level, remaining = 0, goal, nature = "normal", mode = "normal"} = {}) {
    integer(level, 1, cap - 1, "当前等级");
    integer(goal, level + 1, cap, "目标等级");
    const start = create(group, level, remaining === 0 ? undefined : remaining);
    const result = target(start, goal, nature, mode);
    const required = curves[group][goal] - start.total;
    // Continuous nap equivalents. The planner handles withdrawal rules and individual stays.
    const factor = nature === "up" ? 118 : 100;
    const normalRate = 150 * factor / 100, boostRate = 600 * factor / 100;
    const normalDays = required / normalRate, boostDays = required / boostRate;
    const nap = {normalDays, boostDays, tickets:boostDays / 7, normalRate, boostRate};
    return {...result, required, nap};
  }
  return Object.freeze({cap, modes, need, create, applyExp, candy, affordable, target, quick});
});

;
/* xp-nap.js */
/* Pokémon Sleep — Munchlax's Nap Island. See xp-nap-sources.md. */
((root, factory) => {
  const api = factory();
  if (typeof module === "object" && module.exports) module.exports = api;
  if (root) root.SleepNap = api;
})(typeof window === "undefined" ? undefined : window, () => {
  "use strict";
  const DAY = 1440;
  const TICKET = 7 * DAY;
  const MAX_STAY = 365 * DAY;
  const UNIT = 100 * DAY;
  function number(value, field) {
    if (typeof value !== "number" &&
        (typeof value !== "string" || !/^(?:\d+(?:\.\d*)?|\.\d+)(?:e[+-]?\d+)?$/i.test(value.trim()))) {
      throw new RangeError(field + "须填写有效数字。");
    }
    const n = Number(value);
    if (!Number.isFinite(n) || n < 0) throw new RangeError(field + "须为非负数。");
    return n;
  }
  function whole(value, field) {
    const n = number(value, field);
    if (!Number.isSafeInteger(n)) throw new RangeError(field + "须为有效的非负整数。");
    return n;
  }
  function minutesFromDays(value) { return minutesFrom(value, DAY, "天数"); }
  function minutesFromHours(value) { return minutesFrom(value, 60, "午睡券剩余小时"); }
  function minutesFrom(value, scale, label) {
    const n = number(value, label) * scale;
    // Correct the machine's representation of exact minute boundaries.
    const nearest = Math.round(n);
    return whole(Math.abs(n - nearest) <= Number.EPSILON * Math.max(1, n) ?
      nearest : Math.floor(n), "寄放分钟数");
  }
  function localMillis(value) {
    const match = typeof value === "string" &&
      /^(\d{4})-(\d{2})-(\d{2})T(\d{2}):(\d{2})$/.exec(value);
    if (!match) throw new RangeError("请填写完整的本地日期和时间。");
    const [y, m, d, h, min] = match.slice(1).map(Number);
    const date = new Date(value);
    if (y < 1 || date.getFullYear() !== y || date.getMonth() !== m-1 ||
        date.getDate() !== d || date.getHours() !== h || date.getMinutes() !== min) {
      throw new RangeError("请选择有效的本地日期和时间。");
    }
    return date.getTime();
  }
  function minutesBetween(start, end) {
    const a = localMillis(start), b = localMillis(end);
    if (b < a) throw new RangeError("取出时间不能早于放入时间。");
    return Math.floor((b - a) / 60000);
  }
  function calculate({
    minutes, nature = "normal", tickets = 0, carryMinutes = 0,
    priorMinutes = 0, priorXp = 0
  } = {}) {
    minutes = whole(minutes, "寄放分钟数");
    tickets = whole(tickets, "新用午睡券张数");
    carryMinutes = whole(carryMinutes, "午睡券剩余分钟数");
    priorMinutes = whole(priorMinutes, "先前寄放分钟数");
    priorXp = whole(priorXp, "岛上已累计经验");
    if (!["up", "normal", "down"].includes(nature)) throw new RangeError("请选择经验性格。");
    if (!priorMinutes && priorXp) throw new RangeError("请填写已累计经验对应的寄放时长。");
    if (!priorMinutes && !minutes) throw new RangeError("寄放时长须至少为一分钟。");
    const totalMinutes = whole(priorMinutes + minutes, "总寄放分钟数");
    const available = whole(carryMinutes + tickets * TICKET, "午睡券总分钟数");
    const elapsed = Math.min(priorMinutes, MAX_STAY);
    const trainedMinutes = Math.min(minutes, MAX_STAY - elapsed);
    const boostedMinutes = Math.min(available, trainedMinutes);
    const factor = nature === "up" ? 118 : 100;
    // Keep the numerator integral so that exact EXP thresholds do not drift.
    const addedUnits = (150 * trainedMinutes + 450 * boostedMinutes) * factor;
    // When continuing a visit, the in-game counter shows only an integer.
    // Recover its possible fractional part from the elapsed time and the
    // integer number of previously boosted minutes when those inputs agree.
    // Different histories with the same displayed value can differ by 1 EXP.
    const priorBase = 150 * elapsed * factor, oneBoosted = 450 * factor;
    if (priorXp > Math.floor(600 * MAX_STAY * 118 / UNIT)) {
      throw new RangeError("岛上已累计经验超过一次寄放可能获得的经验。");
    }
    const minBoost = Math.max(0, Math.ceil((priorXp * UNIT - priorBase) / oneBoosted));
    const maxBoost = Math.min(elapsed, Math.floor(((priorXp + 1) * UNIT - 1 - priorBase) / oneBoosted));
    const knownHistory = minBoost <= maxBoost;
    // For approximate prior times, trust the EXP the user actually sees.
    const lowUnits = knownHistory ? priorBase + oneBoosted * minBoost : priorXp * UNIT;
    const highUnits = knownHistory ? priorBase + oneBoosted * maxBoost : (priorXp + 1) * UNIT - 1;
    const accruedXp = Math.floor((lowUnits + addedUnits) / UNIT);
    const early = totalMinutes < TICKET;
    const withdraw = n => early ? Math.ceil(n / 2) : n;
    return {
      xp: withdraw(accruedXp),
      xpUpper: withdraw(Math.floor((highUnits + addedUnits) / UNIT)),
      accruedXp, minutes, priorMinutes, priorXp, totalMinutes, trainedMinutes,
      boostedMinutes, ticketMinutesLeft: available - boostedMinutes,
      early, capped: totalMinutes > MAX_STAY
    };
  }
  // A 365-day stay yields an integer amount. If the final stay would be
  // shorter than seven days, move a whole week out of the preceding stay.
  // This avoids the early-withdrawal penalty without adding any idle time.
  function targetTime(required, nature = "normal", boosted = false) {
    required = whole(required, "目标经验");
    if (!required) return {minutes:0, shiftWeek:false};
    const tickets = boosted ? Math.ceil(MAX_STAY / TICKET) : 0;
    const year = calculate({minutes:MAX_STAY, nature, tickets}).xp;
    const years = Math.floor((required - 1) / year);
    let rest = required - years * year;
    const week = calculate({minutes:TICKET, nature, tickets}).xp;
    const shiftWeek = years > 0 && rest < week;
    if (shiftWeek) rest += week;
    let low = 1, high = MAX_STAY;
    while (low < high) {
      const minutes = Math.floor((low + high) / 2);
      if (calculate({minutes,nature,tickets}).xp >= rest) high = minutes;
      else low = minutes + 1;
    }
    const minutes = years * MAX_STAY - (shiftWeek ? TICKET : 0) + low;
    return {minutes:whole(minutes, "总寄放分钟数"), shiftWeek};
  }
  return Object.freeze({calculate, minutesBetween, minutesFromDays, minutesFromHours, targetTime,
    DAY_MINUTES: DAY, TICKET_MINUTES: TICKET, MAX_STAY_MINUTES: MAX_STAY});
});

;
/* xp-ui.js */
(() => {
  'use strict';
  function init() {
    const root = document.getElementById('experience');
    if (!root || root.dataset.xpReady) return;
    const X = window.SleepXP, N = window.SleepNap;
    const $ = key => document.getElementById('xp-' + key);
    if (!X || !N) { $('start').textContent = '计算模块未能载入，请刷新后重试。'; return; }
    root.dataset.xpReady = 'true';
    const key = 'sleep-atlas.training.v2';
    const fields = ['group','level','remaining','banked','nature','continue','prior-days','prior-ticket','anchor','goal','stock','wallet'];
    const labels = {normal:'普通糖果',boost:'糖果增强',mini:'迷你糖果增强',custom:'自定义倍率'};
    const modes = '<option value="normal">普通糖果</option><option value="boost">糖果增强</option><option value="mini">迷你糖果增强</option><option value="custom">自定义倍率</option>';
    const fmt = n => n.toLocaleString('zh-CN');
    const pad = n => String(n).padStart(2,'0');
    function local(t) {
      const d = new Date(t);
      if (!Number.isFinite(d.getTime()) || d.getFullYear() < 1 || d.getFullYear() > 9999) throw Error('日期超出可表示的范围。');
      return String(d.getFullYear()).padStart(4,'0') + '-' + pad(d.getMonth()+1) + '-' + pad(d.getDate()) + 'T' + pad(d.getHours()) + ':' + pad(d.getMinutes());
    }
    function time(raw) {
      if (!raw || !/^\d{4}-\d\d-\d\dT\d\d:\d\d$/.test(raw)) throw Error('请填写完整的日期和时间。');
      const n = new Date(raw).getTime();
      if (!Number.isFinite(n) || local(n) !== raw) throw Error('日期或时间无效。');
      return n;
    }
    function whole(raw, label, min=0) {
      if (String(raw).trim()==='' || !Number.isSafeInteger(Number(raw)) || Number(raw) < min) throw Error(label+'须为'+(min ? '正' : '非负')+'整数。');
      return Number(raw);
    }
    const duration = m => {
      const d=Math.floor(m/1440), h=Math.floor(m%1440/60), min=m%60;
      return (d ? d+'天' : '') + (h ? h+'小时' : '') + (min ? min+'分钟' : '') || '0分钟';
    };
    const nextText = st => st.level === X.cap ? '已达等级上限' : '距下一级还需 ' + fmt(st.remaining) + ' EXP';
    const stateText = st => 'Lv. ' + st.level + ' · ' + nextText(st);
    const nice = t => local(t).replace('T',' ');
    const makeStep = kind => kind==='nap' ? {kind,timing:'days',days:'7',start:'',end:'',tickets:'0'} : {kind:'candy',qty:'10',mode:'normal',xp:'1',shards:'1'};
    let steps = [], calcTimes = [], orderMsg = '';
    $('anchor').value = local(Date.now());
    $('level').max = $('goal').max = X.cap;
    const rescueKey = key+'.recovery';
    let original=null, rescue=null, warning='', pinnedAnchor=false;
    try {
      original=localStorage.getItem(key);
      rescue=localStorage.getItem(rescueKey);
      const saved=JSON.parse(original);
      if (original!==null && (!saved || typeof saved.fields!=='object' || !saved.fields ||
          Array.isArray(saved.fields) || !Array.isArray(saved.steps))) throw Error('无法读取培养计划。');
      if (saved && saved.fields && Array.isArray(saved.steps)) {
        for (const f of fields) {
          if (!Object.hasOwn(saved.fields,f)) continue;
          const value=saved.fields[f];
          if (f==='continue' && typeof value==='boolean') $(f).checked=value;
          else if (f!=='continue' && typeof value==='string') {
            const previous=$(f).value;
            $(f).value=value;
            if ($(f).value!==value) {rescue=original;$(f).value=previous;}
          } else rescue=original;
        }
        // Older plans used candy timestamps to position later duration-only stays.
        let formerCandyTime=null;
        steps=saved.steps.filter(s=>{
          if (s?.kind==='candy') return typeof s.qty==='string';
          if (s?.kind==='nap') return s.timing==='dates' ? typeof s.start==='string' &&
            typeof s.end==='string' : typeof s.days==='string';
          return false;
        }).map(s=>{
          const copy=makeStep(s.kind);
          for(const k of Object.keys(copy)) if(k!=='kind' && typeof s[k]==='string') copy[k]=s[k];
          if (Object.keys(copy).some(k=>Object.hasOwn(s,k)&&typeof s[k]!=='string')) rescue=original;
          if (copy.kind==='candy' && !Object.hasOwn(labels,copy.mode)) {rescue=original;copy.mode='normal';}
          if (copy.kind==='nap' && !['days','dates'].includes(copy.timing)) {rescue=original;copy.timing='days';}
          if (saved.version!==3) {
            if(copy.kind==='candy' && s.at) {
              try {formerCandyTime=time(s.at);}catch {formerCandyTime=null;}
            } else if(copy.kind==='nap') {
              if(copy.timing==='days' && !copy.start && formerCandyTime!==null)copy.start=local(formerCandyTime);
              formerCandyTime=null;
            }
          }
          return copy;
        });
        if (steps.length!==saved.steps.length) rescue=original;
        pinnedAnchor=typeof saved.pinnedAnchor==='boolean' ? saved.pinnedAnchor : steps.some(s=>s.kind==='nap');
      }
    } catch {
      if (original!==null) rescue=original;
      else warning='无法读取本机存档，当前修改可能不会保存。';
    }
    function serialize() {
      const data={};
      for (const f of fields) data[f]=f==='continue'?$(f).checked:$(f).value;
      return JSON.stringify({version:3,fields:data,steps,pinnedAnchor});
    }
    function showStorageStatus() {
      $('storage').hidden=rescue===null && !warning;
      $('recovery').hidden=rescue===null;
      $('unsaved').hidden=!warning;
      $('warning').textContent=warning;
    }
    function downloadPlan(name, data) {
      const link=document.createElement('a');
      const href=URL.createObjectURL(new Blob([data],{type:'application/json'}));
      link.href=href;
      link.download=name+'.json';
      document.body.append(link);
      link.click();
      link.remove();
      setTimeout(()=>URL.revokeObjectURL(href),30000);
    }
    $('get-original').addEventListener('click',()=>downloadPlan('培养计划原存档',rescue));
    $('get-current').addEventListener('click',()=>downloadPlan('培养计划',serialize()));
    function save() {
      try {
        if (Array.from($('plan-panel').querySelectorAll('input')).some(el=>el.validity.badInput)) {
          warning='输入尚未填完，修正后会自动保存。';
          return;
        }
        if (localStorage.getItem(key)!==original) {
          warning='其他页面已修改计划。本页更改未保存，请先导出再刷新。';
          return;
        }
        if (rescue!==null && rescue===original) {
          const prev=localStorage.getItem(rescueKey);
          if (prev!==null && prev!==rescue) {
            warning='已保留另一份原存档。为避免覆盖，当前更改未保存。';
            return;
          }
          if (prev===null) localStorage.setItem(rescueKey,rescue);
        }
        const next=serialize();
        if (next!==original) localStorage.setItem(key,next);
        original=next;
        warning='';
      } catch {warning='未能保存到本机，离开前请导出当前计划。';}
    }
    function renderSteps() {
      const html=steps.map((s,i)=>{
        const isNap=s.kind==='nap', title=isNap?'午睡岛寄放':'使用糖果';
        let body='';
        if(isNap) {
          body='<label>时长输入方式<select data-field="timing"><option value="days">直接填天数</option><option value="dates">按起止日期</option></select></label>';
          if(s.timing==='days')body+='<label>寄放天数<input type="number" min="0" step="any" data-field="days" placeholder="例如 7 或 1.5"></label><label class="xp-wide">开始时间（选填）<input type="datetime-local" data-field="start"><small>留空接上一步</small></label>';
          else body+='<label>开始时间<input type="datetime-local" data-field="start"></label><label>取回时间<input type="datetime-local" data-field="end"></label>';
          body+='<label class="xp-wide">新开启的午睡券（张）<input min="0" step="1" inputmode="numeric" type="number" data-field="tickets"><small>0 张不开券。每张可强化 7 天，剩余时长可带到下次寄放。</small></label>';
        } else {
          body='<label>糖果数量<input type="number" min="0" step="1" inputmode="numeric" data-field="qty"></label><label>喂糖方式<select data-field="mode">'+modes+'</select></label>';
          if (s.mode==='custom') body+='<label>经验获取倍率<input min="1" max="10" step="0.1" type="number" inputmode="decimal" data-field="xp"></label><label>梦碎消耗倍率<input min="1" max="10" step="0.1" type="number" inputmode="decimal" data-field="shards"></label>';
        }
        return '<li class="xp-step" data-index="'+i+'" data-kind="'+s.kind+'"><div class="xp-step-head"><span class="xp-step-number">'+pad(i+1)+'</span><h4>'+title+'</h4><div class="xp-step-tools"><button type="button" data-action="up" aria-label="上移第 '+(i+1)+' 步" '+(i?'':'disabled')+'>↑</button><button type="button" data-action="down" aria-label="下移第 '+(i+1)+' 步" '+(i<steps.length-1?'':'disabled')+'>↓</button><button type="button" data-action="remove" aria-label="移除第 '+(i+1)+' 步">移除</button></div></div><div class="xp-fields">'+body+'</div><div class="xp-step-result" aria-live="polite"></div></li>';
      }).join('');
      $('steps').innerHTML=html;
      Array.from($('steps').children).forEach((li,i)=>{for(const el of li.querySelectorAll('[data-field]')) {
        const value=steps[i][el.dataset.field];
        el.value=value;
        if (el.value!==value && original!==null) rescue=original;
      }});
      const napCount=steps.filter(s=>s.kind==='nap').length;
      $('empty').hidden=steps.length>0; $('anchor-row').hidden=napCount===0; $('sort').hidden=napCount<2;
    }
    function anchorTime() {
      try {return time($('anchor').value);}
      catch {return Date.now();}
    }
    function napTimes(s,prev) {
      const start=s.start ? time(s.start) : prev;
      if (s.timing==='dates' && !s.start) throw Error('请填写寄放开始时间。');
      const mins=s.timing==='dates'?N.minutesBetween(s.start,s.end):N.minutesFromDays(s.days);
      // A pure duration can be simulated without anchoring it to the calendar.
      if(start===null || start===undefined)return {start:null,end:null,mins};
      const end=start+mins*60000;
      local(end);
      return {start,end,mins};
    }
    function resultFor(el,heading,detail,bad=false) {
      el.classList.toggle('xp-error',bad); el.textContent='';
      if (heading) { const b=document.createElement('strong');b.textContent=heading;el.append(b); }
      el.append(document.createTextNode(detail));
    }
    function optionalAmount(id,label) {
      const input=$(id);
      if (input.validity.badInput) throw Error(label+'须为非负整数。');
      return whole(input.value || '0', label);
    }
    // Blank means unbounded. Invalid input must not be treated as free resources.
    function readBalance(id) {
      const input=$(id);
      input.removeAttribute('aria-invalid');
      if (input.value==='' && !input.validity.badInput) return undefined;
      try {return whole(input.value,'库存');}
      catch {input.setAttribute('aria-invalid','true');return null;}
    }
    function stockNote(id,balance,cost,unit) {
      const note=$(id+'-result');
      note.hidden=balance===undefined || (balance!==null && cost===null);
      if (note.hidden) {note.textContent='';return;}
      const difference=balance-cost;
      note.classList.toggle('xp-shortage',balance!==null && difference<0);
      note.textContent=balance===null?'请填非负整数':difference===0?'刚好够用':
        (difference<0?'还缺 ':'剩余 ')+fmt(Math.abs(difference))+unit;
    }
    function updateProgress(state, goal) {
      $('progress').hidden = !state;
      if (!state) return;
      const required = X.create(state.group, goal).total;
      const shortfall = Math.max(0, required - state.total);
      $('progress-title').textContent = '目标 Lv. ' + goal;
      $('progress-detail').textContent = shortfall ? '还差 ' + fmt(shortfall) + ' EXP' : '已达目标';
      $('progress-bar').value = shortfall ? state.total / required * 100 : 100;
    }
    // Simple estimates have their own state so a trial never edits a saved plan.
    const q = id => $('q-' + id);
    const quick = $('target-panel');
    const initial = {group:'normal', nature:'normal', rate:'1', cost:'1', level:'1', goal:'30', rem:'0'};
    const storageKey = 'sleep-atlas.quick.v1';
    const controls = ['level','goal','rate','cost'];
    const icons = {normal:26, slow:149, legendary:243, mythical:491};
    const settings = {...initial};
    let planEnd = null, ready = null;
    try {
      const prior = JSON.parse(localStorage.getItem(storageKey));
      if (prior && Object.hasOwn(icons,prior.group) && ['up','down','normal'].includes(prior.nature)) {
        for (const k of Object.keys(initial)) if (typeof prior[k] === 'string') settings[k]=prior[k];
      }
    } catch {}
    function hydrate() {
      for (const field of [...controls,'rem']) q(field).value = settings[field];
    }
    hydrate();
    quick.querySelectorAll('[data-face]').forEach(img => {img.loading='lazy';img.src = window.AtlasArt.pokemon[img.dataset.face];});
    const fixed = n => (Math.floor(n*100+1e-8)/100).toFixed(2);
    function planMatches(v) {
      return planEnd && planEnd.level === v.level && planEnd.group === v.group &&
        planEnd.remaining === (v.remaining || X.need(v.group,v.level)) && $('nature').value === v.nature;
    }
    function hasPlan() {
      return steps.length>0 || $('continue').checked || Number($('banked').value)>0 ||
        $('group').value!=='normal' || $('nature').value!=='normal' || $('level').value!=='1' ||
        $('remaining').value!=='' || $('goal').value!=='30';
    }
    function formatTime(total) {
      return [Math.floor(total/1440)+' 天',Math.floor(total%1440/60)+' 小时',total%60+' 分钟']
        .filter(v=>!v.startsWith('0 ')).join(' ');

    }
    function renderQuick(store=true) {
      const values={};
      for (const name of controls) {
        const field=q(name), slider=q(name+'-slider');
        const min=Number(field.min),max=Number(field.max);
        const number=field.valueAsNumber;
        values[name]=number;
        slider.value=String(Number.isFinite(number)?number:min);
        slider.style.setProperty('--fill',(Number(slider.value)-min)*100/(max-min)+'%');
        field.removeAttribute('aria-invalid');
        for (const b of field.closest('[data-xcontrol]').querySelectorAll('[data-delta]')) {
          b.disabled=Number(b.dataset.delta)===1 ? number>=max : number<=min;
        }
      }
      const {level,goal,rate,cost}=values;
      const {group,nature}=settings;
      const preset=Object.keys(X.modes).find(k=>X.modes[k].xp===rate && X.modes[k].shards===cost);
      const mode=preset || {xp:rate,shards:cost};
      for (const [name,selected] of Object.entries({xgroup:group,xnature:nature,xmode:preset})) {
        for(const btn of quick.querySelectorAll('[data-'+name+']')) btn.setAttribute('aria-pressed',String(btn.dataset[name]===selected));
      }
      for (const btn of quick.querySelectorAll('[data-stop]')) {
        const name=btn.closest('[data-xcontrol]').dataset.xcontrol;
        btn.setAttribute('aria-pressed',String(values[name]===Number(btn.dataset.stop)));
      }
      const remaining=q('rem').value==='' && !q('rem').validity.badInput?0:q('rem').valueAsNumber;
      const full=Number.isInteger(level) && level>0 && level<X.cap ? X.need(group,level):null;
      q('rem').removeAttribute('aria-invalid');
      q('rem').max=full ?? '';
      q('hint').textContent=full?'刚升级填 0，最多 '+fmt(full):'刚升级填 0';
      q('avatar').loading='lazy';q('avatar').src=window.AtlasArt.pokemon[icons[group]];
      q('badge').textContent=preset?labels[preset]:'自定义倍率';
      q('custom').hidden=!!preset;
      q('error').hidden=true;
      const state={group,nature,level,goal,remaining,mode};
      let result=null;
      try {
        for (const name of [...controls,'rem']) {
          const field=q(name);
          const val=name==='rem'?remaining:values[name];
          const isRate=['rate','cost'].includes(name);
          if (!Number.isFinite(val) || !field.validity.valid || (isRate ? Math.round(val*10)/10!==val : !Number.isInteger(val))) {
            field.setAttribute('aria-invalid','true');
            throw Error(field.getAttribute('aria-label')+'应在 '+field.min+' 至 '+field.max+' 之间，'+(isRate?'最多一位小数。':'请填整数。'));
          }
        }
        if (level>=goal) throw Error('目标等级需要高于当前等级。');
        result=X.quick(state);
        Object.assign(settings,{level:String(level),goal:String(goal),rem:String(remaining),rate:String(rate),cost:String(cost)});
        if (store) {
          try {localStorage.setItem(storageKey,JSON.stringify(settings));}
          catch {q('error').textContent='当前试算可用，设置未能保存到本机。';q('error').hidden=false;}
        }
      } catch (e) {
        q('error').textContent=e.message;
        q('error').hidden=false;
      }
      ready=result?{state,result,preset}:null;
      q('levels').textContent=result?'Lv.'+level+' 至 Lv.'+goal:'请检查输入';
      $('target-candy').textContent=result?fmt(result.used):'—';
      $('target-shards').textContent=result?fmt(result.shards):'—';
      q('need').textContent=result?fmt(result.required):'—';
      const nap=result?.nap;
      q('normal-rate').textContent=nap?nap.normalRate+' EXP / 天':'';
      q('boost-rate').textContent=nap?nap.boostRate+' EXP / 天':'';
      const days=value=>value<.01?'不足 0.01 天':fixed(value)+' 天';
      q('days').textContent=nap?days(nap.normalDays):'—';
      q('fast').textContent=nap?days(nap.boostDays):'—';
      q('tickets').textContent=nap?(nap.tickets<.01?'不足 0.01 张':'折合 '+fixed(nap.tickets)+' 张')+' · 需备 '+Math.ceil(nap.tickets)+' 张':'';
      q('nap-note').textContent=nap?.normalDays>365?'普通寄放需分次，每次最多累计 365 天。':
        '按每日经验折算，未满 7 天取回时经验减半。';
      q('real').hidden=!nap;
      if (nap) {
        const normal=N.targetTime(result.required,nature);
        const boosted=N.targetTime(result.required,nature,true);
        q('normal-min').textContent=formatTime(normal.minutes);
        q('boost-min').textContent=formatTime(boosted.minutes);
        if(normal.shiftWeek)q('nap-note').textContent='普通寄放分次计算。倒数第二段寄放 358 天，让最后一段也满 7 天，避免经验减半。';
      }
      const occupied=hasPlan(), match=result && planMatches(state);
      q('send').disabled=!ready || (occupied && !match && (!planEnd || planEnd.level===X.cap));
      q('send').textContent=occupied?(match?'追加到培养计划':'接着已有计划计算'):'加入培养计划';
      q('explain').textContent=!ready?'请先检查输入。':occupied && !match?
        (!planEnd?'请先检查培养计划。':planEnd.level===X.cap?'已有计划已达满级。':'使用计划结束时的等级、经验和性格继续试算，保留原步骤。'):
        (result.state.level>state.goal?'最后一颗糖可直接升至 Lv.'+result.state.level+'。':result.exp>result.required?'最后一颗糖多出 '+fmt(result.exp-result.required)+' EXP，计入下一级。':'');
    }
    function updateField(name,value) {
      if (value!==undefined) q(name).value=String(value);
      // When the two thumbs meet, move the other endpoint by one level.
      if(name==='level'||name==='goal') {
        const level=q('level'),goal=q('goal');
        if (q(name).value!=='' && q(name).validity.valid && level.valueAsNumber>=goal.valueAsNumber) {
          if (name==='level') goal.value=level.valueAsNumber+1;
          else level.value=goal.valueAsNumber-1;
        }
      }
      renderQuick();
    }
    function followPlan(keepGoal=false) {
      if(!planEnd || planEnd.level===X.cap)return;
      settings.group=planEnd.group;
      settings.nature=$('nature').value;
      q('level').value=planEnd.level;
      q('rem').value=planEnd.remaining===X.need(planEnd.group,planEnd.level)?0:planEnd.remaining;
      q('goal').value=Math.min(X.cap,Math.max(planEnd.level+1,Number(keepGoal?q('goal').value:$('goal').value)||30));
      renderQuick();
      $('simple-tab').click();
    }
    // A rating trial only populates this form. Neither saved quick settings nor the plan are replaced.
    window.openAtlasQuickTrial = ({level,goal,nature,group}) => {
      Object.assign(settings,initial,{group,nature,level:String(level),goal:String(goal)});
      hydrate();
      renderQuick(false);
      $('simple-tab').click();
    };
    function applyQuick() {
      if (!ready) return;
      const {state,result,preset}=ready;
      if (hasPlan() && !planMatches(state)) {followPlan(true); return;}
      if (!hasPlan()) {
        $('group').value=state.group;
        $('nature').value=state.nature;
        $('level').value=state.level;
        $('remaining').value=state.remaining || '';
      }
      $('goal').value=state.goal;
      const step=makeStep('candy');
      step.qty=String(result.used);
      step.mode=preset || 'custom';
      if(!preset) {step.xp=String(state.mode.xp);step.shards=String(state.mode.shards);}
      steps.push(step);
      orderMsg='已加入第 '+steps.length+' 步，共 '+fmt(result.used)+' 颗糖。';
      rerender();
      $('plan-tab').click();
      const last=$('steps').lastElementChild;
      requestAnimationFrame(()=>last?.scrollIntoView({block:'nearest',behavior:'instant'}));
    }
    $('reset-quick').addEventListener('click',()=>{Object.assign(settings,initial);hydrate();renderQuick();});
    $('follow').addEventListener('click',()=>followPlan());
    quick.addEventListener('click',event=>{
      const b=event.target.closest('button');
      if (!b) return;
      const d=b.dataset;
      if (b===q('send')) {applyQuick();return;}
      if (d.xgroup) settings.group=d.xgroup;
      if (d.xnature) settings.nature=d.xnature;
      if (d.xmode) {
        const m=X.modes[d.xmode];
        q('rate').value=m.xp;
        q('cost').value=m.shards;
      }
      if(d.delta || d.stop) {
        const name=b.closest('[data-xcontrol]').dataset.xcontrol, field=q(name);
        if (d.stop) updateField(name,d.stop);
        else {
          const delta=Number(d.delta)*Number(field.step);
          const n=Number.isFinite(field.valueAsNumber)?field.valueAsNumber:Number(q(name+'-slider').value);
          updateField(name, Math.max(Number(field.min),Math.min(Number(field.max),Math.round((n+delta)*10)/10)));
        }
        return;
      }
      renderQuick();
    });
    for(const type of ['input','change']) quick.addEventListener(type,e=>{
      const name=e.target.closest('[data-xcontrol]')?.dataset.xcontrol;
      if (!name) {renderQuick();return;}
      if(e.target.type==='range') updateField(name,e.target.value);
      else updateField(type==='change'?name:'editing');
    });

    function calculate(store=true) {
      const nature=$('nature').value, cont=$('continue').checked;
      $('cont-fields').hidden=!cont;
      $('banked-hint').textContent=cont ? '填岛上面板累计 EXP' : '填尚未计入等级的可领取值';
      const rows=Array.from($('steps').querySelectorAll('.xp-step-result'));
      let initState=null,raw=null,state=null,prior=0,bank=0,carry=0,shards=0,used=0,valid=true,last=null,anchor=null;
      let bankGain=0,napGain=0,candyGain=0;
      const stock=readBalance('stock'), wallet=readBalance('wallet');
      let limited=null;
      try {anchor=time($('anchor').value);}catch{}
      $('start').classList.remove('xp-error');
      $('remaining-hint').textContent='刚升级可留空'; $('remaining').placeholder='';
      try {
        const level=whole($('level').value,'当前等级',1), group=$('group').value;
        const full=X.need(group,level);
        $('remaining').max=full;
        $('remaining').placeholder=String(full);
        $('remaining-hint').textContent=level===X.cap?'已满级，填 0 或留空':'刚升级填 0 或留空';
        const rem=optionalAmount('remaining','剩余经验');
        raw=X.create(group,level,rem || undefined);
        bank=optionalAmount('banked','已获得经验');
        let credited=bank;
        if(cont){
          prior=N.minutesFromDays($('prior-days').value);
          if(prior<1)throw Error('继续当前寄放时，请填写已经过的寄放天数（可填小数）。');
          if ($('prior-ticket').validity.badInput) throw Error('请填写有效的午睡券剩余小时数。');
          const hours=$('prior-ticket').value||'0';
          carry=N.minutesFromHours(hours);
          const r=N.calculate({minutes:0,priorMinutes:prior,priorXp:bank,carryMinutes:carry,nature});
          credited=r.xp;
        }
        initState=X.applyExp(raw,credited);
        $('start').textContent=(cont?'现在取回可领取 '+fmt(credited)+' EXP，':'培养起点'+(bank?'计入 '+fmt(bank)+' EXP 后':'')+'为 ')+stateText(initState)+(cont?'。首步继续寄放时，会按整段时长重新结算。':bank?'。后续步骤只填新增时长。':'。');
        state=initState;bankGain=initState.total-raw.total;
      }catch(e){valid=false;$('start').classList.add('xp-error');$('start').textContent=e.message;}
      calcTimes=[];
      steps.forEach((s,i)=>{
        const el=rows[i];
        if(!valid){resultFor(el,'',i===0?'请先检查培养起点。':'等待前面的步骤填写正确。');return;}
        try {
          let detail;
          if(s.kind==='nap'){
            const t=napTimes(s,last===null?anchor:last);calcTimes[i]=t;
            if(last!==null && t.start!==null && t.start<last)throw Error('本次寄放开始时间早于上一次取回时间。请按寄放时间排序，或调整重叠的日期。');
            const continuing=cont&&i===0;
            const r=N.calculate({minutes:t.mins,nature,tickets:whole(s.tickets,'午睡券张数'),carryMinutes:carry,priorMinutes:continuing?prior:0,priorXp:continuing?bank:0});
            const before=continuing?raw:state;
            state=X.applyExp(before,r.xp);carry=r.ticketMinutesLeft;
            const gain=state.total-before.total;
            if(continuing) {
              bankGain=Math.min(gain,r.early?Math.ceil(bank/2):bank);
              napGain+=gain-bankGain;
            } else napGain+=gain;
            last=t.end;
            detail=(t.start===null?'':nice(t.start)+' → '+nice(t.end)+'。')+(continuing?'本次连续寄放（含已过时长）':'连续寄放')+duration(r.totalMinutes)+(r.early?'，未满 7 天，取回经验减半':'')+'，共领取 '+fmt(r.xp)+' EXP。';
            if(r.boostedMinutes)detail+=' 新增时长中有 '+duration(r.boostedMinutes)+' 得到午睡券强化。';
            if(carry)detail+=' 券剩余 '+duration(carry)+'。';
            if(r.capped)detail+=' 超过一年的时长不再产生经验。';
            if(r.xpUpper>r.xp)detail+=' 面板省略小数，实际可能多 1 EXP。';
            if(state.total-before.total<r.xp)detail+=' 已到等级上限，实际计入 '+fmt(state.total-before.total)+' EXP。';
          } else {
            const mode=s.mode==='custom'?{xp:Number(s.xp),shards:Number(s.shards)}:s.mode;
            const r=X.candy(state,whole(s.qty,'糖果数量'),nature,mode);
            if (!limited && stock!==null && wallet!==null &&
                (used+r.used>stock || shards+r.shards>wallet)) {
              const balance={stock:stock===undefined?undefined:stock-used,wallet:wallet===undefined?undefined:wallet-shards};
              const stopped=X.affordable(state,r.used,balance,nature,mode);
              limited={step:i+1, count:stopped.used, state:stopped.state};
            }
            used+=r.used;shards+=r.shards;candyGain+=r.exp;state=r.state;
            detail=labels[s.mode]+' '+fmt(r.used)+' 颗，获得 '+fmt(r.exp)+' EXP，消耗 '+fmt(r.shards)+' 梦之碎片。';
            if(r.unused)detail+=' 已满级，剩余 '+fmt(r.unused)+' 颗未使用。';
          }
          resultFor(el,stateText(state),detail);
        } catch(e){valid=false;resultFor(el,'',e.message,true);}
      });
      $('recap-count').textContent=steps.length+' 个步骤';
      const hasStart=Boolean(raw);
      $('base-level').textContent=hasStart?'Lv. '+raw.level:'—';
      $('base-remaining').textContent=hasStart?nextText(raw):'—';
      $('base-total').textContent=hasStart?'累计 '+fmt(raw.total)+' EXP':'—';
      $('end-level').textContent=valid?'Lv. '+state.level:'—';
      $('end-remaining').textContent=valid?nextText(state):'—';
      $('end-total').textContent=valid?'累计 '+fmt(state.total)+' EXP':'—';
      for(const [id,value] of [['gain',valid?state.total-raw.total:0],['bank-gain',bankGain],['nap-gain',napGain],['candy-gain',candyGain]])$(id).textContent=valid?fmt(value)+' EXP':'—';
      $('used').textContent=valid?fmt(used)+' 颗':'—';$('shards').textContent=valid?fmt(shards):'—';
      $('recap-note').classList.toggle('xp-error',!valid);
      $('recap-note').textContent=!valid?'请检查上方标出的输入。修正后会重新汇总。':state.level===X.cap?'已达等级上限。汇总只计入实际获得的经验和用掉的糖果。':'';
      $('order-note').textContent=orderMsg;
      stockNote('stock',stock,valid?used:null,' 颗');
      stockNote('wallet',wallet,valid?shards:null,'');
      $('limit').hidden=!valid || !limited;
      $('limit').textContent=valid && limited ?
        '按现有库存，第 '+limited.step+' 步'+(limited.count?'只能喂 '+fmt(limited.count)+' 颗':'无法继续喂糖')+'，停在 '+stateText(limited.state)+'。' : '';
      planEnd=valid?state:null;
      $('follow').disabled=!planEnd || planEnd.level===X.cap;
      const goal=$('goal').valueAsNumber;
      const ok=Number.isInteger(goal) && goal>0 && goal<=X.cap;
      $('goal').setAttribute('aria-invalid',String(!ok));
      if (!ok && valid) $('recap-note').textContent='计划目标等级须为 1 至 '+X.cap+' 的整数。';
      updateProgress(ok?planEnd:null,goal);
      if (ok && valid && limited) $('progress-title').textContent='完整计划目标 Lv. '+goal;
      renderQuick(false);
      if (store) save();
      showStorageStatus();
    }
    function rerender() { renderSteps();calculate(); }
    function reposition(index,newIndex) {const [s]=steps.splice(index,1);steps.splice(newIndex,0,s);}
    function sortSteps(){
      let prev=null;
      try {prev=time($('anchor').value);}catch{}
      try {
        const dated=[];
        steps.forEach((s,index)=>{
          if(s.kind!=='nap')return;
          const t=napTimes(s,prev);prev=t.end;
          if(t.start!==null)dated.push({s,index,t});
        });
        const sorted=dated.slice().sort((a,b)=>a.t.start-b.t.start || a.index-b.index);
        const changed=sorted.some((item,i)=>item.index!==dated[i].index);
        if(changed)sorted.forEach((item,i)=>{
          if(!item.s.start)item.s.start=local(item.t.start);
          steps[dated[i].index]=item.s;
        });
        orderMsg=changed?'已按开始时间排列寄放步骤，喂糖位置保持不变。':dated.length<2?'需要至少两段可确定日期的寄放才能按时间排序。':'寄放步骤已按时间排列。';
        rerender();
      }catch(e){orderMsg='暂时无法排序。'+e.message;calculate();}
    }
    function click(ev){
      const btn=ev.target.closest('button');if(!btn || !root.contains(btn))return;
      let focus=null;
      if(btn===$('sort')){sortSteps();return;}
      if (btn===$('add-nap') && !pinnedAnchor && !steps.some(s=>s.kind==='nap')) $('anchor').value=local(Date.now());
      if(btn===$('add-nap') || btn===$('add-candy')){steps.push(makeStep(btn===$('add-nap')?'nap':'candy'));focus=steps.length-1;}
      else if(btn.dataset.action){
        const i=Number(btn.closest('.xp-step').dataset.index);
        if(btn.dataset.action==='remove'){steps.splice(i,1);}
        else {const dest=i+(btn.dataset.action==='up'?-1:1);if(dest<0||dest>=steps.length)return;reposition(i,dest);focus=dest;}
      }else return;
      orderMsg='';rerender();
      if(focus!==null)$('steps').children[focus]?.querySelector('[data-field]')?.focus({preventScroll:true});
    }
    function input(ev){
      const el=ev.target;
      if(!el.matches('input,select'))return;
      if (el===$('anchor')) pinnedAnchor=true;
      const isStep=el.hasAttribute('data-field');
      if(isStep) {
        const index=Number(el.closest('.xp-step').dataset.index),s=steps[index],field=el.dataset.field;
        if (!s || s[field]===el.value) return;
        s[field]=el.value;
        if(field==='mode' && (s.mode==='custom' || el.closest('li').querySelector('[data-field=xp]'))) {
          renderSteps();$('steps').children[index]?.querySelector('[data-field=mode]')?.focus({preventScroll:true});
        }
        if(field==='timing'){
          // Convert the active inputs, never resurrect values from an older edit.
          if(s.timing==='dates'){
            const t=calcTimes[index];
            if(!s.start)s.start=local(t?.start??anchorTime());
            try {s.end=local(time(s.start)+N.minutesFromDays(s.days)*60000);}
            catch {s.end='';}
          }else{
            try {s.days=String(N.minutesBetween(s.start,s.end)/N.DAY_MINUTES);}
            catch {s.days='';}
          }
          renderSteps();$('steps').children[index]?.querySelector('[data-field=timing]')?.focus({preventScroll:true});
        }
      }else if(!fields.includes(el.id.replace(/^xp-/,'')))return;
      orderMsg='';calculate();
    }
    root.addEventListener('click',click);root.addEventListener('input',input);root.addEventListener('change',input);
    $('rules-copy').innerHTML='<p>当前上限为 Lv. '+X.cap+'。普通、大器晚成、传说和幻兽的累计经验倍率依次为 1、1.5、1.8、2.2。简易计算和培养计划中，剩余 EXP 填 0 或留空时，从刚升到当前等级算起。已获得部分经验时，填游戏显示的升级剩余 EXP。所需经验按目标门槛计算，含最后一整颗糖的实际经验可能略高。<a href="https://wiki.pokesleep.com/en/level" target="_blank" rel="noopener">查看等级与碎片表</a></p>'
    +'<p>每颗糖果按喂食当时的等级结算经验和碎片。正常性格在 Lv. 1–24、25–29、30 以上分别获得 40、35、25 EXP。糖果增强为 2 倍经验、5 倍碎片，迷你增强为 2 倍经验、4 倍碎片。自定义倍率为 1 至 10 倍，按每颗糖的经验和消耗分别四舍五入。计划按输入数量和步骤顺序估算总花费，两种增强均不设每日喂糖上限。游戏内当期活动规则见公告。<a href="https://www.pokemonsleep.net/en/news/343734363633303739343036323036393830/" target="_blank" rel="noopener">糖果增强公告</a> · <a href="https://www.pokemonsleep.net/en/news/343537393639393336313131373633343537/" target="_blank" rel="noopener">迷你增强公告</a> · <a href="https://wiki.pokesleep.com/en/candy" target="_blank" rel="noopener">性格与糖果经验对照</a></p>'
    +'<p>简易计算按完整日速率折算天数与用券量，保留两位小数并向下截取，备券数向上取整。实际领取请用培养计划核算。午睡岛每 24 小时提供 150 EXP，午睡券生效时共 600 EXP。每张券生效 168 小时，取回后暂停剩余时间。加经验性格增加 18%，减经验性格不扣减岛上经验。每次寄放未满 7 天取回，整段经验减半。累计满 7 天可领全额，单次最多累计 365 天。<a href="https://www.pokemonsleep.net/zh/news/343231333934393334303030353137313236/" target="_blank" rel="noopener">午睡岛官方说明</a></p>'
    +'<p>如果已领取的经验已经反映在当前等级与经验条中，请将「午睡岛已获得经验」留空。仍在岛上时可勾选「继续当前寄放」，输入面板累计值和已经过的天数，再用首段午睡模拟延后取回。<a href="https://skypenguin.net/2026/07/20/post-159252/" target="_blank" rel="noopener">查看岛上累计值示例</a></p>';
    $('rules-copy').insertAdjacentHTML('beforeend','<p>库存为选填项，留空表示不限。汇总仍显示完整计划的花费。若库存不够，另按步骤顺序计算首次无法继续喂糖时的等级，不会跳过这一步或自动调整计划。</p>');
    renderSteps();calculate(false);
  }
  if(document.readyState==='loading') document.addEventListener('DOMContentLoaded',init,{once:true});else init();
})();
