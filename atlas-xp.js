/* xp-nap.js */
/* Pokémon Sleep — Munchlax's Nap Island. See xp-nap-sources.md. */
((root, factory) => {
  const api = factory();
  if (typeof module === "object" && module.exports) module.exports = api;
  if (root) root.SleepNap = api;
})(typeof window === "undefined" ? undefined : window, () => {
  "use strict";
  const DAY = 1440;
  const TICKET = 7 * DAY;
  const MAX_STAY = 365 * DAY;
  const UNIT = 100 * DAY;
  function number(value, field) {
    if (typeof value !== "number" &&
        (typeof value !== "string" || !/^(?:\d+(?:\.\d*)?|\.\d+)(?:e[+-]?\d+)?$/i.test(value.trim()))) {
      throw new RangeError(field + "须填写有效数字。");
    }
    const n = Number(value);
    if (!Number.isFinite(n) || n < 0) throw new RangeError(field + "须为非负数。");
    return n;
  }
  function whole(value, field) {
    const n = number(value, field);
    if (!Number.isSafeInteger(n)) throw new RangeError(field + "须为有效的非负整数。");
    return n;
  }
  function minutesFromDays(value) { return minutesFrom(value, DAY, "天数"); }
  function minutesFromHours(value) { return minutesFrom(value, 60, "午睡券剩余小时"); }
  function minutesFrom(value, scale, label) {
    const n = number(value, label) * scale;
    // Correct the machine's representation of exact minute boundaries.
    const nearest = Math.round(n);
    return whole(Math.abs(n - nearest) <= Number.EPSILON * Math.max(1, n) ?
      nearest : Math.floor(n), "寄放分钟数");
  }
  function localMillis(value) {
    const match = typeof value === "string" &&
      /^(\d{4})-(\d{2})-(\d{2})T(\d{2}):(\d{2})$/.exec(value);
    if (!match) throw new RangeError("请填写完整的本地日期和时间。");
    const [y, m, d, h, min] = match.slice(1).map(Number);
    const date = new Date(value);
    if (y < 1 || date.getFullYear() !== y || date.getMonth() !== m-1 ||
        date.getDate() !== d || date.getHours() !== h || date.getMinutes() !== min) {
      throw new RangeError("请选择有效的本地日期和时间。");
    }
    return date.getTime();
  }
  function minutesBetween(start, end) {
    const a = localMillis(start), b = localMillis(end);
    if (b < a) throw new RangeError("取出时间不能早于放入时间。");
    return Math.floor((b - a) / 60000);
  }
  function calculate({
    minutes, nature = "normal", tickets = 0, carryMinutes = 0,
    priorMinutes = 0, priorXp = 0
  } = {}) {
    minutes = whole(minutes, "寄放分钟数");
    tickets = whole(tickets, "新用午睡券张数");
    carryMinutes = whole(carryMinutes, "午睡券剩余分钟数");
    priorMinutes = whole(priorMinutes, "先前寄放分钟数");
    priorXp = whole(priorXp, "岛上已累计经验");
    if (!["up", "normal", "down"].includes(nature)) throw new RangeError("请选择经验性格。");
    if (!priorMinutes && priorXp) throw new RangeError("请填写已累计经验对应的寄放时长。");
    if (!priorMinutes && !minutes) throw new RangeError("寄放时长须至少为一分钟。");
    const totalMinutes = whole(priorMinutes + minutes, "总寄放分钟数");
    const available = whole(carryMinutes + tickets * TICKET, "午睡券总分钟数");
    const elapsed = Math.min(priorMinutes, MAX_STAY);
    const trainedMinutes = Math.min(minutes, MAX_STAY - elapsed);
    const boostedMinutes = Math.min(available, trainedMinutes);
    const factor = nature === "up" ? 118 : 100;
    // Keep the numerator integral so that exact EXP thresholds do not drift.
    const addedUnits = (150 * trainedMinutes + 450 * boostedMinutes) * factor;
    // When continuing a visit, the in-game counter shows only an integer.
    // Recover its possible fractional part from the elapsed time and the
    // integer number of previously boosted minutes when those inputs agree.
    // Different histories with the same displayed value can differ by 1 EXP.
    const priorBase = 150 * elapsed * factor, oneBoosted = 450 * factor;
    if (priorXp > Math.floor(600 * MAX_STAY * 118 / UNIT)) {
      throw new RangeError("岛上已累计经验超过一次寄放可能获得的经验。");
    }
    const minBoost = Math.max(0, Math.ceil((priorXp * UNIT - priorBase) / oneBoosted));
    const maxBoost = Math.min(elapsed, Math.floor(((priorXp + 1) * UNIT - 1 - priorBase) / oneBoosted));
    const knownHistory = minBoost <= maxBoost;
    // For approximate prior times, trust the EXP the user actually sees.
    const lowUnits = knownHistory ? priorBase + oneBoosted * minBoost : priorXp * UNIT;
    const highUnits = knownHistory ? priorBase + oneBoosted * maxBoost : (priorXp + 1) * UNIT - 1;
    const accruedXp = Math.floor((lowUnits + addedUnits) / UNIT);
    const early = totalMinutes < TICKET;
    const withdraw = n => early ? Math.ceil(n / 2) : n;
    return {
      xp: withdraw(accruedXp),
      xpUpper: withdraw(Math.floor((highUnits + addedUnits) / UNIT)),
      accruedXp, minutes, priorMinutes, priorXp, totalMinutes, trainedMinutes,
      boostedMinutes, ticketMinutesLeft: available - boostedMinutes,
      early, capped: totalMinutes > MAX_STAY
    };
  }
  // A 365-day stay yields an integer amount. If the final stay would be
  // shorter than seven days, move a whole week out of the preceding stay.
  // This avoids the early-withdrawal penalty without adding any idle time.
  function targetTime(required, nature = "normal", boosted = false) {
    required = whole(required, "目标经验");
    if (!required) return {minutes:0, shiftWeek:false};
    const tickets = boosted ? Math.ceil(MAX_STAY / TICKET) : 0;
    const year = calculate({minutes:MAX_STAY, nature, tickets}).xp;
    const years = Math.floor((required - 1) / year);
    let rest = required - years * year;
    const week = calculate({minutes:TICKET, nature, tickets}).xp;
    const shiftWeek = years > 0 && rest < week;
    if (shiftWeek) rest += week;
    let low = 1, high = MAX_STAY;
    while (low < high) {
      const minutes = Math.floor((low + high) / 2);
      if (calculate({minutes,nature,tickets}).xp >= rest) high = minutes;
      else low = minutes + 1;
    }
    const minutes = years * MAX_STAY - (shiftWeek ? TICKET : 0) + low;
    return {minutes:whole(minutes, "总寄放分钟数"), shiftWeek};
  }
  return Object.freeze({calculate, minutesBetween, minutesFromDays, minutesFromHours, targetTime,
    DAY_MINUTES: DAY, TICKET_MINUTES: TICKET, MAX_STAY_MINUTES: MAX_STAY});
});

;
/* xp-invest.js */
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

;
/* xp-mix.js */
/* Ordinary + one 2x event. Prices and per-Candy EXP come from SleepXP, not a copied level table. */
(function (root) {
  'use strict';

  // Split at every change of EXP per Candy. Within a band a boost advances exactly two
  // normal units. If k units reach the boundary, the crossing step ends at k or k+1.
  // k+1 must be a boost starting at k-1. At the final goal its overshoot is dominated
  // by a normal last Candy. This enumerates all other possible cross-band carries.
  function paths(X,start,goal,nature,mode) {
    const table=[];
    for (let lv=start.level;lv<goal;lv++){
      const s=X.create(start.group,lv);
      const n=X.candy(s,1,nature,'normal'), b=X.candy(s,1,nature,mode);
      const unit=n.exp+n.overflow;
      if(b.exp+b.overflow!==2*unit)throw new RangeError('Unsupported EXP ratio');
      table[lv]={xp:s.total,unit,normal:n.shards,boost:b.shards};
    }
    table[goal]={xp:X.create(start.group,goal).total};
    const paths=[];
    function visit(level,total,prefix){
      const unit=table[level].unit;
      let end=level+1;
      while(table[end].unit===unit)end++;
      const prices=[];
      for(let xp=total,lv=level;xp<table[end].xp;xp+=unit){
        while(xp>=table[lv+1].xp)lv++;
        prices.push(table[lv]);
      }
      const k=prices.length;
      const exact=[...prefix,{prices}];
      if(end===goal){paths.push(exact);return;}
      visit(end,total+k*unit,exact);
      visit(end,total+(k+1)*unit,[...prefix,{prices:prices.slice(0,-1),forced:prices[k-1]}]);
    }
    visit(start.level,start.total,[]);
    return paths;
  }

  // On each path, replacing two adjacent normal units with one boost costs a
  // non-negative premium. We want exactly k disjoint pairs with minimum total premium.
  // For a cheapest edge e an optimum either takes e or takes BOTH its neighbors:
  // otherwise exchanging the sole conflicting edge (or any edge) for e never costs more.
  // Charge e now and contract that triple. The new edge L+R-e can undo e and take
  // L,R instead. Removing a boundary pair needs no undo edge. This proves the
  // recurrence for all cardinalities. Trace undo edges backwards to recover the steps.
  function match(parts,needed,wallet) {
    const edges=[],heap=[];
    function earlier(a,b){
      const diff=edges[a].cost-edges[b].cost;
      return diff<0 || (diff===0 && a<b);
    }
    function insert(edge){
      const id=edges.push(edge)-1;
      let i=heap.length;
      while(i>0){
        const parent=(i-1)>>1;
        if(!earlier(id,heap[parent]))break;
        heap[i]=heap[parent];i=parent;
      }
      heap[i]=id;
      if(edge.left>=0)edges[edge.left].right=id;
      if(edge.right>=0)edges[edge.right].left=id;
      return id;
    }
    function pop(){
      const id=heap[0],last=heap.pop();
      if(heap.length){
        let i=0;
        while(i*2+1 < heap.length){
          let j=i*2+1;
          if(j+1<heap.length && earlier(heap[j+1],heap[j]))j++;
          if(!earlier(heap[j],last))break;
          heap[i]=heap[j];i=j;
        }
        heap[i]=last;
      }
      return id;
    }
    let units=0,forced=0,cost=0,capacity=0;
    for(const {prices,forced:last} of parts){
      let left=-1;
      for(let j=0;j<prices.length;j++){
        const p=prices[j];
        cost+=p.normal;
        if(j+1===prices.length)continue;
        const premium=p.boost-p.normal-prices[j+1].normal;
        if(premium<0)throw new RangeError('Unsupported price ratio');
        left=insert({cost:premium,left,right:-1,index:units+j});
      }
      units+=prices.length;
      capacity+=Math.floor(prices.length/2);
      if(last){forced++;cost+=last.boost;}
    }
    const {stock,limit}=needed;
    const required=stock===undefined?0:Math.max(0,units+forced-stock);
    const extra=Math.min(capacity,limit-forced,stock===undefined?Infinity:required);
    const feasibility={
      minCandy:units+forced-capacity,
      requiredLimit:required<=capacity?required+forced:Infinity
    };
    if(forced>limit)return feasibility;
    let pairs=0;
    while(heap.length && pairs<extra){
      const id=pop(),e=edges[id];
      if(e.deleted)continue;
      if(stock===undefined && cost+e.cost>wallet)break;
      cost+=e.cost;pairs++;
      e.selected=true;e.deleted=true;
      const l=edges[e.left],r=edges[e.right];
      if(l)l.deleted=true;
      if(r)r.deleted=true;
      if(l&&r){
        insert({cost:l.cost+r.cost-e.cost,left:l.left,right:r.right,undo:[e.left,id,e.right]});
      }else{
        if(l && l.left>=0)edges[l.left].right=-1;
        if(r && r.right>=0)edges[r.right].left=-1;
      }
    }
    const chosen=new Uint8Array(units);
    for(let i=edges.length-1;i>=0;i--){
      const edge=edges[i];
      if(!edge.selected)continue;
      if(edge.undo){
        for(const j of edge.undo)edges[j].selected=!edges[j].selected;
      }else chosen[edge.index]=1;
    }
    return {...feasibility,chosen,cost,boost:pairs+forced,count:units+forced-pairs};
  }

  function optimise(X,{start,goal,nature='normal',mode='mini',stock,wallet,limit,used=0,shards=0}) {
    if(!['mini','boost'].includes(mode))throw new TypeError('Unknown boost');
    for(const n of [stock,wallet,limit,used,shards]){
      if(n!==undefined && (!Number.isSafeInteger(n)||n<0))throw new RangeError('Invalid budget');
    }
    start=X.create(start.group,start.level,start.remaining);
    if(!Number.isInteger(goal) || goal<=start.level || goal>X.cap)throw new RangeError('Invalid goal');
    const budget=wallet===undefined?Infinity:wallet-shards;
    const needed={stock:stock===undefined?undefined:stock-used,limit:limit??Infinity};
    let best,minCandy=Infinity,requiredLimit=Infinity;
    const better=(r,b)=>{
      if(stock===undefined)return r.shardGap-b.shardGap || r.count-b.count || r.cost-b.cost;
      return r.candyGap-b.candyGap || r.cost-b.cost || r.count-b.count;
    };
    for (const parts of paths(X,start,goal,nature,mode)){
      const r=match(parts,needed,budget);
      minCandy=Math.min(minCandy,r.minCandy);
      requiredLimit=Math.min(requiredLimit,r.requiredLimit);
      if(!r.chosen)continue;
      r.candyGap=stock===undefined?0:Math.max(0,r.count-needed.stock);
      r.shardGap=Math.max(0,r.cost-budget);
      if(!best || better(r,best)<0)best={...r,parts};
    }
    const {chosen,count,cost,boost,candyGap,shardGap}=best;
    const steps=[];
    function take(key){
      const last=steps.at(-1);
      if(last && last.mode===key)last.qty++;
      else steps.push({mode:key,qty:1});
    }
    let pos=0;
    for(const {prices,forced} of best.parts){
      const end=pos+prices.length;
      while(pos<end){
        if(chosen[pos]){take(mode);pos+=2;}
        else {take('normal');pos++;}
      }
      if(forced)take(mode);
    }
    // Replay every recommended batch through the actual calculator before display.
    let current=start,actualCost=0,actualCandy=0;
    for(const batch of steps){
      const run=X.candy(current,batch.qty,nature,batch.mode);
      batch.from=current.level;batch.to=run.state.level;batch.cost=run.shards;
      current=run.state;actualCost+=run.shards;actualCandy+=run.used;
    }
    if(current.level<goal || actualCost!==cost || actualCandy!==count){
      throw new Error('Training replay mismatch');
    }
    const normal=X.target(start,goal,nature,'normal');
    const boosted=X.target(start,goal,nature,mode);
    return {count,cost,boost,regular:count-boost,candyGap,shardGap,possible:!candyGap&&!shardGap,steps,
      state:current,normal,boosted,minCandy,requiredLimit:Number.isFinite(requiredLimit)?requiredLimit:null};
  }


  function mount(X,anchor,plan) {
    const t=s=>root.AtlasLocale?.t(s,'xp')||s;
    const fmt=n=>n.toLocaleString(root.AtlasLocale?.lang||'zh-Hans');
    const delta=n=>(n>0?'+':n<0?'−':'±')+fmt(Math.abs(n));
    const node=(tag,cls='',value='')=>{
      const e=document.createElement(tag);
      if(cls)e.className=cls;
      if(value!=='')e.textContent=String(value);
      return e;
    };
    const label=(tag,cls,key)=>{
      const e=node(tag,cls,t(key));
      e.dataset.xmText=key;return e;
    };
    const box=node('details','xp-compare xm');
    box.id=plan?'xp-plan-mix':'xp-q-mix';
    box.setAttribute('translate','no');box.dataset.noTranslate='';
    const summary=node('summary'),head=node('small');
    summary.innerHTML='<svg aria-hidden="true" viewBox="0 0 24 24"><path d="M4 6h2c6 0 6 12 12 12h3m-3-3 3 3-3 3M4 18h2c2 0 3-1 4-3m4-6c1-2 2-3 4-3h3m-3-3 3 3-3 3"/></svg>';
    summary.append(label('span','','糖果增强优化'),head);
    const body=node('div','xp-compare-body xm-body');
    const feedback=node('p','xm-feedback');
    const section=node('div','xm-section');
    const intro=label('p','',plan?
      '从计划结束时继续。下方费用只列追加用量，缺口包含原计划花费。':
      '沿用上方的等级、剩余 EXP 和经验性格。这里单独选择一种活动与普通糖果混用。');
    const balance=node('p','xm-balance');
    const fields=node('div','xm-fields');
    const wrap=(field,title,key)=>{
      const l=node('label');
      field.id=box.id+'-'+key;
      l.append(label('span','',title),field);fields.append(l);
      return field;
    };
    const number=(title,key)=>{
      const f=node('input');
      f.type='number';f.min='0';f.step='1';f.max=String(Number.MAX_SAFE_INTEGER);f.inputMode='numeric';
      return wrap(f,title,key);
    };
    const event=wrap(node('select'),'增强方式','mode');
    for(const [key,title] of [['mini','迷你糖果增强'],['boost','糖果增强']]){
      const opt=label('option','',title);opt.value=key;event.append(opt);
    }
    const quota=number('剩余可增强颗数','limit');
    const candies=plan?null:number('可用糖果','stock');
    const funds=plan?null:number('可用梦之碎片','wallet');
    const inputs=[quota,candies,funds].filter(Boolean);
    const rate=node('p','xm-rates');
    const priority=label('p','','填糖果库存时，先满足库存限制，再省碎片。糖果留空时，在碎片预算内优先少用糖果。碎片或额度留空表示不限。');
    const note=label('p','','增强仅在对应活动开放。请填达到目标前还能增强的总颗数，分天执行时自行核对每日上限。');
    const submit=label('button','xm-submit','计算混合方案');
    submit.type='button';
    const output=node('div','xm-output');output.setAttribute('aria-live','polite');
    section.append(intro,balance,fields,rate,priority,note,submit,output);
    body.append(feedback,section);
    box.append(summary,body);anchor.after(box);
    let request=null,key='',choice=false,last=null;
    const option=()=>event.value==='mini'?'迷你糖果增强':'糖果增强';
    const error=key=>output.replaceChildren(label('p','xm-short',key));
    function invalidate(){
      last=null;output.replaceChildren();
      for(const field of inputs)field.removeAttribute('aria-invalid');
    }
    function layout(){
      const done=request && request.start.level>=request.goal;
      head.textContent=request?'Lv.'+(done?request.goal:request.start.level+' → '+request.goal):'';
      section.hidden=!request||done;feedback.hidden=!section.hidden;
      const lacksBudget=request && (request.used>request.stock || request.shards>request.wallet);
      feedback.textContent=done?t(lacksBudget?'完整计划可以达标，但库存不足以执行已有步骤。请先查看计划缺口。':'完整计划已达目标，无需追加糖果。'):!request?
        t(plan?'请先检查培养计划。':'请先检查输入。'):'';
      for(const field of inputs)field.placeholder=t('不限');
      if(plan&&request){
        const left=(n,spent)=>n==null?t('不限'):fmt(Math.max(0,n-spent));
        balance.textContent=t('可用糖果')+' '+left(request.stock,request.used)+' · '+
          t('可用梦之碎片')+' '+left(request.wallet,request.shards);
      }
      balance.hidden=!plan;
      rate.textContent=t(option())+' · EXP ×'+X.modes[event.value].xp+' / '+t('梦之碎片')+' ×'+X.modes[event.value].shards;
    }
    const block=(key,value)=>{
      const item=node('div');
      item.append(label('dt','',key),node('dd','',fmt(value)));
      return item;
    };
    function render(){
      if(!last)return;
      const r=last;
      output.replaceChildren();
      const row=node('div','xm-head');
      row.append(label('strong',r.possible?'xm-good':'xm-short',r.possible?'可达目标':'预算不足'),
        node('span','','Lv.'+request.start.level+' → '+r.state.level));
      const costs=node('dl','xm-costs');
      costs.append(block('糖果合计',r.count),block('梦之碎片',r.cost),block('普通糖果',r.regular),block(option(),r.boost));
      output.append(row,costs);
      if(!r.possible){
        const missing=[];
        if(r.candyGap)missing.push(t('糖果')+' '+fmt(r.candyGap));
        if(r.shardGap)missing.push(t('梦之碎片')+' '+fmt(r.shardGap));
        output.append(node('p','xm-short',t('缺口')+' · '+missing.join(' / ')));
        if(r.candyGap && r.requiredLimit!=null){
          output.append(node('p','',t('按当前糖果数达标，至少需要的增强额度')+' · '+fmt(r.requiredLimit)));
        }else if(r.candyGap){
          output.append(node('p','',t('不限增强额度时的最低糖果用量')+' · '+fmt(r.minCandy)));
        }
      }
      const vs=(title,baseline)=>node('p','xm-diff',
        t(title)+' · '+t('糖果')+' '+delta(r.count-baseline.used)+' / '+t('梦之碎片')+' '+delta(r.cost-baseline.shards));
      output.append(vs('相比全程普通',r.normal),vs('相比全程增强（不限额度）',r.boosted));
      const steps=node('ol','xm-steps');
      steps.id=box.id+'-steps';
      r.steps.forEach(({mode,from,to,qty,cost},i)=>{
        const step=node('li');
        step.append(node('span','xm-index',i+1),
          node('strong','',t(mode==='normal'?'普通糖果':option())+' × '+fmt(qty)),
          node('span','xm-stage','Lv.'+from+(to!==from?' → '+to:'')+' · '+t('梦之碎片')+' '+fmt(cost)));
        steps.append(step);
      });
      const title=node('h4');
      title.append(label('span','',r.possible?'按此顺序手动喂糖':'补足缺口后按此顺序操作'));
      if(r.steps.length>5)title.append(' · '+fmt(r.steps.length));
      output.append(title,steps);
      if(r.steps.length>5){
        const toggle=label('button','xm-all','展开全部步骤');
        toggle.type='button';toggle.setAttribute('aria-expanded','false');toggle.setAttribute('aria-controls',steps.id);
        steps.classList.add('xm-fold');
        toggle.onclick=()=>{
          const folded=steps.classList.toggle('xm-fold');
          toggle.setAttribute('aria-expanded',String(!folded));
          toggle.textContent=t(folded?'展开全部步骤':'收起步骤');
          if(folded)steps.scrollIntoView({block:'nearest'});
        };
        output.append(toggle);
      }
      output.append(label('p','xm-foot','按每颗糖喂下时的等级计价，可多次切换普通与增强。仅比较这两种方式，不计中途获得的其他经验。'));
    }

    function calculate(){
      if(!request || section.hidden)return;
      invalidate();
      const invalid=inputs.filter(f=>!f.validity.valid);
      if(invalid.length){
        for(const field of invalid)field.setAttribute('aria-invalid','true');
        error('库存和增强额度请填非负整数，或留空。');invalid[0].focus();return;
      }
      const read=f=>f.value===''?undefined:f.valueAsNumber;
      try{
        last=optimise(X,{...request,mode:event.value,limit:read(quota),
          stock:plan?request.stock:read(candies),wallet:plan?request.wallet:read(funds)});
      }catch{error('无法计算，请重新检查目标与库存。');return;}
      render();
    }
    submit.onclick=calculate;
    // Keep these transient controls out of the quick and planner event handlers.
    for(const type of ['click','input','change']){
      body.addEventListener(type,e=>{
        e.stopPropagation();
        if(type==='click')return;
        if(e.target===event)choice=true;
        invalidate();layout();
      });
    }
    fields.addEventListener('keydown',e=>{
      if(e.key==='Enter' && e.target.matches('input')){e.preventDefault();calculate();}
    });
    if(!plan)document.getElementById('xp-reset-quick')?.addEventListener('click',()=>{
      choice=false;key='';event.value='mini';
      for(const input of inputs)input.value='';
      invalidate();layout();
    });
    document.addEventListener('atlas:translated',()=>{
      for(const el of box.querySelectorAll('[data-xm-text]'))el.textContent=t(el.dataset.xmText);
      layout();render();
    });
    return data=>{
      request=data;
      const next=JSON.stringify([data?.start,data?.goal,data?.nature,data?.stock,data?.wallet,data?.used,data?.shards]);
      const mode=data?.mode==='boost'?'boost':'mini';
      if(key!==next || (!choice && mode!==event.value))invalidate();
      if(!choice)event.value=mode;
      key=next;layout();
    };
  }

  const api={optimise,mount};
  if(root)root.AtlasXPMix=api;
  if(typeof module==='object' && module.exports)module.exports=api;
})(typeof window==='object'?window:null);

;
/* xp-ui.js */
(() => {
  'use strict';
  // Quote only the extra Candy. An inventory gap also includes the existing plan.
  function compareCandy(X, {start,goal,nature,mode,stock,wallet,used=0,shards=0}) {
    if (!start || start.level>=goal || stock===null || wallet===null) return [];
    const modes=['normal','mini','boost'];
    if (mode && typeof mode==='object') modes.push(mode);
    const rows=modes.map(option=>{
      const {used:count,shards:cost}=X.target(start,goal,nature,option);
      const missingCandy=stock===undefined?0:Math.max(0,used+count-stock);
      const missingShards=wallet===undefined?0:Math.max(0,shards+cost-wallet);
      return {key:typeof option==='string'?option:'custom',count,cost,missingCandy,missingShards};
    });
    return rows.map(row=>({...row,deltaCandy:row.count-rows[0].count,deltaShards:row.cost-rows[0].cost}));
  }
  if (typeof document==='undefined' && typeof module==='object' && module.exports) {
    module.exports={compareCandy};
    return;
  }
  function init() {
    const root = document.getElementById('experience');
    if (!root || root.dataset.xpReady) return;
    const X = window.SleepXP, N = window.SleepNap;
    const $ = key => document.getElementById('xp-' + key);
    if (!X || !N) { $('start').textContent = '计算模块未能载入，请刷新后重试。'; return; }
    root.dataset.xpReady = 'true';
    const key = 'sleep-atlas.training.v2';
    const fields = ['group','level','remaining','banked','nature','continue','prior-days','prior-ticket','anchor','goal','stock','wallet'];
    const labels = {normal:'普通糖果',boost:'糖果增强',mini:'迷你糖果增强',custom:'自定义倍率'};
    const modes = '<option value="normal">普通糖果</option><option value="boost">糖果增强</option><option value="mini">迷你糖果增强</option><option value="custom">自定义倍率</option>';
    const fmt = n => n.toLocaleString('zh-CN');
    const pad = n => String(n).padStart(2,'0');
    function local(t) {
      const d = new Date(t);
      if (!Number.isFinite(d.getTime()) || d.getFullYear() < 1 || d.getFullYear() > 9999) throw Error('日期超出可表示的范围。');
      return String(d.getFullYear()).padStart(4,'0') + '-' + pad(d.getMonth()+1) + '-' + pad(d.getDate()) + 'T' + pad(d.getHours()) + ':' + pad(d.getMinutes());
    }
    function time(raw) {
      if (!raw || !/^\d{4}-\d\d-\d\dT\d\d:\d\d$/.test(raw)) throw Error('请填写完整的日期和时间。');
      const n = new Date(raw).getTime();
      if (!Number.isFinite(n) || local(n) !== raw) throw Error('日期或时间无效。');
      return n;
    }
    function whole(raw, label, min=0) {
      if (String(raw).trim()==='' || !Number.isSafeInteger(Number(raw)) || Number(raw) < min) throw Error(label+'须为'+(min ? '正' : '非负')+'整数。');
      return Number(raw);
    }
    const duration = m => {
      const d=Math.floor(m/1440), h=Math.floor(m%1440/60), min=m%60;
      return (d ? d+'天' : '') + (h ? h+'小时' : '') + (min ? min+'分钟' : '') || '0分钟';
    };
    const nextText = st => st.level === X.cap ? '已达等级上限' : '距下一级还需 ' + fmt(st.remaining) + ' EXP';
    const stateText = st => 'Lv. ' + st.level + ' · ' + nextText(st);
    const nice = t => local(t).replace('T',' ');
    const makeStep = kind => kind==='nap' ? {kind,timing:'days',days:'7',start:'',end:'',tickets:'0'} : {kind:'candy',qty:'10',mode:'normal',xp:'1',shards:'1'};
    let steps = [], calcTimes = [], orderMsg = '';
    $('anchor').value = local(Date.now());
    $('level').max = $('goal').max = X.cap;
    const rescueKey = key+'.recovery';
    let original=null, rescue=null, warning='', pinnedAnchor=false;
    try {
      original=localStorage.getItem(key);
      rescue=localStorage.getItem(rescueKey);
      const saved=JSON.parse(original);
      if (original!==null && (!saved || typeof saved.fields!=='object' || !saved.fields ||
          Array.isArray(saved.fields) || !Array.isArray(saved.steps))) throw Error('无法读取培养计划。');
      if (saved && saved.fields && Array.isArray(saved.steps)) {
        for (const f of fields) {
          if (!Object.hasOwn(saved.fields,f)) continue;
          const value=saved.fields[f];
          if (f==='continue' && typeof value==='boolean') $(f).checked=value;
          else if (f!=='continue' && typeof value==='string') {
            const previous=$(f).value;
            $(f).value=value;
            if ($(f).value!==value) {rescue=original;$(f).value=previous;}
          } else rescue=original;
        }
        // Older plans used candy timestamps to position later duration-only stays.
        let formerCandyTime=null;
        steps=saved.steps.filter(s=>{
          if (s?.kind==='candy') return typeof s.qty==='string';
          if (s?.kind==='nap') return s.timing==='dates' ? typeof s.start==='string' &&
            typeof s.end==='string' : typeof s.days==='string';
          return false;
        }).map(s=>{
          const copy=makeStep(s.kind);
          for(const k of Object.keys(copy)) if(k!=='kind' && typeof s[k]==='string') copy[k]=s[k];
          if (Object.keys(copy).some(k=>Object.hasOwn(s,k)&&typeof s[k]!=='string')) rescue=original;
          if (copy.kind==='candy' && !Object.hasOwn(labels,copy.mode)) {rescue=original;copy.mode='normal';}
          if (copy.kind==='nap' && !['days','dates'].includes(copy.timing)) {rescue=original;copy.timing='days';}
          if (saved.version!==3) {
            if(copy.kind==='candy' && s.at) {
              try {formerCandyTime=time(s.at);}catch {formerCandyTime=null;}
            } else if(copy.kind==='nap') {
              if(copy.timing==='days' && !copy.start && formerCandyTime!==null)copy.start=local(formerCandyTime);
              formerCandyTime=null;
            }
          }
          return copy;
        });
        if (steps.length!==saved.steps.length) rescue=original;
        pinnedAnchor=typeof saved.pinnedAnchor==='boolean' ? saved.pinnedAnchor : steps.some(s=>s.kind==='nap');
      }
    } catch {
      if (original!==null) rescue=original;
      else warning='无法读取本机存档，当前修改可能不会保存。';
    }
    function serialize() {
      const data={};
      for (const f of fields) data[f]=f==='continue'?$(f).checked:$(f).value;
      return JSON.stringify({version:3,fields:data,steps,pinnedAnchor});
    }
    function showStorageStatus() {
      $('storage').hidden=rescue===null && !warning;
      $('recovery').hidden=rescue===null;
      $('unsaved').hidden=!warning;
      $('warning').textContent=warning;
    }
    function downloadPlan(name, data) {
      const link=document.createElement('a');
      const href=URL.createObjectURL(new Blob([data],{type:'application/json'}));
      link.href=href;
      link.download=(window.AtlasLocale?.filename?.(name)||name)+'.json';
      document.body.append(link);
      link.click();
      link.remove();
      setTimeout(()=>URL.revokeObjectURL(href),30000);
    }
    $('get-original').addEventListener('click',()=>downloadPlan('培养计划原存档',rescue));
    $('get-current').addEventListener('click',()=>downloadPlan('培养计划',serialize()));
    function save() {
      try {
        if (Array.from($('plan-panel').querySelectorAll('input')).some(el=>el.validity.badInput)) {
          warning='输入尚未填完，修正后会自动保存。';
          return;
        }
        if (localStorage.getItem(key)!==original) {
          warning='其他页面已修改计划。本页更改未保存，请先导出再刷新。';
          return;
        }
        if (rescue!==null && rescue===original) {
          const prev=localStorage.getItem(rescueKey);
          if (prev!==null && prev!==rescue) {
            warning='已保留另一份原存档。为避免覆盖，当前更改未保存。';
            return;
          }
          if (prev===null) localStorage.setItem(rescueKey,rescue);
        }
        const next=serialize();
        if (next!==original) localStorage.setItem(key,next);
        original=next;
        warning='';
      } catch {warning='未能保存到本机，离开前请导出当前计划。';}
    }
    function renderSteps() {
      const html=steps.map((s,i)=>{
        const isNap=s.kind==='nap', title=isNap?'午睡岛寄放':'使用糖果';
        let body='';
        if(isNap) {
          body='<label>时长输入方式<select data-field="timing"><option value="days">直接填天数</option><option value="dates">按起止日期</option></select></label>';
          if(s.timing==='days')body+='<label>寄放天数<input type="number" min="0" step="any" data-field="days" placeholder="例如 7 或 1.5"></label><label class="xp-wide">开始时间（选填）<input type="datetime-local" data-field="start"><small>留空接上一步</small></label>';
          else body+='<label>开始时间<input type="datetime-local" data-field="start"></label><label>取回时间<input type="datetime-local" data-field="end"></label>';
          body+='<label class="xp-wide">新开启的午睡券（张）<input min="0" step="1" inputmode="numeric" type="number" data-field="tickets"><small>0 张不开券。每张可强化 7 天，剩余时长可带到下次寄放。</small></label>';
        } else {
          body='<label>糖果数量<input type="number" min="0" step="1" inputmode="numeric" data-field="qty"></label><label>喂糖方式<select data-field="mode">'+modes+'</select></label>';
          if (s.mode==='custom') body+='<label>经验获取倍率<input min="1" max="10" step="0.1" type="number" inputmode="decimal" data-field="xp"></label><label>梦碎消耗倍率<input min="1" max="10" step="0.1" type="number" inputmode="decimal" data-field="shards"></label>';
        }
        return '<li class="xp-step" data-index="'+i+'" data-kind="'+s.kind+'"><div class="xp-step-head"><span class="xp-step-number">'+pad(i+1)+'</span><h4>'+title+'</h4><div class="xp-step-tools"><button type="button" data-action="up" aria-label="上移第 '+(i+1)+' 步" '+(i?'':'disabled')+'>↑</button><button type="button" data-action="down" aria-label="下移第 '+(i+1)+' 步" '+(i<steps.length-1?'':'disabled')+'>↓</button><button type="button" data-action="remove" aria-label="移除第 '+(i+1)+' 步">移除</button></div></div><div class="xp-fields">'+body+'</div><div class="xp-step-result" aria-live="polite"></div></li>';
      }).join('');
      $('steps').innerHTML=html;
      Array.from($('steps').children).forEach((li,i)=>{for(const el of li.querySelectorAll('[data-field]')) {
        const value=steps[i][el.dataset.field];
        el.value=value;
        if (el.value!==value && original!==null) rescue=original;
      }});
      const napCount=steps.filter(s=>s.kind==='nap').length;
      $('empty').hidden=steps.length>0; $('anchor-row').hidden=napCount===0; $('sort').hidden=napCount<2;
    }
    function anchorTime() {
      try {return time($('anchor').value);}
      catch {return Date.now();}
    }
    function napTimes(s,prev) {
      const start=s.start ? time(s.start) : prev;
      if (s.timing==='dates' && !s.start) throw Error('请填写寄放开始时间。');
      const mins=s.timing==='dates'?N.minutesBetween(s.start,s.end):N.minutesFromDays(s.days);
      // A pure duration can be simulated without anchoring it to the calendar.
      if(start===null || start===undefined)return {start:null,end:null,mins};
      const end=start+mins*60000;
      local(end);
      return {start,end,mins};
    }
    function resultFor(el,heading,detail,bad=false) {
      el.classList.toggle('xp-error',bad); el.textContent='';
      if (heading) { const b=document.createElement('strong');b.textContent=heading;el.append(b); }
      el.append(document.createTextNode(detail));
    }
    function optionalAmount(id,label) {
      const input=$(id);
      if (input.validity.badInput) throw Error(label+'须为非负整数。');
      return whole(input.value || '0', label);
    }
    // Blank means unbounded. Invalid input must not be treated as free resources.
    function readBalance(id) {
      const input=$(id);
      input.removeAttribute('aria-invalid');
      if (input.value==='' && !input.validity.badInput) return undefined;
      try {return whole(input.value,'库存');}
      catch {input.setAttribute('aria-invalid','true');return null;}
    }
    function stockNote(id,balance,cost,unit) {
      const note=$(id+'-result');
      note.hidden=balance===undefined || (balance!==null && cost===null);
      if (note.hidden) {note.textContent='';return;}
      const difference=balance-cost;
      note.classList.toggle('xp-shortage',balance!==null && difference<0);
      note.textContent=balance===null?'请填非负整数':difference===0?'刚好够用':
        (difference<0?'还缺 ':'剩余 ')+fmt(Math.abs(difference))+unit;
    }
    function updateProgress(state, goal) {
      $('progress').hidden = !state;
      if (!state) return;
      const required = X.create(state.group, goal).total;
      const shortfall = Math.max(0, required - state.total);
      $('progress-title').textContent = '目标 Lv. ' + goal;
      $('progress-detail').textContent = shortfall ? '还差 ' + fmt(shortfall) + ' EXP' : '已达目标';
      $('progress-bar').value = shortfall ? state.total / required * 100 : 100;
    }
    // Simple estimates have their own state so a trial never edits a saved plan.
    const q = id => $('q-' + id);
    const quick = $('target-panel');
    const initial = {group:'normal', nature:'normal', rate:'1', cost:'1', level:'1', goal:'30', rem:'0'};
    const storageKey = 'sleep-atlas.quick.v1';
    const controls = ['level','goal','rate','cost'];
    const icons = {normal:26, slow:149, legendary:243, mythical:491};
    const settings = {...initial};
    let planEnd = null, ready = null;
    try {
      const prior = JSON.parse(localStorage.getItem(storageKey));
      if (prior && Object.hasOwn(icons,prior.group) && ['up','down','normal'].includes(prior.nature)) {
        for (const k of Object.keys(initial)) if (typeof prior[k] === 'string') settings[k]=prior[k];
      }
    } catch {}
    function hydrate() {
      for (const field of [...controls,'rem']) q(field).value = settings[field];
    }
    hydrate();
    quick.querySelectorAll('[data-face]').forEach(img => {img.loading='lazy';img.src = window.AtlasArt.pokemon[img.dataset.face];});
    const fixed = n => (Math.floor(n*100+1e-8)/100).toFixed(2);
    function planMatches(v) {
      return planEnd && planEnd.level === v.level && planEnd.group === v.group &&
        planEnd.remaining === (v.remaining || X.need(v.group,v.level)) && $('nature').value === v.nature;
    }
    function hasPlan() {
      return steps.length>0 || $('continue').checked || Number($('banked').value)>0 ||
        $('group').value!=='normal' || $('nature').value!=='normal' || $('level').value!=='1' ||
        $('remaining').value!=='' || $('goal').value!=='30';
    }
    function formatTime(total) {
      return [Math.floor(total/1440)+' 天',Math.floor(total%1440/60)+' 小时',total%60+' 分钟']
        .filter(v=>!v.startsWith('0 ')).join(' ');

    }
    // Keep previews out of both saved forms. Only an explicit plan action appends a step.
    function makeComparison(plan) {
      const box=document.createElement('details');
      box.className='xp-compare';
      box.id=plan?'xp-plan-compare':'xp-q-compare';
      const title=plan?'追加喂糖方案':'喂糖方案对比';
      box.innerHTML='<summary><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M3 20h18M5 16V9h4v7m6 0V4h4v12"/></svg><span>'+title+'</span><small></small></summary><div class="xp-compare-body"></div>';
      if (plan) $('follow').before(box);
      else q('send').parentElement.append(box);
      const mix=window.AtlasXPMix?.mount(X,box,plan);
      const head=box.querySelector('small'),body=box.lastElementChild;
      let request=null,rows=[];
      function render() {
        rows=[];
        if (!request || request.start.level>=request.goal) {
          body.textContent=request?'完整计划已达目标，无需追加糖果。':plan?'请先检查培养计划。':'请先检查输入。';
          return;
        }
        rows=compareCandy(X,request);
        const value=(amount,diff,gap,regular)=>{
          const delta=regular?'':'<small class="'+(diff<0?'xp-saving':diff>0?'xp-extra':'')+'">'+
            (diff<0?'−':diff>0?'+':'±')+fmt(Math.abs(diff))+'</small>';
          const deficit=gap?'<small class="xp-deficit">还缺 '+fmt(gap)+'</small>':'';
          return '<td>'+fmt(amount)+delta+deficit+'</td>';
        };
        const lines=rows.map(row=>{
          const regular=row.key==='normal';
          const active=!plan && row.key===(typeof request.mode==='string'?request.mode:'custom');
          const action=plan && !row.missingCandy && !row.missingShards?
            '<button type="button" data-complete="'+row.key+'" aria-label="追加一步 · '+labels[row.key]+'">追加一步</button>':'';
          const selected=active?'<small>当前选择</small>':'';
          return '<tr data-quote="'+row.key+'"'+(active?' class="xp-selected"':'')+'><th scope="row">'+labels[row.key]+selected+action+'</th>'+
            value(row.count,row.deltaCandy,row.missingCandy,regular)+value(row.cost,row.deltaShards,row.missingShards,regular)+'</tr>';
        }).join('');
        body.innerHTML=(plan?'<p>从计划结束时的经验继续算。下表只列追加花费，缺口包含原计划花费。</p>':'')+
          '<p>正负数表示与普通糖果相比的用量差。</p>'+
          '<table aria-label="'+title+'"><thead><tr><th scope="col">喂糖方式</th><th scope="col">糖果</th><th scope="col">梦之碎片</th></tr></thead><tbody>'+lines+'</tbody></table>'+
          '<p>增强仅在对应活动期间开放，未计每日上限。</p>';
      }
      box.addEventListener('toggle',()=>{if (box.open) render();});
      if (plan) box.addEventListener('click',e=>{
        const btn=e.target.closest('button[data-complete]');
        if (!btn || !box.open || !box.contains(btn)) return;
        const row=rows.find(r=>r.key===btn.dataset.complete);
        if (!row || row.missingCandy || row.missingShards) return;
        steps.push({...makeStep('candy'),mode:row.key,qty:String(row.count)});
        orderMsg='已加入第 '+steps.length+' 步，共 '+fmt(row.count)+' 颗糖。';
        rerender();
        $('steps').lastElementChild?.querySelector('[data-field=qty]')?.focus();
      });
      return data=>{
        request=data;
        mix?.(data);
        head.textContent=!data?'':data.start.level>=data.goal?'Lv.'+data.goal:'Lv.'+data.start.level+' → '+data.goal;
        if (box.open) render();
      };
    }
    const quickComparison=makeComparison(false),planComparison=makeComparison(true);
    function renderQuick(store=true) {
      const values={};
      for (const name of controls) {
        const field=q(name), slider=q(name+'-slider');
        const min=Number(field.min),max=Number(field.max);
        const number=field.valueAsNumber;
        values[name]=number;
        slider.value=String(Number.isFinite(number)?number:min);
        slider.style.setProperty('--fill',(Number(slider.value)-min)*100/(max-min)+'%');
        field.removeAttribute('aria-invalid');
        for (const b of field.closest('[data-xcontrol]').querySelectorAll('[data-delta]')) {
          b.disabled=Number(b.dataset.delta)===1 ? number>=max : number<=min;
        }
      }
      const {level,goal,rate,cost}=values;
      const {group,nature}=settings;
      const preset=Object.keys(X.modes).find(k=>X.modes[k].xp===rate && X.modes[k].shards===cost);
      const mode=preset || {xp:rate,shards:cost};
      for (const [name,selected] of Object.entries({xgroup:group,xnature:nature,xmode:preset})) {
        for(const btn of quick.querySelectorAll('[data-'+name+']')) btn.setAttribute('aria-pressed',String(btn.dataset[name]===selected));
      }
      for (const btn of quick.querySelectorAll('[data-stop]')) {
        const name=btn.closest('[data-xcontrol]').dataset.xcontrol;
        btn.setAttribute('aria-pressed',String(values[name]===Number(btn.dataset.stop)));
      }
      const remaining=q('rem').value==='' && !q('rem').validity.badInput?0:q('rem').valueAsNumber;
      const full=Number.isInteger(level) && level>0 && level<X.cap ? X.need(group,level):null;
      q('rem').removeAttribute('aria-invalid');
      q('rem').max=full ?? '';
      q('hint').textContent=full?'刚升级填 0，最多 '+fmt(full):'刚升级填 0';
      q('avatar').loading='lazy';q('avatar').src=window.AtlasArt.pokemon[icons[group]];
      q('badge').textContent=preset?labels[preset]:'自定义倍率';
      q('custom').hidden=!!preset;
      q('error').hidden=true;
      const state={group,nature,level,goal,remaining,mode};
      let result=null;
      try {
        for (const name of [...controls,'rem']) {
          const field=q(name);
          const val=name==='rem'?remaining:values[name];
          const isRate=['rate','cost'].includes(name);
          if (!Number.isFinite(val) || !field.validity.valid || (isRate ? Math.round(val*10)/10!==val : !Number.isInteger(val))) {
            field.setAttribute('aria-invalid','true');
            throw Error(field.getAttribute('aria-label')+'应在 '+field.min+' 至 '+field.max+' 之间，'+(isRate?'最多一位小数。':'请填整数。'));
          }
        }
        if (level>=goal) throw Error('目标等级需要高于当前等级。');
        result=X.quick(state);
        Object.assign(settings,{level:String(level),goal:String(goal),rem:String(remaining),rate:String(rate),cost:String(cost)});
        if (store) {
          try {localStorage.setItem(storageKey,JSON.stringify(settings));}
          catch {q('error').textContent='当前试算可用，设置未能保存到本机。';q('error').hidden=false;}
        }
      } catch (e) {
        q('error').textContent=e.message;
        q('error').hidden=false;
      }
      ready=result?{state,result,preset}:null;
      quickComparison(result?{start:X.create(group,level,remaining||undefined),goal,nature,mode}:null);
      q('levels').textContent=result?'Lv.'+level+' 至 Lv.'+goal:'请检查输入';
      $('target-candy').textContent=result?fmt(result.used):'—';
      $('target-shards').textContent=result?fmt(result.shards):'—';
      q('need').textContent=result?fmt(result.required):'—';
      const nap=result?.nap;
      q('normal-rate').textContent=nap?nap.normalRate+' EXP / 天':'';
      q('boost-rate').textContent=nap?nap.boostRate+' EXP / 天':'';
      const days=value=>value<.01?'不足 0.01 天':fixed(value)+' 天';
      q('days').textContent=nap?days(nap.normalDays):'—';
      q('fast').textContent=nap?days(nap.boostDays):'—';
      q('tickets').textContent=nap?(nap.tickets<.01?'不足 0.01 张':'折合 '+fixed(nap.tickets)+' 张')+' · 需备 '+Math.ceil(nap.tickets)+' 张':'';
      q('nap-note').textContent=nap?.normalDays>365?'普通寄放需分次，每次最多累计 365 天。':
        '按每日经验折算，未满 7 天取回时经验减半。';
      q('real').hidden=!nap;
      if (nap) {
        const normal=N.targetTime(result.required,nature);
        const boosted=N.targetTime(result.required,nature,true);
        q('normal-min').textContent=formatTime(normal.minutes);
        q('boost-min').textContent=formatTime(boosted.minutes);
        if(normal.shiftWeek)q('nap-note').textContent='普通寄放分次计算。倒数第二段寄放 358 天，让最后一段也满 7 天，避免经验减半。';
      }
      const occupied=hasPlan(), match=result && planMatches(state);
      q('send').disabled=!ready || (occupied && !match && (!planEnd || planEnd.level===X.cap));
      q('send').textContent=occupied?(match?'追加到培养计划':'接着已有计划计算'):'加入培养计划';
      q('explain').textContent=!ready?'请先检查输入。':occupied && !match?
        (!planEnd?'请先检查培养计划。':planEnd.level===X.cap?'已有计划已达满级。':'使用计划结束时的等级、经验和性格继续试算，保留原步骤。'):
        (result.state.level>state.goal?'最后一颗糖可直接升至 Lv.'+result.state.level+'。':result.exp>result.required?'最后一颗糖多出 '+fmt(result.exp-result.required)+' EXP，计入下一级。':'');
    }
    function updateField(name,value) {
      if (value!==undefined) q(name).value=String(value);
      // When the two thumbs meet, move the other endpoint by one level.
      if(name==='level'||name==='goal') {
        const level=q('level'),goal=q('goal');
        if (q(name).value!=='' && q(name).validity.valid && level.valueAsNumber>=goal.valueAsNumber) {
          if (name==='level') goal.value=level.valueAsNumber+1;
          else level.value=goal.valueAsNumber-1;
        }
      }
      renderQuick();
    }
    function followPlan(keepGoal=false) {
      if(!planEnd || planEnd.level===X.cap)return;
      settings.group=planEnd.group;
      settings.nature=$('nature').value;
      q('level').value=planEnd.level;
      q('rem').value=planEnd.remaining===X.need(planEnd.group,planEnd.level)?0:planEnd.remaining;
      q('goal').value=Math.min(X.cap,Math.max(planEnd.level+1,Number(keepGoal?q('goal').value:$('goal').value)||30));
      renderQuick();
      $('simple-tab').click();
    }
    // A rating trial only populates this form. Neither saved quick settings nor the plan are replaced.
    window.openAtlasQuickTrial = ({level,goal,nature,group}) => {
      Object.assign(settings,initial,{group,nature,level:String(level),goal:String(goal)});
      hydrate();
      renderQuick(false);
      $('simple-tab').click();
    };
    function applyQuick() {
      if (!ready) return;
      const {state,result,preset}=ready;
      if (hasPlan() && !planMatches(state)) {followPlan(true); return;}
      if (!hasPlan()) {
        $('group').value=state.group;
        $('nature').value=state.nature;
        $('level').value=state.level;
        $('remaining').value=state.remaining || '';
      }
      $('goal').value=state.goal;
      const step=makeStep('candy');
      step.qty=String(result.used);
      step.mode=preset || 'custom';
      if(!preset) {step.xp=String(state.mode.xp);step.shards=String(state.mode.shards);}
      steps.push(step);
      orderMsg='已加入第 '+steps.length+' 步，共 '+fmt(result.used)+' 颗糖。';
      rerender();
      $('plan-tab').click();
      const last=$('steps').lastElementChild;
      requestAnimationFrame(()=>last?.scrollIntoView({block:'nearest',behavior:'instant'}));
    }
    $('reset-quick').addEventListener('click',()=>{Object.assign(settings,initial);hydrate();renderQuick();});
    $('follow').addEventListener('click',()=>followPlan());
    quick.addEventListener('click',event=>{
      const b=event.target.closest('button');
      if (!b) return;
      const d=b.dataset;
      if (b===q('send')) {applyQuick();return;}
      if (d.xgroup) settings.group=d.xgroup;
      if (d.xnature) settings.nature=d.xnature;
      if (d.xmode) {
        const m=X.modes[d.xmode];
        q('rate').value=m.xp;
        q('cost').value=m.shards;
      }
      if(d.delta || d.stop) {
        const name=b.closest('[data-xcontrol]').dataset.xcontrol, field=q(name);
        if (d.stop) updateField(name,d.stop);
        else {
          const delta=Number(d.delta)*Number(field.step);
          const n=Number.isFinite(field.valueAsNumber)?field.valueAsNumber:Number(q(name+'-slider').value);
          updateField(name, Math.max(Number(field.min),Math.min(Number(field.max),Math.round((n+delta)*10)/10)));
        }
        return;
      }
      renderQuick();
    });
    for(const type of ['input','change']) quick.addEventListener(type,e=>{
      const name=e.target.closest('[data-xcontrol]')?.dataset.xcontrol;
      if (!name) {renderQuick();return;}
      if(e.target.type==='range') updateField(name,e.target.value);
      else updateField(type==='change'?name:'editing');
    });

    function calculate(store=true) {
      const nature=$('nature').value, cont=$('continue').checked;
      $('cont-fields').hidden=!cont;
      $('banked-hint').textContent=cont ? '填岛上面板累计 EXP' : '填尚未计入等级的可领取值';
      const rows=Array.from($('steps').querySelectorAll('.xp-step-result'));
      let initState=null,raw=null,state=null,prior=0,bank=0,carry=0,shards=0,used=0,valid=true,last=null,anchor=null;
      let bankGain=0,napGain=0,candyGain=0;
      const stock=readBalance('stock'), wallet=readBalance('wallet');
      let limited=null;
      try {anchor=time($('anchor').value);}catch{}
      $('start').classList.remove('xp-error');
      $('remaining-hint').textContent='刚升级可留空'; $('remaining').placeholder='';
      try {
        const level=whole($('level').value,'当前等级',1), group=$('group').value;
        const full=X.need(group,level);
        $('remaining').max=full;
        $('remaining').placeholder=String(full);
        $('remaining-hint').textContent=level===X.cap?'已满级，填 0 或留空':'刚升级填 0 或留空';
        const rem=optionalAmount('remaining','剩余经验');
        raw=X.create(group,level,rem || undefined);
        bank=optionalAmount('banked','已获得经验');
        let credited=bank;
        if(cont){
          prior=N.minutesFromDays($('prior-days').value);
          if(prior<1)throw Error('继续当前寄放时，请填写已经过的寄放天数（可填小数）。');
          if ($('prior-ticket').validity.badInput) throw Error('请填写有效的午睡券剩余小时数。');
          const hours=$('prior-ticket').value||'0';
          carry=N.minutesFromHours(hours);
          const r=N.calculate({minutes:0,priorMinutes:prior,priorXp:bank,carryMinutes:carry,nature});
          credited=r.xp;
        }
        initState=X.applyExp(raw,credited);
        $('start').textContent=(cont?'现在取回可领取 '+fmt(credited)+' EXP，':'培养起点'+(bank?'计入 '+fmt(bank)+' EXP 后':'')+'为 ')+stateText(initState)+(cont?'。首步继续寄放时，会按整段时长重新结算。':bank?'。后续步骤只填新增时长。':'。');
        state=initState;bankGain=initState.total-raw.total;
      }catch(e){valid=false;$('start').classList.add('xp-error');$('start').textContent=e.message;}
      calcTimes=[];
      steps.forEach((s,i)=>{
        const el=rows[i];
        if(!valid){resultFor(el,'',i===0?'请先检查培养起点。':'等待前面的步骤填写正确。');return;}
        try {
          let detail;
          if(s.kind==='nap'){
            const t=napTimes(s,last===null?anchor:last);calcTimes[i]=t;
            if(last!==null && t.start!==null && t.start<last)throw Error('本次寄放开始时间早于上一次取回时间。请按寄放时间排序，或调整重叠的日期。');
            const continuing=cont&&i===0;
            const r=N.calculate({minutes:t.mins,nature,tickets:whole(s.tickets,'午睡券张数'),carryMinutes:carry,priorMinutes:continuing?prior:0,priorXp:continuing?bank:0});
            const before=continuing?raw:state;
            state=X.applyExp(before,r.xp);carry=r.ticketMinutesLeft;
            const gain=state.total-before.total;
            if(continuing) {
              bankGain=Math.min(gain,r.early?Math.ceil(bank/2):bank);
              napGain+=gain-bankGain;
            } else napGain+=gain;
            last=t.end;
            detail=(t.start===null?'':nice(t.start)+' → '+nice(t.end)+'。')+(continuing?'本次连续寄放（含已过时长）':'连续寄放')+duration(r.totalMinutes)+(r.early?'，未满 7 天，取回经验减半':'')+'，共领取 '+fmt(r.xp)+' EXP。';
            if(r.boostedMinutes)detail+=' 新增时长中有 '+duration(r.boostedMinutes)+' 得到午睡券强化。';
            if(carry)detail+=' 券剩余 '+duration(carry)+'。';
            if(r.capped)detail+=' 超过一年的时长不再产生经验。';
            if(r.xpUpper>r.xp)detail+=' 面板省略小数，实际可能多 1 EXP。';
            if(state.total-before.total<r.xp)detail+=' 已到等级上限，实际计入 '+fmt(state.total-before.total)+' EXP。';
          } else {
            const mode=s.mode==='custom'?{xp:Number(s.xp),shards:Number(s.shards)}:s.mode;
            const r=X.candy(state,whole(s.qty,'糖果数量'),nature,mode);
            if (!limited && stock!==null && wallet!==null &&
                (used+r.used>stock || shards+r.shards>wallet)) {
              const balance={stock:stock===undefined?undefined:stock-used,wallet:wallet===undefined?undefined:wallet-shards};
              const stopped=X.affordable(state,r.used,balance,nature,mode);
              limited={step:i+1, count:stopped.used, state:stopped.state};
            }
            used+=r.used;shards+=r.shards;candyGain+=r.exp;state=r.state;
            detail=labels[s.mode]+' '+fmt(r.used)+' 颗，获得 '+fmt(r.exp)+' EXP，消耗 '+fmt(r.shards)+' 梦之碎片。';
            if(r.unused)detail+=' 已满级，剩余 '+fmt(r.unused)+' 颗未使用。';
          }
          resultFor(el,stateText(state),detail);
        } catch(e){valid=false;resultFor(el,'',e.message,true);}
      });
      $('recap-count').textContent=steps.length+' 个步骤';
      const hasStart=Boolean(raw);
      $('base-level').textContent=hasStart?'Lv. '+raw.level:'—';
      $('base-remaining').textContent=hasStart?nextText(raw):'—';
      $('base-total').textContent=hasStart?'累计 '+fmt(raw.total)+' EXP':'—';
      $('end-level').textContent=valid?'Lv. '+state.level:'—';
      $('end-remaining').textContent=valid?nextText(state):'—';
      $('end-total').textContent=valid?'累计 '+fmt(state.total)+' EXP':'—';
      for(const [id,value] of [['gain',valid?state.total-raw.total:0],['bank-gain',bankGain],['nap-gain',napGain],['candy-gain',candyGain]])$(id).textContent=valid?fmt(value)+' EXP':'—';
      $('used').textContent=valid?fmt(used)+' 颗':'—';$('shards').textContent=valid?fmt(shards):'—';
      $('recap-note').classList.toggle('xp-error',!valid);
      $('recap-note').textContent=!valid?'请检查上方标出的输入。修正后会重新汇总。':state.level===X.cap?'已达等级上限。汇总只计入实际获得的经验和用掉的糖果。':'';
      $('order-note').textContent=orderMsg;
      stockNote('stock',stock,valid?used:null,' 颗');
      stockNote('wallet',wallet,valid?shards:null,'');
      $('limit').hidden=!valid || !limited;
      $('limit').textContent=valid && limited ?
        '按现有库存，第 '+limited.step+' 步'+(limited.count?'只能喂 '+fmt(limited.count)+' 颗':'无法继续喂糖')+'，停在 '+stateText(limited.state)+'。' : '';
      planEnd=valid?state:null;
      $('follow').disabled=!planEnd || planEnd.level===X.cap;
      const goal=$('goal').valueAsNumber;
      const ok=Number.isInteger(goal) && goal>0 && goal<=X.cap;
      $('goal').setAttribute('aria-invalid',String(!ok));
      if (!ok && valid) $('recap-note').textContent='计划目标等级须为 1 至 '+X.cap+' 的整数。';
      updateProgress(ok?planEnd:null,goal);
      planComparison(ok && valid && stock!==null && wallet!==null?
        {start:planEnd,goal,nature,stock,wallet,used,shards}:null);
      if (ok && valid && limited) $('progress-title').textContent='完整计划目标 Lv. '+goal;
      renderQuick(false);
      if (store) save();
      showStorageStatus();
    }
    function rerender() { renderSteps();calculate(); }
    function reposition(index,newIndex) {const [s]=steps.splice(index,1);steps.splice(newIndex,0,s);}
    function sortSteps(){
      let prev=null;
      try {prev=time($('anchor').value);}catch{}
      try {
        const dated=[];
        steps.forEach((s,index)=>{
          if(s.kind!=='nap')return;
          const t=napTimes(s,prev);prev=t.end;
          if(t.start!==null)dated.push({s,index,t});
        });
        const sorted=dated.slice().sort((a,b)=>a.t.start-b.t.start || a.index-b.index);
        const changed=sorted.some((item,i)=>item.index!==dated[i].index);
        if(changed)sorted.forEach((item,i)=>{
          if(!item.s.start)item.s.start=local(item.t.start);
          steps[dated[i].index]=item.s;
        });
        orderMsg=changed?'已按开始时间排列寄放步骤，喂糖位置保持不变。':dated.length<2?'需要至少两段可确定日期的寄放才能按时间排序。':'寄放步骤已按时间排列。';
        rerender();
      }catch(e){orderMsg='暂时无法排序。'+e.message;calculate();}
    }
    function click(ev){
      const btn=ev.target.closest('button');if(!btn || !root.contains(btn))return;
      let focus=null;
      if(btn===$('sort')){sortSteps();return;}
      if (btn===$('add-nap') && !pinnedAnchor && !steps.some(s=>s.kind==='nap')) $('anchor').value=local(Date.now());
      if(btn===$('add-nap') || btn===$('add-candy')){steps.push(makeStep(btn===$('add-nap')?'nap':'candy'));focus=steps.length-1;}
      else if(btn.dataset.action){
        const i=Number(btn.closest('.xp-step').dataset.index);
        if(btn.dataset.action==='remove'){steps.splice(i,1);}
        else {const dest=i+(btn.dataset.action==='up'?-1:1);if(dest<0||dest>=steps.length)return;reposition(i,dest);focus=dest;}
      }else return;
      orderMsg='';rerender();
      if(focus!==null)$('steps').children[focus]?.querySelector('[data-field]')?.focus({preventScroll:true});
    }
    function input(ev){
      const el=ev.target;
      if(!el.matches('input,select'))return;
      if (el===$('anchor')) pinnedAnchor=true;
      const isStep=el.hasAttribute('data-field');
      if(isStep) {
        const index=Number(el.closest('.xp-step').dataset.index),s=steps[index],field=el.dataset.field;
        if (!s || s[field]===el.value) return;
        s[field]=el.value;
        if(field==='mode' && (s.mode==='custom' || el.closest('li').querySelector('[data-field=xp]'))) {
          renderSteps();$('steps').children[index]?.querySelector('[data-field=mode]')?.focus({preventScroll:true});
        }
        if(field==='timing'){
          // Convert the active inputs, never resurrect values from an older edit.
          if(s.timing==='dates'){
            const t=calcTimes[index];
            if(!s.start)s.start=local(t?.start??anchorTime());
            try {s.end=local(time(s.start)+N.minutesFromDays(s.days)*60000);}
            catch {s.end='';}
          }else{
            try {s.days=String(N.minutesBetween(s.start,s.end)/N.DAY_MINUTES);}
            catch {s.days='';}
          }
          renderSteps();$('steps').children[index]?.querySelector('[data-field=timing]')?.focus({preventScroll:true});
        }
      }else if(!fields.includes(el.id.replace(/^xp-/,'')))return;
      orderMsg='';calculate();
    }
    root.addEventListener('click',click);root.addEventListener('input',input);root.addEventListener('change',input);
    $('rules-copy').innerHTML='<p>当前上限为 Lv. '+X.cap+'。普通、大器晚成、传说和幻兽的累计经验倍率依次为 1、1.5、1.8、2.2。简易计算和培养计划中，剩余 EXP 填 0 或留空时，从刚升到当前等级算起。已获得部分经验时，填游戏显示的升级剩余 EXP。所需经验按目标门槛计算，含最后一整颗糖的实际经验可能略高。<a href="https://wiki.pokesleep.com/en/level" target="_blank" rel="noopener">查看等级与碎片表</a></p>'
    +'<p>每颗糖果按喂食当时的等级结算经验和碎片。正常性格在 Lv. 1–24、25–29、30 以上分别获得 40、35、25 EXP。糖果增强为 2 倍经验、5 倍碎片，迷你增强为 2 倍经验、4 倍碎片。自定义倍率为 1 至 10 倍，按每颗糖的经验和消耗分别四舍五入。计划按输入数量和步骤顺序估算总花费，两种增强均不设每日喂糖上限。游戏内当期活动规则见公告。<a href="https://www.pokemonsleep.net/en/news/343734363633303739343036323036393830/" target="_blank" rel="noopener">糖果增强公告</a> · <a href="https://www.pokemonsleep.net/en/news/343537393639393336313131373633343537/" target="_blank" rel="noopener">迷你增强公告</a> · <a href="https://wiki.pokesleep.com/en/candy" target="_blank" rel="noopener">性格与糖果经验对照</a></p>'
    +'<p>简易计算按完整日速率折算天数与用券量，保留两位小数并向下截取，备券数向上取整。实际领取请用培养计划核算。午睡岛每 24 小时提供 150 EXP，午睡券生效时共 600 EXP。每张券生效 168 小时，取回后暂停剩余时间。加经验性格增加 18%，减经验性格不扣减岛上经验。每次寄放未满 7 天取回，整段经验减半。累计满 7 天可领全额，单次最多累计 365 天。<a href="https://www.pokemonsleep.net/zh/news/343231333934393334303030353137313236/" target="_blank" rel="noopener">午睡岛官方说明</a></p>'
    +'<p>如果已领取的经验已经反映在当前等级与经验条中，请将「午睡岛已获得经验」留空。仍在岛上时可勾选「继续当前寄放」，输入面板累计值和已经过的天数，再用首段午睡模拟延后取回。<a href="https://skypenguin.net/2026/07/20/post-159252/" target="_blank" rel="noopener">查看岛上累计值示例</a></p>';
    $('rules-copy').insertAdjacentHTML('beforeend','<p>库存为选填项，留空表示不限。汇总仍显示完整计划的花费。若库存不够，另按步骤顺序计算首次无法继续喂糖时的等级，不会跳过这一步或自动调整计划。</p>');
    renderSteps();calculate(false);
    window.AtlasXPInvest?.mount(root);
  }
  if(document.readyState==='loading') document.addEventListener('DOMContentLoaded',init,{once:true});else init();
})();
