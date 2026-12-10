(() => {
  'use strict';
  const byId = id => document.getElementById(id);
  const names = ['萌绿之岛', '天青沙滩', '灰褐洞窟', '白花雪原', '宝蓝湖畔', '黄金旧发电厂', '琥褐溪谷', '萌绿之岛 EX'];
  const colors = ['#239975', '#218fb8', '#d47842', '#657fb9', '#8b66c7', '#967116', '#bc4d70', '#246757'];
  const icons = [
    '<path d="M3 17c3-2 5-3 9-3s7 1 9 3M9 15V9m-3 .4c1-3 2-4 3-5 2 1 3 3 4 5Zm8 5V11m-2 .4 2-4 3 4Z"/>',
    '<path d="M3 17c2-2 4 2 6 0s4 2 6 0 4 2 6 0M8 14c2-3 3-6 3-8m-5 2c1-3 4-3 5-2 0-2 3-3 5-2m-5 2c3-1 6 1 6 3M4 14c4-2 8-2 12 0"/>',
    '<path d="m3 17 2-5 4-2 2-5 6 1 4 11Zm6 0 1-4 3-3 3 2 1 5m-6-9 2 1"/>',
    '<path d="m2 17 6-8 3 4 5-8 6 12ZM5.5 12.4 8 13l1-1 2 1m2.2-3.6 2.5 1.3 1.6-1.3 1.7 1.2"/>',
    '<path d="m2 13 4-5 3 4 4-7 6 8M5 15h13m-15 3h9m4 0h5m-9-7 2 1 2-1"/>',
    '<path d="M3 18V9h3l1 3 4-3v3l5-3v9Zm12-6 1-7h3l1 13h-4M5 15h2m3 0h2m5-12 2-1"/>',
    '<path d="M2 8h6l-2 4 3 3H3m19-8h-6l1 4-4 4h7m-9-4 2 2-3 3 1 2-4 2m-3-9h2m12-3h2"/>'
    ,'<path d="m3 18 4-8 3 4 3-10 8 14ZM7 20h12m-8-9 2 2 2-2"/>' 
  ];
  const int = new Intl.NumberFormat('zh-CN', {maximumFractionDigits:0});
  const fixed = int;
  const short = value => {
    if (value >= 100000000 && value % 100000000 === 0) return int.format(value / 100000000) + '亿';
    if (value >= 100000000 && value % 10000 === 0) return Math.floor(value / 100000000) + '亿' + (value % 100000000 / 10000) + '万';
    if (value >= 10000 && value % 10000 === 0) return int.format(value / 10000) + '万';
    return int.format(value);
  };
  const glyph = i => '<svg viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round">' + icons[i] + '</svg>';
  const S = 'http://www.w3.org/2000/svg';
  function svg(tag, attrs, parent, content) {
    const el = document.createElementNS(S,tag);
    for (const [k,v] of Object.entries(attrs)) el.setAttribute(k,String(v));
    if (content != null) el.textContent = content;
    parent?.append(el);
    return el;
  }
  function nice(n) {
    const power = 10 ** Math.floor(Math.log10(n || 1));
    const m = n / power;
    return ([1,2,2.5,5,10].find(x=>x >= m - 1e-9) || 10)*power;
  }
  const css=document.createElement('style');
  css.textContent = `
  #chart{position:relative;width:100%;min-width:0;touch-action:pan-y;outline-offset:2px}
  #chart:focus-visible {outline:2px solid #8172bd;border-radius:6px}
  #chart svg.atlas-plot{display:block;width:100%;background:transparent;overflow:visible;cursor:crosshair;user-select:none}
  .atlas-plot text{font-family:inherit;font-size:12px;fill:#666d80;font-variant-numeric:tabular-nums}
  .atlas-plot .atlas-axis-label{fill:#5f6377;font-size:13px;font-weight:600}
  #legend{display:flex;flex-wrap:wrap;gap:8px 16px;align-items:center}
  .atlas-legend{display:inline-flex;align-items:center;gap:6px;color:#44485c;font-size:13px;white-space:nowrap}
  .atlas-key{width:18px;height:3px;background:var(--isle);border-radius:2px;display:inline-block;position:relative}
  .atlas-key:after{content:"";position:absolute;left:7px;top:-1px;width:5px;height:5px;border-radius:50%;background:var(--isle)}
  #readout{display:flex;flex-direction:column}
  .atlas-isle{display:grid;grid-template-columns:26px minmax(0,1fr) auto;gap:7px;align-items:center;padding:4px 0;border-bottom:1px solid rgba(57,55,86,.09);font-size:14px;line-height:1.35}
  .atlas-isle:last-child{border-bottom:0}
  .atlas-icon{width:26px;height:26px;border-radius:7px;color:var(--isle);background:var(--pale);display:grid;place-items:center}
  .atlas-icon svg{width:21px;height:21px}
  .atlas-islename{font-weight:550;display:flex;gap:5px;align-items:center;flex-wrap:wrap;color:#34374a}
  .atlas-lead{font-size:11px;font-weight:650;color:#69512e;background:#f6eacc;border-radius:4px;padding:2px 5px;white-space:nowrap;line-height:1.3}
  .atlas-isle b{font-variant-numeric:tabular-nums;color:#23293e;font-size:16px;letter-spacing:-.025em}
  .atlas-isle [hidden],#chartpane[hidden],#tablepane[hidden]{display:none!important}
  #tablewrap{overflow:auto;max-height:32rem;max-width:100%;isolation:isolate;overscroll-behavior:contain;scrollbar-color:#bfc3d5 #f5f5f9}
  .atlas-table{border-collapse:separate;border-spacing:0;width:100%;font-size:14px;white-space:nowrap;font-variant-numeric:tabular-nums;color:#363c50}
  .atlas-table th,.atlas-table td{text-align:right;padding:12px 14px;border-bottom:1px solid #ececf3}
  .atlas-table th:first-child,.atlas-table td:first-child{text-align:left;position:sticky;left:0;background:white}
  .atlas-table th{font-size:13px;font-weight:650;background:#f7f7fb;position:sticky;top:0;z-index:2}
  .atlas-table th:first-child{z-index:3;background:#f7f7fb}
  .atlas-table tbody tr{cursor:pointer}
  .atlas-table tbody tr:hover td,.atlas-table tr.atlas-active td,.atlas-table tr:focus-within td{background:#f0edf9}
  .atlas-table .atlas-power-btn{display:block;font:inherit;background:none;color:#54458d;border:0;text-align:left;padding:0;font-weight:650;cursor:pointer}
  .atlas-table .atlas-tkey{width:7px;height:7px;background:var(--isle);display:inline-block;margin-right:5px;border-radius:50%;vertical-align:1px}
  @media(max-width:720px){#chartpane .visual{display:contents}#legend{grid-row:1}#chart{grid-row:2}#chartpane .compare{grid-row:3}#chartpane .hint{grid-row:4;margin:0}#chartpane{row-gap:8px}#legend{gap:7px 12px}.atlas-legend{font-size:12px}.atlas-plot text{font-size:11px}.atlas-isle{padding:5px 0}}
  `;
  document.head.append(css);
  function start(){
    const chart=byId('chart'), readout=byId('readout'), legend=byId('legend'), table=byId('tablewrap');
    if (!chart||!readout||!legend||!table) return;
    chart.tabIndex=0; chart.setAttribute('role','slider');
    legend.innerHTML=names.map((n,i)=>'<span class="atlas-legend" style="--isle:'+colors[i]+'"><span class="atlas-key"></span>'+n+'</span>').join('');
    readout.innerHTML=names.map((n,i)=>'<div class="atlas-isle" style="--isle:'+colors[i]+';--pale:'+colors[i]+'17"><span class="atlas-icon">'+glyph(i)+'</span><span class="atlas-islename">'+n+'<small class="atlas-lead" hidden>最高</small></span><b></b></div>').join('');
    const metrics={shards:{label:'梦之碎片'},combined:{label:'梦之碎片（+研究 EXP）'},research:{label:'研究 EXP'}};
    const sets={
      balanced:{shards:typeof DATA==='undefined'?null:DATA,combined:typeof COMBINED==='undefined'?null:COMBINED,research:typeof RESEARCH==='undefined'?null:RESEARCH},
      dozing:typeof DOZING==='undefined'?{}:{...DOZING},
      ...(typeof SNOOZING==='undefined'?{}:{snoozing:{...SNOOZING}}),
      ...(typeof SLUMBERING==='undefined'?{}:{slumbering:{...SLUMBERING}})
    };
    const typeNames={balanced:'没有特征',dozing:'浅浅入眠',snoozing:'安然入眠',slumbering:'深深入眠'};
    let chartType=sets.dozing.shards?'dozing':'balanced',metric='shards',rows=[],idx=0, activeTable=null, axis, plotInfo, resizeId=0;
    function showTable(show){
      byId('chartpane').hidden=show;byId('tablepane').hidden=!show;
      for(const [id,active] of [['charttab',!show],['tabletab',show]]){
        const tab=byId(id);tab.setAttribute('aria-selected',String(active));tab.classList.toggle('active',active);tab.dataset.active=String(active);
      }
      if(!show) draw();
    }
    byId('charttab').addEventListener('click',()=>showTable(false));
    byId('tabletab').addEventListener('click',()=>showTable(true));
    function draw(){
      if(!rows.length||chart.clientWidth<25)return;
      const w=Math.floor(chart.clientWidth),mini=w<440;
      const focused=!!document.fullscreenElement||byId('explore')?.classList.contains('focuschart');
      const normal=mini?Math.max(350,Math.min(405,Math.round(w*.93))):w<690?Math.max(405,Math.round(w*.64)):Math.max(450,Math.min(535,Math.round(w*.58)));
      const available=(window.visualViewport?.height||window.innerHeight)-Math.max(0,chart.getBoundingClientRect().top)-51;
      const h=focused?Math.max(260,Math.floor(available)):normal;
      const l=mini?43:56,r=w-(mini?14:22),t=34,b=h-71;
      const low=rows[0][0],high=rows.at(-1)[0];
      const ymax=Math.max(1,...rows.map(r=>Math.max(...r.slice(1))));
      const ystep=nice(ymax/7), cap=Math.ceil(ymax/ystep)*ystep;
      const x=v=>l+(r-l)*(v-low)/(high-low||1), y=v=>b-(b-t)*v/cap;
      const root=svg('svg',{viewBox:'0 0 '+w+' '+h,class:'atlas-plot',height:h,'aria-hidden':'true'});
      chart.replaceChildren(root);
      svg('text',{x:l,y:15,class:'atlas-axis-label'},root,'期望'+metrics[metric].label);
      let grid=svg('g',{},root);
      for(let v=0;v<=cap+ystep/100;v+=ystep){
        svg('line',{x1:l,x2:r,y1:y(v),y2:y(v),stroke:v===0?'#bdc1d0':'#e6e7ef','stroke-dasharray':v===0?'none':'3 4'},grid);
        svg('text',{x:l-8,y:y(v)+4,'text-anchor':'end'},grid,short(v));
      }
      const n=mini?3:Math.min(7,Math.max(4,Math.floor((r-l)/78)));
      const xTicks=[low],step=nice((high-low)/n);
      const tickWidth=v=>Math.max(...[short(v*100),short(v)].map(s=>[...s].reduce((px,c)=>px+(/[\u3400-\u9fff]/.test(c)?13:7.5),0)));
      let previousRight=x(low)+tickWidth(low);
      if(high>low) {
        for(let v=(Math.floor(low/step)+1)*step;v<high;v+=step) {
          const half=tickWidth(v)/2;
          if(x(v)-half>=previousRight+8&&x(v)+half<=x(high)-tickWidth(high)-8){
            xTicks.push(v);previousRight=x(v)+half;
          }
        } xTicks.push(high);
      }
      xTicks.forEach((v,i)=>{
        if(i>0&&i<xTicks.length-1)svg('line',{x1:x(v),x2:x(v),y1:t,y2:b,stroke:'#efedf3','stroke-dasharray':'2 5'},grid);
        svg('line',{x1:x(v),x2:x(v),y1:b,y2:b+4,stroke:'#b7bccc'},grid);
        const align=i===xTicks.length-1&&xTicks.length>1?'end':i===0?'start':'middle';
        svg('text',{x:x(v),y:b+18,'text-anchor':align},grid,short(v*100));
        svg('text',{x:x(v),y:b+35,'text-anchor':align,style:'fill:#6c6382'},grid,short(v));
      });
      svg('text',{x:w/2,y:h-6,'text-anchor':'middle',class:'atlas-axis-label'},root,w<320?'上排 睡意之力 · 下排 能量（100分）':'上排为睡意之力 · 下排为卡比兽能量（100 分）');
      names.forEach((_,i)=>{
        const points=rows.map(d=>x(d[0]).toFixed(2)+','+y(d[i+1]).toFixed(2)).join(' ');
        svg('polyline',{points,fill:'none',stroke:colors[i],'stroke-width':i===7?3:(mini?2.3:2.65),'stroke-dasharray':i===7?'8 3':'none','stroke-linejoin':'round','stroke-linecap':'round'},root);
      });
      const line=svg('line',{y1:t,y2:b,stroke:'#706389','stroke-dasharray':'4 4','stroke-width':1.1},root);
      const dots=names.map((_,i)=>svg('circle',{r:3.8,fill:colors[i],stroke:'#fff','stroke-width':1.8},root));
      plotInfo={left:l,right:r,width:w,low,high};axis={line,dots,x,y};
      update(idx);
    }
    function update(i){
      if(!rows.length)return;
      idx=Math.max(0,Math.min(rows.length-1,i));
      const row=rows[idx],power=row[0]*100,peak=Math.max(...row.slice(1));
      byId('power').textContent=int.format(power);byId('energy').textContent=int.format(row[0]);
      [...readout.children].forEach((el,k)=>{
        el.querySelector('b').textContent=fixed.format(row[k+1]);
        el.querySelector('small').hidden=row[k+1]!==peak;
      });
      chart.setAttribute('aria-valuenow',idx);
      chart.setAttribute('aria-valuetext','睡意之力 '+int.format(power)+'，100 分时的卡比兽能量 '+int.format(row[0])+'，期望'+metrics[metric].label+'，'+names.map((n,k)=>n+' '+fixed.format(row[k+1])).join('，'));
      if(axis){
        const px=axis.x(row[0]);axis.line.setAttribute('x1',px);axis.line.setAttribute('x2',px);
        axis.dots.forEach((dot,k)=>{dot.setAttribute('cx',px);dot.setAttribute('cy',axis.y(row[k+1]));});
      }
      activeTable?.classList.remove('atlas-active');activeTable=table.querySelector('tr[data-index="'+idx+'"]');activeTable?.classList.add('atlas-active');
    }
    function closestIndex(data,q){
      let a=0,b=data.length-1;
      while(a<b){const m=(a+b)>>1;if(data[m][0]<q)a=m+1;else b=m;}
      if(a>0&&Math.abs(data[a-1][0]-q)<=Math.abs(data[a][0]-q))a--;
      return a;
    }
    function pick(e){
      if(!plotInfo||!rows.length)return;
      let {left,right,width,low,high}=plotInfo, box=chart.getBoundingClientRect();
      let q=low+((e.clientX-box.left)/box.width*width-left)/(right-left)*(high-low);
      const a=closestIndex(rows,q);
      if(a!==idx)update(a);
    }
    chart.addEventListener('pointerdown',pick);chart.addEventListener('pointermove',pick);
    chart.addEventListener('keydown',e=>{
      const next={ArrowLeft:idx-1,ArrowRight:idx+1,ArrowDown:idx-1,ArrowUp:idx+1,Home:0,End:rows.length-1,PageDown:idx-10,PageUp:idx+10}[e.key];
      if(next!=null){e.preventDefault();update(next);}
    });
    table.addEventListener('click',e=>{const tr=e.target.closest('tr[data-index]');if(tr){idx=+tr.dataset.index;showTable(false);chart.focus({preventScroll:true});}});
    function load(input,keep=false){
      if(!Array.isArray(input)||!input.length||!input.every((r,i)=>Array.isArray(r)&&r.length===names.length+1&&r.every(n=>Number.isFinite(n)&&n>=0)&&(!i||input[i-1][0]<r[0])))throw Error('无效的八岛数据');
      const keepTable=keep&&!byId('tablepane').hidden, oldScroll=[table.scrollLeft,table.scrollTop];
      const previousStrength=keep?rows[idx]?.[0]:null;
      rows=input;idx=previousStrength!=null?closestIndex(rows,previousStrength):Math.round((rows.length-1)*.34);axis=null;plotInfo=null;
      const label=metrics[metric].label;
      chart.setAttribute('aria-label',typeNames[chartType]+'。按左右方向键查看各睡意之力下八岛的'+label+'期望值');
      if(byId('metric-caption'))byId('metric-caption').textContent=label+'期望值';
      for(const key of Object.keys(metrics)){
        const btn=byId('metric-'+key);
        if(btn){btn.setAttribute('aria-pressed',String(key===metric));btn.classList.toggle('active',key===metric);btn.disabled=!sets[chartType][key];}
      }
      table.innerHTML='<table class="atlas-table" aria-label="'+typeNames[chartType]+'各睡意之力下八座岛屿的'+label+'期望值"><thead><tr><th scope="col">睡意之力</th><th scope="col">卡比兽能量（100分）</th>'+names.map((n,i)=>'<th scope="col"><i class="atlas-tkey" style="--isle:'+colors[i]+'"></i>'+n+'</th>').join('')+'</tr></thead><tbody>'+rows.map((r,i)=>'<tr data-index="'+i+'"><td><button class="atlas-power-btn" type="button" aria-label="在曲线中查看睡意之力 '+r[0]*100+'">'+int.format(r[0]*100)+'</button></td><td>'+int.format(r[0])+'</td>'+r.slice(1).map(v=>'<td>'+fixed.format(v)+'</td>').join('')+'</tr>').join('')+'</tbody></table>';
      chart.setAttribute('aria-valuemin',0);chart.setAttribute('aria-valuemax',rows.length-1);
      showTable(keepTable);update(idx);
      if(keepTable){table.scrollLeft=oldScroll[0];table.scrollTop=oldScroll[1];}
    }
    for(const key of Object.keys(metrics))byId('metric-'+key)?.addEventListener('click',()=>{
      if(key===metric||!sets[chartType][key])return;
      metric=key;load(sets[chartType][key],true);
    });
    const selector=byId('chart-type');
    function setChartType(type){
      if(!Object.hasOwn(sets,type)||!sets[type][metric]||type===chartType)return;
      chartType=type;
      if(selector)selector.value=type;
      load(sets[type][metric],true);
      document.dispatchEvent(new CustomEvent('atlas:chart-type',{detail:type}));
    }
    window.setAtlasChartType=setChartType;
    if(selector){selector.value=chartType;selector.addEventListener('change',()=>setChartType(selector.value));}
    window.setDreamAtlasRows=input=>{sets[chartType][metric]=input;load(input);};
    if(sets[chartType].shards)load(sets[chartType].shards);
    const onSize=()=>{cancelAnimationFrame(resizeId);resizeId=requestAnimationFrame(draw);};
    if(window.ResizeObserver)new ResizeObserver(onSize).observe(chart);
    window.addEventListener('resize',onSize);
    document.addEventListener('fullscreenchange',onSize);
    const explore=byId('explore');
    if(explore&&window.MutationObserver)new MutationObserver(onSize).observe(explore,{attributes:true,attributeFilter:['class']});
  }
  if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',start);else start();
})();
