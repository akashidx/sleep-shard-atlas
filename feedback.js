// Loaded only on #feedback. The public Pages mirror never receives a player's session.
(()=>{
 'use strict';
 const primary='https://sleep-shard-atlas.brainy-coot-5188.chatgpt.site';
 const local=['localhost','127.0.0.1'].includes(location.hostname)&&new URLSearchParams(location.search).has('previewBox');
 const hosted=location.origin===primary||local;
 const mirror=location.origin==='https://akashidx.github.io';
 const root=document.getElementById('feedback');
 const topics=['idea','data','issue','other'],languages=['zh-Hans','zh-Hant','en','ja','ko'];
 const paths={
  write:'M15.5 5.5l3 3M20 12v7a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V6a2 2 0 0 1 2-2h7M17 3a2.83 2.83 0 0 1 4 4L11 17l-5 1 1-5Z',
  reply:'M5 4h14a2 2 0 0 1 2 2v9a2 2 0 0 1-2 2h-8l-5.5 4v-4H5a2 2 0 0 1-2-2V6a2 2 0 0 1 2-2Z',
  support:'M12 21 3.6 12.3A5.4 5.4 0 0 1 11.3 4.7l.7.8.7-.8a5.4 5.4 0 0 1 7.7 7.6Z',
  reload:'M20 9a8.4 8.4 0 1 0-.3 7M20 4v5h-5',
  down:'m6 9 6 6 6-6',
  privacy:'M2 12a10 10 0 1 0 20 0 10 10 0 0 0-20 0ZM12 11v5M12 7.4v.2',
  note:'M8 4h-.5A3.5 3.5 0 0 0 4 7.5V18a3 3 0 0 0 3 3h10a3 3 0 0 0 3-3V7.5A3.5 3.5 0 0 0 16.5 4H16M8 3h8v4H8zM8 12h8m-8 4h5',
  flag:'M5 21V4c5-4 9 4 15 0v10c-6 4-10-4-15 0',
  check:'m5 12 4 4L19 6'
 };
 const lang=()=>window.AtlasLocale?.lang||'zh-Hans';
 const t=key=>window.AtlasBoardCopy[key][Math.max(0,languages.indexOf(lang()))];
 const attr=(el,key,v)=>{el.setAttribute(key,String(v));return el};
 function node(tag,cls,...parts){
   const el=document.createElement(tag);
   if(cls)el.className=cls;
   for(const part of parts)if(part!==null&&part!==false&&part!==undefined)el.append(part);
   return el;
 }
 function icon(name){
   const ns='http://www.w3.org/2000/svg',svg=document.createElementNS(ns,'svg'),path=document.createElementNS(ns,'path');
   attr(path,'d',paths[name]);attr(svg,'viewBox','0 0 24 24');attr(svg,'aria-hidden','true');svg.append(path);
   return svg;
 }
 function button(cls,fn,...parts){
   const b=node('button',cls,...parts);b.type='button';b.onclick=fn;return b;
 }
 function key(b,value){b.dataset.fbKey=value;return b}
 function mark(b,active){return attr(b,'aria-pressed',active)}
 function restoreFocus(fn){
   const active=document.activeElement,token=active?.dataset.fbKey;
   const pos=token&&active.tagName==='TEXTAREA'?[active.selectionStart,active.selectionEnd]:null;
   fn();
   if(token&&!active.isConnected){
     const back=root.querySelector('[data-fb-key="'+CSS.escape(token)+'"]');
     back?.focus({preventScroll:true});
     if(pos&&back?.setSelectionRange)back.setSelectionRange(...pos);
   }
 }
 const aliasName=id=>t('player')+' '+id;
 function nameplate(id,isMe){
   const picture=node('img','fb-avatar');
   const fruit=Object.values(window.AtlasArt.berryByType);
   picture.alt='';picture.width=25;picture.height=25;picture.src=fruit[parseInt(id,16)%fruit.length];
   return node('span','fb-who',picture,node('b','',aliasName(id)),isMe&&node('span','fb-me',t('self')));
 }
 let sort='new',filter='all',kind=window.AtlasFeedbackTopic||'idea';
 let user=null,items=[],cursor=null,total=0,loading=false,failed='',done=false,requestId=0;
 let postBusy=false,notice='',error=false,tip='',mounted=false,locale='',guideOpen=false;
 const threads=new Map(),drafts=new Map(),locks=new Set();
 let panel,feed,notes,live,confirmBox,composer,sortBar,list;
 const here=()=>!root.hidden;
 const publicMode=!hosted&&!mirror;
 function route(login=false){
   const back='/?open=feedback&lang='+encodeURIComponent(lang())+'&kind='+kind+'#feedback';
   return login?(local?'':primary)+'/signin-with-chatgpt?return_to='+encodeURIComponent(back):primary+back;
 }
 function accountLink(full=false){
   const a=node('a',full?'fb-primary':'fb-link',t(hosted?'login':'go'));
   a.href=route(hosted);a.target='_top';a.referrerPolicy='no-referrer';
   return a;
 }
 const messageFor=ex=>({400:'invalid',401:'session',403:'session',404:'missing',409:'conflict',413:'invalid',429:'slow'}[ex.status]||'failed');
 async function api(params={},body){
   if(publicMode||(!hosted&&body)||body&&!user)throw Object.assign(Error('session'),{status:401});
   const url=new URL('/api/feedback',hosted?location.origin:primary);
   for(const [k,v] of Object.entries(params))if(v!==null)url.searchParams.set(k,v);
   const headers=hosted?{'X-Atlas-Client':'feedback-v1'}:{};
   if(body)Object.assign(headers,{'Content-Type':'application/json','X-Atlas-Session':user.tag});
   const controller=new AbortController(),timer=setTimeout(()=>controller.abort(),12500);
   try{
     const r=await fetch(url,{method:body?'POST':'GET',headers,credentials:hosted?'same-origin':'omit',
       cache:'no-store',redirect:'error',referrerPolicy:'no-referrer',signal:controller.signal,body:body?JSON.stringify(body):undefined});
     if(!r.ok)throw Object.assign(Error('feedback'),{status:r.status});
     const value=await r.json();
     if(!body&&(!Array.isArray(value.items)||!Number.isInteger(value.total)))throw Error('response');
     return value;
   }finally{clearTimeout(timer)}
 }
 function announce(msg,bad=false){
   notice=msg;error=bad;
   live.classList.toggle('is-error',error);
   live.textContent=msg?t(msg):'';
   live.hidden=!msg;
 }
 function draft(id){
   if(!drafts.has(id))drafts.set(id,{text:'',nonce:null,error:'',busy:false});
   return drafts.get(id);
 }
 function changeKind(value){
   if(postBusy)return;
   kind=value;
   const d=draft(0);d.nonce=null;d.error='';
   const warning=composer.querySelector('.fb-error');
   if(warning&&composer.querySelector('textarea')?.getAttribute('aria-invalid')==='false')warning.hidden=true;
   const box=composer.querySelector('textarea');
   if(box)box.placeholder=t(kind+'Tip');
   const tip=composer.querySelector('.fb-prompt');
   if(tip)tip.textContent=t(kind+'Tip');
   const next=composer.querySelector('.fb-primary[href]');
   if(next)next.href=route(hosted);
   composer.querySelectorAll('[data-kind]').forEach(b=>mark(b,b.dataset.kind===kind));
 }
 function editor(parent){
   const id=parent?.id||0,d=draft(id),form=node('form','fb-form');
   const input=key(node('textarea','fb-text'),'draft-'+id);
   input.rows=parent?3:5;input.maxLength=1000;input.value=d.text;input.dir='auto';
   input.placeholder=t(parent?'replyPrompt':kind+'Tip');
   attr(input,'aria-label',t(parent?'reply': 'write'));input.readOnly=d.busy;
   const count=node('span','fb-counter'),send=key(node('button','fb-primary',t(d.busy?'posting':parent?'postReply':'post')),'send-'+id);
   send.type='submit';
   const status=attr(node('p','fb-error'),'role','alert');
   function validate(){
     const value=input.value.trim().normalize('NFC'),length=Array.from(value).length;
     count.textContent=length+' / 500';
     const invalid=length>500||value.split('\n').length>16||!!value&&!/[^\s\p{Cf}\p{M}]/u.test(value);
     send.disabled=d.busy||postBusy||!value||invalid;
     status.textContent=invalid?t('invalid'):d.error?t(d.error):'';
     status.hidden=!status.textContent;
     attr(input,'aria-invalid',invalid);
   }
   validate();
   input.oninput=()=>{d.text=input.value;d.nonce=null;d.error='';validate()};
   input.onkeydown=e=>{if((e.ctrlKey||e.metaKey)&&e.key==='Enter'&&!e.isComposing){e.preventDefault();if(!send.disabled)form.requestSubmit()}};
   form.onsubmit=e=>{e.preventDefault();if(!send.disabled&&user&&!postBusy)publish(parent)};
   const rule=node('p','fb-warning',t('public'));
   rule.id='fb-warn-'+id;attr(input,'aria-describedby',rule.id);
   form.append(input,rule,status,node('div','fb-submit',count,send));
   return form;
 }
 function compose(){
   const heading=node('h2','',icon('write'),t('write'));
   const pick=attr(attr(node('div','fb-kinds'),'role','group'),'aria-label',t('topic'));
   for(const name of topics){
     const b=key(mark(button('fb-kind',()=>changeKind(name),t(name)),name===kind),'kind-'+name);
     b.dataset.kind=name;b.disabled=postBusy;pick.append(b);
   }
   const waiting=loading&&!done&&!user;
   composer.replaceChildren(heading,pick);
   if(user){
     heading.append(nameplate(user.alias,false));
     composer.append(editor(null));
   }else{
     const content=node('p','fb-prompt',t(kind+'Tip'));
     const text=node('p','fb-warning',t(publicMode?'preview':mirror?'mirror':'signNotice'));
     const action=waiting?node('span','fb-pending',t('loading')):accountLink(true);
     composer.append(content,text,action);
   }
 }
 function toolbar(){
   const bar=attr(attr(node('div','fb-tabs'),'role','group'),'aria-label',t('choose'));
   for(const [val,label] of [['new','latest'],['top','popular'],...(user?[['mine','mine']]:[])]){
     const b=mark(button('fb-tab',()=>{if(val!==sort){sort=val;reset()}},t(label)),val===sort);
     b.dataset.sort=val;bar.append(key(b,'sort-'+val));
   }
   const pick=attr(key(node('select',''),'filter'),'aria-label',t('topic'));
   for(const key of ['all',...topics]){
     const opt=node('option','',t(key));opt.value=key;opt.selected=filter===key;pick.append(opt);
   }
   pick.onchange=()=>{filter=pick.value;reset()};
   const refresh=key(button('fb-refresh',()=>{announce('');load()},icon('reload')),'reload');
   attr(refresh,'aria-label',t('reload'));refresh.title=t('reload');refresh.disabled=loading;
   sortBar.replaceChildren(bar,node('div','fb-filters',node('div','fb-select',pick,icon('down')),refresh));
 }
 function reset(){
   items=[];cursor=null;total=0;threads.clear();tip='';announce('');
   load();
 }
 function guestHint(id){
   tip=tip===id?'':id;
   refreshList();
 }
 function itemTitle(row){
   const stamp=new Date(row.created);
   const date=node('time','',new Intl.DateTimeFormat(lang(),{month:'short',day:'numeric',year:stamp.getFullYear()===new Date().getFullYear()?undefined:'numeric',hour:'2-digit',minute:'2-digit',hourCycle:'h23'}).format(stamp));
   date.dateTime=stamp.toISOString();date.title=stamp.toLocaleString(lang());
   const top=node('header','fb-by',nameplate(row.alias,row.mine),date);
   if(!row.parent||sort==='mine'){
     const badge=node('span','fb-topic',t(row.parent?'answer':row.topic));badge.dataset.topic=row.topic;
     top.append(badge);
   }
   if(row.hidden)top.append(node('span','fb-held',t('hidden')));
   return top;
 }
 function article(row,nested=false){
   const id=row.id,top=!row.parent,thread=threads.get(id),open=!!thread?.open;
   const card=node('article',nested?'fb-row fb-reply':'fb-row');
   card.dataset.note=id;
   if(row.reported){
     card.append(node('p','fb-muted',icon('flag'),t('flagged')));
     return card;
   }
   const text=attr(node('p','fb-body',row.text),'dir','auto');
   card.append(itemTitle(row),text);
   const actions=node('div','fb-actions');
   function action(name,fn,...label){
     const b=key(button('fb-'+name,fn,...label),name+'-'+id);
     b.disabled=locks.has(id);
     actions.append(b);return b;
   }
   if(top&&!row.hidden){
     if(row.mine){
       actions.append(node('span','fb-count',icon('support'),t('votes'),String(row.supports)));
     }else{
       const label=t(row.supported?'supported':'support');
       const vote=action('support',()=>user?support(row):guestHint(id),icon('support'),label,
           row.supports>0&&node('span','',String(row.supports)));
       mark(vote,row.supported);
     }
     const count=row.replies>0?row.replies===1?t('oneReply'):t('replies').replace('{n}',row.replies):t('reply');
     const b=action('discuss',()=>toggleThread(row),icon('reply'),open?t('collapse'):count);
     attr(b,'aria-expanded',open);
   }
   if(row.mine)action('minor',()=>confirm(row,'withdraw'),t('withdraw'));
   else if(user)action('minor',()=>confirm(row,'report'),t('report'));
   if(actions.childElementCount)card.append(actions);
   if(!user&&tip===id&&!open)card.append(node('div','fb-sign',t(mirror?'mirror':'loginRequired'),accountLink()));
   if(open&&!row.hidden){
     const section=node('section','fb-thread');
     attr(section,'aria-label',t('reply'));
     section.append(user?editor(row):node('div','fb-sign',t(mirror?'mirror':'loginRequired'),accountLink()));
     for(const reply of thread.items)section.append(article(reply,true));
     if(thread.failed)section.append(trouble(()=>getReplies(row,false)));
     else if(thread.loading)section.append(node('div','fb-note',t('loading')));
     else if(thread.next)section.append(button('fb-link',()=>getReplies(row,true),t('older')));
     card.append(section);
   }
   return card;
 }
 function trouble(retry){
   const el=attr(node('div','fb-trouble',t('notRead'),button('fb-link',retry,t('again'))),'role','alert');
   if(mirror){
     const a=node('a','fb-link',t('linkMain'));a.href=route();a.target='_top';el.append(a);
   }
   return el;
 }
 function renderList(){
   const rows=items.map(item=>article(item));
   if(publicMode)rows.push(node('div','fb-blank',window.AtlasFolio.picture('empty',148,114),node('h3','',t('preview')),accountLink()));
   else if(failed)rows.push(trouble(()=>load(failed==='more')));
   else if(loading)rows.push(node('p','fb-note',t('loading')));
   else if(!items.length){
     const plain=filter==='all'&&sort!=='mine';
     const empty=node('div','fb-blank',window.AtlasFolio.picture('empty',148,114),
       node('h3','',t(filter!=='all'?'noMatches':sort==='mine'?'noMine':'empty')));
     empty.append(plain?node('p','',t('first')):button('fb-link',()=>{sort='new';filter='all';reset()},t('showAll')));
     rows.push(empty);
   }else if(cursor)rows.push(key(button('fb-more',()=>load(true),t('more'),icon('down')),'more'));
   list.replaceChildren(...rows);
   attr(list,'aria-busy',loading);
 }
 function refreshList(){restoreFocus(renderList)}
 function paint(){
   restoreFocus(()=>{compose();toolbar();renderList()});
 }
 function confirm(row,action){
   if(confirmBox.open||locks.has(row.id))return;
   const remove=action==='withdraw';
   const cancel=button('fb-cancel',()=>confirmBox.close(),t('cancel'));
   cancel.autofocus=true;
   const ok=button('fb-destruct',()=>{confirmBox.close();change(row,action)},t(action));
   const title=node('h2','',t(remove?'withdrawQ':'reportQ'));title.id='fb-question';
   const desc=node('p','',t(remove?(row.parent?'withdrawReply':'withdrawNote'):'reportNote'));desc.id='fb-description';
   confirmBox.replaceChildren(title,desc,node('div','fb-buttons',cancel,ok));
   confirmBox.showModal();cancel.focus();
 }
 function setup(){
   if(confirmBox?.open)confirmBox.close();
   guideOpen=notes?.open||false;
   const heading=node('header','fb-heading',node('h1','',t('title')),node('p','',t('intro')));
   heading.firstChild.id='fb-title';
   composer=node('section','fb-compose');composer.id='fb-write';
   notes=node('details','fb-details',node('summary','',icon('privacy'),t('rules'),icon('down')),
     ...['rule1','rule2','rule3'].map(k=>node('p','',t(k))));
   notes.id='feedback-notes';notes.open=guideOpen;
   panel=node('aside','fb-panel',composer,notes);
   sortBar=node('div','fb-toolbar');list=node('div','fb-list');
   feed=attr(node('section','fb-feed',sortBar,list),'aria-label',t('choose'));
   live=attr(attr(node('div','fb-status'),'role','status'),'aria-live','polite');
   confirmBox=attr(attr(node('dialog','fb-confirm'),'aria-labelledby','fb-question'),'aria-describedby','fb-description');
   confirmBox.id='fb-confirm';
   root.replaceChildren(heading,live,node('div','fb-grid',panel,feed),confirmBox);
   announce(notice,error);paint();window.AtlasFolio.heading(root);
 }
 function accept(next){
   if((next?.tag||null)===(user?.tag||null))return false;
   const changed=!!user||done;
   user=next||null;
   threads.clear();drafts.clear();tip='';
   if(changed){items=[];cursor=null;total=0;if(!user)sort='new'}
   return changed;
 }
 async function load(more=false){
   if(publicMode){loading=false;done=true;paint();return}
   const request=++requestId,after=more?cursor:null;
   loading=true;failed='';paint();
   try{
     const result=await api({topic:filter,sort,after});
     if(request!==requestId)return;
     if(accept(result.user)&&more)return load();
     if(!more){
       items=[];tip='';
       for(const [id,thread] of threads){
         const note=result.items.find(v=>v.id===id);
         if(!note||note.hidden||note.reported){threads.delete(id);continue}
         if(thread.open&&note.replies!==thread.total)thread.stale=true;
       }
     }
     const existing=new Set(items.map(v=>v.id));
     items.push(...result.items.filter(r=>!existing.has(r.id)));
     total=result.total;cursor=result.next;done=true;
     loading=false;paint();
     for(const row of items){
       const thread=threads.get(row.id);
       if(thread?.open&&thread.stale)getReplies(row);
     }
   }catch(ex){
     if(request!==requestId)return;
     if(ex.status===401&&sort==='mine'){accept(null);sort='new';return load()}
     loading=false;failed=more?'more':'initial';paint();
   }
 }
 function toggleThread(row){
   tip='';
   const entry=threads.get(row.id);
   if(entry?.open){entry.open=false;refreshList();return}
   if(entry){entry.open=true;refreshList()}
   else threads.set(row.id,{open:true,items:[],total:0});
   if(row.replies||entry?.items.length)getReplies(row);
   else{
     refreshList();
     if(user)root.querySelector('[data-fb-key="draft-'+row.id+'"]')?.focus();
   }
 }
 async function getReplies(row,more=false){
   const thread=threads.get(row.id);
   if(!thread)return;
   const stamp=Symbol();
   Object.assign(thread,{stamp,loading:true,failed:false,stale:false});
   refreshList();
   try{
     const response=await api({parent:row.id,after:more?thread.next:null});
     if(thread.stamp!==stamp||threads.get(row.id)!==thread)return;
     if(accept(response.user))return load();
     const seen=new Set(more?thread.items.map(v=>v.id):[]);
     thread.items=[...(more?thread.items:[]),...response.items.filter(r=>!seen.has(r.id))];
     thread.next=response.next;thread.total=response.total;
     const item=items.find(v=>v.id===row.id);if(item)item.replies=response.total;
   }catch{if(thread.stamp===stamp)thread.failed=true}
   if(thread.stamp===stamp){thread.loading=false;refreshList()}
 }
 function showStatus(){
   if(!here())return;
   const bounds=live.getBoundingClientRect();
   if(bounds.top<70||bounds.bottom>innerHeight-86)live.scrollIntoView({block:'center',behavior:'instant'});
 }
 async function publish(parent){
   const id=parent?.id||0,d=draft(id);
   if(postBusy||!user||d.busy||!d.text.trim())return;
   const tag=user.tag;
   postBusy=true;d.busy=true;d.error='';
   d.nonce=d.nonce||crypto.randomUUID();
   announce('');paint();
   try{
     const result=await api({},{action:'publish',topic:parent?.topic||kind,parent:id||null,
       text:d.text,nonce:d.nonce,public:true});
     if(!result?.id)throw Error('feedback');
     drafts.delete(id);
     if(user?.tag!==tag)return;
     announce(id?'sentReply':'sent');
     if(id){
       if(threads.has(id))await getReplies(parent);
     }else{
       if(filter!==kind)filter='all';
       sort='new';threads.clear();cursor=null;items=[];await load();
       showStatus();
     }
   }catch(ex){
     d.error=messageFor(ex);
     if(ex.status===401||ex.status===403)announce('session',true);
   }finally{
     postBusy=false;d.busy=false;paint();
   }
 }
 async function support(row){
   if(locks.has(row.id)||!user)return;
   locks.add(row.id);announce('');refreshList();
   try{
     const response=await api({},{action:'support',id:row.id,on:!row.supported});
     if(response.id!==row.id)throw Error('feedback');
     const current=items.find(x=>x.id===row.id);
     if(current){current.supports=response.supports;current.supported=response.supported}
   }catch(ex){announce(messageFor(ex),true);showStatus()}
   finally{locks.delete(row.id);refreshList()}
 }
 async function change(row,action){
   if(locks.has(row.id)||!user)return;
   locks.add(row.id);announce('');refreshList();
   try{
     const response=await api({},{action,id:row.id});
     if(response.id!==row.id)throw Error('feedback');
     if(action==='report'){
       row.reported=true;row.text='';threads.delete(row.id);
     }else{
       threads.delete(row.id);
       items=items.filter(v=>v.id!==row.id);
       const parent=items.find(v=>v.id===row.parent);
       if(parent&&threads.has(parent.id)){
         const thread=threads.get(parent.id);
         thread.items=thread.items.filter(v=>v.id!==row.id);
         await getReplies(parent);
       }else if(!items.length||sort==='mine')await load();
     }
     announce(action==='report'?'flagged':'gone');
   }catch(ex){announce(messageFor(ex),true);showStatus()}
   finally{locks.delete(row.id);refreshList()}
 }
 function mount(){
   if(!mounted||locale!==lang()){
     locale=lang();mounted=true;setup();
   }
   if(!loading&&!postBusy)load();
 }
 document.addEventListener('atlas:translated',()=>{
   if(here()&&mounted&&locale!==lang()){locale=lang();restoreFocus(setup)}
 });
 window.addEventListener('online',()=>{if(here()&&mounted&&failed&&!loading)load()});
 document.addEventListener('visibilitychange',()=>{
   if(!document.hidden&&here()&&mounted&&hosted&&!loading&&!postBusy&&!confirmBox.open&&!cursor&&items.length<=12)
     load();
 });
 window.AtlasFeedback={mount};
})();
