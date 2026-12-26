/* ledger.js */
// Local, manual transactions only. The XP budget receives an explicit preview,
// never access to this store or an automatic stock deduction.
(function(root){
  'use strict';
  const storageKey='sleep-atlas.resource-ledger.v1';
  const items={
    shards:'梦之碎片',candy:'家族糖果',points:'睡眠点数',poke:'宝可沙布蕾',great:'超级沙布蕾',
    ultra:'高级沙布蕾',master:'大师沙布蕾',small:'万能糖果S',medium:'万能糖果M',large:'万能糖果L',
    main:'主技能种子',sub:'副技能种子',diamonds:'钻石'
  };
  const kinds={count:'盘点',income:'收入',spend:'支出'};
  const reasons={
    income:['获得资源','睡眠研究','任务奖励','商店兑换','活动赠礼','研究社群'],
    spend:['消耗资源','宝可梦养成','锅子扩容','商店兑换','点心时间'],
    count:['核对库存']
  };
  function families(dex){
    // Same default pool as xp-budget.js, without loading the XP module.
    const members=new Map(dex.map(p=>[String(p.id),p])),original=new Map(),result=new Map(),pools=new Map();
    for(const mon of dex)if(!original.has(mon.number)||String(mon.id)===String(mon.number))original.set(mon.number,mon);
    for(const mon of dex){
      let base=mon;
      const seen=new Set();
      while(!seen.has(base.id)){
        seen.add(base.id);
        const next=members.get(String(base.previous))||original.get(base.number);
        if(!next||base===next)break;
        base=next;
      }
      const key='dex:'+base.number;
      result.set(String(mon.id),{mon,base,key});
      pools.set(key,base);
    }
    return {members:result,pools};
  }
  const own=(obj,k)=>Object.prototype.hasOwnProperty.call(obj,k);
  const object=x=>!!x&&typeof x==='object'&&!Array.isArray(x);
  const asset=(index,key)=>typeof key==='string'&&key!=='candy'&&(own(items,key)||index.pools.has(key));
  const valid=n=>Number.isSafeInteger(n)&&n>=0;
  const dateKey=ms=>new Date(ms).toISOString().slice(0,10);
  const stamp=s=>Date.parse(s+'T00:00:00Z');
  function dateOK(day){
    if(typeof day!=='string'||!/^\d{4}-\d\d-\d\d$/.test(day)||day<'1900-01-01'||day>'9998-12-31')return false;
    const ms=stamp(day);return Number.isFinite(ms)&&dateKey(ms)===day;
  }
  // Shift the local calendar, rather than subtracting four hours across DST.
  function today(now=new Date()){
    return dateKey(Date.UTC(now.getFullYear(),now.getMonth(),now.getDate()-(now.getHours()<4?1:0)));
  }
  function period(key,end,start){
    if(!dateOK(end))throw new RangeError('date');
    if(key==='custom'){
      if(!dateOK(start)||start>end)throw new RangeError('range');
      return {start,end};
    }
    const days=key==='week'?(new Date(stamp(end)).getUTCDay()+6)%7:key==='month'?29:0;
    return {start:key==='all'?'1900-01-01':dateKey(stamp(end)-days*86400000),end};
  }
  const fresh=()=>({version:1,entries:[],goals:{}});
  function checkRow(row,index){
    if(!object(row)||!asset(index,row.key)||!dateOK(row.day)||typeof row.type!=='string'||
      !own(kinds,row.type)||!valid(row.amount)||(!row.amount&&row.type!=='count')||
      !valid(row.reason)||row.reason>=reasons[row.type].length)throw new RangeError('invalid');
  }
  function sum(a,b){
    const n=a+b;
    if(!Number.isSafeInteger(n))throw new RangeError('overflow');
    return n;
  }
  function calculate(state,index){
    if(!object(state)||state.version!==1||!object(state.goals)||!Array.isArray(state.entries))throw new TypeError('version');
    const accounts=new Map();
    function get(key){
      if(!accounts.has(key))accounts.set(key,{key,balance:0,goal:0,rows:[]});
      return accounts.get(key);
    }
    for(const [key,n] of Object.entries(state.goals)){
      if(!asset(index,key)||!valid(n)||!n)throw new RangeError('goal');
      get(key).goal=n;
    }
    const ordered=state.entries.map((entry,id)=>{
      checkRow(entry,index);
      return {...entry,id};
    }).sort((a,b)=>a.day.localeCompare(b.day)||a.id-b.id);
    for(const entry of ordered){
      const a=get(entry.key);
      const delta=entry.type==='income'?entry.amount:entry.type==='spend'?-entry.amount:entry.amount-a.balance;
      const balance=sum(a.balance,delta);
      if(balance<0)throw Object.assign(new RangeError('negative'),{day:entry.day,missing:-balance});
      a.rows.push({...entry,delta,balance});
      a.balance=balance;
    }
    return accounts;
  }
  function stats(account,range,type='all'){
    const groups={income:new Map(),spend:new Map()};
    const data={rows:[],income:0,spend:0,corrections:0,net:0,groups};
    // A running balance can be safe while the sum of many deposits exceeds
    // the precision of Number. Keep history and edits available in that case.
    const total=(a,b)=>{
      if(typeof a==='number'&&typeof b==='number'&&Number.isSafeInteger(a+b))return a+b;
      const n=BigInt(a)+BigInt(b);
      return Number.isSafeInteger(Number(n))?Number(n):n;
    };
    for(const row of account?.rows||[]){
      if(row.day<range.start||row.day>range.end)continue;
      if(type==='all'||row.type===type)data.rows.push(row);
      if(row.type==='count')data.corrections=total(data.corrections,row.delta);
      else{
        const group=groups[row.type];
        data[row.type]=total(data[row.type],row.amount);
        group.set(row.reason,total(group.get(row.reason)||0,row.amount));
      }
    }
    data.net=total(data.income,-data.spend);
    data.rows.reverse();
    return data;
  }
  function apply(state,op,index,asOf){
    const entries=state.entries.slice(),goals={...state.goals};
    if(op.action==='goal'){
      if(!asset(index,op.key)||!valid(op.amount))throw new RangeError('goal');
      if(op.amount)goals[op.key]=op.amount;
      else delete goals[op.key];
    }else {
      if(op.action==='edit'||op.action==='remove'){
        if(!valid(op.id)||op.id>=entries.length)throw new RangeError('entry');
      }else if(op.action!=='add')throw new RangeError('action');
      if(op.action==='remove')entries.splice(op.id,1);
      else{
        checkRow(op.row,index);
        if(!dateOK(asOf)||op.row.day>asOf)throw new RangeError('future');
        if(op.action==='add')entries.push({...op.row});
        else entries[op.id]={...op.row};
      }
    }
    const next={version:1,entries,goals};
    return {state:next,accounts:calculate(next,index)};
  }
  // Keep untracked resources blank. A deliberately counted zero is a real limit.
  function budget(accounts,index,id,protect){
    const entry=index.members.get(String(id));
    if(!entry)return null;
    function available(key){
      const item=accounts.get(key);
      return item?.rows.length?Math.max(0,item.balance-(protect?item.goal:0)):undefined;
    }
    const stock=available(entry.key),wallet=available('shards');
    return stock===undefined&&wallet===undefined?null:{id:String(id),stock,wallet};
  }
  function openStore(storage,index){
    let raw=null,issue='',state=fresh(),accounts=new Map();
    try{
      raw=storage().getItem(storageKey);
      if(raw!==null)try{
        const value=JSON.parse(raw);
        accounts=calculate(value,index);
        state=value;
      }catch{issue='unreadable';}
    }catch{issue='blocked';}
    return {
      get state(){return state;},get accounts(){return accounts;},get issue(){return issue;},
      write(value){
        state=value.state;accounts=value.accounts;
        if(issue)return;
        try{
          const store=storage(),next=JSON.stringify(state);
          if(store.getItem(storageKey)!==raw){issue='conflict';return;}
          store.setItem(storageKey,next);raw=next;
        }catch{issue='blocked';}
      }
    };
  }
  let dashboard;
  const api=Object.freeze({storageKey,items,kinds,reasons,families,dateOK,today,period,fresh,calculate,stats,apply,budget,
    openStore,mount,choose(id){return mount()?.choose(id)??false;}});
  if(root)root.AtlasLedger=api;
  if(typeof module==='object'&&module.exports)module.exports=api;
  function mount(){
    if(dashboard)return dashboard;
    if(!root?.document||!root.AtlasDex)return;
    const body=document.getElementById('ledger-body');
    if(!body)return;
    const index=families(root.AtlasDex),book=openStore(()=>root.localStorage,index);
    const get=id=>body.querySelector('#lg-'+id);
    const fmt=n=>n.toLocaleString('zh-CN');
    const signed=n=>(n>0?'+':'')+fmt(n);
    const node=(tag,text,cls)=>{
      const n=document.createElement(tag);
      if(text!==undefined)n.textContent=text;
      if(cls)n.className=cls;
      return n;
    };
    const button=(text,fn)=>{
      const b=node('button',text);
      b.type='button';b.onclick=fn;return b;
    };
    const lead=(label,value)=>{
      const div=node('div');
      div.append(node('span',label),node('b',value));
      return div;
    };
    const keys=['shards','candy','points','poke'];
    const warnings={
      blocked:'浏览器无法保存收支记录。离开前请下载本页副本。',
      conflict:'其他页面已修改收支记录。本页更改只临时保留，请下载副本。',
      unreadable:'原收支记录无法读取，已保留原文件。本页更改只临时保留，请下载副本。'
    };
    const feedback={
      add:'已记入收支。',edit:'已更新这笔记录。',goal:'已更新余额目标。',
      remove:'已移除此笔。',undo:'已撤销上一步。'
    };
    const draft=new Map();
    let species='',editing=null,action='count',day=today(),undo=null,limit=10,lastChange='';
    body.innerHTML=
      '<div id="lg-warning" role="status" hidden><p></p><button type="button" id="lg-backup">下载收支副本</button></div>'+
      '<div class="lg-top"><label><span>记账资源</span><select id="lg-resource"></select></label>'+
      '<p>仅保存在本机。手动记账，不会自动扣减游戏资源或同步至账号。</p></div>'+
      '<div id="lg-quick" role="group" aria-label="常用资源"></div>'+
      '<details id="lg-family"><summary class="lg-family-head"><strong>糖果家族与培养对象</strong><span id="lg-family-label"></span></summary>'+
        '<div class="lg-selector"><label><span>查找宝可梦</span><input type="search" id="lg-search" autocomplete="off" placeholder="名称或图鉴编号"></label>'+
        '<label><span>选择宝可梦</span><select id="lg-species"></select></label></div>'+
        '<p id="lg-matches" role="status" hidden>未找到宝可梦</p>'+
        '<p>按养成预算的进化家族归类，部分形态共用。请对照游戏中的糖果名称。</p></details>'+
      '<div class="lg-grid">'+
        '<section id="lg-entry" tabindex="-1">'+
          '<div class="lg-row"><h3 id="lg-title">新增记录</h3><strong id="lg-name"></strong></div>'+
          '<div id="lg-actions" role="group" aria-label="记录类型"></div>'+
          '<p id="lg-explain"></p>'+
          '<div class="lg-fields"><label><span>记录日期</span><input type="date" id="lg-date" min="1900-01-01"></label>'+
          '<label><span id="lg-qty-title">数量</span><input id="lg-qty" type="number" inputmode="numeric" min="0" step="1" autocomplete="off" aria-describedby="lg-explain lg-preview"></label>'+
          '<label id="lg-reason-field"><span>收支来源</span><select id="lg-reason"></select></label></div>'+
          '<p id="lg-preview" role="status"></p>'+
          '<div class="lg-commit"><button type="button" id="lg-record"></button>'+
          '<button type="button" id="lg-cancel" hidden>取消修改</button><button type="button" id="lg-remove" hidden>移除此笔</button></div>'+
          '<div id="lg-feedback"><span role="status"></span><button type="button" id="lg-undo">撤销上一步</button></div>'+
        '</section>'+
        '<section id="lg-goal">'+
          '<div class="lg-row"><h3>余额目标</h3><strong id="lg-goal-name"></strong></div>'+
          '<div id="lg-progress"></div><progress id="lg-bar" max="1" value="0" aria-label="目标进度"></progress>'+
          '<div class="lg-target"><label><span>目标数量</span><input id="lg-goal-qty" type="number" inputmode="numeric" min="0" step="1" placeholder="填 0 取消目标"></label>'+
          '<button type="button" id="lg-save-goal">保存目标</button></div>'+
          '<p role="status" id="lg-goal-info"></p>'+
          '<div id="lg-xp"><div class="lg-row"><h3>带入养成预算</h3><strong id="lg-recipient"></strong></div><div id="lg-quote"></div>'+
            '<label><input id="lg-protect" type="checkbox"><span>仅带入超出目标的余额</span></label>'+
            '<p id="lg-xp-note"></p><button type="button" id="lg-find">选择宝可梦</button><a href="#xp-budget" id="lg-transfer">预填本次预算</a></div>'+
        '</section>'+
      '</div>'+
      '<details id="lg-balances"><summary>全部余额与目标</summary><div></div></details>'+
      '<section id="lg-history"><div class="lg-row"><h3>收支明细</h3><strong id="lg-ledger-name"></strong></div>'+
        '<div class="lg-filter"><label><span>统计范围</span><select id="lg-period">'+
          '<option value="week">本周</option><option value="today">今天</option><option value="month">近 30 天</option>'+
          '<option value="all">全部日期</option><option value="custom">自选日期</option></select></label>'+
          '<label><span>明细筛选</span><select id="lg-kind"><option value="all">全部类型</option></select></label>'+
          '<label hidden><span>起始日期</span><input id="lg-start" type="date" min="1900-01-01"></label>'+
          '<label hidden><span>结束日期</span><input id="lg-end" type="date" min="1900-01-01"></label>'+
        '</div>'+
        '<div id="lg-stats"></div><p id="lg-dates"></p>'+
        '<details id="lg-breakdown" hidden><summary>收入来源与支出去向</summary><div></div></details>'+
        '<div id="lg-list"></div><button type="button" id="lg-more" hidden>更多收支记录</button>'+
        '<p>按本地时间凌晨 4 点换日，周一开始新一周。同日按录入顺序结算。盘点差额单列，不计入净收支。</p>'+
      '</section>';
    const resource=get('resource'),who=get('species'),query=get('search'),qty=get('qty'),date=get('date');
    const goal=get('goal-qty'),reason=get('reason'),span=get('period'),kind=get('kind');
    const family=()=>index.members.get(species);
    const active=()=>resource.value==='candy'?family()?.key:resource.value;
    const current=()=>book.accounts.get(active());
    const number=field=>field.value!==''&&field.validity.valid&&valid(field.valueAsNumber)?field.valueAsNumber:null;
    const title=key=>index.pools.get(key)?.name||items[key]||items.candy;
    const amountLabel=account=>account?.rows.length?fmt(account.balance):'—';
    const firstOfWeek=()=>period('week',day).start;
    for(const [k,label] of Object.entries(items))resource.add(new Option(label,k));
    for(const [key,label] of Object.entries(kinds)){
      const b=button(label,()=>{
        chooseAction(key);
        preview();
      });
      b.dataset.kind=key;
      get('actions').append(b);
      kind.add(new Option(label,key));
    }
    get('start').value=firstOfWeek();
    get('end').value=day;
    function jump(control){
      control.focus({preventScroll:true});
      control.scrollIntoView({block:'nearest',behavior:'instant'});
    }
    function drawBalances(){
      const wrap=get('balances');
      if(!wrap.open)return;
      const grid=wrap.lastElementChild;
      grid.replaceChildren();
      for(const account of book.accounts.values()){
        const base=index.pools.get(account.key);
        const btn=button('',()=>{
          selectKey(base?'candy':account.key,base?String(base.id):species);
          jump(get('entry'));
        });
        const name=node('span');
        if(base)name.append(node('span',items.candy),' · ');
        name.append(node('span',title(account.key)));
        btn.append(name,node('b',amountLabel(account)));
        if(account.goal)btn.append(lead('目标数量',fmt(account.goal)));
        grid.append(btn);
      }
      if(!grid.childElementCount)grid.append(node('p','盘点余额或设定目标后，各项资源会出现在这里。'));
    }
    function drawQuick(){
      const columns=keys.includes(resource.value)?keys:[...keys.slice(0,-1),resource.value];
      get('quick').replaceChildren(...columns.map(k=>{
        const key=k==='candy'?family()?.key:k;
        const btn=button('',()=>{
          selectKey(k);
          get('quick').querySelector('[aria-pressed="true"]').focus({preventScroll:true});
        });
        btn.setAttribute('aria-pressed',String(resource.value===k));
        btn.dataset.asset=k;
        const account=book.accounts.get(key);
        btn.append(node('span',items[k]),node('b',amountLabel(account)));
        if(k==='candy')btn.append(node('small',family()?.base.name||'未选择家族'));
        else btn.append(node('small',account?.rows.length?'当前余额':'尚未盘点'));
        return btn;
      }));
    }
    const norm=s=>String(s||'').normalize('NFKC').trim().toLowerCase().replace(/[\s·#-]/g,'');
    let terms;
    function findSpecies(){
      if(!terms)terms=root.AtlasDex.map(p=>[p,[p.number,p.name,p.traditional,p.english,...(p.aliases||[]),root.AtlasLocale?.t(p.name)].map(norm)]);
      const q=norm(query.value),hits=terms.filter(([,names])=>names.some(n=>n.includes(q)));
      get('matches').hidden=!!hits.length;
      who.replaceChildren(new Option(hits.length?'选择宝可梦':'未找到宝可梦',''));
      // Keep the current selection visible while looking up a different family.
      if(species&&!hits.some(([p])=>String(p.id)===species))hits.unshift([family().mon]);
      for(const [p] of hits)who.add(new Option('#'+p.number+' · '+p.name,String(p.id)));
      who.value=species;
    }
    function drawFamily(){
      get('family').hidden=!['shards','candy'].includes(resource.value);
      if(resource.value==='candy')get('family').open=true;
      const label=get('family-label'),entry=family();
      label.replaceChildren();
      if(!entry)return;
      const url=root.AtlasArt?.pokemon?.[entry.mon.id];
      if(url){
        const portrait=node('img');
        portrait.alt='';portrait.src=url;label.append(portrait);
      }
      label.append(node('span',entry.mon.name),' · ',node('span',items.candy),' ',node('b',entry.base.name));
    }
    function chooseAction(type,reasonId=0){
      action=type;
      const count=type==='count';
      for(const b of get('actions').children)b.setAttribute('aria-pressed',String(type===b.dataset.kind));
      get('explain').textContent=count?'填入当时的实际持有量。盘点会校准该日余额，后续收支继续累加。':
        type==='spend'?'填入花掉的数量。不能使当天或之后的余额变为负数。':'填入新获得的数量。首次记录收入时从零开始。';
      get('qty-title').textContent=count?'实际持有量':'数量';
      get('reason-field').hidden=count;
      qty.min=count?0:1;
      reason.replaceChildren(...reasons[type].map((text,i)=>new Option(text,String(i))));
      reason.value=String(reasonId);
      get('record').textContent=editing!==null?'保存修改':count?'确认盘点':type==='spend'?'记一笔支出':'记一笔收入';
    }
    function transaction(){
      const amount=number(qty);
      if(!active())return {error:'请选择糖果对应的宝可梦。'};
      if(!dateOK(date.value)||date.value>today())return {error:'请选择今天或之前的日期。'};
      if(amount===null||action!=='count'&&!amount)return {error:action==='count'?'请输入非负整数。':'请输入正整数。'};
      const op={action:editing===null?'add':'edit',id:editing,
        row:{key:active(),amount,type:action,reason:+reason.value,day:date.value}};
      return check(op);
    }
    function check(op){
      try{return {op,result:apply(book.state,op,index,today())};}
      catch(e){
        if(e.message==='negative')return {error:'余额不足',day:e.day,detail:fmt(e.missing)};
        return {error:'数值超出范围，请检查记录。'};
      }
    }
    function preview(){
      const line=get('preview'),empty=qty.value===''&&!qty.validity.badInput;
      const result=transaction();
      line.replaceChildren();
      qty.setAttribute('aria-invalid',String(!empty&&(!valid(qty.valueAsNumber)||action!=='count'&&!qty.valueAsNumber)));
      date.setAttribute('aria-invalid',String(!dateOK(date.value)||date.value>today()));
      get('record').disabled=!!result.error;
      if(result.error&&empty&&active()&&date.validity.valid&&date.value){
        line.append(node('span','当前余额'),' · '+amountLabel(current()));
        line.dataset.error='false';
      }else if(result.error){
        line.dataset.error='true';
        if(result.day)line.append(result.day+' · ');
        line.append(node('span',result.error));
        if(result.detail)line.append(' '+result.detail);
      }else{
        line.dataset.error='false';
        line.append(node('span','保存后余额'),' · ',node('b',amountLabel(result.result.accounts.get(active()))));
      }
    }
    function goalPreview(){
      const n=number(goal),invalid=n===null&&(goal.value!==''||goal.validity.badInput);
      goal.setAttribute('aria-invalid',String(invalid));
      get('save-goal').disabled=!active()||n===null||n===(current()?.goal||0);
      get('goal-info').textContent=invalid?'请输入非负整数。':'';
    }
    function drawAccount(){
      const key=active(),account=current();
      for(const id of ['name','goal-name','ledger-name']){
        const el=get(id);el.replaceChildren();
        if(key&&index.pools.has(key))el.append(node('span',items.candy),' · ');
        el.append(node('span',title(key)));
      }
      const progress=get('progress'),bar=get('bar');
      progress.replaceChildren();
      progress.append(lead('当前余额',amountLabel(account)));
      bar.hidden=!account?.goal||!account.rows.length;
      if(account?.goal)progress.append(lead('目标数量',fmt(account.goal)));
      if(!bar.hidden){
        const gap=Math.max(0,account.goal-account.balance);
        bar.value=Math.min(1,account.balance/account.goal);
        progress.append(lead(gap?'还需积累':'目标已达成',gap?fmt(gap):'✓'));
      }
      goal.disabled=!key;
      goalPreview();drawBudget();
    }
    function drawBudget(){
      const view=get('xp'),link=get('transfer');
      view.hidden=!['candy','shards'].includes(resource.value);
      const data=budget(book.accounts,index,species,get('protect').checked);
      const quote=get('quote');
      quote.replaceChildren();
      get('recipient').hidden=!family();
      get('recipient').textContent=family()?.mon.name||'';
      if(data){
        quote.append(lead(items.candy,data.stock===undefined?'—':fmt(data.stock)),
          lead(items.shards,data.wallet===undefined?'—':fmt(data.wallet)));
      }
      link.hidden=!data;
      get('find').hidden=!!family();
      get('xp-note').textContent=!family()?'先选择要培养的宝可梦。':!data?'请先记录对应家族的糖果或梦之碎片。':
        '仅预填已记账的糖果和碎片，不扣余额，不保存预算。';
    }
    function drawBreakdown(data){
      const panel=get('breakdown'),grid=panel.lastElementChild;
      grid.replaceChildren();
      panel.hidden=!data?.income&&!data?.spend;
      if(panel.hidden||!panel.open)return;
      for(const type of ['income','spend']){
        if(!data[type])continue;
        const block=node('section');
        block.dataset.type=type;
        const header=node('h4',kinds[type]);
        header.append(' · '+fmt(data[type]));
        block.append(header);
        const pairs=[...data.groups[type]].sort((a,b)=>a[1]===b[1]?a[0]-b[0]:a[1]>b[1]?-1:1);
        for(const [reason,amount] of pairs){
          const ratio=Number(amount)/Number(data[type]);
          const fraction=ratio<0.001?'<0.1%':ratio>0.999&&pairs.length>1?'>99.9%':+(ratio*100).toFixed(1)+'%';
          const row=node('div'),meter=node('div');
          meter.setAttribute('aria-hidden','true');
          meter.style.setProperty('--ratio',(ratio*100)+'%');
          row.append(node('span',reasons[type][reason]),node('b',fmt(amount)+' · '+fraction),meter);
          block.append(row);
        }
        grid.append(block);
      }
    }
    let breakdown;
    function drawHistory(){
      const custom=span.value==='custom',start=get('start'),end=get('end');
      for(const control of [start,end]){
        control.parentElement.hidden=!custom;
        control.max=day;
      }
      const list=get('list'),dates=get('dates'),totals=get('stats'),more=get('more');
      list.replaceChildren();totals.replaceChildren();more.hidden=true;
      breakdown=null;drawBreakdown(null);
      let range,data;
      try{
        range=period(span.value,custom?end.value:day,start.value);
        if(range.end>day)throw new RangeError('future');
        data=stats(current(),range,kind.value);
      }catch(e){
        dates.textContent=e.message==='overflow'?'数值超出范围，请检查记录。':'请检查日期范围，不能晚于今天。';
        return;
      }
      dates.textContent=span.value==='all'?'':range.start===range.end?range.end:range.start+' – '+range.end;
      if(kind.value!=='all')dates.append(' ',node('span','筛选只影响明细，上方合计仍按整个时段计算。'));
      totals.append(lead('收入',fmt(data.income)),lead('支出',fmt(data.spend)),
        lead('净收支',signed(data.net)),lead('盘点差额',signed(data.corrections)));
      breakdown=data;drawBreakdown(data);
      for(const row of data.rows.slice(0,limit)){
        const b=button('',()=>edit(row));
        const left=node('span'),right=node('span');
        left.append(node('b',reasons[row.type][row.reason]),node('small',row.day));
        right.append(node('b',row.type==='count'?'= '+fmt(row.amount):signed(row.delta)),node('small',null));
        right.lastChild.append(node('span','结余'),' '+fmt(row.balance));
        b.dataset.type=row.type;
        b.append(node('span',kinds[row.type],'lg-tag'),left,right,node('span','编辑'));
        list.append(b);
      }
      if(!data.rows.length)list.append(node('p',active()?'此范围暂无记录。':'请选择糖果对应的宝可梦。'));
      more.hidden=data.rows.length<=limit;
    }
    function feedbackLine(){
      const el=get('feedback').firstElementChild;
      el.replaceChildren();
      if(lastChange)el.append(node('span',feedback[lastChange]));
      if(book.issue&&lastChange)el.append(' ',node('span','仅在本页有效'));
      if(undo)el.append(' ',node('b',title(undo.key)));
      get('undo').hidden=!undo;
      get('warning').hidden=!book.issue;
      get('warning').firstElementChild.textContent=warnings[book.issue]||'';
    }
    let focusKey;
    function draw(force=false){
      const previous=force?null:draft.get(active());
      focusKey=active();
      editing=previous?.editing??null;
      const row=editing!==null?book.state.entries[editing]:null;
      if(!row||row.key!==active())editing=null;
      const entry=editing!==null;
      for(const input of [qty,date,reason])input.disabled=!focusKey;
      get('title').textContent=entry?'修改记录':'新增记录';
      get('cancel').hidden=get('remove').hidden=!entry;
      get('remove').textContent='移除此笔';
      get('remove').dataset.confirm='false';
      date.max=day;
      date.value=previous?.date||day;
      qty.value=previous?.qty??'';
      goal.value=previous?.goal??(current()?.goal||'');
      chooseAction(previous?.action||(current()?.rows.length?'income':'count'),previous?.reason);
      drawQuick();drawFamily();drawBalances();drawAccount();preview();drawHistory();feedbackLine();
    }
    function hold(){
      if(!focusKey)return;
      draft.set(focusKey,{action,reason:+reason.value,date:date.value,qty:qty.value,goal:goal.value,editing});
    }
    function selectKey(kind,mon=species){
      hold();
      resource.value=kind;
      if(species!==mon||query.value){
        species=mon;query.value='';findSpecies();
      }
      limit=10;lastChange='';draw();
    }
    function edit(row){
      draft.set(active(),{action:row.type,reason:row.reason,qty:row.amount,date:row.day,editing:row.id,goal:goal.value});
      lastChange='';draw();jump(qty);
    }
    function save(op){
      const checked=check(op);
      if(checked.error){
        get('preview').dataset.error='true';
        get('preview').replaceChildren(checked.day?checked.day+' · ':'',node('span',checked.error),' '+(checked.detail||''));
        return;
      }
      const key=active();
      undo={state:book.state,accounts:book.accounts,key,resource:resource.value,species};
      lastChange=op.action;
      book.write(checked.result);
      // A removed row shifts later array positions. Never edit a different row by accident.
      if(op.action==='remove')for(const [k,d] of draft){
        if(d.editing!==null&&d.editing>op.id)d.editing--;
      }
      if(op.action==='goal'){
        hold();draft.get(key).goal=op.amount||'';
      }else {
        draft.delete(key);limit=10;
        if(!current()?.rows.length)kind.value='all';
      }
      draw();
    }
    function revert(){
      if(!undo)return;
      book.write(undo);
      resource.value=undo.resource;species=undo.species;
      query.value='';findSpecies();
      for(const [k,d] of draft)if(d.editing!==null)draft.delete(k);
      draft.delete(undo.key);
      undo=null;lastChange='undo';
      draw();jump(get('entry'));
    }
    resource.onchange=()=>selectKey(resource.value);
    query.oninput=findSpecies;
    query.onkeydown=e=>{
      if(e.key==='Enter'&&!e.isComposing){
        e.preventDefault();
        const q=norm(query.value);
        const choices=q?terms.filter(([,names])=>names.some(n=>n.includes(q))):[];
        const exact=choices.filter(([,names])=>names.includes(q));
        const pick=exact.find(([p])=>String(p.id)===q)||(exact.length===1&&exact[0])||(choices.length===1&&choices[0]);
        if(pick)selectKey(resource.value,String(pick[0].id));
        jump(who);
      }
    };
    who.onchange=()=>selectKey(resource.value,who.value);
    qty.oninput=date.oninput=preview;
    reason.onchange=preview;
    goal.oninput=goalPreview;
    get('record').onclick=()=>{
      const {op}=transaction();
      if(op)save(op);else preview();
    };
    get('save-goal').onclick=()=>save({action:'goal',key:active(),amount:number(goal)});
    get('cancel').onclick=()=>{draft.delete(active());draw();jump(qty);};
    get('remove').onclick=e=>{
      const b=e.currentTarget;
      if(b.dataset.confirm!=='true'){
        b.dataset.confirm='true';b.textContent='再次点击确认移除';
      }else save({action:'remove',id:editing});
    };
    get('remove').onblur=e=>{
      e.currentTarget.textContent='移除此笔';
      e.currentTarget.dataset.confirm='false';
    };
    get('undo').onclick=revert;
    get('balances').ontoggle=drawBalances;
    get('breakdown').ontoggle=()=>drawBreakdown(breakdown);
    get('find').onclick=()=>{
      get('family').open=true;
      jump(query);
    };
    get('protect').onchange=drawBudget;
    const filterHistory=()=>{limit=10;drawHistory();};
    span.onchange=kind.onchange=filterHistory;
    get('start').oninput=get('end').oninput=filterHistory;
    get('more').onclick=()=>{
      const next=limit;
      limit+=10;drawHistory();
      if(get('list').children[next])jump(get('list').children[next]);
    };
    get('transfer').onclick=e=>{
      if(e.ctrlKey||e.metaKey||e.shiftKey||e.altKey)return;
      const data=budget(book.accounts,index,species,get('protect').checked);
      if(!data){e.preventDefault();return;}
      // The normal in-app anchor handles deep links, focus and Back first.
      requestAnimationFrame(async()=>{
        if(location.hash!=='#xp-budget')return;
        try{
          await root.AtlasBoot.need('xp');
          if(location.hash==='#xp-budget')await root.AtlasXPBudget.prefill(data);
        }catch{
          get('xp-note').textContent='预算工具未加载，请返回重试。';
        }
      });
    };
    get('backup').onclick=()=>{
      const link=node('a');
      link.download='resource-ledger-'+today()+'.json';
      link.href=URL.createObjectURL(new Blob([JSON.stringify(book.state)],{type:'application/json'}));
      link.click();setTimeout(()=>URL.revokeObjectURL(link.href),30000);
    };
    function rollover(){
      const next=today();
      if(day===next)return;
      if(editing===null&&!qty.value&&date.value===day)date.value=next;
      date.max=next;
      if(get('end').value===day)get('end').value=next;
      day=next;
      drawHistory();preview();
    }
    function choose(id){
      const value=String(id);
      if(!index.members.has(value))return false;
      body.closest('details').open=true;
      selectKey('candy',value);
      return true;
    }
    body.closest('details').addEventListener('toggle',rollover);
    document.addEventListener('visibilitychange',()=>{if(!document.hidden)rollover();});
    body.addEventListener('focusin',rollover);
    document.addEventListener('atlas:translated',()=>{terms=null;findSpecies();});
    document.addEventListener('atlas:ledger-choose',e=>choose(e.detail?.id));
    findSpecies();draw();
    dashboard={choose};
    return dashboard;
  }
})(typeof window==='object'?window:null);
