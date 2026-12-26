'use strict';
const {test}=require('node:test');
const assert=require('node:assert/strict');
const path=require('node:path');
const root=path.resolve(process.env.ATLAS_DIST||path.join(__dirname,'..'));
global.window=global;
for(const name of ['dex-data','kitchen-data','eval-engine','team-meals'])require(path.join(root,name+'.js'));
const M=TeamMeals;
const plan=(values,ingredients={})=>{
  const c=M.normalize(values);
  const p=M.plan({totals:{pot:0,crit:0,ingredients}},{camp:false,bonus:0},c);
  return {p,c};
};
const apple=1001,appleKey=M.menu.get(apple).ingredients[0][0];
const picks=(...ids)=>Array.from({length:21},(_,i)=>ids[i]??-1);

test('队伍料理 · 逐餐缺口按当餐前可用量取整，之后产出不能倒填，未做成不占库存或补给',()=>{
  const {p}=plan({choices:picks(apple,apple,apple),inventory:{[appleKey]:6}},{[appleKey]:1.5});
  assert.deepEqual(p.slots[0].unmet,[[appleKey,1]]);
  assert.equal(p.slots[0].plain,0);
  assert.equal(p.slots[1].r.id,apple);
  assert.deepEqual(p.slots[2].unmet,[[appleKey,7]]);
  assert.ok(p.slots.every(s=>!s.missing.length));
  assert.equal(p.mealCount,1);
  assert.equal(p.mean,p.slots[1].expected);
  assert.equal(p.used[appleKey-1],7);
  assert.equal(p.left[appleKey-1],9.5);
  assert.ok(p.short.every(n=>n===0));
});

test('队伍料理 · 每道食谱缺料明细与补货模式一一对应，不改变需求和期望能量算法',()=>{
  for(const r of KitchenData.recipes){
    const settings={choices:picks(r.id),type:r.type,bottomless:true};
    const {p}=plan(settings),{p:refilled}=plan({...settings,mode:'always'});
    assert.deepEqual(p.slots[0].unmet,r.ingredients,r.name);
    assert.equal(p.mean,0);
    assert.deepEqual(refilled.slots[0].missing,p.slots[0].unmet);
    assert.equal(refilled.slots[0].unmet,undefined);
    assert.equal(refilled.mealCount,1);
    assert.ok(refilled.mean>0);
    assert.equal(refilled.short.reduce((a,b)=>a+b,0),r.size);
  }
});

test('队伍料理 · 锁定本周菜单保留手选食谱、跳过与暂时不可做的餐次，不原地修改配置',()=>{
  const {p,c}=plan({choices:picks(1026,apple,0,-1,2007),inventory:{[appleKey]:14}});
  const before=JSON.stringify(c);
  const newChoices=M.lockSchedule(c,p);
  assert.equal(JSON.stringify(c),before);
  assert.deepEqual(newChoices.slice(0,5),[1026,apple,apple,-1,2007]);
  assert.equal(p.slots[0].reason,'食材不足');
  assert.equal(p.slots[4].reason,'非本周类别');
  assert.equal(p.slots[4].unmet,undefined);
  assert.equal(plan({...c,choices:newChoices}).p.mean,p.mean);
  const {p:noPot,c:small}=plan({choices:picks(apple),cap:6,mode:'always'});
  assert.equal(noPot.slots[0].reason,'锅容量不足');
  assert.equal(noPot.slots[0].unmet,undefined);
  assert.equal(M.lockSchedule(small,noPot)[0],apple);
});

test('队伍料理 · 跳过和散装模式不虚报指定食谱缺口，切换后仍保留用户选项',()=>{
  for(const mode of ['fill','skip']){
    const {p,c}=plan({choices:picks(apple,0),mode,inventory:{[appleKey]:7}});
    assert.equal(p.slots[0].unmet,undefined);
    assert.equal(p.slots[0].reason,'当前模式不使用食谱');
    assert.equal(M.lockSchedule(c,p)[0],apple);
    assert.equal(p.mealCount,mode==='fill'?1:0);
  }
});
