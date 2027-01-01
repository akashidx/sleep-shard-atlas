(function initKitchen() {
  'use strict';
  if (typeof document==='undefined' && typeof module==='object' && module.exports) {
    module.exports={nextServing,stockExample,potLevels};
    return;
  }
  // Permanent capacity only. Each reported Sleep Style Dex goal unlocks
  // two paid upgrades. The first six capacities changed in v3.6.0.
  // https://www.pokemonsleep.net/en/news/343133383535303430313835333033303436/
  // https://www.serebii.net/pokemonsleep/dishes.shtml
  // https://wiki.pokesleep.com/zhs/pot
  function potLevels() {
    const rows=[{level:1,styles:0,capacity:21,cost:0,total:0}];
    for (const [styles,a,first,b,second] of [
      // Goal, capacity and single-step cost for each of the two levels.
      [35,  23,    1200, 25,    2700],
      [70,  27,    4100, 29,    6600],
      [110, 31,    8600, 33,   13300],
      [150, 36,   15300, 39,   15700],
      [190, 42,   18100, 45,   22000],
      [240, 48,   38000, 51,   59000],
      [290, 54,   89000, 57,  127000],
      [340, 60,  190000, 63,  260000],
      [390, 66,  340000, 69,  440000],
      [450, 72,  560000, 75,  720000],
      [510, 78,  950000, 81, 1200000],
      [570, 84, 1450000, 87, 1750000]
    ]) {
      for (const [capacity,cost] of [[a,first],[b,second]]) {
        rows.push({level:rows.length+1,styles,capacity,cost,total:rows[rows.length-1].total+cost});
      }
    }
    return rows;
  }

  const root = document.getElementById('kitchen');
  if (!root || root.dataset.ready) return;
  const el = id => document.getElementById('meal-' + id);
  if (!window.KitchenData) {
    el('message').textContent = '食谱数据加载失败，请刷新页面。';
    return;
  }
  root.dataset.ready = 'true';
  const season=window.AtlasProductionEvent;
  season?.mount(root.querySelector('.night-banner'));
  const mealEnergy=recipe=>Math.floor(recipe.energy*(season?.dish||1));
  const { foods, recipes } = window.KitchenData;
  const byId = new Map(recipes.map(recipe => [recipe.id, recipe]));
  const categories = ['', '咖喱与浓汤', '沙拉', '点心与饮料'];
  const aliases = {4:'土豆 马铃薯', 7:'豆肉 香肠', 8:'牛奶', 9:'蜂蜜', 12:'西红柿', 19:'牛油果 鳄梨'};
  const shortNames = ['','大葱','蘑菇','特选蛋','洋芋','苹果','香草','豆制肉','鲜奶','甜甜蜜','纯粹油','姜','番茄','可可','尾巴','大豆','玉米','咖啡豆','南瓜','酪梨','坚果'];
  const fmt = n => n.toLocaleString('zh-CN');
  const norm = text => text.normalize('NFKC').toLowerCase().replace(/咖哩/g,'咖喱').replace(/[\s'’・·-]/g,'');
  const terms = new Map();
  function indexMeals(){
    for(const r of recipes){
      const names=[r.name,...r.ingredients.flatMap(([id])=>[foods[id],shortNames[id],aliases[id]||''])];
      terms.set(r.id,norm(names.flatMap(s=>[s,window.AtlasLocale?.t(s)||'']).join(' ')));
    }
  }
  document.addEventListener('atlas:translated',()=>{
    // Hidden recipes leave the DOM, so a language switch cannot repaint those cards.
    for (const [id,card] of cards) if (!card.isConnected) cards.delete(id);
    terms.clear();
    if (!preview && el('query').value) render(false);
  });
  const storageKey = 'sleep-atlas.kitchen.v1';
  const inventory = {};
  const plan = new Map();
  const cards = new Map();
  const servings = new Map();
  const stockInputs = new Map();
  const compact = window.matchMedia('(max-width: 900px)');
  let category = 0, limit = 12;
  let capacity = null;
  let storeFailed = false;

  function create(tag, className, text) {
    const node = document.createElement(tag);
    if (className) node.className = className;
    if (text !== undefined) node.textContent = text;
    return node;
  }
  const observeRecipes=AtlasBoot.listPhotos();
  function icon(id, lazy=false) {
    const img = create('img');img.loading='lazy';img.decoding='async';
    img.alt = '';
    if (window.AtlasArt?.food?.[id]) {
      if(lazy)img.dataset.photo=window.AtlasArt.food[id];
      else img.src=window.AtlasArt.food[id];
    }
    else img.hidden = true;
    return img;
  }
  function button(label, action, name = label) {
    const item = create('button','',label);
    item.type = 'button';
    item.dataset.action = action;
    item.setAttribute('aria-label',name);
    return item;
  }
  function valid(n) { return Number.isSafeInteger(n) && n >= 0; }
  function fits(qty, recipe) {
    return valid(qty) && Number.isSafeInteger(qty * recipe.energy);
  }
  // Retain unreadable data on the device before writing a recovered plan.
  let recovery='', backedUp=false, savedPlan, otherWindow=false;
  function load() {
    let raw;
    try {
      raw=savedPlan=localStorage.getItem(storageKey);
      if (raw==null) return;
      const saved=JSON.parse(raw);
      if (!saved || typeof saved!=='object' || Array.isArray(saved)) {
        recovery=raw;
        return;
      }
      const stock=saved.inventory;
      if (!stock || typeof stock!=='object' || Array.isArray(stock)) recovery=raw;
      else for (const [key,value] of Object.entries(stock)) {
        if (Object.hasOwn(foods,key) && valid(value)) inventory[key]=value;
        else recovery=raw;
      }
      if (Array.isArray(saved.plan)) {
        for (const item of saved.plan) {
          if (!Array.isArray(item)) {recovery=raw;continue;}
          const [id,qty]=item;
          if (byId.has(id) && qty>0 && fits(qty,byId.get(id)) && !plan.has(id)) plan.set(id,qty);
          else recovery=raw;
        }
      } else recovery=raw;
      if (valid(saved.capacity) && saved.capacity>0) {
        capacity=saved.capacity;
        el('pot').value=String(capacity);
      } else if (saved.capacity!=null) recovery=raw;
    } catch {
      if (raw!=null) recovery=raw;
      else storeFailed=true;
    }
  }
  function save() {
    try {
      otherWindow=savedPlan!==undefined&&localStorage.getItem(storageKey)!==savedPlan;
      if(otherWindow||savedPlan===undefined){storeFailed=true;return}
      if (recovery && !backedUp) {
        localStorage.setItem(storageKey+'.recovery.'+Date.now(),recovery);
        backedUp=true;
      }
      const data=JSON.stringify({inventory,plan:[...plan],capacity});
      localStorage.setItem(storageKey,data);savedPlan=data;
      storeFailed = false;
    } catch { storeFailed = true; }
  }
  window.applyTeamPlan=(ids)=>{
    plan.clear();
    for(const id of ids)if(byId.has(id))plan.set(id,(plan.get(id)||0)+1);
    render();
    return !storeFailed;
  };
  // Viewing a recipe should not overwrite pot, stock or the user's filters.
  let preview = null, origin = null;
  const resultsHead = root.querySelector('.meal-results-head');
  const resultsTitle = resultsHead.querySelector('h2');
  const stockError = '库存需为非负整数，错误项暂按上次有效数量计算。';

  function stockInput(key) {
    const input = create('input');
    input.type = 'number';
    input.min = '0';
    input.step = '1';
    input.inputMode = 'numeric';
    input.placeholder = '0';
    input.value = inventory[key] || '';
    input.setAttribute('aria-label',foods[key]+'库存');
    input.addEventListener('input',() => {
      const n = input.value === '' ? 0 : input.valueAsNumber;
      const ok = input.validity.valid && valid(n);
      input.setAttribute('aria-invalid',String(!ok));
      if (ok) {
        inventory[key] = n;
        for (const mirror of [stockInputs.get(key),preview?.rows.get(key)?.input]) {
          if (mirror && mirror !== input) {
            mirror.value = input.value;
            mirror.removeAttribute('aria-invalid');
          }
        }
      }
      el('stock-error').textContent = el('stock-grid').querySelector('[aria-invalid=true]') ? stockError : '';
      render(ok);
    });
    return input;
  }
  function stockEditor() {
    for (const [key, name] of Object.entries(foods)) {
      el('food').add(new Option(name,key));
      const label = create('label');
      const input = stockInput(key);
      input.id = 'meal-stock-' + key;
      stockInputs.set(key, input);
      label.append(icon(key), create('span','',name), input);
      el('stock-grid').append(label);
    }
  }
  // The inventory filter is a view on the plan, not a change to the saved plan.
  const stockModes = create('div','meal-stock-modes');
  stockModes.setAttribute('role','group');
  stockModes.setAttribute('aria-label','按剩余库存筛选');
  const ready = el('ready'), near = create('input');
  near.type='checkbox';
  near.id='meal-near';
  const readyLabel=ready.closest('label'), nearLabel=create('label');
  const readyCount=create('b'), nearCount=create('b');
  readyLabel.before(stockModes);
  readyLabel.replaceChildren(ready,create('span','','可以做'),readyCount);
  nearLabel.append(near,create('span','','只缺一种'),nearCount);
  const modeNote=create('small');
  stockModes.append(readyLabel,nearLabel,modeNote);

  // The two recipes are alternatives for one slot. Each sees the same unspent stock.
  let reserved={};
  let journal,recipeLevel;
  function logButton(recipe){
    const btn=create('button','mj-log','记一餐');
    btn.type='button';
    btn.setAttribute('aria-label','记一餐 · '+recipe.name);
    btn.setAttribute('aria-controls','meal-journal');
    btn.onclick=()=>journal.choose(recipe.id,btn);
    return btn;
  }
  function trialButton(recipe,replace=false) {
    const btn=create('button','mt-open');
    btn.type='button';
    btn.setAttribute('aria-haspopup','dialog');
    btn.innerHTML='<svg viewBox="0 0 20 20" width="17" height="17" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M3 3v14h14M7 13V9m4 4V5m4 8v-3"/></svg>';
    const label=recipe?'试算':'按库存试算';
    btn.append(label);
    if (recipe) btn.setAttribute('aria-label','单餐试算 · '+recipe.name);
    btn.onclick=()=>openTrial(btn,recipe,replace);
    return btn;
  }
  function openTrial(source,recipe,replace,resume) {
    const trial=window.AtlasMealTrial;
    const invalid=root.querySelector('#meal-stock-grid [aria-invalid=true],.meal-focus-row [aria-invalid=true],#meal-pot[aria-invalid=true]');
    if (invalid) {
      if (el('stock-grid').contains(invalid)) toggleStock(true);
      invalid.focus();
      return;
    }
    const stock=trial.available(inventory,reserved,replace?recipe:null);
    const basePot=capacity && capacity<=999?capacity:69;
    if (!recipe) {
      // Prefer a cookable recipe in the selected category. Keep the user's filters intact.
      const candidates=recipes.filter(r=>!category || r.type===category);
      const feasible=candidates.filter(r=>r.size<=basePot);
      const choices=feasible.length?feasible:candidates;
      recipe=choices.map(r=>nextServing(r,stock,{})).sort((a,b)=>a.shortage-b.shortage||b.recipe.energy-a.recipe.energy)[0].recipe;
    }
    const dialog=create('dialog');
    dialog.id='meal-trial';
    dialog.setAttribute('aria-labelledby','mt-title');
    dialog.innerHTML=
      '<header><h2 id="mt-title">单餐试算</h2><button type="button" id="mt-close" aria-label="关闭试算" autofocus>×</button></header>'+
      '<div class="mt-content"><p id="mt-note"></p><div id="mt-choices"></div>'+
      '<section class="mt-settings" aria-label="共同条件">'+
      '<div class="mt-numbers" id="mt-basic"></div><div id="mt-toggles"></div>'+
      '<details><summary>扩锅、活动与大成功</summary><div class="mt-numbers" id="mt-boosts"></div></details>'+
      '<div id="mt-applied"></div></section>'+
      '<div id="mt-alert" role="alert"></div><div id="mt-delta" role="status"></div>'+
      '<div id="mt-cards"></div><details class="mt-help"><summary>试算说明</summary>'+
      '<p>先按食谱等级计算能量并四舍五入，再加填锅食材的基础能量，乘场地和活动倍率后向下取整。</p>'+
      '<p>平日大成功为 2 倍，周日为 3 倍。预计能量按大成功率加权，实际结果会波动。</p>'+
      '<p>活动锅量先取整，周日翻倍，再加技能扩锅，最后计算好露营的 1.5 倍并取整。</p>'+
      '<p>填锅按单个食材的基础能量从高到低使用剩余库存。缺少的配方食材假设另行补齐。</p>'+
      '</details></div>';
    const get=id=>dialog.querySelector('#mt-'+id);
    if (replace) {
      get('note').append('试换清单中的一份', ' · ',create('strong','',recipe.name));
    } else if (plan.size) get('note').textContent='已预留清单里的食材，试算额外一餐。';
    get('note').append(' ',create('span','','关闭后回到原处，库存和清单保持不变。'));
    const inputs={};
    function number(parent,key,title,value,min,max,step=1) {
      const label=create('label'), input=create('input');
      input.type='number';
      input.inputMode=step===1?'numeric':'decimal';
      input.id='mt-'+key;
      input.value=value;
      input.min=min;input.max=max;input.step=step;
      label.append(create('span','',title),input);
      parent.append(label);
      inputs[key]=input;
    }
    for (const key of ['a','b']) {
      const row=create('div','mt-option'), label=create('label'), select=create('select');
      select.id='mt-'+key;
      select.setAttribute('aria-label',key==='a'?'食谱 A':'食谱 B');
      if (key==='b') select.add(new Option('添加对比食谱',''));
      const ordered=recipes.slice().sort((a,b)=>Number(b.type===recipe.type)-Number(a.type===recipe.type)||a.id-b.id);
      for (const r of ordered) select.add(new Option(r.name,String(r.id)));
      if (key==='a') select.value=String(recipe.id);
      label.append(create('b','',key.toUpperCase()),select);
      row.append(label);
      number(row,'level-'+key,'Lv.',journal?.levelFor(+select.value)||1,1,70);
      inputs['level-'+key].setAttribute('aria-label',key.toUpperCase()+' · 食谱等级');
      get('choices').append(row);
    }
    number(get('basic'),'cap',capacity?'基础锅容量':'试算锅容量',basePot,1,999);
    number(get('basic'),'bonus','场地加成 %',0,0,100,'any');
    if (capacity && capacity>999) inputs.cap.value=String(capacity);
    for (const [key,name] of [['sunday','周日'],['camp','好露营'],['fill','用余料填锅']]) {
      const label=create('label'), box=create('input');
      box.type='checkbox';box.id='mt-'+key;
      label.append(box,name);get('toggles').append(label);
    }
    number(get('boosts'),'pot','技能扩锅',0,0,999);
    number(get('boosts'),'potMult','活动锅量倍率',1,.1,5,'any');
    number(get('boosts'),'mult','料理能量倍率',1,.1,5,'any');
    number(get('boosts'),'rate','基础大成功率 %',10,0,100,'any');
    number(get('boosts'),'extra','额外成功率（百分点）',0,0,70,'any');
    const rates=[10,30];
    let transfer,upgrade;
    function metric(parent,name,value) {
      const pair=create('div','mt-pair');
      pair.append(create('span','',name),create('b','',value));
      parent.append(pair);
    }
    function materials(parent,title,items) {
      if (!Object.keys(items).length) return;
      const wrap=create('div','mt-ingredients');
      wrap.append(create('strong','',title));
      for (const [id,n] of Object.entries(items)) {
        const tag=create('span');
        tag.append(icon(id),create('span','',foods[id]),create('b','','×'+n));
        wrap.append(tag);
      }
      parent.append(wrap);
    }
    function card(letter,r,m,settings) {
      const box=create('article','mt-result'),heading=create('h3');
      box.dataset.ready=String(m.ready);
      heading.append(icon(r.id),create('span','',letter+' · '+r.name));
      box.append(heading,create('small','mt-state',m.ready?'现在可以做':m.potGap?'当前锅容量不足':'还需补食材'));
      const result=create('div','mt-value');
      result.append(create('span','',m.ready?'本餐预计能量':'满足条件后预计能量'),create('strong','',fmt(Math.round(m.potential))));
      box.append(result);
      if (m.potGap) metric(box,'还需扩锅','+'+fmt(m.potGap));
      materials(box,'缺少食材',m.missing);
      const figures=create('div','mt-figures');
      metric(figures,'普通成功',fmt(m.plain));
      metric(figures,'料理大成功',fmt(m.extraTasty));
      metric(figures,'食谱能量',fmt(m.base));
      if (get('fill').checked) metric(figures,'填锅能量','+'+fmt(m.filler));
      metric(figures,'用量 / 锅容量',fmt(r.size+m.filled)+' / '+fmt(m.capacity));
      box.append(figures);
      materials(box,'填锅食材',m.added);
      if(recipeLevel){
        const open=create('button','rl-open','食谱升级');
        open.type='button';open.setAttribute('aria-controls','recipe-level');
        open.setAttribute('aria-label','食谱升级 · '+r.name);
        open.onclick=()=>{
          const manual=inputs.mult.dataset.manualDish??settings.mult;
          const snapshot={a:get('a').value,b:get('b').value,settings:{...settings,mult:manual},rates:[...rates],letter};
          upgrade=()=>recipeLevel.choose(r,m.level,()=>openTrial(source,recipe,replace,snapshot),
            {bonus:settings.bonus,mult:manual,filler:m.filler});
          dialog.close();
        };
        box.append(open);
      }
      if(journal){
        const log=create('button','mj-log','带入料理记录');
        log.type='button';
        log.setAttribute('aria-label','带入料理记录 · '+r.name);
        log.onclick=()=>{
          transfer={id:r.id,level:m.level,energy:Math.round(m.potential),mode:'trial'};
          dialog.close();
        };
        box.append(log);
      }
      return box;
    }
    function update(e) {
      season?.dishField(inputs.mult);
      const sunday=get('sunday').checked,second=!!get('b').value;
      for(const key of ['a','b'])if(e?.target===get(key)&&journal)
        inputs['level-'+key].value=journal.levelFor(+get(key).value);
      inputs['level-b'].disabled=!second;
      if (e?.target===get('sunday')) inputs.rate.value=rates[+sunday];
      if (e?.target===inputs.rate) rates[+sunday]=inputs.rate.value;
      const settings={sunday,camp:get('camp').checked,fill:get('fill').checked};
      let bad;
      for (const [k,v] of Object.entries(inputs)) {
        const invalid=!v.disabled && (!v.value || !v.validity.valid);
        v.setAttribute('aria-invalid',String(invalid));
        if (invalid) bad ||= v;
        settings[k]=v.valueAsNumber;
      }
      for (const id of ['alert','delta','applied','cards']) get(id).replaceChildren();
      if (bad) {
        if (bad.closest('details')) bad.closest('details').open=true;
        get('alert').append('请检查标红数值', ' · ',bad.min+'–'+bad.max);
        return;
      }
      const {capacity:pot,chance}=trial.conditions(settings);
      metric(get('applied'),'实际锅容量',fmt(pot));
      if(season?.cooking)metric(get('applied'),'活动料理能量','×'+season.dish);
      metric(get('applied'),'本餐大成功率',fmt(chance*100)+'%');
      const entries=(second?['a','b']:['a']).map(key=>{
        const r=byId.get(+get(key).value);
        const m=trial.estimate(r,{...settings,level:settings['level-'+key]},stock,window.AtlasEval.foodBase);
        get('cards').append(card(key.toUpperCase(),r,m,settings));
        return {r,m};
      });
      if (second) {
        const [a,b]=entries, both=a.m.ready&&b.m.ready;
        const delta=Math.round(a.m.potential)-Math.round(b.m.potential);
        const scores=create('div','mt-scores');
        for (const {m} of entries) scores.append(create('span','',(scores.childElementCount?'B':'A')+' · '+fmt(Math.round(m.potential))));
        get('delta').append(scores);
        metric(get('delta'),both?'预计差值 A − B':'潜在差值 A − B',(delta>0?'+':'')+fmt(delta));
        get('delta').append(create('span','',both?'两道都能单独做':a.m.ready?'目前只能做 A':b.m.ready?'目前只能做 B':'两道都需要补足条件'));
        if (a.r.type!==b.r.type) get('delta').append(create('small','','不同类别仅作对照，请按本周的料理类别选择。'));
      }
    }
    root.append(dialog);
    // Browser Back can hide the host panel while the dialog is still modal.
    const watch=new MutationObserver(()=>{if (root.hidden) dialog.close();});
    watch.observe(root,{attributes:true,attributeFilter:['hidden']});
    dialog.addEventListener('input',update);
    document.addEventListener('atlas:production-season',update);
    get('close').onclick=()=>dialog.close();
    dialog.onclose=()=>{
      document.removeEventListener('atlas:production-season',update);
      watch.disconnect();
      dialog.remove();
      if(!root.hidden&&upgrade)return upgrade();
      if(!root.hidden&&transfer)return journal.choose(transfer.id,source,transfer);
      if (!root.hidden && source.isConnected) source.focus({preventScroll:true});
    };
    if(resume){
      get('a').value=resume.a;get('b').value=resume.b;
      for(const [k,input] of Object.entries(inputs))input.value=resume.settings[k];
      for(const id of ['sunday','camp','fill'])get(id).checked=resume.settings[id];
      rates.splice(0,2,...resume.rates);
    }
    update();
    dialog.showModal();
    if(resume)get('cards').querySelectorAll('.rl-open')[resume.letter==='B'?1:0]?.focus();
  }

  // One ingredient at a time. Keep the other dishes' demand fixed while
  // trying a different number of servings of its biggest consumer.
  function stockExample(plan,byId,inventory,foods){
    const rows=new Map();
    for(const [id,count] of plan){
      const recipe=byId.get(id);
      for(const [key,amount] of recipe.ingredients){
        const row=rows.get(key)||{food:foods[key],stock:inventory[key]||0,required:0,largest:0};
        const n=amount*count;
        if(!Number.isSafeInteger(row.required+n))return null;
        row.required+=n;
        if(n>row.largest)Object.assign(row,{name:recipe.name,count,amount,largest:n});
        row.gap=Math.max(0,row.required-row.stock);
        rows.set(key,row);
      }
    }
    const best=[...rows.values()].sort((a,b)=>b.gap-a.gap||b.required-a.required)[0];
    return best?{...best,other:best.required-best.largest}:null;
  }
  // Reserve the existing plan first. A new serving can only use its remainder.
  function nextServing(recipe,inventory,needed) {
    let available=Infinity, shortage=0, missingTypes=0, lastMissing;
    for (const [id,n] of recipe.ingredients) {
      const left=Math.max(0,(inventory[id] || 0)-(needed[id] || 0));
      available=Math.min(available,Math.floor(left/n));
      if (left<n) {
        shortage+=n-left;
        lastMissing=id;
        missingTypes++;
      }
    }
    // With an empty pantry, single-ingredient recipes should not count as nearly ready.
    const oneShort=missingTypes===1 && shortage<recipe.size ? lastMissing : null;
    return {recipe,available,shortage,oneShort};
  }
  function inspectRecipe(id,source) {
    const recipe = byId.get(Number(id));
    if (!recipe) return;
    origin = source;
    const card = create('article','meal-focus');
    card.dataset.recipe = recipe.id;
    card.dataset.type = recipe.type;
    const picture = create('div','meal-picture');
    const heading = create('div','meal-focus-title');
    heading.append(create('small','',categories[recipe.type]),create('h3','',recipe.name),
      create('strong','',fmt(recipe.energy)+' 基础能量'));
    picture.append(icon(recipe.id),heading);
    const body = create('div','meal-focus-body');
    const rowHead = create('div','meal-focus-labels');
    for (const label of ['食材','单份','背包库存','还缺']) rowHead.append(create('span','',label));
    body.append(rowHead);
    const rows = new Map();
    for (const [id,n] of recipe.ingredients) {
      const key=String(id);
      const row=create('label','meal-focus-row'), name=create('span');
      const input=stockInput(key), gap=create('b');
      name.append(icon(key),document.createTextNode(foods[key]));
      row.append(name,create('span','',n),input,gap);
      body.append(row);
      rows.set(key,{input,gap,n});
    }
    const note = create('p','meal-focus-note');
    const status = create('p','meal-error');
    status.setAttribute('role','status');
    const foot = create('div','meal-card-foot');
    const label = create('span','meal-can-make');
    label.setAttribute('aria-live','polite');
    const show = button('查看清单','show','查看备餐清单');
    const add = button('＋ 加入备餐','plus','加入一份'+recipe.name);
    foot.append(label,show,trialButton(recipe));
    if(journal)foot.append(logButton(recipe));
    foot.append(add);
    const supply = create('button','supply-start','这份食材谁来采集？');
    supply.type='button';supply.id='meal-supply-preview';
    supply.setAttribute('aria-haspopup','dialog');
    body.append(note,status,foot,supply);
    card.append(picture,body);
    const boosted=create('strong');
    heading.append(boosted);
    preview = {recipe,rows,note,status,label,show,add,supply,boosted};
    el('list').replaceChildren(card);
    el('list').classList.add('is-preview');
    resultsTitle.firstChild.textContent='食谱详情 ';
    el('reset').textContent = '返回筛选';
    el('empty').hidden = el('more').hidden = true;
    render(false);
    requestAnimationFrame(()=>{
      if (root.hidden || !preview) return;
      resultsTitle.tabIndex=-1;
      resultsTitle.focus({preventScroll:true});
      resultsHead.scrollIntoView({block:'start',behavior:'instant'});
    });
  }
  window.openMealRecipe=id=>inspectRecipe(id);
  function leavePreview() {
    if (!preview) return;
    preview = null;
    el('list').classList.remove('is-preview');
    resultsTitle.firstChild.textContent='料理食谱 ';
    el('reset').textContent='重置筛选';
  }
  function renderPreview(needed) {
    const {recipe,rows,note,status,label,show,add,boosted}=preview;
    boosted.hidden=!season?.cooking;
    if(!boosted.hidden)boosted.textContent='×'+season.dish+' → '+fmt(mealEnergy(recipe));
    const count=plan.get(recipe.id)||0;
    const {available,shortage}=nextServing(recipe,inventory,needed);
    const potGap=capacity?Math.max(0,recipe.size-capacity):0;
    el('count').textContent='所需锅量 '+recipe.size;
    let invalid=false;
    for (const [key,{input,gap,n}] of rows) {
      const left=Math.max(0,(inventory[key]||0)-(needed[key]||0));
      gap.textContent=left<n?fmt(n-left):'齐备';
      gap.classList.toggle('meal-short',left<n);
      invalid ||= input.getAttribute('aria-invalid')==='true';
    }
    note.textContent=plan.size?'已预留备餐食材，按再做一份计算缺口。':'直接修改库存，查看做一份还缺多少。';
    const messages=[];
    if (potGap) messages.push('当前锅容量 '+capacity+'，还差 '+potGap+'。');
    preview.supply.hidden=!shortage;
    preview.supply.disabled=invalid;
    preview.supply.onclick=()=>AtlasRestock.open(recipe.name+' · '+(plan.size?'额外一份':'一份'),
      AtlasRestock.shortage(Object.fromEntries(recipe.ingredients),inventory,needed));
    if (invalid) messages.push(stockError);
    status.textContent=messages.join(' ');
    show.hidden=!count;
    show.textContent='已选 '+fmt(count)+' 份';
    add.textContent=count?'＋ 再加一份':'＋ 加入备餐';
    label.dataset.enough=String(available>0);
    label.textContent=available?(potGap?'食材够 ':(count?'还可做 ':'可做 '))+fmt(available)+' 份':'还缺 '+fmt(shortage)+' 个食材';
  }
  function toggleStock(open, scroll = false) {
    el('stock').hidden = !open;
    el('stock-open').setAttribute('aria-expanded',String(open));
    if (scroll) {
      el('stock-open').scrollIntoView({block:'center'});
      el('stock-open').focus({preventScroll:true});
    }
  }
  function togglePlan(open) {
    el('plan-body').hidden = !open;
    el('plan-toggle').textContent = open ? '收起' : '展开';
    el('plan-toggle').setAttribute('aria-expanded',String(open));
  }
  function stepper(recipe) {
    const control = create('div','meal-stepper');
    const input = create('input');
    input.type = 'number';
    input.min = '0';
    input.step = '1';
    input.inputMode = 'numeric';
    input.setAttribute('aria-label',recipe.name+'备餐份数');
    input.addEventListener('change',() => {
      const n = input.valueAsNumber;
      if (!input.validity.valid || !fits(n,recipe)) {
        input.value = String(plan.get(recipe.id));
        el('plan-warning').textContent = '份数需为可计算的非负整数，填 0 移除。';
        return;
      }
      changeQuantity(recipe,n);
    });
    control.append(button('−','minus','减少一份'+recipe.name),input,button('＋','plus','增加一份'+recipe.name));
    return control;
  }
  function buildCard(recipe) {
    const card = create('article','meal-card');
    card.dataset.recipe = recipe.id;
    card.dataset.type = recipe.type;
    const picture = create('div','meal-picture');
    picture.append(icon(recipe.id,true),create('span','',categories[recipe.type]));
    const body = create('div','meal-card-body');
    const stats = create('div','meal-stats');
    stats.append(create('span','',fmt(mealEnergy(recipe))+' 能量'),create('span','',recipe.size+' 食材'));
    const ingredients = create('ul','meal-ingredients');
    for (const [id,n] of recipe.ingredients) {
      const part = create('li');
      part.title = foods[id]+' × '+n;
      part.setAttribute('aria-label',part.title);
      part.append(icon(id,true),create('span','',shortNames[id]),create('b','','×'+n));
      ingredients.append(part);
    }
    const foot = create('div','meal-card-foot');
    const link = button('查看备餐','show','查看备餐清单');
    const add = button('＋ 加入备餐','plus','加入一份'+recipe.name);
    foot.append(create('small','meal-can-make'),link,trialButton(recipe));
    if(journal)foot.append(logButton(recipe));
    foot.append(add);
    const title = create('h3');
    const open = button(recipe.name,'inspect','查看'+recipe.name+'食谱和库存');
    title.append(open);
    const supply=create('button','meal-one-short');
    supply.type='button';
    supply.setAttribute('aria-haspopup','dialog');
    supply.title='试排采集帮手';
    body.append(title,stats,ingredients,supply,foot);
    card.append(picture,body);
    return card;
  }
  function renderRecipes(needed,totalStock) {
    if (preview) return renderPreview(needed);
    const query = el('query').value.split(/[\s、，,]+/).filter(Boolean).map(norm);
    if (query.length && !terms.size) indexMeals();
    const food = Number(el('food').value);
    const selected = [];
    let readyTotal=0, nearTotal=0;
    for (const recipe of recipes) {
      if (category && recipe.type !== category) continue;
      if (capacity && recipe.size > capacity) continue;
      if (!query.every(word=>terms.get(recipe.id).includes(word))) continue;
      if (food && !recipe.ingredients.some(([id])=>id===food)) continue;
      const serving=nextServing(recipe,inventory,needed);
      if (serving.available) readyTotal++;
      if (serving.oneShort) nearTotal++;
      if ((ready.checked && !serving.available) || (near.checked && !serving.oneShort)) continue;
      selected.push(serving);
    }
    readyCount.textContent=readyTotal;
    nearCount.textContent=nearTotal;
    modeNote.textContent=plan.size ? '已预留清单用量，按再做一份计算。' :
      totalStock ? '已备有部分食材且只缺一种时，可点缺口找帮手。' : '填写食材背包，查看能做或只缺一种的料理。';
    const sort = el('order').value;
    const key = sort==='small'||sort==='large' ? 'size' : 'energy';
    const direction = sort==='small'||sort==='low' ? 1 : -1;
    selected.sort((a,b) => (sort==='gap' && a.shortage-b.shortage) ||
      direction * (a.recipe[key]-b.recipe[key]) || a.recipe.id-b.recipe.id);
    const next = selected.slice(0,limit).map(({recipe,available,shortage,oneShort}) => {
      if (!cards.has(recipe.id)) cards.set(recipe.id,buildCard(recipe));
      const card = cards.get(recipe.id);
      const count = plan.get(recipe.id) || 0;
      const label = card.querySelector('.meal-can-make');
      label.textContent = available ? (count?'还可做 ':'可做 ')+fmt(available)+' 份' :
        totalStock || sort==='gap' ? (count?'再做缺 ':'缺 ')+fmt(shortage)+' 个' : '';
      label.dataset.enough = String(available>0);
      label.hidden = !label.textContent || !!oneShort;
      const supply=card.querySelector('.meal-one-short');
      supply.hidden=!oneShort;
      if (oneShort) {
        if (supply.dataset.ingredient!==String(oneShort)) {
          supply.dataset.ingredient=oneShort;
          supply.replaceChildren(icon(oneShort),create('span','',foods[oneShort]),create('b'));
        }
        supply.querySelector('b').textContent='还缺 '+fmt(shortage);
        supply.disabled=!!el('stock-error').textContent;
        supply.onclick=()=>AtlasRestock.open(recipe.name+' · '+(plan.size?'额外一份':'一份'),{[oneShort]:shortage});
      }
      const link = card.querySelector('[data-action=show]');
      link.hidden = !count;
      link.textContent = '已选 '+fmt(count)+' 份';
      card.querySelector('[data-action=plus]').textContent = count ? '＋ 再加一份' : '＋ 加入备餐';
      return card;
    });
    const list=el('list');
    if (list.children.length!==next.length || next.some((node,i) => list.children[i]!==node)) {
      list.replaceChildren(...next);
      observeRecipes(list);
    }
    el('count').textContent = selected.length+' 道';
    el('empty').hidden = !!selected.length;
    el('empty-notice').textContent = ready.checked ? '剩余库存做不了符合筛选条件的料理。' :
      near.checked ? '没有只缺一种的料理。需要已备有部分用量，且只差一种食材。' : '没有符合条件的食谱。';
    el('empty-action').textContent = ready.checked || near.checked ? '编辑库存' : '重置筛选';
    el('more').hidden = selected.length<=limit;
    el('more').textContent = '再看 '+Math.min(12,Math.max(0,selected.length-limit))+' 道料理';
  }
  function renderPlan(needed, portions, energy, overPot) {
    el('servings').textContent = fmt(portions)+' 份';
    el('placeholder').hidden = !!portions;
    el('filled').hidden = !portions;
    el('strength').parentNode.firstChild.textContent=season?.cooking?'活动料理能量':'基础能量';
    el('strength').textContent = Number.isSafeInteger(energy)?fmt(energy):'超出范围';
    el('required').textContent = fmt(Object.values(needed).reduce((a,b)=>a+b,0));
    el('plan-warning').textContent = overPot.length ? '锅容量不足，单份「'+overPot.join('」「')+'」需更大的锅。' : '';
    for (const [id,row] of servings) {
      if (!plan.has(id)) { row.remove(); servings.delete(id); }
    }
    for (const [id,qty] of plan) {
      if (!servings.has(id)) {
        const recipe = byId.get(id);
        const row = create('div','meal-plan-row');
        row.dataset.recipe = id;
        const content = create('div');
        const heading=create('div','mt-plan-name');
        heading.append(create('span','',recipe.name),trialButton(recipe,true));
        if(journal)heading.append(logButton(recipe));
        content.append(heading,stepper(recipe));
        row.append(icon(id),content,button('×','remove','移除'+recipe.name));
        servings.set(id,row);
        el('items').append(row);
      }
      const input=servings.get(id).querySelector('input');
      if (input.value!==String(qty)) input.value=String(qty);
    }
    let totalGap = 0;
    const rows = Object.entries(needed).map(([key,n])=>{
      const gap = Math.max(0,n-(inventory[key]||0));
      totalGap+=gap;
      const row = create('div','meal-material-row');
      const name = create('button','meal-helpers');
      name.type='button';
      name.title='查找能收集'+foods[key]+'的宝可梦';
      name.setAttribute('aria-label',name.title);
      name.addEventListener('click',()=>window.findIngredientHelpers(key));
      name.append(icon(key),document.createTextNode(foods[key]));
      row.append(name,create('span','',fmt(n)),create('b',gap?'meal-short':'',gap?fmt(gap):'齐备'));
      return row;
    });
    el('materials').replaceChildren(...rows);
    const launch=el('supply');
    launch.hidden=!totalGap;
    launch.disabled=!!el('stock-error').textContent;
    launch.onclick=()=>AtlasRestock.open('备餐清单 · '+fmt(portions)+' 份', AtlasRestock.shortage(needed,inventory));
    el('gap').textContent = totalGap ? '还缺 '+fmt(totalGap)+' 个食材' : '所需食材已备齐';
  }
  window.AtlasKitchenExample=()=>({
    stock:el('stock-error').textContent||el('items').querySelector('input:invalid,[aria-invalid=true]')
      ?null:stockExample(plan,byId,inventory,foods),
    recipe:recipeLevel?.example()
  });
  function changeQuantity(recipe,n) {
    if (!fits(n,recipe)) return;
    if (n) plan.set(recipe.id,n);
    else plan.delete(recipe.id);
    if (!compact.matches) togglePlan(true);
    render();
  }
  function render(persist = true) {
    let energy=0, portions=0;
    const needed={}, overPot=[];
    for (const [id,qty] of plan) {
      const recipe=byId.get(id);
      portions += qty;
      energy += mealEnergy(recipe)*qty;
      if (capacity && recipe.size>capacity) overPot.push(recipe.name);
      for (const [food,n] of recipe.ingredients) needed[food]=(needed[food]||0)+n*qty;
    }
    reserved=needed;
    const totalStock=Object.values(inventory).reduce((sum,n)=>sum+n,0);
    el('stock-total').textContent = Number.isSafeInteger(totalStock)?fmt(totalStock):'超出范围';
    renderPlan(needed,portions,energy,overPot);
    renderRecipes(needed,totalStock);
    journal?.stockChanged();
    if (persist) save();
    const messages=[];
    if (el('pot').getAttribute('aria-invalid')==='true') messages.push('锅容量需为正整数，暂用上次的有效设置。留空可查看全部容量。');
    if (recovery) messages.push('部分备餐存档无法读取，已保留原存档。');
    if(otherWindow)messages.push('另一窗口已更新备餐计划。本次修改仅在此页保留，请记下变动，刷新后再次核对。');
    else if (storeFailed) messages.push('浏览器无法保存，当前计划仅在本页面有效。');
    el('message').textContent=messages.join(' ');
  }
  function setCategory(id) {
    category=id;
    for (const tab of root.querySelectorAll('[data-category]')) {
      tab.setAttribute('aria-pressed',String(Number(tab.dataset.category)===id));
    }
  }
  function mountPotUpgrades() {
    const panel=create('details');
    panel.id='meal-upgrades';
    const levels=potLevels(), last=levels[levels.length-1];
    panel.innerHTML=`
      <summary>
        <svg viewBox="0 0 24 24" width="22" height="22" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M4 10h16v6a4 4 0 0 1-4 4H8a4 4 0 0 1-4-4ZM2 13h2m16 0h2M3 7h18M9 7V5a2 2 0 0 1 2-2h2a2 2 0 0 1 2 2v2"/></svg>
        <strong>扩锅对照表</strong><span>Lv.1 – ${last.level}</span>
      </summary>
      <div class="pot-body">
        <div class="pot-plan">
          <div class="pot-pair">
            <label>当前容量<select id="meal-pot-from"></select></label>
            <label>目标容量<select id="meal-pot-to"></select></label>
          </div>
          <div class="pot-budget" role="status" aria-atomic="true">
            <span>所需梦之碎片</span>
            <strong id="meal-pot-cost"></strong>
            <div><span>扩锅次数</span><b id="meal-pot-steps"></b><span>新增容量</span><b id="meal-pot-gain"></b></div>
          </div>
          <button type="button" id="meal-pot-apply">按目标容量筛选食谱</button>
          <p>每达成并报告一档睡姿图鉴目标，就能扩锅两次。表中为永久容量，不含周日、活动或技能加成。</p>
          <div class="pot-sources"><a href="https://www.pokemonsleep.net/zh/news/343537323732393732323130363031393838/" target="_blank" rel="noopener noreferrer">官方公告</a><a href="https://www.serebii.net/pokemonsleep/dishes.shtml" target="_blank" rel="noopener noreferrer">Serebii</a></div>
        </div>
        <div class="pot-scroll" role="region" aria-label="扩锅对照表" tabindex="0">
          <table aria-label="扩锅对照表">
            <thead><tr><th scope="col">锅等级</th><th scope="col">睡姿目标</th><th scope="col">单次梦碎</th><th scope="col">食材上限</th></tr></thead>
            <tbody>${levels.map(r=>`<tr><th scope="row">Lv.${r.level}</th><td>${r.styles||'初始'}</td><td>${fmt(r.cost)}</td><td>${r.capacity}</td></tr>`).join('')}</tbody>
          </table>
        </div>
      </div>`;
    root.querySelector('.meal-filters').before(panel);
    const from=el('pot-from'), to=el('pot-to'), filter=el('pot');
    const scroller=panel.querySelector('.pot-scroll');
    const rows=Array.from(scroller.querySelector('tbody').rows);
    for (const r of levels) {
      const label=r.capacity+' · Lv.'+r.level;
      from.add(new Option(label,r.capacity));
      to.add(new Option(label,r.capacity));
    }
    function reveal(row) {
      if (!panel.open) return;
      const head=scroller.querySelector('thead').offsetHeight;
      const top=row.getBoundingClientRect().top-scroller.getBoundingClientRect().top;
      if (top<head || top+row.offsetHeight>scroller.clientHeight)
        scroller.scrollTop+=top-(scroller.clientHeight+head-row.offsetHeight)/2;
    }
    function update(sourceChanged) {
      const start=levels[from.selectedIndex];
      for (const option of to.options) option.disabled=Number(option.value)<start.capacity;
      if (Number(to.value)<start.capacity || (sourceChanged && to.value===from.value))
        to.selectedIndex=Math.min(from.selectedIndex+1,levels.length-1);
      const end=levels[to.selectedIndex];
      el('pot-cost').textContent=fmt(end.total-start.total);
      el('pot-steps').textContent=end.level-start.level;
      el('pot-gain').textContent='+'+(end.capacity-start.capacity);
      rows.forEach((row,i)=>{
        row.classList.toggle('pot-start',i===from.selectedIndex);
        row.classList.toggle('pot-end',i===to.selectedIndex);
      });
      reveal(rows[sourceChanged?from.selectedIndex:to.selectedIndex]);
    }
    // A custom filter may include a temporary boost. Never round it to an
    // upgrade, or persist a preview before the user applies it.
    let lastCapacity;
    function syncFilter() {
      if (lastCapacity===capacity) return;
      lastCapacity=capacity;
      const index=levels.findIndex(r=>r.capacity===capacity);
      from.selectedIndex=Math.max(0,index);
      to.selectedIndex=index<0?levels.length-1:Math.min(index+1,levels.length-1);
      update(true);
    }
    syncFilter();
    panel.addEventListener('toggle',()=>{
      if (!panel.open) return;
      syncFilter();
      reveal(rows[from.selectedIndex]);
    });
    from.onchange=()=>update(true);
    to.onchange=()=>update(false);
    el('pot-apply').onclick=()=>{
      filter.value=to.value;
      filter.dispatchEvent(new Event('input',{bubbles:true}));
      panel.open=false;
      filter.scrollIntoView({block:'center',behavior:'instant'});
      filter.focus({preventScroll:true});
    };
  }

  function resetFilters() {
    if (preview) {
      leavePreview();
      render(false);
      if (origin?.isConnected) {
        origin.focus({preventScroll:true});
        origin.scrollIntoView({block:'center',behavior:'instant'});
      } else resultsHead.scrollIntoView({block:'start',behavior:'instant'});
      origin=null;
      return;
    }
    setCategory(0);
    el('food').value = el('query').value = el('pot').value = '';
    el('pot').removeAttribute('aria-invalid');
    capacity=null;
    el('order').value='high';
    ready.checked=near.checked=false;
    limit=12;
    render();
  }
  function guardedClear(id,clear) {
    const control=el(id), original=window.AtlasLocale?.source?.(control) ?? control.textContent;
    let timer;
    const reset=()=>{clearTimeout(timer);timer=null;control.textContent=original;};
    control.addEventListener('click',()=>{
      if (timer) { reset(); clear(); render(); }
      else {
        control.textContent='确认清空';
        timer=setTimeout(reset,3500);
      }
    });
    control.addEventListener('blur',reset);
  }
  load();
  journal=window.AtlasMealJournal?.mount({root,recipes,categories,foods,icon,create,fmt,
    editStock:()=>toggleStock(true,true),
    kitchen:()=>({inventory,plan,capacity,invalid:!!root.querySelector('#meal-stock-grid [aria-invalid=true],.meal-focus-row [aria-invalid=true],#meal-pot[aria-invalid=true]')})});
  recipeLevel=window.AtlasRecipeLevel?.mount({root,recipes,categories,icon,create,fmt,levelFor:journal?.levelFor});
  mountPotUpgrades();
  if(recipeLevel&&journal){
    const open=create('button','rl-open','食谱升级');
    open.type='button';open.setAttribute('aria-controls','recipe-level');
    open.onclick=()=>{
      const level=root.querySelector('#mj-level');
      if(!level.value||!level.validity.valid)return level.focus();
      recipeLevel.choose(byId.get(+root.querySelector('#mj-recipe').value),level.valueAsNumber,()=>open.focus());
    };
    root.querySelector('#mj-usual').after(open);
  }
  if (recovery) {
    const link=create('a','meal-recovery','下载原存档');
    link.href=URL.createObjectURL(new Blob([recovery],{type:'application/json'}));
    link.download=(window.AtlasLocale?.filename?.('眠岛手记-备餐原存档')||'眠岛手记-备餐原存档')+'.json';
    el('message').after(link);
  }
  stockEditor();
  const fromStock=trialButton();
  fromStock.id='meal-stock-trial';
  el('stock-grid').after(fromStock);
  root.querySelector('.meal-sampler').append(icon(5),icon(8),icon(3));
  togglePlan(!compact.matches);
  compact.addEventListener('change',()=>togglePlan(!compact.matches));
  el('stock-open').addEventListener('click',()=>toggleStock(el('stock').hidden));
  el('edit-stock').addEventListener('click',()=>toggleStock(true,true));
  el('plan-toggle').addEventListener('click',()=>togglePlan(el('plan-body').hidden));
  el('more').addEventListener('click',()=>{limit+=12;render(false);});
  el('reset').addEventListener('click',resetFilters);
  el('empty-action').addEventListener('click',()=>ready.checked||near.checked?toggleStock(true,true):resetFilters());
  guardedClear('clear',()=>plan.clear());
  guardedClear('stock-clear',()=>{
    for (const [key,input] of stockInputs) {
      inventory[key]=0;
      input.value='';
      input.removeAttribute('aria-invalid');
    }
    if (preview) for (const {input} of preview.rows.values()) {
      input.value='';
      input.removeAttribute('aria-invalid');
    }
    el('stock-error').textContent='';
  });
  root.querySelector('.meal-categories').addEventListener('click',event=>{
    const tab=event.target.closest('[data-category]');
    if (!tab)return;
    leavePreview();
    setCategory(Number(tab.dataset.category));
    limit=12;
    render(false);
  });
  root.querySelector('.meal-fields').addEventListener('input',event=>{
    const pot=el('pot');
    if(event.target===pot) {
      const n=pot.value===''?null:pot.valueAsNumber;
      const ok=pot.validity.valid && (n===null || (valid(n)&&n>0));
      pot.setAttribute('aria-invalid',String(!ok));
      if (ok) capacity=n;
    } else leavePreview();
    if ((event.target===ready || event.target===near) && event.target.checked) {
      (event.target===ready ? near : ready).checked=false;
      if (!Object.values(inventory).some(Boolean)) toggleStock(true);
    }
    limit=12;
    render(event.target===pot && pot.getAttribute('aria-invalid')==='false');
  });
  root.addEventListener('click',event=>{
    const action=event.target.closest('[data-action]')?.dataset.action;
    if (!action)return;
    const recipe=byId.get(Number(event.target.closest('[data-recipe]').dataset.recipe));
    if (action==='inspect') return inspectRecipe(recipe.id,event.target.closest('button'));
    if (action==='show') {
      togglePlan(true);
      el('plan').scrollIntoView({block:'start'});
      return;
    }
    const qty=plan.get(recipe.id)||0;
    changeQuantity(recipe,action==='remove'?0:qty+(action==='plus'?1:-1));
  });
  document.addEventListener('atlas:production-season',()=>{
    cards.clear();
    render(false);
  });
  render(false);
})();
