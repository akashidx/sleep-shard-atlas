// Single-night draw and conditional expectations use the same research pool.
// Only presentation, individual samples and the biscuit budget live here.
(() => {
  'use strict';
  const sleeps = ['浅浅入眠','安然入眠','深深入眠','无特征'];
  const bonus = [[1,'平时'],[1.1,'活动'],[1.3,'活动'],[1.5,'好眠日'],[2,'满月日'],[2.5,'满月周三'],[3,'满月周二'],[4,'满月周一']];
  const biscuits = [['宝可',1,5],['超级',3,3],['高级',5,1],['奖励＋',4,1],['大师',Infinity,0]];
  const pick = (list,rng) => list[Math.floor(rng()*list.length)];
  const limit = (x,min,max) => Math.min(max,Math.max(min,x));
  const integer = (value,min,max) => limit(Math.round(Number(String(value).normalize('NFKC').replace(/[,\s]/g,'')) || 0),min,max);
  const times = 4000;
  const num = (x,decimals=0) => Number.isFinite(x) ? x.toLocaleString('en-US',{maximumFractionDigits:decimals}) : '—';
  const percent = x => !Number.isFinite(x) ? '—' : x>0 && x<.0001 ? '<0.01%' : num(100*x,2)+'%';
  function timeLabel(score) {
    const m = Math.round(score * 510 / 100);
    return (m>=60?Math.floor(m/60)+' 小时 ':'') + (m%60 ? m%60+' 分钟' : '');
  }
  function sampleIndividual(p,engine,goldLocks,rng=Math.random) {
    const pool = engine.subskills.filter(s=>s.id && s.weight>0);
    const subskills = engine.levels.map((_,i)=>{
      const eligible = i < goldLocks ? pool.filter(s=>s.rarity==='金') : pool;
      let w = rng()*eligible.reduce((a,s)=>a+s.weight,0);
      const s = eligible.find(s=>(w-=s.weight)<0) || eligible[eligible.length-1];
      pool.splice(pool.indexOf(s),1);
      return s.id;
    });
    const nature = pick(engine.naturesFor(p).filter(n=>n.id!=='neutral'),rng).id;
    const slots = engine.foodLevels.map(lv=>Math.floor(rng()*(p.ingredients[lv]?.length || 1)));
    return {nature,subskills,slots,goldLocks};
  }
  function slotsAt(starts,power) {
    return 2 + starts.filter(t=>power>=t).length;
  }
  function scoreChoices(starts,strength,multiplier) {
    // Score 18 and above is the typical 90 min nap. Keep the reference
    // calculator's lower scores available for checking special cases.
    const count = s=>slotsAt(starts,Math.floor(strength*s*multiplier+1e-6));
    const points=[];
    for(let s=18;s<=100;s++) if(s===18 || s===100 || count(s)!==count(s-1)) points.push([s,count(s)]);
    // Prefer a longer night on ties. Also expose the largest nap that
    // retains the full night's slot count, even for sub-18 demonstration scores.
    let split=18;
    for(let s=19;s<=50;s++) if(count(s)+count(100-s)>count(split)+count(100-split)) split=s;
    const keepNight = strength ? 100-Math.ceil(starts[count(100)-3]/(strength*multiplier)-1e-10) : 100;
    return {points,split,total:count(split)+count(100-split),keepNight};
  }
  function rewardOptions(raw) {
    const rate=(value,max=100)=>Number.isFinite(value)?limit(value,0,max):1;
    const previousCount=integer(raw.previousCount,0,10);
    return {previousCount,shardMultiplier:rate(raw.shardMultiplier),expMultiplier:rate(raw.expMultiplier),
      candyMultiplier:rate(raw.candyMultiplier,150),itemId:previousCount?0:raw.itemId,
      itemRates:previousCount?undefined:raw.itemRates,itemOverrides:previousCount?undefined:raw.itemOverrides};
  }
  function appearanceOptions(raw,holiday) {
    const event=raw.newYear;
    const festive=!event && holiday && [1,10001].includes(raw.map) && [2,3].includes(raw.holiday);
    const boosts={},base=rewardOptions(raw);
    if(festive) for(const [key,rate] of [['small',4],['mid',6],['large',9]]) {
      for(const id of holiday[key] || []) boosts[id]=rate;
    }
    if(event){
      Object.assign(boosts,event.boosts);
      base.shardMultiplier=Math.max(base.shardMultiplier,event.shards);
      if(!base.previousCount){
        base.itemId=event.itemId;
        base.candyMultiplier=Math.max(base.candyMultiplier,event.candy);
      }
    }
    return {map:raw.map,score:raw.score,strength:raw.strength,sleep:raw.sleep,
      multiplier:event?Math.max(raw.multiplier,event.power):raw.multiplier,
      mixed:!!(event||raw.mixed) && raw.sleep!==sleeps[3],profile:raw.profile || 'rice',asOf:raw.asOf,
      boosts:{...boosts,...raw.boosts},include:festive?holiday.include.slice():(raw.include || []).slice(),exclude:(raw.exclude || []).slice(),
      ...base,camp:!base.previousCount && !!raw.camp,incense:raw.incense||undefined,
      luck:!!raw.luck,focus:!!raw.focus,
      shardMultiplier:(festive?raw.holiday:base.shardMultiplier)*(raw.luck?2:1),
      expMultiplier:base.expMultiplier*(raw.focus?2:1)};
  }
  const incenseCount=o=>Number(!!o.incense)+Number(!!o.luck)+Number(!!o.focus);
  function expectationOptions(opts) {
    // The original no-incense comparison excludes the extra camp slot.
    // With incense this instead prices the complete requested session.
    return {...opts,model:'mc',samples:times,details:true,camp:!!opts.camp && incenseCount(opts)>0 && !opts.previousCount};
  }
  const rewardKeys=['shards','exp','candy','items'];
  function settle(r,o,reduced=false) {
    const rate=reduced ? .5 : 1;
    return {...r,reduced,shards:r.shards*rate*o.shardMultiplier,exp:r.exp*rate*o.expMultiplier,
      candy:(reduced?1:r.candy)*o.candyMultiplier,items:o.previousCount?0:r.items};
  }
  function settleDraw(result,o) {
    const rows=result.rows.map((row,i)=>settle(row,o,o.previousCount+i>=10));
    const out={...result,rows};
    for(const key of rewardKeys)out[key]=rows.reduce((n,r)=>n+r[key],0);
    return out;
  }
  async function expectations(o,engine,checkpoint) {
    const options=expectationOptions(o);
    if(!o.previousCount || o.previousCount+engine.pool(options).count<=10) {
      const result=engine.evaluate(options);
      return {...settle(result,o),byStyle:result.byStyle.map(r=>settle(r,o)),byPokemon:result.byPokemon.map(r=>settle(r,o))};
    }
    // Species-level averages lose the draw order. When a nap crosses the
    // daily cap, price each encounter before grouping the same 4,000 trials.
    const species=new Map(),styles=new Map();
    const out={power:0,usage:0,shards:0,exp:0,candy:0,items:0};
    function record(list,key,r,night) {
      let a=list.get(key);
      if(!a) {
        a={id:r.id,name:r.name,sleep:r.sleep,style:r.style,star:r.star,serial:r.serial,index:r.index,
          count:0,chance:0,shards:0,exp:0,candy:0,items:0,night:-1};
        list.set(key,a);
      }
      if(a.night!==night){a.night=night;a.chance++;}
      a.count++;
      for(const k of rewardKeys)a[k]+=r[k];
    }
    function average(list) {
      return [...list.values()].map(a=>{
        delete a.night;
        for(const k of [...rewardKeys,'count','chance'])a[k]/=times;
        return a;
      });
    }
    const trial={...options,details:false};
    for(let i=0;i<times;i++) {
      if(i && i%500===0 && checkpoint && !await checkpoint(i))return null;
      const result=engine.draw(trial);
      out.power=result.power;
      out.usage+=result.usage;
      result.rows.forEach((row,j)=>{
        const r=settle(row,o,o.previousCount+j>=10);
        for(const k of rewardKeys)out[k]+=r[k];
        record(species,r.id,r,i);
        record(styles,r.index,r,i);
      });
    }
    for(const k of [...rewardKeys,'usage'])out[k]/=times;
    return {...out,byStyle:average(styles),byPokemon:average(species)};
  }
  function sampleSession(rows,lookup,settings,rng=Math.random) {
    const members=rows.map(row=>{
      const shiny=settings.canShine?.(lookup(row.id))!==false && rng()<settings.shiny/100;
      const hungry=shiny || row.kind==='camp' || rng()<settings.hunger/100;
      return {id:row.id,shiny,hungry,meals:0,full:false,got:false,goal:lookup(row.id).friendship};
    });
    return {members,stock:settings.stock.slice(),selected:0};
  }
  // Friendship progress follows the species across draws. Fullness only
  // applies to one visitor. All counters are transient, separate from the box.
  function feed(session,friendship,type,fullRate,rng=Math.random) {
    const m=session.members[session.selected];
    if(!m || m.got || m.full || !session.stock[type])return null;
    const old=friendship.get(m.id) || 0;
    const base=biscuits[type][1];
    const gain=Math.min(m.goal-old,m.shiny?Infinity:base*(m.hungry?3:1));
    session.stock[type]--;
    m.hungry=false;m.meals++;
    m.got=old+gain>=m.goal;
    m.full=!m.got && m.meals>=2 && rng()<fullRate/100;
    friendship.set(m.id,m.got?0:old+gain);
    return {gain,got:m.got,full:m.full,shiny:m.shiny};
  }
  if(typeof module==='object' && module.exports)module.exports={sleeps,biscuits,integer,timeLabel,sampleIndividual,slotsAt,scoreChoices,appearanceOptions,incenseCount,expectationOptions,settleDraw,expectations,sampleSession,feed};
  if(typeof document==='undefined')return;

  const root=document.getElementById('draw');
  if(!root || root.dataset.drawReady)return;
  const R=window.AtlasResearch, data=window.AtlasStyles, evalEngine=window.AtlasEval;
  if(!R || !data || !evalEngine || !window.AtlasDex) {
    root.textContent='抽取数据加载失败，请刷新后重试。';
    return;
  }
  root.dataset.drawReady='1';
  const dex=new Map(window.AtlasDex.map(p=>[Number(p.id),p]));
  const holiday=window.AtlasResearchData?.holiday;
  const {seasonPreset,seasonSettings}=window.AtlasSeries;
  const newYearLabels={11:'新年 2027 · 第一周',12:'新年 2027 · 1 月 1 日',13:'新年 2027 · 1 月 2、3 日',14:'新年 2027 · 第二周'};
  const art=window.AtlasArt;
  const get=key=>root.querySelector('#draw-'+key);
  const esc=x=>String(x??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
  const img=(url,alt='')=>url?`<img loading="lazy" decoding="async" src="${esc(url)}" alt="${esc(alt)}">`:'';
  const photo=id=>img(art?.pokemon?.[id] || art?.pokemon?.[dex.get(id)?.number]);
  const opt=(id,name)=>`<option value="${esc(id)}">${esc(name)}</option>`;
  const optionList = ids=>[...ids].map(id=>opt(id,`${dex.get(id)?.name || data.pokemon[id]?.[0]} · #${id}`)).join('');
  const allSpecies = [...new Set(data.styles.map(r=>r[0]))].sort((a,b)=>a-b);
  const button=(name,label,attr='')=>`<button type="button" data-draw="${name}" ${attr}>${label}</button>`;
  const toggle=(id,label)=>`<label class="dr-toggle"><input id="draw-${id}" type="checkbox">${label}</label>`;
  const incenseToggle=(id,name,icon,effect)=>`<label class="dr-toggle dr-scent" for="draw-${id}">
    ${img('./assets/shop/item-'+icon+'.webp')}<span>${name}熏香<small>${effect} ×2</small></span>
    <input id="draw-${id}" type="checkbox"></label>`;
  const stat=(label,value)=>`<span>${label}<strong>${value}</strong></span>`;
  const marker=(id,d)=>`<svg aria-hidden="true" viewBox="0 0 24 24" class="dr-${id}"><path d="${d}" fill="none" stroke="currentColor" stroke-linecap="round" stroke-linejoin="round" stroke-width="1.9"/></svg>`;
  const moon=marker('moon','M21 13a9 9 0 0 1-10-10 9 9 0 1 0 10 10ZM18 2v6m-3-3h6');
  const rolls=marker('dice','M6 3H18Q21 3 21 6V18Q21 21 18 21H6Q3 21 3 18V6Q3 3 6 3ZM8 8h.1m3.9 4h.1m3.9 4h.1');
  const chart=marker('chart','M3 3v17h18M8 15v-4m5 4V5m5 10V8');
  const settingsIcon=marker('sliders','M3 7h5m4 0h9M3 17h9m4 0h5M8 7a2 2 0 1 0 4 0 2 2 0 1 0-4 0m4 10a2 2 0 1 0 4 0 2 2 0 1 0-4 0');
  const back=marker('reset','M3 5v6h6M4 10a8.5 8.5 0 1 1 .8 6');
  const book=marker('book','M5 3H20v18H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2Zm-2 16a2 2 0 0 1 2-2h15M8 8h7m-7 4h4');
  const stairs=marker('stairs','M3 21V15h6V9h6V3h6v18Z');
  const down=marker('down','m6 9 6 6 6-6');
  const right=marker('right','m9 6 6 6-6 6');
  const starIcon=marker('star','m12 3 2.8 5.8 6.4.9-4.6 4.5 1.1 6.3-5.7-3-5.7 3 1.1-6.3-4.6-4.5 6.4-.9Z');
  const search=marker('search','M17 10a7 7 0 1 0-14 0 7 7 0 0 0 14 0Zm-2 5 6 6');
  const gems=marker('gem','M3 9l4-5h10l4 5-9 11L3 9Zm0 0h18M9 9l3 11 3-11-3-5Z');
  const candyIcon=marker('candy','M17 12a5 5 0 1 0-10 0 5 5 0 0 0 10 0Zm-9 3-6 1 2 2-1 3 3-1 2 2 1-6m7-7 6-1-2-2 1-3-3 1-2-2-1 6M9 9l6 6');
  const pie=marker('pie','M10 3a9 9 0 1 0 11 11H10V3Zm4 0v7h7a8 8 0 0 0-7-7Z');
  const settingsActions=()=>`<div class="dr-actions">${button('roll',rolls+'抽取睡姿','class="dr-primary"')}${button('mc',chart+'模拟 4,000 晚')}</div>`;
  const types=['','一般','火','水','电','草','冰','格斗','毒','地面','飞行','超能力','虫','岩石','幽灵','龙','恶','钢','妖精'];
  const typeAssets=['','normal','fire','water','electric','grass','ice','fighting','poison','ground','flying','psychic','bug','rock','ghost','dragon','dark','steel','fairy'];
  root.innerHTML=`
    <div class="dr-workspace">
    <div class="dr-sheet" id="draw-settings" role="region" aria-label="抽取设置" tabindex="-1">
      <div class="dr-head">
        <h2>${settingsIcon}抽取设置</h2>
        ${button('reset',back+'重置','aria-label="恢复默认"')}${button('jump','看结果'+down)}
      </div>
      <div class="dr-settings">
        <div class="dr-main">
          <div class="dr-fields">
            <label>研究岛屿<select id="draw-map">${Object.entries(data.islands).map(([id,island])=>opt(id,island.name)).join('')}</select></label>
            <label>级别<select id="draw-rank"></select></label>
            <label>卡比兽能量<input id="draw-strength" type="text" inputmode="numeric" maxlength="15" autocomplete="off"></label>
            <label>睡意之力倍率<select id="draw-multiplier">${bonus.map(([x,n])=>opt(x,`${n} ×${x}`)).join('')}</select></label>
          </div>
          <div class="dr-strip"><b>睡眠类型</b>${toggle('mixed','活动混池 70%')}</div>
          <div id="draw-sleep" role="group" aria-label="睡眠类型">${sleeps.map((s,i)=>button('sleep',`${s}<small></small>`,`data-i="${i}"`)).join('')}</div>
          <div class="dr-score">
            <label for="draw-score">睡眠分数</label>
            <input id="draw-range" type="range" min="1" max="100" aria-label="调整睡眠分数">
            ${button('minus','−','aria-label="减少一分"')}<input id="draw-score" type="number" inputmode="numeric" min="1" max="100">${button('plus','+','aria-label="增加一分"')}
          </div>
          <div id="draw-steps" class="dr-chips"></div>
        </div>
        <div class="dr-preview">
          <div class="dr-banner">${img(art?.ui?.snorlax)}<span id="draw-match"></span><div><strong id="draw-power"></strong> 睡意之力</div><p id="draw-quota"></p></div>
          ${settingsActions()}
          <p id="draw-forecast"></p>
        </div>
      </div>
      <div class="dr-aroma" role="group" aria-label="研究熏香">
        <div class="dr-aroma-label"><b>研究熏香</b><span id="draw-occupied"></span></div>
        <label class="dr-picker"><img id="draw-vessel" src="./assets/shop/vessel-normal.png" alt="">宝可梦熏香
          <select id="draw-incense" aria-describedby="draw-incense-info">${opt(0,'不使用')}</select>
        </label>
        ${incenseToggle('luck','幸运',2,'梦之碎片')+incenseToggle('focus','专注',1,'研究 EXP')}
        <p id="draw-incense-info" aria-live="polite"></p>
      </div>
      <div class="dr-more">
        <label>副技能<select id="draw-lock">${['不锁金','锁 1 金','锁 2 金','锁 3 金'].map((n,i)=>opt(i,n)).join('')}</select></label>
        ${toggle('camp','露营券 +1')+toggle('field','地图模式')+toggle('shiny','闪率 UP')}
      </div>
      <div class="dr-source" id="draw-season" hidden><span></span>${button('season','应用今日活动')}</div>
      <div class="dr-source" id="draw-source" hidden><span></span>${button('unlink','恢复独立抽取')}</div>
      <details id="draw-advanced"><summary>${starIcon}活动与模拟设置 <span id="draw-settings-note"></span>${down}</summary>
        <div class="dr-options">
          <div>
            <label>活动预设<select id="draw-holiday">${opt(0,'常规研究')+Object.entries(newYearLabels).map(([v,label])=>opt(v,label)).join('')+opt(2,'佳节 2026 · 碎片 ×2')+opt(3,'佳节 2026 · 碎片 ×3')}</select></label>
            <p id="draw-event"></p>
            <div class="dr-add">
              <label>自定出现权重<select id="draw-boost-id"></select></label>
              <label>倍率<input type="number" min="1" max="99" step="0.1" id="draw-boost-rate" value="4"></label>
              ${button('boost','添加')}
            </div>
            <div id="draw-boosts" class="dr-chips"></div>
            <p>同种的自定倍率会覆盖预设。混池时，部分名额限定当前睡型，其余从全睡型抽取。</p>
          </div>
          <div>
            <div class="dr-probs">${[['base','常规闪率',0.2],['up','UP 闪率',2],['hunger','贪吃率',10],['full','吃饱率',50]].map(([id,n,v])=>`<label>${n} %<input type="number" id="draw-${id}" min="0" max="100" step="0.1" value="${v}"></label>`).join('')}</div>
            <p>这些概率为可调的演示值，不代表游戏实际概率。闪光、贪吃、好友点与背包仅用于本页，不影响抽取和收益。</p>
            <div class="dr-stock">${biscuits.map(([n,_,qty],i)=>`<label>${n}<input type="number" min="0" max="99" value="${qty}" inputmode="numeric" id="draw-stock-${i}"></label>`).join('')}</div>
            <p>每晚模拟沙布雷数量。未满的好友点会保留到下一次抽取，刷新页面或恢复默认可清空模拟记录。</p>
          </div>
        </div>
      </details>
    </div>
    <div id="draw-output" class="dr-sheet" role="region" aria-label="研究结果" tabindex="-1">
      <div class="dr-sky"><div><h2>${moon}研究结果</h2><div id="draw-lead"></div><p id="draw-context"></p></div>
        ${button('roll',rolls+'抽取睡姿','id="draw-now" class="dr-now"')}
        ${button('edit',settingsIcon+'调整设置')}
      </div>
      <div class="dr-toolbar" role="group" aria-label="研究结果">
        ${button('show',rolls+'抽取结果','data-view="roll"')+button('show',chart+'期望详情','data-view="mc"')+button('show',book+'已解锁睡姿','data-view="pool"')+button('show',stairs+'只数门槛','data-view="limits"')}
      </div>
      <p id="draw-notice" role="status"></p>
      <div id="draw-body"></div>
    </div>
    </div>
    <details id="draw-notes" class="dr-sheet"><summary>${book}抽取方法和模拟范围${down}</summary>
      <p>卡比兽能量决定岛屿级别。睡意之力约为能量 × 睡眠分数 × 选定倍率，决定基础只数与可用预算。已解锁表示达到级别，实际抽取仍受睡姿费用、睡眠类型、剩余预算与特殊限制影响。</p>
      <p>分睡快捷键按两觉各至少 18 分，在基础只数最多的组合中优先较长的第二觉。「保二睡」保留第二觉满分时的只数，可能低于游戏的最低记录时长。两种快捷键都只套用第一觉分数。</p>
      <p>按本页的抽取模型逐只取样，末位另行判定。宝可梦熏香和首觉露营券各增加一只，不扣除基础名额的睡意之力。非本岛、需要活动条件或尚未核实的熏香可作假设试算。</p>
      <p>按<a href="https://www.pokemonsleep.net/zh/news/343431343030363832353337323837363832/" target="_blank" rel="noopener">官方 3.8.0 规则</a>，每次研究最多放三种熏香，同类不可重复，宝可梦熏香限一种。幸运熏香将梦之碎片翻倍，专注熏香将研究 EXP 翻倍。两者可与活动倍率相乘，均不改变睡意之力和糖果。好眠日倍率请在睡意之力倍率中选择。</p>
      <p>只要设置了任一种熏香，期望就会计入本觉熏香及勾选的首觉露营券。未设置熏香时，期望沿用宝睡计算器的基础名额，不计露营券。单次抽取始终按所选条件结算。</p>
      <p>期望按 4,000 晚随机模拟，未抽中不等于不可能出现。平均只数包含同晚重复遇到的宝可梦，出现率表示一晚至少遇到一次的比例。未发现睡姿加成及未公开的特殊权重可能带来误差。</p>
      <p>个体在可选性格中等概率抽取。梦幻和达克莱伊只取无修正性格。各档食材等概率，副技能按本站权重不重复抽取。锁金仅限定前几个副技能。演示不模拟传说宝可梦首次结交的固定个体。</p>
      <p>地图模式可测算沙布雷消耗，贪吃的第一块按三倍计，闪光或大师沙布雷直接补满。每只从第二块起判定吃饱，不模拟随机暴击。同种共享未满的好友点，已结交后从零开始。</p>
    </details>`;

  const friendship=new Map();
  let selectedSleep=3, boosts={}, pool, opts, rows, draw, mc, run=0, pending=false, session;
  let mode='pool', filters={}, stats={}, preset=null;
  let incenseInfo=new Map();
  const lookup = id=>dex.get(Number(id));
  const levels = ()=>data.islands[get('map').value].levels;
  const tab = view=>root.querySelector('[data-view="'+view+'"]');
  const setScore = score=>{get('range').value=get('score').value=integer(score,1,100);};
  const readScore = ()=>integer(get('score').value,1,100);
  const setStrength = n=>{get('strength').value=num(integer(n,0,1000000000));};
  const readStrength = ()=>integer(get('strength').value,0,1000000000);
  const rate = key=>limit(Number(get(key).value)||0,0,100);
  const valueOf = key=>Number(get(key).value);
  const on = key=>get(key).checked;
  const rankLabel = ()=>`${data.islands[opts.map].name} · ${pool.rank} · ${opts.sleep}`;
  const setNotice = note=>{get('notice').textContent=note;};
  function setupMap() {
    preset=null;
    get('rank').innerHTML=levels().map(([key,strength],i)=>opt(i,`${key} · ${num(strength)}`)).join('');
    const eligible=!!holiday && [1,10001].includes(valueOf('map'));
    for(const option of get('holiday').options){
      if([2,3].includes(+option.value))option.disabled=!eligible;
    }
    if(!eligible&&[2,3].includes(valueOf('holiday')))get('holiday').value='0';
    boosts={};
  }
  function available(r) {
    const date=window.AtlasResearchData.released?.[r.id];
    return (!r.extra || opts.include.includes(r.id)) && !opts.exclude.includes(r.id) &&
      !(opts.asOf && date && Date.parse(date)>Date.parse(opts.asOf));
  }
  function renderSeason(){
    const code=valueOf('holiday'),today=seasonPreset(),active=!!newYearLabels[code];
    const panel=get('season');
    panel.hidden=!!preset||(!today&&!active);
    if(panel.hidden)return;
    const title=panel.querySelector('span');
    title.textContent=newYearLabels[active?code:today];
    if(active){
      title.append(' · 睡意之力 ×'+opts.multiplier+' · '+(code===14?'梦之碎片 ×1.5':'首睡糖果 ×1.5'));
    }
    panel.querySelector('button').textContent=active?'恢复常规研究':'应用今日活动';
  }
  document.addEventListener('atlas:camp-day',renderSeason);
  function setupActivity() {
    const unlocked = new Set(pool.rows.filter(available).map(r=>r.id));
    const choices = get('boost-id');
    choices.innerHTML=optionList(allSpecies.filter(id=>unlocked.has(id)));
    for(const id of Object.keys(boosts))if(!unlocked.has(+id))delete boosts[id];
    const names=ids=>ids.map(id=>esc(lookup(id)?.name)).filter(Boolean).join('、');
    if(newYearLabels[valueOf('holiday')]){
      const ids=Object.keys(seasonSettings(valueOf('holiday'),opts.map,'rice').boosts).filter(id=>unlocked.has(+id));
      get('event').innerHTML='<span>美梦币只计首睡，按本岛睡姿掉落表估算。小幅提升按相对权重 ×4 模拟。</span>'+
        (ids.length?'<br>'+names(ids):'');
      return;
    }
    get('event').innerHTML=preset ? '沿用研究分析条件。'+(preset.include.length?'添加 '+names(preset.include)+'。':'')+
      (preset.exclude.length?'排除 '+names(preset.exclude)+'。':'') : !valueOf('holiday') ? '佳节 2026 预设限萌绿之岛及其 EX。12 月 25 日、27 日为三倍碎片，其他活动日为两倍。' :
      [['small','小幅 ×4'],['mid','中幅 ×6'],['large','大幅 ×9']].map(([key,text])=>
        `<b>${text}</b> ${holiday[key].filter(id=>unlocked.has(id)).map(id=>esc(lookup(id)?.name)).join('、')}`).join('<br>');
  }
  function setupIncense() {
    const species=get('incense'),selected=species.value;
    incenseInfo=new Map((R.incenses?.(opts)||[]).map(r=>[Number(r.id),r]));
    const groups={regular:[],event:[],other:[],unknown:[]};
    const labels={regular:'本岛可用',event:'需确认活动条件',other:'非本岛 · 假设试算',unknown:'未核实 · 假设试算'};
    for(const id of allSpecies) {
      const meta=incenseInfo.get(id);
      const group=meta?.available?'regular':meta?.status==='event'?'event':meta?.status==='other'?'other':'unknown';
      groups[group].push(id);
    }
    species.innerHTML=opt(0,'不使用')+Object.entries(groups).map(([key,ids])=>ids.length?
      `<optgroup label="${labels[key]}（${ids.length}）">${optionList(ids)}</optgroup>`:'').join('');
    species.value=selected || '0';
  }
  function forecastLabel() {
    if(!incenseCount(opts))return '未设熏香，期望不计露营券。';
    const extra=[opts.incense?lookup(opts.incense).name+'熏香':'',opts.luck?'幸运熏香':'',opts.focus?'专注熏香':'',opts.camp?'露营券':''].filter(Boolean);
    return '期望已计入'+extra.join('、')+'。';
  }
  function showIncense() {
    const count=incenseCount(opts);
    get('occupied').textContent=count+' / 3';
    get('forecast').textContent=forecastLabel();
    const type=typeAssets[types.indexOf(lookup(opts.incense)?.type)]||'normal';
    const vessel='./assets/shop/vessel-'+type+'.png';
    if(get('vessel').getAttribute('src')!==vessel)get('vessel').src=vessel;
    const meta=incenseInfo.get(opts.incense),label=meta?.available?'本岛可用':
      meta?.status==='event'?'需确认活动条件，仅供试算':meta?.status==='other'?'非本岛熏香，仅供试算':'可用性未核实，仅供试算';
    get('incense-info').textContent=opts.incense?meta?.note||label:'';
    get('incense-info').classList.toggle('dr-caution',!!opts.incense&&!meta?.available);
  }
  function refresh(changed) {
    run++; mc=draw=session=null;
    busy(false);
    const newYear=seasonSettings(valueOf('holiday'),valueOf('map'),'rice');
    const mixed=get('mixed');
    if(newYear&&mixed.dataset.manual===undefined)mixed.dataset.manual=String(mixed.checked);
    if(!newYear&&mixed.dataset.manual!==undefined){
      mixed.checked=mixed.dataset.manual==='true';
      delete mixed.dataset.manual;
    }
    mixed.disabled=selectedSleep===3||!!newYear;
    if(mixed.disabled)mixed.checked=selectedSleep!==3;
    get('camp').disabled=!!preset?.previousCount;
    if(get('camp').disabled)get('camp').checked=false;
    const raw={
      ...preset,
      map:valueOf('map'),score:readScore(),strength:readStrength(),sleep:sleeps[selectedSleep],multiplier:valueOf('multiplier'),
      mixed:on('mixed'),camp:on('camp'),incense:valueOf('incense'),luck:on('luck'),focus:on('focus'),boosts,holiday:valueOf('holiday'),newYear
    };
    opts=appearanceOptions(raw,holiday);
    pool=R.pool(opts);
    if(changed==='map' || changed==='holiday' || changed==='preset') {
      setupActivity();
      setupIncense();
      opts=appearanceOptions(raw,holiday);
      pool=R.pool(opts);
    }
    showIncense();
    rows=pool.rows.filter(r=>r.unlock<=raw.strength && available(r));
    get('rank').value=String(levels().filter(([,n])=>n<=raw.strength).length-1);
    get('range').value=raw.score;
    root.querySelector('[data-draw="minus"]').disabled=raw.score<=1;
    root.querySelector('[data-draw="plus"]').disabled=raw.score>=100;
    [...get('sleep').children].forEach((el,i)=>{
      const count=i===3?rows.length:rows.filter(r=>r.sleep===sleeps[i]).length;
      el.setAttribute('aria-pressed',String(i===selectedSleep));
      el.querySelector('small').textContent=count+' 种睡姿';
    });
    const {points,split,total,keepNight}=scoreChoices(pool.starts,raw.strength,opts.multiplier);
    get('steps').innerHTML=points.map(([n,t])=>button('score',`${n} 分 · ${t} 只`,`data-i="${n}" aria-pressed="${n===raw.score}"`)).join('')
      +(opts.previousCount?'':button('score',`分睡 ${split}+${100-split} 分 · ${total} 只`,`data-i="${split}" title="套用第一觉分数，仅抽取第一觉"`))
      +(!opts.previousCount && keepNight>0 && keepNight<100 && keepNight!==split ? button('score',`保二睡 ${keepNight}+${100-keepNight} 分`,`data-i="${keepNight}" title="保留满分时的第二觉基础只数，套用第一觉分数"`):'');
    get('match').textContent=pool.rank+'  ·  '+raw.score+' 分  /  '+timeLabel(raw.score);
    get('power').textContent=num(pool.power);
    const extras=Number(raw.camp)+Number(!!raw.incense);
    const next=pool.starts[pool.slots-2];
    get('quota').textContent=`基础 ${pool.slots} 只`+(extras?` ＋ 额外 ${extras} 只`:'')+
      (next?` · 下档还差 ${num(next-pool.power)}`:' · 已达基础上限');
    get('boosts').innerHTML=Object.entries(boosts).map(([id,v])=>
      button('remove',`${esc(lookup(id).name)} ×${v}　×`,`data-i="${id}" aria-label="移除${esc(lookup(id).name)}的加成"`)).join('');
    renderSeason();
    get('settings-note').textContent=[newYear?'新年 2027':raw.holiday?'佳节 2026 ×'+raw.holiday:'',Object.keys(boosts).length?`自定 ${Object.keys(boosts).length} 种`:'',on('shiny')?'闪光模拟 '+rate('up')+'%':''].filter(Boolean).join(' · ');
    get('source').hidden=!preset;
    get('holiday').options[0].textContent=preset?'沿用研究分析':'常规研究';
    bonus.forEach(([x,n],i)=>{
      const label=preset && x===preset.multiplier?'研究分析':n;
      get('multiplier').options[i].textContent=label+' ×'+x;
    });
    if(preset)get('source').querySelector('span').textContent=[
      '来自研究分析',opts.previousCount?'第二觉，首觉固定 '+opts.previousCount+' 只':'首觉',
      opts.asOf,opts.shardMultiplier!==1?'碎片 ×'+num(opts.shardMultiplier,3):'',
      opts.expMultiplier!==1?'EXP ×'+num(opts.expMultiplier,3):'',
      opts.candyMultiplier!==1?'糖果 ×'+num(opts.candyMultiplier,3):'',itemLabel()
    ].filter(Boolean).join(' · ');
    setNotice('');
    show(mode==='limits'?'limits':'pool');
  }
  function reset() {
    stats={nights:0,seen:0,shiny:0,caught:0,caughtShiny:0};
    friendship.clear();
    for(const el of root.querySelectorAll('input,select')){
      if(el.type==='checkbox')el.checked=false;
      else if(el.tagName==='SELECT')el.selectedIndex=0;
      else el.value=el.defaultValue;
    }
    delete get('mixed').dataset.manual;
    selectedSleep=3;mode='pool';
    get('advanced').open=false;
    for(const el of [...get('multiplier').options].slice(bonus.length))el.remove();
    setStrength(100000);setScore(100);setupMap();refresh('map');
  }
  function busy(state) {
    pending=state;
    for(const b of root.querySelectorAll('[data-draw="roll"],[data-draw="mc"],[data-view="roll"],[data-view="mc"]')) b.disabled=state;
    get('body').setAttribute('aria-busy',String(state));
  }
  function calculate(view,focus) {
    if(pending)return;
    setNotice(view==='mc'?'正在模拟 4,000 晚…':'正在抽取…');
    busy(true);
    const token=++run;
    const finish=async()=>{
      if(run!==token)return;
      try {
        if(view==='mc') {
          const sample=await expectations(opts,R,async n=>{
            setNotice('正在模拟 '+num(n)+' / 4,000 晚…');
            await new Promise(resolve=>setTimeout(resolve,0));
            return run===token;
          });
          if(run!==token)return;
          mc=sample;
        } else {
          const result=R.draw(opts);
          if(!result.rows.length)throw Error('暂无符合条件的睡姿');
          const settings={stock:biscuits.map((_,i)=>integer(get('stock-'+i).value,0,99)),hunger:rate('hunger'),shiny:rate(on('shiny')?'up':'base'),canShine:evalEngine.canShine};
          session=sampleSession(result.rows,lookup,settings);
          draw=settleDraw(result,opts);
          draw.rows.forEach((row,i)=>{row.individual={...sampleIndividual(lookup(row.id),evalEngine,valueOf('lock')),shiny:session.members[i].shiny};});
          stats.nights++;stats.seen+=draw.rows.length;stats.shiny+=session.members.filter(m=>m.shiny).length;
        }
        busy(false);
        show(view);
        if(focus) {
          get('output').focus({preventScroll:true});
          get('output').scrollIntoView({block:'start'});
        }
      } catch(error) {
        busy(false);
        setNotice('未能完成本次计算。请检查研究条件后重试。');
        console.error('抽取睡姿',error);
      }
    };
    if(view==='mc')requestAnimationFrame(()=>setTimeout(finish,0));else finish();
  }
  function itemLabel() {
    if(opts.itemId)return window.AtlasResearchData.itemNames?.[opts.itemId] || '活动研究物品';
    return opts.itemRates?.some(Boolean) || Object.keys(opts.itemOverrides || {}).length?'自定义研究物品':'';
  }
  function resultStats(result,average=false) {
    const name=itemLabel(),n=average?2:3;
    const timesLabel=(label,v)=>label+(v!==1?' ×'+num(v,3):'');
    return `<div class="dr-totals">
      ${stat(gems+timesLabel('梦之碎片',opts.shardMultiplier),num(result.shards,n))}
      ${stat(book+timesLabel('研究 EXP',opts.expMultiplier),num(result.exp,n))}
      ${stat(candyIcon+timesLabel('糖果',opts.candyMultiplier),num(result.candy,n))}
      ${stat(pie+'睡意之力利用率',result.power?percent(result.usage):'—')}
      ${name?`<div class="dr-research-item">${esc(name)} <b>× ${num(result.items,n)}</b></div>`:''}
    </div>${opts.incense&&!incenseInfo.get(opts.incense)?.available?`<p class="dr-caution">${esc(lookup(opts.incense).name)}熏香 · ${esc(window.AtlasLocale?.source?.(get('incense-info'))??get('incense-info').textContent)}</p>`:''}
      ${opts.previousCount?`<p class="dr-nap">第二觉单独收益 · 首觉已抽 ${opts.previousCount} 只。全天第 11 只起，碎片和研究 EXP 减半，基础糖果为 1 颗。第二觉不掉落活动研究物品。</p>`:''}`;
  }
  // SPO serials identify a style globally. Display the species-local
  // reference number (Ditto has several distinct four-star poses).
  const serial=r=>r.id===132 && r.star===4 ? ({371:4,322:5,324:6,323:7,623:9,327:10,326:11,325:12,858:13})[r.serial] : r.star;
  const description = r=>`<span class="dr-style"><b>${r.star}★</b> ${esc(r.style)}${serial(r)?' · '+esc(serial(r))+' 号':''}</span>`;
  const figure=r=>`<span class="dr-face" data-sleep="${sleeps.indexOf(r.sleep)}">${photo(r.id)}<span>${esc(r.name)}<small>${esc(r.sleep)}</small></span></span>`;
  const items=(r,per=1)=>`<div class="dr-values">${stat('碎片',num(r.shards/per,3))}${stat('EXP',num(r.exp/per,3))}${stat('糖果',num(r.candy/per,3))}${
    itemLabel()?`<small>研究物品 × ${num(r.items/per,3)}</small>`:''}</div>`;
  function specimen(r) {
    const p=lookup(r.id), sample=r.individual;
    const nature=evalEngine.natures.find(n=>n.id===sample.nature);
    const foods=evalEngine.foodLevels.map((lv,i)=>{
      const ingredient=p.ingredients[lv]?.[sample.slots[i]];
      if(!ingredient)return '';
      const [id,count]=ingredient;
      return `<span>Lv.${lv} ${img(art?.food?.[id],window.KitchenData?.foods[id])} ×${count}</span>`;
    }).join('');
    return `<div class="dr-spec">
      <div class="dr-traits"><b>${esc(p.name)} · ${esc(p.specialty)}型</b>${img(art?.berry?.[types.indexOf(p.type)],p.fruit)} ${esc(p.fruit)}<span>主技能　${esc(p.skill)}</span></div>
      <div class="dr-traits">${foods}</div>
      <div class="dr-skills">${sample.subskills.map((id,i)=>{
        const skill=evalEngine.subskills.find(s=>s.id===id);
        return `<span data-rarity="${skill.rarity}"><small>Lv.${evalEngine.levels[i]}</small>${esc(skill.name)}</span>`;
      }).join('')}</div>
      <div class="dr-nature"><span>性格　<b>${esc(nature.name)}</b>　${esc(nature.description)}</span>
      ${button('rating',starIcon+'带入个体评级'+right,`data-i="${draw.rows.indexOf(r)}"`)}</div>
    </div>`;
  }
  function renderDraw() {
    const kind={normal:'',last:'末位',camp:'露营券',incense:'熏香'};
    const lines=draw.rows.map((r,i)=>`<div class="dr-visitor">
      <span class="dr-number">${opts.previousCount+i+1}</span>
      ${figure(r)}
      <div class="dr-pose">${description(r)}<small>
        ${session.members[i].shiny?'<b>✦ 闪光</b> ':''}${r.reduced?'<b>奖励折减</b> ':''}${kind[r.kind] || ''} ${r.fallback?'保底 ':''}
        ${['camp','incense'].includes(r.kind)?'额外名额':`消耗 ${num(r.before-r.after)} · 剩余 ${num(r.after)}`}
      </small></div>
      ${items(r)}
      ${button('spec','个体'+down,`data-i="${i}" aria-controls="draw-spec-${i}" aria-label="第 ${opts.previousCount+i+1} 只${esc(r.name)}的个体" aria-expanded="false"`)}
      <div id="draw-spec-${i}" class="dr-full" hidden></div>
    </div>`).join('');
    get('body').innerHTML=`<div class="dr-sub"><b>本次收益</b>
      ${button('roll',rolls+'再抽一晚','class="dr-primary"')}</div>
      ${resultStats(draw)}<p id="draw-history"></p>
      <div id="draw-board" ${on('field')?'':'hidden'}></div>
      ${lines}`;
    renderBoard();
  }
  function renderBoard() {
    get('history').textContent=`抽取晚数 ${stats.nights} · 相遇总数 ${stats.seen} · 闪光总数 ${stats.shiny}`+
      (on('field') || stats.caught ? ` · 结交总数 ${stats.caught} · 其中闪光 ${stats.caughtShiny}`:'');
    if(!on('field'))return;
    const selected=session.members[session.selected],rows=draw.rows;
    const progress=m=>m.got?m.goal:friendship.get(m.id)||0;
    get('board').innerHTML=`
      <div class="dr-map" style="--dr-columns:${rows.length<=5?rows.length:Math.ceil(rows.length/2)}">
        ${session.members.map((m,i)=>button('pick',
          `${photo(m.id)}<b>${opts.previousCount+i+1}. ${esc(rows[i].name)}</b>
          <small>${rows[i].star}★ ${esc(rows[i].style)}</small>
          <progress max="${m.goal}" value="${progress(m)}"></progress>
          <span>${m.shiny?'✦ ':''}${m.got?'已结交':m.full?'已吃饱':m.hungry?'贪吃 ':''} ${progress(m)}/${m.goal}</span>`,
          `data-i="${i}" aria-pressed="${i===session.selected}"`)).join('')}
      </div>
      <div class="dr-snacks">
        <b>${opts.previousCount+session.selected+1}. ${esc(rows[session.selected].name)} · 好友点 ${progress(selected)}/${selected.goal}</b>
        <p>选择上方目标，再点沙布雷估算消耗。贪吃首块三倍，闪光一块补满。</p>
        <div>${biscuits.map(([name,points],i)=>button('feed',`${name} ×${session.stock[i]}<small>${points===Infinity?'补满':'+'+points+' 点'}</small>`,
          `data-i="${i}" ${!session.stock[i]||selected.got||selected.full?'disabled':''}`)).join('')}</div>
        <p id="draw-fed" role="status"></p>
      </div>`;
  }

  const clean=x=>String(x).normalize('NFKC').replace(/\s/g,'').toLowerCase();
  const matches=(row,q)=>{
    if(!q)return true;
    const p=lookup(row.id),t=window.AtlasLocale?.t;
    if(/^(?:#|0)\d+$/.test(q))return +(p?.number??row.id)===+q.replace(/^#/,'');
    return [row.name,row.id,row.style,p?.number,p?.traditional,p?.english,t?.(row.name),row.style&&t?.(row.style)]
      .some(s=>s&&clean(s).includes(q));
  };
  function applyFilters() {
    const q=clean(get('query').value), s=get('filter').value;
    if(mode==='pool') {
      const grade=valueOf('stars');
      const affordable=on('affordable');
      filters.matches=rows.filter(r=>(!affordable || r.affordable) && (!s || r.sleep===s) && (!grade || r.star===grade) && matches(r,q)).sort((a,b)=>
        b.unlock-a.unlock || a.id-b.id || a.star-b.star);
    } else {
      const key=get('sort').value;
      filters.matches=mc.byPokemon.filter(r=>(!s || r.sleep===s) &&
        (matches(r,q) || filters.groups.get(r.id)?.some(entry=>matches(entry,q)))).sort((a,b)=>b[key]-a[key] || a.id-b.id);
    }
    filters.limit=20;
    get('list').replaceChildren();
    appendRows(0);
  }
  function appendRows(start) {
    const visible=filters.matches.slice(start,filters.limit);
    get('list').insertAdjacentHTML('beforeend',visible.map((r,i)=>{
      if(mode==='pool')return `<div class="dr-unlock">${figure(r)}
        <div class="dr-pose">${description(r)}<small>${esc(r.rank)} · ${num(r.unlock)} 能量${r.extra?' · 活动限定':''}</small></div>
        <span class="dr-cost${r.affordable?'':' dr-over'}">${num(r.cost)}<small>${r.affordable?'所需睡意之力':'睡意之力不足'}</small></span>
        ${items(settle(r,opts))}
      </div>`;
      const styles=filters.groups.get(r.id) || [];
      return `<details class="dr-expect">
        <summary>
          <span class="dr-number">${i+start+1}</span>${figure(r)}
          <div class="dr-expect-values">
            ${stat('平均只数',num(r.count,5))}
            ${stat('出现率',percent(r.chance))}
            ${stat('平均糖果',num(r.candy,3))}
            ${stat('抽中次数',num(r.count*times))}
          </div>
        </summary>
        ${styles.map(s=>`<div class="dr-breakdown">${description(s)}
            <div>${stat('抽中次数',num(s.count*times))}${stat('出现率',percent(s.chance))}${stat('平均只数',num(s.count,5))}</div>
            ${items(s,s.count)}
          </div>`).join('')}
      </details>`;
    }).join(''));
    get('more').hidden=filters.limit>=filters.matches.length;
    get('count').textContent=filters.matches.length?(mode==='pool'?'睡姿种数':'宝可梦种数')+' · '+filters.matches.length:'没有匹配项，试试其他条件';
  }
  function renderList() {
    const expected=mode==='mc';
    filters={groups:new Map()};
    if(expected)for(const r of mc.byStyle){
      if(!filters.groups.has(r.id))filters.groups.set(r.id,[]);
      filters.groups.get(r.id).push(r);
    }
    get('body').innerHTML=`
      <div class="dr-sub"><b>${expected?'每晚平均收益':'睡姿清单'}</b>
        ${expected?button('mc',chart+'重新模拟','class="dr-primary"'):toggle('affordable','仅显示预算内')}
      </div>
      ${expected?resultStats(mc,true):''}
      <p>${expected?
        esc(forecastLabel())+' 展开宝可梦可查各睡姿的出现率和单只平均奖励。':
        '按解锁级别从高到低排列。'+(opts.previousCount?'单只奖励为折减前数值。':'')}</p>
      <div class="dr-filter">
        <div class="dr-searchbox">${search}<input type="search" id="draw-query" aria-label="筛选宝可梦或睡姿" placeholder="宝可梦、编号或睡姿"></div>
        <select id="draw-filter" aria-label="按睡眠类型筛选">${opt('','睡眠类型不限')+sleeps.slice(0,3).map(s=>opt(s,s)).join('')}</select>
        ${expected?
          `<select id="draw-sort" aria-label="期望排序">${opt('count','按平均只数')+opt('chance','按出现率')+opt('candy','按平均糖果')}</select>`:
          `<select id="draw-stars" aria-label="按星级筛选">${opt('0','全部星级')+[1,2,3,4].map(i=>opt(i,i+' 星')).join('')}</select>`}
        <span id="draw-count" role="status"></span>
      </div><div id="draw-list"></div>${button('more','继续显示'+down,'id="draw-more"')}`;
    if(!expected && !opts.mixed && opts.sleep!==sleeps[3])get('filter').value=opts.sleep;
    applyFilters();
  }
  function renderLimits() {
    get('body').innerHTML=`<div class="dr-sub"><b>基础名额门槛</b>${opts.score} 分 × ${opts.multiplier}</div>
      <p>选择起始能量即可套用，熏香和露营券的额外名额另计。</p>
      <div class="dr-thresholds">${pool.starts.map((n,i)=>{
        const next=pool.starts[i+1];
        const need=Math.ceil(n/opts.score/opts.multiplier);
        return `<div ${pool.slots===i+3?'aria-current="true"':''}>
          <b>${i+3} 只</b>
          <span>${num(n)}${next?' – '+num(next-1):' 以上'}<small>睡意之力</small></span>
          ${button('limit',`${num(need)} 能量`+right,`data-i="${need}" title="套用起始能量"`)}
        </div>`;
      }).join('')}</div>`;
  }
  function show(view) {
    mode=view;
    const [amount,label]=mode==='roll'?[draw.rows.length,'只宝可梦']:mode==='mc'?[times,'晚平均收益']:
      mode==='limits'?[pool.slots,'只基础名额']:[rows.length,'种睡姿已解锁'];
    get('lead').innerHTML='<strong>'+num(amount)+'</strong>'+label;
    get('context').textContent=rankLabel()+' · '+opts.score+' 分';
    get('now').dataset.draw=mode==='mc'?'mc':'roll';
    get('now').innerHTML=mode==='mc'?chart+'重新模拟':rolls+(mode==='roll'?'再抽一晚':'抽取睡姿');
    for(const k of ['roll','mc','pool','limits'])tab(k).setAttribute('aria-pressed',String(mode===k));
    setNotice('');
    if(mode==='roll')renderDraw();
    else if(mode==='limits')renderLimits();
    else renderList();
  }
  root.addEventListener('click',e=>{
    const b=e.target.closest('button[data-draw]');
    if(!b || b.disabled || !root.contains(b))return;
    const {draw:task,view}=b.dataset,i=+b.dataset.i;
    if(task==='jump' || task==='edit'){
      const panel=get(task==='jump'?'output':'settings');
      panel.focus({preventScroll:true});
      panel.scrollIntoView({block:'start',behavior:'instant'});
      return;
    }
    if(task==='show') {
      if(view==='roll' && !draw || view==='mc' && !mc)calculate(view,false);
      else {run++;busy(false);show(view);}
      return;
    }
    if(task==='roll'||task==='mc')return calculate(task,!!b.closest('.dr-actions'));
    if(task==='reset')return reset();
    if(task==='season'){
      get('holiday').value=newYearLabels[valueOf('holiday')]?'0':String(seasonPreset());
      refresh('holiday');
      return;
    }
    if(task==='unlink'){
      get('mixed').checked=false;
      setupMap();refresh('map');
      return;
    }
    if(task==='pick'||task==='feed'){
      let result;
      if(task==='pick')session.selected=i;
      else result=feed(session,friendship,i,rate('full'));
      if(result?.got){stats.caught++;if(result.shiny)stats.caughtShiny++;}
      renderBoard();
      if(result)get('fed').textContent=`好友点 +${result.gain}`+(result.got?'，已结交':result.full?'，已吃饱':'');
      const target=get('board').querySelector('[data-draw="'+task+'"][data-i="'+i+'"]:enabled') || get('board').querySelector('[aria-pressed="true"]');
      target?.focus({preventScroll:true});
      return;
    }
    if(task==='spec'){
      const el=get('spec-'+i);
      if(!el.childElementCount)el.innerHTML=specimen(draw.rows[i]);
      el.hidden=!el.hidden;
      b.setAttribute('aria-expanded',String(!el.hidden));
      return;
    }
    if(task==='rating'){
      const r=draw.rows[i];
      window.visitRating?.(String(r.id),r.individual);
      return;
    }
    if(task==='more'){
      const prev=filters.limit;
      filters.limit+=40;
      appendRows(prev);
      return;
    }
    if(task==='boost'){
      const id=valueOf('boost-id'), value=limit(valueOf('boost-rate'),1,99);
      if(!id)return;
      boosts[id]=Math.round(value*10)/10;
      get('boost-rate').value=boosts[id];
    } else if(task==='remove')delete boosts[i];
    else if(task==='sleep')selectedSleep=i;
    else if(task==='limit')setStrength(i);
    else if(task==='score')setScore(i);
    else if(task==='minus'||task==='plus')setScore(readScore()+(task==='minus'?-1:1));
    else return;
    refresh(task);
  });
  root.addEventListener('input',e=>{
    const k=e.target.id.slice(5);
    if(k==='query')return applyFilters();
    if(k==='range')setScore(e.target.value);
    else if(!['strength','score'].includes(k))return;
    refresh(k);
  });
  root.addEventListener('change',e=>{
    const k=e.target.id.slice(5);
    if(['filter','sort','stars','affordable'].includes(k))return applyFilters();
    if(['range','query','boost-id'].includes(k))return;
    if(k==='boost-rate'){get(k).value=limit(valueOf(k),1,99);return;}
    if(k==='strength')return setStrength(readStrength());
    if(k==='score')return setScore(readScore());
    if(k==='field'){
      if(mode==='roll') {
        get('board').hidden=!on('field');
        renderBoard();
      }
      return;
    }
    if(k==='rank')setStrength(levels()[valueOf('rank')][1]);
    if(k==='map')setupMap();
    if(k==='holiday' && preset){preset=null;boosts={};}
    if(k.startsWith('stock-'))get(k).value=integer(get(k).value,0,99);
    if(['base','up','hunger','full'].includes(k))get(k).value=rate(k);
    refresh(k);
  });
  // Used by the analysis page after the route and data have finished loading.
  window.AtlasDrawPreset=(input={})=>{
    const map=Number(input.map);
    if(!data.islands[map])return false;
    get('map').value=String(map);
    get('holiday').value='0';
    setupMap();
    const valid=value=>Array.isArray(value)?value.map(Number).filter(id=>allSpecies.includes(id)):[];
    preset={profile:['rice','reference'].includes(input.profile)?input.profile:'atlas',
      asOf:input.asOf && Number.isFinite(Date.parse(input.asOf)) ? input.asOf : undefined,
      include:valid(input.include),exclude:valid(input.exclude),
      ...rewardOptions(input)};
    for(const [id,weight] of Object.entries(input.boosts || {})) {
      if(allSpecies.includes(Number(id)) && Number.isFinite(+weight) && +weight>0)boosts[+id]=Math.min(+weight,10000);
    }
    const m=limit(+input.multiplier || 1,.01,100);
    preset.multiplier=m;
    get('multiplier').innerHTML=bonus.map(([x,n])=>opt(x,n+' ×'+x)).join('')+
      (bonus.some(([x])=>x===m)?'':opt(m,'自定 ×'+m));
    get('multiplier').value=String(m);
    get('camp').checked=!!input.camp;
    get('incense').value=allSpecies.includes(+input.incense)?String(+input.incense):'0';
    get('luck').checked=!!input.luck;
    get('focus').checked=!!input.focus;
    setStrength(input.strength || 0);
    setScore(input.score || 100);
    selectedSleep=sleeps.includes(input.sleep)?sleeps.indexOf(input.sleep):3;
    delete get('mixed').dataset.manual;
    get('mixed').checked=!!input.mixed;
    refresh('preset');
    calculate('roll',false);
    // The router restores scroll and focus on its first animation frame.
    const token=run;
    if(draw)requestAnimationFrame(()=>requestAnimationFrame(()=>{
      if(token!==run || !root.getClientRects().length)return;
      get('output').focus({preventScroll:true});
      get('output').scrollIntoView({block:'start',behavior:'instant'});
    }));
    return !!draw;
  };
  reset();
})();
