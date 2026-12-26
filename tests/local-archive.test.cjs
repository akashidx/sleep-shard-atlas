'use strict';
const {test}=require('node:test');
const assert=require('node:assert/strict');
const path=require('node:path');
const root=path.resolve(process.env.ATLAS_DIST||path.join(__dirname,'..'));
const {keys,labels,inspect,combine}=require(path.join(root,'local-archive.js'));
const A={AtlasStyles:{styles:[[4,1,2],[8,2,1]]},AtlasDex:[{id:25}],AtlasFriendship:require(path.join(root,'friendship.js'))};
global.window=global;
require(path.join(root,'kitchen-data.js'));
require(path.join(root,'meal-trial.js'));
A.KitchenData=KitchenData;
A.AtlasMealJournal=require(path.join(root,'meal-journal.js'));
const recipe=KitchenData.recipes[0].id;
const read=(k,obj)=>inspect(k,obj,A);
const row=(id=recipe,energy=500)=>({id,level:3,mode:'actual',energy});

test('附加备份只包含本机工具，不引入账号同步和偏好设置',()=>{
  assert.deepEqual(Object.keys(keys),['goals','pantry','meals','budget','friends','ledger']);
  assert.deepEqual(Object.keys(labels),Object.keys(keys));
  assert.equal(new Set(Object.values(keys)).size,6);
  assert.throws(()=>read('helpers',{version:1}));
  for(const k of Object.keys(keys)){
    assert.throws(()=>read(k,null));assert.throws(()=>read(k,{version:2}));
  }
});
test('睡姿目标按有效键去重合并，重复恢复不新增',()=>{
  const a=read('goals',['4:2:1']),b=read('goals',['4:2:1','8:1:2','8:1:2']);
  const merged=combine('goals',a,b);
  assert.deepEqual(merged,{value:['4:2:1','8:1:2'],n:1});
  assert.equal(combine('goals',read('goals',merged.value),b).n,0);
  assert.deepEqual(a,{value:['4:2:1'],n:1});
  assert.throws(()=>read('goals',['4:1:2']));
});
test('背包与计划拒绝负库存、非食材、重复和无效食谱、异常容量',()=>{
  const pantry={inventory:{1:8},plan:[[recipe,1]],capacity:40};
  assert.deepEqual(read('pantry',pantry),{value:pantry,n:1});
  for(const x of [{inventory:{1:-1}},{inventory:{toString:0}},{plan:[[recipe,2],[recipe,1]]},{plan:[[recipe,1.5]]},{plan:[[-1,3]]},{capacity:0},{capacity:'5'}]){
    assert.throws(()=>read('pantry',{...pantry,...x}));
  }
});
test('不同餐次可补入，同一餐和已记等级以本机为准',()=>{
  const old={version:1,entries:{'2026-12-21/0':row()},levels:{[recipe]:3}};
  const archive={version:1,entries:{'2026-12-21/0':row(recipe,1000),'2026-12-21/1':row()},levels:{[recipe]:1}};
  const a=read('meals',old),b=read('meals',archive);
  const merged=combine('meals',a,b);
  assert.equal(merged.n,1);
  assert.equal(merged.value.entries['2026-12-21/0'].energy,500);
  assert.equal(merged.value.levels[recipe],3);
  assert.equal(combine('meals',read('meals',merged.value),b).n,0);
  assert.equal(a.n,2);
  assert.throws(()=>read('meals',{...archive,levels:{[recipe]:999}}));
});
test('友情记录按物种保留，未收录物种不能写入',()=>{
  const saved={badge:'unknown',at:1795832000000,points:1,recruits:1,level:3,goal:10,used:{poke:2}};
  const record=(id,r)=>({version:1,entries:{[id]:[r]}});
  const a=read('friends',record(25,saved)),b=read('friends',record(25,{...saved,goal:20}));
  assert.deepEqual(combine('friends',a,b),{value:a.value,n:0});
  assert.throws(()=>read('friends',record(123456,saved)));
});
test('收支、预算和整个厨房不可相加或覆盖，同一备份可以再次导入空白设备',()=>{
  for(const kind of ['ledger','budget','pantry']){
    const a=Object.freeze({value:Object.freeze({x:10}),n:1}),b=Object.freeze({value:Object.freeze({x:20}),n:1});
    assert.deepEqual(combine(kind,a,b),{value:a.value,n:0});
    assert.equal(combine(kind,{n:0},b),b);
  }
});
