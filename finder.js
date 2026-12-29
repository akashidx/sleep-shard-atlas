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
  const splitFields=['split-a','split-b','split-duration'].map(get);
  for(const el of splitFields.slice(0,2)){
    for(const n of [10,11,13,15,20,25,30,40])el.add(new Option('× '+n/10,n));
  }
  controls.push(...splitFields);
  const storeKey = 'atlas-night-v1';
  const slider = get('first-score');
  // A partially typed total can shrink the slider. Keep its original preference.
  let firstPreference=Number(slider.value);
  const metric = get('rank-metric');
  const count = (id,p) => thresholds[id].findLast(entry=>p>=entry[0])[1];
  // Today's bonuses are an opt-in overlay. They never replace a saved manual plan.
  let seasonActive=false;
  f('form').insertAdjacentHTML('beforebegin',
    '<div id="night-season" hidden><div><strong>新年 2027</strong> <time></time>'+
    '<span id="night-season-power">睡意之力 <b></b></span><span id="night-season-shards">梦之碎片 <b></b></span>'+
    '<small id="night-season-first">首睡糖果 ×1.5 和美梦币在地图奖励中计算。</small></div>'+
    '<button type="button" id="night-season-apply" aria-pressed="false"></button>'+
    '<a href="#map-rewards" data-from-finder id="night-season-open">按活动计算地图奖励</a></div>');
  const seasonButton=get('night-season-apply'),seasonLink=get('night-season-open');
  const splitNote=document.querySelector('.split-sleep > p');
  const manualNote=source(splitNote);
  function currentSeason(){
    const today=window.AtlasSeason?.at();
    const visible=!!today?.week;
    get('night-season').hidden=!visible;
    if(!visible){seasonActive=false;seasonButton.setAttribute('aria-pressed','false');return null;}
    get('night-season-first').hidden=today.week!==1;
    const date=get('night-season').querySelector('time');
    date.dateTime=today.day;
    date.textContent=today.day.slice(5).replace('-','/');
    for(const key of ['power','shards']){
      const label=get('night-season-'+key);
      label.hidden=today[key]<=1;
      label.querySelector('b').textContent='×'+today[key];
    }
    const onlyMap=today.power===1&&today.shards===1;
    seasonButton.hidden=onlyMap;
    seasonLink.hidden=!onlyMap;
    if(onlyMap)seasonActive=false;
    seasonButton.setAttribute('aria-pressed',String(seasonActive));
    seasonButton.textContent=seasonActive?'恢复手动设置':'应用今日活动';
    return seasonActive?today:null;
  }
  const splitValues=()=>splitFields.map((el,i)=>i===2?+el.value:Math.max(+el.value,10*model.powerRate));
  seasonButton.onclick=()=>{seasonActive=!seasonActive;render();};
  document.addEventListener('atlas:camp-day',()=>{if(model)render();else currentSeason();});
  const snorlax = new Image(110,100);
  snorlax.loading='lazy';snorlax.src=AtlasFolio.src('night-help'); snorlax.alt='';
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
    const rows=visitorBands(map,score*model.powerRate,energy);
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
  // Use integer tenths throughout, including the exact boundary for a new visitor.
  function splitSession(map,energy,score,tenths){
    const power=Math.floor(energy*score*tenths/10);
    const visitors=count(map,power);
    const next=thresholds[map].find(([p])=>p>power);
    const gap=next?Math.ceil(next[0]*10/(score*tenths))-energy:0;
    return {power,visitors,gap};
  }
  function splitRanges(map,energy,score,boost1,boost2){
    const ranges=[];
    for(let first=1;first<score;first++){
      const a=splitSession(map,energy,first,boost1).visitors;
      const b=splitSession(map,energy,score-first,boost2).visitors;
      const last=ranges.at(-1);
      if(last&&last.a===a&&last.b===b)last.end=first;
      else ranges.push({a,b,start:first,end:first});
    }
    return ranges.map(r=>({...r,mid:Math.round((r.start+r.end)/2)}));
  }
  function displaySplitRanges(map,energy,score,boost1,boost2,first){
    const root=get('split-ranges');
    const key=[map,energy,score,boost1,boost2,window.AtlasLocale?.lang].join('/');
    if(root.dataset.key!==key){
      const groups=splitRanges(map,energy,score,boost1,boost2);
      const max=Math.max(...groups.map(r=>r.a+r.b));
      root.replaceChildren(...groups.map(({a,b,start,end,mid})=>{
        const btn=document.createElement('button');
        btn.type='button';
        Object.assign(btn.dataset,{start,end,mid});
        if(a+b===max)btn.className='is-best';
        const main=document.createElement('b'),sub=document.createElement('span');
        main.textContent=a+' + '+b+' = '+(a+b);
        sub.textContent=(start===end?start:start+'–'+end)+' '+(window.AtlasLocale?.lang==='en'&&end===1?'pt':translateSplit('分'));
        btn.append(main,sub);
        if(a+b===max){
          const tag=document.createElement('small');
          tag.textContent='只数最多';
          btn.appendChild(tag);
        }
        return btn;
      }));
      root.dataset.key=key;
    }
    const more=get('split-more');
    const expanded=more.getAttribute('aria-expanded')==='true';
    let extras=0;
    for(const btn of root.children){
      const selected=first>=+btn.dataset.start&&first<=+btn.dataset.end;
      const extra=!selected&&!btn.classList.contains('is-best');
      btn.setAttribute('aria-pressed',String(selected));
      if(extra)extras++;
      btn.hidden=extra&&!expanded&&root.childElementCount>4;
    }
    more.hidden=!extras||root.childElementCount<=4;
    more.textContent=expanded?'收起组合':'展开所有组合';
  }
  function compareIslands(){
    const details=get('split-maps');
    if(!model||!details.open||model.score<2)return;
    const {energy,score,map}=model,first=Number(slider.value);
    const [x,y]=splitValues();
    const data=window.AtlasStyles.islands;
    const key=[score,energy,x,y].join('/');
    const body=get('split-map-list');
    if(body.dataset.key!==key){
      body.replaceChildren(...Object.keys(thresholds).map(id=>{
        const row=document.createElement('tr');
        const name=document.createElement('th');
        name.scope='row';
        const link=document.createElement('a');
        link.href='#styles';link.textContent=data[id].name;
        link.onclick=()=>window.setStyleSearch(id,energy);
        name.append(link);row.append(name);
        row.dataset.map=id;
        row.insertCell().textContent=splitSession(id,energy,score,x).visitors;
        row.insertCell();
        row.insertCell().textContent=Math.max(...splitRanges(id,energy,score,x,y).map(r=>r.a+r.b));
        return row;
      }));
      body.dataset.key=key;
    }
    for(const row of body.rows){
      const id=row.dataset.map;
      row.setAttribute('aria-current',String(id===String(map)));
      const a=splitSession(id,energy,first,x).visitors,b=splitSession(id,energy,score-first,y).visitors;
      row.cells[2].textContent=a+' + '+b+' = '+(a+b);
      row.cells[2].classList.toggle('is-max',a+b===Number(row.cells[3].textContent));
    }
  }
  get('split-maps').addEventListener('toggle',compareIslands);
  const translateSplit=s=>window.AtlasLocale?.t(s,'sleep')||s;
  function formatSplitTime(minutes){
    const h=Math.floor(minutes/60),m=minutes%60;
    const [hours,mins]=({en:[' h ',' min'],ko:['시간 ','분'],ja:['時間','分'],'zh-Hant':['小時','分鐘']})[window.AtlasLocale?.lang]||['小时','分钟'];
    return '≈ '+((h?h+hours:'')+(m?m+mins:'')).trim();
  }
  function split() {
    if(!model)return;
    const {island,energy,score,map}=model;
    const valid=score>=2;
    for(const id of ['split-controls','split-plan','split-breakdown','split-time-note','split-maps'])get(id).hidden=!valid;
    get('split-data').replaceChildren();
    text('split-basis',names[island-1]+' · 共 '+score+' 分');
    if(!valid) {text('split-summary','至少需要 2 分才能进行分配。');return;}
    slider.max=score-1;
    slider.value=Math.min(score-1,firstPreference);
    const first=Number(slider.value),second=score-first;
    text('split-first',first+' 分');text('split-second',second+' 分');
    const [boost1,boost2,full]=splitValues();
    if(model.season){
      text('split-basis',names[island-1]+' · ×'+boost1/10+' / ×'+boost2/10+' · 碎片 ×'+model.bonus.event);
    }
    displaySplitRanges(map,energy,score,boost1,boost2,first);
    compareIslands();
    const estimate=(prefix,points,boost)=>{
      const {power,gap,visitors}=splitSession(map,energy,points,boost);
      if(prefix){
        const minutes=Math.round(points*full/100);
        text(prefix+'-time',formatSplitTime(minutes));
        text(prefix+'-power',fmt(power));
        text(prefix+'-gap',gap?'+'+fmt(gap):'已达上限');
      }
      // A boosted session can leave the reward table. Counts still use known thresholds.
      const samples=sets[model.type].shards;
      if(power<samples[0][0]*100||power>samples.at(-1)[0]*100)return [visitors,null,null,null];
      const r=reward(power,island,{incense:'none',event:model.season?model.bonus.event:1});
      return [visitors,Number(r.shards),Number(r.research),Number(r.combined)];
    };
    const one=estimate(null,score,boost1),a=estimate('split-a',first,boost1),b=estimate('split-b',second,boost2);
    const total=a.map((v,i)=>v==null||b[i]==null?null:v+b[i]);
    const short=Math.min(first,second)*full<9000;
    get('split-time-note').classList.toggle('is-short',short);
    text('split-time-note',short?'有一觉折算不足 90 分钟。每觉通常需记录至少 90 分钟，第二觉可能受当天剩余分数限制。时长仅供换算。':'时长由分数等比换算，仅作参考。实际计分以游戏记录为准。');
    const header=['方案','只数','梦之碎片','研究 EXP','合计'];
    const rows=[['一觉睡完',one],['第一次',a],['第二次',b],['分睡合计',total]];
    get('split-data').innerHTML='<table><thead><tr>'+header.map(k=>'<th scope="col">'+k+'</th>').join('')+'</tr></thead><tbody>'+rows.map(([k,v])=>'<tr><th scope="row">'+k+'</th>'+v.map(t=>'<td>'+(t==null?'—':fmt(t))+'</td>').join('')+'</tr>').join('')+'</tbody></table>';
    const delta=i=>total[i]===one[i]?'相同':(total[i]>one[i]?'多 ':'少 ')+fmt(Math.abs(total[i]-one[i]))+(i===0?' 只':'');
    if(one[3]==null||total[3]==null)text('split-summary','部分睡意之力超出采样范围。保留只数，缺少的收益用横线表示。');
    else text('split-summary','与一觉睡完相比，分睡的研究只数'+delta(0)+'，碎片与 EXP 合计'+delta(3)+'。实际分睡还需满足游戏的睡眠时长要求。');
  }
  function render() {
    const energy=parse(f('strength')), score=parse(f('score')), island=+f('island').value;
    const season=currentSeason(),powerRate=season?.power||1;
    const type=f('type').value, power=Math.floor(score*energy*powerRate), map=island===8?10001:island;
    const manual=Number(f('event').value);
    const bonus={incense:f('incense').value,event:season&&manual>=1?Math.max(manual,season.shards):manual};
    model={energy,score,island,type,power,map,bonus,season,powerRate};
    splitNote.textContent=season?'本次分睡已计入活动。睡意和碎片各取较高倍率，不计熏香和露营券。':manualNote;
    const sections=[document.querySelector('.night-columns'),document.querySelector('.split-sleep')];
    const validScore=score>=1&&score<=100;
    f('strength').setAttribute('aria-invalid',String(!Number.isFinite(energy)));
    f('score').setAttribute('aria-invalid',String(!validScore));
    f('event').setAttribute('aria-invalid',String(!(bonus.event>=1)));
    const valid=validScore && Number.isSafeInteger(power);
    text('finder-power',valid?fmt(power):'—');
    text('finder-equiv',valid?fmt(power/100):'—');
    const mod=[powerRate>1?'睡意之力 ×'+powerRate:'',bonus.incense==='none'?'':source(f('incense').selectedOptions[0]),bonus.event===1?'':'碎片活动 ×'+bonus.event].filter(Boolean).join(' · ');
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
    seasonActive=false;
    f('form').reset();for(const el of splitFields)el.selectedIndex=0;
    get('split-more').setAttribute('aria-expanded','false');
    firstPreference=30;metric.selectedIndex=0;
    toggleExtras(false);render();
  };
  for(const el of splitFields)el.onchange=()=>{if(model){split();persist();}};
  get('split-more').onclick=e=>{
    const btn=e.currentTarget;
    btn.setAttribute('aria-expanded',String(btn.getAttribute('aria-expanded')!=='true'));
    split();
  };
  get('split-ranges').onclick=e=>{
    const btn=e.target.closest('button[data-mid]');
    if(!model||!btn)return;
    firstPreference=Number(btn.dataset.mid);
    split();persist();
  };
  document.addEventListener('atlas:translated',split);
  slider.oninput=()=>{firstPreference=Number(slider.value);split();if(model)persist();};
  metric.onchange=()=>{if(model){renderRanks();persist();}};
  get('go-styles').onclick=()=>{if(model)window.setStyleSearch(model.map,model.energy);};
  get('go-chart').onclick=()=>{if(model)window.focusAtlasChart(model.power,metric.value,model.type);};
  restore();
  render();
})();
