'use strict';
const {test}=require('node:test');
const assert=require('node:assert/strict');
const path=require('node:path');
const root=path.resolve(process.env.ATLAS_DIST || path.join(__dirname,'..'));
global.window=global;
for(const name of ['dex-data','kitchen-data','eval-engine','restock'])require(path.join(root,name+'.js'));
const {slotAmounts,matchesSlot}=require(path.join(root,'dex.js'));
const {nextServing,potLevels}=require(path.join(root,'kitchen.js'));
const {coverageTime,project,population,shortage,suggest}=AtlasRestock;

test('料理 · 扩锅等级、睡姿目标、单次梦碎和跨级预算',()=>{
  const rows=potLevels();
  assert.equal(rows.length,25);
  assert.deepEqual(rows[0],{level:1,styles:0,capacity:21,cost:0,total:0});
  const goals=[35,70,110,150,190,240,290,340,390,450,510,570];
  const costs=[1200,2700,4100,6600,8600,13300,15300,15700,18100,22000,38000,59000,
    89000,127000,190000,260000,340000,440000,560000,720000,950000,1200000,1450000,1750000];
  for(const [i,r] of rows.entries()) {
    if (!i) continue;
    assert.equal(r.level,i+1);
    assert.equal(r.styles,goals[Math.floor((i-1)/2)]);
    assert.equal(r.capacity,rows[i-1].capacity+(i<=6?2:3));
    assert.equal(r.cost,costs[i-1]);
    assert.equal(r.total-rows[i-1].total,r.cost);
  }
  assert.equal(rows[24].capacity,87);
  assert.equal(rows[24].total,8280600);
  assert.equal(rows[24].total-rows[22].total,3200000);
});

test('图鉴 · 逐只核对所有食材和 3 个等级的可选数量，三槽都有必须同时满足',()=>{
  for(const p of AtlasDex) for(const key of Object.keys(KitchenData.foods)) {
    const id=Number(key);
    const expected=[1,30,60].map(lv=>Object.fromEntries(p.ingredients[lv])[id]||0);
    assert.deepEqual(slotAmounts(p,id),expected,p.name);
    assert.equal(matchesSlot(p,id,''),expected.some(n=>n>0));
    assert.equal(matchesSlot(p,id,'all'),expected.every(n=>n>0));
    for(const [i,lv] of ['1','30','60'].entries()) assert.equal(matchesSlot(p,id,lv),expected[i]>0);
  }
});

test('备餐 · 先预留清单再算余量，空背包不算只缺一种',()=>{
  for(const recipe of KitchenData.recipes) {
    const needed=Object.freeze(Object.fromEntries(recipe.ingredients));
    const triple=Object.freeze(Object.fromEntries(recipe.ingredients.map(([id,n])=>[id,3*n])));
    assert.equal(nextServing(recipe,triple,needed).available,2,recipe.name);
    for(const stock of [{},needed]) {
      const next=nextServing(recipe,stock,needed);
      assert.equal(next.available,0);
      assert.equal(next.shortage,recipe.size);
      assert.equal(next.oneShort,null);
    }
    for(const [id,n] of recipe.ingredients) {
      const stock=Object.freeze({...triple,[id]:2*n-1});
      const next=nextServing(recipe,stock,needed);
      assert.equal(next.available,0);
      assert.equal(next.shortage,1);
      assert.equal(next.oneShort,id);
      assert.deepEqual(shortage(needed,stock,needed),{[next.oneShort]:next.shortage});
      if (recipe.ingredients.length>1) {
        const other=recipe.ingredients.find(([food])=>food!==id)[0];
        assert.equal(nextServing(recipe,{...stock,[other]:0},needed).oneShort,null);
      }
    }
  }
});

test('补货 · 保留独立食材的缺口，不用其他食材的富余抵消，向上取整到天',()=>{
  const helpers=Object.freeze([{qty:{1:220,2:1.5}},{qty:{2:1}}]);
  assert.deepEqual(coverageTime({1:1,2:5},helpers),{days:2,bottleneck:'2',uncovered:[]});
  assert.deepEqual(coverageTime({1:1,2:6},helpers),{days:3,bottleneck:'2',uncovered:[]});
  assert.deepEqual(coverageTime({1:1,2:5,3:1},helpers),{days:null,bottleneck:null,uncovered:['3']});
  assert.deepEqual(coverageTime({1:2,2:3},[]),{days:null,bottleneck:null,uncovered:['1','2']});
  assert.deepEqual(coverageTime({},helpers),{days:0,bottleneck:null,uncovered:[]});
});

test('补货 · 每个食谱用试排结果复算，预计备齐日为第一天能填满全部缺口的日子',()=>{
  for(const recipe of KitchenData.recipes) {
    const gaps=Object.fromEntries(recipe.ingredients.map(([k,n])=>[k,5*n]));
    const picks=suggest(population(gaps,null,60),gaps,3);
    const eta=coverageTime(gaps,picks);
    if (eta.uncovered.length) {
      assert.equal(eta.days,null);
      for(const key of eta.uncovered) assert.ok(!picks.some(h=>h.qty[key]>0));
    } else {
      assert.equal(project(gaps,picks,eta.days).missing,0,recipe.name);
      assert.ok(project(gaps,picks,eta.days-1).remaining[eta.bottleneck]>0,recipe.name);
    }
  }
});
