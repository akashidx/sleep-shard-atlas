(() => {
  'use strict'
  const pages = [...document.querySelectorAll('[data-atlas-view]')]
  const links = [...document.querySelectorAll('#atlas-navigation a')]
  const names = {learn:'新手百科',spawn:'宝可梦出现率',shop:'道具与礼包',calendar:'活动日历',lab:'宝可梦评级',rewards:'睡眠收益', encounter:'相遇概率', experience:'经验计算器', dex:'宝可梦图鉴', kitchen:'料理规划'}
  const notes = {learn:'learn',spawn:'spawn-notes',shop:'sh-notes',calendar:'cal-notes',lab:'lab-notes',rewards:'notes', encounter:'enc-notes', experience:'xp-rules-anchor', dex:'dex-notes', kitchen:'kitchen-notes'}
  const tabs = [...document.querySelectorAll('.night-tabs a')]
  let sub
  const get = id => document.getElementById(id)
  const pinKey='atlas.pinned-tools.v1'
  const labels={finder:'单晚速查',explore:'八岛对比',weekly:'一周规划',styles:'睡姿解锁','map-rewards':'地图奖励',draw:'抽取睡姿',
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
  pin.onclick=()=>{
    const id=document.body.dataset.tool
    if(!Object.hasOwn(labels,id))return
    pins=pins.includes(id)?pins.filter(v=>v!==id):[id,...pins]
    try{localStorage.setItem(pinKey,JSON.stringify(pins))}catch{get('pin-note').hidden=false}
    updatePin()
  }
  get('search-pins').onclick=e=>{if(e.target.closest('a'))get('site-search').close()}
  document.addEventListener('atlas:search-open',updatePin)
  const menu=get('tools-menu')
  get('tools-open').onclick=()=>{
    get('tools-list').replaceChildren(...links.map(link=>link.cloneNode(true)))
    displayPins(get('tools-pins'))
    menu.showModal()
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
    const anchor = /^learn(?:\?|$)/.test(hash) ? get('learn') : /^calendar\/[a-z0-9_-]+(?:\/packs)?$/i.test(hash) ? get('calendar') : hash === 'rt-roadmap' ? (get(hash)||get('rating')) : hash ? get(hash) : null
    const view = (hash === 'atlas-navigation' ? current : undefined) || anchor?.closest('[data-atlas-view]')?.dataset.atlasView
      || (!hash && new URLSearchParams(location.search).has('pokemon') ? 'encounter' : 'rewards')
    return {view, anchor}
  }
  function route(first = false, fromHistory = false) {
    const key = history.state?.sleepAtlasEntry || newKey()
    if (!history.state?.sleepAtlasEntry) {
      try { history.replaceState({...history.state,sleepAtlasEntry:key},'') } catch {}
    }
    activeEntry = key
    activeURL = location.href
    if (fromHistory) {
      for (const id of ['site-search','release-dialog','tools-menu','account-dialog','ga-dialog','lib-dialog','supply-dialog']) {
        const modal=get(id);
        if (modal?.open) modal.close();
      }
    }
    if(get('cal-dialog')?.open && !/^#calendar(?:\/|$)/.test(location.hash))get('cal-dialog').close()
    const previousY = fromHistory ? positions.get(key) : undefined
    const {view, anchor} = resolve()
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
    for (const a of links) {
      if (a.hash === '#' + (view==='spawn'?'encounter':view)) a.setAttribute('aria-current','page')
      else a.removeAttribute('aria-current')
    }
    document.body.dataset.tool=view==='lab'?get('lab').dataset.panel:
      view==='rewards'?sub.slice(1):view==='experience'&&!get('xp-plan-panel').hidden?'xp-plan-panel':view
    const extra = !['lab','rewards','spawn','encounter','learn'].includes(view)
    get('atlas-navigation').classList.toggle('extra-active',extra)
    get('tools-open').classList.toggle('is-here',extra)
    document.querySelector('.fg-about').href = view==='lab' && get('lab').dataset.panel==='team'?'#tm-notes':sub === '#draw' ? '#draw-notes' : sub === '#map-rewards' ? '#map-rewards-notes' : sub === '#styles' ? '#sb-notes' : '#' + notes[view]
    document.querySelector('.fg-back').href = view==='lab'?'#'+get('lab').dataset.panel:sub || '#' + view
    if(view==='experience' && !get('xp-plan-panel').hidden) document.querySelector('.fg-back').href='#xp-plan-panel'
    document.title = (sub==='#map-rewards'?'睡眠研究地图奖励':sub==='#draw'?'抽取睡姿':view==='lab'?{rating:'个体评级',strength:'强度排行',team:'队伍分析',box:'我的盒子'}[get('lab').dataset.panel]:names[view]) + ' · 眠岛手记'
    const page = get(view)
    if (scheduled) cancelAnimationFrame(scheduled)
    scheduled=0
    AtlasBoot.route(view,sub,()=>{
      scheduled = requestAnimationFrame(() => {
        scheduled = 0
        if (activeEntry !== key) return
        if (changed) window.dispatchEvent(new Event('resize'))
        const focusAnchor=location.hash==='#rt-roadmap'?get('rt-roadmap'):anchor
        if (focusAnchor?.tagName === 'DETAILS') focusAnchor.open = true
        if (previousY !== undefined) {
          window.scrollTo({top:previousY,behavior:'instant'})
        } else if (focusAnchor?.id==='rt-roadmap'){
          focusAnchor.scrollIntoView({block:'start',behavior:'instant'})
        } else if (anchor?.id === 'atlas-navigation') {
          focusNavigation()
        } else if (view==='experience' && ['xp-plan-panel','xp-target-panel'].includes(anchor?.id)) {
          get('xp-simple-tab').closest('nav').scrollIntoView({block:'start',behavior:'instant'})
        } else if (anchor && page.contains(anchor) && anchor !== page && '#' + anchor.id !== sub) {
          anchor.scrollIntoView({block:'start',behavior:'instant'})
        } else if (!first || location.hash) {
          window.scrollTo({top:0,behavior:'instant'})
        }
        if (changed && !first && previousY===undefined && (!anchor || anchor === page)) {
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
    if (!get(a.hash.slice(1)) && !a.hash.startsWith('#learn?')) return
    remember()
    if(a.hasAttribute('data-from-finder')){
      const read=k=>get('finder-'+k).value
      window.atlasFinderPreset={island:+read('island'),energy:Number(read('strength').replace(/[,，\s]/g,'')),score:+read('score'),type:read('type'),bonus:+read('event'),incense:read('incense')}
    }
    if(a.hasAttribute('data-from-encounter')) window.atlasResearchTarget=get('enc-species').value
    if (a.hash!==location.hash) {
      try { history.pushState({sleepAtlasEntry:newKey()},'',a.href) } catch { return }
    }
    event.preventDefault()
    route()
  })
  const onHistory = () => { if (activeURL !== location.href) route(false,true) }
  window.addEventListener('popstate',onHistory)
  window.addEventListener('hashchange',onHistory)
  const news=get('release-dialog')
  get('release-button').addEventListener('click',()=>{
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
