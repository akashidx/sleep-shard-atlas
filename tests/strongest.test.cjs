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
const subskills=['fruitS','speedM','skillM','skillS','invL'];
const config=(p,patch={})=>({...E.ratingDefaults(p),level:80,instant:true,nature:'Brave',subskills,...patch});

test('树果型可凭满包日总能量或当前树果能量单独达标，普通总能量不参与',()=>{
  const p=byId(26);
  for(const [patch,expected] of [
    [{subskills:['fruitS','speedM','speedS','ingM','ingS']},[[53,true],[5699,false]]],
    [{nature:'Adamant'},[[898,false],[559,true]]],
    [{},[[898,false],[1369,false]]]
  ]){
    const c=config(p,patch),before=structuredClone(c);
    const g=G.evaluate(p,c);
    assert.deepEqual(c,before);
    assert.deepEqual(g.strongest.map(x=>[x.key,x.fullBag]),[['total',true],['berryEnergy',false]]);
    assert.deepEqual(g.strongest.map(x=>[x.rank,x.hit]),expected);
    if(expected.some(([,hit])=>hit)){
      assert.equal(g.grade,'地上最強');
      assert.equal(g.graduated,true);
    }else{
      assert.equal(E.ranks(p,c,['total']).total.rank,398);
      assert.equal(g.grade,'大毕业');
    }
  }
});

test('能量型按当前总能量组合排名授予地上最強，切换排名维度和导出保留结论',()=>{
  const p=byId(392),c=config(p,{nature:'Sassy',judge:'foodRate'});
  const r=E.percentile(p,c),g=r.graduation;
  assert.equal(g.kind,'energy');
  assert.deepEqual(g.strongest.map(x=>[x.key,x.fullBag,x.rank,x.samples,x.hit]),[
    ['total',false,170,154700,true]
  ]);
  assert.equal(g.rawGrade,'超级毕业');
  assert.equal(g.grade,'地上最強');
  assert.equal(r.graduated,true);
  assert.equal(G.evaluate(p,{...c,judge:'total'}).grade,g.grade);
  V.render(p,c,r);
  assert.equal(V.shareData(V.current,['skills']).g.grade,g.grade);
});

test('前 0.5% 使用原始名次，恰好达标算入，显示舍入、全体并列和无效数据不算',t=>{
  const p=byId(392);
  let rank,samples;
  t.mock.method(E,'ranks',()=>({total:{rank,samples,denseRank:1,percentile:100}}));
  for(const [position,size,hit] of [[85,17000,true],[773,154700,true],[774,154700,false],
    [null,154700,false],[0,154700,false],[1,0,false],[undefined,undefined,false]]){
    rank=position;
    samples=size;
    const g=G.evaluate(p,{level:80,subskills});
    assert.equal(g.grade==='地上最強',hit,String(position));
  }
  assert.ok(G.evaluate(p,{level:80,subskills:[]}).pending);
});

test('树果型的满包分支固定为每日，另一项保留用户选择的周期和满包状态',t=>{
  const p=byId(26),calls=[];
  t.mock.method(E,'ranks',(_p,c,keys)=>{
    calls.push([c.hours,c.fullBag,keys]);
    return {total:{rank:774,samples:154700},berryEnergy:{rank:773,samples:154700}};
  });
  const c=config(p,{hours:168,fullBag:false});
  assert.equal(G.evaluate(p,c).grade,'地上最強');
  assert.deepEqual(calls,[[24,true,['total']],[168,false,['berryEnergy']]]);
});

test('食材型、功能型不触发地上最強',t=>{
  const row={rank:1,samples:154700};
  t.mock.method(E,'ranks',()=>({total:row,berryEnergy:row,foodEnergy:row}));
  for(const id of [149,282,151]){
    const p=byId(id),g=G.evaluate(p,config(p));
    assert.equal(Object.hasOwn(g,'strongest'),false);
    assert.notEqual(g.grade,'地上最強');
    if(id===149)assert.equal(g.grade,'邪修');
  }
});
