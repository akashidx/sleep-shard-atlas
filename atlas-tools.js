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
    let editUnit=unit.value;
    const isPower=()=>unit.value==='power',current=()=>list.get(island.value);
    const hasNum=n=>typeof n==='number' && Number.isFinite(n);
    function binary(p){
      let lo=0,hi=points.length-1;while(lo<hi){const m=(lo+hi)>>1;if(points[m]<p)lo=m+1;else hi=m;}
      return lo>0 && p-points[lo-1]<=points[lo]-p?lo-1:lo;
    }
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
        item.b.textContent = count(row);
        item.c.textContent = row && hasNum(row[3]) ? fmt(row[3] * 100) + ' 颗' : '—';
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
      label(a,'start');for(let p=(Math.floor(a/step)+1)*step;p<b;p+=step)if(sx(p)-left>55 && w-right-sx(p)>68)label(p,'middle');if(b>a)label(b,'end');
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
    plot.addEventListener('pointermove',e=>{if(e.pointerType==='mouse'||e.buttons)pick(e);});plot.addEventListener('pointerdown',pick);
    plot.addEventListener('keydown',e=>{const k={ArrowLeft:idx-1,ArrowDown:idx-1,ArrowRight:idx+1,ArrowUp:idx+1,Home:0,End:points.length-1,PageUp:idx+10,PageDown:idx-10};if(Object.hasOwn(k,e.key)){e.preventDefault();selectAt(k[e.key]);}});
    species.addEventListener('change',changeSpecies);island.addEventListener('change',selectIsland);el('peak').addEventListener('click',()=>{if(current())selectAt(binary(current().peak));});
    input.addEventListener('input',refreshInput);input.addEventListener('blur',()=>{const n=parse(input.value);if(n!==null)input.value=fmt(n);});
    unit.addEventListener('change',()=>{
      if(unit.value===editUnit)return;editUnit=unit.value;text('input-label',isPower()?'输入睡意之力':'输入卡比兽能量');input.placeholder=isPower()?'例如 100,000,000':'例如 1,000,000';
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
    const starRecords = AtlasCollection(starKey, id => byId.has(id),get('enc-save-error'),'相遇收藏');
    function loadStars() { favorites = starRecords.load(); }
    loadStars();
    const norm=v=>String(v||'').normalize('NFKC').toLocaleLowerCase().replace(/[\s()（）·・\-]/g,'');
    function matches(p,raw){
      const term=norm(raw);if(!term)return true;
      const n=term.replace(/^(?:#|no\.?|全国图鉴(?:编号)?|图鉴(?:编号)?|编号)/,'');
      if(/^\d+$/.test(n)){const wanted=Number(n);return wanted===Number(dex(p))||wanted===Number(p.id);}
      const info=data.get(String(p.id));
      const words=[p.name,info?.name,info?.traditional,info?.english];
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
      const fmt = n => n.toLocaleString('en-US');
      const compact = n => n >= 1e8 && n % 1e6 === 0 ? n / 1e8 + '亿' :
        n >= 1e4 && n % 1e4 === 0 ? n / 1e4 + '万' : fmt(n);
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
      let initialized = false, onlySaved = false, power = null, lastDraw = '', frame;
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
        const entry = byId.get(select.value);
        current.hidden = full || !entry || selected.has(select.value);
        if (!current.hidden) current.textContent = '＋ 当前 · ' + entry.name;
        search.parentElement.hidden = full;
        stars.setAttribute('aria-pressed',String(onlySaved));
        choices.hidden = full || !(searching || onlySaved);
        choices.replaceChildren();
        if (choices.hidden) return;
        const found = sorted.filter(p => (!onlySaved || favorites.has(String(p.id))) &&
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
          search.value = '';
          onlySaved = false;
        }
        refresh();
      }
      function refresh() {
        const previous = order.value;
        order.replaceChildren(new Option('优先覆盖种数',''));
        if (selected.size > 1) {
          for (const id of selected) order.add(new Option('优先'+byId.get(id).name,id));
          if (selected.has(previous)) order.value = previous;
        }
        order.hidden = selected.size < 2;
        field('count').textContent = '已选 ' + selected.size + ' / ' + limit + ' 种';
        candidates();
        lastDraw = '';
        draw();
      }
      function inspect(id,name) {
        const curve = byId.get(id).series.find(s=>s.island === name);
        if (!curve) return;
        if (islandFilter.value && islandFilter.value !== name) islandFilter.value = '';
        if (!sourceMatch(curve)) sourceFilter.value = '';
        panel.open = false;
        selectCard(id);
        island.value = name;
        island.dispatchEvent(new Event('change',{bubbles:true}));
        get('enc-analysis').scrollIntoView({block:'start',behavior:'instant'});
        island.focus({preventScroll:true});
      }

      function draw() {
        if (!panel.open) return;
        const key = [power,order.value,unit.value].join('/');
        if (lastDraw === key) return;
        lastDraw = key;
        const targets = Array.from(selected,id => byId.get(id));
        const ranked = compareIslands(targets,islands,power,order.value,inPool);
        const grid = field('islands'), note = field('note'), result = field('result');
        field('basis').textContent = power === null ? '请在上方输入有效的非负整数' :
          '睡意之力 ' + fmt(power) + (unit.value==='energy' ? ' · 100 分' : '');
        panel.style.setProperty('--em-size',targets.length || 1);
        picks.replaceChildren();
        grid.replaceChildren();
        note.hidden = !ranked.length;
        field('hint').hidden = !ranked.length;
        for (const [i,p] of targets.entries()) {
          const btn = make('button');
          btn.dataset.remove = p.id;
          btn.setAttribute('aria-label','移除'+p.name+'，'+p.sleep);
          const samples = new Set(ranked.map(r=>r.cells[i].power).filter(Number.isFinite));
          const x = make('span','×');
          x.setAttribute('aria-hidden','true');
          btn.append(x,icon(p),make('b',p.name.replace(/（(.+?)(?:的样子)?）/,'·$1')),make('small',p.sleep));
          if (samples.size) btn.append(make('small',samples.size===1 ? compact([...samples][0]) : '各岛不同'));
          picks.append(btn);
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
        result.textContent = top.coverage ? (requested && !top.score ? requested.name+'暂无非零概率，改按覆盖排序' :
          leading + (targets.length === 1 ? ' · 最高 '+top.score.toFixed(2)+'%' : ' · 覆盖 '+top.coverage+'/'+targets.length+' 种')) :
          hasSample ? '当前采样点未见非零概率' : '该睡意之力暂无可比数据';
        field('hint').textContent = '每列按对应睡眠类型查最近的睡意之力采样点。覆盖仅计概率大于 0 的目标。点概率看曲线。' +
          (checked ? ' * 原表概率与预计只数不一致。' : '');
        const maxima = targets.map((_,i) => Math.max(...ranked.map(r=>r.cells[i].chance || 0)));
        for (const row of ranked) {
          const line = make('div');
          line.className = 'em-row';
          line.dataset.best = !!top.coverage && ties.includes(row);
          const label = make('div');
          label.append(make('b',row.island),make('small','覆盖 '+row.coverage+'/'+targets.length));
          line.append(label);
          for (const [i,c] of row.cells.entries()) {
            const target = targets[i];
            const valid = c.kind === 'value';
            const cell = make(valid ? 'button' : 'span');
            cell.dataset.kind = c.kind;
            cell.append(icon(target));
            if (valid) {
              const pc = (c.chance ? c.chance.toFixed(2) : '0')+'%'+(c.check ? '*' : '');
              cell.dataset.target = target.id;
              cell.dataset.island = row.island;
              cell.dataset.high = c.chance > 0 && c.chance === maxima[i];
              cell.title = target.name+' · '+row.island+' · '+target.sleep+' · 采样睡意之力 '+fmt(c.power);
              cell.setAttribute('aria-label',cell.title+'，'+(c.simulated?'模拟':'原表')+' '+pc+'，查看曲线');
              cell.append(make('b',pc));
            } else {
              const reason = c.kind==='absent' ? '不可出' : c.kind==='range' ? '超范围' : '无数据';
              cell.append(make('small',reason));
              cell.setAttribute('aria-label',target.name+' · '+row.island+' · '+reason);
            }
            if (c.simulated !== undefined) {
              const origin = make('small',c.simulated?'模拟':'原表');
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
        field('import').hidden = true;
        if (!initialized) {
          initialized = true;
          edit(select.value);
        } else {
          cancelAnimationFrame(frame);
          frame = requestAnimationFrame(draw);
        }
      });
      panel.addEventListener('toggle',candidates);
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
      current.addEventListener('click',()=>edit(select.value));
      order.addEventListener('change',draw);
      panel.addEventListener('click',e=>{
        const button = e.target.closest('button');
        if (!button) return;
        const {add,remove,target,island} = button.dataset;
        if (target) inspect(target,island);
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
          chip.textContent=source;
          chip.dataset.simulated=String(source!=='原表');
          const desc=filteredSeries.map(s=>s.island+' '+(s.simulated?'模拟':'原表')).join('，');
          card.title=entry.name+' · '+desc;
          card.setAttribute('aria-label',entry.name+'，图鉴编号 '+dex(entry)+'，'+desc);
        }
      }
      onlyStars.setAttribute('aria-pressed', String(starredOnly));
      clear.hidden = !(query.value || sleepFilter.value || islandFilter.value || sourceFilter.value || starredOnly);
      expand.hidden = filtered.length <= limit;
      expand.setAttribute('aria-expanded',String(expanded));
      expand.querySelector('span').textContent = expanded ? '收起图鉴' : '展开全部 ' + filtered.length + ' 种';
      const empty = get('fg-gallery-empty');
      empty.hidden = filtered.length > 0;
      empty.textContent = starredOnly && !favorites.size ? '还没有收藏。点宝可梦名称旁的星星即可收藏。' : '没有匹配的宝可梦，请换个关键词或清除筛选。';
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
      name.className='fg-gallery-name';name.textContent=p.name.replace(/（(.+?)(?:的样子)?）/,' · $1');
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
      if (!favorites.has(select.value)) starredOnly = false;
      for (const [id,btn] of cards) btn.setAttribute('aria-pressed', String(id === select.value));
      get('fg-gallery-selection').textContent = '已选 · ' + p.name;
      showFavorite();
      filter();
    }
    function reset() {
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
/* xp-core.js */
/* Pokémon Sleep / helper EXP. Values and event dates are documented in xp-sources.md. */
(function (root, factory) {
  const api = factory();
  if (typeof module === "object" && module.exports) module.exports = api;
  if (root) root.SleepXP = api;
})(typeof window === "object" ? window : null, function () {
  "use strict";
  const cap = 70;
  // Index = current level. Entry at 1 is zero because captured progress starts at Lv. 1.
  const baseTotal = [0,
    0,54,125,233,361,525,727,971,1245,1560,
    1905,2281,2688,3107,3536,3976,4430,4899,5382,5879,
    6394,6931,7489,8068,8668,9290,9933,10598,11284,11992,
    12721,13469,14235,15020,15823,16644,17483,18340,19215,20108,
    21018,21946,22891,23854,24834,25831,26846,27878,28927,29993,
    31355,32917,34664,36610,38805,41084,43488,46021,48687,51493,
    54358,57280,60257,63286,66363,69458,72574,75718,78907,82162
  ];
  // Dream Shards spent on one candy, using the level before it is fed.
  const price = [0,
    14,18,22,27,30,34,39,44,48,50,
    52,53,56,59,62,66,68,71,74,78,
    81,85,88,92,95,100,105,111,117,122,
    126,130,136,143,151,160,167,174,184,192,
    201,211,221,227,236,250,264,279,295,309,
    323,338,356,372,391,437,486,538,593,651,
    698,750,804,866,932,1004,1084,1173,1272
  ];
  const curves = Object.fromEntries(Object.entries({ normal:10, slow:15, legendary:18, mythical:22 })
    .map(([key, tenths]) => [key, baseTotal.map(x => Math.floor((x * tenths + 5) / 10))]));
  const modes = Object.freeze({
    normal:Object.freeze({xp:1,shards:1}),
    boost:Object.freeze({xp:2,shards:5}),
    mini:Object.freeze({xp:2,shards:4})
  });
  const natureValues = { normal:[40,35,25], up:[47,41,30], down:[33,29,21] };
  function integer(n, low, high, label) {
    if (!Number.isSafeInteger(n) || n < low || n > high)
      throw new RangeError(label + (high === Number.MAX_SAFE_INTEGER ? "须为非负整数。" : "须为 " + low + " 至 " + high + " 的整数。"));
    return n;
  }
  function choose(map, key, label) {
    if (typeof key !== "string" || !Object.prototype.hasOwnProperty.call(map, key))
      throw new TypeError("请选择有效的" + label + "。");
    return map[key];
  }
  function tenths(value, label) {
    if (!Number.isFinite(value) || value < 1 || value > 10 || Math.round(value * 10) / 10 !== value)
      throw new RangeError(label + "须为 1 至 10，最多一位小数。");
    return value * 10;
  }
  function candyRates(mode) {
    const event = typeof mode === "string" ? choose(modes, mode, "糖果模式") : mode;
    if (!event || typeof event !== "object" || Array.isArray(event))
      throw new TypeError("请选择有效的糖果模式。");
    return {xp:tenths(event.xp, "经验倍率"), shards:tenths(event.shards, "碎片倍率")};
  }
  function need(group, level) {
    const curve = choose(curves, group, "经验类型");
    integer(level, 1, cap, "等级");
    return level === cap ? 0 : curve[level + 1] - curve[level];
  }
  function create(group, level, remaining) {
    const span = need(group, level);
    if (remaining === undefined) remaining = span;
    integer(remaining, level === cap ? 0 : 1, span, "距下一级的经验");
    return Object.freeze({ group, level, remaining, total:curves[group][level] + span - remaining });
  }
  function fromTotal(group, total) {
    const curve = curves[group];
    let low = 1, high = cap;
    while (low < high) {
      const mid = Math.ceil((low + high) / 2);
      if (curve[mid] <= total) low = mid;
      else high = mid - 1;
    }
    return create(group, low, low === cap ? 0 : curve[low + 1] - total);
  }
  function checkedState(input) {
    if (!input || typeof input !== "object") throw new TypeError("请填写起始等级和经验。");
    return create(input.group, input.level, input.remaining);
  }
  function applyExp(input, exp) {
    const state = checkedState(input);
    integer(exp, 0, Number.MAX_SAFE_INTEGER, "获得经验");
    const ceiling = curves[state.group][cap];
    return fromTotal(state.group, state.total + Math.min(ceiling - state.total, exp));
  }
  function feed(input, qty, to, nature, mode, wallet = Infinity) {
    const start = checkedState(input);
    const rates = candyRates(mode);
    const values = choose(natureValues, nature, "经验性格");
    let state = start, used = 0, shards = 0, awarded = 0;
    while (used < qty && state.level < to) {
      // Round each candy first. Multiplying by integer tenths avoids errors such as 25 × 2.3 < 57.5.
      const base = values[state.level < 25 ? 0 : state.level < 30 ? 1 : 2];
      const each = Math.round(base * rates.xp / 10);
      const cost = Math.round(price[state.level] * rates.shards / 10);
      const take = Math.min(qty - used, Math.ceil(state.remaining / each), Math.floor((wallet - shards) / cost));
      if (!take) break;
      const amount = take * each;
      used += take;
      shards += take * cost;
      awarded += amount;
      state = fromTotal(state.group, Math.min(curves[state.group][cap], state.total + amount));
    }
    const exp = state.total - start.total;
    return {state, used, shards, exp, unused:Number.isFinite(qty) ? qty - used : 0, overflow:awarded - exp};
  }
  function candy(input, qty, nature = "normal", mode = "normal") {
    integer(qty, 0, Number.MAX_SAFE_INTEGER, "糖果数量");
    return feed(input, qty, cap, nature, mode);
  }
  // Stop before the first unaffordable candy. A missing balance is unconstrained.
  function affordable(input, qty, {stock, wallet} = {}, nature = "normal", mode = "normal") {
    integer(qty, 0, Number.MAX_SAFE_INTEGER, "糖果数量");
    if (stock !== undefined) integer(stock, 0, Number.MAX_SAFE_INTEGER, "现有糖果数量");
    if (wallet !== undefined) integer(wallet, 0, Number.MAX_SAFE_INTEGER, "现有梦之碎片");
    const run = feed(input, Math.min(qty, stock ?? Infinity), cap, nature, mode, wallet);
    return {...run, unused:qty - run.used};
  }
  function target(input, level, nature = "normal", mode = "normal") {
    integer(level, 1, cap, "目标等级");
    return feed(input, Infinity, level, nature, mode);
  }
  function quick({group, level, remaining = 0, goal, nature = "normal", mode = "normal"} = {}) {
    integer(level, 1, cap - 1, "当前等级");
    integer(goal, level + 1, cap, "目标等级");
    const start = create(group, level, remaining === 0 ? undefined : remaining);
    const result = target(start, goal, nature, mode);
    const required = curves[group][goal] - start.total;
    // Continuous nap equivalents. The planner handles withdrawal rules and individual stays.
    const factor = nature === "up" ? 118 : 100;
    const normalRate = 150 * factor / 100, boostRate = 600 * factor / 100;
    const normalDays = required / normalRate, boostDays = required / boostRate;
    const nap = {normalDays, boostDays, tickets:boostDays / 7, normalRate, boostRate};
    return {...result, required, nap};
  }
  return Object.freeze({cap, modes, need, create, applyExp, candy, affordable, target, quick});
});

;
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
/* xp-ui.js */
(() => {
  'use strict';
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
      link.download=name+'.json';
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
  }
  if(document.readyState==='loading') document.addEventListener('DOMContentLoaded',init,{once:true});else init();
})();

;
/* dex.js */
(() => {
  'use strict';

  const root = document.getElementById('dex');
  if (!root) return;
  const get = key => document.getElementById('dex-' + key);
  const catalog = window.AtlasDex;
  const art = window.AtlasArt;
  const foods = window.KitchenData?.foods;
  if (!catalog || !foods || !art) {
    get('filters').hidden = get('sort').hidden = get('pages').hidden = true;
    get('count').textContent = '图鉴数据尚未加载，请刷新页面。';
    return;
  }
  const encounters = new Map((window.ENCOUNTER_CATALOG || []).map(p => [String(p.id),p.series.filter(s=>(s.rowCount??s.rows?.length))]));
  const encounterId = p => p.id.replace(/^(71[01])-[234]$/, '$1');
  const grouped = p => /^(710|711)$/.test(encounterId(p));
  const carry = p => window.AtlasEval?.baseCarry?.(p) ?? p.carry;
  const byId = new Map(catalog.map(p => [p.id, p]));
  const islands = {
    1:'萌绿之岛', 2:'天青沙滩', 3:'灰褐洞窟', 4:'白花雪原', 5:'宝蓝湖畔',
    6:'黄金旧发电厂', 7:'琥褐溪谷', 10001:'萌绿之岛 EX', 10002:'天青沙滩 EX'
  };
  const growth = ['', '普通', '大器晚成', '传说', '幻兽'];
  const palettes = {
    '草':'#dcf6e5', '虫':'#e9f4ce', '火':'#ffe5d7', '水':'#daf1ff', '电':'#fff1c0',
    '毒':'#f0e2fb', '冰':'#d6f6f9', '幽灵':'#e8e1fe', '岩石':'#f4eadb', '地面':'#f7e6d6',
    '超能力':'#fbe4f2', '妖精':'#ffe2ee', '恶':'#e5e8f5', '龙':'#dce5ff',
    '飞行':'#e3edff', '钢':'#e5eff6', '格斗':'#ffdfde', '一般':'#f5eddf'
  };
  const sheet = get('sheet');
  const home = sheet.parentElement;
  const pageSize = 24;
  let specialty = '', page = 1, matches = catalog;
  const picks = new Set();

  const code = p => '#' + String(p.number).padStart(3, '0');
  const label = p => p.name.replace(/（(.+)）$/, '<small>$1</small>');
  const norm = str => str.normalize('NFKC').toLowerCase().replace(/[\s·()]/g,'');
  const rate = n => n === null ? '暂无数据' : n + '%';
  const interval = sec => Math.floor(sec/60) + '分' + (sec%60 ? sec%60 + '秒' : '');
  const metric = p => {
    switch (get('sort').value) {
      case 'carry': return '携带 ' + carry(p);
      case 'foodRate': return '食材 ' + rate(p.foodRate);
      case 'skillRate': return '技能 ' + rate(p.skillRate);
      default: return '<span class="dex-duration" aria-label="基础帮忙间隔 ' + interval(p.seconds) +
        '" title="基础帮忙间隔"><svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="9"/><path d="M12 7v5l4 2"/></svg>' + interval(p.seconds) + '</span>';
    }
  };
  const image = (p, size = 88) => '<img loading="lazy" decoding="async" src="' + art.pokemon[p.id] + '" alt="" width="' + size + '" height="' + size + '">';
  const compareIcon = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 7h15l-4-4m5 14H5l4 4"/></svg>';
  const tick = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="m5 12 5 5L20 7"/></svg>';

  for (const [id, name] of Object.entries(islands)) get('island').add(new Option(name, id));
  for (const [id, name] of Object.entries(foods)) get('food').add(new Option(name, id));
  for (const type of Object.keys(palettes)) get('type').add(new Option(type, type));

  function updateSelection() {
    for (const btn of document.querySelectorAll('#dex [data-pick], #dex-sheet [data-pick]')) {
      const id = btn.dataset.pick, active = picks.has(id);
      const action = active ? '移出对比' : '加入对比';
      btn.disabled = picks.size === 2 && !active;
      btn.setAttribute('aria-pressed', String(active));
      btn.setAttribute('aria-label', action + ' · ' + byId.get(id).name);
      btn.title = btn.disabled ? '请先移除一个对比对象' : action;
      btn.innerHTML = (active ? tick : compareIcon) + (btn.closest('dialog') ? action : active ? '已选' : '对比');
    }
    get('tray').hidden = !picks.size;
    get('compare').disabled = picks.size !== 2;
    get('compare').textContent = picks.size === 2 ? '查看对比' : '再选一只';
    get('picks').innerHTML = Array.from(picks, id => {
      const p = byId.get(id);
      return '<button type="button" data-drop="' + id + '" aria-label="移除' + p.name + '" title="移除' + p.name + '">' +
        image(p,36) + '<span>' + p.name + '</span><b>×</b></button>';
    }).join('');
  }

  function drawPage() {
    const max = Math.max(1, Math.ceil(matches.length / pageSize));
    get('count').textContent = matches.length + ' 个图鉴条目';
    get('pages').hidden = max === 1;
    get('page').replaceChildren();
    for (let i = 1; i <= max; i++) get('page').add(new Option(i + ' / ' + max + ' 页', i));
    get('page').value = page;
    get('prev').disabled = page === 1;
    get('next').disabled = page === max;
    get('empty').hidden = matches.length > 0;
    get('grid').innerHTML = matches.slice((page-1)*pageSize, page*pageSize).map(p =>
      '<article class="dex-card" style="--dex-tint:' + palettes[p.type] + '">' +
      '<button type="button" data-entry="' + p.id + '" aria-haspopup="dialog">' +
        '<span class="dex-code">' + code(p) + '</span><span class="dex-orbit">' + image(p) + '</span>' +
        '<strong>' + label(p) + '</strong><span class="dex-card-info"><span>' + p.specialty + '</span>' + metric(p) + '</span>' +
      '</button><button type="button" data-pick="' + p.id + '"></button></article>'
    ).join('');
    updateSelection();
  }

  function filter() {
    const q = norm(get('query').value);
    const dexNumber = q.match(/^(?:#|no\.?|编号|图鉴|全国图鉴)?(\d+)(-\d+)?$/);
    const map = Number(get('island').value), food = Number(get('food').value);
    const sleep = get('sleep').value, type = get('type').value;
    matches = catalog.filter(p => {
      if (map && !p.maps.includes(map)) return false;
      if (sleep && p.sleep !== sleep || type && p.type !== type || specialty && p.specialty !== specialty) return false;
      if (food && !Object.values(p.ingredients).some(row => row.some(([id]) => id === food))) return false;
      if (!q) return true;
      if (dexNumber) {
        const number = Number(dexNumber[1]);
        return (!dexNumber[2] && p.number === number) || p.id === String(number) + (dexNumber[2] || '');
      }
      return [p.name, p.traditional, p.english, p.skill, p.fruit].some(text => norm(text).includes(q));
    });
    const sort = get('sort').value;
    if (sort === 'speed') matches.sort((a,b) => a.seconds - b.seconds);
    else if (sort === 'carry') matches.sort((a,b) => carry(b)-carry(a));
    else if (sort !== 'number') matches.sort((a,b) => (b[sort] ?? -1) - (a[sort] ?? -1));
    for (const item of root.querySelectorAll('[data-spec]')) item.setAttribute('aria-pressed', String(item.dataset.spec === specialty));
    page = 1;
    drawPage();
  }

  function reset() {
    for (const el of get('filters').querySelectorAll('input, select')) el.value = '';
    specialty = '';
    get('sort').value = 'number';
    filter();
    get('query').focus({preventScroll:true});
  }
  function movePage(next) {
    page = next;
    drawPage();
    get('results').scrollIntoView({block:'start', behavior:'instant'});
    get('grid').querySelector('[data-entry]')?.focus({preventScroll:true});
  }
  function ingredients(p, lv) {
    return '<span class="dex-foods">' + p.ingredients[lv].map(([id, qty]) =>
      '<button type="button" data-dex-food="' + id + '" class="dex-food" title="查看食材图鉴"><img loading="lazy" decoding="async" alt="" src="' + art.food[id] + '" width="23" height="23">' + foods[id] +
      ' <b>×' + qty + '</b></button>'
    ).join('') + '</span>';
  }
  function mapNames(p) {
    return p.maps.map(id => islands[id]).join('、') || '未收录常驻岛屿';
  }
  // Index the first rank for each island and star count, independent of probability coverage.
  const thresholds = new Map();
  for (const [map, area] of Object.entries(window.AtlasStyles.islands)) {
    for (const [rank, energy, indexes] of area.levels) {
      for (const index of indexes) {
        const [id, , stars] = window.AtlasStyles.styles[index];
        const key = String(id);
        if (!thresholds.has(key)) thresholds.set(key,new Map());
        const row = thresholds.get(key);
        if (!row.has(map)) row.set(map,{});
        row.get(map)[stars] ??= {rank,energy};
      }
    }
  }
  function styleMatrix(p) {
    const entries = thresholds.get(encounterId(p));
    if (!entries) return '<h3>出现岛屿</h3><p>'+mapNames(p)+'</p>';
    const rows = [...entries].sort((a,b)=>Math.min(...Object.values(a[1]).map(v=>v.energy))-Math.min(...Object.values(b[1]).map(v=>v.energy)));
    return '<h3>各岛睡姿门槛</h3><p class="dex-sub">点选段位查看解锁能量与睡姿。横线表示常规表中未收录。</p>' +
      '<table class="dex-ranks"><thead><tr><th scope="col">研究岛屿</th>'+[1,2,3,4].map(n=>'<th scope="col">'+n+' 星</th>').join('')+
      '</tr></thead><tbody>'+rows.map(([map,levels])=>'<tr><th scope="row">'+islands[map]+'</th>'+
      [1,2,3,4].map(n=> {
        if (!levels[n]) return '<td>—</td>';
        const {rank,energy}=levels[n];
        return '<td><button type="button" data-map="'+map+'" data-energy="'+energy+'" data-mon="'+encounterId(p)+'" data-star="'+n+'" title="'+energy.toLocaleString('zh-CN')+' 能量">'+rank+'</button></td>';
      }).join('')+'</tr>').join('')+'</tbody></table>';
  }
  const stats = [
    ['基础帮忙间隔', p => interval(p.seconds)], ['基础携带量', carry],
    ['食材率', p => rate(p.foodRate)], ['技能率', p => rate(p.skillRate)],
    ['树果', p => '<button type="button" data-dex-berry="'+p.type+'" title="查询各级树果能量">'+p.fruit + ' ×' + p.berryQty+'</button>'], ['主技能', p => p.skill.replace('(X)','（固定值）').replace('(X~Y)','（范围值）')],
    ['友好点数', p => p.friendship], ['经验类型', p => growth[p.expType]]
  ];
  function showSheet(title, content) {
    get('sheet-title').textContent = title;
    get('content').innerHTML = content;
    if (!sheet.open) sheet.showModal();
    get('close').focus({preventScroll:true});
    sheet.scrollTop = 0;
    get('content').scrollTop = 0;
  }
  function related(p) {
    const ids = [p.previous, ...p.next].filter(id => byId.has(id));
    if (!ids.length) return '';
    return '<h3>进化关系</h3><div class="dex-related">' + ids.map(id => {
      const other = byId.get(id);
      return '<button type="button" data-entry="' + id + '">' + image(other,32) + '<span><small>' +
        (p.previous === id ? '进化前' : '可进化为') + '</small>' + other.name + '</span></button>';
    }).join('') + '</div>';
  }
  function details(p) {
    sheet.classList.remove('dex-compare-open');
    const id=encounterId(p), series=encounters.get(id)||[];
    const source = series.every(s=>s.simulated) ? '模拟估算' : series.some(s=>s.simulated) ? '含模拟估算' : '';
    const detail = [grouped(p)?'合并尺寸':'',source].filter(Boolean).join(' · ');
    const button = series.length ? '<button type="button" data-encounter="' + id + '">查看出现概率' + (detail?'（'+detail+'）':'') + '</button>' : '';
    const rating = typeof window.visitRating==='function' ? '<button type="button" data-rate="'+p.id+'">评级此宝可梦</button>' : '';
    showSheet(code(p) + ' · ' + p.name,
      '<div class="dex-profile" style="--dex-tint:' + palettes[p.type] + '">' + image(p,112) +
        '<div><h3>' + p.name + '</h3><p lang="en">' + p.english + '</p>' +
        '<div class="dex-tags"><span>' + p.type + '</span><span>' + p.specialty + '专长</span><span>' + p.sleep + '</span></div></div></div>' +
      (series.length?'':'<p class="dex-sub">'+(p.name.includes('万圣节')||p.name.includes('佳节')?'节日限定造型':'特殊获取的宝可梦')+'暂缺常规岛屿的相遇数据。</p>')+
      '<div class="dex-sheet-actions">'+rating+button+'<button type="button" data-pick="' + p.id + '"></button>' +
        '<button type="button" data-train="'+p.expType+'" title="在简易计算中使用该宝可梦的经验类型，保留已有培养计划">计算培养成本</button>'+
        '<a target="_blank" rel="noopener noreferrer" href="https://pks.raenonx.cc/zh/pokedex/' + p.id + '">查看原图鉴</a></div>' +
      '<dl class="dex-stats">' + stats.map(([label, value]) => '<div><dt>' + label + '</dt><dd>' + (label==='主技能'?'<button type="button" data-skill-jump title="查看逐级效果">'+value(p)+'</button>':value(p)) + '</dd></div>').join('') + '</dl>' +
      window.AtlasSkillPanel(p) +
      '<h3>食材解锁</h3><p class="dex-sub">每个等级列出可解锁的食材及单次收集数量。</p>' +
      [1,30,60].map(lv => '<div class="dex-level"><strong>Lv. ' + lv + '</strong>' + ingredients(p,lv) + '</div>').join('') +
      styleMatrix(p) + related(p));
    updateSelection();
  }

  function compare() {
    const pair = Array.from(picks, id => byId.get(id));
    if (pair.length !== 2) return;
    sheet.classList.add('dex-compare-open');
    const rows = [
      ['属性', p => p.type], ['专长', p => p.specialty], ['睡眠类型', p => p.sleep], ...stats,
      ...[1,30,60].map(lv => ['Lv. ' + lv + ' 食材', p => ingredients(p,lv)]),
      ['出现岛屿',mapNames]
    ];
    showSheet('宝可梦对比',
      '<table class="dex-side"><thead><tr><th scope="col">基础信息</th>' +
      pair.map(p => '<th scope="col"><button type="button" data-entry="' + p.id + '">' + image(p,80) + label(p) + '</button></th>').join('') +
      '</tr></thead><tbody>' + rows.map(([label, value]) =>
        '<tr><th scope="row">' + label + '</th>' + pair.map(p => '<td>' + value(p) + '</td>').join('') + '</tr>'
      ).join('') + '</tbody></table>');
  }

  function navigate(view) {
    const link = document.querySelector(':is(#atlas-navigation,.night-tabs) a[href="#' + view + '"]');
    if (link) link.click();
    else location.hash = view;
  }
  window.findIngredientHelpers = id => {
    if (!foods[id]) return;
    window.openDexResource?.('pokemon');
    navigate('dex');
    reset();
    get('food').value = id;
    filter();
    requestAnimationFrame(() => get('filters').scrollIntoView({block:'start',behavior:'instant'}));
  };
  // A global search result opens the main catalogue, even when invoked from the lab.
  let globalSearch=false;
  document.getElementById('search-results')?.addEventListener('click',()=>{
    globalSearch=true;
    setTimeout(()=>{globalSearch=false;},0);
  },true);
  function mountSheet(inLab) {
    sheet.classList.toggle('dex-portal',inLab);
    const target=inLab?document.body:home;
    if(sheet.parentElement!==target) target.append(sheet);
  }
  sheet.addEventListener('close',()=>{if(!sheet.open)mountSheet(false);});
  const lab=document.getElementById('lab');
  if(lab) new MutationObserver(()=>{
    if(lab.hidden && sheet.open && sheet.classList.contains('dex-portal'))sheet.close();
  }).observe(lab,{attributes:true,attributeFilter:['hidden']});
  window.openAtlasDex = id => {
    const entry = byId.get(String(id));
    if (!entry) return false;
    if (lab&&!lab.hidden&&!globalSearch) {
      mountSheet(true);
      details(entry);
      return true;
    }
    mountSheet(false);
    if (root.hidden) navigate('dex');
    requestAnimationFrame(() => { if (!root.hidden) details(entry); });
    return true;
  };
  function togglePick(id) {
    if (picks.has(id)) picks.delete(id);
    else if (picks.size < 2) picks.add(id);
    updateSelection();
    if (picks.size === 2) compare();
    else if (sheet.open) sheet.close();
  }
  get('query').addEventListener('input', filter);
  get('query').addEventListener('keydown', e => {
    if (e.isComposing) return;
    if (e.key === 'Enter' && matches.length === 1) details(matches[0]);
    if (e.key === 'ArrowDown' && matches.length) {
      e.preventDefault();
      get('grid').querySelector('[data-entry]').focus();
    }
  });
  get('filters').addEventListener('change', e => { if (e.target.tagName === 'SELECT') filter(); });
  get('sort').addEventListener('change',filter);
  get('page').addEventListener('change', () => movePage(Number(get('page').value)));
  get('prev').addEventListener('click', () => movePage(page - 1));
  get('next').addEventListener('click', () => movePage(page + 1));
  get('reset').addEventListener('click',reset);
  get('show-all').addEventListener('click',reset);
  get('clear').addEventListener('click', () => { picks.clear(); updateSelection(); });
  get('compare').addEventListener('click',compare);
  get('close').addEventListener('click', () => sheet.close());
  sheet.addEventListener('click', e => {
    if (e.target !== sheet) return;
    const box = sheet.getBoundingClientRect();
    if (e.clientX < box.left || e.clientX > box.right || e.clientY < box.top || e.clientY > box.bottom) sheet.close();
  });
  function handleAction(e) {
    const button = e.target.closest('button');
    if (!button) return;
    const {spec, entry, pick, drop, encounter} = button.dataset;
    const {dexBerry,dexFood}=button.dataset;
    if (dexBerry || dexFood) {
      sheet.close();
      window.openDexResource?.(dexBerry?'berry':'food',dexBerry||dexFood);
      return;
    }
    const {map,energy,mon,star,train,rate}=button.dataset;
    if(rate) {
      sheet.close();
      const current=window.getRating?.();
      window.visitRating(rate,current?.id===rate?current.config:undefined);
      return;
    }
    if (train) {
      sheet.close();
      const key=['','normal','slow','legendary','mythical'][train];
      navigate('experience');
      if (key) document.querySelector('#xp-target-panel [data-xgroup="'+key+'"]')?.click();
    }
    if (map) {
      sheet.close();
      window.setStyleSearch(map, energy, mon, star);
      navigate('styles');
      requestAnimationFrame(() => document.getElementById('styles').scrollIntoView({block:'start',behavior:'instant'}));
    }
    if (spec !== undefined) { specialty = spec; filter(); }
    if (entry) details(byId.get(entry));
    if (pick || drop) togglePick(pick || drop);
    if (encounter) {
      sheet.close();
      navigate('encounter');
      const select = document.getElementById('enc-species');
      select.value = encounter;
      select.dispatchEvent(new Event('change',{bubbles:true}));
      requestAnimationFrame(() => document.querySelector('#encounter .enc-species')?.scrollIntoView({block:'start',behavior:'instant'}));
    }
  }
  root.addEventListener('click',handleAction);
  sheet.addEventListener('click',e=>{if(!root.contains(sheet))handleAction(e);});
  new MutationObserver(() => {
    if (root.hidden && sheet.open) sheet.close();
  }).observe(root, {attributes:true, attributeFilter:['hidden']});
  filter();
})();

;
/* dex-resources.js */
// Shared catalogue tabs. Keep the Pokémon grid, filters and comparison picks mounted.
(() => {
  'use strict';
  const root=document.getElementById('dex'), title=document.getElementById('dex-title');
  const {AtlasDex:dex, AtlasArt:art, KitchenData:kitchen, AtlasEval:engine}=window;
  if (!root || !title || !dex || !art || !kitchen || !engine) return;
  const short=title.nextElementSibling, intro=short.textContent;
  const types=['一般','火','水','电','草','冰','格斗','毒','地面','飞行','超能力','虫','岩石','幽灵','龙','恶','钢','妖精'];
  const colors=['#f7edda','#ffe4d8','#d9edff','#fff0b9','#dcf4d7','#dcf3fb','#ffdfdc','#f1e2ff','#f6e6d8','#deebff','#fce2eb','#ebf3ce','#f7e8d1','#e9e2ff','#dce7ff','#e8e7f5','#dfedf4','#ffe4ef'];
  const aliases=['','','','','土豆 马铃薯','','','香肠 豆肉','牛奶','蜂蜜','','','西红柿','','','','','','','牛油果 鳄梨'];
  const groups=['全部','咖喱与浓汤','沙拉','点心与饮料'];
  const berryPower=(base,level)=>Math.round(Math.max(base+level-1,base*Math.pow(1.025,level-1)));
  const number=n=>n.toLocaleString('zh-CN');
  const photo=(src,w)=>'<img loading="lazy" decoding="async" alt="" width="'+w+'" height="'+w+'" src="'+src+'">';
  const button=(attr,label)=>'<button type="button" '+attr+'>'+label+'</button>';
  const helperOrder=(a,b)=>b.berryQty-a.berryQty || a.seconds-b.seconds || a.number-b.number;
  const slots=(p,id)=>[1,30,60].map(lv=>p.ingredients[lv]?.find(row=>row[0]===id)?.[1] || 0);
  const firstSlot=(p,id)=>slots(p,id).findIndex(Boolean);
  const lists={
    berry:types.map((type,i)=>{
      const sources=dex.filter(p=>p.type===type).sort(helperOrder);
      return {id:type,type,art:art.berry[i+1],name:sources[0].fruit,base:engine.berryBase[type],sources,color:colors[i]};
    }),
    food:Object.entries(kitchen.foods).map(([key,name])=>{
      const id=Number(key);
      const sources=dex.filter(p=>firstSlot(p,id)!==-1).sort((a,b)=>firstSlot(a,id)-firstSlot(b,id) ||
        (b.specialty==='食材')-(a.specialty==='食材') || b.foodRate-a.foodRate || a.number-b.number);
      const recipes=kitchen.recipes.filter(r=>r.ingredients.some(([i])=>i===id)).sort((a,b)=>b.energy-a.energy);
      return {id:key,name,art:art.food[id],base:engine.foodBase[id],sources,recipes,color:['#e4f4dc','#f9e7d8','#ffefc8','#dbeeff'][id%4]};
    })
  };
  const books={pokemon:['宝可梦',dex.length],berry:['树果',lists.berry.length],food:['食材',lists.food.length]};
  const selected={berry:lists.berry.find(p=>p.type==='电'),food:lists.food[0]};
  let book='pokemon',level=60,category=0,section='recipes',filterText='',order='default',sourceLimit=12;
  const tabs=document.createElement('div');
  document.getElementById('dex-notes')?.insertAdjacentHTML('beforeend',
    '<p>树果基础能量由帮手属性决定。每升一级按基础值加 1 或从基础值起每级增长 2.5% 复利计算，取两者中较高的数值并四舍五入。卡比兽喜好的树果再乘 2。可对照 <a href="https://www.serebii.net/pokemonsleep/berries/grepaberry.shtml" target="_blank" rel="noopener noreferrer">Serebii 逐级能量表</a>。</p>'+
    '<p>食材的基础能量为单个食材的能量。料理按初始等级列出，不含额外食材、场地和大成功加成。来源宝可梦按食材槽筛选，不含通过主技能获取的食材。</p>');
  tabs.className='dr-tabs';
  tabs.setAttribute('role','group');
  tabs.setAttribute('aria-label','切换图鉴');
  tabs.innerHTML=Object.entries(books).map(([key,[name,count]],i)=>
    button('data-book="'+key+'" aria-pressed="'+(i===0)+'"',photo([art.pokemon['25'],art.berry[4],art.food[5]][i],30)+
      '<span>'+name+'</span><small>'+count+'</small>')).join('');
  const panel=document.createElement('div');
  panel.id='dr-panel';
  panel.hidden=true;
  panel.innerHTML='<aside id="dr-index" class="dr-index"><div class="dr-search"><input id="dr-query" type="search" autocomplete="off">'+
    '<select id="dr-sort" aria-label="图鉴排序"><option value="default">默认顺序</option><option value="power">能量优先</option><option value="sources">来源最多</option></select></div>'+
    '<div class="dr-list"></div></aside><div class="dr-main"><div class="dr-picker">'+
    button('data-move="-1" aria-label="上一项"','‹')+'<select id="dr-pick" aria-label="选择图鉴条目"></select>'+
    button('data-move="1" aria-label="下一项"','›')+button('class="dr-all" aria-expanded="false" aria-controls="dr-index"','总览')+
    '</div><div class="dr-detail"></div><div class="dr-results"></div></div>';
  document.getElementById('dex-filters').before(tabs,panel);
  const get=selector=>panel.querySelector(selector);
  const search=get('#dr-query'), picker=get('#dr-pick'), list=get('.dr-list'), detail=get('.dr-detail'), results=get('.dr-results');
  const power=x=>book==='berry'?berryPower(x.base,level):x.base;
  const show=key=>{for (const b of tabs.children) b.setAttribute('aria-pressed',String(key===b.dataset.book));};
  function matches(x){
    if (!filterText) return true;
    const names=x.sources.map(p=>p.name+' '+p.english+' '+p.traditional).join(' ');
    const type=x.type?x.type+'系 '+x.type+'属性':aliases[Number(x.id)];
    const keys=[x.name,type,names].join(' ').normalize('NFKC').toLowerCase();
    return filterText.split(/\s+/).every(term=>keys.includes(term));
  }
  function entries(){
    const rows=lists[book].filter(matches);
    if (order==='power') rows.sort((a,b)=>power(b)-power(a));
    if (order==='sources') rows.sort((a,b)=>b.sources.length-a.sources.length);
    return rows;
  }
  function renderList(){
    const rows=entries();
    list.innerHTML=rows.map(x=>button('data-pick-resource="'+x.id+'" aria-pressed="'+(x===selected[book])+'"',
      photo(x.art,38)+'<span><strong>'+x.name+'</strong><small>'+(order==='sources'?
        '来源 <b>'+x.sources.length+'</b> 只':(x.type?x.type+' · Lv.'+level+' · ':'基础 ')+'<b>'+power(x)+'</b>')+
      '</small></span>')).join('') ||
      '<p class="dr-none">没有匹配项。'+button('data-reset-resources','清除搜索')+'</p>';
    const current=selected[book], matched=rows.includes(current);
    picker.innerHTML=rows.map(x=>'<option value="'+x.id+'">'+x.name+(x.type?' · '+x.type+'属性':'')+'</option>').join('');
    if (!matched) {
      const opt=new Option(current.name,current.id);
      opt.disabled=true;
      picker.prepend(opt);
    }
    picker.value=current.id;
    picker.disabled=!rows.length;
    for (const b of panel.querySelectorAll('[data-move]')) b.disabled=!rows.length || (matched && rows.length===1);
    get('.dr-all').textContent=filterText?'筛选 '+rows.length:'总览';
  }
  function levelCells(){
    return Array.from({length:100},(_,i)=>button('data-choose-level="'+(i+1)+'" aria-pressed="'+(level===i+1)+'"',
      '<small>Lv.'+(i+1)+'</small><b>'+berryPower(selected.berry.base,i+1)+'</b>')).join('');
  }
  function renderDetail(){
    const x=selected[book], berry=book==='berry';
    const keepChartOpen=detail.querySelector('.dr-chart')?.open;
    const badge=berry ? x.type+'属性' : x.recipes.length+' 道料理';
    const meta=berry ? '<div><span>单颗能量</span><b id="dr-energy">'+power(x)+'</b></div>'+
      '<div><span>喜好 ×2</span><b id="dr-loved">'+2*power(x)+'</b></div>' :
      '<div><span>基础能量</span><b>'+x.base+'</b></div><div><span>来源宝可梦</span><b>'+x.sources.length+'</b></div>';
    detail.style.setProperty('--dr-color',x.color);
    detail.innerHTML='<div class="dr-lead">'+photo(x.art,90)+'<div class="dr-title"><small>'+badge+'</small><h2>'+x.name+'</h2></div>'+
      '<div class="dr-figures" aria-live="polite">'+meta+'</div></div>'+
      (berry?'<div class="dr-level"><div class="dr-row"><label for="dr-lv">帮手等级</label>'+
      '<div class="dr-number">'+button('data-step="-1" aria-label="降低一级"','−')+
      '<input id="dr-lv" type="number" inputmode="numeric" min="1" max="100" value="'+level+'">'+button('data-step="1" aria-label="提升一级"','+')+'</div>'+
      '<div class="dr-jumps">'+[1,30,50,60,70,80,100].map(v=>button('data-choose-level="'+v+'" aria-pressed="'+(v===level)+'"',v)).join('')+'</div></div>'+
      '<input id="dr-range" type="range" min="1" max="100" value="'+level+'" aria-label="拖动选择帮手等级">'+
      '<details class="dr-chart"><summary>查看全部 100 级能量表</summary><div>'+levelCells()+'</div></details>'+
      '<p class="dr-note">不含场地加成。Lv.71–100 为推算值。</p></div>':'');
    if (berry) {
      updateLevel(level);
      if (keepChartOpen) get('.dr-chart').open=true;
    }
  }
  function updateLevel(v,editing=false){
    level=Math.max(1,Math.min(100,Math.round(v)||1));
    if (!editing) get('#dr-lv').value=level;
    get('#dr-range').value=level;
    get('#dr-energy').textContent=power(selected.berry);
    get('#dr-loved').textContent=2*power(selected.berry);
    get('[data-step="-1"]').disabled=level===1;
    get('[data-step="1"]').disabled=level===100;
    for (const b of panel.querySelectorAll('[data-choose-level][aria-pressed=true]')) b.setAttribute('aria-pressed','false');
    for (const b of panel.querySelectorAll('[data-choose-level="'+level+'"]')) b.setAttribute('aria-pressed','true');
    if (order==='sources') return;
    // Berry power is strictly increasing with base power at every level.
    // Only the numbers change. Keep the same icons, selection and scroll position.
    entries().forEach((x,i)=>{
      const line=list.children[i].querySelector('small');
      line.firstChild.data=x.type+' · Lv.'+level+' · ';
      line.querySelector('b').textContent=power(x);
    });
  }
  function renderSources(x){
    const berry=book==='berry', id=Number(x.id);
    const row=p=>{
      const meta=berry ? p.specialty+'专长' : 'Lv.'+[1,30,60][firstSlot(p,id)]+' 起';
      const values=berry ? '<b>×'+p.berryQty+'</b>' : slots(p,id).map(n=>'<b>'+(n?'×'+n:'–')+'</b>').join('');
      return button('class="dr-helper" data-entry="'+p.id+'" aria-haspopup="dialog"',photo(art.pokemon[p.id],44)+
        '<span><strong>'+p.name+'</strong><small>'+meta+'</small></span><span class="dr-qty">'+values+'</span>');
    };
    return '<div class="dr-head"><h3>来源宝可梦 <small>'+x.sources.length+'</small></h3>'+
      button('data-find-helpers','在图鉴中筛选 ›')+'</div><p class="dr-note">'+
      (berry?'每次树果帮忙的基础数量，未计入树果数量 S。':'每次帮忙可能获得的数量，按可解锁的食材槽列出。')+'</p>'+
      (berry?'':'<div class="dr-caption">食材槽 <span class="dr-qty"><b>Lv.1</b><b>Lv.30</b><b>Lv.60</b></span></div>')+
      '<div class="dr-sources '+(berry?'dr-berries':'')+'">'+x.sources.slice(0,sourceLimit).map(row).join('')+'</div>'+
      (sourceLimit<x.sources.length?button('class="dr-more" data-more-helpers','再看 '+Math.min(12,x.sources.length-sourceLimit)+' 只 · 还有 '+(x.sources.length-sourceLimit)+' 只'):'');
  }
  function renderFood(x){
    const matches=x.recipes.filter(r=>!category||r.type===category);
    const cards=matches.map(r=>{
      const count=r.ingredients.find(([id])=>id===Number(x.id))[1];
      return '<details class="dr-dish"><summary>'+photo(art.food[r.id],54)+'<span><strong>'+r.name+'</strong><small>'+
        groups[r.type]+' · 基础能量 '+number(r.energy)+'</small></span><b>×'+count+'</b></summary>'+
        '<div class="dr-needs">'+r.ingredients.map(([id,n])=>button('data-ingredient="'+id+'"',photo(art.food[id],24)+kitchen.foods[id]+' ×'+n)).join('')+
        '</div><div class="dr-foot"><span>所需锅量 '+r.size+'</span>'+button('data-dish="'+r.id+'"','在料理规划中查看 ›')+'</div></details>';
    }).join('');
    return '<div class="dr-subfilters">'+groups.map((name,i)=>button('data-cuisine="'+i+'" aria-pressed="'+(category===i)+'"',name)).join('')+
      '</div><p class="dr-note">'+matches.length+' 道料理 · 右侧为每份所需的'+x.name+'数量</p>'+
      (cards||'<p class="dr-none">这类料理暂时不需要该食材。</p>');
  }
  function renderResults(){
    if (book==='berry'){results.innerHTML=renderSources(selected.berry);return;}
    const x=selected.food;
    results.innerHTML='<div class="dr-sections">'+button('data-section="recipes" aria-pressed="'+(section==='recipes')+'"','可做料理 '+x.recipes.length)+
      button('data-section="sources" aria-pressed="'+(section==='sources')+'"','来源宝可梦 '+x.sources.length)+'</div>'+
      (section==='recipes'?renderFood(x):renderSources(x));
  }
  function choose(item,scroll=false){
    selected[book]=item;sourceLimit=12;
    renderList();renderDetail();renderResults();
    if (scroll) tabs.scrollIntoView({block:'start',behavior:'instant'});
  }
  function toggleIndex(open){
    get('.dr-all').setAttribute('aria-expanded',String(open));
    get('.dr-index').classList.toggle('is-visible',open);
  }
  function switchBook(key,id,scroll=false){
    if (!Object.hasOwn(books,key)) return;
    const item=lists[key]?.find(x=>x.id===String(id)||x.name===id);
    book=key;root.dataset.drBook=book;
    show(book);
    title.textContent=books[book][0]+'图鉴';
    short.textContent=book==='pokemon'?intro:book==='berry'?'按帮手等级查单颗能量，找到采集它的宝可梦。':'查找食材来源和可用食谱。';
    panel.hidden=book==='pokemon';
    toggleIndex(false);
    if (panel.hidden) return;
    search.value=filterText='';
    order=get('#dr-sort').value='default';
    search.placeholder=key==='berry'?'树果或属性':'食材或宝可梦';
    search.setAttribute('aria-label',key==='berry'?'搜索树果、属性或宝可梦':'搜索食材或宝可梦');
    if (item) {category=0;section='recipes';}
    choose(item||selected[book],scroll);
  }
  window.openDexResource=(key,id)=>{
    if (root.hidden) document.querySelector('a[href="#dex"]')?.click();
    if (root.hidden) location.hash='dex';
    switchBook(key,id);
    requestAnimationFrame(()=>{if (!root.hidden) tabs.scrollIntoView({block:'start',behavior:'instant'});});
  };
  tabs.addEventListener('click',event=>{
    const b=event.target.closest('button');
    if (b && book!==b.dataset.book) switchBook(b.dataset.book);
  });
  search.addEventListener('input',()=>{filterText=search.value.normalize('NFKC').trim().toLowerCase();renderList();});
  get('#dr-sort').addEventListener('change',e=>{order=e.target.value;renderList();});
  picker.addEventListener('change',()=>{
    const item=entries().find(x=>x.id===picker.value);
    if (item) {toggleIndex(false);choose(item);}
  });
  panel.addEventListener('input',e=>{
    if (e.target.id==='dr-range') updateLevel(Number(e.target.value));
    if (e.target.id==='dr-lv' && e.target.value) updateLevel(Number(e.target.value),true);
  });
  panel.addEventListener('change',e=>{if (e.target.id==='dr-lv') updateLevel(Number(e.target.value)||level);});
  panel.addEventListener('click',e=>{
    const b=e.target.closest('button');
    if (!b) return;
    const d=b.dataset;
    if (b.classList.contains('dr-all')) toggleIndex(b.getAttribute('aria-expanded')!=='true');
    if (d.pickResource) {
      const item=lists[book].find(x=>x.id===d.pickResource);
      toggleIndex(false);
      choose(item,detail.getBoundingClientRect().top<0);
      (picker.offsetWidth?picker:list.querySelector('[aria-pressed=true]'))?.focus({preventScroll:true});
    }
    if (d.move){
      const array=entries(), index=array.indexOf(selected[book]), step=Number(d.move);
      if (!array.length) return;
      const next=index<0?(step>0?0:array.length-1):(index+step+array.length)%array.length;
      choose(array[next]);
    }
    if (d.resetResources!=null) {search.value=filterText='';renderList();search.focus();}
    if (d.chooseLevel) updateLevel(Number(d.chooseLevel));
    if (d.step) updateLevel(level+Number(d.step));
    if (d.cuisine) {category=Number(d.cuisine);renderResults();}
    if (d.section) {section=d.section;sourceLimit=12;renderResults();}
    if (d.moreHelpers!=null) {sourceLimit+=12;renderResults();}
    if (d.ingredient) switchBook('food',d.ingredient,true);
    if (d.findHelpers!=null){
      if (book==='food') {window.findIngredientHelpers(selected.food.id);return;}
      switchBook('pokemon');
      document.getElementById('dex-reset').click();
      const type=document.getElementById('dex-type');
      type.value=selected.berry.type;
      type.dispatchEvent(new Event('change',{bubbles:true}));
      tabs.scrollIntoView({block:'start',behavior:'instant'});
    }
    if (d.dish){
      const dish=kitchen.recipes.find(r=>r.id===Number(d.dish));
      const link=document.querySelector('a[href="#kitchen"]');
      if(link) link.click();else location.hash='kitchen';
      window.openMealRecipe(dish.id);
    }
  });
})();

;
/* kitchen.js */
(function initKitchen() {
  'use strict';
  const root = document.getElementById('kitchen');
  if (!root || root.dataset.ready) return;
  const el = id => document.getElementById('meal-' + id);
  if (!window.KitchenData) {
    el('message').textContent = '食谱数据加载失败，请刷新页面。';
    return;
  }
  root.dataset.ready = 'true';
  const { foods, recipes } = window.KitchenData;
  const byId = new Map(recipes.map(recipe => [recipe.id, recipe]));
  const categories = ['', '咖喱与浓汤', '沙拉', '点心与饮料'];
  const aliases = {4:'土豆 马铃薯', 7:'豆肉 香肠', 8:'牛奶', 9:'蜂蜜', 12:'西红柿', 19:'牛油果 鳄梨'};
  const shortNames = ['','大葱','蘑菇','特选蛋','洋芋','苹果','香草','豆制肉','鲜奶','甜甜蜜','纯粹油','姜','番茄','可可','尾巴','大豆','玉米','咖啡豆','南瓜','酪梨','坚果'];
  const fmt = n => n.toLocaleString('zh-CN');
  const norm = text => text.normalize('NFKC').replace(/咖哩/g,'咖喱').replace(/\s/g,'');
  const terms = new Map(recipes.map(recipe => [
    recipe.id, norm(recipe.name + recipe.ingredients.map(([id]) => foods[id] + (aliases[id] || '')).join(' '))
  ]));
  const storageKey = 'sleep-atlas.kitchen.v1';
  const inventory = {};
  const plan = new Map();
  const cards = new Map();
  const servings = new Map();
  const stockInputs = new Map();
  const compact = window.matchMedia('(max-width: 900px)');
  let category = 0, limit = 12;
  let capacity = null;
  let storeFailed = false;

  function create(tag, className, text) {
    const node = document.createElement(tag);
    if (className) node.className = className;
    if (text !== undefined) node.textContent = text;
    return node;
  }
  function icon(id) {
    const img = create('img');img.loading='lazy';img.decoding='async';
    img.alt = '';
    if (window.AtlasArt?.food?.[id]) img.src = window.AtlasArt.food[id];
    else img.hidden = true;
    return img;
  }
  function button(label, action, name = label) {
    const item = create('button','',label);
    item.type = 'button';
    item.dataset.action = action;
    item.setAttribute('aria-label',name);
    return item;
  }
  function valid(n) { return Number.isSafeInteger(n) && n >= 0; }
  function fits(qty, recipe) {
    return valid(qty) && Number.isSafeInteger(qty * recipe.energy);
  }
  // Retain unreadable data on the device before writing a recovered plan.
  let recovery='', backedUp=false, savedPlan, otherWindow=false;
  function load() {
    let raw;
    try {
      raw=savedPlan=localStorage.getItem(storageKey);
      if (raw==null) return;
      const saved=JSON.parse(raw);
      if (!saved || typeof saved!=='object' || Array.isArray(saved)) {
        recovery=raw;
        return;
      }
      const stock=saved.inventory;
      if (!stock || typeof stock!=='object' || Array.isArray(stock)) recovery=raw;
      else for (const [key,value] of Object.entries(stock)) {
        if (Object.hasOwn(foods,key) && valid(value)) inventory[key]=value;
        else recovery=raw;
      }
      if (Array.isArray(saved.plan)) {
        for (const item of saved.plan) {
          if (!Array.isArray(item)) {recovery=raw;continue;}
          const [id,qty]=item;
          if (byId.has(id) && qty>0 && fits(qty,byId.get(id)) && !plan.has(id)) plan.set(id,qty);
          else recovery=raw;
        }
      } else recovery=raw;
      if (valid(saved.capacity) && saved.capacity>0) {
        capacity=saved.capacity;
        el('pot').value=String(capacity);
      } else if (saved.capacity!=null) recovery=raw;
    } catch {
      if (raw!=null) recovery=raw;
      else storeFailed=true;
    }
  }
  function save() {
    try {
      otherWindow=savedPlan!==undefined&&localStorage.getItem(storageKey)!==savedPlan;
      if(otherWindow||savedPlan===undefined){storeFailed=true;return}
      if (recovery && !backedUp) {
        localStorage.setItem(storageKey+'.recovery.'+Date.now(),recovery);
        backedUp=true;
      }
      const data=JSON.stringify({inventory,plan:[...plan],capacity});
      localStorage.setItem(storageKey,data);savedPlan=data;
      storeFailed = false;
    } catch { storeFailed = true; }
  }
  window.applyTeamPlan=(ids)=>{
    plan.clear();
    for(const id of ids)if(byId.has(id))plan.set(id,(plan.get(id)||0)+1);
    render();
    return !storeFailed;
  };
  // Viewing a recipe should not overwrite pot, stock or the user's filters.
  let preview = null, origin = null;
  const resultsHead = root.querySelector('.meal-results-head');
  const resultsTitle = resultsHead.querySelector('h2');
  const stockError = '库存需为非负整数，错误项暂按上次有效数量计算。';

  function stockInput(key) {
    const input = create('input');
    input.type = 'number';
    input.min = '0';
    input.step = '1';
    input.inputMode = 'numeric';
    input.placeholder = '0';
    input.value = inventory[key] || '';
    input.setAttribute('aria-label',foods[key]+'库存');
    input.addEventListener('input',() => {
      const n = input.value === '' ? 0 : input.valueAsNumber;
      const ok = input.validity.valid && valid(n);
      input.setAttribute('aria-invalid',String(!ok));
      if (ok) {
        inventory[key] = n;
        for (const mirror of [stockInputs.get(key),preview?.rows.get(key)?.input]) {
          if (mirror && mirror !== input) {
            mirror.value = input.value;
            mirror.removeAttribute('aria-invalid');
          }
        }
      }
      el('stock-error').textContent = el('stock-grid').querySelector('[aria-invalid=true]') ? stockError : '';
      render(ok);
    });
    return input;
  }
  function stockEditor() {
    for (const [key, name] of Object.entries(foods)) {
      el('food').add(new Option(name,key));
      const label = create('label');
      const input = stockInput(key);
      input.id = 'meal-stock-' + key;
      stockInputs.set(key, input);
      label.append(icon(key), create('span','',name), input);
      el('stock-grid').append(label);
    }
  }
  // Reserve the existing plan first. A new serving can only use its remainder.
  function nextServing(recipe,needed) {
    let available=Infinity, shortage=0;
    for (const [id,n] of recipe.ingredients) {
      const left=Math.max(0,(inventory[id] || 0)-(needed[id] || 0));
      available=Math.min(available,Math.floor(left/n));
      shortage+=Math.max(0,n-left);
    }
    return {recipe,available,shortage};
  }
  function inspectRecipe(id,source) {
    const recipe = byId.get(Number(id));
    if (!recipe) return;
    origin = source;
    const card = create('article','meal-focus');
    card.dataset.recipe = recipe.id;
    card.dataset.type = recipe.type;
    const picture = create('div','meal-picture');
    const heading = create('div','meal-focus-title');
    heading.append(create('small','',categories[recipe.type]),create('h3','',recipe.name),
      create('strong','',fmt(recipe.energy)+' 基础能量'));
    picture.append(icon(recipe.id),heading);
    const body = create('div','meal-focus-body');
    const rowHead = create('div','meal-focus-labels');
    for (const label of ['食材','单份','背包库存','还缺']) rowHead.append(create('span','',label));
    body.append(rowHead);
    const rows = new Map();
    for (const [id,n] of recipe.ingredients) {
      const key=String(id);
      const row=create('label','meal-focus-row'), name=create('span');
      const input=stockInput(key), gap=create('b');
      name.append(icon(key),document.createTextNode(foods[key]));
      row.append(name,create('span','',n),input,gap);
      body.append(row);
      rows.set(key,{input,gap,n});
    }
    const note = create('p','meal-focus-note');
    const status = create('p','meal-error');
    status.setAttribute('role','status');
    const foot = create('div','meal-card-foot');
    const label = create('span','meal-can-make');
    label.setAttribute('aria-live','polite');
    const show = button('查看清单','show','查看备餐清单');
    const add = button('＋ 加入备餐','plus','加入一份'+recipe.name);
    foot.append(label,show,add);
    const supply = create('button','supply-start','这份食材谁来采集？');
    supply.type='button';supply.id='meal-supply-preview';
    supply.setAttribute('aria-haspopup','dialog');
    body.append(note,status,foot,supply);
    card.append(picture,body);
    preview = {recipe,rows,note,status,label,show,add,supply};
    el('list').replaceChildren(card);
    el('list').classList.add('is-preview');
    resultsTitle.firstChild.textContent='食谱详情 ';
    el('reset').textContent = '返回筛选';
    el('empty').hidden = el('more').hidden = true;
    render(false);
    requestAnimationFrame(()=>{
      if (root.hidden || !preview) return;
      resultsTitle.tabIndex=-1;
      resultsTitle.focus({preventScroll:true});
      resultsHead.scrollIntoView({block:'start',behavior:'instant'});
    });
  }
  window.openMealRecipe=id=>inspectRecipe(id);
  function leavePreview() {
    if (!preview) return;
    preview = null;
    el('list').classList.remove('is-preview');
    resultsTitle.firstChild.textContent='料理食谱 ';
    el('reset').textContent='重置筛选';
  }
  function renderPreview(needed) {
    const {recipe,rows,note,status,label,show,add}=preview;
    const count=plan.get(recipe.id)||0;
    const {available,shortage}=nextServing(recipe,needed);
    const potGap=capacity?Math.max(0,recipe.size-capacity):0;
    el('count').textContent='所需锅量 '+recipe.size;
    let invalid=false;
    for (const [key,{input,gap,n}] of rows) {
      const left=Math.max(0,(inventory[key]||0)-(needed[key]||0));
      gap.textContent=left<n?fmt(n-left):'齐备';
      gap.classList.toggle('meal-short',left<n);
      invalid ||= input.getAttribute('aria-invalid')==='true';
    }
    note.textContent=plan.size?'已预留备餐食材，按再做一份计算缺口。':'直接修改库存，查看做一份还缺多少。';
    const messages=[];
    if (potGap) messages.push('当前锅容量 '+capacity+'，还差 '+potGap+'。');
    preview.supply.hidden=!shortage;
    preview.supply.disabled=invalid;
    preview.supply.onclick=()=>AtlasRestock.open(recipe.name+' · '+(plan.size?'额外一份':'一份'),
      AtlasRestock.shortage(Object.fromEntries(recipe.ingredients),inventory,needed));
    if (invalid) messages.push(stockError);
    status.textContent=messages.join(' ');
    show.hidden=!count;
    show.textContent='已选 '+fmt(count)+' 份';
    add.textContent=count?'＋ 再加一份':'＋ 加入备餐';
    label.dataset.enough=String(available>0);
    label.textContent=available?(potGap?'食材够 ':(count?'还可做 ':'可做 '))+fmt(available)+' 份':'还缺 '+fmt(shortage)+' 个食材';
  }
  function toggleStock(open, scroll = false) {
    el('stock').hidden = !open;
    el('stock-open').setAttribute('aria-expanded',String(open));
    if (scroll) {
      el('stock-open').scrollIntoView({block:'center'});
      el('stock-open').focus({preventScroll:true});
    }
  }
  function togglePlan(open) {
    el('plan-body').hidden = !open;
    el('plan-toggle').textContent = open ? '收起' : '展开';
    el('plan-toggle').setAttribute('aria-expanded',String(open));
  }
  function stepper(recipe) {
    const control = create('div','meal-stepper');
    const input = create('input');
    input.type = 'number';
    input.min = '0';
    input.step = '1';
    input.inputMode = 'numeric';
    input.setAttribute('aria-label',recipe.name+'备餐份数');
    input.addEventListener('change',() => {
      const n = input.valueAsNumber;
      if (!input.validity.valid || !fits(n,recipe)) {
        input.value = String(plan.get(recipe.id));
        el('plan-warning').textContent = '份数需为可计算的非负整数，填 0 移除。';
        return;
      }
      changeQuantity(recipe,n);
    });
    control.append(button('−','minus','减少一份'+recipe.name),input,button('＋','plus','增加一份'+recipe.name));
    return control;
  }
  function buildCard(recipe) {
    const card = create('article','meal-card');
    card.dataset.recipe = recipe.id;
    card.dataset.type = recipe.type;
    const picture = create('div','meal-picture');
    picture.append(icon(recipe.id),create('span','',categories[recipe.type]));
    const body = create('div','meal-card-body');
    const stats = create('div','meal-stats');
    stats.append(create('span','',fmt(recipe.energy)+' 能量'),create('span','',recipe.size+' 食材'));
    const ingredients = create('ul','meal-ingredients');
    for (const [id,n] of recipe.ingredients) {
      const part = create('li');
      part.title = foods[id]+' × '+n;
      part.setAttribute('aria-label',part.title);
      part.append(icon(id),create('span','',shortNames[id]),create('b','','×'+n));
      ingredients.append(part);
    }
    const foot = create('div','meal-card-foot');
    const link = button('查看备餐','show','查看备餐清单');
    const add = button('＋ 加入备餐','plus','加入一份'+recipe.name);
    foot.append(create('small','meal-can-make'),link,add);
    const title = create('h3');
    const open = button(recipe.name,'inspect','查看'+recipe.name+'食谱和库存');
    title.append(open);
    body.append(title,stats,ingredients,foot);
    card.append(picture,body);
    return card;
  }
  function renderRecipes(needed,totalStock) {
    if (preview) return renderPreview(needed);
    const query = el('query').value.split(/[\s、，,]+/).filter(Boolean).map(norm);
    const food = Number(el('food').value);
    const selected = [];
    for (const recipe of recipes) {
      if (category && recipe.type !== category) continue;
      if (capacity && recipe.size > capacity) continue;
      if (!query.every(word=>terms.get(recipe.id).includes(word))) continue;
      if (food && !recipe.ingredients.some(([id])=>id===food)) continue;
      const serving=nextServing(recipe,needed);
      if (el('ready').checked && !serving.available) continue;
      selected.push(serving);
    }
    const sort = el('order').value;
    const key = sort==='small'||sort==='large' ? 'size' : 'energy';
    const direction = sort==='small'||sort==='low' ? 1 : -1;
    selected.sort((a,b) => (sort==='gap' && a.shortage-b.shortage) ||
      direction * (a.recipe[key]-b.recipe[key]) || a.recipe.id-b.recipe.id);
    const next = selected.slice(0,limit).map(({recipe,available,shortage}) => {
      if (!cards.has(recipe.id)) cards.set(recipe.id,buildCard(recipe));
      const card = cards.get(recipe.id);
      const count = plan.get(recipe.id) || 0;
      const label = card.querySelector('.meal-can-make');
      label.textContent = available ? (count?'还可做 ':'可做 ')+fmt(available)+' 份' :
        totalStock || sort==='gap' ? (count?'再做缺 ':'缺 ')+fmt(shortage)+' 个' : '';
      label.dataset.enough = String(available>0);
      label.hidden = !label.textContent;
      const link = card.querySelector('[data-action=show]');
      link.hidden = !count;
      link.textContent = '已选 '+fmt(count)+' 份';
      card.querySelector('[data-action=plus]').textContent = count ? '＋ 再加一份' : '＋ 加入备餐';
      return card;
    });
    const list=el('list');
    if (list.children.length!==next.length || next.some((node,i) => list.children[i]!==node)) list.replaceChildren(...next);
    el('count').textContent = selected.length+' 道';
    el('empty').hidden = !!selected.length;
    el('empty-notice').textContent = el('ready').checked ? '剩余库存做不了符合筛选条件的料理。' : '没有符合条件的食谱。';
    el('empty-action').textContent = el('ready').checked ? '编辑库存' : '重置筛选';
    el('more').hidden = selected.length<=limit;
    el('more').textContent = '再看 '+Math.min(12,Math.max(0,selected.length-limit))+' 道料理';
  }
  function renderPlan(needed, portions, energy, overPot) {
    el('servings').textContent = fmt(portions)+' 份';
    el('placeholder').hidden = !!portions;
    el('filled').hidden = !portions;
    el('strength').textContent = Number.isSafeInteger(energy)?fmt(energy):'超出范围';
    el('required').textContent = fmt(Object.values(needed).reduce((a,b)=>a+b,0));
    el('plan-warning').textContent = overPot.length ? '锅容量不足，单份「'+overPot.join('」「')+'」需更大的锅。' : '';
    for (const [id,row] of servings) {
      if (!plan.has(id)) { row.remove(); servings.delete(id); }
    }
    for (const [id,qty] of plan) {
      if (!servings.has(id)) {
        const recipe = byId.get(id);
        const row = create('div','meal-plan-row');
        row.dataset.recipe = id;
        const content = create('div');
        content.append(create('span','',recipe.name),stepper(recipe));
        row.append(icon(id),content,button('×','remove','移除'+recipe.name));
        servings.set(id,row);
        el('items').append(row);
      }
      const input=servings.get(id).querySelector('input');
      if (input.value!==String(qty)) input.value=String(qty);
    }
    let totalGap = 0;
    const rows = Object.entries(needed).map(([key,n])=>{
      const gap = Math.max(0,n-(inventory[key]||0));
      totalGap+=gap;
      const row = create('div','meal-material-row');
      const name = create('button','meal-helpers');
      name.type='button';
      name.title='查找能收集'+foods[key]+'的宝可梦';
      name.setAttribute('aria-label',name.title);
      name.addEventListener('click',()=>window.findIngredientHelpers(key));
      name.append(icon(key),document.createTextNode(foods[key]));
      row.append(name,create('span','',fmt(n)),create('b',gap?'meal-short':'',gap?fmt(gap):'齐备'));
      return row;
    });
    el('materials').replaceChildren(...rows);
    const launch=el('supply');
    launch.hidden=!totalGap;
    launch.disabled=!!el('stock-error').textContent;
    launch.onclick=()=>AtlasRestock.open('备餐清单 · '+fmt(portions)+' 份', AtlasRestock.shortage(needed,inventory));
    el('gap').textContent = totalGap ? '还缺 '+fmt(totalGap)+' 个食材' : '所需食材已备齐';
  }
  function changeQuantity(recipe,n) {
    if (!fits(n,recipe)) return;
    if (n) plan.set(recipe.id,n);
    else plan.delete(recipe.id);
    if (!compact.matches) togglePlan(true);
    render();
  }
  function render(persist = true) {
    let energy=0, portions=0;
    const needed={}, overPot=[];
    for (const [id,qty] of plan) {
      const recipe=byId.get(id);
      portions += qty;
      energy += recipe.energy*qty;
      if (capacity && recipe.size>capacity) overPot.push(recipe.name);
      for (const [food,n] of recipe.ingredients) needed[food]=(needed[food]||0)+n*qty;
    }
    const totalStock=Object.values(inventory).reduce((sum,n)=>sum+n,0);
    el('stock-total').textContent = Number.isSafeInteger(totalStock)?fmt(totalStock):'超出范围';
    renderPlan(needed,portions,energy,overPot);
    renderRecipes(needed,totalStock);
    if (persist) save();
    const messages=[];
    if (el('pot').getAttribute('aria-invalid')==='true') messages.push('锅容量需为正整数，暂用上次的有效设置。留空可查看全部容量。');
    if (recovery) messages.push('部分备餐存档无法读取，已保留原存档。');
    if(otherWindow)messages.push('另一窗口已更新备餐计划。本次修改仅在此页保留，请记下变动，刷新后再次核对。');
    else if (storeFailed) messages.push('浏览器无法保存，当前计划仅在本页面有效。');
    el('message').textContent=messages.join(' ');
  }
  function setCategory(id) {
    category=id;
    for (const tab of root.querySelectorAll('[data-category]')) {
      tab.setAttribute('aria-pressed',String(Number(tab.dataset.category)===id));
    }
  }
  function resetFilters() {
    if (preview) {
      leavePreview();
      render(false);
      if (origin?.isConnected) {
        origin.focus({preventScroll:true});
        origin.scrollIntoView({block:'center',behavior:'instant'});
      } else resultsHead.scrollIntoView({block:'start',behavior:'instant'});
      origin=null;
      return;
    }
    setCategory(0);
    el('food').value = el('query').value = el('pot').value = '';
    el('pot').removeAttribute('aria-invalid');
    capacity=null;
    el('order').value='high';
    el('ready').checked=false;
    limit=12;
    render();
  }
  function guardedClear(id,clear) {
    const control=el(id), original=control.textContent;
    let timer;
    const reset=()=>{clearTimeout(timer);timer=null;control.textContent=original;};
    control.addEventListener('click',()=>{
      if (timer) { reset(); clear(); render(); }
      else {
        control.textContent='确认清空';
        timer=setTimeout(reset,3500);
      }
    });
    control.addEventListener('blur',reset);
  }
  load();
  if (recovery) {
    const link=create('a','meal-recovery','下载原存档');
    link.href=URL.createObjectURL(new Blob([recovery],{type:'application/json'}));
    link.download='眠岛手记-备餐原存档.json';
    el('message').after(link);
  }
  stockEditor();
  root.querySelector('.meal-sampler').append(icon(5),icon(8),icon(3));
  togglePlan(!compact.matches);
  compact.addEventListener('change',()=>togglePlan(!compact.matches));
  el('stock-open').addEventListener('click',()=>toggleStock(el('stock').hidden));
  el('edit-stock').addEventListener('click',()=>toggleStock(true,true));
  el('plan-toggle').addEventListener('click',()=>togglePlan(el('plan-body').hidden));
  el('more').addEventListener('click',()=>{limit+=12;render(false);});
  el('reset').addEventListener('click',resetFilters);
  el('empty-action').addEventListener('click',()=>el('ready').checked?toggleStock(true,true):resetFilters());
  guardedClear('clear',()=>plan.clear());
  guardedClear('stock-clear',()=>{
    for (const [key,input] of stockInputs) {
      inventory[key]=0;
      input.value='';
      input.removeAttribute('aria-invalid');
    }
    if (preview) for (const {input} of preview.rows.values()) {
      input.value='';
      input.removeAttribute('aria-invalid');
    }
    el('stock-error').textContent='';
  });
  root.querySelector('.meal-categories').addEventListener('click',event=>{
    const tab=event.target.closest('[data-category]');
    if (!tab)return;
    leavePreview();
    setCategory(Number(tab.dataset.category));
    limit=12;
    render(false);
  });
  root.querySelector('.meal-fields').addEventListener('input',event=>{
    const pot=el('pot');
    if(event.target===pot) {
      const n=pot.value===''?null:pot.valueAsNumber;
      const ok=pot.validity.valid && (n===null || (valid(n)&&n>0));
      pot.setAttribute('aria-invalid',String(!ok));
      if (ok) capacity=n;
    } else leavePreview();
    if (event.target===el('ready') && el('ready').checked && !Object.values(inventory).some(Boolean)) toggleStock(true);
    limit=12;
    render(event.target===pot && pot.getAttribute('aria-invalid')==='false');
  });
  root.addEventListener('click',event=>{
    const action=event.target.closest('[data-action]')?.dataset.action;
    if (!action)return;
    const recipe=byId.get(Number(event.target.closest('[data-recipe]').dataset.recipe));
    if (action==='inspect') return inspectRecipe(recipe.id,event.target.closest('button'));
    if (action==='show') {
      togglePlan(true);
      el('plan').scrollIntoView({block:'start'});
      return;
    }
    const qty=plan.get(recipe.id)||0;
    changeQuantity(recipe,action==='remove'?0:qty+(action==='plus'?1:-1));
  });
  render(false);
})();

;
/* style-book.js */
(() => {
  'use strict';
  const root = document.getElementById('styles');
  if (!root) return;
  const get = key => document.getElementById('sb-' + key);
  const data = window.AtlasStyles;
  if (!data) {
    get('error').hidden = false;
    get('error').textContent = '睡姿数据尚未加载，请刷新后重试。';
    return;
  }
  const format = value => value.toLocaleString('en-US');
  const clean = value => String(value).normalize('NFKC').toLowerCase().replace(/[\s·()]/g, '');
  const dex = new Map((window.AtlasDex || []).map(p => [String(p.id), p]));
  const island = get('island');
  const energy = get('energy');
  const rank = get('rank');
  const search = get('search');
  const sleep = get('sleep');
  const stars = get('stars');
  const order = get('order');
  const collection = get('collection');
  const storageKey = 'sleep-atlas.styles.collected.v1';
  // Use the global style index in memory, and a stable key on disk so that reordering
  // the table does not reassign checks. Ditto has several different four-star poses.
  const keys = data.styles.map(([id, pose, grade]) => id + ':' + grade + ':' + pose);
  const indices = new Map(keys.map((key, id) => [key, id]));
  const records = AtlasCollection(storageKey, key => indices.has(key), get('save-error'), '已收集睡姿');
  let collected = readCollection();
  const states = [...root.querySelectorAll('[data-status]')];
  const pageSize = 12;
  let levels, entries, strength, rankIndex, matches;
  let exactForm = null;
  let page = 0;
  let status = 'all';

  function readCollection() {
    return new Set(Array.from(records.load(), key => indices.get(key)));
  }

  function updateProgress() {
    const count = entries.filter(row => collected.has(row.style)).length;
    get('collected').textContent = '本岛已收集 ' + count + ' / ' + entries.length;
    get('collected-progress').max = entries.length;
    get('collected-progress').value = count;
  }

  function markStyle(event) {
    const input = event.target;
    if (!input.matches('input[data-style-id]')) return;
    const style = Number(input.dataset.styleId);
    const result = records.set(keys[style], input.checked);
    collected = new Set(Array.from(result, key => indices.get(key)));
    updateProgress();
    if (!collection.value) {
      input.nextElementSibling.textContent = input.checked ? '已收集' : '未收集';
      return;
    }
    const index = [...get('list').querySelectorAll('[data-style-id]')].indexOf(input);
    filter(true);
    const next = get('list').querySelectorAll('[data-style-id]');
    (next[index] || next[next.length - 1] || collection).focus();
  }

  function make(tag, className, text) {
    const node = document.createElement(tag);
    node.className = className;
    if (text !== undefined) node.textContent = text;
    return node;
  }

  function readStrength(value) {
    const text = String(value).normalize('NFKC').trim();
    if (!/^(?:\d+|\d{1,3}(?:,\d{3})+)$/.test(text)) return null;
    const number = Number(text.replace(/,/g, ''));
    return Number.isSafeInteger(number) ? number : null;
  }

  function buildRows() {
    levels = data.islands[island.value].levels;
    rank.replaceChildren();
    entries = [];
    levels.forEach(([title, threshold, styles], index) => {
      rank.add(new Option(title, index));
      for (const style of styles) {
        const [id, pose, grade, shards, exp, candy] = data.styles[style];
        const [fallback, sleepType] = data.pokemon[id];
        const pokemon = dex.get(String(id));
        const name = pokemon?.name || fallback;
        entries.push({
          style, id, pose, grade, shards, exp, candy, title, threshold, sleepType, name,
          key: clean([name, fallback, pokemon?.english, pokemon?.traditional, pose].join('|')),
          number: String(pokemon?.number ?? id)
        });
      }
    });
    updateProgress();
    recalculate();
  }

  function recalculate() {
    strength = readStrength(energy.value);
    const valid = strength !== null;
    energy.setAttribute('aria-invalid', String(!valid));
    get('error').hidden = valid;
    get('error').textContent = valid ? '' : '请填写非负整数能量，例如 1,000,000。';
    get('results').hidden = !valid;
    get('jump').hidden = true;
    rankIndex = valid ? levels.findLastIndex(level => level[1] <= strength) : -1;
    rank.selectedIndex = rankIndex;
    if (valid) {
      const current = levels[rankIndex][1];
      const next = levels[rankIndex + 1];
      get('jump').hidden = !next;
      get('next').textContent = next ? '距' + next[0] + ' 还差 ' + format(next[1] - strength) : '已达本岛最高段位';
      get('progress').value = next ? 100 * (strength - current) / (next[1] - current) : 100;
    } else {
      get('next').textContent = '等待输入能量';
      get('progress').value = 0;
    }
    filter();
  }

  function filter(keepPage = false) {
    for (const tab of states) tab.setAttribute('aria-pressed', String(status === tab.dataset.status));
    get('reset').hidden = !search.value && !stars.value && !sleep.value && !collection.value && status === 'all' && order.value === 'near';
    if (strength === null) {
      for (const key of ['all','open','locked']) get(key).textContent = '—';
      return;
    }
    const term = clean(search.value);
    const number = term.replace(/^(?:#|no\.?|全国图鉴|图鉴|编号)0*/, '').replace(/^0+/, '');
    const candidates = entries.filter(row => {
      if (collection.value && collected.has(row.style) !== (collection.value === 'saved')) return false;
      if (stars.value && row.grade !== Number(stars.value)) return false;
      if (sleep.value && row.sleepType !== sleep.value) return false;
      if (exactForm !== null) return String(row.id) === exactForm;
      if (!term) return true;
      if (/^\d+$/.test(number)) return row.number === number || String(row.id) === number;
      return row.key.includes(term);
    });
    const unlocked = candidates.filter(row => row.threshold <= strength);
    const locked = candidates.filter(row => row.threshold > strength);
    get('all').textContent = candidates.length;
    get('open').textContent = unlocked.length;
    get('locked').textContent = locked.length;
    matches = {all: candidates, open: unlocked, locked}[status];
    const choice = order.value;
    matches.sort((a, b) => {
      if (choice === 'near') return Math.abs(a.threshold - strength) - Math.abs(b.threshold - strength);
      if (choice === 'rank') return a.threshold - b.threshold;
      return b[choice] - a[choice] || a.threshold - b.threshold;
    });
    page = keepPage === true ? Math.max(0, Math.min(page, Math.ceil(matches.length / pageSize) - 1)) : 0;
    render();
  }

  function result(row) {
    const item = make('li', 'sb-row');
    const canOpen = dex.has(String(row.id)) && typeof window.openAtlasDex === 'function';
    const who = make(canOpen ? 'button' : 'div', 'sb-who');
    if (canOpen) {
      who.type = 'button';
      who.title = '查看' + row.name + '的图鉴资料';
      who.addEventListener('click', () => window.openAtlasDex(String(row.id)));
    }
    const src = window.AtlasArt?.pokemon?.[row.id];
    if (src) {
      const image = document.createElement('img');
      image.width = image.height = 42;
      image.alt = '';
      image.loading='lazy';image.decoding='async';image.src = src;
      who.append(image);
    }
    const caption = make('span', 'sb-caption');
    caption.append(make('strong', '', row.name), make('small', '', row.sleepType));
    who.append(caption);
    const pose = make('div', 'sb-pose');
    const rating = make('span', 'sb-grade', '★'.repeat(row.grade));
    rating.setAttribute('aria-label', row.grade + ' 星');
    pose.append(make('b', '', row.pose), rating);
    const unlocked = row.threshold <= strength;
    const unlock = make('div', 'sb-unlock');
    unlock.append(make('strong', '', row.title + ' · ' + format(row.threshold)));
    unlock.append(make('small', unlocked ? 'sb-unlocked' : 'sb-deficit', unlocked ? '已解锁' : '还差 ' + format(row.threshold - strength)));
    item.append(who, pose, unlock);
    for (const [key, label] of [['shards','碎片'], ['exp','研究 EXP'], ['candy','糖果']]) {
      const number = make('span', 'sb-prize');
      number.append(make('small', '', label), make('strong', '', format(row[key])));
      item.append(number);
    }
    const check = make('label', 'sb-check');
    const input = document.createElement('input');
    input.type = 'checkbox';
    input.dataset.styleId = row.style;
    input.checked = collected.has(row.style);
    input.setAttribute('aria-label', '收集' + row.name + '的' + row.grade + '星' + row.pose);
    check.append(input, make('span', '', input.checked ? '已收集' : '未收集'));
    item.append(check);
    return item;
  }

  function render() {
    const start = page * pageSize;
    const count = matches.length;
    get('list').replaceChildren(...matches.slice(start, start + pageSize).map(result));
    get('empty').hidden = !!count;
    root.querySelector('.sb-head').hidden = !count;
    root.querySelector('.sb-pagination').hidden = !count;
    if (!count) {
      get('empty').textContent = Number(get('all').textContent)
        ? '该状态下没有匹配的睡姿，切换至「全部」查看。'
        : '当前岛屿没有匹配的睡姿，可换一座岛或清除筛选。';
      return;
    }
    get('prev').disabled = page === 0;
    get('more').disabled = start + pageSize >= count;
    get('page').textContent = (page + 1) + ' / ' + Math.ceil(count / pageSize);
    get('total').textContent = (start + 1) + '–' + Math.min(start + pageSize, count) + ' 条，共 ' + count + ' 条';
  }

  function turnPage(delta) {
    page += delta;
    render();
    get('results').scrollIntoView({block: 'start',behavior:'instant'});
  }
  function resetFilters() {
    exactForm = null;
    search.value = sleep.value = stars.value = collection.value = '';
    order.value = 'near';
    status = 'all';
  }
  function goToRank(index) {
    if (!levels[index]) return;
    energy.value = format(levels[index][1]);
    recalculate();
  }
  for (const [id, map] of Object.entries(data.islands)) island.add(new Option(map.name,id));
  island.addEventListener('change',buildRows);
  rank.addEventListener('change',() => goToRank(rank.selectedIndex));
  get('jump').addEventListener('click',() => goToRank(rankIndex + 1));
  energy.addEventListener('input',recalculate);
  energy.addEventListener('blur',() => { if (strength !== null) energy.value = format(strength); });
  search.addEventListener('input',()=>{exactForm=null;filter();});
  for (const control of [sleep,stars,order,collection]) control.addEventListener('change',filter);
  get('list').addEventListener('change', markStyle);
  window.addEventListener('storage', event => {
    if (event.key !== storageKey && event.key !== null) return;
    collected = readCollection();
    updateProgress();
    filter(true);
  });
  for (const tab of states) tab.addEventListener('click',() => { status = tab.dataset.status; filter(); });
  get('reset').addEventListener('click',() => { resetFilters(); filter(); });
  get('prev').addEventListener('click',() => turnPage(-1));
  get('more').addEventListener('click',() => turnPage(1));
  window.setStyleSearch = (islandId, value, form, star) => {
    const parsed = readStrength(value);
    if (!Object.hasOwn(data.islands, islandId) || parsed === null) return false;
    island.value = String(islandId);
    energy.value = format(parsed);
    resetFilters();
    if (dex.has(String(form))) {
      exactForm = String(form);
      search.value = dex.get(exactForm).name;
      if (/^[1-4]$/.test(star)) stars.value = String(star);
    }
    buildRows();
    return true;
  };
  buildRows();
})();

;
/* finder.js */
(() => {
  'use strict';
  const get = id => document.getElementById(id);
  const f = id => get('finder-'+id);
  const fmt = n => n.toLocaleString('zh-CN');
  const text = (id,t) => { get(id).textContent=t; };
  const sets = {balanced:{shards:DATA,research:RESEARCH,combined:COMBINED},dozing:DOZING,snoozing:SNOOZING,slumbering:SLUMBERING};
  const thresholds = {"1": [[0, 3], [965232, 4], [2073695, 5], [4626380, 6], [8331417, 7], [19563553, 8]], "2": [[0, 3], [1574330, 4], [3511234, 5], [7162381, 6], [13488264, 7], [30491710, 8]], "3": [[0, 3], [1829448, 4], [4626380, 5], [9935824, 6], [19563553, 7], [43706487, 8]], "4": [[0, 3], [2821380, 4], [7162381, 5], [15469184, 6], [28772756, 7], [65693395, 8]], "5": [[0, 3], [3153520, 4], [7730435, 5], [16659808, 6], [30491710, 7], [68664245, 8]], "6": [[0, 3], [6010340, 4], [14339760, 5], [30491720, 6], [49915476, 7], [97371672, 8]], "7": [[0, 3], [6010340, 4], [14339760, 5], [30491720, 6], [49915476, 7], [97371672, 8]], "10001": [[0, 3], [6010340, 4], [14339760, 5], [30491720, 6], [49915476, 7], [97371672, 8]], "10002": [[0, 3], [6010340, 4], [14339760, 5], [30491720, 6], [49915476, 7], [97371672, 8]]};
  const names = [...f('island').options].map(o=>o.textContent);
  const keys = ['shards','research','combined'];
  const controls = ['island','strength','score','type','incense','event'].map(f);
  const storeKey = 'atlas-night-v1';
  const slider = get('first-score');
  // A partially typed total can shrink the slider. Keep its original preference.
  let firstPreference=Number(slider.value);
  const metric = get('rank-metric');
  const count = (id,p) => thresholds[id].findLast(entry=>p>=entry[0])[1];
  const base = {incense:'none',event:1};
  const snorlax = new Image(110,100);
  snorlax.loading='lazy';snorlax.src=AtlasArt.ui.snorlax; snorlax.alt='';
  document.querySelector('.rank-progress').append(snorlax);
  const parse = field => {
    const s=field.value.trim().normalize('NFKC');
    const n=/^(?:\d+|\d{1,3}(?:,\d{3})+)$/.test(s)?Number(s.replaceAll(',','')):NaN;
    return Number.isSafeInteger(n)?n:NaN;
  };
  function toggleExtras(show) {
    get('night-extras').hidden=!show;
    get('night-bonus').setAttribute('aria-expanded',String(show));
  }
  function restore() {
    try {
      const obj=JSON.parse(localStorage.getItem(storeKey));
      if(!obj) return;
      for(const c of [...controls,metric]) {
        if(typeof obj[c.id]!=='string' || (c.options && ![...c.options].some(o=>o.value===obj[c.id])))continue;
        c.value=obj[c.id];
      }
      const preference=Number(obj[slider.id]);
      if(Number.isInteger(preference)&&preference>=1&&preference<=99)firstPreference=preference;
      toggleExtras(f('incense').value!=='none'||Number(f('event').value)!==1);
    } catch {}
  }
  function persist() {
    try{localStorage.setItem(storeKey, JSON.stringify({...Object.fromEntries([...controls,metric].map(c=>[c.id,c.value])),[slider.id]:String(firstPreference)}));}catch{}
  }
  let model;
  const reward = (power,island,bonus) => WEEK_ENGINE.night(sets,model.type,island,power,bonus);
  function renderRanks() {
    const {power,island,bonus} = model;
    const board=get('night-ranking');
    const key=metric.value;
    const ranked=names.map((name,i)=>({name,i:i+1,value:Number(reward(power,i+1,bonus)[key])})).sort((a,b)=>b.value-a.value);
    const best=ranked[0], now=ranked.find(item=>item.i===island);
    const diff=best.value-now.value;
    const ties=ranked.filter(item=>item.value===best.value).length;
    text('rank-insight', diff ? best.name+'最高，比当前岛屿多 '+fmt(diff)+'。' : ties===8?'八座岛屿的预估收益相同。':now.name+(ties>1?'与另 '+(ties-1)+' 座岛屿并列第一。':'在当前条件下收益最高。'));
    board.replaceChildren();
    for(const item of ranked) {
      const btn=document.createElement('button');
      btn.setAttribute('aria-pressed',String(item.i===island));
      btn.type='button';
      btn.innerHTML='<span>'+item.name+'</span><i><i style="width:'+(100*item.value/(best.value||1))+'%"></i></i><b>'+fmt(item.value)+'</b>';
      btn.addEventListener('click',()=>{
        f('island').value=item.i;
        render();
        board.querySelector('[aria-pressed=true]')?.focus({preventScroll:true});
      });
      board.appendChild(btn);
    }
  }
  function progress() {
    const {map,energy}=model;
    const {name,levels}=AtlasStyles.islands[map];
    const idx=levels.findLastIndex(row=>row[1]<=energy);
    const [level,start]=levels[idx], next=levels[idx+1];
    text('island-now',name+' · 当前段位');
    text('island-level',level);
    text('level-note',next?'距离'+next[0]+'还差 '+fmt(next[1]-energy)+' 能量':'已到达本岛最高段位');
    get('level-track').value=next?(energy-start)/(next[1]-start):1;
    get('level-track').setAttribute('aria-label',get('level-note').textContent);
  }
  function friends() {
    const {island,power,type}=model;
    const list=get('night-friends');
    list.replaceChildren();
    const sleep=f('type').selectedOptions[0].text;
    if(type==='balanced'){
      text('night-friends-note','请选择具体的睡眠类型，查看本岛相遇概率。没有特征时暂无对应的概率表。');
      return;
    }
    const candidates=[];
    for(const p of ENCOUNTER_CATALOG) {
      if(p.sleep!==sleep)continue;
      const data=p.series.find(s=>s.island===names[island-1]);
      if(!data || data.rows[0][0]*100>power || data.rows.at(-1)[0]*100<power)continue;
      const row=data.rows.reduce((a,b)=>Math.abs(a[0]*100-power)<=Math.abs(b[0]*100-power)?a:b);
      if(row[1]>0)candidates.push({p,row,simulated:data.simulated});
    }
    for(const {p,row,simulated} of candidates.sort((a,b)=>b.row[1]-a.row[1]).slice(0,3)) {
      const a=document.createElement('a');
      a.href='#enc-analysis';
      a.title='查看'+p.name+'的相遇曲线 · 采样睡意之力 '+fmt(row[0]*100);
      const icon=new Image(38,38);
      icon.alt=''; icon.loading='lazy';icon.src=AtlasArt.pokemon[p.id];
      const number=document.createElement('b');
      number.textContent=(simulated?'≈ ':'')+row[1].toFixed(2)+'%';
      a.append(icon,p.name,number);
      a.addEventListener('click',()=>{
        for(const [id,v] of [['species',p.id],['island',names[island-1]],['unit','power'],['value',fmt(power)]]) {
          const field=get('enc-'+id);
          field.value=v;
          field.dispatchEvent(new Event(id==='value'?'input':'change',{bubbles:true}));
        }
      });
      list.append(a);
    }
    text('night-friends-note',candidates.length?'按最近采样点排序，≈ 为模拟估算。':'当前条件下暂无可展示的非零相遇数据。');
  }
  function split() {
    if(!model)return;
    const {island,energy,score,map}=model;
    const valid=score>=2;
    get('split-controls').hidden=!valid;
    get('split-data').replaceChildren();
    text('split-basis',names[island-1]+' · 共 '+score+' 分');
    if(!valid) {text('split-summary','至少需要 2 分才能进行分配。');return;}
    slider.max=score-1;
    slider.value=Math.min(score-1,firstPreference);
    const first=Number(slider.value), second=score-first;
    text('split-first',first+' 分'); text('split-second',second+' 分');
    const session = s => {
      const p=energy*s, r=reward(p,island,base);
      return [count(map,p),Number(r.shards),Number(r.research),Number(r.combined)];
    };
    const one=session(score),a=session(first),b=session(second),total=a.map((v,i)=>v+b[i]);
    const header=['方案','只数','梦之碎片','研究 EXP','合计'];
    const rows=[['一觉睡完',one],['第一次',a],['第二次',b],['分睡合计',total]];
    get('split-data').innerHTML='<table><thead><tr>'+header.map(k=>'<th scope="col">'+k+'</th>').join('')+'</tr></thead><tbody>'+rows.map(([k,v])=>'<tr><th scope="row">'+k+'</th>'+v.map(t=>'<td>'+fmt(t)+'</td>').join('')+'</tr>').join('')+'</tbody></table>';
    const delta=i=>total[i]===one[i]?'相同':(total[i]>one[i]?'多 ':'少 ')+fmt(Math.abs(total[i]-one[i]))+(i===0?' 只':'');
    text('split-summary','与一觉睡完相比，分睡的研究只数'+delta(0)+'，碎片与 EXP 合计'+delta(3)+'。实际分睡还需满足游戏的睡眠时长要求。');
  }
  function render() {
    const energy=parse(f('strength')), score=parse(f('score')), island=+f('island').value;
    const type=f('type').value, power=score*energy, map=island===8?10001:island;
    const bonus={incense:f('incense').value,event:Number(f('event').value)};
    model={energy,score,island,type,power,map,bonus};
    const sections=[document.querySelector('.night-columns'),document.querySelector('.split-sleep')];
    const validScore=score>=1&&score<=100;
    f('strength').setAttribute('aria-invalid',String(!Number.isFinite(energy)));
    f('score').setAttribute('aria-invalid',String(!validScore));
    f('event').setAttribute('aria-invalid',String(!(bonus.event>=1)));
    const valid=validScore && Number.isSafeInteger(power);
    text('finder-power',valid?fmt(power):'—');
    text('finder-equiv',valid?fmt(power/100):'—');
    const mod=[bonus.incense==='none'?'':f('incense').selectedOptions[0].text,bonus.event===1?'':'碎片活动 ×'+bonus.event].filter(Boolean).join(' · ');
    text('night-modifiers',mod);
    try {
      if(!Number.isFinite(energy))throw Error('请输入非负整数能量。');
      if(!validScore)throw Error('睡眠分数应为 1 至 100 的整数。');
      if(!valid)throw Error('睡意之力过大，无法精确计算。');
      const result=reward(power,island,bonus);
      for(const k of keys) f(k).textContent=fmt(result[k]);
      f('badge').textContent=result.interpolated?'插值估算':'原始采样点';
      f('detail').textContent='';
      sections.forEach(s=>s.hidden=false);
      renderRanks();
      progress();
      friends();
      split();
      persist();
    } catch(e) {
      model=null;
      f('detail').textContent=e.message;
      f('badge').textContent='';
      keys.forEach(k=>f(k).textContent='—');
      sections.forEach(s=>s.hidden=true);
    }
  }
  get('night-bonus').onclick=()=>toggleExtras(get('night-extras').hidden);
  f('form').onsubmit=e=>e.preventDefault();
  f('form').addEventListener('input',render);
  f('strength').onblur=()=>{if(Number.isFinite(parse(f('strength')))){ f('strength').value=fmt(parse(f('strength'))); if(model)persist(); }};
  get('night-reset').onclick=()=>{
    f('form').reset(); firstPreference=30;metric.selectedIndex=0;
    toggleExtras(false);render();
  };
  slider.oninput=()=>{firstPreference=Number(slider.value);split();if(model)persist();};
  metric.onchange=()=>{if(model){renderRanks();persist();}};
  get('go-styles').onclick=()=>{if(model)window.setStyleSearch(model.map,model.energy);};
  get('go-chart').onclick=()=>{if(model)window.focusAtlasChart(model.power,metric.value,model.type);};
  restore();
  render();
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
  function draw() {
    const entry = catalog.get(species.value);
    if (!entry) return;
    const curve=entry.series.find(s=>s.island===island.value);
    if(!curve)return;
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
    get('label').textContent=nights?'选中 '+nights+' 晚，至少遇到一次'+entry.name+'的概率'+(curve.simulated?'（模拟）':''):gaps===buttons.length?'本周暂无可计算的夜晚':'请选择要计入的夜晚';
    const rounded=(100*(1-miss)).toFixed(2);
    get('value').textContent=!nights?'—':miss>0&&rounded==='100.00'?'>99.99%':rounded+'%';
    get('explain').textContent='沿用上方每天的能量和分数，按「'+island.value+'」和「'+entry.sleep+'」估算。点击日期可排除或重新计入。';
    get('note').textContent=(gaps?gaps+' 晚缺少有效采样，未计入。':'')+'按各晚相互独立估算，使用最近采样点。结果为 1 减去各晚都没遇到的概率，未计入活动或熏香。';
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

;
/* graduate-rules.js */
// 同种个体毕业判定。参数依据 iqdooh.top 的公开毕业标准及物种表。
// 产量试算和个体排名有自己的输入，这里的毕业线只随该个体和指定口径变化。
(() => {
  'use strict';
  // [tables]
  const evolutions = {"1":"3","2":"3","4":"6","5":"6","7":"9","8":"9","10":"12","11":"12","19":"20","23":"24","27":"28","35":"36","37":"38","7006":"7007","39":"40","50":"51","52":"53","54":"55","56":"57","58":"59","69":"71","70":"71","74":"76","75":"76","79":"80","81":"462","82":"462","84":"85","92":"94","93":"94","104":"105","133":"134","147":"149","148":"149","152":"154","153":"154","155":"157","156":"157","158":"160","159":"160","172":"26","173":"36","174":"40","175":"468","176":"468","177":"178","179":"181","180":"181","194":"195","7054":"980","198":"430","215":"461","228":"229","246":"248","247":"248","252":"254","253":"254","255":"257","256":"257","258":"260","259":"260","280":"282","281":"282","287":"288","304":"306","305":"306","316":"317","328":"330","329":"330","333":"334","353":"354","360":"202","363":"365","364":"365","371":"373","372":"373","387":"389","388":"389","390":"392","391":"392","393":"395","394":"395","403":"405","404":"405","425":"426","438":"185","439":"122","440":"113","447":"448","453":"454","459":"460","517":"518","546":"547","557":"558","590":"591","627":"628","696":"697","710":"711","710-2":"711-2","710-3":"711-3","710-4":"711-4","714":"715","736":"738","737":"738","742":"743","759":"760","848":"849","906":"908","907":"908","909":"911","910":"911","912":"914","913":"914","921":"923","922":"923","957":"959","958":"959","974":"975"};
  const discouraged = new Set(["10","11","12","19","20","23","24","9001","9001-2","9002","9007","27","28","35","36","39","40","50","51","52","53","54","55","56","57","58","59","79","80","104","105","115","122","132","9004","9005","9005-2","134","135","173","174","175","176","185","197","198","199","202","228","229","287","288","289","302","303","311","312","333","334","353","354","360","380","430","438","439","468","470","475","517","518","557","558","700","701","764","777","848","8001","849"]);
  const usable = {"1":"AAA","2":"AAA","3":"AAA","4":"AAA","5":"AAA","6":"AAA","7":"AAA+ABB","8":"AAA+ABB","9":"AAA+ABB","50":"","51":"","69":"AAA","70":"AAA","71":"AAA","74":"AAA","75":"AAA","76":"AAA","83":"AAA","92":"ABB","93":"ABB","94":"ABB","113":"AAA","115":"","122":"","127":"AAA","132":"","147":"AAA+ABB","148":"AAA+ABB","149":"AAA+ABB","194":"AAA","7054":"AAA","195":"AAA","225":"AAA","242":"AAA","246":"AAA+ABB","247":"AAA+ABB","248":"AAA+ABB","303":"","304":"AAA","305":"AAA","306":"AAA","328":"AAA","329":"AAA","330":"AAA","359":"AAA","403":"AAA+ABB","404":"AAA+ABB","405":"AAA+ABB","439":"","440":"AAA","442":"AAA","453":"AAA","454":"AAA","459":"AAA","460":"AAA","546":"AAA","547":"AAA","590":"AAA","591":"AAA","710":"AAA","710-2":"AAA","710-3":"AAA","710-4":"AAA","711":"AAA","711-2":"AAA","711-3":"AAA","711-4":"AAA","736":"AAA+ABB","737":"AAA+ABB","738":"AAA+ABB","742":"AAA+ABB","743":"AAA+ABB","759":"AAA+ABB","760":"AAA+ABB","764":"","780":"AAA","845":"AAA","906":"AAA","907":"AAA","908":"AAA","909":"AAA","910":"AAA","911":"AAA","912":"AAA","913":"AAA","914":"AAA","974":"AAA","975":"AAA","980":"AAA"};
  const demand = {"咖啡":84,"肠":84,"油":96,"土豆":90,"蛋":105,"苹果":105,"番茄":99,"奶":123,"叶子":90,"玉米":84,"豆":84,"牛油果":84,"南瓜":60,"蘑菇":93,"姜":117,"葱":81,"蜜":114,"可可":90,"坚果":90};
  // ID → 基础间隔、食材率、技能率、A/B/C 食材、A1/A30/A60/B30/B60/C60 数量
  const production = {
    "3": [2800,0.266,0.021,"蜜","番茄","土豆",2,5,7,4,7,6],
    "6": [2400,0.224,0.016,"肠","姜","叶子",2,5,7,4,7,6],
    "9": [2800,0.275,0.021,"奶","可可","肠",2,5,7,3,5,7],
    "28": [2800,0.108,0.043,"南瓜","玉米","土豆",1,2,4,4,6,7],
    "51": [2650,0.19,0.02,"番茄","葱","豆",2,5,7,3,4,8],
    "71": [2800,0.233,0.039,"番茄","土豆","葱",2,5,7,4,6,4],
    "76": [3100,0.28,0.052,"豆","土豆","蘑菇",2,5,7,4,6,4],
    "83": [3000,0.16,0.043,"葱","肠","姜",2,5,7,8,13,12],
    "94": [2200,0.166,0.024,"叶子","蘑菇","油",2,5,7,4,6,8],
    "113": [3300,0.236,0.023,"蛋","土豆","蜜",2,5,7,4,7,8],
    "115": [2650,0.222,0.032,"姜","土豆","豆",2,5,7,4,6,8],
    "122": [2800,0.216,0.039,"番茄","土豆","葱",2,5,7,4,6,4],
    "127": [2400,0.216,0.031,"蜜","苹果","肠",2,5,7,5,8,7],
    "132": [3500,0.201,0.036,"油","葱","尾巴",2,5,7,3,5,3],
    "149": [2600,0.264,0.026,"叶子","玉米","油",2,5,7,4,7,8],
    "195": [3400,0.19,0.032,"蘑菇","土豆","肠",2,5,7,6,10,12],
    "225": [2500,0.188,0.03,"蛋","苹果","可可",2,5,7,6,9,5],
    "242": [3100,0.238,0.023,"蛋","土豆","蜜",2,5,7,4,7,8],
    "248": [2700,0.266,0.052,"姜","豆","肠",2,5,7,5,8,8],
    "303": [3200,0.204,0.038,"油","玉米","番茄",2,5,7,4,6,8],
    "306": [3000,0.285,0.052,"肠","咖啡","豆",2,5,7,3,5,7],
    "330": [2700,0.172,0.039,"牛油果","叶子","豆",2,5,7,6,9,12],
    "359": [2950,0.178,0.038,"可可","苹果","蘑菇",2,5,7,8,12,7],
    "405": [2400,0.2,0.023,"番茄","油","咖啡",2,5,7,4,7,5],
    "430": [3200,0.143,0.067,"咖啡","豆","叶子",1,2,4,3,6,4],
    "442": [3500,0.198,0.036,"蘑菇","南瓜","葱",2,5,7,3,5,6],
    "454": [3400,0.229,0.043,"油","肠","肠",2,5,7,5,8,null],
    "460": [3000,0.25,0.044,"番茄","蛋","蘑菇",2,5,7,4,7,5],
    "547": [2400,0.199,0.038,"坚果","牛油果","番茄",2,5,7,3,5,7],
    "558": [3200,0.239,0.064,"牛油果","土豆","油",1,2,4,3,5,5],
    "591": [3500,0.204,0.047,"蘑菇","蛋","番茄",2,5,7,7,10,11],
    "701": [2400,0.192,0.052,"叶子","姜","肠",1,2,4,3,4,5],
    "711-2": [3100,0.13,0.049,"南瓜","豆","土豆",2,5,7,11,18,15],
    "711": [3200,0.13,0.049,"南瓜","豆","土豆",2,5,7,11,18,15],
    "711-3": [3300,0.13,0.049,"南瓜","豆","土豆",2,5,7,11,18,15],
    "711-4": [3400,0.13,0.049,"南瓜","豆","土豆",2,5,7,11,18,15],
    "738": [2800,0.194,0.051,"咖啡","蘑菇","蜜",2,5,7,4,7,11],
    "743": [2300,0.194,0.025,"蜜","油","玉米",2,5,7,4,6,5],
    "760": [2800,0.229,0.013,"玉米","肠","蛋",2,5,7,6,10,9],
    "764": [2500,0.167,0.035,"玉米","姜","可可",2,5,7,6,9,7],
    "780": [3500,0.294,0.046,"豆","牛油果","肠",2,5,7,3,4,7],
    "845": [2700,0.165,0.039,"油","土豆","蛋",2,5,7,4,7,8],
    "908": [2600,0.19,0.022,"土豆","奶","姜",2,5,7,6,9,8],
    "911": [2700,0.268,0.062,"苹果","肠","叶子",2,5,7,4,6,5],
    "914": [2600,0.232,0.024,"豆","葱","油",2,5,7,2,4,6],
    "975": [2800,0.209,0.042,"土豆","肠","南瓜",2,5,7,5,9,4],
    "980": [3500,0.208,0.055,"可可","咖啡","土豆",2,5,7,4,7,9],
  };
  // [/tables]
  const names = new Map(window.AtlasDex.map(p=>[String(p.id),p.name]));
  const natures = window.AtlasEval.natures;
  const modifiable = {speedS:'speedM',skillS:'skillM',ingS:'ingM'};
  const skillLabels = {speedS:'帮忙速度',skillS:'技能概率',ingS:'食材概率'};
  const lowered = new Set(['702','243','244','245','488','150']);
  const berryPromotion = new Set(['243','244','245','488','380','150']);
  const grades = ['不合格','和解','毕业','大毕业','超级毕业'];
  const cutoffs = {
    fruit: [[1.70,1.80,null,2],[null,1.55,1.75,2]],
    skill: [[1.60,1.75,1.84,2],[1.55,1.60,1.70,1.90]],
    special:[[1.55,1.60,1.84,2],[1.50,1.55,1.70,1.90]],
    food:  [[1.58,1.63,1.75,2],[1.48,1.55,1.70,1.90]]
  };
  const energyLimits = [[30,20,10,3],[50,30,15,5]];
  // 按最终形态给出间隔与技能率。树果型技能按方向折成等量树果，固定技能按档位换算。
  const energy = {
    778: {time:2500, base:.035, normal:56.17, reverse:40.278},
    254: {time:2300, base:.030, normal:50, reverse:36.6},
    392: {time:2400, base:.033, normal:50, reverse:37.2},
    628: {time:2400, base:.035, normal:50, reverse:39},
    715: {time:2700, base:.048, berry:[234,300,384,492]},
    196: {time:2400, base:.044, berry:[174,224,286,366]},
    181: {time:2500, base:.047, berry:[168,214,274,352]},
    381: {time:2800, base:.030, dragons:[51.6,57.6,65.4,71.5,78]}
  };
  const noData = new Set(['54','55','185','438']);
  const idOf = p => String(p.id ?? p.number);
  const finalOf = id => evolutions[id] || id;
  function kind(p) {
    const id=idOf(p);
    if (energy[finalOf(id)] || noData.has(id)) return 'energy';
    if (id==='491' || p.specialty==='树果') return 'fruit';
    return p.specialty==='食材' ? 'food' : 'skill';
  }
  function perHelp(p, seconds, pity) {
    return pity ? p / (1 - (1-p) ** Math.ceil(144000/seconds)) : p;
  }
  function energyProfile(final, level, config){
    const e=energy[final];
    if (!e) return null;
    const d=Math.max(config.latiasActive ? 2 : 1,Number(String(config.dragonCount ?? 1).replace(/^d/,''))||1);
    const weight=e.berry ? 6858/e.berry[level/10-5] :
      e.dragons ? (e.dragons[d-1] ?? e.dragons[0])+(config.latiasActive ? 10 : 0) :
      config.direction==='reverse' ? e.reverse : e.normal;
    const rate = factor => perHelp(e.base*factor,e.time,config.pityOn);
    const baseline = 1+rate(1)*weight;
    return {key:[e.time,e.base,weight,!!config.pityOn].join('/'),
      scale:(proc,fruit)=>(1+Number(fruit)+weight*rate(proc))/baseline};
  }
  const tierOf = level => level>=80 ? 80 : level>=70 ? 70 : level>=60 ? 60 : 50;
  function setup(p,c){
    const id=idOf(p), final=finalOf(id), type=kind(p);
    const level=tierOf(c.level);
    const count=Number.isInteger(c.slotCount) ? Math.min(5,Math.max(0,c.slotCount)) : Math.max(3,level/10-3);
    const all=(c.subskills || []).slice(0,5);
    const upgraded=[];
    const active=all.slice(0,count).map(x=>{
      if (c.seed===false || !modifiable[x] || all.includes(modifiable[x]) || c.seedSkip?.includes(x)) return x;
      upgraded.push(skillLabels[x]);
      return modifiable[x];
    });
    const nature=natures.find(n=>n.id===c.nature || n.name===c.nature) || natures[0];
    const profile=energyProfile(final,level,c);
    return {id,final,type,level,count,active,nature,profile,upgraded,gold:active.includes('helperBonus')};
  }
  function value(type,skills,n,profile){
    const has=s=>Number(skills.includes(s));
    const interval=(100-14*has('speedM')-7*has('speedS')-5*has('helperBonus'))*n.speed;
    if (type==='fruit') return (100+50*has('fruitS'))/interval;
    if (type==='food') return (100+36*has('ingM')+18*has('ingS'))*n.food/interval;
    const proc=(100+36*has('skillM')+18*has('skillS'))*n.proc;
    return type==='skill' ? proc/interval :
      profile ? profile.scale(proc/100,has('fruitS'))*100/interval : null;
  }
  function ratio(p,c={}){
    const x=setup(p,c);
    return value(x.type,x.active,x.nature,x.profile);
  }
  // 所有合法五槽面板按生效的增益去重。未解锁的剩余槽可容纳同类 M，
  // 因此只有未配对 S 的数量超过剩余槽数时，才一定会发生银色种子升档。
  const panels = {
    fruit:['speedM','speedS','fruitS'],
    food:['speedM','speedS','ingM','ingS'],
    skill:['speedM','speedS','skillM','skillS'],
    energy:['speedM','speedS','skillM','skillS','fruitS']
  };
  const comparisonCache=new Map();
  function distribution(type,count,gold,profile){
    const key=[type,count,gold,profile?.key].join(':');
    if (!comparisonCache.has(key)){
      const keys=panels[type], distinct=new Map();
      for (let m=0;m<(1<<keys.length);m++){
        const panel=keys.filter((_,i)=>m & (1<<i));
        if (gold) panel.push('helperBonus');
        const need=panel.filter(s=>modifiable[s] && !panel.includes(modifiable[s])).length;
        if (panel.length>count || need>5-count) continue;
        for (const n of natures) {
          const v=value(type,panel,n,profile);
          distinct.set(v.toPrecision(12),v);
        }
      }
      comparisonCache.set(key,[...distinct.values()].sort((a,b)=>b-a));
    }
    return comparisonCache.get(key);
  }
  function label(type,gold,score,raw=false){
    // 通用版的树果型显示名称有独立映射，尤其是非金帮的两个和解区间。
    if (type==='fruit' && !raw) score=(gold?[0,1,1,3,4]:[0,1,1,2,3])[score];
    return (gold?'金帮':'')+grades[score];
  }
  function boundaries(x,standard){
    const {type,id,gold}=x;
    let ranks=[];
    let lines;
    if (type==='energy'){
      const initial=distribution(type,3,gold,standard);
      ranks=energyLimits[Number(gold)];
      lines=ranks.map(rank=>initial[rank-1]);
    } else {
      const table=type==='skill' && lowered.has(id) ? 'special' : type;
      lines=cutoffs[table][Number(gold)];
    }
    return lines.map((ratio,i)=>({grade:label(type,gold,i+1),rawGrade:label(type,gold,i+1,true),
      ratio,score:i+1,rank:ranks[i]})).filter(line=>line.ratio!=null);
  }
  const skillFood={
    28:[6,'玉米','土豆','南瓜'], 558:[6,'牛油果','土豆','油'], 701:[6,'叶子','肠','姜'],
    430:[3.87,'蘑菇','肠','豆','咖啡'],303:[1.4585,'土豆','油','番茄','玉米'],743:[2,'蜜','油','玉米']
  };
  function patternOf(c){
    const s=c.slots;
    if (!s || ![0,1].includes(s[1]) || ![0,1,2].includes(s[2])) return '';
    return 'A'+'AB'[s[1]]+'ABC'[s[2]];
  }
  // 该食材表中只有吉利蛋按徽章形态计算。
  const helps=(seconds,level,id)=>86400/(seconds*.45*(1-.002*(level-1))*(id==='113'?.88:1));
  // 参考标准默认按无限持有、无露营券计算。单食材列榜首是食材 M + 冷静的同级日产。
  const columnCache={};
  function topOutputs(level){
    if (columnCache[level]) return columnCache[level];
    const result={}, n=level===50?2:3;
    for (const [id,row] of Object.entries(production)){
      if (id==='430') continue;
      const [seconds,f,s,a,b,c,a0,a1,a2,b1,b2,c2]=row;
      const units={[a]:a0+a1+(n===3?a2:0),[b]:b1+(n===3?b2:0)};
      if (c && c!==b && c!==a) units[c]=n===3 ? c2 : 0;
      const special=skillFood[id]||[];
      for (const name of new Set([a,b,c,...special.slice(1)])){
        if (!demand[name]) continue;
        const expected=(units[name]||0)*f*1.632/n + (special.includes(name)?special[0]*s:0);
        result[name]=Math.max(result[name]||0,expected*helps(seconds,level,id));
      }
    }
    return columnCache[level]=result;
  }
  function coverage(x,pattern,level,c){
    const r=production[x.final];
    if (!r) return [];
    const n=level===50 ? 2 : 3, actual={};
    const help=helps(r[0],level,x.final);
    const perSlot=help*r[1]*value('food',x.active,x.nature)/n;
    const top=topOutputs(level);
    for (let i=0;i<n&&pattern;i++){
      const letter=pattern[i], name=r['ABC'.indexOf(letter)+3];
      if (!name) continue;
      const quantity=r[letter==='A'?i+6:letter==='B'?i+8:11];
      actual[name]=(actual[name]||0)+perSlot*quantity;
    }
    const special=skillFood[x.final];
    if (special && x.type==='skill'){
      const bonus=value('skill',x.active,x.nature);
      const speed=value('fruit',x.active.filter(s=>s!=='fruitS'),x.nature);
      const amount=help*speed*perHelp(r[2]*bonus/speed,r[0],c.pityOn)*special[0];
      for (const name of special.slice(1)) actual[name]=(actual[name]||0)+amount;
    }
    return Object.entries(actual).filter(([name])=>demand[name]).map(([name,count])=>({
      name, count, ratio:count/demand[name], yieldRatio:top[name]?count/top[name]:null,
      letter:'ABC'[r.indexOf(name)-3] || ''
    })).sort((a,b)=>b.ratio-a.ratio);
  }
  function foodDecision(x,c,result,score){
    const pattern=patternOf(c), food=x.type==='food', rows=coverage(x,pattern,x.level,c);
    const best=rows[0], third=rows.find(r=>r.letter==='C');
    const valid=usable[x.id]?.includes(pattern);
    result.pattern=pattern;
    result.coverage=rows;
    if (food && !pattern) {
      result.pending=true;
      result.grade='待填写';
      result.warning='请选完整三个食材槽';
      return;
    }
    const special=grade=>{ result.grade=grade; result.warning=''; };
    if (food && pattern.endsWith('C') && result.ratio>2+1e-12 && third?.ratio>1.2 &&
        (third.yieldRatio==null || third.yieldRatio>=.9)){
      result.notes.push('C 位覆盖率超过 120%，产量达到该食材标杆的 90%');
      return special('极致完美闪 G 金帮超级毕业');
    }
    const eligible=!food || (pattern!=='ABA' && (discouraged.has(x.id) || pattern==='ABC' ||
      (['AAA','ABB'].includes(pattern) && !valid)));
    if (eligible && score>=1 && best?.ratio>=1.2 && (best.yieldRatio==null || best.yieldRatio>=.88)){
      result.notes.push(best.name+'覆盖率 '+(best.ratio*100).toFixed(1)+'%');
      return special(best.ratio>=1.4 && (best.yieldRatio==null || best.yieldRatio>1) ? '极致邪修' : '邪修');
    }
    if (!food) return;
    if (pattern==='ABC' || pattern==='ABA'){
      result.notes.push(pattern+' 食材组合按独立规则判为不合格');
      return special('不合格');
    }
    if (pattern==='AAB' || pattern==='AAC'){
      const early=value('food',x.active.slice(0,2),x.nature);
      const works=usable[x.id]?.includes('AAA') && (early>=1.63 || rows.some(r=>r.letter==='A' && r.ratio>=1.2));
      result.notes.push(pattern+' 按前两槽效率与 A 食材覆盖率判断过渡价值');
      return special(works?'aax打工':'不合格');
    }
    if (!valid && !result.warning) result.warning=pattern+' 组合不可用';
    if (x.final==='149' || x.final==='248') {
      result.notes.push('大器晚成型，食谱覆盖率不调整档位');
      return;
    }
    const testLevel=Math.max(60,x.level);
    const leader=testLevel===x.level?best:coverage(x,pattern,testLevel,c)[0];
    if (!leader) return;
    result.decisionCoverage=leader;
    const factor=leader.ratio;
    const revised=score>0 && factor<1 ? 0 : score===1 && factor>=1.2 ? 2 : score>=2 && factor<1.05 ? 1 : score;
    if (revised!==score){
      result.grade=label(x.type,x.gold,revised);
      result.notes.push('Lv.'+testLevel+' '+leader.name+'覆盖率 '+(factor*100).toFixed(1)+'%，由'+label(x.type,x.gold,score)+'调整');
    }
  }
  function evaluate(p,c={}){
    const x=setup(p,c);
    const {id,type,level,count,active,nature,gold,profile,final}=x;
    const notes=[];
    const result={kind:type,level,slotCount:count,basis:names.get(final)||p.name,gold,notes,grade:'待填写',
      pending:true,graduated:false,rawGrade:'',ratio:null,gradeRatio:null,rank:null,total:0,thresholds:[],warning:''};
    if (id==='7045' || id==='7046') notes.push('参考站未列此地区形态，采用功能型通用规则');
    if (discouraged.has(id)) result.warning=id==='380' ? '如无毕业拉帝欧斯，不推荐使用' : '不推荐使用';
    if (noData.has(id)){
      result.grade='不推荐使用';
      result.warning='参考站未提供该种能量参数';
      return result;
    }
    if (x.upgraded.length) notes.push('银色种子模拟升级'+x.upgraded.join('、')+' S → M');
    const standard=type==='energy'?energyProfile(final,50,c):null;
    const lines=boundaries(x,standard);
    result.thresholds=lines;
    if (!c.subskills?.some(Boolean)) {
      result.warning=result.warning || '请先选择副技能';
      return result;
    }
    const values=distribution(type,count,gold,profile);
    result.ratio=value(type,active,nature,profile);
    result.gradeRatio=standard?value(type,active,nature,standard):result.ratio;
    result.total=values.length;
    result.rank=values.filter(v=>v>result.ratio+1e-12).length+1;
    let score=0;
    for (const line of lines) if (result.gradeRatio>=line.ratio-1e-12) score=line.score;
    result.rawGrade=label(type,gold,score,true);
    if (lowered.has(id)) notes.push('该种使用专属功能型门槛');
    if (berryPromotion.has(id) && active.includes('fruitS') && score<4){
      score++;
      notes.push('树果数量 S 生效，评价上调一档');
    }
    result.pending=false;
    result.grade=label(type,gold,score);
    if (type==='energy'){
      if (!active.includes('fruitS')) result.warning='建议严选树果数量 S';
      if (level>50) notes.push('用当前副技能按 Lv.50 基准判断能量档位');
    }
    if (type==='food' || (type==='skill' && skillFood[final])) foodDecision(x,c,result,score);
    result.graduated=!result.pending && !result.warning && result.grade.endsWith('毕业');
    return result;
  }
  window.AtlasGraduation={kind,ratio,evaluate};
})();

;
/* lab.js */
(() => {
 'use strict';
 const $=id=>document.getElementById(id), el=id=>$('lb-'+id), engine=window.AtlasEval;
 const mons=new Map(AtlasDex.map(p=>[String(p.id),p])), names=new Map(engine.natures.map(n=>[n.id,n.name]));
 const skills=new Map(engine.subskills.map(n=>[n.id,n.name]));
 const nav=[...$('lab-nav').querySelectorAll('a')];
 const rerun=()=>{};
 window.visitRating=(id,config,uid)=>{
   if(!mons.has(String(id)))return;
   window.openRating(String(id),config,uid);
   nav[0].click();
 };
 const key='sleep-atlas.helpers.v1', picked=new Set(), cache=new Map();
 let items=[], limit=24, align=true;
 const unique=()=>window.crypto?.randomUUID?.()||Date.now().toString(36)+Math.random().toString(36).slice(2);
 const fmt=(n,d=0)=>Number.isFinite(n)?n.toLocaleString('zh-CN',{maximumFractionDigits:d}):'—';
 function make(tag,txt,cls){
   const n=document.createElement(tag);
   if(txt!=null)n.textContent=txt;
   if(cls)n.className=cls;
   return n;
 }
 function action(txt,run,cls){
   const b=make('button',txt,cls);b.type='button';b.onclick=run;return b;
 }
 engine.methodology.forEach(note=>el('method').append(make('p',note)));
 function message(text,undo){
   const msg=el('feedback');msg.hidden=!text;
   msg.replaceChildren(text);
   if(undo)msg.append(action('撤销',undo));
 }
 function sanitize(raw){
   if(!Array.isArray(raw))throw Error();
   const used=new Set();
   return raw.map(r=>{
     const id=String(r.id),p=mons.get(id);
     if(!p||!r.config||typeof r.config!=='object'||Array.isArray(r.config))throw Error();
     const name=typeof r.name==='string'?r.name.trim().slice(0,32):'';
     const uid=typeof r.uid==='string'&&/^[a-z0-9-]{6,64}$/i.test(r.uid)?r.uid:unique();
     if(used.has(uid))throw Error();
     used.add(uid);
     return {id,name:name||p.name,config:engine.normalize(p,r.config),uid};
   });
 }
 window.AtlasReadHelpers=sanitize;
 const recoveryKey=key+':recovery';
 let snapshot,damaged='',rescue='',blocked=false;
 function recovery(){
   const panel=el('rescue');
   panel.hidden=!rescue&&!damaged&&!blocked;
   panel.firstElementChild.textContent=blocked?'无法读取本机存储，暂时无法保存。':
     damaged?'原存档部分损坏，已读取可恢复的伙伴。下次保存前会保留原文件。':'已在本机保留损坏前的原始文件。';
   el('original').hidden=!rescue&&!damaged;
 }
 el('original').onclick=()=>{
   const link=make('a'),url=URL.createObjectURL(new Blob([damaged||rescue],{type:'application/json'}));
   link.href=url;link.download='眠岛伙伴-原始存档.json';link.click();setTimeout(()=>URL.revokeObjectURL(url),30000);
 };
 function read(){
   let raw;
   try{raw=localStorage.getItem(key);rescue=localStorage.getItem(recoveryKey)||''}
   catch{blocked=true;recovery();return}
   snapshot=raw;damaged='';blocked=false;
   try{items=sanitize(raw==null?[]:JSON.parse(raw))}
   catch{
     damaged=raw||' ';items=[];
     const seen=new Set();
     try{
       const rows=JSON.parse(raw);
       if(Array.isArray(rows))for(const v of rows){
         try{
           const [one]=sanitize([v]);
           if(seen.has(one.uid))one.uid=unique();
           items.push(one);seen.add(one.uid);
         }catch{}
       }
     }catch{}
   }
   recovery();
 }
 read();
 function save(list){
   try{
     if(blocked||localStorage.getItem(key)!==snapshot){
       message('本机存档不可用或已在另一窗口更改，请刷新核对后再保存。');return false;
     }
     if(damaged){
       const prior=localStorage.getItem(recoveryKey);
       if(prior&&prior!==damaged){message('已有其他恢复文件，请先下载并核对原始存档。');return false}
       localStorage.setItem(recoveryKey,damaged);rescue=damaged;
     }
     const data=JSON.stringify(list);
     localStorage.setItem(key,data);snapshot=data;damaged='';recovery();
   }catch{
     message('保存失败。请检查浏览器的存储权限和剩余空间。');return false;
   }
   items=list;
   message('');render();
   document.dispatchEvent(new Event('atlas:box'));
   return true;
 }
 window.getAtlasHelpers=()=>JSON.parse(JSON.stringify(items));
 window.saveAtlasHelper=(id,c,uid,nickname)=>{
   const p=mons.get(String(id));if(!p)return;
   const old=items.find(t=>t.uid===uid&&t.id===String(id));
   const row={id:String(id),uid:old?.uid||unique(),name:old?.name||String(nickname||p.name).slice(0,30),config:engine.normalize(p,c)};
   if(!save([row,...items.filter(t=>t.uid!==row.uid)]))return;
   return row.uid;
 };
 addEventListener('storage',e=>{
   if(e.key!==key&&e.key!==null)return;
   read();
   window.detachRating?.();
   message('盒子已和另一个窗口同步。');render();document.dispatchEvent(new Event('atlas:box'));
 });
 function result(item,config=item.config){
   config={...config,hours:24};
   const ckey=item.id+JSON.stringify(config);
   if(!cache.has(ckey)){
     if(cache.size>1800)cache.clear();
     cache.set(ckey,engine.percentile(mons.get(item.id),config));
   }
   return cache.get(ckey);
 }
 function photo(id){
   const n=make('img');n.alt='';n.width=n.height=52;n.loading='lazy';n.decoding='async';n.src=AtlasArt.pokemon[id];return n;
 }
 function compare(){
   const dest=el('comparison'),sel=items.filter(x=>picked.has(x.uid));
   dest.hidden=!sel.length;el('clear').hidden=!sel.length;
   if(!sel.length)return;
   const head=make('div',null,'lb-between'),label=make('label'),toggle=make('input');
   toggle.type='checkbox';toggle.checked=align;toggle.onchange=()=>{align=toggle.checked;compare()};
   const current=window.getRating?.();
   label.append(toggle,'统一为评级页的等级与环境');
   head.append(make('strong','个体对比 · '+sel.length+'/4'),label);dest.replaceChildren(head);
   const rows=sel.map(h=>{
     const cfg={...h.config};
     if(align&&current)for(const k of ['level','favorite','bonus','camp','sleepHours','checkHours','energy','hb','goldLocks','map','exFood','exBerry','favTypes','skillBoost','pityMode','judge'])cfg[k]=current.config[k];
     return {h,cfg,v:result(h,cfg)};
   });
   const wrap=make('div',null,'lb-scroll'),tbl=make('table'),tr=tbl.insertRow();
   tr.append(make('th','每日表现'));
   for(const {h,cfg} of rows){
     const cell=make('th'),button=action(h.name,()=>window.visitRating(h.id,h.config,h.uid));
     cell.append(photo(h.id),button,make('small','Lv.'+cfg.level));tr.append(cell);
   }
   for(const [text,k,d] of [['同种百分位','percentile',1],['综合能量','total',0],['技能率 %','skillRate',2],['食材能量','foodEnergy',0],['食材率 %','foodRate',2],['树果能量','berryEnergy',0],['食材数量','foodCount',1],['技能触发','skills',2],['帮忙次数','helps',1]]){
     const r=tbl.insertRow();r.append(make('th',text));
     const vals=rows.map(a=>a.v.valid?a.v[k]:null),best=Math.max(...vals);
     const sameAxis=k!=='percentile'||rows.every(a=>a.v.metricKey===rows[0].v.metricKey);
     vals.forEach((v,i)=>{
       const td=r.insertCell(),res=rows[i].v;
       td.textContent=fmt(v,d);
       if(k==='percentile'&&res.valid){
         td.textContent=v==null?'并列':fmt(v,d)+'%';
         td.append(make('small',res.metricLabel));
       }
       if(sameAxis&&v!=null&&v===best&&vals.some(x=>x!=null&&x<best))td.className='lb-best';
     });
   }
   const n=tbl.insertRow();n.append(make('th','性格'));
   for(const {cfg} of rows)n.insertCell().textContent=names.get(cfg.nature)||'—';
   wrap.append(tbl);dest.append(wrap,make('p',align?'保留各自的性格、副技能、食材与主技能等级。切换评级参数后自动重算，不改动存档。':'使用每只伙伴保存时的等级和环境。'));
 }
 function card(h){
   const p=mons.get(h.id),v=result(h),c=h.config,article=make('article',null,'lb-card');
   const header=make('div',null,'lb-head'),body=make('div'),rating=AtlasGraduation.evaluate(p,c),grade=make('b',rating.grade);
   if(rating.warning&&!rating.pending){grade.className='lb-flag';grade.title=rating.warning}
   body.append(make('strong',h.name),make('small',(h.name===p.name?'':p.name+' · ')+'Lv.'+c.level+' · '+(names.get(c.nature)||'中性')));
   header.append(photo(h.id),body,grade);
   const desc=make('p',c.subskills.map(id=>skills.get(id)).filter(Boolean).join(' · ')||'未选择副技能');
   const detail=make('div',v.valid?v.metricLabel+' · 同种'+(v.percentile==null?'并列':' '+fmt(v.percentile,1)+'%')+'　·　日能量 '+fmt(v.total):v.reason,'lb-stat');
   const row=make('div',null,'lb-row');
   const check=action(picked.has(h.uid)?'已对比':'对比',()=>{
     if(picked.has(h.uid))picked.delete(h.uid);
     else if(picked.size<4)picked.add(h.uid);
     else{message('一次可对比 4 只伙伴，请先取消一只。');return}
     message('');check.setAttribute('aria-pressed',String(picked.has(h.uid)));check.textContent=picked.has(h.uid)?'已对比':'对比';compare();
     if(picked.size>=2)el('comparison').scrollIntoView({block:'nearest'});
   });
   check.setAttribute('aria-pressed',String(picked.has(h.uid)));
   row.append(action('查看评级',()=>window.visitRating(h.id,h.config,h.uid),'lb-see'),check,action('入队',()=>window.addTeamMember(h.id,h.config,h.uid)),action('改名',()=>{
     const input=make('input');input.value=h.name;input.maxLength=32;input.setAttribute('aria-label','昵称');
     const form=make('form'),submit=make('button','保存');submit.type='submit';
     form.onsubmit=event=>{event.preventDefault();save(items.map(t=>t===h?{...t,name:input.value.trim()||p.name}:t))};
     form.append(input,submit,action('取消',render));row.replaceWith(form);input.focus();input.select();
   }),action('移除',()=>{
     const before=items;
     if(save(items.filter(t=>t!==h))){
       window.detachRating?.(h.uid);
       message('已移除「'+h.name+'」。',()=>save(before));
     }
   }));
   article.append(header,desc,detail,row);return article;
 }
 function render(){
   const grid=el('grid');grid.replaceChildren();
   el('count').textContent=items.length;el('controls').hidden=!items.length;el('export').disabled=!items.length;
   for(const k of picked)if(!items.some(t=>t.uid===k))picked.delete(k);
   const q=el('query').value.trim().toLowerCase(),order=el('order').value;
   const shown=items.filter(t=>(t.name+mons.get(t.id).name+mons.get(t.id).english).toLowerCase().includes(q));
   if(order!=='recent')shown.sort((a,b)=>(result(b)[order]??-1)-(result(a)[order]??-1));
   for(const t of shown.slice(0,limit))grid.append(card(t));
   el('more').hidden=shown.length<=limit;
   if(!shown.length){
     const blank=make('div',null,'lb-empty');
     if(items.length)blank.append('没有找到这只伙伴。',action('清除搜索',()=>{el('query').value='';render()}));
     else blank.append(photo('133'),make('strong','还没有保存的伙伴'),make('p','在评级里将同种的不同个体分别存入盒子，选中最多 4 只一起比较。'),action('去评第一只',()=>nav[0].click()));
     grid.append(blank);
   }
   compare();rerun();
 }
 el('save').onclick=()=>{
   const x=getRating();el('query').value='';el('order').value='recent';
   const uid=saveAtlasHelper(x.id,x.config);
   if(uid)message('已作为新个体存入盒子。',()=>save(items.filter(t=>t.uid!==uid)));
 };
 el('query').oninput=el('order').onchange=()=>{limit=24;render()};
 el('clear').onclick=()=>{picked.clear();render()};
 el('more').onclick=()=>{limit+=24;render()};
 el('rank').onclick=()=>{
   $('sr-reset').click();$('sr-mode').value='box';$('sr-mode').dispatchEvent(new Event('change',{bubbles:true}));
 };
 el('export').onclick=()=>{
   const a=make('a'),url=URL.createObjectURL(new Blob([JSON.stringify({version:1,helpers:items},null,2)],{type:'application/json'}));
   a.href=url;a.download='眠岛伙伴-'+new Date().toISOString().slice(0,10)+'.json';a.click();setTimeout(()=>URL.revokeObjectURL(url),30000);
 };
 el('import').onclick=()=>el('file').click();
 el('file').onchange=async event=>{
   const f=event.target.files[0];event.target.value='';if(!f)return;
   try{
     if(f.size>6*1024*1024)throw Error();
     const data=JSON.parse(await f.text());if(data.version!==1)throw Error();
     const records=sanitize(data.helpers),before=items,known=new Map(items.map(h=>[h.uid,h])),extras=[];
     for(const record of records){
       const existing=known.get(record.uid);
       if(existing&&existing.id===record.id&&existing.name===record.name&&JSON.stringify(existing.config)===JSON.stringify(record.config))continue;
       if(existing)record.uid=unique();
       extras.push(record);
     }
     if(!extras.length){message('没有需要新增的个体。');return}
     el('query').value='';
     if(save([...extras,...items]))message('已导入 '+extras.length+' 只伙伴，原有记录已保留。',()=>{window.detachRating?.();save(before)});
   }catch{message('无法导入。请选择从眠岛手记导出的盒子 JSON 文件。')}
 };
 document.addEventListener('atlas:rating',compare);
 render();
})();

;
/* settings.js */
(() => {
 'use strict';
 window.installRatingSettings = (root,onEdit) => {
  const get=k=>document.getElementById('rs-'+k);
  const engine=AtlasEval, maps=engine.maps;
  const option=(v,n)=>'<option value="'+v+'">'+n+'</option>';
  const list=(obj,f)=>Object.entries(obj).map(([id,v])=>option(id,f(v))).join('');
  const types=['','一般','火','水','电','草','冰','格斗','毒','地面','飞行','超能力','虫','岩石','幽灵','龙','恶','钢','妖精'];
  const berries=Object.fromEntries(AtlasDex.map(p=>[p.type,p.fruit]));
  const icons=t=>'<img loading="lazy" decoding="async" alt="" src="'+AtlasArt.berry[types.indexOf(t)]+'">';
  const pack=get('pack'),interval=s=>Math.floor(Math.round(s)/60)+'分'+String(Math.round(s)%60).padStart(2,'0')+'秒';
  const groups=[
    ['树果与速度',['fruitS','helperBonus','speedM','speedS']],
    ['食材与持有',['ingM','ingS','invL','invM','invS']],
    ['主技能',['skillM','skillS','lvM','lvS']],
    ['经验与其他',['expR','expSleep','energy','dream']]
  ];
  const bySkill=new Map(engine.subskills.map(s=>[s.id,s]));
  let p,c,lastBerries;
  const setOptions=(el,markup)=>{
    if(el.dataset.html!==markup){el.innerHTML=markup;el.dataset.html=markup;}
  };
  get('judge').innerHTML=option('auto','按专长自动选择')+list(engine.judgeOptions,n=>n);
  get('branch').innerHTML=engine.mew.map(item=>option(item.id,item.name+' · '+item.rate+'%')).join('');
  get('map').innerHTML=option(0,'手动设置')+list(maps,island=>island.name);
  get('ribbon').innerHTML=engine.ribbonHours.map(h=>option(h,h?h+' 小时':'无缎带')).join('');
  get('group').innerHTML=groups.map(([name,ids])=>'<div><b>'+name+'</b><div>'+ids.map(id=>{
    const s=bySkill.get(id);
    return '<button type="button" title="'+s.description+'" data-quick="'+s.id+'" data-rarity="'+s.rarity+'">'+s.name+'</button>';
  }).join('')+'</div></div>').join('');

  function renderBerries() {
    const island=maps[c.map];
    get('favorite').hidden=!!island;
    const box=get('berries');
    box.hidden=!island;
    if(!island)return;
    const key=JSON.stringify([c.map,c.favTypes,c.exBerry,c.exFood,c.hours,c.fullBag]);
    if(lastBerries===key)return;
    lastBerries=key;
    const group=(name,items,text)=>{
      const enabled=c[name],full=enabled.length===3;
      return '<div class="rs-caption">'+text+'</div><div class="rs-btns">'+items.map(t=>{
        const k=enabled.indexOf(t);
        return '<button type="button" data-list="'+name+'" data-type="'+t+'" aria-label="'+t+'系 '+berries[t]+'" title="'+berries[t]+'" aria-pressed="'+(k>=0)+'"'+(name==='favTypes'&&full&&k<0?' disabled':'')+'>'+icons(t)+t+(k>=0&&name==='favTypes'?'<sup>'+(k+1)+'</sup>':'')+'</button>';
      }).join('')+'</div>';
    };
    const fixed=island.types.length>0;
    const ex=island.boost,whistle=c.hours===3;
    const markup=fixed?'<div class="rs-current">喜好树果 '+island.types.map(t=>'<span>'+icons(t)+berries[t]+'</span>').join('')+'</div>':
     group('favTypes',types.slice(1),'喜好树果 · '+c.favTypes.length+'/3')+
     (ex&&!whistle?'<p>首选属性的帮忙间隔缩短 '+island.boost+'%，非喜好属性延长 '+island.penalty+'%。再次点选可取消。</p>':'')+
     (ex&&c.favTypes.length?(c.fullBag||whistle?'':group('exFood',c.favTypes,'每次采集多 1 个食材'))+group('exBerry',c.favTypes,'树果能量 ×2.4'):'');
    const focus=box.contains(document.activeElement)?document.activeElement.dataset:null;
    box.innerHTML=markup;
    if(focus)box.querySelector('[data-list="'+focus.list+'"][data-type="'+focus.type+'"]')?.focus({preventScroll:true});
  }

  function render(mon,config){
    p=mon;c=config;
    const r=engine.evaluate(p,c);
    if(!r.valid)return;
    const whistle=c.hours===3,island=maps[c.map];
    const own=Number(r.active.includes('helperBonus'));
    const skill=r.skillLevel===r.skillCap?'技能满级':'技能 Lv.'+r.skillLevel;
    get('brief').textContent=[(island?.name||'岛屿')+' +'+c.bonus+'%',whistle?'帮手哨':c.energy===100?'满活力':'活力 '+c.energy+'%',whistle?'3 小时':r.fullBag?'全天满包':skill,c.hours===168?'一周':''].filter(Boolean).join(' · ');
    const bag=get('fullbag');
    bag.hidden=!engine.canFullBag(p);
    bag.querySelector('small').textContent=whistle?'帮手哨不受背包限制，仍可获得食材':'只收树果，不采食材、不发动技能';
    get('helpers').querySelectorAll('button').forEach(b=>b.setAttribute('aria-pressed',String(+b.dataset.helpers===c.hb)));
    get('helper-note').textContent=own?'自己另计 1 层':'不含自己';
    get('helper-total').textContent='队友 '+c.hb+' 层 + 自己 '+own+' 层，共 '+(c.hb+own)+' 层帮手奖励。计入帮忙速度副技能后，帮忙间隔缩短 '+r.reduction+'%（上限 35%）。';
    get('period-note').hidden=!whistle;
    get('period').querySelectorAll('button').forEach(b=>b.setAttribute('aria-pressed',Number(b.dataset.hours)===c.hours));
    get('shine').hidden=!engine.canShine(p);
    root.querySelector('#rt-choose').classList.toggle('rs-shiny',c.shiny);
    get('scale').textContent=c.bonus+'%';get('range').value=c.bonus;
    const evoMax=engine.defaultConfig(p).evolutions;
    setOptions(get('evolutions'),Array.from({length:evoMax+1},(_,n)=>option(n,n+' 次')).join(''));
    get('evolutions').disabled=!evoMax;
    setOptions(get('skill-lv'),Array.from({length:Math.max(c.skillLevel,r.skillCap)},(_,n)=>option(n+1,'Lv.'+(n+1)+(n+1===r.skillCap?'（满级）':n>=r.skillCap?'（超上限）':''))).join(''));
    get('alternate').hidden=String(p.id)!=='151';
    get('skill').textContent=r.fullBag?'全天满包，不发动技能':r.skillSummary;
    get('speed').textContent='每 '+interval(r.interval)+' 帮忙一次';
    pack.textContent='基础持有量填 0 时使用图鉴值 '+engine.baseCarry(p)+'。实际可携带 '+r.carry+' 个'+(r.ribbon.speed?'，缎带缩短 '+r.ribbon.speed+'% 帮忙间隔':'')+'。';
    const auto=engine.evaluate(p,{...c,judge:'auto'});
    get('judge').options[0].textContent='自动 · '+engine.judgeOptions[auto.metricKey];
    for(const option of get('judge').options)option.disabled=!engine.metricAvailable(option.value,c);
    const available={energy:AtlasGraduation.kind(p)==='energy',direction:[252,253,254,390,391,392,627,628,778].includes(+p.id),dragon:+p.id===381};
    root.querySelectorAll('[data-gv]').forEach(el=>el.hidden=!available[el.dataset.gv]);
    root.querySelector('[data-key=dragonCount] option').disabled=!!c.latiasActive;
    for(const field of root.querySelectorAll('.rt-form [data-key]')){
      const k=field.dataset.key;
      if(k==='fullBag'){
        field.checked=r.fullBag;
        field.disabled=whistle||bag.hidden;
      }
      else if(field.type==='checkbox')field.checked=!!c[k];
      else if(field!==document.activeElement||field.type!=='number')field.value=c[k];
      if(['camp','energy'].includes(k))field.disabled=whistle;
      if(['skillBoost','pityMode','checkHours','sleepHours'].includes(k))field.disabled=whistle||r.fullBag;
    }
    for(const button of get('group').querySelectorAll('button')){
      const selected=c.subskills.includes(button.dataset.quick);
      button.setAttribute('aria-pressed',selected);
      button.disabled=!selected&&!c.subskills.includes('');
    }
    renderBerries();
  }
  function change(key,value) {
    const patch={[key]:value};
    if(key==='hours'&&!engine.metricAvailable(c.judge,{...c,hours:value}))patch.judge=value===3?'total':'auto';
    if(key==='map'){
      const before=maps[c.map],island=maps[value];
      if(island?.types.length||before?.types.length||!island)patch.favTypes=[];
      patch.exFood=[];patch.exBerry=[];
      if(!island)patch.favorite=false;
    }else if(key==='evolutions'){
      const cap=engine.skillCap(p,c.skillId);
      patch.skillLevel=c.skillLevel>=cap?cap:Math.min(cap,Math.max(1,c.skillLevel-c.evolutions+Number(value)));
    }else if(key==='skillId'){
      const cap=engine.skillCap(p,value);
      patch.skillLevel=c.skillLevel>=engine.skillCap(p,c.skillId)?cap:Math.min(c.skillLevel,cap);
    }
    onEdit(patch);
  }
  get('range').oninput=e=>change('bonus',Number(e.target.value));
  get('done').onclick=()=>{
    const area=get('settings');
    area.open=false;
    area.querySelector('summary').focus({preventScroll:true});
    area.scrollIntoView({block:'center'});
  };
  get('default').onclick=()=>{
    const fresh=engine.ratingDefaults(p);
    for(const k of ['nature','slots','subskills','level','shiny','judge'])delete fresh[k];
    onEdit(fresh);
  };
  root.addEventListener('click',e=>{
    const button=e.target.closest('button');
    if(!button)return;
    const {hours,list,type,quick,helpers}=button.dataset;
    if(helpers!==undefined){change('hb',Number(helpers));return;}
    if(hours)change('hours',Number(hours));
    if(list&&type)change(list,c[list].includes(type)?c[list].filter(t=>t!==type):[...c[list],type]);
    if(quick){
      const skills=[...c.subskills];
      const old=skills.indexOf(quick),index=old===-1?skills.indexOf(''):old;
      if(index>=0){skills[index]=old===-1?quick:'';onEdit({subskills:skills});}
    }
  });
  return {render,change};
 };
})();

;
/* grade-view.js */
// Same-species output distribution and training recommendation use separate baselines.
(()=>{
  'use strict';
  const E=AtlasEval;
  const kindNames={fruit:'树果型',food:'食材型',skill:'功能型',energy:'能量型'};
  const basisNames={fruit:'树果效率',food:'食材效率',skill:'发动效率',energy:'总能量加成'};
  const labels={total:'总能量',berryEnergy:'树果能量',foodEnergy:'食材能量',skills:'发动次数',skillEnergy:'技能能量',skillRate:'技能发动率',foodRate:'食材发现率',foodCount:'食材数量',berryCount:'树果数量',effectiveSkillRate:'含保底发动率',helps:'帮忙次数',carry:'携带上限'};
  const digits={total:0,berryEnergy:0,foodEnergy:0,skillEnergy:0,skills:2,skillRate:2,foodRate:2,effectiveSkillRate:2,carry:0};
  const num=(v,n=0)=>Number.isFinite(v)?v.toLocaleString('zh-CN',{maximumFractionDigits:n}):'—';
  const metric=(k,v)=>num(v,digits[k]??1)+(k.endsWith('Rate')?'%':'');
  const delta=(n,d=1)=>!Number.isFinite(n)?'—':(n>0.0001?'+':'')+num(n,d)+'%';
  const boost=r=>r==null?'—':delta((r-1)*100,2);
  const star='<svg aria-hidden="true" viewBox="0 0 52 52" width="52" height="52"><circle cx="26" cy="26" r="23" fill="#fff2" stroke="#ffeda4" stroke-width="1.4" stroke-dasharray="2 3"/><path fill="#ffdb83" stroke="#fff7ca" stroke-width="1.1" d="M26 8q3 14 16 17-13 3-16 18-4-15-17-18 13-3 17-17Z"/><path fill="#fff8d6" d="m36 8 1.6 4.4L42 14l-4.4 1.6L36 20l-1.6-4.4L30 14l4.4-1.6Z"/></svg>';
  const api={mode:'rank',expanded:false,labels,num,metric,delta,boost,render,shareData};
  const emptySkills=()=>['','','','',''];
  // The export is a separate, reproducible field scenario. Neither the editor
  // nor the team's island or inventory settings are written back here.
  function shareData(view){
    const {p}=view;
    const map=Number(Object.keys(E.maps).find(id=>E.maps[id].types.includes(p.type)));
    const c=E.normalize(p,{...view.c,map:map||0,favorite:true,bonus:95,favTypes:[],exBerry:[],exFood:[]});
    const r=E.evaluate(p,c),ranks=E.ranks(p,c);
    const baseline=E.evaluate(p,{...c,hb:0,subskills:emptySkills(),nature:'neutral'});
    const normal=r.fullBag?E.evaluate(p,{...c,fullBag:false}):null;
    return {...view,c,r,ranks,normal,bonuses:abilityBonuses(r,baseline),island:E.maps[c.map]?.name||'本系喜好岛'};
  }
  function abilityBonuses(r,base){
    const gain=key=>base[key]?delta(100*(r[key]/base[key]-1)):'—';
    return [['总能量',gain('total')],['帮忙速度',delta((base.interval/r.interval-1)*100)],['树果能量',gain('berryEnergy')],['食材能量',gain('foodEnergy')],
      ['技能发动率',gain('skillRate')],['食材发现率',gain('foodRate')],['技能次数',gain('skills')],['携带上限',gain('carry')]];
  }
  function render(p,c,r){
    const g=r.graduation||AtlasGraduation.evaluate(p,c);
    const kind=kindNames[g.kind],criterion=basisNames[g.kind];
    const ranks=E.ranks(p,c);
    const ref=E.evaluate(p,{...c,subskills:['','','','',''],nature:'neutral'});
    const k=r.metricKey, row=ranks[k], tier=api.mode==='tier';
    const rankOf=x=>tier?x.denseRank:x.rank;
    const sizeOf=x=>tier?x.distinct:x.samples;
    const effect=key=>ref[key]?100*(r[key]/ref[key]-1):null;
    const bonuses=abilityBonuses(r,ref);
    const nature=E.natures.find(n=>n.id===c.nature)||E.natures[0];
    const skills=c.subskills.map(id=>E.subskills.find(s=>s.id===id)||E.subskills[0]);
    const missing=c.subskills.slice(0,g.slotCount).filter(s=>!s).length;
    const partial=!!missing||c.nature==='neutral';
    const provisional=partial&&!g.pending;
    const title=(g.warning&&!g.pending?'<s>'+g.grade+'</s>':g.grade)+(provisional?' · 试算':'');
    const period=c.hours===3?'帮手哨':c.hours===168?'每周':'每日';
    api.current={p,c,r,g,tier,kind,criterion,ranks,bonuses,nature,skills,partial,provisional,period};
    const header=star+`<span class="gv-title"><small>${p.name} · Lv.${c.level} · ${kind}</small><b>${title}</b></span>`;
    const byGroup=g.gold?'含帮手奖励':'无帮手奖励';
    const reason=g.kind==='energy'
      ?'按树果和技能的总能量增幅判断。用已选副技能折算为 Lv.50 的效率，与同组能量档比较。'
      :g.kind==='fruit'?'看树果数量与帮忙速度。通用版将部分相邻效率档合并显示。'
      :g.kind==='skill'?'按技能概率与帮忙速度计算。部分种类另有专属门槛，或因树果数量 S 上调一档。'
      :'按食材概率与帮忙速度计算，再检查食材组合和食谱覆盖率。';
    const lines=g.thresholds.filter((t,i,a)=>!i||t.grade!==a[i-1].grade).map(t=>`<li class="${g.gradeRatio!=null&&g.gradeRatio>=t.ratio-1e-12?'gv-met':''}"><span>${t.grade.replace(/^金帮/,'')}</span>${t.rank?'<small>第 '+t.rank+' 档</small>':''}<b>${boost(t.ratio)}</b></li>`).join('');
    const info=g.notes.filter(Boolean).map(n=>`<p>${n}</p>`).join('');
    const projection=g.basis!==p.name&&g.thresholds.length?'按'+g.basis+'推演 · ':'';
    const prompt=g.warning||[missing?'还差 '+missing+' 个副技能':'',c.nature==='neutral'?'性格按无修正计算':''].filter(Boolean).join('，');
    const step=g.thresholds.find(t=>t.grade!==g.grade&&t.ratio>g.gradeRatio+1e-12);
    const foodHint=g.decisionCoverage?'<p>食材组合 '+g.pattern+' · '+g.decisionCoverage.name+'覆盖率 '+num(g.decisionCoverage.ratio*100,1)+'%</p>':'';
    const gradeBlock=`<div class="gv-why">
        <div><h3>${kind} <small>${p.specialty}专长</small></h3>
        <span>${projection}Lv.${g.level} · 前 ${g.slotCount} 槽</span></div>
        <div class="gv-gain"><b>${g.gradeRatio==null?'—':boost(g.gradeRatio)}</b><span>${criterion}${g.kind==='energy'?' · Lv.50':''}</span></div>
      </div>
      ${prompt?'<p class="gv-prompt">'+prompt+'</p>':''}
      ${!g.pending&&step&&!g.warning&&!g.decisionCoverage&&!g.notes.some(n=>n.includes('上调'))?'<p class="gv-next">'+step.grade+'的基础线为 '+boost(step.ratio)+'，还差 '+num((step.ratio-g.gradeRatio)*100,2)+' 个百分点。</p>':''}
      <details class="rt-how gv-rules"><summary>毕业标准与判定依据</summary>
      <p>${g.thresholds.length?byGroup+' · '+reason:g.warning}</p>
      ${g.thresholds.length?'<ul>'+lines+'</ul>':''}
      ${g.rank?'<p>Lv.'+g.level+' 效率 '+boost(g.ratio)+'，在本组 '+num(g.total)+' 个效率档中排第 '+num(g.rank)+'。</p>':''}
      ${foodHint}${info}
      <p>采用 <a href="https://iqdooh.top/" target="_blank" rel="noopener noreferrer">土王智商高</a> 的通用版规则。切换排名维度不改变毕业结论。</p>
      </details>`;
    const rankText=row.rank==null?'全部并列':(row.estimated?'约':'')+'第 '+num(rankOf(row))+' / '+num(sizeOf(row));
    const f=key=>delta(effect(key));
    const list=Object.keys(labels).map((key,i)=>{
      const x=ranks[key],value=metric(key,x.value),rank=rankOf(x);
      const mute=!E.metricAvailable(key,c);
      return `<button type="button" class="gv-row" data-sort="${key}" ${i>=6&&!api.expanded&&key!==k?'hidden':''} ${mute?'disabled':''} aria-pressed="${key===k}">
        <span>${labels[key]}</span><span>${mute?'—':value}</span><span class="${effect(key)>0?'gv-up':effect(key)<0?'gv-down':''}">${mute?'—':f(key)}</span>
        <b>${mute?(key.startsWith('food')?'不采集':'不发动'):rank==null?'并列':(x.estimated?'≈':'')+num(rank)}</b></button>`;
    }).join('');
    const details=`<div class="rt-row"><h3>同种排名</h3><div class="gv-switch" role="group" aria-label="名次算法">
      <button type="button" data-rank-mode="rank" aria-pressed="${!tier}">组合名次</button><button type="button" data-rank-mode="tier" aria-pressed="${tier}">效率档位</button></div></div>
      <div class="gv-summary">
        <div><span>${labels[k]} · ${tier?'效率档位':'组合名次'}</span><strong>${rankText}</strong></div>
        <div><span>同种百分位</span><strong>${row.percentile==null?'—':num(row.percentile,2)+'%'}</strong></div>
        <div class="gv-track"><i style="width:${row.percentile??0}%"></i></div>
        <small>${p.name} · ${period} · 中位 ${metric(k,row.reference)} · 最高 ${metric(k,row.best)}</small>
      </div>
      <div class="gv-row gv-cols"><span>选择维度</span><span>当前</span><span>加成</span><span>${tier?'档位':'名次'}</span></div>
      ${list}
      <button id="sr-open-matrix" type="button" aria-expanded="${api.expanded}">${api.expanded?'收起部分指标 ︿':'展开全部 12 项  ˅'}</button>
      <details class="rt-how"><summary>排名和加成怎么算</summary>
      <p>只比较 Lv.${c.level} 的${p.name}，固定食材和计算环境。25 种性格 × ${num(row.samples/25)} 组不重复的已解锁副技能${c.goldLocks?'（前 '+c.goldLocks+' 槽锁金）':''}。副技能顺序不影响当前产出。</p>
      <p>${num(row.better)} 组更高，${num(row.ties)} 组同分，${num(row.lower)} 组更低。组合名次按更高的组数加一计算，效率档位模式每种数值只占一个档位。百分位计入一半同分组合。</p>
      <p>加成与同环境下无性格修正、无副技能的同种个体比较。≈ 表示当前数值在可选组合中没有精确匹配。排名使用实际技能，不含种子推演。</p></details>`;
    return {header,html:`<section class="rt-card gv-verdict">${gradeBlock}</section><section id="sr-matrix" class="rt-card rt-verdict">${details}`};
  }
  window.AtlasGradeView=api;
})();

;
/* grade-art.js */
// Local high-resolution stationery for both rating and team reports.
(()=>{
  'use strict';
  const $=s=>document.getElementById('ga-'+s);
  const dialog=$('dialog'),img=$('img'),save=$('save'),send=$('send');
  document.body.append(dialog);
  const V=AtlasGradeView,{num,labels}=V;
  const palette={
    dusk:{bg:['#101c4b','#343d85','#7074b6','#ebb7b4'],paper:'#fafbff',ink:'#1c2b53',quiet:'#566788',tint:'#edf1fc',blue:'#364f9d',accent:'#ffda87',sea:'#202e64',mist:'#b4c9ff',star:'#fff1bc',rule:'#d9e0f0'},
    dawn:{bg:['#114457','#247375','#68b9ab','#ffe59f'],paper:'#fffdf5',ink:'#173e43',quiet:'#506f70',tint:'#eaf4ed',blue:'#186861',accent:'#ffe19a',sea:'#145658',mist:'#b9f1df',star:'#fff6c4',rule:'#d4e9dd'}
  };
  let request=0,active,url,file,theme='dusk',faceSet;
  async function loadFaces(){
    if(window.AtlasFaces)return;
    // Optional larger originals. Use the smaller local illustration if the full-size original cannot be loaded.
    if(!faceSet)faceSet=new Promise(resolve=>{
      const script=document.createElement('script');
      script.src='./atlas-faces.js?v=4fb58d680a68';
      const finish=()=>{
        clearTimeout(timer);
        script.onload=script.onerror=null;
        faceSet=null;
        resolve();
      };
      const timer=setTimeout(finish,5500);
      script.onload=script.onerror=finish;
      document.head.append(script);
    });
    await faceSet;
  }
  class MissingArt extends Error {}
  async function picture(src,label){
    if(!src)throw new MissingArt(label);
    const im=new Image();
    let timer;
    try{
      im.src=src;
      await Promise.race([
        im.decode(),
        new Promise((_,stop)=>{timer=setTimeout(stop,5500)})
      ]);
      if(!im.naturalWidth||!im.naturalHeight)throw Error('empty');
      return im;
    }catch{
      im.removeAttribute('src');
      throw new MissingArt(label);
    }finally{clearTimeout(timer)}
  }
  async function face(p){
    const original=window.AtlasFaces?.[p.id]||window.AtlasFaces?.[p.number];
    if(original){
      try{return await picture(original,'头像')}catch{}
    }
    return picture(AtlasArt.pokemon[p.id]||AtlasArt.pokemon[p.number],'头像');
  }
  function studio(c,scale){
    const surface=document.createElement('canvas');
    surface.width=1080*scale;surface.height=1440*scale;
    const g=surface.getContext('2d');
    if(!g)throw Error('canvas');
    g.scale(scale,scale);
    g.imageSmoothingEnabled=true;
    g.imageSmoothingQuality='high';
    const fill=color=>{g.fillStyle=color;g.fill()};
    function rect(x,y,w,h,color,r=0){
      g.beginPath();
      if(r&&g.roundRect)g.roundRect(x,y,w,h,r);else g.rect(x,y,w,h);
      fill(color);
    }
    function gradient(x,y,u,v,colors){
      const a=g.createLinearGradient(x,y,u,v);
      colors.forEach((col,i)=>a.addColorStop(i/(colors.length-1),col));return a;
    }
    function dot(x,y,r,color){
      g.beginPath();g.arc(x,y,r,0,2*Math.PI);fill(color);
    }
    function ring(x,y,r,color,w=2){
      g.beginPath();g.arc(x,y,r,0,2*Math.PI);g.lineWidth=w;g.strokeStyle=color;g.stroke();
    }
    function text(s,x,y,size,color=c.ink,weight=700,width=1000,align='left'){
      g.textAlign=align;g.textBaseline='middle';g.fillStyle=color;
      g.font=weight+' '+size+'px "Nunito","Segoe UI","PingFang SC","Microsoft YaHei","Noto Sans CJK SC",sans-serif';
      g.fillText(String(s),x,y,width);
    }
    const center=(s,x,y,size,col,weight,w)=>text(s,x,y,size,col,weight,w,'center');
    const right=(s,x,y,size,col,weight,w)=>text(s,x,y,size,col,weight,w,'right');
    function star(x,y,r,color=c.star){
      g.save();g.translate(x,y);g.beginPath();
      for(let i=0;i<4;i++){
        g.lineTo(0,-r);g.quadraticCurveTo(.14*r,-.14*r,r,0);g.rotate(Math.PI/2);
      }
      fill(color);g.restore();
    }
    function faceIn(im,x,y,r,bg='#fff8e9',glow=false,portrait=false){
      if(glow){
        const halo=g.createRadialGradient(x,y,r*.6,x,y,r*1.5);
        halo.addColorStop(0,'#ffeabda6');halo.addColorStop(1,'#fff2b100');
        dot(x,y,r*1.5,halo);ring(x,y,r+14,'#fff4c977',2);
        ring(x,y,r+28,'#fff4c936',2);
        dot(x+(r+14)*.8,y+(r+14)*.6,6,c.star);
      }
      dot(x,y,r,bg);
      if(im){
        g.save();g.clip();
        const f=portrait?2.01*r/Math.min(im.width,im.height):1.78*r/Math.max(im.width,im.height);
        g.drawImage(im,x-f*im.width/2,y+(portrait?0:r*.055)-f*im.height/2,im.width*f,im.height*f);g.restore();
      }
      ring(x,y,r,'#fffdf4',glow?6:3);
    }
    function backdrop(tag,solo=false){
      rect(0,0,1080,1440,c.sea);
      rect(0,0,1080,650,gradient(0,0,solo?285:160,solo?515:620,c.bg));
      if(solo){
        // Darken the title area while keeping the sunrise behind the portrait.
        const wash=g.createLinearGradient(0,0,775,60);
        wash.addColorStop(0,c.bg[0]+'55');
        wash.addColorStop(.7,c.bg[1]+'91');
        wash.addColorStop(1,c.bg[1]+'00');
        rect(0,0,1080,470,wash);
      }
      let seed=1337;
      const rand=()=>{seed=(Math.imul(1664525,seed)+1013904223)>>>0;return seed/4294967296;};
      for(let i=0;i<(solo?105:195);i++){
        const x=1080*rand(),y=540*rand();
        if(x<580&&y>100&&y<395)continue;
        dot(x,y,rand()*2.5+.3,['#ffffff5c','#ffffff33','#fff8bba8'][i%3]);
      }
      for(const [x,y,r] of solo?[[470,60,6],[573,77,12],[1001,163,7],[27,234,6],[642,317,9],[384,94,4]]:[[472,69,9],[576,96,12],[990,201,13],[642,371,11],[1010,356,22],[589,247,7],[34,273,6],[712,68,8],[360,118,5]])star(x,y,r);
      for(const [x,y,n] of solo?[[522,96,137],[868,329,106]]:[[507,205,180],[698,110,116],[879,363,160]]){
        g.save();g.translate(x,y);g.rotate(-.46);
        rect(0,0,n,2,gradient(0,0,n,0,['#fff6cd97','#fff6cd00']));dot(0,1,2.8,'#ffedce');g.restore();
      }
      // Layers of the island silhouette behind the foreground.
      for(let j=0;j<3;j++){
        g.beginPath();g.moveTo(0,680);
        for(let x=0;x<=1090;x+=12){
          let y=(solo?362:424)+j*48+20*Math.sin(x*.013+j)+12*Math.sin(x*.022-2*j)+14*rand()+28*Math.sin(x*.006+j);
          g.lineTo(x,y);
          if(j>0&&rand()>.58){const a=8+rand()*25;g.lineTo(x+6,y-a);g.lineTo(x+11,y+7);}
        }
        g.lineTo(1090,680);fill([c.sea+'3a',c.sea+'6d',c.sea][j]);
      }
      g.save();if(solo)g.translate(8,-12);
      g.beginPath();g.arc(78,65,22,Math.PI*.34,Math.PI*1.61);g.bezierCurveTo(62,69,86,78,100,71);fill(c.accent);
      star(93,55,11);
      text('眠岛手记',118,66,29,'#fff',780);
      if(solo)text(' /   '+tag,251,67,23,'#e4edff',720,184);
      else text('S L E E P   A T L A S',257,68,18,c.mist,800);
      g.restore();
      if(!solo){
        right(tag,1017,65,23,'#fff',650,430);
        rect(36,470,1008,903,c.paper,44);
      }
      center('✦    P O K É M O N   S L E E P    ✦',540,1406,20,'#e6edf7',700);
    }
    return {g,surface,rect,gradient,dot,ring,text,center,right,star,faceIn,backdrop};
  }
  // Use the actual harvested inventory, with duplicate slots already merged.
  // Weekly projections are daily totals in team mode and already scaled in solo mode.
  function harvest(ingredients,n=1){
    return Object.entries(ingredients||{}).filter(([,qty])=>qty>0)
      .map(([id,q])=>({id,qty:q*n})).sort((a,b)=>b.qty-a.qty||Number(a.id)-Number(b.id));
  }
  const foodIcons=new Map();
  async function foodIcon(id){
    if(!foodIcons.has(id)){
      foodIcons.set(id,picture(AtlasArt.food[id],'食材图标').catch(err=>{foodIcons.delete(id);throw err}));
    }
    return foodIcons.get(id);
  }
  const quantity=q=>q>0&&q<.05?'<0.1':num(q,1);
  function foodGrid(ctx,c,items,icons,y,solo=false){
    if(!items.length)return;
    const cols=solo?items.length:Math.min(5,items.length);
    const step=solo?225:Math.min(244,940/cols);
    const size=solo?65:52;
    const line=solo?62:56;
    if(solo){
      const w=(864-step*cols)/2;
      ctx.rect(108,y,w,2,c.rule);
      ctx.rect(972-w,y,w,2,c.rule);
    }
    items.forEach(({qty},i)=>{
      const row=Math.floor(i/cols),count=Math.min(cols,items.length-row*cols);
      const midX=540+((i%cols)-(count-1)/2)*step,midY=y+row*line;
      const value='× '+quantity(qty);
      const font=solo?31:28;
      ctx.g.font='800 '+font+'px "Nunito","Segoe UI",sans-serif';
      const width=Math.min(step-size-16,ctx.g.measureText(value).width);
      const left=midX-(size+6+width)*.5;
      ctx.g.drawImage(icons[i],left,midY-size/2,size,size);
      ctx.text(value,left+size+6,midY+1,font,c.ink,800,step-size-16);
    });
  }
  // A share card follows the training role even when another metric is open
  // in the editor. Whistles cannot trigger a main skill.
  function shareRanks(kind,hours){
    if(kind==='food')return ['total','foodEnergy'];
    if(kind==='skill'&&hours!==3)return ['total','skillRate'];
    return ['total'];
  }
  function headline(ctx,c,d){
    const {rect,center,text,g,gradient}=ctx;
    const keys=shareRanks(d.g.kind,d.c.hours),pair=keys.length>1;
    const positions=pair?[208,544,876]:[287,785];
    const divide=pair?[383,708]:[540];
    const y=420;
    rect(33,367,1014,1009,c.paper,42);
    const shade=gradient(68,380,970,534,[c.tint,c.paper]);
    rect(33,367,1014,167,shade,42);
    rect(33,466,1014,69,shade);
    for(const x of divide)rect(x,409,2,84,c.rule);
    center(d.period+'总能量',positions[0],y,27,c.quiet,680);
    center(num(d.r.total),positions[0],y+59,pair?53:62,c.blue,900,pair?296:397);
    keys.forEach((key,index)=>{
      const row=d.ranks[key],x=positions[index+1];
      const title=labels[key]+(d.tier?' · 同种档位':' · 同种排名');
      center(title,x,y,26,c.quiet,680,pair?286:405);
      if(row.rank==null){
        center('全体并列',x,y+58,38,c.ink,800);
        return;
      }
      const pos=(row.estimated?'≈':'')+num(d.tier?row.denseRank:row.rank);
      const total='/ '+num(d.tier?row.distinct:row.samples);
      const max=pair?285:420;
      let sz=pair?48:57,sub=pair?29:34;
      const width=(s,w,n)=>{
        g.font=w+' '+n+'px "Nunito","Segoe UI",sans-serif';
        return g.measureText(s).width;
      };
      const scale=Math.min(1,(max-13)/(width(pos,900,sz)+width(total,680,sub)));
      sz*=scale;sub*=scale;
      const a=width(pos,900,sz),b=width(total,680,sub),left=x-(a+13+b)/2;
      text(pos,left,y+59,sz,c.ink,900);
      text(total,left+a+13,y+59+(sz-sub)*.29,sub,c.quiet,680);
    });
  }
  function profile(ctx,c,d){
    const {center,right,text,rect,g}=ctx;
    const {nature,skills,c:cfg,r}=d;
    text('性格',80,591,28,c.quiet,650);
    text(nature.id==='neutral'?'未指定':nature.name,168,590,38,c.ink,840,189);
    const traits={H:'帮忙速度',V:'活力回复',F:'食材发现率',S:'技能发动率',E:'经验获取'};
    if(nature.up){
      for(const [x,up] of [[403,true],[716,false]]){
        const key=up?nature.up:nature.down;
        const ink=up?'#137461':'#b4483d';
        rect(x,563,282,55,up?'#dff5ec':'#fbeae5',28);
        center((up?'↑  ':'↓  ')+traits[key],x+141,591,28,ink,750);
      }
    }else right('能力无加减',997,590,28,c.quiet,650);
    rect(79,646,922,2,c.rule);
    text('副技能',80,699,33,c.ink,820);
    right('主技能   '+r.skillSummary,998,700,26,c.quiet,640,726);
    skills.forEach((s,i)=>{
      const x=79+i*187,lv=AtlasEval.levels[i],locked=lv>cfg.level;
      const [bg,ink]=locked||!s.id?['#edf0f5','#728199']:s.rarity==='金'?['#ffefc5','#845217']:s.rarity==='蓝'?['#e2ecff','#284f9b']:['#e9e9f6','#525786'];
      rect(x,738,174,126,bg,22);
      const name=s.name;
      const lines=name.length<=5?[name]:[name.slice(0,4),name.slice(4)];
      const mid=x+87;
      if(locked){
        g.save();g.translate(mid-49,766);g.strokeStyle=ink;g.lineWidth=2.5;
        g.beginPath();g.arc(7,-3,5,Math.PI,0);g.stroke();rect(0,-3,14,12,ink,3);g.restore();
      }
      center('Lv.'+lv,mid+(locked?13:0),766,23,ink,820);
      lines.forEach((line,j)=>center(line,mid,lines.length===1?816:800+j*34,28,ink,790,151));
    });
  }
  function abilityPanel(ctx,c,d){
    const {text,right,rect,star}=ctx;
    const {c:cfg,r,normal}=d;
    const hb=cfg.hb+Number(r.active.includes('helperBonus'));
    text(r.fullBag?'全天满包对比':'能力加成',80,927,33,c.ink,830);
    if(hb){
      star(849,927,13,'#e7a432');
      right('金帮 '+hb+' 层',998,928,27,c.quiet,700,124);
    }
    const change=normal?.total?100*(r.total/normal.total-1):0;
    const fullDelta=Math.abs(change)<.005?'0%':V.delta(change,Math.abs(change)<.05?2:1);
    const rows=r.fullBag?[
      ['正常收取能量',num(normal.total)],['满包能量变化',fullDelta],
      ['多收树果',num(r.berryCount-normal.berryCount,1)+' 颗'],['少收食材',num(normal.foodCount,1)+' 份'],
      ['每次帮忙',r.berryQty+' 颗'],['每颗能量',num(r.unitBerry,2)],
      ['帮忙次数',num(r.helps,1)],['少发动技能',num(normal.skills,2)+' 次']
    ]:d.bonuses;
    rect(539,970,2,177,c.rule);
    rows.forEach(([label,value],i)=>{
      const x=i<4?82:589,y=985+(i%4)*50;
      if(/^[+-]0%$/.test(value))value='0%';
      const ink=value[0]==='-'?'#ba5145':value[0]==='+'?c.blue:c.ink;
      text(label,x,y,27,c.quiet,640,207);
      right(value,x+409,y,33,ink,820,198);
    });
  }
  function outputs(ctx,c,d,{foods,icons}){
    const {center,rect,g}=ctx,r=d.r;
    const y=foods.length?1226:1256;
    rect(66,1180,948,foods.length?166:157,c.tint,27);
    const cells=[['采集树果',num(r.berryCount,1),'颗'],['采集食材',quantity(r.foodCount),'份'],['技能发动',num(r.skills,2),'次']];
    cells.forEach(([label,value,unit],i)=>{
      const x=[224,540,856][i];
      if(i)rect(x-159,y-(foods.length?19:38),2,foods.length?38:76,c.rule);
      const sz=foods.length?36:46,w=foods.length?125:217;
      g.font='850 '+sz+'px "Nunito","Segoe UI",sans-serif';
      const n=Math.min(w,g.measureText(value).width);
      const left=x-(n+(foods.length?148:37))/2;
      center(label,foods.length?left+51:x,foods.length?y:y-28,26,c.quiet,660,109);
      const start=foods.length?left+119:left;
      ctx.text(value,start,foods.length?y:y+27,sz,c.ink,850,w);
      ctx.text(unit,start+n+7,foods.length?y+2:y+31,23,c.quiet,630);
    });
    if(foods.length)foodGrid(ctx,c,foods,icons,1297,true);
  }
  function rating(ctx,c,d,art){
    const {p,g,kind,c:cfg,provisional}=d;
    const {text,center,rect,star,faceIn,backdrop,gradient}=ctx;
    const hero=art.images[0];
    backdrop('No. '+String(p.number).padStart(3,'0'),true);
    const name=p.name+(cfg.shiny?' ✦':'');
    text(name,67,141,Math.min(64,556/name.length),'#fff',850,556);
    text('Lv.'+cfg.level+'   ·   '+p.type+'系   ·   '+kind,71,204,29,'#edf2ff',660,570);
    const warn=g.warning&&!g.pending;
    const message=g.warning||(g.pending?'待补全个体信息':'');
    const available=provisional?442:570;
    const font=Math.min(message?66:78,available/Math.max(1,g.grade.length));
    const gradeY=message?267:290;
    text(g.grade,65,gradeY,font,c.accent,900,available);
    if(warn)rect(66,gradeY-2,Math.min(g.grade.length*font,available),4,'#ffebc1');
    if(message)text(message,70,326,24,'#fff',650,608);
    if(provisional){rect(523,gradeY-23,95,46,'#fff2c031',14);center('试算',570,gradeY+1,25,'#fff8cc',700);}
    faceIn(hero,827,183,134,gradient(850,70,797,350,['#fffce8','#ffe5aa']),true,true);
    star(706,93,23);star(980,222,16);star(704,297,12);
    headline(ctx,c,d);
    profile(ctx,c,d);
    abilityPanel(ctx,c,d);
    outputs(ctx,c,d,art);
  }

  function teamReport(ctx,c,{t,v},{rows,images,foods,icons}){
    const {text,center,right,star,rect,dot,faceIn,backdrop,gradient}=ctx;
    const {id,label,n,data,cooked,parts,total,scores,hours}=v;
    const whistle=id==='whistle',totals=data.totals;
    const colours=['#809ff1','#57caab','#ffbb50'];
    backdrop('队伍分析    /    '+label+'  '+hours+'h');
    // Avoid canvas maxWidth compressing long nicknames into illegible glyphs.
    const segmenter=typeof Intl.Segmenter==='function'?new Intl.Segmenter('zh',{granularity:'grapheme'}):null;
    function teamLabel(value,x,y,size,minSize,color,weight,width){
      const units=segmenter?Array.from(segmenter.segment(value),s=>s.segment):Array.from(value);
      const g=ctx.g;
      const setFont=()=>g.font=weight+' '+size+'px "Nunito","Segoe UI","PingFang SC","Microsoft YaHei","Noto Sans CJK SC",sans-serif';
      setFont();
      const natural=g.measureText(value).width;
      if(natural>width){
        size=Math.max(minSize,size*width/natural);
        setFont();
        if(g.measureText(value).width>width+1){
          while(units.length&&g.measureText(units.join('')+'…').width>width)units.pop();
          value=units.join('')+'…';
        }
      }
      text(value,x,y,size,color,weight,width);
    }
    teamLabel(t.name,60,152,56,38,'#fff',840,560);
    text('上场伙伴  ·  '+rows.length+' 只',66,212,28,'#f1f6ff',630,590);
    text(num(total),59,313,99,c.accent,900,562);
    text(label+'预计能量',67,392,30,'#fff',720,500);
    let offset=74;
    for(let i=0;i<3;i++){
      const w=total?parts[i]/total*932:0;
      if(w>0)rect(offset,488,Math.max(2,w-Math.min(w*.12,4)),17,colours[i],8);
      offset+=w;
    }
    const counts=[num(totals.berryCount*n,1)+' 颗',cooked?num(v.mealCount,1)+' 餐':quantity(totals.foodCount*n)+' 份',num(totals.skills*n,2)+' 次'];
    for(let i=0;i<3;i++){
      const x=81+i*318;
      dot(x+10,540,10,colours[i]);
      text(['树果',cooked?'料理':'食材','技能'][i],x+30,540,26,c.quiet,670);
      right(counts[i],x+280,540,26,c.blue,780,185);
      text(num(parts[i]),x,585,42,c.ink,820,280);
      if(i)rect(x-21,527,2,75,c.rule);
    }
    const hero=rows.slice(0,5);
    const layouts=[[],[[843,256,128]],[[785,190,100],[912,318,88]],[[835,173,101],[738,327,78],[934,327,78]],[[744,177,85],[925,177,85],[755,352,81],[918,352,76]],[[748,162,76],[920,162,76],[739,355,75],[929,355,74],[838,260,93]]];
    const jewels=['#ffefc9','#e3f0ff','#ffdfcc','#d4f7e8','#fff2cc'];
    layouts[hero.length].forEach(([x,y,r],i)=>faceIn(images[(i+1)%hero.length],x,y,r,jewels[i],i===hero.length-1));
    star(676,258,17);star(990,110,15);
    rect(73,620,934,2,c.rule);
    text('成员贡献',77,655,29,c.ink,800);
    ['树果 / 颗','食材 / 份','技能 / 次','能量贡献'].forEach((l,i)=>right(l,[534,671,801,995][i],655,24,c.quiet,690));
    const foodRows=Math.ceil(foods.length/5);
    const foodTop=foods.length?1254-foodRows*56:1196;
    const rowHeight=(foodTop-696)/Math.max(5,rows.length);
    const dense=rowHeight<64;
    if(!rows.length)center('还没有上场的伙伴',540,927,33,c.quiet,680);
    rows.forEach(({r,h,s},k)=>{
      const y=686+k*rowHeight,mid=y+(rowHeight-3)*.5;
      rect(67,y,946,rowHeight-3,k%2?c.paper:c.tint,15);
      faceIn(images[k],119,mid,Math.min(38,rowHeight*.39),jewels[k%5]);
      const flag=whistle?'':r.inventory==='full'?'满包':r.inventory==='infinite'?'无限':'';
      teamLabel(h.name,dense?151:164,dense?mid:mid-13,dense?23:27,dense?19:22,c.ink,770,dense?136:234);
      text('Lv.'+h.config.level+(dense?'':' · '+r.p.specialty)+(flag?' · '+flag:''),dense?299:165,dense?mid:mid+16,dense?18:21,c.quiet,630,dense?103:230);
      right(num(r.berryCount*n,1),534,mid,dense?23:27,c.ink,700,120);
      right(num(r.foodCount*n,1),671,mid,dense?23:27,c.ink,700,118);
      right(num(r.skills*n,2),801,mid,dense?23:27,c.ink,700,109);
      right(num(s),995,mid,dense?25:31,c.blue,830,176);
    });
    const totalScore=scores.reduce((a,b)=>a+b,0);
    rect(66,foodTop,948,1307-foodTop,c.tint,22);
    text('食材产出',87,foodTop+30,27,c.ink,800);
    right((totals.skillFoodCount>0?'含技能获取  ·  ':'')+foods.length+' 种  ·  '+quantity(totals.foodCount*n)+' 份',987,foodTop+30,24,c.blue,720,675);
    if(foods.length)foodGrid(ctx,c,foods,icons,foodTop+80);
    else center('该时段无食材产出',540,foodTop+78,25,c.quiet,650);
    const message=whistle?'当前时段  ·  帮忙 3 小时  ·  不发动技能，忽略背包上限':
      (cooked?(id==='day'?'按排程日均料理，依原料贡献分摊':'按料理排程计算，依原料贡献分摊'):'按食材原料计算能量')+'  ·  '+t.sessions.length+' 个上场时段'+
      (Math.abs(totalScore-total)>1?'  ·  未分摊 '+num(total-totalScore):'');
    center(message,540,1340,23,c.quiet,650,928);
  }
  // Resolve images before allocating a high-resolution canvas. Missing assets
  // must never turn into a successful download with blank portraits.
  async function artwork({team,payload}){
    const {p,r,t,v}=payload;
    const foods=team?harvest(v.data.totals.ingredients,v.n):harvest(r.ingredients);
    const {data,scores}=v||{};
    const rows=team?data.members.map((r,i)=>({r,h:t.members[i],s:scores[i]})).filter(a=>a.r.activeHours>0).sort((a,b)=>b.s-a.s):[];
    const units=team?rows.map(({r})=>r.p):[p];
    const [images,icons]=await Promise.all([
      Promise.all(units.map(face)),
      Promise.all(foods.map(({id})=>foodIcon(id)))
    ]);
    return {foods,icons,rows,images};
  }
  async function exportPng(style,task,scale,art){
    const ctx=studio(style,scale);
    try{
      (task.team?teamReport:rating)(ctx,style,task.payload,art);
      return await new Promise((resolve,reject)=>ctx.surface.toBlob(b=>b?resolve(b):reject(Error('encode')),'image/png'));
    }finally{ctx.surface.width=ctx.surface.height=1}
  }
  function release(){
    if(url)URL.revokeObjectURL(url);
    url=null;file=null;save.removeAttribute('href');img.removeAttribute('src');img.hidden=true;
  }
  async function draw(){
    const id=++request,task=active,style=palette[theme];
    const busy=$('busy');
    $('retry').hidden=true;
    save.hidden=false;
    $('note').textContent='';
    img.style.visibility='hidden';
    busy.textContent=task.team?'正在绘制队伍图…':'正在绘制评价图…';busy.hidden=false;
    save.setAttribute('aria-disabled','true');save.removeAttribute('href');
    send.hidden=true;
    for(const b of $('styles').children)b.setAttribute('aria-pressed',String(b.dataset.theme===theme));
    try{
      await Promise.all([loadFaces(),document.fonts.ready]);
      if(request!==id)return;
      const art=await artwork(task);
      if(request!==id)return;
      let scale=3,blob;
      try{blob=await exportPng(style,task,scale,art)}catch{
        if(request!==id)return;
        scale=2;blob=await exportPng(style,task,scale,art);
      }
      if(request!==id)return;
      release();
      const fileName=task.title.replace(/[\/\\:*?"<>|]/g,'-')+'.png';
      url=URL.createObjectURL(blob);const d=task.payload,counts=task.team?d.v.data.totals:d.r,n=task.team?d.v.n:1;
      img.alt=task.title+'。'+$('conditions').textContent+'。预计能量 '+num(task.team?d.v.total:d.r.total)+'，树果 '+num(counts.berryCount*n,1)+' 颗，食材 '+num(counts.foodCount*n,1)+' 份，发动技能 '+num(counts.skills*n,2)+' 次。';img.src=url;img.hidden=false;img.style.visibility='';
      save.href=url;save.download=fileName;save.removeAttribute('aria-disabled');
      busy.hidden=true;
      $('note').textContent=1080*scale+' × '+1440*scale+'  ·  手机可长按图片保存';
      if(typeof File!=='undefined'&&navigator.share&&navigator.canShare){
        try{file=new File([blob],fileName,{type:'image/png'});send.hidden=!navigator.canShare({files:[file]})}catch{}
      }
    }catch(err){
      if(request!==id)return;
      release();
      save.hidden=true;
      $('retry').hidden=false;
      const missing=err instanceof MissingArt;
      busy.textContent=missing?err.message+'未能加载':'图片生成失败';
      $('note').textContent=missing?'请检查网络后重试，当前设置已保留。':'当前设置已保留，请重试。';
    }
  }
  function present(task){
    active=task;
    $('heading').textContent=task.team?'分享队伍分析':'分享个体评价';
    const d=task.payload;
    const showBag=!task.team&&AtlasEval.canFullBag(d.p)&&d.c.hours!==3;
    $('bag').hidden=!showBag;
    $('bag').setAttribute('aria-pressed',String(showBag&&d.r.fullBag));
    const conditions=task.team?d.v.label+' · '+d.t.name:d.p.name+' · '+d.period;
    $('conditions').textContent=conditions;
    if(!dialog.open)dialog.showModal();
    draw();
  }
  $('close').onclick=()=>dialog.close();
  dialog.onclick=e=>{if(e.target===dialog){
    const r=dialog.getBoundingClientRect();
    if(e.clientX<r.left||e.clientX>r.right||e.clientY<r.top||e.clientY>r.bottom)dialog.close();
  }};
  dialog.onclose=()=>{if(dialog.open)return;request++;release();active=null};
  $('retry').onclick=()=>{if(dialog.open&&active)draw()};
  $('styles').onclick=e=>{
    const choice=e.target.closest('[data-theme]')?.dataset.theme;
    if(choice&&choice!==theme){theme=choice;draw();}
  };
  send.onclick=async()=>{
    if(!file)return;
    try{await navigator.share({files:[file],title:active.title})}catch(e){
      if(e.name!=='AbortError')$('note').textContent='此设备无法直接分享，请先下载图片。';
    }
  };
  function solo(source,fullBag=source.c.fullBag){
    const d=V.shareData({...source,c:{...source.c,fullBag}});
    present({source,title:'眠岛手记-'+d.p.name+'-Lv.'+d.c.level+'-'+d.g.grade+'-'+d.period+(d.r.fullBag?'-全天满包':''),payload:d});
  }
  $('bag').onclick=()=>{
    if(active?.source)solo(active.source,!active.payload.r.fullBag);
  };
  window.AtlasGradeArt={
    open:solo,
    team:(t,v)=>present({team:true,title:'眠岛手记-'+t.name+'-'+v.label+'分析',payload:{t,v}})
  };
})();

;
/* rating.js */
(() => {
  'use strict';
  const root = document.getElementById('rating');
  if (!root) return;
  const get = key => root.querySelector('#rt-' + key);
  const engine = window.AtlasEval, dex = window.AtlasDex, art = window.AtlasArt;
  if (!engine || !dex || !art) {
    root.textContent = '评级数据未加载，请刷新后重试。';
    return;
  }
  const byId = new Map(dex.map(p => [String(p.id), p]));
  const foods = window.KitchenData?.foods || {};
  const types = ['','一般','火','水','电','草','冰','格斗','毒','地面','飞行','超能力','虫','岩石','幽灵','龙','恶','钢','妖精'];
  const sub = new Map(engine.subskills.map(s => [s.id, s]));
  const foodLevels = [1,30,60], steps = [30,50,60,70,80];
  const key = 'atlas-rating-v1';
  const code = p => '#' + String(p.number).padStart(3, '0');
  const num = (n, digits=1) => Number.isFinite(n) ? n.toLocaleString('zh-CN',{maximumFractionDigits:digits}) : '—';
  const norm = s => String(s).normalize('NFKC').toLowerCase().replace(/[\s#·()]/g,'');
  const img = (src, alt='') => src ? '<img loading="lazy" decoding="async" alt="' + alt + '" src="' + src + '">' : '';
  const portrait = p => img(art.pokemon[p.id] || art.pokemon[p.number]);
  const foodImg = id => img(art.food[id]);
  const berry = p => img(art.berry[types.indexOf(p.type)]);
  const pressed = yes => ' aria-pressed="' + !!yes + '"';
  const btn = (kind,id,label,on) => '<button type="button" data-'+kind+'="'+id+'"'+(on===undefined?'':pressed(on))+'>'+label+'</button>';
  const copy = obj => JSON.parse(JSON.stringify(obj));
  const picName = p => portrait(p) + '<span>'+p.name+'</span>';
  const picker = get('picker');
  const inputFields = [...root.querySelectorAll('[data-key]')];
  let p, config, uid, boundId, specialty = '', saveTimer;
  const settings=installRatingSettings(root,patch=>{Object.assign(config,patch);update();});
  const snapshot = () => ({id:String(p.id),config:copy(config)});
  const sameEntry = () => !!uid && p.id===boundId;
  const source = () => engine.ratingDefaults(p);
  const checkedSub = i => engine.levels[i] <= config.level;
  const timer = s => Number.isFinite(s) ? Math.floor(Math.round(s)/60)+'分'+Math.round(s)%60+'秒' : '—';
  const selected = item => '<option value="'+item.id+'">'+(item.id==='neutral'?'未指定（无修正）':item.name+(item.description?'　'+item.description:''))+'</option>';
  get('nature').innerHTML = engine.natures.map(selected).join('');
  get('presets').innerHTML = steps.map(n => btn('level',n,n,false)).join('');
  get('subskills').innerHTML = engine.levels.map((lv,i) =>
    '<div class="rt-sub"><label for="rt-s'+i+'">Lv.'+lv+'</label><select id="rt-s'+i+'" data-sub="'+i+'">'+
      '<option value="">未选择</option>'+engine.subskills.filter(s=>s.id).map(s=>'<option value="'+s.id+'">'+s.name+'</option>').join('')+
    '</select><span></span></div>').join('');

  function family(p) {
    const seen = new Set();
    while (byId.has(p.previous) && !seen.has(p.id)) {seen.add(p.id);p=byId.get(p.previous);}
    const line = new Set([p]);
    for (const mon of line) for (const id of mon.next || []) if (byId.has(id)) line.add(byId.get(id));
    return [...line];
  }
  function renderPokemon() {
    get('choose').innerHTML = '<span class="rt-face">'+portrait(p)+'</span><span class="rt-who"><small>'+code(p)+'　'+p.type+'系</small><strong>'+p.name+'</strong><span>'+p.specialty+'专长 · '+p.sleep+'</span></span>'+
      '<span class="rt-change"><svg width="17" height="17" viewBox="0 0 24 24" stroke="currentColor" fill="none" stroke-width="2" stroke-linecap="round"><circle cx="10" cy="10" r="7"/><path d="m15 15 6 6"/></svg>更换</span>';
    const line = family(p);
    get('evolution').innerHTML = line.length < 2 ? '' : line.map(mon=>btn('evo',mon.id,picName(mon),mon===p)).join('');
    for (const el of inputFields) {
      const value = config[el.dataset.key];
      if (el.type==='checkbox') el.checked=!!value;
      else el.value=value;
    }
    get('food').innerHTML = foodLevels.map((level,i) => {
      const choices = p.ingredients[level] || [];
      const list = choices.map(([id,qty],j)=>btn('food',i+'-'+j,foodImg(id)+'<span>'+(foods[id]||'随机食材')+'</span><b>×'+qty+'</b>',false)).join('');
      return '<div class="rt-food-row"><span>Lv.'+level+'</span><div>'+list+'</div></div>';
    }).join('');
  }
  function renderChoices() {
    let active=0;
    const fullBag=config.fullBag&&config.hours!==3;
    for (const el of get('presets').children) el.setAttribute('aria-pressed',Number(el.dataset.level)===config.level);
    for (const el of get('subskills').querySelectorAll('select')) {
      const i=Number(el.dataset.sub), value=config.subskills[i], enabled=checkedSub(i);
      el.value=value;
      for (const opt of el.options) opt.disabled=opt.value!==''&&opt.value!==value&&config.subskills.includes(opt.value);
      el.parentElement.classList.toggle('rt-locked',!enabled);
      el.parentElement.classList.toggle('rt-filled',!!value);
      const desc=value&&sub.get(value)?.description || '';
      el.nextElementSibling.textContent=enabled?desc:('未解锁'+(desc?' · '+desc:''));
      el.title=desc;
      if (enabled&&value) active++;
    }
    get('active').textContent=(fullBag?'已配置 ':'已生效 ')+active+' / '+engine.levels.filter(n=>n<=config.level).length;
    for (const el of get('food').querySelectorAll('button')) {
      const [i,j]=el.dataset.food.split('-').map(Number);
      el.setAttribute('aria-pressed',config.slots[i]===j);
      el.parentElement.parentElement.classList.toggle('rt-locked',config.level<foodLevels[i]);
    }
    const letters = [...new Set(foodLevels.flatMap(l=>(p.ingredients[l]||[]).map(x=>x[0])))];
    get('combo').textContent = (fullBag?'满包时不采集 · ':'')+foodLevels.map((level,i)=>{
      const id=p.ingredients[level]?.[config.slots[i]]?.[0];
      return id===undefined?'–':String.fromCharCode(65+letters.indexOf(id));
    }).join(' · ');
  }

  function renderSave() {
    clearTimeout(saveTimer);
    get('save').textContent=sameEntry()?'更新盒子':'存入盒子';
    get('copy').hidden=!sameEntry();
    get('status').textContent='';
  }
  function save(asCopy) {
    const newUid=window.saveAtlasHelper?.(p.id,copy(config),asCopy||!sameEntry()?undefined:uid);
    if (newUid) {
      uid=newUid; boundId=p.id;
      renderSave();
      get('save').textContent='已保存 ✓';
      saveTimer=setTimeout(renderSave,2100);
    } else {
      get('status').textContent='未能保存，请检查盒子容量和浏览器存储空间。';
    }
  }
  function changeForm(id, c, boxUid) {
    const mon=byId.get(String(id));
    if (!mon) return false;
    p=mon;
    config=engine.normalize(p,{...source(),...c,skillLevel:c?.skillLevel??engine.skillCap(p,c?.skillId)});
    uid=boxUid; boundId=uid?p.id:null;
    renderPokemon(); update();
    return true;
  }
  function evolve(id) {
    const mon=byId.get(id);
    if (!mon||mon===p) return;
    const delta=engine.defaultConfig(mon).evolutions - source().evolutions;
    const evo=Math.max(0,config.evolutions+delta);
    const cap=engine.skillCap(mon,config.skillId);
    const atMax=config.skillLevel>=engine.skillCap(p,config.skillId);
    const skillLevel=atMax?cap:Math.min(cap,config.skillLevel+evo-config.evolutions);
    config=engine.normalize(mon,{...config,carryBase:0,evolutions:evo,skillLevel});
    p=mon;
    renderPokemon(); update();
  }
  function search() {
    const q=norm(get('query').value);
    const matches=dex.filter(mon=>(!specialty||mon.specialty===specialty||(specialty==='能量型'&&AtlasGraduation.kind(mon)==='energy'))&&
      [mon.name,mon.traditional,mon.english,code(mon),mon.number===390?'小火猴':mon.number===778?'谜拟丘 迷拟q 迷拟丘':null].some(name=>name&&norm(name).includes(q)));
    const grid=get('grid');
    grid.innerHTML=matches.map(mon=>btn('pick',mon.id,picName(mon)+'<small>'+code(mon)+' · '+(AtlasGraduation.kind(mon)==='energy'?'能量型':mon.specialty)+'</small>',mon===p)).join('')||'<p>没有找到匹配的宝可梦，请换个名称或专长。</p>';
    grid.scrollTop=0;
    get('tabs').innerHTML=['',...new Set(dex.map(x=>x.specialty)),'能量型'].map(s=>btn('specialty',s,s||'全部',s===specialty)).join('');
  }

  function pct(value, reference) {
    if (!(reference>0)) return '—';
    const n = (value/reference-1)*100;
    return (n>0.05?'+':'')+num(n)+'%';
  }
  function targetLevel(level) {
    if (level===config.level) return;
    config.level=level;
    get('level').value=level;
    update();
  }
  function progression(r) {
    const rows=[...new Set([...steps,config.level])].sort((a,b)=>a-b);
    return '<div class="rt-levels"><div class="rt-th"><span>评估等级</span><span>评级</span><span>百分位</span><span>'+r.metricLabel+'</span></div>'+
      rows.map(level=>{
        const active=level===config.level;
        const result=active?r:engine.percentile(p,{...config,level});
        return '<button type="button" data-target="'+level+'"'+pressed(active)+' aria-label="'+
          (active?'当前':'采用')+'等级 '+level+(level>70?' 模拟':'')+'，评级 '+result.graduation.grade+'，同种百分位 '+(result.ties===result.samples?'并列':num(result.percentile)+'%')+'，'+
          result.metricLabel+' '+num(result.metric,2)+'"><span>Lv.'+level+
          (level>70?'<small>推演</small>':'')+'</span><b>'+result.graduation.grade+'</b><span>'+(result.ties===result.samples?'并列':num(result.percentile)+'%')+'</span><span>'+
          num(result.metric,result.metricKey==='skills'||result.metricKey.endsWith('Rate')?2:1)+(result.metricKey.endsWith('Rate')?'%':'')+'</span></button>';
      }).join('')+'</div><p>点选一行即可按该等级重新评估。未填的副技能按无加成计算，超过 Lv.70 的等级仅供推演。</p>';
  }
  function suggestions(r) {
    const nextLevel=(r.fullBag?engine.levels:[10,25,30,50,60,70,80]).find(n=>n>config.level);
    const missing = engine.levels.findIndex((n,i)=>n<=config.level&&!config.subskills[i]);
    const messages=[];
    if (missing>=0) {
      const best=engine.subskills.filter(s=>s.id&&!config.subskills.includes(s.id)).map(s=>{
        const candidate=Array.from(config.subskills); candidate[missing]=s.id;
        return {name:s.name,metric:engine.evaluate(p,{...config,subskills:candidate}).metric};
      }).sort((a,b)=>b.metric-a.metric)[0];
      if (best?.metric>r.metric+.00001&&r.metric>0) messages.push('若 Lv.'+engine.levels[missing]+' 持有「'+best.name+'」，'+r.metricLabel+'可提升约 '+num((best.metric/r.metric-1)*100)+'%。');
    }
    if (nextLevel) {
      const future=engine.evaluate(p,{...config,level:nextLevel});
      const sid=config.subskills[engine.levels.indexOf(nextLevel)],skill=sid&&sub.get(sid)?.name;
      const unlock=skill?'解锁「'+skill+'」':foodLevels.includes(nextLevel)?'解锁下一档食材':'开放新副技能槽';
      if (future.valid && Math.abs(future.metric-r.metric)>.001) messages.push('Lv.'+nextLevel+' '+unlock+'，预计'+r.metricLabel+'为 '+num(future.metric,2)+(r.metricKey.endsWith('Rate')?'%':'')+'，较当前 '+pct(future.metric,r.metric)+'。');
    }
    if (!r.fullBag&&r.overflowHelps>0.5&&config.checkHours>0.25) {
      const interval=Math.max(0.25,Math.round(config.checkHours*2)/4);
      const more=engine.evaluate(p,{...config,checkHours:interval});
      if (more.metric>r.metric*1.005) messages.push('白天每 '+num(interval,2)+' 小时收取一次，预计'+r.metricLabel+'变化 '+pct(more.metric,r.metric)+'。');
    }

    return messages.slice(0,1).map(text=>'<p>'+text+'</p>').join('');
  }
  // Keep trial levels separate from the editable helper, saved teams and box.
  let trial;
  function mountRoadmap(results,current) {
    const card=results.querySelector('.gv-verdict'), X=window.SleepXP;
    if(!card||!X)return;
    const c=current.config, mon=p, cap=X.cap, level=c.level;
    const history=level>=cap, simulated=level>cap;
    const low=history?1:level+1, high=history?level-1:cap;
    const options=Array.from({length:high-low+1},(_,i)=>low+i);
    const stops=options.filter(n=>n===cap||engine.levels.includes(n)||foodLevels.slice(1).includes(n));
    const label=history?'回看起点':'目标等级';
    const status=simulated?'推演':history?'已满级':'';
    if(!trial||trial.id!==mon.id||trial.level!==level) {
      trial={id:mon.id,level,choice:simulated?cap:history?stops.at(-1):stops[0]};
    }
    const bounds=()=>history?[trial.choice,level]:[level,trial.choice];
    const preview=document.createElement('details');
    preview.id='rt-roadmap';
    preview.innerHTML='<summary><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M3 18l7-7 4 4 7-9M14 6h7v7"/></svg>培养预览<span></span></summary>';
    const range=preview.querySelector('summary span');
    function setRange() {
      const [from,to]=bounds();
      range.textContent=(status?status+' · ':'')+'Lv.'+from+' → Lv.'+to;
    }
    setRange();
    card.append(preview);
    function show() {
      if(!preview.open||!preview.isConnected||preview.children.length>1)return;
      const controls=document.createElement('div');
      controls.className='rp-levels';
      controls.innerHTML=`<label>${label}<select id="rt-preview-level" aria-label="培养预览${label}">
        ${options.map(n=>'<option value="'+n+'">Lv.'+n+'</option>').join('')}</select></label>`+
        (stops.length>1?'<div role="group" aria-label="关键等级">'+stops.map(n=>
          `<button type="button" data-preview-level="${n}" aria-label="${label} ${n} 级">${n}</button>`).join('')+'</div>':'');
      const select=controls.querySelector('select');
      const out=document.createElement('div');
      out.setAttribute('aria-live','polite');
      if(options.length>1)preview.append(controls);
      preview.append(out);
      function compare(value) {
        if(!options.includes(value))return;
        trial.choice=value;
        setRange();
        select.value=value;
        for(const b of controls.querySelectorAll('button'))
          b.setAttribute('aria-pressed',Number(b.dataset.previewLevel)===value);
        const [from,to]=bounds();
        // Re-evaluate both endpoints at 24 h. A whistle suppresses even a stored full-bag setting.
        const daily=level=>engine.evaluate(mon,{...c,hours:24,fullBag:current.fullBag,level});
        const a=daily(from), b=daily(to);
        if(!a.valid||!b.valid) {
          out.innerHTML='<p>所选等级缺少基础数据，暂时无法预览。</p>';
          return;
        }
        const unlocked=[];
        for(let n=from+1;n<=to;n++){
          const i=engine.levels.indexOf(n), j=foodLevels.indexOf(n);
          if(i>=0) {
            const name=sub.get(c.subskills[i])?.name;
            unlocked.push([n,c.subskills[i]&&name?name:'副技能未选，按无加成计算']);
          }
          if(j>=0) {
            const [id,count]=mon.ingredients[n][c.slots[j]];
            unlocked.push([n,foodImg(id)+foods[id]+' × '+count+(b.foodExtra?'（EX 另加 '+b.foodExtra+'）':'')]);
          }
        }
        const lines=unlocked.length?'<div class="rp-list"><b>新解锁</b><div>'+unlocked.map(([n,text])=>
          `<div><span>Lv.${n}</span>${text}</div>`).join('')+'</div></div>':'<p>这段等级没有新副技能或食材槽。</p>';
        const fields=[['total','总能量',0],['berryCount','树果数',1]];
        if(!b.fullBag)fields.push(['foodCount','食材数',1],['skills','技能次数',2]);
        else fields.push(['helps','帮忙次数',1]);
        const rows=fields.map(([key,name,digits])=>{
          const scale=10**digits;
          const diff=(Math.round(b[key]*scale)-Math.round(a[key]*scale))/scale;
          const value=(diff>0?'+':'')+num(diff,digits);
          const cls=diff>0?'rp-plus':diff<0?'rp-minus':'';
          return `<tr><th scope="row">${name}</th><td>${num(a[key],digits)}</td>
            <td>${num(b[key],digits)}</td><td class="${cls}">${value}</td></tr>`;
        }).join('');
        const note=b.fullBag?'全天满包只计树果。':c.hours===3?'按正常一天估算，不使用帮手哨。':'';
        const report=`<table aria-label="每日产出对比"><thead><tr><th scope="col">每日预计</th>
          <th scope="col">Lv.${from}</th><th scope="col">Lv.${to}</th><th scope="col">变化</th></tr></thead>
          <tbody>${rows}</tbody></table>${note?'<p>'+note+'</p>':''}${lines}`;
        if(simulated) {
          out.innerHTML=report+'<p>超过 Lv.'+cap+' 的产出为推演，暂无对应的糖果和碎片数据。</p>';
          return;
        }
        const group=['','normal','slow','legendary','mythical'][mon.expType];
        const groupName=['','普通','大器晚成','传说','幻兽'][mon.expType];
        const trait=engine.natures.find(n=>n.id===c.nature);
        const nature=trait?.up==='E'?'up':trait?.down==='E'?'down':'normal';
        const effect={up:'经验提升',down:'经验降低',normal:'经验无修正'}[nature];
        if(!group) {
          out.innerHTML=report+'<p>图鉴暂缺经验类型，无法计算成本。</p>';
          return;
        }
        const args={group,nature,level:from,goal:to};
        const cost=X.quick(args);
        const amounts=[['xp-target-candy','糖果',cost.used],['xp-target-shards','梦之碎片',cost.shards],['xp-q-need','所需经验',cost.required]];
        const price=amounts.map(([id,name,n])=>{
          const svg=document.getElementById(id)?.closest('div')?.querySelector('svg')?.outerHTML||'';
          return `<div><span>${svg}${name}</span><b>${num(n,0)}</b></div>`;
        }).join('');
        out.innerHTML=`<div class="rp-price">${price}</div>
          <p class="rp-sub">${groupName}组 · ${effect} · 刚到 Lv.${from} · 普通糖果</p>${report}`;
        if(window.openAtlasQuickTrial) {
          const apply=document.createElement('button');
          apply.id='rt-preview-quick';
          apply.type='button';
          apply.textContent='填入经验速算 →';
          apply.title='可继续调整升级剩余经验和增强倍率，已有培养计划保持不变';
          apply.onclick=()=>window.openAtlasQuickTrial(args);
          out.append(apply);
        }
      }
      select.onchange=()=>compare(Number(select.value));
      controls.onclick=event=>{
        const key=event.target.closest('button')?.dataset.previewLevel;
        if(key)compare(Number(key));
      };
      compare(trial.choice);
    }
    preview.ontoggle=show;
  }
  function renderResult() {
    const r=engine.percentile(p,config);
    const results=get('results');
    get('share').disabled=!r.valid;
    if (!r.valid) {
      get('grade').innerHTML='<span>暂不评级</span>';
      results.innerHTML='<div class="rt-card"><h4>'+p.name+'</h4><p>'+(r.reason||'暂缺计算所需的基础数据。')+'</p></div>';
      return;
    }
    const view=AtlasGradeView.render(p,config,r);
    get('grade').innerHTML=view.header;
    const foodList=Object.entries(r.ingredients||{}).filter(([,q])=>q>0)
      .map(([id,q])=>'<span>'+foodImg(id)+(foods[id]||'随机食材')+' × '+num(q)+'</span>').join('');
    const numeric=(name,value,detail)=>'<div><small>'+name+'</small><b>'+value+'</b><small>'+detail+'</small></div>';
    const total=Math.max(r.total,1);
    const parts=[[r.berryEnergy,'树果'],[r.foodEnergy,'食材'],[r.skillEnergy,'技能']];
    const period=config.hours===3?'帮手哨':config.hours===168?'每周':'每日';
    const speedRef=()=>{
      const base=engine.evaluate(p,{...config,nature:'neutral',subskills:['','','','','']});
      const step=n=>engine.evaluate(p,{...config,level:n});
      const later=[25,30,50,60,70,80,100].filter(n=>n>config.level);
      return '<dl>'+[['图鉴基础间隔',timer(p.seconds)],['当前面板间隔',timer(r.displayInterval)],['活力修正后',timer(r.interval)],['同等级无性格与副技能',timer(base.interval)],['间隔变化',pct(r.interval,base.interval)],...later.map(lv=>['Lv.'+lv+(lv>70?' 推演':''),timer(step(lv).interval)])].map(([k,v])=>'<div><dt>'+k+'</dt><dd>'+v+'</dd></div>').join('')+'</dl>';
    };
    const notes=[...new Set(r.warnings||[])].filter(note=>note&&!note.includes('副技能留空'));
    const expanded=[...results.querySelectorAll('details')].map(d=>d.open);
    results.innerHTML=view.html+
      '<details class="rt-how rt-growth"><summary>各等级表现与成长预览</summary><div></div></details></div>'+
      '<div class="rt-card rt-output"><div class="rt-row"><h3>'+period+'产能</h3><span>'+(r.fullBag?'全天满包 · ':'')+config.hours+' 小时估算</span></div>'+
      '<div class="rt-nums">'+numeric('树果 · 颗',num(r.berryCount),'每颗 '+num(r.unitBerry,0))+
      numeric('食材 · 份',num(r.foodCount),r.fullBag?'不采集':'食材率 '+num(r.foodRate,2)+'%')+
      numeric('技能 · 次',num(r.skills,2),r.fullBag?'不发动':'触发率 '+num(r.skillRate,2)+'%')+'</div>'+
      '<div class="rt-harvest"><span>'+berry(p)+p.fruit+' × '+num(r.berryCount)+'</span>'+foodList+'</div>'+
      '<div class="rt-row rt-total">预估能量 <b>'+num(r.total,0)+'</b></div>'+
      '<div class="rt-stacked">'+parts.map(([n])=>'<i style="width:'+Math.max(0,100*(n||0)/total)+'%"></i>').join('')+'</div>'+
      '<div class="rt-legend">'+parts.map(([n,label])=>'<span>'+label+' '+num(n,0)+'</span>').join('')+'</div>'+
      (r.skillOutput&&config.hours!==3?'<p>'+r.skillName+' · '+period+r.skillOutput.label+'约 '+num(r.skillOutput.count)+'。</p>':'')+
      (r.fullBag?'<p>每次帮忙获得 '+r.berryQty+' 颗树果。背包容量、收取间隔与睡眠时长不影响满包产能。</p>':'<p>食材按基础能量计，技能含可折算的树果，不重复计入采集。</p>')+
      '<details class="rt-how"><summary>帮忙与技能明细</summary><dl>'+
      [['主技能',r.skillSummary],['帮忙间隔',timer(r.interval)],['预计帮忙',num(r.helps)+' 次'],['携带上限',num(r.carry)+' 个'],['满包后帮忙',num(r.overflowHelps)+' 次'],[config.pityMode?'含保底触发率':'基础触发率',num(r.effectiveSkillRate,2)+'%']].map(([t,v])=>'<div><dt>'+t+'</dt><dd>'+v+'</dd></div>').join('')+
      '</dl>'+notes.map(note=>'<p>'+note+'</p>').join('')+'</details>'+
      '<details class="rt-how"><summary>帮忙速度与等级对照</summary>'+speedRef()+'</details></div>';
    mountRoadmap(results,r);
    results.querySelectorAll('details').forEach((d,i)=>{d.open=!!expanded[i];});
    const growth=results.querySelector('.rt-growth');
    function renderGrowth() {
      if (growth.open&&!growth.querySelector('.rt-levels')) growth.lastElementChild.innerHTML=progression(r)+suggestions(r);
    }
    growth.ontoggle=renderGrowth;
    renderGrowth();
  }
  function update() {
    config=engine.normalize(p,config);
    renderChoices(); settings.render(p,config); renderSave(); renderResult();
    const state=snapshot();
    try {localStorage.setItem(key,JSON.stringify({...state,defaultsVersion:2}));} catch {}
    document.dispatchEvent(new CustomEvent('atlas:rating',{detail:state}));
  }

  get('share').onclick=()=>AtlasGradeArt.open(AtlasGradeView.current);
  get('grade').onclick=()=>{get('results').focus({preventScroll:true});get('results').scrollIntoView({block:'start'});};
  get('choose').onclick=()=>{specialty=''; get('query').value='';search();picker.showModal();get('query').focus();};
  get('close').onclick=()=>picker.close();
  picker.addEventListener('click',e=>{if (e.target===picker) {
    const b=picker.getBoundingClientRect();
    if (e.clientX<b.left||e.clientX>b.right||e.clientY<b.top||e.clientY>b.bottom) picker.close();
  }});
  get('query').oninput=search;
  get('query').onkeydown=e=>{if (e.key==='Enter'&&!e.isComposing) get('grid').querySelector('button')?.click();};
  get('save').onclick=()=>save(false);
  get('copy').onclick=()=>save(true);
  get('reset').onclick=()=>{config=source(); renderPokemon(); update();};
  root.addEventListener('click',e=>{
    const btn=e.target.closest('button');
    if(!btn) return;
    const d=btn.dataset;
    if ('specialty' in d) {specialty=d.specialty;search();}
    if (d.pick) {
      picker.close();
      if (d.pick===p.id) return;
      const fresh=engine.ratingDefaults(byId.get(d.pick));
      for (const k of ['level','camp','favorite','bonus','energy','sleepHours','checkHours','hb','goldLocks','map','favTypes','exFood','exBerry','hours','skillBoost','judge','pityMode','pityOn','seed']) fresh[k]=config[k];
      changeForm(d.pick,fresh);
    }
    if (d.sort || d.rankMode || btn.id==='sr-open-matrix') {
      const before=btn.getBoundingClientRect().top;
      const selector=d.sort?'[data-sort="'+d.sort+'"]':d.rankMode?'[data-rank-mode="'+d.rankMode+'"]':'#sr-open-matrix';
      if (d.sort) config.judge=d.sort;
      else if(d.rankMode) AtlasGradeView.mode=d.rankMode;
      else AtlasGradeView.expanded=!AtlasGradeView.expanded;
      update();
      const next=get('results').querySelector(selector);
      if(next){next.focus({preventScroll:true});window.scrollBy({top:next.getBoundingClientRect().top-before,behavior:'instant'});}
    }
    if (d.evo) evolve(d.evo);
    if (d.level) targetLevel(Number(d.level));
    if (d.target) {
      const before=btn.getBoundingClientRect().top;
      targetLevel(Number(d.target));
      const row=get('results').querySelector('[data-target="'+d.target+'"]');
      if (row) {
        row.focus({preventScroll:true});
        window.scrollBy({top:row.getBoundingClientRect().top-before,behavior:'instant'});
      }
    }
    if (d.food) {
      const [i,j]=d.food.split('-').map(Number);
      config.slots[i]=j;update();
    }
  });
  function edit(el, commit) {
    const {key,sub}=el.dataset;
    if (sub!==undefined) config.subskills[Number(sub)]=el.value;
    else if (key) {
      let value=el.value;
      if (el.type==='checkbox') value=el.checked;
      else if (el.type==='number') {
        if (!value||!Number.isFinite(el.valueAsNumber)) {
          if (commit) el.value=config[key];
          return;
        }
        const n=Math.round(el.valueAsNumber/Number(el.step))*Number(el.step);
        value=Math.max(Number(el.min),Math.min(Number(el.max),n));
        if (!commit && value!==el.valueAsNumber) return;
        if (commit) el.value=value;
      }
      if (config[key]===value) return;
      settings.change(key,value);return;
    } else return;
    update();
  }
  root.addEventListener('input',e=>{if (e.target.type==='number') edit(e.target,false);});
  root.addEventListener('change',e=>edit(e.target,true));
  root.addEventListener('focusout',e=>{if(e.target.type==='number') edit(e.target,true);});
  window.openRating=changeForm;
  window.getRating=snapshot;
  window.detachRating=id=>{if(uid===id||id===undefined){uid=boundId=null;renderSave();}};
  let restored;
  try {restored=JSON.parse(localStorage.getItem(key));} catch {}
  // Migrate only the old working draft. Saved box members and squads retain
  // their exact values, as do manual settings made under the new defaults.
  const previous=byId.get(String(restored?.id));
  if(previous&&restored?.config&&typeof restored.config==='object'&&!restored.defaultsVersion){
    const old=engine.defaultConfig(previous),fresh=engine.ratingDefaults(previous);
    for(const field of ['bonus','energy','skillLevel']){
      if(restored.config[field]===old[field]||restored.config[field]==null)
        restored.config[field]=field==='skillLevel'?engine.skillCap(previous,restored.config.skillId):fresh[field];
    }
  }
  if (!changeForm(restored?.id,restored?.config)) changeForm('25');
})();

;
/* strength.js */
(() => {
'use strict';
function boot(){
 const root=document.getElementById('strength');
 if(!root)return;
 const by=s=>document.getElementById('sr-'+s);
 const dex=window.AtlasDex, engine=window.AtlasEval, art=window.AtlasArt||{}, foods=window.KitchenData?.foods||{};
 const {styles,islands}=window.AtlasStyles||{styles:[],islands:{}};
 if(!engine||!dex?.length){by('context').textContent='排行数据未加载，请刷新后重试。';return;}
 const entries=new Map(dex.map(p=>[String(p.id),p]));
 const esc=v=>String(v??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
 const formats=[0,1,2].map(d=>new Intl.NumberFormat('zh-CN',{minimumFractionDigits:d,maximumFractionDigits:d}));
 const fmt=(n,d=0)=>formats[d].format(n);
 const opt=(v,t)=>'<option value="'+esc(v)+'">'+esc(t)+'</option>';
 const pools=new Map(), hunts=new Map();
 for(const [key,island] of Object.entries(islands)){
   by('map').add(new Option(island.name,key));
   const seen=new Set();
   for(const [rank,threshold,indices] of island.levels)for(const i of indices){
     const id=String(styles[i][0]);
     if(seen.has(id))continue;
     seen.add(id);
     if(!pools.has(id))pools.set(id,[]);
     pools.get(id).push({key,rank,threshold,island:island.name});
   }
 }
 for(const p of dex){
   const routes=[], seen=new Set();
   for(let q=p;q&&!seen.has(q.id);q=entries.get(String(q.previous))){
     seen.add(q.id);
     const id=String(q.id).split('-')[0];
     for(const pool of pools.get(id)||[])if(q.maps.includes(+pool.key))routes.push({...pool,q});
   }
   hunts.set(p.id,routes.sort((a,b)=>a.q.friendship-b.q.friendship||a.threshold-b.threshold));
 }

 const axes={
   total:['总能量',0,''],berryEnergy:['树果能量',0,''],foodEnergy:['食材能量',0,''],skillEnergy:['技能能量',0,''],
   skillRate:['技能发动率',2,'%'],effectiveSkillRate:['含保底发动率',2,'%'],skills:['技能次数',2,'次'],
   foodRate:['食材概率',2,'%'],foodCount:['食材产量',1,'个'],berryCount:['树果数量',1,'颗'],helps:['帮忙次数',1,'次'],carry:['持有上限',0,'个']
 };
 const primary=['total','berryEnergy','foodEnergy','skillEnergy','skillRate','skills'];
 const keys=primary.concat(Object.keys(axes).filter(k=>!primary.includes(k)));
 const skillAxes=new Set(['skills','skillRate','effectiveSkillRate','skillEnergy']);
 const fixed=new Set(['skillRate','effectiveSkillRate','foodRate','carry']);
 const tabs=root.querySelectorAll('[data-axis]');
 let axis='total', input=window.getRating?.(), page=0, pinned=null, data=[], shown=[], focus=null, score, measure, label, digits, unit, top, target, boxMode, level, mode, counters;
 const size=8;
 const duration=()=>Number(input?.config?.hours)||24;
 const noProc=k=>duration()===3&&skillAxes.has(k);
 const durationName=()=>({3:'帮手哨 3 小时',24:'每日',168:'每周'})[duration()]||duration()+' 小时';
 const axisTitle=()=>label+(fixed.has(measure)?'':' · '+durationName());
 const rounded=(n,d)=>Number(n.toFixed(d));
 const axisValue=(n,k)=>fmt(rounded(n,axes[k][1]),axes[k][1])+axes[k][2];
 const cur=()=>input?.config||engine.defaultConfig(dex[0]);
 function options(open){
   by('options').hidden=!open;
   by('filter').setAttribute('aria-expanded',String(open));
 }
 function expanded(open){
   by('expand').setAttribute('aria-expanded',String(open));
   by('expand').textContent=open?'收起指标':'更多指标';
   tabs.forEach(b=>b.hidden=!open&&!primary.includes(b.dataset.axis)&&axis!==b.dataset.axis);
 }
 function setAxis(a){
   axis=a;
   expanded(!primary.includes(a)||by('expand').getAttribute('aria-expanded')==='true');
   tabs.forEach(b=>b.setAttribute('aria-pressed',String(b.dataset.axis===a)));
   const food=a==='foodCount',skill=skillAxes.has(a);
   by('criterion').firstElementChild.textContent=food?'目标食材':skill?'主技能':'属性';
   const list=food?Object.entries(foods):[...new Set(dex.map(p=>skill?p.skill:p.type))].filter(Boolean).sort((a,b)=>a.localeCompare(b,'zh')).map(x=>[x,x]);
   by('target').innerHTML=opt('',food?'全部食材':skill?'全部技能':'全部属性')+(food?opt('energy','食材总能量'):'')+list.map(([v,t])=>opt(v,t)).join('');
 }
 function figure(n){return fmt(rounded(n,digits),digits)+unit}
 function photo(p){
   const src=art.pokemon?.[p.id]||art.pokemon?.[String(p.id).split('-')[0]];
   return src?'<img loading="lazy" decoding="async" class="sr-photo" alt="" src="'+src+'">':'<span class="sr-photo">#'+esc(p.number)+'</span>';
 }
 function menu(r){
   const list=Object.entries(r.out.ingredients||{}).filter(([,n])=>n>0).sort((a,b)=>b[1]-a[1]);
   return list.map(([id,n])=>'<span title="'+esc(foods[id])+'">'+(art.food?.[id]?'<img loading="lazy" decoding="async" src="'+art.food[id]+'" alt="'+esc(foods[id])+'">':esc(foods[id]))+fmt(n,1)+'</span>').join('');
 }
 // Keep the reference population stable across sorts.
 // Individual choices stay on the focused species unless 'clone' is requested.
 function environment(lv,clone){
   const cfg=cur(),env={level:lv,hours:duration()};
   for(const k of ['camp','favorite','bonus','energy','sleepHours','checkHours','hb','map','favTypes','exFood','exBerry','skillBoost','pityMode',
     'direction','dragonCount','latiasActive',
     ...(clone?['subskills','nature','skillLevel','skillId','shiny','ribbon']:[])])if(cfg[k]!==undefined)env[k]=cfg[k];
   return env;
 }
 const cached=new Map();
 function population(lv,clone=false){
   const env=environment(lv,clone),key=JSON.stringify(env);
   if(cached.has(key))return cached.get(key);
   const members=new Map();
   for(const p of dex){
     const c={...engine.defaultConfig(p),...env};
     const combos=[1,30,60].map(l=>lv>=l?p.ingredients[l]?.length||1:1);
     const results=[];
     for(let i=0;i<combos[0];i++)for(let j=0;j<combos[1];j++)for(let k=0;k<combos[2];k++){
       const out=engine.evaluate(p,{...c,slots:[i,j,k]});
       if(out.valid)results.push(out);
     }
     if(results.length)members.set(p.id,results);
   }
   if(cached.size>=3)cached.delete(cached.keys().next().value);
   cached.set(key,members);
   return members;
 }
 function build(p,out,key,saved){
   if(!p||!out?.valid)return null;
   const n=score(out);
   return !Number.isFinite(n)?null:{p,c:out.config,key,saved,out,n,rounded:rounded(n,digits)};
 }
 function best(p,options){
   let winner=null;
   for(const out of options||[]){
     const r=build(p,out,p.id);
     if(r&&(!winner||r.n>winner.n||r.n===winner.n&&r.out.total>winner.out.total))winner=r;
   }
   return winner;
 }
 let dirty=true;
 const refresh=new MutationObserver(()=>{
   if(dirty&&!root.closest('[hidden]'))paint();
 });
 for(const panel of [root,root.closest('[data-atlas-view]')]){
   if(panel)refresh.observe(panel,{attributes:true,attributeFilter:['hidden']});
 }
 function paint(){
   if(root.closest('[hidden]')){dirty=true;return;}
   dirty=false;
   page=0;
   // A restored history entry from an older version may have no selected option.
   for(const k of ['mode','stage','level','role','map','target']){
     const field=by(k);
     if(field.selectedIndex<0&&field.options.length)field.selectedIndex=0;
   }
   mode=by('mode').value||'current';
   boxMode=mode==='box';
   const helpers=window.getAtlasHelpers?.()||[], owned=new Set(helpers.map(x=>String(x.id)));
   by('level').disabled=boxMode;
   by('not-owned').hidden=boxMode;
   const cfg=cur();
   level=Number(by('level').value||cfg.level);
   target=by('target').value;
   const selectedFood=axis==='foodCount'&&target&&target!=='energy';
   measure=axis==='foodCount'&&target==='energy'?'foodEnergy':axis;
   [label,digits,unit]=axes[measure];
   if(selectedFood)label=foods[target];
   score=out=>selectedFood?Number(out.ingredients?.[target]||0):out[measure];
   const stage=by('stage').value, role=by('role').value, map=by('map').value;
   const candidate=entries.get(String(input?.id));
   focus=candidate?build(candidate,engine.evaluate(candidate,{...cfg,level:boxMode?cfg.level:level}),'focus'):null;
   data=[];counters=null;
   const populationById=boxMode?null:population(level,mode==='clone');
   const source=boxMode?helpers.map(h=>[entries.get(String(h.id)),h]):dex.map(p=>[p,null]);
   for(const [p,h] of source){
     if(!p||stage==='last'&&p.next.length||stage==='first'&&p.previous)continue;
     if(role&&(role==='energy'?AtlasGraduation.kind(p)!=='energy':p.specialty!==role))continue;
     if(!boxMode&&by('missing').checked&&owned.has(String(p.id)))continue;
     const route=hunts.get(p.id)?.find(r=>!map||map===r.key);
     if(map&&!route)continue;
     const current=mode==='current'&&candidate?.id===p.id;
     const r=h?build(p,engine.evaluate(p,{...h.config,hours:duration()}),h.uid,h):current?focus:best(p,populationById.get(p.id));
     if(!r||selectedFood&&r.n<=0)continue;
     if(target&&axis!=='foodCount'&&(skillAxes.has(axis)?target!==p.skill&&target!==r.out.skillName:target!==p.type))continue;
     data.push({...r,key:current?p.id:r.key,current,route});
   }
   data.sort((a,b)=>b.n-a.n||b.out.total-a.out.total);
   data.forEach((r,i)=>r.rank=i&&r.rounded===data[i-1].rounded?data[i-1].rank:i+1);
   top=data[0]?.n||1;
   if(!data.some(r=>r.key===pinned))pinned=null;
   const condition=({current:'当前个体对比中性图鉴',base:'全部中性性格',clone:'统一评级配置'})[mode];
   const context=engine.maps?.[cfg.map]?.name||(cfg.favorite?'喜好树果':'普通树果');
   const subtitle=boxMode?'我的盒子 · 各自等级和环境':('Lv.'+level+(level>70?'（推算）':'')+' · '+condition+(cfg.map||cfg.favorite?' · '+context:'')+(cfg.bonus?' · 场地 +'+Number(cfg.bonus)+'%':''));
   const explanation=({skillRate:'每次有效帮忙的技能发动概率，未计保底。',effectiveSkillRate:'考虑保底机制后的长期平均发动率。',skillEnergy:'辅助效果未直接折算为能量。',skills:'已考虑收取间隔、蓄积上限与满包。',foodRate:'每次有效帮忙获得食材的概率。'})[measure];
   const filters=['role','stage','map','target'].filter(k=>by(k).selectedIndex>0).map(k=>by(k).selectedOptions[0].text);
   by('filter').textContent=filters.length?'筛选 '+filters.length:'筛选';
   by('context').textContent=[durationName(),subtitle,...filters].join(' · ')+(noProc(measure)?'。帮手哨不触发技能，全员并列。':duration()===3?'。帮手哨不触发技能。':explanation?'。'+explanation:'');
   by('status').textContent='';
   compare();
   search();
 }

 function summary(r,title){
   if(!r)return '';
   return '<div class="sr-card">'+photo(r.p)+'<div><small>'+esc(title)+' · Lv.'+Number(r.c.level)+'</small><strong>'+esc(r.saved?.name||r.p.name)+'</strong><b>'+figure(r.n)+'</b></div></div>';
 }
 function compare(){
   const pick=data.find(x=>x.key===pinned)||data[0];
   by('vs').hidden=!pick||noProc(measure);
   if(by('vs').hidden)return;
   const suggested=pick.route?pick:data.find(r=>r.route);
   const route=suggested?.route;
   const gap=focus?pick.rounded-focus.rounded:0;
   const present=data.find(r=>r.current);
   const rank=present?'榜内第 '+present.rank+' 名':'插入此榜第 '+(1+data.filter(r=>r.rounded>focus?.rounded).length)+' 名';
   const mid='<div class="sr-gap"><small>'+esc(axisTitle())+'</small><strong>'+(gap?('相差 '+figure(Math.abs(gap))):'持平')+'</strong><small>'+rank+'</small></div>';
   by('pair').innerHTML=summary(pick,(pinned!=null?'对照':'榜首')+' #'+pick.rank)+(focus?mid+summary(focus,'正在评级'):'<span class="sr-gap">评级对象缺少数据</span>');
   const fallback=!pick.route&&route;
   const title=fallback?'备选 #'+suggested.rank+' '+suggested.p.name:'捕捉建议';
   const hint=pick.route?route.q.sleep+' · '+Number(route.q.friendship)+' 友好点':pick.p.name+'暂无常驻睡姿';
   const location=route?route.island+' · '+route.rank+'起 · 捕捉'+route.q.name+(route.q.id!==suggested.p.id?'后进化':''):'';
   const detail=route?route.q.sleep+' · '+Number(route.q.friendship)+' 友好点 · '+fmt(route.threshold)+' 能量':'';
   by('tips').innerHTML='<span title="'+esc(detail)+'"><b>'+esc(title)+'</b> '+esc(hint)+(location?'<small>'+esc(location)+'</small>':'')+'</span><button type="button" id="sr-dex" aria-label="查看'+esc(route?.q.name||pick.p.name)+'的睡姿">查睡姿</button>';
   by('dex').onclick=()=>window.openAtlasDex?.(route?.q.id||pick.p.id);
 }
 function search(){
   page=0;
   const q=by('query').value.toLowerCase().trim().replace(/^#0*/,'');
   shown=q?data.filter(({p,out,saved})=>[p.id,p.name,p.english,p.traditional,p.number,p.number===390?'小火猴':p.number===778?'谜拟丘 迷拟q 迷拟丘':'',p.skill,out.skillName,p.fruit,saved?.name].join(' ').toLowerCase().includes(q)):data;
   by('count').textContent=axisTitle()+'　'+(q?shown.length+' / ':'')+data.length+' 只';
   by('empty').hidden=!!shown.length;
   by('empty').textContent=boxMode&&!window.getAtlasHelpers?.()?.length?'盒子里还没有宝可梦。先在评级区保存个体，再来比较。':'没有符合条件的宝可梦，请调整筛选条件。';
   by('paging').hidden=shown.length<=size;
   const total=Math.ceil(shown.length/size);
   by('page').innerHTML=Array.from({length:total},(_,i)=>opt(i,(i+1)+' / '+total)).join('');
   rows();
 }
 function describe(r){
   const {p,out}=r;
   if(measure==='foodCount'||measure==='foodEnergy'||measure==='foodRate')return menu(r)||'当前模式不采集食材';
   if(measure==='berryEnergy'||measure==='berryCount')return esc(p.fruit)+' · '+fmt(out.berryCount,1)+' 颗 · 能量 '+fmt(out.berryEnergy);
   if(skillAxes.has(measure))return esc(out.skillSummary)+' · '+(measure==='skills'?'发动率 '+fmt(out.skillRate,2)+'%':'预计 '+fmt(out.skills,2)+' 次');
   if(measure==='helps'||measure==='carry')return fmt(out.interval)+' 秒 / 次 · 持有 '+fmt(out.carry)+' 个';
   return '树果 '+fmt(out.berryEnergy)+' · 食材 '+fmt(out.foodEnergy)+' · 技能 '+fmt(out.skillEnergy||0);
 }
 function rows(){
   by('page').value=page;
   by('prev').disabled=page===0;
   by('next').disabled=(page+1)*size>=shown.length;
   const side=by('side').getAttribute('aria-pressed')==='true';
   by('rows').hidden=side;
   by('board').hidden=!side||!shown.length;
   if(side){
     by('rows').replaceChildren();
     board();
     return;
   }
   by('sheet').replaceChildren();
   by('rows').innerHTML=shown.slice(page*size,(page+1)*size).map((r,i)=>{
     const {p,saved}=r;
     return '<div class="sr-row'+(r.current?' sr-current':'')+'" data-position="'+i+'" data-place="'+r.rank+'" data-pokemon="'+esc(p.id)+'"><span class="'+(noProc(measure)?'sr-tie':'sr-rank')+'">'+(noProc(measure)?'并列':r.rank)+'</span>'+photo(p)+
       '<div class="sr-who"><strong>'+esc(saved?.name||p.name)+'</strong><small>'+(r.current?'<b>评级中</b> ':esc(saved?.name&&saved.name!==p.name?p.name+' · ':''))+esc(p.specialty)+' · '+esc(p.type)+' · Lv.'+Number(r.c.level)+'</small></div>'+
       '<div class="sr-stat"><strong>'+figure(r.n)+'</strong><span class="sr-lane"><i style="width:'+Math.max(0,100*r.n/top)+'%"></i></span><small>'+describe(r)+'</small></div>'+
       '<div class="sr-actions"><button type="button" data-action="pin" aria-pressed="'+(pinned===r.key)+'" aria-label="对照'+esc(p.name)+'">'+(pinned===r.key?'取消':'对照')+'</button><button type="button" data-action="rate" aria-label="评级'+esc(p.name)+'">评级</button><button type="button" data-action="team" aria-label="加入队伍 '+esc(p.name)+'">入队</button></div></div>';
   }).join('');
 }
 // For the comparison sheet, rank each strength independently over the same
 // eligible set. Each column uses its own best recipe-independent combination.
 function comparisonScores(){
   const peers=boxMode?null:population(level,mode==='clone');
   const stats=new Map(data.map(r=>[r.key,{}]));
   for(const k of keys){
     const d=axes[k][1];
     const values=data.map(r=>{
       const all=r.current||r.saved?[r.out]:peers.get(r.p.id);
       const v=Math.max(...all.map(o=>o[k]));
       return {key:r.key,n:rounded(v,d)};
     }).sort((a,b)=>b.n-a.n);
     let rank=0;
     values.forEach(({key,n},i)=>{
       if(!i||n!==values[i-1].n)rank=i+1;
       stats.get(key)[k]={n,rank};
     });
   }
   return stats;
 }
 function board(){
   if(!shown.length){by('sheet').replaceChildren();return;}
   if(!counters)counters=comparisonScores();
   const food=measure==='foodCount'&&target;
   const columns=[measure,...['total','skillRate','foodEnergy','berryEnergy','skillEnergy','skills','foodRate','foodCount','helps','berryCount','effectiveSkillRate','carry'].filter(k=>k!==measure)];
   const header=columns.map((k,i)=>'<th scope="col"'+(i?'':' aria-sort="descending"')+'><button type="button" data-order="'+k+'"'+(i?'':' aria-pressed="true"')+'>'+esc(!i&&food?label:axes[k][0])+'</button></th>').join('');
   const body=shown.slice(page*size,(page+1)*size).map((r,i)=>{
     const name=r.saved?.name||r.p.name;
     const who='<button type="button" data-action="pin" aria-pressed="'+(pinned===r.key)+'" aria-label="对照'+esc(name)+'">'+photo(r.p)+'<span>'+esc(name)+'</span></button>';
     const values=columns.map((k,j)=>{
       const v=j?counters.get(r.key)[k]:{rank:r.rank,n:r.rounded};
       return '<td data-metric="'+k+'"><strong>'+axisValue(v.n,k)+'</strong><small>'+(noProc(k)?'全员并列':'第 '+v.rank+' 名')+'</small></td>';
     }).join('');
     const actions='<button type="button" data-action="rate">评级</button><button type="button" data-action="team">入队</button>';
     return '<tr data-position="'+i+'" data-place="'+r.rank+'" data-pokemon="'+esc(r.p.id)+'"'+(r.current?' class="sr-current"':'')+'><th scope="row">'+who+'</th>'+values+'<td class="sr-ops">'+actions+'</td></tr>';
   }).join('');
   by('sheet').innerHTML='<thead><tr><th scope="col">宝可梦</th>'+header+'<th scope="col">操作</th></tr></thead><tbody>'+body+'</tbody>';
   by('board-help').textContent=(target?'切换排序会清除右侧的单项筛选。':'')+'每项下方是对应名次。图鉴各项分别优选食材，参榜个体和盒中伙伴保留自身配置。横向滑动查看更多指标，点名称对照。';
 }
 function move(next){
   page=Math.max(0,Math.min(next,Math.ceil(shown.length/size)-1));
   rows();
   by('toolbar').scrollIntoView({block:'start'});
 }
 by('rows').onclick=by('sheet').onclick=e=>{
   const header=e.target.closest('[data-order]');
   if(header){
     if(measure!==header.dataset.order){
       setAxis(header.dataset.order);paint();by('scroll').scrollLeft=0;
     }
     return;
   }
   const b=e.target.closest('[data-action]');
   if(!b)return;
   const r=shown[page*size+Number(b.closest('[data-position]').dataset.position)];
   if(!r)return;
   if(b.dataset.action==='rate'){
     if(r.current&&r.c.level===input.config.level)document.querySelector('#lab-nav [href="#rating"]')?.click();
     else window.visitRating(r.p.id,r.saved?.config||r.c,r.saved?.uid);
     return;
   }
   if(b.dataset.action==='team'){
     const ok=window.addTeamMember?.(r.p.id,r.saved?.config||r.c,r.saved?.uid);
     by('status').textContent=ok?'已将'+(r.saved?.name||r.p.name)+'加入队伍。':'';
     if(ok){b.textContent='已入队';setTimeout(()=>{b.textContent='入队'},1800);}
     return;
   }
   pinned=pinned===r.key?null:r.key;
   compare();rows();by('vs').scrollIntoView({block:'nearest'});
 };
 function reset(sorting='total'){
   root.querySelectorAll('.sr-filters select').forEach(s=>s.selectedIndex=0);
   by('query').value='';by('missing').checked=false;pinned=null;
   by('side').setAttribute('aria-pressed','false');
   options(false);setAxis(sorting);expanded(!primary.includes(sorting));paint();
 }
 by('filter').onclick=()=>options(by('options').hidden);
 by('expand').onclick=()=>expanded(by('expand').getAttribute('aria-expanded')!=='true');
 by('side').onclick=()=>{
   by('side').setAttribute('aria-pressed',String(by('side').getAttribute('aria-pressed')!=='true'));
   rows();by('scroll').scrollLeft=0;
 };
 tabs.forEach(b=>b.onclick=()=>{if(axis!==b.dataset.axis){setAxis(b.dataset.axis);paint();by('scroll').scrollLeft=0;}if(axis==='foodCount')options(true);});
 root.querySelector('.sr-filters').onchange=e=>{
   if(e.target===by('mode')){by('stage').value='all';pinned=null;}
   paint();
 };
 by('missing').onchange=paint;
 by('query').oninput=search;
 by('page').onchange=e=>move(Number(e.target.value));
 by('prev').onclick=()=>move(page-1);
 by('next').onclick=()=>move(page+1);
 by('reset').onclick=()=>reset();
 document.addEventListener('atlas:rating',e=>{
   input=e.detail;
   
   paint();
 });
 document.addEventListener('atlas:box',paint);
 setAxis('total');paint();
}
if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',boot);else boot();
})();

;
/* screening.js */
(() => {
  const by=id=>document.getElementById(id), catalog=new Map(ENCOUNTER_CATALOG.map(x=>[String(x.id),x]));
  const dex=new Map(AtlasDex.map(x=>[String(x.id),x])), engine=AtlasEval;
  const fmt=(n,d=0)=>n.toLocaleString('zh-CN',{maximumFractionDigits:d});
  const panel=document.createElement('div');
  panel.className='ls-panel';
  panel.innerHTML='<div class="ls-links"><button type="button" id="ls-toggle" aria-expanded="false" aria-controls="ls-body">值得继续抓吗？ <span>⌄</span></button><button type="button" id="ls-compare">同种排名</button><button id="ls-team" type="button">加入队伍</button></div>'+
   '<div id="ls-body" hidden><h4>下一只超过当前个体的机会</h4><div class="ls-settings"><label>产出目标<select id="ls-goal"><option value="0">优于当前</option><option value="5">至少高 5%</option><option value="10">至少高 10%</option><option value="20">至少高 20%</option><option value="30">至少高 30%</option></select></label><label><input id="ls-bonus" type="checkbox">须有帮手奖励</label></div>'+
   '<div id="ls-result" role="status"></div><p id="ls-explain"></p>'+
   '<div id="ls-hunt"><h4>去哪里遇到它</h4><div class="ls-settings"><label>卡比兽能量<input id="ls-energy" inputmode="numeric" type="text"></label><button type="button" id="ls-sync">沿用单晚速查</button></div><p id="ls-hint"></p><div id="ls-pools"></div></div><p id="ls-nodata"></p></div>';
  let state=getRating(),p,entry;
  const toggle=byPanel('toggle'),body=byPanel('body'),energy=byPanel('energy');
  function byPanel(id){return panel.querySelector('#ls-'+id)}
  function sync(){
    energy.value=by('finder-strength').value;
    renderMap();
  }
  function renderMap(){
    if(!entry)return;
    const pools=byPanel('pools'),hint=byPanel('hint');
    pools.replaceChildren();
    const text=energy.value.replace(/[,， ]/g,'');
    const n=Number(text),first=entry.series[0].rows;
    if(!/^\d+$/.test(text)||n>first.at(-1)[0]){
      hint.textContent='请填写 0 至 '+fmt(first.at(-1)[0])+' 的整数能量。';return;
    }
    const best=entry.series.map(({island,rows,simulated})=>{
      const row=rows.reduce((a,b)=>Math.abs(a[0]-n)<=Math.abs(b[0]-n)?a:b);
      return {island,row,simulated};
    }).sort((a,b)=>b.row[1]-a.row[1]);
    hint.textContent=entry.name+' · '+entry.sleep+' · 睡眠 100 分，按最近采样点显示单晚相遇概率。';
    for(const {island,row,simulated} of best){
      const bar=document.createElement('div');
      bar.className='ls-island';
      const title=document.createElement('span'),value=document.createElement('strong'),mark=document.createElement('small'),track=document.createElement('i');
      title.textContent=island;value.textContent=row[1].toFixed(2)+'%';mark.textContent=(simulated?'模拟':'原表')+' · '+fmt(row[0]);
      track.style.setProperty('--chance',row[1]+'%');
      bar.append(title,mark,value,track);pools.append(bar);
    }
  }
  function renderTarget(){
    const higher=Number(byPanel('goal').value),hb=byPanel('bonus').checked;
    const r=engine.screening(p,state.config,higher,hb);
    if(!r)return;
    const goal=byPanel('goal');
    for(const o of goal.options)o.disabled=o.value!=='0'&&!r.relativeAvailable;
    if(!r.relativeAvailable)goal.value='0';
    const msg=byPanel('result'),note=byPanel('explain');
    const val=document.createElement('b');val.textContent=r.probability>0&&r.probability<0.0001?'<0.01%':(100*r.probability).toFixed(2)+'%';
    msg.replaceChildren(val,'　'+fmt(r.count)+' / '+fmt(r.samples)+' 组符合');
    note.textContent=(r.relativeAvailable?'':'当前值为 0，无法按百分比提升，只比较是否更高。')+'同种、同食材组合与同等培养条件下，'+r.label+(higher&&r.relativeAvailable?'至少达到 ':'超过 ')+fmt(r.threshold,2)+(hb?' 且已解锁帮手奖励':'')+'。概率按金蓝白技能的抽取权重估算，不含遇见、捕获或抽到指定食材的概率。';
  }
  function update(){
    p=dex.get(state.id);
    entry=catalog.get(state.id.split('-')[0]);
    const dest=document.querySelector('#rt-results .rt-verdict');
    if(!dest)return;
    dest.append(panel);
    if(body.hidden)return;
    byPanel('hunt').hidden=!entry;
    byPanel('nodata').hidden=!!entry;
    byPanel('nodata').textContent=entry?'':'该形态没有常规岛屿相遇表。';
    renderTarget();renderMap();
  }
  toggle.onclick=()=>{
    body.hidden=!body.hidden;
    toggle.setAttribute('aria-expanded',String(!body.hidden));
    if(!energy.value)energy.value=by('finder-strength').value;
    update();
  };
  byPanel('goal').onchange=byPanel('bonus').onchange=renderTarget;
  energy.oninput=renderMap;
  energy.onblur=()=>{const v=energy.value.replace(/[,， ]/g,'');if(/^\d+$/.test(v)&&Number.isSafeInteger(+v))energy.value=fmt(+v)};
  byPanel('sync').onclick=sync;
  byPanel('team').onclick=()=>window.addTeamMember(state.id,state.config);
  byPanel('compare').onclick=()=>by('sr-matrix')?.scrollIntoView({block:'start'});
  document.addEventListener('atlas:rating',event=>{state=event.detail;update()});
  update();
})();

;
/* team-meals.js */
(() => {
 'use strict';
 const {foods,recipes}=KitchenData,raw=AtlasEval.foodBase, keys=Object.keys(foods), menu=new Map(recipes.map(r=>[r.id,r]));
 const bonuses=[0,0,2,4,6,8,9,11,13,16,18,19,21,23,24,26,28,30,31,33,35,37,40,42,45,47,50,52,55,58,61,64,67,70,74,77,81,84,88,92,96,100,104,108,113,117,122,127,132,137,142,148,153,159,165,171,177,183,190,197,203,209,215,221,227,234,239,243,248,252,258];
 const times=['早','午','晚'],days=['一','二','三','四','五','六','日'];
 const bound=(x,a,b,f)=>Number.isFinite(+x)?Math.max(a,Math.min(+x,b)):f;
 const num=(x,a,b,f)=>Math.round(bound(x,a,b,f));
 const modeLabels={normal:'只用现有食材',always:'缺口另行补齐',full:'补食材至满锅',fill:'只放散装食材',skip:'不计算料理'};
 function normalize(c={}){
   return {cap:num(c.cap,1,999,69),bottomless:!!c.bottomless,level:num(c.level,1,70,30),mode:Object.hasOwn(modeLabels,c.mode)?c.mode:'normal',type:num(c.type,0,3,1),potMult:bound(c.potMult,.1,5,1),mult:bound(c.mult,.1,5,1),extra:bound(c.extra,0,70,0),baseRate:bound(c.baseRate,0,100,10),sunRate:bound(c.sunRate,0,100,30),fill:!!c.fill,
     levels:Object.fromEntries(recipes.filter(r=>+c.levels?.[r.id]>0).map(r=>[r.id,num(c.levels[r.id],1,70,1)])),
     inventory:Object.fromEntries(keys.map(k=>[k,num(c.inventory?.[k],0,99999,0)])),
     choices:Array.from({length:21},(_,i)=>{const id=+c.choices?.[i];return menu.has(id)||id===-1?id:0})};
 }
 function plan(data,s,c,limit=14){
   const rows=recipes.filter(r=>!c.type||r.type===c.type), t=data.totals;
   // Event applies to permanent capacity. Sunday doubles that, then add
   // the mean skill bonus per meal; Good Camp multiplies the entire pot.
   // https://wiki.pokesleep.com/en/pot
   const cap=i=>c.bottomless?1e6:Math.round((Math.round(c.cap*c.potMult)*(i>=18?2:1)+t.pot/3)*(s.camp?1.5:1));
   const room=keys.map(k=>(t.ingredients[k]||0)/3),stock=keys.map(k=>c.inventory[k]);
   const area=1+s.bonus/100;
   const energy=r=>Math.round(r.energy*(1+bonuses[c.levels[r.id]||c.level]/100));
   const affordable=(r,bag,reserve)=>r.ingredients.every(([k,n])=>bag[k-1]+1e-8>=n+(reserve?.[k-1]||0));
   const add=bag=>bag.map((n,i)=>n+room[i]);
   const unlimited=c.mode==='always'||c.mode==='full';
   const population=rows.map(r=>({...r,base:energy(r)})).sort((a,b)=>b.base-a.base);
   const coverage=population.map(r=>{
     const missing=r.ingredients.map(([k,n])=>[k,Math.max(0,n*21-Math.floor(c.inventory[k]+(t.ingredients[k]||0)*7+1e-8))]).filter(([,n])=>n);
     const servings=Math.min(cap(0)>=r.size?21:cap(18)>=r.size?3:0,...r.ingredients.map(([k,n])=>Math.floor((c.inventory[k]+7*(t.ingredients[k]||0)+1e-8)/n)));
     return {...r,missing,servings};
   }).sort((a,b)=>b.servings-a.servings||b.base-a.base);
   // A future locked recipe takes precedence over all automatic picks.
   // Process locks chronologically so an impossible one never ties up stock.
   // The reverse pass subtracts production between consecutive meals.
   function reservations(ids){
     const need=Array.from({length:21},()=>keys.map(()=>0));
     for(let i=19;i>=0;i--){
       const req=need[i+1].slice();
       for(const [k,n]of menu.get(ids[i+1])?.ingredients||[])req[k-1]+=n;
       need[i]=req.map((q,j)=>Math.max(0,q-room[j]));
     }
     return need;
   }
   const disabled=c.mode==='skip'||c.mode==='fill';
   let available=stock.slice();
   const locks=c.choices.map((id,i)=>{
     available=add(available);
     const r=menu.get(id);
     if(disabled||!r||(c.type&&r.type!==c.type)||r.size>cap(i)||(!unlimited&&!affordable(r,available)))return 0;
     for(const [k,n] of r.ingredients)available[k-1]-=n;
     return id;
   });
   const future=reservations(locks);
   // Deterministic beam search. Preserve a no-meal branch to save food for the next slot.
   let beam=[{bag:stock,score:0,m:[]}];
   for(let i=0;i<21;i++){
     const opts=[], seen=new Map();
     const override=c.choices[i];
     const locked=locks[i]?population.find(r=>r.id===locks[i]):null;
     const pool=locked?[locked]:override!==0||disabled?[]:population;
     for(const state of beam){
       const bag=add(state.bag);
       function push(r){
         const next=bag.slice();
         if(r)for(const [k,n] of r.ingredients)next[k-1]-=n;
         const score=state.score+(r?.base||0)*(i<18?1+c.baseRate*.01:1+c.sunRate*.02);
         const tag=next.map(v=>Math.round(v)).join(',');
         if((seen.get(tag)??-1)>=score)return;
         seen.set(tag,score);
         opts.push({bag:next,score,m:[...state.m,r?.id||0],tag});
       }
       let valid=false;
       for(const r of pool)if(r.size<=cap(i)&&(unlimited||affordable(r,bag,future[i]))){
         push(r);valid=true;
         if(unlimited)break;
       }
       if(!valid||!locked&&!unlimited)push(null);
     }
     beam=opts.filter(x=>seen.get(x.tag)===x.score).sort((a,b)=>b.score-a.score).slice(0,limit);
   }
   const ids=beam[0].m, used=keys.map(()=>0),needs=reservations(ids);
   const sorted=keys.slice().sort((a,b)=>raw[b]-raw[a]);
   let bag=stock.slice(),mean=0,base=0,rawSpent=0,mealCount=0,extraStock=0;
   const slots=[],short=keys.map(()=>0);
   let states=new Map([[c.extra,1]]);
   for(let i=0;i<21;i++){
     const r=menu.get(ids[i]);bag=add(bag);
     let filler=0,spare=cap(i)-(r?.size||0),filled=0,spent=0;
     const missing=[],items=[];
     for(const [k,n]of r?.ingredients||[]){
       const deficit=Math.max(0,n-Math.floor(bag[k-1]+1e-8));
       if(deficit){missing.push([k,deficit]);short[k-1]+=deficit;bag[k-1]+=deficit}
       used[k-1]+=n;bag[k-1]-=n;spent+=n*raw[k];items.push([k,n]);
     }
     if((c.mode==='fill'||c.mode==='full'||c.fill&&c.mode==='normal')&&c.choices[i]!==-1&&(c.choices[i]===0||r||c.mode==='fill')){
       for(const k of sorted){
         const n=Math.max(0,Math.min(spare,Math.floor(bag[k-1]-needs[i][k-1]+1e-8)));
         if(!n)continue;
         bag[k-1]-=n;used[k-1]+=n;filled+=n;spare-=n;filler+=n*raw[k];items.push([k,n]);
       }
       if(spare>0&&c.mode==='full'&&!c.bottomless){
         // External filler is explicitly itemized as apples.
         short[4]+=spare;missing.push([5,spare]);extraStock+=spare;items.push([5,spare]);used[4]+=spare;filler+=raw[5]*spare;filled+=spare;
       }
     }
     const plain=Math.floor(((r?energy(r):0)+filler)*area*c.mult+1e-8), rate=i>=18?c.sunRate:c.baseRate, mult=i>=18?3:2;
     let chance=0,next=new Map();
     for(const [prev,prob]of states){
       const bonus=Math.min(70,prev+t.crit/3);
       const hit=plain?Math.min(1,(rate+bonus)/100):0;
       chance+=prob*hit;
       next.set(bonus,(next.get(bonus)||0)+prob*(1-hit));
       if(hit>0)next.set(0,(next.get(0)||0)+prob*hit);
     }
     states=next;
     const expected=plain*(1+chance*(mult-1));
     mean+=expected;base+=plain;rawSpent+=spent+filler;
     if(plain)mealCount++;
     const selected=menu.get(c.choices[i]);
     const reason=selected&&!r?(disabled?'当前模式不使用食谱':c.type&&selected.type!==c.type?'非本周类别':selected.size>cap(i)?'锅容量不足':'食材不足'):'';
     slots.push({i,r,items,missing,plain,chance,expected,mult,rate,filled,reason,capacity:cap(i),title:'周'+days[Math.floor(i/3)]+' · '+times[i%3]});
   }
   return {slots,coverage,mean,base,mealCount,used,short,extraStock,left:bag,room,stock,rawSpent,cap,area};
 }
 function distribution(plan,t,start=0){
   let seed=618027;const rand=()=>{seed^=seed<<13;seed^=seed>>>17;seed^=seed<<5;return(seed>>>0)/4294967296};
   const samples=new Float64Array(4096);
   for(let i=0;i<samples.length;i++){
     let bonus=start;
     for(const slot of plan.slots){
       bonus=Math.min(70,bonus+t.crit/3);
       if(!slot.plain)continue;
       const success=rand()*100<slot.rate+bonus;
       samples[i]+=slot.plain*(success?slot.mult:1);
       if(success)bonus=0;
     }
   }
   return samples.sort();
 }
 window.TeamMeals={plan,normalize,bonuses,modeLabels,distribution,menu,keys,days,times};
})();

;
/* team-engine.js */
// Expected production model, from wake through the next morning. Inputs are never mutated.
// Reference tables: https://wiki.pokesleep.com/en/energy, /en/main-skills, /en/skill-expectation,
// https://wikiwiki.jp/poke_sleep/メインスキル and the in-game skill descriptions.
// Additional activations are counted at collection, not on each individual help.
(() => {
  'use strict';
  const E=window.AtlasEval, dex=new Map(window.AtlasDex.map(p=>[String(p.id),p]));
  const clamp=(v,a,b,d)=>v!==null&&v!==''&&Number.isFinite(+v)?Math.max(a,Math.min(b,+v)):d;
  const perHour=3600, day=86400;
  const keys=['total','berryCount','berryEnergy','foodCount','foodEnergy','skills','skillEnergy','shards','pot','crit',
    'helps','normalHelps','overflowHelps','extraHelps','healing','activeHours','candy','juice','indirect','berryHelps','foodHelps','eventBerries','eventBerryEnergy','skillFoodCount','skillBerryCount','bonusSkills'];
  const zero=Object.fromEntries(keys.map(k=>[k,0]));
  const stats=()=>({...zero,ingredients:{},berries:{},berryEnergies:{},interval:0});
  const add=(obj,key,n)=>{obj[key]=(obj[key]||0)+n};
  function sum(list){
    const r=stats();
    for(const row of list){
      for(const k of keys)r[k]+=row[k];
      for(const k in row.ingredients)add(r.ingredients,k,row.ingredients[k]);
      for(const k in row.berries)add(r.berries,k,row.berries[k]);
      for(const k in row.berryEnergies)add(r.berryEnergies,k,row.berryEnergies[k]);
    }
    r.interval=r.helps>0?r.activeHours*perHour/r.helps:0;
    return r;
  }
  const factor=e=>e>80?.45:e>60?.52:e>40?.58:e>0?.66:1;
  const meal=e=>Math.max(1,9-Math.floor(Math.max(0,e-1)/10));
  const berryGain=(h,zone)=>h.v.unitBerry*(h.p.type==='超能力'?1+zone:1);
  // Successful help rolls accumulate until one (two on Skill/All) is stored.
  // A fractional attempt is the weighted mixture of adjacent integer counts.
  function stock(h,n=h.rolls){
    const r=h.rate;
    if(n<=0||r<=0)return [0,0];
    if(r>=1)return [Math.min(n,1),Math.min(n,h.v.stock)];
    const k=Math.floor(n),f=n-k,q=1-r,z=Math.pow(q,k),one=1-z*(1-r*f);
    const exactlyOne=z*r*(k/q*(1-f*r)+f);
    return [one,h.v.stock===1?one:Math.max(one,2*one-exactlyOne)];
  }
  // Each entry contains own berries/berries per teammate for 1...5 different species.
  const lunarOwn=[[5,7,9,12,14],[9,12,15,16,19],[13,17,18,20,24],[17,19,25,28,29],[21,24,27,28,30],[25,29,30,31,32]];
  const lunarOthers=[[1,1,1,1,2],[1,1,1,2,3],[1,1,2,3,4],[1,2,2,3,5],[1,2,3,5,7],[1,2,4,6,9]];
  const meteorOwn=[[12,14,18,18,20],[21,24,29,30,33],[29,29,35,37,41],[38,39,42,45,50],[43,44,48,52,57],[48,50,55,60,65]];
  const meteorOthers=[[1,1,1,2,2],[1,1,1,2,2],[1,2,2,3,3],[1,2,3,4,4],[2,3,4,5,5],[3,4,5,6,6]];
  const boosts=[[2,2,3,4,6],[3,3,4,5,7],[3,3,5,6,8],[4,4,6,7,9],[4,5,7,8,10],[5,6,8,9,11]];
  const burst=[11,14,21,24,27,30], burstOthers=[1,2,2,3,4,5];
  const rollPool=['能量填充S(X)','能量填充S(X~Y)','能量填充M','蓄力（能量填充S）','树果遽增','波导弹（梦之碎片获取S）','帮手支援S',
    '食材获取S','健美（料理辅助S）','超幸运（食材精选S）','怪力钳（食材精选S）','礼物（食材获取S）','正电（食材获取S）',
    '活力疗愈S','蹭蹭脸颊（活力疗愈S）','活力填充S','活力全体疗愈S','月光（活力填充S）','树果汁（活力全体疗愈S）',
    '料理强化S','料理成功S','负电（料理强化S）','梦之碎片获取S(X)','梦之碎片获取S(X~Y)','帮手加速（属性）','新月祈祷（活力全体疗愈S）','魔法火焰（料理跃进S）','帮手照应S'];
  const typeIndex=(party,t)=>Math.max(0,new Set(party.filter(h=>h.p.type===t).map(h=>h.p.number)).size-1);
  function food(s,id,n,area,skill=false){
    if(!n)return;
    const power=n*E.foodBase[id]*area;
    add(s.ingredients,id,n);
    s.foodCount+=n;s.foodEnergy+=power;s.total+=power;
    if(skill){s.indirect+=power;s.skillFoodCount+=n}
  }
  function berry(s,h,n,zone,skill=false){
    if(!n)return;
    const power=n*berryGain(h,zone);
    add(s.berries,h.p.fruit,n);add(s.berryEnergies,h.p.fruit,power);s.berryCount+=n;s.berryEnergy+=power;s.total+=power;
    if(skill){s.indirect+=power;s.skillBerryCount+=n}
  }
  function production(h,n,overflow,zone,extra=false){
    const s=h.out;
    if(extra)s.extraHelps+=n;
    else{s.normalHelps+=n;s.overflowHelps+=overflow;s.helps+=n+overflow}
    const foodRolls=n*h.v.foodRate/100,berryRolls=n+overflow-foodRolls;
    s.berryHelps+=berryRolls;s.foodHelps+=foodRolls;
    berry(s,h,berryRolls*h.qty,zone,extra);
    if(h.eventBerry){
      const ev=berryRolls*h.eventBerry;
      s.eventBerries+=ev;s.eventBerryEnergy+=ev*berryGain(h,zone);
    }
    for(const [id,count] of h.foods)food(s,id,count*foodRolls/h.foods.length,h.area,extra);
  }
  function prepare(row,index,opts,env){
    const p=dex.get(String(row?.id));
    if(!p)throw new RangeError('未知宝可梦编号 '+row?.id);
    const c={...row.config,...env,fullBag:false,hours:24,energy:0,hb:0};
    const v=E.evaluate(p,c);
    if(!v.valid)throw new RangeError('缺少基础数据 '+p.name);
    const nature=E.natures.find(n=>n.id===v.config.nature);
    const foods=E.foodLevels.filter(lv=>v.config.level>=lv).map((lv,i)=>{
      const [id,count]=p.ingredients[lv][v.config.slots[i]];
      return [id,count+v.foodExtra+clamp(opts.foodBonus,0,10,0)];
    });
    const eventBerry=clamp(opts.berryBonus,0,10,0),qty=v.berryQty+eventBerry;
    const mean=qty+(foods.reduce((a,b)=>a+b[1],0)/foods.length-qty)*v.foodRate/100;
    const startEnergy=clamp(opts.vitality&&opts.dynamicEnergy===false?null:row.startEnergy,0,150,clamp(opts.startEnergy,0,150,100));
    const publicConfig={...v.config,energy:startEnergy};
    const modes=['normal','full','infinite'];
    const inventory=modes.includes(row.inventory)?row.inventory:modes.includes(opts.inventory)?opts.inventory:'normal';
    const result={id:p.id,p,index,inventory,name:row.name||p.name,uid:row.uid,config:publicConfig,skillName:v.skillName,
      active:v.active,carry:v.carry,stock:v.stock,skillRate:v.skillRate,effectiveSkillRate:v.effectiveSkillRate,foodRate:v.foodRate,
      skillLevel:v.skillLevel,unitBerry:v.unitBerry,berryQty:qty,startEnergy,wakeReady:0,awake:stats(),asleep:stats(),hourly:[]};
    return {p,index,v,c,result,foods,qty,mean,eventBerry,room:v.carry/mean,rate:v.effectiveSkillRate/100,
      clock:600,interval:v.interval,energy:startEnergy,area:1+v.config.bonus/100,rolls:0,pending:0,
      healing:nature.up==='V'?1.2:nature.down==='V'?.88:1,inUse:false,energyDelta:0,energyArea:0,multArea:0};
  }
  const bonusNames={hb:'helperBonus',energy:'energy',dream:'dream',expR:'expR',expSleep:'expSleep'};
  function activeBonuses(party){
    return Object.fromEntries(Object.entries(bonusNames).map(([k,id])=>[k,party.filter(h=>h.v.active.includes(id)).length]));
  }
  function buildSchedule(opts,helpers,warn){
    const rows=Array.isArray(opts.sessions)&&opts.sessions.length?opts.sessions:[{start:0,end:24,indices:helpers.map(h=>h.index)}];
    const slots=rows.map(r=>({
      from:Math.round(clamp(r.start,0,24,0)*perHour),to:Math.round(clamp(r.end,0,24,24)*perHour),
      indices:[...new Set((Array.isArray(r.indices)?r.indices:[]).map(Number).filter(k=>helpers[k]))]
    })).filter(r=>r.from<r.to).sort((a,b)=>a.from-b.from);
    const edges=[...new Set([0,day,...slots.flatMap(r=>[r.from,r.to])])].sort((a,b)=>a-b);
    const spans=[];
    for(let i=0;i<edges.length-1;i++){
      const from=edges[i],to=edges[i+1],active=slots.filter(r=>r.from<=from&&r.to>=to);
      if(active.length>1)warn.add('有时段重叠，重叠时间按起点靠后的时段计算。');
      const ids=active.at(-1)?.indices||[];
      if(ids.length>5)warn.add('同一时段最多使用前 5 名成员。');
      if(!ids.length&&helpers.length)warn.add('空白时段未计入任何产出。');
      const party=ids.slice(0,5).map(i=>helpers[i]),last=spans.at(-1);
      if(last&&last.party.length===party.length&&last.party.every(h=>party.includes(h)))last.to=to;
      else spans.push({from,to,party,bonuses:activeBonuses(party)});
    }
    return spans;
  }

  const randomFoods=E.foodBase.map((_,i)=>i).slice(1);
  const complementary=name=>/^(正电|负电)/.test(name);
  // Resource totals and fast-mode approximations. dayModel resolves actual targets.
  // Triggered extra helps never emit skill rolls or consume normal bag capacity.
  const excludedFromCopy=new Set(['梦魇（能量填充M）','治愈波动（活力疗愈S）','流星群（树果遽增）','精神击破（树果领域）']);
  function effect(h,party,ctx,name,times,level,allowBonus=true,source=h){
    if(times<=0)return;
    const s=h.out, pick=a=>a[Math.min(level,a.length)-1];
    const resource=E.resource[name]?pick(E.resource[name][1]):0;
    const direct=E.strength[name]?pick(E.strength[name])*times*h.area:0;
    s.skillEnergy+=direct;s.total+=direct;
    if(name.includes('梦之碎片'))s.shards+=resource*times;
    function heal(target,amount){
      if(ctx.traced&&ctx.dynamic)return;
      const gain=amount*target.healing*times;
      s.healing+=gain;
      if(!ctx.traced&&ctx.dynamic&&gain>0)target.energyDelta+=gain;
    }
    function randomHeal(amount){
      if(ctx.traced&&ctx.dynamic)return;
      // energy is the snapshot at the start of this batch. Tiny differences
      // from summing earlier expected effects should not break a lowest-energy tie.
      const lo=Math.min(...party.map(t=>t.energy));
      const lowest=t=>ctx.dynamic?t.energy-lo<=1e-9:t.energy===lo;
      const ties=party.filter(lowest).length;
      for(const t of party)heal(t,amount*.5*(1/party.length+(lowest(t)?1/ties:0)));
    }
    function ingredients(ids,count){
      for(const id of ids)food(s,id,times*count/ids.length,h.area,true);
    }
    function burstFor(own,others){
      for(const t of party)berry(s,t,times*(h===t?own:others),ctx.batchZone,true);
    }
    function giveRolls(rolls){
      if(!allowBonus||ctx.traced&&ctx.dynamic)return;
      for(const t of party){
        const chance=1-Math.pow(1-t.v.skillRate/100,rolls);
        t.pending=1-(1-t.pending)*Math.pow(1-chance/party.length,times);
      }
    }
    switch(name){
    case '梦魇（能量填充M）':
      if(!ctx.traced&&ctx.dynamic)for(const t of party)if(t.p.type!=='恶')t.energyDelta-=12*times;
      break;
    case '精神击破（树果领域）':
      ctx.zone=Math.min(.24,ctx.zone+pick([.006,.008,.01,.012,.016,.020])*times);
      break;
    case '料理成功S': s.crit+=resource*times;break;
    case '料理强化S': s.pot+=resource*times;break;
    case '魔法火焰（料理跃进S）':
      s.pot+=resource*times;
      s.crit+=times*pick([1,2,2,3,3,4,5]);break;
    case '负电（料理强化S）':
      s.pot+=resource*times;
      if(party.some(t=>t!==h&&complementary(t.v.skillName)))randomHeal(pick([8,10,13,17,23,30,35]));
      break;
    case '正电（食材获取S）':
      if(party.some(t=>t!==h&&complementary(t.v.skillName)))ingredients([h.foods[0][0]],pick([6,7,8,9,10,11,12]));
      ingredients(ctx.foods,resource);break;
    case '食材获取S': ingredients(ctx.foods,resource);break;
    case '健美（料理辅助S）':
      ingredients(ctx.foods,resource);
      s.crit+=times*pick([1,2,2,3,3,4,5]);break;
    case '礼物（食材获取S）':
      ingredients(ctx.foods,resource);s.candy+=times*4/3;break;
    case '食材精选S':
      ingredients(source.p.ingredients[60].map(r=>r[0]),resource);break;
    case '怪力钳（食材精选S）':
      ingredients([4,10,12,16],pick(E.resource['食材精选S'][1])*1.185);break;
    case '超幸运（食材精选S）':
      ingredients([2,7,15,17],pick(E.resource['食材精选S'][1])*.842);
      s.shards+=times*pick([500,720,1030,1440,2000,2800,4000])*(.131+5*.027);break;
    case '活力疗愈S': randomHeal(resource);break;
    case '活力全体疗愈S': for(const t of party)heal(t,ctx.traced?pick([5,7,9,11.4,15,18.1]):resource);break;
    case '活力填充S': heal(h,ctx.traced?pick([12,16.2,21.2,26.6,33.6,43.4]):resource);break;
    case '月光（活力填充S）':
      heal(h,pick([12,16.2,21.2,26.6,33.6,43.4]));
      randomHeal(.45*pick([6.3,7.7,10.1,13,17.2,22.8]));break;
    case '树果汁（活力全体疗愈S）':
      for(const t of party)heal(t,pick([5,7,9,11.4,15,18.1]));
      s.juice+=times*.185;break;
    case '新月祈祷（活力全体疗愈S）': {
      for(const t of party)heal(t,pick([3,4,5,7,9,11]));
      const i=typeIndex(party,'超能力');
      burstFor(pick(lunarOwn)[i],pick(lunarOthers)[i]);break;
    }
    case '流星群（树果遽增）': {
      const i=typeIndex(party,'龙'),plus=party.some(t=>t.p.number===380)?pick([2,3,5,7,9,11]):0;
      burstFor(pick(meteorOwn)[i]+plus,pick(meteorOthers)[i]);break;
    }
    case '树果遽增': burstFor(pick(burst),pick(burstOthers));break;
    case '画皮（树果遽增）': {
      const chance=1-Math.pow(1-.185,times);
      const lucky=(1-(h.lucky||0))*chance;
      h.lucky=(h.lucky||0)+lucky;
      burstFor(pick([8,10,15,17,19,21])*(1+2*lucky/times),pick(burstOthers));break;
    }
    case '帮手支援S':
      for(const t of party)production(t,times*resource/party.length,0,ctx.batchZone,true);
      break;
    case '帮手加速（属性）': {
      const n=pick(boosts)[typeIndex(party,h.p.type)];
      for(const t of party)production(t,times*n,0,ctx.batchZone,true);
      break;
    }
    case '治愈波动（活力疗愈S）': {
      const n=pick([1,2,2,3,4,4])+(party.some(t=>t.p.number===381)?pick([1,1,2,2,2,3]):0);
      const weight=Math.min(1,2/party.length);
      for(const t of party){
        heal(t,pick([6,8,10,13,17,22])*weight);
        production(t,times*n*weight,0,ctx.batchZone,true);
      }
      break;
    }
    case '蹭蹭脸颊（活力疗愈S）':
      randomHeal(pick([9,12,16,20,27,35]));giveRolls(pick([2,3,4,5,6,7]));break;
    case '帮手照应S':
      for(const t of party)production(t,times*pick([3,3,4,4,5,6,7])/party.length,0,ctx.batchZone,true);
      giveRolls(pick([1,2,2,3,4,5,6]));break;
    case '模仿（技能复制）':
    case '变身（技能复制）': {
      const list=party.filter(t=>t!==h&&!excludedFromCopy.has(t.v.skillName));
      const fallback='能量填充S(X)';
      if(!list.length)effect(h,party,ctx,fallback,times,level,allowBonus);
      for(const t of list)effect(h,party,ctx,t.v.skillName.includes('技能复制')?fallback:t.v.skillName,times/list.length,level,allowBonus,t);
      break;
    }
    case '挥指':
      for(const key of rollPool)effect(h,party,ctx,key,times/rollPool.length,level,allowBonus);
      break;
    }
  }
  function activate(h,party,ctx,count,bonus=false){
    if(count<=0)return;
    h.out.skills+=count;
    if(bonus)h.out.bonusSkills+=count;
    if(h.p.id==='151')h.out.candy+=count*E.resource['十项全能'][1][h.v.skillLevel-1];
    effect(h,party,ctx,h.v.skillName,count,h.v.skillLevel,!bonus);
  }
  function progress(h,duration,ctx){
    const s=h.out,scale=1/h.interval;
    let helps=0,remaining=duration;
    while(remaining>0){
      const dt=ctx.dynamic&&h.energy>0?Math.min(remaining,h.clock):remaining;
      const work=dt/factor(h.energy);
      h.energyArea+=dt*h.energy;h.multArea+=work;
      helps+=work*scale;remaining-=dt;
      if(ctx.dynamic&&h.energy>0){
        h.clock-=dt;
        if(h.clock<=0){h.clock=600;h.energy=Math.max(0,h.energy-1)}
      }
    }
    s.activeHours+=duration/perHour;
    // Bag limits apply to this partner's regular rolls. Support from teammates is accounted separately.
    const mode=h.result.inventory;
    const occupied=mode==='full'?0:mode==='infinite'?helps:Math.min(helps,Math.max(0,h.room-h.rolls));
    h.rolls+=occupied;
    production(h,occupied,helps-occupied,ctx.zone);
  }
  function settleActivity(party){
    // One net change per target, bounded once. Nominal healing is still
    // attributed to each caster, before recovery limits or opposing drains.
    for(const h of party)if(h.energyDelta!==0){
      h.energy=Math.min(150,Math.max(0,h.energy+h.energyDelta));
      h.energyDelta=0;
    }
  }
  function collect(party,ctx){
    // A roll granted by an earlier helper must survive the next helper's turn.
    for(const h of party)h.pending=0;
    for(const h of party){
      const [one,expected]=stock(h);
      h.ready=100*one;h.rolls=0;
      activate(h,party,ctx,expected);
    }
    // Extra activations see the completed primary batch.
    if(ctx.dynamic)settleActivity(party);
    ctx.batchZone=ctx.zone;
    for(const h of party)if(h.pending>0)activate(h,party,ctx,h.pending,true);
    if(ctx.dynamic)settleActivity(party);
  }
  function point(hour,energy=0,ready=0){
    return {hour,energy,ready,total:0,berryEnergy:0,foodEnergy:0,skillEnergy:0,skills:0,helps:0};
  }
  const pointKeys=['total','berryEnergy','foodEnergy','skillEnergy','skills','helps'];
  function record(helpers,hour,party,team){
    const pt=point(hour);
    for(const h of helpers){
      const m=h.result,inUse=party.includes(h);
      const a=point(hour,h.energy,inUse?h.ready:0);
      a.active=inUse;
      for(const k of pointKeys){
        a[k]=m.awake[k]+m.asleep[k];
        pt[k]+=a[k];
      }
      m.hourly.push(a);
      if(inUse){pt.energy+=a.energy/party.length;pt.ready+=a.ready/party.length}
    }
    team.push(pt);
  }
  function finish(h){
    const m=h.result;
    for(const s of [m.awake,m.asleep]){
      if(s.helps)s.interval=s.activeHours*perHour/s.helps;
    }
    Object.assign(m,sum([m.awake,m.asleep]));
    const secs=perHour*m.activeHours;
    m.endEnergy=m.hourly.at(-1)?.energy??h.energy;
    m.energyAvg=secs?h.energyArea/secs:m.startEnergy;
    m.energyMultiplier=secs?h.multArea/secs:1;
    m.timeToFull=!secs||m.inventory==='infinite'?null:m.inventory==='full'?0:h.room*(m.awake.interval||m.interval)/perHour;
    m.distribution=[{kind:'berry',id:h.p.fruit,qty:h.qty,probability:100-m.foodRate,helps:m.berryHelps},
      ...h.foods.map(([id,qty])=>({kind:'food',id,qty,probability:m.foodRate/h.foods.length,helps:m.foodHelps/h.foods.length}))];
    return m;
  }
  // Daily mode: individual paths keep each recipient's decay clock, bag and charge
  // count. The production ledger integrates over the same trajectories.
  // Standalone analyze() remains available for cheap bulk lineup searches.
  function dayModel(helpers,awake,ctx,spans){
    const dynamic=ctx.dynamic, size=dynamic?512:1, preview=dynamic?8:1;
    const trace={size,preview,awake:awake/60,points:[],visits:[],single:[],score:day-awake<5400?0:Math.min(100,Math.round((day-awake)/306))};
    const names=helpers.map(h=>[h.p.id,h.result.skillName,h.result.startEnergy,h.result.inventory,h.result.config.level,
      h.result.config.nature,h.v.skillLevel,h.rate,h.v.carry,h.v.interval,h.v.foodRate,h.v.active.join(',')].join('|'));
    const order=(a,b)=>names[a.index]<names[b.index]?-1:names[a.index]>names[b.index]?1:a.index-b.index;
    // Reproducible, separate streams for each trial. Never use team position
    // as a tie breaker for a low-energy target.
    const seeds=Uint32Array.from({length:size},(_,i)=>Math.imul(0x9e3779b1,i+1));
    function draw(i){
      let x=seeds[i];x^=x<<13;x^=x>>>17;x^=x<<5;
      seeds[i]=x;return (x>>>0)/4294967296;
    }
    // Keep a separate stream for skill rolls so opening the app more often
    // does not itself redraw the drought or the fractional progress of a help.
    function wait(h,i,initial=false){
      const a=h.path;
      if(!a.rate)return Infinity;
      if(a.rate>=1)return 1;
      let x=a.stream[i];x^=x<<13;x^=x>>>17;x^=x<<5;
      a.stream[i]=x;
      const u=(x>>>0)/4294967296;
      // A random starting point in a capped geometric renewal process.
      const mass=initial?1-Math.pow(1-a.rate,a.cap):1;
      return Math.min(a.cap,1+Math.floor(Math.log1p(-u*mass)/Math.log1p(-a.rate)));
    }
    let id=0;
    for(const h of helpers.slice().sort(order)){
      const onDuty=spans.some(s=>s.party.includes(h));
      if(onDuty)id++;
      h.path={e:new Float64Array(size).fill(h.energy),clock:new Float64Array(size).fill(600),
        bag:new Float64Array(size),phase:new Float64Array(size),until:new Float64Array(size),
        rate:h.v.skillRate/100,cap:h.v.config.pityMode?h.v.pity:Infinity,stream:new Uint32Array(size),
        charges:new Uint8Array(size),bonus:new Uint8Array(size),
        high:0,low:0,received:0,waste:0,hits:0,miss:new Uint8Array(size).fill(1)};
      if(onDuty)for(let i=0;i<size;i++){
        h.path.phase[i]=draw(i);
        h.path.stream[i]=(Math.imul(id,0x85ebca6b)^Math.imul(i+1,0x9e3779b1))||1;
        h.path.until[i]=wait(h,i,true);
      }
    }
    let active=[],logs=[],singleCount=0,pulseCount=0,pulseHits=0;
    function advance(h,dt){
      const a=h.path,mode=h.result.inventory;
      let work=0,area=0,normal=0,average=0;
      for(let i=0;i<size;i++){
        let e=a.e[i],left=dt,secs=0;
        while(left>0){
          const t=dynamic&&e>0?Math.min(left,a.clock[i]):left;
          area+=e*t;secs+=t/factor(e);
          if(e>80)a.high+=t;
          if(e<=40)a.low+=t;
          if(dynamic&&e>0&&(a.clock[i]-=t)<=0){a.clock[i]=600;e=Math.max(0,e-1)}
          left-=t;
        }
        a.e[i]=e;average+=e;work+=secs;
        const helps=secs/h.interval;
        const regular=mode==='full'?0:mode==='infinite'?helps:Math.min(helps,Math.max(0,h.room-a.bag[i]));
        if(dynamic){
          const available=mode==='full'?0:mode==='normal'?Math.max(0,Math.ceil(h.room)+4-a.bag[i]):Infinity;
          let n=Math.floor(a.phase[i]+Math.min(helps,available));
          a.phase[i]=(a.phase[i]+helps)%1;
          while(n>0&&a.charges[i]<h.v.stock){
            if(n<a.until[i]){a.until[i]-=n;break}
            n-=a.until[i];a.charges[i]++;a.until[i]=wait(h,i);
          }
        }
        a.bag[i]=mode==='full'?0:Math.min(a.bag[i]+helps,mode==='normal'?Math.ceil(h.room)+4:Infinity);normal+=regular;
      }
      h.energy=average/size;h.energyArea+=area/size;h.multArea+=work/size;
      h.out.activeHours+=dt/perHour;
      production(h,normal/size,Math.max(0,work/h.interval-normal)/size,ctx.zone);
    }
    function target(i,prefer){
      if(active.length===1)return active[0];
      // Community estimate: 5 helpers with one lowest -> 70%, 7.5% each.
      // Split the preference among ties; the unbiased portion includes self.
      if(!prefer||draw(i)>=.625)return active[Math.floor(draw(i)*active.length)];
      let low=Infinity,n=0;
      for(const t of active)low=Math.min(low,t.path.e[i]);
      for(const t of active)if(t.path.e[i]-low<1e-8)n++;
      let k=Math.floor(draw(i)*n);
      for(const t of active)if(t.path.e[i]-low<1e-8&&k--===0)return t;
    }
    // Count targeted recipients separately from casts. A single Heal Pulse
    // may yield two independent recoveries, including two separate caps.
    function heal(h,i,t,raw,single=false,pulse=0){
      const a=t.path,amount=Math.floor(raw*t.healing*10+1e-8)/10;
      h.out.healing+=amount/size;
      const fromEnergy=a.e[i],gain=Math.min(150-fromEnergy,amount);
      if(gain>0){a.e[i]+=gain;a.clock[i]=600}
      if(single||pulse){
        a.received+=gain;a.waste+=amount-gain;a.hits++;a.miss[i]=0;
        if(pulse)pulseHits++;else singleCount++;
      }
      if(i<preview&&logs[i])logs[i].push({from:h.index,to:t.index,gain,single,pulse,fromEnergy,waste:amount-gain});
    }
    function apply(h,i,skill,extra=false){
      const level=h.v.skillLevel,pick=arr=>arr[Math.min(level,arr.length)-1];

      if(skill.includes('技能复制')){
        const list=active.filter(t=>t!==h&&!excludedFromCopy.has(t.v.skillName));
        skill=list[Math.floor(draw(i)*list.length)]?.v.skillName||'';
      }
      if(skill==='挥指')skill=rollPool[Math.floor(draw(i)*rollPool.length)];
      function give(t,n){
        if(!extra&&!t.path.bonus[i]&&draw(i)<1-Math.pow(1-t.v.skillRate/100,n))t.path.bonus[i]=1;
      }
      switch(skill){
        case '活力疗愈S':heal(h,i,target(i,true),pick(E.resource[skill][1]),true);break;
        case '活力填充S':heal(h,i,h,pick([12,16.2,21.2,26.6,33.6,43.4]));break;
        case '活力全体疗愈S':
        case '树果汁（活力全体疗愈S）':
          for(const t of active)heal(h,i,t,pick([5,7,9,11.4,15,18.1]));break;
        case '新月祈祷（活力全体疗愈S）':
          for(const t of active)heal(h,i,t,pick([3,4,5,7,9,11]));break;
        case '月光（活力填充S）':
          heal(h,i,h,pick([12,16.2,21.2,26.6,33.6,43.4]));
          if(draw(i)<.45)heal(h,i,target(i,false),pick([6.3,7.7,10.1,13,17.2,22.8]),true);
          break;
        case '负电（料理强化S）':
          if(active.some(t=>t!==h&&complementary(t.v.skillName)))heal(h,i,target(i,false),pick([8,10,13,17,23,30,35]),true);
          break;
        case '蹭蹭脸颊（活力疗愈S）':{
          const t=target(i,false);
          heal(h,i,t,pick([9,12,16,20,27,35]),true);
          give(t,pick([2,3,4,5,6,7]));break;
        }
        case '帮手照应S':give(target(i,false),pick([1,2,2,3,4,5,6]));break;
        case '治愈波动（活力疗愈S）':{
          const first=Math.floor(draw(i)*active.length),amount=pick([6,8,10,13,17,22]);
          const cast=++pulseCount;
          heal(h,i,active[first],amount,false,cast);
          if(active.length>1)heal(h,i,active[(first+1+Math.floor(draw(i)*(active.length-1)))%active.length],amount,false,cast);
          break;
        }
        case '梦魇（能量填充M）':
          for(const t of active)if(t.p.type!=='恶')t.path.e[i]=Math.max(0,t.path.e[i]-12);
          break;
      }
    }
    function refresh(){
      for(const h of active){
        let sum=0;
        for(const v of h.path.e)sum+=v;
        h.energy=sum/size;
      }
    }
    function take(t){
      const before=singleCount,priorPulses=pulseCount,priorHits=pulseHits;
      logs=Array.from({length:preview},()=>[]);
      ctx.batchZone=ctx.zone;
      for(const h of active){
        const a=h.path;
        let pre=0,count=0;
        for(let i=0;i<size;i++){
          if(dynamic){pre+=Number(a.charges[i]>0);count+=a.charges[i]}
          else{const [one,expected]=stock(h,a.bag[i]);pre+=one;count+=expected}
          a.bag[i]=0;a.bonus[i]=0;
        }
        h.ready=100*pre/size;
        activate(h,active,ctx,count/size);
      }
      if(dynamic){
        for(let i=0;i<size;i++){
          // Randomized collection order, with consecutive charges resolved one at a time.
          const queue=active.filter(h=>h.path.charges[i]);
          for(let j=queue.length-1;j>0;j--){
            const k=Math.floor(draw(i)*(j+1));
            [queue[j],queue[k]]=[queue[k],queue[j]];
          }
          for(const h of queue)for(let n=0;n<h.path.charges[i];n++)apply(h,i,h.v.skillName);
          for(const h of active)if(h.path.bonus[i])apply(h,i,h.v.skillName,true);
        }
      }
      ctx.batchZone=ctx.zone;
      for(const h of active){
        const bonus=dynamic?h.path.bonus.reduce((a,b)=>a+b,0)/size:h.pending;
        if(bonus>0)activate(h,active,ctx,bonus,true);
        h.pending=0;h.path.charges.fill(0);
      }
      refresh();
      trace.visits.push({t:t/60,singles:(singleCount-before)/size,
        pulses:(pulseCount-priorPulses)/size,pulseHits:(pulseHits-priorHits)/size,logs});
    }
    function adjust(kind,b){
      if(!dynamic)return;
      for(const h of active){
        const a=h.path,cap=h.v.active.includes('energy')?105:100;
        const sleepGain=trace.score*h.healing*(1+.14*b.energy);
        for(let i=0;i<size;i++){
          const e=a.e[i];
          const gain=kind==='meal'?Math.min(150-e,meal(e)):Math.max(0,Math.min(cap-e,sleepGain));
          if(gain>0){a.e[i]+=gain;a.clock[i]=600}
        }
      }
      refresh();
    }
    function snap(t,kind){
      const values=helpers.map(h=>active.includes(h)?h.energy:null);
      const mean=active.length?active.reduce((s,h)=>s+h.energy,0)/active.length:null;
      const trials=Array.from({length:preview},(_,i)=>{
        const row=helpers.map(h=>active.includes(h)?h.path.e[i]:null);
        row.push(active.length?active.reduce((s,h)=>s+h.path.e[i],0)/active.length:null);
        return row;
      });
      values.push(mean);
      trace.points.push({t:t/60,kind,values,trials});
    }
    function finish(){
      trace.single=helpers.map(({path:a})=>({received:a.received/size,waste:a.waste/size,hits:a.hits/size,
        missed:a.miss.reduce((s,v)=>s+v,0)/size,high:a.high/size/perHour,low:a.low/size/perHour}));
      return trace;
    }
    function ready(h){
      let prob=0;
      if(dynamic){for(const n of h.path.charges)if(n>0)prob++}
      else for(const n of h.path.bag)prob+=stock(h,n)[0];
      return 100*prob/size;
    }
    function setParty(party){
      for(const h of active)if(!party.includes(h)){h.path.bag.fill(0);h.path.charges.fill(0)}
      active=party.slice().sort(order);
    }
    return {advance,take,adjust,snap,finish,setParty,ready};
  }
  function analyze(input=[],opts={}){
    const sleep=clamp(opts.sleepHours,0,24,8.5),awake=Math.round((24-sleep)*perHour);
    const every=Math.round(perHour*clamp(opts.checkHours,.25,24,3)),warnings=new Set();
    const foods=[...new Set((Array.isArray(opts.unlockedFoods)?opts.unlockedFoods:[]).map(Number).filter(i=>E.foodBase[i]))];
    const ctx={foods:foods.length?foods:randomFoods,zone:0,dynamic:opts.dynamicEnergy!==false};
    const env={sleepHours:sleep,checkHours:every/perHour,pityMode:(opts.pity??opts.pityMode)!==false};
    for(const k of ['camp','favorite','map','favTypes','exFood','exBerry','bonus','skillBoost'])if(opts[k]!=null)env[k]=opts[k];
    const helpers=input.map((row,i)=>prepare(row,i,opts,env)),spans=buildSchedule(opts,helpers,warnings);
    ctx.traced=!!opts.vitality;
    const model=ctx.traced?dayModel(helpers,awake,ctx,spans):null;
    const hourly=[],bonuses=activeBonuses([]),collections=new Set([awake,day,...spans.map(s=>s.to)]);
    const meals=new Set((Array.isArray(opts.meals)?opts.meals:[.5,5.5,11.5]).slice(0,3)
      .map(n=>Math.round(Number(n)*perHour)).filter(t=>t>=0&&t<awake));
    for(let t=every;t<awake;t+=every)collections.add(t);
    if(model&&sleep>0&&sleep<1.5)warnings.add('睡眠不足 90 分钟，次晨不计睡眠回复。');
    if(model)for(const t of collections)if(t>awake&&t<day){
      collections.delete(t);warnings.add('睡眠中换班只切换在场成员，不额外上线。离场伙伴未收取的蓄积不带回。');
    }
    const samples=model?Array.from({length:145},(_,i)=>i*600):[];
    const events=[...new Set([...collections,...meals,...samples,...spans.map(s=>s.to),...Array.from({length:25},(_,i)=>i*perHour)])].sort((a,b)=>a-b);
    for(const {from,to,party,bonuses:b} of spans){
      for(const k in b)bonuses[k]=Math.max(bonuses[k],b[k]);
      for(const h of party){
        const external=b.hb-(h.v.active.includes('helperBonus')?1:0),initial=h.v.reduction;
        h.interval=h.v.interval*(100-Math.min(35,initial+5*external))/(100-initial);
        h.result.config.hb=Math.max(h.result.config.hb,external);
        h.ready=0;
      }
      model?.setParty(party);
      if(from>0&&model){
        if(from>awake)for(const h of party)h.ready=model.ready(h);
        model.snap(from,'shift');
        if(from%perHour===0){
          for(const h of helpers)h.result.hourly.pop();
          hourly.pop();record(helpers,from/perHour,party,hourly);
        }
      }
      let prev=from;
      for(const t of events){
        if(t<from||t>to||t===from&&from!==0)continue;
        const state=t<=awake?'awake':'asleep';
        for(const h of party){
          h.out=h.result[state];
          if(t>prev){
            if(model)model.advance(h,t-prev);
            else progress(h,t-prev,ctx);
          }
        }
        if(model){
          const due=collections.has(t)&&t>0, eats=meals.has(t)&&ctx.dynamic;
          if(due||eats)model.snap(t,t===0?'start':t===day?'preWake':'before');
          if(eats){model.adjust('meal',b);model.snap(t,'meal')}
          if(t===day){
            for(const h of helpers)h.beforeWake=h.energy;
            if(sleep>0&&ctx.dynamic){model.adjust('sleep',b);model.snap(t,'wake')}
          }
          if(due)model.take(t);
          else if(t%perHour===0)for(const h of party)h.ready=model.ready(h);
          if(!eats||due)model.snap(t,t===0?'start':t===day?'morning':t===awake?'bed':due?'collect':'tick');
        }else{
          if(ctx.dynamic&&meals.has(t)){
            for(const h of party){h.energy=Math.min(150,h.energy+meal(h.energy));h.clock=600}
          }
          if(t===day)for(const h of helpers)h.beforeWake=h.energy;
          if(t>0&&collections.has(t)){
            // Existing berries are not retroactively boosted by Psystrike.
            // Apply this convention to all berries generated in one skill batch.
            ctx.batchZone=ctx.zone;
            collect(party,ctx);
          }
          else if(t%perHour===0)for(const h of party)h.ready=stock(h)[0]*100;
        }
        if(t===day)for(const h of party){
          h.energy=h.beforeWake;h.result.wakeReady=h.ready;
        }
        if(t%perHour===0)record(helpers,t/perHour,party,hourly);
        prev=t;
      }
    }
    const members=helpers.map(finish);
    const totals=sum(members);
    totals.awake=sum(members.map(m=>m.awake));totals.asleep=sum(members.map(m=>m.asleep));
    if(model&&ctx.dynamic)warnings.add('全天活力按 512 组作息模拟。逐次收取并重选回复对象，夜间蓄积在次晨结算。');
    if(!model&&ctx.dynamic&&totals.healing>0)warnings.add('同次收取按批次开始时的活力判断最低者，合并活力增减后再限制到 0–150。额外触发按下一批估算。');
    const overflow=members.reduce((n,m)=>n+(m.inventory==='normal'?m.overflowHelps:0),0);
    if(ctx.zone>0)warnings.add('树果领域按批次估算。同批技能取得的树果沿用这批开始时的倍率，新增效果从下一批起生效。');
    if(overflow>.01)warnings.add('正常收取的伙伴预计满包后再帮忙 '+overflow.toFixed(1)+' 次，这部分只计树果。');
    if(members.some(m=>m.skillName==='挥指'||m.skillName.includes('技能复制')))warnings.add('挥指与技能复制按可用技能等权估算。');
    if(members.some(m=>/^(超幸运|怪力钳|月光|画皮|树果汁|礼物|蓄力)/.test(m.skillName)))warnings.add('特殊技能的随机加成按长期均值估算。');
    return {members,totals,hourly,bonuses,warnings:[...warnings],...(model?{vitality:model.finish()}:{})};
  }
  window.AtlasTeam={analyze,analyzeDay:(input,opts)=>analyze(input,{...opts,vitality:true})};
})();

;
/* team.js */
(() => {
'use strict';
const tm=id=>document.getElementById('tm-'+id), root=document.getElementById('team');
const E=AtlasEval, M=TeamMeals, dex=new Map(AtlasDex.map(p=>[p.id,p])), art=AtlasArt;
const esc=v=>String(v??'').replace(/[&<>'"]/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;',"'":'&#39;','"':'&quot;'}[c]));
const f=(n,d=0)=>Number.isFinite(n)?n.toLocaleString('zh-CN',{maximumFractionDigits:d}):'—';
const clamp=(v,l,h,fallback)=>Number.isFinite(+v)?Math.max(l,Math.min(+v,h)):fallback;
const btn=(a,t,i='',cls='')=>`<button type="button" class="${cls}" data-tm="${a}" data-i="${esc(i)}">${t}</button>`;
const opt=(v,t,a)=>`<option value="${esc(v)}"${String(v)===String(a)?' selected':''}>${esc(t)}</option>`;
const options=(dict,v)=>Object.entries(dict).map(([k,l])=>opt(k,l,v)).join('');
const img=(id,n=48,type='pokemon')=>art[type]?.[id]?`<img loading="lazy" decoding="async" src="${art[type][id]}" width="${n}" height="${n}" alt="">`:'';
const tint=['#496be0','#24a08d','#d98a32','#9971dc','#dc668d','#509bbc','#b16a54','#76883c','#cb54b5','#3f7b87'];
const clone=v=>JSON.parse(JSON.stringify(v)), key='atlas-squads-v1';
const fields=['map','favTypes','exFood','exBerry','skillBoost','bonus','camp','sleepHours','energy','checkHours','pityMode'];
function env(c={}){
 const a=E.normalize(dex.get('25'),{...c,map:c.map??1});
 const startEnergy=clamp(c.startEnergy??(c.dynamicEnergy===false?c.energy:undefined),0,150,100);
 return {...Object.fromEntries(fields.map(k=>[k,a[k]])),pity:a.pityMode,
 foodBonus:Math.round(clamp(c.foodBonus,0,10,0)),berryBonus:Math.round(clamp(c.berryBonus,0,10,0)),
 unlockedFoods:M.keys.map(Number).filter(i=>!Array.isArray(c.unlockedFoods)||!c.unlockedFoods.length||c.unlockedFoods.includes(i)),
 inventory:['full','infinite'].includes(c.inventory)?c.inventory:'normal',dynamicEnergy:c.dynamicEnergy!==false,startEnergy,energy:startEnergy,wake:clamp(c.wake,0,23.99,7),meals:[.5,5.5,11.5].map((v,i)=>clamp(c.meals?.[i],0,23.99,v)).sort((a,b)=>a-b)};
}
const inventoryModes={normal:'正常收取',full:'始终满包',infinite:'无上限'};
const inventoryOptions=(value,mode=team().env.inventory)=>options({'':'跟随队伍 · '+inventoryModes[mode],...inventoryModes},value||'');
const levelOptions=Array.from({length:100},(_,i)=>opt(i+1,'Lv.'+(i+1))).join('');
const shortMode={normal:'正常',full:'满包',infinite:'无限'};
function adjustments(h,i,s){
 const mode=h.inventory||s.inventory,name=esc(h.name),level=h.config.level;
 const inventory=(h.inventory?'单独设置':'跟随队伍')+' · '+inventoryModes[mode];
 return `<div class="tm-adjust">
  <label title="${name} · 更改等级">
   <span aria-hidden="true">Lv.${level}</span>
   <select data-adjust="level" data-i="${i}" aria-label="${name}的等级">${levelOptions.replace('value="'+level+'"','value="'+level+'" selected')}</select>
  </label>
  <label title="${name} · ${inventory}" class="tm-bag tm-bag-${mode}${h.inventory?' tm-own-bag':''}">
   <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M9 6V4a3 3 0 0 1 6 0v2M5 21a2 2 0 0 1-2-2v-8a6 6 0 0 1 6-6h6a6 6 0 0 1 6 6v8a2 2 0 0 1-2 2H5ZM7 21v-6a2 2 0 0 1 2-2h6a2 2 0 0 1 2 2v6M11 9h2"/></svg>
   <span aria-hidden="true">${shortMode[mode]}</span>
   <select data-adjust="inventory" data-i="${i}" aria-label="${name}的背包模式">${inventoryOptions(h.inventory,s.inventory)}</select>
  </label>
 </div>`;
}
tm('cards').addEventListener('change',e=>{
 const control=e.target.closest('select[data-adjust]');
 if(!control)return;
 const {adjust,i}=control.dataset,h=team().members[i];
 if(!h||!line().idx.includes(+i))return;
 if(adjust==='level'){
  const value=+control.value;
  if(!Number.isInteger(value)||value<1||value>100||value===h.config.level)return;
  edit(()=>{h.config.level=value},h.name+' 已调至 Lv.'+value);
 }else if(adjust==='inventory'){
  const value=control.value||undefined;
  if(value===h.inventory||value&&!Object.hasOwn(inventoryModes,value))return;
  edit(()=>{h.inventory=value},h.name+' · '+(inventoryModes[value]||'跟随队伍'));
 }
 tm('cards').querySelector(`select[data-adjust="${adjust}"][data-i="${i}"]`)?.focus({preventScroll:true});
});
const newMember=(id,c,uid,name,inventory,startEnergy)=>{
 const p=dex.get(String(id));if(!p)throw Error('无效的宝可梦');
 return {id:p.id,config:E.normalize(p,{...(c||E.defaultConfig(p)),hours:24,fullBag:false}),uid:typeof uid==='string'?uid.slice(0,80):undefined,name:String(name||p.name).slice(0,30),
 startEnergy:Number.isFinite(startEnergy)?clamp(startEnergy,0,150,undefined):undefined,
 inventory:Object.hasOwn(inventoryModes,inventory)?inventory:(c?.fullBag===true&&c.hours!==3&&E.canFullBag(p)?'full':undefined)};
};
function squad(a={}){
 const members=(a.members||[]).slice(0,10).map(r=>newMember(r.id,r.config,r.uid,r.name,r.inventory,r.startEnergy));
 const sessions=(a.sessions||[]).slice(0,6).map(x=>({at:clamp(x.at,0,23.75,0),idx:[...new Set(x.idx.filter(i=>Number.isInteger(i)&&!!members[i]))].slice(0,5)})).sort((a,b)=>a.at-b.at).filter((x,i,all)=>!i||x.at>all[i-1].at);
 if(!sessions.length)sessions.push({at:0,idx:members.slice(0,5).map((_,i)=>i)});
 sessions[0].at=0;
 return {name:String(a.name||'我的队伍').slice(0,28),members,sessions,env:env(a.env),cook:M.normalize(a.cook),demo:!!a.demo,cooked:!!a.cooked,sundayCooked:a.sundayCooked!==false};
}
function sample(){
 return squad({name:'示例队伍',demo:true,env:{map:1,favTypes:['电','火','水']},members:['25','6','9','3','700'].map(id=>newMember(id))});
}
let teams=[],index=0,slot=0,tab='report',period=7,prior,toastTimer,report,plan,drag;
let savedRoster,otherWindow=false;
let rescue='',recovered=false,saveFailed=false,readBlocked=false;
const saveWarning=document.createElement('div');
saveWarning.id='tm-savewarning';
saveWarning.setAttribute('role','status');
tm('environment').after(saveWarning);
const rescueKey=key+':recovery';
try{
 const raw=savedRoster=localStorage.getItem(key);
 if(raw!==null){
   try{
     const p=JSON.parse(raw);
     if(!Array.isArray(p?.teams))throw Error('队伍格式无效');
     for(const [i,row] of p.teams.entries()){
       try{
         const t=squad(row);
         if(+p.index===i)index=teams.length;
         teams.push(t);
       }catch{rescue=raw}
     }
   }catch{rescue=raw}
 }
 recovered=!!rescue;
 if(!rescue)rescue=localStorage.getItem(rescueKey)||'';
}catch{readBlocked=saveFailed=true}
if(!teams.length)teams=[sample()];
const team=()=>teams[index], line=()=>team().sessions[slot]||team().sessions[0];
const clock=(hr,s=team().env)=>{const minutes=Math.round(((hr+s.wake+24)%24)*60)%1440;return String(Math.floor(minutes/60)).padStart(2,'0')+':'+String(minutes%60).padStart(2,'0')};
const sessions=t=>t.sessions.map((x,i)=>({start:x.at,end:t.sessions[i+1]?.at??24,indices:x.idx}));
function sim(t=team(),fast=false){
 const rows=t.env.dynamicEnergy?t.members:t.members.map(m=>({...m,startEnergy:undefined}));
 return (fast?AtlasTeam.analyze:AtlasTeam.analyzeDay)(rows,{...t.env,sessions:sessions(t)});
}
function duration(hours){
 const minutes=Math.round(hours*60), h=Math.floor(minutes/60), m=minutes%60;
 return (h?h+' 小时':'')+(m||!h?m+' 分钟':'');
}
function toast(text,undo=false,jump=false){
 clearTimeout(toastTimer);const n=tm('toast');
 n.hidden=false;n.textContent=text+' ';
 if(undo){const b=document.createElement('button');b.textContent='撤销';b.onclick=()=>{if(prior){({teams,index,slot}=prior);prior=null;persist();show()}n.hidden=true};n.append(b)}
 if(jump){const a=document.createElement('a');a.href='#team';a.textContent='查看队伍';a.onclick=()=>n.hidden=true;n.append(a)}
 toastTimer=setTimeout(()=>n.hidden=true,5400);
}
new MutationObserver(()=>{if(root.hidden)tm('toast').hidden=true}).observe(root,{attributes:true,attributeFilter:['hidden']});
function persist(){
 try{
   if(readBlocked)throw Error('本地存储不可读');
   otherWindow=localStorage.getItem(key)!==savedRoster;
   if(otherWindow){
     saveFailed=true;toast('另一窗口有更新，已保留本次编辑。请先导出再刷新。');return false;
   }
   if(rescue&&localStorage.getItem(rescueKey)!==rescue){
     if(localStorage.getItem(rescueKey))throw Error('请先备份原存档');
     localStorage.setItem(rescueKey,rescue);
   }
   const text=JSON.stringify({teams,index});
   localStorage.setItem(key,text);savedRoster=text;saveFailed=false;return true;
 }catch{saveFailed=true;toast('本地保存失败，请导出队伍备份。');return false}
}
function edit(fn,msg,jump=false){
 if(!msg)tm('toast').hidden=true;
 prior=clone({teams,index,slot});fn(team());slot=Math.min(slot,team().sessions.length-1);
 if(team().demo&&JSON.stringify(prior.teams[prior.index])!==JSON.stringify(team())&&prior.index===index){team().demo=false;if(team().name==='示例队伍')team().name='我的队伍'}
 const ok=persist();show();if(ok&&msg)toast(msg,true,jump);
}
function select(i,preserveSlot=false){if(!teams[i])return;index=i;slot=preserveSlot&&team().sessions[slot]?slot:0;persist();show()}
function create(a,msg){edit(()=>{teams.push(squad(a));index=teams.length-1;slot=0},msg)}
function discard(t,i){
 t.members.splice(i,1);for(const s of t.sessions)s.idx=s.idx.filter(v=>v!==i).map(v=>v>i?v-1:v);
}
function add(m,replace=-1,bench=false,jump=false){
 const demo=jump&&team().demo;
 if(!demo&&replace<0&&((!bench&&line().idx.length>=5)||team().members.length>=10)){
   toast('当前阵容已满，可在队伍中替换成员。',false,true);return false;
 }
 edit(t=>{
   if(demo){t=squad({env:env(m.config)});teams.push(t);index=teams.length-1;slot=0}
   if(replace>=0)t.members[replace]=m;
   else {t.members.push(m);if(!bench)line().idx.push(t.members.length-1)}
 },m.name+(replace>=0?' 已替换':bench?' 已加入候补':' 已加入'+teamName(demo)),jump);
 return true;
}
const teamName=demo=>demo?'我的队伍':team().name;
window.addTeamMember=(id,c,uid)=>add(newMember(id,c,uid,getAtlasHelpers().find(h=>h.uid===uid)?.name),-1,false,true);
function modal(name,html){
 tm('dialog-title').textContent=name;tm('content').innerHTML=html;
 if(!tm('modal').open)tm('modal').showModal();tm('modal').scrollTop=0;tm('content').scrollTop=0;
}
function close(){tm('modal').close()}
const actions={close};
function rank(power,map=team().env.map){
 const list=AtlasStyles.islands[map]?.levels||[];
 const next=list.find(x=>x[1]>power),i=next?list.indexOf(next)-1:list.length-1;
 return {name:list[i]?.[0]||'未选岛屿',next:next?.[0],remaining:next?next[1]-power:null};
}
// Daily simulations and the 21-meal plan remain the source of truth for
// editors. Every display (including the downloadable card) uses this projection.
const periodNames={day:'单日',week:'一周',sunday:'周日',whistle:'帮手哨'};
let periodId='week',periodView;
function whistleReport(t,raw,which){
 const active=new Set((t.sessions[which]||t.sessions[0]).idx);
 const hb=raw.members.filter((m,i)=>active.has(i)&&m.active.includes('helperBonus')).length;
 const numeric=Object.keys(raw.totals.awake).filter(k=>typeof raw.totals.awake[k]==='number');
 const empty=()=>({...Object.fromEntries(numeric.map(k=>[k,0])),ingredients:{},berries:{},berryEnergies:{}});
 const timeline=(row,enabled)=>Array.from({length:4},(_,hour)=>({
   hour,energy:enabled?100:0,active:enabled,ready:0,skills:0,skillEnergy:0,
   total:row.total*hour/3,berryEnergy:row.berryEnergy*hour/3,foodEnergy:row.foodEnergy*hour/3,helps:row.helps*hour/3
 }));
 const sums=empty();
 const members=raw.members.map((m,i)=>{
   const awake=empty(),asleep=empty(),present=active.has(i);
   const external=hb-Number(m.active.includes('helperBonus'));
   const v=E.evaluate(m.p,{...t.members[i].config,...t.env,hb:Math.max(0,external),energy:100,hours:3});
   const rows=E.foodLevels.filter(l=>l<=v.config.level).map((lv,j)=>m.p.ingredients[lv][v.config.slots[j]]);
   if(present){
     for(const k of ['berryCount','berryEnergy','foodCount','foodEnergy','total','helps','interval'])awake[k]=v[k];
     Object.assign(awake,{activeHours:3,normalHelps:v.helps,foodHelps:v.foodRolls,berryHelps:v.helps-v.foodRolls,
       berries:{[m.p.fruit]:v.berryCount},berryEnergies:{[m.p.fruit]:v.berryEnergy},ingredients:v.ingredients});
     for(const k of numeric)sums[k]+=awake[k];
     for(const type of ['berries','ingredients','berryEnergies'])for(const [key,value] of Object.entries(awake[type]))sums[type][key]=(sums[type][key]||0)+value;
   }
   const distribution=[{kind:'berry',id:m.p.fruit,qty:v.berryQty,probability:100-v.foodRate,helps:awake.berryHelps},
     ...rows.map(([id,qty])=>({kind:'food',id,qty,probability:v.foodRate/rows.length,helps:awake.foodHelps/rows.length}))];
   return {...m,...awake,awake,asleep,config:v.config,inventory:'infinite',hourly:timeline(awake,present),
     startEnergy:100,endEnergy:100,energyAvg:100,energyMultiplier:1/.45,skillRate:0,effectiveSkillRate:0,
     wakeReady:0,timeToFull:null,berryQty:v.berryQty,unitBerry:v.unitBerry,distribution};
 });
 sums.interval=sums.helps?sums.activeHours*3600/sums.helps:0;
 return {members,totals:{...sums,awake:sums,asleep:empty()},hourly:timeline(sums,!!active.size),
   bonuses:{hb},warnings:active.size?[]:['本时段没有上场伙伴，请先添加伙伴。']};
}
function project(t,raw,planned,id=periodId,which=slot){
 const whistle=id==='whistle',sunday=id==='sunday',week=id==='week';
 const data=whistle?whistleReport(t,raw,which):raw;
 const n=week?7:1,hours=whistle?3:24*n,cooked=!whistle&&(sunday?t.sundayCooked!==false:t.cooked);
 const a=data.totals;
 const meals=[];
 if(cooked){
   planned=planned||M.plan(raw,t.env,t.cook);
   if(id==='day'){
     for(let i=0;i<3;i++){
       const expected=planned.slots.filter(x=>x.i%3===i).reduce((s,x)=>s+x.expected,0)/7;
       meals.push({at:t.env.meals[i],expected});
     }
   }else{
     for(const x of planned.slots.slice(sunday?18:0)){
       meals.push({...x,at:(sunday?0:24*Math.floor(x.i/3))+t.env.meals[x.i%3]});
     }
   }
 }
 const meal=meals.reduce((s,x)=>s+x.expected,0);
 const parts=[a.berryEnergy*n,cooked?meal:a.foodEnergy*n,a.skillEnergy*n];
 const total=parts[0]+parts[1]+parts[2];
 const foodFactor=cooked?(a.foodEnergy?meal/a.foodEnergy:0):n;
 const score=x=>(x.berryEnergy+x.skillEnergy)*n+x.foodEnergy*foodFactor;
 const scores=data.members.map(score);
 const mealCount=!cooked?0:id==='day'?planned.mealCount/7:meals.filter(x=>x.plain>0).length;
 return {id,label:periodNames[id],hours,n,data,cooked,parts,total,scores,score,meal,meals,mealCount,foodFactor,
   unassigned:cooked&&!a.foodEnergy?meal:0};
}
function refreshPeriod(){
 periodView=project(team(),report,plan);
 period=periodView.n;
 summary();lineup();paint();
}
function total(r=report,m=plan,t=team(),n=period){
 if(!arguments.length&&periodView)return periodView.total;
 const b=r.totals;
 return (b.berryEnergy+b.skillEnergy)*n+(t.cooked?m.mean*n/7:b.foodEnergy*n);
}
const stats=(label,value,sub='')=>`<div class="tm-stat"><span>${label}</span><b>${value}</b>${sub?`<small>${sub}</small>`:''}</div>`;
const stack=(values,colors=['#7d9bff','#4fd0b4','#ffc16b'])=>{
 const sum=values.reduce((a,b)=>a+b,0);
 return '<div class="tm-stack">'+values.map((v,i)=>`<i style="width:${sum?100*v/sum:0}%;background:${colors[i]}"></i>`).join('')+'</div>';
};
const foodList=items=>Object.entries(items||{}).filter(([,n])=>n>.001).sort((a,b)=>b[1]-a[1]).map(([k,n])=>`<span class="tm-food" title="${KitchenData.foods[k]}">${img(k,24,'food')}${KitchenData.foods[k]} <b>${f(n,1)}</b></span>`).join('');
const tabs=(key,values,active)=>`<div class="tm-switch">${Object.entries(values).map(([v,t])=>`<button data-tm="${key}" data-i="${v}" aria-pressed="${String(active)===v}">${t}</button>`).join('')}</div>`;
function summary(){
 const t=team(),{id,total:p,cooked,parts:v}=periodView,r=rank(p);
 const labels=['树果',cooked?'料理':'食材','技能'];
 const tips=id==='whistle'?'仅当前上场伙伴 · 满活力 3 小时 · 不发动技能':
   id==='sunday'&&cooked?'周日三餐 · '+(t.cook.bottomless?'不限锅量':'每餐 '+f(plan.cap(18))+' 格')+' · 基础大成功率 '+f(t.cook.sunRate,1)+'% · 大成功 ×3':
   id==='day'&&cooked?'按整周排程取日均料理能量':id==='week'&&cooked?'本周 '+plan.mealCount+' 餐 · 含周日大成功加成':
   id==='sunday'?'按原料价值统计 · 切换料理查看周日加成':'';
 tm('summary').innerHTML=`<div class="tm-hero tp-hero" data-period="${id}">
 <div class="tp-controls">
 ${tabs('period',periodNames,id)}
 <div class="tm-opts">${id==='whistle'?'':btn('basis',(cooked?'按料理排程':'按食材原料')+' ⇄')}${actions.night?btn('night','今晚相遇'):''}${btn('tsPicture','<svg aria-hidden="true" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M8 10H4v11h16V10h-4M12 15V3m-4 4 4-4 4 4"/></svg>队伍分享图')}</div>
 </div>
 <div class="tm-power" aria-live="polite">
 <div class="tm-powerline"><b>${f(p)}</b><span>${periodView.label}预计能量</span></div>
 <div>${E.maps[t.env.map]?.name||'自选喜好'} · ${r.name}${r.next?'　距'+r.next+' 还差 '+f(r.remaining):''}</div>
 ${tips?'<div class="tp-tips">'+tips+'</div>':''}</div>
 <div class="tm-break">${stack(v)}<div>${v.map((val,i)=>stats(labels[i],f(val),f(p?100*val/p:0,1)+'%')).join('')}</div></div>
 </div>`;
}
function lineup(){
 const t=team(),s=t.env,group=line(),m=E.maps[s.map];
 tm('select').innerHTML=teams.map((a,i)=>opt(i,a.name,index)).join('');
 tm('caption').textContent='出场伙伴 · '+group.idx.length+'/5';
 tm('sessions').innerHTML=t.sessions.length>1?tabs('session',Object.fromEntries(sessions(t).map((x,i)=>[i,clock(x.start)+'–'+clock(x.end)])),slot):'';
 tm('cards').innerHTML=Array.from({length:5},(_,j)=>{
   const i=group.idx[j],h=t.members[i],r=report.members[i];
   if(!h||!r)return `<button class="tm-vacant" data-tm="pick"><b>＋</b><span>添加伙伴</span></button>`;
  return `<div class="tm-partner" data-i="${i}" style="--accent:${tint[i]}">
   <button type="button" data-tm="member" data-i="${i}" class="tm-card" draggable="true" title="编辑 ${esc(h.name)}">
   ${h.config.shiny?'<span class="tm-shiny" aria-label="闪光">✦</span>':''}
   ${img(h.id,70)}<strong>${esc(h.name)}</strong><small>${r.p.specialty}专长 · ${f(periodView.scores[i])}</small>
   <i style="width:${periodView.total?Math.min(100,periodView.scores[i]/periodView.total*100):0}%"></i></button>
   ${adjustments(h,i,s)}</div>`;
 }).join('');
 const conditions=periodView.id==='whistle'?'不受背包上限与露营券影响':(s.camp?'好露营券 · ':'')+'每 '+duration(s.checkHours)+'收取 · 睡眠 '+duration(s.sleepHours);
 tm('environment').innerHTML=`<button data-tm="settings">${m?.name||'自选喜好'} · 场地 +${s.bonus}%　${conditions}</button>${t.demo?'<span>编辑后自动保存</span>':t.members.length>group.idx.length?btn('roster','候补 '+(t.members.length-group.idx.length)):saveFailed?'<span>未保存</span>':'<span>自动保存</span>'}`;
 saveWarning.hidden=!saveFailed&&!recovered;
 saveWarning.innerHTML=(recovered?'<p>有队伍存档无法完整读取，已保留原文件。'+btn('tsRecovery','导出原存档')+'</p>':'')+
   (saveFailed?'<p>'+(otherWindow?'另一窗口已更新队伍。为避免覆盖，本次编辑仅在此页保留，请导出后再刷新。':'当前更改未保存到本机。')+btn('tsExport','导出当前队伍备份')+'</p>':'');
 tm('warnings').innerHTML=[...new Set(periodView.data.warnings||[])].map(x=>'<p>'+esc(x)+'</p>').join('');
}
function paint(){
 api.vitality?.();
 for(const b of tm('tabs').children)b.setAttribute('aria-pressed',String(tab===b.dataset.pane));
 const render=api.views[tab];
 if(render)render();
}
function show(){
 report=sim();plan=M.plan(report,team().env,team().cook);
 refreshPeriod();
}
function go(v){tab=v;paint()}
Object.assign(actions,{
 period:i=>{
   const next=({1:'day',7:'week'})[i]||i;
   if(!Object.hasOwn(periodNames,next))return;
   periodId=next;
   refreshPeriod();
   tm('summary').querySelector('[data-tm="period"][data-i="'+next+'"]')?.focus({preventScroll:true});
 },
 basis:()=>{
   if(periodId==='sunday')edit(t=>t.sundayCooked=!t.sundayCooked);
   else if(periodId!=='whistle')edit(t=>t.cooked=!t.cooked);
 },session:i=>{slot=+i;refreshPeriod()},
 new:()=>create({name:'队伍 '+(teams.length+1),env:team().env},'已新建空队伍'),
 sync:()=>{
   const box=getAtlasHelpers(),list=team().members.map(h=>box.find(a=>a.uid===h.uid));
   if(!list.some(Boolean))return toast('没有已关联的盒中个体。可在成员编辑中存入盒子。');
 edit(t=>{list.forEach((h,i)=>{if(h)t.members[i]=newMember(h.id,{...h.config,fullBag:false},h.uid,h.name,t.members[i].inventory,t.members[i].startEnergy)})},'已同步 '+list.filter(Boolean).length+' 只盒中伙伴');
 }
});
tm('select').onchange=e=>select(+e.target.value);
tm('modal').addEventListener('click',e=>{if(e.target===tm('modal')&&((r)=>e.clientX<r.left||e.clientX>r.right||e.clientY<r.top||e.clientY>r.bottom)(tm('modal').getBoundingClientRect()))close()});
root.addEventListener('click',e=>{
 const b=e.target.closest('button');if(!b)return;
 if(b.dataset.pane){go(b.dataset.pane);return}
 if(b.dataset.tm&&Object.hasOwn(actions,b.dataset.tm))actions[b.dataset.tm](b.dataset.i,b);
});
tm('cards').ondragstart=e=>{const n=e.target.closest('.tm-card');if(n){drag=+n.dataset.i;e.dataTransfer.setData('text/plain',String(drag))}};
tm('cards').ondragover=e=>e.preventDefault();
tm('cards').ondrop=e=>{e.preventDefault();const n=e.target.closest('.tm-partner');if(n&&drag!=null)edit(()=>{const a=line().idx,b=a.indexOf(+n.dataset.i);a.splice(a.indexOf(drag),1);a.splice(b,0,drag)});drag=null};
tm('cards').ondragend=()=>drag=null;
const api=window.TeamUI={tm,root,E,M,dex,art,esc,f,clamp,btn,opt,options,img,tint,clone,env,newMember,squad,sample,team,line,clock,sessions,sim,toast,edit,select,create,discard,add,modal,close,actions,rank,total,stats,stack,foodList,tabs,paint,show,go,views:{},get recovery(){return rescue},get teams(){return teams},get index(){return index},get slot(){return slot},get data(){return report},get plan(){return plan},get period(){return period},project,get periodView(){return periodView},get tab(){return tab},
 removeTeam:()=>edit(()=>{teams.splice(index,1);if(!teams.length)teams.push(squad());index=slot=0},'已移除队伍'),
 importTeams:items=>{const list=items.map(squad);edit(()=>{index=teams.length;teams.push(...list);slot=0},'已导入 '+list.length+' 支队伍')},
 setSlot:v=>slot=v,fields,inventoryModes,inventoryOptions};
document.addEventListener('DOMContentLoaded',()=>{show();api.handleLink?.()});
})();

;
/* team-edit.js */
(() => {
'use strict';
const A=TeamUI,{tm,E,M,dex,esc,f,btn,opt,options,img,clone,env,newMember,team,line,sim,toast,edit,discard,add,modal,close,actions,tabs}=A;
const by=id=>document.getElementById('te-'+id), props=(obj,keys)=>Object.fromEntries(keys.map(k=>[k,obj[k]]));
const field=(label,key,html)=>'<label>'+label+'<select id="te-'+key+'">'+html+'</select></label>';
const number=(label,key,val,min,max,step=1)=>`<label>${label}<input id="te-${key}" type="number" step="${step}" min="${min}" max="${max}" value="${val}" required></label>`;
const bool=(label,key,v)=>`<label class="tm-check"><input type="checkbox" id="te-${key}" ${v?'checked':''}>${label}</label>`;
const small=(n,unit='')=>'<b>'+f(n,1)+unit+'</b>';
const time=v=>A.clock(0,{wake:v});
const hours=v=>Number(v.toFixed(4));
const parse=value=>{const [h,m]=value.split(':').map(Number);return h+m/60};
const unique=v=>[...new Set(v.filter(Boolean))];
const footer=(text='应用设置')=>`<div class="tm-opts tm-foot"><button type="button" data-tm="close">取消</button><button class="tm-primary" type="submit">${text}</button></div>`;
const handoff=document.getElementById('rt-teamlink');
let revision;
function updateLink(){
 const current=revision&&team()===revision.t&&team().members[revision.i]===revision.row;
 if(!current){handoff.hidden=true;return}
 const selected=getRating();
 handoff.hidden=selected.id!==revision.id;
 if(handoff.hidden)return;
 const copy=clone(team());
 copy.members[revision.i]=newMember(selected.id,{...selected.config,fullBag:false},revision.uid,revision.name,revision.inventory,revision.startEnergy);
 const v=A.project(copy,sim(copy)),delta=v.total-A.periodView.total;
 handoff.firstElementChild.textContent=revision.name+' · 队伍'+v.label+'能量 '+(delta>0?'+':'')+f(delta);
}
document.addEventListener('atlas:rating',updateLink);
const navigationObserver=new MutationObserver(()=>{
 if(document.getElementById('rating').hidden||document.getElementById('lab').hidden){revision=null;handoff.hidden=true}
});
for(const id of ['lab','rating'])navigationObserver.observe(document.getElementById(id),{attributes:true,attributeFilter:['hidden']});
document.getElementById('rt-tosquad').onclick=()=>{
 updateLink();if(handoff.hidden)return;
 const selected=getRating(),v=revision;
 document.querySelector('#lab-nav [href="#team"]').click();
 edit(t=>t.members[v.i]=newMember(selected.id,{...selected.config,fullBag:false},v.uid,v.name,v.inventory,v.startEnergy),'已更新 '+v.name+' 的队伍配置');
 revision=null;handoff.hidden=true;
};
let mode='dex',matches=[],replace=-1,reserve=false,query='',editing,draft,active;
function picker(i,bench){
 replace=i;reserve=bench;query='';mode=getAtlasHelpers().length?'box':'dex';
 modal(bench?'添加候补':i>=0?'选择替换伙伴':'添加出场伙伴',`<div class="tm-row"><div id="te-src"></div>${btn('rated','使用正在评级的个体')}</div><input type="search" id="te-query" placeholder="昵称、宝可梦、编号或主技能" aria-label="搜索伙伴"><div id="te-choices"></div>`);
 by('query').oninput=e=>{query=e.target.value.trim().toLowerCase();list()};list();
 if(innerWidth>=760)by('query').focus();
}
function list(){
 by('src').innerHTML=tabs('origin',{dex:'图鉴',box:'盒子',roster:'队内候补'},mode);
 let l=mode==='box'?getAtlasHelpers():mode==='roster'?team().members.map((h,i)=>({...h,idx:i})).filter(h=>!line().idx.includes(h.idx)):AtlasDex;
 matches=l.filter(h=>{const p=dex.get(h.id);return [h.name,p.name,p.traditional,p.english,p.skill,p.id,p.number,p.specialty].join(' ').toLowerCase().includes(query.replace(/^#0*/,''))});
 by('choices').innerHTML=matches.map((h,i)=>`<button data-tm="choose" data-i="${i}">${img(h.id,48)}<b>${esc(h.name)}</b><small>${h.config?'Lv.'+h.config.level+' · ':''}${dex.get(h.id).specialty}</small></button>`).join('')||'<p>没有匹配的伙伴。可以从图鉴选择。</p>';
}
function start(i){
 active=+i;editing=clone(team().members[i]);member();
}
function editedMember(uid){
 return newMember(editing.id,editing.config,uid,editing.name,editing.inventory,editing.startEnergy);
}
function member(){
 const settings=team().env;
 const p=dex.get(editing.id),c=editing.config, available=(p.previous?[p.previous]:[]).concat(p.next||[]);
 modal('编辑伙伴',`<form id="te-member">
 <div class="tm-row"><div class="tm-opts">${img(p.id,58)}<div><h3>${p.name}</h3><small>${p.type} · ${p.specialty}专长</small></div></div>
 <div class="tm-opts">${btn('switch','替换')}${btn('inspect','查看评级')}</div></div>
 <div class="tm-live" id="te-diff"></div>
 <div class="tm-fields">
 <label>昵称<input id="te-name" maxlength="30" value="${esc(editing.name)}"></label>
 ${number('等级','level',c.level,1,100)}
 ${field('个人背包模式','bag',A.inventoryOptions(editing.inventory))}
 <label>个人起始活力 %<input id="te-member-energy" type="number" inputmode="decimal" min="0" max="150" step="any" placeholder="跟随队伍 · ${settings.startEnergy}%" value="${editing.startEnergy??''}" ${settings.dynamicEnergy?'':'disabled'}></label>
 ${field('性格','nature',E.natures.map(n=>opt(n.id,n.up?n.name+' '+n.description:n.name,c.nature)).join(''))}
 ${number('主技能等级','skillLevel',c.skillLevel,1,8)}
 ${field('实际进化次数','evolutions',Array.from({length:E.defaultConfig(p).evolutions+1},(_,i)=>opt(i,i+' 次',c.evolutions)).join(''))}
 ${p.id==='151'?field('主技能','skillId',E.mew.map(x=>opt(x.id,x.name,c.skillId)).join('')):''}
 ${field('睡眠缎带','ribbon',E.ribbonHours.map(v=>opt(v,v?v+' 小时':'无',c.ribbon)).join(''))}
 ${number('基础持有上限 · 0 自动','carryBase',c.carryBase,0,150)}
 ${[1,30,60].map((v,i)=>field('Lv.'+v+' 食材','food'+i,p.ingredients[v].map(([k,n],j)=>opt(j,KitchenData.foods[k]+' ×'+n,c.slots[i])).join(''))).join('')}</div>
 <p>${settings.dynamicEnergy?'个人起始活力可填 0–150，留空跟随队伍。':'全队固定活力 '+settings.startEnergy+'%，切回动态模式后恢复个人设置。'}</p>
 <h4>副技能</h4><div class="tm-fields">${E.levels.map((v,i)=>field('Lv.'+v,'sub'+i,E.subskills.map(l=>opt(l.id,l.name,c.subskills[i])).join(''))).join('')}</div>
 ${available.length?'<div class="tm-opts">切换形态 '+available.filter(id=>dex.has(id)).map(id=>btn('form',dex.get(id).name,id)).join('')+'</div>':''}
 <details><summary>更多操作</summary><div class="tm-opts">${btn('left','前移')}${btn('right','后移')}${btn('double','复制')}${btn('savebox',editing.uid?'另存入盒子':'存入盒子')}${btn('shareone','分享个体')}${btn('remove','移除成员','','tm-red')}</div></details>
 ${footer('保存到队伍')}</form>`);
 function preview(){
   for(const k of ['level','nature','evolutions','carryBase','skillLevel','skillId','ribbon'])if(by(k))c[k]=by(k).value;
   c.slots=[0,1,2].map(i=>+by('food'+i).value);
   c.subskills=E.levels.map((v,i)=>by('sub'+i).value);
   E.levels.forEach((v,i)=>{for(const x of by('sub'+i).options)x.disabled=!!x.value&&c.subskills.some((q,j)=>i!==j&&q===x.value)});
   editing.name=by('name').value.trim()||p.name;
   editing.inventory=by('bag').value||undefined;
   const energy=by('member-energy');
   if(!energy.disabled && energy.validity.valid)editing.startEnergy=energy.value===''?undefined:energy.valueAsNumber;
   const temp=clone(team());temp.members[active]=editedMember(editing.uid);
   const v=A.project(temp,sim(temp)),diff=v.total-A.periodView.total;
   by('diff').innerHTML=v.label+'能量 '+small(v.scores[active])+'　全队变化 '+'<b>'+(diff>0?'+':'')+f(diff)+'</b>'+
     (v.id==='whistle'?'':'　技能触发 '+small(v.data.members[active].skills*v.n)+' 次');
 }
 by('member').oninput=preview;
 by('member').onsubmit=e=>{e.preventDefault();preview();close();edit(t=>t.members[active]=editedMember(editing.uid),'伙伴配置已更新')};
 preview();
}
const types=Object.keys(E.berryBase),favorites=Object.fromEntries(AtlasDex.map(p=>[p.type,p.fruit]));
function environment(a){
 draft=clone(a);
 const d=draft;
 modal('队伍计算设定',`<form id="te-env"><div class="tm-row"><strong>仅应用于当前队伍</strong><div class="tm-opts">${btn('pull','沿用评级参数')}${btn('push','同步到评级')}${btn('default','重置')}</div></div>
 <h4>岛屿与加成</h4><div class="tm-fields">
 ${field('研究岛屿','map',opt(0,'按个体喜好',d.map)+Object.entries(E.maps).map(([k,x])=>opt(k,x.name,d.map)).join(''))}
 ${number('场地加成 %','bonus',d.bonus,0,100)}
 ${field('技能发动率','skillBoost',[1,1.25,1.5].map(v=>opt(v,'× '+v,d.skillBoost)).join(''))}
 ${bool('好露营券','camp',d.camp)}</div><div id="te-fruit"></div>
 <h4>活力与收取</h4><div class="tm-fields">
 <label>起床时间<input type="time" id="te-wake" value="${time(d.wake)}" required></label>
 ${number('睡眠时长 · 小时','sleepHours',hours(d.sleepHours),0,24,'any')}
 ${number('清醒时收取间隔 · 小时','checkHours',hours(d.checkHours),.25,24,'any')}
 ${field('默认背包模式','inventory',options(A.inventoryModes,d.inventory))}
 ${field('活力模式','dynamicEnergy',options({1:'按时间与回复变化',0:'固定活力'},+d.dynamicEnergy))}
 ${number('起始或固定活力 %','startEnergy',d.startEnergy,0,150,'any')}
 ${bool('技能计入保底','pityMode',d.pityMode)}</div>
 <p>收取间隔最短 15 分钟（0.25 小时）。动态模式支持在伙伴详情中单独指定起始活力。固定模式全队使用同一数值。</p>
 <p>始终满包时，常规帮忙只收树果，不采食材、不触发技能。无上限时忽略容量。</p>
 ${team().members.some(h=>h.inventory)?bool('将单独设置的 '+team().members.filter(h=>h.inventory).length+' 只伙伴也改为跟随队伍','reset-bags',false):''}
 <details><summary>活动加成与已解锁食材</summary>
 <div class="tm-fields">${number('每次树果额外数量','berryBonus',d.berryBonus,0,10)}${number('每次食材额外数量','foodBonus',d.foodBonus,0,10)}</div>
 <div class="tm-row">随机获取的食材范围 ${btn('foods-all','全选')}</div>
 <div id="te-unlocked" class="tm-fields">${M.keys.map(k=>bool(img(k,22,'food')+KitchenData.foods[k],'unlock'+k,d.unlockedFoods.includes(+k))).join('')}</div>
 <p>仅影响随机获取食材的技能。至少保留一种食材。</p></details>
 <details><summary>三餐时间</summary><div class="tm-fields">${d.meals.map((v,i)=>number(['早餐','午餐','晚餐'][i]+' · 起床后小时','meal'+i,v,0,23.75,.25)).join('')}</div></details>
 ${footer()}</form>`);
 function fruit(){
   const map=E.maps[+by('map').value],fixed=map?.types.length,fav=fixed?map.types:d.favTypes;
   by('fruit').innerHTML=!map?'<p>采用每个成员在个体评级中的喜好设置。</p>':fixed?'<p>喜好属性　'+fav.join('、')+'</p>':
    '<div class="tm-fields">'+[0,1,2].map(i=>field(['首选树果','喜好树果 2','喜好树果 3'][i],'fav'+i,opt('','未指定',fav[i])+types.map(t=>opt(t,t+' · '+favorites[t],fav[i])).join(''))).join('')+'</div>'+
    (map.boost?'<p>首选属性提速 '+map.boost+'%，非喜好属性间隔增加 '+map.penalty+'%。</p><div id="te-ex"></div>':'');
   if(by('ex')){
     const ex=()=>{
       const current=unique([0,1,2].map(i=>by('fav'+i).value));
       by('ex').innerHTML=current.map(t=>'<div class="tm-row"><b>'+t+' · '+favorites[t]+'</b><div class="tm-opts">'+bool('食材 +1','exFood'+t,d.exFood.includes(t))+bool('树果 ×2.4','exBerry'+t,d.exBerry.includes(t))+'</div></div>').join('');
     };
     by('ex').onchange=()=>{for(const k of ['exFood','exBerry'])d[k]=types.filter(t=>by(k+t)?.checked)};
     for(const i of [0,1,2])by('fav'+i).onchange=ex;
     ex();
   }
 }
 by('map').onchange=fruit;fruit();
 by('env').onsubmit=e=>{e.preventDefault();if(!collect())return;const reset=by('reset-bags')?.checked;close();edit(t=>{
   t.env=env(draft);
   if(reset)t.members.forEach(h=>{h.inventory=undefined});
 },'队伍设定已应用')};
}
function collect(){
 if(!by('env').reportValidity())return false;
 draft.unlockedFoods=M.keys.filter(k=>by('unlock'+k).checked).map(Number);
 if(!draft.unlockedFoods.length){by('unlocked').closest('details').open=true;by('unlock1').focus();by('unlock1').setCustomValidity('请至少选择一种食材');by('unlock1').reportValidity();by('unlocked').onchange=()=>by('unlock1').setCustomValidity('');return false}
 for(const k of ['map','bonus','berryBonus','foodBonus','startEnergy','skillBoost'])draft[k]=+by(k).value;
 // Preserve exact minute fractions unless the duration itself has changed.
 for(const k of ['sleepHours','checkHours'])if(hours(draft[k])!==+by(k).value)draft[k]=+by(k).value;
 draft.dynamicEnergy=!!+by('dynamicEnergy').value;draft.energy=draft.startEnergy;
 draft.camp=by('camp').checked;draft.pityMode=by('pityMode').checked;draft.inventory=by('inventory').value;
 draft.wake=parse(by('wake').value);draft.meals=[0,1,2].map(i=>+by('meal'+i).value);
 if(by('fav0'))draft.favTypes=unique([0,1,2].map(i=>by('fav'+i).value));
 for(const k of ['exFood','exBerry'])draft[k]=draft.favTypes.filter(t=>by(k+t)?.checked);
 return true;
}
function move(step){
 const ids=line().idx,j=ids.indexOf(active);
 if(j<0||j+step<0||j+step>=ids.length)return;
 close();edit(()=>{[ids[j],ids[j+step]]=[ids[j+step],ids[j]]});
}
function recommend(){
 modal('智能补位',`<p>按快速估算比较候选加入前后的原料日能量，选用后按全天活力重新计算。满员时试算替换，轮换中的同一成员会一并更新。</p>
 <div class="tm-fields">${field('候选来源','source',options({box:'我的盒子',dex:'图鉴 · 中性 Lv.60'},getAtlasHelpers().length?'box':'dex'))}
 ${field('目标位置','target',(line().idx.length<5&&team().members.length<10?opt(-1,'空位',-1):'')+line().idx.map(i=>opt(i,'替换 '+team().members[i].name)).join(''))}</div><div id="te-list"></div>`);
 function run(){
   replace=+by('target').value;
   if(!by('target').options.length){by('list').textContent='已达 10 只上限，请从候补中选择。';return}
   const current=team(),deck=by('source').value==='box'?getAtlasHelpers().filter(h=>!current.members.some(r=>r.uid===h.uid)):AtlasDex;
   const base=sim(current,true).totals.total;
   matches=deck.map(h=>{
     const alt=clone(current), m=newMember(h.id,h.config,h.uid,h.name);
     if(replace<0)alt.sessions[A.slot].idx.push(alt.members.push(m)-1);else alt.members[replace]=m;
     const r=sim(alt,true);
     return {...m,delta:r.totals.total-base};
   }).sort((a,b)=>b.delta-a.delta).slice(0,6);
   by('list').innerHTML=matches.map((h,i)=>`<div class="tm-row tm-candidate"><div class="tm-opts">${img(h.id,38)}${esc(h.name)}</div><div class="tm-opts"><b>${h.delta>0?'+':''}${f(h.delta)}</b>${btn('choose','选用',i)}</div></div>`).join('')||'<p>盒子中暂无可用候选，可切换到图鉴。</p>';
 }
 reserve=false;by('source').onchange=by('target').onchange=run;run();
}
Object.assign(actions,{
 roster:()=>{picker(-1,true);mode='roster';list()},pick:()=>picker(-1,false),bench:()=>picker(-1,true),member:start,origin:i=>{mode=i;list()},switch:()=>picker(active,false),
 choose:i=>{
   const h=matches[i];if(h.idx!=null){
     if(reserve||replace>=0&&!line().idx.includes(replace)||replace<0&&line().idx.length>=5){start(h.idx);return}
     close();edit(()=>{if(replace<0)line().idx.push(h.idx);else line().idx[line().idx.indexOf(replace)]=h.idx},'阵容已更新');return
   }
   if(add(newMember(h.id,h.config,h.uid,h.name,h.inventory,h.startEnergy),replace,reserve))close();
 },
 rated:()=>{const {id,config}=getRating();if(add(newMember(id,config),replace,reserve))close()},
 remove:()=>{close();edit(t=>discard(t,active),'已从所有时段移除该伙伴')},
 double:()=>{if(by('member').reportValidity()&&add(editedMember(),-1,line().idx.length===5))close()},
 left:()=>move(-1),right:()=>move(1),shareone:()=>{if(by('member').reportValidity())A.shareMember(active,editedMember())},
 inspect:()=>{
   if(!by('member').reportValidity())return;
   const t=team(),v=A.periodView;
   const party=(line().idx.includes(active)?line():t.sessions.find(s=>s.idx.includes(active)))?.idx||[];
   const hb=party.filter(i=>i!==active&&A.data.members[i].active.includes('helperBonus')).length;
   const fullBag=(editing.inventory||t.env.inventory)==='full'&&E.canFullBag(dex.get(editing.id));
   close();revision={t,row:t.members[active],i:active,id:editing.id,name:editing.name,inventory:editing.inventory,uid:editing.uid,startEnergy:editing.startEnergy};
   const energy=t.env.dynamicEnergy?editing.startEnergy??t.env.startEnergy:t.env.startEnergy;
   visitRating(editing.id,{...editing.config,...props(t.env,A.fields),energy,hb,fullBag,hours:v.hours},editing.uid)
 },
 form:id=>{
   if(!by('member').reportValidity())return;
   const before=dex.get(editing.id),p=dex.get(id),c=editing.config;
   const diff=E.defaultConfig(p).evolutions-E.defaultConfig(before).evolutions;
   editing=newMember(id,{...c,evolutions:+c.evolutions+diff,skillLevel:+c.skillLevel+diff},undefined,editing.name===before.name?p.name:editing.name,editing.inventory,editing.startEnergy);member();
 },
 savebox:()=>{if(!by('member').reportValidity())return;const uid=saveAtlasHelper(editing.id,editing.config,undefined,editing.name);if(uid){close();edit(t=>t.members[active]=editedMember(uid),'已关联新存档')}},
 'foods-all':()=>{M.keys.forEach(k=>by('unlock'+k).checked=true);by('unlock1').setCustomValidity('')},
 settings:()=>environment(team().env),pull:()=>{const cfg=getRating().config;environment(env({...team().env,...props(cfg,A.fields),startEnergy:cfg.energy}))},
 push:()=>{if(!collect())return;const cur=getRating();openRating(cur.id,{...cur.config,...props(env(draft),A.fields)});close();edit(t=>t.env=env(draft),'已同步到个体评级')},
 default:()=>environment(env()),draft:recommend
});
})();

;
/* team-report.js */
(() => {
 'use strict';
 const A=TeamUI,{tm,tabs,team,esc,f,btn,img,tint,stats,foodList,stack,rank,opt,options,clock,sim,clone}=A;
 const pane=tm('pane');
 let state='all',details=false,source='member',metric='total',who=-1,mark=12,base=0,duration=168,weekday=0;
 const table=(cols,rows)=>`<div class="tm-scroll"><table><thead><tr>${cols.map(x=>'<th>'+x+'</th>').join('')}</tr></thead><tbody>${rows.map(r=>'<tr>'+r.map(x=>'<td>'+x+'</td>').join('')+'</tr>').join('')}</tbody></table></div>`;
 A.table=table;
 const hmin=v=>Number.isFinite(v)?Math.floor(v)+' 时 '+Math.floor(v%1*60)+' 分':'—';
 function breakdown(v,state){
   const grouped={};
   function add(k,n){grouped[k]=(grouped[k]||0)+n}
   for(const [i,m] of v.data.members.entries()){
     const x=state==='all'?m:m[state];
     if(source==='member')add((i+1)+' · '+m.name,v.score(x));
     if(source==='skill')add(m.skillName||m.p.skill,x.skillEnergy*v.n);
     if(source==='food')for(const [k,n] of Object.entries(x.ingredients))add(KitchenData.foods[k],n*AtlasEval.foodBase[k]*(1+team().env.bonus/100)*v.foodFactor);
     if(source==='berry')for(const [k,n] of Object.entries(x.berryEnergies))add(k,n*v.n);
   }
   if((source==='member'||source==='food')&&state==='all'&&v.unassigned)add('库存料理',v.unassigned);
   const entries=Object.entries(grouped).sort((a,b)=>b[1]-a[1]).filter(([,n])=>n>0);
   const total=entries.reduce((a,b)=>a+b[1],0);
   return '<div class="tm-bars">'+entries.map(([k,n],i)=>`<div><span>${esc(k)}</span><i><em style="background:${tint[i%10]};width:${100*n/entries[0][1]}%"></em></i><strong>${f(n)}</strong><small>${f(n/total*100,1)}%</small></div>`).join('')+'</div>'+(entries.length?'':'<p>此分类没有直接能量贡献。</p>');
 }
 function report(){
   const v=A.periodView,whistle=v.id==='whistle',s=whistle?'all':state;
   if(whistle&&source==='skill')source='member';
   const b=v.data,a=s==='all'?b.totals:b.totals[s],n=v.n,ms=b.members.filter(m=>!whistle||m.activeHours);
   const cols=['成员',v.cooked?'折算能量':'总能量','树果','食材',...(whistle?[]:['技能触发']),'帮忙次数'];
   if(details)cols.push('树果能量','食材原值','间隔',...(whistle?['食材率']:['技能能量','协助贡献¹','活力系数','持有','满包时间','醒来有技能','平均活力','技能回复量','碎片','活动树果','活动能量','额外帮忙','满包帮忙','技能树果','技能食材','技能率','含保底技能率']));
   const rows=ms.map(m=>{
     const x=s==='all'?m:m[s];
     const r=[`<button class="tm-name" data-tm="member" data-i="${m.index}">${img(m.id,30)}${esc(m.name)}</button>`,f(v.score(x)),f(n*x.berryCount,1),f(n*x.foodCount,1),...(whistle?[]:[f(n*x.skills,2)]),f(n*x.helps,1)];
     if(details){
       r.push(f(n*x.berryEnergy),f(n*x.foodEnergy),x.interval?f(x.interval,1)+' 秒':'—');
       if(whistle)r.push(f(m.foodRate,2)+'%');
       else r.push(f(n*x.skillEnergy),f(n*x.indirect),f(m.energyMultiplier,2),f(m.carry),m.inventory==='full'?'已满':m.inventory==='infinite'?'不限':hmin(m.timeToFull),f(m.wakeReady,1)+'%',f(m.energyAvg,1)+'%',f(n*x.healing,1),f(n*x.shards),f(n*x.eventBerries,1),f(n*x.eventBerryEnergy),f(n*x.extraHelps,1),f(n*x.overflowHelps,1),f(n*x.skillBerryCount,1),f(n*x.skillFoodCount,1),f(m.skillRate,2)+'%',f(m.effectiveSkillRate,2)+'%');
     }
     return r;
   });
   const extras=[['帮手奖励',b.bonuses.hb],['活力回复',b.bonuses.energy],['碎片奖励',b.bonuses.dream],['研究经验',b.bonuses.expR],['睡眠经验',b.bonuses.expSleep]].filter(([,v])=>v).map(([k,v])=>k+' ×'+v);
   const menu=v.id==='sunday'&&v.cooked?`<div class="tp-menu">${v.meals.map((x,i)=>`<div><small>${M.times[i]}餐 · 大成功 ${f(x.chance*100,1)}%</small><strong>${esc(x.r?.name||(x.filled?'散装食材':'未安排'))}</strong><span>${f(x.expected)} 能量</span></div>`).join('')}</div>`:'';
   const groups={member:'成员',berry:'树果',food:'食材'};
   if(!whistle)groups.skill='技能';
   pane.innerHTML=`<div class="tm-row">${whistle?'<h3>一次帮手哨</h3>':tabs('state',{all:'全部',awake:'清醒',asleep:'睡眠'},s)}${btn('details',details?'收起细节':'全部指标')}</div>
   <div class="tm-metrics">${stats('树果 · 颗',f(n*a.berryCount,1))}${stats('食材 · 份',f(n*a.foodCount,1))}${whistle?stats('当前出场',ms.length+' / 5'):stats('技能 · 次',f(n*a.skills,1))}${stats('帮忙 · 次',f(n*a.helps,1))}</div>
   ${whistle?'<p>树果和每档食材分别取整。计入帮手奖励，不计露营、满包、活动增量或主技能。</p>':''}
   ${menu}
   ${extras.length?'<p>同时生效上限　'+extras.join('　')+'</p>':''}
   ${rows.length?table(cols,rows):'<p>添加伙伴后即可查看产出。</p>'}
   ${v.cooked?'<p>料理能量按各成员的原料能量占比分摊。'+(v.unassigned?'当前仅使用库存或额外补给，料理能量不分摊给队员。':'')+'</p>':''}
   ${details&&!whistle?'<p>¹ 间接帮忙、技能产物与活动增量已计入树果和食材。活力、满包与醒来状态为单日参考。</p>':''}
   <div class="tm-row tm-gap"><h4>${v.label}能量贡献</h4>${tabs('group',groups,source)}</div>
   ${breakdown(v,s)}
   <details><summary>食材清单与帮忙概率</summary><div class="tm-opts">${foodList(Object.fromEntries(Object.entries(a.ingredients).map(([k,q])=>[k,n*q])))||'暂无食材'}</div>
   ${ms.map(m=>{
     const x=s==='all'?m:m[s];
     return `<h4>${esc(m.name)} · 食材率 ${f(m.foodRate,2)}%${whistle?'':' · 技能率 '+f(m.skillRate,2)+'%'}</h4>`+table(['一次帮忙','数量','概率',v.label+'次数'],m.distribution.map(d=>[d.kind==='berry'?d.id:KitchenData.foods[d.id],f(d.qty,2),f(d.probability,2)+'%',f(n*(d.kind==='berry'?x.berryHelps:x.foodHelps/(m.distribution.length-1)),2)]));
   }).join('')}</details>
   ${whistle?'':`<details><summary>技能效果与估算范围</summary>${table(['成员','主技能',v.label+'触发',v.label+'扩锅','大成功加成','额外帮忙'],ms.map(m=>{
     const x=s==='all'?m:m[s];
     return [esc(m.name),esc(m.skillName||m.p.skill)+' Lv.'+m.skillLevel,f(n*x.skills,2),f(n*x.pot,1),f(n*x.crit,1)+'%',f(n*x.extraHelps,1)];
   }))}<p>${(b.warnings||[]).map(esc).join('　')}</p></details>`}`;
 }
 // The team engine returns one day. Repeat cumulative counters at daily
 // boundaries while keeping instantaneous energy and skill readiness intact.
 function atHour(v,h,key='total',member=-1,dayOverride=null){
   const a=member<0?v.data:v.data.members[member],raw=member<0?a.totals:a;
   const days=Math.max(0,Math.ceil(h/24)-1),local=h-24*days;
   const lo=Math.floor(local),frac=local-lo;
   const start=a.hourly[lo],end=a.hourly[lo+1]||start;
   const sample=k=>start[k]+(end[k]-start[k])*frac;
   if(key==='energy'||key==='ready')return sample(key);
   const sum=k=>days*raw[k]+sample(k);
   if(key!=='total'||!v.cooked)return sum(key);
   let meal=0;
   if(dayOverride===null){
     for(let from=0;from<=h;from+=v.hours){
       for(const x of v.meals)if(from+x.at<=h&&from<h)meal+=x.expected;
     }
   }else{
     const times=team().env.meals;
     for(let i=0;i<Math.ceil(h/24);i++)for(let j=0;j<3;j++){
       if(24*i+times[j]<=h)meal+=A.plan.slots[((dayOverride+i)%7)*3+j].expected;
     }
   }
   const fraction=member<0?1:v.data.totals.foodEnergy?raw.foodEnergy/v.data.totals.foodEnergy:0;
   return sum('berryEnergy')+sum('skillEnergy')+meal*fraction;
 }
 let chartPeriod='';
 function forecast(){
   const v=A.periodView;
   const energy=base+atHour(v,duration,'total',-1,weekday<0?null:weekday);
   const r=rank(energy);
   tm('projection').innerHTML=`<b>${f(energy)}　${r.name}</b><span>${r.next?'距'+r.next+' 还差 '+f(r.remaining):''}　${v.cooked?'计入排程料理':'按食材原料'} · ${v.id==='whistle'?'使用一次帮手哨':'起床后 '+f(duration,2)+' 小时'}</span>`;
 }
 const metrics={total:'累计能量',energy:'活力',ready:'技能就绪概率',skills:'累计发动次数',helps:'累计帮忙次数',level:'等级收益'};
 function chart(){
   const v=A.periodView,b=v.data,t=team(),whistle=v.id==='whistle',week=v.id==='week';
   if(chartPeriod!==v.id){
     chartPeriod=v.id;
     mark=metric==='level'?8:v.hours;
     duration=v.hours;
     weekday=v.id==='day'?-1:v.id==='sunday'?6:0;
   }
   const available=whistle?{total:'累计能量',helps:'累计帮忙次数',level:'等级收益'}:metrics;
   if(!available[metric])metric='total';
   const lv=metric==='level',pct=['energy','ready'].includes(metric);
   if(who>=b.members.length||whistle&&who>=0&&!b.members[who].activeHours)who=-1;
   const all=who<0;
   const levels=[1,10,20,25,30,40,50,55,60,65,70,80,90,100];
   const vals=lv?levels.map(level=>{
     const copy=clone(t);for(const h of copy.members)h.config.level=level;
     const result=A.project(copy,sim(copy));
     return all?result.total:result.scores[who];
   }):Array.from({length:v.hours+1},(_,i)=>atHour(v,i,metric,who));
   const max=Math.max(pct?100:1,...vals)*1.05;
   const points=vals.map((q,i)=>[50+564*i/(vals.length-1),165-q*147/max]);
   const path=points.map(q=>q.join(',')).join(' ');
   const label=(i,short=false)=>lv?'Lv.'+levels[i]:whistle?i+' 小时':week?(i===168?'满 7 天':'周'+M.days[Math.floor(i/24)]+(short?'':' '+clock(i))):clock(i);
   const ticks=lv?[0,3,6,9,13]:week?[0,24,48,72,96,120,144,168]:whistle?[0,1,2,3]:[0,6,12,18,24];
   const sleepWidth=564*t.env.sleepHours/v.hours;
   const shadow=whistle||lv?'':Array.from({length:v.n},(_,i)=>`<rect x="${50+(i+1)*564/v.n-sleepWidth}" y="18" width="${sleepWidth}" height="147" fill="#e9edfe"/>`).join('');
   const svg=`<svg class="tm-curve" viewBox="0 0 642 197" role="img" aria-label="${metrics[metric]}">
     <defs><linearGradient x2="0" y2="1" id="tm-fade"><stop stop-color="#719afd" stop-opacity=".3"/><stop offset="1" stop-color="#719afd" stop-opacity=".02"/></linearGradient></defs>
     ${[0,1,2,3].map(i=>`<path d="M50 ${165-49*i}h564" stroke="#e3eaf6"/><text x="44" y="${169-49*i}" text-anchor="end">${max>9999?f(i/3*max/1000,1)+'k':f(i/3*max,1)}</text>`).join('')}
     ${shadow}
     <polygon points="50,165 ${path} 614,165" fill="url(#tm-fade)"/><polyline points="${path}" stroke="#4163d6" stroke-width="3" fill="none" stroke-linejoin="round"/>
     ${ticks.map(i=>`<text x="${points[i][0]}" y="187" text-anchor="middle">${label(i,true)}</text>`).join('')}
     <line id="tm-cross" y1="17" y2="165" stroke="#5573bf" stroke-dasharray="3,4"/><circle id="tm-dot" fill="#3157d2" stroke="#fff" stroke-width="2" r="5"/></svg>`;
   pane.innerHTML=`<div class="tm-row"><h3>${lv?'全队统一等级 · '+v.label+'能量':v.label+'趋势 · '+v.hours+' 小时'}</h3>
     <div class="tm-opts"><select id="tm-metric" aria-label="报告指标">${options(available,metric)}</select>
     <select id="tm-who" aria-label="查看成员">${opt(-1,'全队'+(pct?'平均':''),who)}${b.members.filter(m=>!whistle||m.activeHours).map(m=>opt(m.index,m.name,who)).join('')}</select></div></div>
     <div class="tm-chart"><strong id="tm-hover"></strong>${svg}<input aria-label="曲线取样点" id="tm-range" type="range" min="0" max="${vals.length-1}" step="1"></div>
     <p>${lv?'横轴按关键等级分段，Lv.70 以上为推演。':whistle?'按一次帮手哨的预估产量均匀展开，实际一次性领取。':'阴影为睡眠时段，技能就绪率显示收取前状态。'}${v.cooked?'计入三餐排程，队员按原料贡献分摊。':'按食材原值计入能量。'}</p>
     <h3>卡比兽能量预测</h3>
     <div class="tm-fields"><label>${whistle?'使用前已有能量':'起床时已有能量'}<input id="tm-base" type="number" min="0" max="9999999999" value="${base}"></label>
     ${whistle?'':`<label>起始日<select id="tm-day">${v.id==='day'?opt(-1,'单日均值',weekday):''}${M.days.map((x,i)=>opt(i,'周'+x,weekday)).join('')}</select></label>
     <label>预测时长（小时）<input id="tm-duration" type="number" min="0" step=".25" max="168" value="${duration}"></label>`}</div>
     <div id="tm-projection" class="tm-live"></div>`;
   tm('metric').onchange=e=>{metric=e.target.value;mark=metric==='level'?8:v.hours;chart()};
   tm('who').onchange=e=>{who=+e.target.value;chart()};
   const probe=i=>{
     mark=Math.max(0,Math.min(vals.length-1,i));const [x,y]=points[mark];
     tm('hover').textContent=label(mark)+'　'+metrics[metric]+'　'+f(vals[mark],2)+(pct?'%':'');
     tm('range').value=mark;tm('dot').setAttribute('cx',x);tm('dot').setAttribute('cy',y);
     for(const k of ['x1','x2'])tm('cross').setAttribute(k,x);
   };
   const svgEl=pane.querySelector('.tm-curve');
   svgEl.onpointermove=svgEl.onpointerdown=e=>{const box=svgEl.getBoundingClientRect();probe(Math.round(((e.clientX-box.left)/box.width*642-50)/564*(vals.length-1)))};
   tm('range').oninput=e=>probe(+e.target.value);probe(mark);
   tm('base').oninput=e=>{base=A.clamp(e.target.value,0,9999999999,0);forecast()};
   if(!whistle)tm('day').onchange=e=>{weekday=+e.target.value;forecast()};
   if(!whistle)tm('duration').oninput=e=>{duration=A.clamp(e.target.value,0,168,0);forecast()};
   forecast();
 }
 const M=A.M;
 Object.assign(A.views,{report,chart});
 Object.assign(A.actions,{state:v=>{state=v;report()},details:()=>{details=!details;report()},group:v=>{source=v;report()}});
})();

;
/* team-kitchen.js */
(() => {
 'use strict';
 const A=TeamUI,{tm,team,M,E,stats,tabs,f,edit,btn,opt,options,modal,close,foodList,actions,img}=A;
 const by=k=>document.getElementById('tk-'+k);
 const names={0:'全部类别试算',1:'咖喱与浓汤',2:'沙拉',3:'点心与饮料'};
 let section='schedule',goal=500000,from=0,banked=0,focusDay=0;
 function settings(){
   const c=team().cook;
   const field=(label,k,min,max,step=1)=>`<label>${label}<input type="number" name="${k}" value="${c[k]}" min="${min}" max="${max}" step="${step}" required></label>`;
   modal('料理设定',`<form id="tk-options"><div class="tm-fields">
   <label>食材供给<select name="mode">${options(M.modeLabels,c.mode)}</select></label>
   ${field('基础锅容量','cap',1,999)}${field('默认食谱等级','level',1,70)}
   ${field('活动锅容量倍率','potMult',.1,5,.05)}${field('料理能量倍率','mult',.1,5,.05)}
   ${field('初始大成功加成 %','extra',0,70,.1)}${field('平日大成功率 %','baseRate',0,100,.1)}${field('周日大成功率 %','sunRate',0,100,.1)}
   <label class="tm-check"><input type="checkbox" name="bottomless" ${c.bottomless?'checked':''}>锅容量无上限</label>
   <label class="tm-check"><input type="checkbox" name="fill" ${c.fill?'checked':''}>空位填入剩余食材</label></div>
   <details><summary>初始库存</summary>${btn('pull-food','读取料理规划的背包')}<div class="tm-fields">${M.keys.map(k=>`<label>${KitchenData.foods[k]}<input name="food${k}" type="number" min="0" max="99999" value="${c.inventory[k]}" required></label>`).join('')}</div></details>
   <details><summary>指定各食谱等级</summary><p>留空沿用默认等级。本周可用食谱按类别筛选。</p><div class="tm-fields">${KitchenData.recipes.filter(r=>!c.type||r.type===c.type).map(r=>`<label>${r.name}<input name="lv${r.id}" type="number" min="1" max="70" value="${c.levels[r.id]||''}" placeholder="默认等级"></label>`).join('')}</div></details>
   <div class="tm-foot tm-opts">${btn('close','取消')}<button class="tm-primary" type="submit">应用设定</button></div></form>`);
   by('options').onsubmit=e=>{
     e.preventDefault();const vals=Object.fromEntries(new FormData(e.target));
     close();edit(t=>{
       const next=Object.assign({},t.cook,vals,{bottomless:!!vals.bottomless,fill:!!vals.fill});
       for(const k of M.keys)next.inventory[k]=+vals['food'+k];
       for(const v of A.plan.coverage)next.levels[v.id]=+vals['lv'+v.id];
       t.cook=M.normalize(next);
     },'已更新料理设定');
   };
 }
 function schedule(c,p){
   const choices=[...p.coverage].sort((a,b)=>a.size-b.size);
   return `<div class="tm-row">${btn('autofill','重新推荐')}${btn('freeze','锁定本周菜单')}${btn('pack','送到料理规划')}</div>
   <div id="tk-days">${M.days.map((d,i)=>`<button data-tm="mealDay" aria-label="周${d}" aria-pressed="${i===focusDay}" data-i="${i}">${d}</button>`).join('')}</div>
   <div class="tm-scroll"><table class="tk-table"><thead><tr><th>周</th><th>早餐</th><th>午餐</th><th>晚餐</th></tr></thead><tbody>${M.days.map((d,i)=>'<tr class="'+(focusDay===i?'tk-today':'')+'"><th>'+d+'</th>'+p.slots.slice(i*3,i*3+3).map(x=>{
      const chosen=M.menu.get(c.choices[x.i]);
      const title=x.r?.name||(x.filled?'散装填充':chosen?.name||'未安排');
      return `<td data-time="${M.times[x.i%3]}餐"><select aria-label="${x.title}餐" data-meal="${x.i}">${opt(0,'自动 · '+title,c.choices[x.i])}${opt(-1,'跳过',c.choices[x.i])}${choices.map(r=>opt(r.id,r.name+' · '+r.size,c.choices[x.i])).join('')}</select><small>${x.reason|| (x.plain?f(x.expected)+' 能量 · '+f(x.chance*100,1)+'% 大成功':'—')}${x.missing.length?' · 需补货':''}</small></td>`;
    }).join('')+'</tr>').join('')}</tbody></table></div>
    <p>自动排程会为后续餐次保留食材。手动指定某餐即可锁定，缺食材时可在设定中开启补货。当前食材供给方式为「${M.modeLabels[c.mode]}」。</p>`;
 }
 function render(){
   const t=team(),c=t.cook,p=A.plan,a=A.data.totals,cap=i=>c.bottomless?'不限':f(p.cap(i)), ingredients=p.rawSpent*p.area;
   const shortage=Object.fromEntries(p.short.map((n,i)=>[i+1,n]).filter(([,n])=>n>0));
   let html=`<div class="tm-row"><select id="tk-type" aria-label="料理类型">${options(names,c.type)}</select><div class="tm-opts">${btn('meal-settings','料理设定')}${A.periodView.id==='whistle'?'<small>帮手哨不计料理</small>':btn('basis',A.periodView.cooked?'已计入'+A.periodView.label+'总能量':'用料理计算'+A.periodView.label+'总能量','',A.periodView.cooked?'tm-primary':'')}</div></div>
   <div class="tm-metrics">${stats('一周料理能量',f(p.mean))}${stats('安排餐次',p.mealCount+' / 21')}${stats('平日 / 周日锅量',cap(0)+' / '+cap(18))}${stats('原料增值',ingredients?'× '+f(p.mean/ingredients,2):'—')}</div>
   ${Object.keys(shortage).length?'<p>另需补充</p><div class="tm-opts">'+foodList(shortage)+'</div>':''}
   ${tabs('culinary',{schedule:'21 餐',coverage:'食谱覆盖',stock:'食材收支',crit:'大成功与锅量'},section)}<div class="tk-body">`;
   if(section==='schedule')html+=schedule(c,p);
   if(section==='coverage'){
     html+='<p>按一周总库存计算单独连续制作同一道菜的上限，未扣除其他料理用量。</p>';
     html+=A.table(['食谱','最多可做','锅量','等级','单餐能量¹','连续 21 餐缺口'],p.coverage.map(r=>[btn('repeat',r.name,r.id),r.servings+' / 21',r.size,c.levels[r.id]||c.level,f(r.base*p.area*c.mult),r.missing.map(([k,n])=>KitchenData.foods[k]+' '+n).join('，')||'无']));
     html+='<p>¹ 未加填充与大成功。点选食谱可尝试连续排入 21 餐。</p>';
   }
   if(section==='stock'){
     const value={};
     for(const x of p.slots){
       const raw=x.items.reduce((n,[k,q])=>n+q*E.foodBase[k],0);
       if(!raw)continue;
       for(const [k,q] of x.items)value[k]=(value[k]||0)+q*E.foodBase[k]*x.expected/raw;
     }
     html+='<p>按每餐原料能量占比分配预期料理能量。倍率包含食谱、活动与大成功，使用量含背包与补货。</p>'+A.table(['食材','背包','周产出','使用','外部补给','剩余','周产原料能量','投入后的料理能量','投入倍率'],M.keys.map((k,i)=>[`<span class="tm-food">${img(k,22,'food')}${KitchenData.foods[k]}</span>`,p.stock[i],f(p.room[i]*21,1),p.used[i],p.short[i],f(Math.max(0,p.left[i]),1),f(p.room[i]*21*E.foodBase[k]*p.area),f(value[k]||0),p.used[i]?'×'+f(value[k]/(p.used[i]*E.foodBase[k]*p.area),2):'—']));
   }
   if(section==='crit'){
     const slots=p.slots.slice(from),dist=M.distribution({slots},a,c.extra);
     html+=`<div class="tm-fields"><label>下一餐<select id="tk-from">${p.slots.map(x=>opt(x.i,x.title+'餐',from)).join('')}</select></label><label>已有料理能量<input id="tk-banked" type="number" value="${banked}" min="0"></label><label>本周料理目标能量<input type="number" id="tk-goal" value="${goal}" min="0"></label></div><div class="tm-live"><b id="tk-chance"></b><span>剩余 ${slots.length} 餐 · 有效 ${slots.filter(x=>x.plain).length} 餐</span></div>`;
     html+=`<p>基础锅 ${c.cap}，活动 ×${c.potMult}，露营 ×${t.env.camp?1.5:1}，技能日增 ${f(a.pot,1)} 格。每周总容量 ${c.bottomless?'不限':f(p.slots.reduce((s,x)=>s+x.capacity,0))}。</p><p>技能预计每天增加 ${f(a.crit,1)} 个百分点。大成功后清空额外加成。按剩余菜单模拟 4,096 次，沿用设定里的起始加成。</p>
       <div class="tm-metrics">${stats('剩余能量 P10',f(dist[409]))}${stats('中位 · P50',f(dist[2048]))}${stats('偏高 · P90',f(dist[3686]))}${stats('平均增益',dist[4095]?'×'+f(dist.reduce((s,x)=>s+x,0)/4096/slots.reduce((s,x)=>s+x.plain,0),2):'—')}</div>
       <h4>整周大成功率</h4><p>${[['全周',p.slots],['平日',p.slots.slice(0,18)],['周日',p.slots.slice(18)]].map(([title,list])=>{const used=list.filter(x=>x.plain);return title+' '+(used.length?f(used.reduce((s,x)=>s+x.chance,0)*100/used.length,1)+'%':'—')}).join('　')}　预计 ${f(p.slots.reduce((s,x)=>s+x.chance,0),2)} 次</p>`;
     html+=A.table(['餐次','能量','大成功率','期望能量','填充'],p.slots.map(x=>[x.title,f(x.plain),f(x.chance*100,2)+'%',f(x.expected),x.filled]));
     A.distribution=dist;
   }
   tm('pane').innerHTML=html+'</div>';
   by('type').onchange=e=>{edit(t=>{t.cook.type=+e.target.value;t.cook.choices.fill(0)},'已按新类别重新安排')};
   for(const input of tm('pane').querySelectorAll('[data-meal]'))input.onchange=e=>{const wrap=input.closest('.tm-scroll'),{scrollLeft,scrollTop}=wrap;edit(t=>t.cook.choices[+input.dataset.meal]=+input.value);const box=tm('pane').querySelector('.tm-scroll');box.scrollLeft=scrollLeft;box.scrollTop=scrollTop};
   if(by('goal')){
     by('from').onchange=e=>{from=+e.target.value;render()};
     const chance=()=>{banked=Math.max(0,Number(by('banked').value)||0);goal=Math.max(0,Number(by('goal').value)||0);by('chance').textContent='达标概率 '+f(A.distribution.filter(v=>v+banked>=goal).length/40.96,2)+'%'};
     by('goal').oninput=by('banked').oninput=chance;chance();
   }
 }
 Object.assign(actions,{mealDay:i=>{focusDay=+i;render()},'meal-settings':settings,culinary:v=>{section=v;render()},'pull-food':()=>{
   try{const stock=JSON.parse(localStorage.getItem('sleep-atlas.kitchen.v1'))?.inventory||{};for(const k of M.keys)by('options').elements['food'+k].value=+stock[k]||0}catch{}
 },repeat:i=>{section='schedule';edit(t=>t.cook.choices.fill(+i),'已指定本周食谱')},autofill:()=>edit(t=>t.cook.choices.fill(0),'已重新推荐 21 餐'),
 freeze:()=>edit(t=>t.cook.choices=A.plan.slots.map(x=>x.r?.id||(!x.filled?-1:0)),'已锁定食谱'),
 pack:()=>{
   const ids=A.plan.slots.filter(x=>x.r).map(x=>x.r.id);
   if(!ids.length)return A.toast('还没有可同步的食谱。');
   modal('同步备餐清单',`<p>用这 ${ids.length} 餐替换「料理规划」原有的备餐清单。保留背包和锅量，不计散装填充。</p><div class="tm-opts">${btn('close','取消')}${btn('yespack','替换清单','','tm-primary')}</div>`);
 },yespack:()=>{close();const saved=window.applyTeamPlan(A.plan.slots.filter(x=>x.r).map(x=>x.r.id));A.toast(saved?'已送到料理规划。':'清单已在本页更新，本地保存失败。')}});
 A.views.cook=render;
})();

;
/* team-compare.js */
(() => {
 'use strict';
 const A=window.TeamUI;
 const {team,tm,btn,esc,edit,f,img,sim,tabs,clock,sessions,clone,M,toast,modal,close,tint}=A;
 const pane=tm('pane'), minutes=x=>Math.round(x*60);
 const onDuty=(t,i)=>t.sessions.flatMap(s=>s.idx).includes(i);
 const period=()=>A.periodView.label;
 const basis=()=>A.periodView.cooked?'料理':'食材';
 const delta=(v,d=0)=>Math.abs(v)<.5*10**(-d)?'持平':(v>0?'+':'−')+f(Math.abs(v),d);
 const ratio=(v,base)=>base&&Math.abs(v/base)>=.0005?' ('+delta(v/base*100,1)+'%)':'';
 const slots=(t=team())=>t.sessions.map((s,i)=>({from:minutes(s.at),to:minutes(t.sessions[i+1]?.at??24)}));
 const duration=v=>[(v>=60?Math.floor(v/60)+' 小时':''),(v%60?v%60+' 分':'')].filter(Boolean).join(' ');
 const avatars=(t,ids,size=26)=>ids.map(i=>'<span title="'+esc(t.members[i].name)+'">'+(img(t.members[i].id,size)||esc(t.members[i].name.slice(0,1)))+'</span>').join('');
 function timeField(v){
   return `<label class="tc-at">开始时间<input required type="time" id="tc-time" value="${clock(v)}"></label>`;
 }
 function split(i){
   const ranges=slots(),t=team(),start=minutes(24-t.env.sleepHours);
   if(i<0&&ranges.length>=6)return toast('每天最多安排 6 个时段。');
   const active=ranges[A.slot];
   const preferred=active.to-active.from>=30?active:ranges.find(r=>r.to-r.from>=30);
   const time=i<0?(preferred.from+15<=start&&start<=preferred.to-15?start:Math.round((preferred.from+preferred.to)/2)):ranges[i].from;
   modal(i<0?'添加时段':'调整时段',`<form id="tc-form">
     <div class="tm-opts">${timeField(time/60)}<button type="submit" class="tm-primary">${i<0?'确认添加':'保存时间'}</button></div>
     <p>${clock(0)} 起床，${clock(start/60)} 就寝。${i<0?'新时段沿用前一时段的成员。':'前一时段自动延长或缩短。'}每段至少 15 分钟。</p>
     <div class="tc-guide">${ranges.map(({from,to},j)=>`<span>${clock(from/60)}–${clock(to/60)}　${t.sessions[j].idx.length} 只伙伴</span>`).join('')}</div>
   </form>`);
   const form=document.getElementById('tc-form'),input=document.getElementById('tc-time');
   input.oninput=()=>input.setCustomValidity('');
   form.onsubmit=e=>{
     e.preventDefault();
     const [h,m]=input.value.split(':').map(Number);
     const v=(h*60+m-minutes(t.env.wake)+1440)%1440;
     const j=i<0?ranges.findIndex(r=>r.from+15<=v&&v<=r.to-15):i-1;
     if(j<0||(i>0&&(v<ranges[i-1].from+15||v>ranges[i].to-15))){
       input.setCustomValidity(i<0?'需与已有分界相隔至少 15 分钟。':'请选择 '+clock((ranges[i-1].from+15)/60)+' 至 '+clock((ranges[i].to-15)/60)+'。');
       input.reportValidity();return;
     }
     close();
     edit(x=>{
       if(i<0)x.sessions.splice(j+1,0,{at:v/60,idx:x.sessions[j].idx.slice()});
       else x.sessions[i].at=v/60;
       A.setSlot(j+1);
     },i<0?'已添加时段':'已调整时间');
   };
 }
 function shift(){
   const t=team(),s=A.line(),n=s.idx.length,pool=t.members.length;
   const segments=sessions(t),locked=pool<=5&&t.sessions.every(g=>g.idx.length===pool);
   pane.innerHTML=`<div class="tm-row"><h3>全天轮换 <small>${segments.length} / 6 段</small></h3>
     <div class="tm-opts">${segments.length<6?btn('tcSplit','＋ 添加时段'):''}${!pool?btn('pick','添加伙伴','','tm-primary'):locked?btn('bench','添加候补','','tm-primary'):btn('tcOptimize','优化轮换','','tm-primary')}</div></div>
     <div class="tc-line" aria-hidden="true">${segments.map(({start,end},j)=>`<span style="flex:${end-start};background:${tint[j]}"></span>`).join('')}</div>
     <div class="tc-segments">${segments.map(({start,end,indices},j)=>`<button type="button" data-tm="session" data-i="${j}" aria-pressed="${A.slot===j}" style="--tc-color:${tint[j]}">
       <b>${clock(start)}–${clock(end)}</b><small>${duration(minutes(end-start))}</small>
       <span class="tc-icons">${avatars(t,indices)||'尚未安排'}</span>
     </button>`).join('')}</div>
     <div class="tm-row"><h4>${clock(s.at)} 出场　${n}/5</h4><div class="tm-opts">
       ${A.slot?btn('tcMove','改时间')+btn('tcDrop','删除此段','','tm-red'):btn('settings','调整起床时间')}
       ${pool<10&&!locked?btn('bench','＋ 候补'):''}
     </div></div>
     <p>${!pool?'添加伙伴后即可安排出场。':locked?'伙伴已全部上场。添加候补后，可以试算更高能量的轮换方案。':n===5?'本段已满，点选上场伙伴即可换下，再选候补。':'点选伙伴可上场或换下。不同时间段可以使用同一只伙伴。'}</p>
     <div class="tc-roster">${t.members.map((m,i)=>{
       const active=s.idx.includes(i);
       const mins=segments.reduce((a,g)=>a+(g.indices.includes(i)?minutes(g.end-g.start):0),0);
       return `<button data-tm="tcPick" type="button" data-i="${i}" aria-pressed="${active}" title="${esc(m.name)} · ${mins?'每日出场 '+duration(mins):'全天候补'}">
         ${img(m.id,42)}<span><b>${esc(m.name)}</b><small>Lv.${m.config.level} · ${active?'上场':'候补'}</small></span><i aria-hidden="true">${active?'✓':'＋'}</i>
       </button>`;
     }).join('')}</div>`;
 }
 function pick(i){
   const x=A.line().idx;
   if(x.length>=5&&!x.includes(i))return toast('请先点选一只已上场的伙伴换下。');
   edit(()=>{
     if(x.includes(i))x.splice(x.indexOf(i),1);
     else x.push(i);
   });
   pane.querySelector('[data-tm="tcPick"][data-i="'+i+'"]')?.focus({preventScroll:true});
 }
 function power(t,b=sim(t)){
   return A.project(t,b).total/A.period;
 }
 function swaps(ids,count){
   const options=[];
   for(let h=0;h<count;h++)if(!ids.includes(h)){
     if(ids.length<5)options.push([...ids,h]);
     else for(let j=0;j<5;j++)options.push(ids.map((a,k)=>k===j?h:a));
   }
   return options;
 }
 // Evaluate one substitution across the whole day, including team buffs and carryover.
 // For cooked scores shortlist by raw output, then rerun the full meal planner.
 let generation=0;
 async function optimize(){
   const original=team(),t=clone(original),g=++generation,n=t.members.length;
   t.cooked=A.periodView.cooked;
   if(!n)return toast('先添加伙伴，再优化轮换。');
   if(n<=5&&t.sessions.every(s=>s.idx.length===n))return toast('全部伙伴已全天上场。请先添加候补来尝试换班。');
   modal('轮换建议','<p role="status" id="tc-progress">正在比较各时段的阵容…</p>');
   const canceled=()=>g!==generation||!tm('modal').open||!document.getElementById('tc-progress')||original!==team();
   const before=power(t,A.data),base=clone(t.sessions);
   let best=before,selected=base,tests=0,last=performance.now();
   const rest=()=>new Promise(resolve=>setTimeout(resolve,0));
   await rest();
   const alternatives=[base];
   const night=24-t.env.sleepHours;
   if(base.length===1&&night>=.25&&night<=23.75&&n>5)alternatives.push([base[0],{at:night,idx:base[0].idx}]);
   for(const start of alternatives){
     t.sessions=clone(start);
     let candidate=power(t);
     for(let j=0;j<t.sessions.length;j++){
       const s=t.sessions[j];
       // Fill vacancies greedily, then attempt a single swap per segment.
       for(let steps=0;steps<=5;steps++){
         const was=s.idx, list=[];
         for(const ids of swaps(was,n)){
           s.idx=ids;
           const b=sim(t,true);
           list.push({ids,b,score:A.periodView.id==='whistle'?power(t,b):b.totals.total});tests++;
           if(performance.now()-last>18){
             if(canceled())return;
             document.getElementById('tc-progress').textContent='已试算 '+tests+' 组搭配…';
             await rest();last=performance.now();
           }
         }
         s.idx=was;
         list.sort((x,y)=>y.score-x.score);
         if(!list.length)break;
         let winner=was;
         for(const r of list.slice(0,t.cooked?4:1)){
           s.idx=r.ids;
           const score=power(t);
           if(score>candidate+.01){candidate=score;winner=r.ids}
           if(performance.now()-last>18){await rest();last=performance.now();if(canceled())return}
         }
         s.idx=winner;
         if(winner===was||was.length===5)break;
       }
       if(candidate>best+.01){best=candidate;selected=clone(t.sessions)}
     }
   }
   if(canceled())return;
   const gain=(best-before)*A.period,found=gain>.5;
   const parts=selected.map(({at,idx},j)=>{
     const old=base[j]?.idx||base[0].idx;
     const enter=idx.filter(i=>!old.includes(i)),exit=old.filter(i=>!idx.includes(i));
     const names=ids=>ids.map(i=>esc(t.members[i].name)).join('、');
     return `<div><b>${clock(at)}–${clock(selected[j+1]?.at??24)}</b><div class="tc-icons">${avatars(t,idx)}</div>
        <small>${[exit.length?'换下 '+names(exit):'',enter.length?'上场 '+names(enter):''].filter(Boolean).join('，')||'保持阵容'}</small></div>`;
   }).join('');
   modal('轮换建议',`<div class="tm-metrics">${A.stats(period()+'当前',f(before*A.period))}${A.stats('建议阵容',f(best*A.period))}${A.stats('能量变化',delta(gain),ratio(gain,before*A.period))}</div>
     ${found?'<div class="tc-proposal">'+parts+'</div><button class="tm-primary" type="button" id="tc-apply">应用建议轮换</button>':'<p>本轮没有找到能量更高的组合。可以调整时段或补充候补。</p>'}
     <p>试算了 ${tests} 组搭配。逐段填空和换位${alternatives.length>1?'，并尝试在就寝时换班':''}。${t.cooked?'按原料能量筛选后，用料理排程复核。':''}结果仅代表本轮搜索。</p>`);
   if(found)document.getElementById('tc-apply').onclick=()=>{
     close();edit(x=>{x.sessions=selected;if(A.periodView.id!=='whistle')A.setSlot(0)},'已应用轮换建议');
   };
 }

 let common=true,lv=0,sort='all';
 function measure(src,i){
   const t={...src};
   if(common){t.env=team().env;t.cook=team().cook}
   if(lv)t.members=src.members.map(m=>({...m,config:{...m.config,level:lv}}));
   t.cooked=team().cooked;t.sundayCooked=team().sundayCooked;
   const self=i===A.index,v=self&&!lv?A.periodView:A.project(t,sim(t));
   const n=v.n,values=v.parts,r=v.data.totals;
   return {i,t,self,values,r,all:v.total,berry:values[0],food:values[1],skill:values[2],skills:r.skills*n,foodCount:r.foodCount*n};
 }
 function duel(){
   const labels={all:'总能量',berry:'树果能量',food:basis()+'能量',...(A.periodView.id==='whistle'?{}:{skill:'技能能量',skills:'技能次数'}),foodCount:'食材份数'};
   if(!labels[sort])sort='all';
   const title=labels[sort],d=['foodCount','skills'].includes(sort)?1:0;
   const list=A.teams.map(measure),base=list[A.index];
   list.sort((a,b)=>b[sort]-a[sort]||+b.self-+a.self);
   const best=list[0],second=list[1],winner=best.self?second:best;
   const names=i=>esc(A.teams[i].name)+(A.teams.some((v,j)=>i!==j&&v.name===A.teams[i].name)?' #'+(i+1):'');
   const intro=`<div class="tm-opts tc-controls">${tabs('tcEnv',{same:'统一环境',own:'各自环境'},common?'same':'own')}
     <select id="tc-level" aria-label="对照等级">${[0,25,30,50,60,65,70,75,80,100].map(v=>A.opt(v,v?'统一 Lv.'+v:'实际等级',lv)).join('')}</select>
     <select id="tc-axis" aria-label="对照指标">${A.options(labels,sort)}</select>${btn('tcCopy','复制本队试改')}</div>`;
   if(!second){
     pane.innerHTML=`<div class="tm-row"><div><h3>比较不同搭配</h3><p>复制当前队伍后，试着替换伙伴或调整轮换，这里会显示两队差距。</p></div>${btn('tcCopy','复制本队试改','','tm-primary')}</div>`;
     return;
   }
   const diff=winner[sort]-base[sort],lead=Math.abs(diff)<.5*10**(-d)?'与本队持平':diff>0?'高于本队 '+f(diff,d):'低于本队 '+f(-diff,d);
   const gaps=winner.values.map((v,i)=>v-base.values[i]);
   const top=gaps.reduce((k,v,i)=>Math.abs(v)>Math.abs(gaps[k])?i:k,0);
   const hint=sort==='all'&&Math.abs(gaps[top])>=.5?'。最大差距来自'+['树果',basis(),'技能'][top]+'能量 '+delta(gaps[top]):'';
   const rows=list.map((q,i)=>{
     const t=q.t,ids=A.periodView.id==='whistle'?(t.sessions[A.slot]||t.sessions[0]).idx:t.members.map((_,j)=>j).filter(j=>onDuty(t,j)),v=q[sort],gain=v-base[sort],w=best[sort]?v/best[sort]*100:0;
     const main=sort==='all'?A.stack(q.values):A.stack([v],['#5172db']);
     const summary=`<div class="tc-teamtitle"><span>${i+1}　${names(q.i)}</span>${q.self?'<small>本队</small>':''}</div>`;
     const info=Object.entries(labels).map(([k,l])=>{
       const count=['foodCount','skills'].includes(k);
       return `<div><small>${l}</small><b>${f(q[k],count?1:0)}</b>${q.self?'':'<small>'+delta(q[k]-base[k],count?1:0)+'</small>'}</div>`;
     }).join('');
     return `<article class="tc-team${q.self?' tc-active':''}">
       <div class="tc-teamrow"><div>${summary}<div class="tc-icons">${avatars(t,ids,25)}</div></div>
       <div class="tc-plot"><div class="tm-row"><b>${f(v,d)}</b><span class="${gain>.01?'tc-positive':gain<-.01?'tc-negative':''}">${q.self?'基准':delta(gain,d)+ratio(gain,base[sort])}</span></div>
       <div class="tc-track"><div style="width:${w}%">${main}</div></div></div>
       ${q.self?'':btn('tcUse','切换',q.i)}</div>
       <details><summary>${esc(A.E.maps[t.env.map]?.name||'自选喜好')} · 区域 +${t.env.bonus}% · ${t.sessions.length} 段轮换</summary>
       <div class="tc-diff">${info}</div><div class="tc-names">${ids.map(j=>'<span>'+esc(t.members[j].name)+' Lv.'+t.members[j].config.level+'</span>').join('')}</div></details>
     </article>`;
   }).join('');
   pane.innerHTML=intro+`<p>${A.periodView.id==='whistle'?'只比较各队当前时段的上场伙伴，没有对应时段时使用首发阵容':common?'沿用本队的岛屿、作息和料理条件，保留各队起床后的轮换间隔':'使用各队自己的岛屿、作息和料理条件'}。按${A.periodView.cooked?'料理排程':'原料能量'}计算，预览不改存档。</p>
     <div class="tc-insight"><b>${period()}${title}</b>　${names(winner.i)} ${lead}${hint}。</div>
     <div class="tc-teams">${rows}</div>`;
   document.getElementById('tc-level').onchange=e=>{lv=+e.target.value;duel();document.getElementById('tc-level').focus({preventScroll:true})};
   document.getElementById('tc-axis').onchange=e=>{sort=e.target.value;duel();document.getElementById('tc-axis').focus({preventScroll:true})};
 }
 Object.assign(A.views,{shift,duel});
 Object.assign(A.actions,{
   tcSplit:()=>split(-1),tcMove:()=>split(A.slot),
   tcDrop:()=>{if(A.slot>0)edit(t=>{t.sessions.splice(A.slot,1);A.setSlot(A.slot-1)},'已并入前一时段')},
   tcPick:i=>pick(+i),tcOptimize:optimize,tcEnv:i=>{common=i==='same';duel()},tcUse:i=>A.select(+i,A.periodView.id==='whistle'),
   tcCopy:()=>{
     const t=clone(team());t.name=t.name.slice(0,21)+' · 方案 '+(A.teams.length+1);t.demo=false;
     A.create(t,'已复制。可在上方调整伙伴或设定');
   }
 });
})();

;
/* team-share.js */
(() => {
'use strict';
const A=window.TeamUI;
const {team,tm,btn,opt,esc,f,img,dex,E,modal,close}=A;
const el=k=>document.getElementById('ts-'+k);
const own=v=>v!==null&&typeof v==='object'&&!Array.isArray(v);
const ok=test=>{if(!test)throw Error('格式或数据有误')};
const words=(v,n)=>{ok(typeof v==='string'&&v.length<=n);return v.replace(/[\u0000-\u001f\u007f\u202a-\u202e\u2066-\u2069]/g,' ').trim()};
const localMember=m=>({id:m.id,name:m.name,inventory:m.inventory,startEnergy:m.startEnergy,config:m.config});
const localTeam=t=>({name:t.name,members:t.members.map(localMember),env:t.env,cook:t.cook,sessions:t.sessions,cooked:t.cooked,sundayCooked:t.sundayCooked});
const same=(a,b)=>JSON.stringify(a)===JSON.stringify(b);
const diff=(a,b)=>Object.fromEntries(Object.entries(a).filter(([k,v])=>!same(v,b[k])));
// Keep URLs short without any remote shortener. The backup format retains every field.
function pack(m) {
 const p=dex.get(m.id);
 return {...localMember(m),name:m.name===p.name?undefined:m.name,config:diff(m.config,E.defaultConfig(p))};
}
function encode(t,m) {
 const data=m?{v:1,member:pack(m)}:{v:1,team:{...localTeam(t),members:t.members.map(pack),env:diff(t.env,A.env()),cook:diff(t.cook,A.M.normalize())}};
 const bytes=new TextEncoder().encode(JSON.stringify(data));
 let s='';for(const b of bytes)s+=String.fromCharCode(b);
 return 'AS1.'+btoa(s).replace(/\+/g,'-').replace(/\//g,'_').replace(/=+$/,'');
}
function urlOf(code) {
 const u=new URL(location.href);
 u.search='';u.searchParams.set('squad',code);u.hash='team';return u.href;
}
function json(s){
 return JSON.parse(s,(k,v)=>{
   ok(!['__proto__','prototype','constructor'].includes(k));
   ok(typeof v!=='number'||Number.isFinite(v));
   return v;
 });
}
function read(s) {
 s=s.trim();ok(s.length>0&&s.length<=8*1024*1024);
 if(s.startsWith('{'))return json(s);
 if(/^(https?:|file:|\?)/i.test(s))s=new URL(s,location.href).searchParams.get('squad')||'';
 s=s.replace(/\s/g,'');
 ok(/^AS1\.[\w-]+$/.test(s)&&s.length<=65536);
 const raw=atob(s.slice(4).replace(/-/g,'+').replace(/_/g,'/'));
 return json(new TextDecoder('utf-8',{fatal:true}).decode(Uint8Array.from(raw,c=>c.charCodeAt(0))));
}
// Reject invalid shapes before normalization; accept only explicitly known player settings.
function optionsFor(value,defaults){
 ok(own(value));
 for(const [k,x] of Object.entries(value)){
   ok(Object.hasOwn(defaults,k));
   const baseline=defaults[k];
   if(Array.isArray(baseline)){
     const n=['favTypes','exFood','exBerry'].includes(k)?3:baseline.length;
     ok(Array.isArray(x)&&x.length<=n&&x.every(v=>typeof v===(typeof baseline[0]==='number'?'number':'string')));
   }else if(own(baseline)){
     ok(own(x)&&Object.entries(x).every(([id,v])=>/^\d{1,10}$/.test(id)&&typeof v==='number'&&Number.isInteger(v)));
   }else ok(typeof x===typeof baseline);
 }
}
function member(m) {
 ok(own(m)&&typeof m.id==='string'&&dex.has(m.id));
 const p=dex.get(m.id),cfg=E.defaultConfig(p);
 optionsFor(m.config,cfg);
 ok(m.inventory===undefined||['normal','full','infinite'].includes(m.inventory));
 ok(m.startEnergy===undefined||(Number.isFinite(m.startEnergy)&&m.startEnergy>=0&&m.startEnergy<=150));
 const a=A.newMember(p.id,{...cfg,...m.config},undefined,m.name==null?p.name:words(m.name,30),m.inventory,m.startEnergy);
 ok(E.evaluate(p,a.config));
 for(const k of Object.keys(m.config))ok(same(m.config[k],a.config[k]));
 return a;
}
function unpack(t){
 ok(own(t)&&Array.isArray(t.members)&&t.members.length<=10);
 const members=t.members.map(member);
 const defaults=A.env(),cooking=A.M.normalize();
 optionsFor(t.env,defaults);optionsFor(t.cook,cooking);
 const sessions=t.sessions;
 ok(Array.isArray(sessions)&&sessions.length>0&&sessions.length<=6);
 sessions.forEach((x,i)=>{
   ok(own(x)&&typeof x.at==='number'&&x.at<=23.75&&(i?x.at>sessions[i-1].at:x.at===0));
   ok(Array.isArray(x.idx)&&x.idx.length<=5&&new Set(x.idx).size===x.idx.length&&x.idx.every(j=>Number.isInteger(j)&&j>=0&&j<members.length));
 });
 ok(typeof t.cooked==='boolean'&&(t.sundayCooked===undefined||typeof t.sundayCooked==='boolean'));
 // Older AS1 exports kept the rating energy separately, even for dynamic teams.
 const env={...defaults,...t.env};
 ok(env.energy>=0&&env.energy<=150);
 if(!env.dynamicEnergy&&t.env.startEnergy===undefined)env.startEnergy=env.energy;
 const normalized=A.squad({members,name:words(t.name,28),sessions,env,cook:{...cooking,...t.cook},cooked:t.cooked,sundayCooked:t.sundayCooked});
 for(const key of ['env','cook'])for(const k of Object.keys(t[key])){
   if(key!=='env'||k!=='energy')ok(same(t[key][k],normalized[key][k]));
 }
 return normalized;
}
function parse(text){
 const o=read(text);
 ok(own(o)&&o.v===1&&['member','team','teams'].filter(k=>Object.hasOwn(o,k)).length===1);
 if(o.member)return {m:member(o.member)};
 const teams=o.team?[o.team]:o.teams;
 ok(Array.isArray(teams)&&teams.length>0);
 return {teams:teams.map(unpack)};
}
const card=m=>'<div class="ts-member">'+img(m.id,44)+'<div><b>'+esc(m.name)+'</b><small>Lv.'+m.config.level+' · '+esc(dex.get(m.id).name)+' · '+esc(E.natures.find(x=>x.id===m.config.nature)?.name)+(m.startEnergy==null?'':' · 起始活力 '+m.startEnergy+'%')+'</small></div></div>';
const row=t=>'<div class="ts-team"><div><b>'+esc(t.name)+'</b><small>'+esc(E.maps[t.env.map]?.name||'自选喜好')+' · '+t.members.length+' 只 · '+t.sessions.length+' 个时段</small></div><div>'+t.members.map(m=>img(m.id,36)).join('')+'</div></div>';
const action=(id,label,primary)=>btn('ts'+id,label,'',primary?'tm-primary':'');
const alert='<p id="ts-alert" class="ts-alert" role="status"></p>';
function dialog(title,html){modal(title,'<div class="ts-wrap">'+html+alert+'</div>')}
function notify(msg,n=el('alert')){if(n)n.textContent=msg}
const importForm='<div class="ts-block"><label for="ts-code">导入队伍或伙伴</label><textarea id="ts-code" rows="3" placeholder="粘贴分享码、链接或备份内容" spellcheck="false"></textarea>'+
 '<div class="tm-opts">'+action('Preview','预览导入',true)+action('File','打开 JSON 文件')+'<input id="ts-file" type="file" hidden accept=".json,application/json"></div></div>';
function manage(message=''){
 dialog('队伍管理','<form id="ts-rename"><label for="ts-name">当前队名</label><div class="ts-line"><input id="ts-name" required maxlength="28" autocomplete="off" value="'+esc(team().name)+'"><button type="submit">保存名称</button></div></form>'+
  '<div class="tm-opts">'+action('Duplicate','复制队伍')+action('Demo','添加示例')+action('Ask','删除当前队伍')+'</div>'+
  importForm+'<div class="ts-block">'+(A.recovery?action('Recovery','导出原存档'):'')+action('Export','备份全部 '+A.teams.length+' 支队伍 · JSON')+'<small>导入会新增队伍，保留已有阵容。备份不含盒子关联。</small></div>');
 el('rename').onsubmit=e=>{
   e.preventDefault();const name=el('name').value.trim();
   if(!name){notify('请输入队名');el('name').focus();return}
   close();A.edit(t=>t.name=name,'已更改队名');
 };
 el('file').onchange=async e=>{
   const file=e.target.files[0];if(!file)return;
   e.target.value='';
   const target=el('alert');
   if(file.size>8*1024*1024){notify('文件超过 8 MB，请分批导入。');return}
   try{const content=await file.text();if(target===el('alert')&&tm('modal').open)preview(content)}
   catch{notify('无法读取文件，请确认是本站导出的 JSON。',target)}
 };
 if(message)notify(message);
}
function preview(s){
 let data;
 try{data=parse(s)}catch{
   if(!el('code')||!tm('modal').open)manage();
   notify('无法识别，请检查分享码、链接或 JSON 文件是否完整。');return;
 }
 if(data.m){
   const m=data.m,t=team(),free=t.members.length<10,now=free&&A.line().idx.length<5;
   const active=m.config.subskills.map(id=>id&&E.subskills.find(x=>x.id===id)?.name).filter(Boolean);
   dialog('导入伙伴',card(m)+'<p>'+esc(active.join(' · ')||'未选择副技能')+'</p><div class="ts-block"><label for="ts-target">加入「'+esc(t.name)+'」</label>'+
   '<select id="ts-target">'+(now?opt('on','加入当前时段','on'):'')+(free?opt('bench','加入候补',now?'on':'bench'):'')+opt('new','新建队伍并加入',free?'':'new')+
   t.members.map((h,i)=>opt(i,'替换 '+(i+1)+' · '+h.name,'')).join('')+'</select></div><div class="tm-opts tm-foot">'+action('Return','返回')+'<button id="ts-add" class="tm-primary">确认加入</button></div>');
   el('add').onclick=()=>{
     const value=el('target').value;
     if(value==='new'){close();A.create({name:m.name+' 的队伍',env:t.env,members:[m]},'已加入新队伍');return}
     if(A.add(m,/^\d+$/.test(value)?+value:-1,value==='bench'))close();
     else notify('阵容已满，请选择候补或替换。');
   };
 }else{
   const list=data.teams;
   dialog('导入预览','<p>将新增 '+list.length+' 支队伍，已有队伍不会被覆盖。</p><div class="ts-preview">'+list.slice(0,12).map(row).join('')+(list.length>12?'<small>另有 '+(list.length-12)+' 支队伍</small>':'')+'</div>'+
    '<div class="tm-opts tm-foot">'+action('Return','返回')+'<button id="ts-apply" class="tm-primary">确认导入</button></div>');
   el('apply').onclick=()=>{close();A.importTeams(list)};
 }
}
function download(blob,name){
 const a=document.createElement('a');a.href=URL.createObjectURL(blob);
 a.download=name.replace(/[<>:"/\\|?*\u0000-\u001f]/g,'_');
 document.body.append(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(a.href),60000);
}
function share(m){
 const t=team(),code=encode(t,m);
 dialog(m?'分享伙伴':'分享队伍',(m?card(m):row(t))+
  '<label for="ts-out">'+(m?'伙伴':'队伍')+'分享码</label><textarea id="ts-out" rows="3" readonly spellcheck="false"></textarea>'+
  '<div class="tm-opts">'+action('Copy','复制分享码',true)+action('Link','复制链接')+(m?'':action('Picture','预览高清分享图'))+action('Return','导入其他分享')+'</div>'+
  '<small>分享内容包含昵称与配置，不含盒子关联。导入后可独立编辑。</small>');
 el('out').value=code;el('out').onclick=e=>e.target.select();
 el('out').dataset.code=code;
}
async function copy(link){
 const out=el('out'),target=el('alert');
 out.value=link?urlOf(out.dataset.code):out.dataset.code;
 let done=false;
 try{await navigator.clipboard.writeText(out.value);done=true}
 catch{if(!out.isConnected)return;out.focus();out.select();try{done=document.execCommand('copy')}catch{}}
 notify(done?(link?'已复制链接':'已复制分享码'):'请长按或使用 Ctrl / ⌘ + C 复制选中内容。',target);
}
function picture(){
  AtlasGradeArt.team(team(),A.periodView);
}
Object.assign(A.actions,{
 manage:()=>manage(),share:()=>share(),
 tsDuplicate:()=>{const t=team();close();A.create({...A.clone(t),demo:false,name:t.name.slice(0,25)+' 副本'},'已复制队伍')},
 tsDemo:()=>{close();A.create(A.sample(),'已加入示例队伍')},
 tsAsk:()=>dialog('删除队伍',row(team())+'<p>将删除这支队伍及其排程，盒子中的伙伴会保留。</p><div class="tm-opts tm-foot">'+action('Return','取消')+action('Remove','确认删除')+'</div>'),
 tsRemove:()=>{close();A.removeTeam()},
 tsRecovery:()=>{if(A.recovery)download(new Blob([A.recovery],{type:'application/json'}),'队伍原存档.json')},
 tsExport:()=>download(new Blob([JSON.stringify({v:1,teams:A.teams.map(localTeam)},null,2)],{type:'application/json'}),'队伍备份-'+new Date().toISOString().slice(0,10)+'.json'),
 tsFile:()=>el('file').click(),tsPreview:()=>preview(el('code').value),tsReturn:()=>manage(),
 tsCopy:()=>copy(false),tsLink:()=>copy(true),
 tsPicture:async(_,b)=>{b.disabled=true;try{await picture()}catch{notify('分析图生成失败，请重新尝试。')}finally{b.disabled=false}}
});
A.shareMember=(i,m=team().members[i])=>{if(m)share(m)};
A.handleLink=()=>{
 const url=new URL(location.href);
 if(!url.searchParams.has('squad'))return;
 const s=url.searchParams.get('squad');
 url.searchParams.delete('squad');
 try{history.replaceState(history.state,'',url.href)}catch{}
 preview(s);
};
})();

;
/* team-night.js */
(() => {
'use strict';
const A=TeamUI,{f,esc,opt,dex}=A;
const get=id=>document.getElementById(id);
const at=k=>get('tn-'+k),finder=k=>get('finder-'+k);
const sets={balanced:{shards:DATA,research:RESEARCH,combined:COMBINED},dozing:DOZING,snoozing:SNOOZING,slumbering:SLUMBERING};
const maps=A.E.maps;
const integer=s=>{
 const v=String(s).normalize('NFKC').trim();
 if(!/^(?:\d+|\d{1,3}(?:,\d{3})+)$/.test(v))return NaN;
 const n=Number(v.replaceAll(',',''));return Number.isSafeInteger(n)?n:NaN;
};
const tidy=s=>String(s||'').normalize('NFKC').toLowerCase().replace(/[\s#·.]/g,'');
const species=ENCOUNTER_CATALOG.map(p=>{
 const h=dex.get(String(p.id));
 const num=p.dexNumber||p.dex||h?.number||p.id;
 return {p,num,keys:[num,p.name,h?.name,h?.traditional,h?.english].map(tidy)};
});
// Match the night finder: each row uses the power corresponding to a score of 100.
// Outside its own range a series has no estimate, even if others continue.
function nearest(rows,power){
 if(!rows?.length||power<rows[0][0]*100||power>rows.at(-1)[0]*100)return null;
 let i=0,j=rows.length-1;
 while(i<j){const k=(i+j)>>1;if(rows[k][0]*100>=power)j=k;else i=k+1}
 return i&&power-rows[i-1][0]*100<=rows[i][0]*100-power?rows[i-1]:rows[i];
}
function field(id,label,value,attrs=''){
 return '<label>'+label+'<input id="tn-'+id+'" inputmode="numeric" autocomplete="off" value="'+esc(value)+'" '+attrs+'></label>';
}
const metric=(label,val)=>'<div><span>'+label+'</span><b>'+val+'</b></div>';
function open(){
 const base=Math.round(A.total()),home=A.team().env.map;
 const selected=maps[home]?home:+finder('island').value===8?10001:+finder('island').value;
 const type=finder('type').value,score=integer(finder('score').value);
 const options=Object.entries(maps).map(([k,v])=>opt(k,v.name,selected)).join('');
 const types=[...finder('type').options].map(o=>opt(o.value,o.textContent,type==='balanced'?'dozing':type)).join('');
 A.modal('今晚能遇见谁','<div class="tn-wrap"><div class="tn-form">'+
 '<label>研究岛屿<select id="tn-map">'+options+'</select></label><label>睡眠类型<select id="tn-type">'+types+'</select></label>'+
 field('energy','卡比兽能量',f(base),'placeholder="当前或目标能量"')+field('score','睡眠分数',score>0&&score<=100?score:100,'placeholder="1–100"')+
 '</div><div class="tn-baseline"><button id="tn-reset" type="button">用队伍'+A.periodView.label+'预估 '+f(base)+'</button><small id="tn-rank"></small></div>'+
 '<div id="tn-info" aria-live="polite"></div><div id="tn-links"><small id="tn-basis"></small><div><a href="#styles" id="tn-styles">本岛睡姿</a><a href="#finder" id="tn-finder">详细收益</a></div></div>'+
 '<div id="tn-filters"><input id="tn-search" type="search" placeholder="搜索名字或编号" aria-label="筛选相遇宝可梦" autocomplete="off"><select id="tn-source" aria-label="相遇数据来源"><option value="">全部来源</option><option value="rx">RaenonX 原表</option><option value="sim">本站模拟</option></select></div>'+
 '<small id="tn-results" role="status"></small><div id="tn-list"></div><button id="tn-more" type="button" hidden>展开全部</button></div>');
 let state=null,list=[],limit=8;
 function draw(){
   const query=tidy(at('search').value),source=at('source').value;
   const filtered=list.filter(x=>(!source||x.src===source)&&(query?x.keys.some(k=>k.includes(query)):x.row?.[1]>0));
   const note=at('results');
   note.textContent=!state?'':state.type==='balanced'?'选择具体的睡眠类型，即可查看相遇概率。':
    !filtered.length?(query?'本岛和当前睡眠类型下没有匹配记录。':'暂无非零相遇记录，可更换睡眠类型或能量。'):
    filtered.length+' 种 · 概率按最近采样点显示，点选可查看曲线';
   const items=filtered.slice(0,limit);
   at('list').innerHTML=items.map(({p,num,row,src},i)=>{
     const art=A.art.pokemon[p.id]||p.portrait||A.art.pokemon[num];
     const icon=art?'<img loading="lazy" decoding="async" alt="" width="38" height="38" src="'+esc(art)+'">':'<i></i>';
     const tag='<small class="tn-'+src+'">'+(src==='rx'?'RaenonX 原表':'本站模拟')+'</small>';
     const body=icon+'<div><b>'+esc(p.name)+'</b>'+tag+'</div>';
     return row?'<a href="#enc-analysis" title="采样睡意之力 '+f(row[0]*100)+'" data-tn="'+i+'">'+body+'<strong>'+row[1].toFixed(2)+'%</strong></a>':
     '<div>'+body+'<small>超出范围</small></div>';
   }).join('');
   at('list').onclick=e=>{
     const link=e.target.closest('[data-tn]');if(!link||e.ctrlKey||e.metaKey||e.shiftKey||e.altKey)return;
     const {p}=items[link.dataset.tn];
     for(const [id,value] of [['species',p.id],['island',state.island],['unit','power'],['value',f(state.power)]]){
       const node=get('enc-'+id);node.value=value;node.dispatchEvent(new Event(id==='value'?'input':'change',{bubbles:true}));
     }
     A.close();
   };
   at('more').hidden=filtered.length<=limit;
   at('more').textContent='查看全部 '+filtered.length+' 种';
 }
 function render(){
   const energy=integer(at('energy').value),score=integer(at('score').value),map=+at('map').value;
   const island=maps[map].name,power=energy*score,type=at('type').value,sleep=at('type').selectedOptions[0].text;
   const column=[...finder('island').options].find(o=>o.text===island)?.value;
   const scoreOk=score>=1&&score<=100,valid=Number.isSafeInteger(power)&&scoreOk;
   at('score').setAttribute('aria-invalid',String(!scoreOk));at('energy').setAttribute('aria-invalid',String(!Number.isFinite(energy)||scoreOk&&!valid));
   state=valid?{energy,score,island,power,map,type,column}:null;
   at('links').hidden=!valid;at('filters').hidden=!valid||type==='balanced';
   at('rank').textContent=valid?A.rank(energy,map).name:'';
   limit=8;list=[];
   if(!valid){at('info').textContent=!scoreOk?'睡眠分数应为 1 至 100 的整数。':'请输入有效的非负整数能量。';draw();return}
   const bonus={event:+finder('event').value,incense:finder('incense').value};
   let shards='—',research='—',basis='该岛暂无收益采样';
   if(column)try{
     const r=WEEK_ENGINE.night(sets,type,+column,power,bonus);
     shards=r.shards.toLocaleString('zh-CN');research=r.research.toLocaleString('zh-CN');
     basis=[r.interpolated?'收益为插值估算':'收益取自采样点',bonus.incense==='none'?'':finder('incense').selectedOptions[0].text,bonus.event===1?'':'碎片 ×'+bonus.event].filter(Boolean).join(' · ');
   }catch(e){basis=e.message}
   at('info').innerHTML=metric('睡意之力',f(power))+metric('梦之碎片',shards)+metric('研究 EXP',research);
   at('basis').textContent=basis;at('finder').hidden=!column;
   for(const x of species){
     if(x.p.sleep!==sleep)continue;
     const c=x.p.series.find(s=>s.island===island);
     if(c)list.push({...x,src:c.simulated?'sim':'rx',row:nearest(c.rows,power)});
   }
   list.sort((a,b)=>(b.row?.[1]??-1)-(a.row?.[1]??-1)||a.num-b.num);
   draw();
 }
 at('filters').oninput=()=>{limit=8;draw()};
 at('more').onclick=()=>{limit=Infinity;draw()};
 at('reset').onclick=()=>{at('energy').value=f(base);at('map').value=selected;render()};
 at('energy').onblur=()=>{const n=integer(at('energy').value);if(Number.isFinite(n))at('energy').value=f(n)};
 for(const k of ['map','type','energy','score'])at(k).oninput=render;
 at('styles').onclick=()=>{if(state){setStyleSearch(state.map,state.energy);A.close()}};
 at('finder').onclick=()=>{
   if(!state?.column)return;
   const {energy,score,column,type}=state;
   finder('island').value=column;finder('type').value=type;finder('strength').value=f(energy);finder('score').value=score;
   finder('strength').dispatchEvent(new Event('input',{bubbles:true}));
   A.close();
 };
 render();
}
A.actions.night=open;
})();

;
/* team-vitality.js */
// The 24-hour report stays on its own time scale in week and Sunday views.
(() => {
 'use strict';
 const A=TeamUI,{tm,team,clock,f,esc,img}=A,root=tm('vitality');
 const find=id=>root.querySelector('#tv-'+id);
 const labels={start:'起床',before:'结算前',meal:'用餐后',collect:'收取后',bed:'睡前收取后',shift:'换班后',preWake:'次晨醒前',wake:'睡眠回复后',morning:'次晨收取后',tick:''};
 const icon=path=>`<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.85" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${path}</svg>`;
 const pulse=icon('<path d="M2 12h5l3-9 4 18 3-9h5"/>');
 const sun=icon('<circle cx="12" cy="12" r="4"/><path d="M12 2v2m0 16v2M2 12h2m16 0h2M5 5l1 1m12 12 1 1M5 19l1-1M18 6l1-1"/>');
 const moon=icon('<path d="M20.5 14.5A9 9 0 0 1 9.5 3.4a9 9 0 1 0 11 11.1Z"/><path d="M17 3v6m-3-3h6"/>');
 const colors=['#435cda','#058273','#cf6b16','#8853c4','#ca4770','#228cb6','#a25034','#657927','#ad48a7','#486068'];
 const mins=h=>Math.round(h*60);
 const length=m=>(Math.floor(m/60)?Math.floor(m/60)+' 小时':'')+(m%60?' '+(m%60)+' 分钟':m?'':'0 分钟');
 const pct=x=>x==null?'候补':f(x,1)+'%';
 const minute=s=>{const [h,m]=s.split(':').map(Number);return 60*h+m};
 const color=i=>i<0?'#3055ca':colors[i];
 let previous,current,who=-1,trial=-1,focusTime=null,focusKind=null,lastTeam;
 function display(){
   const data=A.data,t=team(),env=t.env,whistle=A.periodView.id==='whistle';
   root.hidden=whistle;
   if(whistle||data===previous)return;
   previous=data;
   if(lastTeam!==t){who=-1;trial=-1;lastTeam=t;focusTime=null}
   const {vitality:v}=data,order=[...new Set(t.sessions.flatMap(s=>s.idx))];
   const members=data.members.map(m=>{
     if(!data.members.some(x=>x!==m&&x.activeHours>0&&x.name===m.name))return m;
     const slot=order.indexOf(m.index);
     return slot<0?m:{...m,name:'①②③④⑤⑥⑦⑧⑨⑩'[slot]+' '+m.name};
   });
   const active=members.filter(m=>m.activeHours>0);
   const hasPulse=active.some(m=>m.skillName==='治愈波动（活力疗愈S）')||v.visits.some(e=>e.pulses>0);
   if(!active.length){root.innerHTML='<h3>全天活力曲线</h3><p>先让至少一位伙伴出场，就能查看从起床到次晨的活力。</p>';return}
   if(!active.some(m=>m.index===who))who=-1;
   if(!env.dynamicEnergy)trial=-1;
   const every=mins(env.checkHours),bed=clock(24-env.sleepHours),wake=clock(0);
   const recipients=v.single.reduce((s,r)=>s+r.hits,0);
   const hasSingle=recipients>0||active.some(m=>/活力疗愈S|负电|月光/.test(m.skillName));
   root.innerHTML=`<div class="tv-head"><h3 id="tv-title">${pulse}全天活力曲线</h3>
    <div id="tv-mode"></div></div>
    <div class="tv-grid">
     <form id="tv-form">
       <div class="tv-times"><label>${sun}起床<input type="time" id="tv-wake" required value="${wake}"></label>
       <label>${moon}入睡<input type="time" id="tv-bed" required value="${bed}"></label></div>
       <div id="tv-length"></div>
       <label for="tv-every">清醒时每隔多久上线收取</label>
       <div class="tv-presets">${[30,60,120,180].map(m=>`<button type="button" data-minutes="${m}">${m===30?'30 分':(m/60)+' 小时'}</button>`).join('')}</div>
       <div class="tv-custom"><label><input id="tv-every" type="number" required inputmode="numeric" min="15" max="1440" step="1" value="${every}">分钟</label><button class="tm-primary" type="submit">更新曲线</button></div>
       <div class="tv-hint" id="tv-plan"></div>
       ${env.dynamicEnergy?'':`<button class="tv-switch" data-tm="tvDynamic" type="button">当前活力固定 · 改用动态模拟</button>`}
     </form>
     <div class="tv-main">
       <div id="tv-roster" class="tv-roster"></div>
       <div id="tv-plot"></div>
       <div id="tv-detail"></div>
     </div>
    </div>
    <div id="tv-stats"></div>
    <div id="tv-range-note"></div><div id="tv-history"></div>
    ${hasSingle&&env.dynamicEnergy?singleReport(active,v,recipients,hasPulse):''}
    <details class="tv-help"><summary>单奶怎么选人？查看活力与收取规则</summary>
      <p><b>单奶选人</b>　普通活力疗愈 S 可以选中自己。<a href="https://www.pokemonsleep.net/zh/news/333233323437383534383636393233353231/" target="_blank" rel="noopener noreferrer">官方说明</a>确认偏向活力最低者。按<a href="https://wikiwiki.jp/poke_sleep/検証/げんきエールの対象" target="_blank" rel="noopener noreferrer">社区待验证假说</a>，五人中唯一最低者约有 70% 机会被选，其他各约 7.5%。模型把 62.5% 分给并列最低者，其余 37.5% 全员均分。每次只回一人，双发时按回复后的活力重选。</p>
      <p><b>特殊技能</b>　蹭蹭脸颊只给受疗者判定额外发动，每名队员在同一批最多获得一次，不继续连锁。月光先自疗，按 45% 估计额外单奶。负电需要另一位正电或负电伙伴。上述额外单奶按均匀随机估算。<a href="https://www.pokemonsleep.net/zh/news/333831353535333734393439343030353833/" target="_blank" rel="noopener noreferrer">拉帝亚斯的治愈波动</a>每次选两位不同伙伴，计 1 次发动、2 人次受疗。具体权重未公开，按不重复的等概率抽取估算。拉帝欧斯的搭档加成影响额外帮忙次数。</p>
      <p><b>活力与效率</b>　动态模式从起床收取后的设定值出发。上场每 10 分钟减 1，睡觉也消耗，实际回复后重新计时。活力超过 80% 时帮忙最快。餐食按当前活力回复 1–9 点，技能受目标性格影响，最高 150%。在伙伴卡片可单独设起始活力。</p>
      <p><b>收取与睡眠</b>　从起床起每隔设定时间收取，睡前、清醒换班时额外收取，重合只算一次。用餐不自动收取。白天换班和三餐沿用起床后偏移，睡着后暂停定时收取。次晨按成人单段睡眠估算 ${v.score} 分，先结算睡眠回复，再发动夜间蓄积。睡眠回复以 100% 为上限，持有活力回复奖励的伙伴本人为 105%，每层按全队回复量 +14% 估算。</p>
      <p><b>蓄积与误差</b>　普通伙伴至多存 1 次，技能与全能专长 2 次。正常背包按平均掉落估算容量，刚满后最多另计 4 次技能判定。始终满包无常规触发。动态模式按技能率和保底设置模拟，初始保底进度抽样，同批收取顺序随机。未公开的日内概率调整无法精确还原。周报沿用同一日程。<a href="https://wikiwiki.jp/poke_sleep/げんき" target="_blank" rel="noopener noreferrer">活力资料</a> · <a href="https://wikiwiki.jp/poke_sleep/メインスキル" target="_blank" rel="noopener noreferrer">主技能资料</a></p>
    </details>`;
   const form=find('form'),period=find('every');
   function duration(){
     const d=(minute(find('wake').value)-minute(find('bed').value)+1440)%1440;
     return d===0&&env.sleepHours===24?1440:d;
   }
   function draft(){
     const n=duration(),valid=Number.isFinite(n);
     find('length').textContent=valid?'睡眠 '+length(n)+'  ·  清醒 '+length(1440-n):'请填写完整作息';
     const changed=bed!==find('bed').value||wake!==find('wake').value||+period.value!==every;
     for(const b of form.querySelectorAll('[data-minutes]'))b.setAttribute('aria-pressed',String(+b.dataset.minutes===+period.value));
     find('plan').textContent=changed?'更新后会保存作息，并重算队伍产出。':'睡前收取，睡眠期间暂停，次晨结算。';
   }
   form.oninput=draft;
   form.onclick=e=>{if(e.target.dataset.minutes){period.value=e.target.dataset.minutes;draft()}};
   form.onsubmit=e=>{
     e.preventDefault();
     const sleep=duration()/60,wakeTime=minute(find('wake').value)/60,check=+period.value/60;
     focusTime=null;
     A.edit(a=>{a.env=A.env({...a.env,wake:wakeTime,sleepHours:sleep,checkHours:check})},'已更新全天活力与队伍产出');
     find('form')?.querySelector('[type=submit]')?.focus({preventScroll:true});
   };
   draft();
   current={members,v,active,env,hasPulse};
   draw();
 }
 const isTargeted=a=>a.single||a.pulse;
 // A pulse can be stored twice in the same collection. Group by activation,
 // never by time, caster, or target name.
 function casts(events){
   const groups=[],byId=new Map();
   for(const a of events){
     if(!isTargeted(a))continue;
     let g=a.pulse&&byId.get(a.pulse);
     if(!g){
       g={from:a.from,pulse:a.pulse,targets:[]};
       groups.push(g);
       if(a.pulse)byId.set(a.pulse,g);
     }
     g.targets.push(a);
   }
   return groups;
 }
 const count=x=>x>0&&x<.005?'&lt;0.01':f(x,2);
 function singleReport(active,v,total,hasPulse){
   const lost=v.single.reduce((n,x)=>n+x.waste,0);
   const singles=v.visits.reduce((n,x)=>n+x.singles,0),pulses=v.visits.reduce((n,x)=>n+x.pulses,0);
   const title=hasPulse?'单奶与治愈波动':'单奶去向';
   const split=hasPulse?`<div class="tv-cast-summary">
     <span>治愈波动 <b>${count(pulses)} 次</b></span>
     ${singles?`<span>单目标回复 <b>${count(singles)} 次</b></span>`:''}
     <span>受疗合计 <b>${count(total)} 人次</b></span>
   </div>`:'';
   return `<details id="tv-single" open><summary>${title} <span>日均发动 ${count(singles+pulses)} 次 · 溢出 ${f(lost,1)} 点</span></summary>
    ${split}
    <div class="tv-targets">${active.map(m=>{
      const r=v.single[m.index];
      return `<div style="--member:${color(m.index)}"><div>${img(m.id,29)}<b>${esc(m.name)}</b></div>
        <i><i style="width:${total?100*r.hits/total:0}%"></i></i>
        <strong>受疗 ${count(r.hits)} 次</strong><span>实回 ${f(r.received,1)} 点</span><small>没被选中 ${pct(r.missed*100)}</small></div>`;
    }).join('')}</div>
    <div class="tv-hint">${hasPulse?'治愈波动每次选两只不同的伙伴，单独出场时只选一只。':''}按 ${v.size} 次模拟取日均值，含次晨收取。色条表示受疗人次占比，不含全队回复和仅对自身生效的回复。${total?'':'当前配置未触发这类回复。'}</div>
   </details>`;
 }
 function draw(){
   const {members,v,active,env,hasPulse}=current,pts=v.points;
   const j=who===-1?members.length:who,focus=members[who],ink=color(who);
   const value=(pt,k=j)=>pt?(trial<0?pt.values:pt.trials[trial])[k]:null;
   const x=t=>t*100/1440,y=e=>100-e/1.5;
   const position=(t,e)=>x(t).toFixed(3)+' '+y(e).toFixed(3);
   const bed=pts.find(p=>p.kind==='bed')||(v.awake===1440?pts.at(-1):pts[0]);
   const before=pts.find(p=>p.kind==='preWake');
   const end=pts.at(-1);
   const dynamic=env.dynamicEnergy;
   find('mode').innerHTML=dynamic?`<div class="tm-switch"><button type="button" data-trial="-1" aria-pressed="${trial<0}">平均走势</button><button type="button" data-trial="${trial<0?0:(trial+1)%v.preview}" aria-pressed="${trial>=0}">${trial<0?'模拟一天':'换一天 ↻'}</button></div>`:'<small>固定活力</small>';
   const options=[{index:-1,name:'全队'},...active];
   find('roster').innerHTML=options.map(m=>`<button type="button" data-focus="${m.index}" style="--member:${color(m.index)}" aria-pressed="${who===m.index}">${m.index<0?'':img(m.id,25)}<span>${esc(m.name)}</span></button>`).join('');
   function path(k){
     let d='',open=false;
     for(const p of pts){
       const e=value(p,k);
       if(e==null){open=false;continue}
       d+=(open?'L':'M')+position(p.t,e);open=true;
     }
     return d;
   }
   const line=path(j);
   const full=pts.every(p=>value(p)!=null);
   const ticks=[0,6,12,18,24];
   const markers=v.visits.filter(p=>p.t<1440);
   const marks=markers;
   find('plot').innerHTML=`<div class="tv-legend" style="--tone:${ink}"><span><i></i>${trial<0?(dynamic?'均值 · '+v.size+' 次':'固定值'):'单日样本 '+(trial+1)}</span><span class="tv-night">${moon}睡眠</span><span class="tv-visit">收取</span><span class="tv-meal">用餐</span></div>
   <div class="tv-graph" style="--tone:${ink}">
     <div class="tv-sleep" style="left:${x(v.awake)}%">${v.awake<1100?moon+' '+length(1440-Math.round(v.awake)):''}</div>
     ${[0,40,80,100,150].map(n=>`<div class="tv-gridline tv-l${n}" style="top:${y(n)}%"><span>${n}%</span></div>`).join('')}
     <svg class="tv-svg" viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden="true">
       <defs><linearGradient id="tv-shade" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="${ink}" stop-opacity=".25"/><stop offset="1" stop-color="${ink}" stop-opacity="0"/></linearGradient></defs>
       ${full?`<path d="${line}L100 100L0 100Z" fill="url(#tv-shade)"/>`:''}
       ${marks.map(p=>`<path d="M${x(p.t)} 0V100" class="tv-dash"/>`).join('')}
       ${who>=0?`<path class="tv-ref" d="${path(members.length)}"/>`:''}
       <path d="${line}" class="tv-line" stroke="${ink}"/>
     </svg>
     ${marks.map(p=>`<i class="tv-vmark" style="left:${x(p.t)}%"></i>`).join('')}
     ${pts.filter(p=>p.kind==='meal').map(p=>`<i class="tv-mmark" style="left:${x(p.t)}%"></i>`).join('')}
     ${ticks.map(h=>`<span class="tv-tick tv-t${h}" style="left:${100*h/24}%">${clock(h)}</span>`).join('')}
     <i id="tv-cursor"><i></i></i>
     <div tabindex="0" id="tv-touch" role="slider" aria-label="查看各时刻活力" aria-valuemin="0" aria-valuemax="${pts.length-1}"></div>
   </div>`;
   const high=focus?v.single[who].high:v.single.reduce((s,r)=>s+r.high,0)/active.length;
   const low=focus?v.single[who].low:v.single.reduce((s,r)=>s+r.low,0)/active.length;
   find('range-note').textContent=(focus?focus.name:'出场伙伴人均')+' · 日均高于 80% 共 '+length(mins(high))+'，不高于 40% 共 '+length(mins(low));
   const history=find('history');
   const open=history.querySelector('details')?.open;
   const rows=trial<0?[]:v.visits.flatMap(q=>casts(q.logs[trial]).map(cast=>{
     const n=pts.findIndex(p=>p.t===q.t&&['collect','morning','bed'].includes(p.kind));
     const label=q.t===1440?'次晨 ':q.t===v.awake?'睡前 ':'';
     const source=esc(members[cast.from].name);
     return `<button type="button" data-probe="${n}"><time>${label}${clock(q.t/60)}</time>
      <span>${source} · ${cast.pulse?'治愈波动':'单奶'}</span>
      <span class="tv-recipients">${cast.targets.map(a=>`<span>→ ${esc(members[a.to].name)} <b>${pct(a.fromEnergy)} → ${pct(a.fromEnergy+a.gain)}${a.waste>0.01?' · 溢出 '+f(a.waste,1):''}</b></span>`).join('')}</span></button>`;
   }));
   history.innerHTML=trial<0||!targetedAvailable(v)?'':`<details ${open?'open':''}><summary>单日样本 ${trial+1} · ${hasPulse?'单奶与治愈波动':'单奶记录'}（${rows.length} 次发动）</summary>
     ${rows.join('')||'<p>本次模拟没有这类回复，试试换一天。</p>'}</details>`;
   history.onclick=e=>{
     const b=e.target.closest('[data-probe]');
     if(b){probe(+b.dataset.probe);target.focus({preventScroll:true});target.scrollIntoView({block:'center',behavior:'instant'})}
   };
   const detail=find('detail');
   detail.innerHTML=`<div class="tv-probe">
    <button id="tv-prev" type="button" aria-label="上个事件">‹</button><div id="tv-read" aria-live="polite"></div>
    <button id="tv-next" type="button" aria-label="下个事件">›</button>
    </div><div id="tv-values"></div><div id="tv-log"></div>`;
   const stats=[['起床',pts[0]],['入睡',bed],['次晨醒前',before],['次晨收取后',end]];
   find('stats').innerHTML=stats.map(([label,p])=>`<button type="button" data-at="${pts.indexOf(p)}"><span>${label}</span><b>${pct(value(p))}</b></button>`).join('');
   const target=find('touch'),cursor=find('cursor');
   let index;
   const eventIdx=pts.flatMap((p,i)=>p.kind==='tick'||p.kind==='before'?[]:[i]);
   function probe(n){
     n=Math.min(pts.length-1,Math.max(0,n));
     if(n===index)return;
     index=n;
     const p=pts[n],e=value(p);
     focusTime=p.t;focusKind=p.kind;
     cursor.style.left=x(p.t)+'%';cursor.firstElementChild.hidden=e==null;
     cursor.firstElementChild.style.top=y(e)+'%';
     const time=clock(p.t/60),label=labels[p.kind];
     target.setAttribute('aria-valuenow',n);
     target.setAttribute('aria-valuetext',time+' '+label+' '+pct(e));
     find('read').innerHTML=`<b>${time}</b> <span>${label||'活力'}</span> <strong style="color:${ink}">${pct(e)}</strong>`;
     find('prev').disabled=!n;find('next').disabled=n===pts.length-1;
     find('values').innerHTML=active.filter(m=>value(p,m.index)!=null).map(m=>`<span title="${esc(m.name)}">${img(m.id,23)}${pct(value(p,m.index))}</span>`).join('');
     const event=v.visits.find(q=>q.t===p.t&&['bed','collect','morning'].includes(p.kind));
     let note=focus?'虚线为全队平均活力。':'轻点曲线或用左右箭头查看收取与回复。';
     if(event&&trial>=0){
       const list=casts(event.logs[trial]);
       note=list.length?list.map(c=>`<span>${esc(members[c.from].name)}${c.pulse?' · 治愈波动':''} → ${c.targets.map(a=>`${esc(members[a.to].name)} <b>+${f(a.gain,1)}</b>`).join('、')}</span>`).join('<br>'):'本次收取未触发'+(hasPulse?'单奶或治愈波动':'单奶')+'。';
     }else if(event&&targetedAvailable(v)){
       note=hasPulse?'平均发动 '+count(event.singles+event.pulses)+' 次 · 受疗 '+count(event.singles+event.pulseHits)+' 人次':'平均单奶 '+count(event.singles)+' 次 · 模拟一天查看去向';
     }
     else if(p.kind==='wake')note='睡眠回复已结算，尚未收取夜间技能。';
     else if(p.kind==='preWake')note='还未结算睡眠回复和夜间技能。';
     find('log').innerHTML=note;
   }
   const nearest=time=>{
     let n=0;
     for(let i=1;i<pts.length;i++)if(Math.abs(time-pts[i].t)<=Math.abs(time-pts[n].t))n=i;
     return n;
   };
   const selectTime=e=>{
     const box=target.getBoundingClientRect();
     probe(nearest(1440*(e.clientX-box.left)/Math.max(box.width,1)));
   };
   target.onpointerdown=e=>{target.setPointerCapture?.(e.pointerId);selectTime(e)};
   target.onpointermove=e=>{if(e.buttons||e.pointerType==='mouse')selectTime(e)};
   target.onkeydown=e=>{
     const key={ArrowLeft:index-1,ArrowDown:index-1,ArrowRight:index+1,ArrowUp:index+1,Home:0,End:pts.length-1}[e.key];
     if(Number.isInteger(key)){e.preventDefault();probe(key)}
   };
   find('prev').onclick=()=>probe(eventIdx.filter(i=>i<index).at(-1)??0);
   find('next').onclick=()=>probe(eventIdx.find(i=>i>index)??pts.length-1);
   find('stats').onclick=e=>{const b=e.target.closest('[data-at]');if(b)probe(+b.dataset.at)};
   const same=pts.findIndex(p=>p.t===focusTime&&p.kind===focusKind);
   probe(focusTime==null?pts.indexOf(bed):same>=0?same:nearest(focusTime));
 }
 function targetedAvailable(v){return v.single.some(x=>x.hits>0)}
 root.addEventListener('click',e=>{
   const b=e.target.closest('button');
   if(!b)return;
   if(b.dataset.focus!==undefined){
     who=+b.dataset.focus;draw();
     find('roster').querySelector('[aria-pressed=true]')?.focus({preventScroll:true});
   }else if(b.dataset.trial!==undefined){
     trial=+b.dataset.trial;
     if(trial>=0&&targetedAvailable(current.v)){
       const visit=current.v.visits.find(q=>q.logs[trial].some(isTargeted));
       if(visit){focusTime=visit.t;focusKind=visit.t===1440?'morning':visit.t===current.v.awake?'bed':'collect'}
     }
     draw();find('mode').querySelector('[aria-pressed=true]')?.focus({preventScroll:true});
   }
 });
 A.actions.tvDynamic=()=>A.edit(t=>{t.env.dynamicEnergy=true},'已启用动态活力');
 A.vitality=display;
})();

;
/* atlas-search.js */
(() => {
  const get = id => document.getElementById(id);
  const dialog = get('site-search');
  const input = get('global-query');
  const list = get('search-results');
  const pages = [
    ['rt-roadmap','培养预览','升级预览 养成建议 培养路线 糖果开销 碎片成本 产出提升'],
    ['enc-multi','多目标选岛','多只 相遇 全岛对比 一起捕捉'],
    ['kitchen','补货助手','备餐 缺口 食材缺口 采集伙伴 推荐采集'],
    ['library','存档迁移','备份 下载 恢复 换设备 导入 导出 收藏 伙伴 队伍 镜像 睡姿'],
    ['finder','单晚速查','睡眠收益 梦之碎片 睡意之力 研究 EXP 分睡'],
    ['explore','八岛对比','收益曲线 数据表'],
    ['weekly','一周规划','周计划 熏香 活动 对照'],
    ['styles','睡姿解锁','段位 解锁门槛'],
    ['encounter','相遇概率','出现概率 收藏'],
    ['team','队伍分析','帮手 组队 模拟 分时轮换 五人 预测 阵容 料理排程 活力 能量'],
    ['rating','个体评级','评分 评测 性格 词条 副技能 产能 毕业 评估 培养 潜力'],
    ['strength','宝可梦强度排行','排名 榜单 强度榜 树果 食材 技能 产量 捕捉 推荐'],
    ['box','我的盒子','个体 备份 导入 导出 伙伴 对比'],
    ['shop','道具与礼包','性价比 比价 兑换处 睡眠点数 商店 礼包 钻石'],
    ['calendar','活动日历','添加到日历 日历文件 下载 ics 历年日程 好眠日 新月日 活动 礼包 赠礼 限定任务'],
    ['dex','宝可梦图鉴','对比帮手 主技能 逐级效果'],
    ['berries','树果图鉴','树果等级 单颗能量 每级 喜好'],
    ['ingredients','食材图鉴','食材能量 获取 来源'],
    ['kitchen','料理规划','料理 食谱 背包 食材'],
    ['experience','经验计算器','简易计算 目标等级 糖果增强 午睡岛 升级 梦之碎片'],
    ['xp-plan-panel','培养计划','经验计算器 分步培养 寄放 午睡岛 多阶段 糖果']
  ];
  const entries = pages.map(([id, title, words]) => ({
    title, words, hint:'工具', action:() => id==='library'?document.querySelector('[data-open-library]').click():id==='berries'?openDexResource('berry'):id==='ingredients'?openDexResource('food'):id==='dex'?openDexResource('pokemon'):go(id)
  }));
  for (const p of window.AtlasDex) {
    entries.push({group:'dex',title:p.name, words:p.type+'系 '+p.specialty+'型 '+p.fruit+' '+p.sleep+' '+(AtlasGraduation.kind(p)==='energy'?'能量型 ':'')+(p.number===390?'小火猴 ':p.number===778?'谜拟丘 迷拟q 迷拟丘 ':'')+p.english + ' ' + p.skill + ' ' + p.traditional + ' #' + String(p.number).padStart(3,'0'),
      hint:'#'+String(p.number).padStart(3,'0')+' · '+p.type+' · '+(AtlasGraduation.kind(p)==='energy'?'能量':p.specialty), image:AtlasArt.pokemon[p.id], number:p.number,
      rate:()=>{const current=window.getRating?.();window.visitRating(p.id,current?.id===p.id?current.config:undefined);},
      action:() => {window.openDexResource('pokemon');window.openAtlasDex(p.id);}});
  }
  for(const [i,type] of ['一般','火','水','电','草','冰','格斗','毒','地面','飞行','超能力','虫','岩石','幽灵','龙','恶','钢','妖精'].entries()){
    const fruit=AtlasDex.find(p=>p.type===type)?.fruit;
    if(fruit)entries.push({group:"food",title:fruit, words:type+'系 树果 '+type+'果',hint:'树果图鉴 · '+type+'系',image:AtlasArt.berry[i+1],action:()=>openDexResource('berry',type)});
  }
  const ingredientAliases={4:'土豆 马铃薯',7:'香肠 豆肉',8:'牛奶',9:'蜂蜜',12:'西红柿',19:'牛油果 鳄梨'};
  for(const [id,name] of Object.entries(KitchenData.foods)){
    entries.push({group:'food',title:name, words:'食材 原料 '+(ingredientAliases[id]||''),hint:'食材图鉴 · 能量 '+AtlasEval.foodBase[id],image:AtlasArt.food[id],action:()=>openDexResource('food',id)});
  }
  for (const recipe of KitchenData.recipes) {
    const foods = recipe.ingredients.map(([id]) => KitchenData.foods[id]+' '+(ingredientAliases[id] || ''));
    entries.push({group:'food',title:recipe.name, words:'料理 食谱 '+foods.join(' '), hint:'料理 · ' + recipe.size + ' 个食材', image:AtlasArt.food[recipe.id],
      action:() => {
        go('kitchen');
        window.openMealRecipe(recipe.id);
      }});
  }
  for(const [page,list] of [['store',AtlasShopCatalog.items],['exchange',AtlasShopExchange.items]]){
    const names=new Set();
    for(const item of list){
      if(names.has(item.name))continue;
      names.add(item.name);
      const label=page==='store'?'综合商店 · '+(item.override?'估价 ':'')+item.price/item.qty+' 钻/件':'睡眠点数兑换处';
      entries.push({group:'event',title:item.name,image:window.AtlasShopArt[item.name]?.[0],words:[label,...(item.aliases||[])].join(' '),hint:label,action:()=>{go('shop');window.AtlasShop.show(page,item.name)}});
    }
  }
  for(const item of [...window.SleepCalendarData.rows].reverse()){
    const pack=item.kind==='pack';
    const date=item.start.slice(0,10);
    const label=pack?'礼包':({event:'活动',gift:'赠礼',debut:'登场'}[item.kind]||'日历');
    const content=(item.packs||item.details||[]).map(s=>[s.name,s.title,s.price,...s.items].join(' ')).join(' ');
    entries.push({group:'event',title:item.title,words:[date,item.end.slice(0,10),label,content,item.note].join(' '),hint:date+' · '+label,
      action:()=>{go('calendar');window.openSleepEvent(item.id)}});
  }
  function go(id) {
    const anchor = document.createElement('a');
    anchor.href = '#' + id;
    document.body.appendChild(anchor);
    anchor.click();
    anchor.remove();
  }
  const clean = value => value.normalize('NFKC').toLowerCase().replace(/[，,。·.！「」：\-（）()、\/\s#]/g,'').replaceAll('薰','熏').replaceAll('機率','概率').replaceAll('机率','概率');
  const scopes=get('search-groups'), count=get('search-count');
  const filters={all:'全部',dex:'宝可梦',food:'食材料理',event:'活动商店',tool:'工具'};
  for(const it of entries){
    it.group ||= 'tool';
    it.titleKey=clean(it.title);
    it.keys=it.titleKey+' '+clean(it.words);
  }
  let scope='all', shown=24, matches=[];
  const btn=(label,fn,cls)=>{
    const b=document.createElement('button');
    b.type='button'; b.className=cls; b.textContent=label; b.onclick=fn;
    return b;
  };
  for(const [id,label] of Object.entries(filters)){
    const b=btn(label,()=>{scope=id;render();},'search-scope');
    b.dataset.scope=id;
    scopes.append(b);
  }
  function render(){
    const raw=input.value.normalize('NFKC').trim();
    const parts=raw.split(/\s+/).map(clean).filter(Boolean);
    const term=parts.join('');
    // A year can match the calendar, while an explicit # always means a dex number.
    const dexNo=/^#\s*\d+$/.test(raw)||/^\d{1,3}$/.test(raw)||/^0\d+$/.test(raw);
    const available=entries.filter(e=>scope==='all'||e.group===scope);
    const rank=e=>e.titleKey===term?0:e.titleKey.startsWith(term)?1:e.titleKey.includes(term)?2:e.group==='event'?4:3;
    matches=term?available.filter(e=>(dexNo||/^\d{4,}$/.test(raw))&&e.number===Number(term) ||
      !dexNo && parts.every(k=>e.keys.includes(k))):
      available.filter(e=>scope!=='all'||e.group==='tool');
    if(term)matches.sort((a,b)=>rank(a)-rank(b));
    for(const b of scopes.children)b.setAttribute('aria-pressed',String(scope===b.dataset.scope));
    list.replaceChildren();
    list.scrollTop=0;
    shown=0;
    if(!matches.length){
      count.textContent='没有匹配结果';
      const msg=document.createElement('p');
      msg.className='search-empty';
      msg.textContent=scope==='all'?'试试图鉴编号、简称，或用空格分开关键词。':'试试在全部分类中搜索。';
      list.append(msg);
      list.append(btn(scope==='all'?'清空搜索':'查看全部分类',()=>{
        if(scope==='all')input.value='';
        scope='all';render();input.focus();
      },'search-more'));
      return;
    }
    count.textContent=!term && scope==='all'?'常用工具':matches.length+' 条结果';
    more();
  }
  function more(){
    const prev=shown;
    list.querySelector('.search-more')?.remove();
    const frag=document.createDocumentFragment();
    for (const item of matches.slice(prev,prev+24)) {
      const row=document.createElement('div');
      row.className='search-row';
      const open=btn('',()=>{dialog.close();item.action();},'search-hit');
      if(item.image){
        const img=new Image(38,38);
        img.loading='lazy';img.decoding='async';img.src = item.image;
        img.alt='';
        open.append(img);
      }
      const copy=document.createElement('span');
      const caption=document.createElement('small');
      caption.textContent=item.hint;
      copy.append(item.title);
      if(item.group!=='tool')copy.append(caption);
      open.append(copy);
      row.append(open);
      if(item.rate){
        const rate=btn('评级',()=>{dialog.close();item.rate()},'search-rate');
        rate.setAttribute('aria-label','评级'+item.title);
        row.append(rate);
      }
      frag.append(row);
      shown++;
    }
    list.append(frag);
    if(shown<matches.length)list.append(btn('查看更多（还有 '+(matches.length-shown)+' 条）',more,'search-more'));
    if(prev)list.children[prev].querySelector('button').focus();
  }
  function open(){
    input.value='';scope='all';render();
    dialog.showModal();input.focus();
  }
  get('all-search').addEventListener('click',open);
  get('search-close').addEventListener('click',()=>dialog.close());
  dialog.addEventListener('click',e=>{
    if(e.target!==dialog)return;
    const r=dialog.getBoundingClientRect();
    if(e.clientX<r.left||e.clientX>r.right||e.clientY<r.top||e.clientY>r.bottom)dialog.close();
  });
  input.addEventListener('input',render);
  document.addEventListener('keydown',e=>{
    if(e.isComposing)return;
    if((e.ctrlKey||e.metaKey)&&e.key.toLowerCase()==='k'&&!document.querySelector('dialog[open]')){
      e.preventDefault();open();return;
    }
    if(!dialog.open)return;
    if(e.key==='Enter'&&e.target===input){e.preventDefault();list.querySelector('.search-hit')?.click();return;}
    if(e.key!=='ArrowDown'&&e.key!=='ArrowUp')return;
    e.preventDefault();
    const items=[input,...list.querySelectorAll('.search-hit,.search-more')];
    const idx=Math.max(0,items.indexOf(document.activeElement));
    items[(idx+(e.key==='ArrowDown'?1:-1)+items.length)%items.length].focus();
  });
})();

;
/* library.js */
// Only user-created records are portable. Preferences and visit settings stay in this browser.
(() => {
 'use strict';
 const el=id=>document.getElementById('lib-'+id);
 const dialog=el('dialog');
 const keys={helpers:'sleep-atlas.helpers.v1',teams:'atlas-squads-v1',styles:'sleep-atlas.styles.collected.v1',favorites:'sleep-atlas.encounter.favorites'};
 const names={helpers:'盒中伙伴',teams:'队伍',styles:'已收集睡姿',favorites:'相遇收藏'};
 const kinds=Object.keys(keys);
 const fmt=n=>n.toLocaleString('zh-CN');
 const build=(tag,value)=>{const e=document.createElement(tag);if(value!=null)e.textContent=value;return e};
 const check=(test)=>{if(!test)throw TypeError('格式无效')};
 const isRecord=x=>x&&typeof x==='object'&&!Array.isArray(x);
 const validUid=s=>typeof s==='string'&&/^[a-z0-9-]{6,64}$/i.test(s);
 const isConfig=r=>isRecord(r)&&typeof r.name==='string'&&isRecord(r.config)&&Number.isInteger(r.config.level);
 function normalized(k,v){
   check(Array.isArray(v));
   if(k==='helpers'){
     check(v.every(r=>isConfig(r)&&validUid(r.uid)));
     return window.AtlasReadHelpers(v);
   }
   if(k==='teams'){
     return v.map(t=>{
       check(isRecord(t)&&typeof t.name==='string'&&Array.isArray(t.members)&&t.members.length<=10&&t.members.every(isConfig));
       check(Array.isArray(t.sessions)&&t.sessions.length>=1&&t.sessions.length<=6&&t.sessions.every(s=>Array.isArray(s.idx)&&s.idx.every(i=>Number.isInteger(i)&&t.members[i])));
       return TeamUI.squad(t);
     });
   }
   const valid=k==='styles'?new Set(AtlasStyles.styles.map(([id,pose,grade])=>id+':'+grade+':'+pose)):new Set(ENCOUNTER_CATALOG.map(p=>String(p.id)));
   check(v.every(s=>valid.has(s)));
   return Array.from(new Set(v));
 }
 function read(k){
   const raw=localStorage.getItem(keys[k]);
   const data=raw===null?null:JSON.parse(raw);
   const list=raw===null?[]:k==='teams'?data.teams:data;
   const rows=normalized(k,list);
   return {raw,rows,index:k==='teams'&&rows[data?.index]?data.index:0};
 }
 function note(text,err=false){
   el('note').textContent=text;el('note').classList.toggle('lib-warn',err);
 }
 function download(value,title){
   const url=URL.createObjectURL(new Blob([value],{type:'application/json'}));
   const a=build('a');a.href=url;a.download=title+'-'+new Date().toISOString().slice(0,10)+'.json';
   document.body.append(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(url),30000);
 }
 let plan=null;
 function describe(items,mode){
   const list=el('counts');
   list.replaceChildren();
   for(const k of kinds){
     const line=build('li'), n=items[k];
     line.append(build('span',names[k]),build('strong',n==null?'暂不可读':(mode==='add'?'＋':'')+fmt(n)));
     list.append(line);
   }
 }
 function reset(){
   plan=null;el('file').value='';
   el('confirm').hidden=true;el('save').hidden=false;el('cancel').hidden=true;
   el('heading').textContent='本机已保存';
   const nums={};
   for(const k of kinds){try{nums[k]=read(k).rows.length}catch{nums[k]=null}}
   describe(nums);
   el('save').disabled=!Object.values(nums).some(Boolean);
   note(Object.values(nums).includes(null)?'暂不可读的分类不会导出或被更改。请检查存档或浏览器存储权限。':'仅在本机处理。备份含伙伴昵称和队名，请自行保管。',Object.values(nums).includes(null));
 }
 function open(){
   reset();
   dialog.showModal();
   dialog.scrollTop=0;
 }
 document.querySelectorAll('[data-open-library]').forEach(b=>b.addEventListener('click',open));
 el('close').onclick=()=>dialog.close();
 el('cancel').onclick=reset;
 dialog.addEventListener('close',()=>{plan=null;el('file').value=''});
 el('save').onclick=()=>{
   const data={},skipped=[];
   for(const k of kinds){
     try{
       const {rows}=read(k);
       if(rows.length)data[k]=rows;
     }catch{skipped.push(names[k])}
   }
   if(!Object.keys(data).length)return note('暂无可导出的记录。',true);
   download(JSON.stringify({app:'sleep-atlas',version:1,created:new Date().toISOString(),data},null,2),'眠岛手记-收藏与队伍');
   note(skipped.length?'已请求下载。未包含 '+skipped.join('、'):'已请求下载，请核对文件后再更换设备。',skipped.length>0);
 };
 // A helper edited independently on both devices gets a separate stable id.
 function alternate(uid,signature){
   let h=2166136261;
   for(let i=0;i<signature.length;i++)h=Math.imul(h^signature.charCodeAt(i),16777619);
   return uid.slice(0,52)+'-'+(h>>>0).toString(36);
 }
 function prepare(archive){
   check(archive?.app==='sleep-atlas'&&archive.version===1&&isRecord(archive.data));
   const entries=Object.keys(archive.data);
   check(entries.length&&entries.every(k=>kinds.includes(k)));
   const changes=[],nums={},mapping=new Map();
   for(const k of kinds){
     nums[k]=0;
     if(!Object.hasOwn(archive.data,k))continue;
     const incoming=normalized(k,archive.data[k]);
     if(!incoming.length)continue;
     const {raw,rows,index}=read(k),size=rows.length;
     if(k==='helpers'){
       const byId=new Map(rows.map(h=>[h.uid,h]));
       const identity=h=>JSON.stringify([h.id,h.name,h.config]);
       for(const record of incoming){
         const before=byId.get(record.uid);
         if(before){
           if(identity(before)===identity(record))continue;
           const uid=alternate(record.uid,identity(record));
           mapping.set(record.uid,uid);record.uid=uid;
           if(byId.has(uid)){check(identity(byId.get(uid))===identity(record));continue}
         }
         rows.push(record);byId.set(record.uid,record);
       }
     }else if(k==='teams'){
       const present=new Set(rows.map(t=>JSON.stringify(t)));
       for(const t of incoming){
         for(const m of t.members)if(mapping.has(m.uid))m.uid=mapping.get(m.uid);
         const identity=JSON.stringify(t);
         if(present.has(identity))continue;
         present.add(identity);rows.push(t);
       }
     }else{
       const present=new Set(rows);
       for(const s of incoming)if(!present.has(s))rows.push(s);
     }
     const n=nums[k]=rows.length-size;
     if(n)changes.push({key:keys[k],before:raw,after:JSON.stringify(k==='teams'?{teams:rows,index}:rows)});
   }
   return {changes,nums};
 }
 el('pick').onclick=()=>el('file').click();
 let version=0;
 dialog.addEventListener('close',()=>{version++});
 el('file').onchange=async()=>{
   const file=el('file').files[0];
   if(!file)return;
   const id=++version;
   reset();
   try{
     check(file.size>0&&file.size<=12*1024*1024);
     const value=await file.text();
     if(id!==version||!dialog.open)return;
     const archive=JSON.parse(value,(k,v)=>{
       check(!['__proto__','constructor','prototype'].includes(k));
       return v;
     });
     const preview=prepare(archive);
     if(!preview.changes.length)return note('记录已在本机，无需重复导入。');
     plan=preview.changes;
     el('heading').textContent='将要新增';
     describe(preview.nums,'add');
     el('save').hidden=true;el('confirm').hidden=false;el('cancel').hidden=false;
     note('只新增记录，保留本机数据。确认后将重新载入页面，请先保存正在编辑的内容。');
   }catch{
     if(id===version)note('未导入。请检查本机存档，选择从这里导出的 JSON 备份（不超过 12 MB）。单独的盒子文件请在「我的盒子」中导入。',true);
   }
 };
 el('confirm').onclick=()=>{
   if(!plan)return;
   const done=[];
   try{
     for(const c of plan)if(localStorage.getItem(c.key)!==c.before){
       reset();note('预览后本机记录有变化，请重新选择文件核对。',true);return;
     }
     for(const c of plan){localStorage.setItem(c.key,c.after);done.push(c)}
   }catch{
     let reverted=true;
     for(const c of done.reverse()){
       try{
         if(localStorage.getItem(c.key)!==c.after){reverted=false;continue}
         if(c.before==null)localStorage.removeItem(c.key);else localStorage.setItem(c.key,c.before);
       }catch{reverted=false}
     }
     reset();note(reverted?'写入失败，未更改记录。请检查存储权限与剩余空间。':'部分写入失败，请刷新后核对各分类。',true);
     return;
   }
   plan=null;el('confirm').disabled=true;
   note('导入完成，正在重新载入。');location.reload();
 };
})();

;
/* restock.js */
// Ingredient supply projections. This calculator never edits the roster or the pantry.
(() => {
  'use strict';
  function shortage(needs, stock, reserved={}) {
    const result={};
    for (const [key,n] of Object.entries(needs)) {
      const gap=n-Math.max(0,(stock[key]||0)-(reserved[key]||0));
      if(gap>0)result[key]=gap;
    }
    return result;
  }
  function project(gaps, picks, days) {
    const remaining={}, supplied={};
    let total=0, missing=0;
    for(const [id,n] of Object.entries(gaps)) {
      total+=n;
      supplied[id]=picks.reduce((sum,h)=>sum+(h.qty[id]||0)*days,0);
      remaining[id]=Math.max(0,n-supplied[id]);
      missing+=remaining[id];
    }
    return {remaining,supplied,total,missing};
  }
  // Each addition is scored against only the still-missing quantities. Compare all
  // legal ingredient slots, then collapse to one alternative per helper.
  function choices(pool, remaining, used, days, focus='') {
    const best=new Map();
    for (const h of pool) {
      if(used.has(h.key))continue;
      let fill=0, speed=0;
      for(const id in remaining) {
        if(!remaining[id])continue;
        const rate=h.qty[id]||0;
        fill+=Math.min(remaining[id],rate*days);
        speed+=rate;
      }
      const priority=focus?(h.qty[focus]||0):0;
      if(focus?!priority:!fill)continue;
      const prev=best.get(h.key);
      if(!prev||priority>prev.priority||priority===prev.priority&&(fill>prev.fill||fill===prev.fill&&speed>prev.speed))
        best.set(h.key,{...h,fill,speed,priority});
    }
    return [...best.values()].sort((a,b)=>b.priority-a.priority||b.fill-a.fill||b.speed-a.speed);
  }
  function suggest(pool,gaps,days,initial=[]) {
    const picks=initial.slice();
    while(picks.length<5) {
      const {remaining}=project(gaps,picks,days);
      const best=choices(pool,remaining,new Set(picks.map(h=>h.key)),days)[0];
      if(!best)break;
      picks.push(best);
    }
    return picks;
  }
  function population(gaps, box, level) {
    const engine=window.AtlasEval, dex=window.AtlasDex;
    const pool=[];
    const add=(p,key,nickname,c)=>{
      const v=engine.evaluate(p,c);
      if(!v.valid||!Object.keys(gaps).some(id=>v.ingredients[id]>0))return;
      const pattern=[1,30,60].filter(l=>l<=v.config.level).map((_,i)=>'ABC'[v.config.slots[i]]||'?').join('');
      pool.push({key,id:String(p.id),name:nickname||p.name,species:p.name,pattern,level:v.config.level,qty:v.ingredients});
    };
    if(box) {
      for(const item of box) {
        const p=dex.find(s=>String(s.id)===String(item.id));
        if(p)add(p,item.uid,item.name,{...item.config,hours:24});
      }
    } else for(const p of dex) {
      const config={...engine.ratingDefaults(p),level,hours:24};
      const sizes=[1,30,60].map(l=>l>level?1:p.ingredients[l]?.length||1);
      if(![1,30,60].some(l=>l<=level&&p.ingredients[l]?.some(([id])=>gaps[id])))continue;
      for(let i=0;i<sizes[0];i++)for(let j=0;j<sizes[1];j++)for(let k=0;k<sizes[2];k++)
        add(p,p.id,'',{...config,slots:[i,j,k]});
    }
    return pool;
  }
  function open(title, gaps) {
    const dialog=document.getElementById('supply-dialog');
    if(!Object.keys(gaps).length||dialog.open)return;
    const foods=window.KitchenData.foods, art=window.AtlasArt;
    const box=window.getAtlasHelpers?.()||[];
    let days=1, level=60, focus='', picks=[], pool=[], count=6;
    const $=id=>document.getElementById('supply-'+id);
    const node=(tag,cls='',text='')=>{
      const el=document.createElement(tag);
      el.className=cls;
      el.textContent=text;
      return el;
    };
    const decimal=n=>n>0&&n<.05?'<0.1':n.toLocaleString('zh-CN',{maximumFractionDigits:1});
    function pic(key,src,alt) {
      const img=node('img',key);img.alt=alt;img.src=src;img.decoding='async';return img;
    }
    function btn(cls,name,fn,label=name) {
      const b=node('button',cls,name);
      b.type='button';b.setAttribute('aria-label',label);b.onclick=fn;
      return b;
    }
    function reset() {
      focus='';count=6;
      pool=population(gaps,$('source').value==='box'?box:null,level);
      picks=suggest(pool,gaps,days);
      update();
    }
    function changeMax() {
      const usingBox=$('source').value==='box';
      $('level').hidden=usingBox;
      $('rule').textContent=(usingBox?'按盒中各自等级和已保存的配置，统一折算一天。':'图鉴采用满活力、中性性格、无副技能、无队友金帮，每 3 小时收取，睡眠 8.5 小时。每种只选一只，择优搭配已解锁食材。')
        +' A、B、C 表示各等级的食材选项顺序。只统计直接采集，不计技能送食材和队友互动。试排时每次选择能补最多剩余缺口的伙伴，最多 5 只。结果是期望值，实际产量会波动。';
      reset();
    }
    function update(moveFocus=false) {
      const {remaining,supplied,missing,total}=project(gaps,picks,days);
      const used=new Set(picks.map(h=>h.key));
      $('summary').textContent=days+' 天后预计'+(missing>0?'还缺 '+decimal(missing)+' 个':'可补齐');
      $('bar').max=total;$('bar').value=total-missing;
      $('amount').textContent='原缺 '+decimal(total)+' 个';
      const list=$('gaps');
      list.replaceChildren();
      for(const [key,n] of Object.entries(gaps)) {
        const row=node('div','su-gap');
        const food=node('span','su-food',foods[key]);
        food.prepend(pic('su-ico',art.food[key],''));
        const lack=node('strong',remaining[key]>0?'':'su-ok',remaining[key]>0?decimal(remaining[key]):'已齐');
        row.append(food,node('span','',decimal(n)),node('span','',decimal(supplied[key])),lack);
        list.append(row);
      }
      $('size').textContent=picks.length+' / 5';
      $('clear').disabled=!picks.length;
      const sel=$('chosen');sel.replaceChildren();
      for(const h of picks) {
        const name=h.name===h.species?h.name:h.species+' · '+h.name;
        const row=node('div','su-picked');
        const remove=btn('su-remove','−',()=>{
          picks=picks.filter(m=>m.key!==h.key);focus='';count=6;update(true);
        },'移除'+name+'，Lv.'+h.level+'，食材 '+h.pattern);
        remove.title='移除'+name+' · Lv.'+h.level+' '+h.pattern;
        const info=node('div','su-body');
        info.append(node('strong','',name),node('small','','Lv.'+h.level+' '+h.pattern));
        const qty=node('div','su-qty');
        for(const [key,n] of Object.entries(h.qty))if(gaps[key]&&n>0) {
          const v=node('span','',decimal(n));
          v.prepend(pic('su-ico',art.food[key],foods[key]));
          v.title=foods[key]+' '+decimal(n)+' 个/天';
          qty.append(v);
        }
        row.append(pic('su-face',art.pokemon[h.id],''),info,qty,remove);
        sel.append(row);
      }
      $('nothing').hidden=!!picks.length;
      if(picks.length===5||!missing)focus='';
      const results=choices(pool,remaining,used,days,focus);
      const area=$('candidates');
      $('target').value=focus;
      $('target').disabled=picks.length===5||!missing;
      const full=picks.length>=5;
      const note=full&&missing?'选择已满。点击上方头像移除一只，再试其他组合。':
        !missing?'已覆盖本次食材缺口。试排不会更改队伍或背包。':
        results.length?'':$('source').value==='box'?'盒中暂无可补该缺口的伙伴，可以切换到图鉴。':'没有其他可补该缺口的伙伴，试试调整等级或天数。';
      $('status').textContent=note;
      $('status').hidden=!note;
      area.replaceChildren();
      if(!note)for(const h of results.slice(0,count)) {
        const chosen=btn('su-candidate','',()=>{
          if(picks.length>=5||picks.some(v=>v.key===h.key))return;
          picks.push(h);focus='';count=6;update(true);
        },'选择'+h.name+'，Lv.'+h.level+'，食材 '+h.pattern+'，预计补足 '+decimal(h.fill)+' 个');
        const body=node('span','su-body');
        body.append(node('strong','',h.name),node('small','',(h.species!==h.name?h.species+' · ':'')+'Lv.'+h.level+' '+h.pattern));
        const qty=node('span','su-qty');
        for(const [key,n] of Object.entries(h.qty)) {
          if(!(n>0))continue;
          const v=node('span',gaps[key]?'':'su-muted',decimal(n));
          v.prepend(pic('su-ico',art.food[key],foods[key]));
          v.title=foods[key]+' '+decimal(n)+' 个/天';
          qty.append(v);
        }
        body.append(qty);
        chosen.append(pic('su-face',art.pokemon[h.id],''),body,node('b','','＋'));
        area.append(chosen);
      }
      $('more').hidden=!!note||count>=results.length;
      if(moveFocus) {
        $('selected').focus({preventScroll:true});
        $('selected').scrollIntoView({block:'nearest',behavior:'instant'});
      }
    }
    $('title').textContent=title;
    $('source').options[0].disabled=!box.length;
    $('source').options[0].textContent='我的盒子（'+box.length+'）';
    $('source').value=box.length?'box':'dex';
    $('target').replaceChildren(new Option('按剩余缺口',''));
    for(const key of Object.keys(gaps))$('target').add(new Option(foods[key],key));
    $('level').value='60';$('days').value='1';
    $('source').onchange=changeMax;
    $('level').onchange=()=>{level=+$('level').value;reset()};
    $('days').onchange=()=>{days=+$('days').value;focus='';update()};
    $('target').onchange=()=>{focus=$('target').value;count=6;update()};
    $('clear').onclick=()=>{picks=[];focus='';update()};
    $('auto').onclick=()=>{picks=suggest(pool,gaps,days);focus='';update()};
    $('more').onclick=()=>{const old=count;count+=8;update();$('candidates').children[old]?.focus({preventScroll:true})};
    $('close').onclick=()=>dialog.close();
    dialog.querySelector('details').open=false;
    changeMax();
    dialog.showModal();
    dialog.scrollTop=0;
  }
  window.AtlasRestock={shortage,project,choices,suggest,population,open};
})();
