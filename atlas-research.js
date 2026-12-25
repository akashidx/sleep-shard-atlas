/* research-panel.js */
(() => {
  'use strict';
  const {islands,styles,pokemon}=window.AtlasStyles, extra=window.AtlasResearchData;
  const dex=window.AtlasDex.filter(p=>pokemon[p.id]).sort((a,b)=>a.number-b.number);
  const byId=new Map(dex.map(p=>[+p.id,p]));
  const maps=Object.keys(islands).map(Number);
  const mapName=m=>islands[m].name;
  const types=['浅浅入眠','安然入眠','深深入眠','无特征'];
  const names=['浅浅入梦','安然入睡','深深入睡','没有特征'];
  const mapColors=['#12835c','#217eb5','#925535','#60738e','#3657c4','#8450b5','#d86924','#c24478','#077f8a'];
  const models={set:'概率树 · 聚类',exact:'概率树 · 精确',mc:'蒙特卡洛'};
  const modes={single:'一睡',singleStep:'一睡 · 固定间隔',dual:'二睡 · 指定分数',dualAll:'二睡 · 全部组合',dualStep:'二睡 · 固定间隔'};
  const icon=(p,size=32)=>'<img width="'+size+'" height="'+size+'" alt="" src="'+window.AtlasArt.pokemon[p]+'">';
  const paths={
    energy:'M12 2c1 6-6 6-4 11-2 0-3-2-3-2-3 7 3 11 7 11s9-4 7-10c-1-4-4-7-7-10ZM12 15q-5 7 0 7t0-7Z',
    map:'M3 6l6-3 6 3 6-3v15l-6 3-6-3-6 3ZM9 3v15m6-12v15',
    score:'M20 14A9 9 0 0 1 10 3a9 9 0 1 0 10 11ZM17 2v6m-3-3h6',
    plus:'M12 5v14M5 12h14',minus:'M5 12h14',clear:'M6 6l12 12M18 6 6 18',
    arrow:'M5 12h14m-6-6 6 6-6 6',down:'m6 9 6 6 6-6',reset:'M3 4v6h6M4 10a8.5 8.5 0 1 1 1 6',
    sliders:'M2 7h4m4 0h12M2 17h12m4 0h4M6 7a2 2 0 1 0 4 0 2 2 0 1 0-4 0m8 10a2 2 0 1 0 4 0 2 2 0 1 0-4 0',
    event:'M12 2q1 9 10 10-9 1-10 10-1-9-10-10 9-1 10-10ZM4 3v5M1.5 5.5h5',
    chart:'M3 4v16h18M6 15l5-6 4 3 6-8',save:'M5 16v4h14v-4M12 3v12m-5-5 5 5 5-5',
    find:'M17 17l5 5M18 10a8 8 0 1 1-16 0 8 8 0 1 1 16 0',
    calc:'M20 12a8 8 0 1 1-8-8m0 8 9-9m-4 0h4v4M12 8a4 4 0 1 0 4 4'
  };
  const svg=k=>'<svg viewBox="0 0 24 24" fill="none" aria-hidden="true" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"><path d="'+paths[k]+'"/></svg>';
  const f=(n,d=0)=>n.toLocaleString('en-US',{maximumFractionDigits:d});
  const opt=(v,s,selected)=>'<option value="'+v+'"'+(v==selected?' selected':'')+'>'+s+'</option>';
  const options=(o,id)=>Object.entries(o).map(([k,l])=>opt(k,l,id)).join('');
  const monOptions=(id=1)=>dex.map(p=>opt(p.id,'#'+p.number+' '+p.name,id)).join('');
  const info=Object.fromEntries(dex.map(p=>[p.id,{common:[],special:[]}]));
  for(const m of maps){
    for(const i of new Set(islands[m].levels.flatMap(r=>r[2]).map(idx=>styles[idx][0])))info[i].common.push(m);
    for(const i of new Set(extra.islands[m].extras.map(([idx])=>styles[idx][0])))info[i].special.push(m);
  }
  const extraIds=Array.from(new Set(maps.flatMap(m=>extra.islands[m].extras.map(([i])=>styles[i][0]))));
  const tab=(k,text)=>'<button type="button" data-cmd="'+k+'">'+text+'</button>';
  const number=(key,name,min,max,v,step=1)=>'<input aria-label="'+name+'" data-k="'+key+'" type="number" min="'+min+'" max="'+max+'" step="'+step+'" value="'+v+'" inputmode="'+(step<1?'decimal':'numeric')+'">';
  const stepper=(key,name,min,max,v,step=1,slide=false)=>'<div class="rs-stepper"><div><b>'+name+'</b><span>'+tab('minus:'+key,svg('minus')+'<i>降低'+name+'</i>')+
    number(key,name,min,max,v,step)+tab('plus:'+key,svg('plus')+'<i>提高'+name+'</i>')+'</span></div>'+
    (slide?'<input aria-label="滑动调节'+name+'" data-slider="'+key+'" type="range" min="'+min+'" max="'+max+'" value="'+v+'" step="'+(step<1?step:1)+'">':'')+'</div>';
  const toggle=(k,t)=>'<label class="rs-check"><input type="checkbox" data-k="'+k+'"><span>'+t+'</span></label>';
  const select=(k,n,opts)=>'<label class="rs-control"><span>'+n+'</span><select data-k="'+k+'">'+opts+'</select></label>';
  const details=(k,n,body,more='')=>'<details class="rs-fold"><summary>'+svg(k)+n+'<small data-more="'+k+'">'+more+'</small>'+svg('down')+'</summary><div>'+body+'</div></details>';
  const state=new Map();
  const IDLE='计算';
  const islandsTop=()=>'<nav class="rs-switch" aria-label="相遇概率工具"><a href="#encounter">快速查表</a><a href="#spawn" aria-current="page">实时计算</a><a href="#map-rewards" data-carry>地图奖励</a><a href="#draw">抽取睡姿</a></nav>';
  function build(id){
    const root=document.getElementById(id), spawn=id==='spawn';
    let target=1,boosts={},itemOverrides={},worker=null,running=false,ticket=0,settings=null,result=[];
    const $=s=>root.querySelector(s), all=s=>[...root.querySelectorAll(s)], el=k=>$('[data-k="'+k+'"]');
    const input=k=>el(k).type==='checkbox'?el(k).checked:el(k).type==='number'?el(k).valueAsNumber:el(k).value;
    const set=(k,v)=>{if(el(k).type==='checkbox')el(k).checked=!!v;else el(k).value=v};
    const show=(selector,b)=>$(selector).hidden=!b;
    const txt=(selector,text)=>$(selector).textContent=text;
    const header=spawn?'<div class="night-banner nb-encounter"><div class="night-copy"><h1>宝可梦出现率</h1><p>选好目标，比较不同能量与睡眠分数下的相遇机会。</p></div></div>'+islandsTop():'';
    root.innerHTML=header+'<div class="rs-shell"><form class="rs-settings" novalidate>'+
      '<div class="rs-title"><h2>'+svg('sliders')+(spawn?'相遇条件':'睡眠研究地图奖励')+'</h2>'+tab('reset',svg('reset')+'重置')+'</div>'+
      (spawn?'<div class="rs-target"><button type="button" data-cmd="pick" aria-haspopup="dialog"></button>'+select('star','目标睡姿',opt(0,'全星级',0)+[1,2,3,4].map(i=>opt(i,i+' 星')).join(''))+'</div>':'')+
      '<div class="rs-topline"><b>'+svg('map')+'研究地图</b><span>可多选 '+tab('maps','全选')+'</span></div><div class="rs-maps"></div>'+
      '<div class="rs-topline"><b>'+svg('score')+'睡眠类型</b></div><div class="rs-types">'+names.map((v,i)=>tab('type:'+i,v)).join('')+'</div>'+
      '<div class="rs-ranges"><div class="rs-topline"><b>'+svg('energy')+'卡比兽能量</b><span>'+tab('point','只算一个能量值')+'</span></div>'+
      stepper('min','最小',0,1000000000,spawn?10000:100000,1,true)+stepper('max','最大',0,1000000000,spawn?200000:300000,1,true)+stepper('steps','精细度',1,200,10,1,true)+
      '<p class="rs-hint rs-energy-tip"></p></div>'+
      '<div class="rs-plan">'+select('mode','睡眠分割模式',options(modes,'single'))+stepper('score','一睡分数',1,100,100,1,true)+stepper('second','二睡分数',1,99,70,1,true)+stepper('interval','间隔分数',1,100,10,1,true)+
      select('sleep2','二睡类型',opt('','同一睡')+types.map((v,i)=>opt(v,names[i])).join(''))+
      '<p class="rs-hint rs-score-tip"></p>'+stepper('dp','睡意之力倍率 (%)',1,1000,100,1,true)+
      '<div class="rs-presets">'+[100,150,200,250,300,400].map(v=>tab('dp:'+v,'×'+v/100)).join('')+'</div></div>'+
      '<div class="rs-toggles">'+toggle('camp','好露营券额外抽选')+toggle('mixed','活动混池')+(spawn?'':toggle('weekly','每周奖励 · 线性增长'))+'</div>'+
      details('event','活动与出现率加成',
        select('holiday','活动预设',opt(0,'自定义 / 无活动')+opt(2,'佳节 2026 · 研究碎片 ×2')+opt(3,'佳节 2026 · 研究碎片 ×3')+opt(11,'新年 2027 · 第一周')+opt(12,'新年 2027 · 1 月 1 日')+opt(13,'新年 2027 · 1 月 2、3 日')+opt(14,'新年 2027 · 第二周'))+
        '<p class="rs-hint rs-preset-tip" hidden></p>'+
        '<div class="rs-up"><b>睡姿出现率权重</b><div>'+select('upId','加成对象',monOptions())+number('weight','权重倍数',0.01,100,3,0.01)+tab('up','添加')+'</div>'+
        '<div class="rs-presets">'+['小幅','中幅','大幅'].map((v,i)=>tab('weight:'+i,v)).join('')+tab('allUp','清空')+'</div><div class="rs-up-list"></div></div>'+
        '<b>活动睡姿覆写</b><p class="rs-hint">仅在对应地图加入限定睡姿，仍需达到解锁段位。</p><div class="rs-extra">'+extraIds.map(i=>'<label title="'+byId.get(i).name+'"><input type="checkbox" data-extra="'+i+'"><span>'+icon(i,28)+byId.get(i).name+'</span></label>').join('')+'</div>')+
      details('plus','奖励加成与研究物品',
        '<div class="rs-mults">'+['碎片','研究 EXP','糖果'].map((t,i)=>'<label>'+t+' ×'+number(['shardBonus','expBonus','candyBonus'][i],t+'倍率',0,100,1,0.01)+'</label>').join('')+'</div>'+
        select('itemIdType','活动研究物品',opt(0,'自定义星级数量')+options(extra.itemNames,''))+
        '<p class="rs-hint">按公开掉落表估算。自定义时用下方星级数量，专属值优先。分睡只计一睡的物品，未收录的掉落按 0 计。</p>'+
        '<div class="rs-item-grid">'+[1,2,3,4].map(i=>'<label>'+i+' 星'+number('item'+i,i+' 星物品数',0,100000,0,0.01)+'</label>').join('')+'</div>'+
        '<div class="rs-up">'+select('itemId','给某只宝可梦单独设定',monOptions())+tab('override','将上方四个数设为专属值，通用值归零')+'<div class="rs-overrides"></div></div>')+
      '<div class="rs-engine">'+select('model','计算模型',options(models,'exact'))+select('profile','抽选规则',opt('atlas','公开数据')+opt('reference','旧图对照')+opt('rice','宝睡计算器'))+'</div>'+
      '<div class="rs-mc" hidden><label>每组模拟次数'+number('samples','每组模拟次数',100,1000000,10000)+'</label><label>随机种子'+number('seed','随机种子',0,4294967295,7350)+'</label></div>'+
      '<p class="rs-hint rs-budget"></p><div class="rs-msg" role="alert" hidden></div>'+
      '<div class="rs-run"><button type="submit">'+svg('calc')+'<span>'+IDLE+'</span></button>'+tab('stop','停止')+'</div></form>'+
      '<div class="rs-results"><div class="rs-status" role="status" hidden><div><b>计算中</b><span></span></div><progress max="1"></progress></div>'+
      '<div class="rs-dirty" hidden>条件已更改，图表仍为上次结果。'+tab('again','重新计算')+'</div><div class="rs-content"></div></div></div>'+
      '<details class="rs-notes" id="'+id+'-notes"><summary>计算方法、资料与限制</summary>'+
      '<p>睡意之力 = 该次卡比兽能量 × 睡眠分数 × 倍率。解锁段位只看能量。精细度表示等分段数，包含两个端点。二睡按先后顺序抽选，露营券仅在一睡追加，第 11 只起糖果按 1 颗，碎片和研究 EXP 按折减规则计算。每周模式按周末能量的 1/7 至 7/7 逐日计算。</p>'+
      '<p>每次抽选依照地图、睡眠类型、剩余睡意之力和限定条件筛选。活动混池默认保留 30% 同型普通位，向下取整。宝睡计算器规则将 70% 混合位向下取整，余下为同型。额外抽选不消耗普通位预算。没有特征使用全类型池。至少一次的概率与平均只数分别计算，二睡的两次相遇按独立事件合并。</p>'+
      '<p>概率树精确模式按选定规则展开，聚类模式会合并相近预算。蒙特卡洛可设置重复次数与随机种子，低概率目标建议提高次数。公开数据模式按两座 EX 岛各自的消耗和奖励表计算。萌绿 EX 有 12 条、天青 EX 有 41 条睡姿奖励缺少完整可靠的数值，部分按相近档位估算。旧图对照固定在 2026 年 12 月 11 日，宝睡计算器规则采用统一 EX 消耗，二者都使用常规奖励。三种规则的末位候选与权重假设有差异。活动加成使用相对权重，不等于最终概率倍数。游戏未公开所有权重，结果为模型估计。</p>'+
      '<p>研究物品随活动而变，默认未计。使用率取各次消耗占睡意之力的均值。只收录具有公开解锁条件的睡姿，同一睡姿的体型变种合并。梦幻、达克莱伊和万圣节紫色外观没有独立的常规抽选表。佳节预设限萌绿之岛和萌绿之岛 EX，按 2026 年佳节周周五、周日三倍，其余两倍。自定义活动请自行按适用岛屿分组。</p>'+
      '<p><a href="https://github.com/bennyhe/pokeSleepCalc/tree/main/src/config" target="_blank" rel="noopener">宝睡计算器公开配置</a> · <a href="https://pks.raenonx.cc/zh/docs/view/mechanics/rolling-sleep-styles-dpr" target="_blank" rel="noopener">RaenonX 抽选说明</a> · <a href="https://www.pokemonsleep.net/zh/news/343734363633303739323932393630373731/" target="_blank" rel="noopener">佳节公告</a> · <a href="https://www.pokemonsleep.net/zh/news/343732313738363533353737333437303737/" target="_blank" rel="noopener">新年公告</a> · <a href="./research-model.md" target="_blank" rel="noopener">模型与验证</a></p></details>'+
      (spawn?'<dialog class="rs-picker" aria-label="选择目标宝可梦"><div><b>选择宝可梦</b>'+tab('close',svg('clear')+'<i>关闭</i>')+'</div><label>'+svg('find')+'<input type="search" placeholder="名称、英文名或图鉴编号" aria-label="查找宝可梦"></label><section></section></dialog>':'');
    const chart=window.AtlasResearchChart($('.rs-content'),spawn,{svg,f,icon,mapName,maps,mapColors,models,byId,tab,types,names});
    const form=$('form'), stop=$('[data-cmd="stop"]'), submit=$('[type="submit"]');
    stop.hidden=true;
    let chosen=[1],sleep=types[0],point=false;

    function chooseTarget(n,reset=true){
      target=byId.has(+n)?+n:1;
      const p=byId.get(target),meta=info[target];
      if(reset){
        sleep=p.sleep;
        const check=$('[data-extra="'+target+'"]');
        if(!meta.common.length&&check&&!check.checked){
          check.checked=true;
          set('holiday',0);
        }
        chosen=[...new Set([...meta.common,...(check?.checked?meta.special:[])])];
        if([2,3].includes(+input('holiday'))){
          const festive=chosen.filter(m=>m===1||m===10001);
          if(festive.length)chosen=festive;
        }
        if(!chosen.length)chosen=mapList();
        set('star',0);
      }
      $('[data-cmd="pick"]').innerHTML=icon(target,60)+'<span><small>目标宝可梦 · #'+p.number+'</small><b>'+p.name+'</b></span>'+svg('down');
    }
    function mapList(){
      const scope=!spawn?maps:[...new Set([...info[target].common,...info[target].special])];
      return scope.length?scope:maps;
    }
    const availableExtras=()=>all('[data-extra]:checked').map(t=>+t.dataset.extra);
    function updateMaps(){
      const available=mapList();
      const rank=(m,value)=>islands[m].levels.findLast(l=>l[1]<=value)?.[0]||'—';
      const items=available.map(m=>{
        const a=rank(m,input('min')),b=rank(m,input('max'));
        return '<button type="button" data-cmd="map:'+m+'" style="--map:'+mapColors[maps.indexOf(m)]+'" aria-pressed="'+chosen.includes(m)+'"><b>'+mapName(m)+'</b><small>'+a+(point||a===b?'':' → '+b)+'</small></button>';
      });
      const focus=document.activeElement?.dataset.cmd;
      $('.rs-maps').innerHTML=items.join('');
      if(focus?.startsWith('map:'))$('[data-cmd="'+focus+'"]')?.focus({preventScroll:true});
      txt('[data-cmd="maps"]',chosen.length===available.length?'只留首选':'全选');
    }
    function refreshSliders(){
      for(const s of all('[data-slider]')){
        const k=s.dataset.slider,v=input(k);
        if(k==='min'||k==='max')s.max=Math.max(14000000,Math.ceil((v||0)/1e6)*1e6);
        s.value=v||0;
        s.style.setProperty('--fill',((s.value-s.min)/(s.max-s.min)*100)+'%');
      }
    }
    function updateChips(){
      const w=input('profile')==='rice'?[4,6,9]:[3,6,12];
      all('[data-cmd^="weight:"]').forEach((b,i)=>b.textContent=['小','中','大'][i]+' ×'+w[i]);
      function tags(name,list,cmd){
        const old=document.activeElement;
        const html=Object.entries(list).map(([i,n])=>'<button type="button" title="移除'+byId.get(+i).name+'" aria-label="移除'+byId.get(+i).name+'" data-cmd="'+cmd+':'+i+'">'+icon(i,26)+(Array.isArray(n)?n.join('/'):'×'+n)+svg('clear')+'</button>').join('');
        if(!$(name).contains(old))$(name).innerHTML=html;
        else {$(name).innerHTML=html; $(name).parentElement.querySelector('button')?.focus({preventScroll:true})}
      }
      tags('.rs-up-list',boosts,'delUp');
      tags('.rs-overrides',itemOverrides,'delItem');
      txt('[data-more="event"]',+input('holiday')?(+input('holiday')>10?'新年 2027':'佳节 2026'):Object.keys(boosts).length||availableExtras().length?'已自定义':'');
      txt('[data-more="plus"]',+input('itemIdType')||Object.keys(itemOverrides).length||[1,2,3,4].some(i=>input('item'+i))||['shard','exp','candy'].some(v=>input(v+'Bonus')!==1)?'已自定义':'');
    }
    function holiday(){
      const v=+input('holiday'),{small,mid,large,include}=extra.holiday;
      const w=input('profile')==='rice'?[4,6,9]:[3,6,12];
      boosts={};
      if(v>10){
        const starters=[387,388,389,390,391,392,393,394,395];
        const ids=v===14?[7045,7046,200,429,546,547,590,591,701,957,958,959]:[27,28,213,696,697,714,715,742,743,780];
        [...starters,...ids].forEach(k=>boosts[k]=w[0]);
      }else if(v)[small,mid,large].forEach((ids,i)=>ids.forEach(k=>boosts[k]=w[i]));
      all('[data-extra]').forEach(b=>b.checked=v&&v<=3&&include.includes(+b.dataset.extra));
      set('mixed',!!v);
      set('itemIdType',v>10?107:0);
      set('shardBonus',v>10?(v===14?1.5:1):v||1);
      set('dp',v===12?300:v===13?150:100);
      if(v&&v<=3)chosen=mapList().filter(m=>[1,10001].includes(m));
      if(!chosen.length)chosen=[mapList()[0]];
    }
    function scoresChanged(k){
      if(input('mode')==='dual'){
        if(k==='mode'||k==='score'){
          const v=k==='mode'&&input('score')>=100?30:Math.min(99,input('score'));
          if(v>0){set('score',v);set('second',100-v)}
        }else if(k==='second'&&input('score')+input('second')>100)set('score',100-input('second'));
      }
    }
    function query(){
      const mode=input('mode');
      const min=input('min'),max=point?min:input('max');
      const opts={sleep,target:spawn?target:0,targetStar:spawn?+input('star'):0,
        multiplier:input('dp')/100,mixed:input('mixed'),camp:input('camp'),model:input('model'),profile:input('profile'),asOf:input('profile')==='reference'?'2026-12-11':undefined,
        include:availableExtras(),boosts:{...boosts},itemId:+input('itemIdType'),itemRates:[1,2,3,4].map(i=>input('item'+i)),itemOverrides:{...itemOverrides},samples:input('model')==='mc'?input('samples'):10000};
      return {maps:[...chosen],mode,min,max,steps:point?1:input('steps'),opts,
        score:['single','dual'].includes(mode)?input('score'):100,
        second:mode==='dual'?input('second'):0,interval:mode.endsWith('Step')?input('interval'):10,
        sleep2:mode.startsWith('dual')?input('sleep2'):'',weekly:!spawn&&input('weekly'),
        holiday:+input('holiday')<=3?+input('holiday'):0,newYear:+input('holiday')>10?+input('holiday'):0,shardBonus:input('shardBonus'),candyBonus:input('candyBonus'),expBonus:input('expBonus'),seed:input('seed')};
    }
    function validate(q){
      for(const t of all('input[data-k][type=number]')){
        if(t.closest('[hidden]')||['upId','weight'].includes(t.dataset.k))continue;
        if(t.value===''||!t.validity.valid)throw Error(t.getAttribute('aria-label')+'需在 '+t.min+' 至 '+t.max+' 之间。');
      }
      if(q.max<q.min)throw Error('最大能量不能小于最小能量。');
      return window.AtlasSeries.grid(q);
    }
    function sync(k){
      const mode=input('mode'),dual=mode.startsWith('dual'),multi=mode.endsWith('Step');
      const visible=(key,b)=>el(key).closest('.rs-stepper,.rs-control').hidden=!b;
      visible('second',mode==='dual');
      visible('interval',multi);
      visible('sleep2',dual);
      visible('score',['single','dual'].includes(mode));
      visible('max',!point);
      visible('steps',!point);
      txt('[data-cmd="point"]',point?'计算能量区间':'只算一个能量值');
      el('min').closest('.rs-stepper').querySelector('b').textContent=point?'当前能量':'最小';
      const event=+input('holiday');
      show('.rs-preset-tip',!!event);
      txt('.rs-preset-tip',event>10?'美梦币仅计当天首次研究。'+(event===14?'第二周研究碎片 ×1.5。':'第一周首次研究糖果 ×1.5。'+(!spawn&&input('weekly')?'周五睡意 ×3，周末 ×1.5，其余 ×1。':'')):'仅萌绿之岛与萌绿之岛 EX 生效。'+(!spawn&&input('weekly')?'周五、周日 ×3，其余 ×2。':'研究碎片 ×'+event+'。')+'修改权重或覆写会切换到自定义。');
      show('.rs-mc',input('model')==='mc');
      el('shardBonus').disabled=!!event;
      all('[data-cmd^="type:"]').forEach((b,i)=>b.setAttribute('aria-pressed',sleep===types[i]));
      all('[data-cmd^="dp:"]').forEach(b=>b.setAttribute('aria-pressed',+b.dataset.cmd.split(':')[1]===input('dp')));
      if(!k||['min','max','holiday','target','maps','map','point'].includes(k))updateMaps();
      refreshSliders();
      if(!k||!['min','max','score','second','steps','interval','dp'].includes(k))updateChips();
      const q=query();
      let g;
      try{g=validate(q)}catch{}
      let warning='';
      if(spawn){
        if(!q.opts.mixed&&![byId.get(target).sleep,'无特征'].includes(sleep)&&(!dual||!['无特征',byId.get(target).sleep].includes(q.sleep2)))warning='当前睡眠类型与目标不同，未开启活动混池时相遇率为零。';
        if(!q.opts.include.includes(target)&&!chosen.some(m=>info[target].common.includes(m)))warning='目标在所选地图仅限活动出现，请在活动睡姿覆写中勾选。';
        if(q.opts.asOf&&extra.released?.[target]>q.opts.asOf)warning='旧图对照的日期早于该宝可梦登场，请切换到公开数据。';
      }
      txt('.rs-energy-tip',g?(q.weekly?'按周末能量计算 · ':'')+(point?'能量 '+f(q.min):f(q.min)+' – '+f(q.max)+' · '+g.energies.length+' 个采样点'):'请检查输入区间');
      txt('.rs-score-tip',!g?'':g.scores.length>1?g.scores.length+' 组分数，按睡眠先后分别计算。':multi?g.scores[0].filter(Boolean).join(' + ')+' 分':dual?'一睡 '+q.score+' 分 + 二睡 '+q.second+' 分，全天共 '+(q.score+q.second)+' 分。':'约 '+Math.floor(Math.round(q.score*51/10)/60)+' 小时 '+Math.round(q.score*51/10)%60+' 分钟');
      txt('.rs-budget',(warning?warning+' ':'')+(g?f(g.sessions)+' 次研究'+(q.opts.model==='mc'?' · 各模拟 '+f(q.opts.samples)+' 次':q.opts.model==='exact'?' · 高能量可能耗时较长':' · 合并相近预算估算')+(g.sessions>2000?'，建议缩小计算范围或先做单点比较。':''):'请检查分数或计算条件。'));
      show('.rs-dirty',!!settings&&JSON.stringify(settings)!==JSON.stringify(q));
    }
    function update(k){
      show('.rs-msg',false);
      if(k==='holiday'||(k==='profile'&&+input('holiday')))holiday();
      else if(['extra','up','delUp','allUp','mixed','itemIdType','dp'].includes(k)&&+input('holiday'))set('holiday',0);
      scoresChanged(k);sync(k);
    }
    function filterList(){
      const needle=$('.rs-picker input').value.trim().toLowerCase().replace(/^#/,'');
      const values=dex.filter(p=>[p.name,p.english,p.traditional,String(p.number)].some(n=>n?.toLowerCase().includes(needle)));
      $('.rs-picker section').innerHTML=values.map(p=>'<button type="button" data-cmd="target:'+p.id+'" aria-pressed="'+(+p.id===target)+'">'+
        icon(p.id,44).replace('<img','<img loading="lazy"')+'<span><small>#'+p.number+' · '+p.sleep+'</small>'+p.name+'</span></button>').join('')||'<p>未找到匹配的公开睡姿。</p>';
    }
    function defaults(){
      form.reset();chosen=[1];sleep=types[0];boosts={};itemOverrides={};point=false;
      if(spawn)chooseTarget(1);
      sync();
    }
    function carry(values){
      const o=values.opts;
      for(const k of ['min','max','steps','mode','score','second','interval','sleep2','holiday','expBonus','shardBonus','candyBonus','seed']){
        if(k==='score'&&values.mode!=='single'&&values.mode!=='dual')continue;
        if(values[k]!=null&&!(k==='second'&&!values.second))set(k,k==='holiday'?values.newYear||values.holiday:values[k]);
      }
      for(const k of ['mixed','camp','model','profile','samples'])set(k,o[k]);
      if(!spawn)set('weekly',!!values.weekly);
      set('itemIdType',o.itemId||0);set('dp',Math.round(o.multiplier*100));
      o.itemRates.forEach((v,i)=>set('item'+(i+1),v));
      all('[data-extra]').forEach(b=>b.checked=o.include.includes(+b.dataset.extra));
      sleep=o.sleep;point=values.min===values.max;boosts={...o.boosts};itemOverrides={...o.itemOverrides};
      chosen=values.maps.filter(m=>mapList().includes(m));
      if(!chosen.length)chosen=mapList();
      sync();
    }
    function finish(){
      worker?.terminate();worker=null;running=false;
      submit.disabled=false;stop.hidden=true;show('.rs-status',false);
      txt('[type="submit"] span',IDLE);
      form.querySelectorAll('input,select,button').forEach(n=>{if(n.dataset.rsLocked){delete n.dataset.rsLocked;n.disabled=false}});
      sync();
    }
    function abort(){
      if(!running)return;
      ticket++;finish();
      if(result.length)chart.render(result,settings,true);
      else chart.empty('已停止计算，可修改条件后重试。');
    }
    function error(message){
      txt('.rs-msg',message);show('.rs-msg',true);
    }
    function calculate(manual=true){
      if(running)return;
      const q=query();
      let g;
      try{g=validate(q)}catch(e){error(e.message);return}
      const current=++ticket;
      running=true;
      settings=q;result=[];show('.rs-msg',false);show('.rs-dirty',false);
      stop.hidden=false;submit.disabled=true;
      txt('[type="submit"] span','计算中');
      form.querySelectorAll('input,select,button').forEach(n=>{if(!n.disabled&&n!==stop){n.dataset.rsLocked='1';n.disabled=true}});
      chart.empty('');
      show('.rs-status',true);
      if(manual&&matchMedia('(max-width:925px)').matches) $('.rs-run').scrollIntoView({block:'start',behavior:'instant'});
      function report({value=0,batch=[],done=false,error:msg}){
        if(ticket!==current||!running)return;
        for(const r of batch)result.push(r);
        const pct=Math.min(100,value/g.sessions*100);
        txt('.rs-status span',f(Math.floor(value))+' / '+f(g.sessions)+' · '+f(pct,1)+'%');
        $('.rs-status progress').value=pct/100;
        if(done||msg){
          finish();
          if(msg)error(msg);
          if(result.length)chart.render(result,q,!!msg);
          else chart.empty(msg||'没有可用结果。');
        }
      }
      report({});
      function cooperative(){
        worker?.terminate();worker=null;
        result=[];
        let v=0;
        const iter=window.AtlasSeries.run(q,n=>v=n);
        function tick(){
          if(ticket!==current||!running)return;
          const start=performance.now(),batch=[];
          try{
            do{
              const r=iter.next();
              if(r.done){report({batch,done:true});return}
              batch.push(r.value);
            }while(performance.now()-start<22);
            report({batch,value:v});
            setTimeout(tick,0);
          }catch(e){report({error:e.message})}
        }
        setTimeout(tick,0);
      }
      try{
        worker=new Worker(window.AtlasModules.worker);
        worker.onmessage=e=>report(e.data);
        worker.onerror=e=>{e.preventDefault();if(ticket===current&&running)cooperative()};
        worker.postMessage(q);
      }catch{cooperative()}
    }
    form.addEventListener('submit',e=>{e.preventDefault();calculate()});
    form.addEventListener('input',e=>{
      const t=e.target;
      if(t.dataset.slider){
        const k=t.dataset.slider;
        const v=+t.value;
        set(k,['min','max'].includes(k)?Math.round(v/1000)*1000:v);
        update(k);
      }else if(t.type==='number'&&t.dataset.k!=='weight')update(t.dataset.k);
    });
    form.addEventListener('change',e=>{
      const t=e.target;
      if(t.dataset.extra)update('extra');
      else if(t.dataset.k&&!['upId','itemId','weight'].includes(t.dataset.k))update(t.dataset.k);
    });
    if(spawn)$('.rs-picker input').addEventListener('input',filterList);
    root.addEventListener('click',e=>{
      const b=e.target.closest('[data-cmd]');
      if(e.target.closest('[data-carry]')&&!e.ctrlKey&&!e.metaKey&&!e.shiftKey){
        const fromResult=!!e.target.closest('.rs-dashboard');
        try{
          const q=fromResult?settings:query();
          if(!fromResult)validate(q);
          window.atlasResearchCarry=q;
        }catch(err){e.preventDefault();error(err.message);return}
      }
      if(!b||b.disabled)return;
      const [k,arg]=b.dataset.cmd.split(':');
      const n=+arg;
      switch(k){
        case 'reset':defaults();calculate(false);return;
        case 'again':calculate();return;
        case 'stop':abort();return;
        case 'pick':{
          const d=$('.rs-picker');d.querySelector('input').value='';filterList();
          d.showModal();d.querySelector('section').scrollTop=0;return;
        }
        case 'target':chooseTarget(n);$('.rs-picker').close();break;
        case 'close':$('.rs-picker').close();return;
        case 'type':sleep=types[n];break;
        case 'point':point=!point;break;
        case 'maps':chosen=chosen.length===mapList().length?[chosen[0]]:mapList();break;
        case 'map':if(chosen.includes(n)&&chosen.length===1)return;
          chosen=chosen.includes(n)?chosen.filter(v=>v!==n):[...chosen,n];break;
        case 'minus':case 'plus':{
          const t=el(arg),step=['min','max'].includes(arg)?10000:arg==='dp'?10:1;
          set(arg,Math.max(+t.min,Math.min(+t.max,(input(arg)||0)+(k==='plus'?step:-step))));
          update(arg);return;
        }
        case 'dp':set('dp',n);break;
        case 'weight':set('weight',(input('profile')==='rice'?[4,6,9]:[3,6,12])[n]);return;
        case 'up':if(!el('weight').validity.valid||!input('weight')){error('权重应在 0.01 到 100 之间。');return}
          boosts[input('upId')]=input('weight');break;
        case 'delUp':delete boosts[n];break;
        case 'allUp':boosts={};break;
        case 'override':{
          const values=[1,2,3,4].map(i=>input('item'+i));
          if(values.some(v=>!Number.isFinite(v)||v<0||v>100000)){error('请检查每星物品数。');return}
          itemOverrides[input('itemId')]=values;
          [1,2,3,4].forEach(i=>set('item'+i,0));break;
        }
        case 'delItem':delete itemOverrides[n];break;
        default:return;
      }
      update(k);
    });
    function activate(){
      const change=window.atlasResearchTarget,other=window.atlasResearchCarry;
      window.atlasResearchTarget=null;window.atlasResearchCarry=null;
      if(spawn&&change&&byId.has(+change)&&+change!==target){abort();chooseTarget(change);sync();calculate(false)}
      else if(other){abort();carry(other);calculate(false)}
      else if(!settings){sync();calculate(false)}
    }
    defaults();
    return {activate,abort};
  }
  window.AtlasResearchPanel={activate(id){
    if(!state.has(id))state.set(id,build(id));
    state.get(id).activate();
  }};
})();

;
/* research-chart.js */
(() => {
  'use strict';
  const titles={chance:'至少遇见一次',targetCount:'预计只数',targetCandy:'目标糖果',shards:'梦之碎片',total:'碎片 + 研究 EXP',exp:'研究 EXP',candy:'全体糖果',items:'活动研究物品',stars:'睡姿稀有度',usage:'睡意之力使用率',count:'研究只数'};
  const stars=['一星','二星','三星','四星'];
  const starColors=['#5076da','#099a88','#e38c22','#a563c9'];
  const download=(name,blob)=>{
    const a=document.createElement('a');
    const url=URL.createObjectURL(blob);
    a.download=name;a.href=url;document.body.append(a);a.click();a.remove();
    setTimeout(()=>URL.revokeObjectURL(url),30000);
  };
  const top=(rows,value)=>rows.reduce((p,r)=>!p||value(r)>value(p)?r:p,null);
  function spread(rows,get){
    const bins=new Map();
    for(const r of rows){
      const key=get(r);
      if(!bins.has(key))bins.set(key,[]);
      bins.get(key).push(r);
    }
    return bins;
  }
  const isPercent=k=>k==='chance'||k==='usage';
  const raw=(r,k,s)=>k==='stars'?r.stars[s]:r[k];
  const pair=r=>r.first+(r.second?' + '+r.second:'');
  const csvKeys=['map','energy','first','second','power','count','reduced','chance','targetCount','targetCandy','shards','total','exp','candy','items','usage'];
  const labels={...titles,map:'地图',reduced:'折减只数',energy:'能量',first:'一睡',second:'二睡',power:'睡意之力'};
  window.AtlasResearchChart=(root,spawn,H)=>{
    const {svg,f,icon,mapName,maps,mapColors,models,byId,tab,types,names}=H;
    const $=s=>root.querySelector(s);
    const color=m=>mapColors[maps.indexOf(m)];
    const dot=m=>'<i class="rs-dot" style="--dot:'+color(m)+'"></i>';
    const metrics=spawn?['chance','targetCount','targetCandy','shards','exp','candy','items','stars','count']:['shards','total','candy','exp','items','stars','count'];
    let metric=metrics[0],star=3,usage=false,rows=[],q,partial,axes=[],axis='energy',slice='best',index=0,point=null,selected,grouped,visible=[];
    let hidden=new Set(),limit=50,allRows=false,sort='',desc=true;
    const value=r=>raw(r,metric,star);
    const display=(r,k=metric)=>{
      const n=raw(r,k,star)*(isPercent(k)?100:1);
      if(n>0&&n<.005)return '＜0.01'+(isPercent(k)?'%':'');
      if(isPercent(k)&&n>99.995&&n<99.99999999)return '＞99.99%';
      return f(n,['shards','exp','total'].includes(k)?1:2)+(isPercent(k)?'%':'');
    };
    const itemName=()=>window.AtlasResearchData.itemNames[q.opts.itemId]||'自定义研究物品';
    const title=()=>metric==='stars'?stars[star]+'预计只数':metric==='items'?itemName():titles[metric];
    const summary=()=>names[types.indexOf(q.opts.sleep)]+(q.sleep2&&q.sleep2!==q.opts.sleep?' / '+names[types.indexOf(q.sleep2)]:'')+
      (q.opts.targetStar?' · '+q.opts.targetStar+' 星':'')+(q.weekly&&q.newYear&&q.newYear!==14?' · 睡意按日变化':' · 睡意 ×'+f(q.opts.multiplier,2))+(q.weekly?' · 全周':'')+(q.opts.camp?' · 露营券':'')+(q.opts.mixed?' · 混池':'')+(q.holiday?' · 佳节':q.newYear?' · 新年':'');
    const card=(r,k,label)=>'<span><small>'+label+'</small><b>'+display(r,k)+'</b></span>';
    const xKey=r=>axis==='score'?r.first:r.energy;
    const zKey=r=>axis==='score'?r.energy:r.first;
    const formatEnergy=n=>n>=1e8?f(n/1e8,2)+'亿':n>=10000?f(n/10000,2)+'万':f(n);
    const formatX=x=>axis==='score'?x+' 分':formatEnergy(x);
    const mainLabel=r=>mapName(r.map)+' · '+f(r.energy)+' 能量 · '+pair(r)+' 分';
    const drawButton=(r,n=1)=>'<a data-draw="'+n+'" href="#draw">'+(r.second?(n===1?'试抽一睡':'试抽二睡'):'试抽一次')+' '+svg('arrow')+'</a>';
    let listener;
    function empty(message){
      listener?.disconnect();
      root.innerHTML=message?'<p class="rs-placeholder"></p>':'';
      if(message)root.firstChild.textContent=message;
    }
    function render(result,settings,incomplete){
      empty('');
      rows=result;q=settings;partial=incomplete;point=null;axis='energy';slice='best';hidden.clear();limit=50;allRows=false;sort='';desc=true;
      const energies=spread(rows,r=>r.energy),scores=spread(rows,r=>r.first);
      if(scores.size>1&&energies.size===1)axis='score';
      root.innerHTML='<article class="rs-dashboard"><header><div><h2>'+svg('chart')+(spawn?byId.get(q.opts.target).name+' · 出现率':q.weekly?'每周研究收益':'单晚研究收益')+'</h2><small>'+summary()+'</small></div><div class="rs-export">'+tab('save',svg('save')+'曲线图')+tab('sheet','长图')+tab('csv','CSV')+'</div></header>'+
        (partial?'<p class="rs-warn">计算已中断，仅展示已完成的 '+f(rows.length)+' 组。峰值仅供参考。</p>':'')+
        '<div class="rs-metrics">'+metrics.map(k=>tab('metric:'+k,titles[k])).join('')+'</div>'+
        '<div class="rs-stars" hidden>'+stars.map((s,i)=>tab('star:'+i,s)).join('')+'</div>'+
        '<div class="rs-hilight"></div><div class="rs-key"></div>'+
        '<div class="rs-controls"><div class="rs-axis" '+(scores.size<=1||energies.size===1?'hidden':'')+'>'+tab('axis:energy','按能量')+tab('axis:score','按一睡分数')+'</div><select class="rs-slice" aria-label="切换图表分组"></select>'+
        '<label class="rs-check"><input type="checkbox" class="rs-usage" '+(usage?'checked':'')+'><span>显示使用率</span></label></div>'+
        '<div class="rs-legend"></div><div class="rs-graph" role="slider" aria-label="当前采样点" tabindex="0" aria-valuemin="1"></div>'+
        '<div class="rs-cursor">'+tab('prev','‹<i>上一档</i>')+'<span></span>'+tab('next','›<i>下一档</i>')+'</div>'+
        '<div class="rs-read"></div>'+
        '<div class="rs-caption">'+models[q.opts.model]+' · '+({atlas:'公开数据',rice:'宝睡计算器规则',reference:'旧图对照'}[q.opts.profile])+' · '+f(rows.length)+' 组'+(q.opts.model==='mc'?' · 每组 '+f(q.opts.samples)+' 次':'')+
        '<a href="#'+(spawn?'map-rewards':'spawn')+'" data-carry>'+(spawn?'同条件算地图奖励':'同条件查出现率')+' '+svg('arrow')+'</a></div></article>'+
        '<article class="rs-table-card"><header><h3>数据明细</h3><label class="rs-check"><input class="rs-showall" type="checkbox"><span>全部分组</span></label></header>'+
        '<div class="rs-table-wrap" tabindex="0"></div><div class="rs-foot">'+tab('more','加载更多')+'</div></article>';
      $('.rs-usage').onchange=e=>{usage=e.target.checked;refresh(false)};
      $('.rs-showall').onchange=e=>{allRows=e.target.checked;limit=50;table()};
      $('.rs-showall').parentElement.hidden=scores.size<=1||energies.size<=1;
      $('.rs-slice').onchange=e=>{slice=e.target.value;refresh()};
      const graph=$('.rs-graph');
      graph.onkeydown=e=>{
        if(['ArrowLeft','ArrowRight','Home','End'].includes(e.key)){
          e.preventDefault();move(e.key==='Home'?0:e.key==='End'?axes.length-1:index+(e.key==='ArrowRight'?1:-1));
        }
      };
      function seek(e){
        const b=graph.getBoundingClientRect(),x=(e.clientX-b.left-53)/(b.width-(usage?102:68));
        move(Math.round(x*(axes.length-1)));
      }
      graph.onpointerdown=e=>{if(e.button===0){graph.setPointerCapture?.(e.pointerId);seek(e)}};
      graph.onpointermove=e=>{if(e.buttons===1)seek(e)};
      if(window.ResizeObserver){listener=new ResizeObserver(()=>{if(graph.clientWidth>80&&axes.length)plot()});listener.observe(graph)}
      refresh();
    }
    function refresh(pick=true){
      for(const b of root.querySelectorAll('[data-cmd*=":"]')){
        const [k,v]=b.dataset.cmd.split(':');
        if(['metric','star','axis'].includes(k))b.setAttribute('aria-pressed',String({metric,star,axis}[k])===v);
      }
      $('.rs-stars').hidden=metric!=='stars';
      const groups=spread(rows,zKey),select=$('.rs-slice');
      select.hidden=groups.size<=1;
      select.innerHTML='<option value="best">'+(axis==='energy'?'每档选最佳分数':'每档选最佳能量')+'</option>'+[...groups].map(([k,v])=>'<option value="'+k+'">'+(axis==='energy'?pair(v[0])+' 分':f(k)+' 能量')+'</option>').join('');
      select.value=slice;
      const shown=rows.filter(r=>!hidden.has(r.map)&&(slice==='best'||+slice===zKey(r)));
      if(!shown.length){hidden.clear();slice='best';refresh();return}
      grouped=new Map();visible=[];
      for(const [m,series] of spread(shown,r=>r.map)){
        const line=new Map();grouped.set(m,line);
        for(const [k,data] of spread(series,xKey)){
          const r=top(data,value);line.set(k,r);visible.push(r);
        }
      }
      axes=[...new Set(visible.map(xKey))].sort((a,b)=>a-b);
      const best=top(visible,value);
      $('.rs-hilight').innerHTML='<div><small>'+(visible.length===1?'当前估计':'所选范围最高')+' · '+title()+'</small><strong>'+display(best)+'</strong><b>'+mainLabel(best)+'</b></div>'+
        '<aside>'+(spawn?icon(q.opts.target,84):'<span class="rs-reward-icon ri-'+metric+'">'+svg(metric==='stars'||metric==='items'?'event':metric==='exp'?'chart':'score')+'</span>')+tab('peak','定位此档')+'</aside>';
      const isMissing=metric==='items'&&!q.opts.itemId&&!Object.keys(q.opts.itemOverrides).length&&!q.opts.itemRates.some(Boolean);
      $('.rs-key').textContent=isMissing?'未选择活动研究物品。可展开「奖励加成与研究物品」设置。':
        spawn&&best.chance===0&&metric==='chance'?'没有算出相遇机会。请检查解锁段位、睡眠类型、活动覆写和模拟次数。':
        (metric==='items'?'仅计每天首次研究，缺少掉落记录时按 0 计。':'')+(slice==='best'&&groups.size>1?'每个点取该岛在当前指标下的最高值。':'')+(metric==='usage'||usage?'虚线表示平均睡意之力使用率。':'')+
        (q.weekly?'试抽使用周日的能量。':'')+(metric==='total'?'假设研究等级已满，研究 EXP 等额转换。':'');
      $('.rs-key').hidden=!$('.rs-key').textContent;
      $('.rs-legend').innerHTML=[...new Set(rows.map(r=>r.map))].map(m=>'<button type="button" data-cmd="mapline:'+m+'" aria-pressed="'+!hidden.has(m)+'">'+dot(m)+mapName(m)+'</button>').join('');
      if(pick||!axes.includes(point)){point=xKey(best);selected=best.map}
      index=axes.indexOf(point);
      limit=50;plot();readout();table();
    }
    function activeRows(){
      return [...grouped.values()].map(m=>m.get(point)).filter(Boolean).sort((a,b)=>value(b)-value(a));
    }
    function current(){const hits=activeRows();return hits.find(r=>r.map===selected)||hits[0]}
    function move(v,m){
      index=Math.min(axes.length-1,Math.max(0,v));
      point=axes[index];
      selected=m||activeRows()[0].map;
      plot();readout();
    }
    function plot(){
      const graph=$('.rs-graph'),W=Math.max(225,Math.round(graph.clientWidth)),H=W<450?220:265;
      const x0=53,x1=W-(usage?49:15),y0=18,y1=H-34;
      const x=i=>axes.length===1?(x0+x1)/2:x0+(x1-x0)*i/(axes.length-1);
      const peak=Math.max(0.001,value(top(visible,value)));
      const step=10**(Math.floor(Math.log10(peak))-1);
      const ymax=Math.min(isPercent(metric)?1:Infinity,Math.ceil(peak/step/4)*4*step);
      const y=(v,secondary=false)=>y1-v/(secondary?1:ymax)*(y1-y0);
      const parts=['<svg width="100%" viewBox="0 0 '+W+' '+H+'" aria-hidden="true">'];
      for(let i=0;i<=4;i++){
        const v=ymax*i/4,h=y(v);
        parts.push('<path d="M'+x0+' '+h+'H'+x1+'" stroke="#e0e7f4" stroke-dasharray="3 3"/>',
          '<text x="'+(x0-6)+'" y="'+(h+4)+'" text-anchor="end">'+(isPercent(metric)?f(v*100,2)+'%':v>=10000?formatEnergy(v):f(v,v<1?3:1))+'</text>');
        if(usage)parts.push('<text x="'+(x1+6)+'" y="'+(h+4)+'">'+(25*i)+'%</text>');
      }
      const ticks=Math.min(axes.length,Math.max(2,Math.floor((x1-x0)/82)+1));
      for(let j=0;j<ticks;j++){
        const i=ticks===1?0:Math.round((axes.length-1)*j/(ticks-1));
        const anchor=ticks===1?'middle':!j?'start':j===ticks-1?'end':'middle';
        parts.push('<text x="'+x(i)+'" y="'+(H-9)+'" text-anchor="'+anchor+'">'+formatX(axes[i])+'</text>');
      }
      const coords=(line,get,secondary)=>axes.map((k,i)=>line.has(k)?x(i).toFixed(1)+','+y(get(line.get(k)),secondary).toFixed(2):'').filter(Boolean).join(' ');
      parts.push('<path stroke="#8096c4" d="M'+x(index)+' '+y0+'V'+y1+'" stroke-dasharray="4 3"/>');
      for(const [m,line] of grouped){
        const c=color(m);
        if(grouped.size===1)parts.push('<polygon points="'+x(0)+','+y1+' '+coords(line,value)+' '+x(axes.length-1)+','+y1+'" fill="'+c+'" opacity=".085"/>');
        if(usage)parts.push('<polyline fill="none" points="'+coords(line,r=>r.usage,true)+'" stroke="'+c+'" stroke-dasharray="4 4" stroke-width="1.75" opacity=".7"/>');
        parts.push('<polyline fill="none" points="'+coords(line,value)+'" stroke="'+c+'" stroke-width="2.65" stroke-linecap="round" stroke-linejoin="round"/>');
        for(let i=0;i<axes.length;i++){
          const r=line.get(axes[i]);
          if(!r||i!==index&&axes.length>16)continue;
          parts.push('<circle cx="'+x(i)+'" cy="'+y(value(r))+'" r="'+(i===index?5.5:2.7)+'" stroke="white" stroke-width="'+(i===index?2:1)+'" fill="'+c+'"/>');
        }
      }
      graph.innerHTML=parts.join('')+'</svg>';
      graph.setAttribute('aria-valuemax',axes.length);
      graph.setAttribute('aria-valuenow',index+1);
      graph.setAttribute('aria-valuetext',formatX(point)+' '+mapName(current().map)+' '+display(current()));
    }
    function readout(){
      const items=activeRows(),r=current();
      $('.rs-cursor span').innerHTML='<b>'+f(r.energy)+'</b> 能量 · '+pair(r)+' 分';
      $('[data-cmd="prev"]').disabled=index===0;
      $('[data-cmd="next"]').disabled=index===axes.length-1;
      const sum=r.stars.reduce((a,b)=>a+b,0);
      const starBar='<div class="rs-stack">'+r.stars.map((x,i)=>'<i style="width:'+(x/sum*100)+'%;background:'+starColors[i]+'"></i>').join('')+'</div>';
      $('.rs-read').innerHTML='<div class="rs-choose">'+items.map(a=>'<button type="button" data-cmd="select:'+a.map+'" aria-pressed="'+(a.map===r.map)+'">'+dot(a.map)+mapName(a.map)+'<b>'+display(a)+'</b></button>').join('')+'</div>'+
        '<div class="rs-detail"><div class="rs-detail-head"><b>'+dot(r.map)+mapName(r.map)+'</b><span>'+f(r.power)+' 睡意之力</span></div>'+
        '<div class="rs-data">'+(spawn?card(r,'chance','相遇率')+card(r,'targetCount','预计只数')+card(r,'targetCandy','目标糖果'):card(r,'shards','梦之碎片')+card(r,'exp','研究 EXP')+card(r,'candy','糖果'))+
        card(r,'usage','平均使用率')+'</div>'+
        (spawn?'':'<div class="rs-data rs-secondary">'+card(r,'total','碎片 + EXP')+card(r,'count','研究只数')+card(r,'items','活动物品')+card(r,'used','消耗睡意之力')+'</div>')+
        (metric==='stars'||!spawn?starBar+'<div class="rs-star-line">'+stars.map((s,i)=>'<span><i class="rs-dot" style="--dot:'+starColors[i]+'"></i>'+s+' '+f(r.stars[i],2)+'</span>').join('')+'</div>':'')+
        '<div class="rs-drill"><span>'+((q.weekly?'周日试抽':'单次随机模拟')+(r.reduced?' · 第 11 只起折减，共 '+r.reduced+' 只':''))+'</span>'+drawButton(r)+(r.second?drawButton(r,2):'')+'</div></div>';
    }
    function table(){
      let list=allRows?rows:visible;
      const cols=['energy','map','first',...(spawn?['chance','targetCount','targetCandy']:[]),'shards','exp','total','candy','items','count',...stars,'usage'];
      if(sort)list=list.slice().sort((a,b)=>{
        const v=r=>stars.includes(sort)?r.stars[stars.indexOf(sort)]:r[sort];
        return (desc?-1:1)*(v(a)-v(b));
      });
      const max=top(list,value);
      const header=cols.map(k=>'<th scope="col"'+(k===sort?' aria-sort="'+(desc?'descending':'ascending')+'"':'')+'>'+tab('sort:'+k,(k==='first'?'分数':labels[k]||k)+(sort===k?desc?' ↓':' ↑':''))+'</th>').join('');
      const cell=(r,k)=>k==='energy'?f(r.energy):k==='first'?pair(r):k==='map'?dot(r.map)+mapName(r.map):stars.includes(k)?f(r.stars[stars.indexOf(k)],2):display(r,k);
      const body=list.slice(0,limit).map(r=>'<tr>'+cols.map(k=>'<td'+((k===metric||metric==='stars'&&k===stars[star])&&value(r)===value(max)?' class="rs-high"':'')+'>'+cell(r,k)+'</td>').join('')+'</tr>').join('');
      $('.rs-table-wrap').innerHTML='<table><caption>按表头排序 · '+f(Math.min(limit,list.length))+' / '+f(list.length)+' 组 · 横滑查看更多</caption><thead><tr>'+header+'</tr></thead><tbody>'+body+'</tbody></table>';
      $('.rs-foot').hidden=list.length<=limit;
    }
    function csv(){
      const keys=csvKeys.filter(k=>spawn||!['targetCount','chance','targetCandy'].includes(k));
      const data=rows.map(r=>[...keys.map(k=>k==='map'?mapName(r.map):isPercent(k)?(r[k]*100).toFixed(6)+'%':Number(r[k].toFixed(6))),...r.stars.map(v=>Number(v.toFixed(6))),
        spawn?byId.get(q.opts.target).name:'全体',q.opts.targetStar||'全部',q.opts.sleep,r.second?(q.sleep2||q.opts.sleep):'',q.weekly&&q.newYear&&q.newYear!==14?'1/1/1/1/3/1.5/1.5':q.opts.multiplier,
        q.weekly?'每周':'单日',q.opts.profile,q.opts.model,q.opts.camp?'是':'否',q.opts.mixed?'是':'否',
        itemName(),q.opts.asOf||'',q.newYear?(q.newYear===14?'新年第二周':'新年第一周'):q.holiday?'佳节':'自定义',
        q.holiday?([1,10001].includes(r.map)?q.weekly?'2/2/2/2/3/2/3':q.holiday:1):q.shardBonus,q.expBonus,q.candyBonus*(q.newYear&&q.newYear!==14?1.5:1),r.second?q.candyBonus:'',
        q.opts.model==='mc'?q.opts.samples:'',q.opts.model==='mc'?q.seed:''].join(','));
      data.unshift([...keys.map(k=>labels[k]),...stars,'对象','星级','一睡类型','二睡类型','睡意倍率','范围','规则','模型','露营券','混池','物品','对照日期','活动','碎片倍率','经验倍率','一睡糖果倍率','二睡糖果倍率','模拟次数','随机种子'].join(','));
      download('眠岛手记-'+(spawn?byId.get(q.opts.target).name:'地图奖励')+(partial?'-部分':'')+'.csv',new Blob(['\ufeff'+data.join('\r\n')],{type:'text/csv;charset=utf-8'}));
    }
    async function png(detailed=false){
      const r=current(), lines=activeRows(), filename='眠岛手记-'+title()+'-'+mapName(r.map)+(detailed?'-明细':'')+'.png';
      const includeChoice=slice==='best'&&new Set(visible.map(zKey)).size>1;
      const rowHeight=includeChoice?56:40;
      const base=795+Math.ceil(lines.length/2)*58;
      const canvas=document.createElement('canvas'),w=960,h=base+(detailed?150+axes.length*rowHeight:0);
      // Stay below mobile canvas area limits on a grid of up to 201 rows.
      const scale=Math.min(2,Math.sqrt(14000000/(w*h)),15000/h);
      canvas.width=Math.round(w*scale);canvas.height=Math.round(h*scale);
      const ctx=canvas.getContext('2d');ctx.scale(scale,scale);
      const paint=(x,y,w,h,c,r=24)=>{ctx.fillStyle=c;ctx.beginPath();ctx.roundRect(x,y,w,h,r);ctx.fill()};
      const text=(s,x,y,size=24,c='#23345c',bold=800,align='left',width=w-90)=>{
        ctx.fillStyle=c;ctx.font=bold+' '+size+'px Nunito, "PingFang SC", "Microsoft YaHei", sans-serif';ctx.textAlign=align;ctx.fillText(s,x,y,width);
      };
      const sky=ctx.createLinearGradient(0,0,w,240);
      sky.addColorStop(0,'#132859');sky.addColorStop(.65,'#3b58c5');sky.addColorStop(1,'#6389dd');
      paint(0,0,w,h,'#eff4ff',0);paint(0,0,w,250,sky,0);
      text('眠岛手记     /     睡眠研究',48,54,23,'#c5d9ff');
      text((spawn?byId.get(q.opts.target).name+'   ':'')+title()+(partial?'（部分）':''),48,118,42,'white',900,'left',800);
      text(summary()+' · '+models[q.opts.model],48,172,22,'#e3edff');
      const label=axis==='score'?'一睡分数':'卡比兽能量';
      paint(30,206,900,h-282,'white');
      text(mapName(r.map)+'   ·   '+f(r.energy)+' 能量   ·   '+pair(r)+' 分',63,260,24,'#23345c',800,'left',570);
      text(display(r),897,264,36,'#2c55be',950,'right',254);
      const b=[114,305,859,610];
      const mkx=i=>axes.length===1?(b[0]+b[2])/2:b[0]+(b[2]-b[0])*i/(axes.length-1);
      const ymax=Math.min(isPercent(metric)?1:Infinity,Math.max(.0001,value(top(visible,value))*1.06));
      const mky=n=>b[3]-(b[3]-b[1])*n/ymax;
      for(let i=0;i<5;i++){
        const z=ymax*i/4;
        paint(b[0],mky(z),b[2]-b[0],1,'#d1dff1',0);
        text(isPercent(metric)?f(z*100,2)+'%':z>=1e4?formatEnergy(z):f(z,2),b[0]-8,mky(z)+6,17,'#435783',700,'right',76);
      }
      for(let i=0;i<Math.min(axes.length,6);i++){
        const j=axes.length===1?0:Math.round(i*(axes.length-1)/Math.min(5,axes.length-1));
        text(formatX(axes[j]),mkx(j),b[3]+32,18,'#526890',700,'center',124);
      }
      for(const [m,line] of grouped){
        ctx.lineWidth=4;ctx.strokeStyle=color(m);ctx.beginPath();
        axes.forEach((k,i)=>{if(line.has(k))ctx.lineTo(mkx(i),mky(value(line.get(k))))});
        ctx.stroke();
        if(line.has(point))paint(mkx(index)-7,mky(value(line.get(point)))-7,14,14,color(m),7);
      }
      text(label+(includeChoice?'   ·   各档最优':''),480,686,19,'#536687',700,'center');
      lines.forEach((a,i)=>{
        const x=i%2?501:64,y=733+Math.floor(i/2)*58;
        paint(x,y-18,18,18,color(a.map),9);
        text(mapName(a.map),x+33,y,22,'#354776',800);
        text(display(a),x+368,y,24,color(a.map),900,'right',160);
      });
      if(detailed){
        const fields=spawn?['chance','targetCount','targetCandy']:['shards','exp','candy'];
        if(!fields.includes(metric))fields[2]=metric;
        if(grouped.size>4)fields.splice(0,3,metric);
        const area=744/grouped.size,cw=area/fields.length;
        const members=Array.from(grouped.keys());
        const y=base-50,head=y+92;
        text(label,58,y+52,17,'#405680',800,'left',95);
        members.forEach((m,j)=>{
          const mid=163+(j+.5)*area;
          text(mapName(m),mid,y+30,grouped.size>6?15:21,color(m),900,'center',area-8);
          fields.forEach((k,i)=>text(k==='chance'?'相遇率':k==='items'?'研究物品':k==='total'?'碎片 + EXP':k===metric?title():titles[k],163+area*j+cw*(i+.5),y+63,16,'#546489',800,'center',cw-9));
        });
        axes.forEach((x,i)=>{
          const lineY=head+i*rowHeight;
          if(i%2===0)paint(46,lineY-rowHeight/2,868,rowHeight,'#f0f5ff',5);
          text(axis==='score'?x+' 分':f(x),152,lineY+6,17,'#3f537f',800,'right',100);
          members.forEach((m,j)=>{
            const row=grouped.get(m).get(x);
            if(!row)return;
            fields.forEach((k,n)=>text(display(row,k),163+area*j+cw*(n+.5),lineY+(includeChoice?-3:6),18,
              k===metric?color(m):'#293a61',k===metric?950:700,'center',cw-8));
            if(includeChoice)text(axis==='score'?f(row.energy)+' 能量':pair(row)+' 分',163+area*(j+.5),lineY+17,14,'#657597',700,'center',area-10);
          });
        });
      }
      text('按公开数据估算   ·   游戏实际结果可能不同',48,h-30,18,'#5b6c8d');
      text('SLEEP  ATLAS',904,h-30,20,'#3753b0',950,'right');
      canvas.toBlob(b=>{if(b)download(filename,b)},'image/png');
    }
    root.addEventListener('click',e=>{
      const a=e.target.closest('a[data-draw]');
      if(a){
        if(!e.ctrlKey&&!e.metaKey&&!e.shiftKey)window.atlasDrawOptions=window.AtlasSeries.drawOptions(q,current(),a.dataset.draw==='2');
        return;
      }
      const b=e.target.closest('button[data-cmd]');if(!b)return;
      const [cmd,k]=b.dataset.cmd.split(':');
      switch(cmd){
        case 'metric':metric=k;refresh();break;
        case 'star':star=+k;refresh();break;
        case 'axis':axis=k;slice='best';refresh();break;
        case 'mapline':
          if(hidden.has(+k))hidden.delete(+k);
          else if(grouped.size>1)hidden.add(+k);else return;
          refresh();break;
        case 'select':move(index,+k);break;
        case 'peak':{const r=top(visible,value);move(axes.indexOf(xKey(r)),r.map);break}
        case 'next':move(index+1);break;
        case 'prev':move(index-1);break;
        case 'sort':desc=sort!==k||!desc;sort=k;table();break;
        case 'more':limit+=100;table();break;
        case 'save':png();break;
        case 'sheet':png(true);break;
        case 'csv':csv();break;
      }
    });
    return {render,empty};
  };
})();
