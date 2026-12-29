// An illustration belongs to the heading. Keep it separate from Pokémon,
// item and berry icons which carry data in the tools themselves.
(()=>{
 'use strict';
 const files=window.AtlasPlates;
 const order=[...new Set([...Object.values(files),...Object.values(window.AtlasPrints)])];
 const langs=['zh-Hans','zh-Hant','en','ja','ko'];
 const copy={
  open:['放大插画','放大插畫','View illustration','イラストを拡大','그림 크게 보기'],
  title:['营地插画','營地插畫','Camp illustrations','キャンプのイラスト','캠프 일러스트'],
  prev:['上一幅','上一幅','Previous','前へ','이전'],
  next:['下一幅','下一幅','Next','次へ','다음'],
  close:['关闭','關閉','Close','閉じる','닫기']
 };
 const t=k=>copy[k][Math.max(0,langs.indexOf(window.AtlasLocale?.lang))];
 const src=id=>files[id]||files.camp;
 function picture(id,w=120,h=102){
  const img=new Image(w,h);
  img.decoding='async';img.alt='';img.draggable=false;
  img.src=src(id);
  return img;
 }
 const path={prev:'m15 5-7 7 7 7',next:'m9 5 7 7-7 7',close:'m6 6 12 12M6 18 18 6',open:'M17 10a7 7 0 1 1-14 0 7 7 0 0 1 14 0Zm-2 5 6 6M7 10h6m-3-3v6'};
 const glyph=k=>'<svg viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="'+path[k]+'"/></svg>';
 let album,index=0;
 function expand(id){
  index=Math.max(0,order.indexOf(src(id)));
  if(!album){
   album=document.createElement('dialog');
   album.id='folio-view';album.setAttribute('data-no-translate','');
   album.innerHTML='<div class="folio-stage"><button type="button" data-key="close" autofocus>'+glyph('close')+'</button>'+
    '<img alt="" width="520" height="464" draggable="false"><div class="folio-controls"><button type="button" data-key="prev">'+glyph('prev')+'</button><output aria-live="polite"></output><button type="button" data-key="next">'+glyph('next')+'</button></div></div>';
   document.body.append(album);
   album.addEventListener('click',e=>{
    const k=e.target.closest('button')?.dataset.key;
    if(e.target===album||k==='close')album.close();
    if(k==='prev'||k==='next')slide(k==='prev'?-1:1);
   });
   album.addEventListener('keydown',e=>{
    if(e.key==='ArrowLeft'||e.key==='ArrowRight'){e.preventDefault();slide(e.key==='ArrowLeft'?-1:1)}
   });
   const stage=album.querySelector('img');
   let start=null;
   stage.addEventListener('touchstart',e=>{start=e.touches.length===1?e.touches[0]:null},{passive:true});
   stage.addEventListener('touchcancel',()=>start=null);
   stage.addEventListener('touchend',e=>{
    if(!start)return;
    const dx=e.changedTouches[0].clientX-start.clientX,dy=e.changedTouches[0].clientY-start.clientY;
    if(Math.abs(dx)>48&&Math.abs(dx)>Math.abs(dy)*1.6)slide(dx<0?1:-1);
    start=null;
   },{passive:true});
  }
  album.setAttribute('aria-label',t('title'));
  album.querySelectorAll('button').forEach(b=>b.setAttribute('aria-label',t(b.dataset.key)));
  slide(0);album.showModal();
 }
 function slide(step){
  index=(index+step+order.length)%order.length;
  const img=album.querySelector('img');
  const key=order[index],detail=window.AtlasPlateDetails[key];
  img.classList.toggle('folio-landscape',!detail);
  img.onerror=()=>{img.onerror=null;if(detail)img.src=key};
  img.src=detail||key;
  img.alt=t('title')+' '+(index+1);
  album.querySelector('output').textContent=(index+1)+' / '+order.length;
 }
 function heading(root){
  const mount=root?.querySelector('.night-banner>.night-copy, .sh-banner>div:first-child, .cal-sky>div:first-child, .lg-intro, .fb-heading');
  if(!mount)return;
  const tool=document.body.dataset.tool;
  let btn=mount.querySelector('.folio-zoom');
  if(!btn){
   btn=document.createElement('button');btn.type='button';btn.className='folio-zoom';
   btn.setAttribute('aria-haspopup','dialog');btn.setAttribute('data-no-translate','');
   btn.append(picture(tool,148,100));btn.insertAdjacentHTML('beforeend',glyph('open'));
   btn.addEventListener('click',()=>expand(btn.dataset.plate));
   mount.classList.add('folio-heading');mount.append(btn);
  }
  btn.setAttribute('aria-label',t('open'));
  if(btn.dataset.plate!==tool){
   btn.dataset.plate=tool;
   if(btn.firstChild.getAttribute('src')!==src(tool))btn.firstChild.src=src(tool);
  }
 }
 // The guide rebuilds its introduction when changing language. Let it finish first.
 document.addEventListener('atlas:translated',()=>requestAnimationFrame(()=>{
  heading(document.querySelector('[data-atlas-view]:not([hidden])'));
 }));
 window.AtlasFolio={src,picture,heading};
})();
