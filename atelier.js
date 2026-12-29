/* The desktop rail and compact floating tabs share the same real links. */
(()=>{
 'use strict'
 const $=id=>document.getElementById(id)
 const rail=$('atlas-navigation'),toggle=$('rail-resize'),root=document.documentElement
 const language=()=>window.AtlasLocale?.lang||'zh-Hans'
 const words={
  feedback:['提建议','提建議','Feedback','ご意見','건의하기'],
  home:['今天','今天','Today','今日','오늘'],
  research:['研究工具','研究工具','Tools','リサーチ','리서치 도구'],
  resources:['游戏资料','遊戲資料','Library','資料','자료실'],
  collapse:['收起侧栏','收起側欄','Collapse sidebar','サイドバーを閉じる','사이드바 접기'],
  expand:['展开侧栏','展開側欄','Expand sidebar','サイドバーを開く','사이드바 펼치기'],
  storage:['导入与备份','匯入與備份','Import & backup','データ管理','가져오기 및 백업'],
  customize:['编辑常用工具','編輯常用工具','Edit shortcuts','ショートカットを編集','바로가기 편집'],
  findTool:['搜索工具','搜尋工具','Find a tool','ツールを検索','도구 검색'],
  none:['没有找到这个工具','找不到這個工具','No matching tools','該当するツールはありません','일치하는 도구가 없어요'],
  pinned:['已置顶','已置頂','Pinned','固定中','고정됨'],
  edit:['编辑','編輯','Edit','編集','편집'],done:['完成','完成','Done','完了','완료'],
  directory:['所有工具','所有工具','All tools','すべてのツール','모든 도구'],
  menus:['工具与资料','工具與資料','Tools and library','ツールと資料','도구 및 자료'],
  breakfast:['早餐','早餐','Breakfast','朝ごはん','아침'],
  lunch:['午餐','午餐','Lunch','昼ごはん','점심'],
  dinner:['晚餐','晚餐','Dinner','晩ごはん','저녁'],
  until:['前','前','until','まで','까지'],
  left:['剩余','剩餘','left','残り','남음'],
  welcomeAM:['早上好，研究员','早安，研究員','Good morning','おはようございます','좋은 아침이에요'],
  welcomeNoon:['中午好，研究员','午安，研究員','Good afternoon','こんにちは','안녕하세요'],
  welcomePM:['下午好，研究员','午安，研究員','Good afternoon','こんにちは','안녕하세요'],
  welcomeNight:['晚上好，研究员','晚安，研究員','Good evening','こんばんは','좋은 저녁이에요'],
  welcomeLate:['夜深了，研究员','夜深了，研究員','Ready for bed?','そろそろおやすみ','좋은 밤 되세요'],
  calendar:['活动日程','活動日程','Events','イベント','이벤트'],
  tools:['常用工具','常用工具','Shortcuts','よく使うツール','자주 쓰는 도구'],
  day:['今日营地','今日營地','Today','今日のキャンプ','오늘의 캠프'],
  start:['新手第一周','新手第一週','First week','最初の1週間','첫 주 안내'],
  scan:['截图识别','截圖辨識','Scan screenshot','画像認識','스크린샷 인식'],
  more:['查看全部','檢視全部','See all','すべて見る','모두 보기'],
  mealLog:['记录','記錄','Log meal','記録','기록'],
  forecast:['日期按研究日显示','日期依研究日顯示','Research day','リサーチ日','리서치 일자']
 }
 function text(id){
  const i=['zh-Hans','zh-Hant','en','ja','ko'].indexOf(language())
  return words[id]?.[Math.max(0,i)]||id
 }
 const limited=matchMedia('(prefers-reduced-motion: reduce)')
 const narrow=matchMedia('(max-width: 940px)')
 const compact=matchMedia('(max-width: 1220px)')
 // Move the existing buttons rather than cloning controls with state or listeners.
 const actions=$('account-open').parentNode,more=$('tools-utility')
 const news=$('release-button'),about=document.querySelector('.fg-about')
 function placeUtilities(){
  if(narrow.matches){
   if(about.parentNode!==more)more.append(about,news)
   more.hidden=false
  }else{
   if($('tools-menu').open)$('tools-menu').close()
   if(about.parentNode!==actions)actions.prepend(news,about)
   more.hidden=true
  }
 }
 narrow.addEventListener('change',placeUtilities)
 placeUtilities()
 const names = new WeakMap()
 function read(){
  let mode
  try{mode=sessionStorage.getItem('sleep-atlas.rail.choice')}catch{}
  return mode==='small'
 }
 let small=read()
 const folded=()=>small||compact.matches&&!narrow.matches
 // Use the current interpolated position as the origin for an interrupted spring.
 function spring(node,from,to,duration=340,bounce=.1){
  names.get(node)?.cancel()
  if(limited.matches||!node.animate||Math.abs(to-from)<.2)return
  const omega=5.8+bounce*14,decay=7-bounce*4
  const frames=Array.from({length:25},(_,i)=>{
    const t=i/24,fall=i===24?0:Math.exp(-decay*t)*(Math.cos(omega*t)+decay/omega*Math.sin(omega*t))
    return {transform:'translate3d('+(to+(from-to)*fall).toFixed(3)+'px,0,0)'}
  })
  names.set(node,node.animate(frames,{duration,easing:'linear'}))
 }
 const pill=document.createElement('i')
 pill.setAttribute('aria-hidden','true');pill.className='rail-cursor';rail.append(pill)
 let current=''
 function seek(animate=false,settle=false){
  if(!narrow.matches){current='';return}
  const choice=rail.querySelector('a[aria-current="page"]')
  const next=choice?.offsetWidth?choice:$('tools-open')
  if(!next?.offsetWidth)return
  const to=next.offsetLeft, from=pill.getBoundingClientRect().left-rail.getBoundingClientRect().left-rail.clientLeft
  pill.style.width=next.offsetWidth+'px'
  pill.style.transform='translate3d('+to+'px,0,0)'
  const key=next.hash||'tools'
  if(animate&&current&&(current!==key||settle))spring(pill,from,to,365,.14)
  current=key
 }
 // A touch can slide along the tab bar. Keep native vertical scrolling,
 // keyboard clicks, context menus and modified links untouched.
 let gesture,blockClick=0
 const visibleTabs=()=>[...rail.querySelectorAll('a,button')].filter(el=>el.offsetWidth)
 rail.addEventListener('pointerdown',e=>{
   if(!e.isPrimary||e.pointerType==='mouse'||!narrow.matches||e.button!==0)return
   blockClick=0
   const rect=rail.getBoundingClientRect()
   gesture={id:e.pointerId,rect,x:e.clientX,y:e.clientY,tabs:visibleTabs(),drag:false}
 },{passive:true})
 function restore(){
   const last=gesture;gesture=null
   rail.classList.remove('stroking')
   last?.over?.classList.remove('track-here')
   if(last?.drag){blockClick=performance.now()+400;seek(true,true)}
 }
 rail.addEventListener('pointermove',e=>{
   if(!gesture||gesture.id!==e.pointerId)return
   const g=gesture,dx=e.clientX-g.x,dy=e.clientY-g.y
   if(!g.drag&&Math.abs(dy)>Math.abs(dx)+5){gesture=null;return}
   if(!g.drag&&Math.abs(dx)<9)return
   if(!g.drag){
     g.drag=true;rail.classList.add('stroking')
     names.get(pill)?.cancel()
     try{rail.setPointerCapture(e.pointerId)}catch{}
   }
   const p=e.clientX-g.rect.left-rail.clientLeft
   const item=g.tabs.find(t=>p>=t.offsetLeft&&p<t.offsetLeft+t.offsetWidth)
   const inside=e.clientY>=g.rect.top-12&&e.clientY<g.rect.bottom+12
   g.over?.classList.remove('track-here')
   g.over=inside?item:null;g.over?.classList.add('track-here')
   const x=Math.min(g.rect.width-6-pill.offsetWidth,Math.max(4,p-pill.offsetWidth/2))
   pill.style.transform='translate3d('+(limited.matches?(g.over?.offsetLeft??x):x)+'px,0,0)'
 },{passive:true})
 rail.addEventListener('pointerup',e=>{
   if(!gesture||gesture.id!==e.pointerId)return
   const {drag,over,rect}=gesture
   const within=e.clientY>=rect.top-12&&e.clientY<=rect.bottom+12&&e.clientX>=rect.left&&e.clientX<=rect.right
   restore()
   if(drag&&over&&within)over.click()
 })
 rail.addEventListener('pointercancel',restore)
 narrow.addEventListener('change',restore)
 rail.addEventListener('click',e=>{
   if(e.detail>0&&performance.now()<blockClick){e.preventDefault();e.stopImmediatePropagation()}
 },true)
 const mac=/Mac|iPhone|iPad/.test(navigator.platform||'')
 function sync(){
  root.classList.toggle('slim-rail',small)
  toggle.title=text(small?'expand':'collapse')
  toggle.setAttribute('aria-label',toggle.title)
  toggle.setAttribute('aria-expanded',String(!folded()))
  for(const node of document.querySelectorAll('[data-copy]'))node.textContent=text(node.dataset.copy)
  for(const node of document.querySelectorAll('.key-hint'))node.textContent=mac?'⌘ K':'Ctrl K'
  for(const link of rail.querySelectorAll('a')){
   const label=link.querySelector('span').textContent
   if(link.getAttribute('aria-label')!==label)link.setAttribute('aria-label',label)
   if(folded()&&!narrow.matches)link.title=link.querySelector('span').textContent
   else link.removeAttribute('title')
  }
  const label=$('atlas-language').selectedOptions[0]?.textContent
  if(label)$('locale-control').title=label
  seek()
 }
 const storage=$('lb-storage'),transfer=$('lb-transfer')
 storage.addEventListener('click',()=>{
   transfer.hidden=!transfer.hidden
   storage.setAttribute('aria-expanded', String(!transfer.hidden))
 })
 toggle.addEventListener('click',()=>{
  small=!small
  try{sessionStorage.setItem('sleep-atlas.rail.choice',small?'small':'large')}catch{}
  sync();window.dispatchEvent(new Event('resize'))
 })
 for(const m of [compact,narrow])m.addEventListener('change',sync)
 let frame
 window.addEventListener('resize',()=>{cancelAnimationFrame(frame);frame=requestAnimationFrame(()=>seek())},{passive:true})
 rail.addEventListener('keydown',e=>{
  const all=visibleTabs()
  const i=all.indexOf(e.target)
  if(i<0||e.ctrlKey||e.metaKey||e.altKey)return
  let j
  if(e.key===(narrow.matches?'ArrowRight':'ArrowDown'))j=i+1
  else if(e.key===(narrow.matches?'ArrowLeft':'ArrowUp'))j=i-1
  else if(e.key==='Home')j=0
  else if(e.key==='End')j=all.length-1
  if(j!=null){e.preventDefault();all[(j+all.length)%all.length]?.focus()}
 })
 document.addEventListener('atlas:translated',sync)
 function refresh(){
  seek(true)
  if(!narrow.matches){
   const active=rail.querySelector('[aria-current=page]')
   if(active&&(active.offsetTop<rail.scrollTop||active.offsetTop+active.offsetHeight>rail.scrollTop+rail.clientHeight))
    rail.scrollTop=active.offsetTop-(rail.clientHeight-active.offsetHeight)/2
  }
 }
 window.AtlasRail={refresh,text,mac}
 sync()
})()
