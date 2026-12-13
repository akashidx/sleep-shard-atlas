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
  function draw() {
    const entry = catalog.get(species.value);
    if (!entry) return;
    const curve=entry.series.find(s=>s.island===island.value);
    if(!curve)return;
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
    get('label').textContent=nights?'选中 '+nights+' 晚，至少遇到一次'+entry.name+'的概率'+(curve.simulated?'（模拟）':''):'请选择要计入的夜晚';
    get('value').textContent=nights?(100*(1-miss)).toFixed(2)+'%':'—';
    get('explain').textContent='沿用上方每天的能量和分数，假设选中的夜晚都是「'+entry.sleep+'」。点击日期可排除或重新计入。';
    get('note').textContent=(gaps?gaps+' 晚缺少有效采样，未计入。':'')+'按各晚相互独立估算，使用最近采样点。结果为 1 减去各晚都没遇到的概率，未计入活动或熏香。';
  }
  function selectIsland(preferred) {
    const entry=catalog.get(species.value);
    const prior=preferred||island.value;
    island.replaceChildren(...entry.series.map(s=>new Option(s.island+(s.simulated?' · 模拟':' · 原表'),s.island)));
    if (entry.series.some(s=>s.island===prior)) island.value=prior;
    get('img').src=window.AtlasArt?.pokemon?.[entry.id]||entry.portrait||window.AtlasArt?.pokemon?.[number(entry)]||'';
    draw();
  }
  island.addEventListener('change',draw);
  species.addEventListener('change',()=>selectIsland());
  document.addEventListener('atlas:week-powers',e=>{powers=e.detail;draw();});
  document.getElementById('enc-to-week').addEventListener('click',()=>{
    species.value=document.getElementById('enc-species').value;
    excluded.clear();
    selectIsland(document.getElementById('enc-island').value);
  });
  selectIsland();
})();
