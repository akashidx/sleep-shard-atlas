(() => {
 'use strict';
 window.installRatingSettings = (root,onEdit) => {
  const get=k=>document.getElementById('rs-'+k);
  const engine=AtlasEval, maps=engine.maps;
  const option=(v,n)=>'<option value="'+v+'">'+n+'</option>';
  const list=(obj,f)=>Object.entries(obj).map(([id,v])=>option(id,f(v))).join('');
  const types=['','一般','火','水','电','草','冰','格斗','毒','地面','飞行','超能力','虫','岩石','幽灵','龙','恶','钢','妖精'];
  const berries=Object.fromEntries(AtlasDex.map(p=>[p.type,p.fruit]));
  const icons=t=>'<img loading="lazy" decoding="async" alt="" src="'+AtlasArt.berry[types.indexOf(t)]+'">';
  const pack=get('pack'),interval=s=>Math.floor(Math.round(s)/60)+'分'+String(Math.round(s)%60).padStart(2,'0')+'秒';
  const groups=[
    ['树果与速度',['fruitS','helperBonus','speedM','speedS']],
    ['食材与持有',['ingM','ingS','invL','invM','invS']],
    ['主技能',['skillM','skillS','lvM','lvS']],
    ['经验与其他',['expR','expSleep','energy','dream']]
  ];
  const bySkill=new Map(engine.subskills.map(s=>[s.id,s]));
  let p,c,lastBerries;
  const setOptions=(el,markup)=>{
    if(el.dataset.html!==markup){el.innerHTML=markup;el.dataset.html=markup;}
  };
  get('judge').innerHTML=option('auto','按专长自动选择')+list(engine.judgeOptions,n=>n);
  get('branch').innerHTML=engine.mew.map(item=>option(item.id,item.name+' · '+item.rate+'%')).join('');
  get('map').innerHTML=option(0,'手动设置')+list(maps,island=>island.name);
  get('ribbon').innerHTML=engine.ribbonHours.map(h=>option(h,h?h+' 小时':'无缎带')).join('');
  get('group').innerHTML=groups.map(([name,ids])=>'<div><b>'+name+'</b><div>'+ids.map(id=>{
    const s=bySkill.get(id);
    return '<button type="button" title="'+s.description+'" data-quick="'+s.id+'" data-rarity="'+s.rarity+'">'+s.name+'</button>';
  }).join('')+'</div></div>').join('');

  function renderBerries() {
    const island=maps[c.map];
    get('favorite').hidden=!!island;
    const box=get('berries');
    box.hidden=!island;
    if(!island)return;
    const key=JSON.stringify([c.map,c.favTypes,c.exBerry,c.exFood,c.hours,c.fullBag]);
    if(lastBerries===key)return;
    lastBerries=key;
    const group=(name,items,text)=>{
      const enabled=c[name],full=enabled.length===3;
      return '<div class="rs-caption">'+text+'</div><div class="rs-btns">'+items.map(t=>{
        const k=enabled.indexOf(t);
        return '<button type="button" data-list="'+name+'" data-type="'+t+'" aria-label="'+t+'系 '+berries[t]+'" title="'+berries[t]+'" aria-pressed="'+(k>=0)+'"'+(name==='favTypes'&&full&&k<0?' disabled':'')+'>'+icons(t)+t+(k>=0&&name==='favTypes'?'<sup>'+(k+1)+'</sup>':'')+'</button>';
      }).join('')+'</div>';
    };
    const fixed=island.types.length>0;
    const ex=island.boost,whistle=c.hours===3;
    const markup=fixed?'<div class="rs-current">喜好树果 '+island.types.map(t=>'<span>'+icons(t)+berries[t]+'</span>').join('')+'</div>':
     group('favTypes',types.slice(1),'喜好树果 · '+c.favTypes.length+'/3')+
     (ex&&!whistle?'<p>首选属性的帮忙间隔缩短 '+island.boost+'%，非喜好属性延长 '+island.penalty+'%。再次点选可取消。</p>':'')+
     (ex&&c.favTypes.length?(c.fullBag||whistle?'':group('exFood',c.favTypes,'每次采集多 1 个食材'))+group('exBerry',c.favTypes,'树果能量 ×2.4'):'');
    const focus=box.contains(document.activeElement)?document.activeElement.dataset:null;
    box.innerHTML=markup;
    if(focus)box.querySelector('[data-list="'+focus.list+'"][data-type="'+focus.type+'"]')?.focus({preventScroll:true});
  }

  function render(mon,config){
    p=mon;c=config;
    const r=engine.evaluate(p,c);
    if(!r.valid)return;
    const whistle=c.hours===3,island=maps[c.map];
    const own=Number(r.active.includes('helperBonus'));
    const skill=r.skillLevel===r.skillCap?'技能满级':'技能 Lv.'+r.skillLevel;
    get('brief').textContent=[(island?.name||'岛屿')+' +'+c.bonus+'%',whistle?'帮手哨':c.energy===100?'满活力':'活力 '+c.energy+'%',whistle?'3 小时':r.fullBag?'全天满包':skill,c.hours===168?'一周':''].filter(Boolean).join(' · ');
    const bag=get('fullbag');
    bag.hidden=!engine.canFullBag(p);
    bag.querySelector('small').textContent=whistle?'帮手哨不受背包限制，仍可获得食材':'只收树果，不采食材、不发动技能';
    get('helpers').querySelectorAll('button').forEach(b=>b.setAttribute('aria-pressed',String(+b.dataset.helpers===c.hb)));
    get('helper-note').textContent=own?'自己另计 1 层':'不含自己';
    get('helper-total').textContent='队友 '+c.hb+' 层 + 自己 '+own+' 层，共 '+(c.hb+own)+' 层帮手奖励。计入帮忙速度副技能后，帮忙间隔缩短 '+r.reduction+'%（上限 35%）。';
    get('period-note').hidden=!whistle;
    get('period').querySelectorAll('button').forEach(b=>b.setAttribute('aria-pressed',Number(b.dataset.hours)===c.hours));
    get('shine').hidden=!engine.canShine(p);
    root.querySelector('#rt-choose').classList.toggle('rs-shiny',c.shiny);
    get('scale').textContent=c.bonus+'%';get('range').value=c.bonus;
    const evoMax=engine.defaultConfig(p).evolutions;
    setOptions(get('evolutions'),Array.from({length:evoMax+1},(_,n)=>option(n,n+' 次')).join(''));
    get('evolutions').disabled=!evoMax;
    setOptions(get('skill-lv'),Array.from({length:Math.max(c.skillLevel,r.skillCap)},(_,n)=>option(n+1,'Lv.'+(n+1)+(n+1===r.skillCap?'（满级）':n>=r.skillCap?'（超上限）':''))).join(''));
    get('alternate').hidden=String(p.id)!=='151';
    get('skill').textContent=r.fullBag?'全天满包，不发动技能':r.skillSummary;
    get('speed').textContent='每 '+interval(r.interval)+' 帮忙一次';
    pack.textContent='基础持有量填 0 时使用图鉴值 '+engine.baseCarry(p)+'。实际可携带 '+r.carry+' 个'+(r.ribbon.speed?'，缎带缩短 '+r.ribbon.speed+'% 帮忙间隔':'')+'。';
    const auto=engine.evaluate(p,{...c,judge:'auto'});
    get('judge').options[0].textContent='自动 · '+engine.judgeOptions[auto.metricKey];
    for(const option of get('judge').options)option.disabled=!engine.metricAvailable(option.value,c);
    const available={energy:AtlasGraduation.kind(p)==='energy',direction:[252,253,254,390,391,392,627,628,778].includes(+p.id),dragon:+p.id===381};
    root.querySelectorAll('[data-gv]').forEach(el=>el.hidden=!available[el.dataset.gv]);
    root.querySelector('[data-key=dragonCount] option').disabled=!!c.latiasActive;
    for(const field of root.querySelectorAll('.rt-form [data-key]')){
      const k=field.dataset.key;
      if(k==='fullBag'){
        field.checked=r.fullBag;
        field.disabled=whistle||bag.hidden;
      }
      else if(field.type==='checkbox')field.checked=!!c[k];
      else if(field!==document.activeElement||field.type!=='number')field.value=c[k];
      if(['camp','energy'].includes(k))field.disabled=whistle;
      if(['skillBoost','pityMode','checkHours','sleepHours'].includes(k))field.disabled=whistle||r.fullBag;
    }
    for(const button of get('group').querySelectorAll('button')){
      const selected=c.subskills.includes(button.dataset.quick);
      button.setAttribute('aria-pressed',selected);
      button.disabled=!selected&&!c.subskills.includes('');
    }
    renderBerries();
  }
  function change(key,value) {
    const patch={[key]:value};
    if(key==='hours'&&!engine.metricAvailable(c.judge,{...c,hours:value}))patch.judge=value===3?'total':'auto';
    if(key==='map'){
      const before=maps[c.map],island=maps[value];
      if(island?.types.length||before?.types.length||!island)patch.favTypes=[];
      patch.exFood=[];patch.exBerry=[];
      if(!island)patch.favorite=false;
    }else if(key==='evolutions'){
      const cap=engine.skillCap(p,c.skillId);
      patch.skillLevel=c.skillLevel>=cap?cap:Math.min(cap,Math.max(1,c.skillLevel-c.evolutions+Number(value)));
    }else if(key==='skillId'){
      const cap=engine.skillCap(p,value);
      patch.skillLevel=c.skillLevel>=engine.skillCap(p,c.skillId)?cap:Math.min(c.skillLevel,cap);
    }
    onEdit(patch);
  }
  get('range').oninput=e=>change('bonus',Number(e.target.value));
  get('done').onclick=()=>{
    const area=get('settings');
    area.open=false;
    area.querySelector('summary').focus({preventScroll:true});
    area.scrollIntoView({block:'center'});
  };
  get('default').onclick=()=>{
    const fresh=engine.ratingDefaults(p);
    for(const k of ['nature','slots','subskills','level','shiny','judge'])delete fresh[k];
    onEdit(fresh);
  };
  root.addEventListener('click',e=>{
    const button=e.target.closest('button');
    if(!button)return;
    const {hours,list,type,quick,helpers}=button.dataset;
    if(helpers!==undefined){change('hb',Number(helpers));return;}
    if(hours)change('hours',Number(hours));
    if(list&&type)change(list,c[list].includes(type)?c[list].filter(t=>t!==type):[...c[list],type]);
    if(quick){
      const skills=[...c.subskills];
      const old=skills.indexOf(quick),index=old===-1?skills.indexOf(''):old;
      if(index>=0){skills[index]=old===-1?quick:'';onEdit({subskills:skills});}
    }
  });
  return {render,change};
 };
})();
