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
  // Tiny island panoramas stay sharp at any pixel ratio, with no network requests.
  const scenery=[
    ['#a8e4fc','#85c69d','#2e996d','M0 33V21Q16 8 49 22Q98 8 140 23V33','M0 33V29Q31 20 92 28L96 18L100 26L105 13L111 26Q125 22 140 20V33'],
    ['#9ce3ff','#29acd3','#ffe2a0','M0 33V17H140V33','M0 33V19Q36 20 67 27T140 23V33M16 23q0-10 6-13l-10 1q4-6 10-3q3-6 9-5l-6 5q10-2 11 5l-11-3q-6 4-6 15'],
    ['#ffce9d','#d88e69','#864c43','M0 33V7L33 15L49 22L100 7L140 1V33','M0 33V16L18 15L38 25L86 28L104 15L125 17L140 5V33M97 33Q110 9 121 33Z'],
    ['#c0d6ff','#879fc8','#fff','M0 33V20L38 6L60 20L85 11L106 19L120 9L140 16V33','M0 33V28L20 23L38 6L53 18L40 14L33 19L31 15L21 23L84 28L115 20L120 9L125 20L140 21V33'],
    ['#e0c8fc','#757bc1','#4bc3dd','M0 33V14L12 17L21 10L29 18L58 20L76 17L90 10L110 21L140 11V33','M0 33V21H140V33M14 25h23v1H14ZM39 27h16v1H39Z'],
    ['#ffdf97','#d39550','#836281','M0 33V24L35 20L75 25V18H85V8H91V21H96V4H102V24L140 20V33','M0 33V27L26 24V16L35 20V16L46 21V27L89 25H111V18H121V25H140V33'],
    ['#ffe2b4','#f09a59','#b24a36','M0 33V11H25L29 21L62 23L86 19L92 12L112 12L119 6L140 4V33','M0 33V18L20 21L27 29L75 31L107 23L116 16H132L140 9V33']
  ];
  function panorama(i){
    const [sky,hill,land,back,front]=scenery[i%7],expert=i>=7;
    return '<svg class="rs-scenery" viewBox="0 0 140 32" preserveAspectRatio="none" aria-hidden="true"><path fill="'+(expert?'#494d98':sky)+'" d="M0 0h140v32H0z"/><circle cx="63" cy="13" r="8" fill="#fff4bd"/>'+
      (expert?'<circle cx="67" cy="10" r="7" fill="#494d98"/><path stroke="#fff" d="M37 5v6m-3-3h6M79 8v6m-3-3h6"/>':'<path d="M12 10h10q6-9 13 0h6M98 11h13q3-6 10 0h7" fill="#fff" stroke="#fff" stroke-width="3" stroke-linecap="round" opacity=".65"/>')+
      '<path fill="'+hill+'" d="'+back+'"/><path fill="'+land+'" fill-rule="evenodd" d="'+front+'"/></svg>';
  }
  const sleepIcon=i=>'<span class="rs-sleep-mark" aria-hidden="true">'+['Z','Zᶻ','Zᶻᶻ','?'][i]+'</span>';
  const paths={
    energy:'M12 2c1 6-6 6-4 11-2 0-3-2-3-2-3 7 3 11 7 11s9-4 7-10c-1-4-4-7-7-10ZM12 15q-5 7 0 7t0-7Z',
    map:'M3 6l6-3 6 3 6-3v15l-6 3-6-3-6 3ZM9 3v15m6-12v15',
    score:'M20 14A9 9 0 0 1 10 3a9 9 0 1 0 10 11ZM17 2v6m-3-3h6',
    plus:'M12 5v14M5 12h14',minus:'M5 12h14',clear:'M6 6l12 12M18 6 6 18',
    arrow:'M5 12h14m-6-6 6 6-6 6',down:'m6 9 6 6 6-6',reset:'M3 4v6h6M4 10a8.5 8.5 0 1 1 1 6',
    sliders:'M2 7h4m4 0h12M2 17h12m4 0h4M6 7a2 2 0 1 0 4 0 2 2 0 1 0-4 0m8 10a2 2 0 1 0 4 0 2 2 0 1 0-4 0',
    event:'M12 2q1 9 10 10-9 1-10 10-1-9-10-10 9-1 10-10ZM4 3v5M1.5 5.5h5',
    sheet:'M5 3h10l4 4v14H5zM14 3v5h5M8 12h8M8 16h8',
    table:'M3 4h18v16H3zM3 10h18M9 10v10M3 15h18',
    bag:'M6 8h12l3 12H3zM9 8V6a3 3 0 0 1 6 0v2M10 13h4',
    target:'M12 2v4m0 12v4M2 12h4m12 0h4M4 12a8 8 0 1 1 16 0 8 8 0 1 1-16 0M10 12a2 2 0 1 0 4 0 2 2 0 1 0-4 0',
    dice:'M6 3h12a3 3 0 0 1 3 3v12a3 3 0 0 1-3 3H6a3 3 0 0 1-3-3V6a3 3 0 0 1 3-3M8 8h.3M15.7 8h.3M12 12h.3M8 16h.3M15.7 16h.3',
    diamond:'M7 4h10l5 6-10 11L2 10zM2 10h20M12 4l-5 6 5 11 5-11z',
    people:'M9 4a4 4 0 1 0 0 8 4 4 0 0 0 0-8ZM2 20a7 6 0 0 1 14 0m0-15a3.5 3.5 0 0 1 0 7m2 2q4 1 4 6',
    candy:'M8 8a5.6 5.6 0 1 1 8 8 5.6 5.6 0 1 1-8-8M7 12l-5 1 1 3-1 3 4 1 3 2 3-5M12 7l3-5 3 2 4 1-1 3 1 3-5 1M7 11l6 6M11 7l6 6',
    star:'M12 2l3 6 7 1-5 5 1 7-6-3-6 3 1-7-5-5 7-1z',
    up:'M12 20V4M5 11l7-7 7 7',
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
  const number=(key,name,min,max,v,step=1)=>'<input aria-label="'+name+'" data-field-label="'+name+'" data-k="'+key+'" type="number" min="'+min+'" max="'+max+'" step="'+step+'" value="'+v+'" inputmode="'+(step<1?'decimal':'numeric')+'">';
  const stepper=(key,name,min,max,v,step=1,slide=false)=>'<div class="rs-stepper"><div><b>'+name+'</b><span>'+tab('minus:'+key,svg('minus')+'<i>降低'+name+'</i>')+
    number(key,name,min,max,v,step)+tab('plus:'+key,svg('plus')+'<i>提高'+name+'</i>')+'</span></div>'+
    (slide?'<input aria-label="滑动调节'+name+'" data-slider="'+key+'" type="range" min="'+min+'" max="'+max+'" value="'+v+'" step="'+(step<1?step:1)+'">':'')+'</div>';
  const toggle=(k,t)=>'<label class="rs-check"><input type="checkbox" data-k="'+k+'"><span>'+t+'</span></label>';
  const select=(k,n,opts)=>'<label class="rs-control"><span>'+n+'</span><select data-k="'+k+'">'+opts+'</select></label>';
  const details=(k,n,body,more='')=>'<details class="rs-fold"><summary>'+svg(k)+n+'<small data-more="'+k+'">'+more+'</small>'+svg('down')+'</summary><div>'+body+'</div></details>';
  const state=new Map();
  const weekdays=['一','二','三','四','五','六','日'];
  const noIncense=()=>({incense:0,luck:false,focus:false,days:[7]});
  const kindCount=plan=>Number(!!plan.incense)+Number(plan.luck)+Number(plan.focus);
  const scents=(i)=>'<div class="rs-scent" data-session="'+i+'">'+
    '<div class="rs-scent-head"><b>'+(i?'二睡':'一睡')+'</b>'+tab('scentClear:'+i,'清空')+'</div>'+
    '<div class="rs-scent-row">'+tab('scentPick:'+i,'')+
    tab('luck:'+i,'<img width="38" height="38" alt="" src="./assets/shop/item-2.webp"><b>幸运熏香</b><small>碎片 ×2</small>')+
    tab('focus:'+i,'<img width="38" height="38" alt="" src="./assets/shop/item-1.webp"><b>专注熏香</b><small>研究 EXP ×2</small>')+'</div>'+
    '<div class="rs-days" hidden><span>使用日</span>'+weekdays.map((v,d)=>tab('day:'+i+':'+(d+1),v)).join('')+tab('week:'+i,'全周')+'</div><p class="rs-hint rs-inc-note" hidden></p></div>';
  const IDLE='计算';
  const islandsTop=()=>'<nav class="rs-switch" aria-label="相遇概率工具"><a href="#encounter">'+svg('table')+'快速查表</a><a href="#spawn" aria-current="page">'+svg('chart')+'实时计算</a><a href="#map-rewards" data-carry>'+svg('map')+'地图奖励</a><a href="#draw">'+svg('dice')+'抽取睡姿</a></nav>';
  function build(id){
    const root=document.getElementById(id), spawn=id==='spawn';
    let pickedMap=1,pickerIndex=-1,plans=[noIncense(),noIncense()];
    let target=1,boosts={},itemOverrides={},worker=null,running=false,ticket=0,settings=null,result=[];
    const $=s=>root.querySelector(s), all=s=>[...root.querySelectorAll(s)], el=k=>$('[data-k="'+k+'"]');
    const input=k=>el(k).type==='checkbox'?el(k).checked:el(k).type==='number'?el(k).valueAsNumber:el(k).value;
    const set=(k,v)=>{if(el(k).type==='checkbox')el(k).checked=!!v;else el(k).value=v};
    const show=(selector,b)=>$(selector).hidden=!b;
    const txt=(selector,text)=>$(selector).textContent=text;
    const header=spawn?'<div class="night-banner nb-encounter"><div class="night-copy"><h1>宝可梦出现率</h1><p>选择目标和岛屿，比较不同睡眠安排下的相遇机会。</p></div></div>'+islandsTop():'';
    root.innerHTML=header+'<div class="rs-shell"><form class="rs-settings" novalidate>'+
      '<div class="rs-title"><h2><i>'+svg('sliders')+'</i>'+(spawn?'相遇条件':'研究条件')+'</h2>'+tab('reset',svg('reset')+'重置')+'</div>'+
      (spawn?'<div class="rs-target"><button type="button" data-cmd="pick" aria-haspopup="dialog"></button>'+select('star','目标睡姿',opt(0,'全星级',0)+[1,2,3,4].map(i=>opt(i,i+' 星')).join(''))+'</div>':'')+
      '<div class="rs-topline"><b>'+svg('map')+'研究地图</b><span class="rs-map-label"></span></div><div class="rs-maps" role="group" aria-label="研究地图，单选"></div>'+
      '<div class="rs-topline"><b>'+svg('score')+'睡眠类型</b></div><div class="rs-types">'+names.map((v,i)=>tab('type:'+i,sleepIcon(i)+v)).join('')+'</div>'+
      '<div class="rs-ranges"><div class="rs-topline"><b>'+svg('energy')+'卡比兽能量</b><span>'+tab('point','只算一个能量值')+'</span></div>'+
      stepper('min','最小',0,1000000000,spawn?10000:100000,1,true)+stepper('max','最大',0,1000000000,spawn?200000:300000,1,true)+stepper('steps','精细度',1,200,10,1,true)+
      '<p class="rs-hint rs-energy-tip"></p></div>'+
      '<div class="rs-plan"><div class="rs-topline"><b>'+svg('score')+'睡眠安排</b></div>'+select('mode','睡眠分割模式',options(modes,'single'))+stepper('score','一睡分数',1,100,100,1,true)+stepper('second','二睡分数',1,99,70,1,true)+stepper('interval','间隔分数',1,100,10,1,true)+
      select('sleep2','二睡类型',opt('','同一睡')+types.map((v,i)=>opt(v,names[i])).join(''))+
      '<p class="rs-hint rs-score-tip"></p>'+stepper('dp','睡意之力倍率 (%)',1,1000,100,1,true)+
      '<div class="rs-presets">'+[100,150,200,250,300,400].map(v=>tab('dp:'+v,'×'+v/100)).join('')+'</div></div>'+
      '<div class="rs-toggles">'+toggle('camp','好露营券额外抽选')+toggle('mixed','活动混池')+(spawn?'':toggle('weekly','每周奖励 · 线性增长'))+'</div>'+
      '<div class="rs-season"><div class="rs-topline"><b>'+svg('star')+'活动加成</b>'+tab('season','应用今日活动')+'</div>'+select('holiday','活动预设',opt(0,'自定义 / 无活动')+opt(2,'佳节 2026 · 碎片 ×2')+opt(3,'佳节 2026 · 碎片 ×3')+opt(11,'新年 2027 · 第一周')+opt(12,'新年 2027 · 1 月 1 日')+opt(13,'新年 2027 · 1 月 2、3 日')+opt(14,'新年 2027 · 第二周'))+
        '<p class="rs-hint rs-preset-tip" hidden></p></div>'+
      '<div class="rs-perfumes"><div class="rs-topline"><b>'+svg('event')+'使用熏香</b><span class="rs-consumption"></span></div>'+scents(0)+scents(1)+'</div>'+
      '<div class="rs-impact" role="status"></div>'+
      details('event','活动与出现率加成',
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
      '<div class="rs-run">'+tab('results',svg('chart')+'看结果')+'<button type="submit">'+svg('calc')+'<span>'+IDLE+'</span></button>'+tab('stop','停止')+'</div></form>'+
      '<div class="rs-results"><div class="rs-status" role="status" hidden><div><b>计算中</b><span></span></div><progress max="1"></progress></div>'+
      '<div class="rs-dirty" hidden>条件已更改，图表仍为上次结果。'+tab('again',svg('calc')+'重新计算')+'</div><div class="rs-content"></div></div></div>'+
      '<details class="rs-notes" id="'+id+'-notes"><summary>计算方法、资料与限制</summary>'+
      '<p>睡意之力 = 该次卡比兽能量 × 睡眠分数 × 倍率。解锁段位只看能量。精细度表示等分段数，包含两个端点。二睡按先后顺序抽选，露营券仅在一睡追加，第 11 只起糖果按 1 颗，碎片和研究 EXP 按折减规则计算。每周模式按周末能量的 1/7 至 7/7 逐日计算。</p>'+
      '<p>每觉可设置一种宝可梦熏香、幸运熏香和专注熏香。宝可梦熏香追加一次指定物种的抽选。幸运使梦之碎片翻倍，专注使研究 EXP 翻倍。分睡时只影响使用的那一觉。周模式默认周日用香，可切换指定日期或全周。</p>'+
      '<p>好眠日睡意倍率和活动碎片加成可同时生效。相同种类的活动加成只取最高值，再乘熏香效果。佳节 2026 周模式包含好眠日的睡意倍率，手动倍率用于整周。好眠日的帮手睡眠 EXP 不计为研究 EXP。</p>'+
      '<p>每次抽选依照地图、睡眠类型、剩余睡意之力和限定条件筛选。活动混池默认保留 30% 同型普通位，向下取整。宝睡计算器规则将 70% 混合位向下取整，余下为同型。额外抽选不消耗普通位预算。没有特征使用全类型池。至少一次的概率与平均只数分别计算，二睡的两次相遇按独立事件合并。</p>'+
      '<p>概率树精确模式按选定规则展开，聚类模式会合并相近预算。蒙特卡洛可设置重复次数与随机种子，低概率目标建议提高次数。公开数据模式按两座 EX 岛各自的消耗和奖励表计算。萌绿 EX 有 12 条、天青 EX 有 41 条睡姿奖励缺少完整可靠的数值，部分按相近档位估算。旧图对照固定在 2026 年 12 月 11 日，宝睡计算器规则采用统一 EX 消耗，二者都使用常规奖励。三种规则的末位候选与权重假设有差异。活动加成使用相对权重，不等于最终概率倍数。游戏未公开所有权重，结果为模型估计。</p>'+
      '<p>研究物品随活动而变，默认未计。使用率取各次消耗占睡意之力的均值。只收录具有公开解锁条件的睡姿，同一睡姿的体型变种合并。梦幻、达克莱伊和万圣节紫色外观没有独立的常规抽选表。佳节预设限萌绿之岛和萌绿之岛 EX，按 2026 年佳节周周五、周日三倍，其余两倍。自定义活动请先核对适用岛屿。</p>'+
      '<p><a href="https://github.com/bennyhe/pokeSleepCalc/tree/main/src/config" target="_blank" rel="noopener">宝睡计算器公开配置</a> · <a href="https://pks.raenonx.cc/zh/docs/view/mechanics/rolling-sleep-styles-dpr" target="_blank" rel="noopener">RaenonX 抽选说明</a> · <a href="https://www.pokemonsleep.net/zh/news/343734363633303739323932393630373731/" target="_blank" rel="noopener">佳节公告</a> · <a href="https://www.pokemonsleep.net/zh/news/343732313738363533353737333437303737/" target="_blank" rel="noopener">新年公告</a> · <a href="https://www.pokemonsleep.net/zh/news/343431343030363832353337323837363832/" target="_blank" rel="noopener">熏香规则</a> · <a href="https://www.pokemonsleep.net/zh/news/343731383030313635353336313034343530/" target="_blank" rel="noopener">好眠日</a> · <a href="./research-model.md" target="_blank" rel="noopener">模型与验证</a></p></details>'+
      '<dialog class="rs-picker" aria-label="选择目标宝可梦"><div><b>选择宝可梦</b>'+tab('close',svg('clear')+'<i>关闭</i>')+'</div><label>'+svg('find')+'<input type="search" placeholder="名称、英文名或图鉴编号" aria-label="查找宝可梦"></label><div class="rs-pick-fast"></div><section></section></dialog>';
    const chart=window.AtlasResearchChart($('.rs-content'),spawn,{svg,f,icon,mapName,maps,mapColors,models,byId,tab,types,names});
    const form=$('form'), stop=$('[data-cmd="stop"]'), submit=$('[type="submit"]');
    stop.hidden=true;
    let sleep=types[0],point=false;
    const jumpTo=node=>{
      const y=node.getBoundingClientRect().top+window.scrollY-(innerWidth<760?74:94);
      window.scrollTo({top:Math.max(0,y),behavior:'instant'});
    };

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
        let eligible=[...new Set([...meta.common,...(check?.checked?meta.special:[])])];
        if([2,3].includes(+input('holiday'))){
          const festive=eligible.filter(m=>m===1||m===10001);
          if(festive.length)eligible=festive;
        }
        if(!eligible.includes(pickedMap))pickedMap=eligible[0]||mapList()[0];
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
      const available=[...new Set([...mapList(),pickedMap])];
      const rank=(m,value)=>islands[m].levels.findLast(l=>l[1]<=value)?.[0]||'—';
      const items=available.map(m=>{
        const a=rank(m,input('min')),b=rank(m,input('max'));
        return '<button type="button" data-cmd="map:'+m+'" style="--map:'+mapColors[maps.indexOf(m)]+'" aria-pressed="'+(m===pickedMap)+'">'+panorama(maps.indexOf(m))+'<b>'+mapName(m)+'</b><small>'+a+(point||a===b?'':' → '+b)+'</small></button>';
      });
      const focus=document.activeElement?.dataset.cmd;
      $('.rs-maps').innerHTML=items.join('');
      if(focus?.startsWith('map:'))$('[data-cmd="'+focus+'"]')?.focus({preventScroll:true});
      txt('.rs-map-label',mapName(pickedMap));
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
    const {seasonPreset,seasonSettings}=window.AtlasSeries;
    function seasonAction(){
      const preset=seasonPreset();
      const button=$('[data-cmd="season"]');
      button.hidden=!preset;
      button.setAttribute('aria-pressed',String(!!preset&&preset===+input('holiday')));
    }
    document.addEventListener('atlas:camp-day',seasonAction);
    function seasonBoosts(v){
      const rows=seasonSettings(v,pickedMap,input('profile')).boosts;
      return Object.fromEntries(Object.entries(rows).filter(([id])=>byId.has(+id)));
    }
    function holiday(){
      const v=+input('holiday'),{small,mid,large,include}=extra.holiday;
      const w=input('profile')==='rice'?[4,6,9]:[3,6,12];
      boosts={};
      if(v>10){
        boosts=seasonBoosts(v);
      }else if(v)[small,mid,large].forEach((ids,i)=>ids.forEach(k=>boosts[k]=w[i]));
      all('[data-extra]').forEach(b=>b.checked=v&&v<=3&&include.includes(+b.dataset.extra));
      set('mixed',!!v);
      set('itemIdType',v>10?107:0);
      set('shardBonus',v>10?(v===14?1.5:1):v||1);
      // The player's separate Good Sleep Day setting survives every preset change.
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
      return {maps:[pickedMap],mode,min,max,steps:point?1:input('steps'),opts,
        incenses:plans.slice(0,mode.startsWith('dual')?2:1).map(s=>({...s,days:s.days.slice()})),
        score:['single','dual'].includes(mode)?input('score'):100,
        second:mode==='dual'?input('second'):0,interval:mode.endsWith('Step')?input('interval'):10,
        sleep2:mode.startsWith('dual')?input('sleep2'):'',weekly:!spawn&&input('weekly'),
        holiday:+input('holiday')<=3?+input('holiday'):0,newYear:+input('holiday')>10?+input('holiday'):0,shardBonus:input('shardBonus'),candyBonus:input('candyBonus'),expBonus:input('expBonus'),seed:input('seed')};
    }
    function validate(q){
      for(const t of all('input[data-k][type=number]')){
        if(t.closest('[hidden]')||['upId','weight'].includes(t.dataset.k))continue;
        if(t.value===''||!t.validity.valid)throw Error(t.dataset.fieldLabel+'需在 '+t.min+' 至 '+t.max+' 之间。');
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
      $('[data-cmd="point"]').innerHTML=point?svg('chart')+'切换区间':svg('target')+'切换单点';
      el('min').closest('.rs-stepper').querySelector('b').textContent=point?'当前能量':'最小';
      const event=+input('holiday');
      seasonAction();
      if(event>10&&(!k||k==='map'||k==='target'))boosts=seasonBoosts(event);
      const weekly=!spawn&&input('weekly');
      show('.rs-preset-tip',!!event);
      const festive=event>0&&event<=3,validMap=[1,10001].includes(pickedMap);
      const area=validMap?(weekly?'周五、周日碎片 ×3，其余 ×2。':'佳节碎片 ×'+event+'，可与好眠日叠加。'):'佳节加成仅在萌绿之岛与萌绿 EX 生效，本岛只计独立加成。';
      txt('.rs-preset-tip',festive?area+(weekly?'已计好眠日，周三、周五睡意 ×1.5，周四 ×2。':''):
        '美梦币仅计首场。'+(event===14?'第二周碎片 ×1.5。':'第一周首场糖果 ×1.5。'+(weekly?'周五睡意 ×3，周末 ×1.5。':event===12?'睡意 ×3。':event===13?'睡意 ×1.5。':''))+
        '相同加成取较高倍率。相遇提升按模型权重模拟，官方未公布具体倍率。');
      $('.rs-preset-tip').classList.toggle('rs-outside',festive&&!validMap);
      show('.rs-mc',input('model')==='mc');
      el('shardBonus').disabled=!!event;
      all('[data-cmd^="type:"]').forEach((b,i)=>b.setAttribute('aria-pressed',sleep===types[i]));
      all('[data-cmd^="dp:"]').forEach(b=>b.setAttribute('aria-pressed',+b.dataset.cmd.split(':')[1]===input('dp')));
      if(!k||['min','max','holiday','target','map','point'].includes(k))updateMaps();
      refreshSliders();
      if(!k||!['min','max','score','second','steps','interval','dp'].includes(k))updateChips();
      const q=query();
      renderIncense(q);
      let g;
      try{g=validate(q)}catch{}
      let warning='';
      if(spawn){
        if(!q.opts.mixed&&![byId.get(target).sleep,'无特征'].includes(sleep)&&(!dual||!['无特征',byId.get(target).sleep].includes(q.sleep2)))warning='当前睡眠类型与目标不同，未开启活动混池时相遇率为零。';
        if(!q.opts.include.includes(target)&&!info[target].common.includes(pickedMap))warning='目标在所选地图仅限活动出现，请在活动睡姿覆写中勾选。';
        if(!mapList().includes(pickedMap))warning='目标不在本岛常规睡姿表，请更换地图或选择宝可梦熏香。';
        if(q.incenses.some(s=>s.incense===target))warning='宝可梦熏香会额外引来一只目标，指定星级仍需单独计算。';
        if(q.opts.asOf&&extra.released?.[target]>q.opts.asOf&&!q.incenses.some(s=>s.incense===target))warning='旧图对照的日期早于该宝可梦登场，请切换到公开数据。';
      }
      txt('.rs-energy-tip',g?(q.weekly?'按周末能量计算 · ':'')+(point?'能量 '+f(q.min):f(q.min)+' – '+f(q.max)+' · '+g.energies.length+' 个采样点'):'请检查输入区间');
      txt('.rs-score-tip',!g?'':g.scores.length>1?g.scores.length+' 组分数，按睡眠先后分别计算。':multi?g.scores[0].filter(Boolean).join(' + ')+' 分':dual?'一睡 '+q.score+' 分 + 二睡 '+q.second+' 分，全天共 '+(q.score+q.second)+' 分。':'约 '+Math.floor(Math.round(q.score*51/10)/60)+' 小时 '+Math.round(q.score*51/10)%60+' 分钟');
      txt('.rs-budget',(warning?warning+' ':'')+(g?f(g.sessions)+' 次研究'+(q.opts.model==='mc'?' · 各模拟 '+f(q.opts.samples)+' 次':q.opts.model==='exact'?' · 高能量可能耗时较长':' · 合并相近预算估算')+(g.sessions>2000?'，建议缩小计算范围或先做单点比较。':''):'请检查分数或计算条件。'));
      show('.rs-dirty',!!settings&&JSON.stringify(settings)!==JSON.stringify(q));
    }
    function update(k){
      show('.rs-msg',false);
      if(k==='holiday'||(k==='profile'&&+input('holiday')))holiday();
      else if(['extra','up','delUp','allUp','mixed','itemIdType'].includes(k)&&+input('holiday'))set('holiday',0);
      scoresChanged(k);sync(k);
    }
    function incenseList(){
      return new Map(window.AtlasResearch.incenses({map:pickedMap,profile:input('profile'),
        asOf:input('profile')==='reference'?'2026-12-11':undefined,include:availableExtras()}).map(s=>[+s.id,s]));
    }
    function renderIncense(q){
      const dual=q.incenses.length>1;
      const choices=q.incenses.some(s=>s.incense)?incenseList():null;
      const rates=window.AtlasSeries.sessionRates;
      let cost=0;
      show('[data-session="1"]',dual);
      q.incenses.forEach((s,i)=>{
        const action=k=>'[data-cmd="'+k+':'+i+'"]',region='[data-session="'+i+'"] ';
        const p=byId.get(s.incense),count=kindCount(s);
        const trigger=$(action('scentPick'));
        trigger.innerHTML=(p?icon(p.id,38):'<img alt="" width="38" height="38" src="./assets/shop/vessel-normal.png">')+
          '<b>'+(p?p.name:'宝可梦熏香')+'</b><small>'+(p?'更换或移除':'选择宝可梦')+'</small>';
        trigger.setAttribute('aria-haspopup','dialog');
        for(const k of ['scentPick','luck','focus']){
          const b=$(action(k));
          b.setAttribute('aria-pressed',!!s[k==='scentPick'?'incense':k]);
          b.setAttribute('aria-label',(i?'二睡':'一睡')+' · '+(window.AtlasLocale?.source?.(b.querySelector('b'))??b.querySelector('b').textContent)+(k==='scentPick'&&p?'的熏香':''));
        }
        show(region+'.rs-scent-head',dual||!!count);
        txt(region+'.rs-scent-head b',dual?(i?'二睡':'一睡')+' · '+count+' / 3':'已选 '+count+' 种');
        show(action('scentClear'),!!count);
        show(region+'.rs-days',q.weekly&&!!count);
        for(let d=1;d<=7;d++)$('[data-cmd="day:'+i+':'+d+'"]').setAttribute('aria-pressed',s.days.includes(d));
        $(action('week')).setAttribute('aria-pressed',s.days.length===7);
        const entry=choices?.get(s.incense);
        const note=p&&!entry?.available?(entry?.note||'本岛尚未核实可用性，仅作模拟。'):p&&entry?.status==='event'?entry.note:'';
        show(region+'.rs-inc-note',!!note);
        txt(region+'.rs-inc-note',note||'');
        cost+=count*(q.weekly?s.days.length:1);
      });
      txt('.rs-consumption',cost?(q.weekly?'本周':'当天')+'共 '+cost+' 个':'每次最多 3 个');
      const mult=v=>Number.isFinite(v)?'×'+f(v,2):'—';
      const describe=(d,second)=>{
        const r=rates(q,pickedMap,d,second);
        return [mult(r.dp),mult(r.shards),mult(r.exp)];
      };
      const table=[];
      for(let d=1;d<=(q.weekly?7:1);d++){
        const a=describe(d,false),b=dual?describe(d,true):a;
        if(q.weekly)table.push(['周'+weekdays[d-1],...a.map((v,j)=>v===b[j]?v:v+' / '+b[j])]);
        else if(dual)table.push(['一睡',...a],['二睡',...b]);
        else table.push(['本次',...a]);
      }
      $('.rs-impact').innerHTML='<div><span>生效倍率</span><span>睡意之力</span><span>碎片</span><span>研究 EXP</span></div>'+
        table.map(row=>'<div>'+row.map((t,i)=>'<b'+(i&&t!=='×1'?' class="rs-bonus"':'')+'>'+t+'</b>').join('')+'</div>').join('')+
        (q.weekly&&dual?'<small>同一格内依次为一睡 / 二睡。</small>':'');
    }
    function openPicker(i){
      pickerIndex=i;
      const d=$('.rs-picker'),label=i<0?'选择目标宝可梦':(i?'二睡':'一睡')+' · 宝可梦熏香';
      d.setAttribute('aria-label',label);
      d.querySelector('div b').textContent=label;
      d.querySelector('input').value='';
      d.querySelector('.rs-pick-fast').innerHTML=i<0?'':tab('scent:0','不使用')+(spawn?tab('scent:'+target,'选当前目标 · '+byId.get(target).name):'');
      filterList();
      d.showModal();d.querySelector('section').scrollTop=0;
    }
    const normalizeName=s=>String(s??'').normalize('NFKC').replace(/\s/g,'').toLowerCase();
    function filterList(){
      const input=normalizeName($('.rs-picker input').value),needle=input.replace(/^#/,'');
      const exact=/^(?:#|0)\d+$/.test(input);
      const values=dex.filter(p=>exact?+p.number===+needle:
        !needle||[p.name,p.english,p.traditional,p.number,window.AtlasLocale?.t?.(p.name)].some(n=>normalizeName(n).includes(needle)));
      const picking=pickerIndex>=0,choices=picking?incenseList():null;
      const selected=picking?plans[pickerIndex].incense:target;
      const status=p=>choices?.get(+p.id);
      const order=p=>status(p)?.available?0:status(p)?.status==='event'?1:status(p)?.status==='other'?2:3;
      if(picking)values.sort((a,b)=>order(a)-order(b));
      $('.rs-picker section').innerHTML=values.map(p=>'<button type="button" data-cmd="'+(picking?'scent:':'target:')+p.id+'" aria-pressed="'+(+p.id===selected)+'">'+
        icon(p.id,44).replace('<img','<img loading="lazy"')+'<span><small>#'+p.number+' · '+(picking?['本岛可用','活动限定','其他岛屿','假设试算'][order(p)]:p.sleep)+'</small>'+p.name+'</span></button>').join('')||'<p>未找到匹配的公开睡姿。</p>';
    }
    function defaults(){
      form.reset();pickedMap=1;plans=[noIncense(),noIncense()];sleep=types[0];boosts={};itemOverrides={};point=false;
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
      plans=[0,1].map(i=>values.incenses?.[i]?{...values.incenses[i],days:values.incenses[i].days.slice()}:noIncense());
      pickedMap=maps.includes(values.maps[0])?values.maps[0]:mapList()[0];
      sync();
    }
    function finish(){
      worker?.terminate();worker=null;running=false;
      submit.disabled=false;stop.hidden=true;show('[data-cmd="results"]',true);show('.rs-status',false);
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
      stop.hidden=false;submit.disabled=true;show('[data-cmd="results"]',false);
      txt('[type="submit"] span','计算中');
      form.querySelectorAll('input,select,button').forEach(n=>{if(!n.disabled&&n!==stop){n.dataset.rsLocked='1';n.disabled=true}});
      chart.empty('');
      show('.rs-status',true);
      if(manual&&matchMedia('(max-width:925px)').matches)jumpTo($('.rs-run'));
      function report({value=0,batch=[],done=false,error:msg}){
        if(ticket!==current||!running)return;
        for(const r of batch)result.push(r);
        const pct=Math.min(100,value/g.sessions*100);
        txt('.rs-status span',f(Math.floor(value))+' / '+f(g.sessions)+' · '+f(pct,1)+'%');
        $('.rs-status progress').value=pct/100;
        if(done||msg){
          finish();
          if(msg)error(msg);
          if(result.length){
            chart.render(result,q,!!msg);
            if(manual&&!root.closest('[hidden]')&&root.getClientRects().length)jumpTo($('.rs-results'));
          }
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
    $('.rs-picker input').addEventListener('input',filterList);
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
        case 'results':jumpTo($('.rs-results'));return;
        case 'edit':jumpTo(form);return;
        case 'reset':defaults();calculate(false);return;
        case 'season':{
          const preset=seasonPreset();
          if(preset){set('holiday',preset);update('holiday');calculate(false);}
          return;
        }
        case 'again':calculate();return;
        case 'stop':abort();return;
        case 'pick':openPicker(-1);return;
        case 'scentPick':openPicker(n);return;
        case 'scent':plans[pickerIndex].incense=n;$('.rs-picker').close();break;
        case 'scentClear':plans[n]=noIncense();break;
        case 'luck':case 'focus':plans[n][k]=!plans[n][k];break;
        case 'day':{
          const d=+b.dataset.cmd.split(':')[2],days=plans[n].days;
          if(days.length===1&&days[0]===d)return;
          plans[n].days=days.includes(d)?days.filter(v=>v!==d):[...days,d].sort((a,b)=>a-b);
          break;
        }
        case 'week':plans[n].days=plans[n].days.length===7?[7]:[1,2,3,4,5,6,7];break;
        case 'target':chooseTarget(n);$('.rs-picker').close();break;
        case 'close':$('.rs-picker').close();return;
        case 'type':sleep=types[n];break;
        case 'point':point=!point;break;
        case 'map':pickedMap=n;break;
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
      const change=window.atlasResearchTarget,other=window.atlasResearchCarry,night=window.atlasFinderPreset;
      window.atlasFinderPreset=null;
      window.atlasResearchTarget=null;window.atlasResearchCarry=null;
      const pose=spawn&&window.atlasStylePreset;
      if(spawn)window.atlasStylePreset=null;
      if(pose&&byId.has(pose.target)&&info[pose.target].common.includes(pose.island)&&
         Number.isSafeInteger(pose.energy)&&pose.energy>=0&&pose.energy<=1e9&&[1,2,3,4].includes(pose.star)){
        // The style book supplies a species and star tier. Keep the player's
        // other research options, including their sleep scores and bonuses.
        abort();chooseTarget(pose.target);pickedMap=pose.island;
        point=true;set('min',pose.energy);set('star',pose.star);
        sync();calculate(false);
      }
      else if(spawn&&change&&byId.has(+change)&&+change!==target){abort();chooseTarget(change);sync();calculate(false)}
      else if(!spawn&&night){
        abort();defaults();
        pickedMap=night.island===8?10001:night.island;
        point=true;sleep=types[['dozing','snoozing','slumbering','balanced'].indexOf(night.type)]||types[3];
        set('min',night.energy);set('score',night.score);
        if(document.querySelector('#night-season-apply[aria-pressed="true"],#night-season:not([hidden]) #night-season-open:not([hidden])')&&seasonPreset()){
          set('holiday',seasonPreset());holiday();
          set('shardBonus',Math.max(input('shardBonus'),night.bonus));
        }else set('shardBonus',night.bonus);
        plans[0].luck=['luck','both'].includes(night.incense);
        plans[0].focus=['focus','both'].includes(night.incense);
        sync();calculate(false);
      }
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
  const language=()=>window.AtlasLocale?.lang||'zh-Hans';
  const tr=s=>window.AtlasLocale?.t?.(s,'charts')??s;
  const original=s=>s;
  const compact=new Intl.NumberFormat('en',{notation:'compact',maximumFractionDigits:2});
  const file=(parts,ext)=>parts.filter(Boolean).join('-').replace(/[<>:"/\\|?*\u0000-\u001f]/g,'_')+'.'+ext;
  const csvRow=values=>values.map(value=>{
    // Commas in translated names and localized incense schedules belong
    // inside a single cell. Never localize machine IDs or numeric fields.
    const s=String(value??'');
    return /[",\r\n]/.test(s)?'"'+s.replaceAll('"','""')+'"':s;
  }).join(',');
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
    const title=(t=original)=>metric==='stars'?t(stars[star]+'预计只数'):t(metric==='items'?itemName():titles[metric]);
    const days=()=>q.weekly?[1,2,3,4,5,6,7]:[1];
    const applicable=()=>!q.holiday||[1,10001].includes(q.maps[0]);
    const schedule=(key,second=false)=>days().map(d=>window.AtlasSeries.sessionRates(q,q.maps[0],d,second)[key]);
    const powers=()=>new Set(schedule('dp'));
    const incenseLabel=(s,t=original)=>{
      const list=[s.incense?byId.get(s.incense)?.name:'',s.luck?'幸运':'',s.focus?'专注':''].filter(Boolean).map(t);
      if(!list.length||!q.weekly)return list.join(' + ');
      const latin=t!==original&&['en','ko'].includes(language());
      const date=s.days.length===7?t('全周'):s.days.map(n=>t('周'+'一二三四五六日'[n-1])).join(latin?', ':'、');
      return list.join(' + ')+(latin?' ('+date+')':'（'+date+'）');
    };
    const scents=(t=original)=>q.incenses.map((s,i)=>{
      const label=incenseLabel(s,t);
      return label&&q.incenses.length>1?t(i?'二睡':'一睡')+' '+label:label;
    }).filter(Boolean).join('  ·  ');
    const metricIcon=k=>svg(({chance:'target',targetCount:'people',targetCandy:'candy',shards:'diamond',total:'energy',exp:'sheet',candy:'candy',items:'bag',stars:'star',count:'people'})[k]);
    const summary=(t=original)=>[
      t(names[types.indexOf(q.opts.sleep)])+(q.sleep2&&q.sleep2!==q.opts.sleep?' / '+t(names[types.indexOf(q.sleep2)]):''),
      q.opts.targetStar?q.opts.targetStar+'★':'',
      powers().size>1?t('睡意按日变化'):t('睡意')+' ×'+f(schedule('dp')[0],2),
      q.weekly&&t('全周'),q.opts.camp&&t('露营券'),q.opts.mixed&&applicable()&&t('混池'),
      q.holiday&&applicable()?t('佳节'):q.newYear?t('新年'):''
    ].filter(Boolean).join(' · ');
    const card=(r,k,label)=>'<span><small>'+label+'</small><b>'+display(r,k)+'</b></span>';
    const xKey=r=>axis==='score'?r.first:r.energy;
    const zKey=r=>axis==='score'?r.energy:r.first;
    const formatEnergy=n=>language()==='en'?compact.format(n):n>=1e8?f(n/1e8,2)+tr('亿'):n>=10000?f(n/10000,2)+tr('万'):f(n);
    // A score point and a minute both use 分 in Chinese.
    const scoreUnit=()=>({en:'pts',ja:'点',ko:'점'})[language()]||'分';
    const formatX=x=>axis==='score'?x+' '+scoreUnit():formatEnergy(x);
    const mainLabel=r=>mapName(r.map)+' · '+f(r.energy)+' 能量 · '+pair(r)+' 分';
    const drawButton=(r,n=1)=>'<a data-draw="'+n+'" href="#draw">'+svg('dice')+(r.second?(n===1?'试抽一睡':'试抽二睡'):'试抽一次')+' '+svg('arrow')+'</a>';
    let listener,resizeFrame=0,drawnWidth=0;
    function empty(message){
      listener?.disconnect();
      cancelAnimationFrame(resizeFrame);
      root.innerHTML=message?'<p class="rs-placeholder"></p>':'';
      if(message)root.firstChild.textContent=message;
    }
    function render(result,settings,incomplete){
      empty('');
      rows=result;q=settings;partial=incomplete;point=null;axis='energy';slice='best';hidden.clear();limit=50;allRows=false;sort='';desc=true;
      const energies=spread(rows,r=>r.energy),scores=spread(rows,r=>r.first);
      if(scores.size>1&&energies.size===1)axis='score';
      root.innerHTML='<article class="rs-dashboard"><header><div><h2><i>'+svg('chart')+'</i>'+(spawn?'相遇结果':q.weekly?'全周研究收益':'单晚研究收益')+'</h2></div><div class="rs-export">'+tab('edit',svg('sliders')+'修改条件')+tab('save',svg('save')+(rows.length===1?'存图':'曲线图'))+tab('sheet',svg('sheet')+'长图')+tab('csv',svg('table')+'CSV')+'</div></header>'+
        '<div class="rs-hilight"></div>'+
        (partial?'<p class="rs-warn">计算已中断，仅展示已完成的 '+f(rows.length)+' 组。峰值仅供参考。</p>':'')+
        '<div class="rs-metrics">'+metrics.map(k=>tab('metric:'+k,metricIcon(k)+'<span>'+({chance:'相遇率',targetCount:'预计只数',targetCandy:'目标糖果',shards:'梦之碎片',total:'碎片 + EXP',exp:'研究 EXP',candy:'全部糖果',items:'活动物品',stars:'星级分布',count:'研究只数'})[k]+'</span>')).join('')+'</div>'+
        '<div class="rs-stars" hidden>'+stars.map((s,i)=>tab('star:'+i,s)).join('')+'</div>'+
        '<div class="rs-key"></div>'+
        '<div class="rs-controls"><div class="rs-axis" '+(scores.size<=1||energies.size===1?'hidden':'')+'>'+tab('axis:energy','按能量')+tab('axis:score','按一睡分数')+'</div><select class="rs-slice" aria-label="切换图表分组"></select>'+
        '<label class="rs-check"><input type="checkbox" class="rs-usage" '+(usage?'checked':'')+'><span>显示使用率</span></label></div>'+
        '<div class="rs-graph" role="slider" aria-label="当前采样点" tabindex="0" aria-valuemin="1"></div>'+
        '<div class="rs-cursor">'+tab('prev','‹<i>上一档</i>')+'<span></span>'+tab('next','›<i>下一档</i>')+'</div>'+
        '<div class="rs-read"></div>'+
        '<div class="rs-caption">'+models[q.opts.model]+' · '+({atlas:'公开数据',rice:'宝睡计算器规则',reference:'旧图对照'}[q.opts.profile])+' · '+f(rows.length)+' 组'+(q.opts.model==='mc'?' · 每组 '+f(q.opts.samples)+' 次':'')+
        '<a href="#'+(spawn?'map-rewards':'spawn')+'" data-carry>'+(spawn?'同条件算地图奖励':'同条件查出现率')+' '+svg('arrow')+'</a></div></article>'+
        '<article class="rs-table-card"><header><h3>'+svg('table')+'数据明细</h3><label class="rs-check"><input class="rs-showall" type="checkbox"><span>全部分组</span></label></header>'+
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
      if(window.ResizeObserver){
        listener=new ResizeObserver(()=>{
          cancelAnimationFrame(resizeFrame);
          resizeFrame=requestAnimationFrame(()=>{
            if(graph.isConnected&&graph.clientWidth>80&&graph.clientWidth!==drawnWidth&&axes.length)plot();
          });
        });
        listener.observe(graph);
      }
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
      $('.rs-dashboard').classList.toggle('rs-single',rows.length===1);
      const art=spawn?icon(q.opts.target,84):metric==='shards'||metric==='exp'?'<img width="78" height="78" src="./assets/shop/research-'+metric+'.png" alt="">':
        '<span class="rs-reward-icon ri-'+metric+'">'+metricIcon(metric)+'</span>';
      $('.rs-hilight').innerHTML='<div><small>'+(spawn?byId.get(q.opts.target).name+' · ':'')+title()+(visible.length===1?'':' · 最高')+'</small><strong>'+display(best)+'</strong><b>'+mainLabel(best)+'</b>'+
        '<span>'+summary()+'</span>'+(scents()?'<span>熏香 · '+scents()+'</span>':'')+'</div>'+
        '<aside><div class="rs-orbit">'+art+'</div>'+(visible.length===1?'':tab('peak',svg('target')+'定位峰值'))+'</aside>';
      const isMissing=metric==='items'&&!q.opts.itemId&&!Object.keys(q.opts.itemOverrides).length&&!q.opts.itemRates.some(Boolean);
      $('.rs-key').textContent=isMissing?'未选择活动研究物品。可展开「奖励加成与研究物品」设置。':
        spawn&&best.chance===0&&metric==='chance'?'没有算出相遇机会。请检查解锁段位、睡眠类型、活动覆写和模拟次数。':
        (metric==='items'?'仅计每天首次研究，缺少掉落记录时按 0 计。':'')+(slice==='best'&&groups.size>1?'每个点取该岛在当前指标下的最高值。':'')+(rows.length>1&&(metric==='usage'||usage)?'虚线表示平均睡意之力使用率。':'')+
        (q.weekly?'试抽使用周日的能量。':'')+(metric==='total'?'假设研究等级已满，研究 EXP 等额转换。':'');
      $('.rs-key').hidden=!$('.rs-key').textContent;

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
      drawnWidth=graph.clientWidth;
      const x0=53,x1=W-(usage?49:15),y0=18,y1=H-34;
      const x=i=>axes.length===1?(x0+x1)/2:x0+(x1-x0)*i/(axes.length-1);
      const peak=Math.max(0.001,value(top(visible,value)));
      const step=10**(Math.floor(Math.log10(peak))-1);
      const ymax=Math.min(isPercent(metric)?1:Infinity,Math.ceil(peak/step/4)*4*step);
      const y=(v,secondary=false)=>y1-v/(secondary?1:ymax)*(y1-y0);
      const parts=['<svg width="100%" viewBox="0 0 '+W+' '+H+'" aria-hidden="true" data-no-translate>'];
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
    // Only the axis labels use language-specific units. Keep selection,
    // filters, table order, scroll position and loaded row count intact.
    document.addEventListener('atlas:translated',()=>{
      if(root.isConnected&&axes.length&&$('.rs-graph'))plot();
    });
    function readout(){
      const items=activeRows(),r=current();
      $('.rs-cursor span').innerHTML='<b>'+f(r.energy)+'</b> 能量 · '+pair(r)+' 分';
      $('[data-cmd="prev"]').disabled=index===0;
      $('[data-cmd="next"]').disabled=index===axes.length-1;
      const sum=r.stars.reduce((a,b)=>a+b,0);
      const starBar='<div class="rs-stack">'+r.stars.map((x,i)=>'<i style="width:'+(x/sum*100)+'%;background:'+starColors[i]+'"></i>').join('')+'</div>';
      $('.rs-read').innerHTML='<div class="rs-selected"><span>'+metricIcon(metric)+title()+'</span><strong>'+display(r)+'</strong></div>'+
        '<div class="rs-detail"><div class="rs-detail-head"><b>'+dot(r.map)+mapName(r.map)+'</b><span>'+f(r.power)+' 睡意之力</span></div>'+
        '<div class="rs-data">'+(spawn?card(r,'chance','相遇率')+card(r,'targetCount','预计只数')+card(r,'targetCandy','目标糖果'):card(r,'shards','梦之碎片')+card(r,'exp','研究 EXP')+card(r,'candy','糖果'))+
        card(r,'usage','平均使用率')+'</div>'+
        (spawn?'<div class="rs-data rs-secondary">'+card(r,'shards','梦之碎片')+card(r,'exp','研究 EXP')+card(r,'candy','全体糖果')+card(r,'count','研究只数')+'</div>':'<div class="rs-data rs-secondary">'+card(r,'total','碎片 + EXP')+card(r,'count','研究只数')+card(r,'items','活动物品')+card(r,'used','消耗睡意之力')+'</div>')+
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
      const pack=(k,second=false)=>schedule(k,second).join(' / ');
      const plans=q.incenses.map(s=>incenseLabel(s,tr));
      const data=rows.map(r=>csvRow([...keys.map(k=>k==='map'?tr(mapName(r.map)):isPercent(k)?(r[k]*100).toFixed(6)+'%':Number(r[k].toFixed(6))),...r.stars.map(v=>Number(v.toFixed(6))),
        tr(spawn?byId.get(q.opts.target).name:'全体'),q.opts.targetStar||tr('全部'),tr(q.opts.sleep),r.second?tr(q.sleep2||q.opts.sleep):'',pack('dp'),
        tr(q.weekly?'每周':'单日'),q.opts.profile,q.opts.model,tr(q.opts.camp?'是':'否'),tr(q.opts.mixed&&applicable()?'是':'否'),
        tr(itemName()),q.opts.asOf||'',tr(q.newYear?(q.newYear===14?'新年第二周':'新年第一周'):q.holiday&&applicable()?'佳节':'自定义'),
        plans[0],plans[1]||'',pack('shards'),pack('exp'),r.second?pack('shards',true):'',r.second?pack('exp',true):'',q.candyBonus*(q.newYear&&q.newYear!==14?1.5:1),r.second?q.candyBonus:'',
        q.opts.model==='mc'?q.opts.samples:'',q.opts.model==='mc'?q.seed:'']));
      data.unshift(csvRow([...keys.map(k=>labels[k]),...stars,'对象','星级','一睡类型','二睡类型','睡意倍率','范围','规则','模型','露营券','混池','物品','对照日期','活动','一睡熏香','二睡熏香','一睡碎片倍率','一睡研究经验倍率','二睡碎片倍率','二睡研究经验倍率','一睡糖果倍率','二睡糖果倍率','模拟次数','随机种子'].map(tr)));
      const filename=file([tr('眠岛手记'),tr(spawn?byId.get(q.opts.target).name:'地图奖励'),partial&&tr('部分')],'csv');
      download(filename,new Blob(['\ufeff'+data.join('\r\n')],{type:'text/csv;charset=utf-8'}));
    }
    async function png(detailed=false){
      const r=current(),lines=activeRows();
      const filename=file([tr('眠岛手记'),title(tr),tr(mapName(r.map)),detailed&&tr('明细')],'png');
      const includeChoice=slice==='best'&&new Set(visible.map(zKey)).size>1;
      const fields=spawn?['chance','targetCount','targetCandy']:['shards','exp','candy'];
      if(!fields.includes(metric))fields[2]=metric;
      if(grouped.size>4)fields.splice(0,3,metric);
      // Three metrics per island would leave 62 px per value in a four-way
      // comparison. Stack the metrics, keeping one column per island instead.
      const stacked=grouped.size>=3&&fields.length>1;
      const rowHeight=stacked?(includeChoice?92:72):includeChoice?56:40;
      const base=795+Math.ceil(lines.length/2)*58;
      const canvas=document.createElement('canvas'),ctx=canvas.getContext('2d'),w=960;
      const fallback=({'zh-Hant':'"PingFang TC", "Microsoft JhengHei"',ja:'"Hiragino Sans", "Yu Gothic"',ko:'"Apple SD Gothic Neo", "Malgun Gothic"'})[language()]||'"PingFang SC", "Microsoft YaHei"';
      const font=(size,bold)=>bold+' '+size+'px Nunito, '+fallback+', sans-serif';
      const measure=(s,size,bold=800)=>{ctx.font=font(size,bold);return ctx.measureText(String(s)).width};
      const split=(s,size)=>{
        const rows=[];
        for(const part of s.split(/\s+·\s+/)){
          const last=rows.length-1,combined=rows[last]+' · '+part;
          if(last>=0&&measure(combined,size)<=860)rows[last]=combined;
          else rows.push(part);
        }
        return rows;
      };
      const info=split(summary(tr)+' · '+tr(models[q.opts.model]),22);
      const shortSunday=({en:'Sun',ja:'日曜'})[language()];
      const incense=scents(s=>s==='周日'&&shortSunday?shortSunday:tr(s));
      const perfume=incense?split(tr('熏香')+' · '+incense,20):[];
      const extra=Math.max(0,info.length+perfume.length-2)*31;
      const h=base+extra+(detailed?150+axes.length*rowHeight:0);
      // Stay below mobile canvas area limits on a grid of up to 201 rows.
      const scale=Math.min(2,Math.sqrt(14000000/(w*h)),15000/h);
      canvas.width=Math.floor(w*scale);canvas.height=Math.floor(h*scale);
      ctx.scale(scale,scale);
      const paint=(x,y,w,h,c,r=24)=>{ctx.fillStyle=c;ctx.beginPath();ctx.roundRect(x,y,w,h,r);ctx.fill()};
      const text=(s,x,y,size=24,c='#23345c',bold=800,align='left',width=w-90)=>{
        const natural=measure(s,size,bold);
        if(natural>width)ctx.font=font(Math.max(size*.72,size*width/natural),bold);
        ctx.fillStyle=c;ctx.textAlign=align;ctx.fillText(s,x,y,width);
      };
      // Keep the legend and table in sync even when one name fits in full.
      const areaName=m=>tr(mapName(m)).replace(/\s*\(Expert\)$/,' EX');
      // Balance up to two lines before shrinking text. Keep EX attached to
      // the island name and avoid splitting Latin words.
      const heading=(s,x,y,size,ink,width)=>{
        let parts=[s],widest=measure(s,size,900);
        if(widest>width){
          // CJK island names have no spaces. Wrap the terrain descriptor
          // as a unit so ワカクサ and ラピスラズリ stay intact.
          const place=s.match(/^(.+?)(本島|砂浜|洞窟|雪原|湖畔|旧発電所|渓谷|旧发电厂|舊發電廠)(?: EX)?$/);
          const words=place?[place[1],s.slice(place[1].length)]:s.includes(' ')?s.split(/\s+/):/[A-Za-z]/.test(s)?[s]:Array.from(s);
          const sep=!place&&s.includes(' ')?' ':'';
          for(let i=1;i<words.length;i++){
            const pair=[words.slice(0,i).join(sep),words.slice(i).join(sep)];
            const max=Math.max(...pair.map(v=>measure(v,size,900)));
            if(max<widest){widest=max;parts=pair}
          }
        }
        const fit=Math.min(size,size*width/(widest||1));
        parts.forEach((line,i)=>text(line,x,y+(i-(parts.length-1)/2)*(fit+3),fit,ink,900,'center',width));
      };
      const sky=ctx.createLinearGradient(0,0,w,240+extra);
      sky.addColorStop(0,'#132859');sky.addColorStop(.65,'#3b58c5');sky.addColorStop(1,'#6389dd');
      paint(0,0,w,h,'#eff4ff',0);paint(0,0,w,250+extra,sky,0);
      text(tr('眠岛手记')+'     /     '+tr('睡眠研究'),48,54,23,'#c5d9ff');
      text([spawn&&tr(byId.get(q.opts.target).name),title(tr),partial&&tr('部分')].filter(Boolean).join(' · '),48,118,42,'white',900,'left',860);
      const firstLine=info.length+perfume.length>1?155:172;
      info.forEach((s,i)=>text(s,48,firstLine+i*31,22,'#e3edff'));
      perfume.forEach((s,i)=>text(s,48,firstLine+(info.length+i)*31,20,'#ffeaab'));
      const label=tr(axis==='score'?'一睡分数':'卡比兽能量');
      ctx.translate(0,extra);
      paint(30,206,900,h-extra-282,'white');
      text(tr(mapName(r.map))+'   ·   '+f(r.energy)+' '+tr('能量')+'   ·   '+pair(r)+' '+scoreUnit(),63,260,24,'#23345c',800,'left',570);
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
      text(label+(includeChoice?'   ·   '+tr('各档最优'):''),480,686,19,'#536687',700,'center');
      lines.forEach((a,i)=>{
        const x=i%2?501:64,y=733+Math.floor(i/2)*58;
        paint(x,y-18,18,18,color(a.map),9);
        const space=322-Math.min(160,measure(display(a),24,900));
        text(areaName(a.map),x+33,y,22,'#354776',800,'left',space);
        text(display(a),x+368,y,24,color(a.map),900,'right',160);
      });
      if(detailed){
        const left=stacked?317:164,area=(916-left)/grouped.size,cw=area/fields.length;
        const members=Array.from(grouped.keys());
        const y=base-50,head=y+88+rowHeight/2;
        const description=k=>tr(k==='chance'?'相遇率':k==='items'?'研究物品':k==='total'?'碎片 + EXP':k===metric?title():titles[k]);
        const single=fields.length===1,choiceLabel=tr(axis==='score'?'能量':'一睡分数');
        const mid=j=>left+(j+.5)*area;
        heading(label,103,y+51,16,'#405680',106);
        if(single){
          text(title(tr),left+6,y+12,18,'#274782',900,'left',435);
          if(includeChoice)text(tr('各档最优')+' · '+choiceLabel,912,y+12,15,'#536687',700,'right',296);
        }
        members.forEach((m,j)=>{
          const size=single?15:stacked?18:21;
          heading(areaName(m),mid(j),y+(single?54:stacked?49:25),size,color(m),area-8);
          if(!stacked&&!single)fields.forEach((k,i)=>heading(description(k),left+area*j+cw*(i+.5),y+61,16,'#546489',cw-9));
          paint(left+j*area+6,y+78,area-12,3,color(m),1.5);
        });
        axes.forEach((x,i)=>{
          const lineY=head+i*rowHeight;
          if(i%2===0)paint(46,lineY-rowHeight/2,868,rowHeight,'#f0f5ff',5);
          text(axis==='score'?formatX(x):f(x),152,lineY+6,17,'#3f537f',800,'right',100);
          const rowY=n=>lineY-rowHeight/2+20+n*21;
          if(stacked){
            fields.forEach((k,n)=>text(description(k),168,rowY(n),15,'#42567b',k===metric?900:700,'left',142));
            if(includeChoice)text(choiceLabel,168,rowY(3),14,'#657597',700,'left',142);
          }
          members.forEach((m,j)=>{
            const row=grouped.get(m).get(x);
            if(!row)return;
            fields.forEach((k,n)=>text(display(row,k),stacked?mid(j):left+area*j+cw*(n+.5),
              stacked?rowY(n):lineY+(includeChoice?-3:6),18,k===metric?color(m):'#293a61',k===metric?950:700,'center',(stacked?area:cw)-8));
            if(includeChoice)text(axis==='score'?f(row.energy)+(stacked||single?'':' '+tr('能量')):pair(row)+' '+scoreUnit(),
              mid(j),stacked?rowY(3):lineY+17,14,'#657597',700,'center',area-8);
          });
        });
      }
      text(tr('按公开数据估算   ·   游戏实际结果可能不同'),48,h-extra-30,18,'#5b6c8d',800,'left',660);
      text('SLEEP  ATLAS',904,h-extra-30,20,'#3753b0',950,'right');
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
