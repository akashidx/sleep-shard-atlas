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
 const formats=[0,1,2].map(d=>new Intl.NumberFormat('zh-CN',{minimumFractionDigits:d,maximumFractionDigits:d}));
 const fmt=(n,d=0)=>formats[d].format(n);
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

 const axes={
   total:['总能量',0,''],berryEnergy:['树果能量',0,''],foodEnergy:['食材能量',0,''],skillEnergy:['技能能量',0,''],
   skillRate:['技能发动率',2,'%'],effectiveSkillRate:['含保底发动率',2,'%'],skills:['技能次数',2,'次'],
   foodRate:['食材概率',2,'%'],foodCount:['食材产量',1,'个'],berryCount:['树果数量',1,'颗'],helps:['帮忙次数',1,'次'],carry:['持有上限',0,'个']
 };
 const primary=['total','berryEnergy','foodEnergy','skillEnergy','skillRate','skills'];
 const keys=primary.concat(Object.keys(axes).filter(k=>!primary.includes(k)));
 const skillAxes=new Set(['skills','skillRate','effectiveSkillRate','skillEnergy']);
 const fixed=new Set(['skillRate','effectiveSkillRate','foodRate','carry']);
 const tabs=root.querySelectorAll('[data-axis]');
 let axis='total', input=window.getRating?.(), page=0, pinned=null, data=[], shown=[], focus=null, score, measure, label, digits, unit, top, target, boxMode, level, mode, counters, matrixExpanded=false;
 const size=8;
 const duration=()=>Number(input?.config?.hours)||24;
 const noProc=k=>duration()===3&&skillAxes.has(k);
 const durationName=()=>({3:'帮手哨 3 小时',24:'每日',168:'每周'})[duration()]||duration()+' 小时';
 const axisTitle=()=>label+(fixed.has(measure)?'':' · '+durationName());
 const rounded=(n,d)=>Number(n.toFixed(d));
 const axisValue=(n,k)=>fmt(rounded(n,axes[k][1]),axes[k][1])+axes[k][2];
 const cur=()=>input?.config||engine.defaultConfig(dex[0]);
 function options(open){
   by('options').hidden=!open;
   by('filter').setAttribute('aria-expanded',String(open));
 }
 function expanded(open){
   by('expand').setAttribute('aria-expanded',String(open));
   by('expand').textContent=open?'收起指标':'更多指标';
   tabs.forEach(b=>b.hidden=!open&&!primary.includes(b.dataset.axis)&&axis!==b.dataset.axis);
 }
 function setAxis(a){
   axis=a;
   expanded(!primary.includes(a)||by('expand').getAttribute('aria-expanded')==='true');
   tabs.forEach(b=>b.setAttribute('aria-pressed',String(b.dataset.axis===a)));
   const food=a==='foodCount',skill=skillAxes.has(a);
   by('criterion').firstElementChild.textContent=food?'目标食材':skill?'主技能':'属性';
   const list=food?Object.entries(foods):[...new Set(dex.map(p=>skill?p.skill:p.type))].filter(Boolean).sort((a,b)=>a.localeCompare(b,'zh')).map(x=>[x,x]);
   by('target').innerHTML=opt('',food?'全部食材':skill?'全部技能':'全部属性')+(food?opt('energy','食材总能量'):'')+list.map(([v,t])=>opt(v,t)).join('');
 }
 function figure(n){return fmt(rounded(n,digits),digits)+unit}
 function photo(p){
   const src=art.pokemon?.[p.id]||art.pokemon?.[String(p.id).split('-')[0]];
   return src?'<img class="sr-photo" alt="" src="'+src+'">':'<span class="sr-photo">#'+esc(p.number)+'</span>';
 }
 function menu(r){
   const list=Object.entries(r.out.ingredients||{}).filter(([,n])=>n>0).sort((a,b)=>b[1]-a[1]);
   return list.map(([id,n])=>'<span title="'+esc(foods[id])+'">'+(art.food?.[id]?'<img src="'+art.food[id]+'" alt="'+esc(foods[id])+'">':esc(foods[id]))+fmt(n,1)+'</span>').join('');
 }
 // Re-use the same reference population across the matrix and all sorts.
 // Individual choices stay on the focused species unless 'clone' is requested.
 function environment(lv,clone){
   const cfg=cur(),env={level:lv,hours:duration()};
   for(const k of ['camp','favorite','bonus','energy','sleepHours','checkHours','hb','map','favTypes','exFood','exBerry','skillBoost','pityMode',
     ...(clone?['subskills','nature','skillLevel','shiny','ribbon']:[])])if(cfg[k]!==undefined)env[k]=cfg[k];
   return env;
 }
 const cached=new Map();
 function population(lv,clone=false){
   const env=environment(lv,clone),key=JSON.stringify(env);
   if(cached.has(key))return cached.get(key);
   const members=new Map();
   for(const p of dex){
     const c={...engine.defaultConfig(p),...env};
     const combos=[1,30,60].map(l=>lv>=l?p.ingredients[l]?.length||1:1);
     const results=[];
     for(let i=0;i<combos[0];i++)for(let j=0;j<combos[1];j++)for(let k=0;k<combos[2];k++){
       const out=engine.evaluate(p,{...c,slots:[i,j,k]});
       if(out.valid)results.push(out);
     }
     if(results.length)members.set(p.id,results);
   }
   if(cached.size>=3)cached.delete(cached.keys().next().value);
   cached.set(key,members);
   return members;
 }
 function build(p,out,key,saved){
   if(!p||!out?.valid)return null;
   const n=score(out);
   return !Number.isFinite(n)?null:{p,c:out.config,key,saved,out,n,rounded:rounded(n,digits)};
 }
 function best(p,options){
   let winner=null;
   for(const out of options||[]){
     const r=build(p,out,p.id);
     if(r&&(!winner||r.n>winner.n||r.n===winner.n&&r.out.total>winner.out.total))winner=r;
   }
   return winner;
 }
 const card=document.createElement('section');
 card.id='sr-matrix';card.className='rt-card';card.setAttribute('aria-label','全图鉴多维排名');
 function matrix(){
   const results=document.getElementById('rt-results');
   const p=entries.get(String(input?.id));
   if(!p||!results)return;
   const cfg=cur(),v=engine.evaluate(p,cfg);
   if(!v.valid)return;
   const peers=population(cfg.level);
   const pct=engine.percentiles?.(p,cfg,keys)||{};
   const note='其他形态采用同等级、中性性格、无副技能，各项取最优食材组合。横线表示同种样本全同分。';
   card.innerHTML='<div class="rt-row"><h3>多维排名</h3><button type="button" class="rt-link" id="sr-open-matrix" aria-expanded="'+matrixExpanded+'">'+(matrixExpanded?'收起':'全部 '+keys.length+' 项')+'</button></div>'+
     '<p>'+durationName()+(duration()===3?'不触发技能':'')+' · 点击指标查看排行</p>'+
     '<div class="sm-grid sm-head"><span>指标</span><span>当前值</span><span>同种百分位</span><span>全图鉴</span></div>'+
     keys.map(k=>{
       const [name,d]=axes[k];
       const n=rounded(v[k],d);
       let ahead=0,pool=1;
       for(const [id,options] of peers){
         if(id===p.id)continue;
         const best=Math.max(...options.map(o=>o[k]));
         if(!Number.isFinite(best))continue;
         pool++;
         if(rounded(best,d)>n)ahead++;
       }
       const rank=ahead+1;
       const percent=Number.isFinite(pct[k])?fmt(pct[k],1)+'%':'—';
       const content=axisValue(v[k],k);
       const position=noProc(k)?'<span class="sm-pos"><small>全员并列</small></span>':'<span class="sm-pos'+(rank<=Math.ceil(pool/10)?' sm-lead':'')+'"><b>'+rank+'</b><small> / '+pool+'</small></span>';
       return '<button type="button" class="sm-grid sm-row" data-sort="'+k+'" data-rank="'+rank+'" '+(!matrixExpanded&&!primary.includes(k)?'hidden ':'')+'aria-label="'+name+' '+content+'，同种百分位 '+percent+'，'+(noProc(k)?'全员并列':'全图鉴第 '+rank+' 名')+'，查看排行">'+
         '<span>'+name+'</span><strong>'+content+'</strong><span class="sm-pct"><span>'+percent+'</span>'+
         '<i><em style="width:'+Math.max(0,Math.min(100,pct[k]||0))+'%"></em></i></span>'+
         position+'</button>';
     }).join('')+'<p class="sm-explain"'+(matrixExpanded?'':' hidden')+'>'+note+'</p>';
   const verdict=results.querySelector('.rt-verdict');
   if(verdict)verdict.after(card);else results.append(card);
 }
 card.addEventListener('click',e=>{
   if(e.target.closest('#sr-open-matrix')){
     matrixExpanded=!matrixExpanded;
     by('open-matrix').setAttribute('aria-expanded',String(matrixExpanded));
     by('open-matrix').textContent=matrixExpanded?'收起':'全部 '+keys.length+' 项';
     card.querySelectorAll('.sm-row').forEach(b=>b.hidden=!matrixExpanded&&!primary.includes(b.dataset.sort));
     card.querySelector('.sm-explain').hidden=!matrixExpanded;
     return;
   }
   const b=e.target.closest('button[data-sort]');if(!b)return;
   reset(b.dataset.sort);
   const i=shown.findIndex(x=>x.current);
   if(i>=0){page=Math.floor(i/size);rows();}
   document.querySelector('#lab-nav [href="#strength"]')?.click();
 });
 function paint(){
   page=0;
   mode=by('mode').value;
   boxMode=mode==='box';
   const helpers=window.getAtlasHelpers?.()||[], owned=new Set(helpers.map(x=>String(x.id)));
   by('level').disabled=boxMode;
   by('not-owned').hidden=boxMode;
   const cfg=cur();
   level=Number(by('level').value||cfg.level);
   target=by('target').value;
   const selectedFood=axis==='foodCount'&&target&&target!=='energy';
   measure=axis==='foodCount'&&target==='energy'?'foodEnergy':axis;
   [label,digits,unit]=axes[measure];
   if(selectedFood)label=foods[target];
   score=out=>selectedFood?Number(out.ingredients?.[target]||0):out[measure];
   const stage=by('stage').value, role=by('role').value, map=by('map').value;
   const candidate=entries.get(String(input?.id));
   focus=candidate?build(candidate,engine.evaluate(candidate,{...cfg,level:boxMode?cfg.level:level}),'focus'):null;
   data=[];counters=null;
   const populationById=boxMode?null:population(level,mode==='clone');
   const source=boxMode?helpers.map(h=>[entries.get(String(h.id)),h]):dex.map(p=>[p,null]);
   for(const [p,h] of source){
     if(!p||role&&p.specialty!==role||stage==='last'&&p.next.length||stage==='first'&&p.previous)continue;
     if(!boxMode&&by('missing').checked&&owned.has(String(p.id)))continue;
     const route=hunts.get(p.id)?.find(r=>!map||map===r.key);
     if(map&&!route)continue;
     const current=mode==='current'&&candidate?.id===p.id;
     const r=h?build(p,engine.evaluate(p,{...h.config,hours:duration()}),h.uid,h):current?focus:best(p,populationById.get(p.id));
     if(!r||selectedFood&&r.n<=0)continue;
     if(target&&axis!=='foodCount'&&target!==(skillAxes.has(axis)?r.out.skillName||p.skill:p.type))continue;
     data.push({...r,key:current?p.id:r.key,current,route});
   }
   data.sort((a,b)=>b.n-a.n||b.out.total-a.out.total);
   data.forEach((r,i)=>r.rank=i&&r.rounded===data[i-1].rounded?data[i-1].rank:i+1);
   top=data[0]?.n||1;
   if(!data.some(r=>r.key===pinned))pinned=null;
   const condition=({current:'当前个体对比中性图鉴',base:'全部中性性格',clone:'统一评级配置'})[mode];
   const context=engine.maps?.[cfg.map]?.name||(cfg.favorite?'喜好树果':'普通树果');
   const subtitle=boxMode?'我的盒子 · 各自等级和环境':('Lv.'+level+(level>70?'（推算）':'')+' · '+condition+(cfg.map||cfg.favorite?' · '+context:'')+(cfg.bonus?' · 场地 +'+Number(cfg.bonus)+'%':''));
   const explanation=({skillRate:'每次有效帮忙的技能发动概率，未计保底。',effectiveSkillRate:'考虑保底机制后的长期平均发动率。',skillEnergy:'辅助效果未直接折算为能量。',skills:'已考虑收取间隔、蓄积上限与满包。',foodRate:'每次有效帮忙获得食材的概率。'})[measure];
   const filters=['role','stage','map','target'].filter(k=>by(k).selectedIndex>0).map(k=>by(k).selectedOptions[0].text);
   by('filter').textContent=filters.length?'筛选 '+filters.length:'筛选';
   by('context').textContent=[durationName(),subtitle,...filters].join(' · ')+(noProc(measure)?'。帮手哨不触发技能，全员并列。':duration()===3?'。帮手哨不触发技能。':explanation?'。'+explanation:'');
   by('status').textContent='';
   compare();
   search();
 }

 function summary(r,title){
   if(!r)return '';
   return '<div class="sr-card">'+photo(r.p)+'<div><small>'+esc(title)+' · Lv.'+Number(r.c.level)+'</small><strong>'+esc(r.saved?.name||r.p.name)+'</strong><b>'+figure(r.n)+'</b></div></div>';
 }
 function compare(){
   const pick=data.find(x=>x.key===pinned)||data[0];
   by('vs').hidden=!pick||noProc(measure);
   if(by('vs').hidden)return;
   const suggested=pick.route?pick:data.find(r=>r.route);
   const route=suggested?.route;
   const gap=focus?pick.rounded-focus.rounded:0;
   const present=data.find(r=>r.current);
   const rank=present?'榜内第 '+present.rank+' 名':'插入此榜第 '+(1+data.filter(r=>r.rounded>focus?.rounded).length)+' 名';
   const mid='<div class="sr-gap"><small>'+esc(axisTitle())+'</small><strong>'+(gap?('相差 '+figure(Math.abs(gap))):'持平')+'</strong><small>'+rank+'</small></div>';
   by('pair').innerHTML=summary(pick,(pinned!=null?'对照':'榜首')+' #'+pick.rank)+(focus?mid+summary(focus,'正在评级'):'<span class="sr-gap">评级对象缺少数据</span>');
   const fallback=!pick.route&&route;
   const title=fallback?'备选 #'+suggested.rank+' '+suggested.p.name:'捕捉建议';
   const hint=pick.route?route.q.sleep+' · '+Number(route.q.friendship)+' 友好点':pick.p.name+'暂无常驻睡姿';
   const location=route?route.island+' · '+route.rank+'起 · 捕捉'+route.q.name+(route.q.id!==suggested.p.id?'后进化':''):'';
   const detail=route?route.q.sleep+' · '+Number(route.q.friendship)+' 友好点 · '+fmt(route.threshold)+' 能量':'';
   by('tips').innerHTML='<span title="'+esc(detail)+'"><b>'+esc(title)+'</b> '+esc(hint)+(location?'<small>'+esc(location)+'</small>':'')+'</span><button type="button" id="sr-dex" aria-label="查看'+esc(route?.q.name||pick.p.name)+'的睡姿">查睡姿</button>';
   by('dex').onclick=()=>window.openAtlasDex?.(route?.q.id||pick.p.id);
 }
 function search(){
   page=0;
   const q=by('query').value.toLowerCase().trim().replace(/^#0*/,'');
   shown=q?data.filter(({p,out,saved})=>[p.id,p.name,p.english,p.traditional,p.number,p.skill,out.skillName,p.fruit,saved?.name].join(' ').toLowerCase().includes(q)):data;
   by('count').textContent=axisTitle()+'　'+(q?shown.length+' / ':'')+data.length+' 只';
   by('empty').hidden=!!shown.length;
   by('empty').textContent=boxMode&&!window.getAtlasHelpers?.()?.length?'盒子里还没有宝可梦。先在评级区保存个体，再来比较。':'没有符合条件的宝可梦，请调整筛选条件。';
   by('paging').hidden=shown.length<=size;
   const total=Math.ceil(shown.length/size);
   by('page').innerHTML=Array.from({length:total},(_,i)=>opt(i,(i+1)+' / '+total)).join('');
   rows();
 }
 function describe(r){
   const {p,out}=r;
   if(measure==='foodCount'||measure==='foodEnergy'||measure==='foodRate')return menu(r)||'当前模式不采集食材';
   if(measure==='berryEnergy'||measure==='berryCount')return esc(p.fruit)+' · '+fmt(out.berryCount,1)+' 颗 · 能量 '+fmt(out.berryEnergy);
   if(skillAxes.has(measure))return esc(out.skillName||p.skill)+' · Lv.'+out.skillLevel+' · '+(measure==='skills'?'发动率 '+fmt(out.skillRate,2)+'%':'预计 '+fmt(out.skills,2)+' 次');
   if(measure==='helps'||measure==='carry')return fmt(out.interval)+' 秒 / 次 · 持有 '+fmt(out.carry)+' 个';
   return '树果 '+fmt(out.berryEnergy)+' · 食材 '+fmt(out.foodEnergy)+' · 技能 '+fmt(out.skillEnergy||0);
 }
 function rows(){
   by('page').value=page;
   by('prev').disabled=page===0;
   by('next').disabled=(page+1)*size>=shown.length;
   const side=by('side').getAttribute('aria-pressed')==='true';
   by('rows').hidden=side;
   by('board').hidden=!side||!shown.length;
   if(side){
     by('rows').replaceChildren();
     board();
     return;
   }
   by('sheet').replaceChildren();
   by('rows').innerHTML=shown.slice(page*size,(page+1)*size).map((r,i)=>{
     const {p,saved}=r;
     return '<div class="sr-row'+(r.current?' sr-current':'')+'" data-position="'+i+'" data-place="'+r.rank+'" data-pokemon="'+esc(p.id)+'"><span class="'+(noProc(measure)?'sr-tie':'sr-rank')+'">'+(noProc(measure)?'并列':r.rank)+'</span>'+photo(p)+
       '<div class="sr-who"><strong>'+esc(saved?.name||p.name)+'</strong><small>'+(r.current?'<b>评级中</b> ':esc(saved?.name&&saved.name!==p.name?p.name+' · ':''))+esc(p.specialty)+' · '+esc(p.type)+' · Lv.'+Number(r.c.level)+'</small></div>'+
       '<div class="sr-stat"><strong>'+figure(r.n)+'</strong><span class="sr-lane"><i style="width:'+Math.max(0,100*r.n/top)+'%"></i></span><small>'+describe(r)+'</small></div>'+
       '<div class="sr-actions"><button type="button" data-action="pin" aria-pressed="'+(pinned===r.key)+'" aria-label="对照'+esc(p.name)+'">'+(pinned===r.key?'取消':'对照')+'</button><button type="button" data-action="rate" aria-label="评级'+esc(p.name)+'">评级</button><button type="button" data-action="team" aria-label="加入队伍 '+esc(p.name)+'">入队</button></div></div>';
   }).join('');
 }
 // For the comparison sheet, rank each strength independently over the same
 // eligible set. Each column uses its own best recipe-independent combination.
 function comparisonScores(){
   const peers=boxMode?null:population(level,mode==='clone');
   const stats=new Map(data.map(r=>[r.key,{}]));
   for(const k of keys){
     const d=axes[k][1];
     const values=data.map(r=>{
       const all=r.current||r.saved?[r.out]:peers.get(r.p.id);
       const v=Math.max(...all.map(o=>o[k]));
       return {key:r.key,n:rounded(v,d)};
     }).sort((a,b)=>b.n-a.n);
     let rank=0;
     values.forEach(({key,n},i)=>{
       if(!i||n!==values[i-1].n)rank=i+1;
       stats.get(key)[k]={n,rank};
     });
   }
   return stats;
 }
 function board(){
   if(!shown.length){by('sheet').replaceChildren();return;}
   if(!counters)counters=comparisonScores();
   const food=measure==='foodCount'&&target;
   const columns=[measure,...['total','skillRate','foodEnergy','berryEnergy','skillEnergy','skills','foodRate','foodCount','helps','berryCount','effectiveSkillRate','carry'].filter(k=>k!==measure)];
   const header=columns.map((k,i)=>'<th scope="col"'+(i?'':' aria-sort="descending"')+'><button type="button" data-order="'+k+'"'+(i?'':' aria-pressed="true"')+'>'+esc(!i&&food?label:axes[k][0])+'</button></th>').join('');
   const body=shown.slice(page*size,(page+1)*size).map((r,i)=>{
     const name=r.saved?.name||r.p.name;
     const who='<button type="button" data-action="pin" aria-pressed="'+(pinned===r.key)+'" aria-label="对照'+esc(name)+'">'+photo(r.p)+'<span>'+esc(name)+'</span></button>';
     const values=columns.map((k,j)=>{
       const v=j?counters.get(r.key)[k]:{rank:r.rank,n:r.rounded};
       return '<td data-metric="'+k+'"><strong>'+axisValue(v.n,k)+'</strong><small>'+(noProc(k)?'全员并列':'第 '+v.rank+' 名')+'</small></td>';
     }).join('');
     const actions='<button type="button" data-action="rate">评级</button><button type="button" data-action="team">入队</button>';
     return '<tr data-position="'+i+'" data-place="'+r.rank+'" data-pokemon="'+esc(r.p.id)+'"'+(r.current?' class="sr-current"':'')+'><th scope="row">'+who+'</th>'+values+'<td class="sr-ops">'+actions+'</td></tr>';
   }).join('');
   by('sheet').innerHTML='<thead><tr><th scope="col">宝可梦</th>'+header+'<th scope="col">操作</th></tr></thead><tbody>'+body+'</tbody>';
   by('board-help').textContent=(target?'切换排序会清除右侧的单项筛选。':'')+'每项下方是对应名次。图鉴各项分别优选食材，参榜个体和盒中伙伴保留自身配置。横向滑动查看更多指标，点名称对照。';
 }
 function move(next){
   page=Math.max(0,Math.min(next,Math.ceil(shown.length/size)-1));
   rows();
   by('toolbar').scrollIntoView({block:'start'});
 }
 by('rows').onclick=by('sheet').onclick=e=>{
   const header=e.target.closest('[data-order]');
   if(header){
     if(measure!==header.dataset.order){
       setAxis(header.dataset.order);paint();by('scroll').scrollLeft=0;
     }
     return;
   }
   const b=e.target.closest('[data-action]');
   if(!b)return;
   const r=shown[page*size+Number(b.closest('[data-position]').dataset.position)];
   if(!r)return;
   if(b.dataset.action==='rate'){
     if(r.current&&r.c.level===input.config.level)document.querySelector('#lab-nav [href="#rating"]')?.click();
     else window.visitRating(r.p.id,r.saved?.config||r.c,r.saved?.uid);
     return;
   }
   if(b.dataset.action==='team'){
     const ok=window.addTeamMember?.(r.p.id,r.saved?.config||r.c,r.saved?.uid);
     by('status').textContent=ok?'已将'+(r.saved?.name||r.p.name)+'加入队伍。':'';
     if(ok){b.textContent='已入队';setTimeout(()=>{b.textContent='入队'},1800);}
     return;
   }
   pinned=pinned===r.key?null:r.key;
   compare();rows();by('vs').scrollIntoView({block:'nearest'});
 };
 function reset(sorting='total'){
   root.querySelectorAll('.sr-filters select').forEach(s=>s.selectedIndex=0);
   by('query').value='';by('missing').checked=false;pinned=null;
   by('side').setAttribute('aria-pressed','false');
   options(false);setAxis(sorting);expanded(!primary.includes(sorting));paint();
 }
 by('filter').onclick=()=>options(by('options').hidden);
 by('expand').onclick=()=>expanded(by('expand').getAttribute('aria-expanded')!=='true');
 by('side').onclick=()=>{
   by('side').setAttribute('aria-pressed',String(by('side').getAttribute('aria-pressed')!=='true'));
   rows();by('scroll').scrollLeft=0;
 };
 tabs.forEach(b=>b.onclick=()=>{if(axis!==b.dataset.axis){setAxis(b.dataset.axis);paint();by('scroll').scrollLeft=0;}if(axis==='foodCount')options(true);});
 root.querySelector('.sr-filters').onchange=e=>{
   if(e.target===by('mode')){by('stage').value='all';pinned=null;}
   paint();
 };
 by('missing').onchange=paint;
 by('query').oninput=search;
 by('page').onchange=e=>move(Number(e.target.value));
 by('prev').onclick=()=>move(page-1);
 by('next').onclick=()=>move(page+1);
 by('reset').onclick=()=>reset();
 document.addEventListener('atlas:rating',e=>{
   input=e.detail;
   matrix();
   paint();
 });
 document.addEventListener('atlas:box',paint);
 setAxis('total');matrix();paint();
}
if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',boot);else boot();
})();
