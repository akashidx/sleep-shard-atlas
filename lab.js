(() => {
 'use strict';
 const $=id=>document.getElementById(id), el=id=>$('lb-'+id), engine=window.AtlasEval;
 const mons=new Map(AtlasDex.map(p=>[String(p.id),p])), names=new Map(engine.natures.map(n=>[n.id,n.name]));
 const skills=new Map(engine.subskills.map(n=>[n.id,n.name]));
 // Coverage describes the saved slots of a helper, not an estimate of yield.
 // The index never consumes nicknames, account data or helper IDs.
 const bands=[1,25,30,50,60,70,80];
 const tags={helperBonus:'帮手奖励',fruitS:'树果数量S',ingM:'食材概率提升M',skillM:'技能概率提升M',
   mono:'三槽同食材',next:'升级可采新食材',near:'距食材槽解锁 1–5 级',missing:'已解锁副技能待填写'};
 function ingredients(p,c){
   const first=new Map();
   engine.foodLevels.forEach((lv,i)=>{
     const id=p.ingredients[lv]?.[c.slots[i]]?.[0];
     if(id&&!first.has(id))first.set(id,lv);
   });
   return first;
 }
 function traits(p,c){
   const keys=['role:'+p.specialty,'berry:'+p.type,'level:'+bands.filter(n=>n<=c.level).at(-1)];
   if(c.shiny)keys.push('shiny');
   const active=c.subskills.filter((_,i)=>engine.levels[i]<=c.level);
   for(const id of active)if(id&&Object.hasOwn(tags,id))keys.push('tag:'+id);
   if(active.includes(''))keys.push('tag:missing');
   const foods=ingredients(p,c);
   for(const [id,lv] of foods)keys.push((lv<=c.level?'food:':'later:')+id);
   if(foods.size===1)keys.push('tag:mono');
   if([...foods.values()].some(lv=>lv>c.level))keys.push('tag:next');
   if(engine.foodLevels.some(lv=>lv>c.level&&lv<=c.level+5))keys.push('tag:near');
   return keys;
 }
 function analyzeBox(rows){
   let total=0,levels=0,food=0,berry=0;
   const counts=new Map(),forms=new Set();
   for(const {id,config} of rows){
     const p=mons.get(String(id));
     if(!p)continue;
     total++;levels+=config.level;forms.add(p.id);
     for(const key of traits(p,config)){
       if(!counts.has(key)){
         if(key.startsWith('food:'))food++;
         if(key.startsWith('berry:'))berry++;
       }
       counts.set(key,(counts.get(key)||0)+1);
     }
   }
   return {total,average:total?levels/total:0,forms:forms.size,food,berry,counts};
 }
 function sources(kind,value){
   const rows=[];
   for(const p of mons.values()){
     const level=kind==='berry'?p.type===value?1:0:
       engine.foodLevels.find(lv=>p.ingredients[lv]?.some(([id])=>id===Number(value)));
     if(level)rows.push({id:p.id,level});
   }
   return rows.sort((a,b)=>a.level-b.level);
 }
 const boostByNature=new Map(engine.natures.map(n=>[n.id,n.up||'neutral']));
 function fits(p,c,filters){
   const {berry,food,boost,band,pattern,unlocked,required}=filters;
   if(berry&&p.type!==berry||boost&&boostByNature.get(c.nature)!==boost)return false;
   if(band){
     const [low,high]=band.split('-').map(Number);
     if(c.level<low||c.level>high)return false;
   }
   if(food){
     const first=ingredients(p,c).get(Number(food));
     if(first==null||unlocked&&first>c.level)return false;
   }
   if(pattern){
     // The rating page assigns letters across all possible foods. In
     // particular the unused second option must not turn AAC into AAB.
     const kinds=engine.foodLevels.map((lv,i)=>p.ingredients[lv]?.[c.slots[i]]?.[0]);
     if(kinds.includes(undefined))return false;
     const letters=[...new Set(engine.foodLevels.flatMap(lv=>(p.ingredients[lv]||[]).map(x=>x[0])))];
     const code=kinds.map(k=>String.fromCharCode(65+letters.indexOf(k))).join('');
     if(code!==pattern)return false;
   }
   return required.every(id=>c.subskills.some((skill,i)=>id===skill&&(!unlocked||engine.levels[i]<=c.level)));
 }
 if(typeof document==='undefined'&&typeof module!=='undefined'){
   module.exports={traits,analyzeBox,sources,fits};return;
 }
 const nav=[...$('lab-nav').querySelectorAll('a')];
 const rerun=()=>{};
 window.visitRating=(id,config,uid)=>{
   if(!mons.has(String(id)))return;
   window.openRating(String(id),config,uid);
   nav[0].click();
   // A WebKit modal can keep its focus trap until the next layout.
   requestAnimationFrame(()=>{
     if(!$('rating').hidden&&!document.querySelector('dialog[open]'))
       $('rating').querySelector('.rt-form')?.focus({preventScroll:true});
   });
 };
 const key='sleep-atlas.helpers.v1', picked=new Set(), cache=new Map();
 let items=[], limit=24, align=true;
 const unique=()=>window.crypto?.randomUUID?.()||Date.now().toString(36)+Math.random().toString(36).slice(2);
 // A helper edited independently on both devices gets a separate stable id.
 function alternate(uid,signature){
   let h=2166136261;
   for(let i=0;i<signature.length;i++)h=Math.imul(h^signature.charCodeAt(i),16777619);
   return uid.slice(0,52)+'-'+(h>>>0).toString(36);
 }
 window.AtlasAlternateHelperId=alternate;
 function additions(previous,updates){
   const known=new Map(previous.map(row=>[row.uid,row])),add=[];
   const signature=row=>JSON.stringify([row.id,row.name,row.config]);
   for(const row of updates){
     let uid=row.uid;
     const existing=known.get(uid);
     if(existing){
       const incoming=signature(row);
       if(signature(existing)===incoming)continue;
       uid=alternate(uid,incoming);
       if(known.has(uid)){
         if(signature(known.get(uid))===incoming)continue;
         throw Error('conflict');
       }
     }
     const saved=uid===row.uid?row:{...row,uid};
     add.push(saved);known.set(uid,saved);
   }
   return add;
 }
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
 window.AtlasReadHelpers=sanitize;
 const recoveryKey=key+':recovery';
 let snapshot,damaged='',rescue='',blocked=false;
 function recovery(){
   const panel=el('rescue');
   panel.hidden=!rescue&&!damaged&&!blocked;
   panel.firstElementChild.textContent=blocked?'无法读取本机存储，暂时无法保存。':
     damaged?'原存档部分损坏，已读取可恢复的伙伴。下次保存前会保留原文件。':'已在本机保留损坏前的原始文件。';
   el('original').hidden=!rescue&&!damaged;
 }
 el('original').onclick=()=>{
   const link=make('a'),url=URL.createObjectURL(new Blob([damaged||rescue],{type:'application/json'}));
   link.href=url;link.download=(window.AtlasLocale?.filename?.('眠岛伙伴-原始存档')||'眠岛伙伴-原始存档')+'.json';link.click();setTimeout(()=>URL.revokeObjectURL(url),30000);
 };
 function read(){
   let raw;
   try{raw=localStorage.getItem(key);rescue=localStorage.getItem(recoveryKey)||''}
   catch{blocked=true;recovery();return}
   snapshot=raw;damaged='';blocked=false;
   try{items=sanitize(raw==null?[]:JSON.parse(raw))}
   catch{
     damaged=raw||' ';items=[];
     const seen=new Set();
     try{
       const rows=JSON.parse(raw);
       if(Array.isArray(rows))for(const v of rows){
         try{
           const [one]=sanitize([v]);
           if(seen.has(one.uid))one.uid=unique();
           items.push(one);seen.add(one.uid);
         }catch{}
       }
     }catch{}
   }
   recovery();
 }
 const account=window.AtlasAccount;
 if(!account?.remote)read();
 function save(list,consent=false){
   if(account?.remote){
     if(!account.save(list,consent))return false;
   }else try{
     if(blocked||localStorage.getItem(key)!==snapshot){
       message('本机存档不可用或已在另一窗口更改，请刷新核对后再保存。');return false;
     }
     if(damaged){
       const prior=localStorage.getItem(recoveryKey);
       if(prior&&prior!==damaged){message('已有其他恢复文件，请先下载并核对原始存档。');return false}
       localStorage.setItem(recoveryKey,damaged);rescue=damaged;
     }
     const data=JSON.stringify(list);
     localStorage.setItem(key,data);snapshot=data;damaged='';recovery();
   }catch{
     message('保存失败。请检查浏览器的存储权限和剩余空间。');return false;
   }
   items=list;
   message('');render();
   document.dispatchEvent(new Event('atlas:box'));
   return true;
 }
 window.getAtlasHelpers=()=>JSON.parse(JSON.stringify(items));
 window.atlasBoxAvailable=()=>account?.remote?account.available:!blocked&&!damaged;
 window.atlasBoxNotice=()=>account?.reading?'正在读取盒子…':window.atlasBoxAvailable()?'':'读取失败，请重新尝试。';
 window.saveAtlasHelper=(id,c,uid,nickname)=>{
   const p=mons.get(String(id));if(!p)return;
   const old=items.find(t=>t.uid===uid&&t.id===String(id));
   const row={id:String(id),uid:old?.uid||unique(),name:old?.name||String(nickname||p.name).slice(0,30),config:engine.normalize(p,c)};
   if(!save([row,...items.filter(t=>t.uid!==row.uid)]))return;
   return row.uid;
 };
 addEventListener('storage',e=>{
   if(account?.remote||(e.key!==key&&e.key!==null))return;
   read();
   window.detachRating?.();
   message('盒子已和另一个窗口同步。');render();document.dispatchEvent(new Event('atlas:box'));
 });
 function result(item,config=item.config){
   config={...config,hours:24,newYearSkills:!!window.AtlasProductionEvent?.skills};
   const ckey=item.id+JSON.stringify(config);
   if(!cache.has(ckey)){
     if(cache.size>1800)cache.clear();
     cache.set(ckey,engine.percentile(mons.get(item.id),config));
   }
   return cache.get(ckey);
 }
 function photo(id){
   const n=make('img');n.alt='';n.width=n.height=52;n.loading='lazy';n.decoding='async';n.src=AtlasArt.pokemon[id];return n;
 }
 function compare(){
   const dest=el('comparison'),sel=items.filter(x=>picked.has(x.uid));
   dest.hidden=!sel.length;el('clear').hidden=!sel.length;
   if(!sel.length){dest.replaceChildren();return}
   const head=make('div',null,'lb-between'),label=make('label'),toggle=make('input');
   toggle.type='checkbox';toggle.checked=align;toggle.onchange=()=>{align=toggle.checked;compare()};
   const current=window.getRating?.();
   label.append(toggle,'统一为评级页的等级与环境');
   head.append(make('strong','个体对比 · '+sel.length+'/4'),label);dest.replaceChildren(head);
   const rows=sel.map(h=>{
     const cfg={...h.config};
     if(align&&current)for(const k of ['level','favorite','bonus','camp','sleepHours','checkHours','energy','hb','goldLocks','map','exFood','exBerry','exChance','instant','favTypes','skillBoost','pityMode','judge'])cfg[k]=current.config[k];
     return {h,cfg,v:result(h,cfg)};
   });
   const wrap=make('div',null,'lb-scroll'),tbl=make('table'),tr=tbl.insertRow();
   tr.append(make('th','每日表现'));
   for(const {h,cfg} of rows){
     const cell=make('th'),button=action(h.name,()=>window.visitRating(h.id,h.config,h.uid));
     if(h.name!==mons.get(h.id).name)button.dataset.noTranslate='';
     cell.append(photo(h.id),button,make('small','Lv.'+cfg.level));tr.append(cell);
   }
   for(const [text,k,d] of [['同种百分位','percentile',1],['综合能量','total',0],['技能率 %','skillRate',2],['食材能量','foodEnergy',0],['食材率 %','foodRate',2],['树果能量','berryEnergy',0],['食材数量','foodCount',1],['技能触发','skills',2],['帮忙次数','helps',1]]){
     const r=tbl.insertRow();r.append(make('th',text));
     const vals=rows.map(a=>a.v.valid?a.v[k]:null),best=Math.max(...vals);
     const sameAxis=k!=='percentile'||rows.every(a=>a.v.metricKey===rows[0].v.metricKey);
     vals.forEach((v,i)=>{
       const td=r.insertCell(),res=rows[i].v;
       td.textContent=fmt(v,d);
       if(k==='percentile'&&res.valid){
         td.textContent=v==null?'并列':fmt(v,d)+'%';
         td.append(make('small',res.metricLabel));
       }
       if(sameAxis&&v!=null&&v===best&&vals.some(x=>x!=null&&x<best))td.className='lb-best';
     });
   }
   const n=tbl.insertRow();n.append(make('th','性格'));
   for(const {cfg} of rows)n.insertCell().textContent=names.get(cfg.nature)||'—';
   wrap.append(tbl);dest.append(wrap,make('p',align?'保留各自的性格、副技能、食材与主技能等级。切换评级参数后自动重算，不改动存档。':'使用每只伙伴保存时的等级和环境。'));
 }
 // The ordinary box search is always the base population. An analysis
 // drill-down temporarily narrows the card list without changing the search.
 const panel=make('section');
 panel.id='lb-analysis';panel.hidden=true;el('filters').after(panel);
 const berryOrder=['','一般','火','水','电','草','冰','格斗','毒','地面','飞行','超能力','虫','岩石','幽灵','龙','恶','钢','妖精'];
 const berryNames=new Map(AtlasDex.map(p=>[p.type,p.fruit]));
 const foods=window.KitchenData.foods;
 const refine=make('div',null,'lb-refine'),more=make('div'),criteria=make('div'),choices=make('div');
 const required=new Set(),fields={};
 refine.id='lb-refine';refine.hidden=true;
 const toggle=action(null,()=>{
   refine.hidden=!refine.hidden;
   toggle.setAttribute('aria-expanded',String(!refine.hidden));
 });
 const counter=make('span');
 toggle.append(make('span','组合筛选'),counter);
 toggle.id='lb-combine';toggle.setAttribute('aria-controls',refine.id);toggle.setAttribute('aria-expanded','false');
 el('matched').before(toggle);el('matched').setAttribute('role','status');
 const chips=make('div',null,'lb-chips');
 el('filters').append(chips,refine);
 function updateFilters(){limit=24;render()}
 function field(id,label,list){
   const entry=make('label'),control=make('select');
   control.id='lb-by-'+id;control.onchange=updateFilters;
   for(const [key,text] of list){
     const option=make('option',text);option.value=key;option.dataset.source=text;control.append(option);
   }
   entry.append(make('span',label),control);fields[id]=control;
   criteria.append(entry);
 }
 field('band','等级范围',[['','不限等级'],...['1-9','10-24','25-29','30-49','50-59','60-69','70-79','80-100'].map(b=>[b,'Lv.'+b.replace('-','–')])]);
 field('berry','采集树果',[['','不限树果'],...berryNames]);
 field('food','采集食材',[['','不限食材'],...Object.entries(foods)]);
 field('boost','性格加成',[['','不限性格'],['H','帮忙速度'],['F','食材发现率'],['S','技能概率'],['V','活力回复'],['E','经验获取'],['neutral','无修正']]);
 field('pattern','三槽组合',[['','不限组合'],...['AAA','AAB','AAC','ABA','ABB','ABC'].map(k=>[k,k])]);
 field('scope','食材与副技能',[['active','仅已解锁'],['all','含未解锁']]);
 criteria.className='lb-criteria';choices.className='lb-skill-choices';
 choices.setAttribute('role','group');choices.setAttribute('aria-label','副技能');
 const buttons=new Map();
 for(const {id,name} of engine.subskills){
   if(!id)continue;
   const pick=action(name,()=>{
     if(!required.delete(id))required.add(id);
     updateFilters();
   });
   pick.dataset.skill=id;buttons.set(id,pick);choices.append(pick);
 }
 more.append(make('b','同时具备以下副技能'),make('span','三槽组合始终按全部食材槽判断。'));
 const done=action(null,()=>{
   toggle.click();jump(toggle);
 });
 done.id='lb-results';done.append(make('span','查看筛选结果'),make('b'));
 refine.append(criteria,more,choices,done);
 function clearCriteria(){
   required.clear();for(const select of Object.values(fields))select.selectedIndex=0;
 }
 function readCriteria(){
   const selection={required:[...required],unlocked:fields.scope.value==='active'};
   const tokens=[];
   for(const [key,select] of Object.entries(fields)){
     if(key!=='scope')selection[key]=select.value;
     if(select.selectedIndex>0)tokens.push([select.selectedOptions[0].dataset.source,()=>{select.selectedIndex=0}]);
   }
   for(const [id,button] of buttons)button.setAttribute('aria-pressed',String(required.has(id)));
   for(const id of required)tokens.push([skills.get(id),()=>required.delete(id)]);
   counter.textContent=tokens.length?String(tokens.length):'';
   chips.replaceChildren();
   for(const [name,remove] of tokens){
     const chip=action(null,()=>{
       remove();updateFilters();
       (chips.querySelector('button')||toggle).focus({preventScroll:true});
     });
     chip.append(make('span',name));
     const mark=make('span','×');mark.setAttribute('aria-hidden','true');
     chip.append(mark);chip.setAttribute('aria-label','移除筛选'+' · '+name);
     chips.append(chip);
   }
   return tokens.length?selection:null;
 }
 const views={overview:'练度与专长',berry:'树果覆盖',food:'食材覆盖',tags:'自动标签'};
 let analysisOpen=false,analysisView='overview',facet=null,island='',gaps=false;
 function jump(node){
   node.focus({preventScroll:true});
   node.scrollIntoView({block:'start',behavior:'instant'});
 }
 function openFacet(key,label){
   facet={key,label};limit=24;render();
   jump(el('back-analysis'));
 }
 function backToAnalysis(){
   facet=null;analysisOpen=true;limit=24;render();
   jump(el('toggle-analysis')||el('query'));
 }
 function picture(src){
   const image=make('img');image.src=src;image.alt='';image.loading='lazy';image.decoding='async';
   image.width=image.height=32;return image;
 }
 function chart(parent,stats,title,rows){
   const group=make('div',null,'lb-chart');
   group.append(make('h4',title));
   for(const [key,label] of rows){
     const n=stats.counts.get(key)||0;
     const b=action(null,()=>openFacet(key,label),'lb-bar');
     b.disabled=!n;b.dataset.trait=key;
     const fill=make('span',null,'lb-fill');fill.setAttribute('aria-hidden','true');
     fill.style.setProperty('--share',100*n/stats.total+'%');
     b.append(make('span',label),fill,make('b',fmt(n)));group.append(b);
   }
   parent.append(group);
 }
 function sourceList(output,kind,id,name){
   const rows=sources(kind,id);
   const header=make('div',null,'lb-between'),title=make('h4',name),body=make('div',null,'lb-providers');
   const trigger=output.parentElement.querySelector('[data-gap="'+kind+':'+id+'"]');
   const close=action('收起来源',()=>{output.replaceChildren();trigger.focus()});
   header.append(title,close);
   output.replaceChildren(header,make('p',kind==='berry'?'图鉴中采集这种树果的宝可梦。':'图鉴中可采集这种食材的宝可梦及最早可选等级。'),body);
   let offset=0;
   function more(){
     const start=offset;
     for(const r of rows.slice(offset,offset+8)){
       const b=action(null,()=>window.openAtlasDex(r.id));b.setAttribute('aria-haspopup','dialog');
       b.append(photo(r.id),make('span',mons.get(r.id).name));
       if(kind==='food')b.append(make('small','Lv.'+r.level));
       body.append(b);offset++;
     }
     show.hidden=offset>=rows.length;
     if(start)body.children[start]?.focus();
   }
   const show=action('更多图鉴来源',more);output.append(show);
   more();jump(close);
 }
 function resources(body,stats){
   const kind=analysisView,food=kind==='food',settings=make('div',null,'lb-between');
   if(!food){
     const menu=make('select');
     menu.setAttribute('aria-label','按岛屿固定喜好筛选');
     menu.append(new Option('全部树果',''));
     for(const [id,map] of Object.entries(engine.maps)){
       if(map.types.length)menu.append(new Option(map.name,id));
     }
     menu.value=island;settings.append(menu);
     menu.onchange=()=>{island=menu.value;draw()};
   }
   const label=make('label'),only=make('input');only.type='checkbox';only.checked=gaps;
   only.onchange=()=>{gaps=only.checked;draw()};
   label.append(only,'仅看当前缺口');settings.append(label);
   const grid=make('div',null,'lb-resources'),list=make('div',null,'lb-sources');
   body.append(settings,make('p',food?'按已选食材槽统计，每只伙伴在同种食材中只算一次。待升级只计目前还不能采集的伙伴。':
     '按伙伴自身的树果统计。可切换到有固定喜好树果的岛屿。'),grid,list);
   function draw(){
     grid.replaceChildren();list.replaceChildren();
     const entries=food?Object.entries(foods):[...berryNames].filter(([type])=>!island||engine.maps[island].types.includes(type));
     for(const [id,name] of entries){
       const key=kind+':'+id,n=stats.counts.get(key)||0;
       if(gaps&&n)continue;
       const tile=make('div',null,'lb-resource'),head=make('div',null,'lb-resource-name');
       head.id='lb-resource-'+kind+'-'+id;
       tile.setAttribute('role','group');tile.setAttribute('aria-labelledby',head.id);
       head.append(picture(food?AtlasArt.food[id]:AtlasArt.berry[berryOrder.indexOf(id)]),make('b',name));
       tile.append(head);
       for(const [trait,caption] of [[key,'已解锁'],['later:'+id,'待升级']]){
         const count=stats.counts.get(trait);
         if(!count)continue;
         const b=action(null,()=>openFacet(trait,name));
         b.id='lb-'+trait.replace(':','-');
         b.setAttribute('aria-labelledby',head.id+' '+b.id);
         b.dataset.trait=trait;b.append(make('span',caption),make('b',fmt(count)));
         tile.append(b);
       }
       if(!n){
         const source=action('图鉴来源',()=>sourceList(list,kind,id,name));
         source.id='lb-source-'+kind+'-'+id;
         source.setAttribute('aria-labelledby',head.id+' '+source.id);
         source.dataset.gap=key;tile.classList.add('lb-gap');tile.append(source);
       }
       grid.append(tile);
     }
     if(!grid.childElementCount)grid.append(make('p','当前范围已全部覆盖。'));
   }
   draw();
 }
 function drawAnalysis(stats,filtered){
   const toggle=action(null,()=>{
     analysisOpen=!analysisOpen;toggle.setAttribute('aria-expanded',String(analysisOpen));
     content.hidden=!analysisOpen;
     if(analysisOpen)showView();
   });
   toggle.id='lb-toggle-analysis';toggle.setAttribute('aria-expanded',String(analysisOpen));
   toggle.setAttribute('aria-controls','lb-analysis-body');
   function metric(text,value){
     const item=make('span');item.append(make('small',text),make('b',value));return item;
   }
   const name=make('span');name.append(make('strong','盒子分析'),make('small',filtered?'当前筛选':'整个盒子'));
   toggle.append(name,metric('平均等级','Lv.'+fmt(stats.average,1)),metric('树果覆盖',stats.berry+'/'+berryNames.size),metric('食材覆盖',stats.food+'/'+Object.keys(foods).length));
   const content=make('div');content.id='lb-analysis-body';content.hidden=!analysisOpen;
   panel.replaceChildren(toggle,content);
   function showView(){
     const tabs=make('div',null,'lb-analysis-tabs'),body=make('div',null,'lb-analysis-view');
     for(const [key,label] of Object.entries(views)){
       const b=action(label,()=>{analysisView=key;fill()});
       b.dataset.view=key;tabs.append(b);
     }
     content.replaceChildren(tabs,body);
     function fill(){
       for(const b of tabs.children)b.setAttribute('aria-pressed',String(b.dataset.view===analysisView));
       body.replaceChildren();
       if(analysisView==='overview'){
         const intro=make('div',null,'lb-insights'),grid=make('div',null,'lb-charts');
         intro.append(metric('伙伴总数',fmt(stats.total)),metric('收录形态',fmt(stats.forms)),metric('异色',fmt(stats.counts.get('shiny')||0)));
         body.append(intro,make('p','点选分组查看伙伴。按保存等级统计，包含尚未翻页显示的伙伴。'),grid);
         chart(grid,stats,'等级分布',bands.map((level,i)=>['level:'+level,'Lv.'+level+'–'+((bands[i+1]||101)-1)]));
         chart(grid,stats,'专长分布',['树果','食材','技能','全能'].map(key=>['role:'+key,key+'型']));
       }else if(analysisView==='tags'){
         const grid=make('div',null,'lb-charts');
         const rows=Object.entries(tags).map(([key,v])=>['tag:'+key,v]);
         body.append(make('p','自动标签仅供筛选，不写入存档。副技能只看已解锁槽，食材组合按三个已选槽判断。'),grid);
         chart(grid,stats,'已生效副技能',rows.slice(0,4));
         chart(grid,stats,'培养与配置',rows.slice(4));
       }else resources(body,stats);
     }
     fill();
   }
   if(analysisOpen)showView();
 }
 function analyzeSelection(rows,filtered){
   panel.hidden=!items.length||!rows.length&&!facet;
   if(panel.hidden){panel.replaceChildren();return rows}
   if(!facet){drawAnalysis(analyzeBox(rows),filtered);return rows}
   const subset=rows.filter(h=>traits(mons.get(h.id),h.config).includes(facet.key));
   const active=make('div',null,'lb-active'),caption=make('div');
   caption.append(make('strong',facet.label));
   if(facet.key.startsWith('later:'))caption.append(make('span','待升级'));
   caption.append(make('b',fmt(subset.length)));
   const back=action('返回盒子分析',backToAnalysis);
   back.id='lb-back-analysis';active.append(caption,back);panel.replaceChildren(active);
   return subset;
 }
 function slotNote(p,c){
   const note=make('div',null,'lb-slot-note');
   engine.foodLevels.forEach((lv,i)=>{
     const slot=p.ingredients[lv]?.[c.slots[i]];
     if(!slot)return;
     const [id,n]=slot,cell=make('span');
     if(c.level<lv)cell.className='lb-locked';
     cell.append(picture(AtlasArt.food[id]),make('small','Lv.'+lv),make('b','×'+n));
     cell.title=foods[id];
     if(facet?.key==='later:'+id||facet?.key==='food:'+id||fields.food.value===String(id))cell.classList.add('lb-selected-slot');
     note.append(cell);
   });
   return note;
 }
 function card(h){
   const p=mons.get(h.id),v=result(h),c=h.config,article=make('article',null,'lb-card');
   const header=make('div',null,'lb-head'),body=make('div'),rating=(c.hours===24&&v.graduation)||AtlasGraduation.evaluate(p,c),grade=make('b',rating.grade);
   body.append(make('strong',h.name),make('small',(h.name===p.name?'':p.name+' · ')+'Lv.'+c.level+' · '+(names.get(c.nature)||'中性')));
   if(h.name!==p.name)body.firstElementChild.dataset.noTranslate='';
   header.append(photo(h.id),body,grade);
   const desc=make('p',c.subskills.filter(id=>id&&id!=='none').map(id=>skills.get(id)).filter(Boolean).join(' · ')||'未选择副技能');
   const detail=make('div',v.valid?v.metricLabel+' · 同种'+(v.percentile==null?'并列':' '+fmt(v.percentile,1)+'%')+'　·　日能量 '+fmt(v.total):v.reason,'lb-stat');
   const row=make('div',null,'lb-row');
   const check=action(picked.has(h.uid)?'已对比':'对比',()=>{
     if(picked.has(h.uid))picked.delete(h.uid);
     else if(picked.size<4)picked.add(h.uid);
     else{message('一次可对比 4 只伙伴，请先取消一只。');return}
     message('');check.setAttribute('aria-pressed',String(picked.has(h.uid)));check.textContent=picked.has(h.uid)?'已对比':'对比';compare();
     if(picked.size>=2)el('comparison').scrollIntoView({block:'nearest'});
   });
   check.setAttribute('aria-pressed',String(picked.has(h.uid)));
   row.append(action('查看评级',()=>window.visitRating(h.id,h.config,h.uid),'lb-see'),check,action('入队',()=>window.addTeamMember(h.id,h.config,h.uid)),action('改名',()=>{
     const input=make('input');input.value=h.name;input.maxLength=32;input.setAttribute('aria-label','昵称');
     const form=make('form'),submit=make('button','保存');submit.type='submit';
     form.onsubmit=event=>{event.preventDefault();save(items.map(t=>t===h?{...t,name:input.value.trim()||p.name}:t))};
     form.append(input,submit,action('取消',render));row.replaceWith(form);input.focus();input.select();
   }),action('移除',()=>{
     const before=items;
     if(save(items.filter(t=>t!==h))){
       window.detachRating?.(h.uid);
       message('已移除伙伴',()=>save(before));
     }
   }));
   article.append(header);
   if(fields.food.value||fields.pattern.value||facet&&(analysisView==='food'||['tag:mono','tag:next','tag:near'].includes(facet.key)))article.append(slotNote(p,c));
   article.append(desc,detail,row);return article;
 }
 let boxDirty=true,renderStamp=0;
 const giveTime=()=>window.scheduler?.yield?.()||new Promise(resolve=>setTimeout(resolve,0));
 function resetFilters(){
   facet=null;analysisOpen=false;analysisView='overview';island='';gaps=false;panel.replaceChildren();
   clearCriteria();limit=24;el('query').value='';el('role').value='';el('shiny').checked=false;
 }
 const refreshBox=new MutationObserver(()=>{
   if(boxDirty&&!$('box').closest('[hidden]')) render();
 });
 for(const panel of [$('box'),$('lab')])refreshBox.observe(panel,{attributes:true,attributeFilter:['hidden']});
 let rankSelection=null;
 const buildSelection=action('用筛选结果组队',()=>{
   if(!rankSelection)return;
   const selected=rankSelection;
   window.AtlasBoot.run('squads',()=>{
     if($('box').closest('[hidden]')||selected!==rankSelection)return;
     $('lab-nav').querySelector('a[href="#team"]').click();
     // Team calculations start when the panel becomes visible.
     requestAnimationFrame(()=>{
       if(!$('team').closest('[hidden]')&&rankSelection===selected)window.TeamUI.buildSelection(new Set(selected));
     });
   });
 });
 buildSelection.id='lb-build';buildSelection.hidden=true;
 el('rank').before(buildSelection);
 async function render(){
   const stamp=++renderStamp;
   const status=el('progress'),progress=status.querySelector('progress');
   status.hidden=true;el('filters').hidden=!items.length;
   el('count').textContent=items.length;el('controls').hidden=!items.length;el('export').disabled=!items.length;
   for(const k of picked)if(!items.some(t=>t.uid===k))picked.delete(k);
   // A saved box can contain hundreds of builds. Other tabs need only its count.
   if($('box').closest('[hidden]')){boxDirty=true;return}
   boxDirty=false;
   const grid=el('grid');grid.replaceChildren();
   const q=el('query').value.trim().normalize('NFKC').toLowerCase(),order=el('order').value;
   const role=el('role').value,shiny=el('shiny').checked;
   if(!items.length)facet=null;
   const extra=readCriteria();
   el('reset-filters').hidden=!q&&!role&&!shiny&&!facet&&!extra;
   const matches=items.filter(t=>{
     const p=mons.get(t.id);
     if((role&&role!==p.specialty)||(shiny&&!t.config.shiny)||extra&&!fits(p,t.config,extra))return false;
     if(!q)return true;
     const fields=[p.name,p.skill,names.get(t.config.nature),...t.config.subskills.filter(Boolean).map(id=>skills.get(id))].filter(Boolean);
     return [t.name,p.english,p.traditional,p.number,...fields,...fields.map(n=>window.AtlasLocale?.t(n))].some(v=>String(v||'').normalize('NFKC').toLowerCase().includes(q));
   });
   const shown=analyzeSelection(matches,!!(q||role||shiny||extra));
   done.lastElementChild.textContent=el('matched').textContent=shown.length+' / '+items.length;
   rankSelection=shown.length<items.length ? shown.map(h=>h.uid) : null;
   buildSelection.hidden=!rankSelection?.length;
   el('rank').hidden=!shown.length;
   el('rank').textContent=rankSelection?'给筛选结果排行 ↑':'给盒中伙伴排行 ↑';
   el('more').hidden=true;
   const cancelled=()=>{
     if(renderStamp!==stamp)return true;
     if(!$('box').closest('[hidden]'))return false;
     boxDirty=true;return true;
   };
   let start=performance.now();
   if(order!=='recent'){
     // Ordinary output metrics don't require enumerating same-species combinations.
     const values=new Map();
     for(const item of shown){
       const score=order==='percentile'?result(item):engine.evaluate(mons.get(item.id),{...item.config,hours:24,newYearSkills:!!window.AtlasProductionEvent?.skills});
       values.set(item,score[order]??-1);
       if(performance.now()-start>=12){
         if(order==='percentile'){
           progress.max=shown.length;progress.value=values.size;status.hidden=false;
         }
         await giveTime();if(cancelled())return;
         start=performance.now();
       }
     }
     status.hidden=true;
     shown.sort((a,b)=>values.get(b)-values.get(a));
   }
   for(const t of shown.slice(0,limit)){
     grid.append(card(t));
     if(performance.now()-start>=12){
       await giveTime();if(cancelled())return;
       start=performance.now();
     }
   }
   el('more').hidden=shown.length<=limit;
   if(!shown.length){
     const blank=make('div',null,'lb-empty');
     if(items.length)blank.append('没有找到这只伙伴。',action('重置筛选',()=>{resetFilters();render()}));
     else if(window.atlasBoxNotice())blank.append(make('strong',window.atlasBoxNotice()));
     else blank.append(photo('133'),make('strong','还没有保存的伙伴'),make('p','在评级里将同种的不同个体分别存入盒子，选中最多 4 只一起比较。'),action('去评第一只',()=>nav[0].click()));
     grid.append(blank);
   }
   compare();rerun();
 }
 el('save').onclick=()=>{
   const x=getRating();resetFilters();el('order').value='recent';
   const uid=saveAtlasHelper(x.id,x.config);
   if(uid)message('已作为新个体存入盒子。',()=>save(items.filter(t=>t.uid!==uid)));
 };
 el('query').oninput=el('order').onchange=el('role').onchange=el('shiny').onchange=()=>{limit=24;render()};
 el('reset-filters').onclick=()=>{resetFilters();render();el('query').focus()};
 document.addEventListener('atlas:translated',()=>{if(el('query').value)render()});
 el('clear').onclick=()=>{picked.clear();render()};
 el('more').onclick=()=>{limit+=24;render()};
 el('rank').onclick=()=>{
   document.dispatchEvent(new CustomEvent('atlas:rank-box',{detail:rankSelection}));
 };
 el('export').onclick=()=>{
   const a=make('a'),url=URL.createObjectURL(new Blob([JSON.stringify({version:1,helpers:items},null,2)],{type:'application/json'}));
   a.href=url;a.download=(window.AtlasLocale?.filename?.('眠岛伙伴')||'眠岛伙伴')+'-'+new Date().toISOString().slice(0,10)+'.json';a.click();setTimeout(()=>URL.revokeObjectURL(url),30000);
 };
 el('import').onclick=()=>el('file').click();
 el('file').onchange=async event=>{
   const f=event.target.files[0];event.target.value='';if(!f)return;
   try{
     if(f.size>6*1024*1024)throw Error();
     const data=JSON.parse(await f.text());if(data.version!==1)throw Error();
     const before=items,extras=additions(before,sanitize(data.helpers));
     if(!extras.length){message('没有需要新增的个体。');return}
     if(account?.remote&&!confirm(window.AtlasLocale.t('将新伙伴的昵称和配置上传至私人云端盒子？之后的修改会自动同步到其他设备。')))return;
     resetFilters();
     if(save([...extras,...items],true))message('已导入 '+extras.length+' 只伙伴，原有记录已保留。',()=>{window.detachRating?.();save(before)});
   }catch{message('无法导入。请选择从眠岛手记导出的盒子 JSON 文件。')}
 };
 document.addEventListener('atlas:production-season',()=>{
   if($('box').closest('[hidden]'))boxDirty=true;
   else render();
 });
 document.addEventListener('atlas:rating',()=>{
   if(!picked.size)return;
   if($('box').closest('[hidden]'))boxDirty=true;
   else compare();
 });
 function resetView(){
   rankSelection=null;picked.clear();cache.clear();resetFilters();el('grid').replaceChildren();
   el('comparison').replaceChildren();el('comparison').hidden=true;
   message('');window.detachRating?.();render();
   document.dispatchEvent(new Event('atlas:box'));
 }
 // Build only on explicit request. Keep local labels and selection out of the
 // account state, and never attach an unchecked helper to the transfer.
 function picker(host,rows,merge){
   const selected=new Set(),pageSize=24;
   const query=make('input'),list=make('div'),foot=make('div'),pager=make('div');
   const review=make('label'),only=make('input');
   only.type='checkbox';review.className='apick-review';review.append(only,make('span','仅查看勾选伙伴'));
   list.className='apick-list';pager.className='apick-pager';foot.className='apick-foot';
   query.type='search';query.autocomplete='off';query.spellcheck=false;
   query.placeholder='昵称、宝可梦或编号';query.setAttribute('aria-label',query.placeholder);
   const commit=action(null,()=>{
     if(selected.size)merge(rows.filter(row=>selected.has(row)));
   });
   commit.id='account-send-picked';
   const count=make('b'),range=make('span');
   range.setAttribute('role','status');
   commit.append(make('span','合并勾选伙伴'),count);
   const prev=action('上一页',()=>{page--;listPage()});
   const next=action('下一页',()=>{page++;listPage()});
   const clear=action('清空勾选',()=>{selected.clear();only.checked=false;listPage()});
   let page=0,busy=false;
   const norm=s=>String(s??'').normalize('NFKC').toLowerCase().trim();
   function summary(){
     commit.disabled=busy||!selected.size;clear.disabled=!selected.size;
     count.textContent=selected.size+' / '+rows.length;
   }
   function listPage(){
     const term=norm(query.value).replace(/^#0*/,'');
     const pool=only.checked?rows.filter(row=>selected.has(row)):rows;
     const matches=!term?pool:pool.filter(row=>{
       const p=mons.get(row.id);
       return [row.name,p.id,p.name,p.traditional,p.english,p.number,window.AtlasLocale?.t(p.name)].some(s=>norm(s).includes(term));
     });
     page=Math.max(0,Math.min(page,Math.ceil(matches.length/pageSize)-1));
     const start=page*pageSize,end=Math.min(start+pageSize,matches.length);
     list.replaceChildren();
     if(!matches.length)list.append(make('p','没有找到这只伙伴。'));
     for(const row of matches.slice(start,end)){
       const p=mons.get(row.id),label=make('label'),input=make('input'),name=make('span');
       input.type='checkbox';input.checked=selected.has(row);
       input.onchange=()=>{
         if(input.checked)selected.add(row);else selected.delete(row);
         if(!only.checked){summary();return}
         if(!selected.size)only.checked=false;
         const index=[...list.children].indexOf(label);
         listPage();
         (list.children[index]?.querySelector('input')||list.querySelector('input')||only).focus({preventScroll:true});
       };
       const title=make('strong',row.name);
       if(row.name!==p.name)title.dataset.noTranslate='';
       name.append(title,make('small',p.name+' · Lv.'+row.config.level+' · '+(names.get(row.config.nature)||'无修正')));
       const build=row.config.subskills.map(id=>id&&skills.get(id)).filter(Boolean);
       if(build.length)name.append(make('small',build.join(' · ')));
       label.append(input,photo(p.id),name);list.append(label);
     }
     prev.disabled=!page;next.disabled=end>=matches.length;
     range.textContent=matches.length?(start+1)+'–'+end+' / '+matches.length:'0';
     pager.hidden=matches.length<=pageSize;
     list.scrollTop=0;summary();
   }
   query.oninput=()=>{page=0;listPage()};
   only.onchange=()=>{page=0;query.value='';listPage()};
   foot.append(clear,commit);pager.append(prev,range,next);
   host.replaceChildren(query,review,list,pager,foot);host.hidden=false;
   listPage();if(innerWidth>=760)query.focus({preventScroll:true});
   return {update(loading){busy=loading;summary()}};
 }
 document.addEventListener('atlas:box-state',()=>{if(!items.length)render()});
 account?.attach({
   picker,parse:sanitize,
   deviceItems:()=>sanitize(JSON.parse(localStorage.getItem(key)||'[]')),
   device(){items=[];read();resetView()},
   replace(list){items=list;resetView()},
   keepBoth(remote,updates){return [...additions(remote,updates),...remote]},
   combine(previous,incoming){
     // Match each saved record once. Twin helpers count separately, and
     // merging a second time must not multiply divergent versions of a UID.
     const all=[...previous],keys=new Set(previous.map(r=>r.uid));
     const signature=r=>JSON.stringify([r.id,r.name,r.config]);
     const left=new Map();
     for(const row of previous){
       const key=signature(row);
       left.set(key,(left.get(key)||0)+1);
     }
     for(const r of incoming){
       const key=signature(r), remaining=left.get(key)||0;
       if(remaining){left.set(key,remaining-1);continue}
       const row=keys.has(r.uid)?{...r,uid:unique()}:r;
       keys.add(row.uid);all.push(row);
     }
     return all;
   }
 });
 render();
})();
