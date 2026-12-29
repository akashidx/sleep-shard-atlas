// Shared catalogue tabs. Keep the Pokémon grid, filters and comparison picks mounted.
(() => {
  'use strict';
  const root=document.getElementById('dex'), title=document.getElementById('dex-title');
  const {AtlasDex:dex, AtlasArt:art, KitchenData:kitchen, AtlasEval:engine}=window;
  if (!root || !title || !dex || !art || !kitchen || !engine) return;
  const short=title.nextElementSibling, intro=window.AtlasLocale?.source?.(short) ?? short.textContent;
  const types=Object.keys(art.berryByType);
  const colors=['#f7edda','#ffe4d8','#d9edff','#fff0b9','#dcf4d7','#dcf3fb','#ffdfdc','#f1e2ff','#f6e6d8','#deebff','#fce2eb','#ebf3ce','#f7e8d1','#e9e2ff','#dce7ff','#e8e7f5','#dfedf4','#ffe4ef'];
  const aliases=['','','','','土豆 马铃薯','','','香肠 豆肉','牛奶','蜂蜜','','','西红柿','','','','','','','牛油果 鳄梨'];
  const groups=['全部','咖喱与浓汤','沙拉','点心与饮料'];
  const berryPower=(base,level)=>Math.round(Math.max(base+level-1,base*Math.pow(1.025,level-1)));
  const number=n=>n.toLocaleString('zh-CN');
  const photo=(src,w)=>'<img loading="lazy" decoding="async" alt="" width="'+w+'" height="'+w+'" src="'+src+'">';
  const button=(attr,label)=>'<button type="button" '+attr+'>'+label+'</button>';
  const helperOrder=(a,b)=>b.berryQty-a.berryQty || a.seconds-b.seconds || a.number-b.number;
  const slots=(p,id)=>[1,30,60].map(lv=>p.ingredients[lv]?.find(row=>row[0]===id)?.[1] || 0);
  const firstSlot=(p,id)=>slots(p,id).findIndex(Boolean);
  const lists={
    berry:types.map((type,i)=>{
      const sources=dex.filter(p=>p.type===type).sort(helperOrder);
      return {id:type,type,art:art.berryByType[type],name:sources[0].fruit,base:engine.berryBase[type],sources,color:colors[i]};
    }),
    food:Object.entries(kitchen.foods).map(([key,name])=>{
      const id=Number(key);
      const sources=dex.filter(p=>firstSlot(p,id)!==-1).sort((a,b)=>firstSlot(a,id)-firstSlot(b,id) ||
        (b.specialty==='食材')-(a.specialty==='食材') || b.foodRate-a.foodRate || a.number-b.number);
      const recipes=kitchen.recipes.filter(r=>r.ingredients.some(([i])=>i===id)).sort((a,b)=>b.energy-a.energy);
      return {id:key,name,art:art.food[id],base:engine.foodBase[id],sources,recipes,color:['#e4f4dc','#f9e7d8','#ffefc8','#dbeeff'][id%4]};
    })
  };
  const books={pokemon:['宝可梦',dex.length],berry:['树果',lists.berry.length],food:['食材',lists.food.length]};
  const selected={berry:lists.berry.find(p=>p.type==='电'),food:lists.food[0]};
  let book='pokemon',level=60,category=0,section='recipes',filterText='',order='default',sourceLimit=12;
  const tabs=document.createElement('div');
  document.getElementById('dex-notes')?.insertAdjacentHTML('beforeend',
    '<p>树果基础能量由帮手属性决定。每升一级按基础值加 1 或从基础值起每级增长 2.5% 复利计算，取两者中较高的数值并四舍五入。卡比兽喜好的树果再乘 2。可对照 <a href="https://www.serebii.net/pokemonsleep/berries/grepaberry.shtml" target="_blank" rel="noopener noreferrer">Serebii 逐级能量表</a>。</p>'+
    '<p>食材的基础能量为单个食材的能量。料理按初始等级列出，不含额外食材、场地和大成功加成。来源宝可梦按食材槽筛选，不含通过主技能获取的食材。</p>');
  tabs.className='dr-tabs';
  tabs.setAttribute('role','group');
  tabs.setAttribute('aria-label','切换图鉴');
  tabs.innerHTML=Object.entries(books).map(([key,[name,count]],i)=>
    button('data-book="'+key+'" aria-pressed="'+(i===0)+'"',photo([art.pokemon['25'],art.berryByType['电'],art.food[5]][i],30)+
      '<span>'+name+'</span><small>'+count+'</small>')).join('');
  const panel=document.createElement('div');
  panel.id='dr-panel';
  panel.hidden=true;
  panel.innerHTML='<aside id="dr-index" class="dr-index"><h2 class="ap-heading ap-label"><svg class="ap-icon" aria-hidden="true" width="34" height="34" viewBox="0 0 24 24"><path d="M4 3h16v18H4a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2zm2 0v18m4-12h6m-6 4h4"/></svg>图鉴目录</h2><div class="dr-search"><input id="dr-query" type="search" autocomplete="off">'+
    '<select id="dr-sort" aria-label="图鉴排序"><option value="default">默认顺序</option><option value="power">能量优先</option><option value="sources">来源最多</option></select></div>'+
    '<div class="dr-list"></div></aside><div class="dr-main"><div class="dr-picker">'+
    button('data-move="-1" aria-label="上一项"','‹')+'<select id="dr-pick" aria-label="选择图鉴条目"></select>'+
    button('data-move="1" aria-label="下一项"','›')+button('class="dr-all" aria-expanded="false" aria-controls="dr-index"','总览')+
    '</div><div class="dr-detail"></div><div class="dr-results"></div></div>';
  document.getElementById('dex-filters').before(tabs,panel);
  const get=selector=>panel.querySelector(selector);
  const search=get('#dr-query'), picker=get('#dr-pick'), list=get('.dr-list'), detail=get('.dr-detail'), results=get('.dr-results');
  const power=x=>book==='berry'?berryPower(x.base,level):x.base;
  const show=key=>{for (const b of tabs.children) b.setAttribute('aria-pressed',String(key===b.dataset.book));};
  const lookup=new Map();
  document.addEventListener('atlas:translated',()=>{
    lookup.clear();
    if (book!=='pokemon' && filterText) renderList();
  });
  function matches(x){
    if (!filterText) return true;
    if (!lookup.has(x)) {
      const type=x.type?[x.type+'系',x.type+'属性']:[aliases[Number(x.id)]];
      const terms=[x.name,...type,...x.sources.map(p=>p.name)].filter(Boolean);
      const keys=[...terms,...terms.map(s=>window.AtlasLocale?.t(s)),...x.sources.flatMap(p=>[p.english,p.traditional])];
      lookup.set(x,keys.join(' ').normalize('NFKC').toLowerCase());
    }
    return filterText.split(/\s+/).every(term=>lookup.get(x).includes(term));
  }
  function entries(){
    const rows=lists[book].filter(matches);
    if (order==='power') rows.sort((a,b)=>power(b)-power(a));
    if (order==='sources') rows.sort((a,b)=>b.sources.length-a.sources.length);
    return rows;
  }
  function renderList(){
    const rows=entries();
    list.innerHTML=rows.map(x=>button('data-pick-resource="'+x.id+'" aria-pressed="'+(x===selected[book])+'"',
      photo(x.art,38)+'<span><strong>'+x.name+'</strong><small>'+(order==='sources'?
        '来源 <b>'+x.sources.length+'</b> 只':(x.type?x.type+' · Lv.'+level+' · ':'基础 ')+'<b>'+power(x)+'</b>')+
      '</small></span>')).join('') ||
      '<p class="dr-none">没有匹配项。'+button('data-reset-resources','清除搜索')+'</p>';
    const current=selected[book], matched=rows.includes(current);
    picker.innerHTML=rows.map(x=>'<option value="'+x.id+'">'+x.name+'</option>').join('');
    if (!matched) {
      const opt=new Option(current.name,current.id);
      opt.disabled=true;
      picker.prepend(opt);
    }
    picker.value=current.id;
    picker.disabled=!rows.length;
    for (const b of panel.querySelectorAll('[data-move]')) b.disabled=!rows.length || (matched && rows.length===1);
    get('.dr-all').textContent=filterText?'筛选 '+rows.length:'总览';
  }
  function levelCells(){
    return Array.from({length:100},(_,i)=>button('data-choose-level="'+(i+1)+'" aria-pressed="'+(level===i+1)+'"',
      '<small>Lv.'+(i+1)+'</small><b>'+berryPower(selected.berry.base,i+1)+'</b>')).join('');
  }
  function renderDetail(){
    const x=selected[book], berry=book==='berry';
    const keepChartOpen=detail.querySelector('.dr-chart')?.open;
    const badge=berry ? x.type+'属性' : x.recipes.length+' 道料理';
    const meta=berry ? '<div><span>单颗能量</span><b id="dr-energy">'+power(x)+'</b></div>'+
      '<div><span>喜好 ×2</span><b id="dr-loved">'+2*power(x)+'</b></div>' :
      '<div><span>基础能量</span><b>'+x.base+'</b></div><div><span>来源宝可梦</span><b>'+x.sources.length+'</b></div>';
    detail.style.setProperty('--dr-color',x.color);
    detail.innerHTML='<div class="dr-lead">'+photo(x.art,90)+'<div class="dr-title"><small>'+badge+'</small><h2>'+x.name+'</h2></div>'+
      '<div class="dr-figures" aria-live="polite">'+meta+'</div></div>'+
      (berry?'<div class="dr-level"><div class="dr-row"><label for="dr-lv">帮手等级</label>'+
      '<div class="dr-number">'+button('data-step="-1" aria-label="降低一级"','−')+
      '<input id="dr-lv" type="number" inputmode="numeric" min="1" max="100" value="'+level+'">'+button('data-step="1" aria-label="提升一级"','+')+'</div>'+
      '<div class="dr-jumps">'+[1,30,50,60,70,80,100].map(v=>button('data-choose-level="'+v+'" aria-pressed="'+(v===level)+'"',v)).join('')+'</div></div>'+
      '<input id="dr-range" type="range" min="1" max="100" value="'+level+'" aria-label="拖动选择帮手等级">'+
      '<details class="dr-chart"><summary>查看全部 100 级能量表</summary><div>'+levelCells()+'</div></details>'+
      '<p class="dr-note">不含场地加成。Lv.71–100 为推算值。</p></div>':'');
    if (berry) {
      updateLevel(level);
      if (keepChartOpen) get('.dr-chart').open=true;
    }
  }
  function updateLevel(v,editing=false){
    level=Math.max(1,Math.min(100,Math.round(v)||1));
    if (!editing) get('#dr-lv').value=level;
    get('#dr-range').value=level;
    get('#dr-energy').textContent=power(selected.berry);
    get('#dr-loved').textContent=2*power(selected.berry);
    get('[data-step="-1"]').disabled=level===1;
    get('[data-step="1"]').disabled=level===100;
    for (const b of panel.querySelectorAll('[data-choose-level][aria-pressed=true]')) b.setAttribute('aria-pressed','false');
    for (const b of panel.querySelectorAll('[data-choose-level="'+level+'"]')) b.setAttribute('aria-pressed','true');
    if (order==='sources') return;
    // Berry power is strictly increasing with base power at every level.
    // Only the numbers change. Keep the same icons, selection and scroll position.
    entries().forEach((x,i)=>{
      const line=list.children[i].querySelector('small');
      line.firstChild.data=x.type+' · Lv.'+level+' · ';
      line.querySelector('b').textContent=power(x);
    });
  }
  function renderSources(x){
    const berry=book==='berry', id=Number(x.id);
    const row=p=>{
      const meta=berry ? p.specialty+'专长' : 'Lv.'+[1,30,60][firstSlot(p,id)]+' 起';
      const values=berry ? '<b>×'+p.berryQty+'</b>' : slots(p,id).map(n=>'<b>'+(n?'×'+n:'–')+'</b>').join('');
      return button('class="dr-helper" data-entry="'+p.id+'" aria-haspopup="dialog"',photo(art.pokemon[p.id],44)+
        '<span><strong>'+p.name+'</strong><small>'+meta+'</small></span><span class="dr-qty">'+values+'</span>');
    };
    return '<div class="dr-head"><h3>来源宝可梦 <small>'+x.sources.length+'</small></h3>'+
      button('data-find-helpers','在图鉴中筛选 ›')+'</div><p class="dr-note">'+
      (berry?'每次树果帮忙的基础数量，未计入树果数量 S。':'每次帮忙可能获得的数量，按可解锁的食材槽列出。')+'</p>'+
      (berry?'':'<div class="dr-caption">食材槽 <span class="dr-qty"><b>Lv.1</b><b>Lv.30</b><b>Lv.60</b></span></div>')+
      '<div class="dr-sources '+(berry?'dr-berries':'')+'">'+x.sources.slice(0,sourceLimit).map(row).join('')+'</div>'+
      (sourceLimit<x.sources.length?button('class="dr-more" data-more-helpers','再看 '+Math.min(12,x.sources.length-sourceLimit)+' 只 · 还有 '+(x.sources.length-sourceLimit)+' 只'):'');
  }
  function renderFood(x){
    const matches=x.recipes.filter(r=>!category||r.type===category);
    const cards=matches.map(r=>{
      const count=r.ingredients.find(([id])=>id===Number(x.id))[1];
      return '<details class="dr-dish"><summary>'+photo(art.food[r.id],54)+'<span><strong>'+r.name+'</strong><small>'+
        groups[r.type]+' · 基础能量 '+number(r.energy)+'</small></span><b>×'+count+'</b></summary>'+
        '<div class="dr-needs">'+r.ingredients.map(([id,n])=>button('data-ingredient="'+id+'"',photo(art.food[id],24)+kitchen.foods[id]+' ×'+n)).join('')+
        '</div><div class="dr-foot"><span>所需锅量 '+r.size+'</span>'+button('data-dish="'+r.id+'"','在料理规划中查看 ›')+'</div></details>';
    }).join('');
    return '<div class="dr-subfilters">'+groups.map((name,i)=>button('data-cuisine="'+i+'" aria-pressed="'+(category===i)+'"',name)).join('')+
      '</div><p class="dr-note">'+matches.length+' 道料理 · 右侧为每份所需的'+x.name+'数量</p>'+
      (cards||'<p class="dr-none">这类料理暂时不需要该食材。</p>');
  }
  function renderResults(){
    if (book==='berry'){results.innerHTML=renderSources(selected.berry);return;}
    const x=selected.food;
    results.innerHTML='<div class="dr-sections">'+button('data-section="recipes" aria-pressed="'+(section==='recipes')+'"','可做料理 '+x.recipes.length)+
      button('data-section="sources" aria-pressed="'+(section==='sources')+'"','来源宝可梦 '+x.sources.length)+'</div>'+
      (section==='recipes'?renderFood(x):renderSources(x));
  }
  function choose(item,scroll=false){
    selected[book]=item;sourceLimit=12;
    renderList();renderDetail();renderResults();
    if (scroll) tabs.scrollIntoView({block:'start',behavior:'instant'});
  }
  function toggleIndex(open){
    get('.dr-all').setAttribute('aria-expanded',String(open));
    get('.dr-index').classList.toggle('is-visible',open);
  }
  function switchBook(key,id,scroll=false){
    if (!Object.hasOwn(books,key)) return;
    const item=lists[key]?.find(x=>x.id===String(id)||x.name===id);
    book=key;root.dataset.drBook=book;
    show(book);
    if (!root.hidden) root.dispatchEvent(new Event('atlas:dex-book'));
    title.textContent=books[book][0]+'图鉴';
    short.textContent=book==='pokemon'?intro:book==='berry'?'按帮手等级查单颗能量，找到采集它的宝可梦。':'查找食材来源和可用食谱。';
    panel.hidden=book==='pokemon';
    toggleIndex(false);
    if (panel.hidden) return;
    search.value=filterText='';
    order=get('#dr-sort').value='default';
    search.placeholder=key==='berry'?'树果或属性':'食材或宝可梦';
    search.setAttribute('aria-label',key==='berry'?'搜索树果、属性或宝可梦':'搜索食材或宝可梦');
    if (item) {category=0;section='recipes';}
    choose(item||selected[book],scroll);
  }
  window.openDexResource=(key,id)=>{
    if (root.hidden) document.querySelector('a[href="#dex"]')?.click();
    if (root.hidden) location.hash='dex';
    switchBook(key,id);
    requestAnimationFrame(()=>{if (!root.hidden) tabs.scrollIntoView({block:'start',behavior:'instant'});});
  };
  tabs.addEventListener('click',event=>{
    const b=event.target.closest('button');
    if (b && book!==b.dataset.book) switchBook(b.dataset.book);
  });
  search.addEventListener('input',()=>{filterText=search.value.normalize('NFKC').trim().toLowerCase();renderList();});
  get('#dr-sort').addEventListener('change',e=>{order=e.target.value;renderList();});
  picker.addEventListener('change',()=>{
    const item=entries().find(x=>x.id===picker.value);
    if (item) {toggleIndex(false);choose(item);}
  });
  panel.addEventListener('input',e=>{
    if (e.target.id==='dr-range') updateLevel(Number(e.target.value));
    if (e.target.id==='dr-lv' && e.target.value) updateLevel(Number(e.target.value),true);
  });
  panel.addEventListener('change',e=>{if (e.target.id==='dr-lv') updateLevel(Number(e.target.value)||level);});
  panel.addEventListener('click',e=>{
    const b=e.target.closest('button');
    if (!b) return;
    const d=b.dataset;
    if (b.classList.contains('dr-all')) toggleIndex(b.getAttribute('aria-expanded')!=='true');
    if (d.pickResource) {
      const item=lists[book].find(x=>x.id===d.pickResource);
      toggleIndex(false);
      choose(item,detail.getBoundingClientRect().top<0);
      (picker.offsetWidth?picker:list.querySelector('[aria-pressed=true]'))?.focus({preventScroll:true});
    }
    if (d.move){
      const array=entries(), index=array.indexOf(selected[book]), step=Number(d.move);
      if (!array.length) return;
      const next=index<0?(step>0?0:array.length-1):(index+step+array.length)%array.length;
      choose(array[next]);
    }
    if (d.resetResources!=null) {search.value=filterText='';renderList();search.focus();}
    if (d.chooseLevel) updateLevel(Number(d.chooseLevel));
    if (d.step) updateLevel(level+Number(d.step));
    if (d.cuisine) {category=Number(d.cuisine);renderResults();}
    if (d.section) {section=d.section;sourceLimit=12;renderResults();}
    if (d.moreHelpers!=null) {sourceLimit+=12;renderResults();}
    if (d.ingredient) switchBook('food',d.ingredient,true);
    if (d.findHelpers!=null){
      if (book==='food') {window.findIngredientHelpers(selected.food.id);return;}
      switchBook('pokemon');
      document.getElementById('dex-reset').click();
      const type=document.getElementById('dex-type');
      type.value=selected.berry.type;
      type.dispatchEvent(new Event('change',{bubbles:true}));
      tabs.scrollIntoView({block:'start',behavior:'instant'});
    }
    if (d.dish){
      const dish=kitchen.recipes.find(r=>r.id===Number(d.dish));
      const link=document.querySelector('a[href="#kitchen"]');
      if(link) link.click();else location.hash='kitchen';
      window.openMealRecipe(dish.id);
    }
  });
})();
