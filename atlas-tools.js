/* graduate-rules.js */
// 同种个体毕业判定。参数依据 iqdooh.top 的公开毕业标准及物种表。
// 本站另设树果型四档门槛、能量型、树果型和功能型前 0.5% 称号与食材型前 1% 称号。没有专属能量参数时沿用本职标准。
(() => {
  'use strict';
  // [tables]
  const evolutions = {"1":"3","2":"3","4":"6","5":"6","7":"9","8":"9","10":"12","11":"12","19":"20","23":"24","27":"28","35":"36","37":"38","7006":"7007","39":"40","50":"51","52":"53","54":"55","56":"57","58":"59","7045":"7046","69":"71","70":"71","74":"76","75":"76","79":"80","81":"462","82":"462","84":"85","92":"94","93":"94","104":"105","133":"134","147":"149","148":"149","152":"154","153":"154","155":"157","156":"157","158":"160","159":"160","172":"26","173":"36","174":"40","175":"468","176":"468","177":"178","179":"181","180":"181","194":"195","7054":"980","198":"430","215":"461","228":"229","246":"248","247":"248","252":"254","253":"254","255":"257","256":"257","258":"260","259":"260","280":"282","281":"282","287":"288","304":"306","305":"306","316":"317","328":"330","329":"330","333":"334","353":"354","360":"202","363":"365","364":"365","371":"373","372":"373","387":"389","388":"389","390":"392","391":"392","393":"395","394":"395","403":"405","404":"405","425":"426","438":"185","439":"122","440":"113","447":"448","453":"454","459":"460","517":"518","546":"547","557":"558","590":"591","627":"628","696":"697","710":"711","710-2":"711-2","710-3":"711-3","710-4":"711-4","714":"715","736":"738","737":"738","742":"743","759":"760","848":"849","872":"873","906":"908","907":"908","909":"911","910":"911","912":"914","913":"914","921":"923","922":"923","957":"959","958":"959","974":"975"};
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

;
/* lab.js */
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

;
/* settings.js */
(() => {
 'use strict';
 window.installRatingSettings = (root,onEdit,glyph) => {
  const get=k=>document.getElementById('rs-'+k);
  const engine=AtlasEval, maps=engine.maps;
  const option=(v,n)=>'<option value="'+v+'">'+n+'</option>';
  const list=(obj,f)=>Object.entries(obj).map(([id,v])=>option(id,f(v))).join('');
  const types=['','一般','火','水','电','草','冰','格斗','毒','地面','飞行','超能力','虫','岩石','幽灵','龙','恶','钢','妖精'];
  const berries=Object.fromEntries(AtlasDex.map(p=>[p.type,p.fruit]));
  const icons=t=>'<img loading="lazy" decoding="async" alt="" src="'+AtlasArt.berry[types.indexOf(t)]+'">';
  const pack=get('pack'),interval=s=>Math.floor(Math.round(s)/60)+'分'+String(Math.round(s)%60).padStart(2,'0')+'秒';
  const groups=[
    ['树果与速度',['fruitS','helperBonus','speedM','speedS']],
    ['食材与持有',['ingM','ingS','invL','invM','invS']],
    ['主技能',['skillM','skillS','lvM','lvS']],
    ['经验与其他',['expR','expSleep','energy','dream']]
  ];
  const bySkill=new Map(engine.subskills.map(s=>[s.id,s]));
  let p,c,lastBerries;
  const setOptions=(el,markup)=>{
    if(el.dataset.html!==markup){el.innerHTML=markup;el.dataset.html=markup;}
  };
  get('judge').innerHTML=option('auto','按专长自动选择')+list(engine.judgeOptions,n=>n);
  get('branch').innerHTML=engine.mew.map(item=>option(item.id,item.name+' · '+item.rate+'%')).join('');
  get('map').innerHTML=option(0,'手动设置')+list(maps,island=>island.name);
  get('ribbon').innerHTML=engine.ribbonHours.map(h=>option(h,h?h+' 小时':'无缎带')).join('');
  get('group').innerHTML=groups.map(([name,ids])=>'<div><b>'+name+'</b><div>'+ids.map(id=>{
    const s=bySkill.get(id);
    return '<button type="button" title="'+s.description+'" data-quick="'+s.id+'" data-rarity="'+s.rarity+'">'+s.name+'</button>';
  }).join('')+'</div></div>').join('');

  // Keep the mode beside Helping Bonus so a player can change the assumed
  // collection behavior without expanding the complete settings panel.
  get('alternate').insertAdjacentHTML('beforebegin',
    '<label id="rs-psychic" hidden>新月祈祷 · 超能力种数（含自己）'+
    '<select data-key="psychicCount" name="atlas-psychic-count">'+[1,2,3,4,5].map(n=>option(n,n+' 种')).join('')+'</select></label>');
  get('fullbag').insertAdjacentHTML('beforebegin',
    '<div id="rs-cadence" class="rs-helper-row">'+
    '<div><strong id="rs-cadence-title">收取方式</strong><small id="rs-cadence-note"></small></div>'+
    '<div role="group" aria-labelledby="rs-cadence-title" aria-describedby="rs-cadence-note" class="rs-options">'+
    '<button type="button" data-instant="0">按时收取</button><button type="button" data-instant="1">随产随收</button></div></div>');
  for(const [selector,icon] of [
    ['#rs-shine','spark'],['#rs-settings>summary','adjust'],['#rs-default','undo'],['#rs-done','up'],
    ['#rs-cadence [data-instant="0"]','clock'],['#rs-cadence [data-instant="1"]','bolt'],
    ['#rs-period [data-hours="3"]','time'],['#rs-period [data-hours="24"]','sun'],['#rs-period [data-hours="168"]','week'],
    ['#rs-fullbag b','bag'],['#rs-helper-title','team']
  ])root.querySelector(selector)?.insertAdjacentHTML('afterbegin',glyph(icon));

  function renderBerries() {
    const island=maps[c.map];
    get('favorite').hidden=!!island;
    const box=get('berries');
    box.hidden=!island;
    if(!island)return;
    const key=JSON.stringify([c.map,c.favTypes,c.exBerry,c.exFood,c.exChance,c.hours,c.fullBag,c.newYearSkills]);
    if(lastBerries===key)return;
    lastBerries=key;
    const group=(name,items,text)=>{
      const enabled=c[name],full=enabled.length===3;
      return '<div class="rs-caption">'+text+'</div><div class="rs-btns">'+items.map(t=>{
        const k=enabled.indexOf(t);
        const invalid=name==='favTypes'&&!enabled.length&&island.primary&&!island.primary.includes(t);
        return '<button type="button" data-list="'+name+'" data-type="'+t+'" aria-label="'+t+'系 '+berries[t]+'" title="'+berries[t]+'" aria-pressed="'+(k>=0)+'"'+(invalid||name==='favTypes'&&full&&k<0?' disabled':'')+'>'+icons(t)+t+(k>=0&&name==='favTypes'?'<sup>'+(k+1)+'</sup>':'')+'</button>';
      }).join('')+'</div>';
    };
    const fixed=island.types.length>0;
    const ex=island.boost,whistle=c.hours===3;
    const markup=fixed?'<div class="rs-current">喜好树果 '+island.types.map(t=>'<span>'+icons(t)+berries[t]+'</span>').join('')+'</div>':
     group('favTypes',types.slice(1),'喜好树果 · '+c.favTypes.length+'/3')+
     (ex?'<p>'+(island.primary?'首选水、飞行或妖精。':'')+
       (whistle?'帮手哨仅保留树果倍率。':'首选属性间隔 −'+island.boost+'%，技能等级 +1'+(island.carry?'，持有 +'+island.carry:'')+'。非喜好属性间隔 +'+island.penalty+'%。')+'</p>':'')+
     (ex&&c.favTypes.length?exEffects(whistle):'');
    const focus=box.contains(document.activeElement)?document.activeElement.dataset:null;
    box.innerHTML=markup;
    if(focus)box.querySelector(focus.ex?'[data-ex="'+focus.ex+'"]':'[data-list="'+focus.list+'"][data-type="'+focus.type+'"]')?.focus({preventScroll:true});
  }

  function exEffects(whistle){
    const whole=tags=>c.favTypes.every(t=>tags.includes(t));
    const mode=c.exChance&&!c.newYearSkills?'skill':c.exFood.length&&whole(c.exFood)&&!c.exBerry.length?'food':
      c.exBerry.length&&whole(c.exBerry)&&!c.exFood.length?'berry':!c.exFood.length&&!c.exBerry.length?'none':'custom';
    const controls=[['none','无'],['berry','树果 ×2.4'],['food','食材 +1～2'],['skill','技能率 ×1.25']];
    const text={none:'',berry:'喜好树果从 2 倍改为 2.4 倍。',food:'每次食材 +1，食材专长按 50% 机会再加 1 估算。',
      skill:'活动已有同类加成时，EX 通常不会再抽到这项效果。',custom:'已保留原有自选条件。切换可统一三种喜好属性的加成。'};
    return '<div class="rs-caption">本周 EX 效果 · 仅限喜好属性</div><div class="rs-btns">'+
      controls.map(([key,label])=>'<button type="button" data-ex="'+key+'"'+(c.newYearSkills&&key==='skill'?' disabled':'')+' aria-pressed="'+(key===mode)+'">'+label+'</button>').join('')+
      '</div><p>'+((whistle||c.fullBag)&&['skill','food'].includes(mode)?'当前收取方式不应用此加成。':text[mode])+'</p>';
  }
  function render(mon,config){
    p=mon;c=config;
    const r=engine.evaluate(p,c);
    if(!r.valid)return;
    const whistle=c.hours===3,island=maps[c.map];
    const own=Number(r.active.includes('helperBonus'));
    const skill=r.skillLevel===r.skillCap?'技能满级':'技能 Lv.'+r.skillLevel;
    get('brief').textContent=[(island?.name||'岛屿')+' +'+c.bonus+'%',whistle?'帮手哨':c.energy===100?'满活力':'活力 '+c.energy+'%',whistle?'3 小时':r.fullBag?'全天满包':skill,c.hours===168?'一周':''].filter(Boolean).join(' · ');
    const bag=get('fullbag');
    bag.hidden=!engine.canFullBag(p);
    get('cadence').hidden=whistle||r.fullBag;
    get('cadence-note').textContent=r.instant?'忽略满包与蓄积限制':'每 '+c.checkHours+' 小时 · 睡眠 '+c.sleepHours+' 小时';
    for(const b of get('cadence').querySelectorAll('button'))b.setAttribute('aria-pressed',String(+b.dataset.instant===+c.instant));
    bag.querySelector('small').textContent=whistle?'帮手哨不受背包限制，仍可获得食材':'只收树果，不采食材、不发动技能';
    get('helpers').querySelectorAll('button').forEach(b=>b.setAttribute('aria-pressed',String(+b.dataset.helpers===c.hb)));
    get('helper-note').textContent=own?'自己另计 1 层':'不含自己';
    get('helper-total').textContent='队友 '+c.hb+' 层 + 自己 '+own+' 层，共 '+(c.hb+own)+' 层帮手奖励。计入帮忙速度副技能后，帮忙间隔缩短 '+r.reduction+'%（上限 35%）。';
    get('period-note').hidden=!whistle;
    get('period').querySelectorAll('button').forEach(b=>b.setAttribute('aria-pressed',Number(b.dataset.hours)===c.hours));
    get('shine').hidden=!engine.canShine(p);
    root.querySelector('#rt-choose').classList.toggle('rs-shiny',c.shiny);
    get('scale').textContent=c.bonus+'%';get('range').value=c.bonus;
    const evoMax=engine.defaultConfig(p).evolutions;
    setOptions(get('evolutions'),Array.from({length:evoMax+1},(_,n)=>option(n,n+' 次')).join(''));
    get('evolutions').disabled=!evoMax;
    setOptions(get('skill-lv'),Array.from({length:Math.max(c.skillLevel,r.skillCap)},(_,n)=>option(n+1,'Lv.'+(n+1)+(n+1===r.skillCap?'（满级）':n>=r.skillCap?'（超上限）':''))).join(''));
    get('alternate').hidden=String(p.id)!=='151';
    get('psychic').hidden=p.id!=='488'||whistle;
    get('skill').textContent=r.fullBag?'全天满包，不发动技能':r.skillSummary;
    get('speed').textContent='每 '+interval(r.interval)+' 帮忙一次';
    pack.textContent='基础持有量填 0 时使用图鉴值 '+engine.baseCarry(p)+'。实际可携带 '+r.carry+' 个'+(r.ribbon.speed?'，缎带缩短 '+r.ribbon.speed+'% 帮忙间隔':'')+'。';
    const auto=engine.evaluate(p,{...c,judge:'auto'});
    get('judge').options[0].textContent='自动 · '+engine.judgeOptions[auto.metricKey];
    for(const option of get('judge').options)option.disabled=!engine.metricAvailable(option.value,c);
    const available={energy:AtlasGraduation.kind(p)==='energy',direction:[252,253,254,390,391,392,627,628,778].includes(+p.id),dragon:+p.id===381};
    root.querySelectorAll('[data-gv]').forEach(el=>el.hidden=!available[el.dataset.gv]);
    root.querySelector('[data-key=dragonCount] option').disabled=!!c.latiasActive;
    for(const field of root.querySelectorAll('.rt-form [data-key]')){
      const k=field.dataset.key;
      if(k==='fullBag'){
        field.checked=r.fullBag;
        field.disabled=whistle||bag.hidden;
      }
      else if(field.type==='checkbox')field.checked=!!c[k];
      else if(field!==document.activeElement||field.type!=='number')field.value=c[k];
      if(['camp','energy'].includes(k))field.disabled=whistle;
      if(['skillBoost','pityMode'].includes(k))field.disabled=whistle||r.fullBag;
      if(k==='skillBoost'&&c.newYearSkills){field.value='1.25';field.disabled=true;}
      if(['checkHours','sleepHours'].includes(k))field.disabled=whistle||r.fullBag||r.instant;
    }
    for(const button of get('group').querySelectorAll('button')){
      const selected=c.subskills.includes(button.dataset.quick);
      button.setAttribute('aria-pressed',selected);
      button.disabled=!selected&&!c.subskills.includes('');
    }
    renderBerries();
  }
  function change(key,value) {
    const patch={[key]:value};
    if(key==='hours'&&!engine.metricAvailable(c.judge,{...c,hours:value}))patch.judge=value===3?'total':'auto';
    if(key==='map'){
      const before=maps[c.map],island=maps[value];
      if(island?.types.length||before?.types.length||!island)patch.favTypes=[];
      patch.exFood=[];patch.exBerry=[];patch.exChance=false;
      if(!island)patch.favorite=false;
    }else if(key==='evolutions'){
      const cap=engine.skillCap(p,c.skillId);
      patch.skillLevel=c.skillLevel>=cap?cap:Math.min(cap,Math.max(1,c.skillLevel-c.evolutions+Number(value)));
    }else if(key==='skillId'){
      const cap=engine.skillCap(p,value);
      patch.skillLevel=c.skillLevel>=engine.skillCap(p,c.skillId)?cap:Math.min(c.skillLevel,cap);
    }
    onEdit(patch);
  }
  get('range').oninput=e=>change('bonus',Number(e.target.value));
  get('done').onclick=()=>{
    const area=get('settings');
    area.open=false;
    area.querySelector('summary').focus({preventScroll:true});
    area.scrollIntoView({block:'center'});
  };
  get('default').onclick=()=>{
    const fresh=engine.ratingDefaults(p);
    for(const k of ['nature','slots','subskills','level','shiny','judge'])delete fresh[k];
    onEdit(fresh);
  };
  root.addEventListener('click',e=>{
    const button=e.target.closest('button');
    if(!button)return;
    const {hours,list,type,quick,helpers,instant,ex}=button.dataset;
    if(instant!==undefined){change('instant',instant==='1');return;}
    if(ex){onEdit({exChance:ex==='skill',exFood:ex==='food'?[...c.favTypes]:[],exBerry:ex==='berry'?[...c.favTypes]:[]});return;}
    if(list==='favTypes'&&type){
      const favTypes=c.favTypes.includes(type)?c.favTypes.filter(t=>t!==type):[...c.favTypes,type];
      const patch={favTypes};
      for(const k of ['exBerry','exFood'])if(c[k].length&&c.favTypes.every(t=>c[k].includes(t)))patch[k]=[...favTypes];
      onEdit(patch);return;
    }
    if(helpers!==undefined){change('hb',Number(helpers));return;}
    if(hours)change('hours',Number(hours));

    if(quick){
      const skills=[...c.subskills];
      const old=skills.indexOf(quick),index=old===-1?skills.indexOf(''):old;
      if(index>=0){skills[index]=old===-1?quick:'';onEdit({subskills:skills});}
    }
  });
  return {render,change};
 };
})();

;
/* grade-view.js */
// Same-species output distribution and training recommendation use separate baselines.
(()=>{
  'use strict';
  const E=AtlasEval;
  const kindNames={fruit:'树果型',food:'食材型',skill:'功能型',energy:'能量型'};
  const basisNames={fruit:'树果效率',food:'食材效率',skill:'发动效率',energy:'总能量加成'};
  const labels={total:'总能量',berryEnergy:'树果能量',foodEnergy:'食材能量',skills:'发动次数',skillEnergy:'技能能量',skillRate:'技能发动率',foodRate:'食材发现率',foodCount:'食材数量',berryCount:'树果数量',effectiveSkillRate:'含保底发动率',helps:'帮忙次数',carry:'携带上限'};
  const digits={total:0,berryEnergy:0,foodEnergy:0,skillEnergy:0,skills:2,skillRate:2,foodRate:2,effectiveSkillRate:2,carry:0};
  const num=(v,n=0)=>Number.isFinite(v)?v.toLocaleString('zh-CN',{maximumFractionDigits:n}):'—';
  const metric=(k,v)=>num(v,digits[k]??1)+(k.endsWith('Rate')?'%':'');
  const delta=(n,d=1)=>!Number.isFinite(n)?'—':(n>0.0001?'+':'')+num(n,d)+'%';
  const boost=r=>r==null?'—':delta((r-1)*100,2);
  const star='<svg aria-hidden="true" viewBox="0 0 52 52" width="52" height="52"><circle cx="26" cy="26" r="23" fill="#fff2" stroke="#ffeda4" stroke-width="1.4" stroke-dasharray="2 3"/><path fill="#ffdb83" stroke="#fff7ca" stroke-width="1.1" d="M26 8q3 14 16 17-13 3-16 18-4-15-17-18 13-3 17-17Z"/><path fill="#fff8d6" d="m36 8 1.6 4.4L42 14l-4.4 1.6L36 20l-1.6-4.4L30 14l4.4-1.6Z"/></svg>';
  const api={mode:'rank',expanded:false,labels,num,metric,delta,boost,render,shareData};
  const emptySkills=()=>['','','','',''];
  // The export is a separate, reproducible field scenario. Neither the editor
  // nor the team's island or inventory settings are written back here.
  // Only offer metrics that are meaningful for this share preview. Trigger
  // count is a separate unlimited-inventory projection, even in full-bag mode.
  function shareRanking(kind,c,selection){
    const options=['total','skills','berryEnergy','foodEnergy','skillEnergy','berryCount',
      'foodCount','helps','foodRate','carry'].filter(k=>k==='skills'?c.hours!==3:E.metricAvailable(k,c));
    const defaults=['total',kind==='food'?'foodEnergy':kind==='skill'?'skills':''];
    const slots=[0,1].map(i=>(selection||defaults)[i]);
    for(let i=0;i<2;i++)if(!options.includes(slots[i])||slots.indexOf(slots[i])!==i)slots[i]='';
    if(!slots.some(Boolean))slots[0]='total';
    return {options,slots};
  }
  function shareData(view,selection,useEditor=false){
    const {p}=view;
    const map=Number(Object.keys(E.maps).find(id=>E.maps[id].types.includes(p.type)));
    const c=E.normalize(p,useEditor?view.c:{...view.c,map:map||0,favorite:true,bonus:95,favTypes:[],exBerry:[],exFood:[]});
    const r=E.evaluate(p,c);
    const neutral={hb:0,subskills:emptySkills(),nature:'neutral'};
    const baseline=E.evaluate(p,{...c,...neutral});
    const normal=r.fullBag?E.evaluate(p,{...c,fullBag:false}):null;
    // Only the exported trigger projection ignores inventory and stored-skill caps.
    // Compare the same scenario for the individual, neutral reference and cohort.
    const projected=r.instant||c.hours===3?r:E.evaluate(p,{...c,instant:true,fullBag:false});
    const reference=projected===r?baseline:E.evaluate(p,{...projected.config,...neutral});
    const ranking=shareRanking(view.g.kind,c,selection);
    const rankFor=key=>E.ranks(p,key==='skills'?projected.config:c,[key])[key];
    const ranks={};
    for(const key of ranking.slots)if(key)ranks[key]=rankFor(key);
    // Hidden columns still count. Keep the editor's result and the exported columns untouched.
    let g=view.g;
    if(g.kind==='skill'&&g.strongest){
      const skillRanks={total:ranks.total??rankFor('total'),skills:ranks.skills??rankFor('skills')};
      g=AtlasGraduation.evaluate(p,c,{skillRanks});
    }
    const bonuses=abilityBonuses(r,baseline,{count:projected.skills,base:reference.skills});
    return {...view,c,r,g,ranks,ranking,normal,bonuses,skillCount:projected.skills,useEditor,island:E.maps[c.map]?.name||(useEditor?'自定岛屿':'本系喜好岛')};
  }
  function abilityBonuses(r,base,projection){
    const gain=key=>base[key]?delta(100*(r[key]/base[key]-1)):'—';
    return [['总能量',gain('total')],['帮忙速度',delta((base.interval/r.interval-1)*100)],['树果能量',gain('berryEnergy')],['食材能量',gain('foodEnergy')],
      projection?['技能发动数',projection.base?delta(100*(projection.count/projection.base-1)):'—']:['技能发动率',gain('skillRate')],
      ['食材发现率',gain('foodRate')],projection?['单次树果数',gain('berryQty')]:['技能次数',gain('skills')],['携带上限',gain('carry')]];
  }
  // Show the actual combination ranks even if the reader switches to distinct tiers.
  function combinationText({rank,samples,estimated},limits){
    if(!rank||!samples)return {position:'无可比名次',share:'—'};
    const position=(estimated?'约 ':'')+num(rank)+' / '+num(samples);
    // Avoid rounding a near miss down to a qualifying boundary.
    const pct=rank*100/samples,rounded=Math.round(pct*100)/100;
    const display=limits.includes(rounded)&&pct>rounded?rounded+.01:rounded;
    return {position,share:'前 '+num(display,2)+'%'};
  }
  const strongestName=row=>row.fullBag?'全天满包总能量':row.key==='skills'?'技能发动数':row.key==='berryEnergy'?'当前树果能量':'总能量';
  function strongestRanks(g,level){
    if(!g.strongest?.length)return '';
    const requirement={fruit:'以下任一项',energy:'总能量',skill:'总能量和技能发动数都'}[g.kind];
    const rows=g.strongest.map(row=>{
      const {position,share}=combinationText(row,[0,.5]);
      return `<div${row.hit?' class="gv-qualified"':''}>
        <dt>${strongestName(row)}<span>${row.hit?'已达标':row.rank?'未达标':'无法比较'}</span></dt>
        <dd><b>${position}</b><span>${share}</span></dd>
      </div>`;
    }).join('');
    return `<section class="gv-strongest" aria-label="地上最強判定">
      <b>地上最強 · Lv.${level} 同种组合排名</b>
      <p>${requirement}进入<b>前 0.5%</b>，优先获得「地上最強」。${g.kind==='fruit'?'自动按 24 小时满包试算总能量，不改变当前设置。':''}</p>
      <dl>${rows}</dl>
      ${g.kind==='skill'?'<p>评级按当前配置判定。分享图按本系喜好计算总能量，按无限持有计算技能发动数，再用这两项排名判定。</p>':''}
      <p>按实际名次 ÷ 组合总数判定，并列取相同名次。下表展示基础档。</p>
    </section>`;
  }
  function ingredientRanks(g,level){
    if(!g.energyRanks)return '';
    const rows=g.energyRanks.map(row=>{
      const {key,hit}=row,{position,share}=combinationText(row,[0,1,5]);
      return `<li${hit?' class="gv-qualified"':''}><span>${labels[key]}</span><b>${position}</b><span>${share}</span></li>`;
    }).join('');
    return `<section class="gv-ingredient-rank" aria-label="食材型专属称号">
      <b>食材型专属判定 · Lv.${level} 同种组合排名</b>
      <p>自身帮手奖励${g.activeHelper?'已生效':'未生效'}。按当前配置的名次 ÷ 组合总数判断，并列取相同名次。</p>
      <ul>${rows}</ul>
      <p><b>究极邪修</b>　自身帮手奖励生效，总能量进入前 1%，食材能量和树果能量各进入前 5%。</p>
      <p><b>邪修</b>　总能量或食材能量任一项进入前 1%。自身帮手奖励生效时为「金帮邪修」。</p>
    </section>`;
  }
  function graduationGuide(p,c,g,kind,criterion,missing,provisional){
    const met=t=>!g.pending&&g.gradeRatio!=null&&g.gradeRatio>=t.ratio-1e-12;
    const rows=g.thresholds;
    const current=rows.filter(met).at(-1),next=rows.find(t=>!met(t));
    const base=current?.grade||((g.gold?'金帮':'')+'不合格');
    const adjusted=!g.pending&&base!==g.grade;
    const projection=g.basis!==p.name&&rows.length?'按'+g.basis+'推演 · ':'';
    const prompt=(g.pending&&g.warning)||[missing?'还差 '+missing+' 个副技能，空槽按无加成计算':'',c.nature==='neutral'&&!E.neutralOnly(p)?'性格按无修正计算':''].filter(Boolean).join('。');
    const condition=g.kind==='food'&&g.decisionCoverage;
    const gap=next&&!g.pending?(next.ratio-g.gradeRatio)*100:0;
    const target=next?next.grade+'（'+boost(next.ratio)+'）':'';
    const hits=g.energyRanks?.filter(row=>row.hit);
    const strongest=g.strongest?.filter(row=>row.hit);
    const remaining=g.kind==='skill'&&strongest?.length===1?g.strongest.find(row=>!row.hit):null;
    const progress=remaining?strongestName(strongest[0])+'已达标，'+strongestName(remaining)+(remaining.rank?'还需进入同种组合前 0.5%。':'暂无可比名次。')
      :strongest?.length?strongest.map(strongestName).join('和')+(strongest.length>1?'均':'')+'进入同种组合前 0.5%。'
      :g.grade==='究极邪修'?'自身帮手奖励生效，总能量前 1%，食材和树果能量均在前 5%。'
      :hits?.length?hits.map(r=>labels[r.key]).join('和')+'进入同种组合前 1%'+(g.activeHelper?'，自身帮手奖励已生效。':'。')
      :adjusted?'基础档为'+base+'，'+(condition?'食谱覆盖率':'特殊规则')+'调整了结论。'
      :!next?'已达到本组最高效率门槛。'
      :'距'+target+(gap<.005?'还差不到 0.01':'还差 '+num(gap,2))+' 个百分点。';
    const lines=rows.map(t=>{
      const here=current===t;
      const state=g.pending?'待评估':here?(adjusted?'基础档':'当前档'):met(t)?'已达标':'未达标';
      return `<tr class="${here?'gv-current':met(t)?'gv-met':''}">
        <th scope="row">${t.grade}</th><td>${boost(t.ratio)}${t.rank?'<small>前 '+t.rank+' 档</small>':''}</td><td><span>${state}</span></td>
      </tr>`;
    }).join('');
    const group=(c.level<g.level?'推演至 Lv.'+g.level+' 时，':'')+(g.gold?'自身「帮手奖励」生效，使用金帮组门槛。':'自身未计入「帮手奖励」，使用普通组门槛。');
    const quantity={fruit:'树果数量',skill:'技能发动率',food:'食材发现率',energy:'单次帮忙能量'}[g.kind];
    const rule={
      fruit:'树果数量 S 使每次树果产量增加 50%。树果效率达到基准的 2 倍（+100%）时基础档为超级毕业，含帮手奖励时为金帮超级毕业。',
      skill:'发动效率取决于技能发动率和帮忙速度，主技能等级不影响这项效率。',
      energy:'各档门槛取同组 Lv.50 前 3 槽的树果和技能总能量增幅。',
      food:hits?.length?'已获得食材型专属称号，下表仅展示基础档。':'未获得专属称号时，按食材效率定基础档，再检查食材组合与食谱覆盖率。'
    }[g.kind];
    const factors=g.factors;
    const explain=(ids,nature)=>{
      const parts=ids.filter(id=>factors.active.includes(id)).map(id=>{
        const skill=E.subskills.find(item=>item.id===id);
        return skill.name+' '+skill.description.split(' ').at(-1);
      });
      if(nature!==1)parts.push('性格 ×'+num(nature,3));
      return parts.length?parts.join('、'):'无额外修正';
    };
    const source=factors&&g.kind!=='energy'?`<dl class="gv-sources">
      <div><dt>${quantity}</dt><dd>${g.kind==='fruit'?(factors.active.includes('fruitS')?'树果数量S +50%':'无额外修正'):explain(g.kind==='food'?['ingM','ingS']:['skillM','skillS'],factors.outputNature)}</dd></div>
      <div><dt>帮忙间隔</dt><dd>${explain(['helperBonus','speedM','speedS'],factors.paceNature)}</dd></div>
    </dl>`:'';
    const math=!g.pending&&factors?`<div class="gv-equation">
        <span>${quantity}<b>×${num(factors.output,4)}</b></span>
        <span>帮忙间隔<b>×${num(factors.interval,5)}</b></span>
        <span>${criterion}<b>${boost(g.gradeRatio)}</b></span>
      </div>
      <p>以无副技能、性格无修正的同种个体为基准。<span class="gv-formula">${num(factors.output,4)} ÷ ${num(factors.interval,5)} − 1 ≈ ${boost(g.gradeRatio)}</span></p>`:'';
    const food=condition?`<p>${g.pattern} 组合按 Lv.${Math.max(60,g.level)} 的${condition.name}判断，预计日产覆盖食谱需求的 <b>${num(condition.ratio*100,1)}%</b>。覆盖不足 100% 时不合格，达到 100% 但不足 105% 时最高为和解。基础档为和解时，达到 120% 可升为毕业。</p>`:'';
    const notes=g.notes.filter(Boolean).map(note=>'<p>'+note+'</p>').join('');
    return `<div class="gv-why">
        <div><h3>${kind} <small>${p.specialty}专长</small></h3>
        <span>${projection}Lv.${g.level}${c.level<g.level?' 推演':''} · 前 ${g.slotCount} 个副技能</span></div>
        <div class="gv-gain"><b>${g.pending?'—':boost(g.gradeRatio)}</b><span>${criterion}${g.kind==='energy'?' · Lv.50':''}</span></div>
      </div>
      ${prompt?'<p class="gv-prompt">'+prompt+'</p>':''}
      ${g.pending?'':`<div class="gv-next"><strong>${g.grade}${provisional?' · 试算':''}</strong><span>${progress}</span></div>`}
      <details class="rt-how gv-rules"><summary>毕业标准与判定依据</summary>
        <div class="gv-guide">
          ${strongestRanks(g,c.level)}
          ${ingredientRanks(g,c.level)}
          ${hits?.length?'<p>'+rule+'</p>':''}
          <p>${group}队友的帮手奖励不计入${g.kind==='food'||g.strongest?'基础档':'毕业判定'}。</p>
          <table aria-label="毕业基础门槛"><thead><tr><th scope="col">基础档位</th><th scope="col">${g.kind==='energy'?'能量增幅':criterion}门槛</th><th scope="col">进度</th></tr></thead><tbody>${lines}</tbody></table>
          ${hits?.length?'':'<p>'+rule+'</p>'}
          ${food}${notes}${source}${math}
          <div class="gv-context">
            ${g.rank?'<p>Lv.'+g.level+' 增幅 '+boost(g.ratio)+'，在本组 '+num(g.total)+' 个效率档中排第 '+num(g.rank)+'。相同效率只算一档。</p>':''}
            <p>${g.kind==='fruit'?'树果型采用本站四档标准。':(g.kind==='food'?'食材效率基础档参考':'采用 ')+'<a href="https://iqdooh.top/" target="_blank" rel="noopener noreferrer">土王智商高</a> 的毕业标准。'}切换同种排名维度不改变毕业结论。</p>
          </div>
        </div>
      </details>`;
  }
  function render(p,c,r){
    const g=r.graduation||AtlasGraduation.evaluate(p,c);
    const kind=kindNames[g.kind],criterion=basisNames[g.kind];
    const ranks=E.ranks(p,c);
    const ref=E.evaluate(p,{...c,subskills:['','','','',''],nature:'neutral'});
    const k=r.metricKey, row=ranks[k], tier=api.mode==='tier';
    const rankOf=x=>tier?x.denseRank:x.rank;
    const sizeOf=x=>tier?x.distinct:x.samples;
    const effect=key=>ref[key]?100*(r[key]/ref[key]-1):null;
    const bonuses=abilityBonuses(r,ref);
    const fixed=E.neutralOnly(p),nature=E.natureFor(p,c.nature);
    const skills=c.subskills.map(id=>E.subskills.find(s=>s.id===id)||E.subskills[0]);
    const missing=c.subskills.slice(0,g.slotCount).filter(s=>!s).length;
    const partial=!!missing||(!fixed&&nature.id==='neutral');
    const provisional=partial&&!g.pending;
    const title=g.grade+(provisional?' · 试算':'');
    const period=c.hours===3?'帮手哨':c.hours===168?'每周':'每日';
    api.current={p,c,r,g,tier,kind,criterion,ranks,bonuses,nature,skills,partial,provisional,period};
    const header=star+`<span class="gv-title"><small>${p.name} · Lv.${c.level} · ${kind}</small><b>${title}</b></span>`;
    const gradeBlock=graduationGuide(p,c,g,kind,criterion,missing,provisional);
    const rankText=row.rank==null?'全部并列':(row.estimated?'约':'')+'第 '+num(rankOf(row))+' / '+num(sizeOf(row));
    const f=key=>delta(effect(key));
    const list=Object.keys(labels).map((key,i)=>{
      const x=ranks[key],value=metric(key,x.value),rank=rankOf(x);
      const mute=!E.metricAvailable(key,c);
      return `<button type="button" class="gv-row" data-sort="${key}" ${i>=6&&!api.expanded&&key!==k?'hidden':''} ${mute?'disabled':''} aria-pressed="${key===k}">
        <span>${labels[key]}</span><span>${mute?'—':value}</span><span class="${effect(key)>0?'gv-up':effect(key)<0?'gv-down':''}">${mute?'—':f(key)}</span>
        <b>${mute?(key.startsWith('food')?'不采集':'不发动'):rank==null?'并列':(x.estimated?'≈':'')+num(rank)}</b></button>`;
    }).join('');
    const details=`<div class="rt-row"><h3>同种排名</h3><div class="gv-switch" role="group" aria-label="名次算法">
      <button type="button" data-rank-mode="rank" aria-pressed="${!tier}">组合名次</button><button type="button" data-rank-mode="tier" aria-pressed="${tier}">效率档位</button></div></div>
      <div class="gv-summary">
        <div><span>${labels[k]} · ${tier?'效率档位':'组合名次'}</span><strong>${rankText}</strong></div>
        <div><span>同种百分位</span><strong>${row.percentile==null?'—':num(row.percentile,2)+'%'}</strong></div>
        <div class="gv-track"><i style="width:${row.percentile??0}%"></i></div>
        <small>${p.name} · ${period}${r.fullBag?'满包':r.instant?'随产随收':c.hours===3?'':'按时收取'} · 中位 ${metric(k,row.reference)} · 最高 ${metric(k,row.best)}</small>
      </div>
      ${r.pending?'<p class="gv-trial">当前有 '+r.pending+' 个已解锁槽留空，排名按无加成试算。</p>':''}
      <div class="gv-row gv-cols"><span>选择维度</span><span>当前</span><span>加成</span><span>${tier?'档位':'名次'}</span></div>
      ${list}
      <button id="sr-open-matrix" type="button" aria-expanded="${api.expanded}">${api.expanded?'收起部分指标 ︿':'展开全部 12 项  ˅'}</button>
      <details class="rt-how"><summary>排名和加成怎么算</summary>
      <p>当前排名使用${c.hours===3?'帮手哨的 3 小时产出':r.fullBag?'全天满包的树果产出':r.instant?'随产随收的理论产出':'每 '+c.checkHours+' 小时收取、睡眠 '+c.sleepHours+' 小时的估算产出'}。</p>
      <p>只比较 Lv.${c.level} 的${p.name}，固定食材和计算环境。${fixed?'性格无加减，每组副技能只计一次。共 '+num(row.samples):'25 种性格 × '+num(row.samples/25)} 组不重复的已解锁副技能${c.goldLocks?'（前 '+c.goldLocks+' 槽锁金）':''}。副技能顺序不影响当前产出。</p>
      <p>${num(row.better)} 组更高，${num(row.ties)} 组同分，${num(row.lower)} 组更低。组合名次按更高的组数加一计算，效率档位模式每种数值只占一个档位。百分位计入一半同分组合。</p>
      <p>加成与同环境下无性格修正、无副技能的同种个体比较。≈ 表示当前数值在可选组合中没有精确匹配。排名使用实际技能，不含种子推演。</p></details>`;
    return {header,html:`<section class="rt-card gv-verdict">${gradeBlock}</section><section id="sr-matrix" class="rt-card rt-verdict">${details}`};
  }
  window.AtlasGradeView=api;
})();

;
/* grade-letters.js */
/* Seven lettering outlines in three cuts for the graduation badge.
Derived from Noto Sans SC and Noto Serif SC.
© 2014-2021 Adobe (http://www.adobe.com/), with Reserved Font Name 'Source'.
© 2017-2023 Adobe (http://www.adobe.com/).

This Font Software is licensed under the SIL Open Font License, Version 1.1.
This license is copied below, and is also available with a FAQ at:
http://scripts.sil.org/OFL


-----------------------------------------------------------
SIL OPEN FONT LICENSE Version 1.1 - 26 February 2007
-----------------------------------------------------------

PREAMBLE
The goals of the Open Font License (OFL) are to stimulate worldwide
development of collaborative font projects, to support the font creation
efforts of academic and linguistic communities, and to provide a free and
open framework in which fonts may be shared and improved in partnership
with others.

The OFL allows the licensed fonts to be used, studied, modified and
redistributed freely as long as they are not sold by themselves. The
fonts, including any derivative works, can be bundled, embedded,
redistributed and/or sold with any software provided that any reserved
names are not used by derivative works. The fonts and derivatives,
however, cannot be released under any other type of license. The
requirement for fonts to remain under this license does not apply
to any document created using the fonts or their derivatives.

DEFINITIONS
"Font Software" refers to the set of files released by the Copyright
Holder(s) under this license and clearly marked as such. This may
include source files, build scripts and documentation.

"Reserved Font Name" refers to any names specified as such after the
copyright statement(s).

"Original Version" refers to the collection of Font Software components as
distributed by the Copyright Holder(s).

"Modified Version" refers to any derivative made by adding to, deleting,
or substituting -- in part or in whole -- any of the components of the
Original Version, by changing formats or by porting the Font Software to a
new environment.

"Author" refers to any designer, engineer, programmer, technical
writer or other person who contributed to the Font Software.

PERMISSION & CONDITIONS
Permission is hereby granted, free of charge, to any person obtaining
a copy of the Font Software, to use, study, copy, merge, embed, modify,
redistribute, and sell modified and unmodified copies of the Font
Software, subject to the following conditions:

1) Neither the Font Software nor any of its individual components,
in Original or Modified Versions, may be sold by itself.

2) Original or Modified Versions of the Font Software may be bundled,
redistributed and/or sold with any software, provided that each copy
contains the above copyright notice and this license. These can be
included either as stand-alone text files, human-readable headers or
in the appropriate machine-readable metadata fields within text or
binary files as long as those fields can be easily viewed by the user.

3) No Modified Version of the Font Software may use the Reserved Font
Name(s) unless explicit written permission is granted by the corresponding
Copyright Holder. This restriction only applies to the primary font name as
presented to the users.

4) The name(s) of the Copyright Holder(s) or the Author(s) of the Font
Software shall not be used to promote, endorse or advertise any
Modified Version, except to acknowledge the contribution(s) of the
Copyright Holder(s) and the Author(s) or with their explicit written
permission.

5) The Font Software, modified or unmodified, in part or in whole,
must be distributed entirely under this license, and must not be
distributed under any other license. The requirement for fonts to
remain under this license does not apply to any document created
using the Font Software.

TERMINATION
This license becomes null and void if any of the above conditions are
not met.

DISCLAIMER
THE FONT SOFTWARE IS PROVIDED "AS IS", WITHOUT WARRANTY OF ANY KIND,
EXPRESS OR IMPLIED, INCLUDING BUT NOT LIMITED TO ANY WARRANTIES OF
MERCHANTABILITY, FITNESS FOR A PARTICULAR PURPOSE AND NONINFRINGEMENT
OF COPYRIGHT, PATENT, TRADEMARK, OR OTHER RIGHT. IN NO EVENT SHALL THE
COPYRIGHT HOLDER BE LIABLE FOR ANY CLAIM, DAMAGES OR OTHER LIABILITY,
INCLUDING ANY GENERAL, SPECIAL, INDIRECT, INCIDENTAL, OR CONSEQUENTIAL
DAMAGES, WHETHER IN AN ACTION OF CONTRACT, TORT OR OTHERWISE, ARISING
FROM, OUT OF THE USE OR INABILITY TO USE THE FONT SOFTWARE OR FROM
OTHER DEALINGS IN THE FONT SOFTWARE.
*/
window.AtlasGradeGlyphs={"sans":{"金":"M22.7 -17.2H76.1V-4.2H22.7ZM12 4.2H87V17H12ZM7 33.3H92.6V46.3H7ZM41.9 -11H57.3V39.3H41.9ZM17.4 19.4 28.8 14.6Q30.6 17 32.4 19.7Q34.1 22.5 35.6 25.2Q37.1 27.9 37.8 30.2L25.5 35.6Q24.9 33.4 23.6 30.6Q22.3 27.7 20.6 24.8Q19 21.9 17.4 19.4ZM69.2 14.9 82.8 19.7Q80 24.2 77.1 28.4Q74.3 32.6 72.1 35.6L61.3 31.2Q62.7 28.9 64.2 26.1Q65.7 23.3 67 20.4Q68.3 17.4 69.2 14.9ZM54.9 -39.4Q58.2 -36.1 63 -32.8Q67.8 -29.5 73.5 -26.7Q79.2 -23.8 85.4 -21.5Q91.7 -19.1 97.8 -17.5Q96.3 -16.1 94.3 -13.8Q92.4 -11.6 90.8 -9.3Q89.1 -7 88 -5.1Q81.8 -7.2 75.6 -10.1Q69.4 -13.1 63.5 -16.9Q57.6 -20.6 52.5 -24.8Q47.3 -29 43 -33.6ZM47.6 -46.3 61.2 -40.3Q55.5 -31.4 47.8 -24.6Q40.1 -17.8 30.9 -12.9Q21.8 -7.9 11.7 -4.4Q10.2 -7.5 7.6 -11.2Q4.9 -14.9 2.2 -17.6Q11.5 -20.2 20.2 -24.1Q28.8 -27.9 35.9 -33.5Q43 -39 47.6 -46.3Z","帮":"M5 -40.3H53V-29.4H5ZM4 -13.2H52.7V-2.6H4ZM7.2 -26.5H49.9V-16.2H7.2ZM55.6 -42.6H82.8V-30.8H69.2V7.2H55.6ZM80.7 -42.6H83.4L85.7 -43.1L96 -37.6Q93.8 -34 91.3 -30Q88.7 -26 86.3 -22.6Q91.5 -19 93.4 -15.5Q95.3 -12.1 95.3 -9Q95.3 -5 93.9 -2.4Q92.5 0.3 89.5 2.3Q88 3.1 86.4 3.7Q84.7 4.2 82.9 4.4Q80.8 4.6 78.1 4.7Q75.4 4.7 72.6 4.6Q72.4 1.9 71.3 -1.5Q70.1 -4.9 68.4 -7.3Q70.7 -7.1 72.2 -7Q73.8 -7 75.4 -7Q76.4 -7 77.3 -7.1Q78.2 -7.3 78.9 -7.4Q80.8 -8.1 80.8 -10.4Q80.8 -12.3 78.8 -15.1Q76.9 -17.8 71.7 -20.8Q73.2 -23.7 74.9 -27.2Q76.7 -30.8 78.2 -34.2Q79.7 -37.5 80.7 -39.9ZM23 -46.4H37.6V-10Q37.6 -5.6 36.1 -1.8Q34.7 2 31.9 5.1Q29 8.2 24.6 10.6Q20.2 13 14.1 14.5Q12.6 12.2 9.6 9.2Q6.7 6.2 4.3 4.3Q8.9 3.8 12.4 2.4Q15.9 1 18.2 -1.1Q20.6 -3.1 21.8 -5.5Q23 -7.8 23 -10.1ZM41.7 3.1H56.7V46.4H41.7ZM12.8 10.5H79.3V23.1H27.3V41.2H12.8ZM73.2 10.5H87.8V28.6Q87.8 33.1 86.6 35.8Q85.3 38.5 81.8 39.9Q78.5 41.3 74.2 41.6Q69.9 41.8 64.7 41.8Q64.1 39 62.7 35.6Q61.4 32.1 60 29.7Q62 29.8 64.3 29.8Q66.6 29.9 68.5 29.9Q70.5 29.9 71.2 29.9Q72.2 29.8 72.7 29.5Q73.2 29.2 73.2 28.3Z","大":"M5.9 -21H93.7V-6.2H5.9ZM57.6 -15Q60.4 -4.1 65.4 5.2Q70.4 14.6 78 21.7Q85.6 28.7 96.1 32.8Q94.3 34.4 92.3 36.8Q90.3 39.2 88.5 41.7Q86.7 44.3 85.5 46.4Q74 41 65.9 32.6Q57.8 24.2 52.4 13.1Q47 2 43.2 -11.7ZM41.3 -46.4H57Q56.9 -38.3 56.6 -29.7Q56.2 -21.2 55 -12.6Q53.9 -4 51.3 4.3Q48.7 12.6 44.1 20.3Q39.5 27.9 32.3 34.5Q25.1 41.2 14.7 46.4Q13 43.4 10 40Q7 36.6 3.9 34.2Q13.7 29.7 20.3 24Q26.9 18.3 31 11.7Q35.1 5 37.2 -2.2Q39.4 -9.4 40.2 -16.9Q40.9 -24.4 41.1 -31.9Q41.2 -39.3 41.3 -46.4Z","毕":"M22.1 -35.7H47.3V-23.3H22.1ZM50.2 -45.9H64.7V-15.2Q64.7 -12.4 65.4 -11.7Q66.1 -11 68.9 -11Q69.5 -11 70.7 -11Q72 -11 73.5 -11Q74.9 -11 76.2 -11Q77.5 -11 78.2 -11Q79.7 -11 80.6 -11.8Q81.4 -12.5 81.8 -14.7Q82.3 -17 82.5 -21.3Q84.7 -19.7 88.5 -18.2Q92.3 -16.7 95.1 -16.1Q94.4 -9.4 92.7 -5.5Q91 -1.7 87.9 -0.1Q84.7 1.4 79.5 1.4Q78.7 1.4 77.4 1.4Q76.1 1.4 74.6 1.4Q73.1 1.4 71.6 1.4Q70 1.4 68.8 1.4Q67.5 1.4 66.7 1.4Q60.1 1.4 56.6 -0.1Q53 -1.6 51.6 -5.2Q50.2 -8.9 50.2 -15.1ZM84.5 -41.1 94.1 -29.6Q89 -27.7 83.3 -25.9Q77.7 -24.2 72 -22.7Q66.4 -21.2 61.2 -20Q60.7 -22.3 59.5 -25.4Q58.2 -28.6 57.1 -30.7Q61.9 -32.1 66.9 -33.8Q71.8 -35.5 76.4 -37.4Q80.9 -39.3 84.5 -41.1ZM42.2 1.8H56.6V45.9H42.2ZM4.8 11.3H95.2V24H4.8ZM11.7 4.7 10.8 -6.7 16.7 -10.8 47.4 -16.2Q47.2 -13.4 47.3 -9.6Q47.4 -5.8 47.7 -3.6Q37.3 -1.5 30.8 -0.2Q24.3 1.1 20.5 2Q16.7 2.8 14.8 3.4Q12.9 4.1 11.7 4.7ZM11.7 4.7Q11.2 3 10.1 0.7Q9 -1.5 7.7 -3.7Q6.4 -5.8 5.3 -7.1Q7.2 -8.4 9.3 -10.9Q11.4 -13.5 11.4 -17.1V-45.4H26.1V-8.8Q26.1 -8.8 24.7 -7.8Q23.2 -6.9 21.1 -5.4Q19 -4 16.8 -2.2Q14.7 -0.3 13.2 1.4Q11.7 3.2 11.7 4.7Z","业":"M5.4 29.6H94.6V43.8H5.4ZM29.7 -43.7H44.4V34.8H29.7ZM55.4 -43.8H70.1V35.6H55.4ZM81.5 -25.2 94.4 -19Q92.2 -12.5 89.7 -5.8Q87.1 0.9 84.4 7Q81.8 13 79.3 17.9L67.5 11.9Q70 7.2 72.6 0.9Q75.2 -5.3 77.5 -12.1Q79.9 -18.9 81.5 -25.2ZM6.2 -21.5 19.2 -25.4Q21.4 -19.4 23.7 -12.5Q26 -5.6 28 0.9Q30.1 7.4 31.3 12.3L17.1 17.4Q16.1 12.4 14.3 5.8Q12.5 -0.9 10.4 -8Q8.3 -15.2 6.2 -21.5Z","超":"M50.1 -43.2H87.7V-31.4H50.1ZM59.8 -38.4 73.1 -37.6Q71.8 -26.7 67.7 -19.1Q63.6 -11.5 56.6 -6.7Q55.5 -7.9 53.5 -9.5Q51.4 -11 49.3 -12.5Q47.2 -14.1 45.7 -14.8Q52.6 -18.3 55.9 -24.2Q59.2 -30.1 59.8 -38.4ZM80.2 -43.2H93.8Q93.8 -43.2 93.8 -41.4Q93.8 -39.6 93.7 -38.6Q93.4 -30.7 92.9 -25.5Q92.5 -20.2 91.7 -17.2Q91 -14.1 89.8 -12.6Q88.3 -10.7 86.5 -9.9Q84.7 -9.2 82.7 -8.8Q80.8 -8.5 77.9 -8.4Q75 -8.3 71.7 -8.4Q71.6 -11.1 70.6 -14.5Q69.6 -17.9 68.3 -20.2Q70.5 -20 72.4 -20Q74.3 -19.9 75.3 -19.9Q77.2 -19.9 78.2 -20.9Q78.8 -21.7 79.1 -23.9Q79.4 -26 79.7 -30.3Q80 -34.5 80.2 -41.4ZM7.5 -37.5H47.3V-25.2H7.5ZM5.2 -18H48.9V-5.5H5.2ZM28.5 3.3H47.5V15.5H28.5ZM21.1 -46.4H34.2V-11.5H21.1ZM23.3 -10.7H35.8V32.1H23.3ZM18.1 7.5Q20.1 15.2 23.1 19.8Q26.2 24.5 30.7 26.8Q35.2 29.1 41 29.8Q46.8 30.5 54.2 30.5Q56.4 30.5 59.8 30.6Q63.2 30.6 67.2 30.6Q71.2 30.5 75.5 30.5Q79.7 30.5 83.9 30.5Q88.1 30.4 91.7 30.3Q95.2 30.1 97.9 30Q96.8 31.6 95.7 34.1Q94.6 36.6 93.8 39.3Q93 42 92.5 44.1H85.6H54.1Q44.4 44.1 36.9 42.9Q29.5 41.7 24 38.2Q18.5 34.6 14.6 27.9Q10.7 21.2 8 10.3ZM7.5 -1.7 19.9 -0.9Q19.8 8.4 19.2 17.1Q18.7 25.8 17.3 33.3Q15.9 40.7 13.5 46.4Q12.3 45.5 10.2 44.3Q8.1 43.2 5.9 42.1Q3.7 41 2.1 40.4Q4.5 35.5 5.6 28.9Q6.7 22.2 7.1 14.4Q7.5 6.5 7.5 -1.7ZM65.4 5.7V14.6H77.2V5.7ZM52.2 -5.5H91.4V25.7H52.2Z","级":"M49.6 -34.7 63.6 -34.1Q62.8 -16.7 60.7 -1.4Q58.6 13.8 54.5 26.1Q50.3 38.4 43.2 47.2Q42.2 46.2 39.9 44.5Q37.6 42.8 35.1 41.2Q32.6 39.5 30.8 38.6Q37.8 31.2 41.7 20.1Q45.6 9 47.4 -4.9Q49.1 -18.8 49.6 -34.7ZM40.6 -40.4H79.4V-27.1H40.6ZM75.1 -16.1H85.3V-3.9H71.6ZM81.6 -16.1H84.1L86.6 -16.6L95.3 -13.2Q92.6 1.5 87.5 13.1Q82.4 24.8 75.4 33.3Q68.4 41.7 59.8 46.8Q58.8 45.3 57 43.2Q55.2 41.1 53.3 39.2Q51.4 37.2 49.8 36.2Q58.1 31.8 64.6 24.7Q71 17.6 75.3 8.1Q79.6 -1.5 81.6 -13.3ZM60.8 -7.6Q63.9 1.6 69.2 9.8Q74.4 18 81.7 24.5Q88.9 31 97.8 34.9Q96.4 36.2 94.5 38.2Q92.7 40.3 91.2 42.4Q89.6 44.6 88.6 46.4Q79 41.4 71.5 33.9Q63.9 26.4 58.3 16.7Q52.7 7.1 48.7 -4.2ZM72.7 -40.4H87Q85.7 -34.2 84 -27.5Q82.3 -20.9 80.7 -14.7Q79 -8.6 77.5 -3.9H63.6Q65.2 -8.8 66.9 -15Q68.5 -21.3 70.1 -27.8Q71.7 -34.4 72.7 -40.4ZM7.2 22.8Q6.9 21.6 6.1 19.4Q5.4 17.1 4.5 14.7Q3.6 12.3 2.9 10.7Q5 10.2 6.8 8.6Q8.6 7 11.1 4.2Q12.4 2.8 14.7 -0.2Q17.1 -3.3 19.9 -7.6Q22.8 -12 25.6 -17Q28.5 -22 30.9 -27L42.2 -19.8Q36.9 -10 29.9 -0.5Q22.9 8.9 15.7 16.2V16.5Q15.7 16.5 14.4 17.1Q13.2 17.8 11.4 18.8Q9.7 19.8 8.4 20.9Q7.2 22 7.2 22.8ZM7.2 22.8 5.8 11.4 11.1 7.2 38.7 0.2Q38.6 2.9 38.8 6.4Q38.9 9.9 39.2 12.2Q30 14.8 24.2 16.5Q18.3 18.2 15 19.4Q11.7 20.5 10 21.3Q8.3 22 7.2 22.8ZM6.6 -2.5Q6.3 -3.8 5.5 -6.1Q4.7 -8.4 3.8 -10.9Q3 -13.4 2.2 -15.2Q3.8 -15.7 5.3 -17.1Q6.7 -18.5 8.3 -20.9Q9 -22.1 10.6 -24.6Q12.1 -27.2 13.8 -30.9Q15.6 -34.6 17.3 -38.8Q19 -43 20.3 -47.2L33.2 -41.1Q30.9 -35.5 27.7 -29.7Q24.5 -24 20.9 -18.8Q17.4 -13.5 13.7 -9.3V-9Q13.7 -9 12.7 -8.3Q11.6 -7.6 10.2 -6.6Q8.7 -5.5 7.7 -4.4Q6.6 -3.3 6.6 -2.5ZM6.6 -2.5 6.2 -12.2 11.7 -15.9 27.1 -16.9Q26.6 -14.2 26.1 -10.9Q25.7 -7.6 25.6 -5.5Q20.5 -5.1 17.2 -4.7Q13.8 -4.2 11.8 -3.9Q9.7 -3.5 8.5 -3.2Q7.4 -2.8 6.6 -2.5ZM4.7 29.2Q8.9 27.8 14.4 25.8Q19.8 23.8 25.9 21.4Q32.1 19 38.1 16.6L41 28.6Q32.7 32.5 24 36.4Q15.4 40.2 8.2 43.3Z"},"serif":{"金":"M25.7 -8.8H54.3L60.9 -17.1Q60.9 -17.1 62.9 -15.5Q64.9 -14 67.7 -11.8Q70.5 -9.6 72.7 -7.6Q72.3 -6 70 -6H26.5ZM9.9 8H70.2L77.2 -1.3Q77.2 -1.3 78.6 -0.3Q79.9 0.7 81.9 2.4Q83.9 4 86.2 5.8Q88.4 7.6 90.2 9.2Q89.8 10.7 87.3 10.7H10.7ZM4.9 42.1H72.9L80.8 31.9Q80.8 31.9 82.2 33Q83.6 34.2 85.9 35.9Q88.1 37.6 90.6 39.5Q93 41.5 95 43.3Q94.6 44.8 92 44.8H5.7ZM40.8 -8.3H55.6V43H40.8ZM19.7 14.4Q27 16.8 30.7 20.1Q34.5 23.4 35.6 26.7Q36.8 30 35.8 32.7Q34.9 35.4 32.7 36.9Q30.4 38.5 27.6 38.1Q24.7 37.8 21.9 34.8Q22.2 31.3 21.8 27.8Q21.4 24.4 20.6 21Q19.9 17.7 18.8 14.7ZM65.3 13.7 83.5 20.1Q83.2 21.1 82.2 21.7Q81.2 22.2 79.5 22.1Q75.2 26.8 70.2 31.2Q65.2 35.5 60.6 38.7L59.5 38Q60.4 35 61.4 31Q62.3 26.9 63.4 22.4Q64.4 17.9 65.3 13.7ZM54.5 -35.6Q50.8 -29.7 45.1 -24Q39.3 -18.2 32.4 -13Q25.4 -7.8 17.8 -3.6Q10.2 0.5 2.8 3.4L2.2 2.4Q8.4 -1.9 14.6 -7.8Q20.8 -13.7 26.1 -20.2Q31.4 -26.7 35.1 -33.1Q38.7 -39.4 40.1 -44.8L61.4 -39.2Q61.1 -38.2 59.9 -37.6Q58.7 -37.1 56 -36.8Q59.4 -32.3 64.4 -29Q69.3 -25.6 75.1 -23.3Q80.9 -20.9 86.8 -19.3Q92.6 -17.7 97.8 -16.6L97.7 -15Q94.6 -14.2 92.2 -11.8Q89.8 -9.5 88.3 -6.5Q86.8 -3.5 86.3 -0.5Q79.4 -4.4 73.1 -9.3Q66.9 -14.3 62.1 -20.8Q57.3 -27.3 54.5 -35.6Z","帮":"M17.8 11.9V6.3L32.5 11.9H82.7V14.6H31.5V37.9Q31.5 38.5 29.8 39.5Q28 40.5 25.3 41.3Q22.6 42 19.8 42H17.8ZM69.6 11.9H68.5L74.8 4.5L88.7 14.9Q88.2 15.6 87 16.4Q85.8 17.2 83.9 17.5V29.3Q83.9 33 82.8 35.6Q81.7 38.2 78.3 39.7Q74.8 41.3 67.7 41.8Q67.6 39.1 67.3 37.1Q67 35.2 66.1 34Q65.2 32.9 63.9 31.9Q62.6 31 59.4 30.4V29.3Q59.4 29.3 60.4 29.4Q61.5 29.4 63 29.5Q64.6 29.6 65.9 29.6Q67.3 29.7 68 29.7Q69.1 29.7 69.4 29.3Q69.6 28.8 69.6 28ZM43.3 0.8 60.4 2.3Q60.3 3.1 59.7 3.8Q59.1 4.5 57.2 4.7V43.2Q57.2 43.6 55.4 44.4Q53.7 45.2 51.1 45.8Q48.5 46.5 45.8 46.5H43.3ZM6.5 -35.6H39.3L45.2 -43.9Q45.2 -43.9 47.1 -42.3Q49 -40.8 51.5 -38.6Q54.1 -36.4 56 -34.4Q55.6 -32.8 53.3 -32.8H7.3ZM5 -13.2H38.7L45 -22Q45 -22 46.1 -21.1Q47.2 -20.1 49 -18.6Q50.7 -17.1 52.6 -15.3Q54.6 -13.5 56.1 -12.1Q55.7 -10.5 53.4 -10.5H5.8ZM9.6 -24.6H38.2L43.9 -32.4Q43.9 -32.4 45.6 -30.9Q47.4 -29.4 49.9 -27.3Q52.3 -25.3 54.2 -23.4Q53.8 -21.9 51.4 -21.9H10.4ZM64.9 -40.6H84.8V-37.8H64.9ZM58.7 -40.6V-45.8L72.7 -40.6H71.4V2.1Q71.4 2.7 68.7 4.3Q65.9 5.8 61 5.8H58.7ZM79.9 -40.6H78.8L84.8 -46.3L95 -35.9Q94.1 -34.8 90.7 -34.8Q89.2 -33.2 87.3 -31.2Q85.3 -29.2 83.2 -27.3Q81.1 -25.4 78.9 -23.8Q86.5 -21.4 89.6 -17.2Q92.8 -13.1 92.8 -9Q92.9 -4 89.9 -1.1Q87 1.8 79.4 1.9Q79.4 0 79.1 -2.5Q78.9 -5.1 78.3 -6.1Q77.2 -7.7 74.7 -8.4V-9.5Q75.7 -9.5 77.2 -9.5Q78.7 -9.5 79.4 -9.5Q80 -9.5 80.4 -9.6Q80.7 -9.7 81.1 -10Q81.6 -10.3 81.8 -10.8Q82 -11.4 82 -12.3Q82 -15.7 80.7 -18.3Q79.4 -21 76.5 -23.6Q77.2 -26 77.9 -29.1Q78.6 -32.1 79.2 -35.2Q79.7 -38.3 79.9 -40.6ZM23.1 -46.5 40.1 -44.9Q40 -43.9 39.3 -43.2Q38.6 -42.5 36.8 -42.2V-19.9Q36.7 -13 34.2 -7.3Q31.6 -1.6 25.3 2.8Q18.9 7.2 7.2 9.9L6.6 9Q13.3 5.3 16.8 0.8Q20.4 -3.6 21.7 -8.8Q23.1 -14 23.1 -19.9Z","大":"M4.1 -16.9H73.5L81.6 -27.1Q81.6 -27.1 83.1 -26Q84.5 -24.9 86.8 -23.1Q89.2 -21.4 91.7 -19.4Q94.1 -17.4 96.2 -15.7Q95.8 -14.1 93.3 -14.1H4.9ZM39.7 -46.4 59.2 -44.6Q59 -43.4 58.1 -42.7Q57.3 -42 55.5 -41.7Q55.3 -32.4 55 -23.6Q54.7 -14.8 53.3 -6.6Q51.9 1.7 48.9 9.2Q45.8 16.7 40.2 23.4Q34.7 30.1 25.8 35.8Q16.9 41.6 4 46.4L3.2 45.1Q14.8 37.6 21.9 29.5Q29 21.5 32.7 12.7Q36.4 4 37.8 -5.4Q39.3 -14.9 39.5 -25.1Q39.7 -35.4 39.7 -46.4ZM54.7 -16.2Q55.7 -9.1 58.6 -2.4Q61.5 4.4 66.5 10.5Q71.5 16.7 79 21.8Q86.5 26.9 96.8 30.8L96.7 31.9Q91.3 33 88.1 36.6Q84.9 40.2 84.1 46.4Q75.6 40.9 70 33.4Q64.4 26 60.9 17.4Q57.5 8.9 55.8 0.3Q54.1 -8.3 53.3 -16Z","毕":"M82.6 5.8Q82.6 5.8 84 6.9Q85.4 8 87.5 9.7Q89.6 11.4 91.8 13.4Q94.1 15.3 96 17Q95.6 18.6 93.1 18.6H4.8L4 15.8H75.3ZM61.2 3.4Q61.1 4.4 60.3 5.1Q59.6 5.8 57.5 6.1V43.3Q57.5 43.8 55.7 44.5Q53.8 45.3 51 46Q48.1 46.6 45.2 46.6H42.6V1.8ZM33.6 -43.9Q33.4 -42.7 32.6 -41.9Q31.8 -41.1 29.6 -40.8V-38.1H15.7V-44V-45.6ZM15.2 -5.7Q18.1 -6.1 23.3 -7.1Q28.6 -8 35.3 -9.3Q42.1 -10.5 49 -11.9L49.1 -10.9Q45.1 -7.9 37.4 -2.7Q29.6 2.5 19.6 8.2ZM26.2 -40.7 29.6 -38.7V-5.9L17.3 -0.8L23.3 -5.8Q24.4 -1.7 24 1.3Q23.5 4.4 22.3 6.3Q21.1 8.3 19.6 9.3L10.4 -4.6Q13.8 -6.6 14.8 -7.8Q15.7 -9.1 15.7 -10.7V-40.7ZM92.1 -28.2Q91.6 -27.6 90.4 -27.5Q89.2 -27.4 87.8 -28.2Q85.1 -26.9 80.5 -25.2Q75.9 -23.5 70.6 -21.9Q65.3 -20.2 60.2 -19.3L59.8 -20Q62.4 -22.2 65.3 -24.9Q68.1 -27.6 70.8 -30.5Q73.5 -33.4 75.8 -36Q78 -38.7 79.5 -40.7ZM39.9 -35.7Q39.9 -35.7 40.8 -34.6Q41.8 -33.6 43.2 -31.9Q44.7 -30.1 46.2 -28.2Q47.6 -26.3 48.7 -24.7Q48.4 -23.2 46.2 -23.2H23.9V-25.9H34.7ZM67.6 -45.1Q67.5 -44.1 66.8 -43.5Q66.1 -42.8 64.4 -42.6V-11.3Q64.4 -10.1 65 -9.7Q65.7 -9.2 67.5 -9.2H75.2Q76.9 -9.2 78.4 -9.2Q80 -9.3 81 -9.4Q83 -9.4 84.1 -10.3Q85 -11.3 86.3 -13.6Q87.6 -15.8 88.9 -19H89.9L90.3 -10.1Q93.1 -9 94.1 -7.7Q95.1 -6.5 95.1 -4.7Q95.1 -1.8 93.1 -0.2Q91.1 1.4 86.4 2.1Q81.7 2.8 73.4 2.8H64.1Q58.5 2.8 55.5 1.8Q52.4 0.8 51.3 -1.6Q50.1 -4.1 50.1 -8.5V-46.6Z","业":"M95.6 -19.1Q95.2 -18.1 94.3 -17.4Q93.4 -16.8 91.6 -16.8Q88.8 -10.8 84.5 -3.1Q80.3 4.7 75.2 12.7Q70.2 20.7 64.9 27.7H63.8Q65.7 21.9 67.6 15.2Q69.5 8.6 71.3 1.6Q73 -5.3 74.5 -12Q76 -18.6 77 -24.2ZM9.2 -24.1Q17.3 -17.7 22 -11.1Q26.7 -4.6 28.8 1.4Q30.9 7.4 30.8 12.1Q30.8 16.8 29.1 19.6Q27.5 22.3 24.7 22.5Q22 22.7 18.6 19.6Q18.4 14.4 17.5 8.8Q16.5 3.2 15 -2.4Q13.4 -8 11.6 -13.4Q9.8 -18.8 8 -23.6ZM70.5 -40.6Q70.4 -39.6 69.7 -39Q69.1 -38.3 67.3 -38.1V41.5H53.4V-42.2ZM49.1 -40.8Q49 -39.8 48.4 -39.2Q47.7 -38.5 46 -38.3V41.3H32.1V-42.4ZM82.1 28.3Q82.1 28.3 83.6 29.5Q85 30.7 87.1 32.7Q89.3 34.6 91.7 36.8Q94 39 95.9 40.8Q95.5 42.4 92.9 42.4H4.9L4.1 39.6H74.5Z","超":"M24.6 -2.5Q24.3 -1.4 23.4 -0.8Q22.6 -0.1 20.8 -0Q20.2 7.9 18.6 16.4Q17 24.8 13.5 32.6Q10.1 40.4 3.7 46.5L2.8 45.6Q5.1 40.2 6.5 33.8Q8 27.4 8.6 20.5Q9.3 13.6 9.4 6.9Q9.5 0.2 9.1 -5.5ZM42.6 -1.4Q42.6 -1.4 44.2 0.1Q45.9 1.7 48.1 3.8Q50.3 5.9 52 7.8Q51.6 9.4 49.3 9.4H28.7V6.6H37.2ZM43.6 -22.3Q43.6 -22.3 45.6 -20.7Q47.5 -19.2 50.1 -17Q52.7 -14.7 54.8 -12.8Q54.4 -11.2 52.1 -11.2H5.5L4.7 -14H37.5ZM42.8 -38.3Q42.8 -38.3 44.7 -36.8Q46.5 -35.2 49 -33.1Q51.6 -31 53.5 -29.2Q53.1 -27.6 50.8 -27.6H7.7L6.9 -30.3H36.9ZM38.9 -45.1Q38.8 -44.2 38.2 -43.7Q37.7 -43.1 36 -42.8V-13.5H22.6V-46.5ZM17.4 11.1Q19.9 18.1 23.4 22.2Q26.9 26.4 31.7 28.5Q36.6 30.6 43.1 31.3Q49.6 32 58.2 32Q61.5 32 66.6 32Q71.7 32 77.4 31.9Q83.2 31.9 88.5 31.9Q93.7 31.8 97.1 31.7V32.9Q93.5 33.8 91.8 36.9Q90.1 40.1 90 44.1Q87.3 44.1 83.1 44.1Q78.8 44.1 74 44.1Q69.2 44.1 64.9 44.1Q60.6 44.1 57.9 44.1Q48.6 44.1 41.7 42.7Q34.8 41.3 29.9 37.8Q25 34.3 21.8 27.9Q18.5 21.5 16.6 11.5ZM72.4 -40.3Q72 -35.6 70.7 -30.7Q69.4 -25.8 66.5 -21.1Q63.5 -16.3 58.4 -12Q53.2 -7.7 45.1 -4.2L44.1 -5.3Q49 -9.8 51.8 -14.3Q54.6 -18.8 55.9 -23.3Q57.2 -27.8 57.5 -32.1Q57.9 -36.4 58 -40.3ZM79.5 -40.3 86 -46.3 97.2 -37.2Q96.6 -36.6 95.8 -36.1Q94.9 -35.6 93.4 -35.4Q93.1 -27.6 92.4 -22.6Q91.7 -17.6 90.4 -14.7Q89.1 -11.8 86.8 -10.2Q84.6 -8.9 81.8 -8.1Q79 -7.4 74.8 -7.4Q74.9 -10.1 74.6 -12.3Q74.3 -14.5 73.2 -15.7Q72.1 -17.1 70.4 -18.1Q68.6 -19.1 66 -19.6L66.1 -20.8Q67.4 -20.7 69.3 -20.6Q71.1 -20.4 72.7 -20.4Q74.4 -20.3 75.2 -20.3Q77 -20.3 77.7 -21Q78.9 -22 79.5 -26.7Q80.1 -31.3 80.5 -40.3ZM85.9 -40.3V-37.6H48.1L47.3 -40.3ZM65.1 25.5Q65.1 26.1 63.4 27.1Q61.7 28.1 59.1 28.9Q56.5 29.6 53.6 29.6H51.8V-2.6V-7.9L65.6 -2.6H83.3V0.1H65.1ZM83.2 18.6V21.3H59.1V18.6ZM76.6 -2.6 82.7 -9.2 95.1 0.2Q94.7 0.7 93.8 1.3Q92.8 1.9 91.4 2.2V23.7Q91.4 24.2 89.5 25.2Q87.6 26.3 85 27.1Q82.4 28 80 28H77.5V-2.6ZM40.2 -7.7Q40.1 -6.8 39.5 -6.2Q38.8 -5.5 37.2 -5.3V31.9Q37.2 31.9 34.2 31.9Q31.2 31.9 27.8 31.9H24.5V-9.3Z","级":"M84.4 -35.5Q83.8 -33.3 82.6 -29.9Q81.5 -26.5 80.2 -22.6Q78.9 -18.7 77.6 -15.1Q76.3 -11.6 75.3 -9H75.9L72.3 -4.9L60.9 -11.3Q62 -12.3 63.7 -13.2Q65.3 -14.2 66.8 -14.6L63.2 -11.2Q64.3 -13.7 65.6 -17.5Q67 -21.3 68.3 -25.4Q69.6 -29.5 70.7 -33.2Q71.8 -36.9 72.4 -39.3ZM71.2 -39.3 76.1 -45.2 88.4 -36.3Q87.5 -35.2 85.1 -34.5Q82.7 -33.9 79.6 -33.8Q76.5 -33.6 73.7 -33.7L72.4 -39.3ZM58.9 -38.5Q58.8 -27.4 58.5 -17.4Q58.2 -7.4 56.9 1.7Q55.6 10.8 52.6 18.8Q49.6 26.9 44.1 33.8Q38.6 40.8 29.8 46.6L28.6 45.3Q35.6 36.8 39.2 27.3Q42.8 17.9 44.1 7.5Q45.4 -2.9 45.6 -14.5Q45.7 -26 45.7 -38.5ZM55.8 -24.2Q57.6 -13.1 61.2 -3.9Q64.8 5.4 70.1 12.7Q75.4 20 82.4 25.1Q89.3 30.2 97.9 32.8L97.7 33.9Q94.3 34.9 91.6 38.1Q88.9 41.3 87.7 45.9Q76.7 39.9 69.9 30.7Q63.2 21.5 59.6 8Q56 -5.5 54.5 -23.9ZM78.8 -11.8 85.7 -18.7 97.5 -8.3Q97 -7.5 96.1 -7.2Q95.2 -6.8 93.4 -6.6Q90 5.2 83.9 15.5Q77.7 25.8 67.4 33.7Q57.1 41.6 41.4 46.3L40.7 45.1Q52.2 39 60.2 30.2Q68.2 21.5 73 10.7Q77.9 0 80 -11.8ZM84 -11.8V-9H71L70.1 -11.8ZM76.5 -39.3V-36.6H37.8L36.9 -39.3ZM45.6 -20.3Q45.1 -19.4 43.7 -19Q42.2 -18.5 39.7 -19.5L42.8 -20.2Q40.3 -16.8 36.4 -12.7Q32.5 -8.7 27.8 -4.7Q23.1 -0.6 18.2 2.9Q13.3 6.4 9 8.7L8.9 7.5H15.4Q15 13.1 13.4 16.5Q11.9 19.8 9.7 20.8L3.5 5.8Q3.5 5.8 5.1 5.4Q6.6 5 7.5 4.3Q10.4 2.4 13.6 -1.6Q16.9 -5.6 20.1 -10.5Q23.3 -15.4 25.8 -20.2Q28.4 -25.1 29.6 -28.9ZM36.3 -40.2Q35.9 -39.2 34.5 -38.7Q33.1 -38.1 30.5 -38.8L33.8 -39.6Q31.6 -36.4 28.5 -32.8Q25.4 -29.2 21.7 -25.7Q18 -22.2 14.3 -19.3Q10.6 -16.4 7.3 -14.4L7.2 -15.6H13.9Q13.5 -10.1 12 -6.8Q10.6 -3.4 8.3 -2.5L2.1 -17.2Q2.1 -17.2 3.5 -17.6Q5 -18 5.8 -18.6Q7.5 -20.3 9.5 -23.7Q11.5 -27 13.4 -31.2Q15.3 -35.3 16.7 -39.4Q18.2 -43.5 18.8 -46.6ZM3 26.9Q6.1 26.5 12 25.3Q17.8 24.2 25 22.7Q32.2 21.2 39.5 19.4L39.7 20.3Q35.5 23.8 28.7 28.9Q21.9 34 11.9 40.4Q11.5 41.4 10.8 42.1Q10.1 42.9 9.1 43.1ZM6.3 5.9Q9.6 5.9 15.2 5.6Q20.8 5.3 27.9 4.9Q35 4.4 42.3 3.8V4.9Q37.8 7.3 29.5 11.2Q21.2 15 10.6 19ZM4.1 -17.2Q6.6 -17.2 11.1 -17.4Q15.7 -17.5 21.2 -17.9Q26.8 -18.2 32.5 -18.6L32.6 -17.6Q30.4 -16.2 26.9 -14Q23.3 -11.8 18.7 -9.2Q14.1 -6.7 8.8 -4.1Z"},"micro":{"金":"M23.1 -16.4H75.8V-4.9H23.1ZM12 4.8H87.3V16H12ZM7.1 34.3H92.6V45.7H7.1ZM42.8 -10.9H56.3V39.7H42.8ZM18.1 19 28.2 14.8Q30 17.2 31.8 20.1Q33.6 23 35.1 25.8Q36.6 28.6 37.3 30.9L26.5 35.6Q25.9 33.4 24.5 30.5Q23.2 27.6 21.5 24.6Q19.8 21.5 18.1 19ZM70.1 15 82 19.3Q79.2 23.8 76.3 28.2Q73.4 32.6 71 35.7L61.6 31.8Q63.1 29.5 64.7 26.6Q66.3 23.7 67.7 20.6Q69.1 17.6 70.1 15ZM54.4 -39.3Q57.7 -35.8 62.6 -32.3Q67.4 -28.8 73.2 -25.8Q78.9 -22.8 85.1 -20.3Q91.3 -17.8 97.4 -16.2Q96 -14.9 94.3 -12.9Q92.7 -10.9 91.2 -8.9Q89.7 -6.9 88.8 -5.2Q82.6 -7.3 76.4 -10.4Q70.3 -13.4 64.4 -17.2Q58.5 -21 53.3 -25.3Q48.1 -29.6 43.9 -34.2ZM48.2 -45.7 60 -40.5Q54.4 -31.8 46.8 -25Q39.2 -18.2 30 -13.2Q20.9 -8.2 11 -4.6Q9.7 -7.4 7.3 -10.6Q5 -13.8 2.6 -16.2Q11.9 -18.9 20.6 -23Q29.3 -27.1 36.4 -32.8Q43.6 -38.5 48.2 -45.7Z","帮":"M5.8 -39.5H53.3V-29.9H5.8ZM4.7 -12.6H53.2V-3.2H4.7ZM7.9 -25.9H50.4V-16.7H7.9ZM56.4 -42.2H83.9V-31.7H68.4V7.3H56.4ZM82 -42.2H84.4L86.4 -42.6L95.3 -37.7Q93.1 -34.1 90.3 -30Q87.6 -25.9 85 -22.5Q90.5 -18.8 92.6 -15.3Q94.6 -11.8 94.6 -8.7Q94.6 -4.9 93.3 -2.4Q92 0.1 89.1 1.9Q87.7 2.7 86 3.2Q84.4 3.8 82.7 3.9Q80.5 4.1 77.7 4.2Q74.9 4.2 72.1 4.1Q71.9 1.7 70.9 -1.3Q69.9 -4.3 68.4 -6.3Q70.9 -6.1 72.7 -6.1Q74.6 -6 76.3 -6Q77.3 -6.1 78.2 -6.2Q79.2 -6.4 79.9 -6.6Q81.9 -7.4 81.9 -9.9Q81.9 -12 79.8 -14.9Q77.7 -17.7 72.1 -20.9Q73.9 -23.8 75.7 -27.3Q77.6 -30.8 79.2 -34.1Q80.9 -37.4 82 -39.8ZM24.3 -46H37.1V-11.5Q37.1 -7.4 35.8 -3.7Q34.5 0.1 31.7 3.4Q29 6.7 24.6 9.4Q20.2 12.2 14 13.9Q12.6 11.9 10 9.3Q7.4 6.6 5.4 5Q10.3 4.1 13.9 2.3Q17.5 0.5 19.8 -1.9Q22.1 -4.2 23.2 -6.8Q24.3 -9.3 24.3 -11.6ZM42.9 3.3H56V46H42.9ZM13.7 10.8H80V21.9H26.4V40.8H13.7ZM74.7 10.8H87.5V29.4Q87.5 33.5 86.3 35.9Q85.1 38.3 82 39.6Q78.9 40.8 74.7 41Q70.4 41.3 65 41.3Q64.5 38.8 63.3 35.8Q62 32.8 60.8 30.6Q63.1 30.7 65.5 30.7Q67.9 30.8 69.9 30.8Q71.9 30.8 72.6 30.8Q73.7 30.7 74.2 30.4Q74.7 30.1 74.7 29.2Z","大":"M6.2 -19.9H93.6V-7H6.2ZM56.9 -14.7Q59.8 -3.6 65 6Q70.1 15.6 77.7 22.8Q85.4 30 95.8 34.2Q94.2 35.5 92.5 37.6Q90.7 39.7 89.1 42Q87.5 44.2 86.5 46Q75.2 40.7 67.1 32.3Q59 23.9 53.5 12.8Q48.1 1.7 44.3 -11.8ZM42.5 -46H56.3Q56.2 -38.4 55.8 -30Q55.5 -21.6 54.3 -13.1Q53.1 -4.6 50.5 3.8Q47.9 12.2 43.3 19.9Q38.6 27.6 31.4 34.2Q24.1 40.9 13.7 46Q12.2 43.4 9.6 40.4Q6.9 37.4 4.2 35.4Q14.2 30.9 20.9 25Q27.6 19.2 31.8 12.3Q36 5.5 38.2 -1.9Q40.5 -9.3 41.3 -16.9Q42.1 -24.5 42.3 -31.9Q42.5 -39.2 42.5 -46Z","毕":"M21.7 -34.6H47.3V-23.6H21.7ZM50.7 -45.6H63.4V-14Q63.4 -11.3 64.2 -10.6Q64.9 -9.9 67.9 -9.9Q68.5 -9.9 70 -9.9Q71.5 -9.9 73.3 -9.9Q75.1 -9.9 76.6 -9.9Q78.1 -9.9 78.9 -9.9Q80.6 -9.9 81.5 -10.6Q82.4 -11.4 82.8 -13.8Q83.3 -16.2 83.5 -20.7Q85.5 -19.3 88.8 -18Q92.1 -16.6 94.6 -16.1Q94 -9.4 92.4 -5.7Q90.8 -1.9 87.9 -0.4Q85 1.1 80.1 1.1Q79.2 1.1 77.8 1.1Q76.4 1.1 74.7 1.1Q73 1.1 71.3 1.1Q69.6 1.1 68.2 1.1Q66.8 1.1 66.1 1.1Q60 1.1 56.6 -0.2Q53.3 -1.6 52 -4.9Q50.7 -8.2 50.7 -13.9ZM84.5 -40.4 93 -30.4Q88 -28.3 82.5 -26.4Q76.9 -24.5 71.2 -22.9Q65.6 -21.3 60.3 -20Q59.9 -22 58.7 -24.8Q57.6 -27.5 56.6 -29.4Q61.5 -30.9 66.6 -32.7Q71.7 -34.5 76.3 -36.5Q80.9 -38.5 84.5 -40.4ZM43.2 1.7H55.8V45.6H43.2ZM5.1 12H94.9V23.2H5.1ZM12.4 4.2 11.6 -5.8 17 -9.5 47.6 -15.1Q47.5 -12.6 47.6 -9.3Q47.6 -6 47.9 -4Q37.5 -1.9 31 -0.5Q24.5 0.8 20.8 1.6Q17.1 2.5 15.3 3.1Q13.5 3.7 12.4 4.2ZM12.4 4.2Q12 2.8 11 0.8Q10 -1.2 8.8 -3.1Q7.7 -5 6.7 -6.1Q8.4 -7.3 10.4 -9.7Q12.4 -12 12.4 -15.5V-45.2H25.2V-7.8Q25.2 -7.8 23.9 -7Q22.6 -6.1 20.8 -4.8Q18.9 -3.5 17 -1.9Q15 -0.2 13.7 1.3Q12.4 2.9 12.4 4.2Z","业":"M5.7 30.9H94.3V43.3H5.7ZM30.9 -43.3H43.7V35.5H30.9ZM56.1 -43.3H69V36.2H56.1ZM82.2 -24 93.6 -18.6Q91.4 -12.3 88.8 -5.7Q86.1 0.8 83.4 6.8Q80.6 12.8 78.1 17.7L67.7 12.3Q70.3 7.7 73 1.5Q75.7 -4.6 78.1 -11.3Q80.6 -17.9 82.2 -24ZM6.9 -20.7 18.3 -24.2Q20.6 -18.4 23 -11.6Q25.4 -4.9 27.5 1.5Q29.7 7.8 30.9 12.6L18.4 17.1Q17.4 12.2 15.5 5.8Q13.5 -0.7 11.3 -7.7Q9.1 -14.7 6.9 -20.7Z","超":"M49.9 -42.6H88V-32.2H49.9ZM60.7 -38.5 72.4 -37.8Q71.2 -26.5 66.9 -18.8Q62.7 -11 55.3 -6.2Q54.4 -7.2 52.6 -8.6Q50.8 -10 48.9 -11.4Q47.1 -12.7 45.8 -13.4Q53 -17 56.5 -23.3Q60 -29.5 60.7 -38.5ZM81.5 -42.6H93.4Q93.4 -42.6 93.4 -41Q93.4 -39.4 93.3 -38.4Q93 -30.4 92.5 -25Q92 -19.7 91.3 -16.7Q90.6 -13.6 89.4 -12.2Q88 -10.5 86.3 -9.8Q84.7 -9.1 82.6 -8.7Q80.8 -8.5 77.9 -8.4Q75 -8.3 71.7 -8.4Q71.6 -10.9 70.7 -13.8Q69.9 -16.8 68.7 -18.9Q71.1 -18.7 73.2 -18.6Q75.2 -18.6 76.3 -18.6Q78.3 -18.6 79.2 -19.5Q79.8 -20.3 80.2 -22.6Q80.6 -24.9 80.9 -29.3Q81.3 -33.8 81.5 -41ZM7.7 -36.4H47V-25.6H7.7ZM5.4 -17.2H48.7V-6.2H5.4ZM28.5 3.9H47.4V14.7H28.5ZM21.8 -46.1H33.3V-11.4H21.8ZM23.8 -10.7H34.8V32.6H23.8ZM17.6 8.3Q19.5 16 22.6 20.7Q25.7 25.4 30.3 27.8Q34.8 30.2 40.8 31Q46.8 31.8 54.4 31.8Q56.4 31.8 59.7 31.8Q63 31.8 67 31.8Q71.1 31.8 75.4 31.8Q79.7 31.8 83.9 31.7Q88.1 31.7 91.6 31.6Q95.1 31.4 97.5 31.3Q96.5 32.7 95.5 34.9Q94.6 37.1 93.8 39.5Q93.1 41.8 92.7 43.7H85.7H54.4Q44.6 43.7 37.2 42.5Q29.7 41.3 24.3 37.8Q18.9 34.4 15.1 27.9Q11.2 21.4 8.6 10.9ZM8.3 -1.5 19.2 -0.8Q19.1 8.5 18.5 17.1Q18 25.8 16.5 33.1Q15.1 40.5 12.5 46.1Q11.5 45.3 9.7 44.2Q7.8 43.2 5.9 42.2Q3.9 41.3 2.5 40.7Q5 35.8 6.2 29.2Q7.4 22.5 7.8 14.7Q8.3 6.8 8.3 -1.5ZM63.9 5.1V16.2H78.6V5.1ZM52.3 -4.9H91.1V26.1H52.3Z","级":"M50.1 -35.1 62.4 -34.6Q61.6 -17 59.6 -1.8Q57.6 13.3 53.5 25.6Q49.4 37.8 42.4 46.7Q41.4 45.8 39.4 44.3Q37.4 42.8 35.2 41.4Q33 39.9 31.4 39.1Q38.4 31.5 42.3 20.3Q46.1 9.1 47.9 -4.9Q49.6 -19 50.1 -35.1ZM40.5 -40H79.3V-28.3H40.5ZM74.4 -15.1H85.6V-4.3H71.3ZM82.3 -15.1H84.6L86.7 -15.5L94.4 -12.5Q91.7 2.1 86.4 13.5Q81.1 25 73.9 33.2Q66.7 41.5 57.9 46.4Q57.1 45 55.5 43.2Q53.9 41.3 52.2 39.7Q50.5 38 49.1 37Q57.6 32.7 64.3 25.7Q71 18.7 75.6 9.1Q80.2 -0.5 82.3 -12.6ZM59.8 -9Q63 0.7 68.3 9.5Q73.6 18.2 81 25Q88.3 31.9 97.3 35.9Q96 37 94.4 38.8Q92.8 40.6 91.4 42.5Q90 44.4 89.2 46Q79.6 41 72 33.2Q64.4 25.5 58.8 15.5Q53.1 5.5 49.2 -6ZM73.5 -40H86.1Q84.7 -34 83.1 -27.5Q81.4 -20.9 79.7 -14.9Q78.1 -8.9 76.6 -4.3H64.4Q65.9 -9.1 67.6 -15.2Q69.3 -21.3 70.9 -27.7Q72.4 -34.2 73.5 -40ZM7.2 22.1Q6.9 20.9 6.3 19Q5.6 17 4.8 14.9Q4 12.8 3.4 11.3Q5.4 10.8 7.2 9.2Q9 7.6 11.4 4.8Q12.7 3.4 15.1 0.4Q17.5 -2.7 20.3 -7Q23.2 -11.4 26.2 -16.4Q29.1 -21.3 31.5 -26.4L41.5 -20.1Q36 -10.2 29 -0.7Q22 8.9 14.8 16.1V16.4Q14.8 16.4 13.7 17Q12.5 17.6 11 18.5Q9.4 19.3 8.3 20.3Q7.2 21.3 7.2 22.1ZM7.2 22.1 6 11.9 10.8 8.1 38.6 0.9Q38.5 3.3 38.7 6.4Q38.8 9.4 39.1 11.4Q29.7 14.1 23.9 15.9Q18 17.6 14.7 18.7Q11.5 19.8 9.8 20.6Q8.2 21.3 7.2 22.1ZM6.6 -2.9Q6.3 -4.1 5.6 -6.2Q4.9 -8.2 4.2 -10.4Q3.4 -12.6 2.7 -14.2Q4.3 -14.6 5.7 -16.1Q7.1 -17.6 8.7 -19.9Q9.5 -21.2 11 -23.8Q12.6 -26.5 14.4 -30.2Q16.3 -33.9 18.1 -38.2Q19.9 -42.5 21.2 -46.7L32.6 -41.3Q30.2 -35.6 27 -29.8Q23.8 -23.9 20.2 -18.6Q16.7 -13.3 13.1 -9V-8.8Q13.1 -8.8 12.1 -8.2Q11.1 -7.5 9.8 -6.6Q8.5 -5.6 7.6 -4.7Q6.6 -3.7 6.6 -2.9ZM6.6 -2.9 6.2 -11.6 11.2 -14.9 27.4 -16.1Q26.9 -13.8 26.6 -10.9Q26.2 -8 26.1 -6.1Q20.7 -5.6 17.3 -5.1Q13.8 -4.6 11.7 -4.3Q9.6 -3.9 8.5 -3.6Q7.3 -3.3 6.6 -2.9ZM4.9 29.8Q9.1 28.5 14.5 26.5Q19.9 24.5 26.1 22.1Q32.2 19.8 38.3 17.4L40.8 28Q32.3 31.8 23.7 35.5Q15 39.2 7.9 42.2Z"}};

// Original glyphs for the special titles, sharing a horizontal baseline.
window.AtlasGradeGlyphs.script={
  "邪":"M-2 -40L38 -42L48 -50L54 -37L44 -36L43 -12L50 -19L55 -6L44 -5L44 32L41 44L27 51L29 46L16 32L29 34L29 10Q20 28 -8 43Q13 19 19 -3L8 0L1 -6L6 -10L9 -29L25 -33L18 -10L29 -11L29 -36L9 -33ZM58 -47L70 -42L81 -43L89 -51L103 -42L95 -35L80 -12Q105 -1 97 22L91 31L78 35L81 31L71 18L83 19Q89 8 74 -10L81 -36L71 -35L71 34L67 43L55 50L57 23L60 -36Z",
  "修":"M12 -49L28 -43L26 -38L19 -21L24 -19L22 39L9 51L11 -9L-3 3Q9 -22 12 -49ZM29 -30L41 -34L40 26L28 38L29 -24ZM53 -49L70 -46L64 -37L77 -38L85 -45L98 -35L90 -31L79 -17Q88 -11 104 -13L94 -6L88 2L69 -9Q60 -2 41 4Q55 -6 61 -15L55 -25L41 -14ZM57 -30L68 -21L76 -31ZM68 0L79 5Q66 14 43 18Q58 11 68 0ZM77 10L89 16Q71 28 42 33Q69 20 77 10ZM85 21L104 27L95 30Q73 48 22 51Q68 39 85 21Z",
  "金":"M38 -50L61 -46L58 -42Q77 -27 104 -26L94 -18L90 -8Q67 -20 54 -37Q33 -16 -4 -7Q23 -24 38 -50ZM19 -14L62 -17L67 -20L76 -11L58 -10L58 -1L75 -2L82 -9L94 4L58 6L58 35L82 34L91 24L105 41L5 45L-6 37L41 35L41 6L11 8L4 0L41 -1L41 -10L25 -8ZM13 10L30 16L33 29L21 33ZM74 8L91 13L62 33Z",
  "帮":"M28 -49L46 -46L42 -41L42 -37L48 -43L54 -32L41 -31L40 -23L48 -29L53 -18L39 -17L37 -9L43 -9L49 -16L54 -4L36 -3Q25 7 -3 9L17 -2L5 -1L0 -8L24 -9L26 -16L10 -15L4 -22L27 -23L27 -31L7 -29L2 -36L28 -37ZM57 -48L71 -43L82 -44L88 -50L102 -41L87 -26Q104 -21 96 -9L84 -3L73 -14L84 -13L81 -20L74 -25L82 -37L69 -36L68 -4L55 3ZM42 1L56 -1L56 11L80 9L87 2L100 12L94 17L94 35L80 44L69 29L79 31L79 16L58 17L57 44L41 51L42 18L23 18L22 36L8 45L8 11L23 13L42 12Z",
  "究":"M33 -51L54 -48L62 -39L80 -40L89 -47L103 -34L82 -22L80 -33L21 -31L15 -15L0 -21L10 -45L18 -38L43 -39ZM31 -30L47 -26Q34 -10 5 -7Q22 -16 31 -30ZM56 -29L82 -22L94 -11L76 -6ZM37 -13L55 -11L52 -2L65 -3L73 -11L87 -1L80 5L76 29L88 29L96 6L98 29L104 37L92 44L67 44L59 37L64 4L50 5Q44 40 -3 50Q25 31 32 6L10 9L1 0L35 -1Z",
  "极":"M17 -49L36 -46L33 -40L33 -26L39 -34L45 -20L33 -19L33 -11L42 -5L39 9L33 0L32 39L16 50L18 9L-4 30Q12 5 14 -18L4 -17L0 -24L18 -25ZM37 -42L76 -43L85 -50L99 -40L92 -36L81 -17L90 -23L101 -13L95 -9L81 18Q91 27 106 31L96 36L91 46L72 28Q57 43 32 50L64 18L58 1Q54 21 34 32Q49 5 47 -35ZM60 -35L59 -19L63 -20L73 7L82 -11L64 -8L76 -36Z"
,
  "地":"M10 -48L29 -42L25 -36L24 -23L32 -32L40 -18L24 -14L23 10L36 6L14 26L0 38L-10 17L-4 19L10 15L10 -11L-1 -8L-8 -17L10 -20ZM33 -35L49 -30L47 -26L46 -10L54 -14L54 -51L72 -44L68 -40L67 -20L79 -26L86 -38L101 -28L96 -23L91 3L85 12L74 15L75 9L69 2L78 2L81 -18L67 -11L66 13L54 26L54 -5L46 -1L46 25Q53 33 85 26L100 5L97 25L102 37L90 41L64 47L70 43Q40 49 34 37L32 28L33 5L27 9L23 1L33 -4Z",
  "上":"M24 -51L57 -44L51 -38L50 -16L73 -20L84 -32L101 -19L88 -14L50 -6L48 28L73 26L85 15L108 31L86 32L100 39Q44 35 6 48L-3 34L4 34L30 30L33 -40Z",
  "最":"M10 -49L28 -44L68 -46L78 -53L92 -43L87 -39L85 -15L72 -10L72 -14L26 -12L12 -8Z M26 -38L26 -31L72 -34L72 -41Z M26 -26L26 -19L72 -21L72 -28ZM-6 -7L82 -11L91 -20L105 -7L55 -4L54 41L40 50L40 31L1 44L-3 31L2 31L11 29L11 -1L2 0Z M25 -2L25 5L40 3L40 -3Z M25 10L25 16L40 14L40 8Z M25 21L25 27L40 24L40 19ZM55 1L82 -2L88 -7L102 3L95 7L83 23L110 33L99 36L94 46L75 32L52 46L66 24L57 10L73 18L80 5L61 8Z",
  "強":"M-3 -44L24 -45L31 -51L43 -42L38 -36L36 -14L22 -10L23 -15L14 -14L11 -2L23 -3L30 -10L43 -1L38 5L35 30L30 41L14 51L16 45L0 31L19 34L23 5L8 7L3 11L-3 4L1 -2L3 -24L15 -21L24 -23L25 -38L5 -35ZM58 -53L77 -47L57 -28L83 -31L78 -43L96 -34L103 -21L91 -14L87 -24L47 -14L40 -25L47 -28ZM41 -14L55 -10L64 -12L64 -20L78 -23L77 -13L87 -14L92 -20L104 -12L99 -6L98 13L84 19L85 13L77 14L76 29L87 28L83 18L100 27L108 43L94 50L90 36L46 48L37 33L44 33L64 31L64 15L55 16L43 21Z M53 -4L53 9L64 8L64 -5Z M77 -6L77 8L87 7L88 -7Z"
};

;
/* share-locale.js */
// Short, fixed-width captions for the exported pixels. Site UI translation
// can't reach a canvas. Keep the underlying grade, metric and slot IDs intact.
(()=>{
  'use strict';
  // Rebuild the captions on a language switch, including before the first
  // page-translation pass that requests a localized grade.
  function create(){
  const site=window.AtlasLocale;
  const languages=['zh-Hans','zh-Hant','en','ja','ko'];
  const column=Math.max(0,languages.indexOf(site?.lang));
  const lang=languages[column];
  const fonts=[
    '"PingFang SC","Microsoft YaHei","Noto Sans CJK SC"',
    '"PingFang TC","Microsoft JhengHei","Noto Sans TC","Noto Sans CJK TC"',
    '"Segoe UI","Helvetica Neue",Arial',
    '"Hiragino Kaku Gothic ProN","Yu Gothic","Meiryo","Noto Sans JP"',
    '"Apple SD Gothic Neo","Malgun Gothic","Noto Sans KR"'
  ];
  const font='"Nunito",'+fonts[column]+',sans-serif';
  // Columns: Simplified, Traditional, English, Japanese, Korean.
  // English counts don't take East Asian counters. The row names give units.
  const captions=new Map();
  function add(rows){
    for(const [source,...values] of rows){
      captions.set(source,column?values[column-1]:source);
    }
  }
  add([
    ['眠岛手记','眠島手記','Sleep Atlas','ねむり島手帖','수면섬 수첩'],
    ['每日','每日','Daily','1日','하루'],
    ['每周','每週','Weekly','1週間','일주일'],
    ['单日','單日','Day','1日','하루'],
    ['一周','一週','Week','1週間','일주일'],
    ['周日','週日','Sunday','日曜日','일요일'],
    ['帮手哨','幫手哨','Helper Whistle','おてつだいホイッスル','도우미 휘슬'],
    ['总能量','總能量','Total Strength','総エナジー','총 에너지'],
    ['技能发动次数','技能發動次數','Skill triggers','スキル発動数','스킬 발동 횟수'],
    ['技能发动数','技能發動數','Skill triggers','スキル発動','스킬 발동'],
    ['树果能量','樹果能量','Berry Strength','きのみエナジー','나무열매 에너지'],
    ['食材能量','食材能量','Ingredient Strength','食材エナジー','식재료 에너지'],
    ['技能能量','技能能量','Skill Strength','スキルエナジー','스킬 에너지'],
    ['树果数量','樹果數量','Berry count','きのみの数','나무열매 수'],
    ['食材数量','食材數量','Ingredient count','食材数','식재료 수'],
    ['技能发动率','技能發動率','Trigger rate','スキル確率','스킬 발동률'],
    ['食材发现率','食材發現率','Ingredient rate','食材確率','식재료 발견률'],
    ['帮忙次数','幫忙次數','Helps','おてつだい数','도움 횟수'],
    ['携带上限','持有上限','Inventory','所持上限','소지 한도'],
    ['单次树果数','單次樹果數','Berries per help','きのみの数／回','도움당 열매 수'],
    ['同种档位','同種檔位','Tier','同種の段階','동종 등급'],
    ['同种排名','同種排名','Rank','同種順位','동종 순위'],
    ['全体并列','全體並列','All tied','全員同順位','전원 공동 순위'],
    ['前','前','Top ','上位','상위 '],
    ['颗','顆','','個','개'],['份','份','','個','개'],['次','次','','回','회'],['餐','餐','','食','끼'],
    ['树果型','樹果型','Berries','きのみ型','나무열매형'],
    ['食材型','食材型','Ingredients','食材型','식재료형'],
    ['功能型','功能型','Support','サポート型','지원형'],
    ['能量型','能量型','Strength','エナジー型','에너지형'],
    ['性格','性格','Nature','せいかく','성격'],
    ['未指定','未指定','Not set','未選択','미지정'],
    ['无修正','無修正','Neutral','補正なし','보정 없음'],
    ['能力无加减','能力無加減','No nature modifiers','能力補正なし','능력 변화 없음'],
    ['帮忙速度','幫忙速度','Helping speed','おてつだい速度','도움 속도'],
    ['活力回复','活力回復','Energy recovery','げんき回復量','기력 회복량'],
    ['经验获取','經驗獲得','EXP gains','EXP獲得量','EXP 획득량'],
    ['副技能','副技能','Sub Skills','サブスキル','서브 스킬'],
    ['主技能','主技能','Main Skill','メインスキル','메인 스킬'],
    ['能力加成','能力加成','Bonuses','能力補正','능력 보너스'],
    ['全天满包对比','全天滿包比較','Full inventory','常時満杯の比較','종일 가득 참'],
    ['全天满包','全天滿包','Full inventory','常時満杯','종일 가득 참'],
    ['发动数按无限持有','發動數按無限持有','Triggers assume unlimited inventory','発動数は所持数無制限で試算','발동 횟수는 소지 한도 없이 계산'],
    ['帮手哨不发动技能','幫手哨不發動技能','No skill triggers with a whistle','ホイッスルではスキル発動なし','휘슬 사용 시 스킬 미발동'],
    ['发动数按无限持有，未计入满包能量','發動數按無限持有，未計入滿包能量','Unlimited inventory · triggers excluded','発動数は所持数無制限で別計算','발동 횟수는 소지 한도 없이 별도 계산'],
    ['金帮','金幫','HB','おてボ','도움 보너스'],
    ['正常收取能量','正常收取能量','Usual Strength','通常エナジー','일반 에너지'],
    ['满包能量变化','滿包能量變化','Strength change','満杯時の増減','에너지 증감'],
    ['多收树果','多收樹果','Extra berries','きのみ増加数','추가 나무열매'],
    ['少收食材','少收食材','Lost ingredients','食材減少数','감소한 식재료'],
    ['每次帮忙','每次幫忙','Berries per help','きのみの数／回','도움당 열매 수'],
    ['每颗能量','每顆能量','Per berry','きのみ単価','열매당 에너지'],
    ['正常收取树果','正常收取樹果','Usual berries','通常きのみ数','일반 나무열매'],
    ['采集树果','採集樹果','Berries','きのみ','나무열매'],
    ['采集食材','採集食材','Ingredients','食材','식재료'],
    ['试算','試算','Est.','試算','예상'],
    ['待补全个体信息','待補齊個體資訊','Complete the Pokémon details','ポケモンの情報を入力してください','포켓몬 정보를 입력하세요'],
    ['请先选择副技能','請先選擇副技能','Choose Sub Skills first','先にサブスキルを選択してください','서브 스킬을 먼저 선택하세요'],
    ['请选完整三个食材槽','請選好三個食材欄位','Choose all three ingredient slots','食材を3枠とも選択してください','식재료 3칸을 모두 선택하세요'],
    ['待填写','待填寫','Incomplete','未入力','입력 필요'],
    ['不合格','不合格','Below target','基準未満','기준 미달'],
    ['和解','和解','Usable','妥協ライン','타협 가능'],
    ['毕业','畢業','Graduate','卒業','졸업'],
    ['大毕业','大畢業','Elite','大卒業','우수 졸업'],
    ['超级毕业','超級畢業','Legendary','超卒業','최우수 졸업'],
    ['邪修','邪修','Renegade','邪道','사도'],
    ['究极邪修','究極邪修','Apex Renegade','究極の邪道','궁극의 사도'],
    ['地上最強','地上最強','World’s Strongest','地上最強','지상 최강'],
    ['极致完美闪 G 金帮超级毕业','極致完美閃 G 金幫超級畢業','Perfect G · HB Legendary','極上G・おてボ超卒業','완벽 G · 도움 최우수 졸업'],
    ['aax打工','AAX 打工','AAX Stand-in','AAX つなぎ','AAX 임시 요원']
  ]);
  add([
    ['队伍分析','隊伍分析','Team report','チーム分析','팀 분석'],
    ['队伍','隊伍','Team','チーム','팀'],['我的队伍','我的隊伍','My team','マイチーム','내 팀'],
    ['示例队伍','範例隊伍','Sample team','サンプルチーム','예시 팀'],
    ['上场伙伴','上場夥伴','Active helpers','参加メンバー','참여 도우미'],
    ['预计能量','預計能量','Projected Strength','予想エナジー','예상 에너지'],
    ['树果','樹果','Berries','きのみ','나무열매'],['食材','食材','Ingredients','食材','식재료'],
    ['料理','料理','Meals','料理','요리'],['技能','技能','Skills','スキル','스킬'],
    ['全能','全能','All-rounder','オール','올라운드'],
    ['成员贡献','成員貢獻','Contributions','メンバー別の内訳','멤버별 기여도'],
    ['树果 / 颗','樹果 / 顆','Berries','きのみ','나무열매'],
    ['食材 / 份','食材 / 份','Ingredients','食材','식재료'],
    ['技能 / 次','技能 / 次','Triggers','発動数','발동 횟수'],
    ['能量贡献','能量貢獻','Strength','エナジー','에너지'],
    ['还没有上场的伙伴','還沒有上場的夥伴','No active helpers','参加メンバーなし','참여 중인 도우미 없음'],
    ['满包','滿包','Full','満杯','가득 참'],['无限','無限','No cap','無制限','무제한'],
    ['食材产出','食材產出','Ingredients','食材の内訳','식재료 생산량'],
    ['含技能获取','含技能獲得','Includes skills','スキル分を含む','스킬 획득분 포함'],
    ['种','種','types','種類','종류'],
    ['该时段无食材产出','該時段無食材產出','No ingredients this period','この時間帯の食材なし','이 시간대에 얻은 식재료 없음'],
    ['当前时段  ·  帮忙 3 小时  ·  不发动技能，忽略背包上限','目前時段  ·  幫忙 3 小時  ·  不發動技能，忽略持有上限','Current shift  ·  3 hours of help  ·  No skill triggers or inventory limit','現在の編成  ·  3時間分のおてつだい  ·  スキル発動なし、所持数無制限','현재 시간대  ·  3시간의 도움  ·  스킬 미발동, 소지 한도 무시'],
    ['按排程日均料理，依原料贡献分摊','依排程每日平均料理，按食材貢獻分配','Daily average meals, split by ingredient contribution','予定料理の日平均を食材の貢献度で配分','일평균 예정 요리를 식재료 기여도에 따라 배분'],
    ['按料理排程计算，依原料贡献分摊','依料理排程計算，按食材貢獻分配','Scheduled meals, split by ingredient contribution','予定料理を食材の貢献度で配分','예정 요리를 식재료 기여도에 따라 배분'],
    ['按食材原料计算能量','按食材原料計算能量','Based on raw ingredient Strength','食材の基礎エナジーで計算','식재료의 기본 에너지로 계산'],
    ['个上场时段','個上場時段','shifts','つの時間帯','개 시간대'],
    ['未分摊','未分配','Unassigned','未配分','미배분'],
    ['分析','分析','Report','分析','분석'],
    ['不发动技能','不發動技能','No skill triggers','スキル発動なし','스킬 미발동'],
    ['分享队伍分析','分享隊伍分析','Share team','チームを共有','팀 공유'],
    ['分享个体评价','分享個體評價','Share rating','評価を共有','평가 공유'],
    ['正在绘制队伍图…','正在繪製隊伍圖…','Drawing team report…','チーム画像を作成中…','팀 이미지 만드는 중…'],
    ['正在绘制评价图…','正在繪製評價圖…','Drawing rating…','評価画像を作成中…','평가 이미지 만드는 중…'],
    ['手机可长按图片保存','手機可長按圖片儲存','Touch and hold the image to save','スマホでは画像を長押しして保存','이미지를 길게 눌러 저장하세요'],
    ['头像未能加载','頭像載入失敗','Could not load the portrait','アイコンを読み込めません','초상화를 불러오지 못했습니다'],
    ['食材图标未能加载','食材圖示載入失敗','Could not load an ingredient icon','食材アイコンを読み込めません','식재료 아이콘을 불러오지 못했습니다'],
    ['图片生成失败','圖片產生失敗','Could not create the image','画像を作成できません','이미지를 만들지 못했습니다'],
    ['请检查网络后重试，当前设置已保留。','請檢查網路後再試，已保留目前設定。','Check your connection and try again. Your settings have been kept.','設定はそのままです。通信環境を確認して再試行してください。','설정은 유지됩니다. 연결을 확인한 후 다시 시도하세요.'],
    ['当前设置已保留，请重试。','已保留目前設定，請再試。','Your settings have been kept. Please retry.','設定はそのままです。再試行してください。','설정은 유지됩니다. 다시 시도하세요.'],
    ['此设备无法直接分享，请先下载图片。','此裝置無法直接分享，請先下載圖片。','Sharing unavailable. Download the image first.','直接共有できないため画像を保存してください。','바로 공유할 수 없습니다. 먼저 이미지를 저장하세요.'],
    ['不显示','不顯示','Hide','非表示','숨김'],
    ['分享图的岛屿条件','分享圖的島嶼條件','Area settings for this image','シェア画像のフィールド条件','공유 이미지의 필드 조건'],
    ['喜好岛 · +95%','喜好島 · +95%','Favorite · +95%','好み一致 · +95%','선호 필드 · +95%'],
    ['沿用评级页','沿用評級頁','As rated','評価と同じ','평가와 동일'],
    ['本系喜好岛','本系喜好島','Matching area','好み一致のフィールド','선호 필드'],
    ['自定岛屿','自訂島嶼','Custom area','カスタムフィールド','사용자 설정 필드'],
    ['喜好树果','喜好樹果','Favorite berry','好みのきのみ','선호 나무열매'],
    ['非喜好树果','非喜好樹果','Non-favorite berry','好み以外のきのみ','비선호 나무열매'],
    ['新年 · 技能 ×1.25 / Lv.+1','新年 · 技能 ×1.25 / Lv.+1','New Year · Skill ×1.25 / Lv.+1','新年 · スキル ×1.25 / Lv.+1','새해 · 스킬 ×1.25 / Lv.+1'],
    ['新年 · 料理 ×1.25','新年 · 料理 ×1.25','New Year · Dishes ×1.25','新年 · 料理 ×1.25','새해 · 요리 ×1.25'],
    ['好露营','好露營','Good Camp','いいキャンプ','좋은 캠프'],
    ['满包预览','滿包預覽','Full bag','満杯で試算','가득 참'],
    ['仅在分享图中预览全天满包','僅在分享圖中預覽全天滿包','Preview full inventory all day on this card only','この画像だけ常時満杯で試算','이 이미지에서만 종일 가득 찬 상태로 계산'],
    ['关闭分享图','關閉分享圖','Close preview','プレビューを閉じる','미리보기 닫기'],
    ['首栏数据','首欄資料','Main','メイン','주요 수치'],
    ['分享图第一项排名','分享圖第一項排名','First rank on card','1つ目の順位','첫 번째 순위'],
    ['分享图第二项排名','分享圖第二項排名','Second rank on card','2つ目の順位','두 번째 순위'],
    ['卡片主题','卡片主題','Card theme','カードのテーマ','카드 테마'],
    ['星月夜','星月夜','Starlight','星月夜','별밤'],['晨曦','晨曦','Dawn','夜明け','새벽'],
    ['重新生成','重新產生','Retry','再作成','다시 만들기'],
    ['下载超清 PNG','下載超清 PNG','Download HD PNG','高画質PNGを保存','고화질 PNG 저장'],
    ['分享','分享','Share','共有','공유']
  ]);
  add([
    ['龙系','龍系','Dragon','ドラゴン','드래곤'],['钢系','鋼系','Steel','はがね','강철'],
    ['毒系','毒系','Poison','どく','독'],['冰系','冰系','Ice','こおり','얼음'],
    ['水系','水系','Water','みず','물'],['恶系','惡系','Dark','あく','악'],
    ['草系','草系','Grass','くさ','풀'],['岩石系','岩石系','Rock','いわ','바위'],
    ['地面系','地面系','Ground','じめん','땅'],['一般系','一般系','Normal','ノーマル','노말'],
    ['格斗系','格鬥系','Fighting','かくとう','격투'],['火系','火系','Fire','ほのお','불꽃'],
    ['幽灵系','幽靈系','Ghost','ゴースト','고스트'],['超能力系','超能力系','Psychic','エスパー','에스퍼'],
    ['妖精系','妖精系','Fairy','フェアリー','페어리'],['电系','電系','Electric','でんき','전기'],
    ['飞行系','飛行系','Flying','ひこう','비행'],['虫系','蟲系','Bug','むし','벌레'],
    ['怕寂寞','怕寂寞','Lonely','さみしがり','외로움'],['固执','固執','Adamant','いじっぱり','고집'],
    ['顽皮','頑皮','Naughty','やんちゃ','개구쟁이'],['勇敢','勇敢','Brave','ゆうかん','용감'],
    ['大胆','大膽','Bold','ずぶとい','대담'],['淘气','淘氣','Impish','わんぱく','장난꾸러기'],
    ['乐天','樂天','Lax','のうてんき','촐랑'],['悠闲','悠閒','Relaxed','のんき','무사태평'],
    ['内敛','內斂','Modest','ひかえめ','조심'],['慢吞吞','慢吞吞','Mild','おっとり','의젓'],
    ['马虎','馬虎','Rash','うっかりや','덜렁'],['冷静','冷靜','Quiet','れいせい','냉정'],
    ['温和','溫和','Calm','おだやか','차분'],['温顺','溫順','Gentle','おとなしい','얌전'],
    ['慎重','慎重','Careful','しんちょう','신중'],['自大','自大','Sassy','なまいき','건방'],
    ['胆小','膽小','Timid','おくびょう','겁쟁이'],['急躁','急躁','Hasty','せっかち','성급'],
    ['爽朗','爽朗','Jolly','ようき','명랑'],['天真','天真','Naive','むじゃき','천진난만'],
    ['勤奋','勤奮','Hardy','がんばりや','노력'],['坦率','坦率','Docile','すなお','온순'],
    ['害羞','害羞','Bashful','てれや','수줍음'],['浮躁','浮躁','Quirky','きまぐれ','변덕'],
    ['认真','認真','Serious','まじめ','성실']
  ]);
  add([
    ['能量填充S(X)', '能量填充S(X)', 'Charge Strength S (X)', 'エナジーチャージS(X)', '에너지 차지S(X)'],
    ['能量填充S(X~Y)', '能量填充S(X~Y)', 'Charge Strength S (X~Y)', 'エナジーチャージS(X~Y)', '에너지 차지S(X~Y)'],
    ['能量填充M', '能量填充M', 'Charge Strength M', 'エナジーチャージM', '에너지 차지M'],
    ['梦之碎片获取S(X)', '夢之碎片獲取S(X)', 'Dream Shard Magnet S (X)', 'ゆめのかけらゲットS(X)', '꿈의조각 획득S(X)'],
    ['梦之碎片获取S(X~Y)', '夢之碎片獲取S(X~Y)', 'Dream Shard Magnet S (X~Y)', 'ゆめのかけらゲットS(X~Y)', '꿈의조각 획득S(X~Y)'],
    ['梦魇（能量填充M）', '夢魘（能量填充M）', 'Bad Dreams (Charge Strength M)', 'ナイトメア（エナジーチャージM）', '나이트메어(에너지 차지M)'],
    ['波导弹（梦之碎片获取S）', '波導彈（夢之碎片獲取S）', 'Aura Sphere (Dream Shard Magnet S)', 'はどうだん（ゆめのかけらゲットS）', '파동탄(꿈의조각 획득S)'],
    ['精神击破（树果领域）', '精神擊破（樹果領域）', 'Psystrike (Berry Zone)', 'サイコブレイク（きのみゾーン）', '사이코브레이크(나무열매존)'],
    ['蓄力（能量填充S）', '蓄力（能量填充S）', 'Stockpile (Charge Strength S)', 'たくわえる（エナジーチャージS）', '비축하기(에너지 차지S)'],
    ['活力填充S', '活力填充S', 'Charge Energy S', 'げんきチャージS', '기력 차지S'],
    ['活力疗愈S', '活力療癒S', 'Energizing Cheer S', 'げんきエールS', '기력 응원S'],
    ['活力全体疗愈S', '活力全體療癒S', 'Energy for Everyone S', 'げんきオールS', '기력 올S'],
    ['树果汁（活力全体疗愈S）', '樹果汁（活力全體療癒S）', 'Berry Juice (Energy for Everyone S)', 'きのみジュース（げんきオールS）', '나무열매주스(기력 올S)'],
    ['月光（活力填充S）', '月光（活力填充S）', 'Moonlight (Charge Energy S)', 'つきのひかり（げんきチャージS）', '달빛(기력 차지S)'],
    ['治愈波动（活力疗愈S）', '治癒波動（活力療癒S）', 'Heal Pulse (Energizing Cheer S)', 'いやしのはどう（げんきエールS）', '치유파동(기력 응원S)'],
    ['蹭蹭脸颊（活力疗愈S）', '蹭蹭臉頰（活力療癒S）', 'Nuzzle (Energizing Cheer S)', 'ほっぺすりすり（げんきエールS）', '볼부비부비(기력 응원S)'],
    ['帮手照应S', '幫手照應S', 'Skillful Help S', 'おてつだいカバーS', '도우미 커버S'],
    ['帮手支援S', '幫手支援S', 'Extra Helpful S', 'おてつだいサポートS', '도우미 서포트S'],
    ['帮手加速（属性）', '幫手加速（屬性）', 'Helper Boost (Type)', 'おてつだいブースト（タイプ）', '도우미 부스트(타입)'],
    ['树果遽增', '樹果遽增', 'Berry Burst', 'きのみバースト', '나무열매 버스트'],
    ['画皮（树果遽增）', '畫皮（樹果遽增）', 'Disguise (Berry Burst)', 'ばけのかわ（きのみバースト）', '탈(나무열매 버스트)'],
    ['新月祈祷（活力全体疗愈S）', '新月祈禱（活力全體療癒S）', 'Lunar Blessing (Energy for Everyone S)', 'みかづきのいのり（げんきオールS）', '초승달의기도(기력 올S)'],
    ['流星群（树果遽增）', '流星群（樹果遽增）', 'Draco Meteor (Berry Burst)', 'りゅうせいぐん（きのみバースト）', '용성군(나무열매 버스트)'],
    ['食材获取S', '食材獲取S', 'Ingredient Magnet S', '食材ゲットS', '식재료 획득S'],
    ['礼物（食材获取S）', '禮物（食材獲取S）', 'Present (Ingredient Magnet S)', 'プレゼント（食材ゲットS）', '프레젠트(식재료 획득S)'],
    ['料理强化S', '料理強化S', 'Cooking Power-Up S', '料理パワーアップS', '요리 파워 업S'],
    ['料理成功S', '料理成功S', 'Tasty Chance S', '料理チャンスS', '요리 찬스S'],
    ['健美（料理辅助S）', '健美（料理輔助S）', 'Bulk Up (Cooking Assist S)', 'ビルドアップ（料理アシストS）', '벌크업(요리 어시스트S)'],
    ['魔法火焰（料理跃进S）', '魔法火焰（料理躍進S）', 'Mystical Fire (Cooking Advance S)', 'マジカルフレイム（料理アドバンスS）', '매지컬플레임(요리 어드밴스S)'],
    ['食材精选S', '食材精選S', 'Ingredient Draw S', '食材セレクトS', '식재료 셀렉트S'],
    ['正电（食材获取S）', '正電（食材獲取S）', 'Plus (Ingredient Magnet S)', 'プラス（食材ゲットS）', '플러스(식재료 획득S)'],
    ['负电（料理强化S）', '負電（料理強化S）', 'Minus (Cooking Power-Up S)', 'マイナス（料理パワーアップS）', '마이너스(요리 파워 업S)'],
    ['超幸运（食材精选S）', '超幸運（食材精選S）', 'Super Luck (Ingredient Draw S)', 'きょううん（食材セレクトS）', '대운(식재료 셀렉트S)'],
    ['怪力钳（食材精选S）', '怪力鉗（食材精選S）', 'Hyper Cutter (Ingredient Draw S)', 'かいりきバサミ（食材セレクトS）', '괴력집게(식재료 셀렉트S)'],
    ['模仿（技能复制）', '模仿（技能複製）', 'Mimic (Skill Copy)', 'ものまね（スキルコピー）', '흉내내기(스킬 복사)'],
    ['变身（技能复制）', '變身（技能複製）', 'Transform (Skill Copy)', 'へんしん（スキルコピー）', '변신(스킬 복사)'],
    ['挥指', '揮指', 'Metronome', 'ゆびをふる', '손가락흔들기'],
    ['十项全能', '十項全能', 'Versatile', 'オールマイティー', '올마이티'],
  ]);
  // Soft wraps keep S/M/L with their modifier; they are never shown in UI text.
  const skills=[
    ['未选择','未選擇','Not set','未選択','미선택'],
    ['树果数量S','樹果數量S','Berry|Finding S','きのみの数S','나무열매|수S'],
    ['帮手奖励','幫手獎勵','Helping|Bonus','おてつだい|ボーナス','도우미|보너스'],
    ['帮忙速度M','幫忙速度M','Helping|Speed M','おてつだい|スピードM','도우미|스피드M'],
    ['食材概率提升M','食材機率|提升M','Ingredient|Finder M','食材確率|アップM','식재료 확률|업M'],
    ['持有上限提升L','持有上限|提升L','Inventory|Up L','最大所持数|アップL','최대 소지 수|업L'],
    ['技能概率提升M','技能機率|提升M','Skill|Trigger M','スキル確率|アップM','스킬 확률|업M'],
    ['技能等级提升M','技能等級|提升M','Skill Level|Up M','スキルレベル|アップM','스킬 레벨|업M'],
    ['研究经验值奖励','研究EXP|獎勵','Research|EXP Bonus','リサーチEXP|ボーナス','리서치 EXP|보너스'],
    ['睡眠经验值奖励','睡眠EXP|獎勵','Sleep|EXP Bonus','睡眠EXP|ボーナス','수면 EXP|보너스'],
    ['活力回复奖励','活力回復|獎勵','Energy Rec.|Bonus','げんき回復|ボーナス','기력 회복|보너스'],
    ['梦之碎片奖励','夢之碎片|獎勵','Dream Shard|Bonus','ゆめのかけら|ボーナス','꿈의조각|보너스']
  ];
  const wraps=new Map();
  for(const [source,...values] of skills){
    const suffix=source.endsWith('L')?['S','M','L']:source.endsWith('M')?['S','M']:[''];
    for(const size of suffix){
      const replace=s=>size?s.slice(0,-1)+size:s;
      const key=replace(source);
      const value=column?replace(values[column-1]):key;
      wraps.set(key,value.includes('|')?value.split('|'):column===0&&key.length>5?[key.slice(0,4),key.slice(4)]:[value]);
      captions.set(key,value.replace('|',lang==='en'||lang==='ko'?' ':''));
    }
  }
  for(const grade of ['不合格','和解','毕业','大毕业','超级毕业','邪修']){
    const sep=lang==='en'||lang==='ko'?' ':'';
    captions.set('金帮'+grade,captions.get('金帮')+sep+captions.get(grade));
  }
  const t=source=>captions.get(source)??source;
  function name(p){
    if(!column)return p.name;
    if(column===1)return p.traditional||site?.t?.(p.name)||p.name;
    if(column===2)return p.english||site?.t?.(p.name)||p.name;
    const local=site?.t?.(p.name);
    return local&&local!==p.name?local:p.english||p.name;
  }
  function teamName(team){
    const source=team.name;
    if(!column)return source;
    // Only translate templates we can recognize. A custom team name and the
    // nickname inside a generated team name belong to the player.
    const s=source.replace(/(?: 副本)+$/,'');
    const copies=(source.length-s.length)/3;
    const suffix=['',' 副本',' · Copy','・コピー',' 사본'][column].repeat(copies);
    if(s==='示例队伍'||s==='我的队伍')return t(s)+suffix;
    if(/^队伍 \d+$/.test(s))return s.replace('队伍',t('队伍'))+suffix;
    if(s.endsWith(' 的队伍')){
      const owner=team.members?.find(h=>s===h.name+' 的队伍');
      if(owner){
        const p=window.AtlasDex?.find(p=>p.id===owner.id&&p.name===owner.name);
        return (p?name(p):owner.name)+['',' 的隊伍','’s team','のチーム',' 팀'][column]+suffix;
      }
    }
    return source;
  }
  function summary(r){
    if(!column||!r.skillName)return r.skillSummary;
    const skill=t(r.skillName);
    if(r.skillSummary.startsWith('十项全能 Lv.'))return t('十项全能')+' Lv.'+r.skillLevel+' · '+skill+' Lv.'+r.effectLevel;
    return skill+' · Lv.'+r.skillLevel;
  }
  function dialog(root){
    root.setAttribute('data-no-translate','');
    const node=id=>root.querySelector('#ga-'+id);
    const labels={match:'喜好岛 · +95%',editor:'沿用评级页',bag:'满包预览','primary-label':'首栏数据','primary-total':'总能量','primary-skills':'技能发动次数',
      retry:'重新生成',save:'下载超清 PNG',send:'分享'};
    for(const [id,label] of Object.entries(labels)){
      const button=node(id);
      if(!button)continue;
      if(button.querySelector('svg'))button.lastChild.textContent=t(label);
      else button.textContent=t(label);
    }
    ['星月夜','晨曦'].forEach((label,i)=>node('styles').children[i].textContent=t(label));
    const names={field:'分享图的岛屿条件',bag:'仅在分享图中预览全天满包',close:'关闭分享图','rank-1':'分享图第一项排名','rank-2':'分享图第二项排名',styles:'卡片主题'};
    for(const [id,label] of Object.entries(names))node(id).setAttribute('aria-label',t(label));
  }
  return {lang,font,t,name,teamName,summary,dialog,lines:s=>wraps.get(s)||[t(s)]};
  }
  let current=create();
  function local(){
    if(window.AtlasLocale?.lang&&current.lang!==window.AtlasLocale.lang)current=create();
    return current;
  }
  window.AtlasShareLocale={
    get lang(){return local().lang},
    get font(){return local().font},
    t:s=>local().t(s),name:p=>local().name(p),teamName:t=>local().teamName(t),
    summary:r=>local().summary(r),dialog:root=>local().dialog(root),lines:s=>local().lines(s)
  };
})();

;
/* grade-effects.js */
(()=>{
'use strict';
// Defer vector construction until a matching grade is displayed.
const labels=['大毕业','金帮大毕业','超级毕业','金帮超级毕业','邪修','金帮邪修','究极邪修','地上最強'];
let paths;
function outlines(){
 return paths ||= Object.fromEntries(Object.entries(window.AtlasGradeGlyphs).map(([k,v])=>[k,Object.fromEntries(Object.entries(v).map(([c,d])=>[c,new Path2D(d)]))]));
}
const palettes=[
 {light:'#edffff',mid:'#6287c9',dark:'#234675',ink:'#172459',glow:'#97c9ff',pale:'#ebfcff',hot:'#97d8ff',shade:'#aebffd'},
 {light:'#ffe3b7',mid:'#d86368',dark:'#86324f',ink:'#391d3a',glow:'#ffa585',pale:'#fff7c9',hot:'#ffccaa',shade:'#ff9a97'},
 {light:'#c1ffff',mid:'#8073fa',dark:'#392398',ink:'#140f4b',glow:'#6ef6ff',pale:'#c2ffff',hot:'#d0deff',shade:'#faaaff'},
 {light:'#fff69b',mid:'#e47714',dark:'#8b330b',ink:'#3c1736',glow:'#ffba23',pale:'#fffbd7',hot:'#ffe275',shade:'#ffb02a'}
];
function metrics(n,i,small){
 const step=i===7?123:i>=4?112:small?103:[105,105,105,106][i];
 const L=(n-1)*step+100;
 const left=i===7?19:i>=4?15:(small?[0,0,66,62]:[0,0,92,79])[i];
 const right=i<2?(small?64:73):left;
 return {step,L,left,span:L+left+right};
}
function paint(g,label,i,x,y,w,h,phase=-1,small=false){
 const silver=i===0,rose=i===1,ice=i===2,royal=i===3,superior=i>=2;
 const {step,L,left,span}=metrics(label.length,i,small),mid=L*.5;
 const s=Math.min(h/100,w/span),p=palettes[i],glint=phase>=0&&phase<1;
 g.save();g.translate(x+left*s,y);g.scale(s,s);g.lineJoin='round';g.lineCap='round';
 const path=d=>typeof d==='string'?new Path2D(d):d;
 const line=(d,c,t=1)=>{g.strokeStyle=c;g.lineWidth=t;g.stroke(path(d))};
 const fill=(d,c)=>{g.fillStyle=c;g.fill(path(d))};
 const linear=(x0,y0,x1,y1,points)=>{
   const a=g.createLinearGradient(x0,y0,x1,y1);
   points.forEach(([v,c])=>a.addColorStop(v,c));return a
 };
 const vertical=points=>linear(0,-46,0,46,points);
 function dot(a,b,r,color){g.beginPath();g.arc(a,b,r,0,7);g.fillStyle=color;g.fill()}
 function halo(a,b,r,color){
   const q=g.createRadialGradient(a,b,0,a,b,r);
   q.addColorStop(0,color+'e9');q.addColorStop(.28,color+'6e');q.addColorStop(1,color+'00');
   g.fillStyle=q;g.fillRect(a-r,b-r,r*2,r*2)
 }
 function shine(a,b,r,c=p.light,ratio=.71){
   if(glint)r*=1+.42*Math.sin(phase*6.28+a*.08);
   g.save();g.translate(a,b);g.scale(r*ratio/10,r/10);
   halo(0,0,18,c);
   fill('M0 -12 Q1 -1 12 0 Q1 .8 0 12 Q-1 1 -12 0 Q-1 -1 0 -12','#fffff9');
   g.restore()
 }
 function gem(a,b,r,colors=[p.light,p.glow,p.mid],rim=''){
   g.save();g.translate(a,b);g.scale(r/10,r/10);
   const d='M0 -12 9 0 0 12 -9 0Z';
   if(rim)line(d,rim,3);
   fill(d,colors[1]);fill('M0 -12L-9 0H0Z','#fffffa');fill('M0 -12L9 0H0Z',colors[0]);
   fill('M-9 0L0 12V0Z',colors[2]);fill('M0 -6L4 0 0 5 -4 0Z',colors[0]);g.restore()
 }
 function reflect(f){
   for(const sign of [1,-1]){g.save();g.translate(sign===1?0:L,0);g.scale(sign,1);f();g.restore()}
 }
 const ruby=['#ffb088','#ed4967','#921d43'],aqua=['#d8ffff','#47d5ff','#7853e9'];
 const glyphs=outlines();
 const word=new Path2D();
 const font=i>=4?'script':small?'micro':royal?'serif':'sans';
 [...label].forEach((ch,k)=>{
   word.addPath(glyphs[font][ch],new DOMMatrix([1,0,i>=4?-.095:0,1,k*step,0]));
 });
 function contour(c,t,dy=0){g.save();g.translate(0,dy);line(word,c,t);g.restore()}
 function sweep(){
  if(glint){
   const q=(L+250)*phase-125;
   g.fillStyle=linear(q-74,-32,q+46,32,[[0,'#ffffff00'],[.38,'#ffffff36'],[.54,'#fffffffc'],[.77,'#ffffff44'],[1,'#ffffff00']]);
   g.fillRect(-20,-55,L+50,110)
  }
 }
 // 地上最強: platinum faces, gold bevels and a hot reflection in the
 // downstrokes. All facets, glints and the moving sheen stay inside the text.
 if(i===7){
   const ink='#0d0820',gilt=vertical([[0,'#ffebe1'],[.18,'#fffbc7'],[.37,'#fbab3d'],[.53,'#fff6be'],[.76,'#af4415'],[1,'#ffe784']]);
   g.lineJoin='miter';g.miterLimit=2.35;
   contour(ink,small?10:10,4.5);
   contour(ink,small?7:6);
   contour(small?'#ca5508':gilt,small?5:7.1,3);
   contour('#411432',small?3:5,1.7);
   if(!small)contour('#ffe393',2.25);
   fill(word,vertical(small?
     [[0,'#fffdb6'],[.34,'#ffffff'],[.5,'#fff5c1'],[.65,'#ffaf3d'],[1,'#ffec66']]:
     [[0,'#ffda76'],[.17,'#ffffff'],[.31,'#fff9d9'],[.5,'#ffda78'],[.65,'#ff9d17'],[.87,'#fff076'],[1,'#fff8d1']]));
   g.save();g.clip(word);
   if(!small){
     const plane='M-18 26Q195 -21 483 -10V-1Q200 -10 -18 39Z';
     fill(plane,linear(0,0,L,0,[[0,'#d76204'],[.14,'#86275b'],[.25,'#693695'],[.38,'#fa502b'],[.51,'#ff9f32'],[.6,'#c5231a'],[.73,'#662279'],[.85,'#ec2903'],[1,'#ba2332']]));
     line(plane,'#fffccb',1.5);
     // Polished cuts follow the main verticals and the raised ends of the strokes.
     const cuts=[
       ['M10 -49L20 -33L14 18L4 33L-12 15L11 15ZM55 -52L62 -28L54 32ZM31 -11L44 30L61 37L32 44Z',
        'M-5 17L14 15L35 6L13 22ZM46 -10L90 -36L53 -9ZM50 35L91 26L104 9L92 32Z'],
       ['M22 -52L43 -29L34 32L28 36ZM35 32L85 16L62 34L2 48L-10 29Z',
        'M37 -44L59 -42L49 -38L39 31ZM50 -14L84 -32L77 -17ZM-12 35L73 26L85 15L83 30L5 39Z'],
       ['M10 -51L20 -38L12 -6ZM41 -6L49 10L39 56ZM-6 31L47 23L17 36ZM57 10L78 19L111 32L92 38Z',
        'M27 -44L81 -49L72 -40ZM-8 -6L99 -14L79 -6ZM55 46L91 -5L82 18Z'],
       ['M-5 0L8 0L33 -7L27 5L20 36L11 49ZM41 -16L53 -4L43 27ZM64 -22L72 -12L63 37ZM35 32L95 27L60 40Z',
        'M-4 -44L32 -50L22 -39ZM45 -26L75 -48L56 -26ZM74 31L99 29L101 43ZM28 1L37 -4L26 36Z']
     ];
     cuts.forEach(([shadow,light],k)=>{
       g.save();g.translate(k*step,0);g.transform(1,0,-.095,1,0,0);
       fill(shadow,'#88333d8a');fill(light,'#fffdf6cb');g.restore()
     });
     for(let x=-35;x<L;x+=132){
       fill('M'+x+' 54l76 -111h18l-84 111Z','#ffffff42');
       fill('M'+(x+24)+' 54l82 -112 -32 51Z','#fffaff77')
     }
     shine(19,-20,14,'#fff7a1');shine(160,31,18,'#ffef6b');
     shine(305,-39,15,'#ffffc5');shine(414,13,14,'#ffc178')
   }
   sweep();g.restore();g.restore();return
 }
 // Only the glyphs carry the colour. Keep the inner facets and the moving
 // highlight clipped to the ink, including the tapered stroke endings.
 if(i>=4){
   const plain=i===4,ultimate=i===6;
   const ink='#10070a';
   const metal=!small&&linear(0,-48,L,48,[[0,'#ffb944'],[.18,'#ffec98'],[.37,'#ad5620'],[.55,'#fff5bf'],[.7,'#ffb03b'],[.9,'#ce7431'],[1,'#ffeb88']]);
   const vermilion=!small&&vertical([[0,'#ff9761'],[.18,'#ff4521'],[.42,'#de040c'],[.66,'#830107'],[1,'#ff4620']]);
   const gold=!small&&vertical([[0,'#ff9e19'],[.22,'#fffbc6'],[.38,'#ffe989'],[.72,'#f8a321'],[.92,'#fff195'],[1,'#ffa326']]);
   const face=plain?vermilion:gold;
   if(small){
     contour(ink,9,3);
     contour(ultimate?'#f3280e':'#8b0005',5,3);
     fill(word,plain?vertical([[0,'#ffb467'],[.48,'#ff5830'],[1,'#ff3725']]):
       ultimate?vertical([[0,'#fff8ae'],[.53,'#ffc851'],[1,'#ffec92']]):
         vertical([[0,'#fff69e'],[.36,'#ffca60'],[.75,'#ff6b36'],[1,'#ff4a22']]))
   }else{
     g.lineJoin='miter';g.miterLimit=2.2;
     contour(ink,7,3);contour(ink,6);
     contour(ultimate?'#ff370a':'#b50009',5,2.6);
     contour(ink,4,1);contour(metal,1.9);
     fill(word,face)
   }
   g.save();g.clip(word);
   if(!small){
     const facet='M-12 21Q'+mid+' -14 '+(L+12)+' -7V62H-12Z';
     fill(facet,plain?vertical([[.4,'#130b10'],[.58,'#480007'],[.89,'#dc0b0b'],[1,'#ff5c2e']]):
       ultimate?vertical([[.4,'#2d0c0a'],[.57,'#8b0402'],[.7,'#d9220b'],[.87,'#ff7b0e'],[1,'#ffdc6a']]):vermilion);
     if(ultimate){
       const bevel='M-9 37Q'+mid+' 2 '+(L+12)+' 5V62H-9Z';
       fill(bevel,vertical([[.55,'#d76b10'],[.74,'#ffbd33'],[.95,'#fff6aa'],[1,'#fff9e0']]));
       line(bevel,'#ffcf5e',1.25);
     }
     line(facet,metal,1.5);
     for(let x=-16;x<L;x+=step){
       fill('M'+x+' 55l64 -112h15l-63 112Z','#fff6ba2b');
       fill('M'+(x+38)+' 55l66 -112 -14 41Z','#fffaaf59')
     }
   }
   sweep();
   g.restore();
   g.restore();return
 }
 const base=vertical([
  [[0,'#deeeff'],[.18,'#ffffff'],[.43,'#cdf7ff'],[.535,'#aedfff'],[.55,'#8ea5f0'],[.82,'#bee7ff'],[1,'#effbff']],
  [[0,'#fff4d0'],[.31,'#fff7dc'],[.52,'#ffd2a2'],[.545,'#ff8574'],[.82,'#ffbc8d'],[1,'#fff2c2']],
  [[0,'#ffffff'],[1,'#6cdaff']],
  [[0,'#fffad0'],[.16,'#fffef1'],[.30,'#fff482'],[.53,'#ffcd39'],[.545,'#ff9c0b'],[.78,'#ffcc37'],[1,'#fff7a0']]
 ][i]);
 const prism=linear(0,0,L,0,[[0,'#fab3ff'],[.18,'#bda3ff'],[.32,'#8aefff'],[.47,'#9affe9'],[.61,'#92c7ff'],[.72,'#d1abff'],[.87,'#ffb4ec'],[1,'#ffdfa9']]);
 if(small){
  if(superior){
    g.save();g.shadowColor=p.glow+'86';g.shadowBlur=13*g.getTransform().a;contour(p.ink,6,4);g.restore()
  }
  contour(p.ink,8,4);
  fill(word,vertical([[0,p.pale],[.48,p.hot],[.62,superior?p.shade:p.hot],[1,superior?p.hot:p.shade]]))
 }else{
  const edge=vertical([[0,'#ffffff'],[.31,p.light],[.84,p.shade],[1,p.light]]);
  g.save();g.shadowColor=p.glow+(superior?'a8':'59');g.shadowBlur=(superior?20:13)*g.getTransform().a;
  contour(p.ink,royal?10:11,4);g.restore();
  contour(p.ink,royal?8:10);
  contour(edge,royal?7:8,4);
  contour(p.dark,royal?6:7,4);
  contour(p.mid,royal?4.5:6,2);
  contour(p.dark,royal?3.8:5,.7);
  contour(edge,royal?2.35:2.75);
  fill(word,ice?prism:base);
 }
 g.save();g.clip(word);
 if(!small){
  if(ice){
   g.fillStyle=vertical([[0,'#ffffffed'],[.36,'#ffffff70'],[.515,'#ffffff26'],[.53,'#4158c53d'],[.84,'#6268e826'],[1,'#ffffff6e']]);g.fillRect(-2,-55,L+5,110);
   for(let j=-38;j<L+100;j+=105){
    fill('M'+j+' 55 l68 -110 h35 Z','#ffffff6e');
    fill('M'+(j+7)+' 55 l75 -56 -10 56Z','#4e60e92e');
    fill('M'+(j+10)+' 55 l66 -81 -9 31Z','#ffffffe0')
   }
  }else for(let j=-20;j<L+100;j+=royal?184:162){
    fill('M'+j+' 55 l60 -108 h26 l-56 108Z','#ffffe544');
    fill('M'+(j+33)+' 55 l60 -108 h5 l-60 108Z','#ffffed5a')
  }
 }
 sweep();
 g.restore();

 // Every ornament is aligned to the same horizontal guide in glyph space.
 if(!small){
  const rule=61,space=superior?30:19,end=superior?-8:0;
  const metal=linear(end,0,L-end,0,[[0,p.glow+'22'],[.21,p.glow],[.46,p.light],[.5,'#fff'],[.54,p.light],[.79,p.glow],[1,p.glow+'22']]);
  const d='M'+end+' '+rule+'H'+(mid-space)+' M'+(mid+space)+' '+rule+'H'+(L-end);
  line(d,p.ink+'75',3.4);line(d,metal,superior?2.4:2);
  if(!superior){
    gem(mid,rule,5.8);dot(mid-13,rule,1.9,p.light);dot(mid+13,rule,1.9,p.light)
  }else{
    for(const j of [-1,1]){
      gem(mid+j*16,rule,4.4);dot(mid+j*24,rule,1.7,p.light)
    }
    halo(mid,rule,18,p.glow);
    gem(mid,rule,8.2,ice?aqua:ruby,p.light);
    shine(mid*.57,rule,4.7,p.light,1.8);
    shine(L-mid*.56,rule,4.7,p.light,1.8)
  }
 }
 function crown(a,b,scale){
  g.save();g.translate(a,b);g.scale(scale,scale);
  const shape='M-33 -15L-15 -2 0 -27 15 -2 33 -15 24 14 -24 14Z';
  line(shape,p.ink,5);
  fill(shape,linear(0,-23,0,15,[[0,'#ffffe5'],[.47,p.light],[1,p.mid]]));
  fill('M-33 -15L-10 13H-24ZM33 -15L10 13H24Z',p.mid);
  fill('M0 -26L11 12H0Z',p.glow);line(shape,p.light,2.8);
  line('M-22 20H22',p.dark,9);line('M-22 20H22',p.light,5);
  for(const [u,v,r] of [[0,-27,4.4],[-33,-15,3.7],[33,-15,3.7]])dot(u,v,r,p.light);
  if(!small)gem(0,3,7.3,ruby,p.light);
  g.restore()
 }
 if(silver){
   g.save();g.translate(L+34,-10);g.scale(.93,.93);
   const moon='M6 -29 A30 30 0 1 0 29 9 A24 24 0 0 1 6 -29Z';
   line(moon,p.ink,5);fill(moon,linear(0,-29,0,29,[[0,'#f2ffff'],[.34,'#ffffff'],[.68,'#90d4fc'],[1,'#8e9bec']]));line(moon,p.light,2.2);
   shine(17,-12,13,'#baffff');if(!small)dot(31,-26,2,'#f9feff');
   g.restore()
 }
 if(rose)crown(L+36,-10,small?.76:.9);
 if(ice){
  if(small)reflect(()=>{
    fill('M-64 -41L-23 -26 -7 9 -41 -8Z','#b3f6ff');
    fill('M-64 -41L-7 9 -23 -26Z','#baa5ff');
    fill('M-52 -4L-21 7 -7 25 -36 16Z','#e4fcff');
    fill('M-37 24L-17 27 -8 42 -29 37Z','#a0ceff');
    gem(-15,-11,12,aqua,'#ffffff');shine(-53,-34,10);shine(-22,38,5)
  });
  else reflect(()=>{
    // Three cut-crystal plumes and a central kite.
    const cut=(d,s1,s2,a,b)=>{
      line(d,'#25247f',4);
      fill(d,linear(-74,-31,-15,38,[[0,'#fcf7ff'],[.29,a],[.62,b],[1,'#6854f5']]));
      fill(s1,'#ffffff9e');fill(s2,'#6555eb73');line(d,'#d9fdff',1.8)
    };
    halo(-24,0,58,'#758aff');
    cut('M-12 13L-56 -10 -83 -43 -43 -34 -22 -23Z','M-83 -43L-12 13 -43 -34Z','M-43 -34L-12 13 -22 -23Z','#bda0ff','#92feff');
    cut('M-14 28L-53 17 -71 -4 -31 4Z','M-71 -4L-14 28 -31 4Z','M-54 10L-14 28 -53 17Z','#b3ffff','#98aaff');
    cut('M-12 44L-41 39 -54 24 -23 29Z','M-54 24L-12 44 -23 29Z','M-41 39L-12 44 -36 38Z','#e7b5ff','#94b2ff');
    gem(-20,-6,17,aqua,'#fbfbff');gem(-25,-40,6.5,['#ffffff','#f7aaff','#a691ff']);
    gem(-66,34,4.6);shine(-77,-40,10);shine(-18,-23,6.8);
    dot(-57,-50,2,p.light);dot(-44,51,1.9,p.light)
  })
 }
 if(royal){
  reflect(()=>{
    g.save();g.translate(small?-4:-6,0);g.scale(small?.765:1,small?.94:1);
    const gold=linear(-67,-42,-4,48,[[0,'#fffde4'],[.27,'#ffda52'],[.52,'#ffd32e'],[.77,'#ffc552'],[1,'#fff5b3']]);
    const stem='M-1 50Q-53 37 -45 -33';
    line(stem,p.dark,5.2);line(stem,gold,3.2);
    const leaf=(px,py,ang,sc)=>{
      g.save();g.translate(px,py);g.rotate(ang);g.scale(sc,sc);
      const d='M0 0Q-14 -9 0 -29 Q13 -13 0 0Z';
      line(d,'#9b460e',1.65);fill(d,gold);
      fill('M0 0Q-14 -9 0 -29Z','#fff8a9');fill('M0 0Q12 -13 0 -29Z','#f99a0d88');
      line(d,'#ffe88e',1.15);g.restore()
    };
    leaf(-45,-25,.02,1.04);
    for(const [px,py,a] of [[-45,-8,-.21],[-43,9,-.43],[-37,24,-.7],[-27,37,-.97],[-14,46,-1.25]]){
      leaf(px,py,a-.65,1.04);leaf(px,py,a+.76,.85)
    }
    g.restore();
    if(small)shine(-40,-43,9);else{gem(-20,-38,6.6);shine(-49,-45,9);shine(-55,30,7);dot(-64,-37,2.2,p.light);dot(-28,53,1.8,p.light)}
  });
  if(small){crown(mid,-64,.65)}else{
    halo(mid,-64,40,'#ee961d');
    crown(mid,-69,.76);
    reflect(()=>{
     const a=mid-32;gem(a,-63,4.6);
     dot(a-11,-63,1.7,p.light);
     shine(a-19,-61,4.2)
    })
  }
 }
 if(small){
   line('M-1 60H'+(mid-16)+' M'+(mid+16)+' 60H'+(L+1),linear(0,0,L,0,[[0,p.light+'15'],[.4,p.light+'ed'],[.6,p.light+'ed'],[1,p.light+'15']]),superior?4:3.3);
   gem(mid,60,superior?8:6.5);if(superior)shine(19,-42,9)
 }
 if(!small){
  const pts=superior?[[9,-39,11],[L*.25,33,7.4],[L*.65,-39,9],[L-5,25,8.5]]:[[22,-42,10],[L*.48,32,6.7],[L-9,-44,9.6]];
  for(const pt of pts)shine(...pt);
  if(royal)shine(mid,-91,8.8)
 }
 g.restore()
}

function supported(){
 return window.AtlasGradeGlyphs && typeof DOMMatrix==='function' &&
  typeof Path2D==='function' && typeof Path2D.prototype.addPath==='function';
}
// The custom Chinese outlines cover only the original glyphs. Build the
// localized lettering from measured glyphs, keeping the light on the strokes.
const translation=label=>window.AtlasShareLocale?.t(label)||label;
function typeset(g,word,i,x,y,w,h,phase=-1,small=false){
 const rogue=i>=4&&i<=6,champion=i===7;
 const p=champion?{ink:'#201049',dark:'#7b351f',mid:'#ffa831',light:'#fff8bd',pale:'#fff',hot:'#ffdd85'}:
    rogue?{ink:'#160b17',dark:'#64081c',mid:i===4?'#ce152a':'#e13621',light:i===4?'#ffad7b':'#ffda65',pale:'#fff7c8',hot:i===6?'#ffe182':'#ff856c'}:palettes[i];
 g.save();
 g.textBaseline='alphabetic';g.textAlign='left';g.lineJoin='round';
 const latin=/^[A-Za-z]/.test(word);
 g.font=(latin?'italic 950 ':'900 ')+'120px '+(latin?'"Arial Black","Segoe UI","Arial",':'')+window.AtlasShareLocale.font;
 const m=g.measureText(word);
 const asc=m.actualBoundingBoxAscent||94,desc=m.actualBoundingBoxDescent||14;
 const left=m.actualBoundingBoxLeft||0,length=(m.actualBoundingBoxRight||m.width)+left;
 const max=Math.min(h/(asc+desc),w/(length+25)*(latin?1.22:1.08));
 const sx=Math.min(max,w/(length+25)),sy=max;
 g.translate(x+sx*12,y-(asc+desc)*sy/2);g.scale(sx,sy);
 const grad=g.createLinearGradient(0,0,0,asc+desc);
 const tones=rogue?[p.pale,p.light,p.mid,'#8b0617','#20121b',p.mid,p.light]:
    [p.pale,p.light,champion?'#fff':p.hot,p.mid,champion?'#ed8523':p.dark,p.hot,p.pale];
 [0,.21,.449,.46,.62,.89,1].forEach((pos,n)=>grad.addColorStop(pos,tones[n]));
 const edge=(width,colour,dy=0)=>{
   g.lineWidth=width;g.strokeStyle=colour;g.strokeText(word,left,asc+dy);
 };
 edge(16,p.ink,4);edge(12,p.dark,3);edge(9,p.hot);edge(6,p.ink);
 g.fillStyle=grad;g.fillText(word,left,asc);
 if(champion||i===6||phase>=0){
   const at=(phase<0 ? .32 : phase*1.4-.2)*length;
   const shine=g.createLinearGradient(at-46,0,at+34,28);
   [[0,'#ffffff00'],[.45,'#fff1a7a0'],[.52,'#fff'],[.69,'#fff0d055'],[1,'#ffffff00']].forEach(([k,v])=>shine.addColorStop(k,v));
   g.fillStyle=shine;g.fillText(word,left,asc);
 }
 if(!small){
   g.lineWidth=1.4;g.strokeStyle='#fff6d28c';g.strokeText(word,left,asc);
 }
 g.restore();
}
// Draw into a separate transparent surface, so an older browser can safely
// fall back to the ordinary label without disturbing the rest of the report.
function share(g,label,available){
 const i=labels.indexOf(label),word=translation(label),localized=label!==word;
 if(i<0||(!localized&&!supported()))return false;
 try{
  const canvas=document.createElement('canvas');
  const scale=g.getTransform().a;
  canvas.width=600*scale;canvas.height=158*scale;
  const ctx=canvas.getContext('2d');
  ctx.scale(scale,scale);
  if(localized)typeset(ctx,word,i,8,79,available-4,i===7?94:77);
  else paint(ctx,label,i,13,i===3?87:79,available-4,i===3?73:i===7?109:i>=4?103:85);
  g.drawImage(canvas,55,210,600,158);
  return true;
 }catch{return false}
}
let lastGrade='';
function decorate(host,label){
 const i=labels.indexOf(label),node=host.firstChild;
 const word=translation(label),localized=label!==word;
 const changed=lastGrade!==label;
 lastGrade=label;
 if(i<0||(!localized&&!supported())||node?.nodeType!==3||!node.data.startsWith(label))return;
 try{
  const wrap=document.createElement('span'),text=document.createElement('span');
  const canvas=document.createElement('canvas');
  wrap.className='rt-lettering';
  text.textContent=word;
  if(window.AtlasShareLocale){
    wrap.setAttribute('data-no-translate','');
    wrap.setAttribute('data-grade',label);
    wrap.setAttribute('lang',window.AtlasShareLocale.lang);
  }
  canvas.setAttribute('aria-hidden','true');
  // Reserve just the stroke width and the overhang for the ingredient script.
  const width=localized?Math.min(158,18+word.length*(/^[A-Za-z]/.test(word)?10:17)):
    i>=4?metrics(label.length,i,true).span*.185:17*(label.length+(i>=2?1.80:1.10)),height=31;
  canvas.width=Math.ceil(width*3);canvas.height=height*3;
  wrap.style.width=(width/17)+'em';
  const ctx=canvas.getContext('2d');
  ctx.scale(3,3);
  const draw=(phase=-1)=>{
   ctx.clearRect(0,0,width+1,height);
   if(localized)typeset(ctx,word,i,0,height/2,width,18,phase,true);
   else paint(ctx,label,i,0,height/2,width,19,phase,true);
  };
  draw();
  wrap.append(text,canvas);
  node.replaceWith(wrap,node.data.slice(label.length));
  if(changed && !window.matchMedia('(prefers-reduced-motion: reduce)').matches){
   const start=performance.now();
   const shine=t=>{
    if(!canvas.isConnected)return;
    const phase=(t-start)/1080;
    if(phase>=1){draw();return}
    draw(Math.max(0,phase));requestAnimationFrame(shine);
   };
   requestAnimationFrame(shine);
  }
 }catch{/* Keep the text and the jump control usable without canvas. */}
}
if(typeof document!=='undefined')document.addEventListener?.('atlas:translated',()=>{
 const locale=window.AtlasShareLocale;
 if(!locale)return;
 for(const wrap of document.querySelectorAll('.rt-lettering[data-grade]')){
   if(wrap.lang===locale.lang)continue;
   const host=wrap.parentNode,label=wrap.getAttribute('data-grade');
   if(!host||host.firstChild!==wrap)continue;
   const source=document.createTextNode(label);
   wrap.replaceWith(source);
   decorate(host,label);
   if(source.isConnected)source.data=translation(label);
 }
});
window.AtlasGradeEffects={decorate,share};
})();

;
/* grade-art.js */
// Local high-resolution stationery for both rating and team reports.
(()=>{
  'use strict';
  const $=s=>document.getElementById('ga-'+s);
  const dialog=$('dialog'),img=$('img'),save=$('save'),send=$('send');
  document.body.append(dialog);
  const V=AtlasGradeView,{num,labels}=V;
  const locale=window.AtlasShareLocale;
  const tr=locale?.t||(s=>s);
  let language,localized,english,fonts;
  const nameOf=p=>locale?.name(p)||p.name;
  const teamName=t=>locale?.teamName(t)||t.name;
  const counted=(value,unit)=>tr(unit)?value+' '+tr(unit):String(value);
  const periodTitle=(period,label)=>tr(period)+(localized?' · ':'')+tr(label);
  function setLanguage(){
    language=locale?.lang||'zh-Hans';
    localized=language!=='zh-Hans';
    english=language==='en';
    fonts=locale?.font||'"Nunito","Segoe UI","PingFang SC","Microsoft YaHei","Noto Sans CJK SC",sans-serif';
    locale?.dialog(dialog);
  }
  setLanguage();
  const palette={
    dusk:{bg:['#101c4b','#343d85','#7074b6','#ebb7b4'],paper:'#fafbff',ink:'#1c2b53',quiet:'#566788',tint:'#edf1fc',blue:'#364f9d',accent:'#ffda87',sea:'#202e64',mist:'#b4c9ff',star:'#fff1bc',rule:'#d9e0f0'},
    dawn:{bg:['#114457','#247375','#68b9ab','#ffe59f'],paper:'#fffdf5',ink:'#173e43',quiet:'#506f70',tint:'#eaf4ed',blue:'#186861',accent:'#ffe19a',sea:'#145658',mist:'#b9f1df',star:'#fff6c4',rule:'#d4e9dd'}
  };
  let request=0,active,url,file,theme='dusk',faceSet;
  async function loadFaces(){
    if(window.AtlasFaces)return;
    // Optional larger originals. Use the smaller local illustration if the full-size original cannot be loaded.
    if(!faceSet)faceSet=new Promise(resolve=>{
      const script=document.createElement('script');
      script.src='./atlas-faces.js?v=5fad5c0afc60';
      const finish=()=>{
        clearTimeout(timer);
        script.onload=script.onerror=null;
        faceSet=null;
        resolve();
      };
      const timer=setTimeout(finish,5500);
      script.onload=script.onerror=finish;
      document.head.append(script);
    });
    await faceSet;
  }
  class MissingArt extends Error {}
  async function picture(src,label){
    if(!src)throw new MissingArt(label);
    const im=new Image();
    let timer;
    try{
      im.src=src;
      await Promise.race([
        im.decode(),
        new Promise((_,stop)=>{timer=setTimeout(stop,5500)})
      ]);
      if(!im.naturalWidth||!im.naturalHeight)throw Error('empty');
      return im;
    }catch{
      im.removeAttribute('src');
      throw new MissingArt(label);
    }finally{clearTimeout(timer)}
  }
  async function face(p){
    // Size variants share a form portrait. A costume must never load the regular species portrait.
    const original=window.AtlasFaces?.[p.id]||window.AtlasFaces?.[String(p.id).split('-')[0]];
    if(original){
      try{return await picture(original,'头像')}catch{}
    }
    return picture(AtlasArt.pokemon[p.id]||AtlasArt.pokemon[p.number],'头像');
  }
  function studio(c,scale){
    const surface=document.createElement('canvas');
    surface.width=1080*scale;surface.height=1440*scale;
    const g=surface.getContext('2d');
    if(!g)throw Error('canvas');
    g.scale(scale,scale);
    g.imageSmoothingEnabled=true;
    g.imageSmoothingQuality='high';
    const fill=color=>{g.fillStyle=color;g.fill()};
    function rect(x,y,w,h,color,r=0){
      g.beginPath();
      if(r&&g.roundRect)g.roundRect(x,y,w,h,r);else g.rect(x,y,w,h);
      fill(color);
    }
    function gradient(x,y,u,v,colors){
      const a=g.createLinearGradient(x,y,u,v);
      colors.forEach((col,i)=>a.addColorStop(i/(colors.length-1),col));return a;
    }
    function dot(x,y,r,color){
      g.beginPath();g.arc(x,y,r,0,2*Math.PI);fill(color);
    }
    function ring(x,y,r,color,w=2){
      g.beginPath();g.arc(x,y,r,0,2*Math.PI);g.lineWidth=w;g.strokeStyle=color;g.stroke();
    }
    function text(s,x,y,size,color=c.ink,weight=700,width=1000,align='left'){
      g.textAlign=align;g.textBaseline='middle';g.fillStyle=color;
      g.font=weight+' '+size+'px '+fonts;
      if(localized){
        const measured=g.measureText(s).width;
        if(measured>width)g.font=weight+' '+Math.max(size*.78,size*width/measured)+'px '+fonts;
      }
      g.fillText(String(s),x,y,width);
    }
    const center=(s,x,y,size,col,weight,w)=>text(s,x,y,size,col,weight,w,'center');
    const right=(s,x,y,size,col,weight,w)=>text(s,x,y,size,col,weight,w,'right');
    function star(x,y,r,color=c.star){
      g.save();g.translate(x,y);g.beginPath();
      for(let i=0;i<4;i++){
        g.lineTo(0,-r);g.quadraticCurveTo(.14*r,-.14*r,r,0);g.rotate(Math.PI/2);
      }
      fill(color);g.restore();
    }
    function faceIn(im,x,y,r,bg='#fff8e9',glow=false,portrait=false){
      if(glow){
        const halo=g.createRadialGradient(x,y,r*.6,x,y,r*1.5);
        halo.addColorStop(0,'#ffeabda6');halo.addColorStop(1,'#fff2b100');
        dot(x,y,r*1.5,halo);ring(x,y,r+14,'#fff4c977',2);
        ring(x,y,r+28,'#fff4c936',2);
        dot(x+(r+14)*.8,y+(r+14)*.6,6,c.star);
      }
      dot(x,y,r,bg);
      if(im){
        g.save();g.clip();
        const f=portrait?2.01*r/Math.min(im.width,im.height):1.78*r/Math.max(im.width,im.height);
        g.drawImage(im,x-f*im.width/2,y+(portrait?0:r*.055)-f*im.height/2,im.width*f,im.height*f);g.restore();
      }
      ring(x,y,r,'#fffdf4',glow?6:3);
    }
    function backdrop(tag,solo=false,caption=''){
      rect(0,0,1080,1440,c.sea);
      rect(0,0,1080,650,gradient(0,0,solo?285:160,solo?515:620,c.bg));
      if(solo){
        // Darken the title area while keeping the sunrise behind the portrait.
        const wash=g.createLinearGradient(0,0,775,60);
        wash.addColorStop(0,c.bg[0]+'55');
        wash.addColorStop(.7,c.bg[1]+'91');
        wash.addColorStop(1,c.bg[1]+'00');
        rect(0,0,1080,470,wash);
      }
      let seed=1337;
      const rand=()=>{seed=(Math.imul(1664525,seed)+1013904223)>>>0;return seed/4294967296;};
      for(let i=0;i<(solo?105:195);i++){
        const x=1080*rand(),y=540*rand();
        if(x<580&&y>100&&y<395)continue;
        dot(x,y,rand()*2.5+.3,['#ffffff5c','#ffffff33','#fff8bba8'][i%3]);
      }
      for(const [x,y,r] of solo?[[470,60,6],[573,77,12],[1001,163,7],[27,234,6],[642,317,9],[384,94,4]]:[[472,69,9],[576,96,12],[990,201,13],[642,371,11],[1010,356,22],[589,247,7],[34,273,6],[528,38,8],[360,118,5]])star(x,y,r);
      for(const [x,y,n] of solo?[[522,96,137],[868,329,106]]:[[507,231,112],[879,363,160]]){
        g.save();g.translate(x,y);g.rotate(-.46);
        rect(0,0,n,2,gradient(0,0,n,0,['#fff6cd97','#fff6cd00']));dot(0,1,2.8,'#ffedce');g.restore();
      }
      // Layers of the island silhouette behind the foreground.
      for(let j=0;j<3;j++){
        g.beginPath();g.moveTo(0,680);
        for(let x=0;x<=1090;x+=12){
          let y=(solo?362:424)+j*48+20*Math.sin(x*.013+j)+12*Math.sin(x*.022-2*j)+14*rand()+28*Math.sin(x*.006+j);
          g.lineTo(x,y);
          if(j>0&&rand()>.58){const a=8+rand()*25;g.lineTo(x+6,y-a);g.lineTo(x+11,y+7);}
        }
        g.lineTo(1090,680);fill([c.sea+'3a',c.sea+'6d',c.sea][j]);
      }
      g.save();if(solo)g.translate(8,-12);
      g.beginPath();g.arc(78,65,22,Math.PI*.34,Math.PI*1.61);g.bezierCurveTo(62,69,86,78,100,71);fill(c.accent);
      star(93,55,11);
      const brand=tr('眠岛手记');
      text(brand,118,66,29,'#fff',780,185);
      const next=localized?130+Math.min(185,g.measureText(brand).width):251;
      if(solo)text(' /   '+tag,next,67,23,'#e4edff',720,445-next);
      else if(!english)text('S L E E P   A T L A S',next+6,68,18,c.mist,800,450-next);
      g.restore();
      if(!solo){
        right(tag,1017,65,23,'#fff',650,430);
        rect(36,470,1008,903,c.paper,44);
      }
      center(caption||'✦    P O K É M O N   S L E E P    ✦',540,1406,caption?24:20,'#e6edf7',700,975);
    }
    return {g,surface,rect,gradient,dot,ring,text,center,right,star,faceIn,backdrop};
  }
  // Use the actual harvested inventory, with duplicate slots already merged.
  // Weekly projections are daily totals in team mode and already scaled in solo mode.
  function harvest(ingredients,n=1){
    return Object.entries(ingredients||{}).filter(([,qty])=>qty>0)
      .map(([id,q])=>({id,qty:q*n})).sort((a,b)=>b.qty-a.qty||Number(a.id)-Number(b.id));
  }
  const foodIcons=new Map();
  async function foodIcon(id){
    if(!foodIcons.has(id)){
      foodIcons.set(id,picture(AtlasArt.food[id],'食材图标').catch(err=>{foodIcons.delete(id);throw err}));
    }
    return foodIcons.get(id);
  }
  const quantity=q=>q>0&&q<.05?'<0.1':num(q,1);
  function foodGrid(ctx,c,items,icons,y,solo=false){
    if(!items.length)return;
    const cols=solo?items.length:Math.min(5,items.length);
    const step=solo?225:Math.min(244,940/cols);
    const size=solo?65:52;
    const line=solo?62:56;
    if(solo){
      const w=(864-step*cols)/2;
      ctx.rect(108,y,w,2,c.rule);
      ctx.rect(972-w,y,w,2,c.rule);
    }
    items.forEach(({qty},i)=>{
      const row=Math.floor(i/cols),count=Math.min(cols,items.length-row*cols);
      const midX=540+((i%cols)-(count-1)/2)*step,midY=y+row*line;
      const value='× '+quantity(qty);
      const font=solo?31:28;
      ctx.g.font='800 '+font+'px "Nunito","Segoe UI",sans-serif';
      const width=Math.min(step-size-16,ctx.g.measureText(value).width);
      const left=midX-(size+6+width)*.5;
      ctx.g.drawImage(icons[i],left,midY-size/2,size,size);
      ctx.text(value,left+size+6,midY+1,font,c.ink,800,step-size-16);
    });
  }
  const rankName=key=>tr(key==='skills'?'技能发动数':labels[key]);
  function headline(ctx,c,d){
    const {rect,center,gradient}=ctx;
    const keys=Object.keys(d.ranks),pair=keys.length>1;
    const positions=pair?[208,544,876]:[287,785];
    const divide=pair?[383,708]:[540];
    const y=420;
    rect(33,367,1014,1009,c.paper,42);
    const shade=gradient(68,380,970,534,[c.tint,c.paper]);
    rect(33,367,1014,167,shade,42);
    rect(33,466,1014,69,shade);
    for(const x of divide)rect(x,409,2,84,c.rule);
    const triggers=d.primary==='skills';
    center(periodTitle(d.period,triggers?'技能发动次数':'总能量'),positions[0],y,27,c.quiet,680,pair?296:397);
    center(triggers?counted(num(d.skillCount,2),'次'):num(d.r.total),positions[0],y+59,pair?53:62,c.blue,900,pair?296:397);
    keys.forEach((key,index)=>{
      const row=d.ranks[key],x=positions[index+1];
      const title=rankName(key)+' · '+tr(d.tier?'同种档位':'同种排名');
      center(title,x,y,26,c.quiet,680,pair?286:405);
      if(row.rank==null){
        center(tr('全体并列'),x,y+58,38,c.ink,800,286);
        return;
      }
      // Match the chosen ranking method. The editor's percentile splits ties.
      const rank=d.tier?row.denseRank:row.rank;
      const total=d.tier?row.distinct:row.samples;
      const color=rank*10<=total?'#b07800':rank*5<=total?'#d33439':c.ink;
      let pct=Math.round(rank*10000/total)/100;
      // Keep tiny ranks and near misses at the title and colour boundaries unambiguous.
      const threshold=pct===.5&&!d.tier&&d.g?.strongest?.some(r=>r.key===key);
      if((pct===0||threshold||pct===10||pct===20)&&rank*100>pct*total)pct+=.01;
      const label=(row.estimated?'≈':'')+tr('前')+num(pct,2)+'%';
      center(label,x,y+59,pair?48:57,color,900,pair?285:420);
    });
  }
  function profile(ctx,c,d){
    const {center,right,text,rect,g}=ctx;
    const {nature,skills,c:cfg,r}=d;
    text(tr('性格'),80,591,28,c.quiet,650,localized?100:82);
    text(tr(nature.id==='neutral'&&!AtlasEval.neutralOnly(d.p)?'未指定':nature.name),localized?194:168,590,38,c.ink,840,189);
    const traits={H:'帮忙速度',V:'活力回复',F:'食材发现率',S:localized?'技能发动率':'技能发动数',E:'经验获取'};
    if(nature.up){
      for(const [x,up] of [[403,true],[716,false]]){
        const key=up?nature.up:nature.down;
        const ink=up?'#137461':'#b4483d';
        rect(x,563,282,55,up?'#dff5ec':'#fbeae5',28);
        center((up?'↑  ':'↓  ')+tr(traits[key]),x+141,591,28,ink,750,251);
      }
    }else right(tr('能力无加减'),997,590,28,c.quiet,650,560);
    rect(79,646,922,2,c.rule);
    text(tr('副技能'),80,699,33,c.ink,820,173);
    right(tr('主技能')+'   '+(locale?.summary(r)||r.skillSummary),998,700,26,c.quiet,640,726);
    skills.forEach((s,i)=>{
      const x=79+i*187,lv=AtlasEval.levels[i],locked=lv>cfg.level;
      const [bg,ink]=locked||!s.id?['#edf0f5','#728199']:s.rarity==='金'?['#ffefc5','#845217']:s.rarity==='蓝'?['#e2ecff','#284f9b']:['#e9e9f6','#525786'];
      rect(x,738,174,126,bg,22);
      const name=s.name;
      const lines=locale?.lines(name)||(name.length<=5?[name]:[name.slice(0,4),name.slice(4)]);
      const mid=x+87;
      if(locked){
        g.save();g.translate(mid-49,766);g.strokeStyle=ink;g.lineWidth=2.5;
        g.beginPath();g.arc(7,-3,5,Math.PI,0);g.stroke();rect(0,-3,14,12,ink,3);g.restore();
      }
      center('Lv.'+lv,mid+(locked?13:0),766,23,ink,820);
      lines.forEach((line,j)=>center(line,mid,lines.length===1?816:800+j*34,28,ink,790,151));
    });
  }
  function abilityPanel(ctx,c,d){
    const {text,right,rect,star}=ctx;
    const {c:cfg,r,normal}=d;
    const hb=cfg.hb+Number(r.active.includes('helperBonus'));
    const split=r.fullBag?302:240;
    text(tr(r.fullBag?'全天满包对比':'能力加成'),80,927,33,c.ink,830,split-96);
    const note=cfg.hours===3?'帮手哨不发动技能':r.fullBag?'发动数按无限持有，未计入满包能量':'发动数按无限持有';
    text(tr(note),split,928,23,c.quiet,630,(hb?819:998)-split);
    if(hb){
      star(849,927,13,'#e7a432');
      const helper=localized?tr('金帮')+(locale.lang==='zh-Hant'?' '+hb+' 層':' ×'+hb):'金帮 '+hb+' 层';
      right(helper,998,928,27,c.quiet,700,124);
    }
    const change=normal?.total?100*(r.total/normal.total-1):0;
    const fullDelta=Math.abs(change)<.005?'0%':V.delta(change,Math.abs(change)<.05?2:1);
    const rows=r.fullBag?[
      ['正常收取能量',num(normal.total)],['满包能量变化',fullDelta],
      ['多收树果',counted(num(r.berryCount-normal.berryCount,1),'颗')],['少收食材',counted(num(normal.foodCount,1),'份')],
      ['每次帮忙',counted(r.berryQty,'颗')],['每颗能量',num(r.unitBerry,2)],
      ['帮忙次数',num(r.helps,1)],['正常收取树果',counted(num(normal.berryCount,1),'颗')]
    ]:d.bonuses;
    rect(539,970,2,177,c.rule);
    rows.forEach(([label,value],i)=>{
      const x=i<4?82:589,y=985+(i%4)*50;
      if(/^[+-]0%$/.test(value))value='0%';
      const ink=value[0]==='-'?'#ba5145':value[0]==='+'?c.blue:c.ink;
      text(tr(label),x,y,27,c.quiet,640,localized?235:207);
      right(value,x+409,y,33,ink,820,localized?164:198);
    });
  }
  function outputs(ctx,c,d,{foods,icons}){
    const {center,rect,g}=ctx,r=d.r;
    const y=foods.length?1226:1256;
    rect(66,1180,948,foods.length?166:157,c.tint,27);
    // Swap the two values so each is shown once, even when the ranks change.
    const other=d.primary==='skills'?['总能量',num(r.total),'']:['技能发动数',num(d.skillCount,2),'次'];
    const cells=[['采集树果',num(r.berryCount,1),'颗'],['采集食材',quantity(r.foodCount),'份'],other];
    cells.forEach(([label,value,unit],i)=>{
      const x=[224,540,856][i];
      if(localized){
        // Keep long words legible on a narrow card by stacking label and value.
        const top=foods.length?1208:y-28;
        if(i)rect(x-159,top-5,2,foods.length?55:76,c.rule);
        center(tr(label),x,top,foods.length?23:26,c.quiet,660,278);
        center(counted(value,unit),x,top+(foods.length?37:55),foods.length?34:46,c.ink,850,278);
        return;
      }
      if(i)rect(x-159,y-(foods.length?19:38),2,foods.length?38:76,c.rule);
      const sz=foods.length?36:46,w=foods.length?(unit?125:158):217;
      g.font='850 '+sz+'px "Nunito","Segoe UI",sans-serif';
      const n=Math.min(w,g.measureText(value).width);
      const left=x-(n+(foods.length?119:0)+(unit?(foods.length?29:37):0))/2;
      center(label,foods.length?left+51:x,foods.length?y:y-28,26,c.quiet,660,109);
      const start=foods.length?left+119:left;
      ctx.text(value,start,foods.length?y:y+27,sz,c.ink,850,w);
      if(unit)ctx.text(unit,start+n+7,foods.length?y+2:y+31,23,c.quiet,630);
    });
    if(foods.length)foodGrid(ctx,c,foods,icons,1297,true);
  }
  function rating(ctx,c,d,art){
    const {p,g,kind,c:cfg,provisional}=d;
    const {text,center,rect,star,faceIn,backdrop,gradient}=ctx;
    const hero=art.images[0];
    const field=cfg.map?(window.AtlasLocale?.t(d.island,'rating')||d.island):tr(d.island);
    const stamp=[field,'+'+num(cfg.bonus,2)+'%',tr(cfg.favorite?'喜好树果':'非喜好树果')];
    if(cfg.camp)stamp.push(tr('好露营'));
    if(cfg.newYearSkills&&cfg.hours!==3)stamp.push(tr('新年 · 技能 ×1.25 / Lv.+1'));
    if(d.r.fullBag)stamp.push(tr('全天满包'));
    backdrop('No. '+String(p.number).padStart(3,'0'),true,'✦   '+stamp.join('   ·   ')+'   ✦');
    const species=nameOf(p),shiny=cfg.shiny?' ✦':'',name=species+shiny;
    const variant=localized&&name.length>15&&species.match(/^(.+?)\s*[（(](.+)[)）]$/);
    if(variant){
      text(variant[1]+shiny,67,128,54,'#fff',850,556);
      text(variant[2].replace(/[)）]\s*[（(]/g,' · '),71,173,26,c.star,710,556);
    }else text(name,67,141,localized?64:Math.min(64,556/name.length),'#fff',850,556);
    text('Lv.'+cfg.level+'   ·   '+tr(p.type+'系')+'   ·   '+tr(kind),71,variant?211:204,variant?26:29,'#edf2ff',660,570);
    const message=g.pending?tr(g.warning||'待补全个体信息'):'';
    const available=provisional?442:570;
    const font=localized?(message?61:74):Math.min(message?66:78,available/Math.max(1,g.grade.length));
    const gradeY=message?267:290;
    if(message || !window.AtlasGradeEffects?.share(ctx.g,g.grade,available)){
      text(tr(g.grade),65,gradeY,font,c.accent,900,available);
    }
    if(message)text(message,70,326,24,'#fff',650,608);
    if(provisional){rect(523,gradeY-23,95,46,'#fff2c031',14);center(tr('试算'),570,gradeY+1,25,'#fff8cc',700,86);}
    faceIn(hero,827,183,134,gradient(850,70,797,350,['#fffce8','#ffe5aa']),true,true);
    star(706,93,23);star(980,222,16);star(704,297,12);
    headline(ctx,c,d);
    profile(ctx,c,d);
    abilityPanel(ctx,c,d);
    outputs(ctx,c,d,art);
  }

  // Keep the distinguishing form or costume colour in the compact roster.
  // Never apply these abbreviations to the player's custom nicknames.
  function compactForm(value){
    const match=value.match(/^(.+?)\s*[（(](.+)[)）]$/);
    if(!match)return value;
    const variant=match[2].split(/[)）]\s*[（(]|[·・]/).pop()
      .replace(/(?: Variety| Form|[なの]すがた|의 모습|한 모습|的[样樣]子|[颗顆][种種])$/,'')
      .replace(/^(こ|ちゅう|おお|ギガ)だましゅ$/,(_,size)=>({こ:'小',ちゅう:'中',おお:'大',ギガ:'ギガ'})[size])
      .replace(/^(작은|보통|큰|특대) 사이즈$/,(_,size)=>({작은:'소',보통:'중',큰:'대',특대:'특대'})[size]);
    return match[1]+'·'+variant;
  }
  function middleEllipsis(value,measure,width){
    if(measure(value)<=width)return value;
    const units=typeof Intl.Segmenter==='function'?
      Array.from(new Intl.Segmenter(language,{granularity:'grapheme'}).segment(value),s=>s.segment):Array.from(value);
    // Preserve suffixes such as “#2” and emoji that disambiguate similar names.
    let best='…';
    for(let n=1;n<units.length;n++){
      const tail=Math.round(n*.4);
      const next=units.slice(0,n-tail).join('').trimEnd()+'…'+units.slice(units.length-tail).join('').trimStart();
      if(measure(next)>width)break;
      best=next;
    }
    return best;
  }
  function teamReport(ctx,c,{t,v,season},{rows,images,foods,icons}){
    const {text,center,right,star,rect,dot,faceIn,backdrop,gradient}=ctx;
    const {id,label,n,data,cooked,parts,total,scores,hours}=v;
    const whistle=id==='whistle',totals=data.totals;
    const colours=['#809ff1','#57caab','#ffbb50'];
    backdrop(tr('队伍分析')+'    /    '+tr(label)+'  '+hours+'h',false,season?'✦   '+tr(season)+'   ✦':'');
    // Avoid canvas maxWidth compressing long nicknames into illegible glyphs.
    function teamLabel(value,x,y,size,minSize,color,weight,width,species=false){
      const g=ctx.g;
      const measure=s=>g.measureText(s).width;
      g.font=weight+' '+minSize+'px '+fonts;
      if(species&&measure(value)>width)value=compactForm(value);
      if(species&&measure(value)>width&&measure(value)<=width*(localized?1.36:1.1)){
        // Canvas fits a short form at a minimum of 78% of the row font size.
        text(value,x,y,size,color,weight,width);
        return;
      }
      value=middleEllipsis(value,measure,width);
      size=Math.min(size,minSize*width/(measure(value)||1));
      text(value,x,y,size,color,weight,width);
    }
    teamLabel(teamName(t),60,152,56,38,'#fff',840,560);
    text(tr('上场伙伴')+'  ·  '+rows.length+(localized?'':' 只'),66,212,28,'#f1f6ff',630,590);
    text(num(total),59,313,99,c.accent,900,562);
    text(periodTitle(label,'预计能量'),67,392,30,'#fff',720,500);
    let offset=74;
    for(let i=0;i<3;i++){
      const w=total?parts[i]/total*932:0;
      if(w>0)rect(offset,488,Math.max(2,w-Math.min(w*.12,4)),17,colours[i],8);
      offset+=w;
    }
    const counts=[counted(num(totals.berryCount*n,1),'颗'),cooked?counted(num(v.mealCount,1),'餐'):counted(quantity(totals.foodCount*n),'份'),counted(num(totals.skills*n,2),'次')];
    for(let i=0;i<3;i++){
      const x=81+i*318;
      dot(x+10,540,10,colours[i]);
      text(tr(['树果',cooked?'料理':'食材','技能'][i]),x+30,540,26,c.quiet,670,localized?135:64);
      right(counts[i],x+280,540,26,c.blue,780,localized?105:185);
      text(num(parts[i]),x,585,42,c.ink,820,280);
      if(i)rect(x-21,527,2,75,c.rule);
    }
    const hero=rows.slice(0,5);
    const layouts=[[],[[843,256,128]],[[785,190,100],[912,318,88]],[[835,173,101],[738,327,78],[934,327,78]],[[744,177,85],[925,177,85],[755,352,81],[918,352,76]],[[748,162,76],[920,162,76],[739,355,75],[929,355,74],[838,260,93]]];
    const jewels=['#ffefc9','#e3f0ff','#ffdfcc','#d4f7e8','#fff2cc'];
    layouts[hero.length].forEach(([x,y,r],i)=>faceIn(images[(i+1)%hero.length],x,y,r,jewels[i],i===hero.length-1));
    star(676,258,17);star(990,110,15);
    rect(73,620,934,2,c.rule);
    text(tr('成员贡献'),77,655,29,c.ink,800,317);
    ['树果 / 颗','食材 / 份','技能 / 次','能量贡献'].forEach((l,i)=>right(tr(l),[534,671,801,995][i],655,24,c.quiet,690,i===3?168:120));
    const foodRows=Math.ceil(foods.length/5);
    const foodTop=foods.length?1254-foodRows*56:1196;
    const rowHeight=(foodTop-696)/Math.max(5,rows.length);
    const dense=rowHeight<64;
    if(!rows.length)center(tr('还没有上场的伙伴'),540,927,33,c.quiet,680);
    rows.forEach(({r,h,s},k)=>{
      const y=686+k*rowHeight,mid=y+(rowHeight-3)*.5;
      rect(67,y,946,rowHeight-3,k%2?c.paper:c.tint,15);
      faceIn(images[k],119,mid,Math.min(38,rowHeight*.39),jewels[k%5]);
      const flag=whistle?'':r.inventory==='full'?'满包':r.inventory==='infinite'?'无限':'';
      const species=!h.name||h.name===r.p.name;
      const info='Lv.'+h.config.level+(dense?'':' · '+tr(r.p.specialty))+(flag?' · '+tr(flag):'');
      ctx.g.font='630 18px '+fonts;
      const infoWidth=dense?Math.min(103,Math.ceil(ctx.g.measureText(info).width)):230;
      teamLabel(species?nameOf(r.p):h.name,dense?151:164,dense?mid:mid-13,dense?23:27,dense?19:22,c.ink,770,dense?239-infoWidth:234,species);
      text(info,dense?402-infoWidth:165,dense?mid:mid+16,dense?18:21,c.quiet,630,infoWidth);
      right(num(r.berryCount*n,1),534,mid,dense?23:27,c.ink,700,120);
      right(num(r.foodCount*n,1),671,mid,dense?23:27,c.ink,700,118);
      right(num(r.skills*n,2),801,mid,dense?23:27,c.ink,700,109);
      right(num(s),995,mid,dense?25:31,c.blue,830,176);
    });
    const totalScore=scores.reduce((a,b)=>a+b,0);
    rect(66,foodTop,948,1307-foodTop,c.tint,22);
    text(tr('食材产出'),87,foodTop+30,27,c.ink,800,210);
    const types=english&&foods.length===1?'type':tr('种');
    const totalFood=quantity(totals.foodCount*n);
    right((totals.skillFoodCount>0?tr('含技能获取')+'  ·  ':'')+foods.length+' '+types+'  ·  '+(english?totalFood+' total':counted(totalFood,'份')),987,foodTop+30,24,c.blue,720,675);
    if(foods.length)foodGrid(ctx,c,foods,icons,foodTop+80);
    else center(tr('该时段无食材产出'),540,foodTop+78,25,c.quiet,650);
    const shifts=english&&t.sessions.length===1?'shift':tr('个上场时段');
    const message=whistle?tr('当前时段  ·  帮忙 3 小时  ·  不发动技能，忽略背包上限'):
      tr(cooked?(id==='day'?'按排程日均料理，依原料贡献分摊':'按料理排程计算，依原料贡献分摊'):'按食材原料计算能量')+'  ·  '+t.sessions.length+' '+shifts+
      (Math.abs(totalScore-total)>1?'  ·  '+tr('未分摊')+' '+num(total-totalScore):'');
    center(message,540,1340,23,c.quiet,650,928);
  }
  // Resolve images before allocating a high-resolution canvas. Missing assets
  // must never turn into a successful download with blank portraits.
  async function artwork({team,payload}){
    const {p,r,t,v}=payload;
    const foods=team?harvest(v.data.totals.ingredients,v.n):harvest(r.ingredients);
    const {data,scores}=v||{};
    const rows=team?data.members.map((r,i)=>({r,h:t.members[i],s:scores[i]})).filter(a=>a.r.activeHours>0).sort((a,b)=>b.s-a.s):[];
    const units=team?rows.map(({r})=>r.p):[p];
    const [images,icons]=await Promise.all([
      Promise.all(units.map(face)),
      Promise.all(foods.map(({id})=>foodIcon(id)))
    ]);
    return {foods,icons,rows,images};
  }
  async function exportPng(style,task,scale,art){
    const ctx=studio(style,scale);
    try{
      (task.team?teamReport:rating)(ctx,style,task.payload,art);
      return await new Promise((resolve,reject)=>ctx.surface.toBlob(b=>b?resolve(b):reject(Error('encode')),'image/png'));
    }finally{ctx.surface.width=ctx.surface.height=1}
  }
  function release(){
    if(url)URL.revokeObjectURL(url);
    url=null;file=null;save.removeAttribute('href');img.removeAttribute('src');img.hidden=true;
  }
  async function draw(){
    const id=++request,task=active,style=palette[theme];
    const busy=$('busy');
    $('retry').hidden=true;
    save.hidden=false;
    $('note').textContent='';
    img.style.visibility='hidden';
    busy.textContent=tr(task.team?'正在绘制队伍图…':'正在绘制评价图…');busy.hidden=false;
    save.setAttribute('aria-disabled','true');save.removeAttribute('href');
    send.hidden=true;
    for(const b of $('styles').children)b.setAttribute('aria-pressed',String(b.dataset.theme===theme));
    try{
      await Promise.all([loadFaces(),document.fonts.ready]);
      if(request!==id)return;
      const art=await artwork(task);
      if(request!==id)return;
      let scale=3,blob;
      try{blob=await exportPng(style,task,scale,art)}catch{
        if(request!==id)return;
        scale=2;blob=await exportPng(style,task,scale,art);
      }
      if(request!==id)return;
      release();
      const fileName=task.title.replace(/[\/\\:*?"<>|]/g,'-')+(task.payload.primary==='skills'?'-'+tr('技能发动次数'):'')+'.png';
      url=URL.createObjectURL(blob);const d=task.payload,counts=task.team?d.v.data.totals:d.r,n=task.team?d.v.n:1;
      img.alt=[task.title,$('conditions').textContent,tr('预计能量')+' '+num(task.team?d.v.total:d.r.total),
        tr('树果')+' '+counted(num(counts.berryCount*n,1),'颗'),tr('食材')+' '+counted(num(counts.foodCount*n,1),'份'),
        tr('技能发动数')+' '+counted(num(task.team?counts.skills*n:d.skillCount,2),'次')].join(' · ');
      img.src=url;img.hidden=false;img.style.visibility='';
      save.href=url;save.download=fileName;save.removeAttribute('aria-disabled');
      busy.hidden=true;
      $('note').textContent=1080*scale+' × '+1440*scale+'  ·  '+tr('手机可长按图片保存');
      if(typeof File!=='undefined'&&navigator.share&&navigator.canShare){
        try{file=new File([blob],fileName,{type:'image/png'});send.hidden=!navigator.canShare({files:[file]})}catch{}
      }
    }catch(err){
      if(request!==id)return;
      release();
      save.hidden=true;
      $('retry').hidden=false;
      const missing=err instanceof MissingArt;
      busy.textContent=tr(missing?err.message+'未能加载':'图片生成失败');
      $('note').textContent=tr(missing?'请检查网络后重试，当前设置已保留。':'当前设置已保留，请重试。');
    }
  }
  const primaryPickers=[$('primary-total'),$('primary-skills')];
  const rankPickers=[$('rank-1'),$('rank-2')];
  function showRankPickers(d){
    const {options,slots}=d.ranking;
    $('rank-label').textContent=tr(d.tier?'同种档位':'同种排名');
    rankPickers.forEach((select,i)=>{
      const other=slots[1-i];
      select.replaceChildren(...['',...options].map(key=>{
        const option=new Option(key?rankName(key):tr('不显示'),key);
        // Keep at least one metric and prevent duplicate columns.
        option.disabled=key===other;
        return option;
      }));
      select.value=slots[i];
    });
  }
  function present(task){
    active=task;
    $('heading').textContent=tr(task.team?'分享队伍分析':'分享个体评价');
    const d=task.payload;
    task.title=task.team?
      [tr('眠岛手记'),teamName(d.t),tr(d.v.label)+(english||language==='ko'?' ':'')+tr('分析')].join('-'):
      [tr('眠岛手记'),nameOf(d.p),'Lv.'+d.c.level,tr(d.g.grade),tr(d.period)].join('-')+(d.r.fullBag?'-'+tr('全天满包'):'');
    $('field').hidden=!!task.team;
    if(!task.team){
      $('match').setAttribute('aria-pressed',String(!d.useEditor));
      $('editor').setAttribute('aria-pressed',String(d.useEditor));
      $('editor').textContent=tr('沿用评级页')+' · +'+num(task.source.c.bonus,2)+'%';
    }
    $('primary').hidden=!!task.team||d.c.hours===3;
    if(!$('primary').hidden)for(const button of primaryPickers){
      button.setAttribute('aria-pressed',String(button.value===d.primary));
    }
    $('ranks').hidden=!!task.team;
    if(!task.team)showRankPickers(d);
    const showBag=!task.team&&AtlasEval.canFullBag(d.p)&&d.c.hours!==3;
    $('bag').hidden=!showBag;
    $('bag').setAttribute('aria-pressed',String(showBag&&d.r.fullBag));
    const conditions=task.team?tr(d.v.label)+' · '+teamName(d.t):tr(d.period)+' · '+tr(d.c.hours===3?'不发动技能':'发动数按无限持有');
    $('conditions').textContent=conditions;
    if(!dialog.open)dialog.showModal();
    draw();
  }
  $('close').onclick=()=>dialog.close();
  dialog.onclick=e=>{if(e.target===dialog){
    const r=dialog.getBoundingClientRect();
    if(e.clientX<r.left||e.clientX>r.right||e.clientY<r.top||e.clientY>r.bottom)dialog.close();
  }};
  dialog.onclose=()=>{if(dialog.open)return;request++;release();active=null};
  $('retry').onclick=()=>{if(dialog.open&&active)draw()};
  $('styles').onclick=e=>{
    const choice=e.target.closest('[data-theme]')?.dataset.theme;
    if(choice&&choice!==theme){theme=choice;draw();}
  };
  send.onclick=async()=>{
    if(!file)return;
    try{await navigator.share({files:[file],title:active.title})}catch(e){
      if(e.name!=='AbortError')$('note').textContent=tr('此设备无法直接分享，请先下载图片。');
    }
  };
  function solo(source,fullBag=source.c.fullBag,selection,primary='total',useEditor=false){
    const d=V.shareData({...source,c:{...source.c,fullBag}},selection,useEditor);
    d.primary=primary==='skills'&&d.c.hours!==3?'skills':'total';
    present({source,payload:d});
  }
  for(const button of primaryPickers)button.onclick=()=>{
    if(!active?.source||active.payload.c.hours===3||button.value===active.payload.primary)return;
    present({...active,payload:{...active.payload,primary:button.value}});
  };
  function changeScene(patch){
    if(!active?.source)return;
    const {source,payload:d}=active;
    solo(source,patch.bag??d.c.fullBag,patch.ranks??d.ranking.slots,d.primary,patch.editor??d.useEditor);
  }
  $('ranks').onchange=()=>changeScene({ranks:rankPickers.map(s=>s.value)});
  $('bag').onclick=()=>changeScene({bag:!active?.payload.r?.fullBag});
  $('match').onclick=()=>{if(active?.payload.useEditor)changeScene({editor:false})};
  $('editor').onclick=()=>{if(!active?.payload.useEditor)changeScene({editor:true})};
  document.addEventListener?.('atlas:translated',()=>{
    if(!locale||language===locale.lang)return;
    setLanguage();
    if(dialog.open&&active)present(active);
  });
  window.AtlasGradeArt={
    open:solo,
    team:(t,v)=>{
      const event=window.AtlasProductionEvent;
      const season=v.id==='whistle'?'':event?.skills?'新年 · 技能 ×1.25 / Lv.+1':
        event?.cooking&&v.cooked?'新年 · 料理 ×1.25':'';
      present({team:true,payload:{t,v,season}});
    }
  };
})();

;
/* rating-sp.js */
// Individual profile SP (RP). Community estimates, separate from energy and ranks.
// https://wiki.pokesleep.com/ja/sp • https://wikiwiki.jp/poke_sleep/SP
// Lv.71+ ingredient projection: https://github.com/nitoyon/pokesleep-tool/blob/main/src/util/PokemonRp.ts
(() => {
  'use strict';
  const growth = [
    1000,1003,1007,1011,1016,1021,1027,1033,1039,1046,
    1053,1061,1069,1077,1085,1094,1104,1114,1124,1134,
    1145,1156,1168,1180,1192,1205,1218,1231,1245,1259,
    1274,1288,1303,1319,1335,1351,1368,1385,1402,1420,
    1439,1457,1477,1496,1517,1537,1558,1580,1602,1625,
    1648,1671,1696,1720,1745,1771,1798,1824,1852,1880,
    1927,1975,2024,2075,2127,2180,2235,2290,2348,2406
  ];
  const passive={invS:71,invM:139,invL:181,helperBonus:221,energy:221,expSleep:221,expR:221,dream:221};
  // These are skill appraisal weights, not the energy or effect of a proc.
  const weights=new Map();
  function register(names,values){
    for(const name of names.split(' '))weights.set(name,values);
  }
  register('能量填充S(X) 能量填充S(X~Y) 活力填充S',[400,569,785,1083,1496,2066,2842]);
  register('月光（活力填充S）',[560,797,1099,1516,2094,2892]);
  register('蓄力（能量填充S） 变身（技能复制） 模仿（技能复制）',[600,853,1177,1625,2243,3099,3984]);
  register('活力疗愈S',[766,1089,1502,2074,2863,3956]);
  register('能量填充M',[880,1251,1726,2383,3290,4546,6252]);
  register('食材获取S 食材精选S 挥指 帮手支援S 帮手照应S 料理强化S 料理成功S 梦之碎片获取S(X) 梦之碎片获取S(X~Y) '+
    '超幸运（食材精选S） 礼物（食材获取S） 怪力钳（食材精选S） 正电（食材获取S） 负电（料理强化S） 蹭蹭脸颊（活力疗愈S）',
    [880,1251,1726,2383,3290,4546,5843,7303]);
  register('波导弹（梦之碎片获取S）',[1040,1479,2040,2816,3888,5372,6905,8543]);
  register('活力全体疗愈S',[1120,1593,2197,3033,4187,5785]);
  register('健美（料理辅助S） 魔法火焰（料理跃进S）',[1144,1627,2244,3098,4277,5910,7596]);
  register('树果汁（活力全体疗愈S）',[1220,1735,2392,3303,4559,6299]);
  register('树果遽增 画皮（树果遽增） 新月祈祷（活力全体疗愈S）',[1400,1991,2747,3791,5234,7232]);
  register('治愈波动（活力疗愈S）',[1600,2300,3180,4417,6113,8462]);
  register('流星群（树果遽增）',[2380,3385,4670,6445,8898,12294]);
  register('梦魇（能量填充M）',[2400,3313,4643,6441,8864,11878,14072]);
  register('精神击破（树果领域）',[2450,3383,4733,6551,8994,12028]);
  register('帮手加速（属性）',[2800,3902,5273,6975,9317,12438]);

  // Versatile's provisional values already include the candy component.
  // https://wiki.pokesleep.com/ja/main-skills/versatile
  const standard=[1280,1651,2126,2783,3690,5066,6483,8063];
  const random=[1280,1651,2126,2783,3690,5066,6462,8034];
  const versatile={
    13:random,14:random,6:standard,10:standard,11:standard,9:standard,
    5:[800,969,1185,1483,1896,2586,3482,4311],
    7:[800,969,1185,1483,1896,2586,3286,4066],
    4:[1166,1489,1902,2474,3263,4476,5708,7092],
    2:[1280,1651,2126,2783,3690,5066,6892,8571],
    8:[1520,1993,2597,3433,4587,6305,8050,10018],
    21:[1800,2391,3147,4191,5634,7752,9109,11321]
  };

  function at(p,config,level=config.level){
    const E=window.AtlasEval;
    if(!p||!Number.isInteger(level)||level<1||level>100)return null;
    // Start with a fresh personal profile. No map, EX bonus, whistle, party,
    // energy, pity or full-inventory options may alter the in-game SP.
    const {nature,subskills,slots,ribbon,skillId,skillLevel}=config;
    const stats=E.evaluate(p,{level,nature,subskills,slots,ribbon,skillId,skillLevel,instant:true});
    if(!stats.valid)return null;
    const c=stats.config;
    const skill=(p.id==='151'?versatile[c.skillId]:weights.get(p.skill))?.[stats.skillLevel-1];
    if(!(skill>0))return null;
    const n=E.natureFor(p,c.nature);
    const recovery=n.up==='V'?108:n.down==='V'?92:100;
    const bonus=stats.active.reduce((sum,id)=>sum+(passive[id]||0),0);
    // H and K in hundredths. Keep probability in basis points, not percent.
    const H=5*Math.floor(360000/stats.displayInterval);
    const K=Math.floor(recovery*(1000+bonus)/1000);
    const foodRate=Math.floor(stats.foodRate*100+1e-8);
    const skillRate=Math.floor(stats.skillRate*100+1e-8);
    const base=E.berryBase[p.type];
    const berry=Math.round(Math.max(base+level-1,base*1.025**(level-1)));
    const unlocked=E.foodLevels.filter(lv=>lv<=level);
    const avg=Math.floor(unlocked.reduce((sum,lv,i)=>{
      const [id,qty]=p.ingredients[lv][c.slots[i]];
      return sum+E.foodBase[id]*qty;
    },0)/unlocked.length);
    const projected=level>growth.length;
    const factor=projected?(6515*level*level-321060*level+14611090)/1e7:growth[level-1]/1000;
    // Truncate each component at 2 decimals, then round their sum once.
    const berries=Math.floor(H*K*(10000-foodRate)*stats.berryQty*berry/1e6);
    const food=Math.floor(H*K*foodRate*avg*factor/1e6+1e-8);
    const skills=Math.floor(H*K*skillRate*skill/1e6);
    return {level,projected,skillLevel:stats.skillLevel,total:Math.round((berries+food+skills)/100),
      berry:berries/100,food:food/100,skill:skills/100};
  }
  window.AtlasSP={at};
})();

;
/* rating.js */
(() => {
  'use strict';
  // Compare the same build twice without ranking it or touching its saved state.
  function mintTrial(E,mon,options) {
    const before=E.evaluate(mon,options);
    if (!before.valid) return {status:'missing'};
    const c=before.config,nature=E.natureFor(mon,c.nature);
    const speed=E.speedTable(mon,c).map(row=>row.map(cell=>({
      ...cell,delta:cell.seconds-before.partyInterval
    })));
    const context={before,nature,speed};
    if (E.neutralOnly(mon)) return {...context,status:'unsupported'};
    if (!nature.up) return {...context,status:c.nature==='neutral'?'unset':'neutral'};
    const after=E.evaluate(mon,{...c,nature:'neutral'});
    if (!after.valid) return {status:'missing'};
    const target=before.metricKey;
    const keys=[...new Set([target,'total','berryEnergy','foodCount','skills'])].filter(k=>E.metricAvailable(k,c));
    if (keys.some(k=>![before[k],after[k]].every(Number.isFinite))) return {status:'missing'};
    const rows=keys.map(key=>{
      const rate=key.endsWith('Rate');
      const digits=key==='total'||key.endsWith('Energy')||key==='carry'?0:2;
      // Compare at the precision shown so display rounding never flips a recommendation.
      const unit=10**digits,a=Math.round(before[key]*unit),b=Math.round(after[key]*unit);
      return {key,rate,digits,from:a/unit,to:b/unit,delta:(b-a)/unit};
    });
    const change=rows[0].delta;
    const status=change===0?'same':change<0?'loss':rows.some(row=>row.delta<0)?'mixed':'gain';
    return {...context,after,rows,status};
  }
  // Compare branches against the same investment. A temporary cap on a
  // previewed form does not mean the player chose maximum skill investment.
  function evolutionPreview(E,mon,c) {
    const caughtAt=E.defaultConfig(mon).evolutions-c.evolutions;
    const base=Math.max(1,c.skillLevel-c.evolutions);
    const maxed=c.skillLevel>=E.skillCap(mon,c.skillId);
    return target=>{
      const evolutions=Math.max(0,E.defaultConfig(target).evolutions-caughtAt);
      const cap=E.skillCap(target,c.skillId);
      return {evolutions,skillLevel:maxed?cap:Math.min(cap,base+evolutions)};
    };
  }
  if (typeof document==='undefined'&&typeof module==='object'&&module.exports) {
    module.exports={mintTrial,evolutionPreview};
    return;
  }
  const root = document.getElementById('rating');
  if (!root) return;
  const get = key => root.querySelector('#rt-' + key);
  const engine = window.AtlasEval, dex = window.AtlasDex, art = window.AtlasArt;
  if (!engine || !dex || !art) {
    root.textContent = '评级数据未加载，请刷新后重试。';
    return;
  }
  const byId = new Map(dex.map(p => [String(p.id), p]));
  const foods = window.KitchenData?.foods || {};
  const types = ['','一般','火','水','电','草','冰','格斗','毒','地面','飞行','超能力','虫','岩石','幽灵','龙','恶','钢','妖精'];
  const sub = new Map(engine.subskills.map(s => [s.id, s]));
  const foodLevels = [1,30,60], steps = [25,30,50,60,70,80];
  const key = 'atlas-rating-v1';
  const code = p => '#' + String(p.number).padStart(3, '0');
  const num = (n, digits=1) => Number.isFinite(n) ? n.toLocaleString('zh-CN',{maximumFractionDigits:digits}) : '—';
  const norm = s => String(s).normalize('NFKC').toLowerCase().replace(/[\s#·()]/g,'');
  const img = (src, alt='') => src ? '<img loading="lazy" decoding="async" alt="' + alt + '" src="' + src + '">' : '';
  const portrait = p => img(art.pokemon[p.id] || art.pokemon[p.number]);
  const foodImg = id => img(art.food[id]);
  const berry = p => img(art.berry[types.indexOf(p.type)]);
  const pressed = yes => ' aria-pressed="' + !!yes + '"';
  const btn = (kind,id,label,on) => '<button type="button" data-'+kind+'="'+id+'"'+(on===undefined?'':pressed(on))+'>'+label+'</button>';
  // Small line icons share the app's stroke weight. All meaning stays in
  // the visible labels and native controls, independent of the artwork.
  const paths={
    adjust:'M3 6h5m4 0h9M3 18h9m4 0h5M3 12h12m4 0h2M8 4h4v4H8zM12 16h4v4h-4zM15 10h4v4h-4z',
    undo:'M4 4v6h6M4 10a8 8 0 1 1 1.4 7',
    spark:'M10 3c-.8 5.8-2.2 7.2-8 8 5.8.8 7.2 2.2 8 8 .8-5.8 2.2-7.2 8-8-5.8-.8-7.2-2.2-8-8ZM19 2v5m-2.5-2.5h5M19 16v5m-2.5-2.5h5',
    box:'M3 9l3-5h12l3 5v10H3ZM3 9h18M9 13h6',
    copy:'M8 8h12v13H8zM4 16V3h11',
    badge:'M18 9a6 6 0 1 1-12 0 6 6 0 0 1 12 0ZM8 14 6 21l6-2.8L18 21l-2-7M10 9l1.5 1.5L14 8',
    bolt:'M14 2 4 14h7l-1 8 10-13h-7Z',
    chart:'M4 19V9h4v10m2 0V4h4v15m2 0v-6h4v6M3 20h18',
    layers:'m12 3 10 5-10 5L2 8Zm-10 9 10 5 10-5M2 16l10 5 10-5',
    level:'m4 12 8-7 8 7M4 19l8-7 8 7',
    clock:'M21 12a9 9 0 1 1-18 0 9 9 0 1 1 18 0Zm-9-5v5l3 2',
    fruit:'M13 8c-3-2-9-1-9 4 0 4 2 9 6 9l2-1 2 1c4 0 6-5 6-9 0-4-4-6-8-4M12 8c0-4 2-6 6-6-1 4-3 5-6 6ZM9 3l3 5',
    leaf:'M4 18C-1 6 13 5 20 3c1 11-1 19-13 16m-4 2 12-11',
    time:'M4 5h16M4 19h16M6 5c0 4 2 5 6 7-4 3-6 3-6 7m12-14c0 4-2 5-6 7 4 3 6 3 6 7',
    bag:'M9 6V4c0-2 6-2 6 0v2M4 19v-7a8 6 0 0 1 16 0v7q0 2-2 2H6q-2 0-2-2ZM8 21v-6h8v6M10 10h4',
    info:'M21 12a9 9 0 1 1-18 0 9 9 0 1 1 18 0Zm-9-1v5m0-9v.5',
    rhythm:'M3 13h4l3-9 4 16 3-9 2 2h2',
    grid:'M4 4h6v6H4zM14 4h6v6h-6zM4 14h6v6H4zM14 14h6v6h-6z',
    team:'M14 8a4 4 0 1 1-8 0 4 4 0 1 1 8 0ZM3 20v-1q0-5 7-5t7 5v1M17 5q6 3 0 6m1.5 3q3 1 3 5',
    sun:'M17 12a5 5 0 1 1-10 0 5 5 0 1 1 10 0ZM12 2v2m0 16v2M2 12h2m16 0h2M5 5l1.5 1.5m11 11L19 19M5 19l1.5-1.5m11-11L19 5',
    week:'M4 5h16v15H4zM8 3v4m8-4v4M4 10h16m-12 5h3',
    compass:'M21 12a9 9 0 1 1-18 0 9 9 0 1 1 18 0Zm-5-4-2.5 5.5L8 16l2.5-5.5Z',
    up:'m5 15 7-7 7 7',
    down:'m5 9 7 7 7-7'
  };
  const glyph=name=>'<svg class="rt-icon rt-i-'+name+'" aria-hidden="true" focusable="false" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-linecap="round" stroke-linejoin="round" stroke-width="1.85"><path d="'+paths[name]+'"/></svg>';
  const mark=(el,name)=>el?.insertAdjacentHTML('afterbegin',glyph(name));
  function presentEditor(){
    const form=root.querySelector('.rt-form');
    const group=key=>get(key).closest('.rt-section');
    const helpers=root.querySelector('.rs-helper-row');
    // Group the actual build together before the shared day assumptions.
    helpers.closest('.rt-conditions').before(group('subskills'),group('food'));
    helpers.insertAdjacentHTML('beforebegin','<h4 class="rt-routine">'+glyph('clock')+'帮忙与收取</h4>');
    mark(form.querySelector('.rt-top h3'),'adjust');
    mark(get('reset'),'undo');
    mark(get('copy'),'copy');
    mark(get('title'),'compass');
    mark(form.querySelector('label[for="rt-level"]'),'level');
    get('nature').closest('.rt-row').insertAdjacentHTML('afterend',
      '<div class="rt-row rt-nature rt-current-skill">'+
      '<div><label for="rt-skill-level">当前主技能等级</label>'+
      '<small id="rt-skill-note" aria-live="polite"></small></div>'+
      '<select id="rt-skill-level" name="atlas-rt-skill-level" aria-describedby="rt-skill-note"></select></div>');
    mark(group('subskills').querySelector('h4'),'spark');
    mark(group('food').querySelector('h4'),'leaf');
    mark(form.querySelector('#rs-quick summary'),'grid');
  }
  function presentResults(results){
    const parts=[['.gv-verdict','判定','badge'],['#sr-matrix','排名','chart'],['.rt-output','产能','bolt']];
    const bar=document.createElement('div');
    bar.className='rt-report-nav';
    bar.innerHTML='<h3>'+glyph('layers')+'分析结果</h3>';
    for(const [selector,name,icon] of parts){
      const card=results.querySelector(selector);
      card.tabIndex=-1;
      const button=document.createElement('button');
      button.type='button';
      button.innerHTML=glyph(icon)+name;
      button.onclick=()=>{
        card.focus({preventScroll:true});
        card.scrollIntoView({block:'start'});
      };
      bar.append(button);
    }
    results.prepend(bar);
    const identity=results.querySelector('.gv-why h3');
    identity.innerHTML=glyph('badge')+'毕业判定 <small>'+AtlasGradeView.current.kind+'</small>';
    mark(results.querySelector('#sr-matrix h3'),'chart');
    mark(results.querySelector('.rt-output h3'),'bolt');
    const icons={total:'bolt',berryEnergy:'fruit',foodEnergy:'leaf',skills:'spark',skillEnergy:'bolt',
      skillRate:'rhythm',foodRate:'leaf',foodCount:'leaf',berryCount:'fruit',helps:'clock',effectiveSkillRate:'rhythm',carry:'bag'};
    for(const row of results.querySelectorAll('.gv-row[data-sort]')){
      mark(row.firstElementChild,icons[row.dataset.sort]||'chart');
    }
    for(const detail of results.querySelectorAll('.rt-how')){
      const name=detail.matches('.gv-rules')?'badge':detail.matches('.rt-growth')?'level':detail.matches('.rt-visits')?'clock':'info';
      mark(detail.querySelector('summary'),name);
    }
    const more=results.querySelector('#sr-open-matrix');
    more.innerHTML=glyph('grid')+(AtlasGradeView.expanded?'收起部分指标':'展开全部 12 项')+glyph(AtlasGradeView.expanded?'up':'down');
  }
  const copy = obj => JSON.parse(JSON.stringify(obj));
  const picName = p => portrait(p) + '<span>'+p.name+'</span>';
  const picker = get('picker');
  // Promote these forms only for browsing. Text search keeps the original species order.
  const recentIds = new Set(['9009','7045','7046','872','873']);
  const browse = [...recentIds].map(id=>byId.get(id)).filter(Boolean).concat(dex.filter(m=>!recentIds.has(m.id)));
  const inputFields = [...root.querySelectorAll('[data-key]')];
  let p, config, uid, boundId, specialty = '', saveTimer, previewForm;
  const settings=installRatingSettings(root,patch=>{
    if ('skillLevel' in patch || 'evolutions' in patch) previewForm=null;
    const previous=config.evolutions;
    Object.assign(config,patch);
    // The advanced control sets the base level without sub skill bonuses.
    if ('skillLevel' in patch && !('evolutions' in patch)) {
      config.evolutions=Math.min(previous,config.skillLevel-1);
    }
    update();
    if (config.evolutions<previous && !('evolutions' in patch))
      get('skill-note').textContent+=' · 实际进化次数已调为 '+config.evolutions;
  },glyph);
  presentEditor();
  const snapshot = () => {
    const saved=copy(config);
    delete saved.newYearSkills;
    return {id:String(p.id),config:saved};
  };
  const sameEntry = () => !!uid && p.id===boundId;
  const source = () => engine.ratingDefaults(p);
  const checkedSub = i => engine.levels[i] <= config.level;
  const timer = s => Number.isFinite(s) ? Math.floor(Math.round(s)/60)+'分'+String(Math.round(s)%60).padStart(2,'0')+'秒' : '—';
  get('presets').innerHTML = steps.map(n => btn('level',n,n,false)).join('');
  get('subskills').innerHTML = engine.levels.map((lv,i) =>
    '<div class="rt-sub"><label for="rt-s'+i+'">Lv.'+lv+'</label><select id="rt-s'+i+'" data-sub="'+i+'">'+
      '<option value="">未选择</option>'+engine.subskills.filter(s=>s.id).map(s=>'<option value="'+s.id+'">'+s.name+'</option>').join('')+
    '</select><span></span><div class="rt-sp-value" id="rt-sp-'+lv+'" data-level="'+lv+'"><small>SP</small><b></b></div></div>').join('');
  get('subskills').insertAdjacentHTML('beforebegin',`
    <details id="rt-sp">
      <summary>${glyph('chart')}<span>预估 SP</span><span id="rt-sp-level"></span><strong id="rt-sp-current"></strong></summary>
      <div class="rt-sp-about">
        <div class="rt-sp-parts">
          <div><span>树果</span><b id="rt-sp-berry"></b></div>
          <div><span>食材</span><b id="rt-sp-food"></b></div>
          <div><span>主技能</span><b id="rt-sp-skill"></b></div>
        </div>
        <p>三项相加后四舍五入。空槽按无加成计算。</p>
        <p>保持当前形态、性格、缎带和主技能基础等级，仅计入当时已解锁的食材与副技能。队友、岛屿和活动加成不计入。</p>
        <p id="rt-sp-mew" hidden>梦幻按所选技能与糖果的暂估值计算。</p>
        <a id="rt-sp-source" target="_blank" rel="noopener noreferrer">查看社区估算公式 ↗</a>
      </div>
    </details>`);
  get('subskills').insertAdjacentHTML('afterend','<p class="rt-sp-note">各行显示解锁时的总 SP。Lv.71 起为推演。</p>');
  function spLocale(){
    const lang=window.AtlasLocale?.lang;
    const locale=({'zh-Hans':'zhs','zh-Hant':'zht',ja:'ja'})[lang]||'en';
    get('sp-source').href='https://wiki.pokesleep.com/'+locale+'/sp';
    for(const el of get('subskills').querySelectorAll('.rt-sp-value small'))el.textContent=lang==='en'?'RP':'SP';
  }
  spLocale();
  document.addEventListener('atlas:translated',spLocale);
  function renderSP(){
    const at=level=>window.AtlasSP.at(p,config,level);
    const current=at(config.level);
    get('sp-level').textContent='Lv.'+config.level;
    get('sp-current').textContent=num(current?.total,0);
    for(const key of ['berry','food','skill'])get('sp-'+key).textContent=num(current?.[key],2);
    get('sp-mew').hidden=p.id!=='151';
    for(const [i,level] of engine.levels.entries()){
      const value=level===config.level?current:at(level);
      const slot=get('sp-'+level);
      slot.dataset.skillLevel=value?.skillLevel??'';
      slot.querySelector('b').textContent=num(value?.total,0);
      slot.classList.toggle('is-current',level===config.level);
      get('s'+i).setAttribute('aria-describedby',slot.id);
    }
  }

  get('presets').closest('.rt-row').insertAdjacentHTML('afterend',
    '<input type="range" id="rt-level-dial" min="1" max="100" step="1" aria-label="拖动调节评估等级">');
  root.querySelector('.rt-profile').insertAdjacentHTML('beforeend',
    '<div class="rt-pace-box"><strong>'+glyph('clock')+'帮忙间隔预览</strong>'+
    '<details id="rt-pace"><summary aria-label="查看面板与实际帮忙间隔详情"></summary><div></div></details></div>');
  const dial=get('level-dial');
  // Keep dragging smooth on mobile: commit a comparison only on release.
  const paintDial=()=>dial.style.setProperty('--rt-step',100*(dial.value-1)/99+'%');
  dial.oninput=()=>{get('level').value=dial.value;paintDial();};
  dial.onchange=()=>targetLevel(Number(dial.value));
  get('food').insertAdjacentHTML('afterend',
    '<details id="rt-recipes" class="rt-how"><summary>食材组合对比</summary><div></div></details>');

  get('nature').closest('.rt-row').insertAdjacentHTML('afterend',
    '<details id="rt-mint"><summary>'+glyph('leaf')+'净白薄荷使用建议</summary>'+
    '<div class="rt-mint-body"><div id="rt-mint-result"></div>'+
    '<details id="rt-mint-pace"><summary>'+glyph('clock')+'帮速副技能与性格对照</summary><div></div></details>'+
    '<p class="rt-mint-note"><span>薄荷会同时消除性格的加成与减益。试算不会更改配置或盒子。</span> '+
    '<a target="_blank" rel="noopener noreferrer">官方道具说明</a></p></div></details>');
  const mint=get('mint');
  function mintSource(){
    const pages={
      en:'en/news/323930363034393439313037313133393835/',
      ja:'news/323930363031353131363536383832313737/',
      ko:'ko/news/323930363037343534313539333732323839/'
    };
    const page=pages[window.AtlasLocale?.lang]||'zh/news/323930363038373331333038313633303733/';
    mint.querySelector('a').href='https://www.pokemonsleep.net/'+page;
  }
  mintSource();
  document.addEventListener('atlas:translated',mintSource);
  const mintMessages={
    missing:'基础数据不足，暂时无法比较。',
    unsupported:'本站对该宝可梦固定按无性格修正计算，无需试算薄荷。',
    unset:'请选择实际性格，查看是否值得使用薄荷。',
    neutral:'这个性格没有能力加减，无需使用薄荷。',
    same:'当前指标没有明显变化，建议先保留薄荷。',
    loss:'当前指标会下降，建议保留原性格。',
    mixed:'当前指标会提升，但有其他产出下降，请先权衡。',
    gain:'当前指标会提升，可以考虑使用薄荷。'
  };
  function mintSpeed(trial){
    const pace=get('mint-pace');
    pace.hidden=!trial.speed?.length;
    if (pace.hidden) return;
    const labels=['无','S','M','S + M'];
    const rows=trial.speed.map((cells,i)=>'<tr><th scope="row">'+labels[i]+'</th>'+
      cells.map(({delta,current})=>'<td'+(current?' aria-current="true"':'')+'>'+
      (delta>0?'+':'')+num(delta,0)+'</td>').join('')+'</tr>').join('');
    const columns=trial.speed[0].length===1?['无修正']:['性格 ↓','无修正','性格 ↑'];
    pace.querySelector('div').innerHTML='<table><caption><span>当前队伍间隔</span> · '+num(trial.before.partyInterval,0)+
      ' s</caption><thead><tr><th scope="col">帮速</th>'+columns.map(label=>'<th scope="col">'+label+'</th>').join('')+
      '</tr></thead><tbody>'+rows+'</tbody></table>'+
      '<p>表中为相对当前间隔的秒数差，负数更快。仅假设帮速与性格变化，保留帮手奖励，副技能合计最多缩短 35%。</p>';
  }
  function renderMint(){
    if (!mint.open) return;
    const trial=mintTrial(engine,p,config);
    mintSpeed(trial);
    const {status,rows,before,nature}=trial;
    const result=get('mint-result');
    const advice='<strong class="rt-mint-advice" data-outcome="'+status+'">'+mintMessages[status]+'</strong>';
    if (!rows) {result.innerHTML=advice;return;}
    const period=config.hours===3?'帮手哨':config.hours===168?'每周':'每日';
    const meta='<div class="rt-mint-meta"><span>当前排名指标</span><b>'+engine.judgeOptions[rows[0].key]+
      '</b><small>'+period+'</small></div>';
    const body=rows.map(({key,from,to,delta,digits,rate})=>{
      const unit=rate?'%':'';
      const sign=delta>0?'+':'';
      return '<tr><th scope="row">'+engine.judgeOptions[key]+'</th><td>'+num(from,digits)+unit+
        '</td><td>'+num(to,digits)+unit+'</td><td data-sign="'+Math.sign(delta)+'">'+sign+num(delta,digits)+
        (rate?' <span>百分点</span>':'')+'</td></tr>';
    }).join('');
    const table='<table class="rt-mint-output"><caption>性格修正前后对照</caption>'+
      '<thead><tr><th scope="col">指标</th><th scope="col">当前值</th><th scope="col">使用后</th>'+
      '<th scope="col">变化</th></tr></thead><tbody>'+body+'</tbody></table>';
    let note='';
    if ([nature.up,nature.down].some(x=>x==='E'||x==='V'))
      note+='<p>等级与活力固定，未计入经验获取或活力回复的变化。</p>';
    if (config.level>70) note+='<p>超过当前 Lv.70 上限，结果为推演。</p>';
    if (config.hours===3) note+='<p>帮手哨不发动主技能，树果和食材取整。</p>';
    if (before.fullBag) note+='<p>全天满包只计算树果。</p>';
    if (['total','skillEnergy'].includes(before.metricKey)&&before.skills>0&&!before.skillEnergy)
      note+='<p>辅助效果未折算成能量，建议比较同类技能的触发次数。</p>';
    result.innerHTML=meta+advice+table+note;
  }
  mint.addEventListener('toggle',renderMint);

  function speedPreview(r){
    const pace=get('pace');
    dial.value=config.level;
    paintDial();
    const tiles=[['个体面板',r.displayInterval],['金帮 '+(config.hb+Number(r.active.includes('helperBonus')))+' 层',r.partyInterval],['实际帮忙',r.interval]];
    pace.querySelector('summary').innerHTML=tiles.map(([label,value])=>
      '<span>'+label+'<b>'+timer(value)+'</b></span>').join('');
    const all=engine.speedTable(p,config);
    const variants=['无','S','M','S + M'];
    const rows=all.map((a,i)=>'<tr><th scope="row">'+variants[i]+'</th>'+a.map(({seconds,current})=>
      '<td'+(current?' aria-current="true"':'')+'>'+seconds+' 秒</td>').join('')+'</tr>').join('');
    const own=Number(r.active.includes('helperBonus'));
    const base='基础 '+p.seconds+' 秒 × 等级 '+num(1-.002*(config.level-1),3)+' × 性格 '+r.speedNature+
      ' × 帮速 '+num(1-r.speedReduction/100,2)+(r.ribbon.speed?' × 缎带 '+num(1-r.ribbon.speed/100,2):'');
    const factors='队伍 '+r.partyInterval+' 秒 × 活力 '+r.energyFactor+
      (config.camp&&config.hours!==3?' ÷ 露营 1.2':'')+(r.exInterval===1?'':' × EX '+r.exInterval);
    pace.querySelector('div').innerHTML='<p><b>个体面板</b>　'+base+'，向下取整为 '+r.displayInterval+' 秒。</p>'+
      '<p><b>队伍面板</b>　自身 '+own+' 层 + 队友 '+config.hb+' 层金帮，与帮速副技能合计缩短 '+r.reduction+'%'+
      (r.totalBonus>35?'（已达上限，超出 '+(r.totalBonus-35)+'%）':'')+'。</p>'+
      '<table><caption>Lv.'+config.level+' 队伍面板对照 · 含 '+(own+config.hb)+' 层金帮</caption>'+
      '<thead><tr><th scope="col">帮速</th>'+(engine.neutralOnly(p)?'<th scope="col">性格无修正</th>':
        '<th scope="col">性格 ↓</th><th scope="col">无修正</th><th scope="col">性格 ↑</th>')+'</tr></thead>'+
      '<tbody>'+rows+'</tbody></table><p><b>实际间隔</b>　'+factors+' ≈ '+num(r.interval,2)+' 秒，本时段预计帮忙 '+num(r.helps)+' 次。</p>';
  }

  function recipePreview(r){
    const wrap=get('recipes');
    wrap.hidden=r.fullBag||config.level<30;
    if(wrap.hidden)return;
    const count=config.level<60?2:3;
    const period=config.hours===3?'帮手哨':config.hours===168?'每周':'每日';
    const choices=foodLevels.slice(0,count).map(lv=>p.ingredients[lv]);
    const fixedFirst=choices[0].length>1;
    const variants=[];
    const total=choices.slice(fixedFirst?1:0).reduce((n,opts)=>n*opts.length,1);
    wrap.hidden=total<2;
    if(wrap.hidden)return;
    wrap.querySelector('summary').innerHTML=glyph('layers')+'食材组合对比 · '+(fixedFirst?'固定首槽 · ':'')+total+' 组';
    const target=wrap.querySelector('div');
    target.replaceChildren();
    const letters=[...new Set(choices.flatMap(opts=>opts.map(x=>x[0])))];
    function add(slots){
      if(slots.length<count){
        p.ingredients[foodLevels[slots.length]].forEach((_,i)=>add([...slots,i]));
        return;
      }
      const result=engine.evaluate(p,{...config,slots});
      const label=slots.map((v,i)=>String.fromCharCode(65+letters.indexOf(choices[i][v][0]))).join('');
      const selected=slots.every((v,i)=>config.slots[i]===v);
      const icons=slots.map((v,i)=>{
        const [id,n]=p.ingredients[foodLevels[i]][v];
        return '<img loading="lazy" src="'+art.food[id]+'" alt="'+foods[id]+' × '+n+'">';
      }).join('');
      variants.push({slots,label,selected,icons,result});
    }
    function show(){
      if(!wrap.open||target.childElementCount)return;
      // Mew and Darkrai have hundreds of combinations. Pin the chosen first
      // slot and compute the rest only when the player opens the comparison.
      add(fixedFirst?[config.slots[0]]:[]);
      variants.sort((a,b)=>b.result.foodEnergy-a.result.foodEnergy||b.result.total-a.result.total);
      target.innerHTML='<p>同一只 '+p.name+'，'+(fixedFirst?'固定首槽，调整后两槽。':'仅更换已解锁的食材。')+'按'+period+'食材能量排序，点选即可应用。</p>'+
      '<div class="rt-plan-row"><span>组合</span><span>份数</span><span>食材能量</span><span>总能量</span></div>'+
      variants.map(({slots,label,selected,icons,result})=>
        '<button type="button" class="rt-plan-row" data-rt-slots="'+slots.join('-')+'"'+pressed(selected)+'>'+
        '<span>'+label+icons+'</span><span>'+num(result.foodCount)+'</span><span>'+num(result.foodEnergy,0)+'</span><span>'+num(result.total,0)+'</span></button>').join('');
    }
    wrap.ontoggle=show;
    show();
  }

  function harvestPreview(r){
    if(config.hours===3||r.fullBag)return '';
    const variants=[...new Set([1,3,6,config.checkHours])].sort((a,b)=>a-b).concat(0);
    const rows=variants.map(hours=>{
      const choice=hours?{checkHours:hours,instant:false}:{instant:true};
      const selected=r.instant?!hours:hours===config.checkHours;
      const value=selected?r:engine.evaluate(p,{...config,...choice});
      return '<button type="button" class="rt-plan-row" data-visit="'+hours+'"'+pressed(selected)+'>'+
        '<span>'+(hours?'每 '+hours+' 小时':'随产随收')+'</span><span>'+num(value.foodCount)+'</span><span>'+num(value.skills,2)+'</span>'+
        '<span>'+num(value.total,0)+'</span></button>';
    }).join('');
    const losses='满包后约 '+num(r.overflowHelps)+' 次只产树果。背包在最后一轮装不下的食材约 '+num(r.discarded,2)+' 份。';
    return '<details class="rt-how rt-visits"><summary>比较收取间隔</summary>'+
      '<p>按时收取会在睡前清包，睡眠 '+config.sleepHours+' 小时后再收。随产随收假设每次帮忙都立即收取。点选可应用。</p>'+
      '<div class="rt-plan-row"><span>白天收取</span><span>食材</span><span>技能次数</span><span>总能量</span></div>'+rows+
      (r.instant?'':'<p>'+losses+'</p>')+'</details>';
  }

  function family(p) {
    const seen = new Set();
    while (byId.has(p.previous) && !seen.has(p.id)) {seen.add(p.id);p=byId.get(p.previous);}
    const line = new Set([p]);
    for (const mon of line) for (const id of mon.next || []) if (byId.has(id)) line.add(byId.get(id));
    return [...line];
  }
  function renderPokemon() {
    const neutral=engine.neutralOnly(p)?'无修正（性格无加减）':'未指定（无修正）';
    get('nature').innerHTML=engine.naturesFor(p).map(n=>'<option value="'+n.id+'" title="'+n.description+'">'+
      (n.id==='neutral'?neutral:n.name+' '+n.description)+'</option>').join('');
    get('choose').innerHTML = '<span class="rt-face">'+portrait(p)+'</span><span class="rt-who"><small>'+code(p)+'　'+p.type+'系</small><strong>'+p.name+'</strong><span>'+p.specialty+'专长 · '+p.sleep+'</span></span>'+
      '<span class="rt-change"><svg width="17" height="17" viewBox="0 0 24 24" stroke="currentColor" fill="none" stroke-width="2" stroke-linecap="round"><circle cx="10" cy="10" r="7"/><path d="m15 15 6 6"/></svg>更换</span>';
    const line = family(p);
    get('evolution').innerHTML = line.length < 2 ? '' : line.map(mon=>btn('evo',mon.id,picName(mon),mon===p)).join('');
    for (const el of inputFields) {
      const value = config[el.dataset.key];
      if (el.type==='checkbox') el.checked=!!value;
      else el.value=value;
    }
    get('food').innerHTML = foodLevels.map((level,i) => {
      const choices = p.ingredients[level] || [];
      const list = choices.map(([id,qty],j)=>btn('food',i+'-'+j,foodImg(id)+'<span>'+(foods[id]||'随机食材')+'</span><b>×'+qty+'</b>',false)).join('');
      return '<div class="rt-food-row"><span>Lv.'+level+'</span><div>'+list+'</div></div>';
    }).join('');
  }
  function renderSkillLevel(r) {
    const field=get('skill-level');
    const cap=engine.skillCap(p,config.skillId);
    const extra=engine.skillBonus(config.level,config.subskills);
    const shown=Math.min(cap,config.skillLevel+extra);
    const min=Math.min(cap,1+extra);
    const range=min+'-'+cap;
    if(field.dataset.range!==range){
      field.innerHTML=Array.from({length:cap},(_,i)=>{
        const lv=i+1;
        return '<option value="'+lv+'"'+(lv<min?' disabled':'')+'>Lv.'+lv+(lv===cap?'（满级）':'')+'</option>';
      }).join('');
      field.dataset.range=range;
    }
    field.value=shown;
    const notes=[r.skillName||p.skill];
    if(extra)notes.push((config.skillLevel+extra>cap?'上限 Lv.'+cap:'基础 Lv.'+config.skillLevel)+'，副技能 +'+extra);
    if(config.hours===3||r.fullBag)notes.push('当前模式不发动');
    else if(r.skillLevel>shown)notes.push((config.newYearSkills?'活动发动 Lv.':'EX 发动 Lv.')+r.skillLevel);
    get('skill-note').textContent=notes.join(' · ');
  }
  function setSkillLevel(shown) {
    const cap=engine.skillCap(p,config.skillId);
    const {base,extra,valid}=engine.skillBase(config.level,shown,config.subskills,cap);
    if(!valid||shown===Math.min(cap,config.skillLevel+extra)){
      get('skill-level').value=Math.min(cap,config.skillLevel+extra);
      return;
    }
    // As for scans, a low level can mean the evolved form was caught directly.
    const previous=config.evolutions;
    config.evolutions=Math.min(previous,base-1);
    config.skillLevel=base;
    update();
    if(config.evolutions!==previous)get('skill-note').textContent+=' · 实际进化次数已调为 '+config.evolutions;
  }
  function renderChoices() {
    let active=0;
    const fullBag=config.fullBag&&config.hours!==3;
    for (const el of get('presets').children) el.setAttribute('aria-pressed',Number(el.dataset.level)===config.level);
    for (const el of get('subskills').querySelectorAll('select')) {
      const i=Number(el.dataset.sub), value=config.subskills[i], enabled=checkedSub(i);
      el.value=value;
      for (const opt of el.options) opt.disabled=opt.value!==''&&opt.value!==value&&config.subskills.includes(opt.value);
      el.parentElement.classList.toggle('rt-locked',!enabled);
      el.parentElement.classList.toggle('rt-filled',!!value);
      el.parentElement.dataset.rarity=sub.get(value)?.rarity||'';
      const desc=value&&sub.get(value)?.description || '';
      el.nextElementSibling.textContent=enabled?desc:('未解锁'+(desc?' · '+desc:''));
      el.title=desc;
      if (enabled&&value) active++;
    }
    get('active').textContent=(fullBag?'已配置 ':'已生效 ')+active+' / '+engine.levels.filter(n=>n<=config.level).length;
    for (const el of get('food').querySelectorAll('button')) {
      const [i,j]=el.dataset.food.split('-').map(Number);
      el.setAttribute('aria-pressed',config.slots[i]===j);
      el.parentElement.parentElement.classList.toggle('rt-locked',config.level<foodLevels[i]);
    }
    const letters = [...new Set(foodLevels.flatMap(l=>(p.ingredients[l]||[]).map(x=>x[0])))];
    get('combo').textContent = (fullBag?'满包时不采集 · ':'')+foodLevels.map((level,i)=>{
      const id=p.ingredients[level]?.[config.slots[i]]?.[0];
      return id===undefined?'–':String.fromCharCode(65+letters.indexOf(id));
    }).join(' · ');
  }

  function renderSave() {
    clearTimeout(saveTimer);
    get('save').innerHTML=glyph('box')+(sameEntry()?'更新盒子':'存入盒子');
    get('copy').hidden=!sameEntry();
    get('status').textContent='';
  }
  function save(asCopy) {
    const newUid=window.saveAtlasHelper?.(p.id,snapshot().config,asCopy||!sameEntry()?undefined:uid);
    if (newUid) {
      uid=newUid; boundId=p.id;
      renderSave();
      get('save').textContent='已保存 ✓';
      saveTimer=setTimeout(renderSave,2100);
    } else {
      get('status').textContent='未能保存，请检查盒子容量和浏览器存储空间。';
    }
  }
  function changeForm(id, c, boxUid) {
    const mon=byId.get(String(id));
    if (!mon) return false;
    previewForm=null;
    p=mon;
    config=engine.normalize(p,{...source(),...c,skillLevel:c?.skillLevel??engine.skillCap(p,c?.skillId)});
    uid=boxUid; boundId=uid?p.id:null;
    renderPokemon(); update();
    return true;
  }
  function evolve(id) {
    const mon=byId.get(id);
    if (!mon||mon===p) return;
    previewForm??=evolutionPreview(engine,p,config);
    config=engine.normalize(mon,{...config,carryBase:0,...previewForm(mon)});
    p=mon;
    renderPokemon(); update();
  }
  get('tabs').innerHTML=['','新登场',...new Set(dex.map(x=>x.specialty)),'能量型'].map(s=>btn('specialty',s,s||'全部')).join('');
  get('query').placeholder='名称、编号或主技能';
  function search() {
    const q=norm(get('query').value),priority=new Map();
    const matches=(q?dex:browse).filter(mon=>{
      if(specialty==='新登场'){
        if(!recentIds.has(mon.id))return false;
      }else if(specialty==='能量型'){
        if(AtlasGraduation.kind(mon)!=='energy')return false;
      }else if(specialty&&mon.specialty!==specialty)return false;
      if(!q)return true;
      const alias=mon.number===390?'小火猴':mon.number===778?'谜拟丘 迷拟q 迷拟丘':'';
      const names=[mon.id,mon.name,mon.traditional,mon.english,window.AtlasLocale?.t(mon.name),code(mon),alias,...(mon.aliases||[])].filter(Boolean).map(norm);
      const order=names.includes(q)?0:names.some(s=>s.startsWith(q))?1:names.some(s=>s.includes(q))?2:3;
      if(order===3&&![mon.skill,window.AtlasLocale?.t(mon.skill)].some(s=>s&&norm(s).includes(q)))return false;
      priority.set(mon,order);return true;
    });
    if(q)matches.sort((a,b)=>priority.get(a)-priority.get(b));
    const grid=get('grid');
    grid.innerHTML=matches.map(mon=>{
      const recent=recentIds.has(mon.id);
      const badge=recent?'<span class="rt-recent" aria-label="新登场">新</span>':'';
      const role=AtlasGraduation.kind(mon)==='energy'?'能量型':mon.specialty;
      const label=mon.aliases?.length?portrait(mon)+'<span title="'+mon.name+'">'+mon.aliases[0]+'</span>':picName(mon);
      return btn('pick',mon.id,badge+label+'<small>'+code(mon)+' · '+role+'</small>',mon===p);
    }).join('')||'<p>没有找到匹配的宝可梦，请换个名称或专长。</p>';
    grid.scrollTop=0;
    for(const tab of get('tabs').children)tab.setAttribute('aria-pressed',String(tab.dataset.specialty===specialty));
  }

  function pct(value, reference) {
    if (!(reference>0)) return '—';
    const n = (value/reference-1)*100;
    return (n>0.05?'+':'')+num(n)+'%';
  }
  function targetLevel(level) {
    if (level===config.level) return;
    config.level=level;
    get('level').value=level;
    update();
  }
  function progression(r) {
    const rows=[...new Set([...steps,config.level])].sort((a,b)=>a-b);
    return '<div class="rt-levels"><div class="rt-th"><span>评估等级</span><span>评级</span><span>百分位</span><span>'+r.metricLabel+'</span></div>'+
      rows.map(level=>{
        const active=level===config.level;
        const result=active?r:engine.percentile(p,{...config,level});
        return '<button type="button" data-target="'+level+'"'+pressed(active)+' aria-label="'+
          (active?'当前':'采用')+'等级 '+level+(level>70?' 模拟':'')+'，评级 '+result.graduation.grade+'，同种百分位 '+(result.ties===result.samples?'并列':num(result.percentile)+'%')+'，'+
          result.metricLabel+' '+num(result.metric,2)+'"><span>Lv.'+level+
          (level>70?'<small>推演</small>':'')+'</span><b>'+result.graduation.grade+'</b><span>'+(result.ties===result.samples?'并列':num(result.percentile)+'%')+'</span><span>'+
          num(result.metric,result.metricKey==='skills'||result.metricKey.endsWith('Rate')?2:1)+(result.metricKey.endsWith('Rate')?'%':'')+'</span></button>';
      }).join('')+'</div><p>点选一行即可按该等级重新评估。未填的副技能按无加成计算，超过 Lv.70 的等级仅供推演。</p>';
  }
  function suggestions(r) {
    const nextLevel=(r.fullBag?engine.levels:[10,25,30,50,60,70,80]).find(n=>n>config.level);
    const missing = engine.levels.findIndex((n,i)=>n<=config.level&&!config.subskills[i]);
    const messages=[];
    if (missing>=0) {
      const best=engine.subskills.filter(s=>s.id&&!config.subskills.includes(s.id)).map(s=>{
        const candidate=Array.from(config.subskills); candidate[missing]=s.id;
        return {name:s.name,metric:engine.evaluate(p,{...config,subskills:candidate}).metric};
      }).sort((a,b)=>b.metric-a.metric)[0];
      if (best?.metric>r.metric+.00001&&r.metric>0) messages.push('若 Lv.'+engine.levels[missing]+' 持有「'+best.name+'」，'+r.metricLabel+'可提升约 '+num((best.metric/r.metric-1)*100)+'%。');
    }
    if (nextLevel) {
      const future=engine.evaluate(p,{...config,level:nextLevel});
      const sid=config.subskills[engine.levels.indexOf(nextLevel)],skill=sid&&sub.get(sid)?.name;
      const unlock=skill?'解锁「'+skill+'」':foodLevels.includes(nextLevel)?'解锁下一档食材':'开放新副技能槽';
      if (future.valid && Math.abs(future.metric-r.metric)>.001) messages.push('Lv.'+nextLevel+' '+unlock+'，预计'+r.metricLabel+'为 '+num(future.metric,2)+(r.metricKey.endsWith('Rate')?'%':'')+'，较当前 '+pct(future.metric,r.metric)+'。');
    }
    if (!r.instant&&!r.fullBag&&r.overflowHelps>0.5&&config.checkHours>0.25) {
      const interval=Math.max(0.25,Math.round(config.checkHours*2)/4);
      const more=engine.evaluate(p,{...config,checkHours:interval});
      if (more.metric>r.metric*1.005) messages.push('白天每 '+num(interval,2)+' 小时收取一次，预计'+r.metricLabel+'变化 '+pct(more.metric,r.metric)+'。');
    }

    return messages.slice(0,1).map(text=>'<p>'+text+'</p>').join('');
  }
  // Keep trial levels separate from the editable helper, saved teams and box.
  let trial;
  function mountRoadmap(results,current) {
    const card=results.querySelector('.gv-verdict'), X=window.SleepXP;
    if(!card||!X)return;
    const c=current.config, mon=p, cap=X.cap, level=c.level;
    const history=level>=cap, simulated=level>cap;
    const low=history?1:level+1, high=history?level-1:cap;
    const options=Array.from({length:high-low+1},(_,i)=>low+i);
    const stops=options.filter(n=>n===cap||engine.levels.includes(n)||foodLevels.slice(1).includes(n));
    const label=history?'回看起点':'目标等级';
    const status=simulated?'推演':history?'已满级':'';
    if(!trial||trial.id!==mon.id||trial.level!==level) {
      trial={id:mon.id,level,choice:simulated?cap:history?stops.at(-1):stops[0]};
    }
    const bounds=()=>history?[trial.choice,level]:[level,trial.choice];
    const preview=document.createElement('details');
    preview.id='rt-roadmap';
    preview.innerHTML='<summary><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M3 18l7-7 4 4 7-9M14 6h7v7"/></svg>培养预览<span></span></summary>';
    const range=preview.querySelector('summary span');
    function setRange() {
      const [from,to]=bounds();
      range.textContent=(status?status+' · ':'')+'Lv.'+from+' → Lv.'+to;
    }
    setRange();
    card.append(preview);
    function show() {
      if(!preview.open||!preview.isConnected||preview.children.length>1)return;
      const controls=document.createElement('div');
      controls.className='rp-levels';
      controls.innerHTML=`<label>${label}<select id="rt-preview-level" aria-label="培养预览${label}">
        ${options.map(n=>'<option value="'+n+'">Lv.'+n+'</option>').join('')}</select></label>`+
        (stops.length>1?'<div role="group" aria-label="关键等级">'+stops.map(n=>
          `<button type="button" data-preview-level="${n}" aria-label="${label} ${n} 级">${n}</button>`).join('')+'</div>':'');
      const select=controls.querySelector('select');
      const out=document.createElement('div');
      out.setAttribute('aria-live','polite');
      if(options.length>1)preview.append(controls);
      preview.append(out);
      function compare(value) {
        if(!options.includes(value))return;
        trial.choice=value;
        setRange();
        select.value=value;
        for(const b of controls.querySelectorAll('button'))
          b.setAttribute('aria-pressed',Number(b.dataset.previewLevel)===value);
        const [from,to]=bounds();
        // Re-evaluate both endpoints at 24 h. A whistle suppresses even a stored full-bag setting.
        const daily=level=>engine.evaluate(mon,{...c,hours:24,fullBag:current.fullBag,level});
        const a=daily(from), b=daily(to);
        if(!a.valid||!b.valid) {
          out.innerHTML='<p>所选等级缺少基础数据，暂时无法预览。</p>';
          return;
        }
        const unlocked=[];
        for(let n=from+1;n<=to;n++){
          const i=engine.levels.indexOf(n), j=foodLevels.indexOf(n);
          if(i>=0) {
            const name=sub.get(c.subskills[i])?.name;
            unlocked.push([n,c.subskills[i]&&name?name:'副技能未选，按无加成计算']);
          }
          if(j>=0) {
            const [id,count]=mon.ingredients[n][c.slots[j]];
            unlocked.push([n,foodImg(id)+foods[id]+' × '+count+(b.foodExtra?'（EX 平均另加 '+b.foodExtra+'）':'')]);
          }
        }
        const lines=unlocked.length?'<div class="rp-list"><b>新解锁</b><div>'+unlocked.map(([n,text])=>
          `<div><span>Lv.${n}</span>${text}</div>`).join('')+'</div></div>':'<p>这段等级没有新副技能或食材槽。</p>';
        const fields=[['total','总能量',0],['berryCount','树果数',1]];
        if(!b.fullBag)fields.push(['foodCount','食材数',1],['skills','技能次数',2]);
        else fields.push(['helps','帮忙次数',1]);
        const rows=fields.map(([key,name,digits])=>{
          const scale=10**digits;
          const diff=(Math.round(b[key]*scale)-Math.round(a[key]*scale))/scale;
          const value=(diff>0?'+':'')+num(diff,digits);
          const cls=diff>0?'rp-plus':diff<0?'rp-minus':'';
          return `<tr><th scope="row">${name}</th><td>${num(a[key],digits)}</td>
            <td>${num(b[key],digits)}</td><td class="${cls}">${value}</td></tr>`;
        }).join('');
        const note=b.fullBag?'全天满包只计树果。':c.hours===3?'按正常一天估算，不使用帮手哨。':'';
        const report=`<table aria-label="每日产出对比"><thead><tr><th scope="col">每日预计</th>
          <th scope="col">Lv.${from}</th><th scope="col">Lv.${to}</th><th scope="col">变化</th></tr></thead>
          <tbody>${rows}</tbody></table>${note?'<p>'+note+'</p>':''}${lines}`;
        if(simulated) {
          out.innerHTML=report+'<p>超过 Lv.'+cap+' 的产出为推演，暂无对应的糖果和碎片数据。</p>';
          return;
        }
        const group=['','normal','slow','legendary','mythical'][mon.expType];
        const groupName=['','普通','大器晚成','传说','幻兽'][mon.expType];
        const trait=engine.natures.find(n=>n.id===c.nature);
        const nature=trait?.up==='E'?'up':trait?.down==='E'?'down':'normal';
        const effect={up:'经验提升',down:'经验降低',normal:'经验无修正'}[nature];
        if(!group) {
          out.innerHTML=report+'<p>图鉴暂缺经验类型，无法计算成本。</p>';
          return;
        }
        const args={group,nature,level:from,goal:to};
        const cost=X.quick(args);
        const amounts=[['xp-target-candy','糖果',cost.used],['xp-target-shards','梦之碎片',cost.shards],['xp-q-need','所需经验',cost.required]];
        const price=amounts.map(([id,name,n])=>{
          const svg=document.getElementById(id)?.closest('div')?.querySelector('svg')?.outerHTML||'';
          return `<div><span>${svg}${name}</span><b>${num(n,0)}</b></div>`;
        }).join('');
        out.innerHTML=`<div class="rp-price">${price}</div>
          <p class="rp-sub">${groupName}组 · ${effect} · 刚到 Lv.${from} · 普通糖果</p>${report}`;
        if(window.openAtlasQuickTrial) {
          const apply=document.createElement('button');
          apply.id='rt-preview-quick';
          apply.type='button';
          apply.textContent='填入经验速算 →';
          apply.title='可继续调整升级剩余经验和增强倍率，已有培养计划保持不变';
          apply.onclick=()=>window.openAtlasQuickTrial(args);
          out.append(apply);
        }
      }
      select.onchange=()=>compare(Number(select.value));
      controls.onclick=event=>{
        const key=event.target.closest('button')?.dataset.previewLevel;
        if(key)compare(Number(key));
      };
      compare(trial.choice);
    }
    preview.ontoggle=show;
  }
  function renderResult() {
    const r=engine.percentile(p,config);
    renderSkillLevel(r);
    const results=get('results');
    get('share').disabled=!r.valid;
    if (!r.valid) {
      get('grade').innerHTML='<span>暂不评级</span>';
      results.innerHTML='<div class="rt-card"><h4>'+p.name+'</h4><p>'+(r.reason||'暂缺计算所需的基础数据。')+'</p></div>';
      return;
    }
    speedPreview(r);
    recipePreview(r);
    const view=AtlasGradeView.render(p,config,r);
    const foodList=Object.entries(r.ingredients||{}).filter(([,q])=>q>0)
      .map(([id,q])=>'<span>'+foodImg(id)+(foods[id]||'随机食材')+' × '+num(q)+'</span>').join('');
    const numeric=(name,value,detail)=>'<div><small>'+name+'</small><b>'+value+'</b><small>'+detail+'</small></div>';
    const total=Math.max(r.total,1);
    const parts=[[r.berryEnergy,'树果'],[r.foodEnergy,'食材'],[r.skillEnergy,'技能']];
    const period=config.hours===3?'帮手哨':config.hours===168?'每周':'每日';
    const banner=get('grade');
    banner.innerHTML=view.header;
    window.AtlasGradeEffects?.decorate(banner.querySelector('.gv-title b'),AtlasGradeView.current.g.grade);
    banner.querySelector('.gv-title b').insertAdjacentHTML('beforeend',
      '<span class="rt-jump">看结果'+glyph('down')+'</span>');
    banner.querySelector('.gv-title').insertAdjacentHTML('beforeend',
      '<span class="rt-score">'+glyph('bolt')+period+'总能量 <strong>'+num(r.total,0)+'</strong></span>');
    const speedRef=()=>{
      const base=engine.evaluate(p,{...config,nature:'neutral',subskills:['','','','','']});
      const step=n=>engine.evaluate(p,{...config,level:n});
      const later=[25,30,50,60,70,80,100].filter(n=>n>config.level);
      return '<dl>'+[['图鉴基础间隔',timer(p.seconds)],['个体面板间隔',timer(r.displayInterval)],['队伍面板间隔',timer(r.partyInterval)],['实际间隔',timer(r.interval)],['同等级无性格与副技能',timer(base.interval)],['间隔变化',pct(r.interval,base.interval)],...later.map(lv=>['Lv.'+lv+(lv>70?' 推演':''),timer(step(lv).interval)])].map(([k,v])=>'<div><dt>'+k+'</dt><dd>'+v+'</dd></div>').join('')+'</dl>';
    };
    const notes=[...new Set(r.warnings||[])].filter(note=>note&&!note.includes('副技能留空'));
    const rateNote=r.fullBag||config.hours===3?'':'<p>技能率 '+num(r.skillRate,3)+'% = 基础 '+num(r.skillName===p.skill?p.skillRate:engine.mew.find(m=>m.id===r.skillId)?.rate,3)+
      '% × 性格 '+engine.natures.find(n=>n.id===config.nature).proc+' × 副技能 '+
      num(1+(r.active.includes('skillM')?.36:0)+(r.active.includes('skillS')?.18:0),2)+' × 活动 '+(config.newYearSkills?1.25:config.skillBoost)+(r.exRate>1?' × EX '+r.exRate:'')+'。</p>'+
      '<p>'+(config.pityMode?'保底按约 '+r.pity+' 次有效帮忙推算，长期均值 '+num(r.effectiveSkillRate,3)+'%。':'未计保底。')+
      (r.instant?'随产随收不受技能蓄积限制。':'每次收取最多发动 '+r.stock+' 次。')+
      '未模拟游戏的每日动态修正和预排帮忙队列。</p>';
    const expanded=[...results.querySelectorAll('details')].map(d=>d.open);
    results.innerHTML=view.html+
      '<details class="rt-how rt-growth"><summary>各等级表现与成长预览</summary><div></div></details></section>'+
      '<div class="rt-card rt-output"><div class="rt-row"><h3>'+period+'产能</h3><span>'+(r.fullBag?'全天满包 · ':r.instant?'随产随收 · ':config.hours===3?'':'每 '+config.checkHours+' 小时收取 · ')+config.hours+' 小时估算</span></div>'+
      '<div class="rt-nums">'+numeric('树果 · 颗',num(r.berryCount),'每颗 '+num(r.unitBerry,1))+
      numeric('食材 · 份',num(r.foodCount),r.fullBag?'不采集':'食材率 '+num(r.foodRate,2)+'%')+
      numeric('技能 · 次',num(r.skills,2),r.fullBag?'不发动':'触发率 '+num(r.skillRate,2)+'%')+'</div>'+
      '<div class="rt-harvest"><span>'+berry(p)+p.fruit+' × '+num(r.berryCount)+'</span>'+foodList+'</div>'+
      '<div class="rt-row rt-total">预估能量 <b>'+num(r.total,0)+'</b></div>'+
      '<div class="rt-stacked">'+parts.map(([n])=>'<i style="width:'+Math.max(0,100*(n||0)/total)+'%"></i>').join('')+'</div>'+
      '<div class="rt-legend">'+parts.map(([n,label])=>'<span>'+label+' '+num(n,0)+'</span>').join('')+'</div>'+
      (r.skillBerries>0?'<p>技能树果折合 '+num(r.skillBerries)+' 颗，已计入技能能量。'+(r.triples?'画皮每日大成功概率约 '+num(r.triples*24/config.hours*100)+'%。':'')+'</p>':'')+
      (r.skillOutput&&config.hours!==3?'<p>'+r.skillName+' · '+period+r.skillOutput.label+'约 '+num(r.skillOutput.count)+'。</p>':'')+
      (r.fullBag?'<p>每次帮忙获得 '+r.berryQty+' 颗树果。背包容量、收取间隔与睡眠时长不影响满包产能。</p>':'<p>食材按基础能量计，技能含可折算的树果，不重复计入采集。</p>')+
      harvestPreview(r)+
      '<details class="rt-how"><summary>帮忙与技能明细</summary><dl>'+
      [['主技能',r.skillSummary],['帮忙间隔',timer(r.interval)],['预计帮忙',num(r.helps)+' 次'],['携带上限',num(r.carry)+' 个'],['满包后帮忙',num(r.overflowHelps)+' 次'],[config.pityMode?'含保底触发率':'基础触发率',num(r.effectiveSkillRate,2)+'%']].map(([t,v])=>'<div><dt>'+t+'</dt><dd>'+v+'</dd></div>').join('')+
      '</dl>'+rateNote+notes.map(note=>'<p>'+note+'</p>').join('')+'</details>'+
      '<details class="rt-how"><summary>帮忙速度与等级对照</summary>'+speedRef()+'</details></div>';
    mountRoadmap(results,r);
    presentResults(results);
    results.querySelectorAll('details').forEach((d,i)=>{d.open=!!expanded[i];});
    const growth=results.querySelector('.rt-growth');
    function renderGrowth() {
      if (growth.open&&!growth.querySelector('.rt-levels')) growth.lastElementChild.innerHTML=progression(r)+suggestions(r);
    }
    growth.ontoggle=renderGrowth;
    renderGrowth();
  }
  function update() {
    config=engine.normalize(p,{...config,newYearSkills:!!window.AtlasProductionEvent?.skills});
    const nature=engine.natures.find(n=>n.id===config.nature);
    get('nature').title=nature?.description||'';
    renderChoices(); renderSP(); settings.render(p,config); renderSave(); renderResult();
    renderMint();
    const state=snapshot();
    try {localStorage.setItem(key,JSON.stringify({...state,defaultsVersion:2}));} catch {}
    document.dispatchEvent(new CustomEvent('atlas:rating',{detail:state}));
  }

  get('share').onclick=()=>AtlasGradeArt.open(AtlasGradeView.current);
  get('grade').onclick=()=>{get('results').focus({preventScroll:true});get('results').scrollIntoView({block:'start'});};
  get('choose').onclick=()=>{specialty=''; get('query').value='';search();picker.showModal();get('query').focus();};
  get('close').onclick=()=>picker.close();
  picker.addEventListener('click',e=>{if (e.target===picker) {
    const b=picker.getBoundingClientRect();
    if (e.clientX<b.left||e.clientX>b.right||e.clientY<b.top||e.clientY>b.bottom) picker.close();
  }});
  get('query').oninput=search;
  get('query').onkeydown=e=>{if (e.key==='Enter'&&!e.isComposing) get('grid').querySelector('button')?.click();};
  get('save').onclick=()=>save(false);
  get('copy').onclick=()=>save(true);
  get('reset').onclick=()=>{previewForm=null;config=source(); renderPokemon(); update();};
  root.addEventListener('click',e=>{
    const btn=e.target.closest('button');
    if(!btn) return;
    const d=btn.dataset;
    if ('specialty' in d) {specialty=d.specialty;search();}
    if (d.pick) {
      picker.close();
      if (d.pick===p.id) return;
      const fresh=engine.ratingDefaults(byId.get(d.pick));
      for (const k of ['level','camp','favorite','bonus','energy','sleepHours','checkHours','hb','goldLocks','map','favTypes','exFood','exBerry','exChance','instant','hours','skillBoost','judge','pityMode','pityOn','seed']) fresh[k]=config[k];
      changeForm(d.pick,fresh);
    }
    if (d.sort || d.rankMode || btn.id==='sr-open-matrix') {
      const before=btn.getBoundingClientRect().top;
      const selector=d.sort?'[data-sort="'+d.sort+'"]':d.rankMode?'[data-rank-mode="'+d.rankMode+'"]':'#sr-open-matrix';
      if (d.sort) config.judge=d.sort;
      else if(d.rankMode) AtlasGradeView.mode=d.rankMode;
      else AtlasGradeView.expanded=!AtlasGradeView.expanded;
      update();
      const next=get('results').querySelector(selector);
      if(next){next.focus({preventScroll:true});window.scrollBy({top:next.getBoundingClientRect().top-before,behavior:'instant'});}
    }
    if (d.evo) evolve(d.evo);
    if (d.level) targetLevel(Number(d.level));
    if (d.target) {
      const before=btn.getBoundingClientRect().top;
      targetLevel(Number(d.target));
      const row=get('results').querySelector('[data-target="'+d.target+'"]');
      if (row) {
        row.focus({preventScroll:true});
        window.scrollBy({top:row.getBoundingClientRect().top-before,behavior:'instant'});
      }
    }
    if(d.rtSlots||d.visit){
      const offset=btn.getBoundingClientRect().top;
      if(d.rtSlots)d.rtSlots.split('-').forEach((slot,i)=>config.slots[i]=Number(slot));
      if(d.visit){
        config.instant=d.visit==='0';
        if(!config.instant)config.checkHours=Number(d.visit);
      }
      update();
      const selector=d.rtSlots?'[data-rt-slots="'+d.rtSlots+'"]':'[data-visit="'+d.visit+'"]';
      const next=root.querySelector(selector);
      if(next){next.focus({preventScroll:true});window.scrollBy({top:next.getBoundingClientRect().top-offset,behavior:'instant'});}
    }
    if (d.food) {
      const [i,j]=d.food.split('-').map(Number);
      config.slots[i]=j;update();
    }
  });
  function edit(el, commit) {
    if(el===get('skill-level')){
      previewForm=null;
      return setSkillLevel(Number(el.value));
    }
    const {key,sub}=el.dataset;
    if (sub!==undefined) config.subskills[Number(sub)]=el.value;
    else if (key) {
      let value=el.value;
      if (el.type==='checkbox') value=el.checked;
      else if (el.type==='number') {
        if (!value||!Number.isFinite(el.valueAsNumber)) {
          if (commit) el.value=config[key];
          return;
        }
        const n=Math.round(el.valueAsNumber/Number(el.step))*Number(el.step);
        value=Math.max(Number(el.min),Math.min(Number(el.max),n));
        if (!commit && value!==el.valueAsNumber) return;
        if (commit) el.value=value;
      }
      if (config[key]===value) return;
      settings.change(key,value);return;
    } else return;
    update();
  }
  root.addEventListener('input',e=>{if (e.target.type==='number') edit(e.target,false);});
  root.addEventListener('change',e=>edit(e.target,true));
  root.addEventListener('focusout',e=>{if(e.target.type==='number') edit(e.target,true);});
  window.AtlasProductionEvent?.mount(document.getElementById('lab-nav'));
  document.addEventListener('atlas:production-season',update);
  window.openRating=changeForm;
  window.getRating=snapshot;
  window.detachRating=id=>{if(uid===id||id===undefined){uid=boundId=null;renderSave();}};
  let restored;
  try {restored=JSON.parse(localStorage.getItem(key));} catch {}
  // Migrate only the old working draft. Saved box members and squads retain
  // their exact values, as do manual settings made under the new defaults.
  const previous=byId.get(String(restored?.id));
  if(previous&&restored?.config&&typeof restored.config==='object'&&!restored.defaultsVersion){
    const old=engine.defaultConfig(previous),fresh=engine.ratingDefaults(previous);
    for(const field of ['bonus','energy','skillLevel']){
      if(restored.config[field]===old[field]||restored.config[field]==null)
        restored.config[field]=field==='skillLevel'?engine.skillCap(previous,restored.config.skillId):fresh[field];
    }
  }
  if (!changeForm(restored?.id,restored?.config)) changeForm('25');
})();

;
/* scan-import.js */
// Only the launcher ships with the editor. The matching tables load on first use.
(() => {
  'use strict';
  const root=document.getElementById('rating'),launch=document.getElementById('rt-scan');
  if(!launch)return;
  const input=document.getElementById('rt-image');
  const dialog=document.createElement('dialog');
  dialog.id='scan-dialog';
  dialog.setAttribute('aria-labelledby','scan-title');
  dialog.innerHTML=`
    <div class="scan-bar">
      <div><h2 id="scan-title">截图识别</h2><p id="scan-message" role="status">仅在本机处理</p></div>
      <button type="button" id="scan-locate" hidden aria-controls="scan-content">定位待核对项</button>
      <button type="button" id="scan-close" aria-label="关闭识图"><svg width="20" height="20" viewBox="0 0 24 24" aria-hidden="true"><path d="M5 5l14 14M19 5 5 19" fill="none" stroke="currentColor" stroke-linecap="round" stroke-width="2"/></svg></button>
    </div>
    <div id="scan-content"></div>
    <div id="scan-footer">
      <button type="button" id="scan-change">换一张</button>
      <button type="button" id="scan-confirm">确认并评级</button>
    </div>`;
  document.body.appendChild(dialog);
  const get=name=>dialog.querySelector('#scan-'+name);
  const content=get('content'),confirm=get('confirm'),message=get('message');
  let serial=0,source=null;
  function release(){
    dialog.classList.remove('sc-zoom');
    if(source)URL.revokeObjectURL(source);
    source=null;
    get('locate').hidden=true;
    get('locate').onclick=null;
    confirm.onclick=content.onclick=content.onchange=content.oninput=null;
    content.replaceChildren();
  }
  function close(){
    ++serial;
    release();
    dialog.close();
  }
  function showError(title,hint){
    release();
    dialog.dataset.mode='error';
    message.textContent='仅在本机处理，当前配置未变更';
    get('title').textContent=title;
    content.innerHTML='<div class="sc-error"><p></p><button type="button" class="sc-primary">重新选择截图</button></div>';
    content.querySelector('p').textContent=hint;
    content.querySelector('button').onclick=()=>input.click();
  }
  const shotHint='请选择游戏里的宝可梦详情页截图。保留左上角头像、食材、主技能、五格副技能和底部性格，尽量使用完整竖图。';
  async function open(file){
    if(!file)return;
    const token=++serial;
    const current=()=>token===serial&&dialog.open;
    release();
    dialog.dataset.mode='loading';
    message.dataset.state='ok';
    get('title').textContent='正在识别';
    message.textContent='仅在本机处理，截图不会上传';
    content.innerHTML='<div class="sc-wait"><span></span><p>正在读取截图…</p></div>';
    if(!dialog.open)dialog.showModal();
    if(file.size>30*1024*1024)return showError('图片过大','请选择小于 30 MB 的截图。');
    if(!/^(image\/(png|jpe?g|webp|heif|heic|avif|bmp))?$/i.test(file.type))
      return showError('请选择图片','支持 PNG、JPG、WebP 等浏览器可读取的截图。');
    let pixels;
    try{
      const img=new Image();
      img.src=source=URL.createObjectURL(file);
      await img.decode();
      if(!current())return;
      const w=img.naturalWidth,h=img.naturalHeight;
      if(w<270||h/w<1.15||h/w>3.8)return showError('请使用竖屏详情图',shotHint);
      const canvas=document.createElement('canvas');
      canvas.width=Math.min(1280,w);
      canvas.height=Math.round(h*canvas.width/w);
      const ctx=canvas.getContext('2d',{willReadFrequently:true});
      ctx.imageSmoothingQuality='high';
      ctx.drawImage(img,0,0,canvas.width,canvas.height);
      pixels=ctx.getImageData(0,0,canvas.width,canvas.height);
      canvas.width=canvas.height=1;
    }catch{
      if(current())showError('无法读取这张图片','请尝试保存为 JPG 或 PNG 后重新选择。');
      return;
    }
    content.querySelector('p').textContent='正在加载识别资料…';
    try{
      await AtlasBoot.need('scan');
    }catch{
      if(current())showError('识别资料加载失败','请检查网络后重试，或刷新页面后再选择截图。');
      return;
    }
    if(!current())return;
    try{
      const layout=AtlasScanLayout.locate(pixels);
      if(!layout)return showError('没找到宝可梦详情',shotHint);
      content.querySelector('p').textContent='正在比对头像、食材和技能…';
      await new Promise(resolve=>setTimeout(resolve,25));
      if(!current())return;
      const [matches,text]=await Promise.all([AtlasScanSpecies.match(pixels,layout),AtlasScanText.read(pixels,layout)]);
      if(!current())return;
      const p=AtlasDex.find(p=>p.id===String(matches[0]?.id));
      if(!p)return showError('没能识别头像',shotHint);
      const values=await AtlasScanSlots.read(pixels,layout,p,text.levelBounds);
      if(!current())return;
      AtlasScanReview({dialog,content,get,confirm,close,source,pixels,layout,matches,text,values,p,current});
    }catch{
      if(current())showError('无法识别这张截图',shotHint);
    }
  }
  get('close').onclick=close;
  dialog.oncancel=e=>{
    e.preventDefault();
    if(dialog.classList.contains('sc-zoom'))get('zoom').click();
    else if(dialog.dataset.mode==='choose')get('back').click();
    else close();
  };
  window.addEventListener('hashchange',()=>{if(dialog.open)close();});
  get('change').onclick=launch.onclick=()=>input.click();
  input.onchange=()=>{const file=input.files?.[0];input.value='';open(file);};
  const available=()=>root.getClientRects().length&&!document.querySelector('dialog[open]');
  const hasFile=e=>Array.from(e.dataTransfer?.types||[]).includes('Files');
  root.addEventListener('dragover',e=>{
    if(!available()||!hasFile(e))return;
    e.preventDefault();e.dataTransfer.dropEffect='copy';launch.classList.add('sc-over');
  });
  root.addEventListener('dragleave',e=>{if(!root.contains(e.relatedTarget))launch.classList.remove('sc-over');});
  root.addEventListener('drop',e=>{
    launch.classList.remove('sc-over');
    if(!available()||!hasFile(e))return;
    e.preventDefault();
    open(e.dataTransfer.files[0]);
  });
  document.addEventListener('paste',e=>{
    if(!available()||e.target.closest?.('input,textarea,[contenteditable]'))return;
    const file=Array.from(e.clipboardData?.files||[]).find(f=>f.type.startsWith('image/'));
    if(file){e.preventDefault();open(file);}
  });
})();

;
/* strength.js */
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
 let axis='total', input=window.getRating?.(), page=0, pinned=null, data=[], shown=[], focus=null, score, measure, label, digits, unit, top, target, boxMode, level, mode, counters;
 const size=8;
 const duration=()=>Number(input?.config?.hours)||24;
 const noProc=k=>duration()===3&&skillAxes.has(k);
 const durationName=()=>({3:'帮手哨 3 小时',24:'每日',168:'每周'})[duration()]||duration()+' 小时';
 const axisTitle=()=>label+(fixed.has(measure)?'':' · '+durationName());
 const rounded=(n,d)=>Number(n.toFixed(d));
 const axisValue=(n,k)=>fmt(rounded(n,axes[k][1]),axes[k][1])+axes[k][2];
 const cur=()=>({...input?.config||engine.defaultConfig(dex[0]),newYearSkills:!!window.AtlasProductionEvent?.skills});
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
   return src?'<img loading="lazy" decoding="async" class="sr-photo" alt="" src="'+src+'">':'<span class="sr-photo">#'+esc(p.number)+'</span>';
 }
 function menu(r){
   const list=Object.entries(r.out.ingredients||{}).filter(([,n])=>n>0).sort((a,b)=>b[1]-a[1]);
   return list.map(([id,n])=>'<span title="'+esc(foods[id])+'">'+(art.food?.[id]?'<img loading="lazy" decoding="async" src="'+art.food[id]+'" alt="'+esc(foods[id])+'">':esc(foods[id]))+fmt(n,1)+'</span>').join('');
 }
 // Keep the reference population stable across sorts.
 // Individual choices stay on the focused species unless 'clone' is requested.
 function environment(lv,clone){
   const cfg=cur(),env={level:lv,hours:duration()};
   for(const k of ['camp','favorite','bonus','energy','sleepHours','checkHours','hb','map','favTypes','exFood','exBerry','exChance','instant','skillBoost','newYearSkills','pityMode',
     'direction','dragonCount','latiasActive','psychicCount',
     ...(clone?['subskills','nature','skillLevel','skillId','shiny','ribbon']:[])])if(cfg[k]!==undefined)env[k]=cfg[k];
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
 let dirty=true;
 const refresh=new MutationObserver(()=>{
   if(dirty&&!root.closest('[hidden]'))paint();
 });
 for(const panel of [root,root.closest('[data-atlas-view]')]){
   if(panel)refresh.observe(panel,{attributes:true,attributeFilter:['hidden']});
 }
 let subset=null;
 function paint(){
   if(root.closest('[hidden]')){dirty=true;return;}
   dirty=false;
   page=0;
   // A restored history entry from an older version may have no selected option.
   for(const k of ['mode','stage','level','role','map','target']){
     const field=by(k);
     if(field.selectedIndex<0&&field.options.length)field.selectedIndex=0;
   }
   mode=by('mode').value||'current';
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
   by('subset').hidden=!boxMode||!subset;
   const included=boxMode&&subset?helpers.filter(h=>subset.has(h.uid)):helpers;
   const source=boxMode?included.map(h=>[entries.get(String(h.id)),h]):dex.map(p=>[p,null]);
   for(const [p,h] of source){
     if(!p||stage==='last'&&p.next.length||stage==='first'&&p.previous)continue;
     if(role&&(role==='energy'?AtlasGraduation.kind(p)!=='energy':p.specialty!==role))continue;
     if(!boxMode&&by('missing').checked&&owned.has(String(p.id)))continue;
     const route=hunts.get(p.id)?.find(r=>!map||map===r.key);
     if(map&&!route)continue;
     const current=mode==='current'&&candidate?.id===p.id;
     const r=h?build(p,engine.evaluate(p,{...h.config,newYearSkills:cfg.newYearSkills,hours:duration()}),h.uid,h):current?focus:best(p,populationById.get(p.id));
     if(!r||selectedFood&&r.n<=0)continue;
     if(target&&axis!=='foodCount'&&(skillAxes.has(axis)?target!==p.skill&&target!==r.out.skillName:target!==p.type))continue;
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
   const filters=['role','stage','map','target'].filter(k=>by(k).selectedIndex>0).map(k=>window.AtlasLocale?.source?.(by(k).selectedOptions[0])??by(k).selectedOptions[0].text);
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
   shown=q?data.filter(({p,out,saved})=>[p.id,p.name,p.english,p.traditional,window.AtlasLocale?.t(p.name),...(p.aliases||[]),p.number,p.number===390?'小火猴':p.number===778?'谜拟丘 迷拟q 迷拟丘':'',p.skill,out.skillName,p.fruit,saved?.name].join(' ').toLowerCase().includes(q)):data;
   by('count').textContent=axisTitle()+'　'+(q?shown.length+' / ':'')+data.length+' 只';
   by('empty').hidden=!!shown.length;
   by('empty').textContent=boxMode&&!window.getAtlasHelpers?.()?.length?window.atlasBoxNotice?.()||'盒子里还没有宝可梦。先在评级区保存个体，再来比较。':'没有符合条件的宝可梦，请调整筛选条件。';
   by('paging').hidden=shown.length<=size;
   const total=Math.ceil(shown.length/size);
   by('page').innerHTML=Array.from({length:total},(_,i)=>opt(i,(i+1)+' / '+total)).join('');
   rows();
 }
 function describe(r){
   const {p,out}=r;
   if(measure==='foodCount'||measure==='foodEnergy'||measure==='foodRate')return menu(r)||'当前模式不采集食材';
   if(measure==='berryEnergy'||measure==='berryCount')return esc(p.fruit)+' · '+fmt(out.berryCount,1)+' 颗 · 能量 '+fmt(out.berryEnergy);
   if(skillAxes.has(measure))return esc(out.skillSummary)+' · '+(measure==='skills'?'发动率 '+fmt(out.skillRate,2)+'%':'预计 '+fmt(out.skills,2)+' 次');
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
     if(window.AtlasBoot&&!AtlasBoot.has('squads')){AtlasBoot.run('squads',()=>b.click());return}
     const ok=window.addTeamMember?.(r.p.id,r.saved?.config||r.c,r.saved?.uid);
     by('status').textContent=ok?'已将'+(r.saved?.name||r.p.name)+'加入队伍。':'';
     if(ok){b.textContent='已入队';setTimeout(()=>{b.textContent='入队'},1800);}
     return;
   }
   pinned=pinned===r.key?null:r.key;
   compare();rows();by('vs').scrollIntoView({block:'nearest'});
 };
 function reset(sorting='total'){
   subset=null;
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
   if(e.target===by('mode')){subset=null;by('stage').value='all';pinned=null;}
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
   
   paint();
 });
 document.addEventListener('atlas:rank-box',e=>{
   reset();
   subset=Array.isArray(e.detail)?new Set(e.detail):null;
   by('mode').value='box';by('stage').value='all';
   paint();
 });
 by('show-box').onclick=()=>{subset=null;pinned=null;paint()};
 document.addEventListener('atlas:box-state',()=>{if(boxMode&&!data.length)paint()});
 document.addEventListener('atlas:box',()=>{subset=null;paint()});
 setAxis('total');paint();
}
if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',boot);else boot();
})();

;
/* screening.js */
(() => {
  const by=id=>document.getElementById(id), catalog=new Map(ENCOUNTER_CATALOG.map(x=>[String(x.id),x]));
  const dex=new Map(AtlasDex.map(x=>[String(x.id),x])), engine=AtlasEval;
  const fmt=(n,d=0)=>n.toLocaleString('zh-CN',{maximumFractionDigits:d});
  const panel=document.createElement('div');
  panel.className='ls-panel';
  panel.innerHTML='<div class="ls-links"><button type="button" id="ls-toggle" aria-expanded="false" aria-controls="ls-body">值得继续抓吗？ <span>⌄</span></button><button type="button" id="ls-compare">同种排名</button><button id="ls-team" type="button">加入队伍</button></div>'+
   '<div id="ls-body" hidden><h4>下一只超过当前个体的机会</h4><div class="ls-settings"><label>产出目标<select id="ls-goal"><option value="0">优于当前</option><option value="5">至少高 5%</option><option value="10">至少高 10%</option><option value="20">至少高 20%</option><option value="30">至少高 30%</option></select></label><label><input id="ls-bonus" type="checkbox">须有帮手奖励</label></div>'+
   '<div id="ls-result" role="status"></div><p id="ls-explain"></p>'+
   '<div id="ls-hunt"><h4>去哪里遇到它</h4><div class="ls-settings"><label>卡比兽能量<input id="ls-energy" inputmode="numeric" type="text"></label><button type="button" id="ls-sync">沿用单晚速查</button></div><p id="ls-hint"></p><div id="ls-pools"></div></div><p id="ls-nodata"></p></div>';
  let state=getRating(),p,entry;
  const toggle=byPanel('toggle'),body=byPanel('body'),energy=byPanel('energy');
  function byPanel(id){return panel.querySelector('#ls-'+id)}
  const setPanel=document.createElement('details');
  setPanel.id='rt-odds';
  setPanel.innerHTML='<summary>副技能组合概率</summary>'+
    '<div class="ls-set-content"><p>最多选择 5 项，须在同一只伙伴上同时解锁。顺序不限。</p>'+
    '<div class="ls-set-actions"><button type="button" id="ls-copy">沿用当前副技能</button>'+
    '<button type="button" id="ls-reset">清空选择</button><b id="ls-count"></b></div>'+
    '<div id="ls-skills" role="group" aria-label="目标副技能"></div>'+
    '<div class="ls-set-fields"><label>金色副技能保底<select id="ls-locks">'+
      '<option value="0">无保底</option><option value="1">第 1 个</option><option value="2">前 2 个</option><option value="3">前 3 个</option></select></label>'+
      '<label>招募只数<input id="ls-trials" type="text" inputmode="numeric" value="10" maxlength="5"></label></div>'+
    '<div id="ls-chance" role="status"></div>'+
    '<p>按本站金、蓝、白副技能权重逐槽抽取，不重复。每只独立，保底设置固定。仅估算副技能，不含性格、食材或相遇概率。</p>'+
    '<p>这里的试算不会改变评级。固定或自选副技能的伙伴不适用。</p></div>';
  panel.append(setPanel);
  const chosen=new Set(),buttons=new Map();
  const targetList=byPanel('skills'),locks=byPanel('locks'),trials=byPanel('trials'),output=byPanel('chance');
  function node(tag,text){
    const el=document.createElement(tag);el.textContent=text;return el;
  }
  for(const {id,name} of engine.subskills){
    if(!id)continue;
    const btn=node('button',name);
    btn.type='button';btn.dataset.oddsSkill=id;
    btn.onclick=()=>{if(!chosen.delete(id)&&chosen.size<5)chosen.add(id);drawOdds()};
    buttons.set(id,btn);targetList.append(btn);
  }
  const percent=v=>v===0?'0%':v<.000001?'<0.0001%':v>.999999?'>99.9999%':fmt(100*v,v<.001||v>.999?4:2)+'%';
  function drawOdds(){
    if(!setPanel.open)return;
    for(const [id,btn] of buttons){
      btn.disabled=chosen.size>=5&&!chosen.has(id);
      btn.setAttribute('aria-pressed',String(chosen.has(id)));
    }
    byPanel('count').textContent=chosen.size+' / 5';
    byPanel('reset').disabled=!chosen.size;
    byPanel('copy').disabled=!state.config.subskills.some(id=>buttons.has(id));
    output.replaceChildren();
    const value=trials.value.trim().normalize('NFKC');
    const ok=/^[0-9]{1,4}$/.test(value)&&Number(value)>0;
    trials.setAttribute('aria-invalid',String(!ok));
    if(!ok){output.append(node('p','招募只数请填 1 到 9999 的整数。'));return}
    if(!chosen.size){output.append(node('p','选中目标副技能后，查看各等级的概率。'));return}
    const table=document.createElement('table');
    const head=table.createTHead().insertRow();
    for(const key of ['解锁等级','单只命中','至少一只命中'])head.append(node('th',key));
    const rows=table.createTBody();
    for(const {level,single,repeat,reason} of engine.skillSetOdds([...chosen],+locks.value,+value)){
      const tr=rows.insertRow(),title=node('th','Lv.'+level);
      title.scope='row';tr.append(title);
      if(reason){
        const cell=tr.insertCell();cell.colSpan=2;
        cell.textContent=reason==='gold'?'保底占用了所需的非金色槽位':'已解锁槽位不足';
      }else{
        tr.insertCell().textContent=percent(single);
        tr.insertCell().textContent=percent(repeat);
      }
    }
    output.append(table);
  }
  function copySkills(){
    chosen.clear();
    for(const id of state.config.subskills)if(buttons.has(id))chosen.add(id);
    locks.value=String(state.config.goldLocks||0);drawOdds();
  }
  byPanel('copy').onclick=copySkills;
  byPanel('reset').onclick=()=>{chosen.clear();drawOdds()};
  locks.onchange=trials.oninput=drawOdds;
  let initialized=false;
  setPanel.ontoggle=()=>{
    if(!setPanel.open)return;
    if(!initialized){initialized=true;copySkills()}
    else drawOdds();
  };
  function sync(){
    energy.value=by('finder-strength').value;
    renderMap();
  }
  function renderMap(){
    if(!entry)return;
    const pools=byPanel('pools'),hint=byPanel('hint');
    pools.replaceChildren();
    const key=AtlasBoot.sleep[entry.sleep];
    if(!AtlasBoot.has(key)){
      hint.textContent='正在加载相遇概率…';
      const target=entry;
      AtlasBoot.need(key).then(()=>{
        if(entry===target&&!body.hidden)renderMap();
      },()=>{
        if(entry!==target)return;
        hint.textContent='相遇概率加载失败。';
        const b=document.createElement('button');b.type='button';b.textContent='重试';b.onclick=renderMap;
        pools.replaceChildren(b);
      });
      return;
    }
    const text=energy.value.replace(/[,， ]/g,'');
    const n=Number(text),first=entry.series[0].rows;
    if(!/^\d+$/.test(text)||n>first.at(-1)[0]){
      hint.textContent='请填写 0 至 '+fmt(first.at(-1)[0])+' 的整数能量。';return;
    }
    const best=entry.series.map(({island,rows,simulated})=>{
      const row=rows.reduce((a,b)=>Math.abs(a[0]-n)<=Math.abs(b[0]-n)?a:b);
      return {island,row,simulated};
    }).sort((a,b)=>b.row[1]-a.row[1]);
    hint.textContent=entry.name+' · '+entry.sleep+' · 睡眠 100 分，按最近采样点显示单晚相遇概率。';
    for(const {island,row,simulated} of best){
      const bar=document.createElement('div');
      bar.className='ls-island';
      const title=document.createElement('span'),value=document.createElement('strong'),mark=document.createElement('small'),track=document.createElement('i');
      title.textContent=island;value.textContent=row[1].toFixed(2)+'%';mark.textContent=(simulated?'模拟':'原表')+' · '+fmt(row[0]);
      track.style.setProperty('--chance',row[1]+'%');
      bar.append(title,mark,value,track);pools.append(bar);
    }
  }
  function renderTarget(){
    const higher=Number(byPanel('goal').value),hb=byPanel('bonus').checked;
    const r=engine.screening(p,state.config,higher,hb);
    if(!r)return;
    const goal=byPanel('goal');
    for(const o of goal.options)o.disabled=o.value!=='0'&&!r.relativeAvailable;
    if(!r.relativeAvailable)goal.value='0';
    const msg=byPanel('result'),note=byPanel('explain');
    const val=document.createElement('b');val.textContent=r.probability>0&&r.probability<0.0001?'<0.01%':(100*r.probability).toFixed(2)+'%';
    msg.replaceChildren(val,'　'+fmt(r.count)+' / '+fmt(r.samples)+' 组符合');
    note.textContent=(r.relativeAvailable?'':'当前值为 0，无法按百分比提升，只比较是否更高。')+'同种、同食材组合与同等培养条件下，'+r.label+(higher&&r.relativeAvailable?'至少达到 ':'超过 ')+fmt(r.threshold,2)+(hb?' 且已解锁帮手奖励':'')+'。概率按金蓝白技能的抽取权重估算，不含遇见、捕获或抽到指定食材的概率。';
  }
  function update(){
    p=dex.get(state.id);
    entry=catalog.get(state.id.split('-')[0]);
    const dest=document.querySelector('#rt-results .rt-verdict');
    if(!dest)return;
    dest.append(panel);
    if(initialized)drawOdds();
    if(body.hidden)return;
    byPanel('hunt').hidden=!entry;
    byPanel('nodata').hidden=!!entry;
    byPanel('nodata').textContent=entry?'':'该形态没有常规岛屿相遇表。';
    renderTarget();renderMap();
  }
  toggle.onclick=()=>{
    body.hidden=!body.hidden;
    toggle.setAttribute('aria-expanded',String(!body.hidden));
    if(!energy.value)energy.value=by('finder-strength').value;
    update();
  };
  byPanel('goal').onchange=byPanel('bonus').onchange=renderTarget;
  energy.oninput=renderMap;
  energy.onblur=()=>{const v=energy.value.replace(/[,， ]/g,'');if(/^\d+$/.test(v)&&Number.isSafeInteger(+v))energy.value=fmt(+v)};
  byPanel('sync').onclick=sync;
  byPanel('team').onclick=()=>window.addTeamMember(state.id,state.config);
  byPanel('compare').onclick=()=>by('sr-matrix')?.scrollIntoView({block:'start'});
  document.addEventListener('atlas:rating',event=>{state=event.detail;update()});
  update();
})();
