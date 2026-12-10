(() => {
  'use strict';
  const number = new Intl.NumberFormat('zh-CN', {maximumFractionDigits:0});
  const amount = new Intl.NumberFormat('zh-CN',{minimumFractionDigits:0,maximumFractionDigits:0});
  const keys = ['shards','research','combined'];
  function parseNatural(text) {
    const n = text.normalize('NFKC').trim();
    if (!/^(?:\d+|\d{1,3}(?:,\d{3})+)$/.test(n)) return null;
    const v = Number(n.replaceAll(',',''));
    return Number.isSafeInteger(v) ? v : null;
  }
  // Compare integer power, including boundaries, before interpolation.
  function bounds(rows,power) {
    if(power < rows[0][0]*100 || power > rows.at(-1)[0]*100) return null;
    let l=0,h=rows.length-1;
    while(l<h){const m=(l+h)>>1;if(rows[m][0]*100<power)l=m+1;else h=m;}
    const hi=l,lo=(rows[hi][0]*100===power ? hi : hi-1);
    return {lo,hi,t:lo===hi?0:(power-rows[lo][0]*100)/((rows[hi][0]-rows[lo][0])*100)};
  }
  function init(){
    const el=id=>document.getElementById('finder-'+id),form=el('form');
    if(!form)return;
    const sets={
      balanced:{shards:DATA,research:RESEARCH,combined:COMBINED},
      dozing:DOZING,snoozing:SNOOZING,slumbering:SLUMBERING
    };
    function paint(){
      const strength=el('strength'),score=el('score');
      const s=parseNatural(strength.value),n=parseNatural(score.value);
      const scoreValid=n!==null && n>=1 && n<=100;
      strength.setAttribute('aria-invalid',String(s===null));
      score.setAttribute('aria-invalid',String(!scoreValid));
      let label,detail,status='ok';
      const update=(key,value)=>{el(key).textContent=value;};
      const clear=()=>keys.forEach(k=>update(k,'—'));
      const set=sets[el('type').value];
      if(s===null || !scoreValid || !Number.isSafeInteger(s*n)) {
        clear();update('power','—');update('equiv','—');
        status='invalid';label='请检查输入';
        detail=s===null?'请输入非负整数卡比兽能量，例如 1,000,000。':!scoreValid?'睡眠分数须为 1 至 100 的整数。':'输入的能量过大，无法准确计算睡意之力。';
      }else{
        const power=s*n, col=Number(el('island').value),rows=set.shards,b=bounds(rows,power);
        update('power',number.format(power));update('equiv',number.format(power/100));
        if(!b){
          clear();status='invalid';label='超出数据范围';
          detail='该睡眠特征的睡意之力范围为 '+number.format(rows[0][0]*100)+' 至 '+number.format(rows.at(-1)[0]*100)+'，当前数值无法估算。';
        }else{
          for(const k of keys){
            const a=set[k][b.lo][col],z=set[k][b.hi][col];
            // Source values are recorded to hundredths. Round once after weighting them by integer drowsy power.
            const loP=rows[b.lo][0]*100, hiP=rows[b.hi][0]*100;
            const span=BigInt(hiP-loP || 1), delta=BigInt(power-loP);
            const ac=BigInt(Math.round(a*100)), zc=BigInt(Math.round(z*100));
            const sum=ac*span+(zc-ac)*delta;
            update(k,amount.format((sum+50n*span)/(100n*span)));
          }
          const lo=number.format(rows[b.lo][0]*100),hi=number.format(rows[b.hi][0]*100);
          label=b.lo===b.hi?'原始采样值':'区间估算';
          detail=b.lo===b.hi?'当前睡意之力命中采样点，三项期望收益均取自原始数据。':'三项期望收益按睡意之力 '+lo+' 与 '+hi+' 两个采样点之间的距离做线性估算。';
        }
      }
      if(scoreValid && s!==null && n!==100 && status==='ok')detail+=' 当前按相同睡意之力匹配 100 分导出数据。';
      update('badge',label);update('detail',detail);
      el('badge').dataset.status=status;el('detail').dataset.status=status;
    }
    function sync(e){
      const key=e.detail;
      if(Object.hasOwn(sets,key) && el('type').value!==key){el('type').value=key;paint();}
    }
    form.addEventListener('submit',e=>{e.preventDefault();paint();});
    el('strength').addEventListener('input',paint);el('score').addEventListener('input',paint);
    el('strength').addEventListener('blur',()=>{const n=parseNatural(el('strength').value);if(n!==null)el('strength').value=number.format(n);});
    el('island').addEventListener('change',paint);
    el('type').addEventListener('change',()=>{paint();window.setAtlasChartType?.(el('type').value);});
    document.addEventListener('atlas:chart-type',sync);
    paint();
  }
  if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',init,{once:true});else init();
})();


