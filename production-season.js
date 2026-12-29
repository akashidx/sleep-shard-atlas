// One temporary preview for the production tools. Never write event bonuses to a build.
(function (w) {
  'use strict';
  const doc=typeof document==='undefined'?null:document;
  const current=()=>w.AtlasSeason?.at()?.week||0;
  const controls=new Set();
  const change='atlas:production-season';
  let actual=0, week=0, preview=null;

  function paint(bar){
    bar.hidden=!actual;
    if(!actual)return;
    bar.querySelector('strong').textContent=actual===1?'新年 2027 · 本周为第 1 周':'新年 2027 · 本周为第 2 周';
    const compact=bar.querySelector('.ps-summary')
    if(compact){
      compact.querySelector('b').textContent=bar.querySelector('strong').textContent
      compact.querySelector('em').textContent=['常规','第 1 周 · 技能','第 2 周 · 料理'][week]
      compact.classList.toggle('is-event',!!week)
    }
    for(const button of bar.querySelectorAll('button[value]')){
      button.setAttribute('aria-pressed',String(+button.value===week));
    }
    bar.querySelector('span').textContent=week===1?
      '主技能发动率 ×1.25，发动等级 +1（不超过上限）。替代手动技能倍率，SP 不变。':week===2?
      '料理能量 ×1.25，大成功 ×2.5，周日大成功 ×3.75。替代手动料理倍率。':
      '选一周同步试算评级、排行、队伍和料理。跨周后恢复常规。';
  }
  function select(next){
    actual=current();
    const previous=week;
    week=actual&&[1,2].includes(next)?next:0;
    preview=week?w.AtlasSeason.at(week===1?'2026-12-28':'2027-01-04'):null;
    for(const bar of controls)paint(bar);
    if(previous!==week&&doc)doc.dispatchEvent(new CustomEvent(change));
  }
  function sync(){
    if(actual!==current())select(0);
  }
  function mount(anchor){
    if(!anchor||anchor.nextElementSibling?.classList.contains('production-season'))return;
    sync();
    const bar=doc.createElement('div');
    bar.className='production-season';
    bar.innerHTML='<strong></strong><div role="group" aria-label="活动试算">'+
      '<button type="button" value="0">常规</button><button type="button" value="1">第 1 周 · 技能</button>'+
      '<button type="button" value="2">第 2 周 · 料理</button></div><span role="status"></span>';
    const summary=doc.createElement('button')
    summary.type='button';summary.className='ps-summary'
    summary.setAttribute('aria-expanded','false')
    summary.innerHTML='<b></b><em></em><svg aria-hidden="true" width="15" height="15" viewBox="0 0 20 20" fill="none" stroke="currentColor" stroke-linecap="round" stroke-linejoin="round" stroke-width="1.8"><path d="m5 7.5 5 5 5-5"/></svg>'
    bar.append(summary)
    summary.addEventListener('click',()=>{
      summary.setAttribute('aria-expanded',String(bar.classList.toggle('ps-open')))
    })
    bar.addEventListener('click',e=>{if(e.target.matches('button[value]'))select(+e.target.value)});
    controls.add(bar);
    paint(bar);
    anchor.after(bar);
  }

  // Keep the original numeric setting available when leaving either the trial or the preview.
  function dishField(field){
    if(!field)return;
    if(week===2){
      if(!field.disabled)field.dataset.manualDish=field.value;
      field.value=preview.dish;
      field.disabled=true;
    }else if('manualDish' in field.dataset){
      field.value=field.dataset.manualDish;
      field.disabled=false;
      delete field.dataset.manualDish;
    }
  }

  w.AtlasProductionEvent={
    mount,select,sync,dishField,
    get skills(){return week===1},
    get cooking(){return week===2},
    get dish(){return preview?.dish||1},
    meals:c=>week===2?{...c,mult:preview.dish}:c
  };
  doc?.addEventListener('atlas:camp-day',sync);
  w.addEventListener?.('pageshow',sync);
})(typeof window==='undefined'?globalThis:window);
