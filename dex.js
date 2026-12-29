(() => {
  'use strict';

  const slotLevels=[1,30,60];
  const slotAmounts=(p,id)=>slotLevels.map(lv=>p.ingredients[lv]?.find(row=>row[0]===id)?.[1]||0);
  function matchesSlot(p,id,slot) {
    const amounts=slotAmounts(p,id);
    if (!slot) return amounts.some(Boolean);
    if (slot==='all') return amounts.every(Boolean);
    return !!amounts[slotLevels.indexOf(Number(slot))];
  }
  if (typeof document==='undefined' && typeof module==='object' && module.exports) {
    module.exports={slotAmounts,matchesSlot};
    return;
  }

  const root = document.getElementById('dex');
  if (!root) return;
  const get = key => document.getElementById('dex-' + key);
  const catalog = window.AtlasDex;
  const art = window.AtlasArt;
  const foods = window.KitchenData?.foods;
  if (!catalog || !foods || !art) {
    get('filters').hidden = get('sort').hidden = get('pages').hidden = true;
    get('count').textContent = '图鉴数据尚未加载，请刷新页面。';
    return;
  }
  const encounters = new Map((window.ENCOUNTER_CATALOG || []).map(p => [String(p.id),p.series.filter(s=>(s.rowCount??s.rows?.length))]));
  const encounterId = p => p.id.replace(/^(71[01])-[234]$/, '$1');
  const grouped = p => /^(710|711)$/.test(encounterId(p));
  const carry = p => window.AtlasEval?.baseCarry?.(p) ?? p.carry;
  const byId = new Map(catalog.map(p => [p.id, p]));
  const islands = {
    1:'萌绿之岛', 2:'天青沙滩', 3:'灰褐洞窟', 4:'白花雪原', 5:'宝蓝湖畔',
    6:'黄金旧发电厂', 7:'琥褐溪谷', 10001:'萌绿之岛 EX', 10002:'天青沙滩 EX'
  };
  const growth = ['', '普通', '大器晚成', '传说', '幻兽'];
  const palettes = {
    '草':'#dcf6e5', '虫':'#e9f4ce', '火':'#ffe5d7', '水':'#daf1ff', '电':'#fff1c0',
    '毒':'#f0e2fb', '冰':'#d6f6f9', '幽灵':'#e8e1fe', '岩石':'#f4eadb', '地面':'#f7e6d6',
    '超能力':'#fbe4f2', '妖精':'#ffe2ee', '恶':'#e5e8f5', '龙':'#dce5ff',
    '飞行':'#e3edff', '钢':'#e5eff6', '格斗':'#ffdfde', '一般':'#f5eddf'
  };
  const sheet = get('sheet');
  const home = sheet.parentElement;
  const pageSize = 24;
  let specialty = '', page = 1, matches = catalog;
  const picks = new Set();

  const code = p => '#' + String(p.number).padStart(3, '0');
  const label = p => p.name.replace(/（(.+)）$/, '<small>$1</small>');
  const norm = str => str.normalize('NFKC').toLowerCase().replace(/[\s·・()'’]/g,'');
  // Retain the labels already searched, so switching languages never loses
  // a Japanese or Korean query. Index only languages and entries actually used.
  const searchIndex=new Map();
  function searchTerms(p){
    let row=searchIndex.get(p.id);
    if (!row) {
      const labels=[p.name,p.skill,p.fruit,...new Set(Object.values(p.ingredients).flat().map(([id])=>foods[id]))];
      const terms=[p.traditional,p.english,...labels,...(p.aliases||[])].filter(Boolean).map(norm);
      row={labels,terms,languages:new Set(['zh-Hans'])};
      searchIndex.set(p.id,row);
    }
    const locale=window.AtlasLocale;
    if(locale&&!row.languages.has(locale.lang)){
      for(const label of row.labels){
        const term=norm(locale.t(label,'dex'));
        if(!row.terms.includes(term))row.terms.push(term);
      }
      row.languages.add(locale.lang);
    }
    return row.terms;
  }
  document.addEventListener('atlas:translated',()=>{
    if (get('query').value) filter(page);
  });
  const rate = n => n === null ? '暂无数据' : n + '%';
  const interval = sec => Math.floor(sec/60) + '分' + (sec%60 ? sec%60 + '秒' : '');
  const metric = p => {
    switch (get('sort').value) {
      case 'carry': return '携带 ' + carry(p);
      case 'foodRate': return '食材 ' + rate(p.foodRate);
      case 'skillRate': return '技能 ' + rate(p.skillRate);
      default: return '<span class="dex-duration" aria-label="基础帮忙间隔 ' + interval(p.seconds) +
        '" title="基础帮忙间隔"><svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="9"/><path d="M12 7v5l4 2"/></svg>' + interval(p.seconds) + '</span>';
    }
  };
  const observeGrid=AtlasBoot.listPhotos();
  const image = (p, size = 88, lazy=false) => '<img loading="lazy" decoding="async" '+(lazy?'data-photo':'src')+'="' + art.pokemon[p.id] + '" alt="" width="' + size + '" height="' + size + '">';
  const compareIcon = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 7h15l-4-4m5 14H5l4 4"/></svg>';
  const tick = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="m5 12 5 5L20 7"/></svg>';

  for (const [id, name] of Object.entries(islands)) get('island').add(new Option(name, id));
  for (const [id, name] of Object.entries(foods)) get('food').add(new Option(name, id));
  for (const type of Object.keys(palettes)) get('type').add(new Option(type, type));
  root.querySelector('[data-spec=""]').textContent='全部专长';
  get('query').placeholder='名称、编号、主技能或食材';
  get('query').setAttribute('aria-label','搜索宝可梦、编号、主技能或食材');
  const slotBar=document.createElement('div');
  slotBar.className='dex-slot-bar';
  slotBar.innerHTML='<div role="group" aria-label="按食材槽筛选"><strong>食材槽</strong>'+
    [['','不限槽位'], ...slotLevels.map(l=>[String(l),'Lv.'+l]), ['all','三槽都有']].map(([value,text])=>
      '<button type="button" data-food-slot="'+value+'" aria-pressed="false">'+text+'</button>'
    ).join('')+'</div><p>下方按 Lv.1、30、60 显示每个槽位可选的数量。实际食材以个体为准。</p>';
  get('filters').append(slotBar);
  const season = window.AtlasSeasonEncounter?.mount('dex-season',root.querySelector('.dex-fields'),'dex-grid',filter);
  let foodSlot='';
  function slotPreview(p,food) {
    if (!food) return '';
    return '<span class="dex-slot-preview">'+slotAmounts(p,food).map((n,i)=>
      '<span class="'+(n?'has-food':'')+'"><small>Lv.'+slotLevels[i]+'</small>'+(n?'×'+n:'–')+'</span>'
    ).join('')+'</span>';
  }

  function updateSelection() {
    for (const btn of document.querySelectorAll('#dex [data-pick], #dex-sheet [data-pick]')) {
      const id = btn.dataset.pick, active = picks.has(id);
      const action = active ? '移出对比' : '加入对比';
      btn.disabled = picks.size === 2 && !active;
      btn.setAttribute('aria-pressed', String(active));
      btn.setAttribute('aria-label', action + ' · ' + byId.get(id).name);
      btn.title = btn.disabled ? '请先移除一个对比对象' : action;
      btn.innerHTML = (active ? tick : compareIcon) + (btn.closest('dialog') ? action : active ? '已选' : '对比');
    }
    get('tray').hidden = !picks.size;
    get('compare').disabled = picks.size !== 2;
    get('compare').textContent = picks.size === 2 ? '查看对比' : '再选一只';
    get('picks').innerHTML = Array.from(picks, id => {
      const p = byId.get(id);
      return '<button type="button" data-drop="' + id + '" aria-label="移除' + p.name + '" title="移除' + p.name + '">' +
        image(p,36) + '<span>' + p.name + '</span><b>×</b></button>';
    }).join('');
  }

  function drawPage() {
    const food=Number(get('food').value);
    const max = Math.max(1, Math.ceil(matches.length / pageSize));
    get('count').textContent = matches.length + ' 个图鉴条目';
    get('pages').hidden = max === 1;
    get('page').replaceChildren();
    for (let i = 1; i <= max; i++) get('page').add(new Option(i + ' / ' + max + ' 页', i));
    get('page').value = page;
    get('prev').disabled = page === 1;
    get('next').disabled = page === max;
    get('empty').hidden = matches.length > 0;
    get('grid').innerHTML = matches.slice((page-1)*pageSize, page*pageSize).map(p =>
      '<article class="dex-card" style="--dex-tint:' + palettes[p.type] + '">' +
      '<button type="button" data-entry="' + p.id + '" aria-haspopup="dialog">' +
        '<span class="dex-code">' + code(p) + '</span><span class="dex-orbit">' + image(p,88,true) + '</span>' +
        '<strong>' + label(p) + '</strong><span class="dex-card-info"><span>' + p.specialty + '</span>' + metric(p) + '</span>' +
        slotPreview(p,food) +
      '</button><button type="button" data-pick="' + p.id + '"></button></article>'
    ).join('');
    observeGrid(get('grid'));
    updateSelection();
  }

  function filter(retainPage) {
    const q = norm(get('query').value);
    const dexNumber = q.match(/^(?:#|no\.?|编号|图鉴|全国图鉴)?(\d+)(-\d+)?$/);
    const map = Number(get('island').value), food = Number(get('food').value);
    const sleep = get('sleep').value, type = get('type').value;
    slotBar.hidden=!food;
    if (!food) foodSlot='';
    for (const btn of slotBar.querySelectorAll('[data-food-slot]')) btn.setAttribute('aria-pressed',String(btn.dataset.foodSlot===foodSlot));
    matches = catalog.filter(p => {
      if (season?.week && !season.matches(p.id,map || undefined)) return false;
      if (map && !p.maps.includes(map)) return false;
      if (sleep && p.sleep !== sleep || type && p.type !== type || specialty && p.specialty !== specialty) return false;
      if (food && !matchesSlot(p,food,foodSlot)) return false;
      if (!q) return true;
      if (dexNumber) {
        const number = Number(dexNumber[1]);
        return (!dexNumber[2] && p.number === number) || p.id === String(number) + (dexNumber[2] || '');
      }
      return searchTerms(p).some(text => text.includes(q));
    });
    const sort = get('sort').value;
    if (sort === 'speed') matches.sort((a,b) => a.seconds - b.seconds);
    else if (sort === 'carry') matches.sort((a,b) => carry(b)-carry(a));
    else if (sort !== 'number') matches.sort((a,b) => (b[sort] ?? -1) - (a[sort] ?? -1));
    for (const item of root.querySelectorAll('[data-spec]')) item.setAttribute('aria-pressed', String(item.dataset.spec === specialty));
    page = Number.isInteger(retainPage) ? Math.max(1,Math.min(retainPage,Math.ceil(matches.length/pageSize))) : 1;
    drawPage();
  }

  function reset() {
    season?.set(0);
    for (const el of get('filters').querySelectorAll('input, select')) el.value = '';
    specialty = '';
    get('sort').value = 'number';
    filter();
    get('query').focus({preventScroll:true});
  }
  function movePage(next) {
    page = next;
    drawPage();
    get('results').scrollIntoView({block:'start', behavior:'instant'});
    get('grid').querySelector('[data-entry]')?.focus({preventScroll:true});
  }
  function ingredients(p, lv) {
    return '<span class="dex-foods">' + p.ingredients[lv].map(([id, qty]) =>
      '<button type="button" data-dex-food="' + id + '" class="dex-food" title="查看食材图鉴"><img loading="lazy" decoding="async" alt="" src="' + art.food[id] + '" width="23" height="23">' + foods[id] +
      ' <b>×' + qty + '</b></button>'
    ).join('') + '</span>';
  }
  function mapNames(p) {
    return p.maps.map(id => islands[id]).join('、') || '未收录常驻岛屿';
  }
  // Index the first rank for each island and star count, independent of probability coverage.
  const thresholds = new Map();
  for (const [map, area] of Object.entries(window.AtlasStyles.islands)) {
    for (const [rank, energy, indexes] of area.levels) {
      for (const index of indexes) {
        const [id, , stars] = window.AtlasStyles.styles[index];
        const key = String(id);
        if (!thresholds.has(key)) thresholds.set(key,new Map());
        const row = thresholds.get(key);
        if (!row.has(map)) row.set(map,{});
        row.get(map)[stars] ??= {rank,energy};
      }
    }
  }
  function styleMatrix(p) {
    const entries = thresholds.get(encounterId(p));
    if (!entries) return '<h3>出现岛屿</h3><p>'+mapNames(p)+'</p>';
    const rows = [...entries].sort((a,b)=>Math.min(...Object.values(a[1]).map(v=>v.energy))-Math.min(...Object.values(b[1]).map(v=>v.energy)));
    return '<h3>各岛睡姿门槛</h3><p class="dex-sub">点选段位查看解锁能量与睡姿。横线表示常规表中未收录。</p>' +
      '<table class="dex-ranks"><thead><tr><th scope="col">研究岛屿</th>'+[1,2,3,4].map(n=>'<th scope="col">'+n+' 星</th>').join('')+
      '</tr></thead><tbody>'+rows.map(([map,levels])=>'<tr><th scope="row">'+islands[map]+'</th>'+
      [1,2,3,4].map(n=> {
        if (!levels[n]) return '<td>—</td>';
        const {rank,energy}=levels[n];
        return '<td><button type="button" data-map="'+map+'" data-energy="'+energy+'" data-mon="'+encounterId(p)+'" data-star="'+n+'" title="'+energy.toLocaleString('zh-CN')+' 能量">'+rank+'</button></td>';
      }).join('')+'</tr>').join('')+'</tbody></table>';
  }
  const stats = [
    ['基础帮忙间隔', p => interval(p.seconds)], ['基础携带量', carry],
    ['食材率', p => rate(p.foodRate)], ['技能率', p => rate(p.skillRate)],
    ['树果', p => '<button type="button" data-dex-berry="'+p.type+'" title="查询各级树果能量">'+
      '<img alt="" decoding="async" width="25" height="25" src="'+art.berryByType[p.type]+'"><span>'+p.fruit + ' ×' + p.berryQty+'</span></button>'], ['主技能', p => p.skill.replace('(X)','（固定值）').replace('(X~Y)','（范围值）')],
    ['友好点数', p => p.friendship], ['经验类型', p => growth[p.expType]]
  ];
  function showSheet(title, content) {
    get('sheet-title').textContent = title;
    get('content').innerHTML = content;
    if (!sheet.open) sheet.showModal();
    get('close').focus({preventScroll:true});
    sheet.scrollTop = 0;
    get('content').scrollTop = 0;
  }
  function related(p) {
    const ids = [p.previous, ...p.next].filter(id => byId.has(id));
    if (!ids.length) return '';
    return '<h3>进化关系</h3><div class="dex-related">' + ids.map(id => {
      const other = byId.get(id),prior=p.previous===id;
      const from=prior?id:p.id,to=prior?p.id:id;
      const rule=window.AtlasEvolution?.path(from,to,byId)?.steps[0];
      const entry='<button type="button" data-entry="' + id + '">' + image(other,32) + '<span><small>' +
        (prior ? '进化前' : '可进化为') + '</small>' + label(other) + '</span></button>';
      if(!rule)return entry;
      const facts=AtlasEvolution.requirements(rule).map(item=>'<span>'+item+'</span>').join('');
      return '<div class="dex-path"><div>'+entry+'<button type="button" class="dex-cost" data-evo-from="'+from+
        '" data-evo-to="'+to+'">试算进化预算</button></div><div class="dex-conditions">'+facts+'</div>'+
        '<a target="_blank" rel="noopener noreferrer" href="'+AtlasEvolution.reference(rule)+'">进化条件来源 ↗</a></div>';
    }).join('') + '</div>';
  }
  function eventAreas(p) {
    const event = window.AtlasSeasonEncounter;
    if (!event?.available(window.AtlasSeason?.at().day)) return '';
    if (p.id==='491') return '<p class="enc-season-moon">'+event.moonText+'</p>';
    return event.notice(p.id,1)+event.notice(p.id,2);
  }
  function details(p) {
    sheet.classList.remove('dex-compare-open');
    const id=encounterId(p), series=encounters.get(id)||[];
    const source = series.every(s=>s.simulated) ? '模拟估算' : series.some(s=>s.simulated) ? '含模拟估算' : '';
    const detail = [grouped(p)?'合并尺寸':'',source].filter(Boolean).join(' · ');
    const button = series.length ? '<button type="button" data-encounter="' + id + '">查看出现概率' + (detail?'（'+detail+'）':'') + '</button>' : '';
    const rating = typeof window.visitRating==='function' ? '<button type="button" data-rate="'+p.id+'">评级此宝可梦</button>' : '';
    showSheet(code(p) + ' · ' + p.name,
      '<div class="dex-profile" style="--dex-tint:' + palettes[p.type] + '">' + image(p,112) +
        '<div><h3>' + p.name + '</h3><p lang="en">' + p.english + '</p>' +
        '<div class="dex-tags"><span>' + p.type + '</span><span>' + p.specialty + '专长</span><span>' + p.sleep + '</span></div></div></div>' +
      (series.length?'':'<p class="dex-sub">'+(p.name.includes('万圣节')||p.name.includes('佳节')?'节日限定造型':'特殊获取的宝可梦')+'暂缺常规岛屿的相遇数据。</p>')+
      eventAreas(p)+'<div class="dex-sheet-actions">'+rating+button+'<button type="button" data-pick="' + p.id + '"></button>' +
        '<button type="button" data-train="'+p.expType+'" title="在简易计算中使用该宝可梦的经验类型，保留已有培养计划">计算培养成本</button>'+
        '<a target="_blank" rel="noopener noreferrer" href="https://pks.raenonx.cc/zh/pokedex/' + p.id + '">查看原图鉴</a></div>' +
      '<dl class="dex-stats">' + stats.map(([label, value]) => '<div><dt>' + label + '</dt><dd>' + (label==='主技能'?'<button type="button" data-skill-jump title="查看逐级效果">'+value(p)+'</button>':value(p)) + '</dd></div>').join('') + '</dl>' +
      window.AtlasSkillPanel(p) +
      '<h3>食材解锁</h3><p class="dex-sub">每个等级列出可解锁的食材及单次收集数量。</p>' +
      [1,30,60].map(lv => '<div class="dex-level"><strong>Lv. ' + lv + '</strong>' + ingredients(p,lv) + '</div>').join('') +
      styleMatrix(p) + related(p));
    updateSelection();
  }

  function compare() {
    const pair = Array.from(picks, id => byId.get(id));
    if (pair.length !== 2) return;
    sheet.classList.add('dex-compare-open');
    const rows = [
      ['属性', p => p.type], ['专长', p => p.specialty], ['睡眠类型', p => p.sleep], ...stats,
      ...[1,30,60].map(lv => ['Lv. ' + lv + ' 食材', p => ingredients(p,lv)]),
      ['出现岛屿',mapNames]
    ];
    showSheet('宝可梦对比',
      '<table class="dex-side"><thead><tr><th scope="col">基础信息</th>' +
      pair.map(p => '<th scope="col"><button type="button" data-entry="' + p.id + '">' + image(p,80) + label(p) + '</button></th>').join('') +
      '</tr></thead><tbody>' + rows.map(([label, value]) =>
        '<tr><th scope="row">' + label + '</th>' + pair.map(p => '<td>' + value(p) + '</td>').join('') + '</tr>'
      ).join('') + '</tbody></table>');
  }

  function navigate(view) {
    const link = document.querySelector(':is(#atlas-navigation,.night-tabs) a[href="#' + view + '"]');
    if (link) link.click();
    else location.hash = view;
  }
  window.findIngredientHelpers = id => {
    if (!foods[id]) return;
    window.openDexResource?.('pokemon');
    navigate('dex');
    reset();
    get('food').value = id;
    filter();
    requestAnimationFrame(() => get('filters').scrollIntoView({block:'start',behavior:'instant'}));
  };
  // A global search result opens the main catalogue, even when invoked from the lab.
  let globalSearch=false;
  document.getElementById('search-results')?.addEventListener('click',()=>{
    globalSearch=true;
    setTimeout(()=>{globalSearch=false;},0);
  },true);
  function mountSheet(inLab) {
    sheet.classList.toggle('dex-portal',inLab);
    const target=inLab?document.body:home;
    if(sheet.parentElement!==target) target.append(sheet);
  }
  sheet.addEventListener('close',()=>{if(!sheet.open)mountSheet(false);});
  const lab=document.getElementById('lab');
  if(lab) new MutationObserver(()=>{
    if(lab.hidden && sheet.open && sheet.classList.contains('dex-portal'))sheet.close();
  }).observe(lab,{attributes:true,attributeFilter:['hidden']});
  window.openAtlasDex = id => {
    const entry = byId.get(String(id));
    if (!entry) return false;
    if (lab&&!lab.hidden&&!globalSearch) {
      mountSheet(true);
      details(entry);
      return true;
    }
    mountSheet(false);
    if (root.hidden) navigate('dex');
    requestAnimationFrame(() => { if (!root.hidden) details(entry); });
    return true;
  };
  function togglePick(id) {
    if (picks.has(id)) picks.delete(id);
    else if (picks.size < 2) picks.add(id);
    updateSelection();
    if (picks.size === 2) compare();
    else if (sheet.open) sheet.close();
  }
  get('query').addEventListener('input', filter);
  get('query').addEventListener('keydown', e => {
    if (e.isComposing) return;
    if (e.key === 'Enter' && matches.length === 1) {
      e.preventDefault();
      details(matches[0]);
    }
    if (e.key === 'ArrowDown' && matches.length) {
      e.preventDefault();
      get('grid').querySelector('[data-entry]').focus();
    }
  });
  get('filters').addEventListener('change', e => { if (e.target.tagName === 'SELECT') filter(); });
  get('sort').addEventListener('change',filter);
  get('page').addEventListener('change', () => movePage(Number(get('page').value)));
  get('prev').addEventListener('click', () => movePage(page - 1));
  get('next').addEventListener('click', () => movePage(page + 1));
  get('reset').addEventListener('click',reset);
  get('show-all').addEventListener('click',reset);
  get('clear').addEventListener('click', () => { picks.clear(); updateSelection(); });
  get('compare').addEventListener('click',compare);
  get('close').addEventListener('click', () => sheet.close());
  sheet.addEventListener('click', e => {
    if (e.target !== sheet) return;
    const box = sheet.getBoundingClientRect();
    if (e.clientX < box.left || e.clientX > box.right || e.clientY < box.top || e.clientY > box.bottom) sheet.close();
  });
  function handleAction(e) {
    const button = e.target.closest('button');
    if (!button) return;
    const {spec, entry, pick, drop, encounter} = button.dataset;
    if (button.hasAttribute('data-food-slot')) {
      foodSlot=button.dataset.foodSlot;
      filter();
      return;
    }
    const {dexBerry,dexFood}=button.dataset;
    if (dexBerry || dexFood) {
      sheet.close();
      window.openDexResource?.(dexBerry?'berry':'food',dexBerry||dexFood);
      return;
    }
    const {map,energy,mon,star,train,rate}=button.dataset;
    if(button.dataset.evoFrom){
      const {evoFrom,evoTo}=button.dataset;
      sheet.close();
      navigate('xp-budget');
      AtlasBoot.run('xp',()=>{
        if(location.hash==='#xp-budget')window.AtlasXPBudget.planEvolution(evoFrom,evoTo);
      });
      return;
    }
    if(rate) {
      sheet.close();
      const current=window.getRating?.();
      window.visitRating(rate,current?.id===rate?current.config:undefined);
      return;
    }
    if (train) {
      sheet.close();
      const key=['','normal','slow','legendary','mythical'][train];
      navigate('experience');
      if (key) AtlasBoot.run('xp',()=>document.querySelector('#xp-target-panel [data-xgroup="'+key+'"]')?.click());
    }
    if (map) {
      sheet.close();
      window.setStyleSearch(map, energy, mon, star);
      navigate('styles');
      requestAnimationFrame(() => document.getElementById('styles').scrollIntoView({block:'start',behavior:'instant'}));
    }
    if (spec !== undefined) { specialty = spec; filter(); }
    if (entry) details(byId.get(entry));
    if (pick || drop) togglePick(pick || drop);
    if (encounter) {
      sheet.close();
      navigate('encounter');
      AtlasBoot.run('matches',()=>{
        const select = document.getElementById('enc-species');
        select.value = encounter;
        select.dispatchEvent(new Event('change',{bubbles:true}));
        requestAnimationFrame(() => document.querySelector('#encounter .enc-species')?.scrollIntoView({block:'start',behavior:'instant'}));
      });
    }
  }
  root.addEventListener('click',handleAction);
  sheet.addEventListener('click',e=>{if(!root.contains(sheet))handleAction(e);});
  new MutationObserver(() => {
    if (root.hidden && sheet.open) sheet.close();
  }).observe(root, {attributes:true, attributeFilter:['hidden']});
  filter();
})();
