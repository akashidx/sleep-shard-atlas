'use strict';
const {test}=require('node:test');
const assert=require('node:assert/strict');
const path=require('node:path');
const root=path.resolve(process.env.ATLAS_DIST||path.join(__dirname,'..'));
global.window=global;
require(path.join(root,'kitchen-data.js'));
const T=require(path.join(root,'meal-trial.js'));
const J=require(path.join(root,'meal-journal.js'));
const {recipes}=KitchenData;
const all=[...recipes,...J.mixed],byId=new Map(all.map(r=>[r.id,r]));
const pos=(day='2026-12-27',slot=2)=>({day,slot});
const key='2026-12-27/2';
const sample=(id=1001,mode='actual',energy=500,level=1)=>({id,level,mode,energy});
const apply=(state,at=key,row=sample(),remember=true,now=pos())=>J.change(state,at,row,remember,now,byId);

test('实录输入未完成，离开并恢复草稿后不会退回试算模式',()=>{
  const field=(value,badInput=false)=>({value,validity:{badInput},valueAsNumber:value?Number(value):NaN});
  const invalid={hasEnergy:true,badEnergy:true};
  assert.deepEqual(J.energyStatus(field('',true)),invalid);
  assert.deepEqual(J.energyStatus(field(''),true),invalid);
  for(const s of ['-1','0','1.7','1000000000'])assert.deepEqual(J.energyStatus(field(s)),invalid);
  assert.deepEqual(J.energyStatus(field('')),{hasEnergy:false,badEnergy:false});
  assert.deepEqual(J.energyStatus(field('999999999')),{hasEnergy:true,badEnergy:false});
});

test('本地凌晨四时换日，午夜仍属前一日晚餐，周一四时才开始下一周',()=>{
  assert.equal(window.AtlasMealJournal,J);
  assert.equal(J.today(),null);
  for(let h=0;h<24;h++)for(const minute of [0,59]){
    const d=new Date(2026,11,28,h,minute,59);
    const actual=J.clock(d);
    const day=h<4?'2026-12-27':'2026-12-28';
    assert.deepEqual(actual,pos(day,h<4?2:h<12?0:h<18?1:2));
    assert.equal(J.monday(actual.day),h<4?'2026-12-21':'2026-12-28');
  }
  assert.deepEqual(J.clock(new Date(2024,2,1,2,0)),pos('2024-02-29',2));
  assert.deepEqual(J.clock(new Date(2027,0,1,1,59)),pos('2026-12-31',2));
  for(const day of ['2024-03-10','2024-11-03','2026-12-31','2027-01-01','2028-02-29']){
    const {start,days}=J.weekOf(day);
    assert.ok(days.includes(day));
    assert.equal(days.length,7);
    assert.equal(new Set(days).size,7);
    for(const d of days)assert.equal(J.monday(d),start);
    assert.equal(J.shift(J.shift(day,7),-7),day);
  }
  assert.equal(J.monday('2027-01-01'),'2026-12-28');
  for(const day of ['2026-02-29','2024-11-31','2025-13-01','2026-4-10','not-a-date'])assert.throws(()=>J.monday(day));
});

test('未来餐次只能待做，跨天找空位时跳过草稿和既有记录',()=>{
  const morning=pos('2026-12-27',0),pending=sample(1001,'planned',null);
  for(const at of ['2026-12-27/1',key,'2026-12-28/0']){
    for(const mode of ['base','trial','actual'])assert.throws(()=>apply(J.empty(),at,sample(1001,mode),false,morning));
    assert.deepEqual(apply(J.empty(),at,pending,false,morning).entries[at],pending);
  }
  const state=apply(J.empty(),key,pending);
  const drafts=new Map([['2026-12-28/0',{}]]);
  assert.deepEqual(J.nextOpen(state.entries,drafts,pos()),pos('2026-12-28',1));
  assert.deepEqual(J.nextOpen({},drafts,morning),morning);
  for(let i=0;i<7;i++)for(let j=0;j<3;j++)drafts.set(J.slotKey(J.shift(morning.day,i),j),{});
  assert.equal(J.nextOpen({},drafts,morning),null);
});

test('全食谱 × 两级边界 × 已做、试算、待做，独立存取且不修改原记录',()=>{
  assert.equal(new Set(all.map(r=>r.id)).size,all.length);
  for(const recipe of all){
    const modes=recipe.id<0?['actual','planned']:['actual','planned','base','trial'];
    for(const level of recipe.id<0?[1]:[1,70])for(const mode of modes){
      const initial=J.empty();
      const energy=mode==='planned'?null:mode==='actual'?999999999:mode==='trial'?
        Math.round(T.estimate(recipe,{level,sunday:true,bonus:75}).potential):T.strength(recipe,level);
      const row=sample(recipe.id,mode,energy,level);
      const state=apply(initial,key,row);
      const recovered=J.decode(JSON.stringify(state),byId);
      assert.deepEqual(recovered,state);
      assert.deepEqual(recovered.entries[key],row);
      assert.equal(recovered.levels[recipe.id],recipe.id>0?level:undefined);
      assert.deepEqual(initial,J.empty());
      const week=J.groupWeeks(recovered,byId).get('2026-12-21');
      assert.equal(week.planned,Number(mode==='planned'));
      assert.equal(week.done,Number(mode!=='planned'));
      assert.equal(week.actual,mode==='actual'?energy:0);
      assert.equal(week.estimated,['base','trial'].includes(mode)?energy:0);
      assert.equal(week.counts[recipe.type-1],week.done);
    }
  }
});

test('替换、撤回和按食谱记忆等级互相独立，保留待做的单餐快照',()=>{
  const pending={...sample(1001,'planned',null,50),trialEnergy:13791};
  const a=apply(J.empty(),key,pending);
  const b=apply(a,key,sample(1001,'trial',13791,50));
  const c=apply(b,key,sample(1001,'actual',15249,51),false);
  const d=apply(c,key,sample(1002,'actual',11111,28));
  const e=apply(d,key,null);
  assert.equal(J.decode(JSON.stringify(a),byId).entries[key].trialEnergy,13791);
  assert.equal(a.entries[key].energy,null);
  assert.equal(b.entries[key].energy,13791);
  assert.equal(c.levels[1001],50);
  assert.equal(c.entries[key].level,51);
  assert.deepEqual(d.levels,{1001:50,1002:28});
  assert.equal(Object.keys(d.entries).length,1);
  assert.deepEqual(e.entries,{});
  assert.equal(J.groupWeeks(e,byId).size,0);
  assert.equal(J.groupWeeks(c,byId).get('2026-12-21').actual,15249);
  assert.equal(J.groupWeeks(c,byId).get('2026-12-21').estimated,0);
});

test('跨年每周独立汇总，21 餐三种菜系不混入其他周及待做项',()=>{
  let state=J.empty();
  const week=J.weekOf('2026-12-31');
  for(const day of week.days)for(let i=0;i<3;i++){
    const row=sample(recipes.find(r=>r.type===i+1).id,i===0?'actual':i===1?'base':'trial',(i+1)*200);
    state=apply(state,J.slotKey(day,i),row,false,pos('2027-01-03'));
  }
  state=apply(state,'2027-01-04/0',sample(1001,'planned',null));
  const map=J.groupWeeks(state,byId),result=map.get(week.start);
  assert.equal(map.size,2);
  assert.equal(result.done,21);
  assert.equal(result.actualCount,7);
  assert.equal(result.actual,1400);
  assert.equal(result.estimated,7000);
  assert.deepEqual(result.counts,[7,7,7]);
  assert.equal(map.get('2027-01-04').planned,1);
});

test('清单扣已做后与同配方待做取并集，逐食材缺口不扣真实库存',()=>{
  const other=recipes.find(r=>r.type===2),inventory={5:13},plan=new Map([[1001,3],[other.id,1]]);
  const state=apply(apply(J.empty()),'2026-12-27/1',sample(1001,'planned',null));
  const week=J.groupWeeks(state,byId).get('2026-12-21');
  const snapshot=JSON.stringify([state,[...plan],inventory]);
  const p=J.prep(week,plan,byId,inventory);
  assert.equal(p.servings,3);
  assert.equal(p.needed[5],14+(other.ingredients.find(([k])=>k===5)?.[1]||0));
  assert.equal(p.shortage,14+other.size-13);
  assert.equal(JSON.stringify([state,[...plan],inventory]),snapshot);
  for(let target=0;target<=5;target++)for(let cooked=0;cooked<=6;cooked++)for(let pending=0;pending<=6;pending++){
    const week=J.weekOf('2026-12-21');
    week.byRecipe.set(1001,cooked);week.pending.set(1001,pending);
    const view=J.prep(week,new Map([[1001,target]]),byId,inventory);
    assert.equal(view.servings,Math.max(target-cooked,pending));
    assert.equal(view.shortage,Math.max(view.servings*7-13,0));
  }
  const mixed=apply(J.empty(),key,sample(-1,'planned',null));
  const result=J.prep([...J.groupWeeks(mixed,byId).values()][0],new Map(),byId,{});
  assert.equal(result.servings,1);
  assert.deepEqual(result.needed,{});
});

test('拒绝损坏结构、未知版本、伪造餐次、越界数值，不写回不可读存档',()=>{
  const valid=apply(J.empty());
  for(const raw of ['[]','{}','null','{',JSON.stringify({...valid,version:99}),JSON.stringify({...valid,levels:{1001:0}}),
    JSON.stringify({...valid,levels:{'01001':2}}),JSON.stringify({...valid,entries:{'2025-02-29/0':sample()}})]){
    assert.throws(()=>J.decode(raw,byId));
    let writes=0;
    const data=J.openStore(()=>({getItem:()=>raw,setItem:()=>{writes++;}}),byId);
    assert.equal(data.failure,'unreadable');
    data.write(valid);
    assert.equal(writes,0);
    assert.deepEqual(data.state,valid);
  }
  for(const at of ['1900-02-29/0','1899-12-31/0','2026-12-27/3','2026-12-27/-1','__proto__','','2026-12-26/00'])assert.throws(()=>apply(J.empty(),at));
  for(const energy of [null,-1,0,1.4,1000000000,Infinity,NaN,'20'])assert.throws(()=>apply(J.empty(),key,sample(1001,'actual',energy)));
  for(const level of [-1,0,70.5,71,'1',NaN])assert.throws(()=>apply(J.empty(),key,sample(1001,'base',451,level)));
  for(const row of [sample(0),sample(1001,'x'),sample(-1,'base'),sample(1001,'planned',5),
    {...sample(),trialEnergy:15},sample(-2,'actual',11,2),{id:1001,mode:'actual'}])assert.throws(()=>apply(J.empty(),key,row));
});

test('本地存储拒绝、额度不足或其他页面抢先写入时仅保留本页变动，旧存档保持原值',()=>{
  const planKey='sleep-atlas.kitchen.v1',original='{"inventory":{"5":80},"plan":[[1001,2]]}';
  const kv=new Map([[planKey,original]]);
  const storage={getItem:k=>kv.get(k)??null,setItem:(k,v)=>kv.set(k,v)};
  const a=J.openStore(()=>storage,byId),b=J.openStore(()=>storage,byId);
  const result=apply(J.empty());
  assert.notEqual(planKey,J.storageKey);
  assert.equal(kv.size,1);
  a.write(result);
  assert.equal(a.failure,'');
  assert.deepEqual(J.decode(kv.get(J.storageKey),byId),result);
  b.write(J.empty());
  assert.equal(b.failure,'conflict');
  assert.deepEqual(b.state,J.empty());
  const blocked=J.openStore(()=>{throw new Error('denied')},byId);
  blocked.write(result);assert.deepEqual(blocked.state,result);assert.equal(blocked.failure,'blocked');
  const quota=J.openStore(()=>({...storage,setItem(){throw new Error('quota')}}),byId);
  quota.write(J.empty());assert.equal(quota.failure,'blocked');assert.deepEqual(quota.state,J.empty());
  assert.equal(kv.get(planKey),original);
  assert.deepEqual(J.decode(kv.get(J.storageKey),byId),result);
});

test('跨窗口刷新未编辑的餐次，编辑中的草稿不会覆盖其他窗口或被替换',()=>{
  let raw=null;
  const storage=()=>({getItem:()=>raw,setItem:(k,v)=>{raw=v}});
  const s=J.openStore(storage,byId),edited=J.openStore(storage,byId);
  const next=apply(J.empty());
  raw=JSON.stringify(next);
  assert.equal(s.sync(false),true);
  assert.deepEqual(s.state.entries[key],next.entries[key]);
  assert.equal(s.sync(false),false);
  assert.equal(edited.sync(true),true);
  assert.equal(edited.failure,'conflict');
  assert.equal(edited.state.entries[key],undefined);
  edited.write(J.empty());
  assert.equal(raw,JSON.stringify(next));
  raw=null;
  assert.equal(s.sync(false),true);
  assert.equal(s.state.entries[key],undefined);
  raw='broken';
  assert.equal(s.sync(false),true);
  assert.equal(s.failure,'unreadable');
  assert.equal(raw,'broken');
});
