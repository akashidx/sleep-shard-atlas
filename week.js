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
    const factors=options(['1','1.5','2','2.5','3','4'].map(v=>[v,v+' 倍']).concat([['custom','自定义']]));
    const header='<div class="week-headrow" aria-hidden="true"><span>日期</span><span>睡前能量</span><span>使用熏香</span><span>活动碎片倍率</span>'+measures.map(m=>'<span class="week-headnum">'+m[1]+'</span>').join('')+'</div>';
    el('days').innerHTML=header+names.map((day,i)=>{
      const prefix='week-d'+(i+1)+'-';
      return '<article class="week-row" id="'+prefix+'row" aria-labelledby="'+prefix+'name">'+
        '<div class="week-day"><h4 id="'+prefix+'name">'+day+'</h4><button id="'+prefix+'edit" class="week-edit" type="button" aria-label="'+day+'单日设置" aria-controls="'+prefix+'extra" aria-expanded="false">单日设置</button></div>'+
        '<div class="week-energy"><span class="week-col-label">睡前能量</span><strong id="'+prefix+'energy">—</strong><small>睡意之力 <span id="'+prefix+'power">—</span></small></div>'+
        '<label><span class="week-col-label">使用熏香</span><select aria-label="'+day+'使用熏香" id="'+prefix+'incense">'+options(incense)+'</select></label>'+
        '<div class="week-event"><label><span class="week-col-label">活动碎片倍率</span><select aria-label="'+day+'活动碎片倍率" id="'+prefix+'event">'+factors+'</select></label>'+
        '<label id="'+prefix+'custom-wrap" hidden><span class="week-custom-title">自定义倍率</span><span class="week-multi"><input aria-label="'+day+'自定义活动碎片倍率" id="'+prefix+'custom" type="number" min="1" step="any" inputmode="decimal" value="1" disabled required></span></label></div>'+
        measures.map(([k,t])=>'<div class="week-num"><span class="week-col-label">'+t+'</span><b id="'+prefix+k+'" aria-label="'+day+t+'">—</b></div>').join('')+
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
    function eventFactor(p){
      const value=el(p+'event').value,custom=value==='custom',input=el(p+'custom');
      el(p+'custom-wrap').hidden=!custom;
      input.disabled=!custom;
      return custom?numeric(p+'custom'):Number(value);
    }
    function recalc(){
      const config={island:Number(el('island').value),initial:numeric('initial'),dailyGain:numeric('gain'),score:numeric('score'),type:el('type').value,
        days:names.map((_,i)=>{const p='d'+(i+1)+'-';return {gain:numeric(p+'gain',true),score:numeric(p+'score',true),type:el(p+'type').value||null,incense:el(p+'incense').value,event:eventFactor(p)};})
      };
      if(typeof WEEK_ENGINE==='undefined'||typeof WEEK_ENGINE.compute!=='function'){
        el('status').textContent='预测模块未加载，请刷新页面重试。';return;
      }
      const result=WEEK_ENGINE.compute(config,datasets);
      let failed=0;
      for(let i=0;i<7;i++){
        const d=result.days[i],p='d'+(i+1)+'-',cfg=config.days[i];
        el(p+'edit').textContent=cfg.gain!==null||cfg.score!==null||cfg.type!==null?'已自定义':'单日设置';
        el(p+'energy').textContent=fmt(d.energy,integer);el(p+'power').textContent=fmt(d.power,integer);
        for(const [k] of measures)el(p+k).textContent=d.ok?fmt(d[k],amount):'—';
        const issue=el(p+'error');issue.hidden=d.ok;issue.textContent=d.ok?'':d.error||'请检查本日输入。';
        el(p+'row').dataset.interpolated=String(Boolean(d.interpolated));
        el(p+'row').dataset.ok=String(Boolean(d.ok));
        if(!d.ok)failed++;
      }
      for(const [k] of measures)el('total-'+k).textContent=fmt(result.totals?.[k],amount);
      el('status').textContent=failed?'有 '+failed+' 天暂时无法估算，请查看对应日期的提示。':!result.totals?'一周收益超过可精确显示的数值范围，请检查倍率设置。':'';
    }
    el('days').addEventListener('click',e=>{
      const b=e.target.closest('button.week-edit');if(!b)return;
      const panel=document.getElementById(b.getAttribute('aria-controls')),opening=panel.hidden;
      panel.hidden=!opening;b.setAttribute('aria-expanded',String(opening));
    });
    section.addEventListener('input',recalc);
    section.addEventListener('change',recalc);
    recalc();
  }
  if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',init);else init();
})();
