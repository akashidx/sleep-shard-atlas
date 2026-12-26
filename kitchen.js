(function initKitchen() {
  'use strict';
  if (typeof document==='undefined' && typeof module==='object' && module.exports) {
    module.exports={nextServing};
    return;
  }
  const root = document.getElementById('kitchen');
  if (!root || root.dataset.ready) return;
  const el = id => document.getElementById('meal-' + id);
  if (!window.KitchenData) {
    el('message').textContent = '食谱数据加载失败，请刷新页面。';
    return;
  }
  root.dataset.ready = 'true';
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
    foot.append(label,show,add);
    const supply = create('button','supply-start','这份食材谁来采集？');
    supply.type='button';supply.id='meal-supply-preview';
    supply.setAttribute('aria-haspopup','dialog');
    body.append(note,status,foot,supply);
    card.append(picture,body);
    preview = {recipe,rows,note,status,label,show,add,supply};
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
    const {recipe,rows,note,status,label,show,add}=preview;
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
    stats.append(create('span','',fmt(recipe.energy)+' 能量'),create('span','',recipe.size+' 食材'));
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
    foot.append(create('small','meal-can-make'),link,add);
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
        content.append(create('span','',recipe.name),stepper(recipe));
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
      energy += recipe.energy*qty;
      if (capacity && recipe.size>capacity) overPot.push(recipe.name);
      for (const [food,n] of recipe.ingredients) needed[food]=(needed[food]||0)+n*qty;
    }
    const totalStock=Object.values(inventory).reduce((sum,n)=>sum+n,0);
    el('stock-total').textContent = Number.isSafeInteger(totalStock)?fmt(totalStock):'超出范围';
    renderPlan(needed,portions,energy,overPot);
    renderRecipes(needed,totalStock);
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
  if (recovery) {
    const link=create('a','meal-recovery','下载原存档');
    link.href=URL.createObjectURL(new Blob([recovery],{type:'application/json'}));
    link.download=(window.AtlasLocale?.filename?.('眠岛手记-备餐原存档')||'眠岛手记-备餐原存档')+'.json';
    el('message').after(link);
  }
  stockEditor();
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
  render(false);
})();
