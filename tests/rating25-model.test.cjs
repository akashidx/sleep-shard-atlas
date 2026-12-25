'use strict';
const assert=require('node:assert/strict');
const test=require('node:test');
const path=require('node:path');
const base=process.env.ATLAS_DIST||path.resolve(__dirname,'..');
global.window=global;
for(const part of ['dex-data','eval-engine','graduate-rules','grade-view','skill-data','team-engine']){
  require(path.resolve(base,part+'.js'));
}
const {AtlasEval:E,AtlasDex:dex,AtlasTeam:T}=global;
const byId=id=>dex.find(m=>m.id===String(id));
const now=(mon,options={})=>E.evaluate(mon,{...E.ratingDefaults(mon),...options});
const near=(a,b,label='')=>assert.ok(Number.isFinite(a)&&Number.isFinite(b)&&Math.abs(a-b)<1e-8*Math.max(1,Math.abs(a),Math.abs(b)),label+' '+a+' != '+b);

// Panel observations from https://sdrice.name/pokesleepcalc/zh/helpspeedcalc/ 2026-12-25.
// Its displayed rates can be truncated to three decimals, but we keep the underlying rate.
test('雷丘不同等级及 12 种帮速面板与参考读数一致',()=>{
  const p=byId(26);
  for(const [level,seconds] of [[25,2094],[30,2072],[50,1984],[60,1940],[70,1896],[100,1764]]){
    assert.equal(now(p,{level}).displayInterval,seconds);
  }
  const values=[[2085,1940,1746],[1939,1804,1624],[1793,1668,1501],[1647,1532,1379]];
  for(const [i,subskills] of [[],['speedS'],['speedM'],['speedS','speedM']].entries()){
    for(const [j,nature] of ['Bold','Hardy','Adamant'].entries()){
      const c={level:60,nature,subskills};
      const table=E.speedTable(p,c);
      assert.deepEqual(table.map(row=>row.map(v=>v.seconds)),values);
      assert.equal(table.flat().filter(row=>row.current).length,1);
      assert.equal(table[i][j].current,true);
      assert.equal(now(p,c).displayInterval,values[i][j]);
    }
  }
});

test('六种宝可梦的无修正面板、基础概率与技能概率副技能',()=>{
  for(const [id,seconds,food,skill] of [[26,1940,22.4,3.2],[25,2381,20.7,2.1],[282,2116,14.4,4.2],
    [392,2116,10.6,3.3],[3,2469,26.6,2.1],[151,2557,20,4]]){
    const p=byId(id),raw=now(p);
    assert.equal(raw.displayInterval,seconds);
    near(raw.foodRate,food);
    near(raw.skillRate,skill);
    near(now(p,{subskills:['skillM','skillS']}).skillRate,skill*1.54);
    near(now(p,{nature:'Adamant'}).foodRate,food*(id===151?1:.8));
    near(now(p,{nature:'Modest'}).foodRate,food*(id===151?1:1.2));
    near(now(p,{nature:'Sassy',skillBoost:1.5,subskills:['skillM']}).skillRate,skill*(id===151?1:1.2)*1.5*1.36);
  }
});

test('个体、队伍与实际间隔分开应用金帮上限、EX、露营和活力',()=>{
  const p=byId(26);
  const c={level:60,nature:'Hardy',subskills:['speedS','speedM','helperBonus'],hb:4,map:10001,favTypes:['电'],camp:true};
  const full=now(p,c);
  assert.equal(full.displayInterval,1532);
  assert.equal(full.partyInterval,1261);
  assert.equal(full.reduction,35);
  assert.equal(full.totalBonus,46);
  assert.equal(E.withTeammates(full,0),now(p,{...c,hb:0}).interval);
  for(const [energy,factor] of [[0,1],[1,.66],[40,.66],[41,.58],[60,.58],[61,.52],[80,.52],[81,.45],[100,.45],[150,.45]]){
    const r=now(p,{...c,energy});
    near(r.interval,1261*.9*factor/1.2);
    near(r.interval,E.withTeammates(r,4));
    assert.equal(r.displayInterval,1532);
  }
  const lead=byId(172);
  const ribbon=now(lead,{ribbon:2000,nature:'Adamant',subskills:['speedM']});
  assert.equal(ribbon.ribbon.speed,25);
  assert.equal(ribbon.displayInterval,Math.floor(lead.seconds*.882*.9*.86*.75));
});

test('EX 第一喜好加成、持有量、随机效果和帮手哨各有适用范围',()=>{
  const p=byId(9);
  const c={map:10002,favTypes:['水','火','钢'],skillLevel:1,exFood:['水'],camp:true};
  const main=now(p,c);
  assert.equal(main.exCarry,5);
  assert.equal(main.carry,Math.ceil((E.baseCarry(p)+5)*1.2));
  assert.equal(main.skillLevel,2);
  near(main.exInterval,.8);
  near(main.foodExtra,1.5);
  const second=now(p,{...c,favTypes:['妖精','水'],exFood:[],exChance:true});
  assert.equal(second.exCarry,0);
  assert.equal(second.skillLevel,1);
  near(second.skillRate,p.skillRate*1.25);
  near(second.exInterval,1);
  const other=now(p,{...c,favTypes:['飞行'],exChance:true});
  near(other.skillRate,p.skillRate);
  near(other.exInterval,1.35);
  const whistle=now(p,{...c,hours:3,exBerry:['水']});
  assert.equal(whistle.exCarry,0);
  assert.equal(whistle.foodExtra,0);
  assert.equal(whistle.skillRate,0);
  near(whistle.berryMultiplier,2.4);
  near(whistle.interval,whistle.partyInterval*.45);
});

test('场地逐颗计能量后再应用喜好，固定技能每次向上取整',()=>{
  const p=byId(26),r=now(p,{favorite:true,skillLevel:2,bonus:70});
  assert.equal(r.berryPower,107);
  assert.equal(r.unitBerry,364);
  near(r.berryEnergy,364*r.berryCount);
  near(r.skillEnergy,968*r.skills);
  const exact=now(p,{level:1,bonus:12});
  assert.equal(exact.unitBerry,28);
});

// A deliberately independent reference. Enumerate identifiable traces at
// small capacities, splitting every item and skill roll until the bag fills.
function enumerate(rolls,capacity,fruit,foodRate,skillRate,stock,drops){
  const totals={normalHelps:0,berryCount:0,foodCount:0,skills:0,discarded:0,ingredients:{}};
  function branch(left,free,procs,chance){
    if(left<=0||free<=0){
      totals.berryCount+=left*fruit*chance;
      totals.skills+=procs*chance;
      return;
    }
    totals.normalHelps+=chance;
    function advance(n,w){
      branch(left-1,free-n,procs,w*(1-skillRate));
      branch(left-1,free-n,Math.min(stock,procs+1),w*skillRate);
    }
    totals.berryCount+=fruit*chance*(1-foodRate);
    advance(fruit,chance*(1-foodRate));
    for(const [id,n] of drops){
      const w=chance*foodRate/drops.length,added=Math.min(free,n);
      totals.ingredients[id]=(totals.ingredients[id]||0)+added*w;
      totals.foodCount+=added*w;
      totals.discarded+=(n-added)*w;
      advance(n,w);
    }
  }
  const n=Math.floor(rolls);
  branch(n,capacity,0,1-(rolls-n));
  branch(n+1,capacity,0,rolls-n);
  return totals;
}

test('逐条穷举背包装满、最后一次截断、单蓄积及双蓄积的随机路径',()=>{
  const foods=[[5,1],[11,3],[7,5]];
  for(const specialty of ['技能','食材','树果','全能']){
    for(const capacity of [1,3,5]){
      const p={...byId(26),seconds:18000,specialty,skillRate:23,foodRate:42,ingredients:{1:[foods[0]],30:[foods[1]],60:[foods[2]]}};
      const c={level:60,carryBase:capacity,pityMode:false,energy:0,sleepHours:0,checkHours:24};
      const r=now(p,c),expected=enumerate(86400/15876,capacity,2,.42,.23,['技能','全能'].includes(specialty)?2:1,foods);
      for(const k of ['normalHelps','berryCount','foodCount','skills','discarded'])near(r[k],expected[k],specialty+k);
      for(const [k,x] of Object.entries(expected.ingredients))near(r.ingredients[k],x,specialty+k);
      near(r.overflowHelps,r.helps-r.normalHelps);
      assert.ok(r.discarded>0);
    }
  }
});

test('EX 食材额外掉落有两种大小，不能按均值截断',()=>{
  const p={...byId(9),seconds:18000,skillRate:23,foodRate:42,ingredients:{1:[[5,1]],30:[[11,2]],60:[[7,4]]}};
  const c={level:60,carryBase:3,pityMode:false,energy:0,sleepHours:0,checkHours:24,map:10001,favTypes:['火','水'],exFood:['水']};
  const r=now(p,c),expected=enumerate(86400/15876,3,p.berryQty,.42,.23,1,[[5,2],[5,3],[11,3],[11,4],[7,5],[7,6]]);
  for(const k of ['normalHelps','berryCount','foodCount','skills','discarded'])near(r[k],expected[k],k);
  for(const [k,x] of Object.entries(expected.ingredients))near(r.ingredients[k],x,k);
});

test('随产随收、定时收取、全天满包和帮手哨切换不混用排名缓存',()=>{
  const p=byId(26),c={...E.ratingDefaults(p),level:30,nature:'Brave',subskills:['fruitS','speedM'],pityMode:false};
  const regular=E.percentile(p,c);
  const ideal=E.percentile(p,{...c,instant:true});
  assert.ok(regular.foodCount<ideal.foodCount);
  assert.ok(regular.skills<ideal.skills);
  assert.ok(regular.berryCount>ideal.berryCount);
  near(ideal.skills,ideal.helps*p.skillRate/100);
  near(ideal.foodCount,ideal.helps*p.foodRate/100*1.5);
  near(ideal.overflowHelps,0);
  assert.notEqual(regular.reference,ideal.reference);
  assert.equal(regular.reference,E.percentile(p,c).reference);
  const full=now(p,{...c,instant:true,fullBag:true});
  assert.equal(full.instant,false);
  near(full.total,full.helps*full.berryQty*full.unitBerry);
  const whistle=now(p,{...c,hours:3,instant:true,fullBag:true});
  assert.equal(whistle.instant,false);
  assert.equal(whistle.fullBag,false);
  assert.equal(whistle.skills,0);
  assert.ok(whistle.foodCount>0);
});

test('全图鉴 × 25 种性格与极端组合，产出守恒且每周恰为每日七倍',()=>{
  assert.ok(dex.length>=260);
  for(const id of [872,873,9009])assert.ok(byId(id));
  const natures=E.natures.filter(v=>v.id!=='neutral');
  for(const p of dex)for(const [i,n] of natures.entries()){
    const c={level:[1,24,30,60,70,80,100][i%7],nature:n.id,slots:[1,30,60].map(l=>p.ingredients[l].length-1),
      subskills:['helperBonus','fruitS','ingM','skillM','speedM'],hb:i%5,camp:i%2===1,bonus:95,checkHours:i%2?24:.25,
      sleepHours:[0,8.5,24][i%3],carryBase:[1,0,150][i%3],instant:i%7===2,skillBoost:1.5,energy:[0,40,60,80,150][i%5]};
    const r=now(p,c),week=now(p,{...c,hours:168});
    assert.ok(r.valid&&week.valid,p.name);
    assert.equal(r.pity,['技能','全能'].includes(p.specialty)?Math.ceil(144000/p.seconds):78,p.name);
    near(r.helps,r.normalHelps+r.overflowHelps,p.name);
    near(r.foodCount,Object.values(r.ingredients).reduce((a,b)=>a+b,0),p.name);
    near(r.foodEnergy,Object.entries(r.ingredients).reduce((a,[id,q])=>a+q*E.foodBase[id]*1.95,0),p.name);
    near(r.total,r.foodEnergy+r.berryEnergy+r.skillEnergy,p.name);
    assert.ok(r.skills<=r.normalHelps*r.effectiveSkillRate/100+1e-8,p.name);
    for(const k of ['foodEnergy','berryEnergy','skillEnergy','total','helps','skills','foodCount','berryCount','discarded']){
      assert.ok(Number.isFinite(r[k])&&r[k]>=0,p.name+k);
      near(r[k]*7,week[k],p.name+k);
    }
  }
});

test('队伍换班的帮速面板与个体设定一致，个人 EX 和随产随收不带入队伍',()=>{
  const p=byId(26),cfg={...E.ratingDefaults(p),subskills:['helperBonus','speedM'],exChance:true,instant:true,map:10001,favTypes:['电']};
  const out=T.analyze([{id:p.id,config:cfg},{id:'25',config:{level:60,subskills:['helperBonus']}}],
    {map:10001,favTypes:['电'],startEnergy:100,dynamicEnergy:false});
  const individual=now(p,{...cfg,hb:1,exChance:false,instant:false});
  const first=out.members[0];
  near(first.skillRate,individual.skillRate);
  near(first.interval,individual.interval);
  assert.equal(first.config.instant,false);
});

test('克雷色利亚按超能力种数计算技能树果，回复活力不叠加成树果能量',()=>{
  const p=byId(488),record=SleepSkills.table[SleepSkills.lookup[p.id]];
  for(const [i,line] of record.levels.entries()){
    const pairs=[...line.matchAll(/(\d+)\+(\d+)/g)];
    assert.equal(pairs.length,5);
    for(const [j,pair] of pairs.entries()){
      const r=now(p,{skillLevel:i+1,psychicCount:j+1});
      near(r.skillBerries,r.skills*(Number(pair[1])+4*Number(pair[2])));
      near(r.skillEnergy,r.skillBerries*r.unitBerry);
      assert.ok(r.skillOutput.count>0);
    }
  }
  const values=[1,3,5].map(psychicCount=>E.percentile(p,{...E.ratingDefaults(p),psychicCount,judge:'total'}));
  assert.ok(values[0].reference<values[1].reference&&values[1].reference<values[2].reference);
  assert.equal(now(p,{hours:3}).skillBerries,0);
});

test('谜拟 Q 的大成功按首次成功累计，天数、蓄积上限、次数与技能树果守恒',()=>{
  const p=byId(778);
  const c={level:60,sleepHours:0,checkHours:24,skillLevel:6,carryBase:1,pityMode:false};
  const r=now(p,c);
  near(r.skills,p.skillRate/100);
  near(r.triples,r.skills*.185);
  near(r.skillBerries,41*(r.skills+2*r.triples));
  const always={...p,skillRate:100};
  const stock=now(always,{...c,carryBase:150});
  near(stock.skills,2);
  near(stock.triples,1-(1-.185)**2);
  const week=now(always,{...c,hours:168,carryBase:150});
  near(week.triples,stock.triples*7);
  near(week.skillBerries,stock.skillBerries*7);
  const instant=now(always,{...c,instant:true});
  assert.ok(instant.triples>stock.triples&&instant.triples<=1);
  assert.equal(now(p,{hours:3}).triples,0);
});

test('新旧评级草稿的分享图保留固定喜好及场地，团队人数和收取方式不串改',()=>{
  for(const id of [26,392,488,778,872,873,9009]){
    const p=byId(id),cfg=E.ratingDefaults(p);
    for(const k of ['exChance','instant','psychicCount'])delete cfg[k];
    assert.equal(E.normalize(p,cfg).instant,false);
    assert.equal(E.normalize(p,cfg).psychicCount,1);
    const c=E.normalize(p,{...cfg,level:70,hb:4,instant:true,psychicCount:3,map:10001,exChance:true,favTypes:[p.type]});
    const before=JSON.stringify(c);
    const r=E.percentile(p,c);
    AtlasGradeView.render(p,c,r);
    const art=AtlasGradeView.shareData(AtlasGradeView.current);
    const baseline=now(p,{...c,map:0,favorite:true,bonus:95});
    assert.equal(art.c.favorite,true);
    assert.equal(art.c.bonus,95);
    assert.equal(art.c.exChance,false);
    assert.equal(art.r.instant,true);
    assert.equal(art.c.hb,4);
    near(art.r.total,baseline.total);
    assert.equal(before,JSON.stringify(c));
  }
});

test('烈焰猴 Lv.70 四层队友金帮的 ABC 分享样本，毕业规则与实产分离',()=>{
  const p=byId(392);
  const c=E.normalize(p,{...E.ratingDefaults(p),level:70,nature:'Adamant',hb:4,slots:[0,1,2],
    subskills:['fruitS','ingM','speedM','skillM','invM']});
  AtlasGradeView.render(p,c,E.percentile(p,c));
  const share=AtlasGradeView.shareData(AtlasGradeView.current);
  assert.equal(share.g.rawGrade,'超级毕业');
  assert.equal(share.g.grade,'地上最強');
  assert.equal(share.ranks.total.samples,59500);
  assert.equal(share.ranks.total.rank,245);
  assert.equal(Math.round(share.r.total),290387);
  near(share.r.ingredients[11],share.r.ingredients[17]);
  assert.equal(share.r.active.includes('invM'),false);
  assert.equal(share.r.skills.toFixed(2),'4.00');
});

// Lv.70 public reference runs, 2026-12-25. Each row is the species id, camp
// interval before energy, ingredient %, skill %, then expected activations.
// The reference truncates percentages to .001 and uses a different day length
// in helps (rounded down and a 2.2 multiplier instead of dividing by .45).
// 参考读数中的两组达克莱伊使用了有加减的性格，单独校验去掉性格后的面板。
test('SDRice 叠加样本与达克莱伊无性格修正面板，帮速、食材率、技能率与随产随收发动数',()=>{
  const cases=[
    ['Adamant',['fruitS','speedM','speedS','skillM'],4,1.5,[
      [172,1806,16.8,4.691,4.9],[778,1050,12.24,7.14,12.9],[392,1008,8.48,6.731,12.6],
      [3,1176,21.28,4.284,6.8],[149,1092,21.12,5.303,9.2],[244,1008,14.96,4.691,8.8],
      [245,1134,22.16,5.303,8.8],[380,1176,9.12,9.995,16],[381,1176,15.84,6.12,9.8],
      [488,966,19.12,8.363,16.3],[491,1218,15.36,4.691,7.3]
    ]],
    ['Modest',['ingM','ingS','speedM','invL'],3,1.25,[
      [3,1535,49.156,2.625,3.2],[149,1425,48.787,3.25,4.3],
      [94,1206,30.676,3,4.7],[908,1425,35.111,2.75,3.6]
    ]],
    ['Careful',['skillM','skillS','speedM','fruitS'],4,1.25,[
      [778,1185,12.24,8.085,12.9],[392,1137,8.48,7.622,12.7],[244,1137,14.96,5.312,8.8],
      [245,1280,22.16,6.006,8.8],[380,1327,9.12,11.318,16.1],[381,1327,15.84,6.93,9.9],
      [488,1090,19.12,9.47,16.4],[491,1374,15.36,5.312,7.3]
    ]],
    ['Adamant',['fruitS','speedM','skillM','ingM'],4,1.25,[
      [172,1834,22.847,3.909,4],[392,1024,11.532,5.609,10.3]
    ]]
  ];
  for(const [nature,subskills,hb,skillBoost,rows] of cases){
    for(const [id,seconds,food,skill,triggers] of rows){
      const p=byId(id),cfg={level:70,nature,subskills,hb,skillBoost,camp:true,
        favorite:true,instant:true,pityMode:false,skillLevel:skillBoost===1.5?1:E.skillCap(p)};
      const r=now(p,cfg);
      if(id===491){
        near(r.interval/.45,Math.floor(p.seconds*(1-.002*69)*(skillBoost===1.5?.65:.66))/1.2);
        near(r.foodRate,19.2);
        near(r.skillRate,2.3*skillBoost*(skillBoost===1.5?1.36:1.54));
        near(r.skills,r.skillRate/100*86400/r.interval);
        near(r.foodCount,.192*r.helps*(p.ingredients[1][0][1]+p.ingredients[30][0][1]+p.ingredients[60][0][1])/3);
        continue;
      }
      assert.ok(Math.abs(r.interval/.45-seconds)<1,p.name);
      assert.ok(Math.abs(r.foodRate-food)<=.001001,p.name);
      assert.ok(Math.abs(r.skillRate-skill)<=.001001,p.name);
      near(r.skills,r.skillRate/100*86400/r.interval,p.name);
      near(r.foodCount,r.foodRate/100*r.helps*(p.ingredients[1][0][1]+p.ingredients[30][0][1]+p.ingredients[60][0][1])/3,p.name);
      // Compare activations using the other calculator's time convention.
      const displayed=Math.floor(Math.floor(86400*2.2/seconds)*r.skillRate/10)/10;
      near(displayed,triggers,p.name);
    }
  }
});

test('流星群按每名队友的树果数计产出，评级权重不混入实产',()=>{
  const p=byId(381),record=SleepSkills.table[SleepSkills.lookup[p.id]];
  for(const [i,line] of record.levels.entries()){
    const pairs=[...line.matchAll(/(\d+)\+(\d+)/g)],extra=Number(line.match(/\+(\d+)$/)[1]);
    assert.equal(pairs.length,5);
    for(const dragonCount of [1,2,3,4,5])for(const latiasActive of [false,true]){
      const r=now(p,{skillLevel:i+1,dragonCount,latiasActive,camp:true,skillBoost:1.25,subskills:['fruitS','skillM','speedM']});
      const d=Math.max(dragonCount,latiasActive?2:1),pair=pairs[d-1];
      assert.equal(r.config.dragonCount,d);
      near(r.skillBerries,r.skills*(Number(pair[1])+4*Number(pair[2])+(latiasActive?extra:0)));
      near(r.skillEnergy,r.skillBerries*r.unitBerry);
    }
  }
  const single=now(p),both=now(p,{dragonCount:5,latiasActive:true});
  near(single.skillBerries,single.skills*60);
  near(both.skillBerries,both.skills*100);
  const cfg={...E.ratingDefaults(p),judge:'total'};
  const rank=c=>E.percentile(p,{...cfg,...c}).reference;
  assert.ok(rank({})<rank({dragonCount:5,latiasActive:true}));
});

test('满活力、露营、四层金帮、喜好及活动同时开启时逐项核算能量',()=>{
  const c={level:70,nature:'Adamant',subskills:['fruitS','speedM','skillM','ingM'],hb:4,
    camp:true,skillBoost:1.25,favorite:true,instant:true,pityMode:false,bonus:95};
  for(const [id,seconds,rateFood,rateSkill,berries,unit,ingredient,power] of [
    [172,2201,.22848,.0391,3,536,90,Math.ceil(3212*1.95)],
    [392,1228,.115328,.0561,2,578,130,(30+4*5)*578]
  ]){
    const r=now(byId(id),c),helps=86400*1.2/(seconds*.45);
    const expectedFruit=helps*(1-rateFood)*berries*unit;
    const expectedFood=helps*rateFood*(1+2+4)/3*ingredient*1.95;
    const expectedSkill=helps*rateSkill*power;
    near(r.berryEnergy,expectedFruit);
    near(r.foodEnergy,expectedFood);
    near(r.skillEnergy,expectedSkill);
    near(r.total,expectedFruit+expectedFood+expectedSkill);
  }
  const p=byId(172),ex=now(p,{...c,map:10001,favTypes:['电','水','火'],exChance:true});
  near(ex.skillRate,3.91*1.25);
  assert.ok(ex.warnings.some(s=>s.includes('自选情景')));
  const single=now(p,{...c,map:10001,favTypes:['电','水','火'],exChance:true,skillBoost:1});
  near(single.skillRate,3.91);
  assert.ok(single.warnings.every(s=>!s.includes('自选情景')));
});
