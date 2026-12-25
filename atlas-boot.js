// This small bootstrap and navigation are inline so another tool can be opened
// even when the current download is stalled. Keep module URLs relative for Pages.
(() => {
  'use strict';
  const urls = window.AtlasModules;
  const deps = {
    core:['art'], xp:['art'], rewards:['core'], events:['core'],
    tools:['core','xp'], search:['tools','events'],
    dozing:['core'], snoozing:['core'], slumbering:['core'],
    math:['core'], research:['math'], draw:['math'], matches:['core'], night:['matches','rewards','dozing','snoozing','slumbering']
  };
  const modules = {spawn:'research','map-rewards':'research',draw:'draw',lab:'tools',dex:'tools',kitchen:'tools',calendar:'events',shop:'events',encounter:'matches',experience:'xp'};
  const main = view => modules[view] || 'rewards';
  const fetched = new Set(), ready = new Set(), requests = new Map();
  const get = id => document.getElementById(id);
  const sleep = {'浅浅入眠':'dozing','安然入眠':'snoozing','深深入眠':'slumbering'};
  let current=0, action=0, retry, delayed, activePanel;
  function preload(key, low=false) {
    if (fetched.has(key)) return;
    if(!low)for (const dep of deps[key]||[]) preload(dep);
    fetched.add(key);
    if(!urls[key])return;
    const link=document.createElement('link');
    link.rel='preload';link.as='script';link.href=urls[key];
    link.fetchPriority=low?'low':'high';
    if(low){
      link.onload=()=>setTimeout(warm,360);
      link.onerror=()=>{fetched.delete(key);link.remove()};
    }
    document.head.appendChild(link);
  }
  // Warm one script at a time only after first use. Never execute an unopened
  // calculator or compete for the first result on slow or metered connections.
  const queue=['xp','tools','events','matches','dozing','snoozing','slumbering','rewards','core'];
  function warm(){
    const net=navigator.connection;
    if(!queue.length||net?.saveData||/2g/.test(net?.effectiveType||''))return;
    if(document.hidden||!get('atlas-loading').hidden||!get('start-status').hidden){
      setTimeout(warm,1400);return;
    }
    while(queue.length&&fetched.has(queue[0]))queue.shift();
    if(queue.length)preload(queue.shift(),true);
  }
  addEventListener('load',()=>setTimeout(warm,1100),{once:true});
  // Preload all dependencies at once. Fetch order never determines execution order.
  const id=location.hash.slice(1).split('/')[0];
  const direct = /^(team|box|rating|strength|lab|rt-|tm-|lb-|sr-)/.test(id)?'tools':
    /^xp-/.test(id)?'xp':/^enc-|^hunt$/.test(id)||(!id && new URLSearchParams(location.search).has('pokemon'))?'matches':
    /^cal-/.test(id)||/^sh-/.test(id)?'events':main(id);
  preload(direct);
  if (id==='hunt') preload('rewards');
  function need(key) {
    if (requests.has(key)) return requests.get(key);
    preload(key);
    const job=Promise.all((deps[key]||[]).map(need)).then(()=>new Promise((ok,fail)=>{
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
    const key=main(view==='rewards' ? sub?.slice(1) : view);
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
  window.openAtlasDex=(...args)=>run('tools',()=>window.openAtlasDex(...args));
  window.visitRating=(...args)=>run('tools',()=>window.visitRating(...args));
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
  window.AtlasBoot={route,run,need,sleep,listPhotos,has:key=>ready.has(key)};
  function search(){run('search',()=>{if(!document.querySelector('dialog[open]'))get('all-search').click()},'资料就绪后打开搜索…')}
  document.addEventListener('click',e=>{
    const t=e.target.closest?.('button,a');
    if(!t)return;
    if(t.id==='start-retry'){const go=retry;clear();go?.();return}
    if(t.id==='start-dismiss'){action++;clear();return}
    if((t.id==='all-search'&&!ready.has('search'))||(t.hasAttribute('data-open-library')&&!ready.has('tools'))){
      e.preventDefault();e.stopImmediatePropagation();
      if(t.id==='all-search')search();else run('tools',()=>t.click());
    }
  },true);
  document.addEventListener('keydown',e=>{
    if(!ready.has('search')&&!e.isComposing&&(e.metaKey||e.ctrlKey)&&e.key.toLowerCase()==='k'&&!document.querySelector('dialog[open]')){
      e.preventDefault();e.stopImmediatePropagation();search();
    }
  },true);
  function hint(e){
    const t=e.target.closest?.('#atlas-navigation a,#lab-nav a,.night-tabs a,#all-search');
    if(!t)return;
    if(t.id==='all-search')preload('search');
    else if(t.matches('#lab-nav a'))preload('tools');
    else preload(main(t.hash.slice(1)));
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
