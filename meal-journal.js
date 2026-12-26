// Device-only journal. No write path into the kitchen planner, helper box or cloud.
(function(host) {
  'use strict';
  const storageKey='sleep-atlas.meal-journal.v1';
  const mixed=['拌拌咖喱','拌拌沙拉','拌拌果汁'].map((name,i)=>({name,type:i+1,id:-1-i,ingredients:[]}));
  const datePattern=/^\d{4}-\d\d-\d\d$/;
  const dayMs=86400000;
  const iso=n=>new Date(n).toISOString().slice(0,10);
  function time(day) {
    const n=Date.parse(day+'T00:00:00Z');
    if (typeof day!=='string'||!datePattern.test(day)||!Number.isFinite(n)||iso(n)!==day)
      throw new RangeError('Invalid journal day');
    return n;
  }
  // Calendar arithmetic uses civil dates, not elapsed hours across DST boundaries.
  const shift=(day,step)=>iso(time(day)+step*dayMs);
  const monday=day=>shift(day,-((new Date(time(day)).getUTCDay()+6)%7));
  function clock(now=new Date()){
    const date=iso(Date.UTC(now.getFullYear(),now.getMonth(),now.getDate()));
    const hour=now.getHours();
    return {day:hour<4?shift(date,-1):date,slot:hour<4||hour>=18?2:hour<12?0:1};
  }
  const slotKey=(day,slot)=>day+'/'+slot;
  const eligible=(day,slot,now)=>day<now.day||day===now.day&&slot<=now.slot;
  const amount=n=>Number.isSafeInteger(n)&&n>0&&n<=999999999;
  const validLevel=n=>Number.isInteger(n)&&n>=1&&n<=70;
  // Browsers expose an incomplete number such as "1e" as an empty value.
  // Remember that distinction when the user leaves and reopens the draft.
  function energyStatus(input,invalidDraft=false){
    const hasEnergy=input.value!==''||input.validity.badInput||!!invalidDraft;
    return {hasEnergy,badEnergy:hasEnergy&&!amount(input.valueAsNumber)};
  }
  const validDay=day=>day>='1900-01-01'&&day<='9998-12-31';
  function dayFromKey(key){
    if(typeof key!=='string'||!/^\d{4}-\d\d-\d\d\/[012]$/.test(key)||!validDay(key.slice(0,10)))throw new RangeError('Invalid slot');
    time(key.slice(0,10));
    return key.slice(0,10);
  }
  const record=x=>!!x&&typeof x==='object'&&!Array.isArray(x);
  const empty=()=>({version:1,entries:{},levels:{}});
  function validateEntry(byId,row) {
    if(!record(row)||!byId.has(row.id)||!validLevel(row.level)||
       !['planned','actual','base','trial'].includes(row.mode)||
       (row.mode==='planned'?row.energy!==null:!amount(row.energy))||
       (row.trialEnergy!==undefined&&(row.mode!=='planned'||row.id<0||!amount(row.trialEnergy)))||
       (row.id<0&&(row.level!==1||!['planned','actual'].includes(row.mode))))
      throw new RangeError('Invalid meal');
  }
  function decode(raw,byId){
    if(raw===null)return empty();
    const state=JSON.parse(raw);
    if(!record(state)||state.version!==1||!record(state.entries)||!record(state.levels))
      throw new TypeError('Unsupported journal data');
    for(const [key,row] of Object.entries(state.entries)){
      dayFromKey(key);
      validateEntry(byId,row);
    }
    for(const [k,value] of Object.entries(state.levels)){
      if(!/^[1-9]\d*$/.test(k)||!byId.has(+k)||!validLevel(value))throw new RangeError('Invalid recipe level');
    }
    return state;
  }
  function change(state,key,row,remember,now,byId){
    const day=dayFromKey(key);
    const entries={...state.entries},levels={...state.levels};
    if(row===null)delete entries[key];
    else {
      validateEntry(byId,row);
      if(row.mode!=='planned'&&!eligible(day,+key.slice(-1),now))throw new RangeError('Future meal');
      entries[key]={...row};
      if(remember&&row.id>0)levels[row.id]=row.level;
    }
    return {...state,entries,levels};
  }
  function openStore(storage,byId){
    let state=empty(),raw=null,failure='';
    try {
      raw=storage().getItem(storageKey);
      try{state=decode(raw,byId);}catch{failure='unreadable';}
    }catch{failure='blocked';}
    // Keep invalid or concurrently edited saves byte-for-byte intact.
    return {
      get state(){return state;},
      get failure(){return failure;},
      sync(edited){
        if(failure)return false;
        let incoming;
        try{incoming=storage().getItem(storageKey);}
        catch{failure='blocked';return true;}
        if(incoming===raw)return false;
        if(edited){failure='conflict';return true;}
        try{state=decode(incoming,byId);raw=incoming;}
        catch{failure='unreadable';}
        return true;
      },
      write(next){
        state=next;
        if(failure)return;
        try{
          const data=JSON.stringify(next),target=storage();
          if(target.getItem(storageKey)!==raw){failure='conflict';return;}
          target.setItem(storageKey,data);
          raw=data;
        }catch{failure='blocked';}
      }
    };
  }
  function weekOf(day){
    const start=monday(day);
    return {start,firstKey:null,days:Array.from({length:7},(_,i)=>shift(start,i)),done:0,planned:0,actual:0,
      estimated:0,actualCount:0,counts:[0,0,0],byRecipe:new Map(),pending:new Map()};
  }
  function groupWeeks(state,byId){
    const map=new Map();
    for(const [key,row] of Object.entries(state.entries)){
      const day=key.slice(0,10),start=monday(day);
      if(!map.has(start))map.set(start,weekOf(day));
      const week=map.get(start);
      if(!week.firstKey||week.firstKey>key)week.firstKey=key;
      const counts=row.mode==='planned'?week.pending:week.byRecipe;
      counts.set(row.id,(counts.get(row.id)||0)+1);
      if(row.mode==='planned'){week.planned++;continue;}
      week.done++;
      week.counts[byId.get(row.id).type-1]++;
      if(row.mode==='actual'){week.actualCount++;week.actual+=row.energy;}
      else week.estimated+=row.energy;
    }
    return map;
  }
  // Scheduled portions first match any unfinished copies on the prep list.
  // The planner's inventory is a manual snapshot and is never decremented.
  function prep(week,plan,byId,inventory){
    const items=[],needed={},missing={};
    let servings=0,shortage=0;
    for(const id of new Set([...plan.keys(),...week.pending.keys()])){
      const target=plan.get(id)||0,cooked=week.byRecipe.get(id)||0,pending=week.pending.get(id)||0;
      const left=Math.max(target-cooked,pending,0);
      const recipe=byId.get(id);
      if(!recipe)continue;
      servings+=left;
      items.push({recipe,target,cooked,pending,left});
      for(const [key,n] of recipe.ingredients){
        if(left)needed[key]=(needed[key]||0)+n*left;
      }
    }
    for(const [k,n] of Object.entries(needed)){
      const gap=Math.max(0,n-(inventory[k]||0));
      if(gap){missing[k]=gap;shortage+=gap;}
    }
    return {items,servings,needed,missing,shortage};
  }
  function nextOpen(entries,drafts,now) {
    for(let n=now.slot;n<now.slot+21;n++){
      const day=shift(now.day,Math.floor(n/3)),slot=n%3,key=slotKey(day,slot);
      if(!entries[key]&&!drafts.has(key))return {day,slot};
    }
    return null;
  }
  let today=()=>null;
  const api=Object.freeze({storageKey,mixed,clock,shift,monday,slotKey,eligible,amount,validLevel,empty,decode,today:()=>today(),
    change,openStore,weekOf,groupWeeks,prep,nextOpen,energyStatus,mount});
  if(typeof module==='object'&&module.exports)module.exports=api;
  if(host)host.AtlasMealJournal=api;

  function mount({root,recipes,categories,foods,icon,create,fmt,kitchen,editStock}){
    const byId=new Map([...recipes,...mixed].map(r=>[r.id,r]));
    const store=openStore(()=>host.localStorage,byId),drafts=new Map();
    const panel=create('details');
    panel.id='meal-journal';
    const slots=['早餐','午餐','晚餐'];
    const spans=['04:00–11:59','12:00–17:59','18:00–03:59'];
    const states={actual:'实录',trial:'试算',base:'试算',planned:'待做'};
    let now=clock(),selection={...now},weeks=groupWeeks(store.state,byId),recentMeals;
    let week,back,undo,lastMessage='',limit=6,timer;
    const selected=()=>slotKey(selection.day,selection.slot);
    const get=id=>panel.querySelector('#mj-'+id);
    const elem=(tag,label,cls)=>create(tag,cls,label);
    const button=(name,go)=>{
      const el=elem('button',name);
      el.type='button';el.onclick=go;
      return el;
    };
    const levelFor=id=>store.state.levels[id]||1;
    const temporary='更改仅在本页有效。离开前请下载副本。';
    const line=(label,n)=>{const row=elem('div');row.append(elem('span',label),elem('strong',n));return row;};
    const warning={blocked:'此浏览器无法保存。当前记录仅在本页有效，离开前请下载副本。',
      unreadable:'旧记录无法读取，原文件未改动。新记录仅在本页有效，请下载副本。',
      conflict:'另一个页面改过记录。为防止覆盖，本页更改仅临时保留，请下载副本。'};
    panel.innerHTML=
      '<summary><svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="4" y="4" width="16" height="17" rx="3"/><path d="M8 2v4m8-4v4M4 9h16M9 15l2 2 4-5"/></svg>'+
      '<strong>料理记录</strong><span class="mj-count"><span>本周已做</span><b id="mj-count"></b></span></summary>'+
      '<div class="mj-content">'+
        '<div id="mj-warning" role="status" hidden><span></span><button type="button" id="mj-download">下载记录副本</button></div>'+
        '<div class="mj-nav">'+
          '<button type="button" id="mj-prev" aria-label="上一周">‹</button>'+
          '<b id="mj-range"></b><button type="button" id="mj-next" aria-label="下一周">›</button>'+
          '<button type="button" id="mj-today">回到当前餐</button>'+
          '<input id="mj-date" type="date" aria-label="跳到日期" min="1900-01-01" max="9998-12-31"></div>'+
        '<div class="mj-board"><div class="mj-week">'+
          '<div id="mj-totals"></div>'+
          '<div id="mj-days" role="group" aria-label="选择日期"></div>'+
          '<div id="mj-slots" role="group" aria-label="选择餐次"></div>'+
          '<p class="mj-tiny">本地时间凌晨 4 点换日，每周一重置周视图。</p>'+
        '</div>'+
        '<div class="mj-editor" id="mj-editor" tabindex="-1">'+
          '<div class="mj-caption"><strong id="mj-head"></strong><small id="mj-hours"></small></div>'+
          '<div id="mj-shortcuts"></div>'+
          '<div id="mj-pick"><label><span>选择食谱</span><span class="dish-picker"><span id="mj-choice" aria-hidden="true"></span><select id="mj-recipe"></select></span></label>'+
          '<label><span>食谱等级</span><input id="mj-level" type="number" inputmode="numeric" min="1" max="70" step="1"></label></div>'+
          '<label id="mj-usual"><input id="mj-remember" type="checkbox"><span>下次记餐和试算沿用此等级</span></label>'+
          '<div class="mj-energy">'+
            '<label><span>实际能量</span><input id="mj-energy" type="number" inputmode="numeric" min="1" max="999999999" step="1" placeholder="可留空"></label>'+
            '<div id="mj-estimate"></div></div>'+
          '<p class="mj-tiny" id="mj-rule"></p>'+
          '<p id="mj-error" role="alert"></p>'+
          '<div class="mj-actions"><button type="button" id="mj-done"></button><button type="button" id="mj-later">记为待做</button></div>'+
          '<div class="mj-links"><button type="button" id="mj-discard">放弃修改</button><button type="button" id="mj-remove">移除此餐</button><button type="button" id="mj-back">返回原处</button></div>'+
          '<div id="mj-feedback"><span role="status"></span><button type="button" id="mj-copy" hidden>下载记录副本</button><button type="button" id="mj-undo">撤销上一步</button></div>'+
        '</div><div id="mj-stock"></div></div>'+
        '<details id="mj-plan" class="mj-fold"><summary><span>清单与待做缺口</span><b></b></summary><div></div></details>'+
        '<details id="mj-history" class="mj-fold"><summary><span>历史与菜系趋势</span><b></b></summary><div></div></details>'+
        '<p class="mj-tiny">记录仅保存在此浏览器，不会改动库存、清单或盒子。</p>'+
      '</div>';
    root.querySelector('.meal-filters').before(panel);
    const picker=get('recipe'),level=get('level'),energy=get('energy'),remember=get('remember');
    let built=false;
    function buildChoices(){
      if(built)return;
      built=true;
      picker.add(new Option('请选择一道料理',''));
      for(let i=1;i<=3;i++){
        const title=new Option(categories[i],'');
        title.disabled=true;picker.add(title);
        for(const r of byId.values())if(r.type===i)picker.add(new Option(r.name,String(r.id)));
      }
    }
    function heading(){
      get('count').textContent=(weeks.get(monday(now.day))?.done||0)+' / 21';
      get('warning').hidden=!store.failure;
      get('warning').firstElementChild.textContent=warning[store.failure]||'';
    }
    function moveFocus(el){
      el.focus({preventScroll:true});
      el.scrollIntoView({behavior:'instant',block:'nearest'});
    }
    function setPosition(day,slot,focus){
      if(!validDay(day))return;
      selection={day,slot};
      lastMessage='';
      refresh();
      if(focus)moveFocus(focus());
    }
    const shortRange=w=>w.start+' – '+(w.days[6].slice(0,4)===w.start.slice(0,4)?w.days[6].slice(5):w.days[6]);
    function drawWeek(){
      const {day,slot}=selection;
      get('range').textContent=shortRange(week);
      get('date').value=day;
      get('prev').disabled=shift(day,-7)<'1900-01-01';
      get('next').disabled=shift(day,7)>'9998-12-31';
      get('totals').replaceChildren(line('已做',week.done+' / 21'),line('待做',fmt(week.planned)),
        line('实录合计',week.actualCount?fmt(week.actual):'—'),line('试算合计',week.done>week.actualCount?fmt(week.estimated):'—'));
      const formatter=new Intl.DateTimeFormat(host.AtlasLocale?.lang||'zh-Hans',{weekday:'short',timeZone:'UTC'});
      get('days').replaceChildren(...week.days.map((d,i)=>{
        const el=button('',()=>setPosition(d,slot,()=>get('days').children[i]));
        el.setAttribute('aria-pressed',String(d===day));
        if(d===now.day)el.setAttribute('aria-current','date');
        el.disabled=!validDay(d);
        const name=elem('span',formatter.format(new Date(time(d))));
        name.setAttribute('translate','no');
        const bars=elem('span',null,'mj-bars');
        bars.setAttribute('aria-hidden','true');
        let count=0;
        for(let k=0;k<3;k++){
          const row=store.state.entries[slotKey(d,k)],tick=elem('i');
          if(row){tick.dataset.mode=row.mode;if(row.mode!=='planned')count++;}
          bars.append(tick);
        }
        const progress=elem('small',count+'/3','mj-sr');
        el.title=d+' · '+count+'/3';
        el.append(name,elem('b',String(+d.slice(-2))),bars,progress);
        return el;
      }));
      get('slots').replaceChildren(...slots.map((label,i)=>{
        const key=slotKey(day,i),row=store.state.entries[key];
        const el=button('',()=>setPosition(day,i,()=>get('slots').children[i]));
        el.setAttribute('aria-pressed',String(i===slot));
        if(i===now.slot&&day===now.day)el.setAttribute('aria-current','time');
        const title=elem('span',label),note=elem('span',null,'mj-status');
        if(row){
          const r=byId.get(row.id);
          note.dataset.mode=row.mode;
          note.append(elem('small',states[row.mode]));
          if(row.mode!=='planned')note.append(elem('b',fmt(row.energy)));
          const desc=elem('span',null,'mj-dish');
          if(r.id>0)desc.append(icon(row.id));
          desc.append(elem('span',r.name));
          el.append(title,desc,note);
        }else{
          el.append(title,elem('span',drafts.has(key)?'未保存':eligible(day,i,now)?'尚未记录':'可安排','mj-empty'),
            elem('b','＋'));
        }
        return el;
      }));
    }
    function fromRecord(row) {
      const fixed=row?.trialEnergy?{...row,mode:'trial',energy:row.trialEnergy}:
        row&&['base','trial'].includes(row.mode)?row:null;
      return {id:row?.id||0,level:row?.level??1,value:row?.mode==='actual'?row.energy:'',
        fixed,remember:!row||levelFor(row.id)===row.level};
    }
    function useRecipe(id){
      const known=byId.has(id);
      const draft={id:known?id:0,level:levelFor(id),value:'',fixed:null,remember:true};
      drafts.set(selected(),draft);
      readDraft();
      lastMessage='';
      drawEditor();
      drawWeek();
    }
    function readDraft(){
      const draft=drafts.get(selected())||fromRecord(store.state.entries[selected()]);
      picker.value=draft.id?String(draft.id):'';
      level.value=draft.level;
      energy.value=draft.value;
      remember.checked=draft.remember;
    }
    function current(){
      const row=store.state.entries[selected()];
      const r=byId.get(+picker.value);
      const lv=r?.id<0?1:level.valueAsNumber;
      const fixed=(drafts.get(selected())||fromRecord(row)).fixed;
      const snapshot=fixed&&fixed.id===r?.id&&fixed.level===lv;
      const estimate=snapshot?fixed.energy:r?.id>0&&validLevel(lv)?host.AtlasMealTrial.strength(r,lv):null;
      const {hasEnergy,badEnergy}=energyStatus(energy,drafts.get(selected())?.invalidEnergy);
      const allowed=eligible(selection.day,selection.slot,now);
      return {r,row,lv,estimate,hasEnergy,allowed,fromTrial:snapshot&&fixed.mode==='trial',
        mode:hasEnergy?'actual':snapshot?fixed.mode:'base',
        badLevel:!!r&&(!validLevel(lv)||level.validity.badInput),
        badEnergy};
    }
    function fillGaps(target,missing){
      const tags=elem('div',null,'mj-foods');
      for(const [id,n] of Object.entries(missing)){
        const tag=elem('span');
        tag.append(icon(id),elem('span',foods[id]),elem('b','×'+fmt(n)));
        tags.append(tag);
      }
      target.append(tags);
    }
    function drawStock(){
      const box=get('stock'),r=byId.get(+picker.value);
      box.replaceChildren();
      if(!r||r.id<0)return;
      const label=elem('div',null,'mj-stock-head');
      label.append(icon(r.id),elem('strong',r.name),button('编辑库存',editStock));
      box.append(label);
      const {inventory,plan,capacity,invalid}=kitchen();
      if(invalid){box.append(elem('p','请先修正厨房中标红的库存或锅容量。'));return;}
      const view=prep(week,plan,byId,inventory);
      const release=view.items.some(item=>item.recipe===r&&item.left>0);
      const stock=host.AtlasMealTrial.available(inventory,view.needed,release?r:null);
      const missing={};
      for(const [id,n] of r.ingredients)if((stock[id]||0)<n)missing[id]=n-(stock[id]||0);
      const gap=Object.keys(missing).length;
      box.append(elem('b',gap?'此刻再做一份还缺':'按当前库存，单份食材已齐'));
      if(gap)fillGaps(box,missing);
      if(capacity&&r.size>capacity)box.append(line('按基础锅量还需扩锅','+'+fmt(r.size-capacity)));
      if(view.servings)box.append(elem('p',release?'已预留其余待做食材，本份按计划内计算。':'已预留待做食材，本份按额外一餐计算。'));
    }
    function drawEditor(){
      const {r,row,hasEnergy,allowed,badLevel,badEnergy,estimate,fromTrial}=current();
      const key=selected(),dirty=drafts.has(key);
      get('head').replaceChildren(selection.day+' · ',elem('span',slots[selection.slot]));
      get('hours').textContent=spans[selection.slot];
      const shortcuts=get('shortcuts');
      shortcuts.replaceChildren();
      recentMeals??=Object.keys(store.state.entries).filter(k=>store.state.entries[k].mode!=='planned').sort().reverse();
      const recent=recentMeals.find(k=>k!==key);
      if(recent){
        const meal=byId.get(store.state.entries[recent].id);
        if(meal!==r){
          const again=button('',()=>{useRecipe(meal.id);moveFocus(picker);});
          again.append(elem('span','沿用上次料理'),elem('b',meal.name));
          shortcuts.append(again);
        }
      }
      const mixed=r?.id<0;
      get('choice').textContent=r?.name||'请选择一道料理';
      level.disabled=!r||mixed;
      level.parentElement.hidden=!!mixed;
      get('estimate').hidden=!!mixed;
      energy.placeholder=mixed?'请填写实录':'可留空';
      get('usual').hidden=!r||mixed;
      level.setAttribute('aria-invalid',String(badLevel));
      energy.disabled=!allowed||!r;
      energy.setAttribute('aria-invalid',String(badEnergy));
      get('estimate').replaceChildren(elem('span',fromTrial?'试算快照':'等级能量'),
        elem('strong',estimate===null?'—':fmt(estimate)));
      get('rule').textContent=!allowed?'餐次还没开始，只能记为待做。':mixed?'拌拌料理没有固定配方，请填写实际能量。':
        hasEnergy?'按实际能量记录，试算值不再计入。':fromTrial?'来自单餐试算，保留当时的条件与预计值。':
        '不填实际值时，仅按食谱等级估算，未计场地、填锅或大成功。';
      get('error').textContent=badLevel?'食谱等级需为 1 至 70 的整数。':badEnergy?'能量需为 1 至 999,999,999 的整数。':'';
      const done=get('done'),later=get('later');
      done.textContent=hasEnergy||mixed?'保存实际能量':'按试算记为已做';
      done.hidden=!allowed;
      done.disabled=!r||badLevel||badEnergy||mixed&&!hasEnergy||!!row&&!dirty&&row.mode!=='planned';
      later.textContent=row&&row.mode!=='planned'?'改为待做':'记为待做';
      later.hidden=allowed&&hasEnergy&&dirty;
      later.disabled=!r||badLevel||!!row&&!dirty&&row.mode==='planned';
      later.classList.toggle('mj-primary',!allowed);
      get('discard').hidden=!dirty;
      get('remove').hidden=!row;
      get('back').hidden=!back?.isConnected;
      const feedback=get('feedback').firstElementChild;
      get('copy').hidden=lastMessage!==temporary;
      feedback.textContent=lastMessage;
      if(!lastMessage&&undo&&selected()!==slotKey(undo.pos.day,undo.pos.slot))
        feedback.append(undo.pos.day+' · ',elem('span',slots[undo.pos.slot]));
      get('undo').hidden=!undo;
      drawStock();
    }
    function drawPlan(){
      const node=get('plan'),body=node.lastElementChild;
      const {inventory,plan,invalid}=kitchen();
      const view=prep(week,plan,byId,inventory);
      node.querySelector('summary b').replaceChildren(elem('span','剩余份数'),' '+fmt(view.servings));
      if(!node.open)return;
      body.replaceChildren();
      if(!view.items.length){
        body.append(elem('p','从食谱加入备餐清单，或在上方记为待做。'));
        return;
      }
      body.append(elem('p','本周已做份数抵扣当前清单。同一道菜的待做份数优先匹配剩余清单，重叠部分只算一次。'));
      const rows=elem('div',null,'mj-items');
      for(const {recipe,target,cooked,left,pending} of view.items){
        const item=button('',()=>{
          useRecipe(recipe.id);
          moveFocus(picker);
        });
        const name=elem('strong',recipe.name),text=elem('span');
        if(recipe.id>0)item.append(icon(recipe.id));
        text.append(name);
        const note=elem('small');
        note.append(elem('span','清单份数'),' '+fmt(target)+' · ',elem('span','已做'),' '+fmt(cooked)+' · ',elem('span','待做'),' '+fmt(pending));
        text.append(note);
        item.append(text,elem('b','×'+fmt(left)));
        rows.append(item);
      }
      body.append(elem('p','选择一道菜填入当前餐，确认后才会保存。'),rows);
      if(invalid)body.append(elem('p','请先修正厨房中标红的库存或锅容量。'));
      else if(view.shortage){
        body.append(elem('b','剩余清单与待做食材缺口'));
        fillGaps(body,view.missing);
        const supply=button('按缺口推荐采集伙伴 →',()=>host.AtlasRestock.open('料理记录',view.missing));
        supply.setAttribute('aria-haspopup','dialog');
        body.append(supply);
      }else if(view.items.some(i=>i.left&&i.recipe.id>0))body.append(elem('b','剩余固定配方食材已齐。'));
      if(view.items.some(i=>i.recipe.id<0))body.append(elem('p','拌拌料理不计食材需求。'));
    }
    function drawHistory(){
      const node=get('history'),body=node.lastElementChild;
      node.querySelector('summary b').textContent=String(weeks.size);
      if(!node.open)return;
      body.replaceChildren();
      const starts=[...weeks.keys()].sort().reverse();
      if(!starts.length){
        body.append(elem('p','记下第一餐后，这里会按周展示记录。'));
        return;
      }
      body.append(elem('p','色条表示每周各菜系已做的餐数。实录和试算分别合计，均不包含待做。'));
      const legend=elem('div',null,'mj-legend');
      for(let i=1;i<=3;i++){
        const item=elem('span',categories[i]);item.dataset.kind=i;legend.append(item);
      }
      body.append(legend);
      const grid=elem('div',null,'mj-weeks');
      for(const start of starts.slice(0,limit)){
        const entry=weeks.get(start);
        const row=button('',()=>{
          const key=entry.firstKey;
          setPosition(key.slice(0,10),+key.slice(-1),()=>get('slots').children[selection.slot]);
        });
        if(start===week.start)row.setAttribute('aria-current','true');
        const info=elem('span',null,'mj-week-meta');
        info.append(elem('b',shortRange(entry)),elem('span',entry.done+'/21'));
        const bar=elem('span',null,'mj-trend'),counts=elem('span',null,'mj-week-meta');
        entry.counts.forEach((n,i)=>{
          const chunk=elem('i');chunk.dataset.kind=i+1;chunk.style.flexGrow=n;
          bar.append(chunk);
          const name=elem('span',null,'mj-sr');name.textContent=categories[i+1];
          const label=elem('span');label.dataset.kind=i+1;label.append(name,String(n));counts.append(label);
        });
        const remaining=elem('i');remaining.style.flexGrow=21-entry.done;bar.append(remaining);
        bar.setAttribute('aria-hidden','true');
        const scores=elem('span',null,'mj-week-meta');
        scores.append(line('实录合计',entry.actualCount?fmt(entry.actual):'—'),
          line('试算合计',entry.done>entry.actualCount?fmt(entry.estimated):'—'),line('待做',entry.planned));
        row.append(info,bar,counts,scores);
        grid.append(row);
      }
      body.append(grid);
      if(limit<starts.length)body.append(button('更多周记录',()=>{
        const first=limit;limit+=6;drawHistory();moveFocus(body.querySelector('.mj-weeks').children[first]);
      }));
    }
    function refresh(){
      heading();
      if(!panel.open)return;
      buildChoices();
      week=weeks.get(monday(selection.day))||weekOf(selection.day);
      drawWeek();readDraft();drawEditor();drawPlan();drawHistory();
    }
    function summary(){
      const day=clock().day;
      let done=0,planned=0,actual=0,estimated=0;
      for(let i=0;i<3;i++){
        const row=store.state.entries[slotKey(day,i)];
        if(!row)continue;
        if(row.mode==='planned'){planned++;continue;}
        done++;
        if(row.mode==='actual')actual+=row.energy;
        else estimated+=row.energy;
      }
      return {day,done,planned,actual,estimated,weekDone:weeks.get(monday(day))?.done||0};
    }
    today=summary;
    function announce(){
      document.dispatchEvent(new CustomEvent('atlas:meal-journal',{detail:summary()}));
    }
    function resync(){
      const current=clock();
      if(current.day===now.day&&current.slot===now.slot)return;
      if(selected()===slotKey(now.day,now.slot)&&!drafts.has(selected()))selection={...current};
      now=current;
      refresh();
      announce();
    }
    function checkClock(){
      clearTimeout(timer);
      resync();
      const t=new Date();
      t.setHours([4,12,18,28].find(h=>h>t.getHours()),0,0,0);
      timer=setTimeout(checkClock,Math.max(1000,t.getTime()-Date.now()+50));
    }
    document.addEventListener('visibilitychange',()=>{if(!document.hidden)checkClock();});
    host.addEventListener('pageshow',checkClock);
    host.addEventListener('storage',e=>{
      if(e.key!==null&&e.key!==storageKey)return;
      if(!store.sync(drafts.size))return;
      if(!store.failure){
        undo=null;lastMessage='';recentMeals=null;
        weeks=groupWeeks(store.state,byId);
      }
      refresh();
      announce();
    });
    function commit(state,message){
      store.write(state);
      weeks=groupWeeks(state,byId);
      recentMeals=null;
      lastMessage=store.failure?temporary:message;
      refresh();
      announce();
    }
    function save(mode){
      const key=selected();
      now=clock();
      const {r,lv,estimate,hasEnergy,allowed,badLevel,badEnergy,fromTrial}=current();
      let row=null;
      if(mode!==null){
        if(!r||badLevel||mode!=='planned'&&(!allowed||badEnergy||!hasEnergy&&estimate===null)){
          drawEditor();return;
        }
        row={id:r.id,level:lv,mode,energy:mode==='planned'?null:hasEnergy?energy.valueAsNumber:estimate};
        if(mode==='planned'&&fromTrial)row.trialEnergy=estimate;
      }
      const state=change(store.state,key,row,remember.checked,now,byId);
      undo={state:store.state,pos:{...selection}};
      drafts.delete(key);
      commit(state,mode===null?'已移除此餐。':mode==='planned'?'待做餐已保存。':'已记录此餐。');
      moveFocus(get('undo'));
    }
    function undoChange(){
      if(!undo)return;
      const {state,pos}=undo;
      undo=null;
      selection=pos;
      commit(state,'已撤销上一步。');
      moveFocus(get('slots').children[selection.slot]);
    }
    function choose(id,source,trial){
      checkClock();
      back=source;
      panel.open=true;
      const r=byId.get(Number(id));
      const active=slotKey(now.day,now.slot),existing=store.state.entries[active];
      const pos=r&&existing?.mode==='planned'&&existing.id===r.id&&!drafts.has(active)?{...now}
        :r?nextOpen(store.state.entries,drafts,now):null;
      selection=pos||{...now};
      if(r&&pos){
        drafts.set(selected(),{id:r.id,level:trial?.level||levelFor(r.id),value:'',fixed:trial||null,remember:true});
        lastMessage=selected()!==slotKey(now.day,now.slot)?'已选下一空餐，请核对日期。':'';
      }else lastMessage=r?'近期没有空餐，请先选择要修改的餐次。':'';
      refresh();
      const focus=r?get('editor'):panel.querySelector('summary');
      focus.focus({preventScroll:true});
      focus.scrollIntoView({behavior:'instant',block:'start'});
    }
    picker.onchange=()=>useRecipe(+picker.value);
    for(const input of [level,energy,remember])input.oninput=()=>{
      const key=selected();
      const draft=drafts.get(key)||fromRecord(store.state.entries[key]);
      drafts.set(key,{...draft,level:level.value,value:energy.value,remember:remember.checked,
        invalidEnergy:input===energy?energy.validity.badInput:draft.invalidEnergy});
      lastMessage='';
      drawEditor();
      drawWeek();
    };
    get('prev').onclick=()=>setPosition(shift(selection.day,-7),selection.slot);
    get('next').onclick=()=>setPosition(shift(selection.day,7),selection.slot);
    function selectCurrent(){now=clock();setPosition(now.day,now.slot);}
    get('today').onclick=selectCurrent;
    document.addEventListener('atlas:meal-current',()=>{back=null;selectCurrent();});
    get('date').onchange=e=>{
      if(e.target.value&&e.target.validity.valid)setPosition(e.target.value,selection.slot);
      else e.target.value=selection.day;
    };
    get('undo').onclick=undoChange;
    get('discard').onclick=()=>{drafts.delete(selected());lastMessage='';refresh();moveFocus(picker);};
    get('remove').onclick=()=>save(null);
    get('done').onclick=()=>save(current().mode);
    get('later').onclick=()=>save('planned');
    get('back').onclick=()=>{
      if(!back?.isConnected)return;
      panel.open=false;
      moveFocus(back);back=null;
    };
    get('copy').onclick=get('download').onclick=()=>{
      const link=elem('a');
      link.href=URL.createObjectURL(new Blob([JSON.stringify(store.state)],{type:'application/json'}));
      link.download='meal-journal-'+clock().day+'.json';
      link.click();setTimeout(()=>URL.revokeObjectURL(link.href),30000);
    };
    panel.ontoggle=()=>{if(panel.open){checkClock();refresh();}};
    get('plan').ontoggle=()=>{if(week&&get('plan').open)drawPlan();};
    get('history').ontoggle=()=>{if(get('history').open)drawHistory();};
    document.addEventListener('atlas:meal-choose',e=>choose(e.detail?.id));
    document.addEventListener('atlas:translated',()=>{if(panel.open&&week)drawWeek();});
    heading();
    checkClock();
    announce();
    return {levelFor,choose,stockChanged(){if(panel.open&&week){drawPlan();drawStock();}}};
  }
})(typeof window!=='undefined'?window:null);
