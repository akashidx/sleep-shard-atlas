const {test}=require('node:test');
const assert=require('node:assert/strict');
const path=require('node:path');
const root=path.resolve(process.env.ATLAS_DIST||path.join(__dirname,'..'));
global.window=global;
for(const file of ['dex-data','kitchen-data','eval-engine','restock'])require(path.join(root,file+'.js'));
const {shortage,project,choices,suggest,population}=AtlasRestock;

test('补货 · 已预留的食材不会再分给下一份，也不会重复计入先前缺口',()=>{
  assert.deepEqual(shortage({1:7,2:12,3:3},{1:10,2:0,3:12},{1:8,2:2}),{1:5,2:12});
  assert.deepEqual(shortage({1:11,2:1},{1:11,2:2}),{});
});

test('补货 · 每轮只计仍缺的部分，同一帮手不会用两种食材组合占两个位置',()=>{
  const pool=[{key:'a',qty:{1:99}},{key:'a',qty:{2:5}},{key:'b',qty:{2:3,1:4}},{key:'c',qty:{2:1.2}},{key:'d',qty:{1:30}}];
  const gaps={1:5,2:8};
  const picks=suggest(pool,gaps,1);
  assert.deepEqual(picks.map(h=>h.key),['b','a','d']);
  assert.equal(project(gaps,picks,1).missing,0);
  assert.equal(project(gaps,picks.slice(0,1),1).missing,6);
  assert.equal(choices(pool,gaps,new Set(),1,'2')[0].key,'a');
  assert.equal(suggest(pool,gaps,3).length,1);
});

test('补货 · 全图鉴 81 份配方 × 3 个等级，逐轮与独立计算的缺口下降值比较',()=>{
  for(const level of [30,60,70])for(const recipe of KitchenData.recipes){
    const gaps=Object.fromEntries(recipe.ingredients);
    const pool=population(gaps,null,level);
    const chosen=suggest(pool,gaps,1);
    assert.ok(chosen.length>0&&chosen.length<=5);
    assert.equal(new Set(chosen.map(h=>h.key)).size,chosen.length);
    const need={...gaps};
    const used=new Set();
    for(const helper of chosen){
      const fill=h=>Object.entries(need).reduce((a,[id,n])=>a+Math.min(n,h.qty[id]||0),0);
      assert.equal(fill(helper),Math.max(...pool.filter(h=>!used.has(h.key)).map(fill)));
      assert.ok(fill(helper)>0);
      for(const k in need)need[k]=Math.max(0,need[k]-(helper.qty[k]||0));
      used.add(helper.key);
    }
    assert.ok(Math.abs(project(gaps,chosen,1).missing-Object.values(need).reduce((a,b)=>a+b,0))<1e-7);
  }
});

test('补货 · 盒中保留不同个体的等级和食材组合，只折算一天并保持配置不变',()=>{
  const p=AtlasDex.find(x=>x.id==='1');
  const box=[{uid:'one',id:p.id,config:{...AtlasEval.defaultConfig(p),level:20,hours:3}},{uid:'two',id:p.id,config:{...AtlasEval.defaultConfig(p),level:60,hours:168,slots:[0,1,2]}}];
  const raw=JSON.stringify(box);
  const pool=population({9:100},box,60);
  assert.equal(pool.length,2);
  for(let i=0;i<box.length;i++)assert.deepEqual(pool[i].qty,AtlasEval.evaluate(p,{...box[i].config,hours:24}).ingredients);
  assert.equal(raw,JSON.stringify(box));
});
