/* Pure calculation for one nightly sleep session per day. The seven daily
   whole-number results are the addends in the displayed weekly total. */
const WEEK_ENGINE = (() => {
  'use strict';
  const metricKeys=['shards','research','combined'];
  const types=new Set(['balanced','dozing','snoozing','slumbering']);
  const incenseKeys=new Set(['none','luck','focus','both']);
  const whole=x=>Number.isSafeInteger(x)&&x>=0;
  const validScore=x=>Number.isInteger(x)&&x>=1&&x<=100;
  const dateNames=['周一','周二','周三','周四','周五','周六','周日'];
  const safeWhole=BigInt(Number.MAX_SAFE_INTEGER);
  // In the supplied CSV, every source value has at most two decimal places.
  function cents(x){
    if(!Number.isFinite(x)||x<0)throw Error('原始收益数据不完整。');
    const s=x.toFixed(2);
    if(Number(s)!==x||s.includes('e'))throw Error('原始收益精度异常。');
    return BigInt(s.replace('.',''));
  }
  // Capture decimal event factors including e notation, e.g. 1.25 = 125/100.
  function ratio(x){
    const [digits,exp]=String(x).toLowerCase().split('e');
    const [a,b='']=digits.split('.');
    const power=(exp===undefined?0:Number(exp))-b.length;
    if(power>=0)return [BigInt(a+b)*10n**BigInt(power),1n];
    return [BigInt(a+b),10n**BigInt(-power)];
  }
  function halfUp(n,d){return (n*2n+d)/(2n*d);}
  // Return a common interpolation denominator and the three weighted sums
  // in cents. BigInt avoids half-cent drift even when bonus factors stack.
  function lookup(ds,col,power){
    const rows=ds?.shards;
    if(!Array.isArray(rows)||!rows.length)throw Error('暂缺该睡眠特征的数据。');
    const min=rows[0][0]*100,max=rows[rows.length-1][0]*100;
    if(power<min||power>max)throw Error('睡意之力超出该睡眠特征的数据范围（'+min.toLocaleString('zh-CN')+' 至 '+max.toLocaleString('zh-CN')+'）。');
    let l=0,r=rows.length-1;
    while(l<r){const m=(l+r)>>1;if(rows[m][0]*100<power)l=m+1;else r=m;}
    const hi=l,lo=rows[hi][0]*100===power?hi:hi-1;
    const d=lo===hi?1n:BigInt((rows[hi][0]-rows[lo][0])*100);
    const t=lo===hi?0n:BigInt(power-rows[lo][0]*100);
    const weighted={};
    for(const key of metricKeys){
      const a=ds[key]?.[lo],z=ds[key]?.[hi];
      if(a?.[0]!==rows[lo][0]||z?.[0]!==rows[hi][0])throw Error('三项指标的采样点未对齐。');
      weighted[key]=cents(a[col])*(d-t)+cents(z[col])*t;
    }
    return {d,weighted,interpolated:lo!==hi};
  }
  function night(datasets,type,island,p,day){
    if(!Number.isInteger(island)||island<1||island>8)throw Error('请选择一个有效的研究岛屿。');
    if(!types.has(type)||!datasets?.[type])throw Error('请选择已有数据的睡眠特征。');
    if(!incenseKeys.has(day.incense))throw Error('请选择有效的熏香组合。');
    if(!Number.isFinite(day.event)||day.event<1)throw Error('碎片活动倍率须为不小于 1 的数值。');
    const {d,weighted:w,interpolated}=lookup(datasets[type],island,p);
    const [factor,den]=ratio(day.event);
    const luck=day.incense==='luck'||day.incense==='both'?2n:1n;
    const focus=day.incense==='focus'||day.incense==='both'?2n:1n;
    const sd=factor*luck;
    const results={
      shards:halfUp(w.shards*sd,100n*d*den),
      research:halfUp(w.research*focus,100n*d),
      combined:halfUp(w.combined*den+w.shards*(sd-den)+w.research*(focus-1n)*den,100n*d*den)
    };
    if(metricKeys.some(key=>results[key]>safeWhole))throw Error('奖励倍率过大，无法精确显示收益。');
    return {interpolated,...results};
  }
  function compute(config,datasets){
    const cfg=config??{},days=[];
    let energy=whole(cfg.initial)?cfg.initial:null;
    let energyError=energy===null?'周一起始能量须为非负整数。':null;
    let sum={shards:0n,research:0n,combined:0n};
    for(let i=0;i<7;i++){
      const day=cfg.days?.[i]??{},gain=day.gain??cfg.dailyGain,score=day.score??cfg.score,type=day.type??cfg.type;
      const row={ok:false,error:null,energy:null,power:null,interpolated:false,shards:null,research:null,combined:null};
      if(energy!==null) {
        if(!whole(gain)){
          energy=null;energyError=dateNames[i]+'的能量增量须为非负整数。';
        }else if(!whole(energy+gain)){
          energy=null;energyError=dateNames[i]+'的累计能量过大，无法精确表示。';
        }else energy+=gain;
      }
      row.energy=energy;
      try {
        if(energyError)throw Error(energyError);
        if(!validScore(score))throw Error('睡眠分数须为 1 至 100 的整数。');
        const p=energy*score;
        if(!whole(p))throw Error('睡意之力过大，无法精确表示。');
        row.power=p;
        const results=night(datasets,type,cfg.island,p,day);
        for(const key of metricKeys){
          row[key]=Number(results[key]);
          if(sum)sum[key]+=results[key];
        }
        row.interpolated=results.interpolated;row.ok=true;
      }catch(e){row.error=e.message;sum=null;}
      days.push(row);
    }
    const totals=sum && metricKeys.every(k=>sum[k]<=safeWhole)
      ? Object.fromEntries(metricKeys.map(k=>[k,Number(sum[k])])) : null;
    return {days,totals};
  }
  return Object.freeze({compute,night});
})();

