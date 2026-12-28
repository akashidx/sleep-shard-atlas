// Independent recipe planner, no persistent state. Level cap is from v3.6.0:
// https://www.pokemonsleep.net/en/news/343133383535303430313835333033303436/
// Strength becomes recipe EXP. Manually cross-checked milestone totals, not
// a data import or interpolation of the intermediate level requirements.
// https://wikiwiki.jp/poke_sleep/料理#recipe_level
// https://www.serebii.net/pokemonsleep/dishes/defiantcoffee-dressedsalad.shtml
(function(host){
  'use strict';
  const trial=host?.AtlasMealTrial||(typeof require==='function'&&require('./meal-trial.js'));
  const milestones=Object.freeze({
    1:0,2:1080,5:5545,10:20791,15:49882,20:95642,25:162621,30:258299,35:389943,
    40:568918,45:807184,50:1121582,55:1930878,60:3891145,65:7599103,69:12036881,70:13355125
  });
  const stops=Object.keys(milestones).map(Number);
  const cap=stops[stops.length-1];
  const whole=(value,min,max)=>{
    if(!Number.isSafeInteger(value)||value<min||value>max)throw new RangeError('range');
    return value;
  };
  function nextCost(level){
    whole(level,1,cap);
    if(level===cap)return {min:0,max:0};
    const b=stops.find(n=>n>level),a=stops[stops.indexOf(b)-1];
    const max=milestones[b]-milestones[a]-(b-a-1);
    return {min:a+1===b?max:1,max};
  }
  // Each interval between checkpoints has a known total. Every unknown step
  // needs at least one integer EXP. Split the current step around the player:
  // either the earned part or the remaining part is known. Allocate all
  // unassigned EXP as late/early as possible to bound every future threshold.
  function gaps({level=1,target=cap,remaining=null,earned=null}={}){
    whole(level,1,cap);whole(target,level,cap);
    const {max}=nextCost(level);
    if(remaining!=null&&earned!=null)throw new RangeError('progress');
    const next=remaining!=null;
    if(next)whole(remaining,1,max);
    else whole(earned??0,0,Math.max(0,max-1));
    const route=[{level,min:0,max:0}];
    if(level===target)return route;
    let low=0,high=0;
    for(let i=1;i<stops.length;i++){
      const a=stops[i-1],b=stops[i];
      if(b<=level||a>=target)continue;
      const here=a<=level,first=Math.max(a,level)+1;
      const spent=here&&!next?earned||0:0;
      const required=here&&next?remaining:1;
      const slack=milestones[b]-milestones[a]-(b-a-1)-spent-required;
      // If the prefix can absorb slack, every free step after it might
      // need only 1 EXP. Otherwise the milestone total itself is exact.
      const prefixFree=here&&(a<level||next);
      for(let n=first;n<=Math.min(target,b);n++){
        const baseline=required+n-first;
        const hasFree=!(here&&next&&n===first);
        route.push({level:n,min:low+baseline+(!prefixFree&&n===b?slack:0),
          max:high+baseline+(hasFree?slack:0)});
      }
      low=route[route.length-1].min;
      high=route[route.length-1].max;
    }
    return route;
  }
  function forecast(recipe,options={}){
    if(!recipe||!Number.isSafeInteger(recipe.energy)||recipe.energy<1||recipe.id<0)throw new RangeError('recipe');
    const route=gaps(options);
    const {area,mult}=trial.conditions({bonus:options.bonus,mult:options.mult});
    const filler=whole(options.filler??0,0,99999999);
    const critical=whole(options.critical??1,1,3);
    // Mirror AtlasMealTrial's rounded recipe subtotal, raw filler, then final
    // flooring. Use fixed cooking outcomes instead of random weighted averages.
    const rows=route.map(({level,min,max})=>{
      const recipeBase=trial.strength(recipe,level);
      const strength=Math.floor((recipeBase+filler)*area*mult+1e-8)*critical;
      whole(strength,1,Number.MAX_SAFE_INTEGER);
      return {level,min,max,recipeBase,strength,bonus:trial.bonuses[level],fewest:0,most:0};
    });
    // One cook can skip multiple levels. Carry the surplus forward and
    // increase the next meal's value only after the current meal resolves.
    for(const [bound,field] of [['min','fewest'],['max','most']]){
      let cooked=0,exp=0;
      for(let i=1;i<rows.length;i++){
        const value=rows[i-1].strength;
        const n=Math.max(0,Math.ceil((rows[i][bound]-exp)/value));
        cooked+=n;exp+=n*value;rows[i][field]=cooked;
      }
    }
    const start=rows[0],end=rows[rows.length-1];
    return {rows,start,end,gain:end.strength-start.strength};
  }
  function nextExample(results,name){
    const next=results?.rows?.[1];
    if(!next||next.min!==next.max)return null;
    return {remaining:next.min,strength:results.start.strength,name,level:results.start.level};
  }
  const api=Object.freeze({cap,milestones,nextCost,gaps,forecast,nextExample,mount});
  if(host)host.AtlasRecipeLevel=api;
  if(typeof module==='object'&&module.exports)module.exports=api;

  function mount({root,recipes,categories,icon,create,fmt,levelFor}){
    const byId=new Map(recipes.map(r=>[r.id,r]));
    const panel=create('details');
    panel.id='recipe-level';
    const anchor=root.querySelector('#meal-journal');
    if(anchor)anchor.after(panel);else root.querySelector('.meal-filters').before(panel);
    panel.innerHTML=
      '<summary><svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">'+
      '<path d="M4 19h16M5 15v-3m5 3V9m5 6v-2m5 2V6M4 8l6-5 5 5 5-5m-4 0h4v4"/></svg>'+
      '<strong>食谱升级</strong><span>经验与烹饪次数</span></summary>'+
      '<div id="rl-content"><div class="rl-board">'+
      '<section class="rl-form"><div class="rl-dish"><span id="rl-picture"></span><label><span>选择食谱</span><span class="dish-picker"><span id="rl-choice" aria-hidden="true"></span><select id="rl-recipe"></select></span></label></div>'+
        '<div class="rl-pair"><label><span>当前食谱等级</span><input id="rl-level" type="number" inputmode="numeric" min="1" max="70" step="1"></label>'+
        '<label><span>目标食谱等级</span><input id="rl-target" type="number" inputmode="numeric" min="1" max="70" step="1" value="70"></label></div>'+
        '<div id="rl-stops" role="group" aria-label="快速选择目标"></div>'+
        '<div class="rl-progress"><label><span>本级进度</span><select id="rl-mode">'+
          '<option value="remaining">升下一级还差</option><option value="earned">本级已获得</option></select></label>'+
          '<label><span>食谱经验</span><input type="number" inputmode="numeric" min="1" step="1" id="rl-xp" placeholder="可留空" aria-describedby="rl-hint"></label></div>'+
        '<p id="rl-hint"></p>'+
        '<details id="rl-boosts"><summary><span>每餐条件</span><small id="rl-scenario"></small></summary>'+
          '<div class="rl-pair"><label><span>场地加成 %</span><input type="number" inputmode="decimal" min="0" max="100" step="any" value="0" id="rl-area"></label>'+
          '<label><span>料理能量倍率</span><input type="number" inputmode="decimal" min="0.1" max="5" step="any" value="1" id="rl-mult"></label>'+
          '<label><span>填锅食材的基础能量</span><input type="number" inputmode="numeric" min="0" max="99999999" step="1" value="0" id="rl-filler"></label>'+
          '<label><span>每餐结果</span><select id="rl-critical"><option value="1">普通成功</option><option value="2">大成功 ×2</option><option value="3">大成功 ×3</option></select></label></div>'+
          '<p>每餐都按同样的条件计算。大成功选项用于比较极限情况，不代表触发概率。</p>'+
          '<button id="rl-reset" type="button">恢复普通条件</button></details>'+
        '<p id="rl-alert" role="alert"></p><button type="button" id="rl-back" hidden></button></section>'+
      '<section id="rl-results"><h3 id="rl-selected"></h3><div id="rl-forecast" role="status"></div>'+
        '<p id="rl-caveat"></p><div id="rl-comparison"></div>'+
        '<p id="rl-effect"></p>'+
        '<div id="rl-chart"><div class="rl-caption"><label for="rl-scrub">每餐能量曲线</label><output id="rl-value" for="rl-scrub"></output></div>'+
          '<svg aria-hidden="true" viewBox="0 0 300 63" preserveAspectRatio="none">'+
          '<defs><linearGradient id="rl-mist" x1="0" y1="0" x2="0" y2="1"><stop stop-color="#12a18d" stop-opacity=".28"/><stop offset="1" stop-color="#12a18d" stop-opacity=".02"/></linearGradient></defs>'+
          '<path id="rl-shade" fill="url(#rl-mist)"/><path id="rl-line" fill="none" stroke="#0a9586" stroke-width="2" vector-effect="non-scaling-stroke"/>'+
          '<path id="rl-marker" stroke="#284fac" stroke-dasharray="3,2" stroke-width="1.6" vector-effect="non-scaling-stroke"/></svg>'+
          '<input type="range" id="rl-scrub" step="1"><div class="rl-axis"></div></div>'+
        '<div id="rl-needs"></div>'+
        '<p>按每次都能做出这道料理估算。只统计配方用量，不检查锅容量或库存，也不会扣减或写入记录。</p>'+
      '</section></div>'+
      '<details id="rl-route"><summary><span>逐级能量与累计次数</span><small></small></summary>'+
        '<p>每行显示到达该级累计要做几次，以及达到该级后下一餐的能量。一餐可以连升多级。</p>'+
        '<div id="rl-levels" tabindex="0" role="region" aria-label="逐级能量与累计次数"></div></details>'+
      '<details id="rl-help"><summary>计算方法与资料</summary>'+
        '<p>每道正式食谱单独升级。该餐获得的总能量计入食谱经验，多出的经验带到下一级。拌拌料理不升级。</p>'+
        '<p>只对配方能量应用等级加成。加上填锅食材的基础能量后，再按场地、活动和大成功计算。升级后的倍率从下一餐开始生效。</p>'+
        '<p>已核对下列等级的累计经验。中间等级只限定每级至少需要 1 点经验，把区间内其余经验分别放到最早或最晚可能的等级，计算上下界。</p>'+
        '<div id="rl-known"></div><p>等级上限以官方公告为准。经验节点来自社区实测资料，取整可能与实机略有差异。</p>'+
        '<nav aria-label="食谱升级资料"><a href="https://www.pokemonsleep.net/en/news/343133383535303430313835333033303436/" target="_blank" rel="noopener noreferrer">Pokémon Sleep · v3.6.0</a>'+
          '<a href="https://wikiwiki.jp/poke_sleep/%E6%96%99%E7%90%86#recipe_level" target="_blank" rel="noopener noreferrer">WikiWiki · Pokémon Sleep</a>'+
          '<a href="https://www.serebii.net/pokemonsleep/dishes/defiantcoffee-dressedsalad.shtml" target="_blank" rel="noopener noreferrer">Serebii</a></nav>'+
      '</details></div>';
    const get=id=>panel.querySelector('#rl-'+id);
    const elem=(tag,text,cls)=>create(tag,cls,text);
    const picker=get('recipe'),level=get('level'),target=get('target'),mode=get('mode'),xp=get('xp');
    const area=get('area'),mult=get('mult'),filler=get('filler'),critical=get('critical');
    const scenario=get('scenario'),route=get('route'),alert=get('alert'),back=get('back');
    let initialized=false,results,source;
    const pair=(label,value)=>{
      const line=elem('div');
      line.append(elem('span',label),elem('b',value));
      return line;
    };
    const range=(a,b)=>a===b?fmt(a):fmt(a)+' – '+fmt(b);
    const mark=(input,invalid)=>input.setAttribute('aria-invalid',String(invalid));
    const jump=el=>{el.focus({preventScroll:true});el.scrollIntoView({block:'nearest',behavior:'instant'});};
    const recipe=()=>byId.get(+picker.value);
    const validate=input=>input.value!==''&&input.validity.valid;
    function init(){
      if(initialized)return;
      initialized=true;
      for(let type=1;type<categories.length;type++){
        const group=new Option(categories[type],'');
        group.disabled=true;picker.add(group);
        for(const r of recipes)if(r.type===type)picker.add(new Option(r.name,String(r.id)));
      }
      for(const n of [0,50,60,65,70]){
        const b=elem('button',n?'Lv.'+n:'升一级');
        b.type='button';b.dataset.level=n;
        b.onclick=()=>{target.value=n||Math.min(cap,level.valueAsNumber+1);refresh();};
        get('stops').append(b);
      }
      for(const n of stops)get('known').append(pair('Lv.'+n,fmt(milestones[n])));
      picker.value=String(recipes[0].id);
      pick();
    }
    function pick(n=levelFor?.(+picker.value)||1){
      level.value=n;xp.value='';
      get('choice').textContent=recipe().name;
      get('picture').replaceChildren(icon(+picker.value));
      if(!validate(target)||+target.value<=n)target.value=String(cap);
    }
    function paintRoute(){
      const list=get('levels');
      list.replaceChildren();
      if(!route.open||!results)return;
      const header=elem('div',undefined,'rl-head');
      header.append(elem('b','Lv.'),elem('span','等级加成'),elem('span','每餐能量'),elem('span','累计次数'));
      list.append(header);
      for(const r of results.rows){
        const row=elem('div');
        if(r===results.start||r===results.end)row.className='rl-edge';
        const value=elem('span',fmt(r.strength)),bar=elem('i');
        bar.setAttribute('aria-hidden','true');
        bar.style.width=(r.strength/results.end.strength*100)+'%';
        value.append(bar);
        row.append(elem('b',String(r.level)),elem('span','+'+r.bonus+'%'),value,elem('span',range(r.fewest,r.most)));
        list.append(row);
      }
    }
    const scrub=get('scrub'),chart=get('chart');
    function inspect(){
      if(!results||chart.hidden)return;
      const row=results.rows[+scrub.value-results.start.level];
      const x=(row.level-results.start.level)*300/(results.rows.length-1);
      get('marker').setAttribute('d','M'+x+' 0 V63');
      const value='Lv.'+row.level+' · +'+row.bonus+'% · '+fmt(row.strength);
      get('value').textContent=value;
      scrub.setAttribute('aria-valuetext',value);
    }
    function paintChart(){
      const {rows,start,end}=results;
      chart.hidden=rows.length<3;
      if(chart.hidden)return;
      const points=rows.map((row,i)=>(300*i/(rows.length-1))+','+(59-55*row.strength/end.strength));
      const path='M'+points.join(' L');
      get('line').setAttribute('d',path);
      get('shade').setAttribute('d',path+' V63 H0 Z');
      const old=+scrub.value;
      scrub.min=start.level;scrub.max=end.level;
      scrub.value=old>start.level&&old<end.level?old:Math.round((start.level+end.level)/2);
      chart.querySelector('.rl-axis').replaceChildren(elem('span','Lv.'+start.level),elem('span','Lv.'+end.level));
      inspect();
    }
    function paint({start,end,gain}){
      const hero=get('forecast'),changed=start.level!==end.level;
      get('selected').textContent=recipe().name;
      hero.replaceChildren(pair('升级还需经验',range(end.min,end.max)),pair('预计烹饪次数',range(end.fewest,end.most)));
      const text=get('caveat');
      text.textContent=!changed?(start.level===cap?'已达当前食谱等级上限。':'已达到目标等级。'):
        end.min!==end.max?'部分中间等级的经验要求尚未核实，显示保守范围。填入还差的经验并点「升一级」，可精确算出下一步。':
        end.fewest!==end.most?'经验差额已确定。中间升级时间会影响每餐能量，因此次数显示范围。':
        '根据设定的每餐条件计算，实际次数会随料理结果变化。';
      const compare=get('comparison');
      compare.replaceChildren();
      for(const row of changed?[start,end]:[start]){
        const line=elem('div'),meter=elem('div'),bar=elem('i');
        bar.style.width=(100*row.strength/end.strength)+'%';
        meter.setAttribute('aria-hidden','true');meter.append(bar);
        line.append(elem('b','Lv.'+row.level),elem('span','+'+row.bonus+'%'),meter,elem('strong',fmt(row.strength)));
        compare.append(line);
      }
      const effect=get('effect');
      effect.replaceChildren(elem('span',changed?'升级后每餐增加':'每餐能量'),' ',elem('strong',changed?'+'+fmt(gain):fmt(start.strength)));
      if(changed)effect.append(' (+'+fmt(Math.round(1000*gain/start.strength)/10)+'%)');
      paintChart();
      const needs=get('needs');
      needs.replaceChildren();needs.hidden=!changed;
      if(changed){
        needs.append(elem('strong','预计配方用量'));
        for(const [id,n] of recipe().ingredients){
          const line=elem('span');
          line.append(icon(id),elem('span',host.KitchenData.foods[id]),' × '+range(n*end.fewest,n*end.most));
          needs.append(line);
        }
      }
      route.querySelector('small').textContent='Lv.'+start.level+(changed?' → '+end.level:'');
      paintRoute();
    }

    function refresh(){
      host.AtlasProductionEvent?.dishField(mult);
      const lv=level.valueAsNumber,goal=target.valueAsNumber;
      const levelOK=validate(level),closed=lv===cap;
      target.min=String(levelOK?lv:1);
      mode.disabled=xp.disabled=closed||!levelOK;
      const invalid=[];
      for(const box of [level,target,area,mult,filler]){
        const bad=!validate(box);
        mark(box,bad);
        if(bad)invalid.push(box);
      }
      for(const b of get('stops').children){
        const n=+b.dataset.level;
        b.disabled=!levelOK||(n?n<lv:closed);
        b.setAttribute('aria-pressed',String(!b.disabled&&n===goal));
      }
      const remaining=mode.value==='remaining',limit=levelOK?nextCost(lv).max:0;
      xp.min=String(remaining?1:0);
      xp.max=String(Math.max(0,limit-(remaining?0:1)));
      const blank=xp.disabled||xp.value===''&&!xp.validity.badInput;
      const badXP=!blank&&!validate(xp);
      mark(xp,badXP);
      const hint=get('hint');
      hint.textContent=!levelOK?'':closed?'已达当前食谱等级上限。':
        blank&&remaining?'进度留空按刚升到当前等级算。可填料理结算时显示的剩余经验。':
        remaining?'填写升到下一级还差的经验。':'仅填进入本级后累积的经验。';
      scenario.textContent=invalid.some(box=>box.closest('details')===get('boosts'))?'请检查标红数值':
        +area.value===0&&+mult.value===1&&+filler.value===0&&critical.value==='1'?
        '普通成功':'+'+fmt(+area.value)+'% · ×'+fmt(+mult.value)+' · +'+fmt(+filler.value)+' · ×'+critical.value;
      const bad=invalid[0];
      alert.replaceChildren();
      route.hidden=get('results').hidden=!!bad||badXP;
      if(bad||badXP){
        results=null;
        if(bad?.closest('details')===get('boosts'))get('boosts').open=true;
        const input=bad||xp;
        const label=input.closest('label').querySelector('span');
        const message=input.validity.stepMismatch?'请填写整数。':bad===target&&goal<lv?'目标不能低于当前食谱等级。':'请检查标红数值';
        alert.append(elem('b',host.AtlasLocale?.source?.(label)??label.textContent),' · ',elem('span',message),
          ' · '+fmt(+input.min)+' – '+fmt(+input.max));
        return;
      }
      results=forecast(recipe(),{level:lv,target:goal,[mode.value]:blank?null:xp.valueAsNumber,
        bonus:area.valueAsNumber,mult:mult.valueAsNumber,filler:filler.valueAsNumber,critical:+critical.value});
      paint(results);
    }
    function reset(){
      area.value='0';mult.value='1';filler.value='0';critical.value='1';
    }
    document.addEventListener('atlas:production-season',()=>{
      if(initialized)refresh();
    });
    get('reset').onclick=()=>{reset();refresh();};
    route.ontoggle=paintRoute;
    panel.ontoggle=()=>{if(panel.open){init();refresh();}};
    get('content').addEventListener('input',e=>{
      if(e.target===scrub)return inspect();
      if(e.target===picker){pick();filler.value='0';}
      if(e.target===mode)xp.value='';
      if(e.target===level){
        xp.value='';
        if(validate(level)&&+level.value>+target.value)target.value=String(cap);
      }
      refresh();
    });
    function choose(r,lv,origin,settings){
      if(!r||!byId.has(r.id))return;
      init();
      picker.value=String(r.id);pick(lv);
      target.value=String(cap);mode.value='remaining';
      reset();get('boosts').open=!!settings;
      if(settings){
        area.value=settings.bonus;mult.value=settings.mult;filler.value=settings.filler;
      }
      source=origin;back.hidden=!origin;back.textContent=settings?'返回单餐试算':'返回料理记录';
      panel.open=true;
      refresh();
      jump(picker);
    }
    back.onclick=()=>{
      const restore=source;
      source=null;back.hidden=true;panel.open=false;
      restore?.();
    };
    function example(){
      return panel.open&&results?nextExample(results,recipe().name):null;
    }
    return {choose,example};
  }
})(typeof window==='object'?window:null);
