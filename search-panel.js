// The common navigation menu works before any calculator, catalogue or
// event index is loaded. A search never blocks closing or switching tools.
(()=>{
  'use strict';
  const get=id=>document.getElementById(id);
  const dialog=get('site-search'),input=get('global-query'),list=get('search-results');
  const count=get('search-count'),scopes=get('search-groups'),lesson=get('search-lesson');
  const {topics,lessonNames}=window.AtlasSearchLessons;
  const filters={all:'全部',dex:'宝可梦',food:'食材料理',event:'活动商店',tool:'工具',guide:'百科'};
  const txt=s=>window.AtlasLocale.t(s,'shell');
  const narrow=matchMedia('(max-width:440px)');
  const placeholder=()=>input.placeholder=narrow.matches?'输入关键词或编号':'搜索宝可梦、道具、活动或工具';
  narrow.addEventListener?.('change',placeholder);
  placeholder();
  let scope='all',version=0,waiting=false,submit=false,slow;
  const btn=(label,fn,cls)=>{
    const b=document.createElement('button');
    b.type='button';b.className=cls;b.textContent=label;b.onclick=fn;
    return b;
  };
  for(const [id,label] of Object.entries(filters)){
    const b=btn(label,()=>change(id),'search-scope');
    b.dataset.scope=id;
    scopes.append(b);
  }
  function shortcut(id,name,act){
    const link=document.createElement('a');
    link.className='search-hit';
    link.href='#'+id;
    link.textContent=txt(name);
    link.onclick=e=>{
      if(e.metaKey||e.ctrlKey||e.shiftKey||e.altKey)return;
      dialog.close();
      if(act){e.preventDefault();act()}
    };
    return link;
  }
  function menu(){
    count.textContent=txt('常用工具');
    const frag=document.createDocumentFragment();
    const labels=window.AtlasPins.labels;
    for(const [name,icon,ids] of window.AtlasCamp.groups){
      const group=document.createElement('section');
      group.className='search-tools search-'+icon;
      const title=document.createElement('h3');
      title.textContent=txt(name);
      group.append(title);
      for(const id of ids.split(' '))group.append(shortcut(id,labels[id]));
      if(icon==='book'){
        group.append(shortcut('today','今日营地'));
        for(const [key,label] of [['berry','树果图鉴'],['food','食材图鉴']]){
          group.append(shortcut('dex',label,()=>window.AtlasBoot.run('catalog',()=>window.openDexResource(key))));
        }
        group.append(shortcut('box','存档迁移',()=>document.querySelector('[data-open-library]').click()));
      }
      frag.append(group);
    }
    list.replaceChildren(frag);
    list.scrollTop=0;
  }
  function cancel(){
    ++version;
    waiting=false;
    submit=false;
    clearTimeout(slow);
    list.removeAttribute('aria-busy');
    window.AtlasSearch?.pause();
  }
  function change(next,keepSubmit=false){
    const queued=keepSubmit&&submit;
    cancel();
    scope=next;
    const raw=input.value.normalize('NFKC').trim();
    const basic=!raw&&(scope==='all'||scope==='tool');
    const quick=basic&&scope==='all';
    get('search-quick').hidden=!quick;
    if(quick){
      const topic=topics[document.body.dataset.tool]||'start';
      lesson.href='#learn?topic='+topic;
      lesson.dataset.noTranslate='';
      lesson.textContent=window.AtlasLocale.t(lessonNames[topic],'search')+' ↗';
    }
    for(const b of scopes.children)b.setAttribute('aria-pressed',String(scope===b.dataset.scope));
    if(basic){menu();return}
    const ticket=version;
    const current=()=>ticket===version&&dialog.open;
    const withEvents=scope==='event'||(scope==='all'&&!/^(?:#\s*\d+|\d{1,3}|0\d+)$/.test(raw));
    const keys=withEvents?['search','event-lookup']:['search'];
    function finish(){
      if(!current())return;
      clearTimeout(slow);
      waiting=false;
      list.removeAttribute('aria-busy');
      window.AtlasSearch.render(scope,withEvents);
      if(submit&&document.activeElement===input)list.querySelector('.search-hit')?.click();
      submit=false;
    }
    if(keys.every(window.AtlasBoot.has)){finish();return}
    waiting=true;
    submit=queued;
    list.replaceChildren();
    list.setAttribute('aria-busy','true');
    count.textContent=txt('正在载入搜索资料…');
    slow=setTimeout(()=>{
      if(current()&&waiting){
        submit=false;
        count.textContent=txt('加载较慢，可以继续输入或切换分类。');
      }
    },4000);
    Promise.all(keys.map(window.AtlasBoot.need)).then(finish,()=>{
      if(!current())return;
      cancel();
      count.textContent=txt('搜索资料暂时无法载入。');
      list.replaceChildren(btn(txt('重试'),()=>{input.focus();change(scope)},'search-more'));
    });
  }
  window.AtlasSearchPanel={change,btn};
  function open(){
    if(document.querySelector('dialog[open]'))return;
    input.value='';
    window.AtlasSearch?.reset();
    document.dispatchEvent(new Event('atlas:search-open'));
    change('all');
    dialog.showModal();
    input.focus();
  }
  get('all-search').addEventListener('click',open);
  lesson.onclick=()=>dialog.close();
  get('search-close').onclick=()=>dialog.close();
  dialog.addEventListener('close',()=>{if(!dialog.open)cancel()});
  dialog.addEventListener('click',e=>{
    if(e.target!==dialog)return;
    const r=dialog.getBoundingClientRect();
    if(e.clientX<r.left||e.clientX>r.right||e.clientY<r.top||e.clientY>r.bottom)dialog.close();
  });
  input.addEventListener('input',e=>{if(!e.isComposing)change(scope)});
  input.addEventListener('blur',()=>{submit=false});
  input.addEventListener('compositionend',()=>change(scope));
  document.addEventListener('atlas:translated',()=>{if(dialog.open)change(scope,true)});
  document.addEventListener('keydown',e=>{
    if(e.isComposing)return;
    if((e.ctrlKey||e.metaKey)&&e.key.toLowerCase()==='k'&&!document.querySelector('dialog[open]')){
      e.preventDefault();open();return;
    }
    if(!dialog.open||e.target.closest?.('#search-period'))return;
    if(e.key==='Enter'&&e.target===input){
      e.preventDefault();
      if(waiting)submit=true;else list.querySelector('.search-hit')?.click();
      return;
    }
    if(e.key!=='ArrowDown'&&e.key!=='ArrowUp')return;
    e.preventDefault();
    const items=[input,...list.querySelectorAll('.search-hit,.search-more')];
    const idx=Math.max(0,items.indexOf(document.activeElement));
    items[(idx+(e.key==='ArrowDown'?1:-1)+items.length)%items.length].focus();
  });
})();
