// This small bootstrap and navigation are inline so another tool can be opened
// even when the current download is stalled. Keep module URLs relative for Pages.
(() => {
  'use strict';
  const urls = window.AtlasModules;
  const deps = {
    'learn-en':['learn-data'],'learn-ja':['learn-data'],'learn-ko':['learn-data'],learn:['learn-data'],
    'base-stats':['catalog'],friendship:['core','index'], ledger:['engine','index'], today:['art'], core:['art'], stylebook:['core'], engine:['core'], index:['core'],
    xp:['art','training'], rewards:['stylebook','index'], events:['core','offers'],
    catalog:['engine','index','stylebook'], tools:['engine','index','training'], squads:['tools','stylebook'], search:['core'],
    dozing:['index'], snoozing:['index'], slumbering:['index'],
    math:['core'], research:['math'], draw:['math','engine'], matches:['index','stylebook'], night:['matches','rewards','dozing','snoozing','slumbering']
  };
  const modules = {today:'today',learn:'learn',spawn:'research','map-rewards':'research',draw:'draw',lab:'tools',dex:'catalog',kitchen:'catalog',calendar:'events',shop:'offers',encounter:'matches',experience:'xp'};
  const main = view => modules[view] || 'rewards';
  const styles=new Map();
  // The calendar embeds offers, so both routes share one stylesheet.
  const sheetKey=key=>key==='offers'?'events':key;
  function sheet(key){
    key=sheetKey(key);
    const href=window.AtlasSheets?.[key];
    if(!href)return;
    if(styles.has(key))return styles.get(key);
    const link=document.createElement('link');
    link.rel='stylesheet';link.href=href;
    const promise=new Promise((ok,fail)=>{
      link.onload=()=>ok();
      link.onerror=()=>{link.remove();styles.delete(key);fail(Error('样式加载失败'))};
    });
    styles.set(key,promise);
    promise.catch(()=>{});
    document.head.insertBefore(link,document.getElementById('atlas-frame'));
    return promise;
  }
  const fetched = new Set(), ready = new Set(), requests = new Map();
  const get = id => document.getElementById(id);
  const sleep = {'浅浅入眠':'dozing','安然入眠':'snoozing','深深入眠':'slumbering'};
  let current=0, action=0, retry, delayed, activePanel;
  function preload(key) {
    if (fetched.has(key)) return;
    for (const dep of deps[key]||[]) preload(dep);
    fetched.add(key);
    if(!urls[key])return;
    const link=document.createElement('link');
    link.rel='preload';link.as='script';link.href=urls[key];
    link.fetchPriority='high';
    link.onerror=()=>{fetched.delete(key);link.remove()};
    document.head.appendChild(link);
  }
  // Warm only on intent. Unused tools should never compete for bandwidth.
  // Preload all dependencies at once. Fetch order never determines execution order.
  const id=location.hash.slice(1).split(/[/?]/)[0];
  function routeModule(id){
    if(!id){
      const query=new URLSearchParams(location.search);
      return query.has('pokemon')?'matches':query.has('squad')?'squads':'today';
    }
    return /^(team|tm-)/.test(id)?'squads':/^(box|rating|strength|lab|rt-|lb-|sr-)/.test(id)?'tools':
    /^(xp-|xi-)/.test(id)?'xp':/^enc-|^hunt$|^friendship$/.test(id)?'matches':/^(meal-|recipe-level|base-stats)/.test(id)?'catalog':
    /^cal-/.test(id)?'events':/^sh-/.test(id)||id==='ledger'?'offers':main(id);
  }
  const direct=routeModule(id);
  // Start requests before the reset sheet has finished downloading. Applying
  // the route sheet later keeps base → feature → shared rules in cascade order.
  function earlyAsset(as,href){
    if(!href)return;
    const link=document.createElement('link');
    link.rel='preload';link.as=as;link.href=href;
    link.fetchPriority='high';document.head.appendChild(link);
  }
  earlyAsset('style',window.AtlasSheets?.[sheetKey(direct)]);
  preload(direct);
  // The calendar needs both dictionaries. Start the archive with the
  // main translations so it doesn't cost a second round trip.
  function preloadCalendar(code){
    if(['en','ja','ko'].includes(code))preload('lang-history-'+code);
  }
  if(direct==='events')preloadCalendar(window.AtlasLocale.initial);
  const scene=['matches','xp','catalog'].includes(direct);
  const night=['today','learn','rewards','squads','draw'].includes(direct)
    || (direct==='tools'&&!/^(box|lb-|strength|sr-)/.test(id)) || (direct==='events'&&/^cal/.test(id));
  if((scene||night)&&window.AtlasCovers){
    earlyAsset('image',window.AtlasCovers[(scene?2:0)+(matchMedia('(max-width:760px)').matches?0:1)]);
  }
  if (id==='hunt') preload('rewards');
  function need(key) {
    if (requests.has(key)) return requests.get(key);
    if(key==='learn'){
      const early=document.readyState==='loading'?window.AtlasLocale.initial:window.AtlasLocale.lang;
      if(['en','ja','ko'].includes(early))preload('learn-'+early);
    }
    preload(key);
    const pending=(deps[key]||[]).map(need);
    const css=sheet(key);if(css)pending.push(css);
    if(key==='events'){
      preloadCalendar(document.readyState==='loading'?window.AtlasLocale.initial:window.AtlasLocale.lang);
      pending.push(window.AtlasLocale.archive());
    }
    else if(key!=='today'&&key!=='art'&&key!=='event-lookup'&&!/^learn(?:-|$)/.test(key))pending.push(window.AtlasLocale.tools());
    if(key==='learn')pending.push(window.AtlasLocale.ready.then(()=>{
      const code=window.AtlasLocale.lang;
      if(['en','ja','ko'].includes(code))return need('learn-'+code);
    }));
    const job=Promise.all(pending).then(()=>new Promise((ok,fail)=>{
      if(!urls[key]){ready.add(key);ok();return}
      const script=document.createElement('script');
      script.src=urls[key];
      script.fetchPriority='high';
      let broken=false;
      const runtime=e=>{if (e.filename===script.src) broken=true};
      window.addEventListener('error',runtime);
      script.onerror=()=>{
        window.removeEventListener('error',runtime);
        script.remove();
        fail(Error('资料下载失败'));
      };
      script.onload=()=>{
        window.removeEventListener('error',runtime);
        if (broken) return fail(Object.assign(Error('资料初始化失败'),{reload:true}));
        ready.add(key);
        ok();
      };
      document.head.appendChild(script);
    })).catch(e=>{
      if(!e.reload) requests.delete(key);
      throw e;
    });
    requests.set(key,job);
    return job;
  }
  function clear(){
    clearTimeout(delayed);
    get('start-status').hidden=true;
    retry=null;
  }
  function show(text,again) {
    const root=get('start-status');
    root.hidden=false;
    root.querySelector('span').textContent=text;
    retry=again;
    get('start-retry').hidden=!again;
  }
  function failed(error,again){
    clear();
    show(error.message+'，请重试。',error.reload?()=>location.reload():again);
  }
  // Queue explicit cross-tool actions; a later navigation always wins.
  function run(key,then,label='正在加载资料…'){
    if(ready.has(key)){then();return}
    const ticket=++action;
    clear();
    show(label);
    delayed=setTimeout(()=>show('加载时间较长，可继续等候或重试。',()=>location.reload()),14000);
    need(key).then(()=>{
      if(ticket!==action)return;
      clear();
      then();
    },e=>{if(ticket===action)failed(e,()=>run(key,then,label))});
  }
  function route(view,sub,done) {
    const n=++current;
    action++;
    clear();
    if(activePanel){
      activePanel.removeAttribute('aria-busy');
      activePanel.inert=false;
    }
    const key=view==='lab'&&get('lab').dataset.panel==='team'?'squads':main(view==='rewards' ? sub?.slice(1) : view);
    const panel=get(view==='rewards'?sub.slice(1):view==='lab'?get('lab').dataset.panel:view);
    activePanel=panel;
    const finish=()=>{
      if(n!==current)return;
      panel.removeAttribute('aria-busy');
      panel.inert=false;
      get('atlas-loading').hidden=true;
      if(!retry && get('start-status').hidden)clear();
      if(sub==='#weekly') loadHunt(n);
      if(key==='draw'&&window.atlasDrawOptions){
        const opts=window.atlasDrawOptions;
        window.atlasDrawOptions=null;
        window.AtlasDrawPreset?.(opts);
      }
      if(key==='learn')window.AtlasLearn?.mount();
      if(key==='today')window.AtlasToday?.mount();
      const panelTools={encounter:{friendship:'AtlasFriendship'},shop:{ledger:'AtlasLedger'},dex:{'base-stats':'AtlasBaseStats'}};
      for(const [id,moduleName] of Object.entries(panelTools[view]||{})){
        const detail=get(id);
        if(!detail)continue;
        detail.ontoggle=()=>{
          if(!detail.open||get(view).hidden||detail.dataset.mounted)return;
          run(id,()=>{
            if(!detail.open||get(view).hidden||detail.dataset.mounted||!window[moduleName])return;
            window[moduleName].mount();
            detail.dataset.mounted='true';
          });
        };
        if(detail.open)detail.ontoggle();
      }
      if(key==='research')window.AtlasResearchPanel?.activate(view==='spawn'?'spawn':'map-rewards');
      done();
    };
    if(ready.has(key)){finish();return}
    // Start the common first selection in parallel with the gallery.
    if(key==='matches'&&!new URLSearchParams(location.search).has('pokemon'))preload('dozing');
    requestAnimationFrame(()=>{if(current===n&&!ready.has(key))window.scrollTo({top:0,behavior:'instant'})});
    panel.inert=true;
    panel.setAttribute('aria-busy','true');
    const notice=get('atlas-loading');
    notice.hidden=false;
    notice.querySelector('span').textContent='正在加载'+document.title.split(' · ')[0]+'…';
    const start=()=>{
      clear();
      const ticket=action;
      delayed=setTimeout(()=>{if(ticket===action)show('加载时间较长，可切换其他工具。',()=>location.reload())},14000);
      need(key).then(()=>{
        if(n!==current)return;
        if(ticket===action)clear();
        finish();
      },e=>{
        if(n!==current)return;
        notice.querySelector('span').textContent='暂时无法加载，请重试或切换工具。';
        failed(e,start);
      });
    };
    start();
  }
  function loadHunt(n){
    const block=get('hunt');
    if(ready.has('matches')){
      block.inert=false;block.removeAttribute('aria-busy');
      document.dispatchEvent(new Event('atlas:request-week-powers'));
      return;
    }
    block.inert=true;
    block.setAttribute('aria-busy','true');
    need('matches').then(()=>{
      block.inert=false;block.removeAttribute('aria-busy');
    },e=>{if(n===current)failed(e,()=>loadHunt(n))});
  }
  // These entry points are used by the sleep-style book and encounter calculator.
  window.openAtlasQuickTrial=(...args)=>run('xp',()=>window.openAtlasQuickTrial(...args));
  window.openAtlasDex=(...args)=>run('catalog',()=>window.openAtlasDex(...args));
  window.visitRating=(...args)=>run('tools',()=>window.visitRating(...args));
  window.addTeamMember=(...args)=>run('squads',()=>window.addTeamMember(...args));
  // Native lazy loading can fetch multiple screens while a user switches tabs.
  function listPhotos(){
    const load=img=>{img.src=img.dataset.photo;delete img.dataset.photo};
    const observer=window.IntersectionObserver && new IntersectionObserver(entries=>{
      for(const {target,isIntersecting} of entries){
        if(!isIntersecting||!target.dataset.photo)continue;
        observer.unobserve(target);
        load(target);
      }
    },{rootMargin:'280px 0px'});
    return list=>{
      observer?.disconnect();
      for(const img of list.querySelectorAll('img[data-photo]')){
        if(observer)observer.observe(img);else load(img);
      }
    };
  }
  window.AtlasBoot={route,run,need,sleep,listPhotos,requested:key=>requests.has(key),has:key=>ready.has(key)};
  document.addEventListener('click',e=>{
    const t=e.target.closest?.('button,a');
    if(!t)return;
    if(t.id==='start-retry'){const go=retry;clear();go?.();return}
    if(t.id==='start-dismiss'){action++;clear();return}
    if(t.hasAttribute('data-open-library')&&!ready.has('squads')){
      e.preventDefault();e.stopImmediatePropagation();
      run('squads',()=>t.click());
    }
  },true);
  function hint(e){
    const t=e.target.closest?.('#atlas-navigation a,#lab-nav a,.night-tabs a,#all-search,.isle-brand,#today a');
    if(!t)return;
    if(t.id==='all-search'||t.hash==='#site-search')return;
    if(t.matches('#lab-nav a'))preload(t.hash==='#team'?'squads':'tools');

    else if(t.hash)preload(routeModule(t.hash.slice(1).split(/[/?]/)[0]));
  }
  document.addEventListener('pointerdown',hint,{passive:true,capture:true});
  let hovering;
  document.addEventListener('pointerover',e=>{
    if(e.pointerType!=='mouse')return;
    clearTimeout(hovering);
    hovering=setTimeout(()=>hint(e),90);
  },{passive:true});
  document.addEventListener('focusin',hint);
  window.addEventListener('error',e=>{
    if(e.target?.tagName==='LINK'&&e.target.rel==='stylesheet'){
      const warn=()=>show('样式加载失败，请重试。',()=>location.reload());
      if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',warn,{once:true});else warn();
    }
  },true);
  if(location.hostname==='akashidx.github.io' && location.pathname.startsWith('/sleep-shard-atlas/') && 'serviceWorker' in navigator){
    const sw=navigator.serviceWorker;
    const firstVisit=!sw.controller;
    addEventListener('load',async()=>{
      try{
        await sw.register('./atlas-cache.js');
        if(!firstVisit)return;
        const reg=await sw.ready;
        // Reuse the first page's HTTP cache. No document or visitor parameters.
        const urls=performance.getEntriesByType('resource').map(x=>x.name)
          .filter(url=>url.startsWith(reg.scope) && /^([\w.-]+)\?v=[a-f0-9]{12}$/.test(url.slice(reg.scope.length))
            && !url.startsWith(reg.scope+'visits.js')).slice(0,30);
        reg.active?.postMessage({type:'warm',urls});
      }catch{} // Private browsing and disabled workers still use HTTP caching.
    },{once:true});
  }
})();
