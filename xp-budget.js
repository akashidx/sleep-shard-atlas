/* A player-controlled batch training budget. The calculation takes only local snapshots.
   Family candy follows the evolution chain (https://wiki.pokesleep.com/en/candy).
   Identical National Dex roots, including event variants, use one default pool;
   players can give a slot a custom pool name to override a family assumption. */
(function (root) {
  'use strict';
  const storageKey='sleep-atlas.training-batch.v1';
  const curves=['','normal','slow','legendary','mythical'];
  const natures=['normal','up','down'];
  const own=(o,k)=>Object.prototype.hasOwnProperty.call(o,k);
  const clean=s=>String(s??'').replace(/[\u0000-\u001F\u007F]/g,' ').trim();
  const norm=s=>clean(s).normalize('NFKC').toLowerCase();
  function families(dex,E=root?.AtlasEval){
    const evo=root?.AtlasEvolution||(typeof module==='object'&&module.exports?require('./evolution.js'):null);
    const entries=new Map(dex.map(p=>[String(p.id),p]));
    const originals=new Map();
    for(const p of dex)if(!originals.has(p.number)||p.id===String(p.number))originals.set(p.number,p);
    const map=new Map();
    for(const p of dex){
      let base=p;
      const seen=new Set();
      while(base && !seen.has(base.id)){
        seen.add(base.id);
        const next=entries.get(String(base.previous)) || originals.get(base.number);
        if(!next||next.id===base.id)break;
        base=next;
      }
      map.set(String(p.id),{p,base,key:'dex:'+base.number,paths:evo?.targets(p,entries)||[],neutral:!!E?.neutralOnly?.(p)});
    }
    return map;
  }
  function poolKey(index,row){
    const key=norm(row.pool);
    return key?'custom:'+key:index.get(row.id).key;
  }
  function draft(){
    return {mode:'normal',policy:'shards',wallet:'',limit:'',stocks:Object.create(null),rows:[]};
  }
  function helper(X,E,p,item){
    const cfg=item?.config;
    const level=cfg?E.normalize(p,cfg).level:1;
    const n=E.natureFor(p,cfg?.nature);
    const name=clean(item?.name);
    return {id:String(p.id),name:name===p.name?'':name.slice(0,40),
      level:level>X.cap?'':String(level),remaining:'',
      goal:String([10,25,30,50,60,X.cap].find(x=>x>level)??X.cap),
      group:curves[p.expType],nature:n.up==='E'?'up':n.down==='E'?'down':'normal',pool:''};
  }
  function integer(n,field,i,low=0,high=Number.MAX_SAFE_INTEGER,optional=false){
    if(optional && (n===undefined || n===''))return undefined;
    if((typeof n!=='number' && (typeof n!=='string' || !/^\d+$/.test(n))) ||
       !Number.isSafeInteger(+n) || +n<low || +n>high){
      throw Object.assign(new RangeError(field),{field,i,low,high});
    }
    return +n;
  }
  function prepare(X,index,model){
    if(!model || !['normal','mini','boost'].includes(model.mode) ||
       !['shards','candy'].includes(model.policy) || !model.stocks || typeof model.stocks!=='object' ||
       Array.isArray(model.stocks) || !Array.isArray(model.rows) || !model.rows.length)throw new TypeError('plan');
    const optional=(s,k,i)=>integer(s,k,i,0,Number.MAX_SAFE_INTEGER,true);
    const wallet=optional(model.wallet,'wallet');
    const limit=model.mode==='normal'?0:optional(model.limit,'limit');
    const pools=new Map();
    const rows=model.rows.map((row,i)=>{
      if(!index.has(row.id) || !curves.slice(1).includes(row.group) || !natures.includes(row.nature) ||
        typeof row.name!=='string'||row.name.length>40||typeof row.pool!=='string'||row.pool.length>30)
        throw new TypeError('helper');
      const level=integer(row.level,'level',i,1,X.cap);
      const target=integer(row.goal,'goal',i,level,X.cap);
      const path=index.get(row.id).paths.find(s=>s.id===row.evolution);
      if(row.evolution!==undefined&&row.evolution!==''&&!path)throw new RangeError('evolution');
      const goal=Math.max(target,path?.level||0);
      const span=X.need(row.group,level);
      const remaining=integer(row.remaining,'remaining',i,0,span,true);
      const start=X.create(row.group,level,remaining||undefined);
      const key=poolKey(index,row);
      if(!pools.has(key)){
        const stock=optional(own(model.stocks,key)?model.stocks[key]:'','stock',i);
        pools.set(key,{key,stock,count:0,need:0,spent:0,reserve:0});
      }
      pools.get(key).count++;
      pools.get(key).reserve+=path?.candy||0;
      return {start,goal,path,nature:index.get(row.id).neutral?'normal':row.nature,key};
    });
    return {wallet,limit,pools,rows,mode:model.mode,policy:model.policy};
  }

  // Two separate ledgers: a full-target request and a feasible run. Both visit helpers in
  // priority order. Any amount not spent raising a whole level is available to later rows.
  const left=(budget,spent)=>budget===undefined?undefined:Math.max(0,budget-spent);
  const gap=(budget,spent)=>budget===undefined?0:Math.max(0,spent-budget);
  function quote(X,M,profile,goal,stock,wallet,limit,mode,policy){
    const {start,nature}=profile;
    if(goal===start.level)return {state:start,count:0,cost:0,boost:0,candyGap:0,shardGap:0,steps:[],possible:true};
    let data;
    if(mode==='normal'||limit===0){
      const run=X.target(start,goal,nature,'normal');
      data={state:run.state,count:run.used,cost:run.shards,boost:0,
        steps:[{from:start.level,to:run.state.level,mode:'normal',qty:run.used,cost:run.shards}]};
    }else{
      const request={start,goal,nature,mode,limit,wallet};
      const r=M.optimise(X,{...request,stock:policy==='candy'?undefined:stock??Number.MAX_SAFE_INTEGER});
      data={state:r.state,count:r.count,cost:r.cost,boost:r.boost,steps:r.steps};
    }
    data.candyGap=gap(stock,data.count);
    data.shardGap=gap(wallet,data.cost);
    data.possible=!data.candyGap&&!data.shardGap;
    return data;
  }
  function* iterate(X,M,index,model){
    const {wallet,limit,pools,rows,mode,policy}=prepare(X,index,model);
    const totals=()=>({count:0,cost:0,boost:0});
    const need=totals(),spent=totals(),results=[];
    function charge(pool,key,r){
      const ledger=key==='need'?need:spent;
      pool[key]+=r.count;
      for(const k of ['cost','count','boost'])ledger[k]+=r[k];
    }
    let reached=0;
    for(const profile of rows){
      const {start,goal,key}=profile;
      const pool=pools.get(key);
      // Protect every selected evolution first, even a lower priority partner's.
      // Only candy left after the reservation can be converted to EXP.
      const available=left(pool.stock,pool.reserve);
      const stock=left(available,pool.spent),funds=left(wallet,spent.cost),cap=left(limit,spent.boost);
      const plannedStock=left(available,pool.need),plannedQuota=left(limit,need.boost);
      // Even the full-target estimate must respect the Shard budget when choosing a mix.
      // Fewer boosts can reach all targets without a deficit.
      const plannedFunds=left(wallet,need.cost);
      const total=quote(X,M,profile,goal,plannedStock,plannedFunds,plannedQuota,mode,policy);
      const atTurn=target=>quote(X,M,profile,target,stock,funds,cap,mode,policy);
      const redo=plannedStock!==stock || plannedQuota!==cap || plannedFunds!==funds;
      const full=redo?atTurn(goal):total;
      let actual=full;
      if(!full.possible){
        // A plan reaching level L passes every lower target. Search for the last affordable
        // whole level, then return partial-level leftovers to the shared budgets.
        let low=start.level,high=goal;
        actual=atTurn(low);
        const enough=stock!==0 && (funds===undefined || funds>=X.candy(start,1,profile.nature).shards);
        if(enough)while(high-low>1){
          const mid=Math.floor((high+low)/2);
          const attempt=atTurn(mid);
          if(attempt.possible){low=mid;actual=attempt;}else high=mid;
        }
      }
      if(actual.state.level>=goal)reached++;
      charge(pool,'need',total);charge(pool,'spent',actual);
      results.push({profile,total,full,actual});
      yield results.length;
    }
    let candyGap=0,reserve=0;
    for(const pool of pools.values()){
      reserve+=pool.reserve;
      pool.reserveGap=gap(pool.stock,pool.reserve);
      pool.gap=gap(pool.stock,pool.need+pool.reserve);
      pool.left=left(pool.stock,pool.spent+pool.reserve);
      candyGap+=pool.gap;
    }
    return {wallet,limit,mode,policy,reached,pools,results,need,spent,candyGap,reserve,
      shardGap:gap(wallet,need.cost),walletLeft:left(wallet,spent.cost),quotaLeft:left(limit,spent.boost)};
  }
  function allocate(X,M,index,model){
    const iterator=iterate(X,M,index,model);
    let step;
    do{step=iterator.next();}while(!step.done);
    return step.value;
  }

  function snapshot(X,index,model){
    const {pools}=prepare(X,index,model);
    const {mode,policy}=model;
    const stocks=Object.create(null);
    for(const [key,pool] of pools)stocks[key]=String(pool.stock??'');
    const fields=['id','name','level','goal','remaining','group','nature','pool'];
    const rows=model.rows.map(r=>{
      const saved=Object.fromEntries(fields.map(k=>[k,String(r[k]??'')]));
      if(r.evolution)saved.evolution=r.evolution;
      return saved;
    });
    return JSON.stringify({version:1,mode,policy,wallet:String(model.wallet??''),
      limit:mode==='normal'?'':String(model.limit??''),stocks,rows});
  }
  function restore(X,index,raw){
    const data=JSON.parse(raw);
    if(data?.version!==1)throw new TypeError('version');
    const saved=JSON.parse(snapshot(X,index,data));
    return {...draft(),...saved,stocks:Object.assign(Object.create(null),saved.stocks)};
  }
  function csv(rows){
    const cell=value=>{
      let s=clean(value);
      const normalized=s.normalize('NFKC').replace(/[\s\u0000-\u001F\u200B-\u200F\u202A-\u202E\u2060-\u206F\uFEFF]/g,'');
      if(/^[=+@-]/.test(normalized))s="'"+s;
      return '"'+s.replace(/"/g,'""')+'"';
    };
    return '\uFEFF'+rows.map(r=>r.map(cell).join(',')).join('\r\n')+'\r\n';
  }

  const natureLabels={normal:'正常',up:'加经验',down:'减经验'};
  const curveLabels={normal:'普通',slow:'准神',legendary:'传说',mythical:'幻兽'};
  const modeLabels={normal:'无增强',mini:'迷你糖果增强',boost:'糖果增强'};
  const strategyLabels={shards:'优先省碎片',candy:'优先省糖果'};
  let current,prefill,planEvolution;
  function mount(host){
    if(!host||current)return;
    const X=root.SleepXP,M=root.AtlasXPMix;
    const t=key=>root.AtlasLocale?.t(key,'xp')||key;
    const fmt=n=>n===undefined?t('不限'):n.toLocaleString(root.AtlasLocale?.lang||'zh-Hans');
    const lv=n=>'Lv.'+n;
    const make=(tag,cls='',text='')=>{
      const el=document.createElement(tag);
      if(cls)el.className=cls;
      if(text!=='')el.textContent=String(text);
      return el;
    };
    const p=key=>make('p','xb-note',t(key));
    const button=(key,fn,cls='')=>{
      const b=make('button',cls,t(key));
      b.type='button';b.onclick=fn;return b;
    };
    const avatar=id=>{
      const src=root.AtlasArt?.pokemon?.[id];
      if(!src)return make('span','xb-avatar');
      const a=make('img','xb-avatar');
      a.alt='';a.width=42;a.height=42;a.loading='lazy';a.src=src;
      return a;
    };
    const section=(el,n,title)=>{
      const h=make('h4','xb-heading');
      h.append(make('span','xb-num',n),make('span','',t(title)));
      el.append(h);
    };
    const idName=r=>t(index.get(r.id).p.name);
    const displayName=r=>r.name?r.name+' · '+idName(r):idName(r);
    const poolName=r=>clean(r.pool)?t('自定义组')+' · '+clean(r.pool):t(index.get(r.id).base.name)+' · '+t('进化家族');
    const groupNames=()=>{
      const names=new Map();
      for(const row of model.rows)names.set(poolKey(index,row),poolName(row));
      return names;
    };
    const panel=make('details','xb');panel.id='xp-budget';
    panel.setAttribute('translate','no');panel.dataset.noTranslate='';
    const top=make('summary','xb-summary');
    const badge=make('span','xb-art');
    badge.setAttribute('aria-hidden','true');
    badge.innerHTML='<svg viewBox="0 0 24 24" width="23" height="23" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"><path d="m12 3 10 5-10 5L2 8l10-5ZM2 12l10 5 10-5M2 16l10 5 10-5"/></svg>';
    const heading=make('span','xb-title'),count=make('span','xb-total');
    top.append(badge,heading,count);
    const body=make('div','xb-body');
    panel.append(top,body);
    (host.querySelector('.xi')||host.querySelector('.xp-switch')).after(panel);
    let index,E,loading,model=draft(),last=null,dirty=false,revision=0,busy=false;
    let picker,editor,pools,output,submit,notice,save,clear,source=null,read=0,boxRemote=false;
    let forget,hasLocal=false;
    const expanded=new Set(),origins=new Map();
    const controls=new Map(),stockInputs=new Map();
    const title=()=>{
      heading.replaceChildren(make('strong','',t('批量培养预算')),
        make('small','',t('按优先顺序分配家族糖果、梦之碎片和增强额度。')));
      count.hidden=!model.rows.length;
      count.textContent=fmt(model.rows.length);
    };
    const status=(key,bad=false)=>{
      notice.textContent=key?t(key):'';
      notice.classList.toggle('xb-danger',bad);
    };
    function cancel(){
      revision++;
      last=null;busy=false;
      if(submit)submit.disabled=false;
      if(output)output.replaceChildren();
    }
    function edit(){
      cancel();dirty=true;status('');
      body.querySelectorAll('[aria-invalid=true]').forEach(f=>f.removeAttribute('aria-invalid'));
      body.querySelectorAll('.xb-field-error').forEach(f=>f.remove());
    }
    function field(parent,name,control){
      const l=make('label','xb-label');
      l.append(make('span','',t(name)),control);parent.append(l);
      return control;
    }
    function number(parent,name,value,min,max,placeholder,apply){
      const f=make('input');
      f.type='number';f.step='1';f.inputMode='numeric';
      f.min=String(min);f.max=String(max??Number.MAX_SAFE_INTEGER);
      f.value=value==='!'?'':value;f.placeholder=placeholder;
      f.oninput=()=>{
        edit();apply(f.validity.badInput?'!':f.value);
      };
      return field(parent,name,f);
    }
    function select(parent,name,choices,value,apply){
      const f=make('select');
      for(const [key,label] of Object.entries(choices)){
        const op=make('option','',t(label));op.value=key;f.append(op);
      }
      f.value=value;f.onchange=()=>{edit();apply(f.value);};
      return field(parent,name,f);
    }
    const anchor=el=>{el.scrollIntoView({block:'nearest'});};
    function move(row,by){
      const i=model.rows.indexOf(row),next=i+by;
      if(i<0||next<0||next>=model.rows.length)return;
      model.rows.splice(i,1);model.rows.splice(next,0,row);
      edit();drawEditor();
      const el=controls.get(row).card;
      el.querySelector('summary').focus({preventScroll:true});anchor(el);
    }
    function remove(row){
      const i=model.rows.indexOf(row);
      if(i<0)return;
      model.rows.splice(i,1);expanded.delete(row);origins.delete(row);
      if(!model.rows.length)model.stocks=Object.create(null);
      edit();drawEditor();
    }
    const routeText=path=>path.steps.map(s=>idName(s)+' · '+root.AtlasEvolution.requirements(s,t).join(' · ')).join(' → ');
    function rowEditor(row,i){
      const card=make('li','xb-row'),detail=make('details','xb-detail');
      const summary=make('summary','xb-identity');
      const about=make('span','xb-about'),name=make('strong'),badge=make('small');
      about.append(name,badge);
      summary.append(make('span','xb-rank',i+1),avatar(row.id),about);
      const actions=make('div','xb-row-actions');
      for(const [by,key,sign] of [[-1,'上移','↑'],[1,'下移','↓'],[0,'移除','×']]){
        const b=button(key,()=>by?move(row,by):remove(row));
        b.disabled=by<0?i===0:by>0?i===model.rows.length-1:false;
        b.title=t(key);b.setAttribute('aria-label',t(key)+' · '+displayName(row));
        b.textContent=sign;actions.append(b);
      }
      const fields=make('div','xb-fields');
      const nameInput=make('input');nameInput.type='text';nameInput.maxLength=40;
      nameInput.value=row.name;nameInput.placeholder=idName(row);
      nameInput.oninput=()=>{edit();row.name=nameInput.value;describe();};
      field(fields,'昵称',nameInput);
      const pool=make('input');pool.type='text';pool.maxLength=30;
      pool.value=row.pool;pool.placeholder=t(index.get(row.id).base.name)+' · '+t('进化家族');
      pool.setAttribute('list','xb-pool-options');
      pool.oninput=()=>{edit();row.pool=pool.value;describe();drawPools();};
      field(fields,'自定义组',pool);
      const level=number(fields,'当前等级',row.level,1,X.cap,'1–'+X.cap,v=>{row.level=v;describe();});
      const remaining=number(fields,'升级剩余 EXP',row.remaining,0,undefined,t('刚升级可留空'),v=>row.remaining=v);
      const goal=number(fields,'目标等级',row.goal,1,X.cap,'1–'+X.cap,v=>{row.goal=v;describe();});
      const group=select(fields,'经验类型',curveLabels,row.group,v=>{row.group=v;describe();});
      const nature=select(fields,'性格经验效果',natureLabels,row.nature,v=>{row.nature=v;describe();});
      if(index.get(row.id).neutral){nature.disabled=true;nature.value=row.nature='normal';}
      const hint=make('p','xb-assist');
      fields.append(hint);
      const choices=index.get(row.id).paths;
      const route=make('div','xb-route');
      if(choices.length){
        const pick=make('select','xb-evolve');
        const none=make('option','',t('只升级'));none.value='';pick.append(none);
        for(const path of choices){
          const option=make('option','',idName(path)+' · '+path.candy);
          option.value=path.id;pick.append(option);
        }
        pick.value=row.evolution||'';
        pick.onchange=()=>{edit();row.evolution=pick.value;describe();};
        field(fields,'进化目标与预留糖果',pick);
        pick.parentElement.classList.add('xb-evolution');
        fields.append(route);
      }
      function describe(){
        name.textContent=displayName(row);
        const valid=+row.level>=1 && +row.level<=X.cap && Number.isInteger(+row.level);
        goal.min=valid?row.level:'1';
        const path=choices.find(item=>item.id===row.evolution);
        const goalLevel=Math.max(+row.goal||0,path?.level||0);
        badge.textContent=(valid?lv(row.level):t('请填写实际等级'))+' → '+lv(goalLevel||'—')+(path?' · '+idName(path):'')+' · '+poolName(row);
        route.hidden=!path;
        if(path){
          const tall=path.level>+row.goal;
          route.replaceChildren(make('strong','',t('进化预留')+' ×'+path.candy+' · '+t('预算目标')+' '+lv(goalLevel)));
          if(tall)route.append(make('div','',t('预算按进化所需的最低等级上调，保留原输入。')));
          for(const step of path.steps){
            const line=make('div','xb-route-step');
            const source=make('a','',idName(step)+' ↗');
            source.href=root.AtlasEvolution.reference(step);source.target='_blank';source.rel='noopener noreferrer';
            line.append(source,make('span','',root.AtlasEvolution.requirements(step,t).join(' · ')));
            route.append(line);
          }
        }
        if(valid){
          const span=X.need(row.group,+row.level);remaining.max=String(span);
          hint.textContent=t('升级剩余 EXP')+' · 0–'+fmt(span);
        }else{remaining.removeAttribute('max');hint.textContent=t('请填写实际等级');}
      }
      describe();
      detail.append(summary,fields);detail.open=expanded.has(row);
      detail.ontoggle=()=>{if(detail.isConnected){if(detail.open)expanded.add(row);else expanded.delete(row);}};
      card.append(detail,actions);
      controls.set(row,{card,detail,level,remaining,goal,group,nature});
      return card;
    }

    const globalFields={};
    function drawPools(){
      pools.replaceChildren();stockInputs.clear();
      const grid=make('div','xb-pool-grid'),names=groupNames();
      const suggestions=make('datalist');suggestions.id='xb-pool-options';
      for(const [key,label] of names){
        const f=number(grid,label,model.stocks[key]??'',0,undefined,t('不限'),v=>model.stocks[key]=v);
        stockInputs.set(key,f);
        if(key.startsWith('custom:')){
          const option=make('option');option.value=clean(model.rows.find(r=>poolKey(index,r)===key).pool);
          suggestions.append(option);
        }
      }
      pools.append(grid,suggestions);
    }
    function drawEditor(){
      controls.clear();editor.replaceChildren();title();
      editor.hidden=!model.rows.length;
      if(editor.hidden)return;
      section(editor,1,'培养优先顺序');
      editor.append(p('点击伙伴改等级、性格或库存组。超出游戏上限时，请先填实际等级。'));
      const list=make('ol','xb-list');
      model.rows.forEach((r,i)=>list.append(rowEditor(r,i)));
      editor.append(list);
      const group=make('div','xb-group');
      section(group,2,'共享库存');
      const settings=make('div','xb-settings');
      globalFields.wallet=number(settings,'可用梦之碎片',model.wallet,0,undefined,t('不限'),v=>model.wallet=v);
      const mode=select(settings,'增强方式',modeLabels,model.mode,v=>{model.mode=v;updateMode();});
      const policy=select(settings,'分配偏好',strategyLabels,model.policy,v=>model.policy=v);
      const quota=number(settings,'剩余可增强颗数',model.limit,0,undefined,t('不限'),v=>model.limit=v);
      globalFields.limit=quota;
      const rate=make('p','xb-assist');
      function updateMode(){
        const off=mode.value==='normal';
        policy.parentElement.hidden=quota.parentElement.hidden=rate.hidden=off;
        if(!off){
          const r=X.modes[mode.value];
          rate.textContent='EXP ×'+r.xp+' / '+t('梦之碎片')+' ×'+r.shards+' · '+t('仅限对应活动，额度填所有伙伴合计可增强的颗数。');
        }
      }
      updateMode();
      pools=make('div','xb-pools');
      const note=p('默认按进化家族共用糖果。同图鉴编号的形态默认归在一起。可为需要调整的伙伴填相同的自定义组名，另设库存。');
      const link=make('a','',t('糖果归属说明'));
      link.href='https://wiki.pokesleep.com/en/candy';link.target='_blank';link.rel='noopener noreferrer';
      note.append(' ',link);
      group.append(settings,rate,make('h5','',t('各组可用糖果')),pools,note);
      group.append(p('留空表示不限，填 0 表示没有。先为所选进化预留糖果，再按优先顺序升级。已选的进化费用不用手动扣除。'));
      drawPools();editor.append(group);
      const bottom=make('div','xb-group');
      section(bottom,3,'分配与操作顺序');
      bottom.append(p('按顺序逐只升级。资源不足时升到能达到的最高整级，余量留给后面的伙伴。可调整顺序重新分配。'));
      const actions=make('div','xb-buttons');
      submit=button('计算分配',calculate,'xb-primary');
      save=button('保存到本机',persist);
      clear=button('清空当前清单',reset);
      actions.append(submit,save,clear);
      bottom.append(actions,p('只有点击保存才会在本浏览器留存此方案和昵称。同一浏览器的使用者可以恢复。不会写入盒子或云端。'));
      output=make('div','xb-output');
      output.setAttribute('aria-live','polite');
      bottom.append(output);editor.append(bottom);
    }
    function issue(e){
      const row=model.rows[e.i],ref=controls.get(row);
      const input=e.field==='stock'&&row?stockInputs.get(poolKey(index,row)):ref?.[e.field]||globalFields[e.field];
      status('请检查标记的输入项。库存和额度只接受非负整数。',true);
      if(input){
        if(ref&&e.field!=='stock')ref.detail.open=true;
        const error=make('small','xb-field-error xb-danger',e.high===Number.MAX_SAFE_INTEGER?
          t('请填非负整数或留空。'):fmt(e.low)+'–'+fmt(e.high));
        input.parentNode.querySelector('.xb-field-error')?.remove();
        error.setAttribute('role','alert');input.after(error);
        input.setAttribute('aria-invalid','true');input.focus();anchor(input);
      }else anchor(notice);
    }
    function persist(){
      let raw;
      try{raw=snapshot(X,index,model);}catch(e){issue(e);return;}
      try{
        if(root.localStorage.getItem(storageKey) && !root.confirm(t('覆盖此浏览器中上次保存的批量方案？')))return;
        root.localStorage.setItem(storageKey,raw);dirty=false;hasLocal=true;forget.hidden=false;
        status('已保存到此浏览器。下次点「恢复本机方案」即可继续。');
      }catch{status('本机存储不可用。当前清单仍可计算。',true);}
      anchor(notice);
    }
    function reset(){
      if(!root.confirm(t('清空当前清单？不会删除已保存的本机方案。')))return;
      replace(draft());status('');
    }
    function replace(data){
      cancel();model=data;origins.clear();expanded.clear();source=null;dirty=false;
      read++;picker.replaceChildren();drawEditor();anchor(panel.querySelector('summary'));
    }
    function recover(){
      try{
        const raw=root.localStorage.getItem(storageKey);
        if(!raw){status('此浏览器暂无已保存的批量方案。');return;}
        const saved=restore(X,index,raw);
        if(dirty && !root.confirm(t('恢复本机方案将替换当前未保存的更改，继续吗？')))return;
        replace(saved);hasLocal=true;forget.hidden=false;status('已恢复本机方案。');
      }catch{status('无法读取方案，当前清单保持不变。',true);}
    }
    function forgetLocal(){
      if(!root.confirm(t('删除此浏览器保存的批量方案？保留当前清单。')))return;
      try{
        root.localStorage.removeItem(storageKey);hasLocal=false;forget.hidden=true;
        dirty=!!model.rows.length;status('已删除本机保存的批量方案。');
      }catch{status('本机存储不可用。当前清单仍可计算。',true);}
    }
    function append(items,box,evolution){
      source=null;picker.replaceChildren();read++;
      let first;
      const existing=new Set(origins.values());
      for(const item of items){
        if(box&&existing.has(item.uid))continue;
        const data=index.get(String(item.id));
        if(!data)continue;
        const row=helper(X,E,data.p,box?item:undefined);
        if(evolution)row.evolution=evolution;
        if(box){origins.set(row,item.uid);existing.add(item.uid);}
        model.rows.push(row);
        if(!first||row.level==='')expanded.add(row);
        first=first||row;
      }
      if(!first){status('所选伙伴已在清单中。');return false;}
      if(box)boxRemote=!!root.AtlasAccount?.remote;
      edit();drawEditor();
      const card=controls.get(first).card;
      card.querySelector('summary').focus({preventScroll:true});
      anchor(card);return true;
    }
    function chooser(){
      picker.replaceChildren();
      if(!source)return;
      const {items,box,chosen}=source;
      const header=make('div','xb-picker-head');
      const query=make('input');query.type='search';query.value=source.query;query.maxLength=70;
      query.placeholder=t('名称、昵称或编号');
      field(header,'搜索伙伴',query);
      const cancel=button('取消',()=>{source=null;picker.replaceChildren();});
      const grid=make('div','xb-grid'),footer=make('div','xb-buttons'),page=make('span','xb-page');
      const prev=button('上一页',()=>{source.start-=8;paint();});
      const next=button('下一页',()=>{source.start+=8;paint();});
      const apply=button('添加已选',()=>append(items.filter((_,i)=>chosen.has(i)),box),'xb-primary');
      footer.append(prev,page,next,apply);header.append(cancel);
      picker.append(header,grid,footer);
      const existing=new Set(origins.values());
      function count(){
        apply.disabled=!chosen.size;
        apply.textContent=t('添加已选')+' · '+fmt(chosen.size);
      }
      function paint(){
        const term=norm(source.query),hits=[];
        items.forEach((item,i)=>{
          const p=index.get(String(item.id))?.p;
          if(!p)return;
          if(!term||[item.name,p.name,p.english,p.traditional,p.number,t(p.name),...(p.aliases||[])].some(s=>norm(s).includes(term)))hits.push(i);
        });
        const start=source.start;
        grid.replaceChildren();prev.disabled=!start;next.disabled=start+8>=hits.length;
        prev.hidden=next.hidden=hits.length<=8;
        page.textContent=hits.length?(start+1)+'–'+Math.min(start+8,hits.length)+' / '+hits.length:'';
        if(!hits.length)grid.append(p('没有符合条件的伙伴。'));
        for(const i of hits.slice(start,start+8)){
          const item=items[i],p=index.get(String(item.id)).p,known=box&&existing.has(item.uid);
          const option=make('label','xb-choice'),check=make('input');
          check.type='checkbox';check.checked=known||chosen.has(i);check.disabled=known;
          check.onchange=()=>{if(check.checked)chosen.add(i);else chosen.delete(i);count();};
          const name=box&&item.name!==p.name?item.name:t(p.name);
          const caption=make('span','xb-about');
          caption.append(make('strong','',name),
            make('small','',known?t('已在清单中'):box?t(p.name)+' · '+lv(item.config.level):'#'+p.number));
          option.append(check,avatar(item.id),caption);
          grid.append(option);
        }
        count();
      }
      query.oninput=()=>{source.query=query.value;source.start=0;paint();};
      paint();
    }

    async function choose(box,uid){
      const generation=++read;
      source=null;picker.replaceChildren();status('');
      let items;
      if(box){
        status('正在读取盒子…');
        try{
          if(!root.getAtlasHelpers)await root.AtlasBoot.need('tools');
          await root.AtlasAccount?.whenReady?.();
          if(root.atlasBoxAvailable&&!root.atlasBoxAvailable())throw Error();
          if(generation!==read)return false;
          items=root.getAtlasHelpers();
        }catch{
          if(generation===read)status('读取失败，请重新尝试。',true);
          return false;
        }
        status('');
        if(uid!==undefined){
          const entry=items.find(r=>r.uid===uid);
          if(!entry){status('当前盒子没有这只伙伴，请确认盒子已载入。',true);return false;}
          return append([entry],true);
        }
        if(!items.length){status('盒子暂无伙伴。可从图鉴添加，或等登录完成后再试。');return false;}
      }else items=Array.from(index.values(),v=>v.p);
      source={items,box,chosen:new Set(),query:'',start:0};
      chooser();anchor(picker.querySelector('input'));
      return true;
    }
    function calculate(){
      if(busy)return;
      cancel();status('');
      const job=revision,iterator=iterate(X,M,index,model);
      busy=true;submit.disabled=true;
      function advance(){
        if(job!==revision)return;
        const started=performance.now();
        try{
          do{
            const next=iterator.next();
            if(next.done){
              last=next.value;busy=false;submit.disabled=false;
              summary();anchor(output.firstElementChild);return;
            }
            if(performance.now()-started>10){
              output.textContent=t('正在分配…')+' '+next.value+' / '+model.rows.length;
              setTimeout(advance,0);return;
            }
          }while(true);
        }catch(e){cancel();issue(e);}
      }
      advance();
    }
    function stepText(step){
      return t(step.mode==='normal'?'普通糖果':modeLabels[step.mode])+' × '+fmt(step.qty);
    }
    function download(){
      if(!last)return;
      const headers=['优先级','昵称','宝可梦','库存组','当前等级','升级剩余 EXP','目标等级','性格经验效果','经验类型',
        '预算内可达','实际使用糖果','消耗梦之碎片','增强用量','目标需糖果','目标需碎片','喂糖顺序'];
      if(last.reserve)headers.push('进化预留','进化路线与条件','库存组预留缺口');
      const reported=new Set();
      const lines=last.results.map(({profile,actual,total},i)=>{
        const shortage=reported.has(profile.key)?'':last.pools.get(profile.key).reserveGap;
        reported.add(profile.key);
        const row=model.rows[i];
        return [i+1,row.name,idName(row),poolName(row),profile.start.level,profile.start.remaining,profile.goal,
          t(natureLabels[profile.nature]),t(curveLabels[row.group]),actual.state.level,actual.count,actual.cost,
          actual.boost,total.count,total.cost,actual.steps.map(stepText).join(' → '),
          ...(last.reserve?[profile.path?.candy||0,profile.path?routeText(profile.path):'',shortage]:[])];
      });
      const blob=new Blob([csv([headers.map(t),...lines])],{type:'text/csv;charset=utf-8'});
      const a=make('a');a.download='sleep-atlas-training.csv';a.href=URL.createObjectURL(blob);
      document.body.append(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(a.href),15000);
    }
    function summary(){
      if(!last)return;
      const {reached,pools,spent,need,results,candyGap,shardGap,walletLeft,quotaLeft,mode}=last;
      const header=make('div','xb-out-heading');
      const ring=make('div','xb-ring');
      ring.setAttribute('aria-hidden','true');
      ring.style.setProperty('--xb-fill',(100*reached/results.length)+'%');
      ring.append(make('span','',Math.round(100*reached/results.length)+'%'));
      const about=make('div','xb-about');
      about.append(make('strong','',t(last.reserve?'等级达标':'可达目标')+' '+fmt(reached)+' / '+fmt(results.length)),
        make('small','',t('库存组')+' '+fmt(pools.size)+' · '+t(modeLabels[mode])));
      header.append(ring,about,button('导出 CSV',download));
      const metrics=make('dl','xb-metrics');
      function stat(key,value,target,shortage,remain){
        const block=make('div');
        block.append(make('dt','',t(key)),make('dd','',fmt(value)),
          make('dd','xb-extra',t('全部达标需')+' '+fmt(target)));
        if(shortage)block.append(make('dd','xb-extra xb-danger',t('缺口')+' '+fmt(shortage)));
        else if(remain!==undefined)block.append(make('dd','xb-extra',t('剩余')+' '+fmt(remain)));
        metrics.append(block);
      }
      const held=[...pools.values()].reduce((n,p)=>n+p.reserve-p.reserveGap,0);
      stat(last.reserve?'升级与进化合计':'实际使用糖果',spent.count+held,need.count+last.reserve,candyGap);
      stat('消耗梦之碎片',spent.cost,need.cost,shardGap,walletLeft);
      if(mode!=='normal')stat('增强用量',spent.boost,need.boost,0,quotaLeft);
      const stock=make('details','xb-stock-report');
      stock.append(make('summary','',t('各组用量和缺口')+' · '+fmt(pools.size)));
      const names=groupNames();
      for(const pool of pools.values()){
        const line=make('div','xb-stock-line');
        line.append(make('strong','',names.get(pool.key)),
          make('span','',t('实际使用糖果')+' '+fmt(pool.spent)+' / '+fmt(pool.stock)+(pool.reserve?' · '+t('进化预留')+' '+fmt(pool.reserve):'')),
          make('span','',t('全部达标需')+' '+fmt(pool.need+pool.reserve)),
          make('span',pool.gap?'xb-danger':'',pool.gap?t('缺口')+' '+fmt(pool.gap):t('剩余')+' '+fmt(pool.left)));
        if(pool.reserveGap)line.append(make('strong','xb-danger',t('库存组预留缺口')+' '+fmt(pool.reserveGap)));
        stock.append(line);
      }
      stock.open=!!candyGap;
      output.replaceChildren(header,metrics,stock,p('全部达标的费用按同一优先顺序独立试算。缺糖逐组统计，其他组有余量也不能抵扣。'));
      if(last.reserve){
        const items=new Map();
        for(const {profile} of results){
          for(const item of profile.path?.items||[])items.set(item,(items.get(item)||0)+1);
        }
        const info=make('div','xb-route');
        info.append(make('strong','',t('实际使用糖果')+' '+fmt(spent.count)+' · '+t('进化预留')+' '+fmt(held)+' / '+fmt(last.reserve)));
        if(items.size)info.append(make('div','',t('所需道具')+' · '+[...items].map(([item,n])=>t(item)+' ×'+n).join(' / ')));
        info.append(make('div','',t('等级达标只看升级。进化预留按所需数量列出，并不代表库存足够。道具、共同睡眠、时段等条件请另行确认。')));
        output.append(info);
      }
      if(last.wallet===undefined || (mode!=='normal'&&last.limit===undefined) || [...pools.values()].some(v=>v.stock===undefined)){
        output.append(p('未填的库存或额度按不限量估算。执行前请核对实际余量。'));
      }
      output.append(make('h5','',t('喂糖顺序')));
      const list=make('ol','xb-list');
      results.forEach(({profile,actual,total,full},i)=>{
        const row=model.rows[i],card=make('li','xb-result');
        const detail=make('details','xb-detail'),head=make('summary','xb-identity');
        const who=make('span','xb-about'),done=actual.state.level>=profile.goal;
        who.append(make('strong','',displayName(row)),
          make('small','',lv(profile.start.level)+' → '+lv(actual.state.level)+' · '+t('目标等级')+' '+lv(profile.goal)));
        const badge=make('span','xb-state'+(done?'':' xb-wait'),t(done?(profile.path?'等级达标':'可达目标'):actual.count?'部分可升':'暂缓'));
        head.append(make('span','xb-rank',i+1),avatar(row.id),who,badge);
        const body=make('div','xb-breakdown');
        const costLine=r=>t('糖果')+' '+fmt(r.count)+' / '+t('梦之碎片')+' '+fmt(r.cost);
        body.append(make('strong','',costLine(actual)));
        if(profile.path)body.append(make('div','xb-route',routeText(profile.path)));
        if(!done){
          const missing=[];
          if(full.candyGap)missing.push(t('糖果')+' '+fmt(full.candyGap));
          if(full.shardGap)missing.push(t('梦之碎片')+' '+fmt(full.shardGap));
          body.append(make('p','xb-danger',t('轮到这只时的达标缺口')+' · '+missing.join(' / ')));
        }
        if(actual.steps.length){
          const sequence=make('ol','xb-steps');
          actual.steps.forEach((step,j)=>{
            const line=make('li');
            line.append(make('span','xb-rank',j+1),make('strong','',stepText(step)),
              make('span','',lv(step.from)+' → '+lv(step.to)+' · '+t('梦之碎片')+' '+fmt(step.cost)));
            sequence.append(line);
          });
          body.append(sequence);
        }
        body.append(make('p','xb-note',t('全部达标需')+' · '+costLine(total)));
        detail.append(head,body);card.append(detail);list.append(card);
        detail.open=results.length<=3||i===0;
      });
      output.append(list);
    }

    function render(){
      title();
      const actions=make('div','xb-buttons');
      forget=button('删除本机方案',forgetLocal,'xb-danger');forget.hidden=!hasLocal;
      actions.append(button('从盒子添加',()=>choose(true),'xb-primary'),
        button('从图鉴添加',()=>choose(false)),button('恢复本机方案',recover),forget);
      notice=make('p','xb-status');notice.setAttribute('role','status');
      picker=make('div','xb-picker');editor=make('section','xb-editor');
      body.replaceChildren(actions,notice,picker,editor);
      if(source)chooser();
      drawEditor();
      if(last)summary();
      if(busy)submit.disabled=true;
    }
    async function ready(){
      if(index)return true;
      if(!loading){
        body.replaceChildren(p('正在加载图鉴…'));
        loading=(async()=>{
          try{
            if(!root.AtlasEval||!root.AtlasDex)await root.AtlasBoot.need('engine');
            E=root.AtlasEval;index=families(root.AtlasDex,E);
            render();return true;
          }catch{
            body.replaceChildren(p('读取失败，请重新尝试。'),button('重试',()=>ready()));
            index=null;return false;
          }
        })();
      }
      const ok=await loading;
      loading=null;return ok;
    }
    panel.ontoggle=()=>{if(panel.open)ready();};
    for(const type of ['click','input','change'])body.addEventListener(type,e=>e.stopPropagation());
    document.addEventListener('atlas:translated',()=>{if(index)render();else title();});
    document.addEventListener('atlas:box',()=>{
      if(!index || (!origins.size&&!source?.box))return;
      if(source?.box){picker.replaceChildren();source=null;}
      const ids=new Set((root.getAtlasHelpers?.()||[]).map(item=>item.uid));
      const changed=boxRemote!==!!root.AtlasAccount?.remote;
      const dropped=model.rows.filter(row=>origins.has(row)&&(changed||!ids.has(origins.get(row))));
      if(!dropped.length)return;
      model.rows=model.rows.filter(row=>!dropped.includes(row));
      for(const row of dropped){origins.delete(row);expanded.delete(row);}
      const active=groupNames();
      for(const key of Object.keys(model.stocks))if(!active.has(key))delete model.stocks[key];
      if(!origins.size){model.wallet=model.limit='';}
      edit();drawEditor();status('盒子已变化，已移除不在当前盒子中的伙伴。');
    });
    title();
    current=async uid=>{
      panel.open=true;
      panel.scrollIntoView({block:'start'});
      if(!await ready())return false;
      return uid===undefined?true:choose(true,uid);
    };
    planEvolution=async(id,target)=>{
      if(!await current()||root.location.hash!=='#xp-budget')return false;
      if(!index.get(id)?.paths.some(path=>path.id===target))return false;
      const added=append([{id}],false,target);
      if(added)status('已添加进化试算。请填实际等级，再核对道具和其他条件。');
      return added;
    };
    // A deliberate handoff from the local resource planner. Do not read its storage
    // or persist the draft. Keep the current queue and ask before replacing amounts.
    prefill=async({id,stock,wallet}={})=>{
      if(!await current())return false;
      const entry=index.get(String(id).replace(/^dex:/,''));
      let candies,funds;
      try{
        candies=integer(stock,'stock',0,0,Number.MAX_SAFE_INTEGER,true);
        funds=integer(wallet,'wallet',0,0,Number.MAX_SAFE_INTEGER,true);
      }catch{status('请填非负整数或留空。',true);return false;}
      if(!entry&&(id!=null||candies!==undefined||!model.rows.length))return false;
      const differs=(value,next)=>next!==undefined&&value!==undefined&&value!==''&&Number(value)!==next;
      if((differs(model.wallet,funds)||differs(model.stocks[entry?.key],candies))&&
        !root.confirm(t('本次带入的库存会替换已填的相应数量，继续吗？')))return false;
      const found=entry&&model.rows.find(r=>poolKey(index,r)===entry.key);
      if(entry&&!found){
        const row=helper(X,E,entry.p);
        model.rows.push(row);expanded.add(row);
      }
      if(candies!==undefined)model.stocks[entry.key]=String(candies);
      if(funds!==undefined)model.wallet=String(funds);
      source=null;picker.replaceChildren();read++;
      edit();drawEditor();status('已带入本次试算，尚未保存。');
      return true;
    };
  }
  const api={families,poolKey,draft,helper,allocate,prepare,snapshot,restore,csv,mount,
    open:uid=>current?current(uid):Promise.resolve(false),
    planEvolution:(id,target)=>planEvolution?planEvolution(id,target):Promise.resolve(false),
    prefill:data=>prefill?prefill(data):Promise.resolve(false)};
  if(root)root.AtlasXPBudget=api;
  if(typeof module==='object'&&module.exports)module.exports=api;
})(typeof window==='object'?window:null);
