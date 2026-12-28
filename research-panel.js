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
