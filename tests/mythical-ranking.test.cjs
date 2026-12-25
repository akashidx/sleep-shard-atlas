'use strict';
const test=require('node:test');
const assert=require('node:assert/strict');
const path=require('node:path');
const source=path.resolve(process.env.ATLAS_DIST||path.join(__dirname,'..'));
global.window=global;
for(const name of ['dex-data','eval-engine','graduate-rules','grade-view','skill-data']){
  require(path.join(source,name+'.js'));
}
const E=AtlasEval,V=AtlasGradeView,G=AtlasGraduation;
const byId=id=>AtlasDex.find(p=>p.id===String(id));
const darkrai=byId(491),mew=byId(151);
const subskills=['fruitS','helperBonus','speedM','skillM','speedS'];

test('达克莱伊与梦幻保留中性性格名，任何性格输入都不改变产量、同种名次或毕业判定',()=>{
  const neutralNames=['neutral','Hardy','Docile','Bashful','Quirky','Serious'];
  for(const p of [darkrai,mew]){
    assert.equal(E.neutralOnly(p),true);
    assert.deepEqual(E.naturesFor(p).map(n=>n.id).sort(),[...neutralNames].sort());
    const c={...E.ratingDefaults(p),level:80,subskills};
    const neutral=E.evaluate(p,c),ranks=E.ranks(p,c),verdict=G.evaluate(p,c);
    for(const row of Object.values(ranks))assert.equal(row.samples,6188);
    for(const n of E.natures){
      const expected=neutralNames.includes(n.id)?n.id:'neutral';
      assert.equal(E.natureFor(p,n.name).id,expected);
      const input={...c,nature:n.id},out=E.evaluate(p,input);
      assert.equal(out.config.nature,expected);
      for(const metric of Object.keys(E.judgeOptions))assert.equal(out[metric],neutral[metric],p.name+' '+n.id+' '+metric);
      assert.deepEqual(E.ranks(p,input),ranks);
      assert.deepEqual(G.evaluate(p,input),verdict);
    }
  }
});

test('达克莱伊 Lv.80 分享图按 6188 种副技能组合排名，树果并列第一，总能量第 12',()=>{
  const c={...E.ratingDefaults(darkrai),level:80,nature:'Bashful',subskills,
    slots:[2,1,4],skillLevel:7,hb:4,camp:true,instant:true,judge:'total'};
  const r=E.percentile(darkrai,c);
  V.render(darkrai,c,r);
  const share=V.shareData(V.current,['total','berryEnergy']);
  assert.equal(share.c.nature,'Bashful');
  assert.equal(share.g.grade,'地上最強');
  assert.equal(share.g.rawGrade,'金帮超级毕业');
  assert.equal(share.g.graduated,true);
  assert.deepEqual(share.g.strongest.map(x=>[x.key,x.fullBag,x.rank,x.samples,x.hit]),[
    ['total',true,1,6188,true],['berryEnergy',false,1,6188,true]
  ]);
  assert.equal(share.g.rank,1);
  assert.equal(Math.round(share.r.total),527625);
  const {total,berryEnergy}=share.ranks;
  assert.deepEqual([total.samples,total.rank,total.ties,total.denseRank],[6188,12,19,3]);
  assert.deepEqual([berryEnergy.samples,berryEnergy.rank,berryEnergy.ties],[6188,1,121]);
  assert.equal((total.rank*100/total.samples).toFixed(2),'0.19');
  // 五层帮手奖励和速度 M 已达到间隔缩短上限，换下速度 S 后能保留原速度。
  const alternate=V.shareData({...V.current,c:{...c,subskills:[...subskills.slice(0,4),'skillS']}},['total']);
  assert.equal(alternate.r.interval,share.r.interval);
  assert.equal(Math.round(alternate.r.total),543901);
  assert.deepEqual([alternate.ranks.total.rank,alternate.ranks.total.ties],[1,2]);
});

test('普通和幻之宝可梦交替评级时，副技能组合及本职效率档各用自己的性格范围',()=>{
  const regular=byId(26);
  assert.equal(E.neutralOnly(regular),false);
  assert.equal(E.naturesFor(regular).length,26);
  assert.equal(E.natureFor(regular,'Brave').speed,.9);
  const cases=[[26,154700,18],[491,6188,6],[282,154700,63],[151,6188,9]];
  for(const [id,samples,tiers] of [...cases,...cases.slice().reverse()]){
    const p=byId(id),c={...E.ratingDefaults(p),level:80,subskills,nature:'Brave'};
    const r=E.percentile(p,c);
    assert.equal(r.samples,samples,p.name);
    assert.equal(r.graduation.total,tiers,p.name);
    assert.equal(r.graduation.factors.paceNature,samples===6188?1:.9,p.name);
  }
});

test('幻之宝可梦锁金仍按抽取权重计算，全部并列时不生成百分位',()=>{
  for(const p of [mew,darkrai]){
    const c={...E.ratingDefaults(p),level:25,instant:true,judge:'helps'};
    // 两槽中抽到帮手奖励即可提升至少 5%。一锁时先抽七个金技能之一，
    // 若未抽中，第二槽剩余权重为 200 − 4。两锁时两槽均在七个金技能里抽。
    for(const [goldLocks,samples,count,probability] of [[1,91,16,1/7+6/7*4/196],[2,21,6,2/7]]){
      const result=E.screening(p,{...c,goldLocks},5,true);
      assert.equal(result.samples,samples);
      assert.equal(result.count,count);
      assert.ok(Math.abs(result.probability-probability)<1e-10);
    }
    const {skillRate}=E.ranks(p,{...c,goldLocks:2},['skillRate']);
    assert.equal(skillRate.ties,21);
    assert.equal(skillRate.rank,null);
    assert.equal(skillRate.percentile,null);
  }
});
