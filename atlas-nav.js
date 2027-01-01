(() => {
  'use strict'
  const pages = [...document.querySelectorAll('[data-atlas-view]')]
  const links = [...document.querySelectorAll('#atlas-navigation a')]
  const names = {feedback:'玩家留言',today:'今日营地',learn:'新手百科',spawn:'宝可梦出现率',shop:'道具与礼包',calendar:'活动日历',lab:'宝可梦评级',rewards:'睡眠收益', encounter:'相遇概率', experience:'经验计算器', dex:'宝可梦图鉴', kitchen:'料理规划'}
  const notes = {feedback:'feedback-notes',today:'today-notes',learn:'learn',spawn:'spawn-notes',shop:'sh-notes',calendar:'cal-notes',lab:'lab-notes',rewards:'notes', encounter:'enc-notes', experience:'xp-rules-anchor', dex:'dex-notes', kitchen:'kitchen-notes'}
  const tabs = [...document.querySelectorAll('.night-tabs a')]
  let sub
  const get = id => document.getElementById(id)
  const pinKey='atlas.pinned-tools.v1'
  // Dynamic panels do not exist yet on a cold deep link. Resolve their
  // static parents first, then reveal the panel once its module is ready.
  const panels={
    'sb-goals':['styles'],'rt-roadmap':['rating'],'rt-mint':['rating'],'rt-odds':['rating'],'rt-scan':['rating','#rt-scan'],
    'tm-builder':['team','#team [data-tm="builder"]',true],'lb-analysis':['box','#lb-toggle-analysis,#lb-back-analysis',true],
    'xp-budget':['experience'],'xi-load':['experience'],'xp-q-mix':['experience','#xp-q-mix'],
    'recipe-level':['kitchen'],'meal-upgrades':['kitchen'],'meal-journal':['kitchen'],'meal-stock-trial':['kitchen','#meal-stock-trial',true]
  }
  const labels={
    feedback:'玩家留言',
    'base-stats':'基础数值比较',ledger:'资源收支',friendship:'友情手账',
    'sb-goals':'睡姿补全路线','rt-roadmap':'培养预览','rt-mint':'净白薄荷使用建议','rt-odds':'副技能组合概率','rt-scan':'截图识别',
    'tm-builder':'盒子自动组队','lb-analysis':'盒子分析','xp-budget':'养成预算','xi-load':'糖果投资比较','xp-q-mix':'糖果增强优化',
    'recipe-level':'食谱升级','meal-upgrades':'扩锅对照表','meal-journal':'料理记录','meal-stock-trial':'单餐试算','enc-multi':'多目标选岛','split-title':'按只数分睡',
    finder:'单晚速查',explore:'八岛对比',weekly:'一周规划',styles:'睡姿解锁','map-rewards':'地图奖励',draw:'抽取睡姿',
    encounter:'相遇概率',spawn:'宝可梦出现率',rating:'个体评级',strength:'强度排行',team:'队伍分析',box:'我的盒子',
    calendar:'活动日历',shop:'道具与礼包',dex:'宝可梦图鉴',kitchen:'料理规划',experience:'经验计算器','xp-plan-panel':'培养计划',learn:'新手百科'}
  let pins=[]
  try{
    const saved=JSON.parse(localStorage.getItem(pinKey)||'[]')
    if(Array.isArray(saved))pins=[...new Set(saved.filter(id=>typeof id==='string'&&Object.hasOwn(labels,id)))]
  }catch{}
  function displayPins(host){
    host.hidden=!pins.length
    host.replaceChildren(...pins.map(id=>{
      const link=document.createElement('a')
      link.href='#'+id
      link.textContent=labels[id]
      return link
    }))
  }
  const pin=get('pin-tool')
  function updatePin(){
    const id=document.body.dataset.tool
    pin.hidden=!Object.hasOwn(labels,id)
    pin.setAttribute('aria-pressed',String(pins.includes(id)))
    pin.querySelector('span').textContent=pins.includes(id)?'取消置顶':'置顶本页'
    displayPins(get('search-pins'))
  }
  function togglePin(id){
    if(!Object.hasOwn(labels,id))return
    pins=pins.includes(id)?pins.filter(v=>v!==id):[id,...pins]
    try{localStorage.setItem(pinKey,JSON.stringify(pins))}catch{get('pin-note').hidden=false}
    updatePin()
    document.dispatchEvent(new Event('atlas:pins'))
  }
  pin.onclick=()=>togglePin(document.body.dataset.tool)
  window.AtlasPins={list:()=>pins.slice(),toggle:togglePin,labels:Object.freeze(labels)}
  window.addEventListener('storage',e=>{
    if(e.key!==pinKey&&e.key!==null)return
    try{
      const list=JSON.parse(e.newValue||'[]')
      if(!Array.isArray(list))return
      pins=[...new Set(list.filter(id=>typeof id==='string'&&Object.hasOwn(labels,id)))]
      updatePin()
      document.dispatchEvent(new Event('atlas:pins'))
    }catch{}
  })
  get('search-pins').onclick=e=>{if(e.target.closest('a'))get('site-search').close()}
  document.addEventListener('atlas:search-open',updatePin)
  const menu=get('tools-menu')
  get('tools-open').onclick=()=>{
    get('tools-list').replaceChildren(...links.map(link=>{
      const copy=link.cloneNode(true)
      copy.querySelector('small')?.remove()
      return copy
    }))
    displayPins(get('tools-pins'))
    menu.showModal()
    menu.scrollTop=0
  }
  get('tools-close').onclick=()=>menu.close()
  menu.addEventListener('click',e=>{if(e.target.closest('a')||e.target===menu)menu.close()})
  function focusNavigation(){
    const selected=get('atlas-navigation').querySelector('[aria-current="page"]')
    const target=selected?.getClientRects().length?selected:get('tools-open')
    target.focus({preventScroll:true})
  }
  let current, activeURL='', activeEntry='', scheduled=0
  const positions = new Map()
  // File URLs can reject pushState. Plain fragment links remain fully functional there.
  const newKey = () => Math.random().toString(36).slice(2) + Date.now().toString(36)
  if ('scrollRestoration' in history) history.scrollRestoration = 'manual'
  function remember() {
    if (!scheduled && activeEntry && activeURL===location.href) positions.set(activeEntry,window.scrollY)
  }
  window.addEventListener('scroll',remember,{passive:true})
  function resolve() {
    let hash = location.hash.slice(1)
    try { hash = decodeURIComponent(hash) } catch {}
    const panel=Object.hasOwn(panels,hash)?panels[hash]:null
    const anchor = panel ? get(panel[0]) : /^learn(?:\?|$)/.test(hash) ? get('learn') : /^dex\/(berry|food)$/.test(hash) ? get('dex') : /^calendar\/[a-z0-9_-]+(?:\/packs)?$/i.test(hash) ? get('calendar') : hash ? get(hash) : new URLSearchParams(location.search).has('squad') ? get('team') : null
    const view = (hash === 'atlas-navigation' ? current : undefined) || anchor?.closest('[data-atlas-view]')?.dataset.atlasView
      || (hash==='feedback-notes'?'feedback':!hash && new URLSearchParams(location.search).has('pokemon') ? 'encounter' : !hash || hash==='today-notes' ? 'today' : 'rewards')
    return {view, anchor, panel, hash}
  }
  function route(first = false, fromHistory = false, trial = false) {
    const key = history.state?.sleepAtlasEntry || newKey()
    if (!history.state?.sleepAtlasEntry) {
      try { history.replaceState({...history.state,sleepAtlasEntry:key},'') } catch {}
    }
    activeEntry = key
    activeURL = location.href
    if (fromHistory) {
      for (const id of ['site-search','fb-confirm','release-dialog','tools-menu','tc-editor','account-dialog','scan-dialog','tm-modal','ga-dialog','folio-view','lg-help','lib-dialog','supply-dialog']) {
        const modal=get(id);
        if (modal?.open) modal.close();
      }
    }
    if(get('cal-dialog')?.open && !/^#calendar(?:\/|$)/.test(location.hash))get('cal-dialog').close()
    const previousY = fromHistory ? positions.get(key) : undefined
    const {view, anchor, panel, hash} = resolve()
    const next = view !== 'rewards' ? null : tabs.find(a=>get(a.hash.slice(1)).contains(anchor))?.hash || (anchor?.id==='notes' ? sub : null) || '#finder'
    const changed = current !== view || next !== sub
    sub = next
    for (const a of tabs) {
      get(a.hash.slice(1)).hidden = a.hash !== sub
      if (a.hash === sub) a.setAttribute('aria-current','page')
      else a.removeAttribute('aria-current')
    }
    if (current === 'rewards' && changed && document.body.classList.contains('chart-open')) {
      get('expandchart')?.click()
    }
    current = view
    if(view==='rewards')get('notes').hidden=['#draw','#map-rewards'].includes(sub)
    if(view==='experience'){
      const plan=!!anchor?.closest('#xp-plan-panel') || (anchor?.id==='xp-rules-anchor' && !get('xp-plan-panel').hidden)
      get('xp-plan-panel').hidden=!plan
      get('xp-target-panel').hidden=plan
      get('xp-reset-quick').hidden=plan
      const active=plan?'xp-plan-tab':'xp-simple-tab'
      for(const a of document.querySelectorAll('.xp-switch a')){
        if(a.id===active)a.setAttribute('aria-current','page')
        else a.removeAttribute('aria-current')
      }
    }
    if(view==='lab'){
      const target=anchor?.closest('#team,#box,#strength,#rating')?.id || (anchor?.id==='lab-notes'?get('lab').dataset.panel:null)||'rating'
      get('lab').dataset.panel=target
      for(const a of document.querySelectorAll('#lab-nav a')){
        const here=a.hash==='#'+target
        get(a.hash.slice(1)).hidden=!here
        if(here)a.setAttribute('aria-current','location')
        else a.removeAttribute('aria-current')
      }
    }
    for (const panel of pages) panel.hidden = panel.dataset.atlasView !== view
    const home=document.querySelector('.isle-brand')
    if(view==='today')home.setAttribute('aria-current','page')
    else home.removeAttribute('aria-current')
    for (const a of links) {
      if (a.hash === '#' + (view==='spawn'?'encounter':view==='lab'&&get('lab').dataset.panel==='box'?'box':view)) a.setAttribute('aria-current','page')
      else a.removeAttribute('aria-current')
    }
    document.body.dataset.tool=view==='lab'?get('lab').dataset.panel:
      view==='rewards'?sub.slice(1):view==='experience'&&!get('xp-plan-panel').hidden?'xp-plan-panel':view
    const extra = !['today','lab','rewards','spawn','encounter'].includes(view)||document.body.dataset.tool==='box'
    get('atlas-navigation').classList.toggle('extra-active',extra)
    get('tools-open').classList.toggle('is-here',extra)
    document.querySelector('.fg-about').href = view==='lab' && get('lab').dataset.panel==='team'?'#tm-notes':sub === '#draw' ? '#draw-notes' : sub === '#map-rewards' ? '#map-rewards-notes' : sub === '#styles' ? '#sb-notes' : '#' + notes[view]
    document.querySelector('.fg-back').href = view==='lab'?'#'+get('lab').dataset.panel:sub || '#' + view
    if(view==='experience' && !get('xp-plan-panel').hidden) document.querySelector('.fg-back').href='#xp-plan-panel'
    document.title = (sub==='#map-rewards'?'睡眠研究地图奖励':sub==='#draw'?'抽取睡姿':view==='lab'?{rating:'个体评级',strength:'强度排行',team:'队伍分析',box:'我的盒子'}[get('lab').dataset.panel]:names[view]) + ' · 眠岛手记'
    window.AtlasRail?.refresh()
    const page = get(view)
    window.AtlasFolio?.heading(page)
    if (scheduled) cancelAnimationFrame(scheduled)
    scheduled=0
    AtlasBoot.route(view,sub,()=>{
      scheduled = requestAnimationFrame(() => {
        scheduled = 0
        if (activeEntry !== key) return
        window.AtlasFolio?.heading(page)
        if(view==='dex' && /^dex(?:\/(berry|food))?$/.test(hash) && location.hash==='#'+hash)
          page.querySelector('[data-book="'+(hash.slice(4)||'pokemon')+'"]')?.click()
        if (changed) window.dispatchEvent(new Event('resize'))
        const article=view==='learn'&&hash.startsWith('learn?topic=')?get('learn').querySelector('.lg-article'):null
        const focusAnchor=hash==='feedback-notes'?get(hash):panel?(panel[1]?document.querySelector(panel[1]):get(hash)):hash==='today-notes'?get(hash):anchor
        if (previousY===undefined && focusAnchor?.tagName === 'DETAILS') focusAnchor.open = true
        if (previousY !== undefined) {
          window.scrollTo({top:previousY,behavior:'instant'})
        } else if (article){
          const demo=trial&&article.querySelector('.lg-demo')
          const title=demo?demo.querySelector('h3'):article.querySelector('h2')
          if(demo)title.tabIndex=-1
          const fits=demo&&demo.getBoundingClientRect().bottom-article.getBoundingClientRect().top+128<=innerHeight
          const section=demo&&!fits?demo:article
          section.scrollIntoView({block:'start',behavior:'instant'})
          title?.focus({preventScroll:true})
        } else if ((panel||hash==='today-notes'||hash==='feedback-notes') && focusAnchor){
          const target=focusAnchor.querySelector('summary')||focusAnchor
          if(target.getClientRects().length){
            target.scrollIntoView({block:panel?.[1]?'center':'start',behavior:'instant'})
            target.focus({preventScroll:true})
          }
          // The meal calculator has an additional trigger inside a collapsed
          // inventory. Open the dialog directly without toggling that editor.
          if(panel?.[2] && (!fromHistory || first) && target.getAttribute('aria-expanded')!=='true' && !document.querySelector('dialog[open]'))target.click()
        } else if (anchor?.id === 'atlas-navigation') {
          focusNavigation()
        } else if (view==='experience' && ['xp-plan-panel','xp-target-panel'].includes(anchor?.id)) {
          get('xp-simple-tab').closest('nav').scrollIntoView({block:'start',behavior:'instant'})
        } else if (view==='lab' && ['rating','strength','team','box'].includes(hash) && page.querySelector('.production-season:not([hidden])')) {
          // Keep the shared preview selector in view. Deeper anchors still scroll to the requested control.
          window.scrollTo({top:0,behavior:'instant'})
        } else if (anchor && page.contains(anchor) && anchor !== page && '#' + anchor.id !== sub) {
          anchor.scrollIntoView({block:'start',behavior:'instant'})
        } else if (!first || location.hash) {
          window.scrollTo({top:0,behavior:'instant'})
        }
        if (!panel && !article && changed && !first && previousY===undefined && (!anchor || anchor === page)) {
          const title = page.querySelector('h1,h2')
          if (title) { title.tabIndex = -1; title.focus({preventScroll:true}) }
        } else if (changed && fromHistory && previousY!==undefined) focusNavigation()
        remember()
      })
    })
  }
  // Re-selecting the open tool returns to its header without losing input.
  document.addEventListener('click', event => {
    const a = event.target.closest('a')
    if (!a || event.defaultPrevented || event.ctrlKey || event.metaKey || event.shiftKey || event.altKey) return
    if (a.hasAttribute('download') || (a.target && a.target!=='_self') || !a.hash || a.origin!==location.origin || a.pathname!==location.pathname || a.search!==location.search) return
    if(a.classList.contains('fg-about') && !['today','learn','feedback'].includes(current)){
      event.preventDefault()
      const tool=document.body.dataset.tool
      AtlasBoot.run('learn',()=>{
        if(document.body.dataset.tool===tool && !document.querySelector('dialog[open]'))window.AtlasLearn?.help?.(tool,a.hash)
      })
      return
    }
    if(a.hash==='#site-search'){
      event.preventDefault()
      get('all-search').click()
      return
    }
    if (a.classList.contains('fg-skip')) {
      event.preventDefault()
      if(a.hash==='#top'){
        get('top').focus({preventScroll:true})
        window.scrollTo({top:0,behavior:'instant'})
      }else focusNavigation()
      return
    }
    if (!get(a.hash.slice(1)) && !Object.hasOwn(panels,a.hash.slice(1)) && !a.hash.startsWith('#learn?')) return
    remember()
    if(a.hasAttribute('data-from-finder')){
      const read=k=>get('finder-'+k).value
      window.atlasFinderPreset={island:+read('island'),energy:Number(read('strength').replace(/[,，\s]/g,'')),score:+read('score'),type:read('type'),bonus:+read('event'),incense:read('incense')}
    }
    if(a.hasAttribute('data-from-encounter')) window.atlasResearchTarget=get('enc-species').value
    if (a.hash!==location.hash || (a.hasAttribute('data-topic')&&get('lg-query')?.value.trim())) {
      try { history.pushState({sleepAtlasEntry:newKey()},'',a.href) } catch { return }
    }
    event.preventDefault()
    const target=history.state?.sleepAtlasEntry
    const resume=window.AtlasLearn?.followLink?.(a,activeEntry,target)
    if(resume&&positions.has(resume))positions.set(target,positions.get(resume))
    route(false,!!resume,a.hasAttribute('data-try'))
  })
  // A book is a filter inside the catalogue. Keep the address shareable
  // without adding a history step on each tab change or dropping scroll state.
  get('dex').addEventListener('atlas:dex-book',event=>{
    if (current!=='dex' || !/^#dex(?:\/(berry|food))?$/.test(location.hash)) return
    const book=event.currentTarget.dataset.drBook
    const next=['berry','food'].includes(book)?'#dex/'+book:'#dex'
    if (location.hash===next) return
    try {
      history.replaceState(history.state,'',next)
      activeURL=location.href
    } catch {}
  })
  const onHistory = () => { if (activeURL !== location.href || history.state?.sleepAtlasEntry && history.state.sleepAtlasEntry!==activeEntry) route(false,true) }
  window.addEventListener('popstate',onHistory)
  window.addEventListener('hashchange',onHistory)
  const news=get('release-dialog')
  get('release-button').addEventListener('click',()=>{
    if(menu.open) menu.close()
    news.showModal()
    news.querySelector('.news-body').scrollTop=0
  })
  get('release-close').addEventListener('click',()=>news.close())
  news.addEventListener('click',e=>{
    if(e.target.closest('a'))news.close()
    if(e.target.closest('a')?.hash==='#dex')window.openDexResource?.('pokemon')
  })
  news.addEventListener('click',e=>{
    if(e.target!==news)return
    const box=news.getBoundingClientRect()
    if(e.clientX<box.left||e.clientX>box.right||e.clientY<box.top||e.clientY>box.bottom)news.close()
  })
  // Other tools can reuse the last entry without loading the reward tables.
  try {
    const saved=JSON.parse(localStorage.getItem('atlas-night-v1'))
    for(const name of ['strength','score','island','type']){
      const field=get('finder-'+name),value=saved?.[field.id]
      if(typeof value==='string' && (!field.options || [...field.options].some(o=>o.value===value)))field.value=value
    }
  }catch{}
  route(true)
  if(new URLSearchParams(location.search).has('squad'))AtlasBoot.run('squads',()=>{})
})()
