// Atlas · expected daily production. Rules and assumptions below are distinct
// from the species data; neither cohort grades nor production are game ratings.
(() => {
  'use strict';
  const levels = [10,25,50,70,80], foodLevels = [1,30,60];
  const berryBase = {龙:35,钢:33,毒:32,冰:32,水:31,恶:31,草:30,岩石:30,地面:29,一般:28,格斗:27,火:27,幽灵:26,超能力:26,妖精:26,电:25,飞行:24,虫:24};
  const foodBase = [0,185,167,115,124,90,130,103,98,101,121,109,110,151,342,100,140,153,250,162,112];
  const labels = {H:'帮忙速度',V:'活力回复',F:'食材发现',S:'技能概率',E:'经验获取'};
  const natures = [
    ['neutral','无修正'],['Lonely','怕寂寞','H','V'],['Adamant','固执','H','F'],['Naughty','顽皮','H','S'],['Brave','勇敢','H','E'],
    ['Bold','大胆','V','H'],['Impish','淘气','V','F'],['Lax','乐天','V','S'],['Relaxed','悠闲','V','E'],
    ['Modest','内敛','F','H'],['Mild','慢吞吞','F','V'],['Rash','马虎','F','S'],['Quiet','冷静','F','E'],
    ['Calm','温和','S','H'],['Gentle','温顺','S','V'],['Careful','慎重','S','F'],['Sassy','自大','S','E'],
    ['Timid','胆小','E','H'],['Hasty','急躁','E','V'],['Jolly','爽朗','E','F'],['Naive','天真','E','S'],
    ['Hardy','勤奋'],['Docile','坦率'],['Bashful','害羞'],['Quirky','浮躁'],['Serious','认真']
  ].map(([id,name,up,down]) => ({
    id,name,up,down,description:up ? labels[up]+'↑ '+labels[down]+'↓' : '无能力修正',
    speed:up==='H'?.9:down==='H'?1.075:1,food:up==='F'?1.2:down==='F'?.8:1,
    proc:up==='S'?1.2:down==='S'?.8:1
  }));
  const byNature = new Map(natures.flatMap(n=>[[n.id.toLowerCase(),n],[n.name,n]]));
  // Ordinary befriending model, relative weights per skill 2 : 6 : 12.5.
  const subskills = [
    ['','未选择','不计入加成',0],
    ['fruitS','树果数量S','每次树果帮忙 +1 个',4],
    ['helperBonus','帮手奖励','全队帮忙间隔 −5%',4],
    ['speedM','帮忙速度M','帮忙间隔 −14%',12],
    ['speedS','帮忙速度S','帮忙间隔 −7%',25],
    ['ingM','食材概率提升M','食材概率 +36%',12],
    ['ingS','食材概率提升S','食材概率 +18%',25],
    ['invL','持有上限提升L','背包 +18',12],
    ['invM','持有上限提升M','背包 +12',12],
    ['invS','持有上限提升S','背包 +6',25],
    ['skillM','技能概率提升M','技能概率 +36%',12],
    ['skillS','技能概率提升S','技能概率 +18%',25],
    ['lvM','技能等级提升M','主技能等级 +2',4],
    ['lvS','技能等级提升S','主技能等级 +1',12],
    ['expR','研究经验值奖励','研究经验 +6%',4],
    ['expSleep','睡眠经验值奖励','睡眠经验 +14%',4],
    ['energy','活力回复奖励','睡眠回复 +14%',4],
    ['dream','梦之碎片奖励','梦之碎片 +6%',4]
  ].map(([id,name,description,weight],i)=>({id,name,description,weight,bit:i?1<<(i-1):0,rarity:({4:'金',12:'蓝',25:'白'})[weight]||''}));
  const bits = Object.fromEntries(subskills.map(s=>[s.id,s.bit]));
  const metrics = {树果:['berryEnergy','日树果能量'],食材:['foodCount','日采集食材数'],技能:['skills','日主技能触发'],全能:['total','日综合能量']};
  const strength = {
    '能量填充S(X)':[400,569,785,1083,1496,2066,3212],
    '能量填充S(X~Y)':[500,711.5,981.5,1354,1870,2582.5,4015],
    // Renewal reward averages. P(spit at k) = 0.75^k times 0.25 for k<10,
    // and 0.75^10 at the cap. Divide mean payout by mean cycle (3.831059).
    '蓄力（能量填充S）':[659.45,937.49,1293.68,1786.21,2465.22,3405.99,4948.04],
    '能量填充M':[880,1251,1726,2383,3290,4546,6858],
    '梦魇（能量填充M）':[2640,3753,5178,7149,9870,13638,18515],
    '波导弹（梦之碎片获取S）':[200,285,393,542,748,1033,1501,2042],
    '精神击破（树果领域）':[1408,2002,2762,3813,5264,7274]
  };
  // Resource effects are shown apart from foraged items and direct Strength.
  const resource = {
    '食材获取S':['随机食材',[6,8,11,14,17,21,24]],
    '正电（食材获取S）':['基础随机食材',[5,7,9,11,13,16,18]],
    '礼物（食材获取S）':['随机食材',[4,6,8,10,12,15,17]],
    '健美（料理辅助S）':['随机食材',[6,8,11,14,17,21,24]],
    '食材精选S':['精选食材',[5,6,8,11,13,16,18]],
    '料理强化S':['额外锅位',[7,10,12,17,22,27,31]],
    '负电（料理强化S）':['额外锅位',[5,7,9,12,16,20,24]],
    '魔法火焰（料理跃进S）':['额外锅位',[7,10,12,17,22,27,31]],
    '十项全能':['糖果',[1,1,1,1,1,1.3,1.6,1.9]],
    '活力填充S':['自身活力',[12,16,21,26,33,43]],
    '活力全体疗愈S':['每位队员活力',[5,7,9,11,15,18]],
    '活力疗愈S':['单名队员活力',[12,15,20,25,33,44]],
    '帮手支援S':['额外帮忙',[6,7,8,9,10,11,12]],
    '料理成功S':['大成功百分点',[4,5,6,7,8,10]],
    '梦之碎片获取S(X)':['梦之碎片',[240,340,480,670,920,1260,1800,2500]],
    '梦之碎片获取S(X~Y)':['梦之碎片',[300,425,600,837.5,1150,1575,2250,2875]],
    '波导弹（梦之碎片获取S）':['梦之碎片',[240,340,480,670,920,1260,1800,2500]],
    '树果遽增':['自身树果',[11,14,21,24,27,30]]
  };
  const byId = new Map((window.AtlasDex||[]).map(p=>[String(p.id),p]));
  const bound = (x,lo,hi,d) => Number.isFinite(+x)&&x!==''&&x!==null ? Math.max(lo,Math.min(hi,+x)) : d;
  const int = (...a) => Math.floor(bound(...a));
  function stages(p){
    let count=0;
    while(p?.previous && count<2){p=byId.get(String(p.previous));count++;}
    return count;
  }
  // AtlasDex stores the unadjusted species value. As of 2.9.0 the full
  // stage bonus applies to an evolved form even when befriended directly.
  const baseCarry=p=>p?.carry>0?p.carry+5*stages(p):0;
  // Public field and variant data: bennyhe/pokeSleepCalc, src/config/{game,gameMap-*,pokedex}.js.
  const maps={
    1:{name:'萌绿之岛',types:[]},2:{name:'天青沙滩',types:['水','飞行','妖精']},
    3:{name:'灰褐洞窟',types:['火','地面','岩石']},4:{name:'白花雪原',types:['一般','冰','恶']},
    5:{name:'宝蓝湖畔',types:['草','格斗','超能力']},6:{name:'黄金旧发电厂',types:['电','钢','幽灵']},
    7:{name:'琥褐溪谷',types:['毒','虫','龙']},
    10001:{name:'萌绿之岛 EX',types:[],boost:10,penalty:15},
    10002:{name:'天青沙滩 EX',types:[],boost:20,penalty:35}
  };
  const mew=[
    ['13','挥指',4],['5','能量填充S(X~Y)',6.4],['7','活力填充S',6.4],['4','活力疗愈S',4.39],
    ['2','能量填充M',4],['6','梦之碎片获取S(X~Y)',4],['9','帮手支援S',4],['10','食材获取S',4],
    ['11','料理强化S',4],['14','料理成功S',4],['8','活力全体疗愈S',3.37],['21','树果遽增',2.84]
  ].map(([id,name,rate])=>({id,name,rate}));
  const canShine=p=>!['151','491','9007'].includes(String(p.id));
  const judgeOptions={total:'综合能量',berryEnergy:'树果能量',foodEnergy:'食材能量',foodCount:'采集食材数',skills:'主技能触发',skillRate:'主技能发动率',foodRate:'食材发现率',helps:'帮忙次数',berryCount:'树果数量',skillEnergy:'直接技能能量',effectiveSkillRate:'含保底发动率',carry:'持有上限'};
  const ribbonHours=[0,200,500,1000,2000];
  function ribbonEffect(p,hours){
    const next=p.next||[],remaining=next.some(id=>byId.get(String(id))?.next?.length)?2:next.length?1:0;
    const tier=Math.max(0,ribbonHours.indexOf(hours));
    return {capacity:[0,1,3,6,8][tier],speed:(tier===4?[0,12,25]:tier>=2?[0,5,11]:[0,0,0])[remaining]};
  }
  function skillChoice(p,id){
    if(p.id==='151')return mew.find(v=>v.id===String(id))||mew[0];
    return {id:'',name:p.skill,rate:p.skillRate};
  }
  const pickTypes=v=>Array.isArray(v)?[...new Set(v.filter(t=>typeof t==='string'&&Object.hasOwn(berryBase,t)))].slice(0,3):[];
  function defaultConfig(p) {
    const evolutions=stages(p);
    return {level:60,nature:'neutral',subskills:['','','','',''],slots:[0,0,0],camp:false,favorite:false,bonus:0,
      shiny:false,map:0,favTypes:[],exFood:[],exBerry:[],skillId:p.id==='151'?'13':'',skillBoost:1,hours:24,ribbon:0,pityMode:true,carryBase:0,judge:'auto',
      evolutions,skillLevel:1+evolutions,energy:80,sleepHours:8.5,checkHours:3,hb:0,goldLocks:0};
  }
  function normalize(p,c={}) {
    c=c||{};
    const evolutions=int(c.evolutions,0,stages(p),stages(p));
    const map=Object.hasOwn(maps,c.map)?+c.map:0,island=maps[map];
    const favTypes=island?.types.length?[...island.types]:pickTypes(c.favTypes);
    const exKeys=key=>island?.boost?pickTypes(c[key]).filter(t=>favTypes.includes(t)):[];
    const hours=[3,24,168].includes(+c.hours)?+c.hours:24;
    const seen=new Set();
    return {
      level:int(c.level,1,100,60),nature:byNature.get(String(c.nature).toLowerCase())?.id||'neutral',
      subskills:levels.map((_,i)=>{
        const id=c.subskills?.[i];
        if(typeof id!=='string'||!Object.hasOwn(bits,id)||seen.has(id)) return '';
        seen.add(id); return id;
      }),
      slots:foodLevels.map((lv,i)=>int(c.slots?.[i],0,(p?.ingredients?.[lv]?.length||1)-1,0)),
      camp:!!c.camp,favorite:map?favTypes.includes(p.type):!!c.favorite,bonus:bound(c.bonus,0,100,0),
      map,favTypes,exFood:exKeys('exFood'),exBerry:exKeys('exBerry'),hours,shiny:canShine(p)&&!!c.shiny,
      judge:typeof c.judge==='string'&&Object.hasOwn(judgeOptions,c.judge)?c.judge:'auto',
      skillId:skillChoice(p,c.skillId).id,skillBoost:bound(c.skillBoost,1,1.5,1),
      ribbon:ribbonHours.includes(+c.ribbon)?+c.ribbon:0,pityMode:c.pityMode!==false,carryBase:int(c.carryBase,0,150,0),
      evolutions,skillLevel:int(c.skillLevel,1,8,1+evolutions),
      energy:bound(c.energy,0,150,80),sleepHours:bound(c.sleepHours,0,24,8.5),
      checkHours:bound(c.checkHours,.25,24,3),hb:int(c.hb,0,4,0),goldLocks:int(c.goldLocks,0,3,0)
    };
  }
  function setup(p,c) {
    if(!p||!(p.seconds>0&&p.carry>0&&p.berryQty>0&&p.foodRate>0&&p.skillRate>0&&berryBase[p.type]>0)) return null;
    const field=maps[c.map],whistle=c.hours===3;
    const ex=field?.boost&&!whistle;
    const exInterval=!ex?1:!c.favorite?1+field.penalty/100:c.favTypes[0]===p.type?1-field.boost/100:1;
    const foodExtra=ex&&c.exFood.includes(p.type)?1:0;
    const berryMultiplier=ex&&c.exBerry.includes(p.type)?2.4:c.favorite?2:1;
    const ribbon=ribbonEffect(p,c.ribbon),choice=skillChoice(p,c.skillId);
    const foods=foodLevels.filter(lv=>lv<=c.level).map((lv,i)=>{
      const value=p.ingredients?.[lv]?.[c.slots[i]];
      return value&&[value[0],value[1]+foodExtra];
    });
    if(!foods.every(v=>v&&foodBase[v[0]]&&v[1]>0))return null;
    let qty=0,raw=0;
    for(const [id,n] of foods){qty+=n;raw+=foodBase[id]*n;}
    const k=c.level-1, base=berryBase[p.type],area=1+c.bonus/100;
    const unitBerry=Math.round(Math.max(base+k,base*Math.pow(1.025,k)))*berryMultiplier*area;
    let metricKey=c.judge==='auto'?(metrics[p.specialty]||metrics.全能)[0]:c.judge;
    if(whistle&&['skillRate','effectiveSkillRate','skillEnergy','skills'].includes(metricKey))metricKey='total';
    const metricLabel=(metricKey.endsWith('Rate')||metricKey==='carry'?'':whistle?'哨子':c.hours===168?'周':'日')+judgeOptions[metricKey];
    const two=p.specialty==='技能'||p.specialty==='全能';
    const factor=whistle||c.energy>80?.45:c.energy>60?.52:c.energy>40?.58:c.energy>0?.66:1;
    const awake=24-c.sleepHours,full=Math.floor(awake/c.checkHours);
    // Repeated full checks, one short check before sleep, then morning.
    const windows=[[c.checkHours*3600,full],[(awake-full*c.checkHours)*3600,1],[c.sleepHours*3600,1]].filter(([s,n])=>s>0&&n);
    const direct=strength[choice.name],extra=resource[choice.name];
    const cap=direct?.length||extra?.[1].length||(/食材精选S|帮手照应S/.test(choice.name)?7:6);
    const rawSeconds=p.seconds*(1-.002*k)*(1-ribbon.speed/100);
    return {p,c,area,unitBerry,foods,mean:qty/foods.length,raw:raw/foods.length,metricKey,metricLabel,two,
      exInterval,foodExtra,berryMultiplier,ribbon,choice,whistle,factor,
      pity:two?Math.max(1,Math.floor(144000/p.seconds)):78,
      bag:(c.carryBase||baseCarry(p))+ribbon.capacity,baseSeconds:rawSeconds*factor*exInterval/(c.camp&&!whistle?1.2:1),windows,direct,extra,cap};
  }
  // E[min(X,stock)] for binomial skill rolls. Fractional helps represent
  // a mix of floor and ceil counts rather than fractional coin flips.
  function stored(n,r,two) {
    if(n<=1||r===0)return n*r;
    if(r>=1)return Math.min(n,two?2:1);
    const a=Math.floor(n),f=n-a,q=1-r,zero=Math.pow(q,a);
    const p0=zero*(1-f*r);
    if(!two)return 1-p0;
    const p1=zero*r*(a/q*(1-f*r)+f);
    return Math.max(0,Math.min(n*r,2-2*p0-p1));
  }
  function produce(ctx,nature,b) {
    const {p,c,mean,two,pity}=ctx;
    const reduction=Math.min(35,c.hb*5+(b&bits.helperBonus?5:0)+(b&bits.speedM?14:0)+(b&bits.speedS?7:0));
    const interval=ctx.baseSeconds*nature.speed*(1-reduction/100);
    const helps=c.hours*3600/interval;
    const bag=ctx.bag+(b&bits.invL?18:0)+(b&bits.invM?12:0)+(b&bits.invS?6:0);
    const carry=c.camp&&!ctx.whistle?Math.ceil(bag*1.2):bag;
    const berryQty=p.berryQty+(b&bits.fruitS?1:0);
    const food=Math.min(1,p.foodRate*.01*nature.food*(1+(b&bits.ingS?.18:0)+(b&bits.ingM?.36:0)));
    const skill=ctx.whistle?0:Math.min(1,ctx.choice.rate*.01*c.skillBoost*nature.proc*(1+(b&bits.skillS?.18:0)+(b&bits.skillM?.36:0)));
    const effective=skill&&c.pityMode?skill/(1-Math.pow(1-skill,pity)):skill;
    const skillLevel=Math.min(ctx.cap,c.skillLevel+(b&bits.lvM?2:0)+(b&bits.lvS?1:0));
    const room=carry/(food*mean+(1-food)*berryQty);
    let normal=0,skills=0;
    for(const [duration,count] of ctx.windows){
      const rolls=Math.min(room,duration/interval);
      normal+=rolls*count;
      skills+=stored(rolls,effective,two)*count;
    }
    skills*=c.hours/24;
    const normalHelps=ctx.whistle?helps:Math.min(helps,normal*c.hours/24),overflowHelps=helps-normalHelps;
    const foodRolls=normalHelps*food;
    const berryCount=(helps-foodRolls)*berryQty;
    const berryEnergy=berryCount*ctx.unitBerry;
    const foodCount=foodRolls*mean,foodEnergy=foodRolls*ctx.raw*ctx.area;
    const skillEnergy=(ctx.direct?.[skillLevel-1]||0)*skills*ctx.area;
    const total=berryEnergy+foodEnergy+skillEnergy;
    const values={helps,interval,carry,berryCount,berryEnergy,foodCount,foodEnergy,skills,skillEnergy,total,normalHelps,overflowHelps,
      skillLevel,foodRate:food*100,skillRate:skill*100,effectiveSkillRate:effective*100,foodRolls,berryQty,reduction};
    return values;
  }
  function evaluate(p,config) {
    const c=normalize(p,config),ctx=setup(p,c);
    if(!ctx)return {valid:false,reason:'缺少基础概率或食材数据，暂不推算。',warnings:[],active:[],ingredients:{},config:c};
    const active=c.subskills.filter((id,i)=>id&&levels[i]<=c.level);
    const v=produce(ctx,byNature.get(c.nature.toLowerCase()),active.reduce((b,id)=>b|bits[id],0));
    const metric=v[ctx.metricKey],ingredients={},warnings=[];
    for(const [id,n] of ctx.foods)ingredients[id]=(ingredients[id]||0)+v.foodRolls*n/ctx.foods.length;
    if(c.level>70)warnings.push('超过当前 Lv.70 上限，结果为推演。');
    if(v.overflowHelps>0.01)warnings.push('预计有 '+v.overflowHelps.toFixed(1)+' 次帮忙发生在满包后，只计树果。');
    if(ctx.whistle)warnings.push('帮手哨按满活力 3 小时计算，忽略满包、露营券与活动加成，不发动主技能。技能触发类评级改看综合能量。');
    else if(!ctx.direct)warnings.push('辅助效果未折算成能量，建议比较同类技能的触发次数。');
    if(c.map&&!maps[c.map].types.length&&c.favTypes.length<3)warnings.push('岛屿喜好树果未选满，未选中的属性按非喜好计算。');
    if(p.skill==='蓄力（能量填充S）')warnings.push('蓄力按持续在队、每次 25% 概率释放和第 10 层后必释放的长期均值估算。');
    if(p.id==='491')warnings.push('梦魇只计直接能量，未扣除队友的活力损失。');
    if(p.id==='151')warnings.push('十项全能按所选技能的发动率推算，未将糖果折算为能量。');
    if(p.skill==='精神击破（树果领域）')warnings.push('只计直接能量，未模拟树果领域叠层。');
    if(c.skillLevel>ctx.cap)warnings.push('主技能按 Lv.'+ctx.cap+' 上限计算。');
    if(Array.isArray(config?.subskills)&&config.subskills.some((s,i)=>s&&!c.subskills[i]))warnings.push('已忽略重复或无效的副技能。');
    const extra=ctx.extra;
    return {valid:true,reason:'',...v,metric,score:metric,metricKey:ctx.metricKey,metricLabel:ctx.metricLabel,ingredients,active,warnings,
      config:c,unitBerry:ctx.unitBerry,pity:ctx.pity,stock:ctx.two?2:1,skillCap:ctx.cap,
      skillName:ctx.choice.name,skillId:ctx.choice.id,foodExtra:ctx.foodExtra,berryMultiplier:ctx.berryMultiplier,
      ribbon:ctx.ribbon,exInterval:ctx.exInterval,displayInterval:v.interval/ctx.factor,
      skillOutput:extra?{label:extra[0],count:extra[1][v.skillLevel-1]*v.skills}:null};
  }
  const samples=4096,cohorts=new Map(),cache=new Map();
  function cohort(slots,locks){
    const key=10*slots+locks;
    if(cohorts.has(key))return cohorts.get(key);
    let seed=0x51a76a6b;
    const random=()=>{
      seed^=seed<<13;seed^=seed>>>17;seed^=seed<<5;
      return (seed>>>0)/4294967296;
    };
    const draws=[];
    for(let i=0;i<samples;i++){
      const n=natures[1+Math.floor(random()*25)];
      let b=0;
      for(let j=0;j<5;j++){
        let total=0;
        const gold=j<locks;
        for(const s of subskills)if(!(b&s.bit)&&(!gold||s.weight===4))total+=s.weight;
        let ticket=random()*total;
        for(const s of subskills){
          if((b&s.bit)||(gold&&s.weight!==4))continue;
          ticket-=s.weight;
          if(ticket<0){if(j<slots)b|=s.bit;break;}
        }
      }
      draws.push([n,b]);
    }
    cohorts.set(key,draws);
    return draws;
  }
  function screening(p,config,improvement=0,requireBonus=false) {
    const out=evaluate(p,config);
    if(!out.valid)return null;
    const c=out.config,ctx=setup(p,c);
    const draws=cohort(levels.filter(lv=>lv<=c.level).length,c.goldLocks);
    let count=0;
    const threshold=out.metric*(1+improvement/100);
    for(const [nature,mask] of draws){
      if(requireBonus&&!(mask&bits.helperBonus))continue;
      const metric=produce(ctx,nature,mask)[ctx.metricKey];
      if(improvement>0?metric>=threshold-1e-8:metric>threshold+1e-8)count++;
    }
    return {count,threshold,samples:draws.length,label:out.metricLabel};
  }
  function percentile(p,config) {
    const out=evaluate(p,config);
    if(!out.valid)return {...out,percentile:null,grade:'—',decision:out.reason,samples:0,reference:null,graduated:false};
    const c=out.config,ctx=setup(p,c);
    const key=JSON.stringify([p.id,p.type,p.seconds,p.carry,p.berryQty,p.foodRate,p.skillRate,p.skill,p.specialty,ctx.foods,
      c.level,c.camp,c.favorite,c.bonus,c.evolutions,c.skillLevel,c.energy,c.sleepHours,c.checkHours,c.hb,c.goldLocks,
      c.skillId,c.skillBoost,c.hours,c.pityMode,ctx.baseSeconds,ctx.bag,ctx.unitBerry,ctx.metricKey]);
    let dist=cache.get(key);
    if(!dist){
      dist=new Float64Array(samples);
      const draws=cohort(levels.filter(lv=>lv<=c.level).length,c.goldLocks);
      for(let i=0;i<samples;i++){
        const [n,b]=draws[i];
        dist[i]=produce(ctx,n,b)[ctx.metricKey];
      }
      dist.sort();
      if(cache.size>=32)cache.delete(cache.keys().next().value);
      cache.set(key,dist);
    }
    const reference=(dist[samples/2-1]+dist[samples/2])/2;
    let lower=0,ties=0;
    const eps=Math.max(1,out.metric)*1e-10;
    for(const value of dist){
      if(value<out.metric-eps)lower++;
      else if(value<=out.metric+eps)ties++;
      else break;
    }
    const pr=(lower+.5*ties)*100/samples;
    const grade=ties===samples?'—':pr>=99?'S+':pr>=95?'S':pr>=85?'A':pr>=60?'B':pr>=30?'C':'D';
    const graduated=c.level>=50&&pr>=85;
    let decision=ties===samples?(out.metricKey==='skillEnergy'&&out.metric===0?'没有直接技能能量，可用主技能触发次数查看辅助能力':'样本全部同分，换一项指标更能看出差异'):graduated?(pr>=95?'优先培养，已达毕业线':'值得培养，已达毕业线')
      :pr>=85?'潜力出色，建议保留':pr>=60?'值得保留，视队伍需求培养':pr>=30?'可作过渡，优先补齐队伍需求':'建议继续筛选，暂缓投入稀缺资源';
    const pending=c.subskills.filter((id,i)=>!id&&levels[i]<=c.level).length;
    if(pending)out.warnings.push('有 '+pending+' 个已解锁的副技能留空，按无加成估算。');
    return {...out,percentile:pr,grade,decision,reference,samples,graduated,
      advantage:reference>0?(out.metric/reference-1)*100:0,lower,ties,pending};
  }
  function percentiles(p,config,keys=Object.keys(judgeOptions)){
    const out=evaluate(p,config);
    if(!out.valid)return {};
    const c=out.config,ctx=setup(p,c),draws=cohort(levels.filter(lv=>lv<=c.level).length,c.goldLocks);
    const stats=keys.filter(k=>Number.isFinite(out[k])).map(k=>({k,x:out[k],eps:Math.max(1,out[k])*1e-10,count:0,ties:0}));
    for(const [nature,mask] of draws){
      const values=produce(ctx,nature,mask);
      for(const r of stats){
        const d=values[r.k]-r.x;
        if(d< -r.eps)r.count++;
        else if(d<=r.eps)r.ties++;
      }
    }
    return Object.fromEntries(stats.map(r=>[r.k,r.ties===draws.length?null:(r.count+.5*r.ties)*100/draws.length]));
  }
  const methodology=[
    '同种、同等级、同食材与相同收菜条件下，固定种子生成 4,096 个对照个体。25 种性格等概率，金、蓝、白副技能每项按 2、6、12.5 的社区权重不放回抽取。默认无金技保底。',
    '同分计一半。默认按专长评分，也可自由切换到综合能量、树果、食材、技能或帮忙次数。Lv.50 起在所选指标上达到同种前 15% 为本站毕业参考。',
    '固定全天活力档，活力回复与经验类效果不改变指定等级和活力。默认由初始形态进化，每次进化主技能升 1 级。直接捕获的进化型同样享有进化形态背包加成。',
    '按每段收菜间隔和夜间睡眠分别估算满包，等概率抽取已解锁食材槽。满包后只产树果。技能用长时保底率和一至两次蓄积上限估算，不模拟未公开的每日动态修正。',
    '综合能量计入树果、食材原料与可量化的直接能量技能。未加入菜谱、暴击、队友收益或辅助技能。辅助型建议对比同技能的日触发次数。'
  ];
  window.AtlasEval={defaultConfig,normalize,evaluate,percentile,percentiles,screening,baseCarry,natures,subskills,levels,foodLevels,foodBase,berryBase,methodology,samples,maps,canShine,judgeOptions,mew,ribbonHours,ribbonEffect,strength,resource};
})();
