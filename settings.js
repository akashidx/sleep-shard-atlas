(() => {
 'use strict';
 window.installRatingSettings = (root,onEdit) => {
  const get=k=>document.getElementById('rs-'+k);
  const engine=AtlasEval, maps=engine.maps;
  const option=(v,n)=>'<option value="'+v+'">'+n+'</option>';
  const list=(obj,f)=>Object.entries(obj).map(([id,v])=>option(id,f(v))).join('');
  const types=['','一般','火','水','电','草','冰','格斗','毒','地面','飞行','超能力','虫','岩石','幽灵','龙','恶','钢','妖精'];
  const berries=Object.fromEntries(AtlasDex.map(p=>[p.type,p.fruit]));
  const icons=t=>'<img alt="" src="'+AtlasArt.berry[types.indexOf(t)]+'">';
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
    const key=JSON.stringify([c.map,c.favTypes,c.exBerry,c.exFood,c.hours]);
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
    const ex=island.boost&&c.hours!==3;
    const markup=fixed?'<div class="rs-current">喜好树果 '+island.types.map(t=>'<span>'+icons(t)+berries[t]+'</span>').join('')+'</div>':
     group('favTypes',types.slice(1),'喜好树果 · '+c.favTypes.length+'/3')+
     (ex?'<p>首选属性的帮忙间隔缩短 '+island.boost+'%，非喜好属性延长 '+island.penalty+'%。再次点选可取消。</p>':'')+
     (ex&&c.favTypes.length?group('exFood',c.favTypes,'每次采集多 1 个食材')+group('exBerry',c.favTypes,'树果能量 ×2.4'):'');
    const focus=box.contains(document.activeElement)?document.activeElement.dataset:null;
    box.innerHTML=markup;
    if(focus)box.querySelector('[data-list="'+focus.list+'"][data-type="'+focus.type+'"]')?.focus({preventScroll:true});
  }

  function render(mon,config){
    p=mon;c=config;
    const r=engine.evaluate(p,c);
    if(!r.valid)return;
    const whistle=c.hours===3,island=maps[c.map];
    get('brief').textContent=[island?.name||(c.favorite?'喜好树果':'普通树果'),c.hours===3?'帮手哨':c.hours===168?'一周':'一天','技能 Lv.'+r.skillLevel].join(' · ');
    get('period-note').hidden=!whistle;
    get('period').querySelectorAll('button').forEach(b=>b.setAttribute('aria-pressed',Number(b.dataset.hours)===c.hours));
    get('shine').hidden=!engine.canShine(p);
    root.querySelector('#rt-choose').classList.toggle('rs-shiny',c.shiny);
    get('scale').textContent=c.bonus+'%';get('range').value=c.bonus;
    const evoMax=engine.defaultConfig(p).evolutions;
    setOptions(get('evolutions'),Array.from({length:evoMax+1},(_,n)=>option(n,n+' 次')).join(''));
    get('evolutions').disabled=!evoMax;
    setOptions(get('skill-lv'),Array.from({length:Math.max(c.skillLevel,r.skillCap)},(_,n)=>option(n+1,'Lv.'+(n+1)+(n>=r.skillCap?'（超上限）':''))).join(''));
    get('alternate').hidden=String(p.id)!=='151';
    get('skill').textContent=r.skillName+' · Lv.'+r.skillLevel;
    get('speed').textContent='每 '+interval(r.interval)+' 帮忙一次';
    pack.textContent='基础持有量填 0 时使用图鉴值 '+engine.baseCarry(p)+'。实际可携带 '+r.carry+' 个'+(r.ribbon.speed?'，缎带缩短 '+r.ribbon.speed+'% 帮忙间隔':'')+'。';
    get('judge').options[0].textContent='按专长 · '+({树果:'树果能量',食材:'采集食材数',技能:'主技能触发',全能:'综合能量'}[p.specialty]||'综合能量');
    for(const field of root.querySelectorAll('.rt-form [data-key]')){
      const k=field.dataset.key;
      if(field.type==='checkbox')field.checked=!!c[k];
      else if(field!==document.activeElement||field.type!=='number')field.value=c[k];
      if(['skillBoost','camp','pityMode','energy','checkHours','sleepHours'].includes(k))field.disabled=whistle;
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
    if(key==='map'){
      const before=maps[c.map],island=maps[value];
      if(island?.types.length||before?.types.length||!island)patch.favTypes=[];
      patch.exFood=[];patch.exBerry=[];
      if(!island)patch.favorite=false;
    }else if(key==='evolutions'){
      patch.skillLevel=Math.max(1,c.skillLevel-c.evolutions+Number(value));
    }else if(key==='skillId'){
      const newSkill=engine.evaluate(p,{...c,skillId:value});
      patch.skillLevel=Math.min(c.skillLevel,newSkill.skillCap);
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
    const fresh=engine.defaultConfig(p);
    for(const k of ['nature','slots','subskills','level','shiny','judge'])delete fresh[k];
    onEdit(fresh);
  };
  root.addEventListener('click',e=>{
    const button=e.target.closest('button');
    if(!button)return;
    const {hours,list,type,quick}=button.dataset;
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
