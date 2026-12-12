(function initKitchen() {
  'use strict';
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
  const norm = text => text.normalize('NFKC').replace(/咖哩/g,'咖喱').replace(/\s/g,'');
  const terms = new Map(recipes.map(recipe => [
    recipe.id, norm(recipe.name + recipe.ingredients.map(([id]) => foods[id] + (aliases[id] || '')).join(' '))
  ]));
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
  function icon(id) {
    const img = create('img');
    img.alt = '';
    if (window.AtlasArt?.food?.[id]) img.src = window.AtlasArt.food[id];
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
  function load() {
    try {
      const saved = JSON.parse(localStorage.getItem(storageKey));
      if (!saved) return;
      for (const key of Object.keys(foods)) {
        if (valid(saved.inventory?.[key])) inventory[key] = saved.inventory[key];
      }
      if (Array.isArray(saved.plan)) {
        for (const item of saved.plan) {
          if (!Array.isArray(item)) continue;
          const [id, qty] = item;
          if (byId.has(id) && qty > 0 && fits(qty,byId.get(id))) plan.set(id,qty);
        }
      }
      if (valid(saved.capacity) && saved.capacity > 0) {
        capacity = saved.capacity;
        el('pot').value = String(capacity);
      }
    } catch { storeFailed = true; }
  }
  function save() {
    try {
      localStorage.setItem(storageKey,JSON.stringify({inventory,plan:[...plan],capacity}));
      storeFailed = false;
    } catch { storeFailed = true; }
  }
  window.applyTeamPlan=(ids)=>{
    plan.clear();
    for(const id of ids)if(byId.has(id))plan.set(id,(plan.get(id)||0)+1);
    render();
  };
  function stockEditor() {
    for (const [key, name] of Object.entries(foods)) {
      el('food').add(new Option(name,key));
      const label = create('label');
      const input = create('input');
      input.type = 'number';
      input.min = '0';
      input.step = '1';
      input.inputMode = 'numeric';
      input.placeholder = '0';
      input.value = inventory[key] || '';
      input.id = 'meal-stock-' + key;
      input.addEventListener('input',() => {
        const n = input.value === '' ? 0 : input.valueAsNumber;
        const ok = input.validity.valid && valid(n);
        input.setAttribute('aria-invalid',String(!ok));
        if (ok) inventory[key] = n;
        el('stock-error').textContent = el('stock-grid').querySelector('[aria-invalid=true]') ? '库存需为非负整数，错误项暂按上次有效数量计算。' : '';
        render();
      });
      stockInputs.set(key, input);
      label.append(icon(key), create('span','',name), input);
      el('stock-grid').append(label);
    }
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
    picture.append(icon(recipe.id),create('span','',categories[recipe.type]));
    const body = create('div','meal-card-body');
    const stats = create('div','meal-stats');
    stats.append(create('span','',fmt(recipe.energy)+' 能量'),create('span','',recipe.size+' 食材'));
    const ingredients = create('ul','meal-ingredients');
    for (const [id,n] of recipe.ingredients) {
      const part = create('li');
      part.title = foods[id]+' × '+n;
      part.setAttribute('aria-label',part.title);
      part.append(icon(id),create('span','',shortNames[id]),create('b','','×'+n));
      ingredients.append(part);
    }
    const foot = create('div','meal-card-foot');
    const link = button('查看备餐','show','查看备餐清单');
    const add = button('＋ 加入备餐','plus','加入一份'+recipe.name);
    foot.append(create('small','meal-can-make'),link,add);
    body.append(create('h3','',recipe.name),stats,ingredients,foot);
    card.append(picture,body);
    return card;
  }
  function renderRecipes(needed,totalStock) {
    const query = norm(el('query').value), food = Number(el('food').value);
    const selected = [];
    for (const recipe of recipes) {
      if (category && recipe.type !== category) continue;
      if (capacity && recipe.size > capacity) continue;
      if (query && !terms.get(recipe.id).includes(query)) continue;
      if (food && !recipe.ingredients.some(([id])=>id===food)) continue;
      const available = Math.min(...recipe.ingredients.map(([id,n]) =>
        Math.floor(Math.max(0,(inventory[id] || 0) - (needed[id] || 0)) / n)));
      if (el('ready').checked && !available) continue;
      selected.push({recipe,available});
    }
    const sort = el('order').value;
    const key = sort==='small'||sort==='large' ? 'size' : 'energy';
    const direction = sort==='small'||sort==='low' ? 1 : -1;
    selected.sort((a,b) => direction * (a.recipe[key]-b.recipe[key]) || a.recipe.id-b.recipe.id);
    const next = selected.slice(0,limit).map(({recipe,available}) => {
      if (!cards.has(recipe.id)) cards.set(recipe.id,buildCard(recipe));
      const card = cards.get(recipe.id);
      const count = plan.get(recipe.id) || 0;
      const label = card.querySelector('.meal-can-make');
      label.textContent = available ? '可做 '+fmt(available)+' 份' : totalStock ? '食材不足' : '';
      label.dataset.enough = String(available>0);
      label.hidden = count>0;
      const link = card.querySelector('[data-action=show]');
      link.hidden = !count;
      link.textContent = '已选 '+fmt(count)+' 份';
      card.querySelector('[data-action=plus]').textContent = count ? '＋ 再加一份' : '＋ 加入备餐';
      return card;
    });
    const list=el('list');
    if (list.children.length!==next.length || next.some((node,i) => list.children[i]!==node)) list.replaceChildren(...next);
    el('count').textContent = selected.length+' 道';
    el('empty').hidden = !!selected.length;
    el('empty-notice').textContent = el('ready').checked ? '剩余库存做不了符合筛选条件的料理。' : '没有符合条件的食谱。';
    el('empty-action').textContent = el('ready').checked ? '编辑库存' : '重置筛选';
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
    el('message').textContent=el('pot').getAttribute('aria-invalid')==='true'?'锅容量需为正整数，留空可查看全部容量。':storeFailed?'浏览器无法保存，当前计划仅在本页面有效。':'';
  }
  function setCategory(id) {
    category=id;
    for (const tab of root.querySelectorAll('[data-category]')) {
      tab.setAttribute('aria-pressed',String(Number(tab.dataset.category)===id));
    }
  }
  function resetFilters() {
    setCategory(0);
    el('food').value = el('query').value = el('pot').value = '';
    el('pot').removeAttribute('aria-invalid');
    capacity=null;
    el('order').value='high';
    el('ready').checked=false;
    limit=12;
    render();
  }
  function guardedClear(id,clear) {
    const control=el(id), original=control.textContent;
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
  stockEditor();
  root.querySelector('.meal-sampler').append(icon(5),icon(8),icon(3));
  togglePlan(!compact.matches);
  compact.addEventListener('change',()=>togglePlan(!compact.matches));
  el('stock-open').addEventListener('click',()=>toggleStock(el('stock').hidden));
  el('edit-stock').addEventListener('click',()=>toggleStock(true,true));
  el('plan-toggle').addEventListener('click',()=>togglePlan(el('plan-body').hidden));
  el('more').addEventListener('click',()=>{limit+=12;render(false);});
  el('reset').addEventListener('click',resetFilters);
  el('empty-action').addEventListener('click',()=>el('ready').checked?toggleStock(true,true):resetFilters());
  guardedClear('clear',()=>plan.clear());
  guardedClear('stock-clear',()=>{
    for (const [key,input] of stockInputs) {
      inventory[key]=0;
      input.value='';
      input.removeAttribute('aria-invalid');
    }
    el('stock-error').textContent='';
  });
  root.querySelector('.meal-categories').addEventListener('click',event=>{
    const tab=event.target.closest('[data-category]');
    if (!tab)return;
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
      capacity=ok?n:null;
    }
    if (event.target===el('ready') && el('ready').checked && !Object.values(inventory).some(Boolean)) toggleStock(true);
    limit=12;
    render(event.target===pot && pot.validity.valid);
  });
  root.addEventListener('click',event=>{
    const action=event.target.closest('[data-action]')?.dataset.action;
    if (!action)return;
    const recipe=byId.get(Number(event.target.closest('[data-recipe]').dataset.recipe));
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
