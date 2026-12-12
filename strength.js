(() => {
'use strict';
function boot(){
 const root=document.getElementById('strength');
 if(!root)return;
 const by=s=>document.getElementById('sr-'+s);
 const dex=window.AtlasDex, engine=window.AtlasEval, art=window.AtlasArt||{}, foods=window.KitchenData?.foods||{};
 const {styles,islands}=window.AtlasStyles||{styles:[],islands:{}};
 if(!engine||!dex?.length){by('context').textContent='排行数据未加载，请刷新后重试。';return;}
 const entries=new Map(dex.map(p=>[String(p.id),p]));
 const esc=v=>String(v??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
 const fmt=(n,d=0)=>Number(n).toLocaleString('zh-CN',{minimumFractionDigits:d,maximumFractionDigits:d});
 const opt=(v,t)=>'<option value="'+esc(v)+'">'+esc(t)+'</option>';
 const pools=new Map(), hunts=new Map();
 for(const [key,island] of Object.entries(islands)){
   by('map').add(new Option(island.name,key));
   const seen=new Set();
   for(const [rank,threshold,indices] of island.levels)for(const i of indices){
     const id=String(styles[i][0]);
     if(seen.has(id))continue;
     seen.add(id);
     if(!pools.has(id))pools.set(id,[]);
     pools.get(id).push({key,rank,threshold,island:island.name});
   }
 }
 for(const p of dex){
   const routes=[], seen=new Set();
   for(let q=p;q&&!seen.has(q.id);q=entries.get(String(q.previous))){
     seen.add(q.id);
     const id=String(q.id).split('-')[0];
     for(const pool of pools.get(id)||[])if(q.maps.includes(+pool.key))routes.push({...pool,q});
   }
   hunts.set(p.id,routes.sort((a,b)=>a.q.friendship-b.q.friendship||a.threshold-b.threshold));
 }
 const axes={total:['综合能量',0,''],berryEnergy:['树果能量',0,''],foodEnergy:['食材能量',0,''],foodCount:['食材产量',1,'个'],skills:['技能触发',2,'次'],helps:['帮忙次数',1,'次']};
 const tabs=root.querySelectorAll('[data-axis]');
 let axis='total', input=window.getRating?.(), timer, page=0, pinned=null, data=[], shown=[], focus=null, score, measure, label, digits, unit, top, target, boxMode, level;
 const size=8;
 function setAxis(a){
   axis=a;
   tabs.forEach(b=>b.setAttribute('aria-pressed',String(b.dataset.axis===a)));
   const food=a==='foodCount', skill=a==='skills';
   by('criterion').firstElementChild.textContent=food?'目标食材':skill?'主技能':'属性';
   const list=food?Object.entries(foods):[...new Set(dex.map(p=>skill?p.skill:p.type))].filter(Boolean).sort((a,b)=>a.localeCompare(b,'zh')).map(x=>[x,x]);
   by('target').innerHTML=opt('',food?'全部食材':skill?'全部技能':'全部属性')+(food?opt('energy','食材总能量'):'')+list.map(([v,t])=>opt(v,t)).join('');
 }
 function figure(n){return fmt(n,digits)+unit}
 function photo(p){
   const src=art.pokemon?.[p.id]||art.pokemon?.[String(p.id).split('-')[0]];
   return src?'<img class="sr-photo" alt="" src="'+src+'">':'<span class="sr-photo">#'+esc(p.number)+'</span>';
 }
 function menu(r){
   const list=Object.entries(r.out.ingredients||{}).filter(([,n])=>n>0).sort((a,b)=>b[1]-a[1]);
   return list.map(([id,n])=>'<span title="'+esc(foods[id])+'">'+(art.food?.[id]?'<img src="'+art.food[id]+'" alt="'+esc(foods[id])+'">':esc(foods[id]))+fmt(n,1)+'</span>').join('');
 }
 function build(p,c,key,saved){
   if(!p||!c)return null;
   const out=engine.evaluate(p,c);
   if(!out.valid)return null;
   const n=score(out);
   return !Number.isFinite(n)?null:{p,c,key,saved,out,n,rounded:Number(n.toFixed(digits))};
 }
 function best(p,settings){
   const c={...engine.defaultConfig(p),...settings};
   let winner=null;
   const lengths=[1,30,60].map(l=>c.level>=l?p.ingredients[l]?.length||1:1);
   for(let i=0;i<lengths[0];i++)for(let j=0;j<lengths[1];j++)for(let k=0;k<lengths[2];k++){
     const r=build(p,{...c,slots:[i,j,k]},p.id);
     if(r&&(!winner||r.n>winner.n||r.n===winner.n&&r.out.total>winner.out.total))winner=r;
   }
   return winner;
 }
 function paint(){
   clearTimeout(timer);
   page=0;
   const mode=by('mode').value;
   boxMode=mode==='box';
   const helpers=window.getAtlasHelpers?.()||[], owned=new Set(helpers.map(x=>String(x.id)));
   by('level').disabled=boxMode;
   by('not-owned').hidden=boxMode;
   const cfg=input?.config||engine.defaultConfig(dex[0]);
   level=Number(by('level').value||cfg.level);
   target=by('target').value;
   const selectedFood=axis==='foodCount'&&target&&target!=='energy';
   measure=axis==='foodCount'&&target==='energy'?'foodEnergy':axis;
   [label,digits,unit]=axes[measure];
   if(selectedFood)label=foods[target];
   score=out=>selectedFood?Number(out.ingredients?.[target]||0):out[measure];
   const stage=by('stage').value, role=by('role').value, map=by('map').value;
   const settings={level};
   for(const k of ['camp','favorite','bonus','energy','sleepHours','checkHours','hb',...(mode==='clone'?['subskills','nature','skillLevel']:[])])if(cfg[k]!==undefined)settings[k]=cfg[k];
   const candidate=entries.get(String(input?.id));
   focus=candidate?build(candidate,{...cfg,level:boxMode?cfg.level:level},'focus'):null;
   data=[];
   const source=boxMode?helpers.map(h=>[entries.get(String(h.id)),h]):dex.map(p=>[p,null]);
   for(const [p,h] of source){
     if(!p||role&&p.specialty!==role||stage==='last'&&p.next.length||stage==='first'&&p.previous)continue;
     if(!boxMode&&by('missing').checked&&owned.has(String(p.id)))continue;
     if(target&&axis!=='foodCount'&&target!==(axis==='skills'?p.skill:p.type))continue;
     const route=hunts.get(p.id)?.find(r=>!map||map===r.key);
     if(map&&!route)continue;
     const r=h?build(p,h.config,h.uid,h):best(p,settings);
     if(r&&(!selectedFood||r.n>0))data.push({...r,route});
   }
   data.sort((a,b)=>b.n-a.n||b.out.total-a.out.total);
   data.forEach((r,i)=>r.rank=i&&r.rounded===data[i-1].rounded?data[i-1].rank:i+1);
   top=data[0]?.n||1;
   if(!data.some(r=>r.key===pinned))pinned=null;
   const subtitle=boxMode?'按盒中各自等级与配置比较':('Lv.'+level+(level>70?'（推算）':'')+' · '+(mode==='clone'?'套用评级性格与技能':'中性性格，无副技能')+' · '+(cfg.favorite?'喜好树果':'普通树果')+' · 场地 +'+Number(cfg.bonus)+'%');
   by('context').textContent=subtitle+'　/　'+(boxMode?'保留个体食材组合':'按当前指标优选食材组合');
   compare();
   search();
 }
 function summary(r,title){
   if(!r)return '';
   return '<div class="sr-card">'+photo(r.p)+'<div><small>'+esc(title)+' · Lv.'+Number(r.c.level)+'</small><strong>'+esc(r.saved?.name||r.p.name)+'</strong><b>'+figure(r.n)+'</b></div></div>';
 }
 function compare(){
   const pick=data.find(x=>x.key===pinned)||data[0];
   by('vs').hidden=!pick;
   if(!pick)return;
   const suggested=pick.route?pick:data.find(r=>r.route);
   const route=suggested?.route;
   const alternate=pick.route?'':pick.p.name+'暂无常驻睡姿。'+(route?'也可培养第 '+suggested.rank+' 名'+suggested.p.name+'，':'');
   const gap=focus?pick.rounded-focus.rounded:0;
   const ahead=focus?data.filter(r=>r.rounded>focus.rounded).length:0;
   const mid='<div class="sr-gap"><small>'+esc(label)+' / 日</small><strong>'+(gap?('相差 '+figure(Math.abs(gap))):'持平')+'</strong><small>评级对象若参榜<br>第 '+(ahead+1)+' 名</small></div>';
   by('pair').innerHTML=summary(pick,(pinned!=null?'对照':'榜首')+' #'+pick.rank)+(focus?mid+summary(focus,'正在评级'):'<span class="sr-gap">评级对象缺少数据</span>');
   by('tips').innerHTML='<span><b>捕捉建议</b> '+esc(alternate)+(route?'在'+esc(route.island)+'捕捉'+esc(route.q.name)+(route.q.id!==suggested.p.id?'后进化':'')+' · '+esc(route.rank)+'（'+fmt(route.threshold)+' 能量） · '+esc(route.q.sleep)+' · '+Number(route.q.friendship)+' 友好点':'')+'</span><button type="button" id="sr-dex">查睡姿 ↗</button>';
   by('dex').onclick=()=>window.openAtlasDex?.(route?.q.id||pick.p.id);
 }
 function search(){
   page=0;
   const q=by('query').value.toLowerCase().trim().replace(/^#0*/,'');
   shown=q?data.filter(({p,saved})=>[p.id,p.name,p.english,p.traditional,p.number,p.skill,p.fruit,saved?.name].join(' ').toLowerCase().includes(q)):data;
   by('count').textContent=label+' / 日　'+(q?shown.length+' / ':'')+data.length+' 只';
   by('empty').hidden=!!shown.length;
   by('empty').textContent=boxMode&&!window.getAtlasHelpers?.()?.length?'盒子里还没有宝可梦。先在评级区保存个体，再来比较。':'没有符合条件的宝可梦，请调整筛选条件。';
   by('paging').hidden=shown.length<=size;
   const total=Math.ceil(shown.length/size);
   by('page').innerHTML=Array.from({length:total},(_,i)=>opt(i,(i+1)+' / '+total)).join('');
   rows();
 }
 function rows(){
   by('page').value=page;
   by('prev').disabled=page===0;
   by('next').disabled=(page+1)*size>=shown.length;
   by('rows').innerHTML=shown.slice(page*size,(page+1)*size).map((r,i)=>{
     const {p,out,saved}=r;
     const desc=axis==='foodCount'?menu(r):axis==='berryEnergy'?esc(p.fruit)+' · '+fmt(out.berryCount,1)+' 颗':axis==='skills'?esc(p.skill):axis==='helps'?fmt(out.interval)+' 秒 / 次':'树果 '+fmt(out.berryEnergy)+' · 食材 '+fmt(out.foodEnergy)+' · 技能 '+fmt(out.skillEnergy||0);
     return '<div class="sr-row" data-position="'+i+'" data-place="'+r.rank+'"><span class="sr-rank">'+r.rank+'</span>'+photo(p)+
       '<div class="sr-who"><strong>'+esc(saved?.name||p.name)+'</strong><small>'+esc(saved?.name?p.name+' · ':'')+esc(p.specialty)+' · '+esc(p.type)+' · Lv.'+Number(r.c.level)+'</small></div>'+
       '<div class="sr-stat"><strong>'+figure(r.n)+'</strong><span class="sr-lane"><i style="width:'+Math.max(0,100*r.n/top)+'%"></i></span><small>'+desc+'</small></div>'+
       '<div class="sr-actions"><button type="button" data-action="pin" aria-pressed="'+(pinned===r.key)+'" aria-label="对照'+esc(p.name)+'">'+(pinned===r.key?'取消':'对照')+'</button><button type="button" data-action="rate" aria-label="评级'+esc(p.name)+'">评级</button></div></div>';
   }).join('');
 }
 function move(next){
   page=Math.max(0,Math.min(next,Math.ceil(shown.length/size)-1));
   rows();
   by('toolbar').scrollIntoView({block:'start'});
 }
 by('rows').onclick=e=>{
   const b=e.target.closest('[data-action]');
   if(!b)return;
   const r=shown[page*size+Number(b.closest('[data-position]').dataset.position)];
   if(b.dataset.action==='rate'){window.visitRating(r.p.id,r.c,r.saved?.uid);return;}
   pinned=pinned===r.key?null:r.key;
   compare();rows();by('vs').scrollIntoView({block:'nearest'});
 };
 tabs.forEach(b=>b.onclick=()=>{if(axis!==b.dataset.axis){setAxis(b.dataset.axis);paint();}});
 root.querySelector('.sr-filters').onchange=e=>{
   if(e.target===by('mode')){by('stage').value=by('mode').value==='box'?'all':'last';pinned=null;}
   paint();
 };
 by('missing').onchange=paint;
 by('query').oninput=search;
 by('page').onchange=e=>move(Number(e.target.value));
 by('prev').onclick=()=>move(page-1);
 by('next').onclick=()=>move(page+1);
 by('reset').onclick=()=>{
   root.querySelectorAll('.sr-filters select').forEach(s=>s.selectedIndex=0);
   by('query').value='';by('missing').checked=false;pinned=null;
   setAxis('total');paint();
 };
 document.addEventListener('atlas:rating',e=>{
   input=e.detail;
   clearTimeout(timer);timer=setTimeout(paint,110);
 });
 document.addEventListener('atlas:box',paint);
 setAxis('total');paint();
}
if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',boot);else boot();
})();
