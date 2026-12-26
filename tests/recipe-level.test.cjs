'use strict';
const {test}=require('node:test');
const assert=require('node:assert/strict');
const path=require('node:path');
const root=path.resolve(process.env.ATLAS_DIST||path.join(__dirname,'..'));
global.window=global;
for(const name of ['dex-data','eval-engine','kitchen-data'])require(path.join(root,name+'.js'));
const trial=require(path.join(root,'meal-trial.js')),model=require(path.join(root,'recipe-level.js'));
const {cap,milestones,forecast,gaps,nextCost}=model;
const {recipes}=KitchenData,apple=recipes.find(r=>r.id===1001);

test('实操示例只使用经验确定的下一级，不返回模糊区间或失效结果',()=>{
  const pick=opts=>model.nextExample(forecast(apple,opts),apple.name);
  assert.equal(model.nextExample(null,apple.name),null);
  assert.equal(pick({level:70,target:70}),null);
  assert.equal(pick({level:40,target:40}),null);
  assert.equal(pick({level:40,target:60}),null);
  const exact=forecast(apple,{level:40,target:60,remaining:3456,critical:3});
  const example=model.nextExample(exact,apple.name);
  assert.deepEqual(example,{level:40,name:apple.name,remaining:3456,strength:exact.start.strength});
  example.remaining=1;
  assert.equal(exact.rows[1].min,3456);
  assert.equal(pick({level:1,target:2}).remaining,1080);
});

test('食谱升级 · 与单餐共用 1–70 级能量，全部配方逐级对比普通、大成功与填锅',()=>{
  assert.equal(AtlasRecipeLevel,model);
  assert.equal(cap,70);
  assert.equal(milestones[70],13355125);
  assert.equal(trial.bonuses[70],258);
  const stock=Object.fromEntries(Object.keys(KitchenData.foods).map(k=>[k,500]));
  for(const r of recipes){
    for(const critical of [1,2,3]){
      const opt={cap:150,bonus:65.5,mult:1.43,sunday:critical===3,fill:critical!==1};
      const filler=trial.estimate(r,opt,stock,AtlasEval.foodBase).filler;
      const rows=forecast(r,{...opt,filler,critical}).rows;
      assert.equal(rows.length,cap);
      for(const row of rows){
        const testMeal=trial.estimate(r,{...opt,level:row.level},stock,AtlasEval.foodBase);
        assert.equal(row.recipeBase,testMeal.base);
        assert.equal(row.strength,critical===1?testMeal.plain:testMeal.extraTasty);
      }
    }
  }
});

test('食谱升级 · 单次跨多级、余量保留，下一次使用升级后能量',()=>{
  const {rows}=forecast(apple,{target:5});
  assert.equal(rows[0].strength,748);
  assert.deepEqual(nextCost(1),{min:1080,max:1080});
  assert.deepEqual(nextCost(69),{min:1318244,max:1318244});
  assert.deepEqual(nextCost(70),{min:0,max:0});
  assert.equal(rows[1].fewest,2);
  assert.equal(rows[1].most,2);
  assert.equal(rows[4].min,5545);
  assert.equal(rows[4].max,5545);
  assert.equal(rows[4].most,8);
  const fast=forecast(apple,{target:5,filler:5000});
  for(const row of fast.rows.slice(1)){
    assert.equal(row.fewest,1);
    assert.equal(row.most,1);
  }
  const first=forecast(apple,{target:2,earned:333});
  assert.equal(first.end.fewest,1);
  assert.equal(first.end.most,1);
  assert.equal(first.end.max,747);
  assert.equal(first.end.strength,763);
  const full=forecast(apple,{level:cap});
  assert.equal(full.end.min,0);
  assert.equal(full.gain,0);
  assert.equal(full.end.fewest,0);
});

test('食谱升级 · 任意一级都可以用 NEXT 直接算到下一级的精确次数',()=>{
  for(let level=1;level<cap;level++){
    const limit=nextCost(level).max;
    for(const remaining of [1,limit,Math.max(1,limit-1111)]){
      const r=forecast(apple,{level,target:level+1,remaining});
      assert.deepEqual([r.end.min,r.end.max],[remaining,remaining]);
      assert.equal(r.end.fewest,Math.ceil(remaining/r.start.strength));
      assert.equal(r.end.most,r.end.fewest);
    }
  }
  assert.deepEqual(gaps({level:69,target:70,remaining:1}),gaps({level:69,target:70,earned:1318243}));
  const a=gaps({level:49,remaining:101,target:55}).at(-1);
  assert.equal(a.min,milestones[55]-milestones[50]+101);
  assert.equal(a.max,a.min);
  const b=gaps({level:55,target:65,earned:62000}).at(-1);
  assert.equal(b.min,milestones[65]-milestones[55]-62000);
  assert.equal(b.max,b.min);
});

test('食谱升级 · 所有目标组合的上下界单调，已知节点之间的经验差额严格一致',()=>{
  let cases=0;
  for(let level=1;level<=cap;level++){
    for(let target=level;target<=cap;target++){
      const {rows,end}=forecast(apple,{level,target});
      assert.equal(rows.length,target-level+1);
      if(milestones[level]!=null&&milestones[target]!=null){
        const exact=milestones[target]-milestones[level];
        assert.equal(end.min,exact);
        assert.equal(end.max,exact);
      }
      for(let i=1;i<rows.length;i++){
        const p=rows[i-1],row=rows[i];
        assert.ok(row.min<=row.max&&row.fewest<=row.most);
        assert.ok(row.min>p.min&&row.max>p.max);
        assert.ok(row.fewest>=p.fewest&&row.most>=p.most);
        assert.ok(row.strength>=p.strength);
      }
      cases++;
    }
  }
  assert.equal(cases,2485);
});

test('食谱升级 · 以独立生成的假想曲线逐餐重放，实际用量始终落在估计上下界内',()=>{
  // Synthetic legal distributions only. These are not an additional game table.
  let seed=3481;
  const rand=max=>{seed=(1664525*seed+1013904223)>>>0;return Math.floor(seed/4294967296*max);};
  const known=Object.keys(milestones).map(Number);
  for(let run=0;run<180;run++){
    const thresholds={...milestones};
    for(let i=1;i<known.length;i++){
      const lo=known[i-1],hi=known[i];
      for(let n=lo+1;n<hi;n++){
        const room=thresholds[hi]-thresholds[n-1]-(hi-n);
        const step=run%3===1?1:run%3===2?room:1+rand(room);
        thresholds[n]=thresholds[n-1]+step;
      }
    }
    const level=1+rand(69),target=level+1+rand(70-level);
    const earned=rand(thresholds[level+1]-thresholds[level]);
    const start=thresholds[level]+earned,remaining=thresholds[level+1]-start;
    const r=recipes[rand(recipes.length)];
    const plan=forecast(r,{level,target,...(run%2?{earned}:{remaining})});
    let exp=start,cooked=0,lv=level;
    while(lv<target){
      exp+=trial.strength(r,lv);
      cooked++;
      while(lv<target&&exp>=thresholds[lv+1]){
        lv++;
        const row=plan.rows[lv-level],need=thresholds[lv]-start;
        assert.ok(row.min<=need&&need<=row.max);
        assert.ok(row.fewest<=cooked&&cooked<=row.most);
      }
    }
  }
});

test('食谱升级 · 校验等级、进度、填锅及倍率边界，不接受拌拌料理或冲突进度',()=>{
  for(const level of [0,1.1,71,NaN,Infinity,'12',null]){
    assert.throws(()=>forecast(apple,{level}),RangeError);
    assert.throws(()=>forecast(apple,{target:level}),RangeError);
  }
  for(const option of [{level:3,target:2},{remaining:0},{remaining:1081},{earned:1080},
    {level:32,remaining:14,earned:1},{level:70,remaining:1},{filler:-1},{filler:1.7},
    {mult:0},{bonus:101},{critical:4},{critical:0}])assert.throws(()=>forecast(apple,option),RangeError);
  assert.throws(()=>forecast({id:-1,energy:11}),RangeError);
  assert.throws(()=>forecast({id:1,energy:0}),RangeError);
});

test('食谱升级 · 所有简中文案均有多语言译文，不调用存储或网络接口',()=>{
  const js=require('node:fs').readFileSync(path.join(__dirname,'../recipe-level.js'),'utf8');
  const local=require('../locales/dex.json'),terms=require('../locales/terms.json');
  const phrases=new Set(js.match(/[\u4e00-\u9fff][^<>"'\n]*(?=[<"'])/g));
  assert.ok(phrases.size>45);
  for(const key of phrases){
    const row=local[key]||terms[key]?.slice(1);
    assert.ok(row?.length===3&&row.every(s=>s.trim()),key);
  }
  assert.doesNotMatch(js,/\b(localStorage|sessionStorage|fetch|XMLHttpRequest|indexedDB)\b/);
});
