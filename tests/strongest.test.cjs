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

test('食材型双项达标仍只触发邪修系列',t=>{
  const row={rank:1,samples:154700};
  t.mock.method(E,'ranks',()=>({total:row,skills:row,berryEnergy:row,foodEnergy:row}));
  const p=byId(149),g=G.evaluate(p,config(p));
  assert.equal(Object.hasOwn(g,'strongest'),false);
  assert.equal(g.grade,'邪修');
});

const mismagius=byId(429);
const build=config(mismagius,{level:70,nature:'Adamant',hb:4,camp:true,favorite:true,slots:[0,1,1],
  skillLevel:7,subskills:['skillS','fruitS','speedM','skillM','ingM']});

test('Lv.70 梦妖魔总能量和技能发动数同时进入前 0.5% 才能获得地上最強',()=>{
  for(const [slot,total,skills,grade] of [
    [-1,95,54,'地上最強'],[0,95,752,'毕业'],[1,15656,54,'大毕业'],[2,3363,2083,'和解']
  ]){
    const c=structuredClone(build);
    if(slot>=0)c.subskills[slot]='invL';
    const r=E.percentile(mismagius,c),g=r.graduation;
    assert.equal(g.kind,'skill');
    assert.equal(g.grade,grade);
    assert.equal(r.graduated,slot!==2);
    assert.deepEqual(g.strongest.map(x=>[x.key,x.rank,x.samples,x.hit]),[
      ['total',total,59500,total===95],['skills',skills,59500,skills===54]
    ]);
    const html=V.render(mismagius,c,r).html;
    assert.match(html,/总能量和技能发动数都进入/);
    if(slot===-1){
      assert.equal(g.rawGrade,'大毕业');
      assert.match(html,/总能量和技能发动数均进入同种组合前 0\.5%/);
      assert.match(html,/前 0\.16%/);
      assert.match(html,/前 0\.09%/);
      assert.equal(G.evaluate(mismagius,{...c,judge:'carry'}).grade,grade);
    }
    if(slot===0)assert.match(html,/总能量已达标，技能发动数还需进入/);
    if(slot===1)assert.match(html,/技能发动数已达标，总能量还需进入/);
    const share=V.shareData(V.current);
    assert.equal(share.g.grade,grade);
    if(slot===-1){
      assert.equal(Math.round(share.r.total),197916);
      assert.equal(share.skillCount.toFixed(2),'10.75');
    }
  }
});

test('功能型两项均按原始组合名次判定，临界值算入，单项差一名、缺失或全体并列均不算',t=>{
  let rows;
  t.mock.method(E,'ranks',(_p,_c,keys)=>{
    assert.deepEqual(keys,['total','skills']);
    return rows;
  });
  const exact={rank:85,samples:17000};
  for(const p of [byId(282),byId(151)]){
    for(const key of ['total','skills']){
      for(const rank of [85,86,null,0,undefined]){
        rows={total:exact,skills:exact,[key]:rank===undefined?undefined:{...exact,rank}};
        const g=G.evaluate(p,config(p));
        assert.equal(g.grade==='地上最強',rank===85);
      }
    }
  }
});

test('功能型分享按图中两项排名判定，隐藏指标、切换档位不改变称号，编辑器不被改写',()=>{
  const c={...build,favorite:false,instant:false};
  const r=E.percentile(mismagius,c);
  V.render(mismagius,c,r);
  const view=V.current,before=structuredClone(view.g);
  assert.equal(view.g.grade,'大毕业');
  for(const selection of [undefined,['total'],['skills'],['carry','helps']]){
    const d=V.shareData({...view,tier:true},selection);
    assert.equal(d.g.grade,'地上最強');
    assert.deepEqual(d.g.strongest.map(x=>x.rank),[89,54]);
    assert.deepEqual(Object.keys(d.ranks),selection||['total','skills']);
  }
  assert.deepEqual(view.g,before);
  const whistle={...build,hours:3};
  V.render(mismagius,whistle,E.percentile(mismagius,whistle));
  assert.notEqual(V.shareData(V.current).g.grade,'地上最強');
});
