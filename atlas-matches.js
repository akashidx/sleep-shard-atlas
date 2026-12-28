/* encounter.js */
(() => {
  'use strict';
  function init(){
    if(!document.getElementById('encounter'))return;
    const el=id=>document.getElementById('enc-'+id), species=el('species'),island=el('island'),unit=el('unit'),input=el('value'),plot=el('plot'),svg=el('canvas');
    const fmt=n=>Math.round(n).toLocaleString('en-US');
    const pc=n=>typeof n==='number' && Number.isFinite(n)?n.toFixed(2)+'%':'—', count=r=>r && typeof r[2]==='number' && Number.isFinite(r[2])?fmt(r[2]*100)+' 只':'—';
    const source=s=>s.simulated?'模拟':'原表';
    const powers=row=>row[0]*100;
    const base=['萌绿之岛','天青沙滩','灰褐洞窟','白花雪原','宝蓝湖畔','黄金旧发电厂','琥褐溪谷','萌绿之岛 EX','天青沙滩 EX'];
    const colors=['#0d987f','#3670dd','#c96923','#6177a3','#8351cb','#b18700','#ce477a','#0a7856','#275b91'];
    const palette=name=>colors[base.indexOf(name)]||'#775899',ex=name=>/EX$/i.test(name);
    const parse=v=>{const s=v.trim().normalize('NFKC');if(!/^(?:\d+|\d{1,3}(?:,\d{3})+)$/.test(s))return null;const n=Number(s.replace(/,/g,''));return Number.isSafeInteger(n)?n:null;};
    const compact = n => {
      if (window.AtlasLocale?.lang==='en') {
        if (n>=1e9 && n%1e6===0) return n/1e9+'B';
        if (n>=1e6 && n%1e3===0) return n/1e6+'M';
        if (n>=1e3 && n%100===0) return n/1e3+'K';
      }
      if (n >= 1e8 && n % 1e6 === 0) return n / 1e8 + '亿';
      if (n >= 1e4 && n % 1e4 === 0) return fmt(n / 1e4) + '万';
      return fmt(n);
    };
    const ns='http://www.w3.org/2000/svg';
    function node(tag,attr,parent,content){
      const n=document.createElementNS(ns,tag);for(const [k,v] of Object.entries(attr))n.setAttribute(k,String(v));
      if(content!==undefined)n.textContent=content;parent.appendChild(n);return n;
    }
    function text(id,s){const n=el(id);if(n.textContent!==s)n.textContent=s;}
    function swatch(name){
      const n=document.createElement('i');n.className='enc-swatch';n.setAttribute('aria-hidden','true');n.style.setProperty('--island-color',palette(name));
      if(ex(name))n.style.borderTopStyle='dashed';return n;
    }
    const catalog=(window.ENCOUNTER_CATALOG||[]).filter(s=>Array.isArray(s.series)&&s.series.some(t=>(t.rowCount??t.rows?.length)));
    if(!catalog.length){el('main').hidden=true;el('missing').hidden=false;text('missing','相遇数据暂未加载，请刷新页面。');document.querySelectorAll('#encounter .enc-controls select,#encounter .enc-controls input').forEach(n=>n.disabled=true);return;}
    const allNames=Array.from(new Set([...base,...catalog.flatMap(s=>s.series.map(t=>t.island))]));
    const islandFilter=el('filter-island');
    for(const name of allNames)islandFilter.add(new Option(name,name));
    const sourceFilter=document.createElement('select');
    sourceFilter.id='enc-filter-source';
    sourceFilter.setAttribute('aria-label','按岛屿数据来源筛选宝可梦');
    sourceFilter.add(new Option('全部来源',''));
    sourceFilter.add(new Option('含原表','original'));
    sourceFilter.add(new Option('含模拟','simulated'));
    islandFilter.after(sourceFilter);
    const rate=document.createElement('button');
    rate.type='button';
    rate.id='enc-rate';
    rate.textContent='评级 →';
    el('favorite').after(rate);
    rate.addEventListener('click',()=>window.visitRating?.(String(entry.id)));
    let entry,series,list,points,requested=null,idx=-1,frame=null,marker=null,outRows=[];
    let editUnit=unit.value, requestId=0;
    const isPower=()=>unit.value==='power',current=()=>list.get(island.value);
    const hasNum=n=>typeof n==='number' && Number.isFinite(n);
    function binary(p){
      let lo=0,hi=points.length-1;while(lo<hi){const m=(lo+hi)>>1;if(points[m]<p)lo=m+1;else hi=m;}
      return lo>0 && p-points[lo-1]<=points[lo]-p?lo-1:lo;
    }
    // The guide uses the same island and rounded sample that the user sees.
    // A pending request, missing row or invalid value is not a 0% chance.
    window.AtlasEncounterExample=()=>{
      if(idx<0||!points?.length||input.getAttribute('aria-invalid')==='true')return null;
      const active=current(),power=points[idx],chance=active?.at.get(power)?.[1];
      if(!hasNum(chance))return null;
      return {name:entry.name,island:active.island,power,source:source(active),chance:Number(chance.toFixed(2))};
    };
    function updateMarker(){
      if(!marker||!frame)return;marker.group.setAttribute('visibility',idx<0?'hidden':'visible');if(idx<0)return;
      const p=points[idx],x=frame.x(p);marker.line.setAttribute('x1',x);marker.line.setAttribute('x2',x);
      marker.dots.forEach(([s,dot])=>{const r=s.at.get(p);dot.setAttribute('visibility',r?'visible':'hidden');if(r){dot.setAttribute('cx',x);dot.setAttribute('cy',frame.y(r[1]));}});
    }
    const multiPanel=el('multi');
    function updateComparison(){
      if(multiPanel?.open)multiPanel.dispatchEvent(new CustomEvent('atlas:compare-power',{detail:requested}));
    }
    multiPanel?.addEventListener('toggle',updateComparison);
    function display(i,message){
      updateComparison();
      idx=i;const p=idx<0?null:points[i],active=current(),r=active?.at.get(p);
      text('power',p===null?'—':fmt(p));text('energy',p===null?'—':fmt(p/100));text('chance',r?pc(r[1]):'—');text('count',count(r));
      const hasCandy=r && hasNum(r[3]);el('candy-row').hidden=!hasCandy;text('candy',hasCandy?fmt(r[3]*100)+' 颗':'—');
      // Upper bound on rounding error: 0.005 pp plus 0.005 individuals x 100 nights.
      el('check').hidden=!(r&&!active.simulated&&hasNum(r[2])&&r[1]>100*r[2]+0.505001);
      text('match',message+(active && p===active.peak?' · 本岛最高概率':'')+(p!==null&&!r?(active?' · 本岛在此点暂无数据':' · 本岛暂无数据'):''));
      const best = Math.max(...series.map(s => s.at.get(p)?.[1] ?? -1));
      const leading = series.filter(s => s.at.get(p)?.[1] === best);
      let summary = '尚未选中采样点';
      if (best === 0) summary = '当前各岛的出现概率均为 0%';
      if (best > 0) {
        const names = leading.length === 1 ? leading[0].island : leading.length + ' 座岛屿并列';
        const origins=Array.from(new Set(leading.map(source))).join('及');
        summary = (series.length === 1 ? names : names + '最高') + ' · ' + best.toFixed(2) + '%（'+origins+'）';
      }
      text('focuspoint',summary);
      for (const item of outRows) {
        const row = item.s.at.get(p);
        item.tr.dataset.best = !!row && best > 0 && row[1] === best;
        item.a.textContent = row ? row[1].toFixed(2) + '%' : '—';
        item.a.style.setProperty('--chance', (row?.[1] || 0) + '%');
        item.b.textContent = row && hasNum(row[2]) ? fmt(row[2] * 100) : '—';
        item.c.textContent = row && hasNum(row[3]) ? fmt(row[3] * 100) : '—';
      }
      if(idx<0){plot.removeAttribute('aria-valuenow');plot.setAttribute('aria-valuetext','尚未选中采样点');}
      else{plot.setAttribute('aria-valuenow',idx+1);plot.setAttribute('aria-valuetext','睡意之力 '+fmt(p)+'，'+series.map(s=>s.island+' '+(s.at.has(p)?pc(s.at.get(p)[1]):'暂无数据')).join('，'));}
      updateMarker();
    }
    function selectAt(i,msg){
      const n=Math.max(0,Math.min(points.length-1,i));requested=points[n];
      input.value=fmt(isPower()?requested:requested/100);input.setAttribute('aria-invalid','false');display(n,msg||(current()?source(current()):'')+'采样点');
    }
    function refreshInput(){
      const n=parse(input.value),p=isPower()?n:n===null?null:n*100;
      if(!points?.length){
        requested=Number.isSafeInteger(p)?p:null;
        updateComparison();
        return;
      }
      if(n===null || !Number.isSafeInteger(p)){requested=null;input.setAttribute('aria-invalid','true');display(-1,'请输入非负整数。');return;}
      requested=p;
      if(p<points[0] || p>points.at(-1)){input.setAttribute('aria-invalid','true');display(-1,'超出已收录的范围，暂无此次查询的概率。');return;}
      input.setAttribute('aria-invalid','false');const i=binary(p);
      display(i,p===points[i]?(current()?source(current()):'')+'采样点':'显示距离输入值最近的采样点，各岛按同一睡意之力比较。');
    }
    function render(){
      if(!points?.length || plot.clientWidth<1)return;
      const w=plot.clientWidth,h=plot.clientHeight,left=w<540?39:50,right=w<540?10:18,top=14,bottom=h-48;
      const a=points[0],b=points.at(-1),dx=w-left-right;
      const upper=Math.min(100,Math.max(10,Math.ceil(Math.max(...series.map(s=>s.maxPct))/10)*10));
      const sx=p=>left+dx*(p-a)/(b-a||1),sy=v=>bottom-(bottom-top)*v/upper;
      frame={left,right:w-right,x:sx,y:sy};svg.replaceChildren();svg.setAttribute('viewBox','0 0 '+w+' '+h);
      const g=node('g',{'font-family':'inherit','font-size':w<540?11:13,fill:'#576b89'},svg);
      const yStep=upper>50?20:upper>25?10:upper>10?5:2;
      const yt=[0];for(let v=yStep;v<upper;v+=yStep)yt.push(v);yt.push(upper);
      yt.forEach(v=>{const y=sy(v);node('line',{x1:left,x2:w-right,y1:y,y2:y,stroke:'#e2ddec','stroke-dasharray':v?'3 4':'none'},g);node('text',{x:left-7,y:y+4,'text-anchor':'end'},g,fmt(v)+'%');});
      const target=w<480?3:w<900?5:7,raw=(b-a)/(target-1)||1,mag=10**Math.floor(Math.log10(raw)),step=([1,2,2.5,5,10].find(v=>v*mag>=raw)||10)*mag;
      const label=(p,anchor)=>{const x=sx(p);node('line',{x1:x,x2:x,y1:top,y2:bottom,stroke:'#eae5ef','stroke-dasharray':'3 5'},g);node('text',{x,y:bottom+17,'text-anchor':anchor},g,compact(p));};
      label(a,'start');
      let middle=false;
      for(let p=(Math.floor(a/step)+1)*step;p<b;p+=step) {
        if(sx(p)-left>55 && w-right-sx(p)>68) {label(p,'middle');middle=true;}
      }
      if (!middle && dx>170 && points.length>2) {
        const mid=points[binary((a+b)/2)];
        if (sx(mid)-left>68 && w-right-sx(mid)>68) label(mid,'middle');
      }
      if (b>a) label(b,'end');
      node('text',{x:(left+w-right)/2,y:h-7,'text-anchor':'middle','font-weight':'600'},g,'睡意之力');
      const ordered=series.filter(s=>s!==current());if(current())ordered.push(current());
      ordered.forEach(s=>{
        let prev=null;const d=s.rows.map(r=>{const p=powers(r),start=prev===null||p-prev>s.interval*1.55;prev=p;return(start?'M':'L')+sx(p).toFixed(2)+' '+sy(r[1]).toFixed(2);}).join(' ');
        node('path',{d,fill:'none',stroke:palette(s.island),'stroke-width':s===current()?2.8:1.85,'stroke-dasharray':ex(s.island)?'6 3':'none','stroke-linejoin':'round','stroke-linecap':'round'},svg);
        if(s.rows.length===1)node('circle',{cx:sx(powers(s.rows[0])),cy:sy(s.rows[0][1]),r:3,fill:palette(s.island)},svg);
      });
      const group=node('g',{},svg);marker={group,line:node('line',{y1:top,y2:bottom,stroke:'#4364df','stroke-width':1.25,'stroke-dasharray':'4 4'},group),dots:ordered.map(s=>[s,node('circle',{r:s===current()?5:3.6,stroke:'white','stroke-width':1.5,fill:palette(s.island)},group)])};updateMarker();
    }
    function selectIsland(){
      if(!points?.length)return;
      document.getElementById('enc-to-week').hidden=!current();
      const active=current();text('primary-label',island.value+' · 至少遇到一只');el('peak').disabled=!active;
      if(active){
        const badge=document.createElement('span');
        badge.className='ec-source-chip';
        badge.dataset.simulated=active.simulated;
        badge.textContent=active.simulated?'模拟估计':'RaenonX 原表';
        el('primary-label').append(badge);
      }
      el('peak').title=active?'定位到'+island.value+'已收录采样点中最高的概率':'本岛暂无该宝可梦的概率数据';
      for (const item of outRows) {
        const selected = item.s === active;
        item.tr.dataset.selected = selected;
        item.btn.setAttribute('aria-pressed', String(selected));
        item.link.setAttribute('aria-pressed', String(selected));
      }
      refreshInput();render();
    }
    function changeSpecies(){
      entry=catalog.find(s=>String(s.id)===species.value)||catalog[0];
      const token=++requestId, key=AtlasBoot.sleep[entry.sleep];
      const notice=el('missing'), main=el('main');
      if(!AtlasBoot.has(key)){
        // The gallery, filters and multi-target selector work while curves arrive.
        const prior=island.value;
        idx=-1;points=[];frame=marker=null;list=new Map();
        text('name',entry.name);text('sleep',entry.sleep);text('available',fmt(entry.series.length)+' 座岛屿');
        rate.hidden=!window.AtlasDex.some(p=>String(p.id)===String(entry.id));
        rate.setAttribute('aria-label','给'+entry.name+'评级');
        const available=entry.series.filter(s=>!sourceFilter.value||s.simulated===(sourceFilter.value==='simulated'));
        island.replaceChildren(...allNames.map(name=>new Option(name,name)));
        island.value=(available.find(s=>s.island===islandFilter.value)||available.find(s=>s.island===prior)||available[0]||entry.series[0]).island;
        main.classList.add('ec-loading');
        notice.hidden=false;
        notice.textContent='正在加载'+entry.name+'的相遇曲线…';
        if(!input.value && requested===null)input.value=fmt(isPower()?1e8:1e6);
        refreshInput();
        AtlasBoot.need(key).then(()=>{
          if(token!==requestId)return;
          const desired=island.value;
          changeSpecies();
          if(desired!==island.value){island.value=desired;selectIsland()}
        },()=>{
          if(token!==requestId)return;
          const retry=document.createElement('button');
          retry.type='button';retry.textContent='重试';retry.onclick=changeSpecies;
          notice.replaceChildren('这组相遇曲线加载失败，可换一只或',retry);
        });
        return;
      }
      main.classList.remove('ec-loading');
      notice.hidden=true;
      const prior=island.value;series=entry.series.map(s=>{
        const rows=s.rows.filter(r=>hasNum(r[0])&&hasNum(r[1])).slice().sort((a,b)=>a[0]-b[0]);
        if(!rows.length)return null;
        const at=new Map(rows.map(r=>[powers(r),r])),max=rows.reduce((best,r)=>r[1]>best[1]?r:best,rows[0]);
        const gaps=rows.slice(1).map((r,i)=>powers(r)-powers(rows[i])).filter(v=>v>0).sort((a,b)=>a-b);
        return{island:s.island,simulated:!!s.simulated,rows,at,maxPct:max[1],peak:powers(max),interval:gaps[Math.floor(gaps.length/2)]||Infinity};
      }).filter(Boolean).sort((a,b)=>allNames.indexOf(a.island)-allNames.indexOf(b.island));
      list=new Map(series.map(s=>[s.island,s]));points=Array.from(new Set(series.flatMap(s=>Array.from(s.at.keys())))).sort((a,b)=>a-b);
      text('name',entry.name);text('sleep',entry.sleep);text('available',fmt(series.length)+' 座岛屿');
      island.replaceChildren();for(const name of allNames)island.add(new Option(name+(list.has(name)?' · '+source(list.get(name)):'（暂无数据）'),name));
      const preferred=series.filter(s=>!sourceFilter.value||s.simulated===(sourceFilter.value==='simulated'));
      island.value=(preferred.find(s=>s.island===islandFilter.value)||preferred.find(s=>s.island===prior)||preferred[0]||series[0]).island;
      rate.hidden=typeof window.visitRating!=='function'||!window.AtlasDex?.some(p=>String(p.id)===String(entry.id));
      rate.setAttribute('aria-label','给'+entry.name+'评级');
      el('name').classList.toggle('ec-long',entry.name.length>5);
      const body=el('rows'),legend=el('legend');body.replaceChildren();legend.replaceChildren();
      outRows=series.map(s=>{
        const tr=body.insertRow(),th=document.createElement('th');
        th.scope='row';
        tr.style.setProperty('--island-color',palette(s.island));
        const link=document.createElement('button');
        link.type='button';
        const badge=document.createElement('span');
        badge.className='ec-source-chip';
        badge.dataset.simulated=s.simulated;
        badge.textContent=source(s);
        link.append(swatch(s.island),s.island,badge);
        th.appendChild(link);
        tr.appendChild(th);
        const a=tr.insertCell(),b=tr.insertCell(),c=tr.insertCell();
        const btn=link.cloneNode(true);
        function chooseIsland() {
          island.value=s.island;
          selectIsland();
        }
        btn.addEventListener('click',chooseIsland);
        link.addEventListener('click',chooseIsland);
        legend.appendChild(btn);
        return {s,tr,a,b,c,btn,link};
      });
      text('range','睡意之力范围 '+fmt(points[0])+' – '+fmt(points.at(-1))+'，按睡眠分数 100 换算为 '+fmt(points[0]/100)+' – '+fmt(points.at(-1)/100)+' 卡比兽能量。');
      const missing=allNames.filter(name=>!list.has(name));text('unknown',missing.length?'暂无数据的岛屿有'+missing.join('、')+'。':'已收录全部岛屿。');
      plot.setAttribute('aria-label',entry.name+'出现概率采样点');plot.setAttribute('aria-valuemin','1');plot.setAttribute('aria-valuemax',points.length);
      if(!input.value){selectAt(binary(Math.min(points.at(-1),Math.max(points[0],1e8))));}
      selectIsland();
    }
    function pick(e){
      if(!frame)return;const r=plot.getBoundingClientRect(),t=Math.max(0,Math.min(1,(e.clientX-r.left-frame.left)/(frame.right-frame.left)));selectAt(binary(points[0]+t*(points.at(-1)-points[0])));
    }
    // WebKit can fire a stationary move after scrolling a focused chart into
    // view. It must not replace the sample just chosen with the keyboard.
    plot.addEventListener('pointermove',e=>{
      if(e.buttons || (e.pointerType==='mouse' && (e.movementX!==0||e.movementY!==0)))pick(e);
    });
    plot.addEventListener('pointerdown',pick);
    plot.addEventListener('keydown',e=>{const k={ArrowLeft:idx-1,ArrowDown:idx-1,ArrowRight:idx+1,ArrowUp:idx+1,Home:0,End:points.length-1,PageUp:idx+10,PageDown:idx-10};if(Object.hasOwn(k,e.key)){e.preventDefault();selectAt(k[e.key]);}});
    species.addEventListener('change',changeSpecies);island.addEventListener('change',selectIsland);el('peak').addEventListener('click',()=>{if(current())selectAt(binary(current().peak));});
    input.addEventListener('input',refreshInput);input.addEventListener('blur',()=>{const n=parse(input.value);if(n!==null)input.value=fmt(n);});
    unit.addEventListener('change',()=>{
      if(unit.value===editUnit)return;editUnit=unit.value;text('input-label',isPower()?'输入睡意之力':'输入卡比兽能量');input.placeholder=isPower()?'例如 100,000,000':'例如 1,000,000';
      if(!points?.length && !isPower() && requested!==null && requested%100!==0){
        input.value='';requested=null;updateComparison();return;
      }
      if(!isPower() && requested!==null && requested%100!==0){
        if(idx>=0)selectAt(idx,'已定位到刚才显示的同一采样点，以整数卡比兽能量表示。');
        else{requested=null;input.value='';input.setAttribute('aria-invalid','true');display(-1,'请输入范围内的整数能量。');}return;
      }
      if(requested!==null)input.value=fmt(isPower()?requested:requested/100);refreshInput();
    });
    const numbers=new Map((window.AtlasDex||[]).map(p=>[String(p.id),p.number]));
    const dex=s=>s.dexNumber||s.dex||numbers.get(String(s.id))||Number(s.id);
    catalog.slice().sort((a,b)=>dex(a)-dex(b)||Number(a.id)-Number(b.id)).forEach(s=>species.add(new Option(s.name,s.id)));
    const params=new URLSearchParams(location.search), linked=(n=>n===null||!/^#?\d+$/.test(n)?undefined:catalog.find(s=>s.id===Number(n.replace(/^#/,'')))||catalog.find(s=>(s.dexNumber||s.dex||(s.id===7006?37:s.id))===Number(n.replace(/^#/,''))))(params.get('pokemon'));
    species.value=String((linked||catalog.find(s=>s.series.length>1)||catalog[0]).id);
    text('coverage',fmt(catalog.length)+' 种宝可梦');
    changeSpecies();
    if(allNames.includes(params.get('island'))){island.value=params.get('island');selectIsland();}
    if(params.has('energy')){
      const n=parse(params.get('energy'));if(n!==null && Number.isSafeInteger(n*100)){
        unit.value='energy';editUnit='energy';text('input-label','输入卡比兽能量');input.placeholder='例如 1,000,000';input.value=fmt(n);refreshInput();
      }
    }
    if('ResizeObserver' in window)new ResizeObserver(render).observe(plot);else window.addEventListener('resize',render);
    document.addEventListener('atlas:translated',render);
  }
  if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',init,{once:true});else init();
})();
/* FULL_PORTRAIT_GALLERY */
(() => {
  'use strict';
  function setup(){
    const get=id=>document.getElementById(id), select=get('enc-species'), portrait=get('enc-portrait'), grid=get('fg-starters'), query=get('fg-gallery-query'), clear=get('fg-gallery-clear');
    if(!select || !portrait || !grid || !query || !clear)return;
    const catalog=window.ENCOUNTER_CATALOG||[];
    const data=new Map((window.AtlasDex||[]).map(p=>[String(p.id),p]));
    const dex=p=>p.dexNumber||p.dex||data.get(String(p.id))?.number||(Number(p.id)===7006?37:Number(p.id));
    const avatar=p=>p.portrait||window.AtlasArt?.pokemon?.[p.id]||window.AtlasArt?.pokemon?.[dex(p)];
    const sorted=catalog.slice().sort((a,b)=>dex(a)-dex(b)||Number(a.id)-Number(b.id));
    const byId=new Map(sorted.map(p=>[String(p.id),p])), cards=new Map();let exposed=[], roving='';
    const sleepFilter = get('enc-filter-sleep');
    const compact=window.matchMedia('(max-width:375px)');
    const sizeFilter=()=>sleepFilter.options[0].text=compact.matches?'睡眠类型':'全部睡眠类型';
    sizeFilter();
    compact.addEventListener?.('change',sizeFilter);
    const islandFilter = get('enc-filter-island');
    const sourceFilter = get('enc-filter-source');
    const sourceMatch = s => !sourceFilter.value||!!s.simulated===(sourceFilter.value==='simulated');
    const seriesMatch = s => sourceMatch(s)&&(!islandFilter.value||s.island===islandFilter.value);
    const onlyStars = get('enc-filter-star');
    const star = get('enc-favorite');
    const expand = get('enc-expand');
    const starKey = 'sleep-atlas.encounter.favorites';
    let favorites = new Set();
    let expanded = false;
    let starredOnly = false;
    const season = window.AtlasSeasonEncounter?.mount('enc-season',grid,'fg-starters',applyFilter);
    const seasonTarget = document.createElement('div');
    grid.before(seasonTarget);
    const starRecords = AtlasCollection(starKey, id => byId.has(id),get('enc-save-error'),'相遇收藏');
    function loadStars() { favorites = starRecords.load(); }
    loadStars();
    const norm=v=>String(v||'').normalize('NFKC').toLocaleLowerCase().replace(/[\s()（）·・\-]/g,'');
    function matches(p,raw){
      const term=norm(raw);if(!term)return true;
      const n=term.replace(/^(?:#|no\.?|全国图鉴(?:编号)?|图鉴(?:编号)?|编号)/,'');
      if(/^\d+$/.test(n)){const wanted=Number(n);return wanted===Number(dex(p))||wanted===Number(p.id);}
      const info=data.get(String(p.id));
      const words=[p.name,info?.name,info?.traditional,info?.english,window.AtlasLocale?.t(p.name),window.AtlasLocale?.t(info?.name)];
      if(Number(p.id)===7006)words.push('阿罗拉六尾','阿罗拉的六尾','六尾阿罗拉','alolanvulpix','vulpix');
      return words.some(s=>norm(s).includes(term));
    }
    // BEGIN MULTI TARGET MODEL
    // The catalogs use distinct grids. Take the nearest sample on each curve,
    // choosing the lower power at the midpoint, just like the single-target chart.
    function compareIslands(targets, islands, power, priority, inPool) {
      if (!Number.isSafeInteger(power) || power < 0 || !targets.length) return [];
      const focus = targets.length === 1 ? 0 : targets.findIndex(p => String(p.id) === priority);
      function sample(p, island) {
        const curve = p.series.find(s => s.island === island);
        if (!curve) return {kind:inPool(p,island) === false ? 'absent' : 'missing'};
        const simulated = !!curve.simulated;
        const rows = curve.rows;
        if (!rows?.length) return {kind:'missing'};
        const at = i => 100 * rows[i][0];
        if (power < at(0) || power > at(rows.length - 1)) return {kind:'range',simulated};
        let lo = 0, hi = rows.length - 1;
        while (lo < hi) {
          const mid = (lo + hi) >> 1;
          if (at(mid) < power) lo = mid + 1;
          else hi = mid;
        }
        if (lo && power - at(lo-1) <= at(lo) - power) lo--;
        const [,chance,mean] = rows[lo];
        if (!Number.isFinite(chance) || chance < 0 || chance > 100) return {kind:'missing'};
        const check = !simulated && Number.isFinite(mean) && chance > mean*100 + 0.505001;
        return {kind:'value',chance,simulated,check,power:at(lo)};
      }
      const ranked = islands.map(island => {
        const cells = targets.map(p => sample(p,island));
        const coverage = cells.filter(c => c.chance > 0).length;
        // A missing estimate has no positive evidence. Never display it as 0%.
        return {island, cells, coverage, score:cells[focus]?.chance ?? 0};
      });
      // No cross-species probability arithmetic. Only use positive coverage and,
      // optionally, the marginal probability of the one species the user chose.
      return ranked.sort((a,b) => b.score - a.score || b.coverage - a.coverage);
    }

    // Use the same nearest point and checks as a single search. Each column is
    // a separate sleep-type scenario, never a probability across species.
    function compareWeek(targets, islands, nights, priority, inPool) {
      if (!targets.length || !nights.length || nights.some(n=>!Number.isSafeInteger(n.power)||n.power<0)) return [];
      const focus = targets.length === 1 ? 0 : targets.findIndex(p => String(p.id) === priority);
      const nightly = nights.map(n=>new Map(compareIslands(targets,islands,n.power,priority,inPool)
        .map(row=>[row.island,row.cells])));
      function aggregate(island,index) {
        const samples=nightly.map(day=>day.get(island)[index]);
        const valid=samples.filter(c=>c.kind==='value');
        if (!valid.length) return samples[0];
        const simulated=valid[0].simulated;
        if (valid.length!==nights.length) {
          // A partial week is not comparable with a full one. Never turn
          // missing/out-of-range nights into either 0% or a shortened week.
          return {kind:'partial',simulated,count:valid.length,total:nights.length};
        }
        let miss=1,best=0;
        for (const [i,sample] of samples.entries()) {
          miss*=1-sample.chance/100;
          if (sample.chance>samples[best].chance) best=i;
        }
        const chance=samples.length===1 ? samples[0].chance : 100*(1-miss);
        return {kind:'value',chance,simulated,check:valid.some(c=>c.check),
          best:{day:nights[best].day,power:nights[best].power,sample:samples[best].power,chance:samples[best].chance},
          roundedUp:miss>0 && chance.toFixed(2)==='100.00'};
      }
      return islands.map(island=>{
        const cells=targets.map((_,i)=>aggregate(island,i));
        return {island,cells,coverage:cells.filter(c=>c.chance>0).length,score:cells[focus]?.chance??0};
      }).sort((a,b)=>b.score-a.score || b.coverage-a.coverage);
    }
    // END MULTI TARGET MODEL

    function installComparison() {
      const panel = get('enc-multi');
      if (!panel) return;
      const field = key => get('em-' + key);
      const search = field('query'), stars = field('stars'), current = field('current');
      const order = field('order'), choices = field('choices'), picks = field('picks');
      const input = get('enc-value'), unit = get('enc-unit'), island = get('enc-island');
      const islands = Array.from(islandFilter.options,o=>o.value).filter(Boolean);
      const selected = new Set(), limit = 4;
      const multiSeason = window.AtlasSeasonEncounter?.mount('em-season',search.parentElement,'em-choices',refresh);
      const fmt = n => n.toLocaleString('en-US');
      const compact = n => window.AtlasLocale?.lang==='en' ?
        n>=1e6 && n%1e3===0 ? n/1e6+'M' : n>=1e3 && n%100===0 ? n/1e3+'K' : fmt(n) :
        n>=1e8 && n%1e6===0 ? n/1e8+'亿' : n>=1e4 && n%1e4===0 ? n/1e4+'万' : fmt(n);
      const make = (tag,caption) => {
        const elem = document.createElement(tag);
        if (tag === 'button') elem.type = 'button';
        if (caption != null) elem.textContent = caption;
        return elem;
      };
      function icon(p) {
        const img = make('img');
        img.alt = '';
        img.width = img.height = 32;
        img.loading = 'lazy';
        if (avatar(p)) img.src = avatar(p);
        else img.hidden = true;
        return img;
      }
      let initialized = false, onlySaved = false, power = null, lastDraw = '', frame, revision=0;
      const days=Array.from('一二三四五六日',d=>'周'+d);
      const omitted=new Set();
      let weekly=false, weekPowers=[], pendingWeek=false, weekFailed=false, queuedTarget='';
      const modes=make('div'), single=make('button','单次查询'), week=make('button','按周计划');
      modes.className='em-modes';
      modes.setAttribute('role','group');
      modes.setAttribute('aria-label','选岛比较方式');
      single.id='em-single';week.id='em-week';
      single.setAttribute('aria-pressed','true');week.setAttribute('aria-pressed','false');
      modes.append(single,week);
      const controls=make('div'), nightsBar=make('div'), caption=make('p'), editWeek=make('a','修改周计划 ›');
      controls.id='em-calendar';controls.hidden=true;
      nightsBar.id='em-nights';
      nightsBar.setAttribute('role','group');
      nightsBar.setAttribute('aria-label','计入概率的夜晚');
      editWeek.href='#weekly';editWeek.hidden=true;
      field('tonight').after(editWeek);
      controls.append(nightsBar,caption);
      const weekNote=make('p','同一组睡意之力用于所有岛屿。每列都假设各晚为目标睡眠类型，按最近采样点、各晚独立估算，不计活动出场率提升与熏香。缺少任一选中夜晚的采样时，只显示可用晚数，不参与排序。');
      weekNote.id='em-week-note';weekNote.hidden=true;
      field('note').before(weekNote);
      panel.querySelector('summary').after(modes);
      field('basis').parentElement.after(controls);
      const dayButtons=days.map((day,i)=>{
        const b=make('button');
        b.append(make('span',day),make('b'));
        b.addEventListener('click',()=>{
          if (omitted.has(i)) omitted.delete(i);else omitted.add(i);
          lastDraw='';draw();
        });
        nightsBar.append(b);
        return b;
      });
      const allNights=make('button','全选');
      allNights.id='em-all-nights';
      allNights.setAttribute('aria-label','计入所有有效夜晚');
      allNights.addEventListener('click',()=>{omitted.clear();lastDraw='';draw();});
      nightsBar.append(allNights);
      const usable=p=>Number.isSafeInteger(p)&&p>=0;
      function showWeek(){
        const active=[];
        let invalid=0;
        dayButtons.forEach((button,day)=>{
          const power=weekPowers[day], valid=usable(power), include=valid&&!omitted.has(day);
          button.disabled=!valid;
          button.setAttribute('aria-pressed',String(include));
          button.lastChild.textContent=valid?compact(power):'—';
          button.title=days[day]+' · '+(valid?'睡意之力 '+fmt(power):'无效的睡意之力');
          button.setAttribute('aria-label',button.title);
          if (include) active.push({day,power});
          if (!valid) invalid++;
        });
        allNights.disabled=active.length+invalid===days.length;
        caption.textContent='按周计划的每日睡意之力选岛。点日期可排除或恢复，不修改周计划。'+
          (invalid && weekPowers.length?' '+invalid+' 晚无效，未计入。':'');
        return active;
      }
      function loadWeek(){
        if (pendingWeek || weekPowers.length) return;
        pendingWeek=true;weekFailed=false;
        AtlasBoot.need('rewards').then(()=>document.dispatchEvent(new Event('atlas:request-week-powers')))
          .catch(()=>{weekFailed=true;})
          .finally(()=>{
            pendingWeek=false;
            if (!weekPowers.length) weekFailed=true;
            if (weekly) {lastDraw='';draw();}
          });
      }
      function setMode(useWeek) {
        weekly=useWeek;
        if (!weekly) queuedTarget='';
        single.setAttribute('aria-pressed',String(!weekly));
        week.setAttribute('aria-pressed',String(weekly));
        controls.hidden=editWeek.hidden=!weekly;
        field('tonight').hidden=weekly;
        field('import').hidden=true;
        if (weekly) loadWeek();
        candidates();
        lastDraw='';draw();
      }
      single.addEventListener('click',()=>setMode(false));
      week.addEventListener('click',()=>setMode(true));
      document.addEventListener('atlas:week-powers',e=>{
        if (!Array.isArray(e.detail)) return;
        weekPowers=e.detail.slice(0,7);weekFailed=false;
        if (weekly) {lastDraw='';draw();}
      });
      panel.addEventListener('atlas:compare-week',e=>{
        const {id,excluded,powers}=e.detail;
        if (!byId.has(id)) return;
        panel.open=true;
        initialized=true;
        omitted.clear();excluded.forEach(day=>omitted.add(day));
        if (powers.length) weekPowers=powers.slice();
        if (selected.size<limit) selected.add(id);
        queuedTarget=selected.has(id)?'':id;
        refresh();
        if (selected.size>1 && selected.has(id)) order.value=id;
        setMode(true);
      });
      // Call an island absent only if both the dex and regular style pool agree.
      let pools;
      function inPool(p, name) {
        const styles = window.AtlasStyles, maps = data.get(String(p.id))?.maps;
        if (!styles?.islands || !styles.styles || !Array.isArray(maps)) return;
        if (!pools) {
          pools = new Map();
          for (const [id,site] of Object.entries(styles.islands)) {
            const ids = new Set(site.levels.flatMap(l => l[2].map(i => styles.styles[i]?.[0])));
            pools.set(site.name, {id:Number(id),ids});
          }
        }
        const pool = pools.get(name);
        if (!pool || !styles.pokemon?.[p.id] || !pool.ids.size) return;
        return maps.includes(pool.id) || pool.ids.has(p.id);
      }

      function candidates() {
        if (!panel.open) return;
        const full = selected.size >= limit;
        const searching = !!search.value.trim();
        const candidate=queuedTarget||select.value;
        const entry=byId.get(candidate);
        current.hidden = full || !entry || selected.has(candidate) ||
          (!queuedTarget && multiSeason?.week && !multiSeason.matches(candidate));
        if (!current.hidden) current.textContent = (queuedTarget?'＋ 周计划目标 · ':'＋ 当前 · ') + entry.name;
        if (queuedTarget) {
          field('import').textContent='已选满四种。移除一个目标后，再加入周计划的宝可梦。';
          field('import').hidden=!full;
        }
        search.parentElement.hidden = full;
        stars.setAttribute('aria-pressed',String(onlySaved));
        choices.hidden = full || !(searching || onlySaved || multiSeason?.week);
        choices.replaceChildren();
        if (choices.hidden) return;
        const found = sorted.filter(p => (!onlySaved || favorites.has(String(p.id))) &&
          (!multiSeason?.week || multiSeason.matches(p.id)) &&
          !selected.has(String(p.id)) && matches(p,search.value));
        if (!found.length) {
          choices.append(make('span',onlySaved && !favorites.size ? '还没有相遇收藏。点上方星标即可收藏。' :
            '没有可添加的目标，请换个关键词或检查收藏筛选。'));
          return;
        }
        for (const p of found) {
          const btn = make('button');
          btn.dataset.add = p.id;
          btn.setAttribute('aria-label','添加'+p.name+'，'+p.sleep);
          btn.append(icon(p),make('span',p.name),make('small',p.sleep));
          choices.append(btn);
        }
        choices.scrollTop = 0;
      }
      function edit(id, remove=false) {
        if (remove) selected.delete(id);
        else {
          if (selected.size >= limit || !byId.has(id)) return;
          selected.add(id);
          if (id===queuedTarget) queuedTarget='';
          search.value = '';
          onlySaved = false;
          if (weekly) field('import').hidden=true;
        }
        refresh();
      }
      function refresh() {
        const previous = order.value;
        order.replaceChildren(new Option('优先覆盖种数',''));
        if (selected.size > 1) {
          for (const id of selected) order.add(new Option('优先 '+byId.get(id).name,id));
          if (selected.has(previous)) order.value = previous;
        }
        order.hidden = selected.size < 2;
        field('count').textContent = '已选 ' + selected.size + ' / ' + limit + ' 种';
        candidates();
        lastDraw = '';
        draw();
      }
      function inspect(id,name,nightPower) {
        const curve = byId.get(id).series.find(s=>s.island === name);
        if (!curve) return;
        if (islandFilter.value && islandFilter.value !== name) islandFilter.value = '';
        if (!sourceMatch(curve)) sourceFilter.value = '';
        panel.open = false;
        if (nightPower!=null) {
          if (unit.value!=='power') {
            unit.value='power';
            unit.dispatchEvent(new Event('change',{bubbles:true}));
          }
          input.value=fmt(Number(nightPower));
          input.dispatchEvent(new Event('input',{bubbles:true}));
        }
        selectCard(id);
        island.value = name;
        island.dispatchEvent(new Event('change',{bubbles:true}));
        get('enc-analysis').scrollIntoView({block:'start',behavior:'instant'});
        island.focus({preventScroll:true});
      }

      function draw() {
        if (!panel.open) return;
        const key = [weekly?'week':power,order.value,unit.value].join('/');
        if (lastDraw === key) return;
        lastDraw = key;
        const targets = Array.from(selected,id => byId.get(id));
        const seq=++revision;
        const nights=weekly?showWeek():[];
        const noBasis=weekly ? !nights.length : power===null;
        const missing=noBasis?[]:[...new Set(targets.map(p=>AtlasBoot.sleep[p.sleep]))].filter(type=>!AtlasBoot.has(type));
        const ranked = missing.length || noBasis ? [] : weekly ?
          compareWeek(targets,islands,nights,order.value,inPool) :
          compareIslands(targets,islands,power,order.value,inPool);
        const grid = field('islands'), note = field('note'), result = field('result');
        field('basis').textContent = weekly ? '计入 '+nights.length+' / 7 晚' : power === null ? '请在上方输入有效的非负整数' :
          '睡意之力 ' + fmt(power) + (unit.value==='energy' ? ' · 100 分' : '');
        panel.style.setProperty('--em-size',targets.length || 1);
        picks.replaceChildren();
        grid.replaceChildren();
        note.hidden = !ranked.length;
        weekNote.hidden=!weekly||!ranked.length;
        field('hint').hidden = !ranked.length;
        if (targets.length) {
          const axis=make('span','目标 / 睡眠类型');
          axis.className='em-axis';
          axis.append(make('small',weekly?'选中各晚至少遇一次':'采样睡意之力'));
          picks.append(axis);
        }
        for (const [i,p] of targets.entries()) {
          const btn = make('button');
          btn.dataset.remove = p.id;
          btn.setAttribute('aria-label','移除'+p.name+'，'+p.sleep);
          const samples = new Set(ranked.map(r=>r.cells[i].power).filter(Number.isFinite));
          const x = make('span','×');
          x.setAttribute('aria-hidden','true');
          btn.append(x,icon(p),make('b',p.name),make('small',p.sleep));
          if (samples.size) btn.append(make('small',samples.size===1 ? compact([...samples][0]) : '各岛不同'));
          picks.append(btn);
        }
        if (weekly && !weekPowers.length) {
          if (weekFailed) {
            const retry=make('button','重试');retry.onclick=()=>setMode(true);
            result.replaceChildren('周计划加载失败，',retry);
          } else result.textContent='正在读取周计划…';
          return;
        }
        if (weekly && !nights.length) {
          result.textContent=weekPowers.some(usable)?'请选择要计入的夜晚':'本周暂无可计算的夜晚';
          return;
        }
        if(missing.length){
          result.textContent='正在加载所选目标的相遇曲线…';
          const again=()=>{if(revision===seq){lastDraw='';draw()}};
          Promise.all(missing.map(AtlasBoot.need)).then(again,()=>{
            if(revision!==seq)return;
            const retry=make('button','重试');retry.onclick=again;
            result.replaceChildren('曲线加载失败，',retry);
          });
          return;
        }
        if (!ranked.length) {
          result.textContent = targets.length ? '' : '请添加要找的宝可梦';
          return;
        }
        const top = ranked[0];
        const ties = ranked.filter(r => r.score === top.score && r.coverage === top.coverage);
        const hasSample = ranked.some(r => r.cells.some(c=>c.kind==='value'));
        const checked = ranked.some(r => r.cells.some(c=>c.check));
        const leading = ties.length > 1 ? ties.length+' 岛并列' : top.island;
        const requested = byId.get(order.value);
        const focus=targets.length===1?0:targets.indexOf(requested);
        const topCell=top.cells[focus];
        const origins=new Set(ties.flatMap(row=>focus<0?row.cells:[row.cells[focus]])
          .filter(c=>c.chance>0).map(c=>c.simulated));
        const provenance=origins.size>1?'混合':origins.has(true)?'模拟估计':'原表';
        const percent=cell=>cell.roundedUp?'>99.99%':(cell.chance?cell.chance.toFixed(2):'0')+'%';
        result.textContent = top.coverage ? (requested && !top.score ? requested.name+'暂无非零概率，改按覆盖排序' :
          leading + (topCell ? ' · '+(requested?requested.name+' ':'最高 ')+percent(topCell) : '') +
          (targets.length>1?' · 覆盖 '+top.coverage+'/'+targets.length+' 种':'')+' · '+provenance) :
          weekly ? (hasSample?'选中夜晚的完整样本均为 0%':'没有覆盖全部选中夜晚的数据。可减少计入的夜晚。') :
          hasSample ? '当前采样点未见非零概率' : '该睡意之力暂无可比数据';
        field('hint').textContent = (weekly ?
          '每列独立估算选中夜晚至少遇到一次的概率。覆盖仅计数据完整且至少一晚概率大于 0 的目标。点概率查看机会最高的一晚，并列取较早一晚。' :
          '每列按对应睡眠类型查最近的睡意之力采样点。覆盖仅计概率大于 0 的目标。点概率看曲线。') +
          (checked ? ' * 原表概率与预计只数不一致。' : '');
        const maxima = targets.map((_,i) => Math.max(...ranked.map(r=>r.cells[i].chance || 0)));
        for (const row of ranked) {
          const line = make('div');
          line.className = 'em-row';
          line.dataset.best = !!top.coverage && ties.includes(row);
          const label = make('div');
          label.append(make('b',row.island),make('small','覆盖 '+row.coverage+'/'+targets.length));
          if (multiSeason?.week) {
            const count = targets.filter(p=>multiSeason.matches(p.id,row.island)).length;
            if (count) {
              const badge = make('small');
              badge.className = 'enc-season-boost';
              badge.append(make('span','小幅提升'),' '+count+'/'+targets.length);
              label.append(badge);
            }
          }
          line.append(label);
          for (const [i,c] of row.cells.entries()) {
            const target = targets[i];
            const valid = c.kind === 'value';
            const cell = make(valid ? 'button' : 'span');
            cell.dataset.kind = c.kind;
            cell.append(icon(target));
            if (valid) {
              const pc = percent(c)+(c.check ? '*' : '');
              cell.dataset.target = target.id;
              cell.dataset.island = row.island;
              cell.dataset.high = c.chance > 0 && c.chance === maxima[i];
              const best=c.best;
              cell.title = target.name+' · '+row.island+' · '+target.sleep+' · '+pc+
                (best?' · 单晚最高 '+days[best.day]+' '+percent(best):'')+
                ' · 采样睡意之力 '+fmt(best?best.sample:c.power);
              cell.setAttribute('aria-label',cell.title+'，'+(c.simulated?'模拟':'原表')+'，查看曲线');
              cell.append(make('b',pc));
              if (best) {
                cell.dataset.nightPower=best.power;
                if (best.chance>0) {
                  const peak=make('small',days[best.day]+' ');
                  peak.append(make('span',percent(best)));
                  cell.append(peak);
                }
              }
            } else {
              const reason = c.kind==='partial' ? '仅有 '+c.count+'/'+c.total+' 晚' :
                c.kind==='absent' ? '不可出' : c.kind==='range' ? '超范围' : '无数据';
              cell.append(make('small',reason));
              cell.setAttribute('aria-label',target.name+' · '+row.island+' · '+reason);
            }
            if (c.simulated !== undefined) {
              const origin = make('small',c.simulated?'模拟值':'原表');
              origin.className = 'ec-source-chip';
              origin.dataset.simulated = c.simulated;
              cell.append(origin);
            }
            line.append(cell);
          }
          grid.append(line);
        }
      }

      panel.addEventListener('atlas:compare-power',e=>{
        power = e.detail;
        if (!weekly) field('import').hidden = true;
        if (!initialized) {
          initialized = true;
          edit(select.value);
        } else {
          cancelAnimationFrame(frame);
          frame = requestAnimationFrame(draw);
        }
      });
      panel.addEventListener('toggle',candidates);
      document.addEventListener('atlas:translated',()=>{lastDraw='';candidates();draw();});
      if (panel.open) panel.dispatchEvent(new Event('toggle'));
      select.addEventListener('change',candidates);
      star.addEventListener('click',candidates);
      window.addEventListener('storage',event => { if (event.key===starKey || event.key===null) candidates(); });
      search.addEventListener('input',candidates);
      search.addEventListener('keydown',e=>{
        if(e.isComposing || e.keyCode===229)return;
        if(e.key==='Enter' && choices.childElementCount===1 && choices.firstElementChild.dataset.add) {
          e.preventDefault();
          edit(choices.firstElementChild.dataset.add);
        } else if (e.key==='ArrowDown' && choices.querySelector('button')) {
          e.preventDefault();
          choices.querySelector('button').focus();
        }
      });
      stars.addEventListener('click',()=>{onlySaved=!onlySaved;candidates();});
      current.addEventListener('click',()=>edit(queuedTarget||select.value));
      order.addEventListener('change',draw);
      panel.addEventListener('click',e=>{
        const button = e.target.closest('button');
        if (!button) return;
        const {add,remove,target,island} = button.dataset;
        if (target) inspect(target,island,button.dataset.nightPower);
        else if (add || remove) {
          edit(add || remove,!!remove);
          if (!e.detail) (search.parentElement.hidden ? picks.lastElementChild : search).focus({preventScroll:true});
        }
      });
      field('tonight').addEventListener('click',()=>{
        const raw = id => get('finder-'+id)?.value.trim().normalize('NFKC') || '';
        const number = str => /^(?:\d+|\d{1,3}(?:,\d{3})+)$/.test(str) ? Number(str.replaceAll(',','')) : NaN;
        const energy = number(raw('strength')), score = number(raw('score'));
        const note = field('import');
        if (!Number.isSafeInteger(energy*score) || !(score>=1 && score<=100)) {
          note.textContent = '请在「今晚的研究」中检查能量和睡眠分数。';
        } else {
          if (unit.value !== 'power') {
            unit.value = 'power';
            unit.dispatchEvent(new Event('change',{bubbles:true}));
          }
          input.value = fmt(energy*score);
          input.dispatchEvent(new Event('input',{bubbles:true}));
          note.textContent = '已带入今晚能量 '+fmt(energy)+' × '+score+' 分。'+
            (score<100?'按相同睡意之力查 100 分曲线，实际段位可能更高。':'');
        }
        note.hidden = false;
      });
    }

    function setTab(id){
      const next=exposed.includes(id)?id:exposed.includes(select.value)?select.value:exposed[0]||'';
      if(roving && cards.has(roving))cards.get(roving).tabIndex=-1;
      roving=next;if(next)cards.get(next).tabIndex=0;
    }
    function include(p) {
      return (!starredOnly || favorites.has(String(p.id))) &&
        (!season?.week || season.matches(p.id,islandFilter.value)) &&
        (!sleepFilter.value || p.sleep === sleepFilter.value) &&
        p.series.some(seriesMatch) &&
        matches(p, query.value);
    }
    function filter() {
      const filtered = sorted.filter(include).map(p => String(p.id));
      const limit = 8;
      const active = filtered.indexOf(select.value);
      const start = active < limit ? 0 : Math.min(active, filtered.length - limit);
      exposed = expanded ? filtered : filtered.slice(start, start + limit);
      grid.classList.toggle('ec-expanded',expanded&&filtered.length>limit);
      for (const [id, card] of cards) {
        const visible=exposed.includes(id);
        card.hidden = !visible;
        card.tabIndex = -1;
        card.dataset.saved = favorites.has(id);
        if(visible){
          const entry=byId.get(id),filteredSeries=entry.series.filter(seriesMatch);
          const source=filteredSeries.every(s=>s.simulated)?'模拟':filteredSeries.some(s=>s.simulated)?'混合':'原表';
          const chip=card.querySelector('.ec-source-chip');
          chip.textContent=source==='模拟'?'模拟值':source;
          chip.dataset.simulated=String(source!=='原表');
          const desc=filteredSeries.map(s=>s.island+' '+(s.simulated?'模拟':'原表')).join('，');
          card.title=entry.name+' · '+desc;
          card.setAttribute('aria-label',entry.name+'，图鉴编号 '+dex(entry)+'，'+desc);
        }
      }
      onlyStars.setAttribute('aria-pressed', String(starredOnly));
      clear.hidden = !(query.value || sleepFilter.value || islandFilter.value || sourceFilter.value || starredOnly || season?.week);
      expand.hidden = filtered.length <= limit;
      expand.setAttribute('aria-expanded',String(expanded));
      expand.querySelector('span').textContent = expanded ? '收起图鉴' : '展开全部 ' + filtered.length + ' 种';
      const empty = get('fg-gallery-empty');
      empty.hidden = filtered.length > 0;
      seasonTarget.hidden = !season?.week || active < 0;
      if (!seasonTarget.hidden) seasonTarget.innerHTML = window.AtlasSeasonEncounter.notice(select.value,season.week);
      empty.textContent = season?.week && !window.AtlasSeasonEncounter.ids(season.week,islandFilter.value).length ?
        '本周该岛无概率提升对象，可切换活动周或岛屿。' : starredOnly && !favorites.size ? '还没有收藏。点宝可梦名称旁的星星即可收藏。' : '没有匹配的宝可梦，请换个关键词或清除筛选。';
      get('fg-gallery-count').textContent = clear.hidden ? '共 ' + sorted.length + ' 种' : '找到 ' + filtered.length + ' 种';
      setTab(select.value);
    }
    function selectCard(id, reveal=false) {
      if (!byId.has(id)) return;
      if(reveal)expanded=false;
      select.value = id;
      select.dispatchEvent(new Event('change',{bubbles:true}));
      const panel = get('encounter').querySelector('.enc-analysis');
      if (reveal && (panel.getBoundingClientRect().top > innerHeight * 0.6 || panel.getBoundingClientRect().top < 70)) {
        panel.scrollIntoView({block:'start', behavior:'instant'});
        select.focus({preventScroll:true});
      }
    }
    for(const p of sorted){
      const id=String(p.id), code='#'+String(dex(p)).padStart(3,'0'), btn=document.createElement('button'),img=document.createElement('img');
      btn.type='button';btn.className='fg-gallery-card';btn.dataset.pokemon=id;btn.tabIndex=-1;
      btn.setAttribute('aria-label',p.name+'，图鉴编号 '+dex(p));btn.title=p.name+' · '+code;
      img.alt='';img.width=img.height=42;img.loading='lazy';img.decoding='async';if(avatar(p))img.src=avatar(p);
      const caption=document.createElement('span'),number=document.createElement('small'),name=document.createElement('strong');
      caption.className='fg-gallery-caption';number.className='fg-gallery-code';number.textContent=code;
      name.className='fg-gallery-name';name.textContent=p.name;
      const source=document.createElement('span');
      source.className='ec-source-chip';
      number.append(source);
      caption.append(number,name);btn.append(img,caption);btn.addEventListener('click',()=>selectCard(id,true));btn.addEventListener('focus',()=>setTab(id));grid.append(btn);cards.set(id,btn);
    }
    function showFavorite() {
      const selected = byId.get(select.value);
      if (!selected) return;
      const saved = favorites.has(select.value);
      star.setAttribute('aria-pressed',String(saved));
      star.title = (saved ? '取消收藏' : '收藏') + selected.name;
      star.setAttribute('aria-label',star.title);
    }
    function sync() {
      const p = byId.get(select.value);
      if (!p) return;
      if (avatar(p)) { portrait.src = avatar(p); portrait.hidden = false; }
      else portrait.hidden = true;
      if (!matches(p,query.value)) query.value = '';
      if (sleepFilter.value !== p.sleep) sleepFilter.value = '';
      if (!p.series.some(sourceMatch)) sourceFilter.value='';
      if (!p.series.some(seriesMatch)) islandFilter.value = '';
      if (season?.week && !season.matches(p.id,islandFilter.value)) season.set(0);
      if (!favorites.has(select.value)) starredOnly = false;
      for (const [id,btn] of cards) btn.setAttribute('aria-pressed', String(id === select.value));
      get('fg-gallery-selection').textContent = '已选 · ' + p.name;
      showFavorite();
      filter();
    }
    function reset() {
      season?.set(0);
      query.value = sleepFilter.value = islandFilter.value = sourceFilter.value = '';
      starredOnly = false;
      expanded = false;
      filter();
      query.focus({preventScroll:true});
    }
    function applyFilter() {
      expanded = false;
      filter();
      if (!exposed.length) return;
      if (!exposed.includes(select.value)) selectCard(exposed[0]);
      else if (islandFilter.value || sourceFilter.value) {
        const active=byId.get(select.value).series.filter(seriesMatch);
        get('enc-island').value = (active.find(s=>s.island===get('enc-island').value)||active[0]).island;
        get('enc-island').dispatchEvent(new Event('change',{bubbles:true}));
      }
    }
    sleepFilter.addEventListener('change',applyFilter);
    islandFilter.addEventListener('change',applyFilter);
    sourceFilter.addEventListener('change',applyFilter);
    onlyStars.addEventListener('click',() => {
      starredOnly = !starredOnly;
      applyFilter();
    });
    star.addEventListener('click',() => {
      const id = select.value;
      if (!byId.has(id)) return;
      favorites = starRecords.set(id,!favorites.has(id));
      showFavorite();
      filter();
    });
    window.addEventListener('storage',event => {
      if (event.key !== starKey && event.key !== null) return;
      loadStars();
      showFavorite();
      filter();
    });
    expand.addEventListener('click',() => {
      expanded = !expanded;
      filter();
      if (expanded) cards.get(exposed[0])?.focus({preventScroll:true});
      else get('fg-gallery-title').scrollIntoView({block:'nearest'});
    });
    clear.addEventListener('click',reset);
    function updateQuery(){expanded=false;filter();}
    document.addEventListener('atlas:translated',()=>{if (query.value) filter();});
    query.addEventListener('input',updateQuery);
    query.addEventListener('search',updateQuery);
    query.addEventListener('keydown',e=>{
      if(e.isComposing || e.keyCode===229)return;
      if(e.key==='Escape'&&query.value){e.preventDefault();reset();}
      if(e.key==='ArrowDown'&&exposed.length){e.preventDefault();cards.get(exposed[0]).focus();}
      if(e.key==='Enter'&&exposed.length===1){e.preventDefault();cards.get(exposed[0]).focus({preventScroll:true});selectCard(exposed[0],true);}
    });
    grid.addEventListener('keydown',e=>{
      const active=e.target.closest('[data-pokemon]');if(!active||!exposed.length)return;
      const i=exposed.indexOf(active.dataset.pokemon);
      const first=cards.get(exposed[0]), top=first.offsetTop;
      let cols=0;for(const id of exposed){if(Math.abs(cards.get(id).offsetTop-top)>2)break;cols++;}
      const targets={ArrowLeft:i-1,ArrowRight:i+1,ArrowUp:i-cols,ArrowDown:i+cols,Home:0,End:exposed.length-1};
      if(!Object.hasOwn(targets,e.key))return;
      e.preventDefault();cards.get(exposed[Math.max(0,Math.min(exposed.length-1,targets[e.key]))]).focus();
    });
    select.addEventListener('change',sync);
    if(sorted.length && sourceFilter)installComparison();
    sync();
  }
  if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',setup,{once:true});else setup();
})();

;
/* hunt.js */
(() => {
  const get = key => document.getElementById('hunt-' + key);
  const catalog = new Map(ENCOUNTER_CATALOG.map(p=>[String(p.id),p]));
  const species = get('species'), island = get('island');
  let powers = [], excluded = new Set();
  const buttons = Array.from('一二三四五六日', (day,i)=>{
    const b = document.createElement('button');
    b.type='button';
    b.innerHTML='<span>周'+day+'</span><b></b>';
    b.addEventListener('click',()=>{
      if (excluded.has(i)) excluded.delete(i);
      else excluded.add(i);
      draw();
      saveTarget();
    });
    get('days').append(b);
    return b;
  });
  const num=new Map((window.AtlasDex||[]).map(p=>[String(p.id),p.number]));
  const number=p=>p.dexNumber||p.dex||num.get(String(p.id))||p.id;
  for (const p of Array.from(catalog.values()).sort((a,b)=>number(a)-number(b))) species.add(new Option(p.name,p.id));
  const tag=document.createElement('span');
  tag.id='hunt-origin';
  tag.className='ec-source-chip';
  get('title').append(tag);
  const boost = document.createElement('p');
  boost.className = 'enc-season-hunt';
  boost.hidden = true;
  boost.textContent = '新年活动 · 所选周在该岛的相遇概率小幅提升，下方仍按平时概率估算。';
  get('explain').after(boost);
  const compare=document.createElement('a');
  compare.id='hunt-compare';
  compare.href='#enc-multi';
  compare.textContent='带入目标和夜晚，比较各岛一周概率 →';
  compare.addEventListener('click',event=>{
    if (event.defaultPrevented || event.ctrlKey || event.metaKey || event.shiftKey || event.altKey) return;
    document.getElementById('enc-multi')?.dispatchEvent(new CustomEvent('atlas:compare-week',{
      detail:{id:species.value,excluded:[...excluded],powers:powers.slice()}
    }));
  });
  get('total').after(compare);
  const huntKey='sleep-atlas.hunt.v1';
  function saveTarget() {
    try {
      localStorage.setItem(huntKey, JSON.stringify({species:species.value,island:island.value,excluded:[...excluded]}));
    } catch { /* Storage may be disabled. Keep this session usable. */ }
  }
  function restoreTarget() {
    let saved, legacy;
    try {
      saved=JSON.parse(localStorage.getItem(huntKey));
      if(!saved)legacy=JSON.parse(localStorage.getItem('sleep-atlas.week.v1'))?.draft;
    } catch { /* Restore defaults on a bad saved draft. */ }
    const id=saved?.species??legacy?.['hunt-species'];
    if(typeof id==='string'&&catalog.has(id)){
      species.value=id;
      if(Array.isArray(saved?.excluded)){
        excluded=new Set(saved.excluded.filter(i=>Number.isInteger(i)&&i>=0&&i<buttons.length));
      }
      selectIsland(saved?.island??legacy?.['hunt-island']);
      if(legacy)saveTarget();
    }else selectIsland();
  }
  let revision=0;
  function draw() {
    const entry = catalog.get(species.value);
    if (!entry) return;
    const curve=entry.series.find(s=>s.island===island.value);
    if(!curve)return;
    const monday=window.AtlasWeek?.dates?.()[0];
    const week=monday && window.AtlasSeason?.at(monday).week;
    boost.hidden=!window.AtlasSeasonEncounter?.boosted(week,entry.id,island.value);
    const token=++revision, key=AtlasBoot.sleep[entry.sleep];
    if(!AtlasBoot.has(key)){
      if(!powers.length||get('title').closest('[hidden]'))return;
      get('label').textContent='正在加载'+entry.name+'的相遇曲线…';
      get('value').textContent='—';get('explain').textContent=get('note').textContent=tag.textContent='';
      for(const b of buttons){b.disabled=true;b.lastElementChild.textContent='—';b.title=''}
      AtlasBoot.need(key).then(()=>{
        if(token===revision)draw();
      },()=>{
        if(token!==revision)return;
        const retry=document.createElement('button');
        retry.type='button';retry.textContent='重试';retry.onclick=draw;
        get('label').replaceChildren('相遇曲线加载失败，',retry);
      });
      return;
    }
    const {rows}=curve;
    tag.dataset.simulated=!!curve.simulated;
    tag.textContent=curve.simulated?'模拟估计':'RaenonX 原表';
    let miss=1, nights=0, gaps=0;
    buttons.forEach((btn,i)=>{
      const p=powers[i];
      const available = Number.isSafeInteger(p) && p>=rows[0][0]*100 && p<=rows.at(-1)[0]*100;
      const enabled=available&&!excluded.has(i);
      btn.disabled=!available;
      btn.setAttribute('aria-pressed',String(enabled));
      let caption='无数据';
      if (available) {
        const sample=rows.reduce((a,b)=>Math.abs(a[0]*100-p)<=Math.abs(b[0]*100-p)?a:b);
        if (enabled) {
          miss*=1-sample[1]/100;
          nights++;
        }
        caption=sample[1].toFixed(2)+'%';
        btn.title='睡意之力 '+p.toLocaleString('zh-CN')+' · 采样点 '+(sample[0]*100).toLocaleString('zh-CN');
      } else {gaps++;btn.title='睡意之力无效或超出已收录范围';}
      btn.lastElementChild.textContent=caption;
    });
    get('label').textContent=nights?entry.name+' · '+nights+' 晚 · 至少遇到一次的概率'+(curve.simulated?'（模拟）':''):gaps===buttons.length?'本周暂无可计算的夜晚':'请选择要计入的夜晚';
    const rounded=(100*(1-miss)).toFixed(2);
    get('value').textContent=!nights?'—':miss>0&&rounded==='100.00'?'>99.99%':rounded+'%';
    get('explain').textContent='沿用上方每日睡意之力（含好眠日倍率），按「'+island.value+'」和「'+entry.sleep+'」估算。点击日期可排除或重新计入。';
    get('note').textContent=(gaps?gaps+' 晚缺少有效采样，未计入。':'')+'按各晚相互独立估算，使用最近采样点。结果为 1 减去各晚都没遇到的概率，未计入活动出场率提升与熏香。';
  }
  function selectIsland(preferred) {
    const entry=catalog.get(species.value);
    const prior=preferred||island.value;
    island.replaceChildren(...entry.series.map(s=>new Option(s.island+(s.simulated?' · 模拟':' · 原表'),s.island)));
    if (entry.series.some(s=>s.island===prior)) island.value=prior;
    get('img').src=window.AtlasArt?.pokemon?.[entry.id]||entry.portrait||window.AtlasArt?.pokemon?.[number(entry)]||'';
    draw();
  }
  island.addEventListener('change',()=>{draw();saveTarget();});
  species.addEventListener('change',()=>{selectIsland();saveTarget();});
  document.addEventListener('atlas:week-powers',e=>{powers=e.detail;draw();});
  document.getElementById('enc-to-week').addEventListener('click',()=>{
    species.value=document.getElementById('enc-species').value;
    excluded.clear();
    selectIsland(document.getElementById('enc-island').value);
    saveTarget();
  });
  restoreTarget();
  // Also hydrate when the calculator bundle was deferred until after week.init().
  document.dispatchEvent(new Event('atlas:request-week-powers'));
})();
