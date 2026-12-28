(() => {
 'use strict';
 window.installRatingSettings = (root,onEdit,glyph) => {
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

  // Keep the mode beside Helping Bonus so a player can change the assumed
  // collection behavior without expanding the complete settings panel.
  get('alternate').insertAdjacentHTML('beforebegin',
    '<label id="rs-psychic" hidden>新月祈祷 · 超能力种数（含自己）'+
    '<select data-key="psychicCount" name="atlas-psychic-count">'+[1,2,3,4,5].map(n=>option(n,n+' 种')).join('')+'</select></label>');
  get('fullbag').insertAdjacentHTML('beforebegin',
    '<div id="rs-cadence" class="rs-helper-row">'+
    '<div><strong id="rs-cadence-title">收取方式</strong><small id="rs-cadence-note"></small></div>'+
    '<div role="group" aria-labelledby="rs-cadence-title" aria-describedby="rs-cadence-note" class="rs-options">'+
    '<button type="button" data-instant="0">按时收取</button><button type="button" data-instant="1">随产随收</button></div></div>');
  for(const [selector,icon] of [
    ['#rs-shine','spark'],['#rs-settings>summary','adjust'],['#rs-default','undo'],['#rs-done','up'],
    ['#rs-cadence [data-instant="0"]','clock'],['#rs-cadence [data-instant="1"]','bolt'],
    ['#rs-period [data-hours="3"]','time'],['#rs-period [data-hours="24"]','sun'],['#rs-period [data-hours="168"]','week'],
    ['#rs-fullbag b','bag'],['#rs-helper-title','team']
  ])root.querySelector(selector)?.insertAdjacentHTML('afterbegin',glyph(icon));

  function renderBerries() {
    const island=maps[c.map];
    get('favorite').hidden=!!island;
    const box=get('berries');
    box.hidden=!island;
    if(!island)return;
    const key=JSON.stringify([c.map,c.favTypes,c.exBerry,c.exFood,c.exChance,c.hours,c.fullBag,c.newYearSkills]);
    if(lastBerries===key)return;
    lastBerries=key;
    const group=(name,items,text)=>{
      const enabled=c[name],full=enabled.length===3;
      return '<div class="rs-caption">'+text+'</div><div class="rs-btns">'+items.map(t=>{
        const k=enabled.indexOf(t);
        const invalid=name==='favTypes'&&!enabled.length&&island.primary&&!island.primary.includes(t);
        return '<button type="button" data-list="'+name+'" data-type="'+t+'" aria-label="'+t+'系 '+berries[t]+'" title="'+berries[t]+'" aria-pressed="'+(k>=0)+'"'+(invalid||name==='favTypes'&&full&&k<0?' disabled':'')+'>'+icons(t)+t+(k>=0&&name==='favTypes'?'<sup>'+(k+1)+'</sup>':'')+'</button>';
      }).join('')+'</div>';
    };
    const fixed=island.types.length>0;
    const ex=island.boost,whistle=c.hours===3;
    const markup=fixed?'<div class="rs-current">喜好树果 '+island.types.map(t=>'<span>'+icons(t)+berries[t]+'</span>').join('')+'</div>':
     group('favTypes',types.slice(1),'喜好树果 · '+c.favTypes.length+'/3')+
     (ex?'<p>'+(island.primary?'首选水、飞行或妖精。':'')+
       (whistle?'帮手哨仅保留树果倍率。':'首选属性间隔 −'+island.boost+'%，技能等级 +1'+(island.carry?'，持有 +'+island.carry:'')+'。非喜好属性间隔 +'+island.penalty+'%。')+'</p>':'')+
     (ex&&c.favTypes.length?exEffects(whistle):'');
    const focus=box.contains(document.activeElement)?document.activeElement.dataset:null;
    box.innerHTML=markup;
    if(focus)box.querySelector(focus.ex?'[data-ex="'+focus.ex+'"]':'[data-list="'+focus.list+'"][data-type="'+focus.type+'"]')?.focus({preventScroll:true});
  }

  function exEffects(whistle){
    const whole=tags=>c.favTypes.every(t=>tags.includes(t));
    const mode=c.exChance&&!c.newYearSkills?'skill':c.exFood.length&&whole(c.exFood)&&!c.exBerry.length?'food':
      c.exBerry.length&&whole(c.exBerry)&&!c.exFood.length?'berry':!c.exFood.length&&!c.exBerry.length?'none':'custom';
    const controls=[['none','无'],['berry','树果 ×2.4'],['food','食材 +1～2'],['skill','技能率 ×1.25']];
    const text={none:'',berry:'喜好树果从 2 倍改为 2.4 倍。',food:'每次食材 +1，食材专长按 50% 机会再加 1 估算。',
      skill:'活动已有同类加成时，EX 通常不会再抽到这项效果。',custom:'已保留原有自选条件。切换可统一三种喜好属性的加成。'};
    return '<div class="rs-caption">本周 EX 效果 · 仅限喜好属性</div><div class="rs-btns">'+
      controls.map(([key,label])=>'<button type="button" data-ex="'+key+'"'+(c.newYearSkills&&key==='skill'?' disabled':'')+' aria-pressed="'+(key===mode)+'">'+label+'</button>').join('')+
      '</div><p>'+((whistle||c.fullBag)&&['skill','food'].includes(mode)?'当前收取方式不应用此加成。':text[mode])+'</p>';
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
    get('cadence').hidden=whistle||r.fullBag;
    get('cadence-note').textContent=r.instant?'忽略满包与蓄积限制':'每 '+c.checkHours+' 小时 · 睡眠 '+c.sleepHours+' 小时';
    for(const b of get('cadence').querySelectorAll('button'))b.setAttribute('aria-pressed',String(+b.dataset.instant===+c.instant));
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
    get('psychic').hidden=p.id!=='488'||whistle;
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
      if(['skillBoost','pityMode'].includes(k))field.disabled=whistle||r.fullBag;
      if(k==='skillBoost'&&c.newYearSkills){field.value='1.25';field.disabled=true;}
      if(['checkHours','sleepHours'].includes(k))field.disabled=whistle||r.fullBag||r.instant;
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
      patch.exFood=[];patch.exBerry=[];patch.exChance=false;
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
    const {hours,list,type,quick,helpers,instant,ex}=button.dataset;
    if(instant!==undefined){change('instant',instant==='1');return;}
    if(ex){onEdit({exChance:ex==='skill',exFood:ex==='food'?[...c.favTypes]:[],exBerry:ex==='berry'?[...c.favTypes]:[]});return;}
    if(list==='favTypes'&&type){
      const favTypes=c.favTypes.includes(type)?c.favTypes.filter(t=>t!==type):[...c.favTypes,type];
      const patch={favTypes};
      for(const k of ['exBerry','exFood'])if(c[k].length&&c.favTypes.every(t=>c[k].includes(t)))patch[k]=[...favTypes];
      onEdit(patch);return;
    }
    if(helpers!==undefined){change('hb',Number(helpers));return;}
    if(hours)change('hours',Number(hours));

    if(quick){
      const skills=[...c.subskills];
      const old=skills.indexOf(quick),index=old===-1?skills.indexOf(''):old;
      if(index>=0){skills[index]=old===-1?quick:'';onEdit({subskills:skills});}
    }
  });
  return {render,change};
 };
})();
