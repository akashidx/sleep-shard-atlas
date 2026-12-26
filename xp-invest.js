/* Read-only, opt-in comparison. Only box rows, never the active rating or training plan. */
(function (root) {
  'use strict';
  const curves = [null, 'normal', 'slow', 'legendary', 'mythical'];
  const retained = ['nature','subskills','slots','shiny','skillId','skillLevel','ribbon','carryBase','evolutions'];
  function quote(X, E, p, item, {goal,stock,wallet,mode='normal',saved=false,remaining}) {
    if (!p || !item?.config || !curves[p.expType]) return {status:'missing'};
    const c = E.normalize(p, item.config);
    const group = curves[p.expType];
    const level = c.level;
    if (level > X.cap) return {level,status:'projection'};
    const span = X.need(group,level);
    if (level >= goal) return {level,span,status:'reached'};
    const n = E.natureFor(p,c.nature);
    const nature = n.up==='E' ? 'up' : n.down==='E' ? 'down' : 'normal';
    const start = X.create(group,level,remaining);
    const full = X.target(start,goal,nature,mode);
    const within = X.affordable(start,full.used,{stock,wallet},nature,mode);
    const status = within.state.level >= goal ? 'ready' : 'short';
    const result = {
      status,level,span,nature,group,
      count:full.used,cost:full.shards,final:full.state.level,
      candyGap:Math.max(0, full.used-(stock??Infinity)),
      shardGap:Math.max(0, full.shards-(wallet??Infinity)),
      attainable:within.state.level,used:within.used,spent:within.shards
    };
    const env = saved ? {...c} : E.defaultConfig(p);
    if (!saved) for (const key of retained) env[key]=c[key];
    // Each candidate is measured over the same 24 h, even for saved whistle/week views.
    const production = level => {
      const r = E.evaluate(p,{...env,hours:24,level});
      return r.valid && Number.isFinite(r.total) ? r.total : null;
    };
    const base = production(level);
    const target = production(result.final);
    const available = status==='ready' ? target : level===result.attainable ? base : production(result.attainable);
    if (base===null || target===null || available===null) return {...result,gain:null};
    // Do not round before taking the differences or sorting the recommendations.
    return {...result,base,target,available,gain:available-base,fullGain:target-base,
      perCandy:within.used?(available-base)/within.used:null,
      perThousand:within.shards?1000*(available-base)/within.shards:null};
  }
  function compare(a,b,key) {
    const score = r=>Number.isFinite(r[key])?r[key]:-Infinity;
    const group = r=>r.status==='ready'?0:r.status==='short'?1:r.status==='reached'?2:3;
    return (score(b)-score(a)) || group(a)-group(b) || a.i-b.i;
  }

  function mount(host) {
    if (!host || host.querySelector('.xi')) return;
    const X=root.SleepXP;
    const panel=document.createElement('section');
    panel.className='xi';
    panel.dataset.noTranslate='';
    panel.setAttribute('translate','no');
    panel.setAttribute('aria-labelledby','xi-title');
    host.querySelector('.xp-switch').after(panel);
    const text=s=>root.AtlasLocale?.t(s,'xp')||s;
    const node=(tag,cls='',value='')=>{
      const e=document.createElement(tag);
      if (cls) e.className=cls;
      if (value!=='') e.textContent=String(value);
      return e;
    };
    const label=(tag,cls,s)=>{
      const n=node(tag,cls,text(s));
      n.dataset.xiText=s;
      return n;
    };
    const button=(s,fn,cls)=>{
      const b=label('button',cls,s);
      b.type='button';b.onclick=fn;return b;
    };
    const options=(choices,el)=>{
      for(const [id,title] of Object.entries(choices)){
        const o=label('option','',title);
        o.value=id;el.append(o);
      }
    };
    const select=(group,key,title,choices)=>{
      const field=node('select');
      options(choices,field);
      return wrap(group,key,title,field);
    };
    const number=(group,key,title,min,max,step=1)=>{
      const input=node('input');
      input.type='number';input.inputMode=step===1?'numeric':'decimal';
      input.min=String(min);input.max=String(max);input.step=String(step);
      return wrap(group,key,title,input);
    };
    const wrap=(group,key,title,field)=>{
      const l=node('label');
      if(key)field.id='xi-'+key;
      l.append(label('span','',title),field);
      group.append(l);
      return field;
    };
    const amount=el=>el.value===''?undefined:el.valueAsNumber;
    const locale=()=>root.AtlasLocale?.lang||'zh-Hans';
    const fmt=(n,places=0)=>n.toLocaleString(locale(),{maximumFractionDigits:places});
    const gain=(n,places=0)=>{
      if(n==null)return '—';
      if(n===0)return '0';
      const amount=Math.abs(n);
      return (n>0?'+':'−')+(amount<1?amount.toLocaleString(locale(),{maximumSignificantDigits:2}):fmt(amount,places));
    };
    const level=n=>'Lv.'+n;
    let generation=0, loaded=false, opened=false, remoteBox=false, start=0, candidates=[], rows=[];
    const overrides=new Map(), batch=6;

    const head=node('header','xi-head'), intro=node('div','xi-title');
    const title=label('h3','','糖果投资比较');
    title.id='xi-title';
    intro.append(title,label('p','','比较盒中伙伴的升级花费和每日能量增量。'));
    const art=node('span','xi-art');
    art.setAttribute('aria-hidden','true');
    art.innerHTML='<svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M3 20h18M6 16v-3m6 3v-6m6 6V7M4 8l6-5 4 2 6-3"/></svg>';
    const open=button('从盒子读取',readBox,'xi-primary');
    open.id='xi-load';
    open.setAttribute('aria-controls','xi-pane');
    open.setAttribute('aria-expanded','false');
    const close=button('收起并清除',()=>{clear();open.focus()},'xi-close');
    close.hidden=true;
    head.append(art,intro,open,close);
    const body=node('div','xi-body');body.id='xi-pane';body.hidden=true;
    const status=node('div','xi-status');status.setAttribute('role','status');
    const fields=node('div','xi-fields');
    const goal=number(fields,'goal','目标等级',2,X.cap);
    goal.value=String(X.cap);goal.required=true;
    const stock=number(fields,'stock','可用糖果',0,Number.MAX_SAFE_INTEGER);
    const wallet=number(fields,'wallet','可用梦之碎片',0,Number.MAX_SAFE_INTEGER);
    const mode=select(fields,'mode','喂糖方式',{normal:'普通糖果',mini:'迷你糖果增强',boost:'糖果增强',custom:'自定义倍率'});
    const env=select(fields,'env','估算环境',{standard:'统一条件',saved:'各自保存的环境'});
    const rate=number(fields,'rate','经验获取倍率',1,10,.1);
    const shards=number(fields,'shards','梦碎消耗倍率',1,10,.1);
    rate.required=shards.required=true;rate.value=shards.value='1';
    const budgetHelp=label('p','xi-help','预算留空表示不限。每行单独试算，不会合计分配。不同家族的糖果不能通用，可在伙伴详情里单独填写。');
    const assumption=node('p','xi-help'), note=node('details','xi-scope');
    note.append(label('summary','','计算条件与限制'),assumption,
      label('p','','默认从刚升到当前等级算起。预计产量按每天 24 小时计算，包含等级解锁的副技能和食材。辅助技能的间接收益与料理加成未计入。'),
      label('p','','假定研究等级允许升级，不计进化、午睡或每日增强限额。超过游戏等级上限的推演个体不参与。结果只在本页显示，不修改盒子和培养计划。'));
    const toolbar=node('div','xi-toolbar');
    const find=wrap(toolbar,'query','搜索伙伴',node('input'));
    find.type='search';find.maxLength=64;
    const sort=select(toolbar,'sort','按预算内收益排序',{gain:'每日能量增量',perCandy:'每颗糖果收益',perThousand:'每千碎片收益'});
    const eligible=select(toolbar,'show','显示范围',{all:'全部伙伴',ready:'仅能达到目标',short:'仅预算不足'});
    const info=node('div','xi-info');info.setAttribute('role','status');info.tabIndex=-1;
    const showResults=()=>{
      info.focus({preventScroll:true});
      info.scrollIntoView({block:'start'});
    };
    const list=node('ol','xi-list');
    const pager=node('div','xi-pages');
    const results=node('section','xi-results');
    results.append(toolbar,info,list,pager);
    const data=node('div','xi-data');
    const notes=node('div','xi-notes');
    notes.append(note,button('查看结果',showResults,'xi-skip'));
    data.append(fields,budgetHelp,notes,results);
    body.append(status,data);
    panel.append(head,body);
    const lookup=(p,h)=>h.name===p?.name?text(p.name):h.name;
    const norm=s=>String(s||'').normalize('NFKC').toLowerCase().trim();
    function renderDefaults(){
      stock.placeholder=wallet.placeholder=text('不限');
      const standard=env.value==='standard';
      assumption.textContent=text(standard?
        '统一条件采用活力 80、睡眠 8.5 小时、每 3 小时收取，无树果喜好、营地加成或队友加成。':'沿用各自的岛屿、活力与收取等设置。环境不同会影响排序，横向比较推荐统一条件。');
      for (const e of [rate,shards]) e.parentElement.hidden=mode.value!=='custom';
    }
    function clear(){
      generation++;opened=false;
      close.hidden=true;open.hidden=false;body.hidden=true;
      open.setAttribute('aria-expanded','false');
      candidates=[]; rows=[]; overrides.clear();
      status.replaceChildren(); info.replaceChildren();list.replaceChildren();pager.replaceChildren();
      stock.value=wallet.value=find.value='';goal.value=String(X.cap);
      mode.value='normal'; sort.value='gain';eligible.value='all';env.value='standard';
      rate.value=shards.value='1';note.open=false;
      renderDefaults();
    }
    function empty(message){
      status.hidden=false;data.hidden=true;
      status.replaceChildren(label('p','',message));
      for(const [route,name] of [['#box','我的盒子'],['#rating','个体评级']]){
        const link=label('a','',name);link.href=route;status.append(link);
      }
    }
    async function readBox(){
      if(opened)return;
      const ticket=++generation;
      opened=true;open.hidden=true;close.hidden=false;body.hidden=false;
      open.setAttribute('aria-expanded','true');
      status.hidden=false;data.hidden=true;status.replaceChildren(label('p','','正在读取盒子…'));
      try{
        if(!root.getAtlasHelpers) await root.AtlasBoot.need('tools');
        await root.AtlasAccount?.whenReady?.();
        if(root.atlasBoxAvailable&&!root.atlasBoxAvailable())throw Error();
        if(ticket!==generation || !opened)return;
        if(!root.getAtlasHelpers || !root.AtlasEval || !root.AtlasDex)throw Error();
        loaded=true;
      }catch{
        if(opened && ticket===generation){clear();body.hidden=false;empty('读取失败，请重新尝试。')}
        return;
      }
      if (opened) refresh();
    }
    function refresh(){
      if (!opened || !loaded) return;
      // A change can also mean an account switch. Discard names and per-helper inputs immediately.
      const remote=!!root.AtlasAccount?.remote;
      if(remoteBox!==remote)stock.value=wallet.value='';
      remoteBox=remote;
      rows=[];candidates=[];overrides.clear();find.value='';start=0;
      list.replaceChildren();pager.replaceChildren();info.replaceChildren();generation++;
      const byId=new Map(root.AtlasDex.map(p=>[String(p.id),p]));
      candidates=root.getAtlasHelpers().map((item,i)=>({item,i,p:byId.get(String(item.id))}));
      if (!candidates.length){
        stock.value=wallet.value='';
        empty('当前盒子暂无可比较的伙伴。若正在登录，请等待读取完成，也可以先用下方的经验计算器。');
        return;
      }
      status.hidden=true;data.hidden=false;run();
    }
    function run(focusIndex){
      if(!opened||!loaded||!candidates.length)return;
      const version=++generation;
      start=0;rows=[];list.replaceChildren();pager.replaceChildren();
      renderDefaults();
      const custom=mode.value==='custom';
      const selected=custom?{xp:amount(rate),shards:amount(shards)}:mode.value;
      let invalid=false;
      for(const f of [goal,stock,wallet,rate,shards]){
        const bad=!f.parentElement.hidden && !f.validity.valid;
        f.setAttribute('aria-invalid',String(bad));invalid=invalid||bad;
      }
      if(invalid){
        info.replaceChildren(label('p','xi-bad','请检查输入。目标为 Lv.2–70，库存填非负整数，倍率为 1–10，最多一位小数。'));
        return;
      }
      const opts={goal:amount(goal),stock:amount(stock),wallet:amount(wallet),mode:selected,saved:env.value==='saved'};
      const next=[];
      info.textContent=text('正在比较…');
      function step(){
        if(version!==generation)return;
        const began=performance.now();
        while(next.length<candidates.length){
          const entry=candidates[next.length], extra=overrides.get(entry.i);
          const values={...opts,stock:extra?.stock??opts.stock,remaining:extra?.remaining};
          const result=quote(X,root.AtlasEval,entry.p,entry.item,values);
          next.push({...entry,...result});
          if(performance.now()-began>10){setTimeout(step,0);return;}
        }
        rows=next;display(focusIndex);
      }
      step();
    }
    const valueBlock=(title,value,cls='')=>{
      const block=node('div',cls);
      block.append(label('dt','',title),node('dd','',value));
      return block;
    };
    function details(row){
      const more=node('details','xi-extra');
      const prior=overrides.get(row.i);
      const summary=label('summary','',prior?'已单独设置 · 查看明细':'查看明细 · 单独设置');
      const values=node('dl','xi-values');
      values.append(valueBlock('预算内消耗',fmt(row.used)+' / '+fmt(row.spent)),
        valueBlock('达到目标后',level(row.final)),
        valueBlock('目标日增量',gain(row.fullGain)),
        valueBlock('每颗糖果收益',gain(row.perCandy,2)),
        valueBlock('每千碎片收益',gain(row.perThousand,2)));
      const costHint=label('p','xi-help','消耗按糖果 / 梦之碎片显示。单位收益用预算内的每日能量增量除以实际消耗。');
      const form=node('form','xi-adjust');form.noValidate=true;
      const candy=number(form,'','单独可用糖果',0,Number.MAX_SAFE_INTEGER);
      candy.value=prior?.stock??'';
      candy.placeholder=stock.value||text('不限');
      const remaining=number(form,'','升级剩余 EXP',1,row.span);
      remaining.value=prior?.remaining??'';
      remaining.placeholder=String(row.span);
      const apply=label('button','xi-primary','应用并重排');apply.type='submit';form.append(apply);
      const hint=label('p','xi-help','留空使用上方糖果预算和本级完整经验。');
      const error=node('p','xi-bad');error.setAttribute('role','alert');
      form.onsubmit=e=>{
        e.preventDefault();
        const c=!candy.validity.valid, r=!remaining.validity.valid;
        candy.setAttribute('aria-invalid',String(c));remaining.setAttribute('aria-invalid',String(r));
        if(c||r){
          error.textContent=c?text('可用糖果须为非负整数。'):text('升级剩余 EXP')+' · 1–'+fmt(row.span);
          (c?candy:remaining).focus();return;
        }
        if(!candy.value&&!remaining.value)overrides.delete(row.i);
        else overrides.set(row.i,{stock:amount(candy),remaining:amount(remaining)});
        run(row.i);
      };
      more.append(summary,values,costHint,form,hint,error);
      return more;
    }
    function rowView(row){
      const {item,p,status}=row;
      const card=node('li','xi-row');
      const header=node('header','xi-identity');
      const image=root.AtlasArt?.pokemon?.[item.id];
      if(image){
        const img=node('img');
        img.loading='lazy';img.alt='';img.width=44;img.height=44;img.src=image;header.append(img);
      }
      const name=node('div','xi-name');
      name.append(node('strong','',lookup(p,item)));
      if(p && item.config){
        const nature=root.AtlasEval.natureFor(p,item.config.nature);
        const detail=[item.name!==p.name?text(p.name):'',level(row.level??item.config.level),text(nature.name)].filter(Boolean);
        name.append(node('small','',detail.join(' · ')));
      }
      const chip=label('span','xi-state xi-'+status,({
        ready:stock.value===''&&wallet.value===''&&overrides.get(row.i)?.stock==null?'未限预算':'可达目标',
        short:'预算不足',projection:'超过当前上限',reached:'已达目标',missing:'暂缺数据'
      })[status]);
      header.append(name,chip);
      card.append(header);
      if(!['ready','short'].includes(status))return card;
      const metrics=node('dl','xi-metrics');
      const heading=sort.value==='gain'?'每日能量增量':sort.value==='perCandy'?'每颗糖果收益':'每千碎片收益';
      const metric=valueBlock(heading,gain(row[sort.value],sort.value==='gain'?0:2),row[sort.value]<0?'xi-negative':'xi-gain');
      if(sort.value!=='gain' && row.gain!=null)metric.lastElementChild.append(node('small','',text('每日能量增量')+' '+gain(row.gain)));
      const levelCell=valueBlock('预算内可达',level(row.attainable));
      if(row.gain!=null)levelCell.lastElementChild.append(node('small','',fmt(row.base)+' → '+fmt(row.available)));
      const candy=valueBlock('目标需糖果',fmt(row.count));
      const cost=valueBlock('目标需碎片',fmt(row.cost));
      for(const [cell,gap] of [[candy,row.candyGap],[cost,row.shardGap]]){
        if(gap>0)cell.lastElementChild.append(node('small','xi-bad',text('缺口')+' '+fmt(gap)));
      }
      metrics.append(metric,levelCell,candy,cost);
      card.append(metrics);
      if(row.gain===null)card.append(label('p','xi-help','产量资料不足，仅比较培养成本。'));
      card.append(details(row));
      return card;
    }
    function display(focusIndex){
      if(!rows.length)return;
      const term=norm(find.value);
      const matches=rows.filter(({p,item,status})=>(eligible.value==='all'||status===eligible.value)&&(!term||
        [item.name,p?.name,p?.english,p?.traditional,p?.number,p&&text(p.name)].some(v=>norm(v).includes(term))));
      matches.sort((a,b)=>compare(a,b,sort.value));
      // A per-helper correction may move it to a different page or out of the active filter.
      const reposition=Number.isInteger(focusIndex);
      const at=reposition?matches.findIndex(r=>r.i===focusIndex):-1;
      if(at>=0)start=Math.floor(at/batch)*batch;
      const ready=rows.filter(r=>r.status==='ready').length;
      const totals=[text('待培养')+' '+rows.filter(r=>r.status==='short'||r.status==='ready').length, text('可达目标')+' '+ready];
      const mult=mode.value==='custom'?{xp:amount(rate),shards:amount(shards)}:X.modes[mode.value];
      totals.push('EXP ×'+mult.xp+' / '+text('梦之碎片')+' ×'+mult.shards);
      info.textContent=totals.join('   ·   ');
      list.replaceChildren();
      pager.replaceChildren();
      if(!matches.length){list.append(label('li','xi-blank','没有符合条件的伙伴。'));if(reposition)showResults();return;}
      for(const r of matches.slice(start,start+batch))list.append(rowView(r));
      if(reposition){
        const card=list.children[at-start],summary=card?.querySelector('summary');
        if(summary){summary.focus({preventScroll:true});card.scrollIntoView({block:'center'})}
        else showResults();
      }
      if(matches.length>batch){
        const page=(n)=>{
          start+=n;display();
          showResults();
        };
        const prev=button('上一页',()=>page(-batch)), next=button('下一页',()=>page(batch));
        prev.disabled=!start;next.disabled=start+batch>=matches.length;
        pager.append(prev,node('span','',(start+1)+'–'+Math.min(start+batch,matches.length)+' / '+matches.length),next);
      }
    }
    fields.addEventListener('input',()=>run());
    for(const f of [find,sort,eligible]) f.addEventListener('input',()=>{start=0;display()});
    document.addEventListener('atlas:box',refresh);
    document.addEventListener('atlas:translated',()=>{
      for(const el of panel.querySelectorAll('[data-xi-text]'))el.textContent=text(el.dataset.xiText);
      renderDefaults();
      if(opened && loaded && candidates.length)run();
    });
    renderDefaults();
  }
  const api={quote,compare,mount};
  if(root) root.AtlasXPInvest=api;
  if(typeof module==='object' && module.exports)module.exports=api;
})(typeof window==='object'?window:null);
