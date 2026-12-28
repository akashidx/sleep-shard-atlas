(() => {
  'use strict';
  // Compare the same build twice without ranking it or touching its saved state.
  function mintTrial(E,mon,options) {
    const before=E.evaluate(mon,options);
    if (!before.valid) return {status:'missing'};
    const c=before.config,nature=E.natureFor(mon,c.nature);
    const speed=E.speedTable(mon,c).map(row=>row.map(cell=>({
      ...cell,delta:cell.seconds-before.partyInterval
    })));
    const context={before,nature,speed};
    if (E.neutralOnly(mon)) return {...context,status:'unsupported'};
    if (!nature.up) return {...context,status:c.nature==='neutral'?'unset':'neutral'};
    const after=E.evaluate(mon,{...c,nature:'neutral'});
    if (!after.valid) return {status:'missing'};
    const target=before.metricKey;
    const keys=[...new Set([target,'total','berryEnergy','foodCount','skills'])].filter(k=>E.metricAvailable(k,c));
    if (keys.some(k=>![before[k],after[k]].every(Number.isFinite))) return {status:'missing'};
    const rows=keys.map(key=>{
      const rate=key.endsWith('Rate');
      const digits=key==='total'||key.endsWith('Energy')||key==='carry'?0:2;
      // Compare at the precision shown so display rounding never flips a recommendation.
      const unit=10**digits,a=Math.round(before[key]*unit),b=Math.round(after[key]*unit);
      return {key,rate,digits,from:a/unit,to:b/unit,delta:(b-a)/unit};
    });
    const change=rows[0].delta;
    const status=change===0?'same':change<0?'loss':rows.some(row=>row.delta<0)?'mixed':'gain';
    return {...context,after,rows,status};
  }
  // Compare branches against the same investment. A temporary cap on a
  // previewed form does not mean the player chose maximum skill investment.
  function evolutionPreview(E,mon,c) {
    const caughtAt=E.defaultConfig(mon).evolutions-c.evolutions;
    const base=Math.max(1,c.skillLevel-c.evolutions);
    const maxed=c.skillLevel>=E.skillCap(mon,c.skillId);
    return target=>{
      const evolutions=Math.max(0,E.defaultConfig(target).evolutions-caughtAt);
      const cap=E.skillCap(target,c.skillId);
      return {evolutions,skillLevel:maxed?cap:Math.min(cap,base+evolutions)};
    };
  }
  if (typeof document==='undefined'&&typeof module==='object'&&module.exports) {
    module.exports={mintTrial,evolutionPreview};
    return;
  }
  const root = document.getElementById('rating');
  if (!root) return;
  const get = key => root.querySelector('#rt-' + key);
  const engine = window.AtlasEval, dex = window.AtlasDex, art = window.AtlasArt;
  if (!engine || !dex || !art) {
    root.textContent = '评级数据未加载，请刷新后重试。';
    return;
  }
  const byId = new Map(dex.map(p => [String(p.id), p]));
  const foods = window.KitchenData?.foods || {};
  const types = ['','一般','火','水','电','草','冰','格斗','毒','地面','飞行','超能力','虫','岩石','幽灵','龙','恶','钢','妖精'];
  const sub = new Map(engine.subskills.map(s => [s.id, s]));
  const foodLevels = [1,30,60], steps = [25,30,50,60,70,80];
  const key = 'atlas-rating-v1';
  const code = p => '#' + String(p.number).padStart(3, '0');
  const num = (n, digits=1) => Number.isFinite(n) ? n.toLocaleString('zh-CN',{maximumFractionDigits:digits}) : '—';
  const norm = s => String(s).normalize('NFKC').toLowerCase().replace(/[\s#·()]/g,'');
  const img = (src, alt='') => src ? '<img loading="lazy" decoding="async" alt="' + alt + '" src="' + src + '">' : '';
  const portrait = p => img(art.pokemon[p.id] || art.pokemon[p.number]);
  const foodImg = id => img(art.food[id]);
  const berry = p => img(art.berry[types.indexOf(p.type)]);
  const pressed = yes => ' aria-pressed="' + !!yes + '"';
  const btn = (kind,id,label,on) => '<button type="button" data-'+kind+'="'+id+'"'+(on===undefined?'':pressed(on))+'>'+label+'</button>';
  // Small line icons share the app's stroke weight. All meaning stays in
  // the visible labels and native controls, independent of the artwork.
  const paths={
    adjust:'M3 6h5m4 0h9M3 18h9m4 0h5M3 12h12m4 0h2M8 4h4v4H8zM12 16h4v4h-4zM15 10h4v4h-4z',
    undo:'M4 4v6h6M4 10a8 8 0 1 1 1.4 7',
    spark:'M10 3c-.8 5.8-2.2 7.2-8 8 5.8.8 7.2 2.2 8 8 .8-5.8 2.2-7.2 8-8-5.8-.8-7.2-2.2-8-8ZM19 2v5m-2.5-2.5h5M19 16v5m-2.5-2.5h5',
    box:'M3 9l3-5h12l3 5v10H3ZM3 9h18M9 13h6',
    copy:'M8 8h12v13H8zM4 16V3h11',
    badge:'M18 9a6 6 0 1 1-12 0 6 6 0 0 1 12 0ZM8 14 6 21l6-2.8L18 21l-2-7M10 9l1.5 1.5L14 8',
    bolt:'M14 2 4 14h7l-1 8 10-13h-7Z',
    chart:'M4 19V9h4v10m2 0V4h4v15m2 0v-6h4v6M3 20h18',
    layers:'m12 3 10 5-10 5L2 8Zm-10 9 10 5 10-5M2 16l10 5 10-5',
    level:'m4 12 8-7 8 7M4 19l8-7 8 7',
    clock:'M21 12a9 9 0 1 1-18 0 9 9 0 1 1 18 0Zm-9-5v5l3 2',
    fruit:'M13 8c-3-2-9-1-9 4 0 4 2 9 6 9l2-1 2 1c4 0 6-5 6-9 0-4-4-6-8-4M12 8c0-4 2-6 6-6-1 4-3 5-6 6ZM9 3l3 5',
    leaf:'M4 18C-1 6 13 5 20 3c1 11-1 19-13 16m-4 2 12-11',
    time:'M4 5h16M4 19h16M6 5c0 4 2 5 6 7-4 3-6 3-6 7m12-14c0 4-2 5-6 7 4 3 6 3 6 7',
    bag:'M9 6V4c0-2 6-2 6 0v2M4 19v-7a8 6 0 0 1 16 0v7q0 2-2 2H6q-2 0-2-2ZM8 21v-6h8v6M10 10h4',
    info:'M21 12a9 9 0 1 1-18 0 9 9 0 1 1 18 0Zm-9-1v5m0-9v.5',
    rhythm:'M3 13h4l3-9 4 16 3-9 2 2h2',
    grid:'M4 4h6v6H4zM14 4h6v6h-6zM4 14h6v6H4zM14 14h6v6h-6z',
    team:'M14 8a4 4 0 1 1-8 0 4 4 0 1 1 8 0ZM3 20v-1q0-5 7-5t7 5v1M17 5q6 3 0 6m1.5 3q3 1 3 5',
    sun:'M17 12a5 5 0 1 1-10 0 5 5 0 1 1 10 0ZM12 2v2m0 16v2M2 12h2m16 0h2M5 5l1.5 1.5m11 11L19 19M5 19l1.5-1.5m11-11L19 5',
    week:'M4 5h16v15H4zM8 3v4m8-4v4M4 10h16m-12 5h3',
    compass:'M21 12a9 9 0 1 1-18 0 9 9 0 1 1 18 0Zm-5-4-2.5 5.5L8 16l2.5-5.5Z',
    up:'m5 15 7-7 7 7',
    down:'m5 9 7 7 7-7'
  };
  const glyph=name=>'<svg class="rt-icon rt-i-'+name+'" aria-hidden="true" focusable="false" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-linecap="round" stroke-linejoin="round" stroke-width="1.85"><path d="'+paths[name]+'"/></svg>';
  const mark=(el,name)=>el?.insertAdjacentHTML('afterbegin',glyph(name));
  function presentEditor(){
    const form=root.querySelector('.rt-form');
    const group=key=>get(key).closest('.rt-section');
    const helpers=root.querySelector('.rs-helper-row');
    // Group the actual build together before the shared day assumptions.
    helpers.closest('.rt-conditions').before(group('subskills'),group('food'));
    helpers.insertAdjacentHTML('beforebegin','<h4 class="rt-routine">'+glyph('clock')+'帮忙与收取</h4>');
    mark(form.querySelector('.rt-top h3'),'adjust');
    mark(get('reset'),'undo');
    mark(get('copy'),'copy');
    mark(get('title'),'compass');
    mark(form.querySelector('label[for="rt-level"]'),'level');
    get('nature').closest('.rt-row').insertAdjacentHTML('afterend',
      '<div class="rt-row rt-nature rt-current-skill">'+
      '<div><label for="rt-skill-level">当前主技能等级</label>'+
      '<small id="rt-skill-note" aria-live="polite"></small></div>'+
      '<select id="rt-skill-level" name="atlas-rt-skill-level" aria-describedby="rt-skill-note"></select></div>');
    mark(group('subskills').querySelector('h4'),'spark');
    mark(group('food').querySelector('h4'),'leaf');
    mark(form.querySelector('#rs-quick summary'),'grid');
  }
  function presentResults(results){
    const parts=[['.gv-verdict','判定','badge'],['#sr-matrix','排名','chart'],['.rt-output','产能','bolt']];
    const bar=document.createElement('div');
    bar.className='rt-report-nav';
    bar.innerHTML='<h3>'+glyph('layers')+'分析结果</h3>';
    for(const [selector,name,icon] of parts){
      const card=results.querySelector(selector);
      card.tabIndex=-1;
      const button=document.createElement('button');
      button.type='button';
      button.innerHTML=glyph(icon)+name;
      button.onclick=()=>{
        card.focus({preventScroll:true});
        card.scrollIntoView({block:'start'});
      };
      bar.append(button);
    }
    results.prepend(bar);
    const identity=results.querySelector('.gv-why h3');
    identity.innerHTML=glyph('badge')+'毕业判定 <small>'+AtlasGradeView.current.kind+'</small>';
    mark(results.querySelector('#sr-matrix h3'),'chart');
    mark(results.querySelector('.rt-output h3'),'bolt');
    const icons={total:'bolt',berryEnergy:'fruit',foodEnergy:'leaf',skills:'spark',skillEnergy:'bolt',
      skillRate:'rhythm',foodRate:'leaf',foodCount:'leaf',berryCount:'fruit',helps:'clock',effectiveSkillRate:'rhythm',carry:'bag'};
    for(const row of results.querySelectorAll('.gv-row[data-sort]')){
      mark(row.firstElementChild,icons[row.dataset.sort]||'chart');
    }
    for(const detail of results.querySelectorAll('.rt-how')){
      const name=detail.matches('.gv-rules')?'badge':detail.matches('.rt-growth')?'level':detail.matches('.rt-visits')?'clock':'info';
      mark(detail.querySelector('summary'),name);
    }
    const more=results.querySelector('#sr-open-matrix');
    more.innerHTML=glyph('grid')+(AtlasGradeView.expanded?'收起部分指标':'展开全部 12 项')+glyph(AtlasGradeView.expanded?'up':'down');
  }
  const copy = obj => JSON.parse(JSON.stringify(obj));
  const picName = p => portrait(p) + '<span>'+p.name+'</span>';
  const picker = get('picker');
  // Promote these forms only for browsing. Text search keeps the original species order.
  const recentIds = new Set(['9009','7045','7046','872','873']);
  const browse = [...recentIds].map(id=>byId.get(id)).filter(Boolean).concat(dex.filter(m=>!recentIds.has(m.id)));
  const inputFields = [...root.querySelectorAll('[data-key]')];
  let p, config, uid, boundId, specialty = '', saveTimer, previewForm;
  const settings=installRatingSettings(root,patch=>{
    if ('skillLevel' in patch || 'evolutions' in patch) previewForm=null;
    const previous=config.evolutions;
    Object.assign(config,patch);
    // The advanced control sets the base level without sub skill bonuses.
    if ('skillLevel' in patch && !('evolutions' in patch)) {
      config.evolutions=Math.min(previous,config.skillLevel-1);
    }
    update();
    if (config.evolutions<previous && !('evolutions' in patch))
      get('skill-note').textContent+=' · 实际进化次数已调为 '+config.evolutions;
  },glyph);
  presentEditor();
  const snapshot = () => {
    const saved=copy(config);
    delete saved.newYearSkills;
    return {id:String(p.id),config:saved};
  };
  const sameEntry = () => !!uid && p.id===boundId;
  const source = () => engine.ratingDefaults(p);
  const checkedSub = i => engine.levels[i] <= config.level;
  const timer = s => Number.isFinite(s) ? Math.floor(Math.round(s)/60)+'分'+String(Math.round(s)%60).padStart(2,'0')+'秒' : '—';
  get('presets').innerHTML = steps.map(n => btn('level',n,n,false)).join('');
  get('subskills').innerHTML = engine.levels.map((lv,i) =>
    '<div class="rt-sub"><label for="rt-s'+i+'">Lv.'+lv+'</label><select id="rt-s'+i+'" data-sub="'+i+'">'+
      '<option value="">未选择</option>'+engine.subskills.filter(s=>s.id).map(s=>'<option value="'+s.id+'">'+s.name+'</option>').join('')+
    '</select><span></span><div class="rt-sp-value" id="rt-sp-'+lv+'" data-level="'+lv+'"><small>SP</small><b></b></div></div>').join('');
  get('subskills').insertAdjacentHTML('beforebegin',`
    <details id="rt-sp">
      <summary>${glyph('chart')}<span>预估 SP</span><span id="rt-sp-level"></span><strong id="rt-sp-current"></strong></summary>
      <div class="rt-sp-about">
        <div class="rt-sp-parts">
          <div><span>树果</span><b id="rt-sp-berry"></b></div>
          <div><span>食材</span><b id="rt-sp-food"></b></div>
          <div><span>主技能</span><b id="rt-sp-skill"></b></div>
        </div>
        <p>三项相加后四舍五入。空槽按无加成计算。</p>
        <p>保持当前形态、性格、缎带和主技能基础等级，仅计入当时已解锁的食材与副技能。队友、岛屿和活动加成不计入。</p>
        <p id="rt-sp-mew" hidden>梦幻按所选技能与糖果的暂估值计算。</p>
        <a id="rt-sp-source" target="_blank" rel="noopener noreferrer">查看社区估算公式 ↗</a>
      </div>
    </details>`);
  get('subskills').insertAdjacentHTML('afterend','<p class="rt-sp-note">各行显示解锁时的总 SP。Lv.71 起为推演。</p>');
  function spLocale(){
    const lang=window.AtlasLocale?.lang;
    const locale=({'zh-Hans':'zhs','zh-Hant':'zht',ja:'ja'})[lang]||'en';
    get('sp-source').href='https://wiki.pokesleep.com/'+locale+'/sp';
    for(const el of get('subskills').querySelectorAll('.rt-sp-value small'))el.textContent=lang==='en'?'RP':'SP';
  }
  spLocale();
  document.addEventListener('atlas:translated',spLocale);
  function renderSP(){
    const at=level=>window.AtlasSP.at(p,config,level);
    const current=at(config.level);
    get('sp-level').textContent='Lv.'+config.level;
    get('sp-current').textContent=num(current?.total,0);
    for(const key of ['berry','food','skill'])get('sp-'+key).textContent=num(current?.[key],2);
    get('sp-mew').hidden=p.id!=='151';
    for(const [i,level] of engine.levels.entries()){
      const value=level===config.level?current:at(level);
      const slot=get('sp-'+level);
      slot.dataset.skillLevel=value?.skillLevel??'';
      slot.querySelector('b').textContent=num(value?.total,0);
      slot.classList.toggle('is-current',level===config.level);
      get('s'+i).setAttribute('aria-describedby',slot.id);
    }
  }

  get('presets').closest('.rt-row').insertAdjacentHTML('afterend',
    '<input type="range" id="rt-level-dial" min="1" max="100" step="1" aria-label="拖动调节评估等级">');
  root.querySelector('.rt-profile').insertAdjacentHTML('beforeend',
    '<div class="rt-pace-box"><strong>'+glyph('clock')+'帮忙间隔预览</strong>'+
    '<details id="rt-pace"><summary aria-label="查看面板与实际帮忙间隔详情"></summary><div></div></details></div>');
  const dial=get('level-dial');
  // Keep dragging smooth on mobile: commit a comparison only on release.
  const paintDial=()=>dial.style.setProperty('--rt-step',100*(dial.value-1)/99+'%');
  dial.oninput=()=>{get('level').value=dial.value;paintDial();};
  dial.onchange=()=>targetLevel(Number(dial.value));
  get('food').insertAdjacentHTML('afterend',
    '<details id="rt-recipes" class="rt-how"><summary>食材组合对比</summary><div></div></details>');

  get('nature').closest('.rt-row').insertAdjacentHTML('afterend',
    '<details id="rt-mint"><summary>'+glyph('leaf')+'净白薄荷使用建议</summary>'+
    '<div class="rt-mint-body"><div id="rt-mint-result"></div>'+
    '<details id="rt-mint-pace"><summary>'+glyph('clock')+'帮速副技能与性格对照</summary><div></div></details>'+
    '<p class="rt-mint-note"><span>薄荷会同时消除性格的加成与减益。试算不会更改配置或盒子。</span> '+
    '<a target="_blank" rel="noopener noreferrer">官方道具说明</a></p></div></details>');
  const mint=get('mint');
  function mintSource(){
    const pages={
      en:'en/news/323930363034393439313037313133393835/',
      ja:'news/323930363031353131363536383832313737/',
      ko:'ko/news/323930363037343534313539333732323839/'
    };
    const page=pages[window.AtlasLocale?.lang]||'zh/news/323930363038373331333038313633303733/';
    mint.querySelector('a').href='https://www.pokemonsleep.net/'+page;
  }
  mintSource();
  document.addEventListener('atlas:translated',mintSource);
  const mintMessages={
    missing:'基础数据不足，暂时无法比较。',
    unsupported:'本站对该宝可梦固定按无性格修正计算，无需试算薄荷。',
    unset:'请选择实际性格，查看是否值得使用薄荷。',
    neutral:'这个性格没有能力加减，无需使用薄荷。',
    same:'当前指标没有明显变化，建议先保留薄荷。',
    loss:'当前指标会下降，建议保留原性格。',
    mixed:'当前指标会提升，但有其他产出下降，请先权衡。',
    gain:'当前指标会提升，可以考虑使用薄荷。'
  };
  function mintSpeed(trial){
    const pace=get('mint-pace');
    pace.hidden=!trial.speed?.length;
    if (pace.hidden) return;
    const labels=['无','S','M','S + M'];
    const rows=trial.speed.map((cells,i)=>'<tr><th scope="row">'+labels[i]+'</th>'+
      cells.map(({delta,current})=>'<td'+(current?' aria-current="true"':'')+'>'+
      (delta>0?'+':'')+num(delta,0)+'</td>').join('')+'</tr>').join('');
    const columns=trial.speed[0].length===1?['无修正']:['性格 ↓','无修正','性格 ↑'];
    pace.querySelector('div').innerHTML='<table><caption><span>当前队伍间隔</span> · '+num(trial.before.partyInterval,0)+
      ' s</caption><thead><tr><th scope="col">帮速</th>'+columns.map(label=>'<th scope="col">'+label+'</th>').join('')+
      '</tr></thead><tbody>'+rows+'</tbody></table>'+
      '<p>表中为相对当前间隔的秒数差，负数更快。仅假设帮速与性格变化，保留帮手奖励，副技能合计最多缩短 35%。</p>';
  }
  function renderMint(){
    if (!mint.open) return;
    const trial=mintTrial(engine,p,config);
    mintSpeed(trial);
    const {status,rows,before,nature}=trial;
    const result=get('mint-result');
    const advice='<strong class="rt-mint-advice" data-outcome="'+status+'">'+mintMessages[status]+'</strong>';
    if (!rows) {result.innerHTML=advice;return;}
    const period=config.hours===3?'帮手哨':config.hours===168?'每周':'每日';
    const meta='<div class="rt-mint-meta"><span>当前排名指标</span><b>'+engine.judgeOptions[rows[0].key]+
      '</b><small>'+period+'</small></div>';
    const body=rows.map(({key,from,to,delta,digits,rate})=>{
      const unit=rate?'%':'';
      const sign=delta>0?'+':'';
      return '<tr><th scope="row">'+engine.judgeOptions[key]+'</th><td>'+num(from,digits)+unit+
        '</td><td>'+num(to,digits)+unit+'</td><td data-sign="'+Math.sign(delta)+'">'+sign+num(delta,digits)+
        (rate?' <span>百分点</span>':'')+'</td></tr>';
    }).join('');
    const table='<table class="rt-mint-output"><caption>性格修正前后对照</caption>'+
      '<thead><tr><th scope="col">指标</th><th scope="col">当前值</th><th scope="col">使用后</th>'+
      '<th scope="col">变化</th></tr></thead><tbody>'+body+'</tbody></table>';
    let note='';
    if ([nature.up,nature.down].some(x=>x==='E'||x==='V'))
      note+='<p>等级与活力固定，未计入经验获取或活力回复的变化。</p>';
    if (config.level>70) note+='<p>超过当前 Lv.70 上限，结果为推演。</p>';
    if (config.hours===3) note+='<p>帮手哨不发动主技能，树果和食材取整。</p>';
    if (before.fullBag) note+='<p>全天满包只计算树果。</p>';
    if (['total','skillEnergy'].includes(before.metricKey)&&before.skills>0&&!before.skillEnergy)
      note+='<p>辅助效果未折算成能量，建议比较同类技能的触发次数。</p>';
    result.innerHTML=meta+advice+table+note;
  }
  mint.addEventListener('toggle',renderMint);

  function speedPreview(r){
    const pace=get('pace');
    dial.value=config.level;
    paintDial();
    const tiles=[['个体面板',r.displayInterval],['金帮 '+(config.hb+Number(r.active.includes('helperBonus')))+' 层',r.partyInterval],['实际帮忙',r.interval]];
    pace.querySelector('summary').innerHTML=tiles.map(([label,value])=>
      '<span>'+label+'<b>'+timer(value)+'</b></span>').join('');
    const all=engine.speedTable(p,config);
    const variants=['无','S','M','S + M'];
    const rows=all.map((a,i)=>'<tr><th scope="row">'+variants[i]+'</th>'+a.map(({seconds,current})=>
      '<td'+(current?' aria-current="true"':'')+'>'+seconds+' 秒</td>').join('')+'</tr>').join('');
    const own=Number(r.active.includes('helperBonus'));
    const base='基础 '+p.seconds+' 秒 × 等级 '+num(1-.002*(config.level-1),3)+' × 性格 '+r.speedNature+
      ' × 帮速 '+num(1-r.speedReduction/100,2)+(r.ribbon.speed?' × 缎带 '+num(1-r.ribbon.speed/100,2):'');
    const factors='队伍 '+r.partyInterval+' 秒 × 活力 '+r.energyFactor+
      (config.camp&&config.hours!==3?' ÷ 露营 1.2':'')+(r.exInterval===1?'':' × EX '+r.exInterval);
    pace.querySelector('div').innerHTML='<p><b>个体面板</b>　'+base+'，向下取整为 '+r.displayInterval+' 秒。</p>'+
      '<p><b>队伍面板</b>　自身 '+own+' 层 + 队友 '+config.hb+' 层金帮，与帮速副技能合计缩短 '+r.reduction+'%'+
      (r.totalBonus>35?'（已达上限，超出 '+(r.totalBonus-35)+'%）':'')+'。</p>'+
      '<table><caption>Lv.'+config.level+' 队伍面板对照 · 含 '+(own+config.hb)+' 层金帮</caption>'+
      '<thead><tr><th scope="col">帮速</th>'+(engine.neutralOnly(p)?'<th scope="col">性格无修正</th>':
        '<th scope="col">性格 ↓</th><th scope="col">无修正</th><th scope="col">性格 ↑</th>')+'</tr></thead>'+
      '<tbody>'+rows+'</tbody></table><p><b>实际间隔</b>　'+factors+' ≈ '+num(r.interval,2)+' 秒，本时段预计帮忙 '+num(r.helps)+' 次。</p>';
  }

  function recipePreview(r){
    const wrap=get('recipes');
    wrap.hidden=r.fullBag||config.level<30;
    if(wrap.hidden)return;
    const count=config.level<60?2:3;
    const period=config.hours===3?'帮手哨':config.hours===168?'每周':'每日';
    const choices=foodLevels.slice(0,count).map(lv=>p.ingredients[lv]);
    const fixedFirst=choices[0].length>1;
    const variants=[];
    const total=choices.slice(fixedFirst?1:0).reduce((n,opts)=>n*opts.length,1);
    wrap.hidden=total<2;
    if(wrap.hidden)return;
    wrap.querySelector('summary').innerHTML=glyph('layers')+'食材组合对比 · '+(fixedFirst?'固定首槽 · ':'')+total+' 组';
    const target=wrap.querySelector('div');
    target.replaceChildren();
    const letters=[...new Set(choices.flatMap(opts=>opts.map(x=>x[0])))];
    function add(slots){
      if(slots.length<count){
        p.ingredients[foodLevels[slots.length]].forEach((_,i)=>add([...slots,i]));
        return;
      }
      const result=engine.evaluate(p,{...config,slots});
      const label=slots.map((v,i)=>String.fromCharCode(65+letters.indexOf(choices[i][v][0]))).join('');
      const selected=slots.every((v,i)=>config.slots[i]===v);
      const icons=slots.map((v,i)=>{
        const [id,n]=p.ingredients[foodLevels[i]][v];
        return '<img loading="lazy" src="'+art.food[id]+'" alt="'+foods[id]+' × '+n+'">';
      }).join('');
      variants.push({slots,label,selected,icons,result});
    }
    function show(){
      if(!wrap.open||target.childElementCount)return;
      // Mew and Darkrai have hundreds of combinations. Pin the chosen first
      // slot and compute the rest only when the player opens the comparison.
      add(fixedFirst?[config.slots[0]]:[]);
      variants.sort((a,b)=>b.result.foodEnergy-a.result.foodEnergy||b.result.total-a.result.total);
      target.innerHTML='<p>同一只 '+p.name+'，'+(fixedFirst?'固定首槽，调整后两槽。':'仅更换已解锁的食材。')+'按'+period+'食材能量排序，点选即可应用。</p>'+
      '<div class="rt-plan-row"><span>组合</span><span>份数</span><span>食材能量</span><span>总能量</span></div>'+
      variants.map(({slots,label,selected,icons,result})=>
        '<button type="button" class="rt-plan-row" data-rt-slots="'+slots.join('-')+'"'+pressed(selected)+'>'+
        '<span>'+label+icons+'</span><span>'+num(result.foodCount)+'</span><span>'+num(result.foodEnergy,0)+'</span><span>'+num(result.total,0)+'</span></button>').join('');
    }
    wrap.ontoggle=show;
    show();
  }

  function harvestPreview(r){
    if(config.hours===3||r.fullBag)return '';
    const variants=[...new Set([1,3,6,config.checkHours])].sort((a,b)=>a-b).concat(0);
    const rows=variants.map(hours=>{
      const choice=hours?{checkHours:hours,instant:false}:{instant:true};
      const selected=r.instant?!hours:hours===config.checkHours;
      const value=selected?r:engine.evaluate(p,{...config,...choice});
      return '<button type="button" class="rt-plan-row" data-visit="'+hours+'"'+pressed(selected)+'>'+
        '<span>'+(hours?'每 '+hours+' 小时':'随产随收')+'</span><span>'+num(value.foodCount)+'</span><span>'+num(value.skills,2)+'</span>'+
        '<span>'+num(value.total,0)+'</span></button>';
    }).join('');
    const losses='满包后约 '+num(r.overflowHelps)+' 次只产树果。背包在最后一轮装不下的食材约 '+num(r.discarded,2)+' 份。';
    return '<details class="rt-how rt-visits"><summary>比较收取间隔</summary>'+
      '<p>按时收取会在睡前清包，睡眠 '+config.sleepHours+' 小时后再收。随产随收假设每次帮忙都立即收取。点选可应用。</p>'+
      '<div class="rt-plan-row"><span>白天收取</span><span>食材</span><span>技能次数</span><span>总能量</span></div>'+rows+
      (r.instant?'':'<p>'+losses+'</p>')+'</details>';
  }

  function family(p) {
    const seen = new Set();
    while (byId.has(p.previous) && !seen.has(p.id)) {seen.add(p.id);p=byId.get(p.previous);}
    const line = new Set([p]);
    for (const mon of line) for (const id of mon.next || []) if (byId.has(id)) line.add(byId.get(id));
    return [...line];
  }
  function renderPokemon() {
    const neutral=engine.neutralOnly(p)?'无修正（性格无加减）':'未指定（无修正）';
    get('nature').innerHTML=engine.naturesFor(p).map(n=>'<option value="'+n.id+'" title="'+n.description+'">'+
      (n.id==='neutral'?neutral:n.name+' '+n.description)+'</option>').join('');
    get('choose').innerHTML = '<span class="rt-face">'+portrait(p)+'</span><span class="rt-who"><small>'+code(p)+'　'+p.type+'系</small><strong>'+p.name+'</strong><span>'+p.specialty+'专长 · '+p.sleep+'</span></span>'+
      '<span class="rt-change"><svg width="17" height="17" viewBox="0 0 24 24" stroke="currentColor" fill="none" stroke-width="2" stroke-linecap="round"><circle cx="10" cy="10" r="7"/><path d="m15 15 6 6"/></svg>更换</span>';
    const line = family(p);
    get('evolution').innerHTML = line.length < 2 ? '' : line.map(mon=>btn('evo',mon.id,picName(mon),mon===p)).join('');
    for (const el of inputFields) {
      const value = config[el.dataset.key];
      if (el.type==='checkbox') el.checked=!!value;
      else el.value=value;
    }
    get('food').innerHTML = foodLevels.map((level,i) => {
      const choices = p.ingredients[level] || [];
      const list = choices.map(([id,qty],j)=>btn('food',i+'-'+j,foodImg(id)+'<span>'+(foods[id]||'随机食材')+'</span><b>×'+qty+'</b>',false)).join('');
      return '<div class="rt-food-row"><span>Lv.'+level+'</span><div>'+list+'</div></div>';
    }).join('');
  }
  function renderSkillLevel(r) {
    const field=get('skill-level');
    const cap=engine.skillCap(p,config.skillId);
    const extra=engine.skillBonus(config.level,config.subskills);
    const shown=Math.min(cap,config.skillLevel+extra);
    const min=Math.min(cap,1+extra);
    const range=min+'-'+cap;
    if(field.dataset.range!==range){
      field.innerHTML=Array.from({length:cap},(_,i)=>{
        const lv=i+1;
        return '<option value="'+lv+'"'+(lv<min?' disabled':'')+'>Lv.'+lv+(lv===cap?'（满级）':'')+'</option>';
      }).join('');
      field.dataset.range=range;
    }
    field.value=shown;
    const notes=[r.skillName||p.skill];
    if(extra)notes.push((config.skillLevel+extra>cap?'上限 Lv.'+cap:'基础 Lv.'+config.skillLevel)+'，副技能 +'+extra);
    if(config.hours===3||r.fullBag)notes.push('当前模式不发动');
    else if(r.skillLevel>shown)notes.push((config.newYearSkills?'活动发动 Lv.':'EX 发动 Lv.')+r.skillLevel);
    get('skill-note').textContent=notes.join(' · ');
  }
  function setSkillLevel(shown) {
    const cap=engine.skillCap(p,config.skillId);
    const {base,extra,valid}=engine.skillBase(config.level,shown,config.subskills,cap);
    if(!valid||shown===Math.min(cap,config.skillLevel+extra)){
      get('skill-level').value=Math.min(cap,config.skillLevel+extra);
      return;
    }
    // As for scans, a low level can mean the evolved form was caught directly.
    const previous=config.evolutions;
    config.evolutions=Math.min(previous,base-1);
    config.skillLevel=base;
    update();
    if(config.evolutions!==previous)get('skill-note').textContent+=' · 实际进化次数已调为 '+config.evolutions;
  }
  function renderChoices() {
    let active=0;
    const fullBag=config.fullBag&&config.hours!==3;
    for (const el of get('presets').children) el.setAttribute('aria-pressed',Number(el.dataset.level)===config.level);
    for (const el of get('subskills').querySelectorAll('select')) {
      const i=Number(el.dataset.sub), value=config.subskills[i], enabled=checkedSub(i);
      el.value=value;
      for (const opt of el.options) opt.disabled=opt.value!==''&&opt.value!==value&&config.subskills.includes(opt.value);
      el.parentElement.classList.toggle('rt-locked',!enabled);
      el.parentElement.classList.toggle('rt-filled',!!value);
      el.parentElement.dataset.rarity=sub.get(value)?.rarity||'';
      const desc=value&&sub.get(value)?.description || '';
      el.nextElementSibling.textContent=enabled?desc:('未解锁'+(desc?' · '+desc:''));
      el.title=desc;
      if (enabled&&value) active++;
    }
    get('active').textContent=(fullBag?'已配置 ':'已生效 ')+active+' / '+engine.levels.filter(n=>n<=config.level).length;
    for (const el of get('food').querySelectorAll('button')) {
      const [i,j]=el.dataset.food.split('-').map(Number);
      el.setAttribute('aria-pressed',config.slots[i]===j);
      el.parentElement.parentElement.classList.toggle('rt-locked',config.level<foodLevels[i]);
    }
    const letters = [...new Set(foodLevels.flatMap(l=>(p.ingredients[l]||[]).map(x=>x[0])))];
    get('combo').textContent = (fullBag?'满包时不采集 · ':'')+foodLevels.map((level,i)=>{
      const id=p.ingredients[level]?.[config.slots[i]]?.[0];
      return id===undefined?'–':String.fromCharCode(65+letters.indexOf(id));
    }).join(' · ');
  }

  function renderSave() {
    clearTimeout(saveTimer);
    get('save').innerHTML=glyph('box')+(sameEntry()?'更新盒子':'存入盒子');
    get('copy').hidden=!sameEntry();
    get('status').textContent='';
  }
  function save(asCopy) {
    const newUid=window.saveAtlasHelper?.(p.id,snapshot().config,asCopy||!sameEntry()?undefined:uid);
    if (newUid) {
      uid=newUid; boundId=p.id;
      renderSave();
      get('save').textContent='已保存 ✓';
      saveTimer=setTimeout(renderSave,2100);
    } else {
      get('status').textContent='未能保存，请检查盒子容量和浏览器存储空间。';
    }
  }
  function changeForm(id, c, boxUid) {
    const mon=byId.get(String(id));
    if (!mon) return false;
    previewForm=null;
    p=mon;
    config=engine.normalize(p,{...source(),...c,skillLevel:c?.skillLevel??engine.skillCap(p,c?.skillId)});
    uid=boxUid; boundId=uid?p.id:null;
    renderPokemon(); update();
    return true;
  }
  function evolve(id) {
    const mon=byId.get(id);
    if (!mon||mon===p) return;
    previewForm??=evolutionPreview(engine,p,config);
    config=engine.normalize(mon,{...config,carryBase:0,...previewForm(mon)});
    p=mon;
    renderPokemon(); update();
  }
  get('tabs').innerHTML=['','新登场',...new Set(dex.map(x=>x.specialty)),'能量型'].map(s=>btn('specialty',s,s||'全部')).join('');
  get('query').placeholder='名称、编号或主技能';
  function search() {
    const q=norm(get('query').value),priority=new Map();
    const matches=(q?dex:browse).filter(mon=>{
      if(specialty==='新登场'){
        if(!recentIds.has(mon.id))return false;
      }else if(specialty==='能量型'){
        if(AtlasGraduation.kind(mon)!=='energy')return false;
      }else if(specialty&&mon.specialty!==specialty)return false;
      if(!q)return true;
      const alias=mon.number===390?'小火猴':mon.number===778?'谜拟丘 迷拟q 迷拟丘':'';
      const names=[mon.id,mon.name,mon.traditional,mon.english,window.AtlasLocale?.t(mon.name),code(mon),alias,...(mon.aliases||[])].filter(Boolean).map(norm);
      const order=names.includes(q)?0:names.some(s=>s.startsWith(q))?1:names.some(s=>s.includes(q))?2:3;
      if(order===3&&![mon.skill,window.AtlasLocale?.t(mon.skill)].some(s=>s&&norm(s).includes(q)))return false;
      priority.set(mon,order);return true;
    });
    if(q)matches.sort((a,b)=>priority.get(a)-priority.get(b));
    const grid=get('grid');
    grid.innerHTML=matches.map(mon=>{
      const recent=recentIds.has(mon.id);
      const badge=recent?'<span class="rt-recent" aria-label="新登场">新</span>':'';
      const role=AtlasGraduation.kind(mon)==='energy'?'能量型':mon.specialty;
      const label=mon.aliases?.length?portrait(mon)+'<span title="'+mon.name+'">'+mon.aliases[0]+'</span>':picName(mon);
      return btn('pick',mon.id,badge+label+'<small>'+code(mon)+' · '+role+'</small>',mon===p);
    }).join('')||'<p>没有找到匹配的宝可梦，请换个名称或专长。</p>';
    grid.scrollTop=0;
    for(const tab of get('tabs').children)tab.setAttribute('aria-pressed',String(tab.dataset.specialty===specialty));
  }

  function pct(value, reference) {
    if (!(reference>0)) return '—';
    const n = (value/reference-1)*100;
    return (n>0.05?'+':'')+num(n)+'%';
  }
  function targetLevel(level) {
    if (level===config.level) return;
    config.level=level;
    get('level').value=level;
    update();
  }
  function progression(r) {
    const rows=[...new Set([...steps,config.level])].sort((a,b)=>a-b);
    return '<div class="rt-levels"><div class="rt-th"><span>评估等级</span><span>评级</span><span>百分位</span><span>'+r.metricLabel+'</span></div>'+
      rows.map(level=>{
        const active=level===config.level;
        const result=active?r:engine.percentile(p,{...config,level});
        return '<button type="button" data-target="'+level+'"'+pressed(active)+' aria-label="'+
          (active?'当前':'采用')+'等级 '+level+(level>70?' 模拟':'')+'，评级 '+result.graduation.grade+'，同种百分位 '+(result.ties===result.samples?'并列':num(result.percentile)+'%')+'，'+
          result.metricLabel+' '+num(result.metric,2)+'"><span>Lv.'+level+
          (level>70?'<small>推演</small>':'')+'</span><b>'+result.graduation.grade+'</b><span>'+(result.ties===result.samples?'并列':num(result.percentile)+'%')+'</span><span>'+
          num(result.metric,result.metricKey==='skills'||result.metricKey.endsWith('Rate')?2:1)+(result.metricKey.endsWith('Rate')?'%':'')+'</span></button>';
      }).join('')+'</div><p>点选一行即可按该等级重新评估。未填的副技能按无加成计算，超过 Lv.70 的等级仅供推演。</p>';
  }
  function suggestions(r) {
    const nextLevel=(r.fullBag?engine.levels:[10,25,30,50,60,70,80]).find(n=>n>config.level);
    const missing = engine.levels.findIndex((n,i)=>n<=config.level&&!config.subskills[i]);
    const messages=[];
    if (missing>=0) {
      const best=engine.subskills.filter(s=>s.id&&!config.subskills.includes(s.id)).map(s=>{
        const candidate=Array.from(config.subskills); candidate[missing]=s.id;
        return {name:s.name,metric:engine.evaluate(p,{...config,subskills:candidate}).metric};
      }).sort((a,b)=>b.metric-a.metric)[0];
      if (best?.metric>r.metric+.00001&&r.metric>0) messages.push('若 Lv.'+engine.levels[missing]+' 持有「'+best.name+'」，'+r.metricLabel+'可提升约 '+num((best.metric/r.metric-1)*100)+'%。');
    }
    if (nextLevel) {
      const future=engine.evaluate(p,{...config,level:nextLevel});
      const sid=config.subskills[engine.levels.indexOf(nextLevel)],skill=sid&&sub.get(sid)?.name;
      const unlock=skill?'解锁「'+skill+'」':foodLevels.includes(nextLevel)?'解锁下一档食材':'开放新副技能槽';
      if (future.valid && Math.abs(future.metric-r.metric)>.001) messages.push('Lv.'+nextLevel+' '+unlock+'，预计'+r.metricLabel+'为 '+num(future.metric,2)+(r.metricKey.endsWith('Rate')?'%':'')+'，较当前 '+pct(future.metric,r.metric)+'。');
    }
    if (!r.instant&&!r.fullBag&&r.overflowHelps>0.5&&config.checkHours>0.25) {
      const interval=Math.max(0.25,Math.round(config.checkHours*2)/4);
      const more=engine.evaluate(p,{...config,checkHours:interval});
      if (more.metric>r.metric*1.005) messages.push('白天每 '+num(interval,2)+' 小时收取一次，预计'+r.metricLabel+'变化 '+pct(more.metric,r.metric)+'。');
    }

    return messages.slice(0,1).map(text=>'<p>'+text+'</p>').join('');
  }
  // Keep trial levels separate from the editable helper, saved teams and box.
  let trial;
  function mountRoadmap(results,current) {
    const card=results.querySelector('.gv-verdict'), X=window.SleepXP;
    if(!card||!X)return;
    const c=current.config, mon=p, cap=X.cap, level=c.level;
    const history=level>=cap, simulated=level>cap;
    const low=history?1:level+1, high=history?level-1:cap;
    const options=Array.from({length:high-low+1},(_,i)=>low+i);
    const stops=options.filter(n=>n===cap||engine.levels.includes(n)||foodLevels.slice(1).includes(n));
    const label=history?'回看起点':'目标等级';
    const status=simulated?'推演':history?'已满级':'';
    if(!trial||trial.id!==mon.id||trial.level!==level) {
      trial={id:mon.id,level,choice:simulated?cap:history?stops.at(-1):stops[0]};
    }
    const bounds=()=>history?[trial.choice,level]:[level,trial.choice];
    const preview=document.createElement('details');
    preview.id='rt-roadmap';
    preview.innerHTML='<summary><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M3 18l7-7 4 4 7-9M14 6h7v7"/></svg>培养预览<span></span></summary>';
    const range=preview.querySelector('summary span');
    function setRange() {
      const [from,to]=bounds();
      range.textContent=(status?status+' · ':'')+'Lv.'+from+' → Lv.'+to;
    }
    setRange();
    card.append(preview);
    function show() {
      if(!preview.open||!preview.isConnected||preview.children.length>1)return;
      const controls=document.createElement('div');
      controls.className='rp-levels';
      controls.innerHTML=`<label>${label}<select id="rt-preview-level" aria-label="培养预览${label}">
        ${options.map(n=>'<option value="'+n+'">Lv.'+n+'</option>').join('')}</select></label>`+
        (stops.length>1?'<div role="group" aria-label="关键等级">'+stops.map(n=>
          `<button type="button" data-preview-level="${n}" aria-label="${label} ${n} 级">${n}</button>`).join('')+'</div>':'');
      const select=controls.querySelector('select');
      const out=document.createElement('div');
      out.setAttribute('aria-live','polite');
      if(options.length>1)preview.append(controls);
      preview.append(out);
      function compare(value) {
        if(!options.includes(value))return;
        trial.choice=value;
        setRange();
        select.value=value;
        for(const b of controls.querySelectorAll('button'))
          b.setAttribute('aria-pressed',Number(b.dataset.previewLevel)===value);
        const [from,to]=bounds();
        // Re-evaluate both endpoints at 24 h. A whistle suppresses even a stored full-bag setting.
        const daily=level=>engine.evaluate(mon,{...c,hours:24,fullBag:current.fullBag,level});
        const a=daily(from), b=daily(to);
        if(!a.valid||!b.valid) {
          out.innerHTML='<p>所选等级缺少基础数据，暂时无法预览。</p>';
          return;
        }
        const unlocked=[];
        for(let n=from+1;n<=to;n++){
          const i=engine.levels.indexOf(n), j=foodLevels.indexOf(n);
          if(i>=0) {
            const name=sub.get(c.subskills[i])?.name;
            unlocked.push([n,c.subskills[i]&&name?name:'副技能未选，按无加成计算']);
          }
          if(j>=0) {
            const [id,count]=mon.ingredients[n][c.slots[j]];
            unlocked.push([n,foodImg(id)+foods[id]+' × '+count+(b.foodExtra?'（EX 平均另加 '+b.foodExtra+'）':'')]);
          }
        }
        const lines=unlocked.length?'<div class="rp-list"><b>新解锁</b><div>'+unlocked.map(([n,text])=>
          `<div><span>Lv.${n}</span>${text}</div>`).join('')+'</div></div>':'<p>这段等级没有新副技能或食材槽。</p>';
        const fields=[['total','总能量',0],['berryCount','树果数',1]];
        if(!b.fullBag)fields.push(['foodCount','食材数',1],['skills','技能次数',2]);
        else fields.push(['helps','帮忙次数',1]);
        const rows=fields.map(([key,name,digits])=>{
          const scale=10**digits;
          const diff=(Math.round(b[key]*scale)-Math.round(a[key]*scale))/scale;
          const value=(diff>0?'+':'')+num(diff,digits);
          const cls=diff>0?'rp-plus':diff<0?'rp-minus':'';
          return `<tr><th scope="row">${name}</th><td>${num(a[key],digits)}</td>
            <td>${num(b[key],digits)}</td><td class="${cls}">${value}</td></tr>`;
        }).join('');
        const note=b.fullBag?'全天满包只计树果。':c.hours===3?'按正常一天估算，不使用帮手哨。':'';
        const report=`<table aria-label="每日产出对比"><thead><tr><th scope="col">每日预计</th>
          <th scope="col">Lv.${from}</th><th scope="col">Lv.${to}</th><th scope="col">变化</th></tr></thead>
          <tbody>${rows}</tbody></table>${note?'<p>'+note+'</p>':''}${lines}`;
        if(simulated) {
          out.innerHTML=report+'<p>超过 Lv.'+cap+' 的产出为推演，暂无对应的糖果和碎片数据。</p>';
          return;
        }
        const group=['','normal','slow','legendary','mythical'][mon.expType];
        const groupName=['','普通','大器晚成','传说','幻兽'][mon.expType];
        const trait=engine.natures.find(n=>n.id===c.nature);
        const nature=trait?.up==='E'?'up':trait?.down==='E'?'down':'normal';
        const effect={up:'经验提升',down:'经验降低',normal:'经验无修正'}[nature];
        if(!group) {
          out.innerHTML=report+'<p>图鉴暂缺经验类型，无法计算成本。</p>';
          return;
        }
        const args={group,nature,level:from,goal:to};
        const cost=X.quick(args);
        const amounts=[['xp-target-candy','糖果',cost.used],['xp-target-shards','梦之碎片',cost.shards],['xp-q-need','所需经验',cost.required]];
        const price=amounts.map(([id,name,n])=>{
          const svg=document.getElementById(id)?.closest('div')?.querySelector('svg')?.outerHTML||'';
          return `<div><span>${svg}${name}</span><b>${num(n,0)}</b></div>`;
        }).join('');
        out.innerHTML=`<div class="rp-price">${price}</div>
          <p class="rp-sub">${groupName}组 · ${effect} · 刚到 Lv.${from} · 普通糖果</p>${report}`;
        if(window.openAtlasQuickTrial) {
          const apply=document.createElement('button');
          apply.id='rt-preview-quick';
          apply.type='button';
          apply.textContent='填入经验速算 →';
          apply.title='可继续调整升级剩余经验和增强倍率，已有培养计划保持不变';
          apply.onclick=()=>window.openAtlasQuickTrial(args);
          out.append(apply);
        }
      }
      select.onchange=()=>compare(Number(select.value));
      controls.onclick=event=>{
        const key=event.target.closest('button')?.dataset.previewLevel;
        if(key)compare(Number(key));
      };
      compare(trial.choice);
    }
    preview.ontoggle=show;
  }
  function renderResult() {
    const r=engine.percentile(p,config);
    renderSkillLevel(r);
    const results=get('results');
    get('share').disabled=!r.valid;
    if (!r.valid) {
      get('grade').innerHTML='<span>暂不评级</span>';
      results.innerHTML='<div class="rt-card"><h4>'+p.name+'</h4><p>'+(r.reason||'暂缺计算所需的基础数据。')+'</p></div>';
      return;
    }
    speedPreview(r);
    recipePreview(r);
    const view=AtlasGradeView.render(p,config,r);
    const foodList=Object.entries(r.ingredients||{}).filter(([,q])=>q>0)
      .map(([id,q])=>'<span>'+foodImg(id)+(foods[id]||'随机食材')+' × '+num(q)+'</span>').join('');
    const numeric=(name,value,detail)=>'<div><small>'+name+'</small><b>'+value+'</b><small>'+detail+'</small></div>';
    const total=Math.max(r.total,1);
    const parts=[[r.berryEnergy,'树果'],[r.foodEnergy,'食材'],[r.skillEnergy,'技能']];
    const period=config.hours===3?'帮手哨':config.hours===168?'每周':'每日';
    const banner=get('grade');
    banner.innerHTML=view.header;
    window.AtlasGradeEffects?.decorate(banner.querySelector('.gv-title b'),AtlasGradeView.current.g.grade);
    banner.querySelector('.gv-title b').insertAdjacentHTML('beforeend',
      '<span class="rt-jump">看结果'+glyph('down')+'</span>');
    banner.querySelector('.gv-title').insertAdjacentHTML('beforeend',
      '<span class="rt-score">'+glyph('bolt')+period+'总能量 <strong>'+num(r.total,0)+'</strong></span>');
    const speedRef=()=>{
      const base=engine.evaluate(p,{...config,nature:'neutral',subskills:['','','','','']});
      const step=n=>engine.evaluate(p,{...config,level:n});
      const later=[25,30,50,60,70,80,100].filter(n=>n>config.level);
      return '<dl>'+[['图鉴基础间隔',timer(p.seconds)],['个体面板间隔',timer(r.displayInterval)],['队伍面板间隔',timer(r.partyInterval)],['实际间隔',timer(r.interval)],['同等级无性格与副技能',timer(base.interval)],['间隔变化',pct(r.interval,base.interval)],...later.map(lv=>['Lv.'+lv+(lv>70?' 推演':''),timer(step(lv).interval)])].map(([k,v])=>'<div><dt>'+k+'</dt><dd>'+v+'</dd></div>').join('')+'</dl>';
    };
    const notes=[...new Set(r.warnings||[])].filter(note=>note&&!note.includes('副技能留空'));
    const rateNote=r.fullBag||config.hours===3?'':'<p>技能率 '+num(r.skillRate,3)+'% = 基础 '+num(r.skillName===p.skill?p.skillRate:engine.mew.find(m=>m.id===r.skillId)?.rate,3)+
      '% × 性格 '+engine.natures.find(n=>n.id===config.nature).proc+' × 副技能 '+
      num(1+(r.active.includes('skillM')?.36:0)+(r.active.includes('skillS')?.18:0),2)+' × 活动 '+(config.newYearSkills?1.25:config.skillBoost)+(r.exRate>1?' × EX '+r.exRate:'')+'。</p>'+
      '<p>'+(config.pityMode?'保底按约 '+r.pity+' 次有效帮忙推算，长期均值 '+num(r.effectiveSkillRate,3)+'%。':'未计保底。')+
      (r.instant?'随产随收不受技能蓄积限制。':'每次收取最多发动 '+r.stock+' 次。')+
      '未模拟游戏的每日动态修正和预排帮忙队列。</p>';
    const expanded=[...results.querySelectorAll('details')].map(d=>d.open);
    results.innerHTML=view.html+
      '<details class="rt-how rt-growth"><summary>各等级表现与成长预览</summary><div></div></details></section>'+
      '<div class="rt-card rt-output"><div class="rt-row"><h3>'+period+'产能</h3><span>'+(r.fullBag?'全天满包 · ':r.instant?'随产随收 · ':config.hours===3?'':'每 '+config.checkHours+' 小时收取 · ')+config.hours+' 小时估算</span></div>'+
      '<div class="rt-nums">'+numeric('树果 · 颗',num(r.berryCount),'每颗 '+num(r.unitBerry,1))+
      numeric('食材 · 份',num(r.foodCount),r.fullBag?'不采集':'食材率 '+num(r.foodRate,2)+'%')+
      numeric('技能 · 次',num(r.skills,2),r.fullBag?'不发动':'触发率 '+num(r.skillRate,2)+'%')+'</div>'+
      '<div class="rt-harvest"><span>'+berry(p)+p.fruit+' × '+num(r.berryCount)+'</span>'+foodList+'</div>'+
      '<div class="rt-row rt-total">预估能量 <b>'+num(r.total,0)+'</b></div>'+
      '<div class="rt-stacked">'+parts.map(([n])=>'<i style="width:'+Math.max(0,100*(n||0)/total)+'%"></i>').join('')+'</div>'+
      '<div class="rt-legend">'+parts.map(([n,label])=>'<span>'+label+' '+num(n,0)+'</span>').join('')+'</div>'+
      (r.skillBerries>0?'<p>技能树果折合 '+num(r.skillBerries)+' 颗，已计入技能能量。'+(r.triples?'画皮每日大成功概率约 '+num(r.triples*24/config.hours*100)+'%。':'')+'</p>':'')+
      (r.skillOutput&&config.hours!==3?'<p>'+r.skillName+' · '+period+r.skillOutput.label+'约 '+num(r.skillOutput.count)+'。</p>':'')+
      (r.fullBag?'<p>每次帮忙获得 '+r.berryQty+' 颗树果。背包容量、收取间隔与睡眠时长不影响满包产能。</p>':'<p>食材按基础能量计，技能含可折算的树果，不重复计入采集。</p>')+
      harvestPreview(r)+
      '<details class="rt-how"><summary>帮忙与技能明细</summary><dl>'+
      [['主技能',r.skillSummary],['帮忙间隔',timer(r.interval)],['预计帮忙',num(r.helps)+' 次'],['携带上限',num(r.carry)+' 个'],['满包后帮忙',num(r.overflowHelps)+' 次'],[config.pityMode?'含保底触发率':'基础触发率',num(r.effectiveSkillRate,2)+'%']].map(([t,v])=>'<div><dt>'+t+'</dt><dd>'+v+'</dd></div>').join('')+
      '</dl>'+rateNote+notes.map(note=>'<p>'+note+'</p>').join('')+'</details>'+
      '<details class="rt-how"><summary>帮忙速度与等级对照</summary>'+speedRef()+'</details></div>';
    mountRoadmap(results,r);
    presentResults(results);
    results.querySelectorAll('details').forEach((d,i)=>{d.open=!!expanded[i];});
    const growth=results.querySelector('.rt-growth');
    function renderGrowth() {
      if (growth.open&&!growth.querySelector('.rt-levels')) growth.lastElementChild.innerHTML=progression(r)+suggestions(r);
    }
    growth.ontoggle=renderGrowth;
    renderGrowth();
  }
  function update() {
    config=engine.normalize(p,{...config,newYearSkills:!!window.AtlasProductionEvent?.skills});
    const nature=engine.natures.find(n=>n.id===config.nature);
    get('nature').title=nature?.description||'';
    renderChoices(); renderSP(); settings.render(p,config); renderSave(); renderResult();
    renderMint();
    const state=snapshot();
    try {localStorage.setItem(key,JSON.stringify({...state,defaultsVersion:2}));} catch {}
    document.dispatchEvent(new CustomEvent('atlas:rating',{detail:state}));
  }

  get('share').onclick=()=>AtlasGradeArt.open(AtlasGradeView.current);
  get('grade').onclick=()=>{get('results').focus({preventScroll:true});get('results').scrollIntoView({block:'start'});};
  get('choose').onclick=()=>{specialty=''; get('query').value='';search();picker.showModal();get('query').focus();};
  get('close').onclick=()=>picker.close();
  picker.addEventListener('click',e=>{if (e.target===picker) {
    const b=picker.getBoundingClientRect();
    if (e.clientX<b.left||e.clientX>b.right||e.clientY<b.top||e.clientY>b.bottom) picker.close();
  }});
  get('query').oninput=search;
  get('query').onkeydown=e=>{if (e.key==='Enter'&&!e.isComposing) get('grid').querySelector('button')?.click();};
  get('save').onclick=()=>save(false);
  get('copy').onclick=()=>save(true);
  get('reset').onclick=()=>{previewForm=null;config=source(); renderPokemon(); update();};
  root.addEventListener('click',e=>{
    const btn=e.target.closest('button');
    if(!btn) return;
    const d=btn.dataset;
    if ('specialty' in d) {specialty=d.specialty;search();}
    if (d.pick) {
      picker.close();
      if (d.pick===p.id) return;
      const fresh=engine.ratingDefaults(byId.get(d.pick));
      for (const k of ['level','camp','favorite','bonus','energy','sleepHours','checkHours','hb','goldLocks','map','favTypes','exFood','exBerry','exChance','instant','hours','skillBoost','judge','pityMode','pityOn','seed']) fresh[k]=config[k];
      changeForm(d.pick,fresh);
    }
    if (d.sort || d.rankMode || btn.id==='sr-open-matrix') {
      const before=btn.getBoundingClientRect().top;
      const selector=d.sort?'[data-sort="'+d.sort+'"]':d.rankMode?'[data-rank-mode="'+d.rankMode+'"]':'#sr-open-matrix';
      if (d.sort) config.judge=d.sort;
      else if(d.rankMode) AtlasGradeView.mode=d.rankMode;
      else AtlasGradeView.expanded=!AtlasGradeView.expanded;
      update();
      const next=get('results').querySelector(selector);
      if(next){next.focus({preventScroll:true});window.scrollBy({top:next.getBoundingClientRect().top-before,behavior:'instant'});}
    }
    if (d.evo) evolve(d.evo);
    if (d.level) targetLevel(Number(d.level));
    if (d.target) {
      const before=btn.getBoundingClientRect().top;
      targetLevel(Number(d.target));
      const row=get('results').querySelector('[data-target="'+d.target+'"]');
      if (row) {
        row.focus({preventScroll:true});
        window.scrollBy({top:row.getBoundingClientRect().top-before,behavior:'instant'});
      }
    }
    if(d.rtSlots||d.visit){
      const offset=btn.getBoundingClientRect().top;
      if(d.rtSlots)d.rtSlots.split('-').forEach((slot,i)=>config.slots[i]=Number(slot));
      if(d.visit){
        config.instant=d.visit==='0';
        if(!config.instant)config.checkHours=Number(d.visit);
      }
      update();
      const selector=d.rtSlots?'[data-rt-slots="'+d.rtSlots+'"]':'[data-visit="'+d.visit+'"]';
      const next=root.querySelector(selector);
      if(next){next.focus({preventScroll:true});window.scrollBy({top:next.getBoundingClientRect().top-offset,behavior:'instant'});}
    }
    if (d.food) {
      const [i,j]=d.food.split('-').map(Number);
      config.slots[i]=j;update();
    }
  });
  function edit(el, commit) {
    if(el===get('skill-level')){
      previewForm=null;
      return setSkillLevel(Number(el.value));
    }
    const {key,sub}=el.dataset;
    if (sub!==undefined) config.subskills[Number(sub)]=el.value;
    else if (key) {
      let value=el.value;
      if (el.type==='checkbox') value=el.checked;
      else if (el.type==='number') {
        if (!value||!Number.isFinite(el.valueAsNumber)) {
          if (commit) el.value=config[key];
          return;
        }
        const n=Math.round(el.valueAsNumber/Number(el.step))*Number(el.step);
        value=Math.max(Number(el.min),Math.min(Number(el.max),n));
        if (!commit && value!==el.valueAsNumber) return;
        if (commit) el.value=value;
      }
      if (config[key]===value) return;
      settings.change(key,value);return;
    } else return;
    update();
  }
  root.addEventListener('input',e=>{if (e.target.type==='number') edit(e.target,false);});
  root.addEventListener('change',e=>edit(e.target,true));
  root.addEventListener('focusout',e=>{if(e.target.type==='number') edit(e.target,true);});
  window.AtlasProductionEvent?.mount(document.getElementById('lab-nav'));
  document.addEventListener('atlas:production-season',update);
  window.openRating=changeForm;
  window.getRating=snapshot;
  window.detachRating=id=>{if(uid===id||id===undefined){uid=boundId=null;renderSave();}};
  let restored;
  try {restored=JSON.parse(localStorage.getItem(key));} catch {}
  // Migrate only the old working draft. Saved box members and squads retain
  // their exact values, as do manual settings made under the new defaults.
  const previous=byId.get(String(restored?.id));
  if(previous&&restored?.config&&typeof restored.config==='object'&&!restored.defaultsVersion){
    const old=engine.defaultConfig(previous),fresh=engine.ratingDefaults(previous);
    for(const field of ['bonus','energy','skillLevel']){
      if(restored.config[field]===old[field]||restored.config[field]==null)
        restored.config[field]=field==='skillLevel'?engine.skillCap(previous,restored.config.skillId):fresh[field];
    }
  }
  if (!changeForm(restored?.id,restored?.config)) changeForm('25');
})();
