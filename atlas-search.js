(() => {
  const get = id => document.getElementById(id);
  const dialog = get('site-search');
  const input = get('global-query');
  const list = get('search-results');
  const pages = [
    ['finder','单晚速查','睡眠收益 梦之碎片 睡意之力 研究 EXP 分睡'],
    ['explore','八岛对比','收益曲线 数据表'],
    ['weekly','一周规划','周计划 熏香 活动 对照'],
    ['styles','睡姿解锁','段位 解锁门槛'],
    ['encounter','相遇概率','出现概率 收藏'],
    ['team','队伍分析','帮手 组队 模拟 分时轮换 五人 预测 阵容 料理排程 活力 能量'],
    ['rating','个体评级','评分 评测 性格 词条 副技能 产能 毕业 评估 培养 潜力'],
    ['strength','宝可梦强度排行','排名 榜单 强度榜 树果 食材 技能 产量 捕捉 推荐'],
    ['box','我的盒子','个体 备份 导入 导出 伙伴 对比'],
    ['calendar','活动日历','历年日程 好眠日 新月日 活动 礼包 赠礼 限定任务'],
    ['dex','宝可梦图鉴','对比帮手 主技能 逐级效果'],
    ['berries','树果图鉴','树果等级 单颗能量 每级 喜好'],
    ['ingredients','食材图鉴','食材能量 获取 来源'],
    ['kitchen','料理规划','料理 食谱 背包 食材'],
    ['experience','经验计算器','简易计算 目标等级 糖果增强 午睡岛 培养计划 梦之碎片']
  ];
  const entries = pages.map(([id, title, words]) => ({
    title, words, hint:'工具', action:() => id==='berries'?openDexResource('berry'):id==='ingredients'?openDexResource('food'):id==='dex'?openDexResource('pokemon'):go(id)
  }));
  for (const p of window.AtlasDex) {
    entries.push({title:p.name, words:(AtlasGraduation.kind(p)==='energy'?'能量型 ':'')+(p.number===390?'小火猴 ':p.number===778?'谜拟丘 迷拟q 迷拟丘 ':'')+p.english + ' ' + p.skill + ' ' + p.traditional + ' #' + String(p.number).padStart(3,'0'),
      hint:'宝可梦图鉴', image:AtlasArt.pokemon[p.id], number:p.number, action:() => window.openAtlasDex(p.id)});
  }
  for(const [i,type] of ['一般','火','水','电','草','冰','格斗','毒','地面','飞行','超能力','虫','岩石','幽灵','龙','恶','钢','妖精'].entries()){
    const fruit=AtlasDex.find(p=>p.type===type)?.fruit;
    if(fruit)entries.push({title:fruit, words:type+'系 树果 '+type+'果',hint:'树果图鉴 · '+type+'系',image:AtlasArt.berry[i+1],action:()=>openDexResource('berry',type)});
  }
  for(const [id,name] of Object.entries(KitchenData.foods)){
    entries.push({title:name, words:'食材 原料',hint:'食材图鉴 · 能量 '+AtlasEval.foodBase[id],image:AtlasArt.food[id],action:()=>openDexResource('food',id)});
  }
  for (const recipe of KitchenData.recipes) {
    const foods = recipe.ingredients.map(([id]) => KitchenData.foods[id]);
    entries.push({title:recipe.name, words:foods.join(' '), hint:'料理 · ' + recipe.size + ' 个食材', image:AtlasArt.food[recipe.id],
      action:() => {
        go('kitchen');
        get('meal-reset').click();
        get('meal-query').value = recipe.name;
        get('meal-query').dispatchEvent(new Event('input',{bubbles:true}));
      }});
  }
  for(const item of [...window.SleepCalendarData.rows].reverse()){
    entries.push({title:item.title,words:item.start.slice(0,7),hint:item.start.slice(0,10)+' · '+(item.kind==='pack'?'礼包':'日历'),
      action:()=>{go('calendar');window.openSleepEvent(item.id)}});
  }
  function go(id) {
    const anchor = document.createElement('a');
    anchor.href = '#' + id;
    document.body.appendChild(anchor);
    anchor.click();
    anchor.remove();
  }
  const clean = value => value.normalize('NFKC').toLowerCase().replace(/[\s#]/g,'');
  function render() {
    list.replaceChildren();
    const term = clean(input.value);
    const matches = term ? entries.filter(item => /^\d+$/.test(term)
      ? item.number === Number(term)
      : clean(item.title+' '+item.words).includes(term)) : entries.slice(0, pages.length);
    matches.sort((a,b) => Number(clean(b.title).startsWith(term)) - Number(clean(a.title).startsWith(term)));
    if (!matches.length) list.textContent = '没有匹配结果，试试宝可梦编号或食材名。';
    for (const item of matches.slice(0, 40)) {
      const button = document.createElement('button');
      if (item.image) {
        const img = new Image(36,36);
        img.src = item.image;
        img.alt = '';
        button.appendChild(img);
      }
      const hint = document.createElement('span');
      hint.textContent = item.hint;
      button.append(item.title, hint);
      button.addEventListener('click', () => {dialog.close(); item.action();});
      list.appendChild(button);
    }
  }
  function open() {
    input.value = '';
    render();
    dialog.showModal();
    input.focus();
  }
  get('all-search').addEventListener('click',open);
  get('search-close').addEventListener('click',()=>dialog.close());
  dialog.addEventListener('click', e => {
    if (e.target !== dialog) return;
    const r = dialog.getBoundingClientRect();
    if (e.clientX < r.left || e.clientX > r.right || e.clientY < r.top || e.clientY > r.bottom) dialog.close();
  });
  input.addEventListener('input',render);
  document.addEventListener('keydown', e => {
    if (e.isComposing) return;
    if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase()==='k' && !document.querySelector('dialog[open]')) {
      e.preventDefault();
      open();
    }
    if (!dialog.open) return;
    if (e.key==='Enter' && e.target === input) list.firstElementChild?.click();
    if (e.key==='ArrowDown' || e.key==='ArrowUp') {
      e.preventDefault();
      const items = [input,...list.children];
      const idx = items.indexOf(document.activeElement);
      items[(idx + (e.key==='ArrowDown'?1:-1) + items.length) % items.length].focus();
    }
  });
})();
