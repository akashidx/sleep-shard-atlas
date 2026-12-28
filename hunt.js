(() => {
  const get = key => document.getElementById('hunt-' + key);
  const catalog = new Map(ENCOUNTER_CATALOG.map(p=>[String(p.id),p]));
  const species = get('species'), island = get('island');
  let powers = [], excluded = new Set();
  const buttons = Array.from('一二三四五六日', (day,i)=>{
    const b = document.createElement('button');
    b.type='button';
    b.innerHTML='<span>周'+day+'</span><b></b>';
    b.addEventListener('click',()=>{
      if (excluded.has(i)) excluded.delete(i);
      else excluded.add(i);
      draw();
      saveTarget();
    });
    get('days').append(b);
    return b;
  });
  const num=new Map((window.AtlasDex||[]).map(p=>[String(p.id),p.number]));
  const number=p=>p.dexNumber||p.dex||num.get(String(p.id))||p.id;
  for (const p of Array.from(catalog.values()).sort((a,b)=>number(a)-number(b))) species.add(new Option(p.name,p.id));
  const tag=document.createElement('span');
  tag.id='hunt-origin';
  tag.className='ec-source-chip';
  get('title').append(tag);
  const boost = document.createElement('p');
  boost.className = 'enc-season-hunt';
  boost.hidden = true;
  boost.textContent = '新年活动 · 所选周在该岛的相遇概率小幅提升，下方仍按平时概率估算。';
  get('explain').after(boost);
  const compare=document.createElement('a');
  compare.id='hunt-compare';
  compare.href='#enc-multi';
  compare.textContent='带入目标和夜晚，比较各岛一周概率 →';
  compare.addEventListener('click',event=>{
    if (event.defaultPrevented || event.ctrlKey || event.metaKey || event.shiftKey || event.altKey) return;
    document.getElementById('enc-multi')?.dispatchEvent(new CustomEvent('atlas:compare-week',{
      detail:{id:species.value,excluded:[...excluded],powers:powers.slice()}
    }));
  });
  get('total').after(compare);
  const huntKey='sleep-atlas.hunt.v1';
  function saveTarget() {
    try {
      localStorage.setItem(huntKey, JSON.stringify({species:species.value,island:island.value,excluded:[...excluded]}));
    } catch { /* Storage may be disabled. Keep this session usable. */ }
  }
  function restoreTarget() {
    let saved, legacy;
    try {
      saved=JSON.parse(localStorage.getItem(huntKey));
      if(!saved)legacy=JSON.parse(localStorage.getItem('sleep-atlas.week.v1'))?.draft;
    } catch { /* Restore defaults on a bad saved draft. */ }
    const id=saved?.species??legacy?.['hunt-species'];
    if(typeof id==='string'&&catalog.has(id)){
      species.value=id;
      if(Array.isArray(saved?.excluded)){
        excluded=new Set(saved.excluded.filter(i=>Number.isInteger(i)&&i>=0&&i<buttons.length));
      }
      selectIsland(saved?.island??legacy?.['hunt-island']);
      if(legacy)saveTarget();
    }else selectIsland();
  }
  let revision=0;
  function draw() {
    const entry = catalog.get(species.value);
    if (!entry) return;
    const curve=entry.series.find(s=>s.island===island.value);
    if(!curve)return;
    const monday=window.AtlasWeek?.dates?.()[0];
    const week=monday && window.AtlasSeason?.at(monday).week;
    boost.hidden=!window.AtlasSeasonEncounter?.boosted(week,entry.id,island.value);
    const token=++revision, key=AtlasBoot.sleep[entry.sleep];
    if(!AtlasBoot.has(key)){
      if(!powers.length||get('title').closest('[hidden]'))return;
      get('label').textContent='正在加载'+entry.name+'的相遇曲线…';
      get('value').textContent='—';get('explain').textContent=get('note').textContent=tag.textContent='';
      for(const b of buttons){b.disabled=true;b.lastElementChild.textContent='—';b.title=''}
      AtlasBoot.need(key).then(()=>{
        if(token===revision)draw();
      },()=>{
        if(token!==revision)return;
        const retry=document.createElement('button');
        retry.type='button';retry.textContent='重试';retry.onclick=draw;
        get('label').replaceChildren('相遇曲线加载失败，',retry);
      });
      return;
    }
    const {rows}=curve;
    tag.dataset.simulated=!!curve.simulated;
    tag.textContent=curve.simulated?'模拟估计':'RaenonX 原表';
    let miss=1, nights=0, gaps=0;
    buttons.forEach((btn,i)=>{
      const p=powers[i];
      const available = Number.isSafeInteger(p) && p>=rows[0][0]*100 && p<=rows.at(-1)[0]*100;
      const enabled=available&&!excluded.has(i);
      btn.disabled=!available;
      btn.setAttribute('aria-pressed',String(enabled));
      let caption='无数据';
      if (available) {
        const sample=rows.reduce((a,b)=>Math.abs(a[0]*100-p)<=Math.abs(b[0]*100-p)?a:b);
        if (enabled) {
          miss*=1-sample[1]/100;
          nights++;
        }
        caption=sample[1].toFixed(2)+'%';
        btn.title='睡意之力 '+p.toLocaleString('zh-CN')+' · 采样点 '+(sample[0]*100).toLocaleString('zh-CN');
      } else {gaps++;btn.title='睡意之力无效或超出已收录范围';}
      btn.lastElementChild.textContent=caption;
    });
    get('label').textContent=nights?entry.name+' · '+nights+' 晚 · 至少遇到一次的概率'+(curve.simulated?'（模拟）':''):gaps===buttons.length?'本周暂无可计算的夜晚':'请选择要计入的夜晚';
    const rounded=(100*(1-miss)).toFixed(2);
    get('value').textContent=!nights?'—':miss>0&&rounded==='100.00'?'>99.99%':rounded+'%';
    get('explain').textContent='沿用上方每日睡意之力（含好眠日倍率），按「'+island.value+'」和「'+entry.sleep+'」估算。点击日期可排除或重新计入。';
    get('note').textContent=(gaps?gaps+' 晚缺少有效采样，未计入。':'')+'按各晚相互独立估算，使用最近采样点。结果为 1 减去各晚都没遇到的概率，未计入活动出场率提升与熏香。';
  }
  function selectIsland(preferred) {
    const entry=catalog.get(species.value);
    const prior=preferred||island.value;
    island.replaceChildren(...entry.series.map(s=>new Option(s.island+(s.simulated?' · 模拟':' · 原表'),s.island)));
    if (entry.series.some(s=>s.island===prior)) island.value=prior;
    get('img').src=window.AtlasArt?.pokemon?.[entry.id]||entry.portrait||window.AtlasArt?.pokemon?.[number(entry)]||'';
    draw();
  }
  island.addEventListener('change',()=>{draw();saveTarget();});
  species.addEventListener('change',()=>{selectIsland();saveTarget();});
  document.addEventListener('atlas:week-powers',e=>{powers=e.detail;draw();});
  document.getElementById('enc-to-week').addEventListener('click',()=>{
    species.value=document.getElementById('enc-species').value;
    excluded.clear();
    selectIsland(document.getElementById('enc-island').value);
    saveTarget();
  });
  restoreTarget();
  // Also hydrate when the calculator bundle was deferred until after week.init().
  document.dispatchEvent(new Event('atlas:request-week-powers'));
})();
