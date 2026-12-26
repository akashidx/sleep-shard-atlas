'use strict';
const test=require('node:test');
const assert=require('node:assert/strict');
const path=require('node:path');
const source=path.resolve(process.env.ATLAS_DIST||path.join(__dirname,'..'));
global.window=global;
for (const name of ['dex-data','eval-engine','graduate-rules']) require(path.join(source,name+'.js'));
const {mintTrial}=require(path.join(source,'rating.js'));
const E=AtlasEval;
const byId=id=>AtlasDex.find(p=>p.id===String(id));
const trial=(id,c)=>mintTrial(E,byId(id),c);

test('净白薄荷只替换性格，沿用当前目标、时段、地图与实际生效的副技能',()=>{
  const mon=byId(149);
  for (const hours of [3,24,168]) for (const judge of ['auto',...Object.keys(E.judgeOptions)]) {
    const options=Object.freeze({...E.ratingDefaults(mon),level:62,hours,judge,nature:'Modest',map:1,
      hb:4,skillLevel:4,ribbon:2000,camp:true,checkHours:4,
      slots:Object.freeze([0,1,0]),subskills:Object.freeze(['helperBonus','speedS','ingM','speedM','fruitS'])});
    const result=trial(149,options);
    const before=E.evaluate(mon,options),after=E.evaluate(mon,{...options,nature:'neutral'});
    assert.deepEqual(result.before,before);
    assert.deepEqual(result.after,after);
    assert.equal(result.rows[0].key,before.metricKey);
    assert.equal(new Set(result.rows.map(r=>r.key)).size,result.rows.length);
    for(const row of result.rows){
      assert.ok(E.metricAvailable(row.key,before.config));
      const scale=10**row.digits;
      const a=Math.round(before[row.key]*scale),b=Math.round(after[row.key]*scale);
      assert.deepEqual([row.from,row.to,row.delta],[a/scale,b/scale,(b-a)/scale]);
      assert.equal(row.rate,row.key.endsWith('Rate'));
    }
  }
});

test('同一个体可因排名目标改变建议，附带损失、无变化与零技能能量不误判为收益',()=>{
  const t=trial(25,{nature:'Modest',judge:'berryEnergy'});
  assert.equal(t.status,'mixed');
  assert.ok(t.rows[0].delta>0);
  assert.ok(t.rows.find(r=>r.key==='foodCount').delta<0);
  assert.equal(trial(25,{nature:'Modest',judge:'foodCount'}).status,'loss');
  assert.equal(trial(25,{nature:'Bold'}).status,'gain');
  assert.equal(trial(25,{nature:'Lonely'}).status,'loss');
  assert.equal(trial(25,{nature:'Relaxed'}).status,'same');
  const zero=trial(282,{nature:'Bold',judge:'skillEnergy'});
  assert.equal(zero.status,'same');
  assert.deepEqual([zero.rows[0].from,zero.rows[0].to,zero.rows[0].delta],[0,0,0]);
  const rate=trial(25,{nature:'Adamant',judge:'foodRate'}).rows[0];
  assert.deepEqual([rate.from,rate.to,rate.delta,rate.rate],[16.56,20.7,4.14,true]);
});

test('满包与哨子使用引擎的可用指标，哨子不受满包影响',()=>{
  const c={nature:'Bold',judge:'skills',fullBag:true};
  const full=trial(25,{...c,hours:168});
  assert.equal(full.before.fullBag,true);
  assert.deepEqual(full.rows.map(r=>r.key),['berryEnergy','total']);
  const whistle=trial(25,{...c,hours:3});
  assert.equal(whistle.before.fullBag,false);
  assert.deepEqual(whistle.rows.map(r=>r.key),['total','berryEnergy','foodCount']);
  assert.ok(Number.isInteger(whistle.rows[2].to));
});

test('梦幻和达克莱伊不受性格影响，未指定、中性与缺失数据独立处理',()=>{
  for(const id of [151,491]) for(const nature of ['neutral','Serious','Naughty']){
    const result=trial(id,{nature});
    assert.equal(result.status,'unsupported');
    assert.ok(result.speed.every(row=>row.length===1));
    assert.equal(result.after,undefined);
  }
  for(const nature of ['Hardy','Docile','Bashful','Quirky','Serious'])
    assert.equal(trial(25,{nature}).status,'neutral');
  for(const nature of ['neutral','invalid',undefined])
    assert.equal(trial(25,{nature}).status,'unset');
  assert.deepEqual(mintTrial(E,{...byId(25),foodRate:0},{nature:'Bold'}),{status:'missing'});
});

test('帮速 S/M 四组合与三种性格的差值以队伍间隔为基准，锁定副技能与 35% 上限正确',()=>{
  const c={nature:'Modest',hb:4,ribbon:2000,subskills:['helperBonus','speedS','speedM']};
  for(const level of [1,10,25,49,50,100]) {
    const result=trial(25,{...c,level});
    const grid=result.speed;
    assert.deepEqual(grid.map(row=>row.length),[3,3,3,3]);
    assert.equal(grid.flat().filter(cell=>cell.current).length,1);
    assert.equal(grid.flat().find(cell=>cell.current).delta,0);
    const active=level<25?0:level<50?1:3;
    assert.equal(grid[active][0].current,true);
    assert.equal(grid[active][1].seconds,result.after.partyInterval);
    assert.equal(grid[3][2].reduction,35);
    if(level>=10) assert.equal(grid[3][2].delta,grid[2][2].delta);
    for (const row of grid) for (const cell of row)
      assert.equal(cell.delta,cell.seconds-result.before.partyInterval);
  }
});
