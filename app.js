(() => {
  'use strict';
  const byId = id => document.getElementById(id);
  const names = ['萌绿之岛', '天青沙滩', '灰褐洞窟', '白花雪原', '宝蓝湖畔', '黄金旧发电厂', '琥褐溪谷', '萌绿之岛 EX'];
  const colors = ['#14875d', '#0693b0', '#bd5a2b', '#4565d7', '#9755ce', '#be8107', '#d54375', '#214f77'];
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
  const englishCompact=new Intl.NumberFormat('en',{notation:'compact',maximumFractionDigits:2});
  const short = value => {
    if(window.AtlasLocale?.lang==='en')return englishCompact.format(value);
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
  function start(){
    const chart=byId('chart'), readout=byId('readout'), legend=byId('legend'), table=byId('tablewrap');
    if (!chart||!readout||!legend||!table) return;
    chart.tabIndex=0; chart.setAttribute('role','slider');
    const energyLabel=byId('energy').previousElementSibling;
    if(energyLabel)energyLabel.textContent='100 分等效能量';
    const hidden=new Set();
    legend.setAttribute('role','group');
    legend.innerHTML=names.map((n,i)=>'<button class="atlas-legend" type="button" aria-pressed="true" aria-controls="chart readout" style="--isle:'+colors[i]+'"><span class="atlas-key"></span>'+n+'</button>').join('');
    const restore=document.createElement('button');
    restore.className='curve-reset';
    restore.type='button';
    restore.hidden=true;
    restore.textContent='显示全部';
    byId('chartpane').querySelector('.readtitle').append(restore);
    function refreshLegend(){
      [...legend.children].forEach((btn,k)=>{
        btn.setAttribute('aria-pressed',String(!hidden.has(k)));
        const last=!hidden.has(k)&&hidden.size===names.length-1;
        btn.setAttribute('aria-disabled',String(last));
        btn.title=last?'请至少保留一座岛屿':(hidden.has(k)?'显示':'隐藏')+names[k];
      });
      restore.hidden=!hidden.size;
      draw();
    }
    legend.addEventListener('click',e=>{
      const target=e.target.closest('button');
      if(!target||target.getAttribute('aria-disabled')==='true')return;
      const k=[...legend.children].indexOf(target);
      if(!hidden.delete(k))hidden.add(k);
      refreshLegend();
    });
    restore.addEventListener('click',()=>{
      hidden.clear();
      refreshLegend();
      chart.focus({preventScroll:true});
    });
    readout.innerHTML=names.map((n,i)=>'<div class="atlas-isle" style="--isle:'+colors[i]+';--pale:'+colors[i]+'17"><span class="atlas-icon">'+glyph(i)+'</span><span class="atlas-islename">'+n+'<small class="atlas-lead" hidden>最高</small></span><b></b></div>').join('');
    const metrics={shards:{label:'梦之碎片'},combined:{label:'碎片 ＋ 研究 EXP'},research:{label:'研究 EXP'}};
    const sets={
      balanced:{shards:typeof DATA==='undefined'?null:DATA,combined:typeof COMBINED==='undefined'?null:COMBINED,research:typeof RESEARCH==='undefined'?null:RESEARCH},
      dozing:typeof DOZING==='undefined'?{}:{...DOZING},
      ...(typeof SNOOZING==='undefined'?{}:{snoozing:{...SNOOZING}}),
      ...(typeof SLUMBERING==='undefined'?{}:{slumbering:{...SLUMBERING}})
    };
    const typeNames={balanced:'没有特征',dozing:'浅浅入眠',snoozing:'安然入眠',slumbering:'深深入眠'};
    let chartType=sets.dozing.shards?'dozing':'balanced',metric='shards',rows=[],idx=0, activeTable=null, axis, plotInfo, resizeId=0;
    const switcher=byId('charttab').parentElement;
    switcher.setAttribute('role','tablist');
    for(const key of ['chart','table']){
      byId(key+'tab').setAttribute('role','tab');
      byId(key+'pane').setAttribute('role','tabpanel');
      byId(key+'pane').setAttribute('aria-labelledby',key+'tab');
    }
    switcher.addEventListener('keydown',e=>{
      if(!['ArrowLeft','ArrowRight','Home','End'].includes(e.key))return;
      e.preventDefault();
      const show=e.key==='End'||(e.key!=='Home'&&byId('tablepane').hidden);
      byId(show?'tabletab':'charttab').focus();
      showTable(show);
    });
    function showTable(show){
      byId('chartpane').hidden=show;byId('tablepane').hidden=!show;
      for(const [id,active] of [['charttab',!show],['tabletab',show]]){
        const tab=byId(id);tab.setAttribute('aria-selected',String(active));tab.tabIndex=active?0:-1;tab.classList.toggle('active',active);tab.dataset.active=String(active);
      }
      if(!show)draw();
      else if(activeTable){
        const bounds=activeTable.getBoundingClientRect(), pane=table.getBoundingClientRect();
        if(bounds.top<pane.top+46||bounds.bottom>pane.bottom)table.scrollTop+=bounds.top-pane.top-pane.height/2;
      }
    }
    byId('charttab').addEventListener('click',()=>showTable(false));
    byId('tabletab').addEventListener('click',()=>showTable(true));
    function draw(){
      if(!rows.length||chart.clientWidth<25)return;
      const w=Math.floor(chart.clientWidth),mini=w<440;
      const focused=!!document.fullscreenElement||byId('explore')?.classList.contains('focuschart');
      const normal=mini?Math.max(274,Math.min(345,Math.round(w*.9))):Math.max(335,Math.min(440,Math.round(w*.53)));
      const available=(window.visualViewport?.height||window.innerHeight)-Math.max(0,chart.getBoundingClientRect().top+byId('explore').scrollTop)-52;
      const h=focused?Math.max(288,Math.floor(available)):normal;
      const l=mini?42:55,r=w-(mini?8:16),t=34,b=h-70;
      const low=rows[0][0],high=rows.at(-1)[0];
      const visible=names.map((_,k)=>k).filter(k=>!hidden.has(k));
      const ymax=Math.max(1,...rows.map(r=>Math.max(...visible.map(k=>r[k+1]))));
      const ystep=nice(ymax/(mini?5:7)), cap=Math.ceil(ymax/ystep)*ystep;
      const x=v=>l+(r-l)*(v-low)/(high-low||1), y=v=>b-(b-t)*v/cap;
      const root=svg('svg',{viewBox:'0 0 '+w+' '+h,class:'atlas-plot',height:h,'aria-hidden':'true'});
      chart.replaceChildren(root);
      svg('text',{x:0,y:15,class:'atlas-axis-label'},root,(mini&&metric==='combined'?'碎片 ＋ EXP':metrics[metric].label)+'期望值');
      const cursor=svg('text',{x:r,y:15,'text-anchor':'end',class:'curve-cursor'},root);
      let grid=svg('g',{},root);
      for(let v=0;v<=cap+ystep/100;v+=ystep){
        svg('line',{x1:l,x2:r,y1:y(v),y2:y(v),stroke:v===0?'#bccce5':'#dfe7f2','stroke-dasharray':v===0?'none':'3 4'},grid);
        const tick=window.AtlasLocale?.lang==='en'?englishCompact.format(v):v&&cap>=10000 ? (v/10000)+'万' : int.format(v);
        svg('text',{x:l-8,y:y(v)+4,'text-anchor':'end'},grid,tick);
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
        svg('text',{x:x(v),y:b+35,'text-anchor':align,style:'fill:#7385a1'},grid,short(v));
      });
      svg('text',{x:w/2,y:h-6,'text-anchor':'middle',class:'atlas-axis-label'},root,w<390?'睡意之力（上排） · 满分能量（下排）':'上排为睡意之力 · 下排为卡比兽能量（100 分）');
      names.forEach((_,i)=>{
        const points=rows.map(d=>x(d[0]).toFixed(2)+','+y(d[i+1]).toFixed(2)).join(' ');
        svg('polyline',{'data-series':i,display:hidden.has(i)?'none':'inline',points,fill:'none',stroke:colors[i],'stroke-width':i===7?2.5:(mini?1.8:2.25),'stroke-dasharray':i===7?'6 4':'none','stroke-linejoin':'round','stroke-linecap':'round'},root);
      });
      const line=svg('line',{y1:t-5,y2:b,stroke:'#6880a2','stroke-dasharray':'3 3','stroke-width':1.3},root);
      const dots=names.map((_,i)=>svg('circle',{display:hidden.has(i)?'none':'inline',r:4,fill:colors[i],stroke:'#fff','stroke-width':1.4},root));
      plotInfo={left:l,right:r,width:w,low,high};axis={line,dots,x,y,cursor,mini};
      update(idx);
    }
    function update(i){
      if(!rows.length)return;
      idx=Math.max(0,Math.min(rows.length-1,i));
      const row=rows[idx],power=row[0]*100,peak=Math.max(...row.slice(1).filter((_,k)=>!hidden.has(k)));
      byId('power').textContent=int.format(power);byId('energy').textContent=int.format(row[0]);
      [...readout.children].forEach((el,k)=>{
        el.hidden=hidden.has(k);
        el.querySelector('b').textContent=fixed.format(row[k+1]);
        el.querySelector('small').hidden=hidden.has(k)||row[k+1]!==peak;
      });
      chart.setAttribute('aria-valuenow',idx);
      chart.setAttribute('aria-valuetext','睡意之力 '+int.format(power)+'，100 分时的卡比兽能量 '+int.format(row[0])+'，期望'+metrics[metric].label+'，'+names.map((n,k)=>hidden.has(k)?'':n+' '+fixed.format(row[k+1])).filter(Boolean).join('，'));
      if(axis){
        axis.cursor.textContent=(axis.mini?'':'睡意之力 ')+int.format(power);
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
    table.addEventListener('click',e=>{const tr=e.target.closest('tr[data-index]');if(tr){idx=+tr.dataset.index;showTable(false);chart.focus({preventScroll:true});chart.scrollIntoView({block:'nearest'});}});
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
    window.focusAtlasChart=(power,key,type)=>{
      if(!Number.isFinite(power)||!Object.hasOwn(metrics,key)||!Object.hasOwn(sets,type)||!sets[type][key])return false;
      const changed=type!==chartType;
      chartType=type;
      metric=key;
      if(selector)selector.value=type;
      hidden.clear();
      load(sets[type][key]);
      update(closestIndex(rows,power/100));
      refreshLegend();
      if(changed)document.dispatchEvent(new CustomEvent('atlas:chart-type',{detail:type}));
      return true;
    };
    if(selector){selector.value=chartType;selector.addEventListener('change',()=>setChartType(selector.value));}
    window.setDreamAtlasRows=input=>{sets[chartType][metric]=input;load(input);};
    if(sets[chartType].shards)load(sets[chartType].shards);
    const onSize=()=>{cancelAnimationFrame(resizeId);resizeId=requestAnimationFrame(draw);};
    if(window.ResizeObserver)new ResizeObserver(onSize).observe(chart);
    window.addEventListener('resize',onSize);
    document.addEventListener('atlas:translated',onSize);
    document.addEventListener('fullscreenchange',onSize);
    const explore=byId('explore');
    if(explore&&window.MutationObserver)new MutationObserver(onSize).observe(explore,{attributes:true,attributeFilter:['class']});
  }
  if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',start);else start();
})();
