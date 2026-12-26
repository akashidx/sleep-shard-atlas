(() => {
  'use strict';
  const get = id => document.getElementById(id);
  const f = id => get('finder-'+id);
  const fmt = n => n.toLocaleString('zh-CN');
  const text = (id,t) => { get(id).textContent=t; };
  const sets = {balanced:{shards:DATA,research:RESEARCH,combined:COMBINED},dozing:DOZING,snoozing:SNOOZING,slumbering:SLUMBERING};
  const thresholds = {"1": [[0, 3], [965232, 4], [2073695, 5], [4626380, 6], [8331417, 7], [19563553, 8]], "2": [[0, 3], [1574330, 4], [3511234, 5], [7162381, 6], [13488264, 7], [30491710, 8]], "3": [[0, 3], [1829448, 4], [4626380, 5], [9935824, 6], [19563553, 7], [43706487, 8]], "4": [[0, 3], [2821380, 4], [7162381, 5], [15469184, 6], [28772756, 7], [65693395, 8]], "5": [[0, 3], [3153520, 4], [7730435, 5], [16659808, 6], [30491710, 7], [68664245, 8]], "6": [[0, 3], [6010340, 4], [14339760, 5], [30491720, 6], [49915476, 7], [97371672, 8]], "7": [[0, 3], [6010340, 4], [14339760, 5], [30491720, 6], [49915476, 7], [97371672, 8]], "10001": [[0, 3], [6010340, 4], [14339760, 5], [30491720, 6], [49915476, 7], [97371672, 8]], "10002": [[0, 3], [6010340, 4], [14339760, 5], [30491720, 6], [49915476, 7], [97371672, 8]]};
  const source=o=>window.AtlasLocale?.source?.(o)??o.textContent;
  const names = [...f('island').options].map(source);
  const keys = ['shards','research','combined'];
  const controls = ['island','strength','score','type','incense','event'].map(f);
  const storeKey = 'atlas-night-v1';
  const slider = get('first-score');
  // A partially typed total can shrink the slider. Keep its original preference.
  let firstPreference=Number(slider.value);
  const metric = get('rank-metric');
  const count = (id,p) => thresholds[id].findLast(entry=>p>=entry[0])[1];
  const base = {incense:'none',event:1};
  const snorlax = new Image(110,100);
  snorlax.loading='lazy';snorlax.src=AtlasArt.ui.snorlax; snorlax.alt='';
  document.querySelector('.rank-progress').append(snorlax);
  const parse = field => {
    const s=field.value.trim().normalize('NFKC');
    const n=/^(?:\d+|\d{1,3}(?:,\d{3})+)$/.test(s)?Number(s.replaceAll(',','')):NaN;
    return Number.isSafeInteger(n)?n:NaN;
  };
  function toggleExtras(show) {
    get('night-extras').hidden=!show;
    get('night-bonus').setAttribute('aria-expanded',String(show));
  }
  function restore() {
    try {
      const obj=JSON.parse(localStorage.getItem(storeKey));
      if(!obj) return;
      for(const c of [...controls,metric]) {
        if(typeof obj[c.id]!=='string' || (c.options && ![...c.options].some(o=>o.value===obj[c.id])))continue;
        c.value=obj[c.id];
      }
      const preference=Number(obj[slider.id]);
      if(Number.isInteger(preference)&&preference>=1&&preference<=99)firstPreference=preference;
      toggleExtras(f('incense').value!=='none'||Number(f('event').value)!==1);
    } catch {}
  }
  function persist() {
    try{localStorage.setItem(storeKey, JSON.stringify({...Object.fromEntries([...controls,metric].map(c=>[c.id,c.value])),[slider.id]:String(firstPreference)}));}catch{}
  }
  let model;
  const reward = (power,island,bonus) => WEEK_ENGINE.night(sets,model.type,island,power,bonus);
  function renderRanks() {
    const {power,island,bonus} = model;
    const board=get('night-ranking');
    const key=metric.value;
    const ranked=names.map((name,i)=>({name,i:i+1,value:Number(reward(power,i+1,bonus)[key])})).sort((a,b)=>b.value-a.value);
    const best=ranked[0], now=ranked.find(item=>item.i===island);
    const diff=best.value-now.value;
    const ties=ranked.filter(item=>item.value===best.value).length;
    text('rank-insight', diff ? best.name+'最高，比当前岛屿多 '+fmt(diff)+'。' : ties===8?'八座岛屿的预估收益相同。':now.name+(ties>1?'与另 '+(ties-1)+' 座岛屿并列第一。':'在当前条件下收益最高。'));
    board.replaceChildren();
    for(const item of ranked) {
      const btn=document.createElement('button');
      btn.setAttribute('aria-pressed',String(item.i===island));
      btn.type='button';
      btn.innerHTML='<span>'+item.name+'</span><i><i style="width:'+(100*item.value/(best.value||1))+'%"></i></i><b>'+fmt(item.value)+'</b>';
      btn.addEventListener('click',()=>{
        f('island').value=item.i;
        render();
        board.querySelector('[aria-pressed=true]')?.focus({preventScroll:true});
      });
      board.appendChild(btn);
    }
  }
  function progress() {
    const {map,energy}=model;
    const {name,levels}=AtlasStyles.islands[map];
    const idx=levels.findLastIndex(row=>row[1]<=energy);
    const [level,start]=levels[idx], next=levels[idx+1];
    text('island-now',name+' · 当前段位');
    text('island-level',level);
    text('level-note',next?'距离'+next[0]+'还差 '+fmt(next[1]-energy)+' 能量':'已到达本岛最高段位');
    get('level-track').value=next?(energy-start)/(next[1]-start):1;
    get('level-track').setAttribute('aria-label',get('level-note').textContent);
  }
  const target=get('night-friends');
  let nearby=!window.IntersectionObserver, loading='';
  if(!nearby)new IntersectionObserver(([entry])=>{
    nearby=entry.isIntersecting;
    if(nearby&&model)friends();
  },{rootMargin:'260px'}).observe(target.parentElement);
  function friends() {
    const {island,power,type}=model;
    const list=get('night-friends');
    list.replaceChildren();
    const sleep=source(f('type').selectedOptions[0]);
    if(type==='balanced'){
      text('night-friends-note','请选择具体的睡眠类型，查看本岛相遇概率。没有特征时暂无对应的概率表。');
      return;
    }
    if(!AtlasBoot.has(type)){
      text('night-friends-note','正在加载本睡眠类型的相遇概率…');
      if(!nearby||loading===type)return;
      loading=type;
      AtlasBoot.need(type).then(()=>{
        if(loading===type)loading='';
        if(model?.type===type)friends();
      },()=>{
        if(loading===type)loading='';
        if(model?.type!==type)return;
        text('night-friends-note','相遇概率暂未加载，其他计算不受影响。');
        const retry=document.createElement('button');
        retry.type='button';retry.textContent='重试';retry.onclick=friends;
        list.replaceChildren(retry);
      });
      return;
    }
    const candidates=[];
    for(const p of ENCOUNTER_CATALOG) {
      if(p.sleep!==sleep)continue;
      const data=p.series.find(s=>s.island===names[island-1]);
      if(!data || data.rows[0][0]*100>power || data.rows.at(-1)[0]*100<power)continue;
      const row=data.rows.reduce((a,b)=>Math.abs(a[0]*100-power)<=Math.abs(b[0]*100-power)?a:b);
      if(row[1]>0)candidates.push({p,row,simulated:data.simulated});
    }
    for(const {p,row,simulated} of candidates.sort((a,b)=>b.row[1]-a.row[1]).slice(0,3)) {
      const a=document.createElement('a');
      a.href='#enc-analysis';
      a.title='查看'+p.name+'的相遇曲线 · 采样睡意之力 '+fmt(row[0]*100);
      const icon=new Image(38,38);
      icon.alt=''; icon.loading='lazy';icon.src=AtlasArt.pokemon[p.id];
      const number=document.createElement('b');
      number.textContent=(simulated?'≈ ':'')+row[1].toFixed(2)+'%';
      a.append(icon,p.name,number);
      a.addEventListener('click',e=>{
        if(e.ctrlKey||e.metaKey||e.shiftKey||e.altKey)return;
        // Let navigation choose the new route before scheduling the selection.
        setTimeout(()=>!get('encounter').hidden&&AtlasBoot.run('matches',()=>{
          for(const [id,v] of [['species',p.id],['island',names[island-1]],['unit','power'],['value',fmt(power)]]) {
            const field=get('enc-'+id);
            field.value=v;
            field.dispatchEvent(new Event(id==='value'?'input':'change',{bubbles:true}));
          }
        }));
      });
      list.append(a);
    }
    text('night-friends-note',candidates.length?'按最近采样点排序，≈ 为模拟估算。':'当前条件下暂无可展示的非零相遇数据。');
  }
  function visitorBands(map,score,strength){
    const power=score*strength;
    return thresholds[map].map(([required,visitors],i,all)=>{
      const minimum=Math.ceil(required/score);
      return {visitors,required,minimum,gap:Math.max(0,minimum-strength),
        current:power>=required && (!all[i+1]||power<all[i+1][0])};
    });
  }
  function showBands(){
    const {map,score,energy}=model;
    const rows=visitorBands(map,score,energy);
    const current=rows.findIndex(r=>r.current),next=rows[current+1];
    f('steps').hidden=false;
    f('visitors').textContent=rows[current].visitors+' / '+rows.at(-1).visitors;
    const goal=f('goal');
    goal.replaceChildren(next?'下一档还需能量':'已达本岛基础只数上限');
    if(next){
      const difference=document.createElement('b');
      difference.textContent=' +'+fmt(next.gap);
      goal.append(difference);
    }
    f('bands').replaceChildren(...rows.map(row=>{
      const tr=document.createElement('tr');
      if(row.current)tr.setAttribute('aria-current','true');
      for(const [i,v] of [row.visitors,row.required,row.minimum].entries()){
        const cell=document.createElement(i?'td':'th');
        if(!i)cell.scope='row';
        cell.textContent=fmt(v);
        if(!i&&row.current){
          const tag=document.createElement('small');tag.textContent='当前';cell.append(tag);
        }
        tr.append(cell);
      }
      return tr;
    }));
  }
  function split() {
    if(!model)return;
    const {island,energy,score,map}=model;
    const valid=score>=2;
    get('split-controls').hidden=!valid;
    get('split-data').replaceChildren();
    text('split-basis',names[island-1]+' · 共 '+score+' 分');
    if(!valid) {text('split-summary','至少需要 2 分才能进行分配。');return;}
    slider.max=score-1;
    slider.value=Math.min(score-1,firstPreference);
    const first=Number(slider.value), second=score-first;
    text('split-first',first+' 分'); text('split-second',second+' 分');
    const session = s => {
      const p=energy*s, r=reward(p,island,base);
      return [count(map,p),Number(r.shards),Number(r.research),Number(r.combined)];
    };
    const one=session(score),a=session(first),b=session(second),total=a.map((v,i)=>v+b[i]);
    const header=['方案','只数','梦之碎片','研究 EXP','合计'];
    const rows=[['一觉睡完',one],['第一次',a],['第二次',b],['分睡合计',total]];
    get('split-data').innerHTML='<table><thead><tr>'+header.map(k=>'<th scope="col">'+k+'</th>').join('')+'</tr></thead><tbody>'+rows.map(([k,v])=>'<tr><th scope="row">'+k+'</th>'+v.map(t=>'<td>'+fmt(t)+'</td>').join('')+'</tr>').join('')+'</tbody></table>';
    const delta=i=>total[i]===one[i]?'相同':(total[i]>one[i]?'多 ':'少 ')+fmt(Math.abs(total[i]-one[i]))+(i===0?' 只':'');
    text('split-summary','与一觉睡完相比，分睡的研究只数'+delta(0)+'，碎片与 EXP 合计'+delta(3)+'。实际分睡还需满足游戏的睡眠时长要求。');
  }
  function render() {
    const energy=parse(f('strength')), score=parse(f('score')), island=+f('island').value;
    const type=f('type').value, power=score*energy, map=island===8?10001:island;
    const bonus={incense:f('incense').value,event:Number(f('event').value)};
    model={energy,score,island,type,power,map,bonus};
    const sections=[document.querySelector('.night-columns'),document.querySelector('.split-sleep')];
    const validScore=score>=1&&score<=100;
    f('strength').setAttribute('aria-invalid',String(!Number.isFinite(energy)));
    f('score').setAttribute('aria-invalid',String(!validScore));
    f('event').setAttribute('aria-invalid',String(!(bonus.event>=1)));
    const valid=validScore && Number.isSafeInteger(power);
    text('finder-power',valid?fmt(power):'—');
    text('finder-equiv',valid?fmt(power/100):'—');
    const mod=[bonus.incense==='none'?'':source(f('incense').selectedOptions[0]),bonus.event===1?'':'碎片活动 ×'+bonus.event].filter(Boolean).join(' · ');
    text('night-modifiers',mod);
    try {
      if(!Number.isFinite(energy))throw Error('请输入非负整数能量。');
      if(!validScore)throw Error('睡眠分数应为 1 至 100 的整数。');
      if(!valid)throw Error('睡意之力过大，无法精确计算。');
      const result=reward(power,island,bonus);
      for(const k of keys) f(k).textContent=fmt(result[k]);
      f('badge').textContent=result.interpolated?'插值估算':'原始采样点';
      f('detail').textContent='';
      sections.forEach(s=>s.hidden=false);
      showBands();
      renderRanks();
      progress();
      friends();
      split();
      persist();
    } catch(e) {
      model=null;f('steps').hidden=true;
      f('detail').textContent=e.message;
      f('badge').textContent='';
      keys.forEach(k=>f(k).textContent='—');
      sections.forEach(s=>s.hidden=true);
    }
  }
  get('night-bonus').onclick=()=>toggleExtras(get('night-extras').hidden);
  f('form').onsubmit=e=>e.preventDefault();
  f('form').addEventListener('input',render);
  f('strength').onblur=()=>{if(Number.isFinite(parse(f('strength')))){ f('strength').value=fmt(parse(f('strength'))); if(model)persist(); }};
  get('night-reset').onclick=()=>{
    f('form').reset(); firstPreference=30;metric.selectedIndex=0;
    toggleExtras(false);render();
  };
  slider.oninput=()=>{firstPreference=Number(slider.value);split();if(model)persist();};
  metric.onchange=()=>{if(model){renderRanks();persist();}};
  get('go-styles').onclick=()=>{if(model)window.setStyleSearch(model.map,model.energy);};
  get('go-chart').onclick=()=>{if(model)window.focusAtlasChart(model.power,metric.value,model.type);};
  restore();
  render();
})();
