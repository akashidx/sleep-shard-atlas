// 同种个体毕业判定。参数依据 iqdooh.top 的公开毕业标准及物种表。
// 本站另设树果型四档门槛、能量型、树果型和功能型前 0.5% 称号与食材型前 1% 称号。没有专属能量参数时沿用本职标准。
(() => {
  'use strict';
  // [tables]
  const evolutions = {"1":"3","2":"3","4":"6","5":"6","7":"9","8":"9","10":"12","11":"12","19":"20","23":"24","27":"28","35":"36","37":"38","7006":"7007","39":"40","50":"51","52":"53","54":"55","56":"57","58":"59","69":"71","70":"71","74":"76","75":"76","79":"80","81":"462","82":"462","84":"85","92":"94","93":"94","104":"105","133":"134","147":"149","148":"149","152":"154","153":"154","155":"157","156":"157","158":"160","159":"160","172":"26","173":"36","174":"40","175":"468","176":"468","177":"178","179":"181","180":"181","194":"195","7054":"980","198":"430","215":"461","228":"229","246":"248","247":"248","252":"254","253":"254","255":"257","256":"257","258":"260","259":"260","280":"282","281":"282","287":"288","304":"306","305":"306","316":"317","328":"330","329":"330","333":"334","353":"354","360":"202","363":"365","364":"365","371":"373","372":"373","387":"389","388":"389","390":"392","391":"392","393":"395","394":"395","403":"405","404":"405","425":"426","438":"185","439":"122","440":"113","447":"448","453":"454","459":"460","517":"518","546":"547","557":"558","590":"591","627":"628","696":"697","710":"711","710-2":"711-2","710-3":"711-3","710-4":"711-4","714":"715","736":"738","737":"738","742":"743","759":"760","848":"849","906":"908","907":"908","909":"911","910":"911","912":"914","913":"914","921":"923","922":"923","957":"959","958":"959","974":"975"};
  const usable = {"1":"AAA","2":"AAA","3":"AAA","4":"AAA","5":"AAA","6":"AAA","7":"AAA+ABB","8":"AAA+ABB","9":"AAA+ABB","50":"","51":"","69":"AAA","70":"AAA","71":"AAA","74":"AAA","75":"AAA","76":"AAA","83":"AAA","92":"ABB","93":"ABB","94":"ABB","113":"AAA","115":"","122":"","127":"AAA","132":"","147":"AAA+ABB","148":"AAA+ABB","149":"AAA+ABB","194":"AAA","7054":"AAA","195":"AAA","225":"AAA","242":"AAA","246":"AAA+ABB","247":"AAA+ABB","248":"AAA+ABB","303":"","304":"AAA","305":"AAA","306":"AAA","328":"AAA","329":"AAA","330":"AAA","359":"AAA","403":"AAA+ABB","404":"AAA+ABB","405":"AAA+ABB","439":"","440":"AAA","442":"AAA","453":"AAA","454":"AAA","459":"AAA","460":"AAA","546":"AAA","547":"AAA","590":"AAA","591":"AAA","710":"AAA","710-2":"AAA","710-3":"AAA","710-4":"AAA","711":"AAA","711-2":"AAA","711-3":"AAA","711-4":"AAA","736":"AAA+ABB","737":"AAA+ABB","738":"AAA+ABB","742":"AAA+ABB","743":"AAA+ABB","759":"AAA+ABB","760":"AAA+ABB","764":"","780":"AAA","845":"AAA","906":"AAA","907":"AAA","908":"AAA","909":"AAA","910":"AAA","911":"AAA","912":"AAA","913":"AAA","914":"AAA","974":"AAA","975":"AAA","980":"AAA"};
  const demand = {"咖啡":84,"肠":84,"油":96,"土豆":90,"蛋":105,"苹果":105,"番茄":99,"奶":123,"叶子":90,"玉米":84,"豆":84,"牛油果":84,"南瓜":60,"蘑菇":93,"姜":117,"葱":81,"蜜":114,"可可":90,"坚果":90};
  // ID → 基础间隔、食材率、技能率、A/B/C 食材、A1/A30/A60/B30/B60/C60 数量
  const production = {
    "3": [2800,0.266,0.021,"蜜","番茄","土豆",2,5,7,4,7,6],
    "6": [2400,0.224,0.016,"肠","姜","叶子",2,5,7,4,7,6],
    "9": [2800,0.275,0.021,"奶","可可","肠",2,5,7,3,5,7],
    "28": [2800,0.108,0.043,"南瓜","玉米","土豆",1,2,4,4,6,7],
    "51": [2650,0.19,0.02,"番茄","葱","豆",2,5,7,3,4,8],
    "71": [2800,0.233,0.039,"番茄","土豆","葱",2,5,7,4,6,4],
    "76": [3100,0.28,0.052,"豆","土豆","蘑菇",2,5,7,4,6,4],
    "83": [3000,0.16,0.043,"葱","肠","姜",2,5,7,8,13,12],
    "94": [2200,0.166,0.024,"叶子","蘑菇","油",2,5,7,4,6,8],
    "113": [3300,0.236,0.023,"蛋","土豆","蜜",2,5,7,4,7,8],
    "115": [2650,0.222,0.032,"姜","土豆","豆",2,5,7,4,6,8],
    "122": [2800,0.216,0.039,"番茄","土豆","葱",2,5,7,4,6,4],
    "127": [2400,0.216,0.031,"蜜","苹果","肠",2,5,7,5,8,7],
    "132": [3500,0.201,0.036,"油","葱","尾巴",2,5,7,3,5,3],
    "149": [2600,0.264,0.026,"叶子","玉米","油",2,5,7,4,7,8],
    "195": [3400,0.19,0.032,"蘑菇","土豆","肠",2,5,7,6,10,12],
    "225": [2500,0.188,0.03,"蛋","苹果","可可",2,5,7,6,9,5],
    "242": [3100,0.238,0.023,"蛋","土豆","蜜",2,5,7,4,7,8],
    "248": [2700,0.266,0.052,"姜","豆","肠",2,5,7,5,8,8],
    "303": [3200,0.204,0.038,"油","玉米","番茄",2,5,7,4,6,8],
    "306": [3000,0.285,0.052,"肠","咖啡","豆",2,5,7,3,5,7],
    "330": [2700,0.172,0.039,"牛油果","叶子","豆",2,5,7,6,9,12],
    "359": [2950,0.178,0.038,"可可","苹果","蘑菇",2,5,7,8,12,7],
    "405": [2400,0.2,0.023,"番茄","油","咖啡",2,5,7,4,7,5],
    "430": [3200,0.143,0.067,"咖啡","豆","叶子",1,2,4,3,6,4],
    "442": [3500,0.198,0.036,"蘑菇","南瓜","葱",2,5,7,3,5,6],
    "454": [3400,0.229,0.043,"油","肠","肠",2,5,7,5,8,null],
    "460": [3000,0.25,0.044,"番茄","蛋","蘑菇",2,5,7,4,7,5],
    "547": [2400,0.199,0.038,"坚果","牛油果","番茄",2,5,7,3,5,7],
    "558": [3200,0.239,0.064,"牛油果","土豆","油",1,2,4,3,5,5],
    "591": [3500,0.204,0.047,"蘑菇","蛋","番茄",2,5,7,7,10,11],
    "701": [2400,0.192,0.052,"叶子","姜","肠",1,2,4,3,4,5],
    "711-2": [3100,0.13,0.049,"南瓜","豆","土豆",2,5,7,11,18,15],
    "711": [3200,0.13,0.049,"南瓜","豆","土豆",2,5,7,11,18,15],
    "711-3": [3300,0.13,0.049,"南瓜","豆","土豆",2,5,7,11,18,15],
    "711-4": [3400,0.13,0.049,"南瓜","豆","土豆",2,5,7,11,18,15],
    "738": [2800,0.194,0.051,"咖啡","蘑菇","蜜",2,5,7,4,7,11],
    "743": [2300,0.194,0.025,"蜜","油","玉米",2,5,7,4,6,5],
    "760": [2800,0.229,0.013,"玉米","肠","蛋",2,5,7,6,10,9],
    "764": [2500,0.167,0.035,"玉米","姜","可可",2,5,7,6,9,7],
    "780": [3500,0.294,0.046,"豆","牛油果","肠",2,5,7,3,4,7],
    "845": [2700,0.165,0.039,"油","土豆","蛋",2,5,7,4,7,8],
    "908": [2600,0.19,0.022,"土豆","奶","姜",2,5,7,6,9,8],
    "911": [2700,0.268,0.062,"苹果","肠","叶子",2,5,7,4,6,5],
    "914": [2600,0.232,0.024,"豆","葱","油",2,5,7,2,4,6],
    "975": [2800,0.209,0.042,"土豆","肠","南瓜",2,5,7,5,9,4],
    "980": [3500,0.208,0.055,"可可","咖啡","土豆",2,5,7,4,7,9],
  };
  // [/tables]
  const names = new Map(window.AtlasDex.map(p=>[String(p.id),p.name]));
  const {natures,neutralOnly,natureFor}=window.AtlasEval;
  const neutralPool=[natures[0]];
  const modifiable = {speedS:'speedM',skillS:'skillM',ingS:'ingM'};
  const skillLabels = {speedS:'帮忙速度',skillS:'技能概率',ingS:'食材概率'};
  const lowered = new Set(['702','243','244','245','488','150']);
  const berryPromotion = new Set(['243','244','245','488','150']);
  const grades = ['不合格','和解','毕业','大毕业','超级毕业'];
  const cutoffs = {
    // 本站树果型门槛，依次为和解、毕业、大毕业、超级毕业。
    fruit: [[1.70,1.80,1.90,2],[1.55,1.65,1.75,2]],
    skill: [[1.60,1.75,1.84,2],[1.55,1.60,1.70,1.90]],
    special:[[1.55,1.60,1.84,2],[1.50,1.55,1.70,1.90]],
    food:  [[1.58,1.63,1.75,2],[1.48,1.55,1.70,1.90]]
  };
  const energyLimits = [[30,20,10,3],[50,30,15,5]];
  // 按最终形态给出间隔与技能率。树果型技能按方向折成等量树果，固定技能按档位换算。
  const energy = {
    778: {time:2500, base:.035, normal:56.17, reverse:40.278},
    254: {time:2300, base:.030, normal:50, reverse:36.6},
    392: {time:2400, base:.033, normal:50, reverse:37.2},
    628: {time:2400, base:.035, normal:50, reverse:39},
    715: {time:2700, base:.048, berry:[234,300,384,492]},
    196: {time:2400, base:.044, berry:[174,224,286,366]},
    181: {time:2500, base:.047, berry:[168,214,274,352]},
    381: {time:2800, base:.030, dragons:[51.6,57.6,65.4,71.5,78]}
  };
  const idOf = p => String(p.id ?? p.number);
  const finalOf = id => evolutions[id] || id;
  function kind(p) {
    const id=idOf(p);
    if (energy[finalOf(id)]) return 'energy';
    if (id==='491' || p.specialty==='树果') return 'fruit';
    return p.specialty==='食材' ? 'food' : 'skill';
  }
  function perHelp(p, seconds, pity) {
    return pity ? p / (1 - (1-p) ** Math.ceil(144000/seconds)) : p;
  }
  function energyProfile(final, level, config){
    const e=energy[final];
    if (!e) return null;
    const d=Math.max(config.latiasActive ? 2 : 1,Number(String(config.dragonCount ?? 1).replace(/^d/,''))||1);
    const weight=e.berry ? 6858/e.berry[level/10-5] :
      e.dragons ? (e.dragons[d-1] ?? e.dragons[0])+(config.latiasActive ? 10 : 0) :
      config.direction==='reverse' ? e.reverse : e.normal;
    const rate = factor => perHelp(e.base*factor,e.time,config.pityOn);
    const baseline = 1+rate(1)*weight;
    return {key:[e.time,e.base,weight,!!config.pityOn].join('/'),
      scale:(proc,fruit)=>(1+Number(fruit)+weight*rate(proc))/baseline};
  }
  const tierOf = level => level>=80 ? 80 : level>=70 ? 70 : level>=60 ? 60 : 50;
  function setup(p,c){
    const id=idOf(p), final=finalOf(id), type=kind(p);
    const level=tierOf(c.level);
    const count=Number.isInteger(c.slotCount) ? Math.min(5,Math.max(0,c.slotCount)) : Math.max(3,level/10-3);
    const all=(c.subskills || []).slice(0,5);
    const upgraded=[];
    const active=all.slice(0,count).map(x=>{
      if (c.seed===false || !modifiable[x] || all.includes(modifiable[x]) || c.seedSkip?.includes(x)) return x;
      upgraded.push(skillLabels[x]);
      return modifiable[x];
    });
    const nature=natureFor(p,c.nature);
    const profile=energyProfile(final,level,c);
    return {id,final,type,level,count,active,nature,profile,upgraded,gold:active.includes('helperBonus')};
  }
  function value(type,skills,n,profile,factors){
    const has=s=>Number(skills.includes(s));
    const interval=(100-14*has('speedM')-7*has('speedS')-5*has('helperBonus'))*n.speed;
    let output;
    if (type==='fruit') output=100+50*has('fruitS');
    else if (type==='food') output=(100+36*has('ingM')+18*has('ingS'))*n.food;
    else {
      const proc=(100+36*has('skillM')+18*has('skillS'))*n.proc;
      output=type==='skill' ? proc : profile ? profile.scale(proc/100,has('fruitS'))*100 : null;
    }
    // Only the displayed verdict needs the two multipliers. Keep cohort generation allocation-free.
    if (factors) {
      factors.output=output/100;
      factors.interval=interval/100;
    }
    return output==null ? null : output/interval;
  }
  function ratio(p,c={}){
    const x=setup(p,c);
    return value(x.type,x.active,x.nature,x.profile);
  }
  // 所有合法五槽面板按生效的增益去重。未解锁的剩余槽可容纳同类 M，
  // 因此只有未配对 S 的数量超过剩余槽数时，才一定会发生银色种子升档。
  const panels = {
    fruit:['speedM','speedS','fruitS'],
    food:['speedM','speedS','ingM','ingS'],
    skill:['speedM','speedS','skillM','skillS'],
    energy:['speedM','speedS','skillM','skillS','fruitS']
  };
  const comparisonCache=new Map();
  function distribution(type,count,gold,profile,fixed=false){
    const key=[type,count,gold,profile?.key,fixed].join(':');
    if (!comparisonCache.has(key)){
      const keys=panels[type], distinct=new Map();
      for (let m=0;m<(1<<keys.length);m++){
        const panel=keys.filter((_,i)=>m & (1<<i));
        if (gold) panel.push('helperBonus');
        const need=panel.filter(s=>modifiable[s] && !panel.includes(modifiable[s])).length;
        if (panel.length>count || need>5-count) continue;
        for (const n of fixed?neutralPool:natures) {
          const v=value(type,panel,n,profile);
          distinct.set(v.toPrecision(12),v);
        }
      }
      comparisonCache.set(key,[...distinct.values()].sort((a,b)=>b-a));
    }
    return comparisonCache.get(key);
  }
  function label(gold,score){
    return (gold?'金帮':'')+grades[score];
  }
  function boundaries(x,standard){
    const {type,id,gold}=x;
    let ranks=[];
    let lines;
    if (type==='energy'){
      const initial=distribution(type,3,gold,standard);
      ranks=energyLimits[Number(gold)];
      lines=ranks.map(rank=>initial[rank-1]);
    } else {
      const table=type==='skill' && lowered.has(id) ? 'special' : type;
      lines=cutoffs[table][Number(gold)];
    }
    return lines.map((ratio,i)=>{
      const grade=label(gold,i+1);
      return {grade,rawGrade:grade,ratio,score:i+1,rank:ranks[i]};
    }).filter(line=>line.ratio!=null);
  }
  const skillFood={
    28:[6,'玉米','土豆','南瓜'], 558:[6,'牛油果','土豆','油'], 701:[6,'叶子','肠','姜'],
    430:[3.87,'蘑菇','肠','豆','咖啡'],303:[1.4585,'土豆','油','番茄','玉米'],743:[2,'蜜','油','玉米']
  };
  function patternOf(c){
    const s=c.slots;
    if (!s || ![0,1].includes(s[1]) || ![0,1,2].includes(s[2])) return '';
    return 'A'+'AB'[s[1]]+'ABC'[s[2]];
  }
  // 该食材表中只有吉利蛋按徽章形态计算。
  const helps=(seconds,level,id)=>86400/(seconds*.45*(1-.002*(level-1))*(id==='113'?.88:1));
  // 参考标准默认按无限持有、无露营券计算。单食材列榜首是食材 M + 冷静的同级日产。
  const columnCache={};
  function topOutputs(level){
    if (columnCache[level]) return columnCache[level];
    const result={}, n=level===50?2:3;
    for (const [id,row] of Object.entries(production)){
      if (id==='430') continue;
      const [seconds,f,s,a,b,c,a0,a1,a2,b1,b2,c2]=row;
      const units={[a]:a0+a1+(n===3?a2:0),[b]:b1+(n===3?b2:0)};
      if (c && c!==b && c!==a) units[c]=n===3 ? c2 : 0;
      const special=skillFood[id]||[];
      for (const name of new Set([a,b,c,...special.slice(1)])){
        if (!demand[name]) continue;
        const expected=(units[name]||0)*f*1.632/n + (special.includes(name)?special[0]*s:0);
        result[name]=Math.max(result[name]||0,expected*helps(seconds,level,id));
      }
    }
    return columnCache[level]=result;
  }
  function coverage(x,pattern,level){
    const r=production[x.final];
    if (!r) return [];
    const n=level===50 ? 2 : 3, actual={};
    const help=helps(r[0],level,x.final);
    const perSlot=help*r[1]*value('food',x.active,x.nature)/n;
    const top=topOutputs(level);
    for (let i=0;i<n&&pattern;i++){
      const letter=pattern[i], name=r['ABC'.indexOf(letter)+3];
      if (!name) continue;
      const quantity=r[letter==='A'?i+6:letter==='B'?i+8:11];
      actual[name]=(actual[name]||0)+perSlot*quantity;
    }
    return Object.entries(actual).filter(([name])=>demand[name]).map(([name,count])=>({
      name, count, ratio:count/demand[name], yieldRatio:top[name]?count/top[name]:null,
      letter:'ABC'[r.indexOf(name)-3] || ''
    })).sort((a,b)=>b.ratio-a.ratio);
  }
  // Compare exact combination ranks, independent of the selected display
  // metric. A completely tied column has no rank.
  const within=(row,percent)=>row?.rank>0 && row.rank*100<=row.samples*percent;
  function strongestDecision(p,c,result,skillRanks){
    const {kind}=result;
    const check=(key,row,fullBag=false)=>{
      const {rank,samples,estimated}=row||{};
      return {key,fullBag,rank,samples,estimated,hit:within(row,.5)};
    };
    const engine=window.AtlasEval;
    if(kind==='fruit'){
      const full=engine.ranks(p,{...c,hours:24,fullBag:true},['total']);
      result.strongest=[check('total',full.total,true),check('berryEnergy',engine.ranks(p,c,['berryEnergy']).berryEnergy)];
    }else{
      // Shares already compare skill counts under their own unlimited-inventory projection.
      const keys=kind==='skill'?['total','skills']:['total'];
      const ranks=(kind==='skill'&&skillRanks)||engine.ranks(p,c,keys);
      result.strongest=keys.map(key=>check(key,ranks[key]));
    }
    const hit=kind==='skill'?result.strongest.every(row=>row.hit):result.strongest.some(row=>row.hit);
    if(hit)result.grade='地上最強';
  }
  function foodDecision(p,x,c,result,score){
    const pattern=patternOf(c);
    result.pattern=pattern;
    if (!pattern) {
      result.pending=true;
      result.grade='待填写';
      result.warning='请选完整三个食材槽';
      return;
    }
    // 用评级页的同种组合名次（含并列），不取舍入后的百分比或去重效率档。
    // 基础档可以推演到 Lv.50，专属称号只看当前评估等级已生效的副技能。
    const engine=window.AtlasEval;
    const metrics=['total','foodEnergy','berryEnergy'];
    const ranks=engine.ranks(p,c,metrics);
    const bonus=c.subskills.some((s,i)=>s==='helperBonus' && engine.levels[i]<=c.level);
    const topTotal=within(ranks.total,1),topFood=within(ranks.foodEnergy,1);
    const ultimate=bonus && topTotal && within(ranks.foodEnergy,5) && within(ranks.berryEnergy,5);
    result.energyRanks=metrics.map(key=>{
      const {rank,samples,estimated}=ranks[key]||{};
      return {key,rank,samples,estimated,hit:ultimate || (key!=='berryEnergy' && within(ranks[key],1))};
    });
    result.activeHelper=bonus;
    if(topTotal || topFood){
      result.grade=ultimate?'究极邪修':bonus?'金帮邪修':'邪修';
      return;
    }
    const rows=coverage(x,pattern,x.level);
    result.coverage=rows;
    const best=rows[0], third=rows.find(r=>r.letter==='C');
    const special=grade=>{ result.grade=grade; };
    if (pattern.endsWith('C') && result.ratio>2+1e-12 && third?.ratio>1.2 &&
        (third.yieldRatio==null || third.yieldRatio>=.9)){
      result.notes.push('C 位覆盖率超过 120%，产量达到该食材标杆的 90%');
      return special('极致完美闪 G 金帮超级毕业');
    }
    if (pattern==='ABC' || pattern==='ABA'){
      result.notes.push(pattern+' 食材组合按独立规则判为不合格');
      return special('不合格');
    }
    if (pattern==='AAB' || pattern==='AAC'){
      const early=value('food',x.active.slice(0,2),x.nature);
      const works=(!usable[x.id] || usable[x.id].includes('AAA')) && (early>=1.63 || rows.some(r=>r.letter==='A' && r.ratio>=1.2));
      result.notes.push(pattern+' 按前两槽效率与 A 食材覆盖率判断过渡价值');
      return special(works?'aax打工':'不合格');
    }
    if (x.final==='149' || x.final==='248') {
      result.notes.push('大器晚成型，食谱覆盖率不调整档位');
      return;
    }
    const testLevel=Math.max(60,x.level);
    const leader=testLevel===x.level?best:coverage(x,pattern,testLevel)[0];
    if (!leader) return;
    result.decisionCoverage=leader;
    const factor=leader.ratio;
    const revised=score>0 && factor<1 ? 0 : score===1 && factor>=1.2 ? 2 : score>=2 && factor<1.05 ? 1 : score;
    if (revised!==score){
      result.grade=label(x.gold,revised);
      result.notes.push('Lv.'+testLevel+' '+leader.name+'覆盖率 '+(factor*100).toFixed(1)+'%，由'+label(x.gold,score)+'调整');
    }
  }
  function evaluate(p,c={},{skillRanks}={}){
    const x=setup(p,c);
    const {id,type,level,count,active,nature,gold,profile,final}=x;
    const notes=[];
    const result={kind:type,level,slotCount:count,basis:names.get(final)||p.name,gold,notes,grade:'待填写',
      pending:true,graduated:false,rawGrade:'',ratio:null,gradeRatio:null,rank:null,total:0,thresholds:[],warning:''};
    if (['7045','7046','872','873','9009'].includes(id)) notes.push('该形态暂按功能型通用门槛判断。');
    if (x.upgraded.length) notes.push('银色种子模拟升级'+x.upgraded.join('、')+' S → M');
    const standard=type==='energy'?energyProfile(final,50,c):null;
    const lines=boundaries(x,standard);
    result.thresholds=lines;
    if (!c.subskills?.some(Boolean)) {
      result.warning='请先选择副技能';
      return result;
    }
    const values=distribution(type,count,gold,profile,neutralOnly(p));
    result.factors={active,paceNature:nature.speed,outputNature:type==='food'?nature.food:type==='fruit'?1:nature.proc};
    result.ratio=value(type,active,nature,profile,standard?null:result.factors);
    result.gradeRatio=standard?value(type,active,nature,standard,result.factors):result.ratio;
    result.total=values.length;
    result.rank=values.filter(v=>v>result.ratio+1e-12).length+1;
    let score=0;
    for (const line of lines) if (result.gradeRatio>=line.ratio-1e-12) score=line.score;
    result.rawGrade=label(gold,score);
    if (lowered.has(id)) notes.push('该种使用专属功能型门槛');
    if (berryPromotion.has(id) && active.includes('fruitS') && score<4){
      score++;
      notes.push('树果数量 S 生效，评价上调一档');
    }
    result.pending=false;
    result.grade=label(gold,score);
    if (type==='energy' && level>50) notes.push('用当前副技能按 Lv.50 基准判断能量档位');
    if (type==='food') foodDecision(p,x,c,result,score);
    else strongestDecision(p,c,result,skillRanks);
    result.graduated=!result.pending && (result.grade.endsWith('毕业')||result.grade==='地上最強');
    return result;
  }
  window.AtlasGraduation={kind,ratio,evaluate};
})();
