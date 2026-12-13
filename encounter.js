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
