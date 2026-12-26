(() => {
'use strict';
const A=TeamUI,{tm,E,M,dex,esc,f,btn,opt,options,img,clone,env,newMember,team,line,sim,toast,edit,discard,add,modal,close,actions,tabs}=A;
const by=id=>document.getElementById('te-'+id), props=(obj,keys)=>Object.fromEntries(keys.map(k=>[k,obj[k]]));
const field=(label,key,html)=>'<label>'+label+'<select id="te-'+key+'">'+html+'</select></label>';
const number=(label,key,val,min,max,step=1)=>`<label>${label}<input id="te-${key}" type="number" step="${step}" min="${min}" max="${max}" value="${val}" required></label>`;
const bool=(label,key,v)=>`<label class="tm-check"><input type="checkbox" id="te-${key}" ${v?'checked':''}>${label}</label>`;
const small=(n,unit='')=>'<b>'+f(n,1)+unit+'</b>';
const time=v=>A.clock(0,{wake:v});
const hours=v=>Number(v.toFixed(4));
const parse=value=>{const [h,m]=value.split(':').map(Number);return h+m/60};
const unique=v=>[...new Set(v.filter(Boolean))];
const footer=(text='应用设置')=>`<div class="tm-opts tm-foot"><button type="button" data-tm="close">取消</button><button class="tm-primary" type="submit">${text}</button></div>`;
const handoff=document.getElementById('rt-teamlink');
let revision;
function updateLink(){
 const current=revision&&team()===revision.t&&team().members[revision.i]===revision.row;
 if(!current){handoff.hidden=true;return}
 const selected=getRating();
 handoff.hidden=selected.id!==revision.id;
 if(handoff.hidden)return;
 const copy=clone(team());
 copy.members[revision.i]=newMember(selected.id,{...selected.config,fullBag:false},revision.uid,revision.name,revision.inventory,revision.startEnergy);
 const v=A.project(copy,sim(copy)),delta=v.total-A.periodView.total;
 handoff.firstElementChild.innerHTML=A.nameHtml(revision)+' · 队伍'+v.label+'能量 '+(delta>0?'+':'')+f(delta);
}
document.addEventListener('atlas:rating',updateLink);
const navigationObserver=new MutationObserver(()=>{
 if(document.getElementById('rating').hidden||document.getElementById('lab').hidden){revision=null;handoff.hidden=true}
});
for(const id of ['lab','rating'])navigationObserver.observe(document.getElementById(id),{attributes:true,attributeFilter:['hidden']});
document.getElementById('rt-tosquad').onclick=()=>{
 updateLink();if(handoff.hidden)return;
 const selected=getRating(),v=revision;
 document.querySelector('#lab-nav [href="#team"]').click();
 edit(t=>t.members[v.i]=newMember(selected.id,{...selected.config,fullBag:false},v.uid,v.name,v.inventory,v.startEnergy),['已更新 ',v,' 的队伍配置']);
 revision=null;handoff.hidden=true;
};
let mode='dex',matches=[],replace=-1,reserve=false,query='',editing,draft,active;
function picker(i,bench){
 replace=i;reserve=bench;query='';mode=getAtlasHelpers().length?'box':'dex';
 modal(bench?'添加候补':i>=0?'选择替换伙伴':'添加出场伙伴',`<div class="tm-row"><div id="te-src"></div>${btn('rated','使用正在评级的个体')}</div><input type="search" id="te-query" placeholder="昵称、宝可梦、编号或主技能" aria-label="搜索伙伴"><div id="te-choices"></div>`);
 by('query').oninput=e=>{query=e.target.value.trim().toLowerCase();list()};list();
 if(innerWidth>=760)by('query').focus();
}
function list(){
 by('src').innerHTML=tabs('origin',{dex:'图鉴',box:'盒子',roster:'队内候补'},mode);
 let l=mode==='box'?getAtlasHelpers():mode==='roster'?team().members.map((h,i)=>({...h,idx:i})).filter(h=>!line().idx.includes(h.idx)):AtlasDex;
 const norm=s=>String(s).normalize('NFKC').toLowerCase().replace(/[\s#·()]/g,'');
 const q=norm(query).replace(/^0+(?=\d)/,''),priority=new Map();
 matches=l.filter(h=>{
   if(!q)return true;
   const p=dex.get(h.id),tr=window.AtlasLocale?.t;
   const names=[h.name,p.name,p.traditional,p.english,tr?.(p.name),p.id,p.number,...(p.aliases||[])].filter(Boolean).map(norm);
   const order=names.includes(q)?0:names.some(s=>s.startsWith(q))?1:names.some(s=>s.includes(q))?2:3;
   if(order===3&&![p.skill,tr?.(p.skill),p.specialty,tr?.(p.specialty)].some(s=>s&&norm(s).includes(q)))return false;
   priority.set(h,order);return true;
 });
 if(q)matches.sort((a,b)=>priority.get(a)-priority.get(b));
 by('choices').innerHTML=matches.map((h,i)=>`<button data-tm="choose" data-i="${i}">${img(h.id,48)}${A.nameHtml(h,'b')}<small>${h.config?'Lv.'+h.config.level+' · ':''}${dex.get(h.id).specialty}</small></button>`).join('')||'<p>没有匹配的伙伴。可以从图鉴选择。</p>';
}
function start(i){
 active=+i;editing=clone(team().members[i]);member();
}
function editedMember(uid){
 return newMember(editing.id,editing.config,uid,editing.name,editing.inventory,editing.startEnergy);
}
function member(){
 const settings=team().env;
 const p=dex.get(editing.id),c=editing.config, available=(p.previous?[p.previous]:[]).concat(p.next||[]);
 modal('编辑伙伴',`<form id="te-member">
 <div class="tm-row"><div class="tm-opts">${img(p.id,58)}<div><h3>${p.name}</h3><small>${p.type} · ${p.specialty}专长</small></div></div>
 <div class="tm-opts">${btn('switch','替换')}${btn('inspect','查看评级')}</div></div>
 <div class="tm-live" id="te-diff"></div>
 <h4>个体配置</h4><div class="tm-fields">
 <label>昵称<input id="te-name" maxlength="30" placeholder="${esc(p.name)}" value="${editing.name===p.name?'':esc(editing.name)}"></label>
 ${number('等级','level',c.level,1,100)}
 ${field('个人背包模式','bag',A.inventoryOptions(editing.inventory))}
 ${field('性格','nature',E.naturesFor(p).map(n=>opt(n.id,n.up?n.name+' '+n.description:n.name,c.nature)).join(''))}
 <label>个人起始活力 %<input id="te-member-energy" type="number" inputmode="decimal" min="0" max="150" step="any" placeholder="${settings.startEnergy}%" value="${editing.startEnergy??''}" ${settings.dynamicEnergy?'':'disabled'}></label>
 ${number('主技能等级','skillLevel',c.skillLevel,1,8)}
 ${field('实际进化次数','evolutions',Array.from({length:E.defaultConfig(p).evolutions+1},(_,i)=>opt(i,i,c.evolutions)).join(''))}
 ${p.id==='151'?field('主技能','skillId',E.mew.map(x=>opt(x.id,x.name,c.skillId)).join('')):''}
 ${field('睡眠缎带','ribbon',E.ribbonHours.map(v=>opt(v,v?v+' 小时':'无',c.ribbon)).join(''))}
 ${number('基础持有上限 · 0 自动','carryBase',c.carryBase,0,150)}
 </div>
 <p>${settings.dynamicEnergy?'个人起始活力可填 0–150，留空跟随队伍。':'全队固定活力 '+settings.startEnergy+'%，切回动态模式后恢复个人设置。'}</p>
 <h4 class="te-food-title">食材组合</h4><div class="tm-fields">
 ${[1,30,60].map((v,i)=>field('Lv.'+v+' 食材','food'+i,p.ingredients[v].map(([k,n],j)=>opt(j,KitchenData.foods[k]+' ×'+n,c.slots[i])).join(''))).join('')}</div>
 <h4 class="te-skill-title">副技能</h4><div class="tm-fields">${E.levels.map((v,i)=>field('Lv.'+v,'sub'+i,E.subskills.map(l=>opt(l.id,l.name,c.subskills[i])).join(''))).join('')}</div>
 ${available.length?'<div class="tm-opts">切换形态 '+available.filter(id=>dex.has(id)).map(id=>btn('form',dex.get(id).name,id)).join('')+'</div>':''}
 <details><summary>更多操作</summary><div class="tm-opts">${btn('left','前移')}${btn('right','后移')}${btn('double','复制')}${btn('savebox',editing.uid?'另存入盒子':'存入盒子')}${btn('shareone','分享个体')}${btn('remove','移除成员','','tm-red')}</div></details>
 ${footer('保存到队伍')}</form>`);
 function preview(){
   for(const k of ['level','nature','evolutions','carryBase','skillLevel','skillId','ribbon'])if(by(k))c[k]=by(k).value;
   c.slots=[0,1,2].map(i=>+by('food'+i).value);
   c.subskills=E.levels.map((v,i)=>by('sub'+i).value);
   E.levels.forEach((v,i)=>{for(const x of by('sub'+i).options)x.disabled=!!x.value&&c.subskills.some((q,j)=>i!==j&&q===x.value)});
   editing.name=by('name').value.trim()||p.name;
   editing.inventory=by('bag').value||undefined;
   const energy=by('member-energy');
   if(!energy.disabled && energy.validity.valid)editing.startEnergy=energy.value===''?undefined:energy.valueAsNumber;
   const temp=clone(team());temp.members[active]=editedMember(editing.uid);
   const v=A.project(temp,sim(temp)),diff=v.total-A.periodView.total;
   by('diff').innerHTML='<span>'+v.label+'能量 '+small(v.scores[active])+'</span>'+
     '<span>全队变化 <b>'+(diff>0?'+':'')+f(diff)+'</b></span>'+
     (v.id==='whistle'?'':'<span>技能触发 '+small(v.data.members[active].skills*v.n,' 次')+'</span>');
 }
 by('member').oninput=preview;
 by('member').onsubmit=e=>{e.preventDefault();preview();close();edit(t=>t.members[active]=editedMember(editing.uid),'伙伴配置已更新')};
 preview();
}
const types=Object.keys(E.berryBase),favorites=Object.fromEntries(AtlasDex.map(p=>[p.type,p.fruit]));
function environment(a){
 draft=clone(a);
 const d=draft;
 modal('队伍计算设定',`<form id="te-env"><div class="tm-row"><strong>仅应用于当前队伍</strong><div class="tm-opts">${btn('pull','沿用评级参数')}${btn('push','同步到评级')}${btn('default','重置')}</div></div>
 <h4>岛屿与加成</h4><div class="tm-fields">
 ${field('研究岛屿','map',opt(0,'按个体喜好',d.map)+Object.entries(E.maps).map(([k,x])=>opt(k,x.name,d.map)).join(''))}
 ${number('场地加成 %','bonus',d.bonus,0,100)}
 ${field('技能发动率','skillBoost',[1,1.25,1.5].map(v=>opt(v,'× '+v,d.skillBoost)).join(''))}
 ${bool('好露营券','camp',d.camp)}</div><div id="te-fruit"></div>
 <h4>活力与收取</h4><div class="tm-fields">
 <label>起床时间<input type="time" id="te-wake" value="${time(d.wake)}" required></label>
 ${number('睡眠时长 · 小时','sleepHours',hours(d.sleepHours),0,24,'any')}
 ${number('清醒时收取间隔 · 小时','checkHours',hours(d.checkHours),.25,24,'any')}
 ${field('默认背包模式','inventory',options(A.inventoryModes,d.inventory))}
 ${field('活力模式','dynamicEnergy',options({1:'按时间与回复变化',0:'固定活力'},+d.dynamicEnergy))}
 ${number('起始或固定活力 %','startEnergy',d.startEnergy,0,150,'any')}
 ${bool('技能计入保底','pityMode',d.pityMode)}</div>
 <p>收取间隔最短 15 分钟（0.25 小时）。动态模式支持在伙伴详情中单独指定起始活力。固定模式全队使用同一数值。</p>
 <p>始终满包时，常规帮忙只收树果，不采食材、不触发技能。无上限时忽略容量。</p>
 ${team().members.some(h=>h.inventory)?bool('将单独设置的 '+team().members.filter(h=>h.inventory).length+' 只伙伴也改为跟随队伍','reset-bags',false):''}
 <details><summary>活动加成与已解锁食材</summary>
 <div class="tm-fields">${number('每次树果额外数量','berryBonus',d.berryBonus,0,10)}${number('每次食材额外数量','foodBonus',d.foodBonus,0,10)}</div>
 <div class="tm-row">随机获取的食材范围 ${btn('foods-all','全选')}</div>
 <div id="te-unlocked" class="tm-fields">${M.keys.map(k=>bool(img(k,22,'food')+KitchenData.foods[k],'unlock'+k,d.unlockedFoods.includes(+k))).join('')}</div>
 <p>仅影响随机获取食材的技能。至少保留一种食材。</p></details>
 <details><summary>三餐时间</summary><div class="tm-fields">${d.meals.map((v,i)=>number(['早餐','午餐','晚餐'][i]+' · 起床后小时','meal'+i,v,0,23.75,.25)).join('')}</div></details>
 ${footer()}</form>`);
 function fruit(){
   const map=E.maps[+by('map').value],fixed=map?.types.length,fav=fixed?map.types:d.favTypes;
   by('fruit').innerHTML=!map?'<p>采用每个成员在个体评级中的喜好设置。</p>':fixed?'<p>喜好属性　'+fav.join('、')+'</p>':
    '<div class="tm-fields">'+[0,1,2].map(i=>field(['首选树果','喜好树果 2','喜好树果 3'][i],'fav'+i,opt('','未指定',fav[i])+types.map(t=>opt(t,t+' · '+favorites[t],fav[i])).join(''))).join('')+'</div>'+
    (map.boost?'<p>首选属性提速 '+map.boost+'%，非喜好属性间隔增加 '+map.penalty+'%。</p><div id="te-ex"></div>':'');
   if(by('ex')){
     const ex=()=>{
       const current=unique([0,1,2].map(i=>by('fav'+i).value));
       by('ex').innerHTML=current.map(t=>'<div class="tm-row"><b>'+t+' · '+favorites[t]+'</b><div class="tm-opts">'+bool('食材 +1','exFood'+t,d.exFood.includes(t))+bool('树果 ×2.4','exBerry'+t,d.exBerry.includes(t))+'</div></div>').join('');
     };
     by('ex').onchange=()=>{for(const k of ['exFood','exBerry'])d[k]=types.filter(t=>by(k+t)?.checked)};
     for(const i of [0,1,2])by('fav'+i).onchange=ex;
     ex();
   }
 }
 by('map').onchange=fruit;fruit();
 by('env').onsubmit=e=>{e.preventDefault();if(!collect())return;const reset=by('reset-bags')?.checked;close();edit(t=>{
   t.env=env(draft);
   if(reset)t.members.forEach(h=>{h.inventory=undefined});
 },'队伍设定已应用')};
}
function collect(){
 if(!by('env').reportValidity())return false;
 draft.unlockedFoods=M.keys.filter(k=>by('unlock'+k).checked).map(Number);
 if(!draft.unlockedFoods.length){by('unlocked').closest('details').open=true;by('unlock1').focus();by('unlock1').setCustomValidity('请至少选择一种食材');by('unlock1').reportValidity();by('unlocked').onchange=()=>by('unlock1').setCustomValidity('');return false}
 for(const k of ['map','bonus','berryBonus','foodBonus','startEnergy','skillBoost'])draft[k]=+by(k).value;
 // Preserve exact minute fractions unless the duration itself has changed.
 for(const k of ['sleepHours','checkHours'])if(hours(draft[k])!==+by(k).value)draft[k]=+by(k).value;
 draft.dynamicEnergy=!!+by('dynamicEnergy').value;draft.energy=draft.startEnergy;
 draft.camp=by('camp').checked;draft.pityMode=by('pityMode').checked;draft.inventory=by('inventory').value;
 draft.wake=parse(by('wake').value);draft.meals=[0,1,2].map(i=>+by('meal'+i).value);
 if(by('fav0'))draft.favTypes=unique([0,1,2].map(i=>by('fav'+i).value));
 for(const k of ['exFood','exBerry'])draft[k]=draft.favTypes.filter(t=>by(k+t)?.checked);
 return true;
}
function move(step){
 const ids=line().idx,j=ids.indexOf(active);
 if(j<0||j+step<0||j+step>=ids.length)return;
 close();edit(()=>{[ids[j],ids[j+step]]=[ids[j+step],ids[j]]});
}
function recommend(){
 modal('智能补位',`<p>按快速估算比较候选加入前后的原料日能量，选用后按全天活力重新计算。满员时试算替换，轮换中的同一成员会一并更新。</p>
 <div class="tm-fields">${field('候选来源','source',options({box:'我的盒子',dex:'图鉴 · 中性 Lv.60'},getAtlasHelpers().length?'box':'dex'))}
 ${field('目标位置','target',(line().idx.length<5&&team().members.length<10?opt(-1,'空位',-1):'')+line().idx.map(i=>A.nameOpt(i,team().members[i],undefined,'替换 ')).join(''))}</div><div id="te-list"></div>`);
 function run(){
   replace=+by('target').value;
   if(!by('target').options.length){by('list').textContent='已达 10 只上限，请从候补中选择。';return}
   const current=team(),deck=by('source').value==='box'?getAtlasHelpers().filter(h=>!current.members.some(r=>r.uid===h.uid)):AtlasDex;
   const base=sim(current,true).totals.total;
   matches=deck.map(h=>{
     const alt=clone(current), m=newMember(h.id,h.config,h.uid,h.name);
     if(replace<0)alt.sessions[A.slot].idx.push(alt.members.push(m)-1);else alt.members[replace]=m;
     const r=sim(alt,true);
     return {...m,delta:r.totals.total-base};
   }).sort((a,b)=>b.delta-a.delta).slice(0,6);
   by('list').innerHTML=matches.map((h,i)=>`<div class="tm-row tm-candidate"><div class="tm-opts">${img(h.id,38)}${A.nameHtml(h)}</div><div class="tm-opts"><b>${h.delta>0?'+':''}${f(h.delta)}</b>${btn('choose','选用',i)}</div></div>`).join('')||'<p>盒子中暂无可用候选，可切换到图鉴。</p>';
 }
 reserve=false;by('source').onchange=by('target').onchange=run;run();
}
Object.assign(actions,{
 roster:()=>{picker(-1,true);mode='roster';list()},pick:()=>picker(-1,false),bench:()=>picker(-1,true),member:start,origin:i=>{mode=i;list()},switch:()=>picker(active,false),
 choose:i=>{
   const h=matches[i];if(h.idx!=null){
     if(reserve||replace>=0&&!line().idx.includes(replace)||replace<0&&line().idx.length>=5){start(h.idx);return}
     close();edit(()=>{if(replace<0)line().idx.push(h.idx);else line().idx[line().idx.indexOf(replace)]=h.idx},'阵容已更新');return
   }
   if(add(newMember(h.id,h.config,h.uid,h.name,h.inventory,h.startEnergy),replace,reserve))close();
 },
 rated:()=>{const {id,config}=getRating();if(add(newMember(id,config),replace,reserve))close()},
 remove:()=>{close();edit(t=>discard(t,active),'已从所有时段移除该伙伴')},
 double:()=>{if(by('member').reportValidity()&&add(editedMember(),-1,line().idx.length===5))close()},
 left:()=>move(-1),right:()=>move(1),shareone:()=>{if(by('member').reportValidity())A.shareMember(active,editedMember())},
 inspect:()=>{
   if(!by('member').reportValidity())return;
   const t=team(),v=A.periodView;
   const party=(line().idx.includes(active)?line():t.sessions.find(s=>s.idx.includes(active)))?.idx||[];
   const hb=party.filter(i=>i!==active&&A.data.members[i].active.includes('helperBonus')).length;
   const fullBag=(editing.inventory||t.env.inventory)==='full'&&E.canFullBag(dex.get(editing.id));
   close();revision={t,row:t.members[active],i:active,id:editing.id,name:editing.name,inventory:editing.inventory,uid:editing.uid,startEnergy:editing.startEnergy};
   const energy=t.env.dynamicEnergy?editing.startEnergy??t.env.startEnergy:t.env.startEnergy;
   visitRating(editing.id,{...editing.config,...props(t.env,A.fields),energy,hb,fullBag,hours:v.hours},editing.uid)
 },
 form:id=>{
   if(!by('member').reportValidity())return;
   const before=dex.get(editing.id),p=dex.get(id),c=editing.config;
   const diff=E.defaultConfig(p).evolutions-E.defaultConfig(before).evolutions;
   editing=newMember(id,{...c,evolutions:+c.evolutions+diff,skillLevel:+c.skillLevel+diff},undefined,editing.name===before.name?p.name:editing.name,editing.inventory,editing.startEnergy);member();
 },
 savebox:()=>{if(!by('member').reportValidity())return;const uid=saveAtlasHelper(editing.id,editing.config,undefined,editing.name);if(uid){close();edit(t=>t.members[active]=editedMember(uid),'已关联新存档')}},
 'foods-all':()=>{M.keys.forEach(k=>by('unlock'+k).checked=true);by('unlock1').setCustomValidity('')},
 settings:()=>environment(team().env),pull:()=>{const cfg=getRating().config;environment(env({...team().env,...props(cfg,A.fields),startEnergy:cfg.energy}))},
 push:()=>{if(!collect())return;const cur=getRating();openRating(cur.id,{...cur.config,...props(env(draft),A.fields)});close();edit(t=>t.env=env(draft),'已同步到个体评级')},
 default:()=>environment(env()),draft:recommend
});
})();
