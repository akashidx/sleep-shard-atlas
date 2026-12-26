(function (w) {
  'use strict';
  const data = w.AtlasLearnData;
  const topics = data.sections.flatMap((group, section) => group.map(([id, tool, refs, exercise], index) =>
    ({ id, tool, refs, exercise, section, index })));
  const byId = new Map(topics.map(item => [item.id, item]));
  const storeKey = 'atlas.learn.read.v1';
  const routineKeys = Object.keys(data.routines);
  const routineKey = period => 'atlas.learn.practice.' + period + '.v1';
  const sessionLists = new Map();
  const locales = { 'zh-Hans': 'zh/', 'zh-Hant': 'zh/', en: 'en/', ja: '', ko: 'ko/' };
  const exercises = {
    power: [[120000, 0, 999999999], [85, 0, 100]],
    pace: [[31492, 0, 999999999], [19492, 0, 999999999], [3, 1, 7]],
    chance: [[20, 0, 100], [3, 1, 7]],
    snack: [[2, 1, 99], [1, 1, 3, 'biscuit'], [3, 1, 3, 'appetite']],
    stamina: [[100, 0, 150], [240, 0, 1440]],
    recipe: [[1080, 1, 999999999], [748, 1, 999999999]],
    stock: [[8, 1, 999], [3, 1, 21], [9, 0, 99999]],
    ranking: [[144, 1, 99999999], [154700, 1, 99999999]]
  };
  // Keep worked examples editable across related questions and language
  // changes without writing research, team, inventory or reading progress.
  const practiceValues = new Map();
  const follow = {
    week: ['styles', 'power'], styles: ['encounters', 'style-plan'], 'style-plan': ['week', 'encounters'],
    encounters: ['biscuits', 'power'], biscuits: ['shiny', 'friendship'],
    energy: ['bag', 'team'], team: ['energy', 'stock'],
    recipes: ['recipe-xp', 'stock'], 'recipe-xp': ['meal-plan', 'preview'], 'meal-plan': ['recipe-xp', 'supplies']
  };

  function sourceURL(key, lang) {
    const source = data.sources[key];
    return source.url.replace('{locale}', locales[lang] ?? 'en/')
      .replace('{article}', source.ids?.[lang] || source.ids?.en || '');
  }
  function topicFromHash(hash) {
    const query = new URLSearchParams(hash.split('?')[1]);
    return byId.get(query.get('topic')) || topics[0];
  }
  const isRate = (key, index) => key === 'chance' && index === 0;
  const validStep = (key, index, value) => isRate(key, index)
    ? Number.isFinite(value) && Math.abs(value * 100 - Math.round(value * 100)) < 1e-8
    : Number.isInteger(value);
  function calculate(key, values, other = 0) {
    const limits = exercises[key];
    if (!Object.hasOwn(exercises, key) || !Array.isArray(values) || limits.length !== values.length ||
        limits.some(([, min, max, choice], i) => !validStep(key, i, values[i]) || values[i] < min || values[i] > max ||
          (choice && values[i] !== min && values[i] !== max))) return null;
    const [a, b, c] = values;
    if (key === 'power') return a * b;
    if (key === 'pace') return Math.max(0, Math.ceil((a - b) / c));
    if (key === 'chance') return b === 1 ? a : 100 * (1 - (1 - a / 100) ** b);
    if (key === 'snack') return Math.max(0, a - b * c);
    if (key === 'stamina') return Math.max(0, a - Math.floor(b / 10));
    if (key === 'recipe') return Math.ceil(a / b);
    if (key === 'stock') return other>=0 && Number.isSafeInteger(other) && Number.isSafeInteger(a*b+other)
      ? Math.max(0, a*b+other-c) : null;
    return a <= b ? a * 100 / b : null;
  }
  const norm = text => text.normalize('NFKC').toLowerCase().replace(/[\s·/.,，。?？!！、-]+/g, '');
  const esc = text => String(text).replace(/[&<>"']/g, x =>
    ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[x]);
  const icon = name => {
    const paths = {
      search: '<circle cx="10" cy="10" r="7"/><path d="m15 15 6 6"/>',
      clear: '<path d="m6 6 12 12M6 18 18 6"/>',
      book: '<path d="M12 6C9 4 5 4 2 5v14c3-1 7-1 10 1 3-2 7-2 10-1V5c-3-1-7-1-10 1v14"/>',
      check: '<path d="m4 12 5 5 11-11"/>',
      dot: '<circle cx="12" cy="12" r="8"/>',
      next: '<path d="M5 12h14m-6-6 6 6-6 6"/>',
      prev: '<path d="M19 12H5m6-6-6 6 6 6"/>',
      out: '<path d="M10 5H4v15h15v-6M10 14 20 4m-7 0h7v7"/>',
      tip: '<path d="M9 18h6M10 21h4M9 15C9 13 6 12 6 8a6 6 0 0 1 12 0c0 4-3 5-3 7"/>',
      list: '<path d="M9 6h12M9 12h12M9 18h12M3 6h1M3 12h1M3 18h1"/>',
      tasks: '<path d="M3 6l2 2 4-5m-6 14 2 2 4-5M13 6h8m-8 11h8"/>',
      expand: '<path d="m6 9 6 6 6-6"/>',
      math: '<rect x="4" y="2" width="16" height="20" rx="3"/><path d="M8 7h8M8 12h1m6 0h1M8 17h1m6 0h1"/>'
    };
    return '<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">' + paths[name] + '</svg>';
  };
  function edition(lang) {
    if (lang !== 'zh-Hant' || !w.AtlasLocale?.t) return data.editions[lang] || data.editions['zh-Hans'];
    // Only translate text values. Routes, IDs and reference URLs remain stable.
    const translate = value => typeof value === 'string' ? w.AtlasLocale.t(value)
      : Array.isArray(value) ? value.map(translate)
      : Object.fromEntries(Object.entries(value).map(([k, v]) => [k, translate(v)]));
    return translate(data.editions['zh-Hans']);
  }
  function parseChecks(period, raw) {
    const allowed = data.routines[period];
    try {
      const ids = JSON.parse(raw);
      if (Array.isArray(ids)) return new Set(ids.filter(id =>
        typeof id === 'string' && Object.hasOwn(allowed, id)));
    } catch {}
    return new Set();
  }
  function readChecks(period) {
    if (w.AtlasCamp) {
      const set = parseChecks(period, w.AtlasCamp.read(period));
      if (w.AtlasCamp.temporary(period)) sessionLists.set(period, set);
      else sessionLists.delete(period);
      return set;
    }
    if (sessionLists.has(period)) return sessionLists.get(period);
    try {
      return parseChecks(period, w.localStorage.getItem(routineKey(period)));
    } catch {
      sessionLists.set(period, new Set());
      return sessionLists.get(period);
    }
  }
  function saveChecks(period, ids) {
    if (w.AtlasCamp) return w.AtlasCamp.save(period, ids);
    try {
      w.localStorage.setItem(routineKey(period), JSON.stringify([...ids]));
      sessionLists.delete(period);
    } catch {
      sessionLists.set(period, ids);
    }
  }
  function loadProgress() {
    try {
      const ids = JSON.parse(w.localStorage.getItem(storeKey));
      if (Array.isArray(ids)) return new Set(ids.filter(id => byId.has(id)));
    } catch {}
    return new Set();
  }
  function indexFor(copy, lang) {
    return topics.map(item => {
      const { id, section, tool } = item;
      const aliases = lang === 'zh-Hant' ? data.editions['zh-Hans'].content[id].join('') : '';
      const [title, ...rest] = copy.content[id];
      const full = [title, ...rest, ...(copy.exercises[item.exercise] || []), copy.categories[section], copy.tools[tool], aliases, id].join(' ');
      return { item, title: norm(title), text: norm(full) };
    });
  }
  function results(index, query) {
    const words = query.trim().split(/\s+/).map(norm).filter(Boolean);
    return index.filter(row => words.every(word => row.text.includes(word)))
      .sort((a, b) => words.reduce((n, word) => n + Number(b.title.includes(word)) - Number(a.title.includes(word)), 0))
      .map(row => row.item);
  }
  const two = n => String(n).padStart(2, '0');
  const href = item => '#learn?topic=' + item.id;
  // Keep searches in this tab only, scoped to their navigation entry.
  const queries=new Map();
  const entry=()=>w.history.state?.sleepAtlasEntry;
  // The guide gets a throwaway copy, never the tool's state. Nothing from
  // the user's plan is encoded into a URL, a storage key or a history entry.
  const visits=new Map(), launches=new WeakMap();
  function followLink(a,from,to){
    const prior=visits.get(from);
    if(prior&&a.hasAttribute('data-resume-tool')&&prior.hash===a.hash)return prior.from;
    if(!to||to===from)return;
    const launch=launches.get(a);
    if(launch)visits.set(to,{...launch,from,values:new Map()});
    else if(prior&&a.hasAttribute('data-topic'))visits.set(to,prior);
    if(visits.size>120)visits.delete(visits.keys().next().value);
  }
  const asTerm=s=>esc(w.AtlasLocale?.t(s)||s);
  function sampleLabel(sample,copy,fmt){
    const s=sample.detail;
    if(!s)return esc(copy.live.source);
    if(sample.key==='chance')return asTerm(s.name)+' · '+asTerm(s.island)+'<br>'+esc(copy.live.sample)+' '+fmt.format(s.power)+' · '+asTerm(s.source);
    if(sample.key==='recipe')return asTerm(s.name)+' · Lv.'+s.level;
    return asTerm(s.food)+' · '+asTerm(s.name)+(s.other?
      '<br>'+esc(copy.live.other)+' '+fmt.format(s.other):'');
  }
  function formula(key,values,value,other,fmt,copy){
    const [a,b,c]=values.map(x=>fmt.format(+x));
    if(key==='stock'){
      const demand=a+' × '+b+(other?' + '+fmt.format(other):'');
      return demand+(value? ' − '+c+' = '+fmt.format(value):' ≤ '+c+' → 0');
    }
    if(key==='recipe'){
      return a+' ÷ '+b+' → '+fmt.format(value)+' · '+copy.exercises.recipe.at(-2)+
        ' · '+copy.live.surplus+' '+fmt.format(value*values[1]-values[0]);
    }
    if(key==='power')return a+' × '+b+' = '+fmt.format(value);
    if(key==='chance'){
      const p=values[0]<100 && value>99.99?'>'+fmt.format(99.99):fmt.format(value);
      const exponent='⁰¹²³⁴⁵⁶⁷'[+values[1]];
      return '1 − (1 − '+a+'%)'+exponent+' ≈ '+p+'%';
    }
    if(key==='ranking'){
      return a+' ÷ '+b+' ≈ '+copy.top.replace('{n}',value<0.01?'<'+fmt.format(.01):fmt.format(value));
    }
    return '';
  }
  let active;
  function mount() {
    const host = w.document?.getElementById('learn');
    if (!host) return;
    const lang = w.AtlasLocale?.lang || 'zh-Hans';
    if (active?.host === host && active.lang === lang && host.querySelector('.lg-header')) {
      active.sync();
      return;
    }
    let period = active?.openPeriod() || '';
    active?.destroy();
    const copy = edition(lang);
    const formatter = new Intl.NumberFormat(lang, { maximumFractionDigits: 2 });
    const index = indexFor(copy, lang);
    const read = loadProgress();
    const checks = Object.fromEntries(routineKeys.map(name => [name, readChecks(name)]));
    const practice = key => esc(copy.practice[key]);
    let selected = topicFromHash(w.location.hash);
    let visit=visits.get(entry());
    const get = selector => host.querySelector(selector);
    const local = key => esc(copy[key]);
    host.setAttribute('translate', 'no');
    host.setAttribute('aria-labelledby', 'lg-title');
    host.innerHTML = '<header class="lg-header"><div class="lg-intro">' +
      '<div class="lg-caption">' + icon('book') + ' Pokémon Sleep</div>' +
      '<h1 id="lg-title">' + local('title') + '</h1><p>' + local('subtitle') + '</p></div>' +
      '<div class="lg-finder"><div class="lg-search" role="search">' + icon('search') +
      '<input type="search" id="lg-query" maxlength="100" placeholder="' + local('search') +
      '" aria-label="' + local('search') + '" aria-controls="lg-results" autocomplete="off">' +
      '<button type="button" data-clear hidden aria-label="' + local('clear') + '">' + icon('clear') + '</button></div>' +
      '<div class="lg-progress"><span>' + local('progress') + '</span><progress max="' + topics.length + '" aria-label="' +
      local('progress') + '"></progress><b></b></div></div></header>' +
      '<div id="lg-results" hidden><h2 aria-live="polite"></h2><div class="lg-matches"></div></div>' +
      '<div class="lg-library"><section class="lg-routines" aria-labelledby="lg-plan-title">' +
      '<div class="lg-routine-head"><h2 id="lg-plan-title">' + icon('tasks') + practice('title') + '</h2>' +
      '<div class="lg-select">' + routineKeys.map(name =>
        '<button type="button" id="lg-' + name + '" data-routine="' + name + '" aria-expanded="false" aria-controls="lg-plan">' +
          practice(name) + ' <span></span>' + icon('expand') + '</button>').join('') + '</div></div>' +
      '<div id="lg-plan" role="group" hidden><ul></ul><div class="lg-routine-foot">' +
      '<p role="status"></p><button type="button" data-reset-list>' + practice('reset') + '</button>' +
      '<div class="lg-confirm" role="group" aria-labelledby="lg-reset-label" hidden>' +
      '<b id="lg-reset-label">' + practice('ask') + '</b>' +
      '<button type="button" data-cancel>' + practice('cancel') + '</button>' +
      '<button type="button" data-confirm>' + practice('confirm') + '</button>' +
      '</div></div></div></section><nav class="lg-chapters" aria-label="' + local('chapters') + '">' +
      data.sections.map((group, i) => '<a href="' + href(byId.get(group[0][0])) +
      '" data-topic><span>' + two(i + 1) + '</span>' + esc(copy.categories[i]) + '</a>').join('') +
      '</nav><div class="lg-reader"><nav class="lg-index" aria-label="' + local('topics') +
      '"><h2>' + icon('list') + local('topics') + '</h2><div></div></nav><article class="lg-article"></article></div></div>';
    const search = get('#lg-query');
    const article = get('.lg-article');
    const library = get('.lg-library');
    const resultBox = get('#lg-results');
    const plan = get('#lg-plan');
    const confirmBox = get('.lg-confirm');
    const clearList = get('[data-reset-list]');
    function cancelReset() {
      confirmBox.hidden = true;
      clearList.hidden = false;
    }
    function syncChecks() {
      for (const name of routineKeys) {
        const button = get('#lg-' + name);
        const total = Object.keys(data.routines[name]).length;
        const count = checks[name].size;
        button.setAttribute('aria-expanded', String(period === name));
        button.querySelector('span').textContent = count + '/' + total;
        button.classList.toggle('lg-complete', count === total);
      }
      if (!period) return;
      plan.querySelectorAll('[data-task]').forEach(el => {
        el.checked = checks[period].has(el.dataset.task);
      });
      clearList.disabled = !checks[period].size;
      get('.lg-routine-foot p').textContent = sessionLists.has(period) ? copy.practice.localOff : copy.practice.note;
    }
    function toggleList(name) {
      period = name;
      cancelReset();
      plan.hidden = !period;
      if (period) {
        plan.setAttribute('aria-labelledby', 'lg-' + period);
        get('#lg-plan ul').innerHTML = Object.entries(data.routines[period]).map(([key, id]) => {
          const { tool } = byId.get(id);
          return '<li><label><input type="checkbox" data-task="' + key + '"><span>' + practice(key) + '</span></label>' +
            '<div><a data-topic href="' + href(byId.get(id)) + '" aria-label="' + practice('guide') + ' · ' +
            esc(copy.content[id][0]) + '">' + practice('guide') + '</a><a href="#' + tool + '">' +
            esc(copy.tools[tool]) + icon('next') + '</a></div></li>';
        }).join('');
      }
      syncChecks();
    }
    function refreshPractice() {
      for (const name of routineKeys) checks[name] = readChecks(name);
      cancelReset();
      syncChecks();
    }
    function storage(event) {
      if (event.key === null || event.key === storeKey) {
        read.clear();
        for (const id of loadProgress()) read.add(id);
        updateProgress();
      }
      for (const name of routineKeys) {
        if (event.key !== null && event.key !== routineKey(name) && event.key !== routineKey(name) + '.start') continue;
        checks[name] = readChecks(name);
        if (period === name) cancelReset();
        syncChecks();
      }
    }
    const markText = () => read.has(selected.id) ? local('unmark') : local('mark');
    function updateProgress() {
      get('.lg-progress progress').value = read.size;
      get('.lg-progress b').textContent = read.size + ' / ' + topics.length;
      get('.lg-mark').setAttribute('aria-pressed', String(read.has(selected.id)));
      get('.lg-mark').innerHTML = icon(read.has(selected.id) ? 'check' : 'dot') + markText();
      host.querySelectorAll('[data-read]').forEach(el => {
        const done = read.has(el.dataset.read);
        el.innerHTML = done ? icon('check') : two(byId.get(el.dataset.read).index + 1);
        el.classList.toggle('lg-done', done);
      });
    }
    function sampleFor(key){
      return key&&visit?.sample?.key===key?visit.sample:null;
    }
    function exerciseHTML(key) {
      if (!key) return '';
      const labels = copy.exercises[key];
      const sample=sampleFor(key);
      const saved=sample?visit.values.get(key)||sample.values:practiceValues.get(key);
      return '<div class="lg-demo"><div class="lg-example-title"><h3>' + icon('math') + local('mini') +
        '</h3><button type="button" data-example-reset>' + local('restoreExample') + '</button></div>' +
        (sample?'<div class="lg-seed"><strong>'+(visit.defaults?esc(copy.live.hint):sampleLabel(sample,copy,formatter))+'</strong>'+
          '<button type="button" data-reapply>'+esc(copy.live.apply)+'</button></div>':'')+'<div class="lg-form">' +
        exercises[key].map(([initial, min, max, choice], i) => {
          const value = saved?.[i] ?? String(initial);
          const control = choice ? '<select data-number>' + [min, max].map(n => '<option value="' + n + '"' +
            (value === String(n) ? ' selected' : '') + '>' + esc(copy.choices[choice][n]) + '</option>').join('') + '</select>'
            : '<input data-number type="number" ' + (isRate(key, i) ? 'inputmode="decimal" step="0.01"' : 'inputmode="numeric" step="1"') +
              ' min="' + min + '" max="' + max + '" value="' + esc(value) + '">';
          return '<label>' + esc(labels[i]) + control + '</label>';
        }).join('') +
        '<div><span>' + esc(labels.at(-2)) + '</span><output aria-live="polite"></output></div></div>' +
        (sample&&!visit.defaults?'<div class="lg-math"></div>':'')+
        '<small>' + esc(sample?.detail?.other&&!visit.defaults?copy.live.shared:labels.at(-1)) + '</small>' +
        (sample&&!visit.defaults?'<small>'+esc(copy.live.hint)+'</small>':'')+'</div>';
    }
    function compute() {
      const key = selected.exercise;
      if (!key) return;
      const controls = [...article.querySelectorAll('[data-number]')];
      const values = controls.map((node, i) => {
        const value = node.tagName === 'SELECT' ? Number(node.value) : node.valueAsNumber;
        node.setAttribute('aria-invalid', String(!validStep(key, i, value) || !node.validity.valid));
        return value;
      });
      const sample=sampleFor(key);
      (sample?visit.values:practiceValues).set(key, controls.map(node => node.value));
      const result = calculate(key, values, sample&&!visit.defaults?sample.detail?.other:0);
      const math=get('.lg-math');
      if(math){
        math.hidden=result==null;
        math.textContent=result==null?'':formula(key,values,result,sample.detail?.other,formatter,copy);
      }
      const out = get('.lg-demo output');
      out.classList.toggle('lg-invalid', result == null);
      const number = formatter.format(result);
      const bad = controls.find(node => node.getAttribute('aria-invalid') === 'true');
      out.textContent = result == null ? isRate(key, controls.indexOf(bad)) ? copy.rateHint : copy.invalid + (bad ? ' · ' + bad.min + '–' + bad.max : '')
        : key === 'snack' && !result ? '0 · ' + copy.enough
        : key === 'chance'
        ? (values[0] < 100 && result > 99.99 ? '>' + formatter.format(99.99) : number) + '%'
        : key === 'ranking'
        ? copy.top.replace('{n}', result < 0.01 ? '<' + formatter.format(0.01) : number)
        : number;
    }
    function render() {
      const { id, section, refs, exercise, tool } = selected;
      const [title, summary, body, tip] = copy.content[id];
      const position = topics.indexOf(selected);
      const prev = topics[position - 1];
      const next = topics[position + 1];
      host.querySelectorAll('.lg-chapters a').forEach((el, i) => {
        if (i === section) el.setAttribute('aria-current', 'true');
        else el.removeAttribute('aria-current');
      });
      get('.lg-index > div').innerHTML = data.sections[section].map(([key]) =>
        '<a data-topic href="' + href(byId.get(key)) + '"' + (key === id ? ' aria-current="page"' : '') +
        '><span data-read="' + key + '"></span>' + esc(copy.content[key][0]) + '</a>').join('');
      const back=style=>visit?'<a class="'+style+'" data-resume-tool href="'+esc(visit.hash)+'">'+icon('prev')+
        esc(copy.live.back)+(copy.tools[visit.tool]?' · '+esc(copy.tools[visit.tool]):'')+'</a>':'';
      const live=sampleFor(exercise),resume=visit&&(live||visit.hash==='#'+tool);
      const hint='<aside><h3>' + icon('tip') + local('tip') + '</h3><p>' + esc(tip) + '</p></aside>';
      article.innerHTML = '<header>'+back('lg-resume')+'<div class="lg-kicker">' + esc(copy.categories[section]) +
        ' <span>·</span> ' + two(position + 1) + ' / ' + topics.length + '</div>' +
        '<h2 tabindex="-1">' + esc(title) + '</h2></header><div class="lg-body">' +
        '<p class="lg-answer">' + esc(summary) + '</p><p>' + esc(body) + '</p>' +
        (live?'':hint) + exerciseHTML(exercise) +
        '<div class="lg-actions">'+(resume?back('lg-return'):
          '<a href="#' + tool + '">' + local('open') + ' ' + esc(copy.tools[tool]) + icon('next') + '</a>') +
        '<button type="button" class="lg-mark"></button></div>' + (live?hint:'') +
        (follow[id] ? '<nav class="lg-follow" aria-label="' + local('follow') + '"><h3>' + local('follow') + '</h3>' +
          follow[id].map(key => '<a data-topic href="' + href(byId.get(key)) + '">' + esc(copy.content[key][0]) +
            icon('next') + '</a>').join('') + '</nav>' : '') +
        '<div class="lg-sources"><span>' + local('sources') + '</span>' +
        refs.map(key => '<a target="_blank" rel="noopener noreferrer" href="' + esc(sourceURL(key, lang)) + '">' +
          esc(copy.refs[data.sources[key].kind]) + icon('out') + '</a>').join('') + '</div></div>' +
        '<footer>' + (prev ? '<a data-topic href="' + href(prev) + '">' + icon('prev') + local('prev') + '</a>' : '') +
        '<a data-topic href="' + href(next || topics[0]) + '">' + local(next ? 'next' : 'first') + icon('next') + '</a></footer>';
      updateProgress();
      compute();
    }
    function find() {
      const query = search.value.trim();
      if(entry()){
        if(query) queries.set(entry(),search.value);
        else queries.delete(entry());
      }
      get('[data-clear]').hidden = !search.value;
      library.hidden = !!query;
      resultBox.hidden = !query;
      if (!query) return;
      const list = results(index, query);
      get('#lg-results h2').textContent = list.length ? copy.matches + ' · ' + list.length : copy.empty;
      get('.lg-matches').innerHTML = list.length ? list.map(item => {
        const [title, summary] = copy.content[item.id];
        return '<a data-topic href="' + href(item) + '"><span>' + esc(copy.categories[item.section]) +
          '</span><strong>' + esc(title) + '</strong><p>' + esc(summary) + '</p></a>';
      }).join('') : '<div><p>' + local('retry') + '</p><button type="button" data-clear>' + local('all') + '</button></div>';
    }
    function reset() {
      search.value = '';
      find();
    }
    function sync() {
      if (!/^#learn(?:\?|$)/.test(w.location.hash)) return;
      const target = topicFromHash(w.location.hash);
      const query=queries.get(entry())||'';
      if(search.value!==query){
        search.value=query;
        find();
      }
      if(target!==selected||visit!==visits.get(entry())){
        visit=visits.get(entry());
        selected=target;
        render();
      }
    }
    function click(event) {
      const toggle = event.target.closest('[data-routine]');
      if (toggle) {
        toggleList(period === toggle.dataset.routine ? '' : toggle.dataset.routine);
        return;
      }
      if (event.target === clearList && period && !clearList.disabled) {
        clearList.hidden = true;
        confirmBox.hidden = false;
        get('[data-cancel]').focus();
        return;
      }
      if (!confirmBox.hidden && period && confirmBox.contains(event.target)) {
        if (event.target.hasAttribute('data-confirm')) {
          checks[period].clear();
          saveChecks(period, checks[period]);
          syncChecks();
          cancelReset();
          get('#lg-' + period).focus();
        } else if (event.target.hasAttribute('data-cancel')) {
          cancelReset();
          clearList.focus();
        }
        return;
      }
      if (event.target.closest('[data-clear]')) { reset(); search.focus(); return; }
      const reload=event.target.closest('[data-reapply]');
      if ((reload || event.target.closest('[data-example-reset]')) && selected.exercise) {
        const key=selected.exercise;
        if(sampleFor(key)){
          visit.defaults=!reload;
          visit.values.set(key,reload?visit.sample.values:exercises[key].map(def=>String(def[0])));
          render();
          get(reload?'[data-reapply]':'[data-example-reset]').focus({preventScroll:true});
          return;
        }
        article.querySelectorAll('[data-number]').forEach((node,i)=>{node.value=exercises[key][i][0];});
        compute();
        return;
      }
      if (event.target.closest('.lg-mark')) {
        const id = selected.id;
        if (!read.delete(id)) read.add(id);
        try { w.localStorage.setItem(storeKey, JSON.stringify([...read])); } catch {}
        updateProgress();
        return;
      }
      const link = event.target.closest('a[data-topic]');
      if (!link || event.defaultPrevented || event.button || event.metaKey || event.altKey || event.shiftKey || event.ctrlKey) return;
      // The site router records the leaving position and owns the fragment.
      cancelReset();
      if (plan.contains(link)) toggleList('');
    }
    function input(event) {
      if (event.target.hasAttribute('data-task') && period) {
        const key = event.target.dataset.task;
        if (!Object.hasOwn(data.routines[period], key)) return;
        cancelReset();
        const ids = checks[period] = readChecks(period);
        if (event.target.checked) ids.add(key);
        else ids.delete(key);
        saveChecks(period, ids);
        syncChecks();
      }
      else if (event.target === search) { cancelReset(); find(); }
      else if (event.target.hasAttribute('data-number')) compute();
    }
    function keys(event) {
      if (event.key === 'Escape' && !confirmBox.hidden) {
        cancelReset();
        clearList.focus();
        return;
      }
      if (event.target !== search || event.isComposing) return;
      if (event.key === 'Escape') reset();
      if (event.key === 'Enter' && !resultBox.hidden) {
        const first = resultBox.querySelector('a[data-topic]');
        if (first) { event.preventDefault(); first.click(); }
      }
    }
    toggleList(period);
    render();
    sync();
    host.addEventListener('click', click);
    host.addEventListener('input', input);
    host.addEventListener('keydown', keys);
    w.addEventListener('hashchange', sync);
    w.addEventListener('storage', storage);
    w.addEventListener('atlas:practice', refreshPractice);
    active = { host, lang, sync, openPeriod: () => period, destroy() {
      host.removeEventListener('click', click);
      host.removeEventListener('input', input);
      host.removeEventListener('keydown', keys);
      w.removeEventListener('hashchange', sync);
      w.removeEventListener('storage', storage);
      w.removeEventListener('atlas:practice', refreshPractice);
    } };
  }
  const related = {
    finder: 'power score types nap sleep', explore: 'islands week power styles',
    weekly: 'week events camp missions sleep', styles: 'styles style-plan power islands encounters',
    'map-rewards': 'shards research-rank power events nap score', draw: 'styles types power camp',
    encounter: 'encounters types styles friendship closeness biscuits', spawn: 'encounters power styles types nap',
    rating: 'ranking nature subskills roles skills energy special', strength: 'ranking roles berries skills ingredients',
    team: 'team build-team energy roles camp stock skills', box: 'site-box transfer build-team invest-plan subskills ranking roles ribbon',
    calendar: 'events missions achievements week friends', shop: 'shop supplies biscuits shards missions',
    dex: 'evolution branch shiny special friendship skills types ingredients', kitchen: 'stock meals meal-plan recipes recipe-xp ingredients pot preview',
    experience: 'experience batch-plan invest-plan ledger-plan boost-plan shards evolution nap', 'xp-plan-panel': 'experience sleep bedtime nap boost-plan shards'
  };
  const focusTopics={
    'recipe-level':'recipe-xp','meal-journal':'meal-plan','meal-stock-trial':'preview',
    'xp-budget':'batch-plan','xi-load':'invest-plan','xp-q-mix':'boost-plan',
    'tm-builder':'build-team','sb-goals':'style-plan','rt-odds':'subskills',
    friendship:'biscuits',ledger:'ledger-plan'
  };
  function examples(tool){
    const samples=new Map();
    function add(topic,values,detail){
      const key=byId.get(topic).exercise;
      const result=calculate(key,values,detail?.other);
      if(result!=null)samples.set(topic,{key,values:values.map(String),detail,result});
    }
    if(tool==='rating'){
      const state=w.AtlasGradeView?.current;
      const row=state?.ranks?.[state.r.metricKey];
      if(row?.rank && row.samples && row.ties!==row.samples && !row.estimated)add('ranking',[row.rank,row.samples]);
    }
    if(tool==='finder'){
      const n=id=>Number(w.document.getElementById('finder-'+id).value.replace(/[,，\s]/g,''));
      const energy=n('strength'),score=n('score');
      if(energy>0&&score>0)add('power',[energy,score]);
    }
    if(tool==='encounter'){
      const sample=w.AtlasEncounterExample?.();
      if(sample)add('encounters',[sample.chance,3],sample);
    }
    if(tool==='kitchen'){
      const {stock,recipe}=w.AtlasKitchenExample?.()||{};
      if(stock)add('stock',[stock.amount,stock.count,stock.stock],stock);
      if(recipe)add('recipe-xp',[recipe.remaining,recipe.strength],recipe);
    }
    return samples;
  }
  // Read the active result without touching the tool's inputs or the read list.
  function help(tool,notes) {
    const ids=(related[tool]||'start').split(' ').filter(id=>byId.has(id));
    const lang=w.AtlasLocale.lang,copy=edition(lang),text=key=>esc(w.AtlasLocale.t(key,'shell'));
    const samples=examples(tool);
    const hash=/^#[\w/-]+$/.test(w.location.hash)?w.location.hash:'#'+tool;
    const visible=Object.keys(focusTopics).find(id=>{
      const panel=w.document.getElementById(id);
      if(!panel?.open)return false;
      const rect=panel.getBoundingClientRect();
      return rect.width>0&&rect.top<w.innerHeight*.5&&rect.bottom>w.innerHeight*.4;
    });
    const panel=visible||hash.slice(1);
    const topic=focusTopics[panel];
    if(topic&&byId.has(topic)&&w.document.getElementById(panel)?.open!==false){
      if(ids.includes(topic))ids.splice(ids.indexOf(topic),1);
      ids.unshift(topic);
    }
    let dialog=w.document.getElementById('lg-help');
    if(!dialog){
      dialog=w.document.createElement('dialog');
      dialog.id='lg-help';
      dialog.dataset.noTranslate='';
      dialog.setAttribute('aria-labelledby','lg-help-heading');
      dialog.addEventListener('click',e=>{
        if(e.target.closest('a,button')||e.target===dialog)dialog.close();
      });
      w.document.body.appendChild(dialog);
    }
    function result(topic){
      const sample=samples.get(topic);
      if(!sample)return '';
      const {key,values,detail,result:value}=sample;
      const fmt=new Intl.NumberFormat(lang,{maximumFractionDigits:2});
      const title=key==='stock'?esc(detail.gap?copy.live.gap:copy.live.ready)+' · '+sampleLabel(sample,copy,fmt)
        : detail?sampleLabel(sample,copy,fmt):text(key==='ranking'?'当前同种组合名次':'当前输入');
      const math=formula(key,values,value,detail?.other,fmt,copy);
      return '<div class="lg-live"><b>'+title+'</b><strong>'+esc(math)+'</strong>'+
        '<small>'+esc(detail?.other?copy.live.shared:copy.exercises[key].at(-1))+'</small>'+
        '<a href="#learn?topic='+topic+'" data-try="'+topic+'">'+icon('math')+esc(copy.live.use)+'</a></div>';
    }
    dialog.innerHTML='<div class="lg-help-wrap"><header><h2 id="lg-help-heading">'+text('看懂这页')+'</h2>'+
      '<button autofocus type="button" aria-label="'+text('返回工具')+'">×</button></header>'+
      '<div class="lg-help-list"><a href="'+esc(notes)+'" class="lg-method">'+text('数据说明与计算规则')+icon('next')+'</a>'+
      ids.map((key,i)=>{
        const [title,summary,body,tip]=copy.content[key];
        return '<details '+(i===0?'open':'')+'><summary>'+esc(title)+'</summary><div><strong>'+esc(summary)+'</strong>'+
          result(key)+'<p>'+esc(body)+'</p><aside>'+esc(tip)+'</aside>'+
          '<a href="#learn?topic='+key+'">'+text('查看完整讲解')+icon('next')+'</a></div></details>';
      }).join('')+'</div><footer><a href="#learn">'+text('全部百科')+'</a><button type="button">'+text('返回工具')+'</button></footer></div>';
    for(const a of dialog.querySelectorAll('a[href^="#learn"]')){
      launches.set(a,{hash,tool,sample:samples.get(a.dataset.try)});
    }
    dialog.showModal();
  }
  w.AtlasLearn = { mount, help, followLink, calculate, sourceURL, topicFromHash, results, indexFor, edition, parseChecks };
  mount();
})(window);
