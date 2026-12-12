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
    const catalog=(window.ENCOUNTER_CATALOG||[]).filter(s=>Array.isArray(s.series)&&s.series.some(t=>t.rows?.length));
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
    function display(i,message){
      idx=i;const p=idx<0?null:points[i],active=current(),r=active?.at.get(p);
      text('power',p===null?'—':fmt(p));text('energy',p===null?'—':fmt(p/100));text('chance',r?pc(r[1]):'—');text('count',count(r));
      const hasCandy=r && hasNum(r[3]);el('candy-row').hidden=!hasCandy;text('candy',hasCandy?fmt(r[3]*100)+' 颗':'—');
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
    function loadStars() {
      try {
        const stored = JSON.parse(localStorage.getItem(starKey) || '[]');
        if (Array.isArray(stored)) favorites = new Set(stored.map(String).filter(id => byId.has(id)));
      } catch { /* A browser can deny offline storage. Keep using this tab's selection. */ }
    }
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
      img.alt='';img.width=img.height=42;img.decoding='async';if(avatar(p))img.src=avatar(p);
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
      if (favorites.has(id)) favorites.delete(id);
      else favorites.add(id);
      showFavorite();
      filter();
      try { localStorage.setItem(starKey,JSON.stringify([...favorites])); }
      catch { get('fg-gallery-selection').textContent = '收藏仅在当前页面有效'; }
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
    if (!Object.prototype.hasOwnProperty.call(map, key)) throw new TypeError("请选择有效的" + label + "。");
    return map[key];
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
  function feed(input, qty, to, nature, mode) {
    const start = checkedState(input);
    const event = choose(modes, mode, "糖果模式");
    const values = choose(natureValues, nature, "经验性格");
    let state = start, used = 0, shards = 0, awarded = 0;
    while (used < qty && state.level < to) {
      const each = values[state.level < 25 ? 0 : state.level < 30 ? 1 : 2] * event.xp;
      const take = Math.min(qty - used, Math.ceil(state.remaining / each));
      const amount = take * each;
      used += take;
      shards += take * price[state.level] * event.shards;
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
  function target(input, level, nature = "normal", mode = "normal") {
    integer(level, 1, cap, "目标等级");
    return feed(input, Infinity, level, nature, mode);
  }
  return Object.freeze({cap, modes, need, create, applyExp, candy, target});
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
  function minutesFromDays(value) {
    const days = number(value, "天数");
    const n = days * DAY;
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
  return Object.freeze({calculate, minutesBetween, minutesFromDays,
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
    const fields = ['group','level','remaining','banked','nature','continue','prior-days','prior-ticket','anchor','source','goal','target-mode','stock'];
    const labels = {normal:'普通糖果',boost:'糖果增强',mini:'迷你糖果增强'};
    const modes = '<option value="normal">普通糖果</option><option value="boost">糖果增强</option><option value="mini">迷你糖果增强</option>';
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
    const makeStep = kind => kind==='nap' ? {kind,timing:'days',days:'7',start:'',end:'',tickets:'0'} : {kind:'candy',qty:'10',mode:'normal'};
    let steps = [], calcTimes = [], orderMsg = '', targetStep = null;
    $('anchor').value = local(Date.now());
    $('level').max = $('goal').max = X.cap;
    try {
      const saved=JSON.parse(localStorage.getItem(key));
      if (saved && saved.fields && Array.isArray(saved.steps)) {
        for (const f of fields) {
          if (f==='continue') $(f).checked=saved.fields[f]===true;
          else if(typeof saved.fields[f]==='string') $(f).value=saved.fields[f];
        }
        // Older plans used candy timestamps to position later duration-only stays.
        let formerCandyTime=null;
        steps=saved.steps.filter(s=>s && (s.kind==='nap'||s.kind==='candy')).map(s=>{
          const copy=makeStep(s.kind);
          for(const k of Object.keys(copy)) if(k!=='kind' && typeof s[k]==='string') copy[k]=s[k];
          if(copy.kind==='nap' && copy.timing!=='dates') copy.timing='days';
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
      }
    } catch {}
    function save(){
      try {const data={}; for(const f of fields)data[f]=f==='continue' ? $(f).checked : $(f).value; localStorage.setItem(key,JSON.stringify({version:3,fields:data,steps}));}catch{}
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
        }
        return '<li class="xp-step" data-index="'+i+'" data-kind="'+s.kind+'"><div class="xp-step-head"><span class="xp-step-number">'+pad(i+1)+'</span><h4>'+title+'</h4><div class="xp-step-tools"><button type="button" data-action="up" aria-label="上移第 '+(i+1)+' 步" '+(i?'':'disabled')+'>↑</button><button type="button" data-action="down" aria-label="下移第 '+(i+1)+' 步" '+(i<steps.length-1?'':'disabled')+'>↓</button><button type="button" data-action="remove" aria-label="移除第 '+(i+1)+' 步">移除</button></div></div><div class="xp-fields">'+body+'</div><div class="xp-step-result" aria-live="polite"></div></li>';
      }).join('');
      $('steps').innerHTML=html;
      Array.from($('steps').children).forEach((li,i)=>{for(const el of li.querySelectorAll('[data-field]')) el.value=steps[i][el.dataset.field];});
      const napCount=steps.filter(s=>s.kind==='nap').length;
      $('empty').hidden=steps.length>0; $('anchor-row').hidden=napCount===0; $('sort').hidden=napCount<2;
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
    function stockNote(el, stock, cost, context) {
      el.hidden = stock === null || cost === null;
      if (el.hidden) return;
      const difference = stock - cost;
      el.classList.toggle('xp-shortage', difference < 0);
      el.textContent = context + (difference < 0 ? '还缺 ' : '剩余 ') + fmt(Math.abs(difference)) + ' 颗糖果';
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
    function updateTarget(start, end, nature, used, stock) {
      const fromStart = $('source').value === 'start';
      const mode = $('target-mode').value;
      const base = fromStart ? start : end;
      const estimates = {};
      const note = $('target-note');
      const apply = $('apply');
      targetStep = null;
      note.classList.remove('xp-error');
      apply.disabled = true;
      apply.textContent = '加入培养计划';
      $('target-stock').hidden = true;
      $('progress').hidden = true;
      for (const button of $('milestones').children) {
        button.setAttribute('aria-pressed', String(Number(button.dataset.goal) === $('goal').valueAsNumber));
      }
      try {
        const goal = whole($('goal').value, '目标等级', 1);
        if (goal > X.cap) throw Error('目标等级最高为 Lv. ' + X.cap + '。');
        if (!base) throw Error(fromStart ? '请先检查培养起点。' : '请先检查培养计划，或从培养起点反算。');
        updateProgress(end, goal);
        for (const key of Object.keys(labels)) estimates[key] = X.target(base, goal, nature, key);
        const r = estimates[mode];
        if (!r) throw Error('请选择喂糖方式。');
        note.textContent = r.used
          ? '从 Lv. ' + base.level + ' 升至 Lv. ' + r.state.level + '，' + nextText(r.state) + '。'
          : '已达到目标等级。';
        // An estimate from the starting state replaces no steps and precedes every existing cost.
        const priorUsed = fromStart ? 0 : used;
        stockNote($('target-stock'), stock, priorUsed + r.used, fromStart || !steps.length ? '按此方式喂糖后，' : '含已有计划，');
        if (r.used) {
          targetStep = { kind:'candy', qty:String(r.used), mode };
          apply.disabled = false;
          const location = !steps.length ? '加入培养计划' : fromStart ? '插入计划首步' : '追加到计划末尾';
          apply.textContent = location + ' · ' + fmt(r.used) + ' 颗';
        } else apply.textContent = '无需再喂糖';
      } catch (e) {
        note.textContent = e.message;
        note.classList.add('xp-error');
      }
      for (const button of root.querySelectorAll('[data-mode]')) {
        const key = button.dataset.mode, selected = key === mode, estimate = estimates[key];
        const [candy, shards] = button.querySelectorAll('b');
        button.setAttribute('aria-pressed', String(selected));
        candy.textContent = estimate ? fmt(estimate.used) : '—';
        shards.textContent = estimate ? fmt(estimate.shards) : '—';
        button.setAttribute('aria-label', labels[key] + (estimate ? '，需 ' + candy.textContent + ' 颗糖果及 ' + shards.textContent + ' 梦之碎片' : '，待计算'));
        if (selected) {
          candy.id = 'xp-target-candy';
          shards.id = 'xp-target-shards';
        } else {
          candy.removeAttribute('id');
          shards.removeAttribute('id');
        }
      }
    }
    function calculate() {
      const nature=$('nature').value, cont=$('continue').checked;
      $('cont-fields').hidden=!cont;
      $('banked-hint').textContent=cont ? '填岛上面板累计 EXP' : '填尚未计入等级的可领取值';
      const rows=Array.from($('steps').querySelectorAll('.xp-step-result'));
      let initState=null,raw=null,state=null,prior=0,bank=0,carry=0,shards=0,used=0,valid=true,last=null,anchor=null;
      let bankGain=0,napGain=0,candyGain=0;
      try {anchor=time($('anchor').value);}catch{}
      $('start').classList.remove('xp-error');
      $('remaining-hint').textContent='刚升级可留空'; $('remaining').placeholder='';
      try {
        const level=whole($('level').value,'当前等级',1), group=$('group').value;
        const full=X.need(group,level);
        $('remaining').max=full;
        $('remaining').placeholder=String(full);
        $('remaining-hint').textContent=level===X.cap?'已满级，填 0 或留空':'刚升级可留空';
        raw=X.create(group,level,$('remaining').value===''?undefined:whole($('remaining').value,'剩余经验'));
        bank=whole($('banked').value||'0','已获得经验');
        let credited=bank;
        if(cont){
          prior=N.minutesFromDays($('prior-days').value);
          if(prior<1)throw Error('继续当前寄放时，请填写已经过的寄放天数（可填小数）。');
          const hours=$('prior-ticket').value||'0';
          carry=Math.floor(Number(hours)*60);
          if(!Number.isSafeInteger(carry)||carry<0)throw Error('午睡券剩余小时须为非负数。');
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
            const r=X.candy(state,whole(s.qty,'糖果数量'),nature,s.mode);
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
      let stock = null;
      $('stock').removeAttribute('aria-invalid');
      $('stock-hint').textContent = '用于核算还缺多少颗';
      try {
        if ($('stock').value !== '') stock = whole($('stock').value, '糖果数量');
      } catch (e) {
        $('stock').setAttribute('aria-invalid', 'true');
        $('stock-hint').textContent = e.message;
      }
      stockNote($('stock-result'), stock, valid ? used : null, '执行计划后，');
      updateTarget(initState, valid ? state : null, nature, used, stock);
      save();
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
      if(btn.dataset.goal || btn.dataset.mode) {
        if (btn.dataset.goal) $('goal').value = btn.dataset.goal;
        if (btn.dataset.mode) $('target-mode').value = btn.dataset.mode;
        orderMsg = '';
        calculate();
        return;
      }
      if (btn === $('apply') && targetStep) {
        const index = $('source').value === 'start' ? 0 : steps.length;
        steps.splice(index, 0, targetStep);
        orderMsg = '第 ' + (index + 1) + ' 步已加入' + labels[targetStep.mode] + ' ' + fmt(Number(targetStep.qty)) + ' 颗。';
        $('source').value = 'end';
        rerender();
        const row = $('steps').children[index];
        row.querySelector('[data-field="qty"]').focus({preventScroll:true});
        row.scrollIntoView({block:'nearest',behavior:'instant'});
        return;
      }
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
      const isStep=el.hasAttribute('data-field');
      if(isStep) {
        const index=Number(el.closest('.xp-step').dataset.index),s=steps[index],field=el.dataset.field;
        if (!s || s[field]===el.value) return;
        s[field]=el.value;
        if(field==='timing'){
          if(s.timing==='dates'){
            const t=calcTimes[index];let a;
            try{a=t?.start??time(s.start||$('anchor').value);}catch{a=Date.now();}
            if(!s.start)s.start=local(a);
            if(!s.end)s.end=local(t?.end??a+7*86400000);
          }
          renderSteps();$('steps').children[index]?.querySelector('[data-field=timing]')?.focus({preventScroll:true});
        }
      }else if(!fields.includes(el.id.replace(/^xp-/,'')))return;
      orderMsg='';calculate();
    }
    root.addEventListener('click',click);root.addEventListener('input',input);root.addEventListener('change',input);
    $('rules-copy').innerHTML='<p>当前上限为 Lv. '+X.cap+'。普通、大器晚成、传说和幻兽的累计经验倍率依次为 1、1.5、1.8、2.2。填写距离下一级还差的经验即可从半条经验开始。<a href="https://wiki.pokesleep.com/en/level" target="_blank" rel="noopener">查看等级与碎片表</a></p>'
    +'<p>每颗糖果按喂食当时的等级结算经验和碎片。正常性格在 Lv. 1–24、25–29、30 以上分别获得 40、35、25 EXP。糖果增强为 2 倍经验、5 倍碎片，迷你增强为 2 倍经验、4 倍碎片。计划按输入数量和步骤顺序估算总花费，两种增强均不设每日喂糖上限。游戏内当期活动规则见公告。<a href="https://www.pokemonsleep.net/en/news/343734363633303739343036323036393830/" target="_blank" rel="noopener">糖果增强公告</a> · <a href="https://www.pokemonsleep.net/en/news/343537393639393336313131373633343537/" target="_blank" rel="noopener">迷你增强公告</a> · <a href="https://wiki.pokesleep.com/en/candy" target="_blank" rel="noopener">性格与糖果经验对照</a></p>'
    +'<p>午睡岛每 24 小时提供 150 EXP，午睡券生效时共 600 EXP。每张券生效 168 小时，取回后暂停剩余时间。加经验性格增加 18%，减经验性格不扣减岛上经验。每次寄放未满 7 天取回，整段经验减半。累计满 7 天可领全额，单次最多累计 365 天。<a href="https://www.pokemonsleep.net/zh/news/343231333934393334303030353137313236/" target="_blank" rel="noopener">午睡岛官方说明</a></p>'
    +'<p>如果已领取的经验已经反映在当前等级与经验条中，请将「午睡岛已获得经验」留空。仍在岛上时可勾选「继续当前寄放」，输入面板累计值和已经过的天数，再用首段午睡模拟延后取回。<a href="https://skypenguin.net/2026/07/20/post-159252/" target="_blank" rel="noopener">查看岛上累计值示例</a></p>';
    renderSteps();calculate();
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
  const encounters = new Map((window.ENCOUNTER_CATALOG || []).map(p => [String(p.id),p.series.filter(s=>s.rows?.length)]));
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
  const image = (p, size = 88) => '<img src="' + art.pokemon[p.id] + '" alt="" width="' + size + '" height="' + size + '">';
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
      '<span class="dex-food"><img alt="" src="' + art.food[id] + '" width="23" height="23">' + foods[id] +
      ' <b>×' + qty + '</b></span>'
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
    ['树果', p => p.fruit + ' ×' + p.berryQty], ['主技能', p => p.skill.replace('(X)','（固定值）').replace('(X~Y)','（范围值）')],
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
        '<button type="button" data-train="'+p.expType+'" title="沿用当前培养计划并切换经验类型">计算培养成本</button>'+
        '<a target="_blank" rel="noopener noreferrer" href="https://pks.raenonx.cc/zh/pokedex/' + p.id + '">查看原图鉴</a></div>' +
      '<dl class="dex-stats">' + stats.map(([label, value]) => '<div><dt>' + label + '</dt><dd>' + value(p) + '</dd></div>').join('') + '</dl>' +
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
    const {map,energy,mon,star,train,rate}=button.dataset;
    if(rate) {
      sheet.close();
      const current=window.getRating?.();
      window.visitRating(rate,current?.id===rate?current.config:undefined);
      return;
    }
    if (train) {
      sheet.close();
      const group=document.getElementById('xp-group');
      group.value=['','normal','slow','legendary','mythical'][train];
      group.dispatchEvent(new Event('change',{bubbles:true}));
      navigate('experience');
    }
    if (map) {
      sheet.close();
      window.setStyleSearch(map, energy);
      const target=document.getElementById('sb-search');
      target.value=mon;
      document.getElementById('sb-stars').value=star;
      target.dispatchEvent(new Event('input',{bubbles:true}));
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
    const img = create('img');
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
  function load() {
    try {
      const saved = JSON.parse(localStorage.getItem(storageKey));
      if (!saved) return;
      for (const key of Object.keys(foods)) {
        if (valid(saved.inventory?.[key])) inventory[key] = saved.inventory[key];
      }
      if (Array.isArray(saved.plan)) {
        for (const item of saved.plan) {
          if (!Array.isArray(item)) continue;
          const [id, qty] = item;
          if (byId.has(id) && qty > 0 && fits(qty,byId.get(id))) plan.set(id,qty);
        }
      }
      if (valid(saved.capacity) && saved.capacity > 0) {
        capacity = saved.capacity;
        el('pot').value = String(capacity);
      }
    } catch { storeFailed = true; }
  }
  function save() {
    try {
      localStorage.setItem(storageKey,JSON.stringify({inventory,plan:[...plan],capacity}));
      storeFailed = false;
    } catch { storeFailed = true; }
  }
  window.applyTeamPlan=(ids)=>{
    plan.clear();
    for(const id of ids)if(byId.has(id))plan.set(id,(plan.get(id)||0)+1);
    render();
  };
  function stockEditor() {
    for (const [key, name] of Object.entries(foods)) {
      el('food').add(new Option(name,key));
      const label = create('label');
      const input = create('input');
      input.type = 'number';
      input.min = '0';
      input.step = '1';
      input.inputMode = 'numeric';
      input.placeholder = '0';
      input.value = inventory[key] || '';
      input.id = 'meal-stock-' + key;
      input.addEventListener('input',() => {
        const n = input.value === '' ? 0 : input.valueAsNumber;
        const ok = input.validity.valid && valid(n);
        input.setAttribute('aria-invalid',String(!ok));
        if (ok) inventory[key] = n;
        el('stock-error').textContent = el('stock-grid').querySelector('[aria-invalid=true]') ? '库存需为非负整数，错误项暂按上次有效数量计算。' : '';
        render();
      });
      stockInputs.set(key, input);
      label.append(icon(key), create('span','',name), input);
      el('stock-grid').append(label);
    }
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
    body.append(create('h3','',recipe.name),stats,ingredients,foot);
    card.append(picture,body);
    return card;
  }
  function renderRecipes(needed,totalStock) {
    const query = norm(el('query').value), food = Number(el('food').value);
    const selected = [];
    for (const recipe of recipes) {
      if (category && recipe.type !== category) continue;
      if (capacity && recipe.size > capacity) continue;
      if (query && !terms.get(recipe.id).includes(query)) continue;
      if (food && !recipe.ingredients.some(([id])=>id===food)) continue;
      const available = Math.min(...recipe.ingredients.map(([id,n]) =>
        Math.floor(Math.max(0,(inventory[id] || 0) - (needed[id] || 0)) / n)));
      if (el('ready').checked && !available) continue;
      selected.push({recipe,available});
    }
    const sort = el('order').value;
    const key = sort==='small'||sort==='large' ? 'size' : 'energy';
    const direction = sort==='small'||sort==='low' ? 1 : -1;
    selected.sort((a,b) => direction * (a.recipe[key]-b.recipe[key]) || a.recipe.id-b.recipe.id);
    const next = selected.slice(0,limit).map(({recipe,available}) => {
      if (!cards.has(recipe.id)) cards.set(recipe.id,buildCard(recipe));
      const card = cards.get(recipe.id);
      const count = plan.get(recipe.id) || 0;
      const label = card.querySelector('.meal-can-make');
      label.textContent = available ? '可做 '+fmt(available)+' 份' : totalStock ? '食材不足' : '';
      label.dataset.enough = String(available>0);
      label.hidden = count>0;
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
    el('message').textContent=el('pot').getAttribute('aria-invalid')==='true'?'锅容量需为正整数，留空可查看全部容量。':storeFailed?'浏览器无法保存，当前计划仅在本页面有效。':'';
  }
  function setCategory(id) {
    category=id;
    for (const tab of root.querySelectorAll('[data-category]')) {
      tab.setAttribute('aria-pressed',String(Number(tab.dataset.category)===id));
    }
  }
  function resetFilters() {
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
    el('stock-error').textContent='';
  });
  root.querySelector('.meal-categories').addEventListener('click',event=>{
    const tab=event.target.closest('[data-category]');
    if (!tab)return;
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
      capacity=ok?n:null;
    }
    if (event.target===el('ready') && el('ready').checked && !Object.values(inventory).some(Boolean)) toggleStock(true);
    limit=12;
    render(event.target===pot && pot.validity.valid);
  });
  root.addEventListener('click',event=>{
    const action=event.target.closest('[data-action]')?.dataset.action;
    if (!action)return;
    const recipe=byId.get(Number(event.target.closest('[data-recipe]').dataset.recipe));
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
  let collected = readCollection();
  const states = [...root.querySelectorAll('[data-status]')];
  const pageSize = 12;
  let levels, entries, strength, rankIndex, matches;
  let page = 0;
  let status = 'all';

  function readCollection() {
    try {
      const saved = JSON.parse(localStorage.getItem(storageKey) || '[]');
      if (Array.isArray(saved)) return new Set(saved.map(key => indices.get(key)).filter(Number.isInteger));
    } catch {
      get('save-error').hidden = false;
    }
    return new Set();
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
    if (input.checked) collected.add(style);
    else collected.delete(style);
    try {
      localStorage.setItem(storageKey, JSON.stringify([...collected].map(id => keys[id])));
      get('save-error').hidden = true;
    } catch {
      get('save-error').hidden = false;
    }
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
      image.src = src;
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
  search.addEventListener('input',filter);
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
  window.setStyleSearch = (islandId, value) => {
    const parsed = readStrength(value);
    if (!Object.hasOwn(data.islands, islandId) || parsed === null) return false;
    island.value = String(islandId);
    energy.value = format(parsed);
    resetFilters();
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
  const metric = get('rank-metric');
  const count = (id,p) => thresholds[id].findLast(entry=>p>=entry[0])[1];
  const base = {incense:'none',event:1};
  const snorlax = new Image(110,100);
  snorlax.src=AtlasArt.ui.snorlax; snorlax.alt='';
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
      slider.max=Math.max(1,parse(f('score'))-1);
      slider.value=obj[slider.id]||30;
      toggleExtras(f('incense').value!=='none'||Number(f('event').value)!==1);
    } catch {}
  }
  function persist() {
    try{localStorage.setItem(storeKey, JSON.stringify(Object.fromEntries([...controls,metric,slider].map(c=>[c.id,c.value]))));}catch{}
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
      icon.alt=''; icon.src=AtlasArt.pokemon[p.id];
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
    f('form').reset(); slider.max=99; slider.value=30;metric.selectedIndex=0;
    toggleExtras(false);render();
  };
  slider.oninput=()=>{split();if(model)persist();};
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
    get('label').textContent=nights?'选中 '+nights+' 晚，至少遇到一次'+entry.name+'的概率'+(curve.simulated?'（模拟）':''):'请选择要计入的夜晚';
    get('value').textContent=nights?(100*(1-miss)).toFixed(2)+'%':'—';
    get('explain').textContent='沿用上方每天的能量和分数，假设选中的夜晚都是「'+entry.sleep+'」。点击日期可排除或重新计入。';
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
  island.addEventListener('change',draw);
  species.addEventListener('change',()=>selectIsland());
  document.addEventListener('atlas:week-powers',e=>{powers=e.detail;draw();});
  document.getElementById('enc-to-week').addEventListener('click',()=>{
    species.value=document.getElementById('enc-species').value;
    excluded.clear();
    selectIsland(document.getElementById('enc-island').value);
  });
  selectIsland();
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
 try{items=sanitize(JSON.parse(localStorage.getItem(key)||'[]'))}catch{message('读取盒子失败，请先检查浏览器的存储设置。')}
 function save(list){
   try{localStorage.setItem(key,JSON.stringify(list))}catch{
     message('保存失败。请检查浏览器的存储权限和剩余空间。');return false;
   }
   items=list;
   message('');render();
   document.dispatchEvent(new Event('atlas:box'));
   return true;
 }
 window.getAtlasHelpers=()=>JSON.parse(JSON.stringify(items));
 window.saveAtlasHelper=(id,c,uid)=>{
   const p=mons.get(String(id));if(!p)return;
   const old=items.find(t=>t.uid===uid&&t.id===String(id));
   const row={id:String(id),uid:old?.uid||unique(),name:old?.name||p.name,config:engine.normalize(p,c)};
   if(!save([row,...items.filter(t=>t.uid!==row.uid)]))return;
   return row.uid;
 };
 addEventListener('storage',e=>{
   if(e.key!==key&&e.key!==null)return;
   try{items=sanitize(JSON.parse(localStorage.getItem(key)||'[]'))}catch{return}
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
   const n=make('img');n.alt='';n.width=n.height=52;n.src=AtlasArt.pokemon[id];return n;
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
     vals.forEach(v=>{
       const td=r.insertCell();td.textContent=fmt(v,d)+(k==='percentile'&&v!=null?'%':'');
       if(v!=null&&v===best&&vals.some(x=>x!=null&&x<best))td.className='lb-best';
     });
   }
   const n=tbl.insertRow();n.append(make('th','性格'));
   for(const {cfg} of rows)n.insertCell().textContent=names.get(cfg.nature)||'—';
   wrap.append(tbl);dest.append(wrap,make('p',align?'保留各自的性格、副技能、食材与主技能等级。切换评级参数后自动重算，不改动存档。':'使用每只伙伴保存时的等级和环境。'));
 }
 function card(h){
   const p=mons.get(h.id),v=result(h),c=h.config,article=make('article',null,'lb-card');
   const header=make('div',null,'lb-head'),body=make('div'),grade=make('b',v.grade);
   body.append(make('strong',h.name),make('small',(h.name===p.name?'':p.name+' · ')+'Lv.'+c.level+' · '+(names.get(c.nature)||'中性')));
   header.append(photo(h.id),body,grade);
   const desc=make('p',c.subskills.map(id=>skills.get(id)).filter(Boolean).join(' · ')||'未选择副技能');
   const detail=make('div',v.valid?'同种 '+fmt(v.percentile,1)+'%　·　日能量 '+fmt(v.total):v.reason,'lb-stat');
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
   if(order!=='recent')shown.sort((a,b)=>result(b)[order]-result(a)[order]);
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
  const icons=t=>'<img alt="" src="'+AtlasArt.berry[types.indexOf(t)]+'">';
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
    const key=JSON.stringify([c.map,c.favTypes,c.exBerry,c.exFood,c.hours]);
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
    const ex=island.boost&&c.hours!==3;
    const markup=fixed?'<div class="rs-current">喜好树果 '+island.types.map(t=>'<span>'+icons(t)+berries[t]+'</span>').join('')+'</div>':
     group('favTypes',types.slice(1),'喜好树果 · '+c.favTypes.length+'/3')+
     (ex?'<p>首选属性的帮忙间隔缩短 '+island.boost+'%，非喜好属性延长 '+island.penalty+'%。再次点选可取消。</p>':'')+
     (ex&&c.favTypes.length?group('exFood',c.favTypes,'每次采集多 1 个食材')+group('exBerry',c.favTypes,'树果能量 ×2.4'):'');
    const focus=box.contains(document.activeElement)?document.activeElement.dataset:null;
    box.innerHTML=markup;
    if(focus)box.querySelector('[data-list="'+focus.list+'"][data-type="'+focus.type+'"]')?.focus({preventScroll:true});
  }

  function render(mon,config){
    p=mon;c=config;
    const r=engine.evaluate(p,c);
    if(!r.valid)return;
    const whistle=c.hours===3,island=maps[c.map];
    get('brief').textContent=[island?.name||(c.favorite?'喜好树果':'普通树果'),c.hours===3?'帮手哨':c.hours===168?'一周':'一天','技能 Lv.'+r.skillLevel].join(' · ');
    get('period-note').hidden=!whistle;
    get('period').querySelectorAll('button').forEach(b=>b.setAttribute('aria-pressed',Number(b.dataset.hours)===c.hours));
    get('shine').hidden=!engine.canShine(p);
    root.querySelector('#rt-choose').classList.toggle('rs-shiny',c.shiny);
    get('scale').textContent=c.bonus+'%';get('range').value=c.bonus;
    const evoMax=engine.defaultConfig(p).evolutions;
    setOptions(get('evolutions'),Array.from({length:evoMax+1},(_,n)=>option(n,n+' 次')).join(''));
    get('evolutions').disabled=!evoMax;
    setOptions(get('skill-lv'),Array.from({length:Math.max(c.skillLevel,r.skillCap)},(_,n)=>option(n+1,'Lv.'+(n+1)+(n>=r.skillCap?'（超上限）':''))).join(''));
    get('alternate').hidden=String(p.id)!=='151';
    get('skill').textContent=r.skillName+' · Lv.'+r.skillLevel;
    get('speed').textContent='每 '+interval(r.interval)+' 帮忙一次';
    pack.textContent='基础持有量填 0 时使用图鉴值 '+engine.baseCarry(p)+'。实际可携带 '+r.carry+' 个'+(r.ribbon.speed?'，缎带缩短 '+r.ribbon.speed+'% 帮忙间隔':'')+'。';
    get('judge').options[0].textContent='按专长 · '+({树果:'树果能量',食材:'采集食材数',技能:'主技能触发',全能:'综合能量'}[p.specialty]||'综合能量');
    for(const field of root.querySelectorAll('.rt-form [data-key]')){
      const k=field.dataset.key;
      if(field.type==='checkbox')field.checked=!!c[k];
      else if(field!==document.activeElement||field.type!=='number')field.value=c[k];
      if(['skillBoost','camp','pityMode','energy','checkHours','sleepHours'].includes(k))field.disabled=whistle;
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
    if(key==='map'){
      const before=maps[c.map],island=maps[value];
      if(island?.types.length||before?.types.length||!island)patch.favTypes=[];
      patch.exFood=[];patch.exBerry=[];
      if(!island)patch.favorite=false;
    }else if(key==='evolutions'){
      patch.skillLevel=Math.max(1,c.skillLevel-c.evolutions+Number(value));
    }else if(key==='skillId'){
      const newSkill=engine.evaluate(p,{...c,skillId:value});
      patch.skillLevel=Math.min(c.skillLevel,newSkill.skillCap);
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
    const fresh=engine.defaultConfig(p);
    for(const k of ['nature','slots','subskills','level','shiny','judge'])delete fresh[k];
    onEdit(fresh);
  };
  root.addEventListener('click',e=>{
    const button=e.target.closest('button');
    if(!button)return;
    const {hours,list,type,quick}=button.dataset;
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
  const source = () => engine.defaultConfig(p);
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
    get('active').textContent='已生效 '+active+' / '+engine.levels.filter(n=>n<=config.level).length;
    for (const el of get('food').querySelectorAll('button')) {
      const [i,j]=el.dataset.food.split('-').map(Number);
      el.setAttribute('aria-pressed',config.slots[i]===j);
      el.parentElement.parentElement.classList.toggle('rt-locked',config.level<foodLevels[i]);
    }
    const letters = [...new Set(foodLevels.flatMap(l=>(p.ingredients[l]||[]).map(x=>x[0])))];
    get('combo').textContent = foodLevels.map((level,i)=>{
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
    p=mon; config=engine.normalize(p,c||source()); uid=boxUid; boundId=uid?p.id:null;
    renderPokemon(); update();
    return true;
  }
  function evolve(id) {
    const mon=byId.get(id);
    if (!mon||mon===p) return;
    const delta=engine.defaultConfig(mon).evolutions - source().evolutions;
    const evo=Math.max(0,config.evolutions+delta);
    config=engine.normalize(mon,{...config,carryBase:0,evolutions:evo,skillLevel:config.skillLevel+evo-config.evolutions});
    p=mon;
    renderPokemon(); update();
  }
  function search() {
    const q=norm(get('query').value);
    const matches=dex.filter(mon=>(!specialty||mon.specialty===specialty)&&
      [mon.name,mon.traditional,mon.english,code(mon)].some(name=>name&&norm(name).includes(q)));
    const grid=get('grid');
    grid.innerHTML=matches.map(mon=>btn('pick',mon.id,picName(mon)+'<small>'+code(mon)+' · '+mon.specialty+'</small>',mon===p)).join('')||'<p>没有找到匹配的宝可梦，请换个名称或专长。</p>';
    grid.scrollTop=0;
    get('tabs').innerHTML=['',...new Set(dex.map(x=>x.specialty))].map(s=>btn('specialty',s,s||'全部',s===specialty)).join('');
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
          (active?'当前':'采用')+'等级 '+level+(level>70?' 模拟':'')+'，评级 '+result.grade+'，同种百分位 '+num(result.percentile)+'%，'+
          result.metricLabel+' '+num(result.metric,2)+'"><span>Lv.'+level+
          (level>70?'<small>推演</small>':'')+'</span><b>'+result.grade+'</b><span>'+num(result.percentile)+'%</span><span>'+
          num(result.metric,result.metricKey==='skills'||result.metricKey.endsWith('Rate')?2:1)+(result.metricKey.endsWith('Rate')?'%':'')+'</span></button>';
      }).join('')+'</div><p>点选一行即可按该等级重新评估。未填的副技能按无加成计算，超过 Lv.70 的等级仅供推演。</p>';
  }
  function comparison(r) {
    const better=r.samples-r.lower-r.ties;
    const share=(n)=>num(n/r.samples*100,2)+'%';
    return '<p>同条件下，'+num(r.samples,0)+' 个样本中有 '+num(better,0)+' 个产出更高（'+share(better)+'），'+
      num(r.ties,0)+' 个持平（'+share(r.ties)+'）。百分位把持平样本的一半算在内。</p>';
  }
  function suggestions(r) {
    const nextLevel=[10,25,30,50,60,70,80].find(n=>n>config.level);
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
    if (r.overflowHelps>0.5&&config.checkHours>0.25) {
      const interval=Math.max(0.25,Math.round(config.checkHours*2)/4);
      const more=engine.evaluate(p,{...config,checkHours:interval});
      if (more.metric>r.metric*1.005) messages.push('白天每 '+num(interval,2)+' 小时收取一次，预计'+r.metricLabel+'变化 '+pct(more.metric,r.metric)+'。');
    }

    return messages.slice(0,1).map(text=>'<p>'+text+'</p>').join('');
  }
  function renderResult() {
    const r=engine.percentile(p,config);
    const results=get('results');
    if (!r.valid || !Number.isFinite(r.percentile)) {
      get('grade').innerHTML='<span>暂不评级</span>';
      results.innerHTML='<div class="rt-card"><h4>'+p.name+'</h4><p>'+(r.reason||'暂缺计算所需的基础数据。')+'</p></div>';
      return;
    }
    const pr=Math.min(100,Math.max(0,r.percentile));
    const pending=engine.levels.some((lv,i)=>checkedSub(i)&&!config.subskills[i]);
    const label=r.ties===r.samples?'全员同分':r.decision.split('，')[0]+(config.level>70?' · 推演':pending?' · 试算':r.graduated?' · 已毕业':'');
    get('grade').innerHTML='<span class="rt-ring" style="--pr:'+pr+'%"><b>'+r.grade+'</b></span>'+
      '<span class="rt-conclusion"><small>'+p.name+' · Lv.'+config.level+'</small><b>'+label+'<i>⌄</i></b><span>同种百分位 '+num(pr,1)+'%</span></span>';
    const rateUnit=r.metricKey.endsWith('Rate')?'%':'';
    const meter=(label,n,first)=>'<div class="rt-bar'+(first?' rt-mine':'')+'"><span>'+label+'</span><i><em style="width:'+
      (100*n/Math.max(1,r.metric,r.reference))+'%"></em></i><b>'+num(n,2)+rateUnit+'</b></div>';
    const foodList=Object.entries(r.ingredients||{}).filter(([,q])=>q>0)
      .map(([id,q])=>'<span>'+foodImg(id)+(foods[id]||'随机食材')+' × '+num(q)+'</span>').join('');
    const numeric=(name,value,detail)=>'<div><small>'+name+'</small><b>'+value+'</b><small>'+detail+'</small></div>';
    const total=Math.max(r.total,1);
    const parts=[[r.berryEnergy,'树果'],[r.foodEnergy,'食材'],[r.skillEnergy,'技能']];
    const period=config.hours===3?'帮手哨':config.hours===168?'每周':'每日';
    const speedRef=()=>{
      const base=engine.evaluate(p,{...config,nature:'neutral',subskills:['','','','',''],hb:0,ribbon:0});
      const step=n=>engine.evaluate(p,{...config,level:n});
      const later=[25,30,50,60,70,80,100].filter(n=>n>config.level);
      return '<dl>'+[['图鉴基础间隔',timer(p.seconds)],['当前面板间隔',timer(r.displayInterval)],['活力修正后',timer(r.interval)],['同等级无性格与副技能',timer(base.interval)],['间隔变化',pct(r.interval,base.interval)],...later.map(lv=>['Lv.'+lv+(lv>70?' 推演':''),timer(step(lv).interval)])].map(([k,v])=>'<div><dt>'+k+'</dt><dd>'+v+'</dd></div>').join('')+'</dl>';
    };
    const notes=[...new Set(r.warnings||[])].filter(note=>note&&!note.includes('副技能留空'));
    const expanded=[...results.querySelectorAll('details')].map(d=>d.open);
    results.innerHTML='<div class="rt-card rt-verdict">'+
      '<div class="rt-row"><h3>'+r.metricLabel+'</h3><b class="rt-delta">相对中位数 '+pct(r.metric,r.reference)+'</b></div>'+
      meter('当前个体',r.metric,true)+meter('同种中位',r.reference,false)+
      '<div class="rt-note"><strong>'+r.decision+'</strong>'+
      (pending?'<p>有已解锁的副技能尚未填写，暂按无加成试算。</p>':'')+suggestions(r)+'</div>'+
      '<details class="rt-how rt-growth"><summary>各等级表现与成长预览</summary><div></div></details>'+
      '<details class="rt-how"><summary>同种样本与毕业标准</summary>'+comparison(r)+
      '<p>比较'+r.metricLabel+'，固定种类、等级、食材和帮忙条件，随机生成性格与不重复的副技能。</p>'+
      '<p>25 种性格机会均等。每个金、蓝、白副技能的抽取权重分别为 2、6、12.5。对照组'+(config.goldLocks?'前 '+config.goldLocks+' 槽保底金技':'无金技保底')+'。活力固定，经验与回复类效果不会改变当前产能。</p>'+
      '<p>S+ ≥ 99%　 S ≥ 95%　 A ≥ 85%　 B ≥ 60%　 C ≥ 30%　 D &lt; 30%</p>'+
      '<p>本站以 Lv.50 起、评级 A 及以上为毕业参考。等级超过 70 的结果为模拟推算。</p></details></div>'+
      '<div class="rt-card rt-output"><div class="rt-row"><h3>'+period+'产能</h3><span>'+config.hours+' 小时估算</span></div>'+
      '<div class="rt-nums">'+numeric('树果 · 颗',num(r.berryCount),'每颗 '+num(r.unitBerry,0))+
      numeric('食材 · 份',num(r.foodCount),'食材率 '+num(r.foodRate,2)+'%')+
      numeric('技能 · 次',num(r.skills,2),'触发率 '+num(r.skillRate,2)+'%')+'</div>'+
      '<div class="rt-harvest"><span>'+berry(p)+p.fruit+' × '+num(r.berryCount)+'</span>'+foodList+'</div>'+
      '<div class="rt-row rt-total">预估能量 <b>'+num(r.total,0)+'</b></div>'+
      '<div class="rt-stacked">'+parts.map(([n])=>'<i style="width:'+Math.max(0,100*(n||0)/total)+'%"></i>').join('')+'</div>'+
      '<div class="rt-legend">'+parts.map(([n,label])=>'<span>'+label+' '+num(n,0)+'</span>').join('')+'</div>'+
      (r.skillOutput&&config.hours!==3?'<p>'+r.skillName+' · '+period+r.skillOutput.label+'约 '+num(r.skillOutput.count)+'。</p>':'')+
      '<p>食材按基础能量计，技能只计可直接折算的能量。</p>'+
      '<details class="rt-how"><summary>帮忙与技能明细</summary><dl>'+
      [['主技能',r.skillName+' · Lv.'+r.skillLevel],['帮忙间隔',timer(r.interval)],['预计帮忙',num(r.helps)+' 次'],['携带上限',num(r.carry)+' 个'],['满包后帮忙',num(r.overflowHelps)+' 次'],[config.pityMode?'含保底触发率':'基础触发率',num(r.effectiveSkillRate,2)+'%']].map(([t,v])=>'<div><dt>'+t+'</dt><dd>'+v+'</dd></div>').join('')+
      '</dl>'+notes.map(note=>'<p>'+note+'</p>').join('')+'</details>'+
      '<details class="rt-how"><summary>帮忙速度与等级对照</summary>'+speedRef()+'</details></div>';
    results.querySelectorAll('details').forEach((d,i)=>{d.open=!!expanded[i];});
    const growth=results.querySelector('.rt-growth');
    function renderGrowth() {
      if (growth.open&&!growth.querySelector('.rt-levels')) growth.lastElementChild.innerHTML=progression(r);
    }
    growth.ontoggle=renderGrowth;
    renderGrowth();
  }
  function update() {
    config=engine.normalize(p,config);
    renderChoices(); settings.render(p,config); renderSave(); renderResult();
    const state=snapshot();
    try {localStorage.setItem(key,JSON.stringify(state));} catch {}
    document.dispatchEvent(new CustomEvent('atlas:rating',{detail:state}));
  }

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
      const fresh=engine.defaultConfig(byId.get(d.pick));
      for (const k of ['level','camp','favorite','bonus','energy','sleepHours','checkHours','hb','goldLocks','map','favTypes','exFood','exBerry','hours','skillBoost','judge','pityMode']) fresh[k]=config[k];
      changeForm(d.pick,fresh);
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
 let axis='total', input=window.getRating?.(), page=0, pinned=null, data=[], shown=[], focus=null, score, measure, label, digits, unit, top, target, boxMode, level, mode, counters, matrixExpanded=false;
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
   return src?'<img class="sr-photo" alt="" src="'+src+'">':'<span class="sr-photo">#'+esc(p.number)+'</span>';
 }
 function menu(r){
   const list=Object.entries(r.out.ingredients||{}).filter(([,n])=>n>0).sort((a,b)=>b[1]-a[1]);
   return list.map(([id,n])=>'<span title="'+esc(foods[id])+'">'+(art.food?.[id]?'<img src="'+art.food[id]+'" alt="'+esc(foods[id])+'">':esc(foods[id]))+fmt(n,1)+'</span>').join('');
 }
 // Re-use the same reference population across the matrix and all sorts.
 // Individual choices stay on the focused species unless 'clone' is requested.
 function environment(lv,clone){
   const cfg=cur(),env={level:lv,hours:duration()};
   for(const k of ['camp','favorite','bonus','energy','sleepHours','checkHours','hb','map','favTypes','exFood','exBerry','skillBoost','pityMode',
     ...(clone?['subskills','nature','skillLevel','shiny','ribbon']:[])])if(cfg[k]!==undefined)env[k]=cfg[k];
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
 const card=document.createElement('section');
 card.id='sr-matrix';card.className='rt-card';card.setAttribute('aria-label','全图鉴多维排名');
 function matrix(){
   const results=document.getElementById('rt-results');
   const p=entries.get(String(input?.id));
   if(!p||!results)return;
   const cfg=cur(),v=engine.evaluate(p,cfg);
   if(!v.valid)return;
   const peers=population(cfg.level);
   const pct=engine.percentiles?.(p,cfg,keys)||{};
   const note='其他形态采用同等级、中性性格、无副技能，各项取最优食材组合。横线表示同种样本全同分。';
   card.innerHTML='<div class="rt-row"><h3>多维排名</h3><button type="button" class="rt-link" id="sr-open-matrix" aria-expanded="'+matrixExpanded+'">'+(matrixExpanded?'收起':'全部 '+keys.length+' 项')+'</button></div>'+
     '<p>'+durationName()+(duration()===3?'不触发技能':'')+' · 点击指标查看排行</p>'+
     '<div class="sm-grid sm-head"><span>指标</span><span>当前值</span><span>同种百分位</span><span>全图鉴</span></div>'+
     keys.map(k=>{
       const [name,d]=axes[k];
       const n=rounded(v[k],d);
       let ahead=0,pool=1;
       for(const [id,options] of peers){
         if(id===p.id)continue;
         const best=Math.max(...options.map(o=>o[k]));
         if(!Number.isFinite(best))continue;
         pool++;
         if(rounded(best,d)>n)ahead++;
       }
       const rank=ahead+1;
       const percent=Number.isFinite(pct[k])?fmt(pct[k],1)+'%':'—';
       const content=axisValue(v[k],k);
       const position=noProc(k)?'<span class="sm-pos"><small>全员并列</small></span>':'<span class="sm-pos'+(rank<=Math.ceil(pool/10)?' sm-lead':'')+'"><b>'+rank+'</b><small> / '+pool+'</small></span>';
       return '<button type="button" class="sm-grid sm-row" data-sort="'+k+'" data-rank="'+rank+'" '+(!matrixExpanded&&!primary.includes(k)?'hidden ':'')+'aria-label="'+name+' '+content+'，同种百分位 '+percent+'，'+(noProc(k)?'全员并列':'全图鉴第 '+rank+' 名')+'，查看排行">'+
         '<span>'+name+'</span><strong>'+content+'</strong><span class="sm-pct"><span>'+percent+'</span>'+
         '<i><em style="width:'+Math.max(0,Math.min(100,pct[k]||0))+'%"></em></i></span>'+
         position+'</button>';
     }).join('')+'<p class="sm-explain"'+(matrixExpanded?'':' hidden')+'>'+note+'</p>';
   const verdict=results.querySelector('.rt-verdict');
   if(verdict)verdict.after(card);else results.append(card);
 }
 card.addEventListener('click',e=>{
   if(e.target.closest('#sr-open-matrix')){
     matrixExpanded=!matrixExpanded;
     by('open-matrix').setAttribute('aria-expanded',String(matrixExpanded));
     by('open-matrix').textContent=matrixExpanded?'收起':'全部 '+keys.length+' 项';
     card.querySelectorAll('.sm-row').forEach(b=>b.hidden=!matrixExpanded&&!primary.includes(b.dataset.sort));
     card.querySelector('.sm-explain').hidden=!matrixExpanded;
     return;
   }
   const b=e.target.closest('button[data-sort]');if(!b)return;
   reset(b.dataset.sort);
   const i=shown.findIndex(x=>x.current);
   if(i>=0){page=Math.floor(i/size);rows();}
   document.querySelector('#lab-nav [href="#strength"]')?.click();
 });
 function paint(){
   page=0;
   mode=by('mode').value;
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
     if(!p||role&&p.specialty!==role||stage==='last'&&p.next.length||stage==='first'&&p.previous)continue;
     if(!boxMode&&by('missing').checked&&owned.has(String(p.id)))continue;
     const route=hunts.get(p.id)?.find(r=>!map||map===r.key);
     if(map&&!route)continue;
     const current=mode==='current'&&candidate?.id===p.id;
     const r=h?build(p,engine.evaluate(p,{...h.config,hours:duration()}),h.uid,h):current?focus:best(p,populationById.get(p.id));
     if(!r||selectedFood&&r.n<=0)continue;
     if(target&&axis!=='foodCount'&&target!==(skillAxes.has(axis)?r.out.skillName||p.skill:p.type))continue;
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
   shown=q?data.filter(({p,out,saved})=>[p.id,p.name,p.english,p.traditional,p.number,p.skill,out.skillName,p.fruit,saved?.name].join(' ').toLowerCase().includes(q)):data;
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
   if(skillAxes.has(measure))return esc(out.skillName||p.skill)+' · Lv.'+out.skillLevel+' · '+(measure==='skills'?'发动率 '+fmt(out.skillRate,2)+'%':'预计 '+fmt(out.skills,2)+' 次');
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
   matrix();
   paint();
 });
 document.addEventListener('atlas:box',paint);
 setAxis('total');matrix();paint();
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
  panel.innerHTML='<div class="ls-links"><button type="button" id="ls-toggle" aria-expanded="false" aria-controls="ls-body">值得继续抓吗？ <span>⌄</span></button><button type="button" id="ls-compare">同专长排行</button><button id="ls-team" type="button">加入队伍</button></div>'+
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
    const msg=byPanel('result'),note=byPanel('explain');
    const val=document.createElement('b');val.textContent=r.count?(100*r.count/r.samples).toFixed(2)+'%':'样本中未出现';
    msg.replaceChildren(val,'　'+fmt(r.count)+' / '+fmt(r.samples)+' 只符合');
    note.textContent='同种、同食材组合与同等培养条件下，'+r.label+(higher?'至少达到 ':'超过 ')+fmt(r.threshold,2)+(hb?' 且已解锁帮手奖励':'')+'。仅估算性格与副技能组合，不含遇见、捕获或抽到指定食材的概率。'+(r.count===0?'样本中未出现也可能是组合稀少。':'');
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
  byPanel('compare').onclick=()=>{
    by('sr-reset').click();
    const axis=({技能:'skills',食材:'foodCount',树果:'berryEnergy'})[p.specialty]||'total';
    document.querySelector('#strength [data-axis="'+axis+'"]').click();
    by('sr-stage').value='all';by('sr-role').value=p.specialty;
    by('sr-role').dispatchEvent(new Event('change',{bubbles:true}));
    document.querySelector('#lab-nav [href="#strength"]').click();
  };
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
  const stats=()=>({...zero,ingredients:{},berries:{},interval:0});
  const add=(obj,key,n)=>{obj[key]=(obj[key]||0)+n};
  function sum(list){
    const r=stats();
    for(const row of list){
      for(const k of keys)r[k]+=row[k];
      for(const k in row.ingredients)add(r.ingredients,k,row.ingredients[k]);
      for(const k in row.berries)add(r.berries,k,row.berries[k]);
    }
    r.interval=r.helps>0?r.activeHours*perHour/r.helps:0;
    return r;
  }
  const factor=e=>e>80?.45:e>60?.52:e>40?.58:e>0?.66:1;
  const meal=e=>Math.max(1,9-Math.floor(Math.max(0,e-1)/10));
  const berryGain=(h,zone)=>h.v.unitBerry*(h.p.type==='超能力'?1+zone:1);
  // Successful help rolls accumulate until one (two on Skill/All) is stored.
  // A fractional attempt is the weighted mixture of adjacent integer counts.
  function stock(h){
    const n=h.rolls,r=h.rate;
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
    add(s.berries,h.p.fruit,n);s.berryCount+=n;s.berryEnergy+=power;s.total+=power;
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
    const c={...row.config,...env,hours:24,energy:0,hb:0};
    const v=E.evaluate(p,c);
    if(!v.valid)throw new RangeError('缺少基础数据 '+p.name);
    const nature=E.natures.find(n=>n.id===v.config.nature);
    const foods=E.foodLevels.filter(lv=>v.config.level>=lv).map((lv,i)=>{
      const [id,count]=p.ingredients[lv][v.config.slots[i]];
      return [id,count+v.foodExtra+clamp(opts.foodBonus,0,10,0)];
    });
    const eventBerry=clamp(opts.berryBonus,0,10,0),qty=v.berryQty+eventBerry;
    const mean=qty+(foods.reduce((a,b)=>a+b[1],0)/foods.length-qty)*v.foodRate/100;
    const startEnergy=clamp(row.startEnergy,0,150,clamp(opts.startEnergy,0,150,100));
    const publicConfig={...v.config,energy:startEnergy};
    const result={id:p.id,p,index,name:row.name||p.name,uid:row.uid,config:publicConfig,skillName:v.skillName,
      active:v.active,carry:v.carry,stock:v.stock,skillRate:v.skillRate,effectiveSkillRate:v.effectiveSkillRate,foodRate:v.foodRate,
      skillLevel:v.skillLevel,unitBerry:v.unitBerry,berryQty:qty,startEnergy,wakeReady:0,awake:stats(),asleep:stats(),hourly:[]};
    return {p,index,v,c,result,foods,qty,mean,eventBerry,room:v.carry/mean,rate:v.effectiveSkillRate/100,
      clock:600,interval:v.interval,energy:startEnergy,area:1+v.config.bonus/100,rolls:0,pending:0,
      healing:nature.up==='V'?1.2:nature.down==='V'?.88:1,inUse:false,energyArea:0,multArea:0};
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
      if(last&&last.party.length===party.length&&last.party.every((h,j)=>party[j]===h))last.to=to;
      else spans.push({from,to,party,bonuses:activeBonuses(party)});
    }
    return spans;
  }

  const randomFoods=E.foodBase.map((_,i)=>i).slice(1);
  const complementary=name=>/^(正电|负电)/.test(name);
  // Random effects are spread across the active team, weighting cheer toward tired helpers.
  // Triggered extra helps never emit skill rolls or consume normal bag capacity.
  function effect(h,party,ctx,name,times,level,allowBonus=true){
    if(times<=0)return;
    const s=h.out, pick=a=>a[Math.min(level,a.length)-1];
    const resource=E.resource[name]?pick(E.resource[name][1]):0;
    const direct=E.strength[name]?pick(E.strength[name])*times*h.area:0;
    s.skillEnergy+=direct;s.total+=direct;
    if(name.includes('梦之碎片'))s.shards+=resource*times;
    function heal(target,amount){
      const gain=amount*target.healing*times;
      s.healing+=gain;
      if(ctx.dynamic&&gain>0)target.energy=Math.min(150,target.energy+gain);
    }
    function randomHeal(amount){
      const lo=Math.min(...party.map(t=>t.energy)), ties=party.filter(t=>t.energy===lo).length;
      for(const t of party)heal(t,amount*.5*(1/party.length+(t.energy===lo?1/ties:0)));
    }
    function ingredients(ids,count){
      for(const id of ids)food(s,id,times*count/ids.length,h.area,true);
    }
    function burstFor(own,others){
      for(const t of party)berry(s,t,times*(h===t?own:others),ctx.zone,true);
    }
    function giveRolls(rolls){
      if(!allowBonus)return;
      for(const t of party){
        const chance=1-Math.pow(1-t.v.skillRate/100,rolls);
        t.pending=1-(1-t.pending)*Math.pow(1-chance/party.length,times);
      }
    }
    switch(name){
    case '梦魇（能量填充M）':
      if(ctx.dynamic)for(const t of party)if(t.p.type!=='恶')t.energy=Math.max(0,t.energy-12*times);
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
      ingredients(h.p.ingredients[60].map(r=>r[0]),resource);break;
    case '怪力钳（食材精选S）':
      ingredients([4,10,12,16],pick(E.resource['食材精选S'][1])*1.185);break;
    case '超幸运（食材精选S）':
      ingredients([2,7,15,17],pick(E.resource['食材精选S'][1])*.842);
      s.shards+=times*pick([500,720,1030,1440,2000,2800,4000])*(.131+5*.027);break;
    case '活力疗愈S': randomHeal(resource);break;
    case '活力全体疗愈S': for(const t of party)heal(t,resource);break;
    case '活力填充S': heal(h,resource);break;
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
      for(const t of party)production(t,times*resource/party.length,0,ctx.zone,true);
      break;
    case '帮手加速（属性）': {
      const n=pick(boosts)[typeIndex(party,h.p.type)];
      for(const t of party)production(t,times*n,0,ctx.zone,true);
      break;
    }
    case '治愈波动（活力疗愈S）': {
      const n=pick([1,2,2,3,4,4])+(party.some(t=>t.p.number===381)?pick([1,1,2,2,2,3]):0);
      const weight=Math.min(1,2/party.length);
      for(const t of party){
        heal(t,pick([6,8,10,13,17,22])*weight);
        production(t,times*n*weight,0,ctx.zone,true);
      }
      break;
    }
    case '蹭蹭脸颊（活力疗愈S）':
      randomHeal(pick([9,12,16,20,27,35]));giveRolls(level+1);break;
    case '帮手照应S':
      for(const t of party)production(t,times*pick([3,3,4,4,5,6,7])/party.length,0,ctx.zone,true);
      giveRolls(pick([1,2,2,3,4,5,6]));break;
    case '模仿（技能复制）':
    case '变身（技能复制）': {
      const list=party.filter(t=>t!==h&&!t.v.skillName.includes('技能复制'));
      if(!list.length)effect(h,party,ctx,'活力填充S',times,level,allowBonus);
      for(const t of list)effect(h,party,ctx,t.v.skillName,times/list.length,level,allowBonus);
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
    const occupied=ctx.inventory==='full'?0:ctx.inventory==='infinite'?helps:Math.min(helps,Math.max(0,h.room-h.rolls));
    h.rolls+=occupied;
    production(h,occupied,helps-occupied,ctx.zone);
  }
  function collect(party,ctx){
    for(const h of party){
      const [one,expected]=stock(h);
      h.ready=100*one;h.rolls=0;h.pending=0;
      activate(h,party,ctx,expected);
    }
    for(const h of party)if(h.pending>0)activate(h,party,ctx,h.pending,true);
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
  function finish(h,ctx){
    const m=h.result;
    for(const s of [m.awake,m.asleep]){
      if(s.helps)s.interval=s.activeHours*perHour/s.helps;
    }
    Object.assign(m,sum([m.awake,m.asleep]));
    const secs=perHour*m.activeHours;
    m.endEnergy=m.hourly.at(-1)?.energy??h.energy;
    m.energyAvg=secs?h.energyArea/secs:m.startEnergy;
    m.energyMultiplier=secs?h.multArea/secs:1;
    m.timeToFull=!secs||ctx.inventory==='infinite'?null:ctx.inventory==='full'?0:h.room*(m.awake.interval||m.interval)/perHour;
    m.distribution=[{kind:'berry',id:h.p.fruit,qty:h.qty,probability:100-m.foodRate,helps:m.berryHelps},
      ...h.foods.map(([id,qty])=>({kind:'food',id,qty,probability:m.foodRate/h.foods.length,helps:m.foodHelps/h.foods.length}))];
    return m;
  }
  function analyze(input=[],opts={}){
    const sleep=clamp(opts.sleepHours,0,24,8.5),awake=Math.round((24-sleep)*perHour);
    const every=Math.round(perHour*clamp(opts.checkHours,.25,24,3)),warnings=new Set();
    const foods=[...new Set((Array.isArray(opts.unlockedFoods)?opts.unlockedFoods:[]).map(Number).filter(i=>E.foodBase[i]))];
    const ctx={foods:foods.length?foods:randomFoods,zone:0,dynamic:opts.dynamicEnergy!==false,inventory:opts.inventory||'normal'};
    const env={sleepHours:sleep,checkHours:every/perHour,pityMode:(opts.pity??opts.pityMode)!==false};
    for(const k of ['camp','favorite','map','favTypes','exFood','exBerry','bonus','skillBoost'])if(opts[k]!=null)env[k]=opts[k];
    const helpers=input.map((row,i)=>prepare(row,i,opts,env)),spans=buildSchedule(opts,helpers,warnings);
    const hourly=[],bonuses=activeBonuses([]),collections=new Set([awake,day,...spans.map(s=>s.to)]);
    const meals=new Set((Array.isArray(opts.meals)?opts.meals:[.5,5.5,11.5]).slice(0,3)
      .map(n=>Math.round(Number(n)*perHour)).filter(t=>t>=0&&t<awake));
    for(let t=every;t<awake;t+=every)collections.add(t);
    const events=[...new Set([...collections,...meals,...Array.from({length:25},(_,i)=>i*perHour)])].sort((a,b)=>a-b);
    for(const {from,to,party,bonuses:b} of spans){
      for(const k in b)bonuses[k]=Math.max(bonuses[k],b[k]);
      for(const h of party){
        const external=b.hb-(h.v.active.includes('helperBonus')?1:0),initial=h.v.reduction;
        h.interval=h.v.interval*(100-Math.min(35,initial+5*external))/(100-initial);
        h.result.config.hb=Math.max(h.result.config.hb,external);
        h.ready=0;
      }
      let prev=from;
      for(const t of events){
        if(t<from||t>to||t===from&&from!==0)continue;
        const state=t<=awake?'awake':'asleep';
        for(const h of party){
          h.out=h.result[state];
          if(t>prev)progress(h,t-prev,ctx);
        }
        if(ctx.dynamic&&meals.has(t)){
          for(const h of party){h.energy=Math.min(150,h.energy+meal(h.energy));h.clock=600}
        }
        if(t===day)for(const h of helpers)h.beforeWake=h.energy;
        if(t>0&&collections.has(t))collect(party,ctx);
        else if(t%perHour===0)for(const h of party)h.ready=stock(h)[0]*100;
        if(t===day)for(const h of party){
          h.energy=h.beforeWake;h.result.wakeReady=h.ready;
        }
        if(t%perHour===0)record(helpers,t/perHour,party,hourly);
        prev=t;
      }
    }
    const members=helpers.map(h=>finish(h,ctx));
    const totals=sum(members);
    totals.awake=sum(members.map(m=>m.awake));totals.asleep=sum(members.map(m=>m.asleep));
    if(totals.overflowHelps>.01&&ctx.inventory==='normal')warnings.add('预计满包后仍会帮忙 '+totals.overflowHelps.toFixed(1)+' 次，这部分只计树果。');
    if(members.some(m=>m.skillName==='挥指'||m.skillName.includes('技能复制')))warnings.add('挥指与技能复制按可用技能等权估算。');
    if(members.some(m=>/^(超幸运|怪力钳|月光|画皮|树果汁|礼物|蓄力)/.test(m.skillName)))warnings.add('特殊技能的随机加成按长期均值估算。');
    return {members,totals,hourly,bonuses,warnings:[...warnings]};
  }
  window.AtlasTeam={analyze};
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
const img=(id,n=48,type='pokemon')=>art[type]?.[id]?`<img src="${art[type][id]}" width="${n}" height="${n}" alt="">`:'';
const tint=['#496be0','#24a08d','#d98a32','#9971dc','#dc668d','#509bbc','#b16a54','#76883c','#cb54b5','#3f7b87'];
const clone=v=>JSON.parse(JSON.stringify(v)), key='atlas-squads-v1';
const fields=['map','favTypes','exFood','exBerry','skillBoost','bonus','camp','sleepHours','energy','checkHours','pityMode'];
function env(c={}){
 const a=E.normalize(dex.get('25'),{...c,map:c.map??1});
 return {...Object.fromEntries(fields.map(k=>[k,a[k]])),pity:a.pityMode,
 foodBonus:Math.round(clamp(c.foodBonus,0,10,0)),berryBonus:Math.round(clamp(c.berryBonus,0,10,0)),
 unlockedFoods:M.keys.map(Number).filter(i=>!Array.isArray(c.unlockedFoods)||!c.unlockedFoods.length||c.unlockedFoods.includes(i)),
 inventory:['full','infinite'].includes(c.inventory)?c.inventory:'normal',dynamicEnergy:c.dynamicEnergy!==false,startEnergy:clamp(c.startEnergy,0,150,100),wake:clamp(c.wake,0,23.99,7),meals:[.5,5.5,11.5].map((v,i)=>clamp(c.meals?.[i],0,23.99,v)).sort((a,b)=>a-b)};
}
const newMember=(id,c,uid,name)=>{
 const p=dex.get(String(id));if(!p)throw Error('无效的宝可梦');
 return {id:p.id,config:E.normalize(p,{...(c||E.defaultConfig(p)),hours:24}),uid:typeof uid==='string'?uid.slice(0,80):undefined,name:String(name||p.name).slice(0,30)};
};
function squad(a={}){
 const members=(a.members||[]).slice(0,10).map(r=>newMember(r.id,r.config,r.uid,r.name));
 const sessions=(a.sessions||[]).slice(0,6).map(x=>({at:clamp(x.at,0,23.75,0),idx:[...new Set(x.idx.filter(i=>Number.isInteger(i)&&!!members[i]))].slice(0,5)})).sort((a,b)=>a.at-b.at).filter((x,i,all)=>!i||x.at>all[i-1].at);
 if(!sessions.length)sessions.push({at:0,idx:members.slice(0,5).map((_,i)=>i)});
 sessions[0].at=0;
 return {name:String(a.name||'我的队伍').slice(0,28),members,sessions,env:env(a.env),cook:M.normalize(a.cook),demo:!!a.demo,cooked:!!a.cooked};
}
function sample(){
 return squad({name:'示例队伍',demo:true,env:{map:1,favTypes:['电','火','水']},members:['25','6','9','3','700'].map(id=>newMember(id))});
}
let teams=[],index=0,slot=0,tab='report',period=7,prior,toastTimer,report,plan,drag;
try{const p=JSON.parse(localStorage.getItem(key));teams=p.teams.map(squad);index=teams[p.index]?+p.index:0}catch{}
if(!teams.length)teams=[sample()];
const team=()=>teams[index], line=()=>team().sessions[slot]||team().sessions[0];
const clock=(hr,s=team().env)=>{const minutes=Math.round(((hr+s.wake+24)%24)*60)%1440;return String(Math.floor(minutes/60)).padStart(2,'0')+':'+String(minutes%60).padStart(2,'0')};
const sessions=t=>t.sessions.map((x,i)=>({start:x.at,end:t.sessions[i+1]?.at??24,indices:x.idx}));
const sim=(t=team())=>AtlasTeam.analyze(t.members,{...t.env,sessions:sessions(t)});
function toast(text,undo=false,jump=false){
 clearTimeout(toastTimer);const n=tm('toast');
 n.hidden=false;n.textContent=text+' ';
 if(undo){const b=document.createElement('button');b.textContent='撤销';b.onclick=()=>{if(prior){({teams,index,slot}=prior);prior=null;persist();show()}n.hidden=true};n.append(b)}
 if(jump){const a=document.createElement('a');a.href='#team';a.textContent='查看队伍';a.onclick=()=>n.hidden=true;n.append(a)}
 toastTimer=setTimeout(()=>n.hidden=true,5400);
}
new MutationObserver(()=>{if(root.hidden)tm('toast').hidden=true}).observe(root,{attributes:true,attributeFilter:['hidden']});
function persist(){
 try{localStorage.setItem(key,JSON.stringify({teams,index}));return true}catch{toast('保存失败，请导出阵容备份。');return false}
}
function edit(fn,msg,jump=false){
 prior=clone({teams,index,slot});fn(team());slot=Math.min(slot,team().sessions.length-1);
 if(team().demo&&JSON.stringify(prior.teams[prior.index])!==JSON.stringify(team())&&prior.index===index){team().demo=false;if(team().name==='示例队伍')team().name='我的队伍'}
 const ok=persist();show();if(ok&&msg)toast(msg,true,jump);
}
function select(i){if(!teams[i])return;index=i;slot=0;persist();show()}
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
function total(r=report,m=plan,t=team(),n=period){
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
 const t=team(),a=report.totals,n=period,p=total(),r=rank(p),v=[a.berryEnergy*n,t.cooked?plan.mean*n/7:a.foodEnergy*n,a.skillEnergy*n], labels=['树果',t.cooked?'料理':'食材','技能'];
 tm('summary').innerHTML=`<div class="tm-hero">
 <div class="tm-power"><div class="tm-opts">${tabs('period',{1:'日均',7:'一周'},n)}<button data-tm="basis" title="切换食材与料理统计方式">${t.cooked?'按料理排程':'按食材原料'} ⇄</button>${actions.night?btn('night','今晚能遇见谁 →'):''}</div>
 <div class="tm-powerline"><b>${f(p)}</b><span>预计总能量</span></div>
 <div>${E.maps[t.env.map]?.name||'自选喜好'} · ${r.name}${r.next?'　距'+r.next+' 还差 '+f(r.remaining):''}</div></div>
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
   return `<button data-tm="member" data-i="${i}" class="tm-card" style="--accent:${tint[i]}" draggable="true" title="编辑 ${esc(h.name)}">
   <span class="tm-lv">Lv.${h.config.level}${h.config.shiny?' ✦':''}</span>
   ${img(h.id,70)}<strong>${esc(h.name)}</strong><small>${r.p.specialty}专长 · ${f(r.total*period)}</small>
   <i style="width:${report.totals.total?Math.min(100,r.total/report.totals.total*100):0}%"></i></button>`;
 }).join('');
 tm('environment').innerHTML=`<button data-tm="settings">${m?.name||'自选喜好'} · 场地 +${s.bonus}%　${s.camp?'好露营券 · ':''}每 ${f(s.checkHours,2)} 小时收取 · 睡眠 ${s.sleepHours} 小时</button>${t.demo?'<span>编辑后自动保存</span>':t.members.length>group.idx.length?btn('roster','候补 '+(t.members.length-group.idx.length)):'<span>自动保存</span>'}`;
 tm('warnings').innerHTML=[...new Set(report.warnings||[])].map(x=>'<p>'+esc(x)+'</p>').join('');
}
function paint(){
 for(const b of tm('tabs').children)b.setAttribute('aria-pressed',String(tab===b.dataset.pane));
 const render=api.views[tab];
 if(render)render();
}
function show(){
 report=sim();plan=M.plan(report,team().env,team().cook);
 summary();lineup();paint();
}
function go(v){tab=v;paint()}
Object.assign(actions,{
 period:i=>{period=+i;summary();lineup();paint()},
 basis:()=>edit(t=>t.cooked=!t.cooked),session:i=>{slot=+i;lineup();paint()},
 new:()=>create({name:'队伍 '+(teams.length+1),env:team().env},'已新建空队伍'),
 sync:()=>{
   const box=getAtlasHelpers(),list=team().members.map(h=>box.find(a=>a.uid===h.uid));
   if(!list.some(Boolean))return toast('没有已关联的盒中个体。可在成员编辑中存入盒子。');
   edit(t=>{list.forEach((h,i)=>{if(h)t.members[i]=newMember(h.id,h.config,h.uid,h.name)})},'已同步 '+list.filter(Boolean).length+' 只盒中伙伴');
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
tm('cards').ondrop=e=>{e.preventDefault();const n=e.target.closest('.tm-card');if(n&&drag!=null)edit(()=>{const a=line().idx,b=a.indexOf(+n.dataset.i);a.splice(a.indexOf(drag),1);a.splice(b,0,drag)});drag=null};
tm('cards').ondragend=()=>drag=null;
const api=window.TeamUI={tm,root,E,M,dex,art,esc,f,clamp,btn,opt,options,img,tint,clone,env,newMember,squad,sample,team,line,clock,sessions,sim,toast,edit,select,create,discard,add,modal,close,actions,rank,total,stats,stack,foodList,tabs,paint,show,go,views:{},get teams(){return teams},get index(){return index},get slot(){return slot},get data(){return report},get plan(){return plan},get period(){return period},get tab(){return tab},
 removeTeam:()=>edit(()=>{teams.splice(index,1);if(!teams.length)teams.push(squad());index=slot=0},'已移除队伍'),
 importTeams:items=>{const list=items.map(squad);edit(()=>{index=teams.length;teams.push(...list);slot=0},'已导入 '+list.length+' 支队伍')},
 setSlot:v=>slot=v,fields};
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
const time=v=>String(Math.floor(v)).padStart(2,'0')+':'+String(Math.round(v*60)%60).padStart(2,'0');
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
 copy.members[revision.i]=newMember(selected.id,selected.config,revision.row.uid,revision.name);
 const delta=sim(copy).totals.total-A.data.totals.total;
 handoff.firstElementChild.textContent=revision.name+' · 队伍日能量 '+(delta>0?'+':'')+f(delta);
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
 edit(t=>t.members[v.i]=newMember(selected.id,selected.config,v.row.uid,v.name),'已更新 '+v.name+' 的队伍配置');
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
function member(){
 const p=dex.get(editing.id),c=editing.config, available=(p.previous?[p.previous]:[]).concat(p.next||[]);
 modal('编辑伙伴',`<form id="te-member">
 <div class="tm-row"><div class="tm-opts">${img(p.id,58)}<div><h3>${p.name}</h3><small>${p.type} · ${p.specialty}专长</small></div></div>
 <div class="tm-opts">${btn('switch','替换')}${btn('inspect','查看评级')}</div></div>
 <div class="tm-live" id="te-diff"></div>
 <div class="tm-fields">
 <label>昵称<input id="te-name" maxlength="30" value="${esc(editing.name)}"></label>
 ${number('等级','level',c.level,1,100)}
 ${field('性格','nature',E.natures.map(n=>opt(n.id,n.up?n.name+' '+n.description:n.name,c.nature)).join(''))}
 ${number('主技能等级','skillLevel',c.skillLevel,1,8)}
 ${field('实际进化次数','evolutions',Array.from({length:E.defaultConfig(p).evolutions+1},(_,i)=>opt(i,i+' 次',c.evolutions)).join(''))}
 ${p.id==='151'?field('主技能','skillId',E.mew.map(x=>opt(x.id,x.name,c.skillId)).join('')):''}
 ${field('睡眠缎带','ribbon',E.ribbonHours.map(v=>opt(v,v?v+' 小时':'无',c.ribbon)).join(''))}
 ${number('基础持有上限 · 0 自动','carryBase',c.carryBase,0,150)}
 ${[1,30,60].map((v,i)=>field('Lv.'+v+' 食材','food'+i,p.ingredients[v].map(([k,n],j)=>opt(j,KitchenData.foods[k]+' ×'+n,c.slots[i])).join(''))).join('')}</div>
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
   const temp=clone(team());temp.members[active]=newMember(p.id,c,editing.uid,editing.name);
   const result=sim(temp);const diff=result.totals.total-A.data.totals.total;
   by('diff').innerHTML='日能量 '+small(result.members[active].total)+'　全队变化 '+'<b>'+(diff>0?'+':'')+f(diff)+'</b>'+'　日触发 '+small(result.members[active].skills);
 }
 by('member').oninput=preview;
 by('member').onsubmit=e=>{e.preventDefault();preview();close();edit(t=>t.members[active]=newMember(p.id,c,editing.uid,editing.name),'伙伴配置已更新')};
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
 ${number('睡眠时长 · 小时','sleepHours',d.sleepHours,0,24,.25)}
 ${number('清醒时收取间隔 · 小时','checkHours',d.checkHours,.25,24,.25)}
 ${field('背包模式','inventory',options({normal:'正常收取',full:'始终满包',infinite:'无上限'},d.inventory))}
 ${field('活力模式','dynamicEnergy',options({1:'按时间与回复变化',0:'固定活力'},+d.dynamicEnergy))}
 ${number('起始或固定活力 %','startEnergy',d.dynamicEnergy?d.startEnergy:d.energy,0,150)}
 ${bool('技能计入保底','pityMode',d.pityMode)}</div>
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
 by('env').onsubmit=e=>{e.preventDefault();if(!collect())return;close();edit(t=>t.env=env(draft),'队伍设定已应用')};
}
function collect(){
 if(!by('env').reportValidity())return false;
 draft.unlockedFoods=M.keys.filter(k=>by('unlock'+k).checked).map(Number);
 if(!draft.unlockedFoods.length){by('unlocked').closest('details').open=true;by('unlock1').focus();by('unlock1').setCustomValidity('请至少选择一种食材');by('unlock1').reportValidity();by('unlocked').onchange=()=>by('unlock1').setCustomValidity('');return false}
 for(const k of ['map','bonus','berryBonus','foodBonus','sleepHours','checkHours','startEnergy','skillBoost'])draft[k]=+by(k).value;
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
 modal('智能补位',`<p>保留当前成员，逐一试算候选加入后全队的原料日能量变化。满员时试算替换，轮换中的同一成员会一并更新。</p>
 <div class="tm-fields">${field('候选来源','source',options({box:'我的盒子',dex:'图鉴 · 中性 Lv.60'},getAtlasHelpers().length?'box':'dex'))}
 ${field('目标位置','target',(line().idx.length<5&&team().members.length<10?opt(-1,'空位',-1):'')+line().idx.map(i=>opt(i,'替换 '+team().members[i].name)).join(''))}</div><div id="te-list"></div>`);
 function run(){
   replace=+by('target').value;
   if(!by('target').options.length){by('list').textContent='已达 10 只上限，请从候补中选择。';return}
   const current=team(),deck=by('source').value==='box'?getAtlasHelpers().filter(h=>!current.members.some(r=>r.uid===h.uid)):AtlasDex;
   const base=A.data.totals.total;
   matches=deck.map(h=>{
     const alt=clone(current), m=newMember(h.id,h.config,h.uid,h.name);
     if(replace<0)alt.sessions[A.slot].idx.push(alt.members.push(m)-1);else alt.members[replace]=m;
     const r=sim(alt);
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
   if(add(newMember(h.id,h.config,h.uid,h.name),replace,reserve))close();
 },
 rated:()=>{const {id,config}=getRating();if(add(newMember(id,config),replace,reserve))close()},
 remove:()=>{close();edit(t=>discard(t,active),'已从所有时段移除该伙伴')},
 double:()=>{if(add(newMember(editing.id,editing.config,undefined,editing.name),-1,line().idx.length===5))close()},
 left:()=>move(-1),right:()=>move(1),shareone:()=>A.shareMember(active),
 inspect:()=>{close();revision={t:team(),row:team().members[active],i:active,id:editing.id,name:editing.name};visitRating(editing.id,{...editing.config,...props(team().env,A.fields),hb:Math.min(4,A.data.bonuses.hb-(A.data.members[active].active.includes('helperBonus')?1:0))},editing.uid)},
 form:id=>{
   const before=dex.get(editing.id),p=dex.get(id),c=editing.config;
   const diff=E.defaultConfig(p).evolutions-E.defaultConfig(before).evolutions;
   editing=newMember(id,{...c,evolutions:+c.evolutions+diff,skillLevel:+c.skillLevel+diff},undefined,editing.name===before.name?p.name:editing.name);member();
 },
 savebox:()=>{const uid=saveAtlasHelper(editing.id,editing.config);if(uid){close();edit(t=>t.members[active]=newMember(editing.id,editing.config,uid,editing.name),'已关联新存档')}},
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
 function breakdown(){
   const b=A.data, grouped={};
   function add(k,n){grouped[k]=(grouped[k]||0)+n}
   for(const [i,m]of b.members.entries()){
     const x=state==='all'?m:m[state];
     if(source==='member')add((i+1)+' · '+m.name,x.total);
     if(source==='skill')add(m.skillName||m.p.skill,x.skillEnergy);
     if(source==='food')for(const [k,n] of Object.entries(x.ingredients))add(KitchenData.foods[k],n*AtlasEval.foodBase[k]*(1+team().env.bonus/100));
     if(source==='berry')add(m.p.fruit,x.berryEnergy);
   }
   const entries=Object.entries(grouped).sort((a,b)=>b[1]-a[1]).filter(([,n])=>n>0);
   const total=entries.reduce((a,b)=>a+b[1],0);
   return '<div class="tm-bars">'+entries.map(([k,n],i)=>`<div><span>${esc(k)}</span><i><em style="background:${tint[i%10]};width:${100*n/entries[0][1]}%"></em></i><strong>${f(n*A.period)}</strong><small>${f(n/total*100,1)}%</small></div>`).join('')+'</div>'+(entries.length?'':'<p>此分类没有直接能量贡献。</p>');
 }
 function report(){
   const b=A.data,a=state==='all'?b.totals:b.totals[state],n=A.period,ms=b.members;
   const cols=['成员','原料能量','树果','食材','技能触发','帮忙次数'];
   if(details)cols.push('树果能量','食材能量','技能能量','协助贡献¹','间隔','活力系数','持有','满包时间','醒来有技能','平均活力','净回复','碎片','活动树果','活动能量','额外帮忙','满包帮忙','技能树果','技能食材','技能率','含保底技能率');
   const rows=ms.map((m,i)=>{
     const x=state==='all'?m:m[state];
     const r=[`<button class="tm-name" data-tm="member" data-i="${i}">${img(m.id,30)}${esc(m.name)}</button>`,f(n*x.total),f(n*x.berryCount,1),f(n*x.foodCount,1),f(n*x.skills,2),f(n*x.helps,1)];
     if(details)r.push(f(n*x.berryEnergy),f(n*x.foodEnergy),f(n*x.skillEnergy),f(n*x.indirect),f(x.interval,1)+' 秒',f(m.energyMultiplier,2),f(m.carry),hmin(m.timeToFull),f(m.wakeReady,1)+'%',f(m.energyAvg,1)+'%',f(n*x.healing,1),f(n*x.shards),f(n*x.eventBerries,1),f(n*x.eventBerryEnergy),f(n*x.extraHelps,1),f(n*x.overflowHelps,1),f(n*x.skillBerryCount,1),f(n*x.skillFoodCount,1),f(m.skillRate,2)+'%',f(m.effectiveSkillRate,2)+'%');
     return r;
   });
   const extras=[['帮手奖励',b.bonuses.hb],['活力回复',b.bonuses.energy],['碎片奖励',b.bonuses.dream],['研究经验',b.bonuses.expR],['睡眠经验',b.bonuses.expSleep]].filter(([,v])=>v).map(([k,v])=>k+' ×'+v);
   pane.innerHTML=`<div class="tm-row">${tabs('state',{all:'全部',awake:'清醒',asleep:'睡眠'},state)}${btn('details',details?'收起细节':'全部指标')}</div>
   <div class="tm-metrics">${stats('树果 · 颗',f(n*a.berryCount,1))}${stats('食材 · 份',f(n*a.foodCount,1))}${stats('技能 · 次',f(n*a.skills,1))}${stats('帮忙 · 次',f(n*a.helps))}</div>
   ${extras.length?'<p>同时生效上限　'+extras.join('　')+'</p>':''}
   ${rows.length?table(cols,rows):'<p>添加伙伴后即可查看产出。</p>'}
   ${details?'<p>¹ 间接帮忙、技能产物与活动增量已计入树果和食材。活力、满包与醒来状态为单日参考。横向滚动可查看全部指标。</p>':''}
   <div class="tm-row tm-gap"><h4>能量贡献</h4>${tabs('group',{member:'成员',berry:'树果',food:'食材',skill:'技能'},source)}</div>
   ${breakdown()}
   <details><summary>食材清单与帮忙概率</summary><div class="tm-opts">${foodList(Object.fromEntries(Object.entries(a.ingredients).map(([k,v])=>[k,n*v])))||'暂无食材'}</div>
   ${ms.map((m,i)=>`<h4>${esc(m.name)} · 食材率 ${f(m.foodRate,2)}% · 技能率 ${f(m.skillRate,2)}%</h4>`+table(['一次帮忙','数量','概率','日均次数'],m.distribution.map(x=>[x.kind==='berry'?x.id:KitchenData.foods[x.id],f(x.qty,2),f(x.probability,2)+'%',f(x.helps,2)]))).join('')}</details>
   <details><summary>技能效果与估算范围</summary>${table(['成员','主技能','日触发','日扩锅','大成功加成','额外帮忙'],ms.map(m=>[esc(m.name),esc(m.skillName||m.p.skill)+' Lv.'+m.skillLevel,f(m.skills,2),f(m.pot,1),f(m.crit,1)+'%',f(m.extraHelps,1)]))}<p>${(b.warnings||[]).map(esc).join('　')}</p></details>`;
 }
 function forecast(){
   const t=team(),b=A.data, days=Math.floor(duration/24),h=duration%24,lo=Math.floor(h),a=b.hourly[lo],c=b.hourly[lo+1];
   const at=k=>days*b.totals[k]+a[k]+(c[k]-a[k])*(h-lo);
   const meals=Array.from({length:Math.ceil(duration/24)},(_,day)=>t.env.meals.reduce((sum,v,i)=>sum+(day*24+v<=duration?A.plan.slots[((weekday+day)%7)*3+i].expected:0),0)).reduce((s,x)=>s+x,0);
   const energy=base+at('berryEnergy')+at('skillEnergy')+(t.cooked?meals:at('foodEnergy'));
   const r=rank(energy);
   tm('projection').innerHTML=`<b>${f(energy)}　${r.name}</b><span>${r.next?'距'+r.next+' 还差 '+f(r.remaining):''}　${t.cooked?'计入排程料理':'按食材原料'} · 起床后 ${f(duration,2)} 小时</span>`;
 }
 const metrics={total:'累计能量',energy:'活力',ready:'技能就绪概率',skills:'累计发动次数',helps:'累计帮忙次数',level:'等级收益'};
 function chart(){
   const b=A.data,t=team(),lv=metric==='level',pct=['energy','ready'].includes(metric);
   if(who>=b.members.length)who=-1;
   const all=who<0,m=all?b:b.members[who];
   const levels=[1,10,20,25,30,40,50,55,60,65,70,80,90,100];
   const vals=lv?levels.map(level=>{
     const copy=clone(t);for(const h of copy.members)h.config.level=level;
     const r=sim(copy);return (all?r.totals:r.members[who]).total;
   }):m.hourly.map(h=>h[metric]);
   const max=Math.max(pct?100:1,...vals)*1.05;
   const points=vals.map((v,i)=>[50+564*i/(vals.length-1),165-v*147/max]);
   const path=points.map(v=>v.join(',')).join(' '),label=i=>lv?'Lv.'+levels[i]:clock(i);
   const ticks=lv?[0,3,6,9,13]:[0,6,12,18,24];
   const svg=`<svg class="tm-curve" viewBox="0 0 642 197" role="img" aria-label="${metrics[metric]}">
     <defs><linearGradient x2="0" y2="1" id="tm-fade"><stop stop-color="#719afd" stop-opacity=".3"/><stop offset="1" stop-color="#719afd" stop-opacity=".02"/></linearGradient></defs>
     ${[0,1,2,3].map(i=>`<path d="M50 ${165-49*i}h564" stroke="#e3eaf6"/><text x="44" y="${169-49*i}" text-anchor="end">${max>9999?f(i/3*max/1000,1)+'k':f(i/3*max,1)}</text>`).join('')}
     ${lv?'':`<rect x="${614-t.env.sleepHours*23.5}" y="18" width="${t.env.sleepHours*23.5}" height="147" fill="#e9edfe"/>`}
     <polygon points="50,165 ${path} 614,165" fill="url(#tm-fade)"/><polyline points="${path}" stroke="#4163d6" stroke-width="3" fill="none" stroke-linejoin="round"/>
     ${ticks.map(i=>`<text x="${points[i][0]}" y="187" text-anchor="middle">${label(i)}</text>`).join('')}
     <line id="tm-cross" y1="17" y2="165" stroke="#5573bf" stroke-dasharray="3,4"/><circle id="tm-dot" fill="#3157d2" stroke="#fff" stroke-width="2" r="5"/></svg>`;
   pane.innerHTML=`<div class="tm-row"><h3>${lv?'全队统一等级 · 日能量':'24 小时趋势'}</h3>
     <div class="tm-opts"><select id="tm-metric" aria-label="报告指标">${options(metrics,metric)}</select>
     <select id="tm-who" aria-label="查看成员">${opt(-1,'全队'+(pct?'平均':''),who)}${b.members.map((v,i)=>opt(i,v.name,who)).join('')}</select></div></div>
     <div class="tm-chart"><strong id="tm-hover"></strong>${svg}<input aria-label="曲线取样点" id="tm-range" type="range" min="0" max="${vals.length-1}" step="1"></div>
     <p>${lv?'横轴按关键等级分段，Lv.70 以上为推演。各级均按原料口径。':'阴影为睡眠时段。累计能量按原料口径，技能就绪率显示收取前状态。'}</p>
     <h3>卡比兽能量预测</h3>
     <div class="tm-fields"><label>起床时已有能量<input id="tm-base" type="number" min="0" max="9999999999" value="${base}"></label><label>起始日<select id="tm-day">${M.days.map((v,i)=>opt(i,'周'+v,weekday)).join('')}</select></label><label>预测时长（小时）<input id="tm-duration" type="number" min="0" step=".25" max="168" value="${duration}"></label></div><div id="tm-projection" class="tm-live"></div>`;
   tm('metric').onchange=e=>{metric=e.target.value;mark=metric==='level'?8:12;chart()};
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
   tm('day').onchange=e=>{weekday=+e.target.value;forecast()};
   tm('duration').oninput=e=>{duration=A.clamp(e.target.value,0,168,0);forecast()};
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
   let html=`<div class="tm-row"><select id="tk-type" aria-label="料理类型">${options(names,c.type)}</select><div class="tm-opts">${btn('meal-settings','料理设定')}${btn('basis',t.cooked?'已计入总能量':'用料理计算总能量','',t.cooked?'tm-primary':'')}</div></div>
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
 },yespack:()=>{close();window.applyTeamPlan(A.plan.slots.filter(x=>x.r).map(x=>x.r.id));A.toast('已送到料理规划。')}});
 A.views.cook=render;
})();
;
/* team-compare.js */
(() => {
 'use strict';
 const A=window.TeamUI;
 const {team,tm,btn,esc,edit,f,img,sim,tabs,clock,sessions,clone,M,total,toast,modal,close,tint}=A;
 const pane=tm('pane'), minutes=x=>Math.round(x*60);
 const onDuty=(t,i)=>t.sessions.flatMap(s=>s.idx).includes(i);
 const period=()=>A.period===7?'一周':'日均';
 const basis=()=>team().cooked?'料理':'食材';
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
   return total(b,t.cooked?M.plan(b,t.env,t.cook):null,t,1);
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
           const b=sim(t);
           list.push({ids,b,score:b.totals.total});tests++;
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
           const score=power(t,r.b);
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
     close();edit(x=>{x.sessions=selected;A.setSlot(0)},'已应用轮换建议');
   };
 }

 let common=true,lv=0,sort='all';
 function measure(src,i){
   const t={...src};
   if(common){t.env=team().env;t.cook=team().cook}
   if(lv)t.members=src.members.map(m=>({...m,config:{...m.config,level:lv}}));
   t.cooked=team().cooked;
   const self=i===A.index,report=self&&!lv?A.data:sim(t),r=report.totals,meal=t.cooked?(self&&!lv?A.plan:M.plan(report,t.env,t.cook)):null;
   const n=A.period,values=[r.berryEnergy*n,meal?meal.mean*n/7:r.foodEnergy*n,r.skillEnergy*n];
   return {i,t,self,values,r,all:total(report,meal,t,n),berry:values[0],food:values[1],skill:values[2],skills:r.skills*n,foodCount:r.foodCount*n};
 }
 function duel(){
   const labels={all:'总能量',berry:'树果能量',food:basis()+'能量',skill:'技能能量',skills:'技能次数',foodCount:'食材份数'};
   const title=labels[sort],d=['foodCount','skills'].includes(sort)?1:0;
   const list=A.teams.map(measure),base=list[A.index];
   list.sort((a,b)=>b[sort]-a[sort]||+b.self-+a.self);
   const best=list[0],second=list[1],winner=best.self?second:best;
   const names=i=>esc(A.teams[i].name)+(A.teams.some((v,j)=>i!==j&&v.name===A.teams[i].name)?' #'+(i+1):'');
   const intro=`<div class="tm-opts tc-controls">${tabs('tcEnv',{same:'统一环境',own:'各自环境'},common?'same':'own')}
     <select id="tc-level" aria-label="对照等级">${[0,25,30,50,60,65,75,100].map(v=>A.opt(v,v?'统一 Lv.'+v:'实际等级',lv)).join('')}</select>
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
     const t=q.t,ids=t.members.map((_,j)=>j).filter(j=>onDuty(t,j)),v=q[sort],gain=v-base[sort],w=best[sort]?v/best[sort]*100:0;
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
   pane.innerHTML=intro+`<p>${common?'沿用本队的岛屿、作息和料理条件，保留各队起床后的轮换间隔':'使用各队自己的岛屿、作息和料理条件'}。按${team().cooked?'料理排程':'原料能量'}计算，预览不改存档。</p>
     <div class="tc-insight"><b>${period()}${title}</b>　${names(winner.i)} ${lead}${hint}。</div>
     <div class="tc-teams">${rows}</div>`;
   document.getElementById('tc-level').onchange=e=>{lv=+e.target.value;duel();document.getElementById('tc-level').focus({preventScroll:true})};
   document.getElementById('tc-axis').onchange=e=>{sort=e.target.value;duel();document.getElementById('tc-axis').focus({preventScroll:true})};
 }
 Object.assign(A.views,{shift,duel});
 Object.assign(A.actions,{
   tcSplit:()=>split(-1),tcMove:()=>split(A.slot),
   tcDrop:()=>{if(A.slot>0)edit(t=>{t.sessions.splice(A.slot,1);A.setSlot(A.slot-1)},'已并入前一时段')},
   tcPick:i=>pick(+i),tcOptimize:optimize,tcEnv:i=>{common=i==='same';duel()},tcUse:i=>A.select(+i),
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
const localMember=m=>({id:m.id,name:m.name,config:m.config});
const localTeam=t=>({name:t.name,members:t.members.map(localMember),env:t.env,cook:t.cook,sessions:t.sessions,cooked:t.cooked});
const same=(a,b)=>JSON.stringify(a)===JSON.stringify(b);
const diff=(a,b)=>Object.fromEntries(Object.entries(a).filter(([k,v])=>!same(v,b[k])));
// Keep URLs short without any remote shortener. The backup format retains every field.
function pack(m) {
 const p=dex.get(m.id);
 return {id:m.id,name:m.name===p.name?undefined:m.name,config:diff(m.config,E.defaultConfig(p))};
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
 const a=A.newMember(p.id,{...cfg,...m.config},undefined,m.name==null?p.name:words(m.name,30));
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
 ok(typeof t.cooked==='boolean');
 const normalized=A.squad({members,name:words(t.name,28),sessions,env:{...defaults,...t.env},cook:{...cooking,...t.cook},cooked:t.cooked});
 for(const key of ['env','cook'])for(const k of Object.keys(t[key]))ok(same(t[key][k],normalized[key][k]));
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
const card=m=>'<div class="ts-member">'+img(m.id,44)+'<div><b>'+esc(m.name)+'</b><small>Lv.'+m.config.level+' · '+esc(dex.get(m.id).name)+' · '+esc(E.natures.find(x=>x.id===m.config.nature)?.name)+'</small></div></div>';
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
  importForm+'<div class="ts-block">'+action('Export','备份全部 '+A.teams.length+' 支队伍 · JSON')+'<small>导入会新增队伍，保留已有阵容。备份不含盒子关联。</small></div>');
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
  '<div class="tm-opts">'+action('Copy','复制分享码',true)+action('Link','复制链接')+(m?'':action('Picture','保存分析图'))+action('Return','导入其他分享')+'</div>'+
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
async function picture(){
 const squad=team(),n=A.period,b=A.data.totals,tot=A.total(),span=n===7?'一周':'每日',hero=E.maps[squad.env.map]?.name||'自选喜好';
 const rows=A.data.members.map((r,i)=>({r,h:squad.members[i],i})).sort((a,b)=>b.r.total-a.r.total);
 const width=1120,height=434+Math.max(rows.length,1)*100;
 const canvas=document.createElement('canvas');canvas.width=width;canvas.height=height;
 const g=canvas.getContext('2d'),ink='#1b3059',soft='#536a8a';
 function box(x,y,w,h,c,r=0){
   g.fillStyle=c;g.beginPath();
   if(r&&g.roundRect)g.roundRect(x,y,w,h,r);else g.rect(x,y,w,h);
   g.fill();
 }
 function text(s,x,y,size,color=ink,weight=650,align='left',w=1000){
   g.fillStyle=color;g.font=weight+' '+size+'px "Segoe UI","Microsoft YaHei","PingFang SC",sans-serif';
   g.textAlign=align;g.fillText(s,x,y,w);
 }
 const images=await Promise.all(rows.map(async x=>{
   const h=new Image();h.src=A.art.pokemon[x.h.id]||'';
   try{await h.decode();return h}catch{return null}
 }));
 box(0,0,width,height,'#f0f5ff');
 const gradient=g.createLinearGradient(0,0,width,295);gradient.addColorStop(0,'#1b356f');gradient.addColorStop(1,'#385ed3');
 box(24,24,width-48,260,gradient,28);
 text(squad.name,57,87,37,'#fff',770,'left',690);
 text(span+'能量预测',1056,85,25,'#dbe6ff',600,'right');
 text(hero+'    场地 +'+squad.env.bonus+'%    '+squad.sessions.length+' 个时段',58,133,23,'#dbe6ff');
 text(f(tot),1058,153,56,'#fff',800,'right',500);
 const scores=[b.berryEnergy*n,squad.cooked?A.plan.mean*n/7:b.foodEnergy*n,b.skillEnergy*n];
 let left=58;
 scores.forEach((s,i)=>{
   const w=tot?s/tot*1000:0;
   const c=['#98b8ff','#6fe8bc','#ffd591'][i];
   box(left,185,w,13,c);left+=w;
   box(58+i*350,229,15,15,c,5);
   text(['树果',squad.cooked?'料理':'食材','技能'][i]+'   '+f(s),87+i*350,246,24,'white');
 });
 text('伙伴',62,334,21,soft);
 ['食材数','技能触发','原料总能量'].forEach((label,i)=>text(label,[626,811,1054][i],334,21,soft,600,'right'));
 rows.forEach(({r,h,i},k)=>{
   const y=356+100*k;
   box(24,y,width-48,90,'white',17);
   if(images[k])g.drawImage(images[k],48,y+8,74,74);
   text(h.name,151,y+39,27,ink,720,'left',323);
   text('Lv.'+h.config.level+' · '+r.p.name+' · '+r.p.specialty,153,y+69,19,soft,540,'left',323);
   text(f(r.foodCount*n,1),626,y+56,26,ink,590,'right');
   text(f(r.skills*n,1),811,y+56,26,ink,590,'right');
   text(f(r.total*n),1054,y+56,28,'#355ed6',740,'right');
 });
 if(!rows.length)text('还没有上场伙伴',56,422,26,soft);
 text('队伍分析   /   '+span+'预估 · 成员能量按树果、食材原料及直接技能计算',49,height-32,18,soft);
 canvas.toBlob(blob=>{
   if(blob)download(blob,squad.name+'-'+span+'分析.png');else notify('无法生成图片，请换用其他浏览器。');
 },'image/png');
}
Object.assign(A.actions,{
 manage:()=>manage(),share:()=>share(),
 tsDuplicate:()=>{const t=team();close();A.create({...A.clone(t),demo:false,name:t.name.slice(0,25)+' 副本'},'已复制队伍')},
 tsDemo:()=>{close();A.create(A.sample(),'已加入示例队伍')},
 tsAsk:()=>dialog('删除队伍',row(team())+'<p>将删除这支队伍及其排程，盒子中的伙伴会保留。</p><div class="tm-opts tm-foot">'+action('Return','取消')+action('Remove','确认删除')+'</div>'),
 tsRemove:()=>{close();A.removeTeam()},
 tsExport:()=>download(new Blob([JSON.stringify({v:1,teams:A.teams.map(localTeam)},null,2)],{type:'application/json'}),'队伍备份-'+new Date().toISOString().slice(0,10)+'.json'),
 tsFile:()=>el('file').click(),tsPreview:()=>preview(el('code').value),tsReturn:()=>manage(),
 tsCopy:()=>copy(false),tsLink:()=>copy(true),
 tsPicture:async(_,b)=>{b.disabled=true;try{await picture()}catch{notify('分析图生成失败，请重新尝试。')}finally{b.disabled=false}}
});
A.shareMember=i=>{const m=team().members[i];if(m)share(m)};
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
 '</div><div class="tn-baseline"><button id="tn-reset" type="button">用队伍'+(A.period===7?'一周':'日均')+'预估 '+f(base)+'</button><small id="tn-rank"></small></div>'+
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
     const icon=art?'<img alt="" width="38" height="38" src="'+esc(art)+'">':'<i></i>';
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
/* atlas-search.js */
(() => {
  const get = id => document.getElementById(id);
  const dialog = get('site-search');
  const input = get('global-query');
  const list = get('search-results');
  const pages = [
    ['finder','单晚速查','睡眠收益 梦之碎片 睡意之力 研究 EXP 分睡'],
    ['explore','八岛对比','收益曲线 数据表'],
    ['weekly','一周规划','周计划 熏香 活动 对照'],
    ['styles','睡姿解锁','段位 解锁门槛'],
    ['encounter','相遇概率','出现概率 收藏'],
    ['team','队伍分析','帮手 组队 模拟 分时轮换 五人 预测 阵容 料理排程 活力 能量'],
    ['rating','个体评级','评分 评测 性格 词条 副技能 产能 毕业 评估 培养 潜力'],
    ['strength','宝可梦强度排行','排名 榜单 强度榜 树果 食材 技能 产量 捕捉 推荐'],
    ['box','我的盒子','个体 备份 导入 导出 伙伴 对比'],
    ['dex','宝可梦图鉴','对比帮手 技能 树果'],
    ['kitchen','料理规划','料理 食谱 背包 食材'],
    ['experience','经验计算器','目标等级 反算 糖果 午睡岛 培养']
  ];
  const entries = pages.map(([id, title, words]) => ({
    title, words, hint:'工具', action:() => go(id)
  }));
  for (const p of window.AtlasDex) {
    entries.push({title:p.name, words:p.english + ' ' + p.traditional + ' #' + String(p.number).padStart(3,'0'),
      hint:'宝可梦图鉴', image:AtlasArt.pokemon[p.id], number:p.number, action:() => window.openAtlasDex(p.id)});
  }
  for (const recipe of KitchenData.recipes) {
    const foods = recipe.ingredients.map(([id]) => KitchenData.foods[id]);
    entries.push({title:recipe.name, words:foods.join(' '), hint:'料理 · ' + recipe.size + ' 个食材', image:AtlasArt.food[recipe.id],
      action:() => {
        go('kitchen');
        get('meal-reset').click();
        get('meal-query').value = recipe.name;
        get('meal-query').dispatchEvent(new Event('input',{bubbles:true}));
      }});
  }
  function go(id) {
    const anchor = document.createElement('a');
    anchor.href = '#' + id;
    document.body.appendChild(anchor);
    anchor.click();
    anchor.remove();
  }
  const clean = value => value.normalize('NFKC').toLowerCase().replace(/[\s#]/g,'');
  function render() {
    list.replaceChildren();
    const term = clean(input.value);
    const matches = term ? entries.filter(item => /^\d+$/.test(term)
      ? item.number === Number(term)
      : clean(item.title+' '+item.words).includes(term)) : entries.slice(0, pages.length);
    matches.sort((a,b) => Number(clean(b.title).startsWith(term)) - Number(clean(a.title).startsWith(term)));
    if (!matches.length) list.textContent = '没有匹配结果，试试宝可梦编号或食材名。';
    for (const item of matches.slice(0, 40)) {
      const button = document.createElement('button');
      if (item.image) {
        const img = new Image(36,36);
        img.src = item.image;
        img.alt = '';
        button.appendChild(img);
      }
      const hint = document.createElement('span');
      hint.textContent = item.hint;
      button.append(item.title, hint);
      button.addEventListener('click', () => {dialog.close(); item.action();});
      list.appendChild(button);
    }
  }
  function open() {
    input.value = '';
    render();
    dialog.showModal();
    input.focus();
  }
  get('all-search').addEventListener('click',open);
  get('search-close').addEventListener('click',()=>dialog.close());
  dialog.addEventListener('click', e => {
    if (e.target !== dialog) return;
    const r = dialog.getBoundingClientRect();
    if (e.clientX < r.left || e.clientX > r.right || e.clientY < r.top || e.clientY > r.bottom) dialog.close();
  });
  input.addEventListener('input',render);
  document.addEventListener('keydown', e => {
    if (e.isComposing) return;
    if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase()==='k' && !document.querySelector('dialog[open]')) {
      e.preventDefault();
      open();
    }
    if (!dialog.open) return;
    if (e.key==='Enter' && e.target === input) list.firstElementChild?.click();
    if (e.key==='ArrowDown' || e.key==='ArrowUp') {
      e.preventDefault();
      const items = [input,...list.children];
      const idx = items.indexOf(document.activeElement);
      items[(idx + (e.key==='ArrowDown'?1:-1) + items.length) % items.length].focus();
    }
  });
})();
