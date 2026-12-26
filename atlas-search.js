(() => {
  const get = id => document.getElementById(id);
  const dialog = get('site-search');
  const input = get('global-query');
  const list = get('search-results');
  const {articles,events,eventTerms,energy,shop,foodBase,aliases={}}=window.AtlasLookups;
  const catalog=fn=>window.AtlasBoot.run('catalog',fn);
  const calendar=fn=>window.AtlasBoot.run('events',fn);
  const pages = [
    ['base-stats','基础数值比较','基础概率 技能率 食材率 速度 持有量 横向对比 base stats rates compare 基礎確率 기본 확률'],
    ['ledger','资源收支','糖果 碎片 饼干 积分 点数 收入 支出 记账 账本 ledger resources tracker 資源収支 자원 내역'],
    ['friendship','友情手账','招募 友情 等级 伙伴 饼干 亲密度 徽章 friendship biscuits フレンドレベル 仲間 フレンドポイント 프렌드 레벨'],
    ['today','今日营地','主页 首页 常用 快捷 任务 每日 每周 home today camp daily checklist ホーム ホーム画面 홈 캠프'],
    ['recipe-level','食谱升级','食谱等级 料理升级 做几次 recipe level dish exp レシピ レベル 料理経験値 레시피 경험치'],
    ['meal-journal','料理记录','记录 食谱等级 早餐 午餐 晚餐 膳食 餐单 meal journal diary log 料理記録 식사 기록'],
    ['xp-budget','养成预算','培养预算 多只 共享 家族 糖果 碎片 candy budget training 育成予算 육성 예산'],
    ['sb-goals','睡姿补全路线','图鉴 收集 缺少 睡姿地图 missing styles completion goals 寝顔 未登録 잠자는 모습 도감'],
    ['learn','新手百科','萌新 基础 第一天 入门 基本概念 基本玩法 Guide Basics Anfänger Beginner 가이드 初心者'],
    ['rt-roadmap','培养预览','升级预览 养成建议 培养路线 糖果开销 碎片成本 产出提升'],
    ['spawn','宝可梦出现率','相遇概率 计算 分睡 活动 概率树 期望'],
    ['map-rewards','地图奖励','睡眠研究 地图收益 研究经验 梦之碎片 分睡 每周 糖果 活动物品 稀有度'],
    ['draw','抽取睡姿','模拟 睡眠研究 抽卡 抽选 露营券'],
    ['enc-multi','多目标选岛','多只 相遇 全岛对比 一起捕捉'],
    ['kitchen','补货助手','备餐 缺口 食材缺口 采集伙伴 推荐采集'],
    ['library','存档迁移','备份 下载 恢复 换设备 导入 导出 收藏 伙伴 队伍 镜像 睡姿'],
    ['split-title','按只数分睡','睡眠分割 分睡 睡意之力 两觉 拆睡 split sleep nap visitors 睡眠分割 分割睡眠 수면 분할'],
    ['finder','单晚速查','睡眠收益 梦之碎片 睡意之力 研究 EXP 分睡'],
    ['explore','八岛对比','收益曲线 数据表'],
    ['weekly','一周规划','周计划 熏香 活动 对照'],
    ['styles','睡姿解锁','段位 解锁门槛'],
    ['encounter','相遇概率','出现概率 收藏'],
    ['team','队伍分析','帮手 组队 模拟 分时轮换 五人 预测 阵容 料理排程 活力 能量'],
    ['rating','个体评级','评分 评测 性格 词条 副技能 产能 毕业 评估 培养 潜力'],
    ['strength','宝可梦强度排行','排名 榜单 强度榜 树果 食材 技能 产量 捕捉 推荐'],
    ['box','我的盒子','个体 备份 导入 导出 伙伴 对比'],
    ['shop','道具与礼包','性价比 比价 兑换处 睡眠点数 商店 礼包 钻石'],
    ['calendar','活动日历','添加到日历 日历文件 下载 ics 历年日程 2027年历 闪光加成 迷你糖果增强 好眠日 新月日 活动 礼包 赠礼 限定任务'],
    ['dex','宝可梦图鉴','对比帮手 主技能 逐级效果'],
    ['berries','树果图鉴','树果等级 单颗能量 每级 喜好'],
    ['ingredients','食材图鉴','食材能量 获取 来源'],
    ['kitchen','料理规划','料理 食谱 背包 食材'],
    ['experience','经验计算器','简易计算 目标等级 糖果增强 午睡岛 升级 梦之碎片'],
    ['xp-plan-panel','培养计划','经验计算器 分步培养 寄放 午睡岛 多阶段 糖果']
  ];
  const entries = pages.map(([id, title, words]) => ({
    id, title, words, hint:'工具', action:() => id==='library'?document.querySelector('[data-open-library]').click():['berries','ingredients','dex'].includes(id)?catalog(()=>openDexResource(({berries:'berry',ingredients:'food',dex:'pokemon'})[id])):go(id)
  }));
  // Resolve optional controls only after their parent bundle has finished.
  // Navigating away cancels the load, so a late result cannot reopen a dialog.
  function feature(id, title, words, key, selector, activate){
    entries.push({id,title,words,hint:'工具',action:()=>window.AtlasBoot.run(key,()=>{
      go(id);
      requestAnimationFrame(()=>{
        if(document.body.dataset.tool!==id||document.querySelector('dialog[open]'))return;
        const el=document.querySelector(selector);
        if(!el)return;
        if(el.tagName==='DETAILS')el.open=true;
        const target=el.querySelector('summary')||el;
        if(target.getClientRects().length){
          target.scrollIntoView({block:'center',behavior:'instant'});
          target.focus({preventScroll:true});
        }
        if(activate&&el.getAttribute('aria-expanded')!=='true')el.click();
      });
    })});
  }
  feature('team','盒子自动组队','自动组队 自動組隊 推荐阵容 team builder auto team 自動編成 자동 편성','squads','#team [data-tm="builder"]',true);
  feature('rating','副技能组合概率','技能组机率 保底 抽取 金色技能 技能組機率 sub skill odds probability roll サブスキル確率 서브 스킬 확률','tools','#rt-odds');
  feature('rating','净白薄荷使用建议','薄荷推荐 幫速 帮速性格对照 mint nature speed ミント ハーブ 민트','tools','#rt-mint');
  feature('kitchen','单餐试算','料理对比 一餐 比较食谱 meal compare recipe 料理比較 요리 비교','catalog','#meal-stock-trial',true);
  feature('experience','糖果增强优化','混合方案 迷你增强 省碎片 candy boost mix アメブースト 사탕 부스트','xp','#xp-q-mix');
  feature('experience','糖果投资比较','糖果推荐 投资比较 candy investment アメ 投資 사탕 투자','xp','#xi-load');
  feature('box','盒子分析','特长分布 树果覆盖 食材覆盖 box analysis ボックス分析 박스 분석','tools','#lb-toggle-analysis,#lb-back-analysis',true);
  for (const p of window.AtlasDex) {
    entries.push({group:'dex',title:p.name, words:p.type+'系 '+p.specialty+'型 '+p.fruit+' '+p.sleep+' '+(energy.includes(p.id)?'能量型 ':'')+(p.number===390?'小火猴 ':p.number===778?'谜拟丘 迷拟q 迷拟丘 ':'')+p.english + ' ' + p.skill + ' ' + p.traditional + ' ' + (p.aliases||[]).join(' ') + ' #' + String(p.number).padStart(3,'0'),
      hint:'#'+String(p.number).padStart(3,'0')+' · '+p.type+' · '+(energy.includes(p.id)?'能量':p.specialty), image:AtlasArt.pokemon[p.id], number:p.number,
      rate:()=>{const current=window.getRating?.();window.visitRating(p.id,current?.id===p.id?current.config:undefined);},
      action:()=>catalog(()=>{window.openDexResource('pokemon');window.openAtlasDex(p.id)})});
  }
  for(const [i,type] of ['一般','火','水','电','草','冰','格斗','毒','地面','飞行','超能力','虫','岩石','幽灵','龙','恶','钢','妖精'].entries()){
    const fruit=AtlasDex.find(p=>p.type===type)?.fruit;
    if(fruit)entries.push({group:"food",title:fruit, words:type+'系 树果 '+type+'果',hint:'树果图鉴 · '+type+'系',image:AtlasArt.berry[i+1],action:()=>catalog(()=>openDexResource('berry',type))});
  }
  const ingredientAliases={4:'土豆 马铃薯',7:'香肠 豆肉',8:'牛奶',9:'蜂蜜',12:'西红柿',19:'牛油果 鳄梨'};
  for(const [id,name] of Object.entries(KitchenData.foods)){
    entries.push({group:'food',title:name, words:'食材 原料 '+(ingredientAliases[id]||''),hint:'食材图鉴 · 能量 '+foodBase[id],image:AtlasArt.food[id],action:()=>catalog(()=>openDexResource('food',id))});
  }
  for (const recipe of KitchenData.recipes) {
    const foods = recipe.ingredients.map(([id]) => KitchenData.foods[id]+' '+(ingredientAliases[id] || ''));
    entries.push({group:'food',title:recipe.name, words:'料理 食谱 '+foods.join(' '), hint:'料理 · ' + recipe.size + ' 个食材', image:AtlasArt.food[recipe.id],
      action:()=>catalog(()=>{go('kitchen');window.openMealRecipe(recipe.id)})});
  }
  for(const [page,list] of [['store',shop[0]],['exchange',shop[1]]]){
    const names=new Set();
    for(const item of list){
      if(names.has(item.name))continue;
      names.add(item.name);
      const label=page==='store'?'综合商店 · '+(item.override?'估价 ':'')+item.price/item.qty+' 钻/件':'睡眠点数兑换处';
      entries.push({group:'event',title:item.name,image:item.image,words:[label,...(item.aliases||[])].join(' '),hint:label,action:()=>calendar(()=>{go('shop');window.AtlasShop.show(page,item.name)})});
    }
  }
  const camp=window.AtlasCamp;
  const tr=s=>window.AtlasLocale.t(s,'events');
  for(const [id,kind,title,start,end,forecast,content,fixed,titleId,keys] of [...events].reverse()){
    const label=forecast||({pack:'礼包',event:'活动',gift:'赠礼',debut:'登场',extra:'特别提醒'}[kind]||'日历');
    const from=camp.eventTime(start,fixed),until=camp.eventTime(end,fixed,true);
    // Gift announcements sometimes specify only a distribution date.
    // Don't describe such gifts as live until that first day is over.
    const confirmed=start.length===16?from:camp.eventTime(start,fixed,true);
    const timed={id,label,from,until,forecast,confirmed,hasStart:start.length===16,hasEnd:end.length===16};
    const alt=eventTerms[titleId]||'';
    entries.push({group:'event',title,timed,words:[start,end,label,content,alt,...keys.map(k=>eventTerms[k])].join(' '),hint:label,
      action:()=>calendar(()=>{go('calendar');window.openSleepEvent(id)})});
  }
  for(const [id,editions] of articles){
    entries.push({group:'guide',editions,title:editions['zh-Hans'][0],words:Object.values(editions).flat().join(' '),hint:'新手百科',
      action:()=>go('learn?topic='+id)});
  }
  function go(id) {
    const anchor = document.createElement('a');
    anchor.href = '#' + id;
    document.body.appendChild(anchor);
    anchor.click();
    anchor.remove();
  }
  const clean=value=>value.normalize('NFKD').toLowerCase()
    .replace(/([a-z])[\u0300-\u036f]+/gu,'$1').normalize('NFC')
    .replace(/[ァ-ヶ]/gu,c=>String.fromCharCode(c.charCodeAt(0)-96))
    .replace(/[，,。·.！!「」：:\-（）()、\/\s#‘’'‐‑–—]/gu,'')
    .replaceAll('薰','熏').replaceAll('機率','概率').replaceAll('机率','概率');
  const stockNames=new Set(shop.flat().flatMap(item=>aliases[item.name]||[item.name]).map(clean));
  let dateFmt,timeFmt;
  const scopes=get('search-groups'), count=get('search-count');
  const filters={all:'全部',dex:'宝可梦',food:'食材料理',event:'活动商店',tool:'工具',guide:'百科'};
  const related={finder:['睡眠收益'],weekly:['一周收益预测'],rating:['评级与配队','宝可梦评级'],strength:['强度排行'],shop:['道具礼包'],box:['云端盒子']};
  const scopesFor={sleep:'finder split-title explore weekly styles map-rewards draw',dex:'dex kitchen ingredients berries',xp:'experience xp-plan-panel',encounter:'encounter spawn enc-multi',rating:'rating rt-roadmap strength box',team:'team',events:'calendar shop'};
  function index(){
    const locale=window.AtlasLocale.lang;
    dateFmt=new Intl.DateTimeFormat(locale,{year:'numeric',month:'numeric',day:'numeric'});
    timeFmt=new Intl.DateTimeFormat(locale,{year:'numeric',month:'numeric',day:'numeric',hour:'2-digit',minute:'2-digit',hourCycle:'h23'});
    const title=(s,category)=>window.AtlasLocale?.t(s,category)||s;
    for(const it of entries){
      it.group ||= 'tool';
      if(it.editions)it.title=(it.editions[window.AtlasLocale?.lang]||it.editions['zh-Hans'])[0];
      const category=it.group==='event'?'events':it.group==='tool'?Object.keys(scopesFor).find(k=>scopesFor[k].split(' ').includes(it.id)):'';
      it.display=it.editions?.[window.AtlasLocale?.lang]?it.title:title(it.title,category);
      it.titleKey=clean(it.display);
      const labels=[it.title,...(it.group==='tool'&&pages.some(([id,label])=>id===it.id&&label===it.title&&label!=='补货助手')?related[it.id]||[]:[])];
      it.altKeys=labels.flatMap(label=>aliases[label]||[label]).map(clean);
      it.wordKey??=clean(it.words);
      it.keys=[it.titleKey,clean(it.title),...it.altKeys,it.wordKey,clean(title(it.group==='event'?it.hint:it.words,category))].join(' ');
    }
  }
  index();
  document.addEventListener('atlas:translated',()=>{index();if(dialog.open)render()});
  const topics={'split-title':'score',finder:'power',explore:'islands',weekly:'week',styles:'styles','map-rewards':'shards',draw:'types',
    encounter:'encounters',spawn:'encounters',rating:'ranking',strength:'ranking',team:'team',box:'site-box',calendar:'events',
    shop:'shop',dex:'evolution',kitchen:'stock',experience:'experience','xp-plan-panel':'experience',learn:'start'};
  const lesson=get('search-lesson');
  lesson.onclick=()=>dialog.close();
  let scope='all', shown=24, matches=[];
  const btn=(label,fn,cls)=>{
    const b=document.createElement('button');
    b.type='button'; b.className=cls; b.textContent=label; b.onclick=fn;
    return b;
  };
  for(const [id,label] of Object.entries(filters)){
    const b=btn(label,()=>{scope=id;render();},'search-scope');
    b.dataset.scope=id;
    scopes.append(b);
  }
  const period=document.createElement('div');
  period.id='search-period';
  period.hidden=true;
  period.dataset.noTranslate='';
  period.innerHTML='<select id="search-window" aria-describedby="search-time-hint"></select>'+
    '<input id="search-day" type="date" aria-describedby="search-time-hint" hidden><small id="search-time-hint"></small>';
  scopes.after(period);
  const times=get('search-window'),day=get('search-day'),tip=get('search-time-hint');
  const spans={all:'不限时段',now:'此刻进行中',week:'未来七天内',day:'指定研究日'};
  for(const key of Object.keys(spans))times.add(new Option('',key));
  times.onchange=()=>{if(times.value==='day'&&!day.value)day.value=camp.dates().daily;render()};
  day.oninput=()=>render();
  const live=(x,now)=>x&&!x.forecast&&x.hasEnd&&x.confirmed<=now&&now<x.until;
  let now,timer,byDay;
  function timeFilter(){
    clearTimeout(timer);
    period.hidden=scope!=='event';
    now=Date.now();
    if(period.hidden)return;
    times.setAttribute('aria-label',tr('搜索时段'));
    for(const opt of times.options)opt.textContent=tr(spans[opt.value]);
    day.hidden=times.value!=='day';
    day.setAttribute('aria-label',tr('指定研究日'));
    tip.textContent=tr(times.value==='day'||times.value==='week'?'研究日从当地时间 04:00 开始':'显示设备当地时间');
    if(times.value==='day')return day.value?camp.researchWindow(day.value):[];
    if(times.value==='week')return [now,camp.researchWindow(camp.dates().daily,7)[1]];
    if(times.value==='now')return [now,now+1];
  }
  function refresh(){
    if(!dialog.open||document.hidden)return;
    const focused=document.activeElement.closest('.search-hit')?.dataset.event;
    const scroll=list.scrollTop;
    const before=shown;
    render();
    while(shown<before&&shown<matches.length)more(false);
    if(focused)(list.querySelector('[data-event="'+focused+'"]')||times).focus({preventScroll:true});
    list.scrollTop=scroll;
  }
  dialog.addEventListener('close',()=>clearTimeout(timer));
  document.addEventListener('visibilitychange',()=>{if(scope==='event'&&!document.hidden)refresh()});
  function eventCaption(x){
    const start=(x.hasStart?timeFmt:dateFmt).format(x.from);
    const end=(x.hasEnd?timeFmt:dateFmt).format(x.until-1);
    const when=start===end?start:start+' – '+end;
    return (!byDay&&live(x,now)?tr('进行中')+' · ':'')+tr(x.label)+' · '+when;
  }
  function render(){
    const range=timeFilter();
    const raw=input.value.normalize('NFKC').trim();
    const id=topics[document.body.dataset.tool]||'start';
    const entry=articles.find(([key])=>key===id);
    get('search-quick').hidden=!!raw||scope!=='all';
    if(entry){
      lesson.href='#learn?topic='+id;
      lesson.dataset.noTranslate='';
      const text=(entry[1][window.AtlasLocale?.lang]||entry[1]['zh-Hans'])[0];
      lesson.textContent=(window.AtlasLocale?.lang==='zh-Hant'?window.AtlasLocale.t(text):text)+' ↗';
    }
    const dateQuery=(scope==='all'||scope==='event')&&raw.match(/^(20\d\d)[-/.](\d{1,2})[-/.](\d{1,2})(?:\s|$)/);
    let queryDay;
    if(dateQuery){
      const [,y,m,d]=dateQuery;
      const iso=y+'-'+m.padStart(2,'0')+'-'+d.padStart(2,'0');
      if(camp.iso(camp.shift(iso,0))===iso)queryDay=camp.researchWindow(iso);
    }
    byDay=!!queryDay||(!period.hidden&&times.value==='day');
    const parts=(queryDay?raw.slice(dateQuery[0].length):raw).split(/\s+/).map(clean).filter(Boolean);
    const term=parts.join('');
    // A year can match the calendar, while an explicit # always means a dex number.
    const dexNo=(scope==='all'||scope==='dex')&&(/^#\s*\d+$/.test(raw)||/^\d{1,3}$/.test(raw)||/^0\d+$/.test(raw));
    const available=entries.filter(e=>{
      if(scope!=='all'&&e.group!==scope)return false;
      const x=e.timed;
      if(queryDay&&(!x||x.from>=queryDay[1]||x.until<=queryDay[0]))return false;
      if(!range)return true;
      return !!x&&x.from<range[1]&&x.until>range[0]&&(times.value!=='now'||live(x,now));
    });
    const rank=e=>e.titleKey===term||e.altKeys.includes(term)?0:e.titleKey.startsWith(term)?1:e.titleKey.includes(term)?2:e.group==='event'?4:3;
    matches=term?available.filter(e=>(dexNo||/^\d{4,}$/.test(raw))&&e.number===Number(term) ||
      !dexNo && parts.every(k=>e.keys.includes(k))):
      available.filter(e=>queryDay||scope!=='all'||e.group==='tool');
    // A specific item must be present as a phrase. "Poké" in a Pokémon
    // name and "Biscuit" in another item's name are not a Poké Biscuit.
    if(term&&stockNames.has(term))matches=matches.filter(e=>e.group!=='event'||e.keys.includes(term));
    if(scope==='event'||queryDay){
      // Live deadlines first. Untimed shop items stay discoverable before
      // distant projections and archived sales.
      const group=x=>byDay?Number(!!x.forecast):!x?2:live(x,now)?0:x.until<=now?4:x.forecast?3:1;
      const order=x=>byDay?x.until:!x?0:x.until<=now?-x.until:live(x,now)?x.until:x.from;
      matches.sort((a,b)=>(term?rank(a)-rank(b):0)||group(a.timed)-group(b.timed)||order(a.timed)-order(b.timed));
      let boundary=+camp.dates().next;
      for(const {timed:x} of entries)if(x){
        if(x.confirmed>now)boundary=Math.min(boundary,x.confirmed);
        if(x.until>now)boundary=Math.min(boundary,x.until);
      }
      timer=setTimeout(refresh,boundary-now+50);
    }else if(term)matches.sort((a,b)=>rank(a)-rank(b));
    for(const b of scopes.children)b.setAttribute('aria-pressed',String(scope===b.dataset.scope));
    list.replaceChildren();
    list.scrollTop=0;
    shown=0;
    if(!matches.length){
      count.textContent='没有匹配结果';
      const msg=document.createElement('p');
      msg.className='search-empty';
      if(range){
        msg.dataset.noTranslate='';
        msg.textContent=tr(!day.hidden&&!day.value?'请选择研究日期':'时间筛选只显示有日程的活动和商品。');
        list.append(msg,btn(tr('清除时间筛选'),()=>{times.value='all';render();times.focus()},'search-more'));
        return;
      }
      msg.textContent=scope==='all'?'试试图鉴编号、简称，或用空格分开关键词。':'试试在全部分类中搜索。';
      list.append(msg);
      list.append(btn(scope==='all'?'清空搜索':'查看全部分类',()=>{
        if(scope==='all')input.value='';
        scope='all';render();input.focus();
      },'search-more'));
      return;
    }
    count.textContent=!raw && scope==='all'?'常用工具':matches.length+' 条结果';
    more();
  }
  function more(focus=true){
    const prev=shown;
    list.querySelector('.search-more')?.remove();
    const frag=document.createDocumentFragment();
    for (const item of matches.slice(prev,prev+24)) {
      const row=document.createElement('div');
      row.className='search-row';
      const open=btn('',()=>{dialog.close();item.action();},'search-hit');
      if(item.image){
        const img=new Image(38,38);
        img.loading='lazy';img.decoding='async';img.src = item.image;
        img.alt='';
        open.append(img);
      }
      const copy=document.createElement('span');
      const caption=document.createElement('small');
      if(item.timed){
        open.dataset.event=item.timed.id;
        caption.dataset.noTranslate='';
        caption.textContent=eventCaption(item.timed);
        if(!byDay&&live(item.timed,now))caption.classList.add('search-live');
      }else caption.textContent=item.hint;
      const label=document.createElement('span');
      label.dataset.noTranslate='';
      label.textContent=item.display;
      copy.append(label);
      if(item.group!=='tool')copy.append(caption);
      open.append(copy);
      row.append(open);
      if(item.rate){
        const rate=btn('评级',()=>{dialog.close();item.rate()},'search-rate');
        rate.setAttribute('aria-label','评级'+item.title);
        row.append(rate);
      }
      frag.append(row);
      shown++;
    }
    list.append(frag);
    if(shown<matches.length)list.append(btn('查看更多（还有 '+(matches.length-shown)+' 条）',more,'search-more'));
    if(prev&&focus)list.children[prev].querySelector('button').focus();
  }
  function open(){
    input.value='';scope='all';times.value='all';day.value='';
    document.dispatchEvent(new Event('atlas:search-open'));
    render();
    dialog.showModal();input.focus();
  }
  get('all-search').addEventListener('click',open);
  get('search-close').addEventListener('click',()=>dialog.close());
  dialog.addEventListener('click',e=>{
    if(e.target!==dialog)return;
    const r=dialog.getBoundingClientRect();
    if(e.clientX<r.left||e.clientX>r.right||e.clientY<r.top||e.clientY>r.bottom)dialog.close();
  });
  input.addEventListener('input',render);
  document.addEventListener('keydown',e=>{
    if(e.isComposing)return;
    if((e.ctrlKey||e.metaKey)&&e.key.toLowerCase()==='k'&&!document.querySelector('dialog[open]')){
      e.preventDefault();open();return;
    }
    if(!dialog.open||period.contains(e.target))return;
    if(e.key==='Enter'&&e.target===input){e.preventDefault();list.querySelector('.search-hit')?.click();return;}
    if(e.key!=='ArrowDown'&&e.key!=='ArrowUp')return;
    e.preventDefault();
    const items=[input,...list.querySelectorAll('.search-hit,.search-more')];
    const idx=Math.max(0,items.indexOf(document.activeElement));
    items[(idx+(e.key==='ArrowDown'?1:-1)+items.length)%items.length].focus();
  });
})();
