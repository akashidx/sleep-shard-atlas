'use strict';
const test=require('node:test');
const assert=require('node:assert/strict');
global.window=global;
require('../dex-data.js');
require('../eval-engine.js');
const E=require('../evolution.js');
const B=require('../xp-budget.js'),M=require('../xp-mix.js'),X=require('../xp-core.js');
const dex=new Map(AtlasDex.map(p=>[p.id,p]));
const index=B.families(AtlasDex);
const row=(id,values={})=>({...B.helper(X,AtlasEval,dex.get(String(id))),...values});
const plan=(rows,values={})=>({...B.draft(),rows,...values});
const run=model=>B.allocate(X,M,index,model);
const path=(from,to)=>E.path(from,to,dex);

test('Every evolution link in the Pokédex has a requirement and a matching family',()=>{
  const all=AtlasDex.flatMap(p=>E.targets(p,dex).map(route=>[p,route]));
  assert.equal(all.filter(([,p])=>p.steps.length===1).length,135);
  assert.equal(all.length,174);
  for(const [p,route] of all){
    assert.equal(index.get(p.id).key,index.get(route.id).key);
    let prev=p.id;
    for(const step of route.steps){
      assert.equal(dex.get(step.id).previous,prev);
      assert.ok([20,40,80,100].includes(step.candy));
      assert.ok(step.level||step.items.length||step.hours);
      assert.ok(E.reference(step).startsWith('https://'));
      prev=step.id;
    }
    assert.equal(prev,route.id);
  }
  for(const [from,to] of [[9009,448],[133,133],[25,172],[280,149],['710-2','711-3']])
    assert.equal(path(from,to),null);
});

test('Item, gender, time and nature branches are distinct',()=>{
  const step=id=>E.path(dex.get(String(id)).previous,id,dex).steps[0];
  assert.deepEqual(path(172,26).items,['雷之石']);
  assert.deepEqual(path(79,199).items,['王者之证','联系绳']);
  assert.equal(step(475).male,true);
  assert.equal(step(196).when,'day');
  assert.equal(step(197).when,'night');
  assert.equal(step(700).when,undefined);
  assert.equal(step(461).when,'night');
  assert.equal(step(873).hours,150);
  assert.equal(step(873).when,'night');
  assert.equal(step(7046).items[0],'火之石');
  assert.deepEqual([...step(8001).natures,...step(849).natures].sort(),AtlasEval.natures.slice(1).map(n=>n.name).sort());
  assert.equal(step(849).natures.length,13);
  assert.equal(step(8001).natures.length,12);
});

test('Evolution Candy is protected across helpers, never charged as EXP or boosted',()=>{
  const rows=[row(147,{goal:'10'}),row(148,{level:'41',goal:'41',evolution:'149'})];
  for(const mode of ['normal','mini','boost']){
    const p=plan(rows,{stocks:{'dex:147':'109'},mode,limit:'10'});
    const before=JSON.stringify(p);
    const r=run(p),pool=r.pools.get('dex:147');
    const base=run(plan([rows[0]],{stocks:{'dex:147':'9'},mode,limit:'10'}));
    assert.deepEqual(r.spent,base.spent);
    assert.deepEqual(r.need,base.need);
    assert.equal(pool.reserve,100);
    assert.equal(pool.left,109-100-r.spent.count);
    assert.equal(r.candyGap,Math.max(r.need.count+100-109,0));
    assert.equal(JSON.stringify(p),before);
  }
});

test('Multi-step target, underfunded groups and legacy budget round trips',()=>{
  const p=plan([row(147,{level:5,goal:10,evolution:'149'}),row(133,{level:10,goal:10,evolution:'134'})],
    {stocks:{'dex:147':'50','dex:133':'2000'}});
  const r=run(p);
  assert.equal(r.reserve,220);
  assert.equal(r.results[0].profile.goal,41);
  assert.equal(r.results[0].actual.state.level,5);
  assert.equal(r.pools.get('dex:147').reserveGap,90);
  assert.equal(r.pools.get('dex:133').left,1920);
  assert.equal(r.candyGap,r.need.count+90);
  assert.equal(r.spent.count,0);
  assert.equal(r.reached,1);
  const stored=B.restore(X,index,B.snapshot(X,index,p));
  assert.equal(stored.rows[0].goal,'10');
  assert.equal(stored.rows[0].evolution,'149');
  assert.deepEqual(run(stored),r);
  const legacy=plan([row(1)]);
  assert.ok(!B.snapshot(X,index,legacy).includes('evolution'));
  assert.equal(run(legacy).reserve,0);
  for(const evolution of ['3','147',149,null,{},'__proto__']){
    assert.throws(()=>run(plan([row(147,{evolution})])),RangeError);
  }
});
