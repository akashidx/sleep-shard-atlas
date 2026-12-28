(() => {
  'use strict';
  function init() {
    const section=document.getElementById('weekly');
    if(!section||section.dataset.ready)return;
    section.dataset.ready='true';
    const el=id=>document.getElementById('week-'+id);
    const datasets={
      balanced:{shards:typeof DATA!=='undefined'?DATA:null,research:typeof RESEARCH!=='undefined'?RESEARCH:null,combined:typeof COMBINED!=='undefined'?COMBINED:null},
      dozing:typeof DOZING!=='undefined'?DOZING:{},snoozing:typeof SNOOZING!=='undefined'?SNOOZING:{},slumbering:typeof SLUMBERING!=='undefined'?SLUMBERING:{}
    };
    const types=[['balanced','没有特征'],['dozing','浅浅入眠'],['snoozing','安然入眠'],['slumbering','深深入眠']];
    const incense=[['none','不使用'],['luck','幸运 · 碎片 ×2'],['focus','专注 · EXP ×2'],['both','幸运 ＋ 专注']];
    const names=['周一','周二','周三','周四','周五','周六','周日'];
    const measures=[['shards','梦之碎片'],['research','研究 EXP'],['combined','碎片 ＋ EXP']];
    const options=entries=>entries.map(([v,n])=>'<option value="'+v+'">'+n+'</option>').join('');
    const factors=options([['auto','自动 ×1']])+options(['1','1.5','2','2.5','3','4'].map(v=>[v,v+' 倍']).concat([['custom','自定义']]));
    if(typeof WEEK_ENGINE==='undefined'||typeof WEEK_ENGINE.compute!=='function'){
      el('status').textContent='预测模块未加载，请刷新页面重试。';return;
    }
    const {gameDate,weekDates,moonFactors}=WEEK_ENGINE;
    const moonOptions=options([['auto','自动 ×1'],...moonFactors.map(v=>[v,(v===1?'普通':v===1.5?'前后夜':'满月')+' ×'+v])]);
    const moonIcon='<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M20.8 13.9A9.15 9.15 0 1 1 10.1 3.2a7.2 7.2 0 0 0 10.7 10.7Z"/><path d="M17.5 2v6M14.5 5h6"/></svg>';
    el('moon').innerHTML='<div class="week-moon-info">'+moonIcon+'<div><b>活动 · 睡意之力</b><span id="week-moon-status" role="status"></span></div></div>'+
      '<div class="week-moon-actions"><button id="week-moon-reset" hidden type="button">恢复自动</button>'+
      '<div class="week-date-picker"><button type="button" id="week-previous" aria-label="上一周"><svg viewBox="0 0 20 20" aria-hidden="true"><path d="m12 5-5 5 5 5"/></svg></button>'+
      '<input id="week-anchor" type="date" aria-label="选择计划周内任一天" title="选择计划周内任一天">'+
      '<button type="button" id="week-next" aria-label="下一周"><svg viewBox="0 0 20 20" aria-hidden="true"><path d="m8 5 5 5-5 5"/></svg></button></div>'+
      '<button id="week-current" type="button">本周</button></div>';
    el('moon').insertAdjacentHTML('afterend','<p id="week-season-note" hidden>新年 2027 · 按研究日自动调整睡意和碎片倍率。同类活动取较高值，手动选择可覆盖。</p>');
    const header='<div class="week-headrow" aria-hidden="true"><span>日期</span><span>睡前能量</span><span>睡意倍率</span><span>使用熏香</span><span>活动碎片倍率</span>'+measures.map(m=>'<span class="week-headnum">'+m[1]+'</span>').join('')+'</div>';
    el('days').innerHTML=header+names.map((day,i)=>{
      const prefix='week-d'+(i+1)+'-';
      return '<article class="week-row" id="'+prefix+'row" aria-labelledby="'+prefix+'name">'+
        '<div class="week-day"><h4 id="'+prefix+'name">'+day+'<time id="'+prefix+'date"></time></h4><button id="'+prefix+'edit" class="week-edit" type="button" aria-label="'+day+'单日设置" aria-controls="'+prefix+'extra" aria-expanded="false">单日设置</button></div>'+
        '<div class="week-energy"><span class="week-col-label">睡前能量</span><strong id="'+prefix+'energy">—</strong><small>睡意之力 <span id="'+prefix+'power">—</span></small><small class="week-day-bonus" id="'+prefix+'bonus"></small></div>'+
        '<div class="week-moon-picker"><label><span class="week-col-label">睡意倍率</span><select id="'+prefix+'moon" aria-label="'+day+'睡意之力倍率">'+moonOptions+'</select></label></div>'+
        '<label><span class="week-col-label">使用熏香</span><select aria-label="'+day+'使用熏香" id="'+prefix+'incense">'+options(incense)+'</select></label>'+
        '<div class="week-event"><label><span class="week-col-label">活动碎片倍率</span><select aria-label="'+day+'活动碎片倍率" id="'+prefix+'event">'+factors+'</select></label>'+
        '<label id="'+prefix+'custom-wrap" hidden><span class="week-custom-title">自定义倍率</span><span class="week-multi"><input aria-label="'+day+'自定义活动碎片倍率" id="'+prefix+'custom" type="number" min="1" step="any" inputmode="decimal" value="1" disabled required></span></label></div>'+
        measures.map(([k,t])=>'<div class="week-num" data-measure="'+k+'"><span class="week-col-label">'+t+'</span><b id="'+prefix+k+'" aria-label="'+day+t+'">—</b></div>').join('')+
        '<div id="'+prefix+'error" class="week-warning" hidden></div>'+
        '<div id="'+prefix+'extra" class="week-extra" hidden><label>当日能量增长<input id="'+prefix+'gain" aria-label="'+day+'能量增长" type="number" min="0" step="1" inputmode="numeric" placeholder="沿用整周设置"></label>'+
        '<label>当日睡眠分数<input id="'+prefix+'score" aria-label="'+day+'睡眠分数" type="number" min="1" max="100" step="1" inputmode="numeric" placeholder="沿用整周设置"></label>'+
        '<label>当日睡眠类型<select id="'+prefix+'type" aria-label="'+day+'睡眠类型"><option value="">沿用整周设置</option>'+options(types)+'</select></label>'+
        '<p class="week-extra-help">增长或分数留空即可沿用整周设置。能量增长填 0 表示当天不增长。</p></div></article>';
    }).join('');
    const amount=new Intl.NumberFormat('zh-CN',{maximumFractionDigits:0});
    const integer=amount;
    const fmt=(n,f)=>Number.isFinite(n)?f.format(n):'—';
    function numeric(id,optional=false){
      const input=el(id);
      if(optional&&input.value===''&&!input.validity.badInput){input.removeAttribute('aria-invalid');return null;}
      const n=input.valueAsNumber,valid=input.validity.valid&&Number.isFinite(n);
      if(valid)input.removeAttribute('aria-invalid');else input.setAttribute('aria-invalid','true');
      return valid?n:NaN;
    }
    function eventFactor(p,i){
      const value=el(p+'event').value,custom=value==='custom',input=el(p+'custom');
      el(p+'custom-wrap').hidden=!custom;
      input.disabled=!custom;
      return value==='auto'?autoShards(dates[i]):custom?numeric(p+'custom'):Number(value);
    }
    function readPlan(){
      return {island:Number(el('island').value),initial:numeric('initial'),dailyGain:numeric('gain'),score:numeric('score'),type:el('type').value,
        days:names.map((_,i)=>{const p='d'+(i+1)+'-';return {gain:numeric(p+'gain',true),score:numeric(p+'score',true),type:el(p+'type').value||null,incense:el(p+'incense').value,event:eventFactor(p,i),moon:factorAt(i)};})
      };
    }
    const storageKey='sleep-atlas.week.v1';
    // The target species has its own island options. It isn't part of a yield comparison.
    const fields=Array.from(section.querySelectorAll('input,select')).filter(el=>!el.closest('#hunt,#week-moon,.week-moon-picker,.week-event'));
    const anchorInput=el('anchor');
    let followToday=true, anchor=gameDate(), dates=weekDates(anchor), manual=new Map(), shardOverrides=new Map();
    const shortDate=iso=>Number(iso.slice(5,7))+'/'+Number(iso.slice(8));
    const season=iso=>window.AtlasSeason?.at(iso);
    const automatic=iso=>Math.max(window.AtlasMoon?.bonus(iso)||1,season(iso)?.power||1);
    const autoShards=iso=>season(iso)?.shards||1;
    const factorAt=i=>manual.get(dates[i])??automatic(dates[i]);
    // Overrides belong to actual dates, never to the same weekday of another week.
    // Keep them in each plan, including the comparison snapshot, across navigation.
    function capture(){
      return {...Object.fromEntries(fields.map(field=>[field.id,field.value])),
        'week-anchor':anchor,'week-moon-overrides':Object.fromEntries(manual),'week-shard-overrides':Object.fromEntries(shardOverrides)};
    }
    function apply(values,follow=false){
      followToday=follow||!weekDates(values['week-anchor']);
      anchor=followToday?gameDate():values['week-anchor'];
      dates=weekDates(anchor);
      manual=new Map(Object.entries(values['week-moon-overrides']||{}).filter(([iso,v])=>moonFactors.includes(v)&&weekDates(iso)));
      shardOverrides=new Map(Object.entries(values['week-shard-overrides']||{}).filter(([iso,v])=>weekDates(iso)&&Array.isArray(v)));
      // Older plans stored the default ×1 on every row. Keep custom rates on their original dates.
      if(!values['week-shard-overrides'])weekDates(values['week-anchor'])?.forEach((iso,i)=>{
        const p='week-d'+(i+1)+'-',v=values[p+'event'];
        if(v&&v!=='1')shardOverrides.set(iso,[v,values[p+'custom']||'1']);
      });
      drawMoon();
      for(const field of fields){
        const value=values[field.id];
        if(typeof value!=='string')continue;
        if(field.tagName==='SELECT' && !Array.from(field.options).some(opt=>opt.value===value))continue;
        field.value=value;
      }
    }
    let baseline=null, result=null, metric='shards', dayIndex=6;
    function drawMoon(){
      anchorInput.value=anchor;
      const today=gameDate(),peak=Math.max(...dates.map((_,i)=>factorAt(i))), boosted=dates.filter((_,i)=>factorAt(i)>1);
      const predicted=dates.some(d=>!manual.has(d)&&(window.AtlasMoon?.bonus(d)||1)>1&&window.AtlasMoon?.at(d)?.official===false);
      const anyManual=dates.some(d=>manual.has(d)||shardOverrides.has(d));
      el('moon-reset').hidden=!anyManual;
      el('season-note').hidden=!dates.some(d=>season(d)?.week);
      el('moon-status').textContent=(predicted?'月相推算':anyManual?'手动调整':'跟随日历')+' · '+
        (boosted.length?boosted.length+' 晚加成，最高 ×'+peak:'本周无睡意加成');
      dates.forEach((iso,i)=>{
        const p='d'+(i+1)+'-',picker=el(p+'moon'),rate=factorAt(i);
        const date=el(p+'date');
        date.dateTime=iso;
        date.textContent=iso===today?'今天':shortDate(iso);
        date.title=iso;
        const event=el(p+'event'),custom=el(p+'custom'),[value,rateText]=shardOverrides.get(iso)||['auto','1'];
        event.options[0].textContent='自动 ×'+autoShards(iso);
        event.value=value;
        if(!event.value)event.value='auto';
        custom.value=rateText;
        picker.options[0].textContent='自动 ×'+automatic(iso);
        picker.value=manual.has(iso)?String(rate):'auto';
        picker.title=iso+' · '+(manual.has(iso)?'手动设置':season(iso)?.power===rate&&rate>1?'新年 2027':automatic(iso)>1?'好眠日':'普通日')+' · 睡意之力 ×'+rate;
        el(p+'row').dataset.moon=rate>1?'boost':'normal';
        el(p+'row').dataset.anchor=String(iso===anchor);
      });
    }
    function goToDate(iso,follow=false){
      const next=weekDates(iso);
      if(!next){anchorInput.value=anchor;return false;}
      followToday=follow;
      anchor=iso;
      dates=next;
      dayIndex=dates.indexOf(iso);
      drawMoon();
      update();
      return true;
    }
    window.AtlasWeek={goToDate:iso=>goToDate(iso),dates:()=>dates.slice()};
    function offsetWeek(delta){
      const day=new Date(anchor+'T00:00:00Z');
      day.setUTCDate(day.getUTCDate()+delta*7);
      goToDate(day.toISOString().split('T')[0]);
    }
    el('previous').onclick=()=>offsetWeek(-1);
    el('next').onclick=()=>offsetWeek(1);
    el('current').onclick=()=>goToDate(gameDate(),true);
    anchorInput.addEventListener('change',()=>goToDate(anchorInput.value));
    el('moon-reset').onclick=()=>{
      for(const d of dates){manual.delete(d);shardOverrides.delete(d);}
      drawMoon();update();
    };
    names.forEach((_,i)=>{
      const p='d'+(i+1)+'-',field=el(p+'moon');
      const setShards=()=>{
        const value=el(p+'event').value;
        if(value==='auto')shardOverrides.delete(dates[i]);
        else shardOverrides.set(dates[i],[value,el(p+'custom').value]);
        el('moon-reset').hidden=!dates.some(d=>manual.has(d)||shardOverrides.has(d));
      };
      for(const control of [el(p+'event'),el(p+'custom')]){
        control.addEventListener('input',setShards);
        control.addEventListener('change',()=>{setShards();drawMoon();});
      }
      field.addEventListener('change',()=>{
        if(field.value==='auto')manual.delete(dates[i]);
        else manual.set(dates[i],Number(field.value));
        dayIndex=i;
        drawMoon();update();
      });
    });
    const optionText=o=>window.AtlasLocale?.source?.(o)??o.textContent;
    function snapshot(calculation){
      const island=optionText(el('island').selectedOptions[0]);
      const type=optionText(el('type').selectedOptions[0]);
      return {
        values:capture(), result:calculation,
        label:shortDate(dates[0])+'–'+shortDate(dates[6])+' · '+island+' · '+type+' · 每日增长 '+fmt(el('gain').valueAsNumber,amount)+' · '+el('score').value+' 分'
      };
    }
    function save(){
      try{
        localStorage.setItem(storageKey,JSON.stringify({draft:capture(),baseline:baseline?.values,metric,followToday}));
        el('storage').textContent='';
      }catch{
        el('storage').textContent='浏览器无法保存方案，本次修改仅在当前页面有效。';
      }
    }
    function load(){
      const defaults=capture();
      try{
        const saved=JSON.parse(localStorage.getItem(storageKey));
        if(!saved)return;
        if(saved.baseline){
          apply(saved.baseline);
          const calculation=WEEK_ENGINE.compute(readPlan(),datasets);
          if(calculation.totals)baseline=snapshot(calculation);
          apply(defaults,true);
        }
        if(saved.draft)apply(saved.draft,saved.followToday===true);
        if(measures.some(([key])=>key===saved.metric))metric=saved.metric;
      }catch{
        apply(defaults,true);
        el('storage').textContent='无法读取保存的方案，已载入默认设置。';
      }
    }
    const bars=names.map((day,index)=>{
      const button=document.createElement('button');
      button.type='button';
      button.innerHTML='<span class="week-column"><i class="week-bar-current"></i><i class="week-bar-saved"></i></span><span>'+day+'</span>';
      const showDay=()=>{dayIndex=index;showReading();};
      button.addEventListener('click',showDay);
      button.addEventListener('focus',showDay);
      button.addEventListener('pointerenter',event=>{if(event.pointerType==='mouse')showDay();});
      el('bars').append(button);
      return button;
    });
    function deltaText(value,reference){
      if(!Number.isFinite(value)||!Number.isFinite(reference))return '—';
      const delta=value-reference;
      return delta===0?'持平':(delta>0?'+':'−')+fmt(Math.abs(delta),amount);
    }
    function showReading(){
      const value=result.days[dayIndex][metric],reference=baseline?.result.days[dayIndex][metric];
      bars.forEach((button,i)=>button.setAttribute('aria-pressed',String(i===dayIndex)));
      el('reading').textContent=names[dayIndex]+'　'+fmt(value,amount)+
        (baseline?'　对照 '+fmt(reference,amount)+'　'+deltaText(value,reference):'');
    }
    function drawTrend(){
      section.dataset.weekMetric=metric;
      const label=measures.find(([key])=>key===metric)[1];
      el('chart-title').textContent='每日'+label;
      el('legend-other').hidden=!baseline;
      const current=result.days.map(day=>day[metric]);
      const saved=baseline?baseline.result.days.map(day=>day[metric]):[];
      const peak=Math.max(1,...current,...saved);
      const step=Math.max(1,Math.pow(10,Math.floor(Math.log10(peak))-1));
      const high=2*step*Math.ceil(peak/(2*step));
      const axisText=value=>value>=1e8?Number((value/1e8).toPrecision(3))+'亿':value>=10000?Number((value/10000).toPrecision(3))+'万':fmt(value,amount);
      el('ceiling').textContent=axisText(high);
      el('mid').textContent=axisText(high/2);
      bars.forEach((button,i)=>{
        const primary=button.querySelector('.week-bar-current');
        const secondary=button.querySelector('.week-bar-saved');
        primary.style.height=(current[i]||0)/high*100+'%';
        secondary.hidden=!baseline;
        secondary.style.height=(saved[i]||0)/high*100+'%';
        button.dataset.invalid=String(!result.days[i].ok);
        button.setAttribute('aria-label',names[i]+label+' '+fmt(current[i],amount)+(baseline?'，对照 '+fmt(saved[i],amount):''));
      });
      for(const button of section.querySelectorAll('[data-week-metric]')){
        button.setAttribute('aria-pressed',String(button.dataset.weekMetric===metric));
      }
      showReading();
    }
    function emitPowers(){
      if(result) document.dispatchEvent(new CustomEvent('atlas:week-powers',{detail:result.days.map(day=>day.power)}));
    }
    document.addEventListener('atlas:request-week-powers',emitPowers);
    function recalc(){
      const config=readPlan();
      result=WEEK_ENGINE.compute(config,datasets);
      emitPowers();
      let failed=0;
      for(let i=0;i<7;i++){
        const d=result.days[i],p='d'+(i+1)+'-',cfg=config.days[i];
        const custom=cfg.gain!==null||cfg.score!==null||cfg.type!==null;
        el(p+'edit').textContent=custom?'已自定义':'单日设置';
        const bonuses=[];
        if(cfg.incense!=='none')bonuses.push(optionText(el(p+'incense').selectedOptions[0]));
        if(cfg.event>1)bonuses.push('活动 ×'+cfg.event);
        el(p+'bonus').textContent=bonuses.join('，');
        el(p+'energy').textContent=fmt(d.energy,integer);el(p+'power').textContent=fmt(d.power,integer);
        for(const [k] of measures)el(p+k).textContent=d.ok?fmt(d[k],amount):'—';
        const issue=el(p+'error');issue.hidden=d.ok;issue.textContent=d.ok?'':d.error||'请检查本日输入。';
        el(p+'row').dataset.interpolated=String(Boolean(d.interpolated));
        el(p+'row').dataset.ok=String(Boolean(d.ok));
        if(!d.ok)failed++;
      }
      for(const [k] of measures){
        const total=result.totals?.[k],compare=el('compare-'+k);
        el('total-'+k).textContent=fmt(total,amount);
        compare.hidden=!baseline;
        if(baseline){
          const reference=baseline.result.totals[k];
          compare.textContent='对照 '+fmt(reference,amount)+'　'+deltaText(total,reference);
          compare.dataset.direction=total>reference?'up':total<reference?'down':'same';
        }
      }
      el('pin').disabled=!result.totals;
      el('pin').hidden=Boolean(baseline);
      el('clear').hidden=el('swap').hidden=el('baseline').hidden=!baseline;
      el('swap').textContent=result.totals?'交换方案':'恢复对照';
      el('baseline').textContent=baseline?'对照方案　'+baseline.label:'';
      el('status').textContent=failed?'有 '+failed+' 天暂时无法估算，请查看对应日期的提示。':!result.totals?'一周收益超过可精确显示的数值范围，请检查倍率设置。':'';
      drawTrend();
    }
    function update(){
      recalc();
      save();
    }
    el('pin').addEventListener('click',()=>{
      if(!result.totals)return;
      baseline=snapshot(result);
      update();
      el('swap').focus({preventScroll:true});
    });
    el('swap').addEventListener('click',()=>{
      if(!baseline)return;
      const next=baseline.values;
      if(result.totals)baseline=snapshot(result);
      apply(next);
      update();
    });
    el('clear').addEventListener('click',()=>{
      baseline=null;
      update();
      el('pin').focus({preventScroll:true});
    });
    for(const button of section.querySelectorAll('[data-week-metric]')){
      button.addEventListener('click',()=>{
        metric=button.dataset.weekMetric;
        drawTrend();
        save();
      });
    }
    el('days').addEventListener('click',e=>{
      const b=e.target.closest('button.week-edit');if(!b)return;
      const panel=document.getElementById(b.getAttribute('aria-controls')),opening=panel.hidden;
      panel.hidden=!opening;b.setAttribute('aria-expanded',String(opening));
    });
    const editField=e=>{if(!e.target.closest('#hunt,#week-moon,.week-moon-picker'))update();};
    section.addEventListener('input',editField);
    section.addEventListener('change',editField);
    load();
    drawMoon();
    recalc();
    let lastDay=gameDate();
    function checkGameDay(){
      if(document.hidden)return;
      const today=gameDate();
      if(today===lastDay)return;
      lastDay=today;
      if(followToday)goToDate(today,true);
      else drawMoon();
    }
    document.addEventListener('atlas:camp-day',checkGameDay);
    document.addEventListener('visibilitychange',checkGameDay);
    window.addEventListener('pageshow',checkGameDay);
    setInterval(checkGameDay,60000);
  }
  if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',init);else init();
})();
