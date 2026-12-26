// Only the launcher ships with the editor. The matching tables load on first use.
(() => {
  'use strict';
  const root=document.getElementById('rating'),launch=document.getElementById('rt-scan');
  if(!launch)return;
  const input=document.getElementById('rt-image');
  const dialog=document.createElement('dialog');
  dialog.id='scan-dialog';
  dialog.setAttribute('aria-labelledby','scan-title');
  dialog.innerHTML=`
    <div class="scan-bar">
      <div><h2 id="scan-title">截图识别</h2><p id="scan-message" role="status">仅在本机处理</p></div>
      <button type="button" id="scan-locate" hidden aria-controls="scan-content">定位待核对项</button>
      <button type="button" id="scan-close" aria-label="关闭识图"><svg width="20" height="20" viewBox="0 0 24 24" aria-hidden="true"><path d="M5 5l14 14M19 5 5 19" fill="none" stroke="currentColor" stroke-linecap="round" stroke-width="2"/></svg></button>
    </div>
    <div id="scan-content"></div>
    <div id="scan-footer">
      <button type="button" id="scan-change">换一张</button>
      <button type="button" id="scan-confirm">确认并评级</button>
    </div>`;
  document.body.appendChild(dialog);
  const get=name=>dialog.querySelector('#scan-'+name);
  const content=get('content'),confirm=get('confirm'),message=get('message');
  let serial=0,source=null;
  function release(){
    dialog.classList.remove('sc-zoom');
    if(source)URL.revokeObjectURL(source);
    source=null;
    get('locate').hidden=true;
    get('locate').onclick=null;
    confirm.onclick=content.onclick=content.onchange=content.oninput=null;
    content.replaceChildren();
  }
  function close(){
    ++serial;
    release();
    dialog.close();
  }
  function showError(title,hint){
    release();
    dialog.dataset.mode='error';
    message.textContent='仅在本机处理，当前配置未变更';
    get('title').textContent=title;
    content.innerHTML='<div class="sc-error"><p></p><button type="button" class="sc-primary">重新选择截图</button></div>';
    content.querySelector('p').textContent=hint;
    content.querySelector('button').onclick=()=>input.click();
  }
  const shotHint='请选择游戏里的宝可梦详情页截图。保留左上角头像、食材、主技能、五格副技能和底部性格，尽量使用完整竖图。';
  async function open(file){
    if(!file)return;
    const token=++serial;
    const current=()=>token===serial&&dialog.open;
    release();
    dialog.dataset.mode='loading';
    message.dataset.state='ok';
    get('title').textContent='正在识别';
    message.textContent='仅在本机处理，截图不会上传';
    content.innerHTML='<div class="sc-wait"><span></span><p>正在读取截图…</p></div>';
    if(!dialog.open)dialog.showModal();
    if(file.size>30*1024*1024)return showError('图片过大','请选择小于 30 MB 的截图。');
    if(!/^(image\/(png|jpe?g|webp|heif|heic|avif|bmp))?$/i.test(file.type))
      return showError('请选择图片','支持 PNG、JPG、WebP 等浏览器可读取的截图。');
    let pixels;
    try{
      const img=new Image();
      img.src=source=URL.createObjectURL(file);
      await img.decode();
      if(!current())return;
      const w=img.naturalWidth,h=img.naturalHeight;
      if(w<270||h/w<1.15||h/w>3.8)return showError('请使用竖屏详情图',shotHint);
      const canvas=document.createElement('canvas');
      canvas.width=Math.min(1280,w);
      canvas.height=Math.round(h*canvas.width/w);
      const ctx=canvas.getContext('2d',{willReadFrequently:true});
      ctx.imageSmoothingQuality='high';
      ctx.drawImage(img,0,0,canvas.width,canvas.height);
      pixels=ctx.getImageData(0,0,canvas.width,canvas.height);
      canvas.width=canvas.height=1;
    }catch{
      if(current())showError('无法读取这张图片','请尝试保存为 JPG 或 PNG 后重新选择。');
      return;
    }
    content.querySelector('p').textContent='正在加载识别资料…';
    try{
      await AtlasBoot.need('scan');
    }catch{
      if(current())showError('识别资料加载失败','请检查网络后重试，或刷新页面后再选择截图。');
      return;
    }
    if(!current())return;
    try{
      const layout=AtlasScanLayout.locate(pixels);
      if(!layout)return showError('没找到宝可梦详情',shotHint);
      content.querySelector('p').textContent='正在比对头像、食材和技能…';
      await new Promise(resolve=>setTimeout(resolve,25));
      if(!current())return;
      const [matches,text]=await Promise.all([AtlasScanSpecies.match(pixels,layout),AtlasScanText.read(pixels,layout)]);
      if(!current())return;
      const p=AtlasDex.find(p=>p.id===String(matches[0]?.id));
      if(!p)return showError('没能识别头像',shotHint);
      const values=await AtlasScanSlots.read(pixels,layout,p,text.levelBounds);
      if(!current())return;
      AtlasScanReview({dialog,content,get,confirm,close,source,pixels,layout,matches,text,values,p,current});
    }catch{
      if(current())showError('无法识别这张截图',shotHint);
    }
  }
  get('close').onclick=close;
  dialog.oncancel=e=>{
    e.preventDefault();
    if(dialog.classList.contains('sc-zoom'))get('zoom').click();
    else if(dialog.dataset.mode==='choose')get('back').click();
    else close();
  };
  window.addEventListener('hashchange',()=>{if(dialog.open)close();});
  get('change').onclick=launch.onclick=()=>input.click();
  input.onchange=()=>{const file=input.files?.[0];input.value='';open(file);};
  const available=()=>root.getClientRects().length&&!document.querySelector('dialog[open]');
  const hasFile=e=>Array.from(e.dataTransfer?.types||[]).includes('Files');
  root.addEventListener('dragover',e=>{
    if(!available()||!hasFile(e))return;
    e.preventDefault();e.dataTransfer.dropEffect='copy';launch.classList.add('sc-over');
  });
  root.addEventListener('dragleave',e=>{if(!root.contains(e.relatedTarget))launch.classList.remove('sc-over');});
  root.addEventListener('drop',e=>{
    launch.classList.remove('sc-over');
    if(!available()||!hasFile(e))return;
    e.preventDefault();
    open(e.dataTransfer.files[0]);
  });
  document.addEventListener('paste',e=>{
    if(!available()||e.target.closest?.('input,textarea,[contenteditable]'))return;
    const file=Array.from(e.clipboardData?.files||[]).find(f=>f.type.startsWith('image/'));
    if(file){e.preventDefault();open(file);}
  });
})();
