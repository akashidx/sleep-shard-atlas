(() => {
 'use strict';
 const $=id=>document.getElementById(id), el=id=>$('lb-'+id), engine=window.AtlasEval;
 const mons=new Map(AtlasDex.map(p=>[String(p.id),p])), names=new Map(engine.natures.map(n=>[n.id,n.name]));
 const skills=new Map(engine.subskills.map(n=>[n.id,n.name]));
 const nav=[...$('lab-nav').querySelectorAll('a')];
 const blocks=nav.map(a=>$(a.hash.slice(1)));
 let frame=0;
 function follow(){
   frame=0;
   if($('lab').hidden)return;
   const active=scrollY+innerHeight>=document.documentElement.scrollHeight-3?2:blocks.reduce((best,b,i)=>b.getBoundingClientRect().top<=Math.min(innerHeight*.36,205)?i:best,0);
   nav.forEach((a,i)=>i===active?a.setAttribute('aria-current','location'):a.removeAttribute('aria-current'));
 }
 const rerun=()=>{if(!frame)frame=requestAnimationFrame(follow)};
 addEventListener('scroll',rerun,{passive:true});addEventListener('resize',rerun);rerun();
 window.visitRating=(id,config,uid)=>{
   if(!mons.has(String(id)))return;
   window.openRating(String(id),config,uid);
   nav[0].click();
 };
 const key='sleep-atlas.helpers.v1', picked=new Set(), cache=new Map();
 let items=[], limit=24, align=true;
 const unique=()=>window.crypto?.randomUUID?.()||Date.now().toString(36)+Math.random().toString(36).slice(2);
 const fmt=(n,d=0)=>Number.isFinite(n)?n.toLocaleString('zh-CN',{maximumFractionDigits:d}):'—';
 function make(tag,txt,cls){
   const n=document.createElement(tag);
   if(txt!=null)n.textContent=txt;
   if(cls)n.className=cls;
   return n;
 }
 function action(txt,run,cls){
   const b=make('button',txt,cls);b.type='button';b.onclick=run;return b;
 }
 engine.methodology.forEach(note=>el('method').append(make('p',note)));
 function message(text,undo){
   const msg=el('feedback');msg.hidden=!text;
   msg.replaceChildren(text);
   if(undo)msg.append(action('撤销',undo));
 }
 function sanitize(raw){
   if(!Array.isArray(raw))throw Error();
   const used=new Set();
   return raw.map(r=>{
     const id=String(r.id),p=mons.get(id);
     if(!p||!r.config||typeof r.config!=='object'||Array.isArray(r.config))throw Error();
     const name=typeof r.name==='string'?r.name.trim().slice(0,32):'';
     const uid=typeof r.uid==='string'&&/^[a-z0-9-]{6,64}$/i.test(r.uid)?r.uid:unique();
     if(used.has(uid))throw Error();
     used.add(uid);
     return {id,name:name||p.name,config:engine.normalize(p,r.config),uid};
   });
 }
 try{items=sanitize(JSON.parse(localStorage.getItem(key)||'[]'))}catch{message('读取盒子失败，请先检查浏览器的存储设置。')}
 function save(list){
   try{localStorage.setItem(key,JSON.stringify(list))}catch{
     message('保存失败。请检查浏览器的存储权限和剩余空间。');return false;
   }
   items=list;
   message('');render();
   document.dispatchEvent(new Event('atlas:box'));
   return true;
 }
 window.getAtlasHelpers=()=>JSON.parse(JSON.stringify(items));
 window.saveAtlasHelper=(id,c,uid)=>{
   const p=mons.get(String(id));if(!p)return;
   const old=items.find(t=>t.uid===uid&&t.id===String(id));
   const row={id:String(id),uid:old?.uid||unique(),name:old?.name||p.name,config:engine.normalize(p,c)};
   if(!save([row,...items.filter(t=>t.uid!==row.uid)]))return;
   return row.uid;
 };
 addEventListener('storage',e=>{
   if(e.key!==key&&e.key!==null)return;
   try{items=sanitize(JSON.parse(localStorage.getItem(key)||'[]'))}catch{return}
   window.detachRating?.();
   message('盒子已和另一个窗口同步。');render();document.dispatchEvent(new Event('atlas:box'));
 });
 function result(item,config=item.config){
   const ckey=item.id+JSON.stringify(config);
   if(!cache.has(ckey)){
     if(cache.size>1800)cache.clear();
     cache.set(ckey,engine.percentile(mons.get(item.id),config));
   }
   return cache.get(ckey);
 }
 function photo(id){
   const n=make('img');n.alt='';n.width=n.height=52;n.src=AtlasArt.pokemon[id];return n;
 }
 function compare(){
   const dest=el('comparison'),sel=items.filter(x=>picked.has(x.uid));
   dest.hidden=!sel.length;el('clear').hidden=!sel.length;
   if(!sel.length)return;
   const head=make('div',null,'lb-between'),label=make('label'),toggle=make('input');
   toggle.type='checkbox';toggle.checked=align;toggle.onchange=()=>{align=toggle.checked;compare()};
   const current=window.getRating?.();
   label.append(toggle,'统一为评级页的等级与环境');
   head.append(make('strong','个体对比 · '+sel.length+'/4'),label);dest.replaceChildren(head);
   const rows=sel.map(h=>{
     const cfg={...h.config};
     if(align&&current)for(const k of ['level','favorite','bonus','camp','sleepHours','checkHours','energy','hb','goldLocks'])cfg[k]=current.config[k];
     return {h,cfg,v:result(h,cfg)};
   });
   const wrap=make('div',null,'lb-scroll'),tbl=make('table'),tr=tbl.insertRow();
   tr.append(make('th','每日表现'));
   for(const {h,cfg} of rows){
     const cell=make('th'),button=action(h.name,()=>window.visitRating(h.id,h.config,h.uid));
     cell.append(photo(h.id),button,make('small','Lv.'+cfg.level));tr.append(cell);
   }
   for(const [text,k,d] of [['同种百分位','percentile',1],['综合能量','total',0],['树果能量','berryEnergy',0],['食材数量','foodCount',1],['技能触发','skills',2],['帮忙次数','helps',1]]){
     const r=tbl.insertRow();r.append(make('th',text));
     const vals=rows.map(a=>a.v.valid?a.v[k]:null),best=Math.max(...vals);
     vals.forEach(v=>{
       const td=r.insertCell();td.textContent=fmt(v,d)+(k==='percentile'&&v!=null?'%':'');
       if(v!=null&&v===best&&vals.some(x=>x!=null&&x<best))td.className='lb-best';
     });
   }
   const n=tbl.insertRow();n.append(make('th','性格'));
   for(const {cfg} of rows)n.insertCell().textContent=names.get(cfg.nature)||'—';
   wrap.append(tbl);dest.append(wrap,make('p',align?'保留各自的性格、副技能、食材与主技能等级。切换评级参数后自动重算，不改动存档。':'使用每只伙伴保存时的等级和环境。'));
 }
 function card(h){
   const p=mons.get(h.id),v=result(h),c=h.config,article=make('article',null,'lb-card');
   const header=make('div',null,'lb-head'),body=make('div'),grade=make('b',v.grade);
   body.append(make('strong',h.name),make('small',(h.name===p.name?'':p.name+' · ')+'Lv.'+c.level+' · '+(names.get(c.nature)||'中性')));
   header.append(photo(h.id),body,grade);
   const desc=make('p',c.subskills.map(id=>skills.get(id)).filter(Boolean).join(' · ')||'未选择副技能');
   const detail=make('div',v.valid?'同种 '+fmt(v.percentile,1)+'%　·　日能量 '+fmt(v.total):v.reason,'lb-stat');
   const row=make('div',null,'lb-row');
   const check=action(picked.has(h.uid)?'已对比':'对比',()=>{
     if(picked.has(h.uid))picked.delete(h.uid);
     else if(picked.size<4)picked.add(h.uid);
     else{message('一次可对比 4 只伙伴，请先取消一只。');return}
     message('');check.setAttribute('aria-pressed',String(picked.has(h.uid)));check.textContent=picked.has(h.uid)?'已对比':'对比';compare();
     if(picked.size>=2)el('comparison').scrollIntoView({block:'nearest'});
   });
   check.setAttribute('aria-pressed',String(picked.has(h.uid)));
   row.append(action('查看评级',()=>window.visitRating(h.id,h.config,h.uid),'lb-see'),check,action('改名',()=>{
     const input=make('input');input.value=h.name;input.maxLength=32;input.setAttribute('aria-label','昵称');
     const form=make('form'),submit=make('button','保存');submit.type='submit';
     form.onsubmit=event=>{event.preventDefault();save(items.map(t=>t===h?{...t,name:input.value.trim()||p.name}:t))};
     form.append(input,submit,action('取消',render));row.replaceWith(form);input.focus();input.select();
   }),action('移除',()=>{
     const before=items;
     if(save(items.filter(t=>t!==h))){
       window.detachRating?.(h.uid);
       message('已移除「'+h.name+'」。',()=>save(before));
     }
   }));
   article.append(header,desc,detail,row);return article;
 }
 function render(){
   const grid=el('grid');grid.replaceChildren();
   el('count').textContent=items.length;el('controls').hidden=!items.length;el('export').disabled=!items.length;
   for(const k of picked)if(!items.some(t=>t.uid===k))picked.delete(k);
   const q=el('query').value.trim().toLowerCase(),order=el('order').value;
   const shown=items.filter(t=>(t.name+mons.get(t.id).name+mons.get(t.id).english).toLowerCase().includes(q));
   if(order!=='recent')shown.sort((a,b)=>result(b)[order]-result(a)[order]);
   for(const t of shown.slice(0,limit))grid.append(card(t));
   el('more').hidden=shown.length<=limit;
   if(!shown.length){
     const blank=make('div',null,'lb-empty');
     if(items.length)blank.append('没有找到这只伙伴。',action('清除搜索',()=>{el('query').value='';render()}));
     else blank.append(photo('133'),make('strong','还没有保存的伙伴'),make('p','在评级里将同种的不同个体分别存入盒子，选中最多 4 只一起比较。'),action('去评第一只',()=>nav[0].click()));
     grid.append(blank);
   }
   compare();rerun();
 }
 el('save').onclick=()=>{
   const x=getRating();el('query').value='';el('order').value='recent';
   const uid=saveAtlasHelper(x.id,x.config);
   if(uid)message('已作为新个体存入盒子。',()=>save(items.filter(t=>t.uid!==uid)));
 };
 el('query').oninput=el('order').onchange=()=>{limit=24;render()};
 el('clear').onclick=()=>{picked.clear();render()};
 el('more').onclick=()=>{limit+=24;render()};
 el('rank').onclick=()=>{
   $('sr-reset').click();$('sr-mode').value='box';$('sr-mode').dispatchEvent(new Event('change',{bubbles:true}));
 };
 el('export').onclick=()=>{
   const a=make('a'),url=URL.createObjectURL(new Blob([JSON.stringify({version:1,helpers:items},null,2)],{type:'application/json'}));
   a.href=url;a.download='眠岛伙伴-'+new Date().toISOString().slice(0,10)+'.json';a.click();setTimeout(()=>URL.revokeObjectURL(url),30000);
 };
 el('import').onclick=()=>el('file').click();
 el('file').onchange=async event=>{
   const f=event.target.files[0];event.target.value='';if(!f)return;
   try{
     if(f.size>6*1024*1024)throw Error();
     const data=JSON.parse(await f.text());if(data.version!==1)throw Error();
     const records=sanitize(data.helpers),before=items,known=new Map(items.map(h=>[h.uid,h])),extras=[];
     for(const record of records){
       const existing=known.get(record.uid);
       if(existing&&existing.id===record.id&&existing.name===record.name&&JSON.stringify(existing.config)===JSON.stringify(record.config))continue;
       if(existing)record.uid=unique();
       extras.push(record);
     }
     if(!extras.length){message('没有需要新增的个体。');return}
     el('query').value='';
     if(save([...extras,...items]))message('已导入 '+extras.length+' 只伙伴，原有记录已保留。',()=>{window.detachRating?.();save(before)});
   }catch{message('无法导入。请选择从眠岛手记导出的盒子 JSON 文件。')}
 };
 document.addEventListener('atlas:rating',compare);
 render();
})();
