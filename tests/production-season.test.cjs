'use strict';
const {test}=require('node:test');
const assert=require('node:assert/strict');
const path=require('node:path');
const root=path.resolve(process.env.ATLAS_DIST||path.join(__dirname,'..'));
const {season}=require(path.join(root,'camp-time.js'));
global.window=global;
let today='2026-12-28';
global.AtlasSeason={at:(day=today)=>season.at(day)};
for(const name of ['production-season','dex-data','kitchen-data','eval-engine','rating-sp','team-engine','team-meals','meal-trial','recipe-level'])
  require(path.join(root,name+'.js'));

const event=AtlasProductionEvent;
const p=AtlasDex.find(mon=>mon.id==='25');
const original=Object.freeze({level:30,skillLevel:2,skillBoost:1});
const close=(a,b)=>assert.ok(Math.abs(a-b)<1e-8,a+' ≠ '+b);

test('新年第一周 · 若已手选技能或 EX 加成，只算一次。临时等级不改 SP 或存档',()=>{
  event.select(1);
  const E=AtlasEval;
  const before=E.evaluate(p,original);
  const c={...original,newYearSkills:event.skills};
  const r=E.evaluate(p,c);
  close(r.skillRate,before.skillRate*season.at(today).skillRate);
  assert.equal(r.skillLevel,original.skillLevel+season.at(today).skillLevel);
  assert.ok(r.skills>before.skills);
  for(const skillBoost of [1,1.25,1.5]){
    const ex=E.evaluate(p,{...c,skillBoost,map:10001,favTypes:[p.type],exChance:true});
    close(ex.skillRate,r.skillRate);
    assert.equal(ex.exRate,1);
    assert.equal(ex.skillLevel,original.skillLevel+2);
    assert.equal(ex.config.skillBoost,skillBoost);
  }
  for(const build of [{skillLevel:r.skillCap},{skillLevel:r.skillCap-2,subskills:['lvM']}]){
    assert.equal(E.evaluate(p,{...c,...build}).skillLevel,r.skillCap);
  }
  for(const build of [{fullBag:true},{hours:3}]){
    const quiet=E.evaluate(p,{...c,...build});
    assert.equal(quiet.skillRate,0);
    assert.equal(quiet.skillLevel,original.skillLevel);
    assert.equal(quiet.total,E.evaluate(p,{...original,...build}).total);
  }
  assert.deepEqual(AtlasSP.at(p,c),AtlasSP.at(p,original));
  const rank=cfg=>E.ranks(p,cfg,['total']).total;
  const normal=rank(original),preview=rank(c);
  assert.equal(preview.value,r.total);
  assert.ok(preview.best>normal.best);
  assert.deepEqual(rank(original),normal);
  const members=[{id:p.id,config:original}];
  const team=active=>AtlasTeam.analyze(members,{newYearSkills:active,dynamicEnergy:false});
  assert.equal(team(event.skills).members[0].skillLevel,r.skillLevel);
  assert.ok(team(event.skills).totals.skills>team(false).totals.skills);
  event.select(0);
  assert.equal(team(event.skills).members[0].skillLevel,before.skillLevel);
});

test('新年第二周 · 单餐、周日大成功、食谱升级和 21 餐队伍预估一致',()=>{
  event.select(2);
  assert.equal(event.skills,false);
  const recipe=KitchenData.recipes.find(r=>r.id===1001);
  const inventory=Object.fromEntries(Object.keys(KitchenData.foods).map(k=>[k,1000]));
  const manual=Object.freeze({level:1,target:2,cap:128,mult:1.5,fill:false,bonus:0});
  const settings=event.meals(manual);
  assert.equal(settings.mult,1.25);
  const inputs=TeamMeals.normalize({...settings,inventory,choices:Array(21).fill(recipe.id),type:recipe.type});
  const plan=TeamMeals.plan({totals:{pot:0,ingredients:{},crit:0}},settings,inputs);
  for(const sunday of [false,true]){
    const critical=sunday?3:2;
    const slot=plan.slots[sunday?18:0];
    const estimate=AtlasMealTrial.estimate(recipe,{...settings,sunday},inventory,AtlasEval.foodBase);
    const forecast=AtlasRecipeLevel.forecast(recipe,{...settings,critical});
    assert.equal(estimate.plain,Math.floor(recipe.energy*1.25));
    assert.equal(estimate.extraTasty,estimate.plain*critical);
    assert.equal(estimate.extraTasty,forecast.start.strength);
    assert.equal(slot.plain*slot.mult,estimate.extraTasty);
  }
  event.select(0);
  assert.equal(event.meals(manual).mult,1.5);
});

test('选周为会话内试算，凌晨四点跨周或过期后恢复手动倍率',()=>{
  const field={value:'1.4',dataset:{},disabled:false};
  today=new Date(2027,0,4,3,59);
  event.select(2);
  event.dishField(field);
  event.dishField(field);
  assert.equal(+field.value,1.25);
  assert.equal(field.disabled,true);
  today=new Date(2027,0,4,4);
  event.sync();
  event.dishField(field);
  assert.equal(field.value,'1.4');
  assert.equal(field.disabled,false);
  assert.equal(event.cooking,false);
  event.select(1);
  today='2027-01-10';
  event.sync();
  assert.equal(event.skills,true);
  today='2027-01-11';
  event.sync();
  assert.equal(event.skills,false);
  event.select(2);
  assert.equal(event.cooking,false);
  assert.equal(event.dish,1);
});
