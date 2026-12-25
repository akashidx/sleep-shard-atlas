// Run directly with ATLAS_DIST=<static output directory>, or copy into tests/.
'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const path = require('node:path');
const source = path.resolve(process.env.ATLAS_DIST || path.join(__dirname,'..'));
global.window = global;
for(const name of ['dex-data','eval-engine','graduate-rules','grade-view','skill-data']){
  require(path.join(source,name+'.js'));
}
const E=window.AtlasEval, V=window.AtlasGradeView, G=window.AtlasGraduation;
const dex=window.AtlasDex;
const byId=id=>dex.find(p=>p.id===String(id));
const config=(id,patch)=>({...E.ratingDefaults(byId(id)),...patch});
function near(a,b){
  assert.ok(Number.isFinite(a)&&Number.isFinite(b)&&Math.abs(a-b)<1e-8*Math.max(1,Math.abs(a),Math.abs(b)),a+' != '+b);
}
const allSkills=E.subskills.filter(s=>s.id);
const gold=allSkills.filter(s=>s.rarity==='金');
const natures=E.natures.filter(s=>s.id!=='neutral');
const axes=Object.keys(E.judgeOptions);

test('all species have consistent skill ceilings and conserve totals across daily, weekly and whistle modes',()=>{
  assert.ok(dex.length>=257);
  const {table,lookup}=window.SleepSkills;
  for(const p of dex){
    const record=table[lookup[p.id]];
    assert.equal(record.name,p.skill,p.name);
    const c={...E.ratingDefaults(p),level:70,nature:'Adamant',subskills:['fruitS','speedM','ingM','skillM','invM'],hb:4};
    const daily=E.evaluate(p,c);
    assert.ok(daily.valid,p.name);
    assert.equal(daily.skillCap,record.levels.length,p.name);
    assert.equal(daily.skillLevel,daily.skillCap);
    const week=E.evaluate(p,{...c,hours:168});
    const whistle=E.evaluate(p,{...c,hours:3});
    for(const result of [daily,week,whistle]){
      for(const k of axes)assert.ok(Number.isFinite(result[k])&&result[k]>=0,p.name+' '+k);
      near(result.total,result.foodEnergy+result.berryEnergy+result.skillEnergy);
      near(result.foodCount,Object.values(result.ingredients).reduce((s,n)=>s+n,0));
      near(result.foodEnergy,Object.entries(result.ingredients).reduce((s,[k,v])=>s+E.foodBase[k]*v,0)*1.95);
      near(result.helps,result.normalHelps+result.overflowHelps);
    }
    for(const k of ['total','foodCount','berryCount','skills','helps'])near(week[k],daily[k]*7);
    assert.equal(whistle.skills,0);
    assert.equal(whistle.skillEnergy,0);
    assert.ok(Number.isInteger(whistle.berryCount));
    assert.ok(Object.values(whistle.ingredients).every(Number.isInteger));
  }
});

test('invariant zero metrics cannot count equal outcomes as improvements or invent a percentile',()=>{
  const p=byId(3),c=config(3,{judge:'skillEnergy'});
  for(const improvement of [0,5,10,20,30]){
    const result=E.screening(p,c,improvement);
    assert.equal(result.probability,0);
    assert.equal(result.count,0);
    assert.equal(result.samples,17000);
    assert.equal(result.relativeAvailable,false);
  }
  const value=E.percentile(p,c);
  assert.equal(value.percentile,null);
  assert.equal(value.rank,null);
  assert.equal(value.ties,value.samples);
  assert.equal(value.percentile,E.ranks(p,c,['skillEnergy']).skillEnergy.percentile);
});

test('zero whistle food still compares strictly higher outcomes when other natures collect food',()=>{
  const p=byId(27),c=config(27,{hours:3,level:1,nature:'Adamant',judge:'foodCount'});
  assert.equal(E.evaluate(p,c).foodCount,0);
  const getCount=n=>E.evaluate(p,{...c,nature:n.id}).foodCount;
  const higher=natures.filter(n=>getCount(n)>0).length;
  assert.ok(higher>0&&higher<25);
  const r=E.screening(p,c,10);
  assert.equal(r.count,higher);
  near(r.probability,higher/25);
});

test('whistle metrics and selected branch effects agree with the displayed settings',()=>{
  const p=byId(151);
  for(const id of ['21','2','13']){
    const c=config(151,{skillId:id,judge:'skillRate'});
    const normal=E.evaluate(p,c);
    assert.equal(normal.skillLevel,8);
    assert.equal(normal.effectLevel,id==='21'?6:7);
    assert.ok(normal.skillSummary.includes(normal.skillName+' Lv.'+normal.effectLevel));
    const whistle=E.evaluate(p,{...c,hours:3});
    assert.equal(whistle.config.judge,'total');
    assert.equal(whistle.metricKey,'total');
    assert.equal(whistle.skillRate,0);
  }
});

test('the 12 same-species axes match independently enumerated nature and skill pairs',()=>{
  assert.equal(natures.length,25);
  assert.equal(allSkills.length,17);
  assert.equal(axes.length,12);
  const p=byId(392),c=config(392,{level:30,nature:'Brave',subskills:['fruitS','speedM'],slots:[0,1,0],hb:1});
  const pool=[];
  for(let i=0;i<allSkills.length;i++)for(let j=i+1;j<allSkills.length;j++)for(const n of natures){
    pool.push(E.evaluate(p,{...c,nature:n.id,subskills:[allSkills[i].id,allSkills[j].id]}));
  }
  const actual=E.ranks(p,c);
  for(const k of axes){
    const v=E.evaluate(p,c)[k],tol=Math.max(1,v)*1e-10;
    const sorted=pool.map(row=>row[k]).sort((a,b)=>a-b);
    const lower=sorted.filter(x=>x<v-tol).length;
    const better=sorted.filter(x=>x>v+tol).length;
    const ties=pool.length-lower-better;
    const row=actual[k];
    assert.equal(row.samples,pool.length,k);
    assert.equal(row.better,better,k);
    assert.equal(row.lower,lower,k);
    assert.equal(row.ties,ties,k);
    assert.equal(row.rank,ties===pool.length?null:better+1,k);
    near(row.best,sorted.at(-1));
    near(row.reference,(sorted[sorted.length/2-1]+sorted[sorted.length/2])/2);
    if(ties!==pool.length)near(row.percentile,(lower+ties*.5)*100/pool.length);
    assert.equal(E.percentile(p,{...c,judge:k}).rank,row.rank);
  }
});

test('relative improvements respect weighted order, gold locks and helping bonus',()=>{
  const p=byId(3);
  for(const goldLocks of [0,1,2]){
    const c=config(3,{level:25,nature:'Quiet',subskills:['helperBonus','invS'],goldLocks,judge:'foodEnergy'});
    const before=E.evaluate(p,c).foodEnergy;
    const threshold=before*1.05;
    const keys=new Set(),better=new Set();
    let probability=0;
    const first=goldLocks?gold:allSkills;
    const sum=x=>x.reduce((s,p)=>s+p.weight,0);
    for(const a of first){
      const seconds=(goldLocks===2?gold:allSkills).filter(b=>b.id!==a.id);
      for(const b of seconds)for(const n of natures){
        const pair=[a.id,b.id],key=[...pair].sort().join('.')+'.'+n.id;
        keys.add(key);
        if(!pair.includes('helperBonus'))continue;
        const value=E.evaluate(p,{...c,subskills:pair,nature:n.id}).foodEnergy;
        if(value>=threshold-1e-8){
          better.add(key);
          probability+=a.weight/sum(first)*b.weight/sum(seconds)/25;
        }
      }
    }
    const result=E.screening(p,c,5,true);
    assert.equal(result.samples,keys.size);
    assert.equal(result.count,better.size);
    near(result.threshold,threshold);
    near(result.probability,probability);
  }
});

test('energy families default to total, while changing the ranking axis never changes graduation',()=>{
  for(const id of [252,253,254,390,391,392,778]){
    assert.equal(G.kind(byId(id)),'energy');
    assert.equal(E.evaluate(byId(id),config(id)).metricKey,'total');
  }
  const c=config(392,{level:70,nature:'Adamant',subskills:['fruitS','ingM','speedM','skillM','invM'],hb:4});
  const p=byId(392);
  for(const judge of axes){
    const result=E.percentile(p,{...c,judge});
    assert.equal(result.samples,59500);
    assert.equal(result.graduation.rawGrade,'超级毕业');
    assert.equal(result.graduation.grade,'地上最強');
    assert.equal(result.metricKey,judge);
  }
});

test('individual shares use fixed favorite field bonus and retain the selected teammate count without mutating the form',()=>{
  for(const id of [3,25,151,392,491,778]){
    const p=byId(id),c=E.normalize(p,config(id,{map:0,bonus:0,favorite:false,hb:4,level:60,subskills:['helperBonus','speedM','ingM']}));
    const snapshot=JSON.stringify(c);
    const r=E.percentile(p,c);
    V.render(p,c,r);
    const share=V.shareData(V.current);
    assert.equal(share.c.favorite,true);
    assert.equal(share.c.bonus,95);
    assert.equal(share.c.hb,4);
    assert.ok(share.r.active.includes('helperBonus'));
    assert.equal(share.r.reduction,35);
    const expected=E.evaluate(p,{...c,bonus:95,favorite:true});
    near(share.r.total,expected.total);
    near(share.r.berryCount,expected.berryCount);
    assert.equal(JSON.stringify(c),snapshot);
    if(E.canFullBag(p)){
      const full=V.shareData({...V.current,c:{...c,fullBag:true}});
      assert.equal(full.r.skills,0);
      assert.equal(full.r.foodCount,0);
      near(full.r.total,full.r.berryEnergy);
      near(full.normal.total,expected.total);
    }
  }
});

test('个体分享按无限持有计算发动数、加成和同种排名，保留评级与能量的收取设定',()=>{
  const p=byId(282);
  function share(patch){
    const c=E.normalize(p,config(282,{level:70,checkHours:12,carryBase:1,hb:3,nature:'Careful',
      subskills:['speedM','skillM','helperBonus','invL','ingM'],...patch}));
    V.render(p,c,E.percentile(p,c));
    const before=structuredClone(V.current.c);
    const d=V.shareData(V.current);
    assert.deepEqual(V.current.c,before);
    assert.ok(V.current.bonuses.some(([k])=>k==='技能发动率'));
    assert.ok(!d.bonuses.some(([k])=>k==='技能发动率'||k==='技能次数'));
    assert.equal(d.r.instant,c.instant);
    near(d.r.total,E.evaluate(p,d.c).total);
    return d;
  }
  const day=share({instant:false});
  const projected={...day.c,instant:true,fullBag:false};
  const neutral=E.evaluate(p,{...projected,nature:'neutral',subskills:[],hb:0});
  near(day.skillCount,day.r.helps*day.r.effectiveSkillRate/100);
  assert.ok(day.skillCount>day.r.skills);
  assert.equal(Object.fromEntries(day.bonuses)['技能发动数'],V.delta(100*(day.skillCount/neutral.skills-1)));
  assert.deepEqual(Object.keys(day.ranks),['total','skills']);
  assert.deepEqual(day.ranks.skills,E.ranks(p,projected,['skills']).skills);
  assert.notEqual(day.ranks.skills.rank,V.current.ranks.skillRate.rank);
  assert.deepEqual(day.ranks.total,E.ranks(p,day.c,['total']).total);
  for(const variant of [share({carryBase:100,checkHours:.25}),share({instant:true})]){
    near(variant.skillCount,day.skillCount);
    assert.deepEqual(variant.ranks.skills,day.ranks.skills);
  }
  const weekly=share({hours:168});
  near(weekly.skillCount,day.skillCount*7);
  assert.equal(weekly.ranks.skills.rank,day.ranks.skills.rank);
  const whistle=share({hours:3});
  assert.equal(whistle.skillCount,0);
  assert.deepEqual(Object.keys(whistle.ranks),['total']);
});

test('树果型全天满包仅展示理论发动数，食材型与能量型沿用各自同种指标',()=>{
  for(const [id,keys] of [[26,['total']],[3,['total','foodEnergy']],[392,['total']]]){
    const p=byId(id),c=E.normalize(p,config(id,{level:60,fullBag:id===26,instant:false}));
    V.render(p,c,E.percentile(p,c));
    const d=V.shareData(V.current);
    assert.deepEqual(Object.keys(d.ranks),keys);
    near(d.skillCount,E.evaluate(p,{...d.c,instant:true,fullBag:false}).skills);
    if(id===26){
      assert.ok(d.skillCount>0);
      assert.equal(d.r.skills,0);
      near(d.r.total,d.r.berryEnergy);
    }
  }
});

test('所有类型的个体分享可独立选择一至两项同种排名，不改变评级或默认组合',()=>{
  for(const [id,kind] of [[26,'fruit'],[282,'skill'],[3,'food'],[392,'energy']]){
    const p=byId(id),c=E.normalize(p,config(id,{instant:false,level:65,checkHours:8}));
    const view={p,c,g:{kind}},before=JSON.stringify(view);
    const standard=V.shareData(view);
    const alone=V.shareData(view,['','skills']);
    assert.deepEqual(Object.keys(alone.ranks),['skills']);
    assert.deepEqual(alone.ranks.skills,E.ranks(p,{...alone.c,instant:true,fullBag:false},['skills']).skills);
    const pair=V.shareData(view,['foodCount','berryEnergy']);
    assert.deepEqual(Object.keys(pair.ranks),['foodCount','berryEnergy']);
    assert.deepEqual(pair.ranks,E.ranks(p,pair.c,['foodCount','berryEnergy']));
    assert.ok(!pair.ranking.options.some(key=>/skillRate/i.test(key)));
    assert.equal(pair.r.total,standard.r.total);
    assert.equal(JSON.stringify(view),before);
    assert.deepEqual(V.shareData(view).ranks,standard.ranks);
  }
});

test('分享图去除重复、不可用和空白选项，满包仍可选无限持有发动数',()=>{
  const p=byId(26);
  const share=(selection,patch={})=>V.shareData({p,c:config(26,patch),g:{kind:'fruit'}},selection);
  assert.deepEqual(share(['helps','helps']).ranking.slots,['helps','']);
  assert.deepEqual(share(['','']).ranking.slots,['total','']);
  assert.deepEqual(share(['skillRate','effectiveSkillRate']).ranking.slots,['total','']);
  const full=share(['foodCount','skills'],{fullBag:true});
  assert.deepEqual(full.ranking.slots,['','skills']);
  assert.equal(full.ranks.skills.value,full.skillCount);
  assert.ok(full.skillCount>0&&!full.ranking.options.includes('foodEnergy'));
  const whistle=share(['skills','skillEnergy'],{hours:3});
  assert.deepEqual(whistle.ranking.slots,['total','']);
  assert.ok(!whistle.ranking.options.includes('skills'));
});

test('拉帝亚斯沿用普通技能型门槛，树果数量和队友状态不干预毕业档位',()=>{
  const p=byId(380),ref=byId(282);
  for(const berry of ['fruitS','invL'])for(const latiasActive of [false,true]){
    const c=config(380,{level:60,nature:'Careful',subskills:['helperBonus','skillM',berry,'ingS','speedS'],
      latiasActive,dragonCount:latiasActive?5:1});
    const g=G.evaluate(p,c);
    assert.equal(g.kind,'skill');
    assert.deepEqual(g.thresholds,G.evaluate(ref,c).thresholds);
    assert.equal(g.grade,'金帮大毕业');
    assert.equal(g.graduated,true);
    assert.equal(g.warning,'');
    assert.equal(E.percentile(p,c).graduated,true);
  }
  const weak=G.evaluate(p,config(380,{nature:'Serious',subskills:['invL','invM','invS']}));
  assert.equal(weak.grade,'不合格');
  assert.equal(weak.graduated,false);
});

test('无专属能量参数的技能专长共用基础档，按各自同种双项名次判断地上最強，保留待填写状态',()=>{
  for(const id of [54,55,185,438]){
    const p=byId(id);
    const c=config(id,{nature:'Careful',subskills:['helperBonus','skillM','speedM']});
    const g=G.evaluate(p,c);
    assert.equal(g.kind,'skill');
    const ref=G.evaluate(byId(282),c);
    assert.deepEqual(g.thresholds,ref.thresholds);
    assert.equal(g.rawGrade,ref.rawGrade);
    assert.equal(g.rawGrade,'金帮超级毕业');
    assert.equal(g.grade,[54,185].includes(id)?'地上最強':g.rawGrade,p.name);
    assert.equal(g.graduated,true);
    assert.ok(G.evaluate(p,config(id)).pending);
  }
});

test('完整个体按自身档位判定毕业，不按种类、队友或副技能缺项划掉已有评级',()=>{
  for(const p of dex){
    for(const b of [0,1])for(const c of [0,1,2]){
      const g=G.evaluate(p,config(p.id,{level:70,nature:'Careful',slots:[0,b,c],
        subskills:['helperBonus','skillM','speedM','ingM','invL']}));
      assert.ok(!g.pending&&Number.isFinite(g.ratio)&&g.thresholds.length>0,p.name);
      assert.equal(g.warning,'',p.name);
      assert.equal(g.graduated,g.grade.endsWith('毕业')||g.grade==='地上最強',p.name);
    }
  }
});
