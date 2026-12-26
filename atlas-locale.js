(() => {
 'use strict';
 const key='sleep-atlas.language.v1';
 const codes={'zh-Hans':'简','zh-Hant':'繁',en:'EN',ja:'日',ko:'한'};
 const langName={en:'English',ja:'日本語',ko:'한국어','zh-Hans':'简体中文','zh-Hant':'繁體中文'};
 let lang='zh-Hans',marked='zh-Hans',turn=0,dict={},lists=new Map(),active=false;
 try{const saved=localStorage.getItem(key);if(Object.hasOwn(codes,saved))marked=saved}catch{}
 // Restore the selected language when returning from sign-in on the main
 // site, even if the identity provider drops the fragment.
 if(typeof location!=='undefined'&&typeof URL!=='undefined'){
   const incoming=new URL(location.href);
   if(incoming.searchParams.get('open')==='box'){
     const requested=incoming.searchParams.get('lang');
     if(Object.hasOwn(codes,requested)){
       marked=requested;
       try{localStorage.setItem(key,requested)}catch{}
     }
     incoming.searchParams.delete('open');incoming.searchParams.delete('lang');
     if(!incoming.hash)incoming.hash='box';
     try{history.replaceState(history.state,'',incoming.href)}catch{}
   }
 }
 const catalogs=window.AtlasCatalogs=Object.create(null);
 // Keep the marketing-free home screen and guide independent of the simulation vocabulary.
 let light=!!window.location && /^#?(?:today(?:-notes)?|learn(?:\?.*)?)?$/.test(window.location.hash)
   && !/[?&](?:pokemon|squad)(?:=|&|$)/.test(window.location.search);
 const vocabulary=code=>light&&code!=='zh-Hans'?'start-'+code:code;
 let archiveNeeded=false;
 const expanded=new Set();
 const notices={
   'zh-Hans':['语言包暂时无法加载。','重试'],'zh-Hant':['暫時無法載入語言包。','重試'],
   en:['Couldn’t load this language.','Retry'],ja:['言語データを読み込めませんでした。','再試行'],ko:['언어를 불러오지 못했어요.','다시 시도']
 };
 let failedLocale='',errorTimer;
 function alertLanguage(code){
   const root=document.getElementById('locale-error');if(!root)return;
   clearTimeout(errorTimer);root.hidden=!code;
   if(!code)return;
   const retry=document.getElementById('locale-retry');
   root.lang=code;
   root.querySelector('span').textContent=notices[code][0];
   retry.textContent=notices[code][1];
   retry.onclick=()=>{alertLanguage('');change(code)};
   errorTimer=setTimeout(()=>{root.hidden=true},10000);
 }
 const jobs=new Map(),cn=/[\u3400-\u9fff]/;
 const skip='script,style,template,noscript,[data-no-translate],[translate="no"],[contenteditable],.rt-lettering';
 const attrs=['aria-label','title','placeholder','aria-description','aria-valuetext','alt','data-time'];
 const pairs=new WeakMap(),memo=new Map();
 function load(code){
   if(code==='zh-Hans'||catalogs[code])return Promise.resolve();
   if(jobs.has(code))return jobs.get(code);
   const promise=new Promise((ok,fail)=>{
     const el=document.createElement('script');
     el.src=window.AtlasModules['lang-'+code];el.fetchPriority='high';
     const failed=()=>{clearTimeout(timer);el.remove();fail(Error(code))};
     const timer=typeof setTimeout==='function'?setTimeout(failed,15000):null;
     el.onload=()=>{
       if(timer)clearTimeout(timer);
       if(catalogs[code])ok();else failed();
     };
     el.onerror=failed;
     document.head.appendChild(el);
   });
   jobs.set(code,promise);promise.catch(()=>jobs.delete(code));return promise;
 }
 async function expand(code){
   if(!archiveNeeded||!['en','ja','ko'].includes(code)||expanded.has(code))return;
   await load('history-'+code);
   if(expanded.has(code))return;
   Object.assign(catalogs[code],catalogs['history-'+code]);
   expanded.add(code);
   if(lang===code)select(code);
 }
 let extending;
 async function tools(){
   if(!light)return;
   if(extending)return extending;
   extending=(async()=>{
     await ready;
     for(;;){
       const code=lang;
       try{await load(code)}catch{
         if(code!==lang)continue;
         throw Error('资料下载失败');
       }
       if(code!==lang)continue;
       light=false;
       if(code!=='zh-Hans'){select(code);repaint()}
       break;
     }
   })();
   try{await extending}finally{extending=null}
 }
 async function archive(){
   archiveNeeded=true;
   await ready;
   await tools();
   await expand(lang);
 }
 function select(code){
   lang=code;
   document.documentElement.lang=code;
   dict=catalogs[vocabulary(code)]||{};
   lists=new Map();memo.clear();
   for(const k of Object.keys(dict)){
     if(k==='$scopes')continue;
     if(k.length===1&&code!=='zh-Hant'&&!/^[年月日时分秒天周次只颗个份级种层万亿点星枚晚人名项条倍组第总前共后至约无有和或与每剩未张步为按的距档道页起系缺均由钻折省款券号]$/.test(k))continue;
     const start=k[0];if(!lists.has(start))lists.set(start,[]);
     lists.get(start).push(k);
   }
   for(const list of lists.values())list.sort((a,b)=>b.length-a.length);
 }
 const space=(s,n)=>lang==='en'&&/[a-zA-Z0-9%)]$/.test(s)&&/^[a-zA-Z0-9(]/.test(n)?' ':'';
 function parts(s,local){
   let out='',last=0;
   for(let i=0;i<s.length;){
     const k=lists.get(s[i])?.find(k=>{
       if(!s.startsWith(k,i))return false;
       // A translated amount such as “×1” must not split ×10 or ×1.5.
       if(/\d$/.test(k)&&/^(?:[.,]?\d)/.test(s.slice(i+k.length)))return false;
       if(/^\d/.test(k)&&i>0&&(/\d/.test(s[i-1])||/[.,]/.test(s[i-1])&&i>=2&&/\d/.test(s[i-2])))return false;
       return true;
     });
     if(!k){i++;continue}
     const pre=s.slice(last,i),v=local?.[k]||dict[k];
     if(pre)out+=space(out,pre)+pre;
     out+=space(out,v)+v;last=i+=k.length;
   }
   if(last<s.length){const tail=s.slice(last);out+=space(out,tail)+tail}
   return lang==='en'?out.replace(/，/g,', ').replace(/[。]/g,'. ').replace(/：/g,': ').replace(/（/g,' (').replace(/）/g,')').replace(/、/g,', ').replace(/ +/g,' ').trim():out;
 }
 function t(source,scope=''){
   if(!source||typeof source!=='string'||lang==='zh-Hans'||!cn.test(source))return source;
   const key=scope+'|'+source;
   if(memo.has(key))return memo.get(key);
   const trimmed=source.trim(),s=trimmed.replace(/\s+/g,' ');
   const local=dict.$scopes?.[scope];
   let v=local?.[s]||dict[s];
   const numbered=s.match(/^(.+?) · (\d+) 号$/);
   if(numbered&&lang==='en')v=t(numbered[1],scope)+' · No. '+numbered[2];
   const target=scope&&s.match(/^给(.+)评级$/);
   if(target&&lang!=='zh-Hant'){
     const name=t(target[1]);
     v=({en:'Rate '+name,ja:name+'を評価',ko:name+' 평가'})[lang];
   }
   if(v==null&&window.AtlasShareLocale){
     const shared=window.AtlasShareLocale.t(s);
     if(shared!==s)v=shared;
   }
   if(v==null)v=parts(s,local);
   const result=source.replace(trimmed,()=>v);
   if(memo.size>8000)memo.clear();
   memo.set(key,result);return result;
 }
 // Never use translated option captions as keys in probability tables.
 function source(el){
   return Array.from(el.childNodes,n=>{
     const saved=pairs.get(n)?.text;
     return saved&&n.textContent===saved.after?saved.before:n.textContent;
   }).join('');
 }
 function field(node,key,raw,set){
   if(!raw)return;
   const prior=pairs.get(node),old=prior?.[key];
   if(!old&&!cn.test(raw))return;
   const before=old&&old.after===raw?old.before:raw;
   const parent=node.nodeType===3?node.parentElement:node;
   const owner=parent.closest('#team,#tm-modal,#base-stats,#ledger,#friendship,[data-atlas-view],#dex-sheet,#supply-dialog')?.id;
   const scope=({'base-stats':'base-stats',ledger:'ledger',friendship:'friendship',team:'team','tm-modal':'team',lab:'rating',experience:'xp',dex:'dex','dex-sheet':'dex','supply-dialog':'dex',kitchen:'dex',shop:'events',calendar:'events',rewards:'sleep',spawn:'encounter',encounter:'encounter'})[owner]||'shell';
   const after=t(before,scope);
   if(!prior)pairs.set(node,{[key]:{before,after}});
   else prior[key]={before,after};
   if(after!==raw)set(after);
 }
 function render(node){
   if(node.nodeType===3){
     const el=node.parentElement;
     if(!el||el.tagName==='TEXTAREA'||(!cn.test(node.data)&&!pairs.has(node))||el.closest(skip))return;
     if(el.tagName==='OPTION'&&!el.hasAttribute('value'))el.value=el.value;
     field(node,'text',node.data,v=>{node.data=v});return;
   }
   if(node.nodeType!==1||node.closest(skip))return;
   for(const k of attrs)if(node.hasAttribute(k))field(node,k,node.getAttribute(k),v=>node.setAttribute(k,v));
 }
 function walk(root){
   if(root.nodeType===3){render(root);return}
   if(root.nodeType!==1||root.closest(skip))return;
   const walker=document.createTreeWalker(root,NodeFilter.SHOW_ELEMENT|NodeFilter.SHOW_TEXT,{acceptNode(n){
     return n.nodeType===1&&((light&&n.id==='top')||n.matches(skip))?NodeFilter.FILTER_REJECT:NodeFilter.FILTER_ACCEPT;
   }});
   render(root);while(walker.nextNode())render(walker.currentNode);
 }
 const changes=new MutationObserver(rows=>{
   const roots=new Set();
   for(const m of rows){
     if(m.type==='childList')for(const n of m.addedNodes)roots.add(n);
     else if(m.target.isConnected)render(m.target);
   }
   for(const n of roots)if(n.isConnected&&!roots.has(n.parentNode))walk(n);
 });
 function repaint(){
   changes.disconnect();
   if(active||lang!=='zh-Hans'){
     walk(document.body);walk(document.querySelector('title'));
   }
   active=lang!=='zh-Hans';
   if(active)changes.observe(document.documentElement,{childList:true,subtree:true,characterData:true,attributes:true,attributeFilter:attrs});
   const picker=document.getElementById('atlas-language');
   picker.value=lang;picker.setAttribute('aria-label',t('切换语言')+' · '+langName[lang]);
   document.getElementById('locale-code').textContent=codes[lang];
   document.dispatchEvent(new Event('atlas:translated'));
 }
 async function change(code){
   if(!Object.hasOwn(codes,code))return false;
   const serial=++turn;
   alertLanguage('');
   const picker=document.getElementById('atlas-language');
   picker?.setAttribute('aria-busy','true');
   try{
     await load(vocabulary(code));
     if(window.AtlasBoot?.requested('learn')&&['en','ja','ko'].includes(code))await window.AtlasBoot.need('learn-'+code);
     if(!light||archiveNeeded)await load(code);
     await expand(code);
     if(!light&&!catalogs[code]&&code!=='zh-Hans')await load(code);
     if(serial!==turn)return false;
     select(code);
     try{localStorage.setItem(key,code)}catch{}
     repaint();window.AtlasLearn?.mount();return true;
   }catch{
     if(serial!==turn)return false;
     if(picker)picker.value=lang;
     alertLanguage(code);
     return false;
   }finally{if(serial===turn)picker?.removeAttribute('aria-busy')}
 }
 const ready=load(vocabulary(marked)).then(()=>{if(!turn)select(marked)}).catch(()=>{if(!turn){failedLocale=marked;select('zh-Hans')}});
 window.AtlasLocale={get lang(){return lang},get initial(){return marked},ready,t,change,archive,tools,source,
   filename:label=>t(label).replace(/[<>:"/\\|?*\u0000-\u001f]/g,'_'),
   matches:(s,q)=>[s,t(s)].some(v=>String(v||'').toLowerCase().includes(q.toLowerCase()))};
 document.addEventListener('DOMContentLoaded',()=>{
   document.getElementById('atlas-language').onchange=e=>change(e.target.value);
   ready.then(()=>{
     repaint();
     if(failedLocale&&!turn)alertLanguage(failedLocale);
   });
 },{once:true});
})();
