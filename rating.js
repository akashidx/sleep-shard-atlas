(() => {
  'use strict';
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
  const foodLevels = [1,30,60], steps = [30,50,60,70,80];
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
  const copy = obj => JSON.parse(JSON.stringify(obj));
  const picName = p => portrait(p) + '<span>'+p.name+'</span>';
  const picker = get('picker');
  const inputFields = [...root.querySelectorAll('[data-key]')];
  let p, config, uid, boundId, specialty = '', saveTimer;
  const settings=installRatingSettings(root,patch=>{Object.assign(config,patch);update();});
  const snapshot = () => ({id:String(p.id),config:copy(config)});
  const sameEntry = () => !!uid && p.id===boundId;
  const source = () => engine.defaultConfig(p);
  const checkedSub = i => engine.levels[i] <= config.level;
  const timer = s => Number.isFinite(s) ? Math.floor(Math.round(s)/60)+'分'+Math.round(s)%60+'秒' : '—';
  const selected = item => '<option value="'+item.id+'">'+(item.id==='neutral'?'未指定（无修正）':item.name+(item.description?'　'+item.description:''))+'</option>';
  get('nature').innerHTML = engine.natures.map(selected).join('');
  get('presets').innerHTML = steps.map(n => btn('level',n,n,false)).join('');
  get('subskills').innerHTML = engine.levels.map((lv,i) =>
    '<div class="rt-sub"><label for="rt-s'+i+'">Lv.'+lv+'</label><select id="rt-s'+i+'" data-sub="'+i+'">'+
      '<option value="">未选择</option>'+engine.subskills.filter(s=>s.id).map(s=>'<option value="'+s.id+'">'+s.name+'</option>').join('')+
    '</select><span></span></div>').join('');

  function family(p) {
    const seen = new Set();
    while (byId.has(p.previous) && !seen.has(p.id)) {seen.add(p.id);p=byId.get(p.previous);}
    const line = new Set([p]);
    for (const mon of line) for (const id of mon.next || []) if (byId.has(id)) line.add(byId.get(id));
    return [...line];
  }
  function renderPokemon() {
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
  function renderChoices() {
    let active=0;
    for (const el of get('presets').children) el.setAttribute('aria-pressed',Number(el.dataset.level)===config.level);
    for (const el of get('subskills').querySelectorAll('select')) {
      const i=Number(el.dataset.sub), value=config.subskills[i], enabled=checkedSub(i);
      el.value=value;
      for (const opt of el.options) opt.disabled=opt.value!==''&&opt.value!==value&&config.subskills.includes(opt.value);
      el.parentElement.classList.toggle('rt-locked',!enabled);
      el.parentElement.classList.toggle('rt-filled',!!value);
      const desc=value&&sub.get(value)?.description || '';
      el.nextElementSibling.textContent=enabled?desc:('未解锁'+(desc?' · '+desc:''));
      el.title=desc;
      if (enabled&&value) active++;
    }
    get('active').textContent='已生效 '+active+' / '+engine.levels.filter(n=>n<=config.level).length;
    for (const el of get('food').querySelectorAll('button')) {
      const [i,j]=el.dataset.food.split('-').map(Number);
      el.setAttribute('aria-pressed',config.slots[i]===j);
      el.parentElement.parentElement.classList.toggle('rt-locked',config.level<foodLevels[i]);
    }
    const letters = [...new Set(foodLevels.flatMap(l=>(p.ingredients[l]||[]).map(x=>x[0])))];
    get('combo').textContent = foodLevels.map((level,i)=>{
      const id=p.ingredients[level]?.[config.slots[i]]?.[0];
      return id===undefined?'–':String.fromCharCode(65+letters.indexOf(id));
    }).join(' · ');
  }

  function renderSave() {
    clearTimeout(saveTimer);
    get('save').textContent=sameEntry()?'更新盒子':'存入盒子';
    get('copy').hidden=!sameEntry();
    get('status').textContent='';
  }
  function save(asCopy) {
    const newUid=window.saveAtlasHelper?.(p.id,copy(config),asCopy||!sameEntry()?undefined:uid);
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
    p=mon; config=engine.normalize(p,c||source()); uid=boxUid; boundId=uid?p.id:null;
    renderPokemon(); update();
    return true;
  }
  function evolve(id) {
    const mon=byId.get(id);
    if (!mon||mon===p) return;
    const delta=engine.defaultConfig(mon).evolutions - source().evolutions;
    const evo=Math.max(0,config.evolutions+delta);
    config=engine.normalize(mon,{...config,carryBase:0,evolutions:evo,skillLevel:config.skillLevel+evo-config.evolutions});
    p=mon;
    renderPokemon(); update();
  }
  function search() {
    const q=norm(get('query').value);
    const matches=dex.filter(mon=>(!specialty||mon.specialty===specialty)&&
      [mon.name,mon.traditional,mon.english,code(mon)].some(name=>name&&norm(name).includes(q)));
    const grid=get('grid');
    grid.innerHTML=matches.map(mon=>btn('pick',mon.id,picName(mon)+'<small>'+code(mon)+' · '+mon.specialty+'</small>',mon===p)).join('')||'<p>没有找到匹配的宝可梦，请换个名称或专长。</p>';
    grid.scrollTop=0;
    get('tabs').innerHTML=['',...new Set(dex.map(x=>x.specialty))].map(s=>btn('specialty',s,s||'全部',s===specialty)).join('');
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
          (active?'当前':'采用')+'等级 '+level+(level>70?' 模拟':'')+'，评级 '+result.grade+'，同种百分位 '+num(result.percentile)+'%，'+
          result.metricLabel+' '+num(result.metric,2)+'"><span>Lv.'+level+
          (level>70?'<small>推演</small>':'')+'</span><b>'+result.grade+'</b><span>'+num(result.percentile)+'%</span><span>'+
          num(result.metric,result.metricKey==='skills'||result.metricKey.endsWith('Rate')?2:1)+(result.metricKey.endsWith('Rate')?'%':'')+'</span></button>';
      }).join('')+'</div><p>点选一行即可按该等级重新评估。未填的副技能按无加成计算，超过 Lv.70 的等级仅供推演。</p>';
  }
  function comparison(r) {
    const better=r.samples-r.lower-r.ties;
    const share=(n)=>num(n/r.samples*100,2)+'%';
    return '<p>同条件下，'+num(r.samples,0)+' 个样本中有 '+num(better,0)+' 个产出更高（'+share(better)+'），'+
      num(r.ties,0)+' 个持平（'+share(r.ties)+'）。百分位把持平样本的一半算在内。</p>';
  }
  function suggestions(r) {
    const nextLevel=[10,25,30,50,60,70,80].find(n=>n>config.level);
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
    if (r.overflowHelps>0.5&&config.checkHours>0.25) {
      const interval=Math.max(0.25,Math.round(config.checkHours*2)/4);
      const more=engine.evaluate(p,{...config,checkHours:interval});
      if (more.metric>r.metric*1.005) messages.push('白天每 '+num(interval,2)+' 小时收取一次，预计'+r.metricLabel+'变化 '+pct(more.metric,r.metric)+'。');
    }

    return messages.slice(0,1).map(text=>'<p>'+text+'</p>').join('');
  }
  function renderResult() {
    const r=engine.percentile(p,config);
    const results=get('results');
    if (!r.valid || !Number.isFinite(r.percentile)) {
      get('grade').innerHTML='<span>暂不评级</span>';
      results.innerHTML='<div class="rt-card"><h4>'+p.name+'</h4><p>'+(r.reason||'暂缺计算所需的基础数据。')+'</p></div>';
      return;
    }
    const pr=Math.min(100,Math.max(0,r.percentile));
    const pending=engine.levels.some((lv,i)=>checkedSub(i)&&!config.subskills[i]);
    const label=r.ties===r.samples?'全员同分':r.decision.split('，')[0]+(config.level>70?' · 推演':pending?' · 试算':r.graduated?' · 已毕业':'');
    get('grade').innerHTML='<span class="rt-ring" style="--pr:'+pr+'%"><b>'+r.grade+'</b></span>'+
      '<span class="rt-conclusion"><small>'+p.name+' · Lv.'+config.level+'</small><b>'+label+'<i>⌄</i></b><span>同种百分位 '+num(pr,1)+'%</span></span>';
    const rateUnit=r.metricKey.endsWith('Rate')?'%':'';
    const meter=(label,n,first)=>'<div class="rt-bar'+(first?' rt-mine':'')+'"><span>'+label+'</span><i><em style="width:'+
      (100*n/Math.max(1,r.metric,r.reference))+'%"></em></i><b>'+num(n,2)+rateUnit+'</b></div>';
    const foodList=Object.entries(r.ingredients||{}).filter(([,q])=>q>0)
      .map(([id,q])=>'<span>'+foodImg(id)+(foods[id]||'随机食材')+' × '+num(q)+'</span>').join('');
    const numeric=(name,value,detail)=>'<div><small>'+name+'</small><b>'+value+'</b><small>'+detail+'</small></div>';
    const total=Math.max(r.total,1);
    const parts=[[r.berryEnergy,'树果'],[r.foodEnergy,'食材'],[r.skillEnergy,'技能']];
    const period=config.hours===3?'帮手哨':config.hours===168?'每周':'每日';
    const speedRef=()=>{
      const base=engine.evaluate(p,{...config,nature:'neutral',subskills:['','','','',''],hb:0,ribbon:0});
      const step=n=>engine.evaluate(p,{...config,level:n});
      const later=[25,30,50,60,70,80,100].filter(n=>n>config.level);
      return '<dl>'+[['图鉴基础间隔',timer(p.seconds)],['当前面板间隔',timer(r.displayInterval)],['活力修正后',timer(r.interval)],['同等级无性格与副技能',timer(base.interval)],['间隔变化',pct(r.interval,base.interval)],...later.map(lv=>['Lv.'+lv+(lv>70?' 推演':''),timer(step(lv).interval)])].map(([k,v])=>'<div><dt>'+k+'</dt><dd>'+v+'</dd></div>').join('')+'</dl>';
    };
    const notes=[...new Set(r.warnings||[])].filter(note=>note&&!note.includes('副技能留空'));
    const expanded=[...results.querySelectorAll('details')].map(d=>d.open);
    results.innerHTML='<div class="rt-card rt-verdict">'+
      '<div class="rt-row"><h3>'+r.metricLabel+'</h3><b class="rt-delta">相对中位数 '+pct(r.metric,r.reference)+'</b></div>'+
      meter('当前个体',r.metric,true)+meter('同种中位',r.reference,false)+
      '<div class="rt-note"><strong>'+r.decision+'</strong>'+
      (pending?'<p>有已解锁的副技能尚未填写，暂按无加成试算。</p>':'')+suggestions(r)+'</div>'+
      '<details class="rt-how rt-growth"><summary>各等级表现与成长预览</summary><div></div></details>'+
      '<details class="rt-how"><summary>同种样本与毕业标准</summary>'+comparison(r)+
      '<p>比较'+r.metricLabel+'，固定种类、等级、食材和帮忙条件，随机生成性格与不重复的副技能。</p>'+
      '<p>25 种性格机会均等。每个金、蓝、白副技能的抽取权重分别为 2、6、12.5。对照组'+(config.goldLocks?'前 '+config.goldLocks+' 槽保底金技':'无金技保底')+'。活力固定，经验与回复类效果不会改变当前产能。</p>'+
      '<p>S+ ≥ 99%　 S ≥ 95%　 A ≥ 85%　 B ≥ 60%　 C ≥ 30%　 D &lt; 30%</p>'+
      '<p>本站以 Lv.50 起、评级 A 及以上为毕业参考。等级超过 70 的结果为模拟推算。</p></details></div>'+
      '<div class="rt-card rt-output"><div class="rt-row"><h3>'+period+'产能</h3><span>'+config.hours+' 小时估算</span></div>'+
      '<div class="rt-nums">'+numeric('树果 · 颗',num(r.berryCount),'每颗 '+num(r.unitBerry,0))+
      numeric('食材 · 份',num(r.foodCount),'食材率 '+num(r.foodRate,2)+'%')+
      numeric('技能 · 次',num(r.skills,2),'触发率 '+num(r.skillRate,2)+'%')+'</div>'+
      '<div class="rt-harvest"><span>'+berry(p)+p.fruit+' × '+num(r.berryCount)+'</span>'+foodList+'</div>'+
      '<div class="rt-row rt-total">预估能量 <b>'+num(r.total,0)+'</b></div>'+
      '<div class="rt-stacked">'+parts.map(([n])=>'<i style="width:'+Math.max(0,100*(n||0)/total)+'%"></i>').join('')+'</div>'+
      '<div class="rt-legend">'+parts.map(([n,label])=>'<span>'+label+' '+num(n,0)+'</span>').join('')+'</div>'+
      (r.skillOutput&&config.hours!==3?'<p>'+r.skillName+' · '+period+r.skillOutput.label+'约 '+num(r.skillOutput.count)+'。</p>':'')+
      '<p>食材按基础能量计，技能只计可直接折算的能量。</p>'+
      '<details class="rt-how"><summary>帮忙与技能明细</summary><dl>'+
      [['主技能',r.skillName+' · Lv.'+r.skillLevel],['帮忙间隔',timer(r.interval)],['预计帮忙',num(r.helps)+' 次'],['携带上限',num(r.carry)+' 个'],['满包后帮忙',num(r.overflowHelps)+' 次'],[config.pityMode?'含保底触发率':'基础触发率',num(r.effectiveSkillRate,2)+'%']].map(([t,v])=>'<div><dt>'+t+'</dt><dd>'+v+'</dd></div>').join('')+
      '</dl>'+notes.map(note=>'<p>'+note+'</p>').join('')+'</details>'+
      '<details class="rt-how"><summary>帮忙速度与等级对照</summary>'+speedRef()+'</details></div>';
    results.querySelectorAll('details').forEach((d,i)=>{d.open=!!expanded[i];});
    const growth=results.querySelector('.rt-growth');
    function renderGrowth() {
      if (growth.open&&!growth.querySelector('.rt-levels')) growth.lastElementChild.innerHTML=progression(r);
    }
    growth.ontoggle=renderGrowth;
    renderGrowth();
  }
  function update() {
    config=engine.normalize(p,config);
    renderChoices(); settings.render(p,config); renderSave(); renderResult();
    const state=snapshot();
    try {localStorage.setItem(key,JSON.stringify(state));} catch {}
    document.dispatchEvent(new CustomEvent('atlas:rating',{detail:state}));
  }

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
  get('reset').onclick=()=>{config=source(); renderPokemon(); update();};
  root.addEventListener('click',e=>{
    const btn=e.target.closest('button');
    if(!btn) return;
    const d=btn.dataset;
    if ('specialty' in d) {specialty=d.specialty;search();}
    if (d.pick) {
      picker.close();
      if (d.pick===p.id) return;
      const fresh=engine.defaultConfig(byId.get(d.pick));
      for (const k of ['level','camp','favorite','bonus','energy','sleepHours','checkHours','hb','goldLocks','map','favTypes','exFood','exBerry','hours','skillBoost','judge','pityMode']) fresh[k]=config[k];
      changeForm(d.pick,fresh);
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
    if (d.food) {
      const [i,j]=d.food.split('-').map(Number);
      config.slots[i]=j;update();
    }
  });
  function edit(el, commit) {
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
  window.openRating=changeForm;
  window.getRating=snapshot;
  window.detachRating=id=>{if(uid===id||id===undefined){uid=boundId=null;renderSave();}};
  let restored;
  try {restored=JSON.parse(localStorage.getItem(key));} catch {}
  if (!changeForm(restored?.id,restored?.config)) changeForm('25');
})();
