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
  // These species can keep a named neutral nature for display. Their ranking
  // compares each subskill set once, independent of that name.
  const neutralOnly=p=>['151','491'].includes(String(p.id??p.number));
  const neutralNames=natures.filter(n=>!n.up);
  const naturesFor=p=>neutralOnly(p)?neutralNames:natures;
  function natureFor(p,id){
    const n=byNature.get(String(id).toLowerCase())||natures[0];
    return n.up&&neutralOnly(p)?natures[0]:n;
  }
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
    '新月祈祷（活力全体疗愈S）':['每位队员活力',[3,4,5,7,9,11]],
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
    10002:{name:'天青沙滩 EX',types:[],boost:20,penalty:35,primary:['水','飞行','妖精'],carry:5}
  };
  const mew=[
    ['13','挥指',4],['5','能量填充S(X~Y)',6.4],['7','活力填充S',6.4],['4','活力疗愈S',4.39],
    ['2','能量填充M',4],['6','梦之碎片获取S(X~Y)',4],['9','帮手支援S',4],['10','食材获取S',4],
    ['11','料理强化S',4],['14','料理成功S',4],['8','活力全体疗愈S',3.37],['21','树果遽增',2.84]
  ].map(([id,name,rate])=>({id,name,rate}));
  const canShine=p=>!['151','491','9007'].includes(String(p.id));
  const judgeOptions={total:'综合能量',berryEnergy:'树果能量',foodEnergy:'食材能量',foodCount:'采集食材数',skills:'主技能触发',skillRate:'主技能发动率',foodRate:'食材发现率',helps:'帮忙次数',berryCount:'树果数量',skillEnergy:'技能能量',effectiveSkillRate:'含保底发动率',carry:'持有上限'};
  // Keep the berry specialist's preference across periods. A whistle always
  // yields normal berry + ingredient rolls, regardless of inventory.
  // Use the rating role (including Darkrai), not the cross-species dex filter.
  const canFullBag=p=>window.AtlasGraduation?AtlasGraduation.kind(p)==='fruit':p.specialty==='树果';
  const isFullBag=c=>c.fullBag===true&&c.hours!==3;
  function metricAvailable(key,c){
    if(['skillRate','skills','effectiveSkillRate','skillEnergy'].includes(key))return c.hours!==3&&!isFullBag(c);
    if(['foodRate','foodEnergy','foodCount'].includes(key))return !isFullBag(c);
    return true;
  }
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
  function effectCap(name){
    return strength[name]?.length||resource[name]?.[1].length||(/食材精选S|帮手照应S|^挥指$|^模仿（技能复制）$|^变身（技能复制）$/.test(name)?7:6);
  }
  // Mew keeps the level of All Mighty when switching the secondary effect.
  // https://www.pokemonsleep.net/news/333832393732393736363935333435313533/
  function skillCap(p,id){
    return p.id==='151'?resource['十项全能'][1].length:effectCap(skillChoice(p,id).name);
  }
  // The in-game detail screen includes unlocked subskills, but excludes
  // temporary EX boosts. Keep the base value in saved profiles as before.
  function skillBonus(level,skills){
    return skills.reduce((n,k,i)=>n+(level>=levels[i]?(k==='lvM'?2:k==='lvS'?1:0):0),0);
  }
  function skillBase(level,shown,skills,cap){
    const extra=skillBonus(level,skills);
    const base=Math.max(1,shown-extra);
    return {extra,base,valid:shown===Math.min(cap,base+extra)};
  }
  const pickTypes=v=>Array.isArray(v)?[...new Set(v.filter(t=>typeof t==='string'&&Object.hasOwn(berryBase,t)))].slice(0,3):[];
  function defaultConfig(p) {
    const evolutions=stages(p);
    return {level:60,nature:'neutral',subskills:['','','','',''],slots:[0,0,0],camp:false,favorite:false,bonus:0,
      shiny:false,map:0,favTypes:[],exFood:[],exBerry:[],exChance:false,instant:false,skillId:p.id==='151'?'13':'',skillBoost:1,hours:24,ribbon:0,pityMode:true,carryBase:0,judge:'auto',
      direction:'normal',psychicCount:1,dragonCount:1,latiasActive:false,pityOn:false,seed:true,fullBag:false,
      evolutions,skillLevel:1+evolutions,energy:80,sleepHours:8.5,checkHours:3,hb:0,goldLocks:0};
  }
  // The individual evaluator models full investment. Team templates and
  // compact team share codes still use the original defaultConfig baseline.
  function ratingDefaults(p) {
    const c=defaultConfig(p);
    return {...c,bonus:95,energy:100,skillLevel:skillCap(p,c.skillId)};
  }
  function normalize(p,c={}) {
    c=c||{};
    const evolutions=int(c.evolutions,0,stages(p),stages(p));
    const map=Object.hasOwn(maps,c.map)?+c.map:0,island=maps[map];
    const favTypes=island?.types.length?[...island.types]:pickTypes(c.favTypes);
    const exKeys=key=>island?.boost?pickTypes(c[key]).filter(t=>favTypes.includes(t)):[];
    const hours=[3,24,168].includes(+c.hours)?+c.hours:24;
    const fullBag=c.fullBag===true&&canFullBag(p);
    const judge=typeof c.judge==='string'&&Object.hasOwn(judgeOptions,c.judge)?c.judge:'auto';
    const seen=new Set();
    return {
      level:int(c.level,1,100,60),nature:natureFor(p,c.nature).id,
      subskills:levels.map((_,i)=>{
        const id=c.subskills?.[i];
        if(typeof id!=='string'||!Object.hasOwn(bits,id)||seen.has(id)) return '';
        seen.add(id); return id;
      }),
      slots:foodLevels.map((lv,i)=>int(c.slots?.[i],0,(p?.ingredients?.[lv]?.length||1)-1,0)),
      camp:!!c.camp,favorite:map?favTypes.includes(p.type):!!c.favorite,bonus:bound(c.bonus,0,100,0),
      map,favTypes,exFood:exKeys('exFood'),exBerry:exKeys('exBerry'),exChance:!!island?.boost&&c.exChance===true,instant:c.instant===true,hours,shiny:canShine(p)&&!!c.shiny,
      fullBag,judge:metricAvailable(judge,{hours,fullBag})?judge:hours===3?'total':'auto',
      skillId:skillChoice(p,c.skillId).id,skillBoost:bound(c.skillBoost,1,1.5,1),
      ...(c.newYearSkills===true?{newYearSkills:true}:{}),
      direction:c.direction==='reverse'?'reverse':'normal',latiasActive:!!c.latiasActive,
      psychicCount:int(c.psychicCount,1,5,1),dragonCount:int(c.dragonCount,c.latiasActive?2:1,5,c.latiasActive?2:1),pityOn:!!c.pityOn,seed:c.seed!==false,
      ribbon:ribbonHours.includes(+c.ribbon)?+c.ribbon:0,pityMode:c.pityMode!==false,carryBase:int(c.carryBase,0,150,0),
      evolutions,skillLevel:int(c.skillLevel,1,8,1+evolutions),
      energy:bound(c.energy,0,150,80),sleepHours:bound(c.sleepHours,0,24,8.5),
      checkHours:bound(c.checkHours,.25,24,3),hb:int(c.hb,0,4,0),goldLocks:int(c.goldLocks,0,3,0)
    };
  }
  // Berry Burst is one source of skill strength. Leave normal berry production
  // untouched so that the team simulator can apply the actual teammates' units.
  // Without an actual party, four allies are valued in equivalent berries.
  // Graduation applies its own thresholds, independently of these estimates.
  const burstSelf=[11,14,21,24,27,30],burstAllies=[1,2,2,3,4,5];
  const meteorSelf=[[12,14,18,18,20],[21,24,29,30,33],[29,29,35,37,41],[38,39,42,45,50],[43,44,48,52,57],[48,50,55,60,65]];
  const meteorAllies=[[1,1,1,2,2],[1,1,1,2,2],[1,2,2,3,3],[1,2,3,4,4],[2,3,4,5,5],[3,4,5,6,6]];
  function burstValues(p,c,name){
    if(name==='新月祈祷（活力全体疗愈S）'){
      // Self plus four allies, indexed by distinct psychic species including self.
      // https://wikiwiki.jp/poke_sleep/メインスキル/げんきオール/みかづきのいのり
      return [[9,11,13,16,22],[13,16,19,24,31],[17,21,26,32,40],
        [21,27,33,40,49],[25,32,39,48,58],[29,37,46,55,68]].map(row=>row[c.psychicCount-1]);
    }
    if(name==='流星群（树果遽增）'){
      const d=c.dragonCount-1;
      // Four teammates get the listed berries each. Graduation deliberately
      // uses different, weighted equivalents and must not affect production.
      // https://wiki.pokesleep.com/en/main-skills/dracometeorberryburst
      return meteorSelf.map((row,i)=>row[d]+4*meteorAllies[i][d]+(c.latiasActive?[2,3,5,7,9,11][i]:0));
    }
    if(name==='画皮（树果遽增）'){
      const ally=(c.direction==='reverse'?4.108:20)/5;
      return [8,10,15,17,19,21].map((own,i)=>own+burstAllies[i]*ally);
    }
    if(name==='树果遽增'){
      const ally=c.direction==='normal'?20:p.type==='草'?6.6:p.type==='火'||p.type==='格斗'?7.2:9;
      return burstSelf.map((own,i)=>own+burstAllies[i]*ally/5);
    }
    return null;
  }
  function setup(p,c) {
    if(!p||!(p.seconds>0&&p.carry>0&&p.berryQty>0&&p.foodRate>0&&p.skillRate>0&&berryBase[p.type]>0)) return null;
    const field=maps[c.map],whistle=c.hours===3,fullBag=isFullBag(c);
    const ex=field?.boost&&!whistle;
    const exInterval=!ex?1:!c.favorite?1+field.penalty/100:c.favTypes[0]===p.type?1-field.boost/100:1;
    // EX rules: https://wikiwiki.jp/poke_sleep/リサーチフィールド/EXモード
    const primary=!!ex&&c.favTypes[0]===p.type;
    const exCarry=primary?field.carry||0:0;
    // Week 1 replaces a manually selected skill boost, including the equivalent EX draw.
    const exRate=ex&&c.exChance&&c.favorite&&!c.newYearSkills?1.25:1;
    const foodExtra=ex&&!fullBag&&c.exFood.includes(p.type)?(p.specialty==='食材'?1.5:1):0;
    // Whistles keep the EX berry value, but ignore its speed and food bonuses.
    // https://wikiwiki.jp/poke_sleep/どうぐ/おてつだいホイッスル
    const berryMultiplier=field?.boost&&c.exBerry.includes(p.type)?2.4:c.favorite?2:1;
    const ribbon=ribbonEffect(p,c.ribbon),choice=skillChoice(p,c.skillId);
    const foods=foodLevels.filter(lv=>lv<=c.level).map((lv,i)=>{
      const value=p.ingredients?.[lv]?.[c.slots[i]];
      return value&&[value[0],value[1]+foodExtra];
    });
    if(!foods.every(v=>v&&foodBase[v[0]]&&v[1]>0))return null;
    let qty=0,raw=0;
    for(const [id,n] of foods){qty+=n;raw+=foodBase[id]*n;}
    const k=c.level-1, base=berryBase[p.type],area=1+c.bonus/100;
    // Field multiplier rounds up per berry, then favorite bonus applies.
    // https://wikiwiki.jp/poke_sleep/きのみ
    const berryPower=Math.round(Math.max(base+k,base*Math.pow(1.025,k)));
    const unitBerry=Math.ceil(berryPower*area-1e-9)*berryMultiplier;
    const burst=burstValues(p,c,choice.name);
    const isEnergy=window.AtlasGraduation?.kind?window.AtlasGraduation.kind(p)==='energy':
      p.specialty==='技能'&&(!!burst||choice.name==='能量填充M'||p.number===54||p.number===55);
    let metricKey=c.judge;
    if(metricKey==='auto')metricKey=isEnergy?'total':(metrics[p.specialty]||metrics.全能)[0];
    if(!metricAvailable(metricKey,c))metricKey='total';
    const metricLabel=(metricKey.endsWith('Rate')||metricKey==='carry'?'':whistle?'哨子':c.hours===168?'周':'日')+judgeOptions[metricKey];
    const two=p.specialty==='技能'||p.specialty==='全能';
    const factor=whistle||c.energy>80?.45:c.energy>60?.52:c.energy>40?.58:c.energy>0?.66:1;
    const awake=24-c.sleepHours,full=Math.floor(awake/c.checkHours);
    // Repeated full checks, one short check before sleep, then morning.
    const instant=c.instant&&!fullBag&&!whistle;
    const windows=instant||fullBag||whistle?[]:[[c.checkHours*3600,full],[(awake-full*c.checkHours)*3600,1],[c.sleepHours*3600,1]].filter(([s,n])=>s>0&&n);
    const direct=strength[choice.name],extra=resource[choice.name];
    // Preserve the distribution of EX +1 / +2 rolls at the bag boundary.
    const drops=foodExtra===1.5?foods.flatMap(([id,n])=>[[id,n-.5],[id,n+.5]]):foods;
    const cap=skillCap(p,c.skillId);
    const rawSeconds=p.seconds*(1-.002*k)*(1-ribbon.speed/100);
    return {p,c,area,unitBerry,foods,mean:qty/foods.length,raw:raw/foods.length,metricKey,metricLabel,two,
      exInterval,foodExtra,berryMultiplier,ribbon,choice,whistle,fullBag,factor,burst,effectCap:effectCap(choice.name),
      // Community approximation shared with the independent graduation test.
      // https://wikiwiki.jp/poke_sleep/ポケモンの一覧/スキル天井影響一覧
      pity:two?Math.max(1,Math.ceil(144000/p.seconds)):78,
      primary,exCarry,exRate,instant,drops,berryPower,profiles:new Map(),
      bag:(c.carryBase||baseCarry(p))+ribbon.capacity+exCarry,rawSeconds,
      pace:factor*exInterval/(c.camp&&!whistle?1.2:1),windows,direct,extra,cap};
  }
  // The box panel omits Helping Bonus. The party panel includes it, but
  // excludes camp, EX and energy. Both truncate only after all panel factors.
  // https://wikiwiki.jp/poke_sleep/おてつだい/おてつだい時間
  const panel=(raw,speed,reduction)=>Math.max(1,Math.floor(raw*speed*(100-reduction)/100+1e-9));
  // The team simulator changes parties mid-day. Reapply teammate bonuses
  // before the panel rounds to seconds, including each active bonus only once.
  function withTeammates(result,otherBonuses){
    const reduction=Math.min(35,result.speedReduction+5*(otherBonuses+Number(result.active.includes('helperBonus'))));
    return panel(result.rawSeconds,result.speedNature,reduction)*result.pace;
  }
  function speedTable(p,config){
    const c=normalize(p,config),ctx=setup(p,c);
    if(!ctx)return [];
    const active=c.subskills.filter((s,i)=>s&&levels[i]<=c.level);
    const own=active.includes('helperBonus')?1:0;
    const current=byNature.get(c.nature.toLowerCase()).speed;
    const speedBonus=(active.includes('speedM')?14:0)+(active.includes('speedS')?7:0);
    const factors=neutralOnly(p)?[1]:[1.075,1,.9];
    return [0,7,14,21].map(bonus=>{
      const reduction=Math.min(35,bonus+5*(c.hb+own));
      return factors.map(speed=>({
        seconds:panel(ctx.rawSeconds,speed,reduction),
        current:bonus===speedBonus&&speed===current,reduction
      }));
    });
  }
  // State before each help is the number of free spaces in the bag. A berry
  // crossing capacity is fed automatically. Ingredients exceeding the remaining
  // room are discarded, even on the roll which fills the bag. Only subsequent
  // rolls turn into pure berry helps. https://wikiwiki.jp/poke_sleep/最大所持数
  // Cache per (probability, berry quantity, capacity) within one comparison.
  function inventory(ctx,food,berries,capacity){
    const key=food+'/'+berries+'/'+capacity;
    if(ctx.profiles.has(key))return ctx.profiles.get(key);
    const {drops}=ctx;
    const portion=food/drops.length;
    const limit=capacity; // Even the smallest possible roll occupies one space.
    const normal=new Float64Array(limit+1);
    const rejected=drops.map(()=>new Float64Array(limit+1));
    let states=new Float64Array(limit+1),next=states.slice();
    states[capacity]=1;
    for(let i=1;i<=limit;i++){
      next.fill(0);
      let open=0;
      for(let j=0;j<drops.length;j++)rejected[j][i]=rejected[j][i-1];
      for(let spaces=1;spaces<=capacity-i+1;spaces++){
        const chance=states[spaces];
        if(!chance)continue;
        open+=chance;
        if(spaces>berries)next[spaces-berries]+=chance*(1-food);
        for(let j=0;j<drops.length;j++){
          const room=spaces-drops[j][1];
          if(room>0)next[room]+=chance*portion;
          else if(room<0)rejected[j][i]-=chance*portion*room;
        }
      }
      normal[i]=normal[i-1]+Math.min(1,open);
      const old=states;states=next;next=old;
    }
    const result={normal,rejected,byRate:new Map()};
    ctx.profiles.set(key,result);
    return result;
  }
  // Increment in E[min(successes, stock)] on step i equals the probability
  // the bag is open times the probability stock is not full times the rate.
  // This avoids treating fractional average bag capacity as a certain cutoff.
  function activations(profile,rate,two){
    const key=two?rate:-rate;
    if(profile.byRate.has(key))return profile.byRate.get(key);
    const normal=profile.normal,result=new Float64Array(normal.length);
    let zero=1,one=0;
    for(let i=1;i<normal.length;i++){
      result[i]=result[i-1]+(normal[i]-normal[i-1])*rate*(zero+(two?one:0));
      one=one*(1-rate)+zero*rate;
      zero*=1-rate;
    }
    profile.byRate.set(key,result);
    return result;
  }
  // Unknown progress at a collection boundary: interpolate between two
  // adjacent integer roll counts, independently for each collection window.
  function sample(values,rolls){
    const end=values.length-1;
    if(rolls>=end)return values[end];
    const i=Math.floor(rolls);
    return values[i]+(rolls-i)*(values[i+1]-values[i]);
  }
  function produce(ctx,nature,b) {
    const {p,c,two,pity,whistle,fullBag,drops}=ctx;
    const speedReduction=(b&bits.speedM?14:0)+(b&bits.speedS?7:0);
    const totalBonus=speedReduction+c.hb*5+(b&bits.helperBonus?5:0);
    const reduction=Math.min(35,totalBonus);
    const displayInterval=panel(ctx.rawSeconds,nature.speed,speedReduction);
    const partyInterval=panel(ctx.rawSeconds,nature.speed,reduction);
    const interval=partyInterval*ctx.pace;
    const helps=c.hours*3600/interval;
    const bag=ctx.bag+(b&bits.invL?18:0)+(b&bits.invM?12:0)+(b&bits.invS?6:0);
    const carry=c.camp&&!whistle?Math.ceil(bag*1.2):bag;
    const berryQty=p.berryQty+(b&bits.fruitS?1:0);
    const food=fullBag?0:Math.min(1,p.foodRate*.01*nature.food*(1+(b&bits.ingS?.18:0)+(b&bits.ingM?.36:0)));
    const skill=whistle||fullBag?0:Math.min(1,ctx.choice.rate*.01*(c.newYearSkills?1.25:c.skillBoost)*ctx.exRate*nature.proc*(1+(b&bits.skillS?.18:0)+(b&bits.skillM?.36:0)));
    const effective=skill&&c.pityMode?skill/(1-Math.pow(1-skill,pity)):skill;
    const skillLevel=Math.min(ctx.cap,c.skillLevel+Number(ctx.primary)+(c.newYearSkills&&!whistle&&!fullBag?1:0)+(b&bits.lvM?2:0)+(b&bits.lvS?1:0));
    let normalHelps=fullBag?0:helps,skills=helps*effective;
    // Mimikyu may get a triple burst only once until the next sleep report.
    // The 18.5% chance is a community estimate, also used for team analysis.
    // https://wikiwiki.jp/poke_sleep/メインスキル/きのみバースト/ばけのかわ
    const disguise=skill>0&&ctx.choice.name==='画皮（树果遽增）';
    const lucky=.185;
    let noTriple=1;
    if(disguise&&ctx.instant){
      const daily=86400/interval,probability=effective*lucky;
      noTriple=Math.pow(1-probability,Math.floor(daily))*(1-(daily%1)*probability);
    }
    const quantities=new Array(drops.length).fill(0);
    if(ctx.windows.length){
      const bagModel=inventory(ctx,food,berryQty,carry);
      const triggers=activations(bagModel,effective,two);
      normalHelps=skills=0;
      for(const [duration,count] of ctx.windows){
        const rolls=duration/interval,repeats=count*c.hours/24;
        normalHelps+=sample(bagModel.normal,rolls)*repeats;
        const stored=sample(triggers,rolls);
        skills+=stored*repeats;
        if(disguise){
          const first=sample(activations(bagModel,effective,false),rolls);
          const second=stored-first;
          noTriple*=Math.pow(1-lucky*(first+(1-lucky)*second),count);
        }
        for(let j=0;j<drops.length;j++)quantities[j]-=sample(bagModel.rejected[j],rolls)*repeats;
      }
      normalHelps=Math.min(helps,normalHelps);
      skills=Math.min(normalHelps*effective,skills);
    }
    const overflowHelps=helps-normalHelps,foodRolls=normalHelps*food;
    const rawBerries=(helps-foodRolls)*berryQty;
    const berryCount=whistle?Math.round(rawBerries):rawBerries;
    const berryEnergy=berryCount*ctx.unitBerry;
    let foodCount=0,foodEnergy=0;
    for(let j=0;j<drops.length;j++){
      const [id,qty]=drops[j];
      const expected=Math.max(0,foodRolls*qty/drops.length+quantities[j]);
      // The whistle rounds separately for each unlocked slot, even duplicates.
      quantities[j]=whistle?Math.round(expected):expected;
      foodCount+=quantities[j];
      foodEnergy+=quantities[j]*foodBase[id]*ctx.area;
    }
    const discarded=whistle?0:Math.max(0,foodRolls*ctx.mean-foodCount);
    const effectLevel=Math.min(skillLevel,ctx.effectCap);
    const triples=(1-noTriple)*c.hours/24;
    const skillBerries=(ctx.burst?.[effectLevel-1]||0)*(skills+2*triples);
    const direct=(ctx.direct?.[effectLevel-1]||0)*ctx.area;
    const payout=ctx.choice.name==='能量填充S(X~Y)'||ctx.choice.name==='蓄力（能量填充S）'?direct:Math.ceil(direct-1e-9);
    const skillEnergy=payout*skills+skillBerries*ctx.unitBerry;
    const total=berryEnergy+foodEnergy+skillEnergy;
    return {helps,interval,displayInterval,partyInterval,carry,berryCount,berryEnergy,foodCount,foodEnergy,skills,skillEnergy,total,normalHelps,overflowHelps,
      quantities,discarded,triples,totalBonus,speedReduction,skillLevel,effectLevel,skillBerries,foodRate:food*100,skillRate:skill*100,
      effectiveSkillRate:effective*100,foodRolls,berryQty,reduction};
  }
  function evaluate(p,config) {
    const c=normalize(p,config),ctx=setup(p,c);
    if(!ctx)return {valid:false,reason:'缺少基础概率或食材数据，暂不推算。',warnings:[],active:[],ingredients:{},config:c};
    const active=c.subskills.filter((id,i)=>id&&levels[i]<=c.level);
    const v=produce(ctx,byNature.get(c.nature.toLowerCase()),active.reduce((b,id)=>b|bits[id],0));
    const metric=v[ctx.metricKey],ingredients={},warnings=[];
    if(!ctx.fullBag)ctx.drops.forEach(([id],i)=>{
      ingredients[id]=(ingredients[id]||0)+v.quantities[i];
    });
    if(c.level>70)warnings.push('超过当前 Lv.70 上限，结果为推演。');
    if(!ctx.fullBag&&v.overflowHelps>0.01)warnings.push('预计有 '+v.overflowHelps.toFixed(1)+' 次帮忙发生在满包后，只计树果。');
    if(v.discarded>.005)warnings.push('装满背包的最后一次采集，预计有 '+v.discarded.toFixed(2)+' 份食材装不下，已扣除。');
    if(v.totalBonus>35)warnings.push('帮忙速度与帮手奖励合计缩短 '+v.totalBonus+'%，超过 35% 的部分未生效。');
    if(ctx.primary&&!ctx.fullBag)warnings.push('EX 主要喜好使发动等级 +1，最高为 Lv.'+ctx.cap+'。'+(ctx.exCarry?'持有上限另加 '+ctx.exCarry+'，先于露营加成。':''));
    if(ctx.exRate>1&&c.skillBoost>1&&!ctx.fullBag)warnings.push('EX 通常不会抽到与活动同类的加成。本次按自选情景将技能倍率 ×1.25 与 ×'+c.skillBoost+' 相乘。');
    if(c.map===10002&&c.favTypes.length&&!maps[10002].primary.includes(c.favTypes[0]))warnings.push('天青沙滩 EX 的第一喜好通常为水、飞行或妖精。当前按自选情景试算。');
    if(ctx.whistle)warnings.push('帮手哨按满活力 3 小时计算，树果及各档食材分别取整。忽略满包、露营券与活动加成，不发动主技能。技能触发类评级改看综合能量。');
    else if(ctx.fullBag)warnings.push('全天满包时，从第一次帮忙起只产树果。所有同种组合均按全天满包排名。');
    else if(ctx.burst)warnings.push('技能树果按本体树果单价折算，含四名队友的预估贡献。实战产量请在队伍分析中查看。');
    else if(!ctx.direct)warnings.push('辅助效果未折算成能量，建议比较同类技能的触发次数。');
    if(c.map&&!maps[c.map].types.length&&c.favTypes.length<3)warnings.push('岛屿喜好树果未选满，未选中的属性按非喜好计算。');
    if(ctx.choice.name==='画皮（树果遽增）'&&!ctx.whistle)warnings.push('画皮按每次约 18.5% 大成功估算，每天最多一次，成功时全队技能树果变为三倍。');
    if(p.skill==='蓄力（能量填充S）')warnings.push('蓄力按持续在队、每次 25% 概率释放和第 10 层后必释放的长期均值估算。');
    if(p.id==='491')warnings.push('梦魇只计直接能量，未扣除队友的活力损失。');
    if(p.id==='151')warnings.push('十项全能按所选技能的发动率推算，未将糖果折算为能量。');
    if(p.skill==='精神击破（树果领域）')warnings.push('只计直接能量，未模拟树果领域叠层。');
    if(c.skillLevel>ctx.cap)warnings.push('主技能按 Lv.'+ctx.cap+' 上限计算。');
    if(Array.isArray(config?.subskills)&&config.subskills.some((s,i)=>s&&!c.subskills[i]))warnings.push('已忽略重复或无效的副技能。');
    const extra=ctx.fullBag?null:ctx.extra;
    return {valid:true,reason:'',...v,metric,score:metric,metricKey:ctx.metricKey,metricLabel:ctx.metricLabel,ingredients,active,warnings,
      config:c,fullBag:ctx.fullBag,unitBerry:ctx.unitBerry,pity:ctx.pity,stock:ctx.two?2:1,skillCap:ctx.cap,
      skillSummary:p.id==='151'?'十项全能 Lv.'+v.skillLevel+' · '+ctx.choice.name+' Lv.'+v.effectLevel:ctx.choice.name+' · Lv.'+v.skillLevel,
      skillName:ctx.choice.name,skillId:ctx.choice.id,foodExtra:ctx.foodExtra,berryMultiplier:ctx.berryMultiplier,
      ribbon:ctx.ribbon,exInterval:ctx.exInterval,exCarry:ctx.exCarry,exRate:ctx.exRate,instant:ctx.instant,
      rawSeconds:ctx.rawSeconds,pace:ctx.pace,berryPower:ctx.berryPower,energyFactor:ctx.factor,speedNature:byNature.get(c.nature.toLowerCase()).speed,
      skillOutput:extra?{label:extra[0],count:extra[1][v.effectLevel-1]*v.skills}:null};
  }
  // A rank counts each legal set of unlocked skills and nature exactly once.
  // A scouting probability counts the weighted paths to those sets instead.
  // Keep both measures through compression, since their denominators differ.
  const samples=17000; // Legacy property: default Lv.60, no forced gold.
  const rankKeys=Object.keys(judgeOptions);
  const cohorts=new Map(),cache=new Map();
  const natureGroups=new Map();
  for(const nature of natures.slice(1)){
    const key=[nature.speed,nature.food,nature.proc].join('/');
    const row=natureGroups.get(key)||{nature,count:0};
    row.count++;
    natureGroups.set(key,row);
  }
  const passive=bits.expR|bits.expSleep|bits.energy|bits.dream;
  const choices=subskills.slice(1),goldChoices=choices.filter(s=>s.weight===4);
  const sumWeight=skills=>skills.reduce((sum,s)=>sum+s.weight,0);
  const normalVariants=[...natureGroups.values()],neutralVariant=[{nature:natures[0],count:1}];
  function drawSets(slots,locks){
    // Dynamic programming sums all valid orders without enumerating up to
    // 17P5 * 25 draws. Once the same set is drawn, the next odds are identical.
    let masks=new Map([[0,{mass:1,used:0}]]);
    for(let i=0;i<slots;i++){
      const allowed=i<locks?goldChoices:choices,total=sumWeight(allowed);
      const next=new Map();
      for(const [mask,row] of masks){
        const step=row.mass/(total-row.used);
        for(const skill of allowed){
          if(mask&skill.bit)continue;
          const b=mask|skill.bit;
          let item=next.get(b);
          if(!item){
            item={mass:0,used:row.used+skill.weight};
            next.set(b,item);
          }
          item.mass+=step*skill.weight;
        }
      }
      masks=next;
    }
    return masks;
  }
  // Use the same uncompressed draw sets as the scouting model. Even skills
  // that contribute no direct Strength can be part of the requested set.
  function skillSetOdds(ids,locks,tries){
    if(!Array.isArray(ids)||!ids.length||ids.length>levels.length||ids.some(id=>typeof id!=='string'||!Object.hasOwn(bits,id)||!bits[id])||
       new Set(ids).size!==ids.length||!Number.isInteger(locks)||locks<0||locks>3||
       !Number.isInteger(tries)||tries<1||tries>9999)throw RangeError('skill set');
    const target=ids.reduce((v,id)=>v|bits[id],0);
    const requiredOther=ids.filter(id=>!goldChoices.some(s=>s.id===id)).length;
    return levels.map((level,i)=>{
      const slots=i+1,fixed=Math.min(locks,slots);
      const reason=slots<ids.length?'slots':slots-fixed<requiredOther?'gold':'';
      let single=0;
      if(!reason){
        for(const [mask,row] of drawSets(slots,fixed))if((mask&target)===target)single+=row.mass;
      }
      single=Math.min(1,single);
      const repeat=single===0?0:single===1?1:-Math.expm1(tries*Math.log1p(-single));
      return {level,slots,single,repeat,reason};
    });
  }
  function cohort(slots,locks,fixed){
    const key=[slots,locks,fixed].join('/');
    if(cohorts.has(key))return cohorts.get(key);
    const masks=drawSets(slots,locks);
    // Passive skills and natures with identical modifiers share a calculation.
    // Ordinary species retain all 25 names, including the five neutral ones.
    const compressed=new Map();
    for(const [mask,{mass}] of masks){
      const b=mask&~passive;
      const group=compressed.get(b)||{mask:b,mass:0,count:0};
      group.count++;
      group.mass+=mass;
      compressed.set(b,group);
    }
    const groups=[...compressed.values()];
    const variants=fixed?neutralVariant:normalVariants;
    const multiplicity=fixed?1:natures.length-1;
    const size=groups.length*variants.length;
    const counts=new Uint16Array(size),odds=new Float64Array(size),bonus=new Uint8Array(size);
    let i=0;
    for(const g of groups)for(const n of variants){
      counts[i]=g.count*n.count;
      odds[i]=g.mass*n.count/multiplicity;
      bonus[i++]=g.mask&bits.helperBonus?1:0;
    }
    const pool={groups,variants,counts,odds,bonus,size,samples:masks.size*multiplicity};
    cohorts.set(key,pool);
    return pool;
  }
  let bytes=0;
  const cacheLimit=12*1024*1024;
  function retain(key,row){
    while(bytes+row.bytes>cacheLimit&&cache.size){
      const oldest=cache.keys().next().value;
      bytes-=cache.get(oldest).bytes;
      cache.delete(oldest);
    }
    bytes+=row.bytes;
    cache.set(key,row);
  }
  function distribution(p,c){
    const ctx=setup(p,c);
    const slots=levels.filter(lv=>lv<=c.level).length,locks=Math.min(slots,c.goldLocks);
    // Only context affecting production belongs in the key. Switching a
    // metric, nature or subskill must reuse the same species distribution.
    const key=JSON.stringify([p.id,p.type,p.seconds,p.carry,p.berryQty,p.foodRate,p.skillRate,p.skill,p.specialty,
      ctx.foods,c.level,c.camp,c.bonus,c.skillLevel,c.sleepHours,c.checkHours,c.hb,locks,c.skillId,c.skillBoost,!!c.newYearSkills,
      c.hours,c.pityMode,ctx.fullBag,ctx.rawSeconds,ctx.pace,ctx.bag,ctx.unitBerry,ctx.burst,ctx.instant,ctx.primary,ctx.exRate,ctx.drops]);
    if(cache.has(key)){
      const row=cache.get(key);
      cache.delete(key);
      cache.set(key,row);
      return row;
    }
    const pool=cohort(slots,locks,neutralOnly(p));
    const columns=Object.fromEntries(rankKeys.map(k=>[k,new Float64Array(pool.size)]));
    let i=0;
    for(const g of pool.groups)for(const n of pool.variants){
      const v=produce(ctx,n.nature,g.mask);
      for(const k of rankKeys)columns[k][i]=v[k];
      i++;
    }
    // Account for the sorted value and cumulative count arrays as well.
    const row={pool,columns,index:{},bytes:pool.size*rankKeys.length*20};
    retain(key,row);
    return row;
  }
  // Merge floating point noise, without tying values rounded for display.
  const tolerance=x=>Math.max(1,Math.abs(x))*1e-10;
  function indexColumn(dist,key){
    if(dist.index[key])return dist.index[key];
    const values=dist.columns[key],{counts,samples}=dist.pool;
    const freq=new Map();
    for(let i=0;i<values.length;i++){
      const x=values[i];
      freq.set(x,(freq.get(x)||0)+counts[i]);
    }
    const sorted=Float64Array.from(freq.keys()).sort();
    const cumulative=new Uint32Array(sorted.length+1);
    let distinct=0;
    for(const x of sorted){
      if(!distinct||x-sorted[distinct-1]>tolerance(x)){
        sorted[distinct]=x;
        cumulative[distinct+1]=cumulative[distinct];
        distinct++;
      }
      cumulative[distinct]+=freq.get(x);
    }
    let i=0;
    while(cumulative[i+1]<samples/2)i++;
    const reference=cumulative[i+1]===samples/2?(sorted[i]+sorted[i+1])/2:sorted[i];
    return dist.index[key]={sorted,cumulative,reference,distinct,best:sorted[distinct-1]};
  }
  function compare(dist,key,value){
    const {samples}=dist.pool;
    const {sorted,cumulative,reference,distinct,best}=indexColumn(dist,key);
    let low=0,high=distinct;
    const eps=tolerance(value);
    while(low<high){
      const m=(low+high)>>>1;
      if(sorted[m]<value-eps)low=m+1;
      else high=m;
    }
    const lower=cumulative[low];
    const matched=low<distinct&&Math.abs(sorted[low]-value)<=eps;
    const ties=matched?cumulative[low+1]-lower:0;
    const better=samples-lower-ties;
    const same=ties===samples;
    // Incomplete builds or a build excluded by the gold lock may fall
    // between attainable values. Report their position as an estimate.
    const rank=same?null:Math.min(samples,1+better);
    const denseRank=same?null:Math.min(distinct,distinct-low+(matched?0:1));
    return {value,rank,denseRank,distinct,samples,lower,ties,better,best,reference,
      estimated:!matched,percentile:same?null:(lower+.5*ties)*100/samples};
  }
  function ranks(p,config,keys=rankKeys){
    const out=evaluate(p,config);
    if(!out.valid)return {};
    const dist=distribution(p,out.config);
    return Object.fromEntries(keys.filter(k=>Object.hasOwn(dist.columns,k)).map(k=>[k,compare(dist,k,out[k])]));
  }
  function percentiles(p,config,keys=rankKeys){
    return Object.fromEntries(Object.entries(ranks(p,config,keys)).map(([key,r])=>[key,r.percentile]));
  }
  function screening(p,config,improvement=0,requireBonus=false){
    const out=evaluate(p,config);
    if(!out.valid)return null;
    const {pool,columns}=distribution(p,out.config);
    const values=columns[out.metricKey];
    let count=0,probability=0;
    // A percentage gain over zero is undefined. Count only strictly better outcomes.
    const relativeAvailable=out.metric>0;
    const relative=relativeAvailable&&improvement>0;
    const threshold=relative?out.metric*(1+improvement/100):out.metric,eps=tolerance(threshold);
    for(let i=0;i<pool.size;i++){
      if(requireBonus&&!pool.bonus[i])continue;
      if(relative?values[i]>=threshold-eps:values[i]>threshold+eps){
        probability+=pool.odds[i];
        count+=pool.counts[i];
      }
    }
    return {count,samples:pool.samples,probability:Math.min(1,probability),threshold,relativeAvailable,label:out.metricLabel};
  }
  function percentile(p,config){
    const out=evaluate(p,config);
    if(!out.valid)return {...out,percentile:null,grade:'—',decision:out.reason,samples:0,reference:null,graduated:false,
      rank:null,denseRank:null,distinct:0,lower:0,better:0,ties:0,best:null,graduation:null};
    const c=out.config;
    const stats=compare(distribution(p,c),out.metricKey,out.metric);
    const pr=stats.percentile;
    const grade=stats.percentile===null?'—':pr>=99?'S+':pr>=95?'S':pr>=85?'A':pr>=60?'B':pr>=30?'C':'D';
    const graduation=window.AtlasGraduation?.evaluate?.(p,c)||null;
    const graduated=!!graduation?.graduated;
    const decision=stats.percentile===null?(out.metricKey==='skillEnergy'&&out.metric===0?'此技能未折算为能量，可查看主技能触发次数':'同种组合在此项全部同分')
      :pr>=95?'同种表现突出，优先培养':pr>=85?'潜力出色，建议保留':pr>=60?'值得保留，视队伍需求培养'
      :pr>=30?'可作过渡，优先补齐队伍需求':'建议继续筛选，暂缓投入稀缺资源';
    const pending=c.subskills.filter((id,i)=>!id&&levels[i]<=c.level).length;
    if(pending)out.warnings.push('有 '+pending+' 个已解锁的副技能留空，按无加成估算。');
    return {...out,...stats,percentile:pr,grade,decision,graduation,graduated,pending,
      advantage:stats.reference>0?(out.metric/stats.reference-1)*100:0};
  }
  const methodology=[
    '只比较同种、同等级、同食材与相同环境的个体。从 17 个副技能中选出所有已解锁的组合，不重复、不计顺序，锁金时只保留符合条件的组合。梦幻和达克莱伊没有性格加减，每组只算一次。其他宝可梦每组分别计算 25 种性格。',
    '相同产出并列一个档位。百分位按低于本次产出的组合数加上一半同分组合数计算。再捕获概率另按金、蓝、白每项 2、6、12.5 的相对权重逐项不放回计算。',
    '个体评级默认岛屿加成 95%、全天活力 100%、主技能满级。队友帮手奖励只填写其余四位，自己的帮手奖励解锁后自动计入。帮忙速度类副技能合计最多缩短 35% 的间隔。',
    '个体面板不含帮手奖励，队伍面板含已解锁的自身奖励和队友奖励，均向下取整到秒。实际间隔再计活力、露营和 EX 修正。',
    '按时收取时，按每次帮忙前背包剩余空间的概率累积产出。装不下的食材丢弃，满包后只产树果。技能用长期保底率和一至两次蓄积上限估算。随产随收忽略背包及蓄积限制。未模拟官方未公开的每日动态修正与预排队列。',
    '综合能量计入采集树果、食材原料、直接技能能量和技能树果折算值。技能树果按四位队友估算。新月祈祷按超能力种数计，画皮按每日一次大成功上限计。未加入菜谱与料理暴击。'
  ];
  window.AtlasEval={withTeammates,speedTable,defaultConfig,ratingDefaults,metricAvailable,canFullBag,skillCap,skillBonus,skillBase,normalize,evaluate,percentile,percentiles,ranks,screening,skillSetOdds,baseCarry,natures,neutralOnly,naturesFor,natureFor,subskills,levels,foodLevels,foodBase,berryBase,methodology,samples,maps,canShine,judgeOptions,mew,ribbonHours,ribbonEffect,strength,resource};
})();
