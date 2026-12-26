'use strict';
const {test}=require('node:test');
const assert=require('node:assert/strict');
const path=require('node:path');
const root=path.resolve(process.env.ATLAS_DIST || path.join(__dirname,'..'));
global.window=global;
for (const name of ['dex-data','kitchen-data','eval-engine','team-meals']) require(path.join(root,name+'.js'));
const trial=require(path.join(root,'meal-trial.js'));
const raw=AtlasEval.foodBase;
const apple=KitchenData.recipes.find(r=>r.id===1001);

test('单餐 · 全食谱逐项对照队伍排程，食谱等级、填充、扩锅与大成功顺序一致',()=>{
  assert.equal(trial,window.AtlasMealTrial);
  assert.deepEqual(trial.bonuses,TeamMeals.bonuses);
  const inventory=Object.fromEntries(Object.keys(KitchenData.foods).map(k=>[k,100]));
  for(const r of KitchenData.recipes) {
    for(const [level,sunday,camp,fill] of [[1,false,false,false],[30,false,true,true],[70,true,true,true]]) {
      const settings={cap:173,potMult:1.15,mult:1.3,level,sunday,camp,fill,bonus:67,pot:11,extra:19.5,rate:sunday?31:12};
      const index=sunday?18:0;
      const choices=Array(21).fill(-1);
      choices[index]=r.id;
      const cook=TeamMeals.normalize({...settings,type:r.type,choices,inventory,baseRate:12,sunRate:31});
      const plan=TeamMeals.plan({totals:{pot:33,ingredients:{},crit:0}},settings,cook);
      const slot=plan.slots[index],m=trial.estimate(r,settings,inventory,raw);
      assert.equal(slot.r.id,r.id);
      assert.equal(m.ready,true);
      assert.equal(m.base,plan.coverage.find(row=>row.id===r.id).base);
      for(const key of ['plain','filled','capacity','chance','expected']) assert.equal(m[key],slot[key],r.name+' '+key);
      assert.equal(m.extraTasty,slot.plain*slot.mult);
      assert.equal(m.potential,m.expected);
    }
  }
});
test('单餐 · 锅量或食材不够时只保留潜在收益，不能误报可做',()=>{
  const normal=trial.estimate(apple,{cap:7},{5:7},raw);
  assert.equal(normal.plain,748);
  assert.equal(normal.extraTasty,1496);
  assert.equal(normal.chance,.1);
  for (const [cap,count,gap,shortage] of [[6,7,1,0],[7,3,0,4],[6,3,1,4]]) {
    const result=trial.estimate(apple,{cap},{5:count},raw);
    assert.equal(result.expected,null);
    assert.equal(result.ready,false);
    assert.equal(result.potential,normal.expected);
    assert.equal(result.shortage,shortage);
    assert.equal(result.potGap,gap);
  }
  const sunday=trial.estimate(apple,{cap:4,sunday:true,extra:70},{5:7},raw);
  assert.equal(sunday.chance,1);
  assert.equal(sunday.expected,2244);
  assert.equal(trial.conditions({sunday:true}).chance,.3);
  assert.equal(trial.conditions({rate:99,extra:50}).chance,1);
  assert.equal(trial.conditions({rate:0}).chance,0);
});
test('单餐 · 清单先预留，从原清单试换仅释放一份，两个方案互不消耗库存',()=>{
  const bag=Object.freeze({5:17,14:5,7:3}),needed=Object.freeze({5:14,14:3});
  assert.deepEqual(trial.available(bag,needed),{5:3,14:2,7:3});
  assert.deepEqual(trial.available({5:5},needed,apple),{5:0});
  const available=Object.freeze(trial.available(bag,needed,apple));
  assert.deepEqual(available,{5:10,14:2,7:3});
  const a=trial.estimate(apple,{cap:10,fill:true},available,raw);
  const b=trial.estimate(TeamMeals.menu.get(2012),{cap:10,fill:true},available,raw);
  assert.deepEqual(a.added,{14:2,7:1});
  assert.deepEqual(b.added,{14:2});
  assert.equal(a.filler,2*raw[14]+raw[7]);
  assert.equal(b.filler,2*raw[14]);
  const only=trial.estimate(apple,{cap:20,fill:true},{5:3},raw);
  assert.deepEqual(only.missing,{5:4});
  assert.equal(only.filled,0);
});
test('单餐 · 非法值不参与计算，活动锅量取整后再叠加周日、技能与露营',()=>{
  assert.equal(trial.conditions({cap:7,potMult:1.5,sunday:true,pot:3,camp:true}).capacity,38);
  for (const settings of [{level:71},{level:0},{level:3.5},{extra:71},{bonus:101},{potMult:0},{mult:6},{cap:NaN},{rate:-1}]) {
    assert.throws(()=>trial.estimate(apple,settings,{},raw),RangeError);
  }
});
